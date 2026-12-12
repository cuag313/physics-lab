/* 熔化实验手机端体检 v2：真横屏 844x390 / 竖持强制横屏 390x844 / 桌面 1366x768 */
const puppeteer = require('puppeteer-core')

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const URL = 'http://localhost:5173/physics-lab/?exp=meltingCurve'
const sleep = ms => new Promise(r => setTimeout(r, ms))

const VIEWS = [
  { name: 'ls', width: 844, height: 390, mobile: true },
  { name: 'pt', width: 390, height: 844, mobile: true },
  { name: 'desk', width: 1366, height: 768, mobile: false },
]

async function enterScene(pg) {
  const tab = await pg.$('.scene-tab')
  if (tab) return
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
  await sleep(2000)
}

;(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] })
  for (const v of VIEWS) {
    const pg = await browser.newPage()
    const errs = []
    pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()) })
    pg.on('pageerror', e => errs.push('pageerror: ' + e.message))
    await pg.setViewport({ width: v.width, height: v.height, deviceScaleFactor: v.mobile ? 2 : 1, isMobile: v.mobile, hasTouch: v.mobile })
    if (v.mobile) {
      const cdp = await pg.createCDPSession()
      await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'pointer', value: 'coarse' }] })
    }
    await pg.goto(URL, { waitUntil: 'networkidle2' })
    await sleep(1800)
    await enterScene(pg)
    await sleep(900)

    const info = () => pg.evaluate(() => {
      const c = document.querySelector('.mp-melt canvas')
      const lab = document.querySelector('.nb-lab')
      const stage = document.querySelector('.nb-stage')
      const pal = document.querySelector('.nb-palette')
      const r = el => { if (!el) return null; const b = el.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) } }
      return {
        canvas: r(c), lab: r(lab), stage: r(stage), palette: r(pal),
        chips: Array.from(document.querySelectorAll('.mp-chip')).map(e => e.innerText),
        cls: document.documentElement.className,
        docW: document.documentElement.scrollWidth,
        winW: window.innerWidth,
      }
    })

    await pg.screenshot({ path: `_melt2-${v.name}-tab1.png` })
    console.log(v.name, 'tab1', JSON.stringify(await info()))

    const tabs = await pg.$$('.scene-tab')
    if (tabs[1]) {
      const b = await tabs[1].boundingBox()
      await pg.touchscreen ? null : null
      await pg.mouse.click(b.x + b.width / 2, b.y + b.height / 2)
      await sleep(1500)
      await pg.screenshot({ path: `_melt2-${v.name}-tab2.png` })
      console.log(v.name, 'tab2', JSON.stringify(await info()), 'errs', errs.slice(0, 3))
    }
    await pg.close()
  }
  await browser.close()
})().catch(e => { console.error('FAIL', e); process.exit(1) })