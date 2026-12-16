#!/usr/bin/env python3
"""Builds the starter builds for Build ROM here and writes them to OUT (default
dist/decomp-build/starters). Each starter is a finished build of a pinned upstream made by
the in-app build worker itself, in headless Chromium, with the toolchain pack in
dist/decomp-build/toolchain. Needs: git, playwright with Chromium.

Usage: make-starters.py [OUT] [name ...]
"""
import os, sys, json, gzip, shutil, subprocess, tempfile, threading, http.server, functools, time
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
UPSTREAMS = [  # name, repo, commit (keep in step with build-toolchain-pack.sh)
    ('pokefirered', 'https://github.com/pret/pokefirered', 'ce6406d8c2eaf46d543c8a2606de0c3cb1951982'),
    ('pokeemerald', 'https://github.com/pret/pokeemerald', '6794a61d4d2d1efdc5a8002bd0fd05ac2a06f516'),
    ('Heart & Soul', 'https://github.com/PokemonHnS-Development/pokemonhns', '751823abaf677020bcd72c45fe3e7cb2b8a576e4'),
]
PART = 90 * 1024 * 1024
out = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'dist/decomp-build/starters'))
only = set(sys.argv[2:])
os.makedirs(out, exist_ok=True)
tmp = tempfile.mkdtemp()
site = os.path.join(tmp, 'site'); os.makedirs(site)
os.symlink(os.path.join(ROOT, 'dist'), os.path.join(site, 'app'))
received = {}

class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_PUT(self):
        n = int(self.headers['Content-Length']); received[self.path] = self.rfile.read(n)
        self.send_response(200); self.end_headers()
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=site))
threading.Thread(target=srv.serve_forever, daemon=True).start()
port = srv.server_address[1]
open(os.path.join(site, 'run.html'), 'w').write('''<!doctype html><script type=module>
window.go=async(p)=>{const list=await (await fetch('/'+p+'.json')).json();const files=[];let i=0;
 await Promise.all(Array.from({length:16},async()=>{while(i<list.length){const f=list[i++];files.push([f,new Uint8Array(await (await fetch('/'+p+'/'+f)).arrayBuffer())]);}}));
 const w=new Worker('/app/decomp-build/worker.js',{type:'module'});window.log=[];
 w.onmessage=async e=>{const d=e.data;if(d.type==='done'){delete d.rom;delete d.stats;window.done=d;if(d.ok)w.postMessage({exportStarter:true});}
  else if(d.type==='starter'){await fetch('/put/'+p,{method:'PUT',body:d.bytes});window.saved=d.bytes.length;}else window.log.push(d)};
 w.postMessage({files,projectKey:'starter-'+p,toolchain:'/app/decomp-build/toolchain/',fresh:true,noStarter:true});};
</script>''')
index = {'starters': []}
if os.path.exists(os.path.join(out, 'index.json')): index = json.load(open(os.path.join(out, 'index.json')))
with sync_playwright() as pw:
    for name, repo, commit in UPSTREAMS:
        if only and name not in only: continue
        slug = ''.join(c for c in name.lower() if c.isalnum())
        src = os.path.join(site, slug)
        subprocess.run(['git', 'init', '-q', src], check=True)
        subprocess.run(['git', '-C', src, 'fetch', '-q', '--depth', '1', repo, commit], check=True)
        subprocess.run(['git', '-C', src, 'checkout', '-q', 'FETCH_HEAD'], check=True)
        shutil.rmtree(os.path.join(src, '.git'))
        files = []
        for r, ds, fs in os.walk(src):
            rel = os.path.relpath(r, src)
            if rel == '.': ds[:] = [d for d in ds if d not in ('build',)]
            files += [os.path.normpath(os.path.join(rel, f)).replace(os.sep, '/') for f in fs]
        json.dump(files, open(os.path.join(site, slug + '.json'), 'w'))
        b = pw.chromium.launch(); pg = b.new_page()
        pg.goto(f'http://127.0.0.1:{port}/run.html'); pg.evaluate(f'go({json.dumps(slug)})')
        t0 = time.time()
        while not pg.evaluate('window.saved||(window.done&&!window.done.ok&&window.done)'):
            time.sleep(15)
        d = pg.evaluate('window.done'); b.close()
        if not d.get('ok'): raise SystemExit(f'{name}: build failed: {d.get("error")}')
        blob = received.pop('/put/' + slug)
        raw = gzip.decompress(blob)
        hl = int.from_bytes(raw[11:15], 'little'); head = json.loads(raw[15:15 + hl])
        parts = []
        for k in range(0, len(blob), PART):
            fn = f'{slug}.{k // PART}.gz'; open(os.path.join(out, fn), 'wb').write(blob[k:k + PART]); parts.append(fn)
        pf = f'{slug}.prints.json.gz'
        open(os.path.join(out, pf), 'wb').write(gzip.compress(json.dumps(head['prints']).encode()))
        index['starters'] = [s for s in index['starters'] if s['name'] != name] + [{
            'name': name, 'repo': repo, 'commit': commit, 'toolchain': head['toolchain'],
            'parts': parts, 'prints': pf, 'bytes': len(blob), 'outputs': len(head['files'])}]
        print(f'{name}: {len(blob) / 1e6:.1f} MB in {len(parts)} part(s), {len(head["files"])} outputs, {round(time.time() - t0)} s', flush=True)
json.dump(index, open(os.path.join(out, 'index.json'), 'w'), indent=1)
srv.shutdown(); shutil.rmtree(tmp)
