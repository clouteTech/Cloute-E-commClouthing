-- Product catalogue and stock, managed by the administrator. Seeded from data/catalogue.json on first start.
CREATE TABLE products (
  id         TEXT PRIMARY KEY,
  data_json  TEXT NOT NULL,
  stock      INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  updated_at TEXT NOT NULL
);
