---
title: Google AI Studio — the voice toolkit
engine: gemini-3.8-flash-tts (3.1 preview still runs older locked voices)
built: 2026-09-04
status: 🟢 licence cleared 2026-09-08 — free tier, commercial use, £0, and no training on UK prompts. Strong free engine; the camping narrator went to Hume Octave 2026-09-04, but a second Camping candidate ("Bob", Algenib) was built here 2026-09-08 and is unjudged
---

# Google AI Studio — voice generation

> **What this is:** everything we know about generating **spoken voice** in Google AI Studio,
> kept separate from the story sheets on purpose. The Suno toolkit's counterpart for speech.
> Craft *for a specific narrator* stays in that story's own sheet — e.g.
> [`../stories/camping/narration/voice.md`](../stories/camping/narration/voice.md). **Engine
> behaviour goes here.**
>
> Built 2026-09-04 from Google's own docs plus a live session on Jack's Ultra account.
> Where a claim was only *read*, it is marked ⬜ **unverified**.
>
> **Engine facts vs one narrator's rulings (2026-10-28).** There is no BadCode house voice: a
> story's narrator and character voices live in its `docs/stories/<story>/sound.md`
> ([`STYLE.md`](../stories/STYLE.md)). Most of the RULED sections below (2026-09-04 → 09-09) were
> made on **Camping's narrator**, and the 2026-09-30 takes were **GPOM's robot**: the voice, accent,
> register and Voice Direction they landed on are *that* narrator's, kept here as worked examples.
> What generalises is the engine behaviour under them (`voice_name` owns timbre, ask for an accent
> the vendor advertises, name the place never the phonemes, all four fields vote, chunk and check).

## 🆕 THE ENGINE TODAY (2026-12-10) — read this first

**Kai, 2026-12-10: Gemini is BadCode's voice tool** ("this is absolutely what we should use"). NarrationBox was looked at the
same day and dropped; Genny (LOVO), which made the Karen track's 2025 samples, is shut down. Voice is a core part of the
production stack, so this section is kept current. ✅ = run on our key; ⬜ = read in Google's docs only.

**Models**
- ✅ `gemini-3.8-flash-tts` (the main one) and `gemini-3.8-flash-lite-tts` (cheaper), released 23 Sept 2026. Both returned
  audio on our paid key (`GEMINI_API_KEY`, the webkit-servers project). The 3.1 and 2.5 models are still listed as previews.
- 🔴 `scripts/aistudio-tts.py` still **defaults to 3.1**: pass `--model gemini-3.8-flash-tts`. The default stays until the
  stories whose voices were locked on 3.1 (Karen's narrator `Algenib`) are checked on 3.8.

**Three ways to pick a voice**
1. ✅ **The library: 879 ready-made voices** in `GET /v1beta/voices?page_size=1000` on our key (Google's blog says
   "2,000+"; why we see fewer is unknown). Each has an id (`en-gb-podcaster-1`), accent, gender, pitch, a persona
   ("Customer Support Agent", "Storyteller & Narrator"), a context, and a one-line description with an age
   ("31-year-old Radio Host from Winchester"). English coverage on 10 Dec: en-US 137, en-IN 120, en-GB 117, en-CA 80,
   en-IE 80, en-AU 44, en-NZ 27. UK accents: Winchester 49, Glasgow 16, Newcastle 16, Manchester 16, Bristol 14,
   Liverpool 6, Dublin 80. US: East Coast 31, Northwest 27, Inland Southern 23, Gulf Coast 16, West Coast 17, Midwest 12.
   No London, Essex, Birmingham, Yorkshire or Welsh voice in the library: design those.
   A library id goes straight into `--voice` (`--voice en-gb-podcaster-1`), checked.
2. ✅ **Designed voices:** one or two sentences of permanent traits (age, gender, timbre, a named town, baseline mood) →
   a saved `voice_…` id, kept a year, 200 per project. `scripts/aistudio-voice-design.py` (en-GB, 3.8). The same
   list call returns our own designed voices (121 on 10 Dec), so `display_name` carries a story prefix.
   About 25-40 s per design; run them in the background.
3. ⬜ **Replicated (cloned) voices:** 10-30 s of clean speech **plus a consent recording of the same person** reading
   Google's statement ("I am the owner of this voice and I consent…"). Synthetic or watermarked audio is refused.
   So we can clone Kai, Jack or Tom (with their consent recording), never a voice from another AI service. Google's
   docs say the UK is available on the API; Google's blog says voice replication in AI Studio is not available in the UK.
   Untried.
   ⬜ **Remixing** (change a voice with an instruction, `base_voice`) is in the docs; the blog says "coming soon".

**Directing a line**
- ✅ `--style "bitter, sarcastic, fed up"` (turn-level `speech_metadata.style`): a few words of mood, never age, accent
  or identity (those belong to the voice).
- ⬜ Inline sounds in angle brackets: `<laugh>`, `<sigh>`, `<breath>`, `<short pause>`, `<long pause>` and about 40
  more. `|oh really?|` inside a turn is a backchannel. Two speakers per request with prebuilt voices; designed
  voices need one request per turn.
- ✅ **Words drift.** Over 28 voices of one 21-word line, 16 first takes changed a word: "going to" → "gonna"
  (fine), a swallowed opening ("It was" heard as "He was" / "There was"), "Now" → "and", once "I don't want to".
  Transcribe every take; re-render a wrong one up to three times and keep the best (retakes fixed 7 of the 16; the other 9 kept a swallowed
  opening or a single slip, shown with a warning).

**Casting a character: the Karen round (10 Dec, 43 women, one line)** — ✅ run; scores from the listen tool, a guide only
- **`scripts/voice-round.py`** runs a round: every voice renders the line, every take is transcribed, a wrong one is
  re-rendered up to twice more and the best kept (`qa.json`). Then compile the takes into one numbered file and ask
  `listen_describe` to score each one: one call scores 20+ takes.
- **Soft directions come out sad.** "weary, tutting", "sweet as poison", "measured, formal", "smiling through gritted
  teeth" read as tired, tearful or flat (2-3/10). The same voices re-run with **"outraged, demanding, sharp"** went
  3→9, 2→8, 2→8. Put the character in the design sentence and keep the style short and active.
- 🔴 **Google's safety filter refused two voice designs** with "flagged by safety policies": both contained the word
  "entitled" (guess: that word is the trigger). "relaxed, breezy, confident" and "breezy and self-assured" passed.
  `aistudio-voice-design.py` now skips a refused design and carries on (it used to stop the batch).
- ⬜ **A British word may pull the accent.** The listener heard several American designs say "Waitrose" in an English
  accent, and heard the Texas design as posh English. Untested: try the same voice on a line without a British word.
- Library voices do well with one shared style ("entitled, indignant, demanding" is fine as a *style*): 23 of 23
  right first or second take; designed voices vary more.

**Money and limits** (⬜ Google's price page, 10 Dec)
- 3.8 Flash: about **$0.0135 a minute** of audio until 31 Dec 2026, **double from 1 Jan 2027** ($9 → $18 per million
  output tokens; audio is 25 tokens a second). Flash-Lite about two-thirds of that. Batch/Flex half price.
- Up to 8,192 input tokens and about 11 minutes of audio per request. Every take carries a SynthID watermark.

**Multi-voice lines (the Karen muppets round, 10 Dec)** — ✅ checked by ear with the listen tool
- **Works:** a two-hander (one person a sentence, 9/10) and lead-and-crowd (one voice, the crowd fading in at 40% under
  the punchline, 8.5-9/10). A relay (a person per phrase) works once each piece is loudness-matched (8/10).
- **Doesn't:** many TTS voices saying the line in unison phase and smear, even staggered 0.1-0.6 s (6 voices 4/10,
  10 voices 6/10). A real crowd needs real timing differences, not offsets.
- 🔴 faster-whisper reads a raw numpy array as **16 kHz**. Pass 24 kHz audio and every word time is 1.5x late (the
  relay's first pass cut words in half). Resample to 16 kHz, or pass the file path.
- The builder: `docs/stories/karen/songs/muppets-voices-r1/build-stacks.py`.

## 🔑 THE HEADLINE (2026-09-04) — it is the first engine that does not sound like AI

**Jack, on the first take: *"The accent is wrong but it sounds like a normal person, not AI."***

🔑 **That is a first.** Read [`../stories/camping/narration/voice.md`](../stories/camping/narration/voice.md)
end to end and the recurring complaint is never "the accent is wrong" — it is **"every free AI voice
is awful."** Suno sang. ElevenLabs Voice Design averaged to the default. MiniMax went American.
Local cloners were rejected by ear as synthetic. **Gemini 3.1 Flash TTS cleared the slop bar on
attempt one, with the accent still unsolved.**

**So the ranking flips.** Accent is a *steering* problem and this file is about steering. Sounding
human is an *engine* property and no amount of prompting buys it. **We now have the hard half.**

🔴 **Open problem:** the accent. Two levers, in order — the **voice library's Accent filter**
(copy an accent) before **Voice Direction prose** (invent one). `voice.md`'s standing finding
still governs: *every route that works COPIES an accent; none invent one.*

## ✅ THE VOICE LANDED (2026-09-04, Camping's narrator) — Jack: *"that worked"*

The configuration that landed Camping's narrator after five rewrites (voice, boxes, settings) is
Camping's, and lives in [`../stories/camping/sound.md`](../stories/camping/sound.md) (moved 2026-11-17).
A story's own voice comes from its `badcode.md` and `voice-casting`. What generalises is the engine lesson:

🔑 **What actually fixed it, in order of contribution:**

1. **Google's headed structure** — `# AUDIO PROFILE` / `### DIRECTOR'S NOTES` with `Style / Accent /
   Pace` sub-headings, not flowing prose. This is the shape their own worked example uses.
2. **The box audit** — no field left accent-neutral. The town went into the Scene, the accent into
   the casting blurb.
3. **`deep` restated as pitch** rather than as an archetype, so it stopped cancelling `never boomy`.
4. **One name across every field.**

⚠️ **Not needed in the end:** the Accent filter, Voice Design, billing, or a cloned reference.
**Prose won on this engine** — the first time in the whole narration investigation that it has.

## 🔴 RULED 2026-09-04 — "too northern and weird… boring". Three causes, all mine.

**Jack, on the full pass: *"he is too northern and weird, make his voice better, clearer and less
boring."*** ✅ **All three trace to specific clauses, and two of them contradict the brief.**

| Complaint | Cause | Fix |
|---|---|---|
| 🔴 **"Too northern"** — twice now | The **phonetic articulation stack**: *swallowed consonants, dropped T's and dropped H's, hard flat vowels drawn out and drooping*. Spelling out phonemes produces an **impression of an accent**, not a man who has one | **Name the region, delete the phonetics.** The accent is background, not a feature |
| 🔴 **"Weird"** | *"He speaks through his nose, chin lifted, jaw pushed forward"* — a nasal/adenoidal placement instruction, imported from the Suno rounds where it was fighting a music model | **Delete the placement clause entirely** |
| 🔴 **"Not clear"** | *Swallowed consonants* and *dropped H's* are literally instructions to articulate badly, and they were sitting next to a request for grit | **Ask for clear articulation.** Accent and diction are separate axes |
| 🔴 **"Boring"** | 🔑 **A stack of flattening instructions:** `bored` · `unhurried` · `130 words per minute` · `he leaves gaps and does not rush to fill them` · `never getting louder and never getting quieter`. That is a recipe for monotone, and `suno-narration.md` §4b caught the same class of bug at round 5 | See below |

### 🔑 The brief was there all along, and I drifted from it

[`../stories/camping/narration-brief.md`](../stories/camping/narration-brief.md) specifies:

> **Baseline `{FLAT}`** — certain, dry, **administrative**. The narrator knows how this ends.
> **One `{WARM}` crack, spent once.** **~155 words/minute**, *"and an **authoritative** voice sits
> under it."*

| The brief says | I was directing |
|---|---|
| **~155 wpm** | **130 wpm** — 16% slower than canon |
| **Authoritative** | **Bored** |
| **One warm crack** | No warmth anywhere |

🔑 **`bored` is not the same word as `dry`, and the difference is the whole problem.** Deadpan works
through **timing and contrast**, not through absence of energy. [`../voice.md`](../voice.md) is
explicit: *"overtly sarcastic, dark humour, **total authority**… nurturing underneath the snark."*
**A narrator who cannot be bothered is not the narrator `voice.md` describes.** He is enjoying this; he simply
will not admit it.

## 🔴 FOUND 2026-11-17 — a director's NOTE passed as a profile is read aloud

`scripts/aistudio-tts.py` takes two shapes of voice file. A short director's note (`Accent:` / `Style:` / `Pace:`,
the Bank Robbery recipe) must be passed with **`--note`**; a full audio profile (`# Audio Profile` / `## Scene:`)
goes in without it. Priority Lane's minister note went in without `--note`, and the take ended with the voice reading
part of the note aloud ("…fetch Andrew. Nothing plummy or put on"). Re-run with `--note`, the take was clean.
**Check:** transcribe every new take (`scripts/transcribe.py`) and diff it with the script before it goes in a cut.

## Where this lane sits

| Lane | What it is | Verdict |
| --- | --- | --- |
| **A real human reading it** | Jack, Kai, or £40–60 on Fiverr | 🥇 Still the highest-fidelity answer. `voice.md` has recommended it four times |
| 🆕 **Google AI Studio (this file)** | Prompt-to-voice + a large voice library, free on the Ultra account | 🥈 **Best synthetic result we have had.** Human-sounding out of the box; accent unproven |
| ElevenLabs | Voice Design + Text to Speech | 🔴 **Abandoned 2026-09-03** — could not hold the accent, and the free tier grants no commercial rights |
| Suno | Music generator asked to talk | 🔴 Closed — **Suno cannot make silence.** Fourteen rounds bought a voice, not a narration engine |
| Local clone (Chatterbox / Qwen3-TTS) | Clone the approved Suno take on the 4070 | 🟡 Still viable, still needs a clean reference clip, still rejected by ear once |

## 🆕 CHECK 2026-11-13: "the voices were way better before, now uncanny valley" (Jack)

- ✅ **Our renders did not change model.** All 861+ provenance cards (Karen, Bank Robbery, Priority Lane) say
  `gemini-3.1-flash-tts-preview`, the same model that made the voices Jack liked.
- 🔴 **That model shuts down on 2026-11-17.** Google's
  [deprecations page](https://ai.google.dev/gemini-api/docs/deprecations) retires `gemini-3.1-flash-tts-preview`
  (and the 2.5 preview TTS models) and names `gemini-3.8-flash-tts` / `gemini-3.8-flash-lite-tts` as the replacements
  ([Firebase](https://firebase.google.com/docs/ai-logic/generate-speech) gives the same date). `scripts/aistudio-tts.py` and
  the other scripts that hard-code the 3.1 string will stop working then. Moving to 3.8 is owed, and it needs a
  test by ear first, because 3.8 has no British accent filter and Voice Design is paid-tier (see the 2026-10-03 note).
- ⬜ **Unverified: whether Google changed 3.1 quietly before the shutdown.** We found no report of a
  redirect or a re-tune. The known 3.1 faults are older: the voice identity drifts between requests
  ([forum](https://discuss.ai.google.dev/t/gemini-3-1-flash-tts-preview-voice-identity-changes-between-separate-requests/179498)),
  and quality falls apart past about 60 s ([ttsaudit](https://ttsaudit.com/blog/gemini-3-1-flash-tts-long-form-quality)).
- ⬜ **Suspects on our side, untested:**
  1. **The web page defaults to 3.8** (since 2026-09-23). A take made by hand in the browser without checking
     the model picker is a 3.8 take, not a 3.1 take.
  2. **The voice resets on its own** in the web page (seen 2026-10-03). Check Speaker settings → **Current**.
  3. **The profiles got heavier.** Jack's best pick (3 Oct, Money For Something's narrator) was a voice name plus the Accent setting with **every
     other box empty** (the recipe is in `../stories/magic-money-tree/sound.md`). Priority Lane's casting profiles run 58–69 words over several fields. Google's own advice
     is not to overspecify.
- **The fair test:** render one Priority Lane line twice, once with the old 3 Oct recipe (voice + accent, nothing else)
  and once with the Priority Lane profile, and Jack picks blind. If the bare one wins, the cause is prompting; if both
  sound uncanny, it is the engine.

## 🆕 UPDATE 2026-10-03 — the page changed, and the speech page CAN be driven from code

Observed live on Jack's Ultra login, driving the logged-in Chrome over CDP (Money For Something
narrator audition). Everything here is ✅ seen unless marked.

- **The default model is now `gemini-3.8-flash-tts`** (released 23 Sep 2026). Its voice library says
  **2,000+ voices** with new names (Fola, Bodi, Lumi…). Filters: Language, Gender, Pitch, Style,
  Use case. 🔴 **No Accent filter, the only English is "English (US)", and searching `British`
  finds nothing.** The "5,000 voices with an Accent filter" described below is gone.
- **Voice Design on 3.8 is paid-tier:** *"Voice Design runs on the paid tier. Link a paid API key
  to continue"*, ending at **Set up billing**. Not clicked. A stop gate, Kai's call.
- **`gemini-3.1-flash-tts-preview` is still in the model picker** (Audio tab) and still has the
  Composer. Its voice list is the **30 prebuilt voices only**.
- **The Accent dropdown has eight options:** Neutral, American (Gen), American (Valley),
  American (South), **British (RP)**, **British (Brixton)**, Transatlantic, Australian. <!-- style-lint: ok (engine fact: the dropdown's options) -->
- 🔑 **The dropdown is prose, not a parameter.** The request sent with only the Accent set is:
  `Read the following transcript based on the director's note.\n\n# Director's note\nAccent: British (Brixton).\n\n## Transcript:\n<words>`. <!-- style-lint: ok (engine fact: the request the page sends) -->
  So `scripts/aistudio-tts.py` can reproduce it exactly with that string as the profile.
- 🔑 **Generation works from the CDP-attached browser on this page.** The 403 recorded for the chat
  page in [`../listening/automation.md`](../listening/automation.md) Trap 4b did not fire here:
  every `GenerateContent` returned 200.
- **How to drive it:** after the first Run, the **Run button stays `aria-disabled`** (cause
  unknown). The per-block **Preview this block** button keeps generating. It only appears on
  hover, so hover the textarea and click with `force`; while audio plays it is relabelled
  **Stop preview**, so wait for it to revert.
- **Getting the audio:** the Download button worked once, then Chrome saved nothing (no download
  event). Instead read the `GenerateContent` response body: it carries
  `"audio/l16; rate=24000; channels=1","<base64>"` chunks; concatenate, decode, wrap as WAV.
- 🔴 **The voice resets on its own.** Later the same day the page showed **Achird** while the
  Accent menu still read British (Brixton) (Money For Something audition). Open Speaker settings and check the voice marked
  **Current** before every session; `scripts/ai-studio/.tmp/render.mjs` does this and then
  renders a list of lines (11 of 11 returned complete audio on the first go, 1.4s to 8.6s).
- ✅ **Judged by Jack, 3 October, for Money For Something's narrator:** of five takes (two voices x two accents, plus
  one more), the pick had **every other box empty**: a voice name and the Accent setting only. Which voice and
  accent is that story's, in `../stories/magic-money-tree/sound.md`. One line only; not yet tested on a second line.

## 🆕 READ 2026-10-19 — Voice Design on 3.8 is in the API, and it changes how to prompt

⬜ **Read, not tried.** From Google's [Voice design guide](https://ai.google.dev/gemini-api/docs/voice-design),
the [3.8 model card](https://ai.google.dev/gemini-api/docs/models/gemini-3.8-flash-tts) and
[Philipp Schmid's walkthrough](https://www.philschmid.de/gemini-3-8-tts):

- `POST /v1beta/voices` with `type: "prompted"`, `gender`, `language_code`, `display_name` and
  `prompted.input` (the description) makes a **saved voice** (`store: true`, kept one year, 200 per
  project). The response carries a preview (`sample_audio`, base64 WAV).
- **The description is one or two sentences of permanent traits:** age, gender, timbre, regional
  accent, baseline delivery. Google: contradictory or long paragraphs do worse. Google's examples:
  *"A warm, thoughtful astronomer in his late 60s with a gentle British accent, speaking with quiet
  wonder."*
- **Per-line emotion goes in `speech_metadata.style`** at generation time ("whispered urgently"),
  not in the description. Google: replace long Audio Profile / Director's Notes blocks with a designed
  voice and short or empty style strings; long profiles now cause drift.
- **Inline sound events use angle brackets** on 3.8 (`<laugh>`, `<short pause>`), and everything in
  the input text is spoken.
- 🔴 Still a stop gate in the UI (3 Oct: "Link a paid API key"). The API path would bill Kai's paid
  project. First use: Karen's narrator, [`../stories/karen/narration/voice.md`](../stories/karen/narration/voice.md).

## 💳 UPDATE 2026-09-30 — we now use a PAID key (Kai's call)

- Kai: *"it's excellent"* — so `GEMINI_API_KEY` in `.env` is now a key from the **WebKit Servers** Google Cloud project (billing attached; AI Studio → Create API key → *Import project*). The old free key is kept as `GEMINI_API_KEY_FREE`.
- The 10-a-day free cap no longer applies. The "never set up billing" rows below describe the free-tier era.
- 🔴 **Long takes truncate.** GPOM robot, 192 words: 1 of 6 single takes complete (81.8s), the rest 21–46s. Pieces of ~55–100 words did better. The likely cause is already documented below: `scripts/aistudio-tts.py` streams (`generate_content_stream`), which Google has confirmed truncates past ~60–70s. **Switching to non-streaming `generate_content` is owed.**

## Access and money — nobody is being charged

| Question | Answer |
| --- | --- |
| Do we have access? | ✅ Yes. UK is a supported region; any Google account, 18+ |
| Which account | **The Ultra account** (`jacktttt330@…`) — the same one Flow runs on |
| Cost of the AI Studio UI | ✅ **"Google AI Studio usage is free of charge in all available regions"** |
| What Ultra adds | Raised AI Studio quota (Pro/Ultra benefit, April 2026) — **web UI only, not API keys** |
| Also included, likely unclaimed | 💰 **$100/month Google Cloud credits** for Ultra ($10 for Pro), folded in 27 Jan 2026 |
| 🔑 How to be certain nothing bills | `aistudio.google.com/apikey` → **Billing Tier** column. **"Free tier / Set up billing"** means no billing account is attached and nothing can be charged. ✅ Confirmed on our key 2026-09-04 |
| ⚠️ Tokens ≠ money | The token panel is a **quota/context** meter. On a free-tier key, exhausting it returns `429`, never an invoice |
| 🔴 The one way to start paying | Clicking **"Set up billing."** Don't |
| Data terms on the free tier | ✅ **CORRECTED 2026-09-08 — this row used to be wrong for us.** The training/human-review clause has a regional carve-out: *"If you're in the European Economic Area, Switzerland, or the **United Kingdom**, the terms under 'How Google uses Your Data' in **'Paid Services' apply to all Services, including Google AI Studio and unpaid quota** in the Gemini API, even though they are offered free of charge."* **We are in the UK, so the free tier does not feed training and a billing account buys us nothing on this axis.** Outside the UK/EEA/CH the old row stands |


## ✅ THE LICENCE — checked 2026-09-08. Free tier, commercial use, £0

🥇 **This is the one engine whose free tier we may actually ship.** ElevenLabs and Hume both bar
commercial use on their free plans; Google does not. Quoted from Google's own terms so nobody
re-derives it:

| Question | Answer | The words |
|---|---|---|
| **Commercial use on the free tier?** | ✅ **Yes** | No non-commercial restriction exists. The only use restriction reads *"for developers building with Google AI models for **professional or business purposes**, not for consumer use"* — pointing towards business use, not away |
| **Who owns the output?** | ✅ **Not Google** | *"**Google won't claim ownership over that content.**"* |
| **Exclusive?** | ⚠️ **No** | *"Google may generate the same or similar content for others and… we reserve all rights to do so"* |
| **Attribution?** | 🟡 **Defers to law** | *"you'll comply with applicable law… **which may require the provision of attribution to your users**"*. [`using-ai.md`](../using-ai.md) is stricter than this already |
| **Training on our prompts?** | ✅ **Not in the UK** | the EEA/CH/UK carve-out above |

### 🔴 SynthID — every take is watermarked, and the mark survives the edit

**Google states all Gemini 3.1 Flash TTS audio carries an imperceptible SynthID watermark**, and
that it is built to survive **trimming, noise, compression, cropping and filtering**. Anyone can
check by uploading the clip to Gemini and asking.

🔑 **This is not a problem for us and it is worth saying why.** Our position is already published:
[`using-ai.md`](../using-ai.md) carries a two-layer disclosure that says we make the work with AI.
A detectable watermark is **consistent with the honest account**. 🔴 **Do not plan around removing
it** — it survives the edit, and trying would put us on the wrong side of our own page.

### ⚠️ Preview, not GA

`gemini-3.1-flash-tts-preview` is labelled **Preview** in Google's docs. ⬜ **Unverified** whether
pre-GA contract terms (no SLA, may change or be withdrawn) attach on the AI Studio surface — that
language lives in Google Cloud's Service Specific Terms, which is a different product. **Either way
the practical rule is the same: render and archive the WAVs. Do not assume a voice will still exist
in three months.**

## The UI map — observed live 2026-09-04

**URL:** `aistudio.google.com/generate-speech` · **Model:** `gemini-3.1-flash-tts-preview`

💻 **There is an API route, and it is in the repo:** [`scripts/aistudio-tts.py`](../../scripts/aistudio-tts.py) — AI Studio's own **Get code** export, cleaned up. ✅ **The export proves the config**: `temperature 1`, `response_modalities: ["audio"]`, `PrebuiltVoiceConfig(voice_name=…)`, and audio returns as **`audio/L16;rate=24000`, mono**. 🔴 **The export has four faults** — one file per streamed chunk, the Transcript field holding the profile, mono output (the Premiere trap), and a literal `ENTER_FILE_NAME_0`. All four are fixed in the script. ✅ **API path PROVEN 2026-09-30** (GPOM scene 4 robot, 5 takes). 🔴 **Pin `google-genai<2`** (2026-11-06: google-genai 3.0 sends `speechConfig` in a shape the API rejects, 400 "Unknown name speechConfig"; every take failed). Run it as `set -a; . ./.env; set +a; uv run -q --with "google-genai<2" python3 scripts/aistudio-tts.py <transcript> <out.wav> --profile <p.md> --voice <Name>`. 🔴 **Free-tier limits: 3 requests per minute AND 10 requests per DAY per model** (both 429 `RESOURCE_EXHAUSTED`; the daily one names `GenerateRequestsPerDayPerProjectPerModel-FreeTier`, quota 10 — hit 2026-09-30 after 12 calls incl. failures). Budget a day's takes; failed and truncated calls count. Past the cap: the AI Studio web UI by hand (Ultra raises the **web** quota, not the API's), or wait for the reset (midnight Pacific). ⚠️ One take in five came back truncated (6s of a ~17s script): check every take's length and re-run a short one.
(Run settings → the model card). Left sidebar → Playground.

⚠️ **Blog write-ups describe a different, older screen.** Trust this map, or a screenshot, over
anything found on the web — including Google's own docs, which describe the API, not the UI.

### Two modes, top right

| Mode | Use |
| --- | --- |
| **Text** | One box. Fine for a quick test |
| 🥇 **Composer** | The real workspace: Scene, Sample Context, and per-speaker speech blocks. **Use this** |

### 🔑 The handover convention — every block is labelled with its field

**Standing rule, set 2026-09-04:** any paste block handed over for this engine carries its
destination as a heading — `→ VOICE DIRECTION`, `→ SCENE`, `→ SAMPLE CONTEXT`, `→ TRANSCRIPT`.
Never a bare block.

| Heading | Where it goes | What belongs there |
|---|---|---|
| **→ VOICE DIRECTION** | Right panel → the voice chip → **Speaker settings** → the top box | **Who the speaker is.** Accent, timbre, attitude, pace. The load-bearing field |
| **→ SCENE** | Composer, top of the page | **Where he is and how it was recorded.** Room and microphone only |
| **→ SAMPLE CONTEXT** | Composer, under Scene | **A one-line casting blurb** — what this voice gets hired for. Not direction |
| **→ TRANSCRIPT** | The speech block labelled `Speaker 1 — <voice>` | **The words, plus inline tags.** The only text that is spoken aloud |
| **→ VOICE** | Speaker settings → **Voice** / Search 5,000+ voices | A voice name, or a filter path |
| **→ TEMPERATURE** | Run settings → **Model settings** | A number. Default 1 |

🔴 **There is no "Director's Notes" field, and there is no "Audio Profile" field.** Google's
four-part structure is a way to organise **one prompt document**, not four inputs — in the API it
is a single string. The Composer surfaces **Scene** and **Sample Context** as their own boxes and
folds **Audio Profile + Director's Notes into VOICE DIRECTION**. Google's own wording: *"cast
characters using unique Audio Profiles, then specify Director's Notes to **toggle** pace, tone and
accent"* — 🔑 **the Style / Pace / Accent dropdowns beside the box are the Director's Notes, exposed
as controls.**

🔁 **The alternative, worth one A/B:** switch to **Text** mode (top right) and paste Google's whole
markdown document — `# AUDIO PROFILE`, `## THE SCENE`, `### DIRECTOR'S NOTES`, `### SAMPLE CONTEXT`,
`#### TRANSCRIPT` — as a single prompt. ⬜ **Untested.** That is the exact shape of their worked
example, and the Composer may be splitting it in ways the model was not tuned for.

🔴 **Nothing else is ever spoken.** Wrapper lines (`SCRIPT TO READ:`), wrapping quotes and a
trailing `Thanks.` all get read aloud if they land in the transcript box. The *"end every prompt
with Thanks"* rule belongs to **Flow** and has no place here.

### Composer fields — and what actually belongs in each

| Field | Google's definition | What we put there |
| --- | --- | --- |
| **Scene** | *"the physical environment and emotional vibe"* | The room and the mood. Short. ⚠️ See the reverb trap below |
| **Sample Context** | *"a contextual starting point, so your virtual actor enters the scene naturally"* | A one-line **casting blurb** — what this voice is typically hired for. 🔴 **Not the direction.** Ours was in here at first and it was the wrong field |
| **Speech block** (`Speaker 1 — <voice>`) | The transcript | The words only, plus inline tags |
| **+ Add speech block** | — | Second speaker, or a deliberate hard break between passages |

### Speaker settings (right panel → the voice chip)

| Control | Notes |
| --- | --- |
| 🔑 **VOICE DIRECTION** | *"Describe the voice persona."* **The load-bearing field.** Persona + accent + style + pace go here |
| **Style / Pace / Accent** dropdowns | Presets sitting beside the box. ⬜ Unverified whether they beat writing the same thing in prose. Google's own rule says **specific beats generic**, so prose with a place name is the safer bet |
| 🔑 **Voice** — *"Search 5,000+ voices"* | Filters: **Language · Accent · Gender · Age · Style · Use case**. Groups seen: *Featured* (Charon, Kore, Puck), *Studio classics* (Achernar, Achird, Algenib…), *Narration* (Alnilam…) <!-- style-lint: ok (engine fact: UI catalogue) --> |
| 🥇 **+ New voice** | ✅ **Opened 2026-09-04 — it is Voice Design *and* cloning.** See "the copy route" below. This is the most important control on the screen |

🔴 **The 5,000-voice library is bigger than anything documented.** Every write-up and Google's own
API docs say **30 prebuilt voices** (Zephyr, Puck, Charon, Kore … Sulafat). <!-- style-lint: ok (engine fact: catalogue) --> The UI says 5,000+ with
an **Accent filter**. **The UI is the truth; the docs describe the API.** This is the single most
valuable thing on the screen and no article mentions it.

### Run settings

- **Model settings** contains **Temperature only** (default 1). 🔴 **No voice picker lives here** —
  the voice is on the speaker chip.
- **Get code** exports the session as an API call. ⚠️ That path is billed separately and gets **no**
  Ultra benefit.

## The prompt structure — Google's own four parts

Google's worked example ("Jaz R.", a Brixton radio DJ) maps 1:1 onto the Composer fields: <!-- style-lint: ok (engine fact: Google's own example) -->

| Part | Definition, verbatim |
| --- | --- |
| **Audio Profile** | *"Briefly describe the persona of the character"* — name, role, archetype |
| **Scene** | *"location, mood, and environmental details that establish the tone and vibe"* |
| **Director's Notes** | *"specific performance guidance"* — **Style, Pacing, Accent** |
| **Sample Context** | *"helps the model enter the scene you set up naturally"* |
| **Transcript** | the spoken words, with inline tags |

### The three rules that matter

1. 🔑 **Be specific about accent, geographically.** Google: *"British English accent as heard in
   Croydon, England"* beats *"British accent."* **Name a town, never a nationality.**
2. ⚠️ **Do not overspecify.** *"You don't need to describe everything, the model will fill in the
   gaps."* Over-direction reduces naturalness — which is the exact quality we just won.
3. **Keep script and direction coherent.** A persona that contradicts the words fights the read.

## 🎭 The unnamed-reference technique — carried over, and it still applies

`voice.md`'s rule stands on this engine: **name a real person to yourself, never to the engine.**
*"Cloning-of-real-people filters trip on names, and descriptive traits steer better anyway."*
The camping brief is already built this way — the O2 voiceover for the throat, the gravel-baritone
comedic lead for the smirk, **neither ever named in a prompt**.

### Worked example: a three-reference narrator profile (Camping's "Gaz M.", 2026-09-04)

> **Camping's narrator, not a template voice.** The full paste-ready profile ("Gaz M.", Salford,
> the smirk, the grain), its three unnamed references and the Sheffield-not-Manchester call now
> live with the story: [`../stories/camping/sound.md`](../stories/camping/sound.md) § Narration
> (moved 2026-10-29). What generalises is the shape, below.

🔑 **Three references, three jobs — keep them separate.** `voice.md`'s two-way rule (*"one gives
the throat, the other gives the smirk"*) extends: one reference for **timbre and timing**, one for
the **attitude**, one for the **accent and warmth**. Ask for all three at once as a blur of
adjectives and you get a bad impression of one of them. **Never put a real name in the box.**

🔴 **A broad articulation stack reads as an impression.** Spelling an accent out as nasal,
adenoidal, snarled-through-the-nose came back **too northern** on Camping (2026-09-04): a milder
accent of the same region carried the class without the caricature.

🔑 **Write it in Google's own headed shape**, not flowing prose — the Jaz R. example is markdown
sections with `Style / Accent / Pace` sub-bullets and a **named persona**, and that structure is
the part of the documented method we had not used.

**→ VOICE DIRECTION** (shape only; every `<…>` comes from the story's `sound.md`)

```
# AUDIO PROFILE: <persona name>
## "<one-line tagline>"

<Who they are, in two sentences: age, background, how they talk to you.>

### DIRECTOR'S NOTES

Style:
* <attitude>
* <how the jokes are delivered>
* <the grain of the voice, and what it is never>
* <placement: how the head and jaw sit>

Accent: <persona> is from <place>. <one mild accent clause>. Never <the accents it must not drift to>.

Pace: <pace in plain words>. <how the pitch moves inside a sentence>.
```

**→ SCENE** — where it is recorded and how close the mic is. **→ SAMPLE CONTEXT** — what kind of
work this voice is hired for. (Camping's own boxes are in its `sound.md`.)

### 🔴 Clauses Camping's Suno narration rounds ruled OUT (Camping's narrator)

| Do not write | Why | Source |
|---|---|---|
| **"almost no pitch movement" / "flat" / "level"** | Produced an outright **monotone** at round 5. The target is the opposite: *"his pitch swoops up inside a sentence and drops away at the end"* | `suno-narration.md` §4b |
| **"mouth barely opening"** | Physically contradicts *"vowels drawn out and bent"*, and both are articulation clauses — the strongest lever we have. Two of them cancel | Round 19 |
| **"in his fifties"** | Round 19 settled on **forties** | Round 19 |

⚠️ **Try the Accent filter first anyway.** Filtering the 5,000-voice library to the accent the story's
`sound.md` asks for **copies** an accent; prose **invents** one. Every previous engine
in this investigation failed at inventing.

## 🔴 FOUND 2026-09-04 — Voice Direction has a ceiling, and it is the accent

**Jack, after four rewrites: *"it didn't change the voice much."*** ✅ **That is documented
behaviour, not a wording failure.**

| Finding | Source |
|---|---|
| 🔑 **Style instructions steer *delivery and tone*, not *timbre and accent*** | Google's own framing: *"describes speaking style, tone, and emotional delivery… beyond default narration"* |
| Accent requests in the style field can fail outright | Developer forum: *"In English with Indian accent"* returned **no audio at all** |
| The selected voice is not always the voice you get | Forum: *"the generated audio often comes out in a completely different voice than selected"* |
| Run-to-run drift | *"calling the model twice with the same voice ID, text and settings, the second clip can come back… different accent, pacing, or timbre"* — **judge on two takes, never one** |

🔑 **`voice.md`'s standing ruling, holding on a fourth engine:** *every route that works COPIES an
accent; none invent one.* **The difference here is that the copy route is free and built in.**

**The order of levers, corrected:**

1. 🥇 **Voice Design + an audio reference** (`+ New voice`) — the copy route. See below.
2. 🥈 **The voice library's Accent filter** — 5,000+ voices, filter to the accent.
3. 🥉 **The Accent dropdown** beside Voice Direction — a structured parameter beats prose.
4. 🔴 **Temperature does nothing.** Google: *"The API ignores the `temperature`, `top_k` and `top_p` generation config parameters in the request."* The slider is in the UI and is inert for TTS.
5. ✍️ **Prose** — last, not first.

### 🔑 The prompt lever nobody has pulled — the transcript fights the direction

Best practice for this model: **align style prompt, text content and inline tags** — *"a tense
prompt paired with neutral, meeting-style text will produce muddled results."*

🔴 **Our transcript is neutral, meeting-style text.** `suno-narration.md` round 19 measured it:
**420 words of formal standard English with zero northern coding** — `does not` ×2, `Cannot`,
`It is`, not one contraction, plus `pain infliction`, `banal`, `warrant`, `acknowledgement`.
Round 19 parked the fix as *"round 20 if round 19 misses."* **It missed. This transfers here
unchanged.** The fix is **elision, not rewriting** — and every substitution is Jack's call.

## 🥇 THE COPY ROUTE — "+ New voice" is Voice Design **and** cloning

**Screen: `Create voice · Voice Design`.** Three controls and an audition pane:

| Control | What it is |
|---|---|
| **Describe it** | A prose box, prompted with its own field order: *"Timbre and weight, age, gender, pitch, pacing, accent, tone, delivery quirks. The more specific, the better the result."* |
| 🥇 **Add audio reference** | **Upload a clip.** Cloning — free, inside the tool we are already in |
| **Enhance with Gemini** | Expands the description for you. ⚠️ Skip on the first pass: it generalises, and *generic* is what has killed every accent attempt so far |
| **Generate voice** | Returns **three takes to audition** |

🔑 **Write the description in the field's own stated order** — timbre and weight → age → gender →
pitch → pacing → accent → tone → delivery quirks. Same trick `voice.md` used on ElevenLabs
(*"structure follows ElevenLabs' documented order exactly"*), and it is free to obey.

🥇 **The audio reference is the answer, and we already own the asset.** **Round 13's Suno take is
the one Jack called "spot on" — right accent, right age, right class.**

**What the reference clip has to be** (round 19's clone rules, unchanged):

- **Fifteen clean seconds beat sixty contaminated ones.** One consistent register throughout — a
  clip that switches register clones unstable.
- 🔑 **Use the vocal stem, not the mix.** Suno always puts a bed under it, and the bed is exactly
  what must not be cloned.
- 🔴 **A human downloads it.** Suno caps downloads per month and that allowance is never spent by
  automation.
- 🔴 **Never upload a real person's voice.** References stay described, never cloned — consent-only,
  and `voice.md` rules it out for the same reason.

### → DESCRIBE IT

*Shape only, in the field's own order; every `<…>` comes from the story's `sound.md`. Camping's
2026-09-04 description is in [`../stories/camping/sound.md`](../stories/camping/sound.md) (moved 2026-11-17).*

```
Timbre and weight: <texture, weight, and what it must never become>. Age: <age>. Gender: <gender>. Pitch: <where it sits, as pitch, not an archetype>. Pacing: <speed and rhythm in plain words>. Accent: <one mild clause naming a place>. Tone: <attitude, and what sits underneath it>. Delivery quirks: <how jokes land, how the pitch moves inside a sentence>.
```

**Audition the three takes on one line only** — the line from the script that most tests the story's
register (Camping used its driest line). Judge the takes against the story's `sound.md`, not against
the timbre alone.

### 🔴 CLOSED 2026-09-04 — Voice Design is allowlisted, and money does not open it

**Both attempts failed with `Failed to generate voice: Precondition check failed`** — the full
description *and* a two-word one. **Same error, so the feature is gated, not the prompt.**

| Finding | Source |
|---|---|
| 🔑 **Google's custom-voice products are allowlisted** — *"access… is restricted to allow-listed users, and to request access, you must contact a member of the sales team"* | Chirp 3: Instant Custom Voice docs |
| **Consent verification is part of the product**, not a formality — the voice actor must record a Google-chosen sentence (*"I agree that my voice will be used to create a synthetic custom Text-to-Speech voice"*) | Same |
| There is an **ethics review** against Google's AI Principles | Same |
| Instant Custom Voice is priced at **$60 per 1M characters** | Same |

🔴 **So enabling billing will not unlock this**, and the $100 Ultra credits are not the answer to
this particular door. **Do not attach billing on the strength of it.**

⚠️ **One door it does leave open, later:** the consent flow is designed for *a real person who
agrees* — which is exactly `voice.md`'s £0 route (Jack, Kai, or a paid reader). If a story ever
wants a permanent cloned voice of its own, that is the legitimate path, and it starts with contacting
sales rather than clicking a button.

### 🔴 UNRESOLVED — can we publish audio made on the free tier?

⚠️ **One secondary source claims *"free-tier output isn't licensed for commercial use — production
audio for commercial purposes requires paid Cloud Billing."*** That **contradicts** the Gemini API
terms, which say Google *"won't claim ownership"* of generated content on either tier.

🔴 **Unverified in both directions, and it matters — BadCode publishes.** This is the same shape as
the ElevenLabs free-tier problem `voice.md` found late. **Settle it against Google's own terms
before any AI Studio narration ships**, not after.

### Prebuilt voices: Google's own labels (engine catalogue, not a ranking)

| Voice | Google's label | Notes |
|---|---|---|
| **Charon** | Informative, lower pitch | Measures as an American male, ~160 wpm (see below) |
| **Algenib** | Gravelly, lower pitch | Used on Camping (Bob, 2026-09-08) <!-- style-lint: ok (engine fact: vendor label) --> |
| **Alnilam** | Firm | Filed under **Narration** in the UI |
| **Orus** | Firm | — |

Which voice suits a story is that story's call (its `sound.md`, cast with `voice-casting`); how
these four were weighed for Camping's narrator is in
[`../stories/camping/sound.md`](../stories/camping/sound.md). The full list is
[below](#the-16-male-voices-for-deliberate-contrast) and in the
[female shortlist](#️-the-female-voice-shortlist--researched-2026-09-09).

⚠️ **The documented accent set is RP and Brixton. No northern English variant is named anywhere in <!-- style-lint: ok (engine fact) -->
Google's docs** — which is exactly why Voice Design and the Accent filter matter more than the prose.

## 🔑 ALL FOUR FIELDS VOTE — run the box audit before every generation

`suno-narration.md` round 19's most transferable finding: **count the accent-coded tokens per box.**
There, the Exclude box was voting **9-to-2 against** the accent the Style box was asking for, and
nineteen rounds of rewording never found it because nobody counted.

**The same audit on this engine, 2026-09-04 (Camping's narrator, which wanted a northern accent):**

| Field | Accent-coded | Neutral | Verdict |
|---|---|---|---|
| **Voice Direction** | `northern` ×2, `Salford`, `Manchester` | — | ✅ Strong |
| **Scene** | none | *"a small back room"* | 🔴 A free vote, unspent |
| **Sample Context** | `British` ×1 | *dark comedy, documentary, political commentary* | 🔴 Outvoted 3-to-1 in its own box |
| **Transcript** | `bloke` | 420 words of formal standard English | 🔴 The biggest box, voting neutral |

🔑 **Two rules out of it:**

1. **Never let a field sit neutral.** A neutral field is not silent — it votes for the model's
   default, which is General American. Put the town in the Scene. Put the accent in the casting
   blurb.
2. 🔴 **Never request and ban the same axis.** Round 19 caught `flat` being asked for and banned at
   once. **The live example on this engine is `deep`**: *"a deep gravelly voice"* alongside
   *"never boomy, never an announcer, never a movie trailer"* is the same self-cancelling pair, and
   `voice.md` names the reason — *both references sit low and the model will chase movie-trailer if
   you let it.* **State it as pitch, not as an archetype:** *"pitched low, at the bottom of his
   natural speaking range, not a performed bass."*
3. ⚠️ **One name, everywhere.** A profile called `Gaz` with a casting blurb about `Terry` is the
   documented top mistake — *"misaligning character identity with transcript content."*

## 🔴 Chunk or whole script? — chunk small and check every take (revised 2026-09-11)

**The old advice here was "deliver the whole script in one pass". It was wrong in practice.**

✅ **Measured 2026-09-11 on camping** (every take transcribed word by word with faster-whisper):

| Take | Pasted | Came back |
| --- | --- | --- |
| Kore, narrator (Camping) | 9 lines | **42.6s, stops mid-word in line 4** |
| Zubenelgenubi, Tarquin (Camping) | 14 lines | **29.3s — skipped a whole line (T2), then stopped mid-word** |
| Algenib, Bob (Camping) | 5 lines | 49.2s, complete |

**None of these is near the ~10-minute output ceiling.** It is a known defect in the preview model,
not a limit:

- ⬜ **Read:** AI Studio UI truncation on 3.1 Flash TTS — the model switches to text mid-render
  (`"received text output from model, but only audio output modality is supported"`). **Google
  reproduced it and escalated it, 2026-07-01**; no fix posted
  ([forum](https://discuss.ai.google.dev/t/google-gemini-flash-tts-3-1-truncation-issues-persist/172943)).
- ⬜ **Read:** the **streaming** endpoint truncates with `finishReason: OTHER` on HTTP 200 past
  ~60–70s of audio (2 of 3 trials at ~70s); **non-streaming `generateContent` returned full audio**.
  Google reproduced it 2026-06-23; no fix
  ([forum](https://discuss.ai.google.dev/t/gemini-3-1-flash-tts-preview-streamgeneratecontent-truncates-audio-finishreason-other-past-60s-while-generatecontent-non-streaming-works/169063)).
- ⬜ **Read:** cut-offs after two words ([forum](https://discuss.ai.google.dev/t/bug-report-gemini-3-1-flash-tts-preview-cuts-off-audio-after-two-words-and-freezes/179910)),
  dropped and hallucinated lines in multi-speaker mode
  ([forum](https://discuss.ai.google.dev/t/gemini-tts-multi-speaker-mode-7-critical-bugs-after-3-weeks-in-production-finishreason-other-truncation-voice-swapping-hallucinated-lines/132776/2)),
  and a 2.5-era report of stopping at ~750 of 2,000 words
  ([python-genai #922](https://github.com/googleapis/python-genai/issues/922)).
  The working-around consensus: **treat a short take as a failure, compare expected against actual
  duration, and retry.**
- ⬜ **Unverified:** whether the AI Studio UI itself streams. Our takes cut well under 60s, so the
  UI failure is not only the streaming one.

| | |
|---|---|
| **Rule** | 🥇 **≤ ~40 words (~15s) per generation**, split at a paragraph or scene boundary, never mid-sentence |
| **Every take** | 🔑 **Check the last word.** Short, skipped or silent → re-roll the same chunk, same boxes. Better: transcribe it and diff against the script |
| **Consistency** | Drift between takes is still real — keep Voice, Voice Direction and Scene **byte-identical** across chunks; change only Sample Context and the speech block |
| **API route** | 🔴 [`scripts/aistudio-tts.py`](../../scripts/aistudio-tts.py) calls `generate_content_stream` — the mode reported to truncate. **Switch it to non-streaming `generate_content` before relying on it** (not done yet) |

Worked example: [`../stories/camping/narration/render-chunks.md`](../stories/camping/narration/render-chunks.md).
| **Pauses** | `[long pause]` can execute `forms.md`'s `//` marks in the read — but the `12d` tilt is timed to the last word, so ⚠️ **keep timing pauses in the Premiere edit** and use tags only for comic beats |

## 🔑 THE PROMPTING RULES THAT ARE NOT IN GOOGLE'S DOCS (LiveKit, 2026)

Found 2026-09-04 in [LiveKit's practical prompting guide](https://livekit.com/blog/gemini-3.1-flash-tts-prompting-guide).
**Several of these contradict what we had been doing**, and one of them explains "boring" outright.

| Rule | Why it matters here |
|---|---|
| 🔴 **Never use flatness-inducing words** — *"quiet", "flat", "no rush", "whispered"* | ✅ **This is the "boring" diagnosis, independently confirmed.** `unhurried`, `leaves gaps`, `does not rush to fill them` are all this class. **Frame direction positively instead** — *"warm and sincere"*, *"patient"*, *"full of feeling"* |
| 🔴 **Do NOT use `DIRECTOR'S NOTES` as a section label** | We had been using it verbatim. Use **`### PERFORMANCE`** and **`### CONTEXT`** |
| 🔴 **Avoid apostrophes and multi-word section headers** | Which is *why* `DIRECTOR'S NOTES` fails — the apostrophe |
| 🔑 **A "do not speak the directions" preamble is load-bearing** | *"Synthesize speech for the performance defined below… Speak ONLY the lines under #### TRANSCRIPT."* Prevents direction bleeding into the read |
| 🔴 **Never quote literal transcript words inside a style note** | e.g. *"lean on the word banal"* — it gets spoken |
| 🔑 **Punctuation shapes the music** | **Commas** between tagged clauses; **periods only at real sentence endings**; **ellipses** (1–2 per utterance) for trailing pauses; **em-dashes** for micro-pauses. *"Period-separated fragments sound choppy"* — 🔴 **and our script is almost entirely period-separated fragments.** A second, separate cause of "boring" |
| 🔑 **Custom EMOTION tags are weak; custom non-emotional modifiers are strong** | *"Custom emotional adjectives receive insufficient training coverage"*, while *"custom non-emotional modifiers like `[whispers]` or `[like a cartoon dog]` work well."* 🔴 **So `[understated]` and `[matter-of-fact]` are the weak kind.** Prefer the proven set: `[warmly]`, `[thoughtfully]`, `[sighs]`, `[gently]`, `[soft laugh]`, `[cheerfully]`, plus Google's `[sarcastic]`, `[serious]`, `[slow]` |
| ⚠️ **Failure modes** | CONTEXT bleeding into TRANSCRIPT when section boundaries are vague; empty responses and 500s (retry with backoff); **phonetic collisions between the character name and the opening word** |
| **Length** | Examples run **200–400 words** for a full profile |

### 🆕 The Voice Library applet — an audition route we have never used `[vendor]` 2026-09-09

**Google's own guidance names a *Voice Library* applet inside AI Studio** for trying speech styles
and voices before building anything: *"a great way to try out speech styles and voices with Gemini
TTS… test the models in AI Studio before you start building."*

⬜ **Untried.** This is the cheapest possible way to settle a voice-name choice — and
[voice name is the only thing that can change the voice](#-ruled-2026-09-04--the-prompt-cannot-change-the-voice-only-the-voice-name-can),
so it is the highest-leverage field there is. **Audition there before spending a build.**

**Two rules the same pass corroborates independently of LiveKit** — worth noting because they now
have vendor backing rather than one blog:

- **The preamble is load-bearing.** *"Add a clear preamble instructing the model to synthesize
  speech, and explicitly label where the actual spoken transcript begins."*
- **Do not overspecify.** *"Don't feel you have to describe everything — sometimes giving the model
  space to fill in the gaps helps naturalness."*

**Source:** [Speech generation — Gemini API](https://ai.google.dev/gemini-api/docs/speech-generation) ·
[Gemini Audio — DeepMind](https://deepmind.google/models/gemini-audio/speech-generation/) `[vendor]`

### ✅ And accent steering IS reliable — tested independently

Simon Willison, testing 3.1 on launch day, swapped the accent line from **Brixton** to **Newcastle** <!-- style-lint: ok (engine fact: external test) -->
to **Exeter, Devon** and got *"noticeably different vocal outputs, indicating reliable accent
directionality."* 🔑 **So naming a northern city does work.** Our failures were the phonetic stack
and the flatness words, not the accent request itself.

## 🎭 The storybook register — a Manchester version of the Ted opening (explored for Camping)

🔴 **Never name the actor.** Google enforces a **"prominent individuals"** filter across the
platform, and Gemini TTS *"ships preset voices only… as a compliance measure."* Naming him gets the
prompt blocked, exactly as `voice.md` predicted for every other engine.

**What the reference actually is, described:** a classically trained stage actor reading a
children's storybook aloud — grand, warm, avuncular, generous rise and fall, every word savoured —
delivering filth and cruelty with **total sincerity and no wink whatsoever.** The joke is entirely
in the gap between the register and the content.

🔑 **Why this fixes three problems at once:** storybook narration is **musical** (kills "boring"),
**precisely articulated** (kills "not clear"), and **warm** (kills "weird") — while the *content*
supplies all the contempt the brief wants, so the voice never has to sound bored to deliver it.

## 🔴 RULED 2026-09-04 — the prompt cannot change the voice. Only the voice name can.

**Jack, after ten prompt rewrites: *"it keeps making similar voices."*** ✅ **Structurally correct,
and now documented rather than inferred:**

> **`voice_name` determines the base voice and timbre. The prompt steers style, tone, accent, pace
> and emotion — the *delivery*.**

🔑 **We changed the direction ten times and the voice never once.** Every rewrite was pulling the
one lever that cannot move timbre. **The fix is one word in the Voice field.**

🔴 **And temperature is inert here.** Google: *"The API ignores the `temperature`, `top_k` and
`top_p` generation config parameters in the request."* The slider exists in Model settings and does
nothing for TTS — **do not spend a round on it.**

### The 16 male voices, for deliberate contrast

`Achird` · `Algenib` · `Algieba` · `Alnilam` · `Charon` · `Enceladus` · `Fenrir` · `Iapetus` · <!-- style-lint: ok (engine catalogue) -->
`Orus` · `Puck` · `Rasalgethi` · `Sadachbia` · `Sadaltager` · `Schedar` · `Umbriel` · `Zubenelgenubi` <!-- style-lint: ok (engine catalogue) -->

⚠️ **Charon measures as an American male at ~160 wpm and ~152 Hz** — the family Camping's rounds spent
the day trying to drag to Manchester. **Algenib (Camping) sits in the same low, grave family.** If two voices
have produced "similar", the answer is to jump family, not to rewrite the notes: **`Puck` (Upbeat)**,
**`Fenrir` (Excitable)**, **`Zubenelgenubi` (Casual)** and **`Iapetus` (Clear)** are the far end. <!-- style-lint: ok (engine fact: vendor labels) -->

### 🎭 The register swing — the induction-video narrator (tried on Camping)

When the *grave* register has been tried five ways, **invert it.** A bright, brisk, relentlessly
pleasant corporate-onboarding voice describing asset stripping and homelessness is the opposite
comedic engine from a grizzled narrator, and it is arguably closer to `voice.md`'s sarcasm: **it
is the system narrating itself.** [`../voice.md`](../voice.md) gets its sarcasm from register mismatch, and
`story-craft`'s rule holds — the irony is safe because **the picture supplies the undeniable
consequence** the words refuse to acknowledge.

## 🔑 Camping's narrator, RULED 2026-09-04 — the missing ingredient was ANGER, and it is the cure for "boring"

> **Scope:** a ruling on **Camping's** narrator (copied to
> [`../stories/camping/sound.md`](../stories/camping/sound.md)). "Not very BadCode" below meant not
> Camping's narrator; another story may want the cheerful register. What generalises is the engine
> finding after it: ask for pressure, not flatness.

**Jack, on the induction-video swing: *"it is not very BadCode, it needs to be gritty, deadpan, with
a hint of sarcasm and anger."*** 🔴 **The register inversion is rejected — do not retry it.** A
cheerful corporate narrator is a legitimate comedic engine and it was not Camping's narrator. (Another
story may want it.)

🔑 **And the note names the thing every previous direction was missing.** Every block so far asked
for **bored, unbothered, cannot be bothered, beneath contempt** — all of which are *absence* of
feeling, and absence of feeling is exactly what came back as **"boring"**.

> **Deadpan is a lid on something, not an absence of it.** The flat delivery only reads as deadpan
> if there is visible pressure underneath it. Ask for the pressure, not the flatness.

**`voice.md` (the narrator's words) agrees, and always did.** [`../voice.md`](../voice.md): *"overtly sarcastic, dark
humour, **total authority**… nurturing underneath the snark. **The contempt is for the mistake, not
the people.**"* That is not boredom. **That is anger with manners.**

| Ask for | Not |
|---|---|
| Anger banked down and held still | Boredom |
| Sarcasm used as a weapon | Sarcasm as a joke |
| Tightening under pressure | Getting louder |
| Control | Flatness |

⚠️ **Say it as pressure, never as flatness** — LiveKit's rule bans *"quiet", "flat", "no rush"* as
flatness-inducing. **"Banked", "contained", "held", "compressed", "clipped" are all safe** because
they describe force being restrained rather than force being absent.

## 🔑 PACE — the wpm number is the weakest of the three levers

**Jack, on the Mac take: *"he talks way too slow."*** ✅ **And a number in the Pace section is the
least of what controls it.** Three levers, weakest first:

| Lever | Strength | Notes |
|---|---|---|
| **A words-per-minute figure** in the Pace section | 🟡 Weak | The model has its own native rate — Charon measures ~160 wpm — and a number nudges it rather than setting it |
| 🔑 **The transcript's punctuation** | 🥇 **Strongest** | LiveKit: *"period-separated fragments sound choppy"*, and every full stop is honoured as a stop. **Our script is almost entirely fragments.** Joining them with **commas and em-dashes** removes the brakes the model is obeying |
| 🥈 **The `[fast]` pacing tag** | Strong, documented | Google's pacing set is `[slow]`, `[fast]`, `[short pause]`, `[long pause]`. One `[fast]` at the head of the transcript is a direct instruction |
| ⚠️ **Any clause implying space** | Silent brake | *"every full stop is a real stop with a breath in it"*, *"he leaves gaps and does not rush to fill them"* — both were in earlier blocks and both are drag |

⚠️ **Note against canon:** [`../stories/camping/narration-brief.md`](../stories/camping/narration-brief.md)
sets *"~155 words/minute"* as a **ceiling**. Running faster than that is a deliberate departure —
**Jack's call, made by ear 2026-09-04** — and it shortens the film, so
[`../stories/camping/edit-plan.md`](../stories/camping/edit-plan.md) timings move with it.

## 🔴 RULED 2026-09-04 — northern is DROPPED. Ask for an accent the model already does.

**Jack: *"forget the northern thing, do any accent that works."*** ✅ **And this closes a question
`voice.md` opened on 2026-09-03 and never got a ruling on:** the northern accent **was never canon**
— not in [`../voice.md`](../voice.md), not in
[`../stories/camping/narration-brief.md`](../stories/camping/narration-brief.md). It arrived as a
preference during the Suno casting rounds and, in that page's own words, *"has now cost more than
every other decision on this film combined."* **It is now formally dropped.**

### Which accents have evidence behind them on this engine

| Accent | Evidence | Notes |
|---|---|---|
| **Brixton / South-East London** | **Named in Google's own worked example** (*"Jaz is from Brixton, London"*) and in the documented accent set | Vendor-documented. It is also a *performed* register in Google's example (a radio DJ); see cause 4 below. Which story uses it is that story's call <!-- style-lint: ok (engine fact: vendor-documented accent) --> |
| **General American** | 🔑 **The model's native default** — Charon measures as an American male. And [`../stories/karen/narration/voice.md`](../stories/karen/narration/voice.md) already casts Karen's narrator as *"General American with a faint Western ease"* | `voice.md`'s own post-mortem: *"Karen's target IS the model's default. Camping's is the opposite of it."* **Karen worked. That is the reason** |
| **RP · Estuary · Transatlantic** | In the documented set | Available. (Camping ruled RP wrong for its reader: a story call, in its `sound.md`) |
| **Newcastle · Exeter** | Simon Willison got *"noticeably different vocal outputs"* swapping these in | Steering works — but these are **undocumented**, i.e. what we spent a day failing at |

🔑 **Two engine rules out of the whole day:**

1. **Ask for an accent the vendor advertises.** Every documented accent landed; every undocumented
   one produced either a caricature or the default.
2. **Name the place, never the phonemes.** Spelling out vowels and dropped consonants produced
   *"too northern"* twice and *"weird"* once. The city name alone is the whole instruction.

## 🔑 CONFIRMED 2026-09-09 — the REAL blob shape, taken from AI Studio's own export

**Jack pasted the `Get code` export of the working Kore build (Camping's narrator).** It is the authoritative answer to
a question this file has been guessing at: **how AI Studio actually assembles the four Composer
fields into one prompt.** Verbatim shape:

```
Read the following transcript based on the audio profile.

# Audio Profile
<the Voice Direction, as one paragraph>

## Scene:
<the Scene>

## Sample Context:
<the Sample Context>

## Transcript:
<the words>
```

**The field-to-header mapping, now `[confirmed]` rather than inferred:**

| Composer field | Header in the blob |
| --- | --- |
| **Voice Direction** | `# Audio Profile` — as **one paragraph**, with no `Style:` / `Pacing:` / `Accent:` sub-labels |
| **Scene** | `## Scene:` |
| **Sample Context** | `## Sample Context:` |
| **Speech block** | `## Transcript:` |

### 🔴 This contradicts two things this file told people to do

1. 🔴 **There is no `PERFORMANCE` or `CONTEXT` section, and no `Style / Pacing / Accent`
   sub-headings.** The blob format recorded in
   [`ai-studio-cast.md`](../stories/camping/narration/ai-studio-cast.md) invented those and they
   have never been confirmed. **AI Studio puts the entire performance direction in one prose
   paragraph under `# Audio Profile`.**
2. 🔴 **`## Sample Context:` is a multi-word header with a colon — and it works.** LiveKit's rule
   is *"avoid apostrophes and multi-word section headers."*
   🔑 **The nuance that survives: the apostrophe is the fault, not the word count.** `DIRECTOR'S
   NOTES` fails; `Sample Context:` does not. **Restated: avoid apostrophes in headers. Multi-word
   is fine, and the vendor's own tool does it.**

✅ **And the preamble is confirmed from the vendor side** — AI Studio composes
*"Read the following transcript based on the audio profile."* itself. Ours said *"Synthesize speech
for the performance defined below. Speak ONLY the lines under TRANSCRIPT."* **Both work; theirs is
shorter and is what the confirmed take actually used.**

⚠️ **And the export still ships all four known faults** — a file per streamed chunk, a literal
`ENTER_FILE_NAME_0`, `num_channels = 1` (mono, which Premiere shows red), and the Transcript field
holding the profile. [`scripts/aistudio-tts.py`](../../scripts/aistudio-tts.py) is the same export
with all four fixed. **Use the script, not a fresh paste.**

**Stored:** [`docs/stories/camping/narration/profiles/nell-kore.md`](../stories/camping/narration/profiles/nell-kore.md)
— the exact working prompt, de-indented, with `## Transcript:` left open.

## ✅ CONFIRMED 2026-09-09 — `Kore` landed the camping narrator, first take

**Jack (Camping): *"the Kore one works."*** The shortlist below is now `[confirmed]` where it was research,
and **three claims in this file are promoted:**

1. ✅ **`voice_name` owns the outcome.** Camping's pick moved `Gacrux` → `Kore` on a *character* argument,
   not a prose one, and that is what landed it. 🔑 **The open question this file asked — *does
   firmness carry restraint better than lowness?* — is answered: yes.** Authority comes from
   control, not depth.
2. ✅ **The accent recipe works when it is one bounded vote.** *"A mild, everyday north London
   accent, the kind nobody would remark on"*, once, plus a place in the Scene. **No class marker,
   no phonetics, no iconic place name, no negation.** The prescribed phrasing in
   [the three dials](#-three-dials-that-are-easy-to-confuse--placement-melody-and-accent-strength)
   was right and had simply never been used.
3. ✅ **[The unnamed-reference technique](#-the-unnamed-reference-technique--carried-over-and-it-still-applies)
   is now 2-for-2** on this engine — it produced both *"that worked"* reads.

⚠️ **And one earlier conclusion is retracted.** This file said the prose lever was *"exhausted"*
after three failed rounds. **It was not — my prompts were wrong, the technique was fine.** Three
rounds of rewording contributed nothing; **one voice-name change did it.**
🔑 **The transferable rule: after two failed takes, change the voice before changing a word.**

## 🎙️ THE FEMALE VOICE SHORTLIST — researched 2026-09-09

**Jack's brief for Camping's narrator: a ready-made voice, English, woman, otherwise free.** Researched properly rather
than guessed. **One of the two musts is deliverable from the voice list; the other is not.**

### 🔑 The finding that decides it: only TWO of the 30 are female AND low-pitched

A reviewer who listened to and classified **all thirty** voices reports flatly:
***"I had the impression that there were few low-pitched feminine voices."*** `[community]`
The two are **`Gacrux`** and **`Vindemiatrix`**. That is the whole field.

🔑 **This matters more than any prompt wording, because
[`voice_name` owns timbre](#-ruled-2026-09-04--the-prompt-cannot-change-the-voice-only-the-voice-name-can)** —
placement is the one axis prose has never been able to move.

| Voice | Google's descriptor | Gender | Pitch |
| --- | --- | --- | --- |
| **`Gacrux`** | Mature and experienced | Female `[vendor]` | **Low** `[community]` |
| **`Kore`** | Firm and confident | Female `[vendor]` | Not classified low <!-- style-lint: ok (engine catalogue) --> |
| **`Vindemiatrix`** | Gentle and kind | Female `[vendor]` | **Low** `[community]` |
| **`Schedar`** | Even and balanced | **Male** `[community]` (an easy mis-shortlist) | — |
| `Achernar` `Aoede` `Autonoe` `Callirrhoe` `Despina` `Erinome` `Laomedeia` `Leda` `Pulcherrima` `Sulafat` `Zephyr` | Soft · Breezy · Bright · Easy-going · Smooth · Clear · Upbeat · Youthful · Forward · Warm · Bright | Female | Higher |

The shortlist was researched for Camping's narrator (a 51-year-old with banked anger); how each voice was
judged for her, and which voice won (Camping), is in
[`../stories/camping/sound.md`](../stories/camping/sound.md) (moved 2026-11-17). The engine lesson: firmness
carried restraint better than lowness there, so the three dials are worth testing separately.

### 🔴 The second must is NOT deliverable from this list, and the evidence is now unambiguous

**None of the thirty is a natively British voice.** They are American by default, and:

- **The one reported British output was a glitch and could not be reproduced.** A developer-forum
  user got `Enceladus` to come back in EN-GB and then: ***"I just can't get it to do it again.
  It's switched back to American."*** `[community]`
- 🔴 **Google's own staff answer to "how do I get British" is *"please guide the model through
  prompting for British accent, it will work fine."*** `[vendor]` **That is precisely the route
  this file has now disproved three times in one day**
  ([the accent ruling](#-ruled-2026-09-09--the-accent-is-ridiculous-and-over-the-top-like-a-cartoon-five-causes)).

> **So the position (for Camping) was honest and narrow: `Gacrux` gets us the woman and the register. It does not
> get us England, and no wording will.**

### ⬜ The one unknown left, and it is a 30-second check

[This file recorded on 2026-09-04](#the-ui-map--observed-live-2026-09-04) that the picker offers
***"Search 5,000+ voices"* with filters for Language · Accent · Gender · Age · Style**. ⚠️ **No
external source corroborates it** — Google Cloud's own page says *380+ voices across 75+ languages*,
and nothing found in the 2026-09-09 pass mentions a 5,000-voice library or an accent filter in AI
Studio.

🔴 **That filter is the only thing left that could give us a natively English female voice, and
nobody has looked at it since the day it was written down.** **Open the picker, filter
Accent → English, Gender → Female, and report what is actually in there.** Everything else about
this problem is now settled; that is not.

**If the filter turns out to be real** → pick from it, delete every accent word from the prose, done.
**If it does not exist** → the three options in the accent ruling stand, and there is no fourth.

**Sources:** [All 30 Gemini TTS voices compared](https://note.com/tsukubalab/n/n0f143277b947?hl=en) `[community]` — the gender/pitch classification ·
[Gemini went British — Google AI Developers Forum](https://discuss.ai.google.dev/t/is-there-an-update-to-gemini-tts-gemini-went-british/87084) `[community]` `[vendor]` — the unreproducible glitch and the staff reply ·
[Gemini-TTS — Google Cloud](https://docs.cloud.google.com/text-to-speech/docs/gemini-tts) `[vendor]` — the voice list and gender labels


## 🔴 RULED 2026-09-09 — "the accent is ridiculous and over the top like a cartoon". Five causes.

**Jack, on the Dez and Nev box sets.** Same complaint as the 2026-09-04 *"too northern and weird"*
round, on a completely different accent — **so it is not the accent, it is how we ask for it.**
Four of the five causes are in our own prompts and one is the engine.

### 🔴 1. THE BIG ONE — the box audit is a BALANCE rule, not a MAXIMISE rule

[The box audit](#-all-four-fields-vote--run-the-box-audit-before-every-generation) says *"never let
a field sit neutral."* **That was written to diagnose an accent being outvoted 9-to-2. It was read
as an instruction to put the accent in every box, and it is not.**

The Dez build (Camping) voted for London in **all four fields** — `Londoner`, `Brixton` ×2, `south-east
London`, `working class` in the Voice Direction, `Brixton pub` in the Scene (Camping), `City of London` in
the Sample Context, and `mate` in the transcript. **That is the accent dial at maximum.**

> 🔑 **This is the same failure as stacked lighting in an image.** Four light sources make a frame
> read as *lit* rather than photographed
> ([the named tell](../google-flow/omni-flash.md#5-anti-slop-restated-from-the-photorealism-pass)).
> **Four accent votes make a voice read as *performed* rather than spoken.** Nobody in real life
> is doing their accent at you.

**The rule, restated:** **one field carries the accent properly; one carries it lightly; the rest
stay English without being regional.** A field that names a British place is not neutral — it just
is not shouting. `[hypothesis 2026-09-09, untested]`

### 🔴 2. Class markers are archetypes, and archetypes summon caricatures

**`working class` is the same class of error as `deep`.** This file already documents that `deep`
summons a movie-trailer read because it is an archetype rather than a measurement, and the fix was
to state it as **pitch**. ⚠️ **`working class` has no measurement to fall back on** — it is
*only* an archetype, and the rendering it pulls is a stereotype.

**Cut it.** If the register matters, it belongs in the **words of the script**, which carry class
far better than an adjective in a box.

### 🔴 3. Phonetic instructions crept back in — and this file already banned them

[The three-dials table](#-three-dials-that-are-easy-to-confuse--placement-melody-and-accent-strength)
says of accent strength: *"Never say phoneme lists… **every 'too over the top' note traces to
these**."*

**The Nev build asked for `hard consonants`. The Dez build asked for `a little nasal`.** Both are
phonetic instructions wearing a different coat. **Neither should have been written.**

### 🔴 4. An iconic place name pulls a performed register

**`Brixton` is documented and safe — it is Google's own worked example — but it is not *ordinary*.** <!-- style-lint: ok (engine fact) -->
Google's example is a **radio DJ**, which is a performance. ⬜ **Hypothesis: a place with a strong
media identity returns the media version of it**, the way `deep` returns the trailer version.

🔑 **And the fix was already written in this file and never used.** The three-dials table's own
prescribed phrasing for accent strength is:

> ***"a mild, everyday <city> accent, the kind nobody would remark on"***

**Use that sentence.** It asks for the accent *and* bounds its strength in one clause, which is
what neither build did.

### 🔴 5. Nobody ever told it he is not performing

Every box set so far describes **a character in a scene**, which is a casting brief, and a casting
brief gets an actor. **Add the clause explicitly:**

> ***"He is not doing an accent. This is simply how he talks, and he has never thought about it."***

⚠️ **And audit the Scene for performance cues.** Camping's *"The back room of a Brixton pub, half a lager
gone, telling it to one person"* is a scene that **invites a turn**. A scene should set a mood, not
cast a character actor.

### 🆕 6. And ~1 in 10 generations shifts accent on identical inputs `[community]` 2026-09-09

> *"When calling the model twice with the same voice ID, the same text, and the same settings, the
> second clip can come back sounding like a different narrator — different accent, different
> pacing, or a subtly different timbre. **Roughly 1 in 10 generations shift accent or pacing.**"*

🔴 **So some cartoon takes are a lottery, not a prompt fault.** **Re-roll twice before rewriting a
single word.** This is the cheapest rule in the file and we have never applied it — every previous
"too over the top" note may have been diagnosed against a single sample.

### 🔴 ROUND 2, 2026-09-09 — still silly. The answer is ZERO accent words.

**The mild-accent recipe below did not fix it either.** The remaining fault is simpler and bigger
than all five causes above:

> 🔑 **Every clause about the accent is an instruction to perform one — including the ones asking
> for restraint.** *"A mild, everyday south London accent"* still contains **accent**.
> *"She is not doing an accent"* contains it **twice**, and it is a **negation** — the construction
> this whole toolkit already records as putting the thing straight into the prompt.

**Do not ask for the accent at all. Remove every accent token from every field.**

| Where the accent comes from | How |
| --- | --- |
| 🥇 **The voice** | The picker filters 5,000+ voices by **Accent** and **Gender**. Pick one that already is what you want. `voice_name` owns timbre; **this is the only field that has ever reliably carried an accent** |
| 🥈 **The words** | Idiom, vocabulary and rhythm in the transcript carry class and region far better than any adjective. *"Nice tie, mate"* is doing more accent work than four boxes of prose |
| ❌ **The prose** | Nothing. Zero tokens. Not even *mild* |

### 🔴 And the honest conclusion after ~15 rounds across two sessions

**This engine performs any accent that is not its default, and its default is General American.**
That is not a prompting problem and no wording has beaten it. [The 2026-09-04
post-mortem said it already](#-ruled-2026-09-04--northern-is-dropped-ask-for-an-accent-the-model-already-does)
and we kept trying: *"Karen's target IS the model's default. Camping's is the opposite of it.
Karen worked. That is the reason."*

**Three real options. There is no fourth, and another rewrite is not one.**

| | Option | Cost |
| --- | --- | --- |
| 🥇 | **A natively British voice from the library filter, with zero accent prose** | One audition session. Untried, and it is the only untried thing left |
| 🥈 | **Accept General American** — the model's native register, and [Karen's narrator already is one and worked](../stories/karen/narration/voice.md) | The register mismatch with a UK-facing film — and it collapses the [one-narrator question](../stories/camping/narration/voice.md) in the same move (since settled: each story casts its own, `STYLE.md`) |
| 🥉 | **Go back to Hume Octave**, where accent sits in the prompt vocabulary by design and [the camping read was ruled *"got the voice"* on 2026-09-04](../stories/camping/narration/voice.md) | $14/mo for the commercial licence. **It already worked once** |

⚠️ **Do not spend another session rewording a Voice Direction.** The prose lever is exhausted.

### The corrected accent recipe, in order

1. **Voice name first.** `voice_name` owns timbre and the picker labels every voice. Read the label.
2. **One strong accent clause**, in Voice Direction, in the prescribed shape: *"a mild, everyday
   `<accent>` accent, the kind nobody would remark on."* (`<accent>` comes from the story's
   `sound.md`; Camping's was south London.)
3. **One light anchor** elsewhere — a British place in the Scene, with no accent adjective attached.
4. **The not-performing clause.**
5. **No class markers. No phonetics. No iconic place names** unless the icon is what you want.
6. **Re-roll twice** before touching the prose.

**Sources for §6:** [Gemini TTS consistency issues — TTSAudit](https://ttsaudit.com/blog/google-cloud-tts-quality-issues) `[community]`


## 🔑 Three dials that are easy to confuse — placement, melody, and accent strength

Learned the hard way across 2026-09-04. **They are independent, and naming them separately is what
finally worked.**

| Dial | Say this | Never say |
|---|---|---|
| **Placement (how deep)** | *"The voice sits low, at the bottom of his natural range"* | `deep`, `bass`, `baritone`, `booming` <!-- style-lint: ok (a ban list) --> — archetypes that summon a movie-trailer read and cancel against `never boomy` |
| **Melody (how animated)** | *"Wide, lively intonation — his pitch lifts and swoops up inside a sentence before dropping away at the end"* | `flat`, `level`, `monotone`, `never getting louder` — all flatness-inducing |
| **Accent strength** | *"a mild, everyday <city> accent, the kind nobody would remark on"* | Phoneme lists — dropped H's, swallowed consonants, flattened vowels. **Every "too over the top" note traces to these** |

🔑 **Low placement plus wide melody is a real combination and has to be asked for as two clauses.**
Ask for depth alone and you get a droning read; ask for melody alone and you get a light one.

🔑 **The pitch label in the voice list is the authority on depth, not the prompt.** The UI tags every
voice — *"Charon · Informative · Lower pitch"*, *"Achird · Friendly · Lower middle pitch"*. **If a
take is not deep enough, change the voice, not the words** — `voice_name` owns timbre.

## 🎭 The portentous-author register — researched properly 2026-09-04 (for Camping)

🔴 **The name never goes in the box.** Google runs a **"prominent individuals"** filter, and
[`../stories/camping/narration/voice.md`](../stories/camping/narration/voice.md) already rules that
**living performers are described, never cloned**. What follows builds the *register* — the
delivery, the emphasis pattern, the texture — not the individual's identifiable voice.

### 🔑 The three facts that make this directable

| Fact | Why it is the whole engine |
|---|---|
| 🥇 **The low voice is an AFFECTATION.** The performer is *"channelling the look and **low voice of 80s horror novelists**"* | **He is doing an impression of what he thinks a serious author sounds like.** That is a directable idea, and it produces the stilted, pushed-down, over-solemn delivery that "just make it deeper" never will |
| 🥇 **The accent is ordinary and it is the joke.** The performer is from **Whitstable, Kent** — *"a neutral accent"* — and *"the accent comically undermines the pretentious, absurd and grandiose things the character says"*, carrying associations of *"an odd, imbecilic pub bore"* | 🔴 **So do NOT ask for a grand or posh voice.** Ask for an **ordinary south-east England / Estuary** accent saying enormous things. **Estuary is in Google's documented accent set**, which is why this register is likely to land where northern did not |
| **Wilful unawareness** — *"a conceited hack writer, blissfully (or wilfully) unaware of his lack of talent"* | Total conviction, no wink, no self-knowledge. The certainty is the comedy |



**What the register actually is, described:** a self-published horror author narrating his own
audiobook, who is entirely convinced he is a profound artist. **Total gravity, zero self-awareness.**
He delivers absurd and appalling material with the weight of scripture, leans hard on words that do
not deserve emphasis, and never once suspects he is funny.

🔑 **Why it fits `voice.md` better than anything tried today:** [`../voice.md`](../voice.md) asks for
**total authority** and *"story over sermon"*, and this register is authority taken past the point
of self-parody — which is a **joke the voice never has to tell**, because the certainty does it.
It also keeps the day's two hard-won ingredients: **grit** (it is a gravelly register by nature) and
**banked anger** (self-seriousness under pressure reads as fury, not boredom).

⚠️ **The one trade:** portentousness wants **emphasis**, and emphasis costs a little speed. Expect
to sit nearer **160 wpm** than 175, with the weight carried by hard stresses rather than by pauses —
**never by dead air**, which is the flatness trap again.

## 🔴 THE ACCENT DIAL OVER-FIRES — the pattern across every Camping take on 2026-09-04

**Four accents asked for, four "too much" notes:** Salford *"too northern"*, Manchester *"too
northern and weird"*, Brixton *"too over the top"*, Estuary *"the accent is too much"* (all Camping's narrator).

🔑 **The variable was never the accent. It was how much of the prompt was spent on it.** Every
block that came back over-cooked contained **three or more accent statements** — a city, a class
marker, a characterisation, and a `never` list — and the model summed them.

**The rule, ruled 2026-09-04:**

> **One short accent clause. No city if a region will do. No class marker. No colour. No `never`
> list.** The accent is a *setting*, not a *feature*, and every extra word turns it into an
> impression.

⚠️ **This overrides Google's "the more specific you are, the better" guidance for our use.** That
advice is written for someone who *wants* a strong regional performance. **We want an accent the
listener never notices** — the opposite target, and it needs the opposite dosage.

## 🔑 Two more traits of the portentous-author register (third research pass, 2026-09-04, Camping)

| Trait | Evidence | How to direct it |
|---|---|---|
| 🥇 **Breakneck exposition** | *"Garth delivers voiceovers at breakneck speed whilst the screen displays stills of inanimate objects"*, and the register *"varies between measured, pompous narration and rapid-fire exposition"* | **Speed is not the opposite of gravity here — it is part of it.** Ask for rapid-fire delivery with the weight carried by hard stresses. This resolves the pace fight we had all day |
| 🥇 **It sounds dubbed on afterwards** | The show's texture comes from ADR — *"voices constantly losing sync with mouths"*, creating an *"intentionally awkward, stilted feel"* | Ask for a read that sounds **recorded separately from the picture**: close, dry, flat-fronted, slightly detached from what it is describing. It is an uncanny quality and it is directable |
| **Grandiosity** | *"author, dreamweaver, visionary… plus actor"* | Self-aggrandising conviction, stated as fact |

🔴 **On "make it sound exactly like him":** not achievable in this tool and not our route.
Gemini TTS *"ships preset voices only… as a compliance measure"*, the platform runs a **prominent
individuals** filter, and [`../stories/camping/narration/voice.md`](../stories/camping/narration/voice.md)
already rules that **living performers with commercial voice careers are described, never cloned**.
**What is achievable is the register**, built from observed traits — and the traits above are
specific enough to get most of the way.

## 🔴 STOP RULE HIT 2026-09-04 — twelve prose rounds, and the last edit changed nothing

**Reverting to an earlier block produced no audible change.** That is the signal: **prose is
saturated.** Delivery nuance no longer moves the output because `voice_name` owns the timbre and we
have been editing the wrong lever for a dozen rounds.

🔑 **The Suno toolkit already has the rule:**

> *"If a vocal hasn't moved after ~2 rounds of style-prompt surgery, stop prompting — the voice you
> want probably isn't in the genre's vocalist pool, and no adjective stack jumps pools."*

**We are ten rounds past it.** Same failure, different engine.

### 🔴 The thing never tried in fifteen rounds: casting

**The voice library has 5,000+ voices with Language / Accent / Gender / Age / Style / Use case
filters, and it has not been opened once.** Every Camping round had been spent rewriting notes for one of
six prebuilt voices.

| Prebuilts Camping had not tried by then (its brief was a man at the time; any story casts from all 30) | `Achird` · `Algieba` · `Alnilam` · `Fenrir` · `Iapetus` · `Rasalgethi` · `Sadachbia` · `Schedar` · `Umbriel` · `Zubenelgenubi` |
|---|---|
| **Untried entirely** | 🥇 **The 5,000-voice library.** Search the story's own timbre words, filter Style and Use case, audition |

**Ruling: casting beats directing on this engine.** Change the voice, keep the notes frozen.

## 🔴 BOTH LEVERS ARE WEAK ON THIS ENGINE (2026-09-04)

**Jack, after changing voices several times: *"it only makes a small difference."*** So neither
`voice_name` nor the prompt moves it far. **The engine has a narrow default sound and everything lands near
it.** That is the finding, and it is worth more than another round.

### What is still genuinely untried, cheapest first

| Lever | Cost | Why it might matter |
|---|---|---|
| **The Style / Pace / Accent dropdowns** | 1 min | Structured parameters, never touched. They may bind harder than prose |
| 🥇 **Text mode instead of Composer** | 2 min | Paste Google's whole worked-example document as **one prompt**. LiveKit says the preamble and exact section delimiters are load-bearing — **Composer splits them into fields, and the model was never tuned on that split** |
| 🥇 **A different TTS model** | 5 min | `gemini-2.5-flash-preview-tts` and `gemini-2.5-pro-preview-tts` are **different models with different instruction-following**, and neither has been tried. ⚠️ Pro may be behind billing since May 2026 — it fails instantly if so |
| 🥈 **Post-process the best take** | 20 min | If the *performance* is close and the *voice* is not, [`../video-fx/ffmpeg-catalogue.md`](../video-fx/ffmpeg-catalogue.md) has pitch/formant shift, saturation for rasp, and EQ for chest. **Shape it in post instead of prompting for it** |
| 🥇 **Record the impression and clone it** | 30 min | 🔑 **An impression is a human performance.** Thirty seconds of a person *doing* it, cloned on Chatterbox (MIT) or Qwen3-TTS (Apache 2.0) on the 4070, delivers the accent, the pomposity and the timing at once — and settles the accent question permanently |

🔑 **The ruling this points at:** *"every route that works COPIES an accent; none invent one"*
([`../stories/camping/narration/voice.md`](../stories/camping/narration/voice.md)) extends to
**register**. A specific comic performance is not a describable set of traits — it is a
performance, and the only reliable way to get one is to record one.

## ✅ FOUND 2026-09-16 — Sample Context controls how hard the emotion plays

**Camping, Bob (`Algenib`), scene-8 trigger line** ([`bob-lines.md`](../stories/camping/narration/bob-lines.md)):

- **The first Sample Context over-acted.** It was written as struggle: *"a bad fright"*,
  *"fighting to get his body back under control"*, *"every second of it costs him something"*.
  Jack: too emotional, and it stopped sounding like Bob.
- **Toning it down meant changing that one field.** Bob's original casting sentence went back in,
  and the emotion was framed as a habit: *"the way he has done a hundred times before"*. It worked
  with no tags at all.
- 🔑 **The rule:** to turn emotion down without removing it, describe the feeling as something the
  character has practised, not something happening to him right now. Keep the character's
  baseline casting words in the box; they hold him on-voice.
- ✅ **Profanity renders on this engine.** `bob.wav` rendered *"Fucking wank tanks"* and
  *"Couldn't give a fuck"* in full, and the B4 v2 take did too.

## Audio tags — 200+, and ours are safe

- **Syntax:** `[tag] text [tag] text`. Square brackets, **separated by text or punctuation** —
  never two tags adjacent. Tags are **English-only** but work inside multilingual text.
- **Documented set includes:** `[sarcastic]`, `[serious]`, `[sighs]`, `[whispers]`, `[laughs]`,
  `[gasp]`, `[excited]`, `[curious]`, `[annoyance]`, `[amusement]`, `[tired]`, `[shouting]`,
  plus pacing tags `[slow]`, `[fast]`, `[short pause]`, `[long pause]`.
- ⚠️ **Custom tags are allowed but not equal.** Google says *"there are no limits to the tags you can use"* — but LiveKit's testing splits them: **custom EMOTION adjectives are weak** (insufficient training coverage), **custom non-emotional modifiers are strong**. 🔴 **`[understated]`, `[matter-of-fact]` are the weak kind.** Prefer documented tags.
- **Use them sparingly.** *"Tags work best for specific sections rather than entire transcripts."*
  Karen's rule — **one tag per paragraph, maximum** — transfers unchanged.
- 🔑 **Pacing tags are a real gain over ElevenLabs v3**, which has no break control at all.
  `[long pause]` can execute the `//` marks that [`../story-craft/forms.md`](../story-craft/forms.md)
  defers to the Premiere edit.

## Text normalisation — the same rules as for Suno

Spell it how it sounds, **before** synthesis, never after:
`ETFs` → `E.T.F.s` · `IPA` → `I.P.A.` · `1%` → `one percent` · `4x4s` → `Four by fours` ·
`Ayahuasca` → `ayawaska` · `2008:` → `Two thousand and eight.`

A digit-colon opening gets read as a label. A question mark lifts the pitch, which sounds eager —
**for a flat joke, use a full stop.**

⚠️ **The flip side — a one-syllable interjection with a full stop can come out as a breath.**
Camping's *"Twenty thirty-one, huh."* was heard by Jack (2026-09-11) as an exhale rather than a
word. Fix: **`huh?`** so the pitch lifts and it is voiced, plus a Sample Context that says *every
word clearly voiced*. Keep `[sighs]` / `[tired]` away from it — they add the breath back.
⬜ Fix untested; fallbacks in [`render-chunks.md`](../stories/camping/narration/render-chunks.md).

## Limits and specs

| | |
| --- | --- |
| **Input limit** | **8,192 tokens** (3.1 Flash TTS). ⚠️ Smaller than 2.5's 32k |
| **Output limit** | **16,384 tokens** ≈ **10 minutes** of audio ⬜ *(token-per-second rate unverified)* |
| 🔴 ~~Our whole script fits in one pass~~ | **Fits on paper, fails in practice** — takes truncate at 29–43s and drop lines (2026-09-11). **Chunk ≤ ~40 words** — see [Chunk or whole script?](#-chunk-or-whole-script--chunk-small-and-check-every-take-revised-2026-09-11) |
| **Sample rate / format** | **24 kHz, 16-bit PCM.** ⚠️ Below the 48 kHz house delivery standard — resample on the way into Premiere and run [`../video-fx/delivery.md`](../video-fx/delivery.md) before anything ships |
| **Languages** | 70+, regional variants included |
| **Speakers** | Multi-speaker supported; **2 speakers** per the API docs ⬜ (the Composer's *Add speech block* may allow more — untested) |
| **Streaming** | ✅ Supported on 3.1; was not on 2.5 |
| **Watermark** | 🔴 **SynthID is embedded in the output.** Consistent with [`../using-ai.md`](../using-ai.md) — we disclose anyway — but know that the audio is detectably synthetic |
| **Not supported** | Caching, function calling, structured output, thinking, grounding, Live API |
| **Paid rate, if ever needed** | $20/M audio-output tokens (3.1) · $10/M (2.5 Flash TTS) — **pennies per pass** ⬜ *(estimate)* |

## Traps

| Trap | What happens | Fix |
| --- | --- | --- |
| 🔴 **Wrong surface** | Pasting a script at a chat/agent model returns **text**, or a description of a performance | Playground → the TTS model → **Composer** |
| 🔴 **Direction in the wrong field** | Persona text in *Sample Context* under-steers the read | Persona → **Voice Direction**. Casting blurb → Sample Context |
| ⚠️ **Describing the space** | `voice.md`: naming a room made a previous engine bake in **reverb** — *"bare room tone"* produced an echoing, processed voice | If a take sounds roomy, **empty the Scene field**. Say *close, dry, no room reverb* explicitly |
| ⚠️ **Wrapper text gets spoken** | `SCRIPT TO READ:`, wrapping quotes, and a trailing **`Thanks.`** are all read aloud | The transcript box holds **words only**. 🔑 The *"end every prompt with Thanks"* rule is a **Flow** rule and does not apply here |
| ⚠️ **Quality drift** | Google: quality *"may drift"* past a few minutes | Chunk small anyway — see the truncation row |
| 🔴 **Silent truncation and skipped lines** (✅ seen 2026-09-11) | A take stops mid-word at 29–43s, or leaves out a whole line, with no error | **≤ ~40 words per take**, check the last word of every take, re-roll short ones. Known preview-model bug, acknowledged by Google, unfixed |
| ✅ **Profanity** | Renders in full. Seen on `bob.wav` and Bob's B4 v2 take (2026-09-16) | If a take ever comes back empty, suspect a safety block and re-roll. If it truly refuses: **swap the word, never asterisk it** |
| 🔴 **"Failed to generate voice: Precondition check failed."** (Voice Design, 2026-09-04) | `FAILED_PRECONDITION` means *"the request format may be fine, but you are not allowed to use that path from your current region or billing state."* 🔴 **Answered 2026-09-04: it is an ALLOWLIST, not billing.** A two-word description failed identically, so the feature is gated, not the text — and Google's custom-voice products are *"restricted to allow-listed users… contact a member of the sales team"*, with consent verification and an ethics review on top | 🔴 **Do not attach billing hoping to unlock it** — money is not the gate. Use the **Accent filter** instead: same copy route, free, no precondition |
| ⬜ **Text instead of audio** | Reported failure: the model occasionally returns text tokens and errors | Re-run |

## Verified vs read

| Claim | Status |
| --- | --- |
| AI Studio is free in the UK on this account; key shows **Free tier** | ✅ **Verified live 2026-09-04** (screenshot) |
| Composer field names and layout; Model settings holds Temperature only | ✅ **Verified live 2026-09-04** (screenshot) |
| The voice library says **5,000+ voices** with an Accent filter | ✅ **Verified live** — and 🔴 **contradicts every published source**, which says 30 |
| It sounds human rather than synthetic | ✅ **Verified by ear** (Jack, first take) |
| A named town steers the accent better than "British" | ⬜ **Read, not tested.** This is the next experiment |
| Custom audio tags perform rather than being spoken | ⬜ **Read, not tested** |
| Ultra raises the AI Studio quota for TTS specifically | ⬜ **Read.** No published per-model number; check `aistudio.google.com/rate-limit` |
| **+ New voice** is Voice Design + audio-reference cloning | ✅ **Verified live 2026-09-04** (screenshot) |
| Prose alone cannot move the accent | ✅ **Verified by ear** across four rewrites, and matches Google's own framing of the field |
| Ultra's $100/month Cloud credits are claimable | ⬜ **Read, not claimed** |

## Sources

- [Speech generation (TTS)](https://ai.google.dev/gemini-api/docs/speech-generation) — the four-part
  prompt structure, the tag list, voices, the accent-specificity rule
- [How to prompt Gemini 3.1's new TTS model](https://dev.to/googleai/how-to-prompt-gemini-31s-new-text-to-speech-model-24bb) —
  🔑 the **full Jaz R. worked example** and the "don't overspecify" rule
- [gemini-3.1-flash-tts-preview model card](https://ai.google.dev/gemini-api/docs/models/gemini-3.1-flash-tts-preview) — 8,192 in / 16,384 out
- [Gemini 3.1 Flash TTS on Google Cloud](https://cloud.google.com/blog/products/ai-machine-learning/gemini-3-1-flash-tts-on-google-cloud) — 200+ tags, SynthID, 70+ languages
- [Pricing](https://ai.google.dev/gemini-api/docs/pricing) · [Billing](https://ai.google.dev/gemini-api/docs/billing) ·
  [Rate limits](https://ai.google.dev/gemini-api/docs/rate-limits) · [Available regions](https://ai.google.dev/gemini-api/docs/available-regions)
- [Gemini API terms](https://ai.google.dev/gemini-api/terms) · [Data logging policy](https://ai.google.dev/gemini-api/docs/logs-policy) — the unpaid-services human-review clause
- [Google AI plans for developers](https://ai.google.dev/gemini-api/docs/google-ai-plans) — **UI only, not API keys**
- [GDP premium folded into AI Pro/Ultra](https://blog.google/innovation-and-ai/technology/developers-tools/gdp-premium-ai-pro-ultra/) — the $100/month credits

> ⚠️ **2026-11-11 (Priority Lane casting, unconfirmed):** 13 successful `gemini-3.1-flash-tts-preview` calls in one day with no 429. The "10 a day" cap above may have been lifted or may apply per key or tier. Don't rely on either number: budget for 10 and try anyway.
