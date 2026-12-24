from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from pathlib import Path
import os
os.chdir(Path(__file__).resolve().parents[2] / 'dist')
class H(SimpleHTTPRequestHandler):
 def do_GET(self):
  if self.path=='/app.js':
   data=Path('app.js').read_bytes()+b"\nglobalThis.openWorkspace=openWorkspace;\n"
   self.send_response(200);self.send_header('Content-Type','text/javascript');self.end_headers();self.wfile.write(data);return
  if self.path=='/assets/private-sprite-library.json':
   self.send_response(200);self.send_header('Content-Type','application/json');self.end_headers();self.wfile.write(b'null');return
  super().do_GET()
ThreadingHTTPServer(('127.0.0.1',int(os.environ.get('PB_NATURE_PORT','17930'))),H).serve_forever()
