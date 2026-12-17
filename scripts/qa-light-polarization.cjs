/* 光的偏振：Tab1 四步演示 + Tab2 自己动手 验收（桌面 1280×800、手机横屏 844×390）
 * 用法：node scripts/qa-light-polarization.cjs
 */
const K = require('./qa-optics-kit.cjs')
const { sleep, clickBtn, clickSelector, clickTab, dragDesign, clickDesign, text, exists, withPage } = K
const EXP = 'lightPolarization'

const clickStep = async (pg, i) => {
  const ok = await pg.evaluate(idx => {
    const rail = [...document.querySelectorAll('.sh-step-rail button')]
    if (rail.length && rail[idx]) { rail[idx].click(); return 'rail' }
    const side = document.querySelector('.scene-side')
    const btns = [...side.querySelectorAll('button')].filter(b => /^[①②③④]/.test(b.innerText.trim()))
    if (!btns[idx]) return false
    btns[idx].click()
    return 'side'
  }, i)
  await sleep(350)
  return ok
}

/* 设计坐标（720×480，原点居中）：光轴 y = 6，检偏器中心 (82, 6)，刻度半径 40 的点 */
const AX = 6
const A_CX = 82
const ptAt = (deg, r = 40) => [A_CX + r * Math.sin((deg * Math.PI) / 180), AX - r * Math.cos((deg * Math.PI) / 180)]
const KNOB = [-236, 6]

async function run(w, h, tag, mobile) {
  await withPage({ w, h, exp: EXP, tag }, async (pg, { overflow }) => {
    const shot = name => pg.screenshot({ path: `_pol-${tag}-${name}.png` })

    /* ---- Tab1 四步 ---- */
    console.log(tag, 'go0:', await clickBtn(pg, '自然光通过起偏器，变成线偏振光'))
    await sleep(1200)
    await shot('t1-s0mid')
    await sleep(1700)
    await shot('t1-s0done')

    console.log(tag, 'step2:', await clickStep(pg, 1))
    console.log(tag, 'go1:', await clickBtn(pg, '放上检偏器，透振方向平行'))
    await sleep(1500)
    await shot('t1-s1done')

    console.log(tag, 'step3:', await clickStep(pg, 2))
    console.log(tag, 'go2:', await clickBtn(pg, '旋转检偏器 0° → 90°'))
    await sleep(1600)
    await shot('t1-s2mid')
    await sleep(2800)
    await shot('t1-s2done')

    console.log(tag, 'step4:', await clickStep(pg, 3))
    console.log(tag, 'go3:', await clickBtn(pg, '绳波过狭缝'))
    await sleep(800)
    await shot('t1-s3-vertical')
    await sleep(1600)
    await shot('t1-s3-rotating')
    await sleep(2600)
    await shot('t1-s3done')

    /* ---- Tab2 自己动手 ---- */
    console.log(tag, 'tab2:', await clickTab(pg, 1))
    await sleep(700)
    await shot('t2-0-empty')

    const part = async key => {
      const ok = await clickSelector(pg, `.pol-bench .pol-part[data-part="${key}"]`, 240)
      if (!ok) throw new Error('part click failed ' + key)
    }
    const msg = () => text(pg, '.pol-bench [data-role="status"]')
    const rows = () => pg.evaluate(() => [...document.querySelectorAll('.pol-bench tbody tr')].map(tr => tr.innerText.replace(/\s+/g, ' ').trim()))
    const disabled = async sel => pg.evaluate(s => {
      const b = document.querySelector(s)
      return b ? b.disabled : null
    }, `.pol-bench ${sel}`)
    const swOn = () => pg.evaluate(() => document.querySelector('.pol-bench .pol-switch')?.dataset.on || '')
    const bench = () => pg.evaluate(() => {
      const el = document.querySelector('.pol-bench')
      return { overflowX: el.scrollWidth - el.clientWidth }
    })
    const CV = '.pol-canvas canvas'

    /* 乱序拦截 */
    await part('pol')
    console.log(tag, 'out-of-order:', (await msg()).slice(0, 44))
    await part('lamp'); await part('pol'); await part('ana')
    await shot('t2-1-three')
    await part('meter')
    console.log(tag, 'built:', (await msg()).slice(0, 68))
    console.log(tag, 'record disabled (light off):', await disabled('.pol-record'))
    await shot('t2-2-off')

    /* 光源开关：开 */
    console.log(tag, 'switch on:', await clickSelector(pg, '.pol-bench .pol-switch', 450))
    console.log(tag, 'after on:', (await msg()).slice(0, 86), '| data-on=' + await swOn())
    console.log(tag, 'record disabled (on, θ=35 not recorded):', await disabled('.pol-record'))
    await shot('t2-3-on-35')

    /* 画布上光源按钮：关 → 记录禁用 → 再开 */
    await clickDesign(pg, CV, KNOB[0], KNOB[1])
    console.log(tag, 'canvas knob off → data-on=' + await swOn(), '| msg:', (await msg()).slice(0, 42))
    console.log(tag, 'record disabled (off):', await disabled('.pol-record'))
    await shot('t2-4-off-again')
    await clickDesign(pg, CV, KNOB[0], KNOB[1])
    console.log(tag, 'canvas knob on → data-on=' + await swOn(), '| msg:', (await msg()).slice(0, 46))

    /* 第 1 组：拖检偏器 A 35° → 0° */
    await dragDesign(pg, CV, ptAt(35), ptAt(0), 8)
    console.log(tag, 'drag θ→0:', (await msg()).slice(0, 106))
    await shot('t2-5-theta0')
    await clickSelector(pg, '.pol-bench .pol-record', 350)
    console.log(tag, 'rows after r1:', await rows())
    console.log(tag, 'record disabled (θ=0 already recorded):', await disabled('.pol-record'))
    await shot('t2-6-r1')

    /* 第 2 组：0° → 45° */
    await dragDesign(pg, CV, ptAt(0), ptAt(45), 8)
    console.log(tag, 'drag θ→45:', (await msg()).slice(0, 106))
    await shot('t2-7-theta45')
    await clickSelector(pg, '.pol-bench .pol-record', 350)
    console.log(tag, 'rows after r2:', await rows())

    /* 第 3 组：45° → 90°（消光） */
    await dragDesign(pg, CV, ptAt(45), ptAt(90), 8)
    console.log(tag, 'drag θ→90:', (await msg()).slice(0, 112))
    await shot('t2-8-theta90')
    await clickSelector(pg, '.pol-bench .pol-record', 350)
    console.log(tag, 'rows after r3:', await rows())
    console.log(tag, 'after 3 rec:', (await msg()).slice(0, 56))
    console.log(tag, 'conclusion shown:', await exists(pg, '.pol-bench [data-role="conclusion"]'))
    await shot('t2-9-done')
    console.log(tag, 'bench:', JSON.stringify(await bench()))
    console.log(tag, 'overflow:', JSON.stringify(await overflow()))

    /* 重新开始 */
    await clickSelector(pg, '.pol-bench .pol-reset', 350)
    console.log(tag, 'after reset:', (await msg()).slice(0, 32))
  })
}

;(async () => {
  await run(1280, 800, 'desk', false)
  await run(844, 390, 'm-land', true)
  console.log('QA light-polarization DONE')
})().catch(e => { console.error('QA FAIL', e); process.exit(1) })