---
name: scene-beats
description: Use to decide what one scene of a BadCode film IS before anything is generated — an interview, one or two questions at a time, that settles where it sits, the one sentence it argues, its beats (ending first), what makes each beat interesting, the cast with their reference images, and the look. Writes the scene's brief.md and scene.json. Stage 1 of new-scene. Triggers on "let's talk about <scene>", "what are the beats of <scene>", "brief for <scene>", "what should this scene be", "rough beats", "talk it through before we make anything".
---

# Scene beats (BadCode)

> **Story context (2026-11-17 context reset):** a story's `badcode.md` is the first file to read and the whole of what
> applies to it. Where this skill says "the story's `look.md` / `sound.md`", read `badcode.md` first and open those only
> for a detail it points to. Examples in this skill or its docs that name a story are that story's, never a default.


**Stage 1 of a scene.** Decide what the scene is and make it interesting, in conversation, before any
image is made. The next stage is **`scene-images`**; the whole loop is **`new-scene`**; the film it sits
in is the **`overview-board`**.

## Read first

- `docs/marketing/the-reader.md`: who the work is for. Name the beneficiary (advice, not a gate, since Kai's 2026-10-23 ruling), and never raise automation fear unaimed.
- The story's canon (`docs/stories/<story>/README.md`) and the scenes either side of this one.
- The story's overview board (`docs/stories/<story>/timelines.json`): this part's row and its `beat` are the starting sentence.
- **`story-craft`**: the sentence, but/therefore, every beat a step.

## The interview

This works like planning a feature: a back-and-forth, **one or two questions at a time**, never a
questionnaire. Kai often talks in long voice notes, so pull the decisions out of them and play them back.

Settle these before anything is generated:

1. **Where it sits.** Which film, between which scenes, and how long? Is the music fixed? If so, cut points follow the track: note the drop timecodes and the BPM (a beat is 60/BPM seconds).
2. **The one sentence.** What does this scene *argue*? Who benefits, by name or by role? (the-reader rules)
3. **The steps.** The rough sequence of what we see, each step changing something (but/therefore). Write the ending first. **Jack and Kai write the jokes** (`docs/rules/working.md`): a beat says what to joke about and what it must convey; the joke line and the punchline stay blank for them. Never draft one unless one of them asks.
4. **What makes it interesting.** Push past the first idea. For every beat, offer one bolder alternative: a different angle, a reveal, scale against a single human, a callback, or whatever the story's `look.md` makes a rule. Kai's best notes have come from contrast: a change of scale, of light, or of where the camera stands.
5. **Cast.** Which characters recur from elsewhere in the story? Find their canonical reference image and their Flow Character, if one exists (`flow_list_characters`). One reference per character, always the same one: the story's `look.md` §Cast names it.
6. **Look and sound.** Read the story's `look.md` and `sound.md` (`docs/stories/STYLE.md`) first; there is no house style. If the story's look is LOCKED, the scene uses it, or names a deliberate break and why. If it is EMPTY, stop and run `story-style` for the whole story first. If it is EXPLORING, list the genuinely different looks worth trying as filters on the board (the mood board is where the story's look gets found, via `variations`). Same for the music and voices the scene needs.
   **Start the look from real photos** (Kai and Jack, 2026-11-13): ask for a few words per beat, run `python3 scripts/scene/unsplash-refs.py <scene-dir> "<words>" …`, publish the picks page it makes (`build-picks.py`), and put the picked photo in `look.md` § Anchors and the scene's `reference/`. A photo Kai or Jack pastes in counts the same. The photo is a reference, never a frame of the film, and the clean-room writers decide whether to attach it or describe it.
   **Unsplash inspiration, not a frame** (Kai, 2026-12-02, after a page of woodland campfires for a Waitrose car park camp: "Unsplash is never going to have the picture that we actually need"). On the page each row asks, per photo, what it is for: **the look** (colour, light, grain), **the layout** (where things are, where the camera stands) or **both**; or, with no photo, **use the story's own** (its locked look or its own frames, which `--film label=image` puts in the row beside the photos) or **search again** (the note says for what; rerun with `--add --new-round`). Read `use` and `instead` from the dumped picks and brief the writers with only that part of the photo. A place the story already shows is referenced by its own frames first. The page runs locally: `http://localhost:8765/p/<story>/<scene>/refs-picks/` (no upload).
7. **What exists.** Clips or stills already on the timeline that stay, or that must be beaten (they go in `existing` as dashed cards).

## Output

- `docs/stories/<story>/scenes/<scene>/brief.md`: the sentence, the beats with timecodes, the cast with
  reference paths, the look, and what is kept.
- `scene.json`: the format is in **`new-scene`** ("Where things live"). Set `beats`, `styles`, `looks`,
  `existing`, `media` and `flow_project` here.
- **The overview board:** if the scene has no row in `timelines.json` yet, add one with its `beat` and
  `"scene": "scenes/<scene>"`, state `beats agreed`; rebuild and republish (the `overview-board` skill).

Play it back in plain words and get Kai's "yes" before `scene-images`.
