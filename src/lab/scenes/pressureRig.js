/**
 * pressureRig.js — 「探究压力作用效果的影响因素」写实画法（Tab1 实验演示 / Tab2 自己动手 共用）
 *
 * 设计坐标：720 × 480，原点居中（x ∈ [-360, 360]，y ∈ [-240, 240]）。
 * 比例尺：PPC = 9.0 px/cm（先定 px/cm，再按实物 cm 折算；同一场景全部器材同一比例）。
 *
 * 统一立体投影（45° 斜二测，教材立体图惯例）：
 *   宽（x）1 cm = 9 px 向右；高（y）1 cm = 9 px 向上；
 *   进深（z）1 cm = ZP = 1.5 px 向右且向上各 1.5 px（沿 45° 退远）→ 只看到物体的顶面、正面、右侧面。
 *   所有长方体（海绵 24×16×6 cm、桌面 8×8×0.6 cm、桌腿/钩码圆柱）共用同一进深向量，透视一致。
 *
 *   海绵块 24 × 16 × 6 cm → 正面 216 × 54；顶面进深 (24, -24)（16 cm × 1.5）
 *   小桌   桌面 8 × 8 × 0.6 cm → 正面 72 × 5.4；顶面/右侧面进深 (12, -12)（8 cm × 1.5）
 *          桌腿 1 × 1 × 4 cm → 9 × 36 px（4 条，外缘距桌边 0.25 cm）
 *   钩码   50 g（0.5 N）Ø2.6 × 2.0 cm → Ø23.4 × 18 px（+ 颈 3 + 提环）
 *   刻度尺 0–6 cm 立在海绵右侧，1 cm = 9 px；0 刻度对齐小桌足迹前沿所在的原顶面高度 RIM_Y
 *
 * 陷入遮挡（物理正确，2026-12-20 第 2 轮修正）：
 *   海绵是不透明块体：凡是落到「海绵顶面该处表面」以下的小桌部件，都被海绵挡住（看不到）。
 *   · 正放（腿朝下）：前腿在足迹前沿（距海绵前缘 4.25 cm），只画到 y = RIM_Y 为止；
 *                    后腿在足迹后沿（再退 8 cm），只画到 y = RIM_Y − FOOT.dy 为止。
 *     腿长 36 px（4 cm），最大凹陷 27 px（3.0 cm）→ 最多还剩 1 cm 腿露在海绵面上，桌面不会没入。
 *   · 倒放（桌面朝下）：整块桌面压入，只画 y ≤ RIM_Y 的部分；坑壁/坑底画在海绵顶面上。
 *
 * 坐标系约定：
 *   TOP_Y  海绵顶面前沿 y（116）
 *   RIM_Y  小桌足迹前沿在顶面上的投影 y（110）——「原顶面高度」，刻度尺 0 刻度与凹陷深度都从这里量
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
/** 进深投影：每 1 cm 向右、向上各 1.5 px（45° 斜二测） */
export const ZP = 1.5
export const TOP_DX = SPONGE.wCm * ZP // 24（16 cm 进深）
export const TOP_DY = SPONGE.wCm * ZP // 24
export const TOP_Y = TABLE_Y - SPONGE_H // 116
/** 小桌足迹前沿距海绵前缘 (16 − 8) / 2 = 4 cm，对应顶面投影上移 6 px */
export const RIM_Y = TOP_Y - ((SPONGE.wCm - TABLE.topCm) / 2) * ZP // 110
export const FX = SX + ((SPONGE.wCm - TABLE.topCm) / 2) * ZP // -24
export const FOOT = {
  fx: FX,
  half: (TABLE.topCm * PPC) / 2, // 36
  dx: TABLE.topCm * ZP, // 12
  dy: TABLE.topCm * ZP, // 12
}
export const LEG_W = TABLE.legCm * PPC // 9
export const LEG_H = TABLE.legHCm * PPC // 36
export const SLAB_T = TABLE.topThickCm * PPC // 5.4
export const SLAB_W = TABLE.topCm * PPC // 72
/** 桌腿中心到桌面中心线的水平距离：36 − (0.25 + 0.5)×9 = 29.25 */
export const LEG_DX = FOOT.half - (TABLE.legInsetCm + TABLE.legCm / 2) * PPC
export const HOOK_R = (HOOK.diaCm * PPC) / 2 // 11.7
export const HOOK_BODY_H = 2.0 * PPC // 18（柱体 2.0 cm，颈+提环另计）
export const HOOK_GAP = 12.5 // 两只并排的间距（中心到中线），净距 2×12.5 − 23.4 = 1.6 px
/** 刻度尺立在海绵右侧（让开海绵右侧面）：x = 78 + 24 + 8 = 110 */
export const RULER_X = SX + SPONGE_W / 2 + TOP_DX + 8
export const RULER_W = 13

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
  const wCxs = n === 0 ? [] : n === 1 ? [spanX] : [spanX - HOOK_GAP, spanX + HOOK_GAP]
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
  const g = ctx.createRadialGradient(SX + 12, 110, 10, SX + 12, 110, 260)
  g.addColorStop(0, 'rgba(255,255,255,0.42)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(-W / 2, -H / 2, W, TABLE_Y + H / 2)
  ctx.restore()
}

/* ------------------------------------------------------------------ */
/* 海绵（立体块 + 压痕 / 凹坑）                                         */
/* ------------------------------------------------------------------ */

function makePores(seed, n) {
  let s = seed
  const rnd = () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
  const out = []
  for (let i = 0; i < n; i++) out.push([rnd(), rnd(), rnd(), rnd(), rnd()])
  return out
}
/** 正面孔洞：[x 相对, y 相对, 半径, 扁率] */
const FRONT_SPECKS = makePores(20261220, 34).map(([a, b, c, d]) => [
  a, b, 0.9 + c * 2.5, 0.55 + d * 0.45,
])
/** 顶面孔洞：[u ∈ 0..1 沿长, v ∈ 0..1 沿进深, 半径] */
const TOP_SPECKS = makePores(777, 14).map(([a, b, c, d]) => [a, b, 0.9 + c * 1.6, d])
/** 右侧面孔洞：[v 进深, s 沿高, 半径] */
const SIDE_SPECKS = makePores(4242, 10).map(([a, b, c, d]) => [a, b, 0.8 + c * 1.8, d])

function spongeX0() { return SX - SPONGE_W / 2 }
function spongeX1() { return SX + SPONGE_W / 2 }
/** 顶面参数点 (u 沿长, v 沿进深) → 画布坐标 */
function topPt(u, v) {
  return [spongeX0() + u * SPONGE_W + v * TOP_DX, TOP_Y - v * TOP_DY]
}
/** 右侧面参数点 (v 进深, s 沿高 0 顶 → 1 底) → 画布坐标 */
function sidePt(v, s) {
  return [spongeX1() + v * TOP_DX, TOP_Y - v * TOP_DY + s * SPONGE_H]
}

/** 正放的腿窝：压痕椭圆（腿没入处）+ 周围海绵轻微下陷的柔和阴影 */
function drawLegPit(ctx, lx, ly, d) {
  if (d < 0.3) return
  ctx.save()
  ctx.beginPath()
  ctx.ellipse(lx, ly + 1.0, 7.6, 3.8, 0, 0, Math.PI * 2)
  const pg = ctx.createRadialGradient(lx, ly + 1.0, 1, lx, ly + 1.0, 8)
  pg.addColorStop(0, 'rgba(74,48,6,0.72)')
  pg.addColorStop(0.7, 'rgba(108,74,14,0.55)')
  pg.addColorStop(1, 'rgba(150,108,26,0.30)')
  ctx.fillStyle = pg
  ctx.fill()
  // 坑沿高光（海绵被挤起的一圈）
  ctx.beginPath()
  ctx.ellipse(lx, ly - 0.2, 9.0, 4.4, 0, Math.PI * 1.06, Math.PI * 1.94)
  ctx.strokeStyle = 'rgba(255,248,205,0.82)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  ctx.restore()
}

/** 倒放的整桌面压坑（在后 2 条腿与整个桌面前沿之间）：后内壁 + 左内壁 + 坑底 + 前沿台阶高光 */
function drawPit(ctx, g, d) {
  if (d < 0.15) return
  const { fx, half, dx, dy } = g
  const rim = RIM_Y
  ctx.save()
  // 坑底（下移 d）
  ctx.beginPath()
  ctx.moveTo(fx - half, rim + d)
  ctx.lineTo(fx + half, rim + d)
  ctx.lineTo(fx + half + dx, rim - dy + d)
  ctx.lineTo(fx - half + dx, rim - dy + d)
  ctx.closePath()
  ctx.fillStyle = '#D8B247'
  ctx.fill()
  // 后内壁
  ctx.beginPath()
  ctx.moveTo(fx - half + dx, rim - dy)
  ctx.lineTo(fx + half + dx, rim - dy)
  ctx.lineTo(fx + half + dx, rim - dy + d)
  ctx.lineTo(fx - half + dx, rim - dy + d)
  ctx.closePath()
  const gb = ctx.createLinearGradient(0, rim - dy, 0, rim - dy + d)
  gb.addColorStop(0, '#8E6A1C')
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
  ctx.fillStyle = '#A9842C'
  ctx.fill()
  // 坑沿：前沿亮线（顶面被压下去的折边）
  ctx.strokeStyle = 'rgba(255,249,214,0.85)'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(fx - half, rim + 0.2)
  ctx.lineTo(fx + half, rim + 0.2)
  ctx.stroke()
  // 坑沿：右沿暗线
  ctx.strokeStyle = 'rgba(110,78,18,0.55)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(fx + half, rim)
  ctx.lineTo(fx + half + dx, rim - dy)
  ctx.stroke()
  ctx.restore()
}

/**
 * 画海绵（立体块：正面 + 顶面 + 右侧面，不含小桌与钩码）。
 * @param {object} o
 * @param {'legs'|'top'} [o.orient] 压入方式（决定压痕形状）
 * @param {number} [o.sinkCm] 凹陷深度 cm（未压入传 0：不画压痕）
 */
export function drawSponge(ctx, { orient = 'legs', sinkCm = 0 } = {}) {
  const d = Math.max(0, sinkCm) * PPC
  const x0 = spongeX0()
  const x1 = spongeX1()
  const bx0 = x0 + TOP_DX
  const bx1 = x1 + TOP_DX
  const backY = TOP_Y - TOP_DY
  const backBotY = TABLE_Y - TOP_DY
  ctx.save()

  // 桌面投影（顺进深方向偏移的软影）
  ctx.fillStyle = 'rgba(70,52,24,0.16)'
  ctx.beginPath()
  ctx.moveTo(x0 + 6, TABLE_Y + 3)
  ctx.lineTo(x1 + 10, TABLE_Y + 3)
  ctx.lineTo(bx1 + 10, backBotY + 3)
  ctx.lineTo(bx0 + 6, backBotY + 3)
  ctx.closePath()
  ctx.fill()

  /* ---- 右侧面（背光面） ---- */
  ctx.beginPath()
  ctx.moveTo(x1, TOP_Y)
  ctx.lineTo(bx1, backY)
  ctx.lineTo(bx1, backBotY)
  ctx.lineTo(x1, TABLE_Y)
  ctx.closePath()
  const sg = ctx.createLinearGradient(x1, TOP_Y, bx1, backY)
  sg.addColorStop(0, '#E9C557')
  sg.addColorStop(0.55, '#D8AE3E')
  sg.addColorStop(1, '#C89B30')
  ctx.fillStyle = sg
  ctx.fill()
  ctx.save()
  ctx.clip()
  for (const [v, s, r, rot] of SIDE_SPECKS) {
    const [px, py] = sidePt(0.06 + v * 0.88, 0.1 + s * 0.8)
    ctx.beginPath()
    ctx.ellipse(px, py, r, r * 0.62, rot * 0.6, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(150,104,20,0.30)'
    ctx.fill()
  }
  // 底边暗部
  ctx.fillStyle = 'rgba(110,76,14,0.18)'
  ctx.fillRect(x1, TABLE_Y - 6, TOP_DX + 1, 6)
  ctx.restore()
  ctx.strokeStyle = '#B8901F'
  ctx.lineWidth = 1.3
  ctx.lineJoin = 'round'
  ctx.stroke()

  /* ---- 顶面（受光面） ---- */
  const topPath = () => {
    ctx.beginPath()
    ctx.moveTo(x0, TOP_Y)
    ctx.lineTo(x1, TOP_Y)
    ctx.lineTo(bx1, backY)
    ctx.lineTo(bx0, backY)
    ctx.closePath()
  }
  topPath()
  const tg = ctx.createLinearGradient(0, backY, 0, TOP_Y)
  tg.addColorStop(0, '#FFF3BE')
  tg.addColorStop(1, '#F8DB72')
  ctx.fillStyle = tg
  ctx.fill()
  ctx.save()
  topPath()
  ctx.clip()
  for (const [u, v, r] of TOP_SPECKS) {
    const [px, py] = topPt(0.04 + u * 0.92, 0.08 + v * 0.84)
    ctx.beginPath()
    ctx.ellipse(px, py, r, r * 0.5, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(176,128,28,0.26)'
    ctx.fill()
  }
  // 受压凹陷（在顶面上）
  if (d > 0.15) {
    if (orient === 'legs') {
      const g = tableGeom('legs', 0, sinkCm)
      // 海绵整体轻微下陷的弹性阴影
      const k = Math.min(1, d / 20)
      const cx = FOOT.fx + FOOT.dx / 2
      const cy = RIM_Y - FOOT.dy / 2 + 1
      const rg = ctx.createRadialGradient(cx, cy, 4, cx, cy, 46)
      rg.addColorStop(0, `rgba(150,105,18,${0.24 * k})`)
      rg.addColorStop(1, 'rgba(150,105,18,0)')
      ctx.fillStyle = rg
      ctx.beginPath()
      ctx.ellipse(cx, cy, 50, 14, 0, 0, Math.PI * 2)
      ctx.fill()
      for (const lx of g.frontLegXs) drawLegPit(ctx, lx, RIM_Y - 0.5, d)
      for (const lx of g.backLegXs) drawLegPit(ctx, lx, RIM_Y - FOOT.dy - 0.5, d)
    } else {
      drawPit(ctx, tableGeom('top', 0, sinkCm), d)
    }
  }
  ctx.restore()
  topPath()
  ctx.strokeStyle = '#B8901F'
  ctx.lineWidth = 1.3
  ctx.lineJoin = 'round'
  ctx.stroke()
  // 顶面后沿高光
  ctx.strokeStyle = 'rgba(255,252,230,0.75)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(bx0 + 3, backY + 1.2)
  ctx.lineTo(bx1 - 3, backY + 1.2)
  ctx.stroke()

  /* ---- 正面（矩形） ---- */
  ctx.beginPath()
  ctx.rect(x0, TOP_Y, SPONGE_W, SPONGE_H)
  const fg = ctx.createLinearGradient(0, TOP_Y, 0, TABLE_Y)
  fg.addColorStop(0, '#F9E27F')
  fg.addColorStop(0.55, '#EFC955')
  fg.addColorStop(1, '#DDB53E')
  ctx.fillStyle = fg
  ctx.fill()
  ctx.save()
  ctx.beginPath()
  ctx.rect(x0, TOP_Y, SPONGE_W, SPONGE_H)
  ctx.clip()
  // 顶端高光 / 底部暗边
  ctx.fillStyle = 'rgba(255,252,225,0.55)'
  ctx.fillRect(x0, TOP_Y, SPONGE_W, 2.4)
  ctx.fillStyle = 'rgba(130,92,20,0.22)'
  ctx.fillRect(x0, TABLE_Y - 6, SPONGE_W, 6)
  // 正面孔洞
  FRONT_SPECKS.forEach(([a, b, ra, flat], i) => {
    const px = x0 + 8 + a * (SPONGE_W - 16)
    const py = TOP_Y + 7 + b * (SPONGE_H - 14)
    const rb = ra * flat
    const rot = ((i * 37) % 10) / 10 * Math.PI
    ctx.beginPath()
    ctx.ellipse(px, py, ra, rb, rot, 0, Math.PI * 2)
    ctx.fillStyle = ra > 2.6 ? 'rgba(150,104,20,0.30)' : 'rgba(165,118,26,0.22)'
    ctx.fill()
    ctx.beginPath()
    ctx.ellipse(px - ra * 0.2, py - rb * 0.25, ra * 0.45, rb * 0.4, rot, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255,246,205,0.35)'
    ctx.fill()
  })
  ctx.restore()
  ctx.strokeStyle = '#B8901F'
  ctx.lineWidth = 1.5
  ctx.stroke()
  // 正面顶沿（顶面与正面的公共折线）
  ctx.strokeStyle = 'rgba(150,108,22,0.85)'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(x0, TOP_Y)
  ctx.lineTo(x1, TOP_Y)
  ctx.stroke()
  // 正面与右侧面的公共竖棱
  ctx.strokeStyle = 'rgba(150,108,22,0.85)'
  ctx.beginPath()
  ctx.moveTo(x1, TOP_Y)
  ctx.lineTo(x1, TABLE_Y)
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
/* 小桌（正放 / 倒放，含陷入海绵时的遮挡裁切）                          */
/* ------------------------------------------------------------------ */

function clipAbove(ctx, yClip) {
  ctx.beginPath()
  ctx.rect(-400, -320, 800, yClip + 320)
  ctx.clip()
}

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

/** 桌面板块：正面（8×0.6 cm）+ 顶面斜投影（8×8 cm）+ 右侧面斜投影 */
function drawSlab(ctx, g) {
  const { fx, half, dx, dy, slabTopY } = g
  ctx.save()
  // 右侧面（厚度面）
  ctx.beginPath()
  ctx.moveTo(fx + half, slabTopY)
  ctx.lineTo(fx + half + dx, slabTopY - dy)
  ctx.lineTo(fx + half + dx, slabTopY - dy + SLAB_T)
  ctx.lineTo(fx + half, slabTopY + SLAB_T)
  ctx.closePath()
  const rg = ctx.createLinearGradient(0, slabTopY - dy, 0, slabTopY + SLAB_T)
  rg.addColorStop(0, '#C6965B')
  rg.addColorStop(1, '#AD7E45')
  ctx.fillStyle = rg
  ctx.fill()
  ctx.strokeStyle = '#8D6A3A'
  ctx.lineWidth = 1
  ctx.lineJoin = 'round'
  ctx.stroke()

  // 顶面
  ctx.beginPath()
  ctx.moveTo(fx - half, slabTopY)
  ctx.lineTo(fx + half, slabTopY)
  ctx.lineTo(fx + half + dx, slabTopY - dy)
  ctx.lineTo(fx - half + dx, slabTopY - dy)
  ctx.closePath()
  const tg = ctx.createLinearGradient(0, slabTopY - dy, 0, slabTopY)
  if (g.orient === 'legs') {
    tg.addColorStop(0, '#F8E0B6')
    tg.addColorStop(1, '#F0CF99')
  } else {
    tg.addColorStop(0, '#EFD2A2')
    tg.addColorStop(1, '#E2BE86')
  }
  ctx.fillStyle = tg
  ctx.fill()
  // 木纹（顶面，沿长度方向）
  ctx.strokeStyle = 'rgba(160,118,66,0.36)'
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

  // 正面（厚度）
  ctx.beginPath()
  ctx.rect(fx - half, slabTopY, half * 2, SLAB_T)
  const fg = ctx.createLinearGradient(0, slabTopY, 0, slabTopY + SLAB_T)
  fg.addColorStop(0, '#DFB377')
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
 * 陷入海绵的部分会被海绵挡住（裁剪到海绵顶面以上）：
 *  · 正放：前腿只画到 y = RIM_Y，后腿只画到 y = RIM_Y − FOOT.dy；
 *  · 倒放：整块桌面 + 桌腿只画 y ≤ RIM_Y 的部分（桌面压进海绵的厚度被挡住）。
 * @param {object} g tableGeom() 的结果
 */
export function drawTable(ctx, g) {
  const { slabTopY } = g
  ctx.save()
  if (g.orient === 'legs') {
    // 正放：后腿（被桌面遮上半、被海绵遮下半）→ 桌面 → 钩码 → 前腿
    ctx.save()
    clipAbove(ctx, RIM_Y - g.dy)
    for (const x of g.backLegXs) drawLeg(ctx, x, slabTopY + SLAB_T - g.dy, LEG_W, LEG_H, { back: true })
    ctx.restore()
    drawSlab(ctx, g)
    for (const x of g.weightCxs) drawHook50(ctx, x, g.weightBaseY)
    ctx.save()
    clipAbove(ctx, RIM_Y)
    for (const x of g.frontLegXs) drawLeg(ctx, x, slabTopY + SLAB_T, LEG_W, LEG_H)
    ctx.restore()
  } else {
    // 倒放：桌面朝下、四腿朝上。后腿 → 桌面 → 钩码 → 前腿；没入海绵的部分裁掉
    ctx.save()
    clipAbove(ctx, RIM_Y)
    for (const x of g.backLegXs) drawLeg(ctx, x, slabTopY - g.dy - LEG_H, LEG_W, LEG_H, { back: true, topRound: true })
    drawSlab(ctx, g)
    for (const x of g.weightCxs) drawHook50(ctx, x, g.weightBaseY)
    for (const x of g.frontLegXs) drawLeg(ctx, x, slabTopY - LEG_H, LEG_W, LEG_H, { topRound: true })
    ctx.restore()
  }
  ctx.restore()
}

/* ------------------------------------------------------------------ */
/* 刻度尺（凹陷深度尺）                                                  */
/* ------------------------------------------------------------------ */

export function drawRuler(ctx, { sinkCm = 0, active = true, showTag = true } = {}) {
  const rx = RULER_X
  const rw = RULER_W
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
    tagC(ctx, rx + 58, cy, `凹陷 ${formatIndent(sinkCm)}`, { bg: 'rgba(255,235,238,0.97)', stroke: '#EF9A9A', color: '#B71C1C', fs: 9.4, h: 18, padX: 8 })
  } else {
    tagC(ctx, rx + 52, cy, '待测凹陷', { bg: 'rgba(245,247,250,0.96)', stroke: '#CFD8DC', color: '#78909C', fs: 9.2, h: 18, padX: 8 })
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