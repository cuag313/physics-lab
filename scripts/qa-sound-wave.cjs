/* 声波可视化与发声：Tab1 四步演示 + Tab2 自己动手（示波器/信号发生器/扬声器/话筒）验收截图
 * 桌面 1280×800、手机横屏 844×390
 * 用法：node scripts/qa-sound-wave.cjs
 */
const puppeteer = require('puppeteer-core')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const sleep = ms => new Promise(r => setTimeout(r, ms))
const URL = 'http://localhost:5173/physics-lab/?exp=soundWave'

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

const clickDesign = async (pg, sel, x, y) => {
  const pt = await mapPt(pg, sel, x, y)
  if (!pt) throw new Error('mapPt failed ' + sel)
  await pg.mouse.click(pt.x, pt.y)
  await sleep(320)
}

const benchMsg = async pg => await pg.evaluate(() => {
  const el = document.querySelector('.nbw-bench [data-role="status"]')
  return el ? el.innerText.replace(/\n/g, ' / ') : ''
})
const conclusion = async pg => await pg.evaluate(() => {
  const el = document.querySelector('.nbw [data-role="conclusion"]')
  return el ? el.innerText.replace(/\n/g, ' ') : ''
})

const setRange = async (pg, sel, value) => {
  const ok = await pg.evaluate((sel, value) => {
    const el = document.querySelector(sel)
    if (!el) return false
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
    setter.call(el, String(value))
    el.dispatchEvent(new Event('input', { bubbles: true }))
    return true
  }, sel, value)
  await sleep(360)
  return ok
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
  await pg.screenshot({ path: `_swv-${tag}-t1-s0.png` })

  /* ---- Tab1 四步 ---- */
  console.log(tag, 's0 run', await clickBtn(pg, '让扬声器发声'))
  await sleep(1700)
  await pg.screenshot({ path: `_swv-${tag}-t1-s0mid.png` })
  await sleep(3200)
  await pg.screenshot({ path: `_swv-${tag}-t1-s0done.png` })

  console.log(tag, 'step2', await clickBtn(pg, '频率与音调'))
  console.log(tag, 's1 run', await clickBtn(pg, '依次听 261.6'))
  await sleep(1800)
  await pg.screenshot({ path: `_swv-${tag}-t1-s1A.png` })
  await sleep(2500)
  await pg.screenshot({ path: `_swv-${tag}-t1-s1B.png` })
  await sleep(1500)
  await pg.screenshot({ path: `_swv-${tag}-t1-s1done.png` })

  console.log(tag, 'step3', await clickBtn(pg, '振幅与响度'))
  console.log(tag, 's2 run', await clickBtn(pg, '先轻敲'))
  await sleep(1500)
  await pg.screenshot({ path: `_swv-${tag}-t1-s2soft.png` })
  await sleep(1700)
  await pg.screenshot({ path: `_swv-${tag}-t1-s2hard.png` })
  await sleep(1700)
  await pg.screenshot({ path: `_swv-${tag}-t1-s2done.png` })

  console.log(tag, 'step4', await clickBtn(pg, '波形与音色'))
  console.log(tag, 's3 run', await clickBtn(pg, '依次播放四种波形'))
  await sleep(2300)
  await pg.screenshot({ path: `_swv-${tag}-t1-s3mid.png` })
  await sleep(2200)
  await pg.screenshot({ path: `_swv-${tag}-t1-s3mid2.png` })
  await sleep(2400)
  await pg.screenshot({ path: `_swv-${tag}-t1-s3done.png` })

  /* ---- Tab2 自己动手 ---- */
  console.log(tag, 'tab2', await clickTab(pg, 1))
  await sleep(700)
  await pg.screenshot({ path: `_swv-${tag}-t2-0-empty.png` })

  const clickPart = async key => {
    const ok = await pg.evaluate(k => {
      const el = document.querySelector(`.nbw-bench .nbw-part[data-part="${k}"]`)
      if (!el) return false
      el.click()
      return true
    }, key)
    await sleep(240)
    return ok
  }
  const SEL = '.nbw-canvas canvas'

  console.log(tag, 'p out-of-order gen', await clickPart('gen'), '|', await benchMsg(pg))
  console.log(tag, 'p scope', await clickPart('scope'), '|', await benchMsg(pg))
  console.log(tag, 'p gen', await clickPart('gen'), '|', await benchMsg(pg))
  console.log(tag, 'p speaker', await clickPart('speaker'), '|', await benchMsg(pg))
  await pg.screenshot({ path: `_swv-${tag}-t2-1-half.png` })
  console.log(tag, 'p mic', await clickPart('mic'), '|', await benchMsg(pg))
  await sleep(400)
  await pg.screenshot({ path: `_swv-${tag}-t2-1-built.png` })

  /* 点信号发生器机身电源键 (−252, 128) 接通发声 */
  await clickDesign(pg, SEL, -252, 128)
  await sleep(900)
  console.log(tag, 'on (canvas power)', '|', await benchMsg(pg))
  await pg.screenshot({ path: `_swv-${tag}-t2-2-on.png` })

  /* 改频率 → 高音 do */
  console.log(tag, 'freq 523.3', await setRange(pg, '.nbw-freq', 523.3), '|', await benchMsg(pg))
  await sleep(500)
  await pg.screenshot({ path: `_swv-${tag}-t2-3-freq523.png` })

  /* 改振幅：先小后大 */
  console.log(tag, 'amp 20', await setRange(pg, '.nbw-amp', 20), '|', await benchMsg(pg))
  await sleep(450)
  await pg.screenshot({ path: `_swv-${tag}-t2-4-amp20.png` })
  console.log(tag, 'amp 95', await setRange(pg, '.nbw-amp', 95), '|', await benchMsg(pg))
  await sleep(450)
  await pg.screenshot({ path: `_swv-${tag}-t2-4-amp95.png` })

  /* 换波形：方波 → 锯齿波 */
  const clickType = async k => {
    const ok = await pg.evaluate(k => {
      const el = document.querySelector(`.nbw-bench .nbw-type[data-type="${k}"]`)
      if (!el) return false
      el.click()
      return true
    }, k)
    await sleep(420)
    return ok
  }
  console.log(tag, 'type square', await clickType('square'), '|', await benchMsg(pg))
  await pg.screenshot({ path: `_swv-${tag}-t2-5-square.png` })
  console.log(tag, 'type sawtooth', await clickType('sawtooth'), '|', await benchMsg(pg))
  await sleep(300)
  console.log(tag, 'conclusion', '|', await conclusion(pg))
  await pg.screenshot({ path: `_swv-${tag}-t2-5-type.png` })

  /* 拍频 */
  const beatOk = await pg.evaluate(() => {
    const b = document.querySelector('.nbw-bench .nbw-beat')
    if (!b) return false
    b.click()
    return true
  })
  await sleep(650)
  console.log(tag, 'beat on', beatOk, '|', await benchMsg(pg))
  await pg.screenshot({ path: `_swv-${tag}-t2-6-beat.png` })
  console.log(tag, 'df 8', await setRange(pg, '.nbw-df', 8), '|', await benchMsg(pg))
  await sleep(400)
  await pg.screenshot({ path: `_swv-${tag}-t2-6-beat8.png` })

  /* 停止发声（按钮） */
  const stopOk = await pg.evaluate(() => {
    const b = document.querySelector('.nbw-bench .nbw-primary[data-act="power"]')
    if (!b) return false
    b.click()
    return true
  })
  await sleep(500)
  console.log(tag, 'stop', stopOk, '|', await benchMsg(pg))
  await pg.screenshot({ path: `_swv-${tag}-t2-7-off.png` })

  /* 重置 */
  console.log(tag, 'reset', await clickBtn(pg, '重新开始'))
  await sleep(400)
  console.log(tag, 'after reset:', await benchMsg(pg))
  await pg.screenshot({ path: `_swv-${tag}-t2-8-reset.png` })

  const box = await pg.evaluate(() => {
    const q = s => {
      const e = document.querySelector(s)
      if (!e) return null
      const r = e.getBoundingClientRect()
      return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]
    }
    const side = document.querySelector('.nbw-bench')
    return {
      canvas: q('.nbw-canvas canvas'),
      bench: q('.nbw-bench'),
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