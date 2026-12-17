/* 光的反射定律：Tab1 四步演示 + Tab2 自己动手（拖激光笔 / 拖折纸板 / 光路可逆）验收截图
 * 桌面 1280×800、手机横屏 844×390
 * 用法：node scripts/qa-reflection.cjs
 */
const puppeteer = require('puppeteer-core')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const sleep = ms => new Promise(r => setTimeout(r, ms))
const URL = 'http://localhost:5173/physics-lab/?exp=reflectionLaw'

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

const btnTexts = async pg => await pg.evaluate(() => [...document.querySelectorAll('button')].map(b => `${b.disabled ? '×' : '✓'}${b.innerText.replace(/\s/g, '')}`).join(' | '))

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
  const dw = 720, dh = 480
  const k = Math.min(r.width / dw, r.height / dh)
  return { x: r.left + r.width / 2 + x * k, y: r.top + r.height / 2 + y * k }
}, sel, x, y)

async function dragDesign(pg, sel, from, to, steps = 12) {
  const a = await mapPt(pg, sel, from[0], from[1])
  const b = await mapPt(pg, sel, to[0], to[1])
  if (!a || !b) throw new Error('mapPt failed ' + sel)
  await pg.mouse.move(a.x, a.y)
  await pg.mouse.down()
  for (let i = 1; i <= steps; i++) {
    await pg.mouse.move(a.x + (b.x - a.x) * i / steps, a.y + (b.y - a.y) * i / steps)
    await sleep(16)
  }
  await pg.mouse.up()
  await sleep(320)
}

const clickDesign = async (pg, sel, x, y) => {
  const pt = await mapPt(pg, sel, x, y)
  if (!pt) throw new Error('mapPt failed ' + sel)
  await pg.mouse.click(pt.x, pt.y)
  await sleep(300)
}

const readouts = async pg => await pg.evaluate(() => {
  const out = []
  document.querySelectorAll('.nbrl aside div').forEach(d => {
    const t = d.innerText || ''
    if (/入射角 i|反射角 r|纸板 F 折角/.test(t) && t.length < 40 && d.children.length === 2) out.push(t.replace(/\n/g, ':'))
  })
  return out.slice(0, 6).join('  ')
})

async function run(w, h, tag, mobile) {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] })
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
  await pg.screenshot({ path: `_refl-${tag}-t1-s0.png` })

  /* ---- Tab1 四步 ---- */
  console.log(tag, 's0 run', await clickBtn(pg, '让光斜射到'))
  await sleep(2300)
  await pg.screenshot({ path: `_refl-${tag}-t1-s0done.png` })

  console.log(tag, 'step2', await clickBtn(pg, '② 改角度'))
  console.log(tag, 's1 run', await clickBtn(pg, '改变入射角，测三组'))
  await sleep(2300)
  await pg.screenshot({ path: `_refl-${tag}-t1-s1mid.png` })
  await sleep(2600)
  await pg.screenshot({ path: `_refl-${tag}-t1-s1done.png` })

  console.log(tag, 'step3', await clickBtn(pg, '③ 折纸板'))
  console.log(tag, 's2 run', await clickBtn(pg, '把纸板 F 绕 ON 向后折转'))
  await sleep(1200)
  await pg.screenshot({ path: `_refl-${tag}-t1-s2mid.png` })
  await sleep(1700)
  await pg.screenshot({ path: `_refl-${tag}-t1-s2done.png` })

  console.log(tag, 'step4', await clickBtn(pg, '④ 光路可逆'))
  console.log(tag, 's3 run', await clickBtn(pg, '让光沿原反射方向射入'))
  await sleep(3200)
  await pg.screenshot({ path: `_refl-${tag}-t1-s3done.png` })

  /* ---- Tab2 自己动手：左实验场景 + 右器材台 ---- */
  console.log(tag, 'tab2', await clickTab(pg, 1))
  await sleep(700)
  await pg.screenshot({ path: `_refl-${tag}-t2-0-empty.png` })
  console.log(tag, 't2 btns0', await btnTexts(pg))

  const clickPart = async key => {
    const ok = await pg.evaluate(k => {
      const el = document.querySelector(`.nbrl-bench .nbrl-part[data-part="${k}"]`)
      if (!el) return false
      el.click()
      return true
    }, key)
    await sleep(260)
    return ok
  }
  const benchMsg = async () => await pg.evaluate(() => {
    const el = document.querySelector('.nbrl-bench [data-role="status"]')
    return el ? el.innerText.replace(/\n/g, ' / ') : ''
  })

  /* 乱序点纸板 F：应被拦下（先装平面镜） */
  console.log(tag, 'out-of-order F', await clickPart('boardF'), '|', await benchMsg())
  console.log(tag, 'part mirror', await clickPart('mirror'), '|', await benchMsg())
  await pg.screenshot({ path: `_refl-${tag}-t2-1-mirror.png` })
  console.log(tag, 'part boardE', await clickPart('boardE'), '|', await benchMsg())
  /* 乱序点激光笔：应被拦下（先装纸板 F） */
  console.log(tag, 'out-of-order laser', await clickPart('laser'), '|', await benchMsg())
  await pg.screenshot({ path: `_refl-${tag}-t2-2-boardE.png` })
  console.log(tag, 'part boardF', await clickPart('boardF'), '|', await benchMsg())
  await pg.screenshot({ path: `_refl-${tag}-t2-3-boardF.png` })
  console.log(tag, 'part laser', await clickPart('laser'), '|', await benchMsg())
  await sleep(300)
  await pg.screenshot({ path: `_refl-${tag}-t2-4-built-off.png` })
  /* 激光笔红色开关按键（30° 初始位置，设计坐标约 (-149, -146)）：按一下开，再按一下关，再按一下开 */
  console.log(tag, 'off rec blocked', await clickBtn(pg, '记录'), '|', await benchMsg())
  await clickDesign(pg, '.nbrl-canvas canvas', -149, -146)
  console.log(tag, 'switch on', '|', await benchMsg())
  await pg.screenshot({ path: `_refl-${tag}-t2-4-built-on.png` })
  await clickDesign(pg, '.nbrl-canvas canvas', -149, -146)
  console.log(tag, 'switch off', '|', await benchMsg(), '| rec blocked', await clickBtn(pg, '记录'))
  await pg.screenshot({ path: `_refl-${tag}-t2-4-laser-off.png` })
  await clickDesign(pg, '.nbrl-canvas canvas', -149, -146)
  console.log(tag, 'switch on again', '|', await benchMsg())

  /* 抓笔身中段（按键右侧，设计坐标约 (-150,-127.8)）拖到 45°：只转笔、不误触开关；再拖回 30° */
  await dragDesign(pg, '.nbrl-canvas canvas', [-150, -127.8], [-144.25, -12.25], 10)
  console.log(tag, 'drag mid-body → 45:', await readouts(pg), '|', (await benchMsg()).slice(0, 40))
  await dragDesign(pg, '.nbrl-canvas canvas', [-144.25, -12.25], [-102, -44.7], 10)
  console.log(tag, 'drag back → 30:', await readouts(pg))

  console.log(tag, 'rec1', await clickBtn(pg, '记录'))
  console.log(tag, 'after rec1:', await benchMsg(), '|', await readouts(pg))
  await pg.screenshot({ path: `_refl-${tag}-t2-5-rec30.png` })

  /* 拖激光笔：从 A(30°) 拖到 45°（设计坐标 A30 = (-102, -44.7)，A45 = (-144.25, -12.25)） */
  await dragDesign(pg, '.nbrl-canvas canvas', [-102, -44.7], [-144.25, -12.25], 10)
  console.log(tag, 'after drag 45:', await readouts(pg))
  console.log(tag, 'rec2', await clickBtn(pg, '记录'))
  /* 再拖到 60°（A60 = (-176.67, 30)） */
  await dragDesign(pg, '.nbrl-canvas canvas', [-144.25, -12.25], [-176.67, 30], 10)
  console.log(tag, 'after drag 60:', await readouts(pg))
  await pg.screenshot({ path: `_refl-${tag}-t2-6-angle60.png` })
  console.log(tag, 'rec3', await clickBtn(pg, '记录'))
  await sleep(300)
  console.log(tag, 'after rec3:', await benchMsg())
  await pg.screenshot({ path: `_refl-${tag}-t2-7-fold0.png` })

  /* 拖纸板 F：从 F 板中部按住向左拖 → 绕 ON 折转 > 40° */
  await dragDesign(pg, '.nbrl-canvas canvas', [130, 10], [20, 10], 12)
  console.log(tag, 'after drag fold:', await benchMsg(), '|', await readouts(pg))
  await pg.screenshot({ path: `_refl-${tag}-t2-8-folded.png` })
  /* 向右拖回原平面 → 反射光线重新出现 → 进入光路可逆 */
  await dragDesign(pg, '.nbrl-canvas canvas', [50, 10], [180, 10], 12)
  console.log(tag, 'after unfold:', await benchMsg(), '|', await readouts(pg))
  await pg.screenshot({ path: `_refl-${tag}-t2-9-unfolded.png` })
  /* 把激光笔从左侧 A(60°) 拖到法线右侧（B 侧 45°）：设计坐标 (144.25, -12.25) */
  await dragDesign(pg, '.nbrl-canvas canvas', [-176.67, 30], [144.25, -12.25], 16)
  await sleep(300)
  console.log(tag, 'after reverse:', await benchMsg(), '|', await readouts(pg))
  await pg.screenshot({ path: `_refl-${tag}-t2-10-reverse.png` })
  /* 重置 → 回到空桌面 */
  console.log(tag, 'reset', await clickBtn(pg, '重新开始'))
  await sleep(300)
  console.log(tag, 'after reset:', await benchMsg())
  await pg.screenshot({ path: `_refl-${tag}-t2-11-reset.png` })

  const box = await pg.evaluate(() => {
    const q = s => {
      const e = document.querySelector(s)
      if (!e) return null
      const r = e.getBoundingClientRect()
      return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]
    }
    const side = document.querySelector('.nbrl aside')
    return {
      canvas: q('.nbrl-canvas canvas') || q('.mp-demo canvas'),
      side: q('.nbrl aside') || q('.scene-side'),
      rail: q('.sh-step-rail'),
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