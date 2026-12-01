"""Round 2 edit (stage 4): shots chosen by section rule + lyric word, cuts snapped to measured drum hits. Edit PLAN lists and re-run.
python3 edit2.py -> edl-v2-r2.json, sections-v2-r2.json   (rows: start, clip number in analysis/clips.json, in-point, why)"""
import json, pathlib, collections
H = pathlib.Path(__file__).resolve().parent; A = H.parent / 'analysis'
I = {c['n']: c for c in json.load(open(A / 'clips.json'))}; CUTS = {int(k): v for k, v in json.load(open(A / 'shotcuts.json')).items()}
HITS = [h[0] for h in json.load(open(A / 'hits.json')) if max(h[1], h[2]) > .6]; TR = [t[0] for t in json.load(open(A / 'transitions.json'))]
R1 = json.load(open('/mnt/d/badcode-videos/camping-music/timeline/cut-v2-r1/edl.json')); END = 5039
B = .69331
P = [(10.08,76,.3,'tunnel run'),(11.30,32,.5,'masked Bob: once again'),(13.50,96,2.6,'Tarquin: to the side in shame'),(15.3,33,.6,'masked Bob: let me explain'),
(18.6,65,4.2,'PLEASE HELP on the drum stop'),(19.9,98,3.7,'walking through that Waitrose door'),
(22.125,34,2.8,'DROP masked Bob: shiny teeth'),(24.39,56,.3,'entitlement: jumps the barrier'),(25.8,34,5.2,'masked Bob'),(27.59,138,1,'deals are slick: trading floor'),(28.9,35,.5,'masked Bob'),
(30.09,180,1,'wheels on tick: the plate'),(32.6,36,.5,'drums back, masked Bob: cash from the bank'),(34.3,136,1,'wank tank'),(35.57,182,.8,'four tonnes of steel'),(36.7,97,6.8,'meal deal: in the shop'),
(38.2,35,3,'masked Bob: cheese/cheddar'),(40.2,70,3.7,'Bob outside: cheddar'),(41.5,36,3.4,'masked Bob: forever'),(43.0,51,.6,'Bob lights a candle'),(44.2,16,4.9,'insane: the splash (Jack: no rapping here)'),
(46.0,37,.8,'masked Bob: I do want change'),(48.3,50,1,'arrange: the gate'),(50.1,37,4,'masked Bob: hold that door'),(51.2,70,1.5,'Bob holds the door'),(52.2,33,4.6,'masked Bob: fucking have some more (drum stop)')]
def hook(t0, rows, n0=0): return [(t0 + 2 * B * (k + n0), c, i, w) for k, (c, i, w) in enumerate(rows)]
P += hook(54.766, [(29,2.5,'crowd, DJ from behind'),(27,.4,'crowd'),(44,2,'Bob: pull-ups'),(25,.6,'stage and crowd'),(28,.5,'stands (lift 60.3)'),(112,3.2,'crowd surf'),(46,1,'Bob: station'),(110,0,'wide crowd'),
 (31,1,'lit stadium (lift 65.8)'),(27,4.6,'crowd'),(49,2.6,'Bob: boxes'),(104,3.4,'crowd'),(116,6,'lights over crowd (lift 71.4)'),(29,5.4,'DJ and crowd'),(48,1,'Bob: on one spot'),(111,3.2,'crowd surf')])
P += [(76.94,39,.3,'masked Tarquin: you are intent'),(78.1,167,2,'living in a tent'),(79.5,38,.8,'masked Tarquin: pathetic'),(81.3,135,1.5,'standing over Bob'),(82.28,87,.2,'paralytic: Bob drinks'),(83.4,39,3,'masked Tarquin: just a bum'),
(85.04,131,1,'drowning your sorrow: beer in the tent'),(86.5,40,.6,'masked Tarquin: tomorrow comes'),(88.15,181,1,'prospects: the window'),(89.5,40,3.2,'masked Tarquin: now I insist'),(90.77,156,1,'the grift: money counter'),
(91.82,43,.6,'drum stop, masked Tarquin: tax the rich'),(93.65,159,0,'gunshot on the hit'),(94.41,41,.5,'masked Tarquin: bitch'),(96.84,54,1.4,'DROP helicopter: I work hard'),(98.23,42,.3,'masked Tarquin: my yard'),(99.81,85,0.5,'platinum card: yacht'),
(101.2,42,2.6,'masked Tarquin'),(102.45,43,3.4,'masked Tarquin: pockets are empty'),(104.85,81,2.1,'M3'),(105.9,95,2.8,'changes lane'),(108.02,38,3.6,'masked Tarquin: worked hard'),(109.6,52,.5,'plenty: speedboat'),(111.16,40,5.6,'masked Tarquin: resent me'),
(112.3,139,.4,'Bob watching him'),(113.68,43,5.85,'drum stop, masked Tarquin: load of crap'),(115.76,84,2.8,'the wine'),(117.2,38,6.2,'masked Tarquin: du Pape')]
P += hook(118.52, [(29,3.9,'DROP crowd (no black)'),(116,3.0,'a face in the crowd'),(53,.6,'Tarquin: papers'),(104,5,'crowd'),(108,6.8,'motorway crowd'),(28,3.2,'stands'),(55,.6,'Tarquin: polo'),(112,8.55,'crowd, arms up'),
 (117,3.0,'faces'),(27,2.4,'crowd'),(57,2.4,'Tarquin: gallop'),(115,0,'motorway crowd wide'),(106,6.5,'shop crowd'),(25,4.6,'stage and crowd'),(59,.4,'Tarquin: the skip'),(110,7.5,'wide crowd')])
P += [(140.3,17,1.2,'the real two meet'),(141.8,7,.5,'masked Bob: a car park'),(143.6,47,.4,'rained on'),(144.85,7,2.8,'masked Bob'),(145.80,2,2.6,'masked Tarquin: wrong track'),(147.3,53,3.2,'the sack'),(148.3,10,.4,'drank'),(148.96,11,2,'broke my back'),
(149.645,3,.5,'DROP both masked: last part'),(152.27,12,3,'the AI does the fast part'),(153.8,3,3.2,'both masked: the question'),(155.27,13,1.2,'will it allow: the barrier'),(156.6,148,1,'in charge now: REPLACED BY AI'),
(157.85,4,.6,'masked Tarquin: clout'),(159.6,20,4.25,'MIRROR real Tarquin, head down'),(160.9,91,1.4,'the manager badge'),(162.0,14,2,'the C-suite'),(163.593,3,5,'DROP both masked: the robots'),(165.0,15,4,'robots'),(166.75,7,4.8,'masked Bob: debased us'),
(168.1,147,1,'tent city'),(169.4,96,6.7,'when we first met: the story film'),(170.95,137,.5,'Bob in the tent, looking up'),(172.832,6,2.5,'masked Tarquin: I do regret'),(174.4,22,2.0,'MIRROR real Tarquin, head down: I was wrong'),
(176.02,7,6.2,'masked Bob: begrudge'),(177.1,21,5.6,'MIRROR real Bob'),(178.1,8,2.97,'the clink on "side"'),(179.5,22,.5,'MIRROR real pair share a can'),(180.55,4,4.5,'masked Tarquin: don\'t have long'),(181.951,17,6,'real pair by the fire (hit)'),(183.1,9,.5,'MIRROR masked pair, we\'ll be gone')]
P += hook(185.553, [(31,4,'DROP lit stadium'),(28,5.4,'stands'),(93,.4,'Bob runs'),(105,5.0,'crowd surf'),(25,6.2,'stage and crowd'),(62,2,'Tarquin walks'),(104,1,'crowd'),(116,8.2,'lights'),(29,.6,'DJ and crowd')])
P += [(198.04, None, 0, 'logo')]
near = lambda t: min(HITS + TR, key=lambda h: abs(h - t))
rows = []
for t, n, i, w in P:
    s = next((x for x in TR if abs(x - t) < .05), None); s = s if s is not None else (near(t) if abs(near(t) - t) < .12 else t)
    rows.append([int(s * 25 + .25), n, i, w])
old = [c for c in R1['video'] if c['start'] < 10.05]; logo = R1['video'][-1]
rows[0][0] = round((old[-1]['start'] + old[-1]['dur']) * 25); rows[-1][0] = round(logo['start'] * 25)
plan = [{'start': c['start'], 'end': c['start'] + c['dur'], 'src': c['file'], 'in': c['in']} for c in old]; bad = []; used = collections.defaultdict(list); rep = []
for (s, n, i, w), nx in zip(rows, rows[1:] + [[END]]):
    e = nx[0]; d = (e - s) / 25
    if d < .3: bad.append(f'{s/25:.2f} only {d:.2f}s {w}')
    if n is None: plan.append({'start': s / 25, 'end': e / 25, 'src': logo['file'], 'in': logo['in']}); continue
    c = I[n]
    if i + d > c['dur'] - .04: bad.append(f'{s/25:.2f} {n} runs out ({i+d:.2f}>{c["dur"]}) {w}')
    for x in CUTS.get(n, []):
        if i + .08 < x < i + d - .08: bad.append(f'{s/25:.2f} {n} straddles {x} (in {i}, {d:.2f}) {w}')
    for a, b in used[n]:
        if min(b, i + d) - max(a, i) > .25: bad.append(f'{s/25:.2f} {n} repeats {i:.1f}-{i+d:.1f} {w}')
    used[n].append((i, i + d)); plan.append({'start': s / 25, 'end': e / 25, 'src': c['file'], 'in': i}); rep.append((s / 25, d, n, c['group'], w))
json.dump({'V1': plan}, open(H / 'edl-v2-r2.json', 'w'), indent=1); json.dump(rep, open(H / 'why-v2-r2.json', 'w'), indent=0)
W = json.load(open(A / 'align.json')); L = {}
for x in W: L.setdefault((x['sec'], x['line']), []).append(x)
SEC = [('0','Opening',0),('1','Verse 1 (masked Bob)',rows[0][0]/25),('2','Chorus 1',54.76),('3','Verse 2 (masked Tarquin)',76.92),('4','Chorus 2',118.52),('5','Verse 3: the mirror',140.28),('6','Last chorus',185.52),('7','End card',rows[-1][0]/25)]
beats = []
for k, (b, t, s) in enumerate(SEC):
    e = SEC[k + 1][2] if k + 1 < len(SEC) else END / 25
    ls = [{'i': j, 'who': v[0]['who'], 'name': v[0]['who'].title(), 't': v[0]['t'], 'dur': round(v[-1]['e'] - v[0]['t'], 2), 'text': ' '.join(x['w'] for x in v), 'by': 'kai'} for j, v in enumerate(v for v in L.values() if s - .1 <= v[0]['t'] < e - .1)]
    beats.append({'id': b, 'title': t, 'start': s, 'dur': round(e - s, 3), 'see': '', 'lines': ls})
json.dump({'beats': beats, 'flags': ['Words are timed by machine off the separated voice; eight lines were unsure. Third-verse singers come from the lyric sheet.', 'Jack\'s one-beat blacks are gone, so nothing hides the chorus drops.', 'du05x (bare fingers) and du01 (triangle on the wrong eye) are out.']}, open(H / 'sections-v2-r2.json', 'w'), indent=1)
G = collections.defaultdict(collections.Counter)
for s, d, n, g, w in rep: G[next(b['title'] for b in reversed(beats) if s >= b['start'] - .05)]['crowd' if g.startswith(('Crowd','TV')) or n == 74 else 'masked' if g.startswith('Masked') else 'real/places'] += d
for k, v in G.items(): print(k, {a: round(b, 1) for a, b in v.items()})
print(len(plan), 'pieces'); print('\n'.join(bad))
