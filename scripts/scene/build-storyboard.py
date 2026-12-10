#!/usr/bin/env python3
"""Build a scene's storyboard page: frames in story order, each with its still(s) and the ways to
animate it. Picks (still + animation option per frame) and notes are shared through the artifact db
(collections `picks`, `notes`). Publish with capabilities {db:{}, user:{}}.

    python3 scripts/scene/build-storyboard.py <scene-dir> <out.html>

Reads scene.json (title, heading, storyboard_intro, looks), storyboard.json and
animation-options.json. A frame's `anim` names the options entry it uses (default: its own n).

The page has a list (picks, options, notes) and a Present view: one frame per screen with its line, how it moves and
a note box, arrow keys to move (Kai, 2026-12-01: "upgrade the storyboard ... always use that"). Frame fields for it, all
optional: `line` (what is heard), `status` ("new" shot | "have" it | "edit": made in the edit), `move` (one line on how
it moves, shown until animation options exist) and `flag` (a known fault left in, never hidden). `stills` is one or
more takes to choose between, never several shots: one frame is one shot. Stage 2 can publish with no options at all.
"""
import html
import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from scene import Scene, data_uri  # noqa: E402

HERE = pathlib.Path(__file__).parent


def main(scene_dir, out):
    sc = Scene(scene_dir)
    sb = sc.load('storyboard.json')
    anim = sc.load('animation-options.json', {})
    by_n = {str(f['n']): f for f in anim.get('frames', [])}
    # `lanes` must be a list; a plain sentence blanked the whole page (2026-12-04, Bank Robbery 7h).
    for fr in by_n.values():
        for o in fr.get('options', []):
            if isinstance(o.get('lanes'), str):
                o['lanes'] = [x.strip() for x in o['lanes'].split('. ') if x.strip()]
    images = {}
    width = 1400 if sum(len(f['stills']) for f in sb['frames']) <= 40 else 1100  # the Present view fills the screen
    for f in sb['frames']:
        f['anim'] = by_n.get(str(f.get('anim', f['n'])), {})
        for sid in f['stills']:
            p = sc.still(sid)
            if p:
                images[sid] = data_uri(p, width)
            else:
                print('missing still:', sid, file=sys.stderr)
    payload = {'acts': sb['acts'], 'frames': sb['frames'], 'notes': anim.get('sequence_notes', []),
               'img': images, 'looks': sc.cfg.get('looks', {}),
               'model': (sc.cfg.get('video') or {}).get('model', '')}
    page = (HERE / 'storyboard-template.html').read_text()
    page = (page.replace('/*DATA*/null', json.dumps(payload, ensure_ascii=False).replace('</', '<\\/'))
            .replace('<!--TITLE-->', html.escape(sc.cfg['title'] + ' storyboard'))
            .replace('<!--HEADING-->', sc.cfg.get('heading', html.escape(sc.cfg['title'])))
            .replace('<!--INTRO-->', sc.cfg.get('storyboard_intro', '')))
    pathlib.Path(out).write_text(page)
    print(f'{out}: {len(sb["frames"])} frames, {len(images)} stills, {len(page) / 1e6:.1f} MB')


if __name__ == '__main__':
    main(*sys.argv[1:3])
