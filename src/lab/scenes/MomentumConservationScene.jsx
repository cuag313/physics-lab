/**
 * MomentumConservationScene.jsx — 探究动量守恒定律（力学第 20 项 · 高中力学 · 选择性必修一）
 *
 * Tab1「📊 实验演示」对标抖音同知识点实验视频（四步）：
 *   ① 认识器材 · 测速原理：气垫导轨 + 气源 + 两光电门 + 数字计时器；开气源托起滑块 → 轻推 A → 过门 1
 *      读 Δt₁ = 20.0 ms → v = d/Δt = 0.500 m/s（挡光片 d = 1.00 cm）。
 *   ② 一动碰一静（弹性 300 g ↔ 200 g）：A 过门 1（碰前），撞静止的 B，B 先过门 2（Δt₂ = 16.7 ms），
 *      A 慢慢跟过门 2（Δt₁′ = 109.4 ms）；p前 = 0.150，p后 = 0.147 kg·m/s，误差 −1.88% ✓。
 *   ③ 换类型 / 换质量三组验证：等质量弹性（A 停住、B 以原速前进）；300→200 非弹性粘合（一起过门 2，
 *      动能损失 40.9%）；200→300 弹性（A 反弹过门 1，速度取负）；三组 p前 ≈ p后。
 *   ④ 易错辨析：不开气源 / 反弹不带负号 / 把动量守恒当成动能守恒 → 结论 m₁v₁ + m₂v₂ = m₁v₁′ + m₂v₂′。
 * Tab2「🔧 自己动手」= NbMomentumLab（NB 同款暗场写实实验台，7 件错序装配 + 4 组质量 × 2 种碰撞类型）。
 * 物理口径全部来自 momentumModel.js；画法来自 momentumRig.js；右侧六栏用 RichText（**加粗** 只给条件/数值/易错词）。
 */
import React, { useRef, useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import SceneShell from '../ui/SceneShell'
import RichText from '../ui/RichText'
import NbMomentumLab from './NbMomentumLab'
import {
  TOL_PCT, MIN_TRIALS, FLAG_W, X1_START, X2_START,
  simulateRun, stateAt, pulsesUntil,
} from './momentumModel'
import {
  momentumLayout, mGeom,
  drawEnergyRoom, drawMomentumApparatus, drawMCompare, drawMFormulaCard, drawECards, drawEStatus, drawETag,
} from './momentumRig'
import { rr, txt, FONT, MONO } from './densityRig'

const C = {
  blue: '#1565C0', orange: '#E65100', green: '#2E7D32', purple: '#6A1B9A',
  red: '#C62828', teal: '#00897B', ink: '#263238', gray: '#78909C',
}
const sgn = (v, d = 2) => `${v >= 0 ? '+' : ''}${v.toFixed(d)}`
const fmtPct = (v) => `${v >= 0 ? '+' : ''}${v.toFixed(2)}%`

/* ---------------- 模型数据（模块级，rAF 内只读） ---------------- */
const RUN_A = simulateRun({ m1G: 300, m2G: 200, type: 'elastic' }) // ② 默认：一动碰一静（弹性）
const RUN_B = simulateRun({ m1G: 300, m2G: 300, type: 'elastic' }) // ③ 等质量弹性
const RUN_C = simulateRun({ m1G: 300, m2G: 200, type: 'inelastic' }) // ③ 非弹性粘合
const RUN_D = simulateRun({ m1G: 200, m2G: 300, type: 'elastic' }) // ③ 轻碰重（反弹）
const RUN_R = RUN_D // ④ 矢量性演示
const ALL_PARTS = { track: true, pump: true, glider1: true, glider2: true, gate1: true, gate2: true, timer: true }

const evGate = (run, phase, glider) => run.events.find((e) => e.kind === 'gate' && e.phase === phase && e.glider === glider)
const A_G1 = evGate(RUN_A, 'pre', 1)
const A_P2 = evGate(RUN_A, 'post', 2)
const A_P1 = evGate(RUN_A, 'post', 1)

/* ---------------- 步骤时长与时间线 ---------------- */
const T0 = { AIR: 2.2, PUSH: 3.4 }
const S1_PUSH = 0.5
const T1 = {
  col: S1_PUSH + A_COL_T(RUN_A),
  first: S1_PUSH + A_P2.t,
  second: S1_PUSH + A_P1.t,
  done: S1_PUSH + RUN_A.tEnd,
}
function A_COL_T(r) { return r.tCol }
T1.compare = T1.done + 1.0
T1.conc = T1.done + 2.3

const S2 = [
  { run: RUN_B, tag: '①', label: '等质量弹性 300↔300 g' },
  { run: RUN_C, tag: '②', label: '非弹性粘合 300→200 g' },
  { run: RUN_D, tag: '③', label: '轻碰重弹性 200→300 g' },
]
S2[0].t0 = 0.35
S2[1].t0 = S2[0].t0 + S2[0].run.tEnd + 0.3
S2[2].t0 = S2[1].t0 + S2[1].run.tEnd + 0.3
S2.forEach((sg) => { sg.t1 = sg.t0 + sg.run.tEnd })
const S2_END = S2[2].t1
const T2_BARS = S2_END + 0.5
const T2_EK = S2_END + 1.9

const S3_PUSH = 0.4
const T3_ERR = [0.4, 3.2, 6.0]
const T3_CONC = 8.2

const DUR = [
  Math.max(9.0, T0.PUSH + RUN_A.tEnd + 1.6),
  T1.conc + 1.3,
  T2_EK + 1.6,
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
  purpose: '探究两滑块碰撞前后，系统总动量是否守恒：**p前 = p后**。',
  principle: '气垫导轨调平并通气后，滑块近似**无摩擦**。两滑块碰撞时**内力远大于外力**，系统总动量守恒：\n**m₁v₁ + m₂v₂ = m₁v₁′ + m₂v₂′**\n一动碰一静（v₂ = 0）：**m₁v₁ = m₁v₁′ + m₂v₂′**。\n挡光片宽 d、过门时间 Δt：**v = d / Δt**。\n动量是**矢量**：先规定正方向（向右为正），反弹的速度取**负号**。',
  apparatus: '①**气垫导轨**（1.20 m，调平）\n②**气源**（先开气源再推滑块）\n③**滑块 A、B**（盛挡光片，d = 1.00 cm）\n④**光电门 2 只**（门 1 在 0.22 m、门 2 在 0.70 m）\n⑤**数字计时器**（读挡光时间 Δt，0.1 ms）',
}

const STEPS = [
  { short: '① 认识器材' },
  { short: '② 测碰前碰后' },
  { short: '③ 多组验证' },
  { short: '④ 易错结论' },
]
const TOP_TITLE = [
  '① 认识器材：没有速度计，气垫导轨上怎么测速度？',
  '② 一动碰一静：碰前、碰后的总动量相等吗？',
  '③ 换碰撞类型和质量：动量还守恒吗？',
  '④ 易错辨析：这三个坑，你踩过几个？',
]
const RIGHT_TIP = [
  '高二 · 选择性必修一 · 探究动量守恒定律',
  `一动碰一静 · 弹性 ${RUN_A.m1G} g ↔ ${RUN_A.m2G} g`,
  '4 组质量 × 2 种碰撞类型',
  `误差 ≤ ${TOL_PCT}% · 至少 ${MIN_TRIALS} 组合格`,
]
const CHIPS = [
  ['气垫导轨 1.20 m', '挡光片 d = 1.00 cm', 'v = d / Δt'],
  ['碰前：A 过门 1', '碰后：都过门 2', `p前 ${RUN_A.pBefore.toFixed(3)} → p后 ${RUN_A.pAfter.toFixed(3)}`],
  ['弹性 ↔ 非弹性', '等质量 ↔ 轻碰重', '动能可变 · 动量守恒'],
  ['① 先开气源', '② 反弹取负号', '③ 动量守恒 ≠ 动能守恒'],
]

const STEP_GUIDE = [
  [
    '装器材：**气垫导轨**放平，接好**气源**、两只**光电门**（0.22 m / 0.70 m）和**数字计时器**；两滑块顶部竖**挡光片**（d = 1.00 cm）。',
    '**先打开气源**：气孔喷气把滑块托起，滑块与导轨间形成气垫 → **近似无摩擦**。',
    '滑块 B **静止**在两门之间，轻推滑块 A：A 过**门 1** 时挡住光束，计时器记下 **Δt₁ = 20.0 ms**。',
    '速度不用速度计：**v = d / Δt** → v₁ = 0.0100 m ÷ 0.0200 s = **0.500 m/s**。',
  ],
  [
    'A 过门 1：Δt₁ = **20.0 ms** → v₁ = **0.500 m/s**，p前 = m₁v₁ = 0.300 × 0.500 = **0.150 kg·m/s**。',
    'A 撞静止的 B（弹性·缓冲弹簧片）：碰后 **B 先过门 2**，Δt₂ = **16.7 ms** → v₂′ = **0.599 m/s**。',
    'A **慢慢跟过门 2**：Δt₁′ = **109.4 ms** → v₁′ = **0.091 m/s**；两次挡光都记在门 2 上。',
    'p后 = m₁v₁′ + m₂v₂′ = 0.027 + 0.120 = **0.147 kg·m/s**，与 p前 相差 **−1.88%**（≤ 5% ✓）。',
  ],
  [
    '等质量弹性（300↔300 g）：**交换速度**——A 停住（v₁′ = 0），B 以 0.498 m/s 过门 2，误差 **−0.50%**。',
    '完全非弹性（300→200 g，尼龙搭扣粘合）：碰后**粘在一起**，整体过一次门 2，v′ = 0.298 m/s，误差 **−0.79%**。',
    '轻碰重弹性（200→300 g）：A **反弹**向左过门 1，v₁′ = **−0.092 m/s**（取负）；B 过门 2，v₂′ = 0.398 m/s，误差 **+1.07%**。',
    '三组 p前 ≈ p后；动能损失却大不同：**1.0% / 40.9% / 1.4%** → 动量守恒，动能不一定守恒。',
  ],
  [
    '易错①：**不开气源就推滑块**（或导轨没调平）→ 摩擦、重力沿轨分量不可忽略，p前 ≠ p后。',
    '易错②：动量是**矢量**！200 g 碰 300 g，A 反弹速度是 **−0.092 m/s**；若写成 +0.092，会错算成 0.120 kg·m/s。',
    '易错③：**动量守恒 ≠ 动能守恒**。粘合碰撞动能损失 40.9%，但 p前 ≈ p后（−0.79% ✓）。',
    '结论要带前提：**系统所受合外力为零（或内力远大于外力）**，碰撞前后总动量守恒。',
  ],
]

const STEP_NOTES = [
  [
    '⚠ **先开气源、再放滑块**；未通气时滑块压在导轨上，摩擦很大。',
    '挡光片宽度 d 是三只门读数共用的（本台 1.00 cm），**不需要测滑块宽度**。',
    '画面按 **1× 真实时间**播放（不慢放）。',
  ],
  [
    '碰后 B 先过门 2、A 后过门 2：门 2 会记下**两个**挡光时间，别把 109.4 ms 当成 B 的。',
    'A 碰后很慢（0.091 m/s），仍会爬过门 2；过门后由手轻挡停下，避免撞端反弹再挡光。',
    '误差来源：残余阻力（F = 0.0008 N）与 Δt 的 0.1 ms 取整，真值略小于 m₁v₁。',
  ],
  [
    '同一「质量组合 + 碰撞类型」只记一次；至少 **3 组不同组合** 合格才能下结论。',
    '完全非弹性碰撞只过一次门 2：碰后总质量是 **m₁ + m₂**，不是只有 m₂。',
    '反弹的速度与正方向相反，**必须取负号**代入总动量。',
  ],
  [
    '动量守恒的条件是**合外力为零**（碰撞时内力远大于外力可近似）；气垫导轨调平 + 开气源是尽量减小外力。',
    '弹性碰撞：动量守恒、动能也守恒（本台只剩 1.0% 阻力损失）；非弹性碰撞：动量守恒、动能减少。',
    '结论表述：在**误差允许范围内**，碰撞前后系统总动量相等：m₁v₁ + m₂v₂ = m₁v₁′ + m₂v₂′。',
  ],
]

const CONCLUSION = [
  `气垫导轨通气后滑块近似无摩擦；轻推 A 过门 1：Δt₁ = **20.0 ms**，v₁ = d/Δt₁ = **0.500 m/s**，碰前总动量 p前 = m₁v₁ = **0.150 kg·m/s**。`,
  `弹性 300 g 撞 200 g：p前 = **0.150**，p后 = 0.300×0.091 + 0.200×0.599 = **0.147 kg·m/s**，相差 **${fmtPct(RUN_A.errPct)}**（≤ ${TOL_PCT}% ✓）→ 误差允许范围内动量守恒，动能只损失 ${RUN_A.ekLossPct.toFixed(1)}%。`,
  `三组：等质量弹性 ${fmtPct(RUN_B.errPct)}、非弹性粘合 ${fmtPct(RUN_C.errPct)}、轻碰重反弹 ${fmtPct(RUN_D.errPct)}，全部合格；动能损失 1.0% / 40.9% / 1.4% → **动量守恒，动能不一定守恒**。`,
  `**系统合外力为零**（气垫导轨近似无摩擦）时，碰撞前后总动量不变：**m₁v₁ + m₂v₂ = m₁v₁′ + m₂v₂′**。动量是矢量（反弹取负）；弹性碰撞动能也守恒，非弹性碰撞动能减少而动量仍守恒。`,
]

const HANDS_ON = {
  goal: `自己动手：7 件器材错序装配 → 选碰撞类型（弹性 / 完全非弹性）与质量组合（300–100 / 300–200 / 300–300 / 200–300 g）→ 先「💨 打开气源」再「👆 轻推滑块 A」（未开气源会被拦错）→ 读计时器 Δt，按 v = d/Δt 算碰前、碰后速度 → 比较 p前 与 p后 并记录 → 至少 ${MIN_TRIALS} 组不同「质量组合 × 碰撞类型」的合格记录（|误差| ≤ ${TOL_PCT}%）后得出结论。`,
  apparatus: ['气垫导轨（1.20 m）', '气源（带导管）', '滑块 A、B（带挡光片 d = 1.00 cm）', '光电门 1、光电门 2', '数字计时器'],
  steps: [
    '按 ①气垫导轨 → ②气源 → ③滑块 A → ④滑块 B → ⑤光电门 1 → ⑥光电门 2 → ⑦数字计时器 的顺序装配 7 件器材（乱序点错会提示）。',
    '选碰撞类型（弹性·弹簧片 / 非弹性·粘合）与质量组合（A↔B）。',
    '点「💨 打开气源」把滑块托起 → 点「👆 轻推滑块 A」（没开气源就推会被拦错）。',
    '观察：A 过门 1 → 碰撞 → 碰后 B（和 A）过门 2；反弹则 A 向左过门 1（速度取负）；非弹性则粘合一起过门 2。',
    '点「📌 计算并记录」（同组合去重）→ 换组合测满 3 组合格 → 点「✓ 得出结论」。',
  ],
  note: `口径：气垫导轨已调平，残余阻力与挡光片空气阻力合并为每只滑块 F = 0.0008 N（方向与运动方向相反）；挡光片 d = 1.00 cm，Δt 按 0.1 ms 取整，v = d/Δt；轻推 A 过门 1 时 v₁ = 0.500 m/s（Δt₁ = 20.0 ms）；碰后 B 先过门 2，A 视质量关系反弹过门 1（取负）/ 停住 / 继续过门 2，完全非弹性两滑块粘合（总质量 m₁ + m₂）只过一次门 2；过门后由手轻挡减速停下（a = 0.70 m/s²）；|误差| = |p′ − p|/p ≤ 5% 合格，至少 3 组不同组合；同一「质量组合 + 碰撞类型」不重复计数；画面 1× 真实时间，不慢放。`,
}

/* ---------------- 画布辅助 ---------------- */
function fillBg(ctx, L) { ctx.fillStyle = '#2B3136'; ctx.fillRect(L.left, L.top, L.W, L.H) }

function tabPanel(L) {
  const G = mGeom(L)
  return { x: G.panelX, w: G.panelW }
}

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
  if (cx + 16 + tw2 <= L.right - 14 && cx + 10 < tabPanel(L).x) {
    txt(ctx, tip, L.right - 14, L.top + 22, { color: '#B0BEC5', fs: 9.4, weight: 700, align: 'right' })
  }
}

function wrap(ctx, text, maxW, fs, weight = 700) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${FONT}`
  const out = []
  let line = ''
  for (const ch of text) {
    if (ctx.measureText(line + ch).width > maxW && line) { out.push(line); line = ch } else line += ch
  }
  if (line) out.push(line)
  ctx.restore()
  return out
}

function activeGateAt(run, t) {
  if (!run) return 0
  for (let i = 0; i < run.events.length; i += 1) {
    const e = run.events[i]
    if (e.kind === 'gate' && Math.abs(t - e.t) <= 0.028) return e.gate
  }
  return 0
}

/** 碰撞闪光（碰撞瞬间 ±0.07 s） */
function drawFlash(ctx, L, run, t) {
  if (!run || Math.abs(t - run.tCol) >= 0.07) return
  const G = mGeom(L)
  const cx = G.px(0.40 + 0.06)
  const a = 1 - Math.abs(t - run.tCol) / 0.07
  const g = ctx.createRadialGradient(cx, 88, 1, cx, 88, 26)
  g.addColorStop(0, `rgba(255,241,118,${0.85 * a})`); g.addColorStop(1, 'rgba(255,241,118,0)')
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, 88, 26, 0, Math.PI * 2); ctx.fill()
  txt(ctx, '碰撞！', cx, 28, { color: '#FFE082', fs: 10.5, weight: 900, align: 'center' })
}

/** 操作顺序清单卡（画在右侧面板） */
function drawStepsCard(ctx, x, y, w, title, steps, t, tone = C.orange) {
  const h = 44 + steps.length * 19 + 8
  rr(ctx, x, y, w, h, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  ctx.fillStyle = tone; rr(ctx, x + 12, y + 13, 4, 16, 2); ctx.fill()
  txt(ctx, title, x + 22, y + 21.5, { color: tone, fs: 11.4, weight: 900 })
  steps.forEach((st, i) => {
    const on = t >= st.at
    const yy = y + 44 + i * 19 + 8
    ctx.beginPath(); ctx.arc(x + 22, yy, 6.5, 0, Math.PI * 2)
    ctx.fillStyle = on ? C.green : 'rgba(176,190,197,0.35)'; ctx.fill()
    txt(ctx, on ? '✓' : String(i + 1), x + 22, yy + 0.5, { color: on ? '#FFFFFF' : '#607D8B', fs: 7.8, weight: 900, align: 'center' })
    txt(ctx, st.txt, x + 34, yy + 0.5, { color: on ? '#263238' : '#90A4AE', fs: 9.4, weight: on ? 800 : 600 })
  })
  return h
}

function panelHeadCard(ctx, x, y, w, title, color) {
  rr(ctx, x, y, w, 42, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  ctx.fillStyle = color
  rr(ctx, x + 12, y + 13, 4, 16, 2); ctx.fill()
  txt(ctx, title, x + 22, y + 21.5, { color, fs: 11.4, weight: 900 })
  return 42
}

function conclCard(ctx, x, y, w, lines, h = 0) {
  const hh = h || (14 + lines.length * 14 + 8)
  rr(ctx, x, y, w, hh, 10)
  ctx.fillStyle = 'rgba(232,245,233,0.97)'; ctx.fill()
  ctx.strokeStyle = '#66BB6A'; ctx.lineWidth = 1.5; ctx.stroke()
  lines.forEach((ln, i) => {
    txt(ctx, ln, x + w / 2, y + 16 + i * 14.5, { color: i === 0 ? '#1B5E20' : '#2E7D32', fs: i === 0 ? 10.4 : 9.2, weight: i === 0 ? 900 : 700, align: 'center' })
  })
  return hh
}

/* ================================================================== */
/* 第①步：认识器材 · 测速原理                                          */
/* ================================================================== */
function drawStep0(ctx, L, t, clock) {
  const G = mGeom(L)
  const air = t >= T0.AIR
  const pushed = t >= T0.PUSH
  const tSim = pushed ? Math.min(t - T0.PUSH, RUN_A.tEnd) : 0
  const st = pushed ? stateAt(RUN_A, tSim) : { x1: X1_START, v1: 0, x2: X2_START, v2: 0 }
  const pulses = pushed ? pulsesUntil(RUN_A, tSim) : { g1: [], g2: [] }
  const ev0 = A_G1
  const gotDt = pushed && tSim >= ev0.t
  drawEnergyRoom(ctx, L)
  drawMomentumApparatus(ctx, L, {
    parts: ALL_PARTS, air, clock, x1m: st.x1, x2m: st.x2, m1G: 300, m2G: 200, type: 'elastic',
    pulses, activeGate: pushed && Math.abs(tSim - ev0.t) <= 0.028 ? 1 : 0, hintPush: air && !pushed,
  })
  drawETag(ctx, G.x0 + 176, 20, gotDt ? '挡光片挡光 → 计时器记 Δt₁ = 20.0 ms' : '气垫导轨 1.20 m · 气孔喷气把滑块托起', { bg: 'rgba(255,248,231,0.95)', fs: 8.8 })
  const P = tabPanel(L)
  let y = L.top + 62
  y += drawStepsCard(ctx, P.x, y, P.w, '🧭 操作顺序：先通气、再测速', [
    { at: -1, txt: '导轨调平，装气源、两光电门（0.22 / 0.70 m）和计时器' },
    { at: 0.4, txt: '两滑块装挡光片（d = 1.00 cm），B 静止在两门之间' },
    { at: T0.AIR, txt: '先打开气源：气垫把滑块托起，近似无摩擦' },
    { at: T0.PUSH, txt: '先不管 B：轻推 A，让它单独过光电门 1' },
    { at: T0.PUSH + ev0.t, txt: '读出 Δt₁ = 20.0 ms → v₁ = d/Δt₁ = 0.500 m/s' },
  ], t) + 8
  y += panelHeadCard(ctx, P.x, y, P.w, '🔎 本台口径（3 px/cm 写实）', C.blue) + 4
  const info = [
    '导轨长 120 cm，两光电门相距 48 cm（0.22 m / 0.70 m）',
    '挡光片 d = 1.00 cm；计时器读 Δt（0.1 ms），v = d / Δt',
    `轻推 A 过门 1：v₁ = ${RUN_A.v1Pre.toFixed(3)} m/s（Δt₁ = ${RUN_A.dt1Ms.toFixed(1)} ms）`,
    '画面按 1× 真实时间播放（不慢放）',
  ]
  rr(ctx, P.x, y, P.w, info.length * 15 + 14, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  info.forEach((ln, i) => txt(ctx, ln, P.x + 12, y + 15 + i * 15, { color: '#37474F', fs: 9.2, weight: 700 }))
  y += info.length * 15 + 14 + 8
  if (gotDt) {
    drawMFormulaCard(ctx, P.x, y, P.w, [
      `d = 1.00 cm = ${FLAG_W.toFixed(4)} m`,
      `Δt₁ = ${RUN_A.dt1Ms.toFixed(1)} ms = ${(RUN_A.dt1Ms / 1000).toFixed(4)} s`,
      `v₁ = d / Δt₁ = ${RUN_A.v1Pre.toFixed(3)} m/s`,
    ], { ok: true, title: '✓ 碰前速度：v = d / Δt' })
    y += 20 + 3 * 13 + 8 + 8
  }
  // 状态条
  let msg
  let tone = 'info'
  if (t < T0.AIR) { msg = '器材就位：气垫导轨已调平，滑块 A 在左、滑块 B 静止在两门之间。下一步：先打开气源'; tone = 'info' }
  else if (!pushed) { msg = '气源已打开：气孔喷气把滑块托起，滑块与导轨之间形成气垫 → 近似无摩擦。接下来轻推滑块 A'; tone = 'ok' }
  else if (!gotDt) { msg = '轻推滑块 A：A 向右运动，马上经过光电门 1…挡光片挡住光束就开始计时'; tone = 'warn' }
  else if (t < T0.PUSH + RUN_A.tEnd) { msg = '挡光片挡住红外光束 → 计时器记下 Δt₁ = 20.0 ms → v₁ = d/Δt₁ = 0.500 m/s'; tone = 'ok' }
  else { msg = '碰前速度测好了：v₁ = 0.500 m/s，p前 = m₁v₁ = 0.150 kg·m/s · 下一步：让它撞 B，测碰后的速度'; tone = 'ok' }
  drawEStatus(ctx, L, msg, tone)
}

/* ================================================================== */
/* 第②步：一动碰一静 · 测碰前碰后                                       */
/* ================================================================== */
function drawStep1(ctx, L, t, clock) {
  const G = mGeom(L)
  const pushed = t >= S1_PUSH
  const tSim = pushed ? Math.min(t - S1_PUSH, RUN_A.tEnd) : 0
  const st = pushed ? stateAt(RUN_A, tSim) : { x1: X1_START, v1: 0, x2: X2_START, v2: 0 }
  const pulses = pushed ? pulsesUntil(RUN_A, tSim) : { g1: [], g2: [] }
  const stuck = pushed && tSim >= RUN_A.tCol && RUN_A.stuck
  drawEnergyRoom(ctx, L)
  drawMomentumApparatus(ctx, L, {
    parts: ALL_PARTS, air: true, clock, x1m: st.x1, x2m: st.x2, m1G: RUN_A.m1G, m2G: RUN_A.m2G, type: RUN_A.type,
    stuck, pulses, activeGate: pushed ? activeGateAt(RUN_A, tSim) : 0, hintPush: !pushed,
  })
  if (pushed) drawFlash(ctx, L, RUN_A, tSim)
  let tagTxt = '一动碰一静：A 在左，B 静止在两门之间'
  if (t >= T1.done) tagTxt = '✓ v₁′ = 0.091、v₂′ = 0.599 m/s，都由 Δt 反算'
  else if (t >= T1.second) tagTxt = 'A 慢慢跟过门 2：Δt₁′ = 109.4 ms → v₁′ = 0.091 m/s'
  else if (t >= T1.first) tagTxt = 'B 先过门 2：Δt₂ = 16.7 ms → v₂′ = 0.599 m/s'
  else if (t >= T1.col) tagTxt = '碰撞：缓冲弹簧片相碰，动量在瞬间传递'
  else if (pushed) tagTxt = 'A 过门 1：Δt₁ = 20.0 ms → v₁ = 0.500 m/s'
  drawETag(ctx, G.x0 + 170, 20, tagTxt, { bg: 'rgba(255,248,231,0.95)', fs: 8.8 })

  // 左带：计算过程 + 对比条
  const lx = L.left + 14
  const lw = G.panelX - 12 - lx
  let ly = L.top + 62
  if (t >= T1.done) {
    drawMFormulaCard(ctx, lx, ly, lw, [
      `v₁ = d/Δt₁ = 0.0100 m ÷ 0.0200 s = ${RUN_A.v1Pre.toFixed(3)} m/s`,
      `v₂′ = d/Δt₂ = 0.0100 m ÷ ${(RUN_A.dtPost2Ms / 1000).toFixed(4)} s = ${RUN_A.v2Post.toFixed(3)} m/s`,
      `v₁′ = d/Δt₁′ = 0.0100 m ÷ ${(RUN_A.dtPost1Ms / 1000).toFixed(4)} s = ${RUN_A.v1Post.toFixed(3)} m/s`,
      `p前 = m₁v₁ = 0.300 × ${RUN_A.v1Pre.toFixed(3)} = ${RUN_A.pBefore.toFixed(3)} kg·m/s`,
      `p后 = m₁v₁′ + m₂v₂′ = ${RUN_A.p1After.toFixed(4)} + ${RUN_A.p2After.toFixed(4)} = ${RUN_A.pAfter.toFixed(4)}`,
    ], { ok: true, title: '📐 计算过程：三个挡光时间 → 三个速度 → p前、p后' })
    ly += 20 + 5 * 13 + 8 + 8
  }
  if (t >= T1.compare) drawMCompare(ctx, lx, ly, lw, { run: RUN_A, pass: RUN_A.pass })

  // 右侧面板
  const P = tabPanel(L)
  let y = L.top + 62
  y += drawStepsCard(ctx, P.x, y, P.w, '🧭 操作顺序：一动碰一静', [
    { at: -1, txt: 'A 在门 1 左侧，B 静止在两门之间（m₁ 300 g、m₂ 200 g）' },
    { at: S1_PUSH, txt: '轻推 A → 过门 1：Δt₁ = 20.0 ms → v₁ = 0.500 m/s' },
    { at: T1.col, txt: 'A 撞 B：缓冲弹簧片相碰，碰后两滑块分开' },
    { at: T1.first, txt: 'B 先过门 2：Δt₂ = 16.7 ms → v₂′ = 0.599 m/s' },
    { at: T1.second, txt: 'A 慢慢跟过门 2：Δt₁′ = 109.4 ms → v₁′ = 0.091 m/s' },
  ], t) + 8
  if (t >= T1.done) {
    y = drawECards(ctx, P.x, y, P.w, [
      { label: '碰前总动量 p前', value: `${RUN_A.pBefore.toFixed(3)} kg·m/s`, color: C.blue, sub: 'm₁v₁' },
      { label: '碰后总动量 p后', value: `${RUN_A.pAfter.toFixed(3)} kg·m/s`, color: C.orange, sub: 'm₁v₁′ + m₂v₂′' },
      { label: '相对误差', value: fmtPct(RUN_A.errPct), color: RUN_A.pass ? C.green : C.red, sub: `允许 ±${TOL_PCT}%` },
      { label: '动能损失', value: `${RUN_A.ekLossPct.toFixed(1)}%`, color: C.purple, sub: '弹性≈守恒' },
    ]) + 8
  }
  if (t >= T1.conc) {
    y += conclCard(ctx, P.x, y, P.w, [
      `✓ 结论：p前 = p后（误差 ${fmtPct(RUN_A.errPct)} ≤ ${TOL_PCT}%）`,
      `弹性碰撞：动量守恒，动能也只损失 ${RUN_A.ekLossPct.toFixed(1)}%`,
    ]) + 8
  }
  let msg
  let tone = 'info'
  if (!pushed) { msg = `A 已就位，B 静止：m₁ = ${RUN_A.m1G} g、m₂ = ${RUN_A.m2G} g，碰端装缓冲弹簧片（弹性）。轻推 A…`; tone = 'warn' }
  else if (t < T1.col) { msg = 'A 向右过门 1：计时器记下 Δt₁ = 20.0 ms → v₁ = 0.500 m/s，p前 = 0.150 kg·m/s'; tone = 'info' }
  else if (t < T1.first) { msg = 'A 撞上静止的 B！缓冲弹簧片压缩又弹开，两滑块分开，B 先冲出去过门 2…'; tone = 'warn' }
  else if (t < T1.second) { msg = 'B 先过门 2：Δt₂ = 16.7 ms → v₂′ = 0.599 m/s；A 变成 0.091 m/s，还在慢慢爬向门 2…'; tone = 'info' }
  else if (t < T1.done) { msg = 'A 也过门 2：Δt₁′ = 109.4 ms → v₁′ = 0.091 m/s（很慢！）门 2 这次记了两个 Δt'; tone = 'info' }
  else if (t < T1.compare) { msg = '三个挡光时间都读完了：v₁ = 0.500、v₁′ = 0.091、v₂′ = 0.599 m/s → 算 p前 与 p后'; tone = 'ok' }
  else if (t < T1.conc) { msg = `p前 = 0.150 kg·m/s，p后 = ${RUN_A.pAfter.toFixed(3)} kg·m/s，相差 ${fmtPct(RUN_A.errPct)}（≤ ${TOL_PCT}% ✓）`; tone = 'ok' }
  else { msg = '结论：误差允许范围内 p前 = p后，动量守恒；弹性碰撞动能也近似守恒'; tone = 'ok' }
  drawEStatus(ctx, L, msg, tone)
}

/* ================================================================== */
/* 第③步：换类型 / 换质量 · 三组验证                                   */
/* ================================================================== */
function drawStep2(ctx, L, t, clock) {
  const G = mGeom(L)
  let cur = S2[0]
  S2.forEach((sg) => { if (t >= sg.t0) cur = sg })
  const started = t >= S2[0].t0
  const tSim = started ? Math.max(0, Math.min(t - cur.t0, cur.run.tEnd)) : 0
  const st = started ? stateAt(cur.run, tSim) : { x1: X1_START, v1: 0, x2: X2_START, v2: 0 }
  const pulses = started ? pulsesUntil(cur.run, tSim) : { g1: [], g2: [] }
  const stuck = started && cur.run.stuck && tSim >= cur.run.tCol
  drawEnergyRoom(ctx, L)
  drawMomentumApparatus(ctx, L, {
    parts: ALL_PARTS, air: true, clock, x1m: st.x1, x2m: st.x2, m1G: cur.run.m1G, m2G: cur.run.m2G, type: cur.run.type,
    stuck, pulses, activeGate: started ? activeGateAt(cur.run, tSim) : 0, hintPush: !started,
  })
  if (started) drawFlash(ctx, L, cur.run, tSim)

  // 左带：三组 p前 / p后 + 动能损失
  const lx = L.left + 14
  const lw = G.panelX - 12 - lx
  const ly = L.top + 62
  const chartH = 118
  rr(ctx, lx, ly, lw, chartH, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, '📊 三组实验：p前 vs p后（kg·m/s）', lx + 12, ly + 14, { color: '#263238', fs: 10.2, weight: 900 })
  const maxP = 0.18
  S2.forEach((sg, i) => {
    const done = t >= sg.t1
    const ry = ly + 32 + i * 24
    const short = i === 0 ? '① 300↔300 弹性' : i === 1 ? '② 300→200 粘合' : '③ 200→300 反弹'
    txt(ctx, short, lx + 12, ry + 6, { color: done ? '#37474F' : '#B0BEC5', fs: 8.3, weight: 800 })
    const bx = lx + 112
    const bw = 104
    // p前（蓝）与 p后（橙）上下两条
    const bar = (yy, val, color) => {
      rr(ctx, bx, yy, bw, 6, 3); ctx.fillStyle = 'rgba(176,190,197,0.32)'; ctx.fill()
      if (done) { rr(ctx, bx, yy, Math.max(2, (val / maxP) * bw), 6, 3); ctx.fillStyle = color; ctx.fill() }
    }
    bar(ry + 1, sg.run.pBefore, '#1E88E5')
    bar(ry + 9, sg.run.pAfter, '#FB8C00')
    if (done) {
      txt(ctx, `${sg.run.pBefore.toFixed(3)}→${sg.run.pAfter.toFixed(3)} ${fmtPct(sg.run.errPct)} ✓`, lx + lw - 10, ry + 7, { color: C.green, fs: 7.8, weight: 800, align: 'right', font: MONO })
    } else {
      txt(ctx, t >= sg.t0 ? '测量中…' : '待测', lx + lw - 10, ry + 7, { color: '#B0BEC5', fs: 8, weight: 700, align: 'right' })
    }
  })
  // 图例（右对齐，避开标题）
  txt(ctx, '▬ p前', lx + lw - 66, ly + 14, { color: '#1E88E5', fs: 8, weight: 800, align: 'right' })
  txt(ctx, '▬ p后', lx + lw - 12, ly + 14, { color: '#FB8C00', fs: 8, weight: 800, align: 'right' })
  if (t >= T2_EK) {
    txt(ctx, '动能损失：弹性 1.0% / 1.0% ｜ 非弹性 40.9% → 动量守恒 ≠ 动能守恒', lx + 12, ly + 104, { color: C.purple, fs: 8.4, weight: 900 })
  } else {
    txt(ctx, '同一坐标尺：蓝条 p前、橙条 p后，长度应几乎一样', lx + 12, ly + 104, { color: '#90A4AE', fs: 8.2, weight: 700 })
  }

  // 右侧面板
  const P = tabPanel(L)
  let y = L.top + 62
  y += drawStepsCard(ctx, P.x, y, P.w, '🧭 换碰撞类型与质量：再做三组', [
    { at: -1, txt: '依次测：等质量弹性 / 非弹性粘合 / 轻碰重反弹' },
    { at: S2[0].t1, txt: '① 等质量弹性 300↔300 g：A 停住，B 以 0.498 m/s 过门 2' },
    { at: S2[1].t1, txt: '② 非弹性 300→200 g：粘合一起过门 2，v′ = 0.298 m/s' },
    { at: S2[2].t1, txt: '③ 弹性 200→300 g：A 反弹 v₁′ = −0.092 m/s（取负）' },
  ], t) + 8
  const rows = []
  S2.forEach((sg, i) => { if (t >= sg.t1) rows.push({ i, sg }) })
  if (rows.length) {
    const cardH = 22 + rows.length * 21 + 6
    rr(ctx, P.x, y, P.w, cardH, 11)
    ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
    ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
    txt(ctx, '📋 记录表', P.x + 12, y + 13, { color: '#263238', fs: 9.8, weight: 900 })
    txt(ctx, `合格 ${rows.length} / 需 ${MIN_TRIALS} 组`, P.x + P.w - 10, y + 13, { color: C.green, fs: 8.6, weight: 800, align: 'right' })
    rows.forEach(({ i, sg }, k) => {
      const ry = y + 22 + k * 21
      rr(ctx, P.x + 7, ry, P.w - 14, 18, 6)
      ctx.fillStyle = 'rgba(232,245,233,0.92)'; ctx.fill()
      ctx.strokeStyle = '#C8E6C9'; ctx.lineWidth = 0.9; ctx.stroke()
      txt(ctx, `#${i + 1} ${sg.run.type === 'elastic' ? '弹性' : '非弹性'} ${sg.run.m1G}→${sg.run.m2G} g ｜ p后 ${sg.run.pAfter.toFixed(3)} ｜ ${fmtPct(sg.run.errPct)} ✓`, P.x + 11, ry + 9, { color: '#1B5E20', fs: 7.7, weight: 800, font: MONO })
    })
    y += cardH + 8
  }
  if (t >= T2_EK) {
    y += conclCard(ctx, P.x, y, P.w, [
      '✓ 结论：三组 p前 ≈ p后，动量守恒',
      '动能：弹性近似守恒；非弹性损失 40.9% 但动量仍守恒',
    ]) + 8
  }

  let msg
  let tone = 'info'
  if (!started) { msg = '换碰撞类型和质量：接下来测等质量弹性、非弹性粘合、轻碰重反弹三组'; tone = 'info' }
  else if (t < S2_END) {
    const dtTxt = tSim < cur.run.tCol ? 'A 过门 1 → 碰撞 → 碰后过门读数…' : cur.run.stuck ? '粘合后整体向右过门 2…' : cur.run.gatePost1 === 1 ? 'A 反弹向左过门 1（速度取负），B 过门 2…' : 'B 先过门 2，A 跟上（或停住）…'
    msg = `${cur.tag} ${cur.label}：${dtTxt}`
    tone = 'info'
  } else if (t < T2_BARS) { msg = '三组都测完了：等质量弹性 −0.50%、非弹性粘合 −0.79%、轻碰重反弹 +1.07%，全部 ≤ 5% ✓'; tone = 'ok' }
  else if (t < T2_EK) { msg = '看左图：三组蓝条 p前 与橙条 p后 长度几乎一样——不同碰撞里总动量都守恒'; tone = 'ok' }
  else { msg = '结论：动量守恒与碰撞类型无关；动能只有弹性碰撞近似守恒，非弹性碰撞动能减少但动量仍守恒'; tone = 'ok' }
  drawEStatus(ctx, L, msg, tone)
}

/* ================================================================== */
/* 第④步：易错辨析 · 结论                                              */
/* ================================================================== */
function drawStep3(ctx, L, t, clock) {
  const G = mGeom(L)
  const pushed = t >= S3_PUSH
  const tSim = pushed ? Math.min(t - S3_PUSH, RUN_R.tEnd) : 0
  const st = pushed ? stateAt(RUN_R, tSim) : { x1: X1_START, v1: 0, x2: X2_START, v2: 0 }
  const pulses = pushed ? pulsesUntil(RUN_R, tSim) : { g1: [], g2: [] }
  drawEnergyRoom(ctx, L)
  drawMomentumApparatus(ctx, L, {
    parts: ALL_PARTS, air: true, clock, x1m: st.x1, x2m: st.x2, m1G: RUN_R.m1G, m2G: RUN_R.m2G, type: RUN_R.type,
    pulses, activeGate: pushed ? activeGateAt(RUN_R, tSim) : 0, hintPush: false,
  })
  if (pushed) drawFlash(ctx, L, RUN_R, tSim)

  // 左带：矢量性公式卡 + 结论条
  const lx = L.left + 14
  const lw = G.panelX - 12 - lx
  let ly = L.top + 62
  const h1 = drawMFormulaCard(ctx, lx, ly, lw, [
    '规定：向右为正方向（反弹的速度带负号）',
    `碰前：p前 = m₁v₁ = 0.200 × 0.500 = ${sgn(RUN_R.pBefore, 3)} kg·m/s`,
    `碰后：v₁′ = ${sgn(RUN_R.v1Post, 3)} m/s（Δt₁′ = ${RUN_R.dtPost1Ms.toFixed(1)} ms，向左）`,
    `　　　v₂′ = ${sgn(RUN_R.v2Post, 3)} m/s（Δt₂ = ${RUN_R.dtPost2Ms.toFixed(1)} ms，向右）`,
    `p后 = 0.200×(${RUN_R.v1Post.toFixed(3)}) + 0.300×${RUN_R.v2Post.toFixed(3)} = ${sgn(RUN_R.pAfter, 3)}`,
    `误差 ${fmtPct(RUN_R.errPct)} ✓ 合格（≤ ${TOL_PCT}%）——A 向左却仍守恒`,
  ], { ok: true, title: '📐 动量是矢量：反弹取负号（200 g 碰 300 g · 弹性）' })
  ly += h1 + 8
  if (t >= T3_CONC) {
    rr(ctx, lx, ly, lw, 34, 10)
    ctx.fillStyle = 'rgba(232,245,233,0.97)'; ctx.fill()
    ctx.strokeStyle = '#66BB6A'; ctx.lineWidth = 1.5; ctx.stroke()
    txt(ctx, '结论：m₁v₁ + m₂v₂ = m₁v₁′ + m₂v₂′（p前 = p后）', lx + lw / 2, ly + 17, { color: '#1B5E20', fs: 10.6, weight: 900, align: 'center' })
    ly += 42
  }

  // 右侧：三张易错卡 + 结论条
  const P = tabPanel(L)
  let y = L.top + 62
  const errs = [
    {
      title: '✗ 易错① 不开气源就推滑块 / 导轨没调平',
      bad: '摩擦或重力沿轨分量成了外力，系统受外力冲量 → p前 ≠ p后',
      good: '先调平导轨，再打开气源，等滑块被托起后轻推 A。',
    },
    {
      title: '✗ 易错② 反弹的速度也写成正号',
      bad: `200 g 碰 300 g：v₁′ = −0.092 m/s，若写成 +0.092 得 p后 = 0.120（错）。`,
      good: `先规定正方向（向右为正），反弹取负：p后 = ${sgn(RUN_R.pAfter, 3)} ✓`,
    },
    {
      title: '✗ 易错③ 动量守恒 = 动能守恒',
      bad: `非弹性粘合：动能损失 ${RUN_C.ekLossPct.toFixed(1)}%，误以为动量也不守恒。`,
      good: `非弹性 300→200 g：p后 ${RUN_C.pAfter.toFixed(3)} vs ${RUN_C.pBefore.toFixed(3)}（${fmtPct(RUN_C.errPct)} ✓）动量仍守恒。`,
    },
  ]
  errs.forEach((e, i) => {
    const on = t >= T3_ERR[i]
    const ch = 104
    rr(ctx, P.x, y, P.w, ch, 11)
    ctx.fillStyle = on ? 'rgba(255,255,255,0.98)' : 'rgba(255,255,255,0.45)'; ctx.fill()
    ctx.strokeStyle = on ? '#EF9A9A' : '#DDE5ED'; ctx.lineWidth = on ? 1.4 : 1; ctx.stroke()
    txt(ctx, e.title, P.x + 12, y + 16, { color: on ? C.red : '#B0BEC5', fs: 10.2, weight: 900 })
    if (on) {
      txt(ctx, '✗', P.x + 18, y + 36, { color: C.red, fs: 9.6, weight: 900, align: 'center' })
      wrap(ctx, e.bad, P.w - 48, 9.0).slice(0, 2).forEach((ln, k) => txt(ctx, ln, P.x + 28, y + 35 + k * 13, { color: '#B71C1C', fs: 9.0, weight: 700 }))
      txt(ctx, '✓', P.x + 18, y + 72, { color: C.green, fs: 9.6, weight: 900, align: 'center' })
      wrap(ctx, e.good, P.w - 48, 9.2).slice(0, 2).forEach((ln, k) => txt(ctx, ln, P.x + 28, y + 72 + k * 13, { color: '#1B5E20', fs: 9.2, weight: 900 }))
    } else {
      txt(ctx, '稍后揭晓…', P.x + 14, y + 44, { color: '#B0BEC5', fs: 9, weight: 700 })
    }
    y += ch + 8
  })
  const onC = t >= T3_CONC
  rr(ctx, P.x, y, P.w, 46, 11)
  ctx.fillStyle = onC ? 'rgba(232,245,233,0.97)' : 'rgba(255,255,255,0.5)'; ctx.fill()
  ctx.strokeStyle = onC ? '#66BB6A' : '#DDE5ED'; ctx.lineWidth = onC ? 1.5 : 1; ctx.stroke()
  if (onC) {
    txt(ctx, '✓ 结论：系统中合外力为零时动量守恒', P.x + P.w / 2, y + 17, { color: '#1B5E20', fs: 10.6, weight: 900, align: 'center' })
    txt(ctx, 'p前 = p后（矢量式，反弹取负）；动能不一定守恒', P.x + P.w / 2, y + 33, { color: '#2E7D32', fs: 9.2, weight: 700, align: 'center' })
  } else {
    txt(ctx, `易错辨析 ${T3_ERR.filter((x) => t >= x).length}/3 …`, P.x + P.w / 2, y + 23, { color: '#90A4AE', fs: 9.6, weight: 800, align: 'center' })
  }
  const nErr = T3_ERR.filter((x) => t >= x).length
  let msg
  let tone = 'warn'
  if (nErr === 0) { msg = '快问快答：下面三个说法错在哪里？'; tone = 'info' }
  else if (nErr === 1) { msg = '易错①：不开气源就推（或导轨没调平）→ 摩擦/倾斜成为外力，p前 ≠ p后'; tone = 'warn' }
  else if (nErr === 2) { msg = '易错②：动量是矢量！反弹速度必须取负号，否则 200 g 碰 300 g 会算错'; tone = 'warn' }
  else if (!onC) { msg = `易错③：非弹性碰撞动能损失 ${RUN_C.ekLossPct.toFixed(1)}%，但 p前 ≈ p后（${fmtPct(RUN_C.errPct)}）→ 动量仍守恒`; tone = 'warn' }
  else { msg = '结论：系统合外力为零时，碰撞前后总动量守恒：m₁v₁ + m₂v₂ = m₁v₁′ + m₂v₂′ ✓'; tone = 'ok' }
  drawEStatus(ctx, L, msg, tone)
}

/* ---------------- 总调度 ---------------- */
function drawScene(ctx, L, step, t, clock) {
  fillBg(ctx, L)
  if (step === 0) drawStep0(ctx, L, t, clock)
  else if (step === 1) drawStep1(ctx, L, t, clock)
  else if (step === 2) drawStep2(ctx, L, t, clock)
  else drawStep3(ctx, L, t, clock)
  drawTopBar(ctx, L, TOP_TITLE[step], CHIPS[step], RIGHT_TIP[step])
}

/* ================================================================== */
/* React 组件                                                          */
/* ================================================================== */
export default function MomentumConservationScene() {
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
        const L = momentumLayout(w, h)
        const sc = L.k * dpr
        ctx.save()
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        ctx.setTransform(sc, 0, 0, sc, canvas.width / 2, canvas.height / 2)
        try {
          drawScene(ctx, L, s.step, s.t, now / 1000)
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
    '▶ 演示：开气源托起滑块 → 轻推 A → 过门 1 读 Δt₁ → 算 v = d/Δt',
    '▶ 演示：A 过门 1 → 撞 B → B、A 先后过门 2 → 算 p前、p后',
    '▶ 演示：等质量弹性 / 非弹性粘合 / 轻碰重反弹 三组对照',
    '▶ 演示：三个易错说法逐条辨析 → 结论 m₁v₁ + m₂v₂ = m₁v₁′ + m₂v₂′',
  ]
  const PRIMARY_RUN = [
    '正在演示：通气 → 轻推 A → 挡光片挡光 → 计时器记 Δt₁…',
    '正在演示：过门 1 → 碰撞 → B 先过门 2、A 慢慢跟上 → 读数…',
    '正在演示：三组碰撞依次进行（真实时间 1×）…',
    '正在演示：易错 ①→②→③ 逐条揭晓 + 结论…',
  ]
  const primaryLabel = !s.run ? PRIMARY_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]

  // 侧栏 live 卡（3 项）
  let liveItems
  if (step === 0) {
    const pushed = t >= T0.PUSH
    const tSim = pushed ? Math.min(t - T0.PUSH, RUN_A.tEnd) : 0
    const gotDt = pushed && tSim >= A_G1.t
    liveItems = [
      ['气源', t >= T0.AIR ? '已打开 · 气垫托起' : '未打开', t >= T0.AIR ? C.green : C.gray],
      ['挡光读数', gotDt ? `Δt₁ = ${RUN_A.dt1Ms.toFixed(1)} ms` : pushed ? '挡光中…' : '待轻推 A', gotDt ? C.orange : C.gray],
      ['v = d/Δt', gotDt ? `v₁ = ${RUN_A.v1Pre.toFixed(3)} m/s ✓` : 'd = 1.00 cm', gotDt ? C.green : C.blue],
    ]
  } else if (step === 1) {
    const pushed = t >= S1_PUSH
    liveItems = [
      ['碰前 v₁', pushed && t >= T1.col ? `${RUN_A.v1Pre.toFixed(3)} m/s（Δt₁ 20.0 ms）` : '待过门 1…', pushed && t >= T1.col ? C.blue : C.gray],
      ['碰后 v₂′（B）', t >= T1.first ? `${RUN_A.v2Post.toFixed(3)} m/s（Δt₂ 16.7 ms）` : '待过门 2…', t >= T1.first ? C.orange : C.gray],
      ['验证', t >= T1.conc ? `p前 0.150 → p后 ${RUN_A.pAfter.toFixed(3)}（${fmtPct(RUN_A.errPct)} ✓）` : t >= T1.done ? '三个速度已算出 · 待比较' : '—', t >= T1.conc ? C.green : C.gray],
    ]
  } else if (step === 2) {
    const doneN = S2.filter((sg) => t >= sg.t1).length
    let cur = S2[0]
    S2.forEach((sg) => { if (t >= sg.t0) cur = sg })
    liveItems = [
      ['已测组数', `${doneN} / 3 组合格`, doneN >= 3 ? C.green : C.blue],
      ['当前组合', t < S2[0].t0 ? '准备中…' : t < S2_END ? `${cur.tag} ${cur.label}` : '三组测完', t < S2_END ? C.orange : C.green],
      ['动能损失', t >= T2_EK ? '弹性 1.0% ｜ 非弹性 40.9%' : '待全部测完', t >= T2_EK ? C.purple : C.gray],
    ]
  } else {
    const nErr = T3_ERR.filter((x) => t >= x).length
    liveItems = [
      ['易错① 气源/调平', nErr >= 1 ? '先开气源、调平导轨' : '待揭晓', nErr >= 1 ? C.red : C.gray],
      ['易错② 矢量性', nErr >= 2 ? '反弹速度取负号' : '待揭晓', nErr >= 2 ? C.red : C.gray],
      ['易错③ 动量≠动能', nErr >= 3 ? '非弹性：动能减、动量守恒' : '待揭晓', nErr >= 3 ? C.red : C.gray],
    ]
  }

  const footNote = compact
    ? '口径：气垫导轨已调平；F = 0.0008 N；d = 1.00 cm；v = d/Δt；Δt 读 0.1 ms；1× 真实时间'
    : `口径：气垫导轨 1.20 m（3 px/cm）已调平；滑块 12 cm；挡光片 d = 1.00 cm；残余阻力与空气阻力合并为每只滑块 F = 0.0008 N → 300 / 200 g 滑块 a = 0.00267 / 0.0040 m/s²；轻推 A 过门 1 时 v₁ = 0.500 m/s（Δt₁ = 20.0 ms）；计时器读数按 0.1 ms 取整，v = d/Δt；碰后 B 先过门 2，A 反弹 / 停住 / 跟过门 2，非弹性粘合（总质量 m₁ + m₂）只过一次门 2；|误差| = |p′ − p|/p ≤ ${TOL_PCT}% 合格，至少 ${MIN_TRIALS} 组不同组合；画面 1× 真实时间（不慢放）。`
  const title = '探究动量守恒定律'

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
        <NbMomentumLab key={labKey} />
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
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 15.5 } : null) }}>{compact ? '探究动量守恒定律' : '⚙️ 探究动量守恒定律'}</div>
                <div style={{ ...styles.panelSub, ...(compact ? { fontSize: 11 } : null) }}>{compact ? '气垫导轨 · 两光电门 · v = d/Δt' : '气垫导轨 + 气源 + 两光电门 + 数字计时器 · 一动碰一静 · 弹性 / 非弹性'}</div>
              </div>
              <span style={styles.badge}>选择性必修一</span>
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
                  <b style={{ color, fontWeight: 800, fontSize: compact ? 10.2 : 14.5, whiteSpace: 'normal', lineHeight: 1.35 }}>{v}</b>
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
/* 样式（v2.2：全幅场景画布 + 加宽侧栏，与 EnergyConservationScene 同一套） */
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
  badge: { fontSize: 11, fontWeight: 700, color: '#1565C0', background: '#E3F2FD', borderRadius: 999, padding: '4px 10px', whiteSpace: 'nowrap', flex: '0 0 auto' },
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