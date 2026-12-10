#!/usr/bin/env python3
"""Round 4 (Kai 2026-12-07): the masked rappers jab at the lens on the words.
r3 (the finished cut) with every rap place Kai approved swapped for a drill-style gesture clip (scene ../../mv-gesture,
each made rapping its own line, voice muted), and every other masked verse clip re-slid so its hits land on the words.
Cut points, order and every other shot are r3's. In-points come from analysis/gesture-fit.py:
a hit = the clip's fastest motion in -0.12..+0.04 s of a sung word's onset (vocal stem).
Writes edl-v2-r4.json, sections-v2-r4.json, why-v2-r4.json, gesture-fits-r4.json.
Rebuild: python3 scripts/camping/mv-rebuild.py r4      (needs ~/.cache/badcode-lips/venv for the fitter)"""
import importlib.util, json, pathlib, subprocess, sys
H = pathlib.Path(__file__).parent
PY = pathlib.Path.home() / '.cache/badcode-lips/venv/bin/python'
if sys.executable != str(PY) and PY.exists():
    sys.exit(subprocess.call([str(PY), __file__, *sys.argv[1:]]))
sp = importlib.util.spec_from_file_location('gf', H.parent / 'analysis/gesture-fit.py')
gf = importlib.util.module_from_spec(sp); sp.loader.exec_module(gf)

G = '/mnt/d/badcode-videos/camping-music/gesture/video/cg-'
# slot start -> (clip, lo, usable end, [(word, stem time, weight)] the gestures were written for)
NEW = {
 22.12: (G + 'b24-r-s03start.mp4', [('shiny', 23.24, .8), ('teeth', 23.60, .6), ('fucking', 24.16, 1)]),
 25.72: (G + 'b24-r-s03start.mp4', [('self', 26.10, 1), ('belief', 26.40, 1)]),
 28.48: (G + 'b30-r-s04start.mp4', [('deals', 28.72, .6), ('slick', 29.20, 1), ('but', 29.54, .4)]),
 30.92: (G + 'b30-r-s04start.mp4', [('for', 31.02, .3), ('wheels', 31.48, 1), ('tick', 32.06, 1)]),
 32.64: (G + 'b32-r-s05start.mp4', [('cash', 32.82, 1), ('bank', 33.78, 1)]),
 52.00: (G + 's02-r-s02start.mp4', None),
 79.68: (G + 't79-r-t03start.mp4', [('lack', 80.02, 1), ('work', 80.42, .8), ('ethic', 80.68, .6)]),
 83.84: (G + 't83-r-t04start.mp4', [('you', 83.86, .4), ('just', 84.18, .6), ('bum', 84.58, 1)]),
 91.80: (G + 't91-r-t08start.mp4', [('what', 92.06, .6), ('tax', 92.70, 1), ('rich', 93.22, 1)]),
 94.40: (G + 't06-r-t06start.mp4', None),
 102.40: (G + 't102-r-t08start.mp4', [('want', 102.42, .5), ('change', 102.68, .8), ('pockets', 103.60, 1), ('empty', 104.18, 1)]),
 113.68: (G + 't113-r-t08start.mp4', [('gap', 113.70, .6), ('fucking', 113.92, 1), ('load', 114.72, .6), ('crap', 115.30, 1)]),
 152.24: (G + 'd152-r-du03start.mp4', [('A', 152.32, 1), ('I', 152.56, .7), ('fast', 153.04, 1), ('real', 154.04, .8), ('question', 154.30, .6)]),
 183.08: (G + 'd183-r-du09start.mp4', [('time', 183.92, .8), ('hits', 184.56, 1), ('gone', 185.30, 1)]),
}
FIXED = {52.00: 1.20, 94.40: 1.04}   # the two test shots Kai has seen and approved
# usable clip range per new clip: (lo, hi). lo skips the asked-for still first second; hi stops before any lurch.
USABLE = json.load(open(H / 'gesture-usable.json'))
RESLIP = ('Masked rappers: singing to camera',)   # old solo verse clips; the duo and merge shots keep their in-points
MARGIN = 1.15                                      # re-slide an old clip only if it scores 15% better

edl = json.load(open(H / 'edl-v2-r3.json')); why = json.load(open(H / 'why-v2-r3.json'))
sec = json.load(open(H / 'sections-v2-r3.json'))['beats']
secof = lambda t: next(b['id'] for b in sec if b['start'] <= t < b['start'] + b['dur'])
grp = {round(r[0], 2): r for r in why}
used, rec = {}, []
order = sorted(edl['V1'], key=lambda v: (round(v['start'], 2) not in NEW, v['start']))  # new clips first
for v in order:
    t = round(v['start'], 2); w = (v['start'], v['end']); key = (secof(t), )
    if t in NEW:
        clip, words = NEW[t]
        lo, hi = USABLE[pathlib.Path(clip).name]
        if t in FIXED:
            inn, how = FIXED[t], 'approved test'
        else:
            f = gf.fit(clip, window=w, words=words, lo=lo, usable=hi, avoid=used.get((key, clip), []), top=1)['fits'][0]
            inn, how = f['in'], f"fit {f['score']}"
        v['src'], v['in'] = clip, inn
        grp[t][4] = 'r4: drill jabs on the words'
    elif grp.get(t) and grp[t][3] in RESLIP:
        clip = v['src']; old = v['in']
        s0 = gf.score_at(clip, w, old)
        f = gf.fit(clip, window=w, avoid=used.get((key, clip), []), top=1)['fits']
        if f and s0 is not None and f[0]['score'] > s0 * MARGIN:
            v['in'] = f[0]['in']; how = f"re-slid {old} -> {v['in']} ({s0} -> {f[0]['score']})"
        else:
            how = f"kept {old} ({s0})"
    else:
        continue
    used.setdefault((key, v['src']), []).append((v['in'], v['in'] + w[1] - w[0]))
    rec.append({'start': t, 'end': round(w[1], 2), 'clip': pathlib.Path(v['src']).name, 'in': v['in'], 'how': how})
json.dump(edl, open(H / 'edl-v2-r4.json', 'w'), indent=1)
json.dump(why, open(H / 'why-v2-r4.json', 'w'))
(H / 'sections-v2-r4.json').write_text((H / 'sections-v2-r3.json').read_text())
json.dump(sorted(rec, key=lambda r: r['start']), open(H / 'gesture-fits-r4.json', 'w'), indent=1)
for r in sorted(rec, key=lambda r: r['start']):
    print(f"{r['start']:7.2f} {r['clip'][:28]:28} in {r['in']:5.2f}  {r['how']}")
