/**
 * NewtonFirstLawScene.jsx — 牛顿第一定律（惯性定律 · 伽利略理想斜面实验）
 *
 * Tab1「📊 实验演示」对标抖音同知识点视频（四步）：
 *   ① 对接斜面 · 等高（μ = 0、h = 0.30 m、左 30° / 右 30°）：冲上右斜面，h′ = 0.30 m = h ✓，v底 = √(2gh) = 2.43 m/s。
 *   ② 只改右侧倾角 θ₂（45° → 30° → 15° → 0° 放平）：μ = 0，每次都回到同一高度；路程 s = h/sinθ 0.424 / 0.600 / 1.159 m → 放平 s → ∞。
 *   ③ 只改摩擦 μ（右侧放平，水平标尺 0–2.6 m）：μ = 0.25 → 0.20 → 0.10 → 0，滑行 0.68 / 0.98 / 2.48 m 停下 → μ = 0 以 2.43 m/s 匀速不停。
 *   ④ 易错辨析（力是维持运动的原因 ✗ / 惯性是一种力 ✗ / 速度越大惯性越大 ✗）+ 牛顿第一定律。
 * Tab2「🔧 自己动手」= NbNewtonFirstLab（PhET 亮色画布：4 件错序装配 + h/θ₂/μ 三滑块 + 预设 + 播放暂停回起点 + 等高组/推理组记录闸门）。
 * 物理口径全部来自 newtonFirstModel.js；画法来自 newtonFirstRig.js；右侧六栏用 RichText（**加粗** 只给条件/数值/易错词）。
 */
import React, { useRef, useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import SceneShell from '../ui/SceneShell'
import RichText from '../ui/RichText'
import NbNewtonFirstLab from './NbNewtonFirstLab'
import { simulate, stateAt, TRACK_LEN } from './newtonFirstModel'
import {
  newtonFirstLayout, nfGeom, drawNFDarkRoom, drawNFApparatus, drawNChart,
  rr, txt, FONT, MONO,
} from './newtonFirstRig'
import { drawETag, drawEStatus } from './energyRig'

const C = {
  blue: '#1565C0', orange: '#E65100', green: '#2E7D32', purple: '#6A1B9A',
  red: '#C62828', teal: '#00897B', ink: '#263238', gray: '#78909C',
}

/* ---------------- 模型数据（模块级，rAF 内只读） ---------------- */
const P0 = { h: 0.30, thetaR: 30, mu: 0 }
const RUN0 = simulate(P0) // ① 对接斜面 · 等高
const RUN4 = simulate({ h: 0.30, thetaR: 0, mu: 0 }) // ④ 理想水平匀速（循环演示）

// ② 只改右侧倾角 θ₂（μ = 0、h = 0.30 m 不变）
const RUNS2 = [45, 30, 15, 0].map((thetaR) => ({ thetaR, run: simulate({ h: 0.30, thetaR, mu: 0 }) }))
const C2_PRE = 0.35
const C2_POST = 0.45
const C2 = []
{
  let acc = 0.3
  RUNS2.forEach((r) => {
    const startT = acc + C2_PRE
    const endT = startT + r.run.tFinish
    C2.push({ ...r, t0: acc, startT, endT, holdEnd: endT + C2_POST })
    acc = endT + C2_POST
  })
}
const T1 = { CHART: C2[C2.length - 1].holdEnd + 0.25 }
T1.CONC = T1.CHART + 1.9

// ③ 只改摩擦 μ（右侧放平 θ₂ = 0°、h = 0.30 m 不变）
const RUNS3 = [0.25, 0.20, 0.10, 0].map((mu) => ({ mu, run: simulate({ h: 0.30, thetaR: 0, mu }) }))
const C3_PRE = 0.22
const C3_POST = 0.30
const C3 = []
{
  let acc = 0.3
  RUNS3.forEach((r) => {
    const startT = acc + C3_PRE
    const endT = startT + r.run.tFinish
    C3.push({ ...r, t0: acc, startT, endT, holdEnd: endT + C3_POST })
    acc = endT + C3_POST
  })
}
const T3 = { CHART: C3[C3.length - 1].holdEnd + 0.25 }
T3.CONC = T3.CHART + 1.9

// ① 等高
const T0 = { GO: 0.6 }
T0.TOP = T0.GO + RUN0.tFinish
T0.FORM = T0.TOP + 0.5
T0.CMP = T0.FORM + 1.9
T0.CONC = T0.CMP + 1.6

// ④ 易错辨析
const T4 = { GO: 0.35 }
const T4_ERR = [0.5, 3.1, 5.7]
const T4_CONC = 7.9

const DUR = [
  T0.CONC + 1.4,
  T1.CONC + 1.5,
  T3.CONC + 1.5,
  9.4,
]

/* ---------------- 音效（失败静默） ---------------- */
let audioCtx = null
function ensureAudio() {
  try {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext
      if (AC) audioCtx = new AC()
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume()
  } catch { /* ignore */ }
}
function ding(vol = 1) {
  try {
    ensureAudio()
    if (!audioCtx) return
    const mk = (f, at, dur, g0) => {
      const o = audioCtx.createOscillator()
      const g = audioCtx.createGain()
      o.type = 'sine'
      o.frequency.value = f
      g.gain.setValueAtTime(0.0001, audioCtx.currentTime + at)
      g.gain.exponentialRampToValueAtTime(g0 * vol, audioCtx.currentTime + at + 0.015)
      g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + at + dur)
      o.connect(g); g.connect(audioCtx.destination)
      o.start(audioCtx.currentTime + at); o.stop(audioCtx.currentTime + at + dur + 0.02)
    }
    mk(1568, 0, 0.12, 0.06)
    mk(2093, 0.08, 0.16, 0.05)
  } catch { /* ignore */ }
}

/* ---------------- 侧栏文案（RichText：**加粗** 只给条件/数值/易错词） ---------------- */
const LESSON = {
  purpose: '通过**伽利略理想斜面实验**认识牛顿第一定律：物体不受力时保持**静止或匀速直线运动**。',
  principle: '控制变量：同一释放高度 h；左斜面 **30° 固定**，右斜面 **θ₂ 可调可放平**。\n下滑：v底 = **√(2gh(1 − μcot30°))**；右斜面：a上 = g(sinθ₂ + μcosθ₂)，**h′ = h(1 − μcot30°)/(1 + μcotθ₂)**。\n**μ = 0 → h′ = h**（与 θ₂ 无关，s = h/sinθ₂）；放平 θ₂ = 0：**s → ∞，匀速直线运动**。\n放平且 μ > 0：水平滑行 **x = v底²/(2μg)** 后停下。\n**理想实验 = 可靠事实 + 逻辑推理**。',
  apparatus: '①**双斜面实验台**（左斜面固定 30°，右斜面可调 0°–45° 并可放平）\n②**钢球**（实物 φ20 mm，示意放大）\n③**0–2.6 m 水平标尺**（放平后当长轨）\n④**等高参考线**（释放高度 h / 到达高度 h′）\n⑤**速度矢量**与 **μ 档位**（0 / 0.10 / 0.15 / 0.20 / 0.25）',
}

const STEPS = [
  { short: '① 对接斜面' },
  { short: '② 只改倾角' },
  { short: '③ 只改摩擦' },
  { short: '④ 易错结论' },
]
const TOP_TITLE = [
  '① 理想斜面：小球冲上右斜面，刚好回到原来的高度？',
  '② 只改右侧倾角：45° → 30° → 15° → 0°，还能回到等高吗？',
  '③ 只改摩擦：右斜面放平，小球到底能滑多远？',
  '④ 易错辨析：这三个说法错在哪？',
]
const RIGHT_TIP = [
  '力学 · 八年级 · 伽利略理想斜面（增强）',
  'μ = 0 · h = 0.30 m 不变 · 只改 θ₂',
  'θ₂ = 0°（放平）· h = 0.30 m 不变 · 只改 μ',
  '力是改变运动状态的原因 · 惯性只由质量决定',
]
const CHIPS = [
  ['h = 0.30 m', '左斜面 30° · 右斜面 30°', 'μ = 0（理想光滑）'],
  ['θ₂：45° → 30° → 15° → 0°', 'μ = 0 · h = 0.30 m'],
  ['θ₂ = 0° 放平', 'μ：0.25→0.20→0.10→0', 'h = 0.30 m'],
  ['① 力是维持运动的原因？', '② 惯性是一种力？', '③ 速度越大惯性越大？'],
]

const STEP_GUIDE = [
  [
    '同一小球从**同一位置（h = 0.30 m）由静止释放**；左斜面固定 30°，右斜面 30°，**μ = 0（理想光滑）**。',
    '沿左斜面加速下滑：a下 = g(sin30° − μcos30°) = **4.9 m/s²**，到底端 v底 = √(2gh) = **2.43 m/s**。',
    '冲上右斜面减速上滑：a上 = g(sin30° + μcos30°) = **4.9 m/s²**，到 **v = 0** 时停在最高点。',
    '比较到达高度 h′ 与释放高度 h：**h′ = 0.30 m = h**（高度比 100.0%）→ 小球总能回到原来的高度。',
  ],
  [
    '控制变量：h = 0.30 m、μ = 0 不变，**只改右侧倾角 θ₂**：45° → 30° → 15° → 放平（0°）。',
    'θ₂ = 45°：s = h/sin45° = **0.424 m**，最高点仍在 h = 0.30 m 虚线上 → h′ = h ✓（上滑仅 0.35 s）。',
    'θ₂ = 15°：s = h/sin15° = **1.159 m**，最高点仍是 h′ = 0.30 m ✓ —— 倾角越小、坡越缓，路程越长。',
    'θ₂ = 0°（放平）：水平面没有可上升的高度，小球以 **2.43 m/s 匀速直线**一直滚下去 → 路程 **s → ∞**。',
  ],
  [
    '右侧放平（θ₂ = 0°，水平标尺 0–2.6 m）；h = 0.30 m 不变，**只改摩擦系数 μ**：0.25 → 0.20 → 0.10 → 0。',
    'μ = 0.25：v底 = 1.83 m/s，滑行 x = v底²/(2μg) = **0.68 m** 停下（t停 = 0.75 s）。',
    'μ = 0.20：x = **0.98 m** 停下；μ = 0.10：x = **2.48 m** 停下 —— μ 越小，水平滑行距离越长。',
    'μ = 0（理想光滑）：水平面不受阻力，v = **2.43 m/s 保持不变**，永远做匀速直线运动（标尺 0–2.6 m 只是示意）。',
  ],
  [
    '易错①：**力不是维持运动的原因**，而是**改变物体运动状态**的原因：推车不推就停，是因为受到摩擦阻力。',
    '易错②：**惯性是物体的固有属性，不是力**：只能说「由于惯性」，不能说「受到惯性作用」「惯性力」。',
    '易错③：**惯性大小只由质量决定**，与速度无关；不受力时物体保持**静止或匀速直线运动**两种状态之一。',
    '结论：**牛顿第一定律** —— 一切物体在没有受到外力作用时，总保持静止状态或匀速直线运动状态（伽利略理想斜面 + 逻辑推理）。',
  ],
]

const STEP_NOTES = [
  [
    '**μ = 0 是理想模型**：真实的斜面总有摩擦（μ > 0 时 h′ < h，可去「自己动手」调 μ 对比）；理想实验 = 可靠事实 + 逻辑推理。',
    '小球从 **h 高处由静止释放**（v = 0）；左右两斜面在底端**对接**，速度大小连续（v底 不变）。',
    '全程 1× 真实时间：左 30° 长 L₁ = h/sin30° = 0.60 m，下滑 0.49 s，上滑 0.49 s。',
  ],
  [
    '**只改 θ₂**，h、μ、小球都不变（控制变量）；每次仍从**同一位置静止释放**。',
    '右斜面轨道长度随倾角自动调整（h/sinθ₂ × 1.08 + 0.04 m），保证每种倾角都能到达等高线以上。',
    'μ = 0 时 h′ = h 与 θ₂ 无关：**不是“斜面越陡上得越高”**；能量观点：mgh = mgh′。',
  ],
  [
    '**只改 μ**，h = 0.30 m 不变；本模型中同一个 μ 同时作用于左斜面与水平面（同一轨道材质）。',
    'μ 越大，底端速度越小（v底 = √(2gh(1 − μcot30°))）、水平减速越快（a = μg）→ 滑得越近。',
    'μ = 0 的水平面上**速度不变**：标尺画到 2.6 m 就停笔，只是示意“实际无限长、永不停下”。',
  ],
  [
    '易错①：**力不是维持运动的原因**，而是**改变物体运动状态**的原因：车停是受到摩擦阻力。',
    '易错②：**惯性是物体的固有属性，不是力**：只能说「由于惯性」，不能说「受到惯性作用」。',
    '易错③：**惯性大小只由质量决定**，与速度无关；不受力时物体保持**静止或匀速直线运动**两种状态之一。',
  ],
]

const CONCLUSION = [
  'μ = 0 的理想斜面上：不论右斜面多陡，小球到达最高点总有 **h′ = h**（0.30 m），**与右侧倾角无关**。',
  '只改倾角：45° / 30° / 15° → s = 0.42 / 0.60 / 1.16 m，h′ 始终等于 h；放平 0° → 小球永远滚下去（s → ∞）。',
  '只改摩擦：μ = 0.25 / 0.20 / 0.10 → x = 0.68 / 0.98 / 2.48 m，μ 越小滑得越远；μ = 0 → 以 2.43 m/s 匀速直线运动，永不停下。',
  '**牛顿第一定律**：一切物体在没有受到外力作用时，总保持**静止状态或匀速直线运动状态**；力是**改变**物体运动状态的原因，惯性大小**只由质量决定**。',
]

const HANDS_ON = {
  goal: `自己动手：按顺序装配 4 件（底座 → 左斜面 30° → 右斜面 → 钢球）→ 调释放高度 h、右斜面倾角 θ₂（0° 即放平）与摩擦系数 μ（或点预设）→ 「▶ 释放小球」看它冲上右斜面 / 在水平面滑行（1× 真实时间）→ 读 v底、到达高度 h′、高度比 / 水平滑行距离 x 与对比条 → 「📌 记录结果」→ 等高组（μ = 0 右斜面）测至少 2 个不同倾角都到达 h、水平组（放平）测至少 3 个不同 μ（含 μ = 0）且滑行距离随 μ 减小而严格增大 → 「✓ 得出结论」。`,
  apparatus: ['双斜面实验台底座（带 0–2.6 m 水平标尺）', '左斜面（固定 30°）', '右斜面（可调 0° / 10° / 15° / 20° / 30° / 45°，0° 放平）', '钢球（实物 φ20 mm，示意放大）', '等高参考线 / 速度矢量（可开关）', '参数控制：h、θ₂、μ（PhET 同款）'],
  steps: [
    '按 ①底座 → ②左斜面 → ③右斜面 → ④钢球 的顺序装配 4 件器材（乱序点错会提示）。',
    '调参数：滑块改 h（0.15–0.30 m）、θ₂（0° 放平 / 10° / 15° / 20° / 30° / 45°）、μ（0 / 0.10 / 0.15 / 0.20 / 0.25），或点预设（理想斜面 30° / 缓坡 15° / 理想水平 / 较光滑 0.10 / 粗糙 0.20）。',
    '点「▶ 释放小球」（可 ⏸ 暂停 / ↺ 回起点）：小球从左斜面 h 高处由静止滚下 → 冲上右斜面减速到 v = 0，或放平后在水平面减速停下 / 匀速前进。',
    '看读数与对比条：右斜面看 h′ 与 h 是否等高（μ = 0 → 100.0%）；放平看滑行距离 x 与标尺 2.6 m 的对比（μ = 0 → ∞ 不停）。',
    '停好后点「📌 记录结果」（同参数去重）→ 等高组 ≥ 2 个不同倾角 + 水平组 ≥ 3 个不同 μ（含 0）→ 点「✓ 得出结论」。',
  ],
  note: `口径：左斜面固定 30°（L₁ = h/sin30° = 2h），右斜面倾角 θ₂ ∈ {0°, 10°, 15°, 20°, 30°, 45°}（0° 即放平），释放高度 h ∈ {0.15, 0.20, 0.25, 0.30} m；同一个等效摩擦系数 μ ∈ {0, 0.10, 0.15, 0.20, 0.25} 作用于所有斜面与水平面（μ = 0 为理想光滑，忽略空气阻力与滚动摩擦；μ ≤ 0.25 < tan30° 保证能下滑）。下滑 a下 = g(sin30° − μcos30°)，v底 = √(2gh(1 − μcot30°))；右斜面 a上 = g(sinθ₂ + μcosθ₂)、s = v底²/(2a上)、h′ = s·sinθ₂（μ = 0 时 h′ = h、s = h/sinθ₂）；放平 μ > 0：x = v底²/(2μg) 停下；μ = 0：匀速直线运动永不停止（水平标尺 0–2.6 m 为示意）。小球示意放大（实物 φ20 mm）；1× 真实时间；改参数自动回起点；同参数不重复记录。`,
}

/* ---------------- 画布辅助 ---------------- */
function drawTopBar(ctx, L, title, chips, tip) {
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.55)'
  ctx.shadowBlur = 6
  txt(ctx, title, L.left + 16, L.top + 22, { color: '#FFFFFF', fs: 14.6, weight: 900 })
  ctx.restore()
  let cx = L.left + 16
  const cy = L.top + 44
  ctx.save()
  ctx.font = `800 9.4px ${FONT}`
  chips.forEach((s) => {
    const tw = ctx.measureText(s).width + 18
    rr(ctx, cx, cy - 10, tw, 20, 10)
    ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.30)'; ctx.lineWidth = 1; ctx.stroke()
    txt(ctx, s, cx + tw / 2, cy + 0.5, { color: '#ECEFF1', fs: 9.4, weight: 800, align: 'center' })
    cx += tw + 6
  })
  ctx.font = `700 9.4px ${FONT}`
  const tw2 = ctx.measureText(tip).width
  ctx.restore()
  if (cx + 16 + tw2 <= L.right - 14 && cx + 10 < nfGeom(L).panelX) {
    txt(ctx, tip, L.right - 14, L.top + 22, { color: '#B0BEC5', fs: 9.4, weight: 700, align: 'right' })
  }
}

function wrap(ctx, text, maxW, fs, weight = 700) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${FONT}`
  const TOKEN = /[A-Za-z0-9₀-₉′+\-−.=/%·×]+|\s+|[^\sA-Za-z0-9₀-₉′+\-−.=/%·×]+/g
  const tokens = text.match(TOKEN) || []
  const out = []
  let line = ''
  const flush = () => { if (line.trim()) out.push(line.trim()); line = '' }
  for (const tk of tokens) {
    if (/^\s+$/.test(tk)) { if (line) line += ' '; continue }
    if (ctx.measureText(line + tk).width <= maxW) { line += tk; continue }
    if (ctx.measureText(tk).width > maxW) {
      flush()
      let seg = ''
      for (const ch of tk) {
        if (ctx.measureText(seg + ch).width > maxW && seg) { out.push(seg); seg = ch } else seg += ch
      }
      line = seg
    } else {
      flush(); line = tk
    }
  }
  flush()
  ctx.restore()
  return out
}

function drawStepsCard(ctx, x, y, w, title, lines, activeIdx) {
  const lh = 12.8
  const h = 16 + lines.length * lh + 6
  rr(ctx, x, y, w, h, 11)
  ctx.fillStyle = 'rgba(255,248,231,0.96)'; ctx.fill()
  ctx.strokeStyle = '#FFE0A3'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, title, x + 12, y + 15, { color: '#8A5A00', fs: 9.6, weight: 900 })
  lines.forEach((ln, i) => {
    const on = i === activeIdx
    txt(ctx, ln, x + 12, y + 15 + (i + 1) * lh - 0.4, { color: on ? '#E65100' : '#A1887F', fs: 8.4, weight: on ? 900 : 700 })
  })
  return h
}

function drawPlaceholder(ctx, x, y, w, h, title, hint) {
  rr(ctx, x, y, w, h, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1; ctx.stroke()
  txt(ctx, title, x + 11, y + 14, { color: '#90A4AE', fs: 9.8, weight: 900 })
  txt(ctx, hint, x + w / 2, y + h / 2 + 8, { color: '#B0BEC5', fs: 9, weight: 700, align: 'center' })
}

function drawFormulaCard(ctx, x, y, w, { title, lines, on, hint }) {
  const lh = 13
  const h = 20 + lines.length * lh + 8
  rr(ctx, x, y, w, h, 11)
  ctx.fillStyle = on ? 'rgba(232,245,233,0.97)' : 'rgba(255,255,255,0.55)'; ctx.fill()
  ctx.strokeStyle = on ? '#66BB6A' : '#DDE5ED'; ctx.lineWidth = on ? 1.5 : 1; ctx.stroke()
  txt(ctx, title, x + 11, y + 14, { color: on ? '#1B5E20' : '#90A4AE', fs: 10, weight: 900 })
  if (!on) {
    txt(ctx, hint || '到达最高点后揭晓…', x + w / 2, y + h / 2 + 9, { color: '#B0BEC5', fs: 9, weight: 700, align: 'center' })
    return h
  }
  lines.forEach((ln, i) => {
    txt(ctx, ln, x + 11, y + 26 + i * lh, { color: i === lines.length - 1 ? '#1B5E20' : '#2E7D32', fs: 9.0, weight: 800, font: MONO })
  })
  return h
}

function drawClipRows(ctx, x, y, w, { title, sub, rows }) {
  const rowH = 38
  const h = 20 + (sub ? 12 : 0) + rows.length * rowH + 4
  rr(ctx, x, y, w, h, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, title, x + 11, y + 14, { color: '#263238', fs: 9.8, weight: 900 })
  let ry = y + 26
  if (sub) { txt(ctx, sub, x + 11, ry, { color: '#78909C', fs: 7.9, weight: 700 }); ry += 12 }
  rows.forEach((r, i) => {
    const yy = ry + i * rowH
    rr(ctx, x + 7, yy, w - 14, rowH - 4, 7)
    ctx.fillStyle = r.done ? (r.tint || 'rgba(235,248,236,0.94)') : '#F4F6F8'; ctx.fill()
    ctx.strokeStyle = r.done ? (r.border || '#C8E6C9') : '#E0E7EE'; ctx.lineWidth = 0.9; ctx.stroke()
    ctx.fillStyle = r.done ? r.col : '#B0BEC5'
    rr(ctx, x + 11, yy + 5, 3, rowH - 14, 1.5); ctx.fill()
    txt(ctx, r.title, x + 19, yy + 10.5, { color: r.done ? '#263238' : '#90A4AE', fs: 8.8, weight: 900 })
    txt(ctx, r.done ? r.right : '待演示', x + w - 12, yy + 10.5, { color: r.done ? (r.rcol || '#1B5E20') : '#B0BEC5', fs: 8.2, weight: 900, align: 'right', font: r.rcol ? FONT : MONO })
    txt(ctx, r.done ? r.line : r.hint, x + 19, yy + 24.5, { color: r.done ? '#37474F' : '#B0BEC5', fs: 8.2, weight: r.done ? 800 : 700, font: r.done ? MONO : FONT })
  })
  return h
}

/* ================================================================== */
/* 第 ① 步：对接斜面 · 等高（μ = 0，h = 0.30 m，左 30° / 右 30°）          */
/* ================================================================== */
function drawStep0(ctx, L, t) {
  const G = nfGeom(L)
  const P = { x: G.panelX, w: G.panelW }
  const started = t >= T0.GO
  const tSim = started ? Math.min(t - T0.GO, RUN0.tFinish) : 0
  const st = stateAt(RUN0, tSim)
  const done = started && t >= T0.TOP
  drawNFDarkRoom(ctx, L)
  drawNFApparatus(ctx, L, G, {
    theme: 'dark', h: 0.30, thetaR: 30,
    ball: { run: RUN0, st },
    showRef: true, showVec: true, showReached: done,
  })

  let tag = '理想斜面（μ = 0）：小球从 h = 0.30 m 由静止释放 —— 能回到多高？'
  if (started && !done) tag = t - T0.GO < RUN0.tDown ? '下滑加速：v底 = √(2gh) = 2.43 m/s…' : '冲上右斜面减速：v 越来越小…'
  if (done) tag = '✓ 到达最高点：h′ = 0.30 m = h（回到了原来的高度）'
  drawETag(ctx, G.x0 + 2, L.top + 62, tag, { bg: 'rgba(255,248,231,0.95)', fs: 8.8 })

  let y = L.top + 62
  const act = t < T0.GO ? 0 : t < T0.TOP ? 1 : t < T0.TOP + 0.4 ? 2 : 3
  y += drawStepsCard(ctx, P.x, y, P.w, '🎬 演示步骤', [
    '① 同一位置由静止释放（h = 0.30 m，v = 0）',
    '② 沿左斜面加速下滑：底端 v底 = √(2gh) = 2.43 m/s',
    '③ 冲上右斜面减速：v = 0 时到达最高点',
    '④ 比较到达高度 h′ 与释放高度 h',
  ], act) + 8

  const fLines = [
    'v底 = √(2gh) = √(2×9.8×0.30) = 2.43 m/s',
    'μ = 0：mgh = mgh′（机械能守恒）',
    'h′ = h = 0.30 m（高度比 100.0%）✓',
  ]
  y += drawFormulaCard(ctx, P.x, y, P.w, { title: '🧮 v底 = √(2gh) ｜ h′ = h', lines: fLines, on: t >= T0.FORM, hint: '到达最高点后揭晓 h′ 与 v底…' }) + 8

  if (t >= T0.CMP) {
    drawNChart(ctx, P.x, y, P.w, {
      title: '📊 到达高度 h′ vs 释放高度 h', legend: ['到达 h′', '释放 h'], cA: '#2E7D32', cB: '#FB8C00',
      rows: [{ label: '高度', a: RUN0.hReach, b: 0.30, max: 0.30, note: 'Δ 0.0% ✓', ok: true }],
    })
  } else {
    drawPlaceholder(ctx, P.x, y, P.w, 54, '📊 到达高度 h′ vs 释放高度 h', '到达最高点后揭晓对比条…')
  }

  let msg; let tone = 'info'
  if (t < T0.GO) { msg = '同一小球从 h = 0.30 m 高处由静止释放，左斜面 30°、右斜面 30°、μ = 0（理想光滑）：它会冲上右斜面多高？'; tone = 'info' }
  else if (t < T0.TOP) {
    msg = t - T0.GO < RUN0.tDown
      ? '下滑：沿左斜面匀加速（a = g·sin30° = 4.9 m/s²），到底端 v底 = √(2gh) = 2.43 m/s'
      : '冲上右斜面：匀减速（a = −g·sin30° = −4.9 m/s²），速度越来越小，到 v = 0 时到最高点'
    tone = 'info'
  } else if (t < T0.FORM) { msg = '到达最高点：v = 0，h′ = 0.30 m = h —— 小球刚好回到释放时的高度！'; tone = 'ok' }
  else if (t < T0.CMP) { msg = '算一算：v底 = √(2gh) = √(2×9.8×0.30) = 2.43 m/s；μ = 0 时机械能守恒 mgh = mgh′ → h′ = h = 0.30 m ✓'; tone = 'ok' }
  else if (t < T0.CONC) { msg = '看对比条：到达高度 h′ 的绿条与释放高度 h 的橙条一样长（Δ 0.0%）→ 等高到达 ✓'; tone = 'ok' }
  else { msg = '结论：μ = 0 的理想斜面上，小球总能回到释放时的同一高度 h′ = h —— 与右侧斜面的倾角无关 ✓'; tone = 'ok' }
  drawEStatus(ctx, L, msg, tone)
}

/* ================================================================== */
/* 第 ② 步：只改右侧倾角 θ₂（45° → 30° → 15° → 0° 放平）                  */
/* ================================================================== */
function drawStep1(ctx, L, t) {
  const G = nfGeom(L)
  const P = { x: G.panelX, w: G.panelW }
  let idx = 0
  for (let i = 0; i < C2.length; i += 1) if (t >= C2[i].t0) idx = i
  const c = C2[idx]
  const tSim = Math.max(0, Math.min(t - c.startT, c.run.tFinish))
  const st = stateAt(c.run, tSim)
  const doneClip = t >= c.endT
  const isFlat = c.run.mode === 'flat'
  drawNFDarkRoom(ctx, L)
  drawNFApparatus(ctx, L, G, {
    theme: 'dark', h: 0.30, thetaR: c.thetaR,
    ball: { run: c.run, st },
    showRef: true, showVec: true,
    showReached: doneClip && !isFlat, showStopLabel: doneClip && isFlat,
  })

  let tag
  if (t < c.startT) tag = `θ₂ = ${c.thetaR}°${isFlat ? '（放平）' : ''}：即将由静止释放…`
  else if (!doneClip) tag = isFlat ? 'θ₂ = 0°（放平）：小球冲上水平面后以 v = 2.43 m/s 匀速前进…' : `θ₂ = ${c.thetaR}°：小球冲上右斜面，观察最高点是否还在 h 虚线上…`
  else tag = isFlat ? 'θ₂ = 0°（放平）：为了“回到 h”只好一直滚 → s → ∞' : `θ₂ = ${c.thetaR}°：h′ = h ✓ ｜ 沿斜面路程 s = ${c.run.sUp.toFixed(3)} m`
  drawETag(ctx, G.x0 + 2, L.top + 62, tag, { bg: 'rgba(255,248,231,0.95)', fs: 8.8 })

  const reveals = C2.map((x) => t >= x.endT)
  let y = L.top + 62
  const rows = RUNS2.map((r2, i) => {
    const rn = r2.run
    const flat = rn.mode === 'flat'
    return {
      col: flat ? '#1565C0' : '#2E7D32',
      done: reveals[i],
      title: `θ₂ = ${r2.thetaR}°${flat ? '（放平 · 水平）' : ''}`,
      right: flat ? 's → ∞' : `s = ${rn.sUp.toFixed(3)} m`,
      line: flat ? 'v = 2.43 m/s 不变 → 永远运动' : `h′ = ${rn.hReach.toFixed(3)} m = h ✓ 等高`,
      hint: 'h′ = ?　s = ?',
    }
  })
  y += drawClipRows(ctx, P.x, y, P.w, {
    title: '🎚 只改右侧倾角 θ₂（四连发）',
    sub: 'μ = 0（理想光滑）· h = 0.30 m 同一释放高度（控制变量）',
    rows,
  }) + 8

  const S_FULL = 1.16
  const chartRows = RUNS2.map((r2, i) => {
    const ok = reveals[i]
    const flat = r2.run.mode === 'flat'
    return {
      label: `θ=${r2.thetaR}°`, a: ok ? (flat ? S_FULL : r2.run.sUp) : 0, b: ok ? 0.30 : 0, max: S_FULL,
      note: ok ? (flat ? 's → ∞' : `s=${r2.run.sUp.toFixed(2)} m`) : '待演示',
      ok: null,
      cA: ok ? (flat ? '#1E88E5' : '#2E7D32') : '#CFD8DC', cB: ok ? '#FB8C00' : '#CFD8DC',
    }
  })
  drawNChart(ctx, P.x, y, P.w, {
    title: '📊 到等高所需路程 s（m）', legend: ['路程 s', '高度 h'], cA: '#2E7D32', cB: '#FB8C00', rows: chartRows,
  })

  let msg; let tone = 'info'
  if (t >= T1.CONC) {
    msg = '结论：μ = 0 时不论右侧倾角多大，小球都回到同一高度 h′ = h；放到水平（θ₂ = 0°）→ 永远以 2.43 m/s 匀速直线运动 ✓'
    tone = 'ok'
  } else if (t >= T1.CHART) {
    msg = '看图表：倾角越小，到达同一高度要走的路程越长（0.42 → 0.60 → 1.16 m → 放平 ∞）—— 外推到 0°：小球将永远运动下去'
    tone = 'ok'
  } else if (t >= C2[0].t0) {
    if (t < c.startT) { msg = `θ₂ = ${c.thetaR}°${isFlat ? '（放平 · 水平长轨）' : ''}：h = 0.30 m 由静止释放，μ = 0（只改倾角，其余不变）`; tone = 'info' }
    else if (!doneClip) { msg = isFlat ? 'θ₂ = 0°：冲上水平面后不受力（μ = 0），速度保持 2.43 m/s 不变…' : `θ₂ = ${c.thetaR}°：下滑后冲上右斜面减速，观察最高点是高于、等于还是低于 h 虚线？`; tone = 'info' }
    else if (isFlat) { msg = 'θ₂ = 0°（放平）：水平面没有可上升的高度，小球以 2.43 m/s 一直滚下去（标尺只是示意，实际无限长）→ 永远运动'; tone = 'warn' }
    else { msg = `θ₂ = ${c.thetaR}°：h′ = 0.30 m = h ✓ —— 倾角变小坡变缓，沿斜面路程变长（s = ${c.run.sUp.toFixed(3)} m）`; tone = 'ok' }
  } else {
    msg = '只改一个量：右侧斜面倾角 θ₂（45° → 30° → 15° → 放平）；μ = 0、h = 0.30 m 不变'
    tone = 'info'
  }
  drawEStatus(ctx, L, msg, tone)
}

/* ================================================================== */
/* 第 ③ 步：只改摩擦 μ（右侧放平 θ₂ = 0°，h = 0.30 m，水平标尺 0–2.6 m）    */
/* ================================================================== */
function drawStep2(ctx, L, t) {
  const G = nfGeom(L)
  const P = { x: G.panelX, w: G.panelW }
  let idx = 0
  for (let i = 0; i < C3.length; i += 1) if (t >= C3[i].t0) idx = i
  const c = C3[idx]
  const tSim = Math.max(0, Math.min(t - c.startT, c.run.tFinish))
  const st = stateAt(c.run, tSim)
  const doneClip = t >= c.endT
  drawNFDarkRoom(ctx, L)
  drawNFApparatus(ctx, L, G, {
    theme: 'dark', h: 0.30, thetaR: 0,
    ball: { run: c.run, st },
    showRef: true, showVec: true, showReached: false, showStopLabel: doneClip,
  })

  let tag
  if (t < c.startT) tag = `μ = ${c.mu.toFixed(2)}：即将由静止释放…`
  else if (!doneClip) tag = `μ = ${c.mu.toFixed(2)}：小球冲上水平面后受摩擦阻力减速滑行…`
  else if (c.run.forever) tag = 'μ = 0（理想光滑）：v = 2.43 m/s 不变 → 永远运动下去 ∞'
  else tag = `μ = ${c.mu.toFixed(2)}：滑行 x = ${c.run.xStop.toFixed(2)} m 停下（v底 = ${c.run.vBottom.toFixed(2)} m/s）`
  drawETag(ctx, G.x0 + 2, L.top + 62, tag, { bg: 'rgba(255,248,231,0.95)', fs: 8.8 })

  const reveals = C3.map((x) => t >= x.endT)
  let y = L.top + 62
  const rows = RUNS3.map((r3, i) => {
    const rn = r3.run
    return {
      col: rn.forever ? '#1565C0' : '#2E7D32',
      done: reveals[i],
      title: `μ = ${r3.mu.toFixed(2)}${r3.mu === 0 ? '（理想光滑）' : ''}`,
      right: rn.forever ? 'x → ∞' : `x = ${rn.xStop.toFixed(2)} m`,
      line: rn.forever ? 'v = 2.43 m/s 不变 · 永不停下' : `v底 = ${rn.vBottom.toFixed(2)} m/s → 停下`,
      hint: '水平滑行 x = ?',
    }
  })
  y += drawClipRows(ctx, P.x, y, P.w, {
    title: '🎚 只改摩擦系数 μ（四连发）',
    sub: '右侧放平 θ₂ = 0° · h = 0.30 m 不变 · 同一 μ 作用于左斜面与水平面',
    rows,
  }) + 8

  const chartRows = RUNS3.map((r3, i) => {
    const ok = reveals[i]
    const rn = r3.run
    return {
      label: `μ=${r3.mu.toFixed(2)}`, a: ok ? (rn.forever ? TRACK_LEN : rn.xStop) : 0, b: ok ? TRACK_LEN : 0, max: TRACK_LEN,
      note: ok ? (rn.forever ? '∞ 不停' : `x=${rn.xStop.toFixed(2)} m`) : '待演示',
      ok: null,
      cA: ok ? (rn.forever ? '#1E88E5' : '#2E7D32') : '#CFD8DC', cB: ok ? '#9E9E9E' : '#CFD8DC',
    }
  })
  drawNChart(ctx, P.x, y, P.w, {
    title: '📊 水平滑行距离 x（m）', legend: ['滑行 x', '标尺 2.6 m'], cA: '#2E7D32', cB: '#9E9E9E', rows: chartRows,
  })

  let msg; let tone = 'info'
  if (t >= T3.CONC) {
    msg = '结论：水平面绝对光滑（μ = 0）时，小球将永远做匀速直线运动 —— 物体的运动不需要力来维持；力是改变物体运动状态的原因 ✓'
    tone = 'ok'
  } else if (t >= T3.CHART) {
    msg = '看图表：μ 越小滑行越远（0.68 → 0.98 → 2.48 m → μ = 0 时 ∞）—— 阻力越小，速度减小得越慢，外推到 μ = 0 就永不停止'
    tone = 'ok'
  } else if (t >= C3[0].t0) {
    if (t < c.startT) { msg = `μ = ${c.mu.toFixed(2)}：右侧放平（θ₂ = 0°），h = 0.30 m 由静止释放（只改 μ，其余不变）`; tone = 'info' }
    else if (!doneClip) { msg = `μ = ${c.mu.toFixed(2)}：冲上水平面后受摩擦阻力匀减速滑行（a = μg = ${(c.mu * 9.8).toFixed(2)} m/s²）…`; tone = 'info' }
    else if (c.run.forever) { msg = 'μ = 0（理想光滑）：到达水平面后 v = 2.43 m/s 保持不变，一直滚到标尺末端（实际无限长）→ 永不停下'; tone = 'warn' }
    else { msg = `μ = ${c.mu.toFixed(2)}：水平滑行 x = ${c.run.xStop.toFixed(2)} m 后停下 —— 摩擦阻力越小，滑得越远`; tone = 'ok' }
  } else {
    msg = '右侧放平（θ₂ = 0°，0–2.6 m 水平标尺），释放高度 h = 0.30 m 不变，只改摩擦系数 μ：0.25 → 0.20 → 0.10 → 0'
    tone = 'info'
  }
  drawEStatus(ctx, L, msg, tone)
}

/* ================================================================== */
/* 第 ④ 步：易错辨析 + 结论                                              */
/* ================================================================== */
const ERRS = [
  {
    title: '✗ 易错① 力是维持运动的原因',
    bad: '推车才走、不推就停 → 错在忽略了摩擦阻力',
    good: '车停是受到摩擦阻力改变了运动状态；力是改变运动状态的原因',
  },
  {
    title: '✗ 易错② 惯性是一种力 / 受到惯性作用',
    bad: '「惯性力使它向前」「物体受到惯性的作用」都错',
    good: '惯性是物体的固有属性，只能说「由于惯性」；大小只由质量决定',
  },
  {
    title: '✗ 易错③ 速度越大惯性越大；不受力一定静止',
    bad: '「速度越大惯性越大」「不受力就一定静止」都是错的',
    good: '惯性大小只由质量决定；不受力时保持静止或匀速直线运动',
  },
]

function drawStep3(ctx, L, t) {
  const G = nfGeom(L)
  const P = { x: G.panelX, w: G.panelW }
  const started = t >= T4.GO
  const tLoop = RUN4.tFinish
  const cycle = tLoop + 0.45
  let st
  if (!started) st = stateAt(RUN4, 0)
  else {
    const tl = (t - T4.GO) % cycle
    st = stateAt(RUN4, Math.min(tl, tLoop))
  }
  drawNFDarkRoom(ctx, L)
  drawNFApparatus(ctx, L, G, {
    theme: 'dark', h: 0.30, thetaR: 0,
    ball: { run: RUN4, st },
    showRef: true, showVec: true, showReached: false, showStopLabel: started && st.phase === 'cruise' && st.done,
  })
  drawETag(ctx, G.x0 + 2, L.top + 62, 'μ = 0（理想光滑）水平面：v = 2.43 m/s 保持不变 · 循环演示', { bg: 'rgba(255,248,231,0.95)', fs: 8.8 })

  let y = L.top + 62
  ERRS.forEach((e, i) => {
    const on = t >= T4_ERR[i]
    const ch = 104
    rr(ctx, P.x, y, P.w, ch, 11)
    ctx.fillStyle = on ? 'rgba(255,255,255,0.98)' : 'rgba(255,255,255,0.45)'; ctx.fill()
    ctx.strokeStyle = on ? '#EF9A9A' : '#DDE5ED'; ctx.lineWidth = on ? 1.4 : 1; ctx.stroke()
    txt(ctx, e.title, P.x + 12, y + 16, { color: on ? C.red : '#B0BEC5', fs: 10.2, weight: 900 })
    if (on) {
      txt(ctx, '✗', P.x + 18, y + 36, { color: C.red, fs: 9.6, weight: 900, align: 'center' })
      wrap(ctx, e.bad, P.w - 48, 9.0).slice(0, 2).forEach((ln, k) => txt(ctx, ln, P.x + 28, y + 35 + k * 13, { color: '#B71C1C', fs: 9.0, weight: 700 }))
      txt(ctx, '✓', P.x + 18, y + 72, { color: C.green, fs: 9.6, weight: 900, align: 'center' })
      wrap(ctx, e.good, P.w - 48, 9.0).slice(0, 2).forEach((ln, k) => txt(ctx, ln, P.x + 28, y + 72 + k * 13, { color: '#1B5E20', fs: 9.0, weight: 900 }))
    } else {
      txt(ctx, '稍后揭晓…', P.x + 14, y + 44, { color: '#B0BEC5', fs: 9, weight: 700 })
    }
    y += ch + 8
  })
  const onC = t >= T4_CONC
  rr(ctx, P.x, y, P.w, 46, 11)
  ctx.fillStyle = onC ? 'rgba(232,245,233,0.97)' : 'rgba(255,255,255,0.5)'; ctx.fill()
  ctx.strokeStyle = onC ? '#66BB6A' : '#DDE5ED'; ctx.lineWidth = onC ? 1.5 : 1; ctx.stroke()
  if (onC) {
    txt(ctx, '✓ 结论：牛顿第一定律（惯性定律）', P.x + P.w / 2, y + 17, { color: '#1B5E20', fs: 10.6, weight: 900, align: 'center' })
    txt(ctx, '不受外力时，总保持静止或匀速直线运动状态', P.x + P.w / 2, y + 33, { color: '#2E7D32', fs: 9.0, weight: 800, align: 'center' })
  } else {
    txt(ctx, `易错辨析 ${T4_ERR.filter((x) => t >= x).length}/3 …`, P.x + P.w / 2, y + 23, { color: '#90A4AE', fs: 9.6, weight: 800, align: 'center' })
  }

  const nErr = T4_ERR.filter((x) => t >= x).length
  let msg; let tone = 'warn'
  if (nErr === 0) { msg = '快问快答：下面三个说法错在哪里？（先看动画：μ = 0 的水平面上，小球匀速穿过标尺）'; tone = 'info' }
  else if (nErr === 1) { msg = '易错①：力不是维持运动的原因 —— 推车不推就停是因为摩擦阻力；力是改变物体运动状态的原因'; tone = 'warn' }
  else if (nErr === 2) { msg = '易错②：惯性是物体的固有属性，不是力！只能说「由于惯性」，不能说「受到惯性作用」'; tone = 'warn' }
  else if (!onC) { msg = '易错③：惯性大小只由质量决定（与速度无关）；不受力时物体保持静止或匀速直线运动，不是「一定静止」'; tone = 'warn' }
  else { msg = '结论：牛顿第一定律 —— 一切物体在没有受到外力作用时，总保持静止状态或匀速直线运动状态 ✓'; tone = 'ok' }
  drawEStatus(ctx, L, msg, tone)
}

/* ---------------- 总调度 ---------------- */
function drawScene(ctx, L, step, t) {
  if (step === 0) drawStep0(ctx, L, t)
  else if (step === 1) drawStep1(ctx, L, t)
  else if (step === 2) drawStep2(ctx, L, t)
  else drawStep3(ctx, L, t)
  drawTopBar(ctx, L, TOP_TITLE[step], CHIPS[step], RIGHT_TIP[step])
}

/* ================================================================== */
/* React 组件                                                          */
/* ================================================================== */
export default function NewtonFirstLawScene() {
  const [compact, setCompact] = useState(() => typeof window !== 'undefined' && window.innerWidth <= 900)
  const [portrait, setPortrait] = useState(() => typeof window !== 'undefined' && window.innerWidth <= 900 && window.innerHeight > window.innerWidth)
  useEffect(() => {
    const onResize = () => {
      setCompact(window.innerWidth <= 900)
      setPortrait(window.innerWidth <= 900 && window.innerHeight > window.innerWidth)
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const initialTab = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === '2' ? 2 : 1
  const [tab, setTab] = useState(initialTab)
  const [labKey, setLabKey] = useState(0)
  const S = useRef({ tab: initialTab, step: 0, t: 0, run: false, dinged: false })
  const canvasRef = useRef(null)
  const animRef = useRef(0)
  const lastKey = useRef('')
  const [, setTick] = useState(0)
  const bump = () => setTick((x) => x + 1)
  const compactRef = useRef(compact)
  compactRef.current = compact

  useEffect(() => {
    if (tab !== 1) return undefined
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    let last = performance.now()
    const loop = (now) => {
      const s = S.current
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      if (s.run) {
        s.t += dt
        const dur = DUR[s.step] || 0
        if (s.t >= dur) s.t = dur
      }
      const done = s.run && s.t >= DUR[s.step]
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (w && h) {
        const dpr = Math.min(devicePixelRatio || 1, 2)
        const cw = Math.round(w * dpr)
        const ch = Math.round(h * dpr)
        if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch }
        const L = newtonFirstLayout(w, h)
        const sc = L.k * dpr
        ctx.save()
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        ctx.setTransform(sc, 0, 0, sc, canvas.width / 2, canvas.height / 2)
        try {
          drawScene(ctx, L, s.step, s.t)
        } catch (err) {
          ctx.fillStyle = '#B71C1C'
          ctx.font = '12px sans-serif'
          ctx.fillText(String(err && err.message ? err.message : err), -320, -200)
        }
        ctx.restore()
      }
      if (s.run && done && !s.dinged) {
        s.dinged = true
        ding(1)
      }
      const key = `${s.step}|${done ? 1 : 0}|${s.run ? 1 : 0}|${Math.floor(s.t * 10)}`
      if (key !== lastKey.current) {
        lastKey.current = key
        flushSync(bump)
      }
      animRef.current = requestAnimationFrame(loop)
    }
    animRef.current = requestAnimationFrame(loop)
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab])

  function chooseStep(i) {
    const s = S.current
    s.step = i
    s.t = 0
    s.run = false
    s.dinged = false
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
  const done = s.run && s.t >= DUR[step]
  const running = s.run && !done
  const t = s.t

  function primaryFn() {
    ensureAudio()
    const cur = S.current
    const d = DUR[cur.step]
    if (!cur.run || cur.t >= d) {
      cur.t = 0
      cur.run = true
      cur.dinged = false
    } else {
      cur.t = d
      cur.run = true
    }
    bump()
  }

  const PRIMARY_IDLE = [
    '▶ 演示：理想斜面（μ = 0）→ 等高到达 h′ = h → 比较高度',
    '▶ 演示：只改右侧倾角 45° → 30° → 15° → 放平 → 路程 s → ∞',
    '▶ 演示：只改摩擦 μ 0.25 → 0.20 → 0.10 → 0 → 滑行距离 → ∞',
    '▶ 演示：三个易错说法逐条辨析 → 牛顿第一定律',
  ]
  const PRIMARY_RUN = [
    '正在演示：下滑加速 → 冲上右斜面 → 回到等高 → 算 v底、h′…',
    '正在演示：只改右侧倾角 θ₂ 四连发（1× 真实时间）…',
    '正在演示：放平后只改摩擦 μ 四连发（1× 真实时间）…',
    '正在演示：μ = 0 水平匀速 + 易错 ①→②→③ 逐条揭晓…',
  ]
  const primaryLabel = !s.run ? PRIMARY_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]

  // 侧栏 live 卡（3 项；多段连发步骤取 runs[rev − 1]，不提前剧透下一段）
  let liveItems
  if (step === 0) {
    const pushed = t >= T0.GO
    liveItems = [
      ['状态', !pushed ? '待播放' : t < T0.TOP ? '小球滚动中…' : '已到最高点 ✓', t >= T0.TOP ? C.orange : C.gray],
      ['到达高度 h′', t >= T0.TOP + 0.2 ? 'h′ = 0.30 m = h ✓' : '—', t >= T0.TOP + 0.2 ? C.green : C.gray],
      ['高度比 h′/h', t >= T0.TOP + 0.2 ? '100.0%（等高）' : '—', t >= T0.TOP + 0.2 ? C.green : C.gray],
    ]
  } else if (step === 1) {
    const rev = C2.filter((x) => t >= x.endT).length
    const cur = RUNS2[Math.max(0, Math.min(rev, 4) - 1)]
    const curFlat = cur.run.mode === 'flat'
    liveItems = [
      ['已演示倾角', rev > 0 ? `已揭晓 ${rev} / 4（${RUNS2.slice(0, rev).map((r) => `${r.thetaR}°`).join(' / ')}）` : '准备中…', rev >= 4 ? C.green : C.orange],
      ['当前路程 s', rev > 0 ? (curFlat ? '∞（水平永远运动）' : `s = ${cur.run.sUp.toFixed(3)} m`) : '—', rev > 0 ? C.blue : C.gray],
      ['到达高度 h′', rev > 0 ? (curFlat ? '水平面没有高度' : 'h′ = 0.30 m = h ✓') : '—', rev > 0 ? C.green : C.gray],
    ]
  } else if (step === 2) {
    const rev = C3.filter((x) => t >= x.endT).length
    const cur = RUNS3[Math.max(0, Math.min(rev, 4) - 1)]
    liveItems = [
      ['已测 μ', rev > 0 ? `已揭晓 ${rev} / 4（${RUNS3.slice(0, rev).map((r) => r.mu.toFixed(2)).join(' / ')}）` : '准备中…', rev >= 4 ? C.green : C.orange],
      ['当前滑行 x', rev > 0 ? (cur.run.forever ? '∞ 永不停下' : `x = ${cur.run.xStop.toFixed(2)} m`) : '—', rev > 0 ? C.blue : C.gray],
      ['规律', rev >= 2 ? 'μ 越小 → 滑得越远' : '—', rev >= 2 ? C.purple : C.gray],
    ]
  } else {
    const nErr = T4_ERR.filter((x) => t >= x).length
    liveItems = [
      ['易错① 力与运动', nErr >= 1 ? '力是改变运动状态的原因' : '待揭晓', nErr >= 1 ? C.red : C.gray],
      ['易错② 惯性', nErr >= 2 ? '惯性是属性，不是力' : '待揭晓', nErr >= 2 ? C.red : C.gray],
      ['易错③ 惯性大小 / 牛一', nErr >= 3 ? '只看质量；静止或匀速' : '待揭晓', nErr >= 3 ? C.red : C.gray],
    ]
  }

  const footNote = compact
    ? '口径：左斜面 30°；右斜面 θ₂ 0°–45°；μ 0–0.25（μ = 0 为理想光滑）；1× 真实时间'
    : `口径：左斜面固定 30°（L₁ = 2h），右斜面 θ₂ ∈ {0°, 10°, 15°, 20°, 30°, 45°}，h ∈ {0.15, 0.20, 0.25, 0.30} m，μ ∈ {0, 0.10, 0.15, 0.20, 0.25} 同一 μ 作用于所有轨道；下滑 v底 = √(2gh(1 − μcot30°))；右斜面 h′ = h(1 − μcot30°)/(1 + μcotθ₂)，μ = 0 时 h′ = h、s = h/sinθ₂；放平 μ > 0：x = v底²/(2μg)，μ = 0 匀速直线运动、永不停止（标尺 0–2.6 m 为示意）；理想实验 = 可靠事实 + 逻辑推理；1× 真实时间，改参数自动回起点；记录：等高组 ≥ 2 个倾角（μ = 0）+ 水平组 ≥ 3 个 μ（含 0）且 x 随 μ 减小严格增大。`
  const title = '牛顿第一定律（惯性定律）'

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
        <NbNewtonFirstLab key={labKey} />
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
      <div className="dm-diff" style={{ ...styles.workspace, ...(compact && portrait ? styles.workspaceStack : null) }}>
        <div className="dm-demo" style={{ ...styles.demoPane, ...(compact && portrait ? styles.demoPaneStack : null) }}>
          {compact && (
            <div className="sh-step-rail" style={styles.railRow}>
              {STEPS.map((item, i) => (
                <button
                  key={item.short}
                  type="button"
                  data-step={i}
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
            <canvas ref={canvasRef} style={styles.canvasAbs} />
          </div>
        </div>

        <aside className="scene-side" style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
          <div style={styles.sideScroll}>
            <div style={styles.panelHead}>
              <div>
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 15.5 } : null) }}>{compact ? '牛顿第一定律' : '⚙️ 牛顿第一定律（惯性定律）'}</div>
                <div style={{ ...styles.panelSub, ...(compact ? { fontSize: 11 } : null) }}>{compact ? '伽利略理想斜面 · 等高与推理' : '伽利略理想斜面实验 · 双斜面可放平 · 摩擦系数 μ 0–0.25 · 等高与推理'}</div>
              </div>
              <span style={styles.badge}>增强 · 课标外</span>
            </div>

            {!compact && (
              <div style={styles.stepRow}>
                {STEPS.map((item, i) => (
                  <button key={item.short} type="button" data-step={i} style={i === step ? styles.stepOn : styles.stepBtn} onClick={() => chooseStep(i)}>
                    {item.short}
                  </button>
                ))}
              </div>
            )}

            <div style={{ ...styles.liveCard, ...(compact ? styles.liveCardCompact : null) }}>
              {liveItems.map(([k, v, color]) => (
                <div key={k} style={styles.liveItem}>
                  <span>{k}</span>
                  <b style={{ color, fontWeight: 800, fontSize: compact ? 10.2 : 13.2, whiteSpace: 'normal', lineHeight: 1.35 }}>{v}</b>
                </div>
              ))}
            </div>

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

          <div style={{ ...styles.sideFooter, ...(compact ? { padding: '6px 12px 8px' } : null) }}>
            <button
              type="button"
              style={{ ...styles.primary, ...(compact ? { fontSize: 12.5, padding: '7px 10px' } : null), ...(running ? styles.busy : null) }}
              disabled={running}
              onClick={primaryFn}
            >
              {primaryLabel}
            </button>
            <div style={{ ...styles.footNote, ...(compact ? { fontSize: 9.5 } : null) }}>{footNote}</div>
          </div>
        </aside>
      </div>
    </SceneShell>
  )
}

function Section({ title, color, children }) {
  return (
    <section style={styles.section}>
      <div style={{ ...styles.sectionTitle, color }}>
        <span style={{ ...styles.sectionBar, background: color }} />
        {title}
      </div>
      <div style={styles.sectionBody}>{children}</div>
    </section>
  )
}

/* ================================================================== */
/* 样式（全幅场景画布 + 加宽侧栏，与 CollisionLabScene 同一套）          */
/* ================================================================== */
const styles = {
  workspace: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#F8FAFC' },
  workspaceStack: { flexDirection: 'column' },
  demoPane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },
  demoPaneStack: { flex: '0 0 auto', height: '38vh', minHeight: 250 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvasAbs: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 14, background: '#2B3136', touchAction: 'none', boxShadow: '0 2px 12px rgba(30,60,90,0.10)' },
  railRow: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 6, flex: '0 0 auto' },
  side: {
    width: 'clamp(400px, 34vw, 560px)', flex: '0 0 clamp(400px, 34vw, 560px)', minHeight: 0,
    background: 'linear-gradient(180deg, #FFFFFF 0%, #FAFCFE 100%)', borderLeft: '1px solid #DDE5ED',
    boxShadow: '-8px 0 24px rgba(38,50,56,0.06)', display: 'flex', flexDirection: 'column',
  },
  sideCompact: { width: 284, flex: '0 0 284px' },
  sideStack: { width: '100%', flex: '1 1 auto', maxHeight: 'none', minHeight: 0, borderLeft: 'none', borderTop: '1px solid #DDE5ED', boxShadow: '0 -6px 18px rgba(38,50,56,0.10)' },
  sideScroll: { flex: '1 1 auto', minHeight: 0, overflowY: 'auto', padding: '16px 20px 12px', boxSizing: 'border-box' },
  sideFooter: { flex: '0 0 auto', padding: '10px 20px 14px', borderTop: '1px solid #ECF1F6', background: '#FFFFFF' },
  panelHead: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, marginBottom: 14 },
  panelTitle: { fontSize: 18, fontWeight: 900, color: '#1E2A32', letterSpacing: 0.2, lineHeight: 1.35 },
  panelSub: { fontSize: 12.5, color: '#78909C', marginTop: 4, lineHeight: 1.5 },
  badge: { fontSize: 11, fontWeight: 700, color: '#6A1B9A', background: '#F3E5F5', borderRadius: 999, padding: '4px 10px', whiteSpace: 'nowrap', flex: '0 0 auto' },
  stepRow: { display: 'flex', gap: 7, marginBottom: 14, flexWrap: 'wrap' },
  stepBtn: { flex: '1 1 21%', border: '1px solid #D5DEE6', background: '#F8FAFC', color: '#546E7A', borderRadius: 10, padding: '9px 4px', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' },
  stepOn: { flex: '1 1 21%', border: '1px solid #FB8C00', background: 'linear-gradient(180deg,#FFF8EF,#FFEFD6)', color: '#E65100', borderRadius: 10, padding: '9px 4px', fontSize: 12.5, fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 2px 8px rgba(251,140,0,0.18)' },
  section: { borderTop: '1px solid #EEF2F6', padding: '11px 0 7px' },
  sectionTitle: { display: 'flex', alignItems: 'center', gap: 7, fontSize: 13.8, fontWeight: 800, letterSpacing: 0.3, marginBottom: 6 },
  sectionBar: { width: 4, height: 14, borderRadius: 2, flex: '0 0 auto' },
  sectionBody: { fontSize: 13.5, lineHeight: 1.8, color: '#37474F', whiteSpace: 'pre-wrap' },
  ol: { margin: 0, paddingLeft: 20 },
  ul: { margin: 0, paddingLeft: 19 },
  liveCard: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, background: 'linear-gradient(180deg,#F8FBFF,#F1F6FB)', border: '1px solid #DFE9F3', borderRadius: 12, padding: '11px 13px', marginTop: 2, marginBottom: 4 },
  liveCardCompact: { gridTemplateColumns: 'repeat(3, 1fr)', padding: '7px 9px', gap: 6 },
  liveItem: { display: 'flex', flexDirection: 'column', gap: 3, fontSize: 11.5, color: '#78909C', minWidth: 0 },
  railBtn: { border: '1px solid #CFD8DC', background: 'rgba(255,255,255,0.92)', color: '#546E7A', borderRadius: 999, padding: '5px 10px', fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 1px 4px rgba(38,50,56,0.08)' },
  railOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 700 },
  railGo: { border: '1px solid #FB8C00', background: 'rgba(255,243,224,0.95)', color: '#E65100', fontWeight: 700 },
  primary: { width: '100%', border: '1px solid #FB8C00', background: 'linear-gradient(180deg,#FFF8EC,#FFEFD6)', color: '#E65100', borderRadius: 11, padding: '12px 10px', fontSize: 14.5, fontWeight: 800, cursor: 'pointer', boxShadow: '0 2px 10px rgba(251,140,0,0.16)', lineHeight: 1.45 },
  busy: { opacity: 0.62, cursor: 'default' },
  footNote: { marginTop: 8, fontSize: 11, lineHeight: 1.6, color: '#90A4AE', textAlign: 'left' },
}