/* 三棱镜色散：Tab1 四步演示 + Tab2 自己动手 验收（桌面 1280×800、手机横屏 844×390）
 * 用法：node scripts/qa-prism-dispersion.cjs
 */
const K = require('./qa-optics-kit.cjs')
const { sleep, clickBtn, clickSelector, clickTab, dragDesign, clickDesign, text, exists, withPage } = K
const EXP = 'prismDispersion'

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

/* 设计坐标（720×480，原点居中）：三棱镜重心 (−70, −30)，按住棱镜内一点绕重心拖动 = 绕重心转动 */
const C = [-70, -30]
const START = [-70, -16]
const endAt = da => {
  const a = Math.PI / 2 + (da * Math.PI) / 180
  return [C[0] + 26 * Math.cos(a), C[1] + 26 * Math.sin(a)]
}
const KNOB = [-267.3, 35.3]

async function run(w, h, tag, mobile) {
  await withPage({ w, h, mobile, exp: EXP, tag }, async (pg, { overflow }) => {
    const shot = name => pg.screenshot({ path: `_pds-${tag}-${name}.png` })

    /* ---- Tab1 四步 ---- */
    console.log(tag, 'go0:', await clickBtn(pg, '让白光射入三棱镜'))
    await sleep(1400)
    await shot('t1-s0mid')
    await sleep(1500)
    await shot('t1-s0done')

    console.log(tag, 'step2:', await clickStep(pg, 1))
    console.log(tag, 'go1:', await clickBtn(pg, '看不同色光偏折程度不同'))
    await sleep(1500)
    await shot('t1-s1mid')
    await sleep(2100)
    await shot('t1-s1done')

    console.log(tag, 'step3:', await clickStep(pg, 2))
    console.log(tag, 'go2:', await clickBtn(pg, '让七色光从右斜面射出'))
    await sleep(1400)
    await shot('t1-s2mid')
    await sleep(2300)
    await shot('t1-s2done')

    console.log(tag, 'step4:', await clickStep(pg, 3))
    console.log(tag, 'go3:', await clickBtn(pg, '看偏折角表'))
    await sleep(1400)
    await shot('t1-s3mid')
    await sleep(1800)
    await shot('t1-s3done')

    /* ---- Tab2 自己动手 ---- */
    console.log(tag, 'tab2:', await clickTab(pg, 1))
    await sleep(700)
    await shot('t2-0-empty')

    const part = async key => {
      const ok = await clickSelector(pg, `.pds-bench .pds-part[data-part="${key}"]`, 240)
      if (!ok) throw new Error('part click failed ' + key)
    }
    const msg = () => text(pg, '.pds-bench [data-role="status"]')
    const rows = () => pg.evaluate(() => [...document.querySelectorAll('.pds-bench tbody tr')].map(tr => tr.innerText.replace(/\s+/g, ' ').trim()))
    const disabled = async sel => pg.evaluate(s => {
      const b = document.querySelector(s)
      return b ? b.disabled : null
    }, `.pds-bench ${sel}`)
    const swOn = () => pg.evaluate(() => document.querySelector('.pds-bench .pds-switch')?.dataset.on || '')
    const bench = () => pg.evaluate(() => {
      const el = document.querySelector('.pds-bench')
      return { overflowX: el.scrollWidth - el.clientWidth }
    })
    const CV = '.pds-canvas canvas'

    /* 乱序拦截 */
    await part('prism')
    console.log(tag, 'out-of-order:', (await msg()).slice(0, 46))
    await part('paper'); await part('prism'); await part('source')
    await shot('t2-1-three')
    await part('screen')
    console.log(tag, 'built:', (await msg()).slice(0, 74))
    console.log(tag, 'record disabled (light off):', await disabled('.pds-record'))
    await shot('t2-2-off')

    /* 光源开关：开（右侧按钮） */
    console.log(tag, 'switch on:', await clickSelector(pg, '.pds-bench .pds-switch', 450))
    console.log(tag, 'after on:', (await msg()).slice(0, 84), '| data-on=' + await swOn())
    await shot('t2-3-on-i50')
    console.log(tag, 'record disabled (on, i=50):', await disabled('.pds-record'))
    await clickSelector(pg, '.pds-bench .pds-record', 350)
    console.log(tag, 'rows after r1:', await rows())

    /* 画布上开关按钮：关 → 读数 — / 记录禁用；再点开 */
    await clickDesign(pg, CV, KNOB[0], KNOB[1])
    console.log(tag, 'canvas knob off → data-on=' + await swOn(), '| msg:', (await msg()).slice(0, 40))
    console.log(tag, 'record disabled (off):', await disabled('.pds-record'))
    await shot('t2-4-off-again')
    await clickDesign(pg, CV, KNOB[0], KNOB[1])
    console.log(tag, 'canvas knob on → data-on=' + await swOn(), '| msg:', (await msg()).slice(0, 48))

    /* 拖三棱镜转动：0 → +8（i₁≈58°）→ 记 r2；转回 0（已记 → 禁用）；→ −8（i₁≈42°）→ 记 r3 → done */
    await dragDesign(pg, CV, START, endAt(8), 12)
    console.log(tag, 'rot→+8:', (await msg()).slice(0, 78))
    console.log(tag, 'record disabled (i=58 new):', await disabled('.pds-record'))
    await shot('t2-5-r8')
    await clickSelector(pg, '.pds-bench .pds-record', 350)
    console.log(tag, 'rows after r2:', await rows())

    await dragDesign(pg, CV, START, endAt(-8), 12)
    console.log(tag, 'rot→0 again:', (await msg()).slice(0, 78))
    console.log(tag, 'record disabled (dup angle):', await disabled('.pds-record'))
    await shot('t2-6-dup')

    await dragDesign(pg, CV, START, endAt(-8), 12)
    console.log(tag, 'rot→−8:', (await msg()).slice(0, 78))
    console.log(tag, 'record disabled (i=42 new):', await disabled('.pds-record'))
    await shot('t2-7-m8')
    await clickSelector(pg, '.pds-bench .pds-record', 350)
    console.log(tag, 'rows after r3:', await rows())
    console.log(tag, 'after 3 rec:', (await msg()).slice(0, 56))
    console.log(tag, 'conclusion shown:', await exists(pg, '.pds-bench [data-role="conclusion"]'))
    await shot('t2-8-done')
    console.log(tag, 'bench:', JSON.stringify(await bench()))
    console.log(tag, 'overflow:', JSON.stringify(await overflow()))

    /* 重新开始 */
    await clickSelector(pg, '.pds-bench .pds-reset', 350)
    console.log(tag, 'after reset:', (await msg()).slice(0, 34))
  })
}

;(async () => {
  await run(1280, 800, 'desk', false)
  await run(844, 390, 'm-land', true)
  console.log('QA prism-dispersion DONE')
})().catch(e => { console.error('QA FAIL', e); process.exit(1) })