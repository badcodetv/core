# Plan: an automated edit of the Camping music video on `camping-v2.mpeg` (2026-12-01, Kai's go given the same day)

Kai's brief (2026-12-01): crowd in the choruses; in the verses the balaclava rappers, cut with the Bob and Tarquin of the story, who are
"mirror images" of the rappers and are only shown when they're not singing; the third verse (the bridge) shows the mirroring. Find the
music's transitions exactly, time every word, use both to choose which clips go where. Kai finishes in Premiere.

## Where r1 is against the brief (counted from cut-v2-r1's edl)
- Stadium/crowd: 4.2 s of 56.7 s of hooks (all in hook 1; hooks 2 and 3 have none). Nine stadium clips exist (st02-st07, st04d, st11d, st11p), all used, not all show crowd.
- Verses: masked rap 21.5 of 36.6 s (v1), 23.8 of 41.6 s (v2). Bridge: masked duo 23.2 of 45.0 s, real Bob/Tarquin 10.8 s (not counting other older/action clips).
- Gaps between sung words over 0.35 s (whisper, rough): v1 none, v2 two, bridge two. So "only when they're not singing" cannot mean waiting for silence; see Decision 1.

## Stages (each has a check; stop and fix before the next)
1. **Music map** (`music.json`): split voice / drums / bass / rest with a stem separator (Demucs: free, NOT installed yet, runs on the GPU).
   Beats + downbeats from the drum stem, re-phased locally (one fixed grid drifts: the bridge is up to ~0.37 s off). Every transition: drop,
   drum-out, drum-in, fill, vocal in/out, with time, kind, strength. Known already, rough: drops 22.13, 54.76, 118.53, 149.66, 163.59, 185.56;
   fade ends ~199.5.
   *Check:* click track + spoken-free markers mixed over the song for Kai to hear; every drop +/- 1 frame by his ear.
2. **Word map** (`words.json`): lyric sheet (first compared against what is heard), force-aligned to the voice stem (`row-r24/align.py`'s method), with
   singer per line. Tells whether the hooks have words or wordless vocals (whisper found nothing reliable).
   *Check:* Kai corrects the sheet once; a page plays each line alone.
3. **Clip log** (`clips.json`): every clip on disk (edl clips, unused ones, earlier sequences), looked at frame by frame strip and tagged: who, masked/real,
   mouth moving or still (per second), place, action, crowd yes/no, energy, best 1-3 s, faults (triangle, skin).
   *Check:* contact sheet Kai skims; no clip is used on a tag nobody looked at.
4. **Rules -> cut list** (`edit.py`, deterministic, re-runs in seconds, reasons recorded per shot):
   - Hook: crowd/stadium; cuts on 2 beats, bigger shots on drops; hook 2 and 3 escalate.
   - Verse 1: the rough masked man (Bob's mirror); verse 2: the posh masked man (Tarquin's); held through each line's last stressed word.
   - Real Bob/Tarquin: cutaways on the word they illustrate, mouth still for the whole piece. Same beat position, framing or gesture as the
     rapper either side where the log has a match (the mirror).
   - Bridge: rapper -> his real mirror -> rapper, per speaker; face-off on the drum-outs (the drops at 149.66 and 163.59); du09 over the stop before 185.56.
   - No cut later than its beat; 0-1 frame early. No clip repeated within a section; each fault tag excluded.
   *Check (automatic):* a report of every broken rule, section by section, with a reason for each exception.
5. **Local timeline, round 2** at /t/camping/music-video/, one round of Kai's notes, then
6. **Premiere**: a NEW sequence, one clip per shot with handles, markers for drops and lines, masked / real / crowd on V1 / V2 / V3 so each
   layer can be slid. Beat 9 untouched. Kai finishes.

Gap list for new footage comes out of stage 4 (most likely: crowd for hooks 2-3). No generation without Kai's go.
CPU: at most 4 cores, lowest priority; stems and alignment on the GPU.

## Decided (Kai, 2026-12-01)
1. Whoever is SEEN singing is always a balaclava man. The real Bob and Tarquin only ever appear in situational shots, never looking like the
   singers of the words (no lip-sync problems, good branding). They may appear over vocals; balance back and forth between the two, and
   make it obvious towards the end that the rappers are Bob and Tarquin.
2. Reuse the crowd shots we have first.
3. Choruses mostly crowd, a few Bob/Tarquin life shots kept.
4. "Quite a lot of parts where Bob is doing the DJing": get rid of those.
5. Clips from the story film may be used too, so there is no shortage of Bob and Tarquin.

## State (2026-12-01): stages 1-3 done, waiting for Kai's corrections before stage 4
Review page (open from disk): D:/badcode-videos/camping-music/analysis/review/index.html, built by analysis/review.py. transitions.json, align.json (words), clips.json.
Chorus 2 and the last chorus have no voice in the stem after 187.2 s / before 139.9 s; chorus 1 has voice-like sound, no words recognised.
Bob DJs in two shots of cut-v2-r1 only (clips/17 at 74.8, clips/18 at 195.2), so ask whether "Bob DJing" means the TV-head DJ. du05x shows bare fingers (skin rule): out.
The stem voices: Demucs htdemucs_ft in ~/.cache/badcode-stems/venv; cut to measured drum hits (hits.json), not a fixed grid.

## Stage 4 done (2026-12-01): `cut-v2-r2` by cut/edit2.py (edit the PLAN lists and re-run), awaiting Kai's watch
Kai: "Bob DJing" = the two shots of Bob only; older TV-head footage is fine in choruses. Found on the render: clips/18 shows Bob behind the smoke too (out); re04/re05 have mouth-moving seconds (still seconds used). Next: stage 5 notes, then Premiere.

## Round 3 (2026-12-01): `cut-v2-r3` by cut/edit3.py + cut/merge.py, Kai's 18 notes on r2
Timing fault found: r2 snapped to any drum hit (25 of 84 verse cuts on a kick); r3 cuts on kicks (hits.json, kick > .55; 67 of 90), words only in drum gaps ("!" rows). Kai's rulings:
quick-cut build into verse 1; crowds must be mixed (no all-white crowd: st07, late seconds of st05 out); no giant-DJ clip (badcode guy/2); no helicopter, speedboat, skip, station gate, gutter, cardboard stamping;
verse 3 leans hard on real man / masked man, merging, and the first time both masked men are seen together is the drop at 152.27. Wine bottle shot: stills in D:/badcode-videos/camping-music/r3-shots (a in the cut as a push), animate after Kai picks.
merge.py's wine-still.mp4 is wine-a.png with an ffmpeg zoompan push (1.02 + 0.004 a frame, 42 frames); clip files live in timeline/merge-r3.

**Cut done (Kai, 2026-12-01): "Literally perfect, no changes."** Frozen. Wine bottle stays a still with a push. Premiere sequence never built. Previews: `scripts/camping/mv-rebuild.py`; upload master: `scripts/camping/mv-master.py`.

## Round 4 TEST: rappers jab on the words (Kai, 2026-12-07)

Kai: "the parts where we've got the balaclava folks rapping to the camera, it doesn't quite look like they're on time with
what's being said ... in drill and trap music ... the person rapping is kind of gesticulating at the camera to time of
what's being said." Cause: every masked rap clip was made in Flow with no song, so hands and head move to their own rhythm
(the masks have no mouth, so "on time" means the gestures). 13 places proposed (strongest: 1:34, 0:52, 0:30, 0:32, 1:53,
1:23, 0:24, 1:42, 1:31, 1:19, 0:19, 2:32, 3:03); Kai: test two first.
- Scene `../mv-gesture/` (prefix cg, Flow project mv-balaclava), start stills = frame 0 of the picked r9 clips. Two arms per
  line: `-r` he raps the exact line (voice muted, a timing guide; breaks the no-dialogue rule on purpose), `-t` silent,
  moves timed in seconds to the song's words. One take each came back.
- Picked `-r` for both: Tarquin's is the strongest (both fingers at the lens, head tap on "think"); Bob's is better than
  before but milder. `-t` Bob lurches back to a wide at 3.4 s (unusable past it); `-t` Tarquin's gloves read as skin to
  the scanner. QA: both picks clean at full size; the scanner flags "repeats midway" because the line was asked twice.
- `analysis/gesture-fit.py` slides a clip so its motion peaks sit -0.12..+0.04 s of the vocal onsets (vocal stem).
  Note: the OLD s02 clip at in 2.96 instead of 4.6 scores better too; a free re-slip of the other old clips is possible.
- `cut/edit4.py` → `edl-v2-r4.json` (r3 with 2 shots swapped), preview `timeline/cut-v2-r4`; side-by-sides with the song in
  `gesture/compare/`. r3 stays the finished cut.
