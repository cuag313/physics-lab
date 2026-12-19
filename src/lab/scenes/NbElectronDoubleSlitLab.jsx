/**
 * NbElectronDoubleSlitLab.jsx — 「电子双缝干涉（波粒二象性）」Tab2 自己动手 · 电子双缝干涉实验台
 *
 * 设计：720 × 480（与 NbBlackbodyLab / NbBohrLab 一致）。左侧写实实验场景，右侧器材台（4 件器材按顺序装配）。
 *
 * 实验台（从左到右）：
 *   ① 电子枪（热阴极电子源 + 高压加速）：发射电子束，加速电压 U = 1000–10000 V 可调
 *   ② 双缝板（微纳双缝）：缝距 d = 0.5 / 1.0 / 2.0 μm 可换，缝宽 a = 0.2 μm（放大示意）
 *   ③ 荧光屏：电子逐个打到屏上留下荧光亮点；屏面只放大显示中央 ±100 μm 的视野
 *   ④ 数据采集与控制仪：显示 U、λ、Δy、N，高压旋钮，路径探测器开关（思想实验）
 * 顶部：左「屏上相对强度 I(y) 与电子落点统计」卡（理论曲线 + 累积直方图）；右「读数」卡（U / λ / Δy / N）。
 *
 * 物理（模型见 electronDoubleSlitModel.js）：
 *   电子经 U 加速：eU = p²/(2mₑ) → λ = h/p = h/√(2mₑeU)。默认 U = 5000 V → λ = 17.35 pm。
 *   双缝干涉（不观测路径）：I(y) = cos²(πdy/λL)·sinc²(πay/λL)，明纹间距 Δy = λL/d（默认 d = 1.0 μm、L = 1.00 m → 17.35 μm）。
 *   路径探测（思想实验）：I_wp(y) = ½[sinc²₁ + sinc²₂]（两单缝非相干叠加）→ 干涉条纹消失，只剩宽亮带。
 *   点「▶ 开始发射电子」：前 2 s 每秒 4 个（可看清“一个一个来”），之后加速累积到 3000 个（慢动示意 12 s），
 *   完成后由 3000 个落点做周期拟合估计 Δy，并与理论 λL/d 对比写入测量记录表；可改 U / d / 路径探测再测。
 *
 * 交互与 DOM 约定（QA 用）：
 *   .res-canvas canvas；.res-bench；[data-role="status"|"records"|"conclusion"]；.res-part[data-part="gun"|"slit"|"screen"|"host"]
 *   .res-primary.res-start[data-act="build"]；[data-act="drive"]；[data-act="rewind"]；[data-act="whichpath"]；.res-reset
 *   .res-slider[data-role="voltage"]（range 1000..10000, step 500）；[data-d="0.5"|"1"|"2"]
 *   画布热区：build 阶段点亮的虚线框可装对应器材；run 阶段不做画布交互（调参用右侧器材台）。
 */
import { useEffect, useRef, useState } from 'react'
import {
  U_MIN,
  U_MAX,
  U_DEFAULT,
  U_STEP,
  D_OPTIONS,
  D_DEFAULT,
  L_DEFAULT,
  SLIT_WIDTH_UM,
  VIEW_HALF_UM,
  N_TARGET,
  RUN_DUR,
  clampU,
  deBrogliePm,
  fringeSpacingUm,
  intensityAt,
  makeElectronCloud,
  electronsAt,
  estimateFringeSpacingUm,
} from './electronDoubleSlitModel'

const FONT = '"PingFang SC","HarmonyOS Sans SC","Microsoft YaHei",system-ui,sans-serif'

const ORDER = ['gun', 'slit', 'screen', 'host']
const CHART = { x: -344, y: -180, w: 392, h: 84 }
const READ = { x: 58, y: -180, w: 286, h: 84 }
const CHART_BOX = { x0: CHART.x + 34, x1: CHART.x + CHART.w - 10, y0: CHART.y + 24, y1: CHART.y + CHART.h - 17 }
const MAT = { x0: -338, x1: 338, y0: -92, y1: 98 }
const HIST_BINS = 40

const BEAM_Y = 10
const GUN = { x: -306, y: -14, w: 76, h: 48, tipX: -206 }
const SLIT = { x: -54, top: -52, bot: 84, w: 8, gap: 3.2, gapH: 2.4 }
const SCREEN = { fx: 34, fy: -68, fw: 30, fh: 160, px: 40, py: -62, pw: 18, ph: 148 }
const HOST = { x: 150, y: -48, w: 178, h: 140 }

const HINT_TEXT = '💡 电子逐个打到荧光屏（慢动示意：前 2 s 每秒 4 个，之后加速累积到 3000 个）· λ = h/√(2mₑeU) · Δy = λL/d · 屏上为中央 ±100 μm 局部放大视野（缝距 d 与横向尺寸为放大示意）'

const PART_INFO = {
  gun: { name: '电子枪（加速电压 U）', short: '电子枪', desc: '热阴极发射的电子经高压 U 加速（eU = p²/2mₑ）后沿轴射出：U 越大电子动量越大，德布罗意波长 λ = h/p 越短。' },
  slit: { name: '双缝板（缝距 d 可换）', short: '双缝板', desc: '微纳加工的两条平行窄缝：缝宽 a = 0.2 μm，缝距 d 可换 0.5 / 1.0 / 2.0 μm。电子从两条缝同时通过才能相干叠加。' },
  screen: { name: '荧光屏（局部视野 ±100 μm）', short: '荧光屏', desc: '电子打到荧光屏上留下一个荧光亮点；屏上只放大显示中央 ±100 μm 的视野，累积后可直接看到干涉条纹。' },
  host: { name: '数据采集与控制仪', short: '控制仪', desc: '调加速电压 U、换缝距 d、开/关路径探测器，并显示 λ、Δy 与已累积电子数 N；电子自动计数并给出测量记录。' },
}
const ORDER_TEXT = '① 电子枪 → ② 双缝板 → ③ 荧光屏 → ④ 数据采集与控制仪'
const NEXT_BTN = { gun: '装「电子枪」', slit: '装「双缝板」', screen: '装「荧光屏」', host: '装「控制仪」' }
const INSTALL_MSG = {
  gun: '✓ 电子枪装好了 —— 热阴极发出的电子经高压 U 加速（默认 U = 5000 V）：由静止加速 eU = p²/2mₑ，沿轴线向右射向双缝板。',
  slit: '✓ 双缝板装好了 —— 两条平行窄缝：缝宽 a = 0.2 μm、缝距 d = 1.0 μm（1 μm ≈ 头发丝直径的 1/70）。电子从两条缝同时通过才能相干叠加。',
  screen: '✓ 荧光屏装好了 —— 电子打到屏上留下一个荧光亮点；屏上只放大显示中央 ±100 μm 的视野（真实条纹间距约 17 μm，必须放大才看得清）。',
  host: '✓ 数据采集与控制仪装好了！已连好高压电源、双缝板和荧光屏。',
}
const READY_MSG = '✓ 四件器材全部装好！默认 U = 5000 V、d = 1.0 μm、L = 1.00 m → λ = 17.35 pm、Δy = 17.35 μm。点「▶ 开始发射电子」：前 2 秒每秒 4 个（慢动，看清“一个一个来”），之后加速累积到 3000 个。'
const INIT_MSG = '按顺序装配：① 电子枪 → ② 双缝板 → ③ 荧光屏 → ④ 数据采集与控制仪（点右侧橙色「▶」按钮，或点画布上亮着的虚线框）。装好后逐个发射电子、观察条纹的累积。'
const RUN_MSG = '正在逐个发射电子：每一个电子打到荧光屏上只留下一个亮点（落点看似随机）；累积到 3000 个后统计出明暗相间的干涉条纹 —— 盯住屏上的点怎样“长”成条纹。'

const GHOST_RECT = {
  gun: [-256, 8, 128, 112],
  slit: [-98, 14, 86, 164],
  screen: [49, 14, 66, 164],
  host: [239, 14, 190, 164],
}
const GHOST_TXT = {
  gun: ['电子枪', '点这里安装 ①'],
  slit: ['双缝板', '点这里安装 ②'],
  screen: ['荧光屏', '点这里安装 ③'],
  host: ['数据采集仪', '点这里安装 ④'],
}
const GHOST_COL = { gun: '#FFB74D', slit: '#FFB74D', screen: '#FFB74D', host: '#FFB74D' }

const clamp01 = v => Math.max(0, Math.min(1, v))
const fmtPm = U => deBrogliePm(U).toFixed(2)
const fmtDy = v => v.toFixed(2)

function cloudKeyOf(s) {
  return `${s.U}|${s.d}|${s.whichPath ? 1 : 0}`
}

/* 荧光屏上的 y（μm，±100）→ 画布像素纵坐标 */
function screenYOf(yUm) {
  return SCREEN.py + (1 - (yUm + VIEW_HALF_UM) / (2 * VIEW_HALF_UM)) * SCREEN.ph
}

/* ============================================================
 * 状态与文案
 * ============================================================ */
function ensureCloud(s) {
  const k = cloudKeyOf(s)
  if (s.cloudKey !== k || !s.cloud) {
    s.cloud = makeElectronCloud({ U: s.U, dUm: s.d, whichPath: s.whichPath, n: N_TARGET })
    s.cloudKey = k
  }
  return s.cloud
}

function makeState() {
  const s = {
    phase: 'build',
    installed: { gun: false, slit: false, screen: false, host: false },
    U: U_DEFAULT, // 加速电压（V）
    d: D_DEFAULT, // 缝距（μm）
    whichPath: false, // 路径探测器（思想实验）
    running: false,
    completed: false,
    t: 0, // 本次累积计时（0..RUN_DUR）
    clock: 0,
    cloud: null,
    cloudKey: '',
    records: [], // { U, d, whichPath, lam, dy, dyEst }
    recDy: null, // 最近一次周期拟合得到的 Δy（μm）
    msg: INIT_MSG,
  }
  ensureCloud(s)
  return s
}

/** 复位本次累积（保留测量记录）：停表、清点、重新准备点云 */
function resetRun(s, keepRecords = true) {
  s.running = false
  s.completed = false
  s.t = 0
  s.recDy = null
  if (!keepRecords) s.records = []
  ensureCloud(s)
}

function lastRecord(s) {
  return s.records.length ? s.records[s.records.length - 1] : null
}

function conclusionText(s) {
  const r = lastRecord(s)
  if (!r) return ''
  if (r.whichPath) {
    return `路径探测器开启（理想思想实验）时：每个电子都被“标记”了从哪条缝通过，屏上不再出现明暗相间的条纹，${N_TARGET} 个电子只堆成一条宽亮带（两单缝的非相干叠加 I = I₁ + I₂ = ½[sinc²₁ + sinc²₂]）—— 观测路径使干涉消失，电子表现为粒子；不观测时是波（干涉条纹）、观测路径时是粒子（无条纹），这就是波粒二象性与互补原理。`
  }
  const pct = r.dyEst ? Math.abs((r.dyEst - r.dy) / r.dy) * 100 : 0
  return `① 单个电子一次只打出一个亮点，落点看似随机 —— 电子是粒子；② ${N_TARGET} 个电子逐个累积后出现明暗相间的干涉条纹 —— 电子是波（概率波：|ψ|² = I(y) 决定落点概率）；③ 理论条纹间距 Δy = λL/d = ${fmtDy(r.dy)} μm，由 ${N_TARGET} 个落点周期拟合得 Δy ≈ ${r.dyEst == null ? '—' : fmtDy(r.dyEst)} μm（相差 ${pct.toFixed(1)}%），两者吻合；④ 改变 U 时 λ = h/√(2mₑeU) 与 Δy 同步变化 —— 电子具有波粒二象性。`
}

function doneMsg(s) {
  const r = lastRecord(s)
  if (!r) return '累积完成。'
  if (r.whichPath) {
    return `${N_TARGET} 个电子已全部落在屏上：路径探测器开启（思想实验）时没有出现干涉条纹，只有一条宽亮带（单缝包络）。关掉路径探测器再测一次对比看看！`
  }
  return `累积完成：${N_TARGET} 个电子（慢动示意 ${RUN_DUR} s）形成清晰的干涉条纹！理论 Δy = λL/d = ${fmtDy(r.dy)} μm，由 ${N_TARGET} 个落点周期拟合得 Δy ≈ ${r.dyEst == null ? '—' : fmtDy(r.dyEst)} μm。改 U 或 d 再测几组对比（改参数后点「▶ 开始发射电子」）。`
}

function statusHeading(s) {
  if (s.phase === 'build') {
    const n = ORDER.filter(k => s.installed[k]).length
    return n === 0 ? '🔧 先装「电子枪」' : `🔧 装配中（${n}/4）`
  }
  if (s.running) return '⏱ 正在逐个发射电子…'
  if (s.completed) return s.whichPath ? '✓ 累积完成 · 条纹消失' : '✓ 累积完成 · 干涉条纹'
  if (s.t > 0) return '⏸ 已暂停发射'
  return '✓ 已装好 · 待发射'
}

function summaryText(s) {
  if (s.phase === 'build') return `按顺序装配 4 件器材：${ORDER_TEXT}（点橙色按钮，或点画布上亮着的虚线框）`
  const pm = fmtPm(s.U)
  const dy = fmtDy(fringeSpacingUm(s.U, s.d))
  const N = electronsAt(s.t, RUN_DUR, N_TARGET)
  if (s.running) {
    return s.whichPath
      ? `已累积 ${N} / ${N_TARGET} 个电子（路径探测开启）→ 不会出现干涉条纹，只堆成一条宽亮带`
      : `已累积 ${N} / ${N_TARGET} 个电子：每次都只打一个点 → 累积越多，明暗相间的干涉条纹越清晰`
  }
  if (s.completed) {
    const r = lastRecord(s)
    if (s.whichPath) return `${N_TARGET} 个电子逐个落屏 → 路径探测开启：干涉条纹消失，只剩一条宽亮带（观测路径 → 粒子性）`
    return `${N_TARGET} 个电子逐个落屏 → 明暗相间的干涉条纹！Δy 理论 ${fmtDy(r.dy)} μm，${N_TARGET} 点拟合 ${fmtDy(r.dyEst)} μm —— 电子具有波粒二象性`
  }
  if (s.t > 0) return `已暂停：已累积 ${N} / ${N_TARGET} 个电子 —— 点「▶ 继续发射」接着累积到 ${N_TARGET} 个`
  return `U = ${s.U} V → λ = ${pm} pm、Δy = λL/d = ${dy} μm${s.whichPath ? ' · 路径探测开启 → 不会出现干涉条纹' : ''} —— 点「▶ 开始发射电子」`
}

/* ---------------- 画布小工具 ---------------- */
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

/* ---------------- 场景底板 ---------------- */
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
  for (let i = 0; i < 9; i++) {
    const y = dy + dh - 118 + i * 11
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
  txt(ctx, '电子双缝干涉实验台 · 侧视示意（装置沿轴依次排列；荧光屏显示区域为中央 ±100 μm 的局部放大，缝距 d 与横向尺寸为放大示意）', MAT.x1 - 10, MAT.y1 + 30, { fs: 7.6, color: 'rgba(230,205,170,0.55)', align: 'right', weight: 700 })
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
 * 顶部两张卡：I(y) 曲线 + 累积直方图 / 读数
 * ============================================================ */
function drawChartCard(ctx, s) {
  const c = CHART
  drawDarkCard(ctx, c)
  const B = CHART_BOX
  const title = '荧光屏上相对强度 I(y) 与落点统计（y：−100 ~ +100 μm 局部放大）'
  txt(ctx, title, c.x + 10, c.y + 11, { fs: fitFs(ctx, title, c.w - 110, 7.3, 700), color: '#DCE8F0', weight: 700 })
  txt(ctx, s.whichPath ? '路径探测：开' : '干涉：两缝相干', c.x + c.w - 10, c.y + 11, { fs: 7.8, color: s.whichPath ? '#FF8A80' : '#80DEEA', weight: 800, align: 'right' })

  const X = y => B.x0 + ((y + VIEW_HALF_UM) / (2 * VIEW_HALF_UM)) * (B.x1 - B.x0)
  const Y = v => B.y1 - clamp01(v) * (B.y1 - B.y0)

  // 坐标轴 + 刻度
  ctx.save()
  ctx.strokeStyle = 'rgba(150,180,200,0.45)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(B.x0, B.y0 - 2)
  ctx.lineTo(B.x0, B.y1)
  ctx.lineTo(B.x1, B.y1)
  ctx.stroke()
  ctx.restore()
  for (const [v, l] of [[0, '0'], [0.5, '0.5'], [1, '1']]) {
    const y = Y(v)
    if (v > 0) {
      ctx.save()
      ctx.setLineDash([2, 3])
      ctx.strokeStyle = 'rgba(150,180,200,0.26)'
      ctx.beginPath()
      ctx.moveTo(B.x0, y)
      ctx.lineTo(B.x1, y)
      ctx.stroke()
      ctx.restore()
    }
    txt(ctx, l, B.x0 - 4, y, { fs: 6.4, color: 'rgba(160,185,200,0.85)', align: 'right' })
  }
  for (const t of [-100, -50, 0, 50, 100]) {
    const x = X(t)
    ctx.strokeStyle = 'rgba(150,180,200,0.5)'
    ctx.beginPath()
    ctx.moveTo(x, B.y1)
    ctx.lineTo(x, B.y1 + 2.5)
    ctx.stroke()
    txt(ctx, t > 0 ? `+${t}` : String(t), x, B.y1 + 9, { fs: 6.2, color: 'rgba(160,185,200,0.85)', align: t === -100 ? 'left' : t === 100 ? 'right' : 'center' })
  }

  // 累积落点直方图（40 个 bin，各 5 μm）
  const nDots = s.phase === 'run' ? electronsAt(s.t, RUN_DUR, N_TARGET) : 0
  if (nDots > 0 && s.cloud) {
    const hist = new Array(HIST_BINS).fill(0)
    for (let k = 0; k < nDots; k++) {
      const y = s.cloud[k]
      const b = Math.min(HIST_BINS - 1, Math.max(0, Math.floor(((y + VIEW_HALF_UM) / (2 * VIEW_HALF_UM)) * HIST_BINS)))
      hist[b]++
    }
    const mx = Math.max(1, ...hist)
    const bw = (B.x1 - B.x0) / HIST_BINS
    ctx.save()
    for (let b = 0; b < HIST_BINS; b++) {
      if (!hist[b]) continue
      const hpx = (hist[b] / mx) * (B.y1 - B.y0)
      ctx.fillStyle = 'rgba(102,255,178,0.34)'
      ctx.fillRect(B.x0 + b * bw + 0.6, B.y1 - hpx, Math.max(1, bw - 1.2), hpx)
    }
    ctx.restore()
  }

  // 理论曲线 I(y)
  ctx.beginPath()
  let first = true
  for (let y = -VIEW_HALF_UM; y <= VIEW_HALF_UM + 1e-6; y += 1) {
    const v = intensityAt(y, s.U, s.d, s.whichPath)
    const px = X(y)
    const py = Y(v)
    if (first) {
      ctx.moveTo(px, py)
      first = false
    } else ctx.lineTo(px, py)
  }
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.save()
  ctx.globalAlpha = 0.25
  ctx.strokeStyle = s.whichPath ? 'rgba(255,138,128,0.3)' : 'rgba(77,208,225,0.3)'
  ctx.lineWidth = 3.6
  ctx.stroke()
  ctx.restore()
  ctx.strokeStyle = s.whichPath ? '#FF8A80' : '#4DD0E1'
  ctx.lineWidth = 1.7
  ctx.stroke()

  // Δy 标注：中央亮纹 → 1 级亮纹 的双箭头（仅在干涉且 Δy 在视野内）
  const dy = fringeSpacingUm(s.U, s.d)
  if (!s.whichPath && dy > 2 && dy < VIEW_HALF_UM * 0.96) {
    const yA = Y(1) + 7
    const xa = X(0)
    const xb = X(dy)
    if (xb - xa > 16) {
      ctx.save()
      ctx.strokeStyle = 'rgba(255,213,79,0.85)'
      ctx.lineWidth = 1
      ctx.setLineDash([2.5, 2])
      ctx.beginPath()
      ctx.moveTo(xa, yA)
      ctx.lineTo(xa, B.y1)
      ctx.moveTo(xb, yA)
      ctx.lineTo(xb, B.y1)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.beginPath()
      ctx.moveTo(xa, yA)
      ctx.lineTo(xb, yA)
      ctx.moveTo(xa + 3, yA - 2.6)
      ctx.lineTo(xa, yA)
      ctx.lineTo(xa + 3, yA + 2.6)
      ctx.moveTo(xb - 3, yA - 2.6)
      ctx.lineTo(xb, yA)
      ctx.lineTo(xb - 3, yA + 2.6)
      ctx.stroke()
      ctx.restore()
      miniChip(ctx, `Δy = ${fmtDy(dy)} μm`, Math.min(B.x1 - 34, Math.max(xa + 46, (xa + xb) / 2)), yA + 10, { fs: 6.6, color: '#FFE082', bg: 'rgba(8,18,27,0.92)', stroke: 'rgba(255,213,79,0.45)', pad: 5 })
    }
  }
  // 图例
  txt(ctx, '— 理论 I(y)    ▮ 落点统计', B.x1, B.y0 + 6, { fs: 6.2, color: 'rgba(170,195,210,0.85)', align: 'right' })
}

function drawReadCard(ctx, s) {
  const c = READ
  drawDarkCard(ctx, c)
  const pm = fmtPm(s.U)
  const dy = fringeSpacingUm(s.U, s.d)
  const N = s.phase === 'run' ? electronsAt(s.t, RUN_DUR, N_TARGET) : 0
  const cells = [
    { label: '加速电压 U', value: `${s.U} V`, color: '#FF8A65' },
    { label: '德布罗意波长 λ', value: `${pm} pm`, color: '#FFD54F' },
    { label: '条纹间距 Δy', value: s.whichPath ? '—' : `${fmtDy(dy)} μm`, color: '#80DEEA' },
    { label: '已累积电子 N', value: `${N}/${N_TARGET}`, color: '#A5D6A7' },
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
    txt(ctx, cell.label, x + cw / 2, y + 11, { fs: fitFs(ctx, cell.label, cw - 6, 6.8, 700), color: 'rgba(160,190,210,0.9)', align: 'center', weight: 700 })
    const fs = cell.value.length > 7 ? 9.2 : 11
    txt(ctx, cell.value, x + cw / 2, y + 31, { fs, color: cell.color, align: 'center', weight: 800 })
  })
  // 底部：路径探测器状态 + 公式说明
  const by = c.y + c.h - 15
  ctx.beginPath()
  ctx.arc(c.x + 18, by, 4.6, 0, Math.PI * 2)
  ctx.fillStyle = s.whichPath ? '#FF5252' : '#455A64'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'
  ctx.lineWidth = 1
  ctx.stroke()
  const ptxt = s.whichPath ? '路径探测器：开 → 条纹消失' : '路径探测器：关 → 干涉条纹'
  txt(ctx, ptxt, c.x + 28, by, { fs: 8, color: s.whichPath ? '#FFB3AB' : '#E6EEF2', weight: 700 })
  txt(ctx, `d = ${s.d.toFixed(1)} μm · L = ${L_DEFAULT.toFixed(2)} m`, c.x + c.w - 10, by, { fs: 6.6, color: 'rgba(160,190,210,0.8)', align: 'right', weight: 600 })
}

/* ============================================================
 * 器材 ① 电子枪
 * ============================================================ */
function drawGun(ctx, s, clock) {
  const U = s.U
  const uf = clamp01((U - U_MIN) / (U_MAX - U_MIN))
  txt(ctx, '① 电子枪（加速电压 U）', -308, -79, { fs: 7.4, color: '#B0BEC5', weight: 700 })

  // 底座
  const base = ctx.createLinearGradient(0, 38, 0, 48)
  base.addColorStop(0, '#8B9AA5')
  base.addColorStop(1, '#3E4C56')
  rr(ctx, -308, 38, 108, 9, 3)
  ctx.fillStyle = base
  ctx.fill()
  ctx.strokeStyle = '#232F38'
  ctx.lineWidth = 1
  ctx.stroke()

  // 枪体
  const body = ctx.createLinearGradient(-306, 0, -230, 0)
  body.addColorStop(0, '#5F6E79')
  body.addColorStop(0.32, '#93A2AD')
  body.addColorStop(0.62, '#6C7B86')
  body.addColorStop(1, '#3C4953')
  rr(ctx, GUN.x, GUN.y, GUN.w, GUN.h, 7)
  ctx.fillStyle = body
  ctx.fill()
  ctx.strokeStyle = '#232F38'
  ctx.lineWidth = 1.2
  ctx.stroke()
  // 散热条
  rr(ctx, -298, -10, 60, 3.4, 1.7)
  ctx.fillStyle = 'rgba(30,42,52,0.55)'
  ctx.fill()
  // 名称 + 显示窗
  txt(ctx, '电子枪 E-GUN', -268, 0, { fs: 7.4, color: '#23313B', weight: 800, align: 'center' })
  rr(ctx, -296, 6, 56, 22, 3.5)
  ctx.fillStyle = 'rgba(10,19,26,0.88)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(170,190,205,0.35)'
  ctx.lineWidth = 0.9
  ctx.stroke()
  txt(ctx, `U = ${U} V`, -268, 14, { fs: 7.6, color: '#80DEEA', weight: 800, align: 'center' })
  txt(ctx, '热阴极 · 高压加速', -268, 23.5, { fs: 5.6, color: '#B0BEC5', weight: 600, align: 'center' })

  // 灯丝指示 LED（高温红）
  const led = 0.6 + 0.3 * Math.sin(clock * 5)
  ctx.beginPath()
  ctx.arc(-238, -2, 2.4, 0, Math.PI * 2)
  ctx.fillStyle = `rgba(255,112,67,${led})`
  ctx.fill()

  // 出射管（喷嘴）
  const sn = ctx.createLinearGradient(0, 0, 0, 20)
  sn.addColorStop(0, '#9AA8B2')
  sn.addColorStop(0.5, '#6B7A85')
  sn.addColorStop(1, '#3A4751')
  ctx.beginPath()
  ctx.moveTo(-230, 0)
  ctx.lineTo(-206, 5)
  ctx.lineTo(-206, 15)
  ctx.lineTo(-230, 20)
  ctx.closePath()
  ctx.fillStyle = sn
  ctx.fill()
  ctx.strokeStyle = '#232F38'
  ctx.lineWidth = 1
  ctx.stroke()
  // 准直光阑环
  rr(ctx, -212, 2, 6, 16, 1.5)
  ctx.fillStyle = '#4A5863'
  ctx.fill()
  ctx.strokeStyle = '#1F2A33'
  ctx.lineWidth = 0.9
  ctx.stroke()

  // 枪口辉光（U 越高越亮）
  const tipX = GUN.tipX
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  const gr = 14 + 12 * uf
  const glow = ctx.createRadialGradient(tipX, BEAM_Y, 0.5, tipX, BEAM_Y, gr)
  glow.addColorStop(0, `rgba(120,225,255,${0.35 + 0.45 * uf})`)
  glow.addColorStop(0.5, `rgba(80,190,255,${0.12 + 0.2 * uf})`)
  glow.addColorStop(1, 'rgba(80,190,255,0)')
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.arc(tipX, BEAM_Y, gr, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  ctx.beginPath()
  ctx.arc(tipX, BEAM_Y, 2.2, 0, Math.PI * 2)
  ctx.fillStyle = '#B3E5FC'
  ctx.fill()
}

/* ============================================================
 * 器材 ② 双缝板
 * ============================================================ */
function drawSlit(ctx, s, clock) {
  txt(ctx, `② 双缝板（d = ${s.d.toFixed(1)} μm）`, -100, -79, { fs: 7.4, color: '#B0BEC5', weight: 700 })
  const { x, top, bot, w, gap, gapH } = SLIT
  // 上下夹持架 + 底座
  const clampG = ctx.createLinearGradient(0, 76, 0, 94)
  clampG.addColorStop(0, '#8B9AA5')
  clampG.addColorStop(1, '#3E4C56')
  rr(ctx, x - 9, top - 7, w + 18, 6, 2)
  ctx.fillStyle = '#5F6E79'
  ctx.fill()
  ctx.strokeStyle = '#232F38'
  ctx.lineWidth = 1
  ctx.stroke()
  rr(ctx, x - 10, bot - 6, w + 20, 7, 2)
  ctx.fillStyle = '#6B7A85'
  ctx.fill()
  ctx.strokeStyle = '#232F38'
  ctx.lineWidth = 1
  ctx.stroke()
  rr(ctx, x - 16, bot + 4, w + 32, 8, 3)
  ctx.fillStyle = clampG
  ctx.fill()
  ctx.strokeStyle = '#232F38'
  ctx.lineWidth = 1
  ctx.stroke()

  // 双缝板本体（微纳加工的金属薄板）
  const plate = ctx.createLinearGradient(x, 0, x + w, 0)
  plate.addColorStop(0, '#66757F')
  plate.addColorStop(0.4, '#93A3AE')
  plate.addColorStop(0.7, '#5F6E79')
  plate.addColorStop(1, '#33404A')
  rr(ctx, x, top, w, bot - top, 2)
  ctx.fillStyle = plate
  ctx.fill()
  ctx.strokeStyle = '#1F2A33'
  ctx.lineWidth = 1.1
  ctx.stroke()

  // 两条窄缝：y = BEAM_Y ± gap（示意图，实际 d = 0.5–2 μm）
  for (const sg of [-1, 1]) {
    const cy = BEAM_Y + sg * gap
    ctx.fillStyle = '#05121A'
    ctx.fillRect(x - 0.5, cy - gapH / 2, w + 1, gapH)
    ctx.fillStyle = 'rgba(128,222,234,0.9)'
    ctx.fillRect(x + 1, cy - gapH / 2, w - 2, gapH * 0.45)
    if (s.phase === 'run') {
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      const gl = 9 + 2 * Math.sin(clock * 7)
      const g2 = ctx.createRadialGradient(x + w / 2, cy, 0.4, x + w / 2, cy, gl)
      g2.addColorStop(0, 'rgba(140,230,255,0.85)')
      g2.addColorStop(1, 'rgba(140,230,255,0)')
      ctx.fillStyle = g2
      ctx.beginPath()
      ctx.arc(x + w / 2, cy, gl, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
  }

  // 板面刻度示意 + 说明文字
  txt(ctx, `缝宽 a = ${SLIT_WIDTH_UM} μm`, -200, 70, { fs: 6.4, color: 'rgba(176,196,208,0.82)', weight: 600 })
  txt(ctx, '双缝（横向放大示意）', -200, 80, { fs: 6.4, color: 'rgba(176,196,208,0.82)', weight: 600 })
  // 缝距标注小箭头（板左侧）
  const y1 = BEAM_Y - gap
  const y2 = BEAM_Y + gap
  ctx.save()
  ctx.strokeStyle = 'rgba(128,222,234,0.75)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(x - 14, y1)
  ctx.lineTo(x - 8, y1)
  ctx.moveTo(x - 14, y2)
  ctx.lineTo(x - 8, y2)
  ctx.moveTo(x - 12, y1)
  ctx.lineTo(x - 12, y2)
  ctx.stroke()
  ctx.restore()
}

/* ============================================================
 * 器材 ③ 荧光屏
 * ============================================================ */
function drawScreen(ctx, s, clock) {
  txt(ctx, '③ 荧光屏（视野 ±100 μm）', 2, -79, { fs: 7.4, color: '#B0BEC5', weight: 700 })
  const { fx, fy, fw, fh, px, py, pw, ph } = SCREEN
  // 底座 + 支杆
  const base = ctx.createLinearGradient(0, 90, 0, 98)
  base.addColorStop(0, '#8B9AA5')
  base.addColorStop(1, '#3E4C56')
  rr(ctx, fx - 6, 92, fw + 12, 7, 2.5)
  ctx.fillStyle = base
  ctx.fill()
  ctx.strokeStyle = '#232F38'
  ctx.lineWidth = 1
  ctx.stroke()
  rr(ctx, fx + fw / 2 - 4, 86, 8, 8, 2)
  ctx.fillStyle = '#5F6E79'
  ctx.fill()
  // 外框
  rr(ctx, fx, fy, fw, fh, 3)
  const fg = ctx.createLinearGradient(fx, 0, fx + fw, 0)
  fg.addColorStop(0, '#2C3B47')
  fg.addColorStop(0.5, '#3D4E5B')
  fg.addColorStop(1, '#1E2A33')
  ctx.fillStyle = fg
  ctx.fill()
  ctx.strokeStyle = 'rgba(130,160,180,0.6)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  // 荧光屏面（深绿玻璃）
  const face = ctx.createLinearGradient(px, 0, px + pw, 0)
  face.addColorStop(0, '#04130F')
  face.addColorStop(0.5, '#072019')
  face.addColorStop(1, '#04130F')
  rr(ctx, px, py, pw, ph, 1.5)
  ctx.fillStyle = face
  ctx.fill()
  ctx.strokeStyle = 'rgba(80,150,130,0.45)'
  ctx.lineWidth = 0.8
  ctx.stroke()

  // 四角螺丝/刻度
  for (const [sx, sy] of [[fx + 4, fy + 4], [fx + fw - 4, fy + 4], [fx + 4, fy + fh - 4], [fx + fw - 4, fy + fh - 4]]) {
    ctx.beginPath()
    ctx.arc(sx, sy, 1.4, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(170,190,205,0.5)'
    ctx.fill()
  }
  // 视野刻度线（±50、±100、0）
  ctx.save()
  ctx.strokeStyle = 'rgba(120,200,180,0.35)'
  ctx.lineWidth = 0.8
  for (const tv of [-100, -50, 0, 50, 100]) {
    const yy = screenYOf(tv)
    ctx.beginPath()
    ctx.moveTo(px + pw, yy)
    ctx.lineTo(px + pw + (tv === 0 ? 7 : 4), yy)
    ctx.stroke()
  }
  ctx.restore()
  txt(ctx, '+100', px + pw + 9, screenYOf(100), { fs: 5.4, color: 'rgba(150,210,195,0.75)', weight: 600 })
  txt(ctx, '0', px + pw + 9, screenYOf(0), { fs: 5.4, color: 'rgba(150,210,195,0.9)', weight: 700 })
  txt(ctx, '−100', px + pw + 9, screenYOf(-100), { fs: 5.4, color: 'rgba(150,210,195,0.75)', weight: 600 })

  if (s.phase !== 'run') return
  const nDots = electronsAt(s.t, RUN_DUR, N_TARGET)

  ctx.save()
  rr(ctx, px, py, pw, ph, 1.5)
  ctx.clip()
  // 理论图样底光（随已累积点数渐显）
  const g = clamp01(nDots / 900)
  if (g > 0.01) {
    ctx.globalCompositeOperation = 'lighter'
    const rows = 80
    const rh = ph / rows
    for (let i = 0; i < rows; i++) {
      const yv = VIEW_HALF_UM - ((i + 0.5) / rows) * 2 * VIEW_HALF_UM
      const I = intensityAt(yv, s.U, s.d, s.whichPath)
      ctx.fillStyle = `rgba(64,220,150,${0.025 + 0.2 * I * g})`
      ctx.fillRect(px, py + i * rh, pw, rh + 0.6)
    }
  }
  // 已落点电子（逐个累积）
  if (nDots > 0 && s.cloud) {
    ctx.globalCompositeOperation = 'lighter'
    ctx.fillStyle = 'rgba(150,255,205,0.9)'
    ctx.beginPath()
    for (let k = 0; k < nDots; k++) {
      const y = screenYOf(s.cloud[k])
      const x = px + 2 + ((k * 0.6180339887) % 1) * (pw - 4)
      ctx.moveTo(x + 0.95, y)
      ctx.arc(x, y, 0.95, 0, Math.PI * 2)
    }
    ctx.fill()
    // 最新落点高亮（“刚刚打到第 k 个电子”）
    if (s.running) {
      const yl = screenYOf(s.cloud[nDots - 1])
      const xl = px + 2 + (((nDots - 1) * 0.6180339887) % 1) * (pw - 4)
      const fl = 0.65 + 0.35 * Math.sin(clock * 16)
      ctx.fillStyle = `rgba(255,255,255,${0.85 * fl})`
      ctx.beginPath()
      ctx.arc(xl, yl, 2.3, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = `rgba(180,255,225,${0.55 * fl})`
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.arc(xl, yl, 4.2, 0, Math.PI * 2)
      ctx.stroke()
    }
  }
  ctx.restore()
  // 屏顶小计数（放在屏标题与④控制仪标题之间的空位，避免压住「③ 荧光屏（视野 ±100 μm）」文字）
  if (nDots > 0) {
    miniChip(ctx, `N = ${nDots}`, 124, -81, { fs: 6.4, color: '#A5F5CF', bg: 'rgba(6,18,14,0.9)', stroke: 'rgba(105,240,174,0.45)', pad: 4 })
  }
}

/* ============================================================
 * 器材 ④ 数据采集与控制仪
 * ============================================================ */
function drawHost(ctx, s, clock) {
  const h = HOST
  txt(ctx, '④ 数据采集与控制仪', 150, -79, { fs: 7.4, color: '#B0BEC5', weight: 700 })
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.45)'
  ctx.shadowBlur = 10
  ctx.shadowOffsetY = 4
  rr(ctx, h.x, h.y, h.w, h.h, 8)
  const shell = ctx.createLinearGradient(h.x, h.y, h.x + h.w, h.y + h.h)
  shell.addColorStop(0, '#E3E8EC')
  shell.addColorStop(0.5, '#B4C0C8')
  shell.addColorStop(1, '#7D8B96')
  ctx.fillStyle = shell
  ctx.fill()
  ctx.restore()
  rr(ctx, h.x, h.y, h.w, h.h, 8)
  ctx.strokeStyle = '#46545F'
  ctx.lineWidth = 1.2
  ctx.stroke()

  const pn = { x: h.x + 7, y: h.y + 7, w: h.w - 14, h: h.h - 14 }
  rr(ctx, pn.x, pn.y, pn.w, pn.h, 5)
  const pg = ctx.createLinearGradient(0, pn.y, 0, pn.y + pn.h)
  pg.addColorStop(0, '#1C2A36')
  pg.addColorStop(1, '#0E161D')
  ctx.fillStyle = pg
  ctx.fill()

  // 标题 + 指示灯
  txt(ctx, 'ED-01 电子双缝控制仪', pn.x + 8, pn.y + 11, { fs: 7.2, color: '#B0BEC5', weight: 700 })
  ctx.beginPath()
  ctx.arc(pn.x + pn.w - 12, pn.y + 11, 2.3, 0, Math.PI * 2)
  ctx.fillStyle = s.running ? `rgba(105,240,174,${0.55 + 0.45 * Math.sin(clock * 8)})` : '#69F0AE'
  ctx.fill()

  // 数码显示窗
  const U = s.U
  const pm = fmtPm(U)
  const dy = fringeSpacingUm(U, s.d)
  const N = s.phase === 'run' ? electronsAt(s.t, RUN_DUR, N_TARGET) : 0
  const dsp = { x: pn.x + 7, y: pn.y + 20, w: 102, h: 66 }
  rr(ctx, dsp.x, dsp.y, dsp.w, dsp.h, 3)
  ctx.fillStyle = '#04100C'
  ctx.fill()
  ctx.strokeStyle = '#1B3A2E'
  ctx.lineWidth = 1
  ctx.stroke()
  txt(ctx, `U = ${U} V`, dsp.x + 5, dsp.y + 12.5, { fs: 11.2, color: '#69F0AE', weight: 800 })
  txt(ctx, `λ = ${pm} pm`, dsp.x + 5, dsp.y + 28.5, { fs: 8.8, color: '#FFD54F', weight: 700 })
  txt(ctx, s.whichPath ? '条纹：消失（观测）' : `Δy = ${fmtDy(dy)} μm`, dsp.x + 5, dsp.y + 43, { fs: s.whichPath ? 8.2 : 8.8, color: s.whichPath ? '#FF8A80' : '#80DEEA', weight: 700 })
  txt(ctx, `N = ${N} / ${N_TARGET}`, dsp.x + 5, dsp.y + 58, { fs: 8.8, color: '#A5D6A7', weight: 700 })

  // 电源开关
  const pwr = { x: dsp.x + dsp.w + 7, y: dsp.y + 1, w: 41, h: 15 }
  const pwg = ctx.createLinearGradient(0, pwr.y, 0, pwr.y + pwr.h)
  pwg.addColorStop(0, '#FF6F60')
  pwg.addColorStop(0.5, '#E53935')
  pwg.addColorStop(1, '#9E1C18')
  rr(ctx, pwr.x, pwr.y, pwr.w, pwr.h, 3)
  ctx.fillStyle = pwg
  ctx.fill()
  ctx.strokeStyle = '#5E100D'
  ctx.lineWidth = 1
  ctx.stroke()
  txt(ctx, 'POWER', pwr.x + pwr.w / 2, pwr.y + pwr.h / 2 + 0.5, { fs: 5.4, color: '#FFFFFF', weight: 800, align: 'center' })

  // 高压旋钮（随 U 转动：1000 V → −135°，10000 V → +135°）
  const kx = pwr.x + pwr.w / 2
  const ky = pwr.y + 33
  const ang = (-135 + clamp01((U - U_MIN) / (U_MAX - U_MIN)) * 270) * (Math.PI / 180)
  const kr = 9.6
  const kn = ctx.createRadialGradient(kx - 3, ky - 3, 1, kx, ky, kr)
  kn.addColorStop(0, '#6C7D8B')
  kn.addColorStop(0.6, '#33424E')
  kn.addColorStop(1, '#141C23')
  ctx.beginPath()
  ctx.arc(kx, ky, kr, 0, Math.PI * 2)
  ctx.fillStyle = kn
  ctx.fill()
  ctx.strokeStyle = '#0A1116'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(kx + Math.sin(ang) * 2.6, ky - Math.cos(ang) * 2.6)
  ctx.lineTo(kx + Math.sin(ang) * (kr - 1.5), ky - Math.cos(ang) * (kr - 1.5))
  ctx.strokeStyle = '#FFD54F'
  ctx.lineWidth = 1.5
  ctx.lineCap = 'round'
  ctx.stroke()
  txt(ctx, '高压旋钮 U', kx, ky + 16, { fs: 5.6, color: 'rgba(160,190,205,0.85)', align: 'center', weight: 600 })

  // 路径探测器状态条
  rr(ctx, pn.x + 7, pn.y + 91, pn.w - 14, 16, 3.5)
  ctx.fillStyle = s.whichPath ? 'rgba(90,22,22,0.85)' : 'rgba(16,36,48,0.85)'
  ctx.fill()
  ctx.strokeStyle = s.whichPath ? 'rgba(255,110,110,0.55)' : 'rgba(110,150,180,0.35)'
  ctx.lineWidth = 1
  ctx.stroke()
  const ledOn = s.whichPath
  ctx.beginPath()
  ctx.arc(pn.x + 16, pn.y + 99, 3, 0, Math.PI * 2)
  ctx.fillStyle = ledOn ? '#FF5252' : '#37474F'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  txt(ctx, s.whichPath ? '路径探测器：开（观测 → 条纹消失）' : '路径探测器：关（不观测 → 干涉）', pn.x + 23, pn.y + 99, { fs: fitFs(ctx, s.whichPath ? '路径探测器：开（观测 → 条纹消失）' : '路径探测器：关（不观测 → 干涉）', pn.w - 33, 6.8, 700), color: s.whichPath ? '#FFCDD2' : '#CFD8DC', weight: 700 })
  txt(ctx, '思想实验：观测路径会扰动电子相位', pn.x + 8, pn.y + 116, { fs: 6.0, color: 'rgba(160,190,205,0.8)', weight: 600 })
}

/* ============================================================
 * 电子束、双缝处物质波弧、路径探测器探针
 * ============================================================ */
function drawOptics(ctx, s, clock) {
  const sx = SLIT.x + SLIT.w // 双缝板右侧出射面
  const faceX = SCREEN.px

  // 电子束（枪口 → 双缝板）：运动虚线示意“逐个电子流”
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.strokeStyle = 'rgba(120,220,255,0.28)'
  ctx.lineWidth = 3.2
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(GUN.tipX + 2, BEAM_Y)
  ctx.lineTo(SLIT.x - 1, BEAM_Y)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(190,240,255,0.9)'
  ctx.lineWidth = 1.3
  ctx.setLineDash([5, 7])
  ctx.lineDashOffset = -clock * (s.running ? 70 : 0)
  ctx.beginPath()
  ctx.moveTo(GUN.tipX + 2, BEAM_Y)
  ctx.lineTo(SLIT.x - 1, BEAM_Y)
  ctx.stroke()
  ctx.restore()

  // 双缝出射后的两列柱面物质波（同心弧）
  ctx.save()
  rr(ctx, sx - 1, -66, faceX - sx + 2, 158, 2)
  ctx.clip()
  ctx.globalCompositeOperation = 'lighter'
  for (const sg of [-1, 1]) {
    const cy = BEAM_Y + sg * SLIT.gap
    for (let k = 0; k < 7; k++) {
      const r = ((clock * 30 + k * 24) % 168) + 3
      const a = 0.32 * (1 - r / 178)
      if (a <= 0.01) continue
      ctx.strokeStyle = s.whichPath ? `rgba(255,150,140,${a * 0.85})` : `rgba(127,227,255,${a})`
      ctx.lineWidth = 1.05
      ctx.beginPath()
      ctx.arc(sx, cy, r, -0.62, 0.62)
      ctx.stroke()
    }
  }
  // 发散包络（两缝 → 屏上下边缘）
  ctx.strokeStyle = 'rgba(127,227,255,0.10)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(sx, BEAM_Y - SLIT.gap)
  ctx.lineTo(faceX, SCREEN.py)
  ctx.moveTo(sx, BEAM_Y - SLIT.gap)
  ctx.lineTo(faceX, SCREEN.py + SCREEN.ph)
  ctx.moveTo(sx, BEAM_Y + SLIT.gap)
  ctx.lineTo(faceX, SCREEN.py)
  ctx.moveTo(sx, BEAM_Y + SLIT.gap)
  ctx.lineTo(faceX, SCREEN.py + SCREEN.ph)
  ctx.stroke()
  ctx.restore()

  // 路径探测器探针（思想实验）：位于双缝板左上方，与主机虚线相连
  if (s.whichPath) {
    ctx.save()
    ctx.strokeStyle = 'rgba(255,120,110,0.55)'
    ctx.lineWidth = 1
    ctx.setLineDash([4, 4])
    ctx.beginPath()
    ctx.moveTo(HOST.x + 4, HOST.y + 16)
    ctx.lineTo(-24, -38)
    ctx.stroke()
    ctx.restore()
    rr(ctx, -38, -46, 28, 15, 3)
    const dg = ctx.createLinearGradient(0, -46, 0, -31)
    dg.addColorStop(0, '#5D4037')
    dg.addColorStop(1, '#2E1B16')
    ctx.fillStyle = dg
    ctx.fill()
    ctx.strokeStyle = '#FF8A80'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(-32, -38.5, 2.6, 0, Math.PI * 2)
    ctx.fillStyle = `rgba(255,82,82,${0.6 + 0.4 * Math.sin(clock * 9)})`
    ctx.fill()
    txt(ctx, '路径探测器', -26, -38.5, { fs: 6.2, color: '#FFCDD2', weight: 700 })
    // 探测束（探针 → 双缝）
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.strokeStyle = `rgba(255,110,100,${0.35 + 0.2 * Math.sin(clock * 6)})`
    ctx.lineWidth = 1.4
    ctx.setLineDash([2.5, 3])
    ctx.lineDashOffset = -clock * 30
    ctx.beginPath()
    ctx.moveTo(-24, -31)
    ctx.lineTo(sx - 4, BEAM_Y - SLIT.gap)
    ctx.moveTo(-24, -31)
    ctx.lineTo(sx - 4, BEAM_Y + SLIT.gap)
    ctx.stroke()
    ctx.restore()
  } else {
    // 路径探测器关闭：探针收起，仅在双缝板左上方标一个暗色小盒
    rr(ctx, -38, -46, 28, 15, 3)
    ctx.fillStyle = 'rgba(30,42,52,0.85)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(120,145,165,0.55)'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(-32, -38.5, 2.4, 0, Math.PI * 2)
    ctx.fillStyle = '#37474F'
    ctx.fill()
    txt(ctx, '探测器（关）', -26, -38.5, { fs: 5.8, color: 'rgba(160,185,200,0.85)', weight: 600 })
  }
}

/* ---- 底部说明 ---- */
function drawFooter(ctx, s) {
  const sum = summaryText(s)
  ctx.save()
  ctx.font = `700 10.5px ${FONT}`
  const rawW = ctx.measureText(sum).width
  const sumFs = rawW + 30 > 640 ? Math.max(6.2, (10.5 * (640 - 30)) / rawW) : 10.5
  ctx.font = `700 ${sumFs}px ${FONT}`
  const sumW = Math.min(640, ctx.measureText(sum).width + 30)
  ctx.restore()
  rr(ctx, -sumW / 2, 178, sumW, 24, 12)
  ctx.fillStyle = s.completed ? 'rgba(232,245,233,0.96)' : 'rgba(255,255,255,0.95)'
  ctx.fill()
  ctx.strokeStyle = s.completed ? (s.whichPath ? 'rgba(229,115,115,0.85)' : 'rgba(102,187,106,0.85)') : 'rgba(120,144,156,0.45)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  txt(ctx, sum, 0, 190.5, { fs: sumFs, color: s.completed ? (s.whichPath ? '#B71C1C' : '#1B5E20') : '#37474F', weight: 700, align: 'center' })
  const hint = s.phase === 'build' ? `装配顺序：${ORDER_TEXT}（点橙色按钮或画布上的亮虚线框）` : HINT_TEXT
  txt(ctx, hint, 0, 212, { fs: 7.6, color: 'rgba(176,190,197,0.8)', align: 'center', weight: 600 })
}

function drawScene(ctx, s, W, H, clock) {
  drawRoom(ctx, W, H)
  drawDeskAndMat(ctx)
  drawChartCard(ctx, s)
  drawReadCard(ctx, s)
  const nextKey = ORDER.find(k => !s.installed[k])
  const showGhost = k => s.phase === 'build' && k === nextKey
  if (s.installed.gun) drawGun(ctx, s, clock)
  else if (showGhost('gun')) drawGhostBox(ctx, GHOST_RECT.gun, GHOST_TXT.gun, clock, GHOST_COL.gun)
  if (s.installed.slit) drawSlit(ctx, s, clock)
  else if (showGhost('slit')) drawGhostBox(ctx, GHOST_RECT.slit, GHOST_TXT.slit, clock, GHOST_COL.slit)
  if (s.installed.screen) drawScreen(ctx, s, clock)
  else if (showGhost('screen')) drawGhostBox(ctx, GHOST_RECT.screen, GHOST_TXT.screen, clock, GHOST_COL.screen)
  if (s.installed.host) drawHost(ctx, s, clock)
  else if (showGhost('host')) drawGhostBox(ctx, GHOST_RECT.host, GHOST_TXT.host, clock, GHOST_COL.host)
  // 运行态：电子束、物质波弧、探测束（画在器材之上）
  if (s.phase === 'run') drawOptics(ctx, s, clock)
  drawFooter(ctx, s)
}

/* ---- 侧栏器材缩略图（96×44 设计尺寸） ---- */
function drawThumb(ctx, kind) {
  ctx.save()
  if (kind === 'gun') {
    const g = ctx.createLinearGradient(0, -12, 0, 12)
    g.addColorStop(0, '#93A2AD')
    g.addColorStop(0.6, '#5F6E79')
    g.addColorStop(1, '#3C4953')
    rr(ctx, -30, -12, 34, 24, 4)
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = '#232F38'
    ctx.lineWidth = 1
    ctx.stroke()
    rr(ctx, -26, -6, 16, 12, 2)
    ctx.fillStyle = '#0B1A22'
    ctx.fill()
    ctx.fillStyle = '#80DEEA'
    ctx.fillRect(-24.5, -1, 13, 2)
    ctx.beginPath()
    ctx.moveTo(4, -6)
    ctx.lineTo(16, -3)
    ctx.lineTo(16, 3)
    ctx.lineTo(4, 6)
    ctx.closePath()
    ctx.fillStyle = '#6B7A85'
    ctx.fill()
    ctx.strokeStyle = '#232F38'
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(19, 0, 7, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(120,220,255,0.35)'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(19, 0, 2.8, 0, Math.PI * 2)
    ctx.fillStyle = '#E1F5FE'
    ctx.fill()
    rr(ctx, -32, 13, 42, 3.4, 1.5)
    ctx.fillStyle = '#5F6E79'
    ctx.fill()
  } else if (kind === 'slit') {
    rr(ctx, -10, 13, 34, 4, 1.5)
    ctx.fillStyle = '#7C8B96'
    ctx.fill()
    const pg = ctx.createLinearGradient(-5, 0, 5, 0)
    pg.addColorStop(0, '#66757F')
    pg.addColorStop(0.4, '#B0BEC5')
    pg.addColorStop(1, '#3A4751')
    rr(ctx, -5, -17, 10, 32, 1.5)
    ctx.fillStyle = pg
    ctx.fill()
    ctx.strokeStyle = '#1F2A33'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.fillStyle = '#04121A'
    ctx.fillRect(-6, -4.4, 12, 2.4)
    ctx.fillRect(-6, 2, 12, 2.4)
    ctx.fillStyle = '#80DEEA'
    ctx.fillRect(-3.5, -4, 7, 1.1)
    ctx.fillRect(-3.5, 2.4, 7, 1.1)
    ctx.strokeStyle = 'rgba(128,222,234,0.65)'
    ctx.lineWidth = 0.9
    ctx.beginPath()
    ctx.arc(0, -3.2, 13, -0.5, 0.5)
    ctx.arc(0, 3.2, 15, -0.5, 0.5)
    ctx.stroke()
  } else if (kind === 'screen') {
    rr(ctx, -17, 14, 34, 4, 1.5)
    ctx.fillStyle = '#7C8B96'
    ctx.fill()
    rr(ctx, -13, -17, 26, 32, 2.5)
    ctx.fillStyle = '#2C3B47'
    ctx.fill()
    ctx.strokeStyle = 'rgba(130,160,180,0.6)'
    ctx.lineWidth = 1
    ctx.stroke()
    rr(ctx, -9, -14, 18, 26, 1.2)
    ctx.fillStyle = '#062018'
    ctx.fill()
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (let i = 0; i < 26; i++) {
      const yy = -14 + i
      const I = Math.pow(Math.cos((i / 26) * Math.PI * 5), 2)
      ctx.fillStyle = `rgba(92,255,176,${0.08 + 0.6 * I})`
      ctx.fillRect(-9, yy, 18, 1.2)
    }
    ctx.restore()
  } else {
    const g = ctx.createLinearGradient(-28, -16, 28, 16)
    g.addColorStop(0, '#E3E8EC')
    g.addColorStop(0.5, '#B4C0C8')
    g.addColorStop(1, '#7D8B96')
    rr(ctx, -28, -17, 56, 34, 5)
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = '#46545F'
    ctx.lineWidth = 1
    ctx.stroke()
    rr(ctx, -24, -13, 48, 26, 3)
    ctx.fillStyle = '#16232E'
    ctx.fill()
    rr(ctx, -21, -10, 28, 14, 2)
    ctx.fillStyle = '#04100C'
    ctx.fill()
    txt(ctx, '5000', -7, -3, { fs: 7.2, color: '#69F0AE', weight: 800, align: 'center' })
    rr(ctx, 9.5, -10, 12, 5.5, 1.5)
    ctx.fillStyle = '#E53935'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(15.5, 3, 3.4, 0, Math.PI * 2)
    ctx.fillStyle = '#33424E'
    ctx.fill()
    ctx.strokeStyle = '#FFD54F'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(15.5, 3)
    ctx.lineTo(18, 0.2)
    ctx.stroke()
  }
  ctx.restore()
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
export default function NbElectronDoubleSlitLab() {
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

  /* ---- 运行一步：逐个发射电子（慢动：前 2 s 每秒 4 个，之后加速到 3000 个） ---- */
  function stepRun(s, dt) {
    s.t = Math.min(s.t + dt, RUN_DUR)
    if (s.t >= RUN_DUR) {
      s.t = RUN_DUR
      s.running = false
      s.completed = true
      ensureCloud(s)
      const est = s.whichPath ? null : estimateFringeSpacingUm(s.cloud)
      s.recDy = est
      s.records.push({
        U: s.U,
        d: s.d,
        whichPath: s.whichPath,
        lam: deBrogliePm(s.U),
        dy: fringeSpacingUm(s.U, s.d),
        dyEst: est,
      })
      s.msg = doneMsg(s)
    }
  }

  function buildKey(s) {
    return [
      s.phase,
      ORDER.map(k => (s.installed[k] ? 1 : 0)).join(''),
      s.running ? 1 : 0,
      s.completed ? 1 : 0,
      s.t > 0 ? 1 : 0,
      s.U, s.d, s.whichPath ? 1 : 0,
      s.records.length,
      s.recDy == null ? '-' : s.recDy,
      s.msg,
    ].join('|')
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
      const N = electronsAt(s.t, RUN_DUR, N_TARGET)
      s.msg = `已暂停发射：已累积 N = ${N} / ${N_TARGET} 个电子。点「▶ 继续发射」接着累积到 ${N_TARGET} 个，或「↺ 清空重来」从 0 开始。`
      bump()
      return
    }
    if (s.completed) {
      resetRun(s, true)
    }
    s.running = true
    s.msg = RUN_MSG
    bump()
  }

  function rewind() {
    const s = S_.current
    if (s.phase !== 'run') return
    resetRun(s, true)
    s.msg = '已清空本次累积的电子（N = 0，测量记录保留）。点「▶ 开始发射电子」重新逐个累积。'
    bump()
  }

  function setU(v) {
    const s = S_.current
    if (s.phase !== 'run') return
    const uv = clampU(v)
    if (uv === s.U) return
    s.U = uv
    resetRun(s, true)
    const pm = fmtPm(uv)
    const dy = fmtDy(fringeSpacingUm(uv, s.d))
    s.msg = `加速电压设为 U = ${uv} V：电子动量 p = √(2mₑeU) 变大 → 德布罗意波长 λ = h/p = ${pm} pm，条纹间距 Δy = λL/d = ${dy} μm（U 越高 → λ 越短 → 条纹越密）。点「▶ 开始发射电子」重新累积。`
    bump()
  }

  function setD(d) {
    const s = S_.current
    if (s.phase !== 'run') return
    if (Math.abs(d - s.d) < 1e-6) return
    s.d = d
    resetRun(s, true)
    const dy = fmtDy(fringeSpacingUm(s.U, d))
    s.msg = `双缝缝距换为 d = ${d.toFixed(1)} μm：Δy = λL/d = ${dy} μm —— 缝距越大，条纹越密（Δy 与 d 成反比）。点「▶ 开始发射电子」重新累积。`
    bump()
  }

  function togglePath() {
    const s = S_.current
    if (s.phase !== 'run') return
    s.whichPath = !s.whichPath
    resetRun(s, true)
    s.msg = s.whichPath
      ? '路径探测器开启（理想思想实验）：每个电子都被“标记”了从哪条缝通过 → 两路径的相位关系被破坏，干涉条纹消失，屏上只剩一条宽亮带。点「▶ 开始发射电子」重新累积验证。'
      : '路径探测器关闭：电子从两条缝同时通过、相干叠加 → 重新出现明暗相间的干涉条纹。点「▶ 开始发射电子」重新累积。'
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
    for (const k of ORDER) {
      if (s.installed[k]) continue
      if (inGhost(GHOST_RECT[k], p)) {
        installPart(k)
        return
      }
    }
  }

  function onMove(e) {
    const s = S_.current
    const c = canvasRef.current
    if (!c) return
    let hand = false
    if (s.phase === 'build') {
      const p = toDesign(e)
      for (const k of ORDER) if (!s.installed[k] && inGhost(GHOST_RECT[k], p)) hand = true
    }
    c.style.cursor = hand ? 'pointer' : 'default'
  }

  /* ---- 渲染数据 ---- */
  const s = S_.current
  const next = ORDER.find(k => !s.installed[k])
  const stColor = s.phase === 'build' ? '#E65100' : s.running ? '#1565C0' : s.completed ? (s.whichPath ? '#C62828' : '#2E7D32') : '#37474F'
  const heading = statusHeading(s)
  const ck = s.completed
  const conclusion = ck ? conclusionText(s) : ''
  const pm = fmtPm(s.U)
  const dy = fringeSpacingUm(s.U, s.d)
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
          <span style={{ ...styles.benchSub, ...(compact ? { display: 'none' } : null) }}>{s.phase === 'build' ? '点橙色「▶」开始' : '点器材 / 换参数'}</span>
        </div>

        <div style={styles.palGrid}>
          {ORDER.map((k, idx) => {
            const info = PART_INFO[k]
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
                title={`${info.name}：${info.desc}`}
              >
                <PartThumb kind={k} small={compactSide} />
                <span style={styles.palName}>{compactSide ? `${idx + 1} ${info.short}` : info.short}{on ? ' ✓' : ''}</span>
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
            ▶ {NEXT_BTN[next || 'gun']}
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
            {/* 加速电压 U 滑块 */}
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.4 } : null) }}>⚡ {compact ? '加速电压 U' : '加速电压 U（拖滑块看条纹疏密）'}</span>
                <b style={{ ...styles.ctlVal, color: '#E65100', ...(compact ? { fontSize: 10 } : null) }}>{s.U} V</b>
              </div>
              <input
                type="range"
                className="res-slider"
                data-role="voltage"
                min={U_MIN}
                max={U_MAX}
                step={U_STEP}
                value={s.U}
                onChange={e => setU(parseFloat(e.target.value))}
                style={{ ...styles.slider, background: 'linear-gradient(90deg, #FFE082 0%, #FF8A65 45%, #7E57C2 100%)' }}
              />
              <div style={styles.sliderScale}>
                <span>1000 V</span>
                <span style={{ color: '#E65100', fontWeight: 800 }}>U↑ → λ↓ → 条纹变密</span>
                <span>10000 V</span>
              </div>
            </div>

            {/* 双缝缝距 d */}
            <div style={styles.optBox}>
              <div style={{ ...styles.optLabel, ...(compact ? { fontSize: 9 } : null) }}>📏 {compact ? '双缝缝距 d' : '双缝缝距 d（换一块双缝板）'}</div>
              <div style={styles.chipRow}>
                {D_OPTIONS.map(d => {
                  const on = Math.abs(s.d - d) < 1e-6
                  return (
                    <button
                      key={d}
                      type="button"
                      data-d={String(d)}
                      style={{ ...styles.optChip, ...(on ? styles.optChipOn : null), ...(compact ? { padding: '2px 1px', fontSize: 9.2 } : null) }}
                      onClick={() => setD(d)}
                    >
                      {d.toFixed(1)} μm
                    </button>
                  )
                })}
              </div>
            </div>

            {/* 路径探测器开关（思想实验） */}
            <button
              type="button"
              className="res-whichpath"
              data-act="whichpath"
              aria-pressed={s.whichPath}
              style={{ ...styles.pathBtn, ...(s.whichPath ? styles.pathBtnOn : null), ...(compact ? { padding: '5px 3px', fontSize: 9.4 } : null) }}
              onClick={togglePath}
              title="路径探测器（理想思想实验）：开启后每个电子被标记“从哪条缝通过”，干涉条纹消失"
            >
              🔎 路径探测器：{s.whichPath ? '开 → 条纹消失' : '关 → 不观测'}
            </button>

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
                {s.running ? '■ 暂停发射' : ck ? '↺ 再发射一次' : s.t > 0 ? '▶ 继续发射' : '▶ 开始发射电子'}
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
                { label: '波长 λ', value: `${pm} pm`, color: '#F9A825' },
                { label: s.whichPath ? '条纹 Δy' : '条纹间距 Δy', value: s.whichPath ? '—' : `${fmtDy(dy)} μm`, color: '#00838F' },
                { label: '路径探测', value: s.whichPath ? '开' : '关', color: s.whichPath ? '#C62828' : '#2E7D32' },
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
                <b style={{ color: ck ? (s.whichPath ? '#C62828' : '#2E7D32') : '#90A4AE' }}>{s.records.length ? `已测 ${s.records.length} 组${ck ? ' ✓' : ''}` : '未测'}</b>
              </div>
              {s.records.length === 0 ? (
                <span style={{ fontSize: 9, color: '#90A4AE' }}>还没有记录 —— 点「▶ 开始发射电子」累积到 3000 个，自动拟合 Δy 并记入下表</span>
              ) : (
                <div style={styles.recTable}>
                  <div style={{ ...styles.recTr, ...styles.recTh }}>
                    <span>U/V</span><span>λ/pm</span><span>Δy理</span><span>Δy测</span><span>路径</span>
                  </div>
                  {recs.map((r, i) => (
                    <div key={`${r.U}-${r.d}-${i}`} style={styles.recTr}>
                      <span style={{ color: '#E65100' }}>{r.U}</span>
                      <span style={{ color: '#B26A00' }}>{r.lam.toFixed(2)}</span>
                      <span style={{ color: '#00838F' }}>{r.whichPath ? '—' : r.dy.toFixed(2)}</span>
                      <span style={{ color: '#2E7D32' }}>{r.whichPath || r.dyEst == null ? '—' : r.dyEst.toFixed(2)}</span>
                      <span style={{ color: r.whichPath ? '#C62828' : '#546E7A' }}>{r.whichPath ? '开' : '关'}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {!compact && (
              <div style={styles.tipBox}>
                💡 <b>德布罗意波长</b> λ = h/√(2mₑeU)（h = 6.626×10⁻³⁴ J·s，mₑ = 9.11×10⁻³¹ kg，e = 1.60×10⁻¹⁹ C）；<b>双缝干涉</b>明纹间距 Δy = λL/d。Δy理的单位是 μm；Δy测 由 3000 个落点做周期拟合得到。屏上只放大显示 ±100 μm 视野。
              </div>
            )}

            {ck && (
              <div style={{ ...styles.conclusion, ...(s.whichPath ? styles.conclusionPath : null) }} data-role="conclusion">
                <b style={{ color: s.whichPath ? '#B71C1C' : '#2E7D32' }}>结论：</b>{conclusion}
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
  pathBtn: {
    width: '100%', borderWidth: 1.5, borderStyle: 'solid', borderColor: '#B0BEC5', background: '#F5F7FA', color: '#37474F',
    borderRadius: 8, padding: '6px 4px', fontSize: 10.2, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap', flexShrink: 0,
  },
  pathBtnOn: { borderColor: '#E57373', background: '#FFEBEE', color: '#C62828' },
  ctlBox: {
    display: 'flex', flexDirection: 'column', gap: 4, background: '#F8FAFC', border: '1px solid #E3EAF2',
    borderRadius: 8, padding: '5px 7px 5px', flexShrink: 0,
  },
  ctlHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  ctlLabel: { fontSize: 10.2, fontWeight: 800, color: '#37474F', whiteSpace: 'nowrap' },
  ctlVal: { fontSize: 10.2, fontWeight: 800, whiteSpace: 'nowrap' },
  slider: { width: '100%', height: 8, borderRadius: 999, appearance: 'none', WebkitAppearance: 'none', outline: 'none', margin: '6px 0 3px', cursor: 'pointer', accentColor: '#FB8C00', border: '1px solid rgba(120,144,156,0.35)' },
  sliderScale: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', fontSize: 8.6, color: '#90A4AE', gap: 3 },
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
  recTr: { display: 'grid', gridTemplateColumns: '0.9fr 0.95fr 0.9fr 0.9fr 0.5fr', alignItems: 'center', padding: '1.5px 1px', color: '#37474F', fontWeight: 700, borderTop: '1px solid #EEF2F6' },
  recTh: { color: '#90A4AE', fontSize: 8.0, fontWeight: 700, borderTop: 'none' },
  tipBox: {
    fontSize: 10, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8,
    padding: '5px 8px', lineHeight: 1.55,
  },
  conclusion: {
    background: '#F1F8E9', border: '1px solid #A5D6A7', borderRadius: 8, padding: '6px 8px',
    fontSize: 10.2, color: '#33691E', lineHeight: 1.6,
  },
  conclusionPath: { background: '#FFEBEE', border: '1px solid #EF9A9A', color: '#8E1B1B' },
  resetBtn: {
    width: '100%', border: '1px solid #CFD8DC', background: '#fff', color: '#546E7A', borderRadius: 8,
    padding: '6px 6px', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0,
  },
}