/* SW 验证：注册、缓存命中、离线可用、二次访问提速 */
const puppeteer = require('puppeteer-core')
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const URL = 'http://localhost:4173/physics-lab/?exp=meltingCurve'
const sleep = ms => new Promise(r => setTimeout(r, ms))

;(async () => {
  const br = await puppeteer.launch({
    executablePath: EDGE,
    headless: 'new',
    args: ['--no-sandbox', '--ignore-certificate-errors'],
  })
  const pg = await br.newPage()
  const errs = []
  pg.on('pageerror', e => errs.push(String(e).slice(0, 80)))
  await pg.setViewport({ width: 1366, height: 768 })

  // 首访
  await pg.goto(URL, { waitUntil: 'domcontentloaded' })
  await sleep(6000)
  const first = await pg.evaluate(() => ({
    tabs: document.querySelectorAll('.scene-tab').length,
    sw: !!navigator.serviceWorker.controller,
  }))
  const t1 = Date.now()
  await pg.reload({ waitUntil: 'domcontentloaded' })
  while (Date.now() - t1 < 20000) {
    const ok = await pg.evaluate(() => document.querySelectorAll('.scene-tab').length > 1).catch(() => false)
    if (ok) break
    await sleep(200)
  }
  const reloadMs = Date.now() - t1

  await sleep(2500)
  const state = await pg.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration()
    const names = await caches.keys()
    const counts = {}
    for (const n of names) counts[n] = (await (await caches.open(n)).keys()).length
    return { scope: reg && reg.scope, controlled: !!navigator.serviceWorker.controller, caches: counts }
  })

  // 全部资源缓存命中率：断网后还能不能开
  await pg.setOfflineMode(true)
  const t2 = Date.now()
  let offlineOk = false
  try {
    await pg.reload({ waitUntil: 'domcontentloaded', timeout: 20000 })
    while (Date.now() - t2 < 15000) {
      offlineOk = await pg.evaluate(() => document.querySelectorAll('.scene-tab').length > 1).catch(() => false)
      if (offlineOk) break
      await sleep(200)
    }
  } catch (e) { offlineOk = false }
  const offlineMs = Date.now() - t2
  await pg.screenshot({ path: '_sw-offline.png' })
  await pg.setOfflineMode(false)

  // 二次进另一实验：看是否走缓存
  const t3 = Date.now()
  await pg.goto('http://localhost:4173/physics-lab/?exp=simpleCircuit', { waitUntil: 'domcontentloaded' })
  let secondOk = false
  while (Date.now() - t3 < 20000) {
    secondOk = await pg.evaluate(() => document.querySelectorAll('.scene-tab').length > 1).catch(() => false)
    if (secondOk) break
    await sleep(200)
  }
  console.log(JSON.stringify({
    first,
    reloadMs,
    state,
    offlineOk,
    offlineMs,
    secondOk,
    secondMs: Date.now() - t3,
    errs,
  }))
  await br.close()
})().catch(e => { console.error('FAIL', e); process.exit(1) })