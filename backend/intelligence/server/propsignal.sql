-- Additive migration. Apply through the controlled schema activation process.
CREATE TABLE IF NOT EXISTS port_propsignal_markets (
  market_key text PRIMARY KEY CHECK (market_key ~ '^[a-f0-9]{64}$'),
  payload text NOT NULL,
  checked_at timestamptz NOT NULL DEFAULT now()
);
