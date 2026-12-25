const puppeteer = require('puppeteer-core')

const CHROME = 'C:\\Users\\think\\.cache\\puppeteer\\chrome\\win64-152.0.7977.42\\chrome-win64\\chrome.exe'
const URL = 'http://localhost:4173/physics-lab/?exp=electricFieldDeflection&t=' + Date.now()

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function open(width, height, mobile) {
  const browser = await puppeteer.launch({
    executablePath: CHROME, headless: 'new', args: [`--window-size=${width},${height}`, '--no-sandbox'],
  })
  const page = await browser.newPage()
  await page.setViewport({ width, height, isMobile: !!mobile, hasTouch: !!mobile, deviceScaleFactor: mobile ? 2 : 1 })
  const errs = []
  page.on('pageerror', (e) => errs.push(`pageerror: ${e.message}`))
  page.on('console', (m) => { if (m.type() === 'error') errs.push(`console: ${m.text()}`) })
  await page.goto(URL, { waitUntil: 'networkidle2', timeout: 45000 })
  await sleep(2200)
  return { browser, page, errs }
}

const pickSub = (page, k) => page.evaluate((n) => {
  const b = document.querySelector(`button[data-sub="${n}"]`)
  if (!b) return false
  b.click()
  return true
}, k)

const pickAttr = (page, sel) => page.evaluate((s) => {
  const el = document.querySelector(s)
  return el ? { ...el.dataset } : null
}, sel)

const clickAct = (page, act) => page.evaluate((a) => {
  const b = document.querySelector(`button[data-act="${a}"]`)
  if (!b) return false
  b.click()
  return true
}, act)

const overflow = (page) => page.evaluate(() => ({
  sw: document.documentElement.scrollWidth,
  cw: document.documentElement.clientWidth,
  sh: document.documentElement.scrollHeight,
  chh: document.documentElement.clientHeight,
}))

/** 面板上某个旋钮在逻辑画布里的位置（与 electricFieldDeflectionViews 的布局公式一致） */
const knobPos = (page, knobKey) => page.evaluate((key) => {
  const c = document.querySelector('canvas[data-sub]')
  if (!c) return null
  const rect = c.getBoundingClientRect()
  const w = c.clientWidth
  const h = c.clientHeight
  const k = Math.min(h / 430, w / 660) || 1
  const W = w / k
  const H = h / k
  const x0 = -W / 2 + 10
  const x1 = W / 2 - 10
  const top = -H / 2 + 58
  const bot = H / 2 - 40
  const sw = x1 - x0
  const sh = bot - top
  const compact = w < 900 || h < 520
  const panelW = Math.min(sw * (compact ? 0.68 : 0.52), 470)
  const panelH = sh - (compact ? 58 : 80) - 6
  const P = { x: x0, y: top, w: panelW, h: panelH }
  const map = {
    bright: [P.x + panelW * 0.845, P.y + panelH * 0.175],
    focus: [P.x + panelW * 0.845, P.y + panelH * 0.293],
    aux: [P.x + panelW * 0.845, P.y + panelH * 0.411],
    yPos: [P.x + panelW * 0.115, P.y + panelH * 0.555],
    yGain: [P.x + panelW * 0.365, P.y + panelH * 0.555],
    xGain: [P.x + panelW * 0.615, P.y + panelH * 0.555],
    xPos: [P.x + panelW * 0.865, P.y + panelH * 0.555],
  }
  const p = map[key]
  if (!p) return null
  return {
    x: rect.left + w / 2 + p[0] * k,
    y: rect.top + h / 2 + p[1] * k,
    k,
  }
}, knobKey)

async function desktop() {
  const { browser, page, errs } = await open(1280, 800, false)
  const out = []
  out.push(['tab1 sub0', (await pickAttr(page, 'canvas[data-sub]')).sub])
  await page.screenshot({ path: '_sub-d0.png' })

  await pickSub(page, 1)
  await sleep(500)
  await page.screenshot({ path: '_sub-d1-off.png' })
  const off = await pickAttr(page, 'canvas[data-sub]')
  out.push(['sub1 off', `${off.oscPower}|${off.oscAtten}|${off.oscScan}|${off.oscGuide}`])

  await clickAct(page, 'primary-side')
  await sleep(700)
  await page.screenshot({ path: '_sub-d1-on.png' })
  const on = await pickAttr(page, 'canvas[data-sub]')
  out.push(['sub1 on', `power=${on.oscPower} atten=${on.oscAtten} scan=${on.oscScan} fs=${on.oscFs} n=${on.oscN} stable=${on.oscStable} guide=${on.oscGuide}`])

  /* 拖「灰度」旋钮向上：亮度应变大 */
  const before = Number((await pickAttr(page, 'canvas[data-sub]')).bright)
  const kp = await knobPos(page, 'bright')
  await page.mouse.move(kp.x, kp.y)
  await page.mouse.down()
  await page.mouse.move(kp.x, kp.y - 26, { steps: 6 })
  await page.mouse.up()
  await sleep(300)
  const after = Number((await pickAttr(page, 'canvas[data-sub]')).bright)
  out.push(['knob bright', `${before} -> ${after}`])
  await page.screenshot({ path: '_sub-d1-knob.png' })

  /* 扫描档位轮转：10 Hz ⇒ 100 Hz，波形跑起来 */
  await clickAct(page, 'scan')
  await sleep(400)
  const s2 = await pickAttr(page, 'canvas[data-sub]')
  out.push(['scan cycle', `scan=${s2.oscScan} fs=${s2.oscFs} n=${s2.oscN} stable=${s2.oscStable}`])
  await page.screenshot({ path: '_sub-d1-roll.png' })

  /* 耦合 DC→AC：屏幕上波形应回中心（视觉），状态量变化 */
  await clickAct(page, 'acdc')
  await sleep(200)
  out.push(['acdc', (await pickAttr(page, 'canvas[data-sub]')).acdc])

  await pickSub(page, 2)
  await sleep(600)
  await page.screenshot({ path: '_sub-d2.png' })
  out.push(['sub2', `n=${(await pickAttr(page, 'canvas[data-sub]')).n} x=${(await pickAttr(page, 'canvas[data-sub]')).xmode}`])

  await page.evaluate(() => document.querySelector('button[data-ctrl="n"][data-n="3"]').click())
  await sleep(500)
  await page.screenshot({ path: '_sub-d2-n3.png' })
  out.push(['sub2 n3', (await pickAttr(page, 'canvas[data-sub]')).n])

  await clickAct(page, 'xmode')
  await sleep(600)
  await page.screenshot({ path: '_sub-d2-sin.png' })
  out.push(['sub2 sin', (await pickAttr(page, 'canvas[data-sub]')).xmode])

  await pickSub(page, 0)
  await sleep(300)
  await page.evaluate(() => document.querySelector('button[data-step-btn="2"]').click())
  await sleep(700)
  await page.screenshot({ path: '_sub-d0-step2.png' })
  out.push(['back sub0', (await pickAttr(page, 'canvas[data-sub]')).y])

  const ov = await overflow(page)
  out.push(['overflow', `sw=${ov.sw} cw=${ov.cw} ${ov.sw <= ov.cw + 1 ? 'ok' : 'OVERFLOW'}`])
  out.push(['errs', errs.length ? errs.slice(0, 3).join(' | ') : 'none'])
  await browser.close()
  return out
}

async function mobile(width, height, tag) {
  const { browser, page, errs } = await open(width, height, true)
  const out = []
  await pickSub(page, 1)
  await sleep(600)
  await page.screenshot({ path: `_sub-${tag}-1.png` })
  const a = await pickAttr(page, 'canvas[data-sub]')
  out.push([`${tag} sub1`, `sub=${a.sub} guide=${a.oscGuide}`])
  await clickAct(page, 'primary-side')
  await sleep(700)
  await page.screenshot({ path: `_sub-${tag}-1on.png` })
  const b = await pickAttr(page, 'canvas[data-sub]')
  out.push([`${tag} sub1 on`, `fs=${b.oscFs} n=${b.oscN} stable=${b.oscStable}`])
  await pickSub(page, 2)
  await sleep(600)
  await page.screenshot({ path: `_sub-${tag}-2.png` })
  const ov = await overflow(page)
  out.push([`${tag} overflow`, `sw=${ov.sw} cw=${ov.cw} ${ov.sw <= ov.cw + 1 ? 'ok' : 'OVERFLOW'}`])
  out.push([`${tag} errs`, errs.length ? errs.slice(0, 2).join(' | ') : 'none'])
  await browser.close()
  return out
}

;(async () => {
  const all = []
  all.push(...(await desktop()))
  all.push(...(await mobile(844, 390, 'ml')))
  all.push(...(await mobile(390, 844, 'mp')))
  all.forEach(([k, v]) => console.log(`${k}: ${v}`))
})().catch((e) => { console.error('FAIL', e.message); process.exit(1) })