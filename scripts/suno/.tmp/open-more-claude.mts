import { chromium } from 'playwright'
const b = await chromium.connectOverCDP('http://localhost:9222')
const p = b.contexts().flatMap(c => c.pages()).find(p => p.url().includes('suno.com'))!
const rej = p.getByRole('button', { name: 'Reject All' }); if (await rej.count()) await rej.first().click()
const m = p.getByText('More Options', { exact: true }).locator('visible=true').first()
const box = await m.boundingBox(); if (box) await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
await p.waitForTimeout(1200)
console.log(await p.evaluate(() => [...document.querySelectorAll('textarea,input')].filter(t=>(t as HTMLElement).offsetParent).map(t => [t.tagName, t.getAttribute('placeholder')?.slice(0,30), (t as HTMLInputElement).value.length])))
await b.close()
