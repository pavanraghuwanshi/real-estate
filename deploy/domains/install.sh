#!/usr/bin/env bash
# One-time setup of the CRM domain helper on the Apache server (Ubuntu/Debian).
# Run as root from the project folder:  sudo bash deploy/domains/install.sh
# Safe to run again, e.g. after updating the helper. See README.md.
set -euo pipefail

[ "$(id -u)" = 0 ] || { echo "Please run with sudo."; exit 1; }
here="$(cd "$(dirname "$0")" && pwd)"
conf=/etc/crm-domains.conf

for tool in apache2ctl python3 curl; do
  command -v "$tool" >/dev/null || { echo "Missing: $tool. Install it first."; exit 1; }
done
command -v certbot >/dev/null || { echo "Missing: certbot. Install it first:  sudo apt install certbot"; exit 1; }

apache2ctl configtest || { echo "Apache already has an error in its settings. Fix it first; nothing was changed."; exit 1; }

if [ ! -f "$conf" ]; then
  install -m 600 -o root -g root "$here/crm-domains.conf.example" "$conf"
  echo
  echo "Created $conf. Fill it in, then run this script again:"
  echo "  sudo nano $conf"
  exit 0
fi
chown root:root "$conf"
chmod 600 "$conf"
for key in CRM_URL DOMAIN_WORKER_TOKEN LETSENCRYPT_EMAIL; do
  grep -Eq "^$key=.+" "$conf" || { echo "$key is empty in $conf."; exit 1; }
done

backup="/root/apache2-before-crm-domains-$(date +%Y%m%d-%H%M%S).tar.gz"
tar -czf "$backup" -C /etc apache2
echo "Backup of the Apache settings: $backup"

missing=()
for mod in ssl proxy proxy_http headers rewrite alias; do
  [ -e "/etc/apache2/mods-enabled/$mod.load" ] || missing+=("$mod")
done
if [ "${#missing[@]}" -gt 0 ]; then
  echo "Switching on Apache modules: ${missing[*]}"
  a2enmod "${missing[@]}" >/dev/null
  if ! apache2ctl configtest; then
    a2dismod -f "${missing[@]}" >/dev/null
    echo "Apache did not accept the modules, so they were switched off again."
    exit 1
  fi
  systemctl reload apache2
fi

# A copy only root can change: the CRM's own user must not be able to edit what root runs.
install -d -m 755 -o root -g root /usr/local/lib/crm-domains /var/www/crm-domains
install -m 755 -o root -g root "$here/crm_domains.py" /usr/local/lib/crm-domains/crm_domains.py

cat > /etc/systemd/system/crm-domains.service <<'UNIT'
[Unit]
Description=Put CRM client domains live on Apache
After=network-online.target apache2.service

[Service]
Type=oneshot
ExecStart=/usr/bin/python3 -I /usr/local/lib/crm-domains/crm_domains.py
TimeoutStartSec=30min
UNIT
cat > /etc/systemd/system/crm-domains.timer <<'UNIT'
[Unit]
Description=Ask the CRM for new client domains every minute

[Timer]
OnBootSec=1min
OnUnitInactiveSec=1min

[Install]
WantedBy=timers.target
UNIT
systemctl daemon-reload

echo "Test run:"
if systemctl start crm-domains.service; then
  systemctl enable --now crm-domains.timer
  echo "Done. Domains added in the CRM now go live by themselves."
else
  journalctl -u crm-domains.service -n 15 --no-pager
  echo "The helper could not reach the CRM. Check CRM_URL and DOMAIN_WORKER_TOKEN in $conf, then run this again."
  exit 1
fi
