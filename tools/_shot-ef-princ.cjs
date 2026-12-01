const puppeteer = require('puppeteer-core')

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'

;(async () => {
  const browser = await puppeteer.launch({
    executablePath: EDGE,
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--window-size=1680,1000'],
  })
  const page = await browser.newPage()
  await page.setViewport({ width: 1680, height: 1000, deviceScaleFactor: 1 })
  await page.goto('http://localhost:5173/', { waitUntil: 'networkidle2', timeout: 60000 })
  await new Promise((r) => setTimeout(r, 1200))

  // 进入场景
  const cats = await page.$$('.category-tab')
  for (const c of cats) {
    const t = await page.evaluate((el) => el.innerText, c)
    if (t.includes('电学')) { await c.click(); break }
  }
  await new Promise((r) => setTimeout(r, 700))
  const clicked = await page.evaluate(() => {
    const all = Array.from(document.querySelectorAll('*'))
    const el = all.find((e) => e.children.length === 0 && (e.textContent || '').trim() === '带电粒子在电场中的偏转')
    if (!el) return false
    el.click()
    return true
  })
  console.log('enter scene:', clicked)
  await new Promise((r) => setTimeout(r, 1300))

  // 切到第三个 tab
  const okTab = await page.evaluate(() => {
    const tabs = Array.from(document.querySelectorAll('.scene-tab'))
    const t = tabs.find((e) => (e.innerText || '').includes('原理'))
    if (!t) return tabs.map((e) => e.innerText)
    t.click()
    return true
  })
  console.log('tab3 click:', okTab)
  await new Promise((r) => setTimeout(r, 1500))

  const dbg = await page.evaluate(() => {
    const c = document.querySelector('canvas')
    return c && c._dbg ? c._dbg : null
  })
  console.log('dbg:', JSON.stringify(dbg && { tab: dbg.tab, princ: dbg.princ, areas: dbg.areas }))

  await page.screenshot({ path: 'shot-ef-princ0.png' })

  // 等一会儿，看轨迹累计
  await new Promise((r) => setTimeout(r, 2200))
  await page.screenshot({ path: 'shot-ef-princ1.png' })

  const center = async (name) => page.evaluate((nm) => {
    const c = document.querySelector('canvas')
    const a = (c._dbg.areas || []).find((x) => x.n === nm)
    if (!a) return null
    const r = c.getBoundingClientRect()
    const kx = r.width / c.width, ky = r.height / c.height
    return { x: r.x + (a.x + a.w / 2) * kx, y: r.y + (a.y + a.h / 2) * ky }
  }, name)
  const clickArea = async (name) => {
    const pt = await center(name)
    if (!pt) { console.log('[miss]', name); return false }
    await page.mouse.click(pt.x, pt.y)
    return true
  }

  // n = 3
  console.log('click n3:', await clickArea('princN:3'))
  await new Promise((r) => setTimeout(r, 2600))
  await page.screenshot({ path: 'shot-ef-princ2.png' })

  // X 正弦 → 利萨茹
  console.log('click Xsin:', await clickArea('princX:sin'))
  await new Promise((r) => setTimeout(r, 3000))
  await page.screenshot({ path: 'shot-ef-princ3.png' })

  // 回到 n=2 锯齿，看对比
  await clickArea('princN:2')
  await clickArea('princX:saw')
  await new Promise((r) => setTimeout(r, 3400))
  await page.screenshot({ path: 'shot-ef-princ4.png' })
  const dbg3 = await page.evaluate(() => document.querySelector('canvas')._dbg)
  console.log('after:', JSON.stringify(dbg3 && dbg3.princ))

  await browser.close()
})().catch((e) => { console.error(e); process.exit(1) })
