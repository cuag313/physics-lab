const puppeteer = require('puppeteer-core')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
;(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', headless: 'new' })
  const p = await b.newPage()
  p.on('pageerror', (e) => console.log('ERR', e.stack))
  await p.setViewport({ width: 1680, height: 1000 })
  await p.goto('http://localhost:5173/physics-lab/', { waitUntil: 'networkidle2' })
  await sleep(800)
  await p.evaluate(() => { const e = [...document.querySelectorAll('.category-tab')].find((x) => x.innerText.includes('电学')); if (e) e.click() })
  await sleep(500)
  await p.evaluate(() => {
    const d = [...document.querySelectorAll('div')].filter((x) => x.innerText.trim() === '练习使用多用电表')
    if (d.length) d[d.length - 1].click()
  })
  await sleep(2500)
  const info = await p.evaluate(() => {
    const cv = document.querySelector('canvas')
    const r = cv.getBoundingClientRect()
    return { left: r.left, top: r.top, ranges: cv._geo.ranges, knob: cv._geo.knob }
  })
  console.log('canvas', info.left, info.top, 'knob', JSON.stringify(info.knob))
  const read = () => p.evaluate(() => {
    const sel = [...document.querySelectorAll('select')].find((s) => s.value)
    return sel ? `${sel.value} | ${sel.options[sel.selectedIndex]?.text}` : 'NOSEL'
  })
  for (const r of info.ranges) {
    await p.mouse.click(info.left + r.x, info.top + r.y)
    await sleep(500)
    console.log(r.id.padEnd(8), (await read()).padEnd(26), `@${r.x.toFixed(0)},${r.y.toFixed(0)}`)
  }
  await b.close()
})()
