# Brief: a short film's ending, round 1 (common to every writer)

You write prompts for Google Flow's Nano Banana 2 (stills, 16:9). Each prompt is sent as an EDIT: the images your shot
brief lists are attached as references, and the prompt says how to use each one. Read ONLY the files named in your task.
Research the web freely for how the real thing looks.

## The story in plain facts
Tarquin, a rich London private-equity boss (his firm buys up empty social housing), took a drug at a retreat and
woke five years in the future, in 2031, inside the tent of Bob, a homeless man who lives in a supermarket car park.
In 2031 almost everyone has lost their job to machines; the car park is now a camp of tents round fire barrels.
Bob finds him, they become mates, Tarquin falls asleep in Bob's tent and wakes back in 2026 in his own penthouse.
He checks the date, quits his job, and drives to the car park to ask Bob to come and live with him.

## People
- **Tarquin**: `tarquin-sheet.jpg` is his face and build. In 2031 he wears what he wears in `r3-tent-sit.jpg`
  (dark jacket over a grey hoodie). In 2026 (penthouse, street, office) he is clean, groomed, expensive casual.
- **Bob**: `bob-sheet.jpg` is his face, build and clothes (a weathered man in his fifties who has slept rough for years).
- When a reference image carries a person, call him "the man from the <name> reference image"; do not describe his face.

## Where everything is
Read `geometry.md`. Write those positions as plain physical facts.

## The look: one line
A hyper-realistic documentary press photograph on 35mm film: fine natural grain, muted cool-neutral colour, flat
overcast or motivated light, no lens flares, a calm observational eye.

## Rules for every prompt
- One paragraph, your own words, under ~200 words. Compose for a 16:9 frame.
- Faces are ordinary and underplayed: real skin, pores, stubble; small expressions, never the wide-eyed or tearful
  "movie" face. Gritty and real, never clean, glossy or cartoon-like.
- Warm light only from fire (2031) or not at all; 2026 is flat grey daylight.
- Describe only what should be in the picture; never name the thing to leave out.
- No real person's name. No readable text except what your shot brief allows.
- End every prompt with "Thanks."

## Output
Write a JSON array of {"id","beat","look","refs","prompt"} to the file your shot brief names. `refs` lists the
attached file names (max 3) in the order the prompt names them. Each option a genuinely different idea: a different
camera position, distance, or moment. Reply with one line per prompt.
