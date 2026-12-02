#!/usr/bin/env python3
"""Run scripts/ciso_assistant_sync.py against a stand-in CISO Assistant and a stand-in site (both local HTTP servers).

The stand-in follows CISO Assistant's library API as read from its source (backend/library/views.py): token auth,
paged loaded-libraries list, multipart upload that stores and loads a new library or only stores a newer version of a
loaded one, the update action with its 409 on score changes. It checks the plan (update loaded, skip the rest, add
on request with the act's mapping), the order (frameworks before mappings), and the exit codes. Needs _site/ (build.py).
"""
import contextlib
import io
import json
import re
import shutil
import sys
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer, SimpleHTTPRequestHandler
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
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
    site_dir = ROOT / "_site"
    index = json.loads((site_dir / "data" / "ciso-assistant" / "index.json").read_text(encoding="utf-8"))
    libs = {lib["ref_id"]: lib for lib in index["libraries"]}
    act = libs["ua-nbu-95-2017"]
    mapping = next(lib for lib in index["libraries"] if lib["kind"] == "mapping" and act["urn"] in lib["dependencies"])
    risk = next(lib for lib in index["libraries"] if lib["kind"] == "risk")
    other = libs["ua-cmu-518-2019"]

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
    code, out = run(base + ["--add", "ua-nbu-95-2017", "--json"])  # already loaded act: brings its mapping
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

    for s in (site, srv, srv2, srv3):
        s.shutdown()
    if failures:
        print("ciso_assistant_sync: FAILED\n  " + "\n  ".join(failures))
        return 1
    print(f"ciso_assistant_sync: ok ({len(index['libraries'])} libraries in the index)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
