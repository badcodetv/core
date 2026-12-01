"""Contact strips for every Camping clip (1 row per clip, 6 frames), 4 cores, lowest priority. -> /mnt/d/.../camping-music/analysis/clip-log/"""
import json, os, pathlib, subprocess
os.nice(19); os.sched_setaffinity(0, set(sorted(os.sched_getaffinity(0))[:3]))
M = pathlib.Path('/mnt/d/badcode-videos'); O = M / 'camping-music/analysis/clip-log'; (O / 'strip').mkdir(parents=True, exist_ok=True)
D = [M/'camping-music/r10/video/premiere', M/'camping-music/balaclava/video/premiere', M/'camping-music/action/video/premiere', M/'camping-music/clips',
     M/'camping-music/clips/badcode guy', M/'camping-music/clips/last verse', M/'camping-story/Camping Video NEW!/new clips']
idx = []
for d in D:
    for p in sorted([*d.glob('*.mp4'), *d.glob('*.mov')], key=lambda p: p.name):
        n = len(idx); pr = subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',str(p)],capture_output=True,text=True).stdout.strip()
        dur = float(pr or 0); f = O/'strip'/f'{n:03d}.jpg'
        if not f.exists() and dur: subprocess.run(['ffmpeg','-loglevel','error','-y','-threads','1','-i',str(p),'-vf',f'fps=6/{dur:.3f},scale=256:144:force_original_aspect_ratio=decrease,pad=256:144:(ow-iw)/2:(oh-ih)/2,tile=6x1','-frames:v','1',str(f)])
        idx.append({'n': n, 'file': str(p), 'dur': round(dur, 2), 'dir': d.name})
json.dump(idx, open(O/'index.json','w'), indent=0)
for s in range(0, len(idx), 14):
    g = [i for i in idx[s:s+14] if (O/'strip'/f"{i['n']:03d}.jpg").exists()]
    a = []
    for i in g: a += ['-label', f"{i['n']:03d} {i['dir'][:10]}/{pathlib.Path(i['file']).name} {i['dur']}s", str(O/'strip'/f"{i['n']:03d}.jpg")]
    subprocess.run(['montage', '-pointsize', '18', *a, '-tile', '1x', '-geometry', '+2+2', str(O/f'sheet-{s//14:02d}.jpg')])
print(len(idx))
