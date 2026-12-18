/* 响度与振幅：Tab1 四步演示 + Tab2 自己动手（音叉+共鸣箱+铁架台乒乓球+话筒+示波器）验收截图
 * 桌面 1280×800、手机横屏 844×390
 * 用法：node scripts/qa-sound-loudness.cjs
 */
const puppeteer = require('puppeteer-core')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const sleep = ms => new Promise(r => setTimeout(r, ms))
const URL = 'http://localhost:5173/physics-lab/?exp=soundLoudness'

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
  const el = document.querySelector('.lou-bench [data-role="status"]')
  return el ? el.innerText.replace(/\n/g, ' / ') : ''
})
const conclusion = async pg => await pg.evaluate(() => {
  const el = document.querySelector('.lou [data-role="conclusion"]')
  return el ? el.innerText.replace(/\n/g, ' ') : ''
})
const tableRows = async pg => await pg.evaluate(() => [...document.querySelectorAll('.lou-bench tbody tr')].map(tr => tr.innerText.replace(/\n/g, ' | ')))
const setRange = async (pg, v) => {
  await pg.evaluate(v => {
    const el = document.querySelector('.lou-bench input[type="range"]')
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
  await pg.screenshot({ path: `_sld-${tag}-t1-s0-idle.png` })

  /* ---- Tab1 四步 ---- */
  console.log(tag, 's0 run', await clickBtn(pg, '轻敲与重敲音叉，比响度'))
  await sleep(800)
  await pg.screenshot({ path: `_sld-${tag}-t1-s0-soft.png` })
  await sleep(2100)
  await pg.screenshot({ path: `_sld-${tag}-t1-s0-loud.png` })
  await sleep(2300)
  await pg.screenshot({ path: `_sld-${tag}-t1-s0-done.png` })

  console.log(tag, 'step2', await clickBtn(pg, '② 波形看振幅'))
  await sleep(400)
  await pg.screenshot({ path: `_sld-${tag}-t1-s1-idle.png` })
  console.log(tag, 's1 run', await clickBtn(pg, '看同一 440 Hz 的小振幅与大振幅'))
  await sleep(800)
  await pg.screenshot({ path: `_sld-${tag}-t1-s1-small.png` })
  await sleep(2250)
  await pg.screenshot({ path: `_sld-${tag}-t1-s1-big.png` })
  await sleep(2600)
  await pg.screenshot({ path: `_sld-${tag}-t1-s1-done.png` })

  console.log(tag, 'step3', await clickBtn(pg, '③ 响度与距离'))
  await sleep(400)
  console.log(tag, 's2 run', await clickBtn(pg, '听 1 m、2 m、4 m 处的响度'))
  await sleep(800)
  await pg.screenshot({ path: `_sld-${tag}-t1-s2-1m.png` })
  await sleep(1600)
  await pg.screenshot({ path: `_sld-${tag}-t1-s2-2m.png` })
  await sleep(2000)
  await pg.screenshot({ path: `_sld-${tag}-t1-s2-4m.png` })
  await sleep(2400)
  await pg.screenshot({ path: `_sld-${tag}-t1-s2-done.png` })

  console.log(tag, 'step4', await clickBtn(pg, '④ 分贝与听力'))
  await sleep(400)
  console.log(tag, 's3 run', await clickBtn(pg, '扫一遍分贝刻度'))
  await sleep(1450)
  await pg.screenshot({ path: `_sld-${tag}-t1-s3-30.png` })
  await sleep(1600)
  await pg.screenshot({ path: `_sld-${tag}-t1-s3-60.png` })
  await sleep(1600)
  await pg.screenshot({ path: `_sld-${tag}-t1-s3-90.png` })
  await sleep(1600)
  await pg.screenshot({ path: `_sld-${tag}-t1-s3-120.png` })
  await sleep(1400)
  await pg.screenshot({ path: `_sld-${tag}-t1-s3-done.png` })

  /* ---- Tab2 自己动手 ---- */
  console.log(tag, 'tab2', await clickTab(pg, 1))
  await sleep(700)
  await pg.screenshot({ path: `_sld-${tag}-t2-0-empty.png` })

  const clickPart = async key => {
    const ok = await pg.evaluate(k => {
      const el = document.querySelector(`.lou-bench .lou-part[data-part="${k}"]`)
      if (!el) return false
      el.click()
      return true
    }, key)
    await sleep(240)
    return ok
  }
  const SEL = '.lou-canvas canvas'

  console.log(tag, 'p out-of-order stand', await clickPart('stand'), '|', await benchMsg(pg))
  console.log(tag, 'p fork', await clickPart('fork'), '|', await benchMsg(pg))
  await pg.screenshot({ path: `_sld-${tag}-t2-1-fork.png` })
  console.log(tag, 'p stand', await clickPart('stand'), '|', await benchMsg(pg))
  await pg.screenshot({ path: `_sld-${tag}-t2-1-stand.png` })
  console.log(tag, 'p mic', await clickPart('mic'), '|', await benchMsg(pg))
  console.log(tag, 'p scope', await clickPart('scope'), '|', await benchMsg(pg))
  await sleep(400)
  await pg.screenshot({ path: `_sld-${tag}-t2-1-built.png` })

  /* 敲击默认 3 档 */
  console.log(tag, 'strike k3', await clickBtn(pg, '▶ 敲击音叉'))
  await sleep(520)
  await pg.screenshot({ path: `_sld-${tag}-t2-2-vib3.png` })
  await sleep(1900)
  console.log(tag, 'after k3 |', await benchMsg(pg))
  await pg.screenshot({ path: `_sld-${tag}-t2-2-result3.png` })
  console.log(tag, 'rows', JSON.stringify(await tableRows(pg)))

  /* 1 档：轻敲 */
  await setRange(pg, 1)
  console.log(tag, 'strike k1', await clickBtn(pg, '▶ 敲击音叉'))
  await sleep(520)
  await pg.screenshot({ path: `_sld-${tag}-t2-3-vib1.png` })
  await sleep(1900)
  console.log(tag, 'after k1 |', await benchMsg(pg))

  /* 5 档：重敲 */
  await setRange(pg, 5)
  console.log(tag, 'strike k5', await clickBtn(pg, '▶ 敲击音叉'))
  await sleep(520)
  await pg.screenshot({ path: `_sld-${tag}-t2-4-vib5.png` })
  await sleep(1900)
  console.log(tag, 'after k5 |', await benchMsg(pg))
  console.log(tag, 'conclusion |', await conclusion(pg))
  console.log(tag, 'rows', JSON.stringify(await tableRows(pg)))
  await pg.screenshot({ path: `_sld-${tag}-t2-5-conclusion.png` })

  /* 直接点画布上的音叉（叉臂位置 x −20, y 20）→ 敲击 */
  const tip = await mapPt(pg, SEL, -20, 20)
  await pg.mouse.click(tip.x, tip.y)
  await sleep(520)
  await pg.screenshot({ path: `_sld-${tag}-t2-4-click-vib.png` })
  await sleep(1900)
  console.log(tag, 'after click fork |', await benchMsg(pg))

  /* 重置 */
  console.log(tag, 'reset', await clickBtn(pg, '重新开始'))
  await sleep(400)
  console.log(tag, 'after reset:', await benchMsg(pg))
  await pg.screenshot({ path: `_sld-${tag}-t2-6-reset.png` })

  const box = await pg.evaluate(() => {
    const q = s => {
      const e = document.querySelector(s)
      if (!e) return null
      const r = e.getBoundingClientRect()
      return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]
    }
    const side = document.querySelector('.lou-bench')
    return {
      canvas: q('.lou-canvas canvas'),
      bench: q('.lou-bench'),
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