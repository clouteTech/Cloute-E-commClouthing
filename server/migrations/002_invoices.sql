-- One invoice per order. The number is unique, and the figures are frozen when the invoice is issued.
CREATE TABLE invoices (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  invoice_number TEXT    NOT NULL UNIQUE,
  invoice_year   INTEGER NOT NULL,
  sequence       INTEGER NOT NULL,
  order_id       TEXT    NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
  user_id        TEXT    NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  generated_at   TEXT    NOT NULL,
  data_json      TEXT    NOT NULL,
  UNIQUE (invoice_year, sequence)
);
CREATE INDEX idx_invoices_user ON invoices(user_id);
