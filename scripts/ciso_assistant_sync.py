#!/usr/bin/env python3
"""Keep a CISO Assistant instance up to date with the Kreslenyk libraries.

Kreslenyk publishes a CISO Assistant library for each mapped act (a framework), its mapping to ISO/IEC 27001:2022 and
NIST CSF 2.0, and the risk scenarios (threats and reference controls). Each library has a version that goes up only
when its content changes. This script compares the versions on the site with those loaded in your instance, uploads
the newer ones and applies the update, as the "Update" button in CISO Assistant's library catalog does. It runs on
your side (cron, a scheduled CI job): the site cannot reach your instance and never sees your token.

By default it only updates libraries you have already loaded. To load new ones, name them with --add. An update that
removes a requirement, threat or reference control is held until you allow it with --allow-removals, because CISO
Assistant deletes a removed requirement together with its assessments.
It never touches your audits, risk assessments or applied controls beyond what CISO Assistant's own library update
does. Python 3.9+, standard library only.

  export CA_URL=https://ciso.example.org          # your instance (the /api suffix is optional)
  export CA_TOKEN=...                             # a personal access token: My Profile > Settings
  python3 ciso_assistant_sync.py --dry-run        # what would change
  python3 ciso_assistant_sync.py                  # update the libraries you have loaded
  python3 ciso_assistant_sync.py --add ua-nbu-95-2017 risk-scenarios   # also load these (an act brings its mapping)
  python3 ciso_assistant_sync.py --add all        # load every Kreslenyk library

Exit codes: 0 done (or nothing to do), 1 at least one library failed or was held, 2 bad arguments or the site/instance unreachable.
Guide: docs/CISO_ASSISTANT_SYNC.md in https://github.com/Ivan-Gokin/grc-foundation-ua
"""
import argparse
import json
import os
import ssl
import sys
import urllib.error
import urllib.parse
import urllib.request
import uuid

SITE = "https://ivan-gokin.github.io/grc-foundation-ua/"
INDEX_FORMAT = "grc-foundation-ua/ciso-assistant-index@1"
# CISO Assistant's answers to an upload that is not news (library/views.py, StoredLibrary.store_library_content)
NOT_NEWER = ("libraryAlreadyLoadedError", "libraryOutdatedError")


class Fail(Exception):
    pass


class Client:
    def __init__(self, api, token, ctx, timeout=60):
        self.api, self.token, self.ctx, self.timeout = api.rstrip("/"), token, ctx, timeout

    def call(self, method, path, body=None, headers=None):
        url = path if path.startswith("http") else f"{self.api}/{path.lstrip('/')}"
        req = urllib.request.Request(url, data=body, method=method,
                                     headers={"Authorization": f"Token {self.token}", "Accept": "application/json", **(headers or {})})
        try:
            with urllib.request.urlopen(req, context=self.ctx, timeout=self.timeout) as r:
                raw = r.read()
                return r.status, (json.loads(raw) if raw else None)
        except urllib.error.HTTPError as e:
            raw = e.read()
            try:
                data = json.loads(raw)
            except ValueError:
                data = raw.decode("utf-8", "replace")[:300]
            return e.code, data

    def loaded(self):
        """urn -> version of every loaded library (follows the limit/offset pages)."""
        out, url = {}, "loaded-libraries/?limit=500"
        while url:
            status, data = self.call("GET", url)
            if status == 401 or status == 403:
                raise Fail(f"the instance refused the token (HTTP {status}): check CA_TOKEN and its rights on libraries")
            if status != 200:
                raise Fail(f"could not list loaded libraries (HTTP {status}): {data}")
            rows = data.get("results", []) if isinstance(data, dict) else data
            for r in rows:
                out[r["urn"].lower()] = int(r.get("version") or 0)
            url = data.get("next") if isinstance(data, dict) else None
        return out

    def upload(self, filename, content):
        boundary = uuid.uuid4().hex
        body = (f"--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"{filename}\"\r\n"
                f"Content-Type: application/x-yaml\r\n\r\n").encode() + content + f"\r\n--{boundary}--\r\n".encode()
        return self.call("POST", "stored-libraries/upload/", body, {"Content-Type": f"multipart/form-data; boundary={boundary}"})

    def update(self, urn):
        return self.call("GET", f"loaded-libraries/{urllib.parse.quote(urn, safe=':')}/update/")


def fetch(url, ctx, timeout=60):
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "kreslenyk-ca-sync"}), context=ctx, timeout=timeout) as r:
            return r.read()
    except (urllib.error.URLError, OSError) as e:
        raise Fail(f"could not download {url}: {e}")


def plan(index, loaded, add):
    """What to do with each library: update, add, current, skip. Frameworks first, then risk, then mappings
    (a mapping library needs its act's framework, and CISO Assistant's ISO/IEC 27001 and CSF 2.0 libraries)."""
    libs = index["libraries"]
    wanted = set()
    if "all" in add:
        wanted = {lib["urn"].lower() for lib in libs}
    else:
        for name in add:
            n = name.lower()
            hits = [lib for lib in libs if n in (lib["urn"].lower(), lib["ref_id"].lower(), lib["file"].lower().removesuffix(".yaml"))]
            if not hits:
                raise Fail(f"--add {name}: no such library on the site (see {SITE}data/ciso-assistant/index.json)")
            for lib in hits:
                wanted.add(lib["urn"].lower())
                if lib["kind"] == "framework":  # an act brings its mapping to ISO/IEC 27001 and CSF 2.0
                    wanted |= {m["urn"].lower() for m in libs if m["kind"] == "mapping" and lib["urn"] in m["dependencies"]}
    steps = []
    for lib in libs:
        urn = lib["urn"].lower()
        have = loaded.get(urn)
        if have is not None:
            steps.append((("update" if lib["version"] > have else "current"), lib, have))
        elif urn in wanted:
            steps.append(("add", lib, None))
        else:
            steps.append(("skip", lib, None))
    return steps


def main(argv=None):
    ap = argparse.ArgumentParser(description="Update the Kreslenyk libraries in your CISO Assistant.",
                                 formatter_class=argparse.RawDescriptionHelpFormatter, epilog=__doc__.split("\n\n", 2)[2])
    ap.add_argument("--url", default=os.getenv("CA_URL", ""), help="your CISO Assistant (env CA_URL); /api is added if missing")
    ap.add_argument("--token", default=os.getenv("CA_TOKEN", ""), help="a personal access token (env CA_TOKEN); prefer the env variable")
    ap.add_argument("--site", default=os.getenv("KRESLENYK_SITE", SITE), help=f"where the libraries are published (default {SITE})")
    ap.add_argument("--add", nargs="*", default=[], metavar="LIB", help="also load these libraries: an act id (ua-nbu-95-2017), risk-scenarios, a urn, or all")
    ap.add_argument("--allow-removals", action="store_true",
                    help="apply updates that remove requirements, threats or controls (held by default: CISO Assistant deletes their assessments)")
    ap.add_argument("--dry-run", action="store_true", help="show what would change; write nothing")
    ap.add_argument("--ca-file", help="a CA certificate bundle for an instance with an internal certificate")
    ap.add_argument("--lang", choices=["en", "uk"], default="en", help="language of the change notes in the report")
    ap.add_argument("--json", action="store_true", help="print the report as JSON (for CI)")
    a = ap.parse_args(argv)
    if not a.url or not a.token:
        print("error: set CA_URL and CA_TOKEN (or --url and --token)", file=sys.stderr)
        return 2
    api = a.url.rstrip("/")
    api = api if api.endswith("/api") else api + "/api"
    ctx = ssl.create_default_context(cafile=a.ca_file) if a.ca_file else ssl.create_default_context()
    site = a.site.rstrip("/") + "/"
    report = []
    try:
        index = json.loads(fetch(site + "data/ciso-assistant/index.json", ssl.create_default_context()))
        if index.get("format") != INDEX_FORMAT:
            raise Fail(f"unexpected index format {index.get('format')!r}: update this script from {site}data/ciso-assistant/ciso_assistant_sync.py")
        ca = Client(api, a.token, ctx)
        steps = plan(index, ca.loaded(), a.add)
    except Fail as e:
        print(f"error: {e}", file=sys.stderr)
        return 2
    failed = 0
    for action, lib, have in steps:
        if action == "skip":
            continue
        row = {"library": lib["ref_id"] or lib["file"], "kind": lib["kind"], "urn": lib["urn"], "action": action,
               "from": have, "to": lib["version"], "note": lib.get(f"note_{a.lang}") or "", "result": ""}
        report.append(row)
        crossed = [v for v in lib.get("removals", []) if have is not None and v > have]
        if action == "update" and crossed and lib["kind"] != "mapping" and not a.allow_removals:
            row["action"] = "hold"
            row["result"] = (f"held: version {crossed[-1]} removed items, and CISO Assistant deletes a removed requirement "
                             "with its assessments; read the note, then rerun with --allow-removals")
            failed += 1
            continue
        if action == "current" or a.dry_run:
            row["result"] = "up to date" if action == "current" else "would " + action
            continue
        try:
            content = fetch(site + "data/ciso-assistant/" + lib["file"], ssl.create_default_context())
        except Fail as e:
            row["result"], failed = f"failed: {e}", failed + 1
            continue
        status, data = ca.upload(lib["file"], content)
        err = data.get("error") if isinstance(data, dict) else None
        if status >= 300 and err not in NOT_NEWER:
            detail = data.get("detail") if isinstance(data, dict) else data
            row["result"], failed = f"failed: upload HTTP {status} {err or ''} {detail or ''}".strip(), failed + 1
            continue
        if action == "add":
            row["result"] = "loaded" if status < 300 else f"already stored ({err})"
            continue
        status, data = ca.update(lib["urn"])
        if status < 300:
            row["result"] = "updated"
        elif status == 409:
            row["result"], failed = "needs a decision in CISO Assistant (score boundaries changed): open its library catalog", failed + 1
        else:
            row["result"], failed = f"failed: update HTTP {status} {data}", failed + 1
    if a.json:
        print(json.dumps({"site": site, "instance": api, "dry_run": a.dry_run, "libraries": report}, ensure_ascii=False, indent=1))
    else:
        changed = [r for r in report if r["action"] != "current"]
        print(f"Kreslenyk -> {api}{' (dry run)' if a.dry_run else ''}: {len(report)} libraries checked, {len(changed)} to change, {failed} failed")
        for r in changed:
            ver = f"{r['from']} -> {r['to']}" if r["from"] else f"new {r['to']}"
            print(f"  {r['action']:7} {r['library']:32} {ver:26} {r['result']}")
            if r["note"]:
                print(f"          {r['note']}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
