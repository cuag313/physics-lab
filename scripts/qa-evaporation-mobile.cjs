/* 蒸发快慢：手机横屏 844×390 / 竖屏 390×844 */
const puppeteer = require('puppeteer-core')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const sleep = ms => new Promise(r => setTimeout(r, ms))
const URL = process.env.QA_URL || 'http://localhost:5173/physics-lab/?exp=evaporation'

const clickRail = async (pg, text) => {
  const ok = await pg.evaluate(t => {
    const el = [...document.querySelectorAll('.sh-step-rail button')].find(b => b.innerText.includes(t))
    if (!el) return false
    el.click()
    return true
  }, text)
  await sleep(700)
  return ok
}
const clickTab = async (pg, nth) => {
  const ok = await pg.evaluate(i => {
    const el = document.querySelectorAll('.scene-tab')[i]
    if (!el) return false
    el.click()
    return true
  }, nth)
  await sleep(1200)
  return ok
}
const clickAny = async (pg, text) => {
  const ok = await pg.evaluate((t) => {
    const want = t.replace(/\s/g, '')
    const el = [...document.querySelectorAll('button')].find(b => b.innerText.replace(/\s/g, '').includes(want))
    if (!el) return false
    el.click()
    return true
  }, text)
  await sleep(700)
  return ok
}

async function run(w, h, tag, mobile) {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] })
  const pg = await browser.newPage()
  pg.on('pageerror', e => console.log(tag, 'PAGEERROR:', e.message))
  await pg.setViewport({ width: w, height: h, isMobile: mobile, hasTouch: true, deviceScaleFactor: 2 })
  const cdp = await pg.createCDPSession()
  try {
    await cdp.send('Emulation.setEmulatedMedia', {
      features: [
        { name: 'pointer', value: 'coarse' },
        { name: 'any-pointer', value: 'coarse' },
      ],
    })
  } catch (e) {
    console.log('media feature warn', e.message)
  }
  await pg.reload({ waitUntil: 'networkidle2' })
  await pg.goto(URL, { waitUntil: 'networkidle2' })
  await sleep(1600)

  await pg.screenshot({ path: `_ev-${tag}-t1s1.png` })
  console.log(tag, 'drop', await clickAny(pg, '各滴一滴水'))
  await sleep(5000)
  await pg.screenshot({ path: `_ev-${tag}-t1s1run.png` })

  console.log(tag, 'step2', await clickRail(pg, '②'))
  console.log(tag, 'drop2', await clickAny(pg, '各滴一滴水'))
  await sleep(4000)
  await pg.screenshot({ path: `_ev-${tag}-t1s2.png` })

  console.log(tag, 'step3', await clickRail(pg, '③'))
  console.log(tag, 'drop3', await clickAny(pg, '各滴一滴水'))
  await sleep(4000)
  await pg.screenshot({ path: `_ev-${tag}-t1s3.png` })

  console.log(tag, 'tab2', await clickTab(pg, 1))
  await pg.screenshot({ path: `_ev-${tag}-t2init.png` })
  console.log(tag, 'run', await clickAny(pg, '加热 A 杯'))
  await sleep(1400)
  await pg.screenshot({ path: `_ev-${tag}-t2heat.png` })
  await sleep(6600)
  await pg.screenshot({ path: `_ev-${tag}-t2run.png` })

  const box = await pg.evaluate(() => {
    const q = s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] }
    return { canvas: q('.nbev-canvas canvas'), side: q('.nbev aside'), rail: q('.sh-step-rail') }
  })
  console.log(tag, JSON.stringify(box))
  await browser.close()
}

;(async () => {
  await run(844, 390, 'm-land', true)
  await run(390, 844, 'm-port', true)
})().catch(e => { console.error('FAIL', e); process.exit(1) })