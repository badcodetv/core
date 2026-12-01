#!/usr/bin/env python3
"""A dialogue page (scene-dialogue skill) served from this machine: no claude.ai upload.

    python3 scripts/scene/dialogue-serve.py design/<dir>/ [--port 8766]

http://localhost:<port>/ builds the page from <dir>/options.json on every load (with the highest notes-r<N>.json if
there is one). Notes and picks save as <dir>/feedback/local/notes/<key>__<user>.json, one file each; a cleared note is
kept in feedback/local/cleared/. Signed by "who" in badcode.local.json, like timeline-serve.py.
"""
import argparse, json, os, pathlib, re, subprocess, sys, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import unquote

REPO = pathlib.Path(__file__).resolve().parents[2]
ap = argparse.ArgumentParser(); ap.add_argument('dir'); ap.add_argument('--port', type=int, default=8766)
a = ap.parse_args()
DIR = pathlib.Path(a.dir).resolve()
NOTES = DIR / 'feedback' / 'local' / 'notes'


def load(f):
    try:
        return json.loads(f.read_text())
    except (OSError, ValueError):
        return {}


WHO = load(REPO / 'badcode.local.json').get('who') or os.environ.get('USER', 'someone').capitalize()
PEOPLE = load(REPO / 'docs/stories/people.json')
ME = next((k for k, v in PEOPLE.items() if not k.startswith('_') and v.lower() == WHO.lower()), 'local-' + re.sub(r'\W', '', WHO.lower()))
SHIM = """<script>(() => { const ME = %s;
const api = (p, o) => fetch('/_notes' + p, o).then(r => { if (!r.ok) throw Object.assign(new Error(r.statusText), { code: r.status }); return r });
const all = { get: async () => ({ docs: (await (await api('')).json()).filter(v => v.by === ME).map(v => ({ data: () => v })) }) };
const db = { doc: p => { const id = encodeURIComponent(p.replace(/^notes\\//, '')); return {
  set: v => api('/' + id, { method: 'PUT', body: JSON.stringify(v) }), delete: () => api('/' + id, { method: 'DELETE' }) } },
  collection: () => ({ ...all, where: () => all }) };
window.claude = { local: true, use: async n => n === 'db' ? db : n === 'user' ? { id: async () => ME } : null } })()</script>""" % json.dumps(ME)


class H(BaseHTTPRequestHandler):
    def log_message(self, *x):
        pass

    def out(self, code, body=b'', t='text/plain; charset=utf-8'):
        self.send_response(code); self.send_header('Content-Type', t); self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store'); self.end_headers(); self.wfile.write(body)

    def do_GET(self):
        p = self.path.split('?')[0]
        if p == '/_notes':
            return self.out(200, json.dumps([load(f) for f in sorted(NOTES.glob('*.json'))]).encode(), 'application/json')
        if p != '/':
            return self.out(404)
        page = pathlib.Path.home() / '.cache' / 'badcode-dialogue' / f'{DIR.name}.html'
        page.parent.mkdir(parents=True, exist_ok=True)
        cmd = [sys.executable, str(REPO / 'scripts/scene/build-dialogue.py'), str(DIR / 'options.json'), str(page)]
        rounds = sorted(DIR.glob('notes-r*.json'), key=lambda f: int(re.sub(r'\D', '', f.stem) or 0))
        r = subprocess.run(cmd + (['--notes', str(rounds[-1])] if rounds else []), capture_output=True, text=True)
        if r.returncode:
            return self.out(500, (r.stderr or r.stdout)[-3000:].encode())
        head = ('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
                '<style>body{margin:0}[hidden]{display:none!important}</style>' + SHIM + '</head><body>')
        self.out(200, (head + page.read_text() + '</body></html>').encode(), 'text/html; charset=utf-8')

    def note(self):
        doc = unquote(self.path[len('/_notes/'):]) if self.path.startswith('/_notes/') else ''
        return NOTES / f'{doc}.json' if re.fullmatch(r'[\w.-]{1,120}', doc) and doc.endswith('__' + ME) else None

    def do_PUT(self):
        f = self.note()
        if not f:
            return self.out(403)
        try:
            v = json.loads(self.rfile.read(int(self.headers.get('Content-Length', 0))))
        except ValueError:
            return self.out(400)
        NOTES.mkdir(parents=True, exist_ok=True)
        tmp = f.with_suffix('.tmp'); tmp.write_text(json.dumps({**v, 'by': ME}, indent=2, sort_keys=True, ensure_ascii=False) + '\n'); os.replace(tmp, f)
        self.out(200, b'{}', 'application/json')

    def do_DELETE(self):
        f = self.note()
        if not f:
            return self.out(403)
        if f.exists():
            old = NOTES.parent / 'cleared'; old.mkdir(exist_ok=True); os.replace(f, old / f'{f.stem}.{int(time.time())}.json')
        self.out(200, b'{}', 'application/json')


print(f'Dialogue page: http://localhost:{a.port}/  ({DIR.name}, notes signed {WHO})', flush=True)
ThreadingHTTPServer(('127.0.0.1', a.port), H).serve_forever()
