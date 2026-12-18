/* 音调与频率：Tab1 四步演示 + Tab2 自己动手（钢尺伸出桌边/压块/话筒/示波器）验收截图
 * 桌面 1280×800、手机横屏 844×390
 * 用法：node scripts/qa-sound-pitch.cjs
 */
const puppeteer = require('puppeteer-core')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const sleep = ms => new Promise(r => setTimeout(r, ms))
const URL = 'http://localhost:5173/physics-lab/?exp=soundPitch'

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
  const el = document.querySelector('.pit-bench [data-role="status"]')
  return el ? el.innerText.replace(/\n/g, ' / ') : ''
})
const conclusion = async pg => await pg.evaluate(() => {
  const el = document.querySelector('.pit [data-role="conclusion"]')
  return el ? el.innerText.replace(/\n/g, ' ') : ''
})
const tableRows = async pg => await pg.evaluate(() => [...document.querySelectorAll('.pit-bench tbody tr')].map(tr => tr.innerText.replace(/\n/g, ' | ')))
const ctlVal = async pg => await pg.evaluate(() => {
  const b = document.querySelector('.pit-bench .ctlVal')
  return b ? b.innerText : ''
})
const sumText = async pg => await pg.evaluate(() => {
  const el = document.querySelector('.pit-bench [data-role="status"]')
  return el ? el.innerText.replace(/\n/g, ' / ') : ''
})

const setRange = async (pg, v) => {
  await pg.evaluate(v => {
    const el = document.querySelector('.pit-bench input[type="range"]')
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
  await pg.screenshot({ path: `_spi-${tag}-t1-s0-idle.png` })

  /* ---- Tab1 四步 ---- */
  console.log(tag, 's0 run', await clickBtn(pg, '播放 220 Hz 与 880 Hz'))
  await sleep(850)
  await pg.screenshot({ path: `_spi-${tag}-t1-s0-low.png` })
  await sleep(1500)
  await pg.screenshot({ path: `_spi-${tag}-t1-s0-high.png` })
  await sleep(2100)
  await pg.screenshot({ path: `_spi-${tag}-t1-s0-done.png` })

  console.log(tag, 'step2', await clickBtn(pg, '② 钢尺实验'))
  await sleep(400)
  await pg.screenshot({ path: `_spi-${tag}-t1-s1-idle.png` })
  console.log(tag, 's1 run', await clickBtn(pg, '拨动钢尺：伸出 10 cm 与 4 cm'))
  await sleep(750)
  await pg.screenshot({ path: `_spi-${tag}-t1-s1-long.png` })
  await sleep(2350)
  await pg.screenshot({ path: `_spi-${tag}-t1-s1-short.png` })
  await sleep(2900)
  await pg.screenshot({ path: `_spi-${tag}-t1-s1-done.png` })

  console.log(tag, 'step3', await clickBtn(pg, '③ 频率与周期'))
  await sleep(400)
  console.log(tag, 's2 run', await clickBtn(pg, '播放 250 Hz 与 500 Hz'))
  await sleep(750)
  await pg.screenshot({ path: `_spi-${tag}-t1-s2-250.png` })
  await sleep(2050)
  await pg.screenshot({ path: `_spi-${tag}-t1-s2-500.png` })
  await sleep(2400)
  await pg.screenshot({ path: `_spi-${tag}-t1-s2-done.png` })

  console.log(tag, 'step4', await clickBtn(pg, '④ 听觉范围'))
  await sleep(400)
  console.log(tag, 's3 run', await clickBtn(pg, '扫一遍听觉范围'))
  await sleep(1100)
  await pg.screenshot({ path: `_spi-${tag}-t1-s3-infra.png` })
  await sleep(1450)
  await pg.screenshot({ path: `_spi-${tag}-t1-s3-human.png` })
  await sleep(1300)
  await pg.screenshot({ path: `_spi-${tag}-t1-s3-ultra.png` })
  await sleep(1900)
  await pg.screenshot({ path: `_spi-${tag}-t1-s3-done.png` })

  /* ---- Tab2 自己动手 ---- */
  console.log(tag, 'tab2', await clickTab(pg, 1))
  await sleep(700)
  await pg.screenshot({ path: `_spi-${tag}-t2-0-empty.png` })

  const clickPart = async key => {
    const ok = await pg.evaluate(k => {
      const el = document.querySelector(`.pit-bench .pit-part[data-part="${k}"]`)
      if (!el) return false
      el.click()
      return true
    }, key)
    await sleep(240)
    return ok
  }
  const SEL = '.pit-canvas canvas'

  console.log(tag, 'p out-of-order clamp', await clickPart('clamp'), '|', await benchMsg(pg))
  console.log(tag, 'p ruler', await clickPart('ruler'), '|', await benchMsg(pg))
  console.log(tag, 'p clamp', await clickPart('clamp'), '|', await benchMsg(pg))
  await pg.screenshot({ path: `_spi-${tag}-t2-1-half.png` })
  console.log(tag, 'p mic', await clickPart('mic'), '|', await benchMsg(pg))
  console.log(tag, 'p scope', await clickPart('scope'), '|', await benchMsg(pg))
  await sleep(400)
  await pg.screenshot({ path: `_spi-${tag}-t2-1-built.png` })

  /* 拨动默认 L = 8.0 cm */
  console.log(tag, 'pluck L8', await clickBtn(pg, '▶ 拨动钢尺'))
  await sleep(450)
  await pg.screenshot({ path: `_spi-${tag}-t2-2-vib8.png` })
  await sleep(1600)
  console.log(tag, 'after L8 |', await benchMsg(pg))
  await pg.screenshot({ path: `_spi-${tag}-t2-2-result8.png` })
  console.log(tag, 'rows', JSON.stringify(await tableRows(pg)))

  /* 拖滑块到 5.0 cm 再拨 */
  await setRange(pg, 5)
  await sleep(400)
  await pg.screenshot({ path: `_spi-${tag}-t2-3-set5.png` })
  console.log(tag, 'pluck L5', await clickBtn(pg, '▶ 拨动钢尺'))
  await sleep(500)
  await pg.screenshot({ path: `_spi-${tag}-t2-3-vib5.png` })
  await sleep(1700)
  console.log(tag, 'after L5 |', await benchMsg(pg))
  console.log(tag, 'rows', JSON.stringify(await tableRows(pg)))

  /* 画布拉钢尺：从桌边附近 (54, 56) 向右拖 80 px → 伸出增加 8 cm → L = 13.0 cm */
  const from = await mapPt(pg, SEL, 54, 56)
  const to = await mapPt(pg, SEL, 134, 56)
  await pg.mouse.move(from.x, from.y)
  await pg.mouse.down()
  await sleep(120)
  for (let i = 1; i <= 8; i++) {
    await pg.mouse.move(from.x + ((to.x - from.x) * i) / 8, from.y)
    await sleep(60)
  }
  await pg.mouse.up()
  await sleep(450)
  console.log(tag, 'after drag, ctlVal =', await ctlVal(pg), '|', await benchMsg(pg))
  await pg.screenshot({ path: `_spi-${tag}-t2-4-drag13.png` })

  /* 直接点一下画布上伸出的尺子 → 拨动 */
  const tip = await mapPt(pg, SEL, 185, 56)
  await pg.mouse.click(tip.x, tip.y)
  await sleep(550)
  await pg.screenshot({ path: `_spi-${tag}-t2-4-click-vib.png` })
  await sleep(1700)
  console.log(tag, 'after click pluck |', await benchMsg(pg))
  console.log(tag, 'conclusion |', await conclusion(pg))
  console.log(tag, 'rows', JSON.stringify(await tableRows(pg)))
  await pg.screenshot({ path: `_spi-${tag}-t2-5-conclusion.png` })

  /* 重置 */
  console.log(tag, 'reset', await clickBtn(pg, '重新开始'))
  await sleep(400)
  console.log(tag, 'after reset:', await benchMsg(pg))
  await pg.screenshot({ path: `_spi-${tag}-t2-6-reset.png` })

  const box = await pg.evaluate(() => {
    const q = s => {
      const e = document.querySelector(s)
      if (!e) return null
      const r = e.getBoundingClientRect()
      return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]
    }
    const side = document.querySelector('.pit-bench')
    return {
      canvas: q('.pit-canvas canvas'),
      bench: q('.pit-bench'),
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