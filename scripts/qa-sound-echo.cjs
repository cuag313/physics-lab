/* 回声与声测距：Tab1 四步演示 + Tab2 自己动手（超声测距模块/刻度尺/挡板/示波器）验收截图
 * 桌面 1280×800、手机横屏 844×390
 * 用法：node scripts/qa-sound-echo.cjs
 */
const puppeteer = require('puppeteer-core')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const sleep = ms => new Promise(r => setTimeout(r, ms))
const URL = 'http://localhost:5173/physics-lab/?exp=soundEcho'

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
  const el = document.querySelector('.ech-bench [data-role="status"]')
  return el ? el.innerText.replace(/\n/g, ' / ') : ''
})
const conclusion = async pg => await pg.evaluate(() => {
  const el = document.querySelector('.ech [data-role="conclusion"]')
  return el ? el.innerText.replace(/\n/g, ' ') : ''
})
const tableRows = async pg => await pg.evaluate(() => [...document.querySelectorAll('.ech-bench tbody tr')].map(tr => tr.innerText.replace(/\n/g, ' | ')))

const setRange = async (pg, v) => {
  await pg.evaluate(v => {
    const el = document.querySelector('.ech-bench input[type="range"]')
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
    setter.call(el, String(v))
    el.dispatchEvent(new Event('input', { bubbles: true }))
  }, v)
  await sleep(260)
}

async function run(w, h, tag, mobile) {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] })
  const pg = await browser.newPage()
  const errs = []
  pg.on('pageerror', e => errs.push('PAGEERR ' + e.message))
  pg.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()) })
  await pg.setViewport({ width: w, height: h, isMobile: mobile, hasTouch: true, deviceScaleFactor: 2 })
  const cdp = await pg.createCDPSession()
  await cdp.send('Emulation.setEmulatedMedia', {
    features: [{ name: 'pointer', value: 'coarse' }, { name: 'any-pointer', value: 'coarse' }],
  }).catch(() => {})
  await pg.goto(URL, { waitUntil: 'networkidle2' })
  await sleep(1600)
  await pg.screenshot({ path: `_seh-${tag}-t1-s0-idle.png` })

  /* ---- Tab1 四步 ---- */
  console.log(tag, 's0 run', await clickBtn(pg, '对山崖喊一声'))
  await sleep(900)
  await pg.screenshot({ path: `_seh-${tag}-t1-s0-go.png` })
  await sleep(1000)
  await pg.screenshot({ path: `_seh-${tag}-t1-s0-hit.png` })
  await sleep(1400)
  await pg.screenshot({ path: `_seh-${tag}-t1-s0-back.png` })
  await sleep(1600)
  await pg.screenshot({ path: `_seh-${tag}-t1-s0-heard.png` })
  await sleep(800)

  console.log(tag, 'step2', await clickBtn(pg, '17 m 的由来'))
  await pg.screenshot({ path: `_seh-${tag}-t1-s1-idle.png` })
  console.log(tag, 's1 run', await clickBtn(pg, '比一比'))
  await sleep(1900)
  await pg.screenshot({ path: `_seh-${tag}-t1-s1-near.png` })
  await sleep(1500)
  await pg.screenshot({ path: `_seh-${tag}-t1-s1-far.png` })
  await sleep(1500)
  await pg.screenshot({ path: `_seh-${tag}-t1-s1-both.png` })
  await sleep(1500)

  console.log(tag, 'step3', await clickBtn(pg, '回声测距'))
  console.log(tag, 's2 run', await clickBtn(pg, '用停表测山崖距离'))
  await sleep(1100)
  await pg.screenshot({ path: `_seh-${tag}-t1-s2-go.png` })
  await sleep(1100)
  await pg.screenshot({ path: `_seh-${tag}-t1-s2-back.png` })
  await sleep(1400)
  await pg.screenshot({ path: `_seh-${tag}-t1-s2-stopped.png` })
  await sleep(2600)
  await pg.screenshot({ path: `_seh-${tag}-t1-s2-done.png` })

  console.log(tag, 'step4', await clickBtn(pg, '利用与防治'))
  console.log(tag, 's3 run', await clickBtn(pg, '看声呐测海深'))
  await sleep(1300)
  await pg.screenshot({ path: `_seh-${tag}-t1-s3-sonar.png` })
  await sleep(1500)
  await pg.screenshot({ path: `_seh-${tag}-t1-s3-sonarDone.png` })
  await sleep(1000)
  await pg.screenshot({ path: `_seh-${tag}-t1-s3-mix.png` })
  await sleep(1700)
  await pg.screenshot({ path: `_seh-${tag}-t1-s3-absorb.png` })

  /* ---- Tab2 自己动手 ---- */
  console.log(tag, 'tab2', await clickTab(pg, 1))
  await sleep(700)
  await pg.screenshot({ path: `_seh-${tag}-t2-0-empty.png` })

  const clickPart = async key => {
    const ok = await pg.evaluate(k => {
      const el = document.querySelector(`.ech-bench .ech-part[data-part="${k}"]`)
      if (!el) return false
      el.click()
      return true
    }, key)
    await sleep(240)
    return ok
  }
  const SEL = '.ech-canvas canvas'

  console.log(tag, 'p out-of-order module', await clickPart('module'), '|', await benchMsg(pg))
  console.log(tag, 'p rail', await clickPart('rail'), '|', await benchMsg(pg))
  console.log(tag, 'p module', await clickPart('module'), '|', await benchMsg(pg))
  await pg.screenshot({ path: `_seh-${tag}-t2-1-half.png` })
  console.log(tag, 'p board', await clickPart('board'), '|', await benchMsg(pg))
  console.log(tag, 'p screen', await clickPart('screen'), '|', await benchMsg(pg))
  await sleep(400)
  await pg.screenshot({ path: `_seh-${tag}-t2-1-built.png` })

  /* 开始测距（按钮） → 等一次完整测距（1.6 s） */
  console.log(tag, 'on', await clickBtn(pg, '开始测距'))
  await sleep(800)
  await pg.screenshot({ path: `_seh-${tag}-t2-2-travel.png` })
  await sleep(1300)
  console.log(tag, 'measure 30cm |', await benchMsg(pg))
  await pg.screenshot({ path: `_seh-${tag}-t2-2-result30.png` })
  console.log(tag, 'rows', JSON.stringify(await tableRows(pg)))

  /* 拖滑块到 45 cm */
  await setRange(pg, 45)
  await sleep(700)
  await pg.screenshot({ path: `_seh-${tag}-t2-3-drag45.png` })
  await sleep(1400)
  console.log(tag, 'measure 45cm |', await benchMsg(pg))
  await pg.screenshot({ path: `_seh-${tag}-t2-3-result45.png` })

  /* 画布拉挡板：从 45 cm 位置拖到约 20 cm */
  const from = await mapPt(pg, SEL, 45 * 10 - 285 - 7, 90)
  const to = await mapPt(pg, SEL, 20 * 10 - 285 - 7, 90)
  await pg.mouse.move(from.x, from.y)
  await pg.mouse.down()
  await sleep(120)
  for (let i = 1; i <= 8; i++) {
    await pg.mouse.move(from.x + ((to.x - from.x) * i) / 8, from.y)
    await sleep(60)
  }
  await pg.mouse.up()
  await sleep(450)
  const afterDrag = await pg.evaluate(() => {
    const b = document.querySelector('.ech-bench .ctlVal')
    return b ? b.innerText : ''
  })
  console.log(tag, 'after drag, ctlVal =', afterDrag, '|', await benchMsg(pg))
  await sleep(1500)
  console.log(tag, 'measure after drag |', await benchMsg(pg))
  await pg.screenshot({ path: `_seh-${tag}-t2-4-drag20.png` })

  /* 切换材质到软海绵 */
  const clickMat = async k => {
    const ok = await pg.evaluate(k => {
      const el = document.querySelector(`.ech-bench .ech-mat[data-mat="${k}"]`)
      if (!el) return false
      el.click()
      return true
    }, k)
    await sleep(400)
    return ok
  }
  console.log(tag, 'mat sponge', await clickMat('sponge'), '|', await benchMsg(pg))
  await sleep(700)
  await pg.screenshot({ path: `_seh-${tag}-t2-5-sponge-travel.png` })
  await sleep(1400)
  console.log(tag, 'sponge result |', await benchMsg(pg))
  console.log(tag, 'conclusion |', await conclusion(pg))
  console.log(tag, 'rows', JSON.stringify(await tableRows(pg)))
  await pg.screenshot({ path: `_seh-${tag}-t2-5-sponge-result.png` })

  /* 换回木板 → 再测 50 cm */
  console.log(tag, 'mat wood', await clickMat('wood'), '|', await benchMsg(pg))
  await setRange(pg, 50)
  await sleep(2200)
  console.log(tag, 'measure 50cm |', await benchMsg(pg))
  await pg.screenshot({ path: `_seh-${tag}-t2-6-wood50.png` })

  /* 停止 */
  console.log(tag, 'stop', await clickBtn(pg, '停止测距'), '|', await benchMsg(pg))
  await sleep(400)
  await pg.screenshot({ path: `_seh-${tag}-t2-7-off.png` })

  /* 重置 */
  console.log(tag, 'reset', await clickBtn(pg, '重新开始'))
  await sleep(400)
  console.log(tag, 'after reset:', await benchMsg(pg))
  await pg.screenshot({ path: `_seh-${tag}-t2-8-reset.png` })

  const box = await pg.evaluate(() => {
    const q = s => {
      const e = document.querySelector(s)
      if (!e) return null
      const r = e.getBoundingClientRect()
      return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]
    }
    const side = document.querySelector('.ech-bench')
    return {
      canvas: q('.ech-canvas canvas'),
      bench: q('.ech-bench'),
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
  await run(1280, 800, 'desk', false)
  await run(844, 390, 'm-land', true)
})().catch(e => { console.error('FAIL', e); process.exit(1) })