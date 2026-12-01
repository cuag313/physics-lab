const puppeteer = require('puppeteer-core')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
;(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', headless: 'new' })
  const p = await b.newPage()
  p.on('pageerror', (e) => console.log('ERR', e.stack))
  await p.setViewport({ width: 1680, height: 1000, deviceScaleFactor: 1 })
  await p.goto('http://localhost:5173/physics-lab/', { waitUntil: 'networkidle2' })
  await sleep(700)
  await p.evaluate(() => { const e = [...document.querySelectorAll('.category-tab')].find((x) => x.innerText.includes('电学')); if (e) e.click() })
  await sleep(400)
  await p.evaluate(() => { const d = [...document.querySelectorAll('div')].filter((x) => x.innerText.trim() === '练习使用多用电表'); if (d.length) d[d.length - 1].click() })
  await sleep(1800)
  await p.evaluate(() => {
    const t = [...document.querySelectorAll('button,div,span,a')].filter((x) => /自己动手/.test(x.innerText || '') && (x.innerText || '').length < 14)
    if (t.length) t[0].click()
  })
  await sleep(1200)
  const drag = async (x0, y0, x1, y1) => {
    await p.mouse.move(x0, y0)
    await p.mouse.down()
    await sleep(150)
    for (let i = 1; i <= 6; i += 1) await p.mouse.move(x0 + (x1 - x0) * i / 6, y0 + (y1 - y0) * i / 6)
    await sleep(120)
    await p.mouse.up()
    await sleep(400)
  }
  // 红笔 -> 灯泡左柱，黑笔 -> 灯泡右柱
  await drag(140, 889, 789, 650)
  await drag(198, 889, 833, 650)
  await p.select('select', 'dcv10')
  await sleep(600)
  await p.screenshot({ path: 'shot-mm-drag1.png' })
  // 合闸刀
  await p.mouse.click(764, 857)
  await sleep(900)
  await p.screenshot({ path: 'shot-mm-drag2.png' })
  console.log('DBG', await p.$eval('canvas', (c) => JSON.stringify(c._dbg)))
  console.log('done')
  await b.close()
})()


