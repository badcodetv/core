/**
 * Upscale only the clips a cut uses (2026-12-02, Kai on Karen r21: "scale from 720 where we can").
 * upscale.mts downloads every tile of a project at 1080p (~45 s each); a story's clips are spread over its own project
 * and the pool's worker projects, hundreds of tiles. This finds the wanted ones first by their thumbnails, then
 * downloads only those.
 *
 *   thumbs:  npx tsx scripts/scene/upscale-match.mts thumbs <outDir> <projectId> [<projectId> ...]
 *            saves every video tile's thumbnail as <outDir>/<first 8 of project>-<NNN>.jpg plus index.json (src keys)
 *   get:     npx tsx scripts/scene/upscale-match.mts get <plan.json>
 *            plan = [{ project, i, out }]: opens the project's i-th video tile (grid order, as `thumbs` saw it; the thumbnail
 *            links are signed and change on every load, so position is the key), checks its thumbnail still matches, and, downloads "1080p Upscaled" to out
 *
 * FLOW_CDP_PORT (default 9222). Never run beside another Flow runner.
 */
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { FlowClient } from '../../packages/flow-mcp/src/flow-client'
import { DOWNLOAD_LOCK, withLock } from '../../packages/flow-mcp/src/lock'

const [MODE, ...ARGS] = process.argv.slice(2)
const ENDPOINT = `http://localhost:${process.env.FLOW_CDP_PORT ?? 9222}`

async function open(project: string, need = Infinity) {
  const c: any = await FlowClient.openTab(ENDPOINT, `https://flow.google.com/project/${project}`, 'upscale-match')
  const page = c.page
  await page.waitForTimeout(6000)
  // the grid is virtual (tiles unmount off-screen), so collect thumbnails while scrolling, in order of first sight
  const seen: string[] = []
  await page.mouse.move(700, 500)   // the grid scrolls inside div.cdk-virtual-scrollable, not the document
  let still = 0
  const t0 = Date.now()
  for (let k = 0; k < 2000 && still < 6 && seen.length <= need; k++) {
    const now: string[] = await page.locator('flow-video-tile img.thumbnail').evaluateAll((els: any[]) => els.map((e) => e.currentSrc || e.src).filter(Boolean))
    const before = seen.length
    for (const u of now) if (!seen.includes(u)) seen.push(u)
    const atEnd = await page.evaluate(() => { const el = (document.querySelector('.cdk-virtual-scrollable') ?? document.scrollingElement)!; return el.scrollTop + el.clientHeight >= el.scrollHeight - 4 })
    still = seen.length === before && atEnd ? still + 1 : 0
    await page.mouse.wheel(0, 700); await page.waitForTimeout(350)
  }
  console.log(JSON.stringify({ project, seen: seen.length, seconds: Math.round((Date.now() - t0) / 1000) }))
  await page.evaluate(() => (document.querySelector('.cdk-virtual-scrollable') ?? document.scrollingElement)!.scrollTo(0, 0)); await page.waitForTimeout(800)
  return { c, page, seen }
}

if (MODE === 'thumbs') {
  const [OUT, ...PROJECTS] = ARGS
  mkdirSync(OUT, { recursive: true })
  const idxPath = join(OUT, 'index.json')
  const index: any[] = existsSync(idxPath) ? JSON.parse(readFileSync(idxPath, 'utf8')) : []
  for (const project of PROJECTS) {
    const { c, page, seen } = await open(project)
    const srcs = seen
    console.log(JSON.stringify({ project, tiles: srcs.length }))
    for (let i = 0; i < srcs.length; i++) {
      const file = join(OUT, `${project.slice(0, 8)}-${String(i).padStart(3, '0')}.jpg`)
      if (!(existsSync(file) && statSync(file).size > 0)) {
        const b64: string = await page.evaluate(async (u: string) => {
          const r = await fetch(u, { credentials: 'include' }); const b = new Uint8Array(await r.arrayBuffer())
          let s = ''; for (let k = 0; k < b.length; k += 0x8000) s += String.fromCharCode(...b.subarray(k, k + 0x8000)); return btoa(s)
        }, srcs[i])
        writeFileSync(file, Buffer.from(b64, 'base64'))
      }
      index.push({ project, i, src: srcs[i], file })
    }
    writeFileSync(idxPath, JSON.stringify(index, null, 1))
    await page.close().catch(() => {})
    void c
  }
  process.exit(0)
}

if (MODE === 'get') {
  const plan: { project: string; i: number; thumb?: string; out: string }[] = JSON.parse(readFileSync(ARGS[0], 'utf8'))
  const byProject = new Map<string, typeof plan>()
  for (const p of plan) byProject.set(p.project, [...(byProject.get(p.project) ?? []), p])
  for (const [project, items] of byProject) {
    const { c, page, seen } = await open(project, Math.max(...items.map((x) => x.i)))
    for (const it of items) {
      const src = seen[it.i]
      if (!src) { console.log(JSON.stringify({ out: it.out, error: `no tile ${it.i} (grid has ${seen.length})` })); continue }
      if (existsSync(it.out) && statSync(it.out).size > 0) { console.log(JSON.stringify({ skip: it.out })); continue }
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          const tile = page.locator('flow-video-tile').filter({ has: page.locator(`img[src="${src}"]`) }).first()
          await page.evaluate(() => (document.querySelector('.cdk-virtual-scrollable') ?? document.scrollingElement)!.scrollTo(0, 0)); await page.mouse.move(700, 500)
          for (let k = 0; k < 2000 && (await tile.count()) === 0; k++) { await page.mouse.wheel(0, 700); await page.waitForTimeout(300) }
          await tile.scrollIntoViewIfNeeded({ timeout: 15_000 })
          // the download goes through CDP into a temp folder (as probe-upscale.mts does); Playwright's own download
          // event lands in a Chrome-side folder this process can't copy from (2026-12-02: ENOENT)
          await withLock(DOWNLOAD_LOCK, async () => {
            const ps = await page.context().newCDPSession(page)
            const { targetInfo } = await ps.send('Target.getTargetInfo')
            await ps.detach().catch(() => {})
            const cdp = await c.browser.newBrowserCDPSession()
            const dir = mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), 'flowdl-'))
            try {
              const beh = { behavior: 'allowAndName', downloadPath: dir, eventsEnabled: true }
              try { await cdp.send('Browser.setDownloadBehavior', { ...beh, browserContextId: targetInfo.browserContextId } as any) }
              catch { await cdp.send('Browser.setDownloadBehavior', beh as any) }
              const done = new Promise<string>((ok, bad) => {
                const tm = setTimeout(() => bad(new Error('DOWNLOAD_TIMEOUT')), 300_000)
                cdp.on('Browser.downloadProgress', (e: any) => {
                  if (e.state === 'completed') { clearTimeout(tm); ok(e.guid) }
                  else if (e.state === 'canceled') { clearTimeout(tm); bad(new Error('DOWNLOAD_CANCELED')) }
                })
              })
              done.catch(() => {})
              await tile.evaluate((e: any) => { const b = [...e.querySelectorAll('button')].find((b: any) => b.getAttribute('aria-label') === 'More options') as any; b?.click() })
              const item = page.locator('.cdk-overlay-container [role="menuitem"]').filter({ hasText: /^\s*download\s*Download\s*$/ }).first()
              await item.waitFor({ state: 'visible', timeout: 15_000 }); await item.click()
              const up = page.locator('.cdk-overlay-container [role="menuitem"]').filter({ hasText: /1080p/i }).first()
              await up.waitFor({ state: 'visible', timeout: 15_000 }); await up.click()
              copyFileSync(join(dir, await done), it.out)
              await page.keyboard.press('Escape').catch(() => {})
            } finally {
              await cdp.detach().catch(() => {})
              rmSync(dir, { recursive: true, force: true })
            }
          })
          console.log(JSON.stringify({ saved: it.out, attempt }))
          break
        } catch (err) {
          console.log(JSON.stringify({ out: it.out, attempt, error: (err as Error).message.split('\n')[0].slice(0, 160) }))
          await page.keyboard.press('Escape').catch(() => {}); await page.keyboard.press('Escape').catch(() => {})
          await page.waitForTimeout(3000)
        }
      }
    }
    await page.close().catch(() => {})
  }
  process.exit(0)
}
console.error('usage: upscale-match.mts thumbs <outDir> <project...> | get <plan.json>')
process.exit(2)
