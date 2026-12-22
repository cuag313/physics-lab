/**
 * keplerRig.js — 「开普勒三大定律」共享写实画法
 *   Tab1 暗场（深空：渐变夜空 + 星点 + 太阳光晕）与 Tab2 亮色（浅蓝灰网格）共用。
 *
 * 设计坐标：基准 700×500（与 circularMotionRig / galileoRig 同源），实际按 min(h/500, w/700) 缩放。
 * 坐标约定：画布模型坐标 = 太阳在原点、+x 指向近日点、+y 数学向上；
 *          屏幕坐标 sx = sunX + x·pp，sy = sunY − y·pp（E 增大 → 屏幕上逆时针）。
 * 几何 1:1：Tab1 ①② 演示椭圆 a = 1.00 AU、e = 0.60 → KP_PP_DEMO = 150 px/AU（a = 150 px、b = 120 px、c = 90 px）；
 *          Tab1 ③ 四颗内行星同屏 KP_PP_INNER = 100 px/AU（同一比例尺，真实 a、e）；
 *          Tab2 ③ 单颗行星各自放大到 a = KP_PP_ONE = 132 px（画布标注当前 1 AU = xx px）。
 */
import { rr, txt, FONT, MONO } from './densityRig.js'
import { orbitPos, PLANETS, DEMO_A, DEMO_E, TWO_PI } from './keplerModel.js'

export const KP_PANEL_W = 300
export const KP_PP_DEMO = 150 // px / AU（Tab1 ①②：a = 1.00 AU → 150 px）
export const KP_PP_INNER = 100 // px / AU（Tab1 ③：4 颗内行星真实比例）
export const KP_PP_ONE = 132 // px（Tab2 ③ 单颗行星放大后的半长轴）
export const KP_INNER = ['mercury', 'venus', 'earth', 'mars']
export const KP_SECTORS = ['#FF8A65', '#FFD54F', '#AED581', '#4DD0E1', '#7986CB', '#BA68C8', '#F06292', '#90A4AE']

export const KP_COL = {
  sun: '#FFD54F', sunHi: '#FFF6C9', sunLo: '#F9A825',
  orbitDark: 'rgba(140,190,255,0.55)', orbitLite: 'rgba(70,110,160,0.55)',
  r1: '#FFB74D', r2: '#4DD0E1', aSeg: '#FFD54F',
  planet: '#3F8FD4', planetHi: '#9CCBF2', planetLo: '#1B5E8C',
  ink: '#263238', orange: '#E65100', green: '#2E7D32', blue: '#1565C0', purple: '#6A1B9A',
}

export function keplerLayout(w, h) {
  const k = Math.min(h / 500, w / 700) || 1
  const W = w / k
  const H = h / k
  return { k, W, H, left: -W / 2, right: W / 2, top: -H / 2, bottom: H / 2 }
}

/** 舞台几何：右侧读数栏（300 px）+ 左侧深空 / 亮场舞台 */
export function kpGeom(L, { panel = true, panelW = KP_PANEL_W } = {}) {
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

/* ================================================================== */
/* 背景                                                                */
/* ================================================================== */
function lcg(seed) {
  let s = seed >>> 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
}

export function drawKpDarkSpace(ctx, L) {
  ctx.save()
  const g = ctx.createLinearGradient(0, L.top, 0, L.bottom)
  g.addColorStop(0, '#070D1A'); g.addColorStop(0.55, '#0E1A2E'); g.addColorStop(1, '#0A1322')
  ctx.fillStyle = g; ctx.fillRect(L.left, L.top, L.W, L.H)
  // 斜向星带
  const bg = ctx.createLinearGradient(L.left, L.bottom, L.right, L.top)
  bg.addColorStop(0, 'rgba(80,120,200,0)'); bg.addColorStop(0.5, 'rgba(120,150,230,0.10)'); bg.addColorStop(1, 'rgba(80,120,200,0)')
  ctx.fillStyle = bg
  ctx.beginPath(); ctx.moveTo(L.left, L.bottom * 0.1); ctx.lineTo(L.right, L.top * 1.1); ctx.lineTo(L.right, L.top * 0.55); ctx.lineTo(L.left, L.bottom - 40); ctx.closePath(); ctx.fill()
  // 星点（确定性）
  const rnd = lcg(20261222)
  ctx.fillStyle = '#FFFFFF'
  for (let i = 0; i < 180; i += 1) {
    const x = L.left + rnd() * L.W
    const y = L.top + rnd() * L.H
    const r = 0.35 + rnd() * 0.95
    ctx.globalAlpha = 0.25 + rnd() * 0.6
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
  }
  ctx.globalAlpha = 1
  ctx.restore()
}

export function drawKpLightSpace(ctx, L) {
  const g = ctx.createLinearGradient(0, L.top, 0, L.bottom)
  g.addColorStop(0, '#F3F7FB'); g.addColorStop(0.55, '#E6EEF6'); g.addColorStop(1, '#D8E4F0')
  ctx.fillStyle = g; ctx.fillRect(L.left, L.top, L.W, L.H)
  ctx.save()
  ctx.strokeStyle = 'rgba(120,150,180,0.10)'; ctx.lineWidth = 0.8
  for (let x = L.left + 40; x < L.right; x += 40) { ctx.beginPath(); ctx.moveTo(x, L.top); ctx.lineTo(x, L.bottom); ctx.stroke() }
  for (let y = L.top + 40; y < L.bottom; y += 40) { ctx.beginPath(); ctx.moveTo(L.left, y); ctx.lineTo(L.right, y); ctx.stroke() }
  ctx.restore()
}

/* ================================================================== */
/* 小工具：箭头 / ghost 框                                              */
/* ================================================================== */
export function drawKpArrow(ctx, x0, y0, x1, y1, col, lw = 2, head = 7.5) {
  const dx = x1 - x0
  const dy = y1 - y0
  const len = Math.hypot(dx, dy)
  if (len < 2) return
  const ux = dx / len
  const uy = dy / len
  const hl = Math.min(head, len * 0.62)
  const bx = x1 - ux * hl
  const by = y1 - uy * hl
  ctx.save()
  ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(bx, by); ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(bx - uy * hl * 0.42, by + ux * hl * 0.42)
  ctx.lineTo(bx + uy * hl * 0.42, by - ux * hl * 0.42)
  ctx.closePath(); ctx.fill()
  ctx.restore()
}

export function drawKpGhost(ctx, box, label, clock = 0) {
  const dash = (clock * 16) % 14
  ctx.save()
  ctx.setLineDash([6, 5])
  ctx.lineDashOffset = -dash
  ctx.fillStyle = 'rgba(255,193,7,0.10)'
  rr(ctx, box.x, box.y, box.w, box.h, 10); ctx.fill()
  ctx.strokeStyle = '#FFB300'; ctx.lineWidth = 2
  rr(ctx, box.x, box.y, box.w, box.h, 10); ctx.stroke()
  ctx.restore()
  if (label) {
    ctx.save()
    ctx.font = `800 8.6px ${FONT}`
    const tw = ctx.measureText(label).width + 14
    const lx = box.x + box.w / 2 - tw / 2
    const ly = box.y - 9
    rr(ctx, lx, ly, tw, 17, 8.5)
    ctx.fillStyle = 'rgba(255,248,225,0.97)'; ctx.fill()
    ctx.strokeStyle = '#FFB300'; ctx.lineWidth = 1; ctx.stroke()
    ctx.restore()
    txt(ctx, label, lx + tw / 2, ly + 8.8, { color: '#8A5A00', fs: 8.6, weight: 800, align: 'center' })
  }
}

/* ================================================================== */
/* 天体                                                                */
/* ================================================================== */
export function drawSun(ctx, x, y, r, { dark = true, glow = 3.4 } = {}) {
  ctx.save()
  const gg = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * glow)
  gg.addColorStop(0, dark ? 'rgba(255,213,79,0.55)' : 'rgba(255,193,7,0.42)')
  gg.addColorStop(0.45, dark ? 'rgba(255,167,38,0.20)' : 'rgba(255,193,7,0.14)')
  gg.addColorStop(1, 'rgba(255,183,77,0)')
  ctx.fillStyle = gg
  ctx.beginPath(); ctx.arc(x, y, r * glow, 0, Math.PI * 2); ctx.fill()
  const g = ctx.createRadialGradient(x - r * 0.32, y - r * 0.34, r * 0.1, x, y, r)
  g.addColorStop(0, '#FFFDE7'); g.addColorStop(0.4, '#FFE082'); g.addColorStop(0.8, '#FFB300'); g.addColorStop(1, '#F57F17')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
}

export function drawKpPlanet(ctx, x, y, r, color, lite, { dark = true, ring = null, alpha = 1 } = {}) {
  ctx.save()
  ctx.globalAlpha = alpha
  if (dark) {
    const gg = ctx.createRadialGradient(x, y, r * 0.5, x, y, r * 2.6)
    gg.addColorStop(0, 'rgba(140,200,255,0.28)'); gg.addColorStop(1, 'rgba(140,200,255,0)')
    ctx.fillStyle = gg
    ctx.beginPath(); ctx.arc(x, y, r * 2.6, 0, Math.PI * 2); ctx.fill()
  }
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.38, r * 0.12, x, y, r * 1.05)
  g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.22, lite || color); g.addColorStop(0.72, color); g.addColorStop(1, 'rgba(10,20,35,0.92)')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.85)'; ctx.lineWidth = 0.9; ctx.stroke()
  if (ring) {
    ctx.strokeStyle = ring; ctx.lineWidth = Math.max(1.2, r * 0.28)
    ctx.beginPath(); ctx.ellipse(x, y, r * 1.75, r * 0.58, -0.32, 0, Math.PI * 2); ctx.stroke()
  }
  ctx.restore()
}

/* ================================================================== */
/* 轨道几何（屏幕坐标）                                                  */
/* ================================================================== */
/** 模型点 → 屏幕 */
export function kpScreen(sunX, sunY, pp, p) {
  return { x: sunX + p.x * pp, y: sunY - p.y * pp }
}

/** 轨道路径（E 参数化，从 0 到 2π 采样 steps 段） */
export function traceOrbit(ctx, sunX, sunY, pp, a, e, steps = 96) {
  const b = a * Math.sqrt(1 - e * e)
  for (let i = 0; i <= steps; i += 1) {
    const E = (i / steps) * TWO_PI
    const sx = sunX + (a * Math.cos(E) - a * e) * pp
    const sy = sunY - b * Math.sin(E) * pp
    if (i === 0) ctx.moveTo(sx, sy)
    else ctx.lineTo(sx, sy)
  }
  ctx.closePath()
}

export function drawOrbit(ctx, sunX, sunY, pp, a, e, { dark = true, color = null, lw = 1.5, dash = null, alpha = 1 } = {}) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.strokeStyle = color || (dark ? KP_COL.orbitDark : KP_COL.orbitLite)
  ctx.lineWidth = lw
  if (dash) ctx.setLineDash(dash)
  ctx.beginPath()
  traceOrbit(ctx, sunX, sunY, pp, a, e)
  ctx.stroke()
  ctx.restore()
}

/** 扇形：从 M0 扫到 M1（太阳在 sunX,sunY） */
export function drawSector(ctx, sunX, sunY, pp, a, e, M0, M1, fill, { stroke = null, steps = 36, alpha = 1, dark = true } = {}) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.beginPath()
  ctx.moveTo(sunX, sunY)
  for (let i = 0; i <= steps; i += 1) {
    const M = M0 + ((M1 - M0) * i) / steps
    const p = orbitPos(a, e, M)
    const s = kpScreen(sunX, sunY, pp, p)
    ctx.lineTo(s.x, s.y)
  }
  ctx.closePath()
  ctx.fillStyle = fill
  ctx.fill()
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = dark ? 0.8 : 0.7
    ctx.stroke()
  }
  ctx.restore()
}

/** 等时刻度点：M = k·2π/n 的轨道位置（n 个） */
export function kpTickMarks(n) {
  const out = []
  for (let k = 0; k < n; k += 1) out.push((k * TWO_PI) / n)
  return out
}

/* ================================================================== */
/* 图表：过原点直线 + 数据点（a³–T² 图 / 扇区面积柱状图通用坐标轴）         */
/* ================================================================== */
/**
 * pts: [{ x, y, shown, label, color, labelDx, labelDy }]；xMax/yMax 轴上限；xTicks/yTicks=[{v,t}]
 * line: 是否画过原点连线（默认画，连到已显示的最远点）
 */
export function drawKpGraph(ctx, x, y, w, h, {
  title = '', sub = '', xLabel = '', yLabel = '', pts = [], xMax = 1, yMax = 1,
  xTicks = [], yTicks = [], dark = false, line = true, dotR = 3.6,
} = {}) {
  ctx.save()
  rr(ctx, x, y, w, h, 10)
  ctx.fillStyle = dark ? 'rgba(20,28,40,0.92)' : 'rgba(255,255,255,0.97)'
  ctx.fill()
  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.14)' : '#DDE5ED'; ctx.lineWidth = 1; ctx.stroke()
  ctx.restore()
  const fg = dark ? '#ECEFF1' : '#263238'
  const fg2 = dark ? '#B0BEC5' : '#607D8B'
  txt(ctx, title, x + 10, y + 13.5, { color: fg, fs: 9.6, weight: 900 })
  if (sub) txt(ctx, sub, x + w - 10, y + 13.5, { color: fg2, fs: 8, weight: 800, align: 'right', font: MONO })
  const ox = x + 36
  const oy = y + h - 19
  const pw = w - 48
  const ph = h - 46
  ctx.save()
  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.5)' : '#90A4AE'; ctx.lineWidth = 1.1
  ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + pw, oy); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox, oy - ph); ctx.stroke()
  ctx.restore()
  xTicks.forEach((t) => {
    const tx = ox + (t.v / xMax) * pw
    ctx.save(); ctx.strokeStyle = dark ? 'rgba(255,255,255,0.4)' : '#B0BEC5'; ctx.lineWidth = 0.9
    ctx.beginPath(); ctx.moveTo(tx, oy - 2.5); ctx.lineTo(tx, oy + 2.5); ctx.stroke(); ctx.restore()
    txt(ctx, t.t, tx, oy + 9.2, { color: fg2, fs: 7.4, weight: 700, align: 'center', font: MONO })
  })
  yTicks.forEach((t) => {
    const ty = oy - (t.v / yMax) * ph
    ctx.save(); ctx.strokeStyle = dark ? 'rgba(255,255,255,0.4)' : '#B0BEC5'; ctx.lineWidth = 0.9
    ctx.beginPath(); ctx.moveTo(ox - 2.5, ty); ctx.lineTo(ox + 2.5, ty); ctx.stroke(); ctx.restore()
    txt(ctx, t.t, ox - 5, ty + 2.6, { color: fg2, fs: 7.4, weight: 700, align: 'right', font: MONO })
  })
  txt(ctx, xLabel, ox + pw, oy + 9.4, { color: fg2, fs: 7.6, weight: 800, align: 'right' })
  txt(ctx, yLabel, ox + 4, oy - ph - 3, { color: fg2, fs: 7.6, weight: 800, align: 'left' })
  const shown = pts.filter((p) => p.shown !== false)
  if (line && shown.length >= 1) {
    const far = shown.reduce((m, p) => (p.x > m.x ? p : m), shown[0])
    ctx.save()
    ctx.strokeStyle = dark ? '#FFB74D' : '#E65100'; ctx.lineWidth = 1.4
    ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + (far.x / xMax) * pw, oy - (far.y / yMax) * ph); ctx.stroke()
    ctx.restore()
  }
  pts.forEach((p) => {
    if (p.shown === false) return
    const px = ox + (p.x / xMax) * pw
    const py = oy - (p.y / yMax) * ph
    ctx.save()
    ctx.beginPath(); ctx.arc(px, py, dotR, 0, Math.PI * 2)
    ctx.fillStyle = p.color || '#E0483E'; ctx.fill()
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.2; ctx.stroke()
    ctx.restore()
    if (p.label) {
      txt(ctx, p.label, px + (p.labelDx || 0), py + (p.labelDy != null ? p.labelDy : -7), { color: fg, fs: 7.8, weight: 900, align: p.labelAlign || 'center', font: MONO })
    }
  })
}

/* ================================================================== */
/* Tab2 装配 ghost 框                                                   */
/* ================================================================== */
export function kpEllipseBox(G, pp, a = DEMO_A, e = DEMO_E) {
  const halfW = pp * a + 10
  const halfH = pp * a * Math.sqrt(1 - e * e) + 10
  return { x: G.cx - halfW, y: G.cy - halfH, w: halfW * 2, h: halfH * 2 }
}

export function kpGhostBox(G, scheme, key, { pp, a = DEMO_A, e = DEMO_E } = {}) {
  const usePp = pp || KP_PP_DEMO
  const sunX = scheme === 'third' ? G.cx : G.cx + usePp * a * e
  const sunY = G.cy
  if (key === 'orbit') return kpEllipseBox(G, usePp, a, e)
  if (key === 'sun') return { x: sunX - 28, y: sunY - 28, w: 56, h: 56 }
  if (key === 'planet') {
    const p = kpScreen(sunX, sunY, usePp, { x: a * (1 - e), y: 0 })
    return { x: p.x - 20, y: p.y - 20, w: 40, h: 40 }
  }
  if (key === 'aux') {
    const fx = sunX - 2 * a * e * usePp
    return { x: fx - 24, y: sunY - 24, w: 48, h: 48 }
  }
  if (key === 'ticker') return kpEllipseBox(G, usePp, a, e)
  // clock：左下计时表
  return { x: G.x0 + 6, y: G.stageBot - 44, w: 132, h: 32 }
}

/** '#RRGGBB' → 'rgba(r,g,b,a)' */
export function hexA(hex, alpha) {
  const h = String(hex).replace('#', '')
  const r = parseInt(h.slice(0, 2), 16)
  const g = parseInt(h.slice(2, 4), 16)
  const b = parseInt(h.slice(4, 6), 16)
  return `rgba(${r},${g},${b},${alpha})`
}

export { rr, txt, FONT, MONO, PLANETS }