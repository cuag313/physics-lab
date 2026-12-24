/**
 * capacitorChargeRig.js — 「电容器的电容」共享画法（Tab1 暗场电路 / Tab2 1:1 实物台）
 *
 * 通用暗场底、卡片、药丸、表格、图、横幅一律复用 electricFieldRig.js（同一套配色与几何），
 * 本文件只补「电容器充放电」这一课独有的画法：
 *   · Tab1：标准符号电路（电源 / 单刀双掷开关 / 电阻 / 电容器 / 电流计）+ 极板电荷 + 电流箭头
 *           + I–t、U–t 追踪小图（含 τ、5τ 参考线）
 *   · Tab2：1:1 实物台 —— 6 V 蓄电池（NB 实拍 accumulator_c）、电阻箱（NB 实拍 resbox_c）、
 *           灵敏电流计（NB 实拍 ammeter6_c + 矢量盘针）、数字万用表（NB 实拍 multimeter_c）、
 *           单刀双掷开关（NB 无此件，按 64×40 mm 实物尺寸矢量写实）、电解电容器（470/1000/2200 μF，
 *           按 Ø10×20 / Ø12×20 / Ø16×25 mm 实物尺寸 1:1 矢量写实）
 *
 * 约定：
 *   ① 电压一律紫色（#B794F6）、电流一律琥珀（#FFC14D），与电场线 / 电势两课同口径；
 *   ② 实拍件首帧未解码完时用同轮廓矢量兜底（complete && naturalWidth 成立才贴图）；
 *   ③ 导线落点统一走 xxxSolid(g)，场景里不再自己算表柱坐标。
 */

import {
  rr, txt, FONT, MONO, hexA, EFC, efLayout, efStage, efGeom,
  drawSpace, drawCard, drawPill, drawTable, drawGraph, drawBanner, drawLegend, drawHead, drawArrow,
} from './electricFieldRig.js'
import { symResistor, symMeter, symSwitchSPDT, symBattery, symHalf } from '../render/symbols.js'
import { CC, fmtR, fmtC } from './capacitorChargeModel.js'

export {
  rr, txt, FONT, MONO, hexA, EFC, efLayout, efStage, efGeom,
  drawSpace, drawCard, drawPill, drawTable, drawGraph, drawBanner, drawLegend, drawHead, drawArrow,
}

export const CCF = {
  pos: '#FF7A66',       // 正极 / 正电荷
  neg: '#5AA9F0',       // 负极 / 负电荷
  u: '#B794F6',         // 电压曲线（紫）
  i: '#FFC14D',         // 电流曲线（琥珀）
  wire: 'rgba(150,175,200,0.78)',
  wireOn: '#2FA8FF',
  wireOff: 'rgba(120,140,160,0.42)',
  ink: '#E6F0FA',
  sub: 'rgba(198,218,240,0.72)',
}

const FIG_V = '20261224c'
const IMG = (name) => {
  if (typeof window === 'undefined' || typeof window.Image !== 'function') return null
  const im = new window.Image()
  im.decoding = 'async'
  im.src = `/physics-lab/assets/equipment/fig/${name}.png?v=${FIG_V}`
  return im
}
const ACCUM_IMG = IMG('accumulator_c')
const GALVO_IMG = IMG('ammeter6_c')
const RESBOX_IMG = IMG('resbox_c')
const MULTI_IMG = IMG('multimeter_c')
/* NB 图集「双向开关」实拍件：只取**底座**（银底板 + 三片刀座 + 三个接线柱，左黑/中红/右黑），
   原图顶部那把平放的刀片不用 —— 实物的刀臂是绕中柱摆动的，贴死一张平放图会让三个档位
   长得一模一样（也画不出中位）。刀臂改为矢量件，钢色/黑柄直接从照片取色。
   原 512×128 → 去刀片后 364×83。 */
const SW_IMG = IMG('switch_spdt_base')
const SW_AR = 364 / 83
/* 底座实拍件上的关键位（按 364×83 照片逐像素实测，比例 0.01 = 1%） */
const SW_P = {
  l: { x: 0.104, y: 0.506 },   // 左黑柱 = 掷点 ②（放电）接线柱
  c: { x: 0.434, y: 0.506 },   // 中红柱 = 公共端（接电源 +）
  r: { x: 0.929, y: 0.506 },   // 右黑柱 = 掷点 ①（充电）接线柱
  /* 三片刀座的顶（刀尖落点） */
  hl: { x: 0.188, y: 0.012 },
  hc: { x: 0.512, y: 0.012 },
  hr: { x: 0.845, y: 0.012 },
}

const ready = (im) => !!im && im.complete && im.naturalWidth > 0

/* ==================================================================== */
/*  Tab2 布置（设计坐标 cm，1:1）                                        */
/* ==================================================================== */
export const T2 = {
  bench: { x0: -23, x1: 23, y0: -9.6, y1: 11.2 },
  src: { cx: -18.6, cy: 1.6, w: 9.0, h: 9.26 },     // 6 V 蓄电池（机壳 90 mm 宽）
  sw: { cx: -9.9, cy: 1.2, w: 7.6, h: 4.0 },       // 单刀双掷开关（NB 实拍底座 76×17 mm，占位盒 76×40 mm 容刀臂抬起）
  box: { cx: -3.0, cy: 6.4, w: 4.7, h: 5.9 },      // 电阻箱（47×59 mm 面板，1:1）
  cap: { cx: 4.4, cy: 1.2 },                       // 电解电容（立放，底部圆心在 cy）
  galvo: { cx: 11.4, cy: 2.4, R: 3.1 },            // 灵敏电流计（机身 8.12 cm 宽）
  meter: { cx: 17.6, cy: 2.6, w: 5.2, h: 8.8 },    // 数字万用表（52×88 mm）
}

/** 电解电容的实物尺寸（mm → cm）：470 μF Ø10×20、1000 μF Ø12×20、2200 μF Ø16×25 */
export function capSize(Cmu) {
  if (Cmu >= 2000) return { d: 1.6, h: 2.5 }
  if (Cmu >= 800) return { d: 1.2, h: 2.0 }
  return { d: 1.0, h: 2.0 }
}

/* ==================================================================== */
/*  实验台                                                              */
/* ==================================================================== */
export function drawBenchT2(ctx, g) {
  const B = T2.bench
  const x0 = g.X(B.x0)
  const x1 = g.X(B.x1)
  const yTop = g.Y(B.y1)
  const yBot = g.Y(B.y0)
  ctx.save()
  const grad = ctx.createLinearGradient(0, yTop, 0, yBot)
  grad.addColorStop(0, 'rgba(60,44,32,0.96)')
  grad.addColorStop(0.52, 'rgba(43,31,22,0.96)')
  grad.addColorStop(1, 'rgba(26,19,14,0.97)')
  ctx.fillStyle = grad
  rr(ctx, x0, yTop, x1 - x0, yBot - yTop, 12)
  ctx.fill()
  ctx.strokeStyle = 'rgba(216,178,106,0.22)'
  ctx.lineWidth = 1.4
  rr(ctx, x0, yTop, x1 - x0, yBot - yTop, 12)
  ctx.stroke()
  // 木纹
  ctx.strokeStyle = 'rgba(255,220,170,0.045)'
  ctx.lineWidth = 0.8
  for (let i = 0; i < 8; i += 1) {
    const y = yTop + 14 + i * ((yBot - yTop - 28) / 7)
    ctx.beginPath()
    ctx.moveTo(x0 + 14, y)
    ctx.bezierCurveTo(g.X(-8), y + 3, g.X(9), y - 3, x1 - 14, y + 1)
    ctx.stroke()
  }
  // 台面后缘的暗影
  ctx.fillStyle = 'rgba(0,0,0,0.22)'
  ctx.fillRect(x0 + 6, yTop + 2, x1 - x0 - 12, 5)
  ctx.restore()
}

/* ==================================================================== */
/*  6 V 蓄电池（NB 实拍 accumulator_c，柱位按 175×180 照片实测回推）      */
/* ==================================================================== */
export function accumSolid(g) {
  const S = T2.src
  const w = S.w * g.s
  const h = S.h * g.s
  const x = g.X(S.cx - S.w / 2)
  const y = g.Y(S.cy + S.h / 2)
  return {
    x, y, w, h, x0: x, x1: x + w, y0: y, y1: y + h,
    neg: { x: x + w * 0.273, y: y + h * 0.058 },
    pos: { x: x + w * 0.707, y: y + h * 0.058 },
    cx: x + w / 2,
  }
}

export function drawAccum(ctx, g, { label = '6 V 蓄电池' } = {}) {
  const A = accumSolid(g)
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
/*  灵敏电流计（NB 实拍 ammeter6_c + 矢量白盘与红针，中央零点 ±50 mA）    */
/* ==================================================================== */
const GZ = {
  w: 248, h: 242, cx: 128, cy: 121,
  face: [25, 27, 206, 143],
  hub: [128, 164],
  posts: [[59.5, 194], [196.5, 194]],
}
const GZ_TICKS = [
  216.3, 221.0, 226.6, 231.7, 237.5, 242.6, 248.2, 253.6, 259.2, 264.6, 270.0,
  275.6, 281.0, 286.8, 292.2, 297.8, 302.8, 308.5, 313.6, 319.3, 324.2,
]
const GZ_NUMS = [
  ['50', 119], ['40', 116], ['30', 113.5], ['20', 112], ['10', 111], ['0', 111],
  ['10', 111], ['20', 113], ['30', 114], ['40', 117.5], ['50', 121.5],
]

export function galvoSolid(g) {
  const G = T2.galvo
  const k = (G.R * 2.32 * g.s) / GZ.w
  const cx = g.X(G.cx)
  const cy = g.Y(G.cy)
  const ox = cx - GZ.cx * k
  const oy = cy - GZ.cy * k
  return {
    k, ox, oy, cx, cy,
    hub: { x: ox + GZ.hub[0] * k, y: oy + GZ.hub[1] * k },
    left: { x: ox + GZ.posts[0][0] * k, y: oy + GZ.posts[0][1] * k },
    right: { x: ox + GZ.posts[1][0] * k, y: oy + GZ.posts[1][1] * k },
    bottom: oy + GZ.h * k,
  }
}

export function drawGalvo(ctx, g, { frac = 0, label = '灵敏电流计' } = {}) {
  const S = galvoSolid(g)
  const { k, ox, oy } = S
  const rad = (d) => (d * Math.PI) / 180
  const PX = (x) => ox + x * k
  const PY = (y) => oy + y * k
  const hx = S.hub.x
  const hy = S.hub.y
  const arcR = (a) => (93 + 9 * Math.pow(Math.abs(a - 270) / 53, 2)) * k
  const at = (a, r) => [hx + Math.cos(rad(a)) * r, hy + Math.sin(rad(a)) * r]

  ctx.save()
  if (ready(GALVO_IMG)) {
    ctx.drawImage(GALVO_IMG, ox, oy, 256 * k, 256 * k)
  } else {
    ctx.fillStyle = '#242B34'
    rr(ctx, PX(12), PY(6), 232 * k, 190 * k, 6 * k)
    ctx.fill()
    ctx.fillStyle = '#1A2027'
    rr(ctx, PX(4), PY(196), 248 * k, 52 * k, 5 * k)
    ctx.fill()
  }

  /* 白盘盖住照片里印死的那根针 */
  const [fx, fy, fw, fh] = GZ.face
  const face = ctx.createLinearGradient(0, PY(fy), 0, PY(fy + fh))
  face.addColorStop(0, '#FFFFFF')
  face.addColorStop(0.62, '#FDFDFD')
  face.addColorStop(1, '#F0F0EE')
  ctx.fillStyle = face
  ctx.beginPath()
  rr(ctx, PX(fx), PY(fy), fw * k, fh * k, 2.5 * k)
  ctx.fill()
  ctx.strokeStyle = 'rgba(18,24,30,0.20)'
  ctx.lineWidth = Math.max(0.6, 1.2 * k)
  ctx.beginPath()
  rr(ctx, PX(fx) + 0.4, PY(fy) + 0.4, fw * k - 0.8, fh * k - 0.8, 2.5 * k)
  ctx.stroke()

  /* 抛物线弧刻度 */
  ctx.beginPath()
  for (let i = 0; i <= 80; i += 1) {
    const a = 215.8 + (324.6 - 215.8) * (i / 80)
    const [x1, y1] = at(a, arcR(a))
    if (i === 0) ctx.moveTo(x1, y1)
    else ctx.lineTo(x1, y1)
  }
  ctx.strokeStyle = '#5a5f64'
  ctx.lineWidth = Math.max(0.7, 1.9 * k)
  ctx.lineJoin = 'round'
  ctx.stroke()

  GZ_TICKS.forEach((a, i) => {
    const major = i % 2 === 0
    const [q1x, q1y] = at(a - 1.2, arcR(a - 1.2))
    const [q2x, q2y] = at(a + 1.2, arcR(a + 1.2))
    let nx = -(q2y - q1y)
    let ny = q2x - q1x
    const L = Math.hypot(nx, ny) || 1
    nx /= L
    ny /= L
    const [px0, py0] = at(a, arcR(a))
    if (nx * (px0 - hx) + ny * (py0 - hy) < 0) { nx = -nx; ny = -ny }
    const len = (major ? 9.8 : 5.5) * k
    ctx.beginPath()
    ctx.moveTo(px0, py0)
    ctx.lineTo(px0 + nx * len, py0 + ny * len)
    ctx.strokeStyle = major ? '#4b5056' : '#6d7378'
    ctx.lineWidth = Math.max(0.6, (major ? 2.2 : 1.7) * k)
    ctx.stroke()
  })

  const fs = Math.max(3.4, 12 * k)
  ctx.fillStyle = '#777c81'
  ctx.font = `500 ${fs.toFixed(1)}px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  GZ_NUMS.forEach(([str, r], i) => {
    const a = GZ_TICKS[i * 2] + (GZ_TICKS[i * 2] <= 270 ? 0.7 : -1.1)
    const [tx, ty] = at(a, (r - 1.0) * k)
    ctx.save()
    ctx.translate(tx, ty)
    ctx.rotate(rad(a + 90))
    ctx.fillText(str, 0, 0)
    ctx.restore()
  })
  ctx.font = `600 ${Math.max(3.4, 11 * k).toFixed(1)}px ${FONT}`
  const [mx, my] = at(213.4, 94.6 * k)
  ctx.fillText('−', mx, my)
  const [px2, py2] = at(325.3, 93.6 * k)
  ctx.fillText('+', px2, py2)
  ctx.font = `400 ${Math.max(4.4, 28 * k).toFixed(1)}px ${FONT}`
  ctx.fillStyle = '#969ba0'
  ctx.fillText('mA', S.hub.x, hy - 38 * k)
  ctx.fillStyle = '#5e6368'
  ctx.fillRect(S.hub.x - 14 * k, hy - 25 * k, 28 * k, Math.max(0.6, 2.2 * k))

  /* 红针：中央零点 ±52.5° 满偏 */
  const ang = rad(270 + Math.max(-1, Math.min(1, frac)) * 52.5)
  const LEN = 101 * k
  ctx.strokeStyle = '#D01F24'
  ctx.lineWidth = Math.max(1, 1.45 * k)
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(hx, hy)
  ctx.lineTo(hx + Math.cos(ang) * LEN, hy + Math.sin(ang) * LEN)
  ctx.stroke()
  const hub = ctx.createRadialGradient(hx - 2 * k, hy - 3 * k, 0.5 * k, hx, hy, 10 * k)
  hub.addColorStop(0, '#F2F4F5')
  hub.addColorStop(0.62, '#CFD4D8')
  hub.addColorStop(1, '#A3A9AF')
  ctx.beginPath()
  ctx.ellipse(hx, hy - 2.5 * k, 9.6 * k, 6.6 * k, 0, 0, Math.PI * 2)
  ctx.fillStyle = hub
  ctx.fill()
  ctx.strokeStyle = '#7B8288'
  ctx.lineWidth = Math.max(0.5, 1 * k)
  ctx.stroke()
  ctx.restore()

  if (label) {
    txt(ctx, label, S.cx, S.bottom + 17, { color: hexA('#C8D3DE', 0.82), fs: 7.4, weight: 800, align: 'center' })
  }
}

/* ==================================================================== */
/*  电阻箱（NB 实拍 resbox_c：四盘旋钮 + 接线柱）                        */
/* ==================================================================== */
export function resboxSolid(g) {
  const S = T2.box
  const w = S.w * g.s
  const h = S.h * g.s
  const x = g.X(S.cx - S.w / 2)
  const y = g.Y(S.cy + S.h / 2)
  return {
    x, y, w, h, x0: x, x1: x + w, y0: y, y1: y + h,
    // 接线柱在面板下沿左右两角
    left: { x: x + w * 0.24, y: y + h * 0.965 },
    right: { x: x + w * 0.76, y: y + h * 0.965 },
    cx: x + w / 2,
  }
}

export function drawResbox(ctx, g, { R = 500, label = '电阻箱' } = {}) {
  const B = resboxSolid(g)
  ctx.save()
  if (ready(RESBOX_IMG)) {
    ctx.drawImage(RESBOX_IMG, B.x, B.y, B.w, B.h)
  } else {
    ctx.fillStyle = '#2B2F35'
    rr(ctx, B.x, B.y, B.w, B.h, 3)
    ctx.fill()
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath()
      ctx.arc(B.x + B.w * (0.3 + 0.14 * i), B.y + B.h * (0.28 + 0.14 * i), B.w * 0.11, 0, Math.PI * 2)
      ctx.fillStyle = '#D8DCE1'
      ctx.fill()
    }
  }
  ctx.restore()
  // 读数（面板下沿空白处，不压旋钮）
  txt(ctx, `R = ${fmtR(R)}`, B.cx, B.y + B.h * 0.84, {
    color: 'rgba(255,255,255,0.94)', fs: 7.6, weight: 900, align: 'center', font: MONO,
  })
  if (label) {
    txt(ctx, label, B.cx, B.y1 + 12, { color: hexA('#C8D3DE', 0.8), fs: 7.2, weight: 800, align: 'center' })
  }
}

/* ==================================================================== */
/*  数字万用表（NB 实拍 multimeter_c：直流 20 V 档读 U_C）                */
/* ==================================================================== */
export function meterSolid(g) {
  const S = T2.meter
  const w = S.w * g.s
  const h = S.h * g.s
  const x = g.X(S.cx - S.w / 2)
  const y = g.Y(S.cy + S.h / 2)
  return {
    x, y, w, h, x0: x, x1: x + w, y0: y, y1: y + h,
    lcd: { x: x + w * 0.09, y: y + h * 0.055, w: w * 0.82, h: h * 0.135 },
    pos: { x: x + w * 0.78, y: y + h * 0.945 },   // 红表笔（+）
    neg: { x: x + w * 0.22, y: y + h * 0.945 },   // 黑表笔（COM）
  }
}

export function drawMeter(ctx, g, { U = 0, label = '数字万用表（20 V）' } = {}) {
  const M = meterSolid(g)
  ctx.save()
  if (ready(MULTI_IMG)) {
    ctx.drawImage(MULTI_IMG, M.x, M.y, M.w, M.h)
  } else {
    ctx.fillStyle = '#2E3338'
    rr(ctx, M.x, M.y, M.w, M.h, 4)
    ctx.fill()
  }
  /* LCD 屏自己写数：实拍图上那格是空的显示区 */
  const L = M.lcd
  ctx.fillStyle = 'rgba(196,214,196,0.94)'
  rr(ctx, L.x, L.y, L.w, L.h, Math.max(1, L.h * 0.16))
  ctx.fill()
  ctx.strokeStyle = 'rgba(40,60,45,0.5)'
  ctx.lineWidth = 0.8
  rr(ctx, L.x, L.y, L.w, L.h, Math.max(1, L.h * 0.16))
  ctx.stroke()
  const fs = Math.max(4.6, L.h * 0.66)
  txt(ctx, U < 0.005 ? '0.00' : U.toFixed(2), L.x + L.w * 0.5, L.y + L.h * 0.52, {
    color: '#18261B', fs, weight: 900, align: 'center', font: MONO,
  })
  txt(ctx, 'V⎓', L.x + L.w * 0.11, L.y + L.h * 0.52, {
    color: '#18261B', fs: Math.max(3.2, fs * 0.62), weight: 800, align: 'center', font: MONO,
  })
  ctx.restore()
  if (label) {
    txt(ctx, label, (M.x0 + M.x1) / 2, M.y1 + 12, { color: hexA('#C8D3DE', 0.8), fs: 7, weight: 800, align: 'center' })
  }
}

/* ==================================================================== */
/*  电解电容器（NB 图集无此件 → 按实物尺寸 1:1 矢量写实）                 */
/* ==================================================================== */
export function capSolid(g, Cmu = 1000) {
  const { d, h } = capSize(Cmu)
  const S = T2.cap
  const w = d * g.s
  const bh = h * g.s
  const cx = g.X(S.cx)
  const base = g.Y(S.cy)
  return {
    cx, base, w, bh,
    x0: cx - w / 2, x1: cx + w / 2,
    top: base - bh,
    pos: { x: cx - w * 0.26, y: base + 6 },   // 正极引脚（长脚）
    neg: { x: cx + w * 0.26, y: base + 6 },   // 负极引脚（带负号条）
  }
}

export function drawCap(ctx, g, { Cmu = 1000, label = '' } = {}) {
  const S = capSolid(g, Cmu)
  const { cx, w, bh } = S
  ctx.save()
  /* 引脚 */
  ctx.strokeStyle = '#C9CED3'
  ctx.lineWidth = Math.max(1, w * 0.09)
  ctx.beginPath()
  ctx.moveTo(S.pos.x, S.base)
  ctx.lineTo(S.pos.x, S.base + 7)
  ctx.moveTo(S.neg.x, S.base)
  ctx.lineTo(S.neg.x, S.base + 5)
  ctx.stroke()
  /* 铝壳（侧面看是圆角矩形，左暗右亮） */
  const body = ctx.createLinearGradient(S.x0, 0, S.x1, 0)
  body.addColorStop(0, '#123A73')
  body.addColorStop(0.28, '#20559E')
  body.addColorStop(0.55, '#2C6CB8')
  body.addColorStop(0.82, '#1B4A8C')
  body.addColorStop(1, '#0F3468')
  ctx.fillStyle = body
  rr(ctx, S.x0, S.top, w, bh, Math.max(1.2, w * 0.16))
  ctx.fill()
  /* 顶部银色封口 + 防爆刻痕 */
  const capTop = Math.max(1.4, bh * 0.11)
  ctx.fillStyle = '#C9D1D8'
  rr(ctx, S.x0, S.top, w, capTop, Math.max(1, w * 0.14))
  ctx.fill()
  ctx.strokeStyle = 'rgba(70,80,90,0.6)'
  ctx.lineWidth = Math.max(0.5, w * 0.05)
  ctx.beginPath()
  ctx.moveTo(cx - w * 0.18, S.top + capTop * 0.5)
  ctx.lineTo(cx + w * 0.18, S.top + capTop * 0.5)
  ctx.moveTo(cx, S.top + capTop * 0.16)
  ctx.lineTo(cx, S.top + capTop * 0.84)
  ctx.stroke()
  /* 侧面白色印字（能写字才写，太小就省略，避免糊成一团） */
  if (w >= 15) {
    ctx.save()
    ctx.translate(cx, S.top + bh * 0.42)
    ctx.rotate(-Math.PI / 2)
    txt(ctx, `${Cmu}μF`, 0, 0, { color: 'rgba(255,255,255,0.88)', fs: Math.max(3.2, w * 0.3), weight: 800, align: 'center', font: MONO })
    ctx.restore()
  }
  /* 负极侧白色极性条 */
  ctx.fillStyle = 'rgba(230,236,242,0.75)'
  const barW = Math.max(1, w * 0.1)
  rr(ctx, S.x1 - barW * 2.2, S.top + bh * 0.2, barW, bh * 0.6, barW * 0.4)
  ctx.fill()
  /* 底部胶封 */
  ctx.fillStyle = 'rgba(12,18,26,0.55)'
  rr(ctx, S.x0 + w * 0.08, S.base - bh * 0.055, w * 0.84, bh * 0.055, 1)
  ctx.fill()
  ctx.restore()
  if (label) {
    /* 台面导线常从电容脚部穿过 → 标签加一层暗底，避免压线糊字 */
    ctx.save()
    ctx.font = '800 7.2px "Microsoft YaHei","PingFang SC",sans-serif'
    const tw = ctx.measureText(label).width + 10
    ctx.fillStyle = 'rgba(8,14,22,0.62)'
    rr(ctx, cx - tw / 2, S.base + 13, tw, 13, 6)
    ctx.fill()
    ctx.restore()
    txt(ctx, label, cx, S.base + 20, { color: hexA('#D6E2EE', 0.9), fs: 7.2, weight: 800, align: 'center' })
  }
}

/* ==================================================================== */
/*  单刀双掷开关（NB 图集「双向开关」底座实拍件 + 绕中柱摆动的矢量刀臂）  */
/* ==================================================================== */
export function spdtSolid(g) {
  const S = T2.sw
  const w = S.w * g.s
  const h = S.h * g.s
  const x = g.X(S.cx - S.w / 2)
  const y = g.Y(S.cy + S.h / 2)
  /* 底座实拍件按原图比例贴在占位盒底部（底板落台面），盒仍留 76×40 mm 供虚位框/刀臂使用 */
  const iw = w
  const ih = w / SW_AR
  const ix = x
  const iy = y + h - ih
  const PX = (f) => ix + iw * f.x
  const PY = (f) => iy + ih * f.y
  return {
    x, y, w, h, x0: x, x1: x + w, y0: y, y1: y + h,
    im: { x: ix, y: iy, w: iw, h: ih },
    com: { x: PX(SW_P.c), y: PY(SW_P.c) },      // 公共端（红柱）→ 接电源 +
    t1: { x: PX(SW_P.r), y: PY(SW_P.r) },       // 掷点 ① 右黑柱 → 接电阻箱（充电）
    t2: { x: PX(SW_P.l), y: PY(SW_P.l) },       // 掷点 ② 左黑柱 → 接放电回路
    piv: { x: PX(SW_P.hc), y: PY(SW_P.hc) },    // 刀臂转轴 = 中间那片刀座顶
    hit1: { x: PX(SW_P.hr), y: PY(SW_P.hr) },   // ① 刀尖落点（右刀座顶）
    hit2: { x: PX(SW_P.hl), y: PY(SW_P.hl) },   // ② 刀尖落点（左刀座顶）
    cx: x + w / 2,
  }
}

/**
 * 单刀双掷开关：底座用 NB 图集实拍件，刀臂是矢量件、绕中间刀座摆动。
 * pos=0 掷向 ①（充电，刀臂落右）、pos=1 掷向 ②（放电，刀臂落左）；
 * closed=false 为**中位**：刀臂抬起到约 62°，两侧刀座都不接触（真正断开）。
 */
export function drawSpdt(ctx, g, { pos = 0, closed = false, label = '单刀双掷开关' } = {}) {
  const S = spdtSolid(g)
  const I = S.im
  const P = S.piv
  ctx.save()

  /* ---- 底座 ---- */
  if (ready(SW_IMG)) {
    ctx.drawImage(SW_IMG, I.x, I.y, I.w, I.h)
  } else {
    /* 首帧兜底：同轮廓矢量底座（银底板 + 三柱 + 三刀座），比例照照片 */
    const base = ctx.createLinearGradient(0, I.y + I.h * 0.55, 0, I.y + I.h)
    base.addColorStop(0, '#EEF1F4')
    base.addColorStop(0.55, '#CBD2D9')
    base.addColorStop(1, '#8E979F')
    ctx.fillStyle = base
    rr(ctx, I.x, I.y + I.h * 0.52, I.w, I.h * 0.48, Math.max(2, I.h * 0.05))
    ctx.fill()
    /* 三片刀座 */
    ;[SW_P.hl, SW_P.hc, SW_P.hr].forEach((p) => {
      const sx = I.x + I.w * p.x
      const bw = I.w * 0.048
      const gd = ctx.createLinearGradient(sx - bw / 2, 0, sx + bw / 2, 0)
      gd.addColorStop(0, '#C9D1D9')
      gd.addColorStop(0.45, '#F2F5F8')
      gd.addColorStop(1, '#9AA3AC')
      ctx.fillStyle = gd
      ctx.fillRect(sx - bw / 2, I.y, bw, I.h * 0.52)
    })
    /* 三只接线柱 */
    const post = (p, fill) => {
      const px = I.x + I.w * p.x
      const py = I.y + I.h * p.y
      const r = Math.max(2.2, I.h * 0.115)
      ctx.beginPath()
      ctx.arc(px, py, r, 0, Math.PI * 2)
      ctx.fillStyle = fill
      ctx.fill()
      ctx.strokeStyle = 'rgba(0,0,0,0.4)'
      ctx.lineWidth = 0.7
      ctx.stroke()
    }
    post(SW_P.l, '#2A2D31')
    post(SW_P.c, '#8E2410')
    post(SW_P.r, '#2A2D31')
  }

  /* ---- 刀臂（照片里就是：刀片从中柱伸出、黑胶木握柄压在转轴这一头，刀尖探出刀座） ---- */
  const tgt = pos === 0 ? S.hit1 : S.hit2
  const L = P.x - I.x                                        // 刀长 = 转轴到底板边（照照片比例）
  const th = Math.max(3.4, I.h * 0.28)                         // 刀身厚（照照片 28/83 ≈ 34% 底板高）
  const ang = closed ? Math.atan2(tgt.y - P.y, tgt.x - P.x) : -1.08   // 中位约 62° 抬起
  ctx.save()
  ctx.translate(P.x, P.y)
  ctx.rotate(ang)

  /* 落在台面上的投影 */
  ctx.fillStyle = 'rgba(0,0,0,0.32)'
  rr(ctx, 1, -th * 0.5 + Math.max(1.4, th * 0.45), L, th, th * 0.5)
  ctx.fill()
  /* 钢刀身 */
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
  /* 刃口高光 */
  ctx.fillStyle = 'rgba(255,255,255,0.64)'
  rr(ctx, L * 0.2, -th * 0.32, Math.max(2, L * 0.5), Math.max(0.8, th * 0.18), th * 0.09)
  ctx.fill()
  /* 黑胶木握柄：压在转轴这一头（照片 50/216 ≈ 23%），颜色 #23262A */
  const hl = Math.max(th * 1.7, L * 0.24)
  const hw = th * 1.18
  const hg = ctx.createLinearGradient(0, -hw * 0.5, 0, hw * 0.5)
  hg.addColorStop(0, '#3B4046')
  hg.addColorStop(0.45, '#23262A')
  hg.addColorStop(1, '#14171A')
  ctx.fillStyle = hg
  rr(ctx, -th * 0.4, -hw * 0.5, hl, hw, hw * 0.4)
  ctx.fill()
  ctx.strokeStyle = 'rgba(0,0,0,0.5)'
  ctx.lineWidth = 0.7
  ctx.stroke()
  /* 柄上细高光 */
  ctx.fillStyle = 'rgba(255,255,255,0.15)'
  rr(ctx, th * 0.9, -hw * 0.32, Math.max(2, hl * 0.5), Math.max(0.7, hw * 0.15), hw * 0.07)
  ctx.fill()
  ctx.restore()

  /* 把刀座口的照片压回刀臂上：刀是“插/夹”在刀座里的，不是拱在上面的 */
  const clip = (f0, f1) => {
    if (!ready(SW_IMG)) return
    const sw = SW_IMG.naturalWidth
    const shh = SW_IMG.naturalHeight
    ctx.drawImage(
      SW_IMG,
      f0 * sw, 0, (f1 - f0) * sw, shh * 0.185,
      I.x + I.w * f0, I.y, I.w * (f1 - f0), I.h * 0.185,
    )
  }
  clip(0.4835, 0.5302)
  if (closed) clip(pos === 0 ? 0.8159 : 0.1593, pos === 0 ? 0.8626 : 0.2060)

  /* 转轴压片：让刀臂看得出是“装在中柱上”的 */
  ctx.beginPath()
  ctx.arc(P.x, P.y + I.h * 0.03, Math.max(1.5, th * 0.34), 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(222,229,236,0.92)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(70,80,92,0.85)'
  ctx.lineWidth = 0.8
  ctx.stroke()

  /* 掷点标注：① / ② 小圈号（右侧器材区已写「1 充电 / 2 放电」，台面只留编号避免压线） */
  const fs = Math.max(7.2, Math.min(9.2, I.h * 0.5))
  txt(ctx, '①', S.t1.x, I.y - 5, {
    color: pos === 0 && closed ? '#FF9F80' : CCF.sub, fs, weight: 900, align: 'center',
  })
  txt(ctx, '②', S.t2.x, I.y - 5, {
    color: pos === 1 && closed ? '#8FBFFF' : CCF.sub, fs, weight: 900, align: 'center',
  })
  ctx.restore()
  if (label) {
    txt(ctx, label, S.cx, S.y1 + 12, { color: hexA('#C8D3DE', 0.8), fs: 7.2, weight: 800, align: 'center' })
  }
}


/* ==================================================================== */
/*  导线                                                                */
/* ==================================================================== */
export function drawLead(ctx, x0, y0, x1, y1, color = 'rgba(220,90,70,0.92)', { sag = 0.18, w = 2.1 } = {}) {
  const mx = (x0 + x1) / 2
  const my = (y0 + y1) / 2 + Math.abs(x1 - x0) * sag
  ctx.save()
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'
  ctx.lineWidth = w + 1.8
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x0, y0)
  ctx.quadraticCurveTo(mx, my + 1.5, x1, y1)
  ctx.stroke()
  ctx.strokeStyle = color
  ctx.lineWidth = w
  ctx.beginPath()
  ctx.moveTo(x0, y0)
  ctx.quadraticCurveTo(mx, my, x1, y1)
  ctx.stroke()
  ctx.restore()
}

/** 折线导线（正交走线，圆角过渡），pts = [[x,y], …]（屏幕坐标） */
export function drawRoute(ctx, pts, color = 'rgba(220,90,70,0.92)', { w = 2.0, round = 10 } = {}) {
  if (!pts || pts.length < 2) return
  ctx.save()
  for (const pass of [0, 1]) {
    ctx.strokeStyle = pass === 0 ? 'rgba(0,0,0,0.32)' : color
    ctx.lineWidth = pass === 0 ? w + 1.8 : w
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(pts[0][0], pts[0][1])
    for (let i = 1; i < pts.length - 1; i += 1) {
      const [ax, ay] = pts[i - 1]
      const [bx, by] = pts[i]
      const [cx2, cy2] = pts[i + 1]
      const r1 = Math.min(round, Math.hypot(bx - ax, by - ay) / 2)
      const r2 = Math.min(round, Math.hypot(cx2 - bx, cy2 - by) / 2)
      const p1 = [bx - ((bx - ax) / (Math.hypot(bx - ax, by - ay) || 1)) * r1, by - ((by - ay) / (Math.hypot(bx - ax, by - ay) || 1)) * r1]
      const p2 = [bx + ((cx2 - bx) / (Math.hypot(cx2 - bx, cy2 - by) || 1)) * r2, by + ((cy2 - by) / (Math.hypot(cx2 - bx, cy2 - by) || 1)) * r2]
      ctx.lineTo(p1[0], p1[1])
      ctx.quadraticCurveTo(bx, by, p2[0], p2[1])
    }
    ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1])
    ctx.stroke()
  }
  ctx.restore()
}

export function drawJunction(ctx, x, y, color = 'rgba(220,90,70,0.95)') {
  ctx.save()
  ctx.beginPath()
  ctx.arc(x, y, 2.6, 0, Math.PI * 2)
  ctx.fillStyle = color
  ctx.fill()
  ctx.restore()
}

/* ==================================================================== */
/*  Tab1：标准符号电路                                                   */
/* ==================================================================== */
export function ccGeom(area) {
  const k = Math.max(0.72, Math.min(1.5, area.w / 620))
  const x1 = area.x0 + area.w * 0.12
  const x2 = area.x0 + area.w * 0.88
  const yTop = area.y0 + area.h * 0.10
  const yBot = area.y0 + area.h * 0.88
  const yc = (yTop + yBot) / 2
  const rMid = x1 + (x2 - x1) * 0.56
  const ySw = yTop + area.h * 0.20
  const swHalf = 26 * k
  const swLift = 30 * k
  const comPt = { x: x1, y: ySw - swHalf }
  const th1 = { x: x1 + swLift, y: ySw + swHalf }
  const th2 = { x: x1 - swLift, y: ySw + swHalf }
  const by = Math.min(yBot - 34 * k, th1.y + 54 * k)
  return { k, x1, x2, yTop, yBot, yc, rMid, ySw, comPt, th1, th2, by }
}

/**
 * 画一套「电源 + 单刀双掷 + 电阻 + 电容器 + 电流计」的标准电路
 * opts: { phase:'idle'|'charge'|'discharge', closed, uFrac(0~1), iFrac(|i|/I0), flow, labels }
 * 返回关键落点，供场景画电荷 / 读数药丸
 */
export function drawCcCircuit(ctx, area, opts = {}) {
  const {
    phase = 'idle', closed = false, uFrac = 0, flow = 0, labels = true, R = 500, Cmu = 1000,
  } = opts
  const g = ccGeom(area)
  const { k, x1, x2, yTop, yBot, yc, rMid, comPt, th1, th2, by } = g
  const on = closed && phase !== 'idle'
  const isCharge = phase === 'charge'
  const ink = on ? '#DCE9F5' : 'rgba(170,190,210,0.72)'
  const wireCol = on ? CCF.wireOn : CCF.wireOff
  const lw = Math.max(1.2, 1.7 * k)

  const seg = (ax, ay, bx, by2, col = wireCol, w2 = lw) => {
    ctx.strokeStyle = col
    ctx.lineWidth = w2
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(ax, ay)
    ctx.lineTo(bx, by2)
    ctx.stroke()
    ctx.lineCap = 'butt'
  }

  const hCap = 7.6 * k
  const capHW = 15 * k
  const hRes = symHalf('resistor', k)
  const hMet = symHalf('meter', k)
  const hBat = symHalf('battery', k, 2, 'v')

  /* ── 导线（符号处留缺口） ── */
  seg(x1, yTop, rMid - hRes, yTop)
  seg(rMid + hRes, yTop, x2, yTop)
  seg(x1, yTop, comPt.x, comPt.y)
  seg(x2, yTop, x2, yc - hCap)
  seg(x2, yc + hCap, x2, yBot)
  seg(x2, yBot, rMid + hMet, yBot)
  seg(rMid - hMet, yBot, x1 + 6 * k, yBot)
  const chCol = on && isCharge ? wireCol : CCF.wireOff
  seg(th1.x, th1.y, th1.x, by - hBat, chCol)
  seg(th1.x, by + hBat, th1.x, yBot, chCol)
  const disCol = on && !isCharge ? wireCol : CCF.wireOff
  seg(th2.x, th2.y, th2.x, yBot, disCol)
  seg(th1.x, yBot, th2.x - 4 * k, yBot, disCol)

  /* ── 电流箭头（沿导线，方向随充放电翻转） ── */
  if (on && flow > 0.02) {
    const dir = isCharge ? 1 : -1
    const a = 0.2 + 0.62 * Math.min(1, flow)
    const col = isCharge ? CCF.i : CCF.pos
    const arrow = (ax, ay, bx, by2, frac) => {
      const px = ax + (bx - ax) * frac
      const py = ay + (by2 - ay) * frac
      drawArrow(ctx, px - (bx - ax) * 0.06 * dir, py - (by2 - ay) * 0.06 * dir, px + (bx - ax) * 0.06 * dir, py + (by2 - ay) * 0.06 * dir, hexA(col, a), Math.max(1.4, 2 * k), { head: 5.4 * k })
    }
    arrow(x1, yTop, rMid - hRes, yTop, 0.42)
    arrow(rMid + hRes, yTop, x2, yTop, 0.6)
    arrow(x2, yTop, x2, yc - hCap, 0.45)
    arrow(x2, yc + hCap, x2, yBot, 0.6)
    arrow(x2, yBot, rMid + hMet, yBot, 0.55)
    arrow(rMid - hMet, yBot, x1, yBot, 0.35)
    if (isCharge) arrow(th1.x, by + hBat, th1.x, yBot, 0.55)
    else arrow(th2.x, th2.y, th2.x, yBot, 0.55)
  }

  /* ── 电阻（顶边，标 R） ── */
  symResistor(ctx, rMid, yTop, { scale: k, ink, fill: 'rgba(10,18,30,0.9)' })
  if (labels) {
    txt(ctx, `R = ${fmtR(R)}`, rMid, yTop - 15 * k, { color: on ? CCF.i : CCF.sub, fs: 8.6, weight: 900, align: 'center', font: MONO })
  }

  /* ── 电容器（右边，竖放）：两片极板 + 板间介质 + 极板电荷 ── */
  if (uFrac > 0.02) {
    const fg = ctx.createLinearGradient(0, yc - hCap, 0, yc + hCap)
    fg.addColorStop(0, `rgba(255,122,102,${0.12 + 0.2 * uFrac})`)
    fg.addColorStop(1, `rgba(90,169,240,${0.12 + 0.2 * uFrac})`)
    ctx.fillStyle = fg
    ctx.fillRect(x2 - capHW, yc - hCap, capHW * 2, hCap * 2)
  }
  ctx.strokeStyle = ink
  ctx.lineCap = 'round'
  for (const s of [-1, 1]) {
    ctx.lineWidth = 3.4 * k
    ctx.beginPath()
    ctx.moveTo(x2 - capHW, yc + s * hCap)
    ctx.lineTo(x2 + capHW, yc + s * hCap)
    ctx.stroke()
  }
  ctx.lineCap = 'butt'
  const nQ = Math.max(0, Math.round(uFrac * 4))
  for (let i = 0; i < nQ; i += 1) {
    const dx = (i % 2 ? 1 : -1) * (7 + Math.floor(i / 2) * 9) * k
    txt(ctx, '+', x2 + dx, yc - hCap - 7 * k, { color: CCF.pos, fs: 9 * k, weight: 900, align: 'center' })
    txt(ctx, '−', x2 + dx, yc + hCap + 8 * k, { color: CCF.neg, fs: 9 * k, weight: 900, align: 'center' })
  }
  if (labels) {
    txt(ctx, `C = ${fmtC(Cmu)}`, x2 - capHW - 8 * k, yc - 30 * k, { color: CCF.u, fs: 8.6, weight: 900, align: 'right', font: MONO })
    txt(ctx, `U_C = ${(uFrac * CC.U).toFixed(2)} V`, x2 - capHW - 8 * k, yc + 36 * k, { color: CCF.u, fs: 8.4, weight: 800, align: 'right', font: MONO })
  }

  /* ── 电源（充电支路，长线在上 → 正极朝上） ── */
  const batInk = on && isCharge ? '#DCE9F5' : 'rgba(150,170,190,0.6)'
  ctx.save()
  ctx.translate(th1.x, by)
  ctx.rotate(-Math.PI / 2)
  symBattery(ctx, 0, 0, { n: 2, scale: k, ink: batInk, showPolarity: false })
  ctx.restore()
  if (labels) {
    txt(ctx, '+', th1.x - 10 * k, by - 13 * k, { color: CCF.pos, fs: 9 * k, weight: 900, align: 'right' })
    txt(ctx, '−', th1.x - 10 * k, by + 14 * k, { color: CCF.neg, fs: 9 * k, weight: 900, align: 'right' })
    txt(ctx, '6 V', th1.x + 10 * k, by, { color: on && isCharge ? CCF.ink : CCF.sub, fs: 8.4, weight: 800, align: 'left', font: MONO })
  }

  /* ── 单刀双掷开关 ── */
  symSwitchSPDT(ctx, x1, g.ySw, { pos: isCharge ? 0 : 1, closed: on, scale: k, ink, axis: 'v' })
  if (labels) {
    txt(ctx, '① 充电', th1.x + 9 * k, th1.y + 14 * k, { color: on && isCharge ? CCF.pos : CCF.sub, fs: 8.2, weight: 800, align: 'left' })
    txt(ctx, '② 放电', th2.x + 6 * k, th2.y + 14 * k, { color: on && !isCharge ? CCF.neg : CCF.sub, fs: 8.2, weight: 800, align: 'left' })
  }

  /* ── 电流计（底边） ── */
  symMeter(ctx, rMid, yBot, { kind: 'A', scale: k, ink, fill: 'rgba(10,18,30,0.92)' })
  if (labels) {
    txt(ctx, 'A', rMid, yBot - 22 * k, { color: on ? CCF.ink : CCF.sub, fs: 8.2, weight: 800, align: 'center' })
  }

  return { g, capX: x2, capY: yc, hCap, meter: { x: rMid, y: yBot, h: hMet } }
}

/* ==================================================================== */
/*  I–t / U–t 追踪小图                                                   */
/* ==================================================================== */
/**
 * pts: [[t_ms, v], …]；tMax 决定横轴；yMax 纵轴上限
 * curT: 当前时刻（画游标）；markers: [{ t, label }] 画 τ / 5τ 竖虚线
 */
export function drawTrace(ctx, x, y, w, h, {
  title = '', unit = '', color = CCF.u, pts = [], tMax = 2500, yMax = 6, curT = null, markers = [], dashed = false,
} = {}) {
  ctx.save()
  ctx.fillStyle = 'rgba(10,17,29,0.72)'
  rr(ctx, x, y, w, h, 9)
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,170,215,0.22)'
  ctx.lineWidth = 1
  rr(ctx, x, y, w, h, 9)
  ctx.stroke()

  const padL = 30
  const padR = 8
  const padT = 18
  const padB = 16
  const ix = x + padL
  const iy = y + padT
  const iw = Math.max(10, w - padL - padR)
  const ih = Math.max(10, h - padT - padB)
  const X = (t) => ix + (Math.min(t, tMax) / tMax) * iw
  const Y = (v) => iy + ih - (Math.max(0, Math.min(v, yMax)) / yMax) * ih

  txt(ctx, title, x + 8, y + 11, { color: hexA(color, 0.95), fs: 7.8, weight: 900 })

  /* 网格 + 轴 */
  ctx.strokeStyle = 'rgba(140,175,210,0.13)'
  ctx.lineWidth = 0.8
  for (let i = 0; i <= 4; i += 1) {
    const gy = iy + (ih * i) / 4
    ctx.beginPath()
    ctx.moveTo(ix, gy)
    ctx.lineTo(ix + iw, gy)
    ctx.stroke()
  }
  ctx.strokeStyle = 'rgba(160,195,230,0.42)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(ix, iy)
  ctx.lineTo(ix, iy + ih)
  ctx.lineTo(ix + iw, iy + ih)
  ctx.stroke()

  /* 刻度文字 */
  const yLab = Number(yMax).toFixed(yMax >= 100 ? 0 : 1)
  txt(ctx, `${yLab}`, ix - 4, iy + 2, { color: 'rgba(170,195,220,0.6)', fs: 6.4, weight: 700, align: 'right', font: MONO })
  txt(ctx, '0', ix - 4, iy + ih, { color: 'rgba(170,195,220,0.6)', fs: 6.4, weight: 700, align: 'right', font: MONO })
  txt(ctx, `${(tMax / 1000).toFixed(1)} s`, ix + iw, iy + ih + 8, { color: 'rgba(170,195,220,0.6)', fs: 6.4, weight: 700, align: 'right', font: MONO })

  /* τ 等参考线 */
  for (const m of markers) {
    if (!(m.t >= 0) || m.t > tMax) continue
    const mx = X(m.t)
    ctx.save()
    ctx.setLineDash([3, 3])
    ctx.strokeStyle = 'rgba(183,148,246,0.55)'
    ctx.lineWidth = 0.9
    ctx.beginPath()
    ctx.moveTo(mx, iy)
    ctx.lineTo(mx, iy + ih)
    ctx.stroke()
    ctx.restore()
    txt(ctx, m.label, mx, iy + ih + 8, { color: 'rgba(200,175,250,0.9)', fs: 6.2, weight: 800, align: 'center', font: MONO })
  }

  /* 曲线 */
  if (pts.length > 1) {
    ctx.save()
    ctx.beginPath()
    ctx.rect(ix, iy - 1, iw, ih + 2)
    ctx.clip()
    ctx.beginPath()
    pts.forEach(([t, v], i) => {
      const px = X(t)
      const py = Y(v)
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    })
    ctx.strokeStyle = color
    ctx.lineWidth = 1.9
    ctx.lineJoin = 'round'
    if (dashed) ctx.setLineDash([4, 3])
    ctx.stroke()
    ctx.restore()
  }

  /* 游标 */
  if (curT != null && curT >= 0) {
    const cx2 = X(curT)
    ctx.strokeStyle = hexA(color, 0.85)
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(cx2, iy)
    ctx.lineTo(cx2, iy + ih)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(cx2, iy + ih, 2.4, 0, Math.PI * 2)
    ctx.fillStyle = color
    ctx.fill()
  }
  if (unit) txt(ctx, unit, x + w - 8, iy + 2, { color: hexA(color, 0.7), fs: 6.4, weight: 700, align: 'right' })
  ctx.restore()
}

/* ==================================================================== */
/*  虚位框（阶段① 未装器材的落位提示）                                   */
/* ==================================================================== */
export function drawGhost(ctx, { x, y, w, h, label, round = 7 }) {
  ctx.save()
  ctx.setLineDash([6, 5])
  ctx.strokeStyle = 'rgba(160,200,235,0.5)'
  ctx.lineWidth = 1.3
  rr(ctx, x, y, w, h, round)
  ctx.stroke()
  ctx.restore()
  if (label) {
    txt(ctx, label, x + w / 2, y + h / 2, { color: 'rgba(198,218,240,0.72)', fs: 8.2, weight: 800, align: 'center' })
  }
}
