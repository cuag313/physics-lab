/* 管内驻波：Tab1 四步演示 + Tab2 自己动手（共鸣管实验台）验收截图
 * 桌面 1280×800、手机横屏 844×390
 * 用法：node scripts/qa-sound-pipe.cjs [d|m|all]
 */
const puppeteer = require('puppeteer-core')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const sleep = ms => new Promise(r => setTimeout(r, ms))
const URL = 'http://localhost:5173/physics-lab/?exp=soundPipe'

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
const tableRows = async pg => await pg.evaluate(() => [...document.querySelectorAll('.res-bench tbody tr')].map(tr => tr.innerText.replace(/\n/g, ' | ')))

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
  await pg.screenshot({ path: `_spp-${tag}-t1-s0-idle.png` })

  /* ---- Tab1 四步 ---- */
  console.log(tag, 's0 run', await clickBtn(pg, '入射声波 + 反射声波 → 驻波'))
  await sleep(1100)
  await pg.screenshot({ path: `_spp-${tag}-t1-s0-a.png` })
  await sleep(1700)
  await pg.screenshot({ path: `_spp-${tag}-t1-s0-b.png` })
  await sleep(4200)
  await pg.screenshot({ path: `_spp-${tag}-t1-s0-done.png` })

  console.log(tag, 'step1', await clickBtn(pg, '② 闭管'))
  await sleep(400)
  await pg.screenshot({ path: `_spp-${tag}-t1-s1-idle.png` })
  console.log(tag, 's1 run', await clickBtn(pg, '闭管：f₁ → f₃ → f₅'))
  await sleep(1200)
  await pg.screenshot({ path: `_spp-${tag}-t1-s1-a.png` })
  await sleep(2400)
  await pg.screenshot({ path: `_spp-${tag}-t1-s1-b.png` })
  await sleep(2400)
  await pg.screenshot({ path: `_spp-${tag}-t1-s1-c.png` })
  await sleep(3000)
  await pg.screenshot({ path: `_spp-${tag}-t1-s1-done.png` })

  console.log(tag, 'step2', await clickBtn(pg, '③ 开管'))
  await sleep(400)
  await pg.screenshot({ path: `_spp-${tag}-t1-s2-idle.png` })
  console.log(tag, 's2 run', await clickBtn(pg, '开管：f₁ → f₂ → f₃ → f₄'))
  await sleep(1200)
  await pg.screenshot({ path: `_spp-${tag}-t1-s2-a.png` })
  await sleep(2500)
  await pg.screenshot({ path: `_spp-${tag}-t1-s2-b.png` })
  await sleep(2600)
  await pg.screenshot({ path: `_spp-${tag}-t1-s2-c.png` })
  await sleep(2600)
  await pg.screenshot({ path: `_spp-${tag}-t1-s2-d.png` })
  await sleep(2400)
  await pg.screenshot({ path: `_spp-${tag}-t1-s2-done.png` })

  console.log(tag, 'step3', await clickBtn(pg, '④ 共鸣管测声速'))
  await sleep(400)
  await pg.screenshot({ path: `_spp-${tag}-t1-s3-idle.png` })
  console.log(tag, 's3 run', await clickBtn(pg, '共鸣管：f = 500 Hz 调 L 找共鸣'))
  await sleep(1300)
  await pg.screenshot({ path: `_spp-${tag}-t1-s3-a.png` })
  await sleep(2500)
  await pg.screenshot({ path: `_spp-${tag}-t1-s3-b.png` })
  await sleep(2400)
  await pg.screenshot({ path: `_spp-${tag}-t1-s3-c.png` })
  await sleep(2700)
  await pg.screenshot({ path: `_spp-${tag}-t1-s3-done.png` })

  /* ---- Tab2 自己动手 ---- */
  console.log(tag, 'tab2', await clickTab(pg, 1))
  await sleep(700)
  await pg.screenshot({ path: `_spp-${tag}-t2-0-empty.png` })

  const SEL = '.res-canvas canvas'

  console.log(tag, 'p out-of-order gen', await clickPart(pg, 'gen'), '|', await benchMsg(pg))
  /* 直接点画布上亮着的刻度底座虚线框（中心 −100, 69）→ 放上刻度底座 */
  const boxGhost = await mapPt(pg, SEL, -100, 69)
  await pg.mouse.click(boxGhost.x, boxGhost.y)
  await sleep(320)
  console.log(tag, 'ghost box click |', await benchMsg(pg), '| btn:', await pg.$eval('.res-bench [data-act="build"]', e => e.innerText))
  await pg.screenshot({ path: `_spp-${tag}-t2-1-rail.png` })
  console.log(tag, 'p out-of-order speaker', await clickPart(pg, 'speaker'), '|', await benchMsg(pg))
  await clickSel(pg, '.res-bench [data-act="build"]')
  console.log(tag, 'build btn tube |', await benchMsg(pg))
  await pg.screenshot({ path: `_spp-${tag}-t2-1-tube.png` })
  await clickSel(pg, '.res-bench [data-act="build"]')
  await sleep(200)
  console.log(tag, 'build btn speaker |', await benchMsg(pg))
  await pg.screenshot({ path: `_spp-${tag}-t2-1-speaker.png` })
  await clickSel(pg, '.res-bench [data-act="build"]')
  await sleep(260)
  console.log(tag, 'build btn gen |', await benchMsg(pg))
  await pg.screenshot({ path: `_spp-${tag}-t2-1-built.png` })

  /* 运行：默认开管 L = 0.60 m，f₁ = 283.33 Hz，f = 200 Hz 远离 f₁ → 无驻波 */
  await clickSel(pg, '.res-bench [data-act="drive"]')
  await sleep(1300)
  console.log(tag, 'drive 200Hz |', await benchMsg(pg))
  console.log(tag, 'rows', JSON.stringify(await tableRows(pg)))
  await pg.screenshot({ path: `_spp-${tag}-t2-2-drive-200hz.png` })
  await clickSel(pg, '.res-bench [data-act="drive"]')
  await sleep(300)

  /* 调到 1·f₁ ≈ 283 Hz 再驱动 → 第 1 次谐波驻波 */
  console.log(tag, 'jump 1f1', await clickSel(pg, '.res-bench [data-h="1"]'))
  await clickSel(pg, '.res-bench [data-act="drive"]')
  await sleep(1600)
  console.log(tag, 'drive 1f1 |', await benchMsg(pg))
  console.log(tag, 'rows', JSON.stringify(await tableRows(pg)))
  await pg.screenshot({ path: `_spp-${tag}-t2-3-res-1f1.png` })
  await clickSel(pg, '.res-bench [data-act="drive"]')
  await sleep(300)

  /* 调到 2·f₁ ≈ 567 Hz 再驱动 → 第 2 次谐波（开管有偶次） */
  console.log(tag, 'jump 2f1', await clickSel(pg, '.res-bench [data-h="2"]'))
  await clickSel(pg, '.res-bench [data-act="drive"]')
  await sleep(1500)
  console.log(tag, 'drive 2f1 |', await benchMsg(pg))
  console.log(tag, 'rows', JSON.stringify(await tableRows(pg)))
  await pg.screenshot({ path: `_spp-${tag}-t2-3-res-2f1.png` })
  await clickSel(pg, '.res-bench [data-act="drive"]')
  await sleep(300)

  /* 换闭管（右端插软塞）→ f₁ = 141.67 Hz，只含奇次，记录清空 */
  await clickSel(pg, '.res-bench [data-type="closed"]')
  console.log(tag, 'type closed |', await benchMsg(pg))
  console.log(tag, 'rows after change', JSON.stringify(await tableRows(pg)))
  await pg.screenshot({ path: `_spp-${tag}-t2-4-closed.png` })

  /* 自动扫频 → 奇次共振峰 + 结论 */
  await clickSel(pg, '.res-bench [data-act="sweep"]')
  await sleep(2500)
  await pg.screenshot({ path: `_spp-${tag}-t2-5-sweep-mid.png` })
  await sleep(2800)
  await pg.screenshot({ path: `_spp-${tag}-t2-5-sweep-mid2.png` })
  await sleep(4600)
  console.log(tag, 'sweep done |', await benchMsg(pg))
  const rows = await tableRows(pg)
  console.log(tag, 'rows count', rows.length, JSON.stringify(rows))
  console.log(tag, 'conclusion |', await conclusion(pg))
  await pg.screenshot({ path: `_spp-${tag}-t2-6-sweep-done.png` })

  /* 调管长 L 与声源频率 f */
  console.log(tag, 'set L 0.4', await setRange(pg, 'len', 0.4))
  console.log(tag, 'set f 300', await setRange(pg, 'freq', 300))
  await sleep(300)
  console.log(tag, 'after L/f |', await benchMsg(pg))
  await clickSel(pg, '.res-bench [data-act="drive"]')
  await sleep(1300)
  console.log(tag, 'drive 300Hz (L=0.40 closed) |', await benchMsg(pg))
  await pg.screenshot({ path: `_spp-${tag}-t2-7-Lf.png` })
  await clickSel(pg, '.res-bench [data-act="drive"]')
  await sleep(200)

  /* 重置 */
  console.log(tag, 'reset', await clickBtn(pg, '重新开始'))
  await sleep(400)
  console.log(tag, 'after reset:', await benchMsg(pg))
  await pg.screenshot({ path: `_spp-${tag}-t2-8-reset.png` })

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