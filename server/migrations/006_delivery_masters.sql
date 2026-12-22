-- Bangalore Master and Chennai Master: the delivery locations the store serves.
-- One row per pincode; a pincode can only exist once, in one city.
CREATE TABLE delivery_locations (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  city          TEXT    NOT NULL CHECK (city IN ('Bangalore', 'Chennai')),
  location_name TEXT    NOT NULL,
  pincode       TEXT    NOT NULL UNIQUE CHECK (length(pincode) = 6),
  distance_km   REAL    NOT NULL CHECK (distance_km >= 0 AND distance_km <= 2500),
  delivery_days INTEGER NOT NULL CHECK (delivery_days BETWEEN 1 AND 30),
  status        TEXT    NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at    TEXT    NOT NULL,
  updated_at    TEXT    NOT NULL
);
CREATE INDEX delivery_locations_city ON delivery_locations (city);
