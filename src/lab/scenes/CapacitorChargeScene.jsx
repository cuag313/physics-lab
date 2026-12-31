import React, { useRef, useEffect, useState, useCallback } from 'react'
import { flushSync } from 'react-dom'
import SceneShell from '../ui/SceneShell'
import RichText from '../ui/RichText'
import { useStageLayout } from '../utils/stageLayout'
import {
  CC, tauMs, chargeU, chargeI, disU, disI, stateAt, sampleU,
  galvoFrac, fmtTau, fmtI, fmtQ, fmtE, fmtU, fmtR, fmtC,
} from './capacitorChargeModel.js'
import {
  CCF, EFC, efLayout, efStage, efGeom, rr, txt, MONO, hexA,
  drawSpace, drawPill, drawTable, drawBanner, drawLegend, drawGraph,
  drawBenchT2, drawAccum, accumSolid, drawSpdt, spdtSolid,
  drawResbox, resboxSolid, drawCap, capSolid, drawMeter, meterSolid,
  drawGalvo, galvoSolid, drawLead, drawRoute, drawJunction, drawCcCircuit, drawTrace, drawGhost,
} from './capacitorChargeRig.js'

/**
 * CapacitorChargeScene — 电容器的电容 · 电学第 17 项（高中电磁学第 4 项）
 *
 *   Tab1 📊 实验演示（暗场四步）：
 *     ① 认识电容器与回路：C = Q/U（Q–U 直线斜率即电容），三档电容斜率不同
 *     ② 充电：I 从 U/R 尖峰指数衰减到 0，U_C 指数升到 6 V（5τ → 99.3%）
 *     ③ 放电：电流反向，U_C 指数降回 0，能量 ½CU² 在电阻上转为内能
 *     ④ τ = RC：改 R 或 C，曲线疏密随之变；1τ → 63.2%，5τ → 99.3%
 *
 *   Tab2 🔧 自己动手（1:1 实物台，三阶段）：
 *     ① 组装 6 件：6 V 蓄电池 / 单刀双掷开关 / 电阻箱 / 电解电容器 / 灵敏电流计 / 数字万用表
 *     ② 充放电：扳开关到 1 或 2，看电流计指针正反摆动、万用表读数升降、I–t 与 U–t 曲线
 *     ③ 定量：换 R、换 C，记录 τ，验证 τ = RC 与 5τ 充满
 *
 *   物理口径唯一来源：capacitorChargeModel.js（U = 6 V、R 200/500/1000 Ω、C 470/1000/2200 μF）。
 */

const f2 = (v) => v.toFixed(2)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

/* ==================== 时间轴 ==================== */
const DUR = [8.6, 9.4, 9.6, 9.2]
const TL0 = { ITEMS: [0.8, 2.4, 4.0, 5.6] }
const TL3 = { CURVES: [0.8, 3.4, 6.0] }

const TOP_TITLE = [
  '① 电容器与电容：C = Q/U，Q–U 直线的斜率就是电容',
  '② 充电：电流由 U/R 指数衰减到 0，极板电压升到 6 V',
  '③ 放电：电源断开，电流反向，极板电压降回 0',
  '④ 时间常数 τ = RC：R 或 C 越大，充放电越慢',
]
const STEPS = [{ short: '① 电容器' }, { short: '② 充电' }, { short: '③ 放电' }, { short: '④ τ = RC' }]

const STEP_CANVAS = [
  '两块极板夹一层电介质就是电容器：它不导电，却能**储存电荷**',
  'C = Q/U 是电容器本身的性质，与充多少电、加多大电压**都无关**',
  '1000 μF 的电容：加 6 V 只装下 Q = CU = **6.00 mC**，储能 ½CU² = **18.0 mJ**',
  '同样的电压，电容越大装的电荷越多 —— Q–U 直线越陡，电容越大',
]

/* ==================== 六栏 ==================== */
const LESSON = {
  purpose: '理解**电容 C = Q/U**，会算 **Q = CU**、**τ = RC**，能读懂充放电的 **I–t、U–t** 曲线。',
  principle: [
    '**① 电容**：C = Q/U，单位 F；1 F = 1 C/V。同一电容器 C 恒定，Q ∝ U。',
    '**② 充电**：电源经 R 给 C 充电，I = (U − U_C)/R 从 **U/R** 指数衰减，U_C = U(1 − e^(−t/τ))。',
    '**③ 放电**：C 当电源经 R 放电，I 反向，U_C = U₀e^(−t/τ)，能量 ½CU² 全变内能。',
    '**④ 时间常数**：**τ = RC**；1τ 到 63.2%，5τ 到 99.3%，通常说「5τ 充满」。',
  ].join('\n'),
  apparatus:
    'Tab1：6 V 电源、单刀双掷开关、电阻、1000 μF 电容器、电流计。Tab2：**6 V 蓄电池**（三格 2 V）、单刀双掷开关（NB 实拍底座 76×17 mm：银底板 + 三柱，刀臂绕中柱摆三档）、**电阻箱**（200 / 500 / 1000 Ω）、**电解电容 470 / 1000 / 2200 μF**、灵敏电流计（±50 mA 中央零点）、数字万用表（直流 20 V）。',
  steps: [
    [
      '认清电路：电源、双掷开关、电阻、电容器、电流计各在哪。',
      '扳开关前先看电容器：两片极板中间是电介质。',
      '按 U = 2、4、6 V 算 Q = CU，看 Q/U 是否都是 1000 μF。',
    ],
    [
      '开关扳到 1，电源经电阻给电容器充电。',
      '盯电流计：指针一下子偏到最大，再慢慢回到零。',
      '看万用表：U_C 越升越慢，**5τ 之后基本不动**。',
    ],
    [
      '开关扳到 2，电源被断开，电容器开始放电。',
      '电流计指针**反方向**偏一下，再回到零。',
      '万用表读数从 6 V 一路降到 0。',
    ],
    [
      '把 C 从 470 换到 2200 μF，看 τ 变大、曲线变缓。',
      '再把 R 从 200 换到 1000 Ω，同样变缓。',
      '核对 τ = RC，以及 5τ 时 U_C 已到 99.3%。',
    ],
  ],
  notes: [
    [
      '⚠ 电解电容器有**正负极**，长脚接正、壳体白条一侧接负。',
      '⚠ 耐压 25 V，本课只用 6 V，别接反、别超压。',
    ],
    [
      '⚠ 充电电流最大是 I₀ = U/R = **12 mA**，不再增大。',
      '⚠ 电流计指针回零不代表没电，只表示**电流为零**。',
    ],
    [
      '⚠ 放电电流方向与充电相反，指针会向另一侧偏。',
      '⚠ 大电容放电会打火，实验后要用电阻放电，别直接短接。',
    ],
    [
      '⚠ τ 由 R、C 共同决定，光看 C 或光看 R 都判断不了快慢。',
      '⚠ 5τ 只是「基本充满」，要更准就等 7τ（99.9%）。',
    ],
  ],
  conclusion: [
    'C = Q/U 只由电容器本身决定：1000 μF 的电容在 6 V 时 Q = 6.00 mC。',
    '充电 I 由 U/R 指数衰减到 0、U_C 指数升到 U；放电电流反向。',
    '放电放出的能量 = ½CU² = 18.0 mJ，全部在电阻上转为内能。',
    'τ = RC：本课默认 500 Ω × 1000 μF = **0.50 s**，5τ = 2.5 s 充满。',
  ],
  primaryIdle: [
    '▶ 演示：认器材、读 Q = CU',
    '▶ 演示：给电容器充电',
    '▶ 演示：让电容器放电',
    '▶ 演示：改 R、C 看 τ',
  ],
  primaryDone: [
    '↺ 再演示：Q = CU',
    '↺ 再演示：充电过程',
    '↺ 再演示：放电过程',
    '↺ 再演示：τ = RC',
  ],
}

const FOOT_FULL = `U = ${CC.U.toFixed(1)} V；R = 200 / 500 / 1000 Ω；C = 470 / 1000 / 2200 μF；τ = RC、Q = CU、W = ½CU²。`
const FOOT_COMPACT = 'τ = RC · Q = CU · W = ½CU²'
const TAB1 = '📊 实验演示'
const TAB2 = '🔧 自己动手'
const RIGHT_TIP = '人教版必修三 · 第十章 电容器的电容'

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

/* ==================== 布局 ==================== */
function cardBox(stage, ratio = 0.42, minW = 206) {
  const w = Math.max(minW, Math.min(stage.w * ratio, 250))
  return { x: stage.x1 - w, y: stage.top + 4, w, h: stage.h - 8 }
}

/* ==================== 状态推演 ==================== */
function stateOf(step, t, st) {
  const man = st.man || {}
  const rIdx = man.rIdx != null ? man.rIdx : CC.R_DEF
  const cIdx = man.cIdx != null ? man.cIdx : CC.C_DEF
  const R = CC.R_LIST[rIdx]
  const C = CC.C_LIST[cIdx]
  const tau = tauMs(R, C)
  if (step === 0) {
    const uShow = clamp((t - 1.4) / 3.2, 0, 1) * CC.U
    return { rIdx, cIdx, R, C, tau, u: uShow, i: 0, phase: 'idle', tms: 0 }
  }
  if (step === 3) {
    const cmp = man.cmp || 'C'
    return { rIdx, cIdx, R, C, tau, u: CC.U, i: 0, phase: 'idle', tms: 0, cmp }
  }
  const phase = step === 1 ? 'charge' : 'discharge'
  const tms = Math.min(t * 1000, 5 * tau)
  const s = stateAt({ phase, tms, tau, R, C })
  return { rIdx, cIdx, R, C, tau, tms, phase, ...s }
}

/* ==================== 顶部 / 旁白 ==================== */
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
    txt(ctx, sub, L.left + 26 + 62, L.top + 40, { color: 'rgba(198,218,240,0.72)', fs: 9.2, weight: 700 })
  }
}

function drawNarration(ctx, L, st) {
  const per = DUR[st.step]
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
  void per
}

/* ==================== ① 电容器与电容 ==================== */
function drawStage1(ctx, W, H, st, ui) {
  drawSpace(ctx, W, H)
  const L = efLayout(W, H)
  const stage = efStage(L, { top: 62, bot: 40 })
  const card = cardBox(stage, 0.4)
  const area = { x0: stage.x0, y0: stage.top, w: card.x - 12 - stage.x0, h: stage.h * 0.84 }

  drawTopHead(ctx, L, st, 'C = Q / U　·　电容由电容器本身决定，与 Q、U 无关')
  drawLegend(ctx, stage, [
    { text: '极板（+ / − 电荷）', color: CCF.pos },
    { text: '电介质', color: CCF.u },
  ])

  /* 电路（断开态，器材依次点亮） */
  const lit = clamp(TL0.ITEMS.filter((x) => st.t >= x).length, 0, 4)
  drawCcCircuit(ctx, area, { phase: 'idle', closed: false, uFrac: 0, flow: 0, labels: true, R: ui.R, Cmu: ui.C })

  const notes = [
    '电源：6 V 蓄电池（三格 2 V），给电容器提供稳定电压',
    '单刀双掷开关：掷到 1 充电（接电源）、掷到 2 放电（短接）',
    '电阻 R：限制充电电流，与 C 一起决定 τ = RC',
    '电容器 C：两块极板夹一层电介质，本身不导电',
  ]

  /* 右侧：Q = CU 表 + Q–U 直线 */
  const rows = [2, 4, 6].map((u) => [
    String(u),
    (ui.C * u / 1000).toFixed(2),
    String(ui.C),
  ])
  drawTable(ctx, card.x, card.y, card.w, ['U/V', 'Q/mC', 'C/μF'], rows, {
    accent: CCF.u, foot: `Q/U 恒为 ${ui.C} μF`,
  })
  const tableH = 22 + 15 * rows.length + 20
  const gx = card.x
  const gy = card.y + tableH + 6
  const gh = Math.min(148, card.y + card.h - gy)
  if (gh > 70) {
    drawGraph(ctx, gx, gy, card.w, gh, {
      title: 'Q – U（mC）', xLabel: 'U / V', yLabel: '',
      pts: [2, 4, 6].map((u) => ({ x: u, y: (ui.C * u) / 1000 })),
      xMax: 7, yMax: Math.max(2, (ui.C * 6) / 1000 * 1.15), accent: CCF.u,
      note: `斜率 = C = ${ui.C} μF`,
    })
  }

  /* 器材说明：随演示逐条点亮，排在曲线卡下方 */
  notes.forEach((n, i) => {
    if (i >= lit) return
    const ny = gy + gh + 26 + i * 19
    txt(ctx, `${i + 1}`, card.x + 10, ny, { color: CCF.u, fs: 8.6, weight: 900, font: MONO })
    const f2 = fitSize(ctx, n, card.w - 34, 8.5, 700)
    txt(ctx, n, card.x + 24, ny, { color: 'rgba(214,230,246,0.88)', fs: f2, weight: 700 })
  })
  drawNarration(ctx, L, st)
}

/* ==================== ②③ 充电 / 放电 ==================== */
function drawStageFlow(ctx, W, H, st, ui, isCharge) {
  drawSpace(ctx, W, H)
  const L = efLayout(W, H)
  const stage = efStage(L, { top: 62, bot: 40 })
  const card = cardBox(stage, 0.38)
  const area = { x0: stage.x0, y0: stage.top, w: card.x - 12 - stage.x0, h: stage.h * 0.72 }

  drawTopHead(ctx, L, st, isCharge ? 'I = (U − U_C)/R　·　U_C = U(1 − e^(−t/τ))' : 'I = −U_C/R　·　U_C = U₀e^(−t/τ)')
  drawLegend(ctx, stage, [
    { text: 'U_C（极板电压）', color: CCF.u },
    { text: 'I（回路电流）', color: CCF.i },
  ])

  const uFrac = clamp(ui.u / CC.U, 0, 1)
  const i0 = CC.U / ui.R
  const flow = Math.abs(ui.i) / i0
  drawCcCircuit(ctx, area, {
    phase: ui.phase, closed: true, uFrac, flow,
    labels: true, R: ui.R, Cmu: ui.C,
  })

  /* 读数药丸 */
  drawPill(ctx, area.x0 + area.w * 0.5, area.y0 + area.h * 0.5, `U_C = ${fmtU(ui.u)}　I = ${fmtI(ui.i)}`, { color: EFC.ink, fs: 9 })

  /* 底部两张曲线 */
  const chW = (stage.w - 24) / 2
  const chH = clamp(stage.h * 0.27, 80, 116)
  const chY = stage.bot - chH - 4
  const tMax = 5 * ui.tau
  const ptsU = []
  const ptsI = []
  const N = 44
  for (let k = 0; k <= N; k += 1) {
    const tms = (tMax * k) / N
    if (tms > ui.tms + 1e-6) break
    if (isCharge) {
      ptsU.push([tms, chargeU(tms, ui.tau)])
      ptsI.push([tms, (chargeI(tms, ui.tau, ui.R) * 1000)])
    } else {
      ptsU.push([tms, disU(tms, ui.tau)])
      ptsI.push([tms, (disI(tms, ui.tau, ui.R) * 1000)])
    }
  }
  drawTrace(ctx, stage.x0, chY, chW, chH, {
    title: isCharge ? 'U_C – t（充电）' : 'U_C – t（放电）', unit: 'V', color: CCF.u,
    pts: ptsU, tMax, yMax: CC.U * 1.06, curT: ui.tms,
    markers: [{ t: ui.tau, label: 'τ' }, { t: 2 * ui.tau, label: '2τ' }],
  })
  drawTrace(ctx, stage.x0 + chW + 24, chY, chW, chH, {
    title: isCharge ? 'I – t（充电）' : 'I – t（放电）', unit: 'mA', color: CCF.i,
    pts: ptsI.map(([t, v]) => [t, Math.abs(v)]), tMax, yMax: (CC.U / ui.R) * 1000 * 1.12, curT: ui.tms,
    markers: [{ t: ui.tau, label: 'τ' }, { t: 2 * ui.tau, label: '2τ' }],
  })

  /* 右侧：时间表 */
  const rows = [0.5, 1, 2, 5].map((k) => {
    const tms = k * ui.tau
    return [
      `${k}τ`,
      fmtU(isCharge ? chargeU(tms, ui.tau) : disU(tms, ui.tau)),
      fmtI(isCharge ? chargeI(tms, ui.tau, ui.R) : disI(tms, ui.tau, ui.R)),
    ]
  })
  drawTable(ctx, card.x, card.y, card.w, ['t', 'U_C', 'I'], rows, {
    accent: isCharge ? CCF.u : CCF.neg,
    foot: `τ = RC = ${fmtTau(ui.tau)}`,
  })
  const ny = card.y + 22 + 15 * rows.length + 28
  txt(ctx, isCharge ? `I₀ = U/R = ${fmtI(CC.U / ui.R)}` : `I₀ = −U₀/R = ${fmtI(-CC.U / ui.R)}`, card.x + 8, ny, {
    color: CCF.i, fs: 9, weight: 900, font: MONO,
  })
  txt(ctx, `Q = CU = ${fmtQ(ui.C * CC.U)}`, card.x + 8, ny + 17, { color: CCF.u, fs: 8.6, weight: 800, font: MONO })
  txt(ctx, `W = ½CU² = ${fmtE(0.5 * ui.C * 1e-6 * CC.U * CC.U)}`, card.x + 8, ny + 33, {
    color: EFC.green, fs: 8.6, weight: 800, font: MONO,
  })
  if (ui.settled) {
    drawBanner(ctx, stage.cx, area.y0 + area.h * 0.955, stage.w * 0.72, isCharge ? '5τ 到 99.3%：充电基本结束，电流计回零' : '5τ 后 U_C 只剩 0.7%：放电基本结束', {
      color: isCharge ? CCF.u : CCF.neg, fs: 9.4,
    })
  }
  if (ui.tms > 0) {
    drawPill(ctx, card.x + card.w / 2, ny + 62, `t = ${fmtTau(ui.tms)}　t/τ = ${(ui.tms / ui.tau).toFixed(1)}`, { color: EFC.ink, fs: 8.6 })
  }
  drawNarration(ctx, L, st)
}

/* ==================== ④ τ = RC ==================== */
function drawStage4(ctx, W, H, st, ui) {
  drawSpace(ctx, W, H)
  const L = efLayout(W, H)
  const stage = efStage(L, { top: 62, bot: 40 })
  const card = cardBox(stage, 0.36)
  const area = { x0: stage.x0, y0: stage.top, w: card.x - 12 - stage.x0, h: stage.h }

  drawTopHead(ctx, L, st, 'τ = R·C　·　1τ → 63.2%，5τ → 99.3%')
  drawLegend(ctx, stage, [
    { text: 'τ 小（快）', color: hexA(CCF.u, 0.55) },
    { text: 'τ 大（慢）', color: CCF.u },
  ])

  /* 三档曲线（同一张图叠画，逐档出现） */
  const shows = TL3.CURVES.filter((x) => st.t >= x).length
  const list = ui.cmp === 'C'
    ? CC.C_LIST.map((c, i) => ({ R: CC.R_LIST[CC.R_DEF], C: c, i }))
    : CC.R_LIST.map((r, i) => ({ R: r, C: CC.C_LIST[CC.C_DEF], i }))
  const tMax = Math.max(...list.map((it) => 5 * tauMs(it.R, it.C)))
  const gw = area.w * 0.92
  const gh = Math.min(area.h * 0.60, 246)
  const gx = area.x0 + (area.w - gw) / 2
  const gy = area.y0 + area.h * 0.13
  const iw = gw - 66
  const ih = gh - 46
  ctx.save()
  ctx.fillStyle = 'rgba(10,17,29,0.68)'
  rr(ctx, gx - 10, gy - 12, gw + 20, gh + 30, 10)
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,170,215,0.2)'
  ctx.stroke()
  ctx.restore()
  const X = (t) => gx + 44 + (Math.min(t, tMax) / tMax) * iw
  const Y = (v) => gy + 10 + ih - (v / (CC.U * 1.06)) * ih
  ctx.save()
  /* 网格 */
  ctx.strokeStyle = 'rgba(140,180,215,0.17)'
  ctx.lineWidth = 0.9
  for (let i2 = 1; i2 <= 4; i2 += 1) {
    const yy = gy + 10 + ih - (ih * i2) / 4
    ctx.beginPath()
    ctx.moveTo(gx + 44, yy)
    ctx.lineTo(gx + 44 + iw, yy)
    ctx.stroke()
  }
  for (let i2 = 1; i2 <= 4; i2 += 1) {
    const xx = gx + 44 + (iw * i2) / 4
    ctx.beginPath()
    ctx.moveTo(xx, gy + 8)
    ctx.lineTo(xx, gy + 10 + ih)
    ctx.stroke()
  }
  /* 轴 */
  ctx.strokeStyle = 'rgba(160,195,230,0.55)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(gx + 44, gy + 8)
  ctx.lineTo(gx + 44, gy + 10 + ih)
  ctx.lineTo(gx + 44 + iw, gy + 10 + ih)
  ctx.stroke()
  ctx.restore()
  txt(ctx, 'U_C / V', gx + 10, gy + 18, { color: 'rgba(170,195,220,0.75)', fs: 7.2, weight: 700, align: 'left', font: MONO })
  txt(ctx, '6', gx + 40, Y(CC.U) + 3, { color: 'rgba(170,195,220,0.6)', fs: 6.6, weight: 700, align: 'right', font: MONO })
  txt(ctx, '0', gx + 40, gy + 10 + ih, { color: 'rgba(170,195,220,0.6)', fs: 6.6, weight: 700, align: 'right', font: MONO })
  txt(ctx, `${(tMax / 1000).toFixed(1)} s`, gx + 44 + iw, gy + 10 + ih + 12, { color: 'rgba(170,195,220,0.6)', fs: 6.6, weight: 700, align: 'right', font: MONO })
  list.forEach((it, i) => {
    if (i >= shows) return
    const tau = tauMs(it.R, it.C)
    const pts = sampleU(tau, CC.U, { n: 60, span: 5 })
    const alpha = i === shows - 1 ? 1 : 0.5
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.beginPath()
    pts.forEach(([t, v], k) => {
      if (k === 0) ctx.moveTo(X(t), Y(v))
      else ctx.lineTo(X(t), Y(v))
    })
    ctx.strokeStyle = CCF.u
    ctx.lineWidth = i === shows - 1 ? 2.2 : 1.4
    ctx.stroke()
    ctx.restore()
    /* τ 竖虚线 + 标注（错开高度，避免相互压字） */
    const tx0 = X(tau)
    ctx.save()
    ctx.setLineDash([3, 3])
    ctx.strokeStyle = hexA(CCF.u, alpha * 0.5)
    ctx.lineWidth = 0.9
    ctx.beginPath()
    ctx.moveTo(tx0, gy + 8)
    ctx.lineTo(tx0, gy + 10 + ih)
    ctx.stroke()
    ctx.restore()
    txt(ctx, `τ = ${fmtTau(tau)}`, tx0 + 5, gy + 24 + i * 15, {
      color: hexA(CCF.u, Math.min(1, alpha + 0.25)), fs: 7.6, weight: 800, font: MONO,
    })
  })
  drawBanner(ctx, stage.cx, gy + gh + 44, stage.w * 0.74, ui.cmp === 'C'
    ? 'R 不变、只改 C：C 翻倍 τ 翻倍，曲线整体拉长'
    : 'C 不变、只改 R：R 变大 τ 变大，充电同样变慢', { color: CCF.u, fs: 9.4 })

  /* 右侧：τ 表 */
  const rows = list.map((it) => [
    ui.cmp === 'C' ? fmtC(it.C) : fmtR(it.R),
    fmtTau(tauMs(it.R, it.C)),
    fmtTau(5 * tauMs(it.R, it.C)),
  ])
  drawTable(ctx, card.x, card.y, card.w, [ui.cmp === 'C' ? 'C' : 'R', 'τ = RC', '5τ'], rows, {
    accent: CCF.u, highlight: shows - 1, foot: '1τ 63.2%　·　5τ 99.3%',
  })
  const ny = card.y + 22 + 15 * rows.length + 28
  txt(ctx, `Q = CU = ${fmtQ(ui.C * CC.U)}`, card.x + 8, ny, { color: CCF.u, fs: 9.2, weight: 900, font: MONO })
  txt(ctx, `W = ½CU² = ${fmtE(0.5 * ui.C * 1e-6 * CC.U * CC.U)}`, card.x + 8, ny + 17, { color: EFC.green, fs: 9.2, weight: 900, font: MONO })
  txt(ctx, 'C 是电容器本身的性质', card.x + 8, ny + 40, { color: 'rgba(198,218,240,0.75)', fs: 8, weight: 700 })
  txt(ctx, 'τ 只由 R、C 决定', card.x + 8, ny + 56, { color: 'rgba(198,218,240,0.75)', fs: 8, weight: 700 })
  drawNarration(ctx, L, st)
}

/* ==================== Tab2 实物台 ==================== */
const T2_ITEMS = [
  { key: 'src', name: '6 V 蓄电池', desc: '三格铅蓄电池（2 V×3）' },
  { key: 'sw', name: '单刀双掷开关', desc: 'NB 实拍底座 76×17 mm，刀臂绕中柱摆 1/中/2 三档' },
  { key: 'box', name: '电阻箱', desc: '200 / 500 / 1000 Ω' },
  { key: 'cap', name: '电解电容器', desc: '470 / 1000 / 2200 μF，25 V' },
  { key: 'galvo', name: '灵敏电流计', desc: '中央零点 ±50 mA' },
  { key: 'meter', name: '数字万用表', desc: '直流 20 V 档读 U_C' },
]

function drawT2(ctx, W, H, st) {
  drawSpace(ctx, W, H)
  const L = efLayout(W, H)
  const stage = efStage(L, { top: 54, bot: 30 })
  const g = efGeom(stage, { cw: 50, ch: 30 })
  drawBenchT2(ctx, g)

  const HINT = [
    '① 组装：按右侧顺序把 6 件器材摆到实验台上',
    '② 充放电：扳到 1 充电、扳到 2 放电，看电流计指针正反摆动',
    '③ 定量：换 R、换 C 各做一遍，记录 τ = RC',
  ]
  drawPill(ctx, 0, L.top + 32, HINT[Math.max(0, Math.min(2, st.stage - 1))], { color: EFC.ink, fs: 9.2 })

  const R = CC.R_LIST[st.rIdx]
  const C = CC.C_LIST[st.cIdx]
  const tau = tauMs(R, C)
  const uNow = st.phase === 'charge'
    ? chargeU(st.tms, tau)
    : st.phase === 'discharge' ? disU(st.tms, tau, st.u0) : st.u0
  const iNow = st.phase === 'charge'
    ? chargeI(st.tms, tau, R)
    : st.phase === 'discharge' ? disI(st.tms, tau, R, st.u0) : 0
  const frac = st.closed ? galvoFrac(iNow) : 0

  const inst = st.inst
  const AS = accumSolid(g)
  const SS = spdtSolid(g)
  const BS = resboxSolid(g)
  const CS = capSolid(g, C)
  const GS = galvoSolid(g)
  const MS = meterSolid(g)
  const P = (x, y) => [g.X(x), g.Y(y)]

  /* 导线（先画，压在器材下面） */
  if (inst.src && inst.sw) {
    // 电源 + → 沿电池右侧下到开关左端，再从底板后侧进公共端（红柱）
    drawRoute(ctx, [[AS.pos.x, AS.pos.y - 1], P(-14.35, 5.6), P(-14.35, -0.55), P(SS.com.x / g.s, -0.55), [SS.com.x, SS.com.y]], 'rgba(220,90,70,0.92)', { w: 1.9, round: 6 })
  }
  if (inst.sw && inst.box) {
    // 充电支路：开关右黑柱（掷点 ①）→ 绕到台面上沿 → 电阻箱左柱
    drawRoute(ctx, [[SS.t1.x, SS.t1.y], P(SS.t1.x / g.s, 3.3), P(BS.left.x / g.s, 3.3), [BS.left.x, BS.left.y - 3]], 'rgba(220,90,70,0.92)', { w: 1.9 })
  }
  if (inst.box && inst.cap) {
    drawRoute(ctx, [[BS.right.x, BS.right.y - 3], P(-1.6, 3.4), P(1.4, 3.4), [CS.pos.x, CS.pos.y + 2]], 'rgba(220,90,70,0.92)', { w: 1.9 })
  }
  if (inst.cap && inst.galvo) {
    drawRoute(ctx, [[CS.neg.x, CS.neg.y + 2], P(4.6, 0.0), P(9.0, 0.0), [GS.left.x - 2, GS.left.y]], 'rgba(70,110,180,0.92)', { w: 1.9 })
  }
  if (inst.galvo && inst.src) {
    drawRoute(ctx, [[GS.right.x + 2, GS.right.y], P(16.0, -1.2), P(-22.0, -1.2), P(-22.0, 6.4), [AS.neg.x, AS.neg.y - 1]], 'rgba(70,110,180,0.92)', { w: 1.9 })
    if (inst.sw) {
      // 放电支路：开关左黑柱（掷点 ②）直接落到「电流计 → 电源 −」这条干线上
      drawLead(ctx, SS.t2.x, SS.t2.y + 2, SS.t2.x, g.Y(-1.2), 'rgba(70,110,180,0.92)', { sag: 0, w: 1.9 })
      drawJunction(ctx, SS.t2.x, g.Y(-1.2), 'rgba(70,110,180,0.95)')
    }
  }
  if (inst.meter && inst.cap) {
    drawLead(ctx, MS.pos.x, MS.neg.y - 2, CS.pos.x + 10, CS.pos.y + 4, 'rgba(210,70,60,0.9)', { sag: 0.1, w: 1.6 })
    drawLead(ctx, MS.neg.x, MS.neg.y - 2, CS.neg.x + 16, CS.neg.y + 4, 'rgba(40,45,52,0.9)', { sag: 0.14, w: 1.6 })
  }

  /* 器材 */
  if (inst.src) drawAccum(ctx, g)
  if (inst.sw) drawSpdt(ctx, g, { pos: st.pos, closed: st.closed, label: '单刀双掷开关' })
  if (inst.box) drawResbox(ctx, g, { R, label: '电阻箱' })
  if (inst.cap) drawCap(ctx, g, { Cmu: C, label: `电解电容 ${fmtC(C)}` })
  if (inst.galvo) drawGalvo(ctx, g, { frac, label: '灵敏电流计' })
  if (inst.meter) drawMeter(ctx, g, { U: uNow, label: '数字万用表 20 V' })

  /* 阶段① 虚位 */
  if (st.stage === 1) {
    if (!inst.src) drawGhost(ctx, { x: AS.x0, y: AS.y0, w: AS.w, h: AS.h, label: '① 蓄电池' })
    if (!inst.sw) drawGhost(ctx, { x: SS.x0, y: SS.y0, w: SS.w, h: SS.h, label: '② 双掷开关' })
    if (!inst.box) drawGhost(ctx, { x: BS.x0, y: BS.y0, w: BS.w, h: BS.h, label: '③ 电阻箱', round: 5 })
    if (!inst.cap) {
      const S0 = capSolid(g, 1000)
      drawGhost(ctx, { x: S0.x0 - 4, y: S0.top - 4, w: S0.w + 8, h: S0.bh + 8, label: '④ 电容器', round: 4 })
    }
    if (!inst.galvo) drawGhost(ctx, { x: GS.ox, y: GS.oy, w: 248 * GS.k, h: 200 * GS.k, label: '⑤ 电流计', round: 8 })
    if (!inst.meter) drawGhost(ctx, { x: MS.x0, y: MS.y0, w: MS.w, h: MS.h, label: '⑥ 万用表', round: 5 })
  }

  /* 阶段②：曲线 + 读数（画在台面上方空白处） */
  if (st.stage >= 2 && st.phase !== 'idle') {
    const gw = Math.min(190, stage.w * 0.26)
    const gh = 78
    const gx = stage.x1 - gw - 8
    const gy = stage.top + 6
    const tMax = 5 * tau
    const ptsU = []
    const ptsI = []
    const N = 40
    const u0 = st.phase === 'charge' ? CC.U : st.u0
    for (let k = 0; k <= N; k += 1) {
      const tms = (tMax * k) / N
      if (tms > st.tms + 1e-6) break
      ptsU.push([tms, st.phase === 'charge' ? chargeU(tms, tau) : disU(tms, tau, st.u0)])
      ptsI.push([tms, Math.abs(st.phase === 'charge' ? chargeI(tms, tau, R) : disI(tms, tau, R, st.u0)) * 1000])
    }
    drawTrace(ctx, gx, gy, gw, gh, {
      title: 'U_C – t', unit: 'V', color: CCF.u, pts: ptsU, tMax, yMax: u0 * 1.06, curT: st.tms,
      markers: [{ t: tau, label: 'τ' }],
    })
    drawTrace(ctx, gx, gy + gh + 4, gw, gh, {
      title: '|I| – t', unit: 'mA', color: CCF.i, pts: ptsI, tMax, yMax: (CC.U / R) * 1000 * 1.12, curT: st.tms,
      markers: [{ t: tau, label: 'τ' }],
    })
  }

  /* 阶段③：τ 记录条 */
  if (st.stage >= 3 && st.records.length) {
    const bx = stage.x0 + 6
    const by = stage.bot - 22
    st.records.slice(-4).forEach((r, i) => {
      txt(ctx, `R=${fmtR(r.R)} C=${fmtC(r.C)} τ=${fmtTau(r.tau)}`, bx, by + i * 12, {
        color: 'rgba(210,228,244,0.9)', fs: 7.4, weight: 700, font: MONO,
      })
    })
  }

  /* 提示条 */
  if (st.stage === 1) {
    const cnt = T2_ITEMS.filter((it) => inst[it.key]).length
    drawPill(ctx, 0, stage.bot - 6, `已装 ${cnt}/6 件`, { color: cnt === 6 ? EFC.green : EFC.ink, fs: 8.8 })
  } else if (st.closed) {
    drawPill(ctx, 0, stage.bot - 6, `${st.phase === 'charge' ? '充电中' : '放电中'}　U_C = ${fmtU(uNow)}　I = ${fmtI(iNow)}`, {
      color: EFC.ink, fs: 8.8,
    })
  } else if (st.phase === 'idle') {
    drawPill(ctx, 0, stage.bot - 6, '点开关或按下方按钮扳到 1 充电、2 放电', { color: EFC.ink, fs: 8.8 })
  }
  return { uNow, iNow, frac, tau, settled: st.tms >= 5 * tau - 1e-9 }
}

/* ==================== 主组件 ==================== */
export default function CapacitorChargeScene() {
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
    inst: { src: false, sw: false, box: false, cap: false, galvo: false, meter: false },
    pos: 0,
    closed: false,
    phase: 'idle',
    tms: 0,
    u0: CC.U,
    rIdx: CC.R_DEF,
    cIdx: CC.C_DEF,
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
      if (st.tab === 2 && st.closed) {
        const tau = tauMs(CC.R_LIST[st.rIdx], CC.C_LIST[st.cIdx])
        st.tms = Math.min(st.tms + dt * 1000, 5 * tau)
        if (st.tms >= 5 * tau - 1e-6) st.closed = false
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
            if (st.step === 0) drawStage1(ctx, L.W, L.H, st, ui)
            else if (st.step === 1) drawStageFlow(ctx, L.W, L.H, st, ui, true)
            else if (st.step === 2) drawStageFlow(ctx, L.W, L.H, st, ui, false)
            else drawStage4(ctx, L.W, L.H, st, ui)
            const done = st.run && st.t >= DUR[st.step]
            if (done && !st.dinged) {
              st.dinged = true
              ding('ok')
            }
            key = `1|${st.step}|${Math.floor(st.t * 12)}|${st.run ? 1 : 0}|${ui.rIdx}|${ui.cIdx}|${(ui.tms || 0).toFixed(0)}|${ui.cmp || ''}`
          } else {
            const r = drawT2(ctx, L.W, L.H, st)
            key = `2|${st.stage}|${Object.values(st.inst).filter(Boolean).length}|${st.pos}|${st.closed ? 1 : 0}|${st.phase}|${Math.round(st.tms)}|${st.rIdx}|${st.cIdx}|${st.records.length}|${st.msg}`
            void r
          }
        } catch (e) {
          // 单帧画错不要拖死 rAF（本项目已两次踩过整页停摆）
          if (!st._err) {
            st._err = true
            console.warn('capacitorCharge render:', e)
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
      st.inst = { src: false, sw: false, box: false, cap: false, galvo: false, meter: false }
      st.pos = 0
      st.closed = false
      st.phase = 'idle'
      st.tms = 0
      st.u0 = CC.U
      st.rIdx = CC.R_DEF
      st.cIdx = CC.C_DEF
      st.records = []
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
  const ui = stateOf(step, st.t, st)

  function primaryFn() {
    const cur = S.current
    const d = DUR[cur.step]
    if (!cur.run || cur.t >= d) {
      cur.t = 0
      cur.run = true
      cur.dinged = false
      cur.man = null
    } else {
      cur.t = d
      cur.run = true
    }
    lastKey.current = ''
    bump((v) => v + 1)
  }

  const nextC = useCallback(() => {
    const cur = S.current
    const base = cur.man && cur.man.cIdx != null ? cur.man.cIdx : CC.C_DEF
    cur.man = { ...(cur.man || {}), cIdx: (base + 1) % CC.C_LIST.length }
    cur.run = false
    lastKey.current = ''
    ding('ok')
    bump((v) => v + 1)
  }, [])

  const nextR = useCallback(() => {
    const cur = S.current
    const base = cur.man && cur.man.rIdx != null ? cur.man.rIdx : CC.R_DEF
    cur.man = { ...(cur.man || {}), rIdx: (base + 1) % CC.R_LIST.length }
    cur.run = false
    lastKey.current = ''
    ding('ok')
    bump((v) => v + 1)
  }, [])

  const toggleCmp = useCallback(() => {
    const cur = S.current
    const base = (cur.man && cur.man.cmp) || 'C'
    cur.man = { ...(cur.man || {}), cmp: base === 'C' ? 'R' : 'C' }
    cur.t = 0
    cur.run = false
    lastKey.current = ''
    ding('ok')
    bump((v) => v + 1)
  }, [])

  /* ---------- Tab2 ---------- */
  function install(key) {
    const cur = S.current
    cur.inst[key] = !cur.inst[key]
    const nm = T2_ITEMS.find((x) => x.key === key).name
    cur.msg = cur.inst[key] ? `已装上「${nm}」` : `已取下「${nm}」`
    const cnt = Object.values(cur.inst).filter(Boolean).length
    if (cnt === T2_ITEMS.length && cur.stage === 1) {
      cur.stage = 2
      cur.msg = '器材齐了：点台面上的开关（或下方按钮）扳到 1 充电'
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
    cur.msg = n === 2 ? '点开关扳到 1 充电、2 放电，看指针与读数' : '换 R、换 C 各做一遍，记录 τ'
    lastKey.current = ''
    ding('ok')
    bump((v) => v + 1)
  }

  function flip(pos) {
    const cur = S.current
    const cnt = Object.values(cur.inst).filter(Boolean).length
    if (cnt < T2_ITEMS.length) {
      cur.msg = '器材还没装齐，先按顺序装好 6 件'
      ding('warn')
      lastKey.current = ''
      bump((v) => v + 1)
      return
    }
    cur.pos = pos
    cur.closed = true
    cur.phase = pos === 0 ? 'charge' : 'discharge'
    cur.tms = 0
    cur.u0 = pos === 0 ? CC.U : (cur.phase === 'discharge' ? cur.u0 : CC.U)
    if (pos === 1) {
      // 放电从当前极板电压起算
      const tau = tauMs(CC.R_LIST[cur.rIdx], CC.C_LIST[cur.cIdx])
      const uP = cur.u0
      cur.u0 = uP
      void tau
    }
    cur.msg = pos === 0 ? '充电：电流计指针正向偏一下，再回零' : '放电：电源断开，指针反向偏一下'
    ding('ok')
    lastKey.current = ''
    bump((v) => v + 1)
  }

  function resetSwitch() {
    const cur = S.current
    cur.closed = false
    cur.phase = 'idle'
    cur.tms = 0
    cur.u0 = CC.U
    cur.msg = '开关回到中位，电容器保持当前电荷（理想电容器不漏电）'
    lastKey.current = ''
    bump((v) => v + 1)
  }

  /* 直接点台面上的开关本体：中位 → ① 充电 → ② 放电 → 中位 循环 */
  function tapSwitch(e) {
    const canvas = canvasRef.current
    const cur = S.current
    if (!canvas || cur.tab !== 2) return
    if (Object.values(cur.inst).filter(Boolean).length < T2_ITEMS.length) return
    const rect = canvas.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const L = efLayout(rect.width, rect.height)
    const sx = (e.clientX - rect.left - rect.width / 2) / L.k
    const sy = (e.clientY - rect.top - rect.height / 2) / L.k
    const SS = spdtSolid(efGeom(efStage(L, { top: 54, bot: 30 }), { cw: 50, ch: 30 }))
    /* 命中区外扩 8%：手机上刀臂/底板都能点到 */
    const pad = SS.w * 0.08
    if (sx < SS.x0 - pad || sx > SS.x1 + pad || sy < SS.y0 - pad || sy > SS.y1 + pad) return
    if (!cur.closed) flip(0)
    else if (cur.pos === 0) flip(1)
    else resetSwitch()
  }

  function nextRC(which) {
    const cur = S.current
    if (which === 'R') cur.rIdx = (cur.rIdx + 1) % CC.R_LIST.length
    else cur.cIdx = (cur.cIdx + 1) % CC.C_LIST.length
    cur.closed = false
    cur.phase = 'idle'
    cur.tms = 0
    cur.u0 = CC.U
    cur.msg = which === 'R' ? `电阻箱换成 ${fmtR(CC.R_LIST[cur.rIdx])}` : `电容器换成 ${fmtC(CC.C_LIST[cur.cIdx])}`
    lastKey.current = ''
    ding('ok')
    bump((v) => v + 1)
  }

  function record() {
    const cur = S.current
    const R = CC.R_LIST[cur.rIdx]
    const C = CC.C_LIST[cur.cIdx]
    const tau = tauMs(R, C)
    cur.records = [...cur.records, { R, C, tau }].slice(-8)
    cur.msg = `已记录：R = ${fmtR(R)}、C = ${fmtC(C)} ⇒ τ = ${fmtTau(tau)}`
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
      ['电容 C', fmtC(ui.C), CCF.u, 'C'],
      ['Q/U', fmtC(ui.C), EFC.green, 'Q/U'],
      ['Q(6 V)', fmtQ(ui.C * CC.U), CCF.i, 'Q'],
    ]
  } else if (step === 1 || step === 2) {
    liveItems = [
      ['U_C', fmtU(ui.u), CCF.u, 'U_C'],
      ['I', fmtI(ui.i), CCF.i, 'I'],
      ['t/τ', `${(ui.tms / ui.tau).toFixed(1)}`, EFC.green, 't/τ'],
    ]
  } else {
    liveItems = [
      ['τ = RC', fmtTau(ui.tau), CCF.u, 'τ'],
      ['5τ', fmtTau(5 * ui.tau), CCF.i, '5τ'],
      ['Q = CU', fmtQ(ui.C * CC.U), EFC.green, 'Q'],
    ]
  }

  const footNote = compact ? FOOT_COMPACT : FOOT_FULL
  const title = '电容器的电容'
  const primaryLabel = !st.run ? LESSON.primaryIdle[step] : done ? LESSON.primaryDone[step] : '正在演示：请观察左侧画布…'

  const ctrlRow = (
    <div style={styles.ctrlRow}>
      {step === 0 && (
        <>
          <button type="button" data-ctrl="c" style={styles.ctrlBtn} onClick={nextC}>换电容（{fmtC(ui.C)}）</button>
        </>
      )}
      {(step === 1 || step === 2) && (
        <>
          <button type="button" data-ctrl="r" style={styles.ctrlBtn} onClick={nextR}>换 R（{fmtR(ui.R)}）</button>
          <button type="button" data-ctrl="c" style={styles.ctrlBtn} onClick={nextC}>换 C（{fmtC(ui.C)}）</button>
        </>
      )}
      {step === 3 && (
        <button type="button" data-ctrl="cmp" style={styles.ctrlBtn} onClick={toggleCmp}>
          换对比量（{ui.cmp === 'C' ? '只看 C' : '只看 R'}）
        </button>
      )}
    </div>
  )

  if (tab === 2) {
    const cnt = T2_ITEMS.filter((it) => st.inst[it.key]).length
    const R = CC.R_LIST[st.rIdx]
    const C = CC.C_LIST[st.cIdx]
    const tau = tauMs(R, C)
    const uNow = st.phase === 'charge'
      ? chargeU(st.tms, tau)
      : st.phase === 'discharge' ? disU(st.tms, tau, st.u0) : st.u0
    const iNow = st.phase === 'charge'
      ? chargeI(st.tms, tau, R)
      : st.phase === 'discharge' ? disI(st.tms, tau, R, st.u0) : 0
    const frac = st.closed ? galvoFrac(iNow) : 0
    return (
      <SceneShell title={title} tab={tab} onTabChange={changeTab} onReset={resetAll} tab1Label={TAB1} tab2Label={TAB2}>
        <div className="dm-diff" style={{ ...styles.workspace, ...(compact && portrait ? styles.workspaceStack : null) }}>
          <div className="dm-demo" style={{ ...styles.demoPane, ...(compact && portrait ? styles.demoPaneStack : null) }}>
            <div style={styles.canvasWrap}>
              <canvas
                ref={canvasRef}
                data-role="diy-canvas"
                style={{ ...styles.canvasAbs, touchAction: 'none' }}
                onPointerDown={tapSwitch}
                data-stage={st.stage}
                data-inst={cnt}
                data-switch={st.pos}
                data-phase={st.phase}
                data-u={f2(uNow)}
                data-needle={f2(frac)}
                data-tau={Math.round(tau)}
                data-rec={st.records.length}
              />
            </div>
          </div>

          <aside className="scene-side" data-mp-keep="1" style={{ ...styles.side, ...(compact ? styles.sideCompact : null) }}>
            <div style={styles.sideScroll}>
              <div style={styles.panelHead}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ ...styles.panelTitle, fontSize: compact ? 14.5 : 16.4, whiteSpace: 'nowrap' }}>🔧 自己动手</div>
                  <div style={{ ...styles.panelSub, fontSize: compact ? 10 : 12.5, whiteSpace: 'nowrap' }}>组装 → 充放电 → 记录 τ</div>
                </div>
                {!compact && <span style={styles.badge}>RC 回路</span>}
              </div>

              <div style={styles.stageRow}>
                {['① 组装', '② 充放电', '③ 记录 τ'].map((label, i) => (
                  <button
                    key={label}
                    type="button"
                    data-stage={i + 1}
                    style={{ ...styles.stageBtn, ...(st.stage === i + 1 ? styles.stageOn : null), ...(i + 1 > 1 && cnt < T2_ITEMS.length ? styles.disabled : null) }}
                    disabled={i + 1 > 1 && cnt < T2_ITEMS.length}
                    onClick={() => setStage(i + 1)}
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
                  <div style={styles.subTitle}>单刀双掷开关（点开关本体或按下面按钮）</div>
                  <div style={styles.ctrlRow}>
                    <button type="button" data-flip="0" style={{ ...styles.ctrlBtn, ...(st.pos === 0 && st.phase === 'charge' ? styles.ctrlOn : null) }} onClick={() => flip(0)}>
                      1 充电
                    </button>
                    <button type="button" data-flip="1" style={{ ...styles.ctrlBtn, ...(st.pos === 1 && st.phase === 'discharge' ? styles.ctrlOn : null) }} onClick={() => flip(1)}>
                      2 放电
                    </button>
                    <button type="button" data-act="open" style={styles.ctrlBtn} onClick={resetSwitch}>扳回中位</button>
                  </div>
                  <div style={styles.readout} data-role="live">
                    <div><span>极板电压　</span><b style={{ color: '#6A1B9A' }}>{fmtU(uNow)}</b></div>
                    <div><span>回路电流　</span><b style={{ color: '#B26A00' }}>{fmtI(iNow)}</b></div>
                    <div><span>电流计　</span><b style={{ color: Math.abs(frac) > 0.02 ? '#C62828' : '#2E7D32' }}>{(frac * 100).toFixed(0)}%</b></div>
                  </div>
                </>
              )}

              {st.stage >= 3 && (
                <>
                  <div style={styles.subTitle}>换器材（每换一次做一遍充放电）</div>
                  <div style={styles.ctrlRow}>
                    <button type="button" data-act="r" style={styles.ctrlBtn} onClick={() => nextRC('R')}>换 R（现 {fmtR(R)}）</button>
                    <button type="button" data-act="c" style={styles.ctrlBtn} onClick={() => nextRC('C')}>换 C（现 {fmtC(C)}）</button>
                  </div>
                  <div style={styles.readout}>
                    <div><span>τ = RC　</span><b style={{ color: '#6A1B9A' }}>{fmtTau(tau)}</b></div>
                    <div><span>5τ 充满　</span><b style={{ color: '#B26A00' }}>{fmtTau(5 * tau)}</b></div>
                    <div><span>Q = CU　</span><b style={{ color: '#2E7D32' }}>{fmtQ(C * CC.U)}</b></div>
                  </div>
                  <div style={styles.ctrlRow}>
                    <button type="button" data-act="record" style={{ ...styles.ctrlBtn, ...styles.ctrlGo }} onClick={record}>＋ 记录这一组</button>
                    <button type="button" data-act="clear" style={styles.ctrlBtn} onClick={clearRecords}>清空</button>
                  </div>
                  <div style={styles.recWrap}>
                    <table style={styles.recTable}>
                      <thead>
                        <tr>
                          <th style={styles.th}>#</th>
                          <th style={styles.th}>R</th>
                          <th style={styles.th}>C</th>
                          <th style={styles.th}>τ = RC</th>
                        </tr>
                      </thead>
                      <tbody>
                        {st.records.length === 0 && (
                          <tr><td style={styles.td} colSpan={4}>还没有记录：做一遍充放电，再点「记录」</td></tr>
                        )}
                        {st.records.map((r, i) => (
                          <tr key={i}>
                            <td style={styles.td}>{i + 1}</td>
                            <td style={styles.td}>{fmtR(r.R)}</td>
                            <td style={styles.td}>{fmtC(r.C)}</td>
                            <td style={styles.td}>{fmtTau(r.tau)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div style={styles.tipBox}>
                    <b>看结论</b>
                    <div>R 不变、C 变大 ⇒ τ 变大，**充放电都变慢**</div>
                    <div>C 不变、R 变大 ⇒ τ 同样变大</div>
                    <div>5τ 后 U_C 到 **99.3%**，就说「充满了」</div>
                  </div>
                </>
              )}

              <div style={styles.msgLine}>{st.msg || '按①顺序装器材；②里扳开关看指针；③里换 R、C 记录 τ'}</div>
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
              data-c={ui.C}
              data-r={ui.R}
              data-tau={Math.round(ui.tau)}
              data-u={ui.u != null ? f2(ui.u) : ''}
              data-i={ui.i != null ? (ui.i * 1000).toFixed(2) : ''}
              data-phase={ui.phase || ''}
            />
          </div>
        </div>

        <aside className="scene-side" data-mp-keep="1" style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
          <div style={styles.sideScroll}>
            <div style={styles.panelHead}>
              <div style={{ minWidth: 0 }}>
                <div style={{ ...styles.panelTitle, fontSize: compact ? 14.5 : 16.4, whiteSpace: 'nowrap' }}>{compact ? '电容器的电容' : '🔋 电容器的电容'}</div>
                <div style={{ ...styles.panelSub, fontSize: compact ? 10 : 12.5, whiteSpace: 'nowrap' }}>{compact ? 'C = Q/U · τ = RC' : RIGHT_TIP}</div>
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
            {st.man && <div style={styles.manualHint}>手动模式：已改 R / C / 对比量（点「▶ 演示」或切换步骤恢复自动）</div>}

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
                style={{ ...styles.primary, ...(compact ? { fontSize: 12.5, padding: '7px 10px' } : null), ...(running ? styles.busy : null) }}
                disabled={running}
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
/* 样式（与 ElectricPotentialScene / ElectricFieldLineScene 同一套） */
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
  recWrap: { border: '1px solid #E3ECF4', borderRadius: 10, overflow: 'auto', marginBottom: 8, maxHeight: 168 },
  recTable: { width: '100%', borderCollapse: 'collapse', fontSize: 11.4 },
  th: { background: '#F1F6FB', color: '#546E7A', fontWeight: 800, padding: '5px 4px', borderBottom: '1px solid #E3ECF4', whiteSpace: 'nowrap' },
  td: { padding: '4px', textAlign: 'center', color: '#37474F', borderBottom: '1px solid #F1F5F9', whiteSpace: 'nowrap', fontFamily: 'Consolas, monospace' },
  tipBox: { background: '#F1F8E9', border: '1px solid #DCEDC8', borderRadius: 10, padding: '9px 11px', fontSize: 12, lineHeight: 1.75, color: '#33691E', marginBottom: 8 },
  msgLine: { fontSize: 11.4, color: '#90A4AE', lineHeight: 1.6, marginTop: 4 },
}