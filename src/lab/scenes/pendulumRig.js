/**
 * pendulumRig.js — 「单摆测重力加速度」共享写实画法（Tab1 暗场 / Tab2 亮场共用）
 *
 * 设计坐标：基准 700×500，按 min(h/500, w/700) 缩放（pdLayout，与 rocketRig 同构）。
 * 实物 1:1 折算（中学实验室常见规格）：
 *   · 摆球：实心钢球 d = 40 mm → r = 0.020 m（1 m = PD_SCALE 设计 px）
 *   · 摆线：细线 l = 0.50 ~ 1.20 m，系在铁夹横杆的悬点 O 上
 *   · 米尺：长 1.30 m、宽 24 mm，0 刻度与悬点 O 等高，1 cm 一小格
 *   · 铁架台：底座 66×9 px（≈ 264×36 mm 铸铁板）+ 立杆 5 px（≈ 20 mm 金属杆）+ 铁夹 + 横杆
 * 摆长 L = l + r（悬点 O → 摆球球心）；摆动时球心 = (sx + L·sinθ, sy + L·cosθ)。
 */
import { rr, txt, card, FONT, MONO } from './densityRig.js'
import {
  drawGvDarkSpace, drawGvLightSpace, drawGvArrow, drawGvTag, hexA, drawGvGhost, drawGvPill,
} from './gravitationRig.js'

export { rr, txt, card, FONT, MONO, drawGvArrow, drawGvTag, hexA, drawGvGhost, drawGvPill, drawGvDarkSpace, drawGvLightSpace }

export const PD_PANEL_W = 300
export const PD_COL = {
  blue: '#1565C0', lightBlue: '#64B5F6', red: '#C62828', orange: '#E65100', green: '#2E7D32',
  purple: '#6A1B9A', gold: '#FFD54F', teal: '#00897B', gray: '#78909C', ink: '#263238',
  dark: '#101A2C',
}
export const PD_SCALE_T1 = 270 // Tab1：1 m = 270 设计 px（2.7 px/cm）
export const PD_SCALE_T2 = 250 // Tab2：1 m = 250 设计 px（2.5 px/cm）
export const PD_BOB_R = 0.02 // m（d = 40 mm）
export const PD_RULER_LEN = 1.3 // m（米尺长 1.30 m）

export function pdLayout(w, h) {
  const k = Math.min(h / 500, w / 700) || 1
  const W = w / k
  const H = h / k
  return { k, W, H, left: -W / 2, right: W / 2, top: -H / 2, bottom: H / 2 }
}

/** Tab1 舞台几何：右侧读数栏 + 左侧舞台 */
export function pdGeom(L, { panel = true, panelW = PD_PANEL_W } = {}) {
  const panelX = L.right - 16 - panelW
  const x0 = L.left + 14
  const stageRight = panel ? panelX - 14 : L.right - 16
  const stageTop = L.top + 84
  const stageBot = L.bottom - 50
  return {
    panelX, panelW, x0, stageRight, stageW: stageRight - x0, cx: (x0 + stageRight) / 2,
    stageTop, stageBot, cy: (stageTop + stageBot) / 2, top: L.top, bottom: L.bottom, left: L.left, right: L.right, W: L.W, H: L.H,
  }
}

/** Tab2 舞台几何：画布右侧读数栏（桌面 300 / compact 238）+ 左侧亮场舞台 */
export function pdLabGeom(L, { panelW = PD_PANEL_W, compact = false } = {}) {
  const panelX = L.right - 16 - panelW
  const x0 = L.left + 12
  const stageRight = panelX - 12
  const stageTop = L.top + (compact ? 46 : 40)
  const stageBot = L.bottom - 40
  return {
    panelX, panelW, x0, stageRight, stageW: stageRight - x0, cx: (x0 + stageRight) / 2,
    stageTop, stageBot, top: L.top, bottom: L.bottom, left: L.left, right: L.right, W: L.W, H: L.H,
  }
}

/**
 * 单摆姿态：给定悬点 (sx, sy)、比例 scale(px/m)、摆线长 l(m)、摆角 theta(rad, 右为正)
 * 返回球心 (bx, by)、半径 rpx、摆长像素 Lpx、线长像素 lpx
 */
export function pendPose({ sx, sy, scale, l, theta = 0, r = PD_BOB_R }) {
  const rpx = r * scale
  const Lpx = (l + r) * scale
  return {
    sx, sy, scale, l, rpx, Lpx, lpx: l * scale,
    bx: sx + Lpx * Math.sin(theta),
    by: sy + Lpx * Math.cos(theta),
  }
}

/* ================================================================== */
/* 铁架台（底座 + 立杆 + 铁夹 + 横杆 + 悬点）                            */
/* ================================================================== */
export function drawStand(ctx, { rodX, sx, sy, yGround, dark = false, alpha = 1 }) {
  ctx.save()
  ctx.globalAlpha = alpha
  const cHi = dark ? '#B0BEC5' : '#CFD8DC'
  const cMid = dark ? '#78909C' : '#90A4AE'
  const cLo = dark ? '#37474F' : '#546E7A'
  const bw = 66
  const bh = 9
  // 底座：铸铁平板（上亮下暗的金属渐变）
  let g = ctx.createLinearGradient(0, yGround - bh, 0, yGround)
  g.addColorStop(0, dark ? '#90A4AE' : '#B0BEC5')
  g.addColorStop(0.5, cMid)
  g.addColorStop(1, cLo)
  ctx.fillStyle = g
  rr(ctx, rodX - bw / 2, yGround - bh, bw, bh, 2.4)
  ctx.fill()
  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.22)' : 'rgba(38,50,56,0.40)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  // 底座上表面高光
  ctx.fillStyle = dark ? 'rgba(255,255,255,0.20)' : 'rgba(255,255,255,0.5)'
  rr(ctx, rodX - bw / 2 + 4, yGround - bh + 1.3, bw - 8, 1.5, 0.7)
  ctx.fill()
  // 底座下的两个调节脚
  ctx.fillStyle = cLo
  ctx.beginPath(); ctx.arc(rodX - bw / 2 + 9, yGround - 1, 2.2, 0, Math.PI); ctx.fill()
  ctx.beginPath(); ctx.arc(rodX + bw / 2 - 9, yGround - 1, 2.2, 0, Math.PI); ctx.fill()

  // 立杆（金属圆柱：左暗 → 高光 → 右暗）
  const rodW = 5
  const yTop = sy - 9
  g = ctx.createLinearGradient(rodX - rodW / 2, 0, rodX + rodW / 2, 0)
  g.addColorStop(0, cLo); g.addColorStop(0.34, cHi); g.addColorStop(0.62, cMid); g.addColorStop(1, cLo)
  ctx.fillStyle = g
  ctx.fillRect(rodX - rodW / 2, yTop, rodW, yGround - bh - yTop + 1)

  // 横杆（铁夹夹持，从立杆伸到悬点上方）
  const armY = sy - 3
  g = ctx.createLinearGradient(0, armY - 2.2, 0, armY + 2.2)
  g.addColorStop(0, cHi); g.addColorStop(0.5, cMid); g.addColorStop(1, cLo)
  ctx.fillStyle = g
  rr(ctx, rodX - 3, armY - 2.2, sx - rodX + 6, 4.4, 1.6)
  ctx.fill()

  // 十字铁夹
  g = ctx.createLinearGradient(rodX - 6.5, 0, rodX + 6.5, 0)
  g.addColorStop(0, cLo); g.addColorStop(0.42, cHi); g.addColorStop(1, cLo)
  ctx.fillStyle = g
  rr(ctx, rodX - 6.5, armY - 7.5, 13, 15, 2.6)
  ctx.fill()
  ctx.strokeStyle = dark ? 'rgba(0,0,0,0.35)' : 'rgba(38,50,56,0.42)'
  ctx.lineWidth = 0.7
  ctx.stroke()
  // 夹紧旋钮
  ctx.fillStyle = dark ? '#546E7A' : '#78909C'
  ctx.beginPath(); ctx.arc(rodX, armY + 4.4, 2.4, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 0.5; ctx.stroke()

  // 悬点小挂钩
  ctx.strokeStyle = cHi
  ctx.lineWidth = 1.3
  ctx.beginPath(); ctx.arc(sx, sy - 0.4, 2.0, -Math.PI * 0.1, Math.PI * 0.95); ctx.stroke()
  ctx.restore()
}

/* ================================================================== */
/* 细线（从悬点到摆球表面，不穿球心）                                    */
/* ================================================================== */
export function drawString(ctx, sx, sy, bx, by, rpx = 0, { dark = false, alpha = 1 } = {}) {
  const dx = bx - sx
  const dy = by - sy
  const len = Math.hypot(dx, dy) || 1
  const ex = bx - (dx / len) * rpx
  const ey = by - (dy / len) * rpx
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.strokeStyle = dark ? '#D7DEE5' : '#455A64'
  ctx.lineWidth = dark ? 1.15 : 1.25
  ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke()
  // 悬点处的小结
  ctx.fillStyle = dark ? '#FFFFFF' : '#37474F'
  ctx.beginPath(); ctx.arc(sx, sy + 0.6, 1.5, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
}

/* ================================================================== */
/* 摆球：实心钢球（径向渐变 + 高光 + 右下反光）                           */
/* ================================================================== */
export function drawBob(ctx, bx, by, rpx, { dark = false, alpha = 1, glow = 0 } = {}) {
  ctx.save()
  ctx.globalAlpha = alpha
  if (glow > 0) {
    const gg = ctx.createRadialGradient(bx, by, rpx * 0.5, bx, by, rpx * 3.2)
    gg.addColorStop(0, `rgba(255,213,79,${0.42 * glow})`)
    gg.addColorStop(1, 'rgba(255,213,79,0)')
    ctx.fillStyle = gg
    ctx.beginPath(); ctx.arc(bx, by, rpx * 3.2, 0, Math.PI * 2); ctx.fill()
  }
  // 地面/暗场上的接触阴影（很淡的椭圆）
  ctx.fillStyle = dark ? 'rgba(0,0,0,0.25)' : 'rgba(30,45,60,0.16)'
  ctx.beginPath(); ctx.ellipse(bx + 0.5, by + rpx * 1.05, rpx * 1.05, rpx * 0.34, 0, 0, Math.PI * 2); ctx.fill()
  const g = ctx.createRadialGradient(bx - rpx * 0.34, by - rpx * 0.38, rpx * 0.08, bx, by, rpx * 1.18)
  if (dark) {
    g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.2, '#DCE6EF'); g.addColorStop(0.52, '#93A2B0'); g.addColorStop(0.84, '#46545F'); g.addColorStop(1, '#1F2933')
  } else {
    g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.2, '#CCD7E1'); g.addColorStop(0.52, '#80909D'); g.addColorStop(0.84, '#3E4C59'); g.addColorStop(1, '#222D38')
  }
  ctx.fillStyle = g
  ctx.beginPath(); ctx.arc(bx, by, rpx, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = 'rgba(15,23,30,0.55)'
  ctx.lineWidth = 0.6
  ctx.stroke()
  // 高光点
  ctx.fillStyle = 'rgba(255,255,255,0.92)'
  ctx.beginPath(); ctx.arc(bx - rpx * 0.36, by - rpx * 0.4, rpx * 0.2, 0, Math.PI * 2); ctx.fill()
  // 右下边缘反光弧
  ctx.strokeStyle = 'rgba(255,255,255,0.32)'
  ctx.lineWidth = Math.max(0.5, rpx * 0.14)
  ctx.beginPath(); ctx.arc(bx, by, rpx * 0.74, Math.PI * 0.05, Math.PI * 0.55); ctx.stroke()
  ctx.restore()
}

/* ================================================================== */
/* 米尺：竖立，0 刻度在 yTop，1 cm 一小格、5 cm 中格、10 cm 长格          */
/* ================================================================== */
export function drawRuler(ctx, x, yTop, lenM, scale, { dark = false, alpha = 1, label = true } = {}) {
  const w = 0.024 * scale // 24 mm 宽
  const h = lenM * scale
  ctx.save()
  ctx.globalAlpha = alpha
  // 尺身（象牙白）
  const g = ctx.createLinearGradient(x, 0, x + w, 0)
  g.addColorStop(0, '#E8DFC8'); g.addColorStop(0.3, '#FFF9EA'); g.addColorStop(1, '#E6DCC4')
  ctx.fillStyle = g
  rr(ctx, x, yTop, w, h, 0.8)
  ctx.fill()
  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.45)' : 'rgba(93,64,55,0.75)'
  ctx.lineWidth = 0.6
  ctx.stroke()
  // 刻度
  const cm = Math.floor(lenM * 100 + 1e-6)
  const pxcm = scale / 100
  ctx.strokeStyle = '#37474F'
  ctx.lineWidth = 0.55
  ctx.beginPath()
  for (let i = 0; i <= cm; i += 1) {
    const y = yTop + i * pxcm
    const tl = i % 10 === 0 ? w * 0.95 : i % 5 === 0 ? w * 0.66 : w * 0.4
    ctx.moveTo(x, y); ctx.lineTo(x + tl, y)
  }
  ctx.stroke()
  // 数字：每 20 cm 标一次（0, 20, 40 …）
  if (label) {
    ctx.fillStyle = '#37474F'
    for (let i = 0; i <= cm; i += 20) {
      const y = yTop + i * pxcm
      txt(ctx, `${i}`, x + w + 1.6, y, { color: '#37474F', fs: 5.9, weight: 800, font: MONO, align: 'left', baseline: 'middle' })
    }
    txt(ctx, 'cm', x + w / 2, yTop - 2.6, { color: '#37474F', fs: 5.4, weight: 800, align: 'center' })
  }
  ctx.restore()
}

/* ================================================================== */
/* 机械停表（圆表盘 + 表冠 + 大小两针；小表盘为分钟盘）                    */
/* ================================================================== */
export function drawStopwatch(ctx, cx, cy, r, { dark = false, alpha = 1, startAngle = -Math.PI / 2 } = {}) {
  ctx.save()
  ctx.globalAlpha = alpha
  // 表冠 + 提环
  const g0 = ctx.createLinearGradient(cx - 6, cy - r - 9, cx + 6, cy - r)
  g0.addColorStop(0, '#ECEFF1'); g0.addColorStop(1, '#607D8B')
  ctx.fillStyle = g0
  rr(ctx, cx - 3.2, cy - r - 6.5, 6.4, 8, 1.4); ctx.fill()
  ctx.strokeStyle = '#90A4AE'; ctx.lineWidth = 1.2
  ctx.beginPath(); ctx.arc(cx, cy - r - 9, 3.4, Math.PI * 0.9, Math.PI * 2.1); ctx.stroke()
  // 表壳（金属圈）
  const g1 = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r)
  g1.addColorStop(0, '#ECEFF1'); g1.addColorStop(0.5, '#90A4AE'); g1.addColorStop(1, '#455A64')
  ctx.fillStyle = g1
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.35)' : 'rgba(38,50,56,0.5)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  // 表盘
  const r2 = r * 0.84
  const g2 = ctx.createLinearGradient(cx - r2, cy - r2, cx + r2, cy + r2)
  g2.addColorStop(0, '#FFFFFF'); g2.addColorStop(1, '#ECEFF1')
  ctx.fillStyle = g2
  ctx.beginPath(); ctx.arc(cx, cy, r2, 0, Math.PI * 2); ctx.fill()
  // 刻度：60 格（每 6°），每 5 格加长
  ctx.strokeStyle = '#37474F'
  for (let i = 0; i < 60; i += 1) {
    const a = startAngle + (i * Math.PI * 2) / 60
    const long = i % 5 === 0
    ctx.lineWidth = long ? 0.9 : 0.45
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(a) * (long ? r2 * 0.78 : r2 * 0.86), cy + Math.sin(a) * (long ? r2 * 0.78 : r2 * 0.86))
    ctx.lineTo(cx + Math.cos(a) * r2 * 0.95, cy + Math.sin(a) * r2 * 0.95)
    ctx.stroke()
  }
  // 数字：每 5 格（0, 5, 10 … 55）
  const fs = Math.max(3.6, r * 0.15)
  for (let i = 0; i < 60; i += 5) {
    const a = startAngle + (i * Math.PI * 2) / 60
    txt(ctx, `${i}`, cx + Math.cos(a) * r2 * 0.62, cy + Math.sin(a) * r2 * 0.62, { color: '#37474F', fs, weight: 800, font: MONO, align: 'center', baseline: 'middle' })
  }
  // 小分钟盘（12 点下方）
  const my = cy - r2 * 0.36
  ctx.fillStyle = '#FFFFFF'
  ctx.beginPath(); ctx.arc(cx, my, r2 * 0.24, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = '#546E7A'; ctx.lineWidth = 0.6; ctx.stroke()
  ctx.beginPath(); ctx.moveTo(cx, my); ctx.lineTo(cx, my - r2 * 0.2); ctx.stroke()
  // 指针（指向上方 12 点）
  ctx.strokeStyle = '#C62828'
  ctx.lineWidth = 1.3
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(startAngle) * r2 * 0.7, cy + Math.sin(startAngle) * r2 * 0.7); ctx.stroke()
  ctx.fillStyle = '#C62828'
  ctx.beginPath(); ctx.arc(cx, cy, Math.max(1.4, r * 0.07), 0, Math.PI * 2); ctx.fill()
  ctx.restore()
}

/* ================================================================== */
/* 实验台面（一条带厚度的桌沿）                                          */
/* ================================================================== */
export function drawBench(ctx, x0, x1, yG, { dark = false, thick = 8 } = {}) {
  ctx.save()
  const g = ctx.createLinearGradient(0, yG, 0, yG + thick)
  if (dark) {
    g.addColorStop(0, 'rgba(120,144,156,0.55)'); g.addColorStop(0.2, 'rgba(55,71,79,0.55)'); g.addColorStop(1, 'rgba(20,28,38,0)')
  } else {
    g.addColorStop(0, '#C8B79A'); g.addColorStop(0.25, '#A08C71'); g.addColorStop(1, 'rgba(160,140,113,0.25)')
  }
  ctx.fillStyle = g
  ctx.fillRect(x0, yG, x1 - x0, thick)
  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.22)' : '#8D7B62'
  ctx.lineWidth = 1
  ctx.beginPath(); ctx.moveTo(x0, yG); ctx.lineTo(x1, yG); ctx.stroke()
  ctx.restore()
}

/* ================================================================== */
/* 小工具：虚线圆/框（器材未装时的占位）                                  */
/* ================================================================== */
export function dashBox(ctx, x, y, w, h, r, color, dash = [4, 3]) {
  ctx.save()
  ctx.setLineDash(dash)
  ctx.strokeStyle = color
  ctx.lineWidth = 1.2
  rr(ctx, x, y, w, h, r)
  ctx.stroke()
  ctx.restore()
}