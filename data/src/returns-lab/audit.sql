-- Grain is one CSV purchase record. There is no order ID in this source.
-- Preserve blank return flags as NULL, separate from an explicit zero.
SELECT substr(purchase_date, 1, 4) AS purchase_year,
       category,
       payment_method,
       count(*) AS records,
       count(*) FILTER (WHERE returned = 1) AS returned,
       count(*) FILTER (WHERE returned = 0) AS not_returned,
       count(*) FILTER (WHERE returned IS NULL) AS unknown,
       sum(quantity) AS units,
       sum(CASE WHEN returned = 1 THEN price * quantity ELSE 0 END) AS flagged_value
FROM purchases
GROUP BY 1, 2, 3
ORDER BY 1, 2, 3;
