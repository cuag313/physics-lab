/* 共振实验：Tab1 四步演示 + Tab2 自己动手（受迫振动共振仪）验收截图
 * 桌面 1280×800、手机横屏 844×390
 * 用法：node scripts/qa-sound-resonance.cjs [d|m|all]
 */
const puppeteer = require('puppeteer-core')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const sleep = ms => new Promise(r => setTimeout(r, ms))
const URL = 'http://localhost:5173/physics-lab/?exp=soundResonance'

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

const setFreq = async (pg, val) => {
  const ok = await pg.evaluate(v => {
    const input = document.querySelector('.res-bench [data-role="freq"]')
    if (!input) return false
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
    setter.call(input, String(v))
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
    return true
  }, val)
  await sleep(260)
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
  await pg.screenshot({ path: `_srs-${tag}-t1-s0-idle.png` })

  /* ---- Tab1 四步 ---- */
  console.log(tag, 's0 run', await clickBtn(pg, '松开弹簧振子'))
  await sleep(600)
  await pg.screenshot({ path: `_srs-${tag}-t1-s0-a.png` })
  await sleep(1800)
  await pg.screenshot({ path: `_srs-${tag}-t1-s0-b.png` })
  await sleep(3000)
  await pg.screenshot({ path: `_srs-${tag}-t1-s0-done.png` })

  console.log(tag, 'step1', await clickBtn(pg, '② 受迫振动'))
  await sleep(400)
  await pg.screenshot({ path: `_srs-${tag}-t1-s1-idle.png` })
  console.log(tag, 's1 run', await clickBtn(pg, '先慢驱动'))
  await sleep(700)
  await pg.screenshot({ path: `_srs-${tag}-t1-s1-a.png` })
  await sleep(1900)
  await pg.screenshot({ path: `_srs-${tag}-t1-s1-b.png` })
  await sleep(1500)
  await pg.screenshot({ path: `_srs-${tag}-t1-s1-c.png` })
  await sleep(1600)
  await pg.screenshot({ path: `_srs-${tag}-t1-s1-done.png` })

  console.log(tag, 'step2', await clickBtn(pg, '③ 扫频找共振'))
  await sleep(400)
  await pg.screenshot({ path: `_srs-${tag}-t1-s2-idle.png` })
  console.log(tag, 's2 run', await clickBtn(pg, '自动扫频'))
  await sleep(900)
  await pg.screenshot({ path: `_srs-${tag}-t1-s2-a.png` })
  await sleep(1750)
  await pg.screenshot({ path: `_srs-${tag}-t1-s2-b.png` })
  await sleep(1500)
  await pg.screenshot({ path: `_srs-${tag}-t1-s2-c.png` })
  await sleep(2700)
  await pg.screenshot({ path: `_srs-${tag}-t1-s2-done.png` })

  console.log(tag, 'step3', await clickBtn(pg, '④ 阻尼与共振'))
  await sleep(400)
  await pg.screenshot({ path: `_srs-${tag}-t1-s3-idle.png` })
  console.log(tag, 's3 run', await clickBtn(pg, '依次对比'))
  await sleep(900)
  await pg.screenshot({ path: `_srs-${tag}-t1-s3-a.png` })
  await sleep(1800)
  await pg.screenshot({ path: `_srs-${tag}-t1-s3-b.png` })
  await sleep(1800)
  await pg.screenshot({ path: `_srs-${tag}-t1-s3-c.png` })
  await sleep(2300)
  await pg.screenshot({ path: `_srs-${tag}-t1-s3-done.png` })

  /* ---- Tab2 自己动手 ---- */
  console.log(tag, 'tab2', await clickTab(pg, 1))
  await sleep(700)
  await pg.screenshot({ path: `_srs-${tag}-t2-0-empty.png` })

  const SEL = '.res-canvas canvas'

  console.log(tag, 'p out-of-order motor', await clickPart(pg, 'motor'), '|', await benchMsg(pg))
  /* 直接点画布上亮着的铁架台虚线框（中心 −45,17）→ 放上铁架台 */
  const standGhost = await mapPt(pg, SEL, -45, 17)
  await pg.mouse.click(standGhost.x, standGhost.y)
  await sleep(320)
  console.log(tag, 'ghost stand click |', await benchMsg(pg), '| btn:', await pg.$eval('.res-bench [data-act="build"]', e => e.innerText))
  await pg.screenshot({ path: `_srs-${tag}-t2-1-stand.png` })
  console.log(tag, 'p out-of-order ruler', await clickPart(pg, 'ruler'), '|', await benchMsg(pg))
  /* 点橙色按钮装电动机、弹簧振子、刻度尺 */
  await pg.click('.res-bench [data-act="build"]')
  await sleep(320)
  console.log(tag, 'build btn motor |', await benchMsg(pg))
  await pg.screenshot({ path: `_srs-${tag}-t2-1-motor.png` })
  await pg.click('.res-bench [data-act="build"]')
  await sleep(320)
  console.log(tag, 'build btn spring |', await benchMsg(pg))
  await pg.screenshot({ path: `_srs-${tag}-t2-1-spring.png` })
  await pg.click('.res-bench [data-act="build"]')
  await sleep(420)
  console.log(tag, 'build btn ruler |', await benchMsg(pg))
  await pg.screenshot({ path: `_srs-${tag}-t2-1-built.png` })

  /* 运行：f_d = 1.0 Hz 驱动（远离共振） */
  await pg.click('.res-bench [data-act="drive"]')
  await sleep(1300)
  console.log(tag, 'drive 1.0 |', await benchMsg(pg))
  console.log(tag, 'rows', JSON.stringify(await tableRows(pg)))
  await pg.screenshot({ path: `_srs-${tag}-t2-2-drive-1hz.png` })
  await pg.click('.res-bench [data-act="drive"]')
  await sleep(300)

  /* 把 f_d 调到 2.0 Hz（= f₀）再驱动 → 共振 */
  console.log(tag, 'setFreq 2.0', await setFreq(pg, 2.0))
  await pg.screenshot({ path: `_srs-${tag}-t2-2b-set-2hz.png` })
  await pg.click('.res-bench [data-act="drive"]')
  await sleep(1500)
  console.log(tag, 'drive 2.0 |', await benchMsg(pg))
  console.log(tag, 'rows', JSON.stringify(await tableRows(pg)))
  await pg.screenshot({ path: `_srs-${tag}-t2-3-res-2hz.png` })
  await pg.click('.res-bench [data-act="drive"]')
  await sleep(300)

  /* 换小阻尼，自动扫频 → 峰值 3.00 cm */
  await pg.click('.res-bench [data-damp="low"]')
  await sleep(320)
  console.log(tag, 'damping low |', await benchMsg(pg))
  await pg.click('.res-bench [data-act="sweep"]')
  await sleep(2400)
  await pg.screenshot({ path: `_srs-${tag}-t2-4-sweep-mid.png` })
  await sleep(2100)
  await pg.screenshot({ path: `_srs-${tag}-t2-4-sweep-peak.png` })
  await sleep(4600)
  console.log(tag, 'sweep done |', await benchMsg(pg))
  const rows = await tableRows(pg)
  console.log(tag, 'rows count', rows.length, JSON.stringify(rows.slice(0, 3)), '...', JSON.stringify(rows.slice(-2)))
  console.log(tag, 'conclusion |', await conclusion(pg))
  await pg.screenshot({ path: `_srs-${tag}-t2-5-sweep-done.png` })

  /* 换硬弹簧 + 大阻尼：记录清空，f₀ 变 2.8 Hz */
  await pg.click('.res-bench [data-nat="hard"]')
  await sleep(300)
  console.log(tag, 'natural hard |', await benchMsg(pg))
  await pg.click('.res-bench [data-damp="high"]')
  await sleep(300)
  console.log(tag, 'damping high |', await benchMsg(pg))
  console.log(tag, 'rows after change', JSON.stringify(await tableRows(pg)))
  await pg.screenshot({ path: `_srs-${tag}-t2-6-hard-high.png` })

  /* 重置 */
  console.log(tag, 'reset', await clickBtn(pg, '重新开始'))
  await sleep(400)
  console.log(tag, 'after reset:', await benchMsg(pg))
  await pg.screenshot({ path: `_srs-${tag}-t2-7-reset.png` })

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