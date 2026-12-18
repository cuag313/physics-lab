/* 音色与波形：Tab1 四步演示 + Tab2 自己动手（音源盒 + 示波器 + BNC 信号线）验收截图
 * 桌面 1280×800、手机横屏 844×390
 * 用法：node scripts/qa-sound-timbre.cjs
 */
const puppeteer = require('puppeteer-core')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const sleep = ms => new Promise(r => setTimeout(r, ms))
const URL = 'http://localhost:5173/physics-lab/?exp=soundTimbre'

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
  const el = document.querySelector('.tim-bench [data-role="status"]')
  return el ? el.innerText.replace(/\n/g, ' / ') : ''
})
const conclusion = async pg => await pg.evaluate(() => {
  const el = document.querySelector('.tim-bench [data-role="conclusion"]')
  return el ? el.innerText.replace(/\n/g, ' ') : ''
})
const tableRows = async pg => await pg.evaluate(() => [...document.querySelectorAll('.tim-bench tbody tr')].map(tr => tr.innerText.replace(/\n/g, ' | ')))

const clickTimbre = async (pg, id) => {
  const ok = await pg.evaluate(id => {
    const el = document.querySelector(`.tim-bench [data-timbre="${id}"]`)
    if (!el) return false
    el.click()
    return true
  }, id)
  await sleep(450)
  return ok
}

async function run(w, h, tag, mobile) {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] })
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
  await pg.screenshot({ path: `_stb-${tag}-t1-s0-idle.png` })

  /* ---- Tab1 四步 ---- */
  console.log(tag, 's0 run', await clickBtn(pg, '听一听：音叉'))
  await sleep(500)
  await pg.screenshot({ path: `_stb-${tag}-t1-s0-a.png` })
  await sleep(2500)
  await pg.screenshot({ path: `_stb-${tag}-t1-s0-b.png` })
  await sleep(2500)
  await pg.screenshot({ path: `_stb-${tag}-t1-s0-c.png` })
  await sleep(2800)
  await pg.screenshot({ path: `_stb-${tag}-t1-s0-done.png` })

  console.log(tag, 'step2', await clickBtn(pg, '② 四种波形'))
  await sleep(400)
  await pg.screenshot({ path: `_stb-${tag}-t1-s1-idle.png` })
  console.log(tag, 's1 run', await clickBtn(pg, '依次播放并对比四种波形'))
  await sleep(480)
  await pg.screenshot({ path: `_stb-${tag}-t1-s1-a.png` })
  await sleep(1600)
  await pg.screenshot({ path: `_stb-${tag}-t1-s1-b.png` })
  await sleep(1600)
  await pg.screenshot({ path: `_stb-${tag}-t1-s1-c.png` })
  await sleep(1600)
  await pg.screenshot({ path: `_stb-${tag}-t1-s1-d.png` })
  await sleep(2000)
  await pg.screenshot({ path: `_stb-${tag}-t1-s1-done.png` })

  console.log(tag, 'step3', await clickBtn(pg, '③ 频谱看谐波'))
  await sleep(400)
  console.log(tag, 's2 run', await clickBtn(pg, '依次播放并看四种频谱'))
  await sleep(480)
  await pg.screenshot({ path: `_stb-${tag}-t1-s2-a.png` })
  await sleep(1900)
  await pg.screenshot({ path: `_stb-${tag}-t1-s2-b.png` })
  await sleep(1900)
  await pg.screenshot({ path: `_stb-${tag}-t1-s2-c.png` })
  await sleep(1900)
  await pg.screenshot({ path: `_stb-${tag}-t1-s2-d.png` })
  await sleep(2200)
  await pg.screenshot({ path: `_stb-${tag}-t1-s2-done.png` })

  console.log(tag, 'step4', await clickBtn(pg, '④ 音色的来源'))
  await sleep(400)
  console.log(tag, 's3 run', await clickBtn(pg, '听三种发声体的音色'))
  await sleep(480)
  await pg.screenshot({ path: `_stb-${tag}-t1-s3-a.png` })
  await sleep(1500)
  await pg.screenshot({ path: `_stb-${tag}-t1-s3-b.png` })
  await sleep(1500)
  await pg.screenshot({ path: `_stb-${tag}-t1-s3-c.png` })
  await sleep(2300)
  await pg.screenshot({ path: `_stb-${tag}-t1-s3-done.png` })

  /* ---- Tab2 自己动手 ---- */
  console.log(tag, 'tab2', await clickTab(pg, 1))
  await sleep(700)
  await pg.screenshot({ path: `_stb-${tag}-t2-0-empty.png` })

  const clickPart = async key => {
    const ok = await pg.evaluate(k => {
      const el = document.querySelector(`.tim-bench .tim-part[data-part="${k}"]`)
      if (!el) return false
      el.click()
      return true
    }, key)
    await sleep(240)
    return ok
  }
  const SEL = '.tim-canvas canvas'

  console.log(tag, 'p out-of-order scope', await clickPart('scope'), '|', await benchMsg(pg))
  /* 直接点画布上亮着的音源盒虚线框（中心 168,69）→ 放上音源盒 */
  const boxGhost = await mapPt(pg, SEL, 168, 69)
  await pg.mouse.click(boxGhost.x, boxGhost.y)
  await sleep(300)
  console.log(tag, 'ghost box click |', await benchMsg(pg), '| btn:', await pg.$eval('[data-act="build"]', e => e.innerText))
  await pg.screenshot({ path: `_stb-${tag}-t2-1-box.png` })
  console.log(tag, 'p out-of-order cable', await clickPart('cable'), '|', await benchMsg(pg))
  /* 点橙色按钮「▶ ② 放上示波器」→ 点画布上的示波器虚线框（中心 −150,29）→ 点按钮接线 */
  await pg.click('[data-act="build"]')
  await sleep(300)
  console.log(tag, 'build btn scope |', await benchMsg(pg))
  await pg.screenshot({ path: `_stb-${tag}-t2-1-scope.png` })
  await pg.click('[data-act="build"]')
  await sleep(300)
  console.log(tag, 'build btn cable |', await benchMsg(pg))
  await sleep(400)
  await pg.screenshot({ path: `_stb-${tag}-t2-1-built.png` })

  /* 依次点 4 个音色键 */
  console.log(tag, 'tim sine', await clickTimbre(pg, 'sine'), '|', await benchMsg(pg))
  await pg.screenshot({ path: `_stb-${tag}-t2-2-play-sine.png` })
  await sleep(1100)
  console.log(tag, 'after sine |', await benchMsg(pg))
  console.log(tag, 'rows', JSON.stringify(await tableRows(pg)))

  console.log(tag, 'tim square', await clickTimbre(pg, 'square'))
  await pg.screenshot({ path: `_stb-${tag}-t2-3-play-square.png` })
  await sleep(1100)

  console.log(tag, 'tim triangle', await clickTimbre(pg, 'triangle'))
  await pg.screenshot({ path: `_stb-${tag}-t2-4-play-triangle.png` })
  await sleep(1100)

  console.log(tag, 'tim sawtooth', await clickTimbre(pg, 'sawtooth'))
  await pg.screenshot({ path: `_stb-${tag}-t2-5-play-sawtooth.png` })
  await sleep(1300)
  console.log(tag, 'after sawtooth |', await benchMsg(pg))
  console.log(tag, 'rows', JSON.stringify(await tableRows(pg)))
  console.log(tag, 'conclusion |', await conclusion(pg))
  await pg.screenshot({ path: `_stb-${tag}-t2-6-conclusion.png` })

  /* 直接点画布上音源盒第 1 个音色键（正弦波：x 96..240, y 37..55 → 中心 168,46）→ 发声 */
  const keyPt = await mapPt(pg, SEL, 168, 46)
  await pg.mouse.click(keyPt.x, keyPt.y)
  await sleep(480)
  await pg.screenshot({ path: `_stb-${tag}-t2-7-canvas-click.png` })
  await sleep(1100)
  console.log(tag, 'after canvas key |', await benchMsg(pg))

  /* 重置 */
  console.log(tag, 'reset', await clickBtn(pg, '重新开始'))
  await sleep(400)
  console.log(tag, 'after reset:', await benchMsg(pg))
  await pg.screenshot({ path: `_stb-${tag}-t2-8-reset.png` })

  const box = await pg.evaluate(() => {
    const q = s => {
      const e = document.querySelector(s)
      if (!e) return null
      const r = e.getBoundingClientRect()
      return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]
    }
    const side = document.querySelector('.tim-bench')
    return {
      canvas: q('.tim-canvas canvas'),
      bench: q('.tim-bench'),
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
  const only = process.argv[2] || 'all'
  if (only !== 'm') await run(1280, 800, 'desk', false)
  if (only !== 'd') await run(844, 390, 'm-land', true)
})().catch(e => { console.error('FAIL', e); process.exit(1) })