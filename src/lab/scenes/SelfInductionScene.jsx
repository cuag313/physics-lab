import React, { useRef, useEffect, useState, useCallback } from 'react'
import { flushSync } from 'react-dom'
import SceneShell from '../ui/SceneShell'
import RichText from '../ui/RichText'
import { useStageLayout } from '../utils/stageLayout'
import {
  SI, I_ON, I_L0, Lof, tauOn, tauOff, tauCoil, coilIL,
  onI, onEmf, offI, onBright, lampP, brightOf, coilEnergy,
  mutualMake, mutualBreak, primaryI, xl, secU, secBright,
  EM2_PEAK, M, L2, TAU1, fmtTau, fmtI, fmtV, fmtH,
} from './selfInductionModel.js'
import {
  SIF, SLOT, T2_KEYS, drawBench,
  accumSolid, drawAccum, lampSolid, drawLamp, swSolid, drawSwitch,
  coilSolid, drawCoil, transSolid, drawTransformer,
  wirePath, flowDots, symBatteryV, symSwitchH, symCoilV, symCoilStd, symLamp, symTransformerPair, postMark, TX_DX_L, TX_DX_R,
  rr, txt, MONO, EFC, efLayout, efStage, efGeom,
  drawSpace, drawCard, drawPill, drawTable, drawBanner, drawArrow,
  drawTrace, drawGhost, drawJunction, hexA,
} from './selfInductionRig.js'

/**
 * SelfInductionScene — 自感与互感 · 电学第 18 项（高中电磁学第 5 项）
 *
 *   Tab1 📊 实验演示（暗场四步）：
 *     ① 通电自感：L 与灯串联，合闸后 I = (U/R)(1 − e^(−t/τ))，ε_L = −U·e^(−t/τ)，灯慢慢变亮
 *     ② 断电自感：L 与灯并联，稳态线圈里 3 A，断开后这 3 A 只能挤过灯泡 → 闪亮一下再熄灭
 *     ③ 自感系数 L：插铁芯 L 由 6 H 变 18 H、τ 三倍；匝数加倍 L 变 4 倍（L = μN²S/l）
 *     ④ 互感：原线圈通断，副线圈 ε₂ = M·dI₁/dt（峰值 10.8 V），可拆变压器 U₂/U₁ = n₂/n₁
 *
 *   Tab2 🔧 自己动手（1:1 实物台，四阶段）：
 *     ① 组装 6 件：6 V 蓄电池 / 单刀开关 / 灯 A / 灯 B / 自感线圈（可插铁芯）/ 可拆变压器
 *     ② 通电自感：灯 A（串 2 Ω）立刻亮，灯 B（串线圈）慢慢亮 → τ = L/R_B
 *     ③ 断电自感：L ∥ 灯，合闸等线圈电流升到 3 A，断开看灯闪亮 → τ′ = L/R_灯
 *     ④ 互感：可拆变压器原边通断，副边灯一闪 → ε₂ = M·dI₁/dt
 *
 *   物理口径唯一来源：selfInductionModel.js（U = 6 V、灯 18 Ω/2 W、L = 6/18 H、M = 1.44 H）。
 */

const f2 = (v) => v.toFixed(2)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

/* ==================== 时间轴 ==================== */
const DUR = [10.4, 10.8, 8.6, 9.8]

const TOP_TITLE = [
  '① 通电自感：ε_L = −L·dI/dt 阻碍电流增大，灯 B 慢慢变亮',
  '② 断电自感：电源一断，L 里的电流挤过灯泡，灯闪亮一下再熄灭',
  '③ 自感系数 L：插铁芯、多绕几匝，L 变大，τ = L/R 变长',
  '④ 互感：原线圈电流一变，副线圈立刻产生 ε₂ = M·dI₁/dt',
]
const STEPS = [{ short: '① 通电自感' }, { short: '② 断电自感' }, { short: '③ 自感系数' }, { short: '④ 互感' }]

const STEP_CANVAS = [
  '线圈里的电流不能突变：ε_L 跟电源「顶着干」，灯 B 比灯 A 慢一步亮起来',
  '开关一断，电源走了，L 里那 3 A 电流不肯停，只能挤过灯泡 —— 灯猛地亮一下',
  '同一只线圈：插铁芯 L 从 6 H 变 18 H，τ 从 0.30 s 变 0.90 s；匝数加倍 L 变 4 倍',
  '两个线圈套在同一个铁芯上，磁通量把能量从原边送到副边 —— 这就是变压器',
]

/* ==================== 六栏 ==================== */
const LESSON = {
  purpose: '理解**自感现象**与**自感系数 L**，会算 **τ = L/R**、**ε_L = −L·ΔI/Δt**；理解**互感**与变压器 **U₂/U₁ = n₂/n₁**。',
  principle: [
    '**① 通电自感**：线圈中电流增大 ⇒ 磁通量增大 ⇒ ε_L = −L·dI/dt **阻碍增大**，灯慢慢变亮，I = (U/R)(1 − e^(−t/τ))。',
    '**② 断电自感**：电流减小 ⇒ ε_L **维持原电流**；L 与灯并联时，L 的电流只能经灯流过，灯**闪一下**就灭。',
    '**③ 自感系数**：L = μN²S/l，匝数越多、截面积越大、插铁芯（μ 大），L 越大；τ = L/R。',
    '**④ 互感**：一个线圈的电流变化，在另一个线圈里激起 ε₂ = M·dI₁/dt；变压器 U₁/U₂ = n₁/n₂，**通直流、阻交流**（X_L = 2πfL）。',
  ].join('\n'),
  apparatus:
    'Tab1：6 V 电源、开关、自感线圈 L、小灯泡、可拆变压器。Tab2：**6 V 蓄电池**（三格 2 V）、单刀开关（NB 实拍底座 76×53 mm + 矢量刀身）、**小灯泡 2 只**（6 V / 2 W，底板 64×30 mm）、**自感线圈**（Ø46×95 mm，NB 实拍件，铁芯钢棒从上口插入）、**可拆变压器**（130×130 mm，NB 实拍件，原 200 匝 / 副 400 匝）。',
  steps: [
    [
      '看清电路：电源、开关、线圈 L、小灯泡是**串联**的。',
      '合闸，盯住灯：它不是一下亮，而是**由暗到亮**。',
      '同时看自感电动势 ε_L：合闸瞬间最大（−6 V），随后按 e^(−t/τ) 回到 0。',
    ],
    [
      '先把开关合上，等线圈电流升到 **3 A**（灯正常亮着）。',
      '断开开关：电源没了，灯却**猛亮一下**再慢慢熄灭。',
      '原因是 L 的电流不能突变，只能经灯泡释放，W = ½LI²。',
    ],
    [
      '先不插铁芯：L = 6 H，τ = L/R = **0.30 s**。',
      '插入铁芯：L = 18 H，τ 变 3 倍 = **0.90 s**，灯亮得更慢。',
      '再想匝数：N 加倍，L 变 **4 倍**（L ∝ N²）。',
    ],
    [
      '把两只线圈套在同一个铁芯上（可拆变压器）。',
      '原线圈通、断，副线圈的灯就闪一下 —— 靠的是**互感**。',
      '原、副线圈匝数比 200 : 400，副边电压是原边的 **2 倍**。',
    ],
  ],
  notes: [
    [
      '⚠ 线圈的**直流电阻很小**（本课按 2 Ω），通电自感支路必须串灯限流。',
      '⚠ 自感电动势方向总是**阻碍电流变化**，不是「阻止」，电流照样会变。',
    ],
    [
      '⚠ 断电瞬间灯两端电压可达 **54 V**（I₀R = 3 A × 18 Ω），远超电源 6 V。',
      '⚠ 断电自感的闪亮只持续零点几秒，观察要盯紧。',
    ],
    [
      '⚠ 铁芯必须**插到底**，插一半 L 不稳定。',
      '⚠ τ 由 L 和 R 共同决定，只说 L 大还不能判断快慢。',
    ],
    [
      '⚠ 互感只在电流**变化**时发生；原边通稳定直流，副边没有电动势。',
      '⚠ 变压器不能变直流电压 —— 这就是「通直流、阻交流」。',
    ],
  ],
  conclusion: [
    '通电自感：ε_L 阻碍电流增大，I 按 e^(−t/τ) 升到 U/R，τ = L/R。',
    '断电自感：L 维持原电流给灯供电，峰值功率 81 倍额定，灯闪亮一下。',
    'L 由线圈本身决定：插铁芯 L 变 3 倍，匝数加倍 L 变 4 倍。',
    '互感：ε₂ = M·dI₁/dt = 10.8 V；变压器 U₂ = U₁·n₂/n₁ = 12 V。',
  ],
  primaryIdle: [
    '▶ 演示：合闸看灯慢慢变亮',
    '▶ 演示：断开看灯闪亮',
    '▶ 演示：插铁芯比较 τ',
    '▶ 演示：原边通断，副边闪亮',
  ],
  primaryDone: [
    '↺ 再演示：通电自感',
    '↺ 再演示：断电自感',
    '↺ 再演示：自感系数',
    '↺ 再演示：互感',
  ],
}

const FOOT_FULL = `U = ${SI.U.toFixed(1)} V；灯 ${SI.R_LAMP} Ω / ${SI.P_LAMP} W；L = ${SI.L_AIR} / ${SI.L_IRON} H；原 ${SI.N1} 匝 / 副 ${SI.N2} 匝；τ = L/R。`
const FOOT_COMPACT = 'ε = −L·ΔI/Δt · τ = L/R · U₂/U₁ = n₂/n₁'
const TAB1 = '📊 实验演示'
const TAB2 = '🔧 自己动手'
const RIGHT_TIP = '人教版选择性必修二 · 第二章 第 4 节 互感和自感'

/* ==================== 音效 ==================== */
let _ac = null
function ding(kind = 'ok') {
  try {
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return
    if (!_ac) _ac = new AC()
    const ac = _ac
    if (ac.state === 'suspended') ac.resume()
    const t0 = ac.currentTime
    const o = ac.createOscillator()
    const g2 = ac.createGain()
    o.type = 'sine'
    o.frequency.setValueAtTime(kind === 'warn' ? 320 : 660, t0)
    o.frequency.exponentialRampToValueAtTime(kind === 'warn' ? 200 : 980, t0 + 0.08)
    g2.gain.setValueAtTime(0.0001, t0)
    g2.gain.exponentialRampToValueAtTime(0.05, t0 + 0.02)
    g2.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16)
    o.connect(g2)
    g2.connect(ac.destination)
    o.start(t0)
    o.stop(t0 + 0.18)
  } catch (e) { /* 静音环境忽略 */ }
}

/* ==================== 布局小件 ==================== */
function fitSize(ctx, text, maxW, fs, weight = 900) {
  let f = fs
  ctx.save()
  while (f > 7.4) {
    ctx.font = `${weight} ${f}px "Microsoft YaHei","PingFang SC",sans-serif`
    if (ctx.measureText(text).width <= maxW) break
    f -= 0.4
  }
  ctx.restore()
  return f
}

/** 以 (x,y) 为中心把符号放大 s 倍（同一课里符号大小随画幅自适应） */
function scaled(ctx, x, y, s, fn) {
  if (s <= 1.001) {
    fn()
    return
  }
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(s, s)
  ctx.translate(-x, -y)
  fn()
  ctx.restore()
}

function drawTopHead(ctx, L, st, sub) {
  const title = TOP_TITLE[st.step]
  const fs = fitSize(ctx, title, L.W - 56, 12.6)
  txt(ctx, title, L.left + 26, L.top + 22, { color: EFC.ink, fs, weight: 900 })
  if (sub) {
    txt(ctx, STEPS[st.step].short, L.left + 26, L.top + 40, { color: EFC.amber, fs: 9.4, weight: 800 })
    const sfs = fitSize(ctx, sub, L.W - 170, 9.2, 700)
    txt(ctx, sub, L.left + 26 + 66, L.top + 40, { color: 'rgba(198,218,240,0.72)', fs: sfs, weight: 700 })
  }
}

function drawNarration(ctx, L, st) {
  const text = STEP_CANVAS[st.step].replace(/\*\*/g, '')
  const maxW = L.W - 92
  const fs = fitSize(ctx, text, maxW, 9.8, 700)
  ctx.save()
  ctx.font = `700 ${fs}px "Microsoft YaHei","PingFang SC",sans-serif`
  const tw = Math.min(maxW, ctx.measureText(text).width + 30)
  const cy = L.bottom - 15
  ctx.fillStyle = 'rgba(9,17,29,0.86)'
  rr(ctx, -tw / 2, cy - 11, tw, 22, 11)
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,170,215,0.28)'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.restore()
  txt(ctx, text, 0, cy + 0.5, { color: 'rgba(232,242,252,0.94)', fs, align: 'center', weight: 700 })
}

/* 极简折线图（自己画，用于叠多条曲线） */
function miniPlot(ctx, x, y, w, h, series, { title = '', tMax = 3, yMax = 1, unit = '' } = {}) {
  const legends = series.filter((s) => s.label)
  drawCard(ctx, x, y, w, h, { title, accent: EFC.cyan, fs: 8.4 })
  const padL = 28
  const padR = 9
  const padT = 16 + 11 * legends.length
  const padB = 16
  const ix = x + padL
  const iy = y + padT
  const iw = Math.max(10, w - padL - padR)
  const ih = Math.max(10, h - padT - padB)
  ctx.save()
  ctx.strokeStyle = 'rgba(140,175,210,0.14)'
  ctx.lineWidth = 0.8
  for (let i = 0; i <= 4; i += 1) {
    const yy = iy + (ih * i) / 4
    ctx.beginPath()
    ctx.moveTo(ix, yy)
    ctx.lineTo(ix + iw, yy)
    ctx.stroke()
  }
  ctx.strokeStyle = 'rgba(160,195,230,0.42)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(ix, iy)
  ctx.lineTo(ix, iy + ih)
  ctx.lineTo(ix + iw, iy + ih)
  ctx.stroke()
  ctx.restore()
  txt(ctx, `${yMax}`, ix - 4, iy + 2, { color: 'rgba(170,195,220,0.6)', fs: 6.4, weight: 700, align: 'right', font: MONO })
  txt(ctx, '0', ix - 4, iy + ih, { color: 'rgba(170,195,220,0.6)', fs: 6.4, weight: 700, align: 'right', font: MONO })
  txt(ctx, `${tMax} s`, ix + iw, iy + ih + 8, { color: 'rgba(170,195,220,0.6)', fs: 6.4, weight: 700, align: 'right', font: MONO })
  if (unit) txt(ctx, unit, x + w - 8, iy + 2, { color: 'rgba(170,195,220,0.6)', fs: 6.4, weight: 700, align: 'right' })
  for (const s of series) {
    const X = (t) => ix + (Math.min(t, tMax) / tMax) * iw
    const Y = (v) => iy + ih - (Math.max(0, Math.min(v, yMax)) / yMax) * ih
    ctx.save()
    ctx.beginPath()
    ctx.rect(ix, iy - 1, iw, ih + 2)
    ctx.clip()
    ctx.beginPath()
    s.pts.forEach(([t, v], i) => {
      const px = X(t)
      const py = Y(v)
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    })
    ctx.strokeStyle = s.color
    ctx.lineWidth = s.w || 1.8
    if (s.dash) ctx.setLineDash([4, 3])
    ctx.lineJoin = 'round'
    ctx.stroke()
    ctx.restore()
  }
  legends.forEach((s, i) => {
    txt(ctx, s.label, x + 12, y + 22 + i * 11, { color: s.color, fs: 7.2, weight: 800 })
  })
}

/* ==================== 状态推演 ==================== */
function stateOf(step, t, st) {
  const man = st.man || {}
  const iron = man.iron != null ? man.iron : false
  const L = Lof(iron)
  const n2 = man.n2 || SI.N2

  if (step === 0) {
    const t0 = 1.2
    const on = t >= t0
    const tau = tauOn(L)
    const tms = on ? Math.min(t - t0, 6 * tau) : 0
    const I = on ? onI(tms, L) : 0
    return {
      iron, L, n2, on, tms, tau, I, emf: on ? onEmf(tms, L) : 0,
      bright: on ? onBright(tms, L) : 0,
      settled: on && tms >= 5 * tau,
    }
  }
  if (step === 1) {
    const tClose = 0.6
    const tOpen = 3.4
    if (t < tOpen) {
      const tms = Math.max(0, t - tClose)
      return {
        iron, L, n2, phase: 'charge', tms, tau: tauOn(L), tauOff: tauOff(L),
        IL: coilIL(tms, L), bright: brightOf(lampP(SI.U / SI.R_LAMP)),
      }
    }
    const tms = Math.min(t - tOpen, 6 * tauOff(L))
    const I0 = coilIL(tOpen - tClose, L)
    const Il = offI(tms, L, I0)
    return {
      iron, L, n2, phase: 'off', tms, tau: tauOn(L), tauOff: tauOff(L),
      IL: Il, bright: brightOf(lampP(Il)), I0,
      peak: lampP(I0) / SI.P_LAMP, energy: coilEnergy(L, I0),
    }
  }
  if (step === 2) {
    return { iron, L, n2, tau: tauOn(L), tauOff: tauOff(L), tauCoil: tauCoil(L) }
  }
  /* step 3 互感 */
  const t0 = 1.0
  const t1 = 3.4
  if (t < t1) {
    const tms = Math.max(0, t - t0)
    const e2 = t >= t0 ? mutualMake(tms) : 0
    return {
      iron, L, n2, phase: 'make', tms, tau: TAU1,
      I1: t >= t0 ? primaryI(tms, true) : 0, e2, secB: secBright(e2),
    }
  }
  const tms = Math.min(t - t1, 6 * TAU1)
  const e2 = mutualBreak(tms)
  return {
    iron, L, n2, phase: 'break', tms, tau: TAU1,
    I1: primaryI(tms, false), e2, secB: secBright(e2),
  }
}

/* ==================== 画布分区 ==================== */
/**
 * 三段式：上段电路（通栏宽画幅）+ 下段数据带（左表右图）。
 * 这样 660×828 的逻辑画布既不空、电路也不会被挤成细长条。
 */
function frameOf(W, H) {
  const L = efLayout(W, H)
  const stage = efStage(L, { top: 64, bot: 44, pad: 14 })
  const ax0 = stage.x0 + 14
  const ax1 = stage.x1 - 14
  const ay0 = stage.top + 14
  const ay1 = stage.bot - 4
  const avail = ay1 - ay0
  const availW = ax1 - ax0
  const cH = Math.max(180, Math.min(avail * 0.52, 360))
  const bandY = ay0 + cH + 16
  const bandH = Math.max(96, ay1 - bandY)
  const tableW = Math.max(150, Math.min(availW * 0.44, 258))
  return {
    L, stage, ax0, ax1, ay0, ay1, avail, availW, cH, bandY, bandH,
    table: { x: ax0, y: bandY, w: tableW, h: bandH },
    plot: { x: ax0 + tableW + 12, y: bandY, w: availW - tableW - 12, h: bandH },
  }
}

/* ==================== ① 通电自感 ==================== */
function drawStageOn(ctx, W, H, st, ui) {
  drawSpace(ctx, W, H)
  const { L, ax0, ax1, ay0, table, plot, cH } = frameOf(W, H)
  drawTopHead(ctx, L, st, 'ε_L = −L·dI/dt　·　I = (U/R)(1 − e^(−t/τ))　·　τ = L/R')

  const xa = ax0 + 44
  const xb = ax1 - 74          // 标准电感符号的半圆朝右鼓，右侧留出半圆的宽度
  const yT = ay0 + 34
  const yB = ay0 + cH
  const yMid = (yT + yB) / 2
  const sx = xa + (xb - xa) * 0.26
  const lx = xa + (xb - xa) * 0.6
  const cLen = Math.max(90, Math.min(150, cH * 0.42))
  const cTop = yMid - cLen / 2 + 2
  const cBot = cTop + cLen
  const on = ui.on ? clamp(ui.I / I_ON, 0, 1) : 0

  const segs = [
    [[xa, yMid - 17], [xa, yT], [sx - 23, yT]],
    [[sx + 23, yT], [xb, yT], [xb, cTop]],
    [[xb, cBot], [xb, yB], [lx + 13, yB]],
    [[lx - 13, yB], [xa, yB], [xa, yMid + 17]],
  ]
  for (const s of segs) wirePath(ctx, s, { on })
  for (const s of segs) flowDots(ctx, s, { phase: st.t * 0.55, on, gap: 30 })

  symBatteryV(ctx, xa, yMid, { U: SI.U, on: 1 })
  symSwitchH(ctx, sx, yT, { closed: ui.on })
  symCoilStd(ctx, xb, cTop, cBot, { loops: 4, core: ui.iron ? 1 : 0, on })
  symLamp(ctx, lx, yB, { bright: ui.bright })

  txt(ctx, '开关 K', sx - 26, yT - 15, { color: SIF.sub, fs: 8, weight: 800, align: 'right' })
  txt(ctx, '灯 B', lx, yB - 20, { color: SIF.sub, fs: 8, weight: 800, align: 'center' })
  txt(ctx, 'L', xb - 8, cTop + 2, { color: hexA(SIF.i, 0.95), fs: 9, weight: 900, font: MONO, align: 'right' })

  /* 自感电动势：线圈里电流向下，ε_L 向上顶 */
  const mag = Math.abs(ui.emf) / SI.U
  if (ui.on && mag > 0.02) {
    drawArrow(ctx, xb - 17, cBot - 4, xb - 17, cBot - 4 - 34 * Math.min(1, mag), SIF.u, 1.8, { head: 6, alpha: 0.35 + 0.65 * mag })
    txt(ctx, 'ε_L', xb - 30, cBot - 2, { color: SIF.u, fs: 8, weight: 900, font: MONO })
  }

  /* 读数写在回路内部上方（空处），不压线不压表 */
  const ry = yT + 26
  txt(ctx, `L = ${fmtH(ui.L)}　${ui.iron ? '已插铁芯' : '无铁芯'}`, xa + 22, ry, {
    color: ui.iron ? SIF.flux : 'rgba(206,222,238,0.92)', fs: 10, weight: 900,
  })
  txt(ctx, `I = ${fmtI(ui.I)}　ε_L = ${f2(ui.emf)} V　灯 ${(ui.bright).toFixed(2)} 倍额定`, xa + 22, ry + 20, {
    color: SIF.i, fs: 9, weight: 800, font: MONO,
  })

  /* 下段：表 + I–t */
  const rows = [0, 1, 2, 5].map((k) => [
    k === 0 ? '0' : `${k}τ`,
    f2(onI(k * ui.tau, ui.L)),
    f2(onEmf(k * ui.tau, ui.L)),
  ])
  drawTable(ctx, table.x, table.y, table.w, ['t', 'I/A', 'ε_L/V'], rows, {
    accent: SIF.u, foot: `τ = L/R_B = ${fmtTau(ui.tau)}`,
  })
  const nY = table.y + 22 + 15 * rows.length + 26 + 18
  txt(ctx, 'τ = L/R_B 是电流升到 63.2% 的时间', table.x + 9, nY, { color: 'rgba(210,228,244,0.82)', fs: 7.8, weight: 700 })
  txt(ctx, '5τ 后电流趋稳 0.30 A，灯 0.81 倍额定', table.x + 9, nY + 15, { color: 'rgba(210,228,244,0.82)', fs: 7.8, weight: 700 })
  txt(ctx, 'ε_L 越衰减，dI/dt 越小 → 灯亮得越慢', table.x + 9, nY + 30, { color: SIF.u, fs: 7.8, weight: 800 })
  const pts = []
  const tMax = 5 * ui.tau
  for (let k = 0; k <= 48; k += 1) {
    const tms = (tMax * k) / 48
    if (tms > ui.tms + 1e-6) break
    pts.push([tms, onI(tms, ui.L) * 1000])
  }
  drawTrace(ctx, plot.x, plot.y, plot.w, plot.h, {
    title: 'I – t（通电，mA）', unit: 'mA', color: SIF.i,
    pts, tMax, yMax: I_ON * 1000 * 1.1, curT: ui.on ? ui.tms : null,
    markers: [{ t: ui.tau, label: 'τ' }, { t: 2 * ui.tau, label: '2τ' }],
  })
  drawNarration(ctx, L, st)
}

/* ==================== ② 断电自感 ==================== */
function drawStageOff(ctx, W, H, st, ui) {
  drawSpace(ctx, W, H)
  const { L, ax0, ax1, ay0, table, plot, cH } = frameOf(W, H)
  drawTopHead(ctx, L, st, 'L 与灯并联：ε_L 维持原电流　·　I = I₀e^(−t/τ′)，τ′ = L/R_灯')

  const xa = ax0 + 44
  const xb = ax1 - 52
  const yT = ay0 + 34
  const yB = ay0 + cH
  const yMid = (yT + yB) / 2
  const sx = xa + (xb - xa) * 0.24
  const xm = xa + (xb - xa) * 0.56
  const cLen = Math.max(90, Math.min(150, cH * 0.42))
  const cTop = yMid - cLen / 2
  const cBot = cTop + cLen
  const offPhase = ui.phase === 'off'
  const nSupply = offPhase ? 0 : clamp(ui.IL / I_L0, 0, 1)
  const nLoop = offPhase ? clamp(ui.IL / Math.max(1e-6, ui.I0), 0, 1) : 0
  const lampBright = offPhase ? brightOf(lampP(ui.IL)) : brightOf(lampP(SI.U / SI.R_LAMP))

  const supply = [
    [[xa, yMid - 17], [xa, yT], [sx - 23, yT]],
    [[sx + 23, yT], [xb, yT], [xb, yMid - 13]],
    [[xb, yMid + 13], [xb, yB], [xa, yB], [xa, yMid + 17]],
  ]
  for (const s of supply) wirePath(ctx, s, { on: nSupply })
  if (nSupply > 0.03) for (const s of supply) flowDots(ctx, s, { phase: st.t * 0.5, on: nSupply, gap: 28 })

  wirePath(ctx, [[xm, yT], [xm, cTop]], { on: nSupply })
  wirePath(ctx, [[xm, cBot], [xm, yB]], { on: nSupply })
  /* 并联节点：线圈支路接在上下导线上 */
  drawJunction(ctx, xm, yT, offPhase ? SIF.i : 'rgba(158,182,206,0.92)')
  drawJunction(ctx, xm, yB, offPhase ? SIF.i : 'rgba(158,182,206,0.92)')

  symBatteryV(ctx, xa, yMid, { U: SI.U, on: offPhase ? 0.45 : 1 })
  symSwitchH(ctx, sx, yT, { closed: !offPhase })
  symCoilStd(ctx, xm, cTop, cBot, { loops: 4, core: ui.iron ? 1 : 0, on: offPhase ? nLoop : nSupply })
  symLamp(ctx, xb, yMid, { bright: lampBright })

  txt(ctx, '开关 K', sx - 26, yT - 15, { color: SIF.sub, fs: 8, weight: 800, align: 'right' })
  txt(ctx, '灯（与 L 并联）', xb - 24, yMid + 3, { color: SIF.sub, fs: 8, weight: 800, align: 'right' })
  txt(ctx, 'L', xm + 26, cTop - 2, { color: hexA(SIF.i, 0.95), fs: 9, weight: 900, font: MONO })

  if (offPhase) {
    const lp = [[xm, cTop], [xm, yT], [xb, yT], [xb, yMid - 10]]
    const lp2 = [[xb, yMid + 10], [xb, yB], [xm, yB], [xm, cBot]]
    wirePath(ctx, lp, { on: nLoop, w: 3.0, color: SIF.i })
    wirePath(ctx, lp2, { on: nLoop, w: 3.0, color: SIF.i })
    flowDots(ctx, lp, { phase: st.t * 1.1, on: nLoop, gap: 22 })
    flowDots(ctx, lp2, { phase: st.t * 1.1, on: nLoop, gap: 22 })
  }

  /* 状态与读数写在回路内部 */
  const by = yT + 28
  if (offPhase) {
    drawBanner(ctx, xa + (xb - xa) * 0.3, by, (xb - xa) * 0.54, `I₀ = ${f2(ui.I0)} A 全挤过灯 → 峰值 ${(lampP(ui.I0) / SI.P_LAMP).toFixed(0)} 倍额定`, {
      color: SIF.i, fs: 8.8,
    })
  } else {
    drawPill(ctx, xa + (xb - xa) * 0.3, by, `合闸中：线圈电流升到 ${fmtI(ui.IL)}`, { color: EFC.ink, fs: 8.4 })
  }
  txt(ctx, `I_L = ${fmtI(ui.IL)}　U_灯 = ${fmtV(ui.IL * SI.R_LAMP)}　τ′ = ${fmtTau(ui.tauOff)}`, xb - 8, by + 28, {
    color: SIF.i, fs: 9, weight: 800, font: MONO, align: 'right',
  })

  const rows = offPhase
    ? [0, 1, 2, 5].map((k) => [`${k}τ′`, f2(offI(k * ui.tauOff, ui.L, ui.I0)), (lampP(offI(k * ui.tauOff, ui.L, ui.I0)) / SI.P_LAMP).toFixed(0)])
    : [0, 1, 2, 4].map((k) => [`${k}τ_L`, f2(coilIL(k * tauCoil(ui.L), ui.L)), '—'])
  drawTable(ctx, table.x, table.y, table.w, offPhase ? ['t', 'I/A', 'P/P额'] : ['t', 'I_L/A', '—'], rows, {
    accent: offPhase ? SIF.i : SIF.flux,
    foot: offPhase ? `τ′ = L/R_灯 = ${fmtTau(ui.tauOff)}` : `τ_L = L/R_线 = ${fmtTau(tauCoil(ui.L))}`,
  })
  const nY = table.y + 22 + 15 * rows.length + 26 + 18
  txt(ctx, `线圈储能 W = ½LI² = ${coilEnergy(ui.L, offPhase ? ui.I0 : I_L0).toFixed(1)} J`, table.x + 9, nY, {
    color: EFC.green, fs: 7.8, weight: 800, font: MONO,
  })
  txt(ctx, `灯峰值电压 I₀R = ${fmtV((offPhase ? ui.I0 : I_L0) * SI.R_LAMP)}，远超电源 6 V`, table.x + 9, nY + 15, {
    color: SIF.u, fs: 7.8, weight: 800,
  })
  txt(ctx, '这 3 A 是「自感」撑住的，不是电源给的', table.x + 9, nY + 30, { color: 'rgba(210,228,244,0.78)', fs: 7.8, weight: 700 })
  const tMax = Math.max(0.7, 5 * tauOff(ui.L))
  const pts = []
  for (let k = 0; k <= 44; k += 1) {
    const tms = (tMax * k) / 44
    if (offPhase && tms > ui.tms + 1e-6) break
    const I0 = offPhase ? ui.I0 : coilIL(4 * tauCoil(ui.L), ui.L)
    pts.push([tms, offI(tms, ui.L, I0)])
  }
  drawTrace(ctx, plot.x, plot.y, plot.w, plot.h, {
    title: offPhase ? 'I_灯 – t（断电，A）' : 'I_L – t（建立，A）', unit: 'A', color: SIF.i,
    pts, tMax, yMax: 3.2, curT: offPhase ? ui.tms : null,
    markers: [{ t: offPhase ? ui.tauOff : tauCoil(ui.L), label: offPhase ? 'τ′' : 'τ_L' }],
  })
  drawNarration(ctx, L, st)
}

/* ==================== ③ 自感系数 L ==================== */
function drawStageL(ctx, W, H, st, ui) {
  drawSpace(ctx, W, H)
  const { L, ax0, ay0, table, plot, cH, availW } = frameOf(W, H)
  drawTopHead(ctx, L, st, 'L = μN²S / l　·　τ = L/R_支路　·　1τ → 63.2%，5τ → 99.3%')

  const coilX = ax0 + 74
  const cLen = Math.max(90, Math.min(cH * 0.38, 140))
  const cTop = ay0 + 50
  const cBot = cTop + cLen
  const turnsN = Math.max(4, Math.round(cLen / 28))
  const maxR = 15
  /* 磁感线：一圈圈椭圆绕在线圈外，插铁芯后变密变亮（μ 大 → Φ 大 → L 大） */
  const fx = 1 + (ui.iron ? 0.9 : 0)
  const yMidC = cTop + cLen / 2
  for (let i = 1; i <= 3; i += 1) {
    ctx.save()
    ctx.strokeStyle = hexA(SIF.flux, (0.13 + 0.075 * i) * fx)
    ctx.lineWidth = 1.15
    ctx.beginPath()
    ctx.ellipse(coilX, yMidC, maxR + 10 + i * 7, cLen * 0.48 + 10 + i * 11, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }
  txt(ctx, ui.iron ? 'Φ 变大' : 'Φ 小', coilX + maxR + 34, yMidC - 4, {
    color: hexA(SIF.flux, ui.iron ? 0.95 : 0.6), fs: 8, weight: 900, align: 'left', font: MONO,
  })
  /* 铁芯钢棒：插入时穿过线圈、上下各探出一截 */
  if (ui.iron) {
    const rodW = Math.max(8, Math.min(13, cLen * 0.055))
    const gd = ctx.createLinearGradient(coilX - rodW / 2, 0, coilX + rodW / 2, 0)
    gd.addColorStop(0, '#5A6674')
    gd.addColorStop(0.35, '#C6D0DA')
    gd.addColorStop(0.62, '#8E9BA8')
    gd.addColorStop(1, '#4E5964')
    ctx.save()
    ctx.fillStyle = gd
    rr(ctx, coilX - rodW / 2, cTop - 20, rodW, cLen + 40, rodW * 0.34)
    ctx.fill()
    ctx.fillStyle = '#39434E'
    rr(ctx, coilX - rodW * 0.82, cTop - 27, rodW * 1.64, 8, 3)
    ctx.fill()
    ctx.restore()
  }
  symCoilV(ctx, coilX, cTop, cBot, { turns: turnsN, core: 0, on: ui.iron ? 0.98 : 0.6, label: '', maxR })
  /* 说明文字压在表格上方（不许钻进下段卡片） */
  const capY = Math.min(cBot + 26, table.y - 30)
  txt(ctx, '自感线圈 n = 200 匝', coilX, capY, { color: SIF.sub, fs: 9, weight: 800, align: 'center' })
  txt(ctx, ui.iron ? '铁芯插到底：L 涨到 18 H' : '空心：L = 6 H（铁芯还在桌上）', coilX, capY + 15, {
    color: ui.iron ? SIF.flux : 'rgba(198,218,240,0.6)', fs: 8.2, weight: 800, align: 'center',
  })

  /* 三个读数牌（竖排，在「为什么」上方） */
  const chipX = Math.max(coilX + 108, ax0 + availW * 0.44)
  const chipW = Math.min(availW - (chipX - ax0) - 12, 210)
  const chips = [
    ['自感系数 L', fmtH(ui.L), SIF.flux],
    ['τ = L/R_B', fmtTau(ui.tau), SIF.u],
    ['τ′ = L/R_灯', fmtTau(ui.tauOff), SIF.i],
  ]
  chips.forEach(([k, v, c], i) => {
    const y = ay0 + 12 + i * 34
    drawCard(ctx, chipX, y, chipW, 28, { accent: c, fs: 8 })
    txt(ctx, k, chipX + 9, y + 18, { color: 'rgba(198,218,240,0.8)', fs: 8.4, weight: 700 })
    txt(ctx, v, chipX + chipW - 10, y + 19, { color: c, fs: 11, weight: 900, align: 'right', font: MONO })
  })

  /* 读数牌下方：为什么插铁芯 L 变大（只留三行，不许压到下面的卡片） */
  const whyY = ay0 + 12 + chips.length * 34 + 16
  txt(ctx, '为什么插铁芯 L 变大？', chipX, whyY, { color: EFC.ink, fs: 9.4, weight: 900 })
  const lines = [
    '铁芯 μ 是空气的几千倍 → 同电流下 Φ 大得多',
    'N 加倍 → L 变 4 倍（L ∝ N²）；S 大、l 短 → L 大',
    '所以插铁芯 τ 变 3 倍 —— 灯 B 亮得更慢',
  ]
  lines.forEach((s, i) => txt(ctx, s, chipX, whyY + 20 + i * 15, { color: 'rgba(210,228,244,0.86)', fs: 8.2, weight: 700 }))

  /* 下段：表 + 亮度曲线 */
  const rows = [
    ['无铁芯', '6.0 H', '0.30 s'],
    ['插铁芯', '18.0 H', '0.90 s'],
    ['匝数加倍', '× 4', '× 4'],
  ]
  drawTable(ctx, table.x, table.y, table.w, ['条件', 'L', 'τ'], rows, { accent: SIF.flux, foot: 'L ∝ μN²S / l' })
  const s1 = []
  const s2 = []
  for (let k = 0; k <= 40; k += 1) {
    const t = (3 * k) / 40
    s1.push([t, onBright(t, SI.L_AIR)])
    s2.push([t, onBright(t, SI.L_IRON)])
  }
  miniPlot(ctx, plot.x, plot.y, plot.w, plot.h, [
    { pts: s1, color: hexA(SIF.i, 0.62), w: 1.6, label: '6 H：τ = 0.30 s' },
    { pts: s2, color: SIF.i, w: 2.2, label: '18 H：τ = 0.90 s' },
  ], { title: '灯 B 亮度 – t（通电自感）', tMax: 3, yMax: 0.9 })
  txt(ctx, `5τ 才有 99.3%：${fmtTau(5 * ui.tau)}`, plot.x + plot.w - 12, plot.y + plot.h - 8, { color: SIF.u, fs: 7.4, weight: 800, align: 'right' })
  drawNarration(ctx, L, st)
}

/* ==================== ④ 互感 ==================== */
function drawStageMutual(ctx, W, H, st, ui) {
  drawSpace(ctx, W, H)
  const { L, ax0, ax1, ay0, table, plot, cH } = frameOf(W, H)
  drawTopHead(ctx, L, st, 'ε₂ = M·dI₁/dt = M·(U/L₁)·e^(−t/τ₁)　·　U₂/U₁ = n₂/n₁')

  const xa = ax0 + 44
  const xr = ax1 - 50
  const cx = (xa + xr) / 2
  const yT = ay0 + 74
  const yB = ay0 + cH
  const txH = Math.max(96, Math.min(168, cH * 0.62))
  const txCy = yT + (yB - yT) * 0.52
  const txTop = txCy - txH / 2
  const txBot = txCy + txH / 2
  const lampY = (yT + 18 + yB) / 2 - 14
  const sx = xa + (cx - 13 - xa) * 0.44

  const e2mag = Math.abs(ui.e2) / EM2_PEAK
  const live = ui.phase === 'make'
  const on1 = clamp(ui.I1 / (SI.U / SI.R1), 0, 1)
  const secOn = ui.secB > 0.04 || e2mag > 0.04 ? 1 : 0

  /* 变压器符号的弦线（线圈导线）到中线的距离，随符号一起放大 */
  const sc = Math.max(1, Math.min(2.0, (xr - xa) / 360))
  const xPri = cx - txH * TX_DX_L
  const xSec = cx + txH * TX_DX_R

  const prim = [
    [[xa, txCy - 17], [xa, yT], [sx - 23, yT]],
    [[sx + 23, yT], [xPri, yT], [xPri, txTop]],
    [[xPri, txBot], [xPri, yB], [xa, yB], [xa, txCy + 17]],
  ]
  for (const s of prim) wirePath(ctx, s, { on: live ? on1 : 0 })
  if (live && on1 > 0.03) for (const s of prim) flowDots(ctx, s, { phase: st.t * 0.7, on: on1, gap: 28 })

  const sec = [
    [[xSec, txTop], [xSec, yT + 16], [xr, yT + 16], [xr, lampY - 13]],
    [[xr, lampY + 13], [xr, yB], [xSec, yB], [xSec, txBot]],
  ]
  for (const s of sec) wirePath(ctx, s, { on: secOn })
  if (secOn) for (const s of sec) flowDots(ctx, s, { phase: st.t * 1.2, on: secOn, gap: 26 })

  symBatteryV(ctx, xa, txCy, { U: SI.U, on: 0.95 })
  symSwitchH(ctx, sx, yT, { closed: live })
  scaled(ctx, cx, txCy, sc, () => symTransformerPair(ctx, cx, txCy, {
    flux: live ? on1 : (e2mag > 0.05 ? 0.7 : 0.22), phase: st.t, h: txH / sc, n1: SI.N1, n2: ui.n2,
  }))
  symLamp(ctx, xr, lampY, { bright: ui.secB })

  txt(ctx, '开关 K', sx - 26, yT - 15, { color: SIF.sub, fs: 8, weight: 800, align: 'right' })
  txt(ctx, '灯', xr - 14, lampY + 3, { color: SIF.sub, fs: 8, weight: 800, align: 'right' })

  if (e2mag > 0.02) {
    drawArrow(ctx, cx + 44, txBot + 2, cx + 44, txBot + 2 - 30 * e2mag, SIF.u, 1.8, { head: 6 })
    txt(ctx, `ε₂ = ${fmtV(ui.e2)}`, cx + 50, txBot + 7, { color: SIF.u, fs: 8.2, weight: 800, font: MONO })
  }

  /* 回路内部：读数 */
  const by = ay0 + 30
  drawPill(ctx, xa + (xr - xa) * 0.5, by, `原 ${SI.N1} 匝 → 副 ${ui.n2} 匝　U₂ = ${fmtV(secU(SI.U, SI.N1, ui.n2))}`, {
    color: SIF.flux, fs: 8.8,
  })
  txt(ctx, `I₁ = ${fmtI(ui.I1)}　ε₂峰值 = ${fmtV((EM2_PEAK * ui.n2) / SI.N2)}　副边灯 ${(ui.secB).toFixed(2)} 倍`, (xa + xr) / 2, by + 24, {
    color: SIF.i, fs: 9, weight: 800, font: MONO,
  })

  const rows = [
    ['n₂', `${ui.n2}`],
    ['U₂/U₁', `${(ui.n2 / SI.N1).toFixed(1)}`],
    ['U₂', fmtV(secU(SI.U, SI.N1, ui.n2))],
    ['ε₂峰值', fmtV((EM2_PEAK * ui.n2) / SI.N2)],
  ]
  drawTable(ctx, table.x, table.y, table.w, ['量', '值'], rows, { accent: SIF.u, foot: `M = ${M.toFixed(2)} H` })
  const nY = table.y + 22 + 15 * rows.length + 26 + 18
  txt(ctx, `X_L = 2πfL：f = 50 Hz → ${xl(50, L2).toFixed(0)} Ω`, table.x + 9, nY, { color: EFC.amber, fs: 7.8, weight: 800, font: MONO })
  txt(ctx, '直流 f = 0 → X_L = 0，全通（通直流）', table.x + 9, nY + 15, { color: 'rgba(210,228,244,0.82)', fs: 7.8, weight: 700 })
  txt(ctx, '交流被「堵住」，这就是变压器的用武之地', table.x + 9, nY + 30, { color: 'rgba(210,228,244,0.82)', fs: 7.8, weight: 700 })
  const tMax = 4 * TAU1
  const pts = []
  for (let k = 0; k <= 40; k += 1) {
    const tms = (tMax * k) / 40
    if (tms > ui.tms + 1e-6) break
    pts.push([tms, Math.abs(live ? mutualMake(tms) : mutualBreak(tms))])
  }
  drawTrace(ctx, plot.x, plot.y, plot.w, plot.h, {
    title: live ? 'ε₂ – t（合闸，V）' : 'ε₂ – t（断电，V）', unit: 'V', color: SIF.u,
    pts, tMax, yMax: 12, curT: ui.tms, markers: [{ t: TAU1, label: 'τ₁' }],
  })
  drawNarration(ctx, L, st)
}
/* ==================== Tab2：1:1 实物台 ==================== */
const NAMES = {
  acc: '6 V 蓄电池', sw: '单刀开关', lampA: '小灯泡 A', lampB: '小灯泡 B', coil: '自感线圈 L', trans: '可拆变压器',
}

/** 竖放的定值电阻（2 Ω）：画在竖导线上，两端留 0 */
function drawResV(ctx, x, y0, y1, label = '2 Ω') {
  const w = 11
  const h = Math.max(8, y1 - y0)
  ctx.save()
  const gd = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0)
  gd.addColorStop(0, '#E8DCC2')
  gd.addColorStop(0.5, '#CBB896')
  gd.addColorStop(1, '#A8926E')
  ctx.fillStyle = gd
  rr(ctx, x - w / 2, y0, w, h, 2.4)
  ctx.fill()
  ctx.strokeStyle = 'rgba(60,48,30,0.55)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  /* 两道光环（色环电阻） */
  ctx.fillStyle = 'rgba(58,96,150,0.85)'
  ctx.fillRect(x - w / 2, y0 + h * 0.22, w, 2)
  ctx.fillStyle = 'rgba(150,40,40,0.85)'
  ctx.fillRect(x - w / 2, y0 + h * 0.62, w, 2)
  ctx.restore()
  txt(ctx, label, x + 9, y0 + h / 2 + 2.6, { color: 'rgba(206,222,238,0.9)', fs: 7.4, weight: 800, font: MONO })
}

function drawT2(ctx, W, H, st) {
  drawSpace(ctx, W, H)
  const LY = efLayout(W, H)
  const stage = efStage(LY, { top: 52, bot: 26 })
  const g = efGeom(stage, { cw: 50, ch: 21.6 })
  drawBench(ctx, g)

  const A = accumSolid(g, SLOT.acc)
  const SW = swSolid(g, SLOT.sw)
  const LA = lampSolid(g, SLOT.lampA)
  const LB = lampSolid(g, SLOT.lampB)
  const C = coilSolid(g, SLOT.coil)
  const T = transSolid(g, SLOT.trans)
  const Lv = Lof(st.iron)
  /* 走线基线（cm）：底部回线压到 −6.9，绕开线圈与铁芯的标注；左侧外回线 −23.5 */
  const YB = -6.9
  const XL = -23.5
  const YNEG = 10.4

  /* ================= ① 组装：一件一件拖进来，进来一件就摆一件 ================= */
  if (st.stage === 1) {
    const drag = st.drag
    for (const k of T2_KEYS) {
      if (st.inst[k]) continue
      const s = SLOT[k]
      const gx = g.X(s.cx - s.w / 2) - 3
      const gy = g.Y(s.cy + s.h / 2) - 3
      const gw = s.w * g.s + 6
      const gh = s.h * g.s + 6
      drawGhost(ctx, { x: gx, y: gy, w: gw, h: gh, label: NAMES[k] })
      if (drag && drag.key === k) {
        ctx.save()
        ctx.setLineDash([7, 5])
        ctx.strokeStyle = 'rgba(255,193,77,0.95)'
        ctx.lineWidth = 2.2
        rr(ctx, gx, gy, gw, gh, 8)
        ctx.stroke()
        ctx.restore()
        txt(ctx, '松手放这里', gx + gw / 2, gy - 8, { color: EFC.amber, fs: 8.6, weight: 900, align: 'center' })
      }
    }
    if (st.inst.trans) drawTransformer(ctx, g, { flux: 0, label: '可拆变压器（原 200 / 副 400 匝）', slot: SLOT.trans })
    if (st.inst.coil) drawCoil(ctx, g, { core: 0, flux: 0, label: `自感线圈 L = ${fmtH(Lof(false))}`, slot: SLOT.coil })
    if (st.inst.lampA) drawLamp(ctx, g, SLOT.lampA, { bright: 0, label: '灯 A' })
    if (st.inst.lampB) drawLamp(ctx, g, SLOT.lampB, { bright: 0, label: '灯 B' })
    if (st.inst.acc) drawAccum(ctx, g, { slot: SLOT.acc })
    if (st.inst.sw) drawSwitch(ctx, g, { closed: false, label: '单刀开关', slot: SLOT.sw })

    const cnt = Object.values(st.inst).filter(Boolean).length
    drawPill(ctx, 0, stage.bot - 4, cnt === 6
      ? '6 件器材齐了 → ②通电自感：合闸看灯 B 慢慢亮'
      : `已装 ${cnt}/6：按住右侧器材，拖到台面对应虚框里松手（也可点一下装）`,
    { color: cnt === 6 ? EFC.green : EFC.ink, fs: 8.6 })
    return
  }

/* ---------- 阶段②：通电自感（A 支路：灯 A + 2 Ω ｜ B 支路：灯 B + 线圈） ---------- */
  if (st.stage === 2) {
    const nOn = st.closed ? clamp(onI(st.tms, Lv) / I_ON, 0, 1) : 0
    drawTransformer(ctx, g, { flux: 0, label: '', slot: SLOT.trans })
    drawCoil(ctx, g, { core: st.core, flux: nOn, label: `线圈 L = ${fmtH(Lv)}`, slot: SLOT.coil })
    drawLamp(ctx, g, SLOT.lampA, { bright: st.closed ? brightOf(lampP(SI.U / (SI.R_LAMP + SI.R_A))) : 0, label: '灯 A（串 2 Ω）', labelSide: 'left' })
    drawLamp(ctx, g, SLOT.lampB, { bright: st.closed ? onBright(st.tms, Lv) : 0, label: '灯 B' })
    drawAccum(ctx, g, { slot: SLOT.acc })
    drawSwitch(ctx, g, { closed: st.closed, label: '单刀开关', slot: SLOT.sw })

    const yTop = g.Y(11.0)
    const yBus = g.Y(YB)
    const yLamp = LA.a.y
    /* 电源 + → 开关 → 顶母线 → 两灯 */
    /* 电源 + → 开关 → 顶母线 → 两灯（每条支路从母线「正对柱位」直落，横段一律走高、不横穿灯座） */
    const rMain = [A.pos, [A.pos.x, yTop], [SW.hinge.x, yTop], SW.hinge]
    const rHotA = [SW.hit, [SW.hit.x, yTop], [LA.a.x, yTop], LA.a]
    /* B 支路的顶线不要走「灯座高度」横穿灯 A 底座：沿顶母线到灯 B 左柱正上方再直落 */
    const rHotB = [[LA.a.x, yTop], [LB.a.x, yTop], LB.a]
    /* 灯 A 串 2 Ω 回底部母线；灯 B 串线圈回底部母线 */
    const rA1 = [LA.b, [LA.b.x, g.Y(6.4)]]
    const rA2 = [[LA.b.x, g.Y(4.1)], [LA.b.x, yBus]]
    const rB1 = [LB.b, [g.X(6.45), yLamp], [g.X(6.45), C.a.y], C.a]
    const rRet = [C.b, [g.X(10.2), C.b.y], [g.X(10.2), yBus], [g.X(XL), yBus], [g.X(XL), g.Y(YNEG)], [A.neg.x, g.Y(YNEG)], A.neg]
    const rs = [rMain, rHotA, rHotB, rA1, rA2, rB1, rRet]
    for (const r of rs) wirePath(ctx, r, { on: nOn })
    drawResV(ctx, LA.b.x, g.Y(6.4), g.Y(4.1))
    if (nOn > 0.03) for (const r of rs) flowDots(ctx, r, { phase: st.t * 0.5, on: nOn, gap: 30 })
    drawJunction(ctx, LA.a.x, yTop, SIF.i)
    drawJunction(ctx, LA.b.x, yBus, SIF.i)
    for (const p of [A.pos, A.neg, SW.hinge, SW.hit, LA.a, LA.b, LB.a, LB.b, C.a, C.b]) postMark(ctx, p)

    drawPill(ctx, 0, stage.bot - 4, st.closed
      ? `合闸：灯 A 立刻亮，灯 B 慢慢亮　I = ${fmtI(onI(st.tms, Lv))}　τ = ${fmtTau(tauOn(Lv))}`
      : '点开关（或台面上的开关本体）合闸：灯 A 立刻亮，灯 B 由暗到亮', { color: EFC.ink, fs: 8.6 })
    return
  }

  /* ---------- 阶段③：断电自感（L ∥ 灯 B） ---------- */
  if (st.stage === 3) {
    const offPhase = st.phase === 'off'
    const Icoil = offPhase ? offI(st.tms, Lv, st.I0) : (st.closed ? coilIL(st.tms, Lv) : 0)
    const nOn = clamp(Icoil / I_L0, 0, 1)
    /* 灯只在「有电流流过它」时亮：合闸时它并在电源上；断电后由线圈续流，闪一下随即变暗 */
    const lampBri = offPhase
      ? brightOf(lampP(Icoil))
      : (st.closed ? brightOf(lampP(SI.U / SI.R_LAMP)) : 0)

    drawTransformer(ctx, g, { flux: 0, label: '', slot: SLOT.trans })
    drawCoil(ctx, g, { core: st.core, flux: nOn, label: `线圈 L = ${fmtH(Lv)}`, slot: SLOT.coil })
    drawLamp(ctx, g, SLOT.lampA, { bright: 0, label: '灯 A（本步不接）' })
    drawLamp(ctx, g, SLOT.lampB, { bright: lampBri, label: '灯 B' })
    drawAccum(ctx, g, { slot: SLOT.acc })
    drawSwitch(ctx, g, { closed: st.closed && !offPhase, label: '单刀开关', slot: SLOT.sw })

    const yHot = g.Y(7.15)
    /* 电源 + → 开关 → 顶部节点：一路进灯 B，一路进线圈 */
    const rMain = [A.pos, [A.pos.x, g.Y(11.0)], [SW.hinge.x, g.Y(11.0)], SW.hinge]
    const rHot1 = [SW.hit, [SW.hit.x, yHot], [g.X(1.95), yHot], [LB.a.x, LB.a.y]]
    const rHot2 = [[g.X(1.95), yHot], [g.X(6.06), yHot], C.a]
    /* 灯 B 下端与线圈下端并到同一根回线 → 电源 − */
    const rRet1 = [LB.b, [LB.b.x, g.Y(11.15)], [g.X(10.6), g.Y(11.15)], [g.X(10.6), C.b.y], C.b]
    const rRet2 = [[g.X(10.6), C.b.y], [g.X(10.6), g.Y(YB)], [g.X(XL), g.Y(YB)], [g.X(XL), g.Y(YNEG)], [A.neg.x, g.Y(YNEG)], A.neg]
    /* 断电瞬间：线圈里的电流被「逼」着经过灯 B（画成加粗的自感回路） */
    const rs = [rHot1, rHot2, rRet1, rRet2]
    wirePath(ctx, rMain, { on: st.closed && !offPhase ? Math.max(nOn, 0.35) : 0 })
    for (const r of rs) wirePath(ctx, r, { on: offPhase ? nOn : (st.closed ? nOn : 0), w: offPhase ? 2.8 : 2.2 })
    if (!offPhase && st.closed) flowDots(ctx, rMain, { phase: st.t * 0.6, on: 0.5, gap: 30 })
    if (offPhase && nOn > 0.03) {
      for (const r of rs) flowDots(ctx, r, { phase: st.t * 1.2, on: nOn, gap: 24 })
    } else if (st.closed) {
      for (const r of rs) flowDots(ctx, r, { phase: st.t * 0.6, on: nOn, gap: 28 })
    }
    drawJunction(ctx, g.X(1.95), yHot, SIF.i)
    drawJunction(ctx, g.X(10.6), C.b.y, SIF.i)
    for (const p of [A.pos, A.neg, SW.hinge, SW.hit, C.a, C.b, LB.a, LB.b]) postMark(ctx, p)

    drawPill(ctx, 0, stage.bot - 4, offPhase
      ? `断电：L 里 ${fmtI(st.I0)} 的电流只能经灯 B 泄放 → 灯猛地闪亮（${(lampP(st.I0) / SI.P_LAMP).toFixed(0)} 倍额定），随即按 τ′ 变暗、熄灭`
      : (st.closed
        ? `合闸：线圈电流按 τ_L = L/R线 建立，现在 ${fmtI(Icoil)}（稳态 3 A），灯的电流由电源提供`
        : (st.offDone
          ? '断电结束：½LI² 放完了，灯已经熄灭 —— 线圈只「暂存」能量一瞬间，不会一直供电'
          : '先合闸，等线圈电流升到 3 A，再断开 —— 看灯只闪一下，不会一直亮')),
    { color: offPhase ? SIF.i : EFC.ink, fs: 8.6 })
    return
  }

  /* ---------- 阶段④：互感（可拆变压器） ---------- */
  if (st.stage === 4) {
    const e2 = st.phase === 'make' ? mutualMake(st.tms) : st.phase === 'break' ? mutualBreak(st.tms) : 0
    const fluxN = clamp(Math.abs(e2) / EM2_PEAK, 0, 1)
    const live = st.phase === 'make'
    const n1 = clamp(primaryI(st.tms, live) / (SI.U / SI.R1), 0, 1)
    const secOn = fluxN > 0.06 ? 1 : 0

    drawTransformer(ctx, g, { flux: fluxN, phase: st.t, label: '可拆变压器（原 200 / 副 400 匝）', slot: SLOT.trans })
    drawCoil(ctx, g, { core: st.core, flux: 0, label: '', slot: SLOT.coil })
    drawLamp(ctx, g, SLOT.lampB, { bright: secBright(e2), label: '灯 B' })
    drawLamp(ctx, g, SLOT.lampA, { bright: 0, label: '灯 A（不接）' })
    drawAccum(ctx, g, { slot: SLOT.acc })
    drawSwitch(ctx, g, { closed: st.closed, label: '单刀开关', slot: SLOT.sw })

    const yHot = g.Y(7.15)
    /* 原边：电源 + → 开关 → 原线圈 p1；p2 → 底部母线 → 电源 − */
    const rMain = [A.pos, [A.pos.x, g.Y(11.0)], [SW.hinge.x, g.Y(11.0)], SW.hinge]
    const rHot = [SW.hit, [SW.hit.x, yHot], [g.X(10.2), yHot], [g.X(10.2), T.p1.y], T.p1]
    const rRet = [T.p2, [T.p2.x, g.Y(3.4)], [g.X(10.2), g.Y(3.4)], [g.X(10.2), g.Y(YB)], [g.X(XL), g.Y(YB)],
      [g.X(XL), g.Y(YNEG)], [A.neg.x, g.Y(YNEG)], A.neg]
    /* 副边：s1 → 灯 B 左柱（外圈），s2 → 灯 B 右柱（内圈），两条线都从变压器上方绕过 */
    const rS1 = [T.s1, [T.s1.x, g.Y(12.0)], [g.X(1.95), g.Y(12.0)], [g.X(1.95), LB.a.y], LB.a]
    const rS2 = [T.s2, [g.X(23.8), T.s2.y], [g.X(23.8), g.Y(11.6)], [g.X(6.33), g.Y(11.6)], [g.X(6.33), LB.b.y], LB.b]
    for (const r of [rMain, rHot, rRet]) wirePath(ctx, r, { on: n1 })
    wirePath(ctx, rS1, { on: secOn })
    wirePath(ctx, rS2, { on: secOn })
    if (n1 > 0.03) for (const r of [rMain, rHot, rRet]) flowDots(ctx, r, { phase: st.t * 0.7, on: n1, gap: 28 })
    if (secOn) {
      flowDots(ctx, rS1, { phase: st.t * 1.2, on: 1, gap: 26 })
      flowDots(ctx, rS2, { phase: st.t * 1.2, on: 1, gap: 26 })
    }
    for (const p of [A.pos, A.neg, SW.hinge, SW.hit, T.p1, T.p2, T.s1, T.s2, LB.a, LB.b]) postMark(ctx, p)

    drawPill(ctx, 0, stage.bot - 4, st.phase === 'idle'
      ? (st.mutDone
        ? '断开了：ε₂ 已衰减到 0，灯闪一下就灭 —— 通稳定直流时副边始终没有电压'
        : '合闸 / 断开原边：只有电流「变化」的瞬间副边才有 ε₂，灯只闪一下；原边通稳定直流时副边没电压')
      : `ε₂ = ${fmtV(e2)}　副边灯 ${(secBright(e2)).toFixed(2)} 倍额定　（稳定直流 → ε₂ = 0）`,
    { color: Math.abs(e2) > 1 ? SIF.u : EFC.ink, fs: 8.6 })
    return
  }
}

/* ==================== 主组件 ==================== */
export default function SelfInductionScene() {
  const { compact, portrait } = useStageLayout()
  const initialTab = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === '2' ? 2 : 1
  const [tab, setTab] = useState(initialTab)

  const S = useRef({
    tab: initialTab,
    step: 0,
    t: 0,
    run: false,
    dinged: false,
    man: {},
    /* Tab2 */
    stage: 1,
    inst: { acc: false, sw: false, lampA: false, lampB: false, coil: false, trans: false },
    closed: false,
    phase: 'idle',
    offDone: false,
    mutDone: false,
    tms: 0,
    iron: false,
    core: 0,
    I0: I_L0,
    records: [],
    msg: '',
  })
  const canvasRef = useRef(null)
  const lastKey = useRef('')
  const [, bump] = useState(0)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    let raf = 0
    let last = performance.now()
    const loop = (now) => {
      const st = S.current
      const dt = Math.min((now - last) / 1000, 0.06)
      last = now
      if (st.tab === 1 && st.run) {
        st.t += dt
        const d = DUR[st.step]
        if (st.t >= d) st.t = d
      }
      if (st.tab === 2) {
        const target = st.iron ? 1 : 0
        if (Math.abs(st.core - target) > 0.004) st.core += (target - st.core) * Math.min(1, dt * 6.5)
        else st.core = target
        if (st.phase === 'on' || st.phase === 'make' || st.phase === 'break' || st.phase === 'off') {
          st.tms += dt
          const Lv = Lof(st.iron)
          if (st.phase === 'off' && st.tms > 6 * tauOff(Lv) && st.tms > 0.6) {
            st.phase = 'idle'
            st.offDone = true            // 记下「已经放完」，文案不要退回「还没做」
          }
          if (st.phase === 'break' && st.tms > 6 * TAU1) {
            st.phase = 'idle'
            st.mutDone = true
          }
          if ((st.phase === 'on' || st.phase === 'make') && st.tms > 9) st.tms = 9
        }
      }
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      let key = ''
      if (w && h) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2)
        const cw = Math.round(w * dpr)
        const ch = Math.round(h * dpr)
        if (canvas.width !== cw || canvas.height !== ch) {
          canvas.width = cw
          canvas.height = ch
        }
        const L = efLayout(w, h)
        ctx.save()
        ctx.setTransform(dpr * L.k, 0, 0, dpr * L.k, (dpr * w) / 2, (dpr * h) / 2)
        ctx.clearRect(-L.W / 2, -L.H / 2, L.W, L.H)
        try {
          if (st.tab === 1) {
            const ui = stateOf(st.step, st.t, st)
            if (st.step === 0) drawStageOn(ctx, L.W, L.H, st, ui)
            else if (st.step === 1) drawStageOff(ctx, L.W, L.H, st, ui)
            else if (st.step === 2) drawStageL(ctx, L.W, L.H, st, ui)
            else drawStageMutual(ctx, L.W, L.H, st, ui)
            const done = st.run && st.t >= DUR[st.step]
            if (done && !st.dinged) {
              st.dinged = true
              ding('ok')
            }
            key = `1|${st.step}|${Math.floor(st.t * 12)}|${st.run ? 1 : 0}|${ui.iron ? 1 : 0}|${ui.n2}|${Math.round((ui.tms || 0) * 10)}`
          } else {
            drawT2(ctx, L.W, L.H, st)
            if (st.phase === 'off' && st.tms > 0 && st.tms < 0.2) {
              if (!st._flashDing) {
                st._flashDing = true
                ding('ok')
              }
            }
            const cnt = Object.values(st.inst).filter(Boolean).length
            key = `2|${st.stage}|${cnt}|${st.closed ? 1 : 0}|${st.phase}|${Math.round(st.tms * 20)}|${st.iron ? 1 : 0}|${Math.round(st.core * 40)}|${st.records.length}|${st.msg}`
          }
        } catch (e) {
          if (!st._err) {
            st._err = true
            console.warn('selfInduction render:', e)
          }
        }
        ctx.restore()
      }
      if (key !== lastKey.current) {
        lastKey.current = key
        flushSync(() => bump((v) => v + 1))
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => {
      if (raf) cancelAnimationFrame(raf)
    }
  }, [tab, compact])

  /* ---------- 通用 ---------- */
  function chooseStep(i) {
    const st = S.current
    st.step = i
    st.t = 0
    st.run = false
    st.dinged = false
    lastKey.current = ''
    bump((v) => v + 1)
  }

  function changeTab(next) {
    S.current.tab = next
    setTab(next)
    lastKey.current = ''
    bump((v) => v + 1)
  }

  function resetAll() {
    const st = S.current
    if (st.tab === 2) {
      st.stage = 1
      st.inst = { acc: false, sw: false, lampA: false, lampB: false, coil: false, trans: false }
      st.closed = false
      st.phase = 'idle'
      st.tms = 0
      st.iron = false
      st.core = 0
      st.I0 = I_L0
      st.records = []
      st.msg = ''
      lastKey.current = ''
      bump((v) => v + 1)
      return
    }
    S.current.man = {}
    chooseStep(0)
  }

  const st = S.current
  const step = st.step
  const done = st.run && st.t >= DUR[step]
  const running = st.run && !done
  const ui = stateOf(step, st.t, st)

  function primaryFn() {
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
    lastKey.current = ''
    bump((v) => v + 1)
  }

  const toggleIron = useCallback(() => {
    const cur = S.current
    cur.man = { ...(cur.man || {}), iron: !(cur.man && cur.man.iron) }
    cur.run = false
    lastKey.current = ''
    ding('ok')
    bump((v) => v + 1)
  }, [])

  const toggleN2 = useCallback(() => {
    const cur = S.current
    const base = (cur.man && cur.man.n2) || SI.N2
    cur.man = { ...(cur.man || {}), n2: base === SI.N2 ? 200 : SI.N2 }
    cur.run = false
    lastKey.current = ''
    ding('ok')
    bump((v) => v + 1)
  }, [])

  /* ---------- Tab2 ---------- */
  function install(key) {
    const cur = S.current
    cur.inst[key] = !cur.inst[key]
    const cnt = Object.values(cur.inst).filter(Boolean).length
    cur.msg = cur.inst[key] ? `已装上「${NAMES[key]}」　台面 ${cnt}/6` : `已取下「${NAMES[key]}」　台面 ${cnt}/6`
    if (cnt === 6 && cur.stage === 1) {
      cur.stage = 2
      cur.msg = '器材齐了：点开关（或台面上的开关本体）合闸，看灯 A 立刻亮、灯 B 慢慢亮'
      ding('ok')
    } else {
      ding(cur.inst[key] ? 'ok' : 'warn')
    }
    lastKey.current = ''
    bump((v) => v + 1)
  }

  /* ---------- 拖拽装配（鼠标 / 触屏共用 pointer 事件） ---------- */
  const dragRef = useRef(null)
  const lastDrop = useRef(0)
  const [dragUI, setDragUI] = useState(null)

  function slotCM(clientX, clientY) {
    const canvas = canvasRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    if (!rect.width || !rect.height) return null
    if (clientX < rect.left - 6 || clientX > rect.right + 6 || clientY < rect.top - 6 || clientY > rect.bottom + 6) return null
    const L = efLayout(rect.width, rect.height)
    const sx = (clientX - rect.left - rect.width / 2) / L.k
    const sy = (clientY - rect.top - rect.height / 2) / L.k
    const stg = efStage(L, { top: 52, bot: 26 })
    const g = efGeom(stg, { cw: 50, ch: 21.6 })
    return { x: (sx - g.ox) / g.s, y: (g.oy - sy) / g.s }
  }

  function hitKey(p, key) {
    const s = SLOT[key]
    if (!p || !s) return null
    return Math.abs(p.x - s.cx) <= s.w / 2 + 2.4 && Math.abs(p.y - s.cy) <= s.h / 2 + 2.4 ? key : null
  }

  function startDrag(key, e) {
    const cur = S.current
    if (cur.tab !== 2 || cur.inst[key]) return
    dragRef.current = { key, x0: e.clientX, y0: e.clientY, moved: false, over: null }
    setDragUI({ key, x: e.clientX, y: e.clientY, over: null })
    cur.drag = { key, over: null }
    lastKey.current = ''
  }

  useEffect(() => {
    const onMove = (ev) => {
      const d = dragRef.current
      if (!d) return
      if (Math.hypot(ev.clientX - d.x0, ev.clientY - d.y0) > 6) d.moved = true
      const over = hitKey(slotCM(ev.clientX, ev.clientY), d.key)
      d.over = over
      S.current.drag = { key: d.key, over }
      setDragUI({ key: d.key, x: ev.clientX, y: ev.clientY, over })
      lastKey.current = ''
      if (d.moved && ev.cancelable) ev.preventDefault()
    }
    const onUp = (ev) => {
      const d = dragRef.current
      if (!d) return
      dragRef.current = null
      lastDrop.current = performance.now()
      S.current.drag = null
      setDragUI(null)
      lastKey.current = ''
      const over = hitKey(slotCM(ev.clientX, ev.clientY), d.key)
      if (!d.moved || over === d.key) {
        install(d.key)
      } else {
        S.current.msg = `「${NAMES[d.key]}」要落在台面同名的虚框里 —— 看虚框在哪儿再拖一次`
        ding('warn')
        bump((v) => v + 1)
      }
    }
    window.addEventListener('pointermove', onMove, { passive: false })
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
  }, [])

  function setStage(n) {
    const cur = S.current
    cur.stage = n
    cur.closed = false
    cur.phase = 'idle'
    cur.tms = 0
    cur.offDone = false
    cur.mutDone = false
    cur.I0 = I_L0
    cur.msg = n === 2 ? '②通电自感：点开关合闸，灯 A 立刻亮、灯 B 慢慢亮（自感阻碍电流增大）'
      : n === 3 ? '③断电自感：先合闸等线圈电流升到 3 A，再断开 —— 灯 B 只闪一下，随即熄灭'
        : '④互感：合闸/断开原边，副线圈的灯 B 闪一下；原边通稳定直流时副边没有电压'
    /* 换阶段只换接线：灯 B 在②串线圈、③与 L 并联、④当副边灯 */
    if (n === 3) cur.I0 = I_L0
    lastKey.current = ''
    ding('ok')
    bump((v) => v + 1)
  }

  function toggleSwitch() {
    const cur = S.current
    const cnt = Object.values(cur.inst).filter(Boolean).length
    if (cnt < 6) {
      cur.msg = '器材还没装齐，先按顺序装好 6 件'
      ding('warn')
      lastKey.current = ''
      bump((v) => v + 1)
      return
    }
    const Lv = Lof(cur.iron)
    cur.offDone = false
    cur.mutDone = false
    if (cur.stage === 2) {
      cur.closed = !cur.closed
      cur.phase = cur.closed ? 'on' : 'idle'
      cur.tms = 0
      cur.msg = cur.closed ? '合闸：灯 A 立刻亮，灯 B 慢慢亮（自感阻碍电流增大）' : '断开：两灯同时灭（本电路断开时没有续流回路）'
    } else if (cur.stage === 3) {
      if (!cur.closed) {
        cur.closed = true
        cur.phase = 'on'
        cur.tms = 0
        cur.msg = '合闸：线圈电流慢慢升到 3 A，等几秒再断开'
      } else {
        cur.I0 = Math.max(0.02, coilIL(cur.tms, Lv))
        cur.closed = false
        cur.phase = 'off'
        cur.tms = 0
        cur.msg = `断开：L 里 ${cur.I0.toFixed(2)} A 只能挤过灯 → 闪亮一下（峰值 ${(lampP(cur.I0) / SI.P_LAMP).toFixed(0)} 倍额定）`
        ding('ok')
      }
    } else if (cur.stage === 4) {
      cur.closed = !cur.closed
      cur.phase = cur.closed ? 'make' : 'break'
      cur.tms = 0
      cur.msg = cur.closed ? '合闸：原边电流增大 → 副边感应出 ε₂，灯闪一下' : '断开：原边电流减小 → 副边 ε₂ 反向，灯再闪一下'
      ding('ok')
    }
    lastKey.current = ''
    bump((v) => v + 1)
  }

  function toggleCore() {
    const cur = S.current
    if (cur.stage < 2) return
    cur.iron = !cur.iron
    cur.msg = cur.iron ? `铁芯插到底：L = ${fmtH(Lof(true))}，τ 变 3 倍` : `铁芯拔出：L = ${fmtH(Lof(false))}`
    lastKey.current = ''
    ding('ok')
    bump((v) => v + 1)
  }

  /* 点台面上的开关本体 / 线圈本体（插拔铁芯） */
  function tapCanvas(e) {
    const canvas = canvasRef.current
    const cur = S.current
    if (!canvas || cur.tab !== 2) return
    if (Object.values(cur.inst).filter(Boolean).length < 6) return
    const rect = canvas.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const L = efLayout(rect.width, rect.height)
    const sx = (e.clientX - rect.left - rect.width / 2) / L.k
    const sy = (e.clientY - rect.top - rect.height / 2) / L.k
    const stage = efStage(L, { top: 52, bot: 26 })
    const g = efGeom(stage, { cw: 50, ch: 21.6 })
    const S0 = swSolid(g, SLOT.sw)
    const pad = S0.w * 0.1
    if (sx > S0.x0 - pad && sx < S0.x1 + pad && sy > S0.y0 - pad && sy < S0.y1 + pad) {
      toggleSwitch()
      return
    }
    if (cur.stage !== 4) {
      const cs = coilSolid(g, SLOT.coil)
      const cp = cs.w * 0.16
      if (sx > cs.x0 - cp && sx < cs.x1 + cp && sy > cs.y0 - cp && sy < cs.y1 + cp) toggleCore()
    }
  }

  function record() {
    const cur = S.current
    const Lv = Lof(cur.iron)
    let row
    if (cur.stage === 2) row = { c: '通电自感', L: fmtH(Lv), v: `τ = ${fmtTau(tauOn(Lv))}` }
    else if (cur.stage === 3) row = { c: '断电自感', L: fmtH(Lv), v: `τ′ = ${fmtTau(tauOff(Lv))}` }
    else row = { c: '互感', L: fmtH(Lv), v: `ε₂ = ${fmtV(EM2_PEAK)}` }
    cur.records = [...cur.records, row].slice(-8)
    cur.msg = `已记录：${row.c}，${row.L}，${row.v}`
    lastKey.current = ''
    ding('ok')
    bump((v) => v + 1)
  }

  function clearRecords() {
    S.current.records = []
    S.current.msg = '记录已清空'
    lastKey.current = ''
    bump((v) => v + 1)
  }

  /* ---------- live 卡 ---------- */
  let liveItems
  if (step === 0) {
    liveItems = [
      ['I', fmtI(ui.I), SIF.i, 'I'],
      ['ε_L', fmtV(ui.emf), SIF.u, 'e'],
      ['τ = L/R', fmtTau(ui.tau), EFC.green, 'tau'],
    ]
  } else if (step === 1) {
    liveItems = [
      ['I_L', fmtI(ui.IL), SIF.i, 'IL'],
      ['灯亮度', `${(ui.bright).toFixed(2)}×`, EFC.amber, 'bright'],
      ['τ′ = L/R', fmtTau(ui.tauOff), EFC.green, 'tau'],
    ]
  } else if (step === 2) {
    liveItems = [
      ['L', fmtH(ui.L), SIF.flux, 'L'],
      ['τ', fmtTau(ui.tau), SIF.u, 'tau'],
      ['5τ', fmtTau(5 * ui.tau), SIF.i, 'tau5'],
    ]
  } else {
    liveItems = [
      ['I₁', fmtI(ui.I1), SIF.i, 'I1'],
      ['ε₂', fmtV(ui.e2), SIF.u, 'e2'],
      ['U₂', fmtV(secU(SI.U, SI.N1, ui.n2)), EFC.green, 'U2'],
    ]
  }

  const footNote = compact ? FOOT_COMPACT : FOOT_FULL
  const title = '自感与互感'
  const primaryLabel = !st.run ? LESSON.primaryIdle[step] : done ? LESSON.primaryDone[step] : '正在演示：请观察左侧画布…'

  const ctrlRow = (
    <div style={styles.ctrlRow}>
      {(step === 1 || step === 2) && (
        <button type="button" data-ctrl="iron" style={styles.ctrlBtn} onClick={toggleIron}>
          {ui.iron ? '拔出铁芯（L = 6 H）' : '插入铁芯（L = 18 H）'}
        </button>
      )}
      {step === 3 && (
        <button type="button" data-ctrl="n2" style={styles.ctrlBtn} onClick={toggleN2}>
          {`副线圈换 ${ui.n2 === SI.N2 ? 200 : SI.N2} 匝`}
        </button>
      )}
    </div>
  )

  if (tab === 2) {
    const cnt = Object.values(st.inst).filter(Boolean).length
    const Lv = Lof(st.iron)
    const tauNow = tauOn(Lv)
    const I = st.phase === 'off' ? offI(st.tms, Lv, st.I0)
      : st.stage === 2 ? (st.closed ? onI(st.tms, Lv) : 0)
        : (st.closed ? coilIL(st.tms, Lv) : 0)
    const e2 = st.phase === 'make' ? mutualMake(st.tms) : st.phase === 'break' ? mutualBreak(st.tms) : 0
    return (
      <SceneShell title={title} tab={tab} onTabChange={changeTab} onReset={resetAll} tab1Label={TAB1} tab2Label={TAB2}>
        {dragUI && (
          <div style={{
            position: 'fixed',
            left: Math.round(dragUI.x + 14),
            top: Math.round(dragUI.y + 12),
            zIndex: 999,
            pointerEvents: 'none',
            background: dragUI.over ? 'rgba(46,125,50,0.96)' : 'rgba(21,101,192,0.96)',
            color: '#fff',
            borderRadius: 9,
            padding: '5px 10px',
            fontSize: 11.6,
            fontWeight: 800,
            whiteSpace: 'nowrap',
            boxShadow: '0 6px 16px rgba(0,0,0,0.3)',
          }}
          >
            {NAMES[dragUI.key]}{dragUI.over ? '　松手就位 ✓' : '　拖到台面虚框'}
          </div>
        )}
        <div style={styles.mainCol}>
        <div className="dm-diff" style={{ ...styles.workspace, ...(compact && portrait ? styles.workspaceStack : null) }}>
          <div className="dm-demo" style={{ ...styles.demoPane, ...(compact && portrait ? styles.demoPaneStack : null) }}>
            <div style={styles.canvasWrap}>
              <canvas
                ref={canvasRef}
                data-role="diy-canvas"
                style={{ ...styles.canvasAbs, touchAction: 'none' }}
                onPointerDown={tapCanvas}
                data-stage={st.stage}
                data-inst={cnt}
                data-switch={st.closed ? 1 : 0}
                data-phase={st.phase}
                data-iron={st.iron ? 1 : 0}
                data-i={f2(I)}
                data-e2={f2(e2)}
                data-tau={Math.round(tauNow * 1000)}
                data-rec={st.records.length}
              />
            </div>
          </div>

          <aside className="scene-side" data-mp-keep="1" style={{ ...styles.side, ...(compact ? styles.sideCompact : null) }}>
            <div style={styles.sideScroll}>
              <div style={styles.panelHead}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ ...styles.panelTitle, fontSize: compact ? 14.5 : 16.4, whiteSpace: 'nowrap' }}>🔧 自己动手</div>
                  <div style={{ ...styles.panelSub, fontSize: compact ? 10 : 12.5, whiteSpace: 'nowrap' }}>组装 → 通电 → 断电 → 互感</div>
                </div>
                {!compact && <span style={styles.badge}>RL 回路</span>}
              </div>

              <div style={styles.stageRow}>
                {['① 组装', '② 通电自感', '③ 断电自感', '④ 互感'].map((label, i) => (
                  <button
                    key={label}
                    type="button"
                    data-stage-btn={i + 1}
                    style={{ ...styles.stageBtn, ...(st.stage === i + 1 ? styles.stageOn : null), ...(i + 1 > 1 && cnt < 6 ? styles.disabled : null) }}
                    disabled={i + 1 > 1 && cnt < 6}
                    onClick={() => setStage(i + 1)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div style={styles.subTitle}>器材区　{cnt}/6　（按住拖到台面虚框）</div>
              {T2_KEYS.map((k, i) => (
                <button
                  key={k}
                  type="button"
                  data-install={k}
                  style={{
                    ...styles.paletteItem,
                    ...(st.inst[k] ? styles.paletteOn : null),
                    touchAction: 'none',
                    userSelect: 'none',
                    cursor: st.inst[k] ? 'pointer' : 'grab',
                    opacity: dragUI && dragUI.key === k ? 0.45 : 1,
                  }}
                  onPointerDown={(e) => startDrag(k, e)}
                  onClick={() => {
                    /* 真拖拽在 pointerup 里已经装好；这里只补「纯点击」（含自动化脚本的 .click()） */
                    if (performance.now() - lastDrop.current < 500) return
                    install(k)
                  }}
                  onDragStart={(e) => e.preventDefault()}
                >
                  <span style={styles.paletteNo}>{st.inst[k] ? '✓' : i + 1}</span>
                  <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', minWidth: 0 }}>
                    <b style={{ fontSize: 12.6, color: st.inst[k] ? '#1B5E20' : '#37474F' }}>{INST_DESC[k].n}</b>
                    <span style={{ fontSize: 10.6, color: '#78909C' }}>{INST_DESC[k].d}</span>
                  </span>
                  <span style={{ marginLeft: 'auto', fontSize: 11, color: st.inst[k] ? '#2E7D32' : '#607D8B', whiteSpace: 'nowrap' }}>
                    {st.inst[k] ? '已装·点取下' : '⠿ 拖过去'}
                  </span>
                </button>
              ))}

              {st.stage === 1 && (
                <div style={{ ...styles.tipBox, marginTop: 4 }}>
                  <b>怎么装</b>
                  <div>按住右边一件器材，拖到台面上的虚框里再松手 —— 落下就摆好，不用等。</div>
                  <div>落错位置会有提示；装齐 6 件自动进入②通电自感。</div>
                </div>
              )}

              {st.stage >= 2 && (
                <>
                  <div style={styles.subTitle}>开关（点台面上的开关本体，或按下面按钮）</div>
                  <div style={styles.ctrlRow}>
                    <button type="button" data-act="toggle" style={{ ...styles.ctrlBtn, ...styles.ctrlGo }} onClick={toggleSwitch}>
                      {st.closed ? '断开开关' : '合闸'}
                    </button>
                    <button type="button" data-act="iron" style={styles.ctrlBtn} onClick={toggleCore}>
                      {st.iron ? '拔出铁芯' : '插入铁芯'}
                    </button>
                  </div>
                  <div style={styles.readout} data-role="live">
                    <div><span>自感系数　</span><b style={{ color: '#00695C' }}>{fmtH(Lv)}</b></div>
                    <div><span>τ = L/R　</span><b style={{ color: '#6A1B9A' }}>{fmtTau(tauNow)}</b></div>
                    <div>
                      <span>{st.stage === 2 ? '回路电流' : st.stage === 3 ? '线圈电流' : '原边电流'}　</span>
                      <b style={{ color: '#B26A00' }}>{fmtI(st.stage === 4 ? primaryI(st.tms, st.phase === 'make') : I)}</b>
                    </div>
                    {st.stage === 4 && <div><span>副边 ε₂　</span><b style={{ color: '#C62828' }}>{fmtV(e2)}</b></div>}
                  </div>
                </>
              )}

              {st.stage >= 2 && (
                <>
                  <div style={styles.ctrlRow}>
                    <button type="button" data-act="record" style={{ ...styles.ctrlBtn, ...styles.ctrlGo }} onClick={record}>＋ 记录这一组</button>
                    <button type="button" data-act="clear" style={styles.ctrlBtn} onClick={clearRecords}>清空</button>
                  </div>
                  <div style={styles.recWrap}>
                    <table style={styles.recTable}>
                      <thead>
                        <tr>
                          <th style={styles.th}>#</th>
                          <th style={styles.th}>情形</th>
                          <th style={styles.th}>L</th>
                          <th style={styles.th}>读数</th>
                        </tr>
                      </thead>
                      <tbody>
                        {st.records.length === 0 && (
                          <tr><td style={styles.td} colSpan={4}>还没有记录：做一遍，再点「记录」</td></tr>
                        )}
                        {st.records.map((r, i) => (
                          <tr key={i}>
                            <td style={styles.td}>{i + 1}</td>
                            <td style={styles.td}>{r.c}</td>
                            <td style={styles.td}>{r.L}</td>
                            <td style={styles.td}>{r.v}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div style={styles.tipBox}>
                    <b>看结论</b>
                    <div>线圈**通直流、阻交流**：直流稳态它就是一段 2 Ω 的小电阻，电流照样过</div>
                    <div>它靠磁场储能 W = ½LI²，能量有限 —— 断电后灯只**闪一下**，放完就灭</div>
                    <div>插铁芯 L 变 3 倍 ⇒ τ 也变 3 倍，灯亮得**更慢**</div>
                    <div>互感只在**电流变化**时发生，原边通稳定直流时 ε₂ = 0</div>
                  </div>
                </>
              )}

              <div style={styles.msgLine}>{st.msg || '①按住器材拖到台面虚框；②点开关看两灯；③断开看灯闪一下；④看互感'}</div>
            </div>
          </aside>
        </div>
        <div style={styles.foot}>{footNote}</div>
        </div>
      </SceneShell>
    )
  }

  return (
    <SceneShell title={title} tab={tab} onTabChange={changeTab} onReset={resetAll} tab1Label={TAB1} tab2Label={TAB2}>
      <div style={styles.mainCol}>
      <div className="dm-diff" style={{ ...styles.workspace, ...(compact && portrait ? styles.workspaceStack : null) }}>
        <div className="dm-demo" style={{ ...styles.demoPane, ...(compact && portrait ? styles.demoPaneStack : null) }}>
          {compact && (
            <div className="sh-step-rail" style={styles.railRow}>
              {STEPS.map((item, i) => (
                <button key={item.short} type="button" data-step={i} style={{ ...styles.railBtn, ...(i === step ? styles.railOn : null) }} onClick={() => chooseStep(i)}>
                  {item.short}
                </button>
              ))}
              <button type="button" data-act="primary" style={{ ...styles.railBtn, ...styles.railGo, ...(running ? styles.busy : null) }} disabled={running} onClick={primaryFn}>
                {running ? '演示中…' : done ? '↺ 再演示' : '▶ 演示'}
              </button>
            </div>
          )}
          <div style={styles.canvasWrap}>
            <canvas
              ref={canvasRef}
              style={styles.canvasAbs}
              data-step={step}
              data-t={st.t.toFixed(2)}
              data-done={done ? '1' : '0'}
              data-run={st.run ? '1' : '0'}
              data-iron={ui.iron ? '1' : '0'}
              data-n2={ui.n2}
              data-tau={Math.round(ui.tau * 1000)}
              data-i={ui.I != null ? f2(ui.I) : ''}
              data-e={ui.emf != null ? f2(ui.emf) : ''}
              data-e2={ui.e2 != null ? f2(ui.e2) : ''}
              data-phase={ui.phase || ''}
            />
          </div>
        </div>

        <aside className="scene-side" data-mp-keep="1" style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
          <div style={styles.sideScroll}>
            <div style={styles.panelHead}>
              <div style={{ minWidth: 0 }}>
                <div style={{ ...styles.panelTitle, fontSize: compact ? 14.5 : 16.4, whiteSpace: 'nowrap' }}>{compact ? '自感与互感' : '🌀 自感与互感'}</div>
                <div style={{ ...styles.panelSub, fontSize: compact ? 10 : 12.5, whiteSpace: 'nowrap' }}>{compact ? 'ε = −L·ΔI/Δt · τ = L/R' : RIGHT_TIP}</div>
              </div>
              {!compact && <span style={styles.badge}>电学 · 实验课</span>}
            </div>

            {!compact && (
              <div style={styles.stepRow}>
                {STEPS.map((item, i) => (
                  <button key={item.short} type="button" data-step-btn={i} style={i === step ? styles.stepOn : styles.stepBtn} onClick={() => chooseStep(i)}>
                    {item.short}
                  </button>
                ))}
              </div>
            )}

            {/* 手机横屏（compact）顶栏步骤条已有唯一 ▶ 演示入口，右侧不再重复放一颗 */}
            {!compact && (
              <div style={styles.btnRow}>
                <button
                  type="button"
                  data-act="primary-side"
                  style={{ ...styles.primaryBtn, ...(running ? styles.busy : null) }}
                  disabled={running}
                  onClick={primaryFn}
                >
                  {primaryLabel}
                </button>
              </div>
            )}
            {ctrlRow}

            <div style={styles.liveRow}>
              {liveItems.map(([k, v, c, id]) => (
                <div key={k} data-live={id} style={styles.liveChip}>
                  <span style={styles.liveK}>{k}</span>
                  <b style={{ ...styles.liveV, color: c }}>{v}</b>
                </div>
              ))}
            </div>

            <Section title="实验目的" color="#1565C0"><RichText text={LESSON.purpose} /></Section>
            <Section title="实验原理" color="#6A1B9A"><RichText text={LESSON.principle} /></Section>
            <Section title="实验器材" color="#0277BD"><RichText text={LESSON.apparatus} /></Section>
            <Section title="操作步骤" color="#2E7D32">
              <ol style={styles.ol}>
                {LESSON.steps[step].map((line, i) => <li key={i}><RichText text={line} /></li>)}
              </ol>
            </Section>
            <Section title="注意事项" color="#C62828">
              <ul style={styles.ul}>
                {LESSON.notes[step].map((line, i) => <li key={i}><RichText text={line} /></li>)}
              </ul>
            </Section>
            <Section title="实验结论" color="#E65100"><div><RichText text={LESSON.conclusion[step]} /></div></Section>
          </div>
        </aside>
      </div>
      <div style={styles.foot}>{footNote}</div>
      </div>
    </SceneShell>
  )
}

const INST_DESC = {
  acc: { n: '6 V 蓄电池', d: '三格 2 V，供 6 V 直流' },
  sw: { n: '单刀开关', d: 'NB 实拍底座 + 矢量刀身' },
  lampA: { n: '小灯泡 A', d: '6 V / 2 W，②里串 2 Ω 对照' },
  lampB: { n: '小灯泡 B', d: '6 V / 2 W，②串线圈、③④做并联/副边' },
  coil: { n: '自感线圈 L', d: 'Ø46×95 mm，可插铁芯' },
  trans: { n: '可拆变压器', d: '原 200 匝 / 副 400 匝，共铁芯' },
}

function Section({ title, color, children }) {
  return (
    <div style={styles.section}>
      <div style={{ ...styles.sectionHead, color }}>{title}</div>
      <div style={styles.sectionBody}>{children}</div>
    </div>
  )
}

const styles = {
  /* .scene-main 是 flex 行容器：左右两栏 + 底部脚注必须一起包在同一个列容器里，
     否则脚注会被当成第三列，右侧多出一块空白区 */
  mainCol: { flex: 1, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column' },
  workspace: { display: 'flex', flex: 1, minHeight: 0, gap: 8, padding: 8 },
  workspaceStack: { flexDirection: 'column' },
  demoPane: { flex: '1 1 62%', minWidth: 0, display: 'flex', flexDirection: 'column', minHeight: 0 },
  demoPaneStack: { flex: '1 1 46%' },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvasAbs: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 14, background: '#070D1A', boxShadow: '0 2px 12px rgba(30,60,90,0.10)' },
  side: { flex: '0 0 322px', minWidth: 264, maxWidth: 380, display: 'flex', flexDirection: 'column', background: '#fff', borderRadius: 12, border: '1px solid #e3e9ef', overflow: 'hidden' },
  sideCompact: { flex: '0 0 40%', minWidth: 210, maxWidth: '46%' },
  sideStack: { flex: '1 1 54%', maxWidth: 'none', width: '100%' },
  sideScroll: { overflowY: 'auto', padding: '10px 12px 14px', minHeight: 0 },
  railRow: { display: 'flex', gap: 6, padding: '4px 2px 6px', overflowX: 'auto', flexShrink: 0 },
  railBtn: { flex: '0 0 auto', background: '#fff', color: '#455A64', border: '1px solid #cfd8dc', borderRadius: 14, padding: '4px 9px', fontSize: 11, fontWeight: 700, whiteSpace: 'nowrap' },
  railOn: { background: '#0D47A1', color: '#fff', borderColor: '#0D47A1' },
  railGo: { background: '#2E7D32', color: '#fff', borderColor: '#2E7D32' },
  busy: { opacity: 0.6 },
  panelHead: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 8 },
  panelTitle: { fontWeight: 800, color: '#102A43', letterSpacing: 0.2 },
  panelSub: { color: '#78909C', marginTop: 2 },
  badge: { background: '#E3F2FD', color: '#1565C0', borderRadius: 10, padding: '2px 8px', fontSize: 10.5, fontWeight: 700, whiteSpace: 'nowrap' },
  stepRow: { display: 'flex', gap: 5, marginBottom: 8, flexWrap: 'wrap' },
  stepBtn: { flex: '1 1 auto', background: '#F5F7FA', color: '#546E7A', border: '1px solid #E0E6EC', borderRadius: 8, padding: '5px 6px', fontSize: 11, fontWeight: 700 },
  stepOn: { flex: '1 1 auto', background: '#1565C0', color: '#fff', border: '1px solid #1565C0', borderRadius: 8, padding: '5px 6px', fontSize: 11, fontWeight: 700 },
  btnRow: { marginBottom: 6 },
  primaryBtn: { width: '100%', background: '#FB8C00', color: '#fff', border: 'none', borderRadius: 9, padding: '9px 10px', fontSize: 12.6, fontWeight: 800, cursor: 'pointer' },
  ctrlRow: { display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 },
  ctrlBtn: { flex: '1 1 auto', background: '#F5F7FA', color: '#37474F', border: '1px solid #DDE4EA', borderRadius: 8, padding: '7px 8px', fontSize: 11.6, fontWeight: 700, cursor: 'pointer' },
  ctrlGo: { background: '#1E88E5', borderColor: '#1E88E5', color: '#fff' },
  liveRow: { display: 'flex', gap: 6, marginBottom: 10 },
  liveChip: { flex: 1, background: '#0F1B2C', borderRadius: 9, padding: '6px 8px', display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 },
  liveK: { fontSize: 9.6, color: 'rgba(198,218,240,0.7)' },
  liveV: { fontSize: 13, fontFamily: MONO, whiteSpace: 'nowrap' },
  section: { borderTop: '1px solid #EDF1F5', paddingTop: 8, marginTop: 8 },
  sectionHead: { fontSize: 12.2, fontWeight: 800, marginBottom: 4 },
  sectionBody: { fontSize: 11.8, color: '#37474F', lineHeight: 1.62 },
  ol: { margin: 0, paddingLeft: 18 },
  ul: { margin: 0, paddingLeft: 16 },
  stageRow: { display: 'flex', gap: 5, marginBottom: 9, flexWrap: 'wrap' },
  stageBtn: { flex: '1 1 auto', background: '#F5F7FA', color: '#546E7A', border: '1px solid #E0E6EC', borderRadius: 8, padding: '6px 5px', fontSize: 11, fontWeight: 700, whiteSpace: 'nowrap' },
  stageOn: { background: '#00897B', color: '#fff', borderColor: '#00897B' },
  disabled: { opacity: 0.45 },
  subTitle: { fontSize: 11.4, fontWeight: 800, color: '#546E7A', margin: '2px 0 5px' },
  paletteItem: { width: '100%', display: 'flex', alignItems: 'center', gap: 8, background: '#FAFCFE', border: '1px solid #E3E9EF', borderRadius: 9, padding: '6px 8px', marginBottom: 5, cursor: 'pointer', textAlign: 'left' },
  paletteOn: { background: '#E8F5E9', borderColor: '#A5D6A7' },
  paletteNo: { width: 18, height: 18, borderRadius: 9, background: '#ECEFF1', color: '#546E7A', fontSize: 10.5, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  readout: { background: '#F7FAFC', border: '1px dashed #CFD8DC', borderRadius: 9, padding: '7px 9px', fontSize: 11.6, color: '#37474F', display: 'flex', flexDirection: 'column', gap: 3, marginBottom: 8 },
  recWrap: { overflowX: 'auto', marginBottom: 8 },
  recTable: { width: '100%', borderCollapse: 'collapse', fontSize: 11 },
  th: { textAlign: 'left', padding: '4px 6px', background: '#EEF3F7', color: '#546E7A', fontWeight: 800, borderBottom: '1px solid #DDE4EA', whiteSpace: 'nowrap' },
  td: { padding: '4px 6px', borderBottom: '1px solid #F0F4F7', color: '#37474F', whiteSpace: 'nowrap' },
  tipBox: { background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 9, padding: '7px 9px', fontSize: 11.2, color: '#5D4037', lineHeight: 1.6, marginBottom: 8 },
  msgLine: { fontSize: 11.2, color: '#607D8B', lineHeight: 1.5, marginTop: 4 },
  foot: { padding: '5px 12px', background: '#F5F7FA', borderTop: '1px solid #E3E9EF', fontSize: 11, color: '#607D8B' },
}





