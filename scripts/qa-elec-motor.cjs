/* 电动机原理 electricMotor（电学第 11 项）QA：
 * 桌面 1280×800 / 手机横屏 844×390 / 手机竖屏 390×844
 * 用法：node scripts/qa-elec-motor.cjs [d|ml|mp|all]
 *
 * 口径断言（electricMotorModel.js，全部由 CFG 派生）：
 *   Rr = 10 / 5 / 2 / 0 Ω → I = 0.20 / 0.26 / 0.32 / 0.38 A，n = 0.27 / 0.82 / 1.36 / 1.89 r/s；
 *   只反接电源或只对调磁极 → dir 反号；同时改 → dir 不变；拆换向器 → θ → 90° 停住。
 */
const puppeteer = require('puppeteer-core')
const fs = require('fs')
const path = require('path')
const CHROME = process.env.QA_BROWSER || 'C:\\Users\\think\\.cache\\puppeteer\\chrome\\win64-152.0.7977.42\\chrome-win64\\chrome.exe'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const URL = 'http://localhost:4173/physics-lab/?exp=electricMotor'
const DUR = [9.2, 9.8, 8.8, 11.0]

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
  await sleep(450)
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
  return {
    t: parseFloat(cv.getAttribute('data-t') || '0'),
    done: cv.getAttribute('data-done') === '1',
    run: cv.getAttribute('data-run') === '1',
    i: cv.getAttribute('data-i') || '',
    n: cv.getAttribute('data-n') || '',
    rr: cv.getAttribute('data-rr') || '',
    dir: cv.getAttribute('data-dir') || '',
    status: cv.getAttribute('data-status') || '',
  }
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
  const bxL = cxL - RW / 2
  const boxH = 17 * s
  const yBoxTop = yT + 24 * s
  const yBox = yBoxTop + boxH / 2
  const pMin = bxL + 6 * s, pMax = bxL + RW - 6 * s
  const battX = xL + loopW * 0.12
  const swX = xL + loopW * 0.88
  const toPx = (dx, dy) => ({ px: box.x + box.w / 2 + dx * k, py: box.y + box.h / 2 + dy * k })
  return { k, s, swX, yB, bxL, bxR: bxL + RW, pMin, pMax, yT, yBox, yBoxTop, toPx, RW, loopW, loopH, battX }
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
  await sleep(600)
}

async function run(w, h, tag, mobile) {
  const qaRoot = path.join(__dirname, '..', '.qa-tmp')
  fs.mkdirSync(qaRoot, { recursive: true })
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    userDataDir: path.join(qaRoot, `qa-motor-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`),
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
  console.log(tag, 'idle live:', await sideLive(pg), '| canvas', JSON.stringify(await canvasAttr(pg)))
  await shot(pg, `_motor-${tag}-t1-s0-idle.png`)

  const plan = mobile
    ? [
        { step: 0, mid: [1.6, 4.2, 6.8, 8.8] },
        { step: 1, mid: [1.2, 2.6, 5.2, 8.0] },
        { step: 2, mid: [1.2, 2.0, 3.2, 5.2, 8.2] },
        { step: 3, mid: [1.2, 2.4, 4.0, 5.4, 8.2, 10.2] },
      ]
    : [
        { step: 0, mid: [1.0, 2.4, 3.8, 5.2, 6.8, 8.4] },
        { step: 1, mid: [1.0, 1.6, 3.2, 5.4, 8.6] },
        { step: 2, mid: [0.9, 1.6, 2.4, 3.6, 5.4, 8.4] },
        { step: 3, mid: [1.0, 2.0, 3.0, 4.0, 5.2, 7.0, 8.4, 10.4] },
      ]
  for (const { step, mid } of plan) {
    if (step > 0) console.log(tag, `click step ${step}`, await clickStep(pg, step))
    await sleep(250)
    const ok = await clickPrimary(pg)
    for (let i = 0; i < mid.length; i += 1) {
      const a = await waitCanvas(pg, (c) => c.t >= mid[i])
      await shot(pg, `_motor-${tag}-t1-s${step}-a${i + 1}.png`)
      console.log(tag, `s${step} t=${a.t} I=${a.i} n=${a.n} Rr=${a.rr} dir=${a.dir} live |`, await sideLive(pg), '| overflow:', await overflow(pg))
    }
    const fin = await waitCanvas(pg, (c) => c.done)
    await sleep(300)
    const fa = await canvasAttr(pg)
    console.log(tag, `s${step} done run=${ok} done=${fin && fin.done} t=${fin && fin.t} dur=${DUR[step]} I=${fa.i} n=${fa.n} Rr=${fa.rr} dir=${fa.dir} label="${await primaryLabel(pg)}"`)
    await shot(pg, `_motor-${tag}-t1-s${step}-done.png`)
  }

  /* 手动：步② 点开关 → I≈0.20 A / n≈0.27；拖到最左 → I≈0.38 / n≈1.89；点电池换向 → dir 反号；断开 → I=0 */
  if (!mobile || w > h) {
    const box = await getBox(pg)
    const g = geomLR(box)
    console.log(tag, 'geom', JSON.stringify({ k: +g.k.toFixed(3), loopW: g.loopW, loopH: g.loopH, s: +g.s.toFixed(2) }))
    await clickStep(pg, 1)
    await sleep(300)
    const sw = g.toPx(g.swX, g.yB)
    await pg.mouse.click(sw.px, sw.py)
    await sleep(900)
    let a = await canvasAttr(pg)
    console.log(tag, 's1 manual ON (期望 I=0.20、n=0.27) I=', a.i, 'n=', a.n, 'dir=', a.dir, '| live |', await sideLive(pg), '| hint:', await manualHint(pg), '| overflow:', await overflow(pg))
    await shot(pg, `_motor-${tag}-t1-s1-manual-on.png`)
    await drag(pg, g, 1.0, 0.0)
    a = await canvasAttr(pg)
    console.log(tag, 's1 manual drag→最左 A 端 (期望 Rr=0.0、I=0.38、n=1.89) Rr=', a.rr, 'I=', a.i, 'n=', a.n, 'dir=', a.dir, '| live |', await sideLive(pg), '| overflow:', await overflow(pg))
    await shot(pg, `_motor-${tag}-t1-s1-manual-max.png`)
    const bt = g.toPx(g.battX, g.yB)
    await pg.mouse.click(bt.px, bt.py)
    await sleep(700)
    a = await canvasAttr(pg)
    console.log(tag, 's1 manual 点电池换向 (期望 dir 反号、n 反号) I=', a.i, 'n=', a.n, 'dir=', a.dir, '| live |', await sideLive(pg))
    await shot(pg, `_motor-${tag}-t1-s1-manual-rev.png`)
    await pg.mouse.click(sw.px, sw.py)
    await sleep(700)
    a = await canvasAttr(pg)
    console.log(tag, 's1 manual OFF (期望 I=0.00、n=0.00) I=', a.i, 'n=', a.n, 'dir=', a.dir, '| live |', await sideLive(pg))
    await shot(pg, `_motor-${tag}-t1-s1-manual-off.png`)

    /* 面板按钮：拆换向器 / 对调磁极 */
    await clickStep(pg, 1)
    await sleep(300)
    await clickCtrl(pg, 'comm')
    await clickCtrl(pg, 'mag')
    let a2 = await canvasAttr(pg)
    console.log(tag, 's1 按钮 拆换向器+对调磁极: I=', a2.i, 'n=', a2.n, 'dir=', a2.dir, '| hint:', await manualHint(pg))
    await clickCtrl(pg, 'comm')
    await clickCtrl(pg, 'mag')
    await sleep(400)
    console.log(tag, 's1 按钮恢复后 | live |', await sideLive(pg))

    /* 步③ 拆掉换向器：合闸 → 摆到 θ≈90° 停住 */
    await clickStep(pg, 2)
    await sleep(300)
    await pg.mouse.click(sw.px, sw.py)
    await sleep(6500)
    const live3 = await sideLive(pg)
    const a3 = await canvasAttr(pg)
    console.log(tag, 's2 manual 拆换向器合闸 6.5 s 后 (期望 转角≈90°) | live:', live3, '| canvas:', JSON.stringify(a3))
    console.log(tag, 's2 含 90°:', live3.includes('89°') || live3.includes('90°'), '| 状态含 停在/平衡:', /停在|平衡/.test(a3?.status || ''), '|', a3?.status)
    await shot(pg, `_motor-${tag}-t1-s2-manual-nocomm.png`)

    /* 切步骤恢复自动 */
    await clickStep(pg, 3)
    await clickStep(pg, 1)
    await sleep(400)
    console.log(tag, 's1 after switch step hint:', await manualHint(pg))
    console.log(tag, 'primary click', await clickPrimary(pg))
    const rb = await waitCanvas(pg, (c) => c.t >= 2.4)
    await sleep(300)
    console.log(tag, 's1 auto replay t=', rb.t, 'I=', rb.i, 'n=', rb.n, '| live |', await sideLive(pg))
  }

  /* Tab2：自己动手（1:1 实物；开工体检：器材栏正名「开关」+ 电动机口径 + hint 落到本课） */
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
  console.log(tag, 'tab2 hint:', JSON.stringify(hintTxt.slice(0, 520)))
  console.log(tag, 'tab2 名称正名检查:',
    '电动机', plain.some((n) => n.includes('电动机')),
    '| 电池组', plain.some((n) => n.includes('电池组')),
    '| 开关', plain.some((n) => n.includes('开关')),
    '| 电流表', plain.some((n) => n.includes('电流表')),
    '| 滑动变阻器', plain.some((n) => n.includes('滑动变阻器')),
    '| 无「闸刀开关」', !plain.some((n) => n.includes('闸刀开关')))
  console.log(tag, 'tab2 hint 落到本课:', ['0.6 A 柱', '阻值最大处', '一上一下', '反转', '0.21'].map((k) => `${k}=${hintTxt.includes(k)}`).join(' '))
  await shot(pg, `_motor-${tag}-t2-hint.png`)
  const added = await pg.evaluate(() => {
    const btns = [...document.querySelectorAll('.toolbox-list button')]
    const pick = (kw) => btns.find((b) => (b.innerText || '').replace(/\s+/g, '').includes(kw))
    const keys = ['电动机', '电池组', '开关', '电流表', '滑动变阻器']
    const res = {}
    for (const k of keys) { const b = pick(k); res[k] = !!b; if (b) b.click() }
    return res
  })
  await sleep(900)
  const compsAfter = await pg.evaluate(() => document.querySelectorAll('.esb-comp').length)
  console.log(tag, 'tab2 add 电动机/电池组/开关/电流表/滑变:', JSON.stringify(added), '| comps', t2info.comps, '→', compsAfter, '| overflow:', await overflow(pg))
  await shot(pg, `_motor-${tag}-t2.png`)

  console.log(tag, 'ERRORS:', errs.length ? errs.join(' || ') : 'none')
  await browser.close()
}

;(async () => {
  const arg = (process.argv[2] || 'all').toLowerCase()
  if (arg === 'd' || arg === 'all') await run(1280, 800, 'desk', false)
  if (arg === 'ml' || arg === 'all') await run(844, 390, 'm-land', true)
  if (arg === 'mp' || arg === 'all') await run(390, 844, 'm-port', true)
})().catch((e) => { console.error(e); process.exit(1) })