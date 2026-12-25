-- Additive migration. Apply through the controlled schema activation process.
CREATE TABLE IF NOT EXISTS port_propsignal_oauth (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  payload text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
