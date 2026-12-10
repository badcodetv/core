#!/usr/bin/env python3
"""A voice casting round on Gemini 3.8: one line on many voices, every take transcribed, wrong takes re-rendered.

    ~/.venvs/whisper/bin/python scripts/voice-round.py <round dir> <media dir> [--style "..."] [--jobs 6]

<round dir> holds:
  line.txt                the words, exactly as they should be heard
  designed-voices.json    {name: {id, desc}} from scripts/aistudio-voice-design.py   (optional)
  designs.json            [{name, desc, style}]: a per-voice style for designed voices (optional)
  prebuilt-picks.json     [{id, accent, gender, age, desc}]: Google library voices      (optional)
Writes <media>/single/{des,lib}-<name>[.takeN].wav and <media>/qa.json:
  {name: {best, wrong_words, heard, tries, style, voice}}.
A take is right when its transcript matches line.txt, counting "gonna" as "going to" and centre/center as one word.
A wrong take is re-rendered up to twice more and the take with the fewest wrong words kept (docs/rules/voices.md).
Made 2026-12-10 for the Karen voice rounds (docs/stories/karen/songs/); method from muppets-voices-r1.
"""
import argparse, concurrent.futures as cf, difflib, json, os, pathlib, re, subprocess, sys

REPO = pathlib.Path(__file__).resolve().parents[1]
MODEL = 'gemini-3.8-flash-tts'


def norm(s):
    s = s.lower().replace('a.i.', 'ai').replace('center', 'centre').replace('gonna', 'going to').replace('-', ' ')
    s = re.sub(r'\b(\d+)\b', lambda m: {'30': 'thirty'}.get(m.group(1), m.group(1)), s)
    return re.sub(r"[^a-z' ]", '', s).replace("'", '').split()


def wrong(want, heard):
    sm = difflib.SequenceMatcher(None, want, heard)
    return sum(max(i2 - i1, j2 - j1) for op, i1, i2, j1, j2 in sm.get_opcodes() if op != 'equal')


def render(line, out, voice, style):
    cmd = ['python3', str(REPO / 'scripts/aistudio-tts.py'), line, out, '--plain', '--voice', voice, '--model', MODEL]
    if style:
        cmd += ['--style', style]
    r = subprocess.run(cmd, capture_output=True, text=True)
    return os.path.exists(out), r.stderr[-300:]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('round'); ap.add_argument('media')
    ap.add_argument('--style', default='', help='style for library voices (designed voices use designs.json)')
    ap.add_argument('--jobs', type=int, default=6)
    a = ap.parse_args()
    R, M = pathlib.Path(a.round), pathlib.Path(a.media); (M / 'single').mkdir(parents=True, exist_ok=True)
    line = str(R / 'line.txt'); want = norm((R / 'line.txt').read_text())
    voices = {}  # name -> (voice id, style)
    des = json.loads((R / 'designed-voices.json').read_text()) if (R / 'designed-voices.json').exists() else {}
    styles = {d['name']: d.get('style', '') for d in json.loads((R / 'designs.json').read_text())} if (R / 'designs.json').exists() else {}
    for k, v in des.items():
        voices[f'des-{k}'] = (v['id'], styles.get(k, a.style))
    if (R / 'prebuilt-picks.json').exists():
        for x in json.loads((R / 'prebuilt-picks.json').read_text()):
            voices[f"lib-{x['id']}"] = (x['id'], a.style)

    from faster_whisper import WhisperModel
    wm = WhisperModel('small', device='cpu', compute_type='int8')
    def hear(f):
        t = ' '.join(s.text.strip() for s in wm.transcribe(f)[0]); return wrong(want, norm(t)), t

    qa = json.loads((M / 'qa.json').read_text()) if (M / 'qa.json').exists() else {}
    todo = [n for n in voices if n not in qa]
    def first(n):
        out = str(M / 'single' / f'{n}.wav')
        return n, (os.path.exists(out) or render(line, out, *voices[n])[0])
    with cf.ThreadPoolExecutor(a.jobs) as ex:
        made = dict(ex.map(first, todo))
    for n in todo:
        if not made[n]:
            print(f'FAILED  {n}', flush=True); continue
        f = str(M / 'single' / f'{n}.wav'); bad, t = hear(f); best = (bad, f, t); tries = 1
        while best[0] and tries < 3:
            tries += 1; alt = str(M / 'single' / f'{n}.take{tries}.wav')
            if render(line, alt, *voices[n])[0]:
                b, t2 = hear(alt)
                if b < best[0]:
                    best = (b, alt, t2)
        qa[n] = {'best': os.path.basename(best[1]), 'wrong_words': best[0], 'heard': best[2], 'tries': tries,
                 'voice': voices[n][0], 'style': voices[n][1]}
        (M / 'qa.json').write_text(json.dumps(qa, indent=1))
        print(f"{best[0]} wrong  tries={tries}  {n}" + (f"  | {best[2]}" if best[0] else ''), flush=True)


if __name__ == '__main__':
    main()
