/* 气体实验定律：桌面 1280×800 + 手机横屏 844×390 验收截图（Tab1 三步 + Tab2 三定律可切换） */
const puppeteer = require('puppeteer-core')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const sleep = ms => new Promise(r => setTimeout(r, ms))
const URL = 'http://localhost:5173/physics-lab/?exp=gasLaws'

const clickBtn = async (pg, text) => {
  const ok = await pg.evaluate(t => {
    const want = t.replace(/\s/g, '')
    /* 三定律子实验都常驻挂载、只显隐切换：只点当前可见的那个（offsetParent 不为 null） */
    const el = [...document.querySelectorAll('button')].find(
      b => b.offsetParent !== null && b.innerText.replace(/\s/g, '').includes(want) && !b.disabled,
    )
    if (!el) return false
    el.click()
    return true
  }, text)
  await sleep(300)
  return ok
}

const clickTab = async (pg, nth) => {
  const ok = await pg.evaluate(i => {
    const els = document.querySelectorAll('.scene-tab')
    if (!els[i]) return false
    els[i].click()
    return true
  }, nth)
  await sleep(1200)
  return ok
}

/* 水浴类实验：记 6 组 → 连线作图 */
async function runHeat(pg, tag, name) {
  console.log(tag, name, 'pick', await clickBtn(pg, name === 'charles' ? '② 查理' : '③ 盖-吕萨克'))
  await sleep(700)
  await pg.screenshot({ path: `_gas-${tag}-t2${name}-0.png` })
  for (let i = 0; i < 6; i++) {
    console.log(tag, name, 'rec', i, await clickBtn(pg, '记录第'))
    await sleep(250)
    if (i < 5) {
      console.log(tag, name, 'heat', i, await clickBtn(pg, '加热一档（'))
      await sleep(480)
      if (i === 1) await pg.screenshot({ path: `_gas-${tag}-t2${name}-heat.png` })
      await sleep(800)
      if (i === 2) await pg.screenshot({ path: `_gas-${tag}-t2${name}-warm.png` })
    }
  }
  await pg.screenshot({ path: `_gas-${tag}-t2${name}-rows.png` })
  console.log(tag, name, 'link', await clickBtn(pg, '连线作图'))
  await sleep(1700)
  await pg.screenshot({ path: `_gas-${tag}-t2${name}-graphed.png` })
  const read = await pg.evaluate(() => {
    const side = [...document.querySelectorAll('.nbgl aside')].find(e => e.offsetParent !== null)
    return side ? side.innerText.replace(/\s+/g, ' ').slice(0, 260) : ''
  })
  console.log(tag, name, 'side', read)
}

async function run(w, h, tag, mobile) {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] })
  const pg = await browser.newPage()
  const errs = []
  pg.on('pageerror', e => errs.push(String(e)))
  pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()) })
  await pg.setViewport({ width: w, height: h, isMobile: mobile, hasTouch: true, deviceScaleFactor: 2 })
  const cdp = await pg.createCDPSession()
  await cdp.send('Emulation.setEmulatedMedia', {
    features: [{ name: 'pointer', value: 'coarse' }, { name: 'any-pointer', value: 'coarse' }],
  }).catch(() => {})
  await pg.goto(URL, { waitUntil: 'networkidle2' })
  await sleep(1600)
  await pg.screenshot({ path: `_gas-${tag}-t1-s0.png` })

  console.log(tag, 's1 run', await clickBtn(pg, '推活塞压缩'))
  await sleep(6700)
  await pg.screenshot({ path: `_gas-${tag}-t1-s1.png` })

  console.log(tag, 'step2', await clickBtn(pg, '② 查理'))
  await sleep(400)
  console.log(tag, 's2 run', await clickBtn(pg, '水浴加热'))
  await sleep(7600)
  await pg.screenshot({ path: `_gas-${tag}-t1-s2.png` })

  console.log(tag, 'step3', await clickBtn(pg, '③ 盖-吕萨克'))
  await sleep(400)
  console.log(tag, 's3 run', await clickBtn(pg, '水浴加热'))
  await sleep(7600)
  await pg.screenshot({ path: `_gas-${tag}-t1-s3.png` })

  /* ---------- Tab2：玻意耳（默认） ---------- */
  console.log(tag, 'tab2', await clickTab(pg, 1))
  await sleep(900)
  await pg.screenshot({ path: `_gas-${tag}-t2-0.png` })
  for (let i = 0; i < 6; i++) {
    console.log(tag, 'boyle rec', i, await clickBtn(pg, '记录第'))
    await sleep(250)
    if (i < 5) {
      console.log(tag, 'boyle move', i, await clickBtn(pg, '压缩一档（'))
      await sleep(900)
    }
  }
  await pg.screenshot({ path: `_gas-${tag}-t2-1.png` })
  console.log(tag, 'link', await clickBtn(pg, '连线作图'))
  await sleep(1700)
  await pg.screenshot({ path: `_gas-${tag}-t2-2.png` })
  console.log(tag, 'pinv', await clickBtn(pg, 'p–1/V 图'))
  await sleep(500)
  await pg.screenshot({ path: `_gas-${tag}-t2-3.png` })

  /* ---------- Tab2：查理 / 盖-吕萨克 ---------- */
  await runHeat(pg, tag, 'charles')
  await runHeat(pg, tag, 'gay')

  const box = await pg.evaluate(() => {
    const vis = s => [...document.querySelectorAll(s)].find(e => e.offsetParent !== null) || null
    const q = s => {
      const e = vis(s)
      if (!e) return null
      const r = e.getBoundingClientRect()
      return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]
    }
    const side = vis('.nbgl aside')
    return {
      canvas: q('.nbgl-canvas canvas') || q('.mp-demo canvas'),
      side: q('.nbgl aside') || q('.scene-side'),
      sideText: side ? side.innerText.slice(0, 120) : '',
    }
  })
  console.log(tag, JSON.stringify(box))
  console.log(tag, 'errors', JSON.stringify(errs.slice(0, 6)))
  await browser.close()
}

;(async () => {
  await run(1280, 800, 'desk', false)
  await run(844, 390, 'm-land', true)
})().catch(e => { console.error('FAIL', e); process.exit(1) })