/**
 * NbRelativityLab.jsx — Tab2「自己动手」：高速光钟实验台（狭义相对论 · 时间膨胀）
 *
 * 右侧器材台 4 件器材按顺序装配（1:1 实物还原示意）：
 *   ① 脉冲激光源（He–Ne 632.8 nm）→ ② 光钟舱（真空腔 + 上下高反镜，镜距 h = 0.5 / 1.0 / 2.0 m）
 *   ③ 高速电磁导轨（v = 0–0.99c 可调）→ ④ 双通道光电计时仪（A：舱内钟 τ；B：地面钟 t）
 *
 * 物理口径：
 *   γ = 1/√(1−β²)；固有时 Δτ₀ = 2h/c（舱内钟，最短）；地面钟 Δt = γΔτ₀（时间膨胀）。
 *   画面慢动示意：屏幕光速恒为 130 px/s，舱内 1 个光钟周期放慢为 0.8×h 秒（h 单位 m），
 *   计时仪读数是按 h、β 精确计算的纳秒值（c = 299 792 458 m/s）。
 *   一个完整运行 = n 个光钟周期（n = 1–4，屏幕时长 T = 0.8·h·γ·n ≈ 2–5.7 s，β=0.99/h=2 时为 11.3 s）。
 */
import { useEffect, useRef, useState } from 'react'
import { C, gammaOf } from './relativityModel'

const FONT = '"PingFang SC","HarmonyOS Sans SC","Microsoft YaHei",system-ui,sans-serif'
const MONO = '"Consolas","Menlo","SFMono-Regular",monospace'

/* ---------------- 布局（设计坐标 720×480，原点居中） ---------------- */
const CHART = { x: -344, y: -180, w: 392, h: 84 }
const READ = { x: 58, y: -180, w: 286, h: 84 }
const CHART_BOX = { x0: CHART.x + 30, x1: CHART.x + CHART.w - 10, y0: CHART.y + 20, y1: CHART.y + CHART.h - 16 }
const GMAX = 24
const MAT = { x0: -338, x1: 338, y0: -92, y1: 98 }
const TIMER = { x: 164, y: -64, w: 170, h: 148 }

/* ---------------- 器材 ---------------- */
const ORDER = ['laser', 'chamber', 'rail', 'timer']
const PART_INFO = {
  laser: { name: '脉冲激光源', short: '激光源', desc: 'He–Ne 激光器（λ = 632.8 nm），经光纤把一束超短光脉冲注入光钟下反射镜中心' },
  chamber: { name: '光钟舱', short: '光钟舱', desc: '真空密封舱，上、下两面高反射率介质膜镜，镜距 h = 0.5 / 1.0 / 2.0 m 可换' },
  rail: { name: '高速电磁导轨', short: '电磁导轨', desc: '直线加速光钟舱沿导轨运动，速度 v = 0–0.99c 连续可调' },
  timer: { name: '双通道光电计时仪', short: '计时仪', desc: 'A 通道记录舱内钟 τ（固有时），B 通道记录地面钟 t，显示 γ 与 Δt/Δτ₀' },
}
const ORDER_TEXT = '① 脉冲激光源 → ② 光钟舱 → ③ 高速电磁导轨 → ④ 双通道光电计时仪'
const NEXT_BTN = { laser: '安装 ① 脉冲激光源', chamber: '安装 ② 光钟舱', rail: '安装 ③ 高速电磁导轨', timer: '安装 ④ 双通道光电计时仪' }
const GHOST_RECT = {
  laser: [-286, 50, 84, 30],
  chamber: [-286, 14, 104, 112],
  rail: [-88, 71, 492, 34],
  timer: [249, 10, 178, 156],
}
const GHOST_TXT = {
  laser: ['脉冲激光源', '点这里安装 ①'],
  chamber: ['光钟舱', '点这里安装 ②'],
  rail: ['高速电磁导轨', '点这里安装 ③'],
  timer: ['双通道计时仪', '点这里安装 04 测时'],
}
const GHOST_COLOR = '#FFB74D'

/* ---------------- 参数 ---------------- */
const H_OPTIONS = [0.5, 1.0, 2.0]
const H_DEFAULT = 1.0
const BETA_T2_MAX = 0.99
const BETA_T2_DEFAULT = 0.6
const BETA_PRESETS_T2 = [0.1, 0.5, 0.6, 0.8, 0.9, 0.99]
const CPS = 130 // 屏幕光速（px/s，同一参考系内恒定）
const RAIL_Y = 58 // 光钟舱底面 / 下导轨顶面高度
const X_START = -286
const X_RIGHT = 110
const RAIL_LEN = X_RIGHT - X_START // 396
const CH_W = 92
const CH_HALF = CH_W / 2

/* ---------------- 纯函数 ---------------- */
function clamp01(v) {
  return Math.max(0, Math.min(1, v))
}
function modPos(v, m) {
  return ((v % m) + m) % m
}
function tickInfo(h, beta) {
  const gamma = gammaOf(beta)
  const tau0Ns = (2 * h / C) * 1e9 // 舱内钟（固有时）一个周期
  return { gamma, tau0Ns, dtNs: gamma * tau0Ns }
}
function planOf(h, beta) {
  const { gamma } = tickInfo(h, beta)
  const tickProperS = 0.8 * h // 舱内 1 个周期在屏幕上放慢为 0.8·h 秒
  const tickS = tickProperS * gamma // 地面 1 个周期 = γ 倍
  const nTicks = Math.max(1, Math.min(4, Math.floor(4.2 / tickS)))
  return { gamma, tickProperS, tickS, nTicks, T: nTicks * tickS }
}
function geomOf(h) {
  const amp = 26 * h // 半镜距 px（镜距 = 52h px，h=1.0 m → 52 px）
  return { amp, cpx: CPS }
}
/** 光脉冲相对舱中心的竖直偏移：τ=0 在下镜（+amp），半周期到上镜（−amp） */
function lightYOff(tauProperS, h) {
  const half = 0.4 * h
  const u = (((tauProperS / half) % 2) + 2) % 2
  const k = u < 1 ? 1 - 2 * u : -1 + 2 * (u - 1)
  return 26 * h * k
}
function fmtNs(v) {
  return v >= 100 ? v.toFixed(1) : v.toFixed(2)
}

/* ---------------- 文案 ---------------- */
const INIT_MSG = `按顺序装配：${ORDER_TEXT}。点右侧橙色「▶」按钮，或直接点画布上亮着的虚线框。装好后启动光钟，观察光脉冲在舱内上下反射，比较舱内钟与地面钟的周期。`
const INSTALL_MSG = {
  laser: '✓ 脉冲激光源装好了 —— He–Ne 激光器（λ = 632.8 nm）经光纤把一束超短光脉冲注入光钟下反射镜中心，作为光钟的“走时脉冲”。',
  chamber: '✓ 光钟舱装好了 —— 真空密封舱内上、下两面高反射率介质膜镜相距 h = 1.0 m（可换 0.5 / 2.0 m）：光脉冲在两镜间竖直往返一次就是一个光钟周期 Δτ₀ = 2h/c。',
  rail: '✓ 高速电磁导轨装好了 —— 光钟舱将沿导轨以 v 高速运动（速度可调 0–0.99c）；光钟的光始终沿垂直于运动方向的两镜间上下反射。',
  timer: '✓ 双通道光电计时仪装好了！A 通道记录舱内钟（固有时）τ，B 通道记录地面钟 t，并显示 γ 与 Δt/Δτ₀。',
}
const READY_MSG = '✓ 四件器材全部装好！默认 v = 0.60c、镜距 h = 1.0 m → γ = 1/√(1−0.6²) = 1.250，舱内钟周期 Δτ₀ = 2h/c = 6.67 ns，地面钟周期 Δt = γΔτ₀ = 8.34 ns。点「▶ 启动光钟」开始测量：地面视角看光走“之”字形斜线，舱内视角看光直上直下。'
const RUN_MSG = '光钟正在运行：光脉冲在两面镜之间竖直往返（慢动示意，舱内 1 个周期放慢为 0.8×h 秒）。地面参考系看：光走“之”字形斜线，斜程更长 → 周期 T = γT₀；切到「舱内参考系」看：光直上直下 → 周期 T₀ = 2h/c（固有时）。'
function doneMsg(s) {
  const r = s.records[s.records.length - 1]
  return `本次测量完成（${s.nTicks} 个完整周期）：舱内钟 Δτ₀ = 2h/c = ${r.tau0Ns.toFixed(2)} ns，地面钟 Δt = γΔτ₀ = ${r.dtNs.toFixed(2)} ns（γ = ${r.gamma.toFixed(3)}，Δt/Δτ₀ = ${(r.dtNs / r.tau0Ns).toFixed(3)} = γ）。已自动记入记录表 —— 换一个速度 v 或镜距 h 再测一组，比较 Δt/Δτ₀ 是否始终等于 γ。`
}
function conclusionText(s) {
  const r = s.records[s.records.length - 1]
  if (!r) return ''
  const ratio = r.dtNs / r.tau0Ns
  return `h = ${r.h.toFixed(1)} m → 舱内钟（固有时）周期 Δτ₀ = 2h/c = ${r.tau0Ns.toFixed(2)} ns；v = ${r.beta.toFixed(2)}c → γ = 1/√(1−v²/c²) = ${r.gamma.toFixed(3)}，地面钟周期 Δt = γΔτ₀ = ${r.dtNs.toFixed(2)} ns，Δt/Δτ₀ = ${ratio.toFixed(3)} = γ —— 运动的钟走慢了：Δt = γΔτ。本次运行共 ${s.nTicks} 个完整周期。`
}
function statusHeading(s) {
  if (s.phase === 'build') {
    const n = ORDER.filter(k => s.installed[k]).length
    return n === 0 ? '🔧 先装「① 脉冲激光源」' : `🔧 装配中（${n}/4）`
  }
  if (s.running) return `⏱ 光钟运行中 · 第 ${Math.min(s.nTicks, s.doneTicks + 1)}/${s.nTicks} 个周期`
  if (s.completed) return `✓ 测量完成 · Δt/Δτ₀ = γ = ${gammaOf(s.beta).toFixed(3)}`
  if (s.t > 0) return '⏸ 已暂停'
  return '✓ 已装好 · 待启动光钟'
}

/* ---------------- 状态 ---------------- */
function makeState() {
  const s = {
    phase: 'build',
    installed: { laser: false, chamber: false, rail: false, timer: false },
    beta: BETA_T2_DEFAULT,
    h: H_DEFAULT,
    view: 'lab',
    running: false,
    completed: false,
    t: 0,
    T: 4,
    nTicks: 4,
    doneTicks: 0,
    tickFlash: 0,
    clock: 0,
    records: [],
    msg: INIT_MSG,
  }
  const p = planOf(s.h, s.beta)
  s.T = p.T
  s.nTicks = p.nTicks
  return s
}
function resetRun(s, keepRecords = true) {
  s.running = false
  s.completed = false
  s.t = 0
  s.doneTicks = 0
  s.tickFlash = 0
  s.view = 'lab'
  if (!keepRecords) s.records = []
  const p = planOf(s.h, s.beta)
  s.T = p.T
  s.nTicks = p.nTicks
}
function buildKey(s) {
  return [
    s.phase,
    ORDER.map(k => (s.installed[k] ? 1 : 0)).join(''),
    s.beta, s.h, s.view,
    s.running ? 1 : 0,
    s.completed ? 1 : 0,
    s.t > 0 ? 1 : 0,
    s.doneTicks,
    s.records.length,
    s.msg,
  ].join('|')
}

/* ============================================================
 * 画布小工具
 * ============================================================ */
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}
function txt(ctx, s, x, y, { fs = 8, color = '#CFD8DC', weight = 600, align = 'left', base = 'middle', alpha = 1, font = FONT } = {}) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.fillStyle = color
  ctx.font = `${weight} ${fs}px ${font}`
  ctx.textAlign = align
  ctx.textBaseline = base
  ctx.fillText(s, x, y)
  ctx.restore()
}
function fitFs(ctx, s, maxW, fs, weight = 600, font = FONT) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${font}`
  const w = ctx.measureText(s).width
  ctx.restore()
  return w > maxW ? Math.max(5, (fs * maxW) / w) : fs
}
function miniChip(ctx, text, x, y, { fs = 7.2, color = '#CFD8DC', bg = 'rgba(10,18,24,0.88)', stroke = 'rgba(120,160,185,0.35)', pad = 6 } = {}) {
  ctx.save()
  ctx.font = `700 ${fs}px ${FONT}`
  const w = ctx.measureText(text).width + pad * 2
  const h = fs + 6
  rr(ctx, x - w / 2, y - h / 2, w, h, h / 2)
  ctx.fillStyle = bg
  ctx.fill()
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = 1
    ctx.stroke()
  }
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x, y + 0.5)
  ctx.restore()
}

/* ============================================================
 * 场景底板
 * ============================================================ */
function drawRoom(ctx, W, H) {
  const lx = -Math.max(360, W / 2 + 10)
  const rx = Math.max(360, W / 2 + 10)
  const top = -Math.max(240, H / 2 + 10)
  const bot = Math.max(240, H / 2 + 10)
  const g = ctx.createLinearGradient(0, top, 0, bot)
  g.addColorStop(0, '#14202B')
  g.addColorStop(0.5, '#0E1821')
  g.addColorStop(1, '#090F15')
  ctx.fillStyle = g
  ctx.fillRect(lx, top, rx - lx, bot - top)
  const rg = ctx.createRadialGradient(-120, -170, 10, -120, -170, 440)
  rg.addColorStop(0, 'rgba(130,190,235,0.10)')
  rg.addColorStop(1, 'rgba(130,190,235,0)')
  ctx.fillStyle = rg
  ctx.fillRect(lx, top, rx - lx, bot - top)
  ctx.fillStyle = 'rgba(90,140,180,0.06)'
  for (let x = -300; x <= 300; x += 150) ctx.fillRect(x, top, 2, bot - top)
}

function drawDeskAndMat(ctx) {
  const dx = -352
  const dy = -100
  const dw = 704
  const dh = 268
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.55)'
  ctx.shadowBlur = 16
  ctx.shadowOffsetY = 8
  const wood = ctx.createLinearGradient(0, dy, 0, dy + dh)
  wood.addColorStop(0, '#7A5638')
  wood.addColorStop(0.14, '#5E412A')
  wood.addColorStop(0.24, '#3F2B1C')
  wood.addColorStop(1, '#2A1C12')
  rr(ctx, dx, dy, dw, dh, 10)
  ctx.fillStyle = wood
  ctx.fill()
  ctx.restore()
  const hi = ctx.createLinearGradient(0, dy, 0, dy + 45)
  hi.addColorStop(0, 'rgba(255,220,170,0.22)')
  hi.addColorStop(1, 'rgba(255,220,170,0)')
  rr(ctx, dx + 2, dy + 1, dw - 4, 44, 8)
  ctx.fillStyle = hi
  ctx.fill()
  ctx.save()
  ctx.globalAlpha = 0.14
  for (let i = 0; i < 6; i++) {
    const y = dy + dh - 110 + i * 13
    ctx.beginPath()
    ctx.moveTo(dx + 14, y)
    ctx.bezierCurveTo(dx + dw * 0.3, y + 2, dx + dw * 0.6, y - 2, dx + dw - 14, y + 1)
    ctx.strokeStyle = '#1A0F08'
    ctx.lineWidth = 1
    ctx.stroke()
  }
  ctx.restore()
  rr(ctx, MAT.x0, MAT.y0, MAT.x1 - MAT.x0, MAT.y1 - MAT.y0, 8)
  const mat = ctx.createLinearGradient(0, MAT.y0, 0, MAT.y1)
  mat.addColorStop(0, '#1B2C3B')
  mat.addColorStop(0.5, '#14222E')
  mat.addColorStop(1, '#0F1A24')
  ctx.fillStyle = mat
  ctx.fill()
  ctx.strokeStyle = 'rgba(110,150,180,0.35)'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.save()
  ctx.globalAlpha = 0.5
  ctx.strokeStyle = 'rgba(90,130,160,0.10)'
  ctx.lineWidth = 1
  for (let x = MAT.x0 + 14; x < MAT.x1; x += 14) {
    ctx.beginPath()
    ctx.moveTo(x, MAT.y0 + 4)
    ctx.lineTo(x, MAT.y1 - 4)
    ctx.stroke()
  }
  ctx.restore()
  const foot = '① 脉冲激光源（He–Ne 632.8 nm）· ② 光钟舱（真空腔 + 上下高反镜，镜距 h = 0.5 / 1.0 / 2.0 m 可换）· ③ 高速电磁导轨（v = 0–0.99c）· ④ 双通道光电计时仪 —— 慢动示意：舱内 1 个光钟周期放慢为 0.8×h 秒，计时仪读数为精确值'
  txt(ctx, foot, MAT.x1 - 10, MAT.y1 + 30, { fs: fitFs(ctx, foot, 664, 7.2, 700), color: 'rgba(230,205,170,0.55)', align: 'right', weight: 700 })
}

function drawDarkCard(ctx, c) {
  ctx.save()
  rr(ctx, c.x, c.y, c.w, c.h, 8)
  ctx.fillStyle = 'rgba(8,18,27,0.95)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(110,165,205,0.38)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  ctx.restore()
}
function inGhost(rect, p) {
  const [cx, cy, w, h] = rect
  return Math.abs(p.x - cx) <= w / 2 && Math.abs(p.y - cy) <= h / 2
}
function drawGhostBox(ctx, rect, lines, clock, color) {
  const [cx, cy, w, h] = rect
  ctx.save()
  const pulse = 0.55 + 0.35 * Math.sin(clock * 4.2)
  rr(ctx, cx - w / 2, cy - h / 2, w, h, 9)
  ctx.fillStyle = `rgba(255,174,60,${0.08 + 0.04 * pulse})`
  ctx.fill()
  ctx.setLineDash([5, 4])
  ctx.lineDashOffset = -clock * 14
  ctx.strokeStyle = `rgba(255,183,77,${0.55 + 0.35 * pulse})`
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.setLineDash([])
  const fs = fitFs(ctx, lines[0], w - 22, 10.5, 800)
  ctx.font = `800 ${fs}px ${FONT}`
  const tw = ctx.measureText(lines[0]).width
  const cyT = cy - 6
  rr(ctx, cx - tw / 2 - 9, cyT - 9, tw + 18, 18, 9)
  ctx.fillStyle = 'rgba(24,16,6,0.82)'
  ctx.fill()
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(lines[0], cx, cyT + 0.5)
  ctx.font = `700 8px ${FONT}`
  ctx.fillStyle = 'rgba(255,224,178,0.85)'
  ctx.fillText(lines[1], cx, cy + 10)
  ctx.restore()
}

/* ============================================================
 * 顶部两张卡：γ–β 曲线 + 读数
 * ============================================================ */
function drawChartCard(ctx, s) {
  const c = CHART
  drawDarkCard(ctx, c)
  const B = CHART_BOX
  const gamma = gammaOf(s.beta)
  const title = '洛伦兹因子 γ = 1/√(1 − β²)：v→c 时 γ 急剧增大'
  txt(ctx, title, c.x + 10, c.y + 11, { fs: fitFs(ctx, title, c.w - 122, 7.3, 700), color: '#DCE8F0', weight: 700 })
  txt(ctx, `β = ${s.beta.toFixed(2)} → γ = ${gamma.toFixed(3)}`, c.x + c.w - 10, c.y + 11, { fs: 7.4, color: '#FF8A80', weight: 800, align: 'right' })

  const X = b => B.x0 + b * (B.x1 - B.x0)
  const Y = g => B.y1 - clamp01((g - 1) / (GMAX - 1)) * (B.y1 - B.y0)

  // 网格 & 刻度
  ctx.save()
  for (const g of [6, 12, 18]) {
    ctx.strokeStyle = 'rgba(150,180,200,0.18)'
    ctx.lineWidth = 0.8
    ctx.setLineDash([2, 3])
    ctx.beginPath()
    ctx.moveTo(B.x0, Y(g))
    ctx.lineTo(B.x1, Y(g))
    ctx.stroke()
  }
  ctx.restore()
  ctx.save()
  ctx.strokeStyle = 'rgba(150,180,200,0.5)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(B.x0, B.y0 - 2)
  ctx.lineTo(B.x0, B.y1)
  ctx.lineTo(B.x1, B.y1)
  ctx.stroke()
  ctx.restore()
  for (const g of [1, 6, 12, 18, 24]) {
    txt(ctx, String(g), B.x0 - 5, Y(g), { fs: 5.8, color: 'rgba(160,185,200,0.85)', align: 'right' })
  }
  for (const b of [0, 0.2, 0.4, 0.6, 0.8, 1.0]) {
    const x = X(b)
    ctx.strokeStyle = 'rgba(150,180,200,0.5)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(x, B.y1)
    ctx.lineTo(x, B.y1 + 2.5)
    ctx.stroke()
    txt(ctx, b === 0 ? '0' : b.toFixed(1), x, B.y1 + 8.5, { fs: 5.8, color: 'rgba(160,185,200,0.85)', align: b === 0 ? 'left' : b === 1 ? 'right' : 'center' })
  }
  txt(ctx, 'γ', B.x0 + 4, B.y0 + 8, { fs: 7.0, color: 'rgba(170,195,210,0.85)', weight: 800 })
  txt(ctx, 'β = v/c →', B.x1 - 3, B.y1 - 8, { fs: 6.2, color: 'rgba(170,195,210,0.8)', weight: 700, align: 'right' })

  // 渐近线 β = 1
  ctx.save()
  ctx.strokeStyle = 'rgba(239,83,80,0.75)'
  ctx.lineWidth = 1.2
  ctx.setLineDash([3, 2.5])
  ctx.beginPath()
  ctx.moveTo(X(1), B.y0 - 1)
  ctx.lineTo(X(1), B.y1)
  ctx.stroke()
  ctx.restore()

  // 曲线 γ(β)
  ctx.save()
  ctx.beginPath()
  let first = true
  for (let b = 0; b <= 0.99; b += 0.002) {
    const g = gammaOf(b)
    if (g > GMAX) break
    const px = X(b)
    const py = Y(g)
    if (first) {
      ctx.moveTo(px, py)
      first = false
    } else ctx.lineTo(px, py)
  }
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.globalAlpha = 0.28
  ctx.strokeStyle = '#CE93D8'
  ctx.lineWidth = 3.8
  ctx.stroke()
  ctx.globalAlpha = 1
  ctx.strokeStyle = '#CE93D8'
  ctx.lineWidth = 1.8
  ctx.stroke()
  ctx.restore()

  // 当前速度标记
  const mx = X(s.beta)
  const my = Y(gamma)
  const pulse = 0.5 + 0.5 * Math.sin(s.clock * 6)
  ctx.beginPath()
  ctx.arc(mx, my, 5.5 + 2.5 * pulse, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255,82,82,0.22)'
  ctx.fill()
  ctx.beginPath()
  ctx.arc(mx, my, 3.4, 0, Math.PI * 2)
  ctx.fillStyle = '#FF5252'
  ctx.fill()
  ctx.strokeStyle = '#FFFFFF'
  ctx.lineWidth = 1.2
  ctx.stroke()
  // 标记标签（靠右时向左显示）
  const chipT = `γ = ${gamma.toFixed(2)}`
  const cxp = mx > B.x1 - 52 ? mx - 34 : mx + 34
  const cyp = Math.max(B.y0 + 9, my - 13)
  miniChip(ctx, chipT, cxp, cyp, { fs: 6.6, color: '#FFCDD2', bg: 'rgba(8,18,27,0.92)', stroke: 'rgba(255,138,128,0.5)', pad: 5 })
}

function drawReadCard(ctx, s) {
  const c = READ
  drawDarkCard(ctx, c)
  const { gamma, tau0Ns, dtNs } = tickInfo(s.h, s.beta)
  const cells = [
    { label: '光钟舱速度 v/c', value: `${s.beta.toFixed(2)} c`, color: '#FFB74D' },
    { label: '洛伦兹因子 γ', value: gamma.toFixed(3), color: '#FF8A80' },
    { label: '舱内钟 Δτ₀（固有时）', value: `${tau0Ns.toFixed(2)} ns`, color: '#4DD0E1' },
    { label: '地面钟 Δt', value: `${dtNs.toFixed(2)} ns`, color: '#FFD54F' },
  ]
  const gap = 5
  const cw = (c.w - 20 - gap * 3) / 4
  cells.forEach((cell, i) => {
    const x = c.x + 10 + i * (cw + gap)
    const y = c.y + 8
    rr(ctx, x, y, cw, 46, 6)
    ctx.fillStyle = 'rgba(22,38,52,0.92)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(110,150,180,0.28)'
    ctx.lineWidth = 1
    ctx.stroke()
    txt(ctx, cell.label, x + cw / 2, y + 11, { fs: fitFs(ctx, cell.label, cw - 6, 6.6, 700), color: 'rgba(160,190,210,0.9)', align: 'center', weight: 700 })
    const fs = cell.value.length > 7 ? 9.2 : 11
    txt(ctx, cell.value, x + cw / 2, y + 31, { fs, color: cell.color, align: 'center', weight: 800 })
  })
  const by = c.y + c.h - 14
  txt(ctx, 'Δτ₀ = 2h/c（固有时，最短）', c.x + 12, by, { fs: 6.8, color: 'rgba(128,222,234,0.92)', weight: 700 })
  txt(ctx, `Δt/Δτ₀ = γ = ${gamma.toFixed(3)}`, c.x + c.w - 12, by, { fs: 6.8, color: 'rgba(255,213,79,0.95)', weight: 700, align: 'right' })
}

/* ============================================================
 * 器材 ③ 高速电磁导轨
 * ============================================================ */
function drawRail(ctx, s, clock) {
  const RX0 = -334
  const RX1 = 158
  // 支腿
  for (const x of [-300, -170, -40, 100]) {
    rr(ctx, x - 4, 78, 8, 11, 2)
    ctx.fillStyle = '#607D8B'
    ctx.fill()
    ctx.strokeStyle = '#37474F'
    ctx.lineWidth = 0.8
    ctx.stroke()
    rr(ctx, x - 13, 88, 26, 5, 2)
    ctx.fillStyle = '#546E7A'
    ctx.fill()
    ctx.strokeStyle = '#37474F'
    ctx.lineWidth = 0.8
    ctx.stroke()
  }
  // 感应线圈（枕木位）
  for (let i = 0, x = RX0 + 18; x < RX1 - 8; x += 26, i++) {
    const glow = s.running && s.view === 'lab' ? 0.35 + 0.6 * Math.max(0, Math.sin(clock * 8 - i * 0.7)) : 0
    rr(ctx, x - 7, 66.5, 14, 5, 1.5)
    ctx.fillStyle = glow > 0.06 ? `rgba(255,193,7,${0.32 + glow * 0.6})` : '#8D6E63'
    ctx.fill()
    ctx.strokeStyle = 'rgba(40,25,12,0.55)'
    ctx.lineWidth = 0.6
    ctx.stroke()
  }
  // 两根钢轨
  for (const ry of [61, 72]) {
    const g = ctx.createLinearGradient(0, ry, 0, ry + 5)
    g.addColorStop(0, '#CFD8DC')
    g.addColorStop(0.5, '#90A4AE')
    g.addColorStop(1, '#546E7A')
    rr(ctx, RX0, ry, RX1 - RX0, 5, 2.2)
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = '#455A64'
    ctx.lineWidth = 0.8
    ctx.stroke()
  }
  // 端盖
  for (const x of [RX0 - 8, RX1]) {
    rr(ctx, x, 58, 8, 22, 2)
    ctx.fillStyle = '#455A64'
    ctx.fill()
    ctx.strokeStyle = '#263238'
    ctx.lineWidth = 0.8
    ctx.stroke()
  }
  // 标签
  txt(ctx, '③', RX0 + 4, 51, { fs: 10.5, color: '#FFB74D', weight: 800 })
  txt(ctx, '高速电磁导轨', RX0 + 19, 51.5, { fs: 6.8, color: '#B0BEC5', weight: 700 })
  // 舱内参考系：地面刻度向左掠过
  if (s.phase === 'run' && s.view === 'ship') {
    const { cpx } = geomOf(s.h)
    const vpx = s.beta * cpx
    const shift = vpx * s.t
    ctx.save()
    ctx.strokeStyle = 'rgba(144,202,249,0.75)'
    ctx.lineWidth = 1.2
    for (let k = 0; k < 16; k++) {
      const x = RX0 + modPos(k * 32 - shift, 480)
      if (x > RX1 + 2) continue
      ctx.beginPath()
      ctx.moveTo(x, 93)
      ctx.lineTo(x, 97)
      ctx.stroke()
      if (k % 4 === 0) {
        ctx.beginPath()
        ctx.moveTo(x, 90)
        ctx.lineTo(x, 97)
        ctx.stroke()
      }
    }
    ctx.restore()
    txt(ctx, '地面以 v 向左掠过 ←', RX0 + 2, 89, { fs: 6.4, color: '#90CAF9', weight: 700 })
  }
}

/* ============================================================
 * 器材 ① 脉冲激光源（光钟舱未装时的独立摆放）
 * ============================================================ */
function drawLaserOnly(ctx, s, clock) {
  const xc = X_START
  const x0 = xc - 36
  const y0 = 38
  const w = 72
  const h = 20
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.5)'
  ctx.shadowBlur = 8
  ctx.shadowOffsetY = 3
  rr(ctx, x0, y0, w, h, 4)
  const g = ctx.createLinearGradient(0, y0, 0, y0 + h)
  g.addColorStop(0, '#455A64')
  g.addColorStop(0.5, '#263238')
  g.addColorStop(1, '#101820')
  ctx.fillStyle = g
  ctx.fill()
  ctx.restore()
  rr(ctx, x0, y0, w, h, 4)
  ctx.strokeStyle = '#0B1217'
  ctx.lineWidth = 1
  ctx.stroke()
  // 散热纹
  ctx.strokeStyle = 'rgba(176,190,197,0.28)'
  ctx.lineWidth = 0.8
  for (let i = 0; i < 4; i++) {
    ctx.beginPath()
    ctx.moveTo(x0 + 6 + i * 4, y0 + 4)
    ctx.lineTo(x0 + 6 + i * 4, y0 + h - 4)
    ctx.stroke()
  }
  txt(ctx, 'He–Ne 632.8 nm', x0 + 26, y0 + 10.5, { fs: 5.6, color: '#B0BEC5', weight: 700 })
  // 出光窗
  ctx.beginPath()
  ctx.arc(xc + 27, y0 + 10, 2.6, 0, Math.PI * 2)
  ctx.fillStyle = '#FF5252'
  ctx.fill()
  ctx.beginPath()
  ctx.arc(xc + 27, y0 + 10, 5 + Math.sin(clock * 5) * 1, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255,82,82,0.22)'
  ctx.fill()
  // 底座
  rr(ctx, x0 + 8, y0 + h, w - 16, 4, 2)
  ctx.fillStyle = '#607D8B'
  ctx.fill()
  txt(ctx, '①', x0 + 6, y0 - 10, { fs: 10.5, color: '#FFB74D', weight: 800 })
  txt(ctx, '脉冲激光源', x0 + 21, y0 - 9.5, { fs: 6.8, color: '#FFE0B2', weight: 700 })
}

/* ============================================================
 * 器材 ② 光钟舱（含 ① 激光模块、光脉冲、之字形轨迹）
 * ============================================================ */
function cabinX(s) {
  if (s.view === 'ship') return 0
  const { cpx } = geomOf(s.h)
  const vpx = s.beta * cpx
  return X_START + modPos(vpx * s.t, RAIL_LEN)
}

function drawChamber(ctx, s) {
  const xc = cabinX(s)
  const { amp, cpx } = geomOf(s.h)
  const vpx = s.beta * cpx
  const gamma = gammaOf(s.beta)
  const h = s.h
  const BY = RAIL_Y
  const yB = BY - 18 // 下镜反射面
  const yT = yB - 2 * amp // 上镜反射面
  const TY = yT - 18 // 舱顶
  const yMid = yB - amp // 舱中心高度 = yT + amp
  const x0 = xc - CH_HALF
  const tEff = Math.min(s.t, s.T)
  const running = s.phase === 'run'
  const tauProperS = running ? tEff / gamma : 0

  // 车轮（压在上轨）
  for (const dx of [-30, 30]) {
    ctx.beginPath()
    ctx.arc(xc + dx, BY + 3, 2.8, 0, Math.PI * 2)
    ctx.fillStyle = '#263238'
    ctx.fill()
    ctx.strokeStyle = '#90A4AE'
    ctx.lineWidth = 0.9
    ctx.stroke()
  }

  // 舱体（真空玻璃罩）
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.5)'
  ctx.shadowBlur = 10
  ctx.shadowOffsetY = 4
  const bodyG = ctx.createLinearGradient(x0, TY, x0 + CH_W, BY - 16)
  bodyG.addColorStop(0, 'rgba(207,228,241,0.95)')
  bodyG.addColorStop(0.5, 'rgba(238,247,252,0.92)')
  bodyG.addColorStop(1, 'rgba(186,211,228,0.95)')
  rr(ctx, x0, TY, CH_W, BY - 16 - TY, 9)
  ctx.fillStyle = bodyG
  ctx.fill()
  ctx.restore()
  rr(ctx, x0, TY, CH_W, BY - 16 - TY, 9)
  ctx.strokeStyle = '#78909C'
  ctx.lineWidth = 1.5
  ctx.stroke()
  // 玻璃高光
  ctx.save()
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'
  ctx.lineWidth = 2.2
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x0 + 9, TY + 14)
  ctx.lineTo(x0 + 9, TY + Math.min(40, BY - 34 - TY))
  ctx.stroke()
  ctx.restore()
  // 顶部提手（h = 2.0 m 时舱顶贴近垫面上沿，省略提手避免压住标签）
  if (TY > MAT.y0 + 12) {
    rr(ctx, xc - 15, TY - 5, 30, 5, 2.5)
    ctx.fillStyle = '#90A4AE'
    ctx.fill()
    ctx.strokeStyle = '#607D8B'
    ctx.lineWidth = 0.8
    ctx.stroke()
  }
  // 真空标识
  txt(ctx, 'VACUUM', x0 + CH_HALF - 6, TY + 8, { fs: 4.6, color: 'rgba(84,110,122,0.8)', weight: 800, align: 'right' })
  // 镜架支撑
  ctx.strokeStyle = 'rgba(96,125,139,0.6)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(x0 + 4, yT)
  ctx.lineTo(xc - 22, yT)
  ctx.moveTo(x0 + 4, yB)
  ctx.lineTo(xc - 22, yB)
  ctx.moveTo(x0 + CH_W - 4, yT)
  ctx.lineTo(xc + 22, yT)
  ctx.moveTo(x0 + CH_W - 4, yB)
  ctx.lineTo(xc + 22, yB)
  ctx.beginPath()
  ctx.stroke()
  // 上镜（反射面朝下）
  rr(ctx, xc - 23, yT - 3, 46, 5.5, 1.6)
  ctx.fillStyle = '#37474F'
  ctx.fill()
  ctx.strokeStyle = '#1C262B'
  ctx.lineWidth = 0.8
  ctx.stroke()
  ctx.fillStyle = 'rgba(144,202,249,0.9)'
  ctx.fillRect(xc - 20, yT + 1.6, 40, 1.1)
  // 下镜（反射面朝上）
  rr(ctx, xc - 23, yB - 2.5, 46, 5.5, 1.6)
  ctx.fillStyle = '#37474F'
  ctx.fill()
  ctx.strokeStyle = '#1C262B'
  ctx.lineWidth = 0.8
  ctx.stroke()
  ctx.fillStyle = 'rgba(144,202,249,0.9)'
  ctx.fillRect(xc - 20, yB - 2.6, 40, 1.1)

  // 底板
  rr(ctx, x0, BY - 16, CH_W, 16, 6)
  const plateG = ctx.createLinearGradient(0, BY - 16, 0, BY)
  plateG.addColorStop(0, '#CFD8DC')
  plateG.addColorStop(1, '#8CA0AB')
  ctx.fillStyle = plateG
  ctx.fill()
  ctx.strokeStyle = '#607D8B'
  ctx.lineWidth = 1.1
  ctx.stroke()
  ctx.strokeStyle = 'rgba(69,90,100,0.4)'
  ctx.lineWidth = 0.8
  ctx.beginPath()
  ctx.moveTo(x0 + 24, BY - 7)
  ctx.lineTo(x0 + 34, BY - 7)
  ctx.moveTo(x0 + CH_W - 34, BY - 7)
  ctx.lineTo(x0 + CH_W - 24, BY - 7)
  ctx.stroke()

  // ① 激光模块（嵌入底板中央）+ 光纤到上镜？到下镜中心
  if (s.installed.laser) {
    rr(ctx, xc - 30, BY - 13.5, 60, 10, 3)
    ctx.fillStyle = '#263238'
    ctx.fill()
    ctx.strokeStyle = '#0B1217'
    ctx.lineWidth = 0.8
    ctx.stroke()
    const on = running
    if (on) {
      ctx.beginPath()
      ctx.arc(xc + 23, BY - 8.5, 4.4, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(255,82,82,0.32)'
      ctx.fill()
    }
    ctx.beginPath()
    ctx.arc(xc + 23, BY - 8.5, 1.9, 0, Math.PI * 2)
    ctx.fillStyle = on ? '#FF5252' : '#7B2A2A'
    ctx.fill()
    txt(ctx, 'He–Ne', xc - 27, BY - 8.2, { fs: 5.0, color: '#B0BEC5', weight: 800 })
    // 光纤/入射光：激光模块 → 下镜中心
    ctx.strokeStyle = 'rgba(229,57,53,0.85)'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(xc, BY - 16)
    ctx.lineTo(xc, yB + 3)
    ctx.stroke()
  }

  // 舱内光路（运行中）
  if (running && tEff > 0.001) {
    if (s.view === 'lab') {
      // 地面系：实验室参考系中的光脉冲轨迹（留在舱体后方，不裁切进当前舱体玻璃），
      // 光钟舱沿导轨回到起点（modPos 回绕）时断开重画
      ctx.save()
      ctx.shadowColor = 'rgba(255,82,82,0.55)'
      ctx.shadowBlur = 5
      ctx.strokeStyle = 'rgba(255,82,82,0.82)'
      ctx.lineWidth = 1.7
      ctx.lineJoin = 'round'
      ctx.lineCap = 'round'
      ctx.beginPath()
      const N = Math.max(2, Math.min(900, Math.ceil(tEff / 0.015)))
      let prevX = null
      for (let i = 0; i <= N; i++) {
        const tp = (tEff * i) / N
        const x = X_START + modPos(vpx * tp, RAIL_LEN)
        const y = yMid + lightYOff(tp / gamma, h)
        if (prevX == null || Math.abs(x - prevX) > 70) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
        prevX = x
      }
      ctx.stroke()
      ctx.restore()
    } else {
      // 舱内系：光路是竖直虚线
      ctx.save()
      ctx.strokeStyle = 'rgba(255,82,82,0.35)'
      ctx.lineWidth = 1
      ctx.setLineDash([2, 2.5])
      ctx.beginPath()
      ctx.moveTo(xc, yT + 5)
      ctx.lineTo(xc, yB - 5)
      ctx.stroke()
      ctx.restore()
    }
  }

  // 光脉冲
  const offNow = running ? lightYOff(tauProperS, h) : amp
  const py = yMid + offNow
  ctx.beginPath()
  ctx.arc(xc, py, 10.5, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255,82,82,0.22)'
  ctx.fill()
  ctx.beginPath()
  ctx.arc(xc, py, 4.6, 0, Math.PI * 2)
  ctx.fillStyle = '#FF5252'
  ctx.fill()
  ctx.strokeStyle = '#FFEBEE'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(xc - 1.2, py - 1.2, 1.4, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255,255,255,0.9)'
  ctx.fill()

  // 周期完成闪光：上镜处的扩散环
  if (s.tickFlash > 0.01) {
    const f = s.tickFlash
    ctx.beginPath()
    ctx.arc(xc, yT + 2, 7 + (1 - f) * 16, 0, Math.PI * 2)
    ctx.strokeStyle = `rgba(255,213,79,${(0.85 * f).toFixed(3)})`
    ctx.lineWidth = 2
    ctx.stroke()
    miniChip(ctx, `第 ${s.doneTicks}/${s.nTicks} 周期 ✓`, xc, Math.max(MAT.y0 + 8, TY - 22), { fs: 7.0, color: '#FFE082', bg: 'rgba(24,16,6,0.88)', stroke: 'rgba(255,213,79,0.5)', pad: 6 })
  }

  // 标签
  const labY = Math.max(MAT.y0 + 7, TY - 10)
  txt(ctx, '②', xc - CH_HALF + 1, labY, { fs: 10.5, color: '#FFB74D', weight: 800 })
  txt(ctx, '光钟舱', xc - CH_HALF + 15, labY + 0.5, { fs: 6.9, color: '#FFE0B2', weight: 700 })
  if (running && (s.t > 0 || s.completed)) {
    const cur = s.completed ? s.nTicks : Math.min(s.nTicks, s.doneTicks + 1)
    txt(ctx, `周期 ${cur}/${s.nTicks}`, xc + CH_HALF - 2, labY + 0.5, { fs: 6.5, color: '#B0BEC5', weight: 700, align: 'right' })
  } else {
    txt(ctx, `h = ${h.toFixed(1)} m`, xc + CH_HALF - 2, labY + 0.5, { fs: 6.5, color: '#B0BEC5', weight: 700, align: 'right' })
  }
}

/* ============================================================
 * 器材 ④ 双通道光电计时仪
 * ============================================================ */
function drawTimer(ctx, s, clock) {
  const { x: fx, y: fy, w: fw, h: fh } = TIMER
  // 机身
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.55)'
  ctx.shadowBlur = 12
  ctx.shadowOffsetY = 5
  const bodyG = ctx.createLinearGradient(fx, fy, fx + fw, fy + fh)
  bodyG.addColorStop(0, '#EEF3F7')
  bodyG.addColorStop(0.5, '#D5DEE5')
  bodyG.addColorStop(1, '#B4C2CC')
  rr(ctx, fx, fy, fw, fh, 10)
  ctx.fillStyle = bodyG
  ctx.fill()
  ctx.restore()
  rr(ctx, fx, fy, fw, fh, 10)
  ctx.strokeStyle = '#6B7C88'
  ctx.lineWidth = 1.4
  ctx.stroke()
  // 脚垫
  rr(ctx, fx + 10, fy + fh - 2, 24, 6, 2.5)
  ctx.fillStyle = '#455A64'
  ctx.fill()
  rr(ctx, fx + fw - 34, fy + fh - 2, 24, 6, 2.5)
  ctx.fillStyle = '#455A64'
  ctx.fill()
  // 顶部品牌条
  txt(ctx, '双通道光电计时仪', fx + 10, fy + 12, { fs: 7.6, color: '#37474F', weight: 800 })
  txt(ctx, '④', fx + fw - 10, fy + 12, { fs: 11.5, color: '#E65100', weight: 800, align: 'right' })
  const pwrOn = s.phase === 'run'
  ctx.beginPath()
  ctx.arc(fx + 116, fy + 12, 2.3, 0, Math.PI * 2)
  ctx.fillStyle = pwrOn ? '#43A047' : '#78909C'
  ctx.fill()
  txt(ctx, 'PWR', fx + 112, fy + 12, { fs: 5.0, color: '#607D8B', weight: 800, align: 'right' })

  // 显示屏
  const ax = fx + 9
  const ay = fy + 24
  const aw = fw - 18
  const ah = 94
  rr(ctx, ax, ay, aw, ah, 6)
  ctx.fillStyle = '#0F1F29'
  ctx.fill()
  ctx.strokeStyle = '#415664'
  ctx.lineWidth = 1.1
  ctx.stroke()
  ctx.save()
  ctx.globalAlpha = 0.13
  ctx.strokeStyle = '#6FD6E8'
  ctx.lineWidth = 0.6
  for (let yy = ay + 4; yy < ay + ah - 2; yy += 4) {
    ctx.beginPath()
    ctx.moveTo(ax + 3, yy)
    ctx.lineTo(ax + aw - 3, yy)
    ctx.stroke()
  }
  ctx.restore()

  const has = s.phase === 'run'
  const info = tickInfo(s.h, s.beta)
  const tEff = Math.min(s.t, s.T)
  const tauNs = has ? (tEff / info.gamma) / (0.8 * s.h) * info.tau0Ns : 0
  const tNs = has ? (tEff / (0.8 * s.h)) * info.tau0Ns : 0
  const tauStr = has ? fmtNs(tauNs) : '--.--'
  const tStr = has ? fmtNs(tNs) : '--.--'
  const lit = has && tEff > 1e-6

  // A 通道：舱内钟 τ（固有时）
  txt(ctx, 'A 舱内钟 τ（固有时）', ax + 7, ay + 11, { fs: 5.9, color: '#80DEEA', weight: 700 })
  txt(ctx, tauStr, ax + aw - 22, ay + 27, { fs: 13.5, color: lit ? '#4DD0E1' : '#2E5A62', weight: 800, align: 'right', font: MONO })
  txt(ctx, 'ns', ax + aw - 7, ay + 30, { fs: 6.2, color: '#80DEEA', weight: 700, align: 'right' })
  // 虚线分隔
  ctx.save()
  ctx.setLineDash([2, 2])
  ctx.strokeStyle = 'rgba(144,164,174,0.35)'
  ctx.lineWidth = 0.8
  ctx.beginPath()
  ctx.moveTo(ax + 6, ay + 40)
  ctx.lineTo(ax + aw - 6, ay + 40)
  ctx.stroke()
  ctx.restore()
  // B 通道：地面钟 t
  txt(ctx, 'B 地面钟 t', ax + 7, ay + 50, { fs: 5.9, color: '#FFCC80', weight: 700 })
  txt(ctx, tStr, ax + aw - 22, ay + 66, { fs: 13.5, color: lit ? '#FFD54F' : '#5A4A20', weight: 800, align: 'right', font: MONO })
  txt(ctx, 'ns', ax + aw - 7, ay + 69, { fs: 6.2, color: '#FFCC80', weight: 700, align: 'right' })
  // 底部小行
  const g = info.gamma
  txt(ctx, `γ = ${g.toFixed(3)}   Δt/Δτ₀ = ${g.toFixed(3)}`, ax + aw / 2, ay + 85, { fs: 6.0, color: '#B0BEC5', weight: 700, align: 'center' })

  // 面板下方：指示灯 + 喇叭孔 + 旋钮
  const by = fy + fh - 20
  if (s.running) {
    ctx.beginPath()
    ctx.arc(fx + 17, by, 6.2 + Math.sin(clock * 8) * 1.2, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255,82,82,0.22)'
    ctx.fill()
  }
  ctx.beginPath()
  ctx.arc(fx + 17, by, 3.2, 0, Math.PI * 2)
  ctx.fillStyle = s.running ? '#FF5252' : s.completed ? '#66BB6A' : '#455A64'
  ctx.fill()
  ctx.strokeStyle = '#263238'
  ctx.lineWidth = 0.8
  ctx.stroke()
  txt(ctx, s.running ? 'RUN' : s.completed ? 'DONE' : 'HOLD', fx + 24, by + 0.5, { fs: 5.8, color: '#455A64', weight: 800 })
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 2; j++) {
      ctx.beginPath()
      ctx.arc(fx + 55 + i * 5, by - 3 + j * 5.5, 1.2, 0, Math.PI * 2)
      ctx.fillStyle = '#78909C'
      ctx.fill()
    }
  }
  for (const kx of [fx + fw - 36, fx + fw - 15]) {
    ctx.beginPath()
    ctx.arc(kx, by, 6, 0, Math.PI * 2)
    ctx.fillStyle = '#546E7A'
    ctx.fill()
    ctx.strokeStyle = '#37474F'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(kx, by)
    ctx.lineTo(kx + 3.6, by - 3.4)
    ctx.strokeStyle = '#ECEFF1'
    ctx.lineWidth = 1.2
    ctx.stroke()
  }
}

/* ============================================================
 * 整帧绘制
 * ============================================================ */
function drawScene(ctx, s, W, H, clock) {
  drawRoom(ctx, W, H)
  drawDeskAndMat(ctx)
  drawChartCard(ctx, s)
  drawReadCard(ctx, s)

  if (s.installed.rail) drawRail(ctx, s, clock)
  if (s.installed.chamber) drawChamber(ctx, s)
  else if (s.installed.laser) drawLaserOnly(ctx, s, clock)
  if (s.installed.timer) drawTimer(ctx, s, clock)

  // 观察参考系提示（运行时）
  if (s.phase === 'run') {
    const isLab = s.view === 'lab'
    const hint = isLab ? '🌍 地面参考系：光走斜线（斜程更长）→ T = γT₀' : '🚀 舱内参考系：光直上直下 → T₀ = 2h/c（固有时）'
    const fs = fitFs(ctx, hint, 176, 6.9, 800)
    miniChip(ctx, hint, 249, -80, { fs, color: isLab ? '#E3F2FD' : '#E0F7FA', bg: isLab ? 'rgba(13,71,161,0.88)' : 'rgba(0,105,92,0.88)', stroke: isLab ? 'rgba(144,202,249,0.6)' : 'rgba(128,222,234,0.6)', pad: 6 })
  }

  // 装配阶段：下一件器材的虚线框
  if (s.phase === 'build') {
    const next = ORDER.find(k => !s.installed[k])
    if (next) drawGhostBox(ctx, GHOST_RECT[next], GHOST_TXT[next], clock, GHOST_COLOR)
  }
}

/* ============================================================
 * 器材缩略图
 * ============================================================ */
function drawThumb(ctx, kind) {
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  if (kind === 'laser') {
    // 激光管 + 红色出射光
    rr(ctx, -30, -7, 48, 14, 4)
    const g = ctx.createLinearGradient(0, -7, 0, 7)
    g.addColorStop(0, '#ECEFF1')
    g.addColorStop(0.5, '#90A4AE')
    g.addColorStop(1, '#37474F')
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = '#455A64'
    ctx.lineWidth = 1
    ctx.stroke()
    rr(ctx, -34, -5, 6, 10, 2)
    ctx.fillStyle = '#455A64'
    ctx.fill()
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = 'rgba(69,90,100,0.55)'
      ctx.lineWidth = 0.9
      ctx.beginPath()
      ctx.moveTo(-20 + i * 4, -6)
      ctx.lineTo(-20 + i * 4, 6)
      ctx.stroke()
    }
    ctx.beginPath()
    ctx.arc(20, 0, 3.2, 0, Math.PI * 2)
    ctx.fillStyle = '#FF5252'
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,82,82,0.75)'
    ctx.lineWidth = 1.8
    ctx.beginPath()
    ctx.moveTo(24, 0)
    ctx.lineTo(42, 0)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(43, 0, 2.6, 0, Math.PI * 2)
    ctx.fillStyle = '#FF8A80'
    ctx.fill()
    // 底座
    rr(ctx, -26, 8, 40, 4, 2)
    ctx.fillStyle = '#607D8B'
    ctx.fill()
  } else if (kind === 'chamber') {
    // 光钟舱：玻璃体 + 上下镜 + 光脉冲
    rr(ctx, -13, -18, 26, 34, 6)
    const g = ctx.createLinearGradient(-13, -18, 13, 16)
    g.addColorStop(0, '#E3F2FD')
    g.addColorStop(1, '#90CAF9')
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = '#546E7A'
    ctx.lineWidth = 1.2
    ctx.stroke()
    // 上下镜
    for (const my of [-14, 12]) {
      ctx.fillStyle = '#263238'
      ctx.fillRect(-9, my - 1.5, 18, 3)
      ctx.fillStyle = '#64B5F6'
      ctx.fillRect(-8, my - 1.5, 16, 1)
    }
    // 光路
    ctx.strokeStyle = 'rgba(255,82,82,0.5)'
    ctx.lineWidth = 1.2
    ctx.setLineDash([2, 2])
    ctx.beginPath()
    ctx.moveTo(0, -12)
    ctx.lineTo(0, 10)
    ctx.stroke()
    ctx.setLineDash([])
    // 光脉冲
    ctx.beginPath()
    ctx.arc(0, 2, 3.6, 0, Math.PI * 2)
    ctx.fillStyle = '#FF5252'
    ctx.fill()
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 0.9
    ctx.stroke()
    // 底座
    rr(ctx, -16, 16, 32, 5, 2)
    ctx.fillStyle = '#78909C'
    ctx.fill()
    // 提手
    rr(ctx, -7, -21, 14, 3.5, 1.5)
    ctx.fillStyle = '#90A4AE'
    ctx.fill()
  } else if (kind === 'rail') {
    // 双轨 + 枕木线圈 + 端盖
    for (const ry of [-5, 3]) {
      const g = ctx.createLinearGradient(0, ry, 0, ry + 4)
      g.addColorStop(0, '#ECEFF1')
      g.addColorStop(0.5, '#90A4AE')
      g.addColorStop(1, '#455A64')
      rr(ctx, -34, ry, 68, 4, 2)
      ctx.fillStyle = g
      ctx.fill()
      ctx.strokeStyle = '#455A64'
      ctx.lineWidth = 0.7
      ctx.stroke()
    }
    for (let i = 0; i < 6; i++) {
      const x = -29 + i * 10.5
      rr(ctx, x, -1.5, 6, 3.5, 1)
      ctx.fillStyle = i === 2 || i === 3 ? '#FFB300' : '#8D6E63'
      ctx.fill()
    }
    for (const ex of [-38, 34]) {
      rr(ctx, ex, -8, 4, 16, 1.5)
      ctx.fillStyle = '#455A64'
      ctx.fill()
    }
    // 支撑
    for (const lx of [-24, 22]) {
      ctx.fillStyle = '#546E7A'
      ctx.fillRect(lx - 1.5, 7, 3, 7)
      rr(ctx, lx - 5, 13, 10, 3, 1.5)
      ctx.fill()
    }
  } else {
    // 计时仪：机身 + 显示屏 + 旋钮
    rr(ctx, -21, -17, 42, 34, 5)
    const g = ctx.createLinearGradient(-21, -17, 21, 17)
    g.addColorStop(0, '#F5F7FA')
    g.addColorStop(1, '#B0BEC5')
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = '#6B7C88'
    ctx.lineWidth = 1.2
    ctx.stroke()
    rr(ctx, -16, -12, 32, 16, 2.5)
    ctx.fillStyle = '#12222B'
    ctx.fill()
    ctx.strokeStyle = '#415664'
    ctx.lineWidth = 0.8
    ctx.stroke()
    txt(ctx, '6.67', -2, -7, { fs: 5.6, color: '#4DD0E1', weight: 800, align: 'right', font: MONO })
    txt(ctx, '8.34', -2, 1, { fs: 5.6, color: '#FFD54F', weight: 800, align: 'right', font: MONO })
    ctx.beginPath()
    ctx.arc(9, -7.5, 1.5, 0, Math.PI * 2)
    ctx.fillStyle = '#FF5252'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(9, -1, 1.5, 0, Math.PI * 2)
    ctx.fillStyle = '#43A047'
    ctx.fill()
    for (const kx of [-11, 9]) {
      ctx.beginPath()
      ctx.arc(kx, 10, 3.4, 0, Math.PI * 2)
      ctx.fillStyle = '#546E7A'
      ctx.fill()
      ctx.strokeStyle = '#37474F'
      ctx.lineWidth = 0.8
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(kx, 10)
      ctx.lineTo(kx + 2.2, 7.8)
      ctx.strokeStyle = '#ECEFF1'
      ctx.lineWidth = 0.9
      ctx.stroke()
    }
  }
}

function PartThumb({ kind, small }) {
  const ref = useRef(null)
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const dpr = Math.min(window.devicePixelRatio || 2, 2)
    c.width = 96 * dpr
    c.height = 44 * dpr
    const ctx = c.getContext('2d')
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, 96, 44)
    ctx.translate(48, 22)
    drawThumb(ctx, kind)
  }, [kind])
  return <canvas ref={ref} style={small ? styles.thumbSmall : styles.thumb} />
}

/* ============================================================
 * 实验台主组件
 * ============================================================ */
export default function NbRelativityLab() {
  const [compact, setCompact] = useState(() => typeof window !== 'undefined' && window.innerWidth <= 900)
  const [portrait, setPortrait] = useState(() => typeof window !== 'undefined' && window.innerHeight > window.innerWidth)
  useEffect(() => {
    const onResize = () => {
      setCompact(window.innerWidth <= 900)
      setPortrait(window.innerHeight > window.innerWidth)
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  const compactSide = compact && !portrait

  const canvasRef = useRef(null)
  const S_ = useRef(null)
  if (!S_.current) S_.current = makeState()
  const R_ = useRef({ W: 720, H: 480, k: 1, dpr: 1 })
  const [, setTick] = useState(0)
  const bump = () => setTick(t => t + 1)

  function toDesign(e) {
    const c = canvasRef.current
    const rect = c.getBoundingClientRect()
    const { k } = R_.current
    return {
      x: (e.clientX - rect.left - rect.width / 2) / k,
      y: (e.clientY - rect.top - rect.height / 2) / k,
    }
  }

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    const R = { W: 720, H: 480, k: 1, dpr: 1 }
    R_.current = R
    let raf = 0
    let last = performance.now()
    let lastKey = ''
    const resize = () => {
      const cw = canvas.clientWidth || 720
      const ch = canvas.clientHeight || 480
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = Math.max(1, Math.round(cw * dpr))
      const h = Math.max(1, Math.round(ch * dpr))
      if (canvas.width !== w) canvas.width = w
      if (canvas.height !== h) canvas.height = h
      R.k = Math.min(cw / 720, ch / 480)
      R.dpr = dpr
      R.W = cw / R.k
      R.H = ch / R.k
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)

    const frame = now => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
      last = now
      const s = S_.current
      const clock = (s.clock += dt)
      if (s.tickFlash > 0) s.tickFlash = Math.max(0, s.tickFlash - dt * 2.0)
      if (s.phase === 'run' && s.running) stepRun(s, dt)
      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const sc = R.k * (R.dpr || 1)
      ctx.setTransform(sc, 0, 0, sc, canvas.width / 2, canvas.height / 2)
      drawScene(ctx, s, R.W, R.H, clock)
      ctx.restore()
      const key = buildKey(s)
      if (key !== lastKey) {
        lastKey = key
        setTick(t => t + 1)
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* ---- 运行一步：光钟走完 n 个周期 ---- */
  function stepRun(s, dt) {
    s.t = Math.min(s.t + dt, s.T)
    const gamma = gammaOf(s.beta)
    const tauProperS = s.t / gamma
    const tickProperS = 0.8 * s.h
    const ticks = Math.min(s.nTicks, Math.floor(tauProperS / tickProperS + 1e-9))
    if (ticks > s.doneTicks) {
      s.doneTicks = ticks
      s.tickFlash = 1
    }
    if (s.t >= s.T - 1e-9) {
      s.t = s.T
      s.running = false
      s.completed = true
      s.doneTicks = s.nTicks
      s.tickFlash = 1
      const info = tickInfo(s.h, s.beta)
      s.records.push({ h: s.h, beta: s.beta, gamma: info.gamma, tau0Ns: info.tau0Ns, dtNs: info.dtNs })
      s.msg = doneMsg(s)
    }
  }

  /* ---- 交互 ---- */
  function installPart(key) {
    const s = S_.current
    if (s.phase !== 'build' || s.installed[key]) return
    const next = ORDER.find(k => !s.installed[k])
    if (key !== next) {
      s.msg = `「${PART_INFO[key].name}」先等等：要先装「${PART_INFO[next].name}」（第 ${ORDER.indexOf(next) + 1} 个）。顺序是 ${ORDER_TEXT}。`
      bump()
      return
    }
    s.installed[key] = true
    const left = ORDER.filter(k => !s.installed[k])
    if (!left.length) {
      s.phase = 'run'
      s.msg = READY_MSG
    } else {
      s.msg = INSTALL_MSG[key] || READY_MSG
    }
    bump()
  }

  function toggleDrive() {
    const s = S_.current
    if (s.phase !== 'run') return
    if (s.running) {
      s.running = false
      const gamma = gammaOf(s.beta)
      const tauS = s.t / gamma
      s.msg = `已暂停：屏幕时间 t = ${s.t.toFixed(2)} s（舱内钟已走 ${tauS.toFixed(2)} s）—— 已走完 ${s.doneTicks}/${s.nTicks} 个完整周期。点「▶ 继续测量」接着跑完，或「↺ 清空重来」回到起点。`
      bump()
      return
    }
    if (s.completed) resetRun(s, true)
    s.running = true
    s.msg = RUN_MSG
    bump()
  }

  function rewind() {
    const s = S_.current
    if (s.phase !== 'run') return
    resetRun(s, true)
    s.msg = '已清空本次运行：光脉冲回到下镜、两个计时通道归零（测量记录保留）。点「▶ 启动光钟」重新测量。'
    bump()
  }

  function setBeta(v) {
    const s = S_.current
    if (s.phase !== 'run') return
    const b = Math.max(0, Math.min(BETA_T2_MAX, Math.round(v * 100) / 100))
    if (Math.abs(b - s.beta) < 1e-9) return
    s.beta = b
    resetRun(s, true)
    const { gamma, tau0Ns, dtNs } = tickInfo(s.h, b)
    s.msg = `速度设为 v = ${b.toFixed(2)}c：γ = 1/√(1−v²/c²) = ${gamma.toFixed(3)}；舱内钟周期 Δτ₀ = 2h/c = ${tau0Ns.toFixed(2)} ns 不变（固有时），地面钟周期 Δt = γΔτ₀ = ${dtNs.toFixed(2)} ns —— v 越大 γ 越大、Δt 越长。点「▶ 启动光钟」重新测量。`
    bump()
  }

  function setH(h) {
    const s = S_.current
    if (s.phase !== 'run') return
    if (Math.abs(h - s.h) < 1e-6) return
    s.h = h
    resetRun(s, true)
    const { gamma, tau0Ns, dtNs } = tickInfo(h, s.beta)
    s.msg = `镜距换为 h = ${h.toFixed(1)} m：舱内钟固有时周期 Δτ₀ = 2h/c = ${tau0Ns.toFixed(2)} ns，地面钟周期 Δt = γΔτ₀ = ${dtNs.toFixed(2)} ns（Δt/Δτ₀ = γ = ${gamma.toFixed(3)}，与 h 无关）。点「▶ 启动光钟」重新测量。`
    bump()
  }

  function setView(v) {
    const s = S_.current
    if (s.phase !== 'run' || s.view === v) return
    const { tau0Ns, dtNs } = tickInfo(s.h, s.beta)
    s.view = v
    s.msg = v === 'lab'
      ? `视角切换为「地面参考系」：光钟舱以 v = ${s.beta.toFixed(2)}c 沿导轨向右运动，光脉冲在舱内走“之”字形斜线（斜程 = γ·2h，更长）→ 地面钟周期 Δt = γΔτ₀ = ${dtNs.toFixed(2)} ns。`
      : `视角切换为「舱内参考系」：光钟舱静止，光脉冲直上直下（光程 = 2h）→ 周期 Δτ₀ = 2h/c = ${tau0Ns.toFixed(2)} ns（固有时，最短）；地面以 v = ${s.beta.toFixed(2)}c 向左掠过。`
    bump()
  }

  function resetAll() {
    S_.current = makeState()
    bump()
  }

  function onClick(e) {
    const s = S_.current
    if (s.phase !== 'build') return
    const p = toDesign(e)
    const next = ORDER.find(k => !s.installed[k])
    if (next && inGhost(GHOST_RECT[next], p)) installPart(next)
  }

  function onMove(e) {
    const s = S_.current
    const c = canvasRef.current
    if (!c) return
    let hand = false
    if (s.phase === 'build') {
      const p = toDesign(e)
      const next = ORDER.find(k => !s.installed[k])
      if (next && inGhost(GHOST_RECT[next], p)) hand = true
    }
    c.style.cursor = hand ? 'pointer' : 'default'
  }

  /* ---- 渲染数据 ---- */
  const s = S_.current
  const next = ORDER.find(k => !s.installed[k])
  const stColor = s.phase === 'build' ? '#E65100' : s.running ? '#1565C0' : s.completed ? '#2E7D32' : '#37474F'
  const heading = statusHeading(s)
  const ck = s.completed
  const conclusion = ck ? conclusionText(s) : ''
  const info = tickInfo(s.h, s.beta)
  const atRest = !s.running && !ck && s.t === 0
  const recs = s.records.slice(-6)

  return (
    <div className="res" style={{ ...styles.wrap, ...(compact && portrait ? styles.wrapStack : null) }}>
      <div className="res-canvas" style={{ ...styles.pane, ...(compact && portrait ? styles.paneStack : null) }}>
        <div style={styles.canvasWrap}>
          <canvas ref={canvasRef} style={styles.canvas} onClick={onClick} onMouseMove={onMove} />
        </div>
      </div>

      <aside className={`res-bench${compactSide ? ' is-compact' : ''}`} style={{ ...styles.bench, ...(compactSide ? styles.benchCompact : null), ...(compact && portrait ? styles.benchStack : null) }}>
        <div style={styles.benchHead}>
          <span style={styles.benchTitle}>🧰 器材台</span>
          <span style={{ ...styles.benchSub, ...(compact ? { display: 'none' } : null) }}>{s.phase === 'build' ? '点橙色「▶」开始' : '拖滑块 / 换档位 / 切视角'}</span>
        </div>

        <div style={styles.palGrid}>
          {ORDER.map((k, idx) => {
            const pinfo = PART_INFO[k]
            const on = s.installed[k]
            const showIsNext = s.phase === 'build' && k === next
            const base = compactSide ? (on ? styles.palCardOnSmall : styles.palCardSmall) : (on ? styles.palCardOn : styles.palCard)
            return (
              <button
                key={k}
                type="button"
                data-part={k}
                className={`res-part${on ? ' is-on' : ''}${showIsNext ? ' is-next' : ''}`}
                style={{ ...base, ...(showIsNext ? styles.palCardNext : null) }}
                onClick={() => installPart(k)}
                title={`${pinfo.name}：${pinfo.desc}`}
              >
                <PartThumb kind={k} small={compactSide} />
                <span style={styles.palName}>{compactSide ? `${idx + 1} ${pinfo.short}` : pinfo.short}{on ? ' ✓' : ''}</span>
                {showIsNext && <em style={styles.palBadge}>点我</em>}
              </button>
            )
          })}
        </div>

        {s.phase === 'build' && (
          <button
            type="button"
            className="res-primary res-start"
            data-act="build"
            style={{ ...styles.startBtn, ...(compact ? { padding: '6px 4px', fontSize: 11 } : null) }}
            onClick={() => next && installPart(next)}
          >
            ▶ {NEXT_BTN[next || 'laser']}
          </button>
        )}

        <div
          className="res-status"
          data-role="status"
          style={{ ...styles.buildStatus, ...(compact ? { padding: '5px 7px', fontSize: 9.5, lineHeight: 1.5, gap: 1 } : null) }}
        >
          <b style={{ color: stColor, fontSize: compact ? 10.5 : 11 }}>{heading}</b>
          <span style={{ color: '#546E7A', lineHeight: 1.55 }}>{s.msg}</span>
        </div>

        {s.phase === 'run' && (
          <>
            {/* 光钟舱速度 v/c 滑块 */}
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.4 } : null) }}>🚀 {compact ? '光钟舱速度 v/c' : '光钟舱速度 v/c（拖滑块）'}</span>
                <b style={{ ...styles.ctlVal, color: '#E65100', ...(compact ? { fontSize: 10 } : null) }}>{s.beta.toFixed(2)}c</b>
              </div>
              <input
                type="range"
                className="res-slider"
                data-role="beta"
                min={0}
                max={BETA_T2_MAX}
                step={0.01}
                value={s.beta}
                onChange={e => setBeta(parseFloat(e.target.value))}
                style={{ ...styles.slider, background: 'linear-gradient(90deg, #B3E5FC 0%, #FFD54F 45%, #FF7043 100%)' }}
              />
              <div style={styles.sliderScale}>
                <span>0（静止）</span>
                <span style={{ color: '#E65100', fontWeight: 800 }}>v↑ → γ↑ → 钟更慢</span>
                <span>0.99c</span>
              </div>
              <div style={styles.chipRow}>
                {BETA_PRESETS_T2.map(b => {
                  const on = Math.abs(s.beta - b) < 1e-6
                  return (
                    <button
                      key={b}
                      type="button"
                      data-beta={String(b)}
                      className="res-beta-preset"
                      style={{ ...styles.optChip, ...(on ? styles.optChipOn : null), ...(compact ? { padding: '2px 1px', fontSize: 8.4 } : { fontSize: 9.6 }) }}
                      onClick={() => setBeta(b)}
                    >
                      {b.toFixed(2)}c
                    </button>
                  )
                })}
              </div>
            </div>

            {/* 光钟镜距 h */}
            <div style={styles.optBox}>
              <div style={{ ...styles.optLabel, ...(compact ? { fontSize: 9 } : null) }}>📏 {compact ? '光钟镜距 h' : '光钟镜距 h（换反射镜位置）'}</div>
              <div style={styles.chipRow}>
                {H_OPTIONS.map(h => {
                  const on = Math.abs(s.h - h) < 1e-6
                  return (
                    <button
                      key={h}
                      type="button"
                      data-h={String(h)}
                      className="res-h"
                      style={{ ...styles.optChip, ...(on ? styles.optChipOn : null), ...(compact ? { padding: '2px 1px', fontSize: 9 } : null) }}
                      onClick={() => setH(h)}
                    >
                      h = {h.toFixed(1)} m
                    </button>
                  )
                })}
              </div>
            </div>

            {/* 观察参考系 */}
            <div style={styles.optBox}>
              <div style={{ ...styles.optLabel, ...(compact ? { fontSize: 9 } : null) }}>👁 {compact ? '观察参考系' : '观察参考系（同一只光钟，两个视角）'}</div>
              <div style={styles.chipRow}>
                <button
                  type="button"
                  className="res-view"
                  data-view="lab"
                  style={{ ...styles.optChip, ...(s.view === 'lab' ? styles.optChipOn : null), ...(compact ? { padding: '3px 1px', fontSize: 8.8 } : { fontSize: 9.8 }) }}
                  onClick={() => setView('lab')}
                >
                  🌍 地面参考系
                </button>
                <button
                  type="button"
                  className="res-view"
                  data-view="ship"
                  style={{ ...styles.optChip, ...(s.view === 'ship' ? styles.optChipOn : null), ...(compact ? { padding: '3px 1px', fontSize: 8.8 } : { fontSize: 9.8 }) }}
                  onClick={() => setView('ship')}
                >
                  🚀 舱内参考系
                </button>
              </div>
            </div>

            <div style={styles.btnRow}>
              <button
                type="button"
                className="res-primary res-drive"
                data-act="drive"
                style={{
                  ...styles.driveBtn,
                  ...(s.running ? styles.driveBtnOn : null),
                  ...(compact ? { padding: '6px 4px', fontSize: 10.2 } : null),
                }}
                onClick={toggleDrive}
              >
                {s.running ? '■ 暂停' : ck ? '↺ 再测一次' : s.t > 0 ? '▶ 继续测量' : '▶ 启动光钟'}
              </button>
              <button
                type="button"
                className="res-rewind"
                data-act="rewind"
                style={{ ...styles.rewindBtn, ...(atRest ? styles.busy : null), ...(compact ? { padding: '6px 4px', fontSize: 10 } : null) }}
                disabled={atRest}
                onClick={rewind}
              >
                ↺ 清空重来
              </button>
            </div>

            <div style={styles.readRow}>
              {[
                { label: '舱内钟 Δτ₀', value: `${info.tau0Ns.toFixed(2)} ns`, color: '#00838F' },
                { label: '地面钟 Δt', value: `${info.dtNs.toFixed(2)} ns`, color: '#E65100' },
                { label: '比值 Δt/Δτ₀', value: info.gamma.toFixed(3), color: '#6A1B9A' },
              ].map(c => (
                <div key={c.label} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8.2 } : null) }}>
                  <span style={{ whiteSpace: 'nowrap' }}>{c.label}</span>
                  <b style={{ color: c.color, fontSize: c.value.length > 6 ? (compact ? 9 : 10.5) : compact ? 10 : 12, whiteSpace: 'nowrap' }}>{c.value}</b>
                </div>
              ))}
            </div>

            <div style={styles.recBox} data-role="records">
              <div style={styles.recHead}>
                <span>📋 测量记录</span>
                <b style={{ color: ck ? '#2E7D32' : '#90A4AE' }}>{s.records.length ? `已测 ${s.records.length} 组${ck ? ' ✓' : ''}` : '未测'}</b>
              </div>
              {s.records.length === 0 ? (
                <span style={{ fontSize: 9, color: '#90A4AE' }}>还没有记录 —— 点「▶ 启动光钟」跑完一次测量，自动记入下表（Δτ₀ = 2h/c，Δt = γΔτ₀）</span>
              ) : (
                <div style={styles.recTable}>
                  <div style={{ ...styles.recTr, ...styles.recTh }}>
                    <span>h/m</span><span>v/c</span><span>γ</span><span>Δτ₀/ns</span><span>Δt/ns</span>
                  </div>
                  {recs.map((r, i) => (
                    <div key={`${r.h}-${r.beta}-${i}`} style={styles.recTr}>
                      <span style={{ color: '#455A64' }}>{r.h.toFixed(1)}</span>
                      <span style={{ color: '#E65100' }}>{r.beta.toFixed(2)}</span>
                      <span style={{ color: '#6A1B9A' }}>{r.gamma.toFixed(3)}</span>
                      <span style={{ color: '#00838F' }}>{r.tau0Ns.toFixed(2)}</span>
                      <span style={{ color: '#2E7D32' }}>{r.dtNs.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {!compact && (
              <div style={styles.tipBox}>
                💡 <b>时间膨胀</b> Δt = γΔτ，<b>洛伦兹因子</b> γ = 1/√(1−v²/c²)；<b>固有时</b> Δτ₀ = 2h/c 是舱内钟（与光钟相对静止、同地发生）测得的周期，最短；地面钟测得 Δt = γΔτ₀。舱内 1 个周期在画面上放慢为 0.8×h 秒（示意），计时仪读数按 h = 0.5 / 1.0 / 2.0 m 精确计算（c = 3.00×10⁸ m/s）。
              </div>
            )}

            {ck && (
              <div style={styles.conclusion} data-role="conclusion">
                <b style={{ color: '#2E7D32' }}>结论：</b>{conclusion}
              </div>
            )}
          </>
        )}

        <button type="button" className="res-reset" style={styles.resetBtn} onClick={resetAll}>↺ 重新开始</button>
      </aside>
    </div>
  )
}

const styles = {
  wrap: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#10151A' },
  wrapStack: { flexDirection: 'column' },
  pane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },
  paneStack: { flex: '0 0 auto', height: '42vh', minHeight: 240 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvas: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 12, background: '#141A20', touchAction: 'manipulation', cursor: 'default' },
  bench: {
    width: 248,
    flex: '0 0 248px',
    minHeight: 0,
    background: '#fff',
    borderLeft: '1px solid #DDE5ED',
    boxShadow: '-6px 0 18px rgba(38,50,56,0.04)',
    display: 'flex',
    flexDirection: 'column',
    padding: '8px 10px 8px',
    boxSizing: 'border-box',
    gap: 7,
    overflowY: 'auto',
  },
  benchCompact: {
    width: 200,
    flex: '0 0 200px',
    padding: '6px 7px 36px',
    gap: 5,
  },
  benchStack: {
    width: '100%',
    flex: '1 1 auto',
    minHeight: 0,
    borderLeft: 'none',
    borderTop: '1px solid #DDE5ED',
    boxShadow: '0 -6px 18px rgba(38,50,56,0.06)',
  },
  benchHead: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 6 },
  benchTitle: { fontSize: 13.5, fontWeight: 800, color: '#263238', whiteSpace: 'nowrap' },
  benchSub: { fontSize: 10, color: '#90A4AE' },
  palGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 },
  palCard: {
    display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 1,
    border: '1px solid #DDE5ED', background: '#FAFCFE', color: '#37474F', borderRadius: 8,
    padding: '4px 5px 4px', fontSize: 10.5, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit', lineHeight: 1.25,
  },
  palCardOn: {
    display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 1,
    border: '1px solid #A5D6A7', background: '#F1F8E9', color: '#2E7D32', borderRadius: 8,
    padding: '4px 5px 4px', fontSize: 10.5, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit', lineHeight: 1.25,
  },
  palCardSmall: {
    display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 0,
    border: '1px solid #DDE5ED', background: '#FAFCFE', color: '#37474F', borderRadius: 7,
    padding: '2px 3px 1px', fontSize: 9, lineHeight: 1.12, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit',
  },
  palCardOnSmall: {
    display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 0,
    border: '1px solid #A5D6A7', background: '#F1F8E9', color: '#2E7D32', borderRadius: 7,
    padding: '2px 3px 1px', fontSize: 9, lineHeight: 1.12, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit',
  },
  palCardNext: { border: '1px solid #FFB74D', background: '#FFF8EF', boxShadow: '0 0 0 2px rgba(255,152,0,0.16)' },
  palBadge: {
    position: 'absolute', right: -4, top: -8, background: '#FB8C00', color: '#fff', fontStyle: 'normal',
    fontSize: 9, fontWeight: 800, padding: '1px 6px', borderRadius: 8, whiteSpace: 'nowrap',
    boxShadow: '0 2px 6px rgba(0,0,0,0.25)',
  },
  palName: { textAlign: 'center', whiteSpace: 'nowrap' },
  startBtn: {
    width: '100%', border: '2px solid #E65100', background: 'linear-gradient(180deg, #FFB74D, #FB8C00)',
    color: '#fff', borderRadius: 10, padding: '10px 6px', fontSize: 13, fontWeight: 900,
    cursor: 'pointer', fontFamily: 'inherit', boxShadow: '0 4px 14px rgba(251,140,0,0.45)', flexShrink: 0,
    textShadow: '0 1px 2px rgba(120,50,0,0.35)',
  },
  thumb: { width: '100%', height: 'auto', aspectRatio: '96 / 44', display: 'block', pointerEvents: 'none' },
  thumbSmall: { width: 'auto', height: 22, aspectRatio: '96 / 44', display: 'block', margin: '0 auto', pointerEvents: 'none' },
  buildStatus: {
    background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '6px 8px',
    fontSize: 10.2, lineHeight: 1.55, display: 'flex', flexDirection: 'column', gap: 2,
  },
  optBox: { display: 'flex', flexDirection: 'column', gap: 4, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '5px 7px 6px' },
  optLabel: { fontSize: 9.8, fontWeight: 800, color: '#37474F' },
  chipRow: { display: 'flex', gap: 4 },
  optChip: {
    flex: '1 1 0', minWidth: 0, border: '1px solid #CFD8DC', background: '#FFFFFF', color: '#546E7A',
    borderRadius: 7, padding: '4px 2px', fontSize: 10.2, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  },
  optChipOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100' },
  ctlBox: {
    display: 'flex', flexDirection: 'column', gap: 4, background: '#F8FAFC', border: '1px solid #E3EAF2',
    borderRadius: 8, padding: '5px 7px 5px', flexShrink: 0,
  },
  ctlHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  ctlLabel: { fontSize: 10.2, fontWeight: 800, color: '#37474F', whiteSpace: 'nowrap' },
  ctlVal: { fontSize: 10.2, fontWeight: 800, whiteSpace: 'nowrap' },
  slider: { width: '100%', height: 8, borderRadius: 999, appearance: 'none', WebkitAppearance: 'none', outline: 'none', margin: '5px 0 2px', cursor: 'pointer', accentColor: '#FB8C00', border: '1px solid rgba(120,144,156,0.35)' },
  sliderScale: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', fontSize: 8.4, color: '#90A4AE', gap: 3 },
  btnRow: { display: 'flex', gap: 5, flexShrink: 0 },
  driveBtn: {
    flex: '1.3 1 0', borderWidth: 1.5, borderStyle: 'solid', borderColor: '#FB8C00', background: '#FFF3E0', color: '#E65100',
    borderRadius: 8, padding: '8px 4px', fontSize: 12, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  },
  driveBtnOn: { borderColor: '#C62828', background: '#FFEBEE', color: '#C62828' },
  rewindBtn: {
    flex: '1 1 0', borderWidth: 1.5, borderStyle: 'solid', borderColor: '#546E7A', background: '#ECEFF1', color: '#455A64',
    borderRadius: 8, padding: '8px 4px', fontSize: 11, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  },
  busy: { opacity: 0.55, cursor: 'default' },
  readRow: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 },
  readCard: { display: 'flex', flexDirection: 'column', gap: 2, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '4px 6px', fontSize: 9.5, color: '#78909C', minWidth: 0 },
  recBox: { background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '5px 7px', display: 'flex', flexDirection: 'column', gap: 4 },
  recHead: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 4, fontSize: 9.5, color: '#546E7A', fontWeight: 700, whiteSpace: 'nowrap' },
  recTable: { display: 'flex', flexDirection: 'column', fontFamily: 'ui-monospace,Menlo,Consolas,monospace', fontSize: 9.0 },
  recTr: { display: 'grid', gridTemplateColumns: '0.75fr 0.8fr 1fr 1.05fr 1.05fr', alignItems: 'center', padding: '1.5px 1px', color: '#37474F', fontWeight: 700, borderTop: '1px solid #EEF2F6' },
  recTh: { color: '#90A4AE', fontSize: 8.0, fontWeight: 700, borderTop: 'none' },
  tipBox: {
    fontSize: 10, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8,
    padding: '5px 8px', lineHeight: 1.55,
  },
  conclusion: {
    background: '#F1F8E9', border: '1px solid #A5D6A7', borderRadius: 8, padding: '6px 8px',
    fontSize: 10.2, color: '#33691E', lineHeight: 1.6,
  },
  resetBtn: {
    width: '100%', border: '1px solid #CFD8DC', background: '#fff', color: '#546E7A', borderRadius: 8,
    padding: '6px 6px', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0,
  },
}