BEGIN;

ALTER TABLE port_inquiries
ADD COLUMN IF NOT EXISTS lead_status text
NOT NULL DEFAULT 'new'
CHECK (lead_status IN (
 'new','contacted','qualified','matched',
 'negotiating','converted','disqualified','archived'
));

ALTER TABLE port_inquiries
ADD COLUMN IF NOT EXISTS management_payload text;

ALTER TABLE port_inquiries
ADD COLUMN IF NOT EXISTS follow_up_date date;

ALTER TABLE port_inquiries
ADD COLUMN IF NOT EXISTS updated_at timestamptz
NOT NULL DEFAULT now();

CREATE TABLE IF NOT EXISTS port_lead_activity (
 id uuid PRIMARY KEY,
 inquiry_id uuid NOT NULL
 REFERENCES port_inquiries(id),
 action text NOT NULL,
 payload text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS port_lead_status_idx
ON port_inquiries(lead_status);

CREATE INDEX IF NOT EXISTS port_lead_followup_idx
ON port_inquiries(follow_up_date);

CREATE INDEX IF NOT EXISTS port_lead_activity_idx
ON port_lead_activity(inquiry_id,created_at);

COMMIT;
