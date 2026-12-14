/* 手机横屏 844×390 / 竖屏 390×844：布朗运动 Tab1 三步 + Tab2 观察 */
const puppeteer = require('puppeteer-core')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const sleep = ms => new Promise(r => setTimeout(r, ms))
const URL = 'http://localhost:5173/physics-lab/?exp=brownianMotion'

const clickRail = async (pg, text) => {
  const ok = await pg.evaluate(t => {
    const el = [...document.querySelectorAll('.sh-step-rail button')].find(b => b.innerText.includes(t))
    if (!el) return false
    el.click()
    return true
  }, text)
  await sleep(600)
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
const clickCard = async (pg, name) => {
  const ok = await pg.evaluate(t => {
    const el = [...document.querySelectorAll('.nbbr-card')].find(c => c.innerText.includes(t))
    if (!el) return false
    el.click()
    return true
  }, name)
  await sleep(500)
  return ok
}

async function run(w, h, tag, mobile) {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] })
  const pg = await browser.newPage()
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

  await pg.screenshot({ path: `_bm-${tag}-t1s1.png` })
  console.log(tag, 'step2 rail', await clickRail(pg, '成因'))
  await pg.screenshot({ path: `_bm-${tag}-t1s2.png` })
  console.log(tag, 'step3 rail', await clickRail(pg, '影响因素'))
  await sleep(1500)
  await pg.screenshot({ path: `_bm-${tag}-t1s3.png` })

  console.log(tag, 'tab2', await clickTab(pg, 1))
  await pg.screenshot({ path: `_bm-${tag}-t2empty.png` })
  for (const n of ['清水烧杯', '墨汁', '玻璃棒', '胶头滴管', '载玻片', '盖玻片']) {
    console.log(tag, n, await clickCard(pg, n))
    if (n === '玻璃棒') await sleep(2200)
  }
  await clickCard(pg, '调焦螺旋')
  await clickCard(pg, '调焦螺旋')
  await clickCard(pg, '调焦螺旋')
  await pg.screenshot({ path: `_bm-${tag}-t2focus.png` })
  await pg.evaluate(() => {
    const el = [...document.querySelectorAll('.nbbr-btn')].find(b => b.innerText.includes('开始计时记点'))
    if (el) el.click()
  })
  await sleep(13000)
  await pg.screenshot({ path: `_bm-${tag}-t2run.png` })

  const box = await pg.evaluate(() => {
    const q = s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] }
    return { canvas: q('.nbbr-canvas'), side: q('.nbbr-side'), rail: q('.sh-step-rail'), readout: q('.sh-readout') }
  })
  console.log(tag, JSON.stringify(box))
  await browser.close()
}

;(async () => {
  await run(844, 390, 'm-land', true)
  await run(390, 844, 'm-port', true)
})().catch(e => { console.error('FAIL', e); process.exit(1) })
