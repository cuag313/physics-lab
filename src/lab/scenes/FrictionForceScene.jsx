/**
 * FrictionForceScene.jsx — 「探究滑动摩擦力大小与哪些因素有关」场景（Tab1 四步演示 + Tab2 自己动手）
 *
 * Tab1 设计坐标 720×480（居中 0,0），与 Tab2 共用 frictionRig.js（PPC = 6.0 px/cm，1:1 实物折算）。
 * 四步（抖音对标：结论干脆、控制变量、表格逐行出现）：
 *   ① 认器材（6 件器材逐项点亮） ② 探究压力（木板，0/1/2 个砝码 → 0.8/1.2/1.6 N）
 *   ③ 探究粗糙程度（压力 3.0 N，木板/棉布/毛巾 → 1.2/1.8/2.4 N） ④ 易错辨析（匀速 vs 加速猛拉、侧放面积减半）
 * 右侧六栏（实验目的 / 原理 / 器材 / 操作步骤 / 注意事项 / 实验结论）全部走 RichText，关键文字 **加粗**。
 */
import React, { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import { useStageLayout } from '../utils/stageLayout'
import RichText from '../ui/RichText'
import NbFrictionLab from './NbFrictionLab'
import { useHideMobileFit } from '../ui/MobileZoom'
import {
  SPRING, roundToDiv, frictionN, normalForceN, surfaceOf,
} from './frictionModel'
import {
  START_BX, TRAVEL, BS, BDX, BDY, withBench, benchPt, drawFrictionRoom, drawBench, drawFabricPad,
  card, txt, rr, tagC, benchGeom, FONT,
} from './frictionRig'

const DESIGN_W = 720
const DESIGN_H = 480
const CLEAN_MIN_X = -360
const CLEAN_TOP = -140
const CLEAN_VIEW_W = 690
const CLEAN_CX = -30
const MONO = 'Consolas, "Courier New", monospace'
const C_RED = '#C62828'
const C_BLUE = '#1565C0'
const C_TEAL = '#00838F'
const C_ORANGE = '#E65100'
const C_GREEN = '#2E7D32'

const DUR = [5.6, 8.6, 8.2, 6.4]
const SHOW_BX = -175 // ① 认器材时整台装置的位置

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
  purpose: '探究**滑动摩擦力**的大小与哪些因素有关，学会用**控制变量法**测滑动摩擦力。',
  principle: '用测力计沿水平方向**匀速直线**拉木块，二力平衡 → **拉力 F = 滑动摩擦力 f**，示数就是摩擦力。\n探究时用**控制变量法**：一次只改一个因素，其他因素保持不变，再比较示数。',
  apparatus: '**长木板**（较光滑）、棉布（较粗糙）、毛巾（更粗糙）；木块（重 2.0 N）、**砝码**（每个 1.0 N）、条形盒弹簧测力计（5 N，分度 0.2 N）。',
}

const STEPS = [
  { short: '① 认器材', name: '认器材' },
  { short: '② 探究压力', name: '压力' },
  { short: '③ 探究粗糙程度', name: '粗糙程度' },
  { short: '④ 易错辨析', name: '易错' },
]

const STEP_GUIDE = [
  [
    '弹簧测力计：**量程 5 N**、**分度 0.2 N**；用前先调零，并沿轴线轻拉几次挂钩。',
    '木块重 **2.0 N**，每个砝码重 **1.0 N**：在木块上加砝码，就是增大木块对接触面的**压力**。',
    '三种接触面：木板较光滑、棉布较粗糙、毛巾更粗糙——比较的是**接触面的粗糙程度**。',
  ],
  [
    '木块放在**长木板**上，不加砝码：匀速直线拉动，示数 **0.8 N**。',
    '木块上加 1 个砝码（压力 3.0 N）：示数 **1.2 N**。',
    '再加 1 个砝码（压力 4.0 N）：示数 **1.6 N**。',
    '比较：接触面相同（木板），**压力越大，滑动摩擦力越大**。',
  ],
  [
    '木块上加 1 个砝码（压力 3.0 N），在**木板**上匀速拉：示数 **1.2 N**。',
    '换上**棉布**（更粗糙）：示数 **1.8 N**。',
    '换上**毛巾**（更粗糙）：示数 **2.4 N**。',
    '比较：压力相同，**接触面越粗糙，滑动摩擦力越大**。',
  ],
  [
    '✓ 正确：**匀速直线**拉动，二力平衡 → 示数 **0.8 N** 就是滑动摩擦力。',
    '✗ 错误：**加速猛拉**，拉力大于滑动摩擦力 → 示数冲到 1.4 N 还乱跳，**不能当摩擦力读数**。',
    '木块**侧放**（接触面积减半）再匀速拉：仍是 **0.8 N** → 滑动摩擦力与**接触面积无关**。',
  ],
]

const STEP_NOTES = [
  [
    '使用前做到「三看」：看**量程**（5 N）→ 看**分度值**（0.2 N）→ 看指针是否指在**0 刻度**。',
    '所测的力不能超过量程；读数时视线正对指针。',
  ],
  [
    '只改**砝码个数**（压力）；木板、木块、拉动方式都不变。',
    '必须**匀速直线**拉动：不匀速时拉力不等于滑动摩擦力。',
  ],
  [
    '只换**接触面**；木块上的砝码不动，保证**压力相同**。',
    '布要铺平、盖满滑动这一段；木块始终在所选接触面上滑动。',
  ],
  [
    '结论里要写「**…一定时**」：压力一定时、接触面粗糙程度一定时，不能只说「越大越大」。',
    '「切去一半木块」同时改变了压力和接触面积，**不能**用来探究面积的影响。',
  ],
]

const CONCLUSION = [
  '工具：弹簧测力计（5 N，分度 0.2 N）；木块 2.0 N、砝码 1.0 N/个 → 压力为 **2.0 / 3.0 / 4.0 N**。',
  '粗糙程度一定（木板）时：0.8 N → 1.2 N → 1.6 N，**压力越大，滑动摩擦力越大**。',
  '压力一定（3.0 N）时：木板 1.2 N → 棉布 1.8 N → 毛巾 2.4 N，**接触面越粗糙，滑动摩擦力越大**。',
  '滑动摩擦力只与**压力大小**和**接触面的粗糙程度**有关，与接触面积、运动速度**无关**。',
]

const HANDS_ON = {
  goal: '用弹簧测力计、木块、砝码和长木板，自己探究滑动摩擦力大小与压力、接触面粗糙程度的关系',
  apparatus: ['长木板（50×12×1 cm）、棉布、毛巾', '木块（重 2.0 N，带挂钩）、砝码 2 只（每只 1.0 N）', '条形盒弹簧测力计（5 N，分度 0.2 N）'],
  steps: [
    '按顺序装配 6 件器材：长木板 → 棉布 → 毛巾 → 木块 → 砝码 → 弹簧测力计',
    '测力计调零：让红色指针对准 0 刻度线',
    '探究压力：木板上放木块，依次加 0、1、2 个砝码，每次匀速直线拉动木块，记录示数',
    '探究粗糙程度：保持 1 个砝码不变，依次换木板、棉布、毛巾，每次匀速直线拉动木块，记录示数',
    '点「得出结论」，核对两条结论',
  ],
  note: '只有匀速直线拉动时，测力计示数才等于滑动摩擦力；「加速猛拉」的示数不能记录。',
}

const CHIPS = {
  1: ['① 不放砝码', '② +1 个砝码', '③ +2 个砝码'],
  2: ['① 木板', '② 棉布', '③ 毛巾'],
}
const SURF_SEQ = ['wood', 'cotton', 'towel']

/* ---------------- 演示状态（step, t → 画面所需量） ---------------- */
function clamp(v, a = 0, b = 1) { return Math.max(a, Math.min(b, v)) }
function easeInOut(p) { return p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p) }

function demoState(step, t, run) {
  if (step === 0) {
    const hl = run && t < 5.4 ? Math.floor(t / 0.9) : -1
    return { hl, done: run && t >= 5.4 }
  }
  if (step === 1 || step === 2) {
    const stageDur = step === 1 ? 2.7 : 2.6
    const total = stageDur * 3 + 0.4
    const tt = Math.min(t, total)
    const stage = Math.min(2, Math.floor(tt / stageDur))
    const local = tt - stage * stageDur
    const RET = 0.28
    const PULL = 1.55
    const surface = step === 1 ? 'wood' : SURF_SEQ[stage]
    const weights = step === 1 ? stage : 1
    const target = frictionN(surface, weights) || 0
    let bx
    let pullK
    let reading
    if (local < RET) {
      bx = stage === 0 ? START_BX : START_BX + TRAVEL * (1 - easeInOut(local / RET))
      pullK = 0
      reading = 0
    } else {
      pullK = clamp((local - RET) / PULL)
      bx = START_BX + TRAVEL * easeInOut(pullK)
      reading = pullK <= 0 ? 0 : Math.min(SPRING.rangeN, roundToDiv(target * Math.min(1, pullK / 0.35)) || 0)
    }
    return {
      stage, local, pullK, bx, reading, surface, weights, target,
      settled: pullK >= 1,
      tt, total,
      done: run && t >= DUR[step] - 1e-6,
    }
  }
  // step 3：静态对比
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
  txt(ctx, text, 0, 212.6, { color, fs: 10.6, weight: 800, align: 'center' })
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
    left = '认识器材 · 共 6 件'
    right = '测力计 5 N/0.2 N · 木块 2.0 N'
  } else if (step === 1 || step === 2) {
    left = step === 1 ? '② 探究压力 · 保持木板不变' : '③ 探究粗糙程度 · 压力 3.0 N 不变'
    const N = normalForceN(st.weights ?? 0) ?? 0
    const state = st.settled ? `f = ${st.target.toFixed(1)} N` : st.pullK > 0 ? '匀速拉动中…' : '准备拉动'
    right = step === 1
      ? `压力 ${N.toFixed(1)} N · ${state}`
      : `${surfaceOf(st.surface)?.name || ''} · ${state}`
  } else {
    left = '④ 易错辨析 · 匀速才是滑动摩擦力'
    right = '加速猛拉≠f · 侧放面积半 · f 不变'
  }
  const chip = (x, w, text, accent, fill, stroke) => {
    card(ctx, x, -136, w, 28, { r: 14, fill, stroke, lw: 1.1 })
    ctx.fillStyle = accent
    ctx.beginPath()
    ctx.arc(x + 12, -122, 3.1, 0, Math.PI * 2)
    ctx.fill()
    cleanTxt(ctx, text, x + 20, -121.4, { fs: 12.2, weight: 800, color: '#37474F', align: 'left', maxWidth: w - 28 })
  }
  chip(-354, 334, left, '#0E7490', 'rgba(255,255,255,0.95)', '#D6E4EC')
  chip(-12, 332, right, '#E65100', 'rgba(255,248,231,0.95)', '#E6C37A')
}

function drawCleanSummary(ctx, text) {
  if (!text) return
  const maxW = 630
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
  rr(ctx, CLEAN_CX - w / 2, 204, w, 30, 15)
  ctx.fillStyle = 'rgba(38,50,56,0.85)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.16)'
  ctx.lineWidth = 1
  ctx.stroke()
  cleanTxt(ctx, text, CLEAN_CX, 219.2, { fs, weight: 800, color: '#FFFFFF', align: 'center', baseline: 'middle' })
  ctx.restore()
}

/* ---------------- 数据记录卡（右侧逐行出现） ---------------- */
function drawDataCard(ctx, st, kind) {
  const x = 152
  const y = -152
  const w = 192
  const h = 156
  card(ctx, x, y, w, h, { r: 12 })
  txt(ctx, kind === 1 ? '📋 木板 · 数据记录' : '📋 压力 3.0 N · 数据记录', x + 13, y + 19, { color: '#263238', fs: 10.6, weight: 800 })
  txt(ctx, '压力 N', x + 13, y + 41, { color: '#78909C', fs: 8.6, weight: 700 })
  txt(ctx, '示数 f', x + w - 13, y + 41, { color: '#78909C', fs: 8.6, weight: 700, align: 'right' })
  ctx.save()
  ctx.strokeStyle = '#E3EAF2'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(x + 10, y + 50)
  ctx.lineTo(x + w - 10, y + 50)
  ctx.stroke()
  ctx.restore()

  const rows = kind === 1
    ? [
      { lab: '2.0 N（不加砝码）', surf: 'wood', w: 0 },
      { lab: '3.0 N（+1 个砝码）', surf: 'wood', w: 1 },
      { lab: '4.0 N（+2 个砝码）', surf: 'wood', w: 2 },
    ]
    : [
      { lab: '木板（较光滑）', surf: 'wood', w: 1 },
      { lab: '棉布（较粗糙）', surf: 'cotton', w: 1 },
      { lab: '毛巾（更粗糙）', surf: 'towel', w: 1 },
    ]
  rows.forEach((r, i) => {
    const ry = y + 62 + i * 27
    const on = i < st.stage || (i === st.stage && st.pullK >= 0.5)
    const cur = i === st.stage
    if (cur) {
      ctx.save()
      ctx.fillStyle = 'rgba(255,243,224,0.9)'
      rr(ctx, x + 6, ry - 8, w - 12, 24, 6)
      ctx.fill()
      ctx.restore()
    }
    txt(ctx, r.lab, x + 13, ry + 4, { color: cur ? '#E65100' : '#455A64', fs: 9.2, weight: cur ? 800 : 700 })
    const f = frictionN(r.surf, r.w)
    txt(ctx, on ? `${f.toFixed(1)} N` : '—', x + w - 13, ry + 4, {
      color: on ? (cur ? '#C62828' : '#2E7D32') : '#B0BEC5', fs: 13, weight: 900, align: 'right', font: MONO,
    })
  })
  // 底部小结
  const all = st.stage === 2 && st.settled
  txt(ctx, kind === 1 ? (all ? '压力越大，滑动摩擦力越大' : '只改压力，其余不变') : (all ? '越粗糙，滑动摩擦力越大' : '只改粗糙程度，压力不变'),
    x + w / 2, y + h - 13, { color: all ? '#2E6B23' : '#90A4AE', fs: 8.8, weight: 800, align: 'center' })
}

/* ---------------- 手机横屏专用：数据记录卡 / 柱状图卡（适配铺满画幅） ---------------- */
function drawCleanDataCard(ctx, st, kind) {
  const x = 108
  const y = -104
  const w = 184
  const h = 166
  card(ctx, x, y, w, h, { r: 12 })
  cleanTxt(ctx, kind === 1 ? '📋 木板 · 数据记录' : '📋 压力 3.0 N · 数据记录', x + 11, y + 16, { fs: 10.8, weight: 800, color: '#263238', align: 'left' })
  cleanTxt(ctx, '压力 N', x + 11, y + 37, { fs: 9, weight: 700, color: '#78909C', align: 'left' })
  cleanTxt(ctx, '示数 f', x + w - 11, y + 37, { fs: 9, weight: 700, color: '#78909C', align: 'right' })
  ctx.save()
  ctx.strokeStyle = '#E3EAF2'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(x + 9, y + 45)
  ctx.lineTo(x + w - 9, y + 45)
  ctx.stroke()
  ctx.restore()

  const rows = kind === 1
    ? [
      { lab: '2.0 N 木块', surf: 'wood', w: 0 },
      { lab: '3.0 N +1 砝码', surf: 'wood', w: 1 },
      { lab: '4.0 N +2 砝码', surf: 'wood', w: 2 },
    ]
    : [
      { lab: '木板·较光滑', surf: 'wood', w: 1 },
      { lab: '棉布·较粗糙', surf: 'cotton', w: 1 },
      { lab: '毛巾·更粗糙', surf: 'towel', w: 1 },
    ]
  rows.forEach((r, i) => {
    const ry = y + 58 + i * 28
    const on = i < st.stage || (i === st.stage && st.pullK >= 0.5)
    const cur = i === st.stage
    if (cur) {
      ctx.save()
      ctx.fillStyle = 'rgba(255,243,224,0.9)'
      rr(ctx, x + 5, ry - 8, w - 10, 24, 6)
      ctx.fill()
      ctx.restore()
    }
    cleanTxt(ctx, r.lab, x + 11, ry + 4, { fs: 9.8, weight: cur ? 800 : 700, color: cur ? '#E65100' : '#455A64', align: 'left' })
    const f = frictionN(r.surf, r.w)
    cleanTxt(ctx, on ? `${f.toFixed(1)} N` : '—', x + w - 11, ry + 4, {
      fs: 13.2, weight: 900, color: on ? (cur ? '#C62828' : '#2E7D32') : '#B0BEC5', align: 'right', font: MONO,
    })
  })
  const all = st.stage === 2 && st.settled
  cleanTxt(ctx, kind === 1 ? (all ? '压力越大，滑动摩擦力越大' : '只改压力，其余不变') : (all ? '越粗糙，滑动摩擦力越大' : '只改粗糙程度，压力不变'),
    x + w / 2, y + h - 14, { fs: 9.6, weight: 800, color: all ? '#2E6B23' : '#90A4AE', align: 'center' })
}

function drawCleanBarCard(ctx, st, kind) {
  const x = -352
  const y = -104
  const w = 450
  const h = 166
  card(ctx, x, y, w, h, { r: 12 })
  cleanTxt(ctx, kind === 1 ? '📊 f 随压力 N 的变化' : '📊 f 随接触面粗糙程度的变化', x + 12, y + 15, { fs: 11.6, weight: 800, color: '#263238', align: 'left' })
  const all = st.stage === 2 && st.settled
  if (all) {
    cleanTxt(ctx, kind === 1 ? 'f 与 N 成正比：f / N = 0.40' : '越粗糙 → μ 越大 → f 越大', x + w - 12, y + 15, { fs: 9.8, weight: 800, color: '#2E6B23', align: 'right' })
  }
  cleanTxt(ctx, 'f / N', x + 12, y + 33, { fs: 9, weight: 700, color: '#78909C', align: 'left' })
  const baseY = 27
  const pxN = 35
  const rows = BAR_ROWS[kind]
  ctx.save()
  ctx.strokeStyle = '#B0BEC5'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(x + 16, baseY)
  ctx.lineTo(x + w - 16, baseY)
  ctx.stroke()
  ctx.restore()
  const centers = [x + 78, x + 225, x + 372]
  const bw = 58
  rows.forEach((r, i) => {
    const cx = centers[i]
    const f = frictionN(r.surf, r.w) || 0
    const frac = i < st.stage ? 1 : i === st.stage ? clamp((st.pullK - 0.45) / 0.4) : 0
    const bh = f * pxN * frac
    const cur = i === st.stage
    if (bh > 1) {
      const g = ctx.createLinearGradient(0, baseY - bh, 0, baseY)
      const top = kind === 1 ? '#e2b271' : r.surf === 'wood' ? '#e2b271' : r.surf === 'cotton' ? '#93acc2' : '#e6a658'
      const bot = kind === 1 ? '#c48f50' : r.surf === 'wood' ? '#c48f50' : r.surf === 'cotton' ? '#7691a8' : '#c9843c'
      g.addColorStop(0, top)
      g.addColorStop(1, bot)
      ctx.save()
      ctx.fillStyle = g
      rr(ctx, cx - bw / 2, baseY - bh, bw, bh, 4)
      ctx.fill()
      ctx.strokeStyle = cur ? '#FB8C00' : 'rgba(120,78,36,0.35)'
      ctx.lineWidth = cur ? 2 : 1
      ctx.stroke()
      ctx.restore()
    }
    const on = frac >= 0.98
    cleanTxt(ctx, on ? `${f.toFixed(1)} N` : '—', cx, baseY - bh - 11, {
      fs: 12.2, weight: 900, color: on ? (cur ? '#C62828' : '#2E6B23') : '#B0BEC5', align: 'center', font: MONO,
    })
    cleanTxt(ctx, r.lab, cx, baseY + 19, { fs: 10.6, weight: cur ? 800 : 700, color: cur ? '#E65100' : '#455A64', align: 'center' })
    cleanTxt(ctx, r.sub, cx, baseY + 32, { fs: 8.8, weight: 600, color: '#78909C', align: 'center' })
  })
}

/* ---------------- 步骤 ① 认器材 ---------------- */
/** 实验台局部坐标里的矩形 → 画布世界坐标（用于高亮框） */
function localRect(x, y, w, h) {
  return [BDX + BS * x, BDY + BS * y, BS * w, BS * h]
}

/** 抖音前 3 秒钩子：大字提问 + 四个待验证的猜想胶囊 */
function drawHookTitle(ctx, clean = false) {
  const ty = clean ? -84 : -98
  const sy = clean ? -50 : -63
  const py = clean ? -28 : -40
  txt(ctx, '滑动摩擦力的大小，到底谁说了算？', 0, ty, { color: '#263238', fs: clean ? 25 : 24, weight: 900, align: 'center' })
  txt(ctx, '用弹簧测力计拉一拉，让数据说话', 0, sy, { color: '#607D8B', fs: 12.6, weight: 700, align: 'center' })
  const pills = ['压力', '接触面粗糙程度', '接触面积', '运动速度']
  ctx.save()
  ctx.font = `800 12px ${'"Microsoft YaHei", "PingFang SC", sans-serif'}`
  const ws = pills.map((p) => ctx.measureText(p).width + 28)
  const gap = 12
  const total = ws.reduce((a, b) => a + b, 0) + gap * (pills.length - 1)
  let px = -total / 2
  pills.forEach((p, i) => {
    rr(ctx, px, py, ws[i], 28, 14)
    ctx.fillStyle = i === 0 ? 'rgba(255,243,224,0.96)' : i === 1 ? 'rgba(232,245,233,0.96)' : 'rgba(255,255,255,0.9)'
    ctx.fill()
    ctx.strokeStyle = i === 0 ? '#FB8C00' : i === 1 ? '#66BB6A' : '#CFD8DC'
    ctx.lineWidth = 1.4
    ctx.stroke()
    txt(ctx, p, px + ws[i] / 2, py + 14.4, { color: i === 0 ? '#E65100' : i === 1 ? '#2E7D32' : '#607D8B', fs: 12, weight: 800, align: 'center' })
    px += ws[i] + gap
  })
  ctx.restore()
}

function drawStep0(ctx, st, clock, clean = false) {
  drawFrictionRoom(ctx, DESIGN_W, DESIGN_H)
  if (clean) drawCleanHeader(ctx, st, 0)
  withBench(ctx, (c) => drawBench(c, { surface: 'wood', weights: 1, bx: SHOW_BX, reading: 0, show: { hand: true } }))
  if (clean) {
    drawFabricPad(ctx, 196, 194, 'cotton')
    drawFabricPad(ctx, 278, 194, 'towel')
    tagC(ctx, 196, 156, '棉布 · 较粗糙', { fs: 10.2, h: 17, padX: 8 })
    tagC(ctx, 278, 156, '毛巾 · 更粗糙', { fs: 10.2, h: 17, padX: 8 })
  } else {
    drawFabricPad(ctx, 66, 222, 'cotton')
    drawFabricPad(ctx, 150, 222, 'towel')
    tagC(ctx, 70, 188, '棉布 · 较粗糙', { fs: 8.4, h: 16, padX: 7 })
    tagC(ctx, 154, 188, '毛巾 · 更粗糙', { fs: 8.4, h: 16, padX: 7 })
  }

  // 顶部规格卡（手机横屏由 clean 顶部要点卡代替）
  if (!clean) {
    card(ctx, -344, -224, 688, 62, { r: 12 })
    txt(ctx, '🧰 弹簧测力计：量程 5 N，分度 0.2 N（用前调零）· 木块重 2.0 N · 砝码 1.0 N/个', -330, -206, { color: '#263238', fs: 10.8, weight: 800 })
    txt(ctx, '🟫 接触面：木板（较光滑）＜ 棉布（较粗糙）＜ 毛巾（更粗糙）——粗糙程度依次增大', -330, -183, { color: '#37474F', fs: 10.8, weight: 800 })
  }

  drawHookTitle(ctx, clean)

  // 逐项点亮（6 件）
  let bottom = '👀 认器材：弹簧测力计 + 木块 + 砝码 + 长木板 + 棉布 + 毛巾（共 6 件）'
  if (st.hl >= 0 && st.hl <= 5) {
    const g = benchGeom(SHOW_BX, 'wood')
    const rings = clean
      ? [
        localRect(-341, 130, 364, 44), // 长木板
        localRect(SHOW_BX - 36, 110, 84, 46), // 木块
        localRect(g.topCx - 18, g.topCy - 22, 36, 34), // 砝码
        localRect(g.scaleX - 16, g.scaleCy - 19, 144, 38), // 弹簧测力计
        [152, 168, 88, 30], // 棉布
        [234, 168, 88, 30], // 毛巾
      ]
      : [
        localRect(-341, 130, 364, 44),
        localRect(SHOW_BX - 36, 110, 84, 46),
        localRect(g.topCx - 18, g.topCy - 22, 36, 34),
        localRect(g.scaleX - 16, g.scaleCy - 19, 144, 38),
        [24, 190, 90, 38],
        [108, 190, 90, 38],
      ]
    const names = ['长木板', '木块', '砝码（1.0 N/个）', '弹簧测力计（5 N，0.2 N）', '棉布（较粗糙）', '毛巾（更粗糙）']
    const r = rings[st.hl]
    drawRing(ctx, r[0], r[1], r[2], r[3], clock)
    bottom = `👀 认器材 ${st.hl + 1}/6：${names[st.hl]}`
  }
  if (clean) drawCleanSummary(ctx, bottom)
  else drawBottom(ctx, bottom, st.hl >= 0 ? 'warn' : 'info')
}

/* ---------------- 数据→图像：柱状图卡（左侧，逐根长出） ---------------- */
const BAR_ROWS = {
  1: [
    { lab: '2.0 N', sub: '木块', surf: 'wood', w: 0 },
    { lab: '3.0 N', sub: '+1 个砝码', surf: 'wood', w: 1 },
    { lab: '4.0 N', sub: '+2 个砝码', surf: 'wood', w: 2 },
  ],
  2: [
    { lab: '木板', sub: '较光滑', surf: 'wood', w: 1 },
    { lab: '棉布', sub: '较粗糙', surf: 'cotton', w: 1 },
    { lab: '毛巾', sub: '更粗糙', surf: 'towel', w: 1 },
  ],
}

function drawBarCard(ctx, st, kind) {
  const x = -344
  const y = -156
  const w = 484
  const h = 202
  card(ctx, x, y, w, h, { r: 12 })
  txt(ctx, kind === 1 ? '📊 f 随压力 N 的变化' : '📊 f 随接触面粗糙程度的变化', x + 14, y + 18, { color: '#263238', fs: 10.6, weight: 800 })
  const all = st.stage === 2 && st.settled
  if (all) {
    txt(ctx, kind === 1 ? 'f 与 N 成正比：f / N = 0.40' : '越粗糙 → μ 越大 → f 越大', x + w - 14, y + 18, { color: '#2E6B23', fs: 9.6, weight: 800, align: 'right' })
  }
  txt(ctx, 'f / N', x + 14, y + 38, { color: '#78909C', fs: 8.6, weight: 700 })

  const baseY = 12
  const pxN = 55
  const rows = BAR_ROWS[kind]
  // 基线
  ctx.save()
  ctx.strokeStyle = '#B0BEC5'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(x + 18, baseY)
  ctx.lineTo(x + w - 18, baseY)
  ctx.stroke()
  ctx.restore()

  const centers = [x + 96, x + 242, x + 388]
  const bw = 62
  rows.forEach((r, i) => {
    const cx = centers[i]
    const f = frictionN(r.surf, r.w) || 0
    const frac = i < st.stage ? 1 : i === st.stage ? clamp((st.pullK - 0.45) / 0.4) : 0
    const bh = f * pxN * frac
    const cur = i === st.stage
    if (bh > 1) {
      const g = ctx.createLinearGradient(0, baseY - bh, 0, baseY)
      const top = kind === 1 ? '#e2b271' : r.surf === 'wood' ? '#e2b271' : r.surf === 'cotton' ? '#93acc2' : '#e6a658'
      const bot = kind === 1 ? '#c48f50' : r.surf === 'wood' ? '#c48f50' : r.surf === 'cotton' ? '#7691a8' : '#c9843c'
      g.addColorStop(0, top)
      g.addColorStop(1, bot)
      ctx.save()
      ctx.fillStyle = g
      rr(ctx, cx - bw / 2, baseY - bh, bw, bh, 4)
      ctx.fill()
      ctx.strokeStyle = cur ? '#FB8C00' : 'rgba(120,78,36,0.35)'
      ctx.lineWidth = cur ? 2 : 1
      ctx.stroke()
      ctx.restore()
    }
    const on = frac >= 0.98
    txt(ctx, on ? `${f.toFixed(1)} N` : '—', cx, baseY - bh - 11, {
      color: on ? (cur ? '#C62828' : '#2E6B23') : '#B0BEC5', fs: 11.5, weight: 900, align: 'center', font: MONO,
    })
    txt(ctx, r.lab, cx, baseY + 17, { color: cur ? '#E65100' : '#455A64', fs: 10.4, weight: cur ? 800 : 700, align: 'center' })
    txt(ctx, r.sub, cx, baseY + 30, { color: '#90A4AE', fs: 8.2, weight: 600, align: 'center' })
  })
}

/* ---------------- 步骤 ②③ 探究（压力 / 粗糙程度） ---------------- */
function drawStep12(ctx, st, step, clean = false) {
  drawFrictionRoom(ctx, DESIGN_W, DESIGN_H)
  if (clean) {
    drawCleanHeader(ctx, st, step)
  } else if (step === 1) {
    drawTopBar(ctx, CHIPS[1], st.stage, '② 探究压力（保持木板不变）', '粗糙程度不变 · 只改压力')
  } else {
    drawTopBar(ctx, CHIPS[2], st.stage, '③ 探究粗糙程度（压力 3.0 N 不变）', '压力不变 · 只改接触面')
  }
  withBench(ctx, (c) => drawBench(c, {
    surface: st.surface,
    weights: st.weights,
    bx: st.bx,
    reading: st.reading,
    arrows: st.pullK >= 0.45,
    arrowF: st.reading,
    arrowf: st.target,
    arrowLabels: true,
  }))
  if (clean) {
    drawCleanBarCard(ctx, st, step)
    drawCleanDataCard(ctx, st, step)
  } else {
    drawBarCard(ctx, st, step)
    drawDataCard(ctx, st, step)

    // 正在拉动 / 稳定读数 的浮签（放在实验台上方、柱状图卡与器材之间）
    const [tx, ty] = benchPt(st.bx + 4, 92)
    if (st.pullK > 0.02 && st.pullK < 1) {
      tagC(ctx, tx, ty, '匀速直线拉动中…', { bg: 'rgba(227,242,253,0.96)', stroke: '#90CAF9', color: '#0D47A1', fs: 9.4, h: 19, padX: 9 })
    } else if (st.pullK >= 1) {
      tagC(ctx, tx, ty, `示数稳定 ${st.target.toFixed(1)} N → f = ${st.target.toFixed(1)} N`, { bg: 'rgba(232,245,233,0.96)', stroke: '#66BB6A', color: '#2E7D32', fs: 9.4, h: 19, padX: 9 })
    }
  }

  // 底部提示
  const N = normalForceN(st.weights ?? 0) ?? 0
  let bottom = ''
  let tone = 'info'
  if (st.settled) {
    if (st.stage === 2) {
      bottom = step === 1
        ? '比较三次：木板相同 → 压力越大，滑动摩擦力越大（0.8 → 1.2 → 1.6 N）'
        : '比较三次：压力相同 → 接触面越粗糙，滑动摩擦力越大（1.2 → 1.8 → 2.4 N）'
      tone = 'ok'
    } else if (step === 1) {
      bottom = `第 ${st.stage + 1} 组：木板 + 木块${st.weights ? ` + ${st.weights} 个砝码` : ''}，压力 ${N.toFixed(1)} N → 示数 ${st.target.toFixed(1)} N`
      tone = 'warn'
    } else {
      bottom = `第 ${st.stage + 1} 组：${surfaceOf(st.surface)?.name || ''} + 木块 + 1 个砝码（压力 3.0 N）→ 示数 ${st.target.toFixed(1)} N`
      tone = 'warn'
    }
  } else if (st.pullK > 0) {
    bottom = '匀速直线拉动中…示数稳定后读数（量程 5 N，分度 0.2 N）'
  } else if (step === 1) {
    bottom = `第 ${st.stage + 1} 组：木块放在木板上${st.stage ? `，加 ${st.stage} 个砝码` : '，不加砝码'} → 沿水平方向匀速直线拉动`
  } else {
    bottom = `第 ${st.stage + 1} 组：木块 + 1 个砝码（压力 3.0 N），把木块放在「${surfaceOf(st.surface)?.name || ''}」上匀速拉动`
  }
  if (clean) drawCleanSummary(ctx, bottom)
  else drawBottom(ctx, bottom, tone)
}

/* ---------------- 步骤 ④ 易错辨析 ---------------- */
function drawMini(ctx, dx, dy, opts) {
  ctx.save()
  ctx.translate(dx, dy)
  ctx.scale(0.52, 0.52)
  drawBench(ctx, { ...opts, arrowLabels: false })
  ctx.restore()
}

function drawFootprint(ctx, x, y, w, h) {
  ctx.save()
  const g = ctx.createLinearGradient(x, y, x, y + h)
  g.addColorStop(0, '#f7dfb8')
  g.addColorStop(1, '#e3bd85')
  ctx.fillStyle = g
  rr(ctx, x, y, w, h, 2.5)
  ctx.fill()
  ctx.strokeStyle = 'rgba(130,88,42,0.7)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  ctx.strokeStyle = 'rgba(165,114,58,0.45)'
  ctx.lineWidth = 0.8
  for (let i = 1; i < 3; i++) {
    const yy = y + (h * i) / 3
    ctx.beginPath()
    ctx.moveTo(x + 3, yy)
    ctx.lineTo(x + w - 3, yy)
    ctx.stroke()
  }
  ctx.restore()
}

/* 手机横屏步骤④：两张对比卡 + 接触面积卡压缩到可见画幅内 */
function drawStep3Clean(ctx) {
  drawCleanHeader(ctx, {}, 3)

  // 面板 A：匀速直线
  card(ctx, -354, -98, 336, 156, { r: 12, fill: 'rgba(241,248,233,0.96)', stroke: '#A5D6A7' })
  cleanTxt(ctx, '✓ 正确：匀速直线拉动', -338, -79, { color: '#2E6B23', fs: 12.4, weight: 800, align: 'left' })
  drawMini(ctx, -102, -112, { surface: 'wood', weights: 0, bx: START_BX + TRAVEL, reading: 0.8 })
  cleanTxt(ctx, '二力平衡：F = f = 0.8 N（示数稳定）', -186, 14, { color: '#2E6B23', fs: 11.4, weight: 800 })
  cleanTxt(ctx, '拉力 F 与滑动摩擦力 f 大小相等', -186, 36, { color: '#558B2F', fs: 10 })

  // 面板 B：加速猛拉
  card(ctx, -8, -98, 334, 156, { r: 12, fill: 'rgba(255,235,238,0.96)', stroke: '#EF9A9A' })
  cleanTxt(ctx, '✗ 错误：加速猛拉', 8, -79, { color: '#B71C1C', fs: 12.4, weight: 800, align: 'left' })
  drawMini(ctx, 243, -112, { surface: 'wood', weights: 0, bx: START_BX + TRAVEL, reading: 1.4 })
  // 速度线
  ctx.save()
  ctx.strokeStyle = 'rgba(198,40,40,0.6)'
  ctx.lineWidth = 1.6
  ctx.lineCap = 'round'
  const mbx = 243 + 0.52 * (START_BX + TRAVEL)
  for (let i = 0; i < 3; i++) {
    const x1 = mbx - 19 - (i % 2) * 3
    const y = -24 - i * 4
    ctx.beginPath()
    ctx.moveTo(x1 - 9 - i * 2, y)
    ctx.lineTo(x1, y)
    ctx.stroke()
  }
  ctx.restore()
  cleanTxt(ctx, 'F = 1.4 N ＞ f = 0.8 N（示数乱跳）', 159, 14, { color: '#B71C1C', fs: 11.4, weight: 800 })
  cleanTxt(ctx, '加速猛拉：示数不稳定，不能当摩擦力', 159, 36, { color: '#C62828', fs: 10 })

  // 接触面积对比卡
  card(ctx, -354, 66, 674, 132, { r: 12 })
  cleanTxt(ctx, '📐 易错辨析②：木块侧放，接触面积减半', -340, 84, { color: '#263238', fs: 12, weight: 800, align: 'left' })
  drawFootprint(ctx, -330, 100, 48, 29)
  cleanTxt(ctx, '平放 S = 60 cm²', -306, 142, { color: '#455A64', fs: 9.6, weight: 700 })
  cleanTxt(ctx, 'f = 0.8 N', -306, 160, { color: '#2E6B23', fs: 10.8, weight: 900, font: MONO })
  cleanTxt(ctx, '→', -256, 114, { color: '#90A4AE', fs: 16, weight: 800 })
  drawFootprint(ctx, -228, 106, 33, 22)
  cleanTxt(ctx, '侧放 S = 24 cm²', -211, 142, { color: '#455A64', fs: 9.6, weight: 700 })
  cleanTxt(ctx, 'f = 0.8 N', -211, 160, { color: '#2E6B23', fs: 10.8, weight: 900, font: MONO })
  cleanTxt(ctx, '→', -170, 114, { color: '#90A4AE', fs: 16, weight: 800 })
  card(ctx, -140, 94, 146, 64, { r: 10, fill: '#E8F5E9', stroke: '#81C784' })
  cleanTxt(ctx, '两次示数相同', -67, 110, { color: '#2E6B23', fs: 11.2, weight: 800 })
  cleanTxt(ctx, 'f 与接触面积无关', -67, 130, { color: '#2E6B23', fs: 12.2, weight: 900, maxWidth: 136 })
  cleanTxt(ctx, '侧放后压力仍是 2.0 N', -67, 148, { color: '#558B2F', fs: 8.8, weight: 700 })
  cleanTxt(ctx, '💡 结论写全：压力一定时…；粗糙程度一定时…', 16, 108, { color: '#546E7A', fs: 9.6, weight: 700, align: 'left' })
  cleanTxt(ctx, '💡 拉不动或拉歪：示数忽大忽小，要重来', 16, 132, { color: '#546E7A', fs: 9.6, weight: 700, align: 'left' })
  cleanTxt(ctx, '💡 改进装置（拉木板）不必匀速，但本实验仍用', 16, 156, { color: '#78909C', fs: 9.2, weight: 600, align: 'left' })

  drawCleanSummary(ctx, '滑动摩擦力只与压力大小、接触面粗糙程度有关；与接触面积、运动速度无关')
}

function drawStep3(ctx, clean = false) {
  drawFrictionRoom(ctx, DESIGN_W, DESIGN_H)
  if (clean) {
    drawStep3Clean(ctx)
    return
  }
  card(ctx, -344, -224, 688, 46, { r: 12 })
  txt(ctx, '④ 易错辨析：什么时候示数才等于滑动摩擦力？', -330, -208, { color: '#263238', fs: 12.4, weight: 800 })
  txt(ctx, '调零 · 水平 · 匀速', 330, -208, { color: '#78909C', fs: 9.2, weight: 600, align: 'right' })

  // 面板 A：匀速直线
  card(ctx, -344, -166, 338, 204, { r: 12, fill: 'rgba(241,248,233,0.96)', stroke: '#A5D6A7' })
  txt(ctx, '✓ 正确：匀速直线拉动', -330, -148, { color: '#2E6B23', fs: 12, weight: 800 })
  drawMini(ctx, -105, -121, { surface: 'wood', weights: 0, bx: START_BX + TRAVEL, reading: 0.8 })
  txt(ctx, '二力平衡：F = f = 0.8 N（示数稳定）', -175, 22, { color: '#2E6B23', fs: 10.4, weight: 800, align: 'center' })

  // 面板 B：加速猛拉
  card(ctx, 6, -166, 338, 204, { r: 12, fill: 'rgba(255,235,238,0.96)', stroke: '#EF9A9A' })
  txt(ctx, '✗ 错误：加速猛拉', 20, -148, { color: '#B71C1C', fs: 12, weight: 800 })
  drawMini(ctx, 245, -121, { surface: 'wood', weights: 0, bx: START_BX + TRAVEL, reading: 1.4 })
  // 速度线
  ctx.save()
  ctx.strokeStyle = 'rgba(198,40,40,0.6)'
  ctx.lineWidth = 1.6
  ctx.lineCap = 'round'
  const mbx = 245 + 0.52 * (START_BX + TRAVEL)
  for (let i = 0; i < 3; i++) {
    const x1 = mbx - 19 - (i % 2) * 3
    const y = -33 - i * 4
    ctx.beginPath()
    ctx.moveTo(x1 - 9 - i * 2, y)
    ctx.lineTo(x1, y)
    ctx.stroke()
  }
  ctx.restore()
  txt(ctx, 'F = 1.4 N ＞ f = 0.8 N（示数乱跳，不能读数）', 175, 22, { color: '#B71C1C', fs: 10.4, weight: 800, align: 'center' })

  // 底部条：接触面积
  card(ctx, -344, 46, 688, 124, { r: 12 })
  txt(ctx, '📐 易错辨析②：木块侧放，接触面积减半', -328, 66, { color: '#263238', fs: 11.6, weight: 800 })
  // 平放 10×6 → 48×29；侧放 6×4 → 33×22
  drawFootprint(ctx, -318, 92, 48, 29)
  txt(ctx, '平放 S = 60 cm²', -294, 136, { color: '#455A64', fs: 9.4, weight: 700, align: 'center' })
  txt(ctx, 'f = 0.8 N', -294, 154, { color: '#2E6B23', fs: 10.4, weight: 900, align: 'center', font: MONO })
  txt(ctx, '→', -240, 106, { color: '#90A4AE', fs: 16, weight: 800, align: 'center' })
  drawFootprint(ctx, -212, 99, 33, 22)
  txt(ctx, '侧放 S = 24 cm²', -195, 136, { color: '#455A64', fs: 9.4, weight: 700, align: 'center' })
  txt(ctx, 'f = 0.8 N', -195, 154, { color: '#2E6B23', fs: 10.4, weight: 900, align: 'center', font: MONO })
  txt(ctx, '→', -150, 108, { color: '#90A4AE', fs: 16, weight: 800, align: 'center' })
  // 右侧结论徽章
  card(ctx, -118, 76, 152, 72, { r: 10, fill: '#E8F5E9', stroke: '#81C784' })
  txt(ctx, '两次示数相同', -42, 96, { color: '#2E6B23', fs: 11, weight: 800, align: 'center' })
  txt(ctx, 'f 与接触面积无关', -42, 116, { color: '#2E6B23', fs: 12.6, weight: 900, align: 'center' })
  txt(ctx, '侧放后压力仍是 2.0 N', -42, 135, { color: '#558B2F', fs: 8.8, weight: 700, align: 'center' })
  txt(ctx, '💡 结论写全：压力一定时…；粗糙程度一定时…', 54, 96, { color: '#546E7A', fs: 9.8, weight: 700 })
  txt(ctx, '💡 拉不动或拉歪：示数忽大忽小，要重来', 54, 118, { color: '#546E7A', fs: 9.8, weight: 700 })
  txt(ctx, '💡 改进装置（拉木板）不必匀速，但本实验仍用', 54, 140, { color: '#7E8F9C', fs: 9.2, weight: 600 })

  drawBottom(ctx, '滑动摩擦力只与压力大小、接触面粗糙程度有关；与接触面积、运动速度无关', 'ok')
}

function drawScene(ctx, st, step, clock, clean = false) {
  if (step === 0) drawStep0(ctx, st, clock, clean)
  else if (step === 1 || step === 2) drawStep12(ctx, st, step, clean)
  else drawStep3(ctx, clean)
}

/* ================================================================== */
export default function FrictionForceScene() {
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
      if (cleanRef.current) ctx.translate(-CLEAN_MIN_X, -CLEAN_TOP)
      else ctx.translate(R.W / 2, R.H / 2)
      drawScene(ctx, st, s.step, now / 1000, cleanRef.current)
      ctx.restore()

      if (s.run && st.done && !s.dinged) {
        s.dinged = true
        ding(1)
      }
      const key = `${s.step}|${st.done ? 1 : 0}|${st.hl != null ? st.hl : ''}|${st.stage != null ? st.stage : ''}|${st.pullK != null ? Math.round(st.pullK * 12) : ''}|${Math.floor(s.t * 8)}`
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
    '▶ 演示：逐项认识 6 件器材',
    '▶ 演示：木板不变，加砝码看示数',
    '▶ 演示：压力不变，换接触面看示数',
    '▶ 演示：匀速 vs 加速猛拉、侧放对比',
  ]
  const PRIMARY_RUN = [
    '正在演示：逐项点亮器材…',
    '正在演示：0.8 N → 1.2 N → 1.6 N…',
    '正在演示：1.2 N → 1.8 N → 2.4 N…',
    '正在演示：二力平衡与易错点…',
  ]
  const primaryLabel = !s.run ? PRIMARY_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]

  const liveItems = step === 0
    ? [
      ['测力计量程', `${SPRING.rangeN} N`, C_BLUE],
      ['测力计分度', `${SPRING.divisionN} N`, C_TEAL],
      ['木块重力', '2.0 N', C_ORANGE],
    ]
    : step === 1 || step === 2
      ? [
        ['压力 N', `${(normalForceN(st.weights ?? 0) ?? 0).toFixed(1)} N`, C_BLUE],
        ['测力计示数', st.pullK > 0 ? `${st.reading.toFixed(1)} N` : '—', C_RED],
        ['滑动摩擦力 f', st.settled ? `${st.target.toFixed(1)} N` : '—', C_GREEN],
      ]
      : [
        ['匀速示数', '0.8 N', C_GREEN],
        ['加速猛拉', '1.4 N', C_RED],
        ['侧放示数', '0.8 N', C_BLUE],
      ]

  const footNote = '口径：g 取 10 N/kg · 木块 2.0 N · 砝码 1.0 N/个 · 测力计 5 N / 0.2 N · f = μN（μ：木板 0.40 / 棉布 0.60 / 毛巾 0.80）'
  const title = '探究滑动摩擦力影响因素'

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
        <NbFrictionLab key={labKey} />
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
                <div style={styles.panelTitle}>{compact ? '🧱 滑动摩擦力探究' : '🧱 探究滑动摩擦力影响因素'}</div>
                {!cleanLandscape && <div style={styles.panelSub}>弹簧测力计 + 木块 + 砝码 + 木板/棉布/毛巾 · 控制变量法</div>}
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
                  <span>{compact && k === '滑动摩擦力 f' ? '摩擦力 f' : compact && k === '测力计示数' ? '示数 F' : k}</span>
                  <b style={{ color, fontWeight: 800, fontSize: compact ? 10.4 : 11.5, whiteSpace: 'nowrap' }}>{v}</b>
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