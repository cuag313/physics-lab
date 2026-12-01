const puppeteer = require('puppeteer-core')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

;(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', headless: 'new' })
  const p = await b.newPage()
  p.on('pageerror', (e) => console.log('PAGEERR', e.message))
  p.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text()) })
  await p.setViewport({ width: 1680, height: 1000 })
  await p.goto('http://localhost:5173/physics-lab/', { waitUntil: 'networkidle2' })
  await sleep(800)
  await p.evaluate(() => { const e = [...document.querySelectorAll('.category-tab')].find((x) => x.innerText.includes('电学')); if (e) e.click() })
  await sleep(450)
  await p.evaluate(() => {
    const d = [...document.querySelectorAll('div')].filter((x) => x.innerText.trim() === '探究安培力影响因素')
    if (d.length) d[d.length - 1].click()
  })
  await sleep(1600)
  await p.evaluate(() => {
    const b2 = [...document.querySelectorAll('button')].find((x) => x.innerText.includes('自己动手'))
    if (b2) b2.click()
  })
  await sleep(900)

  const box = () => p.evaluate(() => {
    const c = document.querySelector('canvas')
    const r = c.getBoundingClientRect()
    return { left: r.left, top: r.top, hits: (c._hits || []).map((a, i) => ({ i, x: a.x, y: a.y, w: a.w, h: a.h, cur: a.cursor })) }
  })
  const click = async (idx) => {
    const B = await box()
    const a = B.hits[idx]
    await p.mouse.click(B.left + a.x + a.w / 2, B.top + a.y + a.h / 2)
    await sleep(280)
  }
  const state = () => p.evaluate(() => {
    const s = document.querySelector('canvas')._st
    return {
      mode: s.mode, I: s.I, len: s.lenIdx, theta: s.theta, closed: s.closed, tare: s.tare,
      n: s.records.length,
      recs: s.records.map((r) => [r.mode, +r.I.toFixed(2), r.Lcm, r.theta, +r.m.toFixed(3)]),
      tasks: s.tasks,
    }
  })

  console.log('init', JSON.stringify(await state()))
  // 置零 + 合闸
  await click(5)
  await click(0)
  console.log('after tare+on', JSON.stringify(await state()))
  await p.screenshot({ path: 'shot-amp3-1.png' })

  // 记录 4 组不同电流（拖旋钮）
  const B0 = await box()
  const knob = B0.hits[1]
  for (const I of [0.45, 0.7, 0.95, 1.2]) {
    // 拖旋钮：向下拖减小、向上拖增大
    const cur = (await state()).I
    const dy = ((cur - I) / 0.012) * 1.0
    await p.mouse.move(B0.left + knob.x + knob.w / 2, B0.top + knob.y + knob.h / 2)
    await p.mouse.down()
    await p.mouse.move(B0.left + knob.x + knob.w / 2, B0.top + knob.y + knob.h / 2 + dy, { steps: 8 })
    await p.mouse.up()
    await sleep(240)
    await click(10)
  }
  console.log('after I', JSON.stringify(await state()))
  await p.screenshot({ path: 'shot-amp3-2.png' })

  // 切 F–l
  if ((await state()).closed) await click(0)
  await click(8)
  for (const lenIdx of [0, 1, 2]) {
    if ((await state()).closed) await click(0)
    await click(2 + lenIdx)
    await click(0)
    await click(10)
  }
  console.log('after L', JSON.stringify(await state()))

  // 切 F–sinα，拖角度盘
  if ((await state()).closed) await click(0)
  await click(9)
  const B1 = await box()
  const dial = B1.hits[6]
  for (const deg of [0, 30, 60, 90]) {
    // 改角度必须断电
    if ((await state()).closed) await click(0)
    const rad = (deg * Math.PI) / 180
    const cxD = B1.left + dial.x + dial.w / 2
    const cyD = B1.top + dial.y + dial.h / 2
    await p.mouse.move(cxD + 30, cyD + 10)
    await p.mouse.down()
    await p.mouse.move(cxD + Math.cos(rad) * 30, cyD - Math.sin(rad) * 30, { steps: 8 })
    await p.mouse.up()
    await sleep(260)
    const st = await state()
    if (st.theta !== deg) console.log('angle mismatch', deg, st.theta)
    if (!(await state()).closed) await click(0)
    await click(10)
  }
  console.log('after A', JSON.stringify(await state()))
  await p.screenshot({ path: 'shot-amp3-3.png' })

  // 断开
  await click(0)
  console.log('final', JSON.stringify(await state()))
  await p.screenshot({ path: 'shot-amp3-4.png' })
  await b.close()
})()
