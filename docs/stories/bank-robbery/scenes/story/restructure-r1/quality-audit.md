# Quality audit: cut 7g against the finished films (2026-12-03)

Luke: 7g "isn't as high quality as the other stories and music videos". Kai: "a lack of effort put into this story
compared to the others." This is a read-only audit to find **where** that effort was missing, so 7h spends it there.

**How it was measured.** Shot data from each cut's `edl.json` (on D:). Loudness from `ffmpeg ebur128` on each
`preview.mp4`. Brightness and colour from `signalstats` at 1 frame a second. Takes and rounds from the scene folders,
`short-shots.md`, `trail.json`, `cut-notes.json` and `video-jobs.json`. Frames: 8 evenly spaced frames per film, plus
21 more across 7g and 10 face frames of Barry and Denise, all looked at by eye (kept in the session scratchpad, not
in the repo). Karen is measured on **r24**, the current cut (r20 is nearly the same: 7:42, 119 shots). Camping is
measured on **r2**, as asked. GitPush was not measured.

## The numbers

| | **Bank Robbery 7g** | Bank Robbery MV 10H4 | Karen r24 | Camping r2 |
| --- | --- | --- | --- | --- |
| Length | 2:28 | 3:07 | 7:50 | 5:29 |
| Shots (average length) | 46 (3.1 s), plus 11 dissolve or fade-to-black pieces | 93 (2.0 s) | 122 (3.9 s) | 59 (5.6 s) |
| Moving clips | 21 Omni clips = 93 s (63%); most are talking heads with the camera locked | all 93 | 120 of 122 (some are code-made cards, the globe and polaroids; exact split unknown) | 58 of 59 |
| Held, zoomed or slid stills | 8 stills with a push (8 s); 4 locked clips slid sideways in ffmpeg (10 s) | 0 | 2 PNG | 0 (10 slowed by 1.03 to 1.68 times) |
| Other picture | WW2 archive, black and white (6 s); real ECB **euro** press film with credit burned in (7 shots, 6 s); 5 graphics or composites: newspapers spun on black, a green terminal, the slot window, the painting reveal (18 s) | none | Sean AI cards, polaroids, the globe (designed as one set) | none |
| Shots used twice | **0** | 32 repeats (61 sources; the choruses repeat on purpose) | 12 | 5 |
| Engine, size | Omni 1.1 Flash, **720p**, scaled up at render | Omni 1.2 Flash, 720p | Omni 1.2, new clips downloaded at **1080p** | Jack's clips at 1080p, plus Omni 1.2 at 1080p |
| Takes per shot used | **About 1.** Cut 1: "one take each" for stills and clips (3 stills retaken). Later rounds: 1 or 2. About 80 clip jobs over 15 builds, nearly all re-makes to fix faults, not choices | About 3 to 4 (198 clips made, 268 video jobs, 61 shots used) | About 3 (157 new clips made in `clips/r6`, about 47 used) | New shots: 14 made, 10 used; the rest are Jack's hand-picked clips |
| Who picked | Claude: "Every pick below is mine; Jack has seen none of it." No mood board, no storyboard | Kai and Jack on picks pages, 10 mood-board rounds | Jack's imagery; Kai picks on storyboard pages | Jack's cut; Kai's picks |
| Rounds of notes | About 13 rounds of Jack's notes in 7 days (15 to 21 Oct), about 50 notes (my count, rough), mostly fixing faults. Kai: 2 notes at the 20 Oct meeting, **0 rounds on the timeline page** | 45 trail entries, about 17 cuts, notes from Kai, Jack and Tom | 24 cuts, 35 trail entries, about 600 of Kai's notes over 19 rounds, each answered | Kai: 42 notes on Jack's cut, 28 on r2, all answered |
| Narrator and cast | Narrator 10 lines; **15 cast lines dubbed onto AI mouths** | the song only | Narrator 62 lines; 5 cast lines; Karen speaks on screen once | Narrator plus Tarquin and Bob, 40 lines |
| Lip-sync | **Yes**, measured 70 to 90% of each line on a moving mouth | no | almost none (one line) | some |
| Music | **Library tracks**: HoliznaCC0 lo-fi (5 cues) and Darkfluxx "Reloaded" (CC BY, credit still owed) | bespoke Suno song | bespoke Suno song and Suno coup cue | 9 bespoke Suno score cues |
| Sound effects | Omni clips' own sound on all 55 pieces, a press bed, a crowd bed | none | 17 effects placed on purpose, no clip sound | clip sound, placed |
| Loudness (overall; spread) | **−13.9 LUFS; LRA 13.6 LU** | −16.1; 4.4 | −16.2; 1.1 | −16.7; 5.9 |
| Quiet to loud (10th to 90th percentile, 3 s windows) | **−24.0 to −11.5 (12.5 dB)** | not run | not run | −21.0 to −14.9 (6 dB) |
| Colour per second (saturation average, spread) | 11.4, spread 6.4 (the widest) | 9.7, 3.3 | 8.5, 4.4 | 5.1, 2.5 |
| QA scanner | never run (7g came before the rule) | before the rule | run (likeness flags recast) | run |

## What the frames show

- **7g** (0:03, 0:09, 0:14 to 0:46, 0:53, 1:17, 1:21, 1:27 to 1:34, 1:45 to 1:51, 1:56, 2:03, 2:22, 2:26): each AI still
  is well lit and in the locked look, but the film is a **patchwork of seven kinds of picture**: black-and-white
  archive (a tank), an oil painting, AI photo-real rooms, soft real ECB footage of **euro** sheets with a credit
  line (0:54.8), a green terminal readout (1:17), newspapers spun on black like clip-art (1:21), and AI vault stills.
  Most of the café is three camera set-ups used again and again: Barry at the table at 0:14, 0:23 and 0:38 in almost
  the same framing; Denise at the counter at 0:19 and 0:41 in the same framing.
- **The heist is almost not on screen.** The side door is 4.6 s of a near-still alley (1:43). The vault is five
  stills of 0.85 to 1.6 s each (1:48 to 1:52, 4.9 s in all). The film's title event is about 10 s of still pictures.
  The MV's vault shot is a man wheeling a barrow of cash into the vault: real action.
- **Continuity.** Barry at the Fredo jar (0:46, 2:07) reads heavier in the jaw and younger than Barry at the table
  (*a guess, by eye*). Denise wears a polo at the window (1:39) and a tabard everywhere else. The Donor grins straight
  into the lens (1:56), against the look's "Nobody looks at the camera".
- **MV 10H4:** one world, one grade, the gang moving in every frame (walking, dancing, cars through water, the vault).
- **Karen r24:** many kinds of picture, but designed as a set (one card style, polaroids with day counts, the BREAKING
  band), and the photo-real shots have people moving through real places.
- **Camping r2:** one documentary look throughout, wide and ordinary; slower, but every shot moves.

## Where 7g fell short (ranked by how much a viewer sees it)

1. **Nothing happens on screen.** Talking heads at locked tables, and the robbery itself shown in still pictures
   (about 10 s of stills and near-stills for the side door and the vault). The MV and Karen show people doing
   things in every shot. Evidence: the shot table above, frames at 1:43 to 1:52.
2. **It looks assembled from leftovers.** Seven kinds of picture in 2:28, three of them cheap to the eye: the archive
   opening (the first 6 s a viewer sees), the euro press footage with its credit line, the clip-art newspapers and
   the plain terminal readout. The two inserts it took from earlier cuts (newspapers from cut 9, the kebab shop from
   cut 10) are in yet other looks. Karen's graphics are one designed set; 7g's aren't.
3. **AI faces miming dubbed voices.** 15 lines are text-to-speech laid on AI mouths, measured at 70 to 90% match,
   so every line is partly off. The 15 Oct meeting already said viewers hate it. Karen keeps it to one line. (7h keeps
   7g's voices: put them where no mouth shows.)
4. **Off-the-shelf music and an uneven mix.** It is the only one of the four films with no music made for it: library
   lo-fi plus one stock drum & bass track. It is also the loudest (−13.9 LUFS) and the most uneven: loudness range 13.6 LU against
   1.1 to 5.9. The café talk sits near −24 and the press and protest jump to −10 (0:55, 1:14, 1:34).
5. **No choosing.** About one take per shot, picked by Claude, with no mood board, no storyboard and no human picking.
   The others made about 3 or more takes per shot used and Kai or Jack picked. Made at 720p on the older Omni 1.1.
6. **Hardly any rounds by Kai.** Jack's 13 rounds in a week were spent fixing faults (morphs, "AI slop", lips, an
   all-white crowd), and the file says "unwatched by a human" again and again. Kai noted it twice and never ran a round
   on the page. Karen had about 600 notes from Kai and Camping had 70.
7. **Small continuity faults** (Barry's face, Denise's clothes, the Donor looking into the lens). The QA scanner was
   never run.

**What 7g did fine:** no shot used twice; the pace (3.1 s a shot) is close to Karen's; the AI stills themselves are
well lit and on the look; its brightness spread is no worse than the others'.

## The bar for 7h

1. **Every shot is a moving clip with something happening in it** (a person or object moving through the frame).
   At most 3 held stills in the whole film, and none in the heist. Check: the EDL has no still files outside those 3.
2. **The heist is shown, not implied:** side door to vault to twist is at least 20 s and at least 6 moving shots, and
   the twist shot is the gang physically putting money in (the MV's barrow shot is the standard).
3. **At least 3 takes for every shot that makes the cut, picked by Kai on a picks page**, logged in `video-jobs.json`
   (made vs used, the MV and Karen ran about 3 to 4).
4. **Omni 1.2 Flash, every clip downloaded at 1080p**, scanned by `tools/qa-scanner/qa.py` before Kai sees it.
5. **No AI mouth mimes a dubbed line.** Lines play over helmets, backs of heads, hands and listeners. At most one
   on-screen spoken line in the film (Karen's shape).
6. **One picture world.** No archive, no ECB or euro footage, nothing that looks like clip-art. Newspapers, the bank
   terminal and the estate agent's window are made as plates inside the film's look, in its grade.
7. **Music made for it:** Suno cues for the film (as Camping's nine and Karen's coup cue), no library tracks, no
   credit owed.
8. **Mix: −16 LUFS ±1, loudness range 6 LU or less**, narrator and cast within 3 dB of each other, the loud press
   and crowd moments no more than 6 dB over the talk. No clip sound unless placed on purpose.
9. **Continuity sheet before it is shown:** Barry and Denise in the same face and clothes in every shot (portrait
   attached to every prompt), the helmets the same colours, nobody looking into the lens.
10. **At least two rounds of Kai's notes on the timeline page**, every note answered there, before 7h is called done.
