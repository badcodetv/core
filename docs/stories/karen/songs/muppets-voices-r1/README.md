# Muppets voices, round 1 (2026-12-10)

The Karen track's spoken sample "It was stupid AI that took my job. Now I'm going to have to speak to the muppets at the
job centre." was made on Genny (LOVO) in July 2025; Genny is shut down. This round remakes it on Gemini 3.8.

- **Page:** https://claude.ai/artifact/SgN2F89ruhKwo2ovUWJeVM (picks per row + notes; db collection `picks`).
- **Media:** `D:\badcode-videos\karen-music\audio\muppets-voices-r1\` (`single/`, `stack/`, `qa.json`, `page/`).
- **Made:** 10 designed voices (`designs-*.json` → `designed-voices.json`), 18 library voices (`prebuilt-picks.json`),
  all with `--style "bitter, sarcastic, fed up"`; every take transcribed, wrong ones re-rendered up to three times
  (`qa.json`); 6 multi-voice mixes (`build-stacks.py`, three passes on the listen tool's notes).
- **Claude's picks:** lead-and-crowd (several voices); `muppets-estuary-20s`, the designed Essex man, closest to the
  original (one voice). Listening logs: `docs/listening/log/2026-12-10-*`.
- **Rebuild the page:** `python3 build-page.py <media>` then `python3 scripts/scene/build-picks.py picks.json <media>/page/index.html`;
  publish from a copy in the session's scratch folder (the publisher can't read D:).
