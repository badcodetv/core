# The Fredo Job

> Read this first for any work on this story. It is everything that applies to it. Nothing from another
> story, from memory, or from a shared doc's examples applies unless it is written here.
> Library pieces this story uses are listed below; nothing else from `docs/library/` applies.

## What it is
A BadCode short (9:16, about 15 s): a gang in BadCode balaclavas plans a heist-film job, blueprints, a laser grid, the
crew line-up, all for one small chocolate bar in a corner-shop jar that cost 10p. They pull it off, and the price has gone
up. "It was 10p when we started planning." The point: prices rise faster than ordinary people's plans. The way out (Jack, 2026-11-23):
money that keeps up: the crew's pay or savings ticks up with the price, so the next plan still works. Ending (Jack, stills r4): **C, the savings jar** that fills as the price rises. Jack: "have heavy oceans eleven references": a parody of the slick heist film, played straight.

## Look
Heist and caper (library, below), on real-photo layouts. Not found yet: stills to come.
Flow project: `8f55f330-03fa-409a-a911-9dd5b9c6693b` ("Nov 23 - 16:57"). Stills Nano Banana 3 (2.1 before 2026-12-10), 9:16.

## Sound
**Music (LOCKED, Jack 2026-11-23):** hard funk. One locked minor-ninth vamp on the one, dry tight drums, slapped bass,
chicken-scratch guitar, short horn stabs hit on the picture's moves, mid-range open for the voice. It stops dead on the
39p (needle off the record, near silence) and snaps back brighter and a step higher on the savings jar ("Swagger, then
hope"). Instrumental. The take: `fj-sound-r1-hard-funk-v6-w45` (https://suno.com/song/311a082b-56f9-4f6b-ab8e-218baeb48b12),
recorded to `<media>/audio/music-r1/`; its boxes and settings are in [sound.md](./sound.md). Suno workspace `short-fredo-job`.
**Voice (Jack, 2026-11-23):** the crew speak over the picture in one voice, Google library **`en-gb-concierge-10`**
(Liverpool), read plain with `--plain --model gemini-3.8-flash-tts`. Every spoken line is an AI Studio voice; any Suno
track is music and sound effects only.

## Cast
- **The gang:** BadCode in balaclavas (below). How many, and each one's trade (shown by a prop), not decided.
- **The shopkeeper:** not decided.

## Story-only rules
- Jack and Kai write the jokes: beats say what each moment conveys; joke lines stay blank for them. The pitch's line
  ("It was 10p when we started planning.") is on the shorts list, not ruled.
- Parody of the genre only: never a film's title, logo, score, characters or any actor's likeness. The shop shows no real
  brand. The bar (Jack, 2026-11-23): a lookalike of the real purple frog wrapper, renamed **Freddoo**; never the maker's
  name or logo (cover it in post if Flow adds one).
- The prices (10p then, today's price) are read at source before they are said or shown.
- **New story line:** the plan is to rob the Freddos, wait two years and sell them, hoarding as an absurd investment that beats the stock market (meeting 2026-11-24, `docs/misc/2026-11-24-meeting.md`; Gemini's notes, to be done by Jack). Which Freddo short this note meant is a guess (this one, not `short-freddo-mortgage`).

## Library pieces in use
- **Heist and caper** (look, copied in): clean, legible blocking (wide shots that show where everyone stands, then hands,
  tools and watches); maps, blueprints, ticking clocks and split screens explaining the plan; a crew line-up of distinct
  silhouettes, each member's trade shown by a prop; long wordless stretches of precise work cut to the beat; freeze frame,
  whip pan and snap zoom for comic punctuation. Flow tends towards a modern orange-and-teal grade and a crew of identical
  models in black suits: ask for distinct people and clear light instead. Plans, maps and clocks come out as gibberish
  lettering: make them as plain plates and add any words in post. One gesture per 8 s clip.
- **Hard funk** (sound, copied in): a locked groove on the one, choppy guitar, slapped bass and horn stabs doing the
  arguing; a loop that never changes sits cleanly under narration, and a dead stop is the sting. It can't carry tender
  emotion: the hope comes from the groove returning, not from a melody.
- **Real photo as the look:** find the layout on Unsplash (`python3 scripts/scene/unsplash-refs.py <scene-dir> "<query>"`),
  give the picked photo to Flow as the reference; the prompt says only what happens. Never an AI figure pasted into a
  real photo.
- **The BadCode balaclava:** anyone in it is BadCode in person. Fixed by the brand: a large white ring stitched round the
  whole face, the red triangle over the wearer's LEFT eye (on the right of the picture), no holes, no skin anywhere,
  gloves. Attach `docs/brand/balaclava/mask-reference.jpg` with `docs/brand/balaclava/shared-wording.txt` verbatim. In
  motion, every mask keeps facing the camera; check the triangle zoomed in at three points per clip. No mouths, so no
  lip-sync.

## Where the detail is
[README.md](./README.md) · [look.md](./look.md) · [sound.md](./sound.md) · rulings [scenes/fredo-job/picks.md](./scenes/fredo-job/picks.md)
