/* 电子双缝干涉（波粒二象性）：Tab1 四步演示 + Tab2 自己动手（电子双缝实验台）验收截图
 * 桌面 1280×800、手机横屏 844×390
 * 用法：node scripts/qa-electronDoubleSlit.cjs [d|m|all]
 */
const puppeteer = require('puppeteer-core')
const os = require('os')
const path = require('path')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const sleep = ms => new Promise(r => setTimeout(r, ms))
const URL = 'http://localhost:5173/physics-lab/?exp=electronDoubleSlit'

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
  await sleep(240)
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
const pathLabel = async pg => await pg.evaluate(() => {
  const el = document.querySelector('.res-bench [data-act="whichpath"]')
  return el ? el.innerText.replace(/\s+/g, ' ').trim() : '-'
})
const sceneLive = async pg => await pg.evaluate(() => {
  const el = document.querySelector('.scene-side')
  if (!el) return ''
  return el.innerText.replace(/\s+/g, ' ').slice(0, 240)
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
  await sleep(320)
  return ok
}

const rewindDisabled = async pg => await pg.evaluate(() => {
  const el = document.querySelector('.res-bench [data-act="rewind"]')
  return el ? el.disabled : null
})

/** 等计时完成（出现 conclusion），返回耗时 ms */
async function waitDone(pg, maxMs = 32000) {
  const t0 = Date.now()
  while (Date.now() - t0 < maxMs) {
    const c = await conclusion(pg)
    if (c) return Date.now() - t0
    await sleep(400)
  }
  return -1
}

async function run(w, h, tag, mobile) {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', timeout: 180000, protocolTimeout: 240000, userDataDir: path.join(os.tmpdir(), 'eds-qa-prof'), args: ['--no-sandbox', '--no-first-run', '--disable-extensions', '--disable-background-networking'] })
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
  await pg.screenshot({ path: `_eds-${tag}-t1-s0-idle.png` })

  /* ---- Tab1 四步 ---- */
  console.log(tag, 's0 run', await clickBtn(pg, '▶ 演示：电子一个一个打屏'))
  await sleep(2500)
  await pg.screenshot({ path: `_eds-${tag}-t1-s0-a.png` })
  console.log(tag, 's0 mid |', await sceneLive(pg))
  await sleep(7500)
  console.log(tag, 's0 done |', await sceneLive(pg))
  await pg.screenshot({ path: `_eds-${tag}-t1-s0-done.png` })

  console.log(tag, 'step1', await clickBtn(pg, '② 波动性'))
  await sleep(500)
  await pg.screenshot({ path: `_eds-${tag}-t1-s1-idle.png` })
  console.log(tag, 's1 run', await clickBtn(pg, '▶ 演示：3000 个电子逐个累积'))
  await sleep(2600)
  await pg.screenshot({ path: `_eds-${tag}-t1-s1-a.png` })
  console.log(tag, 's1 mid |', await sceneLive(pg))
  await sleep(7900)
  console.log(tag, 's1 done |', await sceneLive(pg))
  await pg.screenshot({ path: `_eds-${tag}-t1-s1-done.png` })

  console.log(tag, 'step2', await clickBtn(pg, '③ λ 与 Δy'))
  await sleep(500)
  await pg.screenshot({ path: `_eds-${tag}-t1-s2-idle.png` })
  console.log(tag, 's2 run', await clickBtn(pg, '▶ 演示：U 1000→10000'))
  await sleep(3000)
  await pg.screenshot({ path: `_eds-${tag}-t1-s2-a.png` })
  console.log(tag, 's2 mid |', await sceneLive(pg))
  await sleep(5900)
  console.log(tag, 's2 done |', await sceneLive(pg))
  await pg.screenshot({ path: `_eds-${tag}-t1-s2-done.png` })

  console.log(tag, 'step3', await clickBtn(pg, '④ 路径探测'))
  await sleep(500)
  await pg.screenshot({ path: `_eds-${tag}-t1-s3-idle.png` })
  console.log(tag, 's3 run', await clickBtn(pg, '▶ 演示：不观测（干涉）'))
  await sleep(2600)
  await pg.screenshot({ path: `_eds-${tag}-t1-s3-a.png` })
  console.log(tag, 's3 mid-a |', await sceneLive(pg))
  await sleep(2800)
  await pg.screenshot({ path: `_eds-${tag}-t1-s3-b.png` })
  console.log(tag, 's3 mid-b |', await sceneLive(pg))
  await sleep(4200)
  console.log(tag, 's3 done |', await sceneLive(pg))
  await pg.screenshot({ path: `_eds-${tag}-t1-s3-done.png` })

  /* ---- Tab2 自己动手 ---- */
  console.log(tag, 'tab2', await clickTab(pg, 1))
  await sleep(800)
  await pg.screenshot({ path: `_eds-${tag}-t2-0-empty.png` })

  const SEL = '.res-canvas canvas'
  console.log(tag, 'out-of-order slit |', await clickPart(pg, 'slit'), '|', await benchMsg(pg))
  await pg.screenshot({ path: `_eds-${tag}-t2-0b-order.png` })
  /* 点画布上亮着的虚线框（电子枪 GHOST [-256,8,128,112] → 中心 (-256,8)）→ 装上电子枪 */
  const ghostGun = await mapPt(pg, SEL, -256, 8)
  await pg.mouse.click(ghostGun.x, ghostGun.y)
  await sleep(420)
  console.log(tag, 'ghost gun click |', await benchMsg(pg), '| btn:', await pg.$eval('.res-bench [data-act="build"]', e => e.innerText))
  await pg.screenshot({ path: `_eds-${tag}-t2-1-gun.png` })
  await clickSel(pg, '.res-bench [data-act="build"]')
  console.log(tag, 'build slit |', await benchMsg(pg))
  await pg.screenshot({ path: `_eds-${tag}-t2-1-slit.png` })
  await clickSel(pg, '.res-bench [data-act="build"]')
  console.log(tag, 'build screen |', await benchMsg(pg))
  await pg.screenshot({ path: `_eds-${tag}-t2-1-screen.png` })
  await clickSel(pg, '.res-bench [data-act="build"]')
  await sleep(500)
  console.log(tag, 'build host |', await benchMsg(pg))
  console.log(tag, 'drive label |', await driveLabel(pg), '| rewind disabled:', await rewindDisabled(pg), '|', await pathLabel(pg))
  await pg.screenshot({ path: `_eds-${tag}-t2-1-built.png` })

  /* 换缝距 / 拖电压滑块（空闲态） */
  console.log(tag, 'd=2 |', await clickSel(pg, '.res-bench [data-d="2"]'), '|', await benchMsg(pg))
  await sleep(500)
  await pg.screenshot({ path: `_eds-${tag}-t2-2-d2.png` })
  console.log(tag, 'd=1 |', await clickSel(pg, '.res-bench [data-d="1"]'), '|', await benchMsg(pg))
  console.log(tag, 'slider 10000 |', await setRange(pg, 'voltage', 10000), '|', await benchMsg(pg))
  await sleep(400)
  await pg.screenshot({ path: `_eds-${tag}-t2-2-u10000.png` })
  console.log(tag, 'slider 5000 |', await setRange(pg, 'voltage', 5000), '|', await benchMsg(pg))

  /* 正式：开始发射电子（5000 V，d = 1.0 μm，12 s 慢动累积 3000 个） */
  console.log(tag, 'drive |', await clickSel(pg, '.res-bench [data-act="drive"]'), '|', await benchMsg(pg), '| label:', await driveLabel(pg))
  await sleep(2700)
  await pg.screenshot({ path: `_eds-${tag}-t2-3-run-mid.png` })
  console.log(tag, 'run mid |', await benchMsg(pg), '| rec:', await records(pg))
  /* 中途暂停 → 截图 → 继续 */
  await clickSel(pg, '.res-bench [data-act="drive"]')
  console.log(tag, 'paused |', await benchMsg(pg), '| label:', await driveLabel(pg))
  await pg.screenshot({ path: `_eds-${tag}-t2-3-paused.png` })
  await clickSel(pg, '.res-bench [data-act="drive"]')
  console.log(tag, 'resumed | label:', await driveLabel(pg))
  const dt0 = await waitDone(pg, 32000)
  console.log(tag, 'run done in', dt0, 'ms |', await benchMsg(pg))
  console.log(tag, '  records |', await records(pg))
  console.log(tag, '  conclusion |', await conclusion(pg))
  console.log(tag, '  label |', await driveLabel(pg))
  await sleep(400)
  await pg.screenshot({ path: `_eds-${tag}-t2-4-done.png` })

  /* 第二组：U = 10000 V，d = 1.0 μm */
  console.log(tag, 'slider 10000 |', await setRange(pg, 'voltage', 10000), '|', await benchMsg(pg))
  await clickSel(pg, '.res-bench [data-act="drive"]')
  const dt1 = await waitDone(pg, 32000)
  console.log(tag, 'u10000 done in', dt1, 'ms |', await benchMsg(pg))
  console.log(tag, '  records |', await records(pg))
  await sleep(400)
  await pg.screenshot({ path: `_eds-${tag}-t2-4b-done-u10000.png` })

  /* 第三组：路径探测器 ON（思想实验）→ 条纹消失 */
  console.log(tag, 'whichpath click |', await clickSel(pg, '.res-bench [data-act="whichpath"]'), '|', await pathLabel(pg), '|', await benchMsg(pg))
  await pg.screenshot({ path: `_eds-${tag}-t2-5-path-on.png` })
  await clickSel(pg, '.res-bench [data-act="drive"]')
  await sleep(6000)
  await pg.screenshot({ path: `_eds-${tag}-t2-5b-path-mid.png` })
  console.log(tag, 'path run mid |', await benchMsg(pg))
  const dt2 = await waitDone(pg, 32000)
  console.log(tag, 'path done in', dt2, 'ms |', await benchMsg(pg))
  console.log(tag, '  records |', await records(pg))
  console.log(tag, '  conclusion |', await conclusion(pg))
  await sleep(400)
  await pg.screenshot({ path: `_eds-${tag}-t2-5c-path-done.png` })

  /* 关掉路径探测器 → 条纹恢复；清空重来（记录保留） */
  console.log(tag, 'whichpath off |', await clickSel(pg, '.res-bench [data-act="whichpath"]'), '|', await pathLabel(pg), '|', await benchMsg(pg))
  await pg.screenshot({ path: `_eds-${tag}-t2-5d-path-off.png` })
  await clickSel(pg, '.res-bench [data-act="drive"]')
  await sleep(1200)
  await clickSel(pg, '.res-bench [data-act="rewind"]')
  console.log(tag, 'rewound |', await benchMsg(pg), '| label:', await driveLabel(pg), '| rec:', await records(pg))
  await pg.screenshot({ path: `_eds-${tag}-t2-6-rewound.png` })

  /* 重置 */
  console.log(tag, 'reset', await clickBtn(pg, '重新开始'))
  await sleep(500)
  console.log(tag, 'after reset:', await benchMsg(pg))
  await pg.screenshot({ path: `_eds-${tag}-t2-7-reset.png` })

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