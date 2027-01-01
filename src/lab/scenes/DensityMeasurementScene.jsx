/**
 * DensityMeasurementScene.jsx — 「测量物质密度」场景（Tab1 四步演示 + Tab2 自己动手）
 *
 * Tab1 设计坐标 720×480（居中 0,0），与 Tab2 共用 densityRig.js（PPC = 7.0 px/cm，1:1 实物折算）：
 *   托盘天平（200 g，感量 0.2 g）在左（BX=−190），砝码盒居中（WBX=−22），量筒（100 mL，分度 1 mL）在右（CYX=116），
 *   烧杯（BKX=185）、石块（STX=240）、盐水瓶（BRX=300）依次摆在桌面（DESK_Y=132）。
 * 四步：① 认器材 ② 测石块密度（排水法）③ 测盐水密度（剩余法）④ 误差辨析（沾水偏大）。
 * 右侧六栏（实验目的 / 原理 / 器材 / 操作步骤 / 注意事项 / 实验结论）全部走 RichText，关键条件与数值 **加粗**。
 */
import React, { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import { useStageLayout } from '../utils/stageLayout'
import RichText from '../ui/RichText'
import NbDensityLab from './NbDensityLab'
import { useHideMobileFit } from '../ui/MobileZoom'
import {
  STONE, BRINE, STONE_DEFAULT, BRINE_DEFAULT, weightValue,
} from './densityModel'
import {
  DESK_Y, BX, WBX, CYX, BKX, STX, BRX, CYL_TOP, CYL_Y0,
  drawRoom, drawBalance, drawWeightBox, drawCylinder, drawBeaker, drawStone, drawBrineBottle,
  drawPouringBeaker, pourFlowFraction, cylY, card, txt, rr, solveBalance, FONT,
} from './densityRig'

const DESIGN_W = 720
const DESIGN_H = 480
const CLEAN_TOP = -104
const CLEAN_VIEW_W = 660
const MONO = 'Consolas, "Courier New", monospace'
const C_RED = '#C62828'
const C_BLUE = '#1565C0'
const C_TEAL = '#00838F'
const C_ORANGE = '#E65100'
const C_GREEN = '#2E7D32'

const DUR = [5.2, 8.4, 8.0, 5.2]

/* ---------------- 音效（叮） ---------------- */
let audioCtx = null
function ensureAudio() {
  try {
    if (!audioCtx) {
      const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)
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
      o.connect(g)
      g.connect(audioCtx.destination)
      o.start(audioCtx.currentTime + t0)
      o.stop(audioCtx.currentTime + t0 + dur)
    }
    mk(1568, 0, 0.16)
    mk(2093, 0.07, 0.22)
  } catch { /* ignore */ }
}

/* ---------------- 侧栏文案（RichText：**加粗**） ---------------- */
const LESSON = {
  purpose: '用**天平和量筒**测固体、液体的**密度**，学会**排水法**与**剩余法**。',
  principle: '**ρ = m / V**。质量用**天平**测；不规则固体的体积用**排水法**：**V = V₂ − V₁**（1 mL = 1 cm³）。\n液体用**剩余法**：**ρ = (m₁ − m₂) / V**。',
  apparatus: '**托盘天平**（200 g，感量 0.2 g）、**砝码盒**（100/50/20/20/10/5 g）、镊子、**量筒**（100 mL，分度 1 mL）、烧杯、盐水、石块、细线、水。',
}

const STEPS = [
  { short: '① 认器材', name: '认器材' },
  { short: '② 测石块', name: '排水法' },
  { short: '③ 测盐水', name: '剩余法' },
  { short: '④ 误差辨析', name: '误差' },
]

const STEP_GUIDE = [
  [
    '认器材：**天平测质量**（单位 g），**量筒测体积**（单位 mL = cm³）。',
    '天平看三处：**标尺游码**（0–5 g，分度 0.2 g）、**指针与分度盘**、**平衡螺母**。',
    '量筒 100 mL，**分度 1 mL**，读数时**平视凹液面最低处**。',
  ],
  [
    '调平：**游码归零** → 调**平衡螺母**，直到指针指在分度盘中央。',
    '称质量：**左物右码**，用镊子按**从大到小**加砝码：**m = 砝码 + 游码** = 50 g + 2.0 g = **52.0 g**。',
    '量筒倒入**适量水**，读 **V₁ = 40.0 mL**；细线拴石块**缓慢浸没**，读 **V₂ = 60.0 mL**。',
    '**V = V₂ − V₁ = 20.0 cm³**，**ρ = m / V = 52.0 g ÷ 20.0 cm³ = 2.60 g/cm³**。',
  ],
  [
    '烧杯 + 盐水放左盘，称总质量 **m₁ = 90.0 g**。',
    '把一部分盐水倒入量筒，读 **V = 40.0 mL**。',
    '称烧杯 + 剩余盐水，**m₂ = 46.0 g**。',
    '**m盐水 = m₁ − m₂ = 44.0 g**，**ρ = 44.0 g ÷ 40.0 mL = 1.10 g/cm³**。',
  ],
  [
    '易错：**先测体积后测质量**，石块沾水 2.0 mL → 质量读成 **54.0 g**（偏大 2.0 g）。',
    '体积仍是 20.0 cm³ → ρ = 54.0 ÷ 20.0 = **2.70 g/cm³**，比真实值**偏大 3.8%**。',
    '记住顺序：**先测质量，后测体积**；液体用**剩余法**，避免烧杯壁残留使 V 偏小。',
  ],
]

const STEP_NOTES = [
  [
    '天平放在**水平桌面**上；称量前先把**游码归零**。',
    '被测物体质量不能超过天平的**最大称量 200 g**。',
  ],
  [
    '必须用**镊子**夹砝码，不能用手拿；**左物右码**。',
    '量筒中的水要**能浸没石块**，且放入石块后**不超过量程**；石块**不碰筒壁和筒底**。',
    '量筒读数**平视凹液面最低处**：仰视读数偏小，俯视读数偏大。',
  ],
  [
    '倒入量筒的盐水要能**读出体积 V**，且**不能全部倒完**（要留剩余盐水测 m₂）。',
    'm₁、m₂ 都用**同一个烧杯**称量；天平感量 0.2 g，读数要读到 **0.2 g 的整数倍**。',
  ],
  [
    '先测体积后测质量 → 石块沾水 → **m 偏大 → ρ 偏大**。',
    '「先测空烧杯 → 再测总质量 → 全倒入量筒」：烧杯壁残留使 **V 偏小 → ρ 偏大**。',
  ],
]

const CONCLUSION = [
  '测量工具：**天平**测质量（g），**量筒**测体积（mL = cm³）。',
  '石块：**ρ = m / V = 52.0 g ÷ 20.0 cm³ = 2.60 g/cm³**（约 2.6×10³ kg/m³，与密度表一致）。',
  '盐水：**ρ = (m₁ − m₂) / V = 44.0 g ÷ 40.0 mL = 1.10 g/cm³**（约 1.1×10³ kg/m³）。',
  '顺序错 → 结果偏大：沾水 2.0 g 使 m 偏大 → **ρ 偏大 3.8%**；所以要**先测质量、后测体积**。',
]

const HANDS_ON = {
  goal: '用托盘天平和量筒，自己动手测出石块与盐水的密度',
  apparatus: ['托盘天平（200 g，感量 0.2 g，含砝码盒与镊子）', '量筒（100 mL，分度 1 mL）', '烧杯（250 mL）、盐水、石块、细线'],
  steps: [
    '按顺序装配 6 件器材：托盘天平 → 砝码盒 → 量筒 → 烧杯 → 盐水样品 → 石块（细线）',
    '调平：游码移到 0 刻度线 → 调平衡螺母，使指针指在分度盘中央',
    '测石块：石块放左盘，加砝码、拨游码称出 m；量筒加适量水读 V₁，细线缓慢浸没石块读 V₂，得 ρ = m / (V₂ − V₁)',
    '测盐水：称烧杯和盐水总质量 m₁ → 倒一部分进量筒读 V → 称剩余 m₂，得 ρ = (m₁ − m₂) / V',
  ],
  note: '实验结束后把砝码放回盒中，游码归零。',
}

const CHIPS = {
  1: ['① 称质量', '② 读 V₁', '③ 浸没读 V₂', '④ 算 ρ'],
  2: ['① 称 m₁', '② 倒液读 V', '③ 称 m₂', '④ 算 ρ'],
}

/* ---------------- 演示状态（step, t → 画面所需量） ---------------- */
function clamp(v, a = 0, b = 1) { return Math.max(a, Math.min(b, v)) }
function lerp(a, b, k) { return a + (b - a) * k }

function demoState(step, t, run) {
  const done = run && t >= DUR[step] - 1e-6
  if (step === 0) {
    const hl = run ? Math.min(4, Math.floor(t / 1.0)) : -1
    return { done, hl, run }
  }
  if (step === 1) {
    const tt = run ? t : 0
    const level = clamp(tt / 0.7) // 调平进度
    const stoneOn = tt >= 0.8 && tt < 2.6
    const weights = tt >= 1.0 && tt < 2.6 ? ['w50'] : []
    const rider = tt < 1.1 ? 0 : tt < 2.2 ? 2.0 * clamp((tt - 1.1) / 1.1) : tt < 2.6 ? 2.0 : 0
    const wSum = weights.reduce((a, id) => a + weightValue(id), 0)
    let ang
    if (tt < 0.8) ang = 0.1 * (1 - level)
    else {
      const leftG = stoneOn ? STONE.massG : 0
      ang = solveBalance({ leftG, weightIds: weights, riderG: rider }).ang
    }
    const waterK = clamp((tt - 2.6) / 1.4)
    const sinkK = clamp((tt - 4.0) / 1.4)
    // 浸没分两段：0–0.42 提到筒口上方；0.42–1 进入量筒落到筒底，水面同步升到 V₂
    const fallK = clamp((sinkK - 0.42) / 0.58)
    const vMl = tt < 2.6 ? 0 : tt < 4.0 ? 40 * waterK : 40 + 20 * fallK
    const stage = tt < 2.6 ? 0 : tt < 4.0 ? 1 : tt < 5.6 ? 2 : 3
    return {
      done, tt, ang, stoneOn, weights, rider, wSum, vMl,
      sinkK, fallK, stoneIn: tt >= 5.6, stage,
      v1: tt >= 4.0 ? 40 : 0, v2: tt >= 5.6 ? 60 : 0,
      balanced: Math.abs((stoneOn ? STONE.massG : 0) - (wSum + rider)) < 0.05,
    }
  }
  if (step === 2) {
    const tt = run ? t : 0
    const level = clamp(tt / 0.6)
    // A: 0–1.8 称 m₁；B: 1.8–3.6 倒液；C: 3.6–5.8 称 m₂；D: ≥5.8 结果
    const phase = tt < 1.8 ? 'A' : tt < 3.6 ? 'B' : 'C'
    const pourK = clamp((tt - 1.8) / 1.4)
    const flow = phase === 'B' ? pourFlowFraction(pourK) : 0
    const wA = tt >= 0.4 && phase === 'A' ? ['w50', 'w20a', 'w20b'] : []
    const wC = tt >= 4.0 && phase === 'C' ? ['w20a', 'w20b', 'w5'] : []
    const riderC = phase === 'C' && tt >= 4.3 ? 1.0 * clamp((tt - 4.3) / 0.6) : 0
    const weights = phase === 'A' ? wA : phase === 'C' ? wC : []
    const rider = phase === 'C' ? riderC : 0
    const wSum = weights.reduce((a, id) => a + weightValue(id), 0)
    let beakerOnPan = false
    let brineG = 0
    let ang = 0
    if (tt < 0.2) { ang = 0.1 * (1 - level) }
    else if (phase === 'A') {
      beakerOnPan = true
      brineG = BRINE.liquidMassG
      ang = solveBalance({ leftG: BRINE.cupMassG + brineG, weightIds: weights, riderG: rider }).ang
    } else if (phase === 'B') {
      brineG = BRINE.liquidMassG - BRINE.density * 40 * flow
      ang = 0
    } else {
      beakerOnPan = true
      brineG = BRINE.liquidMassG - BRINE.density * 40
      ang = solveBalance({ leftG: BRINE.cupMassG + brineG, weightIds: weights, riderG: rider }).ang
    }
    const vMl = phase === 'B' ? 40 * flow : phase === 'C' ? 40 : 0
    const stage = phase === 'A' ? 0 : phase === 'B' ? 1 : tt < 5.8 ? 2 : 3
    return {
      done, tt, ang, beakerOnPan, brineG, weights, rider, wSum, vMl, phase, stage, pourK, flow,
      beakerMl: brineG / BRINE.density,
      balancedA: phase === 'A' && Math.abs(90 - (wSum + rider)) < 0.05,
      balancedC: phase === 'C' && Math.abs(46 - (wSum + rider)) < 0.05,
      m1: tt >= 1.7 ? 90 : 0, m2: tt >= 5.4 ? 46 : 0,
    }
  }
  // step 3: 误差辨析
  const tt = run ? t : 0
  return { done, tt, wet: clamp((tt - 0.9) / 1.0) }
}

/* ---------------- 画布：顶部进度条 + 底部结论条 + ρ 结果卡 ---------------- */
function drawTopBar(ctx, labels, stage, titleLeft, rightTip) {
  card(ctx, -344, -224, 688, 50, { r: 12 })
  txt(ctx, titleLeft, -330, -208, { color: '#263238', fs: 12.4, weight: 800 })
  if (rightTip) txt(ctx, rightTip, 330, -208, { color: '#78909C', fs: 9.2, weight: 600, align: 'right' })
  const w = 132
  const gap = 8
  const total = labels.length * w + (labels.length - 1) * gap
  let x = -total / 2
  labels.forEach((lb, i) => {
    const on = i === stage
    const done = i < stage
    rr(ctx, x, -194, w, 18, 9)
    ctx.fillStyle = on ? '#FFE0B2' : done ? '#E8F5E9' : '#F4F7FA'
    ctx.fill()
    ctx.strokeStyle = on ? '#FB8C00' : done ? '#A5D6A7' : '#DDE5ED'
    ctx.lineWidth = 1
    ctx.stroke()
    txt(ctx, `${done ? '✓ ' : ''}${lb}`, x + w / 2, -184.8, { color: on ? '#E65100' : done ? C_GREEN : '#90A4AE', fs: 9.2, weight: 800, align: 'center' })
    x += w + gap
  })
}

function drawBottom(ctx, text, tone = 'info') {
  const bg = tone === 'ok' ? 'rgba(241,248,233,0.97)' : tone === 'warn' ? 'rgba(255,248,231,0.97)' : 'rgba(255,255,255,0.97)'
  const stroke = tone === 'ok' ? '#A5D6A7' : tone === 'warn' ? '#E6C37A' : '#DDE5ED'
  const color = tone === 'ok' ? '#2E6B23' : tone === 'warn' ? '#8A5A00' : '#37474F'
  card(ctx, -344, 196, 688, 34, { r: 10, fill: bg, stroke })
  txt(ctx, text, 0, 213.6, { color, fs: 10.6, weight: 800, align: 'center' })
}

function drawRhoBadge(ctx, rho, color = C_ORANGE, y = -86) {
  card(ctx, 158, y - 26, 186, 52, { r: 12, fill: 'rgba(255,253,245,0.97)', stroke: '#E6C37A' })
  txt(ctx, `ρ = ${rho.toFixed(2)} g/cm³`, 251, y - 5, { color, fs: 17, weight: 900, align: 'center', font: MONO })
  txt(ctx, `= ${rho.toFixed(1)}×10³ kg/m³`, 251, y + 13, { color: '#8A6D3B', fs: 9.2, weight: 700, align: 'center' })
}

function drawRing(ctx, x, y, w, h, clock) {
  ctx.save()
  const p = 0.6 + 0.4 * Math.sin(clock * 5)
  ctx.strokeStyle = `rgba(251,140,0,${0.45 + 0.45 * p})`
  ctx.lineWidth = 2.4
  rr(ctx, x, y, w, h, 12)
  ctx.stroke()
  ctx.restore()
}

/* ---------------- 手机横屏纯演示：顶部要点卡 + 底部结论条 ---------------- */
function cleanTxt(ctx, s, x, y, { fs = 12.5, weight = 800, color = '#37474F', align = 'center', baseline = 'middle', maxWidth, font } = {}) {
  ctx.save()
  ctx.fillStyle = color
  ctx.font = `${weight} ${fs}px ${font || FONT}`
  ctx.textAlign = align
  ctx.textBaseline = baseline
  if (maxWidth) ctx.fillText(s, x, y, maxWidth)
  else ctx.fillText(s, x, y)
  ctx.restore()
}

function drawCleanHeader(ctx, st, step) {
  let left = ''
  let right = ''
  if (step === 0) {
    left = '认识器材 · 名称见图'
    right = '天平 200 g/0.2 g · 量筒 100 mL/1 mL'
  } else if (step === 1) {
    left = '② 测石块密度 · 排水法（先质量→后体积）'
    if (st.tt < 0.8) right = '调平：游码归零…'
    else if (st.tt < 2.6) right = st.balanced ? '指针居中 ✓ m = 52.0 g' : '称质量中…'
    else if (st.tt < 4.0) right = 'V₁ = 40.0 mL'
    else if (st.tt < 5.6) right = st.fallK > 0.01 ? 'V₂ = 60.0 mL' : '读 V₁ = 40.0 mL'
    else right = 'ρ = 2.60 g/cm³'
  } else if (step === 2) {
    left = '③ 测盐水密度 · 剩余法'
    if (st.tt < 0.2) right = '调平：游码归零…'
    else if (st.phase === 'A') right = st.balancedA ? 'm₁ = 90.0 g ✓' : '称 m₁ 中…'
    else if (st.phase === 'B') right = st.tt >= 3.2 ? 'V = 40.0 mL' : '倒液读 V…'
    else if (st.phase === 'C') right = st.balancedC ? 'm₂ = 46.0 g ✓' : '称 m₂ 中…'
    else right = 'ρ = 1.10 g/cm³'
    if (st.done) right = 'ρ = 1.10 g/cm³'
  } else {
    left = '④ 误差辨析 · 先测质量后测体积'
    right = '沾水 +2.0 mL → m 偏大 → ρ 偏大 3.8%'
  }
  const chip = (x, w, txt, accent, fill, stroke) => {
    card(ctx, x, -99, w, 28, { r: 14, fill, stroke, lw: 1.1 })
    ctx.fillStyle = accent
    ctx.beginPath()
    ctx.arc(x + 12, -85, 3.1, 0, Math.PI * 2)
    ctx.fill()
    cleanTxt(ctx, txt, x + 20, -84.4, { fs: 12.2, weight: 800, color: '#37474F', align: 'left', maxWidth: w - 28 })
  }
  chip(-326, 322, left, '#0E7490', 'rgba(255,255,255,0.95)', '#D6E4EC')
  chip(4, 322, right, '#E65100', 'rgba(255,248,231,0.95)', '#E6C37A')
}

function drawCleanSummary(ctx, text) {
  if (!text) return
  const maxW = 620
  let fs = 13
  ctx.save()
  ctx.font = `800 ${fs}px ${FONT}`
  let tw = ctx.measureText(text).width
  if (tw + 40 > maxW) {
    fs = Math.max(10.6, (13 * (maxW - 40)) / Math.max(1, tw))
    ctx.font = `800 ${fs}px ${FONT}`
    tw = ctx.measureText(text).width
  }
  const w = Math.min(maxW, tw + 40)
  rr(ctx, -w / 2, 220, w, 30, 15)
  ctx.fillStyle = 'rgba(38,50,56,0.85)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.16)'
  ctx.lineWidth = 1
  ctx.stroke()
  cleanTxt(ctx, text, 0, 235.2, { fs, weight: 800, color: '#FFFFFF', align: 'center', baseline: 'middle' })
  ctx.restore()
}

/* ---------------- 步骤 ① 认器材 ---------------- */
function drawStep0(ctx, st, clock, clean = false) {
  drawRoom(ctx, DESIGN_W, clean ? 560 : DESIGN_H)
  if (clean) drawCleanHeader(ctx, st, 0)
  drawBalance(ctx, { riderG: 0, weightIds: [], showLabels: true, forceAng: 0 })
  drawWeightBox(ctx, { placedIds: [] })
  drawCylinder(ctx, { vMl: 0 })
  drawBeaker(ctx, BKX, DESK_Y, { liquidMl: 0 })
  drawBrineBottle(ctx, BRX, DESK_Y)
  drawStone(ctx, STX, DESK_Y - 1, { withString: true })

  // 器材名称（除天平 5 处引线标注外的其余器材）
  const lfs = clean ? 11 : 8.4
  txt(ctx, '砝码盒（镊子夹取）', WBX, 58, { color: '#37474F', fs: lfs, weight: 800, align: 'center' })
  txt(ctx, '量筒 100 mL · 分度 1 mL', CYX, CYL_TOP - 14, { color: '#37474F', fs: lfs, weight: 800, align: 'center' })
  txt(ctx, '烧杯 250 mL', BKX, 55, { color: '#37474F', fs: lfs, weight: 800, align: 'center' })
  txt(ctx, '盐水', BRX, 22, { color: '#37474F', fs: lfs, weight: 800, align: 'center' })
  if (clean) txt(ctx, '石块（细线）', STX + 8, 86, { color: '#37474F', fs: 10.2, weight: 800, align: 'center' })
  else txt(ctx, '石块（细线）', STX + 2, 102, { color: '#37474F', fs: lfs, weight: 800, align: 'center' })

  // 顶部规格卡（手机横屏由 clean 顶部要点卡代替）
  if (!clean) {
    card(ctx, -344, -224, 688, 62, { r: 12 })
    txt(ctx, '⚖ 托盘天平：最大称量 200 g，感量 0.2 g · 砝码 100/50/20/20/10/5 g · 游码 0–5 g（分度 0.2 g）', -330, -206, { color: '#263238', fs: 10.8, weight: 800 })
    txt(ctx, '🧪 量筒：量程 100 mL，分度 1 mL · 1 mL = 1 cm³ · 读数时视线与凹液面最低处相平', -330, -183, { color: '#37474F', fs: 10.8, weight: 800 })
  }

  // 逐项点亮
  let bottom = '天平称质量（g）· 量筒测体积（mL = cm³）· 读数平视凹液面最低处'
  if (st.hl >= 0) {
    const rings = [
      [BX - 94, DESK_Y - 108, 188, 112],
      [WBX - 70, DESK_Y - 74, 140, 80],
      [CYX - 24, CYL_TOP - 8, 48, 188],
      [BKX - 34, DESK_Y - 80, BRX - BKX + 62, 86],
      [STX - 24, DESK_Y - 36, 48, 40],
    ]
    const centers = [
      [`托盘天平`, 10.4, '#E65100'],
      [`砝码盒`, 10.4, '#E65100'],
      [`量筒`, 10.4, '#E65100'],
      [`烧杯 + 盐水`, 10.4, '#E65100'],
      [`石块（细线）`, 10.4, '#E65100'],
    ]
    const r = rings[st.hl]
    drawRing(ctx, r[0], r[1], r[2], r[3], clock)
    bottom = `👀 认器材 ${st.hl + 1}/5：${centers[st.hl][0]}`
  }
  if (clean) drawCleanSummary(ctx, bottom)
  else if (st.hl >= 0) drawBottom(ctx, bottom, 'warn')
  else drawBottom(ctx, '👀 认器材：托盘天平（称质量）+ 砝码盒 + 量筒（测体积）+ 烧杯、盐水、石块（细线）', 'info')
}

/* ---------------- 步骤 ② 测石块（排水法） ---------------- */
function drawStep1(ctx, st, clock, clean = false) {
  drawRoom(ctx, DESIGN_W, clean ? 560 : DESIGN_H)
  if (clean) drawCleanHeader(ctx, st, 1)
  if (!clean) drawTopBar(ctx, CHIPS[1], st.stage, '② 测石块密度（排水法）', '先测质量 → 再测体积')

  const placed = st.weights
  const leftItem = st.stoneOn ? 'stone' : null
  const inSinkWin = st.tt >= 4.0 && st.tt < 5.6
  const p = st.sinkK
  const fallK = inSinkWin && p >= 0.42 ? (p - 0.42) / 0.58 : 0
  const fallE = fallK * fallK * (3 - 2 * fallK)
  const stoneFall = fallK > 0
    ? { y: CYL_TOP + 6 + (CYL_Y0 - 3.5 - (CYL_TOP + 6)) * fallE, scale: 0.95 - 0.11 * Math.min(1, fallK * 2) }
    : null
  let levelTag = null
  if (st.tt > 2.9 && st.tt < 4.0) levelTag = `V₁ = ${st.vMl.toFixed(1)} mL`
  else if (st.stage === 2) levelTag = st.fallK > 0.01 ? `V₂ = ${st.vMl.toFixed(1)} mL` : 'V₁ = 40.0 mL'
  else if (st.done) levelTag = 'V₂ = 60.0 mL'
  drawCylinder(ctx, {
    vMl: st.vMl,
    stoneIn: st.stoneIn,
    stoneFall,
    highlight: st.stage >= 1,
    showLevelTag: levelTag,
  })
  // 石块：在左盘（由 drawBalance 画）/ 桌上 / 提起移到筒口上方（p<0.42）；
  //      p≥0.42 后在量筒内下落（由 drawCylinder 的 stoneFall 画，石块在玻璃筒内侧）
  if (st.stoneOn) {
    // 左盘
  } else if (inSinkWin && p < 0.42) {
    const es = p / 0.42
    const sm = es * es * (3 - 2 * es)
    const x = lerp(STX, CYX, sm)
    const y = lerp(DESK_Y - 1, CYL_TOP - 12, sm) - Math.sin(sm * Math.PI) * 18
    drawStone(ctx, x, y, { scale: lerp(1, 0.95, sm), withString: true, sink: 0.3 + 0.4 * sm })
  } else if (st.tt < 4.0) {
    drawStone(ctx, STX, DESK_Y - 1, { withString: true })
  }

  drawBalance(ctx, { riderG: st.rider, weightIds: placed, leftItem, forceAng: st.ang })
  drawWeightBox(ctx, { placedIds: placed })

  // 指针提示（称量阶段；手机横屏改由顶部右卡显示状态）
  if (!clean && st.tt >= 0.8 && st.tt < 2.6) {
    const tip = st.balanced ? '指针居中 · 横梁平衡 ✓' : (st.wSum + st.rider) < STONE.massG ? '指针偏左（左盘重）→ 加砝码 / 调大游码' : '指针偏右（右盘重）→ 减砝码 / 调小游码'
    card(ctx, -64, -128, 196, 24, { r: 12, fill: st.balanced ? '#E8F5E9' : '#FFF3E0', stroke: st.balanced ? '#66BB6A' : '#FFB74D', lw: 1.1 })
    txt(ctx, tip, 34, -115.6, { color: st.balanced ? C_GREEN : C_ORANGE, fs: 9.2, weight: 800, align: 'center' })
  }

  if (st.done && !clean) drawRhoBadge(ctx, STONE_DEFAULT.rho, C_ORANGE, -86)

  let bottom = ''
  let tone = 'info'
  if (st.tt < 0.8) bottom = '① 调平：游码归零 → 调平衡螺母 → 指针指在分度盘中央'
  else if (st.tt < 2.6) bottom = '② 左物右码：石块 52.0 g = 砝码 50 g + 游码 2.0 g（m = 砝码 + 游码）'
  else if (st.tt < 4.0) bottom = '③ 量筒倒入适量水（能浸没石块、不超量程）→ 平视凹液面读 V₁ = 40.0 mL'
  else if (st.tt < 5.6) bottom = '④ 细线拴石块缓慢浸没：水面升高到 V₂ = 60.0 mL'
  if (st.done) { bottom = '✓ V = V₂ − V₁ = 60.0 − 40.0 = 20.0 cm³ → ρ = m / V = 52.0 g ÷ 20.0 cm³ = 2.60 g/cm³'; tone = 'ok' }
  if (clean) drawCleanSummary(ctx, bottom)
  else drawBottom(ctx, bottom, tone)
  void clock
}

/* ---------------- 步骤 ③ 测盐水（剩余法） ---------------- */
function drawStep2(ctx, st, clock, clean = false) {
  drawRoom(ctx, DESIGN_W, clean ? 560 : DESIGN_H)
  if (clean) drawCleanHeader(ctx, st, 2)
  if (!clean) drawTopBar(ctx, CHIPS[2], st.stage, '③ 测盐水密度（剩余法）', 'm₁ → 倒一部分读 V → m₂')

  // 先画天平与砝码盒，再画量筒 / 倒液烧杯：量筒液面标签（如 V = 11.2 mL）贴筒左侧，
  // 会压到砝码盒右上角，必须先画盒、后画标签，避免标签被盒遮住半截
  let leftItem = null
  if (st.beakerOnPan) leftItem = { liquidMl: st.beakerMl }
  drawBalance(ctx, { riderG: st.rider, weightIds: st.weights, leftItem, forceAng: st.ang })
  drawWeightBox(ctx, { placedIds: st.weights })

  drawCylinder(ctx, {
    vMl: st.vMl,
    highlight: st.phase !== 'A' && st.vMl > 0.01,
    showLevelTag: st.phase === 'B' && st.tt >= 3.2 ? 'V = 40.0 mL' : st.phase === 'C' ? 'V = 40.0 mL' : (st.phase === 'B' && st.tt >= 2.2 ? `V = ${st.vMl.toFixed(1)} mL` : null),
  })
  // 桌上其余器材：倒液阶段（B）用倾斜烧杯 + 水流动画；其余时间桌上空烧杯
  if (st.phase === 'B') {
    drawPouringBeaker(ctx, {
      p: st.pourK,
      liquidMl: st.beakerMl,
      clock,
      surfaceY: st.vMl > 0.02 ? cylY(st.vMl) : null,
    })
  } else if (!st.beakerOnPan) {
    drawBeaker(ctx, BKX, DESK_Y, { liquidMl: 0, waterTint: true })
  }
  drawStone(ctx, STX, DESK_Y - 1, { withString: true })
  drawBrineBottle(ctx, BRX, DESK_Y)

  // 指针提示（手机横屏改由顶部右卡显示状态）
  if (!clean && st.phase === 'A' && st.tt >= 0.4) {
    const ok = st.balancedA
    const tip = ok ? '指针居中 · m₁ = 90.0 g ✓' : '指针偏移：加砝码 / 调游码使横梁平衡'
    card(ctx, -64, -128, 196, 24, { r: 12, fill: ok ? '#E8F5E9' : '#FFF3E0', stroke: ok ? '#66BB6A' : '#FFB74D', lw: 1.1 })
    txt(ctx, tip, 34, -115.6, { color: ok ? C_GREEN : C_ORANGE, fs: 9.2, weight: 800, align: 'center' })
  } else if (!clean && st.phase === 'C' && st.tt >= 4.0) {
    const ok = st.balancedC
    const tip = ok ? '指针居中 · m₂ = 46.0 g ✓' : '指针偏移：加砝码 / 调游码使横梁平衡'
    card(ctx, -64, -128, 196, 24, { r: 12, fill: ok ? '#E8F5E9' : '#FFF3E0', stroke: ok ? '#66BB6A' : '#FFB74D', lw: 1.1 })
    txt(ctx, tip, 34, -115.6, { color: ok ? C_GREEN : C_ORANGE, fs: 9.2, weight: 800, align: 'center' })
  }

  if (st.done && !clean) drawRhoBadge(ctx, BRINE_DEFAULT.rho, C_TEAL, -86)

  let bottom = ''
  let tone = 'info'
  if (st.tt < 0.2) bottom = '① 调平：游码归零 → 调平衡螺母 → 指针指在分度盘中央'
  else if (st.phase === 'A') bottom = '① 烧杯 + 盐水放左盘，加砝码：m₁ = 50 + 20 + 20 = 90.0 g'
  else if (st.phase === 'B') bottom = '② 把一部分盐水倒入量筒 → 平视凹液面读 V = 40.0 mL'
  else if (st.tt < 5.8) bottom = '③ 烧杯 + 剩余盐水放回左盘，m₂ = 20 + 20 + 5 + 游码 1.0 = 46.0 g'
  if (st.done) { bottom = '✓ m盐水 = m₁ − m₂ = 90.0 − 46.0 = 44.0 g → ρ = m / V = 44.0 g ÷ 40.0 mL = 1.10 g/cm³'; tone = 'ok' }
  if (clean) drawCleanSummary(ctx, bottom)
  else drawBottom(ctx, bottom, tone)
  void clock
}

/* ---------------- 步骤 ④ 误差辨析 ---------------- */
function drawWetStone(ctx, cx, cy, wet, hideText = false) {
  drawStone(ctx, cx, cy, { scale: 1.9, withString: true, sink: 0.2 })
  if (wet <= 0) return
  const drops = Math.round(wet * 3)
  ctx.save()
  ctx.fillStyle = '#42A5F5'
  for (let i = 0; i < drops; i++) {
    const dx = cx - 22 + i * 20
    const dy = cy + 6 + (i % 2) * 10 + wet * 6
    ctx.beginPath()
    ctx.moveTo(dx, dy - 6)
    ctx.quadraticCurveTo(dx + 4.2, dy + 0.5, dx, dy + 4)
    ctx.quadraticCurveTo(dx - 4.2, dy + 0.5, dx, dy - 6)
    ctx.fill()
  }
  ctx.restore()
  if (!hideText) txt(ctx, `表面沾水 +${(wet * 2).toFixed(1)} mL（质量多读 +${(wet * 2).toFixed(1)} g）`, cx, cy + 49, { color: C_BLUE, fs: 9.4, weight: 800, align: 'center' })
}

/* 手机横屏步骤④：两张对比卡压缩到可见画幅内，避免旧卡上下被裁 */
function drawStep3Clean(ctx, st) {
  const wetRho = STONE_DEFAULT.wetRho
  const err = STONE_DEFAULT.wetErrPct
  drawCleanHeader(ctx, st, 3)
  const top = -54
  const h = 250
  // 左：正确顺序
  card(ctx, -324, top, 316, h, { r: 14, fill: 'rgba(255,255,255,0.97)', stroke: '#A5D6A7', lw: 1.6 })
  cleanTxt(ctx, '✓ 正确：先测质量，后测体积', -308, -31, { color: C_GREEN, fs: 14, weight: 900, align: 'left' })
  drawStone(ctx, -166, 46, { scale: 1.9, withString: true, sink: 0.2 })
  cleanTxt(ctx, '干石块（不沾水）', -166, 72, { fs: 11.2, color: '#607D8B' })
  cleanTxt(ctx, 'm = 52.0 g', -166, 100, { color: C_BLUE, fs: 16.5, weight: 800, font: MONO })
  cleanTxt(ctx, 'V = 20.0 cm³', -166, 123, { color: C_TEAL, fs: 16.5, weight: 800, font: MONO })
  rr(ctx, -308, 134, 284, 46, 10)
  ctx.fillStyle = '#E8F5E9'
  ctx.fill()
  ctx.strokeStyle = '#A5D6A7'
  ctx.lineWidth = 1.2
  ctx.stroke()
  cleanTxt(ctx, 'ρ = 52.0 g ÷ 20.0 cm³ = 2.60 g/cm³', -166, 151, { color: C_GREEN, fs: 13, weight: 900, font: MONO, maxWidth: 272 })
  cleanTxt(ctx, '与密度表 2.6 g/cm³ 一致 ✓', -166, 168, { color: '#33691E', fs: 10.2 })
  cleanTxt(ctx, '先测体积后测质量，石块会带水！', -166, 188, { color: '#607D8B', fs: 10.8 })

  // 右：错误顺序
  card(ctx, 8, top, 316, h, { r: 14, fill: 'rgba(255,255,255,0.97)', stroke: '#EF9A9A', lw: 1.6 })
  cleanTxt(ctx, '✗ 易错：先测体积，后测质量', 24, -31, { color: C_RED, fs: 14, weight: 900, align: 'left' })
  drawWetStone(ctx, 166, 46, st.wet, true)
  cleanTxt(ctx, `湿石块（表面沾水 +${(st.wet * 2).toFixed(1)} mL）`, 166, 72, { fs: 11.2, color: '#607D8B' })
  cleanTxt(ctx, `m = ${lerp(52, STONE_DEFAULT.wetMass, st.wet).toFixed(1)} g`, 166, 100, { color: C_RED, fs: 16.5, weight: 800, font: MONO })
  cleanTxt(ctx, 'V = 20.0 cm³（不变）', 166, 123, { color: C_TEAL, fs: 15.5, weight: 800, font: MONO })
  rr(ctx, 24, 134, 284, 46, 10)
  ctx.fillStyle = st.wet > 0.5 ? '#FFEBEE' : '#F4F7FA'
  ctx.fill()
  ctx.strokeStyle = st.wet > 0.5 ? '#EF9A9A' : '#DDE5ED'
  ctx.lineWidth = 1.2
  ctx.stroke()
  cleanTxt(ctx, `ρ = ${lerp(52, STONE_DEFAULT.wetMass, st.wet).toFixed(1)} g ÷ 20.0 cm³ = ${lerp(2.6, wetRho, st.wet).toFixed(2)} g/cm³`, 166, 151, { color: st.wet > 0.5 ? C_RED : '#78909C', fs: 12.4, weight: 900, font: MONO, maxWidth: 272 })
  cleanTxt(ctx, st.wet > 0.5 ? `比真实值偏大 ${err.toFixed(1)}% ✗` : '沾水后质量读数偏大…', 166, 168, { color: st.wet > 0.5 ? C_RED : '#90A4AE', fs: 10.4 })
  cleanTxt(ctx, '沾水 2.0 mL → 质量多读 2.0 g', 166, 188, { color: '#607D8B', fs: 10.8 })

  drawCleanSummary(ctx, '先测质量、后测体积：沾水使 m 偏大 → ρ 偏大；液体用剩余法，避免烧杯残留使 V 偏小')
}

function drawStep3(ctx, st, clock, clean = false) {
  drawRoom(ctx, DESIGN_W, clean ? 560 : DESIGN_H)
  if (clean) {
    drawStep3Clean(ctx, st)
    return
  }
  const wetRho = STONE_DEFAULT.wetRho
  const err = STONE_DEFAULT.wetErrPct

  card(ctx, -344, -224, 688, 46, { r: 12 })
  txt(ctx, '④ 误差辨析：同一个石块，测量顺序不同，结果为什么不一样？', -330, -206, { color: '#263238', fs: 12.4, weight: 800 })
  txt(ctx, '天平感量 0.2 g · 量筒分度 1 mL', 330, -206, { color: '#78909C', fs: 9.4, weight: 600, align: 'right' })

  // 左：正确顺序
  card(ctx, -340, -164, 328, 344, { r: 14, fill: 'rgba(255,255,255,0.97)', stroke: '#A5D6A7', lw: 1.6 })
  txt(ctx, '✓ 正确：先测质量，后测体积', -324, -144, { color: C_GREEN, fs: 12.4, weight: 900 })
  drawStone(ctx, -176, -58, { scale: 1.9, withString: true, sink: 0.2 })
  txt(ctx, '干石块（不沾水）', -176, -24, { color: '#607D8B', fs: 9.2, weight: 700, align: 'center' })
  txt(ctx, 'm = 52.0 g', -176, 24, { color: C_BLUE, fs: 15, weight: 800, align: 'center', font: MONO })
  txt(ctx, 'V = 20.0 cm³', -176, 48, { color: C_TEAL, fs: 15, weight: 800, align: 'center', font: MONO })
  rr(ctx, -324, 68, 296, 46, 10)
  ctx.fillStyle = '#E8F5E9'
  ctx.fill()
  ctx.strokeStyle = '#A5D6A7'
  ctx.lineWidth = 1.2
  ctx.stroke()
  txt(ctx, 'ρ = 52.0 g ÷ 20.0 cm³ = 2.60 g/cm³', -176, 85, { color: C_GREEN, fs: 12.6, weight: 900, align: 'center', font: MONO })
  txt(ctx, '与密度表 2.6 g/cm³ 一致 ✓', -176, 102.5, { color: '#33691E', fs: 9.2, weight: 700, align: 'center' })
  txt(ctx, '先测体积后测质量，石块会带水！', -176, 138, { color: '#607D8B', fs: 9.6, weight: 700, align: 'center' })

  // 右：错误顺序
  card(ctx, 12, -164, 328, 344, { r: 14, fill: 'rgba(255,255,255,0.97)', stroke: '#EF9A9A', lw: 1.6 })
  txt(ctx, '✗ 易错：先测体积，后测质量', 28, -144, { color: C_RED, fs: 12.4, weight: 900 })
  drawWetStone(ctx, 176, -58, st.wet)
  txt(ctx, '湿石块（表面沾水）', 176, -24, { color: '#607D8B', fs: 9.2, weight: 700, align: 'center' })
  txt(ctx, `m = ${lerp(52, STONE_DEFAULT.wetMass, st.wet).toFixed(1)} g`, 176, 24, { color: C_RED, fs: 15, weight: 800, align: 'center', font: MONO })
  txt(ctx, 'V = 20.0 cm³（不变）', 176, 48, { color: C_TEAL, fs: 14, weight: 800, align: 'center', font: MONO })
  rr(ctx, 28, 68, 296, 46, 10)
  ctx.fillStyle = st.wet > 0.5 ? '#FFEBEE' : '#F4F7FA'
  ctx.fill()
  ctx.strokeStyle = st.wet > 0.5 ? '#EF9A9A' : '#DDE5ED'
  ctx.lineWidth = 1.2
  ctx.stroke()
  txt(ctx, `ρ = ${lerp(52, STONE_DEFAULT.wetMass, st.wet).toFixed(1)} g ÷ 20.0 cm³ = ${lerp(2.6, wetRho, st.wet).toFixed(2)} g/cm³`, 176, 85, { color: st.wet > 0.5 ? C_RED : '#78909C', fs: 12.2, weight: 900, align: 'center', font: MONO })
  txt(ctx, st.wet > 0.5 ? `比真实值偏大 ${err.toFixed(1)}% ✗` : '沾水后质量读数偏大…', 176, 102.5, { color: st.wet > 0.5 ? C_RED : '#90A4AE', fs: 9.4, weight: 800, align: 'center' })
  txt(ctx, '沾水 2.0 mL → 质量多读 2.0 g', 176, 138, { color: '#607D8B', fs: 9.6, weight: 700, align: 'center' })

  drawBottom(ctx, '💡 先测质量、后测体积：沾水使 m 偏大 → ρ 偏大；液体用剩余法，避免烧杯残留使 V 偏小。', 'warn')
  void clock
}

function drawScene(ctx, st, step, clock, clean = false) {
  if (step === 0) drawStep0(ctx, st, clock, clean)
  else if (step === 1) drawStep1(ctx, st, clock, clean)
  else if (step === 2) drawStep2(ctx, st, clock, clean)
  else drawStep3(ctx, st, clock, clean)
}

/* ================================================================== */
export default function DensityMeasurementScene() {
  const { compact, portrait } = useStageLayout()
  const cleanLandscape = compact && !portrait
  useHideMobileFit(cleanLandscape)
  const cleanRef = useRef(cleanLandscape)
  cleanRef.current = cleanLandscape

  const initialTab = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === '2' ? 2 : 1
  const [tab, setTab] = useState(initialTab)
  const [labKey, setLabKey] = useState(0)
  const S = useRef({ tab: initialTab, step: 0, t: 0, run: false, dinged: false })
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
    const R = { W: DESIGN_W, H: DESIGN_H, k: 1 }
    const resize = () => {
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      if (!width || !height) return
      const dpr = Math.min(devicePixelRatio || 1, 2)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      const k = (cleanRef.current ? width / CLEAN_VIEW_W : Math.min(width / DESIGN_W, height / DESIGN_H)) || 1
      R.k = k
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
      if (cleanRef.current) ctx.translate(R.W / 2, -CLEAN_TOP)
      else ctx.translate(R.W / 2, R.H / 2)
      drawScene(ctx, st, s.step, now / 1000, cleanRef.current)
      ctx.restore()

      if (s.run && st.done && !s.dinged) {
        s.dinged = true
        ding(1)
      }
      const key = `${s.step}|${st.done ? 1 : 0}|${Math.floor(s.t * 8)}|${st.hl != null ? st.hl : ''}`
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
  const { done } = st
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
    bump()
  }

  const PRIMARY_IDLE = [
    '▶ 演示：逐项认识 5 件器材',
    '▶ 演示：测石块密度（排水法）',
    '▶ 演示：测盐水密度（剩余法）',
    '▶ 演示：先体积后质量，看误差',
  ]
  const PRIMARY_RUN = [
    '正在演示：逐项点亮器材…',
    '正在演示：称质量 → 加水 → 浸没 → 算密度…',
    '正在演示：称 m₁ → 倒液读 V → 称 m₂…',
    '正在演示：湿石块沾水，质量偏大…',
  ]
  const primaryLabel = !s.run ? PRIMARY_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]

  const liveItems = step === 0
    ? [
      ['天平最大称量', '200 g', C_BLUE],
      ['天平感量', '0.2 g', C_TEAL],
      ['量筒分度', '1 mL', C_ORANGE],
    ]
    : step === 1
      ? [
        ['石块质量 m', st.tt >= 2.2 || !running ? '52.0 g' : '—', C_BLUE],
        ['体积 V', st.tt >= 5.6 || !running ? '20.0 cm³' : '—', C_TEAL],
        ['密度 ρ', st.done ? '2.60 g/cm³' : '—', C_ORANGE],
      ]
      : step === 2
        ? [
          ['总质量 m₁', st.tt >= 1.7 || !running ? '90.0 g' : '—', C_BLUE],
          ['体积 V', st.tt >= 3.2 || !running ? '40.0 mL' : '—', C_TEAL],
          ['密度 ρ', st.done ? '1.10 g/cm³' : '—', C_ORANGE],
        ]
        : [
          ['正确 ρ', '2.60 g/cm³', C_GREEN],
          ['沾水 ρ', '2.70 g/cm³', C_RED],
          ['偏大', '+3.8%', C_ORANGE],
        ]

  const footNote = '口径：天平 200 g / 0.2 g · 量筒 100 mL / 1 mL · 石块 52.0 g、20.0 cm³ · 盐水 90.0 g → 46.0 g、40.0 mL'
  const title = '测量物质密度'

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
        <NbDensityLab key={labKey} />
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
                <div style={styles.panelTitle}>⚖️ 测量物质密度</div>
                {!cleanLandscape && <div style={styles.panelSub}>托盘天平 + 量筒 · 排水法 / 剩余法 · ρ = m/V</div>}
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
                  <b style={{ color, fontWeight: 800, fontSize: compact ? 10.2 : 11.5, whiteSpace: 'nowrap' }}>{v}</b>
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
    width: 350, flex: '0 0 350px', minHeight: 0, background: '#fff', borderLeft: '1px solid #DDE5ED',
    boxShadow: '-6px 0 18px rgba(38,50,56,0.04)', display: 'flex', flexDirection: 'column',
  },
  sideCompact: { width: 284, flex: '0 0 284px' },
  sideStack: { width: '100%', flex: '1 1 auto', maxHeight: 'none', minHeight: 0, borderLeft: 'none', borderTop: '1px solid #DDE5ED', boxShadow: '0 -6px 18px rgba(38,50,56,0.10)' },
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
  liveCardCompact: { gridTemplateColumns: '1fr 1fr 1fr', gap: 4, padding: '7px 7px' },
  liveItem: { display: 'flex', flexDirection: 'column', gap: 2, fontSize: 10, color: '#78909C', minWidth: 0 },
  railBtn: { border: '1px solid #CFD8DC', background: 'rgba(255,255,255,0.92)', color: '#546E7A', borderRadius: 999, padding: '5px 10px', fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 1px 4px rgba(38,50,56,0.08)' },
  railOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 700 },
  railGo: { border: '1px solid #FB8C00', background: 'rgba(255,243,224,0.95)', color: '#E65100', fontWeight: 700 },
  primary: { width: '100%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8, padding: '10px 8px', fontSize: 13, fontWeight: 700, cursor: 'pointer' },
  primaryCompact: { padding: '7px 6px', fontSize: 11.5, lineHeight: 1.35 },
  busy: { opacity: 0.62, cursor: 'default' },
  footNote: { marginTop: 6, fontSize: 10, color: '#90A4AE', textAlign: 'center' },
}