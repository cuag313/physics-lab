/* 比热容 Tab2 双烧杯：装两杯 → 温度计 ×2 → 酒精灯 ×2 → 划火柴 → 点灯 → 同时加热 */
const puppeteer = require('puppeteer-core')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const sleep = ms => new Promise(r => setTimeout(r, ms))

;(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] })
  const pg = await browser.newPage()
  await pg.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 })
  await pg.goto('http://localhost:5173/physics-lab/?exp=specificHeat', { waitUntil: 'networkidle2' })
  await sleep(1800)
  await pg.evaluate(() => document.querySelectorAll('.scene-tab')[1].click())
  await sleep(1400)
  await pg.screenshot({ path: '_sh-t2-empty.png' })

  const clickCard = async name => {
    await pg.evaluate(n => {
      const b = [...document.querySelectorAll('.nb-palette button')].find(x => x.innerText.includes(n))
      if (b) b.click()
    }, name)
    await sleep(650)
  }
  await clickCard('水 100 g')
  await clickCard('食用油 100 g')
  await clickCard('玻璃温度计')
  await clickCard('酒精灯')
  await sleep(600)
  await pg.screenshot({ path: '_sh-t2-assembled.png' })

  await clickCard('火柴')
  await sleep(1200)
  // 左灯：第一次取下灯帽，第二次（火柴燃烧时）点燃两盏
  const lamps = await pg.evaluate(() => {
    const list = [...document.querySelectorAll('.nb-lamp-hit')]
    return list.map(el => {
      const r = el.getBoundingClientRect()
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
    })
  })
  console.log('lamps', JSON.stringify(lamps))
  await pg.mouse.click(lamps[0].x, lamps[0].y)
  await sleep(700)
  await pg.mouse.click(lamps[0].x, lamps[0].y)
  await sleep(1000)
  await pg.screenshot({ path: '_sh-t2-lit.png' })

  await pg.evaluate(() => {
    const b = [...document.querySelectorAll('.nb-action')].find(x => x.innerText.includes('开始加热'))
    if (b) b.click()
  })
  await sleep(16000)
  await pg.screenshot({ path: '_sh-t2-heating.png' })
  const info = await pg.evaluate(() => {
    const toasts = document.querySelector('.nb-toast')?.innerText || ''
    return { toasts }
  })
  console.log('after', JSON.stringify(info))
  await pg.evaluate(() => {
    const b = [...document.querySelectorAll('.nb-action')].find(x => x.innerText.includes('记录') || x.innerText.includes('Table'))
    if (b) b.click()
  })
  await sleep(600)
  await pg.screenshot({ path: '_sh-t2-table.png' })
  await browser.close()
})().catch(e => { console.error('FAIL', e); process.exit(1) })
