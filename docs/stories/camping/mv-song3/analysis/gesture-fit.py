#!/usr/bin/env python3
"""Slide a rapper clip so its hand hits land on the song's stressed words (Kai 2026-12-07, round 4 test).

The masks have no mouth, so "on time" means the gestures: a jab's fastest moment should sit on, or just before,
a stressed syllable (stroke apex -0.12..+0.04 s of the vocal onset). Motion = mean frame difference over the
middle of the frame (the man), 25 fps. Vocal onsets come from the separated vocal stem near each word's time.

  ~/.cache/badcode-lips/venv/bin/python gesture-fit.py <clip.mp4> <line-key> [usable-end-s]  (stop before a jump the clip makes)
Prints the best in-points with the hit table; the shot window and words are in LINES below.
"""
import json, subprocess, sys
import numpy as np, librosa

FPS = 25
VOC = '/mnt/d/badcode-videos/camping-music/analysis/camping-v2/stems/htdemucs_ft/song/vocals.wav'
# line: (shot start, shot end, [(word, approx time from words-stem.json, weight)])
LINES = {
 'please': (52.00, 54.76, [('Please', 51.92, 1), ('sir', 52.28, .7), ('fucking', 53.02, 1), ('have', 53.54, .5),
                           ('some', 53.96, .5), ('more', 54.28, 1)]),
 'whatthe': (94.40, 96.84, [('what', 94.42, .7), ('fuck', 94.60, 1), ('think', 95.18, .7), ('is', 95.70, .4),
                            ('bitch', 95.92, 1)]),
}


def vocal_onsets(t0, t1):
    y, sr = librosa.load(VOC, sr=22050, offset=t0, duration=t1 - t0)
    on = librosa.onset.onset_detect(y=y, sr=sr, units='time', backtrack=False)
    return [t0 + t for t in on]


def snap(words, t0, t1):
    ons = vocal_onsets(t0 - .3, t1 + .1)
    out = []
    for w, t, wt in words:
        near = [o for o in ons if abs(o - t) < .18]
        out.append((w, min(near, key=lambda o: abs(o - t)) if near else t, wt, bool(near)))
    return out


def motion(clip):
    w, h = 320, 180
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', clip, '-vf', f'fps={FPS},scale={w}:{h},format=gray',
                          '-f', 'rawvideo', '-'], capture_output=True).stdout
    f = np.frombuffer(raw, np.uint8).reshape(-1, h, w).astype(np.float32)
    c = f[:, int(h * .1):, int(w * .2):int(w * .8)]  # the man, not the edges of the frame
    m = np.r_[0, np.abs(np.diff(c, axis=0)).mean(axis=(1, 2))]
    m = (m - np.percentile(m, 10)) / (np.percentile(m, 95) - np.percentile(m, 10) + 1e-6)
    return np.clip(m, 0, 2)


STEM = None


def stem_words():
    global STEM
    if STEM is None:
        import pathlib
        STEM = [w for l in json.load(open(pathlib.Path(__file__).parent / 'words-stem.json')) for w in l['words']]
    return STEM


def auto_words(s, e):
    """Every sung word that starts inside the shot, weighted by length (long words carry the stress)."""
    return [(w, a, min(1.0, max(.3, (b - a) / .3))) for a, b, w in stem_words() if s + .04 <= a < e - .06]


def fit(clip, key=None, top=3, usable=None, window=None, words=None, lo=0.0, avoid=()):
    """key: a LINES entry; or window=(s, e) with words (or auto words). lo/usable bound the clip range used;
    avoid = [(a, b)] clip ranges already shown elsewhere in the section (no overlap allowed)."""
    if key:
        s, e, words = LINES[key]
    else:
        s, e = window
        words = words or auto_words(s, e)
    hits = snap(words, s, e)
    m = motion(clip)
    n = min(len(m) / FPS, usable or 99)
    dur = e - s
    res = []
    for i in range(int(round(lo * FPS)), int((n - dur) * FPS) + 1):
        inn = i / FPS
        if any(inn < b and inn + dur > a for a, b in avoid):
            continue
        score, rows = 0, []
        for w, t, wt, ok in hits:
            ct = t - s + inn
            a, b = int(round((ct - .12) * FPS)), int(round((ct + .04) * FPS)) + 1
            seg = m[max(a, 0):max(b, 1)]
            pk = float(seg.max()) if len(seg) else 0
            ctx = m[max(a - 4, 0):b + 4]
            prom = pk - float(np.median(ctx)) if len(ctx) else 0
            score += wt * (pk + prom)
            rows.append((w, round(t, 2), round(ct, 2), round(pk, 2), round(prom, 2)))
        res.append((score, inn, rows))
    res.sort(key=lambda r: -r[0])
    best = []
    for r in res:
        if all(abs(r[1] - b[1]) > .4 for b in best):
            best.append(r)
        if len(best) == top:
            break
    return {'clip': clip, 'shot': [s, e], 'clip_len': round(n, 2),
            'fits': [{'in': round(b[1], 2), 'score': round(b[0], 2),
                      'words': [dict(zip(('word', 'song_t', 'clip_t', 'motion', 'prominence'), r)) for r in b[2]]}
                     for b in best]}


def score_at(clip, window, inn, words=None):
    """The same score for one given in-point (to compare against the current cut)."""
    r = fit(clip, window=window, words=words, lo=inn, usable=inn + window[1] - window[0] + .001, top=1)
    return r['fits'][0]['score'] if r['fits'] else None


if __name__ == '__main__':
    print(json.dumps(fit(sys.argv[1], sys.argv[2], usable=float(sys.argv[3]) if len(sys.argv) > 3 else None), indent=1))
