/* 油膜法估测分子大小：桌面 1280×800 + 手机横屏 844×390 验收截图 */
const puppeteer = require('puppeteer-core')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const sleep = ms => new Promise(r => setTimeout(r, ms))
const URL = 'http://localhost:5173/physics-lab/?exp=oilFilmMethod'

const clickBtn = async (pg, text) => {
  const ok = await pg.evaluate(t => {
    const want = t.replace(/\s/g, '')
    const el = [...document.querySelectorAll('button')].find(b => b.innerText.replace(/\s/g, '').includes(want) && !b.disabled)
    if (!el) return false
    el.click()
    return true
  }, text)
  await sleep(300)
  return ok
}

const clickTab = async (pg, nth) => {
  const ok = await pg.evaluate(i => {
    const els = document.querySelectorAll('.scene-tab')
    if (!els[i]) return false
    els[i].click()
    return true
  }, nth)
  await sleep(1000)
  return ok
}

async function run(w, h, tag, mobile) {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] })
  const pg = await browser.newPage()
  await pg.setViewport({ width: w, height: h, isMobile: mobile, hasTouch: true, deviceScaleFactor: 2 })
  const cdp = await pg.createCDPSession()
  await cdp.send('Emulation.setEmulatedMedia', {
    features: [{ name: 'pointer', value: 'coarse' }, { name: 'any-pointer', value: 'coarse' }],
  }).catch(() => {})
  await pg.goto(URL, { waitUntil: 'networkidle2' })
  await sleep(1600)
  await pg.screenshot({ path: `_oil-${tag}-t1s1.png` })

  console.log(tag, 's1 run', await clickBtn(pg, '滴入溶液'))
  await sleep(9800)
  await pg.screenshot({ path: `_oil-${tag}-t1s1done.png` })

  console.log(tag, 'step2', await clickBtn(pg, '撒粉滴液'))
  console.log(tag, 's2 run', await clickBtn(pg, '成膜'))
  await sleep(5200)
  await pg.screenshot({ path: `_oil-${tag}-t1s2.png` })

  console.log(tag, 'step3', await clickBtn(pg, '数格算直径'))
  console.log(tag, 's3 run', await clickBtn(pg, '数格子算面积'))
  await sleep(700)
  await pg.screenshot({ path: `_oil-${tag}-t1s3a.png` })   // ③ 前段：盖玻璃板、彩笔描轮廓
  await sleep(4200)
  await pg.screenshot({ path: `_oil-${tag}-t1s3.png` })

  console.log(tag, 'tab2', await clickTab(pg, 1))
  await pg.screenshot({ path: `_oil-${tag}-t2-0.png` })
  console.log(tag, 't2 powder', await clickBtn(pg, '撒痱子粉'))
  await sleep(1800)
  await pg.screenshot({ path: `_oil-${tag}-t2-1.png` })
  console.log(tag, 't2 drop', await clickBtn(pg, '滴一滴油酸'))
  await sleep(3800)
  await pg.screenshot({ path: `_oil-${tag}-t2-2.png` })
  console.log(tag, 't2 trace', await clickBtn(pg, '盖玻璃板'))
  await sleep(2400)
  await pg.screenshot({ path: `_oil-${tag}-t2-3.png` })
  console.log(tag, 't2 grid', await clickBtn(pg, '铺坐标纸'))
  await sleep(3000)
  await pg.screenshot({ path: `_oil-${tag}-t2-4.png` })
  console.log(tag, 't2 calc', await clickBtn(pg, '计算分子直径'))
  await sleep(700)
  await pg.screenshot({ path: `_oil-${tag}-t2-5.png` })

  const box = await pg.evaluate(() => {
    const q = s => {
      const e = document.querySelector(s)
      if (!e) return null
      const r = e.getBoundingClientRect()
      return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]
    }
    return { canvas: q('.nbof-canvas canvas') || q('.mp-demo canvas'), side: q('.scene-side') || q('aside'), rail: q('.sh-step-rail') }
  })
  console.log(tag, JSON.stringify(box))
  await browser.close()
}

;(async () => {
  await run(1280, 800, 'desk', false)
  await run(844, 390, 'm-land', true)
})().catch(e => { console.error('FAIL', e); process.exit(1) })