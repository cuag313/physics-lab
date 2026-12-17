/* 测定玻璃折射率（插针法）：Tab1 四步演示 + Tab2 自己动手 验收（桌面 1280×800、手机横屏 844×390）
 * 用法：node scripts/qa-glass-refraction.cjs
 */
const K = require('./qa-optics-kit.cjs')
const { sleep, clickBtn, clickSelector, clickTab, dragDesign, text, exists, withPage } = K
const EXP = 'glassRefraction'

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

/* 设计坐标（720×480，原点居中，1 cm = 20 px）：O = (-40, -40)，P3 在 O′ 外 2.2 cm，P4 在 O′ 外 5.2 cm */
const OX = -40
const OY = -40
const HOME3 = [190, 138]
const HOME4 = [244, 138]
const rad = d => (d * Math.PI) / 180
const pinTarget = (deg, tcm) => {
  const r = Math.asin(Math.sin(rad(deg)) / 1.5)
  const o2 = [OX + 4 * Math.tan(r) * 20, OY + 80]
  return [o2[0] + tcm * 20 * Math.sin(rad(deg)), o2[1] + tcm * 20 * Math.cos(rad(deg))]
}
const p1Pos = deg => [OX - 136 * Math.sin(rad(deg)), OY - 136 * Math.cos(rad(deg))]

async function run(w, h, tag, mobile) {
  await withPage({ w, h, mobile, exp: EXP, tag }, async (pg, { overflow }) => {
    const shot = name => pg.screenshot({ path: `_glr-${tag}-${name}.png` })

    /* ---- Tab1 四步 ---- */
    await shot('t1-s0')
    console.log(tag, 'go0:', await clickBtn(pg, '让光斜射入玻璃砖'))
    await sleep(1400)
    await shot('t1-s0mid')
    await sleep(1500)
    await shot('t1-s0done')

    console.log(tag, 'step2:', await clickStep(pg, 1))
    console.log(tag, 'go1:', await clickBtn(pg, '看光从下表面射出'))
    await sleep(1500)
    await shot('t1-s1mid')
    await sleep(2200)
    await shot('t1-s1done')

    console.log(tag, 'step3:', await clickStep(pg, 2))
    console.log(tag, 'go2:', await clickBtn(pg, '用插针法确定入射光'))
    await sleep(1300)
    await shot('t1-s2mid')
    await sleep(2000)
    await shot('t1-s2done')

    console.log(tag, 'step4:', await clickStep(pg, 3))
    console.log(tag, 'go3:', await clickBtn(pg, '算三组 sin i / sin r'))
    await sleep(1200)
    await shot('t1-s3mid')
    await sleep(1900)
    await shot('t1-s3done')

    /* ---- Tab2 自己动手 ---- */
    console.log(tag, 'tab2:', await clickTab(pg, 1))
    await sleep(700)
    await shot('t2-0-empty')

    const part = async key => {
      const ok = await clickSelector(pg, `.glr-bench .glr-part[data-part="${key}"]`, 240)
      if (!ok) throw new Error('part click failed ' + key)
    }
    const msg = () => text(pg, '.glr-bench [data-role="status"]')
    const rows = () => pg.evaluate(() => [...document.querySelectorAll('.glr-bench tbody tr')].map(tr => tr.innerText.replace(/\s+/g, ' ').trim()))
    const existsSel = sel => exists(pg, `.glr-bench ${sel}`)
    const disabled = async sel => pg.evaluate(s => {
      const b = document.querySelector(s)
      return b ? b.disabled : null
    }, `.glr-bench ${sel}`)
    const bench = () => pg.evaluate(() => {
      const el = document.querySelector('.glr-bench')
      return { overflowX: el.scrollWidth - el.clientWidth, sw: el.scrollWidth, cw: el.clientWidth }
    })
    const CV = '.glr-canvas canvas'

    /* 乱序拦截 */
    await part('slab')
    console.log(tag, 'out-of-order:', (await msg()).slice(0, 46))

    await part('paper'); await part('slab'); await part('pins')
    await shot('t2-1-three')
    await part('protractor')
    console.log(tag, 'built:', (await msg()).slice(0, 60))
    await shot('t2-2-sight30')

    /* 拖动 P1 改入射角：30° → 45° → 再拖回 30° */
    await dragDesign(pg, CV, p1Pos(30), p1Pos(45), 10)
    console.log(tag, 'P1→45:', (await msg()).slice(0, 40))
    await shot('t2-3-i45')
    await dragDesign(pg, CV, p1Pos(45), p1Pos(30), 10)
    console.log(tag, 'P1→30:', (await msg()).slice(0, 40))

    /* P3 乱插（偏离出射光线）不吸附、回原位 */
    await dragDesign(pg, CV, HOME3, [120, 40], 10)
    console.log(tag, 'P3 wrong drop:', (await msg()).slice(0, 60))
    console.log(tag, 'remove btn yet:', await existsSel('.glr-remove'))

    /* 正确插针：P3 挡住像、P4 在 P3 外侧 */
    await dragDesign(pg, CV, HOME3, pinTarget(30, 2.2), 12)
    console.log(tag, 'P3 ok:', (await msg()).slice(0, 44))
    await dragDesign(pg, CV, HOME4, pinTarget(30, 5.2), 12)
    console.log(tag, 'P4 ok:', (await msg()).slice(0, 60))
    console.log(tag, 'remove btn exists:', await existsSel('.glr-remove'))
    await shot('t2-4-pins-ok')

    /* 移去玻璃砖 → 连线、量角、记录第 1 组 */
    await clickSelector(pg, '.glr-bench .glr-remove')
    await sleep(300)
    console.log(tag, 'removed:', (await msg()).slice(0, 56))
    console.log(tag, 'record disabled before?:', await disabled('.glr-record'))
    await shot('t2-5-uncovered-30')
    await clickSelector(pg, '.glr-bench .glr-record')
    console.log(tag, 'rows after rec1:', await rows())
    console.log(tag, 'again btn exists:', await existsSel('.glr-again'))

    /* 再做一组：i = 45° */
    await clickSelector(pg, '.glr-bench .glr-again')
    await sleep(300)
    console.log(tag, 'again msg:', (await msg()).slice(0, 46))
    await dragDesign(pg, CV, HOME3, pinTarget(45, 2.2), 12)
    await dragDesign(pg, CV, HOME4, pinTarget(45, 5.2), 12)
    await shot('t2-6-pins-45')
    await clickSelector(pg, '.glr-bench .glr-remove')
    await sleep(300)
    await shot('t2-7-uncovered-45')
    await clickSelector(pg, '.glr-bench .glr-record')
    console.log(tag, 'rows after rec2:', await rows())

    /* 再做一组：i = 60° → 完成 */
    await clickSelector(pg, '.glr-bench .glr-again')
    await sleep(300)
    await dragDesign(pg, CV, HOME3, pinTarget(60, 2.2), 12)
    await dragDesign(pg, CV, HOME4, pinTarget(60, 5.2), 12)
    await clickSelector(pg, '.glr-bench .glr-remove')
    await sleep(300)
    await clickSelector(pg, '.glr-bench .glr-record')
    console.log(tag, 'rows after rec3:', await rows())
    console.log(tag, 'after 3 rec:', (await msg()).slice(0, 50))
    console.log(tag, 'conclusion shown:', await existsSel('[data-role="conclusion"]'))
    await shot('t2-8-done')
    console.log(tag, 'bench:', JSON.stringify(await bench()))
    console.log(tag, 'overflow:', JSON.stringify(await overflow()))

    /* 重新开始 */
    await clickSelector(pg, '.glr-bench .glr-reset')
    console.log(tag, 'after reset:', (await msg()).slice(0, 34))
  })
}

;(async () => {
  await run(1280, 800, 'desk', false)
  await run(844, 390, 'm-land', true)
  console.log('QA glass-refraction DONE')
})().catch(e => { console.error('QA FAIL', e); process.exit(1) })