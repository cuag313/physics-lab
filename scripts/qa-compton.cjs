/* 康普顿散射 —— Tab1 四步演示 + Tab2 自己动手（康普顿散射谱仪实验台）验收截图
 * 桌面 1280×800、手机横屏 844×390
 * 用法：node scripts/qa-compton.cjs [d|m|all]
 */
const puppeteer = require('puppeteer-core')
const os = require('os')
const path = require('path')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const sleep = ms => new Promise(r => setTimeout(r, ms))
const URL = 'http://localhost:5173/physics-lab/?exp=compton'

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
const records = async pg => await pg.evaluate(() => {
  const el = document.querySelector('.res-bench [data-role="records"]')
  return el ? el.innerText.replace(/\n/g, ' / ') : ''
})
const driveLabel = async pg => await pg.evaluate(() => {
  const el = document.querySelector('.res-bench [data-act="drive"]')
  return el ? el.innerText.replace(/\s+/g, ' ').trim() : '-'
})
const sceneLive = async pg => await pg.evaluate(() => {
  const el = document.querySelector('.scene-side')
  if (!el) return ''
  return el.innerText.replace(/\s+/g, ' ').slice(0, 320)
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
  await sleep(340)
  return ok
}

const rewindDisabled = async pg => await pg.evaluate(() => {
  const el = document.querySelector('.res-bench [data-act="rewind"]')
  return el ? el.disabled : null
})

/** 等采集完成（出现 conclusion），返回耗时 ms */
async function waitDone(pg, maxMs = 30000) {
  const t0 = Date.now()
  while (Date.now() - t0 < maxMs) {
    const c = await conclusion(pg)
    if (c) return Date.now() - t0
    await sleep(300)
  }
  return -1
}

async function measure(pg, tag, th, shotName) {
  const ok = await clickSel(pg, `.res-bench [data-theta="${th}"]`)
  console.log(tag, `theta ${th} preset |`, ok, '|', await benchMsg(pg))
  const dr = await clickSel(pg, '.res-bench [data-act="drive"]')
  const dt = await waitDone(pg, 30000)
  console.log(tag, `theta ${th} drive |`, dr, '| done in', dt, 'ms |', await benchMsg(pg))
  console.log(tag, `  conclusion |`, await conclusion(pg))
  await sleep(280)
  if (shotName) await pg.screenshot({ path: shotName })
}

async function run(w, h, tag, mobile) {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', timeout: 180000, protocolTimeout: 240000, userDataDir: path.join(os.tmpdir(), 'compton-qa-prof'), args: ['--no-sandbox', '--no-first-run', '--disable-extensions', '--disable-background-networking'] })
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
  await pg.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await pg.waitForSelector('.scene-tab', { timeout: 60000 })
  await sleep(2200)
  await pg.screenshot({ path: `_compton-${tag}-t1-s0-idle.png` })
  console.log(tag, 's0 idle |', await sceneLive(pg))

  /* ---- Tab1 四步（DUR = 8.0 / 7.6 / 7.6 / 8.0 s，headless rAF 略慢，留余量） ---- */
  console.log(tag, 's0 run', await clickBtn(pg, '▶ 演示：X 射线被石墨散射'))
  await sleep(750)
  await pg.screenshot({ path: `_compton-${tag}-t1-s0-a.png` })
  console.log(tag, 's0 mid-a |', await sceneLive(pg))
  await sleep(1300)
  await pg.screenshot({ path: `_compton-${tag}-t1-s0-b.png` })
  console.log(tag, 's0 mid-b |', await sceneLive(pg))
  await sleep(2600)
  await pg.screenshot({ path: `_compton-${tag}-t1-s0-c.png` })
  console.log(tag, 's0 mid-c |', await sceneLive(pg))
  await sleep(5400)
  console.log(tag, 's0 done |', await sceneLive(pg))
  await pg.screenshot({ path: `_compton-${tag}-t1-s0-done.png` })

  console.log(tag, 'step1', await clickBtn(pg, '② Δλ–θ 曲线'))
  await sleep(500)
  await pg.screenshot({ path: `_compton-${tag}-t1-s1-idle.png` })
  console.log(tag, 's1 run', await clickBtn(pg, '▶ 演示：θ 从 0° 扫到'))
  await sleep(3600)
  await pg.screenshot({ path: `_compton-${tag}-t1-s1-a.png` })
  console.log(tag, 's1 mid |', await sceneLive(pg))
  await sleep(5600)
  console.log(tag, 's1 done |', await sceneLive(pg))
  await pg.screenshot({ path: `_compton-${tag}-t1-s1-done.png` })

  console.log(tag, 'step2', await clickBtn(pg, '③ 能量·动量守恒'))
  await sleep(500)
  await pg.screenshot({ path: `_compton-${tag}-t1-s2-idle.png` })
  console.log(tag, 's2 run', await clickBtn(pg, '▶ 演示：θ = 60° 的能量与动量守恒'))
  await sleep(2200)
  await pg.screenshot({ path: `_compton-${tag}-t1-s2-a.png` })
  console.log(tag, 's2 mid-a |', await sceneLive(pg))
  await sleep(1700)
  await pg.screenshot({ path: `_compton-${tag}-t1-s2-b.png` })
  console.log(tag, 's2 mid-b |', await sceneLive(pg))
  await sleep(5200)
  console.log(tag, 's2 done |', await sceneLive(pg))
  await pg.screenshot({ path: `_compton-${tag}-t1-s2-done.png` })

  console.log(tag, 'step3', await clickBtn(pg, '④ 线性拟合'))
  await sleep(500)
  await pg.screenshot({ path: `_compton-${tag}-t1-s3-idle.png` })
  console.log(tag, 's3 run', await clickBtn(pg, '▶ 演示：逐点测量并过原点拟合'))
  await sleep(2700)
  await pg.screenshot({ path: `_compton-${tag}-t1-s3-a.png` })
  console.log(tag, 's3 mid-a |', await sceneLive(pg))
  await sleep(2500)
  await pg.screenshot({ path: `_compton-${tag}-t1-s3-b.png` })
  console.log(tag, 's3 mid-b |', await sceneLive(pg))
  await sleep(4000)
  console.log(tag, 's3 done |', await sceneLive(pg))
  await pg.screenshot({ path: `_compton-${tag}-t1-s3-done.png` })

  /* ---- Tab2 自己动手 ---- */
  console.log(tag, 'tab2', await clickTab(pg, 1))
  await sleep(800)
  await pg.screenshot({ path: `_compton-${tag}-t2-0-empty.png` })

  const SEL = '.res-canvas canvas'
  console.log(tag, 'out-of-order mca |', await clickPart(pg, 'mca'), '|', await benchMsg(pg))
  await pg.screenshot({ path: `_compton-${tag}-t2-0b-order.png` })
  /* 点画布上亮着的虚线框（① X 射线管 GHOST [-296,30,86,56] → 中心 (-296,30)） */
  const ghostTube = await mapPt(pg, SEL, -296, 30)
  await pg.mouse.click(ghostTube.x, ghostTube.y)
  await sleep(450)
  console.log(tag, 'ghost tube click |', await benchMsg(pg), '| btn:', await pg.$eval('.res-bench [data-act="build"]', e => e.innerText))
  await pg.screenshot({ path: `_compton-${tag}-t2-1-tube.png` })
  await clickSel(pg, '.res-bench [data-act="build"]')
  console.log(tag, 'build target |', await benchMsg(pg))
  await pg.screenshot({ path: `_compton-${tag}-t2-1-target.png` })
  await clickSel(pg, '.res-bench [data-act="build"]')
  console.log(tag, 'build arm |', await benchMsg(pg))
  await pg.screenshot({ path: `_compton-${tag}-t2-1-arm.png` })
  await clickSel(pg, '.res-bench [data-act="build"]')
  await sleep(500)
  console.log(tag, 'build mca |', await benchMsg(pg))
  console.log(tag, 'drive label |', await driveLabel(pg), '| rewind disabled:', await rewindDisabled(pg))
  await pg.screenshot({ path: `_compton-${tag}-t2-2-built.png` })

  /* 滑块 → 60°，检查读数与提示；再回到默认 90° */
  console.log(tag, 'theta 60 slider |', await setRange(pg, 'theta', 60), '|', await benchMsg(pg))
  await pg.screenshot({ path: `_compton-${tag}-t2-2b-theta60.png` })
  console.log(tag, 'theta 90 slider |', await setRange(pg, 'theta', 90), '|', await benchMsg(pg))

  /* 第 1 组：默认 θ = 90° → 采集中截图 + 完成后记录/结论 */
  console.log(tag, 'drive 90 |', await clickSel(pg, '.res-bench [data-act="drive"]'), '|', await benchMsg(pg), '| label:', await driveLabel(pg))
  await sleep(1100)
  await pg.screenshot({ path: `_compton-${tag}-t2-3-run.png` })
  console.log(tag, 'running | label:', await driveLabel(pg), '| rewind disabled:', await rewindDisabled(pg), '|', await benchMsg(pg))
  const dt0 = await waitDone(pg, 30000)
  console.log(tag, 'theta 90 done in', dt0, 'ms |', await benchMsg(pg))
  console.log(tag, '  records |', await records(pg))
  console.log(tag, '  conclusion |', await conclusion(pg))
  await sleep(300)
  await pg.screenshot({ path: `_compton-${tag}-t2-4-done-90.png` })

  /* 第 2–6 组：0°, 30°, 60°, 120°, 180° */
  await measure(pg, tag, 0, `_compton-${tag}-t2-4-done-0.png`)
  await measure(pg, tag, 30, null)
  await measure(pg, tag, 60, `_compton-${tag}-t2-4-done-60.png`)
  await measure(pg, tag, 120, null)
  await measure(pg, tag, 180, `_compton-${tag}-t2-4-done-180.png`)
  console.log(tag, '  records(6) |', await records(pg))

  /* 滑块 → 45° 再采一组，检记录表滚动截断（只保留最近 6 行） */
  console.log(tag, 'theta 45 slider |', await setRange(pg, 'theta', 45), '|', await benchMsg(pg))
  await clickSel(pg, '.res-bench [data-act="drive"]')
  const dtL = await waitDone(pg, 30000)
  console.log(tag, 'theta 45 done in', dtL, 'ms |', await benchMsg(pg))
  console.log(tag, '  conclusion |', await conclusion(pg))
  await sleep(300)
  await pg.screenshot({ path: `_compton-${tag}-t2-4-done-45.png` })

  /* 清空重来（记录保留） */
  await clickSel(pg, '.res-bench [data-act="rewind"]')
  console.log(tag, 'rewound |', await benchMsg(pg), '| label:', await driveLabel(pg), '| rewind disabled:', await rewindDisabled(pg))
  await sleep(300)
  await pg.screenshot({ path: `_compton-${tag}-t2-5-rewound.png` })
  console.log(tag, '  records kept |', await records(pg))

  /* 重置 */
  console.log(tag, 'reset', await clickBtn(pg, '重新开始'))
  await sleep(500)
  console.log(tag, 'after reset:', await benchMsg(pg))
  await pg.screenshot({ path: `_compton-${tag}-t2-6-reset.png` })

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
      benchOverflowY: side ? side.scrollHeight - side.clientHeight : null,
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