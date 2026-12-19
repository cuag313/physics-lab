/* 玻尔氢原子能级与光谱：Tab1 四步演示 + Tab2 自己动手（氢原子光谱观测台 · 光栅分光计）验收截图
 * 桌面 1280×800、手机横屏 844×390
 * 用法：node scripts/qa-bohr.cjs [d|m|all]
 */
const puppeteer = require('puppeteer-core')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const sleep = ms => new Promise(r => setTimeout(r, ms))
const URL = 'http://localhost:5173/physics-lab/?exp=bohr'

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
const thetaVal = async pg => await pg.evaluate(() => {
  const el = document.querySelector('.res-bench .res-slider[data-role="theta"]')
  return el ? el.value : '-'
})
const driveLabel = async pg => await pg.evaluate(() => {
  const el = document.querySelector('.res-bench [data-act="drive"]')
  return el ? el.innerText.replace(/\s+/g, ' ').trim() : '-'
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
  await sleep(300)
  return ok
}

async function run(w, h, tag, mobile) {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] })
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
  await sleep(1800)
  await pg.screenshot({ path: `_bo-${tag}-t1-s0-idle.png` })

  /* ---- Tab1 四步 ---- */
  console.log(tag, 's0 run', await clickBtn(pg, '▶ 演示：氢原子能级'))
  await sleep(1900)
  await pg.screenshot({ path: `_bo-${tag}-t1-s0-a.png` })
  await sleep(5500)
  console.log(tag, 's0 done |', await benchMsg(pg))
  await pg.screenshot({ path: `_bo-${tag}-t1-s0-done.png` })

  console.log(tag, 'step1', await clickBtn(pg, '② 跃迁'))
  await sleep(500)
  await pg.screenshot({ path: `_bo-${tag}-t1-s1-idle.png` })
  console.log(tag, 's1 run', await clickBtn(pg, '▶ 演示：吸收 1.89 eV 光子'))
  await sleep(1700)
  await pg.screenshot({ path: `_bo-${tag}-t1-s1-in.png` })
  await sleep(1300)
  await pg.screenshot({ path: `_bo-${tag}-t1-s1-excited.png` })
  await sleep(1500)
  await pg.screenshot({ path: `_bo-${tag}-t1-s1-out.png` })
  await sleep(3300)
  console.log(tag, 's1 done |', await benchMsg(pg))
  await pg.screenshot({ path: `_bo-${tag}-t1-s1-done.png` })

  console.log(tag, 'step2', await clickBtn(pg, '③ 线系'))
  await sleep(500)
  await pg.screenshot({ path: `_bo-${tag}-t1-s2-idle.png` })
  console.log(tag, 's2 run', await clickBtn(pg, '▶ 演示：三个线系'))
  await sleep(1700)
  await pg.screenshot({ path: `_bo-${tag}-t1-s2-a.png` })
  await sleep(1900)
  await pg.screenshot({ path: `_bo-${tag}-t1-s2-b.png` })
  await sleep(4400)
  console.log(tag, 's2 done |', await benchMsg(pg))
  await pg.screenshot({ path: `_bo-${tag}-t1-s2-done.png` })

  console.log(tag, 'step3', await clickBtn(pg, '④ 光谱'))
  await sleep(500)
  await pg.screenshot({ path: `_bo-${tag}-t1-s3-idle.png` })
  console.log(tag, 's3 run', await clickBtn(pg, '▶ 演示：氢原子线状光谱'))
  await sleep(2700)
  await pg.screenshot({ path: `_bo-${tag}-t1-s3-a.png` })
  await sleep(2600)
  await pg.screenshot({ path: `_bo-${tag}-t1-s3-b.png` })
  await sleep(2900)
  console.log(tag, 's3 done |', await benchMsg(pg))
  await pg.screenshot({ path: `_bo-${tag}-t1-s3-done.png` })

  /* ---- Tab2 自己动手 ---- */
  console.log(tag, 'tab2', await clickTab(pg, 1))
  await sleep(800)
  await pg.screenshot({ path: `_bo-${tag}-t2-0-empty.png` })

  const SEL = '.res-canvas canvas'
  console.log(tag, 'p out-of-order power |', await clickPart(pg, 'power'), '|', await benchMsg(pg))
  await pg.screenshot({ path: `_bo-${tag}-t2-0b-order.png` })
  /* 点画布上亮着的虚线框（氢放电管 GHOST [-204,10,70,156] → 中心 (-204,10)）→ 装上氢放电管 */
  const ghostTube = await mapPt(pg, SEL, -204, 10)
  await pg.mouse.click(ghostTube.x, ghostTube.y)
  await sleep(360)
  console.log(tag, 'ghost tube click |', await benchMsg(pg), '| btn:', await pg.$eval('.res-bench [data-act="build"]', e => e.innerText))
  await pg.screenshot({ path: `_bo-${tag}-t2-1-tube.png` })
  await clickSel(pg, '.res-bench [data-act="build"]')
  console.log(tag, 'build power |', await benchMsg(pg))
  await pg.screenshot({ path: `_bo-${tag}-t2-1-power.png` })
  await clickSel(pg, '.res-bench [data-act="build"]')
  console.log(tag, 'build grating |', await benchMsg(pg))
  await pg.screenshot({ path: `_bo-${tag}-t2-1-grating.png` })
  await clickSel(pg, '.res-bench [data-act="build"]')
  await sleep(400)
  console.log(tag, 'build scope |', await benchMsg(pg))
  console.log(tag, 'drive label |', await driveLabel(pg), '| theta =', await thetaVal(pg))
  await pg.screenshot({ path: `_bo-${tag}-t2-1-built.png` })

  /* 自动扫描谱线：10° → 27°，约 9 s（对准 4 条线自动记录，全部找到即停） */
  console.log(tag, 'drive |', await clickSel(pg, '.res-bench [data-act="drive"]'), '|', await benchMsg(pg))
  await sleep(2500)
  console.log(tag, 'scan mid | theta =', await thetaVal(pg), '|', await benchMsg(pg))
  await pg.screenshot({ path: `_bo-${tag}-t2-2-scan-mid.png` })
  await sleep(5400)
  console.log(tag, 'scan done? | theta =', await thetaVal(pg), '|', await benchMsg(pg))
  console.log(tag, 'records |', await records(pg))
  console.log(tag, 'conclusion |', await conclusion(pg))
  console.log(tag, 'drive label |', await driveLabel(pg))
  await pg.screenshot({ path: `_bo-${tag}-t2-2-done.png` })

  /* 再扫一次 → 暂停 → 回到起点 */
  await clickSel(pg, '.res-bench [data-act="drive"]')
  await sleep(1400)
  console.log(tag, 'rescan mid | theta =', await thetaVal(pg), '|', await benchMsg(pg))
  await clickSel(pg, '.res-bench [data-act="drive"]')
  console.log(tag, 'paused |', await benchMsg(pg))
  await pg.screenshot({ path: `_bo-${tag}-t2-3-paused.png` })
  await clickSel(pg, '.res-bench [data-act="rewind"]')
  console.log(tag, 'rewind | theta =', await thetaVal(pg), '|', await benchMsg(pg))
  await pg.screenshot({ path: `_bo-${tag}-t2-3-rewound.png` })

  /* 手动滑块逐条对准 */
  for (const [th, note] of [[16.9, 'Hβ'], [27, 'none'], [15.1, 'Hγ'], [14.2, 'Hδ'], [23.2, 'Hα']]) {
    await setRange(pg, 'theta', th)
    console.log(tag, `theta ${th} (${note}) |`, await benchMsg(pg))
    console.log(tag, '  records |', await records(pg))
    if (note === 'Hβ') await pg.screenshot({ path: `_bo-${tag}-t2-4-hb.png` })
    if (note === 'none') await pg.screenshot({ path: `_bo-${tag}-t2-4-dark.png` })
  }
  console.log(tag, 'conclusion |', await conclusion(pg))
  await pg.screenshot({ path: `_bo-${tag}-t2-4-all-done.png` })

  /* 重置 */
  console.log(tag, 'reset', await clickBtn(pg, '重新开始'))
  await sleep(500)
  console.log(tag, 'after reset:', await benchMsg(pg))
  await pg.screenshot({ path: `_bo-${tag}-t2-5-reset.png` })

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