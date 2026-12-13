/* 比热容 Tab2 场景脚本：装器材 → 点灯 → 加热 → 换油，出图并量取液面高度 */
const puppeteer = require('puppeteer-core')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const sleep = ms => new Promise(r => setTimeout(r, ms))
const URL = 'http://localhost:5173/physics-lab/?exp=specificHeat'
const TAG = process.argv[2] || 's1'

const clickText = async (pg, text) => {
  const ok = await pg.evaluate(t => {
    const el = [...document.querySelectorAll('.nb-card')].find(c => c.innerText.includes(t))
    if (!el) return false
    el.click()
    return true
  }, text)
  await sleep(400)
  return ok
}

const clickSel = async (pg, sel, nth = 0) => {
  const ok = await pg.evaluate((s, i) => {
    const el = document.querySelectorAll(s)[i]
    if (!el) return false
    el.click()
    return true
  }, sel, nth)
  await sleep(400)
  return ok
}

const fillInfo = pg => pg.evaluate(() => {
  const f = document.querySelector('.nb-water-fill')
  if (!f) return null
  const r = f.getBoundingClientRect()
  const host = f.parentElement.parentElement.getBoundingClientRect()
  return { fill: [Math.round(r.width), Math.round(r.height), Math.round(r.top - host.top)], hostW: Math.round(host.width), hostH: Math.round(host.height) }
})

;(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] })
  const pg = await browser.newPage()
  await pg.setViewport({ width: 1440, height: 900 })
  await pg.goto(URL, { waitUntil: 'networkidle2' })
  await sleep(1500)
  await clickSel(pg, '.scene-tab', 1)
  await sleep(1200)

  await clickText(pg, '水 100 g')
  await clickText(pg, '玻璃温度计')
  await clickText(pg, '酒精灯')
  await clickSel(pg, '.nb-lamp-hit')          // 取灯帽
  await clickText(pg, '火柴')                  // 划燃
  await sleep(700)
  await clickSel(pg, '.nb-lamp-hit')          // 点燃
  await sleep(500)
  console.log('water fill', JSON.stringify(await fillInfo(pg)))
  await pg.screenshot({ path: `_specheat-${TAG}-water0.png` })

  await clickSel(pg, '.nb-action', 0)          // 开始加热
  await sleep(25000)
  await pg.screenshot({ path: `_specheat-${TAG}-water25.png` })

  await clickText(pg, '食用油 100 g')          // 换油
  await sleep(500)
  console.log('oil fill', JSON.stringify(await fillInfo(pg)))
  await pg.screenshot({ path: `_specheat-${TAG}-oil0.png` })
  await clickSel(pg, '.nb-action', 0)
  await sleep(12000)
  await pg.screenshot({ path: `_specheat-${TAG}-oil12.png` })
  const rows = await pg.evaluate(() => {
    const btn = document.querySelector('.nb-table-button')
    btn.click()
    return true
  })
  await sleep(600)
  await pg.screenshot({ path: `_specheat-${TAG}-table.png` })

  await browser.close()
})().catch(e => { console.error('FAIL', e); process.exit(1) })
