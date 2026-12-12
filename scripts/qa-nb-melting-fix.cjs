/* 修复后回归：1366×768 真实鼠标点击 + 拖拽 + 停火停表 + 记录去重 + 换水清表 */
const puppeteer = require('puppeteer-core')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const URL = 'http://localhost:5173/physics-lab/?exp=meltingCurve'
const sleep = ms => new Promise(r => setTimeout(r, ms))

const snap = pg => pg.evaluate(() => ({
  toast: document.querySelector('.nb-toast')?.innerText || '',
  sw: document.querySelector('.nb-digital-time')?.innerText || '',
  temps: [...document.querySelectorAll('[data-temp]')].map(e => e.getAttribute('data-temp')),
  heating: document.querySelectorAll('.nb-action')[0]?.innerText,
  rows: document.querySelectorAll('.nb-table-modal tbody tr').length,
  tableText: [...document.querySelectorAll('.nb-table-modal tbody tr')].map(t => t.innerText.replace(/\s+/g, ' ')),
}))

async function realClick (pg, sel, nth = 0) {
  const els = await pg.$$(sel)
  const el = els[nth]
  if (!el) return false
  const b = await el.boundingBox()
  if (!b) return false
  await pg.mouse.click(b.x + b.width / 2, b.y + b.height / 2)
  await sleep(350)
  return true
}

;(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] })
  const pg = await browser.newPage()
  const errs = []
  pg.on('pageerror', e => errs.push(String(e)))
  pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()) })
  await pg.setViewport({ width: 1366, height: 768 })
  await pg.goto(URL, { waitUntil: 'networkidle2' })
  await sleep(1500)
  await realClick(pg, '.scene-tab', 1)
  await sleep(1500)

  const btn = await pg.evaluate(() => {
    const b = document.querySelectorAll('.nb-action')[0].getBoundingClientRect()
    return { bottom: Math.round(b.bottom), vh: innerHeight, hit: !!document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2) }
  })
  console.log('工具栏可达性', JSON.stringify(btn))

  // 装机
  for (const n of ['冷水烧杯', '冷水烧杯', '玻璃温度计', '玻璃温度计', '酒精灯', '酒精灯']) {
    const h = await pg.evaluateHandle(x => [...document.querySelectorAll('.nb-card')].find(c => c.innerText.includes(x)), n)
    const el = h.asElement(); const b = await el.boundingBox()
    await pg.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await sleep(380)
  }
  console.log('装机', JSON.stringify(await snap(pg)))

  // 划火柴 + 点亮两台（每台两次：取帽→点燃）
  await realClick(pg, '.nb-match-box button'); await sleep(800)
  await realClick(pg, '.nb-lamp-hit', 0); await realClick(pg, '.nb-lamp-hit', 0); await sleep(400)
  await realClick(pg, '.nb-lamp-hit', 1); await realClick(pg, '.nb-lamp-hit', 1); await sleep(500)
  console.log('点灯', JSON.stringify(await pg.evaluate(() => ({ lit: document.querySelectorAll('.nb-lamp-hit.is-lit').length, toast: document.querySelector('.nb-toast')?.innerText }))))

  // 真实点“开始加热”
  await realClick(pg, '.nb-action', 0)
  await sleep(11000)
  const heating = await snap(pg)
  console.log('加热11s', JSON.stringify(heating))

  // 打开表看行
  await realClick(pg, '.nb-table-button')
  const t1 = await snap(pg)
  console.log('表1', JSON.stringify(t1.tableText))

  // 连点两次记录
  await pg.evaluate(() => { document.querySelectorAll('.nb-action')[1].click(); document.querySelectorAll('.nb-action')[1].click() })
  await sleep(400)
  const t2 = await snap(pg)
  console.log('连点记录后', JSON.stringify(t2.tableText))
  await realClick(pg, '.nb-table-button')

  // 熄灯：点两次（已点燃→盖灭）
  await realClick(pg, '.nb-lamp-hit', 0); await realClick(pg, '.nb-lamp-hit', 0); await sleep(200)
  await realClick(pg, '.nb-lamp-hit', 1); await realClick(pg, '.nb-lamp-hit', 1); await sleep(400)
  const a = await snap(pg); await sleep(2500); const b = await snap(pg)
  console.log('熄灯后', JSON.stringify({ swA: a.sw, swB: b.sw, heating: b.heating }))

  // 换热水：应清表
  const h = await pg.evaluateHandle(() => [...document.querySelectorAll('.nb-card')].find(c => c.innerText.includes('热水')))
  const el = h.asElement(); const bb = await el.boundingBox()
  await pg.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); await sleep(500)
  console.log('换热水', JSON.stringify(await snap(pg)))

  await pg.screenshot({ path: '_nb-fix-768.png' })
  console.log('ERR', JSON.stringify(errs.slice(0, 4)))
  await browser.close()
})().catch(e => { console.error('FAIL', e); process.exit(1) })