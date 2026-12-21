/**
 * NewtonThirdLawScene.jsx — 牛顿第三定律（作用力与反作用力）
 *
 * Tab1「📊 实验演示」对标抖音同知识点视频（四步）：
 *   ① 对拉基准：两只 0–5 N 弹簧测力计（分度 0.2 N）挂钩互勾水平对拉，F = 2.4 N，两表同步偏转、F_A = F_B = 2.4 N；
 *      随后逐条揭晓一对相互作用力的六要素（等大 · 反向 · 共线 · 同时 · 异体 · 同性质）。
 *   ② 只改拉力 F：0.8 → 1.6 → 2.4 → 3.2 N 四连发 + 一端固定（A 端墙上、只拉 B 端）对照 → 两表示数始终相等。
 *   ③ 小车碰撞：A 车 0.2 kg、v₀ = 0.6 m/s 撞静止 B 车（缓冲弹簧片，接触 0.08 s）：
 *      m_B = 0.2 kg → 速度交换（F 峰值 2.36 N）；m_B = 0.4 kg → A 反弹 −0.20 m/s（峰值 3.14 N）；F–t 上下镜像。
 *   ④ 磁铁互吸 / 互斥（非接触，慢动 ×0.5）：异名等质量同时靠近（s_A = s_B）；m_B = 0.4 kg 轻车位移 2 倍；
 *      同名相斥同时反向分开 → 任意时刻 F′ = F、m_A·s_A = m_B·s_B。
 * Tab2「🔧 自己动手」= NbNewtonThirdLab（PhET/NB 亮色画布：三方案切换 + 每方案 4 件错序装配 + 参数 + 播放暂停回起点 + 三方案记录闸门）。
 * 物理口径全部来自 newtonThirdModel.js；画法来自 newtonThirdRig.js；右侧六栏用 RichText（**加粗** 只给条件/数值/易错词）。
 */
import React, { useRef, useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import SceneShell from '../ui/SceneShell'
import RichText from '../ui/RichText'
import NbNewtonThirdLab from './NbNewtonThirdLab'
import {
  PULL_LEVELS, CART_BODY, BUMPER_L, MAG_SLOW,
  simulateSpring, stateAtSpring, simulateCarts, stateAtCarts, simulateMagnets, stateAtMagnets,
} from './newtonThirdModel'
import {
  newtonThirdLayout, ntGeom, drawNTDarkRoom, drawNTSpringApparatus, drawNTMagnifier,
  drawNTTrack, drawNTCart, drawNTTag, drawNTForcePair, drawNTForceTimeChart, drawNTForceDistChart,
  rr, txt, FONT, MONO,
} from './newtonThirdRig'
import { drawETag, drawEStatus } from './energyRig'

const COL = {
  blue: '#1565C0', red: '#C62828', fRed: '#E0483E', fBlue: '#2F7FE0', orange: '#E65100', green: '#2E7D32',
  purple: '#6A1B9A', ink: '#263238', gray: '#78909C', teal: '#00897B',
}
const PW = 300 // 右侧读数栏宽（与 newtonThirdRig 默认一致）

/* ================================================================== */
/* 模型数据（模块级，rAF 内只读）                                       */
/* ================================================================== */
// ① 对拉基准
const RUN_A = simulateSpring({ F: 2.4, fixedA: false })
const T0 = { GO: 0.55 }
T0.TOP = T0.GO + RUN_A.tFinish // 1.55
T0.FORM = T0.TOP + 0.4
T0.SIX = T0.FORM + 1.7
T0.SIX_STEP = 0.25
T0.CONC = T0.SIX + 6 * T0.SIX_STEP + 1.2

// ② 只改拉力 F（四连发）+ 一端固定对照
const C2_PRE = 0.32
const C2_POST = 0.3
const CLIP2 = [
  ...PULL_LEVELS.map((F) => ({ F, fixedA: false, run: simulateSpring({ F, fixedA: false }) })),
  { F: 2.4, fixedA: true, run: simulateSpring({ F: 2.4, fixedA: true }) },
]
const C2 = []
{
  let acc = 0.3
  CLIP2.forEach((c) => {
    const startT = acc + C2_PRE
    const endT = startT + c.run.tFinish
    C2.push({ ...c, t0: acc, startT, endT, holdEnd: endT + C2_POST })
    acc = endT + C2_POST
  })
}
const T1 = { RESULT: C2[C2.length - 1].holdEnd + 0.25 }
T1.CONC = T1.RESULT + 1.9

// ③ 小车碰撞（两连发）
const RUNS3 = [
  { mB: 0.2, run: simulateCarts({ mA: 0.2, mB: 0.2, v0: 0.6 }) },
  { mB: 0.4, run: simulateCarts({ mA: 0.2, mB: 0.4, v0: 0.6 }) },
]
const C3_PRE = 0.4
const C3_POST = 0.45
const C3 = []
{
  let acc = 0.3
  RUNS3.forEach((c) => {
    const startT = acc + C3_PRE
    const endT = startT + c.run.tFinish
    C3.push({ ...c, t0: acc, startT, endT, holdEnd: endT + C3_POST })
    acc = endT + C3_POST
  })
}
const T2 = { RESULT: C3[C3.length - 1].holdEnd + 0.25 }
T2.CONC = T2.RESULT + 1.9

// ④ 磁铁互吸 / 互斥（慢动 ×0.5，三连发）
const RUNS4 = [
  { key: 'attract-eq', run: simulateMagnets({ mA: 0.2, mB: 0.2, polarity: 'attract', d0: 0.12 }) },
  { key: 'attract-heavy', run: simulateMagnets({ mA: 0.2, mB: 0.4, polarity: 'attract', d0: 0.12 }) },
  { key: 'repel-eq', run: simulateMagnets({ mA: 0.2, mB: 0.2, polarity: 'repel' }) },
]
const C4_PRE = 0.35
const C4_POST = 0.5
const C4 = []
{
  let acc = 0.3
  RUNS4.forEach((c) => {
    const startT = acc + C4_PRE
    const disp = c.run.tFinish / MAG_SLOW
    const endT = startT + disp
    C4.push({ ...c, t0: acc, startT, endT, holdEnd: endT + C4_POST })
    acc = endT + C4_POST
  })
}
const T3 = { RESULT: C4[C4.length - 1].holdEnd + 0.25 }
T3.CONC = T3.RESULT + 1.9

const DUR = [T0.CONC + 1.3, T1.CONC + 1.4, T2.CONC + 1.4, T3.CONC + 1.3]

const sgn = (v) => (Math.abs(v) < 1e-9 ? '0.00' : `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(2)}`)
const cm = (m) => (m * 100).toFixed(2)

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
  purpose: '用弹簧测力计对拉、小车碰撞、磁铁互吸三种方案认识**作用力与反作用力**：等大、反向、共线、同时。',
  principle: 'A 拉 B 时 B 也拉 A，同时产生、同时消失。\n弹簧对拉：两表示数 **F_A = F_B**（示数 = 挂钩端所受拉力，分度 0.2 N）；\n小车碰撞：撞击力 **F′ = −F**（半正弦脉冲，接触 0.08 s）；\n磁铁互吸 / 互斥：**F = k/d²**，两车受力时刻等大反向，且 **m_A·s_A = m_B·s_B**。\n**牛顿第三定律**：作用力与反作用力总是大小相等、方向相反、作用在同一条直线上。',
  apparatus: '①**弹簧测力计 A、B**（0–5 N，分度值 0.2 N，水平实验板）\n②**光滑长轨 + 小车 A / B**（A 0.2 kg，车头带缓冲弹簧片）\n③**条形磁铁 ×2**（50×20 mm，N 红 S 蓝）\n④**0–1.2 m 标尺**与刻度放大镜',
}

const STEPS = [
  { short: '① 对拉基准' },
  { short: '② 只改拉力' },
  { short: '③ 小车碰撞' },
  { short: '④ 磁铁吸·斥' },
]
const TOP_TITLE = [
  '① 两只弹簧测力计挂钩对拉：两表示数相等吗？',
  '② 只改拉力 F：0.8 → 1.6 → 2.4 → 3.2 N，两表示数还相等吗？',
  '③ 小车碰撞：B 车 0.2 kg 与 0.4 kg，撞击力谁大？',
  '④ 磁铁互吸 / 互斥（不接触）：磁力也等大反向吗？',
]
const RIGHT_TIP = [
  '力学 · 八年级 · 弹簧测力计对拉（增强）',
  'F = 0.8 / 1.6 / 2.4 / 3.2 N · 一端固定对照',
  'A 车 0.2 kg · v₀ = 0.6 m/s · 弹性碰撞',
  '异名相吸 · 同名相斥 · 慢动 ×0.5',
]
const CHIPS = [
  ['F = 2.4 N', '0–5 N · 分度值 0.2 N', '水平对拉'],
  ['F：0.8 → 1.6 → 2.4 → 3.2 N', '只改拉力 · 其余不变'],
  ['m_A = 0.2 kg · m_B = 0.2 / 0.4 kg', 'v₀ = 0.6 m/s · 接触 0.08 s'],
  ['异名相吸（N–S）', '同名相斥（N–N）', '慢动 ×0.5'],
]

const STEP_GUIDE = [
  [
    '两只弹簧测力计 A、B 水平放在实验板上，**挂钩互相勾住**，两端水平对拉。',
    '拉力从 0 缓慢加到 **F = 2.4 N**：两只表的指针同步偏转，最后稳定读数。',
    '读数：**F_A = 2.4 N、F_B = 2.4 N**（分度值 0.2 N，读到 0.2 的整数倍，不估读）。',
    '示数 = **挂钩一端**受到的拉力 → **F_A = F_B**，方向相反、沿同一直线。',
  ],
  [
    '控制变量：测力计、方向都不变，**只改拉力 F**：0.8 → 1.6 → 2.4 → 3.2 N。',
    'F = 0.8 N：F_A = F_B = **0.8 N**；F = 1.6 N：F_A = F_B = **1.6 N** —— 拉力变大，两表示数一起变大。',
    'F = 2.4 N、3.2 N：F_A = F_B = 2.4 N、3.2 N —— 每一档都相等，拉力加倍两表示数同时加倍。',
    '对照：A 端固定在墙上、**只拉 B 端**（2.4 N）→ F_A = F_B = 2.4 N，一端固定不改变“等大反向”。',
  ],
  [
    '光滑长轨（1.2 m）：A 车 0.2 kg 以 **v₀ = 0.6 m/s** 撞静止的 B 车，车头缓冲弹簧片接触 **0.08 s**。',
    'm_B = 0.2 kg：碰后 v_A′ = 0、v_B′ = 0.60 m/s → **速度交换**；撞击力峰值 F′ = F = 2.36 N。',
    'm_B = 0.4 kg：碰后 v_A′ = **−0.20 m/s（反弹）**、v_B′ = 0.40 m/s；撞击力峰值 F′ = F = 3.14 N。',
    '看 F–t 图：上下两条曲线**镜像对称**（等大反向、同时出现同时消失）；m_A v₀ = m_A v_A′ + m_B v_B′。',
  ],
  [
    '异名磁极相对（N–S 相吸），A、B 各 0.2 kg，初始磁极面间距 d₀ = 0.12 m，**不接触**也能施力。',
    '等质量：同时相向靠近、同时停下，s_A = s_B = **4.75 cm** → 磁力时刻等大反向。',
    'm_B = 0.4 kg：s_A = **6.33 cm**、s_B = **3.17 cm** → 轻车位移是重车的 2 倍（**m_A·s_A = m_B·s_B**）。',
    '同名磁极相对（N–N 相斥）：同时反向分开 8.00 cm，任意时刻 **F′ = F**。',
  ],
]

const STEP_NOTES = [
  [
    '**示数 = 挂钩端所受的拉力**：两端各受 2.4 N 对拉时，每只表都读 2.4 N，不是 4.8 N。',
    '**分度值 0.2 N**：读数按 0.2 N 取整、不估读；量程 0–5 N，不能超量程。',
    '两表**同时偏转、同时回零**：作用力与反作用力同时产生、同时消失；分别作用在两个表上（异体）。',
  ],
  [
    '**只改 F**（控制变量）：其余条件完全不变，才能得出“读数相等与 F 大小无关”。',
    '一端固定：墙拉 A 的提环、B 拉 A 的挂钩，A 仍受两个力 → 两表读数仍相等（不是 B 表读数更大）。',
    '把两表读数相加（2.4 + 2.4 = 4.8 N）是错的：每只表只测**自己挂钩端**所受的力。',
  ],
  [
    '**接触瞬间**两车间的力同时出现、同时消失；F′ = −F 是一对相互作用力（分别作用于 A、B），不是平衡力。',
    'B 车越重，撞击力峰值越大（2.36 → 3.14 N），但任意时刻 **F′ 与 F 仍等大反向**。',
    '碰撞极短（0.08 s）；本模型为弹性碰撞（动量、动能都守恒），缓冲弹簧片把压缩–恢复过程放大成半正弦脉冲。',
  ],
  [
    '**非接触力**（磁力）同样遵守牛顿第三定律：施力物体同时也是受力物体，同时产生、同时消失。',
    '演示**慢动 ×0.5**（真实时间约 0.43–0.66 s）；磁力用简化模型 **F = k/d²**（k = 6×10⁻⁴ N·m²），只说明“等大反向”。',
    '位移比由质量决定：s_A : s_B = m_B : m_A（质心不动）；不是“磁铁大的一方受力大”。',
  ],
]

const CONCLUSION = [
  '挂钩对拉时两表读数总是 **F_A = F_B = 2.4 N**：作用力与反作用力**大小相等、方向相反、共线、同时**。',
  '只改拉力：每一档都有 **F_A = F_B**（0.8 / 1.6 / 2.4 / 3.2 N）；一端固定只拉另一端，两表示数仍相等。',
  '碰撞瞬间两车受力总是 **等大、反向、共线、同时**（F′ = −F）；质量不同只改变运动状态，不改变相互作用力等大反向。',
  '三种实验共同得出：**作用力与反作用力总是大小相等、方向相反、作用在同一条直线上**，同时产生、同时消失（牛顿第三定律）。',
]

const HANDS_ON = {
  goal: '自己动手：三个方案各做一遍 —— ① 弹簧对拉 ② 小车碰撞 ③ 磁铁互吸/互斥；每个方案按顺序装配 4 件器材 → 调参数 → 「▶ 演示」→ 读数据卡 → 「📌 记录数据」；三方案各 ≥ 1 组 → 「✓ 得出结论」。',
  apparatus: [
    '方案①：水平实验板 + 弹簧测力计 A、B（0–5 N，分度值 0.2 N）+ 挂钩互扣',
    '方案②：光滑长轨（0–1.2 m）+ 小车 A（0.2 kg）+ 小车 B（0.2 / 0.4 kg）+ 缓冲弹簧片',
    '方案③：光滑长轨 + 小车 A、B（车顶各放条形磁铁 50×20 mm，N / S）+ 磁极',
    '参数：① 拉力 F 0.4–4.0 N、A 端固定开关；② m_B、v₀；③ 异名吸 / 同名斥、m_B、d₀',
    '读数卡（与画布同源）：F_A / F_B 或 v 碰前 / 碰后 或 磁力 / 间距 / 位移；记录表与结论闸门',
  ],
  steps: [
    '选方案（① 弹簧对拉 / ② 小车碰撞 / ③ 磁铁互吸·斥）→ 按顺序装 4 件器材（乱序点错会提示）。',
    '调参数：① 拉力 F 滑块 0.4–4.0 N（步 0.2），可勾选「A 端固定在墙上（只拉 B）」；② B 车质量 m_B 0.2 / 0.4 kg、A 车初速 v₀ 0.4 / 0.6 / 0.8 m/s；③ 磁极 异名吸 / 同名斥、m_B、初始间距 d₀ 0.08 / 0.12 m（相吸时）。',
    '点「▶ 演示」（可 ⏸ 暂停 / ▶ 继续 / ↺ 回起点）：① 两表指针同步偏转 ② A 车撞 B 车（接触 0.08 s）③ 两车只受彼此的磁力（慢动 ×0.5）。',
    '读数据卡（与画布同源）：① F_A、F_B ② v_A、v_B（碰前 / 碰后）③ 磁力 F、间距 d、位移 s_A、s_B → 停好后点「📌 记录数据」（同参数去重）。',
    '三个方案各 ≥ 1 组 → 点「✓ 得出结论」；缺哪个方案会提示，补齐后达标。',
  ],
  note: '口径：方案① 弹簧测力计 0–5 N、分度值 0.2 N，拉力 F 0.4–4.0 N 步 0.2，示数 = 挂钩端所受拉力、按 0.2 N 取整，两表示数恒等（A 端固定只改画面不改读数）；方案② 光滑长轨 1.2 m，A 车 0.2 kg、v₀ ∈ {0.4, 0.6, 0.8} m/s，B 车 m_B ∈ {0.2, 0.4} kg 静止，缓冲弹簧片自然长 25 mm、接触 0.08 s、半正弦脉冲 F(t) = F_peak·sin(πt/Δt)、F_peak = πJ/(2Δt)，弹性碰撞 v_A′ = (m_A−m_B)v₀/(m_A+m_B)、v_B′ = 2m_A v₀/(m_A+m_B)，任意时刻 F′ = −F；方案③ 磁力简化模型 F = k/d²（k = 6×10⁻⁴ N·m²），异名相吸到磁极面间距 25 mm（车体刚好相碰）、同名相斥到 0.20 m，质心不动 m_A·s_A = m_B·s_B，演示慢动 ×0.5（绝对牛顿数为简化示意）；三种方案各 ≥ 1 组且全部等大反向（equalOk）才能得出结论；同参数不重复记录。',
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
  if (cx + 16 + tw2 <= L.right - 14 && cx + 10 < ntGeom(L, { scheme: 'spring', panelW: PW }).panelX) {
    txt(ctx, tip, L.right - 14, L.top + 22, { color: '#B0BEC5', fs: 9.4, weight: 700, align: 'right' })
  }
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

function drawFormulaCard(ctx, x, y, w, { title, lines, on, hint }) {
  const lh = 13
  const h = 20 + lines.length * lh + 8
  rr(ctx, x, y, w, h, 11)
  ctx.fillStyle = on ? 'rgba(232,245,233,0.97)' : 'rgba(255,255,255,0.55)'; ctx.fill()
  ctx.strokeStyle = on ? '#66BB6A' : '#DDE5ED'; ctx.lineWidth = on ? 1.5 : 1; ctx.stroke()
  txt(ctx, title, x + 11, y + 14, { color: on ? '#1B5E20' : '#90A4AE', fs: 10, weight: 900 })
  if (!on) {
    txt(ctx, hint || '稍后揭晓…', x + w / 2, y + h / 2 + 9, { color: '#B0BEC5', fs: 9, weight: 700, align: 'center' })
    return h
  }
  lines.forEach((ln, i) => {
    txt(ctx, ln, x + 11, y + 26 + i * lh, { color: i === lines.length - 1 ? '#1B5E20' : '#2E7D32', fs: 8.8, weight: 800, font: MONO })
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

const SIX_ELEMS = [
  ['等大', '|F′| = |F|'],
  ['反向', '方向相反'],
  ['共线', '同一直线'],
  ['同时', '同生同灭'],
  ['异体', '两个物体'],
  ['同性质', '同为弹力'],
]
function drawSixCard(ctx, x, y, w, nShow) {
  const rowH = 25
  const h = 20 + 3 * rowH + 4
  rr(ctx, x, y, w, h, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, '📌 一对相互作用力的六要素', x + 11, y + 14, { color: '#263238', fs: 9.8, weight: 900 })
  SIX_ELEMS.forEach((s, i) => {
    const col = i % 2
    const row = Math.floor(i / 2)
    const on = i < nShow
    const pw = (w - 14) / 2 - 3
    const px = x + 7 + col * ((w - 14) / 2)
    const py = y + 21 + row * rowH
    rr(ctx, px, py, pw, rowH - 4, 7)
    ctx.fillStyle = on ? 'rgba(237,231,246,0.95)' : '#F4F6F8'; ctx.fill()
    ctx.strokeStyle = on ? '#B39DDB' : '#E0E7EE'; ctx.lineWidth = 0.9; ctx.stroke()
    txt(ctx, s[0], px + 8, py + (rowH - 4) / 2, { color: on ? '#4A148C' : '#B0BEC5', fs: 8.8, weight: 900 })
    txt(ctx, s[1], px + pw - 7, py + (rowH - 4) / 2, { color: on ? '#4A148C' : '#B0BEC5', fs: 8.0, weight: 800, align: 'right', font: MONO })
  })
  return h
}

/* ================================================================== */
/* 第 ① 步：对拉基准（F = 2.4 N）→ 六要素                               */
/* ================================================================== */
function drawStep0(ctx, L, t) {
  const G = ntGeom(L, { scheme: 'spring', panelW: PW })
  const started = t >= T0.GO
  const tSim = started ? Math.min(t - T0.GO, RUN_A.tFinish) : 0
  const st = stateAtSpring(RUN_A, tSim)
  const done = started && t >= T0.TOP
  drawNTDarkRoom(ctx, L)
  drawNTSpringApparatus(ctx, G, { theme: 'dark', reading: st.fA, fixedA: false, showArrows: st.fA > 0.008 })

  // 刻度放大镜（左上）
  const mx = G.x0 + 42
  const my = L.top + 116
  const R = 30
  drawNTMagnifier(ctx, mx, my, R, st.fA, { dark: true })
  txt(ctx, '刻度放大 · 每格 0.2 N', mx, my + R + 11, { color: '#B0BEC5', fs: 7.6, weight: 800, align: 'center' })

  let tag = '两只弹簧测力计挂钩互勾、水平对拉：拉力加到 F = 2.4 N 时两表示数各是多少？'
  if (started && !done) tag = '缓慢加力：两只表的指针同步偏转…'
  if (done) tag = '✓ 读数稳定：F_A = 2.4 N、F_B = 2.4 N —— 两表示数相等'
  drawETag(ctx, G.x0 + 2, L.top + 62, tag, { bg: 'rgba(255,248,231,0.95)', fs: 8.8 })

  let y = L.top + 62
  const act = t < T0.GO ? 0 : t < T0.TOP ? 1 : t < T0.FORM ? 2 : 3
  y += drawStepsCard(ctx, G.panelX, y, PW, '🎬 演示步骤', [
    '① A、B 挂钩互勾，水平对拉（F = 2.4 N）',
    '② 两表指针同步偏转（分度值 0.2 N）',
    '③ 读数：F_A = 2.4 N、F_B = 2.4 N',
    '④ 示数 = 挂钩端拉力 → 两表示数相等',
  ], act) + 8

  y += drawFormulaCard(ctx, G.panelX, y, PW, {
    title: '🧮 F_A = F_B = 2.4 N',
    lines: [
      'F_A = F_B = 2.4 N（两表示数相等）',
      '示数 = 挂钩端所受拉力（分度 0.2 N）',
      '等大·反向·共线·同时·异体·同性质',
    ],
    on: t >= T0.FORM,
    hint: '读数稳定后揭晓两表示数…',
  }) + 8

  const nShow = t < T0.SIX ? 0 : Math.min(6, Math.floor((t - T0.SIX) / T0.SIX_STEP) + 1)
  drawSixCard(ctx, G.panelX, y, PW, nShow)

  let msg
  let tone = 'info'
  if (t < T0.GO) { msg = '两只弹簧测力计 A、B 挂钩互勾、水平对拉（0–5 N，分度值 0.2 N）：拉力加到 2.4 N 时两表示数各是多少？'; tone = 'info' }
  else if (t < T0.TOP) { msg = '缓慢加力：两只表的指针同步偏转（弹簧形变同时发生）—— 两表示数始终一样吗？'; tone = 'info' }
  else if (t < T0.FORM) { msg = '读数稳定：F_A = 2.4 N、F_B = 2.4 N —— 两表示数相等，方向相反、沿同一直线！'; tone = 'ok' }
  else if (t < T0.SIX) { msg = '算一算：示数 = 挂钩端所受的拉力，不是两端之和：两端各 2.4 N 对拉 → 每只表读 2.4 N ✓'; tone = 'ok' }
  else if (t < T0.CONC) { msg = `逐条核对六要素：${SIX_ELEMS.slice(0, nShow).map((s) => s[0]).join(' · ')} —— 两个表受到的力互为作用力与反作用力`; tone = 'info' }
  else { msg = '结论：挂钩对拉时两表读数总是 F_A = F_B —— 作用力与反作用力等大、反向、共线、同时 ✓'; tone = 'ok' }
  drawEStatus(ctx, L, msg, tone)
}

/* ================================================================== */
/* 第 ② 步：只改拉力 F（0.8 → 1.6 → 2.4 → 3.2 N）+ 一端固定对照         */
/* ================================================================== */
function drawStep1(ctx, L, t) {
  const G = ntGeom(L, { scheme: 'spring', panelW: PW })
  let idx = 0
  for (let i = 0; i < C2.length; i += 1) if (t >= C2[i].t0) idx = i
  const c = C2[idx]
  const tSim = Math.max(0, Math.min(t - c.startT, c.run.tFinish))
  const st = stateAtSpring(c.run, tSim)
  const doneClip = t >= c.endT
  drawNTDarkRoom(ctx, L)
  drawNTSpringApparatus(ctx, G, { theme: 'dark', reading: st.fA, fixedA: c.fixedA, showArrows: st.fA > 0.008 })
  const mx = G.x0 + 42
  const my = L.top + 116
  const R = 30
  drawNTMagnifier(ctx, mx, my, R, st.fA, { dark: true })
  txt(ctx, '刻度放大 · 每格 0.2 N', mx, my + R + 11, { color: '#B0BEC5', fs: 7.6, weight: 800, align: 'center' })

  let tag
  if (t < c.startT) tag = c.fixedA ? 'A 端固定在墙上、只拉 B 端（F = 2.4 N）：两表示数还相等吗？' : `F = ${c.F.toFixed(1)} N：即将水平对拉…`
  else if (!doneClip) tag = c.fixedA ? 'A 端固定：B 拉 A 的挂钩，墙拉 A 的提环 → 看两表示数…' : `F = ${c.F.toFixed(1)} N：两表指针同步偏转，示数一起变大…`
  else tag = c.fixedA ? `✓ A 端固定、只拉 B 端：F_A = F_B = ${c.F.toFixed(1)} N（仍相等）` : `✓ F = ${c.F.toFixed(1)} N：F_A = F_B = ${c.F.toFixed(1)} N`
  drawETag(ctx, G.x0 + 2, L.top + 62, tag, { bg: 'rgba(255,248,231,0.95)', fs: 8.8 })

  const reveals = C2.map((x) => t >= x.endT)
  let y = L.top + 62
  const rows = CLIP2.map((r, i) => ({
    col: r.fixedA ? '#6A1B9A' : '#E0483E',
    border: r.fixedA ? '#D1C4E9' : '#F5C6C3',
    tint: r.fixedA ? 'rgba(243,229,245,0.94)' : 'rgba(255,245,244,0.94)',
    done: reveals[i],
    title: r.fixedA ? 'A 端固定 · 只拉 B（2.4 N）' : `F = ${r.F.toFixed(1)} N`,
    right: `F_A = F_B = ${r.F.toFixed(1)} N`,
    line: r.fixedA ? '一端固定：两表示数仍相等 ✓' : '两表读数相等 ✓ 指针同步偏转',
    hint: 'F_A = ?　F_B = ?',
  }))
  y += drawClipRows(ctx, G.panelX, y, PW, {
    title: '🎚 只改拉力 F（四连发）+ 一端固定对照',
    sub: '0–5 N · 分度值 0.2 N · 只改 F，其余条件不变（控制变量）',
    rows,
  }) + 8

  const onR = t >= T1.RESULT
  if (onR) {
    rr(ctx, G.panelX, y, PW, 67, 11)
    ctx.fillStyle = 'rgba(232,245,233,0.97)'; ctx.fill()
    ctx.strokeStyle = '#66BB6A'; ctx.lineWidth = 1.5; ctx.stroke()
    txt(ctx, '✓ 规律', G.panelX + 11, y + 14, { color: '#1B5E20', fs: 10, weight: 900 })
    txt(ctx, '每一档 F：F_A = F_B（0.8 / 1.6 / 2.4 / 3.2 N）', G.panelX + 11, y + 28, { color: '#2E7D32', fs: 8.8, weight: 800, font: MONO })
    txt(ctx, '拉力 F 加倍 → 两表示数同时加倍', G.panelX + 11, y + 41, { color: '#2E7D32', fs: 8.8, weight: 800 })
    txt(ctx, '一端固定只拉另一端：两表示数仍相等', G.panelX + 11, y + 54, { color: '#1B5E20', fs: 8.8, weight: 900 })
  } else {
    rr(ctx, G.panelX, y, PW, 67, 11)
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill()
    ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1; ctx.stroke()
    txt(ctx, '✓ 规律', G.panelX + 11, y + 14, { color: '#90A4AE', fs: 10, weight: 900 })
    txt(ctx, `已揭晓 ${reveals.filter(Boolean).length} / ${CLIP2.length} 档 …`, G.panelX + PW / 2, y + 42, { color: '#B0BEC5', fs: 9, weight: 700, align: 'center' })
  }

  let msg
  let tone = 'info'
  if (t >= T1.CONC) {
    msg = '结论：只改拉力 F，每一档两表示数都相等（F_A = F_B）；一端固定只拉另一端，两表示数仍相等 ✓'
    tone = 'ok'
  } else if (t >= T1.RESULT) {
    msg = '看记录：0.8 / 1.6 / 2.4 / 3.2 N 每一档 F_A = F_B，拉力加倍两表示数同时加倍；A 端固定在墙上只拉 B 端，两表仍读 2.4 N'
    tone = 'ok'
  } else if (t >= C2[0].t0) {
    if (t < c.startT) { msg = c.fixedA ? '对照：A 端固定在墙上、只拉 B 端（F = 2.4 N），其余不变' : `只改拉力：F = ${c.F.toFixed(1)} N（其余不变，控制变量）`; tone = 'info' }
    else if (!doneClip) { msg = c.fixedA ? 'B 端受力拉 A：墙拉 A 的提环、B 拉 A 的挂钩，A 仍受两个力 → 两表示数？' : `F = ${c.F.toFixed(1)} N：两表指针同步偏转，示数在 0.2 N 的整数倍上跳动…`; tone = 'info' }
    else { msg = c.fixedA ? 'A 端固定、只拉 B 端：F_A = F_B = 2.4 N —— 一端固定不改变“等大反向”' : `F = ${c.F.toFixed(1)} N：F_A = F_B = ${c.F.toFixed(1)} N ✓ —— 两表示数相等`; tone = 'ok' }
  } else {
    msg = '只改一个量：拉力 F（0.8 → 1.6 → 2.4 → 3.2 N）；测力计、方向、接触面都不变'
    tone = 'info'
  }
  drawEStatus(ctx, L, msg, tone)
}

/* ================================================================== */
/* 第 ③ 步：小车碰撞（A 车 0.2 kg、v₀ = 0.6 m/s 撞静止 B 车）            */
/* ================================================================== */
function drawCartsStage(ctx, G, st, mB, bumper) {
  drawNTTrack(ctx, G, { dark: true })
  drawNTCart(ctx, G, st.xA, { kind: 'A', bumper, dark: true })
  drawNTCart(ctx, G, st.xB, { kind: 'B', bumper: null, dark: true })
  const mm = G.mm
  const cartTop = G.yBase - 46 * mm
  drawNTTag(ctx, G.wx(st.xA), cartTop - 44, 'A 0.2 kg', { dark: true, bd: '#64B5F6', fg: '#0D47A1', fs: 8.2 })
  drawNTTag(ctx, G.wx(st.xB), cartTop - 44, `B ${mB.toFixed(1)} kg`, { dark: true, bd: '#FFB74D', fg: '#A35A12', fs: 8.2 })
}

function drawStep2(ctx, L, t) {
  const G = ntGeom(L, { scheme: 'carts', panelW: PW, win: [0.09, 0.91] })
  let idx = 0
  for (let i = 0; i < C3.length; i += 1) if (t >= C3[i].t0) idx = i
  const c = C3[idx]
  const tSim = Math.max(0, Math.min(t - c.startT, c.run.tFinish))
  const st = stateAtCarts(c.run, tSim)
  const doneClip = t >= c.endT
  drawNTDarkRoom(ctx, L)
  const bumper = Math.max(0.002, Math.min(BUMPER_L, st.xB - st.xA - CART_BODY))
  drawCartsStage(ctx, G, st, c.mB, bumper)

  const mm = G.mm
  const cartTop = G.yBase - 46 * mm
  if (st.F > 0.01) {
    const xc = G.wx(st.xB - CART_BODY / 2)
    drawNTForcePair(ctx, {
      x: xc, y: cartTop - 9, F: st.F, Fref: c.run.Fpeak, dark: true, maxLen: 78, minLen: 18,
      colR: COL.fBlue, colL: COL.fRed, labelR: 'F', labelL: "F′", subR: 'A 对 B', subL: 'B 对 A',
    })
  }

  let tag
  if (t < c.startT) tag = `A 车 0.2 kg 以 v₀ = 0.6 m/s 驶来；B 车（${c.mB.toFixed(1)} kg）静止在轨道上…`
  else if (!doneClip) {
    if (st.phase === 'before') tag = 'A 车匀速前进（光滑长轨），即将撞上静止的 B 车…'
    else if (st.phase === 'contact') tag = `接触中（0.08 s）：F′ = F = ${st.F.toFixed(2)} N —— 等大、反向、同时`
    else tag = `碰后：v_A′ = ${sgn(c.run.vA1)} m/s，v_B′ = ${c.run.vB1.toFixed(2)} m/s${Math.abs(c.run.vA1) < 1e-9 ? '（速度交换）' : '（A 反弹、B 前进）'}`
  } else {
    tag = `✓ m_B = ${c.mB.toFixed(1)} kg：v_A′ = ${sgn(c.run.vA1)}、v_B′ = ${c.run.vB1.toFixed(2)} m/s ｜ 撞击力峰值 F′ = F = ${c.run.Fpeak.toFixed(2)} N`
  }
  drawETag(ctx, G.x0 + 2, L.top + 62, tag, { bg: 'rgba(255,248,231,0.95)', fs: 8.8 })

  const reveals = C3.map((x) => t >= x.endT)
  let y = L.top + 62
  const rows = RUNS3.map((r, i) => {
    const eq = Math.abs(r.run.vA1) < 1e-9
    return {
      col: eq ? '#2F7FE0' : '#E0483E',
      done: reveals[i],
      title: `撞静止 B 车：m_B = ${r.mB.toFixed(1)} kg`,
      right: `F 峰值 ${r.run.Fpeak.toFixed(2)} N`,
      line: `v_A′ = ${sgn(r.run.vA1)}　v_B′ = ${r.run.vB1.toFixed(2)} m/s　${eq ? '速度交换 ✓' : 'A 反弹 ✓'}`,
      hint: 'v_A′ = ?　v_B′ = ?',
    }
  })
  y += drawClipRows(ctx, G.panelX, y, PW, {
    title: '🎚 小车碰撞（两连发）',
    sub: 'A 车 0.2 kg · v₀ = 0.6 m/s · 光滑长轨 · 缓冲弹簧片接触 0.08 s',
    rows,
  }) + 8

  drawNTForceTimeChart(ctx, G.panelX, y, PW, 112, c.run, tSim, { dark: false })
  y += 120

  const onR = t >= T2.RESULT
  rr(ctx, G.panelX, y, PW, 67, 11)
  ctx.fillStyle = onR ? 'rgba(232,245,233,0.97)' : 'rgba(255,255,255,0.55)'; ctx.fill()
  ctx.strokeStyle = onR ? '#66BB6A' : '#DDE5ED'; ctx.lineWidth = onR ? 1.5 : 1; ctx.stroke()
  txt(ctx, '✓ 撞击力：一对相互作用力', G.panelX + 11, y + 14, { color: onR ? '#1B5E20' : '#90A4AE', fs: 10, weight: 900 })
  if (onR) {
    txt(ctx, 'F′ = −F：等大、反向、同时出现同时消失', G.panelX + 11, y + 28, { color: '#2E7D32', fs: 8.8, weight: 800 })
    txt(ctx, 'm_B = 0.2 kg：速度交换（峰值 2.36 N）', G.panelX + 11, y + 41, { color: '#2E7D32', fs: 8.8, weight: 800 })
    txt(ctx, 'm_B = 0.4 kg：A 反弹 −0.20 m/s（峰值 3.14 N）', G.panelX + 11, y + 54, { color: '#1B5E20', fs: 8.8, weight: 900 })
  } else {
    txt(ctx, `已揭晓 ${reveals.filter(Boolean).length} / ${RUNS3.length} 种 …`, G.panelX + PW / 2, y + 42, { color: '#B0BEC5', fs: 9, weight: 700, align: 'center' })
  }

  let msg
  let tone = 'info'
  if (t >= T2.CONC) {
    msg = '结论：碰撞瞬间两车受力总是等大、反向、共线、同时（F′ = −F）；质量不同只改变运动状态，不改变等大反向 ✓'
    tone = 'ok'
  } else if (t >= T2.RESULT) {
    msg = '看 F–t 图：上下两条曲线镜像对称（等大反向）；B 车越重撞击力峰值越大（2.36 → 3.14 N），但任意时刻 F′ = F'
    tone = 'ok'
  } else if (t >= C3[0].t0) {
    if (t < c.startT) { msg = `A 车 0.2 kg 以 v₀ = 0.6 m/s 撞静止的 B 车（${c.mB.toFixed(1)} kg）：碰后速度各是多少？`; tone = 'info' }
    else if (!doneClip) {
      if (st.phase === 'before') { msg = '碰前：A 车以 0.6 m/s 匀速前进（光滑长轨），B 车静止 —— 即将接触缓冲弹簧片…'; tone = 'info' }
      else if (st.phase === 'contact') { msg = `接触中（0.08 s）：弹簧片压缩再恢复，撞击力 F′ = F = ${st.F.toFixed(2)} N（此时最大）—— A 受向左、B 受向右，等大反向`; tone = 'info' }
      else { msg = Math.abs(c.run.vA1) < 1e-9 ? '碰后：A 车停下、B 车以 0.60 m/s 前进（速度交换）；两车受力始终等大反向' : '碰后：A 车反弹（−0.20 m/s）、B 车以 0.40 m/s 前进；两车受力始终等大反向'; tone = 'ok' }
    } else { msg = `✓ m_B = ${c.mB.toFixed(1)} kg：v_A′ = ${sgn(c.run.vA1)} m/s、v_B′ = ${c.run.vB1.toFixed(2)} m/s；撞击力峰值 F′ = F = ${c.run.Fpeak.toFixed(2)} N`; tone = 'ok' }
  } else {
    msg = 'A 车 0.2 kg、v₀ = 0.6 m/s 撞静止的 B 车：m_B = 0.2 kg 与 0.4 kg 两种情况，谁的撞击力更大？'
    tone = 'info'
  }
  drawEStatus(ctx, L, msg, tone)
}

/* ================================================================== */
/* 第 ④ 步：磁铁互吸 / 互斥（非接触，慢动 ×0.5，三连发）                  */
/* ================================================================== */
function drawStep3(ctx, L, t) {
  const G = ntGeom(L, { scheme: 'magnet', panelW: PW, win: [0.33, 0.83] })
  let idx = 0
  for (let i = 0; i < C4.length; i += 1) if (t >= C4[i].t0) idx = i
  const c = C4[idx]
  const tSim = Math.max(0, Math.min((t - c.startT) * MAG_SLOW, c.run.tFinish))
  const st = stateAtMagnets(c.run, tSim)
  const doneClip = t >= c.endT
  const isAtt = c.run.polarity === 'attract'
  drawNTDarkRoom(ctx, L)
  drawNTTrack(ctx, G, { dark: true })

  // 初位置参考虚线
  ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1; ctx.setLineDash([3, 3])
  for (const x0 of [c.run.xA[0], c.run.xB[0]]) {
    const x = G.wx(x0)
    ctx.beginPath(); ctx.moveTo(x, G.yBase - 48 * G.mm); ctx.lineTo(x, G.yBase); ctx.stroke()
  }
  ctx.restore()

  drawNTCart(ctx, G, st.xA, { kind: 'A', bumper: null, magnet: { facing: 'N' }, dark: true })
  drawNTCart(ctx, G, st.xB, { kind: 'B', bumper: null, magnet: { facing: isAtt ? 'S' : 'N' }, dark: true })
  const mm = G.mm
  const cartTop = G.yBase - 46 * mm
  const magTop = cartTop - 20 * mm
  drawNTTag(ctx, G.wx(st.xA) - 16, magTop - 60, 'A 0.2 kg', { dark: true, bd: '#64B5F6', fg: '#0D47A1', fs: 8.2 })
  drawNTTag(ctx, G.wx(st.xB) + 16, magTop - 60, `B ${c.run.mB.toFixed(1)} kg`, { dark: true, bd: '#FFB74D', fg: '#A35A12', fs: 8.2 })

  // 一对等大反向的磁力（从两车中点画）
  const ay = magTop - 9
  const xc = G.wx((st.xA + st.xB) / 2)
  if (isAtt) {
    drawNTForcePair(ctx, {
      x: xc, y: ay, F: st.F, Fref: c.run.Fpeak, dark: true, maxLen: 78, minLen: 18,
      colR: COL.fRed, colL: COL.fBlue, labelR: "F′", labelL: 'F', subR: 'B 对 A', subL: 'A 对 B',
    })
  } else {
    drawNTForcePair(ctx, {
      x: xc, y: ay, F: st.F, Fref: c.run.Fpeak, dark: true, maxLen: 78, minLen: 18,
      colR: COL.fBlue, colL: COL.fRed, labelR: 'F', labelL: "F′", subR: 'A 对 B', subL: 'B 对 A',
    })
  }
  // 磁极面间距（标注在两车标签上方一行）
  txt(ctx, `d = ${st.d.toFixed(3)} m`, xc, magTop - 84, { color: '#FFE082', fs: 8.2, weight: 900, align: 'center', font: MONO })

  let tag
  if (t < c.startT) tag = isAtt ? `异名磁极相对（N–S）：A、B 各 0.2 / ${c.run.mB.toFixed(1)} kg，d₀ = 0.12 m，由静止释放…` : '同名磁极相对（N–N）：等质量 0.2 kg，d₀ = 0.04 m，由静止释放…'
  else if (!doneClip) tag = isAtt ? `异名相吸（慢动 ×0.5）：相向靠近 —— 任意时刻 F′ = F = ${st.F.toFixed(2)} N` : `同名相斥（慢动 ×0.5）：相背分开 —— 任意时刻 F′ = F = ${st.F.toFixed(2)} N`
  else tag = isAtt ? `✓ 吸到一起：s_A = ${cm(c.run.sA)} cm、s_B = ${cm(c.run.sB)} cm` : `✓ 相斥分开到 d = ${c.run.repelMax.toFixed(2)} m：s_A = s_B = ${cm(c.run.sA)} cm`
  drawETag(ctx, G.x0 + 2, L.top + 62, tag, { bg: 'rgba(255,248,231,0.95)', fs: 8.8 })

  const reveals = C4.map((x) => t >= x.endT)
  let y = L.top + 62
  const rows = [
    { title: '异名相吸 · 等质量 0.2/0.2', right: `s_A = s_B = ${cm(RUNS4[0].run.sA)} cm`, line: '同时靠近、同时停下 ✓ 受力等大反向', hint: 's_A = ?　s_B = ?' },
    { title: '异名相吸 · m_B = 0.4 kg', right: `s_A ${cm(RUNS4[1].run.sA)} / s_B ${cm(RUNS4[1].run.sB)} cm`, line: '轻车位移是重车的 2 倍 ✓（质心不动）', hint: 's_A : s_B = ?' },
    { title: '同名相斥 · 等质量 0.2/0.2', right: `s_A = s_B = ${cm(RUNS4[2].run.sA)} cm`, line: '同时反向分开 ✓ F′ = F 仍等大反向', hint: 's_A = ?　s_B = ?' },
  ].map((r, i) => ({ ...r, col: i === 2 ? '#6A1B9A' : '#2E7D32', done: reveals[i] }))
  y += drawClipRows(ctx, G.panelX, y, PW, {
    title: '🎚 磁铁互吸 / 互斥（三连发 · 慢动 ×0.5）',
    sub: 'F = k/d²（简化）· A 车 0.2 kg · d₀ 0.12（吸）/ 0.04（斥）m',
    rows,
  }) + 8

  drawNTForceDistChart(ctx, G.panelX, y, PW, 104, c.run, st.d, { dark: false })
  y += 112

  const onR = t >= T3.RESULT
  rr(ctx, G.panelX, y, PW, 67, 11)
  ctx.fillStyle = onR ? 'rgba(232,245,233,0.97)' : 'rgba(255,255,255,0.55)'; ctx.fill()
  ctx.strokeStyle = onR ? '#66BB6A' : '#DDE5ED'; ctx.lineWidth = onR ? 1.5 : 1; ctx.stroke()
  txt(ctx, '✓ 非接触力也遵守牛顿第三定律', G.panelX + 11, y + 14, { color: onR ? '#1B5E20' : '#90A4AE', fs: 10, weight: 900 })
  if (onR) {
    txt(ctx, '任意时刻 F′ = F：等大、反向、同时变化', G.panelX + 11, y + 28, { color: '#2E7D32', fs: 8.8, weight: 800 })
    txt(ctx, '位移比 s_A : s_B = m_B : m_A（质心不动）', G.panelX + 11, y + 41, { color: '#2E7D32', fs: 8.8, weight: 800 })
    txt(ctx, '异名吸 / 同名斥：都是相互作用力', G.panelX + 11, y + 54, { color: '#1B5E20', fs: 8.8, weight: 900 })
  } else {
    txt(ctx, `已揭晓 ${reveals.filter(Boolean).length} / ${C4.length} 种 …`, G.panelX + PW / 2, y + 42, { color: '#B0BEC5', fs: 9, weight: 700, align: 'center' })
  }

  let msg
  let tone = 'info'
  if (t >= T3.CONC) {
    msg = '结论：三种实验（弹簧对拉、小车碰撞、磁铁吸/斥）都得到 F′ = −F —— 作用力与反作用力总是等大、反向、共线、同时 ✓'
    tone = 'ok'
  } else if (t >= T3.RESULT) {
    msg = '看记录：异名相吸等质量 s_A = s_B；m_B = 0.4 kg 时 s_A : s_B = 2 : 1（m_A·s_A = m_B·s_B）；同名相斥同样等大反向'
    tone = 'ok'
  } else if (t >= C4[0].t0) {
    if (t < c.startT) { msg = isAtt ? `异名磁极相对（N–S 相吸）：A 0.2 kg、B ${c.run.mB.toFixed(1)} kg，d₀ = 0.12 m —— 不接触也能施力` : '同名磁极相对（N–N 相斥）：等质量 0.2 kg —— 看两车如何分开'; tone = 'info' }
    else if (!doneClip) { msg = isAtt ? `相向靠近（慢动 ×0.5）：F′ = F = ${st.F.toFixed(2)} N，磁力越来越大；两车同时加速、同时停下` : `相背分开（慢动 ×0.5）：F′ = F = ${st.F.toFixed(2)} N 逐渐减小 —— 同时受力、同时停止`; tone = 'info' }
    else { msg = isAtt ? `吸到一起：s_A = ${cm(c.run.sA)} cm、s_B = ${cm(c.run.sB)} cm（${c.run.mB > c.run.mA ? '轻车位移是重车的 2 倍' : '等质量位移相等'}）· m_A·s_A = m_B·s_B ✓` : `相斥分开到 d = ${c.run.repelMax.toFixed(2)} m：两车各移动 ${cm(c.run.sA)} cm，受力始终等大反向 ✓`; tone = 'ok' }
  } else {
    msg = '异名磁极相对相吸、同名磁极相对相斥（慢动 ×0.5 演示）：它们之间的磁力也等大反向吗？'
    tone = 'info'
  }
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
export default function NewtonThirdLawScene() {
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
        const L = newtonThirdLayout(w, h)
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
    '▶ 演示：弹簧测力计对拉（F = 2.4 N）→ 两表示数 → 六要素',
    '▶ 演示：只改拉力 F 0.8 → 1.6 → 2.4 → 3.2 N + 一端固定对照',
    '▶ 演示：小车碰撞（m_B = 0.2 / 0.4 kg）→ 撞击力 F′ = −F',
    '▶ 演示：磁铁异名相吸 / 同名相斥（慢动 ×0.5）',
  ]
  const PRIMARY_RUN = [
    '正在演示：对拉加力 → 两表同步偏转 → 读数 → 六要素…',
    '正在演示：只改拉力 F 四连发 + 一端固定对照（1× 真实时间）…',
    '正在演示：小车碰撞两连发（1× 真实时间）…',
    '正在演示：磁铁互吸 / 互斥三连发（慢动 ×0.5）…',
  ]
  const primaryLabel = !s.run ? PRIMARY_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]

  // 侧栏 live 卡（3 项；多段连发步骤取已揭晓的最后一个，不提前剧透）
  let liveItems
  if (step === 0) {
    const started = t >= T0.GO
    const nShow = t < T0.SIX ? 0 : Math.min(6, Math.floor((t - T0.SIX) / T0.SIX_STEP) + 1)
    liveItems = [
      ['状态', !started ? '待播放' : t < T0.TOP ? '对拉加力中…' : '读数稳定 ✓', t >= T0.TOP ? COL.orange : COL.gray],
      ['两表示数', t >= T0.TOP + 0.2 ? 'F_A = F_B = 2.4 N' : '—', t >= T0.TOP + 0.2 ? COL.green : COL.gray],
      ['六要素', nShow >= 6 ? '等大 · 反向 · 共线 · 同时' : nShow > 0 ? `已揭晓 ${nShow} / 6` : '—', nShow >= 6 ? COL.purple : COL.gray],
    ]
  } else if (step === 1) {
    const rev = C2.filter((x) => t >= x.endT).length
    const cur = C2[Math.max(0, Math.min(rev, C2.length) - 1)]
    liveItems = [
      ['已演示', rev > 0 ? `已揭晓 ${rev} / ${C2.length} 档` : '准备中…', rev >= C2.length ? COL.green : COL.orange],
      ['当前示数', rev > 0 ? `F_A = F_B = ${cur.F.toFixed(1)} N${cur.fixedA ? '（A 固定）' : ''}` : '—', rev > 0 ? COL.blue : COL.gray],
      ['规律', rev >= 2 ? '只改 F → 两表示数仍相等' : '—', rev >= 2 ? COL.purple : COL.gray],
    ]
  } else if (step === 2) {
    const rev = C3.filter((x) => t >= x.endT).length
    const cur = C3[Math.max(0, Math.min(rev, C3.length) - 1)]
    liveItems = [
      ['已演示', rev > 0 ? `已揭晓 ${rev} / ${C3.length} 种（m_B = ${C3.slice(0, rev).map((x) => x.mB.toFixed(1)).join(' / ')} kg）` : '准备中…', rev >= C3.length ? COL.green : COL.orange],
      ['碰后速度', rev > 0 ? `v_A′ = ${sgn(cur.run.vA1)}　v_B′ = ${cur.run.vB1.toFixed(2)} m/s` : '—', rev > 0 ? COL.blue : COL.gray],
      ['撞击力峰值', rev > 0 ? `F′ = F = ${cur.run.Fpeak.toFixed(2)} N` : '—', rev > 0 ? COL.red : COL.gray],
    ]
  } else {
    const rev = C4.filter((x) => t >= x.endT).length
    const cur = C4[Math.max(0, Math.min(rev, C4.length) - 1)]
    liveItems = [
      ['已演示', rev > 0 ? `已揭晓 ${rev} / ${C4.length} 种` : '准备中…', rev >= C4.length ? COL.green : COL.orange],
      ['位移 s_A / s_B', rev > 0 ? `${cm(cur.run.sA)} / ${cm(cur.run.sB)} cm` : '—', rev > 0 ? COL.blue : COL.gray],
      ['规律', rev >= 2 ? '受力 F′ = F 始终等大反向' : '—', rev >= 2 ? COL.purple : COL.gray],
    ]
  }

  const footNote = compact
    ? '口径：① 弹簧 0–5 N / 0.2 N 分度 ② 小车 0.2 kg · v₀ 0.6 m/s（弹性碰撞）③ 磁铁 F = k/d² 慢动 ×0.5'
    : `口径：① 弹簧测力计 0–5 N、分度值 0.2 N，示数 = 挂钩端所受拉力（两端各 2.4 N 对拉每只表读 2.4 N，不是两端之和）；② 光滑长轨 1.2 m，A 车 0.2 kg、v₀ = 0.6 m/s，B 车 0.2 / 0.4 kg 静止，缓冲弹簧片接触 0.08 s、半正弦脉冲 F(t) = F_peak·sin(πt/Δt)，弹性碰撞 v_A′ = (m_A−m_B)v₀/(m_A+m_B)；③ 磁力简化模型 F = k/d²（k = 6×10⁻⁴ N·m²），异名相吸到磁极面间距 25 mm、同名相斥到 0.20 m，演示慢动 ×0.5（绝对牛顿数为简化示意）；直通「自己动手」另可测 v₀ ∈ {0.4, 0.6, 0.8} m/s、d₀ ∈ {0.08, 0.12} m、F ∈ [0.4, 4.0] N；1× 真实时间（磁铁慢动 ×0.5）。`
  const title = '牛顿第三定律（作用力与反作用力）'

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
        <NbNewtonThirdLab key={labKey} />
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
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 15.5 } : null) }}>{compact ? '牛顿第三定律' : '⚙️ 牛顿第三定律（作用力与反作用力）'}</div>
                <div style={{ ...styles.panelSub, ...(compact ? { fontSize: 11 } : null) }}>{compact ? '弹簧对拉 · 小车碰撞 · 磁铁吸/斥' : '弹簧测力计对拉 · 小车碰撞 · 磁铁互吸/斥 · 三方案验证 F′ = −F'}</div>
              </div>
              <span style={styles.badge}>增强 · 三方案</span>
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