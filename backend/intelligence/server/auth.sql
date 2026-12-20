-- Apply separately using a migration role, not the application role.
CREATE TABLE IF NOT EXISTS port_admin_credentials (
 credential_id text PRIMARY KEY,
 public_key bytea NOT NULL,
 counter bigint NOT NULL CHECK (counter >= 0),
 created_at timestamptz NOT NULL DEFAULT now(),
 revoked_at timestamptz
);
CREATE TABLE IF NOT EXISTS port_auth_challenges (
 token_hash text PRIMARY KEY,
 challenge text NOT NULL,
 expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS port_admin_sessions (
 token_hash text PRIMARY KEY,
 credential_id text NOT NULL REFERENCES port_admin_credentials(credential_id),
 expires_at timestamptz NOT NULL
);
