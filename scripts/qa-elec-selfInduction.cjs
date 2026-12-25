const puppeteer = require('puppeteer-core')

const CHROME = 'C:\\Users\\think\\.cache\\puppeteer\\chrome\\win64-152.0.7977.42\\chrome-win64\\chrome.exe'
const URL = 'http://localhost:4173/physics-lab/?exp=selfInduction&t=' + Date.now()
const DUR = [10.4, 10.8, 8.6, 9.8]
const INSTALL = ['acc', 'sw', 'lampA', 'lampB', 'coil', 'trans']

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

async function readCanvas(page, sel = 'canvas') {
  return page.evaluate((s) => {
    const c = document.querySelector(s)
    if (!c) return null
    return { ...c.dataset, cw: c.width, ch: c.height }
  }, sel)
}

async function installAll(page) {
  for (const k of INSTALL) {
    const ok = await page.evaluate((kk) => {
      const b = document.querySelector(`button[data-install="${kk}"]`)
      if (!b) return false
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
    await page.evaluate((n) => {
      const b = document.querySelector('button[data-step-btn="' + n + '"]') || Array.from(document.querySelectorAll('button[data-step]')).find((x) => x.dataset.step === String(n) && x.offsetParent !== null)
      if (b) b.click()
    }, i)
    await sleep(400)
    await clickText(page, '▶ 演示')
    await sleep(DUR[i] * 1000 + 900)
    await page.screenshot({ path: `_si-d${i}.png` })
    out.push(await readCanvas(page))
  }
  /* ② 插铁芯再跑一遍 */
  await page.evaluate(() => {
    const b = document.querySelector('button[data-step-btn="1"]') || Array.from(document.querySelectorAll('button[data-step]')).find((x) => x.dataset.step === '1')
    if (b) b.click()
  })
  await sleep(300)
  await page.click('button[data-ctrl="iron"]')
  await sleep(300)
  await clickText(page, '▶ 演示')
  await sleep(DUR[1] * 1000 + 700)
  await page.screenshot({ path: '_si-d1-iron.png' })
  const dIron = await readCanvas(page)
  /* ④ 副线圈换 200 匝 */
  await page.evaluate(() => {
    const b = document.querySelector('button[data-step-btn="3"]') || Array.from(document.querySelectorAll('button[data-step]')).find((x) => x.dataset.step === '3')
    if (b) b.click()
  })
  await sleep(300)
  await page.click('button[data-ctrl="n2"]')
  await sleep(300)
  await clickText(page, '▶ 演示')
  await sleep(DUR[3] * 1000 + 700)
  await page.screenshot({ path: '_si-d3-n2.png' })
  const dN2 = await readCanvas(page)

  /* Tab2 */
  await clickText(page, '自己动手')
  await sleep(1400)
  await page.screenshot({ path: '_si-t2-s1.png' })
  await installAll(page)
  await page.screenshot({ path: '_si-t2-s1full.png' })
  await page.evaluate(() => {
    const b = document.querySelector('button[data-stage-btn="2"]')
    if (b) b.click()
  })
  await sleep(600)
  await page.click('button[data-act="toggle"]')
  await sleep(120)
  const s2a = await readCanvas(page)
  await sleep(380)
  const s2b = await readCanvas(page)
  await page.screenshot({ path: '_si-t2-s2-on.png' })
  await sleep(2400)
  const s2c = await readCanvas(page)
  /* ③ 断电自感 */
  await page.evaluate(() => {
    const b = document.querySelector('button[data-stage-btn="3"]')
    if (b) b.click()
  })
  await sleep(600)
  await page.click('button[data-act="toggle"]')
  await sleep(2600)
  const s3charge = await readCanvas(page)
  await page.click('button[data-act="toggle"]')
  await sleep(140)
  const s3flash = await readCanvas(page)
  await page.screenshot({ path: '_si-t2-s3-flash.png' })
  await sleep(2000)
  const s3end = await readCanvas(page)
  await page.click('button[data-act="record"]')
  await sleep(200)
  /* 插铁芯再来一次 */
  await page.click('button[data-act="iron"]')
  await sleep(700)
  await page.click('button[data-act="toggle"]')
  await sleep(2600)
  await page.click('button[data-act="toggle"]')
  await sleep(120)
  await page.screenshot({ path: '_si-t2-s3-iron.png' })
  const s3iron = await readCanvas(page)
  await page.click('button[data-act="record"]')
  await sleep(300)
  /* ④ 互感 */
  await page.evaluate(() => {
    const b = document.querySelector('button[data-stage-btn="4"]')
    if (b) b.click()
  })
  await sleep(600)
  await page.click('button[data-act="toggle"]')
  await sleep(120)
  const s4 = await readCanvas(page)
  await page.screenshot({ path: '_si-t2-s4-make.png' })
  await sleep(600)
  await page.click('button[data-act="toggle"]')
  await sleep(120)
  const s4b = await readCanvas(page)
  await page.screenshot({ path: '_si-t2-s4-break.png' })

  const side = await page.evaluate(() => {
    const el = document.querySelector('.scene-side')
    if (!el) return null
    const r = el.getBoundingClientRect()
    return { l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width) }
  })
  const overflow = await page.evaluate(() => (document.documentElement.scrollWidth > window.innerWidth + 1 ? 'BAD' : 'ok'))
  console.log('DESK', JSON.stringify(out))
  console.log('IRON', JSON.stringify(dIron))
  console.log('N2', JSON.stringify(dN2))
  console.log('S2', JSON.stringify(s2a), JSON.stringify(s2b), 'settled', JSON.stringify(s2c))
  console.log('S3', 'charge', JSON.stringify(s3charge), 'flash', JSON.stringify(s3flash), 'end', JSON.stringify(s3end), 'iron', JSON.stringify(s3iron))
  console.log('S4', 'make', JSON.stringify(s4), 'break', JSON.stringify(s4b))
  console.log('SIDE', JSON.stringify(side), 'overflow', overflow, 'errs', errs.length ? errs : 'none')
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
  await sleep(700)
  await clickText(page, '▶ 演示')
  await sleep(DUR[0] * 1000 + 900)
  await page.screenshot({ path: `_si-${tag}-d0.png` })
  await clickText(page, '自己动手')
  await sleep(1300)
  await installAll(page)
  await page.evaluate(() => {
    const b = document.querySelector('button[data-stage-btn="3"]')
    if (b) b.click()
  })
  await sleep(600)
  const flip = await page.evaluate(() => {
    const b = document.querySelector('button[data-act="toggle"]')
    if (!b) return false
    b.click()
    return true
  })
  await sleep(2400)
  const flip2 = await page.evaluate(() => {
    const b = document.querySelector('button[data-act="toggle"]')
    if (!b) return false
    b.click()
    return true
  })
  await sleep(220)
  await page.screenshot({ path: `_si-${tag}-t2.png` })
  const t2 = await readCanvas(page)
  const side = await page.evaluate(() => {
    const el = document.querySelector('.scene-side')
    if (!el) return null
    const r = el.getBoundingClientRect()
    return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width) }
  })
  const vw = await page.evaluate(() => ({ w: window.innerWidth, h: window.innerHeight, sw: document.documentElement.scrollWidth }))
  console.log(tag.toUpperCase(), JSON.stringify(t2), 'flip', flip, flip2, 'side', JSON.stringify(side), 'vp', JSON.stringify(vw), 'errs', errs.length ? errs : 'none')
  await browser.close()
}

;(async () => {
  const mode = process.argv[2] || 'all'
  if (mode === 'd' || mode === 'all') await desk()
  if (mode === 'ml' || mode === 'all') await mob(844, 390, 'ml')
  if (mode === 'mp' || mode === 'all') await mob(390, 844, 'mp')
})().catch((e) => { console.error('FATAL', e); process.exit(1) })
