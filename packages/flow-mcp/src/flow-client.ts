import { basename, dirname, join } from 'node:path'
import { rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { copyFile, mkdir, mkdtemp, rename, unlink, writeFile } from 'node:fs/promises'
import { chromium, type Browser, type Locator, type Page } from 'playwright'
import { collectNewCanvases, pickActiveCanvas, type CanvasImg } from './canvas'
import { toCanvasImgs, SCRAPE_IMGS, type RawImg } from './dom'
import { harvestToFile, contentTypeOf } from './harvest'
import { pickProject, projectIdFromHref, toProjectSummaries, SCRAPE_PROJECTS, type ProjectTile, type ProjectSummary } from './project'
import {
  batchOutPath,
  emptyBatchAccumulator,
  finalizeBatch,
  foldBatchOutcome,
  planBatch,
  type BatchItem,
  type BatchOutcome,
  type BatchResult,
} from './batch'
export type { BatchItem, BatchFailure, BatchResult } from './batch'
import { candidateOutPath } from './candidates'
import { escapeRegExp, isBoxCleared, modelAlreadySelected, videoModelAlreadySelected, canonicalVideoModel, aspectAlreadySelected, videoDurationAlreadySelected, videoCountAlreadySelected, usesLengthSlider, SLIDER_MIN_SECONDS } from './compose'
import { existsSync, readFileSync } from 'node:fs'
import { jpegSize } from './jpeg-size'
import { isCopyOfAny, thumbPrint } from './ref-copy'
import { mediaIdFromContentUrl } from './media-url'
import { dumpLines } from './page-dump'
import { DOWNLOAD_LOCK, withLock } from './lock'
import { chooseVideoMode, refineRequestError, videoRequestError } from './video-mode'
import {
  sceneUrl,
  parseSceneUrl,
  parseAnySceneUrl,
  extendModelFromLabel,
  sceneExtendError,
  ADD_CLIP_BUTTON_RE,
  EXTEND_MENU_ITEM_RE,
  EXTEND_CHIP_RE,
  SAVE_FRAME_RE,
  SAVED_FRAME_QUERY,
  fromTimecode,
  SKIP_NEXT_RE,
  type FramePosition,
} from './scene'
import { classifyCard, newCardsSince, ANY_CARD_RE, type CardState } from './failure-card'
import { parseMediaOptions, SCRAPE_MEDIA_OPTIONS, type RawMediaOption, type MediaListItem } from './media-list'
import { parseCharacters, SCRAPE_CHARACTERS, type RawCharacterRow, type CharacterListItem } from './character-list'
import { toAnimateTiles, chooseAnimateTarget, attachedWrongSource, type AnimateTile, type RawAnimateTile } from './animate-target'

/**
 * ⚠️ MOVED 2026-09-13. Google rebuilt Flow (React → Angular) and moved it from
 * `labs.google/fx/tools/flow` to `flow.google.com`; the old address now redirects. Projects are
 * `/project/<id>` at the ROOT, the projects grid is `/`. See docs/flow/automation-2026-09-rebuild.md.
 */
const FLOW_URL = 'https://flow.google.com'
/** The projects grid — the bare origin, with or without a trailing slash or query. */
const PROJECTS_LIST_RE = /^https:\/\/flow\.google\.com\/?(\?.*)?$/
const FLOW_HOST_RE = /^https:\/\/flow\.google\.com\//
const DEFAULT_ENDPOINT = `http://localhost:${process.env.FLOW_CDP_PORT ?? '9222'}`
/** window.name prefix of a tab a pool worker owns (FlowClient.openTab). */
export const POOL_TAB_PREFIX = 'badcode-pool:'
/** True for a tab a pool worker opened. A page that can't answer (crashed, mid-navigation) is not one. */
export async function isPoolTab(p: Page): Promise<boolean> {
  const name = await p.evaluate(() => window.name).catch(() => '')
  return typeof name === 'string' && name.startsWith(POOL_TAB_PREFIX)
}
const TURN_TIMEOUT_MS = 90_000
// An uploaded reference that has not shown up in the picker after 30 s is stuck, not slow: a ~1 MB still
// lands in a few seconds. Jack, 2026-11-12: "refresh the page and try again instead of waiting".
const UPLOAD_READY_MS = 30_000
/**
 * 🔴 NO DEFAULT MODEL OR ASPECT (2026-10-29, design/2026-10-29-style-leak-audit.md §1). Until then
 * an image call with no `model` became "Nano Banana Pro" and a video call "Veo 3.1 Fast" at 16:9 —
 * a choice nobody made, applied to every story. Model and aspect are the story's (its look.md,
 * docs/stories/STYLE.md), so every generating call must name them and these throw if it doesn't.
 *
 * Engine facts kept for the record: Flow's compose bars start on "Nano Banana 2" and RESET to it
 * on navigation, so the model is asserted per generation, never once per session; the video
 * Settings panel RESETS to Omni Flash on a fresh project (automation-video.md:20).
 */
export type VideoAspect = '16:9' | '9:16'
const IMAGE_MODELS_HINT = '"Nano Banana 3" (the newest, our default since 2026-12-10; 0 credits on Ultra), "Nano Banana 2.1", "Nano Banana 2 Lite" or "Nano Banana Pro" (retired 2026-12-22)'
const VIDEO_MODELS_HINT = 'e.g. "Omni Flash", "Veo 3.1 Lite", "Veo 3.1 Fast", "Veo 3.1 Quality"'
export function requireImageModel(model: string | undefined, where: string): string {
  if (!model)
    throw new Error(
      `MODEL_REQUIRED: ${where} needs an image \`model\` (${IMAGE_MODELS_HINT}) — take it from the story's look.md. There is no default.`,
    )
  return model
}
export function requireVideoModel(model: string | undefined, where: string): string {
  if (!model)
    throw new Error(
      `MODEL_REQUIRED: ${where} needs a video \`model\` (${VIDEO_MODELS_HINT}) — take it from the story's look.md. There is no default.`,
    )
  return canonicalVideoModel(model)
}
export function requireVideoAspect(aspect: VideoAspect | undefined, where: string): VideoAspect {
  if (!aspect)
    throw new Error(`ASPECT_REQUIRED: ${where} needs an \`aspect\` ("16:9" or "9:16") — take it from the story's look.md. There is no default.`)
  return aspect
}
/**
 * Flow's OWN default clip length (an engine default, not a BadCode choice), and therefore the
 * length of every clip made before the duration control was discovered. Asserted on every video
 * call — see generateVideo. A story's length comes from its look.md; pass durationSeconds.
 */
const DEFAULT_VIDEO_DURATION = 8
const VIDEO_TIMEOUT_MS = 8 * 60_000
/**
 * How long to keep waiting for a multi-output turn's SIBLING clips after the first one lands.
 * They arrive within seconds of each other; without this bound, a turn that produces fewer clips
 * than requested would burn the whole eight-minute timeout before returning the ones it got.
 */
const VIDEO_SIBLING_GRACE_MS = 90_000
/**
 * Ceiling for a clip Flow has explicitly told us is QUEUED. Observed live 2026-08-12: a Veo
 * Quality clip sat in the "high demand" queue past the 8-minute timeout and was reported as a
 * TIMEOUT despite being healthy and already paid for. The queue is Google's, not ours, so the
 * only sane response is to keep waiting — but with a hard stop, so a permanently stuck queue
 * cannot hang a caller indefinitely.
 */
const VIDEO_QUEUED_TIMEOUT_MS = 25 * 60_000
// Image/grid polls are cheap in-page DOM scrapes, so poll fast (~1s of discovery latency).
const POLL_MS = 1_000
/** Short side below which a Character upload is refused up front (see uploadOnCharacterStage). */
const MIN_CHARACTER_IMAGE_SIDE = 400
// The video poll additionally makes a content-type HTTP request per candidate media, so keep it
// a touch slower to stay polite to Flow's media endpoint over the minutes-long generation wait.
const VIDEO_POLL_MS = 3_000

/**
 * 🔴 2026-09-19. The floor under "a new tile appeared, so my clip is done".
 *
 * The gaze run harvested the SAME pre-existing clip twice, byte for byte, returning in
 * seconds both times. Cause: the project gallery lazy-loads its thumbnails, and
 * `generateVideoRebuilt` snapshots `before` immediately after `reloadProject()`. In a
 * project with enough media the snapshot races the gallery's own render, so it captures a
 * partial set — and every tile that loads in afterwards reads as NEW. The first one found
 * is then downloaded as "the clip we just made", which is how two different prompts came
 * back as one file.
 *
 * Two guards, because either alone is a coin flip: `settleVideoTiles` makes the snapshot
 * complete before submitting, and this floor makes a false positive impossible to act on —
 * no Veo generation has ever come back in under a minute (Fast measured ~60-110s), so a
 * tile appearing inside this window is the gallery catching up, never our clip.
 */
const VIDEO_MIN_RENDER_MS = 25_000

/** How long `submitVideo` will wait for proof Flow took the job. See `confirmSubmitted`. */
const SUBMIT_CONFIRM_MS = 20_000
/**
 * How long to watch for an upload-refused toast before calling the upload good.
 *
 * Flow emits no success signal, only a failure one, and measured 2026-09-21 the toast appeared
 * between 2 and 8 seconds after the file was handed over. Ten seconds clears that with room and
 * is paid once per still — cheap against a refusal surfacing as a 90s picker timeout instead.
 */
const UPLOAD_VERDICT_MS = 10_000

export interface ImageResult { path: string; mediaId: string; width: number; height: number }
export interface EditResult { candidates: ImageResult[]; partial?: boolean }
export interface MediaResult { path: string; mediaId: string }
/**
 * A clip, plus which source path produced it. `via` is only set when generateVideo did NOT take
 * the path the request implied — today that means Animate degraded in a busy project and Frames
 * carried it. Absent = the expected path ran.
 */
export interface VideoResult extends MediaResult {
  /**
   * 'frames-fallback' — generateVideo's Animate path degraded and Frames carried it.
   * 'scene-extend'   — the clip came from Scene Builder's Extend, not the compose bar, so it
   *                    ran on whatever tier Flow pins Extend to rather than the requested one.
   */
  via?: 'frames-fallback' | 'scene-extend'
  /** Every clip the turn produced, when `count` asked for more than one. */
  candidates?: MediaResult[]
  /** Set when fewer clips arrived than were asked for — the ones that did are still valid. */
  partial?: boolean
}
/**
 * What an Extend produces: a LONGER SCENE, not a new clip file. There is no path/mediaId here
 * because Flow does not emit one — export the assembled scene with the scene editor's Download
 * control, or pull stills out of it with flow_scene_save_frame.
 */
export interface SceneExtendResult {
  sceneId: string
  url: string
  durationSeconds: number
  previousDurationSeconds?: number
  addedSeconds?: number
  model: string | null
  via: 'scene-extend'
}
export interface CharacterRef { name: string }
export interface FlowStatus { loggedIn: boolean; projectOpen: boolean; url: string }
/**
 * One request shape for every video mode. `startImage`/`endImage` are what select the mode —
 * see `generateVideo`. Both optional, because "neither" is a legitimate ask (text to video).
 */
export interface VideoRequest {
  motion: string
  /** Cast a Flow Character in the turn — its chip goes inline in the prompt, as for images. */
  character?: string
  outPath: string
  startImage?: string
  endImage?: string
  model?: string
  aspect?: VideoAspect
  count?: number
  durationSeconds?: number
}
export interface VideoRefineRequest {
  /** The clip to refine, by the `mediaId` generate_video returned — NOT a local file path. */
  mediaId: string
  /** The NEW motion prompt. It replaces the original, which is returned as `originalPrompt`. */
  motion: string
  outPath: string
  model?: string
  /** Omit to keep the original turn's length, which Reuse prompt restores. */
  durationSeconds?: number
}
/** One frame slot as scraped from the compose bar — see SCRAPE_FRAME_SLOTS. */
interface RawFrameSlot { text: string; images: number }

export class FlowClient {
  private constructor(private browser: Browser, private page: Page) {}

  /**
   * Failure-card texts present when the current turn started. Flow never clears a failed
   * generation's card, so this is what separates "this prompt was refused" from "this project
   * has been used before". Set by markTurnStart(); empty means every card counts as new,
   * which is correct for a fresh page.
   */
  private cardBaseline: string[] = []

  /** The most recently harvested media id — what `refine` attaches on the rebuilt UI. */
  private lastMediaId: string | null = null

  /** Attach to the already-logged-in Chrome launched by scripts/flow-chrome.sh. */
  static async connect(endpoint = DEFAULT_ENDPOINT): Promise<FlowClient> {
    const browser = await attach(endpoint)
    const context = browser.contexts()[0]
    if (!context) throw new Error('NO_CONTEXT')
    // Tabs a pool worker opened (openTab) belong to that worker: never attach to one, or a session's
    // MCP call lands in a worker's compose bar mid-submit (law 16, across tabs).
    const pages: Page[] = []
    for (const p of context.pages()) if (!(await isPoolTab(p))) pages.push(p)
    // Prefer an already-open project page; fall back to any Flow page.
    let page =
      pages.find((p) => FLOW_HOST_RE.test(p.url()) && /\/project\//.test(p.url())) ??
      pages.find((p) => FLOW_HOST_RE.test(p.url()))
    if (!page) {
      page = pages[0] ?? (await context.newPage())
      await page.goto(FLOW_URL, { waitUntil: 'domcontentloaded' })
    }
    return new FlowClient(browser, page)
  }

  /**
   * Open a NEW tab in the signed-in browser and drive only that (2026-11-17, the tab pool). Each tab
   * has its own compose bar, so K workers in K tabs run side by side where two calls into one tab
   * kill each other (law 16). The tab is tagged so `connect` skips it, and `closeTab` closes it.
   */
  static async openTab(endpoint = DEFAULT_ENDPOINT, url = FLOW_URL, tag = 'worker'): Promise<FlowClient> {
    const browser = await attach(endpoint)
    const context = browser.contexts()[0]
    if (!context) throw new Error('NO_CONTEXT')
    const page = await context.newPage()
    // window.name survives same-site navigations and reloads, so the tag sticks for the tab's life.
    await page.addInitScript((n) => { if (!window.name.startsWith('badcode-pool')) window.name = n }, `${POOL_TAB_PREFIX}${tag}`)
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await page.evaluate((n) => { window.name = n }, `${POOL_TAB_PREFIX}${tag}`)
    return new FlowClient(browser, page)
  }

  /**
   * Re-attach to a tab `openTab(…, tag)` opened earlier (2026-11-18, the Flow queue). The queue gives
   * every job a FRESH attachment, the way the MCP server gives every tool call one: a Playwright
   * attachment held for a long time was measured to misfire clicks (server.ts, 2026-09-17).
   * Throws TAB_GONE when no tab carries the tag (closed by hand, or Chrome restarted).
   */
  static async attachTab(endpoint = DEFAULT_ENDPOINT, tag: string): Promise<FlowClient> {
    const browser = await attach(endpoint)
    const context = browser.contexts()[0]
    if (!context) {
      await detach(browser)
      throw new Error('NO_CONTEXT')
    }
    for (const p of context.pages()) {
      if ((await p.evaluate(() => window.name).catch(() => '')) === `${POOL_TAB_PREFIX}${tag}`) return new FlowClient(browser, p)
    }
    await detach(browser)
    throw new Error(`TAB_GONE: no Flow tab tagged ${tag}`)
  }

  /** Close this client's tab (a pool worker's own), then detach. Never call it on a `connect` client. */
  async closeTab(): Promise<void> {
    await this.page.close().catch(() => {})
    await detach(this.browser)
  }

  async status(): Promise<FlowStatus> {
    const url = this.page.url()
    // Logged out → Flow bounces to an accounts/sign-in URL.
    const loggedIn = !/accounts\.google\.com|signin/i.test(url) && FLOW_HOST_RE.test(url)
    const projectOpen = /\/project\//.test(url)
    return { loggedIn, projectOpen, url }
  }

  /**
   * Click the "add_2 New project" button and wait for the resulting /project/<id> URL. Shared
   * by ensureProject() (only-if-needed) and createProject() (always) so there is one place that
   * knows how to fire this control. A plain React button, per the click-hardening rules above
   * (not a Radix trigger), so forceClick's native el.click() is the right recipe — this used to
   * be a banned `.click({ force: true })` here.
   */
  private async clickNewProjectButton(): Promise<void> {
    const newProject = this.page.getByRole('button', { name: /New project/i })
    await this.forceClick(newProject)
    await this.page.waitForURL(/\/project\//, { timeout: TURN_TIMEOUT_MS })
  }

  private async ensureProject(): Promise<void> {
    if (/\/project\//.test(this.page.url())) return
    await this.clickNewProjectButton()
  }

  /**
   * Like ensureProject(), but also recovers from a prior turn leaving the page on a
   * sub-route (e.g. /characters, /character/<id>) that has neither the sidebar nor the
   * create bar — both createCharacter() and the generate/edit turns need the canvas root.
   * A failed createCharacter() attempt is the known way to strand the page there (mapped
   * live 2026-08-11), so re-navigate to the bare project URL rather than trust ensureProject()'s
   * looser "/project/" match.
   */
  private async ensureProjectRoot(): Promise<void> {
    await this.ensureProject()
    if (/\/project\/[0-9a-f-]+\/?$/.test(this.page.url())) {
      // ⚠️ The URL alone stopped being proof that the compose bar is on screen (2026-08-14).
      // The redesign's left-nav sections — Characters, Scenes, Uploads — swap the pane WITHOUT
      // touching the URL, and the prompt box does not exist on them. `ensureCharactersSection()`
      // leaves the page in exactly that state, so `listCharacters()` followed by any generate
      // failed on a missing prompt box while the URL looked perfectly correct.
      //
      // Re-navigating is the reset: `goto` on the bare project URL lands back on All Media.
      if (await this.promptBox().isVisible().catch(() => false)) return
    }
    const m = this.page.url().match(/\/project\/([0-9a-f-]+)/)
    if (!m) throw new Error('NOT_IN_PROJECT')
    await this.page.goto(`${FLOW_URL}/project/${m[1]}`, { waitUntil: 'domcontentloaded' })
    await this.promptBox().waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
  }

  /**
   * Open an existing project by `id` (preferred, when known) or `name` (matched against the
   * projects grid). At least one must be given.
   *
   * `id` navigates straight to `/project/<id>` via `page.goto`, following ensureProjectRoot's
   * existing navigation pattern (goto, then wait for the prompt box to hydrate) rather than
   * touching the grid at all — this is the reliable path when a tile has lost its `<a href>`
   * (automation-images.md:269-276: those tiles are invisible to SCRAPE_PROJECTS, and even a
   * successful synthetic click on one does not navigate), since it never needs a tile to click.
   *
   * `name` keeps the original grid-scan behaviour unchanged.
   */
  async openProject(opts: { name?: string; id?: string }): Promise<void> {
    if (opts.id) {
      await this.page.goto(`${FLOW_URL}/project/${opts.id}`, { waitUntil: 'domcontentloaded' })
      await this.promptBox().waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
      return
    }
    const name = opts.name
    if (!name) throw new Error('PROJECT_ID_OR_NAME_REQUIRED')
    // Always start from the projects list so the name match is honoured even if a
    // different project is already open.
    if (/\/project\//.test(this.page.url()) || !FLOW_HOST_RE.test(this.page.url())) {
      await this.page.goto(FLOW_URL, { waitUntil: 'domcontentloaded' })
    }
    // The project grid hydrates AFTER domcontentloaded, so poll the scrape until the
    // named project appears rather than reading an empty list once.
    const deadline = Date.now() + TURN_TIMEOUT_MS
    let href: string | null = null
    while (Date.now() < deadline) {
      const tiles = (await this.page.evaluate(`(${SCRAPE_PROJECTS})()`)) as ProjectTile[]
      href = pickProject(tiles, name)
      if (href) break
      await this.page.waitForTimeout(POLL_MS)
    }
    if (!href) throw new Error('PROJECT_NOT_FOUND')
    // SPA-navigate by clicking the project tile. A second hard goto (list -> project)
    // races the app's hydration and tips it into its client-side error boundary.
    // Plain anchor, not a Radix trigger — forceClick's native el.click() is the recipe here
    // (this used to be a banned `.click({ force: true })`).
    await this.forceClick(this.page.locator(`a[href="${href}"]`).first())
    await this.page.waitForURL(/\/project\//, { timeout: TURN_TIMEOUT_MS })
    // The create bar hydrates after navigation; wait for the (enabled) prompt textbox
    // before returning so callers never interact with a half-rendered editor.
    await this.promptBox().waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
  }

  /**
   * List every project tile the grid currently renders. Navigates to the projects list first
   * if we aren't already there (mirrors openProject's name-match branch).
   *
   * The grid hydrates AFTER domcontentloaded (the same reality openProject's poll loop already
   * works around), so this gives it a short grace window rather than trusting one immediate
   * read. Unlike openProject's poll (which chases one SPECIFIC name for up to the full turn
   * timeout, because a late-arriving match is worth the wait), an empty scrape here is
   * ambiguous between "still hydrating" and "genuinely zero projects" — so the window is short
   * (a few seconds), not 90s of blocking on what might just be an empty account.
   *
   * Never throws on the href-less-tile bug (automation-images.md:269-276) — see
   * `toProjectSummaries` — so a partial list beats an error.
   */
  async listProjects(): Promise<ProjectSummary[]> {
    if (!PROJECTS_LIST_RE.test(this.page.url())) {
      await this.page.goto(FLOW_URL, { waitUntil: 'domcontentloaded' })
    }
    const deadline = Date.now() + 15_000
    let tiles: ProjectTile[] = []
    while (Date.now() < deadline) {
      tiles = (await this.page.evaluate(`(${SCRAPE_PROJECTS})()`)) as ProjectTile[]
      if (tiles.length) break
      await this.page.waitForTimeout(POLL_MS)
    }
    return toProjectSummaries(tiles)
  }

  /**
   * ⚠️ GUESSED locator: automation-images.md:280 records only that fill()/keystrokes on the
   * project title textbox both revert on blur — no accessible name or selector for the field
   * itself is recorded anywhere. `promptBox()` is known to have NO accessible name
   * ("no own placeholder text", automation-images.md), so scoping to a NAMED textbox here at
   * least cannot collide with it. Best-effort only: if nothing matches, or the fill doesn't
   * survive blur (the documented, expected outcome), this silently no-ops — `createProject`
   * never trusts this value, it always reads the real name back afterward via the projects
   * list. Not attempted: any selector beyond fill+blur, since the doc already records BOTH
   * fill and keystrokes failing and there is no live evidence a different mechanism would
   * fare better.
   */
  private async attemptRenameProject(name: string): Promise<void> {
    try {
      const title = this.page.getByRole('textbox', { name: /project name|untitled/i }).first()
      if (!(await title.count())) return
      await title.fill(name)
      await title.evaluate((el) => (el as HTMLElement).blur())
    } catch {
      // Best-effort — never throw. createProject reads back whatever actually stuck.
    }
  }

  /**
   * Read whatever the project is ACTUALLY named right now. Never trusts a requested rename —
   * renaming is documented as un-automatable (automation-images.md:280) — so this re-derives the
   * name from Flow's own state, in order of confidence, and never throws:
   *   1. The projects-list tile matching `id` (SCRAPE_PROJECTS/toProjectSummaries — the same
   *      evidenced mechanism openProject/pickProject already rely on).
   *   2. ⚠️ GUESSED fallback: whatever attemptRenameProject's guessed title-textbox locator
   *      currently holds, if it matched anything.
   *   3. The empty string, meaning "unknown" — deliberately NOT a guessed default. Flow does
   *      not name new projects "Untitled Project" (the earlier guess here, extrapolated from
   *      "Untitled Character"): confirmed live 2026-08-12, a fresh project is named after its
   *      creation time, e.g. "Aug 12, 09:07 AM". Since that string is unpredictable, inventing
   *      one would hand callers a name that does not match any tile — worse than admitting we
   *      could not read it, because it looks authoritative.
   */
  private async readProjectName(id: string): Promise<string> {
    try {
      await this.page.goto(FLOW_URL, { waitUntil: 'domcontentloaded' })
      const deadline = Date.now() + 15_000
      while (Date.now() < deadline) {
        const tiles = (await this.page.evaluate(`(${SCRAPE_PROJECTS})()`)) as ProjectTile[]
        const hit = tiles.find((t) => projectIdFromHref(t.href) === id)
        if (hit?.name) return hit.name
        await this.page.waitForTimeout(POLL_MS)
      }
    } catch {
      // fall through to the guessed in-page probe
    }
    try {
      const title = this.page.getByRole('textbox', { name: /project name|untitled/i }).first()
      const value = await title.inputValue({ timeout: 2_000 })
      if (value) return value
    } catch {
      // fall through: report "unknown" rather than invent a name
    }
    return ''
  }

  /**
   * Create a brand-new Flow project and return its actual `{ id, name }`. Extracted out of
   * ensureProject()'s "click New project" step so it is independently callable and returns
   * something.
   *
   * `name` is BEST-EFFORT — see attemptRenameProject/readProjectName. The caller MUST use the
   * returned `name`, never the one it passed in: renaming a Flow project via the title textbox
   * is documented as un-automatable (fill and keystrokes both revert on blur,
   * automation-images.md:280), so this attempts it, then reports back whatever Flow actually
   * settled on rather than assuming the attempt worked.
   *
   * Ends back inside the new project (readProjectName briefly leaves to confirm the name via
   * the projects list) so a caller can chain a generation call immediately.
   */
  async createProject(name?: string): Promise<{ id: string; name: string }> {
    // The "New project" button only exists on the projects LIST. Unlike ensureProject(), which
    // is a no-op when a project is already open, this must always make a new one — so from
    // inside a project it has to go back to the list first, or it spends the full 30s timeout
    // waiting for a button that cannot be on the page (hit live 2026-08-12, calling
    // createProject straight after another smoke script left the browser inside a project).
    if (!PROJECTS_LIST_RE.test(this.page.url())) {
      await this.page.goto(FLOW_URL, { waitUntil: 'domcontentloaded' })
    }
    await this.clickNewProjectButton()
    await this.promptBox().waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
    const m = this.page.url().match(/\/project\/([0-9a-f-]+)/)
    if (!m) throw new Error('NOT_IN_PROJECT')
    const id = m[1]!
    if (name) await this.attemptRenameProject(name)
    const actualName = await this.readProjectName(id)
    await this.page.goto(`${FLOW_URL}/project/${id}`, { waitUntil: 'domcontentloaded' })
    await this.promptBox().waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
    return { id, name: actualName }
  }

  // --- Click hardening (mapped live 2026-07-14, automation-images.md "Click reliability on WSLg") ---
  // Playwright's actionability "stable" check stalls on this UI (persistent animation) and
  // trusted CDP pointer input can silently miss, so each control type gets the recipe that
  // actually fires its handler. A bare click with default actionability is banned in this file.

  /**
   * Plain React buttons (submit, Upload media, Add to Prompt): in-page native el.click().
   * Coordinate-based clicks (even force:true) are untrustworthy on this rig — the WSLg
   * window's input pipeline scales coordinates, so pointer clicks can land on the wrong
   * element entirely (observed live 2026-07-14: a force-click on "Add to Prompt" hit
   * "Upload media" and opened a second file chooser).
   */
  /**
   * Download one media item's ORIGINAL bytes to `outPath` through the tile's own
   * `More options → Download` menu.
   *
   * ⚠️ REBUILT 2026-09-13. The old route fetched `labs.google/fx/api/trpc/media.getMediaUrlRedirect
   * ?name=<id>`; on the rebuilt app that URL returns the SPA's HTML with a 200, so it "succeeds"
   * and writes a web page to disk. The tile src (`flow.google.com/asb/<token>=s1600-rw`) is a
   * RE-ENCODED copy — measured: `=s0` gives the right pixel size at HALF the bytes (250 KB vs
   * 523 KB), and a video's tile src streams a 2.4 Mbps transcode of a 4.2 Mbps original. The
   * Download menu is byte-identical to the signed `flow-content.google` original (md5 matched for
   * both an image and a video), so it is the only route that gives us what Flow actually made.
   *
   * Images download on the first click; videos open a size submenu first, where
   * "720p Original size" is the original; "1080p Upscaled" is free and is what we take (Kai, 2026-11-27);
   * "4K Upscaled · 50 credits" is never picked.
   */
  private async harvestMedia(mediaId: string, outPath: string): Promise<void> {
    this.lastMediaId = mediaId
    const img = this.page.locator(`img[data-media-id="${mediaId}"]`).first()
    if (!(await img.count())) {
      // Pre-rebuild UI (or a surface that never renders a tile): keep the old redirect route.
      await harvestToFile(this.page.request, mediaId, outPath)
      return
    }
    const tile = this.page.locator('flow-image-tile, flow-video-tile').filter({ has: img }).first()
    await this.downloadFromTile(tile, outPath)
  }

  /** Drive a tile's `More options → Download` menu and save what it produces. */
  private async downloadFromTile(tile: Locator, outPath: string): Promise<string> {
    await tile.scrollIntoViewIfNeeded().catch(() => {})
    const more = tile.getByRole('button', { name: 'More options' })
    await tile.hover().catch(() => {})
    if (!(await more.isVisible().catch(() => false))) await this.hoverElement(tile)
    await more.waitFor({ state: 'visible', timeout: 10_000 })
    // 2026-11-18 (the Flow queue): the whole download runs under DOWNLOAD_LOCK and points Chrome's one
    // download folder at a folder of its own, then reads the file Chrome names by its guid, instead of trusting
    // Playwright's download object. With several tabs (and the MCP) attached at once, Playwright's object
    // pointed at whichever connection attached last and the rest failed with ENOENT. Same method as
    // scripts/scene/run.mts's download(), which ran clean across the 2026-11-17 pool runs.
    return withLock(DOWNLOAD_LOCK, () => this.downloadFromTileLocked(more, outPath), { who: 'download' })
  }

  private async downloadFromTileLocked(more: Locator, outPath: string): Promise<string> {
    const ps = await this.page.context().newCDPSession(this.page)
    const { targetInfo } = (await ps.send('Target.getTargetInfo')) as { targetInfo: { browserContextId?: string } }
    await ps.detach().catch(() => {})
    const cdp = await this.browser.newBrowserCDPSession()
    const dir = await mkdtemp(join(tmpdir(), 'flowdl-'))
    // The download's own URL is a blob, so catch the signed original Flow fetches to build it —
    // `flow-content.google/<kind>/<uuid>` is the only place a VIDEO's media id is visible at all.
    const contentUrls: string[] = []
    const onRequest = (r: { url(): string }) => { if (r.url().includes('flow-content.google/')) contentUrls.push(r.url()) }
    try {
      // A tab in Chrome's DEFAULT context fails "Failed to find browser context for id …" when its id is named
      // (Jack, 2026-11-18, run.mts); the default context is addressed by leaving the id out, so retry that way.
      const dl = { behavior: 'allowAndName' as const, downloadPath: dir, eventsEnabled: true }
      try {
        await cdp.send('Browser.setDownloadBehavior', { ...dl, ...(targetInfo.browserContextId ? { browserContextId: targetInfo.browserContextId } : {}) })
      } catch (e) {
        if (!/Failed to find browser context/.test(String((e as Error)?.message ?? e))) throw e
        await cdp.send('Browser.setDownloadBehavior', dl)
      }
      let began = ''
      let guid = ''
      // Armed BEFORE the click: an image downloads immediately on `Download` (measured — a listener armed
      // afterwards missed it).
      const done = new Promise<string>((ok, bad) => {
        const t = setTimeout(() => bad(new Error('DOWNLOAD_TIMEOUT: Flow never finished the download')), TURN_TIMEOUT_MS * 3)   // the 1080p upscale takes ~45 s
        cdp.on('Browser.downloadWillBegin', (e: { guid: string; url: string }) => { if (!guid) { guid = e.guid; began = e.url } })
        cdp.on('Browser.downloadProgress', (e: { guid: string; state: string }) => {
          if (guid && e.guid !== guid) return
          if (e.state === 'completed') { clearTimeout(t); ok(e.guid) }
          else if (e.state === 'canceled') { clearTimeout(t); bad(new Error('DOWNLOAD_CANCELED')) }
        })
      })
      done.catch(() => {})
      this.page.on('request', onRequest)
      await more.click()
      // Match on text, not accessible name: a submenu item's name also carries its arrow, so an
      // anchored name regex missed it on freshly generated images (measured 2026-09-13).
      const item = this.page.locator('.cdk-overlay-container [role="menuitem"]').filter({ hasText: /^\s*download\s*Download\s*$/ }).first()
      await item.waitFor({ state: 'visible', timeout: 10_000 })
      await item.click()
      // Generated media opens a size submenu (uploads download at once). Only "Original size" is
      // the untouched file; every other row is an upscale or a GIF, and the 4K one costs credits.
      const original = this.page.locator('.cdk-overlay-container [role="menuitem"]').filter({ hasText: /Original size/i }).first()
      const first = await Promise.race([
        done.then(() => 'download' as const),
        original.waitFor({ state: 'visible', timeout: 8_000 }).then(() => 'submenu' as const).catch(() => 'none' as const),
      ])
      // 2026-11-27 (Kai: "we should always generate at 1080p"): a video's submenu has a free "1080p Upscaled" row
      // (about 45 s to make; measured on Karen r15). Take it; "720p Original size" only if it is missing.
      const hd = this.page.locator('.cdk-overlay-container [role="menuitem"]').filter({ hasText: /1080p\s*Upscaled/i }).first()
      if (first === 'submenu') {
        if (await hd.isVisible().catch(() => false)) await hd.click()
        else await original.click()
      }
      const id = await done
      await mkdir(dirname(outPath), { recursive: true })
      await copyFile(join(dir, id), outPath)
      // The menu usually closes itself; an Escape on a closed menu is harmless.
      await this.page.keyboard.press('Escape').catch(() => {})
      return [began, ...contentUrls.reverse()].find((u) => mediaIdFromContentUrl(u)) ?? began
    } finally {
      this.page.off('request', onRequest)
      await cdp.detach().catch(() => {})
      rmSync(dir, { recursive: true, force: true })
    }
  }

  /** True on the 2026-09-13 Angular rebuild at flow.google.com. */
  private isRebuilt(): boolean {
    return FLOW_HOST_RE.test(this.page.url())
  }

  /**
   * Fail in milliseconds, naming the feature, for any tool not yet re-mapped onto the rebuild —
   * rather than letting it hunt for React-era controls and burn a 90 s timeout that looks like a
   * policy block (the single most expensive confusion in this codebase).
   */
  private assertMappedOnRebuild(feature: string): void {
    if (this.isRebuilt()) {
      throw new Error(`FLOW_REBUILD_UNMAPPED: ${feature} has not been re-mapped onto the rebuilt Flow (flow.google.com, 2026-09-13) yet`)
    }
  }

  private async forceClick(locator: Locator): Promise<void> {
    await locator.evaluate((el) => (el as HTMLElement).click())
  }

  /** Radix menu/dialog triggers (crop_ config, add_2 picker): synthetic pointer sequence. */
  private async pointerClick(locator: Locator): Promise<void> {
    await locator.evaluate((el) => {
      const opts: PointerEventInit = { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons: 1 }
      el.dispatchEvent(new PointerEvent('pointerdown', opts))
      el.dispatchEvent(new PointerEvent('pointerup', { ...opts, buttons: 0 }))
      el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }))
    })
  }

  /** Radix tabs (Image / aspect / count / picker tabs): focus + mouse sequence selects. */
  private async tabClick(locator: Locator): Promise<void> {
    await locator.evaluate((el) => {
      ;(el as HTMLElement).focus()
      for (const type of ['mousedown', 'mouseup', 'click'] as const) {
        el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, button: 0 }))
      }
    })
  }

  /**
   * Reveal a hover-only overlay (a media tile's `more_vert` action button, which only mounts
   * on hover) via synthetic pointer/mouse events, NOT Playwright's coordinate-based `.hover()`.
   * automation-images.md:236-242 documents coordinate input as untrustworthy on this rig — the
   * WSLg window's input pipeline scales coordinates, so a trusted pointer move can land on the
   * wrong element (or the right element at the wrong point) even where a click with the same
   * mechanism would at least fail loudly. A hover has no "did it land" signal of its own, so
   * getting the coordinates wrong here fails silently instead — worse than a missed click, not
   * better. `pointerover`/`mouseover` bubble, so dispatching them at the target element reaches
   * React's root-level listeners the same way the app's own onMouseEnter handling would.
   */
  private async hoverElement(locator: Locator): Promise<void> {
    await locator.evaluate((el) => {
      const opts: PointerEventInit = { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true }
      el.dispatchEvent(new PointerEvent('pointerover', opts))
      el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, cancelable: true }))
      el.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, cancelable: true }))
    })
  }

  /**
   * Upload local file(s) by setting Flow's hidden <input type="file"> directly — never
   * through the OS file chooser.
   *
   * `waitForEvent('filechooser')` + `setFiles` hangs whenever a SECOND Playwright client
   * (typically the Playwright MCP) is attached to the same Chrome with chooser interception
   * armed: the dialog opens, nobody answers it, and the upload never lands. Mapped
   * 2026-07-14 and hit again live 2026-08-12, where it surfaced as a `uploadImage` 400 plus
   * a stranded modal during a character cast. Setting the input skips the dialog entirely.
   *
   * `reveal` is invoked ONLY if no file input is on the page yet — some surfaces mount it
   * lazily behind a button or menu. Not calling it when the input already exists is the
   * point: clicking "Upload" is what would pop the chooser we are avoiding.
   */
  private async uploadFiles(paths: string[], reveal?: () => Promise<void>): Promise<void> {
    const imageInput = this.page.locator('input[type="file"][accept*="image"]').first()
    const anyInput = this.page.locator('input[type="file"]').first()
    const present = async (): Promise<boolean> =>
      (await imageInput.count()) > 0 || (await anyInput.count()) > 0
    if (reveal && !(await present())) await reveal()
    const input = (await imageInput.count()) ? imageInput : anyInput
    await input.waitFor({ state: 'attached', timeout: TURN_TIMEOUT_MS })
    await input.setInputFiles(paths)
  }

  private promptBox(): Locator {
    // ⚠️ REBUILT 2026-09-13: a ProseMirror editor inside <flow-prompt-box>, with NO role at all
    // (the old `div[role="textbox"]` matches nothing). A hidden <textarea> sits beside it.
    // The pre-rebuild selector stays as a fallback for the character editor until that is mapped.
    return this.page
      .locator('flow-prompt-box [contenteditable="true"]')
      .or(this.page.locator('div[role="textbox"][contenteditable="true"]'))
      .first()
  }

  /**
   * Replace the prompt box's text. ⚠️ `fill('')` does NOT clear the rebuilt ProseMirror box
   * (measured 2026-09-13: the text survived it), so a second `fill` would APPEND to a stale
   * prompt. Select-all + Backspace clears it; `insertText` then lands the prompt as one input
   * event, so newlines never arrive as Enter (which submits — see appendPromptText).
   */
  private async setPrompt(text: string): Promise<void> {
    const box = this.promptBox()
    await box.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
    await box.click()
    await this.page.keyboard.press('ControlOrMeta+a')
    await this.page.keyboard.press('Backspace')
    if (text) await this.page.keyboard.insertText(text)
  }

  /** The compose bar's config trigger — "🍌 Nano Banana 2 crop_16_9 x2" / "Video · 720p · 8s crop_16_9 x2". */
  private settingsTrigger(): Locator {
    return this.page.getByRole('button', { name: 'Settings trigger' }).first()
  }

  /** Is the Settings popover open? Its mode radios only exist while it is. */
  private settingsRadio(text: RegExp): Locator {
    return this.page.locator('.cdk-overlay-container button[role="radio"]').filter({ hasText: text }).first()
  }

  /**
   * 🔴 2026-09-17: closing this popover (Escape) and immediately reopening it — exactly what
   * `ensureImageModeRebuilt` → `ensureModel` do back to back — measured as a real, repeatable
   * race: the click registers (no error) but the popover does not reappear within 10s, even
   * though the identical click from a fully idle page opens it in under a second every time.
   * Root cause not isolated (plausibly the overlay's own close transition still owning focus).
   * Retrying the click on a short per-attempt timeout is proven to recover it reliably.
   */
  private async openSettings(): Promise<void> {
    if (await this.settingsRadio(/^imageImage$/).isVisible().catch(() => false)) return
    const radio = this.settingsRadio(/^imageImage$/)
    for (let attempt = 0; attempt < 4; attempt++) {
      await this.settingsTrigger().click()
      const opened = await radio
        .waitFor({ state: 'visible', timeout: 2_500 })
        .then(() => true)
        .catch(() => false)
      if (opened) return
    }
    // Final attempt with the original, generous timeout, so a genuinely slow (not stuck) open
    // still gets a fair chance and the error message keeps its original shape.
    await radio.waitFor({ state: 'visible', timeout: 10_000 })
  }

  /**
   * Close whatever CDK dialog is open, and make sure its backdrop actually went with it.
   *
   * Angular Material's backdrop is a full-screen transparent div. If a dialog is abandoned
   * mid-flow it stays, and every subsequent click silently lands on IT instead of the button
   * the caller asked for — which is why one refused upload took the next three submissions down
   * with it on 2026-09-21. Nothing here throws: this runs on the failure path.
   */
  private async dismissOverlay(): Promise<void> {
    const backdrop = this.page.locator('.cdk-overlay-container .cdk-overlay-backdrop-showing')
    for (let i = 0; i < 4; i++) {
      if (!(await backdrop.count().catch(() => 0))) return
      await this.page.keyboard.press('Escape').catch(() => {})
      await this.page.waitForTimeout(500)
    }
  }

  /**
   * 🔴 2026-09-22: ONE Escape is not enough. After `ensureModel` picks a model family, that
   * Escape closes the nested "Select model family" menu and leaves the Settings popover itself
   * open — and the popover's own credit-cost label sits over the prompt box, so the next
   * submit dies on "…credit-cost-label… intercepts pointer events" rather than on anything
   * that names settings. Measured live on the downfall still run: the config had landed
   * correctly (Nano Banana Pro, 16:9, x1) and every prompt still failed. So press until the
   * popover is actually gone.
   */
  private async closeSettings(): Promise<void> {
    const radio = this.settingsRadio(/^imageImage$/)
    for (let i = 0; i < 4; i++) {
      if (!(await radio.isVisible().catch(() => false))) return
      await this.page.keyboard.press('Escape')
      await radio.waitFor({ state: 'hidden', timeout: 2_000 }).catch(() => {})
    }
  }

  /** Leave Agent (chat) mode if it is on. The chip's `aria-pressed` is reliable on the rebuild. */
  private async ensureAgentOff(): Promise<void> {
    const chip = this.page.locator('flow-agent-mode-toggle-chip button').first()
    if (!(await chip.count())) return
    if ((await chip.getAttribute('aria-pressed')) === 'true') {
      await chip.click()
      await this.page.waitForFunction(
        () => document.querySelector('flow-agent-mode-toggle-chip button')?.getAttribute('aria-pressed') === 'false',
        undefined,
        { timeout: 10_000 },
      )
    }
  }

  /**
   * Select the generation model in whichever compose bar is on screen. Two layouts, both
   * mapped live 2026-08-11:
   *   • project canvas — one config trigger concatenating model+aspect+count
   *     ("🍌 Nano Banana Pro crop_16_9 x2"); the model submenu is nested INSIDE its menu.
   *   • character editor — a bare "🍌 <model> arrow_drop_down" trigger, no crop_ wrapper.
   * No-ops when the surface has no model picker.
   */
  private async ensureModel(model?: string): Promise<void> {
    // No model = leave the bar's model alone (a read, or a refine that only changes aspect).
    // Every GENERATING caller has already been through requireImageModel.
    if (!model) return
    // ⚠️ REBUILT 2026-09-13: Settings trigger → popover → "Select model family" → menuitems
    // "🍌 Nano Banana Pro" / "🍌 Nano Banana 2" / "🍌 Nano Banana 2 Lite".
    if (await this.settingsTrigger().count()) {
      if (modelAlreadySelected(await this.settingsTrigger().textContent(), model)) return
      await this.openSettings()
      await this.page.locator('.cdk-overlay-container button[aria-label="Select model family"]').click()
      const option = this.page
        .locator('.cdk-overlay-container button[role="menuitem"]')
        .filter({ hasText: new RegExp(`^\\s*🍌\\s*${escapeRegExp(model)}\\s*$`) })
        .first()
      try {
        await option.waitFor({ state: 'visible', timeout: 10_000 })
      } catch {
        // 2026-11-17: "Nano Banana 2" left the menu (now Pro · 2 Lite · 2.1). Say what IS there, and close the
        // popover first: left open, its backdrop swallows the next call's clicks (automation-2026-09-rebuild.md item 80).
        const items = (await this.page.locator('.cdk-overlay-container button[role="menuitem"]').allInnerTexts())
          .map(t => t.replace(/🍌/g, '').trim()).filter(Boolean)
        await this.page.keyboard.press('Escape').catch(() => {})
        await this.closeSettings().catch(() => {})
        throw new Error(`MODEL_NOT_IN_MENU: "${model}" is not in Flow's image menu, which lists ${items.map(i => `"${i}"`).join(', ') || '(nothing read)'}. Use the newest Nano Banana there.`)
      }
      await option.click()
      await this.closeSettings()
      const label = (await this.settingsTrigger().textContent()) ?? ''
      if (!modelAlreadySelected(label, model)) throw new Error(`MODEL_NOT_APPLIED: wanted ${model}, trigger shows "${label.trim()}"`)
      return
    }
    const bare = this.page.getByRole('button', { name: /Nano Banana.*arrow_drop_down/i }).first()
    const crop = this.page.getByRole('button', { name: /crop_/ }).first()
    let trigger: Locator
    if (await bare.count()) {
      if (modelAlreadySelected(await bare.textContent(), model)) return
      trigger = bare
    } else if (await crop.count()) {
      if (modelAlreadySelected(await crop.textContent(), model)) return
      await this.pointerClick(crop)
      trigger = this.page.getByRole('button', { name: /Nano Banana.*arrow_drop_down/i }).first()
      await trigger.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
    } else {
      return
    }
    await this.pointerClick(trigger)
    const option = this.page.getByRole('button', { name: `🍌 ${model}`, exact: true }).first()
    await option.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
    await this.forceClick(option)
    // Escape closes the (possibly nested) menu; the selection sticks.
    await this.page.keyboard.press('Escape')
  }

  /** The character editor's name field — also the reliable "which character is open" probe. */
  private characterNameField(): Locator {
    return this.page.getByRole('textbox', { name: 'Character Name' })
  }

  /**
   * Open a Character's editor page by name. Character cards on the project root carry the
   * character's name as their <img alt>, which is what distinguishes them from generated
   * media tiles (mapped live 2026-08-11).
   */
  private async openCharacterPage(name: string): Promise<void> {
    if (/\/character\/[0-9a-f-]+/.test(this.page.url())) {
      const open = await this.characterNameField().inputValue().catch(() => '')
      if (open === name) return
    }
    await this.ensureCharactersSection()
    const link = this.page.locator(`a[href*="/character/"]:has(img[alt="${name}"])`).first()
    try {
      await link.waitFor({ state: 'visible', timeout: 15_000 })
    } catch {
      throw new Error('CHARACTER_NOT_FOUND')
    }
    await this.forceClick(link)
    await this.page.waitForURL(/\/character\/[0-9a-f-]+/, { timeout: TURN_TIMEOUT_MS })
    await this.characterNameField().waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
  }

  /**
   * Put the project on its **Characters** section.
   *
   * Flow's 2026-08 redesign moved character cards off the project root and behind a left-nav
   * "Characters" button; the root now renders media tiles only, so `a[href*="/character/"]`
   * matches nothing there. Confirmed live 2026-08-14: `listCharacters()` returned `[]` on the
   * project holding Karen, Susan and Aarron, and returned all three the instant that nav
   * button was clicked. The old code's assumption ("character cards on the project root",
   * mapped 2026-08-11) held for exactly three days.
   *
   * The button carries a material-symbols ligature in its own text, so its accessible name is
   * `accessibility_newCharacters` — matched here the same way `openAssetPicker` matches
   * `add_2 Create`, with `\s*` absorbing the (absent) gap. Its classes are hashed and useless.
   *
   * No-ops when the button is absent, so this stays safe on the older layout.
   */
  private async ensureCharactersSection(): Promise<void> {
    await this.ensureProjectRoot()
    const nav = this.page
      .locator('button')
      .filter({ hasText: /^accessibility_new\s*Characters$/i })
      .first()
    if (!(await nav.count())) return
    await this.forceClick(nav)
    // Best-effort: the section swaps in without a URL change, so there is no navigation to
    // await. A character anchor appearing is the real done-signal; an empty Characters section
    // legitimately never produces one, hence the catch rather than a throw.
    await this.page
      .locator('a[href*="/character/"]')
      .first()
      .waitFor({ state: 'visible', timeout: 10_000 })
      .catch(() => {})
  }

  // ---------------------------------------------------------------------------------------
  // Characters on the REBUILT Flow (flow.google.com, 2026-09-13 Angular rebuild). Mapped
  // 2026-10-17 from the hand-driven recipes in docs/flow/automation-2026-09-rebuild.md items
  // 25–53 (proven at volume: 12 of 12 Characters made, 39 of 39 cast stills). Everything is
  // driven in-page with native `el.click()` and matched on `innerText` (items 32, 40: Playwright
  // `hasText` locators on these buttons miss), and nothing is ever matched on a bare "Delete"
  // (item 44: the top-bar Delete removes the whole Character).
  // ---------------------------------------------------------------------------------------

  /** Click the first VISIBLE button whose collapsed innerText matches. Returns whether one was found. */
  private async clickButtonByText(rx: RegExp): Promise<boolean> {
    return this.page.evaluate(([src, flags]) => {
      const re = new RegExp(src, flags)
      const b = [...document.querySelectorAll('button')].find(
        (x) => x.getBoundingClientRect().width > 0 && re.test((x as HTMLElement).innerText.trim().replace(/\s+/g, ' ')),
      ) as HTMLElement | undefined
      b?.click()
      return Boolean(b)
    }, [rx.source, rx.flags] as const)
  }

  /**
   * Law 20: uploads from `/mnt/*` intermittently never land. Copy such a file into the WSL
   * filesystem first (keeping its basename, which the pickers match on).
   */
  private async localUploadPath(path: string): Promise<string> {
    if (!path.startsWith('/mnt/')) return path
    const dir = await mkdtemp(join(tmpdir(), 'flow-upload-'))
    const local = join(dir, basename(path))
    await copyFile(path, local)
    return local
  }

  /** Upload one file through the visible "upload Upload" control of a character stage (native chooser, item 32). */
  private async uploadOnCharacterStage(path: string): Promise<void> {
    // Measured 2026-10-17 (n=1): a 175×538 body image was silently ignored (no error, the Body
    // never appeared), while the same crop upscaled to 525×1614 landed at once. Fail fast with a
    // name for it rather than burning a two-minute reload loop.
    try {
      const size = jpegSize(readFileSync(path))
      if (size && Math.min(size.width, size.height) < MIN_CHARACTER_IMAGE_SIDE) {
        throw new Error(`CHARACTER_IMAGE_TOO_SMALL: ${basename(path)} is ${size.width}×${size.height}; Flow silently ignores small uploads — upscale it so the short side is at least ${MIN_CHARACTER_IMAGE_SIDE}px`)
      }
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('CHARACTER_IMAGE_TOO_SMALL')) throw err
    }
    const local = await this.localUploadPath(path)
    // 🔴 Measured 2026-10-17: Flow can REFUSE an upload server-side (rebuild doc item 55: a
    // photoreal face). The page shows nothing at all; the only trace is the `maseQ` RPC answering
    // with a null payload and an error code, e.g. `["wrb.fr","maseQ",null,null,null,[3],…]`.
    let refused = false
    const onResponse = async (r: import('playwright').Response): Promise<void> => {
      if (!r.url().includes('rpcids=maseQ')) return
      const body = await r.text().catch(() => '')
      if (/"maseQ",null,null,null,\[\d+\]/.test(body)) refused = true
    }
    this.page.on('response', onResponse)
    try {
      const chooser = this.page.waitForEvent('filechooser', { timeout: 20_000 })
      if (!(await this.clickButtonByText(/^upload Upload$/))) {
        chooser.catch(() => {})
        throw new Error('CHARACTER_UPLOAD_CONTROL_MISSING')
      }
      await (await chooser).setFiles(local)
      await this.page.waitForTimeout(2_500)
      // A rights confirmation sometimes appears for an uploaded likeness.
      await this.clickButtonByText(/^I agree$/)
      await this.page.waitForTimeout(6_000)
    } finally {
      this.page.off('response', onResponse)
    }
    if (refused) {
      throw new Error(`CHARACTER_UPLOAD_REFUSED: Flow refused ${basename(path)} (a content check, e.g. a face that reads as a real person). Use a different image.`)
    }
  }

  /** The Character page's tab strip, e.g. "Portrait | accessibility_new Create body" or "Portrait | Body". */
  private async characterTabs(): Promise<string[]> {
    return this.page.evaluate(() =>
      [...document.querySelectorAll('button')]
        .filter((b) => b.getBoundingClientRect().width > 0)
        .map((b) => (b as HTMLElement).innerText.trim().replace(/\s+/g, ' '))
        .filter((t) => /^(Portrait|Body|accessibility_new Create body|portrait Create portrait)$/.test(t)),
    )
  }

  /**
   * Put the project on its Characters view and return the names on its tiles, in order.
   * Measured 2026-10-17: a populated view renders `<flow-character-tile>` cards whose name is
   * `span.character-tile-name` — with NO link and no id anywhere in the DOM (the old
   * `a[href*="/character/"]` scrape finds nothing). An EMPTY project skips the view and opens
   * the New character composer instead (law 14), which reads as an empty list.
   */
  private async openCharactersView(): Promise<string[]> {
    const projectId = this.currentProjectId()
    if (!/\/project\/[0-9a-f-]+$/.test(this.page.url())) {
      await this.page.goto(`${FLOW_URL}/project/${projectId}`, { waitUntil: 'domcontentloaded' })
    }
    await this.promptBox().waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS }).catch(() => {})
    const deadline = Date.now() + 20_000
    while (Date.now() < deadline) {
      if (await this.clickButtonByText(/^accessibility_new Characters$/)) break
      await this.page.waitForTimeout(POLL_MS)
    }
    const settle = Date.now() + 15_000
    while (Date.now() < settle) {
      const names = await this.page.evaluate(() =>
        [...document.querySelectorAll('flow-character-tile .character-tile-name')].map((e) => (e.textContent ?? '').trim()),
      )
      if (names.length) return names
      if (/\/character$/.test(this.page.url())) return []
      await this.page.waitForTimeout(POLL_MS)
    }
    return []
  }

  /** Click the index-th Character tile and return the `/character/<uuid>` it opens. */
  private async openCharacterTile(index: number): Promise<string> {
    await this.page.evaluate((i) => {
      const tile = document.querySelectorAll('flow-character-tile')[i] as HTMLElement | undefined
      tile?.click()
    }, index)
    await this.page.waitForURL(/\/character\/[0-9a-f-]{36}/, { timeout: 20_000 })
    return this.page.url().split('/').pop()!
  }

  /** Read every Character in the open project as `{ name, id }` (ids by opening each tile). */
  private async listCharactersRebuilt(): Promise<CharacterListItem[]> {
    const projectId = this.currentProjectId()
    const names = await this.openCharactersView()
    const out: CharacterListItem[] = []
    for (const [i, name] of names.entries()) {
      if (i > 0) {
        await this.page.goto(`${FLOW_URL}/project/${projectId}`, { waitUntil: 'domcontentloaded' })
        await this.openCharactersView()
      }
      out.push({ name, id: await this.openCharacterTile(i) })
    }
    if (names.length) await this.page.goto(`${FLOW_URL}/project/${projectId}`, { waitUntil: 'domcontentloaded' })
    return out
  }

  /** Open a Character's own page by exact (case-sensitive) name, via its tile. Returns its id. */
  private async openCharacterPageRebuilt(name: string): Promise<string> {
    const projectId = this.currentProjectId()
    await this.page.goto(`${FLOW_URL}/project/${projectId}`, { waitUntil: 'domcontentloaded' })
    const names = await this.openCharactersView()
    const index = names.indexOf(name)
    if (index < 0) throw new Error(`CHARACTER_NOT_FOUND: "${name}" (project has: ${names.map((n) => `"${n}"`).join(', ') || 'none'})`)
    const id = await this.openCharacterTile(index)
    await this.page.locator('button[aria-label="Edit name"]').first().waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
    // The tab strip hydrates after the name: wait for a Portrait/Body tab, not a fixed delay.
    for (let i = 0; i < 20; i++) {
      const tabs = await this.characterTabs()
      if (tabs.includes('Portrait') || tabs.includes('Body')) break
      await this.page.waitForTimeout(POLL_MS)
    }
    return id
  }

  /** The rebuilt Character page's info note (item 25). */
  private characterInfoFieldRebuilt(): Locator {
    return this.page.locator('textarea[aria-label="Character personality"]').first()
  }

  /** Press the Character page's Done (by innerText, item 32) and land back on the project. */
  private async finishCharacterRebuilt(): Promise<void> {
    await this.clickButtonByText(/^Done$/)
    await this.page
      .waitForURL((u) => /\/project\/[0-9a-f-]+$/.test(u.toString()), { timeout: 20_000 })
      .catch(() => {})
  }

  /**
   * Create a Character: portrait upload → name → optional info → optional body upload → Done.
   * Item 32/53's recipe. `bodyImage` is an IMAGE PATH (the proven route); a text `body`
   * description is generated on the Create-body stage's own composer.
   */
  private async createCharacterRebuilt(
    name: string,
    portrait: string,
    opts?: { info?: string; bodyImage?: string; body?: string; bodyOutPath?: string },
  ): Promise<CharacterRef & { id: string; tabs: string[]; bodyPath?: string }> {
    const projectId = this.currentProjectId()
    await this.page.goto(`${FLOW_URL}/project/${projectId}/character`, { waitUntil: 'domcontentloaded' })
    await this.page.getByText('Describe your character…').first().waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
    await this.uploadOnCharacterStage(portrait)
    await this.page.waitForURL(/\/character\/[0-9a-f-]{36}/, { timeout: TURN_TIMEOUT_MS })
    const id = this.page.url().split('/').pop()!
    // 🔴 Measured 2026-10-17: the upload lands server-side but the stage does NOT redraw — it
    // keeps showing "Create portrait" and ignores further uploads (no request leaves the page).
    // A reload shows the Portrait. So reload, then verify, rather than trusting the stage.
    await this.reloadCharacterPageUntil('Portrait')
    await this.page.locator('button[aria-label="Edit name"]').first().evaluate((el) => (el as HTMLElement).click())
    const input = this.page.locator('input[aria-label="Character name"]')
    await input.waitFor({ state: 'visible', timeout: 10_000 })
    await input.fill(name)
    await input.press('Enter')
    await this.page.waitForTimeout(1_500)
    if (opts?.info) {
      const info = this.characterInfoFieldRebuilt()
      if (await info.count()) await info.fill(opts.info)
    }
    // Name and info persist only on Done (measured 2026-10-17: a reload before Done lost both).
    await this.finishCharacterRebuilt()
    // The Body goes through the same route as flow_character_body: open the Character by its
    // tile, not by URL. Measured 2026-10-17: after a direct goto to /character/<id> the body
    // upload was silently ignored (twice), while the tile route landed it first time.
    let bodyPath: string | undefined
    if (opts?.bodyImage || opts?.body) {
      const res = await this.addCharacterBodyRebuilt(name, opts.body ?? '', opts.bodyImage, opts.bodyOutPath)
      if (res.path) bodyPath = res.path
    }
    const names = await this.openCharactersView()
    if (!names.includes(name)) throw new Error(`CHARACTER_NAME_NOT_SAVED: ${id} (project has: ${names.join(', ')})`)
    await this.openCharacterPageRebuilt(name)
    let tabs = await this.characterTabs()
    for (let i = 0; i < 20 && !tabs.includes('Portrait'); i++) {
      await this.page.waitForTimeout(POLL_MS)
      tabs = await this.characterTabs()
    }
    await this.finishCharacterRebuilt()
    return { name, id, tabs, ...(bodyPath ? { bodyPath } : {}) }
  }

  /** Open a Character by its tile, add its Body (upload or generate), verify, save, Done. */
  private async addCharacterBodyRebuilt(name: string, description: string, bodyImage?: string, outPath?: string): Promise<MediaResult> {
    await this.openCharacterPageRebuilt(name)
    await this.openCreateBodyStage()
    if (bodyImage) await this.uploadOnCharacterStage(bodyImage)
    else {
      await this.setPrompt(description)
      await this.clickSubmit()
    }
    await this.reloadCharacterPageUntil('Body')
    const saved = outPath ? await this.saveCharacterView('body', outPath) : false
    await this.finishCharacterRebuilt()
    return { path: saved ? outPath! : '', mediaId: '' }
  }

  /**
   * Open the Create-body stage. A click straight after navigation is swallowed while the page
   * hydrates (measured 2026-10-17), so click, wait for the stage's Upload control, and retry.
   */
  private async openCreateBodyStage(): Promise<void> {
    for (let attempt = 0; attempt < 5; attempt++) {
      if (!(await this.clickButtonByText(/^accessibility_new Create body$/))) {
        if ((await this.characterTabs()).includes('Body')) throw new Error('BODY_EXISTS')
      }
      const deadline = Date.now() + 6_000
      while (Date.now() < deadline) {
        const ready = await this.page.evaluate(() =>
          /Generate or add an image/.test(document.body.innerText) &&
          [...document.querySelectorAll('button')].some(
            (x) => x.getBoundingClientRect().width > 0 && (x as HTMLElement).innerText.trim().replace(/\s+/g, ' ') === 'upload Upload',
          ),
        )
        if (ready) return
        await this.page.waitForTimeout(500)
      }
    }
    throw new Error('CREATE_BODY_STAGE_DID_NOT_OPEN')
  }

  /**
   * Reload the Character page until its tab strip shows `tab` (Portrait/Body), up to ~2 minutes:
   * uploads and generations land server-side without the stage redrawing (2026-10-17).
   */
  private async reloadCharacterPageUntil(tab: 'Portrait' | 'Body'): Promise<void> {
    const deadline = Date.now() + 120_000
    for (;;) {
      await this.page.waitForTimeout(4_000)
      await this.page.reload({ waitUntil: 'domcontentloaded' })
      await this.page.locator('button[aria-label="Edit name"]').first().waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
      await this.page.waitForTimeout(2_500)
      if ((await this.characterTabs()).includes(tab)) return
      if (Date.now() > deadline) throw new Error(tab === 'Body' ? 'CHARACTER_BODY_NOT_ADDED' : 'CHARACTER_PORTRAIT_NOT_ADDED')
    }
  }

  /**
   * Save the Portrait or Body image currently on the Character page by fetching its `src`
   * in-page (the cast scripts' proven harvest, item 36). Returns false when no view image shows.
   */
  private async saveCharacterView(view: 'portrait' | 'body', outPath: string): Promise<boolean> {
    await this.clickButtonByText(view === 'body' ? /^Body$/ : /^Portrait$/)
    await this.page.waitForTimeout(1_500)
    // No named inner functions in page.evaluate: tsx's keepNames wraps them in `__name`,
    // which does not exist in the page (ReferenceError, measured 2026-10-17).
    const b64 = await this.page.evaluate(async () => {
      const img = [...document.querySelectorAll('img')]
        .filter((i) => i.getBoundingClientRect().width > 150)
        .sort((a, b) => b.getBoundingClientRect().width * b.getBoundingClientRect().height - a.getBoundingClientRect().width * a.getBoundingClientRect().height)[0]
      if (!img) return ''
      const buf = new Uint8Array(await (await (await fetch(img.src)).blob()).arrayBuffer())
      let s = ''
      for (const x of buf) s += String.fromCharCode(x)
      return btoa(s)
    })
    if (!b64) return false
    await mkdir(dirname(outPath), { recursive: true })
    await writeFile(outPath, Buffer.from(b64, 'base64'))
    return true
  }

  /**
   * Cast a Character into the compose bar on the rebuilt Flow: open the ingredient picker, type
   * the name into "Search assets" (item 46: the All list drops Characters past four), click the
   * row reading `<name> Character`, press "Add to prompt" only if the picker is still open
   * (item 26), and VERIFY a new chip appeared. Callers reload the project first (items 29, 49:
   * Character rows drop out of the picker until a reload).
   */
  private async addCharacterToPromptRebuilt(name: string): Promise<void> {
    const overlay = this.page.locator('.cdk-overlay-container')
    const base = await this.ingredientChips().count()
    await this.ingredientsButton().click()
    const search = overlay.locator('input[aria-label="Search assets"]').first()
    await search.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
    await search.fill(name)
    const row = async (): Promise<boolean> =>
      this.page.evaluate((name) =>
        [...document.querySelectorAll('.cdk-overlay-container [role=option]')].some(
          (r) => (r as HTMLElement).innerText.trim().replace(/\s+/g, ' ') === `${name} Character`,
        ), name)
    const deadline = Date.now() + 20_000
    while (!(await row()) && Date.now() < deadline) await this.page.waitForTimeout(POLL_MS)
    const clicked = await this.page.evaluate((name) => {
      const el = [...document.querySelectorAll('.cdk-overlay-container [role=option]')].find(
        (r) => (r as HTMLElement).innerText.trim().replace(/\s+/g, ' ') === `${name} Character`,
      )
      if (!el) return false
      for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'])
        el.dispatchEvent(new (type.startsWith('pointer') ? PointerEvent : MouseEvent)(type, { bubbles: true, cancelable: true, view: window }))
      return true
    }, name)
    if (!clicked) {
      await this.page.keyboard.press('Escape')
      throw new Error(`CHARACTER_NOT_FOUND: no "${name} Character" row in the picker`)
    }
    await this.page.waitForTimeout(1_500)
    if (await overlay.locator('[role=option]').count()) {
      await this.clickButtonByText(/^Add to prompt$/)
      await this.page.waitForTimeout(1_500)
    }
    if (await overlay.locator('[role=option]').count()) await this.page.keyboard.press('Escape')
    try {
      await this.ingredientChips().nth(base).waitFor({ state: 'visible', timeout: 10_000 })
    } catch {
      throw new Error(`CHARACTER_ATTACH_FAILED: ${name} did not attach to the prompt`)
    }
  }

  /** Leave the character editor (Done persists the edits and returns to the project root). */
  private async finishCharacter(): Promise<void> {
    const done = this.page.getByRole('button', { name: /^Done$/ }).first()
    if (await done.count()) await this.forceClick(done)
    await this.page
      .waitForURL((u) => /\/project\/[0-9a-f-]+$/.test(u.toString()), { timeout: TURN_TIMEOUT_MS })
      .catch(() => {})
  }

  /**
   * Enumerate the open project's Characters: `{ name, id }[]`. We can write character info and
   * iterate a portrait/body, but until now had no way to discover what Characters even exist —
   * and `openCharacterPage` throws CHARACTER_NOT_FOUND on a name that doesn't match, with no way
   * to learn the exact (case-sensitive) name to retry with. This is that discovery step, reusing
   * `openCharacterPage`'s own locator shape (`a[href*="/character/"]:has(img[alt="<name>"])`)
   * generalised to every character card rather than one named lookup.
   */
  async listCharacters(): Promise<CharacterListItem[]> {
    if (this.isRebuilt()) {
      const rows = await this.listCharactersRebuilt()
      await this.reloadProject()
      return rows
    }
    await this.ensureCharactersSection()
    // The project root's grid hydrates AFTER navigation, so a single immediate read returns []
    // on a project that plainly has characters — the same silent race listMedia and
    // listProjects were both already fixed for, and this was the third instance. Seen live
    // 2026-08-12: called straight after finishCharacter() navigated back, it reported zero
    // while four characters were on screen.
    //
    // Short window, like listProjects: an empty read is ambiguous between "still hydrating"
    // and "genuinely no characters", and blocking a full turn timeout on an empty project
    // would be worse than answering promptly.
    const deadline = Date.now() + 15_000
    let rows: CharacterListItem[] = []
    while (Date.now() < deadline) {
      const raw = (await this.page.evaluate(`(${SCRAPE_CHARACTERS})()`)) as RawCharacterRow[]
      rows = parseCharacters(raw)
      if (rows.length) break
      await this.page.waitForTimeout(POLL_MS)
    }
    return rows
  }

  /**
   * Select the Portrait or Body view in an already-open character editor. Unlike a generation
   * turn, switching tabs is a local re-render with no fresh media UUID to poll for (nothing was
   * submitted), so this is a fixed settle rather than `waitForNewCanvas`'s wait-for-new-name
   * loop. ⚠️ GUESSED: no selector map records a done-signal for the tab switch itself (only its
   * end state — the image that's already there); flag for Wave B live validation.
   */
  private async selectCharacterView(target: 'portrait' | 'body'): Promise<void> {
    const tab = this.page
      .getByRole('button', { name: target === 'body' ? /^Body$/ : /^Portrait$/ })
      .first()
    if (!(await tab.count())) return
    await this.forceClick(tab)
    await this.page.waitForTimeout(500)
  }

  /**
   * Read the media id of whatever view is currently showing in the character editor, by the
   * same "largest media <img> on the page" rule `submitCharacterTurn` uses for a fresh
   * generation — reused here for an EXISTING, already-rendered image rather than a new one, so
   * there is no `before` snapshot to diff against. Reuses `toCanvasImgs`/`pickActiveCanvas`
   * (dom.ts/canvas.ts, themselves built on media-url.ts) rather than reimplementing the src-id
   * parse.
   */
  private async currentCharacterMediaId(): Promise<string | undefined> {
    const raw = (await this.page.evaluate(`(${SCRAPE_IMGS})()`)) as RawImg[]
    const name = pickActiveCanvas(toCanvasImgs(raw))
    return name ?? undefined
  }

  /**
   * Read back a Character: its free-text info note, whether it has a Body view yet, and the
   * media id of each view it does have — optionally harvesting either to disk. This is the read
   * half `setCharacterInfo`/`editCharacter` never had: we could write info but not confirm what
   * it currently says, and "show Kai the current portrait" had no tool behind it. Strictly
   * non-destructive — the info field is read via `inputValue()`, never `fill()`ed, and the only
   * interaction is switching view tabs to see what's already there.
   *
   * `hasBody` reuses `runCreateBody`'s own distinction: a character with no Body view shows a
   * "Create Body" button instead of a "Body" tab, so `/^Body$/` (anchored — does not match
   * "Create Body") is the same signal `runCreateBody` already keys off via `BODY_EXISTS`.
   */
  async getCharacter(
    name: string,
    opts?: { portraitOutPath?: string; bodyOutPath?: string },
  ): Promise<{
    name: string
    info: string
    hasBody: boolean
    portraitMediaId?: string
    bodyMediaId?: string
  }> {
    if (this.isRebuilt()) {
      await this.openCharacterPageRebuilt(name)
      const info = await this.characterInfoFieldRebuilt().inputValue().catch(() => '')
      const hasBody = (await this.characterTabs()).includes('Body')
      if (opts?.portraitOutPath) await this.saveCharacterView('portrait', opts.portraitOutPath)
      if (hasBody && opts?.bodyOutPath) await this.saveCharacterView('body', opts.bodyOutPath)
      await this.finishCharacterRebuilt()
      await this.reloadProject()
      return { name, info, hasBody }
    }
    await this.openCharacterPage(name)
    const info = await this.characterInfoField().inputValue().catch(() => '')
    const hasBody = (await this.page.getByRole('button', { name: /^Body$/ }).first().count()) > 0

    await this.selectCharacterView('portrait')
    const portraitMediaId = await this.currentCharacterMediaId()
    if (portraitMediaId && opts?.portraitOutPath) {
      await this.harvestMedia(portraitMediaId, opts.portraitOutPath)
    }

    let bodyMediaId: string | undefined
    if (hasBody) {
      await this.selectCharacterView('body')
      bodyMediaId = await this.currentCharacterMediaId()
      if (bodyMediaId && opts?.bodyOutPath) {
        await this.harvestMedia(bodyMediaId, opts.bodyOutPath)
      }
    }

    // Leave the editor cleanly — a read must never strand the page on /character/<id> the way a
    // failed createCharacter() attempt strands it on /characters (ensureProjectRoot exists
    // precisely to recover from that; a read should never create the need to).
    await this.finishCharacter()

    return {
      name,
      info,
      hasBody,
      ...(portraitMediaId ? { portraitMediaId } : {}),
      ...(bodyMediaId ? { bodyMediaId } : {}),
    }
  }

  /**
   * Generate on a character-editor compose bar and harvest the resulting view. The new
   * media is the largest fresh image on the page (the main preview), the same rule the
   * canvas turns use.
   */
  private async submitCharacterTurn(
    text: string,
    model: string | undefined,
    outPath: string | undefined,
    settled?: Locator,
  ): Promise<MediaResult> {
    requireImageModel(model, 'a Character generation turn')
    const box = this.promptBox()
    await box.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
    await this.ensureModel(model)
    await this.setPrompt(text)
    const before = await this.snapshotMediaNames()
    await this.clickSubmit()
    if (settled) await settled.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
    const { name: mediaId } = await this.waitForNewCanvas(before, TURN_TIMEOUT_MS)
    if (outPath) await this.harvestMedia(mediaId, outPath)
    return { path: outPath ?? '', mediaId }
  }

  private async clickSubmit(): Promise<void> {
    // Accessible name renders as "arrow_forwardCreate" (no space). The button enables
    // asynchronously after the prompt fills — a click while it is still disabled is silently
    // swallowed (observed live 2026-07-14), so wait for enabled, click, and VERIFY the box
    // cleared (Flow empties the prompt on a successful submit); retry with Enter if not.
    // Rebuilt 2026-09-13: aria-label "Start generation" (text is just the icon, arrow_forward).
    const submit = this.page
      .getByRole('button', { name: 'Start generation' })
      .or(this.page.getByRole('button', { name: /arrow_forward\s*Create/i }))
      .first()
    const box = this.promptBox()
    const deadline = Date.now() + TURN_TIMEOUT_MS
    while (Date.now() < deadline) {
      if (await submit.isEnabled().catch(() => false)) break
      await this.page.waitForTimeout(250)
    }
    const boxCleared = async (): Promise<boolean> => isBoxCleared(await box.textContent())
    for (let attempt = 0; attempt < 3; attempt++) {
      if (attempt === 0) await this.forceClick(submit)
      else {
        await box.evaluate((el) => (el as HTMLElement).focus())
        await this.page.keyboard.press('Enter')
      }
      const settle = Date.now() + 5_000
      while (Date.now() < settle) {
        if (await boxCleared()) return
        await this.page.waitForTimeout(300)
      }
      // box still holds the prompt — submission didn't fire; try the next mechanism
    }
    throw new Error('SUBMIT_FAILED')
  }

  private async submitPrompt(prompt: string): Promise<void> {
    // Media-reference chips live OUTSIDE the contenteditable and survive fill(); only inline
    // character chips forbid it (submitWithCharacter appends instead).
    await this.setPrompt(prompt)
    await this.clickSubmit()
  }

  /**
   * Force the create bar into image mode at the requested output count (1–4), model and
   * aspect ratio. `aspect` is optional and, when omitted, is left entirely untouched — Flow's
   * own default is already 16:9 (automation-images.md:174: "Default is already Image · 16:9 ·
   * 1x, so ensureImageMode is idempotent"), unlike video's Settings panel which resets to the
   * wrong tier per project, so there is no landmine here that requires asserting a default.
   * Idempotent — when the config trigger's label already shows the target state
   * the menu is not even opened, which keeps repeat calls in an edit loop cheap.
   */
  private async ensureImageMode(count = 1, model?: string, aspect?: string): Promise<void> {
    // Wait for the create bar to hydrate (it renders after navigation).
    await this.promptBox().waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
    if (await this.settingsTrigger().count()) return this.ensureImageModeRebuilt(count, model, aspect)
    // The bar toggles between "Agent" (conversational) and direct generation; the image config
    // (the "crop_…" button) only exists in generation mode. If it isn't showing we're in Agent
    // mode — click the Agent toggle to leave it. (Gating on crop_'s presence is more reliable
    // than reading the toggle's aria-pressed, which lags after navigation.)
    // Reveal the compose bar BEFORE looking for the crop_ button or the Agent toggle: the
    // Agent panel's chat view (where a video turn leaves it, showing the credit approval)
    // covers the bar entirely, so neither control is reachable while it is open — and the
    // Agent toggle is itself part of the bar being hidden. Doing this after the toggle check,
    // as a first attempt did, leaves the bar revealed but still in Agent mode with no crop_
    // button and nothing left to click. Observed live 2026-08-12, both orderings.
    await this.ensureComposeVisible()
    const crop = this.page.getByRole('button', { name: /crop_/ }).first()
    if (!(await crop.count())) {
      const agent = this.page.getByRole('button', { name: 'Agent', exact: true })
      if (await agent.count()) await this.forceClick(agent)
    }
    await crop.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
    // The compose bar has an IMAGE/VIDEO mode of its own, above and separate from the Agent
    // toggle — its config popover leads with `image Image` / `videocam Video` tabs. An
    // image→video turn leaves the bar in Video mode ("Video · 8scrop_16_9x2"), where there is
    // no Nano Banana model at all, so ensureModel below hung for 90s looking for one. Mapped
    // live 2026-08-12 after exactly that failure.
    if (/^Video\b/i.test(((await crop.textContent()) ?? '').trim())) {
      const imageTab = this.page.locator('button').filter({ hasText: /^imageImage$/i }).first()
      // The trigger TOGGLES the popover, so only click it when the tab is not already showing
      // — otherwise a popover left open by an earlier step gets closed instead of used.
      if (!(await imageTab.isVisible().catch(() => false))) await this.pointerClick(crop)
      await imageTab.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
      await this.tabClick(imageTab)
      await this.page.keyboard.press('Escape')
    }
    // Assert the model before reading the label below — ensureModel rewrites it.
    await this.ensureModel(model)
    // Count tabs are `x1`/`x2`/`x3`/`x4` — uniform, no special case for one (mapped live
    // 2026-08-12, smoke-compose-popover.ts). The old `1x` here is the SAME transposition the
    // video Settings panel had, and it is the root cause of the "aspect lands one generation
    // late" bug: `1x` matched nothing, the `if (count)` guard below silently no-opped, so every
    // numOutputs=1 turn generated at whatever count was already set (typically x2). The second,
    // unharvested candidate then landed AFTER the next turn's media snapshot, so the next call
    // harvested the PREVIOUS prompt's straggler — at the previous aspect. It looked like a
    // config race; it was a stale extra image, and it was also silently double-billing.
    const countTab = `x${count}`
    // Short-circuit: the trigger label concatenates model+aspect+count ("🍌 Nano Banana 2crop_16_91x").
    const label = ((await crop.textContent()) ?? '').trim()
    if (/Nano Banana/i.test(label) && label.endsWith(countTab) && (!aspect || aspectAlreadySelected(label, aspect))) {
      return
    }
    // Open the config menu — a Radix trigger; needs the synthetic pointer sequence.
    await this.pointerClick(crop)
    const imageTab = this.page.getByRole('tab', { name: /image\s*Image/i })
    await imageTab.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
    await this.tabClick(imageTab)
    // Aspect tabs render as "<icon ligature><ratio text>", with the human ratio text ALWAYS
    // LAST (confirmed live: "crop_16_916:9", "crop_landscape4:3" — automation-images.md:172-174),
    // so anchoring on the ratio text alone needs no icon-name guessing at all — unlike
    // aspectAlreadySelected's short-circuit above, which has to guess the icon (see compose.ts).
    if (aspect) {
      const aspectTab = this.page.getByRole('tab', { name: new RegExp(`${escapeRegExp(aspect)}$`, 'i') })
      if (await aspectTab.count()) await this.tabClick(aspectTab)
    }
    const countLocator = this.page.getByRole('tab', { name: countTab, exact: true })
    if (await countLocator.count()) await this.tabClick(countLocator)
    // Escape closes the menu; the selection sticks (verified live 2026-07-14).
    await this.page.keyboard.press('Escape')
    // Read the config back off the trigger before returning. Both clicks above are
    // click-if-present, which is how a name that matched nothing (`1x` vs `x1`) went unnoticed
    // for a month while quietly generating — and paying for — the wrong number of images at the
    // wrong shape. A generation is far too expensive to submit on an unverified config.
    // The label is local React state and lands in well under a second (measured ~80ms,
    // smoke-aspect-race.ts), so this is a settle-check, not a race workaround.
    await this.assertImageConfig(crop, countTab, aspect)
  }

  /**
   * ensureImageMode for the 2026-09-13 Angular rebuild. The popover is a set of
   * `button[role="radio"]` toggles (was Radix tabs): `imageImage`/`videocamVideo`, aspect
   * `crop_16_916:9` …, count `x1`…`x4`, plus a "Select model family" menu. The trigger label
   * reads "🍌 Nano Banana 2 crop_16_9 x2", so the same label helpers still short-circuit.
   * Agent mode no longer hides the trigger, but it still changes what Enter does, so it is
   * switched off explicitly.
   */
  private async ensureImageModeRebuilt(count: number, model: string | undefined, aspect?: string): Promise<void> {
    await this.ensureAgentOff()
    const trigger = this.settingsTrigger()
    const countTab = `x${count}`
    const label = () => trigger.textContent().then((t) => (t ?? '').replace(/\s+/g, ' ').trim())
    const done = (l: string) =>
      /Nano Banana/i.test(l) && (!model || modelAlreadySelected(l, model)) && l.endsWith(countTab) && (!aspect || aspectAlreadySelected(l, aspect))
    if (done(await label())) return
    await this.openSettings()
    if (!(await this.settingsRadio(/^imageImage$/).getAttribute('aria-checked').then((v) => v === 'true'))) {
      await this.settingsRadio(/^imageImage$/).click()
    }
    if (aspect) {
      const a = this.settingsRadio(new RegExp(`${escapeRegExp(aspect)}$`))
      if (await a.count()) {
        await a.click()
      } else {
        // 2026-12-04 Flow change: the aspect radios became a dropdown, a button labelled
        // "Aspect ratio: 16:9" whose menu holds menuitemradio rows like "16:9 Widescreen".
        const dd = this.page.locator('.cdk-overlay-container [aria-label^="Aspect ratio"]').first()
        if (!(await dd.count())) throw new Error(`ASPECT_UNAVAILABLE: ${aspect}`)
        if ((await dd.getAttribute('aria-label'))?.trim() !== `Aspect ratio: ${aspect}`) {
          await dd.click()
          const item = this.page
            .locator('.cdk-overlay-container [role="menuitemradio"]')
            .filter({ hasText: new RegExp(`^\\s*${escapeRegExp(aspect)}\\b`) })
            .first()
          if (!(await item.waitFor({ state: 'visible', timeout: 2_500 }).then(() => true).catch(() => false))) {
            await this.page.keyboard.press('Escape')
            throw new Error(`ASPECT_UNAVAILABLE: ${aspect}`)
          }
          await item.click()
          // The menu closes on pick; the settings popover stays open for the count radios.
          if (!(await this.settingsRadio(new RegExp(`^${countTab}$`)).isVisible().catch(() => false))) await this.openSettings()
        }
      }
    }
    await this.settingsRadio(new RegExp(`^${countTab}$`)).click()
    await this.closeSettings()
    await this.ensureModel(model)
    const deadline = Date.now() + 5_000
    let l = await label()
    while (!done(l) && Date.now() < deadline) {
      await this.page.waitForTimeout(150)
      l = await label()
    }
    if (!done(l)) throw new Error(`IMAGE_CONFIG_NOT_APPLIED: wanted ${model ?? '(model unchanged)'} ${countTab}${aspect ? ` + ${aspect}` : ''}, trigger shows "${l}"`)
  }

  /**
   * Poll the compose-bar config trigger until its label shows the requested count and aspect.
   * Throws `IMAGE_CONFIG_NOT_APPLIED: <label>` naming what it actually saw, so the next
   * renamed-tab breakage is a one-line diagnosis instead of an archaeology session.
   */
  private async assertImageConfig(crop: Locator, countTab: string, aspect?: string): Promise<void> {
    const deadline = Date.now() + 5_000
    let label = ''
    while (Date.now() < deadline) {
      label = ((await crop.textContent()) ?? '').trim()
      if (label.endsWith(countTab) && (!aspect || aspectAlreadySelected(label, aspect))) return
      await this.page.waitForTimeout(150)
    }
    throw new Error(`IMAGE_CONFIG_NOT_APPLIED: wanted ${countTab}${aspect ? ` + ${aspect}` : ''}, trigger shows "${label}"`)
  }

  /**
   * Read Flow's status/warning card (if one is showing) and classify it via failure-card.ts.
   * Polled INSIDE every generation wait loop below — the whole point is aborting a policy
   * block in seconds rather than running out the 90s (or 8-minute video) clock, so this must
   * be a cheap, single-query probe cheap enough to call every tick, not a post-timeout check.
   *
   * Reads ALL matching messages and classifies them together, rather than the first hit.
   * classifyCard's precedence resolves ambiguity WITHIN one string, so taking `.first()` would
   * discard the other matches before precedence could ever apply — and Flow's transcript
   * accumulates rather than replaces (automation-video.md:61-62: the queue message survives even
   * after the clip finishes). A stale "waiting in the queue" sitting above a real block or
   * error would then mask it, which is exactly the retry-forever failure this probe exists to
   * prevent.
   */
  private async detectFailureCard(): Promise<CardState> {
    const texts = await this.scrapeFailureCards()
    const fresh = newCardsSince(texts, this.cardBaseline)
    return fresh.length ? classifyCard(fresh.join('\n')) : null
  }

  /** Every card text currently on the page, unfiltered and unclassified. */
  private async scrapeFailureCards(): Promise<string[]> {
    const cards = this.page.getByText(ANY_CARD_RE)
    if (!(await cards.count())) return []
    return await cards.allTextContents().catch(() => [] as string[])
  }

  /**
   * Record which failure cards were already on screen, so `detectFailureCard` can tell a card
   * THIS turn produced from the permanent wreckage of every earlier failure in the project.
   *
   * MUST be called after the page has settled and before submitting a prompt. Every generation
   * path does this via `snapshotMediaNames()`, which each one already calls at exactly that
   * moment; `generateVideo` scrapes media names by a different route and calls this directly.
   *
   * Forgetting it degrades to the pre-fast-abort behaviour (a real block waits out its
   * timeout) rather than to a false positive, which is the right way round.
   */
  private async markTurnStart(): Promise<void> {
    this.cardBaseline = await this.scrapeFailureCards()
  }

  /**
   * Snapshot the media UUIDs currently on the canvas, so a later turn can detect new ones.
   * Also marks the turn's failure-card baseline: every caller invokes this immediately before
   * submitting, which is precisely when that baseline must be taken (see markTurnStart).
   */
  private async snapshotMediaNames(): Promise<Set<string>> {
    await this.markTurnStart()
    const raw = (await this.page.evaluate(`(${SCRAPE_IMGS})()`)) as RawImg[]
    return new Set(toCanvasImgs(raw).map((i) => i.name))
  }

  /**
   * Poll until a media img appears whose UUID was NOT present in `before`, then return the
   * largest such image. Each Flow turn yields a fresh UUID, so comparing against the pre-submit
   * snapshot is what distinguishes a new generation from the previous (still on-canvas) image —
   * waiting for "any image" would harvest the stale previous frame on refine/batch turns.
   *
   * No candidate can ever land after a policy block, so `detectFailureCard()` is polled on
   * every tick and a `blocked` verdict throws immediately — the entire point is not waiting
   * out the full timeout on a prompt that can never pass (docs/flow/failure-modes.md §A1).
   * `queued`/`error` are not actionable here (no credit gate to re-approve on the image path);
   * they fall through to the same poll-and-retry as an unrecognised card.
   */
  private async waitForNewCanvas(
    before: Set<string>,
    timeoutMs: number,
  ): Promise<{ name: string; width: number; height: number }> {
    const deadline = Date.now() + timeoutMs
    while (Date.now() < deadline) {
      if ((await this.detectFailureCard()) === 'blocked') throw new Error('POLICY_BLOCKED')
      const raw = (await this.page.evaluate(`(${SCRAPE_IMGS})()`)) as RawImg[]
      const imgs = toCanvasImgs(raw).filter((i) => !before.has(i.name))
      const name = pickActiveCanvas(imgs)
      if (name) {
        const hit = imgs.find((i) => i.name === name)!
        return { name, width: Math.round(hit.width), height: Math.round(hit.height) }
      }
      await this.page.waitForTimeout(POLL_MS)
    }
    throw new Error(await this.timeoutError(timeoutMs))
  }

  /**
   * Poll until `expected` fresh media UUIDs appear. Multi-output turns land their
   * candidates staggered (observed skew ≈ 9–15 s), so after the first arrival keep
   * polling for a grace window rather than the full turn timeout. Returns what
   * arrived (≥1) — the caller decides whether fewer than expected is `partial`.
   *
   * Fast-abort on a `blocked` card, BUT only while `found` is still empty. A multi-output
   * turn can be blocked on some candidates and not others (or a block card can appear stale
   * from an unrelated earlier turn), and once we are inside the grace window we already have
   * real, harvestable candidates — throwing there would discard output the caller already
   * paid for. So a block only aborts the "nothing has landed yet" phase; past that, this
   * behaves exactly as before and lets the grace window run its course.
   */
  private async waitForNewCanvases(
    before: Set<string>,
    expected: number,
    timeoutMs: number,
    graceMs = 30_000,
  ): Promise<CanvasImg[]> {
    const deadline = Date.now() + timeoutMs
    let graceDeadline = Number.POSITIVE_INFINITY
    const found = new Map<string, CanvasImg>()
    while (Date.now() < Math.min(deadline, graceDeadline)) {
      if (found.size === 0 && (await this.detectFailureCard()) === 'blocked') {
        throw new Error('POLICY_BLOCKED')
      }
      const raw = (await this.page.evaluate(`(${SCRAPE_IMGS})()`)) as RawImg[]
      for (const im of collectNewCanvases(toCanvasImgs(raw), before)) {
        const prev = found.get(im.name)
        if (!prev || im.width * im.height > prev.width * prev.height) found.set(im.name, im)
      }
      if (found.size >= expected) break
      if (found.size > 0 && graceDeadline === Number.POSITIVE_INFINITY) graceDeadline = Date.now() + graceMs
      await this.page.waitForTimeout(POLL_MS)
    }
    if (found.size === 0) throw new Error(await this.timeoutError(timeoutMs))
    return [...found.values()].map((im) => ({
      name: im.name,
      width: Math.round(im.width),
      height: Math.round(im.height),
      ...(im.naturalWidth ? { naturalWidth: Math.round(im.naturalWidth) } : {}),
      ...(im.naturalHeight ? { naturalHeight: Math.round(im.naturalHeight) } : {}),
    }))
  }

  /** Harvest each canvas to its candidate path (suffixed -a/-b… when numOutputs > 1). */
  private async harvestCandidates(canvases: CanvasImg[], outPath: string, numOutputs: number): Promise<ImageResult[]> {
    const out: ImageResult[] = []
    for (let i = 0; i < canvases.length; i++) {
      const c = canvases[i]!
      const path = candidateOutPath(outPath, i, numOutputs)
      await this.harvestMedia(c.name, path)
      // Measure the FILE we just wrote, not the page. The DOM cannot be trusted for this: the
      // on-screen box is a layout accident (a real 1376x768 image reported as 537x300), and
      // naturalWidth is 0 until the browser has decoded the image, which it usually has not by
      // the time we scrape. The harvested bytes are the ground truth and we already have them.
      const measured = this.measureFile(path)
      out.push({
        path,
        mediaId: c.name,
        width: measured?.width ?? c.naturalWidth ?? c.width,
        height: measured?.height ?? c.naturalHeight ?? c.height,
      })
    }
    return out
  }

  async generateImage(
    prompt: string,
    outPath: string,
    opts?: { character?: string; numOutputs?: number; model?: string; aspect?: string },
  ): Promise<ImageResult & { candidates?: ImageResult[]; partial?: boolean }> {
    requireImageModel(opts?.model, 'generateImage')
    const numOutputs = opts?.numOutputs ?? 1
    await this.ensureProjectRoot()
    // 2026-11-17 context reset: generateImage attaches no references, so any reference chip on the bar
    // is a leftover from an earlier edit or refine, and it would silently carry that picture's look
    // (possibly another story's) into this one. Flow follows a reference more than the prompt. Reload
    // to clear it; if it survives the reload, refuse rather than generate against it.
    let reloaded = false
    if (this.isRebuilt() && (await this.ingredientChips().count())) {
      await this.reloadProject()
      reloaded = true
      if (await this.ingredientChips().count()) {
        throw new Error(
          'flow: a reference image is still attached to the prompt bar from an earlier call and a reload did not clear it. ' +
            'Refusing a plain generation that would use it: remove it in Flow, or open a fresh project for this story.',
        )
      }
    }
    // Rebuilt Flow: Character rows drop out of the picker until a reload (rebuild doc items 29,
    // 49) — and a reload resets the model (law 15), so it must come BEFORE ensureImageMode.
    if (opts?.character && this.isRebuilt() && !reloaded) await this.reloadProject()
    await this.ensureImageMode(numOutputs, opts?.model, opts?.aspect)
    const before = await this.snapshotMediaNames()
    if (opts?.character) await this.submitWithCharacter(opts.character, prompt)
    else await this.submitPrompt(prompt)
    const canvases = await this.waitForNewCanvases(before, numOutputs, TURN_TIMEOUT_MS)
    const candidates = await this.harvestCandidates(canvases, outPath, numOutputs)
    if (numOutputs === 1) return candidates[0]!
    return { ...candidates[0]!, candidates, ...(canvases.length < numOutputs ? { partial: true } : {}) }
  }

  /**
   * Edit an existing image: attach the reference file(s) as prompt ingredients (the
   * create-bar "Add" asset picker, mapped live 2026-07-14), apply the delta prompt,
   * and harvest all fresh candidates. References should be the ORIGINAL/golden image,
   * not a previous edit output — chained edits accumulate artifacts.
   */
  async editImage(
    prompt: string,
    referenceImages: string[],
    outPath: string,
    opts?: { numOutputs?: number; character?: string; model?: string; aspect?: string },
  ): Promise<EditResult> {
    requireImageModel(opts?.model, 'editImage')
    const numOutputs = opts?.numOutputs ?? 2
    await this.ensureProjectRoot()
    if (opts?.character && this.isRebuilt()) await this.reloadProject() // see generateImage
    await this.ensureImageMode(numOutputs, opts?.model, opts?.aspect)
    try {
      await this.attachReferences(referenceImages)
    } catch (e) {
      // 2026-11-18: a stuck upload was fixed by a reload every time but one, so do the reload-and-retry here, once,
      // instead of handing it back to the caller. A reload clears the bar, so the chips are attached again from zero.
      if (!String((e as Error)?.message ?? e).startsWith('UPLOAD_STUCK') || !this.isRebuilt()) throw e
      console.error(`[flow] ${(e as Error).message} -> reloading the project and retrying the upload once`)
      await this.reloadProject()
      await this.ensureImageMode(numOutputs, opts?.model, opts?.aspect)
      await this.attachReferences(referenceImages)
    }
    if (opts?.character) await this.addCharacterToPrompt(opts.character)
    // Snapshot AFTER attaching: the uploads themselves land in the media grid as new UUIDs.
    // 2026-11-17: wait for the grid to go quiet first. On a slow Flow the upload's tile (or the previous
    // call's late result) appeared AFTER the snapshot and was harvested as the new image.
    await this.waitForGridToSettle()
    const before = await this.snapshotMediaNames()
    const box = this.promptBox()
    if (opts?.character && !this.isRebuilt()) {
      // An inline character chip is now in the box — append, never fill().
      await box.evaluate((el) => (el as HTMLElement).focus())
      await this.page.keyboard.press('End')
      await this.appendPromptText(prompt)
    } else {
      await this.setPrompt(prompt) // ⚠️ chip survival across select-all on the rebuild: verify in smoke
    }
    await this.clickSubmit()
    return this.harvestRejectingCopies(before, referenceImages, outPath, numOutputs)
  }

  /**
   * Poll the media grid until no new tile has appeared for `quietMs` (at most `maxMs`). Used before the
   * pre-submit snapshot so late-rendering uploads and late results from the last call are counted as
   * "already there", not as this turn's output (2026-11-17).
   */
  private async waitForGridToSettle(quietMs = 3_000, maxMs = 15_000): Promise<void> {
    const end = Date.now() + maxMs
    const scrape = async () => new Set(toCanvasImgs((await this.page.evaluate(`(${SCRAPE_IMGS})()`)) as RawImg[]).map((i) => i.name))
    let seen = await scrape()
    let quietSince = Date.now()
    while (Date.now() < end) {
      await this.page.waitForTimeout(500)
      const now = await scrape()
      if ([...now].some((n) => !seen.has(n))) {
        seen = now
        quietSince = Date.now()
      } else if (Date.now() - quietSince >= quietMs) return
    }
  }

  /**
   * Wait for new tiles and harvest them, throwing away any that is a re-encoded copy of an attached
   * reference (and remembering its name so it is not picked again), until `numOutputs` real results are
   * saved or the turn times out. The 2026-11-17 failure: ~15 of ~40 reference calls returned the reference.
   */
  private async harvestRejectingCopies(
    before: Set<string>,
    referenceImages: string[],
    outPath: string,
    numOutputs: number,
  ): Promise<EditResult> {
    const refs = referenceImages.map((p) => thumbPrint(p))
    const ignore = new Set(before)
    const deadline = Date.now() + TURN_TIMEOUT_MS
    const kept: ImageResult[] = []
    let rejected = 0
    while (kept.length < numOutputs) {
      const remaining = deadline - Date.now()
      if (remaining <= 0) break
      let canvases: CanvasImg[]
      try {
        canvases = await this.waitForNewCanvases(ignore, numOutputs - kept.length, remaining)
      } catch (e) {
        if (kept.length) break // keep what we have; report partial below
        if (rejected && !String((e as Error).message).startsWith('POLICY_BLOCKED')) {
          throw new Error(
            `REFERENCE_COPY_ONLY: Flow showed only copies of the reference image(s) (${rejected}) and no new image within ` +
              `${TURN_TIMEOUT_MS / 1000}s. Reload the project (flow_open_project) and retry once.`,
          )
        }
        throw e
      }
      for (const c of canvases) {
        ignore.add(c.name)
        if (kept.length >= numOutputs) break
        const finalPath = candidateOutPath(outPath, kept.length, numOutputs)
        const tmp = `${finalPath}.incoming`
        await this.harvestMedia(c.name, tmp)
        if (isCopyOfAny(thumbPrint(tmp), refs)) {
          rejected++
          await unlink(tmp).catch(() => {})
          continue
        }
        await rename(tmp, finalPath)
        const measured = this.measureFile(finalPath)
        kept.push({
          path: finalPath,
          mediaId: c.name,
          width: measured?.width ?? c.naturalWidth ?? c.width,
          height: measured?.height ?? c.naturalHeight ?? c.height,
        })
      }
    }
    if (!kept.length) throw new Error(`REFERENCE_COPY_ONLY: no new image (${rejected} reference copies rejected). Reload and retry once.`)
    return { candidates: kept, ...(kept.length < numOutputs ? { partial: true } : {}) }
  }

  /**
   * Append text to the prompt box after an inline chip, **without submitting on newlines**.
   *
   * ⚠️ This is a real, expensive bug fixed on 2026-08-14. The two cast paths appended with
   * `keyboard.type()`, which dispatches genuine key events — so every `\n` in a multi-line
   * prompt arrived as **Enter, and Flow's prompt box submits on Enter**. A ~2,000-character
   * multi-line prompt was therefore fired as ~15 separate generations, one per line, each
   * seeing a fragment: the project filled with junk images titled "Optics with soft edges",
   * "Visible film grain and dust", "Vibrant color palette with warm…", and the returned (style-lint: ok — quoting Flow's own UI)
   * "result" was whatever the last fragment produced. It cost real credits and looked exactly
   * like a bad prompt rather than a broken client.
   *
   * `insertText` dispatches an `input` event carrying the whole string and emits no keydown at
   * all, so newlines land as text. It is also why this cannot use `fill()`: that would wipe
   * the character chip the caller just attached.
   *
   * Only the **cast** paths were affected — the uncast path already used `fill()` — which is
   * why this survived until the first multi-line prompt with a Character in it.
   */
  private async appendPromptText(prompt: string): Promise<void> {
    await this.page.keyboard.insertText(` ${prompt}`)
  }

  /**
   * Open the create-bar asset picker (the `add_2 Create` trigger; `@` in the box opens the
   * same dialog). Mapped live 2026-07-14: a dialog with a project dropdown, tabs
   * All/Images/Videos/Voices/Characters/Uploads, an "upload Upload media" button and a
   * searchable asset grid. Resolves once the dialog's Upload button is visible.
   */
  private async openAssetPicker(): Promise<Locator> {
    const trigger = this.page.getByRole('button', { name: /add_2\s*Create/i }).first()
    const dialog = this.page.getByRole('dialog').last()
    const uploadBtn = dialog.getByRole('button', { name: /upload\s*Upload media/i })
    // ⚠️ `add_2 Create` DOES NOT EXIST while the compose bar is in Video mode — and every video
    // call leaves it there, persistently, surviving navigation. So after any clip, this used to
    // wait out its full 90s and time out: `flow_list_media` (the documented way to recover a
    // clip's mediaId for a refine), `flow_create_character_from_media`, and every character or
    // reference attach. The image tools escaped it only by accident, because `ensureImageMode`
    // runs first and flips the bar back. Found 2026-08-12 by review, reproduced live.
    //
    // The `@` route works in EVERY mode because the prompt box exists in every mode, so it is
    // the fallback rather than a mode-flip: flipping the bar would drag model/aspect/count state
    // along with it, which is exactly what a read-only listing must not do.
    //
    // ⚠️ PROMOTED FROM FALLBACK TO FIRST CHOICE, 2026-08-14. Flow's redesign kept a button whose
    // accessible name still matches `/add_2\s*Create/i` ("add_2Create", no gap) but no longer
    // wires it to the asset picker — so `trigger.count()` was truthy, the `@` branch was skipped,
    // the click opened something else, and every character attach burned its full 90s timeout.
    // Counting a trigger is not evidence that it still does the job; opening the dialog is. The
    // `@` route was verified live against the new layout the same day (project dropdown, tabs
    // All/Images/Characters/Uploads, "upload Upload media", a "Search assets" box and an
    // "Add to Prompt" button), so it now leads and the button is the fallback.
    const tryAt = async (timeout: number): Promise<boolean> => {
      const box = this.promptBox()
      await box.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
      await box.evaluate((el) => (el as HTMLElement).focus())
      await this.page.keyboard.press('End')
      await this.page.keyboard.type('@')
      try {
        await uploadBtn.waitFor({ state: 'visible', timeout })
        return true
      } catch {
        // Sweep the stray '@' before trying the button, or it rides along into the prompt —
        // fatal to the cast paths, which append rather than fill.
        const text = (await box.textContent().catch(() => null)) ?? ''
        if (text.replace(/[​﻿]/g, '').trim() === '@') await this.setPrompt('')
        return false
      }
    }
    if (!(await trigger.count())) {
      if (await tryAt(TURN_TIMEOUT_MS)) return dialog
      throw new Error('ASSET_PICKER_UNAVAILABLE')
    }
    if (await tryAt(10_000)) return dialog
    await trigger.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
    // Native click opens this trigger (proven live on a fresh CDP connection); the synthetic
    // pointer sequence only works once the dialog has mounted before. Try native, then fall back.
    await this.forceClick(trigger)
    try {
      await uploadBtn.waitFor({ state: 'visible', timeout: 5_000 })
    } catch {
      await this.pointerClick(trigger)
      await uploadBtn.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
    }
    return dialog
  }

  /** Close the asset picker if it is still open (Add to Prompt usually closes it). */
  private async closeAssetPicker(): Promise<void> {
    const dialog = this.page.getByRole('dialog').last()
    try {
      await dialog.waitFor({ state: 'hidden', timeout: 2_000 })
    } catch {
      await this.page.keyboard.press('Escape')
    }
    // Sweep up the `@` if the fallback route typed one and Flow did not consume it. Only when
    // the box holds nothing else: a stray character is harmless to a caller that fill()s the box
    // next, and fatal to one that appends (submitWithCharacter does exactly that).
    const text = (await this.promptBox().textContent().catch(() => null)) ?? ''
    if (text.replace(/[​﻿]/g, '').trim() === '@') await this.setPrompt('')
  }

  /**
   * List media in the open project's asset picker: title, kind, and media id where
   * derivable. This is the discovery step `flow_create_character_from_media` has no
   * substitute for — its `mediaTitle` parameter must match a gallery item's accessible
   * name exactly-ish, and until now the only way to read that name was a DOM snapshot.
   * Pass `query` to type into the picker's own search box first (narrows the scrape to
   * matching tiles); pass `limit` to cap the returned list — the scrape itself always reads
   * whatever the picker currently renders.
   */
  async listMedia(opts?: { query?: string; limit?: number }): Promise<MediaListItem[]> {
    this.assertMappedOnRebuild('listMedia')
    await this.ensureProjectRoot()
    // The picker is filtered to whatever the compose bar's current mode can USE: in a video
    // source mode it offers stills only, so a listing taken there reports zero clips in a
    // project full of them — measured live 2026-08-12, 9 rows and no videos where image mode
    // shows 13 rows and four clips. That is the worst possible failure for the one tool that can
    // recover a clip's mediaId for `flow_refine_video`, and it lands exactly when you have just
    // made a clip. So a listing asserts image mode first.
    //
    // The cost is that a "read" moves the bar: it asserts the default image model and count,
    // the same values every image generation asserts anyway, and the next video call puts video
    // mode straight back via ensureVideoSettings. Being complete beats being side-effect-free.
    await this.ensureImageMode()
    const dialog = await this.openAssetPicker()
    try {
      // openAssetPicker only waits for the picker's CHROME (its Upload button), which mounts
      // before the media grid has populated — so its return is not proof there is anything to
      // scrape. Without this wait the scrape races the grid and returns [] on a project full
      // of media, which is the worst possible failure: indistinguishable from an empty
      // gallery, and silent. Observed live 2026-08-12, intermittently.
      //
      // A genuinely empty project has no option to wait for, so this must expire rather than
      // throw — losing the timeout there is the correct answer, not an error.
      await this.page
        .locator('[role="option"]')
        .first()
        .waitFor({ state: 'attached', timeout: 10_000 })
        .catch(() => {})
      if (opts?.query) {
        const search = dialog.getByRole('textbox', { name: 'Search assets' })
        await search.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
        await search.fill(opts.query)
        // The grid re-filters asynchronously; give it a beat before scraping.
        await this.page.waitForTimeout(POLL_MS)
      }
      const raw = (await this.page.evaluate(`(${SCRAPE_MEDIA_OPTIONS})()`)) as RawMediaOption[]
      const items = parseMediaOptions(raw)
      return opts?.limit ? items.slice(0, opts.limit) : items
    } finally {
      // Always close, including on a thrown error — leaving the picker open strands the
      // next call the same way a failed createCharacter() strands the page on /characters.
      await this.closeAssetPicker()
    }
  }

  /**
   * Attach local image file(s) to the prompt as ingredient references. Each upload lands
   * selected in the picker with an "Add to Prompt" button; the resulting media chip sits
   * OUTSIDE the contenteditable (probe it via the img alt — the accessible name comes from
   * the alt text "A piece of media generated or uploaded by you…").
   */
  private async attachReferences(refPaths: string[]): Promise<void> {
    if (await this.ingredientsButton().count()) return this.attachReferencesRebuilt(refPaths)
    const chip = this.page.locator('button:has(img[alt*="piece of media"])')
    const base = await chip.count() // pre-existing chips (e.g. left over on the bar) don't count
    for (let i = 0; i < refPaths.length; i++) {
      const ref = refPaths[i]!
      await this.openAssetPicker()
      // The picker is already open, so its file input is mounted — no reveal needed.
      await this.uploadFiles([ref])
      // The uploaded asset lands in the picker (Recent-first) named after the file; select it
      // if it isn't auto-selected, then attach. Match page-globally and case-insensitively:
      // the picker has two layout variants ("Add to Prompt" dialog / "Add to prompt" compact
      // popover) and stale dialog containers can outlive their content (observed 2026-07-14).
      const tile = this.page.locator(`[role="dialog"] img[alt="${basename(ref)}"]`).first()
      const addToPrompt = this.page.getByRole('button', { name: /add to prompt/i }).first()
      await tile.or(addToPrompt).first().waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
      if (!(await addToPrompt.isVisible().catch(() => false))) await this.forceClick(tile)
      await addToPrompt.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
      await this.forceClick(addToPrompt)
      try {
        await chip.nth(base + i).waitFor({ state: "visible", timeout: 10_000 })
      } catch {
        // One retry — the first click occasionally lands on a picker mid-render.
        await this.forceClick(addToPrompt)
        await chip.nth(base + i).waitFor({ state: "visible", timeout: TURN_TIMEOUT_MS })
      }
      await this.closeAssetPicker()
    }
  }

  /** Rebuilt (2026-09-13) compose bar: the `+` that opens the ingredient picker. */
  private ingredientsButton(): Locator {
    return this.page.getByRole('button', { name: 'Add ingredients to the prompt box' }).first()
  }

  /** Attached reference chips — a strip ABOVE the editor, so clearing the text never touches them. */
  private ingredientChips(): Locator {
    return this.page.locator('flow-prompt-box flow-ingredient-chip')
  }

  /**
   * Upload local files as prompt ingredients on the rebuilt picker.
   *
   * 🔴 The trap this is built around (measured 2026-09-13): the picker shows the upload as an
   * option labelled "Uploading<file>" and "Add to prompt" is ENABLED the whole time. Clicking it
   * then attaches whatever else the picker had — it attached the previous generation, silently,
   * and the edit would have run against the wrong picture. So: wait for the option to lose its
   * "Uploading" prefix, select THAT option explicitly, and only then add.
   *
   * There is no file <input> in the DOM until the chooser fires, so this listens for the chooser.
   */
  private async attachReferencesRebuilt(refPaths: string[]): Promise<void> {
    const overlay = this.page.locator('.cdk-overlay-container')
    for (const ref of refPaths) {
      const base = await this.ingredientChips().count()
      // A picker left open by an earlier failed call leaves a backdrop over the page that swallows every
      // click (2026-11-12: three edits in a row timed out on "subtree intercepts pointer events"). Close it.
      for (let i = 0; i < 3 && (await overlay.locator('.cdk-overlay-backdrop-showing').count()); i++) {
        await this.page.keyboard.press('Escape').catch(() => {})
        await this.page.waitForTimeout(300)
      }
      await this.ingredientsButton().click()
      // 2026-09-14: the picker's upload control became an icon button — its visible text is just
      // the `upload` ligature and "Upload media" lives only in aria-label — so match either.
      const upload = overlay.locator('button[aria-label="Upload media"], button:has-text("Upload media")').first()
      await upload.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
      const chooser = this.page.waitForEvent('filechooser', { timeout: 15_000 })
      await upload.click()
      await (await chooser).setFiles(ref)
      const name = basename(ref)
      const ready = overlay
        .locator('[role="option"]')
        // 2026-11-18: the finished option now reads "image <file> Image": an icon ligature comes first, and in the raw
        // text Playwright matches there is NO space after it ("imageJS3-top-b.jpg"). Anchoring on the file name missed
        // every finished upload (UPLOAD_STUCK with the file plainly listed). Allow one leading lowercase icon word with
        // or without a space; "Uploading<file>" (still in flight) starts with a capital and never matches.
        .filter({ hasText: new RegExp(`^\\s*(?:[a-z_]+\\s*)?${escapeRegExp(name)}`) })
        .first()
      try {
        await ready.waitFor({ state: 'visible', timeout: UPLOAD_READY_MS })
      } catch {
        // 2026-11-18 (Jack: "why is flow failing so much"): four stuck uploads in one session, every one a still made in
        // the same project, and a reload fixed most. Record what the picker actually shows before closing it, so the
        // cause is seen rather than guessed: a screenshot plus the option labels go into the error.
        const seen = await overlay.locator('[role="option"]').allInnerTexts().catch(() => [] as string[])
        const shot = join(tmpdir(), 'flow-upload-stuck', `${Date.now()}-${name}.png`)
        await mkdir(dirname(shot), { recursive: true }).catch(() => {})
        await this.page.screenshot({ path: shot }).catch(() => {})
        for (let i = 0; i < 3; i++) await this.page.keyboard.press('Escape').catch(() => {})
        const options = seen.slice(0, 12).map((s) => JSON.stringify(s.replace(/\s+/g, ' ').trim().slice(0, 60))).join(', ')
        throw new Error(`UPLOAD_STUCK: ${name} never appeared in the ingredients picker within ${UPLOAD_READY_MS / 1000}s. ` +
          `Picker options seen: [${options}]. Screenshot: ${shot}. ` +
          'Reload the project (flow_open_project) and retry once; if it sticks again, switch route ' +
          '(e.g. a fresh flow_generate_image) rather than waiting.')
      }
      // Clicking the finished option ATTACHES it and closes the picker by itself (measured
      // 2026-09-13) — the same shape the old character picker had. The Add button is only
      // pressed if the picker is somehow still open afterwards.
      await ready.click()
      const add = overlay.locator('button').filter({ hasText: /^\s*Add to prompt\s*$/ }).first()
      await this.ingredientChips().nth(base).waitFor({ state: 'visible', timeout: 10_000 }).catch(async () => {
        if (await add.isVisible().catch(() => false)) await add.click()
      })
      await this.ingredientChips().nth(base).waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
    }
  }

  /**
   * Attach media ALREADY in the project as an ingredient, by id, through the tile's own
   * `More options → Add to prompt`. Verified by the chip's src, which carries the media id.
   */
  private async attachMediaById(mediaId: string): Promise<void> {
    const tile = this.page.locator('flow-image-tile').filter({ has: this.page.locator(`img[data-media-id="${mediaId}"]`) }).first()
    await tile.waitFor({ state: 'attached', timeout: TURN_TIMEOUT_MS })
    await tile.scrollIntoViewIfNeeded().catch(() => {})
    await tile.hover().catch(() => {})
    const more = tile.getByRole('button', { name: 'More options' })
    if (!(await more.isVisible().catch(() => false))) await this.hoverElement(tile)
    await more.click()
    await this.page.locator('.cdk-overlay-container [role="menuitem"]').filter({ hasText: /Add to prompt/ }).first().click()
    await this.page
      .locator(`flow-prompt-box flow-ingredient-chip img[src*="${mediaId}"]`)
      .first()
      .waitFor({ state: 'visible', timeout: 15_000 })
      .catch(() => { throw new Error(`REFERENCE_ATTACH_FAILED: ${mediaId}`) })
  }

  /**
   * Cast a project Character into the next generation via the unified asset picker
   * (the 2026-06-30 `role="option"` flow is gone — UI update mapped 2026-07-14):
   * picker → Characters tab → select the named tile → Add to Prompt. The character chip
   * is INLINE in the contenteditable, so callers must APPEND prompt text afterwards.
   */
  private async addCharacterToPrompt(name: string): Promise<void> {
    if (await this.ingredientsButton().count()) return this.addCharacterToPromptRebuilt(name)
    const dialog = await this.openAssetPicker()
    const charactersTab = dialog.getByRole('tab', { name: /Characters/i })
    await charactersTab.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
    await this.tabClick(charactersTab)
    // Select the tile carrying the character's name, then attach it.
    //
    // ⚠️ Target the OPTION, not "any element whose text is the name" (2026-08-14). Two reasons
    // the old `getByText(name, { exact: true }).first()` was unsafe:
    //
    //  - On the **All** tab a character option's text is `"SusanCharacter"` — name plus kind,
    //    concatenated, exactly like the media tiles' `"…Image"`. It reads as exactly the name
    //    ONLY on the Characters tab, so the whole call hung on the tab click having landed.
    //  - Even there, four elements have text exactly `"Susan"` (nested wrappers plus a span).
    //    `.first()` is DOM order, so it can return an ancestor rather than the clickable option,
    //    and a click on the wrapper selects nothing.
    //
    // `img[alt="<name>"]` inside `[role="option"]` is the unambiguous handle, and it is the same
    // shape `character-list.ts` already scrapes.
    const tile = dialog
      .locator('[role="option"]')
      .filter({ has: this.page.locator(`img[alt="${name}"]`) })
      .first()
    await tile.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
    await this.forceClick(tile)
    // Clicking the tile ATTACHES and closes the picker by itself — so a hard wait on
    // "Add to Prompt" sits out its full 90s against a dialog that has already gone. Exactly the
    // trap `createCharacterFromMedia` was fixed for; this call site kept the old shape and only
    // showed up once a character was cast on a VIDEO turn (2026-08-12). Click the button if it
    // is genuinely still there — the multi-select layout does keep it — otherwise carry on.
    const addToPrompt = this.page.getByRole('button', { name: /add to prompt/i }).first()
    if (await addToPrompt.isVisible().catch(() => false)) await this.forceClick(addToPrompt)
    await this.closeAssetPicker()
    // ⚠️ VERIFY. Every step above is best-effort — the tab may not switch, the tile click may
    // land on a wrapper, "Add to Prompt" may or may not exist — and NONE of them threw. So a
    // failed cast used to sail straight through and generate an UNCAST image that looks
    // plausible and is quietly the wrong person. That is the worst possible failure: it costs
    // credits, it is invisible in the tool result, and you only notice rounds later when the
    // face keeps changing. Reported by Kai 2026-08-14 — "it keeps making another woman".
    //
    // An attached character renders as a chip OUTSIDE the contenteditable (which is why the
    // prompt box is empty and `img[alt="<name>"]` is absent — the chip's alt is generic).
    const chip = this.page.locator('img[alt="Character reference image"]').first()
    if (!(await chip.isVisible().catch(() => false))) {
      throw new Error(`CHARACTER_ATTACH_FAILED: ${name} did not attach to the prompt`)
    }
  }

  /** Character cast + scene text + submit (append after the inline chip — fill() wipes it). */
  private async submitWithCharacter(name: string, prompt: string): Promise<void> {
    await this.addCharacterToPrompt(name)
    if (this.isRebuilt()) {
      // Rebuilt chips sit in a strip ABOVE the editor, so setting the text cannot remove them —
      // and it clears any stray `@` or old prompt left in the box (rebuild doc item 35).
      await this.setPrompt(prompt)
      await this.clickSubmit()
      return
    }
    const box = this.promptBox()
    await box.evaluate((el) => (el as HTMLElement).focus())
    await this.page.keyboard.press('End')
    await this.appendPromptText(prompt)
    await this.clickSubmit()
  }

  /**
   * Generate N images sequentially in ONE Flow session, one submit-wait-harvest turn per
   * prompt. `character` reuses `submitWithCharacter` — the SAME inline-chip append path
   * `generateImage`/`editImage` already use — rather than a second casting mechanism; there
   * being exactly one way to cast a Character into a turn is deliberate. `numOutputs` is
   * per PROMPT (each turn yields that many candidates), asserted once via `ensureImageMode`
   * before the first turn since it's the same for every prompt in the batch; multi-candidate
   * items are harvested through the existing `harvestCandidates`/`candidateOutPath` machinery
   * exactly like `generateImage` does — item 3 at numOutputs=2 lands at `<outDir>/03-a.jpg`,
   * `03-b.jpg`, not a second naming scheme invented for batch.
   *
   * Never throws on a single prompt's failure. See `batch.ts` (`BatchResult`,
   * `shouldContinueAfterFailure`) for the full contract; in short: a `POLICY_BLOCKED` prompt
   * is recorded in `failed` and the batch moves on — that verdict is about the ONE prompt (or
   * its cast character/reference), not the session, so the rest of the list still has a fair
   * shot. Any OTHER failure (`TIMEOUT`, `SUBMIT_FAILED`, a raw Playwright error, …) is recorded
   * and then STOPS the batch, on the theory that it signals the page itself needs recovering —
   * ploughing through the remaining prompts would just re-fail the same way, paying their full
   * turn-timeouts for no new information. Either way, everything already harvested comes back
   * in `items`: nothing earned is thrown away because something later in the list failed.
   */
  async generateBatch(
    prompts: string[],
    outDir: string,
    opts?: { model?: string; aspect?: string; character?: string; numOutputs?: number; resume?: boolean },
  ): Promise<BatchResult> {
    requireImageModel(opts?.model, 'generateBatch')
    const numOutputs = opts?.numOutputs ?? 1
    // Plan before touching the browser: with `resume`, a prompt whose output file is already
    // on disk is not regenerated. That is what lets a long unattended run be restarted after
    // it dies without re-paying for everything that already landed.
    const plan = planBatch(prompts, outDir, opts?.resume ? (p) => existsSync(p) : () => false)
    const todo = plan.filter((p) => !p.skip).length
    if (!todo) return finalizeBatch({ items: plan.map((p) => this.skippedItem(p.index, p.prompt, p.path)), failed: [] })
    await this.ensureProjectRoot()
    await this.ensureImageMode(numOutputs, opts?.model, opts?.aspect)
    let acc = emptyBatchAccumulator()
    for (const step of plan) {
      const i = step.index
      const prompt = step.prompt
      if (step.skip) {
        acc = foldBatchOutcome(acc, i, prompt, { ok: true, item: this.skippedOutcome(step.path) }).acc
        continue
      }
      let outcome: BatchOutcome
      try {
        if (opts?.character && this.isRebuilt()) {
          // Per prompt: Character rows drop out of the picker after a run of generations
          // (rebuild doc item 49), and the reload resets the model, so re-assert it.
          await this.reloadProject()
          await this.ensureImageMode(numOutputs, opts?.model, opts?.aspect)
        }
        const before = await this.snapshotMediaNames()
        if (opts?.character) await this.submitWithCharacter(opts.character, prompt)
        else await this.submitPrompt(prompt)
        const canvases = await this.waitForNewCanvases(before, numOutputs, TURN_TIMEOUT_MS)
        const path = batchOutPath(outDir, i)
        const candidates = await this.harvestCandidates(canvases, path, numOutputs)
        const first = candidates[0]!
        outcome = {
          ok: true,
          item: {
            ...first,
            ...(numOutputs > 1
              ? { candidates, ...(canvases.length < numOutputs ? { partial: true } : {}) }
              : {}),
          },
        }
      } catch (err) {
        outcome = { ok: false, code: err instanceof Error ? err.message : String(err) }
      }
      const folded = foldBatchOutcome(acc, i, prompt, outcome)
      acc = folded.acc
      if (!folded.continue) break
    }
    return finalizeBatch(acc)
  }

  /**
   * A batch item for a prompt that was skipped because its file already existed.
   *
   * Reads the real dimensions back out of the JPEG rather than reporting 0x0: a caller building
   * a manifest from a resumed run must not be able to tell skipped items from generated ones by
   * accident. `mediaId` is genuinely unknowable without regenerating, so it is empty and says so.
   */
  private skippedOutcome(path: string): Omit<BatchItem, 'index' | 'prompt'> {
    const size = this.measureFile(path)
    return { path, mediaId: '', width: size?.width ?? 0, height: size?.height ?? 0, skipped: true }
  }

  /** Real pixel dimensions of a harvested image, or null if it is unreadable/not a JPEG. */
  private measureFile(path: string): { width: number; height: number } | null {
    try {
      return jpegSize(readFileSync(path))
    } catch {
      return null
    }
  }

  private skippedItem(index: number, prompt: string, path: string): BatchItem {
    return { index, prompt, ...this.skippedOutcome(path) }
  }

  /**
   * Follow-up correction in the SAME session, then harvest the new active canvas.
   *
   * Deliberately calls NEITHER `ensureProjectRoot()` NOR (by default) `ensureImageMode()` —
   * the whole point of `refine()` is a cheap follow-up turn on whatever canvas/session state
   * the PREVIOUS call already established, not a fresh assertion of it. Forcing those on every
   * call would fight that: `ensureProjectRoot()` can navigate the page mid-edit-loop, and even
   * an idempotent `ensureImageMode()` touches the compose bar (waits for it, reads its label)
   * on every single refine — real cost in a tight edit loop, for callers who never asked for it.
   *
   * `model`/`aspect` are the one deliberate exception, and only fire when the CALLER actually
   * passes one: this is the "assert only on demand" option from the task, chosen over asserting
   * unconditionally, specifically so the no-argument path — every existing caller, today — stays
   * byte-for-byte the old behaviour (no `ensureImageMode` call at all). Passing either calls
   * `ensureImageMode(1, ...)` once, before the turn, to switch the compose bar; the side not
   * given is left exactly as the session has it (there is no default model since 2026-10-29 —
   * a refine that only changes aspect keeps the previous turn's model).
   */
  async refine(prompt: string, outPath: string, opts?: { model?: string; aspect?: string }): Promise<MediaResult> {
    if (opts?.model || opts?.aspect) {
      await this.ensureImageMode(1, opts.model, opts.aspect)
    }
    // ⚠️ REBUILD 2026-09-13: a bare follow-up prompt no longer edits the last image — measured, it
    // generated an unrelated street. The previous result has to ride along as an ingredient.
    if ((await this.ingredientsButton().count()) && this.lastMediaId) {
      await this.attachMediaById(this.lastMediaId)
    }
    const before = await this.snapshotMediaNames()
    await this.submitPrompt(prompt)
    const { name } = await this.waitForNewCanvas(before, TURN_TIMEOUT_MS)
    await this.harvestMedia(name, outPath)
    return { path: outPath, mediaId: name }
  }

  /**
   * Create a reusable, castable Flow Character from one or more reference images.
   * Re-mapped live 2026-08-11: the Characters sidebar button now navigates STRAIGHT to a
   * "New character" composer (upload / describe-from-scratch) — there is no intermediate
   * list view or "New Character" card to click through on a project with zero characters,
   * so that step is gone. Flow: Characters sidebar -> Upload (file chooser) -> fill
   * "Character Name" -> Done. Returns once the character editor is left.
   */
  async createCharacter(
    name: string,
    refImages: string[],
    opts?: { info?: string; body?: string; bodyImage?: string; model?: string; bodyOutPath?: string },
  ): Promise<CharacterRef & { bodyMediaId?: string; bodyPath?: string; id?: string; tabs?: string[] }> {
    if (this.isRebuilt()) {
      if (!refImages.length) throw new Error('NO_REFERENCE_IMAGES')
      // A second reference image becomes the Body when no body is given (the rebuilt Character
      // holds exactly one Portrait and one Body image; there is no multi-image reference).
      const bodyImage = opts?.bodyImage ?? (opts?.body ? undefined : refImages[1])
      const made = await this.createCharacterRebuilt(name, refImages[0]!, { ...opts, bodyImage })
      await this.reloadProject()
      return made
    }
    await this.ensureProjectRoot()
    await this.forceClick(this.page.getByRole('button', { name: /accessibility_new\s*Characters/i }).first())
    await this.page.waitForURL(/\/characters\b/, { timeout: TURN_TIMEOUT_MS })
    // Upload the reference(s) through the hidden input — see uploadFiles for why not the chooser.
    await this.uploadFiles(refImages, async () => {
      await this.forceClick(this.page.getByRole('button', { name: /upload\s*Upload/i }).first())
    })
    return this.finalizeCharacter(name, opts)
  }

  /**
   * Create a Character from a media item ALREADY IN the project's gallery, instead of a fresh
   * file upload. Needed because the raw upload endpoint 400s on some re-fetched/harvested images
   * (observed live 2026-08-12 casting a Character from a media id pulled back off Flow's own
   * network traffic; root cause unconfirmed) — Flow's own "Add from Project" picker sidesteps
   * that entirely since the media is already server-side. `mediaTitle` matches the option's
   * accessible name shown in the project gallery — Flow's auto-caption for the image (e.g.
   * "Man sitting with open book"), not the file path or media id.
   */
  async createCharacterFromMedia(
    name: string,
    mediaTitle: string,
    opts?: { info?: string; body?: string; model?: string; bodyOutPath?: string },
  ): Promise<CharacterRef & { bodyMediaId?: string; bodyPath?: string }> {
    this.assertMappedOnRebuild('createCharacterFromMedia')
    await this.ensureProjectRoot()
    await this.forceClick(this.page.getByRole('button', { name: /accessibility_new\s*Characters/i }).first())
    // NO waitForURL(/characters/) here: Characters is a sidebar VIEW, and after a hard goto the
    // app does not reliably push a URL for it (observed live 2026-08-12 — the view switched, the
    // URL stayed on the bare project). Gate on the control we need instead.
    //
    // "Add from Project" lives one level deeper than this was written to assume: inside the
    // New Character editor, not the Characters view. On an EMPTY project Flow skips the grid and
    // drops straight into that editor, which is why the original blind sequence appeared to work
    // — it was only ever exercised with zero characters. As soon as one exists, the grid shows
    // and the button is not on the page. Click the tile only when the button isn't already there.
    // ⚠️ RACE, not just a branch. `isVisible()` answers instantly, and the Characters view takes
    // a second or two to render — so an immediate check on a project that WILL land in the
    // editor returns false, drops into the grid branch, and then spends the full 90s waiting for
    // a "New Character" tile that only exists when the project already has characters. Hit live
    // 2026-08-12 on the exact first-use case (zero characters), where the view was showing
    // "Add from Project" the whole time. Wait for EITHER control before deciding which state
    // this is.
    const addFromProject = this.page.getByRole('button', { name: /add\s*Add from Project/i }).first()
    const newCharacter = this.page.getByText('New Character', { exact: true }).first()
    const settled = Date.now() + TURN_TIMEOUT_MS
    let inEditor = false
    while (Date.now() < settled) {
      if (await addFromProject.isVisible().catch(() => false)) {
        inEditor = true
        break
      }
      if (await newCharacter.isVisible().catch(() => false)) break
      await this.page.waitForTimeout(POLL_MS)
    }
    if (!inEditor) {
      await newCharacter.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
      await this.forceClick(newCharacter)
    }
    await addFromProject.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
    await this.forceClick(addFromProject)
    const dialog = this.page.getByRole('dialog').last()
    const option = dialog.getByRole('option', { name: new RegExp(escapeRegExp(mediaTitle), 'i') }).first()
    try {
      await option.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
    } catch {
      throw new Error('MEDIA_NOT_FOUND')
    }
    await this.forceClick(option)
    // Clicking an option ATTACHES it and closes the picker by itself — the editor is fully
    // populated ~1.5s later (mapped live 2026-08-12, smoke-charadd.ts). The dialog's
    // "Add to Character" button is real but belongs to a multi-select path this never enters,
    // so waiting for it spent the full 90s timeout on a dialog that had already gone. Click it
    // only if it is genuinely still there.
    const addToCharacter = dialog.getByRole('button', { name: /Add to Character/i }).first()
    if (await addToCharacter.isVisible().catch(() => false)) await this.forceClick(addToCharacter)
    return this.finalizeCharacter(name, opts)
  }

  /**
   * Shared tail of both character-creation paths: the editor opens with a "Character Name"
   * field defaulting to "Untitled Character" once a reference (uploaded or from-project) is
   * attached — name it, fill the optional info note, run the optional Create Body pass, done.
   */
  private async finalizeCharacter(
    name: string,
    opts?: { info?: string; body?: string; model?: string; bodyOutPath?: string },
  ): Promise<CharacterRef & { bodyMediaId?: string; bodyPath?: string }> {
    const nameInput = this.characterNameField()
    await nameInput.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
    await nameInput.fill(name)
    if (opts?.info) await this.characterInfoField().fill(opts.info)
    let body: MediaResult | undefined
    if (opts?.body) body = await this.runCreateBody(opts.body, opts.model, opts.bodyOutPath)
    await this.finishCharacter()
    return {
      name,
      ...(body ? { bodyMediaId: body.mediaId, ...(body.path ? { bodyPath: body.path } : {}) } : {}),
    }
  }

  /** The optional free-text field Flow's own scene agent reads when casting the character. */
  private characterInfoField(): Locator {
    return this.page.getByRole('textbox', { name: /Describe how your character/i })
  }

  /**
   * Run the character editor's "Create Body" pass: it opens a second compose bar seeded with
   * the portrait, takes a body+outfit description, and adds a full-figure "Body" view
   * alongside the portrait. Assumes the editor is already open. Mapped live 2026-08-11.
   */
  private async runCreateBody(
    description: string,
    model?: string,
    outPath?: string,
  ): Promise<MediaResult> {
    const createBody = this.page.getByRole('button', { name: /^Create Body$/ }).first()
    if (!(await createBody.count())) throw new Error('BODY_EXISTS')
    await this.forceClick(createBody)
    // Completion flips the tab's label from "Create Body" to "Body".
    const bodyTab = this.page.getByRole('button', { name: /^Body$/ }).first()
    return this.submitCharacterTurn(description, model, outPath, bodyTab)
  }

  /** Add the full-figure Body view to a character that only has a Portrait. */
  async createCharacterBody(
    name: string,
    description: string,
    opts?: { model?: string; outPath?: string; bodyImage?: string },
  ): Promise<MediaResult> {
    if (this.isRebuilt()) {
      const res = await this.addCharacterBodyRebuilt(name, description, opts?.bodyImage, opts?.outPath)
      await this.reloadProject()
      return res
    }
    await this.openCharacterPage(name)
    const res = await this.runCreateBody(description, opts?.model, opts?.outPath)
    await this.finishCharacter()
    return res
  }

  /** Set (or replace) the character's free-text personality/appearance note. */
  async setCharacterInfo(name: string, info: string): Promise<CharacterRef> {
    if (this.isRebuilt()) {
      await this.openCharacterPageRebuilt(name)
      const field = this.characterInfoFieldRebuilt()
      await field.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
      await field.fill(info)
      await this.page.waitForTimeout(1_000)
      await this.finishCharacterRebuilt()
      await this.reloadProject()
      return { name }
    }
    await this.openCharacterPage(name)
    const field = this.characterInfoField()
    await field.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
    await field.fill(info)
    await this.finishCharacter()
    return { name }
  }

  /**
   * Iterate on an EXISTING character in place: select the Portrait or Body view and apply a
   * delta prompt through the editor's "What do you want to change?" bar. This is the cheap
   * path for "same character, but <change>" — it keeps the identity Flow has already bound
   * instead of re-casting from a fresh reference image, and every round is recoverable from
   * the editor's own "Show history".
   */
  async editCharacter(
    name: string,
    prompt: string,
    opts?: { target?: 'portrait' | 'body'; model?: string; outPath?: string },
  ): Promise<MediaResult & { target: 'portrait' | 'body' }> {
    this.assertMappedOnRebuild('editCharacter')
    await this.openCharacterPage(name)
    const target = opts?.target ?? 'portrait'
    const tab = this.page
      .getByRole('button', { name: target === 'body' ? /^Body$/ : /^Portrait$/ })
      .first()
    if (!(await tab.count())) throw new Error(target === 'body' ? 'NO_BODY' : 'NO_PORTRAIT')
    await this.forceClick(tab)
    const res = await this.submitCharacterTurn(prompt, opts?.model, opts?.outPath)
    await this.finishCharacter()
    return { ...res, target }
  }

  /**
   * Assert Flow's Settings-panel "Video generation default" — model, aspect, output count —
   * mapped at automation-video.md:12-23 and :113-116. Unlike the image compose bar's `crop_` trigger,
   * these live behind a dedicated panel and there is no per-turn control on the create bar
   * itself, so a video call that skips this inherits whatever the PROJECT last had — and
   * ⚠️ that **resets to Omni Flash on a fresh project** (automation-video.md:20). Skipping this call
   * is exactly the bug this task exists to fix: a caller asking for Veo 3.1 Quality could
   * silently get an Omni Flash clip at the wrong aspect.
   *
   * Structured on ensureImageMode: opens the panel (cheap), then only clicks through a control
   * whose current state doesn't already match the target — so a loop of same-settings
   * generateVideo() calls stays cheap — and only hits Save if something actually changed.
   */
  private async ensureVideoSettings(opts?: { model?: string; aspect?: VideoAspect; count?: number; character?: string }): Promise<void> {
    // Accept "Veo 3.1 Fast" and click "Veo 3.1 - Fast": the menu's exact labels are the click
    // targets, but nothing else in the codebase (or in a caller's head) writes them that way.
    const model = requireVideoModel(opts?.model, 'ensureVideoSettings')
    const aspect = requireVideoAspect(opts?.aspect, 'ensureVideoSettings')
    const count = opts?.count ?? 1

    // Reach the Agent settings view from whichever of THREE states the UI is in. The panel is
    // sticky: it stays where the last call left it, including across navigation. The original
    // code assumed only one state (settings button already on screen) and hung for 90s in the
    // other two. All three confirmed live 2026-08-12.
    // CSS + text throughout, for the aria-hidden reason documented below.
    const heading = this.page.getByText('Video generation default', { exact: true })
    const settingsBtn = this.page.locator('button').filter({ hasText: /^tune\s*Settings$/i }).first()
    const agentBtn = this.page.locator('button').filter({ hasText: /^Agent$/i }).first()
    if (!(await heading.count())) {
      // Agent panel closed entirely: its "Agent" button is on the compose bar.
      if (!(await settingsBtn.count()) && (await agentBtn.count())) {
        await this.forceClick(agentBtn)
        await settingsBtn.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
      }
      // Agent panel open on its chat view: the settings button is in its footer.
      await settingsBtn.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
      await this.pointerClick(settingsBtn)
    }
    // Third state: already on the settings view — nothing to open, and clicking "Settings"
    // again would not exist to click.

    // Scope EVERYTHING to the "Video generation default" section. The panel carries an
    // "Image generation default" section above it whose aspect and count tabs have identical
    // names ("crop_16_9 16:9", "x1"…), so the previous `.first()` silently configured the
    // IMAGE defaults and left video on whatever it already was — confirmed live 2026-08-12.
    // The heading's immediate parent is exactly the video section and excludes the image one
    // (mapped by walking the ancestor chain), which makes `xpath=..` the whole scope.
    const videoSection = this.page
      .getByText('Video generation default', { exact: true })
      .locator('xpath=..')
    await videoSection.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })

    // ⚠️ EVERY selector below is CSS + text, never getByRole. Inside this panel Playwright's
    // role engine returns NOTHING — `page.getByRole('tab')` counts 0 page-wide while
    // `button[role="tab"]` counts 15 (measured 2026-08-12), because the open panel sits under
    // an aria-hidden ancestor and is therefore absent from the accessibility tree Playwright
    // queries. getByText still works (different engine), which is why the section anchor above
    // is fine. Do not "tidy" these back into getByRole.
    const modelBtn = videoSection
      .locator('button')
      .filter({ hasText: /Omni Flash|Veo/i })
      .first()
    await modelBtn.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
    let changed = false
    if (!videoModelAlreadySelected(await modelBtn.textContent(), model)) {
      // Options are `button[role="menuitem"]` with the label in a nested span, so the button's
      // own text carries more than the name and an anchored match on it finds nothing. Match
      // the LABEL exactly, then walk up to the clickable button. Exactness is what keeps
      // "Veo 3.1 - Lite" from selecting "Veo 3.1 - Lite [Lower Priority]".
      const option = this.page
        .getByText(model, { exact: true })
        .locator('xpath=ancestor::button[1]')
        .first()
      // The trigger TOGGLES. A menu left open by an earlier aborted run would be closed by an
      // unconditional click here, and the wait below would then time out on a menu we had just
      // shut ourselves — which is exactly how this failed three times during validation. So
      // only click when the option is not already on screen, and re-toggle once if the first
      // click lands on a mid-render menu.
      if (!(await option.isVisible().catch(() => false))) {
        await this.pointerClick(modelBtn)
        try {
          await option.waitFor({ state: 'visible', timeout: 8_000 })
        } catch {
          await this.pointerClick(modelBtn)
        }
      }
      await option.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
      await this.forceClick(option)
      await this.page.keyboard.press('Escape') // closes the nested model menu; Settings panel stays open
      changed = true
    }

    // Tabs render their icon ligature glued to the label: "crop_16_916:9", "x1".
    const aspectTab = videoSection
      .locator('button[role="tab"]')
      .filter({ hasText: aspect === '9:16' ? /crop_9_16\s*9:16/i : /crop_16_9\s*16:9/i })
      .first()
    if (await aspectTab.count()) {
      if ((await aspectTab.getAttribute('aria-selected')) !== 'true') {
        await this.tabClick(aspectTab)
        changed = true
      }
    }

    // Count tabs are `x1`…`x4` — uniformly x-first. automation-video.md recorded the single-output
    // tab as "1x" and the code followed it; the live panel says "x1" (confirmed 2026-08-12),
    // so asking for one clip matched nothing and silently left the count at whatever it was.
    const countTab = videoSection
      .locator('button[role="tab"]')
      .filter({ hasText: new RegExp(`^x${Math.max(1, count)}$`) })
      .first()
    if (await countTab.count()) {
      if ((await countTab.getAttribute('aria-selected')) !== 'true') {
        await this.tabClick(countTab)
        changed = true
      }
    }

    if (changed) {
      const save = this.page.locator('button').filter({ hasText: /^Save$/ }).first()
      await this.forceClick(save)
      await this.ensureComposeVisible()
    } else {
      // Nothing to persist — close without touching Save (leaves the unrelated Confirm-gate
      // setting untouched too).
      await this.page.keyboard.press('Escape')
      await this.ensureComposeVisible()
    }
  }

  /**
   * Set the clip length (4/6/8/10s) for the turn about to be submitted.
   *
   * ⚠️ This is a SEPARATE surface from `ensureVideoSettings`, not a parameter on it. Model,
   * aspect and count live in the Agent Settings panel; duration exists ONLY in the compose-bar
   * config popover's Video mode and has no representation in the Settings panel at all — which
   * is why nothing in this repo knew clip length was controllable, and why every clip
   * `animate-slide` has ever made silently took Flow's 8s default.
   *
   * Called AFTER the Animate menuitem has attached the source frame, deliberately: that action
   * is what puts the compose bar in Video mode, and the duration tabs only exist there. Setting
   * it earlier would mean forcing the bar into Video mode with no source attached.
   *
   * (The same popover also carries video model, aspect and count, so the Settings-panel
   * machinery could in principle collapse into it one day. Noted, not attempted here — the
   * Settings path is the one with live proof behind it.)
   */
  private async ensureVideoDuration(seconds: number, model: string, count = 1): Promise<void> {
    await this.ensureComposeVisible()
    const crop = this.page.getByRole('button', { name: /crop_/ }).first()
    // ⚠️ The Animate menuitem leaves the bar in AGENT mode, which has NO config popover at all
    // — no crop_ trigger, no tabs, nothing (screenshotted 2026-08-12; the first attempt at this
    // simply timed out waiting for a control that cannot exist there). Toggle out, exactly as
    // ensureImageMode does. Confirmed live that the attached source chip SURVIVES the toggle
    // (smoke-agent-toggle.ts) and the trigger comes back already in Video mode reading
    // "Video · 8scrop_16_9x1" — i.e. the two surfaces share one config, they are not rival
    // states, so leaving Agent mode does not discard what ensureVideoSettings just set.
    if (!(await crop.count())) {
      const agent = this.page.getByRole('button', { name: 'Agent', exact: true })
      if (await agent.count()) await this.forceClick(agent)
    }
    await crop.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
    // Short-circuit on the collapsed label ("Video · 8scrop_9_16x1"), so a run of same-length,
    // same-count clips never opens the popover. Both must match: the count lives in the SAME
    // popover, and asserting only the duration is how `count` came to be silently ignored for
    // months — a count:2 request generated one clip and left the trigger reading x1
    // (measured 2026-08-12). The Settings panel's video count is a default, not the turn's.
    const collapsed = await crop.textContent()
    if (videoDurationAlreadySelected(collapsed, seconds) && videoCountAlreadySelected(collapsed, count)) return

    const durationTab = this.page
      .locator('button[role="tab"]')
      .filter({ hasText: new RegExp(`^${seconds}s$`) })
      .first()
    // The trigger TOGGLES: clicking it while the popover is already open closes the thing we
    // came to use. Gate on the target tab being visible, as every other popover path does.
    if (!(await durationTab.isVisible().catch(() => false))) await this.pointerClick(crop)
    const videoTab = this.page
      .locator('button[role="tab"]')
      .filter({ hasText: /videocam\s*Video/i })
      .first()
    await videoTab.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
    if ((await videoTab.getAttribute('aria-selected')) !== 'true') await this.tabClick(videoTab)
    try {
      await durationTab.waitFor({ state: 'visible', timeout: 10_000 })
    } catch {
      // Not a timeout worth 90 seconds: on the Veo tiers the 10s tab is ABSENT from the DOM
      // rather than disabled (confirmed live 2026-08-12), so a missing tab means the tier
      // cannot make this length. generateVideo pre-checks that, so reaching here means the
      // tab list itself has changed.
      await this.page.keyboard.press('Escape').catch(() => {})
      throw new Error(`VIDEO_DURATION_UNAVAILABLE: no ${seconds}s tab on ${model}`)
    }
    await this.tabClick(durationTab)
    // Same popover, same visit: the count tabs (x1–x4) sit below the duration row. Mapped live
    // 2026-08-12 (smoke-count-popover.ts) — clicking x2 moves the trigger to "…x2", which the
    // Settings-panel count never did.
    const countTab = this.page
      .locator('button[role="tab"]')
      .filter({ hasText: new RegExp(`^x${count}$`) })
      .first()
    try {
      await countTab.waitFor({ state: 'visible', timeout: 10_000 })
    } catch {
      await this.page.keyboard.press('Escape').catch(() => {})
      throw new Error(`VIDEO_COUNT_UNAVAILABLE: no x${count} tab in the video popover`)
    }
    if ((await countTab.getAttribute('aria-selected')) !== 'true') await this.tabClick(countTab)
    await this.page.keyboard.press('Escape')
    await this.assertVideoTurn(crop, seconds, count)
  }

  /**
   * Poll the config trigger until it shows the requested clip length, and throw naming what it
   * actually shows.
   *
   * Non-negotiable for the same reason `assertImageConfig` is: an ignored duration click does
   * not produce an error, it produces a perfectly healthy 8s clip that has already been paid
   * for. A silent no-op on a tab whose name drifted is precisely how `1x` billed for months.
   */
  private async assertVideoTurn(crop: Locator, seconds: number, count: number): Promise<void> {
    const deadline = Date.now() + 5_000
    let label = ''
    while (Date.now() < deadline) {
      label = ((await crop.textContent()) ?? '').trim()
      if (videoDurationAlreadySelected(label, seconds) && videoCountAlreadySelected(label, count)) return
      await this.page.waitForTimeout(150)
    }
    // One code for both, because both fail the same way and for the same reason: a control that
    // was clicked but did not take returns a healthy-looking clip of the wrong length or a
    // single clip you asked two of. Aborting here costs nothing; not aborting costs credits.
    throw new Error(`VIDEO_DURATION_NOT_APPLIED: wanted ${seconds}s x${count}, trigger shows "${label}"`)
  }

  /**
   * Make sure the compose bar is reachable, closing the Agent panel if it is covering it.
   *
   * The Agent panel REPLACES the prompt box rather than sitting beside it, in both of its
   * views — the settings view and the chat/credit-approval view it drops into after a video
   * turn. Leaving either open makes the next generation fail on a textbox that exists but is
   * off-screen ("element is not visible"), and `ensureImageMode` fail waiting for a `crop_`
   * button that is equally hidden. Saving does not close it and the panel survives navigation,
   * so every path that is about to type a prompt has to do this itself. Both failures observed
   * live 2026-08-12.
   *
   * Best-effort by design: this is cleanup, and a generation should not fail because a close
   * button moved. The callers' own visibility waits remain the real guarantee.
   */
  private async ensureComposeVisible(): Promise<void> {
    // Detect the PANEL, not a visible textbox. An earlier version checked for a visible
    // `div[role="textbox"][contenteditable="true"]` and returned early when it found one —
    // but the Agent panel carries its OWN prompt box, so the check passed while the panel was
    // still covering the compose bar, and the caller then timed out looking for a control the
    // panel was hiding. Confirmed live 2026-08-12.
    //
    // Loops because the panel has two stacked views: from settings, "Back" lands on the chat
    // view, which then needs its own "Close". Bounded so a UI change cannot spin here.
    for (let i = 0; i < 3; i++) {
      // "arrow_back Back" is the PANEL's own back button — NOT the top-left "arrow_back Go
      // Back", which leaves the project entirely.
      const back = this.page.locator('button').filter({ hasText: /^arrow_back\s*Back$/i }).first()
      if (await back.count()) {
        await this.forceClick(back).catch(() => {})
        await this.page.waitForTimeout(POLL_MS)
        continue
      }
      const close = this.page.locator('button').filter({ hasText: /^close\s*Close$/i }).first()
      if (await close.count()) {
        await this.forceClick(close).catch(() => {})
        await this.page.waitForTimeout(POLL_MS)
        continue
      }
      return
    }
  }

  /**
   * Make a video. ONE tool, four source modes, selected by which images you supply:
   *
   * | startImage | endImage | what happens |
   * | --- | --- | --- |
   * | ✓ | — | animate a still (the long-proven path, untouched) |
   * | ✓ | ✓ | first frame → last frame, via the compose bar's Frames slots |
   * | — | ✓ | last frame only |
   * | — | — | text to video |
   *
   * They are not two features. Flow presents them as two *source tabs* of one video composer
   * (`crop_freeFrames` / `chrome_extensionIngredients`), which is why this is one method with
   * an inferred mode rather than a second `generateVideoFrames` — see the Wave C ruling in
   * `design/2026-08-12-flow-automation-coverage.md`.
   *
   * ⚠️ The prompt itself should differ by mode even though the tool does not. A start-only
   * prompt describes *what moves*; a start+end prompt should name *only the camera move that
   * connects the two frames*, because the stills already carry the content
   * (`docs/flow/video-prompting.md` §4 — adding scene description there makes drift worse).
   */
  async generateVideo(req: VideoRequest): Promise<VideoResult> {
    const { motion, outPath, startImage, endImage } = req
    const opts = req
    // Validate the clip length BEFORE anything is uploaded or spent. 10s exists only on Omni
    // Flash — on the Veo tiers the tab is absent, so a click-if-present would quietly hand back
    // an 8s clip and bill for it.
    const videoModel = requireVideoModel(opts?.model, 'generateVideo')
    requireVideoAspect(opts?.aspect, 'generateVideo')
    // Default to 8s and ASSERT it, rather than leaving an omitted duration untouched. Duration
    // is project state that persists: the moment one call sets 4s, every later call that omits
    // it would silently inherit 4s. Before this parameter existed nothing ever moved the
    // control, so "omitted" and "8s" were the same thing by accident — defaulting keeps that
    // true on purpose, and keeps every clip made to date reproducible. Same reasoning as
    // ensureVideoSettings asserting model/aspect/count every call.
    const duration = opts?.durationSeconds ?? DEFAULT_VIDEO_DURATION
    // Every "Flow will refuse this" rule lives in video-mode.ts with its tests. Checked here,
    // before a browser is touched: each one otherwise costs an upload, a fill and a credit.
    const problem = videoRequestError({ startImage, endImage, model: videoModel, durationSeconds: duration })
    if (problem) throw new Error(problem)
    if (this.isRebuilt()) return await this.generateVideoRebuilt(req, videoModel, duration)
    if (chooseVideoMode(startImage, endImage) === 'frames') {
      return await this.framesToVideo({ motion, outPath, startImage, endImage, duration, videoModel, opts })
    }
    // Narrowed by chooseVideoMode above: 'animate' is exactly "start frame, no end frame".
    //
    // Animate identifies the still you just uploaded by DIFFING THE TILE GRID, and that degrades
    // in a busy project: at ~30 items it failed with ANIMATE_NOT_FOUND while the identical call
    // worked in a fresh one. Frames mode never touches the tile grid, so it is the way out — but
    // as a FALLBACK, not a replacement. Animate is the path with by far the most live proof
    // behind it and the ruling was to keep its behaviour byte-for-byte, so the happy path is
    // untouched and only the known failure re-routes. The cost of the fallback is a stray
    // uploaded tile left behind by the attempt that failed.
    try {
      return await this.animateToVideo({ motion, outPath, startImage: startImage as string, duration, videoModel, opts })
    } catch (err) {
      if (!/ANIMATE_NOT_FOUND/.test((err as Error).message)) throw err
      // `via` so the fallback is visible in the result rather than silent: a degradation nobody
      // can see is one nobody fixes, and it is also the only way a live test can tell which path
      // actually ran.
      const result = await this.framesToVideo({ motion, outPath, startImage, duration, videoModel, opts })
      return { ...result, via: 'frames-fallback' }
    }
  }

  /**
   * generateVideo on the 2026-09-13 rebuild. One surface does everything now: the Settings
   * popover carries Video/Image, Frames/Ingredients, aspect, model family, resolution, duration and
   * count, so the old Agent-Settings-panel + Animate-menuitem choreography is gone.
   *
   *   1. Reload (frame slots persist for the page's life; a reload is the only certain clear).
   *   2. Upload each local still to the project (top bar → Upload). The frame picker has no
   *      upload button of its own.
   *   3. Configure the popover, then read the trigger back — "Video · 720p · 8s crop_16_9 x1".
   *   4. Fill Start/End through "Select a frame image": click the file, then Add to prompt.
   *   5. Submit, wait for NEW video tiles to finish, download each via "720p Original size".
   *
   * A start frame alone animates it; start+end interpolates; neither is text-to-video (Frames
   * mode with empty slots is not used for that — Ingredients mode is).
   */
  private async generateVideoRebuilt(req: VideoRequest, videoModel: string, duration: number): Promise<VideoResult> {
    const { motion, outPath, startImage, endImage } = req
    const count = req.count ?? 1
    const aspect = requireVideoAspect(req.aspect, 'generateVideo')
    await this.ensureProject()
    await this.reloadProject()
    await this.ensureAgentOff()
    for (const path of [startImage, endImage]) if (path) await this.uploadToProject(path)
    await this.ensureVideoConfigRebuilt({ model: videoModel, aspect, duration, count, frames: Boolean(startImage || endImage) })
    if (startImage) await this.fillFrameSlotRebuilt('Start', basename(startImage))
    if (endImage) await this.fillFrameSlotRebuilt('End', basename(endImage))
    if (req.character) {
      // The reload above already refreshed the picker's Character rows (rebuild doc item 29).
      if (!(await this.ingredientsButton().count())) throw new Error('CHARACTER_CAST_UNAVAILABLE: no ingredient picker in this video mode')
      await this.addCharacterToPromptRebuilt(req.character)
    }
    await this.markTurnStart()
    // Settle, not snapshot: see VIDEO_MIN_RENDER_MS for the run this cost.
    const before = await this.settleVideoTiles()
    await this.setPrompt(motion)
    await this.clickSubmit()
    const tiles = await this.waitForNewVideoTiles(before, count, VIDEO_TIMEOUT_MS)
    const candidates: MediaResult[] = []
    for (const [i, key] of tiles.entries()) {
      const path = candidateOutPath(outPath, i, tiles.length)
      const tile = this.page.locator('flow-video-tile').filter({ has: this.page.locator(`img[src="${key}"]`) }).first()
      const url = await this.downloadFromTile(tile, path)
      candidates.push({ path, mediaId: mediaIdFromContentUrl(url) ?? '' })
    }
    const first = candidates[0]!
    return { ...first, ...(count > 1 ? { candidates } : {}), ...(tiles.length < count ? { partial: true } : {}) }
  }

  /**
   * Submit a video generation and RETURN IMMEDIATELY — no waiting, no download.
   *
   * 🔴 The paired half of `harvestVideoTile`, and the reason both exist: `generateVideo` is
   * submit-wait-download in one call, so 46 clips cost 46 renders END TO END even though Flow
   * renders server-side and queues happily. Splitting the phases lets a caller push the whole
   * list in and collect the results afterwards, which is the difference between an hour and
   * about fifteen minutes on a scene this size.
   *
   * ⚠️ `startImage`'s BASENAME is what Flow's frame picker matches, not its path. Stills stored
   * as `<shot-folder>/00-b.jpg` therefore collide with every other folder's `00-b.jpg`, and the
   * picker silently takes whichever it finds first — measured 2026-09-20 on the gaze run, where
   * 46 stills shared just 10 filenames and a clip came back animated from the wrong photograph
   * with the right prompt. Callers MUST pass uniquely-named files.
   *
   * Reloads first, because frame slots persist for the page's life and a reload is the only
   * certain clear; the reload does not disturb generations already running.
   */
  async submitVideo(req: VideoRequest): Promise<void> {
    const { motion, startImage, endImage } = req
    const videoModel = requireVideoModel(req.model, 'submitVideo')
    const aspect = requireVideoAspect(req.aspect, 'submitVideo')
    const duration = req.durationSeconds ?? DEFAULT_VIDEO_DURATION
    const problem = videoRequestError({ startImage, endImage, model: videoModel, durationSeconds: duration })
    if (problem) throw new Error(problem)
    await this.ensureProject()
    // Staying on the page is the whole point — see clearFrameSlots. Reload only if it cannot.
    if (!(await this.clearFrameSlots())) await this.reloadProject()
    await this.ensureAgentOff()
    for (const path of [startImage, endImage]) if (path) await this.uploadToProject(path)
    await this.ensureVideoConfigRebuilt({
      model: videoModel,
      aspect,
      duration,
      count: req.count ?? 1,
      frames: Boolean(startImage || endImage),
    })
    if (startImage) await this.fillFrameSlotRebuilt('Start', basename(startImage))
    if (endImage) await this.fillFrameSlotRebuilt('End', basename(endImage))
    await this.markTurnStart()
    const tilesBefore = await this.page.locator('flow-video-tile').count()
    await this.setPrompt(motion)
    await this.clickSubmit()
    await this.confirmSubmitted(tilesBefore)
  }

  /**
   * Block until Flow has actually TAKEN the generation, not merely looked like it.
   *
   * 🔴 2026-09-20, and this one cost a whole run. `clickSubmit` returns once the prompt box
   * has cleared, which Flow does OPTIMISTICALLY — the box empties client-side while the POST
   * is still in flight. That is a perfectly good signal for `generateVideo`, which waits for
   * the clip next and so never races it. It is a trap for `submitVideo`, whose whole job is to
   * return early: the caller's next submit begins with `reloadProject()`, and a reload kills an
   * un-acknowledged request. Forty prompts went in that way and about sixteen rendered,
   * scattered at random through the run, with no error card anywhere — because the dropped ones
   * were never sent at all.
   *
   * An in-progress generation mounts its own `flow-video-tile` (thumbnail-less, which is why
   * `videoTileKeys` cannot see it), so a rise in the raw tile count is proof the server has the
   * job. The fallback wait exists because the gallery is virtualised and a tile mounted
   * off-screen may not register — in that case waiting out the window is still far better than
   * reloading over a live request.
   */
  private async confirmSubmitted(tilesBefore: number): Promise<void> {
    const deadline = Date.now() + SUBMIT_CONFIRM_MS
    while (Date.now() < deadline) {
      if ((await this.page.locator('flow-video-tile').count()) > tilesBefore) return
      await this.page.waitForTimeout(500)
    }
  }

  /**
   * Empty the Start/End frame slots WITHOUT reloading, returning false if it could not.
   *
   * 🔴 This exists to kill a reload, and the reload was destroying generations. `submitVideo`
   * used to call `reloadProject()` purely to clear the slots — the only certain clear we had —
   * and a reload moments after submitting appears to abort the render: clips submitted that way
   * came back at 30-50%, while the same prompts on the serial path (which stays on the page and
   * waits) came back at ~100%, including three that had "failed" five times running and were
   * briefly, wrongly, suspected of being policy-blocked. Kai called this one before the code
   * did: Flow shows a placeholder, then the front end fills it in, so walking off the page
   * mid-job loses the job.
   *
   * Returns false rather than throwing when the chip has no reachable remove control, so the
   * caller can fall back to the reload it was doing before — slow and lossy beats stuck.
   */
  private async clearFrameSlots(): Promise<boolean> {
    const triggers = this.page.locator('flow-prompt-box .frame-trigger')
    const n = await triggers.count()
    for (let i = 0; i < n; i++) {
      const t = triggers.nth(i)
      if (await t.locator('button.empty-chip').count()) continue
      await t.hover().catch(() => {})
      const remove = t
        .locator('button[aria-label*="emove" i], button[aria-label*="lear" i], button[aria-label*="lose" i]')
        .or(t.locator('button').filter({ hasText: /^\s*(close|cancel|remove)\s*$/i }))
        .first()
      if (await remove.count()) await remove.click({ timeout: 3_000 }).catch(() => {})
      await this.page.waitForTimeout(400)
      if (!(await t.locator('button.empty-chip').count())) return false
    }
    return true
  }

  /** Thumbnail keys of every finished video tile — the handle `harvestVideoTile` takes. */
  async videoTiles(): Promise<string[]> {
    return [...(await this.videoTileKeys())]
  }

  /**
   * Download one finished clip by its thumbnail key, as returned by `videoTiles()`.
   *
   * Read the keys and download in one pass: they are signed thumbnail URLs and rotate, so a
   * key held across a page reload no longer resolves to its tile.
   */
  async harvestVideoTile(key: string, outPath: string): Promise<string> {
    const tile = this.page.locator('flow-video-tile').filter({ has: this.page.locator(`img[src="${key}"]`) }).first()
    return await this.downloadFromTile(tile, outPath)
  }

  /** Upload a local file into the project through the top bar's Add media → Upload. */
  private async uploadToProject(path: string): Promise<void> {
    const name = basename(path)
    await this.page.getByRole('button', { name: 'Add media menu' }).click()
    const item = this.page.locator('.cdk-overlay-container [role="menuitem"]').filter({ hasText: /^\s*upload\s*Upload\s*$/ }).first()
    await item.waitFor({ state: 'visible', timeout: 10_000 })
    const chooser = this.page.waitForEvent('filechooser', { timeout: 15_000 })
    await item.click()
    await (await chooser).setFiles(path)
    await this.assertUploadAccepted(name)
  }

  /**
   * Fail loudly if Flow rejected the file, instead of letting the next step guess.
   *
   * 🔴 Flow can REFUSE an upload, and it says so only in a toast that clears itself after a few
   * seconds. Measured 2026-09-21: two stills of schoolchildren were refused every single time
   * ("Failed to upload gaze-38-17-f1-b.jpg"), and because nothing watched for it the failure
   * surfaced downstream as FRAME_SOURCE_NOT_FOUND — which reads as a picker bug and sent a whole
   * debugging session after the wrong thing, twice. An upload that was refused is a decision
   * about the PICTURE and no amount of retrying changes it, so it must be named as such.
   *
   * Absence of a toast is the pass: waiting for a success signal Flow does not emit would just
   * add a timeout to every good upload.
   */
  private async assertUploadAccepted(name: string): Promise<void> {
    const deadline = Date.now() + UPLOAD_VERDICT_MS
    const toast = this.page.getByText(`Failed to upload ${name}`, { exact: false })
    while (Date.now() < deadline) {
      if (await toast.count()) throw new Error(`UPLOAD_REFUSED: Flow would not accept ${name}`)
      await this.page.waitForTimeout(500)
    }
  }

  /**
   * Omni 1.2 Flash's Length slider (3–15s). A scripted value change does not reach Angular's
   * mat-slider (measured 2026-11-09: the input read 1, the label still said 6 sec), but the
   * keyboard does: focus, Home (= 3s), then one ArrowRight per extra second.
   */
  private async setLengthSlider(seconds: number, model: string): Promise<void> {
    const slider = this.page.locator('.cdk-overlay-container input[type=range][aria-label="Length"]').first()
    if (!(await slider.count())) throw new Error(`VIDEO_OPTION_UNAVAILABLE: Length slider on ${model}`)
    const want = String(seconds - SLIDER_MIN_SECONDS)
    if ((await slider.inputValue()) === want) return
    await slider.focus()
    await this.page.keyboard.press('Home')
    for (let k = 0; k < seconds - SLIDER_MIN_SECONDS; k++) await this.page.keyboard.press('ArrowRight')
    if ((await slider.inputValue()) !== want) throw new Error(`VIDEO_DURATION_NOT_APPLIED: slider reads ${await slider.inputValue()}, wanted ${want} (${seconds}s)`)
  }

  /** Set every video control in the Settings popover and verify the trigger label. */
  private async ensureVideoConfigRebuilt(c: { model: string; aspect: VideoAspect; duration: number; count: number; frames: boolean }): Promise<void> {
    await this.openSettings()
    const radio = (re: RegExp) => this.settingsRadio(re)
    const checked = async (l: Locator) => (await l.getAttribute('aria-checked')) === 'true'
    const pick = async (re: RegExp, what: string) => {
      const l = radio(re)
      if (!(await l.count())) throw new Error(`VIDEO_OPTION_UNAVAILABLE: ${what} on ${c.model}`)
      if (!(await checked(l))) await l.click()
    }
    await pick(/^videocamVideo$/, 'Video mode')
    await pick(c.frames ? /Frames$/ : /Ingredients$/, c.frames ? 'Frames' : 'Ingredients')
    // Model before length and count: switching family changes which lengths exist (10s is Omni only).
    const fam = this.page.locator('.cdk-overlay-container button[aria-label="Select model family"]')
    if (!videoModelAlreadySelected((await fam.textContent()) ?? '', c.model)) {
      await fam.click()
      const item = this.page
        .locator('.cdk-overlay-container button[role="menuitem"]')
        .filter({ hasText: new RegExp(`^\\s*(volume_up)?\\s*${escapeRegExp(canonicalVideoModel(c.model))}\\s*(Leaving\\s+\\d{1,2}\\s+[A-Za-z]{3,9})?\\s*$`) })
        .first()
      await item.waitFor({ state: 'visible', timeout: 10_000 }).catch(() => { throw new Error(`VIDEO_MODEL_UNAVAILABLE: ${c.model}`) })
      await item.click()
      if (!videoModelAlreadySelected((await fam.textContent()) ?? '', c.model)) {
        throw new Error(`VIDEO_MODEL_NOT_APPLIED: wanted ${c.model}, shows "${((await fam.textContent()) ?? '').trim()}"`)
      }
    }
    await pick(new RegExp(`${escapeRegExp(c.aspect)}$`), `aspect ${c.aspect}`)
    const p720 = radio(/^720p$/)
    if ((await p720.count()) && !(await checked(p720))) await p720.click()
    if (usesLengthSlider(c.model)) await this.setLengthSlider(c.duration, c.model)
    else await pick(new RegExp(`^${c.duration}s$`), `${c.duration}s`)
    await pick(new RegExp(`^x${c.count}$`), `x${c.count}`)
    await this.closeSettings()
    // The label lags the popover (measured: read straight after Escape it still said 8s, and said
    // 4s a moment later), so poll before calling it a failure.
    const read = async () => ((await this.settingsTrigger().textContent()) ?? '').replace(/\s+/g, ' ').trim()
    const good = (l: string) => /^Video\b/.test(l) && l.includes(`· ${c.duration}s`) && l.endsWith(`x${c.count}`) && aspectAlreadySelected(l, c.aspect)
    const deadline = Date.now() + 6_000
    let label = await read()
    while (!good(label) && Date.now() < deadline) {
      await this.page.waitForTimeout(200)
      label = await read()
    }
    const ok = good(label)
    if (!ok) throw new Error(`VIDEO_DURATION_NOT_APPLIED: wanted ${c.duration}s x${c.count} ${c.aspect}, trigger shows "${label}"`)
  }

  /**
   * Put an already-uploaded file into a Start/End slot via "Select a frame image". The newest
   * option with that exact filename wins (the list is Recent-first); an option still reading
   * "Uploading…" is not a match, so this waits the upload out rather than picking a neighbour.
   *
   * 🔴 SEARCH FIRST, always. The picker opens on RECENT, and recent is only about fifteen
   * assets — measured 2026-09-21, when two shots failed `FRAME_SOURCE_NOT_FOUND` over and over
   * on a project holding forty-six stills. Their files were uploaded, valid and present; they
   * had simply been pushed off the end of the recent list by the day's other uploads, so the
   * wait for their option could never come true and burned a full turn timeout each attempt.
   * The list is not scrollable to them either — the overlay's "Search assets" box is the only
   * route, so typing the filename is the normal path and not a fallback for a missing option.
   */
  private async fillFrameSlotRebuilt(slot: 'Start' | 'End', fileName: string): Promise<void> {
    const trigger = this.page.locator('flow-prompt-box .frame-trigger').nth(slot === 'Start' ? 0 : 1)
    await trigger.locator('button.empty-chip').click()
    const overlay = this.page.locator('.cdk-overlay-container')
    // Narrow the list to this one file before looking for it. Filtering is what makes the wait
    // below meaningful: unfiltered, "not visible" means "not recent", not "not there".
    const search = overlay.locator('input[placeholder*="Search" i]').first()
    if (await search.isVisible({ timeout: 5_000 }).catch(() => false)) {
      await search.fill(fileName).catch(() => {})
      // The filter is debounced; without this the first poll reads the unfiltered list.
      await this.page.waitForTimeout(1_200)
    }
    const option = overlay.locator('[role="option"]').filter({ hasText: new RegExp(`^\\s*${escapeRegExp(fileName)}\\s*$`) }).first()
    await option.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS }).catch(async () => {
      // 🔴 Leave and the dialog's backdrop stays up, invisible, swallowing every later click.
      // Measured 2026-09-21: one refused upload failed here and the NEXT THREE submissions died
      // on "Add media menu" timeouts that had nothing wrong with them. Always close the door.
      await this.dismissOverlay()
      throw new Error(`FRAME_SOURCE_NOT_FOUND: ${fileName}`)
    })
    await option.click()
    // Two behaviours, both measured 2026-09-13: sometimes the click only PREVIEWS and "Add to
    // prompt" commits it; sometimes the click commits at once and the dialog (and its button)
    // vanish. So wait on the slot itself, pressing Add only while it is genuinely still there.
    const chip = trigger.locator('flow-image-ingredient-chip img')
    const add = overlay.locator('button').filter({ hasText: /^\s*Add to prompt\s*$/ }).first()
    const deadline = Date.now() + 15_000
    while (!(await chip.isVisible().catch(() => false))) {
      if (Date.now() > deadline) throw new Error(`FRAME_SLOT_NOT_FILLED: ${slot}`)
      if (await add.isVisible().catch(() => false)) await add.click({ timeout: 2_000 }).catch(() => {})
      await this.page.waitForTimeout(300)
    }
  }

  /** Thumbnail srcs of the video tiles on screen — the only per-clip handle the rebuilt grid exposes. */
  /**
   * Wait until the gallery has finished lazy-loading, so a `before` snapshot is COMPLETE.
   *
   * Returns as soon as the key set stops growing for two consecutive polls, and gives up
   * after a short ceiling rather than hanging — a snapshot that is merely probably complete
   * is still far better than one taken mid-render, and `VIDEO_MIN_RENDER_MS` covers the rest.
   */
  private async settleVideoTiles(): Promise<Set<string>> {
    let keys = await this.videoTileKeys()
    let stable = 0
    const deadline = Date.now() + 20_000
    while (Date.now() < deadline && stable < 2) {
      await this.page.waitForTimeout(1_000)
      const next = await this.videoTileKeys()
      stable = next.size === keys.size ? stable + 1 : 0
      keys = next
    }
    return keys
  }

  private async videoTileKeys(): Promise<Set<string>> {
    const keys = await this.page.locator('flow-video-tile img.thumbnail').evaluateAll((els) => els.map((e) => (e as HTMLImageElement).src).filter(Boolean))
    return new Set(keys)
  }

  /**
   * Wait for `expected` new, FINISHED video tiles. A clip in progress has no thumbnail yet, so a
   * new thumbnail src is the done signal. Policy blocks are polled every tick so they abort in
   * seconds, not after eight minutes.
   */
  private async waitForNewVideoTiles(before: Set<string>, expected: number, timeoutMs: number): Promise<string[]> {
    const started = Date.now()
    const deadline = started + timeoutMs
    const floor = started + VIDEO_MIN_RENDER_MS
    let grace = Number.POSITIVE_INFINITY
    let found: string[] = []
    while (Date.now() < Math.min(deadline, grace)) {
      const card = await this.detectFailureCard()
      if (card === 'blocked' && !found.length) throw new Error('POLICY_BLOCKED')
      if (card === 'refused') throw new Error('GENERATION_REFUSED: Flow gave up on this generation and says it was not charged — safe to retry')
      found = [...(await this.videoTileKeys())].filter((k) => !before.has(k))
      // Anything this early is the gallery finishing its own load, not our render.
      if (Date.now() < floor) {
        found = []
        await this.page.waitForTimeout(VIDEO_POLL_MS)
        continue
      }
      if (found.length >= expected) return found.slice(0, expected)
      if (found.length && grace === Number.POSITIVE_INFINITY) grace = Date.now() + VIDEO_SIBLING_GRACE_MS
      await this.page.waitForTimeout(VIDEO_POLL_MS)
    }
    if (!found.length) throw new Error(await this.timeoutError(timeoutMs))
    return found
  }

  /** The Animate-menuitem path: upload a still, find its tile, animate it. See generateVideo. */
  private async animateToVideo(args: {
    motion: string
    outPath: string
    startImage: string
    duration: number
    videoModel: string
    opts?: { model?: string; aspect?: VideoAspect; count?: number; character?: string }
  }): Promise<MediaResult> {
    const { motion, outPath, startImage: imagePath, duration, videoModel, opts } = args
    await this.ensureProject()
    // 0. Assert model/aspect/count BEFORE touching media — these are project-level defaults
    //    that silently reset, so this must run every call, not just the first in a session.
    await this.ensureVideoSettings(opts)
    // 1. Snapshot the "Generated image" tiles BEFORE upload, so the tile the upload creates
    //    can be told apart from whatever else is already sitting in the project (same idea as
    //    the `before` snapshot below, applied one step earlier — see animate-target.ts).
    const beforeTiles = toAnimateTiles(await this.scrapeAnimateTiles())
    // 2. Upload the source frame through the hidden input (see uploadFiles). The reveal is
    //    two steps here: Add Media opens a menu, whose "Upload media" item mounts the input.
    await this.uploadFiles([imagePath], async () => {
      await this.forceClick(this.page.getByRole('button', { name: /add\s*Add Media/i }).first())
      const item = this.page.getByRole('menuitem', { name: /upload\s*Upload media/i })
      await item.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
      await this.forceClick(item)
    })
    // 3. Identify the just-uploaded tile and attach it as the animation source, then CHECK
    // that Flow attached the one we meant — see assertAnimateSource for why this is not
    // paranoia.
    const tileIndex = await this.waitForNewAnimateTile(beforeTiles, TURN_TIMEOUT_MS)
    const targetName = toAnimateTiles(await this.scrapeAnimateTiles())[tileIndex]?.name ?? null
    const beforeChips = await this.scrapeReferenceChips()
    await this.openAnimateMenu(tileIndex)
    await this.assertAnimateSource(targetName, beforeChips)
    // 3b. Clip length, now that Animate has put the bar in Video mode (see ensureVideoDuration).
    await this.ensureVideoDuration(duration, videoModel, opts?.count ?? 1)
    // 4. Motion prompt + submit (capture the pre-submit media set to detect the new clip).
    // This path scrapes media names directly rather than via snapshotMediaNames(), so it must
    // mark the failure-card baseline itself — otherwise an old blocked card in the project
    // would abort this clip before it ever started.
    await this.markTurnStart()
    const before = new Set(await this.scrapeMediaNames())
    await this.submitVideoPrompt(motion, opts?.character)
    // 5. Approve the credit gate if Flow posts one (Veo Quality = 100 credits).
    await this.approveCreditGateIfPresent()
    // 6. Poll for the new video media and harvest.
    return await this.finishVideoTurn(before, outPath, opts?.count ?? 1)
  }

  /**
   * The Frames source mode: first frame, last frame, both, or neither (text to video).
   *
   * Mapped live 2026-08-12 (`smoke-frames.ts` → `smoke-frame-tier.ts`). The compose bar in
   * Frames mode renders `[Start] [swap_horiz Swap first and last frames] [End]`; clicking an
   * empty slot opens Flow's media picker, and the chosen asset becomes that frame.
   */
  private async framesToVideo(args: {
    motion: string
    outPath: string
    startImage?: string
    endImage?: string
    duration: number
    videoModel: string
    opts?: { model?: string; aspect?: VideoAspect; count?: number; character?: string }
  }): Promise<MediaResult> {
    const { motion, outPath, startImage, endImage, duration, videoModel, opts } = args
    await this.ensureProject()
    // Reload FIRST, for two reasons. Frame slots persist for the life of the page but are
    // wiped by navigation, so a fresh load is the one deterministic way to know the bar is
    // empty — otherwise a previous call's Start frame silently becomes this call's. (Clearing
    // via each slot's own `cancel` button needs a hover to even reveal it, which is exactly the
    // kind of state-dependent click this codebase keeps getting bitten by.) And doing it before
    // ensureVideoSettings means a page left wedged by an earlier failure is healed here, rather
    // than costing a 90s timeout inside the settings panel first.
    await this.reloadProject()
    await this.ensureVideoSettings(opts)
    await this.ensureFramesMode()
    await this.ensureVideoDuration(duration, videoModel, opts?.count ?? 1)
    if (startImage) await this.fillFrameSlot('Start', startImage)
    if (endImage) await this.fillFrameSlot('End', endImage)
    await this.assertFrameSlots(Boolean(startImage), Boolean(endImage))
    await this.markTurnStart()
    const before = await this.stableMediaNames()
    await this.submitVideoPrompt(motion, opts?.character)
    await this.approveCreditGateIfPresent()
    return await this.finishVideoTurn(before, outPath, opts?.count ?? 1)
  }

  /**
   * "Like that clip, but slower" — re-run an existing clip's turn with a new motion prompt.
   *
   * The mechanism is Flow's own per-clip **`Reuse prompt`**, mapped live 2026-08-12
   * (`smoke-video-reuse.ts`). It does far more than paste text back: it restores the original
   * prompt, re-attaches the clip's **source frame**, and puts the compose bar back into Frames
   * mode. That is the whole reason this is not just "call generateVideo again" — the caller
   * never has to still HAVE the source still on disk, and never re-uploads it.
   *
   * The other affordance on that menu, `Add to prompt`, attaches the CLIP ITSELF as a compose-bar
   * ingredient (also mapped: it lands as an `img` whose alt is the generic "A piece of media
   * generated or uploaded by you…", which is why `scrapeReferenceChips` cannot see it). That is
   * the video-as-reference route and it is deliberately not what this method uses: Reuse restores
   * a known-good turn, whereas an ingredient asks the model to interpret a video, which no
   * BadCode output has ever needed.
   *
   * Returns the clip plus `originalPrompt`, so a caller that did not record the prompt can still
   * show the user what was changed.
   */
  async refineVideo(req: VideoRefineRequest): Promise<MediaResult & { originalPrompt: string }> {
    this.assertMappedOnRebuild('refineVideo')
    const { mediaId, motion, outPath } = req
    const videoModel = requireVideoModel(req.model, 'refineVideo')
    const problem = refineRequestError({ mediaId, motion, model: videoModel, durationSeconds: req.durationSeconds })
    if (problem) throw new Error(problem)
    await this.ensureProject()
    // Reload FIRST, exactly as framesToVideo does: the compose bar is persistent project state,
    // and a reload is the one deterministic way to know Reuse is restoring into an empty bar
    // rather than on top of a previous turn's frames. Proven live — an `Add to prompt` chip from
    // the previous run was gone after the reload.
    await this.reloadProject()
    await this.openClipMenu(mediaId, /redo\s*Reuse prompt/i)
    // Readback: Reuse is asynchronous and silent when it fails. The prompt box shows its
    // PLACEHOLDER as textContent when empty, so "restored" means isBoxCleared() is false.
    const restored = await this.waitForRestoredPrompt()
    // Only touch duration when the caller asked: the value Reuse restored is the original
    // clip's, which is what "like that clip, but slower" means everywhere except length.
    if (req.durationSeconds !== undefined) {
      await this.ensureVideoDuration(req.durationSeconds, videoModel)
      // The duration popover is opened over a bar that Reuse has already staged, so prove the
      // restored source frame survived it rather than assuming.
      await this.assertFrameSlots(true, false).catch((e: Error) => {
        if (/FRAME_NOT_ATTACHED/.test(e.message)) throw new Error('VIDEO_REFINE_FRAMES_LOST: setting the duration cleared the frame Reuse prompt restored')
        throw e
      })
    }
    await this.markTurnStart()
    const before = await this.stableMediaNames()
    await this.submitPrompt(motion)
    await this.approveCreditGateIfPresent()
    const name = await this.waitForVideoClip(before, VIDEO_TIMEOUT_MS)
    await harvestToFile(this.page.request, name, outPath)
    return { path: outPath, mediaId: name, originalPrompt: restored }
  }

  /** Poll until `Reuse prompt` has actually put something in the box; return it. */
  private async waitForRestoredPrompt(): Promise<string> {
    const deadline = Date.now() + TURN_TIMEOUT_MS
    while (Date.now() < deadline) {
      const text = (await this.promptBox().textContent()) ?? ''
      if (!isBoxCleared(text)) return text.trim()
      await this.page.waitForTimeout(POLL_MS)
    }
    throw new Error('VIDEO_REFINE_NOT_RESTORED: Reuse prompt left the compose bar empty')
  }

  /**
   * Open one CLIP's own action menu and click an item, targeting it by media id.
   *
   * Two things make a clip tile unlike the still tiles `openAnimateMenu` handles:
   * 1. At rest it renders as `img[alt="Video thumbnail"]`; hovering SWAPS that img out for a
   *    `<video>` preview. So the hover target and the card anchor cannot be the same element —
   *    an ancestor xpath rooted on the thumbnail finds nothing, because by then the thumbnail
   *    is gone from the DOM.
   * 2. `<video>` is `hidden` until hover, so it cannot be the hover target either.
   *
   * Targeting is by media id rather than tile index on purpose: index is a property of the
   * current gallery ordering, and refine is exactly the operation a caller runs days later.
   */
  private async openClipMenu(mediaId: string, item: RegExp): Promise<void> {
    const thumb = this.page.locator(`img[alt="Video thumbnail"][src*="${mediaId}"]`).first()
    try {
      await thumb.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
    } catch {
      throw new Error(`CLIP_NOT_FOUND: no clip with mediaId ${mediaId} in this project`)
    }
    await thumb.scrollIntoViewIfNeeded().catch(() => {})
    await this.hoverElement(thumb)
    const video = this.page.locator(`video[src*="${mediaId}"]`).first()
    const card = video.locator('xpath=ancestor::div[.//button[contains(., "more_vert")]][1]')
    const more = card.locator('button:has-text("more_vert")').first()
    try {
      await more.waitFor({ state: 'visible', timeout: 10_000 })
    } catch {
      throw new Error('CLIP_MENU_NOT_FOUND: hovering the clip did not reveal its own more_vert')
    }
    await this.pointerClick(more)
    const target = this.page.getByRole('menuitem', { name: item })
    try {
      await target.waitFor({ state: 'visible', timeout: 5_000 })
    } catch {
      await this.page.keyboard.press('Escape')
      throw new Error(`CLIP_ACTION_NOT_FOUND: this clip's menu has no ${item.source}`)
    }
    await this.forceClick(target)
  }

  /**
   * Media names, read only once the gallery has stopped growing.
   *
   * ⚠️ This exists because of a real, silent failure. `framesToVideo` reloads the project to
   * clear the frame slots, and the media grid hydrates AFTER the load — so a plain
   * `scrapeMediaNames()` right afterwards returns a partial list. Anything missing from that
   * "before" set then looks NEW to `waitForVideoClip`, which returned an existing clip
   * instantly: a text-to-video call came back with a healthy mp4 that was byte-for-byte an
   * older generation (caught 2026-08-12 by md5-ing the file, not by reading the result).
   *
   * Two consecutive equal counts is the settle signal; a project with genuinely no media
   * simply runs out the clock and returns empty, which is correct for it.
   */
  private async stableMediaNames(): Promise<Set<string>> {
    let prev = -1
    let names: string[] = []
    const deadline = Date.now() + TURN_TIMEOUT_MS
    while (Date.now() < deadline) {
      names = await this.scrapeMediaNames()
      if (names.length && names.length === prev) return new Set(names)
      prev = names.length
      await this.page.waitForTimeout(POLL_MS)
    }
    return new Set(names)
  }

  /**
   * Reload the current project URL, which resets the compose bar (including frame slots).
   *
   * Loads TWICE when the first attempt comes up empty: a Flow project load can throw a
   * client-side exception and render a completely black page with no compose bar at all
   * (automation-video.md's SUBMIT_FAILED note, and observed again 2026-08-12 — a wedged page then
   * fails every later call in the run with an unrelated-looking timeout). A second load
   * reliably fixes it, so do it here rather than leaving the wedge for the next caller.
   */
  private async reloadProject(): Promise<void> {
    const m = this.page.url().match(/\/project\/([0-9a-f-]+)/)
    if (!m) throw new Error('NOT_IN_PROJECT')
    const url = `${FLOW_URL}/project/${m[1]}`
    for (let attempt = 0; attempt < 2; attempt++) {
      await this.page.goto(url, { waitUntil: 'domcontentloaded' })
      try {
        await this.promptBox().waitFor({ state: 'visible', timeout: attempt === 0 ? 20_000 : TURN_TIMEOUT_MS })
        return
      } catch {
        if (attempt === 1) throw new Error('SUBMIT_FAILED')
      }
    }
  }

  /** Put the compose bar in Video mode with the Frames source tab selected. */
  private async ensureFramesMode(): Promise<void> {
    await this.ensureComposeVisible()
    const crop = this.page.getByRole('button', { name: /crop_/ }).first()
    // Agent mode has no config popover at all — see ensureVideoDuration.
    if (!(await crop.count())) {
      const agent = this.page.getByRole('button', { name: 'Agent', exact: true })
      if (await agent.count()) await this.forceClick(agent)
    }
    await crop.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
    const videoTab = this.page.locator('button[role="tab"]').filter({ hasText: /videocam\s*Video/i }).first()
    // Every trigger TOGGLES: only open the popover when its contents are not already showing.
    if (!(await videoTab.isVisible().catch(() => false))) await this.pointerClick(crop)
    await videoTab.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
    if ((await videoTab.getAttribute('aria-selected')) !== 'true') await this.tabClick(videoTab)
    const framesTab = this.page.locator('button[role="tab"]').filter({ hasText: /Frames/ }).first()
    await framesTab.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
    // Ingredients is the DEFAULT source, so this tab click is load-bearing, not defensive.
    if ((await framesTab.getAttribute('aria-selected')) !== 'true') await this.tabClick(framesTab)
    await this.page.keyboard.press('Escape')
    await this.page.waitForTimeout(POLL_MS)
  }

  /**
   * Upload a local file into the Start or End frame slot.
   *
   * Three traps, all found by clicking rather than reading:
   * 1. An empty slot renders its label as plain text; a filled one replaces it with a
   *    thumbnail and a `cancel` button. So the label locator only works while it is empty —
   *    which is guaranteed here by `reloadProject`.
   * 2. Uploading does NOT select. The freshly-uploaded row appears instantly but shows a
   *    spinner until the asset resolves, and clicking it while it spins does nothing at all,
   *    silently. Wait for its thumbnail `src`.
   * 3. Selecting is not confirming. A row click confirms only when that row was already the
   *    highlighted one — true for a fresh upload (top of the Recent sort) and false for
   *    anything else, which is why "Add to Prompt" is clicked when it is still there.
   */
  private async fillFrameSlot(label: 'Start' | 'End', filePath: string): Promise<void> {
    const base = filePath.split('/').pop() ?? filePath
    const slot = this.page.getByText(label, { exact: true }).first()
    await slot.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
    await this.forceClick(slot)
    await this.uploadFiles([filePath], async () => {
      const up = this.page.locator('button').filter({ hasText: /^upload\s*Upload media$/i }).first()
      await up.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
      await this.forceClick(up)
    })
    const row = this.page.locator('[role="option"]').filter({ hasText: base }).first()
    await row.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
    const deadline = Date.now() + TURN_TIMEOUT_MS
    while (Date.now() < deadline) {
      const thumb = row.locator('img').first()
      const src = (await thumb.count()) ? await thumb.getAttribute('src') : null
      if (src && /http|\//.test(src)) break
      await this.page.waitForTimeout(POLL_MS)
    }
    await this.pointerClick(row)
    await this.page.waitForTimeout(POLL_MS)
    const add = this.page.locator('button').filter({ hasText: /^Add to Prompt$/ }).first()
    if (await add.isVisible().catch(() => false)) await this.pointerClick(add)
    // Done when the picker has gone.
    await this.page
      .locator('[role="option"]')
      .first()
      .waitFor({ state: 'detached', timeout: TURN_TIMEOUT_MS })
      .catch(() => {})
  }

  /**
   * Refuse to submit unless the frames actually landed.
   *
   * A slot Flow has rejected renders an `error` badge and still looks filled — it would
   * generate, and bill, from whatever it fell back to. Reads the row anchored on the swap
   * button, whose parent is exactly `[Start tile, swap button, End tile]`.
   */
  private async assertFrameSlots(wantStart: boolean, wantEnd: boolean): Promise<void> {
    const slots = (await this.page.evaluate(`(${FlowClient.SCRAPE_FRAME_SLOTS})()`)) as RawFrameSlot[] | null
    if (!slots || slots.length < 3) throw new Error('FRAME_SLOTS_NOT_FOUND')
    const [start, , end] = slots
    const check = (slot: RawFrameSlot, want: boolean, which: string) => {
      if (/error/i.test(slot.text)) throw new Error(`FRAME_REJECTED: Flow flagged the ${which} frame as invalid`)
      if (want && !slot.images) throw new Error(`FRAME_NOT_ATTACHED: the ${which} frame slot is still empty`)
    }
    check(start, wantStart, 'first')
    check(end, wantEnd, 'last')
  }

  /** In-page scraper for the two frame slots (evaluated as `(${...})()`). */
  private static readonly SCRAPE_FRAME_SLOTS = `() => {
    const swap = [...document.querySelectorAll('button')].find(b => /Swap first and last frames/.test(b.textContent || ''))
    if (!swap || !swap.parentElement) return null
    return [...swap.parentElement.children].map(c => ({
      text: (c.textContent || '').trim(),
      images: c.querySelectorAll('img').length,
    }))
  }`

  /** Media names from every current "Generated image" tile — see SCRAPE_ANIMATE_TILES. */
  private async scrapeAnimateTiles(): Promise<RawAnimateTile[]> {
    return (await this.page.evaluate(`(${FlowClient.SCRAPE_ANIMATE_TILES})()`)) as RawAnimateTile[]
  }

  /** In-page scraper for every "Generated image" tile's current src (evaluated as `(${...})()`). */
  private static readonly SCRAPE_ANIMATE_TILES = `() => [...document.querySelectorAll('img[alt="Generated image"]')].map(im => ({
    src: im.currentSrc || im.src || im.getAttribute('src') || '',
  }))`

  /**
   * Poll until the just-uploaded still's tile becomes identifiable, per
   * `chooseAnimateTarget`'s diff-then-sole-tile-fallback rule (animate-target.ts). The upload
   * takes a beat to render as a fresh tile with a resolved media id, so this polls rather than
   * scraping once.
   *
   * Throws ANIMATE_NOT_FOUND (mapped in toToolError) on timeout rather than EVER falling back
   * to "hover every tile and take the first that offers Animate" — that blind scan is exactly
   * the fragility this task replaces (automation-video.md's "open rough edge": it timed out on
   * re-runs once the project filled with test media, and worse, a media-rich project has no
   * guarantee the first Animate-capable tile it finds is the one we just uploaded). A clear,
   * fast failure beats a silent wrong-image animate.
   */
  private async waitForNewAnimateTile(before: AnimateTile[], timeoutMs: number): Promise<number> {
    const deadline = Date.now() + timeoutMs
    while (Date.now() < deadline) {
      const after = toAnimateTiles(await this.scrapeAnimateTiles())
      const idx = chooseAnimateTarget(before, after)
      if (idx !== null) return idx
      await this.page.waitForTimeout(POLL_MS)
    }
    throw new Error('ANIMATE_NOT_FOUND')
  }

  /**
   * Open the "Animate" action on ONE specific "Generated image" tile — `tileIndex` from
   * `waitForNewAnimateTile`, the just-uploaded still, never "whichever tile answers first".
   * The tile's more_vert only mounts on hover, so reveal it via the synthetic-event
   * `hoverElement` (not coordinate-based `.hover()` — see its doc comment), then the standard
   * hardened clicks: `more_vert` is a Radix menu trigger (`pointerClick`), "Animate" is the
   * menu item it opens (`forceClick`).
   */
  private async openAnimateMenu(tileIndex: number): Promise<void> {
    const tile = this.page.locator('img[alt="Generated image"]').nth(tileIndex)
    await tile.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
    await this.hoverElement(tile)
    // Scope the control to the tile's OWN card: the nearest ancestor div that contains a
    // more_vert (mapped live — it is the tile img's grandparent, holding exactly one image and
    // exactly one control).
    //
    // This previously used `:near(img[alt="Generated image"])` with `.first()`, on the
    // assumption that only the hovered tile reveals a control. It does not: `:near()` matches
    // a control near ANY tile, so `.first()` took whichever came first in the DOM. The result
    // was a clip that animated a completely different still than the caller supplied, with a
    // perfectly successful-looking return value — caught 2026-08-12 only by eyeballing a
    // frame of the output.
    const card = tile.locator('xpath=ancestor::div[.//button[contains(., "more_vert")]][1]')
    const more = card.locator('button:has-text("more_vert")').first()
    if (!(await more.count())) throw new Error('ANIMATE_NOT_FOUND')
    await this.pointerClick(more)
    const animate = this.page.getByRole('menuitem', { name: /motion_blur\s*Animate/i })
    try {
      await animate.waitFor({ state: 'visible', timeout: 5_000 })
    } catch {
      await this.page.keyboard.press('Escape')
      throw new Error('ANIMATE_NOT_FOUND')
    }
    await this.forceClick(animate)
  }

  /**
   * Verify the source frame Flow actually attached is the tile we targeted.
   *
   * Animating the wrong still is the one failure in this whole flow that produces a perfectly
   * healthy-looking result: a real clip, a real media id, a real file on disk, of the wrong
   * picture. Nothing downstream can detect it, and a batch would happily produce a comic's
   * worth of wrong footage. So this asserts identity instead of trusting the click, comparing
   * the attached reference chip's media id against the tile's.
   *
   * Fails OPEN when the chip's id cannot be read (no chip yet, an unparseable src): the check
   * is a guard against a known targeting bug, not a gate we want throwing on a UI tweak. It
   * only throws on a POSITIVE mismatch — two ids that both resolved and disagree.
   */
  private async assertAnimateSource(
    expected: string | null,
    beforeChips: string[],
  ): Promise<void> {
    if (!expected) return
    const after = await this.scrapeReferenceChips()
    if (attachedWrongSource(beforeChips, after, expected)) {
      throw new Error('ANIMATE_WRONG_SOURCE')
    }
  }

  /**
   * Media ids of every reference chip currently attached. Flow does NOT clear these between
   * turns — two were live at once during validation, one scrolled off-screen — so callers must
   * diff before/after rather than reading "the chip".
   */
  private async scrapeReferenceChips(): Promise<string[]> {
    return (await this.page.evaluate(`(() => {
      const out = []
      for (const im of document.querySelectorAll('img[alt^="Reference media"]')) {
        const s = im.currentSrc || im.src || im.getAttribute('src') || ''
        try {
          const n = new URL(s, location.href).searchParams.get('name')
          if (n) out.push(n)
        } catch (e) {}
      }
      return out
    })()`)) as string[]
  }

  /** Media UUIDs from <video>/<source>/<img> nodes carrying a non-thumbnail getMediaUrlRedirect src. */
  private static readonly SCRAPE_MEDIA_NAMES = `() => {
    const names = []
    for (const el of document.querySelectorAll('video, source, img')) {
      const s = el.currentSrc || el.src || el.getAttribute('src') || ''
      if (s.includes('getMediaUrlRedirect') && !s.includes('THUMBNAIL')) {
        try { const n = new URL(s, location.href).searchParams.get('name'); if (n) names.push(n) } catch (e) {}
      }
    }
    return names
  }`

  private async scrapeMediaNames(): Promise<string[]> {
    return (await this.page.evaluate(`(${FlowClient.SCRAPE_MEDIA_NAMES})()`)) as string[]
  }

  /**
   * Click the credit-confirmation "Approve" if Flow posts one; no-op if there is no gate.
   *
   * The gate's options are plain `<div>`s — no `<button>`, no `role` — so both
   * `getByRole('button')` and a CSS `button` filter find NOTHING and the gate sits there
   * unanswered until the whole generation times out. Confirmed live 2026-08-12 with a clip
   * stalled on an unclicked gate. Match the text and click its nearest clickable ancestor,
   * falling back to the text node itself.
   *
   * `exact: true` is load-bearing: the gate also offers "Approve, do not ask again", which
   * would silently disable the credit confirmation for the whole project.
   */
  private async approveCreditGateIfPresent(timeoutMs = 20_000): Promise<void> {
    const label = this.page.getByText('Approve', { exact: true }).first()
    try {
      await label.waitFor({ state: 'visible', timeout: timeoutMs })
      const clickable = label.locator('xpath=ancestor-or-self::*[self::button or @role="button"][1]')
      await this.forceClick((await clickable.count()) ? clickable.first() : label)
    } catch {
      // No gate (Confirm=Never / direct generation) — nothing to approve.
    }
  }

  /**
   * Poll for a media name not present pre-submit whose content-type is video/*; retry a
   * transient gate. Routes both known card states through `detectFailureCard()` /
   * `classifyCard()` (failure-card.ts) rather than its own inline `getByText` checks, so there
   * is one source of truth for what each card string means:
   *   - `blocked` aborts immediately (POLICY_BLOCKED) — a video generation this large a spend
   *     (Veo Quality = 100 credits) is exactly where burning the full 8-minute clock on an
   *     unpassable prompt is most expensive.
   *   - `error` ("Oops, something went wrong") re-approves the credit gate to retry, same
   *     behaviour this loop always had.
   *   - `queued` is benign (automation-video.md:41-49) — the misleading `warning Failed`-looking icon
   *     that can render alongside it must never be read as a reason to stop waiting. It now
   *     EXTENDS the deadline: confirmed live 2026-08-12, Flow queued a clip "due to high
   *     demand" and had still not produced it 8 minutes later. Failing at the normal timeout
   *     there reports TIMEOUT for a generation that is healthy, already paid for, and simply
   *     waiting its turn — and the caller has no way to collect it afterwards.
   */
  /**
   * Collect every clip the turn produced and write them to disk.
   *
   * `count > 1` used to be a lie twice over: the tab was never clicked (see ensureVideoDuration)
   * and the harvest returned on the FIRST new clip, so any siblings were generated, billed, and
   * abandoned in the project. Multi-output now works the way images already did — first result
   * at `outPath` when there is one, `-a`/`-b`/… suffixes when there are several, and the full
   * set under `candidates`.
   */
  /**
   * Submit a video turn, optionally with a Flow **Character** cast in it.
   *
   * No video tool took a `character` until 2026-08-12, and the assumption was that the only
   * route was character → still → animate that still. Proven wrong live: the picker's Characters
   * tab is present in video mode, the chip lands inline in the prompt box exactly as it does for
   * images, and the turn generates. It reuses `submitWithCharacter` unchanged — the chip is
   * inline in the contenteditable, so the prompt text must be APPENDED, never filled over it.
   *
   * ⚠️ What is proven is the mechanism, not identity fidelity: the test character was founded on
   * a picture of an empty corridor, so there was no face to keep. For a real cast, image→video
   * from an art-directed still is still the stronger route — the still pins the likeness.
   */
  private async submitVideoPrompt(motion: string, character?: string): Promise<void> {
    if (character) await this.submitWithCharacter(character, motion)
    else await this.submitPrompt(motion)
  }

  private async finishVideoTurn(before: Set<string>, outPath: string, count: number): Promise<VideoResult> {
    const names = await this.waitForVideoClips(before, count, VIDEO_TIMEOUT_MS)
    const candidates: MediaResult[] = []
    for (const [i, name] of names.entries()) {
      const path = candidateOutPath(outPath, i, names.length)
      await harvestToFile(this.page.request, name, path)
      candidates.push({ path, mediaId: name })
    }
    const first = candidates[0]!
    // `partial` rather than an error: clips that DID arrive are paid for, and throwing away two
    // of three because the third never landed is the one outcome nobody wants.
    return {
      ...first,
      ...(count > 1 ? { candidates } : {}),
      ...(names.length < count ? { partial: true } : {}),
    }
  }

  /**
   * Wait for `expected` new clips, or as many as arrive before the clock runs out.
   *
   * The grace window mirrors `waitForNewCanvases`: once the first clip lands, its siblings are
   * seconds behind, so waiting the full video timeout for a second one that is never coming
   * would cost eight minutes on every single-output turn that somehow set count high.
   */
  private async waitForVideoClips(before: Set<string>, expected: number, timeoutMs: number): Promise<string[]> {
    if (expected <= 1) return [await this.waitForVideoClip(before, timeoutMs)]
    const found: string[] = []
    const seen = new Set(before)
    let deadline = Date.now() + timeoutMs
    let graceDeadline = Number.POSITIVE_INFINITY
    while (Date.now() < deadline && Date.now() < graceDeadline) {
      const card = await this.detectFailureCard()
      if (card === 'blocked') throw new Error('POLICY_BLOCKED')
      if (card === 'refused') throw new Error('GENERATION_REFUSED: Flow gave up on this generation and says it was not charged — safe to retry')
      if (card === 'error') await this.approveCreditGateIfPresent(5_000)
      if (card === 'queued') deadline = Math.min(Date.now() + timeoutMs, deadline + timeoutMs)
      for (const n of await this.scrapeMediaNames()) {
        if (seen.has(n)) continue
        const ct = await contentTypeOf(this.page.request, n)
        if (!ct.startsWith('video/')) continue
        seen.add(n)
        found.push(n)
        if (graceDeadline === Number.POSITIVE_INFINITY) graceDeadline = Date.now() + VIDEO_SIBLING_GRACE_MS
      }
      if (found.length >= expected) return found
      await this.page.waitForTimeout(VIDEO_POLL_MS)
    }
    if (!found.length) throw new Error(await this.timeoutError(timeoutMs))
    return found
  }

  private async waitForVideoClip(before: Set<string>, timeoutMs: number): Promise<string> {
    let deadline = Date.now() + timeoutMs
    const hardDeadline = Date.now() + VIDEO_QUEUED_TIMEOUT_MS
    while (Date.now() < deadline) {
      const card = await this.detectFailureCard()
      if (card === 'blocked') throw new Error('POLICY_BLOCKED')
      if (card === 'refused') throw new Error('GENERATION_REFUSED: Flow gave up on this generation and says it was not charged — safe to retry')
      if (card === 'error') await this.approveCreditGateIfPresent(5_000)
      // Keep waiting while Flow says it is queued, up to a hard ceiling so a stuck queue
      // cannot hang forever.
      if (card === 'queued') deadline = Math.min(hardDeadline, Date.now() + timeoutMs)
      for (const n of await this.scrapeMediaNames()) {
        if (before.has(n)) continue
        const ct = await contentTypeOf(this.page.request, n)
        if (ct.startsWith('video/')) return n
      }
      await this.page.waitForTimeout(VIDEO_POLL_MS)
    }
    throw new Error(await this.timeoutError(timeoutMs))
  }

  /**
   * Write down what was actually on screen when a generation ran out of time.
   *
   * Two failure states have never been seen — credit exhaustion, and rate-limiting/recaptcha —
   * so `classifyCard` cannot name them and they surface as a bare `TIMEOUT` that tells nobody
   * anything. The ruling was **do not invent the strings**; this is the other half of that
   * ruling. The next unmapped failure leaves its real wording (and a screenshot) on disk, and
   * whoever finds it can add the pattern to `failure-card.ts` from evidence.
   *
   * Best-effort throughout: a diagnostic that can itself throw would replace a useful timeout
   * message with a confusing one.
   */
  private async timeoutError(timeoutMs: number): Promise<string> {
    const secs = Math.round(timeoutMs / 1000)
    try {
      // Leaf nodes only (so one message is one line), and nothing inside a control — a real
      // failure message is never a button label, and the sidebar alone is 20 of them.
      const texts = (await this.page.evaluate(`(() => [...document.querySelectorAll('body *')]
        .filter(el => el.children.length === 0 && el.getBoundingClientRect().width > 0)
        .filter(el => !el.closest('button, a, nav, [role="button"], [role="tab"], [role="menuitem"]'))
        .map(el => el.textContent || ''))()`)) as string[]
      const lines = dumpLines(texts)
      const stamp = new Date().toISOString().replace(/[:.]/g, '-')
      const base = join(tmpdir(), `flow-timeout-${stamp}`)
      await writeFile(`${base}.txt`, `${this.page.url()}\n\n${lines.join('\n')}\n`, 'utf8')
      await this.page.screenshot({ path: `${base}.png`, fullPage: false }).catch(() => {})
      return `TIMEOUT: nothing finished in ${secs}s — page text and screenshot written to ${base}.txt/.png. If Flow was showing an unmapped failure (out of credits, rate limited, a captcha), add its exact wording to failure-card.ts so it aborts fast next time instead of timing out.`
    } catch {
      return `TIMEOUT: nothing finished in ${secs}s (and the page could not be read for a diagnostic).`
    }
  }

  // ---------------------------------------------------------------------------------------
  // Scene Builder
  //
  // Flow's per-clip editor at /project/<projectId>/edit/<sceneId>. It carries three things the
  // compose bar does not: Extend (a true continuation, generated with the clip's own context
  // rather than a still), Save Frame (harvest the playhead frame straight into the project),
  // and a scene-level prompt box. Mapped live 2026-08-18 — see src/scene.ts for why the
  // 2026-08-12 sweep concluded Extend did not exist.
  // ---------------------------------------------------------------------------------------

  /** The project id from the current URL, so scene navigation never needs it passed in. */
  private currentProjectId(): string {
    const m = /\/project\/([0-9a-f-]{36})/i.exec(this.page.url())
    if (!m) throw new Error('NO_PROJECT_OPEN')
    return m[1]!
  }

  /** Navigate into a scene, unless we are already in it. */
  async openScene(sceneId: string): Promise<{ projectId: string; sceneId: string; url: string }> {
    this.assertMappedOnRebuild('openScene')
    const here = parseSceneUrl(this.page.url())
    if (here?.sceneId === sceneId) return { ...here, url: this.page.url() }
    const projectId = here?.projectId ?? this.currentProjectId()
    const url = sceneUrl(projectId, sceneId)
    await this.page.goto(url, { waitUntil: 'domcontentloaded' })
    // The timeline is the last thing to render; waiting on it means every later click lands.
    await this.page
      .getByRole('button', { name: ADD_CLIP_BUTTON_RE })
      .first()
      .waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS })
    return { projectId, sceneId, url }
  }

  /**
   * Put the compose bar into extend mode and report which tier Flow pinned it to.
   *
   * Arming spends nothing — Create stays disabled until the prompt has text — so this is safe
   * to call to READ the tier. Returns the normalised model name, or null when Flow renders its
   * unsubstituted "{{modelName}}" placeholder.
   */
  private async armExtend(): Promise<string | null> {
    await this.ensureComposeVisible()
    // The timeline menu opens on POINTERDOWN, not click: forceClick's synthetic
    // HTMLElement.click() leaves it shut and the wait below then burns its full timeout
    // (measured 2026-08-18, first live run of this method). pointerClick is the one that
    // works; forceClick stays as a fallback in case the handler ever moves.
    const addClip = this.page.getByRole('button', { name: ADD_CLIP_BUTTON_RE }).first()
    const item = this.page.getByRole('menuitem', { name: EXTEND_MENU_ITEM_RE }).first()
    let opened = false
    for (const click of [this.pointerClick.bind(this), this.forceClick.bind(this)]) {
      await click(addClip).catch(() => {})
      if (await item.isVisible({ timeout: 5_000 }).catch(() => false)) {
        opened = true
        break
      }
    }
    if (!opened) {
      throw new Error('SCENE_ADD_CLIP_MENU_NOT_OPEN: the timeline\'s Add Clip button did not open its menu, so Extend could not be reached. The menu opens on pointerdown; if both click paths now fail, re-map the control against the live scene editor.')
    }
    const label = (await item.textContent()) ?? ''
    await this.pointerClick(item).catch(async () => await this.forceClick(item))
    // The chip is the only positive proof the mode took. Without it a later submit would
    // generate an ordinary clip and bill for it, which looks like success and is not.
    const chip = this.page.getByRole('button', { name: EXTEND_CHIP_RE }).first()
    await chip.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS }).catch(() => {
      throw new Error('SCENE_EXTEND_NOT_ARMED: the Extend menu item was clicked but the compose bar never entered extend mode, so a submit here would have generated an ordinary clip and charged for it. Aborted before spending anything.')
    })
    return extendModelFromLabel((await chip.textContent()) ?? label)
  }

  /** Leave extend mode without generating — used to read the tier, and to clean up on failure. */
  private async disarmExtend(): Promise<void> {
    const chip = this.page.getByRole('button', { name: EXTEND_CHIP_RE }).first()
    if (await chip.count()) await this.forceClick(chip).catch(() => {})
  }

  /** Which tier Flow currently pins Extend to, without generating anything. */
  async sceneExtendModel(sceneId?: string): Promise<{ model: string | null }> {
    this.assertMappedOnRebuild('sceneExtendModel')
    if (sceneId) await this.openScene(sceneId)
    const model = await this.armExtend()
    await this.disarmExtend()
    return { model }
  }

  /**
   * Continue a clip from its own end, with the model's context — Flow's Extend.
   *
   * The tier is NOT ours to choose: Extend runs on whatever Flow pins it to (Veo 3.1 Lite on
   * 2026-08-18), regardless of the compose bar's model. The tier actually used is returned so
   * the caller can see what they bought rather than assume.
   */
  async sceneExtend(req: {
    prompt: string
    sceneId?: string
  }): Promise<SceneExtendResult> {
    this.assertMappedOnRebuild('sceneExtend')
    const problem = sceneExtendError(req)
    if (problem) throw new Error(problem)
    if (req.sceneId) await this.openScene(req.sceneId)
    else if (!parseAnySceneUrl(this.page.url())) {
      throw new Error('NOT_IN_SCENE: flow_scene_extend must run inside a scene editor. Pass sceneId, or open a clip in Flow first — the scene id is the uuid after /edit/ in the URL.')
    }
    const model = await this.armExtend()
    const before = await this.readSceneDuration()
    try {
      await this.submitPrompt(req.prompt)
    } catch (err) {
      await this.disarmExtend()
      throw err
    }
    // An Extend does NOT emit a new clip into the gallery — it APPENDS A SEGMENT to a scene and
    // navigates to /scene/<newId>. Waiting for a new video media item (the compose-bar harvest)
    // therefore waits forever: the first live run timed out at 480s on an Extend that had
    // already succeeded, with a 15s scene sitting on screen. Success is the scene growing.
    const deadline = Date.now() + VIDEO_TIMEOUT_MS
    while (Date.now() < deadline) {
      const card = await this.detectFailureCard()
      if (card === 'blocked') throw new Error('POLICY_BLOCKED')
      if (card === 'refused') throw new Error('GENERATION_REFUSED: Flow gave up on this generation and says it was not charged — safe to retry')
      const now = await this.readSceneDuration()
      if (now !== null && (before === null || now > before + 0.5)) {
        const at = parseAnySceneUrl(this.page.url())
        return {
          sceneId: at?.sceneId ?? req.sceneId ?? '',
          url: this.page.url(),
          durationSeconds: now,
          ...(before !== null ? { previousDurationSeconds: before } : {}),
          addedSeconds: before !== null ? Math.round((now - before) * 100) / 100 : undefined,
          model,
          via: 'scene-extend',
        }
      }
      await this.page.waitForTimeout(VIDEO_POLL_MS)
    }
    throw new Error(await this.timeoutError(VIDEO_TIMEOUT_MS))
  }

  /**
   * The scene's total length, from the player's right-hand "MM:SS:FF" readout.
   *
   * There are two timecodes side by side — playhead then total — so this reads the LAST one.
   */
  private async readSceneDuration(): Promise<number | null> {
    const codes = await this.page
      .locator('div,span')
      .filter({ hasText: /^\d{2}:\d{2}:\d{2}$/ })
      .allTextContents()
      .catch(() => [] as string[])
    const parsed = codes.map((c) => fromTimecode(c.trim())).filter((n): n is number => n !== null)
    return parsed.length ? Math.max(...parsed) : null
  }

  /**
   * Save the frame under the playhead into the project as an image asset.
   *
   * This is the frame-chaining workflow Flow already has: the saved frame becomes a normal
   * gallery item, usable as the startImage of the next generation without a download round
   * trip. position "end" parks the playhead at the clip's last frame first, which is the only
   * position chaining ever actually wants.
   */
  async sceneSaveFrame(opts?: {
    sceneId?: string
    position?: FramePosition
  }): Promise<{ mediaId?: string; position: FramePosition; playhead?: string }> {
    this.assertMappedOnRebuild('sceneSaveFrame')
    const here = parseSceneUrl(this.page.url())
    const sceneId = opts?.sceneId ?? here?.sceneId
    if (!sceneId) throw new Error('NOT_IN_SCENE: flow_scene_save_frame must run inside a scene editor. Pass sceneId, or open a clip in Flow first.')
    const scene = await this.openScene(sceneId)
    const position = opts?.position ?? 'current'
    // Detect the new asset through the ASSET PICKER, not scrapeMediaNames().
    //
    // scrapeMediaNames() reads media rendered in the page, and the scene editor does not render
    // the project gallery — so a frame that saved perfectly reported no mediaId (measured on the
    // first live run, 2026-08-18: the asset was there in flow_list_media all along). The picker
    // is the only surface that sees it. Two picker opens is slow, but this is not a hot path and
    // a silently-missing id is worse: the whole point of the tool is handing the caller an id to
    // chain from.
    const savedIds = async (): Promise<Set<string>> =>
      new Set(
        (await this.listMedia({ query: SAVED_FRAME_QUERY }))
          .map((m) => m.mediaId)
          .filter((id): id is string => Boolean(id)),
      )
    const before = await savedIds()
    // listMedia asserts image mode on the compose bar, which can leave the scene — go back.
    await this.openScene(scene.sceneId)
    if (position === 'end') await this.parkPlayheadAtEnd()
    const save = this.page.getByRole('button', { name: SAVE_FRAME_RE }).first()
    await save.waitFor({ state: 'visible', timeout: TURN_TIMEOUT_MS }).catch(() => {
      throw new Error('SAVE_FRAME_NOT_FOUND: the player overlay had no Save Frame control. It only renders once a clip is loaded and the player has painted a frame.')
    })
    const playhead = await this.readPlayhead()
    await this.pointerClick(save).catch(async () => await this.forceClick(save))
    const deadline = Date.now() + TURN_TIMEOUT_MS
    while (Date.now() < deadline) {
      await this.page.waitForTimeout(POLL_MS)
      for (const id of await savedIds()) {
        if (!before.has(id)) return { mediaId: id, position, ...(playhead ? { playhead } : {}) }
      }
    }
    // Not an error: Save Frame gives no confirmation of its own, and the asset may simply not
    // have surfaced yet. The caller can find it with flow_list_media.
    return { position, ...(playhead ? { playhead } : {}) }
  }

  /** Park the playhead on the clip's last frame — the only position chaining ever wants. */
  private async parkPlayheadAtEnd(): Promise<void> {
    const next = this.page.getByRole('button', { name: SKIP_NEXT_RE }).first()
    if (await next.count()) await this.pointerClick(next).catch(() => {})
    await this.page.waitForTimeout(POLL_MS)
  }

  /** The player's "MM:SS:FF" readout, when it can be found. */
  private async readPlayhead(): Promise<string | undefined> {
    const tc = await this.page
      .locator('div,span')
      .filter({ hasText: /^\d{2}:\d{2}:\d{2}$/ })
      .first()
      .textContent()
      .catch(() => null)
    return tc?.trim() ?? undefined
  }

  /** Whether the cached CDP attachment (and its page) is still usable. */
  isAlive(): boolean {
    return this.browser.isConnected() && !this.page.isClosed()
  }

  /** Detach from the browser. On a connectOverCDP browser this never closes Chrome or the tab. */
  async close(): Promise<void> {
    await detach(this.browser)
  }
}

/**
 * Attach to the signed-in Chrome, under DOWNLOAD_LOCK (lock.ts): every Playwright attachment re-points
 * Chrome's single download folder at its own temp folder, so attaching while another tab's download is
 * in flight sends that file somewhere its owner will never look.
 */
async function attach(endpoint: string): Promise<Browser> {
  return withLock(DOWNLOAD_LOCK, () => chromium.connectOverCDP(endpoint), { who: 'attach' })
}

async function detach(browser: Browser): Promise<void> {
  await withLock(DOWNLOAD_LOCK, () => browser.close(), { who: 'detach' }).catch(() => {})
}
