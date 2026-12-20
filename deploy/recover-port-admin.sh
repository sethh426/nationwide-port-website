#!/bin/bash
set -euo pipefail
umask 077

if [ "$(id -u)" -ne 0 ]; then
    echo "Root access required."
    exit 1
fi

read -r -p "Type RECOVER-PORT to confirm: " CONFIRM
[ "$CONFIRM" = "RECOVER-PORT" ] || exit 1

systemctl stop port-intelligence

runuser -u postgres -- psql \
-v ON_ERROR_STOP=1 -d port_intelligence <<'SQL'
BEGIN;
UPDATE port_admin_credentials
SET revoked_at = now()
WHERE revoked_at IS NULL;
DELETE FROM port_admin_sessions;
DELETE FROM port_auth_challenges;
COMMIT;
SQL

python3 <<'PY'
import os
import secrets
from pathlib import Path

p = Path("/etc/port/intelligence.env")
lines = p.read_text().splitlines()
lines = [x for x in lines
         if not x.startswith("PORT_ENROLLMENT_TOKEN=")]
lines.append("PORT_ENROLLMENT_TOKEN=" + secrets.token_hex(32))

tmp = p.with_suffix(".tmp")
fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
with os.fdopen(fd, "w") as f:
    f.write("\n".join(lines) + "\n")
os.replace(tmp, p)
PY

logger -t port-security "Administrator recovery performed"

systemctl start port-intelligence
systemctl is-active port-intelligence

echo "Recovery complete. New enrollment authorized."
