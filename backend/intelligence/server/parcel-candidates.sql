-- Additive migration; apply only through controlled schema activation.
CREATE TABLE IF NOT EXISTS port_parcel_candidates (
 id uuid PRIMARY KEY,
 state text NOT NULL CHECK (state ~ '^[A-Z]{2}$'),
 jurisdiction_id text NOT NULL CHECK (length(jurisdiction_id) BETWEEN 1 AND 100),
 assessment_id text NOT NULL CHECK (length(assessment_id) BETWEEN 1 AND 300),
 evidence jsonb NOT NULL CHECK (jsonb_typeof(evidence) = 'object'),
 status text NOT NULL DEFAULT 'research' CHECK (status IN ('research','qualified','rejected','archived')),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(state,jurisdiction_id,assessment_id)
);
