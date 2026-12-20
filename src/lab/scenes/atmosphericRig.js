/**
 * atmosphericRig.js — 大气压强共享写实画法（Tab1 / Tab2 共用）
 *
 * 三套器材画法：
 *   A 托里拆利实验（TORR_PPC = 0.34 px/mm = 3.4 px/cm，1:1 实物折算）
 *       水银槽 Ø200 mm × 深 65 mm；玻璃管 1000 mm，内径 Ø8/16/24 mm（壁厚 1.5 mm）；刻度尺 0–100 cm。
 *       局部坐标：原点 = 槽内水银液面（= 高度 0 mm），玻璃管轴线 x = 0；y 向下为正。
 *   B 海拔与气压：山体 + 海拔标尺 + 红旗标 + 水银气压计（气压液柱高度 ∝ p）。
 *   C 马德堡半球（MAG_PPC = 3.2 px/cm）：铜半球 R = 10/20/30 cm → 32/64/96 px；
 *       密封法兰 + 拉环 + 抽气阀 + 软管；1654 年历史场景另画 16 匹马（每边 8 匹，2 行 × 4 列）。
 */
import {
  HG_PA_PER_MM, altitudePressurePa, TUBE_LENGTH_MM, MAG_HIST_D_CM,
} from './atmosphericModel'
import { txt, rr } from './densityRig'

/* ==================== 通用：房间 / 桌面 ==================== */
export function drawAtmRoom(ctx, W = 720, H = 480, tableY = 186) {
  ctx.save()
  const g = ctx.createLinearGradient(0, -H / 2, 0, tableY)
  g.addColorStop(0, '#EDF4FA')
  g.addColorStop(1, '#F8FBFD')
  ctx.fillStyle = g
  ctx.fillRect(-W / 2 - 2, -H / 2 - 2, W + 4, tableY + H / 2 + 2)
  const wg = ctx.createLinearGradient(0, tableY - 26, 0, tableY)
  wg.addColorStop(0, 'rgba(176,196,212,0)')
  wg.addColorStop(1, 'rgba(176,196,212,0.22)')
  ctx.fillStyle = wg
  ctx.fillRect(-W / 2 - 2, tableY - 26, W + 4, 26)
  // 桌面
  const tg = ctx.createLinearGradient(0, tableY, 0, tableY + 14)
  tg.addColorStop(0, '#E3C08C')
  tg.addColorStop(0.45, '#D2A870')
  tg.addColorStop(1, '#B98B52')
  ctx.fillStyle = tg
  ctx.fillRect(-W / 2 - 2, tableY, W + 4, 14)
  ctx.fillStyle = 'rgba(255,255,255,0.30)'
  ctx.fillRect(-W / 2 - 2, tableY, W + 4, 2)
  const fg = ctx.createLinearGradient(0, tableY + 14, 0, H / 2 + 2)
  fg.addColorStop(0, '#A97B45')
  fg.addColorStop(0.5, '#966A38')
  fg.addColorStop(1, '#7E5629')
  ctx.fillStyle = fg
  ctx.fillRect(-W / 2 - 2, tableY + 14, W + 4, H / 2 + 2 - tableY - 14)
  ctx.strokeStyle = 'rgba(90,58,22,0.12)'
  ctx.lineWidth = 1
  for (let i = 0; i < 3; i += 1) {
    const y = tableY + 30 + i * 22
    ctx.beginPath()
    ctx.moveTo(-W / 2, y)
    ctx.bezierCurveTo(-W / 6, y + 3, W / 6, y - 3, W / 2, y + 1)
    ctx.stroke()
  }
  ctx.restore()
}

/* ==================== A 托里拆利 ==================== */
export const TORR_PPC = 0.34 // px/mm
export const TORR_MOUTH_Y = 9 // 管口中心在液面下 9 px（≈ 26 mm）
export const TORR_TROUGH_HALF = 34 // 槽外半宽（≈ 200 mm）
export const TORR_TROUGH_TOP = -4
export const TORR_TROUGH_BOT = 22
export const TORR_TUBE_LEN_PX = TUBE_LENGTH_MM * TORR_PPC // 340
export const TORR_RULER_X = 38
export const TORR_RULER_W = 13
export const TORR_RULER_TOP = -346
export const TORR_RULER_BOT = 22

function arrowDown(ctx, x, y1, y2, color, lw = 1.8, head = 4.2) {
  ctx.save()
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = lw
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x, y1)
  ctx.lineTo(x, y2 - head * 0.7)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x, y2)
  ctx.lineTo(x - head * 0.72, y2 - head * 1.5)
  ctx.lineTo(x + head * 0.72, y2 - head * 1.5)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

/** 径向压力箭头：从外向内指（大气压） */
export function drawRadialArrows(ctx, cx, cy, r, { inColor = 'rgba(21,101,192,0.78)', count = 12, outer = 30, inner = 9, len = 18, skip = [], lw = 1.7 } = {}) {
  ctx.save()
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2
    const deg = ((a * 180) / Math.PI + 360) % 360
    let skipped = false
    for (const s of skip) {
      const dd = Math.abs(((deg - s + 540) % 360) - 180)
      if (dd < 16) skipped = true
    }
    if (skipped) continue
    const ca = Math.cos(a)
    const sa = Math.sin(a)
    const x1 = cx + ca * (r + outer)
    const y1 = cy + sa * (r + outer)
    const x2 = cx + ca * (r + inner + len)
    const y2 = cy + sa * (r + inner + len)
    const hx = cx + ca * (r + inner)
    const hy = cy + sa * (r + inner)
    ctx.strokeStyle = inColor
    ctx.fillStyle = inColor
    ctx.lineWidth = lw
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x2, y2)
    ctx.stroke()
    const px = -sa
    const py = ca
    ctx.beginPath()
    ctx.moveTo(hx, hy)
    ctx.lineTo(x2 + px * 3.6, y2 + py * 3.6)
    ctx.lineTo(x2 - px * 3.6, y2 - py * 3.6)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()
}

/**
 * 托里拆利装置（在给定局部坐标里绘制：原点 = 槽内水银液面，管轴 x = 0，y 向下为正）
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} o
 *   hMm       管内水银柱竖直高度（mm）
 *   tubeMm    玻璃管内径（mm）
 *   tiltDeg   倾斜角（°，向右倾）
 *   leak      管内是否混入空气
 *   gasPa     管内气体压强（Pa），仅用于标注
 *   clock     时钟（秒）
 *   showRuler / showArrows / showLabels
 *   hl        'trough'|'tube'|'mercury'|'ruler' 高亮某件器材（步骤①）
 * 返回关键几何（局部坐标），供调用方加数值浮签
 */
export function drawTorricelli(ctx, o = {}) {
  const {
    hMm = 760.24, tubeMm = 16, tiltDeg = 0, leak = false, gasPa = 0,
    clock = 0, showRuler = true, showArrows = true, showLabels = true, hl = null,
    showMouthTag = false, parts = null,
  } = o
  const pt = { trough: true, tube: true, mercury: true, ruler: true, ...(parts || {}) }
  const tilt = (tiltDeg * Math.PI) / 180
  const cosA = Math.cos(tilt)
  const sinA = Math.sin(tilt)
  const Lpx = TORR_TUBE_LEN_PX
  const ri = Math.max(1.2, (tubeMm / 2) * TORR_PPC)
  const ro = ri + 0.55
  const hPx = Math.min(Lpx, Math.max(0, hMm * TORR_PPC))
  const mouthY = TORR_MOUTH_Y

  ctx.save()

  /* ---- 木垫板（托住水银槽与刻度尺） ---- */
  if (pt.trough || pt.ruler) {
    const bg = ctx.createLinearGradient(0, TORR_TROUGH_BOT, 0, TORR_TROUGH_BOT + 9)
    bg.addColorStop(0, '#D9B27C')
    bg.addColorStop(1, '#B0864F')
    rr(ctx, -44, TORR_TROUGH_BOT, 108, 9, 2.5)
    ctx.fillStyle = bg
    ctx.fill()
    ctx.strokeStyle = 'rgba(110,76,36,0.65)'
    ctx.lineWidth = 0.8
    ctx.stroke()
  }

  /* ---- 水银槽（陶瓷碗） ---- */
  const tw = TORR_TROUGH_HALF
  const tb = TORR_TROUGH_BOT
  const tt = TORR_TROUGH_TOP
  if (pt.trough) {
    // 槽体
    const cerG = ctx.createLinearGradient(-tw, 0, tw, 0)
    cerG.addColorStop(0, '#BFD4E2')
    cerG.addColorStop(0.25, '#F2F8FB')
    cerG.addColorStop(0.6, '#E3EEF5')
    cerG.addColorStop(1, '#A9C1D2')
    ctx.beginPath()
    ctx.moveTo(-tw, tt)
    ctx.lineTo(tw, tt)
    ctx.lineTo(tw, tb - 8)
    ctx.quadraticCurveTo(tw, tb, tw - 9, tb)
    ctx.lineTo(-tw + 9, tb)
    ctx.quadraticCurveTo(-tw, tb, -tw, tb - 8)
    ctx.closePath()
    ctx.fillStyle = cerG
    ctx.fill()
    ctx.strokeStyle = '#6F8DA3'
    ctx.lineWidth = 1.1
    ctx.stroke()
    // 槽口蓝色回纹
    ctx.fillStyle = '#3F6E96'
    ctx.fillRect(-tw + 2, tt + 1.2, tw * 2 - 4, 1.5)
  }
  // 槽内水银（液面 = y 0），需「槽 + 水银」两件都已装
  if (pt.trough && pt.mercury) {
    const hgG = ctx.createLinearGradient(-tw + 3, 0, tw - 3, 0)
    hgG.addColorStop(0, '#737F88')
    hgG.addColorStop(0.28, '#DCE3E8')
    hgG.addColorStop(0.55, '#B4BEC6')
    hgG.addColorStop(1, '#6C7881')
    ctx.beginPath()
    ctx.moveTo(-tw + 2.6, 0)
    ctx.lineTo(tw - 2.6, 0)
    ctx.lineTo(tw - 2.6, tb - 8)
    ctx.quadraticCurveTo(tw - 2.6, tb - 2.4, tw - 9, tb - 2.4)
    ctx.lineTo(-tw + 9, tb - 2.4)
    ctx.quadraticCurveTo(-tw + 2.6, tb - 2.4, -tw + 2.6, tb - 8)
    ctx.closePath()
    ctx.fillStyle = hgG
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'
    ctx.lineWidth = 0.9
    ctx.beginPath()
    ctx.moveTo(-tw + 3, 0.4)
    ctx.lineTo(tw - 3, 0.4)
    ctx.stroke()
  }

  if (pt.trough && hl === 'trough') {
    ctx.save()
    ctx.strokeStyle = 'rgba(230,81,0,0.85)'
    ctx.lineWidth = 1.8
    ctx.setLineDash([4, 3])
    rr(ctx, -tw - 3, tt - 3, tw * 2 + 6, tb - tt + 6, 8)
    ctx.stroke()
    ctx.restore()
  }

  /* ---- 大气压箭头（压在槽内液面上） ---- */
  if (showArrows && pt.trough && pt.mercury) {
    for (const ax of [-30, -21, -12]) arrowDown(ctx, ax, -17, -1.2, '#1565C0', 1.7, 3.8)
    txt(ctx, '大气压 p₀', -21, -25, { color: '#1565C0', fs: 7.2, weight: 800, align: 'center' })
  }

  /* ---- 玻璃管（局部旋转坐标：原点 = 管口中心，y 向上为负） ---- */
  const topX = Lpx * sinA
  const topY = mouthY - Lpx * cosA
  const hasCol = pt.tube && pt.mercury
  const ylAvg = (-hPx - mouthY) / cosA
  // 管口上方真空/空气标签位置（由下游玻璃管/空腔计算，这里先给默认）
  let gapAxis = 0
  let emptyWorldX = 0
  let emptyWorldY = 0
  if (pt.tube) {
  ctx.save()
  ctx.translate(0, mouthY)
  ctx.rotate(tilt)

  // 管内：玻璃腔淡青
  ctx.beginPath()
  ctx.moveTo(-ro, 0)
  ctx.lineTo(-ro, -Lpx + ro)
  ctx.arc(0, -Lpx + ro, ro, Math.PI, 0)
  ctx.lineTo(ro, 0)
  ctx.closePath()
  ctx.fillStyle = 'rgba(222,240,248,0.36)'
  ctx.fill()

  // 管内水银（顶面世界坐标水平：y_world = −hPx）——需「玻璃管 + 水银」都已装
  const ylL = (-hPx - mouthY + ri * sinA) / cosA
  const ylR = (-hPx - mouthY - ri * sinA) / cosA
  if (hasCol && hPx > 0.3) {
    const clipTop = -Lpx + ro + 0.3
    const yA = Math.max(clipTop, Math.min(-0.2, ylL))
    const yB = Math.max(clipTop, Math.min(-0.2, ylR))
    ctx.beginPath()
    ctx.moveTo(-ri, yA)
    ctx.lineTo(ri, yB)
    ctx.lineTo(ri, 0)
    ctx.lineTo(-ri, 0)
    ctx.closePath()
    const mg = ctx.createLinearGradient(-ri, 0, ri, 0)
    mg.addColorStop(0, '#6F7B85')
    mg.addColorStop(0.3, '#E6EBEF')
    mg.addColorStop(0.58, '#B3BDC5')
    mg.addColorStop(1, '#66727C')
    ctx.fillStyle = mg
    ctx.fill()
    // 水银顶面高光
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'
    ctx.lineWidth = 0.8
    ctx.beginPath()
    ctx.moveTo(-ri, yA)
    ctx.lineTo(ri, yB)
    ctx.stroke()
  }

  // 管顶空腔：真空 或 混入空气分子
  if (hasCol) gapAxis = ylAvg - (-Lpx + ro)
  if (hasCol && gapAxis > 10) {
    ctx.save()
    ctx.beginPath()
    ctx.rect(-ri, -Lpx + ro, ri * 2, ylAvg - (-Lpx + ro))
    ctx.clip()
    if (leak) {
      ctx.fillStyle = 'rgba(190,170,235,0.16)'
      ctx.fillRect(-ri, -Lpx + ro, ri * 2, ylAvg - (-Lpx + ro))
      const n = 16
      for (let i = 0; i < n; i += 1) {
        const px = Math.sin(i * 2.7 + clock * 2.2) * (ri - 0.7)
        const py = -Lpx + ro + 5 + ((i * 0.618 + clock * 0.11) % 1) * Math.max(4, ylAvg - (-Lpx + ro) - 8)
        ctx.beginPath()
        ctx.arc(px, py, 0.72, 0, Math.PI * 2)
        ctx.fillStyle = 'rgba(106,27,154,0.85)'
        ctx.fill()
      }
    }
    ctx.restore()
  }

  // 玻璃管壁与轮廓
  ctx.strokeStyle = '#5F8DA3'
  ctx.lineWidth = 1.1
  ctx.beginPath()
  ctx.moveTo(-ro, 0)
  ctx.lineTo(-ro, -Lpx + ro)
  ctx.arc(0, -Lpx + ro, ro, Math.PI, 0)
  ctx.lineTo(ro, 0)
  ctx.stroke()
  // 内壁线
  ctx.strokeStyle = 'rgba(110,149,171,0.55)'
  ctx.lineWidth = 0.55
  ctx.beginPath()
  ctx.moveTo(-ri, -2)
  ctx.lineTo(-ri, -Lpx + ro)
  ctx.moveTo(ri, -2)
  ctx.lineTo(ri, -Lpx + ro)
  ctx.stroke()
  // 竖向高光
  ctx.strokeStyle = 'rgba(255,255,255,0.72)'
  ctx.lineWidth = 1.1
  ctx.beginPath()
  ctx.moveTo(-ro + 0.9, -10)
  ctx.lineTo(-ro + 0.9, -Lpx + ro + 4)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'
  ctx.lineWidth = 0.6
  ctx.beginPath()
  ctx.moveTo(ro - 1.1, -14)
  ctx.lineTo(ro - 1.1, -Lpx + ro + 8)
  ctx.stroke()
  // 管口圆角
  ctx.strokeStyle = '#5F8DA3'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(-ro, 0)
  ctx.lineTo(ro, 0)
  ctx.stroke()

  // 管顶空腔文字（水平书写，世界坐标）
  const midEmptyLocal = (-Lpx + ro + ylAvg) / 2
  if (hasCol) {
    emptyWorldX = -midEmptyLocal * sinA
    emptyWorldY = mouthY + midEmptyLocal * cosA
  }
  const gapWorldPx = gapAxis
  if (hasCol && gapWorldPx > 24) {
    // 当前 ctx 已平移到管口并旋转 tilt：把世界坐标偏移换算回局部坐标，再反向旋转让文字保持水平（倾斜时标签仍贴着管顶空腔）
    const vx = emptyWorldX
    const vy = emptyWorldY - mouthY
    const lx = vx * cosA + vy * sinA
    const ly = -vx * sinA + vy * cosA
    ctx.save()
    ctx.translate(lx, ly)
    ctx.rotate(-tilt)
    if (leak) {
      txt(ctx, '空气', 0, -4.5, { color: '#6A1B9A', fs: 6.6, weight: 800, align: 'center' })
      if (gapWorldPx > 40) {
        txt(ctx, `${(gasPa / 1000).toFixed(0)} kPa`, 0, 4.6, { color: '#6A1B9A', fs: 5.8, weight: 700, align: 'center' })
      }
    } else {
      txt(ctx, '真空', 0, 0, { color: '#2F6FA8', fs: gapWorldPx > 56 ? 8.4 : 6.8, weight: 800, align: 'center' })
    }
    ctx.restore()
  }
  ctx.restore() // 退出玻璃管局部坐标
  } // end if (pt.tube)

  if (pt.tube && hl === 'tube') {
    ctx.save()
    ctx.strokeStyle = 'rgba(230,81,0,0.85)'
    ctx.lineWidth = 1.8
    ctx.setLineDash([5, 3])
    ctx.beginPath()
    ctx.moveTo(topX, topY)
    ctx.lineTo(topX + 13, topY)
    ctx.moveTo(topX, topY)
    ctx.lineTo(topX - 13, topY)
    ctx.stroke()
    ctx.restore()
  }

  /* ---- 刻度尺（槽右侧，0–100 cm） ---- */
  if (showRuler && pt.ruler) {
    const rx = TORR_RULER_X
    const rw = TORR_RULER_W
    rr(ctx, rx, TORR_RULER_TOP, rw, TORR_RULER_BOT - TORR_RULER_TOP, 1.2)
    ctx.fillStyle = '#FFFDF1'
    ctx.fill()
    ctx.strokeStyle = '#B7A582'
    ctx.lineWidth = 0.8
    ctx.stroke()
    txt(ctx, 'cm', rx + rw / 2, TORR_RULER_TOP - 5, { color: '#78909C', fs: 5.6, weight: 700, align: 'center' })
    for (let cm = 0; cm <= 100; cm += 5) {
      const y = -cm * TORR_PPC * 10
      if (y < TORR_RULER_TOP + 3) continue
      const major = cm % 10 === 0
      ctx.strokeStyle = '#37474F'
      ctx.lineWidth = major ? 0.85 : 0.5
      ctx.beginPath()
      ctx.moveTo(rx, y)
      ctx.lineTo(rx + (major ? 4.2 : 2.6), y)
      ctx.stroke()
      if (major && cm > 0) {
        txt(ctx, `${cm}`, rx + rw - 1.3, y, { color: '#37474F', fs: 5.1, weight: 700, align: 'right' })
      }
    }
    // 当前液面指针（红）
    if (hasCol && hPx > 2) {
      const py = -hPx
      ctx.strokeStyle = '#C62828'
      ctx.lineWidth = 1.1
      ctx.beginPath()
      ctx.moveTo(rx, py)
      ctx.lineTo(rx + rw, py)
      ctx.stroke()
      ctx.fillStyle = '#C62828'
      ctx.beginPath()
      ctx.moveTo(rx + 0.5, py)
      ctx.lineTo(rx + 5.2, py - 2.5)
      ctx.lineTo(rx + 5.2, py + 2.5)
      ctx.closePath()
      ctx.fill()
    }
    if (hl === 'ruler') {
      ctx.save()
      ctx.strokeStyle = 'rgba(230,81,0,0.85)'
      ctx.lineWidth = 1.8
      ctx.setLineDash([4, 3])
      ctx.strokeRect(rx - 3, TORR_RULER_TOP - 3, rw + 6, TORR_RULER_BOT - TORR_RULER_TOP + 6)
      ctx.restore()
    }
  }

  /* ---- 高度 h 标注（右侧竖直虚线）与斜长 L / 倾角 θ ---- */
  const bracketX = Math.max(60, topX + 11)
  if (showLabels && hasCol && hPx > 6) {
    ctx.save()
    // 液面水平参考线 → 右侧括号
    ctx.strokeStyle = 'rgba(198,40,40,0.45)'
    ctx.lineWidth = 0.7
    ctx.setLineDash([3, 2.5])
    ctx.beginPath()
    ctx.moveTo(0, -hPx)
    ctx.lineTo(bracketX, -hPx)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.strokeStyle = '#C62828'
    ctx.fillStyle = '#C62828'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(bracketX, 0)
    ctx.lineTo(bracketX, -hPx)
    ctx.stroke()
    // 上下横刻线 + 箭头
    ctx.beginPath()
    ctx.moveTo(bracketX - 4, 0)
    ctx.lineTo(bracketX + 4, 0)
    ctx.moveTo(bracketX - 4, -hPx)
    ctx.lineTo(bracketX + 4, -hPx)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(bracketX, -hPx)
    ctx.lineTo(bracketX - 3, -hPx + 7)
    ctx.lineTo(bracketX + 3, -hPx + 7)
    ctx.closePath()
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(bracketX, 0)
    ctx.lineTo(bracketX - 3, -7)
    ctx.lineTo(bracketX + 3, -7)
    ctx.closePath()
    ctx.fill()
    txt(ctx, 'h', bracketX + 5.5, -hPx / 2, { color: '#C62828', fs: 9.2, weight: 900, align: 'left' })
    ctx.restore()
  }
  if (showLabels && hasCol && pt.tube && tiltDeg > 1) {
    ctx.save()
    // 斜长 L（沿管轴的橙色虚线，从管口到水银面中心）
    const tSurfWorld = (hPx + mouthY) / cosA
    const endX = tSurfWorld * sinA
    const endY = mouthY - tSurfWorld * cosA
    ctx.strokeStyle = '#EF6C00'
    ctx.lineWidth = 1.2
    ctx.setLineDash([5, 3.4])
    ctx.beginPath()
    ctx.moveTo(0, mouthY)
    ctx.lineTo(endX, endY)
    ctx.stroke()
    ctx.setLineDash([])
    const mLx = endX / 2 - 6
    const mLy = mouthY - (mouthY - endY) / 2
    txt(ctx, 'L', mLx, mLy, { color: '#EF6C00', fs: 9.4, weight: 900, align: 'center' })
    // 倾角 θ
    ctx.strokeStyle = '#EF6C00'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.arc(0, mouthY, 17, -Math.PI / 2, -Math.PI / 2 + tilt)
    ctx.stroke()
    txt(ctx, `θ ${tiltDeg}°`, 12, mouthY - 26, { color: '#EF6C00', fs: 7.2, weight: 800, align: 'left' })
    ctx.restore()
  }
  if (hasCol && hl === 'mercury') {
    ctx.save()
    ctx.strokeStyle = 'rgba(230,81,0,0.85)'
    ctx.lineWidth = 1.6
    ctx.setLineDash([4, 3])
    ctx.strokeRect(-7, -hPx - 4, 14, hPx + 4)
    ctx.restore()
  }
  if (showMouthTag && pt.tube) {
    tagAt(ctx, 0, mouthY + 9, '管口没入液面', { bg: 'rgba(232,245,233,0.97)', stroke: '#81C784', color: '#1B5E20' })
  }

  ctx.restore()
  return { hPx, bracketX, topX, topY, mouthY, ylAvg, ri, ro, Lpx }
}

function tagAt(ctx, cx, cy, text, { bg = 'rgba(255,248,231,0.97)', stroke = '#E6C37A', color = '#8A5A00', fs = 8 } = {}) {
  ctx.save()
  ctx.font = `800 ${fs}px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif`
  const w = ctx.measureText(text).width + 14
  const h = fs + 9
  rr(ctx, cx - w / 2, cy - h / 2, w, h, h / 2)
  ctx.fillStyle = bg
  ctx.fill()
  ctx.strokeStyle = stroke
  ctx.lineWidth = 1
  ctx.stroke()
  txt(ctx, text, cx, cy + 0.4, { color, fs, weight: 800, align: 'center' })
  ctx.restore()
}

/* ==================== B 海拔与气压 ==================== */
export const ALT_BASE_Y = 168
export const ALT_TOP_Y = -150
export const ALT_SPAN_Y = ALT_BASE_Y - ALT_TOP_Y

/** 海拔 → 画布 y（0–9000 m 线性铺满） */
export function altToY(altM) {
  const k = Math.min(1, Math.max(0, altM / 9000))
  return ALT_BASE_Y - k * ALT_SPAN_Y
}

/** 天空背景（铺满 720×480 设计画布） */
export function drawAltSky(ctx) {
  ctx.save()
  const g = ctx.createLinearGradient(0, -240, 0, 240)
  g.addColorStop(0, '#BFE1F5')
  g.addColorStop(0.55, '#E3F1FA')
  g.addColorStop(1, '#F3F8F4')
  ctx.fillStyle = g
  ctx.fillRect(-360, -240, 720, 480)
  // 淡云
  ctx.fillStyle = 'rgba(255,255,255,0.66)'
  for (const [cx, cy, s] of [[-250, -170, 1], [90, -128, 0.8], [-90, -70, 0.6]]) {
    ctx.beginPath()
    ctx.ellipse(cx, cy, 34 * s, 9 * s, 0, 0, Math.PI * 2)
    ctx.ellipse(cx + 20 * s, cy - 6 * s, 22 * s, 8 * s, 0, 0, Math.PI * 2)
    ctx.ellipse(cx - 18 * s, cy - 4 * s, 18 * s, 7 * s, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

/**
 * 山体 + 海拔标尺 + 红旗标 + 水银气压计（直接画在 720×480 设计坐标里）
 * @param {CanvasRenderingContext2D} ctx
 * @param {{altM:number, clock?:number, showGauge?:boolean, showScale?:boolean, bump?:number}} o
 */
export function drawAltitudeScene(ctx, o = {}) {
  const { altM = 0, clock = 0, showGauge = true, showScale = true } = o
  const flagX = showScale ? -20 : -60
  ctx.save()

  /* ---- 远山（层次） ---- */
  ctx.fillStyle = '#C6D6DD'
  ctx.beginPath()
  ctx.moveTo(-30, ALT_BASE_Y)
  ctx.lineTo(30, altToY(5200))
  ctx.lineTo(82, altToY(3600))
  ctx.lineTo(130, altToY(6000))
  ctx.lineTo(205, ALT_BASE_Y)
  ctx.closePath()
  ctx.fill()

  /* ---- 主山体（0–9000 m 线性高度） ---- */
  const cx = 112
  const mG = ctx.createLinearGradient(cx, ALT_TOP_Y, cx, ALT_BASE_Y)
  mG.addColorStop(0, '#8FA3B1')
  mG.addColorStop(0.28, '#7C8C96')
  mG.addColorStop(0.62, '#8B7F6E')
  mG.addColorStop(1, '#A7906E')
  ctx.beginPath()
  ctx.moveTo(cx - 150, ALT_BASE_Y)
  ctx.bezierCurveTo(cx - 104, altToY(2300), cx - 66, altToY(3800), cx - 34, altToY(6200))
  ctx.quadraticCurveTo(cx - 14, altToY(8400), cx + 14, ALT_TOP_Y)
  ctx.quadraticCurveTo(cx + 34, altToY(8300), cx + 52, altToY(6600))
  ctx.bezierCurveTo(cx + 86, altToY(4200), cx + 118, altToY(2200), cx + 160, ALT_BASE_Y)
  ctx.closePath()
  ctx.fillStyle = mG
  ctx.fill()
  ctx.strokeStyle = 'rgba(70,90,105,0.55)'
  ctx.lineWidth = 1
  ctx.stroke()
  // 雪顶（≥ 6800 m 区域）
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(cx - 150, ALT_BASE_Y)
  ctx.bezierCurveTo(cx - 104, altToY(2300), cx - 66, altToY(3800), cx - 34, altToY(6200))
  ctx.quadraticCurveTo(cx - 14, altToY(8400), cx + 14, ALT_TOP_Y)
  ctx.quadraticCurveTo(cx + 34, altToY(8300), cx + 52, altToY(6600))
  ctx.bezierCurveTo(cx + 86, altToY(4200), cx + 118, altToY(2200), cx + 160, ALT_BASE_Y)
  ctx.closePath()
  ctx.clip()
  ctx.fillStyle = '#F7FAFC'
  ctx.beginPath()
  ctx.moveTo(cx - 80, altToY(6800))
  ctx.quadraticCurveTo(cx - 40, altToY(7100), cx - 26, altToY(7550))
  ctx.quadraticCurveTo(cx - 6, altToY(7200), cx + 12, altToY(7700))
  ctx.quadraticCurveTo(cx + 30, altToY(7250), cx + 60, altToY(7200))
  ctx.quadraticCurveTo(cx + 78, altToY(6900), cx + 96, altToY(6800))
  ctx.lineTo(cx + 96, altToY(9400))
  ctx.lineTo(cx - 80, altToY(9400))
  ctx.closePath()
  ctx.fill()
  // 背阴面
  ctx.fillStyle = 'rgba(120,145,165,0.22)'
  ctx.beginPath()
  ctx.moveTo(cx + 14, ALT_TOP_Y)
  ctx.quadraticCurveTo(cx + 34, altToY(8300), cx + 52, altToY(6600))
  ctx.bezierCurveTo(cx + 86, altToY(4200), cx + 118, altToY(2200), cx + 160, ALT_BASE_Y)
  ctx.lineTo(cx + 10, ALT_BASE_Y)
  ctx.quadraticCurveTo(cx + 20, altToY(3000), cx + 18, altToY(5000))
  ctx.closePath()
  ctx.fill()
  ctx.restore()
  // 地面
  ctx.fillStyle = '#8FAE7C'
  ctx.fillRect(-360, ALT_BASE_Y, 720, 12)
  ctx.fillStyle = 'rgba(60,90,60,0.25)'
  ctx.fillRect(-360, ALT_BASE_Y + 9, 720, 3)

  /* ---- 海拔标尺（山体左侧） ---- */
  if (showScale) {
    const sx = -32
    ctx.strokeStyle = 'rgba(55,71,79,0.6)'
    ctx.lineWidth = 1.1
    ctx.beginPath()
    ctx.moveTo(sx, altToY(0))
    ctx.lineTo(sx, altToY(9000))
    ctx.stroke()
    for (let a = 0; a <= 9000; a += 1000) {
      const y = altToY(a)
      const major = a % 3000 === 0
      ctx.strokeStyle = 'rgba(55,71,79,0.75)'
      ctx.lineWidth = major ? 1.3 : 0.8
      ctx.beginPath()
      ctx.moveTo(sx, y)
      ctx.lineTo(sx + (major ? 7 : 4), y)
      ctx.stroke()
      if (major) {
        txt(ctx, `${a}`, sx + 9, y, { color: '#37474F', fs: 7.8, weight: 800, align: 'left' })
      }
    }
    txt(ctx, '海拔/m', sx - 2, altToY(9000) - 8, { color: '#455A64', fs: 7.6, weight: 800, align: 'left' })
  }

  /* ---- 当前海拔：红旗标 + 水平虚线 ---- */
  const myY = altToY(altM)
  ctx.save()
  ctx.strokeStyle = 'rgba(198,40,40,0.42)'
  ctx.lineWidth = 1
  ctx.setLineDash([4, 3])
  ctx.beginPath()
  ctx.moveTo(flagX, myY)
  ctx.lineTo(cx + 165, myY)
  ctx.stroke()
  ctx.restore()
  ctx.save()
  const fx = flagX
  // 旗杆
  ctx.strokeStyle = '#6D4C41'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(fx, myY + 1)
  ctx.lineTo(fx, myY - 17)
  ctx.stroke()
  // 旗面（飘动）
  const wave = Math.sin(clock * 4) * 1.2
  ctx.fillStyle = '#D32F2F'
  ctx.beginPath()
  ctx.moveTo(fx, myY - 17)
  ctx.quadraticCurveTo(fx + 9, myY - 19 + wave, fx + 19, myY - 15.5)
  ctx.quadraticCurveTo(fx + 9, myY - 13 - wave, fx, myY - 10.5)
  ctx.closePath()
  ctx.fill()
  ctx.beginPath()
  ctx.arc(fx, myY + 1, 2.4, 0, Math.PI * 2)
  ctx.fillStyle = '#D32F2F'
  ctx.fill()
  ctx.restore()

  /* ---- 水银气压计（右侧） ---- */
  if (showGauge) {
    const gx = 262
    const boardX = 236
    const boardW = 76
    const top = ALT_TOP_Y - 16
    const bot = ALT_BASE_Y + 8
    // 挂板
    rr(ctx, boardX, top, boardW, bot - top, 8)
    ctx.fillStyle = 'rgba(255,255,255,0.93)'
    ctx.fill()
    ctx.strokeStyle = '#CBD8E2'
    ctx.lineWidth = 1.2
    ctx.stroke()
    txt(ctx, '水银气压计', gx + 2, top + 12, { color: '#37474F', fs: 8.6, weight: 800, align: 'center' })

    const bTop = ALT_TOP_Y + 2
    const bBot = ALT_BASE_Y
    const tubeR = 6.2
    // 玻璃管外轮廓
    rr(ctx, gx - tubeR, bTop, tubeR * 2, bBot - bTop, tubeR)
    ctx.fillStyle = 'rgba(240,248,252,0.92)'
    ctx.fill()
    ctx.strokeStyle = '#6E95AB'
    ctx.lineWidth = 1.2
    ctx.stroke()
    // 水银柱：高度 ∝ p
    const p = altitudePressurePa(altM)
    const ratio = Math.max(0, Math.min(1.06, p / 101325))
    const fillH = (bBot - bTop - 4) * ratio
    if (fillH > 1) {
      ctx.save()
      rr(ctx, gx - tubeR + 1.4, bTop + 2, tubeR * 2 - 2.8, bBot - bTop - 4, tubeR - 1.4)
      ctx.clip()
      const mg = ctx.createLinearGradient(gx - tubeR, 0, gx + tubeR, 0)
      mg.addColorStop(0, '#6C7882')
      mg.addColorStop(0.3, '#E8EDF0')
      mg.addColorStop(0.55, '#B2BCC4')
      mg.addColorStop(1, '#68747E')
      ctx.fillStyle = mg
      ctx.fillRect(gx - tubeR, bBot - 2 - fillH, tubeR * 2, fillH)
      ctx.fillStyle = 'rgba(255,255,255,0.9)'
      ctx.fillRect(gx - tubeR, bBot - 2 - fillH, tubeR * 2, 1.2)
      ctx.restore()
    }
    // 真空标注
    if (ratio < 0.93) {
      txt(ctx, '真空', gx, bTop + 16, { color: '#90A4AE', fs: 6.4, weight: 700, align: 'center' })
    }
    // 刻度（左侧，kPa）
    for (let k = 0; k <= 100; k += 20) {
      const y = bBot - 2 - (bBot - bTop - 4) * (k / 101.325)
      ctx.strokeStyle = 'rgba(55,71,79,0.7)'
      ctx.lineWidth = 0.8
      ctx.beginPath()
      ctx.moveTo(gx - tubeR - 1, y)
      ctx.lineTo(gx - tubeR - 5, y)
      ctx.stroke()
      txt(ctx, `${k}`, gx - tubeR - 6.5, y, { color: '#546E7A', fs: 6.2, weight: 700, align: 'right' })
    }
    txt(ctx, 'kPa', gx - tubeR - 6, bTop - 2 + 4, { color: '#78909C', fs: 6.2, weight: 700, align: 'right' })
    // 红色读数指针
    const py = bBot - 2 - fillH
    ctx.fillStyle = '#D32F2F'
    ctx.beginPath()
    ctx.moveTo(gx + tubeR + 1.2, py)
    ctx.lineTo(gx + tubeR + 7.2, py - 3)
    ctx.lineTo(gx + tubeR + 7.2, py + 3)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = 'rgba(211,47,47,0.55)'
    ctx.lineWidth = 0.8
    ctx.beginPath()
    ctx.moveTo(gx + tubeR + 6, py)
    ctx.lineTo(gx + tubeR + 15, py)
    ctx.stroke()
    // 底部 kPa / mmHg 读数签
    const kpa = p / 1000
    const mm = p / HG_PA_PER_MM
    tagAt(ctx, gx, bot - 22, `${kpa.toFixed(1)} kPa`, { bg: 'rgba(227,242,253,0.97)', stroke: '#90CAF9', color: '#0D47A1', fs: 8.4 })
    tagAt(ctx, gx, bot - 8.5, `${mm.toFixed(0)} mmHg`, { bg: 'rgba(255,248,231,0.97)', stroke: '#E6C37A', color: '#8A5A00', fs: 7.6 })
  }
  ctx.restore()
  return { cx, myY }
}

/**
 * 气压–海拔曲线（画在给定矩形内）
 * 返回绘图区 { x0, y0, x1, y1, px(alt), py(pa) }
 */
export function drawAltitudeCurve(ctx, x, y, w, h, curAltM = 0, title = '📉 大气压随海拔的变化（ISA 标准大气）') {
  const padL = 30
  const padR = 12
  const padT = 22
  const padB = 22
  const x0 = x + padL
  const x1 = x + w - padR
  const y0 = y + padT
  const y1 = y + h - padB
  const px = (m) => x0 + (Math.min(9000, Math.max(0, m)) / 9000) * (x1 - x0)
  const py = (pa) => y1 - (Math.min(105000, Math.max(0, pa)) / 105000) * (y1 - y0)
  ctx.save()
  txt(ctx, title, x + 10, y + 12, { color: '#263238', fs: 8.8, weight: 800 })
  // 网格
  ctx.strokeStyle = 'rgba(144,164,174,0.42)'
  ctx.lineWidth = 0.7
  ctx.setLineDash([2.6, 2.6])
  for (const k of [25, 50, 75, 100]) {
    ctx.beginPath()
    ctx.moveTo(x0, py(k * 1000))
    ctx.lineTo(x1, py(k * 1000))
    ctx.stroke()
    txt(ctx, `${k}`, x0 - 4, py(k * 1000), { color: '#78909C', fs: 6.4, weight: 700, align: 'right' })
  }
  for (const m of [3000, 6000]) {
    ctx.beginPath()
    ctx.moveTo(px(m), y0)
    ctx.lineTo(px(m), y1)
    ctx.stroke()
  }
  ctx.setLineDash([])
  // 坐标轴
  ctx.strokeStyle = '#78909C'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(x0, y0 - 2)
  ctx.lineTo(x0, y1)
  ctx.lineTo(x1 + 2, y1)
  ctx.stroke()
  txt(ctx, 'kPa', x0 - 4, y0 - 9, { color: '#78909C', fs: 6.4, weight: 700, align: 'right' })
  for (const m of [0, 3000, 6000, 9000]) {
    txt(ctx, `${m}`, px(m), y1 + 9, { color: '#546E7A', fs: 6.5, weight: 700, align: 'center' })
  }
  txt(ctx, '海拔/m', x1, y1 + 19, { color: '#78909C', fs: 6.4, weight: 700, align: 'right' })
  // 曲线
  ctx.strokeStyle = '#1565C0'
  ctx.lineWidth = 2.1
  ctx.beginPath()
  for (let m = 0; m <= 9000; m += 150) {
    const X = px(m)
    const Y = py(altitudePressurePa(m))
    if (m === 0) ctx.moveTo(X, Y)
    else ctx.lineTo(X, Y)
  }
  ctx.stroke()
  // 当前点
  const cx = px(curAltM)
  const cy = py(altitudePressurePa(curAltM))
  ctx.strokeStyle = 'rgba(211,47,47,0.5)'
  ctx.lineWidth = 1
  ctx.setLineDash([3, 2.5])
  ctx.beginPath()
  ctx.moveTo(cx, cy)
  ctx.lineTo(cx, y1)
  ctx.moveTo(cx, cy)
  ctx.lineTo(x0, cy)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.beginPath()
  ctx.arc(cx, cy, 4.2, 0, Math.PI * 2)
  ctx.fillStyle = '#D32F2F'
  ctx.fill()
  ctx.strokeStyle = '#fff'
  ctx.lineWidth = 1.1
  ctx.stroke()
  ctx.restore()
  return { x0, y0, x1, y1, px, py }
}

/* ==================== C 马德堡半球 ==================== */
export const MAG_PPC = 3.2 // px/cm

function drawHalfBowl(ctx, R, side, sep) {
  // side: -1 左半球 / +1 右半球；sep: 两半球各向外平移的 px
  ctx.save()
  ctx.translate(side * sep, 0)
  ctx.beginPath()
  if (side < 0) ctx.arc(0, 0, R, Math.PI / 2, Math.PI * 1.5)
  else ctx.arc(0, 0, R, -Math.PI / 2, Math.PI / 2)
  ctx.closePath()
  const g = ctx.createRadialGradient(-R * 0.34, -R * 0.36, R * 0.12, 0, 0, R * 1.15)
  g.addColorStop(0, '#F6CC97')
  g.addColorStop(0.3, '#DD9550')
  g.addColorStop(0.62, '#B56A31')
  g.addColorStop(0.86, '#7E441D')
  g.addColorStop(1, '#5C2E12')
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#4E250D'
  ctx.lineWidth = 1.8
  ctx.stroke()
  // 内壁暗面（分开时露出的碗口）
  if (sep > 1) {
    ctx.beginPath()
    if (side < 0) ctx.ellipse(0, 0, Math.max(3, R * 0.18), R * 0.93, 0, 0, Math.PI * 2)
    else ctx.ellipse(0, 0, Math.max(3, R * 0.18), R * 0.93, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(52,30,16,0.82)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(246,204,151,0.65)'
    ctx.lineWidth = 1.5
    ctx.stroke()
  }
  // 球面高光
  ctx.strokeStyle = 'rgba(255,255,255,0.6)'
  ctx.lineWidth = 2.4
  ctx.lineCap = 'round'
  ctx.beginPath()
  if (side < 0) ctx.arc(-R * 0.08, 0, R * 0.8, Math.PI * 1.12, Math.PI * 1.42)
  else ctx.arc(R * 0.08, 0, R * 0.8, -Math.PI * 0.42, -Math.PI * 0.12)
  ctx.stroke()
  ctx.restore()
}

function drawLug(ctx, R, side, sep) {
  ctx.save()
  ctx.translate(side * (R + sep), 0)
  ctx.strokeStyle = '#7A4A20'
  ctx.lineWidth = 3.2
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(side * 6, 0)
  ctx.stroke()
  ctx.strokeStyle = '#C98B4A'
  ctx.lineWidth = 2.4
  ctx.beginPath()
  ctx.arc(side * 10.5, 0, 5.2, 0, Math.PI * 2)
  ctx.stroke()
  ctx.strokeStyle = '#5C2E12'
  ctx.lineWidth = 0.8
  ctx.beginPath()
  ctx.arc(side * 10.5, 0, 5.2, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()
}

/**
 * 马德堡半球（(cx, cy) 为球心，局部坐标居中）
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} o
 *   rCm       半球半径（cm）
 *   sepPx     两半球分开的距离（各向外，px）
 *   showAir   true 画球内空气分子（数量 ∝ 球内气压）
 *   airFrac   球内空气比例（0..1，真空=0）
 *   vacuum    true 显示「真空」字样
 *   cutaway   true 透视剖面（Tab1 抽气演示）
 *   clock
 *   pressureArrows  是否画外部大气压箭头
 *   hl        'left'|'right'|'seal'|'pump' 高亮（装配/认器材）
 *   pullFx    {kn, need, dirFx}  主动画拉力箭头（由调用方决定位置，rig 只画短箭头）
 */
export function drawMagdeburg(ctx, o = {}) {
  const {
    rCm = 20, sepPx = 0, showAir = false, airFrac = 0, vacuum = false,
    cutaway = false, clock = 0, pressureArrows = true, hl = null, parts = null,
  } = o
  const pm = { left: true, right: true, seal: true, ...(parts || {}) }
  const R = rCm * MAG_PPC
  const separated = sepPx > 0.5
  ctx.save()

  // 地面投影
  ctx.fillStyle = 'rgba(60,80,95,0.13)'
  ctx.beginPath()
  ctx.ellipse(0, R + 24, R * 1.15 + sepPx, 7, 0, 0, Math.PI * 2)
  ctx.fill()

  // 外部大气压箭头（从四面八方指向球心）
  if (pressureArrows && pm.left && pm.right) {
    drawRadialArrows(ctx, 0, 0, R, {
      outer: 34, inner: 9, len: 18, count: 14,
      skip: [0, 180],
      inColor: 'rgba(21,101,192,0.72)',
    })
  }

  // 两半球
  if (pm.left) drawHalfBowl(ctx, R, -1, sepPx)
  if (pm.right) drawHalfBowl(ctx, R, 1, sepPx)

  // 合拢时：中缝法兰 + 橡胶密封圈 + 铆钉；分开时法兰随半球移动
  if (!separated && pm.left && pm.right && pm.seal) {
    // 橡胶密封圈
    ctx.save()
    ctx.strokeStyle = '#2F3437'
    ctx.lineWidth = Math.max(3.4, R * 0.055)
    ctx.beginPath()
    ctx.ellipse(0, 0, Math.max(4.5, R * 0.085), R - 1.5, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
    // 法兰亮边
    ctx.save()
    ctx.strokeStyle = 'rgba(255,224,178,0.62)'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.ellipse(0, 0, Math.max(6.5, R * 0.115), R - 1, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
    // 铆钉
    for (let i = 1; i <= 7; i += 1) {
      const yy = -R + (i / 8) * 2 * R
      const xx = Math.sqrt(Math.max(0, 1 - (yy / R) ** 2)) * Math.max(4.5, R * 0.07)
      for (const s of [-1, 1]) {
        ctx.beginPath()
        ctx.arc(s * xx, yy, 1.4, 0, Math.PI * 2)
        ctx.fillStyle = 'rgba(255,236,200,0.85)'
        ctx.fill()
      }
    }
    // 气阀（右半球偏上）
    ctx.save()
    ctx.translate(R * 0.58, -R * 0.62)
    ctx.rotate(Math.PI / 4)
    ctx.fillStyle = '#B08A3E'
    rr(ctx, -5, -8, 10, 16, 2)
    ctx.fill()
    ctx.strokeStyle = '#6B4E19'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.fillStyle = '#8A6A2A'
    rr(ctx, -7, -11, 14, 5, 1.5)
    ctx.fill()
    ctx.restore()
    if (hl === 'seal') {
      ctx.save()
      ctx.strokeStyle = 'rgba(230,81,0,0.9)'
      ctx.lineWidth = 2
      ctx.setLineDash([5, 3])
      ctx.beginPath()
      ctx.ellipse(0, 0, Math.max(8, R * 0.13) + 3, R + 4, 0, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
    }
  }

  // 拉环
  if (pm.left) drawLug(ctx, R, -1, sepPx)
  if (pm.right) drawLug(ctx, R, 1, sepPx)

  const both = pm.left && pm.right
  // 透视剖面：内部空气 / 真空
  if (cutaway && both) {
    ctx.save()
    ctx.beginPath()
    ctx.arc(0, 0, R - 5, 0, Math.PI * 2)
    ctx.clip()
    ctx.fillStyle = vacuum ? 'rgba(30,44,58,0.3)' : 'rgba(30,44,58,0.16)'
    ctx.fillRect(-R, -R, 2 * R, 2 * R)
    ctx.restore()
  }
  if (both && showAir && airFrac > 0.01) {
    const n = Math.round(4 + airFrac * 22)
    ctx.save()
    ctx.beginPath()
    ctx.arc(0, 0, R - 7, 0, Math.PI * 2)
    ctx.clip()
    for (let i = 0; i < n; i += 1) {
      const a = i * 2.399 + clock * (0.5 + (i % 3) * 0.22) * (i % 2 ? 1 : -1)
      const rr0 = ((i * 0.618 + 0.13) % 1) * (R - 14)
      const x = Math.cos(a) * rr0
      const y = Math.sin(a) * rr0
      ctx.beginPath()
      ctx.arc(x, y, 2.1, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(106,27,154,0.78)'
      ctx.fill()
    }
    ctx.restore()
  }
  if (both && vacuum) {
    txt(ctx, '真空', 0, -R * 0.06, { color: '#E8F1F8', fs: Math.max(10, Math.min(17, R * 0.2)), weight: 900, align: 'center' })
    txt(ctx, 'p内 ≈ 0', 0, R * 0.2, { color: '#DCEAF5', fs: Math.max(7.5, Math.min(11, R * 0.13)), weight: 700, align: 'center' })
  }

  if (hl === 'left' || hl === 'right') {
    const s = hl === 'left' ? -1 : 1
    ctx.save()
    ctx.strokeStyle = 'rgba(230,81,0,0.9)'
    ctx.lineWidth = 2.2
    ctx.setLineDash([6, 4])
    ctx.beginPath()
    if (s < 0) ctx.arc(0, 0, R + 6, Math.PI * 0.52, Math.PI * 1.48)
    else ctx.arc(0, 0, R + 6, -Math.PI * 0.48, Math.PI * 0.48)
    ctx.stroke()
    ctx.restore()
  }
  ctx.restore()
  return { R }
}

/** 抽气筒 + 软管（放在球右侧），(hookX, hookY) 是气阀口的世界坐标 */
export function drawMagPump(ctx, hookX, hookY, o = {}) {
  const { pump = 0, hl = null, clock = 0 } = o
  // pump: 0..1 抽气进度（活塞杆往复）
  ctx.save()
  // 软管：从气阀口 → 向下弯 → 抽气筒进气嘴（端点伸入阀口与筒嘴内，不留断点）
  const px = hookX + 46
  const py = hookY + 54
  const stroke = (color, lw) => {
    ctx.strokeStyle = color
    ctx.lineWidth = lw
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(hookX - 4, hookY - 3)
    ctx.bezierCurveTo(hookX + 18, hookY - 6, px - 22, py - 34, px - 6, py - 16)
    ctx.stroke()
  }
  stroke('#3B4A55', 7.4)
  stroke('#708591', 5.2)
  stroke('rgba(255,255,255,0.28)', 1.4)

  // 抽气筒（玻璃筒 + 活塞 + 拉杆 + 手柄）
  const cx = px
  const cy = py
  const cw = 30
  const ch = 46
  ctx.save()
  ctx.translate(cx, cy)
  // 筒身玻璃
  rr(ctx, -cw / 2, -ch / 2, cw, ch, 5)
  ctx.fillStyle = 'rgba(214,236,246,0.55)'
  ctx.fill()
  ctx.strokeStyle = '#5F8DA3'
  ctx.lineWidth = 1.6
  ctx.stroke()
  // 高光
  ctx.fillStyle = 'rgba(255,255,255,0.55)'
  rr(ctx, -cw / 2 + 3.5, -ch / 2 + 5, 3, ch - 10, 1.5)
  ctx.fill()
  // 活塞（随 pump 往复）
  const osc = pump > 0 ? Math.sin(clock * 16) * 7 : 0
  const pTop = -ch / 2 + 6 + (ch - 20) * 0.5 - osc - 4
  rr(ctx, -cw / 2 + 3.5, pTop, cw - 7, 6, 2)
  ctx.fillStyle = '#90A4AE'
  ctx.fill()
  ctx.strokeStyle = '#546E7A'
  ctx.lineWidth = 1
  ctx.stroke()
  // 拉杆
  ctx.fillStyle = '#78909C'
  ctx.fillRect(-2.2, pTop - 20, 4.4, 20)
  // 手柄 T 形
  rr(ctx, -11, pTop - 25, 22, 6, 3)
  ctx.fillStyle = '#546E7A'
  ctx.fill()
  // 底座
  rr(ctx, -cw / 2 - 4, ch / 2 - 1, cw + 8, 7, 2)
  ctx.fillStyle = '#B0BEC5'
  ctx.fill()
  ctx.strokeStyle = '#607D8B'
  ctx.lineWidth = 1
  ctx.stroke()
  txt(ctx, '抽气筒', 0, ch / 2 + 16, { color: '#455A64', fs: 7.6, weight: 800, align: 'center' })
  ctx.restore()
  if (hl === 'pump') {
    ctx.save()
    ctx.strokeStyle = 'rgba(230,81,0,0.9)'
    ctx.lineWidth = 2
    ctx.setLineDash([5, 3])
    rr(ctx, cx - cw / 2 - 8, cy - ch / 2 - 34, cw + 16, ch + 52, 8)
    ctx.stroke()
    ctx.restore()
  }
  ctx.restore()
}

/** 简化马匹剪影：(x, y) 为蹄底中心，dir = +1 朝右 / -1 朝左，s 缩放（1 ≈ 30 px 长） */
export function drawHorse(ctx, x, y, dir, s = 1, color = '#8D5B34', mane = '#5B3A1F') {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(dir * s, s)
  // 腿（4 条，前后错开）
  ctx.fillStyle = mane
  const legs = [[-9, -11, -11.5, 0], [-6.5, -11, -5.6, 0], [6, -11, 5.2, 0], [8.6, -11, 10.6, 0]]
  for (const [x1, y1, x2, y2] of legs) {
    ctx.beginPath()
    ctx.moveTo(x1 - 1.1, y1)
    ctx.lineTo(x2 - 0.7, y2)
    ctx.lineTo(x2 + 1.1, y2)
    ctx.lineTo(x1 + 1.2, y1)
    ctx.closePath()
    ctx.fill()
  }
  // 尾巴
  ctx.strokeStyle = mane
  ctx.lineWidth = 2
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(-11, -17)
  ctx.quadraticCurveTo(-16, -15, -15.5, -8)
  ctx.stroke()
  // 身体
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.ellipse(0, -15.5, 11.5, 6.3, 0, 0, Math.PI * 2)
  ctx.fill()
  // 颈 + 头
  ctx.beginPath()
  ctx.moveTo(6.5, -18.5)
  ctx.quadraticCurveTo(11, -25, 14.5, -29)
  ctx.lineTo(18.5, -28)
  ctx.quadraticCurveTo(19, -25.6, 16.2, -24.4)
  ctx.lineTo(16.2, -22.6)
  ctx.quadraticCurveTo(12, -17, 10.5, -12.5)
  ctx.closePath()
  ctx.fill()
  // 耳朵
  ctx.beginPath()
  ctx.moveTo(14.2, -29.2)
  ctx.lineTo(15.2, -32.4)
  ctx.lineTo(16.6, -29)
  ctx.closePath()
  ctx.fill()
  // 鬃毛
  ctx.strokeStyle = mane
  ctx.lineWidth = 1.8
  ctx.beginPath()
  ctx.moveTo(8.4, -21.5)
  ctx.quadraticCurveTo(12, -27, 14.6, -29.4)
  ctx.stroke()
  // 挽具（红）
  ctx.strokeStyle = '#C62828'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(10.6, -21.5)
  ctx.lineTo(7.5, -12)
  ctx.stroke()
  ctx.restore()
}

/**
 * 1654 年马德堡历史场景（草滩 + 16 匹马 + 铜半球）
 * 直接画在 720×480 设计坐标：球心 (0, 6)，草地基线 y = 96
 */
export function drawMagHistory(ctx, o = {}) {
  const { clock = 0, pull = 0, showAll = true } = o
  const groundY = 104
  const cy = 6
  ctx.save()
  // 天空暖色
  const sky = ctx.createLinearGradient(0, -240, 0, groundY)
  sky.addColorStop(0, '#F6E7C8')
  sky.addColorStop(0.6, '#FBEFD6')
  sky.addColorStop(1, '#F0E0BE')
  ctx.fillStyle = sky
  ctx.fillRect(-360, -240, 720, groundY + 240)
  // 远山
  ctx.fillStyle = 'rgba(176,160,128,0.42)'
  ctx.beginPath()
  ctx.moveTo(-360, groundY)
  ctx.quadraticCurveTo(-220, groundY - 46, -80, groundY - 8)
  ctx.quadraticCurveTo(60, groundY - 40, 190, groundY - 10)
  ctx.quadraticCurveTo(300, groundY - 44, 360, groundY - 16)
  ctx.lineTo(360, groundY)
  ctx.closePath()
  ctx.fill()
  // 草地
  const gg = ctx.createLinearGradient(0, groundY, 0, 240)
  gg.addColorStop(0, '#C8B078')
  gg.addColorStop(0.35, '#B89C66')
  gg.addColorStop(1, '#9C8252')
  ctx.fillStyle = gg
  ctx.fillRect(-360, groundY, 720, 240 - groundY)
  ctx.fillStyle = 'rgba(90,120,60,0.28)'
  ctx.fillRect(-360, groundY, 720, 8)
  // 草地小簇
  ctx.strokeStyle = 'rgba(92,112,58,0.5)'
  ctx.lineWidth = 1
  for (let i = 0; i < 26; i += 1) {
    const gx = -340 + i * 27 + Math.sin(i * 1.7) * 5
    ctx.beginPath()
    ctx.moveTo(gx, groundY + 4)
    ctx.lineTo(gx - 1.6, groundY - 2)
    ctx.moveTo(gx, groundY + 4)
    ctx.lineTo(gx + 1.8, groundY - 1)
    ctx.stroke()
  }

  // 中央铜半球（历史口径 Ø35.5 cm → R = 17.75 cm）
  const Rh = (MAG_HIST_D_CM / 2) * MAG_PPC
  ctx.save()
  ctx.translate(0, cy)
  ctx.fillStyle = 'rgba(60,50,30,0.2)'
  ctx.beginPath()
  ctx.ellipse(0, Rh + 10, Rh * 1.3, 5, 0, 0, Math.PI * 2)
  ctx.fill()
  drawHalfBowl(ctx, Rh, -1, 0)
  drawHalfBowl(ctx, Rh, 1, 0)
  ctx.strokeStyle = '#2F3437'
  ctx.lineWidth = 2.6
  ctx.beginPath()
  ctx.ellipse(0, 0, 5, Rh - 1, 0, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()

  // 拉绳 + 16 匹马（每边 8 匹：2 行 × 4 列）
  if (showAll) {
    const ropeY = [cy - 17, cy + 17]
    for (const side of [-1, 1]) {
      for (let row = 0; row < 2; row += 1) {
        const yBase = groundY + 12 + row * 40 // 蹄底基线（近排更低）
        const yBody = yBase - 16
        const xs = [0, 1, 2, 3].map((i) => side * (Rh + 48 + i * 36 + row * 10))
        // 挽绳：从拉环 → 穿过每匹马的挽具
        ctx.strokeStyle = '#7A5A36'
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.moveTo(side * (Rh + 14), cy + (row ? 3 : -3))
        ctx.quadraticCurveTo(side * (Rh + 30), ropeY[row] * 0.2 + cy + (row ? 6 : -6), xs[0], yBase - 20)
        ctx.stroke()
        // 横杆（挽具）
        ctx.beginPath()
        ctx.moveTo(xs[0], yBody)
        ctx.lineTo(xs[3] + side * 8, yBody)
        ctx.stroke()
        for (let i = 0; i < 4; i += 1) {
          const hx = xs[i]
          // 马身下的阴影
          ctx.fillStyle = 'rgba(70,55,30,0.18)'
          ctx.beginPath()
          ctx.ellipse(hx, yBase + 1.5, 15, 3, 0, 0, Math.PI * 2)
          ctx.fill()
          drawHorse(ctx, hx, yBase, side, 1.06, row ? '#7E5230' : '#96643A', '#553620')
          // 缓动：向后仰（拉紧）
          void pull
        }
        // 骑手/指挥小旗（仅外侧）
        if (row === 0) {
          const fx = side * (Rh + 48 + 3 * 36 + 34)
          ctx.strokeStyle = '#6D4C41'
          ctx.lineWidth = 1.5
          ctx.beginPath()
          ctx.moveTo(fx, yBase)
          ctx.lineTo(fx, yBase - 34)
          ctx.stroke()
          ctx.fillStyle = side < 0 ? '#1565C0' : '#C62828'
          ctx.beginPath()
          ctx.moveTo(fx, yBase - 34)
          ctx.lineTo(fx + side * 13, yBase - 29 + Math.sin(clock * 3 + side) * 1.2)
          ctx.lineTo(fx, yBase - 24)
          ctx.closePath()
          ctx.fill()
        }
      }
    }
  }
  // 尘烟（拉拽时）
  ctx.fillStyle = 'rgba(255,255,255,0.35)'
  for (let i = 0; i < 6; i += 1) {
    const dx = (i % 2 ? 1 : -1) * (130 + i * 26)
    const dy = groundY + 22 + (i % 3) * 9 + Math.sin(clock * 2 + i) * 1.5
    ctx.beginPath()
    ctx.ellipse(dx, dy, 14 - i, 5, 0, 0, Math.PI, true)
    ctx.fill()
  }
  ctx.restore()
}