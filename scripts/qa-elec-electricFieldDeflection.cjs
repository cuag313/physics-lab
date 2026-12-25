const puppeteer = require('puppeteer-core')

const CHROME = 'C:\\Users\\think\\.cache\\puppeteer\\chrome\\win64-152.0.7977.42\\chrome-win64\\chrome.exe'
const URL = 'http://localhost:4173/physics-lab/?exp=electricFieldDeflection&t=' + Date.now()
const DUR = [9.6, 10.4, 11.6, 12.4]
const INSTALL = ['tube', 'hv', 'dsrc', 'meter', 'sw', 'wire']

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function open(width, height, mobile) {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: [`--window-size=${width},${height}`, '--no-sandbox'],
  })
  const page = await browser.newPage()
  await page.setViewport({ width, height, isMobile: !!mobile, hasTouch: !!mobile, deviceScaleFactor: mobile ? 2 : 1 })
  const errs = []
  page.on('pageerror', (e) => errs.push(`pageerror: ${e.message}`))
  page.on('console', (m) => { if (m.type() === 'error') errs.push(`console: ${m.text()}`) })
  await page.goto(URL, { waitUntil: 'networkidle2', timeout: 45000 })
  await sleep(2400)
  return { browser, page, errs }
}

async function clickText(page, text) {
  return page.evaluate((t) => {
    const el = Array.from(document.querySelectorAll('button')).find((b) => (b.textContent || '').includes(t) && b.offsetParent !== null)
    if (!el) return false
    el.click()
    return true
  }, text)
}

async function pickStep(page, n) {
  await page.evaluate((k) => {
    const b = document.querySelector(`button[data-step-btn="${k}"]`) || Array.from(document.querySelectorAll('button[data-step]')).find((x) => x.dataset.step === String(k) && x.offsetParent !== null)
    if (b) b.click()
  }, n)
}

async function readCanvas(page, sel = 'canvas') {
  return page.evaluate((s) => {
    const c = document.querySelector(s)
    if (!c) return null
    return { ...c.dataset, cw: c.width, ch: c.height }
  }, sel)
}

async function dragOne(page, key, cm) {
  /* 用真实 pointer 拖动：从器材区按到台面同名虚框（cm 坐标） */
  const box = await page.evaluate((k) => {
    const b = document.querySelector(`button[data-install="${k}"]`)
    if (!b) return null
    const r = b.getBoundingClientRect()
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, bottom: r.bottom }
  }, key)
  if (!box) return false
  const target = await page.evaluate((c) => {
    const cv = document.querySelector('canvas[data-role="diy-canvas"]')
    if (!cv) return null
    const r = cv.getBoundingClientRect()
    const kk = Math.min(r.height / 430, r.width / 660)
    const s = Math.min((r.width / kk - 16) / 52, (r.height / kk - 104) / 23.6)
    return { x: r.left + r.width / 2 + c[0] * s * kk, y: r.top + r.height / 2 - c[1] * s * kk }
  }, cm)
  if (!target) return false
  await page.mouse.move(box.x, box.y)
  await page.mouse.down()
  await page.mouse.move(box.x + 12, box.y + 12, { steps: 4 })
  await page.mouse.move(target.x, target.y, { steps: 12 })
  await sleep(120)
  await page.mouse.up()
  await sleep(320)
  return true
}

async function installAll(page) {
  for (const k of INSTALL) {
    const ok = await page.evaluate((kk) => {
      const b = document.querySelector(`button[data-install="${kk}"]`)
      if (!b) return false
      /* 器材区有「已装·点取下」——再点一下会把它取下来，所以已装件必须跳过
         （本项先做过真实拖拽，示波管此时已是已装态） */
      if (b.textContent.includes('已装')) return true
      b.click()
      return true
    }, k)
    if (!ok) break
    await sleep(180)
  }
  await sleep(700)
}

async function desk() {
  const { browser, page, errs } = await open(1280, 800, false)
  const out = []
  for (let i = 0; i < 4; i += 1) {
    await pickStep(page, i)
    await sleep(380)
    await clickText(page, '▶ 演示')
    await sleep(DUR[i] * 1000 + 800)
    await page.screenshot({ path: `_efd-d${i}.png` })
    out.push(await readCanvas(page))
  }
  /* ④ 换成每屏 1 个 / 3 个 */
  await pickStep(page, 3)
  await sleep(300)
  await page.click('button[data-ctrl="n"][data-n="3"]')
  await sleep(1600)
  await page.screenshot({ path: '_efd-d3-n3.png' })
  const dN3 = await readCanvas(page)
  /* ② 换加速电压：Tab1 侧栏没有档位按钮，这里只验数据 */
  const side = await page.evaluate(() => {
    const el = document.querySelector('.scene-side')
    if (!el) return null
    const r = el.getBoundingClientRect()
    return { l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width) }
  })
  const footThird = await page.evaluate(() => {
    const f = document.querySelector('.scene-main > div > div:last-child')
    return f ? f.textContent.slice(0, 24) : null
  })

  /* Tab2 */
  await clickText(page, '自己动手')
  await sleep(1400)
  await page.screenshot({ path: '_efd-t2-empty.png' })
  const empty = await readCanvas(page, 'canvas[data-role="diy-canvas"]')
  /* 先真拖一件（示波管）验证「拖动装配」而不是点击 */
  await dragOne(page, 'tube', [-10.4, 7.6])
  const afterDrag = await readCanvas(page, 'canvas[data-role="diy-canvas"]')
  await page.screenshot({ path: '_efd-t2-drag.png' })
  await installAll(page)
  await page.screenshot({ path: '_efd-t2-full.png' })
  const full = await readCanvas(page, 'canvas[data-role="diy-canvas"]')
  await page.click('button[data-act="toggle"]')
  await sleep(900)
  await page.screenshot({ path: '_efd-t2-on.png' })
  const on = await readCanvas(page, 'canvas[data-role="diy-canvas"]')
  /* U_d +10 → 40 V 看打板（Uₐ 仍 1000 V，临界 80 V 不该打板） */
  await page.click('button[data-act="ud-up"]')
  await sleep(500)
  const ud40 = await readCanvas(page, 'canvas[data-role="diy-canvas"]')
  await page.click('button[data-act="record"]')
  await sleep(200)
  /* Uₐ 降到 400 V：临界 32 V ⇒ 已打板 */
  await page.click('button[data-act="ua-down"]')
  await page.click('button[data-act="ua-down"]')
  await page.click('button[data-act="ua-down"]')
  await sleep(600)
  const hit = await readCanvas(page, 'canvas[data-role="diy-canvas"]')
  await page.screenshot({ path: '_efd-t2-hit.png' })
  /* 回 1000 V，U_d 回到 30 V 再记录一条 */
  await page.click('button[data-act="ua-up"]')
  await page.click('button[data-act="ua-up"]')
  await page.click('button[data-act="ua-up"]')
  await page.click('button[data-act="ud-down"]')
  await sleep(500)
  const back = await readCanvas(page, 'canvas[data-role="diy-canvas"]')
  await page.screenshot({ path: '_efd-t2-back.png' })

  const overflow = await page.evaluate(() => (document.documentElement.scrollWidth > window.innerWidth + 1 ? 'BAD' : 'ok'))
  console.log('DESK', JSON.stringify(out))
  console.log('N3', JSON.stringify(dN3))
  console.log('EMPTY', JSON.stringify(empty))
  console.log('DRAG', JSON.stringify(afterDrag))
  console.log('FULL', JSON.stringify(full))
  console.log('ON', JSON.stringify(on), 'UD40', JSON.stringify(ud40))
  console.log('HIT', JSON.stringify(hit), 'BACK', JSON.stringify(back))
  console.log('SIDE', JSON.stringify(side), 'foot', JSON.stringify(footThird), 'overflow', overflow, 'errs', errs.length ? errs : 'none')
  await browser.close()
}

async function mob(width, height, tag) {
  const { browser, page, errs } = await open(width, height, true)
  await page.evaluate(() => {
    const ov = (q, v) => {
      const mm = window.matchMedia
      window.matchMedia = (s) => (s === q ? { matches: v, media: s, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} } : mm.call(window, s))
    }
    ov('(pointer: coarse)', true)
  })
  await sleep(800)
  await clickText(page, '▶ 演示')
  await sleep(DUR[0] * 1000 + 800)
  await page.screenshot({ path: `_efd-${tag}-d0.png` })
  await pickStep(page, 2)
  await sleep(400)
  await clickText(page, '▶ 演示')
  await sleep(DUR[2] * 1000 + 600)
  await page.screenshot({ path: `_efd-${tag}-d2.png` })
  const d2 = await readCanvas(page)
  await clickText(page, '自己动手')
  await sleep(1300)
  await installAll(page)
  await page.evaluate(() => {
    const b = document.querySelector('button[data-act="toggle"]')
    if (b) b.click()
  })
  await sleep(900)
  await page.screenshot({ path: `_efd-${tag}-t2.png` })
  const t2 = await readCanvas(page, 'canvas[data-role="diy-canvas"]')
  const side = await page.evaluate(() => {
    const el = document.querySelector('.scene-side')
    if (!el) return null
    const r = el.getBoundingClientRect()
    return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width) }
  })
  const canvasBox = await page.evaluate(() => {
    const c = document.querySelector('canvas')
    if (!c) return null
    const r = c.getBoundingClientRect()
    return { w: Math.round(r.width), h: Math.round(r.height) }
  })
  const vw = await page.evaluate(() => ({ w: window.innerWidth, h: window.innerHeight, sw: document.documentElement.scrollWidth }))
  console.log(tag.toUpperCase(), 'd2', JSON.stringify(d2), 't2', JSON.stringify(t2), 'side', JSON.stringify(side), 'cv', JSON.stringify(canvasBox), 'vp', JSON.stringify(vw), 'errs', errs.length ? errs : 'none')
  await browser.close()
}

;(async () => {
  const mode = process.argv[2] || 'all'
  if (mode === 'd' || mode === 'all') await desk()
  if (mode === 'ml' || mode === 'all') await mob(844, 390, 'ml')
  if (mode === 'mp' || mode === 'all') await mob(390, 844, 'mp')
})().catch((e) => { console.error('FATAL', e); process.exit(1) })