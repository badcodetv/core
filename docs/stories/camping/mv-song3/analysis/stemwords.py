"""Words off the separated voice stem, GPU. ~/.venvs/whisper/bin/python stemwords.py"""
import json, subprocess, numpy as np
from faster_whisper import WhisperModel
O='/mnt/d/badcode-videos/camping-music/analysis/camping-v2/'
b=subprocess.run(['ffmpeg','-v','error','-i',O+'stems/htdemucs_ft/song/vocals.wav','-ac','1','-ar','16000','-f','f32le','-'],capture_output=True).stdout
x=np.frombuffer(b,np.float32)
try: m=WhisperModel('large-v3',device='cuda',compute_type='float16'); print('cuda')
except Exception as e: print('cpu',e); m=WhisperModel('medium.en',device='cpu',compute_type='int8',cpu_threads=3)
segs,_=m.transcribe(x,language='en',word_timestamps=True,condition_on_previous_text=False,vad_filter=False)
out=[]
for s in segs:
    out.append({'start':s.start,'end':s.end,'text':s.text.strip(),'words':[[w.start,w.end,w.word.strip()] for w in s.words]}); print(f'{s.start:.2f}-{s.end:.2f} {s.text} p={s.avg_logprob:.2f}')
json.dump(out,open('/home/kai/projects/badcode/badcode/docs/stories/camping/mv-song3/analysis/words-stem.json','w'),indent=0)
r=[float(np.sqrt((x[i:i+8000]**2).mean())) for i in range(0,len(x),8000)]
print('vocal rms per 0.5s hooks'); 
for a,c in ((0,12),(54,78),(118,142),(184,200)): print(a,' '.join(f'{v*1000:.0f}' for v in r[a*2:c*2]))
