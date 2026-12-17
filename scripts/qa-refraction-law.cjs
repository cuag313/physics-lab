/* 光的折射定律：Tab1 四步演示 + Tab2 自己动手 验收（桌面 1280×800、手机横屏 844×390）
 * 用法：node scripts/qa-refraction-law.cjs
 */
const K = require('./qa-optics-kit.cjs')
const { sleep, clickBtn, clickSelector, clickTab, dragDesign, text, exists, withPage } = K
const EXP = 'refractionLaw'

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

/* 设计坐标（720×480，原点居中）：盘心 O = (0, 26)，激光笔上半径 150 px 处取点拖拽 */
const penPt = deg => {
  const a = (deg * Math.PI) / 180
  return [-Math.sin(a) * 150, 26 - Math.cos(a) * 150]
}

async function run(w, h, tag, mobile) {
  await withPage({ w, h, mobile, exp: EXP, tag }, async (pg, { overflow }) => {
    const shot = name => pg.screenshot({ path: `_rfr-${tag}-${name}.png` })

    /* ---- Tab1 四步 ---- */
    await shot('t1-s0')
    console.log(tag, 'go0:', await clickBtn(pg, '让激光斜射入玻璃'))
    await sleep(1500)
    await shot('t1-s0mid')
    await sleep(1800)
    await shot('t1-s0done')

    console.log(tag, 'step2:', await clickStep(pg, 1))
    console.log(tag, 'go1:', await clickBtn(pg, '增大入射角：20°'))
    await sleep(1300)
    await shot('t1-s1a')
    await sleep(1300)
    await shot('t1-s1b')
    await sleep(2000)
    await shot('t1-s1done')

    console.log(tag, 'step3:', await clickStep(pg, 2))
    console.log(tag, 'go2:', await clickBtn(pg, '让光垂直射到界面'))
    await sleep(1200)
    await shot('t1-s2mid')
    await sleep(2200)
    await shot('t1-s2done')

    console.log(tag, 'step4:', await clickStep(pg, 3))
    console.log(tag, 'go3:', await clickBtn(pg, '算一算 sin i / sin r'))
    await sleep(1300)
    await shot('t1-s3a')
    await sleep(2700)
    await shot('t1-s3done')

    /* ---- Tab2 自己动手 ---- */
    console.log(tag, 'tab2:', await clickTab(pg, 1))
    await sleep(700)
    await shot('t2-0-empty')

    const part = async key => {
      const ok = await clickSelector(pg, `.rfr-bench .rfr-part[data-part="${key}"]`, 240)
      if (!ok) throw new Error('part click failed ' + key)
    }
    const msg = () => text(pg, '.rfr-bench [data-role="status"]')
    const rows = () => pg.evaluate(() => [...document.querySelectorAll('.rfr-bench tbody tr')].map(tr => tr.innerText.replace(/\s+/g, ' ').trim()))
    const btn = sel => pg.evaluate(s => {
      const b = document.querySelector(s)
      return b ? { disabled: b.disabled, label: b.innerText.trim(), on: b.getAttribute('data-on') } : null
    }, sel)
    const bench = () => pg.evaluate(() => {
      const el = document.querySelector('.rfr-bench')
      return { overflowX: el.scrollWidth - el.clientWidth, sw: el.scrollWidth, cw: el.clientWidth }
    })
    const CV = '.rfr-canvas canvas'

    /* 乱序拦截 */
    await part('glass')
    console.log(tag, 'out-of-order:', (await msg()).slice(0, 46))

    await part('stand'); await part('disc'); await part('glass')
    await shot('t2-1-three')
    await part('laser')
    console.log(tag, 'built:', (await msg()).slice(0, 60))
    console.log(tag, 'switch off:', JSON.stringify(await btn('.rfr-bench .rfr-switch')))
    console.log(tag, 'record btn exists before switch:', await exists(pg, '.rfr-bench .rfr-record'))
    await shot('t2-2-off')

    /* 开激光笔 */
    await clickSelector(pg, '.rfr-bench .rfr-switch')
    await sleep(300)
    console.log(tag, 'switch on:', JSON.stringify(await btn('.rfr-bench .rfr-switch')))
    console.log(tag, 'record btn after on:', JSON.stringify(await btn('.rfr-bench .rfr-record')))
    await shot('t2-3-on30')

    /* 关掉再开：开关必须真的起作用（关 → 光束消失、记录禁用） */
    await clickSelector(pg, '.rfr-bench .rfr-switch')
    await sleep(250)
    console.log(tag, 'off again → record:', JSON.stringify(await btn('.rfr-bench .rfr-record')), '| msg:', (await msg()).slice(-24))
    await shot('t2-3b-off')
    await clickSelector(pg, '.rfr-bench .rfr-switch')
    await sleep(250)

    /* i = 30 → 45 记录第 1 组 */
    await dragDesign(pg, CV, penPt(30), penPt(45), 10)
    console.log(tag, 'i→45:', (await msg()).slice(0, 66))
    console.log(tag, 'rec btn i=45:', JSON.stringify(await btn('.rfr-bench .rfr-record')))
    await shot('t2-4-i45')
    await clickSelector(pg, '.rfr-bench .rfr-record')
    console.log(tag, 'rows after rec1:', await rows())
    console.log(tag, 'rec disabled same i:', (await btn('.rfr-bench .rfr-record')).disabled)

    /* i = 45 → 60 记录第 2 组 */
    await dragDesign(pg, CV, penPt(45), penPt(60), 10)
    await clickSelector(pg, '.rfr-bench .rfr-record')
    console.log(tag, 'rows after rec2:', await rows())

    /* i = 60 → 20 记录第 3 组 → special（还差垂直入射） */
    await dragDesign(pg, CV, penPt(60), penPt(20), 10)
    await clickSelector(pg, '.rfr-bench .rfr-record')
    console.log(tag, 'rows after rec3:', await rows())
    console.log(tag, 'after 3 rec:', (await msg()).slice(0, 70))
    console.log(tag, 'conclusion yet:', await exists(pg, '.rfr-bench [data-role="conclusion"]'))
    await shot('t2-5-special')

    /* i = 20 → 0 垂直入射 → done */
    await dragDesign(pg, CV, penPt(20), penPt(0), 10)
    console.log(tag, 'at i=0:', (await msg()).slice(0, 70))
    console.log(tag, 'conclusion shown:', await exists(pg, '.rfr-bench [data-role="conclusion"]'))
    await shot('t2-6-done')
    console.log(tag, 'bench:', JSON.stringify(await bench()))
    console.log(tag, 'overflow:', JSON.stringify(await overflow()))

    /* 重新开始 */
    await clickSelector(pg, '.rfr-bench .rfr-reset')
    console.log(tag, 'after reset:', (await msg()).slice(0, 34))
  })
}

;(async () => {
  await run(1280, 800, 'desk', false)
  await run(844, 390, 'm-land', true)
  console.log('QA refraction-law DONE')
})().catch(e => { console.error('QA FAIL', e); process.exit(1) })