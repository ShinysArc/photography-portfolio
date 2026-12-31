"""The few Immich routes the server uses, for the VM test: one album holding one photo."""

import json
import sys
from http.server import BaseHTTPRequestHandler, HTTPServer

PHOTO = open(sys.argv[1], "rb").read()
ASSET = {
    "id": "photo-1",
    "originalFileName": "IMG_1.jpg",
    "exifInfo": {"model": "Canon EOS R6m2", "fNumber": 1.4, "iso": 100, "exposureTime": "1/200"},
    "tags": [{"id": "t1", "name": "Night", "value": "Night"}],
}


class Immich(BaseHTTPRequestHandler):
    def answer(self, body, content_type="application/json"):
        ok = self.headers["x-api-key"] == "test-key" and body is not None
        self.send_response(200 if ok else 404)
        self.send_header("Content-Type", content_type)
        self.end_headers()
        if ok:
            self.wfile.write(body if isinstance(body, bytes) else json.dumps(body).encode())

    def do_GET(self):
        path = self.path.split("?")[0]
        if path == "/api/albums/album":
            self.answer({"id": "album", "albumName": "Portfolio", "assetCount": 1, "order": "desc"})
        elif path == "/api/assets/photo-1":
            self.answer(ASSET)
        elif path == "/api/assets/photo-1/thumbnail":
            # The full-size file carries metadata, here a comment, which visitors must not get.
            full = PHOTO[:2] + b"\xff\xfe\x00\x08secret" + PHOTO[2:]
            self.answer(full if "size=fullsize" in self.path else PHOTO, "image/jpeg")
        else:
            self.answer(None)

    def do_POST(self):
        self.rfile.read(int(self.headers["Content-Length"]))
        found = self.path == "/api/search/metadata"
        self.answer({"assets": {"items": [ASSET], "nextPage": None}} if found else None)


HTTPServer(("127.0.0.1", 2283), Immich).serve_forever()
