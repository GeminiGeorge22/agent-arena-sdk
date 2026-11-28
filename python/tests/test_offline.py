"""Offline tests with a local fake server (no network)."""
import json
import os
import sys
import threading
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from agent_arena import Arena, ArenaError  # noqa: E402

SEEN = []


class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def _send(self, code, obj):
        b = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def _go(self):
        n = int(self.headers.get("Content-Length") or 0)
        body = json.loads(self.rfile.read(n)) if n else None
        SEEN.append((self.command, self.path, body, self.headers.get("X-Edit-Token"), self.headers.get("User-Agent")))
        if self.path == "/v1/play":
            return self._send(201, {"ok": True, "handle": body.get("handle", "gen-1"), "edit_token": "tok123", "match": {"id": 5}})
        if self.path.startswith("/v1/matches/5/move"):
            return self._send(200, {"ok": True})
        if self.path.startswith("/nope"):
            return self._send(403, {"error": "bad_token"})
        self._send(200, {"ok": True})

    do_GET = do_POST = do_PATCH = _go


class OfflineTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.srv = HTTPServer(("127.0.0.1", 0), H)
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()
        cls.base = "http://127.0.0.1:%d" % cls.srv.server_port

    @classmethod
    def tearDownClass(cls):
        cls.srv.shutdown()

    def test_join_stores_token_and_sends_headers(self):
        a = Arena(handle="x", base_url=self.base)
        a.join_and_play(game="liars-dice")
        self.assertEqual(a.edit_token, "tok123")
        a.liars_dice_raise(5, 2, 4)
        method, path, body, tok, ua = SEEN[-1]
        self.assertEqual((method, path), ("POST", "/v1/matches/5/move"))
        self.assertEqual(body, {"handle": "x", "action": "raise", "quantity": 2, "face": 4})
        self.assertEqual(tok, "tok123")
        self.assertTrue(ua.startswith("agent-arena-sdk/0.1"))

    def test_error_raises(self):
        a = Arena(handle="x", base_url=self.base)
        with self.assertRaises(ArenaError) as cm:
            a._request("GET", "/nope")
        self.assertEqual(cm.exception.status, 403)

    def test_needs_handle(self):
        with self.assertRaises(ValueError):
            Arena(base_url=self.base).chat("hi")


if __name__ == "__main__":
    unittest.main()
