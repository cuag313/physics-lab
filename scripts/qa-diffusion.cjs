/* 扩散现象：Tab1 三步 + Tab2 抽隔板扩散 出图（桌面 1440×900） */
const puppeteer = require('puppeteer-core')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const sleep = ms => new Promise(r => setTimeout(r, ms))
const URL = 'http://localhost:5173/physics-lab/?exp=diffusion'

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
  await sleep(1800)

  await pg.screenshot({ path: '_df-t1-s1-closed.png' })
  console.log('open plate', await clickText(pg, 'button', '抽去玻璃片'))
  await sleep(9000)
  await pg.screenshot({ path: '_df-t1-s1-mix.png' })

  console.log('step2', await clickText(pg, 'button', '② 液体扩散'))
  await sleep(11000)
  await pg.screenshot({ path: '_df-t1-s2.png' })

  console.log('step3', await clickText(pg, 'button', '③ 固体扩散'))
  console.log('press', await clickText(pg, 'button', '压合 5 年'))
  await sleep(7000)
  await pg.screenshot({ path: '_df-t1-s3.png' })

  console.log('tab2', await clickText(pg, '.scene-tab', '自己动手'))
  await sleep(900)
  await pg.screenshot({ path: '_df-t2-init.png' })
  console.log('draw', await clickText(pg, 'button', '抽去隔板'))
  await sleep(9000)
  await pg.screenshot({ path: '_df-t2-run.png' })
  await sleep(16000)
  await pg.screenshot({ path: '_df-t2-run2.png' })

  await browser.close()
})().catch(e => { console.error('FAIL', e); process.exit(1) })
