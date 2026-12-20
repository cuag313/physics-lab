/**
 * PressureEffectScene.jsx — 「探究压力作用效果的影响因素」场景（Tab1 四步演示 + Tab2 自己动手）
 *
 * Tab1 设计坐标 720×480（居中 0,0），与 Tab2 共用 pressureRig.js（PPC = 9.0 px/cm，1:1 实物折算）。
 * 四步（抖音对标：反差钩子、控制变量、数据逐组出现、结论带「…一定时」）：
 *   ① 认器材（海绵 / 小桌 / 砝码 / 刻度尺 逐项点亮）
 *   ② 探究受力面积（压力 2.0 N 不变：正放 4.0 cm² → 倒放 64.0 cm²，p 5.00 kPa vs 312.5 Pa）
 *   ③ 探究压力（始终正放：0/1/2 个钩码 → F 2.0/2.5/3.0 N，p 5.00/6.25/7.50 kPa，凹陷 2.00/2.50/3.00 cm）
 *   ④ 易错辨析（受力面积算错 / 压力≠重力 / 转换法 / 「切去一半」不能用）
 * 右侧六栏（实验目的 / 原理 / 器材 / 操作步骤 / 注意事项 / 实验结论）全部走 RichText，关键文字 **加粗**（每段 ≤2 处）。
 */
import React, { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import RichText from '../ui/RichText'
import NbPressureLab from './NbPressureLab'
import {
  TABLE, forceN, indentCm, pressurePa, orientOf, contactAreaCm2,
  formatPa, formatArea, formatForce, formatIndent,
} from './pressureModel'
import {
  SX, TOP_Y, SPONGE_W, TOP_DX, TOP_DY, RIM_Y, RULER_X, tableGeom,
  drawPressureRoom, drawBench, drawTable, card, txt, rr, tagC,
} from './pressureRig'

const DESIGN_W = 720
const DESIGN_H = 480
const MONO = 'Consolas, "Courier New", monospace'
const C_RED = '#C62828'
const C_BLUE = '#1565C0'
const C_TEAL = '#00838F'
const C_ORANGE = '#E65100'
const C_GREEN = '#2E7D32'

const DUR = [4.6, 6.0, 7.8, 6.4]
const PREP = 0.45 // 悬空准备
const FALL = 0.84 // 压入海绵
const HOVER = 1.6 // 悬空高度 cm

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

/* ---------------- 侧栏文案（RichText：**加粗**，每段 ≤2 处） ---------------- */
const LESSON = {
  purpose: '探究**压力作用效果**与压力大小、受力面积的关系，认识**压强** p = F/S。',
  principle: '海绵形变明显，用**凹陷程度**显示压力的作用效果（**转换法**）：凹陷越深，作用效果越明显。\n保持压力不变、只改受力面积；保持受力面积不变、只改压力（**控制变量法**）。压强 p = F/S，F 用 N、S 用 m²，p 用 Pa。',
  apparatus: '**海绵**（24×16×6 cm）、小桌（重 2.0 N：桌面 8×8 cm、四腿各 1×1 cm）、**钩码** 2 只（每只 0.5 N）、刻度尺（0–6 cm）。',
}

const STEPS = [
  { short: '① 认器材', name: '认器材' },
  { short: '② 探究面积', name: '受力面积' },
  { short: '③ 探究压力', name: '压力' },
  { short: '④ 易错辨析', name: '易错' },
]

const STEP_GUIDE = [
  [
    '海绵形变明显：**同一块海绵**，凹陷越深，说明压力作用效果越明显。',
    '小桌重 **2.0 N**；四条桌腿各 1×1 cm，桌面 8×8 cm。',
    '钩码每只 **0.5 N**（50 g），最多加 2 只；刻度尺量凹陷深度。',
  ],
  [
    '保持压力不变（不加钩码，F = 2.0 N），小桌**正放**（四腿朝下）：S = 4.0 cm²，凹陷 **2.00 cm**。',
    '只把朝向改为**倒放**（桌面朝下）：S = 64.0 cm²，凹陷 **0.13 cm**。',
    '比较：压力相同时，**受力面积越小，压力作用效果越明显**。',
  ],
  [
    '保持**受力面积不变**（小桌始终正放，S = 4.0 cm²）。',
    '三次凹陷：**2.00 → 2.50 → 3.00 cm**（压力 2.0 → 2.5 → 3.0 N）。',
    '比较：受力面积相同时，**压力越大，压力作用效果越明显**。',
  ],
  [
    '✓ 正放的受力面积是**四条桌腿** 4.0 cm²，不是桌面 64 cm²。',
    '✗ 压力不是重力：只有**水平静止**时压力大小才等于重力。',
    '💡 结论要写全「**……一定时**」；「切去一半」同时改了两个量，不能用。',
  ],
]

const STEP_NOTES = [
  [
    '海绵用**同一块**、放在**水平桌面**上；海绵太硬或太薄，凹陷不明显。',
    '小桌要**轻放、放稳**，不能用手往下按，否则压力变大。',
  ],
  [
    '只改**朝向**（受力面积）；小桌重、海绵、钩码都不变。',
    '正放时四条腿都要落在海绵上，不能歪倒（否则受力面积变了）。',
  ],
  [
    '只改**钩码个数**（压力）；小桌始终**正放**，受力面积不变。',
    '钩码放在桌面中央，放稳后再读凹陷深度。',
  ],
  [
    '认识压力：方向**垂直于接触面**、作用在受力面上；压力不一定等于重力。',
    '转换法只是「显示」效果：凹陷深说明作用效果明显，不是读出压强的数值。',
  ],
]

const CONCLUSION = [
  '器材：小桌 2.0 N、钩码 0.5 N/只 → 压力 F = **2.0 / 2.5 / 3.0 N**；受力面积 S：正放 **4.0 cm²**、倒放 64.0 cm²。',
  '压力一定（2.0 N）：正放 4.0 cm² → 凹陷 2.00 cm；倒放 64.0 cm² → 凹陷 0.13 cm。**受力面积越小，作用效果越明显**。',
  '受力面积一定（4.0 cm²）：压力 2.0 → 3.0 N，凹陷 2.00 → 2.50 → 3.00 cm，p 5.00 → 6.25 → 7.50 kPa。**压力越大，作用效果越明显**。',
  '压力的作用效果与**压力大小**和**受力面积**有关；压强 **p = F/S**，单位 Pa（1 Pa = 1 N/m²）。',
]

const HANDS_ON = {
  goal: '用小桌、海绵、钩码和刻度尺，自己探究压力作用效果与压力大小、受力面积的关系，认识压强 p = F/S',
  apparatus: ['海绵（24×16×6 cm）', '小桌（重 2.0 N：桌面 8×8 cm，桌腿 1×1 cm ×4）', '钩码 2 只（每只 0.5 N）、刻度尺（0–6 cm）'],
  steps: [
    '按顺序装配 4 件器材：海绵 → 小桌 → 砝码 → 刻度尺',
    '先保持正放、0 个砝码，点「▶ 放上小桌（读出凹陷）」，再点「✓ 记录这组数据」',
    '探究受力面积：砝码数不变，把朝向从正放改为倒放，再放上小桌并记录',
    '探究压力：保持正放，依次加 1 只、2 只砝码，每次放上小桌并记录',
    '点「✓ 得出结论」，核对两条结论',
  ],
  note: '只能轻放小桌、让凹陷自然产生；换朝向或加减砝码时小桌会回到悬空位，上一次读数作废，要重新放上去测。',
}

const CHIPS = {
  1: ['① 正放（四腿）', '② 倒放（桌面）'],
  2: ['① 0 个钩码', '② +1 个钩码', '③ +2 个钩码'],
}

/* ---------------- 演示状态（step, t → 画面所需量） ---------------- */
function clamp(v, a = 0, b = 1) { return Math.max(a, Math.min(b, v)) }
function easeInOut(p) { return p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p) }

/** 单组：悬空准备 → 压入海绵 → 静止读数 */
function pressAnim(local, dCm) {
  if (local < PREP) return { lift: HOVER, sink: 0, settled: false, phase: 'prep' }
  if (local < PREP + FALL) {
    const k = easeInOut((local - PREP) / FALL)
    return { lift: HOVER * (1 - k), sink: dCm * k, settled: false, phase: 'fall' }
  }
  return { lift: 0, sink: dCm, settled: true, phase: 'settled' }
}

function demoState(step, t, run) {
  if (step === 0) {
    const hl = run && t < 3.6 ? Math.floor(t / 0.9) : -1
    return { hl, done: run && t >= 3.6 }
  }
  if (step === 1 || step === 2) {
    const stageDur = step === 1 ? 2.7 : 2.4
    const n = step === 1 ? 2 : 3
    const total = stageDur * n + 0.4
    const tt = Math.min(t, total)
    const stage = Math.min(n - 1, Math.floor(tt / stageDur))
    const local = tt - stage * stageDur
    const orient = step === 1 ? (stage === 0 ? 'legs' : 'top') : 'legs'
    const weights = step === 1 ? 0 : stage
    const dCm = indentCm(orient, weights) ?? 0
    const a = pressAnim(local, dCm)
    return {
      stage, local, orient, weights, target: dCm, ...a,
      tt, total, n,
      barK: clamp((local - (PREP + FALL + 0.05)) / 0.5),
      done: run && tt >= total,
    }
  }
  return { done: run && t >= DUR[3] }
}

/* ---------------- 画布公用：顶部进度条 / 底部结论条 ---------------- */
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
  card(ctx, -344, 194, 688, 36, { r: 10, fill: bg, stroke })
  txt(ctx, text, 0, 212.6, { color, fs: 10.4, weight: 800, align: 'center' })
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

/* ---------------- 步骤 ① 认器材 ---------------- */
function drawHookTitle(ctx) {
  txt(ctx, '桌子一样重，为什么海绵一个深一个浅？', 0, -104, { color: '#263238', fs: 22, weight: 900, align: 'center' })
  txt(ctx, '同一张小桌、同一块海绵：换放法 + 加减钩码，比一比凹陷', 0, -72, { color: '#607D8B', fs: 12.2, weight: 700, align: 'center' })
  const pills = ['压力大小', '受力面积', '海绵的面积', '桌面颜色']
  ctx.save()
  ctx.font = `800 12px ${'"Microsoft YaHei", "PingFang SC", sans-serif'}`
  const ws = pills.map((p) => ctx.measureText(p).width + 28)
  const gap = 12
  const total = ws.reduce((a, b) => a + b, 0) + gap * (pills.length - 1)
  let px = -total / 2
  pills.forEach((p, i) => {
    rr(ctx, px, -50, ws[i], 28, 14)
    ctx.fillStyle = i === 0 ? 'rgba(255,243,224,0.96)' : i === 1 ? 'rgba(232,245,233,0.96)' : 'rgba(255,255,255,0.9)'
    ctx.fill()
    ctx.strokeStyle = i === 0 ? '#FB8C00' : i === 1 ? '#66BB6A' : '#CFD8DC'
    ctx.lineWidth = 1.4
    ctx.stroke()
    txt(ctx, p, px + ws[i] / 2, -35.6, { color: i === 0 ? '#E65100' : i === 1 ? '#2E7D32' : '#607D8B', fs: 12, weight: 800, align: 'center' })
    px += ws[i] + gap
  })
  ctx.restore()
}

function drawStep0(ctx, st, clock) {
  drawPressureRoom(ctx, DESIGN_W, DESIGN_H)
  const g = drawBench(ctx, { orient: 'legs', weights: 1, showRuler: true, showForce: false, showPressure: false })

  // 顶部规格卡
  card(ctx, -344, -224, 688, 58, { r: 12 })
  txt(ctx, '🧽 海绵 24×16×6 cm（形变明显）· 小桌重 2.0 N（桌面 8×8 cm，四腿各 1×1 cm）· 钩码 0.5 N/只', -330, -208, { color: '#263238', fs: 10.4, weight: 800 })
  txt(ctx, '📏 刻度尺 0–6 cm 立在海绵右侧：0 刻度对齐海绵原顶面，用来量凹陷深度', -330, -186, { color: '#37474F', fs: 10.4, weight: 800 })

  drawHookTitle(ctx)

  if (st.hl >= 0 && st.hl <= 3) {
    const rings = [
      [SX - SPONGE_W / 2 - 8, TOP_Y - TOP_DY - 10, SPONGE_W + TOP_DX + 16, TOP_DY + 92], // 海绵（三面体）
      [g.fx - 42, g.slabTopY - 18, 116, 66], // 小桌
      [g.weightCxs[0] - 16, g.weightBaseY - 34, 32, 38], // 钩码
      [RULER_X - 6, RIM_Y - 10, 28, 76], // 刻度尺
    ]
    const names = ['海绵（24×16×6 cm）', '小桌（重 2.0 N）', '钩码（0.5 N/只，2 只）', '刻度尺（0–6 cm）']
    const r = rings[st.hl]
    drawRing(ctx, r[0], r[1], r[2], r[3], clock)
    drawBottom(ctx, `👀 认器材 ${st.hl + 1}/4：${names[st.hl]}`, 'warn')
  } else {
    drawBottom(ctx, '👀 认器材：海绵 + 小桌 + 钩码（2 只）+ 刻度尺（共 4 件）', 'info')
  }
}

/* ---------------- 数据→图像：柱状图卡（左侧） ---------------- */
const BAR_ROWS = {
  1: [
    { lab: '正放', sub: '四腿 4.0 cm²', orient: 'legs', w: 0 },
    { lab: '倒放', sub: '桌面 64.0 cm²', orient: 'top', w: 0 },
  ],
  2: [
    { lab: '2.0 N', sub: '0 个钩码', orient: 'legs', w: 0 },
    { lab: '2.5 N', sub: '+1 个钩码', orient: 'legs', w: 1 },
    { lab: '3.0 N', sub: '+2 个钩码', orient: 'legs', w: 2 },
  ],
}

function drawBarCard(ctx, st, kind) {
  const x = -344
  const y = -152
  const w = 478
  const h = 198
  card(ctx, x, y, w, h, { r: 12 })
  txt(ctx, kind === 1 ? '📊 压强 p 随受力面积的变化（F = 2.0 N）' : '📊 压强 p 随压力的变化（S = 4.0 cm²）', x + 14, y + 17, { color: '#263238', fs: 10.2, weight: 800 })
  const all = st.tt >= st.total - 0.01 && st.settled && st.stage === st.n - 1
  if (all) {
    txt(ctx, kind === 1 ? 'S 越小 → p 越大（16 倍）' : 'F 越大 → p 越大', x + w - 14, y + 17, { color: '#2E6B23', fs: 9.4, weight: 800, align: 'right' })
  }
  txt(ctx, 'p / kPa', x + 14, y + 36, { color: '#78909C', fs: 8.6, weight: 700 })

  const baseY = 24
  const pxKpa = 16.5 // 8 kPa = 132 px：柱顶最高到 y = -108，仍在副标题下方
  const rows = BAR_ROWS[kind]
  // 基线 + 网格
  ctx.save()
  ctx.strokeStyle = '#B0BEC5'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(x + 18, baseY)
  ctx.lineTo(x + w - 18, baseY)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(176,190,197,0.45)'
  ctx.lineWidth = 0.8
  ctx.setLineDash([3, 3])
  for (const k of [2, 4, 6, 8]) {
    const gy = baseY - k * pxKpa
    ctx.beginPath()
    ctx.moveTo(x + 46, gy)
    ctx.lineTo(x + w - 18, gy)
    ctx.stroke()
    txt(ctx, `${k}`, x + 40, gy, { color: '#90A4AE', fs: 7.4, weight: 700, align: 'right' })
  }
  ctx.restore()

  const centers = kind === 1 ? [x + 140, x + 336] : [x + 96, x + 246, x + 396]
  const bw = kind === 1 ? 70 : 62
  rows.forEach((r, i) => {
    const cx = centers[i]
    const p = pressurePa(r.orient, r.w) ?? 0
    const frac = i < st.stage ? 1 : i === st.stage ? st.barK : 0
    const bh = (p / 1000) * pxKpa * frac
    const cur = i === st.stage
    if (bh > 1) {
      const g = ctx.createLinearGradient(0, baseY - bh, 0, baseY)
      const top = kind === 1 ? (r.orient === 'legs' ? '#7e57c2' : '#90caf9') : '#7e57c2'
      const bot = kind === 1 ? (r.orient === 'legs' ? '#5e35b1' : '#64b5f6') : '#5e35b1'
      g.addColorStop(0, top)
      g.addColorStop(1, bot)
      ctx.save()
      ctx.fillStyle = g
      rr(ctx, cx - bw / 2, baseY - bh, bw, bh, 4)
      ctx.fill()
      ctx.strokeStyle = cur ? '#FB8C00' : 'rgba(70,40,120,0.35)'
      ctx.lineWidth = cur ? 2 : 1
      ctx.stroke()
      ctx.restore()
    }
    const on = frac >= 0.98
    txt(ctx, on ? formatPa(p) : '—', cx, baseY - bh - 11, {
      color: on ? (cur ? C_RED : '#2E6B23') : '#B0BEC5', fs: 11.4, weight: 900, align: 'center', font: MONO,
    })
    txt(ctx, r.lab, cx, baseY + 16, { color: cur ? '#E65100' : '#455A64', fs: 10.4, weight: cur ? 800 : 700, align: 'center' })
    txt(ctx, r.sub, cx, baseY + 29, { color: '#90A4AE', fs: 8.2, weight: 600, align: 'center' })
  })
}

/* ---------------- 数据记录卡（右侧） ---------------- */
const DATA_ROWS = {
  1: [
    { lab: '正放（四腿）', orient: 'legs', w: 0 },
    { lab: '倒放（桌面）', orient: 'top', w: 0 },
  ],
  2: [
    { lab: '0 个钩码', orient: 'legs', w: 0 },
    { lab: '+1 个钩码', orient: 'legs', w: 1 },
    { lab: '+2 个钩码', orient: 'legs', w: 2 },
  ],
}

function drawDataCard(ctx, st, kind) {
  const x = 152
  const y = -152
  const w = 192
  const h = 198
  card(ctx, x, y, w, h, { r: 12 })
  txt(ctx, kind === 1 ? '📋 压力 2.0 N 不变 · 记录' : '📋 小桌正放 · 记录', x + 12, y + 17, { color: '#263238', fs: 10.2, weight: 800 })
  txt(ctx, '压强 p', x + 12, y + 37, { color: '#78909C', fs: 8.4, weight: 700 })
  txt(ctx, '凹陷 / 受力面积', x + w - 12, y + 37, { color: '#78909C', fs: 8.4, weight: 700, align: 'right' })
  ctx.save()
  ctx.strokeStyle = '#E3EAF2'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(x + 9, y + 46)
  ctx.lineTo(x + w - 9, y + 46)
  ctx.stroke()
  ctx.restore()

  const rows = DATA_ROWS[kind]
  rows.forEach((r, i) => {
    const ry = y + 55 + i * 42
    const on = i < st.stage || (i === st.stage && st.settled)
    const cur = i === st.stage
    if (cur) {
      ctx.save()
      ctx.fillStyle = 'rgba(255,243,224,0.9)'
      rr(ctx, x + 6, ry - 3, w - 12, 39, 6)
      ctx.fill()
      ctx.restore()
    }
    const p = pressurePa(r.orient, r.w)
    const d = indentCm(r.orient, r.w) ?? 0
    const s = contactAreaCm2(r.orient) ?? 0
    txt(ctx, r.lab, x + 12, ry + 8, { color: cur ? '#E65100' : '#455A64', fs: 9.6, weight: cur ? 800 : 700 })
    txt(ctx, on ? formatPa(p) : '—', x + w - 12, ry + 8, {
      color: on ? (cur ? C_RED : '#6A1B9A') : '#B0BEC5', fs: 11.6, weight: 900, align: 'right', font: MONO,
    })
    txt(ctx, on ? `凹陷 ${formatIndent(d)} · S = ${formatArea(s)}` : '放上小桌后读出', x + 12, ry + 25, {
      color: on ? '#607D8B' : '#B0BEC5', fs: 8.0, weight: 700,
    })
  })
  // 底部小结
  txt(ctx, kind === 1
    ? (st.stage === 1 && st.settled ? '压力一定：受力面积越小，作用效果越明显' : '压力一定（2.0 N），只改朝向')
    : (st.stage === 2 && st.settled ? '受力面积一定：压力越大，作用效果越明显' : '受力面积一定（4.0 cm²），只改压力'),
  x + w / 2, y + h - 8, { color: (st.stage === st.n - 1 && st.settled) ? '#2E6B23' : '#90A4AE', fs: 8.0, weight: 800, align: 'center' })
}

/* ---------------- 步骤 ②③ 探究（受力面积 / 压力） ---------------- */
function drawStep12(ctx, st, step) {
  drawPressureRoom(ctx, DESIGN_W, DESIGN_H)
  if (step === 1) {
    drawTopBar(ctx, CHIPS[1], st.stage, '② 探究受力面积（压力 2.0 N 不变）', '压力不变 · 只改朝向')
  } else {
    drawTopBar(ctx, CHIPS[2], st.stage, '③ 探究压力（始终正放，S = 4.0 cm²）', '受力面积不变 · 只改压力')
  }
  const o = orientOf(st.orient)
  drawBench(ctx, {
    orient: st.orient,
    weights: st.weights,
    sinkCm: st.sink,
    liftCm: st.lift,
    showRuler: true,
    showRulerTag: false,
    showForce: st.settled,
    showPressure: st.settled,
  })
  drawBarCard(ctx, st, step)
  drawDataCard(ctx, st, step)

  // 右侧动态读数浮签（数据卡下方、海绵右侧的空白区）
  const S = contactAreaCm2(st.orient) ?? 0
  const p = pressurePa(st.orient, st.weights)
  const d = indentCm(st.orient, st.weights) ?? 0
  if (st.phase === 'prep') {
    tagC(ctx, 262, 88, '✋ 提起小桌，准备…', { bg: 'rgba(227,242,253,0.96)', stroke: '#90CAF9', color: '#0D47A1', fs: 9.4, h: 19, padX: 9 })
  } else if (st.phase === 'fall') {
    tagC(ctx, 262, 88, `轻放：${o.name}（${o.pose}）`, { bg: 'rgba(227,242,253,0.96)', stroke: '#90CAF9', color: '#0D47A1', fs: 9.4, h: 19, padX: 9 })
  } else {
    tagC(ctx, 262, 84, `${o.name}（${o.pose}）· F = ${formatForce(forceN(st.weights))}`, { bg: 'rgba(255,248,231,0.96)', stroke: '#E6C37A', color: '#8A5A00', fs: 9.4, h: 19, padX: 9 })
    tagC(ctx, 262, 108, `S = ${formatArea(S)} · p = ${formatPa(p)}`, { bg: 'rgba(243,229,245,0.96)', stroke: '#BA68C8', color: '#6A1B9A', fs: 9.4, h: 19, padX: 9 })
    tagC(ctx, 262, 132, `凹陷 ${formatIndent(d)}`, { bg: 'rgba(255,235,238,0.96)', stroke: '#EF9A9A', color: '#B71C1C', fs: 9.4, h: 19, padX: 9 })
  }

  // 底部提示
  const F = forceN(st.weights)
  if (st.settled) {
    if (st.stage === st.n - 1) {
      drawBottom(ctx, step === 1
        ? '比较两次：压力相同（2.0 N）→ 受力面积越小（64.0 → 4.0 cm²），压力作用效果越明显'
        : '比较三次：受力面积相同（4.0 cm²）→ 压力越大（2.0 → 3.0 N），压力作用效果越明显', 'ok')
    } else if (step === 1) {
      drawBottom(ctx, `第 ${st.stage + 1} 组：${o.name}（${o.pose}）· S = ${formatArea(S)} → p = ${formatPa(p)}，凹陷 ${formatIndent(d)}`, 'warn')
    } else {
      drawBottom(ctx, `第 ${st.stage + 1} 组：小桌正放${st.weights ? ` + ${st.weights} 个钩码` : '（不加钩码）'} · F = ${formatForce(F)} → p = ${formatPa(p)}，凹陷 ${formatIndent(d)}`, 'warn')
    }
  } else if (st.phase === 'fall') {
    drawBottom(ctx, '轻放小桌，海绵正在凹陷…看刻度尺读数', 'info')
  } else if (step === 1) {
    drawBottom(ctx, `第 ${st.stage + 1} 组：不加钩码（压力 F = 2.0 N 不变），小桌「${o.name}」（${o.pose}）轻放在海绵上`, 'info')
  } else {
    drawBottom(ctx, `第 ${st.stage + 1} 组：小桌始终正放（S = 4.0 cm²），${st.weights ? `加 ${st.weights} 个钩码` : '不加钩码'} → 轻放在海绵上`, 'info')
  }
  // 压力 0 N 保证无“零读数”分支：F 恒 ≥ 2.0 N
}

/* ---------------- 步骤 ④ 易错辨析 ---------------- */
function drawStep3(ctx) {
  drawPressureRoom(ctx, DESIGN_W, DESIGN_H)
  card(ctx, -344, -224, 688, 46, { r: 12 })
  txt(ctx, '④ 易错辨析：压力、受力面积，别弄错！', -330, -208, { color: '#263238', fs: 12.4, weight: 800 })
  txt(ctx, '一定时 · 转换法', 330, -208, { color: '#78909C', fs: 9.2, weight: 600, align: 'right' })

  /* 面板 A：受力面积算错 */
  card(ctx, -344, -166, 338, 160, { r: 12, fill: 'rgba(255,235,238,0.72)', stroke: '#EF9A9A' })
  txt(ctx, '✗ 受力面积算错：正放算 64 cm²？', -330, -148, { color: '#B71C1C', fs: 11.4, weight: 800 })
  txt(ctx, '正放：四腿着海绵，S = 4×1.0 cm² = 4.0 cm²', -330, -127, { color: '#37474F', fs: 9.4, weight: 700 })
  txt(ctx, '✗ 8×8 = 64 cm² 是倒放时桌面的受力面积', -330, -110, { color: '#B71C1C', fs: 9.0, weight: 700 })
  // 迷你实验图（正放压入海绵）
  ctx.save()
  ctx.translate(-281, -95)
  ctx.scale(0.42, 0.42)
  drawBench(ctx, { orient: 'legs', weights: 0, showRuler: false, showForce: false, showPressure: false })
  ctx.restore()
  // 右：四腿小方块 vs 大桌面
  for (let i = 0; i < 4; i++) {
    const sx = -240 + (i % 2) * 12
    const sy = -94 + Math.floor(i / 2) * 12
    ctx.save()
    ctx.fillStyle = '#D9AE72'
    rr(ctx, sx, sy, 10, 10, 1.5)
    ctx.fill()
    ctx.strokeStyle = '#8D6A3A'
    ctx.lineWidth = 0.9
    ctx.stroke()
    ctx.restore()
  }
  txt(ctx, '4 条腿 共 4.0 cm²', -228, -64, { color: '#2E6B23', fs: 8.2, weight: 800, align: 'center' })
  ctx.save()
  ctx.fillStyle = '#EBCB96'
  rr(ctx, -170, -96, 40, 40, 2)
  ctx.fill()
  ctx.strokeStyle = '#8D6A3A'
  ctx.lineWidth = 1.1
  ctx.stroke()
  ctx.strokeStyle = 'rgba(141,106,58,0.5)'
  ctx.lineWidth = 0.7
  for (let i = 1; i < 4; i++) {
    ctx.beginPath()
    ctx.moveTo(-170 + i * 10, -96)
    ctx.lineTo(-170 + i * 10, -56)
    ctx.moveTo(-170, -96 + i * 10)
    ctx.lineTo(-130, -96 + i * 10)
    ctx.stroke()
  }
  ctx.restore()
  txt(ctx, '桌面 8×8 = 64 cm²', -150, -48, { color: '#B71C1C', fs: 8.2, weight: 800, align: 'center' })

  /* 面板 B：压力 ≠ 重力 */
  card(ctx, 6, -166, 338, 160, { r: 12, fill: 'rgba(241,248,233,0.78)', stroke: '#A5D6A7' })
  txt(ctx, '✓ 压力 ≠ 重力（水平静止时才数值相等）', 20, -148, { color: '#2E6B23', fs: 11.4, weight: 800 })
  txt(ctx, '本实验：小桌静止在水平海绵上 → F = G桌 + G码', 20, -126, { color: '#37474F', fs: 9.2, weight: 700 })
  txt(ctx, '若用手竖直向下压：F = G + F手（压力变大了！）', 20, -108, { color: '#37474F', fs: 9.2, weight: 700 })
  // 迷你小桌 + 手压箭头
  ctx.save()
  const deskY = -34
  ctx.strokeStyle = '#B0BEC5'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(28, deskY)
  ctx.lineTo(126, deskY)
  ctx.stroke()
  ctx.translate(86.2, -100)
  ctx.scale(0.6, 0.6)
  drawTable(ctx, tableGeom('legs', 0, 0))
  ctx.restore()
  // 手压箭头（画在小桌顶面上方）
  ctx.save()
  const ax = 70
  ctx.strokeStyle = '#C62828'
  ctx.lineWidth = 2.2
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(ax, -100)
  ctx.lineTo(ax, -75)
  ctx.stroke()
  ctx.fillStyle = '#C62828'
  ctx.beginPath()
  ctx.moveTo(ax, -67.5)
  ctx.lineTo(ax - 4.4, -76.5)
  ctx.lineTo(ax + 4.4, -76.5)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
  txt(ctx, 'F手', 82, -88, { color: '#C62828', fs: 9.2, weight: 800 })
  txt(ctx, '✓ 水平静止：F = G（数值相等）', 124, -62, { color: '#2E6B23', fs: 8.8, weight: 800 })
  txt(ctx, '压力 ⊥ 接触面，作用在受力面上', 124, -44, { color: '#455A64', fs: 8.6, weight: 700 })
  txt(ctx, '施力、受力物体都不同 → 不是同一个力', 124, -26, { color: '#455A64', fs: 8.6, weight: 700 })

  /* 面板 C：转换法 */
  card(ctx, -344, 6, 688, 102, { r: 12 })
  txt(ctx, '🔍 转换法：用什么「显示」压力的作用效果？', -330, 24, { color: '#263238', fs: 11.2, weight: 800 })
  const cols = [
    ['✓ 同一块海绵', '凹陷越深 → 作用效果越明显', '#2E6B23'],
    ['✓ 沙子、泡沫也可以', '✗ 硬木板形变太小，不行', '#455A64'],
    ['✗ 「切去一半」小桌', '压力和受力面积同时变，不能用', '#B71C1C'],
  ]
  cols.forEach((c, i) => {
    const cx = -326 + i * 229
    txt(ctx, c[0], cx, 52, { color: c[2], fs: 9.8, weight: 800 })
    txt(ctx, c[1], cx, 76, { color: '#546E7A', fs: 9.0, weight: 700 })
  })

  /* 结论金句 */
  card(ctx, -344, 122, 688, 56, { r: 12, fill: '#FFF8E1', stroke: '#FFE082' })
  txt(ctx, '📌 压力一定时，受力面积越小，压力的作用效果越明显', 0, 140, { color: '#8A5A00', fs: 11.4, weight: 900, align: 'center' })
  txt(ctx, '受力面积一定时，压力越大，压力的作用效果越明显', 0, 162, { color: '#8A5A00', fs: 11.4, weight: 900, align: 'center' })

  drawBottom(ctx, '转换法 + 控制变量法：海绵凹陷越深 → 作用效果越明显；结论别忘了「……一定时」', 'ok')
}

function drawScene(ctx, st, step, clock) {
  if (step === 0) drawStep0(ctx, st, clock)
  else if (step === 1 || step === 2) drawStep12(ctx, st, step)
  else drawStep3(ctx)
}

/* ================================================================== */
export default function PressureEffectScene() {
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
      const k = Math.min(width / DESIGN_W, height / DESIGN_H) || 1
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
      ctx.translate(R.W / 2, R.H / 2)
      drawScene(ctx, st, s.step, now / 1000)
      ctx.restore()

      if (s.run && st.done && !s.dinged) {
        s.dinged = true
        ding(1)
      }
      const key = `${s.step}|${st.done ? 1 : 0}|${st.hl != null ? st.hl : ''}|${st.stage != null ? st.stage : ''}|${st.settled ? 1 : 0}|${st.phase || ''}|${Math.floor(s.t * 8)}`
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
    '▶ 演示：逐项认识 4 件器材',
    '▶ 演示：压力不变，正放 vs 倒放看凹陷',
    '▶ 演示：正放不变，加钩码看凹陷',
    '▶ 演示：易错辨析与结论金句',
  ]
  const PRIMARY_RUN = [
    '正在演示：逐项点亮器材…',
    '正在演示：2.00 cm → 0.13 cm…',
    '正在演示：2.00 → 2.50 → 3.00 cm…',
    '正在演示：易错点与结论…',
  ]
  const primaryLabel = !s.run ? PRIMARY_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]

  const sOrient = step === 1 ? (st.orient || 'legs') : 'legs'
  const liveItems = step === 0
    ? [
      ['海绵', '24×16×6 cm', C_BLUE],
      ['小桌重力', '2.0 N', C_ORANGE],
      ['钩码', '0.5 N/只', C_TEAL],
    ]
    : step === 1 || step === 2
      ? [
        ['压力 F', `${forceN(st.weights ?? 0).toFixed(1)} N`, C_BLUE],
        ['受力面积 S', st.settled ? formatArea(contactAreaCm2(sOrient) ?? 0) : '—', C_RED],
        ['压强 p / 凹陷', st.settled ? `${formatPa(pressurePa(sOrient, st.weights ?? 0))} · ${formatIndent(indentCm(sOrient, st.weights ?? 0))}` : '—', C_GREEN],
      ]
      : [
        ['正放压强', '5.00 kPa', C_RED],
        ['倒放压强', '312.5 Pa', C_BLUE],
        ['压强公式', 'p = F/S', C_GREEN],
      ]

  const footNote = `口径：g 取 10 N/kg · 小桌 ${TABLE.weightN.toFixed(1)} N（200 g）· 钩码 0.5 N/只 · 正放 S = 4.0 cm² / 倒放 S = 64.0 cm² · p = F/S · 凹陷深度为教学示意（弹性限度内 d = 0.040 cm/kPa × p，上限 3.00 cm）`
  const title = '探究压力作用效果的影响因素'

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
        <NbPressureLab key={labKey} />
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
                <div style={styles.panelTitle}>🧱 探究压力作用效果的影响因素</div>
                <div style={styles.panelSub}>海绵 + 小桌 + 钩码 + 刻度尺 · 转换法 · 控制变量法</div>
              </div>
              <span style={styles.badge}>八年级</span>
            </div>

            {!compact && (
              <div style={styles.stepRow}>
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
                  <b style={{ color, fontWeight: 800, fontSize: compact ? 10 : 11.5 }}>{v}</b>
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
  demoPaneStack: { flex: '0 0 auto', height: '38vh', minHeight: 250 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvasAbs: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 12, background: '#F8FAFC', touchAction: 'none' },
  railRow: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 6, flex: '0 0 auto' },
  side: {
    width: 350, flex: '0 0 350px', minHeight: 0, background: '#fff', borderLeft: '1px solid #DDE5ED',
    boxShadow: '-6px 0 18px rgba(38,50,56,0.04)', display: 'flex', flexDirection: 'column',
  },
  sideCompact: { width: 284, flex: '0 0 284px' },
  sideStack: { width: '100%', flex: '1 1 auto', maxHeight: 'none', minHeight: 0, borderLeft: 'none', borderTop: '1px solid #DDE5ED', boxShadow: '0 -6px 18px rgba(38,50,56,0.10)' },
  sideScroll: { flex: '1 1 auto', minHeight: 0, overflowY: 'auto', padding: '12px 14px 10px', boxSizing: 'border-box' },
  sideFooter: { flex: '0 0 auto', padding: '8px 14px 12px', borderTop: '1px solid #EEF2F6', background: '#fff' },
  panelHead: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 10 },
  panelTitle: { fontSize: 15, fontWeight: 800, color: '#263238' },
  panelSub: { fontSize: 11, color: '#78909C', marginTop: 3 },
  badge: { fontSize: 10, color: '#1565C0', background: '#E3F2FD', borderRadius: 999, padding: '3px 8px', whiteSpace: 'nowrap' },
  stepRow: { display: 'flex', gap: 5, marginBottom: 10, flexWrap: 'wrap' },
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
  busy: { opacity: 0.62, cursor: 'default' },
  footNote: { marginTop: 6, fontSize: 10, color: '#90A4AE', textAlign: 'center' },
}