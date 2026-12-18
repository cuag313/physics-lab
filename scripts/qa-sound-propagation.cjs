/* 声音的产生与传播：Tab1 四步演示 + Tab2 自己动手（振动发声 / 真空铃）验收截图
 * 桌面 1280×800、手机横屏 844×390
 * 用法：node scripts/qa-sound-propagation.cjs
 */
const puppeteer = require('puppeteer-core')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const sleep = ms => new Promise(r => setTimeout(r, ms))
const URL = 'http://localhost:5173/physics-lab/?exp=soundPropagation'

const clickBtn = async (pg, text) => {
  const ok = await pg.evaluate(t => {
    const want = t.replace(/\s/g, '')
    const el = [...document.querySelectorAll('button')].find(b => b.innerText.replace(/\s/g, '').includes(want) && !b.disabled)
    if (!el) return false
    el.click()
    return true
  }, text)
  await sleep(320)
  return ok
}

const findBtnBox = async (pg, text) => await pg.evaluate(t => {
  const want = t.replace(/\s/g, '')
  const el = [...document.querySelectorAll('button')].find(b => b.innerText.replace(/\s/g, '').includes(want) && !b.disabled)
  if (!el) return null
  const r = el.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
}, text)

const clickTab = async (pg, nth) => {
  const ok = await pg.evaluate(i => {
    const els = document.querySelectorAll('.scene-tab')
    if (!els[i]) return false
    els[i].click()
    return true
  }, nth)
  await sleep(900)
  return ok
}

const mapPt = async (pg, sel, x, y) => await pg.evaluate((sel, x, y) => {
  const c = document.querySelector(sel)
  if (!c) return null
  const r = c.getBoundingClientRect()
  const k = Math.min(r.width / 720, r.height / 480)
  return { x: r.left + r.width / 2 + x * k, y: r.top + r.height / 2 + y * k }
}, sel, x, y)

async function dragDesign(pg, sel, from, to, steps = 14) {
  const a = await mapPt(pg, sel, from[0], from[1])
  const b = await mapPt(pg, sel, to[0], to[1])
  if (!a || !b) throw new Error('mapPt failed ' + sel)
  await pg.mouse.move(a.x, a.y)
  await pg.mouse.down()
  for (let i = 1; i <= steps; i++) {
    await pg.mouse.move(a.x + (b.x - a.x) * i / steps, a.y + (b.y - a.y) * i / steps)
    await sleep(18)
  }
  await sleep(60)
  await pg.mouse.up()
  await sleep(320)
}

const clickDesign = async (pg, sel, x, y) => {
  const pt = await mapPt(pg, sel, x, y)
  if (!pt) throw new Error('mapPt failed ' + sel)
  await pg.mouse.click(pt.x, pt.y)
  await sleep(300)
}

const benchMsg = async pg => await pg.evaluate(() => {
  const el = document.querySelector('.nbsl-bench [data-role="status"]')
  return el ? el.innerText.replace(/\n/g, ' / ') : ''
})
const conclusion = async pg => await pg.evaluate(() => {
  const el = document.querySelector('.nbsl [data-role="conclusion"]')
  return el ? el.innerText.replace(/\n/g, ' ') : ''
})

async function run(w, h, tag, mobile) {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] })
  const pg = await browser.newPage()
  const errs = []
  pg.on('pageerror', e => errs.push('PAGEERR ' + e.message))
  pg.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()) })
  await pg.setViewport({ width: w, height: h, isMobile: mobile, hasTouch: true, deviceScaleFactor: 2 })
  const cdp = await pg.createCDPSession()
  await cdp.send('Emulation.setEmulatedMedia', {
    features: [{ name: 'pointer', value: 'coarse' }, { name: 'any-pointer', value: 'coarse' }],
  }).catch(() => {})
  await pg.goto(URL, { waitUntil: 'networkidle2' })
  await sleep(1600)
  await pg.screenshot({ path: `_snd-${tag}-t1-s0.png` })

  /* ---- Tab1 四步 ---- */
  console.log(tag, 's0 run', await clickBtn(pg, '敲击音叉，看乒乓球怎样'))
  await sleep(1100)
  await pg.screenshot({ path: `_snd-${tag}-t1-s0mid.png` })
  await sleep(3200)
  await pg.screenshot({ path: `_snd-${tag}-t1-s0done.png` })

  console.log(tag, 'step2', await clickBtn(pg, '空气声波'))
  console.log(tag, 's1 run', await clickBtn(pg, '让扬声器振动'))
  await sleep(2000)
  await pg.screenshot({ path: `_snd-${tag}-t1-s1mid.png` })
  await sleep(2400)
  await pg.screenshot({ path: `_snd-${tag}-t1-s1done.png` })

  console.log(tag, 'step3', await clickBtn(pg, '真空铃'))
  console.log(tag, 's2 run', await clickBtn(pg, '电铃通电并开始抽气'))
  await sleep(2300)
  await pg.screenshot({ path: `_snd-${tag}-t1-s2mid.png` })
  await sleep(3800)
  await pg.screenshot({ path: `_snd-${tag}-t1-s2done.png` })

  console.log(tag, 'step4', await clickBtn(pg, '声速对比'))
  console.log(tag, 's3 run', await clickBtn(pg, '让三种介质同时传声'))
  await sleep(2300)
  await pg.screenshot({ path: `_snd-${tag}-t1-s3mid.png` })
  await sleep(2600)
  await pg.screenshot({ path: `_snd-${tag}-t1-s3done.png` })

  /* ---- Tab2 自己动手 ---- */
  console.log(tag, 'tab2', await clickTab(pg, 1))
  await sleep(700)
  await pg.screenshot({ path: `_snd-${tag}-t2-0-empty.png` })

  const clickPart = async key => {
    const ok = await pg.evaluate(k => {
      const el = document.querySelector(`.nbsl-bench .nbsl-part[data-part="${k}"]`)
      if (!el) return false
      el.click()
      return true
    }, key)
    await sleep(240)
    return ok
  }
  const SEL = '.nbsl-canvas canvas'

  /* ===== 子实验 1：振动发声 ===== */
  console.log(tag, 'p1 out-of-order ball', await clickPart('ball'), '|', await benchMsg(pg))
  console.log(tag, 'p1 fork', await clickPart('fork'), '|', await benchMsg(pg))
  await pg.screenshot({ path: `_snd-${tag}-t2-1-fork.png` })
  console.log(tag, 'p1 ball', await clickPart('ball'), '|', await benchMsg(pg))
  console.log(tag, 'p1 hammer', await clickPart('hammer'), '|', await benchMsg(pg))
  console.log(tag, 'p1 tank', await clickPart('tank'), '|', await benchMsg(pg))
  await sleep(300)
  await pg.screenshot({ path: `_snd-${tag}-t2-2-built.png` })

  /* 点橡皮锤击打音叉（静止锤头 -212,134） */
  await clickDesign(pg, SEL, -212, 134)
  await sleep(260)
  console.log(tag, 'p1 strike', '|', await benchMsg(pg))
  await pg.screenshot({ path: `_snd-${tag}-t2-3-strike.png` })
  await sleep(1700)
  await pg.screenshot({ path: `_snd-${tag}-t2-3-strike2.png` })
  console.log(tag, 'p1 after strike', '|', await benchMsg(pg))

  /* 按住按钮不放：先截"按住中"（两指按在叉股上），再等振动停止进入入水阶段 */
  const holdPt = await findBtnBox(pg, '按住音叉叉股')
  if (holdPt) {
    await pg.mouse.move(holdPt.x, holdPt.y)
    await pg.mouse.down()
    await sleep(170)
    await pg.screenshot({ path: `_snd-${tag}-t2-4-press.png` })
    await sleep(650)
    await pg.mouse.up()
    await sleep(250)
  } else {
    console.log(tag, 'p1 hold button NOT FOUND')
  }
  console.log(tag, 'p1 after press', '|', await benchMsg(pg))
  await pg.screenshot({ path: `_snd-${tag}-t2-4-press-done.png` })

  /* 再敲响（点按钮）→ 拖进右边水槽 */
  console.log(tag, 'p1 re-strike btn', await clickBtn(pg, '再敲一下音叉'))
  await sleep(150)
  await dragDesign(pg, SEL, [-110, 40], [220, 100], 14)
  await sleep(320)
  console.log(tag, 'p1 water', '|', await benchMsg(pg), '|', await conclusion(pg))
  await pg.screenshot({ path: `_snd-${tag}-t2-5-water.png` })

  /* ===== 子实验 2：真空铃 ===== */
  await pg.evaluate(() => {
    const b = document.querySelector('.nbsl-mode[data-mode="vacuum"]')
    if (b) b.click()
  })
  await sleep(500)
  await pg.screenshot({ path: `_snd-${tag}-t2-6-vacuum-empty.png` })
  console.log(tag, 'v out-of-order jar', await clickPart('jar'), '|', await benchMsg(pg))
  console.log(tag, 'v bell', await clickPart('bell'), '|', await benchMsg(pg))
  console.log(tag, 'v jar', await clickPart('jar'), '|', await benchMsg(pg))
  console.log(tag, 'v pump', await clickPart('pump'), '|', await benchMsg(pg))
  await pg.screenshot({ path: `_snd-${tag}-t2-7-vacuum-half.png` })
  console.log(tag, 'v source', await clickPart('source'), '|', await benchMsg(pg))
  await sleep(300)
  await pg.screenshot({ path: `_snd-${tag}-t2-7-vacuum-built.png` })

  /* 点左边电池开关（-246,135）通电 */
  await clickDesign(pg, SEL, -246, 135)
  await sleep(700)
  console.log(tag, 'v power on', '|', await benchMsg(pg))
  await pg.screenshot({ path: `_snd-${tag}-t2-8-ring.png` })

  /* 抽气 */
  console.log(tag, 'v pump btn', await clickBtn(pg, '开始抽气'))
  await sleep(2600)
  await pg.screenshot({ path: `_snd-${tag}-t2-9-pumping.png` })
  console.log(tag, 'v pumping mid', '|', await benchMsg(pg))
  await sleep(4600)
  console.log(tag, 'v vacuum done', '|', await benchMsg(pg))
  await pg.screenshot({ path: `_snd-${tag}-t2-9-vacuum.png` })

  /* 推理 */
  console.log(tag, 'v reason btn', await clickBtn(pg, '推理'))
  await sleep(400)
  console.log(tag, 'v after reason', '|', await benchMsg(pg))
  await pg.screenshot({ path: `_snd-${tag}-t2-10-reason.png` })

  /* 放气 */
  console.log(tag, 'v valve btn', await clickBtn(pg, '打开阀门放气'))
  await sleep(2000)
  await pg.screenshot({ path: `_snd-${tag}-t2-11-inflating.png` })
  await sleep(2800)
  console.log(tag, 'v after inflate', '|', await benchMsg(pg), '|', await conclusion(pg))
  await pg.screenshot({ path: `_snd-${tag}-t2-11-done.png` })

  /* 重置 */
  console.log(tag, 'reset', await clickBtn(pg, '重新开始'))
  await sleep(400)
  console.log(tag, 'after reset:', await benchMsg(pg))

  const box = await pg.evaluate(() => {
    const q = s => {
      const e = document.querySelector(s)
      if (!e) return null
      const r = e.getBoundingClientRect()
      return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]
    }
    const side = document.querySelector('.nbsl-bench')
    return {
      canvas: q('.nbsl-canvas canvas'),
      bench: q('.nbsl-bench'),
      overflowX: side ? side.scrollWidth - side.clientWidth : null,
      bodyOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }
  })
  console.log(tag, 'BOX', JSON.stringify(box))
  if (errs.length) console.log(tag, 'ERRORS', errs.join(' ;; '))
  else console.log(tag, 'no console/page errors')
  await browser.close()
}

;(async () => {
  await run(1280, 800, 'desk', false)
  await run(844, 390, 'm-land', true)
})().catch(e => { console.error('FAIL', e); process.exit(1) })