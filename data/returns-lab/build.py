"""Build the standalone Returns Lab dashboard from the selected Kaggle CSV."""

import argparse
import base64
from collections import Counter
import csv
import io
import json
from pathlib import Path
import sqlite3
from zipfile import ZipFile


ROOT = Path(__file__).resolve().parent
DATA = ROOT.parent
SQL = DATA / "src/returns-lab"
FILE = "ecommerce_customer_data_custom_ratios.csv"
SCHEMA = """CREATE TABLE purchases (
    customer_id TEXT NOT NULL, purchase_date TEXT NOT NULL, category TEXT NOT NULL, payment_method TEXT NOT NULL,
    returned INTEGER CHECK (returned IN (0, 1)), quantity INTEGER NOT NULL CHECK (quantity > 0),
    price INTEGER NOT NULL CHECK (price >= 0), reported_amount INTEGER NOT NULL CHECK (reported_amount >= 0),
    age INTEGER NOT NULL, customer_age INTEGER NOT NULL, churn INTEGER NOT NULL CHECK (churn IN (0, 1))
);"""
FLAGS = {"": None, "0.0": 0, "1.0": 1, "0": 0, "1": 1}


def read_records(archive):
    with archive.open(FILE) as raw, io.TextIOWrapper(raw, encoding="utf-8-sig", newline="") as stream:
        for row in csv.DictReader(stream):
            yield row


def load_records(archive):
    for row in read_records(archive):
        yield (row["Customer ID"], row["Purchase Date"], row["Product Category"], row["Payment Method"],
               FLAGS[row["Returns"].strip()], int(row["Quantity"]), int(row["Product Price"]),
               int(row["Total Purchase Amount"]), int(row["Age"]), int(row["Customer Age"]), int(row["Churn"]))


def validate(archive, results):
    """Reconcile the entire file and one category-payment slice from raw rows."""
    totals = Counter()
    credit_card_books = Counter()
    seen = set()
    duplicates = 0
    units = book_card_units = flagged_value = book_card_value = 0
    for row in read_records(archive):
        key = tuple(row.values())
        duplicates += key in seen
        seen.add(key)
        flag = row["Returns"].strip()
        quantity = int(row["Quantity"])
        value = quantity * int(row["Product Price"]) if FLAGS[flag] == 1 else 0
        totals[flag] += 1
        units += quantity
        flagged_value += value
        if row["Product Category"] == "Books" and row["Payment Method"] == "Credit Card":
            credit_card_books[flag] += 1
            book_card_units += quantity
            book_card_value += value

    def reconcile(counters, quantity, value, rows):
        expected = (sum(counters.values()), counters["1.0"] + counters["1"],
                    counters["0.0"] + counters["0"], counters[""], quantity, value)
        actual = tuple(sum(row[index] for row in rows) for index in range(3, 9))
        if actual != expected or actual[0] != sum(actual[1:4]):
            raise ValueError(f"SQL aggregate {actual} did not reconcile to CSV totals {expected}")
        return actual

    print("Verified all rows (total, returned, not returned, unknown, units, flagged value):",
          reconcile(totals, units, flagged_value, results))
    check = [row for row in results if row[1:3] == ("Books", "Credit Card")]
    print("Verified Books and Credit Card:", reconcile(credit_card_books, book_card_units, book_card_value, check))
    return duplicates


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive", type=Path, default=DATA / "raw/ecommerce-behavior.zip")
    parser.add_argument("--profile-only", action="store_true", help="Verify the model without rebuilding the HTML.")
    args = parser.parse_args()
    if not args.archive.is_file():
        parser.error(f"Kaggle archive missing at {args.archive}. See README.md.")

    with ZipFile(args.archive) as archive, sqlite3.connect(":memory:") as connection:
        connection.execute(SCHEMA)
        connection.executemany("INSERT INTO purchases VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", load_records(archive))
        results = connection.execute((SQL / "audit.sql").read_text(encoding="utf-8")).fetchall()
        cursor = connection.execute((SQL / "profile.sql").read_text(encoding="utf-8"))
        profile = dict(zip((column[0] for column in cursor.description), cursor.fetchone()))
        profile["exact_duplicates"] = validate(archive, results)
        print("Whole-file profile:", json.dumps(profile))

    if args.profile_only:
        return

    payload = json.dumps({"profile": profile, "rows": results},
                         ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    font = base64.b64encode((ROOT / "src/manrope.woff2").read_bytes()).decode("ascii")
    license_text = (ROOT / "src/OFL.txt").read_text(encoding="utf-8")
    styles = (ROOT / "src/styles.css").read_text(encoding="utf-8").replace("{{MANROPE}}", font)
    template = (ROOT / "src/dashboard.html").read_text(encoding="utf-8")
    html = template.replace("<!-- STYLES -->", f"/*\n{license_text}\n*/\n{styles}")
    for label in ("dashboard", "bar-chart", "shield-check"):
        markup = (ROOT / "src" / f"{label}.svg").read_text(encoding="utf-8")
        html = html.replace(f"<!-- ICON:{label} -->", markup)
    html = html.replace("<!-- DATA -->", payload)
    html = html.replace("<!-- SCRIPT -->", (ROOT / "src/dashboard.js").read_text(encoding="utf-8"))
    (ROOT / "index.html").write_text(html, encoding="utf-8")
    print(f"Wrote {ROOT / 'index.html'}")


if __name__ == "__main__":
    main()
