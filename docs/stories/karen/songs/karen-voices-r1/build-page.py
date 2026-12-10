"""picks.json and mp3s for Karen voices round 1.
    python3 docs/stories/karen/songs/karen-voices-r1/build-page.py <media dir>
    python3 scripts/scene/build-picks.py docs/stories/karen/songs/karen-voices-r1/picks.json <media>/page/index.html"""
import json, subprocess, sys, pathlib
M = sys.argv[1]; R = pathlib.Path(__file__).parent; pathlib.Path(f'{M}/page/a').mkdir(parents=True, exist_ok=True)
final = json.load(open(f'{M}/final.json')); designs = {d['name']: d for d in json.load(open(R / 'designs.json'))}
lib = {x['id']: x for x in json.load(open(R / 'prebuilt-picks.json'))}
PICK = 'des-queens-alto-50s'
US = {'queens-alto-50s','longisland-40s','newjersey-60s','ohio-40s','orangecounty-50s','georgia-50s','minnesota-40s','texas-50s','winemum-40s','committee-50s'}
NICE = {'queens-alto-50s':'Queens, New York, 50s: the song\'s Karen','longisland-40s':'Long Island, 40s','newjersey-60s':'New Jersey, 60s, raspy',
 'ohio-40s':'suburban Ohio, 40s','orangecounty-50s':'Orange County, 50s','georgia-50s':'Georgia, 50s, Southern drawl','minnesota-40s':'Minnesota, 40s',
 'texas-50s':'Texas, 50s','winemum-40s':'Chicago suburbs wine mum, 40s','committee-50s':'Virginia committee chair, 50s','guildford-50s':'Guildford, Surrey, 50s',
 'kensington-40s':'Kensington, 40s, cut-glass','cheshire-60s':'Alderley Edge, Cheshire, 60s','brentwood-30s':'Brentwood, Essex, late 30s',
 'stalbans-50s':'St Albans, 50s','harrogate-60s':'Harrogate, 60s','solihull-50s':'Solihull, 50s','morningside-50s':'Morningside, Edinburgh, 50s',
 'foxrock-40s':'Foxrock, south Dublin, 40s','northshore-50s':'Sydney North Shore, 50s'}
def mp3(src, name):
    subprocess.run(['ffmpeg','-nostdin','-loglevel','error','-y','-i',src,'-b:a','128k',f'{M}/page/a/{name}.mp3'], check=True); return f'a/{name}.mp3'
def opt(n):
    f = final[n]
    if n.startswith('des-'): label = NICE[n[4:]] + ' · designed'
    else:
        x = lib[n[4:]]; label = f"{x['accent'].replace(' English','')}, {x['age']} · library {n[4:]}"
    warn = []
    if f['score'] <= 4: warn.append('listener: cartoonish, flat or sad')
    if f['pass'] > 1: warn.append(f"pass {f['pass']}: \"{f['style']}\"")
    return {'id': n, 'src': mp3(f"{M}/single/{f['file']}", n), 'label': ('★ my pick · ' if n == PICK else '') + f"{label} · {f['score']}/10", 'warn': ' · '.join(warn)}
by = lambda ns: [opt(n) for n in sorted(ns, key=lambda n: -final[n]['score'])]
names = list(final)
top = [n for n in names if final[n]['score'] >= 8]
rest = [n for n in names if n not in top]
isus = lambda n: (n[4:] in US) if n.startswith('des-') else lib[n[4:]]['region_code' if 'region_code' in lib[n[4:]] else 'accent'] in ('US',) or lib[n[4:]]['accent'] in ('East Coast','Midwest','Inland Southern','Gulf Coast','West Coast','Northwest','General American','Toronto English')
G = '/mnt/c/Users/kai/projects/badcode/voices/karen/genny/'
spec = {'title': 'Karen voices', 'eyebrow': 'Karen track · voice round 1 · Gemini 3.8', 'heading': 'Find the Karen',
 'intro': ('43 women read one line from the track: "I worked there for thirty years. I can\'t believe all they gave me was a fucking '
           'Waitrose voucher. Can I please speak to your manager?" 20 are voices designed from a description (American and British Karen '
           'types), 23 are from Google\'s library. Every take was transcribed to check the words; the weakest designed voices were '
           're-directed up to three times. Scores are an AI listener\'s, a guide only. ★ is my pick; pick per row and leave notes.'),
 'sections': [
  {'h': 'The 2025 originals', 'lede': 'Made on Genny (LOVO), now shut down.', 'groups': [
    {'slot': 'original', 'title': 'Genny, July 2025', 'line': 'two lines from the Ableton set', 'kind': 'audio',
     'opts': [{'id': 'genny-waitrose', 'src': mp3(G + 'waitrose-voucher.wav', 'orig-waitrose'), 'label': 'the Waitrose voucher'},
              {'id': 'genny-manager', 'src': mp3(G + 'speak-to-manager1.wav', 'orig-manager'), 'label': 'speak to your manager'}]}]},
  {'h': 'The top twelve', 'lede': 'Everything the listener scored 8 or 9.', 'groups': [
    {'slot': 'top', 'title': 'Best scored', 'line': 'Pick the Karen', 'kind': 'audio', 'opts': by(top)}]},
  {'h': 'Everyone else', 'lede': 'Best first in each row.', 'groups': [
    {'slot': 'designed-us', 'title': 'Designed: American', 'line': '', 'kind': 'audio', 'opts': by([n for n in rest if n.startswith('des-') and isus(n)])},
    {'slot': 'designed-uk', 'title': 'Designed: British, Irish, Australian', 'line': '', 'kind': 'audio', 'opts': by([n for n in rest if n.startswith('des-') and not isus(n)])},
    {'slot': 'library-us', 'title': 'Library: American and Canadian', 'line': '', 'kind': 'audio', 'opts': by([n for n in rest if n.startswith('lib-') and isus(n)])},
    {'slot': 'library-uk', 'title': 'Library: British, Irish, Australian', 'line': '', 'kind': 'audio', 'opts': by([n for n in rest if n.startswith('lib-') and not isus(n)])}]}]}
(R / 'picks.json').write_text(json.dumps(spec, indent=1, ensure_ascii=False))
print({g['slot']: len(g['opts']) for s in spec['sections'] for g in s['groups']})
