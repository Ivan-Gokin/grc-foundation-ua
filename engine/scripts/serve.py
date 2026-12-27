#!/usr/bin/env python3
"""The built site on this computer, with the addresses GitHub Pages gives it: /craft opens craft.html, an unknown address 404.html.

Usage:  python3 engine/scripts/serve.py [port]     # http://localhost:8000
"""
import functools
import http.server
import os
import sys

from paths import SITE


class Pages(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path):
        f = super().translate_path(path)
        return f + ".html" if not os.path.exists(f) and os.path.isfile(f + ".html") else f

    def log_message(self, *a):
        pass


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    print(f"http://localhost:{port}")
    http.server.ThreadingHTTPServer(("127.0.0.1", port), functools.partial(Pages, directory=str(SITE))).serve_forever()
