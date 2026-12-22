/**
 * cosmicVelocityRig.js — 「三大宇宙速度与同步卫星」共享写实画法
 *   Tab1 暗场（深空渐变 + 星点）与 Tab2 亮色（浅蓝灰网格）共用；地球 / 卫星 / 箭头 / 幽灵框
 *   复用 gravitationRig 的写实画法，本文件只放宇宙速度专属：坐标系、轨道曲线、太阳、自转箭头。
 *
 * 设计坐标：基准 700×500，按 min(h/500, w/700) 缩放。
 * 轨道归一化：1 个长度单位 = 1 R_E（地球半径 6371 km）；同步卫星轨道 r = 6.62 单位；
 * Tab1 / Tab2 的轨道都是真实开普勒轨道，只是画面比例尺按场景自适应（并在画布标注）。
 */
import { rr, txt, FONT, MONO } from './densityRig.js'
import {
  drawGvDarkSpace, drawGvLightSpace, drawEarth, drawSatellite, drawGvArrow,
  hexA, drawGvGhost, drawGvTag, drawGvPill,
} from './gravitationRig.js'
import { orbitPosAt, R_E } from './cosmicVelocityModel.js'

export { rr, txt, FONT, MONO, drawEarth, drawSatellite, drawGvArrow, hexA, drawGvGhost, drawGvTag, drawGvPill }

export const CV_PANEL_W = 300
export const CV_COL = {
  blue: '#1565C0', lightBlue: '#64B5F6', red: '#C62828', orange: '#E65100', green: '#2E7D32',
  purple: '#6A1B9A', gold: '#FFD54F', teal: '#00897B', gray: '#78909C', ink: '#263238',
  dark: '#101A2C',
}

export function cvLayout(w, h) {
  const k = Math.min(h / 500, w / 700) || 1
  const W = w / k
  const H = h / k
  return { k, W, H, left: -W / 2, right: W / 2, top: -H / 2, bottom: H / 2 }
}

/** 舞台几何：右侧读数栏 + 左侧舞台（与 gvGeom / kpGeom 同构） */
export function cvGeom(L, { panel = true, panelW = CV_PANEL_W } = {}) {
  const panelX = L.right - 16 - panelW
  const x0 = L.left + 14
  const stageRight = panel ? panelX - 14 : L.right - 16
  const stageW = stageRight - x0
  const cx = (x0 + stageRight) / 2
  const stageTop = L.top + 84
  const stageBot = L.bottom - 50
  const cy = (stageTop + stageBot) / 2
  return { panelX, panelW, x0, stageRight, stageW, cx, cy, stageTop, stageBot, top: L.top, bottom: L.bottom }
}

export function drawCvDarkSpace(ctx, L) { drawGvDarkSpace(ctx, L) }
export function drawCvLightSpace(ctx, L) { drawGvLightSpace(ctx, L) }

/** 轨道曲线：pts 为归一化坐标（1 单位 = R_E，数学坐标 y 向上），s = 每单位像素（设计 px） */
export function drawCvPath(ctx, cx, cy, s, pts, { color = '#64B5F6', lw = 1.6, dash = null, alpha = 1, close = false, width = null } = {}) {
  if (!pts || pts.length < 2) return
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.strokeStyle = color
  ctx.lineWidth = lw
  ctx.lineJoin = 'round'
  if (dash) ctx.setLineDash(dash)
  ctx.beginPath()
  pts.forEach((p, i) => {
    const x = cx + p.x * s
    const y = cy - p.y * s
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  })
  if (close) ctx.closePath()
  ctx.stroke()
  ctx.restore()
  return width
}

/** 轨道上的探针位置（归一化坐标）→ 屏幕坐标 */
export function cvOrbitScreen(cx, cy, s, pos) {
  return { x: cx + (pos.x / 1) * s, y: cy - (pos.y / 1) * s }
}

/** 探针当前位置与速度方向（弧度，屏幕坐标） */
export function cvProbeScreen(cx, cy, s, orbit, t) {
  const p = orbitPosNormalized(orbit, t)
  const q = orbitPosNormalized(orbit, t + 0.6)
  const x = cx + p.x * s
  const y = cy - p.y * s
  const dx = (q.x - p.x) * s
  const dy = -(q.y - p.y) * s
  const ang = Math.atan2(dy, dx)
  return { x, y, ang, r: Math.hypot(p.x, p.y) }
}

/** 归一化位置（1 单位 = R_E） */
export function orbitPosNormalized(orbit, t) {
  const p = orbitPosAt(orbit, t)
  return { x: p.x / R_E, y: p.y / R_E }
}

/** 太阳（暗场 / 亮场通用） */
export function drawCvSun(ctx, x, y, r, { dark = true } = {}) {
  ctx.save()
  const g = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 3.2)
  g.addColorStop(0, 'rgba(255,213,79,0.55)')
  g.addColorStop(0.4, 'rgba(255,152,0,0.22)')
  g.addColorStop(1, 'rgba(255,152,0,0)')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.arc(x, y, r * 3.2, 0, Math.PI * 2); ctx.fill()
  const c = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r)
  c.addColorStop(0, '#FFF9C4'); c.addColorStop(0.45, '#FFD54F'); c.addColorStop(1, '#F57F17')
  ctx.fillStyle = c
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = dark ? 'rgba(255,236,179,0.75)' : 'rgba(230,120,0,0.55)'
  ctx.lineWidth = 1
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke()
  ctx.restore()
}

/** 地球自转弧箭头：从角度 a0 到 a1（屏幕坐标弧度），逆时针（屏幕上顺时针为正方向） */
export function drawCvArcArrow(ctx, cx, cy, radius, a0, a1, color, lw = 2.2, { dash = null, head = 6 } = {}) {
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = lw
  ctx.lineCap = 'round'
  if (dash) ctx.setLineDash(dash)
  ctx.beginPath()
  ctx.arc(cx, cy, radius, a0, a1, a1 < a0)
  ctx.stroke()
  ctx.setLineDash([])
  const dir = a1 < a0 ? -1 : 1
  const hx = cx + radius * Math.cos(a1)
  const hy = cy + radius * Math.sin(a1)
  const tx = -Math.sin(a1) * dir
  const ty = Math.cos(a1) * dir
  const nx = -ty
  const ny = tx
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(hx + tx * head, hy + ty * head)
  ctx.lineTo(hx + nx * head * 0.55, hy + ny * head * 0.55)
  ctx.lineTo(hx - nx * head * 0.55, hy - ny * head * 0.55)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

/** 探针（带速度矢量） */
export function drawCvProbe(ctx, x, y, ang, { size = 4.2, color = '#FFB300', dark = true, arrowLen = 0, arrowColor = '#FFD54F', showBody = true } = {}) {
  if (showBody) drawSatellite(ctx, x, y, size, color, { dark })
  if (arrowLen > 4) {
    const ex = x + Math.cos(ang) * (size * 1.4 + arrowLen)
    const ey = y + Math.sin(ang) * (size * 1.4 + arrowLen)
    drawGvArrow(ctx, x + Math.cos(ang) * (size * 1.4 + 2), y + Math.sin(ang) * (size * 1.4 + 2), ex, ey, arrowColor, 2.2, 6.5)
  }
}

/** 椭圆 / 圆轨道在“1 单位 = 1 R_E”的归一化半径 → 像素 */
export function cvScaleFor(rMaxUnits, pixAvail) {
  return Math.min(pixAvail / (2 * rMaxUnits), 140)
}

/** 导出给 Tab1/Tab2 用的相位辅助：一帧内探针走过的角度（屏幕坐标） */
export function cvAngleDeg(rad) { return (rad * 180) / Math.PI }