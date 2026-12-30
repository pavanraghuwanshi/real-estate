#!/usr/bin/env python3
"""
Puts the CRM's client domains live on Apache. Runs as root from a systemd timer.

Rules that keep the other sites on this server safe:
  * it only ever writes, changes or deletes its own files:
    <APACHE_DIR>/sites-enabled/zz-crm-client-<domain>.conf
  * a domain that another Apache file already uses is refused, never taken over
  * nothing is touched while the Apache configuration has an error of its own
  * every new file is checked with "configtest"; if it fails, that file is put
    back as it was and Apache is not reloaded because of it
  * Apache is only ever reloaded gracefully (open connections finish), once or
    twice per run however many domains there are, and not at all without changes
"""
import json
import os
import re
import subprocess
import sys
import tempfile
import urllib.request

CONFIG_FILE = os.environ.get("CRM_DOMAINS_CONF", "/etc/crm-domains.conf")
PREFIX = "zz-crm-client-"  # "zz": loaded last, so never the server's default site
MARKER = "# Managed by the CRM (crm-domains). Changes made by hand are overwritten."
HOSTNAME = re.compile(r"^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$")
DEFAULTS = {
    "APACHE_DIR": "/etc/apache2",
    "APACHE_CTL": "apache2ctl",
    "RELOAD_CMD": "systemctl reload apache2",
    "CERTBOT": "certbot",
    "LETSENCRYPT_DIR": "/etc/letsencrypt",
    "ACME_ROOT": "/var/www/crm-domains",
    "HTTP_PORT": "80",
    "HTTPS_PORT": "443",
    "PROTECTED_DOMAINS": "",
}
REQUIRED = ["CRM_URL", "DOMAIN_WORKER_TOKEN", "LETSENCRYPT_EMAIL"]


class JobError(Exception):
    """A problem the Super Admin should read in the CRM."""


def log(text):
    print(text, flush=True)


def load_config(path=CONFIG_FILE):
    cfg = dict(DEFAULTS)
    with open(path, encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                key, value = line.split("=", 1)
                cfg[key.strip()] = value.strip().strip('"')
    missing = [k for k in REQUIRED if not cfg.get(k)]
    if missing:
        sys.exit("Missing in %s: %s" % (path, ", ".join(missing)))
    cfg["CRM_URL"] = cfg["CRM_URL"].rstrip("/")
    if not re.match(r"^https?://[A-Za-z0-9.:\[\]-]+$", cfg["CRM_URL"]):
        sys.exit("CRM_URL must look like http://127.0.0.1:3000")
    return cfg


def run(args, timeout=60):
    """Runs a program without a shell; returns (ok, output)."""
    try:
        p = subprocess.run(args, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=timeout)
        return p.returncode == 0, p.stdout.decode("utf-8", "replace").strip()
    except (OSError, subprocess.TimeoutExpired) as e:
        return False, str(e)


class Crm:
    def __init__(self, cfg):
        self.url = cfg["CRM_URL"] + "/api/internal/domain-worker"
        self.token = cfg["DOMAIN_WORKER_TOKEN"]

    def _call(self, body=None):
        req = urllib.request.Request(
            self.url,
            data=None if body is None else json.dumps(body).encode(),
            headers={"Authorization": "Bearer " + self.token, "Content-Type": "application/json"},
        )
        with urllib.request.urlopen(req, timeout=45) as res:
            return json.loads(res.read().decode())

    def jobs(self):
        return self._call().get("jobs", [])

    def report(self, job, ok, message=""):
        try:
            self._call({"job": job["job"], "ok": ok, "message": message})
        except (OSError, ValueError) as e:  # the job stays in the list and is tried again
            log("%s: the CRM could not be told: %s" % (job.get("hostname"), e))


class Apache:
    def __init__(self, cfg):
        self.cfg = cfg
        self.sites = os.path.join(cfg["APACHE_DIR"], "sites-enabled")

    def path(self, host):
        return os.path.join(self.sites, PREFIX + host + ".conf")

    def configtest(self):
        return run(self.cfg["APACHE_CTL"].split() + ["configtest"])

    def reload(self):
        return run(self.cfg["RELOAD_CMD"].split())

    def names(self):
        """Every name Apache already serves → the file it comes from."""
        ok, out = run(self.cfg["APACHE_CTL"].split() + ["-t", "-D", "DUMP_VHOSTS"])
        if not ok:
            raise JobError("The Apache site list could not be read.")
        found, current = {}, ""
        for line in out.splitlines():
            m = re.search(r"(\S+)\s+\((.+):\d+\)\s*$", line)
            if m:
                current = m.group(2)
                found.setdefault(m.group(1).lower(), set()).add(current)
                continue
            m = re.match(r"\s*(?:wild )?alias\s+(\S+)", line)
            if m and current:
                found.setdefault(m.group(1).lower(), set()).add(current)
        # that list leaves out aliases when an address has only one site: read the files as well
        ok, out = run(self.cfg["APACHE_CTL"].split() + ["-t", "-D", "DUMP_INCLUDES"])
        files = set(re.findall(r"^\s*\(\S+\)\s+(.+?)\s*$", out, re.M)) if ok else set()
        files.update(os.path.join(self.sites, f) for f in os.listdir(self.sites))
        for path in files:
            try:
                with open(path, encoding="utf-8", errors="replace") as f:
                    text = f.read()
            except OSError:
                continue
            for line in re.findall(r"^\s*Server(?:Name|Alias)\s+(.+)$", text, re.M | re.I):
                for name in line.split():
                    name = re.sub(r"^https?://|:\d+$", "", name.strip('"').lower())
                    found.setdefault(name, set()).add(path)
        return found

    def used_elsewhere(self, host, names):
        for name, files in names.items():
            pattern = "^" + re.escape(name).replace(r"\*", ".*").replace(r"\?", ".") + "$"
            if re.match(pattern, host):
                for f in files:
                    if not os.path.basename(f).startswith(PREFIX):
                        return f
        return ""

    def read(self, host):
        try:
            with open(self.path(host), encoding="utf-8") as f:
                return f.read()
        except FileNotFoundError:
            return None

    def put(self, host, text):
        """Writes (or with None deletes) the domain's own file in one step."""
        path = self.path(host)
        old = self.read(host)
        if old is not None and MARKER not in old:
            raise JobError("%s was not made by the CRM, so it was left alone." % path)
        if text is None:
            if old is not None:
                os.remove(path)
            return
        fd, tmp = tempfile.mkstemp(dir=self.cfg["APACHE_DIR"], prefix=".crm-domain-")
        with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as f:
            f.write(text)
        os.chmod(tmp, 0o644)
        os.replace(tmp, path)

    def change(self, host, text):
        """put() + configtest; puts the old file back when Apache does not accept it."""
        old = self.read(host)
        if old == text:
            return False
        self.put(host, text)
        ok, out = self.configtest()
        if not ok:
            self.put(host, old)
            raise JobError("Apache did not accept the settings, nothing was changed. " + out[-300:])
        return True


def cert_name(host):
    return "crm-" + host


def vhosts(cfg, host, alias, with_ssl):
    names = "    ServerName %s\n" % host + ("    ServerAlias %s\n" % alias if alias else "")
    text = """%s
<VirtualHost *:%s>
%s    DocumentRoot "%s"
    <Directory "%s">
        Options None
        AllowOverride None
        Require all granted
    </Directory>
    RedirectMatch permanent ^/(?!\\.well-known/acme-challenge/)(.*)$ https://%s/$1
</VirtualHost>
""" % (MARKER, cfg["HTTP_PORT"], names, cfg["ACME_ROOT"], cfg["ACME_ROOT"], host)
    if not with_ssl:
        return text
    live = "%s/live/%s" % (cfg["LETSENCRYPT_DIR"], cert_name(host))
    www = ""
    if alias:
        www = """    RewriteEngine On
    RewriteCond %%{HTTP_HOST} ^%s(:\\d+)?$ [NC]
    RewriteRule ^ https://%s%%{REQUEST_URI} [R=301,L,NE]
""" % (alias.replace(".", "\\."), host)
    return text + """
<VirtualHost *:%s>
%s    SSLEngine on
    SSLCertificateFile "%s/fullchain.pem"
    SSLCertificateKeyFile "%s/privkey.pem"
%s    # visitors cannot pretend to be another client's domain or address
    RequestHeader unset X-Forwarded-Host early
    RequestHeader unset X-Forwarded-For early
    RequestHeader set X-Forwarded-Proto "https"
    ProxyRequests Off
    ProxyPreserveHost On
    ProxyTimeout 120
    ProxyPass / %s/
    ProxyPassReverse / %s/
</VirtualHost>
""" % (cfg["HTTPS_PORT"], names, live, live, www, cfg["CRM_URL"], cfg["CRM_URL"])


def get_certificate(cfg, host, alias):
    args = cfg["CERTBOT"].split() + [
        "certonly", "--webroot", "-w", cfg["ACME_ROOT"], "--cert-name", cert_name(host),
        "--non-interactive", "--agree-tos", "-m", cfg["LETSENCRYPT_EMAIL"],
        "--keep-until-expiring", "--renew-with-new-domains",
        # runs again at every renewal, for this certificate only
        "--deploy-hook", "%s configtest && %s" % (cfg["APACHE_CTL"], cfg["RELOAD_CMD"]),
        "-d", host,
    ] + (["-d", alias] if alias else [])
    ok, out = run(args, timeout=240)
    if ok:
        return
    log("certbot failed for %s:\n%s" % (host, out))
    if "too many" in out.lower() or "ratelimited" in out.lower():
        raise JobError("Let's Encrypt has paused this domain after too many tries. Please try again later.")
    detail = re.search(r"Detail:\s*(.+)", out)
    raise JobError("The SSL certificate was refused: " + (detail.group(1) if detail else out[-300:])[:400])


def https_works(cfg, host):
    port = cfg["HTTPS_PORT"]
    return run(
        ["curl", "-sS", "-o", os.devnull, "--max-time", "20", "--resolve", "%s:%s:127.0.0.1" % (host, port),
         "https://%s:%s/robots.txt" % (host, port)], timeout=30)


def process(cfg, crm, apache, certificate=get_certificate, check=https_works):
    jobs = crm.jobs()
    if not jobs:
        return
    ok, out = apache.configtest()
    if not ok:
        log("Apache configuration already has an error, nothing done:\n" + out)
        for job in jobs:
            if job.get("action") == "setup":
                crm.report(job, False, "The Apache settings on the server already contain an error (not from this domain). "
                                       "Nothing was changed. Fix that first: " + out[-250:])
        return

    protected = [d.lower() for d in re.split(r"[,\s]+", cfg["PROTECTED_DOMAINS"]) if d]
    names = apache.names()
    setups, removals, need_reload = [], [], False

    def fail(job, error):
        log("%s: %s" % (job.get("hostname"), error))
        crm.report(job, False, str(error))

    for job in jobs:
        host, alias = str(job.get("hostname", "")), str(job.get("alias", ""))
        try:
            if not HOSTNAME.match(host) or (alias and not HOSTNAME.match(alias)):
                raise JobError("This is not a valid domain name.")
            if host in protected:
                raise JobError("This domain is on the server's protected list.")
            if job.get("action") == "remove":
                before = apache.read(host)
                if before is None or MARKER not in before:
                    crm.report(job, True)  # never set up by us
                else:
                    need_reload = apache.change(host, None) or need_reload
                    removals.append((job, host))
                continue
            other = apache.used_elsewhere(host, names)
            if other:
                raise JobError("Another site on this server already uses this domain (%s). Nothing was changed." % other)
            if alias and (alias in protected or apache.used_elsewhere(alias, names)):
                alias = ""
            before = apache.read(host)
            # a domain that is already live keeps its HTTPS part while the certificate is renewed
            if before is None or "SSLEngine" not in before or (alias and "ServerAlias %s\n" % alias not in before):
                keep_ssl = before is not None and "SSLEngine" in before
                need_reload = apache.change(host, vhosts(cfg, host, alias, keep_ssl)) or need_reload
            setups.append((job, host, alias, before))
        except (JobError, OSError) as e:
            fail(job, e)

    if need_reload:
        ok, out = apache.reload()
        if not ok:
            log("reload failed: " + out)

    need_reload, ready = False, []
    for job, host, alias, before in setups:
        try:
            certificate(cfg, host, alias)
            need_reload = apache.change(host, vhosts(cfg, host, alias, True)) or need_reload
            ready.append((job, host))
        except (JobError, OSError) as e:
            try:
                need_reload = apache.change(host, before) or need_reload
            except (JobError, OSError) as e2:
                log("%s: could not put the old file back: %s" % (host, e2))
            fail(job, e)

    reloaded, out = apache.reload() if need_reload else (True, "")
    for job, host in ready:
        ok, detail = check(cfg, host) if reloaded else (False, out)
        if ok:
            log("%s is live" % host)
            crm.report(job, True)
        else:
            fail(job, "The certificate is ready, but https://%s does not answer yet: %s" % (host, detail[-250:]))

    for job, host in removals:
        run(cfg["CERTBOT"].split() + ["delete", "--cert-name", cert_name(host), "--non-interactive"], timeout=60)
        log("%s was removed" % host)
        crm.report(job, True)


def main():
    import fcntl

    cfg = load_config()
    lock = open("/run/crm-domains.lock", "w")
    try:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        return  # the previous run is still busy
    process(cfg, Crm(cfg), Apache(cfg))


if __name__ == "__main__":
    main()
