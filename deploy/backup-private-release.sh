#!/usr/bin/env bash
# Run manually as root after provisioning a dedicated GPG recipient.
set -euo pipefail
umask 077
[[ $EUID -eq 0 ]] || { echo "Root required"; exit 1; }
recipient_file=/etc/port/backup-recipient
[[ -f "$recipient_file" && ! -L "$recipient_file" ]] || { echo "Backup recipient not configured"; exit 1; }
recipient=$(cat "$recipient_file")
[[ "$recipient" =~ ^[A-Fa-f0-9]{40}$ ]] || { echo "Invalid recipient fingerprint"; exit 1; }
install -d -m 700 /var/backups/port-intelligence/releases
dir=$(mktemp -d /var/backups/port-intelligence/releases/release.XXXXXXXX)
trap 'rm -f -- "$dir/database.gpg.partial"' EXIT
# OpenPGP integrity-protected encryption; private recovery key stays off-server.
runuser -u postgres -- pg_dump --format=custom --dbname=port_intelligence |
  gpg --batch --no-tty --trust-model always --recipient "$recipient" --encrypt --output "$dir/database.gpg.partial"
test -s "$dir/database.gpg.partial"
mv "$dir/database.gpg.partial" "$dir/database.gpg"
(cd "$dir" && sha256sum database.gpg > SHA256SUMS)
echo "Encrypted backup created: $dir"
echo "Recovery verification requires the offline private key; do not activate migrations until verified."
