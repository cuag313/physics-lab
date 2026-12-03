const puppeteer = require('puppeteer-core')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const EXE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const URL = process.env.LF_URL || 'http://localhost:5173/physics-lab/'
;(async () => {
  const b = await puppeteer.launch({ executablePath: EXE, headless: 'new', args: ['--no-sandbox'] })
  const p = await b.newPage()
  await p.setViewport({ width: 1680, height: 1000, deviceScaleFactor: 1 })
  p.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text().slice(0, 400)) })
  p.on('pageerror', (e) => console.log('[pageerror]', e.message))
  await p.goto(URL, { waitUntil: 'networkidle2' })
  await sleep(900)
  await p.evaluate(() => { const e = [...document.querySelectorAll('.category-tab')].find((x) => (x.innerText || '').includes('电学')); if (e) e.click() })
  await sleep(1200)
  await p.evaluate(() => {
    const els = [...document.querySelectorAll('div, span')].filter((x) => (x.innerText || '').trim() === '洛伦兹力与带电粒子偏转')
    if (els.length) els[els.length - 1].click()
  })
  await sleep(2400)
  await p.evaluate(() => { const t = [...document.querySelectorAll('.scene-tab')].find((x) => (x.innerText || '').includes('设备操作')); if (t) t.click() })
  await sleep(2200)

  const box = async (n) => p.evaluate((name) => {
    const c = document.querySelector('canvas'); const a = (c._dbg.areas || []).find((x) => x.n === name)
    if (!a) return null
    const r = c.getBoundingClientRect()
    return { x: r.x + a.x, y: r.y + a.y, w: a.w, h: a.h }
  }, n)
  const click = async (n) => {
    const a = await box(n); if (!a) { console.log('no area', n); return }
    await p.mouse.click(a.x + a.w / 2, a.y + a.h / 2); await sleep(450)
  }
  const dragTo = async (n, ratio) => {
    const a = await box(n); if (!a) { console.log('no area', n); return }
    const x0 = a.x + 10, w = a.w - 20
    await p.mouse.move(a.x + a.w / 2, a.y + a.h / 2)
    await p.mouse.down()
    await p.mouse.move(x0 + w * ratio, a.y + a.h / 2, { steps: 8 })
    await p.mouse.up(); await sleep(500)
  }

  await click('diyPower'); await sleep(1200)
  await dragTo('diyI', 0)          // 励磁归零
  await sleep(600)
  await p.screenshot({ path: 'shot-lf5-straight.png' })
  console.log('straight:', JSON.stringify(await p.evaluate(() => document.querySelector('canvas')._dbg)))

  await dragTo('diyUd', 200 / 300) // 偏转极电压 200 V
  await sleep(1800)
  await p.screenshot({ path: 'shot-lf5-e200.png' })
  console.log('ud200:', JSON.stringify(await p.evaluate(() => document.querySelector('canvas')._dbg)))

  await click('diyPolDown'); await sleep(1400)
  await p.screenshot({ path: 'shot-lf5-down.png' })
  console.log('down:', JSON.stringify(await p.evaluate(() => document.querySelector('canvas')._dbg)))

  await dragTo('diyUd', 300 / 300) // 300 V
  await sleep(1400)
  await p.screenshot({ path: 'shot-lf5-e300.png' })

  await click('diyPolUp'); await sleep(400)
  await dragTo('diyI', 0.8 / 2.5)  // 磁场再开 → 复合场
  await sleep(1600)
  await p.screenshot({ path: 'shot-lf5-mixed.png' })
  console.log('mixed:', JSON.stringify(await p.evaluate(() => document.querySelector('canvas')._dbg)))

  await click('diyDirOut'); await sleep(1800) // 两种力反向 → 速度选择器
  await p.screenshot({ path: 'shot-lf5-selector.png' })
  await b.close()
})()
