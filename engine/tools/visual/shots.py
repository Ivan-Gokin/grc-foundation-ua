"""Screenshots of the built site for a visual regression check (engine/tools/visual/README.md).

Usage:  python3 engine/tools/visual/shots.py <built site dir> <out dir> [desktop]
Takes every route in ROUTES in the light and dark theme, at 1280 px and 390 px wide (only 1280 with «desktop»),
full page, animations off, served from a fixed local port so that absolute URLs on the page do not change.
Needs Playwright for Python and Google Chrome (CHROME=<path> to use another binary)."""
import csv, sys, os, threading, http.server, socketserver, functools, time
from playwright.sync_api import sync_playwright
site, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True)
WIDTHS = ((1280, "d"), (390, "m")) if len(sys.argv) < 4 else ((1280, "d"),)
with open(os.path.join(site, "data", "corpus-index.csv"), encoding="utf-8") as fh:
    ACT = next(r["source_id"] for r in csv.DictReader(fh) if r["text"] == "published")  # any act with a text
ROUTES = {
 "home": "home#lang=uk", "who": "craft#lang=uk&step=who", "isms": "craft#lang=uk&s=banks,personal-data&step=isms",
 "take": "craft#lang=uk&s=banks,personal-data&step=take",
 "risks-scen": "risks#lang=uk&s=banks&step=scenarios", "controls": "controls#lang=uk&s=banks&fw=iso27001-2022",
 "system": "controls#lang=uk&fw=sp800-53r5&b=moderate", "sources": "sources#lang=uk&s=state-bodies",
 "sources-eu": "sources#lang=uk&scope=reference&s=saas,eu-customers", "about": "about#lang=uk", "contribute": "contribute#lang=en",
 "guide": "guide#lang=uk&page=grc", "method": "method#lang=uk", "review": "review#lang=uk",
 "inbox": "inbox#lang=uk", "articles": "articles#lang=uk", "mapping": "mapping#lang=uk",
 "scenarios": "scenarios#lang=uk", "subscribe": "subscribe#lang=uk", "text": "text#lang=uk&id=" + ACT, "risks": "risks#lang=uk",
}
class Q(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path):  # /craft opens craft.html, as GitHub Pages does
        f = super().translate_path(path)
        return f + ".html" if os.path.isfile(f + ".html") else f
    def log_message(self, *a): pass
socketserver.TCPServer.allow_reuse_address = True
srv = socketserver.TCPServer(("127.0.0.1", int(os.environ.get("PORT", "8765"))), functools.partial(Q, directory=site)); port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--no-sandbox", "--font-render-hinting=none"])
    for w, wname in WIDTHS:
        ctx = b.new_context(viewport={"width": w, "height": 900}, device_scale_factor=1, reduced_motion="reduce")
        pg = ctx.new_page()
        for name, r in ROUTES.items():
            for theme in ("light", "dark"):
                pg.goto(f"http://127.0.0.1:{port}/{r}")
                pg.wait_for_timeout(1800)
                pg.evaluate(f"document.documentElement.setAttribute('data-theme','{theme}')")
                pg.add_style_tag(content="*{animation:none!important;transition:none!important;caret-color:transparent!important}")
                pg.wait_for_timeout(300)
                pg.screenshot(path=f"{out}/{name}-{theme}-{wname}.png", full_page=True)
        ctx.close()
    b.close()
srv.shutdown(); print("done", len(os.listdir(out)))
