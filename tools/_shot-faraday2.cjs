const puppeteer = require('puppeteer-core')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const EXE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
;(async () => {
  const b = await puppeteer.launch({ executablePath: EXE, headless: 'new', args: ['--no-sandbox'] })
  const p = await b.newPage()
  await p.setViewport({ width: 1680, height: 1000, deviceScaleFactor: 1 })
  p.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text().slice(0, 300)) })
  p.on('pageerror', (e) => { console.log('[pageerror]', e.message); console.log(e.stack && e.stack.slice(0, 500)) })
  await p.goto('http://localhost:5173/physics-lab/', { waitUntil: 'networkidle2' })
  await sleep(900)
  // 强制清掉可能存在的旧模块缓存：整页硬刷两次
  await p.evaluate(() => { window.location.reload() })
  await sleep(1500)
  // 先确认有没有残留旧场景挂着 __faradayScene
  const pre = await p.evaluate(() => ({ has: !!window.__faradayScene, canvases: document.querySelectorAll('canvas').length }))
  console.log('PRE', JSON.stringify(pre))
  const errs = []
  p.on('pageerror', (e) => errs.push(e.message))
  await p.evaluate(() => { const e = [...document.querySelectorAll('.category-tab')].find((x) => (x.innerText || '').includes('电学')); if (e) e.click() })
  await sleep(1200)
  await p.evaluate(() => {
    const els = [...document.querySelectorAll('div, span')].filter((x) => (x.innerText || '').trim() === '法拉第电磁感应定律')
    if (els.length) els[els.length - 1].click()
  })
  await sleep(2000)
  console.log('PAGE_ERRORS', JSON.stringify(errs))

  const clickArea = async (n) => {
    const pt = await p.evaluate((name) => {
      const c = document.querySelector('canvas')
      const a = (c._panelAreas || c._dbg.areas).find((x) => x.n === name)
      const r = c.getBoundingClientRect()
      return { x: r.left + a.x + a.w / 2, y: r.top + a.y + a.h / 2 }
    }, n)
    console.log('PT', n, JSON.stringify(pt))
    if (pt) { await p.mouse.move(pt.x, pt.y); await p.mouse.down({ button: 'left' }); await p.mouse.up({ button: 'left' }) }
    await sleep(300)
  }

  // 直接点第二个 Tab 按钮（🔧 设备操作），坐标从 DOM 取
  await p.evaluate(() => {
    const t = document.querySelectorAll('.scene-tab')[1]
    if (t) t.scrollIntoView({ block: 'center' })
  })
  await sleep(300)
  const tabRect = await p.evaluate(() => {
    const t = document.querySelectorAll('.scene-tab')[1]
    const r = t.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, disabled: t.disabled, cls: t.className, visible: r.width > 0 }
  })
  console.log('TAB2_RECT', JSON.stringify(tabRect))
  await p.mouse.move(tabRect.x, tabRect.y)
  await p.mouse.down({ button: 'left' })
  await p.mouse.up({ button: 'left' })

  // 轮询最多 3 秒，看 canvas 内部 dbg.tab 是否切到 2
  let poll = null
  for (let i = 0; i < 30; i++) {
    poll = await p.evaluate(() => { const c = document.querySelector('canvas'); return { tab: c._dbg && c._dbg.tab, areas: (c._dbg && c._dbg.areas || []).map((a) => a.n) } })
    if (poll.tab === 2) break
    await sleep(100)
  }
  console.log('POLL', JSON.stringify(poll))
  const ws = await p.evaluate(() => window.__faradayScene && window.__faradayScene.getState())
  console.log('WINDOW_STATE', JSON.stringify(ws))
  await p.evaluate(() => {
    const sc = window.__faradayScene
    if (sc) sc.setTab(2)
  }).catch(() => {})
  await sleep(500)
  const dbgNow = await p.evaluate(() => window.__faradayScene && window.__faradayScene.getState())
  console.log('DBG2', JSON.stringify(dbgNow))
  await p.screenshot({ path: 'shot-faraday2-approach.png' })

  // 调试：直接读 canvas 内部 _dbg.diy，核对画面实际算出的 emf
  // 调试：直接读 canvas 内部 _dbg.diy，核对画面实际算出的 emf
  // 调试：直接读 canvas 内部 _dbg.diy，核对画面实际算出的 emf
  const dbgDump = async (tag) => {
    const d = await p.evaluate(() => {
      const cs = [...document.querySelectorAll('canvas')].map((c, i) => ({ i, dbgTab: c._dbg && c._dbg.tab, motion: c._dbg && c._dbg.motion, win: !!c._dbg, sceneState: c._sceneState, areas: (c._dbg && c._dbg.areas || []).map((a) => a.n) }))
      const w = window.__faradayScene && window.__faradayScene.getState()
      return { canvases: cs, win: w }
    })
    console.log(tag, JSON.stringify(d))
  }
  await dbgDump('BEFORE')

  // 直连状态通道设档位，绕过点击命中问题，先验证画面联动
  await p.evaluate(() => { const sc = window.__faradayScene; sc.setMotion('hold') })
  await sleep(200)
  await dbgDump('AFTER_HOLD')
  await p.screenshot({ path: 'shot-faraday2-hold.png' })
  await p.evaluate(() => { const sc = window.__faradayScene; sc.setMotion('leave') })
  await sleep(200)
  await dbgDump('AFTER_LEAVE')
  await p.screenshot({ path: 'shot-faraday2-leave.png' })

  const dbg2 = await p.evaluate(() => document.querySelector('canvas')._dbg)
  console.log('DBG', JSON.stringify(dbg2, null, 2))
  b.close()
})()
