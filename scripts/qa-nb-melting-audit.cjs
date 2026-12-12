/* Tab2（自己动手）自动巡检：按 NB 的操作链路走一遍，把每一步的可观测状态打出来 */
const puppeteer = require('puppeteer-core')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const URL = 'http://localhost:5173/physics-lab/?exp=meltingCurve'
const sleep = ms => new Promise(r => setTimeout(r, ms))

const snap = pg => pg.evaluate(() => {
  const txt = el => (el ? el.innerText.trim() : '')
  const rows = [...document.querySelectorAll('.nb-table-modal tbody tr')].map(tr => txt(tr))
  const temps = [...document.querySelectorAll('[data-temp]')].map(el => `${el.getAttribute('data-item')}=${el.getAttribute('data-temp')}`)
  return {
    toast: txt(document.querySelector('.nb-toast')),
    stopwatch: txt(document.querySelector('.nb-digital-time')),
    sampleTemps: temps,
    tableRows: rows,
    heating: txt(document.querySelectorAll('.nb-action')[0]),
    flames: document.querySelectorAll('.nb-flame').length,
    litHits: document.querySelectorAll('.nb-lamp-hit.is-lit').length,
  }
})

async function clickSel (pg, sel, nth = 0) {
  const ok = await pg.evaluate((s, i) => {
    const el = document.querySelectorAll(s)[i]
    if (!el) return false
    el.click()
    return true
  }, sel, nth)
  await sleep(320)
  return ok
}

async function clickCard (pg, name) {
  const h = await pg.evaluateHandle(n => {
    const cs = [...document.querySelectorAll('.nb-card')]
    return cs.find(c => c.innerText.includes(n)) || null
  }, name)
  const el = h.asElement()
  if (!el) return false
  const b = await el.boundingBox()
  await pg.mouse.click(b.x + b.width / 2, b.y + b.height / 2)
  await sleep(420)
  return true
}

;(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] })
  const pg = await browser.newPage()
  const errs = []
  pg.on('pageerror', e => errs.push('pageerror ' + e.message))
  pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()) })
  await pg.setViewport({ width: 1366, height: 768 })
  await pg.goto(URL, { waitUntil: 'networkidle2' })
  await sleep(1600)
  await clickSel(pg, '.scene-tab', 1)
  await sleep(1600)

  const log = async (tag) => console.log(tag, JSON.stringify(await snap(pg)))

  await log('0 初始')

  // 阶段 1：直接点“开始加热”应被拦
  await clickSel(pg, '.nb-action', 0)
  await log('1 空手开加热')

  // 阶段 2：装器材
  await clickCard(pg, '冷水烧杯'); await clickCard(pg, '冷水烧杯')
  await log('2a 两只冷水烧杯')
  await clickCard(pg, '玻璃温度计'); await clickCard(pg, '玻璃温度计')
  await log('2b 两支温度计')
  await clickCard(pg, '酒精灯'); await clickCard(pg, '酒精灯')
  await log('2c 两台酒精灯')

  // 阶段 3：未划火柴点灯
  await clickSel(pg, '.nb-lamp-hit', 0)
  await log('3 未划火柴点灯')

  // 阶段 4：划火柴 → 点灯
  await clickSel(pg, '.nb-match-box button')
  await sleep(900)
  await clickSel(pg, '.nb-lamp-hit', 0)
  await log('4a 点1号灯')
  await sleep(900)
  await clickSel(pg, '.nb-lamp-hit', 1)
  await sleep(600)
  await log('4b 点2号灯')

  // 阶段 5：加热 16 s
  await clickSel(pg, '.nb-action', 0)
  await sleep(16000)
  await log('5 加热16s')

  // 阶段 6：暂停加热后秒表是否还在走
  await clickSel(pg, '.nb-action', 0)
  const a = await snap(pg)
  await sleep(3000)
  const b = await snap(pg)
  console.log('6 暂停后秒表', a.stopwatch, '->', b.stopwatch, '| 温度', a.sampleTemps, '->', b.sampleTemps)

  // 阶段 7：手动连续记录两次
  await clickSel(pg, '.nb-action', 1); await clickSel(pg, '.nb-action', 1)
  await log('7 连点两次记录')

  // 阶段 8：打开数据表
  await clickSel(pg, '.nb-table-button')
  await log('8 数据表')
  await pg.screenshot({ path: '_nb-audit-table.png' })
  await clickSel(pg, '.nb-table-button')

  // 阶段 9：整套换热水
  await clickCard(pg, '热水烧杯')
  await log('9 换热水')

  // 阶段 10：拖动 1 号烧杯离开石棉网（向右 120px）
  const beaker = await pg.$$('[data-item^="water:"]')
  if (beaker[0]) {
    const bb = await beaker[0].boundingBox()
    await pg.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2)
    await pg.mouse.down()
    await pg.mouse.move(bb.x + bb.width / 2 + 130, bb.y + bb.height / 2, { steps: 12 })
    await pg.mouse.up()
    await sleep(700)
  }
  await log('10 拖走1号烧杯')

  await clickSel(pg, '.nb-action', 0)
  await sleep(4000)
  await log('11 拖走后加热4s')

  await pg.screenshot({ path: '_nb-audit-stage.png' })

  // 阶段 12：手机横屏再跑一遍关键步骤
  const m = await browser.newPage()
  m.on('pageerror', e => errs.push('m pageerror ' + e.message))
  await m.setViewport({ width: 844, height: 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  const cdp = await m.createCDPSession()
  await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'pointer', value: 'coarse' }] })
  await m.goto(URL, { waitUntil: 'networkidle2' })
  await sleep(1800)
  const tabs = await m.$$('.scene-tab')
  const tb = await tabs[1].boundingBox()
  await m.mouse.click(tb.x + tb.width / 2, tb.y + tb.height / 2)
  await sleep(1800)
  await m.screenshot({ path: '_nb-audit-mobile.png' })
  const box = await m.evaluate(() => {
    const r = el => { const b = el && el.getBoundingClientRect(); return b ? [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)] : null }
    return {
      stage: r(document.querySelector('.nb-stage')),
      palette: r(document.querySelector('.nb-palette')),
      board: r(document.querySelector('.nb-board-wrap')),
      lens: r(document.querySelector('.nb-sample-lens')),
      firstCard: r(document.querySelector('.nb-card')),
      toolbar: r(document.querySelector('.nb-toolbar')),
    }
  })
  console.log('12 手机布局', JSON.stringify(box))
  await m.close()

  console.log('ERR', JSON.stringify(errs.slice(0, 6)))
  await browser.close()
})().catch(e => { console.error('FAIL', e); process.exit(1) })