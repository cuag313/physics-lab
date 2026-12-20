/**
 * densityRig.js — 「测量物质密度」器材写实画法（Tab1 实验演示 / Tab2 自己动手 共用唯一来源）
 *
 * 设计坐标 720×480（原点居中，x ∈ [−360, 360]，y ∈ [−240, 240]）。
 * 比例：PPC = 7.0 px/cm（70 px = 10 cm）；所有器材先按实物毫米数折算再画：
 *   托盘天平 200 g：底座 210×22 mm（高 15.4 px），总高 135 mm（94.5 px），横梁 180 mm（126 px），秤盘 Ø94 mm（66 px）；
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

// 托盘天平（11004 型学生天平：指针向上指顶部扇形分度盘、托盘位于横梁两端上方）
// 总高 135 mm（94.5 px），底座宽 210 mm（147 px，外加圆角），横梁支点半距 52 px（149 mm），秤盘 Ø94 mm
export const PAN_RX = 33 // 秤盘口半径
export const PAN_UP = 15 // 盘面中心高出横梁中心
export const PAN_RIM_RY = 6.8 // 盘口椭圆短半轴
export const PAN_IN_RX = 30 // 盘内口半径
export const PAN_IN_RY = 4.8 // 盘内椭圆短半轴（前沿唇厚 2 px）
export const BEAM_Y = DESK_Y - 68 // 横梁中心（距桌面 97 mm）
export const BEAM_HALF = 52 // 横梁两端托盘支架半距
export const SCALE_LEN = 36 // 标尺 0–5 g（两盘之间的净宽只有 38.5 px，标尺不能伸到秤盘底下）
export const SCALE_X0 = -18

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
  { id: 'w100', dx: 30, dy: 21, r: 13.2 },
  { id: 'w50', dx: 88, dy: 21, r: 11.2 },
  { id: 'w20a', dx: 20, dy: 48, r: 8.4 },
  { id: 'w20b', dx: 52, dy: 48, r: 8.4 },
  { id: 'w10', dx: 82, dy: 48, r: 7.0 },
  { id: 'w5', dx: 106, dy: 47, r: 6.2 },
]

/** 砝码直径（px）：按实物口径（100 g Ø38 mm，50 g Ø32，20 g Ø24，10 g Ø20，5 g Ø18） */
export function weightRadius(value) {
  if (value >= 100) return 13.2
  if (value >= 50) return 11.2
  if (value >= 20) return 8.4
  if (value >= 10) return 7.0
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
  const h = Math.max(6.4, r * 1.18)
  ctx.save()
  if (dim) ctx.globalAlpha = 0.35
  // 底部接触阴影
  ctx.fillStyle = 'rgba(40,45,50,0.24)'
  ctx.beginPath()
  ctx.ellipse(cx, bottomY - 0.4, r * 1.08, r * 0.3, 0, 0, Math.PI * 2)
  ctx.fill()
  // 圆柱体
  const g = ctx.createLinearGradient(cx - r, 0, cx + r, 0)
  g.addColorStop(0, '#B8892B')
  g.addColorStop(0.32, '#F6DC85')
  g.addColorStop(0.58, '#E1BE55')
  g.addColorStop(1, '#9C7422')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.moveTo(cx - r, bottomY - 2.6)
  ctx.lineTo(cx - r, bottomY - h)
  ctx.ellipse(cx, bottomY - h, r, r * 0.32, 0, Math.PI, 0, false)
  ctx.lineTo(cx + r, bottomY - 2.6)
  ctx.ellipse(cx, bottomY - 2.6, r, r * 0.3, 0, 0, Math.PI, false)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = 'rgba(90,64,10,0.55)'
  ctx.lineWidth = 0.9
  ctx.stroke()
  // 顶面
  ctx.fillStyle = '#F8E3A0'
  ctx.beginPath()
  ctx.ellipse(cx, bottomY - h, r, r * 0.32, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  // 提钮
  ctx.fillStyle = '#C9A23F'
  ctx.beginPath()
  ctx.ellipse(cx, bottomY - h - r * 0.24, r * 0.3, r * 0.2, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = 'rgba(90,64,10,0.5)'
  ctx.stroke()
  // 克数刻字
  const label = String(value)
  const fs = r >= 12 ? 7.0 : r >= 8.2 ? 5.9 : label.length > 1 ? 4.5 : 5.2
  txt(ctx, label, cx, bottomY - h * 0.52, { color: 'rgba(70,48,0,0.82)', fs, weight: 800, align: 'center', font: MONO })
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
    ctx.fillStyle = 'rgba(14,42,74,0.38)'
    ctx.beginPath()
    ctx.ellipse(cx, cy + 2.6, s.r * 1.05, s.r * 0.34, 0, 0, Math.PI * 2)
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
  const bodyPath = () => {
    ctx.beginPath()
    ctx.moveTo(x0 - 2.5, y0 + 0.6) // 杯嘴
    ctx.lineTo(x0, y0 + 2.4)
    ctx.lineTo(x0, baseY - 5)
    ctx.quadraticCurveTo(x0, baseY, x0 + 5, baseY)
    ctx.lineTo(x0 + w - 5, baseY)
    ctx.quadraticCurveTo(x0 + w, baseY, x0 + w, baseY - 5)
    ctx.lineTo(x0 + w, y0)
    ctx.lineTo(x0 + 2.2, y0)
    ctx.closePath()
  }
  ctx.save()
  // 影子
  ctx.fillStyle = 'rgba(60,50,20,0.18)'
  ctx.beginPath()
  ctx.ellipse(cx, baseY - 0.5, w / 2 + 2, 3.4, 0, 0, Math.PI * 2)
  ctx.fill()
  // 玻璃体：近乎不透明的白蓝渐变（放在秤盘上时挡住后面的横梁，不再“透”出横梁与吊线）
  bodyPath()
  const gg = ctx.createLinearGradient(x0, 0, x0 + w, 0)
  gg.addColorStop(0, 'rgba(208,228,241,0.95)')
  gg.addColorStop(0.16, 'rgba(246,251,254,0.97)')
  gg.addColorStop(0.52, 'rgba(231,243,250,0.94)')
  gg.addColorStop(0.86, 'rgba(208,228,241,0.95)')
  gg.addColorStop(1, 'rgba(184,210,228,0.96)')
  ctx.fillStyle = gg
  ctx.fill()
  // 杯内（裁剪在杯壁内）
  ctx.save()
  bodyPath()
  ctx.clip()
  // 后壁淡淡的阴影，让杯口有“深度”
  const innerShade = ctx.createLinearGradient(0, y0, 0, y0 + 16)
  innerShade.addColorStop(0, 'rgba(120,150,170,0.28)')
  innerShade.addColorStop(1, 'rgba(120,150,170,0)')
  ctx.fillStyle = innerShade
  ctx.fillRect(x0, y0, w, 16)
  // 底部厚玻璃
  ctx.fillStyle = 'rgba(150,185,210,0.5)'
  ctx.fillRect(x0, baseY - 3.4, w, 3.8)
  // 液体
  if (liquidMl > 0) {
    const maxMl = 250
    const hL = Math.min(h - 7, (liquidMl / maxMl) * (h - 7))
    const yL = baseY - 2.2 - hL
    if (waterTint) {
      const lg = ctx.createLinearGradient(0, yL, 0, baseY)
      lg.addColorStop(0, 'rgba(118,184,228,0.9)')
      lg.addColorStop(1, 'rgba(72,146,208,0.94)')
      ctx.fillStyle = lg
    } else {
      const lg = ctx.createLinearGradient(0, yL, 0, baseY)
      lg.addColorStop(0, 'rgba(255,232,160,0.9)')
      lg.addColorStop(1, 'rgba(238,190,72,0.94)')
      ctx.fillStyle = lg
    }
    ctx.fillRect(x0, yL, w, baseY - yL)
    // 液面（弯月面）
    ctx.fillStyle = waterTint ? 'rgba(190,226,247,0.95)' : 'rgba(255,240,190,0.95)'
    ctx.beginPath()
    ctx.ellipse(cx, yL, w / 2 - 1.4, 2.0, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = waterTint ? 'rgba(21,101,192,0.7)' : 'rgba(190,140,20,0.7)'
    ctx.lineWidth = 0.9
    ctx.stroke()
  }
  ctx.restore()
  // 杯壁墨线
  bodyPath()
  ctx.strokeStyle = '#52646F'
  ctx.lineWidth = 1.3
  ctx.stroke()
  // 左壁高光条
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'
  ctx.lineWidth = 1.7
  ctx.beginPath()
  ctx.moveTo(x0 + 4.6, y0 + 6)
  ctx.lineTo(x0 + 4.6, baseY - 9)
  ctx.stroke()
  // 右侧暗边
  ctx.strokeStyle = 'rgba(90,120,140,0.4)'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(x0 + w - 3.2, y0 + 5)
  ctx.lineTo(x0 + w - 3.2, baseY - 8)
  ctx.stroke()
  // 杯口椭圆
  ctx.strokeStyle = '#52646F'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.ellipse(cx, y0 + 0.8, w / 2 - 0.6, 2.7, 0, 0, Math.PI * 2)
  ctx.stroke()
  // 刻度（50 / 100 / 150 / 200 mL）
  ctx.strokeStyle = 'rgba(69,90,100,0.8)'
  ctx.lineWidth = 0.9
  for (let i = 1; i <= 4; i++) {
    const y = baseY - (i * 50 / 250) * (h - 7) - 2.2
    ctx.beginPath()
    ctx.moveTo(x0 + w - 11, y)
    ctx.lineTo(x0 + w - 1.8, y)
    ctx.stroke()
  }
  txt(ctx, '250 mL', x0 + w - 12, y0 + 0.2, { color: 'rgba(69,90,100,0.85)', fs: 4.6, weight: 700, align: 'right' })
  ctx.restore()
}

/* ------------------------------------------------------------------ */
/* 量筒（100 mL，分度 1 mL）                                            */
/* ------------------------------------------------------------------ */

export function drawCylinder(ctx, { vMl = 0, stoneIn = false, stoneFall = null, showLevelTag = null, highlight = false } = {}) {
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

  // 石块：静态在筒底（stoneIn）或动画下落中（stoneFall = { y, scale }，画在玻璃筒内侧）
  if (stoneIn || stoneFall) {
    const sy = stoneFall ? stoneFall.y : bottom - 2.5
    const sScale = stoneFall ? stoneFall.scale : 0.84
    ctx.save()
    rr(ctx, x0 + 1, top + 1.5, CYL_R * 2 - 2, bodyH, 2)
    ctx.clip()
    drawStone(ctx, cx - 0.5, sy, { scale: sScale, withString: true, sink: 0.55 })
    // 玻璃前壁的淡淡反光盖在石块前
    ctx.fillStyle = 'rgba(255,255,255,0.2)'
    ctx.fillRect(x0 + 2.4, top + 2, 4.2, bodyH - 4)
    ctx.restore()
    // 细线提到筒口外
    ctx.strokeStyle = '#8D6E63'
    ctx.lineWidth = 1.1
    ctx.beginPath()
    ctx.moveTo(cx - 1.5, sy - 13)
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

  txt(ctx, 'mL', x0 + CYL_R * 2 + 9.6, top - 0.5, { color: '#607D8B', fs: 5.4, weight: 700 })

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
    left: { x: e.left.x, y: e.left.y - PAN_UP },
    right: { x: e.right.x, y: e.right.y - PAN_UP },
  }
}

/** 白瓷浅碟（碗体 + 碗内）——不含前沿唇，前沿唇在物体之后再盖 */
function drawTrayInner(ctx, px, py) {
  ctx.beginPath()
  ctx.moveTo(px - PAN_RX, py)
  ctx.bezierCurveTo(px - PAN_RX - 0.4, py + 8.5, px - 26.5, py + 13.4, px - 19, py + 14.2)
  ctx.quadraticCurveTo(px, py + 18.2, px + 19, py + 14.2)
  ctx.bezierCurveTo(px + 26.5, py + 13.4, px + PAN_RX + 0.4, py + 8.5, px + PAN_RX, py)
  ctx.ellipse(px, py, PAN_RX, PAN_RIM_RY, 0, 0, Math.PI, true) // 后沿（上半椭圆）回到左端
  ctx.closePath()
  const bg = ctx.createLinearGradient(0, py - PAN_RIM_RY, 0, py + 17)
  bg.addColorStop(0, '#F4F7F9')
  bg.addColorStop(0.5, '#DFE7EC')
  bg.addColorStop(1, '#B4C4CE')
  ctx.fillStyle = bg
  ctx.fill()
  ctx.strokeStyle = '#7A8E99'
  ctx.lineWidth = 1.05
  ctx.stroke()
  // 碗内（后壁暗 → 前底亮）
  const ig = ctx.createLinearGradient(0, py - PAN_IN_RY, 0, py + PAN_IN_RY)
  ig.addColorStop(0, '#BFCDD5')
  ig.addColorStop(0.55, '#E6EDF1')
  ig.addColorStop(1, '#F8FAFB')
  ctx.beginPath()
  ctx.ellipse(px, py, PAN_IN_RX, PAN_IN_RY, 0, 0, Math.PI * 2)
  ctx.fillStyle = ig
  ctx.fill()
  ctx.strokeStyle = 'rgba(96,125,139,0.5)'
  ctx.lineWidth = 0.8
  ctx.stroke()
}

/** 秤盘前沿唇：盖在物体底部前方，做出「坐在盘中」的遮挡 */
function drawTrayFront(ctx, px, py) {
  ctx.beginPath()
  ctx.ellipse(px, py, PAN_RX, PAN_RIM_RY, 0, 0, Math.PI, false) // 外沿前弧：右 → 下 → 左
  ctx.ellipse(px, py, PAN_IN_RX, PAN_IN_RY, 0, Math.PI, 0, true) // 内沿前弧：左 → 下 → 右
  ctx.closePath()
  const fg = ctx.createLinearGradient(px - PAN_RX, 0, px + PAN_RX, 0)
  fg.addColorStop(0, '#D5DFE5')
  fg.addColorStop(0.5, '#FBFCFD')
  fg.addColorStop(1, '#C8D4DB')
  ctx.fillStyle = fg
  ctx.fill()
  ctx.strokeStyle = '#7A8E99'
  ctx.lineWidth = 0.95
  ctx.stroke()
}

/**
 * 托盘天平（11004 型 200 g / 0.2 g 学生天平，1:1 折算）
 * 结构：绿铸铁底座（黑铭牌）+ 立柱 + 顶部扇形分度盘（指针向上指，教材口径：右盘重 → 指针偏右）；
 *      横梁两端上方各有托盘支架托着白色浅碟；标尺 / 游码在横梁正面；两端外伸平衡螺母。
 * 盘上物体按「盘内 → 物体 → 前沿唇」三层绘制，前沿唇压住物体底部，呈“坐在盘中”。
 *
 * 坐标空间：本函数内 ctx 已 translate(BX, DESK_Y)；pans 为设计坐标，需减 BX / DESK_Y 转局部。
 * @param {object} o
 * @param {number} o.riderG 游码示数（g，0–5，游码左边缘对准读数）
 * @param {string[]} o.weightIds 右盘上的砝码 id
 * @param {null|'stone'|{liquidMl:number}} o.leftItem 左盘上的物体
 * @param {boolean} o.showLabels 是否画器材标注（引线，Tab1 认器材用）
 * @param {number} o.nutTilt 调平前横梁角（rad，正 = 右端下沉 = 指针偏右）
 * @param {number|null} o.forceAng 称量时的横梁角（solveBalance 求得）
 */
export function drawBalance(ctx, { riderG = 0, weightIds = [], leftItem = null, showLabels = false, nutTilt = 0, forceAng = null } = {}) {
  const ang = forceAng != null ? forceAng : nutTilt
  const ends = balanceEnds(ang)
  const py0 = BEAM_Y - DESK_Y // 横梁中心在局部坐标中的 y

  ctx.save()
  ctx.translate(BX, DESK_Y)

  /* ---------- 底座（墨绿铸铁，上窄下宽圆角） ---------- */
  ctx.fillStyle = 'rgba(40,40,20,0.18)'
  ctx.beginPath()
  ctx.ellipse(0, -0.5, 82, 5, 0, 0, Math.PI * 2)
  ctx.fill()
  const bg = ctx.createLinearGradient(0, -17, 0, 0)
  bg.addColorStop(0, '#3F8168')
  bg.addColorStop(0.45, '#2F6350')
  bg.addColorStop(1, '#204539')
  ctx.fillStyle = bg
  ctx.beginPath()
  ctx.moveTo(-77, 0)
  ctx.lineTo(-73, -3.5)
  ctx.lineTo(-69, -14.8)
  ctx.quadraticCurveTo(-67, -17, -62.5, -17)
  ctx.lineTo(62.5, -17)
  ctx.quadraticCurveTo(67, -17, 69, -14.8)
  ctx.lineTo(73, -3.5)
  ctx.lineTo(77, 0)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = '#15302A'
  ctx.lineWidth = 1.2
  ctx.stroke()
  // 底座上沿高光
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(-59, -16.1)
  ctx.lineTo(59, -16.1)
  ctx.stroke()
  // 黑底铭牌（白字：200 g 0.2 g）
  rr(ctx, -23, -12.8, 46, 9.6, 1.6)
  ctx.fillStyle = '#16201C'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.32)'
  ctx.lineWidth = 0.6
  ctx.stroke()
  txt(ctx, '200 g  0.2 g', 0, -7.7, { color: '#E9F2ED', fs: 5.4, weight: 800, align: 'center', font: MONO })

  /* ---------- 立柱 + 套筒 + 柱顶托座 ---------- */
  const collarG = ctx.createLinearGradient(-13, 0, 13, 0)
  collarG.addColorStop(0, '#7F8C93')
  collarG.addColorStop(0.35, '#EDF2F5')
  collarG.addColorStop(1, '#8A979E')
  ctx.fillStyle = collarG
  rr(ctx, -13, -25.5, 26, 9.2, 2.2)
  ctx.fill()
  ctx.strokeStyle = '#56666F'
  ctx.lineWidth = 1
  ctx.stroke()
  const pg = ctx.createLinearGradient(-9, 0, 9, 0)
  pg.addColorStop(0, '#7F8C93')
  pg.addColorStop(0.35, '#E3E9ED')
  pg.addColorStop(1, '#8A979E')
  ctx.fillStyle = pg
  ctx.beginPath()
  ctx.moveTo(-9.6, -25.5)
  ctx.lineTo(-6.4, py0 + 3)
  ctx.lineTo(6.4, py0 + 3)
  ctx.lineTo(9.6, -25.5)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = '#56666F'
  ctx.lineWidth = 1.1
  ctx.stroke()
  // 柱顶托座（支承横梁刀口）
  ctx.fillStyle = '#78909C'
  ctx.beginPath()
  ctx.moveTo(-7.4, py0 + 5)
  ctx.lineTo(-5.4, py0 - 2.5)
  ctx.lineTo(5.4, py0 - 2.5)
  ctx.lineTo(7.4, py0 + 5)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = '#455A64'
  ctx.lineWidth = 0.9
  ctx.stroke()

  /* ---------- 顶部扇形分度盘（指针向上指向盘面刻度） ---------- */
  ctx.fillStyle = '#90A4AE'
  rr(ctx, -2.8, py0 - 26, 5.6, 22, 1.6)
  ctx.fill()
  ctx.strokeStyle = '#607D8B'
  ctx.lineWidth = 0.8
  ctx.stroke()
  const dialTop = py0 - 29
  const dialBot = py0 - 12
  const dg = ctx.createLinearGradient(0, dialTop, 0, dialBot)
  dg.addColorStop(0, '#FFFEF6')
  dg.addColorStop(1, '#F1ECDD')
  ctx.fillStyle = dg
  ctx.beginPath()
  ctx.moveTo(-17.5, dialBot)
  ctx.lineTo(-15.6, dialTop + 4)
  ctx.quadraticCurveTo(-15.2, dialTop, -11, dialTop)
  ctx.lineTo(11, dialTop)
  ctx.quadraticCurveTo(15.2, dialTop, 15.6, dialTop + 4)
  ctx.lineTo(17.5, dialBot)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = '#8D6E63'
  ctx.lineWidth = 1.1
  ctx.stroke()
  // 刻度短线（指针尖所在高度）+ 中央绿线
  const tickY = dialTop + 5.6
  ctx.strokeStyle = '#B0A08F'
  ctx.lineWidth = 0.9
  for (const dx of [-10.5, -5.2, 5.2, 10.5]) {
    ctx.beginPath()
    ctx.moveTo(dx, tickY)
    ctx.lineTo(dx, tickY + 4.4)
    ctx.stroke()
  }
  ctx.strokeStyle = '#2E7D32'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(0, dialTop + 1.8)
  ctx.lineTo(0, tickY + 6.2)
  ctx.stroke()

  /* ---------- 横梁组（随 ang 转动：正角 = 右端下沉 = 指针偏右） ---------- */
  ctx.save()
  ctx.translate(0, py0)
  ctx.rotate(ang)

  // 两端托盘支架（小梯形，托着秤盘）
  for (const sx of [-1, 1]) {
    const bx = sx * BEAM_HALF
    const tg = ctx.createLinearGradient(bx - 8, 0, bx + 8, 0)
    tg.addColorStop(0, '#8A979E')
    tg.addColorStop(0.4, '#EEF2F4')
    tg.addColorStop(1, '#8A979E')
    ctx.fillStyle = tg
    ctx.beginPath()
    ctx.moveTo(bx - 6.2, 1.2)
    ctx.lineTo(bx - 8.2, -11)
    ctx.lineTo(bx + 8.2, -11)
    ctx.lineTo(bx + 6.2, 1.2)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = '#546E7A'
    ctx.lineWidth = 0.9
    ctx.stroke()
  }

  // 平衡螺母螺杆（两端外伸）+ 滚花螺母
  ctx.strokeStyle = '#78909C'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(-50, 0)
  ctx.lineTo(-64, 0)
  ctx.moveTo(50, 0)
  ctx.lineTo(64, 0)
  ctx.stroke()
  for (const sx of [-1, 1]) {
    const nx = sx * 57.5
    rr(ctx, nx - 3.1, -4.6, 6.2, 9.2, 2)
    ctx.fillStyle = '#B0BEC5'
    ctx.fill()
    ctx.strokeStyle = '#546E7A'
    ctx.lineWidth = 0.9
    ctx.stroke()
    ctx.strokeStyle = 'rgba(84,110,122,0.6)'
    ctx.lineWidth = 0.6
    for (const k of [-1.5, 0, 1.5]) {
      ctx.beginPath()
      ctx.moveTo(nx + k, -3.4)
      ctx.lineTo(nx + k, 3.4)
      ctx.stroke()
    }
  }

  // 横梁主体（银色铝合金）
  const mg = ctx.createLinearGradient(0, -4.4, 0, 4.4)
  mg.addColorStop(0, '#F4F7F9')
  mg.addColorStop(0.5, '#CBD5DB')
  mg.addColorStop(1, '#9AA7AE')
  ctx.fillStyle = mg
  rr(ctx, -53, -4.3, 106, 8.6, 3.4)
  ctx.fill()
  ctx.strokeStyle = '#546E7A'
  ctx.lineWidth = 1.1
  ctx.stroke()
  // 横梁端头圆帽
  for (const sx of [-1, 1]) {
    ctx.beginPath()
    ctx.arc(sx * 50.5, 0.2, 4.4, 0, Math.PI * 2)
    ctx.fillStyle = '#CFD8DC'
    ctx.fill()
    ctx.strokeStyle = '#546E7A'
    ctx.lineWidth = 1
    ctx.stroke()
  }
  // 支点刀口（横梁正中下缘骑在柱顶托座上）
  ctx.fillStyle = '#455A64'
  ctx.beginPath()
  ctx.moveTo(0, 5.4)
  ctx.lineTo(-4, 1.4)
  ctx.lineTo(4, 1.4)
  ctx.closePath()
  ctx.fill()

  // 标尺（0–5 g，分度 0.2 g，25 格）贴在横梁正面下沿
  rr(ctx, SCALE_X0, 0.9, SCALE_LEN, 5.0, 1)
  ctx.fillStyle = '#FFFDE7'
  ctx.fill()
  ctx.strokeStyle = '#A1887F'
  ctx.lineWidth = 0.7
  ctx.stroke()
  const divPx = SCALE_LEN / 25
  for (let i = 0; i <= 25; i++) {
    const x = SCALE_X0 + i * divPx
    const major = i % 5 === 0
    ctx.strokeStyle = major ? '#4E342E' : 'rgba(78,52,46,0.55)'
    ctx.lineWidth = major ? 0.85 : 0.55
    ctx.beginPath()
    ctx.moveTo(x, 1)
    ctx.lineTo(x, major ? 3.7 : 2.7)
    ctx.stroke()
  }
  // 0–5 数字（横梁上方）
  for (let g = 0; g <= 5; g++) {
    txt(ctx, String(g), SCALE_X0 + g * (SCALE_LEN / 5), -6.4, { color: '#4E342E', fs: 5.6, weight: 700, align: 'center', font: MONO })
  }
  // 游码（左边缘对准读数刻度线）
  const rv = Math.max(0, Math.min(5, riderG))
  const rx = SCALE_X0 + rv * (SCALE_LEN / 5)
  ctx.fillStyle = '#FB8C00'
  ctx.strokeStyle = '#8D4E00'
  ctx.lineWidth = 0.8
  ctx.beginPath()
  ctx.moveTo(rx, -4.8)
  ctx.lineTo(rx + 5.2, -4.8)
  ctx.lineTo(rx + 6.0, 5.9)
  ctx.lineTo(rx, 5.9)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  // 指针（红色细针，从横梁中心向上，针尖落在分度盘刻度区）
  ctx.strokeStyle = '#C62828'
  ctx.lineWidth = 1.7
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(0, -17.5)
  ctx.stroke()
  ctx.fillStyle = '#C62828'
  ctx.beginPath()
  ctx.moveTo(0, -22)
  ctx.lineTo(-2.6, -15.4)
  ctx.lineTo(2.6, -15.4)
  ctx.closePath()
  ctx.fill()
  // 指针轴帽
  ctx.beginPath()
  ctx.arc(0, 0, 2.4, 0, Math.PI * 2)
  ctx.fillStyle = '#D32F2F'
  ctx.fill()

  ctx.restore() // 横梁组

  /* ---------- 秤盘 + 盘中物 ---------- */
  const lp = { x: ends.left.x - BX, y: ends.left.y - DESK_Y - PAN_UP }
  const rp = { x: ends.right.x - BX, y: ends.right.y - DESK_Y - PAN_UP }
  drawTrayInner(ctx, lp.x, lp.y)
  drawTrayInner(ctx, rp.x, rp.y)

  // 左盘物体（底部嵌在盘内：底 y = 盘口中心 + 6 左右，会被前沿唇压住 1.5 px）
  if (leftItem === 'stone') {
    drawStone(ctx, lp.x, lp.y + 6.2, { scale: 1, withString: true, sink: 0 })
  } else if (leftItem && typeof leftItem === 'object' && 'liquidMl' in leftItem) {
    drawBeaker(ctx, lp.x, lp.y + 7.0, { liquidMl: leftItem.liquidMl, waterTint: true })
  }

  // 右盘砝码：从大到小单排坐进盘内（50+20+20=90 g 恰好单排，不出现“悬空”的第二排）；
  // 只有单排实在放不下时才叠放到该排最大砝码的顶面上
  const list = weightIds
    .map((id) => WEIGHTS.find((w) => w.id === id))
    .filter(Boolean)
    .sort((a, b) => b.value - a.value)
  if (list.length) {
    const INNER = PAN_RX * 2 - 5.0 // 盘内可用宽 61 px（50+20+20 = 22.4+16.8+16.8+2×1.8 = 59.2 px）
    const GAP = 1.8
    const rows = []
    let cur = []
    let acc = 0
    for (const w of list) {
      const d = weightRadius(w.value) * 2
      if (cur.length && acc + GAP + d > INNER) {
        rows.push(cur)
        cur = []
        acc = 0
      }
      if (cur.length) acc += GAP
      cur.push({ w, d })
      acc += d
    }
    if (cur.length) rows.push(cur)
    const baseY = rp.y + 6.4
    const totalW = rows[0].reduce((a, it) => a + it.d, 0) + GAP * (rows[0].length - 1)
    let x = rp.x - totalW / 2
    let support = null
    for (const it of rows[0]) {
      const r = weightRadius(it.w.value)
      const cx = x + it.d / 2
      drawWeight(ctx, cx, baseY, it.w.value)
      if (!support) support = { cx, r, y0: baseY, h: Math.max(6.4, r * 1.18) }
      x += it.d + GAP
    }
    // 余下的叠在最大砝码顶面（底部落在顶面椭圆上，不悬空；略偏一侧露出下层刻字）
    let topY = support.y0 - support.h + 1.0
    for (let i = 1; i < rows.length; i += 1) {
      for (const it of rows[i]) {
        const r = weightRadius(it.w.value)
        drawWeight(ctx, support.cx + support.r * 0.42, topY, it.w.value)
        topY = topY - Math.max(6.4, r * 1.18) + 1.0
      }
    }
  }

  // 前沿唇（压住石块 / 烧杯 / 砝码底部 → 坐在盘中）
  drawTrayFront(ctx, lp.x, lp.y)
  drawTrayFront(ctx, rp.x, rp.y)

  /* ---------- 器材标注（引线，Tab1 认器材用） ---------- */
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
    anno(14, py0 - 21, 30, py0 - 36, '指针·分度盘', 'left')
    anno(-58, py0, -70, py0 + 28, '平衡螺母', 'right')
    anno(SCALE_X0 + 12, py0 + 3, -16, py0 + 30, '标尺·游码', 'right')
    anno(-66, -8, -77, 6, '底座', 'right')
    anno(lp.x - 20, lp.y + 2, lp.x - 36, lp.y - 18, '托盘', 'right')
    ctx.restore()
  }
  ctx.restore()
}

/* ------------------------------------------------------------------ */
/* 倒液动画：倾斜烧杯 + 水流（Tab1 步骤③ / Tab2 液体流程共用）              */
/* ------------------------------------------------------------------ */

const clamp01 = (x) => Math.max(0, Math.min(1, x))
const smooth = (k) => k * k * (3 - 2 * k)
/** 倾倒位姿：烧杯底座中心与倾角（杯口朝左下；按杯嘴几何算出落水点 ≈ (118.9, −50)，正对量筒口中心偏右 3 px） */
const POUR_POSE = { x: 170, y: -99.5, th: -1.95 }
/** 倾倒位姿下杯嘴（烧杯左上角杯嘴）的全景坐标：由 drawBeaker 的杯嘴局部坐标 (−W/2−2.5, −H+0.6) 旋转平移得到 */
const POUR_SPOUT = (() => {
  const lx = -BEAKER_W / 2 - 2.5
  const ly = -BEAKER_H + 0.6
  const c = Math.cos(POUR_POSE.th)
  const s = Math.sin(POUR_POSE.th)
  return { x: POUR_POSE.x + lx * c - ly * s, y: POUR_POSE.y + lx * s + ly * c }
})()

/** 倒液动画进度 p(0..1) → 已倒出比例（0.22–0.82 为倾倒保持段，抬起 / 回位不流水） */
export function pourFlowFraction(p = 0) {
  return clamp01((p - 0.22) / 0.6)
}

/**
 * 倾倒中的烧杯 + 水流（调用方在 0 < p < 1 时不要再画桌上那只烧杯）
 * @param {object} o
 * @param {number} o.p 动画进度 0..1
 * @param {number} o.liquidMl 烧杯内此刻剩余盐水（mL）
 * @param {number} o.clock 画布时钟（s）
 * @param {number|null} o.surfaceY 量筒液面此刻的 y（水流落点）
 */
export function drawPouringBeaker(ctx, { p = 0, liquidMl = 0, clock = 0, surfaceY = null } = {}) {
  const pe = clamp01(p)
  let k
  if (pe < 0.22) k = smooth(pe / 0.22)
  else if (pe < 0.82) k = 1
  else k = 1 - smooth((pe - 0.82) / 0.18)
  const x = BKX + (POUR_POSE.x - BKX) * k
  const cy = DESK_Y + (POUR_POSE.y - DESK_Y) * k
  const th = POUR_POSE.th * k
  // 影子（离开桌面后淡出）
  if (k < 0.6) {
    ctx.save()
    ctx.globalAlpha = 1 - k / 0.6
    ctx.fillStyle = 'rgba(60,50,20,0.16)'
    ctx.beginPath()
    ctx.ellipse(BKX, DESK_Y - 0.5, BEAKER_W / 2 + 2, 3.4, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
  ctx.save()
  ctx.translate(x, cy)
  ctx.rotate(th)
  drawBeaker(ctx, 0, 0, { liquidMl, waterTint: true })
  ctx.restore()
  // 水流（倾倒保持段）：从杯嘴正下方流出，落到量筒液面（或筒口内的筒底）
  if (pe > 0.22 && pe < 0.84) {
    const sx = POUR_SPOUT.x - 0.4
    const sy = POUR_SPOUT.y + 0.8
    const ey = surfaceY != null ? Math.max(surfaceY, CYL_TOP + 4) : CYL_TOP + 8
    const ex = CYX + 0.4
    const fade = Math.max(0, Math.min(1, (pe - 0.22) / 0.05, (0.84 - pe) / 0.05))
    ctx.save()
    ctx.globalAlpha = fade
    ctx.lineCap = 'round'
    // 水柱主体（上粗下细的利落水线）
    const wg = ctx.createLinearGradient(sx, 0, ex, 0)
    wg.addColorStop(0, 'rgba(100,170,222,0.92)')
    wg.addColorStop(1, 'rgba(66,146,208,0.92)')
    ctx.strokeStyle = wg
    ctx.lineWidth = 2.8
    ctx.beginPath()
    ctx.moveTo(sx, sy)
    ctx.quadraticCurveTo(sx - 0.6, (sy + ey) / 2, ex, ey)
    ctx.stroke()
    // 水柱内侧高光（流动的白色短划）
    ctx.strokeStyle = 'rgba(236,248,255,0.9)'
    ctx.lineWidth = 0.9
    ctx.setLineDash([3.2, 4.6])
    ctx.lineDashOffset = -clock * 85
    ctx.beginPath()
    ctx.moveTo(sx, sy)
    ctx.quadraticCurveTo(sx - 0.6, (sy + ey) / 2, ex, ey)
    ctx.stroke()
    ctx.setLineDash([])
    // 落点涟漪
    const rip = (clock * 3.2) % 1
    ctx.strokeStyle = `rgba(21,101,192,${0.55 * (1 - rip)})`
    ctx.lineWidth = 0.9
    ctx.beginPath()
    ctx.ellipse(ex, ey, 2.4 + rip * 5.2, 0.85 + rip * 1.15, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }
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