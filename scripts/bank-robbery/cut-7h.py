#!/usr/bin/env python3
"""Bank Robbery cut 7h, round 1: draft 7 (cut 7g's story, words and voices with the helmet gang), assembled outside Premiere.

    python3 scripts/bank-robbery/cut-7h.py

Picture: the picked Omni 1.2 clips of docs/stories/bank-robbery/scenes/story-7h (video-jobs.json, picks.md, clip-check.md),
timed to the real voice lengths (lead 0.4 s, gap 0.35 s, tail 0.6 s). A line may run over two shots (`cut` = where the
picture changes inside the block, in seconds from the block's start). Words and prices are drawn here with ffmpeg.
Voices: 7g's recordings where the words are unchanged; story-7h/voices/ for the new and changed lines.
Music: 7g's score cues as stand-ins until the film's Suno track is made (flagged on the page).
Writes <media>/cut/r1/: segs/, stems/, edl.json (timeline format, scripts/scene/timeline.py), mix.wav, preview.mp4,
and points scene.json "cut" at it.
"""
import json
import pathlib
import subprocess

import numpy as np

ROOT = pathlib.Path(__file__).resolve().parents[2]
SCENE = ROOT / 'docs/stories/bank-robbery/scenes/story-7h'
M = pathlib.Path('/mnt/d/badcode-videos/bank-robbery-story')
V7 = M / 'story-7h/video'
VO = M / 'story-7h/voices'
OUT = M / 'story-7h/cut/r3'
SR, FPS, W, H = 48000, 24, 1920, 1080
LEAD, GAP, TAIL = 0.4, 0.35, 0.6
BOLD = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
SERIFB = '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf'


def clip(key):
    f = sorted(V7.glob(f'br7-{key}-B*.mp4'))
    assert f, key
    return f[0]


def ff(*a):
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', *map(str, a)], check=True)


def dur(f):
    return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(f)],
                                capture_output=True, text=True).stdout)


def load(f, a=0.0, b=None):
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', str(f), '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).reshape(-1, 2)
    return x[int(a * SR): None if b is None else int(b * SR)]


N7 = M / 'narrator'
C7 = M / 'clips'
L = lambda who, src, text, a=0.0, b=None, by='kai', stem=None: dict(who=who, src=str(src), text=text, a=a, b=b, by=by, stem=stem)
NAR, DIA = 'vox-narration', 'vox-dialogue'

# Each block: one beat of picture with the lines heard over it. shots = [(clip, in, length or None = fill)].
BLOCKS = [
    # 1. The plan
    dict(beat='plan', title='The bulb on the plan', shots=[(clip('01'), 0.0, None)], min=4.5,
         lines=[L('Narrator', VO / 'n-helmets-b.wav', "This lot wear helmets. Nobody's ever looked at them.", by='claude')]),
    dict(beat='plan', title='The four at the table', shots=[(clip('02'), 0.0, None)],
         lines=[L("The Guv'nor", C7 / 'short7g-ex/dub-m7-ex-a1-final.wav',
                  'The distraction outside the bank is ready to go. All eyes will be on that protest.', 0.0, 6.1)]),
    dict(beat='plan', title='Red and Blue', shots=[(clip('03'), 0.5, None)],
         lines=[L("The Guv'nor", VO / 'guv-side-a.wav', 'We just stroll right in the side. Easy peasy.', by='claude')]),
    dict(beat='plan', title="Mr Black-and-White's papers", shots=[(clip('04-t2'), 3.0, None)],
         lines=[L('Mr Red', C7 / 'short7d-fix/dub-v14c-red-headlines.wav', 'Good job with those headlines, old boy.')]),
    # 2. The café
    dict(beat='cafe', title='The papers on the counter', shots=[(clip('05'), 0.0, None)],
         lines=[L('Barry', C7 / 'short7t/dub-v04-barry-0.wav', 'Nine hundred quid. For a box room.', 1.1, 4.4),
                L('Denise', C7 / 'short7t/dub-v05-denise-0.wav', "Mine's gone up again. The café and the flat.")]),
    dict(beat='cafe', title="Barry's back", shots=[(clip('06'), 0.0, None)],
         lines=[L('Barry', C7 / 'short7t/dub-v06-barry-0.wav',
                  "Another boat last night. Where are they all going to live? 'Cause it ain't round here. I can't afford round here.")]),
    dict(beat='cafe', title='The rent letter', shots=[(clip('07-t2'), 0.0, None)],
         lines=[L('Denise', C7 / 'short7t/dub-v07-denise-0.wav',
                  "It's not the boats, Barry, it's the landlord. Put mine up twice this year. And the council's put my rates up for the privilege.")]),
    dict(beat='cafe', title='The urn', shots=[(clip('08'), 0.0, None)],
         lines=[L('Barry', C7 / 'short7t/dub-v08-barry-0.wav', 'You sound like my daughter.'),
                L('Denise', C7 / 'short7t/dub-v09-denise-0.wav', "Your daughter's right. She still lives with you.")]),
    dict(beat='cafe', title='The Freddo jar at 10p', shots=[(clip('10'), 0.0, 2.6), (clip('10-t2'), 4.5, None)], price='10p',
         lines=[L('Barry', C7 / 'short7t/dub-v10-barry-0.wav', "Least something's still cheap.", 0.9, None)]),
    dict(beat='cafe', title='The bank through the window', shots=[(clip('11'), 0.0, None)],
         lines=[L('Narrator', N7 / 'short/ns11-both-right.wav', 'Both of them are right. Neither of them is looking at the bank.')]),
    # 3. The street
    dict(beat='street', title='The street', shots=[(clip('12'), 0.0, None)], min=4.0,
         lines=[L('Narrator', N7 / 'short2/np1-shout.wav', 'Give both sides something to shout about.', 0.40, None)]),
    dict(beat='street', title='Denise in the red crowd', shots=[(clip('13'), 0.0, None)],
         lines=[L('Denise (red crowd)', VO / 'denise-scum-a.wav', 'Get off our streets, you Nazi scum!', by='kai')]),
    dict(beat='street', title='Barry in the blue crowd', shots=[(clip('14'), 0.0, None)],
         lines=[L('Barry (blue crowd)', VO / 'barry-boats-a.wav', "Stop the boats! We're not Nazis, we're skint, you posh little wankers!", by='kai')]),
    dict(beat='street', title='Barry spots her', shots=[(clip('15'), 1.0, 3.0)], lines=[]),
    dict(beat='street', title='Denise nods back', shots=[(clip('16'), 0.5, None)],
         lines=[L('Narrator', N7 / 'short/ns19-first-line.wav', 'They agree on the first line; only the blame was bought and paid for.')]),
    dict(beat='street', title='The side door', shots=[(clip('17-t2'), 0.0, None)],
         lines=[L('Narrator', N7 / 'short2/ns1-side-door.wav', "Everyone's watching the front door. Nobody's watching the side one.")]),
    # 4. The vault
    dict(beat='vault', title='The vault opens on nothing', shots=[(clip('18'), 0.0, 7.0)], lines=[]),
    dict(beat='vault', title='The first bundle goes down / the shelves full', shots=[(clip('19-t2'), 0.0, 3.5), (clip('20'), 0.0, None)],
         lines=[L('Narrator', N7 / 'short6/nr6-print-pay.wav', 'Most people rob a bank to get money out. This lot print the money... then pay it in.')]),
    dict(beat='vault', title='Still wet', shots=[(clip('21'), 0.0, None)],
         lines=[L('Mr Black-and-White', M / 'story-r2/animatic/r1/voices/bw-still-wet.wav', 'Still wet.', by='kai'),
                L("The Guv'nor", VO / 'guv-back-a.wav', 'Put it at the back.', by='kai')]),
    dict(beat='vault', title='The paying-in slip', shots=[(clip('22'), 0.0, 4.5)], lines=[], noughts=True),
    dict(beat='vault', title='Out the front, past the policeman', shots=[(clip('23-t3'), 0.0, 6.0)], min=6.0,
         lines=[L('Policeman', M / 'story-r2/animatic/r1/voices/cop-evening.wav', 'Evening.', by='kai'),
                L("The Guv'nor", VO / 'guv-evening-a.wav', 'Evening.', by='kai')]),
    # 5. Later
    dict(beat='later', title='One successful bank robbery later', shots=[('CARD', 0.0, None)], min=3.0,
         lines=[L('Narrator', VO / 'n-later-a.wav', 'One successful bank robbery later.', by='kai')]),
    dict(beat='later', title="The estate agent's", shots=[(clip('25'), 0.0, None)],
         lines=[L('Narrator', N7 / 'short/ns23-just-early.wav', "The new money gets to him first. He buys before the prices catch up. He's not a thief. He's just early.")]),
    # 6. The ending
    dict(beat='end', title='Twenty p / through the window', shots=[(clip('26'), 0.0, 2.4), (clip('27'), 0.0, None)], price='20p',
         lines=[L('Barry', C7 / 'short7t/dub-v24-barry-0.wav', 'Twenty p? ... Bloody boats.'),
                L('Denise', C7 / 'short7t/dub-v25-denise-0.wav', 'Bloody landlord.')]),
    dict(beat='end', title='The policeman / the sink / badcode',
         shots=[(clip('23-t3'), 4.6, 3.6), (C7 / 'short7t/t-10-10-s-045-s01-sink.mov', 0.0, 2.6),
                (C7 / 'short7t/t-10-0-s-046-c10-081-08349.mov', 0.0, None)], min=11.0,
         lines=[L('Narrator', N7 / 'short/ns26-no-law.wav',
                  "Take a pound off someone and they call the police. Make every pound they've got worth less, and there's no law for that one, mate.")]),
]
BEATS = {'plan': '1. The plan', 'cafe': '2. The café', 'street': '3. The street', 'vault': '4. The vault', 'later': '5. Later',
         'end': '6. The ending'}

SFXD = M / 'story-7h/sfx'
# Sound effects: (block index, cue file, offset s from the block's start, gain dB, longest s or None). CC0 / synths: sfx/CREDITS.md
SFX = [(0, 'pull-cord.mp3', 0.0, -6, 1.2), (4, 'paper-slap.mp3', 0.0, -4, 1.5), (7, 'urn-pour.mp3', 0.4, -16, 5),
       (10, 'megaphone.wav', 0.1, -12, None), (11, 'megaphone.wav', 0.0, -16, None), (15, 'vault-door.mp3', 3.0, -4, None),
       (16, 'vault-clunk.wav', 0.0, -3, None), (16, 'torch-click.mp3', 0.7, -10, None), (16, 'torch-click.mp3', 1.0, -10, None),
       (17, 'zip.mp3', 0.0, -12, 1.2), (19, 'pen-write.mp3', 0.3, -8, 4.0), (20, 'footsteps.mp3', 0.0, -12, 5.5),
       (22, 'keys.mp3', 0.8, -6, None), (22, 'ding.mp3', 3.2, -12, 1.0), (22, 'ding.mp3', 3.8, -12, 1.0),
       (23, 'coin-saucer.mp3', 1.0, -10, 1.2)]
# Beds: (section, file, gain dB)
BEDS = [('cafe', 'cafe-room.mp3', 6), ('street', 'street-night.mp3', -4)]

SCORE = M / 'story-7h/music/br7h-score-dusty-lofi-sampler-v6-w20-b632fb11.wav'
# (old stand-in) Music: 7g's cues, stand-ins (beat id, file, gain dB).
MUSIC = {'plan': (C7 / 'short7d-fix/ms-02-plan-7e.wav', -17), 'cafe': (C7 / 'short7t/ms-01-cafe.wav', -17),
         'street': (C7 / 'short7d-fix/ms-03-march-7d.wav', -15), 'vault': (C7 / 'short7d-fix/ms-035-dnb-vault.wav', -14),
         'later': (C7 / 'short7d-fix/ms-04-bank-7d.wav', -17), 'end': (C7 / 'short7t/ms-05-ending.wav', -15)}


def seg(i, sh, length, extra_vf=''):
    src, a, _ = sh
    out = OUT / 'segs' / f'{i:03d}.mp4'
    base = f'scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},fps={FPS},format=yuv420p'
    if src == 'CARD':
        ff('-f', 'lavfi', '-i', f'color=black:s={W}x{H}:r={FPS}:d={length:.3f}', '-vf',
           f"drawtext=fontfile={SERIFB}:text='ONE SUCCESSFUL BANK ROBBERY LATER':fontcolor=white:fontsize=64:x=(w-tw)/2:y=(h-th)/2,format=yuv420p",
           '-c:v', 'libx264', '-crf', '18', '-an', out)
        return out, False
    have = dur(src) - a
    held = length > have + 0.02
    vf = base + (f',tpad=stop_mode=clone:stop_duration={length - have + 0.1:.3f}' if held else '') + extra_vf
    ff('-ss', a, '-i', src, '-t', f'{length:.3f}', '-vf', vf, '-c:v', 'libx264', '-crf', '18', '-an', out)
    return out, held


def main():
    for d in ('segs', 'stems'):
        (OUT / d).mkdir(parents=True, exist_ok=True)
    t = 0.0
    beats, video, events, flags, stems = [], [], [], [], {}
    beat_start = {}
    for bi, b in enumerate(BLOCKS):
        # time the block to its voices
        tl, lines = LEAD, []
        for li, ln in enumerate(b['lines']):
            x = load(ln['src'], ln['a'], ln['b'])
            rms = float(np.sqrt(np.mean(x[np.abs(x).max(1) > 0.02] ** 2))) if len(x) else 0
            if rms > 0:
                x = x * (10 ** (-20 / 20) / rms)  # every line to the same level (the 7h bar: loudness range 6 LU or less)
            lines.append((ln, x, tl))
            tl += len(x) / SR + GAP
        length = max(tl - GAP + TAIL if b['lines'] else 0, b.get('min', 0),
                     sum(s[2] for s in b['shots'] if s[2]) + (1.5 if b['shots'][-1][2] is None else 0))
        # picture
        rest = length - sum(s[2] for s in b['shots'] if s[2])
        st = t
        for si, sh in enumerate(b['shots']):
            ln_ = sh[2] if sh[2] is not None else max(rest, 0.8)
            vf = ''
            if b.get('price') and si == 0:
                vf = (f",drawtext=fontfile={BOLD}:text='{b['price']}':fontcolor=0x1a1a2e:fontsize=74:x=1012-tw/2:y=665-th/2")
            if b.get('noughts'):
                vf = (f",drawtext=fontfile={BOLD}:text='1':fontcolor=0x1a2a6c:fontsize=38:x=905:y=648:enable='gte(t,0.6)'"
                      + ''.join(f",drawtext=fontfile={BOLD}:text='0':fontcolor=0x1a2a6c:fontsize=38:x={930 + k * 24}:y=648:enable='gte(t,{0.9 + k * 0.2:.1f})'"
                                for k in range(18)))
            f, held = seg(len(video), sh, ln_, vf)
            video.append(dict(file=str(f), start=round(st, 3), dur=round(ln_, 3), beat=b['beat'], source=str(f) if sh[0] == 'CARD' else str(sh[0]),
                              looped=False, title=b['title']))
            if held:
                flags.append(f"{b['title']}: the clip runs out, its last frame is held for {ln_ - (dur(sh[0]) - sh[1]):.1f} s.")
            st += ln_
        bl = []
        for ln, x, off in lines:
            stem = ln['stem'] or (NAR if ln['who'] == 'Narrator' else DIA)
            stems.setdefault(stem, []).append((t + off, x, 0))
            events.append(dict(stem=stem, t=round(t + off, 3), dur=round(len(x) / SR, 3), what=f"{ln['who']}: {ln['text'][:40]}",
                               src=ln['src']))
            bl.append(dict(who=ln['who'], name=ln['who'], t=round(t + off, 3), dur=round(len(x) / SR, 3), text=ln['text'], by=ln['by']))
        beat_start.setdefault(b['beat'], t)
        beats.append(dict(id=str(bi + 1), title=b['title'], start=round(t, 3), dur=round(length, 3), act=BEATS[b['beat']],
                          see=b['title'], lines=bl))
        t += length
    total = t
    # music: the film's Suno score (score-7h-r1, dusty-lofi-sampler b632fb11), from t=0, dipped under every line,
    # silent from the vault door to the pat of the first bundle (draft 7: "silence; the drum stops").
    ends = {}
    for b in beats:
        k = next(k for k, v in BEATS.items() if v == b['act'])
        ends[k] = b['start'] + b['dur']
    x = load(SCORE)[: int(total * SR)].copy()
    g = np.full(len(x), 10 ** (-9 / 20), np.float32)
    duck = 10 ** (-19 / 20)
    for e in events:
        if e['stem'].startswith('vox'):
            g[int(max(0, e['t'] - 0.25) * SR): int((e['t'] + e['dur'] + 0.3) * SR)] = duck
    g[int(beats[16]['start'] * SR): int((beats[17]['start'] + 0.9) * SR)] = 0.0
    k = int(0.25 * SR)
    g = np.convolve(g, np.ones(k, np.float32) / k, mode='same')
    x *= g[:, None]
    fl = int(1.5 * SR); x[-fl:] *= np.linspace(1, 0, fl)[:, None]
    stems.setdefault('mus-score', []).append((0.0, x, 0))
    events.append(dict(stem='mus-score', t=0.0, dur=round(len(x) / SR, 3), what=SCORE.name + ' (Suno, score-7h-r1)', src=str(SCORE)))
    # effects and beds
    starts = [b['start'] for b in beats]
    for bi, f, off, db, mx in SFX:
        x = load(SFXD / f, 0, mx)
        if mx:
            fl = min(len(x), int(0.15 * SR))
            x = x.copy(); x[-fl:] *= np.linspace(1, 0, fl)[:, None]
        stems.setdefault('sfx-fx', []).append((starts[bi] + off, x, db))
        events.append(dict(stem='sfx-fx', t=round(starts[bi] + off, 3), dur=round(len(x) / SR, 3), what=f, src=str(SFXD / f)))
    for k, f, db in BEDS:
        s0 = beat_start[k]
        x = load(SFXD / f)[: int((ends[k] - s0) * SR)].copy()
        fl = int(0.8 * SR); x[:fl] *= np.linspace(0, 1, fl)[:, None]; x[-fl:] *= np.linspace(1, 0, fl)[:, None]
        stems.setdefault('sfx-beds', []).append((s0, x, db))
        events.append(dict(stem='sfx-beds', t=round(s0, 3), dur=round(len(x) / SR, 3), what=f, src=str(SFXD / f)))
    ns = video[-1]['start']
    x = load(SFXD / 'neon-buzz.mp3')[: int((total - ns) * SR)]
    stems.setdefault('sfx-beds', []).append((ns, x, -14))
    events.append(dict(stem='sfx-beds', t=round(ns, 3), dur=round(len(x) / SR, 3), what='neon-buzz.mp3', src=str(SFXD / 'neon-buzz.mp3')))
    # crowd under the street
    s = beat_start['street']
    for f, off, db in ((C7 / 'short7t/wide-roar.wav', 0.0, -12), (C7 / 'short7t/crowd-bed.wav', 2.4, -17)):
        x = load(f).copy()
        fi = int(0.5 * SR); x[:fi] *= np.linspace(0, 1, fi)[:, None]
        stems.setdefault('sfx-crowd', []).append((s + off, x, db))
        events.append(dict(stem='sfx-crowd', t=round(s + off, 3), dur=round(len(x) / SR, 3), what=f.name, src=str(f)))
    n = int(total * SR) + SR
    mix = np.zeros((n, 2), np.float32)
    audio = []
    for i, (name, items) in enumerate(sorted(stems.items(), key=lambda kv: ['vox', 'mus', 'sfx'].index(kv[0].split('-')[0]))):
        y = np.zeros((n, 2), np.float32)
        for at, x, db in items:
            a = int(at * SR)
            m = min(len(x), n - a)
            y[a:a + m] += x[:m] * 10 ** (db / 20)
        p = OUT / 'stems' / f'{name}.wav'
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', str(p)],
                       input=y.tobytes(), check=True)
        audio.append(dict(track=f'A{i + 1}', name=name))
        mix += y
    peak = np.abs(mix).max()
    if peak > 0.95:
        mix *= 0.95 / peak
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-',
                    '-af', 'loudnorm=I=-16:TP=-1.5:LRA=6', '-ar', str(SR), str(OUT / 'mix.wav')], input=mix.tobytes(), check=True)
    lst = OUT / 'segs.txt'
    lst.write_text(''.join(f"file '{v['file']}'\n" for v in video))
    ff('-f', 'concat', '-safe', '0', '-i', lst, '-i', OUT / 'mix.wav', '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-crf', '20',
       '-preset', 'medium', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', OUT / 'preview.mp4')
    flags += ["Music: the film's own Suno score (lo-fi, played straight), chosen by Claude from 12 takes: docs/stories/bank-robbery/songs/score-7h-r1/.",
              'Sound effects are Freesound CC0 previews and two ffmpeg synths (megaphone squawk, vault clunk): sfx/CREDITS.md. The estate agent prices do not roll yet (the dings play over the still window).',
              "The 10p / 20p on the jar card and the slip's noughts are drawn roughly in the edit; placement to check."]
    edl = dict(sequence='bank-robbery-7h-r3', title='Bank Robbery cut 7h, round 3', heading='The Bank Robbery: cut 7h (round 3)',
               intro="Cut 7g's story, words and voices with the helmet gang: draft 7, Omni 1.2 clips at 1080p.",
               fps=FPS, total=round(total, 3), beats=beats, video=video, audio=audio, events=events, flags=flags, round=3)
    (OUT / 'edl.json').write_text(json.dumps(edl, indent=1, ensure_ascii=False))
    sc = json.loads((SCENE / 'scene.json').read_text())
    sc['cut'] = dict(edl=str(OUT / 'edl.json'), preview=str(OUT / 'preview.mp4'), round=3)
    (SCENE / 'scene.json').write_text(json.dumps(sc, indent=2, ensure_ascii=False))
    print(f'{OUT}: {total:.1f} s, {len(video)} shots, {len(events)} sound events')


if __name__ == '__main__':
    main()
