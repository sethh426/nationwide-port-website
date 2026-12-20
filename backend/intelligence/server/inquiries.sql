CREATE TABLE IF NOT EXISTS port_inquiries (id uuid PRIMARY KEY, role text NOT NULL CHECK(role IN ('landowner','builder')), payload text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
