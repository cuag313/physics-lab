/**
 * selfInductionRig.js — 「自感与互感」共享画法（电学第 18 项）
 *
 * 通用暗场底 / 卡片 / 表格 / 图形一律复用 electricFieldRig.js（与电场线、电势、电容器三课同一套配色），
 * 导线 / 虚位框 / 追踪小图复用 capacitorChargeRig.js（同一节课的同一批工具）。
 * 本文件只补这一课独有的画法：
 *   · Tab1：符号电路（电池 / 单刀开关 / 线圈 L（可插铁芯）/ 小灯泡 / 互感双线圈）
 *   · Tab2：1:1 实物台 —— 6 V 蓄电池（NB 实拍 accumulator_c）、单刀开关（NB 实拍 switch_c 底座
 *           + 矢量刀身）、小灯泡（NB 实拍 bulb_c + 矢量灯丝辉光）、自感线圈（NB 实拍 coil_c，
 *           4.6 × 9.52 cm，铁芯为矢量钢棒从线圈上口插入）、可拆变压器（NB 实拍 transformer_c，13 × 13 cm）
 *
 * 约定：
 *   ① 电压紫色 #B794F6、电流琥珀 #FFC14D、磁通青绿 #8FE3C8（与前三课同口径）；
 *   ② 实拍件首帧未解码完时用同轮廓矢量兜底（ready() 成立才贴图）；
 *   ③ 可动件（开关刀身、铁芯）一律矢量，绕真实转轴 / 沿真实轴向运动，不用「贴一张姿态图 + 压暗」冒充档位；
 *   ④ 导线落点统一走 xxxSolid(g) 返回的接线柱坐标，场景里不再自己算柱位。
 */

import {
  rr, txt, FONT, MONO, hexA, EFC, efLayout, efStage, efGeom,
  drawSpace, drawCard, drawPill, drawTable, drawGraph, drawBanner, drawLegend, drawHead, drawArrow,
} from './electricFieldRig.js'
import { drawLead, drawRoute, drawJunction, drawTrace, drawGhost } from './capacitorChargeRig.js'
import { symBattery, symSwitch, symBulb, symInductor } from '../render/symbols.js'

export {
  rr, txt, FONT, MONO, hexA, EFC, efLayout, efStage, efGeom,
  drawSpace, drawCard, drawPill, drawTable, drawGraph, drawBanner, drawLegend, drawHead, drawArrow,
  drawLead, drawRoute, drawJunction, drawTrace, drawGhost,
}

export const SIF = {
  pos: '#FF7A66',      // 正极 / 电流流出
  neg: '#5AA9F0',      // 负极
  u: '#B794F6',        // 电压 / 电动势
  i: '#FFC14D',        // 电流
  flux: '#8FE3C8',     // 磁通（青绿）
  core: '#9AA6B4',     // 铁芯（钢灰）
  wire: 'rgba(158,182,206,0.80)',
  wireOn: '#FFC14D',
  wireOff: 'rgba(122,142,164,0.44)',
  ink: '#E6F0FA',
  sub: 'rgba(198,218,240,0.72)',
}

const FIG_V = '20261225a'
const IMG = (name) => {
  if (typeof window === 'undefined' || typeof window.Image !== 'function') return null
  const im = new window.Image()
  im.decoding = 'async'
  im.src = `/physics-lab/assets/equipment/fig/${name}.png?v=${FIG_V}`
  return im
}
const ACCUM_IMG = IMG('accumulator_c')
const BULB_IMG = IMG('bulb_c')
const COIL_IMG = IMG('coil_c')
const TRANS_IMG = IMG('transformer_c')
const SWU_IMG = IMG('switch_uni_base')
/* NB 图集「2.单向开关」实测（244×98 裁图，已去掉刀身与刀座本身，只留银底板 + 黑/红柱 + 右边刀座）：
   刀座（左）x 50..74、刀座顶 y 15；右边刀座 x 160..177 由照片保留；刀轴 (62,34)；刀尖落点 = 右刀座顶 (168,15) */
const SWU = {
  ar: 244 / 98,
  hinge: { x: 35 / 244, y: 42 / 98 },      // 左黑接线柱（导线落点）
  hit: { x: 203 / 244, y: 47 / 98 },       // 右红接线柱（导线落点）
  piv: { x: 62 / 244, y: 34 / 98 },        // 刀轴（左刀座上的螺丝）
  jawTop: { x: 168 / 244, y: 20 / 98 },    // 刀尖落点（右刀座口的槽口）
  bracket: { x0: 50 / 244, x1: 74 / 244, y0: 15 / 98, y1: 60 / 98 },
}

const ready = (im) => !!im && im.complete && im.naturalWidth > 0

/* ==================================================================== */
/*  Tab2 布置（设计坐标 cm，1:1）                                        */
/* ==================================================================== */
export const T2B = { x0: -24, x1: 24, y0: -8.6, y1: 12.2 }

/**
 * 统一机位（cx/cy 为器材几何中心，w/h 为 1:1 实物尺寸）
 * —— 四个阶段共用同一张实验台：器材一旦装上就固定不动，换阶段只换接线，
 *    不再出现「换一步器材就跑位」的假分区。
 *    台面 x −24…24 cm、y −8.6…12.2 cm（深 20.8 cm、宽 48 cm）。
 */
export const SLOT = {
  acc: { cx: -18.4, cy: 5.0, w: 9.0, h: 9.26 },     // 6 V 蓄电池：机壳 90 × 92.6 mm
  sw: { cx: -9.6, cy: 1.2, w: 7.6, h: 5.31 },       // 单刀开关：底板 76 × 53 mm
  lampA: { cx: -3.0, cy: 9.2, w: 6.4, h: 3.03 },    // 小灯泡 A：底板 64 × 30 mm（NB bulb_c 256×121）
  lampB: { cx: 4.2, cy: 9.2, w: 6.4, h: 3.03 },     // 小灯泡 B（②并联支路 / ③与 L 并联 / ④副边灯）
  coil: { cx: 7.6, cy: 2.0, w: 4.6, h: 9.52 },      // 自感线圈：Ø46 × 95 mm（NB coil_c 115×238）
  trans: { cx: 17.0, cy: 5.0, w: 13.0, h: 13.0 },   // 可拆变压器：130 × 130 mm（NB transformer_c 256×256）
}

/** 台面上要装的 6 件（顺序即器材区顺序） */
export const T2_KEYS = ['acc', 'sw', 'lampA', 'lampB', 'coil', 'trans']
/** 各阶段都摆同一批器材；区别只在接线 */
export const STAGE_SLOTS = { 1: T2_KEYS, 2: T2_KEYS, 3: T2_KEYS, 4: T2_KEYS }

/* ==================================================================== */
/*  实验台                                                              */
/* ==================================================================== */
export function drawBench(ctx, g) {
  const x0 = g.X(T2B.x0)
  const x1 = g.X(T2B.x1)
  const yTop = g.Y(T2B.y1)
  const yBot = g.Y(T2B.y0)
  ctx.save()
  const grad = ctx.createLinearGradient(0, yTop, 0, yBot)
  grad.addColorStop(0, 'rgba(58,43,31,0.96)')
  grad.addColorStop(0.52, 'rgba(41,30,21,0.96)')
  grad.addColorStop(1, 'rgba(24,18,13,0.97)')
  ctx.fillStyle = grad
  rr(ctx, x0, yTop, x1 - x0, yBot - yTop, 12)
  ctx.fill()
  ctx.strokeStyle = 'rgba(216,178,106,0.22)'
  ctx.lineWidth = 1.4
  rr(ctx, x0, yTop, x1 - x0, yBot - yTop, 12)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,220,170,0.045)'
  ctx.lineWidth = 0.8
  for (let i = 0; i < 8; i += 1) {
    const y = yTop + 14 + i * ((yBot - yTop - 28) / 7)
    ctx.beginPath()
    ctx.moveTo(x0 + 14, y)
    ctx.bezierCurveTo(g.X(-8), y + 3, g.X(9), y - 3, x1 - 14, y + 1)
    ctx.stroke()
  }
  ctx.fillStyle = 'rgba(0,0,0,0.22)'
  ctx.fillRect(x0 + 6, yTop + 2, x1 - x0 - 12, 5)
  ctx.restore()
}

/* ==================================================================== */
/*  6 V 蓄电池（NB 实拍 accumulator_c，柱位按 175×180 照片实测回推）      */
/* ==================================================================== */
export function accumSolid(g, slot = SLOT.acc) {
  const w = slot.w * g.s
  const h = slot.h * g.s
  const x = g.X(slot.cx - slot.w / 2)
  const y = g.Y(slot.cy + slot.h / 2)
  return {
    x, y, w, h, x0: x, x1: x + w, y0: y, y1: y + h, cx: x + w / 2,
    neg: { x: x + w * 0.273, y: y + h * 0.058 },
    pos: { x: x + w * 0.707, y: y + h * 0.058 },
  }
}

export function drawAccum(ctx, g, { label = '6 V 蓄电池', slot = SLOT.acc } = {}) {
  const A = accumSolid(g, slot)
  ctx.save()
  if (ready(ACCUM_IMG)) {
    ctx.drawImage(ACCUM_IMG, A.x, A.y, A.w, A.h)
  } else {
    const body = ctx.createLinearGradient(A.x, A.y, A.x + A.w, A.y + A.h)
    body.addColorStop(0, '#3A5FA8')
    body.addColorStop(0.5, '#4C74C4')
    body.addColorStop(1, '#2C4A86')
    ctx.fillStyle = body
    rr(ctx, A.x, A.y + A.h * 0.1, A.w, A.h * 0.9, 3)
    ctx.fill()
    for (const p of [A.neg, A.pos]) {
      ctx.beginPath()
      ctx.arc(p.x, p.y + A.h * 0.05, Math.max(1.6, A.w * 0.075), 0, Math.PI * 2)
      ctx.fillStyle = '#C9CED3'
      ctx.fill()
    }
  }
  ctx.restore()
  if (label) {
    txt(ctx, label, (A.x0 + A.x1) / 2, A.y1 - 9, { color: 'rgba(255,255,255,0.88)', fs: 7.2, weight: 800, align: 'center' })
  }
}

/* ==================================================================== */
/*  小灯泡（NB 实拍 bulb_c 256×121，柱位 (38,74)/(213,74) 实测）          */
/* ==================================================================== */
export function lampSolid(g, slot) {
  const w = slot.w * g.s
  const h = slot.h * g.s
  const x = g.X(slot.cx - slot.w / 2)
  const y = g.Y(slot.cy + slot.h / 2)
  return {
    x, y, w, h, x0: x, x1: x + w, y0: y, y1: y + h, cx: x + w / 2,
    a: { x: x + w * (38 / 256), y: y + h * (74 / 121) },
    b: { x: x + w * (213 / 256), y: y + h * (74 / 121) },
    glass: { x: x + w * 0.5, y: y + h * 0.345 },
  }
}

export function drawLamp(ctx, g, slot, { bright = 0, label = '', labelSide = 'below' } = {}) {
  const L = lampSolid(g, slot)
  const b = Math.max(0, Math.min(1.6, bright))
  ctx.save()
  /* 辉光：亮度越高，暖光越强、半径越大（断电自感闪亮时 1.6 倍） */
  if (b > 0.02) {
    const R = L.w * (0.52 + 0.34 * b)
    const gl = ctx.createRadialGradient(L.glass.x, L.glass.y, L.w * 0.05, L.glass.x, L.glass.y, R)
    gl.addColorStop(0, `rgba(255,236,170,${0.55 * Math.min(1, b)})`)
    gl.addColorStop(0.28, `rgba(255,214,120,${0.26 * Math.min(1, b)})`)
    gl.addColorStop(1, 'rgba(255,196,90,0)')
    ctx.fillStyle = gl
    ctx.beginPath()
    ctx.arc(L.glass.x, L.glass.y, R, 0, Math.PI * 2)
    ctx.fill()
  }
  if (ready(BULB_IMG)) {
    ctx.drawImage(BULB_IMG, L.x, L.y, L.w, L.h)
  } else {
    ctx.fillStyle = 'rgba(210,226,238,0.85)'
    rr(ctx, L.x, L.y + L.h * 0.55, L.w, L.h * 0.4, 2)
    ctx.fill()
    ctx.beginPath()
    ctx.arc(L.glass.x, L.glass.y, L.w * 0.2, 0, Math.PI * 2)
    ctx.fillStyle = `rgba(255,240,200,${0.3 + 0.6 * Math.min(1, b)})`
    ctx.fill()
  }
  /* 灯丝发光：在玻璃泡中心叠一小团高光（照片里的灯丝是暗的） */
  if (b > 0.06) {
    const r0 = L.w * 0.17
    const core = ctx.createRadialGradient(L.glass.x, L.glass.y, 0, L.glass.x, L.glass.y, r0)
    core.addColorStop(0, `rgba(255,255,238,${0.92 * Math.min(1, b)})`)
    core.addColorStop(0.55, `rgba(255,226,150,${0.5 * Math.min(1, b)})`)
    core.addColorStop(1, 'rgba(255,210,120,0)')
    ctx.fillStyle = core
    ctx.beginPath()
    ctx.arc(L.glass.x, L.glass.y, r0, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
  if (label) {
    /* 默认写在灯座正下方居中；labelSide='left' 改为右对齐贴灯座左沿（右侧接着画电阻块/线圈法兰时用） */
    txt(ctx, label, labelSide === 'left' ? L.x - 5 : L.cx, L.y1 + 30, {
      color: hexA('#C8D3DE', 0.8), fs: 7.2, weight: 800, align: labelSide === 'left' ? 'right' : 'center',
    })
  }
}

/* ==================================================================== */
/*  单刀开关（NB「2.单向开关」实拍底座 + 矢量刀身绕左刀座转）              */
/*  照片里那把斜抬着的刀身不用（贴死一张姿态图就画不出闭合态），           */
/*  只保留不动的部分：银底板、黑/红接线柱、右侧刀座；                         */
/*  刀身按照片比例重画：薄钢片 + 刀尖一头的黑胶木柄，绕刀轴摆。             */
/* ==================================================================== */
export function swSolid(g, slot = SLOT.sw) {
  const w = slot.w * g.s
  const ih = w / SWU.ar
  const x = g.X(slot.cx - slot.w / 2)
  const yTop = g.Y(slot.cy + slot.h / 2)
  const yBot = yTop + slot.h * g.s
  const y = yBot - ih
  const PX = (f) => x + w * f
  const PY = (f) => y + ih * f
  return {
    x, y, w, h: ih, x0: x, x1: x + w, y0: y, y1: yBot, cx: x + w / 2,
    /* 接线柱（导线落点）/ 刀轴 / 刀尖落点 */
    hinge: { x: PX(SWU.hinge.x), y: PY(SWU.hinge.y) },
    hit: { x: PX(SWU.hit.x), y: PY(SWU.hit.y) },
    piv: { x: PX(SWU.piv.x), y: PY(SWU.piv.y) },
    jawTop: { x: PX(SWU.jawTop.x), y: PY(SWU.jawTop.y) },
    bracket: { x0: PX(SWU.bracket.x0), x1: PX(SWU.bracket.x1), y0: PY(SWU.bracket.y0), y1: PY(SWU.bracket.y1) },
  }
}

export function drawSwitch(ctx, g, { closed = false, label = '单刀开关', slot = SLOT.sw } = {}) {
  const S = swSolid(g, slot)
  ctx.save()
  /* ---- 底座实拍件（NB 原图：银底板 + 黑/红接线柱 + 左右刀座，刀身已抹掉）---- */
  if (ready(SWU_IMG)) {
    ctx.drawImage(SWU_IMG, S.x, S.y, S.w, S.h)
  } else {
    /* 首帧兜底：同轮廓矢量底座 */
    const bg = ctx.createLinearGradient(0, S.y + S.h * 0.62, 0, S.y1)
    bg.addColorStop(0, '#EEF1F4')
    bg.addColorStop(0.5, '#C9D1D9')
    bg.addColorStop(1, '#8B949D')
    ctx.fillStyle = bg
    rr(ctx, S.x0, S.y + S.h * 0.612, S.w, S.h * 0.388, Math.max(2, S.h * 0.035))
    ctx.fill()
    for (const [fx, fill] of [[0.145, '#23272B'], [0.832, '#8E2410']]) {
      ctx.beginPath()
      ctx.arc(S.x0 + S.w * fx, S.y + S.h * 0.52, Math.max(2.2, S.h * 0.1), 0, Math.PI * 2)
      ctx.fillStyle = fill
      ctx.fill()
    }
    for (const [fx, fw] of [[0.235, 0.075], [0.665, 0.062]]) {
      const jg = ctx.createLinearGradient(S.x0 + S.w * fx, 0, S.x0 + S.w * (fx + fw), 0)
      jg.addColorStop(0, '#9AA3AC')
      jg.addColorStop(0.45, '#F2F5F8')
      jg.addColorStop(1, '#AAB3BC')
      ctx.fillStyle = jg
      rr(ctx, S.x0 + S.w * fx, S.y + S.h * 0.18, S.w * fw, S.h * 0.43, S.w * 0.03)
      ctx.fill()
    }
  }
  ctx.restore()

  /* ---- 刀身：照片比例 118/244 长、12/244 厚，黑胶木柄 50×48 在刀尖 ---- */
  const H = S.piv
  const gray = S.w * (118 / 244)
  const th = Math.max(2.2, S.w * (12 / 244))
  const hl = S.w * (50 / 244)
  const hw = S.w * (48 / 244)
  const angClosed = Math.atan2(S.jawTop.y - H.y, S.jawTop.x - H.x)
  const ang = closed ? angClosed : angClosed - 0.42
  ctx.save()
  ctx.translate(H.x, H.y)
  ctx.rotate(ang)
  /* 投在底板上的影子 */
  ctx.fillStyle = 'rgba(0,0,0,0.22)'
  rr(ctx, th * 0.4, th * 0.55, gray, th * 0.9, th * 0.45)
  ctx.fill()
  /* 钢刀身：根部粗、梢部略窄（照片 12 → 9） */
  const mg = ctx.createLinearGradient(0, -th / 2, 0, th / 2)
  mg.addColorStop(0, '#EDF2F6')
  mg.addColorStop(0.3, '#CBD4DC')
  mg.addColorStop(0.72, '#A3ADB7')
  mg.addColorStop(1, '#828D97')
  ctx.fillStyle = mg
  ctx.beginPath()
  ctx.moveTo(-th * 0.45, -th * 0.42)
  ctx.lineTo(gray, -th * 0.33)
  ctx.lineTo(gray, th * 0.33)
  ctx.lineTo(-th * 0.45, th * 0.42)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = 'rgba(70,80,92,0.5)'
  ctx.lineWidth = Math.max(0.5, th * 0.09)
  ctx.stroke()
  /* 刀轴圆头（照片里刀根露在刀座左侧的一小段） */
  ctx.beginPath()
  ctx.arc(-th * 0.15, 0, th * 0.68, 0, Math.PI * 2)
  ctx.fillStyle = '#B9C2CB'
  ctx.fill()
  /* 黑胶木柄：压在刀尖这一头，块头比刀身厚得多（照片 48/12 ≈ 4 倍） */
  const hg = ctx.createLinearGradient(0, -hw / 2, 0, hw / 2)
  hg.addColorStop(0, '#454A50')
  hg.addColorStop(0.3, '#262A2E')
  hg.addColorStop(0.72, '#16191C')
  hg.addColorStop(1, '#0C0E10')
  ctx.fillStyle = hg
  rr(ctx, gray - hl * 0.22, -hw / 2, hl, hw, hw * 0.26)
  ctx.fill()
  ctx.strokeStyle = 'rgba(0,0,0,0.55)'
  ctx.lineWidth = 0.7
  ctx.stroke()
  ctx.fillStyle = 'rgba(255,255,255,0.12)'
  rr(ctx, gray - hl * 0.1, -hw * 0.28, Math.max(1.4, hl * 0.42), Math.max(0.5, hw * 0.13), hw * 0.07)
  ctx.fill()
  ctx.restore()

  /* ---- 刀轴螺丝 ---- */
  const pr = Math.max(1.6, S.w * 0.052)
  ctx.beginPath()
  ctx.arc(H.x, H.y, pr, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(226,232,239,0.96)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(66,76,88,0.9)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(H.x, H.y, pr * 0.42, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(120,132,146,0.9)'
  ctx.fill()

  if (label) {
    /* 标签压在底边导线上时带一层暗底，不糊线 */
    const fs = 7.2
    ctx.save()
    ctx.font = `800 ${fs}px sans-serif`
    const tw = ctx.measureText(label).width + 10
    ctx.fillStyle = 'rgba(9,14,21,0.86)'
    rr(ctx, S.cx - tw / 2, S.y1 + 4, tw, fs + 6, (fs + 6) / 2)
    ctx.fill()
    ctx.strokeStyle = 'rgba(150,180,205,0.28)'
    ctx.lineWidth = 0.7
    ctx.stroke()
    ctx.restore()
    txt(ctx, label, S.cx, S.y1 + 13.4, { color: hexA('#D6E1EB', 0.9), fs, weight: 800, align: 'center' })
  }
}

/* ==================================================================== */
/*  自感线圈（NB 实拍 coil_c 115×238 = Ø46 × 95 mm，铁芯矢量插入）        */
/* ==================================================================== */
export function coilSolid(g, slot = SLOT.coil) {
  const w = slot.w * g.s
  const h = slot.h * g.s
  const x = g.X(slot.cx - slot.w / 2)
  const y = g.Y(slot.cy + slot.h / 2)
  return {
    x, y, w, h, x0: x, x1: x + w, y0: y, y1: y + h, cx: x + w / 2,
    /* 两端接线柱：(黑) 0.165/0.042、(红) 0.845/0.038（115×238 照片实测） */
    a: { x: x + w * 0.165, y: y + h * 0.042 },
    b: { x: x + w * 0.845, y: y + h * 0.038 },
    flangeY: y + h * 0.155,      // 上端法兰（铁芯从这里插进去）
    coreW: w * 0.42,
  }
}

export function drawCoil(ctx, g, { core = 0, flux = 0, label = '自感线圈 L', slot = SLOT.coil } = {}) {
  const C = coilSolid(g, slot)
  /* 铁芯（矢量钢棒）：core=1 插到底（只露 3.4 cm 的头）；core=0 平放在线圈前面的台面上 */
  const c = Math.max(0, Math.min(1, core))
  const stub = C.h * 0.36 + (1 - c) * C.h * 0.47
  const rodW = C.coreW
  const rodTop = C.flangeY - stub
  const rodBot = C.flangeY
  const rg = ctx.createLinearGradient(C.cx - rodW / 2, 0, C.cx + rodW / 2, 0)
  rg.addColorStop(0, '#6E7A88')
  rg.addColorStop(0.36, '#C3CCD6')
  rg.addColorStop(0.62, '#8E99A6')
  rg.addColorStop(1, '#5A646F')
  if (c > 0.05) {
    ctx.save()
    ctx.fillStyle = rg
    rr(ctx, C.cx - rodW / 2, rodTop, rodW, Math.max(3, rodBot - rodTop), rodW * 0.22)
    ctx.fill()
    ctx.strokeStyle = 'rgba(30,38,46,0.55)'
    ctx.lineWidth = 0.8
    ctx.stroke()
    /* 棒顶椭圆高光，看得出是根实心铁棒 */
    if (stub > 6) {
      ctx.beginPath()
      ctx.ellipse(C.cx, rodTop + 1.6, rodW * 0.5, rodW * 0.14, 0, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(232,240,248,0.7)'
      ctx.fill()
    }
    /* 插到底时，法兰口压一道暗影，表示棒进入线圈 */
    ctx.beginPath()
    ctx.ellipse(C.cx, C.flangeY + 1.0, rodW * 0.56, rodW * 0.16, 0, 0, Math.PI)
    ctx.fillStyle = `rgba(8,12,18,${0.4 * c})`
    ctx.fill()
    ctx.restore()
  }

  /* 无铁芯时：钢棒平放在线圈前面的台面上（看得见「铁芯在一边」） */
  if (c <= 0.05) {
    const len = C.h * 0.46
    const rodH = Math.max(4, C.coreW * 0.42)
    const ry = g.Y(-4.6)
    const rx0 = C.cx - len / 2
    const hg = ctx.createLinearGradient(0, ry - rodH / 2, 0, ry + rodH / 2)
    hg.addColorStop(0, '#D8E0E8')
    hg.addColorStop(0.45, '#98A4B2')
    hg.addColorStop(1, '#5E6874')
    ctx.save()
    ctx.fillStyle = hg
    rr(ctx, rx0, ry - rodH / 2, len, rodH, rodH / 2)
    ctx.fill()
    ctx.strokeStyle = 'rgba(30,38,46,0.5)'
    ctx.lineWidth = 0.8
    ctx.stroke()
    ctx.restore()
    txt(ctx, '铁芯（未插入）', C.cx, ry + rodH / 2 + 9, { color: 'rgba(198,218,240,0.66)', fs: 7, weight: 800, align: 'center' })
  }

  ctx.save()
  if (ready(COIL_IMG)) {
    ctx.drawImage(COIL_IMG, C.x, C.y, C.w, C.h)
  } else {
    const body = ctx.createLinearGradient(C.x, 0, C.x + C.w, 0)
    body.addColorStop(0, '#8A5A2A')
    body.addColorStop(0.45, '#D79A54')
    body.addColorStop(1, '#7A4B22')
    ctx.fillStyle = body
    rr(ctx, C.x + C.w * 0.16, C.y + C.h * 0.16, C.w * 0.68, C.h * 0.8, 3)
    ctx.fill()
  }
  ctx.restore()

  /* 有电流时，线圈外壁透出一层琥珀暖光 */
  if (flux > 0.02) {
    ctx.save()
    ctx.globalAlpha = Math.min(0.5, flux * 0.5)
    const gl = ctx.createLinearGradient(C.x, 0, C.x + C.w, 0)
    gl.addColorStop(0, 'rgba(255,193,77,0)')
    gl.addColorStop(0.5, 'rgba(255,193,77,0.55)')
    gl.addColorStop(1, 'rgba(255,193,77,0)')
    ctx.fillStyle = gl
    rr(ctx, C.x + C.w * 0.12, C.y + C.h * 0.2, C.w * 0.76, C.h * 0.72, 4)
    ctx.fill()
    ctx.restore()
  }

  if (label) {
    txt(ctx, label, C.cx, C.y1 + 11, { color: hexA('#C8D3DE', 0.8), fs: 7.2, weight: 800, align: 'center' })
  }
}

/* ==================================================================== */
/*  可拆变压器（NB 实拍 transformer_c 256×256 = 130 × 130 mm）            */
/* ==================================================================== */
export function transSolid(g, slot = SLOT.trans) {
  const w = slot.w * g.s
  const h = slot.h * g.s
  const x = g.X(slot.cx - slot.w / 2)
  const y = g.Y(slot.cy + slot.h / 2)
  const P = (fx, fy) => ({ x: x + w * fx, y: y + h * fy })
  return {
    x, y, w, h, x0: x, x1: x + w, y0: y, y1: y + h, cx: x + w / 2,
    /* 原线圈（左、红柱 0 / 14）与副线圈（右、黑柱 0 / 4），柱位按照片实测 */
    p1: P(0.080, 0.500), p2: P(0.186, 0.500),
    s1: P(0.602, 0.500), s2: P(0.883, 0.500),
    /* 铁芯磁路（照片里两柱线圈底部 → 上轭，绕一圈） */
    loop: [P(0.19, 0.82), P(0.19, 0.36), P(0.80, 0.36), P(0.80, 0.82)],
  }
}

export function drawTransformer(ctx, g, { flux = 0, phase = 0, label = '可拆变压器', slot = SLOT.trans } = {}) {
  const T = transSolid(g, slot)
  ctx.save()
  if (ready(TRANS_IMG)) {
    ctx.drawImage(TRANS_IMG, T.x, T.y, T.w, T.h)
  } else {
    ctx.fillStyle = '#4A5560'
    rr(ctx, T.x + T.w * 0.16, T.y + T.h * 0.3, T.w * 0.68, T.h * 0.12, 2)
    ctx.fill()
    ctx.fillStyle = '#3F7A4A'
    rr(ctx, T.x + T.w * 0.2, T.y + T.h * 0.62, T.w * 0.22, T.h * 0.3, 3)
    ctx.fill()
    ctx.fillStyle = '#7A2A22'
    rr(ctx, T.x + T.w * 0.58, T.y + T.h * 0.62, T.w * 0.22, T.h * 0.3, 3)
    ctx.fill()
  }
  ctx.restore()

  /* 磁通：沿铁芯回路走的虚线流光（合闸/断电瞬间最强，然后衰减） */
  if (flux > 0.02) {
    ctx.save()
    const pts = T.loop
    let total = 0
    const seg = []
    for (let i = 0; i < pts.length - 1; i += 1) {
      const d = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y)
      seg.push({ a: pts[i], b: pts[i + 1], d })
      total += d
    }
    ctx.setLineDash([7, 7])
    ctx.lineDashOffset = -phase * 26
    ctx.strokeStyle = `rgba(143,227,200,${0.16 + 0.5 * Math.min(1, flux)})`
    ctx.lineWidth = Math.max(1.6, T.w * 0.016)
    ctx.beginPath()
    ctx.moveTo(pts[0].x, pts[0].y)
    for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y)
    ctx.stroke()
    ctx.restore()
  }

  if (label) {
    txt(ctx, label, T.cx, T.y1 + 11, { color: hexA('#C8D3DE', 0.8), fs: 7.2, weight: 800, align: 'center' })
  }
}

/* ==================================================================== */
/*  Tab1：符号电路的零件                                                 */
/* ==================================================================== */
const dot = (ctx, x, y, r, fill) => {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = fill
  ctx.fill()
}

/** 折线导线；on<1 时用暗色，on=1 时亮琥珀
 *  点可以是 [x,y] 也可以是端子对象 {x,y} —— 器件端子都是 {x,y}，
 *  混用时若不归一化，moveTo 会拿到 undefined → 第一段（端子到第一个拐点）整段丢失 */
export function wirePath(ctx, pts, { on = 0, w = 2.2, color = null } = {}) {
  if (!pts || pts.length < 2) return
  const q = pts.map((p) => (Array.isArray(p) ? p : [p.x, p.y]))
  const a = Math.max(0, Math.min(1, on))
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(q[0][0], q[0][1])
  for (let i = 1; i < q.length; i += 1) ctx.lineTo(q[i][0], q[i][1])
  ctx.strokeStyle = color || (a > 0.02 ? hexA(SIF.i, 0.35 + 0.6 * a) : SIF.wire)
  ctx.lineWidth = w
  ctx.stroke()
  if (a > 0.15) {
    ctx.strokeStyle = hexA('#FFF0C9', 0.22 * a)
    ctx.lineWidth = w * 2.6
    ctx.globalAlpha = 0.5
    ctx.stroke()
  }
  ctx.restore()
}

/** 沿折线跑的电流小箭头（phase 单位：秒，speed：cm/s 等效像素） */
export function flowDots(ctx, pts0, { phase = 0, gap = 26, r = 2.2, on = 1, color = SIF.i, arrow = true } = {}) {
  if (!pts0 || pts0.length < 2 || on <= 0.02) return
  const pts = pts0.map((p) => (Array.isArray(p) ? p : [p.x, p.y]))
  const seg = []
  let total = 0
  for (let i = 0; i < pts.length - 1; i += 1) {
    const d = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1])
    seg.push({ a: pts[i], b: pts[i + 1], d, s0: total })
    total += d
  }
  if (total < 6) return
  const n = Math.max(1, Math.floor(total / gap))
  ctx.save()
  ctx.fillStyle = hexA(color, 0.35 + 0.6 * Math.min(1, on))
  for (let k = 0; k < n; k += 1) {
    const s = ((phase * 46 + (k * total) / n) % total + total) % total
    const sg = seg.find((q) => s >= q.s0 && s <= q.s0 + q.d) || seg[seg.length - 1]
    const f = sg.d > 0 ? (s - sg.s0) / sg.d : 0
    const x = sg.a[0] + (sg.b[0] - sg.a[0]) * f
    const y = sg.a[1] + (sg.b[1] - sg.a[1]) * f
    if (arrow) {
      const ang = Math.atan2(sg.b[1] - sg.a[1], sg.b[0] - sg.a[0])
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(ang)
      ctx.beginPath()
      ctx.moveTo(r * 1.5, 0)
      ctx.lineTo(-r, r * 0.9)
      ctx.lineTo(-r, -r * 0.9)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
    } else {
      dot(ctx, x, y, r, hexA(color, 0.75 * Math.min(1, on)))
    }
  }
  ctx.restore()
}

/* ------------------------------------------------------------------ */
/*  暗场标准符号（一律走 src/lab/render/symbols.js 的人教版画法）        */
/*  口径：符号尺寸固定、不随画幅缩放；调用方按占位断开导线。            */
/* ------------------------------------------------------------------ */
const SYM_INK_ON = '#E4EEF8'
const SYM_INK_OFF = 'rgba(186,204,222,0.86)'

/** 电池组符号（竖直；上 + 下 −），(x,y) 为中心，占位 ±17 */
export function symBatteryV(ctx, x, y, { U = 6, label = true, on = 1, fs = 8.6 } = {}) {
  const a = 0.55 + 0.45 * Math.min(1, on)
  const k = 17 / 13.5                       // 标准符号半宽 13.5 → 占位 17
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(-Math.PI / 2)                  // 标准层画的是「沿水平导线」，转 90° 立起来，+ 在上
  symBattery(ctx, 0, 0, { n: 2, scale: k, ink: hexA(SYM_INK_ON, a), showPolarity: false })
  ctx.restore()
  if (label) {
    txt(ctx, '+', x + 15, y - 9, { color: hexA(SIF.pos, 0.95), fs: fs * 1.05, weight: 900, font: MONO })
    txt(ctx, '−', x + 15, y + 10, { color: hexA(SIF.neg, 0.95), fs: fs * 1.15, weight: 900, font: MONO })
    txt(ctx, `${U} V`, x - 15, y + 2, { color: SIF.sub, fs: fs * 0.95, weight: 800, align: 'right', font: MONO })
  }
}

/** 单刀开关符号（水平），(x,y) 为中心，span = 沿导线占位（默认 46 → 两端 ±23） */
export function symSwitchH(ctx, x, y, { closed = true, span = 46, label = '' } = {}) {
  const k = span / 2 / 19                   // 标准符号占位 19（half 16 + 引线 3）
  symSwitch(ctx, x, y, { closed, scale: k, ink: closed ? hexA(SIF.i, 0.95) : SYM_INK_OFF })
  if (label) txt(ctx, label, x, y - 13, { color: SIF.sub, fs: 8.2, weight: 800, align: 'center' })
}

/**
 * 线圈符号（竖直；半圆朝右鼓，人教版「线圈」画法：相邻半圆首尾相接）
 * y0 上端、y1 下端；铁芯 core>0 时在线圈内侧加一根钢棒（铁芯插在里面）
 */
export function symCoilV(ctx, x, y0, y1, { turns = 7, core = 0, on = 1, label = 'L', maxR = 8.5 } = {}) {
  const len = y1 - y0
  const n = Math.max(2, Math.round(turns))
  const step = len / n
  const r = Math.min(step / 2, maxR)         // ≤ step/2：相邻半圆相接，不叠成一团
  /* 铁芯：竖钢棒，画在半圆里侧（弧朝右，棒在弧内） */
  if (core > 0.02) {
    const rodW = Math.max(3.4, r * 0.62)
    const rx = x + r * 0.42 - rodW / 2
    const gd = ctx.createLinearGradient(rx, 0, rx + rodW, 0)
    gd.addColorStop(0, `rgba(96,108,122,${0.45 + 0.4 * core})`)
    gd.addColorStop(0.42, `rgba(196,206,216,${0.5 + 0.42 * core})`)
    gd.addColorStop(1, `rgba(84,94,106,${0.45 + 0.4 * core})`)
    ctx.save()
    ctx.fillStyle = gd
    rr(ctx, rx, y0 + 1, rodW, len - 2, rodW * 0.45)
    ctx.fill()
    ctx.restore()
  }
  ctx.save()
  ctx.strokeStyle = hexA(SIF.i, 0.52 + 0.48 * Math.min(1, on))
  ctx.lineWidth = 2.2
  ctx.lineCap = 'butt'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(x, y0)
  for (let i = 0; i < n; i += 1) {
    const cyy = y0 + step * (i + 0.5)
    ctx.lineTo(x, cyy - r)
    ctx.arc(x, cyy, r, -Math.PI / 2, Math.PI / 2)   // 右半圆
  }
  ctx.lineTo(x, y1)
  ctx.stroke()
  ctx.restore()
  if (label) txt(ctx, label, x + r + 4, y0 - 4, { color: hexA(SIF.i, 0.95), fs: 8.6, weight: 900, font: MONO })
}

/** 标准层电感符号（竖直）：占满 y0…y1，改用 symbols.js 的人教版 4 个半圆，
 *  相邻半圆首尾相接、弦线就是导线本身；core>0 时加一根铁芯线（插铁芯）。 */
export function symCoilStd(ctx, x, y0, y1, { on = 1, core = 0, loops = 4 } = {}) {
  const len = Math.abs(y1 - y0)
  const base = loops * 2 * 6.2                     // SIZE.inductor：r = 6.2
  const k = len / base
  const a = 0.52 + 0.48 * Math.min(1, Math.max(0, on))
  symInductor(ctx, x, (y0 + y1) / 2, {
    axis: 'v', scale: k, loops, core: core > 0.02, ink: hexA(SIF.i, a),
  })
}

/** 小灯泡符号（人教版：圆圈 + 叉丝 ⊗），(x,y) 圆心；r 为半径 */
export function symLamp(ctx, x, y, { bright = 0, r = 11, label = '' } = {}) {
  const b = Math.max(0, Math.min(1.6, bright))
  if (b > 0.02) {
    const gl = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * (2.1 + b * 1.5))
    gl.addColorStop(0, `rgba(255,236,170,${0.40 * Math.min(1, b)})`)
    gl.addColorStop(1, 'rgba(255,200,110,0)')
    ctx.save()
    ctx.fillStyle = gl
    ctx.beginPath()
    ctx.arc(x, y, r * (2.1 + b * 1.5), 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
  symBulb(ctx, x, y, {
    r,
    ink: b > 0.05 ? '#FFE082' : hexA(SYM_INK_ON, 0.92),
    fill: b > 0.05 ? `rgba(255,213,79,${(0.18 + 0.4 * Math.min(1, b)).toFixed(3)})` : 'rgba(8,16,28,0.9)',
  })
  if (label) txt(ctx, label, x, y + r + 11, { color: SIF.sub, fs: 8.2, weight: 800, align: 'center' })
}

/**
 * 互感双线圈（可拆变压器符号）：人教版画法 —— 中间铁芯两条平行竖线，
 * 左（原）右（副）各一串「首尾相接的半圆」，**两串半圆都朝里鼓、对着铁芯**，
 * 弦线在外侧，导线接在弦线上下两端；副线圈匝数多 → 半圆更密。
 * (cx,cy) 为铁芯中心；h 为线圈高度（放大前的逻辑尺寸）。
 * 返回 { dxL, dxR }：左右弦线到中心线的水平距离（调用方据此断线接线：x = cx ∓ dxL/R·scale）。
 */
export const TX_DX_L = 0.168
export const TX_DX_R = 0.140
export function symTransformerPair(ctx, cx, cy, { flux = 0, phase = 0, h = 60, n1 = 200, n2 = 400, label = true } = {}) {
  const y0 = cy - h / 2
  const y1 = cy + h / 2
  const gap = h * 0.055                                  // 铁芯两条线的半间距
  const t1 = 5
  const t2 = Math.max(t1 + 1, Math.min(11, Math.round((n2 / Math.max(1, n1)) * t1 * 0.7)))
  const r1 = h / (2 * t1)                                 // 首尾相接
  const r2 = h / (2 * t2)
  const dxL = gap + r1 + h * 0.012                        // 半圆最里侧刚碰到铁芯线外沿
  const dxR = gap + r2 + h * 0.012
  const lit = Math.min(1, Math.max(0.12, flux))

  /* 铁芯：两条平行竖线，上下各伸出一点点 */
  ctx.save()
  ctx.strokeStyle = `rgba(176,188,202,${0.42 + 0.5 * lit})`
  ctx.lineWidth = Math.max(1.2, h * 0.022)
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(cx - gap, y0 - h * 0.07)
  ctx.lineTo(cx - gap, y1 + h * 0.07)
  ctx.moveTo(cx + gap, y0 - h * 0.07)
  ctx.lineTo(cx + gap, y1 + h * 0.07)
  ctx.stroke()
  /* 磁通：铁芯缝里的细箭头（随 phase 反向） */
  if (flux > 0.03) {
    const dir = Math.sin(phase * 2.2) >= 0 ? 1 : -1
    for (let i = 0; i < 3; i += 1) {
      const yy = y0 + h * (0.22 + i * 0.28)
      ctx.globalAlpha = 0.3 + 0.55 * lit
      drawArrow(ctx, cx, yy + h * 0.045 * dir, cx, yy - h * 0.045 * dir, SIF.flux, Math.max(1, h * 0.014), { head: Math.max(2.4, h * 0.045) })
      ctx.globalAlpha = 1
    }
  }
  ctx.restore()

  /* 线圈：弦线在 x，半圆朝**铁芯**鼓（左串朝右、右串朝左）；相邻半圆首尾相接 */
  const coil = (x, inward, turns, r) => {
    const step = h / turns
    ctx.save()
    ctx.strokeStyle = hexA(SIF.i, 0.34 + 0.6 * lit)
    ctx.lineWidth = Math.max(1.6, h * 0.032)
    ctx.lineCap = 'butt'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(x, y0)
    for (let i = 0; i < turns; i += 1) {
      const cyy = y0 + step * (i + 0.5)
      ctx.lineTo(x, cyy - r)
      if (inward > 0) ctx.arc(x, cyy, r, -Math.PI / 2, Math.PI / 2, false)   // 右半圆
      else ctx.arc(x, cyy, r, -Math.PI / 2, Math.PI / 2, true)               // 左半圆
    }
    ctx.lineTo(x, y1)
    ctx.stroke()
    ctx.restore()
  }
  coil(cx - dxL, +1, t1, r1)
  coil(cx + dxR, -1, t2, r2)

  if (label) {
    txt(ctx, '原', cx - dxL - h * 0.045, cy, { color: SIF.sub, fs: Math.max(7, h * 0.115), weight: 800, align: 'right' })
    txt(ctx, '副', cx + dxR + h * 0.045, cy, { color: SIF.sub, fs: Math.max(7, h * 0.115), weight: 800, align: 'left' })
    txt(ctx, '铁芯', cx, y1 + h * 0.145, { color: 'rgba(176,188,202,0.78)', fs: Math.max(6.4, h * 0.092), weight: 700, align: 'center' })
  }
  return { dxL, dxR }
}

/** Tab2 场景里的接线柱小圆点（导线落点用，画在柱帽上） */
export function postMark(ctx, p, { r = 2.1, color = 'rgba(255,246,214,0.95)' } = {}) {
  ctx.save()
  ctx.beginPath()
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2)
  ctx.fillStyle = color
  ctx.fill()
  ctx.strokeStyle = 'rgba(20,28,38,0.55)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  ctx.restore()
}