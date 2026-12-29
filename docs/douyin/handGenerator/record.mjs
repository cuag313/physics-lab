/**
 * 《一个实验看懂物理》录屏采集脚本（通用骨架，本期：01 handGenerator 手摇发电机）
 *
 * 干什么：用无头 Chrome 打开站点 Tab1，自动点 ①→④ 四步按钮 + 「▶ 演示」，按 ~12 fps 连续截帧到
 *         `<OUT>/frames/f_00001.jpg …`，并把每段对应的帧区间写进 `<OUT>/segments.json`，
 *         供 ffmpeg 直接按帧号切段嵌进 9:16 模板（分镜见同目录《01-脚本与分镜.md》）。
 * 为什么截帧而不是录屏：无头环境没有系统录屏权限；截帧每帧都是真实页面渲染（数值、动画与站内一致），
 *         帧号确定，剪辑能对准「切换瞬间」。
 *
 * 用法（在 D:/PythonProject/physics-lab 下）：
 *   npm run build && node docs/douyin/handGenerator/record.mjs      # 默认：脚本内起静态服务喂 dist（不依赖 dev server）
 *   BASE=http://localhost:5173/physics-lab/ node docs/douyin/handGenerator/record.mjs   # 或指向你手动起的 dev / 线上
 *   $env:SCALE=0.15; node docs/douyin/handGenerator/record.mjs   # 冒烟：各段只录 15% 时长
 * 可选环境变量：
 *   BASE   不填 = 用仓内 dist/ 起一个仅本机 127.0.0.1:4790 的静态服务（改动代码后务必先 build）
 *   OUT    默认 .douyin-tmp/handGenerator              （采集产物目录，用完删）
 *   FPS    默认 12
 *   SCALE  默认 1（各段时长倍率）
 *   CHROME 默认本机 puppeteer 缓存里的 Chrome 路径
 */
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import puppeteer from 'puppeteer-core'

let BASE = process.env.BASE || ''
const OUT = path.resolve(process.env.OUT || '.douyin-tmp/handGenerator')
const FPS = Number(process.env.FPS || 12)
const SCALE = Number(process.env.SCALE || 1)
const CHROME = process.env.CHROME || 'C:/Users/think/.cache/puppeteer/chrome/win64-152.0.7977.42/chrome-win64/chrome.exe'
const FRAMES = path.join(OUT, 'frames')
fs.mkdirSync(FRAMES, { recursive: true })

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const ms2s = (ms) => (ms / 1000).toFixed(1)

/* 没给 BASE 就自己起一个静态服务喂 dist/ —— 避免依赖必须另开终端挂 dev server */
let server = null
if (!BASE) {
  const root = path.resolve('dist')
  if (!fs.existsSync(path.join(root, 'index.html'))) { console.error('缺 dist/，请先 npm run build'); process.exit(1) }
  const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.ico': 'image/x-icon' }
  server = http.createServer((req, res) => {
    let p = decodeURIComponent((req.url || '/').split('?')[0]).replace(/^\/physics-lab/, '')
    if (!p || p === '/') p = '/index.html'
    let f = path.join(root, p)
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(root, 'index.html')   // 深链回退到 index
    res.writeHead(200, { 'content-type': mime[path.extname(f).toLowerCase()] || 'application/octet-stream' })
    fs.createReadStream(f).pipe(res)
  })
  await new Promise((r) => server.listen(4790, '127.0.0.1', r))
  BASE = 'http://127.0.0.1:4790/physics-lab/'
  console.log('静态服务（dist）→', BASE)
}

/* 四段：与分镜表一一对应（steps 按钮的 data-step 从 0 起，即 ①=0 … ④=3）
   ms 是「点 ▶ 演示」后站内自动演示的时长（DUR = [8.6, 9.8, 10.4, 11.0] s，各留 0.5~1 s 余量） */
const SEGMENTS = [
  { name: 's1-structure', step: 0, ms: 9200, note: '① 认识器材与结构：飞轮→皮带→磁极→线圈→接线柱 依次高亮' },
  { name: 's2-ac', step: 1, ms: 10400, note: '② 交变电流：灵敏电流计指针以 0 为中心左右摆（hook 从这里取前 3 s）' },
  { name: 's3-speed', step: 2, ms: 11000, note: '③ 转速·亮度：2→4→6 r/s，灯逐级变亮 + 记录表逐行揭示' },
  { name: 's4-led', step: 3, ms: 11800, note: '④ 交/直流：两 LED 交替亮 → 5.4 s 自动换直流款 → 只剩一只亮' },
]

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: 'new',
  args: ['--no-sandbox', '--hide-scrollbars', '--force-device-scale-factor=1'],
})
const page = await browser.newPage()
/* 录屏用 1920×1080：空间够大，Tab1 右侧六栏与画布同屏，后面裁 16:9 嵌竖屏不会放大发虚 */
await page.setViewport({ width: 1920, height: 1080 })
/* 不用 networkidle0：页面有 SW/埋点长连接，永远等不到 idle */
await page.goto(`${BASE}?exp=handGenerator&tab=1&t=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 90000 })
await page.waitForSelector('button[data-act="primary"]', { timeout: 90000 })
await sleep(1800)   // 等场景首帧、字体就绪

let n = 0
const segments = {}
const shot = async () => {
  n += 1
  await page.screenshot({ path: path.join(FRAMES, `f_${String(n).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 92 })
}
/** 在一段时间里按 FPS 连续截帧 */
const capture = async (ms) => {
  const t0 = Date.now()
  const gap = 1000 / FPS
  let next = t0
  while (true) {
    await shot()
    next += gap
    const wait = next - Date.now()
    if (wait > 0) await sleep(wait)
    if (Date.now() - t0 >= ms) break
  }
  return Date.now() - t0
}

const click = async (sel) => {
  await page.evaluate((s) => { const el = document.querySelector(s); if (!el) throw new Error('找不到 ' + s); el.click() }, sel)
}

/* 每段记录：帧区间 + 该段真实录制用时（ms）+ 实测 fps；合成时每段用各自的 -framerate（各段相等，取全片均值即可） */
for (const seg of SEGMENTS) {
  await click(`button[data-step="${seg.step}"]`)
  await sleep(160)                      // 等 chooseStep 重置动画到 t=0
  await click('button[data-act="primary"]')
  const start = n
  const used = await capture(seg.ms * SCALE)
  await sleep(120)
  const frames = n - start
  segments[seg.name] = { start: start + 1, end: n, frames, ms: used, fps: +(frames / used * 1000).toFixed(2), note: seg.note }
  console.log(`✓ ${seg.name}: 帧 ${start + 1}→${n}（${ms2s(used)} s，实测 ${segments[seg.name].fps} fps）`)
}

/* 可选：Tab2「自己动手」与 Tab1 全景（片尾引导卡用），找不到按钮就跳过 */
try {
  const tabs = await page.evaluate(() => [...document.querySelectorAll('button')].map((b) => b.textContent.trim()))
  const idx2 = tabs.findIndex((t) => /自己动手/.test(t))
  if (idx2 >= 0) {
    await page.evaluate((i) => [...document.querySelectorAll('button')][i].click(), idx2)
    await sleep(1200)
    let start = n
    let used = await capture(2600 * SCALE)
    let frames = n - start
    segments['s5-tab2'] = { start: start + 1, end: n, frames, ms: used, fps: +(frames / used * 1000).toFixed(2), note: 'Tab2 自己动手（片尾「你也可以搭一遍」镜头）' }
    console.log(`✓ s5-tab2: 帧 ${start + 1}→${n}（${ms2s(used)} s，实测 ${segments['s5-tab2'].fps} fps）`)
    const idx1 = tabs.findIndex((t) => /实验演示/.test(t))
    if (idx1 >= 0) {
      await page.evaluate((i) => [...document.querySelectorAll('button')][i].click(), idx1)
      await sleep(900)
      start = n
      used = await capture(2200 * SCALE)
      frames = n - start
      segments['s6-full'] = { start: start + 1, end: n, frames, ms: used, fps: +(frames / used * 1000).toFixed(2), note: 'Tab1 全景（片尾引导卡底图）' }
      console.log(`✓ s6-full: 帧 ${start + 1}→${n}（${ms2s(used)} s，实测 ${segments['s6-full'].fps} fps）`)
    }
  }
} catch (e) { console.log('Tab2/全景 跳过:', e.message) }

const all = Object.values(segments)
const avgFps = +(all.reduce((s, x) => s + x.frames, 0) / all.reduce((s, x) => s + x.ms, 0) * 1000).toFixed(2)
const info = { base: BASE, fpsSetting: FPS, fpsMeasured: avgFps, scale: SCALE, total: n, segments }
fs.writeFileSync(path.join(OUT, 'segments.json'), JSON.stringify(info, null, 1))
console.log(`\n共 ${n} 帧（平均实测 ${avgFps} fps）→ ${FRAMES}`)
console.log(`帧区间表 → ${path.join(OUT, 'segments.json')}`)
console.log(`合成提示：每段按帧区间抽成片段，-framerate 用 ${avgFps}，例：`)
for (const [k, v] of Object.entries(segments)) {
  console.log(`  ffmpeg -y -framerate ${avgFps} -start_number ${v.start} -i ${path.relative(process.cwd(), FRAMES).replace(/\\/g, '/')}/f_%05d.jpg -frames:v ${v.frames} -vf "scale=1080:608:force_original_aspect_ratio=decrease,pad=1080:608:(ow-iw)/2:(oh-ih)/2" out/${k}.mp4`)
}
await browser.close()
if (server) server.close()