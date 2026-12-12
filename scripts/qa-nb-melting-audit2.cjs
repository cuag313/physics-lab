/* Tab2 补充巡检：拖拽（按可视子元素抓）、熄灯后秒表、传感器切换、单只烧杯换水 */
const puppeteer = require('puppeteer-core')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const URL = 'http://localhost:5173/physics-lab/?exp=meltingCurve'
const sleep = ms => new Promise(r => setTimeout(r, ms))
const clickSel = async (pg, sel, nth = 0) => {
  await pg.evaluate((s, i) => document.querySelectorAll(s)[i]?.click(), sel, nth)
  await sleep(320)
}
const clickCard = async (pg, name) => {
  const h = await pg.evaluateHandle(n => [...document.querySelectorAll('.nb-card')].find(c => c.innerText.includes(n)) || null, name)
  const el = h.asElement()
  if (el) { const b = await el.boundingBox(); await pg.mouse.click(b.x + b.width / 2, b.y + b.height / 2) }
  await sleep(420)
}
const state = pg => pg.evaluate(() => ({
  toast: document.querySelector('.nb-toast')?.innerText || '',
  sw: document.querySelector('.nb-digital-time')?.innerText || '',
  temps: [...document.querySelectorAll('[data-temp]')].map(e => e.getAttribute('data-temp')),
  heating: document.querySelectorAll('.nb-action')[0]?.innerText,
  lamps: document.querySelectorAll('.nb-lamp-hit.is-lit').length,
}))

;(async () => {
  const b = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] })
  const pg = await b.newPage()
  const errs = []
  pg.on('pageerror', e => errs.push(String(e)))
  await pg.setViewport({ width: 1366, height: 768 })
  await pg.goto(URL, { waitUntil: 'networkidle2' })
  await sleep(1500)
  await clickSel(pg, '.scene-tab', 1); await sleep(1500)
  await clickCard(pg, '冷水烧杯'); await clickCard(pg, '冷水烧杯')
  await clickCard(pg, '玻璃温度计'); await clickCard(pg, '玻璃温度计')
  await clickCard(pg, '酒精灯'); await clickCard(pg, '酒精灯')
  await clickSel(pg, '.nb-match-box button'); await sleep(900)
  await clickSel(pg, '.nb-lamp-hit', 0); await sleep(500)
  await clickSel(pg, '.nb-lamp-hit', 0); await sleep(500)
  console.log('灯状态', JSON.stringify(await state(pg)))

  // 拖 1 号烧杯（用可视的杯身元素抓，而不是 0 尺寸的世界层）
  const target = await pg.evaluateHandle(() => {
    const w = document.querySelectorAll('[data-item^="water:"]')[0]
    return w ? w.querySelector('.nb-water-fill') || w.querySelector('img') || w : null
  })
  const el = target.asElement()
  if (el) {
    const bb = await el.boundingBox()
    console.log('beaker bbox', JSON.stringify(bb))
    if (bb) {
      await pg.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2)
      await pg.mouse.down()
      await pg.mouse.move(bb.x + bb.width / 2 + 150, bb.y + bb.height / 2 + 40, { steps: 14 })
      await pg.mouse.up()
      await sleep(800)
    }
  }
  console.log('拖动后', JSON.stringify(await state(pg)))

  // 开始加热 8s
  await clickSel(pg, '.nb-action', 0)
  await sleep(8000)
  console.log('加热8s', JSON.stringify(await state(pg)))

  // 熄灭 1 号灯（点两次：已点燃→盖灭）
  await clickSel(pg, '.nb-lamp-hit', 0); await sleep(400)
  const s1 = await state(pg)
  await sleep(2500)
  const s2 = await state(pg)
  console.log('熄灯后秒表', s1.sw, '->', s2.sw, '| heating', s2.heating, '| toast', s1.toast)

  // 切换传感器
  await clickCard(pg, '温度传感器')
  console.log('切传感器', JSON.stringify(await state(pg)), '| 数字镜头', await pg.evaluate(() => document.querySelectorAll('.nb-digital-lens').length))

  console.log('ERR', JSON.stringify(errs.slice(0, 4)))
  await b.close()
})()