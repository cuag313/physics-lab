/* 凹透镜成像规律：Tab1 四步演示 + Tab2 自己动手 验收（桌面 1280×800、手机横屏 844×390）
 * 用法：node scripts/qa-concave-lens.cjs
 */
const K = require('./qa-optics-kit.cjs')
const { sleep, clickBtn, clickSelector, clickTab, dragDesign, text, exists, withPage } = K
const EXP = 'concaveLensImaging'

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

/* 设计坐标（720×480，原点居中）：1 cm = 6 px，蜡烛 x=-u*6，光屏 x=v*6 */
const CANDLE_Y = 72
const SCREEN_Y = 80
const candleX = u => -u * 6
const screenX = v => v * 6

async function run(w, h, tag, mobile) {
  await withPage({ w, h, mobile, exp: EXP, tag }, async (pg, { overflow }) => {
    const shot = name => pg.screenshot({ path: `_cnl-${tag}-${name}.png` })

    /* ---- Tab1 四步 ---- */
    await shot('t1-s0')
    console.log(tag, 'go0:', await clickBtn(pg, '让平行光经凹透镜发散'))
    await sleep(1400)
    await shot('t1-s0mid')
    await sleep(1400)
    await shot('t1-s0done')

    console.log(tag, 'step2:', await clickStep(pg, 1))
    console.log(tag, 'go1:', await clickBtn(pg, '把物体放在 u = 30 cm 处'))
    await sleep(1500)
    await shot('t1-s1mid')
    await sleep(2300)
    await shot('t1-s1done')

    console.log(tag, 'step3:', await clickStep(pg, 2))
    console.log(tag, 'go2:', await clickBtn(pg, '把物体移到 15 cm'))
    await sleep(1800)
    await shot('t1-s2a')
    await sleep(1400)
    await shot('t1-s2b')
    await sleep(2000)
    await shot('t1-s2done')

    console.log(tag, 'step4:', await clickStep(pg, 3))
    console.log(tag, 'go3:', await clickBtn(pg, '把光屏移到凹透镜另一侧'))
    await sleep(1200)
    await shot('t1-s3mid')
    await sleep(2600)
    await shot('t1-s3done')

    /* ---- Tab2 自己动手 ---- */
    console.log(tag, 'tab2:', await clickTab(pg, 1))
    await sleep(700)
    await shot('t2-0-empty')

    const part = async key => {
      const ok = await clickSelector(pg, `.cnl-bench .cnl-part[data-part="${key}"]`, 240)
      if (!ok) throw new Error('part click failed ' + key)
    }
    const msg = () => text(pg, '.cnl-bench [data-role="status"]')
    const rows = () => pg.evaluate(() => [...document.querySelectorAll('.cnl-bench tbody tr')].map(tr => tr.innerText.replace(/\s+/g, ' ').trim()))
    const recDisabled = () => pg.evaluate(() => {
      const b = document.querySelector('.cnl-bench .cnl-record')
      return b ? b.disabled : null
    })
    const bench = () => pg.evaluate(() => {
      const el = document.querySelector('.cnl-bench')
      return { overflowX: el.scrollWidth - el.clientWidth, sw: el.scrollWidth, cw: el.clientWidth }
    })
    const CV = '.cnl-canvas canvas'

    /* 乱序拦截 */
    await part('screen')
    console.log(tag, 'out-of-order:', (await msg()).slice(0, 46))

    await part('bench'); await part('candle'); await part('lens')
    await shot('t2-1-three')
    await part('screen')
    console.log(tag, 'built:', (await msg()).slice(0, 56))
    await shot('t2-2-align-start')

    /* ② 三心同高：把蜡烛往上拖 8 px（lift 0 → -8） */
    await dragDesign(pg, CV, [candleX(30), 64], [candleX(30), 56], 10)
    console.log(tag, 'aligned:', (await msg()).slice(0, 56))
    await shot('t2-3-aligned')

    /* 还没把光屏放到另一侧试过 → 记录按钮应禁用 */
    console.log(tag, 'rec disabled (screen not tried):', await recDisabled())

    /* 拖光屏到 20 cm 处：屏上没有像 → screenTried */
    await dragDesign(pg, CV, [screenX(8), SCREEN_Y], [screenX(20), SCREEN_Y], 14)
    console.log(tag, 'screen tried:', (await msg()).slice(0, 60))
    console.log(tag, 'rec enabled after screen try:', !(await recDisabled()))
    await shot('t2-4-screen-blank')

    /* 记录第 1 组（u = 30） */
    await clickSelector(pg, '.cnl-bench .cnl-record')
    console.log(tag, 'rows after rec1:', await rows())
    console.log(tag, 'rec disabled (same u):', await recDisabled())

    /* u = 20（蜡烛 -180 → -120）→ 记录第 2 组 */
    await dragDesign(pg, CV, [candleX(30), CANDLE_Y], [candleX(20), CANDLE_Y], 12)
    console.log(tag, 'u→20:', (await msg()).slice(0, 56), '| rec disabled:', await recDisabled())
    await clickSelector(pg, '.cnl-bench .cnl-record')
    console.log(tag, 'rows after rec2:', await rows())

    /* u = 12（蜡烛 -120 → -72）→ 记录第 3 组 → done */
    await dragDesign(pg, CV, [candleX(20), CANDLE_Y], [candleX(12), CANDLE_Y], 12)
    await shot('t2-5-u12')
    await clickSelector(pg, '.cnl-bench .cnl-record')
    console.log(tag, 'rows after rec3:', await rows())
    console.log(tag, 'after 3 rec:', (await msg()).slice(0, 66))
    console.log(tag, 'conclusion shown:', await exists(pg, '.cnl-bench [data-role="conclusion"]'))
    await shot('t2-6-done')
    console.log(tag, 'bench:', JSON.stringify(await bench()))
    console.log(tag, 'overflow:', JSON.stringify(await overflow()))

    /* 重新开始 */
    await clickSelector(pg, '.cnl-bench .cnl-reset')
    console.log(tag, 'after reset:', (await msg()).slice(0, 34))
  })
}

;(async () => {
  await run(1280, 800, 'desk', false)
  await run(844, 390, 'm-land', true)
  console.log('QA concave-lens DONE')
})().catch(e => { console.error('QA FAIL', e); process.exit(1) })