# Karen voices, round 1 (2026-12-10)

Kai: "what I'm really after is a Karen voice … men, male voices make no sense … surely we could design Karen voices."
One line from the 2025 track samples, on 43 women's voices on Gemini 3.8.

- **Page:** https://claude.ai/artifact/FH9gzFEoMWXYAKjihJdtKd (picks per row + notes; db collection `picks`).
- **Media:** `D:\badcode-videos\karen-music\audio\karen-voices-r1\` (`single/`, `qa.json`, `final.json`, `page/`).
- **Voices:** `designs.json` (20 Karen types: the song's Queens alto from `../../sound.md`, nine more American, ten
  British/Irish/Australian; each with a style), `designed-voices.json` (their `voice_…` ids), `prebuilt-picks.json`
  (23 library women, 35-65, 16 accents).
- **How:** `scripts/voice-round.py` (render, transcribe, re-render wrong takes); the listen tool scored each take;
  designed voices at 3 or below were re-directed ("outraged, demanding, sharp", then "indignant, firm, fed up"); the best
  pass per voice is in `final.json`. Research on what a Karen sounds like found no sourced description, only the meme's
  meaning: the traits used are craft, not findings.
- **Claude's pick:** `queens-alto-50s` (9/10). Other 9s: `ohio-40s`, `guildford-50s`, library `en-us-advisor-10`,
  `en-gb-training-9`.
- **Rebuild:** `python3 build-page.py <media>`, `python3 scripts/scene/build-picks.py picks.json <media>/page/index.html`,
  publish from a copy in the session's scratch folder.
