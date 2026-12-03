#!/usr/bin/env python3
"""Bank Robbery restructure, draft 6 as an animatic (story-r2): voices, stills, rough sounds -> a cut for the timeline page.

    python3 scripts/bank-robbery/animatic-r2.py [--round N]

Reads docs/stories/bank-robbery/scenes/story-r2/script.json (the shot list; the words are draft 6's). Writes, under
<media>/animatic/r<N>/: voices/, sfx/, frames/, segs/, stems/, edl.json (the timeline format in scripts/scene/timeline.py)
and preview.mp4; then points scene.json "cut" at them. Picture is timed to the real voice lengths (lead 0.4 s, gap
0.35 s, tail 0.6 s, never shorter than the draft's shot length). Narrator takes come from restructure-r1/timing (brisk).
Cast lines are voiced once each and kept (delete a wav to re-voice it). Sounds are rough stand-ins made here (ffmpeg
synths and layered TTS shouts), not picked effects.
"""
import argparse
import concurrent.futures as cf
import json
import pathlib
import re
import subprocess

from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).resolve().parents[2]
SCENE = ROOT / 'docs/stories/bank-robbery/scenes/story-r2'
NOTES = json.loads((ROOT / 'scripts/bank-robbery/brs-voices.json').read_text())['voices']
MEDIA = pathlib.Path('/mnt/d/badcode-videos/bank-robbery-story')
STILLS = MEDIA / 'story-r2/moodboard'
NARR = MEDIA / 'story-r2/timing'
OLD_EDL = MEDIA / 'timeline/cut-short-7g/edl.json'
W, H, FPS = 1920, 1080, 25
LEAD, GAP, TAIL = 0.4, 0.35, 0.6
SANS = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
SANSB = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
SERIF = '/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf'


def ff(*a):
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', *map(str, a)], check=True)


def dur(f):
    return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(f)],
                                capture_output=True, text=True).stdout)


def speech_bounds(f):
    tot = dur(f)
    o = subprocess.run(['ffmpeg', '-i', str(f), '-af', 'silencedetect=n=-40dB:d=0.15', '-f', 'null', '-'],
                       capture_output=True, text=True).stderr
    st = [float(x) for x in re.findall(r'silence_start: ([\d.]+)', o)]
    en = [float(x) for x in re.findall(r'silence_end: ([\d.]+)', o)]
    a, b = 0.0, tot
    if en and st and st[0] < 0.05:
        a = en[0]
    if st and st[-1] > a + 0.1 and (len(en) < len(st) or en[-1] >= tot - 0.05):
        b = st[-1]
    return max(0, a - 0.04), min(tot, b + 0.08)


def tts(text, who, voices, out):
    v = voices[who]
    note = v.get('note_text') or NOTES[v['note']]['note']
    d = out.parent
    (d / f'{out.stem}.txt').write_text(text + '\n')
    (d / f'{out.stem}.note').write_text(note + '\n')
    subprocess.run(['python3', str(ROOT / 'scripts/aistudio-tts.py'), '--profile', str(d / f'{out.stem}.note'), '--note',
                    '--voice', v['voice'], '--model', 'gemini-3.1-flash-tts-preview', str(d / f'{out.stem}.txt'), str(out)],
                   check=True, capture_output=True)
    return out


def trimmed(src, out, fx=None):
    a, b = speech_bounds(src)
    af = 'aformat=sample_rates=48000:channel_layouts=stereo'
    if fx == 'megaphone':
        af = 'highpass=f=500,lowpass=f=3200,acrusher=bits=10:mix=0.25,volume=1.6,' + af
    ff('-ss', a, '-t', b - a, '-i', src, '-af', af, out)
    return out


def make_sfx(d, voices, crowd_wavs):
    """Rough stand-in sounds, 48 kHz stereo."""
    s = {}
    def syn(name, expr_args):
        o = d / f'{name}.wav'
        if not o.exists():
            ff(*expr_args, '-ar', 48000, '-ac', 2, o)
        s[name] = o
    syn('squawk', ['-f', 'lavfi', '-i', "aevalsrc='0.35*sin(2*PI*(1900+700*t/0.55)*t)*(0.6+0.4*sin(2*PI*31*t))':d=0.55",
                   '-af', 'acrusher=bits=6:mix=0.5,afade=t=out:st=0.4:d=0.15'])
    syn('whine', ['-f', 'lavfi', '-i', "aevalsrc='0.08*sin(2*PI*(2400+300*t)*t)':d=0.9", '-af', 'afade=t=in:d=0.3,afade=t=out:st=0.6:d=0.3,lowpass=f=4000'])
    syn('crack', ['-f', 'lavfi', '-i', 'anoisesrc=d=0.35:c=brown:a=0.9', '-af', 'afade=t=out:st=0.02:d=0.33,lowpass=f=1800,volume=2'])
    syn('slam', ['-f', 'lavfi', '-i', 'anoisesrc=d=0.8:c=brown:a=1', '-af', 'afade=t=out:st=0.03:d=0.75,lowpass=f=600,volume=3,aecho=0.8:0.6:60:0.4'])
    syn('clunk', ['-f', 'lavfi', '-i', 'anoisesrc=d=0.25:c=brown:a=0.8', '-af', 'afade=t=out:st=0.01:d=0.24,lowpass=f=900,volume=2'])
    syn('ding', ['-f', 'lavfi', '-i', "aevalsrc='0.3*sin(2*PI*1568*t)*exp(-4*t)+0.15*sin(2*PI*3136*t)*exp(-6*t)':d=1.0"])
    syn('coin', ['-f', 'lavfi', '-i', "aevalsrc='0.25*sin(2*PI*4200*t)*exp(-18*t)+0.2*sin(2*PI*5600*(t-0.09))*exp(-18*(t-0.09))*gte(t,0.09)':d=0.5"])
    # The chant: every crowd and megaphone voice shouting the one word, layered a few ms apart, with room.
    o = d / 'chant.wav'
    if not o.exists():
        ins, fl = [], []
        for k, w in enumerate(crowd_wavs):
            ins += ['-i', w]
            fl.append(f'[{k}]adelay={k * 37}|{k * 37},aformat=sample_rates=48000:channel_layouts=stereo[c{k}]')
        fl.append(''.join(f'[c{k}]' for k in range(len(crowd_wavs))) + f'amix=inputs={len(crowd_wavs)}:normalize=0,'
                  'aecho=0.8:0.7:90|140:0.35|0.25,volume=0.6[o]')
        ff(*ins, '-filter_complex', ';'.join(fl), '-map', '[o]', o)
    s['chant'] = o
    o = d / 'farscum.wav'
    if not o.exists():
        ff('-i', s['chant'], '-af', 'lowpass=f=900,volume=0.35,aecho=0.8:0.8:200:0.5', o)
    s['farscum'] = o
    return s


def g7_frames(names, d):
    """Stand-in frames from the old cut 7g, from the middle of each named clip."""
    e = json.loads(OLD_EDL.read_text())
    out = {}
    for n in names:
        o = d / f'{n}.jpg'
        v = next(v for v in e['video'] if n in pathlib.Path(v['file']).name)
        if not o.exists():
            ff('-ss', v.get('in', 0) + v['dur'] / 2, '-i', v['file'], '-frames:v', 1, '-q:v', 2, o)
        card(o, 'image', 'animatic stand-in: a frame from the old cut 7g', engine='ffmpeg', parent=v['file'])
        out[n] = o
    return out


def card(f, kind, why, **kw):
    """A recipe card for a file this script made (docs/provenance)."""
    if pathlib.Path(str(f) + '.prov.json').exists():
        return
    a = ['python3', str(ROOT / 'scripts/provenance/prov.py'), 'card', str(f), '--kind', kind, '--tool', 'scripts/bank-robbery/animatic-r2.py', '--why', why]
    for k, v in kw.items():
        if k == 'settings':
            for sk, sv in v.items():
                a += ['--setting', f'{sk}={sv}']
        else:
            a += [f'--{k}', str(v)]
    subprocess.run(a, check=True, capture_output=True)


def font(p, s):
    return ImageFont.truetype(p, s)


def frame_png(shot, src, out):
    """The base picture (cropped, cover-scaled) as one PNG, and the caption bar as another (so it doesn't zoom)."""
    pic = shot['pic']
    if pic in ('card', 'title', 'black'):
        im = Image.new('RGB', (W, H), 'black')
        dr = ImageDraw.Draw(im)
        if pic == 'title':
            f = font(SERIF, 72)
            dr.multiline_text((W / 2, H / 2), shot['card'], font=f, fill='white', anchor='mm', align='center')
        elif pic == 'card':
            f = font(SERIF, 46)
            dr.multiline_text((W / 2, H / 2), shot['card'], font=f, fill=(170, 170, 170), anchor='mm', align='center', spacing=18)
        im.save(out)
        return False
    im = Image.open(src).convert('RGB')
    if 'crop' in shot:
        x, y, w = shot['crop']
        cw = im.width * w
        ch = cw * H / W
        im = im.crop((int(im.width * x), int(im.height * y), int(im.width * x + cw), int(im.height * y + ch)))
    r = max(W / im.width, H / im.height)
    im = im.resize((round(im.width * r), round(im.height * r)), Image.LANCZOS)
    l, t = (im.width - W) // 2, (im.height - H) // 2
    im.crop((l, t, l + W, t + H)).save(out)
    return True


def caption_png(shot, out):
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    dr = ImageDraw.Draw(im)
    see = shot.get('see')
    if see:
        dr.rectangle((0, H - 70, W, H), fill=(0, 0, 0, 165))
        dr.text((28, H - 35), f"{shot['n']}   {see}", font=font(SANS, 27), fill=(235, 235, 235), anchor='lm')
    st = shot.get('status')
    if st and shot['pic'] not in ('title', 'black'):
        col = (255, 90, 80) if 'no still' in st else (255, 205, 60)
        f = font(SANSB, 26)
        tw = dr.textlength(st.upper(), font=f)
        dr.rectangle((20, 20, 44 + tw, 62), fill=(0, 0, 0, 190))
        dr.text((32, 41), st.upper(), font=f, fill=col, anchor='lm')
    im.save(out)


def segment(shot, base, cap, zoom, d, out):
    n = round(d * FPS)
    if zoom:
        v = (f"[0]scale={W * 2}:{H * 2},zoompan=z='1+0.05*on/{n}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'"
             f":d={n}:s={W}x{H}:fps={FPS}[b];[b][1]overlay=0:0,format=rgb24,scale=out_range=tv:out_color_matrix=bt709,format=yuv420p[v]")
    else:
        v = '[0][1]overlay=0:0,format=rgb24,scale=out_range=tv:out_color_matrix=bt709,format=yuv420p[v]'
    ff('-loop', 1, '-framerate', FPS, '-t', d, '-i', base, '-loop', 1, '-framerate', FPS, '-t', d, '-i', cap,
       '-filter_complex', v, '-map', '[v]', '-frames:v', n, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', 18, '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
       '-r', FPS, out)


def stem(events, total, out):
    if not events:
        ff('-f', 'lavfi', '-i', f'anullsrc=r=48000:cl=stereo', '-t', total, out)
        return
    ins, fl = ['-f', 'lavfi', '-t', str(total), '-i', 'anullsrc=r=48000:cl=stereo'], ['[0]anull[s0]']
    for k, e in enumerate(events, 1):
        ms = round(e['t'] * 1000)
        ins += ['-i', str(e['src'])]
        fl.append(f'[{k}]aformat=sample_rates=48000:channel_layouts=stereo,volume={e.get("gain", 1)},adelay={ms}|{ms}[s{k}]')
    fl.append(''.join(f'[s{k}]' for k in range(len(events) + 1)) + f'amix=inputs={len(events) + 1}:normalize=0:duration=first[o]')
    ff(*ins, '-filter_complex', ';'.join(fl), '-map', '[o]', '-t', total, out)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--round', type=int, default=1)
    a = ap.parse_args()
    sc = json.loads((SCENE / 'script.json').read_text())
    voices = sc['voices']
    out = MEDIA / f'story-r2/animatic/r{a.round}'
    for sub in ('voices', 'sfx', 'frames', 'segs', 'stems', 'g7'):
        (out / sub).mkdir(parents=True, exist_ok=True)
    vdir = MEDIA / 'story-r2/animatic/voices'   # shared by every round: a line is voiced once
    vdir.mkdir(parents=True, exist_ok=True)

    # 1. Voices: one take per cast line, plus the chant shouts.
    jobs = {}
    for s in sc['shots']:
        for i, l in enumerate(s.get('lines', [])):
            if l['who'] != 'N':
                key = re.sub(r'[^a-z0-9]+', '-', f"{l['who']}-{l['text']}".lower()).strip('-')
                l['_key'] = key
                jobs[key] = (l['text'], l['who'])
    crowd_keys = [k for k in NOTES if k.startswith('Crowd')][:4]
    with cf.ThreadPoolExecutor(6) as ex:
        futs = {}
        for key, (text, who) in jobs.items():
            f = vdir / f'{key}.wav'
            if not f.exists():
                futs[ex.submit(tts, text, who, voices, f)] = key
        for ck in crowd_keys:
            f = vdir / f"chant-{ck.lower().replace(' ', '-')}.wav"
            if not f.exists():
                cv = {'X': {'voice': NOTES[ck]['voice'], 'note': ck}}
                futs[ex.submit(tts, 'Scum! Scum! Scum!', 'X', cv, f)] = ck
        for fu in cf.as_completed(futs):
            fu.result()
    crowd = [vdir / f"chant-{ck.lower().replace(' ', '-')}.wav" for ck in crowd_keys]
    for w in (vdir / 'chant-red.wav', vdir / 'chant-blue.wav'):
        pass
    sfx = make_sfx(out / 'sfx', voices, crowd)
    for k, f in sfx.items():
        card(f, 'sfx', f'animatic rough sound: {k}', engine='ffmpeg')
    for f in vdir.glob('*.wav'):
        t = vdir / f'{f.stem}.txt'
        card(f, 'voice', 'animatic cast line', engine='aistudio', model='gemini-3.1-flash-tts-preview',
             **({'prompt-file': t} if t.exists() else {}))

    # 2. Trimmed takes.
    takes = {}
    for s in sc['shots']:
        for l in s.get('lines', []):
            if l['who'] == 'N':
                src, o = NARR / f"{l['take']}-brisk.wav", out / 'voices' / f"{l['take']}.wav"
                fx = None
            else:
                src, o = vdir / f"{l['_key']}.wav", out / 'voices' / f"{l['_key']}.wav"
                fx = voices[l['who']].get('fx')
            if not o.exists():
                trimmed(src, o, fx)
            card(o, 'voice', 'animatic take, silence trimmed' + (' and megaphone filter' if fx else ''), engine='ffmpeg', parent=src)
            l['_wav'] = o
            l['_dur'] = dur(o)

    # 3. Layout.
    t, ev_n, ev_c, ev_s, shots_out, beats = 0.0, [], [], [], [], {}
    for s in sc['shots']:
        cur, last_end = t + LEAD, t
        for i, l in enumerate(s.get('lines', [])):
            if 'at' in l:
                cur = max(cur, t + l['at'])
            l['_t'] = cur
            last_end = cur + l['_dur']
            (ev_n if l['who'] == 'N' else ev_c).append({'t': cur, 'dur': l['_dur'], 'src': l['_wav'],
                                                        'who': l['who'], 'text': l['text'], 'shot': s['n'],
                                                        'gain': 1.0})
            cur = last_end + l.get('gap', GAP)
        d = max(s['dur'], (last_end - t + TAIL) if s.get('lines') else 0)
        for cue, at in s.get('sfx', []):
            ct = t + (at if at >= 0 else d + at)
            g = {'chant': 0.9, 'squawk': 0.7, 'farscum': 1.0}.get(cue, 1.0)
            ev_s.append({'t': ct, 'dur': dur(sfx[cue]), 'src': sfx[cue], 'what': f"{cue} (shot {s['n']})", 'gain': g})
        s['_t'], s['_d'] = t, d
        shots_out.append(s)
        b = beats.setdefault(s['beat'], {'start': t, 'end': t + d})
        b['end'] = t + d
        t += d
    total = round(t, 3)

    # 4. Picture.
    g7 = g7_frames(sorted({s['pic'][3:] for s in sc['shots'] if s['pic'].startswith('g7:')}), out / 'g7')
    def seg_job(k, s):
        src = g7[s['pic'][3:]] if s['pic'].startswith('g7:') else STILLS / f"{s['pic']}.jpg"
        base, cap, seg = out / 'frames' / f'{k:02d}-{s["n"]}.png', out / 'frames' / f'{k:02d}-{s["n"]}-cap.png', out / 'segs' / f'{k:02d}-{s["n"]}.mp4'
        zoom = frame_png(s, src, base)
        if not zoom:
            card(base, 'image', 'animatic text card', engine='PIL', prompt=s.get('card') or 'black')
        caption_png(s, cap)
        segment(s, base, cap, zoom, s['_d'], seg)
        return seg, (src if zoom else base)
    with cf.ThreadPoolExecutor(4) as ex:
        segs = list(ex.map(lambda ks: seg_job(*ks), enumerate(shots_out)))
    lst = out / 'segs' / 'list.txt'
    lst.write_text(''.join(f"file '{p}'\n" for p, _ in segs))
    vid = out / 'picture.mp4'
    ff('-f', 'concat', '-safe', 0, '-i', lst, '-c', 'copy', vid)

    # 5. Sound: one stem per track, then the mix.
    stems = {'vox-narrator': ev_n, 'vox-cast': ev_c, 'sfx-rough': ev_s}
    for name, evs in stems.items():
        stem(evs, total, out / 'stems' / f'{name}.wav')
    ff(*sum((['-i', out / 'stems' / f'{n}.wav'] for n in stems), []), '-filter_complex',
       f'amix=inputs={len(stems)}:normalize=0,alimiter=limit=0.7,volume=-2.5dB[o]', '-map', '[o]', out / 'mix.wav')
    prev = out / 'preview.mp4'
    for f in list((out / 'stems').glob('*.wav')) + [out / 'mix.wav']:
        f2 = pathlib.Path(str(f) + '.prov.json')
        f2.unlink(missing_ok=True)
        card(f, 'cut', 'animatic stem or mix', engine='ffmpeg')
    ff('-i', vid, '-i', out / 'mix.wav', '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k',
       '-shortest', '-movflags', '+faststart', prev)

    # 6. The edl (timeline format).
    names = {k: v['name'] for k, v in voices.items()}
    beats_out = []
    for b in sc['beats']:
        bb = beats[b['id']]
        lines = []
        for i, e in enumerate(ev_n + ev_c):
            pass
        bl = sorted([e for e in ev_n + ev_c if bb['start'] - 1e-6 <= e['t'] < bb['end']], key=lambda e: e['t'])
        for i, e in enumerate(bl):
            lines.append({'i': i, 'who': e['who'].lower(), 'name': names[e['who']], 't': round(e['t'], 3),
                          'dur': round(e['dur'], 3), 'text': e['text'],
                          'by': 'kai' if e['text'].startswith('One successful bank robbery later') else 'claude'})
        beats_out.append({'id': b['id'], 'title': b['title'], 'start': round(bb['start'], 3),
                          'dur': round(bb['end'] - bb['start'], 3), 'see': b['see'], 'lines': lines})
    video = [{'file': str(p), 'source': str(src), 'start': round(s['_t'], 3), 'dur': round(s['_d'], 3), 'beat': s['beat'],
              'looped': False} for (p, src), s in zip(segs, shots_out)]
    events = []
    for sname, evs in stems.items():
        for e in evs:
            events.append({'stem': sname, 't': round(e['t'], 3), 'dur': round(e['dur'], 3),
                           'what': e.get('what') or f"shot {e['shot']}: {names[e['who']]}: {e['text']}", 'src': str(e['src'])})
    placeholders = [v['name'] for v in voices.values() if v.get('placeholder')]
    edl = {'sequence': f'bank-robbery-restructure-animatic-r{a.round}', 'title': 'Bank Robbery restructure: animatic',
           'heading': f'Draft 6 as an animatic, round {a.round}',
           'intro': ('Stills under the real voices, timed to the narrator. Yellow tags are stand-ins from the old cut 7g; '
                     'red tags are shots with no still yet. Ending 1 runs first, then a card, then ending 2. '
                     'Sounds are rough stand-ins.'),
           'fps': FPS, 'total': total, 'beats': beats_out, 'video': video,
           'audio': [{'track': f'A{k}', 'name': n} for k, n in enumerate(stems, 1)], 'events': events,
           'flags': [f"Placeholder voices, not cast yet: {', '.join(placeholders)}.",
                     'Barry, Denise, Mr Red and Mr Blue use the short\'s voices and notes (brs-voices.json).',
                     'The chant, the squawks, the door, the dings and the coin are rough sounds made with ffmpeg and layered TTS shouts.',
                     'Café, smoke and estate-agent card shots are frames from cut 7g; papers show the old headlines.',
                     'Shot 31B uses the dusk side-door still; the script wants it in morning light.',
                     'Not in yet: music, the drum under the street and vault, the badcode neon at the end.']}
    (out / 'edl.json').write_text(json.dumps(edl, indent=1))
    scj = json.loads((SCENE / 'scene.json').read_text())
    scj['cut'] = {'edl': str(out / 'edl.json'), 'preview': str(prev),
                  'script': f'python3 scripts/bank-robbery/animatic-r2.py --round {a.round}'}
    (SCENE / 'scene.json').write_text(json.dumps(scj, indent=2, ensure_ascii=False) + '\n')
    print(json.dumps({'total': total, 'shots': len(shots_out), 'preview': str(prev), 'edl': str(out / 'edl.json'),
                      'cast_lines': len(jobs)}))


if __name__ == '__main__':
    main()
