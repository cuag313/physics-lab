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
const SW_IMG = IMG('switch_c')

const ready = (im) => !!im && im.complete && im.naturalWidth > 0

/* ==================================================================== */
/*  Tab2 布置（设计坐标 cm，1:1）                                        */
/* ==================================================================== */
export const T2B = { x0: -24, x1: 24, y0: -8.6, y1: 12.2 }

/** 各机位（cx/cy 为器材几何中心，w/h 为 1:1 实物尺寸） */
export const SLOT = {
  acc: { cx: -19.0, cy: 5.4, w: 9.0, h: 9.26 },     // 6 V 蓄电池：机壳 90 × 92.6 mm
  sw: { cx: -10.6, cy: 1.8, w: 7.6, h: 5.31 },      // 单刀开关：底板 76 × 53 mm
  lampA: { cx: -3.6, cy: 9.0, w: 6.4, h: 3.03 },    // 小灯泡 A：底板 64 × 30 mm（NB bulb_c 256×121）
  lampB: { cx: 4.0, cy: 9.0, w: 6.4, h: 3.03 },     // 小灯泡 B
  coil: { cx: 11.6, cy: 3.1, w: 4.6, h: 9.52 },     // 自感线圈：Ø46 × 95 mm（NB coil_c 115×238）
  coilLow: { cx: 0.4, cy: 3.2, w: 4.6, h: 9.52 },   // 断电自感：线圈挪到左中
  lampC: { cx: 8.8, cy: 3.4, w: 6.4, h: 3.03 },     // 断电自感：灯与线圈并联
  trans: { cx: 2.0, cy: 4.6, w: 13.0, h: 13.0 },    // 可拆变压器：130 × 130 mm（NB transformer_c 256×256）
  lampD: { cx: 17.4, cy: 8.4, w: 6.4, h: 3.03 },    // 互感：副边灯泡
}

/** 各阶段使用的机位（阶段①组装 = 全部虚位） */
export const STAGE_SLOTS = {
  1: ['acc', 'sw', 'lampA', 'lampB', 'coil'],
  2: ['acc', 'sw', 'lampA', 'lampB', 'coil'],
  3: ['acc', 'sw', 'coilLow', 'lampC'],
  4: ['acc', 'sw', 'trans', 'lampD'],
}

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

export function drawLamp(ctx, g, slot, { bright = 0, label = '' } = {}) {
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
    txt(ctx, label, L.cx, L.y1 + 11, { color: hexA('#C8D3DE', 0.8), fs: 7.2, weight: 800, align: 'center' })
  }
}

/* ==================================================================== */
/*  单刀开关（NB 实拍 switch_c 底座 226×158 + 矢量刀身绕左柱转）          */
/* ==================================================================== */
export function swSolid(g, slot = SLOT.sw) {
  const w = slot.w * g.s
  const h = slot.h * g.s
  const x = g.X(slot.cx - slot.w / 2)
  const y = g.Y(slot.cy + slot.h / 2)
  return {
    x, y, w, h, x0: x, x1: x + w, y0: y, y1: y + h, cx: x + w / 2,
    /* 左黑柱 = 转轴（刀座），右红柱 = 刀尖落点 */
    hinge: { x: x + w * (36 / 226), y: y + h * (124 / 158) },
    hit: { x: x + w * (200 / 226), y: y + h * (120 / 158) },
  }
}

export function drawSwitch(ctx, g, { closed = false, label = '单刀开关', slot = SLOT.sw } = {}) {
  const S = swSolid(g, slot)
  ctx.save()
  if (ready(SW_IMG)) {
    ctx.drawImage(SW_IMG, S.x, S.y, S.w, S.h)
  } else {
    const base = ctx.createLinearGradient(0, S.y + S.h * 0.45, 0, S.y + S.h)
    base.addColorStop(0, '#D3DAE2')
    base.addColorStop(1, '#8E979F')
    ctx.fillStyle = base
    rr(ctx, S.x, S.y + S.h * 0.45, S.w, S.h * 0.55, Math.max(2, S.h * 0.06))
    ctx.fill()
    for (const [p, fill] of [[S.hinge, '#2A2D31'], [S.hit, '#8E2410']]) {
      ctx.beginPath()
      ctx.arc(p.x, p.y, Math.max(2.2, S.h * 0.11), 0, Math.PI * 2)
      ctx.fillStyle = fill
      ctx.fill()
    }
  }
  ctx.restore()

  /* 刀身：绕左柱转，闭合时刀尖落到右柱，断开时抬起 44° */
  const L = Math.hypot(S.hit.x - S.hinge.x, S.hit.y - S.hinge.y) * 1.02
  const th = Math.max(3.2, S.h * 0.17)
  const ang = closed
    ? Math.atan2(S.hit.y - S.hinge.y, S.hit.x - S.hinge.x)
    : -0.78
  ctx.save()
  ctx.translate(S.hinge.x, S.hinge.y)
  ctx.rotate(ang)
  ctx.fillStyle = 'rgba(0,0,0,0.3)'
  rr(ctx, 1, -th * 0.4 + Math.max(1.2, th * 0.5), L, th * 0.9, th * 0.4)
  ctx.fill()
  const bg = ctx.createLinearGradient(0, -th * 0.5, 0, th * 0.5)
  bg.addColorStop(0, '#F4F6F9')
  bg.addColorStop(0.45, '#D3DAE2')
  bg.addColorStop(1, '#8C96A1')
  ctx.fillStyle = bg
  rr(ctx, 0, -th * 0.5, L, th, th * 0.48)
  ctx.fill()
  ctx.strokeStyle = 'rgba(74,84,96,0.6)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  /* 黑胶木握柄压在转轴这一头 */
  const hl = Math.max(th * 1.8, L * 0.26)
  const hw = th * 1.2
  const hg = ctx.createLinearGradient(0, -hw * 0.5, 0, hw * 0.5)
  hg.addColorStop(0, '#3B4046')
  hg.addColorStop(0.45, '#23262A')
  hg.addColorStop(1, '#14171A')
  ctx.fillStyle = hg
  rr(ctx, -th * 0.4, -hw * 0.5, hl, hw, hw * 0.4)
  ctx.fill()
  ctx.restore()

  /* 转轴压片 */
  ctx.beginPath()
  ctx.arc(S.hinge.x, S.hinge.y, Math.max(1.6, th * 0.42), 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(222,229,236,0.94)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(70,80,92,0.85)'
  ctx.lineWidth = 0.8
  ctx.stroke()

  if (label) {
    txt(ctx, label, S.cx, S.y1 + 11, { color: hexA('#C8D3DE', 0.8), fs: 7.2, weight: 800, align: 'center' })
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

/** 折线导线；on<1 时用暗色，on=1 时亮琥珀 */
export function wirePath(ctx, pts, { on = 0, w = 2.2, color = null } = {}) {
  if (!pts || pts.length < 2) return
  const a = Math.max(0, Math.min(1, on))
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(pts[0][0], pts[0][1])
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1])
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
export function flowDots(ctx, pts, { phase = 0, gap = 26, r = 2.2, on = 1, color = SIF.i, arrow = true } = {}) {
  if (!pts || pts.length < 2 || on <= 0.02) return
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

/** 电池符号（竖直；上 + 下 −），(x,y) 为中心 */
export function symBatteryV(ctx, x, y, { U = 6, label = true, on = 1, fs = 8.6 } = {}) {
  ctx.save()
  ctx.lineCap = 'round'
  ctx.strokeStyle = SIF.wire
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.moveTo(x, y - 17)
  ctx.lineTo(x, y - 7.5)
  ctx.moveTo(x, y + 7.5)
  ctx.lineTo(x, y + 17)
  ctx.stroke()
  ctx.strokeStyle = hexA(SIF.pos, 0.55 + 0.45 * on)
  ctx.lineWidth = 2.6
  ctx.beginPath()
  ctx.moveTo(x - 10, y - 7.5)
  ctx.lineTo(x + 10, y - 7.5)
  ctx.stroke()
  ctx.strokeStyle = hexA(SIF.neg, 0.55 + 0.45 * on)
  ctx.beginPath()
  ctx.moveTo(x - 5.4, y + 7.5)
  ctx.lineTo(x + 5.4, y + 7.5)
  ctx.stroke()
  ctx.restore()
  if (label) {
    txt(ctx, '+', x + 13, y - 7, { color: hexA(SIF.pos, 0.9), fs: fs * 0.9, weight: 900, font: MONO })
    txt(ctx, '−', x + 13, y + 8, { color: hexA(SIF.neg, 0.9), fs: fs, weight: 900, font: MONO })
    txt(ctx, `${U} V`, x - 14, y + 2, { color: SIF.sub, fs: fs * 0.9, weight: 800, align: 'right', font: MONO })
  }
}

/** 单刀开关符号（水平），(x,y) 为中心 */
export function symSwitchH(ctx, x, y, { closed = true, span = 30, label = '' } = {}) {
  const x0 = x - span / 2
  const x1 = x + span / 2
  ctx.save()
  ctx.strokeStyle = SIF.wire
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.moveTo(x0 - 8, y)
  ctx.lineTo(x0, y)
  ctx.moveTo(x1, y)
  ctx.lineTo(x1 + 8, y)
  ctx.stroke()
  dot(ctx, x0, y, 2.2, '#D8E2EC')
  dot(ctx, x1, y, 2.2, '#D8E2EC')
  ctx.strokeStyle = closed ? hexA(SIF.i, 0.95) : 'rgba(200,214,228,0.85)'
  ctx.lineWidth = 2.6
  ctx.beginPath()
  ctx.moveTo(x0, y)
  if (closed) ctx.lineTo(x1, y)
  else ctx.lineTo(x0 + span * 0.92 * Math.cos(-0.72), y + span * 0.92 * Math.sin(-0.72))
  ctx.stroke()
  ctx.restore()
  if (label) txt(ctx, label, x, y - 12, { color: SIF.sub, fs: 8.2, weight: 800, align: 'center' })
}

/** 线圈符号（竖直，弧朝右鼓起）；y0 上端、y1 下端 */
export function symCoilV(ctx, x, y0, y1, { turns = 7, core = 0, on = 1, label = 'L' } = {}) {
  const len = y1 - y0
  const step = len / turns
  const r = Math.min(step * 0.62, 7)
  /* 铁芯：竖棒，core=1 深灰、core=0 淡 */
  if (core > 0.02) {
    ctx.save()
    ctx.fillStyle = `rgba(154,166,180,${0.2 + 0.55 * core})`
    rr(ctx, x - 6, y0 - 6, 12, len + 12, 3)
    ctx.fill()
    ctx.strokeStyle = `rgba(60,72,86,${0.3 + 0.4 * core})`
    ctx.lineWidth = 0.9
    ctx.stroke()
    ctx.restore()
  }
  ctx.save()
  ctx.strokeStyle = hexA(SIF.i, 0.5 + 0.5 * Math.min(1, on))
  ctx.lineWidth = 2.1
  ctx.beginPath()
  for (let i = 0; i < turns; i += 1) {
    const cy = y0 + step * (i + 0.5)
    ctx.moveTo(x, cy - r)
    ctx.arc(x, cy, r, -Math.PI / 2, Math.PI / 2)
  }
  ctx.stroke()
  ctx.strokeStyle = SIF.wire
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.moveTo(x, y0 - 7)
  ctx.lineTo(x, y0)
  ctx.moveTo(x, y1)
  ctx.lineTo(x, y1 + 7)
  ctx.stroke()
  ctx.restore()
  if (label) txt(ctx, label, x + 11, y0 - 4, { color: hexA(SIF.i, 0.95), fs: 8.6, weight: 900, font: MONO })
}

/** 灯泡符号：(x,y) 圆心 */
export function symLamp(ctx, x, y, { bright = 0, r = 9, label = '' } = {}) {
  const b = Math.max(0, Math.min(1.6, bright))
  ctx.save()
  if (b > 0.02) {
    const gl = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * (2.0 + b * 1.6))
    gl.addColorStop(0, `rgba(255,236,170,${0.42 * Math.min(1, b)})`)
    gl.addColorStop(1, 'rgba(255,200,110,0)')
    ctx.fillStyle = gl
    ctx.beginPath()
    ctx.arc(x, y, r * (2.0 + b * 1.6), 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = `rgba(255,244,214,${0.10 + 0.70 * Math.min(1, b)})`
  ctx.fill()
  ctx.strokeStyle = b > 0.05 ? hexA(SIF.i, 0.95) : 'rgba(210,226,240,0.9)'
  ctx.lineWidth = 1.8
  ctx.stroke()
  /* 灯丝叉 */
  ctx.strokeStyle = b > 0.05 ? 'rgba(255,255,235,0.95)' : 'rgba(210,226,240,0.7)'
  ctx.lineWidth = 1.1
  ctx.beginPath()
  ctx.moveTo(x - r * 0.45, y + r * 0.5)
  ctx.lineTo(x - r * 0.45, y - r * 0.15)
  ctx.lineTo(x + r * 0.45, y - r * 0.15)
  ctx.lineTo(x + r * 0.45, y + r * 0.5)
  ctx.moveTo(x - r * 0.22, y - r * 0.15)
  ctx.lineTo(x - r * 0.22, y - r * 0.6)
  ctx.moveTo(x + r * 0.22, y - r * 0.15)
  ctx.lineTo(x + r * 0.22, y - r * 0.6)
  ctx.stroke()
  ctx.restore()
  if (label) txt(ctx, label, x, y + r + 11, { color: SIF.sub, fs: 8.2, weight: 800, align: 'center' })
}

/** 互感双线圈（变压器符号）：两只竖线圈夹一个铁芯，(cx,cy) 为铁芯中心 */
export function symTransformerPair(ctx, cx, cy, { flux = 0, phase = 0, h = 54, n1 = 200, n2 = 400 } = {}) {
  const y0 = cy - h / 2
  const y1 = cy + h / 2
  /* 铁芯：两条竖线 */
  ctx.save()
  ctx.strokeStyle = `rgba(154,166,180,${0.35 + 0.5 * Math.min(1, flux)})`
  ctx.lineWidth = 2.4
  ctx.beginPath()
  ctx.moveTo(cx - 4, y0 - 4)
  ctx.lineTo(cx - 4, y1 + 4)
  ctx.moveTo(cx + 4, y0 - 4)
  ctx.lineTo(cx + 4, y1 + 4)
  ctx.stroke()
  /* 磁通：铁芯里向上/向下的箭头 */
  if (flux > 0.03) {
    for (let i = 0; i < 4; i += 1) {
      const yy = y0 + 6 + i * ((h - 12) / 3)
      const dir = ((phase * 30 + i * 13) % 26) < 13 ? 1 : -1
      ctx.globalAlpha = 0.25 + 0.55 * Math.min(1, flux)
      drawArrow(ctx, cx, yy, cx, yy - 9 * dir, SIF.flux, 1.4, { head: 3.4 })
      ctx.globalAlpha = 1
    }
  }
  ctx.restore()
  /* 两只线圈：弧相对鼓起 */
  const coil = (x, dirn, n, lx, align) => {
    const turns = 6
    const step = h / turns
    const r = 6.4
    ctx.save()
    ctx.strokeStyle = hexA(SIF.i, 0.55 + 0.45 * Math.min(1, flux))
    ctx.lineWidth = 2.0
    ctx.beginPath()
    for (let i = 0; i < turns; i += 1) {
      const ccy = y0 + step * (i + 0.5)
      ctx.moveTo(x, ccy - r)
      ctx.arc(x, ccy, r, -Math.PI / 2, Math.PI / 2, dirn < 0)
    }
    ctx.stroke()
    ctx.restore()
    txt(ctx, `${n} 匝`, lx, y1 + 15, { color: SIF.sub, fs: 7.8, weight: 800, align, font: MONO })
  }
  coil(cx - 13, -1, n1, cx - 30, 'right')
  coil(cx + 13, 1, n2, cx + 30, 'left')
  txt(ctx, '原', cx - 24, cy, { color: SIF.sub, fs: 8.2, weight: 800, align: 'right' })
  txt(ctx, '副', cx + 24, cy, { color: SIF.sub, fs: 8.2, weight: 800, align: 'left' })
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