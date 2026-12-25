/* 电表改装与校准 meterConversion 第 21 项 QA（电学 21/32）
 * 桌面 1280×800 / 手机横屏 844×390 / 手机竖屏 390×844
 * 用法：node scripts/qa-elec-meterConversion.cjs [d|ml|mp|all]
 * 端口：QA_PORT（默认 4173；被占用时预览会顺延，用 QA_PORT 指过去）
 *
 * Tab2 口径（v2，2026-12-25 返修改为 NB 1:1 实拍件 + 拖动装配）：
 *   · 器材靠 DOM 器材区的 [data-install] 拖动/点击装到台面虚框；
 *   · 台切换 [data-bench-btn]、量程 [data-range]、合闸/记录/一键五点/清空 [data-act]；
 *   · 状态只读隐藏节点 [data-role="mc-status"]（串：电表 档位 台面 n/6 合闸 …）；
 *   · 虚框落点从画布 dataset.slots 读（组件每帧写的 CSS px 坐标）。
 */
const puppeteer = require('puppeteer-core')
const path = require('path')

const CHROME = process.env.QA_BROWSER || 'C:\\Users\\think\\.cache\\puppeteer\\chrome\\win64-152.0.7977.42\\chrome-win64\\chrome.exe'
const PORT = process.env.QA_PORT || '4173'
const URL = `http://localhost:${PORT}/physics-lab/?exp=meterConversion&t=${Date.now()}`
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
const status = (pg) => pg.evaluate(() => {
  const el = document.querySelector('[data-role="mc-status"]')
  return el ? el.innerText.replace(/\s+/g, ' ').trim() || '(empty)' : '(no status)'
})
const slots = (pg) => pg.evaluate(() => {
  const c = document.querySelector('canvas')
  if (!c) return null
  const r = c.getBoundingClientRect()
  return { x: r.x, y: r.y, s: JSON.parse(c.dataset.slots || 'null') }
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
/* 装一件：只有 palNo 还没打 ✓ 才点（已装的再点是取下） */
const installKey = async (pg, key) => {
  const hit = await pg.evaluate((q) => {
    const el = document.querySelector(`[data-install="${q}"]`)
    if (!el) return false
    const no = el.querySelector('span')
    if (no && no.textContent.trim() === '✓') return false
    el.click()
    return true
  }, key)
  await sleep(150)
  return hit
}
const installAll = async (pg) => {
  const s = (await slots(pg)) || {}
  let n = 0
  for (const k of Object.keys(s.s || {})) if (await installKey(pg, k)) n += 1
  return n
}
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
      ? (live.match(/标准 [\d.]+ A[ /·]+改装 [\d.]+ A/) || ['(no read)'])[0]
      : (live.match(/Ig[^A-Z]{0,24}|R内[^A-Z]{0,20}|RV[^A-Z]{0,20}/) || ['(step ok)'])[0]
    out.push(`${tag} s${i} step=${s} play=${p} ${key}`)
    await shot(pg, `_qa-mc-${tag}-s${i}.png`)
  }
  /* Tab2：器材区 → 台面（拖动 / 点击装配）→ 合闸 → 一键五点 → 切电压表台 */
  await pg.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('自己动手'))
    if (b) b.click()
  })
  await sleep(1000)
  if (vp.height > vp.width) {
    /* 竖屏是框架整体旋转后的视图，canvas 的屏幕坐标不可靠：只验版面无溢出/无报错，交互在横屏档验 */
    out.push(`${tag} t2 skipped (portrait 旋转视图，交互在 844×390 验)`)
    await shot(pg, `_qa-mc-${tag}-t2.png`)
    out.push(`${tag} ERRORS ${errs.length ? errs.slice(0, 3).join(' | ') : 'none'}`)
    await pg.close()
    return out
  }
  const before = await status(pg)
  const S = await slots(pg)
  /* 真拖一件：palette → 台面同名虚框（验证拖动链路，不是只验点击） */
  let dragOk = 'skip'
  if (S && S.s && S.s.batt) {
    const btn = await pg.evaluate(() => {
      const el = document.querySelector('[data-install="batt"]')
      if (!el) return null
      const r = el.getBoundingClientRect()
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
    })
    if (btn) {
      await pg.mouse.move(btn.x, btn.y)
      await pg.mouse.down()
      await sleep(80)
      await pg.mouse.move(btn.x + 14, btn.y + 8, { steps: 4 })
      await pg.mouse.move(S.x + S.s.batt[0], S.y + S.s.batt[1], { steps: 12 })
      await sleep(120)
      await pg.mouse.up()
      await sleep(600)
      dragOk = await status(pg)
    }
  }
  const n = await installAll(pg)
  await sleep(300)
  const installed = await status(pg)
  await clickSel(pg, '[data-act="switch"]')
  await clickSel(pg, '[data-act="record"]')
  await sleep(250)
  const closed = await status(pg)
  await clickSel(pg, '[data-act="auto"]')
  await sleep(450)
  const auto = await status(pg)
  out.push(`${tag} t2 before='${before}' drag='${dragOk}' +${n}件 installed='${installed}' closed='${closed}' auto='${auto}'`)
  await shot(pg, `_qa-mc-${tag}-t2.png`)
  /* 电压表台：换台 → 装齐 → 1 V 档 → 合闸 → 一键五点 */
  await clickSel(pg, '[data-bench-btn="volt"]')
  await sleep(450)
  const n2 = await installAll(pg)
  await clickSel(pg, '[data-range="0"]')
  await clickSel(pg, '[data-act="switch"]')
  await clickSel(pg, '[data-act="auto"]')
  await sleep(500)
  out.push(`${tag} volt +${n2}件 '${await status(pg)}'`)
  out.push(`${tag} overflow2 ${await overflow(pg)}`)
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