#!/usr/bin/env python3
"""Local preview server for the static export (deploy/site), no deps.

The production site is built with basePath /functions/v1/site/{edu,lab}, so
the HTML references absolute URLs (/functions/v1/site/lab/_next/...).
Opening the HTML via file:// therefore 404s every asset and renders as bare
HTML.

This server serves the export over http with the SAME URL prefixes the build
was made for, so opening http://127.0.0.1:8765/functions/v1/site/ shows the
fully working site (CSS/JS assets resolve, navigation works).

Usage:  python3 scripts/serve-preview.py [port]   (default 8765)
"""

import sys
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from urllib.parse import unquote, urlparse

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
_HERE = Path(__file__).resolve().parent
if (_HERE / "lab").is_dir() and (_HERE / "edu").is_dir():
    ROOT = _HERE  # standalone local-preview bundle (server sits next to edu/ + lab/)
else:
    candidate = _HERE.parent / "deploy" / "site"  # repo checkout
    ROOT = candidate if candidate.is_dir() else _HERE
PREFIX = "/functions/v1/site"

MIME = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".txt": "text/x-component; charset=utf-8",
    ".map": "application/json",
    ".json": "application/json",
    ".ico": "image/x-icon",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".webmanifest": "application/manifest+json",
}


class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        path = unquote(urlparse(self.path).path)
        if path == PREFIX or path == PREFIX + "/":
            rel = "/index.html"
        elif path.startswith(PREFIX + "/"):
            rel = path[len(PREFIX):]
        else:
            rel = path
        # directory URLs → index.html (the static export uses trailing slashes)
        rel = rel.lstrip("/")
        if rel.endswith("/"):
            rel += "index.html"
        elif (ROOT / rel).is_dir():
            rel += "/index.html"
        file_path = ROOT / rel
        # guard against path traversal
        try:
            file_path = file_path.resolve()
            file_path.relative_to(ROOT.resolve())
        except Exception:
            self.send_error(403)
            return
        if not file_path.is_file():
            self.send_error(404, f"Not found: {rel}")
            return
        ext = file_path.suffix.lower()
        self.send_response(200)
        self.send_header("Content-Type", MIME.get(ext, "application/octet-stream"))
        self.send_header("Content-Length", str(file_path.stat().st_size))
        self.send_header("Cache-Control", "no-cache")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        with open(file_path, "rb") as fh:
            self.wfile.write(fh.read())

    def log_message(self, format, *args):
        pass


def main():
    server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    url = f"http://127.0.0.1:{PORT}{PREFIX}/"
    print(f"Serving {ROOT}")
    print(f"→ Open: {url}")
    print("Press Ctrl+C to stop.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
