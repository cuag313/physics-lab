/* 狭义相对论初步：时间膨胀与长度收缩 —— Tab1 四步演示 + Tab2 自己动手（高速光钟实验台）验收截图
 * 桌面 1280×800、手机横屏 844×390
 * 用法：node scripts/qa-relativity.cjs [d|m|all]
 */
const puppeteer = require('puppeteer-core')
const os = require('os')
const path = require('path')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const sleep = ms => new Promise(r => setTimeout(r, ms))
const URL = 'http://localhost:5173/physics-lab/?exp=relativity'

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
const sceneLive = async pg => await pg.evaluate(() => {
  const el = document.querySelector('.scene-side')
  if (!el) return ''
  return el.innerText.replace(/\s+/g, ' ').slice(0, 300)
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
async function waitDone(pg, maxMs = 45000) {
  const t0 = Date.now()
  while (Date.now() - t0 < maxMs) {
    const c = await conclusion(pg)
    if (c) return Date.now() - t0
    await sleep(400)
  }
  return -1
}

async function run(w, h, tag, mobile) {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', timeout: 180000, protocolTimeout: 240000, userDataDir: path.join(os.tmpdir(), 'rel-qa-prof'), args: ['--no-sandbox', '--no-first-run', '--disable-extensions', '--disable-background-networking'] })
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
  await pg.screenshot({ path: `_rel-${tag}-t1-s0-idle.png` })
  console.log(tag, 's0 idle |', await sceneLive(pg))

  /* ---- Tab1 四步（DUR = 5.6 / 9.6 / 10.0 / 9.2 s，headless rAF 略慢，留余量） ---- */
  console.log(tag, 's0 run', await clickBtn(pg, '▶ 演示：车厢中点闪光'))
  await sleep(1400)
  await pg.screenshot({ path: `_rel-${tag}-t1-s0-a.png` })
  console.log(tag, 's0 mid |', await sceneLive(pg))
  await sleep(6200)
  console.log(tag, 's0 done |', await sceneLive(pg))
  await pg.screenshot({ path: `_rel-${tag}-t1-s0-done.png` })

  console.log(tag, 'step1', await clickBtn(pg, '② 时间膨胀'))
  await sleep(500)
  await pg.screenshot({ path: `_rel-${tag}-t1-s1-idle.png` })
  console.log(tag, 's1 run', await clickBtn(pg, '▶ 演示：光钟舱以 0.8c'))
  await sleep(4400)
  await pg.screenshot({ path: `_rel-${tag}-t1-s1-a.png` })
  console.log(tag, 's1 mid |', await sceneLive(pg))
  await sleep(7800)
  console.log(tag, 's1 done |', await sceneLive(pg))
  await pg.screenshot({ path: `_rel-${tag}-t1-s1-done.png` })

  console.log(tag, 'step2', await clickBtn(pg, '③ 长度收缩'))
  await sleep(500)
  await pg.screenshot({ path: `_rel-${tag}-t1-s2-idle.png` })
  console.log(tag, 's2 run', await clickBtn(pg, '▶ 演示：μ 子穿越'))
  await sleep(4600)
  await pg.screenshot({ path: `_rel-${tag}-t1-s2-a.png` })
  console.log(tag, 's2 mid |', await sceneLive(pg))
  await sleep(7600)
  console.log(tag, 's2 done |', await sceneLive(pg))
  await pg.screenshot({ path: `_rel-${tag}-t1-s2-done.png` })

  console.log(tag, 'step3', await clickBtn(pg, '④ γ 与质能'))
  await sleep(500)
  await pg.screenshot({ path: `_rel-${tag}-t1-s3-idle.png` })
  console.log(tag, 's3 run', await clickBtn(pg, '▶ 演示：β 从 0 扫到'))
  await sleep(3300)
  await pg.screenshot({ path: `_rel-${tag}-t1-s3-a.png` })
  console.log(tag, 's3 mid-a |', await sceneLive(pg))
  await sleep(2800)
  await pg.screenshot({ path: `_rel-${tag}-t1-s3-b.png` })
  console.log(tag, 's3 mid-b |', await sceneLive(pg))
  await sleep(5200)
  console.log(tag, 's3 done |', await sceneLive(pg))
  await pg.screenshot({ path: `_rel-${tag}-t1-s3-done.png` })

  /* ---- Tab2 自己动手 ---- */
  console.log(tag, 'tab2', await clickTab(pg, 1))
  await sleep(800)
  await pg.screenshot({ path: `_rel-${tag}-t2-0-empty.png` })

  const SEL = '.res-canvas canvas'
  console.log(tag, 'out-of-order timer |', await clickPart(pg, 'timer'), '|', await benchMsg(pg))
  await pg.screenshot({ path: `_rel-${tag}-t2-0b-order.png` })
  /* 点画布上亮着的虚线框（① 激光源 GHOST [-286,50,84,30] → 中心 (-286,50)） */
  const ghostLaser = await mapPt(pg, SEL, -286, 50)
  await pg.mouse.click(ghostLaser.x, ghostLaser.y)
  await sleep(450)
  console.log(tag, 'ghost laser click |', await benchMsg(pg), '| btn:', await pg.$eval('.res-bench [data-act="build"]', e => e.innerText))
  await pg.screenshot({ path: `_rel-${tag}-t2-1-laser.png` })
  await clickSel(pg, '.res-bench [data-act="build"]')
  console.log(tag, 'build chamber |', await benchMsg(pg))
  await pg.screenshot({ path: `_rel-${tag}-t2-1-chamber.png` })
  await clickSel(pg, '.res-bench [data-act="build"]')
  console.log(tag, 'build rail |', await benchMsg(pg))
  await pg.screenshot({ path: `_rel-${tag}-t2-1-rail.png` })
  await clickSel(pg, '.res-bench [data-act="build"]')
  await sleep(500)
  console.log(tag, 'build timer |', await benchMsg(pg))
  console.log(tag, 'drive label |', await driveLabel(pg), '| rewind disabled:', await rewindDisabled(pg))
  await pg.screenshot({ path: `_rel-${tag}-t2-2-built.png` })

  /* 滑块 → 0.80c，检查 γ 读数与提示；再回到默认 0.60c */
  console.log(tag, 'beta 0.8 |', await setRange(pg, 'beta', 0.8), '|', await benchMsg(pg))
  await pg.screenshot({ path: `_rel-${tag}-t2-2b-beta08.png` })
  console.log(tag, 'beta 0.6 |', await setRange(pg, 'beta', 0.6), '|', await benchMsg(pg))

  /* 第 1 组：默认 0.60c / h=1.0 m → γ=1.250, Δτ₀=6.67 ns, Δt=8.34 ns, T=4.0 s
     先跑约 0.8 s → 暂停（截图时画面静止，不被截图耗时吃掉）→ 暂停中切到舱内参考系 → 继续 → 等完成 */
  console.log(tag, 'drive |', await clickSel(pg, '.res-bench [data-act="drive"]'), '|', await benchMsg(pg), '| label:', await driveLabel(pg))
  await sleep(650)
  await clickSel(pg, '.res-bench [data-act="drive"]')
  console.log(tag, 'paused |', await benchMsg(pg), '| label:', await driveLabel(pg))
  await pg.screenshot({ path: `_rel-${tag}-t2-3-paused.png` })
  /* 暂停中切到舱内参考系 */
  console.log(tag, 'view ship |', await clickSel(pg, '.res-bench [data-view="ship"]'), '|', await benchMsg(pg))
  await sleep(400)
  await pg.screenshot({ path: `_rel-${tag}-t2-3-ship-paused.png` })
  await clickSel(pg, '.res-bench [data-act="drive"]')
  console.log(tag, 'resumed | label:', await driveLabel(pg))
  const dt0 = await waitDone(pg, 45000)
  console.log(tag, 'b0.60 done in', dt0, 'ms |', await benchMsg(pg))
  console.log(tag, '  records |', await records(pg))
  console.log(tag, '  conclusion |', await conclusion(pg))
  await sleep(300)
  await pg.screenshot({ path: `_rel-${tag}-t2-4-done-b060-ship.png` })
  /* 完成后切回地面参考系（不重置） */
  console.log(tag, 'view lab done |', await clickSel(pg, '.res-bench [data-view="lab"]'))
  await sleep(300)
  await pg.screenshot({ path: `_rel-${tag}-t2-4-done-b060.png` })

  /* 第 2 组：预设 0.80c → γ=1.667, Δt=11.12 ns, T=4.0 s */
  console.log(tag, 'preset 0.8 |', await clickSel(pg, '.res-bench [data-beta="0.8"]'), '|', await benchMsg(pg))
  await clickSel(pg, '.res-bench [data-act="drive"]')
  const dt1 = await waitDone(pg, 45000)
  console.log(tag, 'b0.80 done in', dt1, 'ms |', await benchMsg(pg))
  console.log(tag, '  conclusion |', await conclusion(pg))
  await sleep(400)
  await pg.screenshot({ path: `_rel-${tag}-t2-4b-done-b080.png` })

  /* 第 3 组：0.90c → γ=2.294, Δt=15.30 ns, T=3.67 s */
  console.log(tag, 'preset 0.9 |', await clickSel(pg, '.res-bench [data-beta="0.9"]'))
  await clickSel(pg, '.res-bench [data-act="drive"]')
  const dt2 = await waitDone(pg, 45000)
  console.log(tag, 'b0.90 done in', dt2, 'ms |', await benchMsg(pg))

  /* 第 4 组：0.99c → γ=7.089, Δt=47.29 ns, T=5.67 s（中途截一张运行图：慢动斜线只露出很窄的一段） */
  console.log(tag, 'preset 0.99 |', await clickSel(pg, '.res-bench [data-beta="0.99"]'), '|', await benchMsg(pg))
  await clickSel(pg, '.res-bench [data-act="drive"]')
  await sleep(2300)
  await pg.screenshot({ path: `_rel-${tag}-t2-4c-run-b099.png` })
  const dt3 = await waitDone(pg, 45000)
  console.log(tag, 'b0.99 done in', dt3, 'ms |', await benchMsg(pg))
  console.log(tag, '  records |', await records(pg))
  console.log(tag, '  conclusion |', await conclusion(pg))
  await sleep(400)
  await pg.screenshot({ path: `_rel-${tag}-t2-4c-done-b099.png` })

  /* 第 5 组：镜距 h = 0.5 m（β 仍 0.99c → γ=7.089, Δτ₀=3.34 ns, Δt=23.65 ns） */
  console.log(tag, 'h 0.5 |', await clickSel(pg, '.res-bench [data-h="0.5"]'), '|', await benchMsg(pg))
  await pg.screenshot({ path: `_rel-${tag}-t2-5-h05.png` })
  /* 回到 0.60c（h=0.5 → γ=1.250, Δτ₀=3.34 ns, Δt=4.17 ns, T=2.0 s） */
  console.log(tag, 'preset 0.6 |', await clickSel(pg, '.res-bench [data-beta="0.6"]'), '|', await benchMsg(pg))
  await clickSel(pg, '.res-bench [data-act="drive"]')
  const dt4 = await waitDone(pg, 45000)
  console.log(tag, 'h0.5 b0.60 done in', dt4, 'ms |', await benchMsg(pg))
  console.log(tag, '  conclusion |', await conclusion(pg))
  await sleep(400)
  await pg.screenshot({ path: `_rel-${tag}-t2-5-done-h05.png` })

  /* 第 6 组：镜距 h = 2.0 m（data-h="2"；β 0.60 → γ=1.250, Δτ₀=13.34 ns, Δt=16.68 ns, T=4.0 s, nTicks=2） */
  console.log(tag, 'h 2.0 |', await clickSel(pg, '.res-bench [data-h="2"]'), '|', await benchMsg(pg))
  await sleep(300)
  await pg.screenshot({ path: `_rel-${tag}-t2-5b-h20.png` })
  await clickSel(pg, '.res-bench [data-act="drive"]')
  const dt5 = await waitDone(pg, 45000)
  console.log(tag, 'h2.0 b0.60 done in', dt5, 'ms |', await benchMsg(pg))
  console.log(tag, '  records |', await records(pg))
  console.log(tag, '  conclusion |', await conclusion(pg))
  await sleep(400)
  await pg.screenshot({ path: `_rel-${tag}-t2-5b-done-h20.png` })
  /* 完成后切到舱内参考系（不重置） */
  console.log(tag, 'view ship done |', await clickSel(pg, '.res-bench [data-view="ship"]'), '|', await benchMsg(pg))
  await sleep(400)
  await pg.screenshot({ path: `_rel-${tag}-t2-6-ship-done.png` })

  /* 清空重来（记录保留） */
  await clickSel(pg, '.res-bench [data-act="rewind"]')
  console.log(tag, 'rewound |', await benchMsg(pg), '| label:', await driveLabel(pg), '| rec:', await records(pg))
  await pg.screenshot({ path: `_rel-${tag}-t2-6b-rewound.png` })

  /* 重置 */
  console.log(tag, 'reset', await clickBtn(pg, '重新开始'))
  await sleep(500)
  console.log(tag, 'after reset:', await benchMsg(pg))
  await pg.screenshot({ path: `_rel-${tag}-t2-7-reset.png` })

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