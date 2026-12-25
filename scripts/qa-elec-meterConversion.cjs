/* 电表改装与校准 meterConversion 第 21 项 QA（电学 21/32）
 * 桌面 1280×800 / 手机横屏 844×390 / 手机竖屏 390×844
 * 用法：node scripts/qa-elec-meterConversion.cjs [d|ml|mp|all]
 * 端口：QA_PORT（默认 4173；被占用时预览会顺延，用 QA_PORT 指过去）
 */
const puppeteer = require('puppeteer-core')
const path = require('path')

const CHROME = process.env.QA_BROWSER || 'C:\\Users\\think\\.cache\\puppeteer\\chrome\\win64-152.0.7977.42\\chrome-win64\\chrome.exe'
const PORT = process.env.QA_PORT || '4173'
const URL = `http://localhost:${PORT}/physics-lab/?exp=meterConversion&t=${Date.now()}`
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const shot = (pg, name) => pg.screenshot({ path: path.join(__dirname, '..', name) })

/* 与 MeterConversionScene 的 benchGeom 同式（只用于算点击位置） */
function benchGeom(W, H, compact) {
  const k = Math.max(0.52, Math.min(W / 1000, H / 560))
  const padT = 48 * k
  const padB = 96 * k
  const panelW = compact ? 0 : Math.min(268 * k, W * 0.30)
  const stageW = W - panelW - 16 * k
  const stage = { x: 8 * k, y: padT, w: stageW, h: H - padT - padB }
  const cy = stage.y + stage.h * 0.68
  const zx = stage.x + 12 * k
  const xL = zx + 8 * k
  return {
    k, W, H, stage, cy, xL,
    swX: xL + 148 * k,
    eps: { x: 10 * k, y: H - padB + 18 * k, w: Math.min(240 * k, stageW * 0.55) },
    modeAmp: { x: stage.x + 12 * k + 41 * k, y: stage.y + 14 * k + 11 * k },
    modeVolt: { x: stage.x + 12 * k + 82 * k + 8 * k + 41 * k, y: stage.y + 14 * k + 11 * k },
  }
}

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
const sideText = (pg) => pg.evaluate(() => {
  const el = document.querySelector('.scene-side')
  return el ? el.innerText.replace(/\s+/g, ' ') : '(no side)'
})
const status = (pg) => pg.evaluate(() => { const el = document.querySelector('[data-role="mc-status"]'); return el ? el.innerText.replace(/\s+/g, ' ').trim() || '(empty)' : '(no status)' })
const canvasBox = (pg) => pg.evaluate(() => {
  const c = document.querySelector('canvas')
  if (!c) return null
  return { w: c.clientWidth, h: c.clientHeight }
})
const tapCanvas = async (pg, pt) => {
  await pg.mouse.move(pt.x, pt.y)
  await pg.mouse.down(); await sleep(60); await pg.mouse.up()
  await sleep(450)
}
/* 把 canvas 本地坐标（元素自身 CSS px）映射成屏幕坐标（兼容竖屏整体 rotate） */
const mapLocal = (pg, x, y) => pg.evaluate(([lx, ly]) => {
  const c = document.querySelector('canvas')
  const r = c.getBoundingClientRect()
  const cs = getComputedStyle(c)
  const m = cs.transform && cs.transform !== 'none' ? new DOMMatrix(cs.transform) : new DOMMatrix()
  const dx = lx - c.clientWidth / 2
  const dy = ly - c.clientHeight / 2
  const cx = r.x + r.width / 2
  const cy = r.y + r.height / 2
  return { x: cx + m.a * dx + m.c * dy, y: cy + m.b * dx + m.d * dy }
}, [x, y])
const clickStep = async (pg, i) => {
  const ok = await pg.evaluate((idx) => {
    const el = document.querySelector(`.scene-side [data-step="${idx}"]`) || document.querySelector(`[data-step="${idx}"]`)
    if (!el) return false
    el.click()
    return true
  }, i)
  await sleep(180)
  return ok
}
const clickPrimary = async (pg) => {
  const ok = await pg.evaluate(() => {
    const el = document.querySelector('[data-act="primary"]')
    if (!el || el.disabled) return false
    el.click()
    return true
  })
  await sleep(80)
  return ok
}
const goto = async (pg, url) => { await pg.goto(url, { waitUntil: 'domcontentloaded' }); await sleep(1200) }

async function run(browser, tag, vp, isMobile) {
  const pg = await browser.newPage()
  const errs = []
  pg.on('pageerror', (e) => errs.push('pageerror: ' + e.message))
  pg.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()) })
  await pg.setViewport({ ...vp, isMobile, hasTouch: isMobile })
  await goto(pg, URL)
  const out = []
  out.push(`${tag} overflow ${await overflow(pg)}`)
  out.push(`${tag} live ${await sideText(pg).then((t) => (t.match(/当前读数|标准表（真值）[^\s]*/) || [''])[0] || '(compact)')}`)
  /* Tab1 四步 */
  for (let i = 0; i < 4; i++) {
    const s = await clickStep(pg, i)
    const p = await clickPrimary(pg)
    await sleep(2400)
    const live = await sideText(pg)
    const key = i === 3
      ? (live.match(/标准 [\d.]+ A · 改装 [\d.]+ A/) || ['(no read)'])[0]
      : (live.match(/Ig[^A-Z]{0,24}|R内[^A-Z]{0,20}|RV[^A-Z]{0,20}/) || ['(step ok)'])[0]
    out.push(`${tag} s${i} step=${s} play=${p} ${key}`)
    await shot(pg, `_qa-mc-${tag}-s${i}.png`)
  }
  /* Tab2：合闸 → 一键五点 → 切电压表 */
  await pg.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('自己动手'))
    if (b) b.click()
  })
  await sleep(900)
  const box = await canvasBox(pg)
  const B = benchGeom(box.w, box.h, !!(vp.width < 900 || vp.height < 500))
  const at = (p) => mapLocal(pg, p.x, p.y)
  if (vp.height > vp.width) {
    /* 竖屏是框架整体旋转后的视图，canvas 的屏幕坐标不可靠：只验版面无溢出/无报错，交互在横屏档验 */
    out.push(`${tag} t2 skipped (portrait 旋转视图，交互在 844×390 验)`)
    await shot(pg, `_qa-mc-${tag}-t2.png`)
    out.push(`${tag} ERRORS ${errs.length ? errs.slice(0, 3).join(' | ') : 'none'}`)
    await pg.close()
    return out
  }
  const before = await status(pg)
  await tapCanvas(pg, await at({ x: B.swX, y: B.cy }))
  const closed = await status(pg)
  const auto = { x: B.eps.x + B.eps.w + 66 * B.k + 54.5 * B.k + 8 * B.k + 27 * B.k, y: B.eps.y + 6 * B.k }
  await tapCanvas(pg, await at(auto))
  const after = await status(pg)
  out.push(`${tag} t2 before='${before}' closed='${closed}' after='${after}'`)
  await shot(pg, `_qa-mc-${tag}-t2.png`)
  await tapCanvas(pg, await at(B.modeVolt))
  const volt = await status(pg)
  out.push(`${tag} volt='${volt}'`)
  await sleep(300)
  await shot(pg, `_qa-mc-${tag}-t2v.png`)
  out.push(`${tag} ERRORS ${errs.length ? errs.slice(0, 3).join(' | ') : 'none'}`)
  await pg.close()
  return out
}

;(async () => {
  const which = (process.argv[2] || 'all').toLowerCase()
  const browser = await puppeteer.launch({
    executablePath: CHROME, headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--hide-scrollbars'], defaultViewport: null,
  })
  const lines = []
  if (which === 'd' || which === 'all') lines.push(...(await run(browser, 'd', { width: 1280, height: 800, deviceScaleFactor: 2 }, false)))
  if (which === 'ml' || which === 'all') lines.push(...(await run(browser, 'ml', { width: 844, height: 390, deviceScaleFactor: 2 }, true)))
  if (which === 'mp' || which === 'all') lines.push(...(await run(browser, 'mp', { width: 390, height: 844, deviceScaleFactor: 2 }, true)))
  console.log(lines.join('\n'))
  await browser.close()
})()