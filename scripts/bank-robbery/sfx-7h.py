#!/usr/bin/env python3
"""Fetch the sound effects for Bank Robbery cut 7h: CC0 only, from Freesound's own search and sound pages.

    python3 scripts/bank-robbery/sfx-7h.py

For each cue, searches Freesound with the CC0 licence filter, opens the results in order, keeps the first whose page
carries the CC0 licence link (publicdomain/zero) and whose length fits, and saves its HQ preview (a rough-cut use of
previews; originals for the final, per scene-timeline). Writes <media>/story-7h/sfx/<cue>.mp3, sfx/index.json,
sfx/CREDITS.md and a recipe card per file. Skips cues already on disk.
"""
import json
import pathlib
import re
import subprocess
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = pathlib.Path('/mnt/d/badcode-videos/bank-robbery-story/story-7h/sfx')
UA = {'User-Agent': 'Mozilla/5.0'}
# cue: (query, min s, max s)
CUES = {
    'pull-cord': ('pull cord light switch', 0.2, 4),
    'paper-slap': ('newspaper', 0.2, 6),
    'cafe-room': ('cafe ambience cups', 20, 400),
    'urn-pour': ('pouring tea mug', 2, 20),
    'megaphone': ('bullhorn', 0.5, 8),
    'crowbar-door': ('prying door open', 0.5, 10),
    'vault-door': ('vault door', 1, 15),
    'torch-click': ('flashlight click', 0.1, 3),
    'zip': ('bag zipper', 0.3, 5),
    'pen-write': ('pen writing paper', 2, 20),
    'footsteps': ('footsteps stone steps shoes', 3, 30),
    'keys': ('keys jingle', 0.5, 6),
    'ding': ('ding bell', 0.2, 4),
    'coin-saucer': ('coin drop plate', 0.2, 4),
    'neon-buzz': ('neon sign buzz', 3, 60),
    'street-night': ('city street night ambience', 20, 400),
}


def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30).read().decode('utf8', 'replace')


def dur(f):
    return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(f)],
                                capture_output=True, text=True).stdout or 0)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    idx_p = OUT / 'index.json'
    idx = json.loads(idx_p.read_text()) if idx_p.exists() else {}
    for cue, (q, lo, hi) in CUES.items():
        if cue in idx and (OUT / f'{cue}.mp3').exists():
            continue
        s = get('https://freesound.org/search/?q=' + urllib.parse.quote_plus(q) + '&f=' +
                urllib.parse.quote('license:"Creative Commons 0"'))
        pages = list(dict.fromkeys(re.findall(r'href="(/people/[^"/]+/sounds/\d+/)"', s)))[:8]
        for p in pages:
            page = get('https://freesound.org' + p)
            if 'publicdomain/zero' not in page:
                continue
            mp3 = re.search(r'(https://cdn\.freesound\.org/previews/[^"]+-hq\.mp3)', page)
            if not mp3:
                continue
            title = re.search(r'<title>([^<]*)</title>', page)
            f = OUT / f'{cue}.mp3'
            f.write_bytes(urllib.request.urlopen(urllib.request.Request(mp3.group(1), headers=UA), timeout=60).read())
            d = dur(f)
            if not lo <= d <= hi:
                f.unlink()
                continue
            author = p.split('/')[2]
            idx[cue] = dict(query=q, url='https://freesound.org' + p, author=author, licence='CC0 1.0',
                            title=(title.group(1).strip() if title else ''), file=str(f), seconds=round(d, 2),
                            what='HQ preview (rough cut)')
            subprocess.run(['python3', str(ROOT / 'scripts/provenance/prov.py'), 'card', str(f), '--kind', 'sfx',
                            '--tool', 'scripts/bank-robbery/sfx-7h.py', '--engine', 'freesound',
                            '--why', f'Bank Robbery 7h: {cue}. CC0, {idx[cue]["url"]} by {author}'], capture_output=True)
            print(f'{cue}: {d:.1f}s {idx[cue]["url"]}')
            break
        else:
            print(f'{cue}: NOTHING FOUND for "{q}"')
    idx_p.write_text(json.dumps(idx, indent=1))
    (OUT / 'CREDITS.md').write_text('# Bank Robbery 7h sound effects\n\nAll CC0 1.0 (no attribution required), from Freesound; '
                                    'HQ previews for the rough cut.\n\n' + ''.join(
                                        f"- **{k}**: [{v['title']}]({v['url']}) by {v['author']}, CC0 1.0\n" for k, v in idx.items()))


if __name__ == '__main__':
    main()
