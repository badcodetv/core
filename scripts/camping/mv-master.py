#!/usr/bin/env python3
"""The upload file for a Camping MV cut: every rendered piece converted to one BT.709 picture (the source clips carry mixed colour tags), the song at
48 kHz and 3 dB down so it can't clip (platforms normalise it anyway). Same frames as the preview.
    python3 scripts/camping/mv-master.py <cut-dir> <song> <out.mp4>"""
import os, pathlib, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
os.nice(19); os.sched_setaffinity(0, set(sorted(os.sched_getaffinity(0))[:4]))
cut, song, out = map(pathlib.Path, sys.argv[1:4]); out.parent.mkdir(parents=True, exist_ok=True); tmp = pathlib.Path(tempfile.mkdtemp())
pr = lambda f, *x: subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', *x, '-of', 'csv=p=0', str(f)], capture_output=True, text=True).stdout.strip().strip(',')
segs = sorted((cut / 'segs').glob('*.mp4'))
def go(f):
    m = 'bt601' if 'smpte170m' in pr(f, '-show_entries', 'stream=color_space') else 'bt709'
    for _ in range(3):  # D: reads can fail now and then
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-threads', '2', '-i', str(f), '-vf', f'scale=in_color_matrix={m}:out_color_matrix=bt709:in_range=tv:out_range=tv:flags=lanczos+accurate_rnd,setpts=N/(25*TB)', '-c:v', 'libx264', '-preset', 'slow', '-crf', '14',
            '-pix_fmt', 'yuv420p', '-bf', '0', '-g', '25', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-video_track_timescale', '12800', '-threads', '2', str(tmp / f.name)])
        if pr(tmp / f.name, '-count_packets', '-show_entries', 'stream=nb_read_packets') == pr(f, '-count_packets', '-show_entries', 'stream=nb_read_packets') != '': return
    sys.exit(f'failed: {f}')
with ThreadPoolExecutor(2) as ex: list(ex.map(go, segs))
(tmp / 'l.txt').write_text(''.join(f"file '{f.name}'\n" for f in segs))
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', str(tmp / 'l.txt'), '-i', str(song), '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', 'volume=-3dB,aresample=48000', '-c:a', 'aac', '-b:a', '320k',
    '-t', '201.56', '-movflags', '+faststart', str(out)], check=True)
n = [int(pr(f, '-count_packets', '-show_entries', 'stream=nb_read_packets')) for f in (out, cut / 'preview.mp4')]
print('frames', n); sys.exit(n[0] != n[1])
