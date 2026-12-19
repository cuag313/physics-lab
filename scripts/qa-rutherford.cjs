/* 卢瑟福α粒子散射实验：Tab1 四步演示 + Tab2 自己动手（α 散射实验台）验收截图
 * 桌面 1280×800、手机横屏 844×390
 * 用法：node scripts/qa-rutherford.cjs [d|m|all]
 */
const puppeteer = require('puppeteer-core')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const sleep = ms => new Promise(r => setTimeout(r, ms))
const URL = 'http://localhost:5173/physics-lab/?exp=rutherford'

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
  await pg.screenshot({ path: `_ru-${tag}-t1-s0-idle.png` })

  /* ---- Tab1 四步 ---- */
  console.log(tag, 's0 run', await clickBtn(pg, '▶ 演示：α 粒子束轰击金箔'))
  await sleep(1400)
  await pg.screenshot({ path: `_ru-${tag}-t1-s0-a.png` })
  await sleep(1900)
  await pg.screenshot({ path: `_ru-${tag}-t1-s0-b.png` })
  await sleep(2100)
  await pg.screenshot({ path: `_ru-${tag}-t1-s0-c.png` })
  await sleep(2600)
  await pg.screenshot({ path: `_ru-${tag}-t1-s0-done.png` })

  console.log(tag, 'step1', await clickBtn(pg, '② 否定枣糕'))
  await sleep(400)
  await pg.screenshot({ path: `_ru-${tag}-t1-s1-idle.png` })
  console.log(tag, 's1 run', await clickBtn(pg, '▶ 演示：枣糕模型的预言'))
  await sleep(1400)
  await pg.screenshot({ path: `_ru-${tag}-t1-s1-a.png` })
  await sleep(2300)
  await pg.screenshot({ path: `_ru-${tag}-t1-s1-b.png` })
  await sleep(3100)
  await pg.screenshot({ path: `_ru-${tag}-t1-s1-done.png` })

  console.log(tag, 'step2', await clickBtn(pg, '③ 核式模型'))
  await sleep(400)
  await pg.screenshot({ path: `_ru-${tag}-t1-s2-idle.png` })
  console.log(tag, 's2 run', await clickBtn(pg, '▶ 演示：不同瞄准距离'))
  await sleep(1500)
  await pg.screenshot({ path: `_ru-${tag}-t1-s2-a.png` })
  await sleep(1700)
  await pg.screenshot({ path: `_ru-${tag}-t1-s2-b.png` })
  await sleep(4000)
  await pg.screenshot({ path: `_ru-${tag}-t1-s2-done.png` })

  console.log(tag, 'step3', await clickBtn(pg, '④ 定量估算'))
  await sleep(400)
  await pg.screenshot({ path: `_ru-${tag}-t1-s3-idle.png` })
  console.log(tag, 's3 run', await clickBtn(pg, '▶ 演示：测 6 个角度'))
  await sleep(1300)
  await pg.screenshot({ path: `_ru-${tag}-t1-s3-a.png` })
  await sleep(1500)
  await pg.screenshot({ path: `_ru-${tag}-t1-s3-b.png` })
  await sleep(1700)
  await pg.screenshot({ path: `_ru-${tag}-t1-s3-c.png` })
  await sleep(3500)
  await pg.screenshot({ path: `_ru-${tag}-t1-s3-done.png` })

  /* ---- Tab2 自己动手 ---- */
  console.log(tag, 'tab2', await clickTab(pg, 1))
  await sleep(700)
  await pg.screenshot({ path: `_ru-${tag}-t2-0-empty.png` })

  const SEL = '.res-canvas canvas'
  console.log(tag, 'p out-of-order foil', await clickPart(pg, 'foil'), '|', await benchMsg(pg))
  /* 点画布上亮着的虚线框（α 粒子源 GHOST [-216,10,130,64] → 中心 (-151,42)）→ 装上 α 粒子源 */
  const ghostSrc = await mapPt(pg, SEL, -151, 42)
  await pg.mouse.click(ghostSrc.x, ghostSrc.y)
  await sleep(340)
  console.log(tag, 'ghost source click |', await benchMsg(pg), '| btn:', await pg.$eval('.res-bench [data-act="build"]', e => e.innerText))
  await pg.screenshot({ path: `_ru-${tag}-t2-1-source.png` })
  await clickSel(pg, '.res-bench [data-act="build"]')
  console.log(tag, 'build foil |', await benchMsg(pg))
  await pg.screenshot({ path: `_ru-${tag}-t2-1-foil.png` })
  await clickSel(pg, '.res-bench [data-act="build"]')
  console.log(tag, 'build chamber |', await benchMsg(pg))
  await pg.screenshot({ path: `_ru-${tag}-t2-1-chamber.png` })
  await clickSel(pg, '.res-bench [data-act="build"]')
  await sleep(300)
  console.log(tag, 'build detector |', await benchMsg(pg))
  /* 铅挡板初始合上：装完第 4 件进入运行场景，放射源照常发射 α 粒子 → 粒子飞进准直管打到铅板正面被吸收 */
  await sleep(900)
  console.log(tag, 'shutter initial | open=', await pg.$eval('.res-bench [data-act="shutter"]', e => e.dataset.open), '|', await benchMsg(pg))
  await pg.screenshot({ path: `_ru-${tag}-t2-1-built.png` })
  /* 初始合着时点「开始计数」应被拦住 */
  console.log(tag, 'drive while initially closed |', await clickSel(pg, '.res-bench [data-act="drive"]'), '|', await benchMsg(pg))

  /* 铅挡板：点画布上的铅挡板（热区中心 (-134,-11)）打开 → 束流射出 → 侧栏按钮合上 → 侧栏按钮再打开 */
  const shutPt = await mapPt(pg, SEL, -134, -11)
  await pg.mouse.click(shutPt.x, shutPt.y)
  await sleep(600)
  console.log(tag, 'shutter canvas click (open) | open=', await pg.$eval('.res-bench [data-act="shutter"]', e => e.dataset.open), '|', await benchMsg(pg))
  await pg.screenshot({ path: `_ru-${tag}-t2-1c-shutter-open.png` })
  console.log(tag, 'shutter btn close |', await clickSel(pg, '.res-bench [data-act="shutter"]'), '| open=', await pg.$eval('.res-bench [data-act="shutter"]', e => e.dataset.open), '|', await benchMsg(pg))
  await sleep(700)
  await pg.screenshot({ path: `_ru-${tag}-t2-1b-shutter-closed.png` })
  console.log(tag, 'drive while closed |', await clickSel(pg, '.res-bench [data-act="drive"]'), '|', await benchMsg(pg))
  console.log(tag, 'shutter btn open |', await clickSel(pg, '.res-bench [data-act="shutter"]'), '| open=', await pg.$eval('.res-bench [data-act="shutter"]', e => e.dataset.open), '|', await benchMsg(pg))
  await sleep(500)
  await pg.screenshot({ path: `_ru-${tag}-t2-1d-shutter-reopen.png` })

  /* 默认 θ=45° → 期望 ≈ 330 次 / 60 s；5 s 计数 */
  await clickSel(pg, '.res-bench [data-act="drive"]')
  await sleep(1600)
  console.log(tag, 'drive mid |', await benchMsg(pg))
  await pg.screenshot({ path: `_ru-${tag}-t2-2-count-mid.png` })
  /* 计数途中合上铅挡板 → 计数暂停，等待 1.2 s 计数值不变；再打开 → 点「继续计数」计完 */
  await clickSel(pg, '.res-bench [data-act="shutter"]')
  await sleep(300)
  const msgA = await benchMsg(pg)
  console.log(tag, 'shutter closed mid |', msgA)
  await pg.screenshot({ path: `_ru-${tag}-t2-2-shutter-pause.png` })
  await sleep(1200)
  const msgB = await benchMsg(pg)
  console.log(tag, 'shutter closed +1.2s |', msgB, '| unchanged:', msgA === msgB)
  await clickSel(pg, '.res-bench [data-act="shutter"]')
  console.log(tag, 'shutter reopened |', await benchMsg(pg))
  await clickSel(pg, '.res-bench [data-act="drive"]')
  await sleep(3900)
  console.log(tag, 'drive done |', await benchMsg(pg))
  console.log(tag, 'records |', await records(pg))
  await pg.screenshot({ path: `_ru-${tag}-t2-2-done.png` })

  /* 暂停 / 回到起点 */
  await clickSel(pg, '.res-bench [data-act="drive"]') // 再计一次
  await sleep(1300)
  await clickSel(pg, '.res-bench [data-act="drive"]') // 暂停
  console.log(tag, 'paused |', await benchMsg(pg))
  await pg.screenshot({ path: `_ru-${tag}-t2-3-paused.png` })
  await clickSel(pg, '.res-bench [data-act="rewind"]')
  console.log(tag, 'rewind |', await benchMsg(pg))
  await pg.screenshot({ path: `_ru-${tag}-t2-3-rewound.png` })

  /* 多测几组：30°、60°、90°、135° → 检验 N·sin⁴(θ/2) */
  for (const th of [30, 60, 90, 135]) {
    await setRange(pg, 'theta', th)
    console.log(tag, `theta ${th} |`, await benchMsg(pg))
    await clickSel(pg, '.res-bench [data-act="drive"]')
    await sleep(5600)
    console.log(tag, `theta ${th} done |`, await benchMsg(pg))
    console.log(tag, 'records |', await records(pg))
    if (th === 60) await pg.screenshot({ path: `_ru-${tag}-t2-4-mid.png` })
  }
  await pg.screenshot({ path: `_ru-${tag}-t2-4-all-done.png` })
  console.log(tag, 'conclusion |', await conclusion(pg))

  /* 重置 */
  console.log(tag, 'reset', await clickBtn(pg, '重新开始'))
  await sleep(500)
  console.log(tag, 'after reset:', await benchMsg(pg))
  await pg.screenshot({ path: `_ru-${tag}-t2-5-reset.png` })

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