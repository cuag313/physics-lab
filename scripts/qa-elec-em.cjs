/* 电磁铁磁性强弱的影响因素 electromagnet 电学第 10 项 QA：
 * 桌面 1280×800 / 手机横屏 844×390 / 手机竖屏 390×844
 * 用法：node scripts/qa-elec-em.cjs [d|ml|mp|all]
 *
 * 口径断言（全部由 CFG 派生）：N=10、Rr=10 Ω → I≈0.27 A、吸 1 枚；
 *   Rr=2 Ω → I≈0.91 A、吸 4 枚；Rr=8 Ω 下 5/10/15/20 匝 → 0/1/2/3 枚；
 *   N=20、Rr=2 Ω 抽铁芯 → 1 枚（封顶 4 枚 = CFG.EM_PIN_MAX）。
 */
const puppeteer = require('puppeteer-core')
const fs = require('fs')
const path = require('path')
const CHROME = process.env.QA_BROWSER || 'C:\\Users\\think\\.cache\\puppeteer\\chrome\\win64-152.0.7977.42\\chrome-win64\\chrome.exe'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const URL = 'http://localhost:4173/physics-lab/?exp=electromagnet'
const DUR = [9.0, 9.2, 13.0, 9.6]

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
  await sleep(100)
  return ok
}
const clickCtrl = async (pg, key) => {
  const ok = await pg.evaluate((k) => {
    const el = document.querySelector(`[data-ctrl="${k}"]`)
    if (!el) return false
    el.click()
    return true
  }, key)
  await sleep(350)
  return ok
}
const sideLive = (pg) => pg.evaluate(() => {
  const el = document.querySelector('[data-role="live"]')
  return el ? el.innerText.replace(/\n/g, ' ').replace(/\s+/g, ' ') : '(no live)'
})
const pins = (pg) => pg.evaluate(() => {
  const cv = document.querySelector('.dm-demo canvas')
  return cv ? Number(cv.getAttribute('data-pins')) : -1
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
  if (cv && !document.documentElement.classList.contains('force-landscape')) {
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
  await sleep(1000)
  return ok
}
const primaryLabel = (pg) => pg.evaluate(() => {
  const el = document.querySelector('.scene-side [data-act="primary"]')
  return el ? el.innerText.trim() : ''
})
const canvasAttr = (pg) => pg.evaluate(() => {
  const cv = document.querySelector('.dm-demo canvas')
  if (!cv) return null
  return { t: parseFloat(cv.getAttribute('data-t') || '0'), done: cv.getAttribute('data-done') === '1', run: cv.getAttribute('data-run') === '1', pins: Number(cv.getAttribute('data-pins')) }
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

/* 与场景内 ecLayout / ecGeom / loopGeom 同口径（只取命中所需要的量） */
const geomLR = (box) => {
  const k = Math.min(box.h / 500, box.w / 700) || 1
  const Wd = box.w / k, Hd = box.h / k
  const left = -Wd / 2, top = -Hd / 2
  const panelX = Wd / 2 - 16 - 300
  const x0 = left + 14
  const stageRight = panelX - 14
  const stageTop = top + 84, stageBot = Hd / 2 - 50
  const stageW = stageRight - x0
  const cx = (x0 + stageRight) / 2
  const availTop = stageTop + 4
  const availH = stageBot - availTop
  let loopW = Math.min(stageW - 34, 620)
  let s = Math.max(0.72, Math.min(1.3, Math.min(loopW / 380, availH / 300)))
  let loopH = Math.round(Math.min(loopW * 0.88, availH - 96 * s))
  for (; loopW >= 240 && loopH < 186 * s; loopW -= 8) {
    s = Math.max(0.72, Math.min(1.3, Math.min(loopW / 380, availH / 300)))
    loopH = Math.round(Math.min(loopW * 0.88, availH - 96 * s))
  }
  const span = Math.min(availH, loopH + 96 * s)
  const contentTop = availTop + Math.max(0, (availH - span) / 2)
  const yT = contentTop + 34 * s
  const yB = yT + loopH
  const cxL = cx - 8
  const xL = cxL - loopW / 2
  const RW = 124 * s
  const bxL = cxL - RW / 2, bxR = cxL + RW / 2
  const boxH = 17 * s
  const yBoxTop = yT + 24 * s
  const yBox = yBoxTop + boxH / 2
  const pMin = bxL + 6 * s, pMax = bxR - 6 * s
  const battX = xL + loopW * 0.12
  const swX = xL + loopW * 0.88
  const toPx = (dx, dy) => ({ px: box.x + box.w / 2 + dx * k, py: box.y + box.h / 2 + dy * k })
  return { k, s, swX, yB, bxL, bxR, pMin, pMax, yT, yBox, yBoxTop, toPx, RW, loopW, loopH, battX }
}
const getBox = (pg) => pg.evaluate(() => {
  const cv = document.querySelector('.dm-demo canvas')
  const r = cv.getBoundingClientRect()
  return { x: r.left, y: r.top, w: r.width, h: r.height }
})

async function drag(pg, g, r0, r1) {
  const a = g.toPx(g.pMin + r0 * (g.pMax - g.pMin), g.yBox)
  const b = g.toPx(g.pMin + r1 * (g.pMax - g.pMin), g.yBox)
  await pg.mouse.move(a.px, a.py)
  await pg.mouse.down()
  await pg.mouse.move(b.px, b.py, { steps: 10 })
  await pg.mouse.up()
  await sleep(500)
}

async function run(w, h, tag, mobile) {
  const qaRoot = path.join(__dirname, '..', '.qa-tmp')
  fs.mkdirSync(qaRoot, { recursive: true })
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    userDataDir: path.join(qaRoot, `qa-em-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`),
    args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--disable-extensions'],
  })
  const pg = await browser.newPage()
  const errs = []
  pg.on('pageerror', (e) => errs.push('PAGEERR ' + e.message))
  pg.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()) })
  await pg.setViewport({ width: w, height: h, isMobile: mobile, hasTouch: true, deviceScaleFactor: 2 })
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
  await sleep(1600)

  console.log(`\n===== ${tag} ${w}x${h} =====`)
  console.log(tag, 'tabs:', await tabs(pg))
  console.log(tag, 'idle overflow:', await overflow(pg))
  console.log(tag, 'idle live:', await sideLive(pg), '| pins', await pins(pg))
  await shot(pg, `_em-${tag}-t1-s0-idle.png`)

  const plan = mobile
    ? [
        { step: 0, mid: [1.5, 4.2, 7.6] },
        { step: 1, mid: [1.3, 2.6, 5.4, 8.4] },
        { step: 2, mid: [1.2, 2.2, 3.4, 4.2, 5.0, 5.8, 7.0, 8.4, 11.6] },
        { step: 3, mid: [1.2, 2.6, 4.6, 6.6, 9.0] },
      ]
    : [
        { step: 0, mid: [1.0, 2.3, 3.7, 5.0, 6.5, 8.2] },
        { step: 1, mid: [1.1, 1.6, 2.6, 4.0, 5.2, 6.9, 8.6] },
        { step: 2, mid: [0.8, 1.6, 2.2, 3.2, 4.0, 4.6, 5.4, 6.1, 7.0, 7.8, 8.6, 11.6] },
        { step: 3, mid: [1.0, 2.6, 4.4, 6.2, 7.8, 9.2] },
      ]
  for (const { step, mid } of plan) {
    if (step > 0) console.log(tag, `click step ${step}`, await clickStep(pg, step))
    await sleep(250)
    const ok = await clickPrimary(pg)
    for (let i = 0; i < mid.length; i += 1) {
      const a = await waitCanvas(pg, (c) => c.t >= mid[i])
      await shot(pg, `_em-${tag}-t1-s${step}-a${i + 1}.png`)
      console.log(tag, `s${step} t=${a.t} pins=${a.pins} live |`, await sideLive(pg), '| overflow:', await overflow(pg))
    }
    const fin = await waitCanvas(pg, (c) => c.done)
    await sleep(300)
    console.log(tag, `s${step} done run=${ok} done=${fin && fin.done} t=${fin && fin.t} dur=${DUR[step]} pins=${fin && fin.pins} label="${await primaryLabel(pg)}"`)
    await shot(pg, `_em-${tag}-t1-s${step}-done.png`)
  }

  /* 手动：步② 点开关 → I≈0.27 A / 1 枚；拖到最左 → 0.91 A / 4 枚；点电池换向 → 枚数不变；按钮改匝数/抽芯 */
  if (!mobile || w > h) {
    const box = await getBox(pg)
    const g = geomLR(box)
    console.log(tag, 'geom', JSON.stringify({ k: +g.k.toFixed(3), loopW: g.loopW, loopH: g.loopH, s: +g.s.toFixed(2) }))
    await clickStep(pg, 1)
    await sleep(300)
    const sw = g.toPx(g.swX, g.yB)
    await pg.mouse.click(sw.px, sw.py)
    await sleep(600)
    console.log(tag, 's1 manual ON (期望 I=0.27 A、1 枚) pins=', await pins(pg), '| live |', await sideLive(pg), '| hint:', await manualHint(pg))
    await shot(pg, `_em-${tag}-t1-s1-manual-on.png`)
    await drag(pg, g, 1.0, 0.0)
    console.log(tag, 's1 manual drag→最左 A 端 (期望 I=0.91 A、4 枚) pins=', await pins(pg), '| live |', await sideLive(pg), '| overflow:', await overflow(pg))
    await shot(pg, `_em-${tag}-t1-s1-manual-max.png`)
    const bt = g.toPx(g.battX, g.yB)
    await pg.mouse.click(bt.px, bt.py)
    await sleep(600)
    console.log(tag, 's1 manual 换向 (期望枚数仍 4、N/S 互换) pins=', await pins(pg), '| live |', await sideLive(pg))
    await shot(pg, `_em-${tag}-t1-s1-manual-rev.png`)
    await pg.mouse.click(sw.px, sw.py)
    await sleep(500)
    console.log(tag, 's1 manual OFF (期望 0 枚、针落下) pins=', await pins(pg), '| live |', await sideLive(pg))
    await shot(pg, `_em-${tag}-t1-s1-manual-off.png`)

    /* 面板按钮：匝数 / 抽铁芯（等价于 Tab2 的 Shift 单击 / 双击） */
    await clickStep(pg, 2)
    await sleep(300)
    await clickCtrl(pg, 'turns-20')
    await drag(pg, g, 1.0, 0.0)
    console.log(tag, 's2 按钮 20 匝 + A 端 (期望 I≈0.67 A、4 枚) pins=', await pins(pg), '| live |', await sideLive(pg))
    await shot(pg, `_em-${tag}-t1-s2-btn-20turns.png`)
    await clickCtrl(pg, 'core')
    await sleep(400)
    console.log(tag, 's2 按钮 抽铁芯 (期望 1 枚) pins=', await pins(pg), '| live |', await sideLive(pg))
    await shot(pg, `_em-${tag}-t1-s2-btn-nocore.png`)
    await clickCtrl(pg, 'turns-5')
    console.log(tag, 's2 按钮 5 匝 (期望仍 0 枚级别，磁性骤减) pins=', await pins(pg))
    await clickCtrl(pg, 'core')
    await sleep(300)

    /* 切步骤恢复自动 */
    await clickStep(pg, 3)
    await clickStep(pg, 1)
    await sleep(400)
    console.log(tag, 's1 after switch step pins=', await pins(pg), '| hint:', await manualHint(pg))
    console.log(tag, 'primary click', await clickPrimary(pg))
    const rb = await waitCanvas(pg, (c) => c.t >= 1.4)
    await sleep(200)
    console.log(tag, 's1 auto replay t=', rb.t, 'pins=', rb.pins, '| live |', await sideLive(pg))
  }

  /* Tab2：自己动手（1:1 实物；开工体检：器材栏正名 + 电磁铁口径 + hint 落到本课） */
  console.log(tag, 'tab2', await clickTab(pg, 1))
  await sleep(900)
  console.log(tag, 'tab2 tabs:', await tabs(pg), '| overflow:', await overflow(pg))
  const t2info = await pg.evaluate(() => {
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
  const plain = t2info.names.map((n) => n.replace(/\s+/g, ''))
  console.log(tag, 'tab2 hint:', JSON.stringify(hintTxt.slice(0, 480)))
  console.log(tag, 'tab2 名称正名检查:',
    '小灯泡', plain.some((n) => n.includes('小灯泡')),
    '| 电阻5Ω', plain.some((n) => n.includes('电阻5Ω')),
    '| 电流表', plain.some((n) => n.includes('电流表')),
    '| 灵敏电流计', plain.some((n) => n.includes('灵敏电流计')),
    '| 滑动变阻器', plain.some((n) => n.includes('滑动变阻器')),
    '| 电磁铁', plain.some((n) => n.includes('电磁铁')),
    '| 无「安培表」', !plain.some((n) => n.includes('安培表')))
  console.log(tag, 'tab2 hint 落到本课:', ['3A 柱', '阻值最大处', 'Shift', '铁芯', '对调'].map((k) => `${k}=${hintTxt.includes(k)}`).join(' '))
  await shot(pg, `_em-${tag}-t2-hint.png`)
  const added = await pg.evaluate(() => {
    const btns = [...document.querySelectorAll('.toolbox-list button')]
    const pick = (kw) => btns.find((b) => (b.innerText || '').replace(/\s+/g, '').includes(kw))
    const keys = ['电磁铁', '电池组', '开关', '电流表', '滑动变阻器']
    const res = {}
    for (const k of keys) { const b = pick(k); res[k] = !!b; if (b) b.click() }
    return res
  })
  await sleep(900)
  const compsAfter = await pg.evaluate(() => document.querySelectorAll('.esb-comp').length)
  console.log(tag, 'tab2 add 电磁铁/电池组/开关/电流表/滑变:', JSON.stringify(added), '| comps', t2info.comps, '→', compsAfter, '| overflow:', await overflow(pg))
  await shot(pg, `_em-${tag}-t2.png`)

  console.log(tag, 'ERRORS:', errs.length ? errs.join(' || ') : 'none')
  await browser.close()
}

;(async () => {
  const arg = (process.argv[2] || 'all').toLowerCase()
  if (arg === 'd' || arg === 'all') await run(1280, 800, 'desk', false)
  if (arg === 'ml' || arg === 'all') await run(844, 390, 'm-land', true)
  if (arg === 'mp' || arg === 'all') await run(390, 844, 'm-port', true)
})().catch((e) => { console.error(e); process.exit(1) })
