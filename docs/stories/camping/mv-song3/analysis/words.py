"""Words with times, heard off a song. ~/.venvs/whisper/bin/python words.py <song> <out.json>"""
import sys, json, subprocess, numpy as np
from faster_whisper import WhisperModel
b = subprocess.run(['ffmpeg', '-v', 'error', '-i', sys.argv[1], '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], capture_output=True).stdout
m = WhisperModel('medium.en', device='cpu', compute_type='int8', cpu_threads=16)
segs, _ = m.transcribe(np.frombuffer(b, np.float32), word_timestamps=True, condition_on_previous_text=False, vad_filter=False)
out = [{'start': s.start, 'end': s.end, 'text': s.text.strip(), 'words': [[w.start, w.end, w.word.strip()] for w in s.words]} for s in segs]
json.dump(out, open(sys.argv[2], 'w'), indent=0)
for s in out: print(f"{s['start']:.2f}-{s['end']:.2f} {s['text']}")
