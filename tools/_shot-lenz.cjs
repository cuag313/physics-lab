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
    const els = [...document.querySelectorAll('div, span')].filter((x) => (x.innerText || '').trim() === '楞次定律探究')
    if (els.length) els[els.length - 1].click()
  })
  await sleep(2000)

  // Tab1 板书截图（初始 step0）
  await p.screenshot({ path: 'shot-lenz-board0.png' })

  // 点 Start 自动分步，走完截最后一步
  await p.evaluate(() => {
    const c = document.querySelector('canvas'); const a = c._dbg.areas.find((x) => x.n === 'boardStart')
    const r = c.getBoundingClientRect(); return { x: r.x + a.x + a.w / 2, y: r.y + a.y + a.h / 2 }
  }).then(async (pt) => { await p.mouse.click(pt.x, pt.y); await sleep(7200) })
  await p.screenshot({ path: 'shot-lenz-board3.png' })

  // 切到 Tab2 设备操作
  await p.evaluate(() => {
    const els = [...document.querySelectorAll('.scene-tab')].find((x) => (x.innerText || '').includes('设备操作'))
    if (els) els.click()
  })
  await sleep(1200)
  await p.screenshot({ path: 'shot-lenz-device-approach.png' })

  // 切 S 极 + 远离
  await p.evaluate(() => {
    const c = document.querySelector('canvas')
    const click = (n) => { const a = c._dbg.areas.find((x) => x.n === n); const r = c.getBoundingClientRect(); return { x: r.x + a.x + a.w / 2, y: r.y + a.y + a.h / 2 } }
    return click('diyPol:S')
  }).then(async (pt) => { await p.mouse.click(pt.x, pt.y); await sleep(300) })
  await p.evaluate(() => {
    const c = document.querySelector('canvas')
    const a = c._dbg.areas.find((x) => x.n === 'diyMotion:leave'); const r = c.getBoundingClientRect()
    return { x: r.x + a.x + a.w / 2, y: r.y + a.y + a.h / 2 }
  }).then(async (pt) => { await p.mouse.click(pt.x, pt.y); await sleep(300) })
  await p.screenshot({ path: 'shot-lenz-device-leave.png' })

  // 断开回路
  await p.evaluate(() => {
    const c = document.querySelector('canvas')
    const a = c._dbg.areas.find((x) => x.n === 'diyClosed:false'); const r = c.getBoundingClientRect()
    return { x: r.x + a.x + a.w / 2, y: r.y + a.y + a.h / 2 }
  }).then(async (pt) => { await p.mouse.click(pt.x, pt.y); await sleep(300) })
  await p.screenshot({ path: 'shot-lenz-device-open.png' })

  const dbg = await p.evaluate(() => document.querySelector('canvas')._dbg)
  console.log('DBG', JSON.stringify(dbg, null, 2))
  b.close()
})()
