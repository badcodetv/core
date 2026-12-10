"""picks.json for the muppets voice round, and the page's mp3s.
    python3 docs/stories/karen/songs/muppets-voices-r1/build-page.py <media dir>
then: python3 scripts/scene/build-picks.py <round>/picks.json <media>/page/index.html"""
import json, subprocess, sys, pathlib
M = sys.argv[1]; R = pathlib.Path(__file__).parent
qa = json.load(open(f'{M}/qa.json')); des = json.load(open(R / 'designed-voices.json'))
lib = {x['id']: x for x in json.load(open(R / 'prebuilt-picks.json'))}
idx = {l.split()[1].rstrip(':'): int(l.split()[0][1:]) for l in open(f'{M}/all-singles-index.txt')}
# listening scores, 10 Dec 2026 (docs/listening/log/2026-12-10-100058-all-singles.md); a model's ear, not ours
score = dict(zip(range(1, 29), [8,6,8,7,9,5,5,8,3,6,7,7,6,9,9,8,7,8,7,9,7,8,8,9,7,8,8,7]))
def mp3(src, name):
    subprocess.run(['ffmpeg','-nostdin','-loglevel','error','-y','-i',src,'-b:a','128k',f'{M}/page/a/{name}.mp3'], check=True); return f'a/{name}.mp3'
DESC = {'estuary-20s':'Essex man, late 20s','southlondon-30s':'south London man, 30s','brummie-50s':'Brummie man, 50s',
        'barnsley-60s':'Barnsley man, 60s','homecounties-40s':'Home Counties man, 40s','essex-40s':'Essex woman, 40s',
        'scouse-20s':'Scouse woman, 20s','valleys-50s':'Welsh valleys woman, 50s','belfast-30s':'Belfast woman, 30s',
        'statenisland-50s':'Staten Island (New York) woman, 50s'}
PICK = 'des-estuary-20s'
def opt(name):
    q = qa[name]; n = idx[name]; s = score[n]
    if name.startswith('des-'): label = DESC[name[4:]]
    else:
        x = lib[name[4:]]; label = f"{x['accent'].replace(' English','')} {x['gender']}, {x['age']} ({name[4:]})"
    warn = []
    if q['wrong_words']: warn.append(f"heard as: \"{q['heard'].split(' that')[0]}…\"" if q['heard'].lower().split()[0] != 'it' else f"heard as: …{q['heard'][-40:]}")
    if s <= 5: warn.append('listener: over-acted or robotic')
    return {'id': name, 'src': mp3(f"{M}/single/{q['best']}", name), 'label': ('★ my pick · ' if name == PICK else '') + f"{label} · {s}/10", 'warn': ' · '.join(warn)}
stacks = [('lead-and-crowd','One Essex man, a crowd joins on "the muppets at the job centre" · 8.5/10',''),
          ('two-hander','A Barnsley man, then an Essex woman answers · 9/10',''),
          ('relay','A different person each phrase, all together at the end · 8/10','a small level jump at the first hand-off'),
          ('vox-pop','Five people one after another, like a news vox pop · 7/10 (checked in pass 1)',''),
          ('crowd-10','Ten people at once, one lead on top · 6/10','some phasing behind the lead'),
          ('crowd-6','Six people at once · 4/10','phasing smears the middle words')]
spec = {'title': 'Muppets at the job centre: voices', 'eyebrow': 'Karen track · voice round 1 · Gemini 3.8',
  'heading': 'Who says the muppets line?',
  'intro': ('The 2025 sample was made on Genny (LOVO), now shut down. Here is the same line on Google\'s Gemini 3.8 voices: '
            '6 versions with several people, 10 voices designed from a description, and 18 from Google\'s library. '
            'Every take was transcribed and re-rendered up to three times to get the words right; scores are an AI listener\'s, '
            'a guide only. ★ is my pick: pick your own on any row and leave a note.'),
  'sections': [
   {'h': 'The original', 'lede': 'The Genny take from the Ableton set, for comparison.', 'groups': [
     {'slot': 'original', 'title': 'Genny, July 2025', 'line': 'London/Estuary man, late 20s, bitter', 'kind': 'audio',
      'opts': [{'id': 'genny', 'src': mp3('/mnt/c/Users/kai/projects/badcode/projects/Karen_Will_Lead_The_Revolution Project/Samples/Imported/muppets-job-center.wav', 'original'), 'label': 'the original'}]}]},
   {'h': 'Several voices', 'lede': 'Built from the best single takes below.', 'groups': [
     {'slot': 'stack', 'title': 'Pick a multi-voice version', 'line': 'Best first, by the listener\'s score', 'kind': 'audio',
      'opts': [{'id': n, 'src': mp3(f'{M}/stack/{n}.wav', 'stack-' + n), 'label': ('★ my pick · ' if n == 'lead-and-crowd' else '') + l, 'warn': w} for n, l, w in stacks]}]},
   {'h': 'One voice', 'lede': 'Style on every take: "bitter, sarcastic, fed up".', 'groups': [
     {'slot': 'designed', 'title': 'Designed voices', 'line': 'Made from a one-sentence description', 'kind': 'audio',
      'opts': [opt('des-' + k) for k in des]},
     {'slot': 'library-men', 'title': 'Google library: men', 'line': 'Ready-made voices', 'kind': 'audio',
      'opts': [opt('lib-' + k) for k, x in lib.items() if x['gender'] == 'male']},
     {'slot': 'library-women', 'title': 'Google library: women', 'line': 'Ready-made voices', 'kind': 'audio',
      'opts': [opt('lib-' + k) for k, x in lib.items() if x['gender'] == 'female']}]}]}
(R / 'picks.json').write_text(json.dumps(spec, indent=1, ensure_ascii=False)); print('ok')
