/**
 * CollisionLabScene.jsx — 碰撞实验室（力学 · 课标外增强 · PhET Collision Lab 同款 · 一维碰撞与恢复系数 e）
 *
 * Tab1「📊 实验演示」对标抖音同知识点视频（四步）：
 *   ① 等质量弹性对撞（1 kg ↔ 1 kg，+2 / −1 m/s，e = 100%）：速度互换 → p前 = p后 = 1.00 kg·m/s，Ek 2.5 J 不变。
 *   ② 只改恢复系数 e（100% → 50% → 0%）：动能损失 0% / 67.5% / 90.0%，p 恒为 1.00；e = 0 粘合同速 +0.50 m/s。
 *   ③ 只改质量（e = 100%，v₁ = +2，v₂ = 0）：重撞轻 3→1（+1.00 / +3.00）、等质量 1→1（0 / +2.00）、轻撞重 1→3（−1.00 / +1.00）。
 *   ④ 易错辨析：恢复系数算法 / e = 0 不是停下（等质量一静一动粘合 v′ = +1.00 m/s）/ 动量守恒 ≠ 动能守恒。
 * Tab2「🔧 自己动手」= NbCollisionLab（PhET 亮色画布：4 件错序装配 + 滑块 / 预设 + 播放暂停回起点 + 三类碰撞记录闸门）。
 * 物理口径全部来自 collisionModel.js；画法来自 collisionRig.js；右侧六栏用 RichText（**加粗** 只给条件/数值/易错词）。
 */
import React, { useRef, useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import SceneShell from '../ui/SceneShell'
import RichText from '../ui/RichText'
import NbCollisionLab from './NbCollisionLab'
import {
  POST_MAX, simulate, stateAt, typeOfE,
} from './collisionModel'
import {
  collisionLayout, cGeom, drawCollisionStage, drawCChart, drawEStatus, drawETag,
} from './collisionRig'
import { rr, txt, FONT, MONO } from './densityRig'

const C = {
  blue: '#1565C0', orange: '#E65100', green: '#2E7D32', purple: '#6A1B9A',
  red: '#C62828', teal: '#00897B', ink: '#263238', gray: '#78909C',
}
const sgn = (v, d = 2) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(d)}`
const pctTxt = (e) => `${Math.round(e * 100)}%`

/* ---------------- 模型数据（模块级，rAF 内只读） ---------------- */
const P0 = { m1: 1, m2: 1, v1: 2, v2: -1, e: 1 }
const RUN0 = simulate(P0) // ① 等质量弹性对撞
const E_RUNS = [1, 0.5, 0].map((e) => simulate({ m1: 1, m2: 1, v1: 2, v2: -1, e })) // ② 只改 e
const M_RUNS = [
  { tag: '①', name: '重撞轻', m1: 3, m2: 1, col: '#1565C0', run: simulate({ m1: 3, m2: 1, v1: 2, v2: 0, e: 1 }) },
  { tag: '②', name: '等质量', m1: 1, m2: 1, col: '#00897B', run: simulate({ m1: 1, m2: 1, v1: 2, v2: 0, e: 1 }) },
  { tag: '③', name: '轻撞重', m1: 1, m2: 3, col: '#6A1B9A', run: simulate({ m1: 1, m2: 3, v1: 2, v2: 0, e: 1 }) },
]
const RUN3 = simulate({ m1: 1, m2: 1, v1: 2, v2: 0, e: 0 }) // ④ e = 0 一静一动（粘合同速 +1.00）

/* ---------------- 时间线（全部由模型派生） ---------------- */
// ① 等质量弹性对撞
const T0 = { GO: 0.7, POST: 1.5 }
T0.COL = T0.GO + RUN0.tCol
T0.FORM = T0.COL + T0.POST + 0.15
T0.CMP = T0.FORM + 1.9
T0.CONC = T0.CMP + 1.6

// ② e 三连发（100% → 50% → 0%）
const C1_PRE = 0.35
const C1_POST = 1.45
const C1 = []
{
  let acc = 0.35
  E_RUNS.forEach((run) => {
    const dur = C1_PRE + run.tCol + C1_POST
    C1.push({ run, e: run.e, t0: acc, colT: acc + C1_PRE + run.tCol, endT: acc + dur })
    acc += dur
  })
}
const T1 = { CHART: C1[2].endT + 0.25 }
T1.CONC = T1.CHART + 1.9

// ③ 质量比三连发（3→1 / 1→1 / 1→3）
const C2_POST = 1.2
const C2 = []
{
  let acc = 0.3
  M_RUNS.forEach((m) => {
    const dur = 0.3 + m.run.tCol + C2_POST
    C2.push({ ...m, t0: acc, colT: acc + 0.3 + m.run.tCol, endT: acc + dur })
    acc += dur
  })
}
const T2 = { BARS: C2[2].endT + 0.25 }
T2.CONC = T2.BARS + 1.9

// ④ 易错辨析
const T4 = { GO: 0.4, POST: 1.35 }
T4.COL = T4.GO + RUN3.tCol
T4.CLIP = T4.COL + T4.POST
const T4_ERR = [0.5, 3.4, 6.2]
const T4_CONC = 8.3

const DUR = [
  T0.CONC + 1.4,
  T1.CONC + 1.5,
  T2.CONC + 1.5,
  9.8,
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
  purpose: '认识一维碰撞：用**恢复系数 e** 区分弹性、非弹性与完全非弹性碰撞，看动量与动能怎样变化。',
  principle: '光滑水平面上两球沿同一直线碰撞：**动量守恒与 e 无关**\n**m₁v₁ + m₂v₂ = m₁v₁′ + m₂v₂′**\n**恢复系数 e = (v₂′ − v₁′) / (v₁ − v₂) = 分离速度 / 接近速度**（0 ≤ e ≤ 1）。\n碰后速度（v₁ > v₂ 时）：**v₁′ = [(m₁ − e·m₂)v₁ + (1 + e)m₂v₂] / (m₁ + m₂)**，v₂′ 同理（1 ↔ 2 互换）。\n动能损失：**ΔEk = ½·μ·(1 − e²)·(v₁ − v₂)²**，μ = m₁m₂/(m₁ + m₂)。\n**e = 1** 弹性（动能守恒）；**0 < e < 1** 非弹性（部分损失）；**e = 0** 完全非弹性（粘合同速，损失最大）。',
  apparatus: '①**光滑水平轨道**（0–10 m，带刻度尺，无摩擦）\n②**小球 A、B**（红 / 蓝，半径随质量增大）\n③**速度矢量**（绿正红负）与**动量箭头**（紫）\n④**质心标记 ×**（合外力为零，匀速前进）\n⑤**恢复系数调节器 e**（0–100%，PhET 同款）',
}

const STEPS = [
  { short: '① 等质量对撞' },
  { short: '② 恢复系数 e' },
  { short: '③ 质量比对照' },
  { short: '④ 易错结论' },
]
const TOP_TITLE = [
  '① 等质量弹性对撞：碰后两球竟然互换速度？',
  '② 只改恢复系数 e：碰后动能丢了多少？',
  '③ 换个质量再碰：等质量 / 重撞轻 / 轻撞重',
  '④ 易错辨析：这三个坑你踩过几个？',
]
const RIGHT_TIP = [
  '力学 · 选择性必修一 · 碰撞（增强）',
  'e = 分离速度 / 接近速度',
  'e = 100% · v₂ = 0 · v₁ = +2 m/s',
  '0 ≤ e ≤ 1 · 动量总是守恒',
]
const CHIPS = [
  ['m₁ = m₂ = 1.0 kg', 'v₁ = +2.0 m/s', 'v₂ = −1.0 m/s', 'e = 100%'],
  ['只改 e：100% → 50% → 0%', 'm₁ = m₂ = 1 kg', 'v₁ = +2，v₂ = −1 m/s'],
  ['e = 100% · v₂ = 0', '重撞轻 3→1', '等质量 1→1', '轻撞重 1→3'],
  ['① e 的算法', '② e = 0 不是停下', '③ 动量守恒 ≠ 动能守恒'],
]

const STEP_GUIDE = [
  [
    '规定**向右为正**：球 A（1.0 kg）在 2.5 m 处，v₁ = **+2.0 m/s**；球 B（1.0 kg）在 6.5 m 处，v₂ = **−1.0 m/s**。',
    '光滑轨道无摩擦：碰前两球**匀速靠近**，接近速度 v₁ − v₂ = **3.0 m/s**，e = **100%**（弹性）。',
    '碰撞瞬间：等质量弹性正碰 → **速度互换**：v₁′ = **−1.00 m/s**、v₂′ = **+2.00 m/s**。',
    '碰后：p前 = 1×2 + 1×(−1) = **1.00**；p后 = 1×(−1) + 1×2 = **1.00 kg·m/s**；Ek前 = Ek后 = **2.5 J** → 动量和动能都守恒。',
  ],
  [
    '控制变量：m₁ = m₂ = 1 kg、v₁ = +2 m/s、v₂ = −1 m/s 不变，**只改恢复系数 e**：100% → 50% → 0%。',
    'e = **100%**（弹性）：v₁′ = −1.00、v₂′ = +2.00 m/s，动能损失 **0%**。',
    'e = **50%**（部分弹性）：v₁′ = −0.25、v₂′ = +1.25 m/s，动能损失 **67.5%**。',
    'e = **0%**（完全非弹性）：两球**粘在一起**以共同速度 **+0.50 m/s** 前进，动能损失 **90.0%**；三种情况 p前 = p后 = 1.00 kg·m/s。',
  ],
  [
    'e = 100%、v₂ = 0（B 静止）、v₁ = +2 m/s 不变，只改质量：先看**重撞轻 3 kg → 1 kg**。',
    '重撞轻：v₁′ = **+1.00**、v₂′ = **+3.00 m/s**（A 同向前进，B 被撞飞）→ p前 = p后 = **6.00 kg·m/s**。',
    '等质量（1 → 1）：v₁′ = **0**、v₂′ = **+2.00 m/s**（A 停住，速度传给 B）。',
    '轻撞重（1 → 3）：v₁′ = **−1.00 m/s**（**反弹**，取负）、v₂′ = **+1.00 m/s** → p前 = p后 = 2.00 kg·m/s；三组动能都守恒。',
  ],
  [
    '易错①：恢复系数**不是**「碰后速度 ÷ 碰前速度」，而是**分离速度 ÷ 接近速度**：e = (v₂′ − v₁′)/(v₁ − v₂)。',
    '易错②：e = 0 **不是**「碰后都停下」：两球粘在一起，以共同速度 v′ = **p前/(m₁ + m₂)** 前进（本例 +1.00 m/s）。',
    '易错③：**动量守恒 ≠ 动能守恒**：0 ≤ e ≤ 1 时动量总守恒；动能只在 **e = 1** 时守恒，e = 0 损失最大。',
    '结论：一维碰撞 m₁v₁ + m₂v₂ = **m₁v₁′ + m₂v₂′**（普适）；e = 1 弹性（Ek 守恒）、0 < e < 1 非弹性（Ek 减少）、e = 0 完全非弹性（同速）。',
  ],
]

const STEP_NOTES = [
  [
    '速度是**矢量**：先规定向右为正，向左的 v₂ = −1.0 m/s 与碰后反弹的**负速度**都要带负号。',
    '画面按 **1× 真实时间**播放：碰后只节选 1.5 s，两球不会撞到轨道端。',
    '球半径 r = (0.18 + 0.16·∛m) m 随质量增大；e 越小球缘描边越粗（PhET 的“弹性层”约定）。',
  ],
  [
    '**只改 e，其他量不变**（控制变量）：m₁、m₂、v₁、v₂ 都保持 1 kg、1 kg、+2、−1 m/s。',
    'e = 0.5 时动能损失 **67.5%**，不是 50%：系统质心动能不变，损失的是相对运动动能。',
    'e = 0 时两球**同速**前进：v′ = p前/(m₁ + m₂) = 1.00/2 = **+0.50 m/s**，不是停下。',
  ],
  [
    '三种情况 e 都是 **100%**（弹性）：**动能也守恒**；速度反向时一定要带负号。',
    '轻撞重时 A **反弹**向左（v₁′ = −1.00 m/s），动量 p₁′ = −1.00 kg·m/s 取负。',
    '重撞轻时 A 不会反弹（v₁′ = +1.00 m/s），仍沿原方向前进——结果由质量比决定。',
  ],
  [
    '恢复系数 e = 分离速度 / 接近速度，范围 **0 ≤ e ≤ 1**；e > 1 或 e < 0 都不符合实际。',
    '碰撞时内力远大于外力（系统合外力为零）动量守恒；本模型是光滑水平面、无摩擦、无转动。',
    '结论表述：**任何碰撞动量都守恒**；弹性碰撞动能守恒，非弹性碰撞动能减少。',
  ],
]

const CONCLUSION = [
  '等质量弹性正碰（e = 1）：**速度互换**（v₁′ = −1.00、v₂′ = +2.00 m/s）；p前 = p后 = **1.00 kg·m/s**，Ek前 = Ek后 = **2.5 J** → 动量和动能都守恒。',
  '只改恢复系数 e：100% / 50% / 0% → 动能损失 **0% / 67.5% / 90.0%**，但三种情况 p前 = p后 = **1.00 kg·m/s** → 动量守恒与 e 无关，动能随 e 减小而减少；e = 0 时粘合同速 **+0.50 m/s**。',
  'e = 1、v₂ = 0 的三组：重撞轻（+1.00 / +3.00）、等质量（0 / +2.00）、轻撞重（−1.00 / +1.00 m/s）；三组 p前 = p后，动能也守恒 → 等质量传速度、重撞轻同向、轻撞重反弹。',
  '**任何一维碰撞（0 ≤ e ≤ 1）动量都守恒**：m₁v₁ + m₂v₂ = m₁v₁′ + m₂v₂′；**恢复系数 e = (v₂′ − v₁′)/(v₁ − v₂)**：e = 1 弹性（动能守恒）、0 < e < 1 非弹性（动能减少）、e = 0 完全非弹性（粘合同速，动能损失最大）。',
]

const HANDS_ON = {
  goal: `自己动手：按顺序装配 4 件（光滑水平轨道 → 球 A → 球 B → 质心标记）→ 调质量 m₁、m₂（0.5–5.0 kg）、初速度 v₁、v₂（−4.0～+4.0 m/s）与弹性系数 e（0–100%）或点预设 → 「▶ 播放」看两球碰撞（1× 真实时间）→ 读 p前 / p后、e 实测、动能损失与碰前碰后条形图 → 「📌 记录结果」→ 弹性（e = 100%）、部分弹性（0 < e < 100%）、完全非弹性（e = 0%）三类各至少 1 组后「✓ 得出结论」。`,
  apparatus: ['光滑水平轨道（0–10 m，带刻度尺）', '球 A（红，默认 1.0 kg）、球 B（蓝，默认 1.0 kg）', '质心标记 ×', '速度矢量 / 动量箭头（可开关）', '参数控制：m₁、m₂、v₁、v₂、e（PhET 同款）'],
  steps: [
    '按 ①光滑水平轨道 → ②球 A → ③球 B → ④质心标记 的顺序装配 4 件器材（乱序点错会提示）。',
    '调参数：拖滑块改 m₁、m₂、v₁、v₂、e，或点预设（等质量弹性 / 重撞轻 / 轻撞重 / 完全非弹性）与 e 快捷挡（100% / 50% / 0%）。',
    '点「▶ 播放」（可 ⏸ 暂停 / ↺ 回起点）：两球匀速靠近 → 碰撞 → 碰后分开或粘合（e 越小球缘描边越粗）。',
    '看读数与条形图：p前 = p后？e 实测 = (v₂′ − v₁′)/(v₁ − v₂)？动能损失多少？e = 0 时两球同速前进。',
    '碰好后点「📌 记录结果」（同参数去重）→ 三类碰撞各测 1 组 → 点「✓ 得出结论」。',
  ],
  note: `口径：光滑水平轨道 0–10 m，x₁ = 2.5 m、x₂ = 6.5 m，向右为正；球半径 r = 0.18 + 0.16·∛m（m）；两球 v₁ > v₂ 才会相遇，否则提示「没有相遇」；碰后演示到球碰轨道端或最多 ${POST_MAX} s（1× 真实时间）；e = 0 粘合同速（Stick）；e 实测 = (v₂′ − v₁′)/(v₁ − v₂)；同一组参数不重复记录。`,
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
  if (cx + 16 + tw2 <= L.right - 14 && cx + 10 < cGeom(L).panelX) {
    txt(ctx, tip, L.right - 14, L.top + 22, { color: '#B0BEC5', fs: 9.4, weight: 700, align: 'right' })
  }
}

function wrap(ctx, text, maxW, fs, weight = 700) {
  // 按“词”切行：数字 / 公式（1.00、kg·m/s、e = 0.5 等）保持完整，不被拆到两行；中文逐字可断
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

/** 步骤清单卡（浅黄底），返回高度 */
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

/** 占位卡（与真实卡同高，避免布局跳动） */
function drawPlaceholder(ctx, x, y, w, h, title, hint) {
  rr(ctx, x, y, w, h, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1; ctx.stroke()
  txt(ctx, title, x + 11, y + 14, { color: '#90A4AE', fs: 9.8, weight: 900 })
  txt(ctx, hint, x + w / 2, y + h / 2 + 8, { color: '#B0BEC5', fs: 9, weight: 700, align: 'center' })
}

/** 计算过程卡（碰后揭晓），固定行高 */
function drawFormulaCard(ctx, x, y, w, { title, lines, on, hint }) {
  const lh = 13
  const h = 20 + lines.length * lh + 8
  rr(ctx, x, y, w, h, 11)
  ctx.fillStyle = on ? 'rgba(232,245,233,0.97)' : 'rgba(255,255,255,0.55)'; ctx.fill()
  ctx.strokeStyle = on ? '#66BB6A' : '#DDE5ED'; ctx.lineWidth = on ? 1.5 : 1; ctx.stroke()
  txt(ctx, title, x + 11, y + 14, { color: on ? '#1B5E20' : '#90A4AE', fs: 10, weight: 900 })
  if (!on) {
    txt(ctx, hint || '碰后揭晓…', x + w / 2, y + h / 2 + 9, { color: '#B0BEC5', fs: 9, weight: 700, align: 'center' })
    return h
  }
  lines.forEach((ln, i) => {
    txt(ctx, ln, x + 11, y + 26 + i * lh, { color: i === lines.length - 1 ? '#1B5E20' : '#2E7D32', fs: 9.2, weight: 800, font: MONO })
  })
  return h
}

/** 三行对照卡（每行：标题 + 右值 + 第 2 行算式），rows 由调用方准备 */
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
/* 第 ① 步：等质量弹性对撞                                                */
/* ================================================================== */
function drawStep0(ctx, L, t) {
  const G = cGeom(L)
  const P = { x: G.panelX, w: G.panelW }
  const started = t >= T0.GO
  const tSim = started ? Math.min(t - T0.GO, RUN0.tCol + T0.POST) : 0
  const st = stateAt(RUN0, tSim)
  const flash = started && Math.abs(tSim - RUN0.tCol) < 0.07 ? 1 - Math.abs(tSim - RUN0.tCol) / 0.07 : 0
  drawCollisionStage(ctx, L, G, {
    theme: 'dark', m1: 1, m2: 1, e: 1, x1: st.x1, x2: st.x2, v1: st.v1, v2: st.v2,
    showVec: true, showMom: false, showCom: false, flash,
  })
  let tag = '规定向右为正：A +2.0 m/s → ｜ B −1.0 m/s ←'
  if (t >= T0.COL + 0.25) tag = '✓ 碰后：A −1.00 ← ｜ B +2.00 m/s →（速度互换）'
  drawETag(ctx, G.x0 + 6, L.top + 62, tag, { bg: 'rgba(255,248,231,0.95)', fs: 8.8 })

  let y = L.top + 62
  const act = t < T0.GO ? 0 : t < T0.COL ? 1 : t < T0.COL + 0.45 ? 2 : 3
  y += drawStepsCard(ctx, P.x, y, P.w, '🎬 演示步骤', [
    '① 开局：A 在 2.5 m（+2 m/s），B 在 6.5 m（−1 m/s）',
    '② 光滑轨道：两球匀速靠近，接近速度 3.0 m/s',
    '③ 碰撞（等质量、e = 100%）：观察碰后两球的速度',
    '④ 算一算：比较碰前、碰后的总动量与总动能',
  ], act) + 8

  // 计算过程卡（碰后揭晓）
  const fLines = [
    'v₁：+2.00 → −1.00 m/s',
    'v₂：−1.00 → +2.00 m/s',
    'p前 = 1×2 + 1×(−1) = 1.00',
    'p后 = 1×(−1) + 1×2 = 1.00 kg·m/s',
    'Ek前 = 2.5 J → Ek后 = 2.5 J',
  ]
  y += drawFormulaCard(ctx, P.x, y, P.w, { title: '🧮 速度 → 动量 → 动能', lines: fLines, on: t >= T0.FORM, hint: '碰后揭晓速度与动量…' }) + 8

  // 对比条卡
  if (t >= T0.CMP) {
    drawCChart(ctx, P.x, y, P.w, {
      title: '📊 碰前 vs 碰后', legend: ['碰前', '碰后'], cA: '#1E88E5', cB: '#FB8C00',
      rows: [
        { label: '动量 p', a: RUN0.pBefore, b: RUN0.pAfter, note: `Δ ${RUN0.pErrPct < 0.005 ? '0.00' : sgn(RUN0.pErrPct)}%`, ok: true },
        { label: '动能 Ek', a: RUN0.ekBefore, b: RUN0.ekAfter, note: `损失 ${RUN0.ekLossPct.toFixed(1)}%`, ok: true },
      ],
    })
  } else {
    drawPlaceholder(ctx, P.x, y, P.w, 78, '📊 碰前 vs 碰后', '碰后揭晓对比条…')
  }

  // 状态条
  let msg; let tone = 'info'
  if (t < T0.GO) { msg = '两颗质量相同的球迎面对撞：A 在左 +2.0 m/s，B 在右 −1.0 m/s（规定向右为正）'; tone = 'info' }
  else if (t < T0.COL) { msg = '碰前：光滑轨道无摩擦，两球匀速靠近（A +2.00 m/s、B −1.00 m/s），接近速度 3.0 m/s'; tone = 'info' }
  else if (t < T0.COL + 0.45) { msg = '碰撞！等质量 + 弹性（e = 100%，缓冲弹簧片）→ 速度互换：A 变 −1.00 m/s、B 变 +2.00 m/s'; tone = 'warn' }
  else if (t < T0.FORM) { msg = '碰后：A 向左 −1.00 m/s，B 向右 +2.00 m/s —— 等质量弹性正碰，两球交换速度'; tone = 'info' }
  else if (t < T0.CMP) { msg = '算一算：p前 = 1×2 + 1×(−1) = 1.00；p后 = 1×(−1) + 1×2 = 1.00 kg·m/s；Ek前 = Ek后 = 2.5 J ✓'; tone = 'ok' }
  else if (t < T0.CONC) { msg = '看对比条：动量条一样长、动能条也一样长 → 弹性碰撞动量和动能都守恒'; tone = 'ok' }
  else { msg = '结论：等质量弹性正碰 → 速度互换；p前 = p后 = 1.00 kg·m/s，Ek前 = Ek后 = 2.5 J ✓'; tone = 'ok' }
  drawEStatus(ctx, L, msg, tone)
}

/* ================================================================== */
/* 第 ② 步：只改恢复系数 e（100% → 50% → 0%）                            */
/* ================================================================== */
function drawStep1(ctx, L, t) {
  const G = cGeom(L)
  const P = { x: G.panelX, w: G.panelW }
  let idx = 0
  for (let i = 0; i < C1.length; i += 1) if (t >= C1[i].t0) idx = i
  const c = C1[idx]
  const tSim = Math.max(0, Math.min(t - c.t0, c.run.tCol + C1_POST))
  const st = stateAt(c.run, tSim)
  const flash = Math.abs(tSim - c.run.tCol) < 0.07 ? 1 - Math.abs(tSim - c.run.tCol) / 0.07 : 0
  drawCollisionStage(ctx, L, G, {
    theme: 'dark', m1: 1, m2: 1, e: c.e, x1: st.x1, x2: st.x2, v1: st.v1, v2: st.v2,
    showVec: true, showMom: false, showCom: false, flash,
  })
  const pct = pctTxt(c.e)
  const colDone = tSim >= c.run.tCol
  let tag = `e = ${pct}（${typeOfE(c.e).name}）：两球靠近中…`
  if (colDone) {
    tag = c.run.stuck
      ? `e = 0%：粘合同速 v′ = ${sgn(c.run.vCommon)} m/s ｜ 损失 ${c.run.ekLossPct.toFixed(1)}%`
      : `e = ${pct}：v₁′ ${sgn(c.run.v1p)} ｜ v₂′ ${sgn(c.run.v2p)} m/s ｜ 损失 ${c.run.ekLossPct.toFixed(1)}%`
  }
  drawETag(ctx, G.x0 + 6, L.top + 62, tag, { bg: 'rgba(255,248,231,0.95)', fs: 8.8 })

  const reveals = C1.map((x) => t >= x.colT + 0.2)
  let y = L.top + 62
  const rows = E_RUNS.map((run, i) => {
    const ty = typeOfE(run.e)
    const col = ty.id === 'elastic' ? '#2E7D32' : ty.id === 'partial' ? '#FB8C00' : '#C62828'
    return {
      col, done: reveals[i],
      title: `e = ${pctTxt(run.e)} ｜ ${ty.name}`,
      line: run.stuck ? `共同速度 v′ ${sgn(run.vCommon)} m/s（粘合）` : `v₁′ ${sgn(run.v1p)} ｜ v₂′ ${sgn(run.v2p)} m/s`,
      right: `Ek 损失 ${run.ekLossPct.toFixed(1)}%`,
      rcol: i === 0 ? '#1B5E20' : '#B71C1C',
      hint: 'v₁′ = ?　v₂′ = ?　Ek 损失 = ?',
    }
  })
  y += drawClipRows(ctx, P.x, y, P.w, {
    title: '🎚 只改恢复系数 e（三连发）',
    sub: 'm₁ = m₂ = 1 kg · v₁ = +2 · v₂ = −1 m/s（控制变量）',
    rows,
  }) + 8

  // 动能对比条
  const chartRows = E_RUNS.map((run, i) => {
    const ok = reveals[i]
    return {
      label: `e=${pctTxt(run.e)}`,
      a: ok ? run.ekAfter : 0, b: ok ? run.ekBefore : 0, max: run.ekBefore,
      note: ok ? `损失 ${run.ekLossPct.toFixed(1)}%` : '待演示',
      ok: ok ? (i === 0) : null,
      cA: ok ? '#2E7D32' : '#CFD8DC', cB: ok ? '#9E9E9E' : '#CFD8DC',
    }
  })
  drawCChart(ctx, P.x, y, P.w, {
    title: '📊 动能 Ek：碰后 vs 碰前（J）', legend: ['碰后 Ek', '碰前 Ek'], cA: '#2E7D32', cB: '#9E9E9E', rows: chartRows,
  })

  // 状态条
  let msg; let tone = 'info'
  const cur = c
  const curPct = pct
  if (t >= T1.CONC) {
    msg = '结论：p前 = p后 恒为 1.00 kg·m/s（与 e 无关）；动能损失 0% → 67.5% → 90.0%，e 越小损失越大，e = 0 时两球同速粘合 ✓'
    tone = 'ok'
  } else if (t >= T1.CHART) {
    msg = '看动能条：e = 100% 碰后与碰前一样长（守恒）；e = 50% 只剩 32.5%；e = 0 只剩 10% —— 但三组 p前 = p后 都是 1.00'
    tone = 'ok'
  } else if (tSim >= cur.run.tCol + 0.35) {
    msg = cur.run.stuck
      ? `e = 0%（完全非弹性）：两球粘合同速 v′ = ${sgn(cur.run.vCommon)} m/s 前进，动能损失 ${cur.run.ekLossPct.toFixed(1)}%；p前 = p后 = ${cur.run.pBefore.toFixed(3)} ✓`
      : `e = ${curPct}%：碰后 v₁′ = ${sgn(cur.run.v1p)}、v₂′ = ${sgn(cur.run.v2p)} m/s，动能损失 ${cur.run.ekLossPct.toFixed(1)}%；p前 = p后 = ${cur.run.pAfter.toFixed(3)} ✓`
    tone = idx === 0 ? 'ok' : 'warn'
  } else if (tSim >= cur.run.tCol) {
    msg = cur.run.stuck
      ? '碰撞！e = 0%：完全非弹性 → 两球粘在一起同速前进（不是停住）'
      : `碰撞！e = ${curPct}%：碰后分离速度 = ${sgn(cur.run.eCheck)} × 接近速度 3.00 m/s = ${Math.abs(cur.run.v2p - cur.run.v1p).toFixed(2)} m/s`
    tone = 'warn'
  } else if (t >= C1[0].t0) {
    msg = `e = ${curPct}%（${typeOfE(cur.e).name}）：两球匀速靠近，接近速度 v₁ − v₂ = 3.00 m/s（m、v 都不变，只改 e）`
    tone = 'info'
  } else {
    msg = '只改一个量：恢复系数 e（100% → 50% → 0%），其他不变：m₁ = m₂ = 1 kg、v₁ = +2 m/s、v₂ = −1 m/s'
    tone = 'info'
  }
  drawEStatus(ctx, L, msg, tone)
}

/* ================================================================== */
/* 第 ③ 步：只改质量（重撞轻 3→1 / 等质量 1→1 / 轻撞重 1→3）              */
/* ================================================================== */
function drawStep2(ctx, L, t) {
  const G = cGeom(L)
  const P = { x: G.panelX, w: G.panelW }
  let idx = 0
  for (let i = 0; i < C2.length; i += 1) if (t >= C2[i].t0) idx = i
  const c = C2[idx]
  const tSim = Math.max(0, Math.min(t - c.t0, c.run.tCol + C2_POST))
  const st = stateAt(c.run, tSim)
  const flash = Math.abs(tSim - c.run.tCol) < 0.07 ? 1 - Math.abs(tSim - c.run.tCol) / 0.07 : 0
  drawCollisionStage(ctx, L, G, {
    theme: 'dark', m1: c.m1, m2: c.m2, e: 1, x1: st.x1, x2: st.x2, v1: st.v1, v2: st.v2,
    showVec: true, showMom: false, showCom: false, flash,
  })
  const colDone = tSim >= c.run.tCol
  let tag = `当前：${c.tag} ${c.name} — ${c.m1} kg 撞 ${c.m2} kg（e = 100%）`
  if (colDone) tag = `${c.tag} ${c.name} 碰后：v₁′ ${sgn(c.run.v1p)} ｜ v₂′ ${sgn(c.run.v2p)} m/s`
  drawETag(ctx, G.x0 + 6, L.top + 62, tag, { bg: 'rgba(255,248,231,0.95)', fs: 8.8 })

  const reveals = C2.map((x) => t >= x.colT + 0.2)
  let y = L.top + 62
  const rows = C2.map((m, i) => ({
    col: m.col, done: reveals[i],
    title: `${m.tag} ${m.name} ${m.m1} kg → ${m.m2} kg`,
    line: `v₁′ ${sgn(m.run.v1p)} ｜ v₂′ ${sgn(m.run.v2p)} m/s`,
    right: `p前 = p后 ${m.run.pAfter.toFixed(2)} ✓`,
    hint: 'v₁′ = ?　v₂′ = ?',
  }))
  y += drawClipRows(ctx, P.x, y, P.w, {
    title: '🎯 三组弹性碰撞（v₁ = +2 m/s，v₂ = 0）',
    rows,
  }) + 8

  const barRows = C2.map((m, i) => {
    const ok = reveals[i]
    return {
      label: `${m.m1}→${m.m2}`,
      a: ok ? m.run.pBefore : 0, b: ok ? m.run.pAfter : 0,
      note: ok ? `Δ ${m.run.pErrPct < 0.005 ? '0.00' : sgn(m.run.pErrPct)}%` : '待演示',
      ok: ok ? true : null,
      cA: ok ? '#1E88E5' : '#CFD8DC', cB: ok ? '#FB8C00' : '#CFD8DC',
    }
  })
  drawCChart(ctx, P.x, y, P.w, {
    title: '📊 总动量 p：碰前 vs 碰后', legend: ['碰前', '碰后'], cA: '#1E88E5', cB: '#FB8C00', rows: barRows,
  })

  let msg; let tone = 'info'
  const CUR_MSG = {
    0: '重撞轻 3→1：A 继续以 +1.00 m/s 前进，B 以 +3.00 m/s 冲出；p前 = p后 = 6.00 kg·m/s、Ek 都是 6.00 J ✓',
    1: '等质量 1→1：A 停住（v₁′ = 0），B 以 +2.00 m/s 前进 —— 速度传递；p前 = p后 = 2.00 kg·m/s、Ek 都是 2.00 J ✓',
    2: '轻撞重 1→3：A 反弹向左（v₁′ = −1.00 m/s，取负），B 以 +1.00 m/s 前进；p后 = −1.00 + 3.00 = 2.00 kg·m/s ✓',
  }
  if (t >= T2.CONC) {
    msg = '结论：等质量 → 交换速度；重撞轻 → 都向前；轻撞重 → A 反弹。三组 p前 = p后、Ek前 = Ek后（e = 1）✓'
    tone = 'ok'
  } else if (t >= T2.BARS) {
    msg = '看动量条：三组碰前碰后都等长（p 守恒）；e = 100% 弹性碰撞，动能也都守恒（Ek 条同样等长）'
    tone = 'ok'
  } else if (tSim >= c.run.tCol + 0.35) {
    msg = CUR_MSG[idx]
    tone = 'ok'
  } else if (tSim >= c.run.tCol) {
    msg = `碰撞！${c.name}：${c.m1} kg 撞 ${c.m2} kg，e = 100% → 观察两球碰后速度方向`
    tone = 'warn'
  } else if (t >= C2[0].t0) {
    msg = `弹性碰撞（e = 100%）：${c.tag} ${c.name} —— ${c.m1} kg 撞 ${c.m2} kg，v₁ = +2、v₂ = 0（B 静止）`
    tone = 'info'
  } else {
    msg = '三组弹性碰撞，只改质量：重撞轻 3→1、等质量 1→1、轻撞重 1→3（e = 100%，v₁ = +2 m/s，v₂ = 0）'
    tone = 'info'
  }
  drawEStatus(ctx, L, msg, tone)
}

/* ================================================================== */
/* 第 ④ 步：易错辨析 + 结论                                              */
/* ================================================================== */
const ERRS = [
  {
    title: '✗ 易错① 恢复系数 e 算错',
    bad: '把 e 当成「碰后速度 ÷ 碰前速度」，或忘了它是分离速度 / 接近速度',
    good: 'e = (v₂′ − v₁′)/(v₁ − v₂)：例 (1.25 − (−0.25))/(2 − (−1)) = 1.5/3 = 0.50 ✓',
  },
  {
    title: '✗ 易错② e = 0 就当「两球都停下」',
    bad: '完全非弹性不是停下：两球粘在一起，以共同速度前进',
    good: '等质量一静一动：v′ = p前/(m₁ + m₂) = 2/2 = +1.00 m/s，动能损失 50%',
  },
  {
    title: '✗ 易错③ 动量守恒 = 动能守恒',
    bad: '任何碰撞动量都守恒；动能只在 e = 1 时守恒',
    good: 'e = 0.5 损失 67.5%、e = 0 损失 90.0%，但 p前 = p后 = 1.00 kg·m/s ✓',
  },
]

function drawStep3(ctx, L, t) {
  const G = cGeom(L)
  const P = { x: G.panelX, w: G.panelW }
  const started = t >= T4.GO
  const tSim = started ? Math.min(t - T4.GO, RUN3.tCol + T4.POST) : 0
  const st = stateAt(RUN3, tSim)
  const flash = started && Math.abs(tSim - RUN3.tCol) < 0.07 ? 1 - Math.abs(tSim - RUN3.tCol) / 0.07 : 0
  drawCollisionStage(ctx, L, G, {
    theme: 'dark', m1: 1, m2: 1, e: 0, x1: st.x1, x2: st.x2, v1: st.v1, v2: st.v2,
    showVec: true, showMom: false, showCom: false, flash,
  })
  let tag = 'e = 0：1 kg（+2 m/s）撞静止 1 kg —— 碰后会怎样？'
  if (tSim >= RUN3.tCol) tag = '✓ 粘合后同速 +1.00 m/s 前进（不是停下！）'
  drawETag(ctx, G.x0 + 6, L.top + 62, tag, { bg: 'rgba(255,248,231,0.95)', fs: 8.8 })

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
    txt(ctx, '✓ 结论：动量总是守恒，动能看 e', P.x + P.w / 2, y + 17, { color: '#1B5E20', fs: 10.6, weight: 900, align: 'center' })
    txt(ctx, 'e = 1 弹性 ｜ 0 < e < 1 非弹性 ｜ e = 0 完全非弹性', P.x + P.w / 2, y + 33, { color: '#2E7D32', fs: 9.0, weight: 700, align: 'center' })
  } else {
    txt(ctx, `易错辨析 ${T4_ERR.filter((x) => t >= x).length}/3 …`, P.x + P.w / 2, y + 23, { color: '#90A4AE', fs: 9.6, weight: 800, align: 'center' })
  }

  const nErr = T4_ERR.filter((x) => t >= x).length
  let msg; let tone = 'warn'
  if (nErr === 0) { msg = '快问快答：下面三个说法错在哪里？（先看动画：e = 0，等质量一静一动）'; tone = 'info' }
  else if (nErr === 1) { msg = '易错①：恢复系数 e = (v₂′ − v₁′)/(v₁ − v₂) = 分离速度 / 接近速度，不是「碰后速度 ÷ 碰前速度」'; tone = 'warn' }
  else if (nErr === 2) { msg = '易错②：e = 0 不是停下！两球粘合同速前进：v′ = p前/(m₁ + m₂) = 2/2 = +1.00 m/s（动能损失 50%）'; tone = 'warn' }
  else if (!onC) { msg = '易错③：动量守恒 ≠ 动能守恒 —— e = 0.5 损失 67.5%、e = 0 损失 90.0%，但 p前 = p后 = 1.00 kg·m/s'; tone = 'warn' }
  else { msg = '结论：任何一维碰撞动量都守恒 m₁v₁ + m₂v₂ = m₁v₁′ + m₂v₂′；只有 e = 1 时动能守恒，e 越小损失越大 ✓'; tone = 'ok' }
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
export default function CollisionLabScene() {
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
        const L = collisionLayout(w, h)
        const sc = L.k * dpr
        ctx.save()
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        ctx.setTransform(sc, 0, 0, sc, canvas.width / 2, canvas.height / 2)
        try {
          drawScene(ctx, L, s.step, s.t)
        } catch (err) {
          // 首屏出错时把原因画出来，避免静默停帧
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
    '▶ 演示：等质量弹性对撞 → 碰后速度互换 → 比较 p 与 Ek',
    '▶ 演示：只改恢复系数 e（100% → 50% → 0%）→ 动能丢了多少',
    '▶ 演示：只改质量（3→1 / 1→1 / 1→3，弹性）→ 碰后速度',
    '▶ 演示：三个易错说法逐条辨析 → 结论：动量总是守恒',
  ]
  const PRIMARY_RUN = [
    '正在演示：两球靠近 → 碰撞 → 速度互换 → 算 p、Ek…',
    '正在演示：e = 100% → 50% → 0% 三连发（1× 真实时间）…',
    '正在演示：重撞轻 → 等质量 → 轻撞重（1× 真实时间）…',
    '正在演示：e = 0 粘合动画 + 易错 ①→②→③ 逐条揭晓…',
  ]
  const primaryLabel = !s.run ? PRIMARY_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]

  // 侧栏 live 卡（3 项）
  let liveItems
  if (step === 0) {
    const pushed = t >= T0.GO
    liveItems = [
      ['状态', !pushed ? '待播放' : t < T0.COL ? '两球靠近中…' : '已碰撞 ✓', t >= T0.COL ? C.orange : C.gray],
      ['碰后速度', t >= T0.COL + 0.25 ? 'v₁′ −1.00 ｜ v₂′ +2.00 m/s' : '—', t >= T0.COL + 0.25 ? C.blue : C.gray],
      ['动量 / 动能', t >= T0.CMP ? 'p前 = p后 ｜ Ek 不变 ✓' : t >= T0.FORM ? 'p前 = p后 = 1.00' : '—', t >= T0.CMP ? C.green : C.gray],
    ]
  } else if (step === 1) {
    const rev = C1.filter((x) => t >= x.colT + 0.2).length
    const cur = E_RUNS[Math.max(0, Math.min(rev, 3) - 1)]
    liveItems = [
      ['已演示 e', rev > 0 ? `已揭晓 ${rev} / 3（${[0, 1, 2].slice(0, rev).map((i) => pctTxt(E_RUNS[i].e)).join(' / ')}）` : '准备中…', rev >= 3 ? C.green : C.orange],
      ['当前碰后速度', rev > 0 ? (cur.stuck ? `v′ = ${sgn(cur.vCommon)} m/s（同速）` : `v₁′ ${sgn(cur.v1p)} ｜ v₂′ ${sgn(cur.v2p)} m/s`) : '—', rev > 0 ? C.blue : C.gray],
      ['动能损失', rev > 0 ? E_RUNS.slice(0, rev).map((r) => `${r.ekLossPct.toFixed(1)}%`).join(' / ') : '—', rev > 0 ? C.purple : C.gray],
    ]
  } else if (step === 2) {
    const rev = C2.filter((x) => t >= x.colT + 0.2).length
    const curM = C2[Math.max(0, Math.min(rev, 2) - 1)]
    liveItems = [
      ['已演示组数', `${rev} / 3 组`, rev >= 3 ? C.green : C.blue],
      ['当前组合', t < C2[0].t0 ? '准备中…' : t < T2.BARS ? `${curM.tag} ${curM.name} ${curM.m1}→${curM.m2} kg` : '三组测完', t < T2.BARS ? C.orange : C.green],
      ['碰后速度', rev > 0 ? `v₁′ ${sgn(curM.run.v1p)} ｜ v₂′ ${sgn(curM.run.v2p)} m/s` : '—', rev > 0 ? C.blue : C.gray],
    ]
  } else {
    const nErr = T4_ERR.filter((x) => t >= x).length
    liveItems = [
      ['易错① 恢复系数', nErr >= 1 ? 'e = 分离/接近速度' : '待揭晓', nErr >= 1 ? C.red : C.gray],
      ['易错② e = 0', nErr >= 2 ? '粘合同速，不是停下' : '待揭晓', nErr >= 2 ? C.red : C.gray],
      ['易错③ 动量≠动能', nErr >= 3 ? '仅 e = 1 时 Ek 守恒' : '待揭晓', nErr >= 3 ? C.red : C.gray],
    ]
  }

  const footNote = compact
    ? '口径：光滑轨道 10 m；v₁ > v₂ 才相遇；e = 分离/接近速度；1× 真实时间；三类碰撞各测 1 组'
    : `口径：光滑水平轨道 10 m（x₁ = 2.5 m、x₂ = 6.5 m，向右为正），无摩擦、无转动；球半径 r = 0.18 + 0.16·∛m（m）；一维碰撞 v₁′ = [(m₁ − e·m₂)v₁ + (1 + e)m₂v₂]/(m₁ + m₂)，v₂′ 互换 1↔2；e = (v₂′ − v₁′)/(v₁ − v₂)；ΔEk = ½·μ(1 − e²)(v₁ − v₂)²；e = 0 粘合同速；动画 1× 真实时间，碰后节选（t≤1.5 s）；三类碰撞（e = 1 / 0 < e < 1 / e = 0）各至少 1 组。`
  const title = '碰撞实验室'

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
        <NbCollisionLab key={labKey} />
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
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 15.5 } : null) }}>{compact ? '碰撞实验室' : '⚙️ 碰撞实验室'}</div>
                <div style={{ ...styles.panelSub, ...(compact ? { fontSize: 11 } : null) }}>{compact ? '一维碰撞 · 恢复系数 e · p 与 Ek' : '光滑水平轨道 · 两球一维碰撞 · 恢复系数 e 0–100% · 动量与动能对比'}</div>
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
/* 样式（v2.2：全幅场景画布 + 加宽侧栏，与 MomentumConservationScene 同一套） */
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