#!/usr/bin/env python3
"""Remake the Camping music video's timeline previews on THIS machine (previews never travel through Drive).
    python3 scripts/camping/mv-rebuild.py [r3] [r2] [r1] [beat9]      (no name = r3, the finished cut; about 3 min each)
Needs camping-music and camping-story pulled from Drive, ffmpeg, and both folders recorded (scripts/drive/drive.sh where)."""
import pathlib, subprocess, sys
ROOT = pathlib.Path(__file__).resolve().parents[2]; sys.path.insert(0, str(ROOT / 'scripts/drive'))
from localmap import story_dir  # noqa: E402
M = pathlib.Path(story_dir('camping-music')); D = ROOT / 'docs/stories/camping'
for n in sys.argv[1:] or ['r3']:
    if n == 'beat9':
        a = [D / 'mv-song2/cut/edl-beat9.json', M / 'action/song 2 maybe (audio).wav', M / 'timeline/cut-beat9', 'camping song 2 beat 9', '--sections', M / 'r10/cut/edl.json']
    else:
        a = [D / f'mv-song3/cut/edl-v2-{n}.json', M / 'camping-v2.mpeg', M / f'timeline/cut-v2-{n}', f'camping v2 {n}', '--sections', D / f'mv-song3/cut/sections-v2-{n}.json']
    subprocess.run([sys.executable, ROOT / 'scripts/camping/mv-cut-local.py', *map(str, a)], check=True)
