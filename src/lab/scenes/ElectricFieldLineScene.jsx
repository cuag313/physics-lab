import React, { useRef, useEffect, useState, useCallback } from 'react'
import { flushSync } from 'react-dom'
import SceneShell from '../ui/SceneShell'
import RichText from '../ui/RichText'
import { useStageLayout } from '../utils/stageLayout'
import { canvasLocal } from '../utils/pointerPos'
import {
  Q_POINT, Q_TEST, R_SCAN, PLATE_U, PLATE_D, DIPOLE_D,
  pointE, fieldAt, plateE, seedLines, fmtE, forceOn, chargeRcm,
} from './electricFieldModel.js'
import {
  EFC, efLayout, efStage, efGeom,
  drawSpace, drawFieldFrame, drawArrow, drawChargeBall, drawFieldLines,
  drawProbe, drawTestCharge, drawPlates, drawUniformField, drawDimV,
  drawHvSource, drawWimshurst, drawDish, drawHairs,
  drawCard, drawPill, drawTable, drawGraph, drawBanner, drawLegend, drawHead, drawBars,
  rr, txt, MONO,
} from './electricFieldRig.js'

/**
 * ElectricFieldLineScene — 电场线与电场强度 · 电学第 15 项（高中电磁学第 2 项）
 *
 *   Tab1 📊 实验演示（暗场四步）：
 *     ① 电场与场强：E = F/q —— 试探电荷受力，换 q 只改 F、不改 E
 *     ② 点电荷场强：E = kQ/r²，r = 5/10/20/40 cm ⇒ E·r² = 180 V·m 恒定（E–1/r² 直线）
 *     ③ 场线与叠加：等量异号中点 E = 3.6×10⁴ V/m（两矢量同向相加）；等量同号中点 E = 0
 *     ④ 匀强电场：平行板 E = U/d，d = 3/2/1.5/6 cm ⇒ E·d = U = 300 V 恒定
 *
 *   Tab2 🔧 自己动手（1:1 电场显形台，自绘 Canvas 三阶段）：
 *     ① 组装 5 件：玻璃结晶皿 / 植物油 / 头发屑 / 铜电极对 / 感应起电机
 *     ② 显形：摇起电机充电，头发屑由乱序转成沿电场线排列；可换点 / 双点 / 平行电极、改间距
 *     ③ 量一量：拖探针读场强、记录、看沿中线的场强分布条
 *
 *   物理口径唯一来源：electricFieldModel.js（k = 9.0×10⁹、K_CM = 9.0×10⁴、Q = 20 nC、U = 300 V）。
 */

const f1 = (v) => v.toFixed(1)
const f2 = (v) => v.toFixed(2)

/* ==================== 时间轴 ==================== */
const DUR = [8.6, 9.2, 9.6, 9.4]
const TL0 = { SLIDE: 5.6, FLIP: 6.8 }
const TL1 = { ROWS: [1.2, 3.1, 5.0, 6.9] }
const TL2 = { SWITCH: 4.6 }
const TL3 = { ROWS: [1.4, 3.4, 5.4, 7.4] }

const TOP_TITLE = [
  '① 电场与场强：试探电荷在电场中受力，E = F/q —— 换 q 只改 F，E 不变',
  '② 点电荷场强：E = kQ/r²，r 加倍 E 变四分之一',
  '③ 电场线与叠加：异号中场强同向相加，同号中点恰好抵消',
  '④ 匀强电场：平行板间 E = U/d，场线平行等距、垂直极板',
]
const STEPS = [{ short: '① 场强' }, { short: '② 点电荷' }, { short: '③ 叠加' }, { short: '④ 平行板' }]

const STEP_CANVAS = [
  [
    '电场看不见，但放入的电荷会受到力 —— 这个力叫电场力，靠它就能“感知”电场',
    '同一个点换不同电量的试探电荷：q 翻倍，F 也翻倍，F/q 却始终不变 —— 这个比值就是场强 E',
    'E = F/q 只由场源决定，与试探电荷无关；q 取正，F 与 E 同向；q 取负，F 与 E 反向',
    '场强的单位是 V/m（1 V/m = 1 N/C），方向规定为**正电荷**在该点的受力方向',
  ],
  [
    `点电荷的场强 E = kQ/r²：Q = ${Q_POINT} nC 不变，只把取点半径 r 往外挪`,
    `r = 5 → 10 → 20 → 40 cm：E = ${fmtE(pointE(Q_POINT, 5))} → ${fmtE(pointE(Q_POINT, 10))} → ${fmtE(pointE(Q_POINT, 20))} → ${fmtE(pointE(Q_POINT, 40))} V/m`,
    'r 每翻一倍，E 就掉到四分之一 —— 平方反比律',
    'E·r² 一直是 180 V·m（= kQ）：右图 E–1/r² 是一条过原点的直线，斜率就是 kQ',
  ],
  [
    '两条场线不会相交：若相交，交点就有两个场强方向，矛盾',
    '等量异号：两电荷各在中点产生 E₁ = E₂ = 1.8×10⁴ V/m，方向都由 + 指向 − ⇒ 合成 E = 3.6×10⁴ V/m',
    '等量同号：中点两分矢量大小相等、方向相反 ⇒ 合成 E = 0（中点没有场线通过）',
    '场线从正电荷出发、终止于负电荷（或伸向无穷远），疏密表示强弱、切线表示方向',
  ],
  [
    '平行板间是匀强电场：场线平行、等距、垂直极板，E = U/d',
    '板距 d 变小，E 变大：d = 3 → 2 → 1.5 cm，E = 1.0 → 1.5 → 2.0 ×10⁴ V/m',
    'E·d 一直等于 U = 300 V —— 这也是“E 的单位是 V/m”的来历',
    '板外场很弱、边缘向外弯曲（边缘效应）；匀强场只在板间中部近似成立',
  ],
]

/* ==================== 六栏文案 ==================== */
const LESSON = {
  purpose: '认识**电场线**这个“看得见的场”，会用 **E = F/q**、**E = kQ/r²**、**E = U/d** 算场强，看懂三种典型电场。',
  principle: [
    '**① 场强定义**：E = F/q，由场源决定，与试探电荷 q 无关。',
    '**② 点电荷**：E = kQ/r²，k = 9.0×10⁹ N·m²/C²，方向沿连线（正电荷向外）。',
    '**③ 叠加**：多点电荷按矢量相加，E = E₁ + E₂（平行四边形）。',
    '**④ 匀强场**：平行板间 E = U/d，场线平行等距、垂直极板。',
  ].join('\n'),
  apparatus: [
    '**① 玻璃结晶皿**：Ø200 mm × 50 mm，盛油看场线。',
    '**② 植物油**：层深 15 mm，绝缘、让头发屑能转动。',
    '**③ 头发屑**：极轻的介质小段，沿电场方向排队。',
    '**④ 铜电极**：单点 / 双点 / 平行两根，接高压与地。',
    '**⑤ 感应起电机**：产生数千伏高压，给电极充电。',
    'Tab2 器材栏里就是这 5 件，另有静电探针读数（示意）。',
  ].join('\n'),
  steps: [
    [
      '点「▶ 演示」：看 **+Q** 周围的电场与探针 P 一起向外滑。',
      '读右上表：q = +2 nC，E 随 r 变小，F = qE 同步变小。',
      '点「切换 q 正负」：F 立刻反向，**E 一点没变** —— 这就是 E 与 q 无关。',
      '记住：E 的方向是**正电荷**受力方向。',
    ],
    [
      '锁住 **Q = 20 nC**，只把取点半径 r 依次挪到 **5 / 10 / 20 / 40 cm**。',
      `读表：E = ${fmtE(pointE(Q_POINT, 5))} / ${fmtE(pointE(Q_POINT, 10))} / ${fmtE(pointE(Q_POINT, 20))} / ${fmtE(pointE(Q_POINT, 40))} V/m。`,
      'r 翻倍 ⇒ E 变四分之一；最后一列 **E·r² = 180 V·m** 一直不变。',
      '右图 E–1/r² 是过原点的直线：斜率 = kQ。',
    ],
    [
      '先看**等量异号**：探针放在两电荷中点，两个分矢量箭头同向。',
      '合成 **E = 3.6×10⁴ V/m**，方向由 + 指向 −，场线最密处就在连线附近。',
      '再看**等量同号**：中点两分矢量大小相等、方向相反 ⇒ **E = 0**。',
      '点「换场源」可在异号 / 同号之间来回对照。',
    ],
    [
      '看平行板：上板 +、下板 −，板间场线**平行等距**、垂直极板。',
      '点「改板距」：d = 3 → 2 → 1.5 → 6 cm，读 E = U/d 的变化。',
      `U = ${PLATE_U} V 不变：d 减半 ⇒ E 加倍；**E·d = 300 V** 恒定。`,
      '板外场很弱、边缘向外弯 —— 匀强场只是板间中部的近似。',
    ],
  ],
  notes: [
    [
      'E 是**场源自己**的属性，不能写成“E 与 F 成正比、与 q 成反比”。',
      '试探电荷要**足够小**，否则它自己的电场会改变原来的场。',
      '⚠ q 取负时 F 与 E 反向：别把“受力方向”当成“场强方向”。',
    ],
    [
      'r 是**到点电荷的距离**，不是到另一个电荷的距离。',
      'E = kQ/r² 只适用于**真空中的点电荷**（空气近似成立）。',
      '⚠ 电荷量用 C、距离用 m 代入公式；本页画布用 cm、nC，已折算进 K_CM = 9.0×10⁴。',
    ],
    [
      '**电场线是假想曲线**，客观存在的是电场，不是这些线。',
      '场线**不闭合、不相交**；疏密表示强弱，切线表示方向。',
      '⚠ 场线不是电荷的运动轨迹：只在初速度为零或沿场线时才重合。',
    ],
    [
      'E = U/d 只在**板间中部**近似成立，边缘要用边缘效应修正。',
      'U 是**两板间电压**，d 是**板间距**，单位用 V 与 m。',
      '⚠ 匀强场里场强处处相同，但**电势仍在降低**（下一节电势再讲）。',
    ],
  ],
  conclusion: [
    [
      '**E = F/q**：场强由场源决定，与试探电荷无关。',
      `Q = ${Q_POINT} nC、r = 10 cm ⇒ E = ${fmtE(pointE(Q_POINT, 10))} V/m，q = 2 nC 时 F = 36 μN。`,
    ],
    [
      `**E = kQ/r²**：r = 5/10/20/40 cm ⇒ E = ${fmtE(pointE(Q_POINT, 5))}/${fmtE(pointE(Q_POINT, 10))}/${fmtE(pointE(Q_POINT, 20))}/${fmtE(pointE(Q_POINT, 40))} V/m。`,
      '**E·r² = 180 V·m 恒定**（= kQ），E–1/r² 为过原点直线。',
    ],
    [
      '等量异号中点 **E = 3.6×10⁴ V/m**（同向相加）；等量同号中点 **E = 0**（反向抵消）。',
      '场线从正电荷出发、终止于负电荷；疏密表强弱、切线表方向。',
    ],
    [
      '**E = U/d**：U = 300 V、d = 3 cm ⇒ E = 1.0×10⁴ V/m；**E·d = U 恒定**。',
      '板间匀强场：场线平行等距、垂直极板；板外弯曲（边缘效应）。',
    ],
  ],
  primaryIdle: ['▶ 演示：电场与场强', '▶ 演示：点电荷场强', '▶ 演示：场线与叠加', '▶ 演示：平行板匀强场'],
  primaryDone: ['↺ 再看一遍', '↺ 再看一遍', '↺ 再看一遍', '↺ 再看一遍'],
}

const FOOT_FULL = `口径：k = 9.0×10⁹ N·m²/C²、K_CM = 9.0×10⁴、Q = ${Q_POINT} nC、q = ${Q_TEST} nC、U = ${PLATE_U} V；E = F/q = kQ/r²、匀强场 E = U/d。Tab2 用同一套电场模型，显形靠头发屑、读数靠探针（示意）。`
const FOOT_COMPACT = `k = 9.0×10⁹、Q = ${Q_POINT} nC、U = ${PLATE_U} V；E = F/q = kQ/r²、E = U/d。`

const TAB1 = '📊 实验演示'
const TAB2 = '🔧 自己动手'
const RIGHT_TIP = '人教版必修三 · 第九章 第 3 节 电场 电场强度'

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
    const g = ac.createGain()
    o.type = 'sine'
    o.frequency.setValueAtTime(kind === 'warn' ? 320 : 680, t0)
    o.frequency.exponentialRampToValueAtTime(kind === 'warn' ? 200 : 1020, t0 + 0.08)
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.exponentialRampToValueAtTime(0.05, t0 + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16)
    o.connect(g)
    g.connect(ac.destination)
    o.start(t0)
    o.stop(t0 + 0.18)
  } catch (e) { /* 静音环境忽略 */ }
}

/* ==================== 状态机 ==================== */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const easeIO = (u) => (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u))

function stateOf(step, t, st) {
  const m = st.man || {}
  let q = Q_TEST
  let mode = 'dipole'
  let d = PLATE_D[0]
  let rIdx = R_SCAN.length - 1
  let probeR = 4

  if (step === 0) {
    probeR = 4 + (20 - 4) * easeIO(clamp(t / TL0.SLIDE, 0, 1))
    if (typeof m.q === 'number') q = m.q
    else if (t >= TL0.FLIP) q = -Q_TEST
  } else if (step === 1) {
    rIdx = clamp(TL1.ROWS.filter((x) => t >= x).length - 1, 0, R_SCAN.length - 1)
    if (typeof m.rIdx === 'number') rIdx = m.rIdx
  } else if (step === 2) {
    mode = m.mode || (t >= TL2.SWITCH ? 'same' : 'dipole')
  } else {
    const i = clamp(TL3.ROWS.filter((x) => t >= x).length - 1, 0, PLATE_D.length - 1)
    d = PLATE_D[i]
    if (typeof m.d === 'number') d = m.d
  }

  const r = R_SCAN[rIdx]
  const Epoint = pointE(Q_POINT, r)
  const Efield = pointE(Q_POINT, probeR)
  const Esrc = pointE(Q_POINT, DIPOLE_D / 2)
  const Eplate = plateE(PLATE_U, d)

  return {
    q, mode, d, r, rIdx, probeR,
    E: step === 0 ? Efield : step === 1 ? Epoint : step === 2 ? (mode === 'dipole' ? 2 * Esrc : 0) : Eplate,
    F: forceOn(q, Efield),
    E1: step === 2 ? Esrc : 0,
    modeText: mode === 'dipole' ? '等量异号' : '等量同号',
  }
}

/* ==================== Tab1 画布 ==================== */
function cardBox(stage, ratio = 0.4, max = 208) {
  const w = Math.min(max, stage.w * ratio)
  return { x: stage.x1 - w, y: stage.top + 4, w, h: stage.h - 8 }
}

/* 顶部主标题（TOP_TITLE）+ 底部旁白字幕（STEP_CANVAS 轮播），四步共用 */
function fitSize(ctx, text, maxW, fs, weight = 900, font = undefined) {
  let f = fs
  ctx.save()
  while (f > 7.6) {
    ctx.font = `${weight} ${f}px ${font || '"Microsoft YaHei","PingFang SC",sans-serif'}`
    if (ctx.measureText(text).width <= maxW) break
    f -= 0.4
  }
  ctx.restore()
  return f
}

function drawTopHead(ctx, L, st, sub) {
  const maxW = L.W - 56
  const title = TOP_TITLE[st.step]
  const fs = fitSize(ctx, title, maxW, 12.6)
  txt(ctx, title, L.left + 26, L.top + 22, { color: EFC.ink, fs, weight: 900 })
  if (sub) txt(ctx, `${STEPS[st.step].short}`, L.left + 26, L.top + 40, { color: EFC.amber, fs: 9.4, weight: 800 })
  if (sub) txt(ctx, sub, L.left + 26 + 46, L.top + 40, { color: 'rgba(198,218,240,0.72)', fs: 9.2, weight: 700 })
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
  const cx = 0
  const cy = L.bottom - 15
  ctx.fillStyle = 'rgba(9,17,29,0.86)'
  rr(ctx, cx - tw / 2, cy - 11, tw, 22, 11)
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,170,215,0.28)'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.restore()
  txt(ctx, text, cx, cy + 0.5, { color: 'rgba(232,242,252,0.94)', fs, align: 'center', weight: 700 })
}

function drawStage1(ctx, W, H, st, ui) {
  drawSpace(ctx, W, H)
  const L = efLayout(W, H)
  const stage = efStage(L, { top: 62, bot: 40 })
  const card = cardBox(stage)
  const field = { ...stage, x1: card.x - 12, w: card.x - 12 - stage.x0, cx: (stage.x0 + card.x - 12) / 2 }
  const g = efGeom({ ...field, cx: field.cx }, { cw: 44, ch: 26 })

  drawTopHead(ctx, L, st, 'E = F / q　·　换 q 只改 F，不改 E')
  drawLegend(ctx, stage, [
    { text: '电场线', color: EFC.pos },
    { text: '场强 E', color: EFC.cyan },
    { text: '静电力 F', color: EFC.amber },
  ])
  drawFieldFrame(ctx, g)

  const src = { id: 'p', x: -6, y: 0, Q: Q_POINT, r: chargeRcm(Q_POINT) }
  const lines = seedLines([src], g.box)
  drawFieldLines(ctx, g, lines, { alpha: 0.62 })
  drawChargeBall(ctx, g, src, { label: '+Q', sub: `${Q_POINT} nC` })

  const p = { x: -6 + ui.probeR, y: 0 }
  const E = pointE(Q_POINT, ui.probeR)
  const dirx = 1
  drawProbe(ctx, g, p, { ex: dirx * E, ey: 0, label: 'P', scale: 40 })
  /* 试探电荷与受力箭头（q < 0 时反向） */
  const sgn = ui.q >= 0 ? 1 : -1
  drawTestCharge(ctx, g, { x: p.x + 0.9, y: 0 }, ui.q)
  drawArrow(ctx, g.X(p.x + 0.9), g.Y(0), g.X(p.x + 0.9) + sgn * 34, g.Y(0), EFC.amber, 2.2, { head: 8 })
  txt(ctx, 'F', g.X(p.x + 0.9) + sgn * 40, g.Y(0) - 8, { color: EFC.amber, fs: 9.4, align: 'center', weight: 900 })
  txt(ctx, `q = ${ui.q > 0 ? '+' : '−'}${Math.abs(ui.q)} nC`, g.X(p.x + 0.9), g.Y(0) + 15, { color: EFC.ink, fs: 8.4, align: 'center', weight: 800 })

  /* 右侧读数卡 */
  drawCard(ctx, card.x, card.y, card.w, 152, { title: '读数', accent: EFC.cyan })
  const rows = [
    ['q/nC', `${ui.q > 0 ? '+' : '−'}${Math.abs(ui.q)}`],
    ['F/μN', f1(ui.F)],
    ['E/(V·m⁻¹)', fmtE(E)],
  ]
  let ry = card.y + 26
  for (const [k, v] of rows) {
    txt(ctx, k, card.x + 10, ry, { color: 'rgba(198,218,240,0.72)', fs: 8.4, weight: 700, font: MONO })
    txt(ctx, v, card.x + card.w - 10, ry, { color: EFC.ink, fs: 11, align: 'right', weight: 900, font: MONO })
    ry += 24
  }
  txt(ctx, 'E = F/q', card.x + card.w / 2, ry + 6, { color: EFC.cyan, fs: 11, align: 'center', weight: 900 })
  txt(ctx, '与 q 无关', card.x + card.w / 2, ry + 24, { color: 'rgba(198,218,240,0.7)', fs: 8.4, align: 'center', weight: 700 })

  /* 场线三特征 */
  const my = card.y + 162
  drawCard(ctx, card.x, my, card.w, 112, { title: '场线三特征', accent: EFC.pos })
  const feats = [
    ['方向', '正电荷出发、负电荷终止'],
    ['疏密', '越密 ⇒ 该处 E 越大'],
    ['切线', '该点 E 的方向'],
  ]
  let fy = my + 28
  for (const [k, v] of feats) {
    txt(ctx, k, card.x + 10, fy, { color: EFC.amber, fs: 8.6, weight: 800 })
    txt(ctx, v, card.x + 40, fy, { color: 'rgba(198,218,240,0.82)', fs: 8.4, weight: 700 })
    fy += 26
  }

  drawPill(ctx, g.X(-6), g.Y(-11), `r = ${f1(ui.probeR)} cm`, { color: EFC.ink, fs: 9 })
  drawNarration(ctx, L, st)
}

function drawStage2(ctx, W, H, st, ui) {
  drawSpace(ctx, W, H)
  const L = efLayout(W, H)
  const stage = efStage(L, { top: 62, bot: 40 })
  const card = cardBox(stage, 0.42, 214)
  const field = { ...stage, x1: card.x - 12, w: card.x - 12 - stage.x0, cx: (stage.x0 + card.x - 12) / 2 }
  const g = efGeom({ ...field, cx: field.cx }, { cw: 52, ch: 28 })

  drawTopHead(ctx, L, st, `Q = ${Q_POINT} nC 不动，只把取点半径 r 往外挪`)
  drawLegend(ctx, stage, [
    { text: 'r = 5 / 10 / 20 / 40 cm', color: EFC.cyan },
    { text: 'E·r² = 180 V·m 恒定', color: EFC.green },
  ])
  drawFieldFrame(ctx, g)

  const src = { id: 'p', x: -20, y: 0, Q: Q_POINT, r: chargeRcm(Q_POINT) }
  drawFieldLines(ctx, g, seedLines([src], g.box), { alpha: 0.5 })
  drawChargeBall(ctx, g, src, { label: '+Q', sub: `${Q_POINT} nC` })

  const maxE = pointE(Q_POINT, R_SCAN[0])
  for (let i = 0; i < R_SCAN.length; i += 1) {
    if (i > ui.rIdx) continue
    const r = R_SCAN[i]
    const E = pointE(Q_POINT, r)
    const p = { x: -20 + r, y: 0 }
    const len = 13 + 34 * Math.sqrt(E / maxE)
    drawProbe(ctx, g, p, { ex: E, ey: 0, label: `P${i + 1}`, scale: len, showE: true })
    txt(ctx, `${r} cm`, g.X(p.x), g.Y(0) + 16, { color: 'rgba(198,218,240,0.8)', fs: 8, align: 'center', weight: 700, font: MONO })
  }

  /* 表格 + 图 */
  const rows = R_SCAN.map((r, i) => [String(r), i <= ui.rIdx ? fmtE(pointE(Q_POINT, r)) : '—', i <= ui.rIdx ? '180' : '—'])
  drawTable(ctx, card.x, card.y, card.w, ['r/cm', 'E/(V·m⁻¹)', 'E·r²'], rows, {
    accent: EFC.cyan, highlight: ui.rIdx, foot: 'E·r² = kQ = 180 V·m',
  })
  const tableH = 22 + 15 * rows.length + 20
  const gx = card.x
  const gy = card.y + tableH + 8
  const gh = Math.min(126, card.y + card.h - gy)
  if (gh > 70) {
    const pts = R_SCAN.slice(0, ui.rIdx + 1).map((r) => ({ x: 1 / (r / 100) ** 2, y: pointE(Q_POINT, r) }))
    drawGraph(ctx, gx, gy, card.w, gh, {
      title: 'E – 1/r²（V·m⁻¹）', xLabel: '1/r² / m⁻²', yLabel: '',
      pts, xMax: 400, yMax: maxE, accent: EFC.amber, note: '过原点直线',
    })
  }
  drawNarration(ctx, L, st)
}

function drawStage3(ctx, W, H, st, ui) {
  drawSpace(ctx, W, H)
  const L = efLayout(W, H)
  const stage = efStage(L, { top: 62, bot: 40 })
  const card = cardBox(stage, 0.38, 196)
  const field = { ...stage, x1: card.x - 12, w: card.x - 12 - stage.x0, cx: (stage.x0 + card.x - 12) / 2 }
  const g = efGeom({ ...field, cx: field.cx }, { cw: 40, ch: 26 })

  drawTopHead(ctx, L, st, ui.mode === 'dipole' ? '等量异号：中点两分矢量同向相加' : '等量同号：中点两分矢量反向抵消')
  drawLegend(ctx, stage, [
    { text: 'E₁ / E₂ 分矢量', color: 'rgba(198,218,240,0.9)' },
    { text: 'E 合场强', color: EFC.cyan },
  ])
  drawFieldFrame(ctx, g)

  const dHalf = DIPOLE_D / 2
  const charges = [
    { id: 'p', x: -dHalf, y: 0, Q: Q_POINT, r: chargeRcm(Q_POINT) },
    { id: 'n', x: dHalf, y: 0, Q: ui.mode === 'dipole' ? -Q_POINT : Q_POINT, r: chargeRcm(Q_POINT) },
  ]
  drawFieldLines(ctx, g, seedLines(charges, g.box), { alpha: 0.78 })
  drawChargeBall(ctx, g, charges[0], { label: '+Q', sub: `${Q_POINT} nC` })
  drawChargeBall(ctx, g, charges[1], { label: ui.mode === 'dipole' ? '−Q' : '+Q', sub: `${Q_POINT} nC` })

  const p = { x: 0, y: 0 }
  const f = fieldAt(charges, 0, 0)
  /* 两个分矢量：从探针画到各自贡献方向 */
  const E1 = pointE(Q_POINT, dHalf)
  const sgn2 = ui.mode === 'dipole' ? 1 : -1
  drawArrow(ctx, g.X(p.x), g.Y(p.y), g.X(p.x) + 46, g.Y(p.y) - 16, 'rgba(198,218,240,0.9)', 1.6, { head: 7 })
  drawArrow(ctx, g.X(p.x), g.Y(p.y), g.X(p.x) + 46, g.Y(p.y) + 16, 'rgba(198,218,240,0.9)', 1.6, { head: 7 })
  txt(ctx, 'E₁', g.X(p.x) + 52, g.Y(p.y) - 20, { color: 'rgba(198,218,240,0.9)', fs: 8.6, align: 'center', weight: 800 })
  txt(ctx, 'E₂', g.X(p.x) + 52, g.Y(p.y) + 22, { color: 'rgba(198,218,240,0.9)', fs: 8.6, align: 'center', weight: 800 })
  if (f.E > 1) drawArrow(ctx, g.X(p.x), g.Y(p.y), g.X(p.x) + 58, g.Y(p.y), EFC.cyan, 2.4, { head: 9 })
  drawProbe(ctx, g, p, { ex: 0, ey: 0, label: 'P', showE: false, color: EFC.cyan })
  drawPill(ctx, g.X(0), g.Y(0) - 26, `E = ${fmtE(f.E)} V/m`, { color: f.E > 1 ? EFC.cyan : EFC.green, fs: 9.2 })
  if (f.E < 1) txt(ctx, '两矢量抵消', g.X(0), g.Y(0) + 30, { color: EFC.green, fs: 8.6, align: 'center', weight: 800 })
  void sgn2
  void E1

  /* 对照表 */
  drawTable(ctx, card.x, card.y, card.w, ['场源', 'E₁', 'E合'], [
    ['异号', '1.8×10⁴', '3.6×10⁴'],
    ['同号', '1.8×10⁴', '0'],
  ], { accent: EFC.cyan, highlight: ui.mode === 'dipole' ? 0 : 1, foot: '单位 V/m · 矢量相加' })

  /* 算式推演 */
  const nY = card.y + 104
  txt(ctx, 'E₁ = kQ/r²', card.x + 10, nY, { color: 'rgba(198,218,240,0.86)', fs: 9, weight: 800, font: MONO })
  txt(ctx, `= ${fmtE(pointE(Q_POINT, 10))} V/m`, card.x + 10, nY + 15, { color: EFC.ink, fs: 9, weight: 800, font: MONO })
  txt(ctx, 'Q = 20 nC，r = 10 cm（到中点）', card.x + 10, nY + 31, { color: 'rgba(198,218,240,0.5)', fs: 7.8, weight: 700 })
  drawPill(ctx, card.x + card.w / 2, nY + 56, ui.mode === 'dipole' ? 'E合 = 2E₁ = 3.6×10⁴ V/m' : 'E合 = E₁ − E₁ = 0', {
    color: ui.mode === 'dipole' ? EFC.amber : EFC.green, fs: 8.8,
  })
  drawNarration(ctx, L, st)
}

function drawStage4(ctx, W, H, st, ui) {
  drawSpace(ctx, W, H)
  const L = efLayout(W, H)
  const stage = efStage(L, { top: 62, bot: 40 })
  const card = cardBox(stage, 0.38, 200)
  const field = { ...stage, x1: card.x - 12, w: card.x - 12 - stage.x0, cx: (stage.x0 + card.x - 12) / 2 }
  const g = efGeom({ ...field, cx: field.cx }, { cw: 40, ch: 26 })

  drawTopHead(ctx, L, st, 'E = U / d　·　场线平行等距、垂直极板')
  drawLegend(ctx, stage, [
    { text: '上板 +　下板 −', color: EFC.pos },
    { text: 'E·d = U = 300 V 恒定', color: EFC.green },
  ])
  drawFieldFrame(ctx, g)

  drawPlates(ctx, g, { cx: 0, cy: 1, d: ui.d, len: 20 })
  drawUniformField(ctx, g, { cx: 0, cy: 1, d: ui.d, len: 20, gap: 2.6 })
  drawDimV(ctx, g, { cy: 1, d: ui.d, len: 20, dimX: 12.6, text: `d = ${f1(ui.d)} cm` })

  /* 高压电源 + 两条短引线（电源放在两板左侧中间，引线不横穿场区） */
  const topY = 1 + ui.d / 2
  const botY = 1 - ui.d / 2
  const srcX = -18.6
  const srcY = 0.6
  drawHvSource(ctx, g.X(srcX), g.Y(srcY), { U: PLATE_U })
  ctx.save()
  ctx.lineCap = 'round'
  ctx.strokeStyle = 'rgba(224,74,58,0.9)'
  ctx.lineWidth = 1.8
  ctx.beginPath()
  ctx.moveTo(g.X(srcX + 6.0), g.Y(srcY + 0.9))
  ctx.quadraticCurveTo(g.X(-12.6), g.Y(topY - 1.2), g.X(-10.6), g.Y(topY - 0.3))
  ctx.stroke()
  ctx.strokeStyle = 'rgba(52,60,72,0.95)'
  ctx.beginPath()
  ctx.moveTo(g.X(srcX + 4.2), g.Y(srcY + 0.9))
  ctx.quadraticCurveTo(g.X(-13.4), g.Y(botY + 1.0), g.X(-10.6), g.Y(botY + 0.3))
  ctx.stroke()
  ctx.restore()

  drawPill(ctx, g.X(0), g.Y(-9.3), `E = U/d = ${fmtE(plateE(PLATE_U, ui.d))} V/m`, { color: EFC.cyan, fs: 9.2 })

  drawCard(ctx, card.x, card.y, card.w, 128, { title: '读数', accent: EFC.cyan })
  const rows = [
    ['U/V', String(PLATE_U)],
    ['d/cm', f1(ui.d)],
    ['E/(V·m⁻¹)', fmtE(plateE(PLATE_U, ui.d))],
  ]
  let ry = card.y + 26
  for (const [k, v] of rows) {
    txt(ctx, k, card.x + 10, ry, { color: 'rgba(198,218,240,0.72)', fs: 8.4, weight: 700, font: MONO })
    txt(ctx, v, card.x + card.w - 10, ry, { color: EFC.ink, fs: 11, align: 'right', weight: 900, font: MONO })
    ry += 24
  }
  txt(ctx, 'E·d = 300 V', card.x + card.w / 2, ry + 8, { color: EFC.green, fs: 9.6, align: 'center', weight: 900 })

  /* 匀强场判据 */
  const my = card.y + 138
  drawCard(ctx, card.x, my, card.w, 112, { title: '匀强场 3 个判据', accent: EFC.pos })
  const feats = [
    ['①', '场线平行、等距、方向一致'],
    ['②', '场线垂直极板'],
    ['③', '板外弯曲 = 边缘效应'],
  ]
  let fy = my + 28
  for (const [k, v] of feats) {
    txt(ctx, k, card.x + 10, fy, { color: EFC.amber, fs: 8.6, weight: 800 })
    txt(ctx, v, card.x + 26, fy, { color: 'rgba(198,218,240,0.82)', fs: 8.4, weight: 700 })
    fy += 26
  }
  if (ui.d === PLATE_D[2]) {
    drawBanner(ctx, stage.cx, stage.bot - 14, stage.w * 0.8, '板距越小 E 越大：d 减半 ⇒ E 加倍（U 不变）', { color: EFC.amber, fs: 9.6 })
  }
  drawNarration(ctx, L, st)
}

/* ==================== Tab2（显形台） ==================== */
const T2_ITEMS = [
  { key: 'dish', name: '玻璃结晶皿', desc: 'Ø200×50 mm' },
  { key: 'oil', name: '植物油', desc: '层深 15 mm' },
  { key: 'hairs', name: '头发屑', desc: '介质小段' },
  { key: 'elec', name: '铜电极对', desc: '点 / 双点 / 平行' },
  { key: 'gen', name: '感应起电机', desc: '数千伏高压' },
]

const DISH = { cx: 4.5, cy: -1.5, rx: 10, ry: 5.6 }
const GEN = { cx: -15.5, cy: -2 }

function tab2Charges(st) {
  if (st.electrode === 'point') return [{ id: 'p', x: DISH.cx, y: DISH.cy, Q: Q_POINT, r: chargeRcm(Q_POINT) }]
  if (st.electrode === 'dipole') {
    return [
      { id: 'p', x: DISH.cx - st.gap / 2, y: DISH.cy, Q: Q_POINT, r: chargeRcm(Q_POINT) },
      { id: 'n', x: DISH.cx + st.gap / 2, y: DISH.cy, Q: -Q_POINT, r: chargeRcm(Q_POINT) },
    ]
  }
  return []
}

function tab2Field(st, x, y) {
  if (st.electrode === 'plate') {
    const inBand = Math.abs(y - DISH.cy) <= st.gap / 2 && Math.abs(x - DISH.cx) <= 6.5
    const E = plateE(PLATE_U, st.gap)
    return inBand ? { ex: 0, ey: -E, E } : { ex: 0, ey: 0, E: 0 }
  }
  return fieldAt(tab2Charges(st), x, y)
}

function makeHairs() {
  let seed = 20261224
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648
    return seed / 2147483648
  }
  const out = []
  for (let i = 0; i < 150; i += 1) {
    const a = rnd() * Math.PI * 2
    const rr0 = Math.sqrt(rnd())
    out.push({
      x: DISH.cx + Math.cos(a) * rr0 * (DISH.rx - 0.9),
      y: DISH.cy + Math.sin(a) * rr0 * (DISH.ry - 0.5),
      a0: rnd() * Math.PI * 2,
    })
  }
  return out
}

const T2_GHOST = [
  { key: 'dish', num: '①', x: DISH.cx, y: DISH.cy, w: 20, h: 11 },
  { key: 'oil', num: '②', x: DISH.cx, y: DISH.cy - 0.6, w: 13, h: 5.4 },
  { key: 'hairs', num: '③', x: DISH.cx + 0.4, y: DISH.cy + 2.6, w: 9, h: 3.2 },
  { key: 'elec', num: '④', x: DISH.cx, y: DISH.cy + 6.2, w: 8.4, h: 3.0 },
  { key: 'gen', num: '⑤', x: GEN.cx, y: GEN.cy - 1.0, w: 9.4, h: 8.6 },
]

function drawGhosts(ctx, g, st, clock) {
  for (const it of T2_GHOST) {
    if (st.inst[it.key]) continue
    const x = g.X(it.x - it.w / 2)
    const y = g.Y(it.y + it.h / 2)
    const w = it.w * g.s
    const h = it.h * g.s
    const pulse = 0.5 + 0.5 * Math.sin(clock * 3 + Number(it.num[0]) || 0)
    ctx.save()
    ctx.setLineDash([6, 4])
    ctx.strokeStyle = `rgba(95,203,238,${0.35 + 0.35 * pulse})`
    ctx.lineWidth = 1.4
    rr(ctx, x, y, w, h, 8)
    ctx.stroke()
    ctx.setLineDash([])
    txt(ctx, it.num, x + w / 2, y + h / 2 - 1, { color: 'rgba(95,203,238,0.85)', fs: 13, align: 'center', weight: 900 })
    ctx.restore()
  }
}

function drawStage2Dish(ctx, W, H, st, ui, clock) {
  drawSpace(ctx, W, H)
  const L = efLayout(W, H)
  const stage = efStage(L, { top: 58, bot: 34 })
  const g = efGeom(stage, { cw: 46, ch: 26 })

  const installed = T2_ITEMS.filter((it) => st.inst[it.key]).length
  drawHead(ctx, stage, '电场显形台', installed < 5 ? `按顺序装到虚线位（${installed}/5）` : '摇起电机 → 头发屑沿电场线排列')
  drawFieldFrame(ctx, g, { grid: 2, ticks: true, alpha: 0.9 })
  drawGhosts(ctx, g, st, clock)

  /* 起电机 */
  if (st.inst.gen) {
    drawWimshurst(ctx, g.X(GEN.cx), g.Y(GEN.cy), { R: 4.4 * g.s, spin: st.spin, charge: st.charge })
  }

  /* 皿 + 油 + 屑 */
  if (st.inst.dish) {
    drawDish(ctx, g, { cx: DISH.cx, cy: DISH.cy, rx: DISH.rx, ry: DISH.ry, oil: st.inst.oil ? 1 : 0 })
  }
  if (st.inst.oil && st.inst.hairs) {
    const hairs = st.hairs.map((h) => {
      const f = tab2Field(st, h.x, h.y)
      let target = h.a0
      if (f.E > 1) target = Math.atan2(-f.ey, f.ex)
      let dlt = target - h.a0
      while (dlt > Math.PI) dlt -= Math.PI * 2
      while (dlt < -Math.PI) dlt += Math.PI * 2
      return { x: h.x, y: h.y, ang: h.a0 + dlt * clamp(st.charge, 0, 1) }
    })
    drawHairs(ctx, g, hairs)
  }

  /* 电极 */
  if (st.inst.elec) {
    if (st.electrode === 'plate') {
      for (const side of [-1, 1]) {
        const x = DISH.cx + (side * st.gap) / 2
        ctx.save()
        ctx.strokeStyle = '#E8C36A'
        ctx.lineWidth = Math.max(3, 0.4 * g.s)
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(g.X(x), g.Y(DISH.cy - 5.6))
        ctx.lineTo(g.X(x), g.Y(DISH.cy + 5.6))
        ctx.stroke()
        ctx.restore()
      }
      drawPill(ctx, g.X(DISH.cx), g.Y(DISH.cy + 7.6), `两平行铜棒　间距 ${f1(st.gap)} cm`, { fs: 8.4 })
    } else {
      for (const c of tab2Charges(st)) {
        drawChargeBall(ctx, g, c, { label: c.Q > 0 ? '+' : '−', glow: 0.8 })
      }
      drawPill(ctx, g.X(DISH.cx), g.Y(DISH.cy + 7.6), st.electrode === 'point' ? '单根铜棒（点电极）' : `两根铜棒　间距 ${f1(st.gap)} cm`, { fs: 8.4 })
    }
    /* 高压引线 */
    if (st.inst.gen) {
      ctx.save()
      ctx.strokeStyle = 'rgba(224,74,58,0.8)'
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.moveTo(g.X(GEN.cx + 3.6), g.Y(GEN.cy + 4.0))
      ctx.quadraticCurveTo(g.X(GEN.cx + 6.4), g.Y(DISH.cy + 6.4), g.X(DISH.cx - 2.6), g.Y(DISH.cy + 4.4))
      ctx.stroke()
      ctx.restore()
    }
  }

  /* 充电进度 */
  if (st.inst.gen) {
    const bw = 92
    const bx = g.X(-20.5)
    const by = g.Y(-11.6)
    ctx.save()
    ctx.fillStyle = 'rgba(12,22,38,0.9)'
    rr(ctx, bx, by, bw, 12, 6)
    ctx.fill()
    const p = clamp(st.charge, 0, 1)
    ctx.fillStyle = p > 0.95 ? EFC.green : EFC.amber
    rr(ctx, bx + 1.5, by + 1.5, (bw - 3) * p, 9, 5)
    ctx.fill()
    ctx.restore()
    txt(ctx, p > 0.95 ? '已充高压' : st.charging ? '起电机充电中…' : '未充电（屑乱序）', bx + bw / 2, by + 20, {
      color: p > 0.95 ? EFC.green : EFC.dim, fs: 8, align: 'center', weight: 700,
    })
  }

  /* 阶段 ③：探针 + 条形图 */
  if (st.stage >= 3 && st.inst.elec) {
    const f = tab2Field(st, st.probe.x, st.probe.y)
    drawProbe(ctx, g, st.probe, { ex: f.ex, ey: f.ey, label: 'P', scale: 42 })
    drawPill(ctx, g.X(st.probe.x), g.Y(st.probe.y + 3.2), `E = ${f.E > 1 ? fmtE(f.E) : '≈0'} V/m`, { color: EFC.cyan, fs: 8.8 })

    const xs = [-9, -4.5, 0, 4.5, 9]
    const vals = xs.map((dx) => tab2Field(st, DISH.cx + dx, DISH.cy).E)
    const barsW = 150
    const barsX = g.X(DISH.cx) - barsW / 2
    const barsY = g.Y(DISH.cy - 9.4)
    drawBars(ctx, barsX, barsY, barsW, 74, vals, {
      labels: xs.map((v) => `${v > 0 ? '+' : ''}${v}`), color: EFC.cyan, title: '沿中线场强', unit: 'V/m',
    })
  }

  return { installed }
}

/* ==================== 主组件 ==================== */
export default function ElectricFieldLineScene() {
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
    inst: { dish: false, oil: false, hairs: false, elec: false, gen: false },
    electrode: 'point',
    gap: 3,
    charge: 0,
    charging: false,
    spin: 0,
    hairs: makeHairs(),
    probe: { x: DISH.cx + 4.5, y: DISH.cy },
    dragProbe: false,
    recs: [],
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
      if (st.tab === 2) {
        if (st.charging && st.charge < 1) st.charge = Math.min(1, st.charge + dt * 1.15)
        if (!st.charging && st.charge > 0) st.charge = Math.max(0, st.charge - dt * 1.8)
        if (Math.abs(st.charge) > 0.001 || st.charging) st.spin += dt * (st.charging ? 5.2 : 1.4)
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
          key = `1|${st.step}|${Math.floor(st.t * 12)}|${st.run ? 1 : 0}|${done ? 1 : 0}|${ui.q}|${ui.d}|${ui.mode}|${ui.rIdx}`
        } else {
          const info = drawStage2Dish(ctx, L.W, L.H, st, null, st.spin)
          key = `2|${st.stage}|${info.installed}|${st.electrode}|${st.gap}|${Math.round(st.charge * 20)}|${st.probe.x.toFixed(1)}|${st.recs.length}`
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
      st.inst = { dish: false, oil: false, hairs: false, elec: false, gen: false }
      st.electrode = 'point'
      st.gap = 3
      st.charge = 0
      st.charging = false
      st.probe = { x: DISH.cx + 4.5, y: DISH.cy }
      st.recs = []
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

  const flipQ = useCallback(() => {
    const cur = S.current
    if (cur.tab === 2) return
    const base = cur.man && typeof cur.man.q === 'number' ? cur.man.q : (cur.t >= TL0.FLIP ? -Q_TEST : Q_TEST)
    cur.man = { ...(cur.man || {}), q: -base }
    cur.run = false
    lastKey.current = ''
    ding('ok')
    bump((v) => v + 1)
  }, [])

  const nextR = useCallback(() => {
    const cur = S.current
    const base = cur.man && typeof cur.man.rIdx === 'number' ? cur.man.rIdx : clamp(TL1.ROWS.filter((x) => cur.t >= x).length - 1, 0, R_SCAN.length - 1)
    cur.man = { ...(cur.man || {}), rIdx: (base + 1) % R_SCAN.length }
    cur.run = false
    lastKey.current = ''
    ding('ok')
    bump((v) => v + 1)
  }, [])

  const switchMode = useCallback(() => {
    const cur = S.current
    const base = (cur.man && cur.man.mode) || (cur.t >= TL2.SWITCH ? 'same' : 'dipole')
    cur.man = { ...(cur.man || {}), mode: base === 'dipole' ? 'same' : 'dipole' }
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
    cur.msg = cur.inst[key] ? `已装上「${T2_ITEMS.find((x) => x.key === key).name}」` : `已取下「${T2_ITEMS.find((x) => x.key === key).name}」`
    if (key === 'gen' && !cur.inst.gen) {
      cur.charge = 0
      cur.charging = false
    }
    lastKey.current = ''
    ding(cur.inst[key] ? 'ok' : 'warn')
    bump((v) => v + 1)
  }

  function setStage2(n) {
    S.current.stage = n
    lastKey.current = ''
    ding('ok')
    bump((v) => v + 1)
  }

  function crank() {
    const cur = S.current
    if (!cur.inst.gen || !cur.inst.elec) {
      cur.msg = '先把「感应起电机」和「铜电极对」装上'
      lastKey.current = ''
      ding('warn')
      bump((v) => v + 1)
      return
    }
    cur.charging = !cur.charging
    cur.msg = cur.charging ? '正在摇起电机，头发屑开始排队…' : '松手，电荷慢慢漏掉（屑回到乱序）'
    lastKey.current = ''
    ding(cur.charging ? 'ok' : 'warn')
    bump((v) => v + 1)
  }

  function setElectrode(k) {
    S.current.electrode = k
    S.current.msg = k === 'point' ? '单根铜棒：辐射状场线' : k === 'dipole' ? '两根异号铜棒：场线从 + 到 −' : '两根平行铜棒：板间匀强场'
    lastKey.current = ''
    ding('ok')
    bump((v) => v + 1)
  }

  function addRec() {
    const cur = S.current
    const f = tab2Field(cur, cur.probe.x, cur.probe.y)
    const label = cur.electrode === 'point' ? `r=${f1(Math.abs(cur.probe.x - DISH.cx))}` : cur.electrode === 'dipole' ? `rcm=${f1(Math.abs(cur.probe.x - DISH.cx))}` : `y=${f2(Math.abs(cur.probe.y - DISH.cy))}`
    cur.recs = [...cur.recs, {
      mode: cur.electrode === 'point' ? '点' : cur.electrode === 'dipole' ? '双点' : '平行',
      pos: label, E: f.E,
    }].slice(-8)
    cur.msg = `已记录第 ${cur.recs.length} 组`
    lastKey.current = ''
    ding('ok')
    bump((v) => v + 1)
  }

  function clearRecs() {
    S.current.recs = []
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

    if (cur.tab === 1) {
      if (cur.step !== 0) return
      const stage = efStage(L)
      const card = cardBox(stage)
      const field = { ...stage, x1: card.x - 12, w: card.x - 12 - stage.x0, cx: (stage.x0 + card.x - 12) / 2 }
      const g = efGeom(field, { cw: 44, ch: 26 })
      const u = (dx - g.ox) / g.s
      const v = (g.oy - dy) / g.s
      if (Math.hypot(u - (-6), v) < 3.4) flipQ()
      return
    }

    /* Tab2 */
    const stage = efStage(L, { top: 58, bot: 34 })
    const g = efGeom(stage, { cw: 46, ch: 26 })
    const u = (dx - g.ox) / g.s
    const v = (g.oy - dy) / g.s

    if (cur.stage === 1) {
      for (const it of T2_GHOST) {
        if (cur.inst[it.key]) continue
        if (Math.abs(u - it.x) <= it.w / 2 && Math.abs(v - it.y) <= it.h / 2) {
          install(it.key)
          return
        }
      }
      return
    }
    if (cur.stage >= 3) {
      const onProbe = Math.hypot(u - cur.probe.x, v - cur.probe.y) < 2.2
      const inDish = (u - DISH.cx) ** 2 / (DISH.rx ** 2) + (v - DISH.cy) ** 2 / (DISH.ry ** 2) < 1
      if (onProbe) {
        cur.dragProbe = true
        return
      }
      if (inDish) setProbeAt(u, v)
    }
  }, [flipQ])

  function setProbeAt(u, v) {
    const cur = S.current
    const rx = DISH.rx - 0.8
    const ry = DISH.ry - 0.6
    const dx = clamp(u - DISH.cx, -rx, rx)
    const dy = clamp(v - DISH.cy, -ry, ry)
    const k = Math.hypot(dx / rx, dy / ry)
    const s = k > 1 ? 1 / k : 1
    cur.probe = { x: DISH.cx + dx * s, y: DISH.cy + dy * s }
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
    const stage = efStage(L, { top: 58, bot: 34 })
    const g = efGeom(stage, { cw: 46, ch: 26 })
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
  let liveItems
  if (step === 0) {
    liveItems = [
      ['试探电荷 q', `${ui.q > 0 ? '+' : '−'}${Math.abs(ui.q)} nC`, EFC.amber, 'q'],
      ['静电力 F', `${f1(ui.F)} μN`, EFC.amber, 'F'],
      ['场强 E', `${fmtE(ui.E)} V/m`, EFC.cyan, 'E'],
    ]
  } else if (step === 1) {
    liveItems = [
      ['取点半径 r', `${ui.r} cm`, EFC.amber, 'r'],
      ['场强 E', `${fmtE(ui.E)} V/m`, EFC.cyan, 'E'],
      ['E·r²', '180 V·m', EFC.green, 'E·r²'],
    ]
  } else if (step === 2) {
    liveItems = [
      ['场源', ui.modeText, EFC.amber, '场源'],
      ['中点场强', `${fmtE(ui.E)} V/m`, EFC.cyan, 'E'],
      ['两分矢量', ui.mode === 'dipole' ? '同向相加' : '反向抵消', EFC.green, '叠加'],
    ]
  } else {
    liveItems = [
      ['板间电压 U', `${PLATE_U} V`, EFC.amber, 'U'],
      ['板距 d', `${f1(ui.d)} cm`, EFC.amber, 'd'],
      ['场强 E = U/d', `${fmtE(ui.E)} V/m`, EFC.green, 'E'],
    ]
  }

  const footNote = compact ? FOOT_COMPACT : FOOT_FULL
  const title = '电场线与电场强度'
  const primaryLabel = !st.run ? LESSON.primaryIdle[step] : done ? LESSON.primaryDone[step] : (paused ? '▶ 继续演示' : '⏸ 暂停')

  const ctrlRow = (
    <div style={styles.ctrlRow}>
      {step === 0 && (
        <button type="button" data-ctrl="q" style={styles.ctrlBtn} onClick={flipQ}>
          切换 q 正负（当前 {ui.q > 0 ? '+' : '−'}
          {Math.abs(ui.q)} nC）
        </button>
      )}
      {step === 1 && (
        <button type="button" data-ctrl="r" style={styles.ctrlBtn} onClick={nextR}>
          换取点（当前 r = {ui.r} cm）
        </button>
      )}
      {step === 2 && (
        <button type="button" data-ctrl="mode" style={styles.ctrlBtn} onClick={switchMode}>
          换场源（当前 {ui.modeText}）
        </button>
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
    const f = tab2Field(st, st.probe.x, st.probe.y)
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
                data-electrode={st.electrode}
                data-gap={st.gap}
                data-charge={f2(st.charge)}
                data-E={fmtE(f.E)}
                data-recs={st.recs.length}
              />
            </div>
          </div>

          <aside className="scene-side" data-mp-keep="1" style={{ ...styles.side, ...(compact ? styles.sideCompact : null) }}>
            <div style={styles.sideScroll}>
              <div style={styles.panelHead}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ ...styles.panelTitle, fontSize: compact ? 14.5 : 16.4, whiteSpace: 'nowrap' }}>🔧 自己动手</div>
                  <div style={{ ...styles.panelSub, fontSize: compact ? 10 : 12.5, whiteSpace: 'nowrap' }}>组装 → 显形 → 量一量</div>
                </div>
                {!compact && <span style={styles.badge}>电场显形</span>}
              </div>

              <div style={styles.stageRow}>
                {['① 组装', '② 显形', '③ 量一量'].map((label, i) => (
                  <button
                    key={label}
                    type="button"
                    data-stage={i + 1}
                    style={{ ...styles.stageBtn, ...(st.stage === i + 1 ? styles.stageOn : null), ...(i + 1 > 1 && cnt < 5 ? styles.disabled : null) }}
                    disabled={i + 1 > 1 && cnt < 5}
                    onClick={() => setStage2(i + 1)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div style={styles.subTitle}>器材区　{cnt}/5</div>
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
                  <div style={styles.subTitle}>电极与电源</div>
                  <div style={styles.ctrlRow}>
                    {[
                      ['point', '点电极'],
                      ['dipole', '双点异号'],
                      ['plate', '平行两根'],
                    ].map(([k, label]) => (
                      <button
                        key={k}
                        type="button"
                        data-electrode={k}
                        style={{ ...styles.ctrlBtn, ...(st.electrode === k ? styles.ctrlOn : null) }}
                        onClick={() => setElectrode(k)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div style={styles.sliderRow}>
                    <span style={styles.sliderLabel}>电极间距 {f1(st.gap)} cm</span>
                    <input
                      type="range"
                      min={2}
                      max={7}
                      step={0.5}
                      value={st.gap}
                      onChange={(e) => { S.current.gap = Number(e.target.value); lastKey.current = ''; bump((v) => v + 1) }}
                      style={{ flex: '1 1 auto', accentColor: '#FB8C00' }}
                    />
                  </div>
                  <div style={styles.ctrlRow}>
                    <button type="button" data-act="crank" style={{ ...styles.ctrlBtn, ...styles.ctrlGo }} onClick={crank}>
                      {st.charging ? '松手（放电）' : '摇起电机（充高压）'}
                    </button>
                  </div>
                  <div style={styles.readout} data-role="live">
                    <div><span>已充高压　</span><b style={{ color: '#2E7D32' }}>{Math.round(st.charge * 100)}%</b></div>
                    <div><span>探针场强　</span><b style={{ color: '#0277BD' }}>{f.E > 1 ? `${fmtE(f.E)} V/m` : '≈0'}</b></div>
                    <div><span>记录　</span><b style={{ color: '#B26A00' }}>{st.recs.length} 组</b></div>
                  </div>
                </>
              )}

              {st.stage >= 3 && (
                <>
                  <div style={styles.ctrlRow}>
                    <button type="button" data-act="record" style={{ ...styles.ctrlBtn, ...styles.ctrlGo }} onClick={addRec}>＋ 记录一组</button>
                    <button type="button" data-act="clear" style={styles.ctrlBtn} onClick={clearRecs}>清空</button>
                  </div>
                  {st.recs.length > 0 && (
                    <>
                      <div style={styles.subTitle}>记录表</div>
                      <div style={styles.recWrap}>
                        <table style={styles.recTable}>
                          <thead>
                            <tr>
                              <th style={styles.th}>#</th>
                              <th style={styles.th}>电极</th>
                              <th style={styles.th}>位置</th>
                              <th style={styles.th}>E/(V·m⁻¹)</th>
                            </tr>
                          </thead>
                          <tbody>
                            {st.recs.map((x, i) => (
                              <tr key={i}>
                                <td style={styles.td}>{i + 1}</td>
                                <td style={styles.td}>{x.mode}</td>
                                <td style={styles.td}>{x.pos}</td>
                                <td style={styles.td}>{fmtE(x.E)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                  <div style={styles.tipBox}>
                    <b>看结论</b>
                    <div>点电极：越远 E 越小 ⇒ <b>E ∝ 1/r²</b></div>
                    <div>平行两根：板间 E <b>处处相同</b>（条形一样高）</div>
                    <div>双点异号：两电极之间最强、连线外迅速变弱</div>
                  </div>
                </>
              )}

              <div style={styles.msgLine}>{st.msg || '点器材装到虚线位；② 里摇起电机看头发屑排队；③ 里拖探针读场强'}</div>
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
              data-q={ui.q}
              data-r={ui.r}
              data-probe-r={f1(ui.probeR)}
              data-E={fmtE(ui.E)}
              data-F={f1(ui.F)}
              data-mode={ui.mode}
              data-d={ui.d}
            />
          </div>
        </div>

        <aside className="scene-side" data-mp-keep="1" style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
          <div style={styles.sideScroll}>
            <div style={styles.panelHead}>
              <div style={{ minWidth: 0 }}>
                <div style={{ ...styles.panelTitle, fontSize: compact ? 14.5 : 16.4, whiteSpace: 'nowrap' }}>{compact ? '电场线与场强' : '⚡ 电场线与电场强度'}</div>
                <div style={{ ...styles.panelSub, fontSize: compact ? 10 : 12.5, whiteSpace: 'nowrap' }}>{compact ? 'E = F/q = kQ/r²' : RIGHT_TIP}</div>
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
            {st.man && <div style={styles.manualHint}>手动模式：已改电量 / 取点 / 场源 / 板距（点「▶ 演示」或切换步骤恢复自动）</div>}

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
/* 样式（与 CoulombLawScene / ElectromagneticInductionScene 同一套） */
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
  sliderRow: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 },
  sliderLabel: { fontSize: 12, fontWeight: 800, color: '#455A64', whiteSpace: 'nowrap' },
  readout: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, background: '#F7FAFD', border: '1px solid #E3ECF4', borderRadius: 10, padding: '8px 10px', marginBottom: 8, fontSize: 11.4, color: '#78909C' },
  recWrap: { border: '1px solid #E3ECF4', borderRadius: 10, overflow: 'auto', marginBottom: 8, maxHeight: 176 },
  recTable: { width: '100%', borderCollapse: 'collapse', fontSize: 11.4 },
  th: { background: '#F1F6FB', color: '#546E7A', fontWeight: 800, padding: '5px 4px', borderBottom: '1px solid #E3ECF4', whiteSpace: 'nowrap' },
  td: { padding: '4px', textAlign: 'center', color: '#37474F', borderBottom: '1px solid #F1F5F9', whiteSpace: 'nowrap', fontFamily: 'Consolas, monospace' },
  tipBox: { background: '#F1F8E9', border: '1px solid #DCEDC8', borderRadius: 10, padding: '9px 11px', fontSize: 12, lineHeight: 1.75, color: '#33691E', marginBottom: 8 },
  msgLine: { fontSize: 11.4, color: '#90A4AE', lineHeight: 1.6, marginTop: 4 },
}