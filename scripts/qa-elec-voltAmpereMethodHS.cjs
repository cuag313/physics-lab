/* 伏安法测电阻（内接/外接）voltAmpereMethodHS 第 20 项 QA
 * 桌面 1280×800 / 手机横屏 844×390 / 手机竖屏 390×844
 * 用法：node scripts/qa-elec-voltAmpereMethodHS.cjs [d|ml|mp|all]
 * 端口：QA_PORT（默认 4173；被占用时预览会顺延，用 QA_PORT 指过去）
 */
const puppeteer = require('puppeteer-core')
const path = require('path')

const CHROME = process.env.QA_BROWSER || 'C:\\Users\\think\\.cache\\puppeteer\\chrome\\win64-152.0.7977.42\\chrome-win64\\chrome.exe'
const PORT = process.env.QA_PORT || '4173'
const URL = `http://localhost:${PORT}/physics-lab/?exp=voltAmpereMethodHS&t=${Date.now()}`
const DUR = [9.6, 10.6, 10.6, 11.2]
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const shot = (pg, name) => pg.screenshot({ path: path.join(__dirname, '..', name) })

const clickStep = async (pg, i) => {
  const ok = await pg.evaluate((idx) => {
    const el = document.querySelector(`.sh-step-rail [data-step="${idx}"]`) || document.querySelector(`.scene-side [data-step="${idx}"]`)
    if (!el) return false
    el.click()
    return true
  }, i)
  await sleep(200)
  return ok
}
const clickPrimary = async (pg) => {
  const ok = await pg.evaluate(() => {
    const el = document.querySelector('.scene-side [data-act="primary"]')
    if (!el || el.disabled) return false
    el.click()
    return true
  })
  await sleep(80)
  return ok
}
const sideLive = (pg) => pg.evaluate(() => {
  const el = document.querySelector('[data-role="live"]')
  return el ? el.innerText.replace(/\n/g, ' ').replace(/\s+/g, ' ') : '(no live)'
})
const manualHint = (pg) => pg.evaluate(() => document.body.innerText.includes('手动模式'))
const overflow = (pg) => pg.evaluate(() => {
  const de = document.documentElement
  const out = []
  if (de.scrollWidth > window.innerWidth + 2) out.push(`docW ${de.scrollWidth}>${window.innerWidth}`)
  const side = document.querySelector('.scene-side')
  if (side) {
    const r = side.getBoundingClientRect()
    if (r.right > window.innerWidth + 2 || r.left < -2) out.push(`side ${Math.round(r.left)}..${Math.round(r.right)}`)
    if (side.scrollWidth > side.clientWidth + 2) out.push(`sideScrollW ${side.scrollWidth}>${side.clientWidth}`)
  }
  const cv = document.querySelector('.dm-demo canvas')
  if (cv && !de.classList.contains('force-landscape')) {
    const r = cv.getBoundingClientRect()
    if (r.width < 50 || r.height < 50) out.push(`canvas ${Math.round(r.width)}x${Math.round(r.height)}`)
    if (r.right > window.innerWidth + 2 || r.bottom > window.innerHeight + 2) out.push(`canvas out ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)}`)
  }
  return out.join(', ') || 'ok'
})
const tabs = (pg) => pg.evaluate(() => [...document.querySelectorAll('.scene-tab')].map((e) => e.innerText.trim()).join(' | '))
const clickTab = async (pg, nth) => {
  const ok = await pg.evaluate((i) => {
    const els = document.querySelectorAll('.scene-tab')
    if (!els[i]) return false
    els[i].click()
    return true
  }, nth)
  await sleep(1100)
  return ok
}
const primaryLabel = (pg) => pg.evaluate(() => {
  const el = document.querySelector('.scene-side [data-act="primary"]')
  return el ? el.innerText.trim() : ''
})
const canvasAttr = (pg) => pg.evaluate(() => {
  const cv = document.querySelector('.dm-demo canvas')
  if (!cv) return null
  return { t: parseFloat(cv.getAttribute('data-t') || '0'), done: cv.getAttribute('data-done') === '1', run: cv.getAttribute('data-run') === '1' }
})
const waitCanvas = async (pg, pred, timeout = 180000) => {
  const t0 = Date.now()
  while (Date.now() - t0 < timeout) {
    const a = await canvasAttr(pg)
    if (a && pred(a)) return a
    await sleep(50)
  }
  return await canvasAttr(pg)
}
const getBox = (pg) => pg.evaluate(() => {
  const cv = document.querySelector('.dm-demo canvas')
  if (!cv) return null
  const r = cv.getBoundingClientRect()
  return { x: r.left, y: r.top, w: r.width, h: r.height }
})

/* 与 voltAmpereMethodHSRig 的 ecLayout / ecGeom / loopGeom 同口径，换算成视口坐标 */
const geom = (box) => {
  const k = Math.min(box.h / 500, box.w / 700) || 1
  const Wd = box.w / k, Hd = box.h / k
  const left = -Wd / 2, top = -Hd / 2, bottom = Hd / 2
  const panelX = Wd / 2 - 14 - 286
  const x0 = left + 14
  const stageRight = panelX - 12
  const stageTop = top + 86, stageBot = bottom - 44
  const stageW = stageRight - x0
  const cx = (x0 + stageRight) / 2
  const availTop = stageTop + 6, availBot = stageBot - 30, availH = availBot - availTop
  const loopW = Math.min(stageW - 10, 352)
  const s = Math.max(0.70, Math.min(1.08, loopW / 330))
  const loopH = Math.round(loopW * 0.42)
  const span = loopH + 26 * s
  const top0 = availTop + Math.max(0, (availH - span) / 2)
  const yT = top0 + 22 * s
  const yB = yT + loopH
  const xL = cx - loopW / 2
  const RW = 118 * s
  const bxL = cx - RW / 2, bxR = cx + RW / 2
  const yBoxTop = yT + 20 * s
  const yBox = yBoxTop + (15 * s) / 2
  const hSw = 15 * s
  const swX = xL + loopW * 0.425
  const toPx = (dx, dy) => ({ px: box.x + box.w / 2 + dx * k, py: box.y + box.h / 2 + dy * k })
  return { k, s, loopW, loopH, yT, yB, bxL, bxR, yBox, swX, toPx }
}
const drag = async (pg, g, fromR, toR) => {
  const xa = g.toPx(g.bxL + (g.bxR - g.bxL) * fromR, g.yT)
  const xb = g.toPx(g.bxL + (g.bxR - g.bxL) * toR, g.yT)
  await pg.mouse.move(xa.px, xa.py)
  await pg.mouse.down()
  await pg.mouse.move((xa.px + xb.px) / 2, xa.py, { steps: 6 })
  await pg.mouse.move(xb.px, xb.py, { steps: 10 })
  await sleep(80)
  await pg.mouse.up()
  await sleep(260)
}

async function run(w, h, tag, mobile) {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: [`--window-size=${w},${h}`, '--no-sandbox'],
  })
  const pg = await browser.newPage()
  await pg.setViewport({ width: w, height: h, isMobile: !!mobile, hasTouch: !!mobile, deviceScaleFactor: mobile ? 2 : 1 })
  const errs = []
  pg.on('pageerror', (e) => errs.push(`pageerror: ${e.message}`))
  pg.on('console', (m) => { if (m.type() === 'error') errs.push(`console: ${m.text()}`) })
  if (mobile) {
    await pg.evaluateOnNewDocument(() => {
      const mm = window.matchMedia.bind(window)
      window.matchMedia = (q) => {
        if (String(q).includes('pointer: coarse')) {
          const m = mm(q)
          return { get matches() { return true }, media: m.media, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }
        }
        return mm(q)
      }
    })
  }
  await pg.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await pg.waitForSelector('.scene-tab', { timeout: 30000 })
  await sleep(1800)

  console.log(`\n===== ${tag} ${w}x${h} =====`)
  console.log(tag, 'tabs:', await tabs(pg))
  console.log(tag, 'idle overflow:', await overflow(pg))
  console.log(tag, 'idle live:', await sideLive(pg))
  await shot(pg, `_vam-${tag}-s0-idle.png`)

  const plan = mobile
    ? [{ step: 0, mid: [1.6, 3.6, 6.4] }, { step: 1, mid: [1.2, 3.4, 5.2, 7.0, 9.0] }, { step: 2, mid: [1.2, 3.4, 5.2, 7.0, 9.0] }, { step: 3, mid: [1.4, 3.6, 6.4, 8.4, 10.2] }]
    : [{ step: 0, mid: [1.0, 2.2, 3.4, 4.6, 5.8, 7.0] }, { step: 1, mid: [0.9, 1.6, 2.8, 3.6, 4.4, 5.4, 7.4] }, { step: 2, mid: [0.9, 1.6, 2.8, 3.6, 4.4, 5.4, 7.4] }, { step: 3, mid: [1.4, 2.6, 3.8, 5.0, 6.4, 7.6, 8.8] }]
  for (const { step, mid } of plan) {
    if (step > 0) console.log(tag, `click step ${step}`, await clickStep(pg, step))
    await sleep(220)
    const ok = await clickPrimary(pg)
    for (let i = 0; i < mid.length; i += 1) {
      const a = await waitCanvas(pg, (c) => c.t >= mid[i])
      await shot(pg, `_vam-${tag}-s${step}-a${i + 1}.png`)
      console.log(tag, `s${step} t=${a.t} live |`, await sideLive(pg), '| overflow:', await overflow(pg))
    }
    const fin = await waitCanvas(pg, (c) => c.done)
    await sleep(280)
    console.log(tag, `s${step} run=${ok} done=${fin && fin.done} t=${fin && fin.t} dur=${DUR[step]} label="${await primaryLabel(pg)}" live |`, await sideLive(pg))
    await shot(pg, `_vam-${tag}-s${step}-done.png`)
  }

  /* 手动：步② 点开关 + 拖滑片（桌面与横屏手机） */
  if (!mobile || w > h) {
    const box = await getBox(pg)
    const g = geom(box)
    await clickStep(pg, 1)
    await sleep(300)
    const sw = g.toPx(g.swX, g.yB)
    await pg.mouse.click(sw.px, sw.py)
    await sleep(500)
    console.log(tag, 's1 manual switch ON (r=1 → R₁=10 Ω) live |', await sideLive(pg), '| hint:', await manualHint(pg), '| overflow:', await overflow(pg))
    await shot(pg, '_vam-' + tag + '-s1-manual-on.png')
    await drag(pg, g, 1, 0.5)
    console.log(tag, 's1 manual drag→0.5 (R₁=5.0 Ω) live |', await sideLive(pg))
    await shot(pg, `_vam-${tag}-s1-manual-mid.png`)
    await drag(pg, g, 0.5, 0.1)
    console.log(tag, 's1 manual drag→0.1 (R₁=1.0 Ω 演示点) live |', await sideLive(pg), '| overflow:', await overflow(pg))
    await shot(pg, `_vam-${tag}-s1-manual-demo.png`)
    await pg.mouse.click(sw.px, sw.py)
    await sleep(420)
    console.log(tag, 's1 manual switch OFF live |', await sideLive(pg))
    await shot(pg, `_vam-${tag}-s1-manual-off.png`)
  }

  /* Tab2：自己动手（BuilderSVG 1:1 器材；按体检结论改名 + 补 10Ω/15Ω） */
  console.log(tag, 'tab2', await clickTab(pg, 1))
  await sleep(900)
  console.log(tag, 'tab2 tabs:', await tabs(pg), '| overflow:', await overflow(pg))
  const t2 = await pg.evaluate(() => {
    const cv = document.querySelector('svg')
    const btns = [...document.querySelectorAll('.toolbox-list button')]
    const names = btns.map((b) => (b.innerText || '').replace(/\s+/g, ' ').trim()).filter(Boolean)
    const chip = [...document.querySelectorAll('.info-bubble-chip')].find((e) => (e.getAttribute('title') || '') === '操作说明')
    if (chip && chip.getAttribute('aria-expanded') !== 'true') chip.click()
    return { hasSvg: !!cv, palCount: btns.length, names, comps: document.querySelectorAll('.esb-comp').length }
  })
  await sleep(500)
  const hintTxt = await pg.evaluate(() => {
    const card = document.querySelector('.info-bubble-card')
    return card ? card.innerText.replace(/\s+/g, ' ') : ''
  })
  t2.hintLen = hintTxt.length
  t2.hintNew = ['0.6A 柱', '3V 柱', '只并在电阻两端', '阻值最大处', '外接偏小'].every((k) => hintTxt.includes(k))
  const plain = t2.names.map((n) => n.replace(/\s+/g, ''))
  t2.nameOk = ['电阻5Ω', '电阻10Ω', '电阻15Ω', '电流表', '灵敏电流计', '电压表'].every((k) => plain.some((n) => n.includes(k)))
  console.log(tag, 'tab2 hint:', JSON.stringify(hintTxt.slice(0, 460)))
  await shot(pg, `_vam-${tag}-t2-hint.png`)
  console.log(tag, 'tab2 info:', JSON.stringify(t2))
  const added = await pg.evaluate(() => {
    const btns = [...document.querySelectorAll('.toolbox-list button')]
    const pick = (kw) => btns.find((b) => (b.innerText || '').replace(/\s+/g, '').includes(kw))
    const keys = ['电池组', '开关', '滑变', '电流表', '电压表', '电阻5Ω', '电阻10Ω']
    const res = {}
    for (const k of keys) { const b = pick(k); res[k] = !!b; if (b) b.click() }
    return res
  })
  await sleep(900)
  const compsAfter = await pg.evaluate(() => document.querySelectorAll('.esb-comp').length)
  console.log(tag, 'tab2 add:', JSON.stringify(added), '| comps', t2.comps, '→', compsAfter, '| overflow:', await overflow(pg))
  await shot(pg, `_vam-${tag}-t2.png`)

  console.log(tag, 'ERRORS:', errs.length ? errs.join(' || ') : 'none')
  await browser.close()
}

;(async () => {
  const arg = (process.argv[2] || 'all').toLowerCase()
  if (arg === 'd' || arg === 'all') await run(1280, 800, 'desk', false)
  if (arg === 'ml' || arg === 'all') await run(844, 390, 'm-land', true)
  if (arg === 'mp' || arg === 'all') await run(390, 844, 'm-port', true)
})().catch((e) => { console.error(e); process.exit(1) })