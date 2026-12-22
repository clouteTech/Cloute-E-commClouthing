-- Return, refund and exchange requests, their audit trail and the notifications they raise.
CREATE TABLE return_requests (
  id               TEXT PRIMARY KEY,                 -- RET-xxxxxxxx
  order_id         TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  user_id          TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  line_key         TEXT NOT NULL,
  product_json     TEXT NOT NULL,                    -- name, image, price, quantity, size, colour at request time
  type             TEXT NOT NULL CHECK (type IN ('return', 'exchange')),
  reason           TEXT NOT NULL,
  note             TEXT NOT NULL DEFAULT '',
  evidence_json    TEXT NOT NULL DEFAULT '[]',
  refund_amount    INTEGER NOT NULL DEFAULT 0,       -- whole rupees, worked out by the server
  refund_method    TEXT NOT NULL DEFAULT '',
  refund_reference TEXT NOT NULL DEFAULT '',         -- entered by the administrator when a refund is completed
  exchange_json    TEXT,                             -- requested replacement size / colour
  status           TEXT NOT NULL,
  rejection_reason TEXT NOT NULL DEFAULT '',
  delivered_on     TEXT NOT NULL,                    -- yyyy-MM-dd (IST) the order counted as delivered
  deadline_on      TEXT NOT NULL,                    -- last day a request could be made
  created_at       TEXT NOT NULL,
  updated_at       TEXT NOT NULL,
  UNIQUE (order_id, line_key)                        -- one request per order item
);
CREATE INDEX idx_returns_user ON return_requests(user_id, created_at);
CREATE INDEX idx_returns_status ON return_requests(status, created_at);

CREATE TABLE return_events (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  request_id TEXT NOT NULL REFERENCES return_requests(id) ON DELETE CASCADE,
  status     TEXT NOT NULL,
  note       TEXT NOT NULL DEFAULT '',
  actor_id   TEXT NOT NULL REFERENCES users(id),
  actor_role TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX idx_return_events_request ON return_events(request_id, id);

-- audience 'admin' is shared by every administrator; audience 'customer' belongs to user_id only.
CREATE TABLE notifications (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  audience   TEXT NOT NULL CHECK (audience IN ('admin', 'customer')),
  user_id    TEXT REFERENCES users(id) ON DELETE CASCADE,
  request_id TEXT REFERENCES return_requests(id) ON DELETE CASCADE,
  title      TEXT NOT NULL,
  message    TEXT NOT NULL,
  read_at    TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX idx_notifications_user ON notifications(user_id, id);
CREATE INDEX idx_notifications_audience ON notifications(audience, id);
