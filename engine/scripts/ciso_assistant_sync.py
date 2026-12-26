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

Before it uploads a library it checks the file against the sha256 the site's index.json gives for it, and refuses it
on a mismatch. That catches a damaged or half-replaced download, not a forged site: whoever could change the files
could change the index too. The strong check is --verify-attestation: with the GitHub CLI (gh, logged in) it runs
`gh attestation verify` on the index and on each library, which proves they were built by this repository's own
workflow. --expect-index-sha256 (env CA_INDEX_SHA256) pins the exact index you reviewed. SECURITY.md has the details.

  export CA_URL=https://ciso.example.org          # your instance (the /api suffix is optional)
  export CA_TOKEN=...                             # a personal access token: My Profile > Settings
  python3 ciso_assistant_sync.py --dry-run        # what would change
  python3 ciso_assistant_sync.py                  # update the libraries you have loaded
  python3 ciso_assistant_sync.py --add ua-nbu-95-2017 risk-scenarios   # also load these (an act brings its mapping)
  python3 ciso_assistant_sync.py --add all        # load every Kreslenyk library
  python3 ciso_assistant_sync.py --verify-attestation --strict   # only files GitHub attests this repository built

Exit codes: 0 done (or nothing to do), 1 at least one library failed (a sha256 mismatch included) or was held,
2 bad arguments, the site or instance unreachable, or the index failed its pin or its attestation.
Guide: docs/CISO_ASSISTANT_SYNC.md in https://github.com/Ivan-Gokin/grc-foundation-ua
"""
import argparse
import hashlib
import json
import os
import shutil
import ssl
import subprocess
import sys
import tempfile
import urllib.error
import urllib.parse
import urllib.request
import uuid

SITE = "https://ivan-gokin.github.io/grc-foundation-ua/"
REPO = "Ivan-Gokin/grc-foundation-ua"  # the repository whose workflow builds and attests the files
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


def attested(name, content, gh):
    """`gh attestation verify` on the downloaded bytes: GitHub confirms this repository's workflow built them."""
    with tempfile.TemporaryDirectory() as tmp:
        path = os.path.join(tmp, os.path.basename(name))
        with open(path, "wb") as f:
            f.write(content)
        try:
            r = subprocess.run([gh, "attestation", "verify", path, "--repo", REPO], capture_output=True, text=True, timeout=300)
        except (OSError, subprocess.TimeoutExpired) as e:
            raise Fail(f"{name}: could not run gh attestation verify: {e}")
    if r.returncode != 0:
        raise Fail(f"{name}: gh attestation verify failed: {(r.stderr or r.stdout).strip()[:400]}")


def verify(lib, content, strict, gh, warn):
    """Checks a downloaded library before it goes anywhere; returns what was checked, raises Fail when it must not go."""
    want = (lib.get("sha256") or "").strip().lower()
    if want:
        got = hashlib.sha256(content).hexdigest()
        if got != want:
            raise Fail(f"sha256 mismatch for {lib['file']}: the index says {want[:16]}..., the download is {got[:16]}...; "
                       "not uploaded (a damaged or tampered file, or the site changed while this ran: rerun later)")
        done = "sha256 ok"
    elif strict:
        raise Fail(f"the index gives no sha256 for {lib['file']}, and --strict refuses unverified files")
    else:
        warn(f"the index gives no sha256 for {lib['file']} (an older site?): uploaded unverified; --strict refuses that")
        done = "sha256 not in the index"
    if gh:
        attested(lib["file"], content, gh)
        done += ", attested"
    return done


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
    ap.add_argument("--dry-run", action="store_true", help="show what would change, after downloading and checking those files; write nothing")
    ap.add_argument("--expect-index-sha256", default=os.getenv("CA_INDEX_SHA256", ""), metavar="HEX",
                    help="stop unless the site's index.json has exactly this sha256 (env CA_INDEX_SHA256): pins the index you reviewed")
    ap.add_argument("--verify-attestation", action="store_true",
                    help=f"also check the index and each library with `gh attestation verify --repo {REPO}` (needs the GitHub CLI, logged in)")
    ap.add_argument("--strict", action="store_true",
                    help="refuse a library the index gives no sha256 for, and stop if --verify-attestation finds no gh")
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
    warnings = []

    def warn(msg):
        warnings.append(msg)
        print(f"warning: {msg}", file=sys.stderr)
    pin = a.expect_index_sha256.strip().lower()
    if pin and (len(pin) != 64 or any(c not in "0123456789abcdef" for c in pin)):
        print("error: --expect-index-sha256 (CA_INDEX_SHA256) must be 64 hex digits", file=sys.stderr)
        return 2
    gh = None
    if a.verify_attestation:
        gh = shutil.which("gh")
        if not gh:
            if a.strict:
                print("error: --verify-attestation needs the GitHub CLI (gh), and --strict does not go on without it", file=sys.stderr)
                return 2
            warn("--verify-attestation: the GitHub CLI (gh) is not installed, so nothing is attested; only the sha256 in the index is checked")
    try:
        raw = fetch(site + "data/ciso-assistant/index.json", ssl.create_default_context())
        if pin and hashlib.sha256(raw).hexdigest() != pin:
            raise Fail(f"index.json has sha256 {hashlib.sha256(raw).hexdigest()}, not the pinned {pin}: "
                       "the site published a new index (review it, then update the pin) or the download was altered")
        if gh:
            attested("index.json", raw, gh)
        index = json.loads(raw)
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
               "from": have, "to": lib["version"], "note": lib.get(f"note_{a.lang}") or "", "result": "", "verified": ""}
        report.append(row)
        crossed = [v for v in lib.get("removals", []) if have is not None and v > have]
        if action == "update" and crossed and lib["kind"] != "mapping" and not a.allow_removals:
            row["action"] = "hold"
            row["result"] = (f"held: version {crossed[-1]} removed items, and CISO Assistant deletes a removed requirement "
                             "with its assessments; read the note, then rerun with --allow-removals")
            failed += 1
            continue
        if action == "current":
            row["result"] = "up to date"
            continue
        # downloaded and checked in a dry run too, so a dry run shows what the real run would refuse
        try:
            content = fetch(site + "data/ciso-assistant/" + lib["file"], ssl.create_default_context())
            row["verified"] = verify(lib, content, a.strict, gh, warn)
        except Fail as e:
            row["result"], failed = f"failed: {e}", failed + 1
            continue
        if a.dry_run:
            row["result"] = f"would {action} ({row['verified']})"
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
        print(json.dumps({"site": site, "instance": api, "dry_run": a.dry_run, "index_sha256": hashlib.sha256(raw).hexdigest(),
                          "attestation": bool(gh), "warnings": warnings, "libraries": report}, ensure_ascii=False, indent=1))
    else:
        changed = [r for r in report if r["action"] != "current"]
        print(f"Kreslenyk -> {api}{' (dry run)' if a.dry_run else ''}: {len(report)} libraries checked, {len(changed)} to change, {failed} failed")
        print(f"  index.json sha256 {hashlib.sha256(raw).hexdigest()}{' (pinned)' if pin else ''}{', attested' if gh else ''}")
        for r in changed:
            ver = f"{r['from']} -> {r['to']}" if r["from"] else f"new {r['to']}"
            done = f" ({r['verified']})" if r["verified"] and r["verified"] not in r["result"] else ""
            print(f"  {r['action']:7} {r['library']:32} {ver:26} {r['result']}{done}")
            if r["note"]:
                print(f"          {r['note']}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
