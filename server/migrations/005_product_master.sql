-- Product Master: availability status and a sold counter per product.
ALTER TABLE products ADD COLUMN status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive'));
ALTER TABLE products ADD COLUMN sold INTEGER NOT NULL DEFAULT 0 CHECK (sold >= 0);

-- Units already sold = units on orders that were not cancelled.
UPDATE products SET sold = COALESCE((
  SELECT SUM(json_extract(line.value, '$.quantity'))
  FROM orders o, json_each(o.lines_json) line
  WHERE o.cancelled_at IS NULL AND json_extract(line.value, '$.productId') = products.id
), 0);
