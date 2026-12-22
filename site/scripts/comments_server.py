"""Tiny local comment sink for prototype reviews. POST JSON -> appends to design/comments.jsonl; GET -> list.
Run: python3 scripts/comments_server.py   (port 4399, localhost only)"""
import json, time
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
OUT = Path(__file__).resolve().parents[2] / "design" / "comments.jsonl"
OUT.parent.mkdir(parents=True, exist_ok=True)

class H(BaseHTTPRequestHandler):
    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "content-type")
        self.send_header("Access-Control-Allow-Methods", "GET,POST,OPTIONS")
    def do_OPTIONS(self):
        self.send_response(204); self._cors(); self.end_headers()
    def do_GET(self):
        rows = [json.loads(l) for l in OUT.read_text().splitlines() if l.strip()] if OUT.exists() else []
        page = self.path.split("page=")[-1] if "page=" in self.path else None
        if page: rows = [r for r in rows if r.get("page") == page]
        body = json.dumps(rows).encode()
        self.send_response(200); self._cors(); self.send_header("content-type", "application/json"); self.end_headers(); self.wfile.write(body)
    def do_POST(self):
        n = int(self.headers.get("content-length", 0)); data = json.loads(self.rfile.read(n) or b"{}")
        data["ts"] = time.strftime("%Y-%m-%d %H:%M:%S")
        with OUT.open("a") as f: f.write(json.dumps(data, ensure_ascii=False) + "\n")
        self.send_response(201); self._cors(); self.end_headers()
    def log_message(self, *a): pass

HTTPServer(("127.0.0.1", 4399), H).serve_forever()
