/* 布朗运动：Tab1 三步 + Tab2 全流程出图 */
const puppeteer = require('puppeteer-core')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const sleep = ms => new Promise(r => setTimeout(r, ms))
const URL = 'http://localhost:5173/physics-lab/?exp=brownianMotion'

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
  await pg.setViewport({ width: 1440, height: 900 })
  await pg.goto(URL, { waitUntil: 'networkidle2' })
  await sleep(1600)

  await sleep(6000)
  await pg.screenshot({ path: '_bm-t1-step1.png' })
  console.log('step1 ok', await clickText(pg, 'button', '② 成因'))
  await sleep(2500)
  await pg.screenshot({ path: '_bm-t1-step2.png' })
  console.log('step2 ok', await clickText(pg, 'button', '③ 影响因素'))
  await sleep(5000)
  await pg.screenshot({ path: '_bm-t1-step3.png' })

  // Tab2
  console.log('tab2', await clickText(pg, '.scene-tab', '自己动手'))
  await sleep(900)
  await pg.screenshot({ path: '_bm-t2-empty.png' })
  for (const name of ['清水烧杯', '墨汁', '玻璃棒']) {
    console.log(name, await clickText(pg, '.nbbr-card', name))
  }
  await sleep(1800)
  await pg.screenshot({ path: '_bm-t2-ink.png' })
  for (const name of ['胶头滴管', '载玻片', '盖玻片']) {
    console.log(name, await clickText(pg, '.nbbr-card', name))
  }
  for (let i = 0; i < 3; i++) console.log('focus', await clickText(pg, '.nbbr-card', '调焦螺旋'))
  await sleep(600)
  await pg.screenshot({ path: '_bm-t2-focus.png' })

  console.log('run', await clickText(pg, '.nbbr-btn', '开始计时记点'))
  await sleep(16000)
  await pg.screenshot({ path: '_bm-t2-run.png' })
  console.log('table', await clickText(pg, '.nbbr-tablebtn button', '数据表'))
  await sleep(600)
  await pg.screenshot({ path: '_bm-t2-table.png' })

  await browser.close()
})().catch(e => { console.error('FAIL', e); process.exit(1) })
