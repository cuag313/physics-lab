/**
 * electricPotentialRig.js — 「电势与电势差」共享画法（Tab1 暗场 / Tab2 描迹台共用唯一来源）
 *
 * 通用暗场底、场区框、电荷球、场线、探针、平行板、卡片 / 表格 / 图 / 横幅一律复用
 * electricFieldRig.js（同一套配色与几何），本文件只补「电势」这一课独有的画法：
 *   · 等势面（同心圆族 + 电势标签，虚线紫）
 *   · 平行板间的等距等势线 + U = E·d 标注
 *   · 做功路径（三条不同路径 + 移动电荷 + 累积功）
 *   · Tab2 描迹法台：实验木板 / 白纸 / 复写纸 / 导电纸（200×150 mm，1:1）/ 铜柱电极
 *     （Ø8×25 mm，间距 100 mm）/ 两根探针 / 灵敏电流计（Ø72 mm，中央零点）/ 6 V 电源 / 软导线
 *
 * 约定：
 *   ① 等势线一律紫色虚线（#B794F6），电势标签带单位 V，负号用 −；
 *   ② 场线仍用红→蓝（正电荷出发、终止于负电荷），与场强课一致；
 *   ③ 导电纸上的场线用「过两电极的圆族」精确画法，不逐点数值追踪（与等势圆正交）。
 */

import {
  rr, txt, FONT, MONO, hexA, EFC, efLayout, efStage, efGeom,
  drawSpace, drawFieldFrame, drawArrow, drawChargeBall, drawFieldLines, drawProbe,
  drawPlates, drawUniformField, drawCard, drawPill, drawTable, drawGraph, drawBanner, drawLegend, drawHead,
} from './electricFieldRig.js'
import { equipCircle, paperV, PAPER } from './electricPotentialModel.js'

export {
  rr, txt, FONT, MONO, hexA, EFC, efLayout, efStage, efGeom,
  drawSpace, drawFieldFrame, drawArrow, drawChargeBall, drawFieldLines, drawProbe,
  drawPlates, drawUniformField, drawCard, drawPill, drawTable, drawGraph, drawBanner, drawLegend, drawHead,
}

/* ==================== 等势面（同心圆族） ==================== */
/**
 * rings = [{ r(cm), V(V), strong? }]
 * opts.labelAt: 'top' | 'right' | 'bottom'；opts.alpha；opts.dash
 */
export function drawEquipRings(ctx, g, cx, cy, rings, { alpha = 1, labelAt = 'top', dash = [5, 4], width = 1.15 } = {}) {
  const { X, Y, box, s } = g
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.beginPath()
  rr(ctx, X(box.x0), Y(box.y1), box.w * s, box.h * s, 12)
  ctx.clip()
  ctx.setLineDash(dash)
  for (const ring of rings) {
    const R = ring.r * g.s
    if (!(R > 1.5)) continue
    ctx.beginPath()
    ctx.arc(g.X(cx), g.Y(cy), R, 0, Math.PI * 2)
    ctx.strokeStyle = ring.strong ? hexA('#B794F6', 0.9) : hexA('#B794F6', 0.52)
    ctx.lineWidth = ring.strong ? width + 0.5 : width
    ctx.stroke()
  }
  ctx.restore()

  for (const ring of rings) {
    const R = ring.r * g.s
    if (!(R > 16)) continue
    if (R > Math.min(g.box.w, g.box.h) * g.s * 0.5 - 10) continue
    const at = ring.at || labelAt
    let lx = g.X(cx)
    let ly = g.Y(cy) - R - 2
    let align = 'center'
    if (at === 'right') { lx = g.X(cx) + R + 4; ly = g.Y(cy); align = 'left' }
    else if (at === 'bottom') { ly = g.Y(cy) + R + 9; align = 'center' }
    const text = `${ring.V >= 0 ? '' : '−'}${Math.abs(ring.V)} V`
    txt(ctx, text, lx, ly, {
      color: hexA('#C7A8FF', 0.92), fs: 8.2, weight: 800, align, font: MONO,
    })
  }
}

/** 探针 + 电势读数（不做 E 箭头） */
export function drawProbeV(ctx, g, p, { label = 'P', V = 0, color = EFC.cyan, dy = -14, dx = 0 } = {}) {
  const x = g.X(p.x)
  const y = g.Y(p.y)
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = 1.3
  ctx.beginPath()
  ctx.arc(x, y, 4.2, 0, Math.PI * 2)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x - 7, y)
  ctx.lineTo(x + 7, y)
  ctx.moveTo(x, y - 7)
  ctx.lineTo(x, y + 7)
  ctx.stroke()
  ctx.restore()
  drawPill(ctx, x + dx, y + dy, `${label}  φ = ${V >= 0 ? '' : '−'}${Math.abs(V)} V`, {
    color: V >= 0 ? EFC.ink : EFC.neg, fs: 8.4,
  })
}

/* ==================== 平行板：等距等势线 ==================== */
/** 平行板 + 板间等距等势线（等电势差）+ U 标注 */
export function drawPlateEquip(ctx, g, { cx = 0, cy = 0, d = 3, len = 20, U = 300, n = 5 } = {}) {
  drawPlates(ctx, g, { cx, cy, d, len, labels: true })
  const topY = cy + d / 2
  const botY = cy - d / 2
  ctx.save()
  ctx.setLineDash([5, 4])
  ctx.lineWidth = 1.1
  for (let i = 1; i <= n; i += 1) {
    const y = botY + (d * i) / (n + 1)
    ctx.strokeStyle = hexA('#B794F6', i === 1 || i === n ? 0.62 : 0.4)
    ctx.beginPath()
    ctx.moveTo(g.X(cx - len / 2 + 1.2), g.Y(y))
    ctx.lineTo(g.X(cx + len / 2 - 1.2), g.Y(y))
    ctx.stroke()
  }
  ctx.restore()
  // 一侧标注电势（上板 U、下板 0）
  txt(ctx, `${U} V`, g.X(cx - len / 2) - 6, g.Y(topY) - 4, { color: EFC.pos, fs: 8.2, weight: 800, align: 'right', font: MONO })
  txt(ctx, '0 V', g.X(cx - len / 2) - 6, g.Y(botY) + 10, { color: EFC.neg, fs: 8.2, weight: 800, align: 'right', font: MONO })
}

/* ==================== 做功路径 ==================== */
/** pts = [[x,y],…]（cm）；progress 0~1 沿折线前进；返回当前点 */
export function drawWorkPath(ctx, g, pts, { progress = 1, color = EFC.amber, width = 2.1, dash = [6, 5], alpha = 1 } = {}) {
  if (!pts || pts.length < 2) return null
  const segs = []
  let total = 0
  for (let i = 1; i < pts.length; i += 1) {
    const a = pts[i - 1]
    const b = pts[i]
    const L = Math.hypot(b[0] - a[0], b[1] - a[1])
    segs.push({ a, b, L, acc: total })
    total += L
  }
  const reach = Math.max(0, Math.min(1, progress)) * total

  ctx.save()
  ctx.globalAlpha = alpha
  ctx.lineWidth = width
  ctx.lineCap = 'round'
  ctx.strokeStyle = hexA('#FFC94D', 0.32)
  ctx.setLineDash(dash)
  ctx.beginPath()
  ctx.moveTo(g.X(pts[0][0]), g.Y(pts[0][1]))
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(g.X(pts[i][0]), g.Y(pts[i][1]))
  ctx.stroke()

  ctx.setLineDash([])
  ctx.strokeStyle = hexA(color, 0.95)
  ctx.beginPath()
  ctx.moveTo(g.X(pts[0][0]), g.Y(pts[0][1]))
  let cur = pts[0]
  for (const s of segs) {
    if (reach >= s.acc + s.L) {
      ctx.lineTo(g.X(s.b[0]), g.Y(s.b[1]))
      cur = s.b
    } else if (reach > s.acc) {
      const t = (reach - s.acc) / s.L
      const x = s.a[0] + (s.b[0] - s.a[0]) * t
      const y = s.a[1] + (s.b[1] - s.a[1]) * t
      ctx.lineTo(g.X(x), g.Y(y))
      cur = [x, y]
      break
    } else break
  }
  ctx.stroke()
  ctx.restore()
  return cur
}

/* ==================== Tab2：描迹法实验台 ==================== */
export const T2G = {
  board: { cx: 2, cy: 2.4, w: 24, h: 16.5 },       // 实验木板 240×165 mm
  paper: { cx: 2, cy: 2.4, w: 20, h: 15 },         // 导电纸 200×150 mm（1:1）
  elec: { y: 2.4, dx: 5, r: 0.4, h: 1.6 },         // 铜柱 Ø8×25 mm，间距 100 mm
  galvo: { cx: 19.4, cy: 4.6, R: 3.5 },            // 灵敏电流计 表盘 Ø72 mm（置于木板右侧空处，左右平衡）
  src: { cx: -16.4, cy: -4.6, w: 9, h: 9.26 },      // 6 V 蓄电池（三格 2 V，机壳 90 mm 宽，1:1 实拍）
  refDot: { y: 2.4 },
}

/** 实验台台面（深色木 + 前缘高光） */
export function drawBench(ctx, g) {
  const x0 = g.X(-21.5)
  const x1 = g.X(25)
  const yTop = g.Y(13.4)
  const yBot = g.Y(-10.2)
  ctx.save()
  const grad = ctx.createLinearGradient(0, yTop, 0, yBot)
  grad.addColorStop(0, 'rgba(58,42,30,0.96)')
  grad.addColorStop(0.5, 'rgba(42,30,22,0.96)')
  grad.addColorStop(1, 'rgba(28,20,15,0.96)')
  ctx.fillStyle = grad
  rr(ctx, x0, yTop, x1 - x0, yBot - yTop, 10)
  ctx.fill()
  ctx.strokeStyle = 'rgba(216,178,106,0.20)'
  ctx.lineWidth = 1.4
  rr(ctx, x0, yTop, x1 - x0, yBot - yTop, 10)
  ctx.stroke()
  // 木纹
  ctx.strokeStyle = 'rgba(255,220,170,0.05)'
  ctx.lineWidth = 0.8
  for (let i = 0; i < 7; i += 1) {
    const y = yTop + 8 + i * 9
    ctx.beginPath()
    ctx.moveTo(x0 + 12, y)
    ctx.bezierCurveTo(g.X(-6), y + 3, g.X(10), y - 3, x1 - 12, y + 1)
    ctx.stroke()
  }
  ctx.restore()
}

/** 导电纸中心（设计坐标 cm）：木板中心右上偏一点，电极以纸心为原点 ±5 cm */
export const PAPER_C = { x: 3.15, y: 1.4 }

/** 实验木板（含白纸 / 复写纸 / 导电纸三层，角落掀起） */
export function drawPaperBoard(ctx, g, { board = true, carbon = true, paper = true, paperAlpha = 1 } = {}) {
  const B = T2G.board
  const P = T2G.paper
  ctx.save()
  if (board) {
    const x = g.X(B.cx - B.w / 2)
    const y = g.Y(B.cy + B.h / 2)
    const w = B.w * g.s
    const h = B.h * g.s
    const grad = ctx.createLinearGradient(0, y, 0, y + h)
    grad.addColorStop(0, '#B98B55')
    grad.addColorStop(0.35, '#A5763F')
    grad.addColorStop(1, '#7E582C')
    ctx.fillStyle = grad
    rr(ctx, x, y, w, h, 6)
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,226,178,0.30)'
    ctx.lineWidth = 1.2
    rr(ctx, x, y, w, h, 6)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(70,44,18,0.16)'
    ctx.lineWidth = 0.8
    for (let i = 1; i < 8; i += 1) {
      const yy = y + (h * i) / 8
      ctx.beginPath()
      ctx.moveTo(x + 5, yy)
      ctx.bezierCurveTo(x + w * 0.35, yy + 2, x + w * 0.7, yy - 2, x + w - 5, yy)
      ctx.stroke()
    }
  }
  if (paper || carbon) {
    // 白纸（底层，比导电纸略大一圈）
    const wp = g.X(2 - 10.6)
    const hp = g.Y(2.4 + 7.9)
    ctx.fillStyle = 'rgba(244,248,252,0.94)'
    rr(ctx, wp, hp, 21.2 * g.s, 15.8 * g.s, 3)
    ctx.fill()
    ctx.strokeStyle = 'rgba(150,180,205,0.55)'
    ctx.lineWidth = 0.9
    rr(ctx, wp, hp, 21.2 * g.s, 15.8 * g.s, 3)
    ctx.stroke()
  }
  if (carbon) {
    const cx0 = g.X(PAPER_C.x - 0.55 - P.w / 2)
    const cy0 = g.Y(PAPER_C.y + 0.5 + P.h / 2)
    ctx.fillStyle = '#20303E'
    rr(ctx, cx0, cy0, P.w * g.s, P.h * g.s, 3)
    ctx.fill()
    ctx.strokeStyle = 'rgba(160,200,235,0.22)'
    ctx.lineWidth = 1
    rr(ctx, cx0, cy0, P.w * g.s, P.h * g.s, 3)
    ctx.stroke()
  }
  if (paper) {
    const x = g.X(PAPER_C.x - P.w / 2)
    const y = g.Y(PAPER_C.y + P.h / 2)
    const w = P.w * g.s
    const h = P.h * g.s
    ctx.save()
    ctx.globalAlpha = paperAlpha
    const grad = ctx.createLinearGradient(0, y, 0, y + h)
    grad.addColorStop(0, 'rgba(238,244,250,0.97)')
    grad.addColorStop(1, 'rgba(206,220,232,0.97)')
    ctx.fillStyle = grad
    rr(ctx, x, y, w, h, 3)
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.72)'
    ctx.lineWidth = 1
    rr(ctx, x, y, w, h, 3)
    ctx.stroke()
    // 2 cm 方格（导电纸背面印的坐标格）
    ctx.strokeStyle = 'rgba(90,140,180,0.18)'
    ctx.lineWidth = 0.5
    ctx.beginPath()
    for (let u = -P.w / 2; u <= P.w / 2 + 0.01; u += 2) {
      ctx.moveTo(g.X(PAPER_C.x + u), g.Y(PAPER_C.y - P.h / 2))
      ctx.lineTo(g.X(PAPER_C.x + u), g.Y(PAPER_C.y + P.h / 2))
    }
    for (let v = -P.h / 2; v <= P.h / 2 + 0.01; v += 2) {
      ctx.moveTo(g.X(PAPER_C.x - P.w / 2), g.Y(PAPER_C.y + v))
      ctx.lineTo(g.X(PAPER_C.x + P.w / 2), g.Y(PAPER_C.y + v))
    }
    ctx.stroke()
    // 右上角掀起
    ctx.beginPath()
    ctx.moveTo(x + w - 18, y)
    ctx.lineTo(x + w, y)
    ctx.lineTo(x + w, y + 16)
    ctx.closePath()
    ctx.fillStyle = 'rgba(255,255,255,0.9)'
    ctx.fill()
    ctx.restore()
  }
  ctx.restore()
}

/** 铜柱电极（Ø8×25 mm）+ 顶端接线柱 */
export function drawCopperPost(ctx, g, x, y, { sign = 1 } = {}) {
  const r = T2G.elec.r * g.s
  const h = T2G.elec.h * g.s
  const X = g.X(x)
  const Y = g.Y(y)
  ctx.save()
  // 柱体
  const grad = ctx.createLinearGradient(X - r, 0, X + r, 0)
  grad.addColorStop(0, '#8A5A22')
  grad.addColorStop(0.35, '#E8B96D')
  grad.addColorStop(0.62, '#C98F3F')
  grad.addColorStop(1, '#7C4F1C')
  ctx.fillStyle = grad
  rr(ctx, X - r, Y - h, r * 2, h, r * 0.55)
  ctx.fill()
  // 顶面椭圆
  ctx.beginPath()
  ctx.ellipse(X, Y - h, r, r * 0.42, 0, 0, Math.PI * 2)
  ctx.fillStyle = '#F2CE92'
  ctx.fill()
  ctx.strokeStyle = 'rgba(90,55,18,0.5)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  // 底座阴影
  ctx.beginPath()
  ctx.ellipse(X, Y + 1, r * 1.15, r * 0.4, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(20,12,6,0.35)'
  ctx.fill()
  // 接线柱
  ctx.beginPath()
  ctx.arc(X, Y - h - r * 0.9, r * 0.55, 0, Math.PI * 2)
  ctx.fillStyle = sign > 0 ? '#E14B3C' : '#3F7FC4'
  ctx.fill()
  ctx.restore()
  txt(ctx, sign > 0 ? '+' : '−', X, Y - h - r * 0.6, { color: '#FFFFFF', fs: 8.6, weight: 900, align: 'center' })
}

/** 探针（细钢针 + 绝缘柄），p 为针尖 */
export function drawProbeRod(ctx, g, p, { label = '', color = EFC.cyan, active = false } = {}) {
  const x = g.X(p.x)
  const y = g.Y(p.y)
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(x + 0.6 * g.s * 0.35, y - 3.4 * g.s * 0.35 - 6)
  ctx.stroke()
  // 绝缘柄
  ctx.strokeStyle = active ? EFC.amber : '#C8D3DE'
  ctx.lineWidth = 5
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x + 2.1, y - 12)
  ctx.lineTo(x + 4.6, y - 34)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.45)'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(x + 1.2, y - 13)
  ctx.lineTo(x + 3.6, y - 33)
  ctx.stroke()
  // 针尖落点
  ctx.beginPath()
  ctx.arc(x, y, 2.1, 0, Math.PI * 2)
  ctx.fillStyle = color
  ctx.fill()
  ctx.restore()
  if (label) txt(ctx, label, x + 7, y - 37, { color: hexA('#E8F2FC', 0.9), fs: 7.8, weight: 800 })
}

/* ── 灵敏电流计：直接借用 NB 原厂 1:1 实拍器件 ──
 * 素材：D:\NB物理实验 原图集 iconsnewname/电流表_6.png 裁出的 fig/ammeter6_c.png
 * （与电学 SVG 沙盒里那只 ammeter 是同一件器材、同一张图）。
 * 画法照 electricSvgInstruments 的既定做法：**实拍机身打底 → 白盘矢量重绘盖住图里印死的
 * 指针 → 自己画 −50..0..50 中央零位弧刻度 + 会动的红针**，这样既有照片的机壳/底座铭牌/
 * 黑红接线柱，针又能跟着 Δφ 走。
 * 几何全部按 256×256 原图逐像素实测（与 electricSvgInstruments 的 CZ 表同源）：
 *   机壳 12..244 × 6..196、底座 4..252 × 196..248；白面 25,27–231,170；轴心 (128,164)；
 *   刻度弧 r = 93 + 9·t²（t = |θ−270°| / 53°）；21 根齿 216.3°…324.2°，长齿=数字、间隔 10.78°；
 *   数字半径 111~121.5；黑/红两柱 59.5 / 196.5 @ y194。
 * 实物尺度：机壳宽 248 px ↔ 8.12 cm（2.32R），与 NB 真机约 84 mm 宽一致。
 */
const GALVO_ART = '/physics-lab/assets/equipment/fig/ammeter6_c.png?v=20261120f'
const GALVO_IMG = (() => {
  if (typeof window === 'undefined' || typeof window.Image !== 'function') return null
  const im = new window.Image()
  im.decoding = 'async'
  im.src = GALVO_ART
  return im
})()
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

/** 电流计的屏幕几何（表体、两柱、针轴），供导线落点复用，避免场景里再算一遍 */
export function galvoSolid(g) {
  const G = T2G.galvo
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

/** 灵敏电流计（NB 同款 1:1，中央零点 −50..0..50）：frac −1~1 为指针偏转比例 */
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
  const ink = '#777c81'
  const tickInk = '#6d7378'

  ctx.save()
  /* ① 实拍机身（黑壳 + 底座「−500~500」铭牌 + 黑/红接线柱 + 镀铬轴帽），原图直贴 */
  const ready = GALVO_IMG && GALVO_IMG.complete && GALVO_IMG.naturalWidth > 0
  if (ready) {
    ctx.drawImage(GALVO_IMG, ox, oy, 256 * k, 256 * k)
  } else {
    // 首帧图还没解码完：同一轮廓的矢量黑壳顶一下，不闪空
    ctx.fillStyle = '#242B34'
    rr(ctx, PX(12), PY(6), 232 * k, 190 * k, 6 * k)
    ctx.fill()
    ctx.fillStyle = '#1A2027'
    rr(ctx, PX(4), PY(196), 248 * k, 52 * k, 5 * k)
    ctx.fill()
  }

  /* ② 白盘：盖住实拍图里印死的那根指针，再画自己的刻度与针 */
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

  /* ③ 刻度弧（抛物线拱，不共心）+ 21 根垂直于弧的齿 */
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
    ctx.strokeStyle = major ? '#4b5056' : tickInk
    ctx.lineWidth = Math.max(0.6, (major ? 2.2 : 1.7) * k)
    ctx.stroke()
  })

  /* ④ 数字（字基线压在长齿上，随弧旋转）+ 两端「−」「+」+ 单位 mA */
  const fs = Math.max(3.4, 12 * k)
  ctx.fillStyle = ink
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

  /* ⑤ 针：中央零点指向正上，左右各 52.5° 满偏（正 Δφ 向右偏） */
  const ang = rad(270 + Math.max(-1, Math.min(1, frac)) * 52.5)
  const LEN = 101 * k
  ctx.strokeStyle = '#D01F24'
  ctx.lineWidth = Math.max(1, 1.45 * k)
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(hx, hy)
  ctx.lineTo(hx + Math.cos(ang) * LEN, hy + Math.sin(ang) * LEN)
  ctx.stroke()
  // 镀铬轴帽（原图是扁圆，不是正圆）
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

/* ── 6 V 蓄电池：同样借 NB 原厂实拍（fig/accumulator_c.png，电学 SVG 沙盒里的「蓄电池」是同一张图）
 * 真机口径：中学实验用 6 V 铅蓄电池（三格 2 V 串联），机壳约 90 mm 宽 → 场景内 9.0 cm，1:1。
 * 照片 175×180：两柱中心按 SVG 沙盒的 4 倍 1:1 实测量回推 —— 左柱 0.273W、右柱 0.707W、柱帽顶 0.058H。
 * 柱帽就是照片上的金属柱，不再补红黑圆环（与沙盒一致）。
 */
const ACCUM_ART = '/physics-lab/assets/equipment/fig/accumulator_c.png?v=20261120f'
const ACCUM_IMG = (() => {
  if (typeof window === 'undefined' || typeof window.Image !== 'function') return null
  const im = new window.Image()
  im.decoding = 'async'
  im.src = ACCUM_ART
  return im
})()

/** 蓄电池的屏幕几何（壳框 + 两柱），供导线落点复用 */
export function accumSolid(g) {
  const S = T2G.src
  const w = S.w * g.s
  const h = S.h * g.s
  const x = g.X(S.cx - S.w / 2)
  const y = g.Y(S.cy + S.h / 2)
  return {
    x, y, w, h,
    x0: x, x1: x + w, y0: y, y1: y + h,
    neg: { x: x + w * 0.273, y: y + h * 0.058 },
    pos: { x: x + w * 0.707, y: y + h * 0.058 },
  }
}

/** 6 V 蓄电池（三格铅蓄电池，NB 同款实拍） */
export function drawAccum6(ctx, g, { label = '6 V 蓄电池' } = {}) {
  const A = accumSolid(g)
  ctx.save()
  const ready = ACCUM_IMG && ACCUM_IMG.complete && ACCUM_IMG.naturalWidth > 0
  if (ready) {
    ctx.drawImage(ACCUM_IMG, A.x, A.y, A.w, A.h)
  } else {
    // 首帧兜底：同样轮廓的蓝壳 + 两根金属柱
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
    // 铭牌直接印在壳体正面下沿（蓝底白字），不另起一行 —— 壳体本身已经贴到台面边缘
    txt(ctx, label, (A.x0 + A.x1) / 2, A.y1 - 9, { color: 'rgba(255,255,255,0.86)', fs: 7.2, weight: 800, align: 'center' })
  }
}

/** 软导线（二次贝塞尔，带轻微垂度） */
export function drawLeadWire(ctx, x0, y0, x1, y1, color = 'rgba(220,90,70,0.9)', { sag = 0.18 } = {}) {
  const mx = (x0 + x1) / 2
  const my = (y0 + y1) / 2 + Math.abs(x1 - x0) * sag
  ctx.save()
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'
  ctx.lineWidth = 4
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x0, y0)
  ctx.quadraticCurveTo(mx, my + 1.5, x1, y1)
  ctx.stroke()
  ctx.strokeStyle = color
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.moveTo(x0, y0)
  ctx.quadraticCurveTo(mx, my, x1, y1)
  ctx.stroke()
  ctx.restore()
}

/** 纸面上的打点（描迹记录）：dots = [{x, y, v}]（cm，纸面坐标） */
export function drawPaperDots(ctx, g, dots, { highlight = -1 } = {}) {
  const off = PAPER_C
  dots.forEach((d, i) => {
    const X = g.X(d.x + off.x)
    const Y = g.Y(d.y + off.y)
    ctx.save()
    ctx.beginPath()
    ctx.arc(X, Y, i === highlight ? 3.4 : 2.6, 0, Math.PI * 2)
    ctx.fillStyle = i === highlight ? EFC.amber : 'rgba(46,68,92,0.9)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.restore()
  })
}

/** 导电纸上的等势线（阿波罗尼斯圆），纸面坐标 */
export function drawPaperEquip(ctx, g, v, { alpha = 0.85 } = {}) {
  const c = equipCircle(v)
  const off = PAPER_C
  ctx.save()
  ctx.setLineDash([5, 4])
  ctx.strokeStyle = hexA('#7B4FD0', alpha)
  ctx.lineWidth = 1.5
  if (!c) {
    // 中垂线（直线）
    ctx.beginPath()
    ctx.moveTo(g.X(off.x), g.Y(off.y - PAPER.h / 2))
    ctx.lineTo(g.X(off.x), g.Y(off.y + PAPER.h / 2))
    ctx.stroke()
    ctx.restore()
    return
  }
  ctx.beginPath()
  ctx.arc(g.X(c.cx + off.x), g.Y(off.y), c.r * g.s, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()
}

/** 导电纸上的电场线（过两电极的圆族，与等势圆正交） */
export function drawPaperFieldArcs(ctx, g, { a = PAPER.a, n = 5, alpha = 0.55 } = {}) {
  const off = PAPER_C
  const ya = g.Y(off.y)
  const xA = g.X(-a + off.x)
  const xB = g.X(a + off.x)
  ctx.save()
  ctx.strokeStyle = hexA('#FF8A7A', alpha)
  ctx.lineWidth = 1.1
  for (let i = 0; i < n; i += 1) {
    const cAbs = [1.2, 2.6, 4.6, 7.6, 12][i] || 12
    for (const sgn of [1, -1]) {
      const cyv = sgn * cAbs
      const R = Math.hypot(a, cyv)
      const cy = g.Y(off.y + cyv)
      ctx.beginPath()
      const a0 = Math.atan2(ya - cy, xA - g.X(off.x))
      const a1 = Math.atan2(ya - cy, xB - g.X(off.x))
      const ccw = a1 > a0
      ctx.arc(g.X(off.x), cy, R * g.s, a0, a1, ccw)
      ctx.stroke()
    }
  }
  ctx.restore()
}

/** 纸面电势数值小标（如 +2 V / 0 V / −2 V） */
export function drawPaperVLabel(ctx, g, x, y, v, { color = '#7B4FD0' } = {}) {
  const off = PAPER_C
  const a = Math.abs(v)
  const s = a >= 10 ? `${Math.round(a)}` : `${(Math.round(a * 100) / 100).toFixed(2)}`
  txt(ctx, `${v >= 0 ? '+' : '−'}${s} V`, g.X(x + off.x), g.Y(y + off.y), {
    color, fs: 7.6, weight: 800, align: 'center', font: MONO,
  })
}

/** 探针在纸上某点的电势（纸面坐标 → 实际 φ） */
export function probePaperV(x, y) {
  return paperV(x, y)
}

