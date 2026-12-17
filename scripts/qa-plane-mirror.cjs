/* 平面镜成像特点：Tab1 四步演示 + Tab2 自己动手 验收截图（桌面 1280×800、手机横屏 844×390）
 * 用法：node scripts/qa-plane-mirror.cjs
 */
const K = require('./qa-optics-kit.cjs')
const { sleep, clickBtn, clickSelector, clickTab, dragDesign, text, exists, withPage } = K
const EXP = 'planeMirrorImage'

async function run(w, h, tag, mobile) {
  await withPage({ w, h, mobile, exp: EXP, tag }, async (pg, { errs, overflow }) => {
    const shot = name => pg.screenshot({ path: `_pmr-${tag}-${name}.png` })

    /* ---- Tab1 四步 ---- */
    await shot('t1-s0')
    console.log(tag, 's0', await clickBtn(pg, '点燃蜡烛 A，看玻璃板后的像'))
    await sleep(2300)
    await shot('t1-s0done')

    console.log(tag, 'step2', await clickBtn(pg, '② 移动 B'))
    console.log(tag, 's1', await clickBtn(pg, '移动蜡烛 B，与像完全重合'))
    await sleep(1300)
    await shot('t1-s1mid')
    await sleep(1700)
    await shot('t1-s1done')

    console.log(tag, 'step3', await clickBtn(pg, '③ 记位置'))
    console.log(tag, 's2', await clickBtn(pg, '记录位置，比较 u 与 v'))
    await sleep(2800)
    await shot('t1-s2done')

    console.log(tag, 'step4', await clickBtn(pg, '④ 光屏检验'))
    console.log(tag, 's3', await clickBtn(pg, '把光屏移到像的位置'))
    await sleep(1500)
    await shot('t1-s3mid')
    await sleep(1800)
    await shot('t1-s3done')

    /* ---- Tab2 自己动手 ---- */
    console.log(tag, 'tab2', await clickTab(pg, 1))
    await sleep(700)
    await shot('t2-0-empty')

    const part = async key => {
      const ok = await clickSelector(pg, `.pmr-bench .pmr-part[data-part="${key}"]`, 260)
      if (!ok) throw new Error('part click failed ' + key)
    }
    const msg = () => text(pg, '.pmr-bench [data-role="status"]')
    const bench = () => pg.evaluate(() => {
      const el = document.querySelector('.pmr-bench')
      return { overflowX: el.scrollWidth - el.clientWidth, sw: el.scrollWidth, cw: el.clientWidth }
    })
    const rows = () => pg.evaluate(() => [...document.querySelectorAll('.pmr-bench tbody tr')].map(tr => tr.innerText.replace(/\s+/g, ' ').trim()))

    /* 乱序拦截 */
    await part('candleA')
    console.log(tag, 'out-of-order:', (await msg()).slice(0, 40))

    await part('paper'); await part('glass'); await part('candleA'); await part('candleB')
    await shot('t2-2-candles')
    await part('screen')
    console.log(tag, 'built:', (await msg()).slice(0, 44))
    await shot('t2-3-built')

    /* 记录按钮：未重合应禁用 */
    const recDisabled0 = await pg.evaluate(() => document.querySelector('.pmr-record').disabled)
    console.log(tag, 'rec disabled before match:', recDisabled0)

    /* 拖 B 到像的位置（u = 6 → 72 px；B 起点 3.5 cm = 42 px） */
    await dragDesign(pg, '.pmr-canvas canvas', [42, 70], [72, 70], 12)
    console.log(tag, 'match@6:', (await msg()).slice(0, 44))
    await shot('t2-4-matched')
    await clickSelector(pg, '.pmr-record')
    console.log(tag, 'rows after rec1:', await rows())

    /* 改 A 到 u = 4 cm（-48），再拖 B 到 48 */
    await dragDesign(pg, '.pmr-canvas canvas', [-72, 70], [-48, 70], 10)
    console.log(tag, 'drag A→4:', (await msg()).slice(0, 44))
    const recDisabled1 = await pg.evaluate(() => document.querySelector('.pmr-record').disabled)
    console.log(tag, 'rec disabled after A moved:', recDisabled1)
    await dragDesign(pg, '.pmr-canvas canvas', [72, 70], [48, 70], 10)
    await clickSelector(pg, '.pmr-record')
    console.log(tag, 'rows after rec2:', await rows())

    /* 改 A 到 u = 8 cm（-96），拖 B 到 96 */
    await dragDesign(pg, '.pmr-canvas canvas', [-48, 70], [-96, 70], 12)
    await dragDesign(pg, '.pmr-canvas canvas', [48, 70], [96, 70], 12)
    await clickSelector(pg, '.pmr-record')
    console.log(tag, 'rows after rec3:', await rows())
    console.log(tag, 'after 3 rec:', (await msg()).slice(0, 48))
    await shot('t2-5-verify')

    /* 拖光屏（屏面占 [190,310]，抓 (250,60)）向左移动 94 px → 屏面左边缘到 96 = 像的位置 */
    await dragDesign(pg, '.pmr-canvas canvas', [250, 60], [156, 60], 16)
    console.log(tag, 'after screen:', (await msg()).slice(0, 50))
    console.log(tag, 'conclusion shown:', await exists(pg, '.pmr-bench [data-role="conclusion"]'))
    await shot('t2-6-done')
    console.log(tag, 'bench:', JSON.stringify(await bench()))
    console.log(tag, 'overflow:', JSON.stringify(await overflow()))

    /* 重新开始 */
    await clickSelector(pg, '.pmr-reset')
    console.log(tag, 'after reset:', (await msg()).slice(0, 30))
  })
}

;(async () => {
  await run(1280, 800, 'desk', false)
  await run(844, 390, 'm-land', true)
  console.log('QA plane-mirror DONE')
})().catch(e => { console.error('QA FAIL', e); process.exit(1) })