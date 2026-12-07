#!/usr/bin/env python3
"""Round 4 TEST (Kai 2026-12-07): r3 with two rap shots swapped for drill-style gesture clips, slid so the jabs
land on the stressed words (analysis/gesture-fit.py). Nothing else changes.
  0:52 'Please sir, can I fucking have some more?'  masked Bob   cb-s02g  -> cg-s02-r (he raps the line), in 1.20
  1:34 'What the fuck you think this is, bitch?'    masked Tarq  cb-t06gf -> cg-t06-r (he raps the line), in 1.04
Writes edl-v2-r4.json, sections-v2-r4.json, why-v2-r4.json. Rebuild: python3 scripts/camping/mv-rebuild.py r4"""
import json, pathlib
H = pathlib.Path(__file__).parent
G = '/mnt/d/badcode-videos/camping-music/gesture/video/'
SWAP = {52.00: (G + 'cg-s02-r-s02start.mp4', 1.20, 'r4 test: drill jabs on please sir / fucking / more'),
        94.40: (G + 'cg-t06-r-t06start.mp4', 1.04, 'r4 test: drill jabs on what the fuck / think / bitch')}
edl = json.load(open(H / 'edl-v2-r3.json'))
why = json.load(open(H / 'why-v2-r3.json'))
n = 0
for v in edl['V1']:
    for t, (src, inn, w) in SWAP.items():
        if abs(v['start'] - t) < .02:
            v['src'], v['in'] = src, inn; n += 1
for r in why:
    for t, (src, inn, w) in SWAP.items():
        if abs(r[0] - t) < .02:
            r[4] = w
assert n == 2, n
json.dump(edl, open(H / 'edl-v2-r4.json', 'w'), indent=1)
json.dump(why, open(H / 'why-v2-r4.json', 'w'))
(H / 'sections-v2-r4.json').write_text((H / 'sections-v2-r3.json').read_text())
print('r4: 2 shots swapped')
