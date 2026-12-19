#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ $EUID -ne 0 ]]; then echo "Run with sudo bash deploy/setup-inquiry.sh"; exit 1; fi
site=/etc/nginx/sites-enabled/nationwide-port-website
[[ -f "$site" ]] || { echo "Expected nginx site not found; no changes made."; exit 1; }
python3 -m unittest discover -s tests -v
if [[ ! -f /etc/port-inquiry.env ]]; then
  echo "Enter the Google app password for nationwideport@gmail.com (not your regular password)."
  read -r -s -p "App password: " pw
  echo
  pw="${pw// /}"
  [[ "$pw" =~ ^[a-zA-Z0-9]{16}$ ]] || { echo "Expected a 16-character app password."; exit 1; }
  umask 077
  printf 'PORT_SMTP_HOST=smtp.gmail.com\nPORT_SMTP_PORT=587\nPORT_SMTP_USERNAME=nationwideport@gmail.com\nPORT_SMTP_PASSWORD=%s\nPORT_INQUIRY_FROM=nationwideport@gmail.com\nPORT_INQUIRY_TO=nationwideport@gmail.com\n' "$pw" > /etc/port-inquiry.env
  unset pw
fi
chmod 600 /etc/port-inquiry.env
apt-get install -y gunicorn
install -d -m 0755 /opt/port-inquiry
install -m 0644 server/land_inquiry.py /opt/port-inquiry/land_inquiry.py
install -m 0644 deploy/port-inquiry.service /etc/systemd/system/port-inquiry.service
install -m 0644 deploy/port-inquiry-nginx-zones.conf /etc/nginx/conf.d/port-inquiry-zones.conf
install -m 0644 deploy/port-inquiry-nginx-location.conf /etc/nginx/snippets/port-inquiry-location.conf
systemctl daemon-reload
systemctl enable port-inquiry
systemctl restart port-inquiry
for i in {1..10}; do if curl -fsS http://127.0.0.1:8712/health; then break; fi; sleep 1; done
curl -fsS http://127.0.0.1:8712/health
echo "Sending two clearly labeled setup tests to your PORT inbox."
for role in landowner builder; do
  curl -fsS http://127.0.0.1:8712/api/land-inquiry \
    -H 'Origin: https://nationwideport.com' -H 'Accept: application/json' \
    --data-urlencode "role=$role" --data-urlencode 'name=PORT setup test' \
    --data-urlencode 'email=nationwideport@gmail.com' \
    --data-urlencode 'property=TEST ONLY - not a real lead'
  echo
done
read -r -p "Confirm both setup emails arrived in nationwideport@gmail.com (type YES): " confirmed
[[ "$confirmed" == YES ]] || { echo "Public endpoint not enabled. Verify inbox and rerun."; exit 1; }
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
echo "Configuration installed and test delivery confirmed by owner."
