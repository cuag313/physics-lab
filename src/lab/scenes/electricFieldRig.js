/**
 * electricFieldRig.js — 「电场线与电场强度」共享画法（Tab1 暗场 / Tab2 显形台共用唯一来源）
 *
 * 设计坐标：基准 660×430，按 min(h/430, w/660) 缩放（与 coulombRig / shmRig 同构）。
 * 场区实物折算：设计框 EFGF = 52 cm × 30 cm（1 cm = s 设计 px），原点在框中心，y 轴向上。
 *   · 电荷球：铝球 Ø9 mm 起，按电量放大到 Ø20 mm（Q = 20 nC ⇒ Ø10 mm 量级，见 chargeRcm）
 *   · 平行板：黄铜板 220×50 mm，板厚 2 mm，接线柱 Ø8 mm 在板左端
 *   · 玻璃结晶皿：Ø200 mm × 50 mm（1:1 显形台），植物油层深 15 mm
 *   · 感应起电机：底座 260×120 mm + 两片 Ø180 mm 玻璃盘 + 摇柄 + 两个放电叉
 *
 * 画法约定：
 *   ① 电荷球用径向渐变（正红负蓝）+ 球面高光 + 淡光晕；电量写在球旁，不贴在球内；
 *   ② 电场线：细线 + 按弧长等距的箭头（吸力线末段渐变成蓝，表示终止于负电荷）；
 *   ③ 探针统一青色十字 + E 箭头；力箭头一律琥珀、场强箭头一律青色、分量箭头灰色；
 *   ④ 玻璃 / 油 / 头发屑用半透明 + 白高光边，与热学、库仑的写实口径一致。
 */

import { rr, txt, FONT, MONO, hexA } from './shmRig.js'

export { rr, txt, FONT, MONO, hexA }

/* ==================== 设计框与配色 ==================== */
export const EFGF = { w: 52, h: 30 }   // 场区设计框（cm）

export const EFC = {
  ink: '#EAF2FB',
  dim: 'rgba(198,218,240,0.74)',
  faint: 'rgba(160,188,214,0.40)',
  pos: '#FF6B5E',
  posSoft: 'rgba(255,107,94,0.18)',
  neg: '#5AA9FF',
  negSoft: 'rgba(90,169,255,0.18)',
  amber: '#FFC94D',
  cyan: '#5FCBEE',
  green: '#7BD88F',
  violet: '#B794F6',
  brass: '#D8B26A',
  brassDark: '#8C6C2E',
  steel: '#33414F',
  chrome: '#C8D3DE',
  glass: 'rgba(210,235,250,0.16)',
  card: 'rgba(12,22,38,0.92)',
  cardLine: 'rgba(120,170,215,0.34)',
  oil: 'rgba(226,196,120,0.20)',
  hair: 'rgba(238,246,255,0.78)',
}

/* ==================== 布局 / 几何 ==================== */
export function efLayout(w, h) {
  const k = Math.min(h / 430, w / 660) || 1
  const W = w / k
  const H = h / k
  return { k, W, H, left: -W / 2, right: W / 2, top: -H / 2, bottom: H / 2 }
}

export function efStage(L, { top = 70, bot = 44, pad = 16 } = {}) {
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

/** 场区几何：cm → px，X(0)/Y(0) 为场区中心；返回 cm 边框与换算 */
export function efGeom(G, { cw = EFGF.w, ch = EFGF.h } = {}) {
  const s = Math.min(G.w / cw, G.h / ch)
  const bw = cw * s
  const bh = ch * s
  const ox = G.cx
  const oy = G.cy
  const X = (u) => ox + u * s
  const Y = (v) => oy - v * s
  return {
    s, ox, oy, bw, bh,
    box: { x0: -cw / 2, y0: -ch / 2, x1: cw / 2, y1: ch / 2, w: cw, h: ch },
    X, Y, stage: G,
  }
}

/* ==================== 画布底 / 场区框 ==================== */
export function drawSpace(ctx, W, H) {
  const g = ctx.createLinearGradient(0, -H / 2, 0, H / 2)
  g.addColorStop(0, '#060B16')
  g.addColorStop(0.55, '#0A1322')
  g.addColorStop(1, '#0D1728')
  ctx.fillStyle = g
  ctx.fillRect(-W / 2, -H / 2, W, H)
}

/** 场区：淡网格（2 cm）+ 圆角边框 + 底部 cm 刻度 */
export function drawFieldFrame(ctx, g, { grid = 2, ticks = true, alpha = 1 } = {}) {
  const { X, Y, box, s } = g
  ctx.save()
  ctx.globalAlpha = alpha
  const grad = ctx.createLinearGradient(0, Y(box.y1), 0, Y(box.y0))
  grad.addColorStop(0, 'rgba(20,36,58,0.55)')
  grad.addColorStop(1, 'rgba(10,20,34,0.30)')
  ctx.fillStyle = grad
  rr(ctx, X(box.x0), Y(box.y1), box.w * s, box.h * s, 12)
  ctx.fill()

  /* 网格 */
  ctx.strokeStyle = 'rgba(120,170,215,0.10)'
  ctx.lineWidth = 0.7
  ctx.beginPath()
  for (let u = box.x0 + grid; u < box.x1; u += grid) {
    ctx.moveTo(X(u), Y(box.y0))
    ctx.lineTo(X(u), Y(box.y1))
  }
  for (let v = box.y0 + grid; v < box.y1; v += grid) {
    ctx.moveTo(X(box.x0), Y(v))
    ctx.lineTo(X(box.x1), Y(v))
  }
  ctx.stroke()

  /* 边框 */
  ctx.strokeStyle = 'rgba(120,170,215,0.30)'
  ctx.lineWidth = 1.1
  rr(ctx, X(box.x0), Y(box.y1), box.w * s, box.h * s, 12)
  ctx.stroke()

  /* 底部刻度（每 4 cm 一短刻，每 8 cm 标数；以场区中心为 0，负数在左） */
  if (ticks) {
    const yb = Y(box.y0)
    ctx.strokeStyle = 'rgba(160,200,235,0.42)'
    ctx.beginPath()
    for (let u = Math.ceil(box.x0 / 4) * 4; u < box.x1 - 1; u += 4) {
      ctx.moveTo(X(u), yb)
      ctx.lineTo(X(u), yb - 4)
    }
    ctx.stroke()
    for (let u = Math.ceil(box.x0 / 8) * 8; u <= box.x1 - 2; u += 8) {
      txt(ctx, `${u > 0 ? '+' : ''}${Math.round(u)}`, X(u), yb - 10, { color: 'rgba(160,200,235,0.55)', fs: 7.4, align: 'center', weight: 700, font: MONO })
    }
  }
  ctx.restore()
}

/* ==================== 通用箭头 ==================== */
export function drawArrow(ctx, x0, y0, x1, y1, color, w = 2, { head = 7, dash = null, alpha = 1 } = {}) {
  const dx = x1 - x0
  const dy = y1 - y0
  const len = Math.hypot(dx, dy)
  if (len < 0.6) return
  const ux = dx / len
  const uy = dy / len
  ctx.save()
  ctx.globalAlpha = alpha
  if (dash) ctx.setLineDash(dash)
  ctx.strokeStyle = color
  ctx.lineWidth = w
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x0, y0)
  ctx.lineTo(x1 - ux * head * 0.8, y1 - uy * head * 0.8)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x1 - ux * head - uy * head * 0.42, y1 - uy * head + ux * head * 0.42)
  ctx.lineTo(x1 - ux * head + uy * head * 0.42, y1 - uy * head - ux * head * 0.42)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

/* ==================== 电荷球 ==================== */
export function drawChargeBall(ctx, g, c, { label = '', sub = '', sel = false, glow = 1 } = {}) {
  const { X, Y, s } = g
  const x = X(c.x)
  const y = Y(c.y)
  const R = Math.max(5.5, (c.r || 0.55) * s)
  const pos = c.Q > 0
  ctx.save()

  /* 光晕 */
  if (glow > 0) {
    const gl = ctx.createRadialGradient(x, y, R * 0.7, x, y, R * 3.1)
    gl.addColorStop(0, pos ? 'rgba(255,107,94,0.30)' : 'rgba(90,169,255,0.30)')
    gl.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = gl
    ctx.beginPath()
    ctx.arc(x, y, R * 3.1, 0, Math.PI * 2)
    ctx.fill()
  }

  /* 球体 */
  const grd = ctx.createRadialGradient(x - R * 0.34, y - R * 0.4, R * 0.12, x, y, R)
  if (pos) {
    grd.addColorStop(0, '#FFA79C')
    grd.addColorStop(0.55, '#F2503F')
    grd.addColorStop(1, '#A32B22')
  } else {
    grd.addColorStop(0, '#B6D8FF')
    grd.addColorStop(0.55, '#3E86D8')
    grd.addColorStop(1, '#1B4A85')
  }
  ctx.fillStyle = grd
  ctx.beginPath()
  ctx.arc(x, y, R, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = pos ? 'rgba(255,190,180,0.55)' : 'rgba(190,225,255,0.55)'
  ctx.lineWidth = 1
  ctx.stroke()

  /* 高光 */
  ctx.fillStyle = 'rgba(255,255,255,0.42)'
  ctx.beginPath()
  ctx.ellipse(x - R * 0.32, y - R * 0.42, R * 0.28, R * 0.19, -0.6, 0, Math.PI * 2)
  ctx.fill()

  /* + / − */
  txt(ctx, pos ? '+' : '−', x, y + R * 0.06, { color: 'rgba(255,255,255,0.96)', fs: Math.max(9, R * 1.25), align: 'center', weight: 900 })

  if (sel) {
    ctx.strokeStyle = EFC.amber
    ctx.lineWidth = 2
    ctx.setLineDash([5, 4])
    ctx.beginPath()
    ctx.arc(x, y, R + 6, 0, Math.PI * 2)
    ctx.stroke()
    ctx.setLineDash([])
  }

  if (label) {
    txt(ctx, label, x, y - R - 9, { color: pos ? '#FFB3A8' : '#A8D2FF', fs: 9.4, align: 'center', weight: 900 })
  }
  if (sub) {
    txt(ctx, sub, x, y + R + 10, { color: EFC.dim, fs: 8, align: 'center', weight: 700, font: MONO })
  }
  ctx.restore()
}

/* ==================== 电场线 ==================== */
export function drawFieldLines(ctx, g, lines, { alpha = 1, width = 1.25, arrowGap = 46, colorFrom = 'rgba(255,132,110,0.80)', colorTo = 'rgba(255,132,110,0.26)' } = {}) {
  if (!lines || !lines.length) return
  const { X, Y } = g
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.lineCap = 'round'
  for (const ln of lines) {
    const pts = ln.pts.map(([x, y]) => [X(x), Y(y)])
    if (pts.length < 2) continue
    const endsNeg = !!(ln.endAt && ln.endAt[0] === 'n')
    const p0 = pts[0]
    const p1 = pts[pts.length - 1]
    const gd = ctx.createLinearGradient(p0[0], p0[1], p1[0], p1[1])
    gd.addColorStop(0, colorFrom)
    gd.addColorStop(1, endsNeg ? 'rgba(90,169,255,0.72)' : colorTo)
    ctx.strokeStyle = gd
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(p0[0], p0[1])
    for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1])
    ctx.stroke()

    /* 按弧长等距放箭头 */
    let acc = arrowGap * 0.5
    for (let i = 1; i < pts.length; i += 1) {
      const [ax, ay] = pts[i - 1]
      const [bx, by] = pts[i]
      acc += Math.hypot(bx - ax, by - ay)
      if (acc >= arrowGap) {
        acc = 0
        const dx = bx - ax
        const dy = by - ay
        const L = Math.hypot(dx, dy) || 1
        const ux = dx / L
        const uy = dy / L
        ctx.fillStyle = endsNeg ? 'rgba(120,186,255,0.85)' : 'rgba(255,150,128,0.85)'
        ctx.beginPath()
        ctx.moveTo(bx + ux * 3.4, by + uy * 3.4)
        ctx.lineTo(bx - ux * 2.4 - uy * 3.1, by - uy * 2.4 + ux * 3.1)
        ctx.lineTo(bx - ux * 2.4 + uy * 3.1, by - uy * 2.4 - ux * 3.1)
        ctx.closePath()
        ctx.fill()
      }
    }
  }
  ctx.restore()
}

/* ==================== 探针 / 试探电荷 / 力 ==================== */
export function drawProbe(ctx, g, p, { ex = 0, ey = 0, label = 'P', showE = true, scale = 46, color = EFC.cyan } = {}) {
  const { X, Y } = g
  const x = X(p.x)
  const y = Y(p.y)
  ctx.save()
  ctx.fillStyle = 'rgba(10,20,34,0.9)'
  ctx.beginPath()
  ctx.arc(x, y, 5.4, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = color
  ctx.lineWidth = 1.8
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x - 9, y)
  ctx.lineTo(x - 5.4, y)
  ctx.moveTo(x + 5.4, y)
  ctx.lineTo(x + 9, y)
  ctx.moveTo(x, y - 9)
  ctx.lineTo(x, y - 5.4)
  ctx.moveTo(x, y + 5.4)
  ctx.lineTo(x, y + 9)
  ctx.stroke()
  if (showE && Math.hypot(ex, ey) > 1e-9) {
    const m = Math.hypot(ex, ey)
    drawArrow(ctx, x, y, x + (ex / m) * scale, y - (ey / m) * scale, color, 2.2, { head: 8 })
    txt(ctx, 'E', x + (ex / m) * scale + (ey / m) * 9, y - (ey / m) * scale - (ex / m) * 9, {
      color, fs: 9.6, align: 'center', weight: 900,
    })
  }
  txt(ctx, label, x + 10, y + 11, { color, fs: 8.6, weight: 800 })
  ctx.restore()
}

export function drawTestCharge(ctx, g, p, q, { r = 4.6 } = {}) {
  const { X, Y } = g
  const x = X(p.x)
  const y = Y(p.y)
  const pos = q > 0
  ctx.save()
  const grd = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.15, x, y, r)
  grd.addColorStop(0, pos ? '#FFC0B6' : '#C6E0FF')
  grd.addColorStop(1, pos ? '#D8402F' : '#2F6DB0')
  ctx.fillStyle = grd
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.6)'
  ctx.lineWidth = 0.9
  ctx.stroke()
  txt(ctx, pos ? '+' : '−', x, y + 0.4, { color: '#fff', fs: r * 1.5, align: 'center', weight: 900 })
  ctx.restore()
}

/* ==================== 平行板 ==================== */
/** 水平平行板：上板 +、下板 −，板距 d（cm），板长 len（cm），中心 (cx, cy) */
export function drawPlates(ctx, g, { cx = 0, cy = 0, d = 3, len = 22, thickness = 0.22, showTerminals = true, labels = true } = {}) {
  const { X, Y, s } = g
  const half = d / 2
  const x0 = X(cx - len / 2)
  const x1 = X(cx + len / 2)
  const th = Math.max(3, thickness * s)
  ctx.save()
  for (const side of [1, -1]) {
    const y = Y(cy + side * half)
    const top = side > 0 ? y - th : y
    const grd = ctx.createLinearGradient(0, top, 0, top + th)
    grd.addColorStop(0, '#F2D79A')
    grd.addColorStop(0.45, EFC.brass)
    grd.addColorStop(1, EFC.brassDark)
    ctx.fillStyle = grd
    rr(ctx, x0, top, x1 - x0, th, th * 0.35)
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,240,200,0.45)'
    ctx.lineWidth = 0.8
    ctx.stroke()
    /* 接线柱 */
    if (showTerminals) {
      const tx = x0 - 3.2
      const ty = side > 0 ? top + th / 2 : top + th / 2
      ctx.fillStyle = '#E8C36A'
      ctx.beginPath()
      ctx.arc(tx, ty, 3.2, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = 'rgba(80,60,20,0.7)'
      ctx.lineWidth = 1
      ctx.stroke()
    }
  }
  if (labels) {
    txt(ctx, '+', x1 - 12, Y(cy + half) - 11, { color: EFC.pos, fs: 11, align: 'center', weight: 900 })
    txt(ctx, '−', x1 - 12, Y(cy - half) + 12, { color: EFC.neg, fs: 11, align: 'center', weight: 900 })
  }
  ctx.restore()
}

/** 板间匀强场线：竖直等距 + 两端外弯（边缘效应） */
export function drawUniformField(ctx, g, { cx = 0, cy = 0, d = 3, len = 22, gap = 2.6 } = {}) {
  const { X, Y } = g
  const yTop = Y(cy + d / 2)
  const yBot = Y(cy - d / 2)
  const x0 = cx - len / 2 + 1.2
  const x1 = cx + len / 2 - 1.2
  ctx.save()
  ctx.strokeStyle = 'rgba(255,150,128,0.80)'
  ctx.lineWidth = 1.2
  for (let u = x0; u <= x1 + 0.01; u += gap) {
    ctx.beginPath()
    ctx.moveTo(X(u), yTop)
    ctx.lineTo(X(u), yBot)
    ctx.stroke()
    /* 箭头（中点） */
    const my = (yTop + yBot) / 2
    ctx.fillStyle = 'rgba(255,150,128,0.9)'
    ctx.beginPath()
    ctx.moveTo(X(u), my + 4)
    ctx.lineTo(X(u) - 3.1, my - 2)
    ctx.lineTo(X(u) + 3.1, my - 2)
    ctx.closePath()
    ctx.fill()
  }
  /* 边缘外弯：左右各 1 条，从极板端头鼓出去再收回 */
  ctx.strokeStyle = 'rgba(255,150,128,0.36)'
  ctx.lineWidth = 1.4
  for (const side of [-1, 1]) {
    const xe = side > 0 ? cx + len / 2 : cx - len / 2
    ctx.beginPath()
    ctx.moveTo(X(xe), yTop + (yBot - yTop) * 0.1)
    ctx.quadraticCurveTo(X(xe + side * 1.15), (yTop + yBot) / 2, X(xe), yBot - (yBot - yTop) * 0.1)
    ctx.stroke()
  }
  ctx.lineWidth = 1
  ctx.restore()
}

/** 板距尺寸线（右侧竖向双箭头 + d 文本） */
export function drawDimV(ctx, g, { cx = 0, cy = 0, d = 3, len = 22, text = '', dimX = null } = {}) {
  const { X, Y } = g
  const x = dimX == null ? X(cx + len / 2 + 4) : X(dimX)
  const yTop = Y(cy + d / 2)
  const yBot = Y(cy - d / 2)
  ctx.save()
  ctx.strokeStyle = 'rgba(198,218,240,0.6)'
  ctx.lineWidth = 0.9
  ctx.setLineDash([3, 3])
  ctx.beginPath()
  ctx.moveTo(x - 6, yTop)
  ctx.lineTo(x + 8, yTop)
  ctx.moveTo(x - 6, yBot)
  ctx.lineTo(x + 8, yBot)
  ctx.stroke()
  ctx.setLineDash([])
  drawArrow(ctx, x, yTop, x, yBot, 'rgba(198,218,240,0.75)', 1, { head: 5 })
  drawArrow(ctx, x, yBot, x, yTop, 'rgba(198,218,240,0.75)', 1, { head: 5 })
  if (text) txt(ctx, text, x + 11, (yTop + yBot) / 2, { color: EFC.ink, fs: 9, align: 'left', weight: 800, font: MONO })
  ctx.restore()
}

/* ==================== 高压电源 / 感应起电机 ==================== */
/** 高压静电电源（箱式：面板 + 两个红色接线柱 + 输出线端子） */
export function drawHvSource(ctx, x, y, { U = 300, w = 74, h = 46 } = {}) {
  ctx.save()
  const grd = ctx.createLinearGradient(x, y, x, y + h)
  grd.addColorStop(0, '#3A4A5C')
  grd.addColorStop(1, '#1B2735')
  ctx.fillStyle = grd
  rr(ctx, x, y, w, h, 6)
  ctx.fill()
  ctx.strokeStyle = 'rgba(160,200,235,0.35)'
  ctx.lineWidth = 1
  ctx.stroke()
  /* 数码屏 */
  ctx.fillStyle = 'rgba(6,16,24,0.9)'
  rr(ctx, x + 7, y + 8, w * 0.52, h * 0.42, 3)
  ctx.fill()
  txt(ctx, `${U} V`, x + 7 + (w * 0.52) / 2, y + 8 + h * 0.21, { color: '#7BE3C0', fs: 9.6, align: 'center', weight: 900, font: MONO })
  /* 两只红色接线柱 */
  for (let i = 0; i < 2; i += 1) {
    const cx = x + w - 16 - i * 15
    ctx.fillStyle = i === 0 ? '#E04A3A' : '#20262E'
    ctx.beginPath()
    ctx.arc(cx, y + h - 10, 3.6, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'
    ctx.lineWidth = 0.8
    ctx.stroke()
  }
  txt(ctx, '高压电源', x + w / 2, y + h - 12, { color: 'rgba(198,218,240,0.8)', fs: 7.6, align: 'center', weight: 700 })
  ctx.restore()
}

/** 感应起电机（正视简化写实：底座 + 两片玻璃盘 + 摇柄 + 两个放电叉） */
export function drawWimshurst(ctx, cx, cy, { R = 46, spin = 0, charge = 0 } = {}) {
  ctx.save()
  /* 底座 */
  const baseW = R * 2.5
  const baseH = 12
  const grad = ctx.createLinearGradient(0, cy + R * 0.85, 0, cy + R * 0.85 + baseH)
  grad.addColorStop(0, '#54677B')
  grad.addColorStop(1, '#2A3745')
  ctx.fillStyle = grad
  rr(ctx, cx - baseW / 2, cy + R * 0.9, baseW, baseH, 4)
  ctx.fill()
  /* 两片玻璃盘（前后错开 6 px） */
  for (let k = 0; k < 2; k += 1) {
    const ox = cx + (k === 0 ? -5 : 5)
    const rr0 = R - k * 3
    const disc = ctx.createRadialGradient(ox - rr0 * 0.3, cy - rr0 * 0.3, rr0 * 0.1, ox, cy, rr0)
    disc.addColorStop(0, 'rgba(210,238,255,0.22)')
    disc.addColorStop(0.7, 'rgba(150,200,235,0.12)')
    disc.addColorStop(1, 'rgba(90,140,180,0.20)')
    ctx.fillStyle = disc
    ctx.beginPath()
    ctx.arc(ox, cy, rr0, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = 'rgba(180,220,250,0.38)'
    ctx.lineWidth = 1
    ctx.stroke()
    /* 扇形导电片 */
    ctx.strokeStyle = 'rgba(216,178,106,0.55)'
    ctx.lineWidth = 1.6
    for (let i = 0; i < 12; i += 1) {
      const a = spin * (k === 0 ? 1 : -1) + (i / 12) * Math.PI * 2
      const r1 = rr0 * 0.36
      const r2 = rr0 * 0.94
      ctx.beginPath()
      ctx.moveTo(ox + Math.cos(a) * r1, cy + Math.sin(a) * r1)
      ctx.lineTo(ox + Math.cos(a) * r2, cy + Math.sin(a) * r2)
      ctx.stroke()
    }
    ctx.fillStyle = '#C8D3DE'
    ctx.beginPath()
    ctx.arc(ox, cy, 4.2, 0, Math.PI * 2)
    ctx.fill()
  }
  /* 摇柄 */
  ctx.strokeStyle = '#9FB3C6'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(cx + R * 0.98, cy + R * 0.55)
  ctx.lineTo(cx + R * 1.35, cy + R * 0.72)
  ctx.stroke()
  ctx.fillStyle = '#D9A55A'
  ctx.beginPath()
  ctx.arc(cx + R * 1.4, cy + R * 0.74, 6, 0, Math.PI * 2)
  ctx.fill()
  /* 放电叉（两根曲柄） */
  const forkY = cy - R * 0.92
  for (const side of [-1, 1]) {
    ctx.strokeStyle = '#B9C7D4'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(cx + side * 10, forkY + 10)
    ctx.quadraticCurveTo(cx + side * 26, forkY - 6, cx + side * 34, forkY - 4)
    ctx.stroke()
    ctx.fillStyle = EFC.brass
    ctx.beginPath()
    ctx.arc(cx + side * 34, forkY - 4, 4, 0, Math.PI * 2)
    ctx.fill()
    /* 火花 */
    if (charge > 0.55) {
      ctx.strokeStyle = `rgba(255,236,150,${0.25 + 0.6 * charge})`
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.moveTo(cx + side * 34, forkY - 4)
      ctx.lineTo(cx + side * 26 + (side > 0 ? -6 : 6), forkY + 2 + Math.sin(charge * 18) * 2)
      ctx.lineTo(cx + side * 22, forkY - 6)
      ctx.stroke()
    }
  }
  txt(ctx, '感应起电机', cx, cy + R * 0.9 + baseH + 11, { color: 'rgba(198,218,240,0.78)', fs: 8, align: 'center', weight: 700 })
  ctx.restore()
}

/* ==================== 玻璃皿（显形台） ==================== */
/** 结晶皿：椭圆口 + 玻璃壁 + 油层（oil 0~1 表示液面高度比例） */
export function drawDish(ctx, g, { cx = 0, cy = -2, rx = 10, ry = 5.4, oil = 1 } = {}) {
  const { X, Y, s } = g
  const px = X(cx)
  const py = Y(cy)
  const RX = rx * s
  const RY = ry * s
  const wallH = 4.6 * s
  ctx.save()
  /* 皿身（玻璃壁） */
  const grd = ctx.createLinearGradient(px - RX, py, px + RX, py + wallH)
  grd.addColorStop(0, 'rgba(190,225,250,0.16)')
  grd.addColorStop(0.5, 'rgba(220,242,255,0.10)')
  grd.addColorStop(1, 'rgba(140,190,230,0.18)')
  ctx.fillStyle = grd
  ctx.beginPath()
  ctx.ellipse(px, py, RX, RY, 0, 0, Math.PI)
  ctx.lineTo(px - RX, py + wallH)
  ctx.ellipse(px, py + wallH, RX, RY, 0, Math.PI, 0, true)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = 'rgba(190,230,255,0.45)'
  ctx.lineWidth = 1.1
  ctx.stroke()

  /* 油层 */
  if (oil > 0) {
    const lvl = py + wallH * (1 - oil) + RY * 0.2
    ctx.save()
    ctx.beginPath()
    ctx.ellipse(px, lvl, RX * 0.96, RY * 0.94, 0, 0, Math.PI * 2)
    ctx.clip()
    ctx.fillStyle = EFC.oil
    ctx.fillRect(px - RX, lvl - RY, RX * 2, wallH + RY)
    ctx.restore()
    ctx.strokeStyle = 'rgba(232,206,140,0.55)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.ellipse(px, lvl, RX * 0.96, RY * 0.94, 0, 0, Math.PI * 2)
    ctx.stroke()
    /* 油面高光 */
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'
    ctx.beginPath()
    ctx.ellipse(px - RX * 0.28, lvl - RY * 0.18, RX * 0.42, RY * 0.30, 0, Math.PI * 0.15, Math.PI * 0.85)
    ctx.stroke()
  }

  /* 皿口亮边 + 底边 */
  ctx.strokeStyle = 'rgba(210,240,255,0.72)'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.ellipse(px, py, RX, RY, 0, 0, Math.PI * 2)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(190,230,255,0.30)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.ellipse(px, py + wallH, RX, RY, 0, 0.1, Math.PI - 0.1)
  ctx.stroke()
  ctx.restore()
}

/** 头发屑：短线段，ang 为屏幕角度（弧度，y 向下） */
export function drawHairs(ctx, g, hairs) {
  const { X, Y, s } = g
  ctx.save()
  ctx.strokeStyle = EFC.hair
  ctx.lineWidth = 1.05
  ctx.lineCap = 'round'
  const half = Math.max(2.2, 0.34 * s)
  ctx.beginPath()
  for (const h of hairs) {
    const x = X(h.x)
    const y = Y(h.y)
    const dx = Math.cos(h.ang) * half
    const dy = Math.sin(h.ang) * half
    ctx.moveTo(x - dx, y - dy)
    ctx.lineTo(x + dx, y + dy)
  }
  ctx.stroke()
  ctx.restore()
}

/* ==================== 小件：卡 / 药丸 / 表 / 图 / 横幅 / 图例 ==================== */
export function drawCard(ctx, x, y, w, h, { title = '', accent = EFC.cyan, fs = 9.2, fill = EFC.card } = {}) {
  ctx.save()
  ctx.fillStyle = fill
  rr(ctx, x, y, w, h, 9)
  ctx.fill()
  ctx.strokeStyle = EFC.cardLine
  ctx.lineWidth = 1
  ctx.stroke()
  if (title) {
    ctx.fillStyle = hexA(accent, 0.16)
    rr(ctx, x + 1, y + 1, w - 2, fs * 2.1, 8)
    ctx.fill()
    txt(ctx, title, x + 9, y + 1 + fs * 1.05, { color: accent, fs, weight: 900 })
  }
  ctx.restore()
}

export function drawPill(ctx, cx, cy, text, { bg = EFC.card, color = EFC.ink, border = 'rgba(120,170,215,0.4)', fs = 9.4, padX = 9 } = {}) {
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

/** 表格卡：head 为表头数组，rows 为二维数组，highlight 为高亮行 */
export function drawTable(ctx, x, y, w, head, rows, { fs = 8.4, rowH = 15, accent = EFC.cyan, highlight = -1, foot = '' } = {}) {
  const n = head.length
  const cw = w / n
  const headH = Math.max(16, fs * 1.96)
  const h = headH + rowH * Math.max(rows.length, 1) + (foot ? rowH : 0) + 4
  drawCard(ctx, x, y, w, h, { title: '', accent })
  ctx.save()
  ctx.fillStyle = hexA(accent, 0.14)
  rr(ctx, x + 1, y + 1, w - 2, headH, 8)
  ctx.fill()
  for (let c = 0; c < n; c += 1) {
    txt(ctx, head[c], x + cw * (c + 0.5), y + 1 + headH / 2, { color: accent, fs, align: 'center', weight: 900, font: MONO })
  }
  for (let r = 0; r < rows.length; r += 1) {
    const ry = y + 1 + headH + r * rowH
    if (r === highlight) {
      ctx.fillStyle = 'rgba(255,201,77,0.16)'
      ctx.fillRect(x + 2, ry, w - 4, rowH)
    }
    for (let c = 0; c < n; c += 1) {
      txt(ctx, String(rows[r][c] ?? ''), x + cw * (c + 0.5), ry + rowH / 2, {
        color: r === highlight ? '#FFE0A3' : 'rgba(226,238,250,0.94)', fs, align: 'center', weight: 700, font: MONO,
      })
    }
  }
  if (foot) {
    txt(ctx, foot, x + 8, y + h - rowH / 2 - 1, { color: 'rgba(198,218,240,0.78)', fs: fs * 0.95, weight: 700 })
  }
  ctx.restore()
  return h
}

/** 折线图卡：pts 为 [{x, y}] 数据坐标，xMax/yMax 给出量程 */
export function drawGraph(ctx, x, y, w, h, { title = '', xLabel = '', yLabel = '', pts = [], xMax = 1, yMax = 1, accent = EFC.amber, note = '' } = {}) {
  drawCard(ctx, x, y, w, h, { title, accent, fs: 9 })
  const padL = 34
  const padR = 12
  const padT = 22
  const padB = 26
  const gx = x + padL
  const gy = y + h - padB
  const gw = w - padL - padR
  const gh = h - padT - padB
  ctx.save()
  /* 轴 */
  ctx.strokeStyle = 'rgba(180,212,240,0.55)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(gx, y + padT)
  ctx.lineTo(gx, gy)
  ctx.lineTo(gx + gw, gy)
  ctx.stroke()
  /* 网格 */
  ctx.strokeStyle = 'rgba(140,180,215,0.16)'
  for (let i = 1; i <= 4; i += 1) {
    const yy = gy - (gh * i) / 4
    ctx.beginPath()
    ctx.moveTo(gx, yy)
    ctx.lineTo(gx + gw, yy)
    ctx.stroke()
  }
  /* 数据 */
  const PX = (v) => gx + (v / (xMax || 1)) * gw
  const PY = (v) => gy - (v / (yMax || 1)) * gh
  if (pts.length > 1) {
    ctx.strokeStyle = hexA(accent, 0.9)
    ctx.lineWidth = 1.6
    ctx.beginPath()
    pts.forEach((p, i) => (i ? ctx.lineTo(PX(p.x), PY(p.y)) : ctx.moveTo(PX(p.x), PY(p.y))))
    ctx.stroke()
  }
  for (const p of pts) {
    ctx.fillStyle = accent
    ctx.beginPath()
    ctx.arc(PX(p.x), PY(p.y), 2.8, 0, Math.PI * 2)
    ctx.fill()
  }
  txt(ctx, xLabel, gx + gw, gy + 13, { color: 'rgba(198,218,240,0.78)', fs: 8, align: 'right', weight: 700 })
  txt(ctx, yLabel, gx - 4, y + padT - 8, { color: 'rgba(198,218,240,0.78)', fs: 8, align: 'left', weight: 700 })
  if (note) txt(ctx, note, gx + 6, y + padT + 10, { color: 'rgba(198,218,240,0.66)', fs: 7.8, align: 'left', weight: 700 })
  ctx.restore()
}

export function drawBanner(ctx, cx, y, w, text, { color = EFC.green, fs = 10.6 } = {}) {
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

/** 顶部图例 chips：items = [{ text, color }] */
export function drawLegend(ctx, stage, items, { fs = 8.6, cy = null } = {}) {
  const y = cy == null ? stage.top + 15 : cy
  let x = stage.x0 + 12
  ctx.save()
  for (const it of items) {
    ctx.font = `800 ${fs}px ${FONT}`
    const tw = ctx.measureText(it.text).width + 16
    ctx.fillStyle = 'rgba(12,21,32,0.92)'
    rr(ctx, x, y - fs * 1.05, tw, fs * 2.1, fs * 1.05)
    ctx.fill()
    ctx.strokeStyle = hexA(it.color, 0.5)
    ctx.lineWidth = 1
    ctx.stroke()
    txt(ctx, it.text, x + tw / 2, y + 0.3, { color: it.color, fs, align: 'center', weight: 800 })
    x += tw + 7
  }
  ctx.restore()
}

export function drawHead(ctx, stage, title, sub) {
  txt(ctx, title, stage.left + 26, stage.top - 46, { color: EFC.ink, fs: 13, weight: 900 })
  if (sub) txt(ctx, sub, stage.left + 26, stage.top - 28, { color: 'rgba(198,218,240,0.72)', fs: 9.4, weight: 700 })
}

/** 条形图卡：values 为数值数组，labels 为下方标签 */
export function drawBars(ctx, x, y, w, h, values, { labels = [], color = EFC.cyan, title = '', unit = '' } = {}) {
  drawCard(ctx, x, y, w, h, { title, accent: color, fs: 9 })
  if (!values.length) return
  const padL = 12
  const padB = 22
  const padT = 20
  const bw = (w - padL * 2) / values.length
  const max = Math.max(...values, 1e-6)
  const gh = h - padT - padB
  ctx.save()
  for (let i = 0; i < values.length; i += 1) {
    const bh = Math.max(1.5, (values[i] / max) * gh)
    const bx = x + padL + i * bw + bw * 0.2
    const by = y + padT + gh - bh
    const grd = ctx.createLinearGradient(0, by, 0, by + bh)
    grd.addColorStop(0, hexA(color, 0.95))
    grd.addColorStop(1, hexA(color, 0.32))
    ctx.fillStyle = grd
    rr(ctx, bx, by, bw * 0.6, bh, 2)
    ctx.fill()
    if (labels[i]) txt(ctx, labels[i], bx + bw * 0.3, y + h - padB + 10, { color: 'rgba(198,218,240,0.8)', fs: 7.6, align: 'center', weight: 700, font: MONO })
  }
  if (unit) txt(ctx, unit, x + w - 10, y + padT + 2, { color: 'rgba(198,218,240,0.66)', fs: 7.6, align: 'right', weight: 700 })
  ctx.restore()
}