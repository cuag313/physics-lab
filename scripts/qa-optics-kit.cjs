/* 光学各实验 QA 共用工具（puppeteer-core + 本机 Edge） */
const puppeteer = require('puppeteer-core')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const sleep = ms => new Promise(r => setTimeout(r, ms))

const clickBtn = async (pg, text) => {
  const ok = await pg.evaluate(t => {
    const want = t.replace(/\s/g, '')
    const el = [...document.querySelectorAll('button')].find(b => b.innerText.replace(/\s/g, '').includes(want) && !b.disabled)
    if (!el) return false
    el.click()
    return true
  }, text)
  await sleep(320)
  return ok
}

const clickSelector = async (pg, sel, ms = 300) => {
  const ok = await pg.evaluate(s => {
    const el = document.querySelector(s)
    if (!el || el.disabled) return false
    el.click()
    return true
  }, sel)
  await sleep(ms)
  return ok
}

const clickTab = async (pg, nth) => {
  const ok = await pg.evaluate(i => {
    const els = document.querySelectorAll('.scene-tab')
    if (!els[i]) return false
    els[i].click()
    return true
  }, nth)
  await sleep(900)
  return ok
}

const mapPt = async (pg, sel, x, y, dw = 720, dh = 480) => await pg.evaluate((sel, x, y, dw, dh) => {
  const c = document.querySelector(sel)
  if (!c) return null
  const r = c.getBoundingClientRect()
  const k = Math.min(r.width / dw, r.height / dh)
  return { x: r.left + r.width / 2 + x * k, y: r.top + r.height / 2 + y * k }
}, sel, x, y, dw, dh)

async function dragDesign(pg, sel, from, to, steps = 12, dw = 720, dh = 480) {
  const a = await mapPt(pg, sel, from[0], from[1], dw, dh)
  const b = await mapPt(pg, sel, to[0], to[1], dw, dh)
  if (!a || !b) throw new Error('mapPt failed ' + sel)
  await pg.mouse.move(a.x, a.y)
  await sleep(40)
  await pg.mouse.down()
  for (let i = 1; i <= steps; i++) {
    await pg.mouse.move(a.x + (b.x - a.x) * i / steps, a.y + (b.y - a.y) * i / steps)
    await sleep(16)
  }
  await pg.mouse.up()
  await sleep(340)
}

const clickDesign = async (pg, sel, x, y, dw = 720, dh = 480) => {
  const pt = await mapPt(pg, sel, x, y, dw, dh)
  if (!pt) throw new Error('mapPt failed ' + sel)
  await pg.mouse.click(pt.x, pt.y)
  await sleep(340)
}

const text = async (pg, sel) => await pg.evaluate(s => {
  const el = document.querySelector(s)
  return el ? el.innerText.replace(/\n/g, ' / ') : ''
}, sel)

const exists = async (pg, sel) => await pg.evaluate(s => !!document.querySelector(s), sel)

/**
 * 打开一个实验页并执行 fn(pg, ctx)；记录 console error / pageerror。
 * opts: { w, h, mobile, exp, tag, fonts? }
 */
async function withPage({ w = 1280, h = 800, mobile = false, exp, tag }, fn) {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] })
  const pg = await browser.newPage()
  const errs = []
  pg.on('pageerror', e => errs.push('PAGEERR ' + e.message))
  pg.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()) })
  await pg.setViewport({ width: w, height: h, isMobile: mobile, hasTouch: true, deviceScaleFactor: mobile ? 2 : 1 })
  if (mobile) {
    const cdp = await pg.createCDPSession()
    await cdp.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'pointer', value: 'coarse' }, { name: 'any-pointer', value: 'coarse' }],
    }).catch(() => {})
  }
  await pg.goto(`http://localhost:5173/physics-lab/?exp=${exp}`, { waitUntil: 'networkidle2' })
  await sleep(1600)
  const overflow = async () => await pg.evaluate(() => ({
    x: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    y: document.documentElement.scrollHeight - document.documentElement.clientHeight,
  }))
  try {
    await fn(pg, { sleep, errs, overflow, tag })
  } finally {
    console.log(tag, 'errors:', errs.length ? errs.join(' ;; ') : 'none')
    await browser.close()
  }
  if (errs.length) throw new Error(`${tag}: console errors (${errs.length})`)
}

module.exports = {
  sleep, clickBtn, clickSelector, clickTab, mapPt, dragDesign, clickDesign, text, exists, withPage,
}