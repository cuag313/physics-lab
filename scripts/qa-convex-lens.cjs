/* 凸透镜成像规律：Tab1 四步演示 + Tab2 自己动手 验收（桌面 1280×800、手机横屏 844×390）
 * 用法：node scripts/qa-convex-lens.cjs
 */
const K = require('./qa-optics-kit.cjs')
const { sleep, clickBtn, clickSelector, clickTab, dragDesign, text, exists, withPage } = K
const EXP = 'convexLensImaging'

const clickStep = async (pg, i) => {
  const ok = await pg.evaluate(idx => {
    const rail = [...document.querySelectorAll('.sh-step-rail button')]
    const isStep = b => /^[①②③④]/.test(b.innerText.trim())
    if (rail.length && rail[idx]) { rail[idx].click(); return 'rail' }
    const side = document.querySelector('.scene-side')
    const btns = [...side.querySelectorAll('button')].filter(isStep)
    if (!btns[idx]) return false
    btns[idx].click()
    return 'side'
  }, i)
  await sleep(350)
  return ok
}

/* 设计坐标（720×480，原点居中）：1 cm = 6 px
 * 光具座导轨 y=92；主光轴 y=52.2；透镜 x=0；蜡烛 x=-u*6；光屏 x=v*6
 */
const CANDLE_Y = 72
const SCREEN_Y = 80
const candleX = u => -u * 6
const screenX = v => v * 6

async function run(w, h, tag, mobile) {
  await withPage({ w, h, mobile, exp: EXP, tag }, async (pg, { overflow }) => {
    const shot = name => pg.screenshot({ path: `_cvl-${tag}-${name}.png` })

    /* ---- Tab1 四步 ---- */
    await shot('t1-s0')
    await clickBtn(pg, '让平行光经凸透镜会聚')
    await sleep(1300)
    await shot('t1-s0mid')
    await sleep(1300)
    await shot('t1-s0done')

    console.log(tag, 'step2:', await clickStep(pg, 1))
    await clickBtn(pg, '把蜡烛放在 u > 2f 处')
    await sleep(1400)
    await shot('t1-s1mid')
    await sleep(2300)
    await shot('t1-s1done')

    console.log(tag, 'step3:', await clickStep(pg, 2))
    await clickBtn(pg, '移到 u = 2f')
    await sleep(1700)
    await shot('t1-s2a')
    await sleep(1100)
    await shot('t1-s2b')
    await sleep(2400)
    await shot('t1-s2done')

    console.log(tag, 'step4:', await clickStep(pg, 3))
    await clickBtn(pg, '移到 u = f')
    await sleep(1200)
    await shot('t1-s3a')
    await sleep(2200)
    await shot('t1-s3b')
    await sleep(2400)
    await shot('t1-s3done')

    /* ---- Tab2 自己动手 ---- */
    console.log(tag, 'tab2:', await clickTab(pg, 1))
    await sleep(700)
    await shot('t2-0-empty')

    const part = async key => {
      const ok = await clickSelector(pg, `.clr-bench .clr-part[data-part="${key}"]`, 240)
      if (!ok) throw new Error('part click failed ' + key)
    }
    const msg = () => text(pg, '.clr-bench [data-role="status"]')
    const rows = () => pg.evaluate(() => [...document.querySelectorAll('.clr-bench tbody tr')].map(tr => tr.innerText.replace(/\s+/g, ' ').trim()))
    const recDisabled = () => pg.evaluate(() => {
      const b = document.querySelector('.clr-bench .clr-record')
      return b ? b.disabled : null
    })
    const bench = () => pg.evaluate(() => {
      const el = document.querySelector('.clr-bench')
      return { overflowX: el.scrollWidth - el.clientWidth, sw: el.scrollWidth, cw: el.clientWidth }
    })
    const CV = '.clr-canvas canvas'

    /* 乱序拦截 */
    await part('lens')
    console.log(tag, 'out-of-order:', (await msg()).slice(0, 46))

    await part('bench')
    await part('candle')
    await part('lens')
    await shot('t2-1-three')
    await part('screen')
    console.log(tag, 'built:', (await msg()).slice(0, 60))
    await shot('t2-2-align-start')

    /* ② 三心同高：把蜡烛往上拖 8 px（lift 0 → -8） */
    await dragDesign(pg, CV, [candleX(30), 64], [candleX(30), 56], 10)
    console.log(tag, 'aligned:', (await msg()).slice(0, 56))
    await shot('t2-3-aligned')

    /* 记录按钮：还没对准光屏时应禁用 */
    console.log(tag, 'rec disabled (not sharp):', await recDisabled())

    /* ③ u=30 → v=15：拖光屏 48 → 90 */
    await dragDesign(pg, CV, [screenX(8), SCREEN_Y], [screenX(15), SCREEN_Y], 14)
    console.log(tag, 'u=30 sharp:', (await msg()).slice(0, 62))
    console.log(tag, 'rec enabled now:', !(await recDisabled()))
    await shot('t2-4-u30-sharp')
    await clickSelector(pg, '.clr-bench .clr-record')
    console.log(tag, 'rows after rec1:', await rows())

    /* u=20 → v=20：拖蜡烛 -180 → -120，再拖光屏 90 → 120 */
    await dragDesign(pg, CV, [candleX(30), CANDLE_Y], [candleX(20), CANDLE_Y], 12)
    console.log(tag, 'u→20:', (await msg()).slice(0, 46), '| rec disabled:', await recDisabled())
    await dragDesign(pg, CV, [screenX(15), SCREEN_Y], [screenX(20), SCREEN_Y], 10)
    console.log(tag, 'u=20 sharp:', (await msg()).slice(0, 62))
    await clickSelector(pg, '.clr-bench .clr-record')
    console.log(tag, 'rows after rec2:', await rows())

    /* 重复记录同一区域应禁用 */
    console.log(tag, 'rec disabled (zone already recorded):', await recDisabled())

    /* u=15 → v=30：拖蜡烛 -120 → -90，再拖光屏 120 → 180 */
    await dragDesign(pg, CV, [candleX(20), CANDLE_Y], [candleX(15), CANDLE_Y], 10)
    await dragDesign(pg, CV, [screenX(20), SCREEN_Y], [screenX(30), SCREEN_Y], 14)
    console.log(tag, 'u=15 sharp:', (await msg()).slice(0, 62))
    await shot('t2-5-u15-sharp')
    await clickSelector(pg, '.clr-bench .clr-record')
    console.log(tag, 'rows after rec3:', await rows())
    console.log(tag, 'after 3 rec:', (await msg()).slice(0, 70))
    await shot('t2-6-special')

    /* ④ u=f（x=-60）不成像；u<f（u=6 → x=-36）虚像 */
    await dragDesign(pg, CV, [candleX(15), CANDLE_Y], [candleX(10), CANDLE_Y], 10)
    console.log(tag, 'u=f:', (await msg()).slice(0, 72))
    await shot('t2-7-atF')
    await dragDesign(pg, CV, [candleX(10), CANDLE_Y], [candleX(6), CANDLE_Y], 10)
    console.log(tag, 'u<f:', (await msg()).slice(0, 72))
    console.log(tag, 'conclusion shown:', await exists(pg, '.clr-bench [data-role="conclusion"]'))
    await shot('t2-8-done')
    console.log(tag, 'bench:', JSON.stringify(await bench()))
    console.log(tag, 'overflow:', JSON.stringify(await overflow()))

    /* 重新开始 */
    await clickSelector(pg, '.clr-bench .clr-reset')
    console.log(tag, 'after reset:', (await msg()).slice(0, 34))
  })
}

;(async () => {
  await run(1280, 800, 'desk', false)
  await run(844, 390, 'm-land', true)
  console.log('QA convex-lens DONE')
})().catch(e => { console.error('QA FAIL', e); process.exit(1) })