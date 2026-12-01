const puppeteer = require('puppeteer-core')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const EXE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
;(async () => {
  const b = await puppeteer.launch({ executablePath: EXE, headless: 'new', args: ['--no-sandbox'] })
  const p = await b.newPage()
  await p.setViewport({ width: 1680, height: 1000, deviceScaleFactor: 1 })
  p.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text().slice(0, 200)) })
  p.on('pageerror', (e) => console.log('[pageerror]', e.message.slice(0, 200)))
  p.on('response', (r) => { if (r.status() === 404) console.log('[404]', r.url()) })
  await p.goto('http://localhost:5173/physics-lab/', { waitUntil: 'networkidle2' })
  await sleep(1200)
  await p.evaluate(() => { const e = [...document.querySelectorAll('.category-tab')].find((x) => (x.innerText || '').includes('电学')); if (e) e.click() })
  await sleep(1000)
  await p.evaluate(() => {
    const els = [...document.querySelectorAll('div, span')].filter((x) => (x.innerText || '').trim() === '法拉第电磁感应定律')
    if (els.length) els[els.length - 1].click()
  })
  await sleep(1500)
  const btns = await p.$$eval('button', (bs) => bs.map((b) => (b.innerText || '').trim()).filter(Boolean))
  console.log('TAGS', JSON.stringify(btns))
  // 依次点第 2、第 3 个情景标签（跳过“重置”）
  const tagTexts = ['1·磁场强弱变化', '2·线圈面积变化', '3·导体切割磁感线']
  for (const t of tagTexts) {
    await p.evaluate((txt) => {
      const b = [...document.querySelectorAll('button')].find((x) => (x.innerText || '').trim() === txt)
      if (b) b.click()
    }, t)
    await sleep(500)
    console.log('CLICK', t, (await p.evaluate(() => window.__faradayScene && window.__faradayScene.getState())))
  }
  await p.screenshot({ path: 'shot-phet-dom-probe.png' })
  b.close()
})()
