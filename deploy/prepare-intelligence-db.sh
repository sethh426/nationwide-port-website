#!/usr/bin/env bash
# Run locally on OVH as root, after reviewing. Never run against an existing database.
set -euo pipefail
umask 077
[[ $(id -u) == 0 ]] || { echo "Run as root"; exit 1; }
command -v psql >/dev/null || { echo "Install PostgreSQL first"; exit 1; }
command -v openssl >/dev/null
[[ ! -e /etc/port/intelligence.env ]] || { echo "Existing configuration; refusing to overwrite"; exit 1; }
if runuser -u postgres -- psql -Atqc "SELECT 1 FROM pg_database WHERE datname='port_intelligence'" | grep -q 1; then echo "Database exists; refusing to overwrite"; exit 1; fi
if runuser -u postgres -- psql -Atqc "SELECT 1 FROM pg_roles WHERE rolname='port_intelligence'" | grep -q 1; then echo "Role exists; refusing to overwrite"; exit 1; fi
id portintelligence >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin portintelligence
install -d -m 0700 /etc/port
password=$(openssl rand -hex 32)
key=$(openssl rand -hex 32)
token=$(openssl rand -hex 32)
enroll=$(openssl rand -hex 32)
runuser -u postgres -- psql -v ON_ERROR_STOP=1 <<SQL
CREATE ROLE port_intelligence LOGIN PASSWORD '$password' NOSUPERUSER NOCREATEDB NOCREATEROLE;
CREATE DATABASE port_intelligence;
SQL
runuser -u postgres -- psql -d port_intelligence -v ON_ERROR_STOP=1 <<SQL
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO port_intelligence;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO port_intelligence;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO port_intelligence;
SQL
printf 'DATABASE_URL=postgresql://port_intelligence:%s@127.0.0.1:5432/port_intelligence\nPORT_DATA_KEY=%s\nPORT_INQUIRY_TOKEN=%s\nPORT_ENROLLMENT_TOKEN=%s\n' "$password" "$key" "$token" "$enroll" > /etc/port/intelligence.env
chmod 0600 /etc/port/intelligence.env
echo "Database and protected configuration created. Apply reviewed migrations as postgres before starting the service."
