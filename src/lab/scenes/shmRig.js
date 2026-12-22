/**
 * shmRig.js — 「简谐运动 · 弹簧振子」共享写实画法（Tab1 暗场 / Tab2 亮场共用）
 *
 * 设计坐标：基准 700×500，按 min(h/500, w/700) 缩放（shLayout，与 pendulumRig 同构）。
 * 实物折算：同一场景统一比例 1 m = SH_SCALE px（Tab1 520 px/m = 5.2 px/cm；Tab2 500 px/m = 5 px/cm）。
 *   · 弹簧：一端固定在竖直固定端（墙/固定支架）上，另一端钩住振子（滑块）左侧，螺旋线圈写实画法
 *   · 振子：滑块（6.5 cm × 5.0 cm 等效），底部有指针正对刻度尺 0 刻度（平衡位置）
 *   · 刻度尺：水平放置在轨道下方，长 0.60 m（−30 cm ~ +30 cm），1 cm 一小格、5 cm 中格、10 cm 长格
 *   · 停表：复用 pendulumRig.drawStopwatch
 */

import { rr, txt, card, FONT, MONO } from './densityRig.js'
import {
  drawGvDarkSpace, drawGvLightSpace, drawGvArrow, hexA,
} from './gravitationRig.js'
import { drawStopwatch, drawBench } from './pendulumRig.js'

export { rr, txt, card, FONT, MONO, drawGvDarkSpace, drawGvLightSpace, drawGvArrow, hexA, drawStopwatch, drawBench }

export const SH_PANEL_W = 300
export const SH_COL = {
  blue: '#1565C0', lightBlue: '#64B5F6', red: '#C62828', orange: '#E65100', green: '#2E7D32',
  purple: '#6A1B9A', gold: '#FFD54F', teal: '#00897B', gray: '#78909C', ink: '#263238',
  dark: '#101A2C',
}
export const SH_SCALE_T1 = 520 // Tab1：1 m = 520 设计 px（5.2 px/cm）
export const SH_SCALE_T2 = 500 // Tab2：1 m = 500 设计 px（5.0 px/cm）
export const SH_BLOCK_W = 34 // 振子宽（设计 px）
export const SH_BLOCK_H = 26 // 振子高（设计 px）
export const SH_RULER_LEN = 0.6 // m：刻度尺长 0.60 m（−30 cm ~ +30 cm）
export const SH_SPRING_L0 = 0.34 // m：弹簧自然长度（轨道上固定端到平衡位置振子左侧）

export function shLayout(w, h) {
  const k = Math.min(h / 500, w / 700) || 1
  const W = w / k
  const H = h / k
  return { k, W, H, left: -W / 2, right: W / 2, top: -H / 2, bottom: H / 2 }
}

/** Tab1 舞台几何：右侧读数栏 + 左侧舞台 */
export function shGeom(L, { panel = true, panelW = SH_PANEL_W } = {}) {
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
export function shLabGeom(L, { panelW = SH_PANEL_W, compact = false } = {}) {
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
 * 水平弹簧振子的舞台几何：固定端 wallX、平衡位置 eqX、轨道纵坐标 trackY（振子中心 y）
 * scale：px/m；amp：振幅（m，最大行程用于留边）；l0：弹簧自然长度（m）
 */
export function shEquipment(G, { scale = SH_SCALE_T1, amp = 0.15, l0 = SH_SPRING_L0, leftPad = 26 } = {}) {
  const wallX = G.x0 + leftPad
  const eqX = wallX + (l0 + 10 / scale) * scale // 固定端到振子左端：弹簧自然长度 + 连接钩
  const half = SH_BLOCK_W / 2
  return {
    scale, l0, wallX, eqX, half,
    trackY: G.stageTop + 158,
    maxPx: amp * scale,
    xMin: eqX - amp * scale - half, xMax: eqX + amp * scale + half,
  }
}

/* ================================================================== */
/* 固定端（竖直墙/固定支架，带斜纹）                                      */
/* ================================================================== */
export function drawWall(ctx, x, y0, y1, { dark = false, alpha = 1 } = {}) {
  ctx.save()
  ctx.globalAlpha = alpha
  const w = 11
  const g = ctx.createLinearGradient(x - w, 0, x, 0)
  if (dark) { g.addColorStop(0, '#546E7A'); g.addColorStop(0.55, '#90A4AE'); g.addColorStop(1, '#B0BEC5') }
  else { g.addColorStop(0, '#78909C'); g.addColorStop(0.55, '#B0BEC5'); g.addColorStop(1, '#CFD8DC') }
  ctx.fillStyle = g
  rr(ctx, x - w, y0, w, y1 - y0, 1.6)
  ctx.fill()
  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.25)' : 'rgba(38,50,56,0.45)'
  ctx.lineWidth = 0.7
  ctx.stroke()
  // 斜纹（固定面）
  ctx.strokeStyle = dark ? 'rgba(38,50,56,0.75)' : 'rgba(38,50,56,0.55)'
  ctx.lineWidth = 0.8
  ctx.beginPath()
  for (let y = y0 + 4; y < y1 - 2; y += 7) {
    ctx.moveTo(x - w + 1.2, y + 4)
    ctx.lineTo(x - 1.5, y)
  }
  ctx.stroke()
  // 右侧亮边
  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.7)'
  ctx.lineWidth = 0.9
  ctx.beginPath(); ctx.moveTo(x - 1, y0 + 1.5); ctx.lineTo(x - 1, y1 - 1.5); ctx.stroke()
  ctx.restore()
}

/* ================================================================== */
/* 弹簧：螺旋线圈写实画法（前圈亮粗、后圈暗细），xa（固定端）→ xb（振子端）  */
/* ================================================================== */
export function drawSpring(ctx, xa, xb, yc, { dark = false, coils = 13, amp = 10.5, alpha = 1, lw = 2.0 } = {}) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  const len = xb - xa
  if (len < 12) { ctx.restore(); return }
  const hook = 6
  const x0 = xa + hook
  const x1 = xb - hook
  const body = x1 - x0
  const cFront = dark ? '#E3E9EE' : '#78909C'
  const cBack = dark ? '#6D7F8D' : '#B0BEC5'
  const cHook = dark ? '#CFD8DC' : '#546E7A'
  // 两端连接钩
  ctx.strokeStyle = cHook
  ctx.lineWidth = lw * 0.95
  ctx.beginPath()
  ctx.moveTo(xa - 1.5, yc); ctx.lineTo(x0 + 1, yc)
  ctx.moveTo(x1 - 1, yc); ctx.lineTo(xb + 1.5, yc)
  ctx.stroke()
  // 线圈（投影螺旋线）：y = yc + amp·sin(θ)，cos θ ≥ 0 为前圈（亮、粗）
  const N = coils * 26
  let prev = null
  for (let i = 0; i <= N; i += 1) {
    const u = i / N
    const th = 2 * Math.PI * coils * u
    const px = x0 + body * u
    const py = yc + amp * Math.sin(th)
    if (prev) {
      const front = Math.cos(th) >= 0
      ctx.beginPath()
      ctx.moveTo(prev.px, prev.py)
      ctx.lineTo(px, py)
      ctx.strokeStyle = front ? cFront : cBack
      ctx.lineWidth = front ? lw : lw * 0.58
      ctx.stroke()
    }
    prev = { px, py }
  }
  // 前圈高光
  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.55)'
  ctx.lineWidth = lw * 0.3
  ctx.beginPath()
  let started = false
  for (let i = 0; i <= N; i += 1) {
    const u = i / N
    const th = 2 * Math.PI * coils * u
    const front = Math.cos(th) >= 0
    const px = x0 + body * u
    const py = yc + amp * Math.sin(th) - 0.8
    if (front) {
      if (!started) { ctx.moveTo(px, py); started = true } else ctx.lineTo(px, py)
    } else { started = false }
  }
  ctx.stroke()
  ctx.restore()
}

/* ================================================================== */
/* 振子（滑块）：金属渐变 + 高光 + 标签 + 底部指针                          */
/* ================================================================== */
export function drawBlock(ctx, cx, cy, { dark = false, w = SH_BLOCK_W, h = SH_BLOCK_H, label = '', alpha = 1, color = null, pointer = true } = {}) {
  ctx.save()
  ctx.globalAlpha = alpha
  // 底部阴影
  ctx.fillStyle = dark ? 'rgba(0,0,0,0.35)' : 'rgba(30,45,60,0.22)'
  ctx.beginPath(); ctx.ellipse(cx + 0.5, cy + h / 2 + 1.6, w * 0.46, 2.2, 0, 0, Math.PI * 2); ctx.fill()
  // 滑块主体
  const x = cx - w / 2
  const y = cy - h / 2
  const g = ctx.createLinearGradient(0, y, 0, y + h)
  if (color) { g.addColorStop(0, color[0]); g.addColorStop(0.55, color[1]); g.addColorStop(1, color[2]) }
  else if (dark) { g.addColorStop(0, '#7FB3E8'); g.addColorStop(0.5, '#3B7FC4'); g.addColorStop(1, '#1D4E89') }
  else { g.addColorStop(0, '#90BEE6'); g.addColorStop(0.5, '#4285C8'); g.addColorStop(1, '#1E4F88') }
  ctx.fillStyle = g
  rr(ctx, x, y, w, h, 3.2)
  ctx.fill()
  ctx.strokeStyle = dark ? 'rgba(10,20,35,0.75)' : 'rgba(20,40,70,0.7)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  // 顶部高光
  ctx.fillStyle = 'rgba(255,255,255,0.32)'
  rr(ctx, x + 2.2, y + 1.6, w - 4.4, 3.2, 1.6)
  ctx.fill()
  // 标签
  if (label) {
    const fs = w < 28 ? 5.4 : 6.8
    txt(ctx, label, cx, cy + 0.4, { color: '#FFFFFF', fs, weight: 900, align: 'center', baseline: 'middle' })
  }
  // 底部指针（正对刻度尺）
  if (pointer) {
    ctx.fillStyle = dark ? '#FFD54F' : '#C62828'
    ctx.beginPath()
    ctx.moveTo(cx, cy + h / 2 + 3.2)
    ctx.lineTo(cx - 2.4, cy + h / 2 - 0.3)
    ctx.lineTo(cx + 2.4, cy + h / 2 - 0.3)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()
}

/* ================================================================== */
/* 水平刻度尺：0 刻度在 cx（平衡位置），−30 cm ~ +30 cm，1 cm 一小格        */
/* ================================================================== */
export function drawRulerH(ctx, cx, yTop, lenM, scale, { dark = false, alpha = 1, zeroMark = true } = {}) {
  const w = lenM * scale
  const h = 13
  const x0 = cx - w / 2
  ctx.save()
  ctx.globalAlpha = alpha
  // 尺身（象牙白）
  const g = ctx.createLinearGradient(0, yTop, 0, yTop + h)
  g.addColorStop(0, '#FFF9EA'); g.addColorStop(0.45, '#F3EAD4'); g.addColorStop(1, '#D9CFB6')
  ctx.fillStyle = g
  rr(ctx, x0, yTop, w, h, 1.3)
  ctx.fill()
  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.45)' : 'rgba(93,64,55,0.7)'
  ctx.lineWidth = 0.6
  ctx.stroke()
  // 刻度：1 cm 一小格，5 cm 中格，10 cm 长格
  const pxcm = scale / 100
  const cm = Math.round(lenM * 100)
  ctx.strokeStyle = '#37474F'
  ctx.lineWidth = 0.5
  ctx.beginPath()
  for (let i = 0; i <= cm; i += 1) {
    const x = x0 + i * pxcm
    const rel = i - cm / 2
    const tl = rel % 10 === 0 ? h * 0.86 : rel % 5 === 0 ? h * 0.6 : h * 0.36
    ctx.moveTo(x, yTop + h); ctx.lineTo(x, yTop + h - tl)
  }
  ctx.stroke()
  // 数字：每 10 cm 标一次（−20、−10、0、+10、+20 cm），避开 0 刻度附近的指针
  for (let v = -20; v <= 20; v += 10) {
    const x = cx + (v / 100) * scale
    const s = v > 0 ? `+${v}` : `${v}`
    txt(ctx, s, x, yTop - 5.4, { color: v === 0 ? (dark ? '#FFD54F' : '#C62828') : (dark ? '#B0BEC5' : '#455A64'), fs: 7.0, weight: 900, font: MONO, align: 'center' })
  }
  txt(ctx, 'cm', x0 + w - 7, yTop + h + 7.2, { color: dark ? '#90A4AE' : '#546E7A', fs: 5.8, weight: 800, align: 'center' })
  if (zeroMark) {
    ctx.save()
    ctx.setLineDash([2, 2])
    ctx.strokeStyle = dark ? 'rgba(255,213,79,0.55)' : 'rgba(198,40,40,0.6)'
    ctx.lineWidth = 0.8
    ctx.beginPath(); ctx.moveTo(cx, yTop + h + 0.5); ctx.lineTo(cx, yTop + h + 12); ctx.stroke()
    ctx.restore()
    txt(ctx, 'O（平衡位置）', cx + 4, yTop + h + 18.5, { color: dark ? '#FFD54F' : '#C62828', fs: 6.6, weight: 800 })
  }
  ctx.restore()
}

/* ================================================================== */
/* 光滑水平轨道：一条带高光的细长轨（Tab1 暗场 / Tab2 亮场）               */
/* ================================================================== */
export function drawTrack(ctx, x0, x1, yTop, { dark = false, alpha = 1 } = {}) {
  ctx.save()
  ctx.globalAlpha = alpha
  const h = 4.4
  const g = ctx.createLinearGradient(0, yTop, 0, yTop + h)
  if (dark) { g.addColorStop(0, 'rgba(176,190,197,0.95)'); g.addColorStop(0.5, 'rgba(96,125,139,0.9)'); g.addColorStop(1, 'rgba(38,50,56,0.9)') }
  else { g.addColorStop(0, '#ECEFF1'); g.addColorStop(0.45, '#90A4AE'); g.addColorStop(1, '#546E7A') }
  ctx.fillStyle = g
  rr(ctx, x0, yTop, x1 - x0, h, 2)
  ctx.fill()
  ctx.fillStyle = dark ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.65)'
  rr(ctx, x0 + 2, yTop + 0.7, x1 - x0 - 4, 1.1, 0.5)
  ctx.fill()
  ctx.restore()
}

/** 给一段面积/卡片的自动字号（避免小卡片文字溢出） */
export function fitFs(ctx, text, fs, maxW, font = FONT, weight = 800) {
  ctx.save(); ctx.font = `${weight} ${fs}px ${font}`
  const tw = ctx.measureText(text).width
  ctx.restore()
  return tw > maxW ? Math.max(5.2, (fs * maxW) / tw) : fs
}