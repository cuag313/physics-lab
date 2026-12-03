// ① 圆周动画分帧核对：点 case0 后按相位拍 4 张，看“起笔→半圈→整圈→停顿”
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

  const a = await p.evaluate(() => {
    const c = document.querySelector('canvas'); const r = c.getBoundingClientRect()
    const it = (c._dbg.areas || []).find((x) => x.n === 'case0')
    return it ? { x: r.x + it.x, y: r.y + it.y, w: it.w, h: it.h } : null
  })
  if (!a) { console.log('no case0'); await b.close(); return }
  const box = { x: a.x, y: a.y, width: 520, height: 520 } // 截个小窗口看轨迹
  await p.mouse.click(a.x + a.w / 2, a.y + a.h / 2)

  const t0 = Date.now()
  const marks = [220, 1000, 1800, 2250]
  for (let i = 0; i < marks.length; i += 1) {
    const wait = marks[i] - (Date.now() - t0)
    if (wait > 0) await sleep(wait)
    const ph = await p.evaluate(() => document.querySelector('canvas')._dbg.phase)
    await p.screenshot({ path: `shot-t1-c${i + 1}.png`, clip: { x: 0, y: 140, width: 960, height: 620 } })
    console.log(`frame${i + 1} t=${marks[i]}ms phase=${Number(ph).toFixed(3)}`)
  }
  await b.close()
})()
