// 窄视口核对：1366×768 / 1280×800 下面板是否溢出、表格门槛是否合理
const puppeteer = require('puppeteer-core')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const EXE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const URL = process.env.LF_URL || 'http://localhost:5173/physics-lab/'
;(async () => {
  const b = await puppeteer.launch({ executablePath: EXE, headless: 'new', args: ['--no-sandbox'] })
  for (const [w, h] of [[1366, 768], [1280, 800]]) {
    const p = await b.newPage()
    await p.setViewport({ width: w, height: h, deviceScaleFactor: 1 })
    p.on('pageerror', (e) => console.log('[pageerror]', e.message))
    await p.goto(URL, { waitUntil: 'networkidle2' })
    await sleep(900)
    await p.evaluate(() => { const e = [...document.querySelectorAll('.category-tab')].find((x) => (x.innerText || '').includes('电学')); if (e) e.click() })
    await sleep(1000)
    await p.evaluate(() => {
      const els = [...document.querySelectorAll('div, span')].filter((x) => (x.innerText || '').trim() === '洛伦兹力与带电粒子偏转')
      if (els.length) els[els.length - 1].click()
    })
    await sleep(2200)
    await p.evaluate(() => { const t = [...document.querySelectorAll('.scene-tab')].find((x) => (x.innerText || '').includes('设备操作')); if (t) t.click() })
    await sleep(2000)
    const box = async (n) => p.evaluate((name) => {
      const c = document.querySelector('canvas'); const a = (c._dbg.areas || []).find((x) => x.n === name)
      if (!a) return null
      const r = c.getBoundingClientRect()
      return { x: r.x + a.x, y: r.y + a.y, w: a.w, h: a.h }
    }, n)
    const click = async (n) => { const a = await box(n); if (!a) return console.log('no area', n); await p.mouse.click(a.x + a.w / 2, a.y + a.h / 2); await sleep(420) }
    const dragTo = async (n, ratio) => {
      const a = await box(n); if (!a) return console.log('no area', n)
      const x0 = a.x + 10, wd = a.w - 20
      await p.mouse.move(a.x + a.w / 2, a.y + a.h / 2); await p.mouse.down()
      await p.mouse.move(x0 + wd * ratio, a.y + a.h / 2, { steps: 8 }); await p.mouse.up(); await sleep(500)
    }
    await click('diyPower'); await sleep(700)
    await dragTo('diyU', 200 / 300)
    await dragTo('diyUd', 200 / 300)
    await click('diyPolUp')
    await dragTo('diyI', 0.9 / 2.5) // 开点磁场，检查表格是否出现
    await sleep(1600)
    const info = await p.evaluate(() => {
      const c = document.querySelector('canvas'); const d = c._dbg
      return { cw: c.clientWidth, ch: c.clientHeight, panelH: d.panelH ?? null, state: d.diy.result, areas: (d.areas || []).map((a) => [a.n, a.y, a.h]) }
    })
    console.log(`--- ${w}x${h}`, JSON.stringify(info))
    await p.screenshot({ path: `_narrow-${w}.png` })
    await p.close()
  }
  await b.close()
})()
