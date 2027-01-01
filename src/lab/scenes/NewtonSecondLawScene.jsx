/**
 * NewtonSecondLawScene.jsx — 验证牛顿第二定律（力学 · 高中力学 · 必修一 · 第 17 项）
 *
 * 【样板结构】SceneShell 双 Tab：
 *   Tab1「📊 实验演示」：四步演示（对标抖音同知识点优秀视频：抛问题 → 演示 → 读数/作图 → 结论与易错）
 *     ① 平衡摩擦力：不挂槽码盘、垫高木板不带滑轮的一端（0 / 7 / 5 cm 三次轻推小车），看点距：
 *        变小=减速（平衡不足）、变大=加速（过度）、均匀=匀速 ✓（tanθ = μ = 0.050 ↔ 垫块 5.0 cm）
 *     ② m 一定，改变 F：m = 600 g，槽码 10 g（F = 0.098 N → a = 0.160 m/s²）与 30 g（0.294 N → 0.467 m/s²），
 *        50 Hz 打点、每 5 点 1 计数点逐差法测 a → 补齐 5 点 → a–F 图线过原点，k = 1.601 ≈ 1/m = 1.667（偏差 4.0% ✓）
 *     ③ F 一定，改变 m：槽码 10 g（F = 0.098 N），小车 250 g（a = 0.377）与 600 g（a = 0.161）→ 补齐 5 点 →
 *        a–1/m 图线过原点，k = 0.0949 ≈ F = 0.098 N（偏差 3.2% ✓）
 *     ④ 结论与易错：双图并排 + 三条易错逐条亮出（未平衡交 F 轴正半轴；平衡过度交 a 轴正半轴；M 不≪m 向下弯曲）
 *        → F = ma（牛顿第二定律）
 *     · 右侧栏六栏 RichText（**加粗** 关键数字/结论）：实验目的 / 原理 / 器材 / 操作步骤 / 注意事项 / 实验结论
 *   Tab2「🔧 自己动手」：NbNewtonLab（NB 同款写实实验台：6 件错序装配 → ① 平衡摩擦力（垫块 0/3/5/7 cm 轻推看
 *        点距，未平衡拦下）→ ② 正式实验（两个控制变量系列 × 各 5 组：释放小车 → 纸带特写逐差法 → 记录 →
 *        描点作图过原点拟合，斜率偏差 ≤ 5%）→ ✓ 得出结论 data-done="1"）
 * 口径全部来自 newtonModel.js；画法来自 newtonRig.js（设计坐标 720×480 原点居中）。
 */
import React, { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import SceneShell from '../ui/SceneShell'
import { useStageLayout } from '../utils/stageLayout'
import RichText from '../ui/RichText'
import { useHideMobileFit } from '../ui/MobileZoom'
import NbNewtonLab from './NbNewtonLab'
import {
  CONDITIONS, TOL_PCT, PAD_OK_CM, makeTrial, analyzeSeries, balanceOf, pushMotion,
  fmtPct,
} from './newtonModel'
import {
  drawNApparatus, drawNGraph, N_COL as C,
} from './newtonRig'
import { card, txt, rr, tagC, FONT, MONO } from './densityRig'

const DESIGN_W = 720
const DESIGN_H = 480
/* Tab1 左侧演示区（x −344..18，y −122..116）映射 rig 坐标：整台器材 x −292..172、y −158..236 全在框内（k = 0.40） */
const VIEW = { k: 0.4, tx: -222, ty: -2 }
const PUSH_ANIM = 1.9
const REL_ANIM = 2.3
const S0_SEG = [
  { pad: 0, t0: 0.7, kind: 'decel' },
  { pad: 7, t0: 3.1, kind: 'accel' },
  { pad: 5, t0: 5.6, kind: 'uniform' },
]
const S1_SEG = [{ cond: 'F0', t0: 0.7 }, { cond: 'F4', t0: 3.5 }]
const S2_SEG = [{ cond: 'M0', t0: 0.7 }, { cond: 'M4', t0: 3.5 }]
const FILL_T0 = 6.1
const FILL_SPAN = 2.0
const FIT_T0 = 8.1
const FIT_SPAN = 1.1
const S3_ERR_T = [1.2, 3.2, 5.2, 7.2]
const DUR = [9.6, 10.4, 10.4, 9.4]

const TF = CONDITIONS.F.map((c) => makeTrial('F', c.id))
const TM = CONDITIONS.M.map((c) => makeTrial('M', c.id))
const AN_F = analyzeSeries('F', TF)
const AN_M = analyzeSeries('M', TM)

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
    const mk = (freq, t0, dur) => {
      const o = audioCtx.createOscillator()
      const g = audioCtx.createGain()
      o.type = 'sine'
      o.frequency.value = freq
      g.gain.setValueAtTime(0.07 * vol, audioCtx.currentTime + t0)
      g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + t0 + dur)
      g.connect(audioCtx.destination)
      o.start(audioCtx.currentTime + t0)
      o.stop(audioCtx.currentTime + t0 + dur)
    }
    mk(1568, 0, 0.16)
    mk(2093, 0.07, 0.22)
  } catch { /* ignore */ }
}

/* ---------------- 侧栏文案（RichText：**加粗**，简练、关键数字醒目） ---------------- */
const LESSON = {
  purpose: '保持一个量不变，用**打点计时器 + 纸带**测加速度，探究**加速度 a 与力 F、质量 m 的定量关系**，验证 **F = ma**。',
  principle: '**控制变量法**：\n① m 一定，改变槽码重力 F → 作 **a–F 图像**（过原点直线 ⇒ a ∝ F）；\n② F 一定，改变小车质量 m → 作 **a–1/m 图像**（过原点直线 ⇒ a ∝ 1/m）。\n**平衡摩擦力**：垫高木板不带滑轮的一端，不挂槽码盘轻推小车，纸带点距均匀（匀速）⇔ **mg sinθ = μmg cosθ ⇒ tanθ = μ**。\n**测加速度（逐差法）**：50 Hz 打点，每 5 点取 1 计数点，**T = 0.1 s**，6 段 s₁…s₆：\n**a = [(s₄+s₅+s₆) − (s₁+s₂+s₃)] / (9T²)**。\n**近似**：槽码质量 M ≪ 小车质量 m 时，绳拉力 T ≈ Mg，用 **F = Mg** 代替合外力。',
  apparatus: '**长木板**（带定滑轮）、**打点计时器**（50 Hz）、**学生电源**、**纸带**、**小车**（200 g）、**砝码**（50 g × 8）、**槽码盘**（10 g）、**槽码**（5 g × 4）、**细绳**、**刻度尺**。',
}

const STEPS = [
  { short: '① 平衡摩擦力', name: '平衡摩擦力' },
  { short: '② m 一定改 F', name: 'm 一定改 F' },
  { short: '③ F 一定改 m', name: 'F 一定改 m' },
  { short: '④ 结论与易错', name: '结论与易错' },
]

const TOP_TITLE = [
  '① 平衡摩擦力：为什么先垫高木板、轻推小车看点距？',
  '② m 一定，改变 F：a 与 F 成正比吗？',
  '③ F 一定，改变 m：a 与 m 成反比吗？',
  '④ 结论与易错：a ∝ F/m ⇒ F = ma',
]
const RIGHT_TIP = ['高一 · 必修一 · 探究加速度与力的关系', '逐差法 T = 0.1 s · a–F 图像', '横坐标取 1/m · a–1/m 图像', `斜率偏差 ≤ ${TOL_PCT}% · 过原点`]

const STEP_GUIDE = [
  [
    '器材按序装：**带滑轮长木板** → **学生电源** → **打点计时器** → **纸带** → **小车** → **槽码盘**。滑轮端伸出桌边。',
    '**取下槽码盘**（不挂槽码），把木板**不带滑轮的一端**垫高（本台 0 / 7 / 5 cm 三次试）。',
    '接通电源**轻推小车**，看纸带点距：**变小 → 减速**（垫得不够）；**变大 → 加速**（垫过头）；**均匀 → 匀速 ✓**。',
    '判据：**mg sinθ = μmg cosθ ⇒ tanθ = μ**。本台 μ = 0.050、L = 1.00 m，垫 **h = 5.0 cm**（θ = 2.87°）时 tanθ ≈ 0.0501 ✓。',
  ],
  [
    '保持小车 **m = 600 g** 不变（200 g 小车 + 8 × 50 g 砝码），槽码盘 10 g 不变，改变槽码个数（0 → 4 个，5 g/个）。',
    '**先接通电源，后释放小车**；打点后取点迹清晰的一段，每 5 点取 1 计数点（T = 0.1 s），量 6 段 s₁…s₆。',
    '逐差法算 a：槽码 10 g（**F = 0.098 N**）→ a = **0.160 m/s²**；槽码 30 g（**F = 0.294 N**）→ a = **0.467 m/s²**。',
    '补齐 5 组数据描点，过原点拟合直线：**k = 1.601 ≈ 1/m = 1.667**（偏差 **4.0% ≤ 5%**）→ a ∝ F。',
  ],
  [
    '保持槽码 **10 g 不变**（F = Mg = **0.098 N**），改变小车上的砝码：小车 250 / 300 / 400 / 500 / 600 g。',
    '同样每 5 点取 1 计数点、逐差法测 a：m = 250 g → **a = 0.377 m/s²**；m = 600 g → **a = 0.161 m/s²**。',
    '**横坐标取 1/m**（单位 kg⁻¹）描点：1/m = 1.67 → 4.00 kg⁻¹，过原点拟合直线。',
    '**k = 0.0949 ≈ F = 0.098 N**（偏差 **3.2% ≤ 5%**）→ a ∝ 1/m。',
  ],
  [
    '两图并排对比：m 一定时 **a–F 图线过原点**（k ≈ 1/m）；F 一定时 **a–1/m 图线过原点**（k ≈ F）。',
    '综合：**a ∝ F 且 a ∝ 1/m ⇒ a ∝ F/m ⇒ F = ma**（牛顿第二定律）。',
    '易错①未平衡 → 交 F 轴正半轴；②平衡过度 → 交 a 轴正半轴；③槽码不满足 M ≪ m → F 较大处向下弯曲。',
  ],
]

const STEP_NOTES = [
  [
    '平衡摩擦力时**不挂槽码盘**；平衡后每次实验**不需要重新平衡**。',
    '打点计时器接 **50 Hz 交流电源**（4–6 V），红黑导线接对、先通电后释放。',
    '细绳应与木板**平行**，小车要在**靠近打点计时器**处释放。',
  ],
  [
    '槽码质量要满足 **M ≪ m**（本台 M/m ≤ 0.05），否则绳拉力 T 明显小于 Mg。',
    '每 5 个点取 1 个计数点（t = 5 × 0.02 s = 0.1 s），选**点迹清晰、无漏点**的一段。',
    '逐差法用满 6 段 s₁…s₆：a = [(s₄+s₅+s₆) − (s₁+s₂+s₃)] / (9T²)，读数估读到 **0.1 mm**。',
  ],
  [
    '横坐标要用 **1/m** 而不是 m，图线才是过原点的**直线**（a ∝ 1/m）。',
    '每次改变小车质量后仍满足 M ≪ m（槽码 10 g 不变）。',
    '同一组数据描点后**过原点**作直线，斜率与理论值（1/m 或 F）偏差 ≤ 5%。',
  ],
  [
    '图线不过原点：**未平衡 → 交 F 轴正半轴**；**平衡过度 → 交 a 轴正半轴**。',
    '图线末端向下弯曲：槽码质量 M 不满足 **M ≪ m**，绳拉力 T = mMg/(m+M) < Mg。',
    '两组控制变量各测 5 组；结论要写「在误差允许范围内 F = ma」。',
  ],
]

const CONCLUSION = [
  '平衡摩擦力：不挂槽码盘轻推小车**匀速**，点距**均匀** ⇒ **tanθ = μ = 0.050**，本台垫块 **h = 5.0 cm**。',
  'm 一定（600 g）：a–F 图线**过原点**、斜率 k = 1.601 ≈ 1/m ⇒ **a ∝ F**。',
  'F 一定（0.098 N）：a–1/m 图线**过原点**、斜率 k = 0.0949 ≈ F ⇒ **a ∝ 1/m**。',
  '综合：**a ∝ F，a ∝ 1/m ⇒ a ∝ F/m ⇒ F = ma**，即**牛顿第二定律**（物体加速度与合外力成正比、与质量成反比，方向与合外力相同）。',
]

const HANDS_ON = {
  goal: '自己动手：装 6 件器材 → 不挂槽码盘平衡摩擦力（选垫块 0/3/5/7 cm，轻推小车看点距直到均匀）→ 系列① m 一定改 F 测 5 组 → 描点作 a–F 图 → 系列② F 一定改 m 测 5 组 → 作 a–1/m 图 → 两个系列拟合斜率偏差 ≤ 5% 后得出结论。',
  apparatus: ['带滑轮长木板（100 cm）', '学生电源', '打点计时器 ×1', '纸带', '小车 200 g + 50 g 砝码 ×8', '槽码盘 10 g + 槽码 5 g ×4'],
  steps: [
    '按 ①木板 → ②电源 → ③计时器 → ④纸带 → ⑤小车 → ⑥槽码盘 的顺序装配 6 件器材。',
    '步骤 ① 平衡摩擦力：取下槽码盘，选垫块高度（0/3/5/7 cm），点「▶ 轻推小车」看点距，均匀才可「→ 进入正式实验」。',
    '步骤 ② 正式实验：选系列（① m 一定改 F / ② F 一定改 m）与条件 → 点「▶ 接通电源，释放小车」→ 纸带特写逐差法测 a →「✓ 记录这组数据」。',
    '测满 5 组点「📈 描点作图与拟合」；换另一系列同样 5 组并作图。',
    '两个系列斜率都与理论值偏差 ≤ 5% 后点「✓ 得出结论」。',
  ],
  note: '口径：L = 1.00 m，μ = 0.050，tanθ = μ ↔ 垫块 5.0 cm；a = Mg/(m+M)，F = Mg 近似（M/m ≤ 0.05）；T = 0.1 s 逐差法 6 段；过原点最小二乘拟合；同条件重复测量不重复计数。',
}

/* ================================================================== */
/* 通用小工具                                                          */
/* ================================================================== */
function fillBg(ctx, color = '#EEF3F8') { ctx.fillStyle = color; ctx.fillRect(-360, -240, 720, 480) }

function fitTxt(ctx, text, maxW, fs, weight = 800, font = FONT) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${font}`
  const w = ctx.measureText(text).width
  ctx.restore()
  return w <= maxW ? fs : Math.max(7.2, (fs * maxW) / w)
}

function easeInOut(p) { return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2 }
function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v }

/* 顶部标题 + 四步药丸 + 右侧提示（y −236..−190） */
function drawTopBar(ctx, title, chips, active, rightTip) {
  txt(ctx, title, -344, -224, { color: '#263238', fs: 15.2, weight: 900 })
  if (rightTip) txt(ctx, rightTip, 344, -224, { color: '#78909C', fs: 9.6, weight: 700, align: 'right' })
  let x = -344
  chips.forEach((c, i) => {
    const on = i === active
    const done = i < active
    ctx.save()
    ctx.font = `800 9.8px ${FONT}`
    const tw = ctx.measureText(c).width + 18
    ctx.restore()
    rr(ctx, x, -212, tw, 18, 9)
    ctx.fillStyle = on ? '#FFF3E0' : done ? '#E8F5E9' : '#F1F5F9'
    ctx.fill()
    ctx.strokeStyle = on ? '#FB8C00' : done ? '#A5D6A7' : '#DDE5ED'
    ctx.lineWidth = 1.1
    ctx.stroke()
    txt(ctx, c, x + tw / 2, -202.6, { color: on ? '#E65100' : done ? '#2E7D32' : '#78909C', fs: 9.8, weight: 800, align: 'center' })
    x += tw + 6
  })
}

/* 左侧演示区（深灰暗场圆角框 + rig 缩放映射） */
function drawStage(ctx, fn) {
  ctx.save()
  rr(ctx, -344, -122, 362, 238, 12)
  ctx.clip()
  const g = ctx.createLinearGradient(0, -122, 0, 116)
  g.addColorStop(0, '#3A4046')
  g.addColorStop(0.55, '#30363B')
  g.addColorStop(1, '#262B30')
  ctx.fillStyle = g
  ctx.fillRect(-344, -122, 362, 238)
  ctx.translate(VIEW.tx, VIEW.ty)
  ctx.scale(VIEW.k, VIEW.k)
  fn()
  ctx.restore()
  ctx.save()
  ctx.strokeStyle = 'rgba(38,50,56,0.22)'
  ctx.lineWidth = 1.3
  rr(ctx, -344, -122, 362, 238, 12)
  ctx.stroke()
  ctx.restore()
}

/* 左侧演示区顶部徽标（自动缩字，宽 ≤ 344） */
function leftBadge(ctx, text, tone = 'info') {
  const map = {
    good: { bg: 'rgba(232,245,233,0.98)', stroke: '#66BB6A', color: '#1B5E20' },
    calc: { bg: 'rgba(227,242,253,0.98)', stroke: '#64B5F6', color: '#0D47A1' },
    warn: { bg: 'rgba(255,243,224,0.98)', stroke: '#FFB74D', color: '#BF360C' },
    info: { bg: 'rgba(255,248,225,0.98)', stroke: '#FFD54F', color: '#6A4A12' },
  }
  const t = map[tone] || map.info
  const fs = fitTxt(ctx, text, 328, 10.4, 800)
  tagC(ctx, -163, -138, text, { bg: t.bg, stroke: t.stroke, color: t.color, fs, h: 22, weight: 800, padX: 10 })
}

/* 左侧演示区底部公式板（x −342..18，y 118..182） */
function plate(ctx, lines, tone = 'info') {
  if (!lines || !lines.length) return
  const map = {
    info: { fill: 'rgba(255,255,255,0.95)', stroke: '#DDE5ED', color: '#455A64' },
    calc: { fill: 'rgba(227,242,253,0.97)', stroke: '#64B5F6', color: '#0D47A1' },
    good: { fill: 'rgba(232,245,233,0.97)', stroke: '#66BB6A', color: '#1B5E20' },
    warn: { fill: 'rgba(255,243,224,0.97)', stroke: '#FFB74D', color: '#BF360C' },
  }
  const t = map[tone] || map.info
  const PY0 = 118
  const PH0 = 64
  card(ctx, -342, PY0, 360, PH0, { r: 10, fill: t.fill, stroke: t.stroke, lw: 1.4 })
  const n = Math.min(3, lines.length)
  const lh = n === 1 ? 0 : n === 2 ? 22 : 17
  const y0 = PY0 + PH0 / 2 - ((n - 1) * lh) / 2
  lines.slice(0, 3).forEach((ln, i) => {
    const isMono = !/[\u4e00-\u9fa5]/.test(ln)
    const base = i === 0 ? 12.6 : 10.8
    const font = isMono ? MONO : FONT
    const fs = fitTxt(ctx, ln, 334, base, 800, font)
    txt(ctx, ln, -162, y0 + i * lh, { color: t.color, fs, weight: 800, align: 'center', font })
  })
}

/* 读数卡（设计坐标，压在看板右上） */
const RC = { x: -146, y: -116, w: 158 }

/** 通用读数卡：title + rows [{label, val, color, fs?, bold?}] */
function drawReadCard(ctx, x, y, w, h, title, rows, { stroke = '#FFB74D', fill = 'rgba(255,255,255,0.97)' } = {}) {
  card(ctx, x, y, w, h, { r: 9, fill, stroke, lw: 1.3 })
  txt(ctx, title, x + 9, y + 12.5, { color: '#78909C', fs: 8.8, weight: 800 })
  const n = rows.length
  const top = y + 27
  const step = (h - 32) / Math.max(1, n)
  rows.forEach((r, i) => {
    const yy = top + i * step + step / 2 - 3
    txt(ctx, r.label, x + 9, yy, { color: r.labelColor || '#607D8B', fs: r.labelFs || 8.6, weight: 700 })
    txt(ctx, r.val, x + w - 8, yy, { color: r.color || '#263238', fs: r.fs || 10.2, weight: r.weight || 800, align: 'right', font: r.font || MONO })
  })
}

/* ================================================================== */
/* 步骤 0：平衡摩擦力                                                   */
/* ================================================================== */
function step0Info(t) {
  let idx = -1
  for (let i = 0; i < S0_SEG.length; i += 1) if (t >= S0_SEG[i].t0) idx = i
  if (idx < 0) return { idx, pad: 0, p: 0, done: false, verdict: null }
  const seg = S0_SEG[idx]
  const p = clamp01((t - seg.t0) / PUSH_ANIM)
  return { idx, pad: seg.pad, p, done: p >= 1, verdict: p >= 1 ? seg.kind : null }
}

function drawStep0(ctx, t) {
  const info = step0Info(t)
  const pad = info.pad
  const pt = easeInOut(info.p)
  const tSim = pt * 0.6
  const mv = pushMotion(pad, tSim)
  const pushing = info.idx >= 0 && !info.done
  const dots = []
  if (info.idx >= 0) {
    for (let i = 0; i <= 30; i += 1) {
      const tt = i * 0.02
      if (tt > tSim + 1e-9) break
      dots.push({ t: tt, x: pushMotion(pad, tt).x, counting: i % 5 === 0 })
    }
    if (info.done) {
      // 推完后纸带留在原处，点迹作为证据；静止时车速为 0 不动
    }
  }
  drawStage(ctx, () => {
    drawNApparatus(ctx, {
      padCm: pad, powered: pushing, carDisp: info.idx >= 0 ? mv.x : 0, weights: 0, extraWeights: 0,
      dots: info.idx >= 0 ? dots : null, mini: true,
      parts: { board: true, supply: true, ticker: true, tape: true, car: true, pan: false },
    })
  })
  // 读数卡
  const b = balanceOf(pad)
  const vs = [0, 7, 5].map((pd) => {
    const i = S0_SEG.findIndex((sg) => sg.pad === pd)
    return { pd, i, shown: info.idx > i || (info.idx === i && info.done), s: balanceOf(pd) }
  })
  const vTxt = pushing ? '打点中…' : info.verdict === 'uniform' ? '点距均匀 ✓' : info.verdict === 'decel' ? '点距变小 ✗' : info.verdict === 'accel' ? '点距变大 ✗' : '待检验'
  const vCol = info.verdict === 'uniform' ? '#2E7D32' : info.verdict ? '#C62828' : '#FB8C00'
  card(ctx, RC.x, RC.y, RC.w, 152, { r: 9, fill: 'rgba(255,255,255,0.97)', stroke: '#FFB74D', lw: 1.3 })
  txt(ctx, '平衡摩擦力：不挂槽码盘，轻推小车', RC.x + 9, RC.y + 12.5, { color: '#78909C', fs: 8.4, weight: 800 })
  txt(ctx, `垫块 h = ${pad} cm`, RC.x + 9, RC.y + 30, { color: C.blue, fs: 13.4, weight: 900, font: MONO })
  txt(ctx, `θ = ${b.thetaDeg.toFixed(2)}°  tanθ = ${b.tan.toFixed(4)}`, RC.x + 9, RC.y + 47, { color: '#455A64', fs: 9.2, weight: 800, font: MONO })
  txt(ctx, vTxt, RC.x + 9, RC.y + 64, { color: vCol, fs: 11, weight: 900 })
  txt(ctx, '判据 tanθ = μ = 0.050', RC.x + 9, RC.y + 80, { color: '#90A4AE', fs: 8, weight: 700, font: MONO })
  vs.forEach((v, i) => {
    const yy = RC.y + 97 + i * 16
    const res = v.s.status === 'ok' ? '点距均匀 ✓ 匀速' : v.s.a0 < 0 ? '点距变小 ✗ 减速' : '点距变大 ✗ 加速'
    txt(ctx, `${v.pd} cm`, RC.x + 9, yy, { color: v.shown ? '#263238' : '#B0BEC5', fs: 9.2, weight: 800, font: MONO })
    txt(ctx, res, RC.x + RC.w - 8, yy, { color: v.shown ? (v.s.status === 'ok' ? '#2E7D32' : '#C62828') : '#CFD8DC', fs: 9.0, weight: 800, align: 'right' })
  })
  leftBadge(
    ctx,
    pushing
      ? `垫 ${pad} cm，轻推小车、接通电源：纸带打点中（慢放）…`
      : info.verdict === 'uniform'
        ? `✓ 垫 ${pad} cm：点距均匀 → 匀速下滑，摩擦力已平衡（tanθ = μ）`
        : info.verdict
          ? `✗ 垫 ${pad} cm：${info.verdict === 'decel' ? '点距变小 → 减速（垫得不够）' : '点距变大 → 加速（垫过头）'}`
          : '不挂槽码盘，把木板不带滑轮的一端先后垫 0 / 7 / 5 cm，轻推小车看点距',
    info.verdict === 'uniform' ? 'good' : info.verdict ? 'warn' : pushing ? 'calc' : 'info',
  )
  plate(ctx, [
    '平衡摩擦力：mg sinθ = μmg cosθ ⇒ tanθ = μ = 0.050',
    `本台 L = 1.00 m：h = ${PAD_OK_CM}.0 cm（θ = 2.87°）时 tanθ = 0.0501 ≈ μ ✓`,
    '判据：不挂槽码盘，轻推小车 → 纸带点距均匀（匀速下滑）',
  ], info.verdict === 'uniform' ? 'good' : 'info')
}

/* ================================================================== */
/* 步骤 1 / 2：释放小车 + 纸带打点 + 描点作图                           */
/* ================================================================== */
function stepRelInfo(t, segs, idx) {
  for (let i = 0; i < segs.length; i += 1) {
    if (t >= segs[i].t0) idx = i
  }
  if (idx < 0) return { idx, p: 0, done: false }
  const p = clamp01((t - segs[idx].t0) / REL_ANIM)
  return { idx, p, done: p >= 1 }
}

function fillState(t) {
  const pf = clamp01((t - FILL_T0) / FILL_SPAN)
  const fitP = clamp01((t - FIT_T0) / FIT_SPAN)
  return { pf, fitP, filling: t >= FILL_T0, fitDone: fitP >= 1 }
}

function drawStep1(ctx, t) {
  const ri = stepRelInfo(t, S1_SEG, -1)
  const fs = fillState(t)
  const tr = TF.find((r) => r.condId === S1_SEG[Math.max(0, ri.idx)].cond)
  const pt = easeInOut(ri.p)
  const tSim = pt * 0.6
  const carDisp = 0.5 * tr.a * tSim * tSim
  const dots = []
  if (ri.idx >= 0) {
    for (let i = 0; i <= 30; i += 1) {
      const tt = i * 0.02
      if (tt > tSim + 1e-9) break
      dots.push({ t: tt, x: 0.5 * tr.a * tt * tt, counting: i % 5 === 0 })
    }
  }
  const pushing = ri.idx >= 0 && !ri.done && !fs.filling
  drawStage(ctx, () => {
    drawNApparatus(ctx, {
      padCm: PAD_OK_CM, powered: pushing, carDisp: ri.idx >= 0 ? carDisp : 0, weights: tr.slot, extraWeights: (tr.mG - 200) / 50,
      dots: ri.idx >= 0 ? dots : null, mini: true,
    })
  })
  // 已描点数
  let nShow = 0
  if (t >= S1_SEG[0].t0 + REL_ANIM) nShow = 1
  if (t >= S1_SEG[1].t0 + REL_ANIM) nShow = 2
  if (fs.filling) nShow = Math.min(5, 2 + Math.floor(fs.pf * 3 + 1e-9))
  const pts = TF.slice(0, nShow).map((r) => ({ x: r.F, y: r.aTape }))
  drawNGraph(ctx, RC.x, RC.y, RC.w, 150, {
    series: 'F', points: pts, fit: fs.fitP > 0 ? AN_F.fit : null, p: fs.fitP,
    relPct: AN_F.relPct, pass: AN_F.pass,
  })
  const aShown = ri.done || fs.filling
  drawReadCard(ctx, RC.x, 40, RC.w, 72, '这次测量（m 一定 = 600 g）', [
    { label: '拉力 F = Mg', val: `${tr.F.toFixed(3)} N`, color: C.orange },
    { label: '小车 m', val: '600 g', color: C.blue },
    { label: '加速度 a', val: aShown ? `${tr.aTape.toFixed(3)} m/s²` : '打点中…', color: C.purple, fs: 10.2 },
  ], { stroke: '#CE93D8' })
  leftBadge(
    ctx,
    pushing
      ? `m = 600 g，槽码 ${tr.MhangG} g（F = ${tr.F.toFixed(3)} N）：接通电源释放小车，打点中（慢放）…`
      : fs.fitP > 0
        ? `描点作图：a–F 图线过原点，k = ${AN_F.fit.k.toFixed(3)} ≈ 1/m = ${AN_F.target.toFixed(3)}（偏差 ${fmtPct(AN_F.relPct)} ✓）`
        : `m 一定（600 g）：改变槽码质量（10 g → 30 g），测 a → 描点作 a–F 图像`,
    fs.fitP > 0 ? 'good' : pushing ? 'calc' : 'info',
  )
  plate(ctx, [
    '逐差法：a = [(s₄+s₅+s₆) − (s₁+s₂+s₃)] / (9T²)，T = 0.1 s',
    `m 一定（600 g）：F = 0.098 → 0.294 N，a = 0.160 → 0.467 m/s²`,
    `a–F 过原点：k = ${AN_F.fit.k.toFixed(3)} ≈ 1/m = ${AN_F.target.toFixed(3)}（偏差 ${fmtPct(AN_F.relPct)} ✓）⇒ a ∝ F`,
  ], fs.fitP > 0 ? 'good' : 'info')
}

function drawStep2(ctx, t) {
  const ri = stepRelInfo(t, S2_SEG, -1)
  const fs = fillState(t)
  const tr = TM.find((r) => r.condId === S2_SEG[Math.max(0, ri.idx)].cond)
  const pt = easeInOut(ri.p)
  const tSim = pt * 0.6
  const carDisp = 0.5 * tr.a * tSim * tSim
  const dots = []
  if (ri.idx >= 0) {
    for (let i = 0; i <= 30; i += 1) {
      const tt = i * 0.02
      if (tt > tSim + 1e-9) break
      dots.push({ t: tt, x: 0.5 * tr.a * tt * tt, counting: i % 5 === 0 })
    }
  }
  const pushing = ri.idx >= 0 && !ri.done && !fs.filling
  drawStage(ctx, () => {
    drawNApparatus(ctx, {
      padCm: PAD_OK_CM, powered: pushing, carDisp: ri.idx >= 0 ? carDisp : 0, weights: tr.slot, extraWeights: (tr.mG - 200) / 50,
      dots: ri.idx >= 0 ? dots : null, mini: true,
    })
  })
  let nShow = 0
  if (t >= S2_SEG[0].t0 + REL_ANIM) nShow = 1
  if (t >= S2_SEG[1].t0 + REL_ANIM) nShow = 2
  if (fs.filling) nShow = Math.min(5, 2 + Math.floor(fs.pf * 3 + 1e-9))
  const pts = TM.slice(0, nShow).map((r) => ({ x: 1 / r.mKg, y: r.aTape }))
  drawNGraph(ctx, RC.x, RC.y, RC.w, 150, {
    series: 'M', points: pts, fit: fs.fitP > 0 ? AN_M.fit : null, p: fs.fitP,
    relPct: AN_M.relPct, pass: AN_M.pass,
  })
  const aShown = ri.done || fs.filling
  drawReadCard(ctx, RC.x, 40, RC.w, 72, '这次测量（F 一定 = 0.098 N）', [
    { label: '槽码重力 F', val: '0.098 N', color: C.orange },
    { label: '小车 m', val: `${tr.mG} g`, color: C.blue },
    { label: '加速度 a', val: aShown ? `${tr.aTape.toFixed(3)} m/s²` : '打点中…', color: C.purple, fs: 10.2 },
  ], { stroke: '#CE93D8' })
  leftBadge(
    ctx,
    pushing
      ? `F 一定（槽码 10 g = 0.098 N），小车 ${tr.mG} g：接通电源释放小车，打点中（慢放）…`
      : fs.fitP > 0
        ? `描点作图：横坐标用 1/m → a–1/m 图线过原点，k = ${AN_M.fit.k.toFixed(4)} ≈ F = ${AN_M.target.toFixed(4)}（偏差 ${fmtPct(AN_M.relPct)} ✓）`
        : 'F 一定（0.098 N）：改变小车质量（250 g → 600 g），测 a → 作 a–1/m 图像',
    fs.fitP > 0 ? 'good' : pushing ? 'calc' : 'info',
  )
  plate(ctx, [
    'F 一定（槽码 10 g = 0.098 N）：m = 250 → 600 g，a = 0.377 → 0.161 m/s²',
    '横坐标取 1/m（kg⁻¹）描点：1/m = 1.67 → 4.00 kg⁻¹',
    `a–1/m 过原点：k = ${AN_M.fit.k.toFixed(4)} ≈ F = ${AN_M.target.toFixed(4)}（偏差 ${fmtPct(AN_M.relPct)} ✓）⇒ a ∝ 1/m`,
  ], fs.fitP > 0 ? 'good' : 'info')
}

/* ================================================================== */
/* 步骤 3：结论与易错                                                   */
/* ================================================================== */
const S3_LINES = [
  { t: S3_ERR_T[0], text: '易错① 未平衡摩擦力：a–F 图线交 F 轴正半轴（要到 F₀ = m|a₀| 才启动）', color: '#BF360C' },
  { t: S3_ERR_T[1], text: '易错② 平衡过度：a–F 图线交 a 轴正半轴（F = 0 时 a > 0）', color: '#BF360C' },
  { t: S3_ERR_T[2], text: '易错③ 槽码不满足 M ≪ m：F 较大处图线向下弯曲（绳拉力 T < Mg）', color: '#BF360C' },
  { t: S3_ERR_T[3], text: '✓ 结论：a ∝ F（m 一定）且 a ∝ 1/m（F 一定）⇒ a ∝ F/m ⇒ F = ma', color: '#1B5E20' },
]

function drawStep3(ctx, t) {
  drawNGraph(ctx, -338, -118, 172, 150, {
    series: 'F', points: TF.map((r) => ({ x: r.F, y: r.aTape })), fit: AN_F.fit, p: 1, relPct: AN_F.relPct, pass: AN_F.pass,
  })
  drawNGraph(ctx, -162, -118, 172, 150, {
    series: 'M', points: TM.map((r) => ({ x: 1 / r.mKg, y: r.aTape })), fit: AN_M.fit, p: 1, relPct: AN_M.relPct, pass: AN_M.pass,
  })
  const done4 = t >= S3_ERR_T[3]
  card(ctx, -338, 44, 336, 68, {
    r: 10, fill: done4 ? 'rgba(232,245,233,0.97)' : 'rgba(255,255,255,0.96)', stroke: done4 ? '#66BB6A' : '#DDE5ED', lw: 1.4,
  })
  S3_LINES.forEach((ln, i) => {
    if (t < ln.t) return
    const isLast = i === 3
    const fs = fitTxt(ctx, ln.text, 320, isLast ? 10.6 : 9.4, isLast ? 900 : 800)
    txt(ctx, ln.text, -170, 56.5 + i * 15, { color: ln.color, fs, weight: isLast ? 900 : 800, align: 'center' })
  })
  leftBadge(
    ctx,
    done4
      ? '✓ m 一定 a ∝ F；F 一定 a ∝ 1/m ⇒ a ∝ F/m ⇒ F = ma（牛顿第二定律）'
      : t >= S3_ERR_T[0]
        ? '图线不过原点或末端弯曲的原因是什么？逐条看易错辨析 →'
        : '对比两幅图像：都过原点、斜率分别等于 1/m 与 F →',
    done4 ? 'good' : t >= S3_ERR_T[0] ? 'warn' : 'info',
  )
  plate(ctx, [
    '结论：a ∝ F，a ∝ 1/m ⇒ a ∝ F/m ⇒ F = ma（牛顿第二定律）',
    '实验：m 一定作 a–F 图（k ≈ 1/m）；F 一定作 a–1/m 图（k ≈ F）',
    '注意：先接通电源后释放小车；细绳与木板平行；槽码 M ≪ 小车 m',
  ], done4 ? 'good' : 'info')
}

function drawScene(ctx, step, t) {
  fillBg(ctx, '#EEF3F8')
  drawTopBar(ctx, TOP_TITLE[step], STEPS.map((x) => x.short), step, RIGHT_TIP[step])
  if (step === 0) drawStep0(ctx, t)
  else if (step === 1) drawStep1(ctx, t)
  else if (step === 2) drawStep2(ctx, t)
  else drawStep3(ctx, t)
}

/* ================================================================== */
/* 手机横屏 clean 版（640×352 设计区，铺满 604×332 画布）               */
/* ================================================================== */
const CLEAN_VIEW_W = 640
const CLEAN_TOP = -126
const CLEAN_T = { k: 0.63, tx: -110.2, ty: 40.21 }
const CLEAN_TITLES = [
  '① 平衡摩擦力：为什么先垫高木板、轻推小车看点距？',
  '② m 一定，改变 F：a 与 F 成正比吗？',
  '③ F 一定，改变 m：a 与 m 成反比吗？',
  '④ 结论与易错：a ∝ F/m ⇒ F = ma',
]
const CLEAN_CONDS = [
  '不挂槽码盘 · 轻推小车看纸带点距：变小 = 减速 · 变大 = 加速 · 均匀 = 匀速 ✓',
  'm = 600 g 一定 · 槽码盘 10 g + 槽码 5 g/个（0→4 个）· 每 5 点取 1 计数点 T = 0.1 s',
  'F = 0.098 N 一定（槽码 10 g）· 小车 m = 250 / 300 / 400 / 500 / 600 g · T = 0.1 s',
  '两组控制变量各 5 组 · 过原点最小二乘拟合 · 斜率与理论值偏差 ≤ 5% 通过',
]
const CLEAN_TONE = {
  info: { fill: 'rgba(227,242,253,0.97)', stroke: '#90CAF9', color: '#0D47A1' },
  calc: { fill: 'rgba(227,242,253,0.97)', stroke: '#90CAF9', color: '#0D47A1' },
  ok: { fill: 'rgba(232,245,233,0.97)', stroke: '#81C784', color: '#2E7D32' },
  warn: { fill: 'rgba(255,248,231,0.97)', stroke: '#E6C37A', color: '#8A5A00' },
}

function cFit(ctx, s, x, y, maxW, opts = {}) {
  let fs = opts.fs || 11.2
  const minFs = opts.minFs || 10.0
  const weight = opts.weight || 800
  const font = opts.font || FONT
  ctx.save()
  ctx.font = `${weight} ${fs}px ${font}`
  while (fs > minFs && ctx.measureText(s).width > maxW) {
    fs -= 0.2
    ctx.font = `${weight} ${fs}px ${font}`
  }
  ctx.restore()
  txt(ctx, s, x, y, { ...opts, fs, align: opts.align || 'left', weight, font })
}
function cPanel(ctx, x, y, w, h, { fill = 'rgba(255,255,255,0.97)', stroke = '#DDE5ED', lw = 1.1, r = 10 } = {}) {
  ctx.save()
  rr(ctx, x, y, w, h, r)
  ctx.fillStyle = fill
  ctx.fill()
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = lw
    ctx.stroke()
  }
  ctx.restore()
}
function drawCleanBg(ctx) {
  const g = ctx.createLinearGradient(0, CLEAN_TOP, 0, 226)
  g.addColorStop(0, '#F3F7FB')
  g.addColorStop(1, '#E9EFF6')
  ctx.fillStyle = g
  ctx.fillRect(-320, CLEAN_TOP, 640, 352)
}
function drawCleanTop(ctx, step, status, tone = 'info') {
  const t = CLEAN_TONE[tone] || CLEAN_TONE.info
  cPanel(ctx, -314, -123, 354, 28, { fill: 'rgba(20,27,34,0.90)', stroke: 'rgba(255,255,255,0.20)', r: 10 })
  cFit(ctx, CLEAN_TITLES[step], -302, -109, 330, { fs: 11.5, weight: 900, color: '#ECEFF1', minFs: 10.2 })
  cPanel(ctx, 48, -123, 266, 28, { fill: t.fill, stroke: t.stroke, r: 10 })
  cFit(ctx, status, 181, -109, 244, { fs: 10.8, weight: 800, color: t.color, align: 'center', minFs: 10.0 })
}
function drawCleanCond(ctx, text) {
  ctx.save()
  ctx.font = `800 10.6px ${FONT}`
  const w = Math.min(604, ctx.measureText(text).width + 28)
  cPanel(ctx, -w / 2, -91, w, 20, { fill: 'rgba(255,255,255,0.82)', stroke: '#C9D6E2', r: 10 })
  cFit(ctx, text, 0, -81, w - 16, { fs: 10.6, weight: 800, color: '#37474F', align: 'center', minFs: 10.0 })
  ctx.restore()
}
function drawCleanFoot(ctx, text) {
  const maxW = 604
  let fs = 12.2
  ctx.save()
  ctx.font = `800 ${fs}px ${FONT}`
  const tw = ctx.measureText(text).width
  if (tw + 36 > maxW) fs = Math.max(10.2, (12.2 * (maxW - 36)) / Math.max(1, tw))
  ctx.restore()
  cPanel(ctx, -maxW / 2, 198, maxW, 23.4, { fill: 'rgba(18,24,30,0.90)', stroke: 'rgba(255,255,255,0.16)', r: 11.7 })
  cFit(ctx, text, 0, 209.8, maxW - 24, { fs, weight: 800, color: '#FFFFFF', align: 'center', minFs: 10.0 })
}

/* 暗场器材块（322×242，坐标 x −314..8，y −60..182） */
function drawCleanPane(ctx, fn) {
  const x = -314; const y = -60; const w = 322; const h = 242
  ctx.save()
  rr(ctx, x, y, w, h, 10)
  ctx.clip()
  const g = ctx.createLinearGradient(0, y, 0, y + h)
  g.addColorStop(0, '#3E444B'); g.addColorStop(0.55, '#31373D'); g.addColorStop(1, '#252A2F')
  ctx.fillStyle = g
  ctx.fillRect(x, y, w, h)
  const rg = ctx.createRadialGradient(-120, -20, 20, -120, -20, 250)
  rg.addColorStop(0, 'rgba(255,214,150,0.10)'); rg.addColorStop(1, 'rgba(255,214,150,0)')
  ctx.fillStyle = rg
  ctx.fillRect(x, y, w, h)
  fn()
  ctx.restore()
  ctx.save()
  rr(ctx, x, y, w, h, 10)
  ctx.strokeStyle = '#263238'; ctx.lineWidth = 1.4; ctx.stroke()
  ctx.restore()
}

/* 通用右侧信息卡（298×242）：title + sub + 4 行 [lit, accent, main, subline, subColor?] + bottom 框 */
function drawCleanReadCard(ctx, title, sub, rows, bottom) {
  const x = 16; const y = -60; const w = 298; const h = 242
  cPanel(ctx, x, y, w, h)
  cFit(ctx, title, x + 12, y + 16, w - 24, { color: '#263238', fs: 11.4, weight: 900, minFs: 10.2 })
  cFit(ctx, sub, x + 12, y + 31, w - 24, { color: '#78909C', fs: 10.0, weight: 700, minFs: 9.8 })
  rows.forEach(([lit, accent, main, subline, subColor], i) => {
    const ry = y + 40 + i * 31
    cPanel(ctx, x + 10, ry, w - 20, 27, { fill: lit ? '#FFFFFF' : '#F8FAFC', stroke: lit ? accent : '#E3EAF2', lw: lit ? 1.4 : 1.0, r: 7 })
    if (lit) { rr(ctx, x + 10, ry + 4, 3.4, 19, 1.7); ctx.fillStyle = accent; ctx.fill() }
    cFit(ctx, main, x + 18, ry + 9.5, w - 40, { color: lit ? '#263238' : '#90A4AE', fs: 10.8, weight: 800, minFs: 10.0 })
    cFit(ctx, subline, x + 18, ry + 21, w - 40, { color: lit ? (subColor || '#607D8B') : '#B0BEC5', fs: 10.0, weight: 700, minFs: 9.8 })
  })
  const top = y + 170
  cPanel(ctx, x + 10, top, w - 20, 62, { fill: bottom.fill, stroke: bottom.stroke, lw: 1.2, r: 8 })
  cFit(ctx, bottom.title, x + 19, top + 14, w - 38, { color: bottom.titleColor || '#8A5A00', fs: 10.0, weight: 800, minFs: 9.8 })
  txt(ctx, bottom.left, x + 18, top + 38, { color: bottom.leftColor, fs: 12.4, weight: 900, font: MONO })
  cFit(ctx, bottom.right, x + w - 18, top + 38, 150, { color: bottom.rightColor, fs: 10.8, weight: 900, align: 'right', minFs: 10.0 })
  cFit(ctx, bottom.note, x + 18, top + 53, w - 36, { color: bottom.noteColor, fs: 10.0, weight: 800, minFs: 9.6 })
}

/* 通用测量读数条（298×90：标题 + 3 行 label/value） */
function drawCleanMeasureCard(ctx, x, y, w, h, title, rows) {
  cPanel(ctx, x, y, w, h)
  cFit(ctx, title, x + 12, y + 14, w - 24, { color: '#78909C', fs: 10.6, weight: 800, minFs: 10.0 })
  rows.forEach(([label, val, color, mono], i) => {
    const yy = y + 33 + i * 19.5
    txt(ctx, label, x + 12, yy, { color: '#607D8B', fs: 10.4, weight: 700 })
    txt(ctx, val, x + w - 12, yy, { color: color || '#263238', fs: 11.8, weight: 800, align: 'right', font: mono === false ? FONT : MONO })
  })
}

/* clean 专用图像卡：大字号坐标轴、描点、过原点拟合直线 */
const CLEAN_GRAPH_CFG = {
  F: { xMax: 0.34, xTicks: [0, 0.1, 0.2, 0.3], xLabel: 'F/N', title: 'a–F 图像（m 一定）' },
  M: { xMax: 4.4, xTicks: [0, 1, 2, 3, 4], xLabel: 'm⁻¹/kg⁻¹', title: 'a–1/m 图像（F 一定）' },
}
function drawCleanGraph(ctx, x, y, w, h, o = {}) {
  const { series = 'F', points = [], fit = null, p = 0, relPct = null, pass = false } = o
  const cfg = CLEAN_GRAPH_CFG[series] || CLEAN_GRAPH_CFG.F
  const yMax = 0.55
  cPanel(ctx, x, y, w, h, { fill: 'rgba(255,255,255,0.97)', stroke: '#DDE5ED', lw: 1.2, r: 10 })
  txt(ctx, cfg.title, x + 12, y + 17, { color: '#263238', fs: 11.4, weight: 900 })
  const gx0 = x + 48
  const gx1 = x + w - 14
  const gyT = y + 32
  const gyB = y + h - 30
  const X = (v) => gx0 + (v / cfg.xMax) * (gx1 - gx0)
  const Y = (v) => gyB - (v / yMax) * (gyB - gyT)
  // 网格
  ctx.save()
  ctx.strokeStyle = '#EDF1F5'
  ctx.lineWidth = 0.8
  for (let k = 1; k <= 5; k += 1) {
    const yy = Y(0.1 * k)
    ctx.beginPath(); ctx.moveTo(gx0, yy); ctx.lineTo(gx1, yy); ctx.stroke()
  }
  cfg.xTicks.forEach((t) => {
    if (t <= 0) return
    ctx.beginPath(); ctx.moveTo(X(t), gyT); ctx.lineTo(X(t), gyB); ctx.stroke()
  })
  ctx.restore()
  // 坐标轴
  ctx.save()
  ctx.strokeStyle = '#455A64'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(gx0, gyT - 4); ctx.lineTo(gx0, gyB); ctx.lineTo(gx1 + 6, gyB)
  ctx.stroke()
  ctx.fillStyle = '#455A64'
  ctx.beginPath()
  ctx.moveTo(gx1 + 6, gyB); ctx.lineTo(gx1 + 1, gyB - 3); ctx.lineTo(gx1 + 1, gyB + 3); ctx.closePath(); ctx.fill()
  ctx.beginPath()
  ctx.moveTo(gx0, gyT - 4); ctx.lineTo(gx0 - 3, gyT + 2); ctx.lineTo(gx0 + 3, gyT + 2); ctx.closePath(); ctx.fill()
  ctx.restore()
  // 刻度
  ;[0.2, 0.4].forEach((v) => {
    txt(ctx, v.toFixed(1), gx0 - 6, Y(v), { color: '#607D8B', fs: 10.0, weight: 700, align: 'right', font: MONO })
  })
  txt(ctx, 'O', gx0 - 8, gyB + 10, { color: '#455A64', fs: 10.0, weight: 800, align: 'center', font: MONO })
  cfg.xTicks.forEach((t) => {
    if (t <= 0) return
    txt(ctx, String(t), X(t), gyB + 10, { color: '#607D8B', fs: 10.0, weight: 700, align: 'center', font: MONO })
  })
  txt(ctx, cfg.xLabel, gx1, gyB + 24, { color: '#455A64', fs: 10.2, weight: 800, align: 'right', font: MONO })
  ctx.save()
  ctx.translate(x + 13, (gyT + gyB) / 2)
  ctx.rotate(-Math.PI / 2)
  txt(ctx, 'a/(m·s⁻²)', 0, 0, { color: '#455A64', fs: 10.0, weight: 800, align: 'center', font: MONO })
  ctx.restore()
  // 描点
  points.forEach((pt) => {
    ctx.beginPath()
    ctx.arc(X(pt.x), Y(pt.y), 4.2, 0, Math.PI * 2)
    ctx.fillStyle = '#1565C0'
    ctx.fill()
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 1.2
    ctx.stroke()
  })
  // 拟合线（过原点，生长动画）
  if (fit && p > 0) {
    let xEnd = cfg.xMax * Math.min(1, p)
    if (fit.k * xEnd > yMax) xEnd = yMax / fit.k
    const yEnd = fit.k * xEnd
    ctx.save()
    ctx.strokeStyle = '#C62828'
    ctx.lineWidth = 2.6
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(gx0, gyB)
    ctx.lineTo(X(xEnd), Y(yEnd))
    ctx.stroke()
    ctx.restore()
    if (p >= 1) {
      ctx.beginPath()
      ctx.arc(X(xEnd), Y(yEnd), 3.8, 0, Math.PI * 2)
      ctx.fillStyle = '#C62828'
      ctx.fill()
    }
  }
  // 拟合结果（左上空白区）
  if (fit && p >= 1) {
    const c = pass ? '#2E7D32' : '#C62828'
    txt(ctx, `k = ${fit.k.toFixed(series === 'F' ? 3 : 4)}`, gx0 + 7, gyT + 12, { color: '#B71C1C', fs: 10.6, weight: 900, font: MONO })
    if (relPct != null) {
      txt(ctx, `偏差 ${relPct.toFixed(1)}% ${pass ? '✓' : '✗'}`, gx0 + 7, gyT + 26, { color: c, fs: 10.2, weight: 800, font: MONO })
    }
  } else if (points.length === 0) {
    txt(ctx, '打点测 a 后自动描点', (gx0 + gx1) / 2, (gyT + gyB) / 2, { color: '#90A4AE', fs: 10.2, weight: 700, align: 'center' })
  }
}

/* ---------- ① 平衡摩擦力 ---------- */
function drawCleanApparatus(ctx, o) {
  ctx.save()
  ctx.translate(CLEAN_T.tx, CLEAN_T.ty)
  ctx.scale(CLEAN_T.k, CLEAN_T.k)
  drawNApparatus(ctx, { ...o, mini: true, tapeStart: -252 })
  ctx.restore()
}

/* 桌腿之间空档的「纸带放大」条：按运动学把 0.02 s 原始点迹等比放大，看清点距变化 */
function drawCleanTapeInset(ctx, { mode = 'push', pad = 0, a = 0, tSim = 0, maxT = 0.6 }) {
  const x = -268; const y = 128; const w = 200; const h = 48
  cPanel(ctx, x, y, w, h, { fill: 'rgba(16,22,28,0.86)', stroke: 'rgba(255,255,255,0.22)', lw: 1.2, r: 7 })
  txt(ctx, '纸带放大（每 5 点取 1 计数点）', x + 7, y + 10.5, { color: '#FFE082', fs: 10.0, weight: 800 })
  const bx0 = x + 8; const bx1 = x + w - 8; const by = y + 30; const bh = 15
  ctx.save()
  rr(ctx, bx0, by - bh / 2, bx1 - bx0, bh, 3)
  ctx.fillStyle = '#F6F1E3'
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,105,80,0.5)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  ctx.restore()
  const padPx = 8
  const W = bx1 - bx0 - padPx * 2
  const maxDisp = mode === 'push'
    ? Math.max(1e-4, pushMotion(pad, maxT).x)
    : Math.max(1e-4, 0.5 * a * maxT * maxT)
  for (let i = 0; i <= 30; i += 1) {
    const tt = i * 0.02
    if (tt > tSim + 1e-9) break
    const d = mode === 'push' ? pushMotion(pad, tt).x : 0.5 * a * tt * tt
    const px = bx0 + padPx + Math.max(0, Math.min(1, d / maxDisp)) * W
    const counting = i % 5 === 0
    ctx.beginPath()
    ctx.arc(px, by, counting ? 2.7 : 1.25, 0, Math.PI * 2)
    ctx.fillStyle = counting ? '#1B2025' : 'rgba(58,63,69,0.72)'
    ctx.fill()
  }
}

function drawCleanStep0(ctx, t) {
  const info = step0Info(t)
  const pad = info.pad
  const pt = easeInOut(info.p)
  const tSim = pt * 0.6
  const mv = pushMotion(pad, tSim)
  const pushing = info.idx >= 0 && !info.done
  const dots = []
  if (info.idx >= 0) {
    for (let i = 0; i <= 30; i += 1) {
      const tt = i * 0.02
      if (tt > tSim + 1e-9) break
      dots.push({ t: tt, x: pushMotion(pad, tt).x, counting: i % 5 === 0 })
    }
  }
  drawCleanPane(ctx, () => {
    drawCleanApparatus(ctx, {
      padCm: pad, powered: pushing, carDisp: info.idx >= 0 ? mv.x : 0, weights: 0, extraWeights: 0,
      dots: info.idx >= 0 ? dots : null,
      parts: { board: true, supply: true, ticker: true, tape: true, car: true, pan: false },
    })
  })
  drawCleanTapeInset(ctx, { mode: 'push', pad, tSim: info.idx >= 0 ? tSim : 0 })
  const b = balanceOf(pad)
  const pushingNow = pushing
  const vTxt = pushingNow ? '打点中…' : info.verdict === 'uniform' ? '匀速 ✓ 已平衡' : info.verdict === 'decel' ? '减速 ✗ 垫不够' : info.verdict === 'accel' ? '加速 ✗ 垫过头' : '待检验'
  const vCol = info.verdict === 'uniform' ? C.green : info.verdict ? C.red : '#FB8C00'
  const seg = (pd) => {
    const i = S0_SEG.findIndex((sg) => sg.pad === pd)
    const shown = info.idx > i || (info.idx === i && info.done)
    const st = balanceOf(pd).status
    const res = st === 'ok' ? '点距均匀 ✓ 匀速' : st === 'under' ? '点距变小 ✗ 减速' : '点距变大 ✗ 加速'
    return { shown, res, col: st === 'ok' ? C.green : C.red }
  }
  const rows = [
    [info.idx >= 0, C.blue, `垫块 h = ${pad} cm · tanθ = ${b.tan.toFixed(4)}`, `θ = ${b.thetaDeg.toFixed(2)}° · 判据 tanθ = μ = 0.050`],
    ...[0, 7, 5].map((pd) => {
      const s = seg(pd)
      return [s.shown, s.col, `h = ${pd} cm 试推`, s.shown ? s.res : '未试推', s.col]
    }),
  ]
  drawCleanReadCard(ctx, '① 平衡摩擦力：不挂槽码盘，轻推小车', '垫高木板不带滑轮的一端 · 纸带点距判断', rows, {
    title: '判据：mg sinθ = μmg cosθ ⇒ tanθ = μ = 0.050',
    left: `h = ${pad} cm`, right: vTxt, leftColor: C.blue, rightColor: vCol,
    note: info.verdict === 'uniform' ? '✓ tanθ = 0.0501 ≈ μ，摩擦力已平衡' : pushingNow ? '轻推小车，纸带打点中（慢放）…' : '平衡后每次实验不需要重新平衡',
    noteColor: info.verdict === 'uniform' ? C.green : '#8A5A00',
    fill: info.verdict === 'uniform' ? '#E8F5E9' : '#FFF8E1', stroke: info.verdict === 'uniform' ? '#A5D6A7' : '#FFD54F',
  })
}

/* ---------- ② m 一定改 F / ③ F 一定改 m ---------- */
function drawCleanRelease(ctx, t, isF) {
  const segs = isF ? S1_SEG : S2_SEG
  const trials = isF ? TF : TM
  const an = isF ? AN_F : AN_M
  const series = isF ? 'F' : 'M'
  const ri = stepRelInfo(t, segs, -1)
  const fs = fillState(t)
  const tr = trials.find((r) => r.condId === segs[Math.max(0, ri.idx)].cond)
  const pt = easeInOut(ri.p)
  const tSim = pt * 0.6
  const carDisp = 0.5 * tr.a * tSim * tSim
  const dots = []
  if (ri.idx >= 0) {
    for (let i = 0; i <= 30; i += 1) {
      const tt = i * 0.02
      if (tt > tSim + 1e-9) break
      dots.push({ t: tt, x: 0.5 * tr.a * tt * tt, counting: i % 5 === 0 })
    }
  }
  const pushing = ri.idx >= 0 && !ri.done && !fs.filling
  drawCleanPane(ctx, () => {
    drawCleanApparatus(ctx, {
      padCm: PAD_OK_CM, powered: pushing, carDisp: ri.idx >= 0 ? carDisp : 0, weights: tr.slot, extraWeights: (tr.mG - 200) / 50,
      dots: ri.idx >= 0 ? dots : null,
    })
  })
  drawCleanTapeInset(ctx, { mode: 'accel', a: tr.a, tSim: ri.idx >= 0 ? tSim : 0 })
  let nShow = 0
  if (t >= segs[0].t0 + REL_ANIM) nShow = 1
  if (t >= segs[1].t0 + REL_ANIM) nShow = 2
  if (fs.filling) nShow = Math.min(5, 2 + Math.floor(fs.pf * 3 + 1e-9))
  const pts = (isF ? TF : TM).slice(0, nShow).map((r) => ({ x: isF ? r.F : 1 / r.mKg, y: r.aTape }))
  drawCleanGraph(ctx, 16, -60, 298, 146, {
    series, points: pts, fit: fs.fitP > 0 ? an.fit : null, p: fs.fitP, relPct: an.relPct, pass: an.pass,
  })
  const aShown = ri.done || fs.filling
  drawCleanMeasureCard(ctx, 16, 92, 298, 90, isF ? '这次测量（m 一定 = 600 g）' : '这次测量（F 一定 = 0.098 N）', [
    isF ? ['拉力 F = Mg', `${tr.F.toFixed(3)} N（${tr.MhangG} g）`, C.orange] : ['槽码重力 F', '0.098 N（10 g）', C.orange],
    ['小车 m', `${tr.mG} g`, C.blue],
    ['测得 a（纸带）', aShown ? `${tr.aTape.toFixed(3)} m/s²` : ri.idx >= 0 ? '打点中…' : '—', C.purple],
  ])
}

/* ---------- ④ 结论与易错 ---------- */
function drawCleanStep3(ctx, t) {
  drawCleanGraph(ctx, -314, -60, 308, 148, {
    series: 'F', points: TF.map((r) => ({ x: r.F, y: r.aTape })), fit: AN_F.fit, p: 1, relPct: AN_F.relPct, pass: AN_F.pass,
  })
  drawCleanGraph(ctx, 6, -60, 308, 148, {
    series: 'M', points: TM.map((r) => ({ x: 1 / r.mKg, y: r.aTape })), fit: AN_M.fit, p: 1, relPct: AN_M.relPct, pass: AN_M.pass,
  })
  cPanel(ctx, -314, 94, 628, 88, { fill: 'rgba(255,255,255,0.97)', stroke: '#DDE5ED', lw: 1.1, r: 10 })
  S3_LINES.forEach((ln, i) => {
    const lit = t >= ln.t
    const isLast = i === 3
    const ry = 96 + i * 21
    cPanel(ctx, -308, ry, 616, 18, {
      fill: lit ? (isLast ? '#E8F5E9' : '#FFF8E1') : '#F8FAFC',
      stroke: lit ? (isLast ? '#66BB6A' : '#FFD54F') : '#E3EAF2',
      lw: lit ? 1.3 : 1.0, r: 6,
    })
    const tag = ['易错①', '易错②', '易错③', '结论'][i]
    if (lit) {
      cFit(ctx, ln.text, -298, ry + 9.5, 596, { color: ln.color, fs: isLast ? 11.2 : 10.8, weight: isLast ? 900 : 800, minFs: 10.0 })
    } else {
      txt(ctx, `${tag} · · ·`, -298, ry + 9.5, { color: '#B0BEC5', fs: 10.2, weight: 700 })
    }
  })
}

function cleanStatus(step, t) {
  if (step === 0) {
    const info = step0Info(t)
    if (info.idx < 0) return ['待演示：0 / 7 / 5 cm 三次试推', 'info']
    if (!info.done) return [`打点中：垫 ${info.pad} cm · 纸带点迹慢放`, 'calc']
    if (info.verdict === 'uniform') return ['✓ 垫 5 cm：点距均匀 → 匀速', 'ok']
    if (info.verdict === 'decel') return ['✗ 垫 0 cm：点距变小 → 减速', 'warn']
    return ['✗ 垫 7 cm：点距变大 → 加速', 'warn']
  }
  if (step === 1 || step === 2) {
    const isF = step === 1
    const segs = isF ? S1_SEG : S2_SEG
    const trials = isF ? TF : TM
    const an = isF ? AN_F : AN_M
    const ri = stepRelInfo(t, segs, -1)
    const fs = fillState(t)
    const tr = trials.find((r) => r.condId === segs[Math.max(0, ri.idx)].cond)
    if (ri.idx < 0) return [isF ? '待演示：m 一定，槽码 10 g → 30 g' : '待演示：F = 0.098 N 一定，改 m', 'info']
    if (!ri.done && !fs.filling) {
      return [isF ? `打点中：槽码 ${tr.MhangG} g · F = ${tr.F.toFixed(3)} N` : `打点中：小车 ${tr.mG} g · F = 0.098 N`, 'calc']
    }
    if (fs.fitP >= 1) return [`✓ 过原点直线：k = ${an.fit.k.toFixed(isF ? 3 : 4)} ✓`, 'ok']
    if (fs.filling) {
      const nShow = Math.min(5, 2 + Math.floor(fs.pf * 3 + 1e-9))
      return [`描点作图：已描 ${nShow}/5 个点`, 'calc']
    }
    return [`第 ${ri.idx + 1} 组测得 a = ${tr.aTape.toFixed(3)} m/s²`, 'ok']
  }
  if (t < S3_ERR_T[0]) return ['待演示：对比两图 → 易错辨析', 'info']
  if (t < S3_ERR_T[3]) {
    const cnt = S3_ERR_T.filter((x) => t >= x).length
    return cnt >= 3 ? ['三条易错已亮出 → 总结论', 'calc'] : [`易错辨析：已辨 ${cnt}/3 条`, 'calc']
  }
  return ['✓ a ∝ F、a ∝ 1/m ⇒ F = ma', 'ok']
}
function cleanFoot(step, t) {
  if (step === 0) {
    const info = step0Info(t)
    if (info.idx < 0) return '🤔 垫高不带滑轮的一端、不挂槽码盘：轻推小车，纸带点距会怎样变化？'
    if (!info.done) return `垫 ${info.pad} cm：接通电源轻推小车，纸带打点中（慢放），看点距变化…`
    if (info.verdict === 'uniform') return '垫 5 cm：点距均匀 → 匀速下滑，tanθ = μ = 0.050，摩擦力已平衡 ✓'
    if (info.verdict === 'decel') return '垫 0 cm：点距越来越小 → 小车减速（垫得不够，摩擦力没有平衡完）'
    return '垫 7 cm：点距越来越大 → 小车加速（垫得过头了）'
  }
  if (step === 1 || step === 2) {
    const isF = step === 1
    const segs = isF ? S1_SEG : S2_SEG
    const trials = isF ? TF : TM
    const an = isF ? AN_F : AN_M
    const ri = stepRelInfo(t, segs, -1)
    const fs = fillState(t)
    const tr = trials.find((r) => r.condId === segs[Math.max(0, ri.idx)].cond)
    if (ri.idx < 0) return isF ? '🤔 m = 600 g 一定，槽码越重（F 越大），小车的加速度 a 会怎样变？' : '🤔 F = 0.098 N 一定，小车越重（m 越大），加速度 a 会怎样变？'
    if (!ri.done && !fs.filling) {
      return isF ? `槽码 ${tr.MhangG} g（F = ${tr.F.toFixed(3)} N）：接通电源后释放小车，纸带打点中（慢放）…` : `小车 ${tr.mG} g（F 一定 0.098 N）：接通电源后释放小车，纸带打点中（慢放）…`
    }
    if (fs.fitP >= 1) {
      return isF
        ? `过原点拟合：k = ${an.fit.k.toFixed(3)} ≈ 1/m = ${an.target.toFixed(3)}（偏差 ${fmtPct(an.relPct)} ≤ 5%）⇒ a ∝ F`
        : `过原点拟合：k = ${an.fit.k.toFixed(4)} ≈ F = ${an.target.toFixed(4)} N（偏差 ${fmtPct(an.relPct)} ≤ 5%）⇒ a ∝ 1/m`
    }
    if (fs.filling) {
      const nShow = Math.min(5, 2 + Math.floor(fs.pf * 3 + 1e-9))
      return isF ? `m 一定，槽码 10 g → 30 g 共 5 组：描点作 a–F 图像（已描 ${nShow}/5）` : `F 一定，小车 250 g → 600 g 共 5 组：横轴取 1/m 描点（已描 ${nShow}/5）`
    }
    return `逐差法：a = [(s₄+s₅+s₆) − (s₁+s₂+s₃)] / (9T²) = ${tr.aTape.toFixed(3)} m/s²`
  }
  if (t < S3_ERR_T[0]) return '🤔 两幅图都过原点说明什么？图线不过原点或末端弯曲又是什么原因？'
  if (t < S3_ERR_T[3]) return '逐条辨析：① 未平衡 → 交 F 轴正半轴；② 平衡过度 → 交 a 轴正半轴；③ M 不≪m → 向下弯曲'
  return '结论：a ∝ F 且 a ∝ 1/m ⇒ a ∝ F/m ⇒ F = ma（牛顿第二定律）'
}

function drawCleanScene(ctx, step, t) {
  drawCleanBg(ctx)
  if (step === 0) drawCleanStep0(ctx, t)
  else if (step === 1) drawCleanRelease(ctx, t, true)
  else if (step === 2) drawCleanRelease(ctx, t, false)
  else drawCleanStep3(ctx, t)
  const [status, tone] = cleanStatus(step, t)
  drawCleanTop(ctx, step, status, tone)
  drawCleanCond(ctx, CLEAN_CONDS[step])
  drawCleanFoot(ctx, cleanFoot(step, t))
}

/* ================================================================== */
export default function NewtonSecondLawScene() {
  const { compact, portrait } = useStageLayout()
  const cleanLandscape = compact && !portrait
  useHideMobileFit(cleanLandscape)

  const initialTab = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === '2' ? 2 : 1
  const [tab, setTab] = useState(initialTab)
  const [labKey, setLabKey] = useState(0)
  const S = useRef({ tab: initialTab, step: 0, t: 0, dispT: 0, run: false, dinged: false })
  const canvasRef = useRef(null)
  const animRef = useRef(0)
  const lastKey = useRef('')
  const [, setTick] = useState(0)
  const bump = () => setTick((x) => x + 1)
  const compactRef = useRef(compact)
  compactRef.current = compact
  const cleanRef = useRef(cleanLandscape)
  cleanRef.current = cleanLandscape

  useEffect(() => {
    if (tab !== 1) return undefined
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    const R = { W: DESIGN_W, H: DESIGN_H, k: 1 }
    const resize = () => {
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      if (!width || !height) return
      const dpr = Math.min(devicePixelRatio || 1, 2)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      const k = Math.min(width / DESIGN_W, height / DESIGN_H) || 1
      R.k = k
      ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0)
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
      const done = s.run && s.t >= DUR[s.step]
      if (cleanRef.current) {
        const key = `${s.step}|${done ? 1 : 0}|${Math.floor(s.t * 24)}`
        if (key !== lastKey.current) {
          lastKey.current = key
          s.dispT = s.t
          flushSync(bump)
        }
      }
      const drawT = cleanRef.current ? (s.dispT ?? s.t) : s.t
      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.restore()
      ctx.save()
      ctx.translate(R.W / 2, R.H / 2)
      if (cleanRef.current) {
        const cw = canvas.width
        const k = canvas.clientWidth / CLEAN_VIEW_W
        const sc = k * Math.min(window.devicePixelRatio || 1, 2)
        ctx.setTransform(sc, 0, 0, sc, cw / 2, -CLEAN_TOP * sc)
        drawCleanScene(ctx, s.step, drawT)
      } else {
        drawScene(ctx, s.step, drawT)
      }
      ctx.restore()

      if (s.run && done && !s.dinged) {
        s.dinged = true
        ding(1)
      }
      if (!cleanRef.current) {
        const key = `${s.step}|${done ? 1 : 0}|${s.run ? 1 : 0}|${Math.floor(s.t * 10)}`
        if (key !== lastKey.current) {
          lastKey.current = key
          flushSync(bump)
        }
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
    s.dispT = 0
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
  const t = cleanLandscape ? (s.dispT ?? s.t) : s.t
  const done = s.run && t >= DUR[step]
  const running = s.run && !done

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
    cur.dispT = cur.t
    bump()
  }

  const PRIMARY_IDLE = [
    '▶ 演示：不挂槽码盘，垫 0 / 7 / 5 cm 三次轻推小车，看点距找「匀速」',
    '▶ 演示：m 一定改 F（槽码 10 g、30 g）→ 打点 → 逐差法 → a–F 图像',
    '▶ 演示：F 一定改 m（250 g、600 g）→ 打点 → 逐差法 → a–1/m 图像',
    '▶ 演示：两图并排 → 三条易错辨析 → 结论 F = ma',
  ]
  const PRIMARY_RUN = [
    '正在演示：平衡摩擦力（0 cm 减速 → 7 cm 加速 → 5 cm 匀速 ✓）…',
    '正在演示：改变槽码重力 F 测 a，描点作 a–F 图…',
    '正在演示：改变小车质量 m 测 a，描点作 a–1/m 图…',
    '正在演示：对比两图、逐条亮出易错与结论…',
  ]
  const primaryLabel = !s.run ? PRIMARY_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]
  const CLEAN_IDLE = [
    '▶ 演示：0 / 7 / 5 cm 三次轻推小车',
    '▶ 演示：m 一定，改 F 测 a 作图',
    '▶ 演示：F 一定，改 m 测 a 作图',
    '▶ 演示：双图对比 + 三条易错辨析',
  ]
  const CLEAN_RUN = [
    '正在演示：三次轻推看纸带点距…',
    '正在演示：打点作 a–F 图像…',
    '正在演示：打点作 a–1/m 图像…',
    '正在演示：逐条辨析易错与结论…',
  ]
  const cleanPrimaryLabel = !s.run ? CLEAN_IDLE[step] : done ? '↺ 再演示一次' : CLEAN_RUN[step]

  let liveItems
  if (step === 0) {
    const info = step0Info(t)
    const b = balanceOf(info.pad)
    const vTxt = info.idx < 0 ? '待检验' : !info.done ? '打点中…' : info.verdict === 'uniform' ? '匀速 ✓ 已平衡' : info.verdict === 'decel' ? '减速 ✗ 垫得不够' : '加速 ✗ 平衡过度'
    liveItems = [
      ['当前垫块', `h = ${info.pad} cm · tanθ = ${b.tan.toFixed(3)}`, C.blue],
      ['点距变化', info.idx < 0 ? '—' : !info.done ? '纸带打点中' : info.verdict === 'uniform' ? '6 段等长' : info.verdict === 'decel' ? '越来越小' : '越来越大', info.verdict === 'uniform' ? C.green : info.verdict ? C.red : C.orange],
      ['判定', vTxt, info.verdict === 'uniform' ? C.green : info.verdict ? C.red : C.orange],
    ]
  } else if (step === 1 || step === 2) {
    const isF = step === 1
    const segs = isF ? S1_SEG : S2_SEG
    const trials = isF ? TF : TM
    const ri = stepRelInfo(t, segs, -1)
    const fs = fillState(t)
    const tr = trials.find((r) => r.condId === segs[Math.max(0, ri.idx)].cond)
    const aShown = ri.done || fs.filling
    const nDemo = (t >= segs[0].t0 + REL_ANIM ? 1 : 0) + (t >= segs[1].t0 + REL_ANIM ? 1 : 0)
    const nPts = fs.filling ? Math.min(5, 2 + Math.floor(fs.pf * 3 + 1e-9)) : nDemo
    liveItems = isF
      ? [
        ['当前拉力 F', `${tr.F.toFixed(3)} N（槽 ${tr.MhangG} g）`, C.orange],
        ['测得 a', aShown ? `${tr.aTape.toFixed(3)} m/s²` : ri.idx >= 0 ? '打点中…' : '—', C.purple],
        ['a–F 图像', fs.fitP >= 1 ? `k = ${AN_F.fit.k.toFixed(3)} ✓` : fs.fitting ? `描点 ${nPts}/5` : `${nPts}/5`, fs.fitP >= 1 ? C.green : C.blue],
      ]
      : [
        ['小车质量 m', `${tr.mG} g（F = 0.098 N）`, C.blue],
        ['测得 a', aShown ? `${tr.aTape.toFixed(3)} m/s²` : ri.idx >= 0 ? '打点中…' : '—', C.purple],
        ['a–1/m 图像', fs.fitP >= 1 ? `k = ${AN_M.fit.k.toFixed(4)} ✓` : fs.fitting ? `描点 ${nPts}/5` : `${nPts}/5`, fs.fitP >= 1 ? C.green : C.blue],
      ]
  } else {
    liveItems = [
      ['a–F 图像', `k = ${AN_F.fit.k.toFixed(3)}（偏差 ${fmtPct(AN_F.relPct)}）✓`, C.green],
      ['a–1/m 图像', `k = ${AN_M.fit.k.toFixed(4)}（偏差 ${fmtPct(AN_M.relPct)}）✓`, C.green],
      ['结论', t >= S3_ERR_T[3] ? 'F = ma ✓' : `易错 ${S3_ERR_T.filter((x) => t >= x).length}/3`, t >= S3_ERR_T[3] ? C.green : C.orange],
    ]
  }

  let liveItemsClean
  if (step === 0) {
    const info = step0Info(t)
    const b = balanceOf(info.pad)
    const pushingNow = info.idx >= 0 && !info.done
    const vc = info.verdict === 'uniform' ? C.green : info.verdict ? C.red : C.orange
    liveItemsClean = [
      ['垫块 h', `${info.pad} cm`, C.blue],
      ['tanθ', b.tan.toFixed(4), info.verdict === 'uniform' ? C.green : info.idx >= 0 ? C.blue : C.gray],
      ['判定', info.idx < 0 ? '待检验' : pushingNow ? '打点中…' : info.verdict === 'uniform' ? '匀速平衡 ✓' : info.verdict === 'decel' ? '减速 ✗' : '加速 ✗', vc],
      ['合格垫块', info.verdict === 'uniform' ? 'h = 5 cm ✓' : '0/7/5 cm', info.verdict === 'uniform' ? C.green : C.gray],
    ]
  } else if (step === 1 || step === 2) {
    const isF = step === 1
    const segs = isF ? S1_SEG : S2_SEG
    const trials = isF ? TF : TM
    const ri = stepRelInfo(t, segs, -1)
    const fs = fillState(t)
    const tr = trials.find((r) => r.condId === segs[Math.max(0, ri.idx)].cond)
    const aShown = ri.done || fs.filling
    const nDemo = (t >= segs[0].t0 + REL_ANIM ? 1 : 0) + (t >= segs[1].t0 + REL_ANIM ? 1 : 0)
    const nPts = fs.filling ? Math.min(5, 2 + Math.floor(fs.pf * 3 + 1e-9)) : nDemo
    const fitK = isF ? AN_F.fit.k.toFixed(3) : AN_M.fit.k.toFixed(4)
    liveItemsClean = [
      isF ? ['拉力 F', `${tr.F.toFixed(3)} N · ${tr.MhangG} g`, C.orange] : ['小车 m', `${tr.mG} g`, C.blue],
      ['测得 a', aShown ? `${tr.aTape.toFixed(3)} m/s²` : ri.idx >= 0 ? '打点中…' : '—', C.purple],
      ['描点', nPts >= 5 ? '5/5 ✓' : `${nPts}/5 组`, nPts >= 5 ? C.green : C.blue],
      ['拟合 k', fs.fitP >= 1 ? `${fitK} ✓` : fs.fitP > 0 ? '拟合中…' : '—', fs.fitP >= 1 ? C.green : C.blue],
    ]
  } else {
    const errCnt = S3_ERR_T.filter((x) => t >= x).length
    liveItemsClean = [
      ['a–F 斜率', `${AN_F.fit.k.toFixed(3)} ✓ 4.0%`, C.green],
      ['a–1/m 斜率', `${AN_M.fit.k.toFixed(4)} ✓ 3.2%`, C.green],
      ['易错辨析', errCnt >= 3 ? '3/3 条 ✓' : `${errCnt}/3 条`, errCnt >= 3 ? C.green : C.orange],
      ['结论', t >= S3_ERR_T[3] ? 'F = ma ✓' : '待完成', t >= S3_ERR_T[3] ? C.green : C.orange],
    ]
  }

  const footNote = compact
    ? '口径：L 1.00 m、μ 0.050 → 垫 5.0 cm；a = Mg/(m+M)；a–F k = 1.601（偏差 4.0%）；a–1/m k = 0.0949（偏差 3.2%）'
    : '口径：木板长 L = 1.00 m，μ = 0.050；平衡摩擦力 tanθ = μ ↔ 垫块 5.0 cm（θ = 2.87°）；平衡后 a = Mg/(m+M)，绳拉力 T = mMg/(m+M) < Mg，用 F = Mg 近似（M/m ≤ 0.05，偏差 ≤ 4.8%）；系列 ① m = 600 g，槽码盘 10 g + 槽码 0–4 个×5 g（F = 0.098–0.294 N）；系列 ② 槽码 10 g（F = 0.098 N），m = 250–600 g；纸带 50 Hz、每 5 点 1 计数点（T = 0.1 s）、6 段逐差法 a = [(s₄+s₅+s₆)−(s₁+s₂+s₃)]/(9T²)，读数到 0.1 mm；过原点最小二乘拟合，斜率偏差 ≤ 5% 通过。'
  const title = '验证牛顿第二定律'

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
        <NbNewtonLab key={labKey} />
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
        <div className="dm-demo" style={{ ...styles.demoPane, ...(cleanLandscape ? styles.demoPaneClean : null), ...(compact && portrait ? styles.demoPaneStack : null) }}>
          {compact && !cleanLandscape && (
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
            <canvas ref={canvasRef} style={{ ...styles.canvasAbs, ...(cleanLandscape ? styles.canvasAbsClean : null) }} />
          </div>
        </div>

        <aside className="scene-side" data-mp-keep="1" style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
          <div style={{ ...styles.sideScroll, ...(cleanLandscape ? styles.sideScrollClean : null) }}>
            <div style={{ ...styles.panelHead, ...(cleanLandscape ? styles.panelHeadClean : null) }}>
              <div>
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 14 } : null), ...(cleanLandscape ? styles.panelTitleClean : null) }}>{compact ? '验证牛顿第二定律' : '⚙️ 验证牛顿第二定律'}</div>
                {!cleanLandscape && <div style={styles.panelSub}>{compact ? '打点计时器 · 纸带 · 控制变量 · F = ma' : '长木板 + 定滑轮 + 打点计时器 + 小车 + 槽码盘 · 控制变量法'}</div>}
              </div>
              <span style={{ ...styles.badge, ...(cleanLandscape ? styles.badgeClean : null) }}>{cleanLandscape ? '高一' : '高一必修一'}</span>
            </div>

            {(!compact || cleanLandscape) && (
              <div style={cleanLandscape ? { ...styles.stepRow, ...styles.stepRowClean } : styles.stepRow}>
                {STEPS.map((item, i) => (
                  <button key={item.short} type="button" data-step={i} style={i === step ? { ...styles.stepOn, ...(cleanLandscape ? styles.stepOnClean : null) } : { ...styles.stepBtn, ...(cleanLandscape ? styles.stepBtnClean : null) }} onClick={() => chooseStep(i)}>
                    {item.short}
                  </button>
                ))}
              </div>
            )}

            <div data-live-card="1" style={{ ...styles.liveCard, ...(compact && !cleanLandscape ? styles.liveCardCompact : null), ...(cleanLandscape ? styles.liveCardClean4 : null) }}>
              {(cleanLandscape ? liveItemsClean : liveItems).map(([k, v, color]) => (
                <div key={k} style={styles.liveItem}>
                  <span style={cleanLandscape ? { fontSize: 10.0, color: '#78909C' } : null}>{k}</span>
                  <b style={{ color, fontWeight: 800, fontSize: cleanLandscape ? 10.8 : compact ? 9.2 : 11, whiteSpace: compact ? 'nowrap' : 'normal', overflow: 'hidden', textOverflow: 'ellipsis', lineHeight: cleanLandscape ? 1.3 : 1.35 }}>{v}</b>
                </div>
              ))}
            </div>

            {cleanLandscape && (
              <button
                type="button"
                style={{ ...styles.primary, ...styles.primaryClean, ...(running ? styles.busy : null) }}
                disabled={running}
                onClick={primaryFn}
              >
                {cleanPrimaryLabel}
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
  canvasAbs: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 12, background: '#EEF3F8', touchAction: 'none' },
  canvasAbsClean: { borderRadius: 0, background: '#EEF3F8' },
  railRow: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 6, flex: '0 0 auto' },
  side: {
    width: 350, flex: '0 0 350px', minHeight: 0, background: '#fff', borderLeft: '1px solid #DDE5ED',
    boxShadow: '-6px 0 18px rgba(38,50,56,0.04)', display: 'flex', flexDirection: 'column',
  },
  sideCompact: { width: 240, flex: '0 0 240px' },
  sideStack: { width: '100%', flex: '1 1 auto', maxHeight: 'none', minHeight: 0, borderLeft: 'none', borderTop: '1px solid #DDE5ED', boxShadow: '0 -6px 18px rgba(38,50,56,0.10)' },
  sideScroll: { flex: '1 1 auto', minHeight: 0, overflowY: 'auto', padding: '12px 14px 10px', boxSizing: 'border-box' },
  sideScrollClean: { padding: '9px 11px 6px' },
  sideFooter: { flex: '0 0 auto', padding: '8px 14px 12px', borderTop: '1px solid #EEF2F6', background: '#fff' },
  panelHead: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 10 },
  panelHeadClean: { alignItems: 'center', marginBottom: 6 },
  panelTitle: { fontSize: 15, fontWeight: 800, color: '#263238' },
  panelTitleClean: { fontSize: 15, lineHeight: 1.25, whiteSpace: 'nowrap' },
  panelSub: { fontSize: 11, color: '#78909C', marginTop: 3 },
  badge: { fontSize: 10, color: '#1565C0', background: '#E3F2FD', borderRadius: 999, padding: '3px 8px', whiteSpace: 'nowrap' },
  badgeClean: { fontSize: 10, padding: '3px 8px', flex: '0 0 auto' },
  stepRow: { display: 'flex', gap: 5, marginBottom: 10, flexWrap: 'wrap' },
  stepRowClean: { display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 5, marginBottom: 7 },
  stepBtn: { flex: '1 1 21%', border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 7, padding: '7px 2px', fontSize: 9.8, cursor: 'pointer', whiteSpace: 'nowrap' },
  stepOn: { flex: '1 1 21%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 7, padding: '7px 2px', fontSize: 9.8, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' },
  stepBtnClean: { flex: 'none', minWidth: 0, width: '100%', boxSizing: 'border-box', padding: '8px 2px', fontSize: 10.8, lineHeight: '16px', minHeight: 34, borderRadius: 8, overflow: 'hidden' },
  stepOnClean: { flex: 'none', minWidth: 0, width: '100%', boxSizing: 'border-box', padding: '8px 2px', fontSize: 10.8, lineHeight: '16px', minHeight: 34, borderRadius: 8, overflow: 'hidden' },
  section: { borderTop: '1px solid #EEF2F6', padding: '6px 0 5px' },
  sectionTitle: { fontSize: 11, fontWeight: 800, letterSpacing: 0.4, marginBottom: 4 },
  sectionBody: { fontSize: 11.5, lineHeight: 1.65, color: '#455A64', whiteSpace: 'pre-wrap' },
  ol: { margin: 0, paddingLeft: 17 },
  ul: { margin: 0, paddingLeft: 16 },
  liveCard: { display: 'grid', gridTemplateColumns: '1fr 1fr 1.1fr', gap: 6, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '7px 9px', marginTop: 4 },
  liveCardCompact: { gridTemplateColumns: '1fr 1fr 1.05fr' },
  liveCardClean4: { gridTemplateColumns: 'repeat(2, minmax(0,1fr))', padding: '7px 7px', gap: 4, marginTop: 0, marginBottom: 7 },
  liveItem: { display: 'flex', flexDirection: 'column', gap: 2, fontSize: 10, color: '#78909C', minWidth: 0 },
  railBtn: { border: '1px solid #CFD8DC', background: 'rgba(255,255,255,0.92)', color: '#546E7A', borderRadius: 999, padding: '5px 10px', fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 1px 4px rgba(38,50,56,0.08)' },
  railOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 700 },
  railGo: { border: '1px solid #FB8C00', background: 'rgba(255,243,224,0.95)', color: '#E65100', fontWeight: 700 },
  primary: { width: '100%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8, padding: '10px 8px', fontSize: 13, fontWeight: 700, cursor: 'pointer' },
  primaryClean: { padding: '8px 6px', fontSize: 11.5, lineHeight: '1.3', borderRadius: 9, boxSizing: 'border-box' },
  busy: { opacity: 0.62, cursor: 'default' },
  footNote: { marginTop: 6, fontSize: 10, color: '#90A4AE', textAlign: 'center' },
}