"""Multi-voice versions of the muppets line, from the round's best single takes (qa.json).
    ~/.venvs/whisper/bin/python docs/stories/karen/songs/muppets-voices-r1/build-stacks.py <media dir>
Writes stack/*.wav (stereo 24 kHz) and stack/stacks.json (which takes went into each)."""
import sys, json, subprocess, random, numpy as np
from faster_whisper import WhisperModel
M = sys.argv[1]; SR = 24000
qa = json.load(open(f'{M}/qa.json'))
def load(name):
    f = f"{M}/single/{qa[name]['best']}"
    raw = subprocess.check_output(['ffmpeg','-nostdin','-loglevel','error','-i',f,'-ac','1','-ar',str(SR),'-f','f32le','-'])
    a = np.frombuffer(raw, np.float32).copy()
    on = np.argmax(np.abs(a) > 0.02); return a[max(0, on - int(.02*SR)):]
def pan(a, p):  # p -1..1, equal power
    t = (p + 1) * np.pi / 4; return np.stack([a*np.cos(t), a*np.sin(t)], 1)
def mix(parts, n):  # parts: (stereo array, offset seconds)
    out = np.zeros((n, 2), np.float32)
    for a, off in parts:
        o = int(off*SR); a = a[:n-o]; out[o:o+len(a)] += a
    return out
def write(name, st, used):
    st = st / max(1e-6, np.abs(st).max()) * 0.89
    p = subprocess.Popen(['ffmpeg','-nostdin','-loglevel','error','-y','-f','f32le','-ar',str(SR),'-ac','2','-i','-',f'{M}/stack/{name}.wav'], stdin=subprocess.PIPE)
    p.communicate(st.astype(np.float32).tobytes()); meta[name] = used; print('wrote', name, round(len(st)/SR, 2), 's')
clean = [k for k, v in qa.items() if v['wrong_words'] == 0]
random.seed(3); meta = {}
# 1. small crowd: six voices in unison, 0-90 ms apart, spread across the stereo field
six = ['des-essex-40s','des-barnsley-60s','des-scouse-20s','lib-en-gb-concierge-3','des-southlondon-30s','lib-en-gb-assistant-3']
parts = [(pan(load(n) * (1.0 if i == 0 else random.uniform(.45, .7)), -0.8 + 1.6*i/5), 0 if i == 0 else random.uniform(.2, .6)) for i, n in enumerate(six)]  # pass 2: wider offsets, a lead on top (pass 1 phased)
write('crowd-6', mix(parts, int(9*SR)), six)
# 2. big crowd: every clean take at once, 0-150 ms apart
parts = [(pan(load(n) * random.uniform(.35, .7), random.uniform(-.9, .9)), random.uniform(.1, .6)) for n in random.sample(clean, 10)] + [(pan(load('des-estuary-20s'), 0), 0)]  # pass 3: ten voices, not 28 (28 smeared)
write('crowd-10', mix(parts, int(9.8*SR)), clean)
# word timings for the relay and the join
wm = WhisperModel('small', device='cpu', compute_type='int8')
def words(name):
    a = load(name)  # whisper reads a raw array as 16 kHz: resample, or every time is 1.5x late (pass 1's clipped relay)
    a16 = np.interp(np.arange(0, len(a), SR/16000), np.arange(len(a)), a).astype(np.float32)
    segs, _ = wm.transcribe(a16, word_timestamps=True)
    return a, [(w.word.strip().lower().strip('.,'), w.start, w.end) for s in segs for w in s.words]
def cut(a, ws, first, last):  # from the start of word index first to the end of word index last
    s = ws[first][1]; e = ws[last][2]; c = a[int(max(0, s-.05)*SR):int((e+.16)*SR)].copy()  # pass 2: +160 ms tail (pass 1 clipped syllables)
    if len(c) < SR//10: raise SystemExit(f"empty cut {first}-{last}: {ws}")
    f = int(.012*SR); c[:f] *= np.linspace(0, 1, f); c[-f*4:] *= np.linspace(1, 0, f*4); return c
def find(ws, word):
    return next(i for i, w in enumerate(ws) if w[0].startswith(word))
def the_muppets(ws):  # index of "the" before "muppets" (whisper may hear "muppet", "moppets", "puppets")
    k = next(i for i, w in enumerate(ws) if w[0].startswith(('mup', 'mop', 'pup', 'map')))
    return k - 1 if k and ws[k-1][0] == 'the' else k
# 3. relay: a different person for each phrase, everybody together on "the muppets at the job centre"
cast = ['des-barnsley-60s', 'des-scouse-20s', 'des-homecounties-40s', 'lib-en-gb-concierge-11']
seq, t, used = [], 0.0, []
spans = [('it', 'stupid'), ('ai', 'job'), ('now', 'to')]  # "It was stupid" / "AI that took my job" / "Now I'm going to have to speak to"
for (fw, lw), n in zip(spans, cast):
    a, ws = words(n); i = find(ws, fw); j = max(k for k, w in enumerate(ws) if w[0].startswith(lw) and k >= i) if lw != 'to' else len(ws) - 1 - [w[0] for w in ws][::-1].index('to')
    if fw == 'ai': i = next(k for k, w in enumerate(ws) if w[0] in ('ai', 'a.i', 'a.i.'))
    c = cut(a, ws, i, j); c = c * (0.08 / max(1e-6, np.sqrt(np.mean(c**2))))  # pass 3: match loudness (pass 2 jumped)
    seq.append((pan(c, [-.5, .5, 0, -.2][len(used)]), t)); t += len(c)/SR + (0.35 if fw == 'ai' else 0.05); used.append(n)
tail = []
for n in six:
    a, ws = words(n); i = the_muppets(ws); tail.append((pan(cut(a, ws, i, len(ws)-1), random.uniform(-.8, .8)), t + random.uniform(0, .05)))
write('relay', mix(seq + tail, int((t + 2.5)*SR)), {'phrases': used, 'together': six})
# 4. two-hander: a man has the first sentence, a woman answers with the second
a1, w1 = words('des-barnsley-60s'); a2, w2 = words('des-essex-40s')
s1 = cut(a1, w1, 0, find(w1, 'job')); s2 = cut(a2, w2, find(w2, 'now'), len(w2)-1)
write('two-hander', mix([(pan(s1, -.4), 0), (pan(s2, .4), len(s1)/SR + .25)], int((len(s1)+len(s2))/SR*SR + .6*SR)), ['des-barnsley-60s', 'des-essex-40s'])
# 5. lead and crowd: one voice the whole way, the crowd joins on "the muppets at the job centre"
a, ws = words('des-estuary-20s') if 'des-estuary-20s' in clean else words('lib-en-gb-concierge-3')
i = the_muppets(ws); t0 = ws[i][1]
crowd = []
for n in [x for x in six if x != 'des-estuary-20s']:
    b, wb = words(n); j = the_muppets(wb)
    c = cut(b, wb, j, len(wb)-1) * .42; r = int(.25*SR); c[:r] *= np.linspace(0, 1, r)  # pass 2: quieter, faded in (pass 1 jumped)
    crowd.append((pan(c, random.uniform(-.8, .8)), t0 + random.uniform(.03, .2)))
write('lead-and-crowd', mix([(pan(a, 0), 0)] + crowd, int((len(a)/SR + 1.5)*SR)), ['lead', 'des-estuary-20s or lib-en-gb-concierge-3'] + six)
# 6. vox pop: five people one after another, each cutting in just before the last finishes
vp = ['des-statenisland-50s', 'des-valleys-50s', 'lib-en-gb-concierge-3', 'des-belfast-30s', 'des-homecounties-40s']
parts, t = [], 0.0
for k, n in enumerate(vp):
    a = load(n); parts.append((pan(a, [-.6, .6, -.2, .3, 0][k]), t)); t += len(a)/SR - 0.6
write('vox-pop', mix(parts, int((t + 1.2)*SR)), vp)
json.dump(meta, open(f'{M}/stack/stacks.json', 'w'), indent=1)
