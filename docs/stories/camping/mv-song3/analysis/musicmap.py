"""Beats, bars, drops and drum/vocal ins and outs off the Demucs stems (CPU-capped). python3 musicmap.py -> music.json"""
import os; os.nice(19); os.sched_setaffinity(0,set(sorted(os.sched_getaffinity(0))[:3]))
import json, numpy as np, soundfile as sf, librosa
O='/mnt/d/badcode-videos/camping-music/analysis/camping-v2/stems/htdemucs_ft/song/'
L={k:librosa.resample(sf.read(O+k+'.wav',dtype='float32')[0].mean(1),orig_sr=44100,target_sr=22050) for k in ('drums','bass','vocals','other')}
SR,H=22050,110; fps=SR/H
E={}
for k,(lo,hi) in {'kick':(35,130),'snare':(1500,6000)}.items():
    S=np.abs(librosa.stft(L['drums'],n_fft=1024,hop_length=H)); f=librosa.fft_frequencies(sr=SR,n_fft=1024)
    e=np.maximum(np.diff(np.log1p(S[(f>=lo)&(f<hi)].sum(0)),prepend=0),0); E[k]=e/(np.percentile(e,99.5)+1e-9)
N=len(E['kick'])
def peak(e,i,w=3): i=int(round(i)); return e[max(0,i-w):i+w+1].max() if 0<=i<N else 0
# dynamic-programming beat track (librosa) on drum onsets, seeded at the measured tempo
on=E['kick']+E['snare']
_,b=librosa.beat.beat_track(onset_envelope=on,sr=SR,hop_length=H,start_bpm=86.6,tightness=400,units='time',trim=False)
d=np.diff(b); print('beats',len(b),'median',np.median(d),'odd gaps',[(round(float(b[i]),2),round(float(x),3)) for i,x in enumerate(d) if abs(x-.6934)>.05])
# bar phase per beat: kick on 1, snare on 2 and 4
K=np.array([peak(E['kick'],t*fps) for t in b]); S2=np.array([peak(E['snare'],t*fps) for t in b])
for a,c in ((8,22),(22,55),(55,77),(77,118),(118,140),(140,150),(150,164),(164,186),(186,200)):
    m=(b>=a)&(b<c); idx=np.where(m)[0]; print((a,c),[(p,round(float(K[idx[idx%4==p]].mean()),2),round(float(S2[idx[idx%4==p]].mean()),2)) for p in range(4) if len(idx[idx%4==p])])
def rms(y,h=441): n=len(y)//h; return np.sqrt((y[:n*h].reshape(n,h)**2).mean(1))
R={k:rms(v) for k,v in L.items()}  # 50 Hz
def runs(k,thr,mingap,minlen):
    x=R[k]; w=13; s=np.convolve(x,np.ones(w)/w,'same')>thr; out=[];i=0
    while i<len(s):
        if s[i]:
            j=i
            while j<len(s) and s[j]: j+=1
            if out and i/50-out[-1][1]<mingap: out[-1][1]=j/50
            else: out.append([i/50,j/50])
            i=j
        else: i+=1
    return [(round(a,2),round(b,2)) for a,b in out if b-a>=minlen]
out={'beats':[round(float(x),3) for x in b]}
for k,t,g,m in (('drums',.03,.9,.3),('bass',.03,.9,.3),('vocals',.015,.35,.2)):
    out[k]=runs(k,t,g,m); print(k,out[k])
tot=sum(v[:min(map(len,L.values()))] for v in L.values()); r=rms(tot)
D=np.array([r[i:i+25].mean()/(r[max(0,i-25):i].mean()+.01) for i in range(25,len(r)-25)])
js=[];
for i in np.argsort(-D):
    t=(i+25)/50
    if D[i]<1.35: break
    if all(abs(t-x[0])>1.5 for x in js): js.append((round(t,2),round(float(D[i]),2)))
out['jumps']=sorted(js); print('jumps',out['jumps'])
ds=[(round((i+25)/50,2),round(float(D[i]),2)) for i in np.argsort(D)[:400]]; ps=[]
for t,x in ds:
    if x<.68 and all(abs(t-y[0])>1.5 for y in ps): ps.append((t,x))
out['stops']=sorted(ps); print('stops',out['stops'])
json.dump(out,open('music.json','w'),indent=0)
