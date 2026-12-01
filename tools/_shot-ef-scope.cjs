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
    const els = [...document.querySelectorAll('div, span')].filter((x) => (x.innerText || '').trim() === '带电粒子在电场中的偏转')
    if (els.length) els[els.length - 1].click()
  })
  await sleep(1800)
  await p.evaluate(() => { const t = [...document.querySelectorAll('.scene-tab')].find((x) => (x.innerText || '').includes('示波器')); if (t) t.click() })
  await sleep(800)

  const center = async (name) => p.evaluate((n) => {
    const c = document.querySelector('canvas')
    const a = (c._dbg.areas || []).find((x) => x.n === n)
    if (!a) return null
    const r = c.getBoundingClientRect()
    return { x: r.x + a.x + a.w / 2, y: r.y + a.y + a.h / 2 }
  }, name)
  const clickArea = async (name) => {
    const pt = await center(name)
    if (!pt) { console.log('[miss]', name); return false }
    await p.mouse.click(pt.x, pt.y)
    return true
  }
  const dragKnob = async (name, dy) => {
    const pt = await center(name)
    if (!pt) { console.log('[miss]', name); return false }
    await p.mouse.move(pt.x, pt.y); await p.mouse.down()
    await p.mouse.move(pt.x, pt.y + dy, { steps: 6 }); await p.mouse.up()
    return true
  }
  const log = async (tag) => {
    const sc = await p.evaluate(() => document.querySelector('canvas')._dbg.scope)
    console.log(tag, JSON.stringify(sc))
  }

  await log('init')
  await p.screenshot({ path: 'shot-ef-scope0.png' })

  await clickArea('scopePower'); await sleep(1500)
  await log('powered')
  await p.screenshot({ path: 'shot-ef-scope1.png' })

  // 聚焦 / 辅助聚焦 调高（面板右侧竖排）
  await dragKnob('knob:聚焦', -14)
  await dragKnob('knob:辅助', -14)
  await sleep(300)
  await log('focused')

  await clickArea('rot:衰减'); await sleep(500)
  await log('signal')
  await p.screenshot({ path: 'shot-ef-scope2.png' })

  await clickArea('rot:扫描范围'); await sleep(250)
  await clickArea('rot:扫描范围'); await sleep(700)
  await log('scan100')
  await p.screenshot({ path: 'shot-ef-scope3.png' })

  // 扫描微调拖动制造滚动
  await dragKnob('knob:扫描微调', 10); await sleep(500)
  await log('fine+')
  await p.screenshot({ path: 'shot-ef-scope4.png' })

  // 点开第 4 条气泡
  await clickArea('bubble:4'); await sleep(500)
  await p.screenshot({ path: 'shot-ef-scope5.png' })
  await b.close()
})()
