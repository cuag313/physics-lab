/* 蒸发快慢：Tab1 三步 + Tab2 加热静置 出图（桌面 1440×900） */
const puppeteer = require('puppeteer-core')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const sleep = ms => new Promise(r => setTimeout(r, ms))
const URL = process.env.QA_URL || 'http://localhost:5173/physics-lab/?exp=evaporation'

const clickText = async (pg, sel, text) => {
  const ok = await pg.evaluate((s, t) => {
    const el = [...document.querySelectorAll(s)].find(c => c.innerText.replace(/\s/g, '').includes(t.replace(/\s/g, '')))
    if (!el) return false
    el.click()
    return true
  }, sel, text)
  await sleep(420)
  return ok
}

;(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] })
  const pg = await browser.newPage()
  pg.on('pageerror', e => console.log('PAGEERROR:', e.message))
  pg.on('console', m => { if (m.type() === 'error') console.log('CONSOLE:', m.text()) })
  await pg.setViewport({ width: 1440, height: 900 })
  await pg.goto(URL, { waitUntil: 'networkidle2' })
  await sleep(1800)

  await pg.screenshot({ path: '_ev-t1-s1-idle.png' })
  console.log('drop1', await clickText(pg, 'button', '各滴一滴水'))
  await sleep(2600)
  await pg.screenshot({ path: '_ev-t1-s1-run.png' })
  await sleep(11000)
  await pg.screenshot({ path: '_ev-t1-s1-done.png' })

  console.log('step2', await clickText(pg, 'button', '② 空气流速'))
  console.log('drop2', await clickText(pg, 'button', '各滴一滴水'))
  await sleep(4000)
  await pg.screenshot({ path: '_ev-t1-s2.png' })

  console.log('step3', await clickText(pg, 'button', '③ 液体温度'))
  console.log('drop3', await clickText(pg, 'button', '各滴一滴水'))
  await sleep(5000)
  await pg.screenshot({ path: '_ev-t1-s3.png' })

  console.log('tab2', await clickText(pg, '.scene-tab', '自己动手'))
  await sleep(900)
  await pg.screenshot({ path: '_ev-t2-init.png' })
  console.log('run', await clickText(pg, 'button', '加热 A 杯'))
  await sleep(1500)
  await pg.screenshot({ path: '_ev-t2-heat.png' })
  await sleep(4500)
  await pg.screenshot({ path: '_ev-t2-run.png' })
  await sleep(14000)
  await pg.screenshot({ path: '_ev-t2-done.png' })

  await browser.close()
})().catch(e => { console.error('FAIL', e); process.exit(1) })