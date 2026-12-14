/* 比热容 Tab2 双烧杯：手机横竖屏 */
const puppeteer = require('puppeteer-core')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const sleep = ms => new Promise(r => setTimeout(r, ms))

async function shoot(w, h, coarse, tag) {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] })
  const pg = await browser.newPage()
  await pg.setViewport({ width: w, height: h, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  if (coarse) {
    const cdp = await pg.createCDPSession()
    await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'pointer', value: 'coarse' }] })
  }
  await pg.goto('http://localhost:5173/physics-lab/?exp=specificHeat', { waitUntil: 'networkidle2' })
  await sleep(1800)
  await pg.evaluate(() => document.querySelectorAll('.scene-tab')[1].click())
  await sleep(1400)
  const clickCard = async name => {
    await pg.evaluate(n => {
      const b = [...document.querySelectorAll('.nb-palette button')].find(x => x.innerText.includes(n))
      if (b) b.click()
    }, name)
    await sleep(600)
  }
  await clickCard('水 100 g')
  await clickCard('食用油 100 g')
  await clickCard('玻璃温度计')
  await clickCard('酒精灯')
  await sleep(800)
  await pg.screenshot({ path: `_sh-m-${tag}-empty.png` })
  await browser.close()
}

;(async () => {
  await shoot(844, 390, true, 'land')
  await shoot(390, 844, true, 'port')
})().catch(e => { console.error('FAIL', e); process.exit(1) })
