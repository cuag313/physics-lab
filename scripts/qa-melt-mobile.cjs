/* 熔化实验手机端体检：横屏 844x390 / 竖屏 390x844，Tab1 与 Tab2 各一张 */
const puppeteer = require('puppeteer-core')

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const URL = 'http://localhost:5173/physics-lab/?exp=meltingCurve'
const sleep = ms => new Promise(r => setTimeout(r, ms))

const VIEWS = [
  { name: 'ls', width: 844, height: 390 },
  { name: 'pt', width: 390, height: 844 },
]

;(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] })
  for (const v of VIEWS) {
    const pg = await browser.newPage()
    const errs = []
    pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()) })
    pg.on('pageerror', e => errs.push('pageerror: ' + e.message))
    await pg.setViewport({ width: v.width, height: v.height, deviceScaleFactor: 2, isMobile: v.name === 'pt', hasTouch: true })
    await pg.goto(URL, { waitUntil: 'networkidle2' })
    await sleep(2200)

    const hasScene = await pg.$('.scene-tab')
    if (!hasScene) {
      // 深链没生效时走目录
      for (const c of await pg.$$('.category-tab')) {
        const t = await pg.evaluate(el => el.innerText, c)
        if (t.includes('热学')) { await c.click(); break }
      }
      await sleep(400)
      await pg.evaluate(() => {
        const all = Array.from(document.querySelectorAll('div'))
          .filter(d => d.innerText && d.innerText.includes('探究固体熔化特点') && d.innerText.includes('点击进入实验'))
        all.sort((a, b) => a.innerText.length - b.innerText.length)[0]?.click()
      })
      await sleep(1800)
    }

    const info = () => pg.evaluate(() => {
      const c = document.querySelector('.mp-melt canvas')
      const rect = c ? c.getBoundingClientRect() : null
      const shell = document.querySelector('.scene-shell') || document.body
      return {
        canvas: rect ? { x: Math.round(rect.x), y: Math.round(rect.y), w: Math.round(rect.width), h: Math.round(rect.height) } : null,
        docW: document.documentElement.scrollWidth,
        winW: window.innerWidth,
        shellH: Math.round(shell.getBoundingClientRect().height),
        pills: Array.from(document.querySelectorAll('.scene-pill, .mobile-pill')).map(e => e.innerText),
      }
    })

    await pg.screenshot({ path: `_melt-${v.name}-tab1.png` })
    console.log(v.name, 'tab1', JSON.stringify(await info()), 'errs', errs.slice(0, 3))

    // 切到自己动手
    const tabs = await pg.$$('.scene-tab')
    if (tabs[1]) {
      const b = await tabs[1].boundingBox()
      await pg.mouse.click(b.x + b.width / 2, b.y + b.height / 2)
      await sleep(1400)
      await pg.screenshot({ path: `_melt-${v.name}-tab2.png` })
      console.log(v.name, 'tab2', JSON.stringify(await info()), 'errs', errs.slice(0, 3))
    }
    await pg.close()
  }
  await browser.close()
})().catch(e => { console.error('FAIL', e); process.exit(1) })