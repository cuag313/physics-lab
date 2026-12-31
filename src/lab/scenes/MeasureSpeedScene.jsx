/**
 * MeasureSpeedScene.jsx — 「测量平均速度」力学样板场景（Tab1 四步演示 + Tab2 自己动手）
 *
 * Tab1 四步（620×380 设计坐标，居中 0,0；斜面 100 cm = 440 px，1 cm = 4.4 px）：
 *   ① 认器材：斜面木板 / 垫木 h / 刻度尺（分度 1 mm）/ 小车（车头对 10.00 cm）/ 金属片（90.00 cm）/ 电子停表
 *   ② 测全程：小车由静止下滑 → 撞金属片「叮」停表 → s₁ = 80.00 cm、t₁ ≈ 1.80 s → v₁ = s₁/t₁ ≈ 0.44 m/s
 *   ③ 上下半程：同一运动过程里过中点记 t₂ ≈ 1.27 s，t₃ = t₁ − t₂ ≈ 0.53 s → v₃ > v₁ > v₂（越来越快）
 *   ④ 坡度与误差：缓坡 h=6 cm（t₁≈4.02 s、δ≈2.5%）vs 陡坡 h=20 cm（t₁≈1.04 s、δ≈9.6%）
 *
 * 物理口径见 measureSpeedModel.js（g=9.8，μ=0.05 为等效阻力系数示意值，垫高 h 默认 10.0 cm）。
 * 右侧六栏：实验目的 / 原理 / 器材 / 操作步骤 / 注意事项 / 结论，**加粗** 关键文字由 RichText 渲染。
 */
import { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import { useStageLayout } from '../utils/stageLayout'
import RichText from '../ui/RichText'
import NbMeasureSpeedLab from './NbMeasureSpeedLab'
import { useCompactUI } from '../utils/compactUI'
import { useHideMobileFit } from '../ui/MobileZoom'
import { FONT } from './brownianRig'
import {
  RAMP_LEN_CM, START_CM, PLATE_DEFAULT_CM, PLATE_MID_CM,
  H_MIN_CM, H_MAX_CM, H_DEFAULT_CM,
  rampAngleDeg, slopeAccel, splitRun, timeRelError, formatStopwatch,
} from './measureSpeedModel'

const DESIGN_W = 620
const DESIGN_H = 380
const MONO = 'Consolas, "Courier New", monospace'

const INK = '#37474F'
const C_RED = '#C62828'
const C_BLUE = '#1565C0'
const C_TEAL = '#00838F'
const C_ORANGE = '#E65100'
const C_GREEN = '#2E7D32'

/* —— 画布几何（与 Tab2 一致的 4.4 px/cm，实物 1:1 折算） —— */
const PPC = 4.4
const DESK_Y = 118
const RAMP_BX = 232
const RAMP_BY = DESK_Y
const BOARD_T = 1.5 * PPC
const RULER_TOP = 8.5
const RULER_H = 3.0 * PPC
const CAR_LEN = 10 * PPC
const CAR_H = 4 * PPC
const WHEEL_R = 1.2 * PPC
const PLATE_H = 5 * PPC
const PLATE_T = 0.9 * PPC
const MINI_PPC = 2.6 // 步骤④双小斜面：100 cm = 260 px

const A_DEF = slopeAccel(H_DEFAULT_CM)
const R_FULL = splitRun(H_DEFAULT_CM, PLATE_DEFAULT_CM, PLATE_MID_CM)
const R_SLOW = splitRun(H_MIN_CM, PLATE_DEFAULT_CM, PLATE_MID_CM)
const R_FAST = splitRun(H_MAX_CM, PLATE_DEFAULT_CM, PLATE_MID_CM)
const ERR_SLOW = timeRelError(R_SLOW.t1)
const ERR_FAST = timeRelError(R_FAST.t1)
const TH_DEF = rampAngleDeg(H_DEFAULT_CM)

const DUR = [5.0, 5.6, 6.6, 6.4]
const STEPS = [
  { short: '① 认器材', cap: '认识 6 件器材' },
  { short: '② 测全程', cap: '测全程平均速度' },
  { short: '③ 半程对比', cap: '上下半程比大小' },
  { short: '④ 坡度误差', cap: '坡度对误差的影响' },
]

const LESSON = {
  purpose: '用刻度尺和停表测小车下滑的平均速度，认识 **v = s/t**。',
  principle:
    '小车从斜面顶端由静止下滑，用刻度尺测路程 s（车头到金属片），用停表测时间 t，则 **v = s/t**。全程 v₁ = s₁/t₁；上半程 v₂ = s₂/t₂；下半程 v₃ = s₃/t₃，其中 s₃ = s₁ − s₂、**t₃ = t₁ − t₂**（同一运动过程，不能从斜面中部重新释放）。',
  apparatus:
    '① 斜面长木板（**100 cm**）② 垫高木块（h 可调）③ 刻度尺（分度 **1 mm**）④ 小车 ⑤ 金属片 ⑥ 电子停表（**0.01 s**）',
}

const HANDS_ON = {
  goal: '装配「测量平均速度」实验台：给斜面垫高一个小坡度，用刻度尺量出车头到金属片的距离 s，测出小车下滑的时间 t，算出平均速度 **v = s/t**；再改变金属片位置测上半程，比较全程、上半程、下半程的平均速度。',
  apparatus: '① 斜面长木板（100 cm）② 垫高木块（h = 6–20 cm）③ 刻度尺（0–100 cm，分度 1 mm）④ 小车（车头对准起点）⑤ 金属片 ⑥ 电子停表（分度 0.01 s）',
  steps: [
    '装：依次装配斜面木板、垫木、刻度尺、小车、金属片、电子停表',
    '调：拖动滑块设定垫高 h 与金属片位置，看清车头起点刻度 10.00 cm',
    '跑：点击「释放小车」，小车由静止下滑，撞上金属片时停表自动停止',
    '读：读停表 t 与路程 s = 金属片刻度 − 10.00 cm，再点「回起点」测第 2、3 次',
    '结：换一个金属片位置（如中点 50.00 cm）再测 3 次，自动求 t̄ 与 v̄ = s/t̄',
  ],
  note: '教学模型：斜面长木板 100 cm（1.0000 m），刻度尺分度 1 mm（读数 0.01 cm），车头起点刻度 10.00 cm，等效阻力系数 μ = 0.05（示意），g = 9.8 m/s²。金属片在底端默认 90.00 cm（全程 s₁ = 80.00 cm）；中点 50.00 cm（上半程 s₂ = 40.00 cm，下半程 s₃ = 40.00 cm）。电子停表含 ±0.05 s 固定序列反应误差，多次测量取平均可减小误差；h ≤ 5 cm 时加速度 ≤ 0 小车几乎不启动，故滑块下限取 6.0 cm。',
}

const STEP_GUIDE = [
  [
    '点击「▶ 演示」，依次认识斜面、垫木、刻度尺、小车、金属片、电子停表。',
    '看清两处刻度：**车头起点 10.00 cm**，金属片在底端 **90.00 cm**。',
    '路程 s = 90.00 − 10.00 = **80.00 cm**，是车头到金属片的距离。',
  ],
  [
    '点击「▶ 演示」：小车从斜面顶端由静止下滑，同时开始计时。',
    '盯住停表：撞上金属片听到「叮」就停表，读 **t₁ ≈ 1.80 s**。',
    '由 v₁ = s₁/t₁ 算全程平均速度：0.8000 m ÷ 1.80 s ≈ **0.44 m/s**。',
  ],
  [
    '点击「▶ 演示」：小车滑过中点时记 **t₂ ≈ 1.27 s**，到末端记 t₁ ≈ 1.80 s。',
    '上半程 v₂ = s₂/t₂ = 0.40 m ÷ 1.27 s ≈ **0.31 m/s**。',
    '下半程用 **t₃ = t₁ − t₂ ≈ 0.53 s**，v₃ = 0.40 m ÷ 0.53 s ≈ **0.76 m/s**。',
    '比较：**v₃ > v₁ > v₂**，小车沿斜面下滑越来越快。',
  ],
  [
    '点击「▶ 演示」，对比缓坡（h = 6 cm）与陡坡（h = 20 cm）两辆小车。',
    '停表按表误差取 Δt ≈ 0.1 s，相对误差 **δ = Δt / t₁**。',
    '缓坡 t₁ ≈ 4.02 s、δ ≈ **2.5%**；陡坡 t₁ ≈ 1.04 s、δ ≈ **9.6%**。',
    '结论：坡度小一点，运动慢、计时更准；但**不能小到小车不动**。',
  ],
]

const STEP_NOTES = [
  [
    '⚠ 刻度尺要估读到分度值的下一位：1 mm 分度读 **0.01 cm**。',
    '车头要对准起点刻度，路程不能用斜面全长代替。',
  ],
  [
    '⚠ 斜面坡度要小：过大运动太快，按表计时误差大。',
    '小车必须**由静止释放**，不能给它一个初速度。',
    '终点金属片发出撞击声，帮助及时停止计时。',
  ],
  [
    '⚠ 下半程**不能从斜面中点重新释放**来测 t₃。',
    '下半程时间只能用同一运动过程的 **t₃ = t₁ − t₂**。',
    '平均速度要指明哪一段路程；各段 v 不能直接相加求平均。',
  ],
  [
    '⚠ **h ≤ 5 cm** 时重力分力小于摩擦，小车几乎不启动。',
    '本演示按 Δt = 0.1 s 的按表误差估算，实际因人而异。',
    'Tab2 停表含 ±0.05 s 固定序列反应误差，多次测量取平均。',
  ],
]

const CONCLUSION = [
  '测平均速度：**v = s/t**；s 从车头起点 10.00 cm 量到金属片，刻度尺估读到 0.01 cm。',
  `全程：s₁ = 80.00 cm = 0.8000 m，t₁ = ${R_FULL.t1.toFixed(2)} s，v₁ = s₁/t₁ ≈ **${R_FULL.v1.toFixed(2)} m/s**。`,
  `v₂ ≈ ${R_FULL.v2.toFixed(2)} m/s < v₁ ≈ ${R_FULL.v1.toFixed(2)} m/s < v₃ ≈ ${R_FULL.v3.toFixed(2)} m/s：小车沿斜面下滑**越来越快**。`,
  `缓坡 δ ≈ ${(ERR_SLOW * 100).toFixed(1)}%，陡坡 δ ≈ ${(ERR_FAST * 100).toFixed(1)}%：坡度小计时更准，但 h ≤ 5 cm 小车不动。`,
]

/* —— 音效：撞击金属片「叮」（WebAudio，失败不影响演示） —— */
let AC = null
function ensureAudio() {
  try {
    const Ctor = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)
    if (!Ctor) return
    if (!AC) AC = new Ctor()
    if (AC.state === 'suspended') AC.resume()
  } catch { /* ignore */ }
}
function ding(strength = 1) {
  try {
    if (!AC) return
    const t0 = AC.currentTime
    for (const [f, g0, d] of [[1046.5, 0.16, 0.24], [1568, 0.1, 0.17], [2093, 0.05, 0.12]]) {
      const o = AC.createOscillator()
      const g = AC.createGain()
      o.type = 'sine'
      o.frequency.value = f
      g.gain.setValueAtTime(g0 * strength, t0)
      g.gain.exponentialRampToValueAtTime(0.0008, t0 + d)
      o.connect(g)
      g.connect(AC.destination)
      o.start(t0)
      o.stop(t0 + d + 0.02)
    }
  } catch { /* ignore */ }
}

/* —— 演示状态（纯函数，由时间 t 推演） —— */
function demoState(step, t, run) {
  const dur = DUR[step] || 0
  const tt = Math.min(Math.max(0, t), dur)
  const done = dur > 0 && t >= dur
  const st = {
    step, time: tt, running: run && !done, done,
    reveal: 0, hit: false, hitK: 0, midHit: false,
    carCm: START_CM, stopT: 0, carDist: 0,
    slowT: 0, fastT: 0, slowHit: false, fastHit: false,
  }
  if (step === 0) {
    st.reveal = Math.max(0, Math.min(6, Math.floor((tt - 0.25) / 0.55) + 1))
    return st
  }
  if (step === 1 || step === 2) {
    const T0 = 0.6
    const rt = Math.max(0, Math.min(R_FULL.t1, tt - T0))
    st.stopT = rt
    const dCm = 0.5 * A_DEF * 100 * rt * rt
    st.carCm = Math.min(PLATE_DEFAULT_CM, START_CM + dCm)
    st.carDist = (st.carCm - START_CM) * PPC
    st.midHit = rt >= R_FULL.t2
    st.hit = rt >= R_FULL.t1 - 1e-9
    if (st.hit) {
      st.carCm = PLATE_DEFAULT_CM
      st.stopT = R_FULL.t1
    }
    st.hitK = Math.max(0, Math.min(1, (tt - (T0 + R_FULL.t1)) / 0.3))
    return st
  }
  // step 3
  const T0 = 0.5
  const rt = Math.max(0, tt - T0)
  st.slowT = Math.min(rt, R_SLOW.t1)
  st.fastT = Math.min(rt, R_FAST.t1)
  st.slowHit = rt >= R_SLOW.t1
  st.fastHit = rt >= R_FAST.t1
  return st
}

function summaryText(step, st) {
  if (step === 0) return '认识 6 件器材：车头对准 10.00 cm，金属片放 90.00 cm，路程 s₁ = 80.00 cm'
  if (step === 1) {
    return st.hit
      ? `停表读数 t₁ = ${R_FULL.t1.toFixed(2)} s → v₁ = s₁/t₁ ≈ ${R_FULL.v1.toFixed(2)} m/s`
      : '小车由静止下滑，撞上金属片时停表记录全程时间 t₁'
  }
  if (step === 2) {
    return st.hit
      ? `v₂ ≈ ${R_FULL.v2.toFixed(2)} < v₁ ≈ ${R_FULL.v1.toFixed(2)} < v₃ ≈ ${R_FULL.v3.toFixed(2)} m/s：小车越来越快`
      : '过中点记 t₂，撞片记 t₁；t₃ = t₁ − t₂'
  }
  return ''
}

/* —— 画布基础工具 —— */
function rr(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2))
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, rad)
}

function text(ctx, s, x, y, { color = INK, fs = 10, weight = 600, align = 'left', baseline = 'alphabetic', font = FONT, maxWidth } = {}) {
  ctx.fillStyle = color
  ctx.font = `${weight} ${fs}px ${font}`
  ctx.textAlign = align
  ctx.textBaseline = baseline
  if (maxWidth) ctx.fillText(s, x, y, maxWidth)
  else ctx.fillText(s, x, y)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
}

function card(ctx, x, y, w, h, { fill = 'rgba(255,255,255,0.96)', stroke = '#DDE5ED', r = 10, shadow = true } = {}) {
  ctx.save()
  if (shadow) {
    ctx.shadowColor = 'rgba(38,50,56,0.12)'
    ctx.shadowBlur = 8
    ctx.shadowOffsetY = 2
  }
  rr(ctx, x, y, w, h, r)
  ctx.fillStyle = fill
  ctx.fill()
  ctx.restore()
  rr(ctx, x, y, w, h, r)
  ctx.strokeStyle = stroke
  ctx.lineWidth = 1
  ctx.stroke()
}

function arrow(ctx, x, y, dir) {
  ctx.beginPath()
  if (dir === 'up') {
    ctx.moveTo(x, y)
    ctx.lineTo(x - 3, y + 5.5)
    ctx.lineTo(x + 3, y + 5.5)
  } else {
    ctx.moveTo(x, y)
    ctx.lineTo(x - 3, y - 5.5)
    ctx.lineTo(x + 3, y - 5.5)
  }
  ctx.closePath()
  ctx.fillStyle = '#1565C0'
  ctx.fill()
}

function badge(ctx, x, y, n, on = true) {
  ctx.save()
  ctx.globalAlpha = on ? 1 : 0.3
  ctx.fillStyle = on ? '#F57C00' : '#90A4AE'
  ctx.beginPath()
  ctx.arc(x, y, 7, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#FFFFFF'
  ctx.lineWidth = 1.2
  ctx.stroke()
  text(ctx, String(n), x, y + 0.5, { color: '#FFFFFF', fs: 8.5, weight: 900, align: 'center', baseline: 'middle' })
  ctx.restore()
}

function geom(hCm, ppc = PPC, bx = RAMP_BX, by = RAMP_BY) {
  const th = (rampAngleDeg(hCm) * Math.PI) / 180
  const cos = Math.cos(th)
  const sin = Math.sin(th)
  const tx = bx - RAMP_LEN_CM * ppc * cos
  const ty = by - RAMP_LEN_CM * ppc * sin
  const pt = (cm) => ({ x: tx + cm * ppc * cos, y: ty + cm * ppc * sin })
  return { th, cos, sin, tx, ty, pt, ppc, bx, by }
}

function drawBackdrop(ctx, clean = false) {
  const bottom = clean ? 340 : 190
  const g = ctx.createLinearGradient(0, -190, 0, bottom)
  if (clean) {
    // 手机横屏纯演示：画布向下延伸到桌面木纹，避免底对齐缩放时下方露底
    const t = (49 + 190) / (bottom + 190)
    g.addColorStop(0, '#F7FAFD')
    g.addColorStop(Math.max(0, t - 0.002), '#EEF3F8')
    g.addColorStop(t, '#E6D2B0')
    g.addColorStop(1, '#C9A876')
  } else {
    g.addColorStop(0, '#F7FAFD')
    g.addColorStop(0.62, '#EEF3F8')
    g.addColorStop(0.63, '#E6D2B0')
    g.addColorStop(1, '#C9A876')
  }
  ctx.fillStyle = g
  ctx.fillRect(-310, -190, 620, bottom + 190)
  ctx.strokeStyle = '#A1887F'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(-310, DESK_Y)
  ctx.lineTo(310, DESK_Y)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(120,85,45,0.10)'
  ctx.lineWidth = 1
  const lines = clean ? 15 : 6
  for (let i = 0; i < lines; i++) {
    const y = DESK_Y + 11 + i * 11
    ctx.beginPath()
    ctx.moveTo(-310, y)
    for (let x = -310; x <= 310; x += 40) ctx.lineTo(x, y + Math.sin((x + i * 60) * 0.02) * 1.5)
    ctx.stroke()
  }
}

/** 小车侧面（局部旋转坐标：+x 沿斜面向下，原点=车头前端与板面的接触点） */
function drawCarLocal(ctx, frontX, wheelRot = 0, s = 1) {
  const L = CAR_LEN * s
  const H = CAR_H * s
  const wr = WHEEL_R * s
  const bodyH = 11.6 * s
  const top = -H
  const bot = -H + bodyH
  ctx.save()
  ctx.translate(frontX, 0)
  ctx.fillStyle = 'rgba(62,39,35,0.16)'
  ctx.beginPath()
  ctx.ellipse(-L / 2, 1.2 * s, L / 2 + 2 * s, 2.2 * s, 0, 0, Math.PI * 2)
  ctx.fill()
  const bg = ctx.createLinearGradient(0, top, 0, bot)
  bg.addColorStop(0, '#FF8A80')
  bg.addColorStop(0.45, '#E53935')
  bg.addColorStop(1, '#B71C1C')
  ctx.fillStyle = bg
  ctx.beginPath()
  ctx.moveTo(-L + 2 * s, bot)
  ctx.lineTo(-L + 1.5 * s, top + 2.5 * s)
  ctx.quadraticCurveTo(-L + 2 * s, top, -L + 6 * s, top)
  ctx.lineTo(-22 * s, top)
  ctx.quadraticCurveTo(-16 * s, top, -13 * s, top + 3.2 * s)
  ctx.lineTo(-5.5 * s, top + 3.2 * s)
  ctx.quadraticCurveTo(0, top + 3.4 * s, 0, top + 6.5 * s)
  ctx.lineTo(0, bot - 1.5 * s)
  ctx.quadraticCurveTo(0, bot, -2.2 * s, bot)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = '#8E1B1B'
  ctx.lineWidth = Math.max(0.6, 0.9 * s)
  ctx.stroke()
  // 车窗
  ctx.fillStyle = '#B3E5FC'
  ctx.beginPath()
  ctx.moveTo(-21.5 * s, top + 1.6 * s)
  ctx.lineTo(-15 * s, top + 1.6 * s)
  ctx.lineTo(-11.6 * s, top + 5.4 * s)
  ctx.lineTo(-21.5 * s, top + 5.4 * s)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = '#5C6BC0'
  ctx.lineWidth = Math.max(0.4, 0.6 * s)
  ctx.stroke()
  // 高光 + 车灯
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'
  ctx.lineWidth = Math.max(0.5, 1 * s)
  ctx.beginPath()
  ctx.moveTo(-L + 5 * s, top + 6.6 * s)
  ctx.lineTo(-14 * s, top + 6.6 * s)
  ctx.stroke()
  ctx.fillStyle = '#FFF59D'
  rr(ctx, -2.4 * s, top + 4.6 * s, 2.6 * s, 2.2 * s, 0.6 * s)
  ctx.fill()
  // 车轮（2 个，轮底与板面相切）
  for (const wx of [-8.5 * s, -35.5 * s]) {
    ctx.save()
    ctx.translate(wx, -wr)
    ctx.rotate(wheelRot)
    ctx.fillStyle = '#263238'
    ctx.beginPath()
    ctx.arc(0, 0, wr, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#90A4AE'
    ctx.beginPath()
    ctx.arc(0, 0, wr * 0.42, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#ECEFF1'
    ctx.lineWidth = Math.max(0.4, 0.9 * s)
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2
      ctx.beginPath()
      ctx.moveTo(Math.cos(a) * 1.6 * s, Math.sin(a) * 1.6 * s)
      ctx.lineTo(Math.cos(a) * (wr - 1.4 * s), Math.sin(a) * (wr - 1.4 * s))
      ctx.stroke()
    }
    ctx.restore()
  }
  ctx.restore()
}

/** 画整套斜面装置（默认整体比例 1:1，4.4 px/cm）；mini 模式按 MINI_PPC 折算、只画关键件 */
function drawRig(ctx, { hCm = H_DEFAULT_CM, carCm = START_CM, plateCm = PLATE_DEFAULT_CM, midLine = false, plateFlash = 0, wheelRot = 0, mini = null } = {}) {
  const ppc = mini ? MINI_PPC : PPC
  const g = mini ? geom(hCm, ppc, mini.bx, mini.by) : geom(hCm)
  const s = ppc / PPC
  // 垫木
  const bw = 6 * ppc
  const bTop = g.ty + 3 * s
  ctx.save()
  const bg = ctx.createLinearGradient(0, bTop, 0, g.by)
  bg.addColorStop(0, '#D9A967')
  bg.addColorStop(1, '#B07C3F')
  ctx.fillStyle = bg
  rr(ctx, g.tx + 1.5 * s, bTop, bw, Math.max(0, g.by - bTop), 2 * s)
  ctx.fill()
  ctx.strokeStyle = 'rgba(80,50,20,0.35)'
  ctx.lineWidth = Math.max(0.6, 1 * s)
  ctx.stroke()
  ctx.restore()
  // 高度标注 h
  if (!mini) {
    const dx = g.tx - 14
    ctx.save()
    ctx.strokeStyle = '#1565C0'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(dx, g.ty)
    ctx.lineTo(dx, g.by)
    ctx.stroke()
    ctx.setLineDash([3, 2])
    ctx.beginPath()
    ctx.moveTo(dx, g.ty)
    ctx.lineTo(g.tx + 2, g.ty)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(dx, g.by)
    ctx.lineTo(g.tx + 2, g.by)
    ctx.stroke()
    ctx.setLineDash([])
    arrow(ctx, dx, g.ty, 'up')
    arrow(ctx, dx, g.by, 'down')
    ctx.restore()
    text(ctx, `h = ${hCm.toFixed(1)} cm`, dx - 6, (g.ty + g.by) / 2 + 3, { color: C_BLUE, fs: 9.5, weight: 800, align: 'right' })
  }

  ctx.save()
  ctx.translate(g.tx, g.ty)
  ctx.rotate(g.th)
  ctx.scale(s, s)
  // 木板
  const bgr = ctx.createLinearGradient(0, 0, 0, BOARD_T)
  bgr.addColorStop(0, '#E3C08D')
  bgr.addColorStop(1, '#B88A55')
  rr(ctx, 0, 0, RAMP_LEN_CM * PPC, BOARD_T, 2)
  ctx.fillStyle = bgr
  ctx.fill()
  ctx.strokeStyle = 'rgba(74,48,20,0.55)'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.strokeStyle = 'rgba(100,65,25,0.14)'
  ctx.lineWidth = 1
  for (let i = 0; i < 14; i++) {
    const xx = 14 + i * 31
    ctx.beginPath()
    ctx.moveTo(xx, 1.2)
    ctx.lineTo(xx + 18, 1.2)
    ctx.stroke()
  }
  // 刻度尺（平行贴在木板下沿）
  if (!mini) {
    ctx.fillStyle = '#FFF8DC'
    rr(ctx, 0, RULER_TOP, 440, RULER_H, 1.5)
    ctx.fill()
    ctx.strokeStyle = '#B9A77A'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.strokeStyle = '#5D4A1F'
    for (let k = 0; k <= 200; k++) {
      const x = k * (PPC / 2)
      if (x > 440.01) break
      const is10 = k % 20 === 0
      const is5 = k % 10 === 0
      const is1 = k % 2 === 0
      const len = is10 ? RULER_H * 0.62 : is5 ? RULER_H * 0.5 : is1 ? RULER_H * 0.36 : RULER_H * 0.22
      ctx.lineWidth = is10 ? 1.1 : 0.6
      ctx.beginPath()
      ctx.moveTo(x, RULER_TOP + 0.5)
      ctx.lineTo(x, RULER_TOP + 0.5 + len)
      ctx.stroke()
      if (is10) {
        text(ctx, String(k / 2), x + 1.5, RULER_TOP + RULER_H - 1.2, { color: '#4E342E', fs: 6.5, weight: 700 })
      }
    }
    text(ctx, 'cm', 430, RULER_TOP + 8, { color: '#6D4C41', fs: 6.5, weight: 800 })
  }
  // 中点辅助线
  if (midLine) {
    const mx = PLATE_MID_CM * PPC
    ctx.strokeStyle = 'rgba(21,101,192,0.75)'
    ctx.lineWidth = 1.2
    ctx.setLineDash([4, 3])
    ctx.beginPath()
    ctx.moveTo(mx, -26)
    ctx.lineTo(mx, BOARD_T + 2)
    ctx.stroke()
    ctx.setLineDash([])
    text(ctx, '中点 50.00 cm', mx + 4, -27, { color: C_BLUE, fs: 8, weight: 800 })
  }
  // 金属片
  ctx.save()
  ctx.translate(plateCm * PPC, 0)
  const pg = ctx.createLinearGradient(-PLATE_T / 2, 0, PLATE_T / 2, 0)
  pg.addColorStop(0, '#B0BEC5')
  pg.addColorStop(0.5, '#ECEFF1')
  pg.addColorStop(1, '#78909C')
  ctx.fillStyle = pg
  rr(ctx, -PLATE_T / 2, -PLATE_H, PLATE_T, PLATE_H + 1, 0.7)
  ctx.fill()
  ctx.strokeStyle = '#455A64'
  ctx.lineWidth = 0.8
  ctx.stroke()
  ctx.fillStyle = '#546E7A'
  rr(ctx, -PLATE_T / 2 - 3, -2, PLATE_T + 6, 3, 1)
  ctx.fill()
  ctx.restore()
  // 小车
  drawCarLocal(ctx, carCm * PPC, wheelRot, 1)
  ctx.restore()

  // 撞片闪光
  if (plateFlash > 0) {
    const p = g.pt(plateCm)
    ctx.save()
    ctx.translate(p.x, p.y - PLATE_H * 1 - 4)
    ctx.globalAlpha = plateFlash
    ctx.fillStyle = '#FF9800'
    for (let i = 0; i < 6; i++) {
      ctx.save()
      ctx.rotate(-Math.PI * 0.9 + i * 0.36)
      ctx.beginPath()
      ctx.moveTo(8, -1.6)
      ctx.lineTo(20, 0)
      ctx.lineTo(8, 1.6)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
    }
    text(ctx, '叮！', 18, -14, { color: C_RED, fs: 13, weight: 900 })
    ctx.restore()
  }
  return g
}

function drawStopwatch(ctx, x, y, { t = 0, active = false, big = false } = {}) {
  const w = big ? 62 : 7 * PPC
  const h = big ? 34 : 6 * PPC
  const faceH = big ? 17 : 12.5
  const faceW = w - (big ? 10 : 6)
  const fs = big ? 9.4 : 8.2
  ctx.save()
  ctx.fillStyle = 'rgba(38,50,56,0.18)'
  ctx.beginPath()
  ctx.ellipse(x + w / 2, y + h + 1.5, w * 0.5, 2.6, 0, 0, Math.PI * 2)
  ctx.fill()
  const g = ctx.createLinearGradient(0, y, 0, y + h)
  g.addColorStop(0, '#4F5D68')
  g.addColorStop(1, '#2B363F')
  ctx.fillStyle = g
  rr(ctx, x, y, w, h, big ? 5 : 4)
  ctx.fill()
  ctx.strokeStyle = '#1C262D'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.fillStyle = '#FB8C00'
  rr(ctx, x + (big ? 8 : 5), y - 2.6, big ? 10 : 7.5, 3.2, 1.2)
  ctx.fill()
  ctx.fillStyle = '#B0BEC5'
  rr(ctx, x + w - (big ? 18 : 12.5), y - 2.6, big ? 10 : 7.5, 3.2, 1.2)
  ctx.fill()
  ctx.fillStyle = active ? '#C8F7C5' : '#BFE3C0'
  rr(ctx, x + (big ? 5 : 3), y + 7, faceW, faceH, 1.8)
  ctx.fill()
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'
  ctx.lineWidth = 0.7
  ctx.stroke()
  /* 数字左右各留白：按显示区宽度内缩绘制，避免数字贴边/溢出 */
  text(ctx, formatStopwatch(t), x + w / 2, y + 7 + faceH / 2, { color: '#1B3A1B', fs, weight: 800, align: 'center', baseline: 'middle', font: MONO, maxWidth: faceW - (big ? 8 : 2) })
  text(ctx, '电子停表', x + w / 2, y + h - (big ? 5.2 : 4), { color: '#CFD8DC', fs: big ? 6.6 : 5.8, weight: 700, align: 'center' })
  ctx.restore()
}

/* 步骤④两张小卡片右上角的小电子停表 */
function drawMiniStopwatch(ctx, x, y, { t = 0, active = false } = {}) {
  const w = 54
  const h = 26
  ctx.save()
  ctx.fillStyle = 'rgba(38,50,56,0.16)'
  ctx.beginPath()
  ctx.ellipse(x + w / 2, y + h + 1.2, w * 0.48, 2, 0, 0, Math.PI * 2)
  ctx.fill()
  const g = ctx.createLinearGradient(0, y, 0, y + h)
  g.addColorStop(0, '#4F5D68')
  g.addColorStop(1, '#2B363F')
  ctx.fillStyle = g
  rr(ctx, x, y, w, h, 4)
  ctx.fill()
  ctx.strokeStyle = '#1C262D'
  ctx.lineWidth = 0.8
  ctx.stroke()
  ctx.fillStyle = '#FB8C00'
  rr(ctx, x + 7, y - 2.2, 8, 2.8, 1)
  ctx.fill()
  ctx.fillStyle = '#B0BEC5'
  rr(ctx, x + w - 15, y - 2.2, 8, 2.8, 1)
  ctx.fill()
  ctx.fillStyle = active ? '#C8F7C5' : '#BFE3C0'
  rr(ctx, x + 4, y + 4.5, w - 8, 17, 1.6)
  ctx.fill()
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'
  ctx.lineWidth = 0.6
  ctx.stroke()
  text(ctx, formatStopwatch(t), x + w / 2, y + 13.4, { color: '#1B3A1B', fs: 8.2, weight: 800, align: 'center', baseline: 'middle', font: MONO, maxWidth: w - 16 })
  ctx.restore()
}

function drawInfoCard(ctx) {
  card(ctx, 44, -184, 260, 46, { r: 9 })
  text(ctx, `垫高 h = ${H_DEFAULT_CM.toFixed(1)} cm ｜ 倾角 θ = ${TH_DEF.toFixed(1)}°`, 174, -166, { color: '#455A64', fs: 9.6, weight: 800, align: 'center' })
  text(ctx, `加速度 a = ${A_DEF.toFixed(2)} m/s²（教学模型 μ = 0.05）`, 174, -150, { color: '#78909C', fs: 8.4, weight: 600, align: 'center' })
}

/* —— 步骤① 认器材 —— */
function drawStep0(ctx, st, clean = false) {
  const g = drawRig(ctx)
  if (!clean) drawInfoCard(ctx)
  if (!clean) {
    const items = [
      ['斜面长木板  100 cm，一端垫高成小坡度'],
      [`垫木  h = ${H_DEFAULT_CM.toFixed(1)} cm（倾角 θ ≈ ${TH_DEF.toFixed(1)}°）`],
      ['刻度尺  0～100 cm，分度值 1 mm（读 0.01 cm）'],
      ['小车  车头对准起点刻度 10.00 cm'],
      ['金属片  放在底端 90.00 cm（可挪动）'],
      ['电子停表  分度值 0.01 s，撞片即停'],
    ]
    // 左侧图例卡
    card(ctx, -302, -184, 282, 127, { r: 10 })
    text(ctx, '认识器材（编号对应图中位置）', -290, -168, { color: '#263238', fs: 10.5, weight: 800 })
    items.forEach(([label], i) => {
      const on = i < st.reveal
      const y = -151 + i * 15.6
      ctx.save()
      ctx.globalAlpha = on ? 1 : 0.32
      ctx.fillStyle = on ? '#F57C00' : '#90A4AE'
      ctx.beginPath()
      ctx.arc(-285, y - 3, 5.6, 0, Math.PI * 2)
      ctx.fill()
      text(ctx, String(i + 1), -285, y - 2.6, { color: '#FFFFFF', fs: 7.6, weight: 900, align: 'center', baseline: 'middle' })
      text(ctx, label, -276, y, { color: on ? '#37474F' : '#90A4AE', fs: 9, weight: on ? 700 : 600 })
      ctx.restore()
    })
  }

  // 编号徽章（与图例一一对应）
  ctx.save()
  ctx.translate(g.tx, g.ty)
  ctx.rotate(g.th)
  badge(ctx, 300, -11, 1, st.reveal > 0)
  badge(ctx, 150, RULER_TOP + RULER_H / 2, 3, st.reveal > 2)
  badge(ctx, 20, -CAR_H - 9, 4, st.reveal > 3)
  ctx.restore()
  badge(ctx, g.tx + 3 * PPC, (g.ty + 3 + DESK_Y) / 2, 2, st.reveal > 1)
  const pp = g.pt(PLATE_DEFAULT_CM)
  badge(ctx, pp.x + 10, pp.y - PLATE_H - 9, 5, st.reveal > 4)
  badge(ctx, clean ? -296 + 62 / 2 : -296 + 7 * PPC / 2 + 8, clean ? 122 : 124, 6, st.reveal > 5)

  // 右侧：路程要点卡（手机横屏演示区不放文字说明，内容见右栏操作步骤/结论）
  if (!clean) {
    card(ctx, 36, 14, 266, 52, { r: 9, fill: 'rgba(255,255,255,0.94)' })
    text(ctx, '路程 s = 金属片刻度 − 车头起点刻度', 169, 33, { color: '#455A64', fs: 9.6, weight: 800, align: 'center' })
    text(ctx, '= 90.00 cm − 10.00 cm = 80.00 cm', 169, 54, { color: C_TEAL, fs: 11.5, weight: 800, align: 'center', font: MONO })
  }

  drawStopwatch(ctx, -296, 132, { t: 0, big: clean })
}

/* —— 步骤② 测全程 —— */
function drawStep1(ctx, st, clean = false) {
  const g = drawRig(ctx, { carCm: st.carCm, plateFlash: st.hit ? 1 - st.hitK : 0, wheelRot: st.carDist / WHEEL_R })
  if (!clean) drawInfoCard(ctx)
  drawStopwatch(ctx, -296, 132, { t: st.stopT, active: st.running && !st.hit, big: clean })
  void g
  if (clean) return

  // 左上读数卡
  card(ctx, -302, -184, 284, 80, { r: 10 })
  text(ctx, '电子停表 t', -290, -166, { color: '#78909C', fs: 9.4, weight: 700 })
  text(ctx, formatStopwatch(st.stopT), -30, -163, { color: st.hit ? C_RED : '#546E7A', fs: 21, weight: 800, align: 'right', font: MONO })
  text(ctx, '路程 s₁', -290, -141, { color: '#78909C', fs: 9.4, weight: 700 })
  text(ctx, '80.00 cm（0.8000 m）', -30, -141, { color: C_TEAL, fs: 12, weight: 800, align: 'right' })
  ctx.strokeStyle = '#EEF2F6'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(-292, -132)
  ctx.lineTo(-28, -132)
  ctx.stroke()
  text(ctx, '平均速度 v₁ = s₁ / t₁', -290, -116, { color: '#78909C', fs: 9.4, weight: 700 })
  text(ctx, st.hit ? `≈ ${R_FULL.v1.toFixed(2)} m/s` : '？', -30, -114, { color: st.hit ? C_ORANGE : '#B0BEC5', fs: 15, weight: 800, align: 'right' })

  if (!st.hit) {
    text(ctx, '▶ 小车从顶端由静止下滑，撞上金属片「叮」时停表停止计时', 0, -56, { color: '#607D8B', fs: 11, weight: 700, align: 'center' })
    return
  }
  // 公式卡
  card(ctx, -302, -90, 316, 72, { r: 10 })
  text(ctx, 'v₁ = s₁ / t₁', -288, -69, { color: C_BLUE, fs: 13, weight: 800 })
  text(ctx, `= 0.8000 m ÷ ${R_FULL.t1.toFixed(2)} s`, -288, -50, { color: '#455A64', fs: 10.6, weight: 700, font: MONO })
  text(ctx, `≈ ${R_FULL.v1.toFixed(2)} m/s`, -288, -27, { color: C_ORANGE, fs: 16, weight: 800, font: MONO })
  card(ctx, 26, -90, 276, 72, { r: 10, fill: 'rgba(255,248,231,0.95)', stroke: '#E6C37A' })
  text(ctx, '平均速度表示整段路程的平均快慢，', 40, -66, { color: '#8A5A00', fs: 9.8, weight: 700 })
  text(ctx, '不是某一时刻的瞬时速度；', 40, -50, { color: '#8A5A00', fs: 9.8, weight: 700 })
  text(ctx, '计算时路程单位要换算成 m。', 40, -34, { color: '#8A5A00', fs: 9.8, weight: 700 })
}

/* —— 步骤③ 上下半程对比 —— */
function drawStep2(ctx, st, clean = false) {
  drawRig(ctx, { carCm: st.carCm, midLine: true, plateFlash: st.hit ? 1 - st.hitK : 0, wheelRot: st.carDist / WHEEL_R })
  if (clean) {
    drawStopwatch(ctx, -296, 132, { t: st.stopT, active: st.running && !st.hit, big: true })
    return
  }

  card(ctx, -302, -184, 284, 80, { r: 10 })
  text(ctx, '电子停表 t', -290, -166, { color: '#78909C', fs: 9.4, weight: 700 })
  text(ctx, formatStopwatch(st.stopT), -30, -163, { color: st.hit ? C_RED : '#546E7A', fs: 21, weight: 800, align: 'right', font: MONO })
  text(ctx, '过中点时刻 t₂', -290, -141, { color: '#78909C', fs: 9.4, weight: 700 })
  text(ctx, st.midHit ? `${R_FULL.t2.toFixed(2)} s` : '—', -30, -141, { color: C_BLUE, fs: 12, weight: 800, align: 'right' })
  ctx.strokeStyle = '#EEF2F6'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(-292, -132)
  ctx.lineTo(-28, -132)
  ctx.stroke()
  text(ctx, '全程时间 t₁', -290, -116, { color: '#78909C', fs: 9.4, weight: 700 })
  text(ctx, st.hit ? `${R_FULL.t1.toFixed(2)} s` : '—', -30, -116, { color: st.hit ? C_ORANGE : '#B0BEC5', fs: 13, weight: 800, align: 'right' })

  card(ctx, 44, -184, 260, 46, { r: 9 })
  text(ctx, `垫高 h = ${H_DEFAULT_CM.toFixed(1)} cm ｜ 倾角 θ = ${TH_DEF.toFixed(1)}°`, 174, -166, { color: '#455A64', fs: 9.6, weight: 800, align: 'center' })
  text(ctx, '同一运动过程：t₃ = t₁ − t₂，s₃ = s₁ − s₂', 174, -150, { color: '#78909C', fs: 8.4, weight: 600, align: 'center' })

  if (!st.hit) {
    if (st.midHit) {
      text(ctx, `✓ 过中点 50.00 cm：t₂ = ${R_FULL.t2.toFixed(2)} s`, 0, -56, { color: C_BLUE, fs: 11.5, weight: 800, align: 'center' })
    } else {
      text(ctx, '▶ 小车下滑：过中点 50.00 cm 记 t₂，撞金属片记 t₁', 0, -56, { color: '#607D8B', fs: 11, weight: 700, align: 'center' })
    }
    return
  }

  // 三段速度对比卡
  ctx.save()
  ctx.globalAlpha = Math.max(0.25, st.hitK)
  card(ctx, -302, -96, 604, 92, { r: 10 })
  text(ctx, '同一运动过程 · 三段平均速度比大小（v = s / t）', -290, -82, { color: '#455A64', fs: 10, weight: 800 })
  const rows = [
    { name: '上半程', s: '0.40 m', t: `${R_FULL.t2.toFixed(2)} s`, v: R_FULL.v2, color: C_BLUE },
    { name: '全程', s: '0.80 m', t: `${R_FULL.t1.toFixed(2)} s`, v: R_FULL.v1, color: C_ORANGE },
    { name: '下半程', s: '0.40 m', t: `${R_FULL.t3.toFixed(2)} s`, v: R_FULL.v3, color: C_RED },
  ]
  const x0 = -104
  const maxW = 150
  rows.forEach((r, i) => {
    const y = -61 + i * 20
    text(ctx, `${r.name}  s=${r.s}  t=${r.t}`, -290, y + 4, { color: r.color, fs: 9.4, weight: 800 })
    ctx.fillStyle = '#ECEFF1'
    rr(ctx, x0, y - 5.5, maxW, 11, 5.5)
    ctx.fill()
    const w = Math.max(6, (r.v / 0.8) * maxW)
    const lg = ctx.createLinearGradient(x0, 0, x0 + w, 0)
    lg.addColorStop(0, r.color)
    lg.addColorStop(1, '#FFCC80')
    ctx.fillStyle = r.color
    rr(ctx, x0, y - 5.5, w, 11, 5.5)
    ctx.fill()
    ctx.fillStyle = lg
    rr(ctx, x0, y - 5.5, w, 11, 5.5)
    ctx.fill()
    text(ctx, `v = ${r.v.toFixed(2)} m/s`, 52, y + 4, { color: r.color, fs: 10.2, weight: 800, font: MONO })
  })
  // 结论徽章
  rr(ctx, 176, -66, 122, 28, 14)
  ctx.fillStyle = '#FFF3E0'
  ctx.fill()
  ctx.strokeStyle = '#FB8C00'
  ctx.lineWidth = 1.2
  ctx.stroke()
  text(ctx, 'v₃ > v₁ > v₂', 237, -54, { color: C_RED, fs: 12.5, weight: 900, align: 'center', baseline: 'middle', font: MONO })
  text(ctx, '小车下滑越来越快', 237, -28, { color: '#6D4C41', fs: 9.4, weight: 800, align: 'center' })
  ctx.restore()
}

/* —— 步骤④ 坡度对计时误差的影响（双小画布） —— */
function drawMiniHalf(ctx, { cx, hCm, tNow, hit, color, title, verdict, err, idx }) {
  const left = cx - 148
  card(ctx, left, -106, 296, 244, { r: 12 })
  // 标题
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(left + 18, -86, 4.5, 0, Math.PI * 2)
  ctx.fill()
  text(ctx, title, left + 28, -82, { color, fs: 11, weight: 800 })
  /* 每张小卡片右上角各有一块电子停表，缓坡/陡坡同步计时 */
  drawMiniStopwatch(ctx, left + 296 - 54 - 12, -98, { t: tNow, active: tNow > 0 && !hit })

  // 小斜面几何：底端（100 cm 处）固定在 (bx, baseY)
  const bx = cx + 118
  const baseY = 64
  const th = (rampAngleDeg(hCm) * Math.PI) / 180
  const acc = slopeAccel(hCm)
  const carD = 0.5 * acc * 100 * tNow * tNow
  const carCm = Math.min(PLATE_DEFAULT_CM, START_CM + carD)
  drawRig(ctx, {
    hCm, carCm, plateCm: PLATE_DEFAULT_CM,
    wheelRot: ((carCm - START_CM) * MINI_PPC) / (WHEEL_R * (MINI_PPC / PPC)),
    mini: { bx, by: baseY },
  })

  // 撞击小星
  if (hit) {
    const ppX = bx - (100 - PLATE_DEFAULT_CM) * MINI_PPC * Math.cos(th)
    const ppY = baseY - (100 - PLATE_DEFAULT_CM) * MINI_PPC * Math.sin(th) - 5 * MINI_PPC
    text(ctx, '叮', ppX + 8, ppY - 4, { color: C_RED, fs: 10, weight: 900 })
  }

  // 读数区
  text(ctx, `t₁ = ${(hit ? (idx === 0 ? R_SLOW.t1 : R_FAST.t1) : tNow).toFixed(2)} s`, cx, 104, { color, fs: 14.5, weight: 800, align: 'center', font: MONO })
  if (hit) {
    const pct = (err * 100).toFixed(1)
    text(ctx, `δ ≈ ${pct}% · ${verdict}`, cx, 124, { color: idx === 0 ? C_GREEN : C_RED, fs: 10.2, weight: 800, align: 'center' })
  } else {
    text(ctx, 'δ = Δt / t₁ 待测…', cx, 124, { color: '#90A4AE', fs: 9.6, weight: 600, align: 'center' })
  }
}

function drawStep3(ctx, st, clean = false) {
  // 顶部说明（手机横屏演示区不画文字说明）
  if (!clean) {
    text(ctx, '坡度对计时误差的影响', -302, -164, { color: '#263238', fs: 13, weight: 800 })
    text(ctx, '停表按表反应误差取 Δt = 0.1 s · 相对误差 δ = Δt / t₁，δ 越小计时越准', -302, -146, { color: '#607D8B', fs: 9.8, weight: 600 })
    rr(ctx, 128, -176, 174, 22, 11)
    ctx.fillStyle = '#FFF3E0'
    ctx.fill()
    ctx.strokeStyle = '#FB8C00'
    ctx.lineWidth = 1.1
    ctx.stroke()
    text(ctx, '⚠ h ≤ 5 cm 小车几乎不启动', 215, -164.4, { color: C_ORANGE, fs: 9.2, weight: 800, align: 'center', baseline: 'middle' })
  }

  drawMiniHalf(ctx, {
    cx: -154, hCm: H_MIN_CM, tNow: st.slowT, hit: st.slowHit, idx: 0,
    color: C_TEAL, title: `缓坡 h = ${H_MIN_CM.toFixed(1)} cm`, err: ERR_SLOW, verdict: '运动慢，计时更准 ✓',
  })
  drawMiniHalf(ctx, {
    cx: 154, hCm: H_MAX_CM, tNow: st.fastT, hit: st.fastHit, idx: 1,
    color: C_RED, title: `陡坡 h = ${H_MAX_CM.toFixed(1)} cm`, err: ERR_FAST, verdict: '运动快，误差偏大 ✗',
  })

  // 底部结论条（手机横屏演示区不画，右栏有实验结论）
  if (!clean) {
    card(ctx, -302, 146, 604, 36, { r: 10, fill: 'rgba(255,248,231,0.96)', stroke: '#E6C37A' })
    text(ctx, '坡度小 → 小车慢、t₁ 长 → δ = Δt / t₁ 小 → 计时更准；但 h ≤ 5 cm 时小车几乎不启动。', 0, 167, { color: '#8A5A00', fs: 10.2, weight: 800, align: 'center' })
  }
}

function drawSummary(ctx, txt) {
  if (!txt) return
  ctx.save()
  ctx.font = `800 10.4px ${FONT}`
  const w = Math.min(600, ctx.measureText(txt).width + 34)
  rr(ctx, -w / 2, 163, w, 23, 11.5)
  ctx.fillStyle = 'rgba(38,50,56,0.82)'
  ctx.fill()
  text(ctx, txt, 0, 175, { color: '#FFFFFF', fs: 10.4, weight: 700, align: 'center', baseline: 'middle' })
  ctx.restore()
}

/* 手机横屏纯演示：用顶部两条轻提示卡 + 底部结论条做视觉平衡，不遮挡器材 */
function drawCleanTopBar(ctx, st, step) {
  let left = ''
  let right = ''
  if (step === 0) {
    left = '认识 6 件器材 · 编号对应图中位置'
    right = `h = ${H_DEFAULT_CM.toFixed(1)} cm · θ = ${TH_DEF.toFixed(1)}° · a = ${A_DEF.toFixed(2)} m/s²`
  } else if (step === 1) {
    left = '测全程 s₁ = 80.00 cm = 0.8000 m'
    right = `t = ${formatStopwatch(st.stopT)} · s₁ = 80.00 cm`
  } else if (step === 2) {
    left = '上半程 s₂ = 40.00 cm · 下半程 s₃ = 40.00 cm'
    right = `t₂ = ${st.midHit ? R_FULL.t2.toFixed(2) : '—'} s · t₁ = ${st.hit ? R_FULL.t1.toFixed(2) : '—'} s`
  }
  const drawChip = (x, w, txt, accent, fill, stroke) => {
    card(ctx, x, 4, w, 27, { r: 13.5, fill, stroke })
    ctx.fillStyle = accent
    ctx.beginPath()
    ctx.arc(x + 12, 17.5, 3.1, 0, Math.PI * 2)
    ctx.fill()
    text(ctx, txt, x + 20, 18, { color: '#37474F', fs: 10.2, weight: 800, baseline: 'middle', maxWidth: w - 28 })
  }
  drawChip(-302, 292, left, '#0E7490', 'rgba(255,255,255,0.94)', '#D6E4EC')
  drawChip(-2, 244, right, '#F57C00', 'rgba(255,248,231,0.95)', '#E6C37A')
}

function drawCleanSummary(ctx, txt, centerX, top, maxW, fsBase = 12) {
  if (!txt) return
  let fs = fsBase
  ctx.save()
  ctx.font = `800 ${fs}px ${FONT}`
  let tw = ctx.measureText(txt).width
  if (tw + 38 > maxW) {
    fs = Math.max(9.6, (fsBase * (maxW - 38)) / Math.max(1, tw))
    ctx.font = `800 ${fs}px ${FONT}`
    tw = ctx.measureText(txt).width
  }
  const w = Math.min(maxW, tw + 38)
  rr(ctx, centerX - w / 2, top, w, 28, 14)
  ctx.fillStyle = 'rgba(38,50,56,0.84)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.16)'
  ctx.lineWidth = 1
  ctx.stroke()
  text(ctx, txt, centerX, top + 14.5, { color: '#FFFFFF', fs, weight: 800, align: 'center', baseline: 'middle' })
  ctx.restore()
}

function drawScene(ctx, st, step, clean = false) {
  drawBackdrop(ctx, clean)
  if (clean && step < 3) drawCleanTopBar(ctx, st, step)
  if (step === 0) drawStep0(ctx, st, clean)
  else if (step === 1) drawStep1(ctx, st, clean)
  else if (step === 2) drawStep2(ctx, st, clean)
  else drawStep3(ctx, st, clean)
  if (clean) {
    if (step < 3) drawCleanSummary(ctx, summaryText(step, st), -30, 268, 520, 12)
    else drawCleanSummary(ctx, '坡度小 → 小车慢、t₁ 长 → δ = Δt / t₁ 小 → 计时更准；h ≤ 5 cm 时小车几乎不启动', 0, 152, 560, 10.8)
  } else if (step !== 3) {
    drawSummary(ctx, summaryText(step, st))
  }
}

/* ============================ 组件 ============================ */
export default function MeasureSpeedScene() {
  const compact = useCompactUI()
  const { portrait } = useStageLayout()
  /* 手机横屏（非竖持堆叠）：演示区只留器材动画，步骤按钮移到右栏，画布内不画上下文字条 */
  const cleanLandscape = compact && !portrait
  /* 手机横屏纯演示画布已经铺满左侧，藏掉「全览」浮钮，避免误触后被缩成 0.8× 露出四周黑边 */
  useHideMobileFit(cleanLandscape)
  const cleanRef = useRef(cleanLandscape)
  cleanRef.current = cleanLandscape

  const initialTab = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === '2' ? 2 : 1
  const [tab, setTab] = useState(initialTab)
  const [labKey, setLabKey] = useState(0)
  const S = useRef({ tab: initialTab, step: 0, t: 0, run: false, dinged: false, dingSlow: false, dingFast: false })
  const canvasRef = useRef(null)
  const animRef = useRef(0)
  const lastKey = useRef('')
  const [, setTick] = useState(0)
  const bump = () => setTick((x) => x + 1)

  useEffect(() => {
    if (tab !== 1) return undefined
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    const R = { W: DESIGN_W, H: DESIGN_H, k: 1, dpr: 1 }
    const resize = () => {
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      if (!width || !height) return
      const dpr = Math.min(devicePixelRatio || 1, 2)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      /* 手机横屏纯演示：宽度定标；步骤①②③的取景由渲染循环按器材包围框再放大铺满 */
      const k = (cleanRef.current ? width / DESIGN_W : Math.min(width / DESIGN_W, height / DESIGN_H)) || 1
      R.k = k
      R.dpr = dpr
      ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0)
      R.W = width / k
      R.H = height / k
    }
    resize()
    window.addEventListener('resize', resize)

    let last = performance.now()
    const loop = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      const s = S.current
      if (s.run) {
        s.t += dt
        const dur = DUR[s.step] || 0
        if (s.t >= dur) s.t = dur
      }
      const st = demoState(s.step, s.t, s.run)
      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.restore()
      ctx.save()
      if (cleanRef.current) {
        const cw = canvas.clientWidth
        const ch = canvas.clientHeight
        const dpr = R.dpr || 1
        if (s.step === 3) {
          /* 步骤④：两张缓坡/陡坡小卡片本身几乎占满设计画幅，按宽度定标、底对齐 */
          const kk = (cw / DESIGN_W) || 1
          const rw = cw / kk
          const rh = ch / kk
          ctx.setTransform(dpr * kk, 0, 0, dpr * kk, 0, 0)
          ctx.translate(rw / 2, rh - DESIGN_H / 2)
        } else {
          /* 步骤①②③：按器材包围框取景（设计 x -310..250、y 0..308），放大到铺满整个左侧演示区 */
          const kk = Math.min(cw / 560, ch / 308) || 1
          const vw = cw / kk
          const vh = ch / kk
          const cx = Math.max(-310 + vw / 2, Math.min(310 - vw / 2, -30))
          ctx.setTransform(dpr * kk, 0, 0, dpr * kk, 0, 0)
          ctx.translate(vw / 2 - cx, Math.min(0, 340 - vh))
        }
      } else {
        ctx.translate(R.W / 2, R.H / 2)
      }
      drawScene(ctx, st, s.step, cleanRef.current)
      ctx.restore()

      // 撞击音效（每个事件只响一次）
      if (s.run) {
        if ((s.step === 1 || s.step === 2) && st.hit && !s.dinged) {
          s.dinged = true
          ding(1)
        }
        if (s.step === 3) {
          if (st.fastHit && !s.dingFast) {
            s.dingFast = true
            ding(0.9)
          }
          if (st.slowHit && !s.dingSlow) {
            s.dingSlow = true
            ding(0.7)
          }
        }
      }

      const phase = st.done ? 'd' : st.running ? 'r' : 'i'
      const lt = s.step === 3 ? Math.max(st.slowT, st.fastT) : st.stopT
      const key = `${s.step}|${phase}|${Math.floor(lt * 10)}|${st.reveal}|${st.hit ? 1 : 0}|${st.midHit ? 1 : 0}`
      if (key !== lastKey.current) {
        lastKey.current = key
        bump()
      }
      animRef.current = requestAnimationFrame(loop)
    }
    animRef.current = requestAnimationFrame(loop)
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null
    if (ro) ro.observe(canvas)
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current)
      window.removeEventListener('resize', resize)
      if (ro) ro.disconnect()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab])

  function chooseStep(i) {
    const s = S.current
    s.step = i
    s.t = 0
    s.run = false
    s.dinged = false
    s.dingSlow = false
    s.dingFast = false
    lastKey.current = ''
    bump()
  }

  function changeTab(next) {
    S.current.tab = next
    setTab(next)
    if (next === 1) chooseStep(0)
    bump()
  }

  function resetAll() {
    if (S.current.tab === 2) {
      setLabKey((k) => k + 1)
      bump()
      return
    }
    chooseStep(0)
  }

  const s = S.current
  const step = s.step
  const st = demoState(step, s.t, s.run)
  const { done, running } = st

  function primaryFn() {
    ensureAudio()
    const cur = S.current
    const d = DUR[cur.step]
    if (!cur.run || cur.t >= d) {
      cur.t = 0
      cur.run = true
      cur.dinged = false
      cur.dingSlow = false
      cur.dingFast = false
    }
    bump()
  }

  const PRIMARY_IDLE = [
    '▶ 演示：认识 6 件器材（斜面 / 刻度尺 / 小车 / 金属片 / 停表）',
    '▶ 演示：测全程 v₁ = s₁ / t₁',
    '▶ 演示：测上半程与下半程，比大小',
    '▶ 演示：缓坡 vs 陡坡，看计时误差',
  ]
  const PRIMARY_RUN = [
    '正在演示：依次点亮 ①～⑥ 器材…',
    '正在演示：小车下滑，停表计时…',
    '正在演示：过中点记 t₂，撞片记 t₁…',
    '正在演示：两辆小车同时下滑…',
  ]
  const primaryLabel = !s.run ? PRIMARY_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]

  const liveItems = step === 0
    ? [
      ['垫高 h', `${H_DEFAULT_CM.toFixed(1)} cm`, C_BLUE],
      ['倾角 θ', `${TH_DEF.toFixed(1)}°`, C_TEAL],
      ['全程 s₁', '80.00 cm', C_ORANGE],
    ]
    : step === 1
      ? [
        ['停表 t', `${st.stopT.toFixed(2)} s`, C_RED],
        ['车头刻度', `${st.carCm.toFixed(2)} cm`, C_BLUE],
        ['路程 s₁', '80.00 cm', C_TEAL],
      ]
      : step === 2
        ? [
          ['停表 t', `${st.stopT.toFixed(2)} s`, C_RED],
          ['上半程 t₂', st.midHit ? `${R_FULL.t2.toFixed(2)} s` : '—', C_BLUE],
          ['下半程 t₃', st.hit ? `${R_FULL.t3.toFixed(2)} s` : '—', C_TEAL],
        ]
        : [
          ['缓坡 t₁', `${(st.slowHit ? R_SLOW.t1 : st.slowT).toFixed(2)} s`, C_TEAL],
          ['陡坡 t₁', `${(st.fastHit ? R_FAST.t1 : st.fastT).toFixed(2)} s`, C_RED],
          ['δ(Δt=0.1 s)', `${(ERR_SLOW * 100).toFixed(1)}% / ${(ERR_FAST * 100).toFixed(1)}%`, C_ORANGE],
        ]

  const footNote = '斜面长 100 cm · 车头起点 10.00 cm · 金属片 90.00 cm · 模型取等效阻力系数 μ = 0.05（示意）'
  const title = '测量平均速度'

  if (tab === 2) {
    return (
      <SceneShell
        title={title}
        tab={tab}
        onTabChange={changeTab}
        onReset={resetAll}
        tab1Label="📊 实验演示"
        tab2Label="🔧 自己动手"
        handsOn={HANDS_ON}
      >
        <NbMeasureSpeedLab key={labKey} />
      </SceneShell>
    )
  }

  return (
    <SceneShell
      title={title}
      tab={tab}
      onTabChange={changeTab}
      onReset={resetAll}
      tab1Label="📊 实验演示"
      tab2Label="🔧 自己动手"
    >
      <div className="ms-diff" style={{ ...styles.workspace, ...(compact && portrait ? styles.workspaceStack : null) }}>
        <div className="ms-demo" style={{ ...styles.demoPane, ...(cleanLandscape ? styles.demoPaneClean : null), ...(compact && portrait ? styles.demoPaneStack : null) }}>
          {compact && !cleanLandscape && (
            <div className="sh-step-rail" style={styles.railRow}>
              {STEPS.map((item, i) => (
                <button
                  key={item.short}
                  type="button"
                  style={{ ...styles.railBtn, ...(i === step ? styles.railOn : null) }}
                  onClick={() => chooseStep(i)}
                >
                  {item.short}
                </button>
              ))}
              <button
                type="button"
                style={{ ...styles.railBtn, ...styles.railGo, ...(running ? styles.busy : null) }}
                disabled={running}
                onClick={primaryFn}
              >
                {PRIMARY_IDLE[step]}
              </button>
            </div>
          )}
          <div style={styles.canvasWrap}>
            <canvas ref={canvasRef} style={{ ...styles.canvasAbs, ...(cleanLandscape ? styles.canvasAbsClean : null) }} />
          </div>
        </div>

        <aside className="scene-side" data-mp-keep="1" style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
          <div style={{ ...styles.sideScroll, ...(cleanLandscape ? styles.sideScrollCompact : null) }}>
            <div style={styles.panelHead}>
              <div>
                <div style={styles.panelTitle}>⚙️ 测量平均速度</div>
                {!cleanLandscape && <div style={styles.panelSub}>斜面小车 · 刻度尺 + 停表 · v = s/t</div>}
              </div>
              <span style={styles.badge}>八年级</span>
            </div>

            {(!compact || cleanLandscape) && (
              <div style={cleanLandscape ? { ...styles.stepRow, ...styles.stepRowCompact } : styles.stepRow}>
                {STEPS.map((item, i) => (
                  <button key={item.short} type="button" style={i === step ? styles.stepOn : styles.stepBtn} onClick={() => chooseStep(i)}>
                    {item.short}
                  </button>
                ))}
              </div>
            )}

            <div style={{ ...styles.liveCard, ...(compact ? styles.liveCardCompact : null) }}>
              {liveItems.map(([k, v, color]) => (
                <div key={k} style={styles.liveItem}>
                  <span>{k}</span>
                  <b style={{ color, fontWeight: 800, fontSize: 11.5 }}>{v}</b>
                </div>
              ))}
            </div>

            {cleanLandscape && (
              <button
                type="button"
                style={{ ...styles.primary, ...styles.primaryCompact, ...(running ? styles.busy : null), marginTop: 8 }}
                disabled={running}
                onClick={primaryFn}
              >
                {primaryLabel}
              </button>
            )}

            {!compact && (
              <>
                <Section title="实验目的" color="#1565C0"><RichText text={LESSON.purpose} /></Section>
                <Section title="实验原理" color="#6A1B9A"><RichText text={LESSON.principle} /></Section>
                <Section title="实验器材" color="#0277BD"><RichText text={LESSON.apparatus} /></Section>
              </>
            )}
            <Section title="操作步骤" color="#2E7D32">
              <ol style={styles.ol}>
                {STEP_GUIDE[step].map((line, i) => <li key={i}><RichText text={line} /></li>)}
              </ol>
            </Section>
            <Section title="注意事项" color="#C62828">
              <ul style={styles.ul}>
                {STEP_NOTES[step].map((line, i) => <li key={i}><RichText text={line} /></li>)}
              </ul>
            </Section>
            <Section title="实验结论" color="#E65100"><div><RichText text={CONCLUSION[step]} /></div></Section>
          </div>

          {!cleanLandscape && (
            <div style={styles.sideFooter}>
              <button
                type="button"
                style={{ ...styles.primary, ...(running ? styles.busy : null) }}
                disabled={running}
                onClick={primaryFn}
              >
                {primaryLabel}
              </button>
              <div style={styles.footNote}>{footNote}</div>
            </div>
          )}
        </aside>
      </div>
    </SceneShell>
  )
}

function Section({ title, color, children }) {
  return (
    <section style={styles.section}>
      <div style={{ ...styles.sectionTitle, color }}>{title}</div>
      <div style={styles.sectionBody}>{children}</div>
    </section>
  )
}

const styles = {
  workspace: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#F8FAFC' },
  workspaceStack: { flexDirection: 'column' },
  demoPane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },
  demoPaneClean: { padding: 0 },
  demoPaneStack: { flex: '0 0 auto', height: '38vh', minHeight: 250 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvasAbs: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 12, background: '#F8FAFC', touchAction: 'none' },
  canvasAbsClean: { borderRadius: 0 },
  railRow: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 6, flex: '0 0 auto' },
  side: {
    width: 350,
    flex: '0 0 350px',
    minHeight: 0,
    background: '#fff',
    borderLeft: '1px solid #DDE5ED',
    boxShadow: '-6px 0 18px rgba(38,50,56,0.04)',
    display: 'flex',
    flexDirection: 'column',
  },
  sideCompact: { width: 284, flex: '0 0 284px' },
  sideStack: {
    width: '100%',
    flex: '1 1 auto',
    maxHeight: 'none',
    minHeight: 0,
    borderLeft: 'none',
    borderTop: '1px solid #DDE5ED',
    boxShadow: '0 -6px 18px rgba(38,50,56,0.10)',
  },
  sideScroll: { flex: '1 1 auto', minHeight: 0, overflowY: 'auto', padding: '12px 14px 10px', boxSizing: 'border-box' },
  sideScrollCompact: { padding: '9px 11px 6px' },
  sideFooter: { flex: '0 0 auto', padding: '8px 14px 12px', borderTop: '1px solid #EEF2F6', background: '#fff' },
  panelHead: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 10 },
  panelTitle: { fontSize: 15, fontWeight: 800, color: '#263238' },
  panelSub: { fontSize: 11, color: '#78909C', marginTop: 3 },
  badge: { fontSize: 10, color: '#1565C0', background: '#E3F2FD', borderRadius: 999, padding: '3px 8px', whiteSpace: 'nowrap' },
  stepRow: { display: 'flex', gap: 5, marginBottom: 10, flexWrap: 'wrap' },
  stepRowCompact: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5, marginBottom: 8 },
  stepBtn: { flex: '1 1 21%', border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 7, padding: '7px 2px', fontSize: 10.2, cursor: 'pointer', whiteSpace: 'nowrap' },
  stepOn: { flex: '1 1 21%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 7, padding: '7px 2px', fontSize: 10.2, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' },
  section: { borderTop: '1px solid #EEF2F6', padding: '6px 0 5px' },
  sectionTitle: { fontSize: 11, fontWeight: 800, letterSpacing: 0.4, marginBottom: 4 },
  sectionBody: { fontSize: 11.5, lineHeight: 1.65, color: '#455A64' },
  ol: { margin: 0, paddingLeft: 17 },
  ul: { margin: 0, paddingLeft: 16 },
  liveCard: { display: 'grid', gridTemplateColumns: '1fr 1fr 1.1fr', gap: 6, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '7px 9px', marginTop: 4 },
  liveCardCompact: { gridTemplateColumns: '1fr 1fr 1.05fr' },
  liveItem: { display: 'flex', flexDirection: 'column', gap: 2, fontSize: 10, color: '#78909C', minWidth: 0 },
  railBtn: { border: '1px solid #CFD8DC', background: 'rgba(255,255,255,0.92)', color: '#546E7A', borderRadius: 999, padding: '5px 10px', fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 1px 4px rgba(38,50,56,0.08)' },
  railOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 700 },
  railGo: { border: '1px solid #FB8C00', background: 'rgba(255,243,224,0.95)', color: '#E65100', fontWeight: 700 },
  primary: { width: '100%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8, padding: '10px 8px', fontSize: 13, fontWeight: 700, cursor: 'pointer' },
  primaryCompact: { padding: '7px 6px', fontSize: 11.5, lineHeight: 1.35 },
  busy: { opacity: 0.62, cursor: 'default' },
  footNote: { marginTop: 6, fontSize: 10, color: '#90A4AE', textAlign: 'center' },
}