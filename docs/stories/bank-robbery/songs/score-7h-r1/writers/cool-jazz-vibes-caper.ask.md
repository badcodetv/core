You are writing Suno v6 prompts for a song. Research the internet first (search and read pages) and base your work on what you find. Do not read files in this repository: everything you are meant to know is in this brief.

## The request, word for word

Kai, 2026-12-04 (on the plan for cut 7h, which listed "One Suno track made for the film"): "Hey Claude, okay yeah, let's go please with your recommendations, thank you."

Kai, 2026-12-04 (after watching the round 1 cut): "OK thanks Claude - could you please choose the Suno track and sound effects - thank you!"

## What happened in earlier rounds (facts)

- The track is the instrumental score under the Bank Robbery story film, cut 7h: 2:36 long (155.7 s), with a narrator and dialogue over it the whole way. No singing.
- The film's sections, in seconds from the start:
  - 0.0–22.4 The plan: four men in motorcycle helmets plan a bank job by one bare bulb in a basement.
  - 22.4–65.2 The café: a builder and the café owner argue about rent and immigration over the counter.
  - 65.2–95.2 The street: two angry protest crowds, red smoke and blue smoke, in front of the bank; meanwhile the gang crowbar the side door.
  - 95.2–124.3 The vault: the vault opens on empty shelves (a beat of silence), then the twist: they put money IN, stacks of it; then they walk out past a policeman ("Evening").
  - 124.3–137.6 Later: a title card, then the gang outside an estate agent's, keys in hand.
  - 137.6–155.7 The ending: back in the café, the chocolate bar has gone up from 10p to 20p; last line over a sink and a neon sign.
- The cut currently uses the old cut's lo-fi cues as stand-ins: one cue per section, six different tunes.
- The 7h quality bar (agreed with Kai 2026-12-03): one look and one sound for the whole film; the mix's loudness range 6 LU or less.

## Settings the story fixes for this part

Use exactly these values for these keys (choose the others yourself):

```json
{
  "durationSec": 160
}
```

## No lyrics

This is an INSTRUMENTAL: no voice, no singing, no words. Leave "lyrics" as an empty string ""; everything goes in the style and exclude boxes.

## Your experiment

Write ONE prompt for this experiment, and only this one:

**cool-jazz-vibes-caper** — A small cool-jazz combo carries the whole film: soft vibraphone lead, upright bass walking quietly, brushed snare and ride, and one cup-muted trumpet that only answers in the gaps. Ask for it with a short, tag-style Styles line (genre, three or four instruments, about 100 BPM, 'sly', 'understated', 'steady dynamics'), with no story words. The vibes stay in the upper register and the bass stays low, so the middle stays open for the narrator. Instrumental, about 160 seconds, one even groove with no solos and no big ending. Exclude vocals, scat, choir, big band shouts, drum fills and crescendos.

Other writers are doing the other experiments (ticking-analog-pulse, pizzicato-chamber-mischief, seventies-tv-funk-bed, dusty-lofi-sampler, low-brass-deadpan-march). Make yours its own thing, in your own words: do not reuse the wording of the listening pass or of any earlier prompt.

Settings you choose per prompt: model "v6" or "v6-wild"; variety "off"/"normal"/"high"/"extra"/"max";
weirdness 0–100; styleInfluence 0–100; vocalGender "male"/"female"/null; durationSec 1–300; maxMode true/false.

Write a short note on what shaped it (with source URLs) to `/home/kai/projects/badcode/badcode/docs/stories/bank-robbery/songs/score-7h-r1/writers/cool-jazz-vibes-caper.notes.md`,
and write ONLY a single JSON object to `/home/kai/projects/badcode/badcode/docs/stories/bank-robbery/songs/score-7h-r1/writers/cool-jazz-vibes-caper.json`
with exactly these keys: name, style, exclude, lyrics, model, variety, weirdness, styleInfluence, vocalGender, durationSec, maxMode. "name" must be "cool-jazz-vibes-caper". Reply with just the two paths.