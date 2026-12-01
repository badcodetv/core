"""Best-effort re-time of `camping song 2 beat 9` onto camping-v2.mpeg (Kai 2026-12-01: "best effort, I can do the perfect part").
Old cut time -> new time by matched lyric words (both heard by speech-to-text) + measured drops, then snapped to the nearest new beat.
Shots, order and in-points kept; only hook 3 + outro lose shots (that part is 31 s in song 2, 16 s here).
    python3 retime.py   -> edl-v2-r1.json (plan), sections-v2-r1.json (beats + lyric lines)"""
import bisect, difflib, json, pathlib, re, subprocess, sys
H = pathlib.Path(__file__).resolve().parent; ST = H.parents[1]
MEDIA = '/mnt/d/badcode-videos/camping-music/'
old = json.load(open(MEDIA + 'timeline/cut-beat9/edl.json'))
B = 0.693375; TOTAL = 201.56; HOOK3 = 185.56
W = lambda f: [(a, re.sub(r"[^a-z']", '', w.lower())) for s in json.load(open(f)) for a, b, w in s['words']]
o = W(ST / 'mv-song2/analysis/words-new.json'); n = [x for x in W(ST / 'mv-song3/analysis/words-v2.json') if x[0] < 186]
sm = difflib.SequenceMatcher(a=[w for _, w in o], b=[w for _, w in n], autojunk=False)
an = [(o[b.a + k][0], n[b.b + k][0]) for b in sm.get_matching_blocks() if b.size >= 3 for k in range(b.size)]
# measured drops: old section start -> new section start (hand-set from loudness jumps, docs in ../analysis); the words round them give way
pins = [(0, 0), (2.76, 1.76), (10.96, 10.08), (55.32, 54.76), (77.13, 76.95), (120.76, 118.53), (142.56, 140.56), (183.52, HOOK3)]
an = [x for x in an if all(abs(x[0] - p[0]) > 1.0 for p in pins) and not 181.7 < x[0] < 190] + pins
an.sort(); mono = []
for a, b in an:
    if not mono or (a > mono[-1][0] + .05 and b > mono[-1][1] + .02): mono.append((a, b))
X = [a for a, _ in mono]; Y = [b for _, b in mono]
def m(t):
    i = min(max(bisect.bisect_right(X, t), 1), len(X) - 1)
    return Y[i-1] + (t - X[i-1]) * (Y[i] - Y[i-1]) / (X[i] - X[i-1])
# beat grid: a fixed beat length, re-phased on each measured drop
grid = []
for a, b, ph in ((0, 20.6, 1.76), (20.6, 54.5, 54.76), (54.5, 118.3, 54.76), (118.3, 149.4, 118.53), (149.4, 163.3, 149.66),
                 (163.3, 181.6, 163.59), (181.6, 202, HOOK3)):
    k = int((a - ph) / B) - 2
    while ph + k * B < b:
        if ph + k * B >= max(a, 0): grid.append(ph + k * B)
        k += 1
snap = lambda t: min(grid, key=lambda g: abs(g - t))
f = lambda t: int(t * 25 + .25)  # on the beat or up to a frame early
v = old['video']; main = [c for c in v if c['start'] < 183.5]
starts = []
for i, c in enumerate(main):
    prev = starts[-1] if starts else -1
    pin = next((p[1] for p in pins if abs(c['start'] - p[0]) < .05), None)
    if i and main[i-1]['dur'] < .5: s = prev + round(main[i-1]['dur'] * 25)        # flashes keep their length
    else: s = f(pin if pin is not None else snap(m(c['start']))) if i else 0
    if i and s < prev + 8 and main[i-1]['dur'] >= .5:                              # two cuts fell on one beat: half a beat apart
        s = prev + round(B * 12.5)
    starts.append(s)
h3 = f(HOOK3)
assert all(b > a for a, b in zip(starts, starts[1:])) and starts[-1] < h3, starts
out = [{**c, 's': s, 'e': e} for c, s, e in zip(main, starts, starts[1:] + [h3])]
# hook 3: 18 beats of music, then the logo as it dies away
at = lambda t: next(c for c in v if abs(c['start'] - t) < .03)
pick = [(183.52, 4), (186.24, 1), (186.92, .5), (187.28, .5), (187.6, 2), (194.48, 2), (195.84, 2), (199.92, 2), (202.64, 2), (209.48, 2)]
k = 0
for t, beats in pick:
    out.append({**at(t), 's': f(HOOK3 + k * B), 'e': f(HOOK3 + (k + beats) * B)}); k += beats
end = int(TOTAL * 25); out.append({**at(212.2), 's': out[-1]['e'], 'e': end})
dur = {}
def length(p):
    if p not in dur: dur[p] = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p], capture_output=True, text=True).stdout)
    return dur[p]
plan, prev, notes = [], None, []
for c in out:
    if c['file'] == 'black': prev = None; continue
    d = (c['e'] - c['s']) / 25; i0 = c['in']
    if prev and prev['src'] == c['file'] and abs(prev['oin'] + prev['odur'] - c['in']) < .05: i0 = prev['in'] + prev['end'] - prev['start']
    if i0 + d > length(c['file']) - .04:
        ni = max(0, length(c['file']) - .04 - d)
        notes.append(f"{c['s']/25:.2f} {c['source']}: starts {i0-ni:.2f}s earlier in the clip" + (' AND FREEZES' if ni + d > length(c['file']) else '')); i0 = ni
    prev = {'start': c['s'] / 25, 'end': c['e'] / 25, 'src': c['file'], 'in': round(i0, 3), 'oin': c['in'], 'odur': c['dur']}
    plan.append(prev)
json.dump({'V1': [{k: p[k] for k in ('start', 'end', 'src', 'in')} for p in plan]}, open(H / 'edl-v2-r1.json', 'w'), indent=1)
# sections = the old ones moved; lyric lines = the old page's words at their new times
secs = []
for b in old['beats']:
    if b['id'] == '8': continue
    s = {'0': 0}.get(b['id']) if b['id'] == '0' else f(m(b['start'])) / 25
    secs.append({**b, 'start': s, 'see': '', 'lines': []})
secs.append({'id': '8', 'title': 'End card', 'start': plan[-1]['start'], 'see': '', 'lines': []})
for i, b in enumerate(secs):
    b['dur'] = round((secs[i+1]['start'] if i + 1 < len(secs) else end / 25) - b['start'], 3)
for b in old['beats'][:7]:
    for ln in b['lines']:
        if 'hook' == ln['who'] and ln['t'] > 50: continue
        if b['id'] == '3': continue
        s = round(m(ln['t']), 2); e = m(min(ln['t'] + ln['dur'], 183.4))
        t = next(x for x in reversed(secs) if s >= x['start'] - .1)
        t['lines'].append({**ln, 'i': len(t['lines']), 't': s, 'dur': round(e - s, 2)})
flags = ['Best effort: every shot moved to its lyric and the nearest beat by measurement, not by ear.',
         'The new hooks: speech-to-text heard no words in them, so hooks 1-3 show no lyric lines; hook pictures are placed on the beat only.',
         'Hook 3 and the outro are 31 s in song 2 and 16 s here. Left out: 16.mp4, 29.mp4 (both), u25, 17.mp4, and most of the long 16.mov hold.',
         'The two-shot at the end of the bridge (du09) holds longer: the new song leaves more room before the last drop.',
         *[f'Clip ran short: {x}' for x in notes]]
json.dump({'beats': secs, 'flags': flags}, open(H / 'sections-v2-r1.json', 'w'), indent=1)
print(len(v), '->', len(out), 'pieces, end', end / 25); print('\n'.join(notes))
for b in secs: print(b['id'], b['title'], b['start'], b['dur'])
sh = [(round(c['start'], 2), round(c['dur'], 2), round((c['e'] - c['s']) / 25, 2), c['source']) for c in out if abs((c['e'] - c['s']) / 25 - c['dur']) > .75]
print('changed length by >0.75s:', *sh, sep='\n ')
