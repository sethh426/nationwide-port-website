#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ $EUID -ne 0 ]]; then echo "Run with sudo bash deploy/setup-inquiry.sh"; exit 1; fi
site=/etc/nginx/sites-enabled/nationwide-port-website
[[ -f "$site" ]] || { echo "Expected nginx site not found; no changes made."; exit 1; }
PYTHONDONTWRITEBYTECODE=1 python3 -m unittest discover -s tests -v
if [[ ! -f /etc/port-gmail-oauth.json ]]; then
  echo "Gmail OAuth credentials missing. Complete OAuth authorization first."
  exit 1
fi
chown root:root /etc/port-gmail-oauth.json
chmod 600 /etc/port-gmail-oauth.json
python3 - <<'CHECK'
import json
with open("/etc/port-gmail-oauth.json") as f:
    d = json.load(f)
for key in ("client_id", "client_secret", "refresh_token"):
    if not isinstance(d.get(key), str) or not d[key].strip():
        raise SystemExit("Incomplete Gmail OAuth configuration.")
print("Gmail OAuth configuration verified.")
CHECK
test -s /etc/port/inquiry-token || {
  echo "Storage credential missing."
  exit 1
}
systemctl is-active --quiet port-intelligence || {
  echo "Intelligence backend unavailable."
  exit 1
}
apt-get install -y gunicorn
install -d -m 0755 /opt/port-inquiry
install -m 0644 server/land_inquiry.py /opt/port-inquiry/land_inquiry.py
install -m 0644 deploy/port-inquiry.service /etc/systemd/system/port-inquiry.service
install -m 0644 deploy/port-inquiry-nginx-zones.conf /etc/nginx/conf.d/port-inquiry-zones.conf
install -m 0644 deploy/port-inquiry-nginx-location.conf /etc/nginx/snippets/port-inquiry-location.conf
install -d -m 0755 /etc/systemd/system/port-inquiry.service.d
install -m 0644 deploy/port-inquiry-storage.conf /etc/systemd/system/port-inquiry.service.d/storage.conf
systemctl daemon-reload
systemctl enable port-inquiry
systemctl restart port-inquiry
for i in {1..10}; do if curl -fsS http://127.0.0.1:8712/health; then break; fi; sleep 1; done
curl -fsS http://127.0.0.1:8712/health
backup=$(mktemp /root/port-nginx-backup.XXXXXX)
cp -L "$site" "$backup"
python3 - "$site" <<'PY'
import pathlib,sys,re
p=pathlib.Path(sys.argv[1]).resolve()
s=p.read_text()
line="    include /etc/nginx/snippets/port-inquiry-location.conf;"
if line.strip() not in s:
    pattern=r'(?m)^([ \t]*root /var/www/nationwide-port-website;[ \t]*)$'
    if len(re.findall(pattern,s))!=1:
        raise SystemExit("Expected one PORT document root; inspect nginx manually.")
    p.write_text(re.sub(pattern,lambda m:m.group(0)+"\n"+line,s))
PY
if ! nginx -t; then cat "$backup" > "$site"; echo "Nginx configuration restored."; exit 1; fi
systemctl reload nginx
curl -fsS -H 'Accept: application/json' https://nationwideport.com/api/land-inquiry
echo
echo "Configuration installed. Storage readiness verified."
