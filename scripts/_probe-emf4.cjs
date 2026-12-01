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
    const handle = hits.find((a) => a.cursor === 'ew-resize' && a.h < 60)
    const sw = hits.find((a) => a.y > 550 && a.w > 100 && a.h > 50)
    return {
      left: r.left, top: r.top,
      body: { x: body.x, y: body.y, w: body.w, h: body.h },
      handle: { x: handle.x, y: handle.y, w: handle.w, h: handle.h },
      sw: sw ? { x: sw.x + sw.w / 2, y: sw.y + sw.h / 2 } : null,
    }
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
    await sleep(320)
  }

  // ① 先点一下变阻器体（不拖）→ 看 R 是否变成正常数值（原 NaN bug）
  await p.mouse.click(geo.left + geo.body.x + geo.body.w / 2, geo.top + geo.body.y + geo.body.h / 2)
  await sleep(500)
  await p.screenshot({ path: 'shot-emf-clickbody.png' })

  // ② 合闸 + 扫滑片记录 6 组
  await btn('合上闸刀')
  await sleep(500)
  console.log('合闸后', await tasks())
  const bx = geo.left + geo.body.x + 6
  const by = geo.top + geo.body.y + geo.body.h / 2
  const span = geo.body.w - 12
  for (let i = 0; i < 6; i++) {
    const tx = bx + (i / 5) * span
    await p.mouse.move(bx, by)
    await p.mouse.down()
    await p.mouse.move(tx, by, { steps: 8 })
    await p.mouse.up()
    await sleep(450)
    if (i === 0) console.log('滑片最左后', await tasks())
    await btn('📌 记录')
  }
  console.log('记录后', await tasks())
  await p.screenshot({ path: 'shot-emf-fit3.png' })

  // ③ 滑片回最左 + 断开闸刀 → 收尾任务
  const tx0 = geo.left + geo.body.x + 6
  await p.mouse.move(geo.left + geo.body.x + geo.body.w - 6, by)
  await p.mouse.down()
  await p.mouse.move(tx0, by, { steps: 8 })
  await p.mouse.up()
  await sleep(500)
  if (geo.sw) await p.mouse.click(geo.left + geo.sw.x, geo.top + geo.sw.y)
  await sleep(600)
  console.log('收尾后', await tasks())
  await p.screenshot({ path: 'shot-emf-off3.png' })

  // ④ 再点「记录」看看断开时的拦截提示
  await btn('📌 记录')
  await sleep(400)
  await b.close()
})()
