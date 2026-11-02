# Local dev server that tells the browser not to cache, so edited ES modules and assets always reload.
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os

class NoCache(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def log_message(self, *args):
        pass

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
ThreadingHTTPServer(('127.0.0.1', 5173), NoCache).serve_forever()
