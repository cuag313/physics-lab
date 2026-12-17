/* 光的全反射（临界角）：Tab1 四步演示 + Tab2 自己动手 验收（桌面 1280×800、手机横屏 844×390）
 * 用法：node scripts/qa-total-internal-reflection.cjs
 */
const K = require('./qa-optics-kit.cjs')
const { sleep, clickBtn, clickSelector, clickTab, dragDesign, text, exists, withPage } = K
const EXP = 'totalInternalReflection'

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

/* 设计坐标（720×480，原点居中）：激光笔中心在半径 134 px 处，i 从 +x 法线起逆时针 */
const laserPos = deg => [134 * Math.cos((deg * Math.PI) / 180), -134 * Math.sin((deg * Math.PI) / 180)]

async function run(w, h, tag, mobile) {
  await withPage({ w, h, mobile, exp: EXP, tag }, async (pg, { overflow }) => {
    const shot = name => pg.screenshot({ path: `_tir-${tag}-${name}.png` })

    /* ---- Tab1 四步 ---- */
    console.log(tag, 'go0:', await clickBtn(pg, '让光从玻璃射向空气'))
    await sleep(1400)
    await shot('t1-s0mid')
    await sleep(1600)
    await shot('t1-s0done')

    console.log(tag, 'step2:', await clickStep(pg, 1))
    console.log(tag, 'go1:', await clickBtn(pg, '增大入射角：30'))
    await sleep(1500)
    await shot('t1-s1mid')
    await sleep(2300)
    await shot('t1-s1done')

    console.log(tag, 'step3:', await clickStep(pg, 2))
    console.log(tag, 'go2:', await clickBtn(pg, '继续增大到临界角'))
    await sleep(1400)
    await shot('t1-s2mid')
    await sleep(1200)
    await shot('t1-s2b')
    await sleep(1200)
    await shot('t1-s2done')

    console.log(tag, 'step4:', await clickStep(pg, 3))
    console.log(tag, 'go3:', await clickBtn(pg, '看 sin C = 1/n'))
    await sleep(1400)
    await shot('t1-s3mid')
    await sleep(1900)
    await shot('t1-s3done')

    /* ---- Tab2 自己动手 ---- */
    console.log(tag, 'tab2:', await clickTab(pg, 1))
    await sleep(700)
    await shot('t2-0-empty')

    const part = async key => {
      const ok = await clickSelector(pg, `.tir-bench .tir-part[data-part="${key}"]`, 240)
      if (!ok) throw new Error('part click failed ' + key)
    }
    const msg = () => text(pg, '.tir-bench [data-role="status"]')
    const rows = () => pg.evaluate(() => [...document.querySelectorAll('.tir-bench tbody tr')].map(tr => tr.innerText.replace(/\s+/g, ' ').trim()))
    const disabled = async sel => pg.evaluate(s => {
      const b = document.querySelector(s)
      return b ? b.disabled : null
    }, `.tir-bench ${sel}`)
    const bench = () => pg.evaluate(() => {
      const el = document.querySelector('.tir-bench')
      return { overflowX: el.scrollWidth - el.clientWidth }
    })
    const CV = '.tir-canvas canvas'

    /* 乱序拦截 */
    await part('glass')
    console.log(tag, 'out-of-order:', (await msg()).slice(0, 46))
    await part('stand'); await part('disc'); await part('glass')
    await shot('t2-1-three')
    await part('laser')
    console.log(tag, 'built:', (await msg()).slice(0, 70))
    console.log(tag, 'record disabled (laser off):', await disabled('.tir-record'))
    await shot('t2-2-off')

    /* 激光笔开关：开 */
    console.log(tag, 'switch on:', await clickSelector(pg, '.tir-bench .tir-switch', 400))
    console.log(tag, 'after on:', (await msg()).slice(0, 80))
    await shot('t2-3-on30')
    console.log(tag, 'record disabled (on, i=30):', await disabled('.tir-record'))
    await clickSelector(pg, '.tir-bench .tir-record', 350)
    console.log(tag, 'rows after r1:', await rows())

    /* 关掉开关：光束消失、记录禁用 */
    await clickSelector(pg, '.tir-bench .tir-switch', 400)
    console.log(tag, 'after off:', (await msg()).slice(0, 40))
    console.log(tag, 'record disabled (off):', await disabled('.tir-record'))
    await shot('t2-4-off')
    await clickSelector(pg, '.tir-bench .tir-switch', 400)
    console.log(tag, 'switch on again:', (await msg()).slice(0, 46))

    /* 拖激光笔：30° → 40°（仍是折射+反射，已记过 → 禁用）→ 42°（自动吸附到精确临界角 C = 41.81°，r = 90° 沿界面）→ 60°（全反射） */
    await dragDesign(pg, CV, laserPos(30), laserPos(40), 12)
    console.log(tag, 'drag→40:', (await msg()).slice(0, 66))
    console.log(tag, 'record disabled (dup kind):', await disabled('.tir-record'))
    await shot('t2-5-i40')

    await dragDesign(pg, CV, laserPos(40), laserPos(42), 14)
    const m42 = await msg()
    console.log(tag, 'drag→42 (snap C):', m42.slice(0, 110))
    console.log(tag, 'exact critical shown:', /临界角/.test(m42) && /r = 90/.test(m42) && /沿界面/.test(m42))
    console.log(tag, 'at-c marker:', await pg.evaluate(() => document.querySelector('.tir-bench .tir-crit')?.dataset.atC || ''))
    console.log(tag, 'record disabled (at C):', await disabled('.tir-record'))
    await shot('t2-6-crit')
    await clickSelector(pg, '.tir-bench .tir-record', 350)
    console.log(tag, 'rows after r2:', await rows())

    /* 临界角状态下拖到 60°：夹缝区（43° 起）应为全反射 */
    await dragDesign(pg, CV, [134 * Math.cos(41.810314895778596 * Math.PI / 180), -134 * Math.sin(41.810314895778596 * Math.PI / 180)], laserPos(60), 14)
    console.log(tag, 'drag→60:', (await msg()).slice(0, 70))
    await shot('t2-7-i60')
    await clickSelector(pg, '.tir-bench .tir-record', 350)
    console.log(tag, 'rows after r3:', await rows())
    console.log(tag, 'after 3 rec:', (await msg()).slice(0, 50))
    console.log(tag, 'conclusion shown:', await exists(pg, '.tir-bench [data-role="conclusion"]'))
    await shot('t2-8-done')

    /* 完成阶段点「调到临界角」按钮：仍能显示恰好临界角 C 的状态（r = 90° 沿界面） */
    console.log(tag, 'crit btn (done):', await clickSelector(pg, '.tir-bench .tir-crit', 400))
    const mDoneC = await msg()
    console.log(tag, 'done → crit msg:', mDoneC.slice(0, 96))
    console.log(tag, 'crit btn at-c after click:', await pg.evaluate(() => document.querySelector('.tir-bench .tir-crit')?.dataset.atC || ''))
    await shot('t2-9-done-crit')
    console.log(tag, 'bench:', JSON.stringify(await bench()))
    console.log(tag, 'overflow:', JSON.stringify(await overflow()))

    /* 重新开始 */
    await clickSelector(pg, '.tir-bench .tir-reset', 350)
    console.log(tag, 'after reset:', (await msg()).slice(0, 34))
  })
}

;(async () => {
  await run(1280, 800, 'desk', false)
  await run(844, 390, 'm-land', true)
  console.log('QA total-internal-reflection DONE')
})().catch(e => { console.error('QA FAIL', e); process.exit(1) })