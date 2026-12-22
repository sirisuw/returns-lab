# Returns Lab · Retail investigation brief

**Decision.** Which category and payment combination should a retailer investigate first to reduce returns? The sample is synthetic. Each of its 250,000 rows records a purchase. The file covers January 1, 2020 through September 15, 2023.

**Finding and action.** Start with **Books × Credit Card**, which has **12,218 recorded returns** at **50.25% of 24,315 known flags**. Investigate Clothing × Credit Card alongside it. The observed gap is 70, and 71 extra documented Clothing returns would reverse the order if Books gained none. Reconcile a sample against return or refund logs from both groups. Use verified item-level reasons to choose a merchandising change, then track verified returns and conversion.

| Metric | Calculation |
| --- | --- |
| Recorded returns | Purchase rows with `Returns = 1` |
| Known-flag return rate | Recorded returns ÷ rows with a 0 or 1 flag |
| Missing rate | Blank flags ÷ all purchase rows in the group |
| Possible all-row rate | Returned ÷ all rows through (returned + blank) ÷ all rows |
| Flagged-row merchandise value | Sum of price × purchased quantity on flagged rows |
| Customer churn share | Positively flagged IDs ÷ consistently labeled unique IDs |

**Data trust.** Only 48 reported amounts equal price × quantity. Whole-file reported amount is 681,342,683 and calculated merchandise value is 190,908,939. The source field stays available for the audit. Keeping 47,596 blanks unknown changes the rate denominator from 250,000 to 202,404 and the rate from 40.31% (all blanks treated as no return) to 49.79% among known flags. Both ages match on all rows. Churn is 19.95% on purchase rows and 20.01% across 49,673 consistently labeled customer IDs. The dashboard’s fix log records the individual effects.

**Limits.** Payment is a grouping dimension. The file has no order key, SKU, session, device, reason, returned quantity, refund amount, currency, or labeled churn window. Merchandise value describes purchased items. The bounds vary assumptions about missing flags.

**Methods.** Lock the decision before charting, test accuracy, completeness, and fitness for purpose, and independently verify the raw-row calculations. Use missing-outcome bounds to test the stability of a priority. [Poom’s dashboard workflow](https://iampoom.com/blog/dashboard-5-skills) · [GAO data reliability](https://www.gao.gov/products/gao-20-283g) · [The AQuA Book](https://www.gov.uk/guidance/the-aqua-book#analysis) · [AHRQ missing-outcome sensitivity](https://effectivehealthcare.ahrq.gov/sites/default/files/pdf/missing-data-registries-guide-3rd-ed-addendum-white-paper.pdf) · [Refund event fields](https://developers.google.com/analytics/devguides/collection/ga4/ecommerce#make_a_purchase_or_issue_a_refund)

**Run locally.** Open [index.html](index.html). With the original Kaggle ZIP at `data/raw/ecommerce-behavior.zip`, run `python data/returns-lab/build.py` from the workspace root. Use `--profile-only` for the [profile](../src/returns-lab/profile.sql) and [aggregate](../src/returns-lab/audit.sql) checks without rebuilding. [Kaggle source and discussion](https://www.kaggle.com/discussions/general/440219) · [Dataset and license notice](https://www.kaggle.com/datasets/shriyashjagtap/e-commerce-customer-for-behavior-analysis?select=ecommerce_customer_data_custom_ratios.csv) · [ODbL](https://opendatacommons.org/licenses/odbl/1-0/) · [Icons by IconSaga](https://iconsaga.com/)

