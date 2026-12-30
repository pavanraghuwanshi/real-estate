# Client domains on our own server

The Super Admin adds a domain in the CRM (**Custom Domains**). The CRM checks its DNS. A small helper on
the server then creates the Apache site, gets the SSL certificate and reports back. Certificates renew by themselves.

## Install once

1. Make a secret: `openssl rand -hex 32`
2. Add to the CRM's `.env`, then rebuild and restart the CRM:

   ```
   SERVER_PUBLIC_IP=<public IP of this server>
   DOMAIN_WORKER_TOKEN=<the secret>
   NEXT_PUBLIC_PLATFORM_DOMAIN=<the CRM's own domain, if not set already>
   ```
3. `sudo bash deploy/domains/install.sh` creates `/etc/crm-domains.conf` and stops.
4. Fill in `/etc/crm-domains.conf`: the CRM's local address, the same secret, an email address, and your other
   apps' domains under `PROTECTED_DOMAINS`.
5. Run `sudo bash deploy/domains/install.sh` again.

Ports 80 and 443 must be open. After an update of `crm_domains.py`, run the install script again.

## What protects the other apps

- The helper only writes its own files: `/etc/apache2/sites-enabled/zz-crm-client-<domain>.conf`.
- A domain that another Apache site already uses is refused.
- Every new file is tested first. If Apache does not accept it, it is taken back and the running sites stay as they are.
- Apache is reloaded gracefully, so open connections finish. Without a change there is no reload.
- The CRM has no root access. It only keeps a list; the helper reads it.

A graceful reload is still a reload of the one shared Apache. Only a second IP address or server would avoid it completely.

## Look and undo

```
journalctl -u crm-domains.service -n 50        # what happened
sudo systemctl start crm-domains.service       # run now
sudo systemctl disable --now crm-domains.timer # switch off; live domains keep working
```

To take one domain off, remove it in the CRM.
