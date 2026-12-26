/* 测绘小灯泡伏安特性曲线 bulbIVCurve QA（电学 22/32）
 * 桌面 1280×800 / 手机横屏 844×390 / 手机竖屏 390×844
 * 用法：node scripts/qa-elec-bulbIVCurve.cjs [d|ml|mp|all]
 * 端口：QA_PORT（默认 4177，本机常驻 preview dist）
 *
 * Tab1 口径：四步暗场 + 右栏六栏 RichText；画布 dataset 暴露 data-u/data-i/data-rec/data-sw/data-done
 * Tab2 口径：本项**只验收、不重画**（限流接法 1:1 实拍件台面，画布内点开关/拖滑片），
 *           所以只验「能进、无报错、无溢出、InfoDock 在、画布够大」，不做重画类断言。
 */
const puppeteer = require('puppeteer-core')
const path = require('path')

const CHROME = process.env.QA_BROWSER || 'C:\\Users\\think\\.cache\\puppeteer\\chrome\\win64-152.0.7977.42\\chrome-win64\\chrome.exe'
const PORT = process.env.QA_PORT || '4177'
const URL = `http://localhost:${PORT}/physics-lab/?exp=bulbIVCurve&t=${Date.now()}`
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
    if (side.scrollWidth > side.clientWidth + 2) out.push(`sideScrollW ${side.scrollWidth}>${side.clientWidth}`)
  }
  const cv = document.querySelector('canvas')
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
const data = (pg) => pg.evaluate(() => {
  const c = document.querySelector('canvas')
  if (!c) return {}
  return { u: c.dataset.u, i: c.dataset.i, rec: c.dataset.rec, sw: c.dataset.sw, done: c.dataset.done, run: c.dataset.run }
})
const clickSel = async (pg, sel) => {
  const ok = await pg.evaluate((q) => {
    const el = document.querySelector(q)
    if (!el) return false
    el.click()
    return true
  }, sel)
  await sleep(160)
  return ok
}
const clickStep = async (pg, i) => {
  const a = await clickSel(pg, `.scene-side [data-step="${i}"]`)
  if (a) return true
  return clickSel(pg, `[data-step="${i}"]`)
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
const goto = async (pg, url) => { await pg.goto(url, { waitUntil: 'domcontentloaded' }); await sleep(3200) }

async function run(browser, tag, vp, isMobile) {
  const pg = await browser.newPage()
  const errs = []
  pg.on('pageerror', (e) => errs.push('pageerror: ' + e.message))
  pg.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()) })
  await pg.setViewport({ ...vp, isMobile, hasTouch: isMobile })
  await goto(pg, URL)
  const out = []
  out.push(`${tag} overflow ${await overflow(pg)}`)

  /* Tab1 四步：每步点步号 → 播放 → 轮询到 done（每步 DUR ≤ 12 s） */
  const keys = [/接入|分压/, /0\.00|限流/, /已记|8/, /8\.3|1\.20|×/]
  for (let i = 0; i < 4; i++) {
    await clickStep(pg, i)
    await sleep(120)
    const p = await clickPrimary(pg)
    let d = {}
    for (let w = 0; w < 32; w++) {
      await sleep(500)
      d = await data(pg)
      if (d.done === '1') break
    }
    const live = await sideText(pg)
    const hit = (live.match(keys[i]) || ['(no read)'])[0]
    out.push(`${tag} s${i} play=${p} done=${d.done} u=${d.u} i=${d.i} rec=${d.rec} sw=${d.sw} live=${hit}`)
    if (i === 1 && d.u && Number(d.u) < 2.5) out.push(`${tag} !! s1 末灯压 ${d.u} V 偏低（应 ≈2.93）`)
    if (i === 2 && d.rec && Number(d.rec) < 8) out.push(`${tag} !! s2 只记到 ${d.rec} 点`)
    if (i === 3) {
      const tail = live.slice(-160)
      out.push(`${tag} s3 tail ${tail}`)
    }
    await shot(pg, `_qa-biv-${tag}-s${i}.png`)
  }
  /* 手动：点开关 + 拖滑片（用画布 dataset 的探针坐标） */
  await clickStep(pg, 1)
  await sleep(300)
  const probe = await pg.evaluate(() => {
    const c = document.querySelector('canvas')
    if (!c) return null
    const r = c.getBoundingClientRect()
    const sp = (c.dataset.swpt || '').split(',').map(Number)
    const rp = (c.dataset.rheopt || '').split(',').map(Number)
    return { x: r.x, y: r.y, sw: sp, rheo: rp }
  })
  if (probe && probe.sw.length === 2) {
    await pg.mouse.click(probe.x + probe.sw[0], probe.y + probe.sw[1])
    await sleep(700)
    const closed = (await data(pg)).sw
    /* 拖滑片：从丝体左端拖到 78% */
    if (probe.rheo.length === 3) {
      const y0 = probe.rheo[1] + 4
      await pg.mouse.move(probe.x + probe.rheo[0] + 4, probe.y + y0)
      await pg.mouse.down()
      await pg.mouse.move(probe.x + probe.rheo[0] + probe.rheo[2] * 0.78, probe.y + y0, { steps: 10 })
      await sleep(120)
      await pg.mouse.up()
      await sleep(500)
    }
    const after = await data(pg)
    out.push(`${tag} manual 开关→${closed} 拖滑片→u=${after.u} i=${after.i} sw=${after.sw}`)
    await shot(pg, `_qa-biv-${tag}-manual.png`)
  }

  /* Tab2：只验收 */
  await pg.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('自己动手'))
    if (b) b.click()
  })
  await sleep(1500)
  const t2 = await pg.evaluate(() => {
    const c = document.querySelector('canvas')
    const r = c ? c.getBoundingClientRect() : null
    const dock = document.querySelector('[data-role="info-dock"], .info-dock')
    return {
      canvas: r ? `${Math.round(r.width)}x${Math.round(r.height)}` : '(none)',
      dock: dock ? dock.innerText.replace(/\s+/g, ' ').slice(0, 40) : '(no dock)',
    }
  })
  out.push(`${tag} t2 canvas=${t2.canvas} dock=${t2.dock}`)
  out.push(`${tag} overflow2 ${await overflow(pg)}`)
  await shot(pg, `_qa-biv-${tag}-t2.png`)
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