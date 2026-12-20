/**
 * densityRig.js — 「测量物质密度」器材写实画法（Tab1 实验演示 / Tab2 自己动手 共用唯一来源）
 *
 * 设计坐标 720×480（原点居中，x ∈ [−360, 360]，y ∈ [−240, 240]）。
 * 比例：PPC = 7.0 px/cm（70 px = 10 cm）；所有器材先按实物毫米数折算再画：
 *   托盘天平 200 g：底座 210×22 mm（高 15.4 px），总高 135 mm（94.5 px），横梁 180 mm（126 px），秤盘 Ø90 mm（63 px），标尺 0–5 g 共 70 px；
 *   量筒 100 mL：高 250 mm（175 px），外径 32 mm（22.4 px），刻度段 0–100 mL 占 160 px（1 mL = 1.6 px）；
 *   烧杯 250 mL：Ø70×95 mm（49×66.5 px）；砝码盒 180×90 mm（126×63 px）。
 */
import { WEIGHTS, balanceState, beamAngleRad } from './densityModel'

export const FONT = '"Microsoft YaHei", "PingFang SC", sans-serif'
export const MONO = 'Consolas, "Courier New", monospace'

export const PPC = 7.0
export const DESK_Y = 132
export const BX = -190 // 托盘天平中心 x
export const WBX = -22 // 砝码盒中心 x
export const CYX = 116 // 量筒中心 x
export const BKX = 185 // 烧杯（桌上待用）中心 x
export const STX = 240 // 石块（桌上待用）中心 x
export const BRX = 300 // 盐水瓶中心 x

export const PAN_RX = 31.5
export const PAN_HANG = 36
export const BEAM_Y = DESK_Y - 85
export const BEAM_HALF = 63
export const SCALE_LEN = 70
export const SCALE_X0 = -35

export const CYL_H = 175
export const CYL_R = 11.2
export const CYL_Y0 = DESK_Y - 8
export const CYL_ML_PX = 1.6
export const CYL_TOP = DESK_Y - CYL_H

export const BEAKER_W = 49
export const BEAKER_H = 66.5

/** 量筒刻度 y（v: mL） */
export function cylY(vMl) {
  return CYL_Y0 - vMl * CYL_ML_PX
}

/** 砝码盒内 6 个砝码的位置（相对盒左上角 (WBX−63, DESK_Y−63)） */
export const BOX_SLOTS = [
  { id: 'w100', dx: 31, dy: 21, r: 14.2 },
  { id: 'w50', dx: 91, dy: 21, r: 12.0 },
  { id: 'w20a', dx: 21, dy: 48, r: 9.2 },
  { id: 'w20b', dx: 52, dy: 48, r: 9.2 },
  { id: 'w10', dx: 80, dy: 48, r: 7.8 },
  { id: 'w5', dx: 105, dy: 47, r: 6.2 },
]

/** 砝码直径（px）：按实物口径粗估（100 g Ø42 mm，50 g Ø36，20 g Ø28，10 g Ø24，5 g Ø19） */
export function weightRadius(value) {
  if (value >= 100) return 14.2
  if (value >= 50) return 12.0
  if (value >= 20) return 9.2
  if (value >= 10) return 7.8
  return 6.2
}

/* ------------------------------------------------------------------ */
/* 基础画笔                                                             */
/* ------------------------------------------------------------------ */

export function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rad, y)
  ctx.lineTo(x + w - rad, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad)
  ctx.lineTo(x + w, y + h - rad)
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h)
  ctx.lineTo(x + rad, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad)
  ctx.lineTo(x, y + rad)
  ctx.quadraticCurveTo(x, y, x + rad, y)
  ctx.closePath()
}

export function txt(ctx, text, x, y, { color = '#37474F', fs = 10, align = 'left', weight = 700, font = FONT, baseline = 'middle' } = {}) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${font}`
  ctx.fillStyle = color
  ctx.textAlign = align
  ctx.textBaseline = baseline
  ctx.fillText(text, x, y)
  ctx.restore()
}

export function card(ctx, x, y, w, h, { r = 12, fill = 'rgba(255,255,255,0.97)', stroke = '#DDE5ED', lw = 1.2 } = {}) {
  ctx.save()
  rr(ctx, x, y, w, h, r)
  ctx.fillStyle = fill
  ctx.fill()
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = lw
    ctx.stroke()
  }
  ctx.restore()
}

export function tagC(ctx, cx, cy, text, { bg = 'rgba(255,248,231,0.96)', stroke = '#E6C37A', color = '#8A5A00', fs = 9.2, h = 19, weight = 800, padX = 9 } = {}) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${FONT}`
  const w = ctx.measureText(text).width + padX * 2
  rr(ctx, cx - w / 2, cy - h / 2, w, h, h / 2)
  ctx.fillStyle = bg
  ctx.fill()
  ctx.strokeStyle = stroke
  ctx.lineWidth = 1.1
  ctx.stroke()
  txt(ctx, text, cx, cy + 0.3, { color, fs, align: 'center', weight })
  ctx.restore()
}

/** 不装配时的虚线 ghost 框（脉冲虚线 + 名称 + 序号） */
export function drawGhost(ctx, x, y, w, h, text, clock, idx = 0) {
  ctx.save()
  const pulse = 0.55 + 0.45 * Math.sin(clock * 3.2 + idx)
  ctx.setLineDash([6, 4])
  ctx.lineDashOffset = -clock * 14
  rr(ctx, x, y, w, h, 10)
  ctx.fillStyle = `rgba(255,152,0,${0.06 + 0.05 * pulse})`
  ctx.fill()
  ctx.strokeStyle = `rgba(230,81,0,${0.45 + 0.4 * pulse})`
  ctx.lineWidth = 1.6
  ctx.stroke()
  ctx.setLineDash([])
  txt(ctx, text, x + w / 2, y + h / 2, { color: '#BF360C', fs: 10.5, weight: 800, align: 'center' })
  ctx.restore()
}

/* ------------------------------------------------------------------ */
/* 背景：浅色实验室 + 木桌面                                             */
/* ------------------------------------------------------------------ */

export function drawRoom(ctx, W, H) {
  ctx.save()
  // 墙面
  const wallBottom = Math.max(DESK_Y, H / 2 - 4)
  const g = ctx.createLinearGradient(0, -H / 2, 0, wallBottom)
  g.addColorStop(0, '#F7FAFD')
  g.addColorStop(1, '#E9F0F6')
  ctx.fillStyle = g
  ctx.fillRect(-W / 2, -H / 2, W, H)
  // 桌面
  const dg = ctx.createLinearGradient(0, DESK_Y, 0, H / 2)
  dg.addColorStop(0, '#E6D5B6')
  dg.addColorStop(0.08, '#D9C7A6')
  dg.addColorStop(1, '#C6B08A')
  ctx.fillStyle = dg
  ctx.fillRect(-W / 2, DESK_Y, W, H / 2 - DESK_Y + 4)
  // 桌面木纹（细线）
  ctx.strokeStyle = 'rgba(150,120,70,0.16)'
  ctx.lineWidth = 1
  for (let i = 0; i < 5; i++) {
    const y = DESK_Y + 16 + i * 20
    ctx.beginPath()
    ctx.moveTo(-W / 2, y)
    for (let x = -W / 2; x <= W / 2; x += 60) {
      ctx.lineTo(x, y + Math.sin((x + i * 37) * 0.03) * 2.2)
    }
    ctx.stroke()
  }
  // 桌面后沿亮线 + 阴影
  ctx.fillStyle = 'rgba(255,255,255,0.55)'
  ctx.fillRect(-W / 2, DESK_Y, W, 1.6)
  ctx.fillStyle = 'rgba(90,70,40,0.12)'
  ctx.fillRect(-W / 2, DESK_Y - 2, W, 2)
  ctx.restore()
}

/* ------------------------------------------------------------------ */
/* 砝码                                                                */
/* ------------------------------------------------------------------ */

export function drawWeight(ctx, cx, bottomY, value, { dim = false } = {}) {
  const r = weightRadius(value)
  const h = Math.max(7, r * 1.18)
  ctx.save()
  if (dim) ctx.globalAlpha = 0.35
  // 底部阴影
  ctx.fillStyle = 'rgba(60,50,20,0.18)'
  ctx.beginPath()
  ctx.ellipse(cx, bottomY, r * 1.04, r * 0.3, 0, 0, Math.PI * 2)
  ctx.fill()
  // 圆柱体
  const g = ctx.createLinearGradient(cx - r, 0, cx + r, 0)
  g.addColorStop(0, '#B8892B')
  g.addColorStop(0.35, '#F3D77A')
  g.addColorStop(0.6, '#E1BE55')
  g.addColorStop(1, '#9C7422')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.moveTo(cx - r, bottomY - 2.5)
  ctx.lineTo(cx - r, bottomY - h)
  ctx.ellipse(cx, bottomY - h, r, r * 0.32, 0, Math.PI, 0, false)
  ctx.lineTo(cx + r, bottomY - 2.5)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = 'rgba(90,64,10,0.55)'
  ctx.lineWidth = 0.9
  ctx.stroke()
  // 顶面
  ctx.fillStyle = '#F7E199'
  ctx.beginPath()
  ctx.ellipse(cx, bottomY - h, r, r * 0.32, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  // 提钮
  ctx.fillStyle = '#C9A23F'
  ctx.beginPath()
  ctx.ellipse(cx, bottomY - h - 1.6, r * 0.3, r * 0.2, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = 'rgba(90,64,10,0.5)'
  ctx.stroke()
  // 克数刻字
  if (r >= 8.6) {
    txt(ctx, String(value), cx, bottomY - h * 0.48, { color: 'rgba(70,48,0,0.78)', fs: r >= 12 ? 7.4 : 6.2, weight: 800, align: 'center', font: MONO })
  }
  ctx.restore()
}

/** 砝码盒：6 个凹槽 + 未取走的砝码 */
export function drawWeightBox(ctx, { placedIds = [] } = {}) {
  const x0 = WBX - 63
  const y0 = DESK_Y - 63
  ctx.save()
  // 盒影
  ctx.fillStyle = 'rgba(60,50,20,0.16)'
  ctx.beginPath()
  ctx.ellipse(WBX, DESK_Y - 1, 66, 4.5, 0, 0, Math.PI * 2)
  ctx.fill()
  // 盒体
  const g = ctx.createLinearGradient(0, y0, 0, y0 + 63)
  g.addColorStop(0, '#2D6DA8')
  g.addColorStop(1, '#1C4E82')
  ctx.fillStyle = g
  rr(ctx, x0, y0, 126, 63, 6)
  ctx.fill()
  ctx.strokeStyle = '#12365C'
  ctx.lineWidth = 1.3
  ctx.stroke()
  // 内衬
  ctx.fillStyle = '#3A7CB8'
  rr(ctx, x0 + 5, y0 + 6, 116, 51, 4)
  ctx.fill()
  ctx.strokeStyle = 'rgba(12,40,70,0.5)'
  ctx.lineWidth = 1
  ctx.stroke()
  // 砝码
  for (const s of BOX_SLOTS) {
    const cx = x0 + s.dx
    const cy = y0 + s.dy
    // 凹槽
    ctx.fillStyle = 'rgba(14,42,74,0.55)'
    ctx.beginPath()
    ctx.ellipse(cx, cy + 3, s.r * 1.08, s.r * 0.42, 0, 0, Math.PI * 2)
    ctx.fill()
    if (!placedIds.includes(s.id)) {
      const w = WEIGHTS.find((w) => w.id === s.id)
      drawWeight(ctx, cx, cy + 4, w ? w.value : 0)
    }
  }
  ctx.restore()
}

/* ------------------------------------------------------------------ */
/* 石块                                                                */
/* ------------------------------------------------------------------ */

export function drawStone(ctx, cx, bottomY, { scale = 1, withString = true, sink = 0 } = {}) {
  ctx.save()
  ctx.translate(cx, bottomY)
  ctx.scale(scale, scale)
  if (withString) {
    ctx.strokeStyle = '#8D6E63'
    ctx.lineWidth = 1.1
    ctx.beginPath()
    ctx.moveTo(-2, -17)
    ctx.quadraticCurveTo(-7 + sink * 5, -27, -12 + sink * 20, -30 - sink * 4)
    ctx.stroke()
  }
  // 不规则石块：24 × 19 px（约 34 × 27 mm）
  const path = new Path2D()
  path.moveTo(-12, -1.5)
  path.quadraticCurveTo(-13.5, -9, -9, -14)
  path.quadraticCurveTo(-4, -19.5, 3, -18)
  path.quadraticCurveTo(10.5, -17, 12.5, -10)
  path.quadraticCurveTo(14, -4, 10, -1)
  path.quadraticCurveTo(2, 2.4, -12, -1.5)
  path.closePath()
  const g = ctx.createLinearGradient(-12, -18, 12, 2)
  g.addColorStop(0, '#B9C2C7')
  g.addColorStop(0.5, '#8B959B')
  g.addColorStop(1, '#5F6A70')
  ctx.fillStyle = g
  ctx.fill(path)
  ctx.strokeStyle = '#4B565C'
  ctx.lineWidth = 1.1
  ctx.stroke(path)
  // 高光与纹理
  ctx.strokeStyle = 'rgba(255,255,255,0.45)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(-8, -12)
  ctx.quadraticCurveTo(-4, -16, 2, -15)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(50,60,66,0.45)'
  ctx.lineWidth = 0.8
  ctx.beginPath()
  ctx.moveTo(-3, -11)
  ctx.lineTo(2, -7)
  ctx.lineTo(7, -9)
  ctx.stroke()
  ctx.restore()
}

/* ------------------------------------------------------------------ */
/* 烧杯（250 mL，Ø70×95 mm）                                            */
/* ------------------------------------------------------------------ */

export function drawBeaker(ctx, cx, baseY, { liquidMl = 0, waterTint = false } = {}) {
  const w = BEAKER_W
  const h = BEAKER_H
  const x0 = cx - w / 2
  const y0 = baseY - h
  ctx.save()
  // 影子
  ctx.fillStyle = 'rgba(60,50,20,0.16)'
  ctx.beginPath()
  ctx.ellipse(cx, baseY - 0.5, w / 2 + 2, 3.4, 0, 0, Math.PI * 2)
  ctx.fill()
  // 玻璃体
  ctx.beginPath()
  ctx.moveTo(x0 - 2.5, y0) // 杯嘴
  ctx.lineTo(x0, y0 + 1.5)
  ctx.lineTo(x0, baseY - 4)
  ctx.quadraticCurveTo(x0, baseY, x0 + 5, baseY)
  ctx.lineTo(x0 + w - 5, baseY)
  ctx.quadraticCurveTo(x0 + w, baseY, x0 + w, baseY - 4)
  ctx.lineTo(x0 + w, y0)
  ctx.lineTo(x0 + 2, y0)
  ctx.closePath()
  ctx.fillStyle = 'rgba(225,242,250,0.42)'
  ctx.fill()
  // 液体
  if (liquidMl > 0) {
    const maxMl = 250
    const hL = Math.min(h - 5, (liquidMl / maxMl) * (h - 6))
    const yL = baseY - 1.5 - hL
    ctx.save()
    ctx.beginPath()
    ctx.rect(x0 + 1.6, y0 + 2, w - 3.2, h - 4)
    ctx.clip()
    const lg = ctx.createLinearGradient(0, yL, 0, baseY)
    if (waterTint) {
      lg.addColorStop(0, 'rgba(150,205,240,0.72)')
      lg.addColorStop(1, 'rgba(90,160,210,0.78)')
    } else {
      lg.addColorStop(0, 'rgba(255,236,170,0.72)')
      lg.addColorStop(1, 'rgba(240,200,90,0.76)')
    }
    ctx.fillStyle = lg
    ctx.fillRect(x0 + 1.6, yL, w - 3.2, baseY - yL)
    ctx.fillStyle = 'rgba(255,255,255,0.5)'
    ctx.beginPath()
    ctx.ellipse(cx, yL, w / 2 - 2, 1.9, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = waterTint ? 'rgba(21,101,192,0.65)' : 'rgba(190,140,20,0.65)'
    ctx.lineWidth = 0.9
    ctx.stroke()
    ctx.restore()
  }
  // 杯壁墨线 + 高光
  ctx.strokeStyle = '#5B6B76'
  ctx.lineWidth = 1.3
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(x0 + 4.5, y0 + 6)
  ctx.lineTo(x0 + 4.5, baseY - 9)
  ctx.stroke()
  // 杯口
  ctx.strokeStyle = '#5B6B76'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.ellipse(cx, y0 + 0.6, w / 2, 2.6, 0, 0, Math.PI * 2)
  ctx.stroke()
  // 刻度（50 / 100 / 150 / 200 mL）
  ctx.strokeStyle = 'rgba(69,90,100,0.8)'
  ctx.lineWidth = 0.9
  for (let i = 1; i <= 5; i++) {
    const y = baseY - (i * 50 / 250) * (h - 6) - 1.5
    ctx.beginPath()
    ctx.moveTo(x0 + w - 11, y)
    ctx.lineTo(x0 + w - 1.8, y)
    ctx.stroke()
  }
  ctx.restore()
}

/* ------------------------------------------------------------------ */
/* 量筒（100 mL，分度 1 mL）                                            */
/* ------------------------------------------------------------------ */

export function drawCylinder(ctx, { vMl = 0, stoneIn = false, showLevelTag = null, highlight = false } = {}) {
  const cx = CYX
  const x0 = cx - CYL_R
  const bottom = DESK_Y - 5
  const top = CYL_TOP
  const bodyH = bottom - top
  ctx.save()
  // 底座（玻璃喇叭脚）
  ctx.fillStyle = 'rgba(60,50,20,0.16)'
  ctx.beginPath()
  ctx.ellipse(cx, DESK_Y - 0.5, 20, 4, 0, 0, Math.PI * 2)
  ctx.fill()
  const fg = ctx.createLinearGradient(cx - 19, 0, cx + 19, 0)
  fg.addColorStop(0, 'rgba(170,195,210,0.85)')
  fg.addColorStop(0.4, 'rgba(240,248,252,0.9)')
  fg.addColorStop(1, 'rgba(150,175,190,0.85)')
  ctx.fillStyle = fg
  ctx.beginPath()
  ctx.ellipse(cx, DESK_Y - 4, 19, 4.6, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#607D8B'
  ctx.lineWidth = 1.1
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(cx - 11.2, DESK_Y - 7)
  ctx.quadraticCurveTo(cx - 16, DESK_Y - 5.5, cx - 19, DESK_Y - 4)
  ctx.moveTo(cx + 11.2, DESK_Y - 7)
  ctx.quadraticCurveTo(cx + 16, DESK_Y - 5.5, cx + 19, DESK_Y - 4)
  ctx.stroke()

  // 玻璃筒体（透明）
  rr(ctx, x0, top, CYL_R * 2, bodyH + 2, 2.5)
  const gl = ctx.createLinearGradient(x0, 0, x0 + CYL_R * 2, 0)
  gl.addColorStop(0, 'rgba(200,225,240,0.55)')
  gl.addColorStop(0.28, 'rgba(255,255,255,0.72)')
  gl.addColorStop(0.6, 'rgba(225,240,248,0.38)')
  gl.addColorStop(1, 'rgba(185,212,230,0.55)')
  ctx.fillStyle = gl
  ctx.fill()

  // 液体（裁剪在筒体内）
  if (vMl > 0.01) {
    const yL = cylY(Math.min(vMl, 100))
    ctx.save()
    rr(ctx, x0 + 0.8, top + 1.5, CYL_R * 2 - 1.6, bodyH - 0.5, 2)
    ctx.clip()
    const lg = ctx.createLinearGradient(x0, 0, x0 + CYL_R * 2, 0)
    lg.addColorStop(0, 'rgba(120,180,225,0.72)')
    lg.addColorStop(0.3, 'rgba(190,225,248,0.62)')
    lg.addColorStop(1, 'rgba(100,165,215,0.74)')
    ctx.fillStyle = lg
    ctx.fillRect(x0, yL, CYL_R * 2, bottom + 2 - yL)
    // 凹液面：外圈亮、中间低
    ctx.fillStyle = 'rgba(215,238,252,0.9)'
    ctx.beginPath()
    ctx.ellipse(cx, yL, CYL_R - 1, 2.5, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = 'rgba(21,101,192,0.75)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.ellipse(cx, yL, CYL_R - 1, 2.5, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(21,101,192,0.55)'
    ctx.lineWidth = 0.9
    ctx.beginPath()
    ctx.ellipse(cx, yL + 1.2, CYL_R - 4.5, 1.3, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }

  // 刻度：每 2 mL 短线，每 10 mL 长线 + 数字（0,10,…,100）
  for (let v = 0; v <= 100; v += 2) {
    const y = cylY(v)
    const major = v % 10 === 0
    ctx.strokeStyle = major ? 'rgba(38,50,56,0.88)' : 'rgba(69,90,100,0.62)'
    ctx.lineWidth = major ? 1.05 : 0.75
    ctx.beginPath()
    ctx.moveTo(x0 + CYL_R * 2 - (major ? 9.5 : 5.5), y)
    ctx.lineTo(x0 + CYL_R * 2 - 1.4, y)
    ctx.stroke()
    if (major) {
      txt(ctx, String(v), x0 + CYL_R * 2 + 3.4, y + 0.2, { color: '#37474F', fs: 6.4, weight: 700, font: MONO })
    }
  }
  // 读数高亮线
  if (highlight && vMl > 0.01) {
    const yL = cylY(Math.min(vMl, 100))
    ctx.save()
    ctx.strokeStyle = '#E65100'
    ctx.lineWidth = 1.3
    ctx.setLineDash([4, 3])
    ctx.beginPath()
    ctx.moveTo(x0 - 16, yL)
    ctx.lineTo(x0 + CYL_R * 2 + 2, yL)
    ctx.stroke()
    ctx.restore()
  }

  // 石块在筒内
  if (stoneIn) {
    ctx.save()
    rr(ctx, x0 + 1, top + 1.5, CYL_R * 2 - 2, bodyH, 2)
    ctx.clip()
    drawStone(ctx, cx - 0.5, bottom - 2.5, { scale: 0.84, withString: true, sink: 1 })
    ctx.restore()
    // 细线提到筒口外
    ctx.strokeStyle = '#8D6E63'
    ctx.lineWidth = 1.1
    ctx.beginPath()
    ctx.moveTo(cx - 1.5, bottom - 16)
    ctx.lineTo(cx - 1.5, top - 16)
    ctx.stroke()
  }

  // 玻璃前壁墨线 + 高光 + 筒口
  ctx.strokeStyle = '#607D8B'
  ctx.lineWidth = 1.4
  rr(ctx, x0, top, CYL_R * 2, bodyH + 2, 2.5)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'
  ctx.lineWidth = 1.8
  ctx.beginPath()
  ctx.moveTo(x0 + 3.2, top + 12)
  ctx.lineTo(x0 + 3.2, bottom - 12)
  ctx.stroke()
  ctx.strokeStyle = '#607D8B'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.ellipse(cx, top, CYL_R, 2.5, 0, 0, Math.PI * 2)
  ctx.stroke()

  // 液面读数小标签（左侧，对齐液面）
  if (showLevelTag != null && vMl > 0.01) {
    const yL = cylY(Math.min(vMl, 100))
    ctx.save()
    ctx.font = `800 8.4px ${MONO}`
    const label = showLevelTag
    const w = ctx.measureText(label).width + 10
    rr(ctx, x0 - 6 - w, yL - 8, w, 16, 8)
    ctx.fillStyle = 'rgba(255,243,224,0.97)'
    ctx.fill()
    ctx.strokeStyle = '#FB8C00'
    ctx.lineWidth = 1
    ctx.stroke()
    txt(ctx, label, x0 - 6 - w / 2, yL + 0.2, { color: '#E65100', fs: 8.4, weight: 800, align: 'center', font: MONO })
    ctx.restore()
  }
  ctx.restore()
}

/** 盐水瓶（250 mL 细口试剂瓶，高约 140 mm，Ø 60 mm）：盐水样品 */
export function drawBrineBottle(ctx, cx, baseY) {
  const w = 42
  const h = 98
  const x0 = cx - w / 2
  const top = baseY - h
  ctx.save()
  ctx.fillStyle = 'rgba(60,50,20,0.16)'
  ctx.beginPath()
  ctx.ellipse(cx, baseY - 0.5, w / 2 + 2, 3.6, 0, 0, Math.PI * 2)
  ctx.fill()
  // 瓶身
  ctx.beginPath()
  ctx.moveTo(x0, baseY)
  ctx.lineTo(x0, top + 26)
  ctx.quadraticCurveTo(x0, top + 18, cx - 8, top + 14)
  ctx.lineTo(cx - 8, top)
  ctx.lineTo(cx + 8, top)
  ctx.lineTo(cx + 8, top + 14)
  ctx.quadraticCurveTo(x0 + w, top + 18, x0 + w, top + 26)
  ctx.lineTo(x0 + w, baseY)
  ctx.closePath()
  // 液体（约 54.5 mL 盐水，占瓶身下部）
  ctx.save()
  ctx.clip()
  ctx.fillStyle = 'rgba(210,232,246,0.55)'
  ctx.fillRect(x0, top, w, h)
  const yL = baseY - 25
  const lg = ctx.createLinearGradient(0, yL, 0, baseY)
  lg.addColorStop(0, 'rgba(150,205,240,0.85)')
  lg.addColorStop(1, 'rgba(95,165,215,0.88)')
  ctx.fillStyle = lg
  ctx.fillRect(x0, yL, w, baseY - yL)
  ctx.restore()
  ctx.strokeStyle = '#5B6B76'
  ctx.lineWidth = 1.3
  ctx.stroke()
  // 高光
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(x0 + 4.5, top + 30)
  ctx.lineTo(x0 + 4.5, baseY - 8)
  ctx.stroke()
  // 瓶塞
  ctx.fillStyle = '#C9A9A0'
  rr(ctx, cx - 9.5, top - 5, 19, 8, 2.5)
  ctx.fill()
  ctx.strokeStyle = '#7A5B53'
  ctx.lineWidth = 1
  ctx.stroke()
  // 标签「盐水」
  rr(ctx, cx - 13, top + 44, 26, 19, 3)
  ctx.fillStyle = '#FFFDF3'
  ctx.fill()
  ctx.strokeStyle = '#BCAAA4'
  ctx.lineWidth = 0.9
  ctx.stroke()
  txt(ctx, '盐水', cx, top + 54, { color: '#37474F', fs: 8.6, weight: 800, align: 'center' })
  ctx.restore()
}

/* ------------------------------------------------------------------ */
/* 托盘天平（200 g，感量 0.2 g）                                         */
/* ------------------------------------------------------------------ */

/** 当前横梁两端（设计坐标，用于吊杆/秤盘/放物） */
export function balanceEnds(ang = 0) {
  return {
    left: { x: BX - BEAM_HALF * Math.cos(ang), y: BEAM_Y - BEAM_HALF * Math.sin(ang) },
    right: { x: BX + BEAM_HALF * Math.cos(ang), y: BEAM_Y + BEAM_HALF * Math.sin(ang) },
  }
}

export function balancePans(ang = 0) {
  const e = balanceEnds(ang)
  return {
    left: { x: e.left.x, y: e.left.y + PAN_HANG },
    right: { x: e.right.x, y: e.right.y + PAN_HANG },
  }
}

/**
 * @param {object} o
 * @param {number} o.riderG 游码示数（g，0–5）
 * @param {string[]} o.weightIds 右盘上的砝码 id
 * @param {null|'stone'|{liquidMl:number}} o.leftItem 左盘上的物体
 * @param {boolean} o.showLabels 是否画器材标注（引线）
 * @param {number} o.nutTilt 调平前指针偏转（rad，正 = 指针偏右）
 */
export function drawBalance(ctx, { riderG = 0, weightIds = [], leftItem = null, showLabels = false, nutTilt = 0, forceAng = null } = {}) {
  // 横梁倾角：调用方传 forceAng（solveBalance 由「左盘质量 vs 右盘砝码+游码」求得）；调平步骤传 nutTilt（指针偏右为正）
  const ang = forceAng != null ? forceAng : nutTilt
  const ends = balanceEnds(ang)
  const pans = balancePans(ang)

  ctx.save()
  ctx.translate(BX, DESK_Y)

  // 底座投影
  ctx.fillStyle = 'rgba(40,40,20,0.18)'
  ctx.beginPath()
  ctx.ellipse(0, -0.5, 82, 5, 0, 0, Math.PI * 2)
  ctx.fill()

  // 底座（墨绿铸铁）
  const bg = ctx.createLinearGradient(0, -17, 0, 0)
  bg.addColorStop(0, '#3C7A63')
  bg.addColorStop(0.5, '#2E5D4B')
  bg.addColorStop(1, '#1F4236')
  ctx.fillStyle = bg
  ctx.beginPath()
  ctx.moveTo(-79, 0)
  ctx.lineTo(-70, -15.4)
  ctx.quadraticCurveTo(-67, -17.5, -60, -17.5)
  ctx.lineTo(60, -17.5)
  ctx.quadraticCurveTo(67, -17.5, 70, -15.4)
  ctx.lineTo(79, 0)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = '#173125'
  ctx.lineWidth = 1.3
  ctx.stroke()
  // 铭牌
  rr(ctx, -17, -12.5, 34, 8, 1.5)
  ctx.fillStyle = 'rgba(230,238,235,0.85)'
  ctx.fill()
  txt(ctx, '200 g  0.2 g', 0, -8.4, { color: '#1F4236', fs: 5.6, weight: 800, align: 'center', font: MONO })

  // 立柱
  const pg = ctx.createLinearGradient(-9, 0, 9, 0)
  pg.addColorStop(0, '#7F8C93')
  pg.addColorStop(0.35, '#E3E9ED')
  pg.addColorStop(1, '#8A979E')
  ctx.fillStyle = pg
  ctx.beginPath()
  ctx.moveTo(-12, -17.5)
  ctx.lineTo(-8, -80)
  ctx.lineTo(8, -80)
  ctx.lineTo(12, -17.5)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = '#56666F'
  ctx.lineWidth = 1.2
  ctx.stroke()

  // 分度盘（指针刻度盘）：盘面在立柱前，指针尖落在盘内
  rr(ctx, -16, -52, 32, 24, 4)
  ctx.fillStyle = '#FFFDF2'
  ctx.fill()
  ctx.strokeStyle = '#8D6E63'
  ctx.lineWidth = 1.1
  ctx.stroke()
  ctx.strokeStyle = '#B0A08F'
  ctx.lineWidth = 0.9
  for (const dx of [-9, -4.5, 4.5, 9]) {
    ctx.beginPath()
    ctx.moveTo(dx, -49)
    ctx.lineTo(dx, -43)
    ctx.stroke()
  }
  ctx.strokeStyle = '#2E7D32'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(0, -50.5)
  ctx.lineTo(0, -31)
  ctx.stroke()

  // 指针（随横梁转：右盘重 → 右端下沉 → 针尖摆向左）
  ctx.save()
  ctx.translate(0, -85)
  ctx.rotate(ang)
  ctx.strokeStyle = '#C62828'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(0, 46)
  ctx.stroke()
  ctx.fillStyle = '#C62828'
  ctx.beginPath()
  ctx.moveTo(0, 50)
  ctx.lineTo(-3.2, 43)
  ctx.lineTo(3.2, 43)
  ctx.closePath()
  ctx.fill()

  // 横梁（银色铝合金）
  const mg = ctx.createLinearGradient(0, -4, 0, 4)
  mg.addColorStop(0, '#F2F5F7')
  mg.addColorStop(0.5, '#C9D3D9')
  mg.addColorStop(1, '#9EAAB1')
  ctx.fillStyle = mg
  rr(ctx, -67, -4, 134, 8, 3)
  ctx.fill()
  ctx.strokeStyle = '#546E7A'
  ctx.lineWidth = 1.2
  ctx.stroke()
  // 支点刀口
  ctx.fillStyle = '#455A64'
  ctx.beginPath()
  ctx.moveTo(0, -5.5)
  ctx.lineTo(-5, -1)
  ctx.lineTo(5, -1)
  ctx.closePath()
  ctx.fill()

  // 标尺（0–5 g，分度 0.2 g，25 格，每格 2.8 px）
  rr(ctx, SCALE_X0, 0.4, SCALE_LEN, 4.6, 1)
  ctx.fillStyle = '#FFFDE7'
  ctx.fill()
  ctx.strokeStyle = '#A1887F'
  ctx.lineWidth = 0.7
  ctx.stroke()
  for (let i = 0; i <= 25; i++) {
    const x = SCALE_X0 + i * 2.8
    const major = i % 5 === 0
    ctx.strokeStyle = major ? '#4E342E' : 'rgba(78,52,46,0.6)'
    ctx.lineWidth = major ? 0.9 : 0.6
    ctx.beginPath()
    ctx.moveTo(x, 0.6)
    ctx.lineTo(x, major ? 2.8 : 2)
    ctx.stroke()
  }
  // 0–5 数字（横梁上方）
  for (let g = 0; g <= 5; g++) {
    txt(ctx, String(g), SCALE_X0 + g * 14, -8.4, { color: '#4E342E', fs: 6.2, weight: 700, align: 'center', font: MONO })
  }
  // 游码
  const rx = SCALE_X0 + Math.max(0, Math.min(5, riderG)) * 14
  ctx.fillStyle = '#FB8C00'
  ctx.strokeStyle = '#8D4E00'
  ctx.lineWidth = 0.9
  ctx.beginPath()
  ctx.moveTo(rx - 2.4, -6.2)
  ctx.lineTo(rx + 2.4, -6.2)
  ctx.lineTo(rx + 3.2, 4.8)
  ctx.lineTo(rx - 3.2, 4.8)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  // 平衡螺母（横梁两端，带滚花）
  for (const sx of [-1, 1]) {
    const nx = sx * 70.5
    rr(ctx, nx - 3.4, -5.2, 6.8, 10.4, 2.2)
    ctx.fillStyle = '#B0BEC5'
    ctx.fill()
    ctx.strokeStyle = '#546E7A'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.strokeStyle = 'rgba(84,110,122,0.65)'
    ctx.lineWidth = 0.7
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath()
      ctx.moveTo(nx + k * 1.7, -4)
      ctx.lineTo(nx + k * 1.7, 4)
      ctx.stroke()
    }
  }
  ctx.restore() // 横梁组

  // 吊杆 + 秤盘（托盘始终竖直悬挂）
  for (const side of ['left', 'right']) {
    const e = ends[side]
    const p = pans[side]
    const lx = p.x - BX
    const ly = p.y - DESK_Y
    const ex = e.x - BX
    const ey = e.y - DESK_Y
    ctx.strokeStyle = '#78909C'
    ctx.lineWidth = 1.1
    ctx.beginPath()
    ctx.moveTo(ex, ey)
    ctx.lineTo(lx - 25, ly - 1)
    ctx.moveTo(ex, ey)
    ctx.lineTo(lx + 25, ly - 1)
    ctx.stroke()
    // 秤盘：浅碟
    ctx.fillStyle = '#C5D0D6'
    ctx.beginPath()
    ctx.ellipse(lx, ly + 4.6, 25.5, 7.6, 0, 0, Math.PI)
    ctx.fill()
    ctx.strokeStyle = '#607D8B'
    ctx.lineWidth = 1.1
    ctx.stroke()
    const dg = ctx.createLinearGradient(lx - PAN_RX, 0, lx + PAN_RX, 0)
    dg.addColorStop(0, '#E9EEF1')
    dg.addColorStop(0.5, '#F8FAFB')
    dg.addColorStop(1, '#D5DEE3')
    ctx.fillStyle = dg
    ctx.beginPath()
    ctx.ellipse(lx, ly, PAN_RX, 5.6, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#607D8B'
    ctx.lineWidth = 1.2
    ctx.stroke()
  }

  // 左盘物体（pans 为设计坐标，需转成当前 translate(BX, DESK_Y) 的局部坐标）
  const lp = { x: pans.left.x - BX, y: pans.left.y - DESK_Y }
  const rp = { x: pans.right.x - BX, y: pans.right.y - DESK_Y }
  if (leftItem === 'stone') {
    drawStone(ctx, lp.x, lp.y - 1.5, { scale: 1, withString: true, sink: 0 })
  } else if (leftItem && typeof leftItem === 'object' && 'liquidMl' in leftItem) {
    // 烧杯坐在左盘上（盘面在 lp.y 附近）
    ctx.save()
    ctx.translate(0, 0)
    drawBeaker(ctx, lp.x, lp.y - 1.5, { liquidMl: leftItem.liquidMl, waterTint: true })
    ctx.restore()
  }

  // 右盘砝码：按从大到小分两排摆放
  const list = weightIds
    .map((id) => WEIGHTS.find((w) => w.id === id))
    .filter(Boolean)
    .sort((a, b) => b.value - a.value)
  if (list.length) {
    // 第一排（靠盘中）：大的并排；放不下再叠第二排
    let rowX = rp.x
    let rowY = rp.y
    let rowW = 0
    const rows = []
    let cur = []
    let total = 0
    for (const w of list) {
      const d = weightRadius(w.value) * 2 + 1.5
      if (total + d > PAN_RX * 1.75 && cur.length) {
        rows.push(cur)
        cur = []
        total = 0
      }
      cur.push({ w, d })
      total += d
    }
    if (cur.length) rows.push(cur)
    rows.forEach((row, ri) => {
      const wAll = row.reduce((a, it) => a + it.d, 0)
      rowX = rp.x - wAll / 2
      rowY = rp.y - 1.5 - ri * 13
      for (const it of row) {
        drawWeight(ctx, rowX + it.d / 2 - 0.75 + 0, rowY, it.w.value)
        rowX += it.d
      }
      rowW = wAll
    })
    void rowW
  }

  // 器材标注（引线，Tab1 认器材用）
  if (showLabels) {
    ctx.save()
    ctx.strokeStyle = 'rgba(84,110,122,0.75)'
    ctx.fillStyle = 'rgba(84,110,122,0.75)'
    ctx.lineWidth = 1
    const anno = (tx, ty, px, py, label, align) => {
      ctx.beginPath()
      ctx.moveTo(tx, ty)
      ctx.lineTo(px, py)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(tx, ty, 1.8, 0, Math.PI * 2)
      ctx.fill()
      txt(ctx, label, px + (align === 'right' ? -3 : 3), py, { color: '#37474F', fs: 8.2, weight: 800, align: align || 'left' })
    }
    const pivotY = BEAM_Y - DESK_Y
    anno(-66, pivotY - 11, -84, pivotY - 30, '平衡螺母', 'right')
    anno(0, pivotY - 2, -14, pivotY - 30, '标尺·游码', 'right')
    anno(15, pivotY + 44, 30, pivotY + 44, '指针·分度盘', 'left')
    anno(-74, -8, -90, 6, '底座', 'right')
    anno(lp.x - 20, lp.y - 2, lp.x - 34, lp.y - 24, '托盘', 'right')
    ctx.restore()
  }
  ctx.restore()
}

/** 根据左盘物体与右盘砝码求横梁角（供 Tab2 调用）：返回 { ang, state } */
export function solveBalance({ leftG = 0, weightIds = [], riderG = 0 }) {
  const state = balanceState({ leftG, weightIds, rider: riderG })
  return { ang: beamAngleRad(state.pointerLean), state }
}

/** 常用 mass：砝码 id 求和 + 游码 */
export function rightPanMass(weightIds, riderG) {
  return weightIds.reduce((a, id) => a + (WEIGHTS.find((w) => w.id === id)?.value || 0), 0) + riderG
}

export { weightValue } from './densityModel'
export const WEIGHT_LIST = WEIGHTS