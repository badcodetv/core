"""Round 3: Kai's 18 notes on r2, and every cut moved onto a KICK (r2 snapped to any drum hit, so most verse cuts sat on off-beat hats; a "!" in the why = deliberately off a kick: a word or a gap). Edit PLAN lists and re-run.
python3 edit3.py -> edl-v2-r3.json, sections-v2-r3.json   (rows: start, clip number in analysis/clips.json, in-point, why)"""
import json, pathlib, collections
H = pathlib.Path(__file__).resolve().parent; A = H.parent / 'analysis'
I = {c['n']: c for c in json.load(open(A / 'clips.json'))}; CUTS = {int(k): v for k, v in json.load(open(A / 'shotcuts.json')).items()}
HITS = [h[0] for h in json.load(open(A / 'hits.json')) if max(h[1], h[2]) > .6]; TR = [t[0] for t in json.load(open(A / 'transitions.json'))]
R1 = json.load(open('/mnt/d/badcode-videos/camping-music/timeline/cut-v2-r1/edl.json')); END = 5039
B = .69331
P = [(6.56,25,3,'stage and crowd'),(7.25,27,.3,'mixed crowd'),(7.767,26,2,'flash: the beam'),(7.932,31,4,'lit stadium'),(8.281,27,1.1,'mixed crowd'),(8.615,24,3,'floodlights'),
(8.97,28,.5,'quick'),(9.144,31,5.5,'quick'),(9.304,23,1,'quick'),(9.475,25,5,'quick'),(9.658,27,2,'quick'),(9.83,31,6.2,'quick'),(10.0,30,1,'quick'),(10.17,28,1,'quick'),(10.346,23,2,'quick'),(10.516,104,1.2,'crowd on the kick, in place of Bob running'),
(10.87,32,0,'masked Bob, on the kick before his first word'),(13.28,96,2.4,'Tarquin: to the side in shame'),(15.176,33,.6,'masked Bob: let me explain'),
(17.415,65,4.0,'PLEASE HELP: I\'m just poor'),(19.32,98,3.6,'walking through that Waitrose door !'),
(22.125,34,2.8,'DROP masked Bob: shiny teeth'),(24.365,56,.3,'entitlement: jumps the barrier'),(25.741,34,5.2,'masked Bob'),(27.123,138,1,'deals are slick: trading floor'),(28.505,35,.5,'masked Bob'),
(29.882,180,1,'wheels on tick: the plate'),(30.925,35,5,'masked Bob in the drum stop'),(32.651,36,.5,'drums back, masked Bob: cash from the bank'),(34.038,136,1,'wank tank'),(35.415,182,.8,'four tonnes of steel'),(36.796,98,8.0,'meal deal: in through the doors, forwards'),
(38.18,35,3,'masked Bob: cheese/cheddar !'),(40.074,70,3.7,'Bob outside: cheddar'),(41.461,36,3.4,'masked Bob: forever'),(42.843,51,.6,'Bob lights a candle'),(44.224,87,7.1,'insane: Bob, hands on his head'),
(45.088,37,.2,'masked Bob: I do want change'),(46.469,36,5.2,'masked Bob'),(48.37,63,1.2,'arrange: hammering the tent peg'),(49.762,37,4,'masked Bob: hold that door'),(50.62,70,1.5,'Bob holds the door'),(52.007,33,4.6,'masked Bob: fucking have some more (drum stop)')]
def hook(t0, rows, B=.6914): return [(t0 + 2 * B * k, c, i, w) for k, (c, i, w) in enumerate(rows)]
P += hook(54.766, [(31,1,'DROP lit stadium'),(27,.4,'crowd'),(44,2,'Bob: pull-ups'),(25,.6,'stage and crowd'),(28,.5,'stands (lift 60.3)'),(112,3.2,'crowd surf'),(46,1,'Bob: station'),(103,.5,'under the bridge'),
 (111,.3,'lasers (lift 65.8)'),(105,4.52,'crowd surf'),(49,2.6,'Bob: boxes'),(104,3.4,'crowd'),(116,6,'lights over crowd (lift 71.4)'),(104,5.2,'crowd and DJ'),(117,3.02,'the shout: build to Tarquin')])
P += [(75.507,111,2.75,'build: crowd surf !'),(76.212,117,5.2,'build: screens'),(76.556,31,2.5,'build: quick'),(76.731,116,3.7,'build: quick scream')]
P += [(76.9,39,.3,'masked Tarquin: you are intent !'),(78.287,167,2,'living in a tent'),(79.674,38,.8,'masked Tarquin: pathetic'),(81.061,135,1.5,'standing over Bob'),(82.448,87,.2,'paralytic: Bob drinks'),(83.834,39,3,'masked Tarquin: just a bum'),
(85.221,131,1,'drowning your sorrow: beer in the tent'),(86.608,40,.6,'masked Tarquin: tomorrow comes'),(87.995,181,1,'prospects: the window'),(89.382,40,3.2,'masked Tarquin: now I insist'),(90.769,156,1,'the grift: money counter'),
(91.82,43,.6,'drum stop, masked Tarquin: tax the rich'),(93.65,159,0,'gunshot on the hit'),(94.4,41,.5,'masked Tarquin: bitch'),(96.84,155,.5,'DROP I work hard: treadmill, on the phone'),(98.232,42,.3,'masked Tarquin: my yard'),(99.629,85,0.5,'platinum card: yacht'),
(101.02,42,2.6,'masked Tarquin !'),(102.397,43,3.0,'masked Tarquin: pockets are empty'),(105.166,81,2.1,'M3'),(106.039,95,2.8,'changes lane'),(107.945,38,3.6,'masked Tarquin: worked hard'),(109.332,79,8.3,'plenty: raises a cocktail'),(110.718,40,5.6,'masked Tarquin: resent me'),
(112.1,139,.4,'Bob watching him !'),(113.68,43,5.85,'drum stop, masked Tarquin: load of crap'),(115.76,84,2.8,'the wine !'),(117.2,38,6.2,'masked Tarquin: du Pape !')]
P += hook(118.52, [(31,2.6,'DROP lit stadium'),(116,3.02,'a face in the crowd'),(53,.6,'Tarquin: papers'),(104,1.8,'crowd'),(108,6.8,'motorway crowd'),(28,3.2,'stands'),(55,.6,'Tarquin: polo'),(112,.2,'crowd'),
 (103,3.0,'faces under the bridge'),(27,1.8,'mixed crowd'),(57,2.4,'Tarquin: gallop'),(117,4.56,'TV wall, mixed crowd'),(106,6.5,'shop crowd'),(25,4.6,'stage and crowd'),(60,.9,'Tarquin throws money off the balcony'),(111,8.68,'stage flames, crowd')], .6936)
P += [(140.371,17,1.2,'the real two meet !'),(141.36,21,5.6,'MIRROR real Bob'),(142.127,7,.5,'masked Bob: a car park'),(143.529,47,.4,'rained on'),(144.053,184,0,'MERGE real Bob becomes masked Bob'),
(145.449,10,6.4,'MIRROR real Tarquin !'),(146.332,6,4.4,'masked Tarquin: wrong track'),(146.856,53,3.2,'the sack'),(147.55,185,0,'MERGE real Tarquin becomes masked Tarquin !'),(148.253,186,0,'drank: the new bottle shot (still with a push, video after Kai picks)'),(148.96,11,2,'broke my back !'),
(149.645,12,4,'the AI screens (swapped forward)'),(152.269,3,.5,'DROP both masked together, first time'),(155.227,13,1.2,'will it allow: the barrier'),(156.619,148,1,'in charge now: REPLACED BY AI'),
(158.016,4,.6,'masked Tarquin: clout'),(159.413,20,4.25,'MIRROR real Tarquin, head down'),(160.81,91,1.4,'the manager badge'),(162.201,14,2,'the C-suite'),(163.593,3,5,'DROP both masked: the robots'),(164.985,15,4,'robots'),(166.377,7,4.8,'masked Bob: debased us'),
(167.774,88,.1,'tent city, the gritty one'),(169.171,96,6.7,'when we first met: the story film'),(170.567,137,.5,'Bob in the tent, looking up'),(172.832,6,2.5,'masked Tarquin: I do regret'),(174.229,22,2.0,'MIRROR real Tarquin, head down: I was wrong'),
(175.81,7,6.2,'masked Bob: begrudge !'),(177.048,21,6.6,'MIRROR real Bob'),(178.1,8,2.97,'the clink on "side" !'),(179.5,22,.5,'MIRROR real pair share a can !'),(180.55,4,4.5,'masked Tarquin: don\'t have long !'),(181.951,17,6,'real pair by the fire (hit)'),(183.1,9,.5,'MIRROR masked pair, we\'ll be gone !')]
P += hook(185.553, [(31,4,'DROP lit stadium'),(28,5.4,'stands'),(93,.4,'Bob runs'),(105,6.0,'crowd surf'),(25,6.2,'stage and crowd'),(62,2,'Tarquin walks'),(104,.2,'crowd'),(116,8.2,'lights'),(117,6.0,'TV wall and crowd')], .6984)
P += [(198.04, None, 0, 'logo')]
I[184] = {'n':184,'file':'/mnt/d/badcode-videos/camping-music/timeline/merge-r3/bob.mp4','dur':1.68,'group':'Merge'}; I[185] = {'n':185,'file':'/mnt/d/badcode-videos/camping-music/timeline/merge-r3/tarquin.mp4','dur':1.68,'group':'Merge'}
I[186] = {'n':186,'file':'/mnt/d/badcode-videos/camping-music/timeline/merge-r3/wine-still.mp4','dur':1.68,'group':'Real'}
KICK = [h[0] for h in json.load(open(A / 'hits.json')) if h[1] > .55] + TR
near = lambda t: min(KICK, key=lambda h: abs(h - t)); off = []
rows = []
for t, n, i, w in P:
    k = near(t)
    if abs(k - t) < .06: t = k
    elif not w.endswith('!') and w not in ('quick','logo'): off.append(f'{t:.2f} not on a kick ({(t-k)*1000:+.0f} ms) {w}')
    rows.append([int(t * 25 + .25), n, i, w])
old = [c for c in R1['video'] if c['start'] < 6.5]; logo = R1['video'][-1]
old[-1]['dur'] = rows[0][0] / 25 - old[-1]['start']; rows[-1][0] = round(logo['start'] * 25)
plan = [{'start': c['start'], 'end': c['start'] + c['dur'], 'src': c['file'], 'in': c['in']} for c in old]; bad = []; used = collections.defaultdict(list); rep = []
for (s, n, i, w), nx in zip(rows, rows[1:] + [[END]]):
    e = nx[0]; d = (e - s) / 25
    if d < .14: bad.append(f'{s/25:.2f} only {d:.2f}s {w}')
    if n is None: plan.append({'start': s / 25, 'end': e / 25, 'src': logo['file'], 'in': logo['in']}); continue
    c = I[n]
    if i + d > c['dur'] - .04: bad.append(f'{s/25:.2f} {n} runs out ({i+d:.2f}>{c["dur"]}) {w}')
    for x in CUTS.get(n, []):
        if i + .01 < x < i + d + .02: bad.append(f'{s/25:.2f} {n} straddles {x} (in {i}, {d:.2f}) {w}')
    for a, b in used[n]:
        if min(b, i + d) - max(a, i) > .25: bad.append(f'{s/25:.2f} {n} repeats {i:.1f}-{i+d:.1f} {w}')
    used[n].append((i, i + d)); plan.append({'start': s / 25, 'end': e / 25, 'src': c['file'], 'in': i}); rep.append((s / 25, d, n, c['group'], w))
json.dump({'V1': plan}, open(H / 'edl-v2-r3.json', 'w'), indent=1); json.dump(rep, open(H / 'why-v2-r3.json', 'w'), indent=0)
W = json.load(open(A / 'align.json')); L = {}
for x in W: L.setdefault((x['sec'], x['line']), []).append(x)
SEC = [('0','Opening',0),('1','Verse 1 (masked Bob)',10.84),('2','Chorus 1',54.76),('3','Verse 2 (masked Tarquin)',76.92),('4','Chorus 2',118.52),('5','Verse 3: the mirror',140.28),('6','Last chorus',185.52),('7','End card',rows[-1][0]/25)]
beats = []
for k, (b, t, s) in enumerate(SEC):
    e = SEC[k + 1][2] if k + 1 < len(SEC) else END / 25
    ls = [{'i': j, 'who': v[0]['who'], 'name': v[0]['who'].title(), 't': v[0]['t'], 'dur': round(v[-1]['e'] - v[0]['t'], 2), 'text': ' '.join(x['w'] for x in v), 'by': 'kai'} for j, v in enumerate(v for v in L.values() if s - .1 <= v[0]['t'] < e - .1)]
    beats.append({'id': b, 'title': t, 'start': s, 'dur': round(e - s, 3), 'see': '', 'lines': ls})
json.dump({'beats': beats, 'flags': ['Words are timed by machine off the separated voice; eight lines were unsure. Third-verse singers come from the lyric sheet.', 'Jack\'s one-beat blacks are gone, so nothing hides the chorus drops.', 'du05x (bare fingers) and du01 (triangle on the wrong eye) are out.']}, open(H / 'sections-v2-r3.json', 'w'), indent=1)
G = collections.defaultdict(collections.Counter)
for s, d, n, g, w in rep: G[next(b['title'] for b in reversed(beats) if s >= b['start'] - .05)]['crowd' if g.startswith(('Crowd','TV')) or n == 74 else 'masked' if g.startswith('Masked') else 'real/places'] += d
for k, v in G.items(): print(k, {a: round(b, 1) for a, b in v.items()})
print('NOT ON KICK', *off, sep='\n'); print(len(plan), 'pieces'); print('\n'.join(bad))
