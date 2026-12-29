#!/usr/bin/env python3
"""Optional loopback-only relay for Mudae pages/images, no arbitrary hosts."""
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlsplit
from urllib.request import Request, build_opener, HTTPRedirectHandler
from urllib.error import HTTPError

LIMIT = 30 * 1024 * 1024
ALLOWED_HOSTS = {"mudae.net", "www.mudae.net"}

def valid_target(url):
    try:
        parsed = urlsplit(url)
        return (parsed.scheme == "https" and parsed.hostname in ALLOWED_HOSTS
                and parsed.port in (None, 443) and parsed.username is None
                and parsed.password is None and parsed.path.startswith(("/uploads/", "/character/")))
    except ValueError:
        return False

class RestrictedRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not valid_target(newurl):
            raise HTTPError(newurl, 403, "Redirect destination not allowed", headers, fp)
        return super().redirect_request(req, fp, code, msg, headers, newurl)

class ProxyHandler(BaseHTTPRequestHandler):
    def cors(self):
        origin = self.headers.get("Origin", "")
        if origin in {"https://itsdrnk.github.io", "null", "http://localhost:4173", "http://127.0.0.1:4173"}:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
            self.send_header("Access-Control-Allow-Private-Network", "true")

    def do_OPTIONS(self):
        self.send_response(204)
        self.cors()
        self.send_header("Access-Control-Allow-Methods", "GET, OPTIONS")
        self.end_headers()

    def do_GET(self):
        target = self.path.lstrip("/")
        if not valid_target(target):
            self.send_error(400, "Only HTTPS Mudae character and upload URLs are supported")
            return
        try:
            req = Request(target, headers={"User-Agent": "MudaeToolkitLocalProxy/2.0", "Accept": "text/html,image/*"})
            with build_opener(RestrictedRedirect()).open(req, timeout=10) as response:
                if not valid_target(response.geturl()):
                    raise ValueError("Unapproved redirect")
                content_type = response.headers.get_content_type()
                if content_type != "text/html" and not content_type.startswith("image/"):
                    raise ValueError("Unsupported content type")
                data = response.read(LIMIT + 1)
                if len(data) > LIMIT:
                    raise ValueError("Response exceeds 30 MB")
            self.send_response(200)
            self.cors()
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(data)))
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(data)
        except Exception:
            self.send_response(502)
            self.cors()
            self.end_headers()
            self.wfile.write(b"Mudae request failed. Try the official page or a local image file.")

    def log_message(self, fmt, *args):
        pass

if __name__ == "__main__":
    print("Mudae local proxy at http://localhost:8000 (Mudae host only)")
    ThreadingHTTPServer(("127.0.0.1", 8000), ProxyHandler).serve_forever()
