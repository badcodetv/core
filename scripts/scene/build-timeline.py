#!/usr/bin/env python3
"""Build a scene's timeline page (new-scene stage 4) from its rough cut.

    python3 scripts/scene/build-timeline.py docs/stories/<story>/scenes/<scene> <out-dir>

Reads scene.json's "cut": {"edl": ..., "preview": ...} (defaults <media>/cut/edl.json and
<media>/cut/preview.mp4). The edl is in the timeline format documented in timeline.py.
Merges <scene-dir>/cut-notes.json (round, plan, replies) when present, and the newest copy of the page's
notes in <scene-dir>/feedback/timeline*/notes/ (everyone's, signed), so a page rebuilt from the repo alone, on
any machine and at any link, shows the notes Claude answered. Notes typed since that copy live only online.
Prints the files to publish alongside out-dir/index.html.
With --local (third argument) it builds for scripts/scene/timeline-serve.py instead: the page and thumbnails only,
no proxy or hq pieces (the local server plays the full preview), nothing to publish. --cut=<folder> builds an
earlier cut of the scene from that folder's edl.json and preview.mp4 (without the current round's replies and plan).
"""
import json
import pathlib
import sys
import os as _os, sys as _sys  # cut files written on another machine open on this one (scripts/drive/localmap.py)
_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'drive'))
from localmap import localize  # noqa: E402

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from scene import Scene  # noqa: E402
import timeline  # noqa: E402

sc = Scene(sys.argv[1])
cut = sc.cfg.get('cut', {})
OLD = next((pathlib.Path(x.split('=', 1)[1]) for x in sys.argv[3:] if x.startswith('--cut=')), None)
if OLD:  # an earlier cut of this scene (a folder with its own edl.json and preview.mp4): no current replies or plan
    cut = {'edl': str(OLD / 'edl.json'), 'preview': str(OLD / 'preview.mp4')}
edl = pathlib.Path(cut.get('edl', sc.media / 'cut' / 'edl.json'))
preview = pathlib.Path(cut.get('preview', sc.media / 'cut' / 'preview.mp4'))
data = localize(json.loads(edl.read_text()))
if not preview.exists():  # previews never travel through Drive (scripts/drive/exclude.txt): each machine makes its own
    sys.exit(f"no preview on this machine: {preview}\n"
             f"Previews aren't synced; make it here from the edl and clips with this scene's rebuild command "
             f"(the newest 'rebuild' in {sc.dir / 'trail.json'}, or scene.json cut.script), then run this again.")
data.setdefault('title', sc.cfg.get('title', sc.slug) + ' Timeline')
data.setdefault('heading', sc.cfg.get('title', sc.slug))
heard = sc.dir / 'lines.json'  # words heard off the voice track (scripts/scene/hear-lines.py), for beats with no lines
heard_for = json.loads(heard.read_text()).get('cut') if heard.exists() else None  # the cut folder the words are timed to, when it says
if heard.exists() and heard_for in (None, edl.parent.name) and not any(b.get('lines') for b in data['beats']):  # only a cut with no words of its own (not a re-cut with silent beats)
    empty = [b for b in data['beats'] if not b.get('lines')]
    for ln in json.loads(heard.read_text())['lines']:
        b = next((b for b in empty if b['start'] <= ln['t'] < b['start'] + b['dur']), None)
        if b is not None:
            b.setdefault('lines', []).append({**{k: ln[k] for k in ('t', 'dur', 'who', 'name', 'text')}, 'i': len(b.get('lines', []))})
    if any(b.get('lines') for b in empty):
        data.setdefault('flags', []).append(json.loads(heard.read_text()).get('note') or 'The words are heard off the render by speech-to-text (lines.json), not a script, and timed to the video you watch: '
                                            'a few were checked against the old written narration; check names and odd words by ear.')
notes = sc.dir / 'cut-notes.json'  # Claude's read of the notes so far (round, plan, replies), shown on the page
if notes.exists() and not OLD:
    n = json.loads(notes.read_text())
    data.update({k: n[k] for k in ('round', 'plan', 'replies') if k in n})
def newest_notes(scene_dir, own=None):
    """The most recent dump of the timeline page's notes: {from, notes:[{key, by, note, at, ...}]}, or None.
    `own` is this cut's folder name: its own local notes are skipped, since the local page shows them live (2026-11-27:
    one test note typed on the local page hid all 42 notes Kai had left on the artifact for the same cut)."""
    best = None
    for d in [*scene_dir.glob('feedback/timeline*/notes'), *scene_dir.glob('feedback/timeline-local/*/notes')]:
        if own and d.parent == scene_dir / 'feedback' / 'timeline-local' / own:
            continue
        notes = [json.loads(f.read_text()) for f in sorted(d.glob('*.json'))]
        notes = [n for n in notes if isinstance(n, dict) and n.get('key') and (n.get('note') or '').strip()]
        last = max((n.get('at') or 0 for n in notes), default=0)
        if notes and (best is None or last > best[0]):
            best = (last, {'from': str(d.parent.relative_to(scene_dir)), 'notes': notes})
    return best and best[1]


record = None if OLD else newest_notes(sc.dir, edl.parent.name)
if notes.exists() and json.loads(notes.read_text()).get('hide_record'):
    record = None  # a re-cut moved every moment: notes pinned to the old cut's frames would land in the wrong places  # an old cut shows its own local notes only (live, from the server)
if record:
    data['record'] = record
def history(scene_dir, own, cut_parent, old):
    """Every earlier round's notes, oldest first, each note with Claude's answer to it, for the page's "Earlier rounds"
    box (Kai, 2026-12-02: "we're on round three, but I can't see any of the previous feedback"). Each notes folder is
    one round; its answers are in whichever cut-notes*.json answers most of its keys. Nothing here is editable."""
    answers = []
    for f in sorted(scene_dir.glob('cut-notes*.json')):
        try:
            n = json.loads(f.read_text())
        except ValueError:
            continue
        answers.append((f.name, n.get('round'), n.get('replies') or {}))
    rounds = []
    for d in [*scene_dir.glob('feedback/timeline*/notes'), *scene_dir.glob('feedback/timeline-local/*/notes')]:
        if d.parent == scene_dir / 'feedback' / 'timeline-local':
            continue
        if own and d.parent == scene_dir / 'feedback' / 'timeline-local' / own:
            continue  # this cut's own notes are live on the page
        notes = [json.loads(f.read_text()) for f in sorted(d.glob('*.json'))]
        notes = [n for n in notes if isinstance(n, dict) and n.get('key') and (n.get('note') or '').strip()]
        if not notes:
            continue
        keys = {n['key'] for n in notes}
        best = max(answers, key=lambda a: len(keys & set(a[2])), default=None)
        rep = best[2] if best and keys & set(best[2]) else {}
        local = d.parent.parent.name == 'timeline-local'
        cutname = d.parent.name if local else None
        link = (('../' if old else '') + cutname + '/') if cutname and (cut_parent / cutname / 'edl.json').exists() else None
        frame = lambda k: int(k[2:]) if k.startswith('at') and k[2:].isdigit() else 10**9
        notes.sort(key=lambda n: (frame(n['key']), n['key']))
        rounds.append({'from': str(d.parent.relative_to(scene_dir)), 'cut': cutname, 'link': link,
                       'answered_in': best[0] if rep else None, 'round': best[1] if rep else None,
                       'last': max(n.get('at') or 0 for n in notes),
                       'notes': [{'key': n['key'], 'tc': n.get('tc'), 'by': n.get('by'), 'note': n['note'],
                                  'reply': rep.get(n['key'])} for n in notes]})
    rounds.sort(key=lambda r: r['last'])
    return rounds


hist = history(sc.dir, edl.parent.name, edl.parent.parent, bool(OLD))
if hist:
    data['history'] = hist
people = sc.dir.parents[2] / 'people.json'  # optional {"<user id>": "Kai"}: names for notes on a signed-out page
if people.exists():
    data['people'] = json.loads(people.read_text())
print(json.dumps(timeline.build(data, preview, sys.argv[2], local='--local' in sys.argv[3:])))
