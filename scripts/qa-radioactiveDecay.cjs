/* 放射性衰变与半衰期模拟：Tab1 四步演示 + Tab2 自己动手（放射源衰变与盖革计数实验台）验收截图
 * 桌面 1280×800、手机横屏 844×390
 * 用法：node scripts/qa-radioactiveDecay.cjs [d|m|all]
 */
const puppeteer = require('puppeteer-core')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const sleep = ms => new Promise(r => setTimeout(r, ms))
const URL = 'http://localhost:5173/physics-lab/?exp=radioactiveDecay'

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
const driveLabel = async pg => await pg.evaluate(() => {
  const el = document.querySelector('.res-bench [data-act="drive"]')
  return el ? el.innerText.replace(/\s+/g, ' ').trim() : '-'
})
const sceneLive = async pg => await pg.evaluate(() => {
  const el = document.querySelector('.scene-side')
  if (!el) return ''
  return el.innerText.replace(/\s+/g, ' ').slice(0, 160)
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
  await sleep(300)
  return ok
}

/** 等计时完成（出现 conclusion），返回耗时 ms */
async function waitDone(pg, maxMs = 26000) {
  const t0 = Date.now()
  while (Date.now() - t0 < maxMs) {
    const c = await conclusion(pg)
    if (c) return Date.now() - t0
    await sleep(400)
  }
  return -1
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
  await sleep(1800)
  await pg.screenshot({ path: `_rd-${tag}-t1-s0-idle.png` })

  /* ---- Tab1 四步 ---- */
  console.log(tag, 's0 run', await clickBtn(pg, '▶ 演示：200 个核随机衰变'))
  await sleep(3200)
  await pg.screenshot({ path: `_rd-${tag}-t1-s0-a.png` })
  console.log(tag, 's0 mid side |', await sceneLive(pg))
  await sleep(5600)
  console.log(tag, 's0 done |', await sceneLive(pg))
  await pg.screenshot({ path: `_rd-${tag}-t1-s0-done.png` })

  console.log(tag, 'step1', await clickBtn(pg, '② 半衰期'))
  await sleep(500)
  await pg.screenshot({ path: `_rd-${tag}-t1-s1-idle.png` })
  console.log(tag, 's1 run', await clickBtn(pg, '▶ 演示：每过 T½ 剩一半'))
  await sleep(3200)
  await pg.screenshot({ path: `_rd-${tag}-t1-s1-a.png` })
  await sleep(5600)
  console.log(tag, 's1 done |', await sceneLive(pg))
  await pg.screenshot({ path: `_rd-${tag}-t1-s1-done.png` })

  console.log(tag, 'step2', await clickBtn(pg, '③ 统计'))
  await sleep(500)
  await pg.screenshot({ path: `_rd-${tag}-t1-s2-idle.png` })
  console.log(tag, 's2 run', await clickBtn(pg, '▶ 演示：N₀ = 100/200/400'))
  await sleep(2300)
  await pg.screenshot({ path: `_rd-${tag}-t1-s2-a.png` })
  await sleep(6200)
  console.log(tag, 's2 done |', await sceneLive(pg))
  await pg.screenshot({ path: `_rd-${tag}-t1-s2-done.png` })

  console.log(tag, 'step3', await clickBtn(pg, '④ 射线'))
  await sleep(500)
  await pg.screenshot({ path: `_rd-${tag}-t1-s3-idle.png` })
  console.log(tag, 's3 run', await clickBtn(pg, '▶ 演示：α、β、γ'))
  await sleep(1900)
  await pg.screenshot({ path: `_rd-${tag}-t1-s3-a.png` })
  await sleep(2200)
  await pg.screenshot({ path: `_rd-${tag}-t1-s3-b.png` })
  await sleep(4500)
  console.log(tag, 's3 done |', await sceneLive(pg))
  await pg.screenshot({ path: `_rd-${tag}-t1-s3-done.png` })

  /* ---- Tab2 自己动手 ---- */
  console.log(tag, 'tab2', await clickTab(pg, 1))
  await sleep(800)
  await pg.screenshot({ path: `_rd-${tag}-t2-0-empty.png` })

  const SEL = '.res-canvas canvas'
  console.log(tag, 'out-of-order holder |', await clickPart(pg, 'holder'), '|', await benchMsg(pg))
  await pg.screenshot({ path: `_rd-${tag}-t2-0b-order.png` })
  /* 点画布上亮着的虚线框（放射源 GHOST [-266,0,96,100] → 中心 (-266,0)）→ 装上放射源 */
  const ghostSrc = await mapPt(pg, SEL, -266, 0)
  await pg.mouse.click(ghostSrc.x, ghostSrc.y)
  await sleep(380)
  console.log(tag, 'ghost source click |', await benchMsg(pg), '| btn:', await pg.$eval('.res-bench [data-act="build"]', e => e.innerText))
  await pg.screenshot({ path: `_rd-${tag}-t2-1-source.png` })
  await clickSel(pg, '.res-bench [data-act="build"]')
  console.log(tag, 'build holder |', await benchMsg(pg))
  await pg.screenshot({ path: `_rd-${tag}-t2-1-holder.png` })
  await clickSel(pg, '.res-bench [data-act="build"]')
  console.log(tag, 'build gm |', await benchMsg(pg))
  await pg.screenshot({ path: `_rd-${tag}-t2-1-gm.png` })
  await clickSel(pg, '.res-bench [data-act="build"]')
  await sleep(400)
  console.log(tag, 'build host |', await benchMsg(pg))
  console.log(tag, 'drive label |', await driveLabel(pg))
  await pg.screenshot({ path: `_rd-${tag}-t2-1-built.png` })

  /* 默认：α 源 · 不放吸收片 · T½ = 10 s · N₀ = 200，自动计时到剩 1/4（约 20 s） */
  console.log(tag, 'drive |', await clickSel(pg, '.res-bench [data-act="drive"]'), '|', await benchMsg(pg))
  await sleep(2400)
  await pg.screenshot({ path: `_rd-${tag}-t2-2-run-mid.png` })
  console.log(tag, 'run mid |', await benchMsg(pg), '|', await records(pg))
  /* 中途暂停 → 截图 → 回到起点 */
  await clickSel(pg, '.res-bench [data-act="drive"]')
  console.log(tag, 'paused |', await benchMsg(pg), '| label:', await driveLabel(pg))
  await pg.screenshot({ path: `_rd-${tag}-t2-3-paused.png` })
  await clickSel(pg, '.res-bench [data-act="rewind"]')
  console.log(tag, 'rewound |', await benchMsg(pg), '|', await records(pg))
  await pg.screenshot({ path: `_rd-${tag}-t2-3-rewound.png` })

  /* 正式测完（T½ = 10 s） */
  await clickSel(pg, '.res-bench [data-act="drive"]')
  const dt0 = await waitDone(pg, 30000)
  console.log(tag, 'default done in', dt0, 'ms |', await benchMsg(pg))
  console.log(tag, '  records |', await records(pg))
  console.log(tag, '  conclusion |', await conclusion(pg))
  console.log(tag, '  label |', await driveLabel(pg))
  await pg.screenshot({ path: `_rd-${tag}-t2-2-done.png` })

  /* 缩短 T½ 到 5 s，快速做射线穿透对比 */
  console.log(tag, 'set T=5 |', await setRange(pg, 'halfLife', 5), '|', await benchMsg(pg))
  const trials = [
    ['alpha', 'paper', 'alpha+paper'],
    ['beta', 'paper', 'beta+paper'],
    ['beta', 'al', 'beta+al'],
    ['gamma', 'al', 'gamma+al'],
    ['gamma', 'lead', 'gamma+lead'],
  ]
  for (const [src, abs, note] of trials) {
    await clickSel(pg, `.res-bench [data-src="${src}"]`)
    await clickSel(pg, `.res-bench [data-abs="${abs}"]`)
    await clickSel(pg, '.res-bench [data-act="drive"]')
    if (note === 'alpha+paper') {
      await sleep(2400)
      await pg.screenshot({ path: `_rd-${tag}-t2-4-alpha-paper.png` })
    }
    if (note === 'gamma+lead') {
      await sleep(2400)
      await pg.screenshot({ path: `_rd-${tag}-t2-4-gamma-lead.png` })
    }
    const ms = await waitDone(pg, 20000)
    console.log(tag, `trial ${note} (${ms} ms) |`, await records(pg))
    console.log(tag, '   conclusion |', await conclusion(pg))
    if (note === 'beta+al') await pg.screenshot({ path: `_rd-${tag}-t2-4-beta-al-done.png` })
    if (note === 'gamma+lead') await pg.screenshot({ path: `_rd-${tag}-t2-4-gamma-lead-done.png` })
  }

  /* 换 N₀ 验证半衰期与 N₀ 无关（只验证重置与文案，不跑完） */
  await clickSel(pg, '.res-bench [data-n0="400"]')
  console.log(tag, 'set N0=400 |', await benchMsg(pg))
  await pg.screenshot({ path: `_rd-${tag}-t2-5-n400.png` })

  /* 重置 */
  console.log(tag, 'reset', await clickBtn(pg, '重新开始'))
  await sleep(500)
  console.log(tag, 'after reset:', await benchMsg(pg))
  await pg.screenshot({ path: `_rd-${tag}-t2-6-reset.png` })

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