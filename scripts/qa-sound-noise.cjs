/* 噪声的防治：Tab1 四步演示 + Tab2 自己动手（声级计/噪声源音箱/隔音板/隔音耳罩）验收截图
 * 桌面 1280×800、手机横屏 844×390
 * 用法：node scripts/qa-sound-noise.cjs
 */
const puppeteer = require('puppeteer-core')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const sleep = ms => new Promise(r => setTimeout(r, ms))
const URL = 'http://localhost:5173/physics-lab/?exp=soundNoise'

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
  const el = document.querySelector('.nbn-bench [data-role="status"]')
  return el ? el.innerText.replace(/\n/g, ' / ') : ''
})
const conclusion = async pg => await pg.evaluate(() => {
  const el = document.querySelector('.nbn [data-role="conclusion"]')
  return el ? el.innerText.replace(/\n/g, ' ') : ''
})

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
  await pg.screenshot({ path: `_sns-${tag}-t1-s0.png` })

  /* ---- Tab1 四步 ---- */
  console.log(tag, 's0 run', await clickBtn(pg, '先听音叉'))
  await sleep(1600)
  await pg.screenshot({ path: `_sns-${tag}-t1-s0tone.png` })
  await sleep(2000)
  await pg.screenshot({ path: `_sns-${tag}-t1-s0noise.png` })
  await sleep(2400)
  await pg.screenshot({ path: `_sns-${tag}-t1-s0done.png` })

  console.log(tag, 'step2', await clickBtn(pg, '分贝（dB）'))
  console.log(tag, 's1 run', await clickBtn(pg, '用声级计测四种声音'))
  await sleep(1300)
  await pg.screenshot({ path: `_sns-${tag}-t1-s1-40.png` })
  await sleep(1350)
  await pg.screenshot({ path: `_sns-${tag}-t1-s1-60.png` })
  await sleep(1350)
  await pg.screenshot({ path: `_sns-${tag}-t1-s1-80.png` })
  await sleep(2400)
  await pg.screenshot({ path: `_sns-${tag}-t1-s1-95done.png` })

  console.log(tag, 'step3', await clickBtn(pg, '控制噪声三途径'))
  console.log(tag, 's2 run', await clickBtn(pg, '演示三种控制噪声的途径'))
  await sleep(1100)
  await pg.screenshot({ path: `_sns-${tag}-t1-s2-none.png` })
  await sleep(1300)
  await pg.screenshot({ path: `_sns-${tag}-t1-s2-source.png` })
  await sleep(1300)
  await pg.screenshot({ path: `_sns-${tag}-t1-s2-path.png` })
  await sleep(1300)
  await pg.screenshot({ path: `_sns-${tag}-t1-s2-ear.png` })
  await sleep(1300)
  await pg.screenshot({ path: `_sns-${tag}-t1-s2-done.png` })

  console.log(tag, 'step4', await clickBtn(pg, '乐声也会成为噪声'))
  console.log(tag, 's3 run', await clickBtn(pg, '听同一段音乐的白天与深夜'))
  await sleep(1400)
  await pg.screenshot({ path: `_sns-${tag}-t1-s3-day.png` })
  await sleep(2100)
  await pg.screenshot({ path: `_sns-${tag}-t1-s3-night.png` })
  await sleep(2300)
  await pg.screenshot({ path: `_sns-${tag}-t1-s3-done.png` })

  /* ---- Tab2 自己动手 ---- */
  console.log(tag, 'tab2', await clickTab(pg, 1))
  await sleep(700)
  await pg.screenshot({ path: `_sns-${tag}-t2-0-empty.png` })

  const clickPart = async key => {
    const ok = await pg.evaluate(k => {
      const el = document.querySelector(`.nbn-bench .nbn-part[data-part="${k}"]`)
      if (!el) return false
      el.click()
      return true
    }, key)
    await sleep(240)
    return ok
  }
  const SEL = '.nbn-canvas canvas'

  console.log(tag, 'p out-of-order speaker', await clickPart('speaker'), '|', await benchMsg(pg))
  console.log(tag, 'p meter', await clickPart('meter'), '|', await benchMsg(pg))
  console.log(tag, 'p speaker', await clickPart('speaker'), '|', await benchMsg(pg))
  await pg.screenshot({ path: `_sns-${tag}-t2-1-half.png` })
  console.log(tag, 'p barrier', await clickPart('barrier'), '|', await benchMsg(pg))
  console.log(tag, 'p earmuff', await clickPart('earmuff'), '|', await benchMsg(pg))
  await sleep(400)
  await pg.screenshot({ path: `_sns-${tag}-t2-1-built.png` })

  /* 点声级计机身电源键 (133, 113) 开始测量 */
  await clickDesign(pg, SEL, 133, 113)
  await sleep(900)
  console.log(tag, 'on (canvas power)', '|', await benchMsg(pg))
  await pg.screenshot({ path: `_sns-${tag}-t2-2-on.png` })

  /* 切换噪声源：施工电钻 80 dB（记录表清空） */
  const clickSrc = async k => {
    const ok = await pg.evaluate(k => {
      const el = document.querySelector(`.nbn-bench .nbn-src[data-source="${k}"]`)
      if (!el) return false
      el.click()
      return true
    }, k)
    await sleep(420)
    return ok
  }
  console.log(tag, 'src drill', await clickSrc('drill'), '|', await benchMsg(pg))
  await pg.screenshot({ path: `_sns-${tag}-t2-3-drill.png` })
  console.log(tag, 'src music', await clickSrc('music'), '|', await benchMsg(pg))
  await pg.screenshot({ path: `_sns-${tag}-t2-3-music.png` })
  console.log(tag, 'src traffic', await clickSrc('traffic'), '|', await benchMsg(pg))

  /* 三项防治措施逐项采取 */
  const clickM = async k => {
    const ok = await pg.evaluate(k => {
      const el = document.querySelector(`.nbn-bench .nbn-method[data-m="${k}"]`)
      if (!el) return false
      el.click()
      return true
    }, k)
    await sleep(480)
    return ok
  }
  console.log(tag, 'm source', await clickM('source'), '|', await benchMsg(pg))
  await pg.screenshot({ path: `_sns-${tag}-t2-4-source.png` })
  console.log(tag, 'm path', await clickM('path'), '|', await benchMsg(pg))
  await pg.screenshot({ path: `_sns-${tag}-t2-4-path.png` })
  console.log(tag, 'm ear', await clickM('ear'), '|', await benchMsg(pg))
  await sleep(300)
  console.log(tag, 'conclusion', '|', await conclusion(pg))
  await pg.screenshot({ path: `_sns-${tag}-t2-4-all.png` })

  /* 撤销传播中措施 → 读数回升；再撤销其余 */
  console.log(tag, 'm path off', await clickM('path'), '|', await benchMsg(pg))
  await sleep(300)
  await pg.screenshot({ path: `_sns-${tag}-t2-5-pathoff.png` })

  /* 停止测量（按钮） */
  const stopOk = await pg.evaluate(() => {
    const b = document.querySelector('.nbn-bench .nbn-primary[data-act="power"]')
    if (!b) return false
    b.click()
    return true
  })
  await sleep(520)
  console.log(tag, 'stop', stopOk, '|', await benchMsg(pg))
  await pg.screenshot({ path: `_sns-${tag}-t2-6-off.png` })

  /* 重置 */
  console.log(tag, 'reset', await clickBtn(pg, '重新开始'))
  await sleep(400)
  console.log(tag, 'after reset:', await benchMsg(pg))
  await pg.screenshot({ path: `_sns-${tag}-t2-7-reset.png` })

  const box = await pg.evaluate(() => {
    const q = s => {
      const e = document.querySelector(s)
      if (!e) return null
      const r = e.getBoundingClientRect()
      return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]
    }
    const side = document.querySelector('.nbn-bench')
    return {
      canvas: q('.nbn-canvas canvas'),
      bench: q('.nbn-bench'),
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