-- This profile covers the entire file. Churn counts each consistently labeled ID once.
WITH customer_flags AS (
    SELECT customer_id, min(churn) AS min_flag, max(churn) AS max_flag
    FROM purchases
    GROUP BY customer_id
), purchase_checks AS (
    SELECT count(*) AS records,
           min(purchase_date) AS first_purchase,
           max(purchase_date) AS last_purchase,
           count(*) FILTER (WHERE age = customer_age) AS age_matches,
           count(*) FILTER (WHERE reported_amount = price * quantity) AS amount_matches,
           count(*) FILTER (WHERE reported_amount > price * quantity) AS amount_above,
           count(*) FILTER (WHERE reported_amount < price * quantity) AS amount_below,
           sum(reported_amount) AS reported_value,
           sum(price * quantity) AS merchandise_value,
           sum(reported_amount) FILTER (WHERE returned = 1) AS flagged_reported_value,
           sum(price * quantity) FILTER (WHERE returned = 1) AS flagged_merchandise_value,
           count(*) FILTER (WHERE returned = 1) AS returned,
           count(*) FILTER (WHERE returned = 0) AS no_return,
           count(*) FILTER (WHERE returned IS NULL) AS unknown,
           count(*) FILTER (WHERE churn = 1) AS churn_purchase_rows
    FROM purchases
), customer_checks AS (
    SELECT count(*) AS customer_ids,
           count(*) FILTER (WHERE min_flag = max_flag) AS consistent_customer_ids,
           count(*) FILTER (WHERE min_flag = 1 AND max_flag = 1) AS churn_customer_ids
    FROM customer_flags
)
SELECT * FROM purchase_checks CROSS JOIN customer_checks;
