#!/usr/bin/env python3
"""Run engine/scripts/ciso_assistant_sync.py against a stand-in CISO Assistant and a stand-in site (both local HTTP servers).

The stand-in follows CISO Assistant's library API as read from its source (backend/library/views.py): token auth,
paged loaded-libraries list, multipart upload that stores and loads a new library or only stores a newer version of a
loaded one, the update action with its 409 on score changes. It checks the plan (update loaded, skip the rest, add
on request with the act's mapping), the order (frameworks before mappings), and the exit codes; and the integrity
checks: a library whose sha256 does not match the index is never uploaded (a dry run reports it too), an index without
sha256 is a warning (an error with --strict), --expect-index-sha256 pins the index, --verify-attestation runs gh
(a stand-in here). Needs _site/ (build.py).
"""
import contextlib
import hashlib
import io
import json
import re
import shutil
import stat
import sys
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer, SimpleHTTPRequestHandler
from pathlib import Path

from paths import SITE
sys.dont_write_bytecode = True  # nothing of ours may stay in the built site
sys.path.insert(0, str(SITE / "data" / "ciso-assistant"))  # the published copy, with the addresses filled in
import ciso_assistant_sync as sync  # noqa: E402

TOKEN = "t0ken"


class FakeCA:
    def __init__(self, loaded, conflict=()):
        self.loaded = dict(loaded)       # urn -> version
        self.stored = dict(loaded)
        self.conflict = set(conflict)    # urns whose update needs a score strategy
        self.calls = []


def ca_handler(ca):
    class H(BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def reply(self, status, data):
            body = json.dumps(data).encode()
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(body)

        def authed(self):
            if self.headers.get("Authorization") != f"Token {TOKEN}":
                self.reply(401, {"detail": "Invalid token."})
                return False
            return True

        def do_GET(self):
            if not self.authed():
                return
            if self.path.startswith("/api/loaded-libraries/?"):
                off = int(re.search(r"offset=(\d+)", self.path).group(1)) if "offset=" in self.path else 0
                rows = [{"urn": u, "version": v} for u, v in sorted(ca.loaded.items())]
                page = rows[off:off + 2]  # tiny pages, to exercise "next"
                nxt = f"http://127.0.0.1:{self.server.server_port}/api/loaded-libraries/?limit=2&offset={off + 2}" if off + 2 < len(rows) else None
                return self.reply(200, {"count": len(rows), "next": nxt, "results": page})
            m = re.match(r"/api/loaded-libraries/(.+)/update/$", self.path)
            if m:
                urn = m.group(1)
                ca.calls.append(("update", urn))
                if urn not in ca.loaded:
                    return self.reply(404, "libraryNotFound")
                if urn in ca.conflict:
                    return self.reply(409, {"error": "score_change_detected"})
                if ca.stored[urn] <= ca.loaded[urn]:
                    return self.reply(400, {"status": "error", "error": "libraryHasNoUpdate"})
                ca.loaded[urn] = ca.stored[urn]
                return self.reply(200, {"status": "success"})
            self.reply(404, {})

        def do_POST(self):
            if not self.authed():
                return
            if self.path != "/api/stored-libraries/upload/":
                return self.reply(404, {})
            body = self.rfile.read(int(self.headers["Content-Length"]))
            assert self.headers["Content-Type"].startswith("multipart/form-data; boundary=")
            assert b'name="file"; filename="' in body
            urn = re.search(rb"^urn: (\S+)", body, re.M).group(1).decode().lower()
            ver = int(re.search(rb"^version: (\d+)", body, re.M).group(1))
            ca.calls.append(("upload", urn))
            if ca.stored.get(urn, -1) == ver:
                return self.reply(422, {"error": "libraryAlreadyLoadedError"})
            if ca.stored.get(urn, -1) > ver:
                return self.reply(422, {"error": "libraryOutdatedError"})
            ca.stored[urn] = ver
            if urn not in ca.loaded:
                ca.loaded[urn] = ver
            return self.reply(200, {"urn": urn, "version": ver})
    return H


def serve(handler):
    srv = HTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


def run(args):
    out = io.StringIO()
    with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
        code = sync.main(args)
    return code, out.getvalue()


def main():
    site_dir = SITE
    index = json.loads((site_dir / "data" / "ciso-assistant" / "index.json").read_text(encoding="utf-8"))
    mapping = next(lib for lib in index["libraries"] if lib["kind"] == "mapping")
    act = next(lib for lib in index["libraries"] if lib["kind"] == "framework" and lib["urn"] in mapping["dependencies"])
    other = next(lib for lib in index["libraries"] if lib["kind"] == "framework" and lib is not act)
    # the risk library; with the risk scenarios switched off (data/meta.json) there is none, and a third act stands in
    risk = next((lib for lib in index["libraries"] if lib["kind"] == "risk"), None) or next(lib for lib in index["libraries"] if lib["kind"] == "framework" and lib is not act and lib is not other)

    class Site(SimpleHTTPRequestHandler):
        def __init__(self, *a, **k):
            super().__init__(*a, directory=str(site_dir), **k)

        def log_message(self, *a):
            pass

    site = serve(Site)
    site_url = f"http://127.0.0.1:{site.server_port}/"
    failures = []

    def check(cond, what):
        if not cond:
            failures.append(what)

    # the instance has an old version of one act, the current risk library, and an old one of another act
    ca = FakeCA({act["urn"]: act["version"] - 1, risk["urn"]: risk["version"], other["urn"]: other["version"] - 1})
    srv = serve(ca_handler(ca))
    base = ["--url", f"http://127.0.0.1:{srv.server_port}", "--token", TOKEN, "--site", site_url]

    code, out = run(base + ["--dry-run"])
    check(code == 0 and "(dry run)" in out and "would update" in out, f"dry run: {code} {out}")
    check(not [c for c in ca.calls if c[0] != "update"] and not ca.calls, f"dry run wrote: {ca.calls}")

    code, out = run(base + ["--json"])
    rep = json.loads(out)
    acts = {r["urn"]: (r["action"], r["result"]) for r in rep["libraries"]}
    check(code == 0, f"sync exit {code}: {out}")
    check(acts.get(act["urn"]) == ("update", "updated") and acts.get(other["urn"]) == ("update", "updated"), f"updates: {acts}")
    check(acts.get(risk["urn"]) == ("current", "up to date"), f"risk: {acts.get(risk['urn'])}")
    check(mapping["urn"] not in acts, "a mapping that was never loaded must not be added by default")
    check(ca.loaded[act["urn"]] == act["version"], "act not at the new version")

    code, out = run(base)
    check(code == 0 and "0 to change" in out, f"second run should change nothing: {out}")

    ca.calls.clear()
    code, out = run(base + ["--add", act["ref_id"], "--json"])  # already loaded act: brings its mapping
    rep = json.loads(out)
    check(code == 0 and any(r["urn"] == mapping["urn"] and r["result"] == "loaded" for r in rep["libraries"]), f"--add: {out}")
    order = [u for k, u in ca.calls if k == "upload"]
    check(order == [mapping["urn"]], f"uploads after --add: {order}")

    code, out = run(base + ["--add", "no-such-act"])
    check(code == 2 and "no such library" in out, f"unknown --add: {code} {out}")

    code, out = run(base[:3] + ["wrong", "--site", site_url])
    check(code == 2 and "refused the token" in out, f"bad token: {code} {out}")

    # a score change needs a person: reported, exit 1
    ca2 = FakeCA({act["urn"]: act["version"] - 1}, conflict=[act["urn"]])
    srv2 = serve(ca_handler(ca2))
    code, out = run(["--url", f"http://127.0.0.1:{srv2.server_port}/api/", "--token", TOKEN, "--site", site_url])
    check(code == 1 and "needs a decision" in out, f"409: {code} {out}")

    # --add all on an empty instance: frameworks first, then risk, then mappings
    ca3 = FakeCA({})
    srv3 = serve(ca_handler(ca3))
    code, out = run(["--url", f"http://127.0.0.1:{srv3.server_port}", "--token", TOKEN, "--site", site_url, "--add", "all"])
    kinds = {lib["urn"].lower(): lib["kind"] for lib in index["libraries"]}
    seq = [kinds[u] for k, u in ca3.calls if k == "upload"]
    check(code == 0 and len(seq) == len(index["libraries"]), f"--add all: {code} {len(seq)} {out[-300:]}")
    check(seq == sorted(seq, key=["framework", "risk", "mapping"].index), "--add all order is not frameworks, risk, mappings")

    # an update that crosses a version which removed requirements is held until --allow-removals
    with tempfile.TemporaryDirectory() as tmp:
        folder = Path(tmp) / "data" / "ciso-assistant"
        folder.mkdir(parents=True)
        idx = json.loads(json.dumps(index))
        for lib in idx["libraries"]:
            if lib["urn"] == act["urn"]:
                lib["removals"] = [act["version"]]
        (folder / "index.json").write_text(json.dumps(idx), encoding="utf-8")
        shutil.copy2(site_dir / "data" / "ciso-assistant" / act["file"], folder / act["file"])

        class Tmp(Site):
            def __init__(self, *a, **k):
                SimpleHTTPRequestHandler.__init__(self, *a, directory=tmp, **k)

        site4 = serve(Tmp)
        ca4 = FakeCA({act["urn"]: act["version"] - 1})
        srv4 = serve(ca_handler(ca4))
        base4 = ["--url", f"http://127.0.0.1:{srv4.server_port}", "--token", TOKEN, "--site", f"http://127.0.0.1:{site4.server_port}/"]
        code, out = run(base4)
        check(code == 1 and "held:" in out and not ca4.calls, f"removal hold: {code} {ca4.calls} {out}")
        code, out = run(base4 + ["--allow-removals"])
        check(code == 0 and ca4.loaded[act["urn"]] == act["version"], f"--allow-removals: {code} {out}")
        site4.shutdown()
        srv4.shutdown()

    # integrity: a site whose files can be changed one by one (a copy of the index and of the act's library)
    lib_dir = site_dir / "data" / "ciso-assistant"
    with tempfile.TemporaryDirectory() as tmp:
        folder = Path(tmp) / "data" / "ciso-assistant"
        folder.mkdir(parents=True)
        good = (lib_dir / act["file"]).read_bytes()

        def publish(idx, content):
            (folder / "index.json").write_text(json.dumps(idx), encoding="utf-8")
            (folder / act["file"]).write_bytes(content)
            return hashlib.sha256((folder / "index.json").read_bytes()).hexdigest()

        class Tmp5(Site):
            def __init__(self, *a, **k):
                SimpleHTTPRequestHandler.__init__(self, *a, directory=tmp, **k)

        site5 = serve(Tmp5)
        one = {**index, "libraries": [lib for lib in index["libraries"] if lib["urn"] == act["urn"]]}

        def fresh(*extra):
            ca5 = FakeCA({act["urn"]: act["version"] - 1})
            srv5 = serve(ca_handler(ca5))
            code, out = run(["--url", f"http://127.0.0.1:{srv5.server_port}", "--token", TOKEN,
                             "--site", f"http://127.0.0.1:{site5.server_port}/", *extra])
            srv5.shutdown()
            return code, out, ca5

        publish(one, good)
        code, out, ca5 = fresh("--dry-run")
        check(code == 0 and "would update (sha256 ok)" in out, f"dry run should verify the sha256: {code} {out}")
        code, out, ca5 = fresh()
        check(code == 0 and ca5.loaded[act["urn"]] == act["version"] and "sha256 ok" in out, f"verified update: {code} {out}")

        # the file on the site was changed after the index was written: refused, in a dry run and in a real run
        tampered = good.replace(b"\nname: ", b"\nname: TAMPERED ", 1)
        check(tampered != good, "could not tamper the library copy")
        publish(one, tampered)
        code, out, ca5 = fresh("--dry-run")
        check(code == 1 and "sha256 mismatch" in out, f"dry run on a tampered library: {code} {out}")
        code, out, ca5 = fresh()
        check(code == 1 and "sha256 mismatch" in out and not [c for c in ca5.calls if c[0] == "upload"],
              f"a tampered library was uploaded: {code} {ca5.calls} {out}")

        # an index from before the sha256 field: a warning and the upload goes on; --strict refuses it
        old = {**one, "libraries": [{k: v for k, v in lib.items() if k != "sha256"} for lib in one["libraries"]]}
        publish(old, good)
        code, out, ca5 = fresh()
        check(code == 0 and "warning: the index gives no sha256" in out and ca5.loaded[act["urn"]] == act["version"],
              f"old index without sha256: {code} {out}")
        code, out, ca5 = fresh("--strict")
        check(code == 1 and "--strict refuses" in out and not [c for c in ca5.calls if c[0] == "upload"], f"--strict: {code} {out}")

        # --expect-index-sha256 / CA_INDEX_SHA256: the index you reviewed, or stop
        digest = publish(one, good)
        code, out, ca5 = fresh("--expect-index-sha256", "0" * 64)
        check(code == 2 and "not the pinned" in out and not ca5.calls, f"wrong index pin: {code} {out}")
        code, out, ca5 = fresh("--expect-index-sha256", digest.upper())
        check(code == 0 and "(pinned)" in out, f"right index pin: {code} {out}")
        code, out, ca5 = fresh("--expect-index-sha256", "abc")
        check(code == 2 and "64 hex digits" in out, f"malformed index pin: {code} {out}")

        # --verify-attestation: gh missing is a warning (an error with --strict); a stand-in gh that accepts or refuses
        real_which = sync.shutil.which
        try:
            sync.shutil.which = lambda name: None
            code, out, ca5 = fresh("--verify-attestation", "--dry-run")
            check(code == 0 and "nothing is attested" in out, f"--verify-attestation without gh: {code} {out}")
            code, out, ca5 = fresh("--verify-attestation", "--strict", "--dry-run")
            check(code == 2 and "needs the GitHub CLI" in out, f"--verify-attestation --strict without gh: {code} {out}")
            log = Path(tmp) / "gh.log"
            for verdict in (0, 1):
                gh = Path(tmp) / f"gh{verdict}"
                gh.write_text(f"#!/bin/sh\necho \"$@\" >> {log}\nexit {verdict}\n", encoding="utf-8")
                gh.chmod(gh.stat().st_mode | stat.S_IEXEC)
                sync.shutil.which = lambda name, gh=gh: str(gh)
                code, out, ca5 = fresh("--verify-attestation")
                if verdict == 0:
                    check(code == 0 and "attested" in out and ca5.loaded[act["urn"]] == act["version"], f"attested run: {code} {out}")
                    calls = log.read_text(encoding="utf-8").splitlines() if log.exists() else []
                    check(any(c.startswith("attestation verify") and c.endswith(f"--repo {sync.REPO}") and "index.json" in c for c in calls)
                          and any(act["file"] in c for c in calls), f"gh calls: {calls}")
                else:
                    check(code == 2 and "gh attestation verify failed" in out and not ca5.calls, f"refused attestation: {code} {out}")
        finally:
            sync.shutil.which = real_which
        site5.shutdown()

    for s in (site, srv, srv2, srv3):
        s.shutdown()
    if failures:
        print("ciso_assistant_sync: FAILED\n  " + "\n  ".join(failures))
        return 1
    print(f"ciso_assistant_sync: ok ({len(index['libraries'])} libraries in the index)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
