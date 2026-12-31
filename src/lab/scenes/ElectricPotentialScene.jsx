import React, { useRef, useEffect, useState, useCallback } from 'react'
import { flushSync } from 'react-dom'
import SceneShell from '../ui/SceneShell'
import RichText from '../ui/RichText'
import { useStageLayout } from '../utils/stageLayout'
import { canvasLocal } from '../utils/pointerPos'
import {
  Q_POINT, R_SCAN, PLATE_U, PLATE_D, Q_TEST,
  pointV, workAB, fmtV, fmtW,
  paperV, galvoFrac, isNull, equipCircle, pointE, plateE, seedLines, chargeRcm,
  REF_V, PAPER,
} from './electricPotentialModel.js'
import {
  EFC, efLayout, efStage, efGeom,
  drawSpace, drawFieldFrame, drawChargeBall, drawFieldLines, drawProbe,
  drawCard, drawPill, drawTable, drawGraph, drawBanner, drawLegend, rr, txt, MONO,
  drawEquipRings, drawProbeV, drawPlateEquip, drawWorkPath,
  drawBench, drawPaperBoard, drawCopperPost, drawProbeRod, drawGalvo, drawAccum6, galvoSolid, accumSolid,
  drawLeadWire, drawPaperDots, drawPaperEquip, drawPaperFieldArcs, drawPaperVLabel,
  PAPER_C, T2G,
} from './electricPotentialRig.js'

/**
 * ElectricPotentialScene — 电势与电势差 · 电学第 16 项（高中电磁学第 3 项）
 *
 *   Tab1 📊 实验演示（暗场四步）：
 *     ① 点电荷电势：φ = kQ/r，r = 5/10/20/40 cm ⇒ 3600/1800/900/450 V，φ·r = 180 V·m
 *     ② 等势面：同心圆族，处处垂直场线；等差等势面越往外越疏（Δφ = 900 V 口径）
 *     ③ 电势差与功：U_AB = 1350 V，W = qU_AB = 2.70 μJ，三条路径做功相同
 *     ④ 匀强电场：平行板 U = Ed，等距等势线，d 减半 E 加倍；φ 与 E 无必然联系
 *
 *   Tab2 🔧 自己动手（1:1 描迹法实验台，自绘 Canvas 三阶段）：
 *     ① 组装 6 件：木板 / 三层纸 / 铜柱电极 / 两根探针 / 灵敏电流计 / 6 V 蓄电池（均 NB 同款 1:1 实拍）
 *     ② 找等势点：拖移动探针，电流计指零处打点（基准探针三档 +2 / 0 / −2 V）
 *     ③ 描等势线：连点成线，场线处处与等势线垂直，密处场强大
 *
 *   物理口径唯一来源：electricPotentialModel.js（K_V = 900、Q = 20 nC、U = 300 V、导电纸 U = 6 V）。
 */

const f1 = (v) => v.toFixed(1)
const f2 = (v) => v.toFixed(2)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

/* ==================== 时间轴 ==================== */
const DUR = [8.8, 9.4, 9.6, 9.2]
const TL0 = { ROWS: [1.2, 3.0, 4.8, 6.6] }
const TL1 = { SWITCH: 5.2 }
const TL2 = { SWITCH: [2.4, 5.0, 7.6] }
const TL3 = { ROWS: [1.2, 3.4, 5.6, 7.4] }

const TOP_TITLE = [
  '① 点电荷的电势：φ = kQ/r，越靠近电荷电势越高',
  '② 等势面：φ 相同的点组成的面，处处垂直电场线',
  '③ 电势差与功：W = qU_AB，只由始末位置决定',
  '④ 匀强电场：U = Ed，等势面层层平行等距',
]
const STEPS = [{ short: '① 电势' }, { short: '② 等势面' }, { short: '③ 电势差' }, { short: '④ 匀强场' }]

const STEP_CANVAS = [
  [
    '电势是“电场的能”的一面：把 +1 C 的正电荷放到某点，它的电势能就是该点的电势',
    'φ = Ep/q，单位 V（1 V = 1 J/C）；参考点取无穷远，那里 φ = 0',
    `Q = ${Q_POINT} nC 固定，r = 5 → 10 → 20 → 40 cm：φ = 3600 → 1800 → 900 → 450 V`,
    'r 翻倍 φ 就减半（φ ∝ 1/r），φ·r 始终是 kQ = 180 V·m',
  ],
  [
    '把电势相同的点连起来就是等势面 —— 点电荷周围是一族同心球面（图上为同心圆）',
    '等势面与电场线**处处垂直**：沿等势面移动电荷，电场力不做功',
    '等差等势面（相邻差 900 V）越往外越疏：5 → 6.7 → 10 → 20 cm',
    '等势面越密的地方场强越大 —— 疏密就是一张“场强地图”',
  ],
  [
    'A 点 φ = 1800 V、B 点 φ = 450 V ⇒ U_AB = φA − φB = 1350 V',
    '把 +2 nC 从 A 移到 B：W = qU_AB = 2.70 μJ，电势能减少同样的量',
    '改走弧线、折线：路走长了，电场力做的功一点没变',
    '只由始末位置决定 —— 这正是静电场“保守场”的标志',
  ],
  [
    '平行板间是匀强电场：等势面是一层层平行、等距的平面',
    'U = Ed：d = 3 → 2 → 1.5 cm，E = 1.0 → 1.5 → 2.0 ×10⁴ V/m',
    'U 不变时板距减半、场强加倍；E·d 恒等于 300 V',
    'φ = 0 处 E 可以不为 0；E = 0 处 φ 也可以不为 0 —— 两者不是一回事',
  ],
]

/* ==================== 六栏文案 ==================== */
const LESSON = {
  purpose: '理解**电势**描述电场的能的性质，会算 **φ = kQ/r**、**U_AB = φA − φB**、**W = qU_AB** 与 **U = Ed**。',
  principle: [
    '**① 电势**：φ = Ep/q，参考点取无穷远；点电荷 φ = kQ/r（标量，可代数相加）。',
    '**② 等势面**：φ 相同的点组成的面，处处**垂直电场线**，越密处场强越大。',
    '**③ 电势差**：U_AB = φA − φB，**W_AB = qU_AB**，与路径无关。',
    '**④ 匀强场**：**U = Ed**（d 沿场线量），反推 E = U/d。',
  ].join('\n'),
  apparatus:
    'Tab1：20 nC 点电荷、±20 nC 偶极子、300 V 平行板。Tab2：**导电纸 200×150 mm**、铜柱电极 Ø8×25 mm（间距 100 mm）、两根探针、灵敏电流计（±300 μA）、6 V 蓄电池（三格 2 V）。',
  steps: [
    [
      '把探针放到 r = 5 cm 处，读 φ = 3600 V。',
      '依次移到 10、20、40 cm，记下 φ 与 φ·r。',
      '比较四组 φ·r，看是否都是 180 V·m。',
    ],
    [
      '先看「等差等势面」：相邻两条电势差 900 V。',
      '再切「等距等势面」：半径每 5 cm 一条。',
      '比较两种画法下相邻等势面的疏密。',
    ],
    [
      '把正试探电荷从 A 沿直线移到 B，记下做功。',
      '改走弧线、折线，再各记一次。',
      '比较三次做功：都是 2.70 μJ。',
    ],
    [
      '把板距 d 依次改成 3、2、1.5、6 cm，读 E = U/d。',
      '核对每一档的 E·d 是否都等于 300 V。',
      '看「φ = 0 而 E ≠ 0」「E = 0 而 φ ≠ 0」两个反例。',
    ],
  ],
  notes: [
    [
      '⚠ 电势是标量，负电荷周围 φ < 0，比较时要带正负号。',
      'φ 的零点取无穷远，本课所有 φ 都按这一约定。',
    ],
    [
      '⚠ 等势面永远垂直电场线，但只有“等势面密”才表示场强大。',
      '等势面不会相交，点电荷周围是同心球面。',
    ],
    [
      '⚠ 功的正负看 q 与 U_AB 的符号，别只记“电场力做正功”。',
      '沿等势面移动不做功，这是检验等势线的判据。',
    ],
    [
      '⚠ U = Ed 里的 d 必须沿场线方向量，斜着量要乘 cosθ。',
      'φ 与 E 没有必然联系：一个看“能”，一个看“力”。',
    ],
  ],
  conclusion: [
    'φ = kQ/r，与 r 成反比；φ·r = kQ = 180 V·m。',
    '等势面处处垂直电场线；等差等势面越往外越疏 ⇒ 场越弱。',
    'U_AB = 1350 V，W = qU_AB = 2.70 μJ，与路径无关。',
    '匀强场 U = Ed，d 减半 E 加倍；φ 与 E 无必然联系。',
  ],
  primaryIdle: [
    '▶ 演示：读四个点的电势',
    '▶ 演示：对比两种等势面画法',
    '▶ 演示：三条路径算功',
    '▶ 演示：改板距看 E = U/d',
  ],
  primaryDone: [
    '↺ 再演示：φ = kQ/r',
    '↺ 再演示：等势面疏密',
    '↺ 再演示：路径无关',
    '↺ 再演示：U = Ed',
  ],
}

const FOOT_FULL = `k = 9.0×10⁹、Q = ${Q_POINT} nC、U = ${PLATE_U} V；φ = kQ/r、U_AB = φA − φB、W = qU_AB、U = Ed。`
const FOOT_COMPACT = `Q = ${Q_POINT} nC、U = ${PLATE_U} V；φ = kQ/r、W = qU_AB、U = Ed。`

const TAB1 = '📊 实验演示'
const TAB2 = '🔧 自己动手'
const RIGHT_TIP = '人教版必修三 · 第十章 电势 电势差'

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
    o.frequency.setValueAtTime(kind === 'warn' ? 320 : 680, t0)
    o.frequency.exponentialRampToValueAtTime(kind === 'warn' ? 200 : 1020, t0 + 0.08)
    g2.gain.setValueAtTime(0.0001, t0)
    g2.gain.exponentialRampToValueAtTime(0.05, t0 + 0.02)
    g2.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16)
    o.connect(g2)
    g2.connect(ac.destination)
    o.start(t0)
    o.stop(t0 + 0.18)
  } catch (e) { /* 静音环境忽略 */ }
}

/* ==================== 布局助手 ==================== */
function cardBox(stage, ratio = 0.42, minW = 196) {
  const w = Math.max(minW, Math.min(stage.w * ratio, 244))
  return { x: stage.x1 - w, y: stage.top + 4, w, h: stage.h - 8 }
}

/* ==================== 状态（按时间轴推） ==================== */
function stateOf(step, t, st) {
  const man = st.man || {}
  if (step === 0) {
    const rIdx = man.rIdx != null
      ? man.rIdx
      : clamp(TL0.ROWS.filter((x) => t >= x).length - 1, 0, R_SCAN.length - 1)
    const r = R_SCAN[rIdx]
    return { rIdx, r, V: pointV(Q_POINT, r) }
  }
  if (step === 1) {
    const spacing = man.spacing || (t >= TL1.SWITCH ? 'eqr' : 'eqv')
    return { spacing }
  }
  if (step === 2) {
    const q = man.q != null ? man.q : Q_TEST
    const idx = man.path != null
      ? man.path
      : clamp(TL2.SWITCH.filter((x) => t >= x).length - 1, 0, 2)
    const t0 = TL2.SWITCH[idx] != null ? TL2.SWITCH[idx] : 0
    const prog = man.path != null ? 1 : clamp((t - t0) / 2.1, 0, 1)
    return { q, idx, prog }
  }
  const d = man.d != null
    ? man.d
    : PLATE_D[clamp(TL3.ROWS.filter((x) => t >= x).length - 1, 0, PLATE_D.length - 1)]
  return { d, E: plateE(PLATE_U, d) }
}

/* ==================== 顶栏 / 旁白 ==================== */
function fitSize(ctx, text, maxW, fs, weight = 900) {
  let f = fs
  ctx.save()
  while (f > 7.6) {
    ctx.font = `${weight} ${f}px "Microsoft YaHei","PingFang SC",sans-serif`
    if (ctx.measureText(text).width <= maxW) break
    f -= 0.4
  }
  ctx.restore()
  return f
}

function drawTopHead(ctx, L, st, sub) {
  const title = TOP_TITLE[st.step]
  const fs = fitSize(ctx, title, L.W - 56, 12.6)
  txt(ctx, title, L.left + 26, L.top + 22, { color: EFC.ink, fs, weight: 900 })
  if (sub) {
    txt(ctx, STEPS[st.step].short, L.left + 26, L.top + 40, { color: EFC.amber, fs: 9.4, weight: 800 })
    txt(ctx, sub, L.left + 26 + 50, L.top + 40, { color: 'rgba(198,218,240,0.72)', fs: 9.2, weight: 700 })
  }
}

function drawNarration(ctx, L, st) {
  const lines = STEP_CANVAS[st.step]
  const per = DUR[st.step] / lines.length
  const i = Math.min(lines.length - 1, Math.floor(st.t / per))
  const text = lines[i].replace(/\*\*/g, '')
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

/* ==================== ① 点电荷电势 ==================== */
function drawStage1(ctx, W, H, st, ui) {
  drawSpace(ctx, W, H)
  const L = efLayout(W, H)
  const stage = efStage(L, { top: 62, bot: 40 })
  const card = cardBox(stage, 0.42)
  const field = { ...stage, x1: card.x - 12, w: card.x - 12 - stage.x0, cx: (stage.x0 + card.x - 12) / 2 }
  const g = efGeom({ ...field, cx: field.cx }, { cw: 48, ch: 34 })

  drawTopHead(ctx, L, st, 'φ = kQ / r　·　取无穷远为 0，正电荷周围 φ > 0')
  drawLegend(ctx, stage, [
    { text: '等势面（φ 相同）', color: '#B794F6' },
    { text: '电场线', color: EFC.pos },
  ])
  drawFieldFrame(ctx, g)

  const srcX = -20
  const src = { id: 'p', x: srcX, y: 0, Q: Q_POINT, r: chargeRcm(Q_POINT) }
  drawFieldLines(ctx, g, seedLines([src], g.box), { alpha: 0.42 })
  drawChargeBall(ctx, g, src, { label: '+Q', sub: `${Q_POINT} nC` })

  /* 径向标尺：r = 5 / 10 / 20 / 40 cm 处画短刻度 + 电势标签（不画整圈，40 cm 圈装不进框） */
  ctx.save()
  ctx.strokeStyle = 'rgba(199,168,255,0.55)'
  ctx.lineWidth = 1
  ctx.setLineDash([6, 5])
  ctx.beginPath()
  ctx.moveTo(g.X(srcX), g.Y(0))
  ctx.lineTo(g.X(srcX + 40), g.Y(0))
  ctx.stroke()
  ctx.restore()
  R_SCAN.forEach((r, i) => {
    if (i > ui.rIdx) return
    const X = g.X(srcX + r)
    ctx.save()
    ctx.strokeStyle = 'rgba(199,168,255,0.85)'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(X, g.Y(0) - 5)
    ctx.lineTo(X, g.Y(0) + 5)
    ctx.stroke()
    ctx.restore()
    txt(ctx, `${r}`, X, g.Y(0) + 20, { color: 'rgba(199,168,255,0.9)', fs: 7.6, weight: 800, align: 'center', font: MONO })
    txt(ctx, `${fmtV(pointV(Q_POINT, r))} V`, X, g.Y(0) - 26, {
      color: i === ui.rIdx ? EFC.ink : 'rgba(199,168,255,0.85)', fs: i === ui.rIdx ? 8.8 : 8, weight: 800, align: 'center', font: MONO,
    })
  })
  txt(ctx, 'r/cm', g.X(srcX + 40), g.Y(0) + 34, { color: 'rgba(199,168,255,0.7)', fs: 7.4, weight: 700, align: 'center', font: MONO })

  /* 探针（E 箭头短） */
  const pr = { x: srcX + ui.r, y: 0 }
  drawProbe(ctx, g, pr, { ex: pointE(Q_POINT, ui.r), ey: 0, label: '', scale: 26, color: EFC.cyan })
  drawPill(ctx, Math.min(g.X(pr.x), g.X(20)), g.Y(0) + 52, `φ = ${fmtV(ui.V)} V`, { color: EFC.ink, fs: 9 })

  /* 表 + 图 */
  const rows = R_SCAN.map((r, i) => [
    String(r),
    i <= ui.rIdx ? fmtV(pointV(Q_POINT, r)) : '—',
    i <= ui.rIdx ? '180' : '—',
  ])
  drawTable(ctx, card.x, card.y, card.w, ['r/cm', 'φ/V', 'φ·r/(V·m)'], rows, {
    accent: EFC.violet, highlight: ui.rIdx, foot: `φ·r = kQ = 180 V·m`,
  })
  const tableH = 22 + 15 * rows.length + 20
  const gx = card.x
  const gy = card.y + tableH + 6
  const gh = Math.min(150, card.y + card.h - gy)
  if (gh > 74) {
    const pts = R_SCAN.slice(0, ui.rIdx + 1).map((r) => ({ x: 100 / r, y: pointV(Q_POINT, r) }))
    drawGraph(ctx, gx, gy, card.w, gh, {
      title: 'φ – 1/r（V）', xLabel: '1/r / m⁻¹', yLabel: '',
      pts, xMax: 22, yMax: 3800, accent: EFC.violet, note: '过原点直线 ⇒ φ ∝ 1/r',
    })
  }
  drawNarration(ctx, L, st)
}

/* ==================== ② 等势面 ==================== */
function drawStage2(ctx, W, H, st, ui) {
  drawSpace(ctx, W, H)
  const L = efLayout(W, H)
  const stage = efStage(L, { top: 62, bot: 40 })
  const card = cardBox(stage, 0.38)
  const field = { ...stage, x1: card.x - 12, w: card.x - 12 - stage.x0, cx: (stage.x0 + card.x - 12) / 2 }
  const g = efGeom({ ...field, cx: field.cx }, { cw: 44, ch: 44 })

  drawTopHead(ctx, L, st, '等势面 ⊥ 电场线　·　等差等势面越往外越疏')
  drawLegend(ctx, stage, [
    { text: '等势面', color: '#B794F6' },
    { text: '场线 ⊥ 等势面', color: EFC.pos },
  ])
  drawFieldFrame(ctx, g, { grid: 4 })

  const srcX = 0
  const src = { id: 'p', x: srcX, y: 0, Q: Q_POINT, r: chargeRcm(Q_POINT) }
  drawFieldLines(ctx, g, seedLines([src], g.box), { alpha: 0.46 })

  const radii = ui.spacing === 'eqv' ? [5, 20 / 3, 10, 20] : [5, 10, 15, 20]
  const rings = radii.map((r, i) => ({
    r, V: pointV(Q_POINT, r), strong: false, at: i % 2 ? 'bottom' : 'top',
  }))
  drawEquipRings(ctx, g, srcX, 0, rings, { alpha: 0.98, width: 1.2 })
  drawChargeBall(ctx, g, src, { label: '+Q', sub: `${Q_POINT} nC` })

  /* A、B 两点与 U_AB */
  const A = { x: srcX + 10, y: 0 }
  const B = { x: srcX + 20, y: 0 }
  drawProbeV(ctx, g, A, { label: 'A', V: 1800, dy: 28 })
  drawProbeV(ctx, g, B, { label: 'B', V: 900, dy: -20 })

  /* 对照表 */
  const rows = ui.spacing === 'eqv'
    ? [['5.0', '3600', '900'], ['6.7', '2700', '900'], ['10.0', '1800', '900'], ['20.0', '900', '—']]
    : [['5.0', '3600', '1800'], ['10.0', '1800', '600'], ['15.0', '1200', '300'], ['20.0', '900', '—']]
  drawTable(ctx, card.x, card.y, card.w, ['r/cm', 'φ/V', '相邻Δφ/V'], rows, {
    accent: EFC.violet, foot: ui.spacing === 'eqv' ? '等差 ⇒ 间距越来越疏' : '等距 ⇒ 电势差越来越小',
  })
  const nY = card.y + 22 + 15 * rows.length + 30
  txt(ctx, 'U_AB = 1800 − 900 = 900 V', card.x + 8, nY, { color: EFC.amber, fs: 9.2, weight: 900, font: MONO })
  txt(ctx, ui.spacing === 'eqv' ? '等差等势面：Δφ 相同 ⇒ Δr 变大' : '等距等势面：Δr 相同 ⇒ Δφ 变小', card.x + 8, nY + 17, {
    color: 'rgba(198,218,240,0.8)', fs: 8.2, weight: 700,
  })
  drawPill(ctx, card.x + card.w / 2, nY + 44, '等势面密 ⇒ E 大', { color: EFC.green, fs: 8.8 })

  if (ui.spacing === 'eqv') {
    drawBanner(ctx, stage.cx, stage.bot - 14, stage.w * 0.78, '越往外等势面越疏：r 越远场越弱，同样 900 V 要走更远', { color: EFC.violet, fs: 9.4 })
  }
  drawNarration(ctx, L, st)
}

/* ==================== ③ 电势差与功 ==================== */
const WORKS = [
  { name: '直线', pts: [[-10, 0], [20, 0]] },
  { name: '上弧', pts: [[-10, 0], [-8, 5], [2, 7], [13, 4], [20, 0]] },
  { name: '折线', pts: [[-10, 0], [-12, 6], [10, 7], [14, -6], [20, 0]] },
]

function drawStage3(ctx, W, H, st, ui) {
  drawSpace(ctx, W, H)
  const L = efLayout(W, H)
  const stage = efStage(L, { top: 62, bot: 40 })
  const card = cardBox(stage, 0.38)
  const field = { ...stage, x1: card.x - 12, w: card.x - 12 - stage.x0, cx: (stage.x0 + card.x - 12) / 2 }
  const g = efGeom({ ...field, cx: field.cx }, { cw: 44, ch: 36 })

  drawTopHead(ctx, L, st, 'W = qU_AB　·　换路径、不换功')
  drawLegend(ctx, stage, [
    { text: 'A → B 路径', color: EFC.amber },
    { text: '等势面', color: '#B794F6' },
  ])
  drawFieldFrame(ctx, g)

  const srcX = -20
  const src = { id: 'p', x: srcX, y: 0, Q: Q_POINT, r: chargeRcm(Q_POINT) }
  drawFieldLines(ctx, g, seedLines([src], g.box), { alpha: 0.34 })
  drawChargeBall(ctx, g, src, { label: '+Q', sub: `${Q_POINT} nC` })

  /* 三条路径（当前高亮，其余淡显） */
  let cur = null
  WORKS.forEach((wk, i) => {
    const active = i === ui.idx
    const point = drawWorkPath(ctx, g, wk.pts, {
      progress: active ? ui.prog : 1, color: active ? EFC.amber : 'rgba(198,218,240,0.5)',
      width: active ? 2.3 : 1.2, alpha: active ? 1 : 0.5,
    })
    if (active) cur = point
  })
  txt(ctx, '直线', g.X(10), g.Y(1.4), { color: EFC.amber, fs: 8.2, weight: 800, align: 'center' })
  txt(ctx, '上弧', g.X(2), g.Y(8.8), { color: 'rgba(198,218,240,0.6)', fs: 8.2, weight: 800, align: 'center' })
  txt(ctx, '折线', g.X(11.6), g.Y(7.6), { color: 'rgba(198,218,240,0.6)', fs: 8.2, weight: 800, align: 'left' })

  const A = { x: srcX + 10, y: 0 }
  const B = { x: srcX + 40, y: 0 }
  drawProbeV(ctx, g, A, { label: 'A', V: 1800, dy: -22 })
  drawProbeV(ctx, g, B, { label: 'B', V: 450, dy: -26, dx: -34 })

  /* 移动电荷 + 累积功 */
  if (cur) {
    const vCur = Math.abs(cur[0] - srcX) < 1e-6 ? 1800 : pointV(Q_POINT, Math.hypot(cur[0] - srcX, cur[1]))
    const wNow = workAB(ui.q, 1800, vCur)
    ctx.save()
    ctx.beginPath()
    ctx.arc(g.X(cur[0]), g.Y(cur[1]), 5.4, 0, Math.PI * 2)
    ctx.fillStyle = ui.q > 0 ? EFC.pos : EFC.neg
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'
    ctx.lineWidth = 1.2
    ctx.stroke()
    ctx.restore()
    drawPill(ctx, g.X(cur[0]) - 54, g.Y(cur[1]) + 26, `W = ${fmtW(wNow)}`, { color: EFC.amber, fs: 8.6 })
  }

  /* 对照表 */
  const rows = WORKS.map((wk) => {
    let len = 0
    for (let k = 1; k < wk.pts.length; k += 1) len += Math.hypot(wk.pts[k][0] - wk.pts[k - 1][0], wk.pts[k][1] - wk.pts[k - 1][1])
    return [wk.name, `${len.toFixed(0)} cm`, fmtW(workAB(ui.q, 1800, 450))]
  })
  drawTable(ctx, card.x, card.y, card.w, ['路径', '长度', 'W'], rows, {
    accent: EFC.amber, highlight: ui.idx, foot: '三条路长度不同、功相同',
  })
  const nY = card.y + 22 + 15 * rows.length + 26
  txt(ctx, `q = ${ui.q > 0 ? '+' : '−'}${Math.abs(ui.q)} nC`, card.x + 8, nY, { color: EFC.ink, fs: 9.6, weight: 900, font: MONO })
  txt(ctx, 'U_AB = 1350 V', card.x + 8, nY + 15, { color: 'rgba(198,218,240,0.8)', fs: 8.6, weight: 700, font: MONO })
  drawPill(ctx, card.x + card.w / 2, nY + 40, `W = qU_AB = ${fmtW(workAB(ui.q, 1800, 450))}`, { color: EFC.green, fs: 8.6 })
  txt(ctx, '电势能减少同样的量', card.x + card.w / 2, nY + 60, {
    color: 'rgba(198,218,240,0.7)', fs: 8, weight: 700, align: 'center',
  })
  drawNarration(ctx, L, st)
}

/* ==================== ④ 匀强场 + 反直觉 ==================== */
function drawStage4(ctx, W, H, st, ui) {
  drawSpace(ctx, W, H)
  const L = efLayout(W, H)
  const stage = efStage(L, { top: 62, bot: 40 })
  const card = cardBox(stage, 0.4)
  const field = { ...stage, x1: card.x - 12, w: card.x - 12 - stage.x0, cx: (stage.x0 + card.x - 12) / 2 }
  const g = efGeom({ ...field, cx: field.cx }, { cw: 30, ch: 26 })

  drawTopHead(ctx, L, st, 'U = E·d　·　等势面层层平行等距，Δφ = E·Δd')
  drawLegend(ctx, stage, [
    { text: '等势线（每层差 50 V）', color: '#B794F6' },
    { text: '场线（密疏相同）', color: EFC.pos },
  ])
  drawFieldFrame(ctx, g)

  drawPlateEquip(ctx, g, { cx: 0, cy: 0, d: ui.d, len: 20, U: PLATE_U, n: 5 })
  drawPill(ctx, g.X(0), g.Y(0) - (ui.d / 2) * g.s - 26, `d = ${f1(ui.d)} cm　E = U/d = ${(ui.E / 1e4).toFixed(1)}×10⁴ V/m`, {
    color: EFC.cyan, fs: 8.6,
  })
  drawPill(ctx, g.X(0), g.Y(0) + (ui.d / 2) * g.s + 26, '板间 6 层等势面，每层 Δφ = 50 V', {
    color: '#C7A8FF', fs: 8.2,
  })

  /* 反直觉卡 */
  drawCard(ctx, card.x, card.y, card.w, 132, { title: '反直觉：φ 与 E 无必然联系', accent: EFC.violet })
  const rows = [
    ['等量异号中点', '0', '3.6×10⁴'],
    ['等量同号中点', '3600 V', '0'],
  ]
  let ry = card.y + 28
  for (const [k, v1, v2] of rows) {
    txt(ctx, k, card.x + 9, ry, { color: EFC.amber, fs: 8.4, weight: 800 })
    txt(ctx, `φ = ${v1}`, card.x + 14, ry + 15, { color: '#C7A8FF', fs: 8.4, weight: 800, font: MONO })
    txt(ctx, `E = ${v2}`, card.x + card.w - 10, ry + 15, { color: EFC.cyan, fs: 8.4, weight: 800, align: 'right', font: MONO })
    ry += 36
  }
  txt(ctx, 'E 看“φ 变不变”，不看 φ 本身', card.x + card.w / 2, ry + 2, {
    color: 'rgba(198,218,240,0.66)', fs: 7.8, weight: 700, align: 'center',
  })

  /* 公式卡 */
  const my = card.y + 142
  drawCard(ctx, card.x, my, card.w, 112, { title: 'U = E·d 的用法', accent: EFC.pos })
  const feats = [
    ['①', `U = ${PLATE_U} V（两板间）`],
    ['②', `d = ${f1(ui.d)} cm 沿场线量`],
    ['③', `E = ${(ui.E / 1e4).toFixed(1)}×10⁴ V/m`],
  ]
  let fy = my + 28
  for (const [k, v] of feats) {
    txt(ctx, k, card.x + 9, fy, { color: EFC.amber, fs: 8.6, weight: 800 })
    txt(ctx, v, card.x + 24, fy, { color: 'rgba(198,218,240,0.86)', fs: 8.4, weight: 700, font: MONO })
    fy += 24
  }
  txt(ctx, 'E·d 恒为 300 V', card.x + card.w / 2, fy + 8, { color: EFC.green, fs: 9.2, weight: 900, align: 'center' })

  if (ui.d === PLATE_D[2]) {
    drawBanner(ctx, stage.cx, stage.bot - 14, stage.w * 0.78, 'U 不变、d 减半 ⇒ E 加倍：300 V ÷ 1.5 cm = 2.0×10⁴ V/m', { color: EFC.amber, fs: 9.4 })
  }
  drawNarration(ctx, L, st)
}

/* ==================== Tab2 描迹台 ==================== */
const T2_ITEMS = [
  { key: 'board', name: '实验木板', desc: '240×165 mm' },
  { key: 'paper', name: '白纸 + 复写纸 + 导电纸', desc: '导电纸 200×150 mm' },
  { key: 'elec', name: '铜柱电极一对', desc: 'Ø8×25 mm，间距 100 mm' },
  { key: 'probe', name: '两根探针', desc: '基准 + 移动' },
  { key: 'meter', name: '灵敏电流计', desc: '中央零点 ±300 μA' },
  { key: 'source', name: '6 V 蓄电池 + 导线', desc: '三格铅蓄电池（2 V×3）' },
]

const PROBE0 = { x: 1.5, y: -4.2 }

function refX(v) {
  const c = equipCircle(v)
  return c ? c.cx + c.r : 0
}

function currentV(st) {
  return paperV(st.probe.x, st.probe.y)
}

function drawGhost(ctx, g, { x, y, w, h, label, round = 6 }) {
  ctx.save()
  ctx.setLineDash([6, 5])
  ctx.strokeStyle = 'rgba(160,200,235,0.5)'
  ctx.lineWidth = 1.3
  rr(ctx, g.X(x - w / 2), g.Y(y + h / 2), w * g.s, h * g.s, round)
  ctx.stroke()
  ctx.restore()
  if (label) {
    txt(ctx, label, g.X(x), g.Y(y), { color: 'rgba(198,218,240,0.7)', fs: 8.2, weight: 800, align: 'center' })
  }
}

function drawT2(ctx, W, H, st) {
  drawSpace(ctx, W, H)
  const L = efLayout(W, H)
  const stage = efStage(L, { top: 56, bot: 32 })
  const g = efGeom(stage, { cw: 50, ch: 30 })

  drawBench(ctx, g)

  const T2_HINT = [
    '① 组装：按右侧顺序把器材装到木板上（木板 24×16.5 cm）',
    '② 找点：移动探针，电流计指零即与基准等势 → 打点',
    '③ 描线：同标号的点连起来，就是一条等势线',
  ]
  drawPill(ctx, 0, L.top + 34, T2_HINT[Math.max(0, Math.min(2, st.stage - 1))], { color: EFC.ink, fs: 9.2 })

  const refV = REF_V[st.ref] != null ? REF_V[st.ref] : 0
  const phiP = currentV(st)
  const dphi = phiP - refV
  const frac = galvoFrac(dphi)

  /* 木板与三层纸 */
  drawPaperBoard(ctx, g, { board: st.inst.board, carbon: st.inst.paper, paper: st.inst.paper })

  /* 电极 + 接线柱 */
  const A = { x: PAPER_C.x - PAPER.a, y: PAPER_C.y }
  const B = { x: PAPER_C.x + PAPER.a, y: PAPER_C.y }
  if (st.inst.elec) {
    drawCopperPost(ctx, g, A.x, A.y, { sign: 1 })
    drawCopperPost(ctx, g, B.x, B.y, { sign: -1 })
    txt(ctx, `${PAPER.a * 2} cm`, g.X(PAPER_C.x), g.Y(PAPER_C.y) - 10, {
      color: 'rgba(70,90,110,0.9)', fs: 7.8, weight: 800, align: 'center', font: MONO,
    })
  }

  /* 电源与导线 */
  if (st.inst.source) {
    drawAccum6(ctx, g)
    if (st.inst.elec) {
      const A2 = accumSolid(g)
      // 柱在壳体顶面：红线（+）接标着「+」的 A 柱，蓝线（−）接 B 柱；
      // 蓝线要跨过整块木板，垂度给大一点从板前下沿绕过去，避免从 A 柱帽上穿过去
      drawLeadWire(ctx, A2.pos.x, A2.pos.y - 1, g.X(A.x) + 1, g.Y(A.y) - 10, 'rgba(220,90,70,0.92)', { sag: 0.07 })
      drawLeadWire(ctx, A2.neg.x, A2.neg.y - 1, g.X(B.x) - 1, g.Y(B.y) - 10, 'rgba(70,110,180,0.92)', { sag: 0.26 })
    }
  }

  /* 电流计 */
  if (st.inst.meter) drawGalvo(ctx, g, { frac })

  /* 探针 + 电流计到探针的导线 */
  if (st.inst.probe) {
    const rx = refX(refV)
    const refP = { x: rx, y: 0 }
    drawProbeRod(ctx, g, { x: PAPER_C.x + refP.x, y: PAPER_C.y + refP.y }, { label: '基准', color: '#C8D3DE' })
    drawProbeRod(ctx, g, { x: PAPER_C.x + st.probe.x, y: PAPER_C.y + st.probe.y }, { label: '移动', color: EFC.amber, active: true })
    if (st.inst.meter && st.stage >= 2) {
      const GS = galvoSolid(g)
      drawLeadWire(ctx, GS.left.x, GS.left.y - 1, g.X(PAPER_C.x + refP.x) + 4, g.Y(PAPER_C.y + refP.y) - 30, 'rgba(210,214,220,0.85)', { sag: 0.1 })
      drawLeadWire(ctx, GS.right.x, GS.right.y - 1, g.X(PAPER_C.x + st.probe.x) + 4, g.Y(PAPER_C.y + st.probe.y) - 30, 'rgba(255,201,77,0.85)', { sag: 0.1 })
    }
  }

  /* 阶段③：描等势线 + 场线 */
  if (st.stage >= 3) {
    drawPaperFieldArcs(ctx, g, { a: PAPER.a, n: 4, alpha: 0.5 })
    const used = Array.from(new Set(st.dots.map((d) => d.v))).sort((a, b) => b - a)
    for (const v of used) drawPaperEquip(ctx, g, v)
    drawPaperDots(ctx, g, st.dots)
  } else if (st.stage === 2) {
    drawPaperDots(ctx, g, st.dots)
    if (st.inst.probe) {
      drawPaperVLabel(ctx, g, st.probe.x, st.probe.y - 1.6, phiP, { color: isNull(dphi) ? '#1B7F3B' : '#7B4FD0' })
    }
  }

  /* 阶段①虚位 */
  if (st.stage === 1) {
    if (!st.inst.board) drawGhost(ctx, g, { x: T2G.board.cx, y: T2G.board.cy, w: T2G.board.w, h: T2G.board.h, label: '① 实验木板' })
    if (!st.inst.paper) drawGhost(ctx, g, { x: PAPER_C.x, y: PAPER_C.y, w: PAPER.w, h: PAPER.h, label: '② 三层纸', round: 3 })
    if (!st.inst.elec) {
      for (const p of [A, B]) {
        ctx.save()
        ctx.setLineDash([5, 4])
        ctx.strokeStyle = 'rgba(160,200,235,0.5)'
        ctx.lineWidth = 1.2
        ctx.beginPath()
        ctx.arc(g.X(p.x), g.Y(p.y), 3.2, 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()
      }
      txt(ctx, '③ 铜柱电极', g.X(PAPER_C.x), g.Y(PAPER_C.y + 7.4), { color: 'rgba(198,218,240,0.7)', fs: 8.2, weight: 800, align: 'center' })
    }
    if (!st.inst.probe) {
      txt(ctx, '④ 两根探针', g.X(PAPER_C.x + PROBE0.x), g.Y(PAPER_C.y + PROBE0.y + 1.8), {
        color: 'rgba(198,218,240,0.7)', fs: 8.2, weight: 800, align: 'center',
      })
    }
    if (!st.inst.meter) drawGhost(ctx, g, { x: T2G.galvo.cx, y: T2G.galvo.cy, w: 8.2, h: 8.0, label: '⑤ 电流计', round: 8 })
    if (!st.inst.source) drawGhost(ctx, g, { x: T2G.src.cx, y: T2G.src.cy, w: T2G.src.w, h: T2G.src.h, label: '⑥ 电源', round: 5 })
  }

  /* 指零提示（阶段②） */
  if (st.stage === 2 && st.inst.probe) {
    const ok = isNull(dphi)
    const bx = g.stage.x0 + 10
    const by = g.stage.bot - 46
    ctx.save()
    ctx.globalAlpha = 0.92
    rr(ctx, bx, by, 236, 30, 10)
    ctx.fillStyle = ok ? 'rgba(27,94,32,0.9)' : 'rgba(12,22,38,0.9)'
    ctx.fill()
    ctx.restore()
    txt(ctx, ok ? '✓ 指零：两探针等势，可以打点' : `电流计偏转 ${Math.round(frac * 100)}%，继续找指零`, bx + 10, by + 19, {
      color: ok ? '#D9F7DE' : 'rgba(232,242,252,0.9)', fs: 8.4, weight: 800,
    })
  }
}

/* ==================== 主组件 ==================== */
export default function ElectricPotentialScene() {
  const { compact, portrait } = useStageLayout()
  const initialTab = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === '2' ? 2 : 1
  const [tab, setTab] = useState(initialTab)

  const S = useRef({
    tab: initialTab,
    step: 0,
    t: 0,
    run: false,
    dinged: false,
    man: null,
    /* Tab2 */
    stage: 1,
    inst: { board: false, paper: false, elec: false, probe: false, meter: false, source: false },
    ref: 1,                  // REF_V 索引：1 ⇒ 0 V（中垂线）
    probe: { ...PROBE0 },
    dragProbe: false,
    dots: [],
    needle: 0,
    msg: '',
  })
  const canvasRef = useRef(null)
  const animRef = useRef(null)
  const lastKey = useRef('')
  const [, bump] = useState(0)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    let raf = 0
    let lastT = performance.now()
    const loop = () => {
      const st = S.current
      const nowT = performance.now()
      const dt = Math.min((nowT - lastT) / 1000, 0.05)
      lastT = nowT
      if (st.tab === 1 && st.run && !st.paused) {
        st.t += dt
        const d = DUR[st.step]
        if (st.t >= d) st.t = d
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
        if (st.tab === 1) {
          const ui = stateOf(st.step, st.t, st)
          if (st.step === 0) drawStage1(ctx, L.W, L.H, st, ui)
          else if (st.step === 1) drawStage2(ctx, L.W, L.H, st, ui)
          else if (st.step === 2) drawStage3(ctx, L.W, L.H, st, ui)
          else drawStage4(ctx, L.W, L.H, st, ui)
          const done = st.run && st.t >= DUR[st.step]
          if (done && !st.dinged) {
            st.dinged = true
            ding('ok')
          }
          key = `1|${st.step}|${Math.floor(st.t * 12)}|${st.run ? 1 : 0}|${done ? 1 : 0}|${ui.rIdx}|${ui.spacing}|${ui.idx}|${Number(ui.prog || 0).toFixed(2)}|${ui.d}|${ui.q}`
        } else {
          drawT2(ctx, L.W, L.H, st)
          key = `2|${st.stage}|${Object.values(st.inst).filter(Boolean).length}|${st.ref}|${Math.round(st.probe.x * 5)}|${Math.round(st.probe.y * 5)}|${st.dots.length}|${st.msg}`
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
    animRef.current = raf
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
    st.man = null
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
      st.inst = { board: false, paper: false, elec: false, probe: false, meter: false, source: false }
      st.ref = 1
      st.probe = { ...PROBE0 }
      st.dots = []
      st.msg = ''
      lastKey.current = ''
      bump((v) => v + 1)
      return
    }
    chooseStep(0)
  }

  const st = S.current
  const step = st.step
  const done = st.run && st.t >= DUR[step]
  const running = st.run && !done
  const paused = running && !!st.paused
  const ui = stateOf(step, st.t, st)

  function primaryFn() {
    const cur = S.current
    const d = DUR[cur.step]
    if (!cur.run || cur.t >= d) {
      cur.t = 0
      cur.run = true
            cur.paused = false
      cur.man = null
    } else if (!cur.paused) {
      cur.paused = true
    } else {
      cur.paused = false
    }
    lastKey.current = ''
    bump((v) => v + 1)
  }

  const nextR = useCallback(() => {
    const cur = S.current
    const base = cur.man && typeof cur.man.rIdx === 'number'
      ? cur.man.rIdx
      : clamp(TL0.ROWS.filter((x) => cur.t >= x).length - 1, 0, R_SCAN.length - 1)
    cur.man = { ...(cur.man || {}), rIdx: (base + 1) % R_SCAN.length }
    cur.run = false
    lastKey.current = ''
    ding('ok')
    bump((v) => v + 1)
  }, [])

  const toggleSpacing = useCallback(() => {
    const cur = S.current
    const base = (cur.man && cur.man.spacing) || (cur.t >= TL1.SWITCH ? 'eqr' : 'eqv')
    cur.man = { ...(cur.man || {}), spacing: base === 'eqv' ? 'eqr' : 'eqv' }
    cur.run = false
    lastKey.current = ''
    ding('ok')
    bump((v) => v + 1)
  }, [])

  const nextPath = useCallback(() => {
    const cur = S.current
    const base = (cur.man && typeof cur.man.path === 'number')
      ? cur.man.path
      : clamp(TL2.SWITCH.filter((x) => cur.t >= x).length - 1, 0, 2)
    cur.man = { ...(cur.man || {}), path: (base + 1) % WORKS.length }
    cur.run = false
    lastKey.current = ''
    ding('ok')
    bump((v) => v + 1)
  }, [])

  const flipQ = useCallback(() => {
    const cur = S.current
    const base = cur.man && typeof cur.man.q === 'number' ? cur.man.q : Q_TEST
    cur.man = { ...(cur.man || {}), q: -base }
    cur.run = false
    lastKey.current = ''
    ding('ok')
    bump((v) => v + 1)
  }, [])

  const nextD = useCallback(() => {
    const cur = S.current
    const base = (cur.man && typeof cur.man.d === 'number') ? cur.man.d : PLATE_D[0]
    const i = PLATE_D.indexOf(base)
    cur.man = { ...(cur.man || {}), d: PLATE_D[(i + 1) % PLATE_D.length] }
    cur.run = false
    lastKey.current = ''
    ding('ok')
    bump((v) => v + 1)
  }, [])

  /* ---------- Tab2 动作 ---------- */
  function install(key) {
    const cur = S.current
    cur.inst[key] = !cur.inst[key]
    const nm = T2_ITEMS.find((x) => x.key === key).name
    cur.msg = cur.inst[key] ? `已装上「${nm}」` : `已取下「${nm}」`
    const cnt = Object.values(cur.inst).filter(Boolean).length
    if (cnt === T2_ITEMS.length && cur.stage === 1) {
      cur.stage = 2
      cur.msg = '器材齐了：拖移动探针，找电流计指零的位置'
      ding('ok')
    } else {
      ding(cur.inst[key] ? 'ok' : 'warn')
    }
    lastKey.current = ''
    bump((v) => v + 1)
  }

  function setStage2(n) {
    S.current.stage = n
    S.current.msg = n === 2 ? '拖动移动探针，让电流计回到中央零点' : '连点成线：等势线画出来了，再看场线'
    lastKey.current = ''
    ding('ok')
    bump((v) => v + 1)
  }

  function setRef(i) {
    S.current.ref = i
    S.current.msg = `基准探针改到 ${REF_V[i] >= 0 ? '+' : '−'}${Math.abs(REF_V[i])} V 的等势线`
    lastKey.current = ''
    ding('ok')
    bump((v) => v + 1)
  }

  function markDot() {
    const cur = S.current
    const phiP = currentV(cur)
    const dphi = phiP - REF_V[cur.ref]
    if (!isNull(dphi)) {
      cur.msg = `还没指零（偏 ${Math.round(galvoFrac(dphi) * 100)}%），先把探针挪到指零处`
      ding('warn')
    } else {
      cur.dots = [...cur.dots, { x: cur.probe.x, y: cur.probe.y, v: REF_V[cur.ref] }].slice(-28)
      cur.msg = `打第 ${cur.dots.length} 个点（φ = ${REF_V[cur.ref]} V）`
      ding('ok')
    }
    lastKey.current = ''
    bump((v) => v + 1)
  }

  function clearDots() {
    S.current.dots = []
    S.current.msg = '记录已清空'
    lastKey.current = ''
    bump((v) => v + 1)
  }

  /* ---------- 画布交互 ---------- */
  const onCanvasDown = useCallback((e) => {
    const cur = S.current
    const canvas = canvasRef.current
    if (!canvas) return
    const pos = canvasLocal(canvas, e.clientX, e.clientY)
    if (!pos.w || !pos.h) return
    const L = efLayout(pos.w, pos.h)
    const dx = (pos.x - pos.w / 2) / L.k
    const dy = (pos.y - pos.h / 2) / L.k

    if (cur.tab !== 2) return

    const stage = efStage(L, { top: 56, bot: 32 })
    const g = efGeom(stage, { cw: 50, ch: 30 })
    const u = (dx - g.ox) / g.s
    const v = (g.oy - dy) / g.s
    if (cur.stage === 1) return
    if (!cur.inst.probe) return

    const px = PAPER_C.x + cur.probe.x
    const py = PAPER_C.y + cur.probe.y
    if (Math.hypot(u - px, v - py) < 2.6) {
      cur.dragProbe = true
      return
    }
    const inPaper = Math.abs(u - PAPER_C.x) <= PAPER.w / 2 && Math.abs(v - PAPER_C.y) <= PAPER.h / 2
    if (inPaper) setProbeAt(u, v)
  }, [])

  function setProbeAt(u, v) {
    const cur = S.current
    cur.probe = {
      x: clamp(u - PAPER_C.x, -PAPER.w / 2 + 0.6, PAPER.w / 2 - 0.6),
      y: clamp(v - PAPER_C.y, -PAPER.h / 2 + 0.6, PAPER.h / 2 - 0.6),
    }
    cur.msg = ''
    lastKey.current = ''
  }

  const onCanvasMove = useCallback((e) => {
    const cur = S.current
    if (!cur.dragProbe || cur.tab !== 2) return
    const canvas = canvasRef.current
    if (!canvas) return
    const pos = canvasLocal(canvas, e.clientX, e.clientY)
    if (!pos.w || !pos.h) return
    const L = efLayout(pos.w, pos.h)
    const dx = (pos.x - pos.w / 2) / L.k
    const dy = (pos.y - pos.h / 2) / L.k
    const stage = efStage(L, { top: 56, bot: 32 })
    const g = efGeom(stage, { cw: 50, ch: 30 })
    setProbeAt((dx - g.ox) / g.s, (g.oy - dy) / g.s)
  }, [])

  const onCanvasUp = useCallback(() => {
    if (S.current.dragProbe) {
      S.current.dragProbe = false
      lastKey.current = ''
      bump((v) => v + 1)
    }
  }, [])

  /* ---------- live 卡 ---------- */
  const q = step === 2 ? ui.q : Q_TEST
  let liveItems
  if (step === 0) {
    liveItems = [
      ['取点半径 r', `${ui.r} cm`, EFC.amber, 'r'],
      ['电势 φ', `${fmtV(ui.V)} V`, '#B794F6', 'φ'],
      ['φ·r', '180 V·m', EFC.green, 'φ·r'],
    ]
  } else if (step === 1) {
    liveItems = [
      ['等势面画法', ui.spacing === 'eqv' ? '等差' : '等距', EFC.amber, '画法'],
      ['U_AB', '900 V', '#B794F6', 'U'],
      ['相邻 Δφ', ui.spacing === 'eqv' ? '900 V' : '渐小', EFC.green, 'Δφ'],
    ]
  } else if (step === 2) {
    liveItems = [
      ['试探电荷 q', `${q > 0 ? '+' : '−'}${Math.abs(q)} nC`, EFC.amber, 'q'],
      ['U_AB', '1350 V', '#B794F6', 'U'],
      ['做功 W', fmtW(workAB(q, 1800, 450)), EFC.green, 'W'],
    ]
  } else {
    liveItems = [
      ['板间电压 U', `${PLATE_U} V`, EFC.amber, 'U'],
      ['板距 d', `${f1(ui.d)} cm`, EFC.amber, 'd'],
      ['E = U/d', `${(ui.E / 1e4).toFixed(1)}×10⁴ V/m`, EFC.green, 'E'],
    ]
  }

  const footNote = compact ? FOOT_COMPACT : FOOT_FULL
  const title = '电势与电势差'
  const primaryLabel = !st.run ? LESSON.primaryIdle[step] : done ? LESSON.primaryDone[step] : (paused ? '▶ 继续演示' : '⏸ 暂停')

  const ctrlRow = (
    <div style={styles.ctrlRow}>
      {step === 0 && (
        <button type="button" data-ctrl="r" style={styles.ctrlBtn} onClick={nextR}>
          换取点（当前 r = {ui.r} cm）
        </button>
      )}
      {step === 1 && (
        <button type="button" data-ctrl="spacing" style={styles.ctrlBtn} onClick={toggleSpacing}>
          换画法（当前 {ui.spacing === 'eqv' ? '等差等势面' : '等距等势面'}）
        </button>
      )}
      {step === 2 && (
        <>
          <button type="button" data-ctrl="path" style={styles.ctrlBtn} onClick={nextPath}>
            换路径（当前 {WORKS[ui.idx].name}）
          </button>
          <button type="button" data-ctrl="q" style={styles.ctrlBtn} onClick={flipQ}>
            切换 q 正负（{q > 0 ? '+' : '−'}
            {Math.abs(q)} nC）
          </button>
        </>
      )}
      {step === 3 && (
        <button type="button" data-ctrl="d" style={styles.ctrlBtn} onClick={nextD}>
          改板距（当前 d = {f1(ui.d)} cm）
        </button>
      )}
    </div>
  )

  if (tab === 2) {
    const cnt = T2_ITEMS.filter((it) => st.inst[it.key]).length
    const refV = REF_V[st.ref]
    const phiP = currentV(st)
    const dphi = phiP - refV
    const frac = galvoFrac(dphi)
    const ok = isNull(dphi)
    return (
      <SceneShell title={title} tab={tab} onTabChange={changeTab} onReset={resetAll} tab1Label={TAB1} tab2Label={TAB2}>
        <div className="dm-diff" style={{ ...styles.workspace, ...(compact && portrait ? styles.workspaceStack : null) }}>
          <div className="dm-demo" style={{ ...styles.demoPane, ...(compact && portrait ? styles.demoPaneStack : null) }}>
            <div style={styles.canvasWrap}>
              <canvas
                ref={canvasRef}
                data-role="diy-canvas"
                style={{ ...styles.canvasAbs, touchAction: 'none' }}
                onPointerDown={onCanvasDown}
                onPointerMove={onCanvasMove}
                onPointerUp={onCanvasUp}
                onPointerCancel={onCanvasUp}
                data-stage={st.stage}
                data-inst={cnt}
                data-ref={st.ref}
                data-dots={st.dots.length}
                data-needle={f2(frac)}
                data-dphi={f2(dphi)}
                data-probe={`${f1(st.probe.x)},${f1(st.probe.y)}`}
              />
            </div>
          </div>

          <aside className="scene-side" data-mp-keep="1" style={{ ...styles.side, ...(compact ? styles.sideCompact : null) }}>
            <div style={styles.sideScroll}>
              <div style={styles.panelHead}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ ...styles.panelTitle, fontSize: compact ? 14.5 : 16.4, whiteSpace: 'nowrap' }}>🔧 自己动手</div>
                  <div style={{ ...styles.panelSub, fontSize: compact ? 10 : 12.5, whiteSpace: 'nowrap' }}>组装 → 找等势点 → 描等势线</div>
                </div>
                {!compact && <span style={styles.badge}>描迹法</span>}
              </div>

              <div style={styles.stageRow}>
                {['① 组装', '② 找点', '③ 描线'].map((label, i) => (
                  <button
                    key={label}
                    type="button"
                    data-stage={i + 1}
                    style={{ ...styles.stageBtn, ...(st.stage === i + 1 ? styles.stageOn : null), ...(i + 1 > 1 && cnt < T2_ITEMS.length ? styles.disabled : null) }}
                    disabled={i + 1 > 1 && cnt < T2_ITEMS.length}
                    onClick={() => setStage2(i + 1)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div style={styles.subTitle}>器材区　{cnt}/{T2_ITEMS.length}</div>
              {T2_ITEMS.map((it, i) => (
                <button
                  key={it.key}
                  type="button"
                  data-install={it.key}
                  style={{ ...styles.paletteItem, ...(st.inst[it.key] ? styles.paletteOn : null) }}
                  onClick={() => install(it.key)}
                >
                  <span style={styles.paletteNo}>{i + 1}</span>
                  <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', minWidth: 0 }}>
                    <b style={{ fontSize: 12.6, color: st.inst[it.key] ? '#1B5E20' : '#37474F' }}>{it.name}</b>
                    <span style={{ fontSize: 10.6, color: '#78909C' }}>{it.desc}</span>
                  </span>
                  <span style={{ marginLeft: 'auto', fontSize: 11, color: st.inst[it.key] ? '#2E7D32' : '#90A4AE' }}>{st.inst[it.key] ? '✓ 已装' : '点击装'}</span>
                </button>
              ))}

              {st.stage >= 2 && (
                <>
                  <div style={styles.subTitle}>基准探针（决定要找哪条等势线）</div>
                  <div style={styles.ctrlRow}>
                    {REF_V.map((v, i) => (
                      <button
                        key={v}
                        type="button"
                        data-ref={i}
                        style={{ ...styles.ctrlBtn, ...(st.ref === i ? styles.ctrlOn : null) }}
                        onClick={() => setRef(i)}
                      >
                        {v === 0 ? '0 V' : `${v > 0 ? '+' : '−'}${Math.abs(v)} V`}
                      </button>
                    ))}
                  </div>
                  <div style={styles.readout} data-role="live">
                    <div><span>基准 φ　</span><b style={{ color: '#6A1B9A' }}>{refV} V</b></div>
                    <div><span>探针 φ　</span><b style={{ color: '#0277BD' }}>{phiP.toFixed(2)} V</b></div>
                    <div><span>电流计　</span><b style={{ color: ok ? '#2E7D32' : '#C62828' }}>{ok ? '指零' : `${Math.round(frac * 100)}%`}</b></div>
                  </div>
                  <div style={styles.ctrlRow}>
                    <button type="button" data-act="record" style={{ ...styles.ctrlBtn, ...styles.ctrlGo }} onClick={markDot}>
                      ＋ 打点（指零处）
                    </button>
                    <button type="button" data-act="clear" style={styles.ctrlBtn} onClick={clearDots}>
                      清空
                    </button>
                  </div>
                </>
              )}

              {st.stage >= 3 && (
                <>
                  <div style={styles.subTitle}>记录表</div>
                  <div style={styles.recWrap}>
                    <table style={styles.recTable}>
                      <thead>
                        <tr>
                          <th style={styles.th}>#</th>
                          <th style={styles.th}>等势线</th>
                          <th style={styles.th}>位置/cm</th>
                        </tr>
                      </thead>
                      <tbody>
                        {st.dots.length === 0 && (
                          <tr><td style={styles.td} colSpan={3}>还没有点：到②里拖探针找指零</td></tr>
                        )}
                        {st.dots.map((d, i) => (
                          <tr key={i}>
                            <td style={styles.td}>{i + 1}</td>
                            <td style={styles.td}>{d.v > 0 ? `+${d.v}` : d.v} V</td>
                            <td style={styles.td}>{`${f1(d.x)}, ${f1(d.y)}`}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div style={styles.tipBox}>
                    <b>看结论</b>
                    <div>等势线**垂直**电场线（场线过两电极）</div>
                    <div>相邻等势线 **Δφ = 2 V**，电极附近最密 ⇒ **场强最大**</div>
                    <div>中垂线是 **0 V** 等势线，一条直线</div>
                  </div>
                </>
              )}

              <div style={styles.msgLine}>{st.msg || '点器材装到虚线位；② 里拖探针让电流计指零；③ 里看等势线与场线'}</div>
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
              <button type="button" data-act="primary" style={{ ...styles.railBtn, ...styles.railGo, ...((running && !paused) ? styles.busy : null) }} onClick={primaryFn}>
                {done ? '↺ 再演示' : running ? (paused ? '▶ 继续' : '⏸ 暂停') : '▶ 演示'}
              </button>
            </div>
          )}
          <div style={styles.canvasWrap}>
            <canvas
              ref={canvasRef}
              style={styles.canvasAbs}
              onPointerDown={onCanvasDown}
              data-step={step}
              data-t={st.t.toFixed(2)}
              data-done={done ? '1' : '0'}
              data-run={st.run ? '1' : '0'}
              data-r={ui.r != null ? ui.r : ''}
              data-V={ui.V != null ? fmtV(ui.V) : ''}
              data-spacing={ui.spacing || ''}
              data-path={ui.idx != null ? ui.idx : ''}
              data-q={q}
              data-d={ui.d != null ? ui.d : ''}
              data-E={ui.E != null ? Math.round(ui.E) : ''}
            />
          </div>
        </div>

        <aside className="scene-side" data-mp-keep="1" style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
          <div style={styles.sideScroll}>
            <div style={styles.panelHead}>
              <div style={{ minWidth: 0 }}>
                <div style={{ ...styles.panelTitle, fontSize: compact ? 14.5 : 16.4, whiteSpace: 'nowrap' }}>{compact ? '电势与电势差' : '🔋 电势与电势差'}</div>
                <div style={{ ...styles.panelSub, fontSize: compact ? 10 : 12.5, whiteSpace: 'nowrap' }}>{compact ? 'φ = kQ/r · U = Ed' : RIGHT_TIP}</div>
              </div>
              {!compact && <span style={styles.badge}>电学 · 实验课</span>}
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

            <div data-role="live" style={{ ...styles.liveCard, ...(compact ? styles.liveCardCompact : null) }}>
              {liveItems.map(([k, v, color, short]) => (
                <div key={k} style={styles.liveItem}>
                  <span style={compact ? { whiteSpace: 'nowrap', fontSize: 10.8 } : null}>{compact && short ? short : k}</span>
                  <b style={{ color, fontWeight: 800, fontSize: compact ? 10.2 : 13.2, whiteSpace: 'nowrap', lineHeight: 1.35 }}>{v}</b>
                </div>
              ))}
            </div>
            {st.man && <div style={styles.manualHint}>手动模式：已改取点 / 画法 / 路径 / 板距（点「▶ 演示」或切换步骤恢复自动）</div>}

            {!compact && (
              <>
                <Section title="实验目的" color="#1565C0"><RichText text={LESSON.purpose} /></Section>
                <Section title="实验原理" color="#6A1B9A"><RichText text={LESSON.principle} /></Section>
                <Section title="实验器材" color="#0277BD"><RichText text={LESSON.apparatus} /></Section>
              </>
            )}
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

          <div style={{ ...styles.sideFooter, ...(compact ? { padding: '6px 12px 8px' } : null) }}>
            {ctrlRow}
            {!compact && (
  <button
                type="button"
                data-act="primary"
                style={{ ...styles.primary, ...(compact ? { fontSize: 12.5, padding: '7px 10px' } : null), ...((running && !paused) ? styles.busy : null) }}
               
                onClick={primaryFn}
              >
                {primaryLabel}
              </button>
            )}
            <div style={{ ...styles.footNote, ...(compact ? { fontSize: 9.5 } : null) }}>{footNote}</div>
          </div>
        </aside>
      </div>
    </SceneShell>
  )
}

function Section({ title: head, color, children }) {
  return (
    <section style={styles.section}>
      <div style={{ ...styles.sectionTitle, color }}>
        <span style={{ ...styles.sectionBar, background: color }} />
        {head}
      </div>
      <div style={styles.sectionBody}>{children}</div>
    </section>
  )
}

/* ================================================================== */
/* 样式（与 ElectricFieldLineScene / CoulombLawScene 同一套） */
/* ================================================================== */
const styles = {
  workspace: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#F8FAFC' },
  workspaceStack: { flexDirection: 'column' },
  demoPane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },
  demoPaneStack: { flex: '0 0 auto', height: '38vh', minHeight: 250 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvasAbs: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 14, background: '#070D1A', boxShadow: '0 2px 12px rgba(30,60,90,0.10)' },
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
  panelHead: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, marginBottom: 12 },
  panelTitle: { fontWeight: 900, color: '#1E2A32', letterSpacing: 0.2, lineHeight: 1.35 },
  panelSub: { color: '#78909C', marginTop: 4, lineHeight: 1.5 },
  badge: { fontSize: 11, fontWeight: 700, color: '#6A1B9A', background: '#F3E5F5', borderRadius: 999, padding: '4px 10px', whiteSpace: 'nowrap', flex: '0 0 auto' },
  stepRow: { display: 'flex', gap: 7, marginBottom: 12, flexWrap: 'wrap' },
  stepBtn: { flex: '1 1 21%', border: '1px solid #D5DEE6', background: '#F8FAFC', color: '#546E7A', borderRadius: 10, padding: '9px 4px', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' },
  stepOn: { flex: '1 1 21%', border: '1px solid #FB8C00', background: 'linear-gradient(180deg,#FFF8EF,#FFEFD6)', color: '#E65100', borderRadius: 10, padding: '9px 4px', fontSize: 12.5, fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 2px 8px rgba(251,140,0,0.18)' },
  section: { borderTop: '1px solid #EEF2F6', padding: '11px 0 7px' },
  sectionTitle: { display: 'flex', alignItems: 'center', gap: 7, fontSize: 13.8, fontWeight: 800, letterSpacing: 0.3, marginBottom: 6 },
  sectionBar: { width: 4, height: 14, borderRadius: 2, flex: '0 0 auto' },
  sectionBody: { fontSize: 13.5, lineHeight: 1.8, color: '#37474F', whiteSpace: 'pre-wrap' },
  ol: { margin: 0, paddingLeft: 20 },
  ul: { margin: 0, paddingLeft: 19 },
  liveCard: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, background: 'linear-gradient(180deg,#F8FBFF,#F1F6FB)', border: '1px solid #DFE9F3', borderRadius: 12, padding: '11px 13px', marginBottom: 6 },
  liveCardCompact: { padding: '7px 9px', gap: 6 },
  liveItem: { display: 'flex', flexDirection: 'column', gap: 3, fontSize: 11.5, color: '#78909C', minWidth: 0 },
  manualHint: { fontSize: 12, fontWeight: 700, color: '#B26A00', margin: '2px 0 4px' },
  railBtn: { border: '1px solid #CFD8DC', background: 'rgba(255,255,255,0.92)', color: '#546E7A', borderRadius: 999, padding: '5px 10px', fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 1px 4px rgba(38,50,56,0.08)' },
  railOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 700 },
  railGo: { border: '1px solid #FB8C00', background: 'rgba(255,243,224,0.95)', color: '#E65100', fontWeight: 700 },
  primary: { width: '100%', border: '1px solid #FB8C00', background: 'linear-gradient(180deg,#FFF8EC,#FFEFD6)', color: '#E65100', borderRadius: 11, padding: '12px 10px', fontSize: 14.5, fontWeight: 800, cursor: 'pointer', boxShadow: '0 2px 10px rgba(251,140,0,0.16)', lineHeight: 1.45, marginTop: 6 },
  busy: { opacity: 0.62, cursor: 'default' },
  footNote: { marginTop: 8, fontSize: 11, lineHeight: 1.6, color: '#90A4AE', textAlign: 'left' },
  ctrlRow: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 5, marginBottom: 7 },
  ctrlBtn: { border: '1px solid #CFD8DC', background: '#F8FAFC', color: '#455A64', borderRadius: 8, padding: '4px 9px', fontSize: 11.5, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap', lineHeight: 1.3 },
  ctrlOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100' },
  ctrlGo: { border: '1px solid #2E7D32', background: '#E8F5E9', color: '#1B5E20' },
  stageRow: { display: 'flex', gap: 7, marginBottom: 10 },
  stageBtn: { flex: '1 1 30%', border: '1px solid #D5DEE6', background: '#F8FAFC', color: '#546E7A', borderRadius: 10, padding: '8px 4px', fontSize: 12.6, fontWeight: 700, cursor: 'pointer' },
  stageOn: { border: '1px solid #1565C0', background: 'linear-gradient(180deg,#EFF7FF,#DCEBFA)', color: '#0D47A1', boxShadow: '0 2px 8px rgba(21,101,192,0.16)' },
  disabled: { opacity: 0.45, cursor: 'not-allowed' },
  subTitle: { fontSize: 12.4, fontWeight: 800, color: '#546E7A', margin: '6px 0' },
  paletteItem: { display: 'flex', alignItems: 'center', gap: 8, width: '100%', textAlign: 'left', border: '1px solid #E0E8EF', background: '#FBFDFF', borderRadius: 10, padding: '7px 9px', marginBottom: 6, cursor: 'pointer' },
  paletteOn: { border: '1px solid #81C784', background: '#F1F9F2' },
  paletteNo: { width: 18, height: 18, borderRadius: 9, background: '#E3F2FD', color: '#1565C0', fontSize: 11, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: '0 0 auto' },
  readout: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, background: '#F7FAFD', border: '1px solid #E3ECF4', borderRadius: 10, padding: '8px 10px', marginBottom: 8, fontSize: 11.4, color: '#78909C' },
  recWrap: { border: '1px solid #E3ECF4', borderRadius: 10, overflow: 'auto', marginBottom: 8, maxHeight: 176 },
  recTable: { width: '100%', borderCollapse: 'collapse', fontSize: 11.4 },
  th: { background: '#F1F6FB', color: '#546E7A', fontWeight: 800, padding: '5px 4px', borderBottom: '1px solid #E3ECF4', whiteSpace: 'nowrap' },
  td: { padding: '4px', textAlign: 'center', color: '#37474F', borderBottom: '1px solid #F1F5F9', whiteSpace: 'nowrap', fontFamily: 'Consolas, monospace' },
  tipBox: { background: '#F1F8E9', border: '1px solid #DCEDC8', borderRadius: 10, padding: '9px 11px', fontSize: 12, lineHeight: 1.75, color: '#33691E', marginBottom: 8 },
  msgLine: { fontSize: 11.4, color: '#90A4AE', lineHeight: 1.6, marginTop: 4 },
}