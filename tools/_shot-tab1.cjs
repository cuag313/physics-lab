// Tab1 板书三种演示核对：点 ①/②/③ 卡片 → 主图切换动画并截图
const puppeteer = require('puppeteer-core')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const EXE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const URL = process.env.LF_URL || 'http://localhost:5173/physics-lab/'
const W = Number(process.env.LF_W || 1680)
const H = Number(process.env.LF_H || 1000)
;(async () => {
  const b = await puppeteer.launch({ executablePath: EXE, headless: 'new', args: ['--no-sandbox'] })
  const p = await b.newPage()
  await p.setViewport({ width: W, height: H, deviceScaleFactor: 1 })
  p.on('pageerror', (e) => console.log('[pageerror]', e.message))
  await p.goto(URL, { waitUntil: 'networkidle2' })
  await sleep(900)
  await p.evaluate(() => { const e = [...document.querySelectorAll('.category-tab')].find((x) => (x.innerText || '').includes('电学')); if (e) e.click() })
  await sleep(1100)
  await p.evaluate(() => {
    const els = [...document.querySelectorAll('div, span')].filter((x) => (x.innerText || '').trim() === '洛伦兹力与带电粒子偏转')
    if (els.length) els[els.length - 1].click()
  })
  await sleep(2400)

  const click = async (n) => {
    const a = await p.evaluate((name) => {
      const c = document.querySelector('canvas'); const r = c.getBoundingClientRect()
      const it = (c._dbg.areas || []).find((x) => x.n === name)
      return it ? { x: r.x + it.x, y: r.y + it.y, w: it.w, h: it.h } : null
    }, n)
    if (!a) return console.log('no area', n)
    await p.mouse.click(a.x + a.w / 2, a.y + a.h / 2)
    await sleep(700)
  }

  console.log('areas:', JSON.stringify(await p.evaluate(() => document.querySelector('canvas')._dbg.areas)))
  await p.screenshot({ path: 'shot-t1-circle.png' })
  await click('case1'); await sleep(900); await p.screenshot({ path: 'shot-t1-line.png' })
  await click('case2'); await sleep(900); await p.screenshot({ path: 'shot-t1-helix.png' })
  console.log('mode:', JSON.stringify(await p.evaluate(() => document.querySelector('canvas')._dbg.mode)))
  await b.close()
})()
