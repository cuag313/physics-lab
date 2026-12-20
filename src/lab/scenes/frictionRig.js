/**
 * frictionRig.js — 「探究滑动摩擦力大小与哪些因素有关」写实画法（Tab1 实验演示 / Tab2 自己动手 共用）
 *
 * 设计坐标：720 × 480，原点居中（x ∈ [-360, 360]，y ∈ [-240, 240]）。
 * 比例尺：PPC = 6.0 px/cm（先定 px/cm，再按实物 mm 折算）：
 *   长木板 50 × 12 × 1.0 cm → 330 × 26（斜投影深）× 6 px
 *   木块   10 × 4 × 6 cm    → 60 × 24 ×（斜投影深 13 px）
 *   钩码   Ø3.2 × 2.8 cm    → Ø19 × 13 px（+ 颈 2 + 提环）
 *   测力计 16.7 × 4.3 cm    → 100 × 26 px，刻度 0–5 N，1 N = 15.2 px，0.2 N ≈ 3.04 px
 * 堆叠/遮挡顺序（从前到后）：木块顶面 → 木块右侧面 → 木块正面；桌面(170) → 木板 → 布/毛巾 → 木块 → 砝码 → 细绳 → 测力计 → 手。
 */

import { rr, txt, card, tagC, drawGhost } from './densityRig'
import { SPRING } from './frictionModel'

export { rr, txt, card, tagC, drawGhost }
export const FONT = '"Microsoft YaHei", "PingFang SC", sans-serif'

export const PPC = 6.0
export const TABLE_Y = 170
export const BOARD = { x0: -335, x1: -5, frontTop: 164, backTop: 138, skew: 16, thick: 6 }
export const FABRIC_LIFT = 6
export const START_BX = -285
export const TRAVEL = 150 // 25 cm 滑行距离
export const WEIGHT_R = 9.5 // Ø19 px
export const WEIGHT_H = 13
export const WEIGHT_TOP = 8 // 颈 + 提环总高
export const SCALE = { L: 100, H: 26, zeroX: 88, pxN: 15.2, hook: 10, ring: 11 }

/**
 * 画布放大：整套实验台以桌面线为基准放大 BS 倍，让刻度 / 砝码 / 木块在 720×480 里足够清晰。
 * 世界坐标 = (BDX + BS·x, BDY + BS·y)；y = TABLE_Y 处与桌面重合（BDY = 170 − BS·170）。
 */
export const BS = 1.42
export const BDX = 125
export const BDY = TABLE_Y - BS * TABLE_Y
/** 在放大的实验台坐标系里执行 fn(ctx) */
export function withBench(ctx, fn) {
  ctx.save()
  ctx.translate(BDX, BDY)
  ctx.scale(BS, BS)
  fn(ctx)
  ctx.restore()
}
/** 实验台局部坐标 → 画布世界坐标 */
export function benchPt(x, y) {
  return [BDX + BS * x, BDY + BS * y]
}

/** 单只砝码（钩码）占高（本体 + 颈 + 提环） */
export function drawHookWeight(ctx, cx, baseY, { scale = 1 } = {}) {
  const r = WEIGHT_R * scale
  const h = WEIGHT_H * scale
  ctx.save()
  // 投影
  ctx.fillStyle = 'rgba(60,40,10,0.16)'
  ctx.beginPath()
  ctx.ellipse(cx, baseY + 1, r + 1.5, 3.2 * scale, 0, 0, Math.PI * 2)
  ctx.fill()
  // 提环（最上，先画，柱体压住其下缘）
  ctx.strokeStyle = '#a8853a'
  ctx.lineWidth = 2.1 * scale
  ctx.beginPath()
  ctx.arc(cx, baseY - h - 5.2 * scale, 4.1 * scale, 0, Math.PI * 2)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,240,190,0.7)'
  ctx.lineWidth = 0.9 * scale
  ctx.beginPath()
  ctx.arc(cx - 0.5 * scale, baseY - h - 5.6 * scale, 3.6 * scale, Math.PI * 1.05, Math.PI * 1.7)
  ctx.stroke()
  // 颈
  const ng = ctx.createLinearGradient(cx - r * 0.55, 0, cx + r * 0.55, 0)
  ng.addColorStop(0, '#b88f3c')
  ng.addColorStop(0.45, '#f0d98f')
  ng.addColorStop(1, '#a67f2e')
  ctx.fillStyle = ng
  rr(ctx, cx - r * 0.5, baseY - h - 3.4 * scale, r, 4.2 * scale, 1.2 * scale)
  ctx.fill()
  // 柱体（黄铜：高光偏左）
  const g = ctx.createLinearGradient(cx - r, 0, cx + r, 0)
  g.addColorStop(0, '#9b7427')
  g.addColorStop(0.16, '#e6c979')
  g.addColorStop(0.42, '#f7e6a6')
  g.addColorStop(0.72, '#cf9f3f')
  g.addColorStop(1, '#8d6720')
  ctx.fillStyle = g
  rr(ctx, cx - r, baseY - h, r * 2, h, 2.2 * scale)
  ctx.fill()
  // 顶面椭圆
  ctx.fillStyle = '#f3de97'
  ctx.beginPath()
  ctx.ellipse(cx, baseY - h + 0.6, r, 2.8 * scale, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,88,25,0.55)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  // 底边暗线
  ctx.fillStyle = 'rgba(90,62,12,0.35)'
  rr(ctx, cx - r, baseY - 2.2 * scale, r * 2, 2.2 * scale, 1.2 * scale)
  ctx.fill()
  ctx.restore()
}

/* ------------------------------------------------------------------ */
/* 背景                                                                */
/* ------------------------------------------------------------------ */

export function drawFrictionRoom(ctx, W = 720, H = 480) {
  ctx.save()
  const g = ctx.createLinearGradient(0, -H / 2, 0, TABLE_Y)
  g.addColorStop(0, '#fbfcfe')
  g.addColorStop(0.7, '#f0f4f8')
  g.addColorStop(1, '#e7edf3')
  ctx.fillStyle = g
  ctx.fillRect(-W / 2, -H / 2, W, H)
  // 桌面
  const dg = ctx.createLinearGradient(0, TABLE_Y, 0, H / 2)
  dg.addColorStop(0, '#e9d5b3')
  dg.addColorStop(0.10, '#dcc49c')
  dg.addColorStop(1, '#c9aa7c')
  ctx.fillStyle = dg
  ctx.fillRect(-W / 2, TABLE_Y, W, H / 2 - TABLE_Y + 2)
  // 木纹
  ctx.strokeStyle = 'rgba(140,108,62,0.16)'
  ctx.lineWidth = 1
  for (let i = 0; i < 4; i++) {
    const y = TABLE_Y + 14 + i * 18
    ctx.beginPath()
    ctx.moveTo(-W / 2, y)
    for (let x = -W / 2; x <= W / 2; x += 60) {
      ctx.lineTo(x, y + Math.sin((x + i * 53) * 0.024) * 2.2)
    }
    ctx.stroke()
  }
  // 后沿亮线 + 阴影
  ctx.fillStyle = 'rgba(255,255,255,0.55)'
  ctx.fillRect(-W / 2, TABLE_Y, W, 1.6)
  ctx.fillStyle = 'rgba(90,70,40,0.14)'
  ctx.fillRect(-W / 2, TABLE_Y - 2, W, 2)
  ctx.restore()
}

/* ------------------------------------------------------------------ */
/* 长木板                                                              */
/* ------------------------------------------------------------------ */

/** 长木板（50×12×1.0 cm → 330 px 长，斜投影：后沿上移 26、右移 16） */
export function drawBoard(ctx) {
  const { x0, x1, frontTop, backTop, skew, thick } = BOARD
  ctx.save()
  // 桌面投影
  ctx.fillStyle = 'rgba(70,45,20,0.18)'
  ctx.beginPath()
  ctx.moveTo(x0 + 4, TABLE_Y)
  ctx.lineTo(x1 + skew + 6, TABLE_Y)
  ctx.lineTo(x1 + skew + 10, TABLE_Y + 4)
  ctx.lineTo(x0 + 2, TABLE_Y + 4)
  ctx.closePath()
  ctx.fill()
  // 顶面
  const tg = ctx.createLinearGradient(0, backTop, 0, frontTop)
  tg.addColorStop(0, '#e3b47a')
  tg.addColorStop(0.55, '#d9a668')
  tg.addColorStop(1, '#cc9558')
  ctx.fillStyle = tg
  ctx.beginPath()
  ctx.moveTo(x0, frontTop)
  ctx.lineTo(x1, frontTop)
  ctx.lineTo(x1 + skew, backTop)
  ctx.lineTo(x0 + skew, backTop)
  ctx.closePath()
  ctx.fill()
  // 木纹（沿长边，透视轻微上斜）
  ctx.strokeStyle = 'rgba(150,96,48,0.34)'
  ctx.lineWidth = 1
  for (let i = 0; i < 5; i++) {
    const k = (i + 0.7) / 5
    ctx.beginPath()
    for (let x = x0 + 6 + i * 37; x <= x1 - 4; x += 46) {
      const yy = frontTop - k * (frontTop - backTop) + Math.sin((x + i * 31) * 0.045) * 1.3
      if (x === x0 + 6 + i * 37) ctx.moveTo(x, yy)
      else ctx.lineTo(x, yy)
    }
    ctx.stroke()
  }
  // 右侧面（可见）
  ctx.fillStyle = '#b27c45'
  ctx.beginPath()
  ctx.moveTo(x1, frontTop)
  ctx.lineTo(x1 + skew, backTop)
  ctx.lineTo(x1 + skew, backTop + thick)
  ctx.lineTo(x1, TABLE_Y)
  ctx.closePath()
  ctx.fill()
  // 正面（厚 6 px）
  const fg = ctx.createLinearGradient(0, frontTop, 0, TABLE_Y)
  fg.addColorStop(0, '#c58e52')
  fg.addColorStop(1, '#a8743e')
  ctx.fillStyle = fg
  ctx.fillRect(x0, frontTop, x1 - x0, thick)
  // 前棱高光
  ctx.fillStyle = 'rgba(255,226,170,0.5)'
  ctx.fillRect(x0, frontTop, x1 - x0, 1.2)
  // 轮廓
  ctx.strokeStyle = 'rgba(120,78,36,0.55)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(x0, frontTop)
  ctx.lineTo(x1, frontTop)
  ctx.lineTo(x1 + skew, backTop)
  ctx.lineTo(x0 + skew, backTop)
  ctx.closePath()
  ctx.stroke()
  ctx.restore()
}

/* ------------------------------------------------------------------ */
/* 棉布 / 毛巾                                                          */
/* ------------------------------------------------------------------ */

/** 桌面上的折叠布垫（未铺到木板上时用；也是「换接触面」的视觉入口） */
export function drawFabricPad(ctx, cx, baseY, id, { dim = false } = {}) {
  const towel = id === 'towel'
  ctx.save()
  if (dim) ctx.globalAlpha = 0.55
  const wHalf = 37
  const h = 9
  const d = 12
  const sk = 8
  // 桌面投影
  ctx.fillStyle = 'rgba(60,40,15,0.16)'
  ctx.beginPath()
  ctx.ellipse(cx + 3, baseY + 1, wHalf + 5, 4.4, 0, 0, Math.PI * 2)
  ctx.fill()
  // 顶面（斜投影）
  ctx.fillStyle = towel ? '#f2c98d' : '#b3c7d6'
  ctx.beginPath()
  ctx.moveTo(cx - wHalf, baseY - h)
  ctx.lineTo(cx + wHalf, baseY - h)
  ctx.lineTo(cx + wHalf + sk, baseY - h - d)
  ctx.lineTo(cx - wHalf + sk, baseY - h - d)
  ctx.closePath()
  ctx.fill()
  // 顶面条纹（毛巾：宽条纹；棉布：细斜纹）
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(cx - wHalf, baseY - h)
  ctx.lineTo(cx + wHalf, baseY - h)
  ctx.lineTo(cx + wHalf + sk, baseY - h - d)
  ctx.lineTo(cx - wHalf + sk, baseY - h - d)
  ctx.closePath()
  ctx.clip()
  if (towel) {
    for (let i = 0; i < 5; i++) {
      const bx = cx - wHalf + 4 + i * 15
      ctx.fillStyle = 'rgba(196,122,50,0.42)'
      ctx.beginPath()
      ctx.moveTo(bx, baseY - h)
      ctx.lineTo(bx + 6, baseY - h)
      ctx.lineTo(bx + 6 + sk, baseY - h - d)
      ctx.lineTo(bx + sk, baseY - h - d)
      ctx.closePath()
      ctx.fill()
    }
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'
    ctx.lineWidth = 0.9
    for (let i = -2; i < 14; i++) {
      ctx.beginPath()
      ctx.moveTo(cx - wHalf + i * 7, baseY - h)
      ctx.lineTo(cx - wHalf + i * 7 - 8, baseY - h - d)
      ctx.stroke()
    }
  }
  ctx.restore()
  // 前沿（折叠边 + 层缝）
  const fg = ctx.createLinearGradient(0, baseY - h, 0, baseY)
  fg.addColorStop(0, towel ? '#e0a65c' : '#96adc0')
  fg.addColorStop(1, towel ? '#c98a44' : '#7f97ab')
  ctx.fillStyle = fg
  rr(ctx, cx - wHalf, baseY - h, wHalf * 2, h, 2)
  ctx.fill()
  // 折叠缝
  ctx.strokeStyle = towel ? 'rgba(150,92,34,0.5)' : 'rgba(70,92,112,0.45)'
  ctx.lineWidth = 0.9
  ctx.beginPath()
  ctx.moveTo(cx - wHalf + 2, baseY - h * 0.45)
  ctx.lineTo(cx + wHalf - 2, baseY - h * 0.45)
  ctx.stroke()
  // 轮廓
  ctx.strokeStyle = towel ? 'rgba(150,96,40,0.55)' : 'rgba(70,92,112,0.5)'
  ctx.lineWidth = 0.9
  ctx.beginPath()
  ctx.moveTo(cx - wHalf, baseY - h)
  ctx.lineTo(cx + wHalf, baseY - h)
  ctx.lineTo(cx + wHalf + sk, baseY - h - d)
  ctx.lineTo(cx - wHalf + sk, baseY - h - d)
  ctx.closePath()
  ctx.stroke()
  ctx.restore()
}

/** 铺在木板顶面上的接触面（棉布 / 毛巾），厚度 6 px（= FABRIC_LIFT） */
export function drawFabricStrip(ctx, id) {
  const { x0, x1, frontTop, backTop, skew } = BOARD
  const lift = FABRIC_LIFT
  const ft = frontTop - lift
  const bt = backTop - lift
  const towel = id === 'towel'
  ctx.save()
  // 顶面
  ctx.fillStyle = towel ? '#efc184' : '#a8bfd1'
  ctx.beginPath()
  ctx.moveTo(x0, ft)
  ctx.lineTo(x1, ft)
  ctx.lineTo(x1 + skew, bt)
  ctx.lineTo(x0 + skew, bt)
  ctx.closePath()
  ctx.fill()
  // 纹理
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(x0, ft)
  ctx.lineTo(x1, ft)
  ctx.lineTo(x1 + skew, bt)
  ctx.lineTo(x0 + skew, bt)
  ctx.closePath()
  ctx.clip()
  if (towel) {
    for (let bx = x0 + 6; bx < x1; bx += 30) {
      ctx.fillStyle = 'rgba(198,126,54,0.5)'
      ctx.beginPath()
      ctx.moveTo(bx, ft)
      ctx.lineTo(bx + 11, ft)
      ctx.lineTo(bx + 11 + skew, bt)
      ctx.lineTo(bx + skew, bt)
      ctx.closePath()
      ctx.fill()
    }
    // 毛圈颗粒
    ctx.fillStyle = 'rgba(255,240,214,0.55)'
    for (let i = 0; i < 90; i++) {
      const px = x0 + ((i * 97) % (x1 - x0))
      const py = ft - ((i * 53) % (ft - bt))
      ctx.fillRect(px, py, 1.5, 1.2)
    }
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,0.42)'
    ctx.lineWidth = 0.9
    for (let bx = x0 - 30; bx < x1 + 20; bx += 9) {
      ctx.beginPath()
      ctx.moveTo(bx, ft)
      ctx.lineTo(bx + skew, bt)
      ctx.stroke()
    }
  }
  ctx.restore()
  // 前沿（布边厚 6 px）
  const fg = ctx.createLinearGradient(0, ft, 0, ft + lift)
  fg.addColorStop(0, towel ? '#dc9c4e' : '#8fa8bd')
  fg.addColorStop(1, towel ? '#c3843f' : '#7691a8')
  ctx.fillStyle = fg
  ctx.fillRect(x0, ft, x1 - x0, lift)
  // 毛巾前沿锯齿绒边
  if (towel) {
    ctx.fillStyle = '#efc184'
    for (let x = x0 + 2; x < x1 - 2; x += 5) {
      ctx.beginPath()
      ctx.arc(x + 2, ft, 2.2, 0, Math.PI)
      ctx.fill()
    }
  }
  // 右侧面
  ctx.fillStyle = towel ? '#b57c3a' : '#6c869c'
  ctx.beginPath()
  ctx.moveTo(x1, ft)
  ctx.lineTo(x1 + skew, bt)
  ctx.lineTo(x1 + skew, bt + lift)
  ctx.lineTo(x1, ft + lift)
  ctx.closePath()
  ctx.fill()
  // 轮廓
  ctx.strokeStyle = towel ? 'rgba(140,86,30,0.6)' : 'rgba(64,86,106,0.55)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(x0, ft + lift)
  ctx.lineTo(x0, ft)
  ctx.lineTo(x1, ft)
  ctx.lineTo(x1 + skew, bt)
  ctx.lineTo(x1 + skew, bt + lift)
  ctx.stroke()
  ctx.restore()
}

/* ------------------------------------------------------------------ */
/* 几何                                                                */
/* ------------------------------------------------------------------ */

/** 木块 / 细绳 / 测力计 的位置（与 surface 的抬升相关） */
export function benchGeom(bx = START_BX, surface = 'wood') {
  const lift = surface === 'wood' ? 0 : FABRIC_LIFT
  const baseY = 151 - lift // 木块正面底边
  const topFrontY = baseY - 24
  const topBackY = topFrontY - 13
  const topCx = bx + 4 // 顶面中心（斜投影 dx/2）
  const topCy = topFrontY - 6.5
  const hookX = bx + 30
  const hookY = baseY - 12
  const scaleX = hookX + 26 // 测力计壳体左边
  const scaleCy = hookY
  const ringCx = scaleX + SCALE.L + 6
  return { lift, baseY, topFrontY, topBackY, topCx, topCy, hookX, hookY, scaleX, scaleCy, ringCx }
}

/** 单只砝码落在木块顶面上的底边 y（side: -1 左 / 0 中 / 1 右） */
export function weightBaseY(topCy) {
  return topCy + 2.5
}

/** 砝码在木块顶面的 x（1 个居中；2 个分列左右） */
export function weightCx(topCx, count, index) {
  if (count <= 1) return topCx
  return topCx + (index === 0 ? -11 : 11)
}

/* ------------------------------------------------------------------ */
/* 木块                                                                */
/* ------------------------------------------------------------------ */

/** 木块（10×4×6 cm → 正面 60×24，斜投影 dx=8、dy=13） */
export function drawBlock(ctx, { bx = START_BX, lift = 0, alpha = 1 } = {}) {
  const baseY = 151 - lift
  const topF = baseY - 24
  const topB = topF - 13
  const sx = 8
  ctx.save()
  if (alpha < 1) ctx.globalAlpha = alpha
  // 落在板/布上的接触阴影
  ctx.fillStyle = 'rgba(40,25,8,0.22)'
  ctx.beginPath()
  ctx.ellipse(bx + 4, baseY + 1.2, 34, 4.2, 0, 0, Math.PI * 2)
  ctx.fill()
  // 顶面（受光最亮）
  const tg = ctx.createLinearGradient(bx - 30, topB, bx + 38, topF)
  tg.addColorStop(0, '#fbe8c4')
  tg.addColorStop(0.5, '#f4d9ab')
  tg.addColorStop(1, '#e9c894')
  ctx.fillStyle = tg
  ctx.beginPath()
  ctx.moveTo(bx - 30, topF)
  ctx.lineTo(bx + 30, topF)
  ctx.lineTo(bx + 30 + sx, topB)
  ctx.lineTo(bx - 30 + sx, topB)
  ctx.closePath()
  ctx.fill()
  // 顶面木纹
  ctx.save()
  ctx.clip()
  ctx.strokeStyle = 'rgba(176,128,72,0.38)'
  ctx.lineWidth = 0.9
  for (let i = 0; i < 3; i++) {
    const k = (i + 1) / 4
    ctx.beginPath()
    ctx.moveTo(bx - 30, topF - k * (topF - topB))
    ctx.quadraticCurveTo(bx + 2, topF - k * (topF - topB) + 1.2, bx + 38, topB + (1 - k) * (topF - topB))
    ctx.stroke()
  }
  ctx.restore()
  // 右侧面（背光）
  const rg = ctx.createLinearGradient(bx + 30, topF, bx + 38, baseY)
  rg.addColorStop(0, '#d3a46a')
  rg.addColorStop(1, '#b8884f')
  ctx.fillStyle = rg
  ctx.beginPath()
  ctx.moveTo(bx + 30, topF)
  ctx.lineTo(bx + 38, topB)
  ctx.lineTo(bx + 38, topB + 24)
  ctx.lineTo(bx + 30, baseY)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = 'rgba(140,96,48,0.45)'
  ctx.lineWidth = 0.8
  ctx.beginPath()
  ctx.moveTo(bx + 33.5, topF - 1)
  ctx.lineTo(bx + 33.5, baseY - 4)
  ctx.stroke()
  // 正面
  const fg = ctx.createLinearGradient(0, topF, 0, baseY)
  fg.addColorStop(0, '#ecca97')
  fg.addColorStop(0.6, '#e2bb82')
  fg.addColorStop(1, '#d2a66b')
  ctx.fillStyle = fg
  rr(ctx, bx - 30, topF, 60, 24, 1.6)
  ctx.fill()
  // 正面木纹
  ctx.strokeStyle = 'rgba(165,114,58,0.4)'
  ctx.lineWidth = 0.9
  for (let i = 0; i < 3; i++) {
    const y = topF + 6 + i * 6.5
    ctx.beginPath()
    ctx.moveTo(bx - 26, y)
    ctx.bezierCurveTo(bx - 10, y - 1.4, bx + 8, y + 1.6, bx + 26, y - 0.4)
    ctx.stroke()
  }
  // 棱线
  ctx.strokeStyle = 'rgba(130,88,42,0.55)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(bx - 30, baseY)
  ctx.lineTo(bx - 30, topF)
  ctx.lineTo(bx + 30, topF)
  ctx.lineTo(bx + 38, topB)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(bx + 30, baseY)
  ctx.lineTo(bx + 30, topF)
  ctx.moveTo(bx + 30, baseY)
  ctx.lineTo(bx + 38, topB + 24)
  ctx.stroke()
  // 右侧面羊眼挂钩（细绳系在这里）
  ctx.strokeStyle = '#7f8a96'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(bx + 31.5, topF + 12, 2.6, -Math.PI * 0.6, Math.PI * 0.75)
  ctx.stroke()
  ctx.restore()
}

/* ------------------------------------------------------------------ */
/* 条形盒弹簧测力计（5 N，0.2 N 分度）                                    */
/* ------------------------------------------------------------------ */

/**
 * 水平放置的条形盒测力计：左端挂钩（连木块），右端圆环（手拉）。
 * 刻度：0 在靠圆环一侧（右），5 N 在靠挂钩一侧（左），1 N = 15.2 px，0.2 N ≈ 3.04 px。
 * @param {number} x 壳体左边 x
 * @param {number} cy 壳体中心 y
 * @param {{reading?: number, dim?: boolean}} opts
 */
export function drawScale(ctx, x, cy, { reading = 0, dim = false } = {}) {
  const L = SCALE.L
  const H = SCALE.H
  const { zeroX, pxN } = SCALE
  const top = cy - H / 2
  ctx.save()
  if (dim) ctx.globalAlpha = 0.45
  // —— 挂钩（左端）——
  ctx.strokeStyle = '#9aa5b0'
  ctx.lineWidth = 2.6
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x - 1, cy)
  ctx.lineTo(x - 6, cy)
  ctx.bezierCurveTo(x - 12, cy, x - 12, cy + 6, x - 10.5, cy + 8)
  ctx.stroke()
  ctx.strokeStyle = '#e3e9ee'
  ctx.lineWidth = 0.9
  ctx.beginPath()
  ctx.moveTo(x - 2, cy - 0.8)
  ctx.lineTo(x - 6, cy - 0.8)
  ctx.stroke()
  // 挂钩座
  const mg = ctx.createLinearGradient(0, cy - 4, 0, cy + 4)
  mg.addColorStop(0, '#dfe5ea')
  mg.addColorStop(1, '#9aa5b0')
  ctx.fillStyle = mg
  rr(ctx, x - 4, cy - 4.2, 5, 8.4, 1.6)
  ctx.fill()
  // —— 圆环（右端）——
  ctx.strokeStyle = '#8f9aa6'
  ctx.lineWidth = 2.6
  ctx.beginPath()
  ctx.ellipse(x + L + 6, cy, 5.2, 7.6, 0, 0, Math.PI * 2)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(236,242,246,0.95)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.ellipse(x + L + 6, cy, 5.2, 7.6, 0, Math.PI * 1.05, Math.PI * 1.7)
  ctx.stroke()
  ctx.fillStyle = '#b3bdc7'
  rr(ctx, x + L - 2.5, cy - 4.2, 6, 8.4, 1.6)
  ctx.fill()
  // —— 壳体（墨绿）——
  const bg = ctx.createLinearGradient(0, top, 0, top + H)
  bg.addColorStop(0, '#2d9483')
  bg.addColorStop(0.18, '#218172')
  bg.addColorStop(0.8, '#1b6e61')
  bg.addColorStop(1, '#155a4f')
  ctx.fillStyle = bg
  rr(ctx, x, top, L, H, 4.5)
  ctx.fill()
  // 壳体顶部高光
  ctx.fillStyle = 'rgba(255,255,255,0.16)'
  rr(ctx, x + 4, top + 1.2, L - 8, 2.2, 1.1)
  ctx.fill()
  // —— 白面板 ——
  const fx = x + 4
  const fy = cy - 10.5
  const fw = L - 8
  const fh = 21
  const pg = ctx.createLinearGradient(0, fy, 0, fy + fh)
  pg.addColorStop(0, '#ffffff')
  pg.addColorStop(1, '#f1f5f2')
  ctx.fillStyle = pg
  rr(ctx, fx, fy, fw, fh, 2.4)
  ctx.fill()
  ctx.strokeStyle = 'rgba(0,0,0,0.22)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  // —— 中央滑槽（黑）——
  const slotY = cy + 2.2
  ctx.fillStyle = '#1d2a2a'
  rr(ctx, x + 9, slotY - 2.1, L - 18, 4.2, 1.6)
  ctx.fill()
  // —— 刻度线与数字 ——
  ctx.strokeStyle = '#223131'
  ctx.lineCap = 'butt'
  const total = Math.round(SPRING.rangeN / SPRING.divisionN) // 25 格
  for (let i = 0; i <= total; i++) {
    const v = i * SPRING.divisionN
    const px = x + zeroX - v * pxN
    const major = i % 5 === 0
    // 上侧刻度（从滑槽上缘向上）
    ctx.lineWidth = major ? 1.05 : 0.7
    ctx.beginPath()
    ctx.moveTo(px, slotY - 2.1)
    ctx.lineTo(px, slotY - 2.1 - (major ? 5.4 : 3))
    ctx.stroke()
    // 下侧刻度（从滑槽下缘向下）
    ctx.beginPath()
    ctx.moveTo(px, slotY + 2.1)
    ctx.lineTo(px, slotY + 2.1 + (major ? 4.2 : 2.2))
    ctx.stroke()
    if (major) {
      const label = String(Math.round(v))
      // 数字压在白底上（描一圈白边防被槽/刻度吃字）
      txt(ctx, label, px, slotY - 8.9, { color: '#162222', fs: 7.2, align: 'center', weight: 800 })
    }
  }
  // 单位 N（面板左上）
  txt(ctx, 'N', x + 12.5, slotY - 8.9, { color: '#1d4e46', fs: 6.2, align: 'center', weight: 800 })
  // 面板顶部小字「条形测力计 5N」（很淡，增加实物感）
  txt(ctx, '条形测力计 5N', x + L / 2, fy + 3.2, { color: 'rgba(30,60,55,0.5)', fs: 5.2, align: 'center', weight: 700 })
  // —— 指针（红色，随示数沿槽滑动）——
  const clamped = Math.max(0, Math.min(SPRING.rangeN, reading || 0))
  const nx = x + zeroX - clamped * pxN
  ctx.strokeStyle = '#d5342a'
  ctx.lineWidth = 2.2
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(nx, slotY - 5)
  ctx.lineTo(nx, slotY + 7.6)
  ctx.stroke()
  ctx.fillStyle = '#d5342a'
  ctx.beginPath()
  ctx.arc(nx, slotY + 0.2, 3.1, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.75)'
  ctx.beginPath()
  ctx.arc(nx - 0.9, slotY - 0.7, 1, 0, Math.PI * 2)
  ctx.fill()
  // 玻璃反光
  ctx.fillStyle = 'rgba(255,255,255,0.2)'
  ctx.beginPath()
  ctx.moveTo(fx + 6, fy + 1)
  ctx.lineTo(fx + 22, fy + 1)
  ctx.lineTo(fx + 12, fy + fh - 1)
  ctx.lineTo(fx + 2, fy + fh - 1)
  ctx.closePath()
  ctx.fill()
  // 外轮廓
  ctx.strokeStyle = 'rgba(10,50,44,0.7)'
  ctx.lineWidth = 1
  rr(ctx, x, top, L, H, 4.5)
  ctx.stroke()
  ctx.restore()
}

/** 握住圆环的右手（简化写实手形） */
export function drawHand(ctx, ringCx, cy) {
  ctx.save()
  const skin = ctx.createLinearGradient(0, cy - 16, 0, cy + 16)
  skin.addColorStop(0, '#f9d3af')
  skin.addColorStop(0.6, '#f1c093')
  skin.addColorStop(1, '#dd9f6f')
  ctx.strokeStyle = '#b07a50'
  ctx.lineWidth = 1
  // 手掌
  ctx.fillStyle = skin
  rr(ctx, ringCx + 11, cy - 15, 32, 30, 12)
  ctx.fill()
  ctx.stroke()
  // 四指（从手掌向左弯扣住圆环）
  const fys = [-10.6, -3.6, 3.4, 10.4]
  fys.forEach((dy) => {
    ctx.fillStyle = '#f6caa0'
    rr(ctx, ringCx - 1.5, cy + dy - 4.2, 19, 8.4, 4.2)
    ctx.fill()
    ctx.stroke()
  })
  // 拇指（压在食指上方）
  ctx.fillStyle = '#fad7b5'
  rr(ctx, ringCx + 6, cy - 16.5, 22, 8.6, 4.3)
  ctx.fill()
  ctx.stroke()
  // 手腕
  ctx.fillStyle = skin
  rr(ctx, ringCx + 38, cy - 12, 14, 24, 5)
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}

/** 受力箭头：拉力 F（红，向右）、滑动摩擦力 f（蓝，向左），1 N = 14 px */
export function drawForceArrows(ctx, { bx = START_BX, lift = 0, F = 0, f = 0, labels = true } = {}) {
  const baseY = 151 - lift
  const pxN = 14
  ctx.save()
  const draw = (x0, y, dir, len, color) => {
    if (!(len > 2)) return
    const x1 = x0 + dir * len
    ctx.strokeStyle = color
    ctx.fillStyle = color
    ctx.lineWidth = 2.4
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(x0, y)
    ctx.lineTo(x1 - dir * 4, y)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(x1 + dir * 2.5, y)
    ctx.lineTo(x1 - dir * 5.5, y - 4.2)
    ctx.lineTo(x1 - dir * 5.5, y + 4.2)
    ctx.closePath()
    ctx.fill()
  }
  draw(bx + 4, baseY - 19, 1, F * pxN, '#d9482f') // 拉力 F → 向右
  draw(bx - 4, baseY - 5, -1, f * pxN, '#2367ad') // 摩擦力 f → 向左
  if (labels) {
    // 标签抬高到 baseY−40（木块顶面上方），避开木块顶面的砝码
    if (F > 0) txt(ctx, `F=${F.toFixed(1)}N`, bx + 8 + F * pxN, baseY - 40, { color: '#b2331d', fs: 8.6, align: 'left', weight: 800 })
    if (f > 0) txt(ctx, `f=${f.toFixed(1)}N`, bx - 8 - f * pxN, baseY + 10, { color: '#1b4f86', fs: 8.6, align: 'right', weight: 800 })
  }
  ctx.restore()
}

/* ------------------------------------------------------------------ */
/* 组合：整套实验台（木板 + 布 + 木块 + 砝码 + 细绳 + 测力计 + 手）        */
/* ------------------------------------------------------------------ */

/**
 * 绘制完整实验台（原点居中的 720×480 设计坐标内）。
 * @param {object} o
 * @param {'wood'|'cotton'|'towel'} [o.surface]
 * @param {number} [o.weights] 放在木块上的砝码个数 0..2
 * @param {number} [o.bx] 木块中心 x
 * @param {number} [o.reading] 测力计示数（N）
 * @param {object} [o.show] 显示开关
 * @param {boolean} [o.arrows] 是否画 F / f 箭头
 */
export function drawBench(ctx, {
  surface = 'wood',
  weights = 0,
  bx = START_BX,
  reading = 0,
  show = {},
  arrows = false,
  arrowF = 0,
  arrowf = 0,
  arrowLabels = true,
  readingClamp = true,
} = {}) {
  const s = { board: true, block: true, scale: true, hand: true, string: true, ...show }
  const g = benchGeom(bx, surface)
  ctx.save()
  // 1 木板
  if (s.board) drawBoard(ctx)
  // 2 接触面布/毛巾（铺在木板上）
  if (surface !== 'wood') drawFabricStrip(ctx, surface)
  // 3 木块
  if (s.block) drawBlock(ctx, { bx, lift: g.lift })
  // 4 砝码（落在木块顶面；2 个分列左右，单个居中）
  const wOn = Math.max(0, Math.min(2, weights | 0))
  if (s.block && wOn > 0) {
    // 接触阴影
    ctx.fillStyle = 'rgba(70,45,15,0.2)'
    for (let i = 0; i < wOn; i++) {
      const cx = weightCx(g.topCx, wOn, i)
      ctx.beginPath()
      ctx.ellipse(cx, weightBaseY(g.topCy) + 0.6, WEIGHT_R + 1.6, 3.4, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    for (let i = 0; i < wOn; i++) {
      drawHookWeight(ctx, weightCx(g.topCx, wOn, i), weightBaseY(g.topCy))
    }
    // 两个砝码之间的底缘暗部（贴合感）
    if (wOn === 2) {
      ctx.fillStyle = 'rgba(80,52,12,0.22)'
      ctx.beginPath()
      ctx.ellipse(g.topCx, weightBaseY(g.topCy) + 1.4, 22, 2.4, 0, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  // 5 细绳（木块挂钩 → 测力计挂钩）
  if (s.block && s.scale && s.string) {
    ctx.strokeStyle = '#6b7280'
    ctx.lineWidth = 1.5
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(g.hookX + 1.5, g.hookY)
    ctx.quadraticCurveTo((g.hookX + g.scaleX - 7) / 2, g.hookY + 2.4, g.scaleX - 7.5, g.scaleCy + 3.5)
    ctx.stroke()
  }
  // 6 测力计
  if (s.scale) {
    let r = reading
    if (readingClamp) r = Math.max(0, Math.min(SPRING.rangeN, r))
    drawScale(ctx, g.scaleX, g.scaleCy, { reading: r })
  }
  // 7 手
  if (s.scale && s.hand) drawHand(ctx, g.ringCx, g.scaleCy)
  // 8 受力箭头
  if (arrows && s.block) drawForceArrows(ctx, { bx, lift: g.lift, F: arrowF, f: arrowf, labels: arrowLabels })
  ctx.restore()
  return g
}