"""The mirror, merged (Kai r2 note at3599): the real man dissolves into his balaclava man, heads lined up. python3 merge.py -> D:/.../camping-music/timeline/merge-r3/"""
import subprocess, json, pathlib, sys
# D: reads can fail under memory pressure: pass a folder of local copies as argv[1]
I={c['n']:c for c in json.load(open(pathlib.Path(__file__).resolve().parent.parent/'analysis/clips.json'))}
O=pathlib.Path('/mnt/d/badcode-videos/camping-music/timeline/merge-r3'); O.mkdir(exist_ok=True)
L=pathlib.Path(sys.argv[1]) if len(sys.argv)>1 else None
def src(n): p=pathlib.Path(I[n]['file']); return str(L/p.name) if L and (L/p.name).exists() else str(p)
def go(name,a,ain,b,bin_,crop,off,dis,frames):  # crop = (size,left,top) share of B's frame
    z,l,t=crop
    f=(f"[0:v]fps=25,scale=1920:1080,setsar=1,format=yuv420p,setpts=N/(25*TB)[a];[1:v]fps=25,crop=iw*{z}:ih*{z}:iw*{l}:ih*{t},scale=1920:1080:flags=lanczos,setsar=1,format=yuv420p,setpts=N/(25*TB)[b];"
       f"[a][b]blend=all_expr='A*(1-min(1,max(0,(N-{off})/{dis})))+B*min(1,max(0,(N-{off})/{dis}))'")
    subprocess.run(['nice','-n','19','ffmpeg','-v','error','-y','-threads','2','-ss',str(ain),'-i',src(a),'-ss',str(bin_),'-i',src(b),'-filter_complex',f,'-frames:v',str(frames),'-an','-r','25','-c:v','libx264','-threads','3','-crf','14','-bf','0',str(O/name)],check=True)
go('bob.mp4',21,6.3,7,2.6,(.645,.118,.03),8,16,42)
go('tarquin.mp4',20,5.6,2,4.6,(.606,.31,.018),4,9,42)
