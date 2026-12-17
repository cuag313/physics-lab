/* 光的干涉与衍射（双缝干涉测波长）：Tab1 四步演示 + Tab2 自己动手 验收（桌面 1280×800、手机横屏 844×390）
 * 用法：node scripts/qa-interference-diffraction.cjs
 */
const K = require('./qa-optics-kit.cjs')
const { sleep, clickBtn, clickSelector, clickTab, dragDesign, clickDesign, text, exists, withPage } = K
const EXP = 'interferenceDiffraction'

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

/* 设计坐标（720×480，原点居中）：光轴 y = 20，双缝 x = −40，光屏 x = −40 + 300·L */
const AXIS = 20
const sxOfL = L => -40 + 300 * L
const curY = mm => AXIS + mm * 10
const curX = L => sxOfL(L) + 26
const KNOB = [-222, 20]

async function run(w, h, tag, mobile) {
  await withPage({ w, h, mobile, exp: EXP, tag }, async (pg, { overflow }) => {
    const shot = name => pg.screenshot({ path: `_idf-${tag}-${name}.png` })

    /* ---- Tab1 四步 ---- */
    console.log(tag, 'go0:', await clickBtn(pg, '打开激光器，让光通过双缝射到屏上'))
    await sleep(1400)
    await shot('t1-s0mid')
    await sleep(1500)
    await shot('t1-s0done')

    console.log(tag, 'step2:', await clickStep(pg, 1))
    console.log(tag, 'go1:', await clickBtn(pg, '改变波长：红 650'))
    await sleep(1500)
    await shot('t1-s1mid')
    await sleep(2200)
    await shot('t1-s1done')

    console.log(tag, 'step3:', await clickStep(pg, 2))
    console.log(tag, 'go2:', await clickBtn(pg, '改变屏距 L 和双缝间距 d'))
    await sleep(1500)
    await shot('t1-s2mid')
    await sleep(2200)
    await shot('t1-s2done')

    console.log(tag, 'step4:', await clickStep(pg, 3))
    console.log(tag, 'go3:', await clickBtn(pg, '换成单缝'))
    await sleep(1400)
    await shot('t1-s3mid')
    await sleep(2200)
    await shot('t1-s3done')

    /* ---- Tab2 自己动手 ---- */
    console.log(tag, 'tab2:', await clickTab(pg, 1))
    await sleep(700)
    await shot('t2-0-empty')

    const part = async key => {
      const ok = await clickSelector(pg, `.idf-bench .idf-part[data-part="${key}"]`, 240)
      if (!ok) throw new Error('part click failed ' + key)
    }
    const msg = () => text(pg, '.idf-bench [data-role="status"]')
    const rows = () => pg.evaluate(() => [...document.querySelectorAll('.idf-bench tbody tr')].map(tr => tr.innerText.replace(/\s+/g, ' ').trim()))
    const disabled = async sel => pg.evaluate(s => {
      const b = document.querySelector(s)
      return b ? b.disabled : null
    }, `.idf-bench ${sel}`)
    const swOn = () => pg.evaluate(() => document.querySelector('.idf-bench .idf-switch')?.dataset.on || '')
    const bench = () => pg.evaluate(() => {
      const el = document.querySelector('.idf-bench')
      return { overflowX: el.scrollWidth - el.clientWidth }
    })
    const CV = '.idf-canvas canvas'

    /* 乱序拦截 */
    await part('laser')
    console.log(tag, 'out-of-order:', (await msg()).slice(0, 46))
    await part('bench'); await part('laser'); await part('slits')
    await shot('t2-1-three')
    await part('screen')
    console.log(tag, 'built:', (await msg()).slice(0, 74))
    console.log(tag, 'record disabled (light off):', await disabled('.idf-record'))
    await shot('t2-2-off')

    /* 激光器开关：开 */
    console.log(tag, 'switch on:', await clickSelector(pg, '.idf-bench .idf-switch', 450))
    console.log(tag, 'after on:', (await msg()).slice(0, 84), '| data-on=' + await swOn())
    console.log(tag, 'record disabled (on, cursors -8/8 not aligned):', await disabled('.idf-record'))
    await shot('t2-3-on-L060')

    /* 画布上激光器开关：关 → 读数 — / 记录禁用 → 再开 */
    await clickDesign(pg, CV, KNOB[0], KNOB[1])
    console.log(tag, 'canvas knob off → data-on=' + await swOn(), '| msg:', (await msg()).slice(0, 40))
    console.log(tag, 'record disabled (off):', await disabled('.idf-record'))
    await shot('t2-4-off-again')
    await clickDesign(pg, CV, KNOB[0], KNOB[1])
    console.log(tag, 'canvas knob on → data-on=' + await swOn(), '| msg:', (await msg()).slice(0, 48))

    /* 第 1 组：拖光屏 L 0.60 → 0.75（x 140 → 185），游标 A −8 → −7.3、B 8 → 7.3 */
    await dragDesign(pg, CV, [sxOfL(0.6), 95], [sxOfL(0.75), 95], 10)
    console.log(tag, 'drag L→0.75:', (await msg()).slice(0, 76))
    console.log(tag, 'record disabled (cursors misaligned):', await disabled('.idf-record'))
    await shot('t2-5-L075-misaligned')
    await dragDesign(pg, CV, [curX(0.75), curY(-8.0)], [curX(0.75), curY(-7.3)], 6)
    console.log(tag, 'drag A→-7.3:', (await msg()).slice(0, 76))
    await dragDesign(pg, CV, [curX(0.75), curY(8.0)], [curX(0.75), curY(7.3)], 6)
    console.log(tag, 'drag B→7.3:', (await msg()).slice(0, 90))
    console.log(tag, 'record disabled (aligned, new L):', await disabled('.idf-record'))
    await shot('t2-6-L075-aligned')
    await clickSelector(pg, '.idf-bench .idf-record', 350)
    console.log(tag, 'rows after r1:', await rows())

    /* 第 2 组：拖光屏 L 0.75 → 0.90（x 185 → 230），游标 A −7.3 → −5.9、B 7.3 → 8.8 */
    await dragDesign(pg, CV, [sxOfL(0.75), 95], [sxOfL(0.9), 95], 10)
    console.log(tag, 'drag L→0.90:', (await msg()).slice(0, 60), '| disabled:', await disabled('.idf-record'))
    await dragDesign(pg, CV, [curX(0.9), curY(-7.3)], [curX(0.9), curY(-5.9)], 6)
    await dragDesign(pg, CV, [curX(0.9), curY(7.3)], [curX(0.9), curY(8.8)], 6)
    console.log(tag, 'drag A/B @0.90:', (await msg()).slice(0, 96))
    await shot('t2-7-L090-aligned')
    await clickSelector(pg, '.idf-bench .idf-record', 350)
    console.log(tag, 'rows after r2:', await rows())

    /* 第 3 组：拖光屏 L 0.90 → 0.45（x 230 → 95），游标 A −5.9（已对准）不变、B 8.8 → 5.9 */
    await dragDesign(pg, CV, [sxOfL(0.9), 95], [sxOfL(0.45), 95], 12)
    console.log(tag, 'drag L→0.45:', (await msg()).slice(0, 60), '| disabled:', await disabled('.idf-record'))
    await dragDesign(pg, CV, [curX(0.45), curY(8.8)], [curX(0.45), curY(5.9)], 8)
    console.log(tag, 'drag B @0.45:', (await msg()).slice(0, 96))
    await shot('t2-8-L045-aligned')
    await clickSelector(pg, '.idf-bench .idf-record', 350)
    console.log(tag, 'rows after r3:', await rows())
    console.log(tag, 'after 3 rec:', (await msg()).slice(0, 60))
    console.log(tag, 'conclusion shown:', await exists(pg, '.idf-bench [data-role="conclusion"]'))
    await shot('t2-9-done')
    console.log(tag, 'bench:', JSON.stringify(await bench()))
    console.log(tag, 'overflow:', JSON.stringify(await overflow()))

    /* ---- 单缝衍射模式：换成单缝片 a = 0.10 mm ---- */
    const modeOf = () => pg.evaluate(() => document.querySelector('.idf-bench .idf-mode')?.dataset.mode || '')
    console.log(tag, 'mode → single:', await clickSelector(pg, '.idf-bench .idf-mode', 400), '| data-mode=' + await modeOf())
    console.log(tag, 'single msg:', (await msg()).slice(0, 90))
    console.log(tag, 'record hidden in single:', !(await exists(pg, '.idf-bench .idf-record')))
    console.log(tag, 'single notes:', (await text(pg, '.idf-bench [data-role="single-notes"]')).slice(0, 120))
    await shot('t2-10-single-L060')

    /* 此时 L = 0.45（上一组测量留下的屏距）。拖光屏 0.45 → 0.90：第一暗纹 ±5.85 mm，游标 -6.0/6.0 失准 → 拖到 -5.8/5.8（W=11.6 mm → a≈0.101 mm） */
    await dragDesign(pg, CV, [sxOfL(0.45), 95], [sxOfL(0.9), 95], 10)
    console.log(tag, 'single drag L→0.90:', (await msg()).slice(0, 90))
    await dragDesign(pg, CV, [curX(0.9), curY(-6.0)], [curX(0.9), curY(-5.8)], 6)
    await dragDesign(pg, CV, [curX(0.9), curY(6.0)], [curX(0.9), curY(5.8)], 6)
    console.log(tag, 'single A/B @0.90:', (await msg()).slice(0, 130))
    await shot('t2-11-single-L090-aligned')

    /* L 0.90 → 0.60：第一暗纹 ±3.9 mm，拖到 -3.9/3.9（W=7.8 mm → a=0.100 mm） */
    await dragDesign(pg, CV, [sxOfL(0.9), 95], [sxOfL(0.6), 95], 10)
    await dragDesign(pg, CV, [curX(0.6), curY(-5.8)], [curX(0.6), curY(-3.9)], 8)
    await dragDesign(pg, CV, [curX(0.6), curY(5.8)], [curX(0.6), curY(3.9)], 8)
    console.log(tag, 'single A/B @0.60:', (await msg()).slice(0, 130))
    await shot('t2-12-single-L060-aligned')

    /* 换回双缝片：回到已完成状态 */
    console.log(tag, 'mode → double:', await clickSelector(pg, '.idf-bench .idf-mode', 400), '| data-mode=' + await modeOf())
    console.log(tag, 'conclusion back:', await exists(pg, '.idf-bench [data-role="conclusion"]'))

    /* 重新开始 */
    await clickSelector(pg, '.idf-bench .idf-reset', 350)
    console.log(tag, 'after reset:', (await msg()).slice(0, 34))
  })
}

;(async () => {
  await run(1280, 800, 'desk', false)
  await run(844, 390, 'm-land', true)
  console.log('QA interference-diffraction DONE')
})().catch(e => { console.error('QA FAIL', e); process.exit(1) })