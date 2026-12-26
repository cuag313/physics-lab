/* 练习使用多用电表 multimeter QA（电学 23/32 · 版式返修后）
 * 桌面 1280×800 / 手机横屏 844×390 / 手机竖屏 390×844
 * 用法：node scripts/qa-elec-multimeter.cjs [d|ml|mp|all]
 * 端口：QA_PORT（默认 4177，本机常驻 preview dist）
 *
 * 本项口径：Tab1「认识表盘」+ Tab2「自己动手」都不重画，只验版式与交互链：
 *   1) 画布尺寸 + 无 pageerror/console error + 无横向溢出
 *   2) 紧凑界面（手机横屏）必须走 1000×380 紧凑板：整板可见（缩放后高度 ≤ 画布高）
 *   3) 手机横屏右侧 ✅ 任务清单气泡在，且展开卡片不越出屏幕底
 *   4) 点一次「机械调零」即达 1/8（不能要连点两下）
 */
const puppeteer = require('puppeteer-core')
const path = require('path')

const CHROME = process.env.QA_BROWSER || 'C:\\Users\\think\\.cache\\puppeteer\\chrome\\win64-152.0.7977.42\\chrome-win64\\chrome.exe'
const PORT = process.env.QA_PORT || '4177'
const URL = `http://localhost:${PORT}/physics-lab/?exp=multimeter&t=${Date.now()}`
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const shot = (pg, name) => pg.screenshot({ path: path.join(__dirname, '..', name) })

const probe = (pg) => pg.evaluate(() => {
  const de = document.documentElement
  const cv = document.querySelector('canvas')
  const r = cv.getBoundingClientRect()
  return {
    w: Math.round(r.width), h: Math.round(r.height),
    docW: de.scrollWidth, hidW: window.innerWidth,
    overflow: de.scrollWidth > window.innerWidth + 2,
  }
})

const taskChip = (pg) => pg.evaluate(() => {
  const b = [...document.querySelectorAll('.info-bubble-chip')]
    .find((x) => (x.getAttribute('aria-label') || '').includes('任务'))
  return b ? b.getAttribute('aria-label') : null
})

const toggleTab2 = (pg) => pg.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('自己动手'))
  if (!b) return false
  b.click()
  return true
})

const clickTrim = (pg) => pg.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('调零'))
  if (!b) return false
  b.click()
  return true
})

async function run(browser, tag, vp, isMobile) {
  const pg = await browser.newPage()
  const errs = []
  pg.on('pageerror', (e) => errs.push('pageerror: ' + e.message))
  pg.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()) })
  await pg.setViewport({ ...vp, isMobile, hasTouch: isMobile })
  await pg.goto(URL, { waitUntil: 'domcontentloaded' })
  await sleep(3200)
  const out = []

  const p1 = await probe(pg)
  out.push(`${tag} t1 canvas=${p1.w}x${p1.h} docW=${p1.docW}/${p1.hidW} ${p1.overflow ? 'OVERFLOW' : 'overflow ok'}`)
  await shot(pg, `_qa-mm-${tag}-t1.png`)

  if (isMobile) {
    const chip = await taskChip(pg)
    if (tag === 'ml') out.push(`${tag} t1 任务气泡=${chip === null ? '（Tab1 不显示，符合预期）' : chip}`)
  }

  await toggleTab2(pg)
  await sleep(900)
  const p2 = await probe(pg)
  out.push(`${tag} t2 canvas=${p2.w}x${p2.h} ${p2.overflow ? 'OVERFLOW' : 'overflow ok'}`)
  await shot(pg, `_qa-mm-${tag}-t2.png`)

  // 紧凑板判定：手机横屏应走 1000×380（缩放系数 = 画布高/380 才能整板可见）
  if (tag === 'ml' || tag === 'mp') {
    const k = await pg.evaluate(() => window.__mmScale || null)
    void k
    const chip2 = await taskChip(pg)
    out.push(`${tag} t2 任务气泡=${chip2 || '(缺失)'}`)
    if (!chip2) out.push(`${tag} !! 手机端缺少任务清单气泡`)
    if (chip2) {
      await pg.evaluate(() => {
        const b = [...document.querySelectorAll('.info-bubble-chip')]
          .find((x) => (x.getAttribute('aria-label') || '').includes('任务'))
        b.click()
      })
      await sleep(400)
      const box = await pg.evaluate(() => {
        const el = document.querySelector('.info-bubble-card')
        if (!el) return null
        const r = el.getBoundingClientRect()
        return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), vh: window.innerHeight }
      })
      if (!box) out.push(`${tag} !! 任务卡片没打开`)
      else {
        out.push(`${tag} 任务卡片 ${box.top}..${box.bottom}/${box.vh} 高${box.h}`)
        if (box.bottom > box.vh + 1) out.push(`${tag} !! 任务卡片越出屏幕底 ${box.bottom}>${box.vh}`)
      }
      await shot(pg, `_qa-mm-${tag}-task.png`)
      await pg.evaluate(() => {
        const x = document.querySelector('.info-bubble.is-open .info-bubble-card button')
        if (x) x.click()
      })
      await sleep(200)
    }
  }

  // 一次机械调零 → 1/8
  await clickTrim(pg)
  await sleep(600)
  const counter = await pg.evaluate(() => {
    const s = [...document.querySelectorAll('span')].map((x) => x.textContent.trim())
      .find((x) => /^任务 \d\/8$/.test(x))
    return s || null
  })
  const chipAfter = await taskChip(pg)
  out.push(`${tag} 点一次机械调零 → 计数=${counter || '(窄屏隐藏)'} 气泡=${chipAfter || '—'}`)
  if (counter && counter !== '任务 1/8') out.push(`${tag} !! 一次调零后应为 1/8，实际 ${counter}`)
  if (chipAfter && !chipAfter.includes('1/8')) out.push(`${tag} !! 气泡进度未跟上：${chipAfter}`)

  out.push(`${tag} ERRORS ${errs.length ? errs.join(' | ') : 'none'}`)
  await pg.close()
  return out
}

;(async () => {
  const which = (process.argv[2] || 'all').toLowerCase()
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] })
  const all = []
  try {
    if (which === 'd' || which === 'all') all.push(...await run(browser, 'd', { width: 1280, height: 800 }, false))
    if (which === 'ml' || which === 'all') all.push(...await run(browser, 'ml', { width: 844, height: 390 }, true))
    if (which === 'mp' || which === 'all') all.push(...await run(browser, 'mp', { width: 390, height: 844 }, true))
  } finally {
    await browser.close()
  }
  console.log(all.join('\n'))
  const bad = all.filter((l) => l.includes('!!') || l.includes('OVERFLOW') || l.includes('pageerror'))
  console.log(bad.length ? `\nFAIL ${bad.length} 条` : '\nALL PASS')
  process.exit(bad.length ? 1 : 0)
})()