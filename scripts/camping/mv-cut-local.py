#!/usr/bin/env python3
"""Camping music video on the LOCAL timeline: a flattened cut plan (V1/V2/V3 + song) -> edl.json + 1080p preview.mp4.

    python3 scripts/camping/mv-cut-local.py <plan.json> <song> <out-cut-dir> '<sequence name>' [--sections <edl.json>]

<plan.json> is mv-song2/cut/edl-*.json's format: tracks of {start, end, src, in, speed?}; the top track wins, a gap is
black. Each file in the edl keeps its real path and in-point. Beats, lyric lines and flags come from --sections (an
earlier timeline edl of the same cut). Frame-exact (frame counts, never -t), so nothing drifts from the song.
Nothing here touches Premiere; effects set in Premiere are not seen.
"""
import argparse, json, os, pathlib, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
ROOT = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts/drive'))
from localmap import localize, story_dir  # noqa: E402

ap = argparse.ArgumentParser()
for x in ('plan', 'song', 'out', 'seq'): ap.add_argument(x)
ap.add_argument('--sections', required=True)
a = ap.parse_args()
os.nice(19); os.sched_setaffinity(0, set(sorted(os.sched_getaffinity(0))[:4]))  # Kai 2026-12-01: don't eat the CPU; 4 cores, lowest priority
FPS = 25
plan = localize(json.loads(pathlib.Path(a.plan).read_text()))
old = localize(json.loads(pathlib.Path(a.sections).read_text()))
out = pathlib.Path(a.out); segd = out / 'segs'; segd.mkdir(parents=True, exist_ok=True)
for f in segd.glob('*'): f.unlink()


def ff(*x): subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', *map(str, x)], check=True)


def here(p):  # the logo folder sits outside Jack's story folder; on Kai's machine it is inside it
    if not pathlib.Path(p).exists() and '/badcode logo designs/' in p:
        p = f"{story_dir('camping-music')}/badcode logo designs/{p.split('/badcode logo designs/')[1]}"
    if not pathlib.Path(p).exists(): sys.exit(f'missing: {p}')
    return p


def fr(t): return round(t * FPS)


clips = [(i, c) for i, k in enumerate(('V1', 'V2', 'V3')) for c in plan.get(k, []) if c.get('src')]
total = max(fr(c['end']) for _, c in clips)
edges = sorted({0, total, *[fr(c[k]) for _, c in clips for k in ('start', 'end')]})
segs = []
for s, e in zip(edges, edges[1:]):
    i, c = max(((i, c) for i, c in clips if fr(c['start']) <= s < fr(c['end'])), key=lambda x: x[0], default=(None, None))
    if segs and segs[-1]['c'] is c and segs[-1]['e'] == s: segs[-1]['e'] = e; continue
    segs.append({'s': s, 'e': e, 'c': c, 'v': i})


def size(p):
    o = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', p],
                       capture_output=True, text=True).stdout.strip().split(',')
    return int(o[0]), int(o[1])


def render(n):
    s = segs[n]; f = segd / f'{n:03d}.mp4'; nf = s['e'] - s['s']
    enc = ['-frames:v', nf, '-an', '-c:v', 'libx264', '-preset', 'fast', '-crf', '18', '-pix_fmt', 'yuv420p', '-g', 25, '-bf', 0, '-video_track_timescale', 12800, '-threads', 2, f]
    if not s['c']:
        ff('-f', 'lavfi', '-i', f'color=black:s=1920x1080:r={FPS}', *enc); return
    c = s['c']; src = here(c['src']); sp = c.get('speed', 1) or 1
    at = c.get('in', 0) + (s['s'] / FPS - c['start']) * sp
    w, h = size(src)
    fit = ('scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080' if abs(w / h - 16 / 9) < .05 else
           'scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2')
    ff('-threads', 2, '-ss', f'{at:.3f}', '-i', src, '-vf', f'setpts=PTS/{sp},{fit},fps={FPS},setsar=1,tpad=stop_mode=clone:stop_duration=10,setpts=N/({FPS}*TB)', *enc)


with ThreadPoolExecutor(2) as ex: list(ex.map(render, range(len(segs))))


def frames(f):
    return int(subprocess.run(['ffprobe', '-v', 'error', '-count_packets', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_packets',
                               '-of', 'csv=p=0', str(f)], capture_output=True, text=True).stdout.strip().strip(','))


bad = [n for n, s in enumerate(segs) if frames(segd / f'{n:03d}.mp4') != s['e'] - s['s']]
if bad: sys.exit(f'wrong length: {bad}')
(segd / 'list.txt').write_text(''.join(f"file '{n:03d}.mp4'\n" for n in range(len(segs))))
ff('-f', 'concat', '-safe', '0', '-i', segd / 'list.txt', '-c', 'copy', out / 'picture.mp4')
ff('-i', out / 'picture.mp4', '-i', a.song, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k',
   '-t', f'{total / FPS:.3f}', '-movflags', '+faststart', out / 'preview.mp4')


n = frames(out / 'preview.mp4')
if n != total: sys.exit(f'preview has {n} frames, the plan {total}')


def label(p):
    for pre, w in (('r10', ''), ('cb', 'rap '), ('ca', 'action ')):
        m = re.search(rf'/{pre}-(\w+?)-', p)
        if m: return w + m.group(1)
    return pathlib.Path(p).name


beat = lambda t: next(b['id'] for b in reversed(old['beats']) if t >= b['start'] - .021)
video = []
for s in segs:
    v = {'start': s['s'] / FPS, 'dur': (s['e'] - s['s']) / FPS, 'beat': beat(s['s'] / FPS)}
    if s['c']:
        c = s['c']; nm = f"{label(c['src'])} (V{s['v'] + 1})"
        v |= {'file': here(c['src']), 'source': nm, 'in': round(c.get('in', 0) + (s['s'] / FPS - c['start']) * (c.get('speed', 1) or 1), 3)}
    else: v |= {'file': 'black', 'source': 'black'}
    video.append(v)
edl = {'sequence': a.seq, 'title': 'Camping MV Timeline', 'heading': f'Camping music video: {a.seq}',
       'intro': f'`{a.seq}`, rebuilt from the plan Premiere was built from. Click any section, lyric line or clip to leave a note, or pin a note to the frame under the playhead.',
       'fps': FPS, 'total': total / FPS, 'beats': old['beats'], 'video': video, 'audio': [{'track': 'A1', 'name': 'mus-song'}],
       'events': [{'stem': 'mus-song', 't': 0.0, 'dur': total / FPS, 'what': 'the song', 'src': a.song}], 'flags': old.get('flags', [])}
(out / 'edl.json').write_text(json.dumps(edl, indent=1))
print(len(segs), 'shots', total / FPS, 's')
