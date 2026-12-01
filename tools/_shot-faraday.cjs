const puppeteer = require('puppeteer-core')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const EXE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
;(async () => {
  const b = await puppeteer.launch({ executablePath: EXE, headless: 'new', args: ['--no-sandbox'] })
  const p = await b.newPage()
  await p.setViewport({ width: 1680, height: 1000, deviceScaleFactor: 1 })
  p.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text().slice(0, 300)) })
  p.on('pageerror', (e) => console.log('[pageerror]', e.message))
  await p.goto('http://localhost:5173/', { waitUntil: 'networkidle2' })
  await sleep(900)
  await p.evaluate(() => { const e = [...document.querySelectorAll('.category-tab')].find((x) => (x.innerText || '').includes('电学')); if (e) e.click() })
  await sleep(1200)
  await p.evaluate(() => {
    const els = [...document.querySelectorAll('div, span')].filter((x) => (x.innerText || '').trim() === '法拉第电磁感应定律')
    if (els.length) els[els.length - 1].click()
  })
  await sleep(2000)

  await p.screenshot({ path: 'shot-faraday-board0.png' })
  // Start 分步
  await p.evaluate(() => {
    const c = document.querySelector('canvas'); const a = c._dbg.areas.find((x) => x.n === 'boardStart')
    const r = c.getBoundingClientRect(); return { x: r.x + a.x + a.w / 2, y: r.y + a.y + a.h / 2 }
  }).then(async (pt) => { await p.mouse.click(pt.x, pt.y); await sleep(7200) }).catch(() => {})
  await p.screenshot({ path: 'shot-faraday-board3.png' })

  // Tab2
  await p.evaluate(() => {
    const els = [...document.querySelectorAll('.scene-tab')].find((x) => (x.innerText || '').includes('设备操作'))
    if (els) els.click()
  })
  await sleep(1200)
  await p.screenshot({ path: 'shot-faraday-device.png' })

  // 记录一条，切速度对照
  const clickArea = async (n) => {
    await p.evaluate((name) => {
      const c = document.querySelector('canvas'); const a = c._dbg.areas.find((x) => x.n === name)
      const r = c.getBoundingClientRect(); return { x: r.x + a.x + a.w / 2, y: r.y + a.y + a.h / 2 }
    }, n).then(async (pt) => { if (pt) await p.mouse.click(pt.x, pt.y); await sleep(300) }).catch(() => {})
  }
  await clickArea('diyRecord')
  await clickArea('diyCompare:rate')
  await p.screenshot({ path: 'shot-faraday-device-rate.png' })

  const dbg = await p.evaluate(() => document.querySelector('canvas')._dbg)
  console.log('DBG', JSON.stringify(dbg, null, 2))
  b.close()
})()
