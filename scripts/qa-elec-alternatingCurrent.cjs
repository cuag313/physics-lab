/* 交流电的产生与描述 alternatingCurrent 第 25 项 QA
 * 桌面 1280×800 / 手机横屏 844×390 / 手机竖屏 390×844
 * 用法：node scripts/qa-elec-alternatingCurrent.cjs [d|ml|mp|all]
 * 端口：QA_PORT（默认 4173；被占用时用 QA_PORT 指到实际 preview 端口）
 */
const puppeteer = require('puppeteer-core')
const path = require('path')

const CHROME = process.env.QA_BROWSER || 'C:\\Users\\think\\.cache\\puppeteer\\chrome\\win64-152.0.7977.42\\chrome-win64\\chrome.exe'
const PORT = process.env.QA_PORT || '4173'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const shot = (pg, name) => pg.screenshot({ path: path.join(__dirname, '..', name) })

const overflow = (pg) => pg.evaluate(() => {
  const de = document.documentElement
  const out = []
  if (de.scrollWidth > window.innerWidth + 2) out.push(`docW ${de.scrollWidth}>${window.innerWidth}`)
  const side = document.querySelector('.scene-side')
  if (side) {
    const r = side.getBoundingClientRect()
    if (r.right > window.innerWidth + 2 || r.left < -2) out.push(`side ${Math.round(r.left)}..${Math.round(r.right)}`)
  }
  const cv = document.querySelector('canvas[data-sub]')
  if (cv && cv.clientWidth > 2) {
    const r = cv.getBoundingClientRect()
    if (r.right > window.innerWidth + 2 || r.bottom > window.innerHeight + 2) out.push(`canvas out ${Math.round(r.width)}x${Math.round(r.height)}`)
  }
  return out.join(', ') || 'ok'
})
const live = (pg) => pg.evaluate(() => {
  const el = document.querySelector('[data-role="live"]')
  return el ? el.innerText.replace(/\s+/g, ' ').trim() : '(no live)'
})
const pickSub = async (pg, k) => {
  const ok = await pg.evaluate((i) => {
    const el = document.querySelector(`[data-sub="${i}"]`)
    if (!el) return false
    el.click()
    return true
  }, k)
  await sleep(700)
  return ok
}
const clickTab = async (pg, nth) => {
  const ok = await pg.evaluate((i) => {
    const els = document.querySelectorAll('.scene-tab')
    if (!els[i]) return false
    els[i].click()
    return true
  }, nth)
  await sleep(900)
  return ok
}

async function run(w, h, tag, mobile) {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: [`--window-size=${w},${h}`, '--no-sandbox'] })
  const pg = await browser.newPage()
  await pg.setViewport({ width: w, height: h, isMobile: !!mobile, hasTouch: !!mobile, deviceScaleFactor: mobile ? 2 : 1 })
  const errs = []
  pg.on('pageerror', (e) => errs.push(`pageerror: ${e.message}`))
  pg.on('console', (m) => { if (m.type() === 'error') errs.push(`console: ${m.text()}`) })
  await pg.goto(`http://localhost:${PORT}/physics-lab/?exp=alternatingCurrent&t=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await pg.waitForSelector('canvas[data-sub]', { timeout: 30000 })
  await sleep(1500)

  console.log(`\n===== ${tag} ${w}x${h} =====`)
  console.log(tag, 'tabs:', await pg.evaluate(() => [...document.querySelectorAll('.scene-tab')].map((e) => e.innerText.trim()).join(' | ')))

  /* Tab1 三子项 */
  for (let k = 0; k < 3; k += 1) {
    if (k > 0) console.log(tag, `sub→${k}`, await pickSub(pg, k))
    await sleep(500)
    const st = await pg.evaluate(() => {
      const cv = document.querySelector('canvas[data-sub]')
      return { sub: cv.dataset.sub, cv: [cv.clientWidth, cv.clientHeight], deg: cv.dataset.deg, emf: cv.dataset.emf }
    })
    console.log(tag, `sub${k}`, JSON.stringify(st), '| live:', await live(pg), '| overflow:', await overflow(pg))
    await shot(pg, `_ac-qa-${tag}-s${k}.png`)
  }

  /* Tab2 */
  console.log(tag, 'tab2', await clickTab(pg, 1))
  await sleep(700)
  const t2a = await pg.evaluate(() => {
    const pal = [...document.querySelectorAll('.bpl-item, .bpl button, .toolbox-list button')]
    return {
      palCount: pal.length,
      names: pal.map((b) => (b.innerText || '').replace(/\s+/g, ' ').trim()).filter(Boolean),
      hasSvg: !!document.querySelector('svg'),
      comps: document.querySelectorAll('.esb-comp').length,
      strip: (document.querySelector('[data-role="ac-strip"]') || {}).innerText || null,
      readout: (document.querySelector('[data-role="ac-readout"]') || {}).innerText || null,
      spin: !!document.querySelector('[data-ctrl="ac-spin"]'),
    }
  })
  console.log(tag, 'tab2 idle:', JSON.stringify(t2a), '| overflow:', await overflow(pg))
  await shot(pg, `_ac-qa-${tag}-t2-idle.png`)

  /* 加三件器材 → 摇起来（按器材名包含匹配；每次点击后留出一次渲染，避免连续点落在同一格） */
  const add = {}
  for (const kw of ['手摇发电机', '灵敏电流计', '小灯泡']) {
    add[kw] = await pg.evaluate((k) => {
      const bs = [...document.querySelectorAll('button')]
      const b = bs.find((x) => {
        const t = (x.innerText || '').replace(/\s+/g, '')
        return t.includes(k.replace(/\s+/g, '')) && !/停止|摇起来|实验演示|自己动手|重置/.test(t)
      })
      if (b) b.click()
      return !!b
    }, kw)
    await sleep(700)
  }
  await sleep(1200)
  await pg.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => /摇起来|停止/.test(x.innerText || ''))
    if (b) b.click()
  })
  await sleep(1600)
  const t2b = await pg.evaluate(() => ({
    comps: document.querySelectorAll('.esb-comp').length,
    spinLabel: ([...document.querySelectorAll('button')].find((x) => /摇起来|停止/.test(x.innerText || '')) || {}).innerText || '',
    strip: (document.querySelector('[data-role="ac-strip"]') || {}).innerText || null,
    readout: (document.querySelector('[data-role="ac-readout"]') || {}).innerText || null,
  }))
  console.log(tag, 'tab2 add:', JSON.stringify(add), '→', JSON.stringify(t2b), '| overflow:', await overflow(pg))
  await shot(pg, `_ac-qa-${tag}-t2-run.png`)

  console.log(tag, 'ERRORS:', errs.length ? errs.join(' || ') : 'none')
  await browser.close()
}

;(async () => {
  const arg = (process.argv[2] || 'all').toLowerCase()
  if (arg === 'd' || arg === 'all') await run(1280, 800, 'desk', false)
  if (arg === 'ml' || arg === 'all') await run(844, 390, 'm-land', true)
  if (arg === 'mp' || arg === 'all') await run(390, 844, 'm-port', true)
})().catch((e) => { console.error(e); process.exit(1) })