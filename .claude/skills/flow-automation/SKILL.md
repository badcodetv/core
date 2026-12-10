---
name: flow-automation
description: Use when DRIVING Google Flow — bringing the browser up, calling the flow MCP tools, recovering from a failed or hung call, running a batch, or changing @badcode/flow-mcp itself. Triggers on "generate this in Flow", "the flow call failed/hung/timed out", "flow_status says NOT_RUNNING", "run the batch", "why did that tool return nothing", "add a Flow tool", or any tool-level step inside new-image, scene-images, scene-animation or variations. Mechanics only — what the shot should BE belongs to shot-craft, what to WRITE in the prompt belongs to flow-prompt, and what it should LOOK like is the story's own look.md.
---

# Flow Automation

> 🔴 **One Flow project per story** (2026-11-17): before a story's first Flow call this session, `flow_open_project` its
> project (id in its `badcode.md` or `scene.json` `flow_project`). Rules: `docs/rules/flow.md` §One Flow project per story.


> **Story context (2026-11-17 context reset):** a story's `badcode.md` is the first file to read and the whole of what
> applies to it. Where this skill says "the story's `look.md` / `sound.md`", read `badcode.md` first and open those only
> for a detail it points to. Examples in this skill or its docs that name a story are that story's, never a default.


**The machine half of Flow.** Everything about making a tool call succeed, and nothing about
what to put in it.


### Speed rules (Jack, 2026-11-12: "refresh the page and try again instead of waiting")

- 🔴 **One job per tab (Kai, 2026-11-18; `docs/rules/flow.md`).** One still or edit: the ordinary `flow_*` tool in
  the session's tab, one call per message. **Two or more stills or edits: `flow_queue`** with the whole list. It runs
  them in up to 10 tabs, each in a helper project of the story's own, every tab taking the next job when free, and
  returns at once; follow with `flow_queue_status {runId, waitSeconds}`, check each file, `flow_queue_stop` to stop.
  Never send several `flow_*` calls in one message: they all hit the session's one tab (law 16).
- 🔴 **Every video goes through the tab pool** (Jack, 2026-11-18: "make that a rule for all videos going forward"), for
  any story, even one clip: `scripts/scene/pool.mts` (2026-11-17). `TABS=3 npx tsx scripts/scene/pool.mts <scene-dir>`
  runs a scene's missing clips in K tabs, each tab its own Flow project and its own `run.mts` worker. Jobs that cast a
  Character stay on the scene's own project (Characters live in a project). It takes its tabs from the same
  machine-wide budget of 10 as `flow_queue` (`packages/flow-mcp/src/queue-slots.ts`) and waits when they are all in
  use. The MCP skips pool and queue tabs. Measured 2026-11-18: 25 Omni clips on 10 tabs in 6.9 min (~2.3 min a clip,
  no slowdown at 10); give it jobs in tens so no round runs half empty.
- **`flow_queue` accepts video jobs, but they go through `flow_generate_video`'s route**, which scene-animation records
  as failing on Omni Frames (not re-tested). Clips stay on the pool (rule above); queue stills and edits are the proven path.
- **A stuck upload now retries itself (2026-11-18).** `flow_edit_image` reloads the project and re-attaches once on
  `UPLOAD_STUCK`; if it sticks again the error lists the picker's options and a screenshot path
  (`/tmp/flow-upload-stuck/`). **Cause found the same day:** the finished option now reads "image <file> Image" (an icon word first) and the
  match was anchored on the file name, so every finished upload was missed. The match allows one leading icon word now.
- **`REFERENCE_COPY_ONLY` on a small edit was the guard, not Flow (fixed 2026-11-18).** A figure added to a shop aisle
  scored 1.5-2.0 on the 16x16 copy test and was thrown away at the old threshold of 3; true copies score 0.06-0.1. The
  threshold is now 0.5 (`packages/flow-mcp/src/ref-copy.ts`). If it fires again, look in the Flow gallery before retrying.
- **An upload that hasn't landed in 30 s is stuck.** The edit tool now fails with `UPLOAD_STUCK` after 30 s
  (it was 90 s) and closes any stuck picker overlay before the next upload.
- **Two strikes, then switch route.** Reload (`flow_open_project`) and retry once; if the same step fails again,
  take another route (a fresh `flow_generate_image` with the fix in the prompt) instead of retrying a third time.

## What this is not

Three jobs touch Flow and they are deliberately separate. Reaching for the wrong one is how
guidance drifts.

| Job | Skill | Question it answers |
| --- | --- | --- |
| **Driving it** | **this skill** | Why did the call fail? What tool? How do I not spend credits twice? |
| **Designing the shot** | `shot-craft` | What should this shot BE? |
| **Writing for it** | `flow-prompt` | What words go in the box? |
| **The story's look** | `docs/stories/<story>/look.md` | What should it look like? |

If you are choosing adjectives, you are in the wrong skill.

> 🔴 **2026-09-13: Google rebuilt Flow at `flow.google.com`.** Read
> [`docs/flow/automation-2026-09-rebuild.md`](../../../docs/flow/automation-2026-09-rebuild.md)
> before anything below — it says which tools work again (stills, edits, refine, framed video,
> and **Characters since 2026-10-17**: create, body, list, get, info, and casting into stills) and which
> throw `FLOW_REBUILD_UNMAPPED` (create-from-media, edit_character, list_media, refine_video, Scene Builder). Older
> selector notes in this skill and in `automation-*.md` describe the pre-rebuild app.

---

## 0. Before you open the browser at all

🔴 **Every shot starts as a still. Settle the look there, then animate the accepted still.**
Iterate stills until the frame is right, accept exactly one as the plate, feed it in as
`startImage`, and prompt **the motion only**. Text→video re-decides the whole look on every roll,
so you never converge — and the plate is also how you find out whether the move is possible before
spending a video credit. **Iterating on the look inside video is the most expensive mistake
available in Flow.** Full method, and the three cases that legitimately break it:
[`video-prompting.md`](../../../docs/flow/video-prompting.md) §0.

🔴 **Seal the plate first — stills are free, video bills.** Every credit this pipeline has wasted
went on a plate that was not ready. Before any `startImage` call, look at the still and ask what in
it Veo cannot explain, because that is what it will invent:

| On the plate | What Veo does with it |
| --- | --- |
| A pale patch on a screen meant to read as **dead** | Lights it up as a graphic. Cost us 80 credits over two rolls, 2026-08-23 |
| Half-legible text, a logo, a smeared reflection | Finishes the thought — differently every roll |
| A rank of near-identical objects in the camera's path | Regenerates them mid-move (law 17 / rule 17) |
| The brightest object in frame being a screen | Breaks `hold_grade.py`'s p90 anchor — plan the lanczos fallback |

Fix all of it in `flow_edit_image` **before** you spend, phrased as a delta off the golden original
so the composition survives. And know the ceiling: sealing stops Veo *inventing*, not
*re-interpreting* — a screen carrying fine detail came back scrubbed clean on Lite and re-damaged
elsewhere on Fast, **neither faithful**. If a screen's exact content carries meaning, animate it
blank and composite in post (`post-production.md` §3.10).

🔴 **`count: 1` unless you are buying a choice.** Two candidates cost exactly double. Buy them on
the first shot of a new setup; after that the plate is sealed and the second take gets thrown away.

🔴 **Ask: does anything in the world actually move?** Cloth, water, smoke, a crowd, a machine
turning, a face — or **only the camera**?

If only the camera moves, this is not a Flow job. It is a scale-and-crop on one still in `ffmpeg`:
free, any length, an exact ease curve, and **no artefact is possible** because it is one image.
Veo can only make it worse — one scene burned four generations on a camera-only move that post
rendered perfectly in five seconds.

And when Veo refuses a move, ask whether it will do the **inverse**. A push-in reversed in post is
a rigid pull-back, and that is how scene 0's reveal was finally solved.

**Plan every shot as `prompt → generate → transform`.** The ffmpeg step is part of the design, not
a rescue. Recipe book, all tested on our own footage:
[`post-production.md`](../../../docs/flow/post-production.md).

| Symptom | Try in post first |
| --- | --- |
| Camera-only move (push, pull, pan, drift) on a still | Eased `zoompan` — §3.4 |
| Veo will not hold a rigid subject on the move you want | Shoot the inverse, `-vf reverse` — §2 |
| Clip is too short for the narration | Ping-pong loop — §3.3 — or retime — §3.7 |
| Move is too fast inside 8s | Retime — §3.7 |
| A stray burned-in subtitle | Crop the bottom — §3.8 |
| Need the last frame to chain from | `-sseof` — §3.5 (or `flow_scene_save_frame`) |
| Every clip that lands | Strip audio — §3.1 |

⚠️ **The limit that decides it: Flow returns 1376×768 stills.** A post zoom is native only to about
**1.07×**; past ~2.5× it is visibly soft. A big reveal cannot be one post move off one Flow still —
`post-production.md` §4 has the table and the three routes around it.

---

## 1. Get a working browser

Everything runs through the `flow` MCP server. **Never puppeteer Flow by hand with the
Playwright MCP** — the tools exist because hand-driving is slow, and it fights the same
stalls documented in §4.

```
flow_status
```

| Result | Do |
| --- | --- |
| `{ loggedIn: true }` | Go. |
| `{ error: true, code: "NOT_RUNNING" }` | The server **already tried to launch its own browser** and that failed. `flow_channels` → `./scripts/browser-channel.sh up <mine>`, read `/tmp/flow-chrome-<port>.log` |
| `{ loggedIn: false }` | *Now* ask the user to sign in, in the window that just opened. Nothing else will work. |

🔴 **2026-09-28: the server launches its own browser. Never run `browser-channel.sh claim`.** The
first `flow_status` of a session starts the channel it holds, so there is one browser per session.
`claim` skips a channel the server has locked, so running it opens a **second** Chrome — which is
exactly what Kai saw at the start of every cold session until this was fixed.

### 🔑 Channels — you ask for one, you never pick a port (2026-08-26)

**A channel is one CDP port plus one Chrome profile, merged into a single number** so nobody has
to track either. Channel 1 = 9222 + `.flow-profile` (the original, unchanged); channel N = 9221+N
with its own profile.

**The flow MCP server resolves its own channel** on first use — an explicit `FLOW_CDP_PORT` wins,
otherwise it discovers a live, unclaimed browser and takes a PID lock on it. So two concurrent
sessions land on different browsers **without anyone choosing**, and the lock dies with the
process, so a crashed session never wedges a channel.

| Want | Do |
| --- | --- |
| A browser to work in | `flow_status` — it launches this session's channel itself |
| Which browser am I on? | `flow_channels` — or the `channel`/`port` on `flow_status` |
| What is running right now? | `./scripts/browser-channel.sh list` |
| A specific one | `./scripts/browser-channel.sh up 2` |

🔴 **If `flow_status` reports `loggedIn: false`, STOP and ask the user to sign in** in that window. Say
which channel it is. Do not retry, and do not launch another browser — a fresh profile is always
logged out, so relaunching just makes a second logged-out browser.
🔴 **Never hard-code 9222** in a command you write. Use `browser-channel.sh port <n>`, or
`${FLOW_CDP_PORT}` when it is set — a literal will poll another session's browser.
🔴 **Credits and rate limits are per account**, so channels remove *our* bottleneck, not Google's.
And the **Premiere bridge stays strictly one** — never two sessions on the timeline.

Full model: [`docs/flow/concurrent-sessions.md`](../../../docs/flow/concurrent-sessions.md).

- Login persists per channel profile, so a relaunch is normally already signed in.
- **Don't relaunch between generations** — the MCP caches its CDP attachment.
- It renders through WSLg, so the user can watch. That is often the fastest diagnosis available:
  **look at the window.**

Then open the project **once**: `flow_open_project({ name | id })`.

⚠️ **Characters and assets are project-scoped.** Cast in the wrong project and the character
silently does not exist. Confirm the project before generating, not after.

⚠️ **Prefer a project that is not full of test media.** The start-only animate path identifies
your upload by diffing the tile grid, and that diff degrades in a cluttered project
(`ANIMATE_NOT_FOUND` observed at ~30 items). `flow_create_project` gives you a clean one.

---

## 2. The tool surface — 23 tools

| Group | Tools |
| --- | --- |
| **Session** | `flow_status` (reports this session's channel + port) · `flow_channels` (what is running, what is claimed, which is mine) |
| **Projects** | `flow_list_projects` · `flow_open_project` · `flow_create_project` |
| **Stills** | `flow_generate_image` · `flow_edit_image` · `flow_refine` · `flow_generate_batch` |
| **Video** | `flow_generate_video` · `flow_refine_video` |
| **Scene Builder** | `flow_scene_open` · `flow_scene_extend` · `flow_scene_extend_model` · `flow_scene_save_frame` |
| **Characters** | `flow_create_character` · `flow_create_character_from_media` · `flow_edit_character` · `flow_get_character` · `flow_list_characters` · `flow_character_body` · `flow_character_info` |
| **Assets** | `flow_list_media` |

**Which one:**

| You want | Call |
| --- | --- |
| A still | `flow_generate_image({ prompt, outPath, character? })` |
| A change to an existing still | `flow_edit_image` — reference-anchored, always from the golden |
| A same-session correction | `flow_refine` — cheaper than a fresh generation, keeps context |
| Many stills | `flow_generate_batch({ prompts, outDir, resume: true })` — ~12s/image on the cheap tier |
| Motion where something moves | `flow_generate_video({ startImage?, endImage?, motion, outPath, durationSeconds?, aspect?, model?, character? })` |
| "That clip, but slower" | `flow_refine_video({ mediaId, motion, outPath })` — needs only the clip's **mediaId**, not the source still |
| A camera-only move on a still | 🔴 **Not Flow.** ffmpeg. See §6. |
| A frame out of a clip | `flow_scene_save_frame` — `position: "end"` parks the playhead for you |
| Continue a clip from its own context | `flow_scene_extend` — ⚠️ runs at Veo 3.1 Lite whatever the source tier |

**Video mode selection is implicit**, from what you pass:

| Pass | Mode | Note |
| --- | --- | --- |
| `motion` only | text→video | |
| `startImage` | animate | The path with the most live proof. Falls back to Frames on `ANIMATE_NOT_FOUND`, visibly (`via: 'frames-fallback'`) |
| `startImage` + `endImage` | frames | Omni 1.1 rejects a last frame; **Omni 1.2 untested** (Flow's help page says Veo 3.1 Lite only, one creator used it on 1.2). Veo 3.1 Lite is the safe tier |
| `endImage` alone | ✗ | Not a mode. Refused up front |

**Two constraints that decide the call before you write it** (Google-published, see
[`platform-controls.md`](../../../docs/flow/platform-controls.md) §1):

- 🔴 **From 5 Dec 2026 Flow keeps only Omni 1.2 Flash and Veo 3.1 Lite.** Veo 3.1 Fast, Veo 3.1 Quality and Omni 1.1 Flash
  are retired; Omni 1.2 Flash is our video model from 2026-11-09 (Kai, after the A/B in
  `docs/google-flow/2026-11-09-omni-1-2-sweep.md`). It costs ~2× Omni 1.1 at 720p; 360p is the cheap draft.
- ~~A cast character cannot run on Veo 3.1 Quality, and forces 8s. Character shots top out at Fast.~~ Moot once Fast and
  Quality leave; whether 1.2 holds a cast character is untested.
- 🔴 **Stills: the newest Nano Banana in Flow's menu (Kai, 2026-11-17; 2026-12-10).** Today that is **`"Nano Banana 3"`**
  (added to Flow 2026-12-08; images cost 0 credits, Ultra cap 600 a day at 1K, 300 at 2K). The label `"Nano Banana 3"` is a
  guess from Google's naming until a call confirms it; `MODEL_NOT_IN_MENU` lists the real labels. Pro leaves Flow 2026-12-22. **`"Nano Banana 2"` is gone** (first seen 2026-10-19,
  `docs/flow/automation-2026-09-rebuild.md` item 78; it broke a story's run on 2026-11-17): a call naming it
  waits 10 s for a menu item that is not there, and the tool now fails with `MODEL_NOT_IN_MENU` and lists what the menu has.
  A story's look.md that still names "Nano Banana 2" means its successor: use Nano Banana 3 and say so. When Flow adds a newer
  Nano Banana, switch to it, and update this line and `IMAGE_MODELS_HINT` in `packages/flow-mcp/src/flow-client.ts`.
- **Veo audio is always on and cannot be disabled.** Strip it: `ffmpeg -i in.mp4 -c:v copy -an out.mp4`.

---

## 3. When a call fails — the decision table

**Read the error's `hint` first.** Every failure mode names its own fix. Then:

| Symptom | Almost certainly | Do |
| --- | --- | --- |
| No candidate, session healthy, **twice** | **Policy block** | **Rewrite, never retry.** Triggers + rewrite table: `flow-prompt` (`docs/flow/failure-modes.md`). Glance at the window to confirm |
| `POLICY_BLOCKED` | Same, detected | Same. In a batch it is *one prompt's* problem — the batch carries on |
| Card reads **"Audio Generation Failed"** | Veo killed its own output over audio | **Retry unchanged.** Credits refunded. Not a prompt verdict |
| **"You're requesting generations too quickly"** | Rate limit, tightens with the day's volume | **Wait.** Rewriting changes nothing |
| `FRAME_SLOT_NOT_FILLED` (the Start frame didn't take the image) | The frame picker didn't commit | **Refresh the page (a real reload), then retry.** Jack's rule, 2026-09-28: the same refresh as for "unusual activity" below |
| **"We noticed some unusual activity"** | Anti-abuse, transient | **Refresh the page (a real reload, not just re-navigating) and retry after ~10 s.** No long back-off, and no pause between clips. The card says *"You have not been charged"*. ~~Wait a couple of minutes~~: corrected by Jack 2026-09-28 during a 26-clip run, and a 10 s reload-retry was enough there. Disable any VPN if it keeps coming back |
| A stuck **"Pending"** card | Failed on policy or credits, left a husk | Manually retry or delete it. It will not clear itself |
| `TIMEOUT` after ~90s on a *control* | A hard wait on something that already vanished, or never arrived | §4 law 13. Look at the window |
| `TIMEOUT` on a *generation* | Queue, or a block | Veo Quality queues for minutes under load. Two clean failures ⇒ block |
| `ANIMATE_NOT_FOUND` | Tile diff ambiguous in a cluttered project | It self-heals via `frames-fallback`. Or use a fresh project |
| `ANIMATE_WRONG_SOURCE` | Guard caught the wrong still, **before credits** | Good. That is the guard working |
| `PROJECT_NOT_FOUND` on a project you can see | Project tiles rendered without `<a href>` | `goto` the known `/project/<uuid>` directly; reload through the error boundary |
| Tools hang **right after a video call** | Video mode poisoned the picker | Known and fixed, but if it recurs: any image call flips the bar back. §4 law 2 |
| `VIDEO_DURATION_UNAVAILABLE` | A length the model lacks | Veo tiers: 4/6/8s. Omni 1.1: up to 10s. **Omni 1.2: any whole second 3–15**, on a slider (law 25) |
| `VIDEO_REFINE_NOT_A_MEDIA_ID` | You passed the `.mp4` path | Pass the **mediaId** `flow_generate_video` returned |

**You are not charged for a failed generation**, including an audio-stage kill. Protect the
clock, not the balance.

Full taxonomy: [`failure-modes.md`](../../../docs/flow/failure-modes.md) — Part A policy,
Part B0 the other empty results, Part B silent quality failures.

---

## 3b. 🔴 What Veo is FOR — the hybrid method, ruled 2026-08-26

**Veo animates the world. It does not move the camera.**

Veo's most expensive failure is **regeneration** — as objects leave and enter frame it invents
their replacements and invents different ones. That bug is caused by camera *translation*. Lock
the camera and it cannot fire.

So on any shot where the world moves and the camera moves, build **both layers**:

1. **Veo** — plate as `startImage`, prompt **motion only**, and say *"the camera does not move."*
2. **Premiere / ffmpeg** — the camera move, over the finished clip. Rigid by construction, any
   length, exact easing, free, instant to re-try.

⚠️ Even a locked Veo clip drifts **34–66px over 8s**. Stabilise or crop; never plan a beat on a
truly held Veo frame.

### 🔴 Eight seconds is never a reason to shorten a beat

The cap is per generation, not per shot. **Chain the frames:** the last frame of clip N becomes the
first frame of clip N+1. Each clip starts from a real frame, so each stays rigid and the join is
invisible.

```bash
ffmpeg -sseof -0.05 -i clipN.mp4 -update 1 -frames:v 1 -q:v 2 lastframe.jpg
```

`flow_scene_save_frame position:"end"` does the same inside Flow and lands the frame in the project
as an asset — use that when the next generation needs to reference it.

**Chain; do not pin an `endImage`.** Frames-to-Video *interpolates between two pictures* — Google
documents it as a morph tool — and every inconsistency between the two images gets animated away as
sliding joins and deforming structure. Measured on one scene: dropping `endImage` took the same
prompt from *"joins slide and deform throughout"* to *"completely rigid."* **Chaining buys
rigidity; pinning buys arrival.**

For a pull-back that lands frame-exact on an art-directed plate, chain **push-ins** from the
destination and reverse them — [`docs/flow/post-production.md`](../../../docs/flow/post-production.md)
§3.4b. ⚠️ Only works if nothing physical settles: dust, smoke and sparks read as running backwards.

Full method, including what ffmpeg can do that Premiere cannot:
[`docs/video-fx/hybrid-method.md`](../../../docs/video-fx/hybrid-method.md).

---

## 4. The twenty-five laws

These are why the client looks the way it does. Every one was paid for live. If you are
changing `@badcode/flow-mcp`, they are the spec; if you are just calling tools, laws 1–5
explain most of what you will see.

1. **The compose bar's mode is global project state.** Video mode survives navigation, and in
   it the `add_2 Create` picker trigger does not exist and the picker lists stills only. So a
   tool that merely *reads* the gallery is not read-only — `listMedia` asserts image mode first.
2. **Settings persist, so assert them every call.** Duration, model, aspect, count all carry
   across turns and projects. One 4s clip silently makes every later clip 4s. Omitting
   `durationSeconds` asserts 8 rather than leaving it alone.
3. **Read the state back off the label. Never trust a click.** The trigger concatenates
   model + aspect + count, so the whole config is readable without opening anything.
4. **Absent ≠ disabled.** The 10s tab is *missing from the DOM* on Veo tiers, not greyed out.
   A click-if-present guard is then a silent no-op that returns a healthy clip you already
   paid for. Same shape as `x1` vs `1x`, which billed two images and harvested the straggler
   into the *next* turn at the *previous* turn's aspect.
5. **Accessible names glue the Material icon ligature to the label with no space.** Submit is
   `arrow_forwardCreate`. Match `/arrow_forward\s*Create/i`; a literal space matches nothing.
   This one fact invalidated a whole generation of spike-era selectors.
6. **`getByRole` does not work inside the Agent settings panel.** It sits under an
   `aria-hidden` ancestor: `getByRole('tab')` counts 0 while `button[role="tab"]` counts 15.
   Use CSS + text in there. `getByText` still works.
7. **Coordinate-based clicking is untrustworthy on WSLg** — the window scales coordinates
   (`innerWidth` 3828 vs a 1538px screenshot), so a force-click aimed at "Add to Prompt" landed
   on "Upload media". Everything goes through in-page `evaluate`. Per control: plain buttons →
   native `el.click()`; Radix menu triggers → synthetic `PointerEvent`; Radix tabs → `focus()`
   + `MouseEvent`. Menus open on **pointerdown**, so a synthetic `click()` misses them.
8. **Never `waitForEvent('filechooser')`.** With a second Playwright client attached the
   chooser hangs. Set the hidden input directly:
   `locator('input[type=file][accept*=image]').setInputFiles(path)`.
9. **Detect a NEW media name, not "any media".** Snapshot names before submit, wait for one not
   in the set — and wait for the grid to *settle* first, because it hydrates after load. A
   text-to-video call once returned a healthy mp4 that was byte-for-byte an older generation.
10. **Fail closed on ambiguity.** Animating the wrong still returns a real clip, a real media
    id and a real file, with no error and nothing downstream able to notice. Guess and you ship
    it.
11. **Look at a frame. File size proves nothing.** Our own video smoke test passed on the wrong
    picture. Same rule at review time — §6.
12. **Scope a hover menu to its own tile's card.** Never `.first()` (the first `more_vert` on
    the page is the project menu) and never `:near()` (matches a control near *any* tile). A
    clip card is also not a still card: hovering swaps the `img` out for a `<video>`, so anchor
    on `video[src*=<mediaId>]` after the hover, not on the element you hovered.
13. **A hard wait on a control that already went burns the full 90s.** The single most common
    bug family here. "Add to Prompt" closes the picker by itself; the credit gate's options are
    plain `<div>`s with no role at all. **Wait for either outcome**, and make waits conditional.
14. **Every entry point has two states: empty project and populated.** Zero characters goes
    straight into the composer; one or more requires clicking the `New Character` tile first.
    Code tested only on an empty project ships broken and passes review — that is exactly how
    `createCharacterFromMedia` shipped.
15. **Navigation clears the bar and resets the pickers.** Model reverts to the menu default (Nano Banana Pro on a fresh project, seen 2026-11-17), chips
    detach, frame slots wipe. That is also the reliable way to *guarantee* a clean bar before
    `Reuse prompt`.
16. 🔴 **One TAB, one generation at a time — and a second call kills BOTH.** (Read "browser" below as "tab": separate
    tabs, each in its own project, run side by side; that is how `flow_queue` and `pool.mts` work, 2026-11-17/18.) Added
    2026-08-20 after doing exactly this. A `flow_generate_video` that runs past ~116s is moved
    to the background, and it *keeps owning* the cached CDP attachment, the compose bar and the
    asset picker. Firing a second call into that same bar **overwrites the prompt the first one
    is still waiting on**: the second died with a 90s picker timeout on a file that was
    definitely present, and the first ran its full 480s clock and returned TIMEOUT. The dump
    proved it — an empty compose bar carrying the *second* call's Frames slots, no error card,
    no credit warning, account healthy.
    **A backgrounded Flow task is not free parallelism. Wait for it.** Do non-browser work
    instead. And read the timeout dump before retrying: the failure impersonates a wedged
    picker, so the reflex (reload and retry) disturbs the job that is still working.
17. **99% is not done, and the 480s clock can expire while Flow sits there.** Two runs on
    2026-08-20 returned TIMEOUT with the gallery tiles reading **99%** — rendered, billed, and
    never harvested, with no tool to fetch an existing clip afterwards. The dump is what proves
    it: check the tiles for a percentage before assuming a block or a credit problem. Suspect it
    more as a project fills up (ours was ~25 items; harvest is known to degrade around 30).
    Cheapest guard: keep projects small and one shot per project when a shoot gets long.
18. **The compose-trigger label gains segments over time.** It read `Video · 8scrop_9_16x1`; on
    2026-08-20 it read `Video · 720p · 8scrop_16_9x2`. A parser that walks from the mode to the
    first digits will break on the next segment Flow adds. Anchor on the token *and its
    neighbour* (`(\d+)s(?=crop|$)`), never on position. This one aborted every video call while
    reporting the opposite of the truth.
20. 🔴 **Upload from the WSL filesystem, never from `/mnt/c`.** Measured 2026-08-23: four
    consecutive calls died on `waiting for locator('[role="option"]').filter({hasText: '<file>'})`
    — the upload silently never landed, `flow_list_media` showed an empty project, and it failed
    identically across **two Chrome instances, three fresh projects and two filenames**. A
    `flow_edit_image` on the same file failed too, at a different control, proving the whole upload
    path was down rather than video mode. `flow_generate_image` (no upload) worked throughout, which
    is the cheap free probe that isolates it. **`cp` the file into the WSL filesystem and pass that
    path — it then worked first try.** Note the failure is intermittent, not absolute: uploads from
    `/mnt/c` had succeeded twenty minutes earlier in the same session, so do not wait for it to fail.
21. 🔴 **Never generate a diagnostic image into the project you are about to animate in.** Doing
    exactly that on 2026-08-23 cost **40 credits**: a throwaway "plain dark grey empty room" ping
    test was picked up as the start frame, and the clip opened on that empty room, dissolved into a
    completely different studio and rendered the strap as garbled Cyrillic. The picker matches on
    the tile grid, so a scratch image is not inert — it is a candidate. Probe in a *separate*
    project, or delete the probe before generating.
19. 🔴 **A cluttered project silently hands back OLD media as if it were new.** The animate path
    identifies your clip by diffing the tile grid, and that diff degrades as a project fills.
    Measured 2026-08-23 in a project holding ~50 clips: one `flow_generate_video` call returned
    **twelve** candidates, and all twelve were **byte-identical to takes generated the day before**
    — no error, no warning, real files on disk. A second call in the same project animated a
    *different plate* than the one passed, because the picker matched an older upload.
    **So: one fresh project per shot.** `flow_create_project` costs nothing and takes seconds, and
    a project holding exactly one uploaded still cannot mis-pick. Then verify anyway — md5 every
    take against the ones you already have, and check the clip's **first frame against its plate**.
    File size, a healthy mediaId and a playable mp4 all prove nothing (laws 9–11).
22. 🔴 **`resume: true` does not skip anything when `numOutputs > 1`.** Measured 2026-09-29
    (n=1): a two-prompt batch at `numOutputs: 2` lost prompt 2 to a harvest timeout
    (`waitForEvent "download"`). The re-run with the same list and `resume: true` **regenerated
    prompt 1** (new mediaIds, files overwritten) instead of skipping it, because the outputs are
    `00-a.jpg`/`00-b.jpg` and resume looks for `00.jpg`. Images are cheap, so the cost was time.
    Until the client is fixed: **re-run only the failed prompts**, or rename the finished
    candidates out of the folder first.
    Separately, a lone `waitForEvent "download"` timeout on one prompt is a harvest hiccup, not a
    block: the identical prompt passed first time on the re-run.

23. 🔴 **An `/mcp` reconnect orphans the old flow server, and it keeps the logged-in channel.**
    Measured 2026-09-14: after a code fix and a reconnect, the old process still held channel 1's
    lock (the signed-in browser). The new server resolved to channel 2, an empty profile, and
    **caches that choice for its whole life**, so killing the orphan afterwards does not help.
    **Before asking for a reconnect:** kill this session's own old server (trace it to the same
    `claude` pid, as in `premiere-automation` §1d) and `browser-channel.sh release` its channel,
    *then* reconnect. The new process then claims the running, signed-in browser.

24. 🔴 **Never launch a browser channel from a sandboxed shell.** Measured 2026-09-29: Chrome started inside the
    Bash sandbox writes its downloads to the sandbox's private `/tmp`, and every harvest then dies with
    `download.saveAs: ENOENT … copyfile '/tmp/playwright-artifacts-…'`, **after** the image was made. Run
    `browser-channel.sh up/claim` unsandboxed, and make sure `outPath`'s folder exists, because a missing folder
    gives the same ENOENT. The Characters UI on the rebuilt Flow (still unmapped in the MCP) has its hand-driven
    recipe in `docs/flow/automation-2026-09-rebuild.md` items 25–28.

25. 🔴 **Omni 1.2 Flash sets length with a SLIDER, not tabs** (seen 2026-11-09). `input[type=range][aria-label=Length]`, min 0
    max 12, value = seconds − 3 (3–15 s). A scripted `value` + input/change event moves the input but **not** Angular's
    mat-slider (the label still read the old length); the keyboard works: focus, `Home`, then one `ArrowRight` per second.
    The tab click on a 1.2 popover fails as `VIDEO_OPTION_UNAVAILABLE: 4s`. `setLengthSlider` in `flow-client.ts` does it;
    a running MCP server needs a restart to pick it up. The same popover now also offers **360p** beside 720p.

---

## 5. Batches and unattended runs

`flow_generate_batch({ prompts, outDir, resume: true })` opens the project once and fires the
list in one session. **Always pass `resume: true`.**

1. **Plan every prompt first**, and get them agreed. That is the gate; everything after is
   machinery. (Prompt planning is `flow-prompt`'s job; shot design is `shot-craft`'s. Neither is this skill's.)
2. **Batch-generate.**
3. **Review all N together**, never one at a time.
4. **Iterate only the weak ones** — `flow_refine` for a same-session correction, `flow_edit_image`
   from the golden once it is a finished still. Never regenerate the batch.

### The unattended loop

A batch does not fail all-or-nothing. It returns `{ items, failed, partial }`, and the two
failure kinds mean **opposite** things:

- **`POLICY_BLOCKED` is about that one prompt.** The batch records it and carries on. It leaves
  a hole, and the hole is a prompt that needs **rewriting, never retrying**.
- **Anything else** (`TIMEOUT`, `SUBMIT_FAILED`, a raw Playwright error) is about the
  **session**. The batch stops there deliberately, because a wedged page fails the next prompt
  too.

```
round 1: flow_generate_batch({ prompts, outDir, resume: true })
         │
         ├─ failed is empty ────────────────────────────────► done
         │
         ├─ POLICY_BLOCKED entries ──► rewrite those prompts in place (flow-prompt),
         │                             then re-run the SAME list, resume: true
         │
         └─ any other code ──────────► the session is hurt, not the prompt.
                                       flow_status, re-open the project, re-run
                                       the SAME list, resume: true
```

**`resume: true` is what makes re-running free.** It skips any prompt whose output file is
already on disk, so round 2 only pays for the holes. Same prompts, same `outDir`, every time.
Delete one bad image and re-run to regenerate exactly that one.

**Stop after three rounds** and report what is still missing. A prompt that survives two
rewrites is a *content* problem, not a prompting problem — take it back to the human.

⚠️ **Never re-run a `POLICY_BLOCKED` prompt unchanged**, even rounds later. It cannot pass, and
it costs a full turn-timeout to learn that again.

Rate limiting tightens as the day's volume grows, so a batch that flew this morning may crawl
this afternoon — expected, not a fault.

---

## 6. Verify what came back

**Never judge a clip from sampled frames.** A door that swings for 1.5s sits between them, and
you will report success on a broken clip — done, 2026-08-18.

```bash
scripts/video-contact-sheet.sh clip.mp4              # every frame at 4fps, one image
REGION=left scripts/video-contact-sheet.sh clip.mp4  # crop a band + lift exposure
```

Very dark frames hide motion at full-frame scale — use `REGION` when the suspect
detail is small or dark.

🔴 **A camera-only move on a still is not a Flow job.** If nothing in the world actually moves,
it is a scale-and-crop on one image: no 8s cap, no 720p ceiling, no artefacts, no credits.
Render it with ffmpeg. One 12 s pull-back was made this way at 1080p, after Veo failed at it four times.

---

## 7. Changing the automation

Source: `packages/flow-mcp/src/`. Pure modules with `.test.ts` siblings (vitest, 226 tests);
`flow-client.ts` holds the Playwright; `server.ts` registers tools and maps errors.

- **The two automation docs are the spec.** `flow-client.ts` cites
  `automation-images.md` by **line number** in ~19 places, so **do not reflow those files** —
  append and mark corrections in place, dated, as they already do.
- **A new tool needs an MCP restart** before this session can call it.
- **Smoke scripts are the proof**, not the tests: `packages/flow-mcp/src/smoke-*.ts` each drive
  one live mechanism. Add one for any new mechanism, and say what it cost in credits.
- **Prove a fallback by forcing it**, not by waiting for the failure — that is how
  `frames-fallback` was verified.
- **Make degradation visible.** `via: 'frames-fallback'` is on the result for a reason: a
  degradation nobody can see is one nobody fixes.

---

## 8. Write back what you learn — every session, not eventually

🔴 **This is part of the job, not admin after it.** Every hour at the Flow face produces at least
one fact that cost credits and wall-clock to discover, and the *only* thing that makes the next
session cheaper is that the fact got written down. A finding that stays in a chat transcript is
a finding we will pay for again.

**Route it by kind. Three destinations, and the split is deliberate:**

| You learned… | Goes in | Example |
| --- | --- | --- |
| **How to drive it** — a selector drifted, a control lies, a call collides, a failure impersonates another | **§4 of this skill**, as a new numbered law | Laws 16 (concurrent calls kill each other) and 17 (the label gained a `720p` segment) |
| **How the model behaves** — what wording works, what it invents, what a tier does | [`docs/flow/`](../../../docs/flow/README.md), in the file that owns the subject | "describe the middle" → `video-prompting.md` §4; the hinge fix → §9 |
| **What happened on this shot** — takes, verdicts, why one won | The story's scene file, `docs/stories/<story>/scenes/` | `s00-awakening.md`'s four-run comparison table |

**Rules for writing it back:**

1. **Correct in place, and say the old thing was wrong.** Don't quietly overwrite — a reader who
   remembers the old rule needs to see it struck. `video-prompting.md` §9 keeps the refuted
   version visible above the fix.
2. **Carry the evidence with the claim.** What was run, how many times, on which tier, what the
   comparison was. A rule with no measurement behind it becomes folklore in a month.
3. **Say when it is weak.** `n=2, observed not established` is a useful thing to read. An
   overstated finding is worse than none, because it stops the next person testing.
4. **A finding that contradicts an existing rule is the most valuable kind.** Write it up loudly
   and flag it to the human rather than resolving it quietly — several of our rules are measured
   on this account and should usually win over a blog, but not over a fresh measurement.
5. **Update the count in the heading** when you add a law, and check nothing else cites the old
   number.

**The test:** could someone opening a fresh session tomorrow hit the same wall? If yes, it isn't
written down well enough yet.

---

## 9. Where files live — the scratch folder and the commit gate

**Ruled by Kai 2026-08-21, after scene 0 put 22 stills and 155MB of takes into the repo on the way
to a cut that used three of them.**

Generating is cheap and messy: a finished 56-second scene cost 42 video takes and 22 stills. Almost
all of that is scaffolding. The repo must end up holding the few files that let us *rebuild* the
scene — and nothing else.

### The two documents — and they never reconcile

**Ruled by Kai 2026-08-21.** A story carries two prompt documents. Trying to make the first one
match the second is the mistake — it destroys the only interesting thing about having both.

| | `docs/stories/<story>/prompts.md` | `docs/stories/<story>/scenes/<scene>.md` |
| --- | --- | --- |
| **Role** | **The suggestion board** | **The ledger of record** |
| **Holds** | What we thought we'd shoot, before we'd shot anything | The exact prompts, images and settings that made the cut |
| **Written** | Pre-production, in one pass | At the commit gate, from what happened |
| **Edited to match reality?** | 🔴 **Never** | It *is* reality |

The board's job is to get you moving in five minutes, not to be obeyed. **Once you are on the
path, reinterpret freely** — scene 0's board promised a descent into Dubai and a lens flare; what
got made ends on Earth from orbit with neither, and is better. The board was still worth having.

**The gap between the two documents is the record of how the film was actually made.** A reader
with both sees the plan and the thing, and the distance travelled. Preserve that distance; do not
close it.

### While you are working: nothing goes in the repo

Everything — every still, every take, every contact sheet — lives in the scene's scratch folder.
**🔑 Where that folder is depends on one question, asked before the first generation: is there a
Premiere project?** (Ruled 2026-08-26, Kai.)

**Ask it by calling `premiere_status` first.** It is the cheapest call in the bridge and it always
answers — the `project.path` it returns is the whole decision.

| `premiere_status` says | Scratch root | Why |
| --- | --- | --- |
| a project is open | **`<dirname(project.path)>/clips/<scene>/`** | the edit and the footage live together; Premiere never goes offline-media |
| no project / bridge down | `~/Desktop/<story>-<scene>/` | nowhere better to put it; migrate later |

```
<project>/clips/<scene>/          # takes, candidates, rejects: the whole mess
<project>/clips/<scene>/final/    # only what has been approved
```

### 🔴 That ruling is about MEDIA. The WORDS stay in the repo (2026-08-27)

**`clips/` holds files you can watch. It never holds files you read.**

| Artefact | Home |
| --- | --- |
| Stills, takes, contact sheets, animatics, the graded cut | **`<project>/clips/<scene>/`** |
| Prompts, beat lists, motion plans, rulings, revision logs, the still-owed list | **the repo** — `docs/stories/<story>/scenes/<scene>.md`, and the pre-production board in `docs/stories/<story>/prompts.md` |

**Why it is worth a rule of its own:** it was got wrong on 2026-08-26, one day after the media
ruling landed, by writing a whole prompt sheet out to `clips/…/recut-plates/`. Kai caught it —
*"in my mind, we work on prompts and reference stills inside the repository, and then larger
video iterations happen inside the clips folder."* The media ruling never said otherwise; it just
never said what does **not** go there, and a rule with one half stated gets applied to the other.

A prompt in `clips/` is unversioned, ungreppable, invisible to every other session, and on a
drive that is not backed up. **Write the prompt in the repo, then generate.**

**Create `clips/` if it is not there** — `mkdir -p` it, do not error and do not fall back to the
Desktop just because the folder is missing. Never write generated media to the project root: it
belongs one level down, in `clips/`, beside the other scenes.

Example: a project at `/mnt/d/badcode-videos/<story>/<story>.prproj` puts a scene's scratch in
`/mnt/d/badcode-videos/<story>/clips/<scene>/`. **Scratch folders used to live on the Desktop and no
longer do** (the last five were migrated 2026-08-26); anything still pointing at the Desktop
is stale.

Kai watches from there, so **name files so a human can tell them apart** and tell him the folder,
never a bare filename. `.mp4` is gitignored anyway (`docs/stories/**/storyboard/img/*.mp4`); the
discipline you have to keep yourself is not committing the stills.

**Why this rule exists.** Scratch on the Desktop and scratch on `D:` drifted apart, and it stopped
being obvious where any given scene's footage was — the fear was that clips had been *lost*, when
in fact they had merely been split across two homes. One root, derived from the open project, ends
that class of question.

### At the commit gate: Kai approves a cut

Four steps, in order.

**1. The approved video moves to `final/`.** It stays out of git — it is regenerable and it is
large. `final/` is the answer to "which of these 42 files is the actual scene?"

**2. Copy into the repo ONLY the images Flow generated as images.** This is the whole rule, and it
is much tighter than it sounds:

> **An extracted video frame is never committed. It is recorded as a timestamp into the final
> video.**

Every chain anchor you made with `ffmpeg -sseof` or `flow_scene_save_frame` is, by construction, a
frame of a clip that ended up in the cut. Keep the final video and you can pull it back with one
command. Scene 0 measured this: all five extracted anchors came back from
`s00v3-SEQUENCE.mp4` with a mean pixel difference of 1.2–2.3/255 — codec noise, nothing more.

What survives the rule is only what **no video contains**: the stills Nano Banana generated. For
scene 0's 56-second cut that was **three images out of twenty-two**.

| Commit | Do not commit |
| --- | --- |
| Stills from `flow_generate_image` / `flow_edit_image` that a kept clip was generated FROM | Frames pulled out of a video with `ffmpeg` |
| The rejected candidate ONLY if the scene notes argue from it | Rejected candidates that lost on quality |
| | Any `.mp4` |

**3. Update the scene file so it reconstructs the cut.** A reader with the repo and the final video
must be able to rebuild every beat. That means, per beat: the exact prompt, the model and settings,
the source image **named as either a committed file or a timestamp into the final video**, and any
post step. Add the recovery table:

```markdown
| Anchor | Recover with |
| --- | --- |
| board-anchor | `ffmpeg -ss 24.04 -i final/<scene>.mp4 -frames:v 1 board-anchor.jpg` |
```

**4. Stamp the suggestion board — do not rewrite it.** One line under that scene's heading in
`prompts.md`, naming where the real record lives and how far the shoot drifted:

```markdown
> ✅ **BUILT <date>** as [`scenes/<scene>.md`](<link to the scene's record>).
> Diverged from this board: <what the shoot dropped or changed, in one line>.
> **This section is the pre-production suggestion and is left as written.**
```

Then open the scene file with **what changed from the board and why**. That paragraph is the most
useful thing in the document and it is the first thing that gets skipped.

### The test

**Delete the scratch folder except `final/`. Could you rebuild the scene from the repo plus that
one video?** If yes, you committed enough. If you committed anything beyond that, you committed too
much.

### Capability rulings expire — retest before you let one block work

A ruling that some shot *cannot* be done in Flow is a reading of the models on the day it was
written, and the models move. **Every such ruling carries a date and the one test that would
overturn it, and gets retested before it is allowed to stop anything.**

Worked example, 2026-08-21: `prompts.md` §5 ruled four scenes "not a Flow job" on 2026-08-08,
because legible text is a policy-block trigger and Flow renders text badly. Both halves had stopped
being true. Nano Banana Pro rendered a short line of code on a screen correctly in **4 of 4**
candidates with no block, and Veo held the spelling and spacing intact through an 8s push-in. The
ruling cost two weeks of a scene being considered unshootable.

⚠️ **What the retest did NOT overturn:** text *appearing* — typing character by character, commits
landing to narration timing — is still a post job. Flow makes the plate; post animates the type.
Retest the specific claim, not the general mood.

## Knowledge base

| File | What | Read when |
| --- | --- | --- |
| [`automation-images.md`](../../../docs/flow/automation-images.md) | Stills: selectors, DOM roles, the asset picker, characters, reference images, harvest | A still tool misbehaves, or you're editing the client |
| [`automation-video.md`](../../../docs/flow/automation-video.md) | Motion: completion signals, the compose popover, Frames mode, what a finished clip offers, refine, the picker traps | Same, for video |
| [`platform-controls.md`](../../../docs/flow/platform-controls.md) | Google's feature matrix, credits, watermarking, model auto-switching | Planning a shoot or a budget |
| [`failure-modes.md`](../../../docs/flow/failure-modes.md) | Full failure taxonomy | §3 didn't cover it |
| [`post-production.md`](../../../docs/flow/post-production.md) | 🔴 **The ffmpeg half.** The Veo-or-post decision, tested recipes, the resolution ceiling | §0 — before generating, and after every clip lands |
| `packages/flow-mcp/README.md` | Tool schemas and the client's own contract | Editing the server |

⚠️ **Both automation docs are chronological logs, not manuals.** They record what was learned
and when, corrections marked in place — which is why they are trustworthy and why they are hard
to read straight through. **§4 above is the distillation**; go to the files for the DOM detail
behind a specific failure, not to learn the system.

**Known stale, as of the 2026-08-20 audit** (left in place because they are the record of why
the code exists, not because they are current):

- Both files open with a **"TL;DR — the loop that works"** describing a hand-driven
  Playwright-MCP session with `browser_run_code_unsafe`. The MCP does all of it now. Read them
  as history.
- They refer to a **`badcode flow` command** that was never built; it became `@badcode/flow-mcp`.
- `automation-images.md` **"Still to spike"** items 3 and 4 are answered — aspect is a per-turn
  control (`crop_` popover) and rate limiting is documented in `platform-controls.md` §9.
- The **Characters** section carries two superseded recipes above the current map. The ⚠️
  markers are accurate; read to the bottom of the section before acting on anything in it.
