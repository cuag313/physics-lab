/* 多普勒效应：Tab1 四步演示 + Tab2 自己动手（俯视多普勒实验台）验收截图
 * 桌面 1280×800、手机横屏 844×390
 * 用法：node scripts/qa-sound-doppler.cjs [d|m|all]
 */
const puppeteer = require('puppeteer-core')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const sleep = ms => new Promise(r => setTimeout(r, ms))
const URL = 'http://localhost:5173/physics-lab/?exp=soundDoppler'

const clickBtn = async (pg, text) => {
  const ok = await pg.evaluate(t => {
    const want = t.replace(/\s/g, '')
    const el = [...document.querySelectorAll('button')].find(b => b.innerText.replace(/\s/g, '').includes(want) && !b.disabled)
    if (!el) return false
    el.click()
    return true
  }, text)
  await sleep(320)
  return ok
}

const clickSel = async (pg, sel) => {
  const ok = await pg.evaluate(s => {
    const el = document.querySelector(s)
    if (!el || el.disabled) return false
    el.click()
    return true
  }, sel)
  await sleep(260)
  return ok
}

const clickTab = async (pg, nth) => {
  const ok = await pg.evaluate(i => {
    const els = document.querySelectorAll('.scene-tab')
    if (!els[i]) return false
    els[i].click()
    return true
  }, nth)
  await sleep(900)
  return ok
}

const mapPt = async (pg, sel, x, y) => await pg.evaluate((sel, x, y) => {
  const c = document.querySelector(sel)
  if (!c) return null
  const r = c.getBoundingClientRect()
  const k = Math.min(r.width / 720, r.height / 480)
  return { x: r.left + r.width / 2 + x * k, y: r.top + r.height / 2 + y * k }
}, sel, x, y)

const benchMsg = async pg => await pg.evaluate(() => {
  const el = document.querySelector('.res-bench [data-role="status"]')
  return el ? el.innerText.replace(/\n/g, ' / ') : ''
})
const conclusion = async pg => await pg.evaluate(() => {
  const el = document.querySelector('.res-bench [data-role="conclusion"]')
  return el ? el.innerText.replace(/\n/g, ' ') : ''
})

const clickPart = async (pg, key) => {
  const ok = await pg.evaluate(k => {
    const el = document.querySelector(`.res-bench .res-part[data-part="${k}"]`)
    if (!el) return false
    el.click()
    return true
  }, key)
  await sleep(240)
  return ok
}

const setRange = async (pg, role, val) => {
  const ok = await pg.evaluate((role, v) => {
    const input = document.querySelector(`.res-bench [data-role="${role}"]`)
    if (!input) return false
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
    setter.call(input, String(v))
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
    return true
  }, role, val)
  await sleep(280)
  return ok
}

async function run(w, h, tag, mobile) {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] })
  const pg = await browser.newPage()
  const errs = []
  pg.on('pageerror', e => errs.push('PAGEERR ' + e.message))
  pg.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()) })
  await pg.setViewport({ width: w, height: h, isMobile: mobile, hasTouch: true, deviceScaleFactor: 2 })
  if (mobile) {
    /* headless 不会真正把 pointer 变成 coarse，这里补上，让 useCompactUI 走手机紧凑布局（与真机一致） */
    await pg.evaluateOnNewDocument(() => {
      const mm = window.matchMedia.bind(window)
      window.matchMedia = q => {
        if (String(q).includes('pointer: coarse')) {
          const m = mm(q)
          return {
            get matches() { return true },
            media: m.media,
            addEventListener() {}, removeEventListener() {},
            addListener() {}, removeListener() {},
          }
        }
        return mm(q)
      }
    })
  }
  await pg.goto(URL, { waitUntil: 'networkidle2' })
  await sleep(1600)
  await pg.screenshot({ path: `_sdp-${tag}-t1-s0-idle.png` })

  /* ---- Tab1 四步 ---- */
  console.log(tag, 's0 run', await clickBtn(pg, '声源静止 → 同心圆波前'))
  await sleep(1800)
  await pg.screenshot({ path: `_sdp-${tag}-t1-s0-a.png` })
  await sleep(4600)
  await pg.screenshot({ path: `_sdp-${tag}-t1-s0-done.png` })

  console.log(tag, 'step1', await clickBtn(pg, '② 运动'))
  await sleep(400)
  await pg.screenshot({ path: `_sdp-${tag}-t1-s1-idle.png` })
  console.log(tag, 's1 run', await clickBtn(pg, '声源运动 → 前密后疏'))
  await sleep(1700)
  await pg.screenshot({ path: `_sdp-${tag}-t1-s1-a.png` })
  await sleep(1400)
  await pg.screenshot({ path: `_sdp-${tag}-t1-s1-b.png` })
  await sleep(3400)
  await pg.screenshot({ path: `_sdp-${tag}-t1-s1-done.png` })

  console.log(tag, 'step2', await clickBtn(pg, '③ 调速'))
  await sleep(400)
  await pg.screenshot({ path: `_sdp-${tag}-t1-s2-idle.png` })
  console.log(tag, 's2 run', await clickBtn(pg, 'v_s 0 → 120 m/s'))
  await sleep(1600)
  await pg.screenshot({ path: `_sdp-${tag}-t1-s2-a.png` })
  await sleep(1800)
  await pg.screenshot({ path: `_sdp-${tag}-t1-s2-b.png` })
  await sleep(3800)
  await pg.screenshot({ path: `_sdp-${tag}-t1-s2-done.png` })

  console.log(tag, 'step3', await clickBtn(pg, '④ 驶过'))
  await sleep(400)
  await pg.screenshot({ path: `_sdp-${tag}-t1-s3-idle.png` })
  console.log(tag, 's3 run', await clickBtn(pg, '60 m/s 驶过观察者'))
  await sleep(1600)
  await pg.screenshot({ path: `_sdp-${tag}-t1-s3-a.png` })
  await sleep(1700)
  await pg.screenshot({ path: `_sdp-${tag}-t1-s3-b.png` })
  await sleep(3100)
  await pg.screenshot({ path: `_sdp-${tag}-t1-s3-done.png` })

  /* ---- Tab2 自己动手 ---- */
  console.log(tag, 'tab2', await clickTab(pg, 1))
  await sleep(700)
  await pg.screenshot({ path: `_sdp-${tag}-t2-0-empty.png` })

  const SEL = '.res-canvas canvas'
  console.log(tag, 'p out-of-order meter', await clickPart(pg, 'meter'), '|', await benchMsg(pg))
  /* 直接点画布上亮着的滑轨虚线框（中心 0, 0）→ 放上滑轨 */
  const ghostRail = await mapPt(pg, SEL, 0, 0)
  await pg.mouse.click(ghostRail.x, ghostRail.y)
  await sleep(320)
  console.log(tag, 'ghost rail click |', await benchMsg(pg), '| btn:', await pg.$eval('.res-bench [data-act="build"]', e => e.innerText))
  await pg.screenshot({ path: `_sdp-${tag}-t2-1-rail.png` })
  console.log(tag, 'p out-of-order mic', await clickPart(pg, 'mic'), '|', await benchMsg(pg))
  await clickSel(pg, '.res-bench [data-act="build"]')
  console.log(tag, 'build btn cart |', await benchMsg(pg))
  await pg.screenshot({ path: `_sdp-${tag}-t2-1-cart.png` })
  await clickSel(pg, '.res-bench [data-act="build"]')
  await sleep(200)
  console.log(tag, 'build btn mic |', await benchMsg(pg))
  await pg.screenshot({ path: `_sdp-${tag}-t2-1-mic.png` })
  await clickSel(pg, '.res-bench [data-act="build"]')
  await sleep(260)
  console.log(tag, 'build btn meter |', await benchMsg(pg))
  await pg.screenshot({ path: `_sdp-${tag}-t2-1-built.png` })

  /* 默认：f₀ = 500 Hz，v_s = 60 m/s，x_M = 0 → 驶近 605.4 Hz → 经过最近点 500 → 驶离 425.9 Hz */
  console.log(tag, 'default |', await benchMsg(pg))
  await clickSel(pg, '.res-bench [data-act="drive"]')
  await sleep(1400)
  console.log(tag, 'drive approach |', await benchMsg(pg))
  await pg.screenshot({ path: `_sdp-${tag}-t2-2-approach.png` })
  await sleep(2700)
  console.log(tag, 'drive pass |', await benchMsg(pg))
  await pg.screenshot({ path: `_sdp-${tag}-t2-2-pass.png` })
  await sleep(2800)
  console.log(tag, 'drive recede |', await benchMsg(pg))
  await pg.screenshot({ path: `_sdp-${tag}-t2-2-recede.png` })
  await sleep(3400)
  console.log(tag, 'drive done |', await benchMsg(pg))
  console.log(tag, 'conclusion |', await conclusion(pg))
  await pg.screenshot({ path: `_sdp-${tag}-t2-3-done.png` })

  /* 暂停 / 继续 / 回到起点 */
  await clickSel(pg, '.res-bench [data-act="drive"]') // 再驶一次
  await sleep(1200)
  await clickSel(pg, '.res-bench [data-act="drive"]') // 暂停
  console.log(tag, 'paused |', await benchMsg(pg))
  await pg.screenshot({ path: `_sdp-${tag}-t2-4-paused.png` })
  await clickSel(pg, '.res-bench [data-act="rewind"]')
  console.log(tag, 'rewind |', await benchMsg(pg))
  await pg.screenshot({ path: `_sdp-${tag}-t2-4-rewound.png` })

  /* 改参数：x_M = 1.20（右端外侧前方），看曲线整体 > f₀ */
  await setRange(pg, 'micx', 1.2)
  console.log(tag, 'micx 1.2 |', await benchMsg(pg))
  await setRange(pg, 'f0', 800)
  await setRange(pg, 'vs', 120)
  console.log(tag, 'f0 800 vs 120 |', await benchMsg(pg))
  await pg.screenshot({ path: `_sdp-${tag}-t2-5-params.png` })
  await clickSel(pg, '.res-bench [data-act="drive"]')
  await sleep(4400)
  console.log(tag, 'run2 mid |', await benchMsg(pg))
  await pg.screenshot({ path: `_sdp-${tag}-t2-5-run2.png` })
  await sleep(5600)
  console.log(tag, 'run2 done |', await benchMsg(pg))
  console.log(tag, 'conclusion2 |', await conclusion(pg))

  /* 重置 */
  console.log(tag, 'reset', await clickBtn(pg, '重新开始'))
  await sleep(400)
  console.log(tag, 'after reset:', await benchMsg(pg))
  await pg.screenshot({ path: `_sdp-${tag}-t2-6-reset.png` })

  const box = await pg.evaluate(() => {
    const q = s => {
      const e = document.querySelector(s)
      if (!e) return null
      const r = e.getBoundingClientRect()
      return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]
    }
    const side = document.querySelector('.res-bench')
    return {
      canvas: q('.res-canvas canvas'),
      bench: q('.res-bench'),
      overflowX: side ? side.scrollWidth - side.clientWidth : null,
      bodyOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }
  })
  console.log(tag, 'BOX', JSON.stringify(box))
  if (errs.length) console.log(tag, 'ERRORS', errs.join(' ;; '))
  else console.log(tag, 'no console/page errors')
  await browser.close()
}

;(async () => {
  const only = process.argv[2] || 'all'
  if (only !== 'm') await run(1280, 800, 'desk', false)
  if (only !== 'd') await run(844, 390, 'm-land', true)
})().catch(e => { console.error('FAIL', e); process.exit(1) })