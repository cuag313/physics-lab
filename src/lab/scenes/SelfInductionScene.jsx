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
  SIF, SLOT, STAGE_SLOTS, drawBench,
  accumSolid, drawAccum, lampSolid, drawLamp, swSolid, drawSwitch,
  coilSolid, drawCoil, transSolid, drawTransformer,
  wirePath, flowDots, symBatteryV, symSwitchH, symCoilV, symLamp, symTransformerPair, postMark, TX_DX_R,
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
    '**② 断电自感**：电流减小 ⇒ ε_L **维持原电流**；L 与灯并联时，L 的电流只能经灯流过，灯闪亮一下。',
    '**③ 自感系数**：L = μN²S/l，匝数越多、截面积越大、插铁芯（μ 大），L 越大；τ = L/R。',
    '**④ 互感**：一个线圈的电流变化，在另一个线圈里激起 ε₂ = M·dI₁/dt；变压器 U₁/U₂ = n₁/n₂，通直流阻交流（X_L = 2πfL）。',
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

/** 线圈符号：直接按目标上下端画（半圆相接，不叠） */
function symCoilFit(ctx, x, y0, y1, opts) {
  symCoilV(ctx, x, y0, y1, opts)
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

/** 定值电阻（陶瓷方块 + 两道光环），Tab2 支路 A 的 2 Ω */
function drawResBlock(ctx, x, y, w = 26, h = 12, label = '2 Ω') {
  ctx.save()
  const gd = ctx.createLinearGradient(x, y - h / 2, x, y + h / 2)
  gd.addColorStop(0, '#E8DCC2')
  gd.addColorStop(0.5, '#CBB896')
  gd.addColorStop(1, '#A8926E')
  ctx.fillStyle = gd
  rr(ctx, x, y - h / 2, w, h, 2.4)
  ctx.fill()
  ctx.strokeStyle = 'rgba(60,48,30,0.55)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  ctx.fillStyle = 'rgba(58,96,150,0.85)'
  ctx.fillRect(x + w * 0.24, y - h / 2, w * 0.08, h)
  ctx.fillStyle = 'rgba(150,40,40,0.85)'
  ctx.fillRect(x + w * 0.6, y - h / 2, w * 0.08, h)
  ctx.restore()
  txt(ctx, label, x + w / 2, y + h / 2 + 9, { color: 'rgba(206,222,238,0.8)', fs: 7.4, weight: 800, align: 'center', font: MONO })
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
  const xb = ax1 - 50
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
  symCoilFit(ctx, xb, cTop, cBot, { turns: 9, core: ui.iron ? 1 : 0, on, label: '' })
  symLamp(ctx, lx, yB, { bright: ui.bright })

  txt(ctx, '开关 K', sx - 26, yT - 15, { color: SIF.sub, fs: 8, weight: 800, align: 'right' })
  txt(ctx, '灯 B', lx + 20, yB + 4, { color: SIF.sub, fs: 8, weight: 800 })
  txt(ctx, 'L', xb + 20, cTop - 2, { color: hexA(SIF.i, 0.95), fs: 9, weight: 900, font: MONO })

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
  symCoilFit(ctx, xm, cTop, cBot, { turns: 9, core: ui.iron ? 1 : 0, on: offPhase ? nLoop : nSupply, label: '' })
  symLamp(ctx, xb, yMid, { bright: lampBright })

  txt(ctx, '开关 K', sx - 26, yT - 15, { color: SIF.sub, fs: 8, weight: 800, align: 'right' })
  txt(ctx, '灯（与 L 并联）', xb - 24, yMid + 3, { color: SIF.sub, fs: 8, weight: 800, align: 'right' })
  txt(ctx, 'L', xm + 22, cTop - 2, { color: hexA(SIF.i, 0.95), fs: 9, weight: 900, font: MONO })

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
  txt(ctx, `I_L = ${fmtI(ui.IL)}　U_灯 = ${fmtV(ui.IL * SI.R_LAMP)}　τ′ = ${fmtTau(ui.tauOff)}`, xa + 22, by + 26, {
    color: SIF.i, fs: 9, weight: 800, font: MONO,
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
  const cLen = Math.max(110, Math.min(cH * 0.56, 220))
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
  txt(ctx, '自感线圈 n = 200 匝', coilX, cBot + 24, { color: SIF.sub, fs: 9, weight: 800, align: 'center' })
  txt(ctx, ui.iron ? '铁芯插到底：L 涨到 18 H' : '空心：L = 6 H（铁芯还在桌上）', coilX, cBot + 40, {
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

  /* 读数牌下方：为什么插铁芯 L 变大 */
  const whyY = ay0 + 12 + chips.length * 34 + 16
  txt(ctx, '为什么插铁芯 L 变大？', chipX, whyY, { color: EFC.ink, fs: 9.4, weight: 900 })
  const lines = [
    '铁芯的 μ 是空气的几千倍，',
    '同样电流下磁通量大得多，',
    '「阻碍电流变化」的本领更大。',
    '',
    'N 加倍 → L 变 4 倍（L ∝ N²）；',
    'S 变大、l 变短 → L 变大。',
  ]
  lines.forEach((s, i) => txt(ctx, s, chipX, whyY + 20 + i * 16, { color: 'rgba(210,228,244,0.86)', fs: 8.4, weight: 700 }))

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
  const txDx = txH * TX_DX_R
  const xPri = cx - txDx
  const xSec = cx + txDx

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
  acc: '蓄电池', sw: '开关', lampA: '灯 A', lampB: '灯 B', coil: '自感线圈', trans: '可拆变压器',
}

function drawT2(ctx, W, H, st) {
  drawSpace(ctx, W, H)
  const LY = efLayout(W, H)
  const stage = efStage(LY, { top: 52, bot: 26 })
  const g = efGeom(stage, { cw: 50, ch: 21.6 })
  drawBench(ctx, g)

  const slots = STAGE_SLOTS[st.stage] || STAGE_SLOTS[1]
  if (st.stage === 1) {
    /* 组装位的虚框：变压器太大，①底排另给一个不压灯/开关的位置 */
    const GHOST = { trans: { cx: 0.4, cy: -1.4, w: 13.0, h: 13.0 } }
    for (const k of [...slots, 'trans']) {
      if (st.inst[k]) continue
      const s = GHOST[k] || SLOT[k]
      drawGhost(ctx, {
        x: g.X(s.cx - s.w / 2), y: g.Y(s.cy + s.h / 2),
        w: s.w * g.s, h: s.h * g.s, label: NAMES[k],
      })
    }
  }

  const A = accumSolid(g, SLOT.acc)
  const S = swSolid(g, SLOT.sw)
  const iron = st.iron
  const Lv = Lof(iron)
  const yLo = g.Y(-1.6)
  const yHi1 = g.Y(11.5)
  const yHi2 = g.Y(11.0)

/* ---------- 阶段②：通电自感（A 支路：灯 + 2 Ω ｜ B 支路：灯 + 线圈） ---------- */
  if (st.stage === 2) {
    const LA = lampSolid(g, SLOT.lampA)
    const LB = lampSolid(g, SLOT.lampB)
    const C = coilSolid(g, SLOT.coil)
    const nOn = st.closed ? clamp(onI(st.tms, Lv) / I_ON, 0, 1) : 0

    /* 先摆器件、后走线：导线压在实拍件上，才看得出接的是哪个接线柱 */
    drawAccum(ctx, g, { slot: SLOT.acc })
    drawSwitch(ctx, g, { closed: st.closed, slot: SLOT.sw })
    drawLamp(ctx, g, SLOT.lampA, { bright: st.closed ? 0.81 : 0, label: '灯 A（串 2 Ω）' })
    drawLamp(ctx, g, SLOT.lampB, { bright: st.closed ? onBright(st.tms, Lv) : 0, label: '灯 B（串线圈）' })
    drawCoil(ctx, g, { core: iron ? 1 : 0, flux: nOn, label: `线圈 L = ${fmtH(Lv)}`, slot: SLOT.coil })

    const rA = [[A.pos.x, A.pos.y], [A.pos.x, g.Y(7.9)], [S.hinge.x, g.Y(7.9)], [S.hinge.x, S.hinge.y]]
    const rTop = [[S.hit.x, S.hit.y], [S.hit.x, yHi1], [LA.a.x, yHi1], [LA.a.x, LA.a.y]]
    const rTopB = [[S.hit.x, S.hit.y], [S.hit.x, yHi2], [LB.a.x, yHi2], [LB.a.x, LB.a.y]]
    const rB = [[LB.b.x, LB.b.y], [LB.b.x, g.Y(10.4)], [C.a.x, g.Y(10.4)], [C.a.x, C.a.y]]
    const rRet = [
      [C.b.x, C.b.y], [g.X(14.6), C.b.y], [g.X(14.6), yLo], [g.X(-22.6), yLo],
      [g.X(-22.6), g.Y(9.9)], [A.neg.x, g.Y(9.9)], [A.neg.x, A.neg.y],
    ]
    for (const r of [rA, rTop, rTopB, rB, rRet]) wirePath(ctx, r, { on: nOn })
    if (nOn > 0.03) {
      for (const r of [rA, rTop, rTopB, rB, rRet]) flowDots(ctx, r, { phase: st.t * 0.5, on: nOn, gap: 30 })
    }

    /* 支路 A 的 2 Ω 定值电阻（与线圈直流电阻相等，两灯稳态一样亮） */
    const rx = LA.b.x + 9
    const ry = LA.b.y
    wirePath(ctx, [[LA.b.x, LA.b.y], [rx, ry]], { on: nOn })
    drawResBlock(ctx, rx, ry, 26, 12, '2 Ω')
    wirePath(ctx, [[rx + 26, ry], [rx + 26, yLo]], { on: nOn })
    for (const p of [A.pos, A.neg, S.hinge, S.hit, LA.a, LA.b, LB.a, LB.b, C.a, C.b]) postMark(ctx, p)
  }

  /* ---------- 阶段③：断电自感（L ∥ 灯） ---------- */
  if (st.stage === 3) {
    const C = coilSolid(g, SLOT.coilLow)
    const LC = lampSolid(g, SLOT.lampC)
    const offPhase = st.phase === 'off'
    const I = offPhase ? offI(st.tms, Lv, st.I0) : (st.closed ? coilIL(st.tms, Lv) : 0)
    const nOn = clamp(I / I_L0, 0, 1)
    const supply = st.closed && !offPhase
    const lampBright = offPhase ? brightOf(lampP(I)) : brightOf(lampP(SI.U / SI.R_LAMP))

    drawAccum(ctx, g, { slot: SLOT.acc })
    drawSwitch(ctx, g, { closed: supply, slot: SLOT.sw })
    drawCoil(ctx, g, { core: iron ? 1 : 0, flux: nOn, label: `线圈 L = ${fmtH(Lv)}`, slot: SLOT.coilLow })
    drawLamp(ctx, g, SLOT.lampC, { bright: lampBright, label: '灯（与 L 并联）' })

    const rA = [[A.pos.x, A.pos.y], [A.pos.x, g.Y(7.9)], [S.hinge.x, g.Y(7.9)], [S.hinge.x, S.hinge.y]]
    const rL = [[S.hit.x, S.hit.y], [S.hit.x, yHi1], [C.a.x, yHi1], [C.a.x, C.a.y]]
    const rLamp = [[S.hit.x, S.hit.y], [S.hit.x, yHi2], [LC.a.x, yHi2], [LC.a.x, LC.a.y]]
    const rRet = [
      [C.b.x, C.b.y], [g.X(3.6), C.b.y], [g.X(3.6), yLo], [g.X(-22.6), yLo],
      [g.X(-22.6), g.Y(9.9)], [A.neg.x, g.Y(9.9)], [A.neg.x, A.neg.y],
    ]
    const rRet2 = [[LC.b.x, LC.b.y], [g.X(12.4), LC.b.y], [g.X(12.4), yLo], [g.X(3.6), yLo]]
    for (const r of [rA, rL, rLamp]) wirePath(ctx, r, { on: supply ? nOn : 0 })
    wirePath(ctx, rRet, { on: supply ? nOn : 0 })
    wirePath(ctx, rRet2, { on: supply ? nOn : 0 })
    if (supply && nOn > 0.03) for (const r of [rA, rL, rLamp]) flowDots(ctx, r, { phase: st.t * 0.6, on: nOn, gap: 28 })

    /* 断电：L 与灯组成自感回路 —— L 下 → 底母线 → 灯下 → 灯上 → 顶 → L 上 */
    if (offPhase) {
      const l1 = [[C.b.x, C.b.y], [g.X(3.6), C.b.y], [g.X(3.6), yLo], [g.X(12.4), yLo], [g.X(12.4), LC.b.y], [LC.b.x, LC.b.y]]
      const l2 = [[LC.a.x, LC.a.y], [LC.a.x, yHi2], [C.a.x, yHi2], [C.a.x, C.a.y]]
      wirePath(ctx, l1, { on: nOn, w: 2.8 })
      wirePath(ctx, l2, { on: nOn, w: 2.8 })
      flowDots(ctx, l1, { phase: st.t * 1.1, on: nOn, gap: 24 })
      flowDots(ctx, l2, { phase: st.t * 1.1, on: nOn, gap: 24 })
    }
    for (const p of [A.pos, A.neg, S.hinge, S.hit, C.a, C.b, LC.a, LC.b]) postMark(ctx, p)
  }

  /* ---------- 阶段④：互感（可拆变压器） ---------- */
  if (st.stage === 4) {
    const T = transSolid(g, SLOT.trans)
    const LD = lampSolid(g, SLOT.lampD)
    const e2 = st.phase === 'make' ? mutualMake(st.tms) : st.phase === 'break' ? mutualBreak(st.tms) : 0
    const fluxN = clamp(Math.abs(e2) / EM2_PEAK, 0, 1)
    const live = st.phase === 'make'
    const n1 = clamp(primaryI(st.tms, live) / (SI.U / SI.R1), 0, 1)
    const secOn = fluxN > 0.06 ? 1 : 0
    const yHiT = g.Y(9.6)
    const yMid = g.Y(0.4)

    drawAccum(ctx, g, { slot: SLOT.acc })
    drawSwitch(ctx, g, { closed: live, slot: SLOT.sw })
    drawTransformer(ctx, g, { flux: fluxN, phase: st.t, label: '可拆变压器（原 200 / 副 400 匝）', slot: SLOT.trans })
    drawLamp(ctx, g, SLOT.lampD, { bright: secBright(e2), label: '副边灯' })

    const rA = [[A.pos.x, A.pos.y], [A.pos.x, g.Y(7.9)], [S.hinge.x, g.Y(7.9)], [S.hinge.x, S.hinge.y]]
    const rP = [[S.hit.x, S.hit.y], [S.hit.x, yHiT], [T.p1.x, yHiT], [T.p1.x, T.p1.y]]
    const rP2 = [
      [T.p2.x, T.p2.y], [T.p2.x, yLo], [g.X(-22.6), yLo],
      [g.X(-22.6), g.Y(9.9)], [A.neg.x, g.Y(9.9)], [A.neg.x, A.neg.y],
    ]
    const rS1 = [[T.s1.x, T.s1.y], [T.s1.x, yHiT], [LD.a.x, yHiT], [LD.a.x, LD.a.y]]
    const rS2 = [[T.s2.x, T.s2.y], [g.X(9.8), T.s2.y], [g.X(9.8), yMid], [g.X(20.4), yMid]]
    const rS3 = [[LD.b.x, LD.b.y], [g.X(20.4), LD.b.y], [g.X(20.4), yMid]]
    for (const r of [rA, rP, rP2]) wirePath(ctx, r, { on: live ? n1 : 0 })
    for (const r of [rS1, rS2, rS3]) wirePath(ctx, r, { on: secOn })
    if (live && n1 > 0.03) for (const r of [rA, rP, rP2]) flowDots(ctx, r, { phase: st.t * 0.7, on: n1, gap: 28 })
    if (secOn) flowDots(ctx, rS1, { phase: st.t * 1.2, on: 1, gap: 26 })
    for (const p of [A.pos, A.neg, S.hinge, S.hit, T.p1, T.p2, T.s1, T.s2, LD.a, LD.b]) postMark(ctx, p)
  }

  /* ---------- 底部提示 ---------- */
  if (st.stage === 1) {
    const cnt = Object.values(st.inst).filter(Boolean).length
    drawPill(ctx, 0, stage.bot - 4, `已装 ${cnt}/6 件　${cnt === 6 ? '器材齐了，去②通电自感' : '按右侧器材区顺序装'}`,
      { color: cnt === 6 ? EFC.green : EFC.ink, fs: 8.6 })
  } else if (st.stage === 2) {
    drawPill(ctx, 0, stage.bot - 4, st.closed
      ? `合闸：灯 A 立刻亮，灯 B 慢慢亮　I = ${fmtI(onI(st.tms, Lv))}　τ = ${fmtTau(tauOn(Lv))}`
      : '点开关合闸：灯 A 立刻亮，灯 B 越来越亮', { color: EFC.ink, fs: 8.6 })
  } else if (st.stage === 3) {
    const I = st.phase === 'off' ? offI(st.tms, Lv, st.I0) : coilIL(st.tms, Lv)
    drawPill(ctx, 0, stage.bot - 4, st.phase === 'off'
      ? `断电：灯闪亮！I = ${fmtI(I)}　峰值 ${(lampP(st.I0) / SI.P_LAMP).toFixed(0)} 倍额定`
      : (st.closed ? `合闸：线圈电流升到 ${fmtI(I)}（等 3 A）` : '点开关合闸 → 等线圈电流到 3 A → 再断开看闪亮'),
    { color: st.phase === 'off' ? SIF.i : EFC.ink, fs: 8.6 })
  } else if (st.stage === 4) {
    const e2 = st.phase === 'make' ? mutualMake(st.tms) : st.phase === 'break' ? mutualBreak(st.tms) : 0
    drawPill(ctx, 0, stage.bot - 4, st.phase === 'idle'
      ? '合闸/断开原边：副边灯就闪一下（互感）'
      : `ε₂ = ${fmtV(e2)}　副边灯 ${(secBright(e2)).toFixed(2)} 倍额定`,
    { color: Math.abs(e2) > 1 ? SIF.u : EFC.ink, fs: 8.6 })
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
          if (st.phase === 'off' && st.tms > 6 * tauOff(Lv) && st.tms > 0.6) st.phase = 'idle'
          if (st.phase === 'break' && st.tms > 6 * TAU1) st.phase = 'idle'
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
    cur.msg = cur.inst[key] ? `已装上「${NAMES[key]}」` : `已取下「${NAMES[key]}」`
    const cnt = Object.values(cur.inst).filter(Boolean).length
    if (cnt === 6 && cur.stage === 1) {
      cur.stage = 2
      cur.msg = '器材齐了：点台面上的开关合闸，看灯 A 立刻亮、灯 B 慢慢亮'
      ding('ok')
    } else {
      ding(cur.inst[key] ? 'ok' : 'warn')
    }
    lastKey.current = ''
    bump((v) => v + 1)
  }

  function setStage(n) {
    const cur = S.current
    cur.stage = n
    cur.closed = false
    cur.phase = 'idle'
    cur.tms = 0
    cur.I0 = I_L0
    cur.msg = n === 2 ? '点开关合闸：灯 A 立刻亮，灯 B 由暗到亮'
      : n === 3 ? '先合闸等线圈电流升到 3 A，再断开看灯闪亮'
        : '点开关通、断原边，看副边灯闪一下'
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
      const cs = coilSolid(g, cur.stage === 3 ? SLOT.coilLow : SLOT.coil)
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

              <div style={styles.subTitle}>器材区　{cnt}/6</div>
              {['acc', 'sw', 'lampA', 'lampB', 'coil', 'trans'].map((k, i) => (
                <button
                  key={k}
                  type="button"
                  data-install={k}
                  style={{ ...styles.paletteItem, ...(st.inst[k] ? styles.paletteOn : null) }}
                  onClick={() => install(k)}
                >
                  <span style={styles.paletteNo}>{i + 1}</span>
                  <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', minWidth: 0 }}>
                    <b style={{ fontSize: 12.6, color: st.inst[k] ? '#1B5E20' : '#37474F' }}>{INST_DESC[k].n}</b>
                    <span style={{ fontSize: 10.6, color: '#78909C' }}>{INST_DESC[k].d}</span>
                  </span>
                  <span style={{ marginLeft: 'auto', fontSize: 11, color: st.inst[k] ? '#2E7D32' : '#90A4AE' }}>{st.inst[k] ? '✓ 已装' : '点击装'}</span>
                </button>
              ))}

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
                    <div>插铁芯 L 变 3 倍 ⇒ τ 也变 3 倍，灯亮得**更慢**</div>
                    <div>断电自感：I₀ = 3 A 挤过灯，峰值 **81 倍**额定</div>
                    <div>互感只在**电流变化**时发生，稳定直流没有 ε₂</div>
                  </div>
                </>
              )}

              <div style={styles.msgLine}>{st.msg || '按①顺序装器材；②里点开关看两灯；③里断开看闪亮；④里看互感'}</div>
            </div>
          </aside>
        </div>
      </SceneShell>
    )
  }

  return (
    <SceneShell title={title} tab={tab} onTabChange={changeTab} onReset={resetAll} tab1Label={TAB1} tab2Label={TAB2}>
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
    </SceneShell>
  )
}

const INST_DESC = {
  acc: { n: '6 V 蓄电池', d: '三格 2 V，容量足够线圈升到 3 A' },
  sw: { n: '单刀开关', d: 'NB 实拍底座 + 矢量刀身' },
  lampA: { n: '小灯泡 A', d: '6 V / 2 W，串 2 Ω 作对照' },
  lampB: { n: '小灯泡 B', d: '6 V / 2 W，与线圈 L 串联' },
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





