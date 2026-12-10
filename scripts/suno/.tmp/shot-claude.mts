import { chromium } from 'playwright'
const b = await chromium.connectOverCDP('http://localhost:9222')
const p = b.contexts().flatMap(c => c.pages()).find(p => p.url().includes('suno.com'))!
await p.screenshot({ path: '/tmp/claude-1000/s/254695936292/suno.png' })
console.log(await p.evaluate(() => [...document.querySelectorAll('textarea')].filter(t=>(t as HTMLElement).offsetParent).map(t => [t.getAttribute('placeholder')?.slice(0,40), t.value.length])))
await b.close()
