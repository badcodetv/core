"""Review page for stage 1-3: transitions with clicks, lyric lines, clip log. -> D:/badcode-videos/camping-music/analysis/review/index.html (opens from disk)"""
import os; os.nice(19); os.sched_setaffinity(0,{0,1,2})
import json,html,subprocess,numpy as np,pathlib,shutil
H=pathlib.Path(__file__).parent; A=pathlib.Path('/mnt/d/badcode-videos/camping-music/analysis'); O=A/'review'; (O/'strip').mkdir(parents=True,exist_ok=True)
T=[(1.76,'intro','first clear hit (guess: the opening reveal)'),(18.6,'stop','drums stop'),(22.125,'DROP','verse 1 drop'),(30.62,'stop','drums and bass stop ("paid for your wheels")'),(32.6,'in','drums and bass back ("cash from the bank")'),
(52.7,'stop','drums stop ("can I fucking have some more")'),(54.766,'DROP','chorus 1'),(60.3,'bar','two-bar lift'),(65.84,'bar','two-bar lift'),(71.38,'bar','two-bar lift'),(76.94,'verse','verse 2, first word'),
(91.82,'stop','drums stop ("tax the rich")'),(93.65,'hit','short hit'),(94.4,'stop','"what the fuck you think this is, bitch"'),(96.84,'DROP','back in ("I work hard")'),(113.68,'stop','drums stop ("wealth gap")'),
(118.52,'DROP','chorus 2, no vocal'),(141.36,'stop','bass stops, third verse'),(147.06,'stop','drums thin out'),(149.645,'DROP','third verse, first drop'),(158.14,'stop','bass stops'),(163.06,'in','bass and drums build back'),
(163.593,'DROP','third verse, second drop'),(169.3,'stop','bass stops ("back to that time")'),(172.3,'stop','full gap'),(172.832,'in','"I do regret"'),(177.76,'stop','drums stop ("same side all along")'),(181.951,'hit','single hit ("we don\'t have long")'),(182.7,'stop','gap'),
(185.553,'DROP','last chorus'),(197.04,'stop','drums end'),(199.5,'end','silence')]
json.dump(T,open(H/'transitions.json','w'),indent=0)
sr=44100; b=subprocess.run(['ffmpeg','-v','error','-i','/mnt/d/badcode-videos/camping-music/camping-v2.mpeg','-ac','1','-ar',str(sr),'-f','f32le','-'],capture_output=True).stdout
x=np.frombuffer(b,np.float32)*.6
F={'DROP':1800,'stop':700}
for t,k,_ in T:
    n=int(.06*sr); i=int(t*sr); w=np.sin(2*np.pi*F.get(k,1200)*np.arange(n)/sr)*np.linspace(1,0,n)*.8; x[i:i+n]+=w[:max(0,len(x[i:i+n]))]
subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(sr),'-ac','1','-i','-','-b:a','192k',str(O/'clicks.mp3')],input=np.clip(x,-1,1).astype(np.float32).tobytes())
shutil.copy('/mnt/d/badcode-videos/camping-music/analysis/camping-v2/stems/htdemucs_ft/song/vocals.wav',O/'vocals.wav')
idx=json.load(open(A/'clip-log/index.json'))
G={}
def put(g,*r):
    for q in r:
        for n in (q if isinstance(q,range) else [q]): G[n]=g
put('Masked rappers: singing to camera',range(32,44)); put('Masked duo: third verse',1,2,3,4,6,7,8,9)
put('Left out: skin showing (bare fingers)',5)
put('Crowd / stadium with the TV-head DJ',23,24,25,26,27,28,29,30,31,102,103,104,105,110,111,112,116,117)
put('TV-head DJ, odd places (shop, office, motorway, CCTV): small crowds, different look',106,107,108,109,113,114,115)
put('Left out: Bob or Tarquin DJing (18.mp4 too: he is visible behind the smoke)',72,73,74,82,83,86)
put('Left out: Bob or Tarquin singing/talking to camera (19 has quiet wides that could be cut out)',68,69,75,80,120,121)
put('Real pair talking or arguing with mouths moving: use only still-mouth seconds',18,19,66,89,90,118,119,122,123,124)
put('Left out: other people from the story film, no Bob or Tarquin of this song',132,133,160,161,163,165,166,140,142,143,144,145,171,172,173,176,177,178,162)
g_default='Real Bob / Tarquin and places: cutaways'
order=list(dict.fromkeys(['Masked rappers: singing to camera','Masked duo: third verse',g_default,'Real pair talking or arguing with mouths moving: use only still-mouth seconds','Crowd / stadium with the TV-head DJ','TV-head DJ, odd places (shop, office, motorway, CCTV): small crowds, different look',*[g for g in G.values()]]))
log={i['n']:{**i,'group':G.get(i['n'],g_default)} for i in idx}; json.dump(list(log.values()),open(H/'clips.json','w'),indent=0)
for i in idx:
    f=A/'clip-log/strip'/f"{i['n']:03d}.jpg"
    if f.exists(): shutil.copy(f,O/'strip'/f.name)
W=json.load(open(H/'align.json')); L={}
for w in W: L.setdefault((w['sec'],w['line'],w['who']),[]).append(w)
tc=lambda t:f'{int(t//60)}:{t%60:05.2f}'
e=html.escape
p=['<!doctype html><meta charset=utf8><title>Camping: music, words, clips</title><style>body{font:15px/1.45 system-ui;margin:24px auto;max-width:1300px;padding:0 16px;background:#f6f4f0;color:#1b1a18}button{font:13px ui-monospace,monospace;cursor:pointer;margin-right:8px}table{border-collapse:collapse}td{padding:3px 10px;border-top:1px solid #ddd}.DROP td{font-weight:700;color:#b8321f}.low{background:#fff0b8}audio{width:100%}.s img{width:100%;display:block}.s{margin:0 0 12px}.s span{font:12px ui-monospace,monospace}nav{position:sticky;top:0;background:#f6f4f0;padding:8px 0;z-index:2}</style>',
'<h1>Camping on camping-v2: music, words, clips</h1><nav>Song with clicks (high = drop, low = stop)<audio id=c controls src=clicks.mp3></audio>Voice only<audio id=v controls src=vocals.wav></audio></nav>',
'<h2>1. Where the music changes</h2><p>Click a time: plays from 2 s before.</p><table>']
for t,k,d in T: p.append(f'<tr class={k}><td><button onclick="go(c,{t-2})">{tc(t)}</button><td>{k}<td>{e(d)}')
p.append('</table><h2>2. Words</h2><p>Yellow = the machine was unsure. Who sings the third verse comes from the sheet, not by ear.</p><table>')
last=None
for (s,_,who),ws in L.items():
    q=sum(w['p'] for w in ws)/len(ws)
    if s!=last: p.append(f'<tr><td colspan=3><b>{s}</b>'); last=s
    p.append(f'<tr class="{"low" if q<.5 else ""}"><td><button onclick="go(v,{ws[0]["t"]-.15},{ws[-1]["e"]+.15})">{tc(ws[0]["t"])}</button><td>{who}<td>{e(" ".join(w["w"] for w in ws))}')
p.append('</table><h2>3. Clips</h2>')
for g in order:
    c=[i for i in log.values() if i['group']==g]
    if c:
        p.append(f'<h3>{e(g)} ({len(c)})</h3>')
        for i in c: p.append(f'<div class=s><span>{i["n"]:03d} · {e("/".join(pathlib.Path(i["file"]).parts[-2:]))}</span><img loading=lazy src="strip/{i["n"]:03d}.jpg"></div>')
p.append('<script>const c=document.getElementById("c"),v=document.getElementById("v");let k;function go(a,t,e){c.pause();v.pause();a.currentTime=Math.max(0,t);a.play();clearInterval(k);if(e)k=setInterval(()=>{if(a.currentTime>e){a.pause();clearInterval(k)}},30)}</script>')
(O/'index.html').write_text(''.join(p))
from collections import Counter; print(Counter(i['group'] for i in log.values())); print([(k[0],round(sum(w['p'] for w in ws)/len(ws),2),' '.join(w['w'] for w in ws)) for k,ws in L.items() if sum(w['p'] for w in ws)/len(ws)<.5])
