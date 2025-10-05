#!/usr/bin/env python3
"""Minimal static file server for the Ping Block game.
Run: python3 serve.py
Then open http://localhost:880/
"""
import http.server
import socketserver 
import os

PORT = 880
WEBROOT = os.path.dirname(__file__)

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=WEBROOT, **kwargs)

if __name__ == '__main__':
    with socketserver.TCPServer(('0.0.0.0', PORT), Handler) as httpd:
        print(f"Serving {WEBROOT} at http://0.0.0.0:{PORT}")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print('\nShutting down')
            httpd.server_close()
 