"""Force-align the lyric sheet to the voice stem, window by window (GPU). ~/.cache/badcode-stems/venv/bin/python align.py -> align.json"""
import json,re,torch,torchaudio,soundfile as sf,numpy as np
O='/mnt/d/badcode-videos/camping-music/analysis/camping-v2/stems/htdemucs_ft/song/vocals.wav'
y,sr=sf.read(O,dtype='float32'); y=torchaudio.functional.resample(torch.tensor(y.mean(1)),sr,16000)
B=torchaudio.pipelines.MMS_FA; m=B.get_model(with_star=False).cuda().eval(); tok=B.get_tokenizer(); al=B.get_aligner()
SEC=json.load(open('lyrics-v2.json')); out=[]
for s in SEC:
    lines=s['lines']; words=[(i,w,re.sub(r"[^a-z']",'',w.lower()).replace("'",'')) for i,l in enumerate(lines) for w in l['text'].split()]
    words=[w for w in words if w[2]]
    x=y[int(s['a']*16000):int(s['b']*16000)][None].cuda()
    with torch.inference_mode(): em,_=m(x)
    sp=al(em[0],tok([w[2] for w in words])); k=x.shape[1]/em.shape[1]/16000
    for (i,w,_),q in zip(words,sp): out.append({'sec':s['sec'],'line':i,'who':lines[i]['who'],'w':w,'t':round(s['a']+q[0].start*k,3),'e':round(s['a']+q[-1].end*k,3),'p':round(float(np.mean([z.score for z in q])),2)})
    for i,l in enumerate(lines):
        W=[o for o in out if o['sec']==s['sec'] and o['line']==i]; print(f"{W[0]['t']:7.2f}-{W[-1]['e']:7.2f} p={np.mean([o['p'] for o in W]):.2f} {l['who']:8} {l['text']}")
json.dump(out,open('align.json','w'),indent=0)
