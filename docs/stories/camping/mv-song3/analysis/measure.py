"""Tempo, beat and loudness of the new song against song 2. python3 measure.py"""
import librosa, numpy as np, json
M='/mnt/d/badcode-videos/camping-music/'
for n,f in (('song2',M+'action/song 2 maybe (audio).wav'),('v2',M+'camping-v2.mpeg')):
    y,sr=librosa.load(f,sr=22050)
    _,p=librosa.effects.hpss(y,margin=2.0)
    t,b=librosa.beat.beat_track(y=p,sr=sr,units='time',hop_length=256)
    r=librosa.feature.rms(y=y,hop_length=22050)[0]
    S=np.abs(librosa.stft(y,n_fft=2048,hop_length=22050)); fr=librosa.fft_frequencies(sr=sr,n_fft=2048)
    bass=S[(fr<150)].mean(0)
    print(n,'len',round(len(y)/sr,2),'tempo',t,'median beat',round(float(np.median(np.diff(b))),4))
    for i in range(0,len(r),20): print(f'{i:3d}',' '.join(f'{x*100:3.0f}' for x in r[i:i+20]),' | bass',' '.join(f'{x:3.0f}' for x in bass[i:i+20]))
    # steady grid fit per window
    e=librosa.onset.onset_strength(y=p,sr=sr,hop_length=128); fps=sr/128
    best=[]
    for P in np.arange(.60,.76,.0005):
        F=np.exp(-2j*np.pi*np.arange(len(e))/fps/P); best.append((abs((e*F).sum()),P))
    best.sort(reverse=True); print('beat period candidates',[(round(P,4),round(60/P,2)) for _,P in best[:5]])
    P=best[0][1]
    for a in range(0,int(len(y)/sr)-15,15):
        s=e[int(a*fps):int((a+15)*fps)]; F=np.exp(-2j*np.pi*(a+np.arange(len(s))/fps)/P); z=(s*F).sum()
        print(f'  {a}s phase {(-np.angle(z)/(2*np.pi)%1)*P:.3f}',end='')
    print()
