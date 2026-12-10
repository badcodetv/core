# Camping story film: picks and rulings (cut r4 onward)

## 2026-12-04: the 2008 City opening (Kai's r3 note at 0:04)

- Kai's note (r3, 00:00:04:17): "research the internet for the City of London, get some photos of the City of London, look at the NatWest building and the buildings around it… we really need to have the actual buildings in the configuration that they are… base our video from a picture."
- Unsplash rounds 1-2 missed ("all of the pictures we're looking at are of sinkholes or just random buildings"). Wikimedia Commons rounds 3-4 (credits in `refs-commons.json`).
- Kai picked **commons-d03**, *City of London Skyline from Canary Wharf, Sept 2008* (Diliff, CC BY-SA 3.0): "I like this one, but let's imagine we were zoomed in more on the Gherkin building and the rest of the city, so it's less of a wide-angle shot."
- CC BY-SA, so research only (look.md, Never): its layout is written into the prompt and the photo is never attached to Flow.
- 4 stills made (city08-med-a/b, city08-tight-a/b in D:\badcode-videos\camping-story\timeline\r4\opening), text only, all pass the QA scan; on the picks page as row open-2008.
- **Kai picked city08-tight-a** (2026-12-04, no note). It replaces the 0:04 opening in cut r4; animated then, with the r4 video round.

## 2026-12-04 · cut r4 (Kai: "go on the cut")
- Built by `scripts/camping/story-cut-r4.py` → `D:\badcode-videos\camping-story\timeline\cut-r4\` (5:55). Local timeline page `/t/camping/story/`.
- Kai's 7 notes on r3 answered in `cut-notes-r3.json`; the r4 page's plan is `cut-notes.json` (round 5).
- New voices in `timeline/r4/voices/` (4 takes each; scene-specific profiles in `profiles/`, because `--style` takes returned HTTP 400). Takes picked by length against the clip's own speech; "Nice tie" t3 and "Where the fuck am I?" t1 by ear (listen log 2026-12-04 21:55).
- Re-rolls: s09c wake view (b-b take, Kai's "cartoony" note), s01r4 2008 opening (city08-tight-a). Ending talking clips re-made with their exact lines (03/04/05/09/13 -r2); 03 and 09 failed the scanner (frozen face, under-shaped mouth) and were re-made again as -r3, which passed.
- Cue 8 looped in build 1 repeated its orchestral hit every 25 s under the dialogue; it now plays once and fades over 6 s.
- 2026-12-04, later (Kai: "use Suno to record clips for the crash strings and music under 2031 ... choose your own options for the missing lines"):
  new cues 2b and 8b in `songs/score.md`, a v6 pair each (w30/w60), all 8 recorded; picked by ear: 2b `aade6cf4` (w30, 0:24 used),
  8b `810e7a63` (w60). Copies in `timeline/r4/music/`. Lines written by Claude: e8-t (take 2) and e17-n (take 2). Rebuilt: 5:59.

## 2026-12-07 — Kai on cut r4
- 11 notes on the timeline page, all before the ending (`feedback/timeline-local/cut-r4/notes/`): the 2008 opener (no clouds, a rising crane shot), cut "Nice tie, mate", no music under the crash, one person in the 1:43 shot, the tent's place in the car park (the 2:36 shot is the reference), "collide" clipped and Bob sat just inside the tent, cut the coffee shot and Tarquin's words and go straight to the psychedelic part, let "first time they've met" linger.
- The ending from "Where the fuck am I?" (4:10): "incredibly disjointed… placeholder clips… the lip syncing is terrible… the ending happens far too quickly." Keep the plot; lose "the third one this week"; the bond needs "some kind of jeopardy or scenario that Bob helps Tarquin"; the return to 2026 needs weight. Asked for a Fable 5.2 extra-high adversarial review and a creative writer to spar. Brief verbatim and the run: `design/2026-12-07-camping-ending-rewrite/`.
