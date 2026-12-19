/* 密立根油滴实验 —— Tab1 四步演示 + Tab2 自己动手（密立根油滴实验台）验收截图
 * 桌面 1280×800、手机横屏 844×390
 * 用法：node scripts/qa-millikan.cjs [d|m|all]
 */
const puppeteer = require('puppeteer-core')
const os = require('os')
const path = require('path')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const sleep = ms => new Promise(r => setTimeout(r, ms))
const URL = 'http://localhost:5173/physics-lab/?exp=millikan'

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
  await sleep(280)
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
  return el ? (el.disabled ? '[禁用] ' : '') + el.innerText.replace(/\s+/g, ' ').trim() : '-'
})
const rewindDisabled = async pg => await pg.evaluate(() => {
  const el = document.querySelector('.res-bench [data-act="rewind"]')
  return el ? el.disabled : null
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
    if (!input || input.disabled) return false
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
    setter.call(input, String(v))
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
    return true
  }, role, val)
  await sleep(360)
  return ok
}

/** 等某颗油滴测完（出现 conclusion），返回耗时 ms */
async function waitDone(pg, maxMs = 30000) {
  const t0 = Date.now()
  while (Date.now() - t0 < maxMs) {
    const c = await conclusion(pg)
    if (c) return Date.now() - t0
    await sleep(300)
  }
  return -1
}

/** 选下一颗油滴 → 拖电压滑块到它的平衡电压 → 断电测下落 */
async function measureDrop(pg, tag, key, ub, shotName) {
  const pick = await clickSel(pg, '.res-bench [data-act="pick"]')
  const sl = await setRange(pg, 'u', ub)
  console.log(tag, `drop ${key} pick |`, pick, '| slider', ub, '|', sl, '|', await benchMsg(pg), '| drive:', await driveLabel(pg))
  const dr = await clickSel(pg, '.res-bench [data-act="drive"]')
  const dt = await waitDone(pg, 30000)
  console.log(tag, `drop ${key} drive |`, dr, '| done in', dt, 'ms |', await benchMsg(pg))
  console.log(tag, '  conclusion |', await conclusion(pg))
  await sleep(280)
  if (shotName) await pg.screenshot({ path: shotName })
}

async function run(w, h, tag, mobile) {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', timeout: 180000, protocolTimeout: 240000, userDataDir: path.join(os.tmpdir(), 'millikan-qa-prof'), args: ['--no-sandbox', '--no-first-run', '--disable-extensions', '--disable-background-networking'] })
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
  await pg.screenshot({ path: `_millikan-${tag}-t1-s0-idle.png` })
  console.log(tag, 's0 idle |', await sceneLive(pg))

  /* ---- Tab1 四步（DUR = 8.4 / 8.4 / 8.8 / 8.6 s，headless rAF 略慢，留余量） ---- */
  console.log(tag, 's0 run', await clickBtn(pg, '▶ 演示：加电压使油滴平衡'))
  await sleep(900)
  await pg.screenshot({ path: `_millikan-${tag}-t1-s0-a.png` })
  console.log(tag, 's0 mid-a |', await sceneLive(pg))
  await sleep(1600)
  await pg.screenshot({ path: `_millikan-${tag}-t1-s0-b.png` })
  console.log(tag, 's0 mid-b |', await sceneLive(pg))
  await sleep(2200)
  await pg.screenshot({ path: `_millikan-${tag}-t1-s0-c.png` })
  console.log(tag, 's0 mid-c |', await sceneLive(pg))
  await sleep(5000)
  console.log(tag, 's0 done |', await sceneLive(pg))
  await pg.screenshot({ path: `_millikan-${tag}-t1-s0-done.png` })

  console.log(tag, 'step1', await clickBtn(pg, '② 断电测 v_f'))
  await sleep(500)
  await pg.screenshot({ path: `_millikan-${tag}-t1-s1-idle.png` })
  console.log(tag, 's1 run', await clickBtn(pg, '▶ 演示：断电测油滴匀速下落的 v_f'))
  await sleep(1900)
  await pg.screenshot({ path: `_millikan-${tag}-t1-s1-a.png` })
  console.log(tag, 's1 mid-a |', await sceneLive(pg))
  await sleep(5200)
  await pg.screenshot({ path: `_millikan-${tag}-t1-s1-b.png` })
  console.log(tag, 's1 mid-b |', await sceneLive(pg))
  await sleep(2500)
  console.log(tag, 's1 done |', await sceneLive(pg))
  await pg.screenshot({ path: `_millikan-${tag}-t1-s1-done.png` })

  console.log(tag, 'step2', await clickBtn(pg, '③ 求电荷 q'))
  await sleep(500)
  await pg.screenshot({ path: `_millikan-${tag}-t1-s2-idle.png` })
  console.log(tag, 's2 run', await clickBtn(pg, '▶ 演示：测 6 颗油滴的电荷 q'))
  await sleep(1700)
  await pg.screenshot({ path: `_millikan-${tag}-t1-s2-a.png` })
  console.log(tag, 's2 mid-a |', await sceneLive(pg))
  await sleep(2700)
  await pg.screenshot({ path: `_millikan-${tag}-t1-s2-b.png` })
  console.log(tag, 's2 mid-b |', await sceneLive(pg))
  await sleep(2200)
  await pg.screenshot({ path: `_millikan-${tag}-t1-s2-c.png` })
  console.log(tag, 's2 mid-c |', await sceneLive(pg))
  await sleep(3600)
  console.log(tag, 's2 done |', await sceneLive(pg))
  await pg.screenshot({ path: `_millikan-${tag}-t1-s2-done.png` })

  console.log(tag, 'step3', await clickBtn(pg, '④ 测定 e'))
  await sleep(500)
  await pg.screenshot({ path: `_millikan-${tag}-t1-s3-idle.png` })
  console.log(tag, 's3 run', await clickBtn(pg, '▶ 演示：多颗油滴求平均元电荷 e'))
  await sleep(1900)
  await pg.screenshot({ path: `_millikan-${tag}-t1-s3-a.png` })
  console.log(tag, 's3 mid-a |', await sceneLive(pg))
  await sleep(1700)
  await pg.screenshot({ path: `_millikan-${tag}-t1-s3-b.png` })
  console.log(tag, 's3 mid-b |', await sceneLive(pg))
  await sleep(2300)
  await pg.screenshot({ path: `_millikan-${tag}-t1-s3-c.png` })
  console.log(tag, 's3 mid-c |', await sceneLive(pg))
  await sleep(4000)
  console.log(tag, 's3 done |', await sceneLive(pg))
  await pg.screenshot({ path: `_millikan-${tag}-t1-s3-done.png` })

  /* ---- Tab2 自己动手 ---- */
  console.log(tag, 'tab2', await clickTab(pg, 1))
  await sleep(800)
  await pg.screenshot({ path: `_millikan-${tag}-t2-0-empty.png` })

  const SEL = '.res-canvas canvas'
  console.log(tag, 'out-of-order hv |', await clickPart(pg, 'hv'), '|', await benchMsg(pg))
  await pg.screenshot({ path: `_millikan-${tag}-t2-0b-order.png` })
  /* 点画布上亮着的虚线框（① 油滴喷雾器 GHOST [-278,0,112,96] → 中心 (-278,0)） */
  const ghostSpray = await mapPt(pg, SEL, -278, 0)
  await pg.mouse.click(ghostSpray.x, ghostSpray.y)
  await sleep(450)
  console.log(tag, 'ghost spray click |', await benchMsg(pg), '| btn:', await pg.$eval('.res-bench [data-act="build"]', e => e.innerText))
  await pg.screenshot({ path: `_millikan-${tag}-t2-1-spray.png` })
  await clickSel(pg, '.res-bench [data-act="build"]')
  console.log(tag, 'build chamber |', await benchMsg(pg))
  await pg.screenshot({ path: `_millikan-${tag}-t2-1-chamber.png` })
  await clickSel(pg, '.res-bench [data-act="build"]')
  console.log(tag, 'build scope |', await benchMsg(pg))
  await pg.screenshot({ path: `_millikan-${tag}-t2-1-scope.png` })
  await clickSel(pg, '.res-bench [data-act="build"]')
  await sleep(500)
  console.log(tag, 'build hv |', await benchMsg(pg))
  console.log(tag, 'drive label |', await driveLabel(pg), '| rewind disabled:', await rewindDisabled(pg))
  await pg.screenshot({ path: `_millikan-${tag}-t2-2-built.png` })

  /* 喷入油滴 */
  console.log(tag, 'spray |', await clickSel(pg, '.res-bench [data-act="spray"]'), '|', await benchMsg(pg), '| drive:', await driveLabel(pg))
  await sleep(500)
  await pg.screenshot({ path: `_millikan-${tag}-t2-2b-sprayed.png` })

  /* 第 1 颗：油滴 A（平衡电压 240 V） */
  console.log(tag, 'pick A |', await clickSel(pg, '.res-bench [data-act="pick"]'), '|', await benchMsg(pg))
  console.log(tag, 'drive after pick (expect disabled) |', await driveLabel(pg))
  /* 细调按钮：+0.5 V × 3 → −0.5 V × 1 ⇒ U = 1.0 V */
  for (let i = 0; i < 3; i++) await clickSel(pg, '.res-bench [data-act="u-up"]')
  await clickSel(pg, '.res-bench [data-act="u-down"]')
  const uFine = await pg.evaluate(() => document.querySelector('.res-bench [data-role="u"]')?.value)
  console.log(tag, 'fine u-up×3 u-down×1 → U =', uFine, '| drive:', await driveLabel(pg))
  console.log(tag, 'u 240 |', await setRange(pg, 'u', 240), '|', await benchMsg(pg), '| drive:', await driveLabel(pg))
  await pg.screenshot({ path: `_millikan-${tag}-t2-3-A-balanced.png` })
  console.log(tag, 'drive A |', await clickSel(pg, '.res-bench [data-act="drive"]'), '|', await benchMsg(pg), '| label:', await driveLabel(pg))
  await sleep(900)
  await pg.screenshot({ path: `_millikan-${tag}-t2-3b-A-run.png` })
  console.log(tag, 'A running | label:', await driveLabel(pg), '| rewind disabled:', await rewindDisabled(pg), '|', await benchMsg(pg))
  const dtA = await waitDone(pg, 30000)
  console.log(tag, 'A done in', dtA, 'ms |', await benchMsg(pg))
  console.log(tag, '  records |', await records(pg))
  console.log(tag, '  conclusion |', await conclusion(pg))
  await sleep(300)
  await pg.screenshot({ path: `_millikan-${tag}-t2-4-A-done.png` })

  /* 第 2–6 颗：B 180 V、C 150 V、D 90 V、E 360 V、F 200 V */
  await measureDrop(pg, tag, 'B', 180, null)
  await measureDrop(pg, tag, 'C', 150, `_millikan-${tag}-t2-4-C-done.png`)
  await measureDrop(pg, tag, 'D', 90, null)
  await measureDrop(pg, tag, 'E', 360, `_millikan-${tag}-t2-4-E-done.png`)
  await measureDrop(pg, tag, 'F', 200, `_millikan-${tag}-t2-4-F-done.png`)
  console.log(tag, '  records(6) |', await records(pg))

  /* 调压测试：U = 0，油滴 F 应重新下落 */
  console.log(tag, 'u 0 |', await setRange(pg, 'u', 0), '|', await benchMsg(pg), '| drive:', await driveLabel(pg))
  await sleep(500)
  await pg.screenshot({ path: `_millikan-${tag}-t2-4b-u0-fall.png` })

  /* 清空重来（记录保留） */
  await clickSel(pg, '.res-bench [data-act="rewind"]')
  console.log(tag, 'rewound |', await benchMsg(pg), '| label:', await driveLabel(pg))
  await sleep(300)
  await pg.screenshot({ path: `_millikan-${tag}-t2-5-rewound.png` })

  /* 重置 */
  console.log(tag, 'reset', await clickBtn(pg, '重新开始'))
  await sleep(500)
  console.log(tag, 'after reset:', await benchMsg(pg))
  await pg.screenshot({ path: `_millikan-${tag}-t2-6-reset.png` })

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