/* 光电效应与普朗克常量测定：Tab1 四步演示 + Tab2 自己动手（光电管实验台）验收截图
 * 桌面 1280×800、手机横屏 844×390
 * 用法：node scripts/qa-photoelectric.cjs [d|m|all]
 */
const puppeteer = require('puppeteer-core')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const sleep = ms => new Promise(r => setTimeout(r, ms))
const URL = 'http://localhost:5173/physics-lab/?exp=photoelectric'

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

const clickSel = async (pg, sel) => {
  const ok = await pg.evaluate(s => {
    const el = document.querySelector(s)
    if (!el || el.disabled) return false
    el.click()
    return true
  }, sel)
  await sleep(240)
  return ok
}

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

const benchMsg = async pg => await pg.evaluate(() => {
  const el = document.querySelector('.res-bench [data-role="status"]')
  return el ? el.innerText.replace(/\n/g, ' / ') : ''
})
const conclusion = async pg => await pg.evaluate(() => {
  const el = document.querySelector('.res-bench [data-role="conclusion"]')
  return el ? el.innerText.replace(/\n/g, ' ') : ''
})
const records = async pg => await pg.evaluate(() => {
  const el = document.querySelector('.res-bench [data-role="records"]')
  return el ? el.innerText.replace(/\n/g, ' / ') : ''
})

const clickPart = async (pg, key) => {
  const ok = await pg.evaluate(k => {
    const el = document.querySelector(`.res-bench .res-part[data-part="${k}"]`)
    if (!el) return false
    el.click()
    return true
  }, key)
  await sleep(240)
  return ok
}

const clickMat = async (pg, key) => {
  const ok = await pg.evaluate(k => {
    const el = document.querySelector(`.res-bench .res-mat[data-mat="${k}"]`)
    if (!el) return false
    el.click()
    return true
  }, key)
  await sleep(300)
  return ok
}

const setRange = async (pg, role, val) => {
  const ok = await pg.evaluate((role, v) => {
    const input = document.querySelector(`.res-bench [data-role="${role}"]`)
    if (!input) return false
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
    setter.call(input, String(v))
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
    return true
  }, role, val)
  await sleep(280)
  return ok
}

async function run(w, h, tag, mobile) {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] })
  const pg = await browser.newPage()
  const errs = []
  pg.on('pageerror', e => errs.push('PAGEERR ' + e.message))
  pg.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()) })
  await pg.setViewport({ width: w, height: h, isMobile: mobile, hasTouch: true, deviceScaleFactor: 2 })
  if (mobile) {
    /* headless 不会真正把 pointer 变成 coarse，这里补上，让 useCompactUI 走手机紧凑布局（与真机一致） */
    await pg.evaluateOnNewDocument(() => {
      const mm = window.matchMedia.bind(window)
      window.matchMedia = q => {
        if (String(q).includes('pointer: coarse')) {
          const m = mm(q)
          return {
            get matches() { return true },
            media: m.media,
            addEventListener() {}, removeEventListener() {},
            addListener() {}, removeListener() {},
          }
        }
        return mm(q)
      }
    })
  }
  await pg.goto(URL, { waitUntil: 'networkidle2' })
  await sleep(1600)
  await pg.screenshot({ path: `_pe-${tag}-t1-s0-idle.png` })

  /* ---- Tab1 四步 ---- */
  console.log(tag, 's0 run', await clickBtn(pg, '▶ 演示：紫外光照射锌板'))
  await sleep(1300)
  await pg.screenshot({ path: `_pe-${tag}-t1-s0-a.png` })
  await sleep(2100)
  await pg.screenshot({ path: `_pe-${tag}-t1-s0-b.png` })
  await sleep(3300)
  await pg.screenshot({ path: `_pe-${tag}-t1-s0-done.png` })

  console.log(tag, 'step1', await clickBtn(pg, '② 截止'))
  await sleep(400)
  await pg.screenshot({ path: `_pe-${tag}-t1-s1-idle.png` })
  console.log(tag, 's1 run', await clickBtn(pg, '▶ 演示：紫光 400 nm 不行'))
  await sleep(1500)
  await pg.screenshot({ path: `_pe-${tag}-t1-s1-a.png` })
  await sleep(2300)
  await pg.screenshot({ path: `_pe-${tag}-t1-s1-b.png` })
  await sleep(2800)
  await pg.screenshot({ path: `_pe-${tag}-t1-s1-done.png` })

  console.log(tag, 'step2', await clickBtn(pg, '③ 遏止'))
  await sleep(400)
  await pg.screenshot({ path: `_pe-${tag}-t1-s2-idle.png` })
  console.log(tag, 's2 run', await clickBtn(pg, '▶ 演示：反向电压增大'))
  await sleep(1700)
  await pg.screenshot({ path: `_pe-${tag}-t1-s2-a.png` })
  await sleep(1500)
  await pg.screenshot({ path: `_pe-${tag}-t1-s2-b.png` })
  await sleep(1800)
  await pg.screenshot({ path: `_pe-${tag}-t1-s2-c.png` })
  await sleep(2100)
  await pg.screenshot({ path: `_pe-${tag}-t1-s2-done.png` })

  console.log(tag, 'step3', await clickBtn(pg, '④ 求 h'))
  await sleep(400)
  await pg.screenshot({ path: `_pe-${tag}-t1-s3-idle.png` })
  console.log(tag, 's3 run', await clickBtn(pg, '▶ 演示：测 5 组'))
  await sleep(1900)
  await pg.screenshot({ path: `_pe-${tag}-t1-s3-a.png` })
  await sleep(2100)
  await pg.screenshot({ path: `_pe-${tag}-t1-s3-b.png` })
  await sleep(1500)
  await pg.screenshot({ path: `_pe-${tag}-t1-s3-c.png` })
  await sleep(2000)
  await pg.screenshot({ path: `_pe-${tag}-t1-s3-done.png` })

  /* ---- Tab2 自己动手 ---- */
  console.log(tag, 'tab2', await clickTab(pg, 1))
  await sleep(700)
  await pg.screenshot({ path: `_pe-${tag}-t2-0-empty.png` })

  const SEL = '.res-canvas canvas'
  console.log(tag, 'p out-of-order ammeter', await clickPart(pg, 'ammeter'), '|', await benchMsg(pg))
  /* 点画布上亮着的虚线框（光电管 GHOST [-118,16,86,86] → 中心 (-75,59)）→ 装上光电管 */
  const ghostTube = await mapPt(pg, SEL, -75, 59)
  await pg.mouse.click(ghostTube.x, ghostTube.y)
  await sleep(340)
  console.log(tag, 'ghost tube click |', await benchMsg(pg), '| btn:', await pg.$eval('.res-bench [data-act="build"]', e => e.innerText))
  await pg.screenshot({ path: `_pe-${tag}-t2-1-tube.png` })
  await clickSel(pg, '.res-bench [data-act="build"]')
  console.log(tag, 'build lamp |', await benchMsg(pg))
  await pg.screenshot({ path: `_pe-${tag}-t2-1-lamp.png` })
  await clickSel(pg, '.res-bench [data-act="build"]')
  console.log(tag, 'build ammeter |', await benchMsg(pg))
  await pg.screenshot({ path: `_pe-${tag}-t2-1-ammeter.png` })
  await clickSel(pg, '.res-bench [data-act="build"]')
  await sleep(260)
  console.log(tag, 'build source |', await benchMsg(pg))
  await pg.screenshot({ path: `_pe-${tag}-t2-1-built.png` })

  /* 默认：锌、λ=300 nm、光强 60%、U=+0.6 V → I=1.43 μA；自动扫描 6 s → Uc=0.79 V */
  console.log(tag, 'default |', await benchMsg(pg))
  await clickSel(pg, '.res-bench [data-act="drive"]')
  await sleep(1500)
  console.log(tag, 'drive mid |', await benchMsg(pg))
  await pg.screenshot({ path: `_pe-${tag}-t2-2-scan-mid.png` })
  await sleep(2300)
  await pg.screenshot({ path: `_pe-${tag}-t2-2-scan-b.png` })
  await sleep(2700)
  console.log(tag, 'drive done |', await benchMsg(pg))
  console.log(tag, 'conclusion |', await conclusion(pg))
  console.log(tag, 'records |', await records(pg))
  await pg.screenshot({ path: `_pe-${tag}-t2-3-done.png` })

  /* 暂停 / 回到起点 */
  await clickSel(pg, '.res-bench [data-act="drive"]') // 再扫描一次
  await sleep(1300)
  await clickSel(pg, '.res-bench [data-act="drive"]') // 暂停
  console.log(tag, 'paused |', await benchMsg(pg))
  await pg.screenshot({ path: `_pe-${tag}-t2-4-paused.png` })
  await clickSel(pg, '.res-bench [data-act="rewind"]')
  console.log(tag, 'rewind |', await benchMsg(pg))
  await pg.screenshot({ path: `_pe-${tag}-t2-4-rewound.png` })

  /* 多测几组：285、270、255 nm 各扫描一次 → 拟合 h */
  for (const lam of [285, 270, 255]) {
    await setRange(pg, 'lam', lam)
    console.log(tag, `lam ${lam} |`, await benchMsg(pg))
    await clickSel(pg, '.res-bench [data-act="drive"]')
    await sleep(6600)
    console.log(tag, `lam ${lam} done |`, await benchMsg(pg))
    console.log(tag, 'records |', await records(pg))
    if (lam === 270) await pg.screenshot({ path: `_pe-${tag}-t2-5-fit.png` })
  }
  await pg.screenshot({ path: `_pe-${tag}-t2-5-fit-done.png` })
  console.log(tag, 'conclusion fit |', await conclusion(pg))

  /* 不逸出：λ=400 nm（锌 ν < ν₀）→ 点扫描直接结论“无光电子逸出” */
  await setRange(pg, 'lam', 400)
  console.log(tag, 'lam 400 |', await benchMsg(pg))
  await clickSel(pg, '.res-bench [data-act="drive"]')
  await sleep(500)
  console.log(tag, 'lam 400 drive |', await benchMsg(pg))
  console.log(tag, 'conclusion noemit |', await conclusion(pg))
  await pg.screenshot({ path: `_pe-${tag}-t2-6-noemit.png` })

  /* 改光强：30% → 看 Uc 不变 */
  await setRange(pg, 'lam', 300)
  await setRange(pg, 'inten', 30)
  await setRange(pg, 'u', -0.79)
  console.log(tag, 'lam300 inten30 u-0.79 |', await benchMsg(pg))
  await pg.screenshot({ path: `_pe-${tag}-t2-7-weak.png` })

  /* 换材料：钠 → λ 自动夹紧/切换；铯 → clamp 到 460 */
  console.log(tag, 'mat sodium', await clickMat(pg, 'sodium'), '|', await benchMsg(pg))
  await pg.screenshot({ path: `_pe-${tag}-t2-8-sodium.png` })
  console.log(tag, 'mat cesium', await clickMat(pg, 'cesium'), '|', await benchMsg(pg))
  await pg.screenshot({ path: `_pe-${tag}-t2-8-cesium.png` })

  /* 重置 */
  console.log(tag, 'reset', await clickBtn(pg, '重新开始'))
  await sleep(400)
  console.log(tag, 'after reset:', await benchMsg(pg))
  await pg.screenshot({ path: `_pe-${tag}-t2-9-reset.png` })

  const box = await pg.evaluate(() => {
    const q = s => {
      const e = document.querySelector(s)
      if (!e) return null
      const r = e.getBoundingClientRect()
      return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]
    }
    const side = document.querySelector('.res-bench')
    return {
      canvas: q('.res-canvas canvas'),
      bench: q('.res-bench'),
      overflowX: side ? side.scrollWidth - side.clientWidth : null,
      benchOverflowY: side ? side.scrollHeight - side.clientHeight : null,
      bodyOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }
  })
  console.log(tag, 'BOX', JSON.stringify(box))
  if (errs.length) console.log(tag, 'ERRORS', errs.join(' ;; '))
  else console.log(tag, 'no console/page errors')
  await browser.close()
}

;(async () => {
  const only = process.argv[2] || 'all'
  if (only !== 'm') await run(1280, 800, 'desk', false)
  if (only !== 'd') await run(844, 390, 'm-land', true)
})().catch(e => { console.error('FAIL', e); process.exit(1) })