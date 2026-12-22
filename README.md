# Returns Lab

[Open the live dashboard](https://sirisuw.github.io/returns-lab/)

A retail data quality case study using 250,000 synthetic purchase records. Compare recorded returns by category and payment method, then test how missing return flags affect the shortlist.

## Finding

There are 47,596 unknown return flags. Among known flags, 49.79% are marked returned. The Books and Clothing groups paid for by credit card differed by just 70 recorded returns, making both candidates for a follow-up audit.

[Investigation brief](data/returns-lab/README.md) · [Aggregation SQL](data/src/returns-lab/audit.sql) · [Profiling SQL](data/src/returns-lab/profile.sql)

## Reproduce

Download the source dataset as a ZIP and run the build from the repository root with Python 3.9 or later. Pass the actual path to the downloaded archive.

```bash
python data/returns-lab/build.py --archive "path/to/ecommerce-behavior.zip"
```

Open the generated index.html in the dashboard folder. The build checks model totals against the source data.

## Data and attribution

[Synthetic E-Commerce Customer Behavior dataset by Shriyash Jagtap](https://www.kaggle.com/datasets/shriyashjagtap/e-commerce-customer-for-behavior-analysis) · [ODbL](https://opendatacommons.org/licenses/odbl/1-0/). The live dashboard contains aggregate data.
