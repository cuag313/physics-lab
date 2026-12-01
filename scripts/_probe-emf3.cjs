const puppeteer = require('puppeteer-core')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
;(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', headless: 'new' })
  const p = await b.newPage()
  p.on('pageerror', (e) => console.log('PAGEERR', e.message))
  await p.setViewport({ width: 1680, height: 1000 })
  await p.goto('http://localhost:5173/physics-lab/', { waitUntil: 'networkidle2' })
  await sleep(900)
  await p.evaluate(() => { const e = [...document.querySelectorAll('.category-tab')].find((x) => x.innerText.includes('电学')); if (e) e.click() })
  await sleep(400)
  await p.evaluate(() => {
    const d = [...document.querySelectorAll('div')].filter((x) => x.innerText.trim() === '测量电源电动势和内阻')
    if (d.length) d[d.length - 1].click()
  })
  await sleep(2000)
  await p.evaluate(() => { const t = [...document.querySelectorAll('.scene-tab')].find((x) => x.innerText.includes('自己动手')); if (t) t.click() })
  await sleep(900)

  const geo = await p.evaluate(() => {
    const cv = document.querySelector('canvas')
    const r = cv.getBoundingClientRect()
    const hits = cv._hits || []
    const body = hits.find((a) => a.cursor === 'ew-resize' && a.h > 60)
    const sw = [...hits].sort((a, b) => b.w * b.h - a.w * a.h)[0]
    return { left: r.left, top: r.top, body: { x: body.x, y: body.y, w: body.w, h: body.h }, sw: { x: sw.x + sw.w / 2, y: sw.y + sw.h / 2 } }
  })
  console.log('geo', JSON.stringify(geo))
  const tasks = () => p.evaluate(() => {
    const sp = [...document.querySelectorAll('span')].find((x) => x.innerText.startsWith('任务 '))
    return sp ? sp.innerText : '?'
  })
  const btn = async (txt) => {
    await p.evaluate((t) => {
      const bt = [...document.querySelectorAll('button')].find((x) => x.innerText.includes(t))
      if (bt) bt.click()
    }, txt)
    await sleep(350)
  }

  await btn('合上闸刀')
  await sleep(500)
  console.log('合闸后', await tasks())

  const bx = geo.left + geo.body.x + 6
  const by = geo.top + geo.body.y + geo.body.h / 2
  const span = geo.body.w - 12
  // 从最左（R=20）逐格拖到右（R=5），每格记录一组
  for (let i = 0; i < 6; i++) {
    const tx = bx + (i / 5) * span
    await p.mouse.move(bx, by)
    await p.mouse.down()
    await p.mouse.move(tx, by, { steps: 8 })
    await p.mouse.up()
    await sleep(500)
    await btn('📌 记录')
  }
  console.log('记录后', await tasks())
  await p.screenshot({ path: 'shot-emf-fit2.png' })

  // 读数：从 DOM 拿不到 canvas，改看截图；这里再断开
  await p.mouse.click(geo.left + geo.sw.x, geo.top + geo.sw.y)
  await sleep(600)
  console.log('点开关后', await tasks())
  await p.screenshot({ path: 'shot-emf-off2.png' })
  await b.close()
})()
