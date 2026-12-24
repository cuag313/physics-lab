/**
 * coulombRig.js — 「库仑定律探究 · 悬线偏角法」共享写实画法（Tab1 暗场 / Tab2 亮场共用）
 *
 * 设计坐标：基准 660×430，按 min(h/430, w/660) 缩放（与 shmRig / pendulumRig 同构）。
 * 实物折算：整幅画布统一 1 cm = s 设计 px（s 由设计框 52 cm × 34 cm 决定）。
 *   · 铁架台：铸铁底座 200×120×22 mm + 立杆 Ø12 mm（上段出画，属正常取景裁切）
 *   · 横杆：铝制 Ø10 mm × 400 mm，下沿印 cm 刻度（每 5 mm 短刻、每 cm 数字）
 *   · 绝缘支柱：聚四氟 Ø10 mm × 80 mm，顶端托 A 球（铝球 Ø26 mm）
 *   · B 球：轻质导电球 Ø10 mm，用 200 mm 丝线挂在横杆上，悬点可沿横杆平移改 r
 *   · 刻度尺：钢尺 300 mm（分度 1 mm），平放在台面，量两球球心距 r
 *   · 量角器：透明半圆 160 mm，圆心在悬点，读悬线与竖直线夹角 θ
 *
 * 画法约定（与力学共享写实画法一致，勿回退成「墨线卡通」）：
 *   ① 金属件一律写实渐变（铸铁暗、镀铬亮、铝中灰），有高光与暗边；
 *   ② 玻璃/塑料件半透明 + 白色高光边；
 *   ③ 带电状态用球面上的「+ / −」与淡光晕表示，不用文字贴纸；
 *   ④ 力的箭头（F / mg / T）只在需要时叠加，颜色固定：F 琥珀、mg 青、T 绿。
 */

import { rr, txt, FONT, MONO, hexA } from './shmRig.js'

export { rr, txt, FONT, MONO, hexA }

/* ==================== 实物尺寸（cm，全部按真机 1:1 折算） ==================== */
export const CGF = { w: 52, h: 34 }        // 设计框（cm）
export const CGS = {
  baseX0: 30, baseX1: 50, baseH: 2.2,      // 铸铁底座 200 × 120 × 22 mm
  baseD: 12,
  postX: 40, postW: 1.2,                   // 立杆 Ø12 mm
  beamY: 30, beamX0: 2, beamX1: 42, beamD: 1.0, // 横杆 Ø10 × 400 mm
  aX: 36, insH: 8, insW: 1.0, rA: 1.3,     // 绝缘支柱 80 mm + 铝球 Ø26 mm
  thread: 20, rB: 0.5,                     // 丝线 200 mm + 轻质球 Ø10 mm
  rulerX0: 11, rulerX1: 41, rulerY: 3.6, rulerH: 2.4, // 钢尺 300 mm
  protR: 3.4,                              // 量角器半径（半圆盘，缩到不挡横杆与悬线）
  ballAX: 36, ballAY: 9.3,
}

export const CG_COL = {
  ink: '#EAF2FB',
  dim: 'rgba(198,218,240,0.74)',
  faint: 'rgba(160,188,214,0.42)',
  amber: '#FFC94D',
  cyan: '#5FCBEE',
  green: '#7BD88F',
  steel: '#33414F',
  chrome: '#C8D3DE',
  alu: '#D6E2EE',
  ptfe: 'rgba(226,242,250,0.82)',
  gold: '#E8C36A',
  card: 'rgba(12,22,38,0.90)',
  cardLine: 'rgba(120,170,215,0.34)',
}

/* ==================== 布局与几何 ==================== */
export function cgLayout(w, h) {
  const k = Math.min(h / 430, w / 660) || 1
  const W = w / k
  const H = h / k
  return { k, W, H, left: -W / 2, right: W / 2, top: -H / 2, bottom: H / 2 }
}

export function cgStage(L, { top = 74, bot = 46, pad = 18 } = {}) {
  const x0 = L.left + pad
  const x1 = L.right - pad
  const stageTop = L.top + top
  const stageBot = L.bottom - bot
  return {
    x0, x1, top: stageTop, bot: stageBot, w: x1 - x0, h: stageBot - stageTop,
    cx: (x0 + x1) / 2, cy: (stageTop + stageBot) / 2,
    left: L.left, right: L.right, W: L.W, H: L.H, k: L.k,
  }
}

/** 设计框 → 像素映射：X(0) 为设计框左边界，Y(0) 为台面所在高度 */
export function cgGeom(G) {
  const s = Math.min(G.w / CGF.w, G.h / CGF.h)
  const bw = CGF.w * s
  const bh = CGF.h * s
  const ox = G.cx - bw / 2
  const oy = G.cy - bh / 2
  const X = (u) => ox + u * s
  const Y = (v) => oy + (CGF.h - v) * s
  return { s, ox, oy, bw, bh, X, Y, stage: G }
}

/**
 * 装置关键点（cm → px）
 * hangX：悬点横坐标（cm）；thetaDraw：图示偏角（度）；signB：+1 同种相斥、−1 异种相吸
 */
export function rigPoints(g, { hangX = 26, thetaDraw = 0, signB = 1 } = {}) {
  const { s, X, Y } = g
  const dir = signB > 0 ? -1 : 1          // A 球在右：相斥→B 向左偏开，相吸→B 向右靠拢
  const th = (Math.max(0, thetaDraw) * Math.PI) / 180
  const L = CGS.thread
  const bx = hangX + dir * L * Math.sin(th)
  const by = CGS.beamY - L * Math.cos(th)
  return {
    s,
    base: { x0: X(CGS.baseX0), x1: X(CGS.baseX1), y0: Y(0), y1: Y(-CGS.baseH) },
    post: { x: X(CGS.postX), w: Math.max(4.4, CGS.postW * s), yTop: Y(CGF.h - 0.6), yBot: Y(0) },
    beam: { y: Y(CGS.beamY), d: Math.max(3.6, CGS.beamD * s), x0: X(CGS.beamX0), x1: X(CGS.beamX1) },
    ins: { x: X(CGS.aX), w: Math.max(3.2, CGS.insW * s), yTop: Y(CGS.insH), yBot: Y(0) },
    a: { x: X(CGS.aX), y: Y(CGS.ballAY), r: CGS.rA * s },
    hang: { x: X(hangX), y: Y(CGS.beamY) },
    b: { x: X(bx), y: Y(by), r: Math.max(3.4, CGS.rB * s) },
    ruler: {
      x0: X(CGS.rulerX0), x1: X(CGS.rulerX1),
      y: Y(CGS.rulerY), h: CGS.rulerH * s,
    },
    theta: thetaDraw,
    dir,
    cmToPx: s,
    X, Y,
  }
}

/* ==================== 画布底 ==================== */
export function drawSpace(ctx, W, H, { light = false } = {}) {
  const g = ctx.createLinearGradient(0, -H / 2, 0, H / 2)
  if (light) {
    g.addColorStop(0, '#F6FAFE')
    g.addColorStop(1, '#E9F1F8')
  } else {
    g.addColorStop(0, '#060B16')
    g.addColorStop(0.55, '#0A1322')
    g.addColorStop(1, '#0D1728')
  }
  ctx.fillStyle = g
  ctx.fillRect(-W / 2, -H / 2, W, H)
  /* 台面以下压暗，形成“桌面”暗示 */
  const g2 = ctx.createLinearGradient(0, H / 2 - 70, 0, H / 2)
  g2.addColorStop(0, 'rgba(0,0,0,0)')
  g2.addColorStop(1, light ? 'rgba(120,150,175,0.10)' : 'rgba(0,0,0,0.42)')
  ctx.fillStyle = g2
  ctx.fillRect(-W / 2, H / 2 - 70, W, 70)
}

/* ==================== 桌面 ==================== */
export function drawDesk(ctx, g, { light = false } = {}) {
  const { X, Y, s } = g
  const y = Y(0)
  const h = 2.2 * s
  const x0 = X(-1)
  const x1 = X(CGF.w + 1)
  const grad = ctx.createLinearGradient(0, y, 0, y + h)
  if (light) {
    grad.addColorStop(0, '#DCE6EF')
    grad.addColorStop(1, '#C6D3DF')
  } else {
    grad.addColorStop(0, '#1B2A3C')
    grad.addColorStop(1, '#101B29')
  }
  ctx.fillStyle = grad
  rr(ctx, x0, y, x1 - x0, h, 2)
  ctx.fill()
  ctx.strokeStyle = light ? 'rgba(120,145,170,0.55)' : 'rgba(120,170,215,0.30)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(x0, y + 0.5)
  ctx.lineTo(x1, y + 0.5)
  ctx.stroke()
  /* 桌面前沿高光 */
  ctx.strokeStyle = light ? 'rgba(255,255,255,0.75)' : 'rgba(160,200,235,0.22)'
  ctx.beginPath()
  ctx.moveTo(x0 + 4, y + 1.5)
  ctx.lineTo(x1 - 4, y + 1.5)
  ctx.stroke()
}

/* ==================== 铁架台 ==================== */
export function drawBase(ctx, pts, { light = false } = {}) {
  const { x0, x1, y0, y1 } = pts.base
  const h = y1 - y0
  const grad = ctx.createLinearGradient(0, y0, 0, y1)
  if (light) {
    grad.addColorStop(0, '#8FA0B0')
    grad.addColorStop(0.35, '#6F8090')
    grad.addColorStop(1, '#4E5D6C')
  } else {
    grad.addColorStop(0, '#4B5B6C')
    grad.addColorStop(0.35, '#38475A')
    grad.addColorStop(1, '#212D3C')
  }
  ctx.fillStyle = grad
  rr(ctx, x0, y0, x1 - x0, h, Math.max(2.4, h * 0.18))
  ctx.fill()
  /* 顶面亮边 */
  ctx.fillStyle = light ? 'rgba(255,255,255,0.30)' : 'rgba(180,210,235,0.20)'
  rr(ctx, x0 + 2, y0 + 1, x1 - x0 - 4, Math.max(1.6, h * 0.16), 1)
  ctx.fill()
  /* 三只调平螺栓 */
  const bw = (x1 - x0) * 0.07
  for (let i = 0; i < 3; i += 1) {
    const bx = x0 + (x1 - x0) * (0.14 + i * 0.36)
    ctx.fillStyle = light ? '#5B6B7A' : '#2A3644'
    rr(ctx, bx - bw / 2, y1 - 1, bw, Math.max(2.2, h * 0.22), bw / 2)
    ctx.fill()
    ctx.strokeStyle = light ? 'rgba(255,255,255,0.45)' : 'rgba(170,200,230,0.30)'
    ctx.lineWidth = 0.8
    ctx.stroke()
  }
}

export function drawPost(ctx, pts, { light = false } = {}) {
  const { x, w, yTop, yBot } = pts.post
  const grad = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0)
  if (light) {
    grad.addColorStop(0, '#9AAAB8')
    grad.addColorStop(0.32, '#F2F7FB')
    grad.addColorStop(0.62, '#C3D0DC')
    grad.addColorStop(1, '#8B9AA8')
  } else {
    grad.addColorStop(0, '#5C6B7C')
    grad.addColorStop(0.30, '#E6EEF6')
    grad.addColorStop(0.58, '#AABBCB')
    grad.addColorStop(1, '#54626F')
  }
  ctx.fillStyle = grad
  ctx.fillRect(x - w / 2, yTop, w, yBot - yTop)
  ctx.strokeStyle = light ? 'rgba(90,110,130,0.45)' : 'rgba(160,195,225,0.36)'
  ctx.lineWidth = 0.8
  ctx.strokeRect(x - w / 2, yTop, w, yBot - yTop)
}

/** 十字夹（横杆与立杆的夹持件，带锁紧手柄） */
export function drawClamp(ctx, pts, { light = false } = {}) {
  const { s, X, Y } = pts
  const cx = X(CGS.postX)
  const cy = Y(CGS.beamY)
  const w = 4.2 * s
  const h = 3.4 * s
  const grad = ctx.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0)
  grad.addColorStop(0, light ? '#7E8E9C' : '#39485A')
  grad.addColorStop(0.5, light ? '#D5DFE8' : '#9DAEC0')
  grad.addColorStop(1, light ? '#7E8E9C' : '#39485A')
  ctx.fillStyle = grad
  rr(ctx, cx - w / 2, cy - h / 2, w, h, Math.max(2, h * 0.28))
  ctx.fill()
  ctx.strokeStyle = light ? 'rgba(80,100,120,0.5)' : 'rgba(170,205,235,0.34)'
  ctx.lineWidth = 0.9
  ctx.stroke()
  /* 锁紧手柄 */
  ctx.strokeStyle = light ? '#5D6B78' : '#B9CADB'
  ctx.lineWidth = Math.max(1.6, 0.28 * s)
  ctx.beginPath()
  ctx.moveTo(cx + w / 2 - 0.4 * s, cy)
  ctx.lineTo(cx + w / 2 + 2.2 * s, cy + 0.2 * s)
  ctx.stroke()
}

export function drawBeam(ctx, pts, { light = false } = {}) {
  const { y, d, x0, x1 } = pts.beam
  const grad = ctx.createLinearGradient(0, y - d / 2, 0, y + d / 2)
  if (light) {
    grad.addColorStop(0, '#FFFFFF')
    grad.addColorStop(0.4, '#EDF3F9')
    grad.addColorStop(1, '#B9C7D4')
  } else {
    grad.addColorStop(0, '#F2F8FF')
    grad.addColorStop(0.4, '#CFDEEC')
    grad.addColorStop(1, '#8FA2B5')
  }
  ctx.fillStyle = grad
  rr(ctx, x0, y - d / 2, x1 - x0, d, d / 2)
  ctx.fill()
  ctx.strokeStyle = light ? 'rgba(95,115,135,0.42)' : 'rgba(160,195,225,0.34)'
  ctx.lineWidth = 0.8
  ctx.stroke()
}

/** 横杆下沿 cm 刻度（每 5 mm 短刻、每 cm 数字） */
export function drawBeamScale(ctx, pts, { light = false } = {}) {
  const { s, X, Y } = pts
  const y = Y(CGS.beamY) + Math.max(1.8, 0.5 * s)
  const ink = light ? 'rgba(60,82,104,0.85)' : 'rgba(226,240,252,0.72)'
  ctx.strokeStyle = ink
  ctx.lineWidth = 0.9
  ctx.beginPath()
  for (let u = CGS.beamX0 + 2; u <= CGS.beamX1 - 2; u += 0.5) {
    const major = Math.abs(u - Math.round(u)) < 1e-6
    const len = major ? Math.max(3, 0.34 * s) : Math.max(1.6, 0.2 * s)
    ctx.moveTo(X(u), y)
    ctx.lineTo(X(u), y + len)
  }
  ctx.stroke()
  for (let u = CGS.beamX0 + 4; u <= CGS.beamX1 - 2; u += 4) {
    txt(ctx, `${u}`, X(u), y + Math.max(7.5, 0.86 * s), {
      color: ink, fs: Math.max(6.4, 0.62 * s), align: 'center', weight: 700, font: MONO,
    })
  }
  txt(ctx, 'cm', X(CGS.beamX1 - 1.4), y - Math.max(2.2, 0.6 * s), {
    color: ink, fs: Math.max(6, 0.58 * s), align: 'right', weight: 700, font: MONO,
  })
}

/* ==================== 绝缘支柱与两个球 ==================== */
export function drawInsulator(ctx, pts, { light = false } = {}) {
  const { x, w, yTop, yBot } = pts.ins
  /* 台面上的小底座 */
  ctx.fillStyle = light ? 'rgba(150,168,184,0.9)' : 'rgba(96,118,140,0.9)'
  rr(ctx, x - w * 1.9, yBot - Math.max(2.4, w * 0.5), w * 3.8, Math.max(2.4, w * 0.5), 1.4)
  ctx.fill()
  const grad = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0)
  grad.addColorStop(0, light ? 'rgba(214,232,244,0.95)' : 'rgba(180,214,236,0.42)')
  grad.addColorStop(0.35, light ? 'rgba(248,252,255,0.98)' : 'rgba(226,244,255,0.72)')
  grad.addColorStop(1, light ? 'rgba(196,216,230,0.95)' : 'rgba(150,188,214,0.44)')
  ctx.fillStyle = grad
  rr(ctx, x - w / 2, yTop, w, yBot - yTop, Math.max(1.6, w * 0.45))
  ctx.fill()
  ctx.strokeStyle = light ? 'rgba(120,150,175,0.55)' : 'rgba(210,238,255,0.42)'
  ctx.lineWidth = 0.8
  ctx.stroke()
}

/** 金属球：写实渐变 + 高光 + 电荷符号 */
export function drawSphere(ctx, cx, cy, r, { sign = 1, tint = 'silver', glow = 0, label = '', light = false, fs = 9 } = {}) {
  ctx.save()
  if (glow > 0) {
    const gg = ctx.createRadialGradient(cx, cy, r * 0.4, cx, cy, r * (2.6 + glow))
    gg.addColorStop(0, sign > 0 ? `rgba(255,140,120,${0.30 + 0.25 * glow})` : `rgba(120,180,255,${0.30 + 0.25 * glow})`)
    gg.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = gg
    ctx.beginPath()
    ctx.arc(cx, cy, r * (2.6 + glow), 0, Math.PI * 2)
    ctx.fill()
  }
  const grad = ctx.createRadialGradient(cx - r * 0.36, cy - r * 0.40, r * 0.14, cx, cy, r * 1.08)
  if (tint === 'gold') {
    grad.addColorStop(0, '#FFF4D2')
    grad.addColorStop(0.42, '#EBC983')
    grad.addColorStop(1, '#9C7634')
  } else {
    grad.addColorStop(0, light ? '#FFFFFF' : '#F4FBFF')
    grad.addColorStop(0.40, light ? '#DCE7F1' : '#C9D9E7')
    grad.addColorStop(1, light ? '#9BAEBD' : '#77899B')
  }
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = light ? 'rgba(90,110,128,0.55)' : 'rgba(206,230,250,0.55)'
  ctx.lineWidth = 0.9
  ctx.stroke()
  /* 高光点 */
  ctx.fillStyle = 'rgba(255,255,255,0.85)'
  ctx.beginPath()
  ctx.ellipse(cx - r * 0.34, cy - r * 0.38, r * 0.24, r * 0.17, -0.5, 0, Math.PI * 2)
  ctx.fill()
  /* 电荷符号 */
  const ink = sign > 0 ? '#D84315' : '#1565C0'
  ctx.strokeStyle = ink
  ctx.lineWidth = Math.max(1.3, r * 0.15)
  ctx.beginPath()
  ctx.moveTo(cx - r * 0.32, cy + r * 0.06)
  ctx.lineTo(cx + r * 0.32, cy + r * 0.06)
  if (sign > 0) {
    ctx.moveTo(cx, cy - r * 0.26)
    ctx.lineTo(cx, cy + r * 0.38)
  }
  ctx.stroke()
  if (label) {
    txt(ctx, label, cx, cy - r * 1.42, {
      color: light ? '#37474F' : '#DCEBFA', fs, align: 'center', weight: 800, font: FONT,
    })
  }
  ctx.restore()
}

export function drawThread(ctx, pts, { light = false } = {}) {
  const { hang, b } = pts
  ctx.strokeStyle = light ? 'rgba(96,116,134,0.85)' : 'rgba(226,240,252,0.78)'
  ctx.lineWidth = 1.05
  ctx.beginPath()
  ctx.moveTo(hang.x, hang.y)
  ctx.lineTo(b.x, b.y - b.r * 0.92)
  ctx.stroke()
  /* 悬点夹扣 */
  ctx.fillStyle = light ? '#6B7B8A' : '#93A6B9'
  rr(ctx, hang.x - Math.max(2.4, b.r * 0.5), hang.y - Math.max(1.6, b.r * 0.34), Math.max(4.8, b.r), Math.max(3.2, b.r * 0.68), 1.2)
  ctx.fill()
}

/** 悬线与竖直方向的夹角 θ（画在悬点处，用 min/max 定弧，避免绕成整圆） */
export function drawAngle(ctx, pts, { light = false, color = '#FFC94D' } = {}) {
  const { hang, b, theta } = pts
  if (theta < 0.4) return
  const r = Math.min(pts.s * 5.2, Math.hypot(b.x - hang.x, b.y - hang.y) * 0.52)
  const a1 = Math.PI / 2                       // 竖直向下
  const a2 = Math.atan2(b.y - hang.y, b.x - hang.x)
  const start = Math.min(a1, a2)
  const end = Math.max(a1, a2)
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.arc(hang.x, hang.y, r, start, end, false)
  ctx.stroke()
  /* 竖直参考虚线 */
  ctx.setLineDash([3, 3])
  ctx.strokeStyle = light ? 'rgba(90,110,130,0.5)' : 'rgba(200,222,244,0.45)'
  ctx.beginPath()
  ctx.moveTo(hang.x, hang.y)
  ctx.lineTo(hang.x, hang.y + r * 1.22)
  ctx.stroke()
  ctx.restore()
}

/* ==================== 量角器 ==================== */
export function drawProtractor(ctx, pts, { light = false, alpha = 1 } = {}) {
  const { hang, s } = pts
  const R = CGS.protR * s
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.fillStyle = light ? 'rgba(226,240,250,0.55)' : 'rgba(150,196,232,0.10)'
  ctx.beginPath()
  ctx.moveTo(hang.x - R, hang.y)
  ctx.arc(hang.x, hang.y, R, Math.PI, 0, false)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = light ? 'rgba(90,120,145,0.65)' : 'rgba(178,214,244,0.50)'
  ctx.lineWidth = 1
  ctx.stroke()
  /* 刻度：每 5° 一短、每 30° 一长并标数（0° 在右、90° 在顶、180° 在左，与实物量角器一致） */
  for (let a = 0; a <= 180; a += 5) {
    const rad = (a * Math.PI) / 180
    const long = a % 30 === 0
    const r1 = R * (long ? 0.86 : 0.93)
    ctx.strokeStyle = light ? 'rgba(90,120,145,0.7)' : 'rgba(186,220,246,0.46)'
    ctx.beginPath()
    ctx.moveTo(hang.x + r1 * Math.cos(rad), hang.y - r1 * Math.sin(rad))
    ctx.lineTo(hang.x + R * Math.cos(rad), hang.y - R * Math.sin(rad))
    ctx.stroke()
    if (long) {
      txt(ctx, `${a}`, hang.x + R * 0.75 * Math.cos(rad), hang.y - R * 0.75 * Math.sin(rad), {
        color: light ? '#546A7C' : 'rgba(206,228,248,0.72)', fs: Math.max(5.2, 0.42 * s), align: 'center', weight: 700, font: MONO,
      })
    }
  }
  ctx.restore()
}

/* ==================== 刻度尺（钢尺 300 mm，分度 1 mm） ==================== */
export function drawRuler(ctx, pts, { light = false, rCm = null, alpha = 1 } = {}) {
  const { x0, x1, y, h } = pts.ruler
  ctx.save()
  ctx.globalAlpha = alpha
  const grad = ctx.createLinearGradient(0, y, 0, y + h)
  if (light) {
    grad.addColorStop(0, '#FFFFFF')
    grad.addColorStop(0.55, '#EFF5FA')
    grad.addColorStop(1, '#C8D6E2')
  } else {
    grad.addColorStop(0, '#F0F7FF')
    grad.addColorStop(0.55, '#D5E3EF')
    grad.addColorStop(1, '#9DB0C2')
  }
  ctx.fillStyle = grad
  rr(ctx, x0, y, x1 - x0, h, 1.4)
  ctx.fill()
  ctx.strokeStyle = light ? 'rgba(96,118,138,0.5)' : 'rgba(180,212,240,0.4)'
  ctx.lineWidth = 0.8
  ctx.stroke()

  /* 刻度：每 1 mm 极短、5 mm 中、1 cm 长并标数 */
  const s = pts.s
  ctx.strokeStyle = light ? 'rgba(52,72,92,0.8)' : 'rgba(28,44,62,0.82)'
  ctx.beginPath()
  for (let u = CGS.rulerX0 + 1; u <= CGS.rulerX1 - 1; u += 0.1) {
    const mm = Math.round((u - CGS.rulerX0) * 10)
    if (mm % 5 !== 0) continue
    const len = mm % 10 === 0 ? h * 0.44 : h * 0.28
    ctx.moveTo(pts.X(u), y + 1)
    ctx.lineTo(pts.X(u), y + 1 + len)
  }
  ctx.stroke()
  for (let u = CGS.rulerX0; u <= CGS.rulerX1; u += 2) {
    txt(ctx, `${Math.round(u - CGS.rulerX0)}`, pts.X(u), y + h * 0.72, {
      color: light ? '#3A4C5C' : '#26323F', fs: Math.max(5.2, 0.42 * s), align: 'center', weight: 700, font: MONO,
    })
  }
  /* 量 r 的两条竖直虚线（A 球心 / B 球心） */
  if (rCm !== null) {
    const { a, b } = pts
    ctx.setLineDash([3, 3])
    ctx.strokeStyle = light ? 'rgba(230,110,60,0.75)' : 'rgba(255,178,80,0.72)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(a.x, a.y + a.r * 0.6)
    ctx.lineTo(a.x, y)
    ctx.moveTo(b.x, b.y + b.r * 0.9)
    ctx.lineTo(b.x, y)
    ctx.stroke()
    ctx.setLineDash([])
    /* r 药丸 */
    const midX = (a.x + b.x) / 2
    const label = `r = ${rCm.toFixed(0)} cm`
    ctx.font = `800 ${Math.max(7.6, 0.74 * s)}px ${FONT}`
    const tw = ctx.measureText(label).width + 14
    ctx.fillStyle = light ? 'rgba(255,244,232,0.98)' : 'rgba(255,222,170,0.96)'
    rr(ctx, midX - tw / 2, y - h * 0.9, tw, Math.max(12, 1.36 * s), 6)
    ctx.fill()
    txt(ctx, label, midX, y - h * 0.9 + Math.max(6, 0.68 * s), {
      color: '#8A5A00', fs: Math.max(7.6, 0.74 * s), align: 'center', weight: 800,
    })
  }
  ctx.restore()
}

/* ==================== 力矢量 ==================== */
function vecArrow(ctx, x0, y0, x1, y1, color, lw = 1.6) {
  const ang = Math.atan2(y1 - y0, x1 - x0)
  const head = Math.max(4.4, lw * 2.8)
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = lw
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x0, y0)
  ctx.lineTo(x1 - Math.cos(ang) * head * 0.7, y1 - Math.sin(ang) * head * 0.7)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x1 - Math.cos(ang - 0.42) * head, y1 - Math.sin(ang - 0.42) * head)
  ctx.lineTo(x1 - Math.cos(ang + 0.42) * head, y1 - Math.sin(ang + 0.42) * head)
  ctx.closePath()
  ctx.fill()
}

/** 三力：F（水平，沿球心连线）、mg（竖直向下）、T（沿悬线指向悬点） */
export function drawForces(ctx, pts, { s, fLen = 0.9, showT = true, labels = true } = {}) {
  const { b, hang } = pts
  const k = Math.max(18, 5.6 * s) * fLen
  /* F：B 受到的静电力，相斥指向远离 A（向左），相吸指向 A（向右） */
  const fEndX = b.x + (pts.dir > 0 ? -1 : 1) * k
  vecArrow(ctx, b.x + (pts.dir > 0 ? -b.r : b.r), b.y, fEndX, b.y, CG_COL.amber, 1.7)
  /* mg：竖直向下 */
  vecArrow(ctx, b.x, b.y + b.r, b.x, b.y + b.r + k * 0.92, CG_COL.cyan, 1.7)
  /* T：沿悬线指向悬点 */
  if (showT) {
    const dx = hang.x - b.x
    const dy = hang.y - b.y
    const dl = Math.hypot(dx, dy) || 1
    vecArrow(ctx, b.x + (dx / dl) * b.r, b.y + (dy / dl) * b.r, b.x + (dx / dl) * (b.r + k * 0.82), b.y + (dy / dl) * (b.r + k * 0.82), CG_COL.green, 1.6)
  }
  if (labels) {
    const fs = Math.max(8, 0.7 * s)
    txt(ctx, 'F', fEndX + (pts.dir > 0 ? -1 : 1) * fs * 0.9, b.y - fs * 0.2, {
      color: CG_COL.amber, fs, align: 'center', weight: 900,
    })
    txt(ctx, 'mg', b.x + fs * 0.7, b.y + b.r + k * 0.55, { color: CG_COL.cyan, fs, align: 'left', weight: 900 })
    if (showT) {
      txt(ctx, 'T', b.x + ((hang.x - b.x) / (Math.hypot(hang.x - b.x, hang.y - b.y) || 1)) * (b.r + k * 0.96),
        b.y + ((hang.y - b.y) / (Math.hypot(hang.x - b.x, hang.y - b.y) || 1)) * (b.r + k * 0.96),
        { color: CG_COL.green, fs, align: 'center', weight: 900 })
    }
  }
}

/* ==================== 标注 / 药丸 / 卡片 ==================== */
export function drawCallout(ctx, x, y, tx, ty, text, { color = '#9CCC65', fs = 9.4, maxW = 190, align = 'left' } = {}) {
  ctx.save()
  ctx.strokeStyle = hexA(color, 0.72)
  ctx.lineWidth = 1.1
  ctx.setLineDash([3, 3])
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(tx, ty)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(x, y, 2.6, 0, Math.PI * 2)
  ctx.fill()
  ctx.font = `800 ${fs}px ${FONT}`
  const tw = Math.min(maxW, ctx.measureText(text).width + 12)
  const bx = align === 'right' ? tx - tw : align === 'center' ? tx - tw / 2 : tx
  ctx.fillStyle = CG_COL.card
  rr(ctx, bx, ty - fs * 0.96, tw, fs * 1.92, fs * 0.5)
  ctx.fill()
  ctx.strokeStyle = hexA(color, 0.5)
  ctx.lineWidth = 0.9
  ctx.stroke()
  txt(ctx, text, bx + 6, ty, { color: '#EAF2FB', fs, weight: 800 })
  ctx.restore()
}

export function drawPill(ctx, cx, cy, text, { bg = 'rgba(12,22,38,0.9)', color = '#EAF2FB', border = 'rgba(120,170,215,0.4)', fs = 9.6, padX = 9 } = {}) {
  ctx.save()
  ctx.font = `800 ${fs}px ${FONT}`
  const tw = ctx.measureText(text).width + padX * 2
  const h = fs * 1.94
  ctx.fillStyle = bg
  rr(ctx, cx - tw / 2, cy - h / 2, tw, h, h / 2)
  ctx.fill()
  if (border) {
    ctx.strokeStyle = border
    ctx.lineWidth = 1
    ctx.stroke()
  }
  txt(ctx, text, cx, cy + 0.4, { color, fs, align: 'center', weight: 800 })
  ctx.restore()
}

export function drawCard(ctx, x, y, w, h, { title = '', accent = '#5FCBEE', fs = 9.6 } = {}) {
  ctx.save()
  ctx.fillStyle = CG_COL.card
  rr(ctx, x, y, w, h, 10)
  ctx.fill()
  ctx.strokeStyle = CG_COL.cardLine
  ctx.lineWidth = 1
  ctx.stroke()
  if (title) {
    ctx.fillStyle = hexA(accent, 0.16)
    rr(ctx, x, y, w, Math.max(16, fs * 1.9), 10)
    ctx.fill()
    txt(ctx, title, x + 9, y + Math.max(8, fs * 0.95), { color: accent, fs, weight: 900 })
  }
  ctx.restore()
}

/** 记录表：rows = [[...cells]]，head = 表头 */
export function drawTableCard(ctx, x, y, w, head, rows, { fs = 8.6, rowH = 15, accent = '#5FCBEE', highlight = -1, foot = '', footColor = 'rgba(198,218,240,0.8)' } = {}) {
  const n = head.length
  const cw = w / n
  const h = Math.max(18, fs * 2.05) + rowH * Math.max(rows.length, 1)
  drawCard(ctx, x, y, w, h, { title: '', accent })
  /* 表头 */
  ctx.save()
  ctx.fillStyle = hexA(accent, 0.14)
  rr(ctx, x + 1, y + 1, w - 2, Math.max(16, fs * 1.98), 9)
  ctx.fill()
  for (let c = 0; c < n; c += 1) {
    txt(ctx, head[c], x + cw * (c + 0.5), y + Math.max(9, fs * 1.0), {
      color: accent, fs, align: 'center', weight: 900,
    })
  }
  const top = y + Math.max(18, fs * 2.05)
  for (let r = 0; r < rows.length; r += 1) {
    const ry = top + r * rowH
    if (r === highlight) {
      ctx.fillStyle = 'rgba(255,201,77,0.14)'
      ctx.fillRect(x + 1, ry, w - 2, rowH)
    }
    for (let c = 0; c < n; c += 1) {
      txt(ctx, rows[r][c], x + cw * (c + 0.5), ry + rowH * 0.55, {
        color: r === highlight ? '#FFD98A' : '#E4EFFA', fs: fs * 0.98, align: 'center', weight: r === highlight ? 900 : 700, font: MONO,
      })
    }
    ctx.strokeStyle = 'rgba(120,170,215,0.14)'
    ctx.lineWidth = 0.8
    ctx.beginPath()
    ctx.moveTo(x + 4, ry + rowH)
    ctx.lineTo(x + w - 4, ry + rowH)
    ctx.stroke()
  }
  if (foot) {
    txt(ctx, foot, x + w - 8, y + h + 11, { color: footColor, fs: fs * 0.94, align: 'right', weight: 700 })
  }
  ctx.restore()
  return h
}

/** 小图表：散点 + 过原点拟合线 */
export function drawGraph(ctx, x, y, w, h, { title = '', xLabel = '', yLabel = '', pts = [], slope = 0, xMax = 1, accent = '#FFC94D', note = '' } = {}) {
  drawCard(ctx, x, y, w, h, { title, accent, fs: 9.2 })
  const padL = 30
  const padR = 10
  const padT = 20
  const padB = 24
  const gx = x + padL
  const gy = y + h - padB
  const gw = w - padL - padR
  const gh = h - padT - padB
  ctx.save()
  /* 坐标轴 */
  ctx.strokeStyle = 'rgba(180,212,240,0.55)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(gx, y + padT - 2)
  ctx.lineTo(gx, gy)
  ctx.lineTo(gx + gw, gy)
  ctx.stroke()
  /* 网格 */
  ctx.strokeStyle = 'rgba(120,170,215,0.13)'
  for (let i = 1; i <= 4; i += 1) {
    const yy = gy - (gh * i) / 4
    ctx.beginPath()
    ctx.moveTo(gx, yy)
    ctx.lineTo(gx + gw, yy)
    ctx.stroke()
  }
  /* 拟合线（过原点） */
  if (slope > 0 && xMax > 0) {
    const yTop = slope * xMax
    const yMaxData = Math.max(...pts.map((p) => p[1]), yTop * 0.001)
    const yScale = (gh * 0.92) / Math.max(yMaxData, yTop)
    ctx.strokeStyle = hexA(accent, 0.95)
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(gx, gy)
    ctx.lineTo(gx + gw * 0.94, gy - yTop * yScale)
    ctx.stroke()
    /* 数据点 */
    for (const p of pts) {
      const px = gx + (p[0] / xMax) * gw * 0.94
      const py = gy - p[1] * yScale
      ctx.fillStyle = '#EAF2FB'
      ctx.beginPath()
      ctx.arc(px, py, 3, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = hexA(accent, 0.9)
      ctx.lineWidth = 1.1
      ctx.stroke()
    }
  }
  txt(ctx, xLabel, gx + gw, gy + 13, { color: 'rgba(198,218,240,0.8)', fs: 8, align: 'right', weight: 700 })
  txt(ctx, yLabel, gx - 4, y + padT + 2, { color: 'rgba(198,218,240,0.8)', fs: 8, align: 'right', weight: 700 })
  if (note) txt(ctx, note, gx + gw - 3, gy - 6, { color: hexA(accent, 0.95), fs: 8.4, weight: 800, align: 'right' })
  ctx.restore()
}

/** 库仑扭秤（1785）小插图：玻璃罩 + 刻度盘 + 悬丝 + 横杆 + 两个小球 */
export function drawTorsionInset(ctx, cx, cy, w, { fs = 8.4, alpha = 1 } = {}) {
  const h = w * 0.78
  const x = cx - w / 2
  const y = cy - h / 2
  ctx.save()
  ctx.globalAlpha = alpha
  drawCard(ctx, x, y, w, h, { title: '库仑扭秤（1785）', accent: '#9CCC65', fs })
  const bx = x + 10
  const bw = w - 20
  const top = y + fs * 2.3
  /* 刻度盘 */
  ctx.strokeStyle = 'rgba(200,225,250,0.55)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.arc(bx + bw / 2, top + 8, Math.min(20, bw * 0.2), 0, Math.PI * 2)
  ctx.stroke()
  txt(ctx, '0', bx + bw / 2, top + 8, { color: 'rgba(200,225,250,0.7)', fs: 7, align: 'center', weight: 700 })
  /* 玻璃罩 */
  ctx.strokeStyle = 'rgba(150,196,232,0.45)'
  ctx.fillStyle = 'rgba(150,196,232,0.07)'
  rr(ctx, bx + bw * 0.18, top + 14, bw * 0.64, h - fs * 3.6, 5)
  ctx.fill()
  ctx.stroke()
  /* 悬丝 + 横杆 */
  const mx = bx + bw / 2
  const rodY = top + (h - fs * 3.4) * 0.55
  ctx.strokeStyle = 'rgba(255,201,77,0.85)'
  ctx.beginPath()
  ctx.moveTo(mx, top + 14)
  ctx.lineTo(mx, rodY)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(214,230,246,0.85)'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(mx - bw * 0.22, rodY)
  ctx.lineTo(mx + bw * 0.22, rodY)
  ctx.stroke()
  /* 两个小球：A（杆端）+ C（插入的球） */
  const aX = mx - bw * 0.2
  drawSphere(ctx, aX, rodY, Math.max(3, bw * 0.045), { sign: -1, tint: 'silver', fs: 6 })
  drawSphere(ctx, mx + bw * 0.16, rodY, Math.max(2.4, bw * 0.034), { sign: -1, tint: 'silver', fs: 6 })
  txt(ctx, '扭转角 → 力的大小', bx + bw / 2, y + h - fs * 1.1, {
    color: 'rgba(198,224,250,0.78)', fs: fs * 0.9, align: 'center', weight: 700,
  })
  ctx.restore()
}

/** 底部结论横幅 */
export function drawBanner(ctx, cx, y, w, text, { color = '#7BD88F', fs = 11 } = {}) {
  ctx.save()
  ctx.font = `900 ${fs}px ${FONT}`
  const tw = Math.min(w, ctx.measureText(text).width + 34)
  const h = fs * 2.1
  ctx.fillStyle = hexA(color, 0.14)
  rr(ctx, cx - tw / 2, y - h / 2, tw, h, h / 2)
  ctx.fill()
  ctx.strokeStyle = hexA(color, 0.55)
  ctx.lineWidth = 1.2
  ctx.stroke()
  txt(ctx, text, cx, y, { color, fs, align: 'center', weight: 900 })
  ctx.restore()
}

/** 顶部标题（暗场） */
export function drawHead(ctx, stage, title, sub) {
  txt(ctx, title, stage.left + 26, stage.top - 44, { color: '#EAF2FB', fs: 13.2, weight: 900 })
  if (sub) txt(ctx, sub, stage.left + 26, stage.top - 26, { color: 'rgba(198,218,240,0.72)', fs: 9.6, weight: 700 })
}