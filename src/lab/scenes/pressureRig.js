/**
 * pressureRig.js — 「探究压力作用效果的影响因素」写实画法（Tab1 实验演示 / Tab2 自己动手 共用）
 *
 * 设计坐标：720 × 480，原点居中（x ∈ [-360, 360]，y ∈ [-240, 240]）。
 * 比例尺：PPC = 9.0 px/cm（先定 px/cm，再按实物 cm 折算；同一场景全部器材同一比例）：
 *   海绵块 24 × 16 × 6 cm     → 正面 216 × 54；顶面斜投影：进深 26 px、右偏 12 px
 *   小桌   桌面 8 × 8 × 0.6 cm → 72 × 72（顶面斜投影 6 × 13 px）× 5.4 px 厚
 *          桌腿 1 × 1 × 4 cm   → 9 × 36 px（4 条，外缘距桌边 0.25 cm）
 *   钩码   50 g（0.5 N）Ø2.6 × 2.0 cm → Ø23.4 × 18 px（+ 颈 3 + 提环）
 *   刻度尺 0–6 cm 立在海绵右侧，1 cm = 9 px
 *
 * 层叠/遮挡顺序（从前到后）：海绵正面 → 海绵顶面（含压痕/凹坑）→ 小桌后腿 → 桌面 → 钩码 → 小桌前腿 → 刻度尺与受力/压强标注。
 * 坐标系约定：
 *   TOP_Y  海绵顶面前沿 y（116）
 *   RIM_Y  桌面足迹前沿在顶面上的投影 y（109.5）——「原顶面高度」，刻度尺 0 刻度与凹陷深度都从这里量
 *   压入后，小桌受压面（正放=四腿脚 / 倒放=桌面底面）前沿落到 RIM_Y + d（d = 凹陷深度 cm × PPC）
 */

import { rr, txt, card, tagC, drawGhost } from './densityRig'
import { drawFrictionRoom } from './frictionRig'
import {
  TABLE, HOOK, SPONGE, WEIGHT_MAX,
  forceN, indentCm, pressurePa, formatPa, formatIndent, formatForce,
} from './pressureModel'

export { rr, txt, card, tagC, drawGhost }
export const FONT = '"Microsoft YaHei", "PingFang SC", sans-serif'

export const PPC = 9.0
export const TABLE_Y = 170
export const SX = -30 // 海绵正面中心 x
export const SPONGE_W = 216 // 24 cm
export const SPONGE_H = 54 // 6 cm
export const TOP_DX = 12
export const TOP_DY = 26
export const TOP_Y = TABLE_Y - SPONGE_H // 116
/** 桌面底面/四腿投影足迹：前沿 y = RIM_Y，前沿 x ∈ [FX−36, FX+36]；后沿上移 13、右偏 6 */
export const RIM_Y = TOP_Y - (TOP_DY * (SPONGE.wCm - TABLE.topCm)) / 2 / SPONGE.wCm // 109.5
export const FX = SX + (TOP_DX * (SPONGE.wCm - TABLE.topCm)) / 2 / SPONGE.wCm // -27
export const FOOT = { fx: FX, half: (TABLE.topCm * PPC) / 2, dx: (TOP_DX * TABLE.topCm) / SPONGE.wCm, dy: (TOP_DY * TABLE.topCm) / SPONGE.wCm }
export const LEG_W = TABLE.legCm * PPC // 9
export const LEG_H = TABLE.legHCm * PPC // 36
export const SLAB_T = TABLE.topThickCm * PPC // 5.4
export const SLAB_W = TABLE.topCm * PPC // 72
/** 桌腿中心到桌面中心线的水平距离：36 − (0.25 + 0.5)×9 = 29.25 */
export const LEG_DX = FOOT.half - (TABLE.legInsetCm + TABLE.legCm / 2) * PPC
export const HOOK_R = (HOOK.diaCm * PPC) / 2 // 11.7
export const HOOK_BODY_H = 2.0 * PPC // 18（柱体 2.0 cm，颈+提环另计）
export const HOOK_GAP = 12.5 // 两只并排的间距（中心到中线），净距 2×12.5 − 23.4 = 1.6 px

/* ------------------------------------------------------------------ */
/* 几何                                                                */
/* ------------------------------------------------------------------ */

/**
 * 小桌（含桌面上的钩码）在当前朝向、砝码数、凹陷深度、悬空高度下的全部关键坐标。
 * @param {'legs'|'top'} orient 正放（四腿朝下）/ 倒放（桌面朝下）
 * @param {number} weightCount 钩码数 0..2
 * @param {number} sinkCm 凹陷深度 cm（未压入时传 0）
 * @param {number} liftCm 悬空高度 cm（Tab2 未压入时提起，默认 0）
 */
export function tableGeom(orient = 'legs', weightCount = 0, sinkCm = 0, liftCm = 0) {
  const { fx, half, dx, dy } = FOOT
  const d = Math.max(0, sinkCm) * PPC
  const lift = Math.max(0, liftCm) * PPC
  const baseY = RIM_Y - lift + d // 受压面（腿脚 / 桌面底面）前沿 y
  let slabBottomY
  let slabTopY
  if (orient === 'legs') {
    slabBottomY = baseY - LEG_H
    slabTopY = slabBottomY - SLAB_T
  } else {
    slabBottomY = baseY
    slabTopY = baseY - SLAB_T
  }
  const spanX = fx + dx / 2 // 上表面斜投影中心 x（足迹前后面中心的中点）
  const baseCenterY = slabTopY - dy * 0.5 // 上表面中心 y（钩码站立面）
  const n = Math.max(0, Math.min(WEIGHT_MAX, Math.round(weightCount) || 0))
  const wCxs = n >= 2 ? [spanX - HOOK_GAP, spanX + HOOK_GAP] : [spanX]
  return {
    orient, fx, half, dx, dy, d, lift, baseY, slabBottomY, slabTopY,
    frontLegXs: [fx - LEG_DX, fx + LEG_DX],
    backLegXs: [fx - LEG_DX + dx, fx + LEG_DX + dx],
    weightBaseY: baseCenterY,
    weightCxs: wCxs,
    weightCount: n,
  }
}

/* ------------------------------------------------------------------ */
/* 背景                                                                */
/* ------------------------------------------------------------------ */

export function drawPressureRoom(ctx, W = 720, H = 480) {
  drawFrictionRoom(ctx, W, H)
  // 额外一层柔和光斑，让海绵区域成为视觉中心
  ctx.save()
  const g = ctx.createRadialGradient(SX, 110, 10, SX, 110, 260)
  g.addColorStop(0, 'rgba(255,255,255,0.42)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(-W / 2, -H / 2, W, TABLE_Y + H / 2)
  ctx.restore()
}

/* ------------------------------------------------------------------ */
/* 海绵（含压痕 / 凹坑）                                                */
/* ------------------------------------------------------------------ */

function makePores(seed, n, x0, x1, y0, y1, rMin, rMax) {
  let s = seed
  const rnd = () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
  const out = []
  for (let i = 0; i < n; i++) {
    const x = x0 + rnd() * (x1 - x0)
    const y = y0 + rnd() * (y1 - y0)
    const r = rMin + rnd() * (rMax - rMin)
    out.push([x, y, r, r * (0.55 + rnd() * 0.45), rnd() * Math.PI])
  }
  return out
}
const FRONT_PORES = makePores(20261220, 34, SX - 102, SX + 102, TOP_Y + 6, TABLE_Y - 6, 1.0, 3.4)
const TOP_PORES = makePores(777, 16, SX - 98, SX + 100, TOP_Y - 22, TOP_Y - 4, 0.9, 2.6)

/** 正放的腿窝：压痕椭圆 + 深色通道（床面在通道里，桌腿画在其上遮住中间，只露两侧暗边） */
function drawDimple(ctx, lx, ly, d) {
  if (d < 0.3) return
  ctx.save()
  // 通道
  const grd = ctx.createLinearGradient(0, ly - 0.5, 0, ly + d + 1.5)
  grd.addColorStop(0, 'rgba(92,62,10,0.66)')
  grd.addColorStop(0.7, 'rgba(126,90,20,0.50)')
  grd.addColorStop(1, 'rgba(160,118,34,0.42)')
  ctx.fillStyle = grd
  rr(ctx, lx - 6.6, ly - 0.6, 13.2, d + 2.0, 2.4)
  ctx.fill()
  // 压痕椭圆（边缘被压下形成的小坑）
  ctx.beginPath()
  ctx.ellipse(lx, ly + 0.3, 9.2, 3.4, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(104,72,14,0.62)'
  ctx.fill()
  // 坑沿高光（海绵被挤起的一圈）
  ctx.beginPath()
  ctx.ellipse(lx, ly - 0.8, 10.8, 4.2, 0, Math.PI * 1.08, Math.PI * 1.92)
  ctx.strokeStyle = 'rgba(255,248,205,0.75)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  ctx.restore()
}

/** 倒放的整桌面压坑：后壁 + 左内壁可见，坑底会被桌面盖住 */
function drawPit(ctx, g, d) {
  if (d < 0.15) return
  const { fx, half, dx, dy } = g
  const rim = RIM_Y - g.lift
  ctx.save()
  // 后（远）壁
  ctx.beginPath()
  ctx.moveTo(fx - half + dx, rim - dy)
  ctx.lineTo(fx + half + dx, rim - dy)
  ctx.lineTo(fx + half + dx, rim - dy + d)
  ctx.lineTo(fx - half + dx, rim - dy + d)
  ctx.closePath()
  const gb = ctx.createLinearGradient(0, rim - dy, 0, rim - dy + d)
  gb.addColorStop(0, '#9E7A26')
  gb.addColorStop(1, '#B58D33')
  ctx.fillStyle = gb
  ctx.fill()
  // 左内壁
  ctx.beginPath()
  ctx.moveTo(fx - half, rim)
  ctx.lineTo(fx - half + dx, rim - dy)
  ctx.lineTo(fx - half + dx, rim - dy + d)
  ctx.lineTo(fx - half, rim + d)
  ctx.closePath()
  ctx.fillStyle = '#C39B3A'
  ctx.fill()
  // 坑底
  ctx.beginPath()
  ctx.moveTo(fx - half, rim + d)
  ctx.lineTo(fx + half, rim + d)
  ctx.lineTo(fx + half + dx, rim - dy + d)
  ctx.lineTo(fx - half + dx, rim - dy + d)
  ctx.closePath()
  ctx.fillStyle = '#D8B247'
  ctx.fill()
  // 坑沿：前沿亮线
  ctx.strokeStyle = 'rgba(255,249,214,0.78)'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(fx - half, rim + 0.2)
  ctx.lineTo(fx + half, rim + 0.2)
  ctx.stroke()
  // 坑沿：右沿暗线（压出的台阶）
  ctx.strokeStyle = 'rgba(110,78,18,0.55)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(fx + half, rim)
  ctx.lineTo(fx + half + dx, rim - dy)
  ctx.stroke()
  ctx.restore()
}

/**
 * 画海绵（不含小桌与钩码）。
 * @param {object} o
 * @param {'legs'|'top'} [o.orient] 压入方式（决定压痕形状）
 * @param {number} [o.sinkCm] 凹陷深度 cm（未压入传 0：不画压痕）
 */
export function drawSponge(ctx, { orient = 'legs', sinkCm = 0 } = {}) {
  const d = Math.max(0, sinkCm) * PPC
  const x0 = SX - SPONGE_W / 2
  const x1 = SX + SPONGE_W / 2
  ctx.save()
  // 桌面上的投影
  ctx.fillStyle = 'rgba(70,52,24,0.20)'
  ctx.beginPath()
  ctx.ellipse(SX + 5, TABLE_Y + 1.5, SPONGE_W / 2 + 4, 5, 0, 0, Math.PI * 2)
  ctx.fill()

  // 顶面
  ctx.beginPath()
  ctx.moveTo(x0, TOP_Y)
  ctx.lineTo(x1, TOP_Y)
  ctx.lineTo(x1 + TOP_DX, TOP_Y - TOP_DY)
  ctx.lineTo(x0 + TOP_DX, TOP_Y - TOP_DY)
  ctx.closePath()
  const tg = ctx.createLinearGradient(0, TOP_Y - TOP_DY, 0, TOP_Y)
  tg.addColorStop(0, '#FDEBA0')
  tg.addColorStop(1, '#F9DE7C')
  ctx.fillStyle = tg
  ctx.fill()
  ctx.save()
  ctx.clip()
  for (const [px, py, ra, rb, rot] of TOP_PORES) {
    ctx.beginPath()
    ctx.ellipse(px, py, ra, rb, rot, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(176,128,28,0.26)'
    ctx.fill()
  }
  ctx.restore()

  // 压痕 / 凹坑
  if (d > 0.15) {
    if (orient === 'legs') {
      const g = tableGeom('legs', 0, sinkCm)
      drawDimple(ctx, g.frontLegXs[0], RIM_Y, d)
      drawDimple(ctx, g.frontLegXs[1], RIM_Y, d)
      drawDimple(ctx, g.backLegXs[0], RIM_Y - FOOT.dy, d)
      drawDimple(ctx, g.backLegXs[1], RIM_Y - FOOT.dy, d)
    } else {
      drawPit(ctx, tableGeom('top', 0, sinkCm), d)
    }
  }

  // 顶面轮廓
  ctx.beginPath()
  ctx.moveTo(x0, TOP_Y)
  ctx.lineTo(x1, TOP_Y)
  ctx.lineTo(x1 + TOP_DX, TOP_Y - TOP_DY)
  ctx.lineTo(x0 + TOP_DX, TOP_Y - TOP_DY)
  ctx.closePath()
  ctx.strokeStyle = '#C9A433'
  ctx.lineWidth = 1.3
  ctx.stroke()

  // 正面（圆角底部）
  rr(ctx, x0, TOP_Y, SPONGE_W, SPONGE_H, 4)
  const fg = ctx.createLinearGradient(0, TOP_Y, 0, TABLE_Y)
  fg.addColorStop(0, '#F9E27F')
  fg.addColorStop(0.55, '#EFC955')
  fg.addColorStop(1, '#DDB53E')
  ctx.fillStyle = fg
  ctx.fill()
  ctx.save()
  rr(ctx, x0, TOP_Y, SPONGE_W, SPONGE_H, 4)
  ctx.clip()
  // 顶端高光
  ctx.fillStyle = 'rgba(255,252,225,0.55)'
  ctx.fillRect(x0, TOP_Y, SPONGE_W, 2.4)
  // 底部暗边
  ctx.fillStyle = 'rgba(130,92,20,0.22)'
  ctx.fillRect(x0, TABLE_Y - 6, SPONGE_W, 6)
  // 正面孔洞
  for (const [px, py, ra, rb, rot] of FRONT_PORES) {
    ctx.beginPath()
    ctx.ellipse(px, py, ra, rb, rot, 0, Math.PI * 2)
    ctx.fillStyle = ra > 2.6 ? 'rgba(150,104,20,0.30)' : 'rgba(165,118,26,0.22)'
    ctx.fill()
    ctx.beginPath()
    ctx.ellipse(px - ra * 0.2, py - rb * 0.25, ra * 0.45, rb * 0.4, rot, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255,246,205,0.35)'
    ctx.fill()
  }
  ctx.restore()
  rr(ctx, x0, TOP_Y, SPONGE_W, SPONGE_H, 4)
  ctx.strokeStyle = '#B8901F'
  ctx.lineWidth = 1.5
  ctx.stroke()
  // 正面顶沿（顶面与正面的折线）加深
  ctx.strokeStyle = 'rgba(150,108,22,0.75)'
  ctx.lineWidth = 1.1
  ctx.beginPath()
  ctx.moveTo(x0 + 3, TOP_Y)
  ctx.lineTo(x1 - 3, TOP_Y)
  ctx.stroke()
  ctx.restore()
}

/* ------------------------------------------------------------------ */
/* 钩码（50 g，Ø23.4 × 18 px + 颈 3 + 提环）                            */
/* ------------------------------------------------------------------ */

export function drawHook50(ctx, cx, baseY) {
  const r = HOOK_R
  const h = HOOK_BODY_H
  ctx.save()
  // 投影
  ctx.fillStyle = 'rgba(60,40,10,0.18)'
  ctx.beginPath()
  ctx.ellipse(cx, baseY + 1, r + 1.2, 3.2, 0, 0, Math.PI * 2)
  ctx.fill()
  // 提环
  const ringY = baseY - h - 3 - 4.4
  ctx.strokeStyle = '#a8853a'
  ctx.lineWidth = 2.3
  ctx.beginPath()
  ctx.arc(cx, ringY, 4.4, 0, Math.PI * 2)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,242,196,0.75)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.arc(cx - 0.5, ringY - 0.4, 3.8, Math.PI * 1.05, Math.PI * 1.7)
  ctx.stroke()
  // 颈
  const ng = ctx.createLinearGradient(cx - r * 0.5, 0, cx + r * 0.5, 0)
  ng.addColorStop(0, '#b88f3c')
  ng.addColorStop(0.45, '#f0d98f')
  ng.addColorStop(1, '#a67f2e')
  ctx.fillStyle = ng
  rr(ctx, cx - r * 0.5, baseY - h - 3.2, r, 3.8, 1.2)
  ctx.fill()
  // 柱体
  const g = ctx.createLinearGradient(cx - r, 0, cx + r, 0)
  g.addColorStop(0, '#9b7427')
  g.addColorStop(0.16, '#e6c979')
  g.addColorStop(0.42, '#f7e6a6')
  g.addColorStop(0.72, '#cf9f3f')
  g.addColorStop(1, '#8d6720')
  ctx.fillStyle = g
  rr(ctx, cx - r, baseY - h, r * 2, h, 3)
  ctx.fill()
  // 顶面椭圆
  ctx.fillStyle = '#f3de97'
  ctx.beginPath()
  ctx.ellipse(cx, baseY - h + 0.8, r, 3.4, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,88,25,0.55)'
  ctx.lineWidth = 0.9
  ctx.stroke()
  // 底边暗线 + 侧高光
  ctx.fillStyle = 'rgba(90,62,12,0.35)'
  rr(ctx, cx - r, baseY - 3.0, r * 2, 3.0, 1.4)
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,250,220,0.5)'
  ctx.lineWidth = 0.9
  ctx.beginPath()
  ctx.moveTo(cx - r * 0.52, baseY - h + 4)
  ctx.lineTo(cx - r * 0.52, baseY - 4.5)
  ctx.stroke()
  ctx.restore()
}

/* ------------------------------------------------------------------ */
/* 小桌（正放 / 倒放）                                                  */
/* ------------------------------------------------------------------ */

function drawLeg(ctx, cx, y, w, h, { back = false, topRound = false } = {}) {
  ctx.save()
  const g = ctx.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0)
  if (back) {
    g.addColorStop(0, '#A97B45')
    g.addColorStop(0.45, '#C29258')
    g.addColorStop(1, '#9E7240')
  } else {
    g.addColorStop(0, '#C6955A')
    g.addColorStop(0.32, '#E4BA7E')
    g.addColorStop(0.62, '#D6A76A')
    g.addColorStop(1, '#B98A52')
  }
  ctx.fillStyle = g
  rr(ctx, cx - w / 2, y, w, h, 1.6)
  ctx.fill()
  ctx.strokeStyle = back ? 'rgba(110,78,38,0.75)' : 'rgba(120,86,44,0.85)'
  ctx.lineWidth = 1
  ctx.stroke()
  if (topRound) {
    ctx.fillStyle = 'rgba(255,240,214,0.45)'
    ctx.beginPath()
    ctx.ellipse(cx, y + 1.4, w / 2 - 1.2, 1.4, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

/** 桌面板块：正面（8 cm × 0.6 cm）+ 顶面斜投影（8×8 cm） */
function drawSlab(ctx, g) {
  const { fx, half, dx, dy, slabTopY } = g
  ctx.save()
  // 顶面
  ctx.beginPath()
  ctx.moveTo(fx - half, slabTopY)
  ctx.lineTo(fx + half, slabTopY)
  ctx.lineTo(fx + half + dx, slabTopY - dy)
  ctx.lineTo(fx - half + dx, slabTopY - dy)
  ctx.closePath()
  const tg = ctx.createLinearGradient(0, slabTopY - dy, 0, slabTopY)
  if (g.orient === 'legs') {
    tg.addColorStop(0, '#F7DDB0')
    tg.addColorStop(1, '#F0CF99')
  } else {
    tg.addColorStop(0, '#EBCB96')
    tg.addColorStop(1, '#E2BE86')
  }
  ctx.fillStyle = tg
  ctx.fill()
  // 木纹（顶面）
  ctx.strokeStyle = 'rgba(160,118,66,0.38)'
  ctx.lineWidth = 0.8
  for (let i = 1; i <= 3; i++) {
    const f = i / 4
    ctx.beginPath()
    ctx.moveTo(fx - half + dx * f + 4, slabTopY - dy * f)
    ctx.lineTo(fx + half + dx * f - 4, slabTopY - dy * f)
    ctx.stroke()
  }
  ctx.strokeStyle = '#8D6A3A'
  ctx.lineWidth = 1.2
  ctx.stroke()

  // 正面
  rr(ctx, fx - half, slabTopY, half * 2, SLAB_T, 1.2)
  const fg = ctx.createLinearGradient(0, slabTopY, 0, slabTopY + SLAB_T)
  fg.addColorStop(0, '#DDAF70')
  fg.addColorStop(1, '#BF8E53')
  ctx.fillStyle = fg
  ctx.fill()
  ctx.strokeStyle = 'rgba(110,76,34,0.9)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  // 正面顶沿高光
  ctx.strokeStyle = 'rgba(255,244,220,0.7)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(fx - half + 2, slabTopY + 0.9)
  ctx.lineTo(fx + half - 2, slabTopY + 0.9)
  ctx.stroke()
  ctx.restore()
}

/**
 * 画小桌（含放在其上的钩码）。调用前应先画海绵（和压痕）。
 * @param {object} g tableGeom() 的结果
 */
export function drawTable(ctx, g) {
  const { slabTopY } = g
  ctx.save()
  if (g.orient === 'legs') {
    // 正放：后腿 → 桌面 → 砝码 → 前腿
    for (const x of g.backLegXs) drawLeg(ctx, x, slabTopY, LEG_W, LEG_H + SLAB_T, { back: true })
    drawSlab(ctx, g)
    for (const x of g.weightCxs) drawHook50(ctx, x, g.weightBaseY)
    for (const x of g.frontLegXs) drawLeg(ctx, x, slabTopY + SLAB_T, LEG_W, LEG_H)
  } else {
    // 倒放：桌面朝下、四腿朝上。后腿 → 桌面 → 砝码 → 前腿
    for (const x of g.backLegXs) drawLeg(ctx, x, slabTopY - g.dy - LEG_H, LEG_W, LEG_H, { back: true, topRound: true })
    drawSlab(ctx, g)
    for (const x of g.weightCxs) drawHook50(ctx, x, g.weightBaseY)
    for (const x of g.frontLegXs) drawLeg(ctx, x, slabTopY - LEG_H, LEG_W, LEG_H, { topRound: true })
  }
  ctx.restore()
}

/* ------------------------------------------------------------------ */
/* 刻度尺（凹陷深度尺）                                                  */
/* ------------------------------------------------------------------ */

export function drawRuler(ctx, { sinkCm = 0, active = true, showTag = true } = {}) {
  const rx = SX + SPONGE_W / 2 + 8 // 86
  const rw = 13
  const top = RIM_Y - 3.5
  const bottom = TABLE_Y
  const d = Math.max(0, sinkCm) * PPC
  ctx.save()
  // 尺身
  rr(ctx, rx, top, rw, bottom - top, 2)
  ctx.fillStyle = 'rgba(214,236,250,0.86)'
  ctx.fill()
  ctx.strokeStyle = '#8FB6CE'
  ctx.lineWidth = 1.1
  ctx.stroke()
  // 刻度
  for (let i = 0; i <= 6; i++) {
    const y = RIM_Y + i * PPC
    if (y > bottom - 2) break
    ctx.strokeStyle = '#37474F'
    ctx.lineWidth = 0.9
    ctx.beginPath()
    ctx.moveTo(rx + 0.6, y)
    ctx.lineTo(rx + (i === 0 ? 6.4 : 5.2), y)
    ctx.stroke()
    txt(ctx, `${i}`, rx + 9.4, y + 0.3, { color: '#263238', fs: 5.8, weight: 800, align: 'center' })
    if (i < 6) {
      ctx.strokeStyle = 'rgba(55,71,79,0.5)'
      ctx.lineWidth = 0.6
      ctx.beginPath()
      ctx.moveTo(rx + 0.6, y + 4.5)
      ctx.lineTo(rx + 3.4, y + 4.5)
      ctx.stroke()
    }
  }
  // 「0」刻度对齐原顶面：红色小三角提示
  ctx.fillStyle = '#C62828'
  ctx.beginPath()
  ctx.moveTo(rx - 1.5, RIM_Y)
  ctx.lineTo(rx - 6.2, RIM_Y - 3.2)
  ctx.lineTo(rx - 6.2, RIM_Y + 3.2)
  ctx.closePath()
  ctx.fill()
  // 凹陷深度双箭头
  if (active && d > 0.2) {
    const bx = rx - 4
    ctx.strokeStyle = '#C62828'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(bx, RIM_Y)
    ctx.lineTo(bx, RIM_Y + d)
    ctx.stroke()
    ctx.fillStyle = '#C62828'
    ctx.beginPath()
    ctx.moveTo(bx, RIM_Y + d + 0.4)
    ctx.lineTo(bx - 2.6, RIM_Y + d - 3.4)
    ctx.lineTo(bx + 2.6, RIM_Y + d - 3.4)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()
  if (!showTag) return
  // 读数标签
  const cy = RIM_Y + Math.max(d / 2, 16)
  if (active) {
    tagC(ctx, 143, cy, `凹陷 ${formatIndent(sinkCm)}`, { bg: 'rgba(255,235,238,0.97)', stroke: '#EF9A9A', color: '#B71C1C', fs: 9.4, h: 18, padX: 8 })
  } else {
    tagC(ctx, 143, cy, '待测凹陷', { bg: 'rgba(245,247,250,0.96)', stroke: '#CFD8DC', color: '#78909C', fs: 9.2, h: 18, padX: 8 })
  }
}

/* ------------------------------------------------------------------ */
/* 标注：压力箭头 F（红） / 压强 p（紫）                                 */
/* ------------------------------------------------------------------ */

export function drawForceArrow(ctx, g, weightCount = 0, { labels = true } = {}) {
  const f = forceN(weightCount)
  const ax = g.fx - 62 // 小桌左侧
  const yTail = RIM_Y - 44 + g.lift
  const yHead = RIM_Y + 2 - g.lift
  ctx.save()
  const grd = ctx.createLinearGradient(0, yTail, 0, yHead)
  grd.addColorStop(0, '#E53935')
  grd.addColorStop(1, '#B71C1C')
  ctx.strokeStyle = grd
  ctx.lineWidth = 3
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(ax, yTail)
  ctx.lineTo(ax, yHead - 6)
  ctx.stroke()
  ctx.fillStyle = '#C62828'
  ctx.beginPath()
  ctx.moveTo(ax, yHead + 1)
  ctx.lineTo(ax - 5.6, yHead - 8.4)
  ctx.lineTo(ax + 5.6, yHead - 8.4)
  ctx.closePath()
  ctx.fill()
  if (labels) {
    tagC(ctx, ax - 46, yTail + 3, `F = ${formatForce(f)}`, { bg: 'rgba(255,235,238,0.97)', stroke: '#EF9A9A', color: '#B71C1C', fs: 9.4, h: 18, padX: 8 })
  }
  ctx.restore()
}

export function drawPressureTag(ctx, orient = 'legs', weightCount = 0) {
  const p = pressurePa(orient, weightCount)
  tagC(ctx, SX - 6, 182, `p = F/S = ${formatPa(p)}`, { bg: 'rgba(243,229,245,0.97)', stroke: '#BA68C8', color: '#6A1B9A', fs: 9.4, h: 17, padX: 10 })
}

/* ------------------------------------------------------------------ */
/* 组合：整套实验台（Tab1 / Tab2 共用）                                  */
/* ------------------------------------------------------------------ */

/**
 * @param {object} o
 * @param {'legs'|'top'} [o.orient] 正放 / 倒放
 * @param {number} [o.weights] 钩码数 0..2
 * @param {number|null} [o.sinkCm] 凹陷深度 cm；null → 用模型值；未压入传 0
 * @param {boolean} [o.showRuler] 是否画刻度尺
 * @param {boolean} [o.showForce] 是否画压力箭头 F
 * @param {boolean} [o.showPressure] 是否画底部压强标签
 * @param {number} [o.liftCm] 悬空高度 cm（Tab2 未压入时提起小桌）
 */
export function drawBench(ctx, {
  orient = 'legs', weights = 0, sinkCm = null, showRuler = true,
  showForce = true, showPressure = true, liftCm = 0, showRulerTag = true,
} = {}) {
  const s = sinkCm == null ? (liftCm > 0 ? 0 : (indentCm(orient, weights) ?? 0)) : sinkCm
  const g = tableGeom(orient, weights, s, liftCm)
  drawSponge(ctx, { orient, sinkCm: s })
  drawTable(ctx, g)
  if (showRuler) drawRuler(ctx, { sinkCm: s, active: true, showTag: showRulerTag })
  if (s > 0.01 && liftCm <= 0) {
    if (showForce) drawForceArrow(ctx, g, weights, { labels: true })
    if (showPressure) drawPressureTag(ctx, orient, weights)
  }
  return g
}