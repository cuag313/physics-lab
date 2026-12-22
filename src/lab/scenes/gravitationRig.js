/**
 * gravitationRig.js — 「万有引力定律」共享写实画法
 *   Tab1 暗场（深空渐变 + 星点）与 Tab2 亮色（浅蓝灰网格）共用。
 *
 * 设计坐标：基准 700×500（与 keplerRig / galileoRig 同源），按 min(h/500, w/700) 缩放。
 * 1:1 口径：
 *   · 铅球半径 r = (3m / 4πρ)^(1/3)，ρ = 11 340 kg/m³（模型 sphereRadius）
 *   · 卡文迪什扭秤（教学型）：横杆 200 mm、小球 20 g Ø15 mm、大球 M kg（Ø79.6/100.4/114.8 mm）、
 *     悬丝 0.28 m、竖杆 0.12 m、球心距 r = r_M + r_m + 0.5 mm，统一 1 m = 620 px（TORSION_PPM）
 *   · 刻度尺 1 mm = 1 px（±45 mm）；平面镜到刻度尺的真实 D = 1.50 m 画不下 → 光路为示意（画布标注），
 *     光点位移 s 按 2D·tanθ 真实计算；扭角画面放大 12 倍显示（标注）。
 */
import { rr, txt, FONT, MONO } from './densityRig.js'
import { sphereRadius, torsionBigRadius, torsionSep, TORSION } from './gravitationModel.js'

export const GP_PANEL_W = 300
export const TORSION_PPM = 620 // px / m（扭秤同场景统一比例尺）
export const FORCE_PPM = 80 // px / m（Tab2 ① 两球引力：r ≤ 4 m → 320 px）
export const TAB1_PPM = 112 // px / m（Tab1 ①②③：r ≤ 3 m → 336 px）
export const TORSION_MAG = 12 // 扭角画面放大倍数（标注）
export const GP_COL = {
  blue: '#1565C0', red: '#C62828', orange: '#E65100', green: '#2E7D32', purple: '#6A1B9A',
  gold: '#FFD54F', teal: '#00897B', gray: '#78909C', ink: '#263238',
}

export function gravLayout(w, h) {
  const k = Math.min(h / 500, w / 700) || 1
  const W = w / k
  const H = h / k
  return { k, W, H, left: -W / 2, right: W / 2, top: -H / 2, bottom: H / 2 }
}

/** 舞台几何：右侧读数栏 + 左侧舞台（与 kpGeom 同构） */
export function gvGeom(L, { panel = true, panelW = GP_PANEL_W } = {}) {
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

export function drawGvDarkSpace(ctx, L) {
  ctx.save()
  const g = ctx.createLinearGradient(0, L.top, 0, L.bottom)
  g.addColorStop(0, '#060B18'); g.addColorStop(0.55, '#0D1830'); g.addColorStop(1, '#0A1220')
  ctx.fillStyle = g; ctx.fillRect(L.left, L.top, L.W, L.H)
  // 中央淡蓝星云
  const ng = ctx.createRadialGradient(L.left * 0.35, L.top * 0.2, 20, L.left * 0.35, L.top * 0.2, L.W * 0.7)
  ng.addColorStop(0, 'rgba(60,110,200,0.20)'); ng.addColorStop(1, 'rgba(60,110,200,0)')
  ctx.fillStyle = ng; ctx.fillRect(L.left, L.top, L.W, L.H)
  // 星点（确定性）
  const rnd = lcg(20261222)
  ctx.fillStyle = '#FFFFFF'
  for (let i = 0; i < 190; i += 1) {
    const x = L.left + rnd() * L.W
    const y = L.top + rnd() * L.H
    const r = 0.35 + rnd() * 0.95
    ctx.globalAlpha = 0.22 + rnd() * 0.6
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
  }
  ctx.globalAlpha = 1
  // 底部淡网格（供标尺 / 图表区对齐）
  ctx.strokeStyle = 'rgba(130,170,230,0.07)'; ctx.lineWidth = 0.8
  for (let x = Math.ceil(L.left / 40) * 40; x < L.right; x += 40) { ctx.beginPath(); ctx.moveTo(x, L.top); ctx.lineTo(x, L.bottom); ctx.stroke() }
  for (let y = Math.ceil(L.top / 40) * 40; y < L.bottom; y += 40) { ctx.beginPath(); ctx.moveTo(L.left, y); ctx.lineTo(L.right, y); ctx.stroke() }
  ctx.restore()
}

export function drawGvLightSpace(ctx, L) {
  const g = ctx.createLinearGradient(0, L.top, 0, L.bottom)
  g.addColorStop(0, '#F4F8FC'); g.addColorStop(0.55, '#E8EFF7'); g.addColorStop(1, '#DAE6F1')
  ctx.fillStyle = g; ctx.fillRect(L.left, L.top, L.W, L.H)
  ctx.save()
  ctx.strokeStyle = 'rgba(120,150,180,0.10)'; ctx.lineWidth = 0.8
  for (let x = Math.ceil(L.left / 40) * 40; x < L.right; x += 40) { ctx.beginPath(); ctx.moveTo(x, L.top); ctx.lineTo(x, L.bottom); ctx.stroke() }
  for (let y = Math.ceil(L.top / 40) * 40; y < L.bottom; y += 40) { ctx.beginPath(); ctx.moveTo(L.left, y); ctx.lineTo(L.right, y); ctx.stroke() }
  ctx.restore()
}

/* ================================================================== */
/* 小工具                                                              */
/* ================================================================== */
export function hexA(hex, alpha) {
  const h = String(hex).replace('#', '')
  const r = parseInt(h.slice(0, 2), 16)
  const g = parseInt(h.slice(2, 4), 16)
  const b = parseInt(h.slice(4, 6), 16)
  return `rgba(${r},${g},${b},${alpha})`
}

export function drawGvArrow(ctx, x0, y0, x1, y1, col, lw = 2.2, head = 8) {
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

/** 小标签药丸（canvas 标签） */
export function drawGvTag(ctx, text, x, y, color, { fs = 8.4, dark = false, align = 'center' } = {}) {
  ctx.save(); ctx.font = `900 ${fs}px ${FONT}`
  const tw = ctx.measureText(text).width + 12
  let bx = x - tw / 2
  if (align === 'left') bx = x
  else if (align === 'right') bx = x - tw
  rr(ctx, bx, y - 8.5, tw, 17, 8.5)
  ctx.fillStyle = dark ? 'rgba(10,18,32,0.90)' : 'rgba(255,255,255,0.95)'; ctx.fill()
  ctx.strokeStyle = hexA(color, dark ? 0.7 : 0.55); ctx.lineWidth = 1; ctx.stroke()
  ctx.restore()
  txt(ctx, text, bx + tw / 2, y + 0.5, { color, fs, weight: 900, align: 'center' })
  return tw
}

/** 大一点的胶囊（居中） */
export function drawGvPill(ctx, x, y, text, color, { fs = 8.8, dark = false } = {}) {
  ctx.save(); ctx.font = `800 ${fs}px ${FONT}`
  const tw = ctx.measureText(text).width + 22
  rr(ctx, x - tw / 2, y - 11, tw, 22, 11)
  ctx.fillStyle = dark ? 'rgba(10,18,32,0.90)' : 'rgba(255,255,255,0.96)'; ctx.fill()
  ctx.strokeStyle = hexA(color, 0.6); ctx.lineWidth = 1.1; ctx.stroke()
  ctx.restore()
  txt(ctx, text, x, y + 0.5, { color, fs, weight: 800, align: 'center' })
  return tw
}

export function drawGvGhost(ctx, box, label, clock = 0) {
  const dash = (clock * 16) % 14
  ctx.save()
  ctx.setLineDash([6, 5])
  ctx.lineDashOffset = -dash
  ctx.fillStyle = 'rgba(255,193,7,0.10)'
  rr(ctx, box.x, box.y, box.w, box.h, 10); ctx.fill()
  ctx.strokeStyle = '#FFB300'; ctx.lineWidth = 2
  rr(ctx, box.x, box.y, box.w, box.h, 10); ctx.stroke()
  ctx.setLineDash([])
  // 手形小图标（右下角）
  const hx = box.x + box.w - 9
  const hy = box.y + box.h - 7
  ctx.fillStyle = '#FFE082'
  rr(ctx, hx - 5, hy - 10, 8, 11, 3); ctx.fill()
  rr(ctx, hx - 7, hy - 6, 3, 6, 1.5); ctx.fill()
  ctx.restore()
  if (label) {
    ctx.save()
    ctx.font = `800 8.6px ${FONT}`
    const tw = ctx.measureText(label).width + 14
    const lx = Math.max(box.x + 2, Math.min(box.x + box.w / 2 - tw / 2, box.x + box.w - tw - 2))
    let ly = box.y - 19
    if (ly < -244) ly = box.y + box.h + 2
    rr(ctx, lx, ly, tw, 17, 8.5)
    ctx.fillStyle = 'rgba(255,248,225,0.97)'; ctx.fill()
    ctx.strokeStyle = '#FFB300'; ctx.lineWidth = 1; ctx.stroke()
    ctx.restore()
    txt(ctx, label, lx + tw / 2, ly + 8.8, { color: '#8A5A00', fs: 8.6, weight: 800, align: 'center' })
  }
}

export function wrapLines(ctx, text, maxW, font, maxLines) {
  ctx.save(); ctx.font = font
  const lines = []
  let rest = text
  while (rest.length && lines.length < maxLines) {
    let cut = rest.length
    while (cut > 1 && ctx.measureText(rest.slice(0, cut)).width > maxW) cut -= 1
    if (lines.length === maxLines - 1 && cut < rest.length) {
      let t = rest.slice(0, cut)
      while (t.length > 1 && ctx.measureText(`${t}…`).width > maxW) t = t.slice(0, -1)
      lines.push(`${t}…`); rest = ''
    } else {
      lines.push(rest.slice(0, cut)); rest = rest.slice(cut)
    }
  }
  ctx.restore()
  return lines
}

/* ================================================================== */
/* 铅球（1:1 半径由调用方给）                                          */
/* ================================================================== */
const TONES = {
  blue: ['#E3F2FD', '#64B5F6', '#1565C0', '#0A2E5C'],
  red: ['#FFEBEE', '#FF8A65', '#D84315', '#6E1B06'],
  steel: ['#FFFFFF', '#CFD8DC', '#78909C', '#37474F'],
  silver: ['#FFFFFF', '#ECEFF1', '#B0BEC5', '#546E7A'],
  gold: ['#FFFDE7', '#FFD54F', '#F9A825', '#7A5200'],
}

export function drawLeadSphere(ctx, x, y, r, { tone = 'steel', dark = true, lw = 1, shadow = false } = {}) {
  const c = TONES[tone] || TONES.steel
  ctx.save()
  if (shadow) {
    ctx.beginPath(); ctx.ellipse(x, y + r + 3, r * 0.95, r * 0.26, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(20,40,70,0.16)'; ctx.fill()
  }
  if (dark) {
    const gg = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 2.1)
    gg.addColorStop(0, hexA(c[2], 0.30)); gg.addColorStop(1, hexA(c[2], 0))
    ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(x, y, r * 2.1, 0, Math.PI * 2); ctx.fill()
  }
  const g = ctx.createRadialGradient(x - r * 0.36, y - r * 0.40, r * 0.08, x + r * 0.1, y + r * 0.12, r * 1.12)
  g.addColorStop(0, c[0]); g.addColorStop(0.28, c[1]); g.addColorStop(0.78, c[2]); g.addColorStop(1, c[3])
  ctx.fillStyle = g
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = dark ? hexA('#FFFFFF', 0.42) : hexA('#37474F', 0.35); ctx.lineWidth = lw
  ctx.stroke()
  // 高光
  ctx.beginPath(); ctx.ellipse(x - r * 0.38, y - r * 0.42, r * 0.22, r * 0.13, -0.6, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill()
  ctx.restore()
}

/** 球心距标注线（水平，从 x1 到 x2，位于 y） */
export function drawGvDim(ctx, x1, x2, y, label, { dark = false, color = '#FFB74D', tick = 7, below = false } = {}) {
  const col = dark ? color : '#B26500'
  ctx.save()
  ctx.strokeStyle = col; ctx.lineWidth = 1.3; ctx.setLineDash([4, 3])
  ctx.beginPath(); ctx.moveTo(x1, y - tick); ctx.lineTo(x1, y); ctx.lineTo(x2, y); ctx.lineTo(x2, y - tick); ctx.stroke()
  ctx.setLineDash([])
  ctx.restore()
  drawGvArrow(ctx, x2 - 0.01, y, x1, y, col, 1.3, 6)
  drawGvArrow(ctx, x1 + 0.01, y, x2, y, col, 1.3, 6)
  if (label) drawGvTag(ctx, label, (x1 + x2) / 2, y + (below ? 14 : 0), dark ? '#FFD54F' : '#B26500', { fs: 8.4, dark })
}

/* ================================================================== */
/* Tab2 ① 两球引力：水平距离标尺轨道                                   */
/* ================================================================== */
export function drawForceTrack(ctx, cx, y, ppm, { halfM = 2.5, dark = false } = {}) {
  const halfW = halfM * ppm
  ctx.save()
  // 轨道底座
  const g = ctx.createLinearGradient(0, y, 0, y + 26)
  g.addColorStop(0, dark ? '#4A5A70' : '#B0BEC5'); g.addColorStop(0.25, dark ? '#334155' : '#90A4AE'); g.addColorStop(1, dark ? '#1E293B' : '#607D8B')
  rr(ctx, cx - halfW - 30, y, 2 * halfW + 60, 26, 6)
  ctx.fillStyle = g; ctx.fill()
  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.25)' : '#455A64'; ctx.lineWidth = 1; ctx.stroke()
  // 刻度：每 0.25 m 小刻度，每 1 m 长刻度 + 数字
  for (let i = -halfM * 4; i <= halfM * 4; i += 1) {
    const xm = i * 0.25
    const x = cx + xm * ppm
    const major = i % 4 === 0
    const mid = i % 2 === 0
    ctx.strokeStyle = dark ? 'rgba(255,255,255,0.75)' : '#263238'; ctx.lineWidth = major ? 1.4 : 0.9
    ctx.beginPath(); ctx.moveTo(x, y + (major ? 4 : mid ? 7 : 10)); ctx.lineTo(x, y + 15); ctx.stroke()
    if (major) {
      txt(ctx, String(xm.toFixed(0)), x, y + 22, { color: dark ? '#ECEFF1' : '#FFFFFF', fs: 7.0, weight: 800, align: 'center', font: MONO })
    }
  }
  txt(ctx, '球心距离标尺 / m（0 在正中）', cx - halfW - 26, y + 38, { color: dark ? '#78909C' : '#607D8B', fs: 7.6, weight: 700 })
  ctx.restore()
}

/* ================================================================== */
/* 卡文迪什扭秤（1:1 教学型）                                          */
/* ================================================================== */
/**
 * 几何：轴心 (ax, ay)，ppm = 620 px/m
 *   横杆半长 armHalf；竖杆 vrod；悬丝 wireLen；底座 top = ay + 0.18 m
 *   刻度尺在 x = sx = ax + 168 px（光路示意），1 mm = 1 px，±45 mm
 *   小灯在 (sx, sy - 58)
 */
export function torsionGeom(ax, ay, ppm = TORSION_PPM) {
  const armHalf = (TORSION.arm / 2) * ppm // 62
  const vrod = TORSION.vrodL * ppm // 74.4
  const wireLen = 0.28 * ppm // 173.6
  const baseTop = ay + 0.18 * ppm // 111.6
  const topY = ay - wireLen
  const mirrorY = ay - vrod
  const sx = ax + 168
  const sy = ay - 12
  const lampY = sy - 58
  const scaleHalf = TORSION.scaleHalf // 45 px = 45 mm
  return { ax, ay, ppm, armHalf, vrod, wireLen, baseTop, topY, mirrorY, sx, sy, lampY, scaleHalf }
}

/** 大球当前 y 偏移（含移近动画 approach 0→1；静止时 approach = 1） */
export function torsionBigOffset(ax, ay, ppm, M, side, approach = 1) {
  const rPx = torsionSep(M) * ppm
  const park = 24 // px 初始停放多出来的间距
  const sep = rPx + park * (1 - approach)
  const dir = side === 'B' ? -1 : 1 // A：左下 / 右上；B：左上 / 右下
  return {
    rPx,
    rBig: torsionBigRadius(M) * ppm,
    xL: ax - (TORSION.arm / 2) * ppm,
    xR: ax + (TORSION.arm / 2) * ppm,
    yL: ay + dir * sep,
    yR: ay - dir * sep,
  }
}

/** Canvas 上安装用 ghost 框（Tab2 ②） */
export function torsionBox(ax, ay, ppm, M, key) {
  const g = torsionGeom(ax, ay, ppm)
  const bo = torsionBigOffset(ax, ay, ppm, M, 'A', 1)
  if (key === 'stand') return { x: ax - g.armHalf - 44, y: g.topY - 22, w: 2 * g.armHalf + 88, h: g.baseTop + 14 - (g.topY - 22) }
  if (key === 'frame') return { x: ax - g.armHalf - 16, y: g.mirrorY - 20, w: 2 * g.armHalf + 32, h: ay + 20 - (g.mirrorY - 20) }
  if (key === 'big') return { x: ax - g.armHalf - bo.rBig - 10, y: ay - bo.rPx - bo.rBig - 10, w: 2 * (g.armHalf + bo.rBig + 10), h: 2 * (bo.rPx + bo.rBig + 10) }
  // optic：小灯 → 刻度尺
  return { x: g.sx - 26, y: g.lampY - 16, w: 86, h: g.sy + g.scaleHalf + 14 - (g.lampY - 16) }
}

/**
 * 画卡文迪什扭秤
 * o = {
 *   ax, ay, ppm=620, M=6, side='A', phi=0（画面转角 rad，正 = 屏幕顺时针：左端向下 / 右端向上）,
 *   approach=1（大球移近 0→1）, parts={stand,frame,big,optic}（缺省全 true）,
 *   dark=false, labels={wire,mirror,small,big,scale,angle} 或 labels='none'
 * }
 */
export function drawTorsionRig(ctx, o) {
  const { ax, ay, ppm = TORSION_PPM, M = 6, side = 'A', phi = 0, approach = 1, dark = false } = o
  const parts = { stand: true, frame: true, big: true, optic: true, ...(o.parts || {}) }
  const labels = o.labels === 'none' ? {} : (o.labels || {})
  const g = torsionGeom(ax, ay, ppm)
  const bo = torsionBigOffset(ax, ay, ppm, M, side, approach)
  const sub = dark ? '#90A4AE' : '#607D8B'

  /* ---------- 支架 + 悬丝 ---------- */
  if (parts.stand) {
    // 底座
    const bw = g.armHalf + 52
    const bg = ctx.createLinearGradient(0, g.baseTop, 0, g.baseTop + 12)
    bg.addColorStop(0, dark ? '#5D4037' : '#8D6E63'); bg.addColorStop(0.35, dark ? '#4E342E' : '#6D4C41'); bg.addColorStop(1, dark ? '#2E1D16' : '#4E342E')
    rr(ctx, ax - bw, g.baseTop, 2 * bw, 12, 4); ctx.fillStyle = bg; ctx.fill()
    ctx.strokeStyle = dark ? 'rgba(255,255,255,0.22)' : 'rgba(40,20,10,0.45)'; ctx.lineWidth = 1; ctx.stroke()
    // 两根立柱
    const postX = [ax - g.armHalf - 26, ax + g.armHalf + 26]
    postX.forEach((px) => {
      const pg = ctx.createLinearGradient(px - 4, 0, px + 4, 0)
      pg.addColorStop(0, dark ? '#3E2723' : '#795548'); pg.addColorStop(0.4, dark ? '#6D4C41' : '#A1887F'); pg.addColorStop(1, dark ? '#3E2723' : '#5D4037')
      rr(ctx, px - 4, g.topY - 16, 8, g.baseTop - (g.topY - 16), 2); ctx.fillStyle = pg; ctx.fill()
      ctx.strokeStyle = dark ? 'rgba(0,0,0,0.5)' : 'rgba(40,20,10,0.35)'; ctx.lineWidth = 0.8; ctx.stroke()
    })
    // 顶梁
    const tg = ctx.createLinearGradient(0, g.topY - 20, 0, g.topY - 8)
    tg.addColorStop(0, dark ? '#6D4C41' : '#A1887F'); tg.addColorStop(0.4, dark ? '#5D4037' : '#8D6E63'); tg.addColorStop(1, dark ? '#3E2723' : '#6D4C41')
    rr(ctx, ax - g.armHalf - 34, g.topY - 20, 2 * g.armHalf + 68, 11, 3); ctx.fillStyle = tg; ctx.fill()
    ctx.strokeStyle = dark ? 'rgba(0,0,0,0.5)' : 'rgba(40,20,10,0.4)'; ctx.lineWidth = 0.8; ctx.stroke()
    // 悬丝 N（夹头 + 细丝）
    rr(ctx, ax - 4, g.topY - 11, 8, 5, 1.5); ctx.fillStyle = dark ? '#B0BEC5' : '#78909C'; ctx.fill()
    ctx.strokeStyle = dark ? 'rgba(207,216,220,0.95)' : '#78909C'; ctx.lineWidth = 1.3
    ctx.beginPath(); ctx.moveTo(ax, g.topY - 6); ctx.lineTo(ax, g.mirrorY - 9); ctx.stroke()
    // 悬丝扭转示意：丝旁 3 道小斜线
    if (Math.abs(phi) > 0.02) {
      ctx.strokeStyle = dark ? '#FFB74D' : '#E65100'; ctx.lineWidth = 1.1
      const wy = g.topY + 22
      for (let i = 0; i < 3; i += 1) {
        const yy = wy + i * 5
        ctx.beginPath(); ctx.moveTo(ax - 4, yy + phi * 10); ctx.lineTo(ax + 4, yy - phi * 10); ctx.stroke()
      }
    }
  }

  /* ---------- T 形架（横杆 + 两小球 + 竖杆 + 平面镜 M） ---------- */
  const cosP = Math.cos(phi)
  const sinP = Math.sin(phi)
  const sLx = ax - g.armHalf * cosP
  const sLy = ay + g.armHalf * sinP
  const sRx = ax + g.armHalf * cosP
  const sRy = ay - g.armHalf * sinP
  const rSmallPx = Math.max(4.2, TORSION.rSmall * ppm * 1.5) // 1:1 半径 4.65 px（Ø15 mm = 9.3 px）

  if (parts.frame) {
    // 竖杆（轴 → 平面镜）
    ctx.save()
    ctx.strokeStyle = dark ? '#B0BEC5' : '#78909C'; ctx.lineWidth = 4; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax, g.mirrorY + 7); ctx.stroke()
    ctx.strokeStyle = dark ? '#ECEFF1' : '#CFD8DC'; ctx.lineWidth = 1.4
    ctx.beginPath(); ctx.moveTo(ax - 1, ay); ctx.lineTo(ax - 1, g.mirrorY + 7); ctx.stroke()
    ctx.restore()
    // 横杆（细铝杆，随 phi 转）
    const ag = ctx.createLinearGradient(0, ay - 3, 0, ay + 4)
    ag.addColorStop(0, dark ? '#ECEFF1' : '#CFD8DC'); ag.addColorStop(0.5, dark ? '#B0BEC5' : '#90A4AE'); ag.addColorStop(1, dark ? '#78909C' : '#546E7A')
    ctx.save()
    ctx.strokeStyle = dark ? '#B0BEC5' : '#78909C'; ctx.lineWidth = 5; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(sLx, sLy); ctx.lineTo(sRx, sRy); ctx.stroke()
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.3; ctx.globalAlpha = dark ? 0.7 : 0.55
    ctx.beginPath(); ctx.moveTo(sLx, sLy - 1.4); ctx.lineTo(sRx, sRy - 1.4); ctx.stroke()
    ctx.restore()
    // 轴心帽
    ctx.beginPath(); ctx.arc(ax, ay, 4.6, 0, Math.PI * 2); ctx.fillStyle = dark ? '#455A64' : '#546E7A'; ctx.fill()
    ctx.strokeStyle = '#ECEFF1'; ctx.lineWidth = 1; ctx.stroke()
    // 平面镜 M（随 phi 倾转）
    ctx.save()
    ctx.translate(ax, g.mirrorY)
    ctx.rotate(phi)
    const mg = ctx.createLinearGradient(-6, 0, 6, 0)
    mg.addColorStop(0, '#90CAF9'); mg.addColorStop(0.45, '#FFFFFF'); mg.addColorStop(0.6, '#E3F2FD'); mg.addColorStop(1, '#64B5F6')
    rr(ctx, -6, -13, 12, 26, 5); ctx.fillStyle = mg; ctx.fill()
    ctx.strokeStyle = dark ? '#BBDEFB' : '#1E88E5'; ctx.lineWidth = 1.4; ctx.stroke()
    // 背部支架
    rr(ctx, -3, -16, 6, 4, 1.5); ctx.fillStyle = dark ? '#78909C' : '#607D8B'; ctx.fill()
    ctx.restore()
    // 两小球 m（画出横杆之上，压住线头）
    drawLeadSphere(ctx, sLx, sLy, rSmallPx, { tone: 'steel', dark })
    drawLeadSphere(ctx, sRx, sRy, rSmallPx, { tone: 'steel', dark })
    // 小球中心高光点（表示球心位置，供 r 标注）
    ;[[sLx, sLy], [sRx, sRy]].forEach(([px, py]) => {
      ctx.beginPath(); ctx.arc(px, py, 1.1, 0, Math.PI * 2); ctx.fillStyle = dark ? '#FFD54F' : '#E65100'; ctx.fill()
    })
  }

  /* ---------- 两个大球 M′ ---------- */
  if (parts.big) {
    // 大球托架（小转台）
    ;[[bo.xL, bo.yL], [bo.xR, bo.yR]].forEach(([px, py]) => {
      const sw = Math.max(18, bo.rBig * 0.72)
      const sg = ctx.createLinearGradient(0, py + bo.rBig, 0, py + bo.rBig + 14)
      sg.addColorStop(0, dark ? '#546E7A' : '#90A4AE'); sg.addColorStop(1, dark ? '#263238' : '#546E7A')
      rr(ctx, px - sw / 2, py + bo.rBig + 2, sw, 11, 3); ctx.fillStyle = sg; ctx.fill()
      ctx.strokeStyle = dark ? 'rgba(255,255,255,0.22)' : '#455A64'; ctx.lineWidth = 0.9; ctx.stroke()
    })
    drawLeadSphere(ctx, bo.xL, bo.yL, bo.rBig, { tone: 'gold', dark })
    drawLeadSphere(ctx, bo.xR, bo.yR, bo.rBig, { tone: 'gold', dark })
    // 球心标记
    ;[[bo.xL, bo.yL], [bo.xR, bo.yR]].forEach(([px, py]) => {
      ctx.beginPath(); ctx.arc(px, py, 1.3, 0, Math.PI * 2); ctx.fillStyle = dark ? '#FFF8E1' : '#7A5200'; ctx.fill()
    })
    // 引力虚线（小球 → 大球）
    if (parts.frame) {
      ctx.save()
      ctx.strokeStyle = dark ? 'rgba(129,199,132,0.85)' : 'rgba(46,125,50,0.8)'; ctx.lineWidth = 1.4; ctx.setLineDash([3, 2.4])
      ctx.beginPath(); ctx.moveTo(sLx, sLy); ctx.lineTo(bo.xL, bo.yL); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(sRx, sRy); ctx.lineTo(bo.xR, bo.yR); ctx.stroke()
      ctx.setLineDash([])
      ctx.restore()
    }
  }

  /* ---------- 光杠杆：光源 + 刻度尺（光路为示意） ---------- */
  if (parts.optic) {
    // 刻度尺（竖向，1 mm = 1 px）
    const sx = g.sx
    const sy = g.sy
    const hh = g.scaleHalf
    rr(ctx, sx - 9, sy - hh - 6, 18, hh * 2 + 12, 4)
    ctx.fillStyle = dark ? 'rgba(248,250,252,0.96)' : '#FFFFFF'; ctx.fill()
    ctx.strokeStyle = dark ? '#90A4AE' : '#546E7A'; ctx.lineWidth = 1.2; ctx.stroke()
    ctx.save()
    for (let mm = -hh; mm <= hh; mm += 5) {
      const yy = sy + mm
      const major = mm % 10 === 0
      const mid = mm % 10 !== 0 && mm % 5 === 0 && Math.abs(mm) % 10 === 5
      const len = mm % 20 === 0 ? 8 : mid ? 5 : 3.4
      ctx.strokeStyle = '#37474F'; ctx.lineWidth = 0.9
      ctx.beginPath(); ctx.moveTo(sx - 8, yy); ctx.lineTo(sx - 8 + len, yy); ctx.stroke()
      if (major) {
        const v = Math.abs(mm)
        txt(ctx, v === 0 ? '0' : String(v), sx + 8.5, yy + 2.4, { color: '#546E7A', fs: 6.4, weight: 800, align: 'right', font: MONO })
      }
    }
    ctx.restore()
    txt(ctx, '刻度尺 / mm', sx + 2, sy + hh + 20, { color: sub, fs: 7.4, weight: 800, align: 'center' })
    // 小灯（光源）
    const lx = sx
    const ly = g.lampY
    rr(ctx, lx - 11, ly - 10, 22, 20, 5); ctx.fillStyle = dark ? '#37474F' : '#546E7A'; ctx.fill()
    ctx.strokeStyle = dark ? '#90A4AE' : '#263238'; ctx.lineWidth = 1; ctx.stroke()
    const glow = ctx.createRadialGradient(lx, ly, 1, lx, ly, 22)
    glow.addColorStop(0, 'rgba(255,235,150,0.95)'); glow.addColorStop(0.45, 'rgba(255,200,80,0.35)'); glow.addColorStop(1, 'rgba(255,200,80,0)')
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(lx, ly, 22, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.arc(lx, ly, 5, 0, Math.PI * 2); ctx.fillStyle = '#FFF59D'; ctx.fill()
    ctx.strokeStyle = '#F9A825'; ctx.lineWidth = 1; ctx.stroke()
    txt(ctx, '光源', sx + 17, ly + 3, { color: sub, fs: 7.4, weight: 800, align: 'left' })

    // 光路：光源 → 平面镜 → 刻度尺（光路横向距离为示意；光点 s 按真实值）
    const sMm = o.spotMm != null ? o.spotMm : 0
    const spotY = sy + sMm
    const mX = ax + 1
    const mY = g.mirrorY
    ctx.save()
    ctx.lineCap = 'round'
    // 入射光
    ctx.strokeStyle = 'rgba(255,171,64,0.35)'; ctx.lineWidth = 4
    ctx.beginPath(); ctx.moveTo(lx - 12, ly + 4); ctx.lineTo(mX - 5, mY); ctx.stroke()
    ctx.strokeStyle = '#FFB300'; ctx.lineWidth = 1.6
    ctx.beginPath(); ctx.moveTo(lx - 12, ly + 4); ctx.lineTo(mX - 5, mY); ctx.stroke()
    // 反射光
    ctx.strokeStyle = 'rgba(255,112,67,0.32)'; ctx.lineWidth = 4
    ctx.beginPath(); ctx.moveTo(mX + 5, mY); ctx.lineTo(sx - 8, spotY); ctx.stroke()
    ctx.strokeStyle = '#FF5722'; ctx.lineWidth = 1.6
    ctx.beginPath(); ctx.moveTo(mX + 5, mY); ctx.lineTo(sx - 8, spotY); ctx.stroke()
    ctx.restore()
    // 光点
    const sp = ctx.createRadialGradient(sx, spotY, 0.5, sx, spotY, 11)
    sp.addColorStop(0, 'rgba(255,90,60,1)'); sp.addColorStop(0.35, 'rgba(255,112,67,0.7)'); sp.addColorStop(1, 'rgba(255,112,67,0)')
    ctx.fillStyle = sp; ctx.beginPath(); ctx.arc(sx, spotY, 11, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.arc(sx, spotY, 3.6, 0, Math.PI * 2); ctx.fillStyle = '#FF3D00'; ctx.fill()
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1; ctx.stroke()
    // 零点虚线
    ctx.save(); ctx.strokeStyle = 'rgba(120,144,156,0.6)'; ctx.lineWidth = 0.9; ctx.setLineDash([3, 3])
    ctx.beginPath(); ctx.moveTo(sx + 10, sy); ctx.lineTo(sx + 30, sy); ctx.stroke()
    ctx.restore()
    if (Math.abs(sMm) > 0.4) {
      // s 标注（光点旁）
      ctx.save(); ctx.strokeStyle = '#C62828'; ctx.lineWidth = 1.1
      ctx.beginPath(); ctx.moveTo(sx + 16, sy); ctx.lineTo(sx + 16, spotY); ctx.stroke()
      ctx.restore()
      drawGvArrow(ctx, sx + 16, spotY - 0.01, sx + 16, sy, '#C62828', 1.0, 4.5)
      drawGvArrow(ctx, sx + 16, sy + 0.01, sx + 16, spotY, '#C62828', 1.0, 4.5)
    }
  }

  /* ---------- 标注 ---------- */
  if (labels.wire) drawGvTag(ctx, '悬丝 N', ax - 30, g.topY + 34, dark ? '#B0BEC5' : '#546E7A', { fs: 7.8, dark })
  if (labels.mirror) drawGvTag(ctx, '平面镜 M', ax + 36, g.mirrorY - 14, dark ? '#90CAF9' : '#1565C0', { fs: 7.8, dark })
  if (labels.small && parts.frame) drawGvTag(ctx, '小球 m', sLx, sLy + (side === 'A' ? -16 : 16), dark ? '#CFD8DC' : '#455A64', { fs: 7.6, dark })
  if (labels.big && parts.big) drawGvTag(ctx, `大球 M′ ${M} kg`, bo.xL - bo.rBig * 0.1, bo.yL + bo.rBig + 24, dark ? '#FFD54F' : '#B26500', { fs: 7.8, dark })
  if (labels.angle && Math.abs(phi) > 0.004) {
    const th = o.thetaDeg != null ? o.thetaDeg : 0
    drawGvTag(ctx, `θ = ${th.toFixed(3)}°（画面放大 ${TORSION_MAG}×）`, ax + 2, g.baseTop + 26, dark ? '#FFB74D' : '#E65100', { fs: 7.8, dark })
  }
  if (labels.r && parts.big && parts.frame && Math.abs(phi) < 0.3) {
    // 左侧小球—大球球心距 r（竖向虚线 + 居中标签）
    const x = bo.xL - bo.rBig - 12
    ctx.save(); ctx.strokeStyle = dark ? '#A5D6A7' : '#2E7D32'; ctx.lineWidth = 1; ctx.setLineDash([3, 2.5])
    ctx.beginPath(); ctx.moveTo(x, sLy); ctx.lineTo(x, bo.yL); ctx.stroke(); ctx.setLineDash([]); ctx.restore()
    drawGvTag(ctx, `r = ${(torsionSep(M) * 1000).toFixed(1)} mm`, x, sLy + (side === 'A' ? -4 : 14), dark ? '#A5D6A7' : '#2E7D32', { fs: 7.6, dark })
  }
}

export { sphereRadius }

/* ================================================================== */
/* 地球 / 卫星 / 月球                                                  */
/* ================================================================== */
export function drawEarth(ctx, x, y, r) {
  ctx.save()
  const gg = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 2.2)
  gg.addColorStop(0, 'rgba(100,181,246,0.32)'); gg.addColorStop(1, 'rgba(100,181,246,0)')
  ctx.fillStyle = gg
  ctx.beginPath(); ctx.arc(x, y, r * 2.2, 0, Math.PI * 2); ctx.fill()
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.38, r * 0.1, x, y, r)
  g.addColorStop(0, '#E3F2FD'); g.addColorStop(0.3, '#64B5F6'); g.addColorStop(0.75, '#1E88E5'); g.addColorStop(1, '#0D47A1')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = 'rgba(129,199,132,0.75)'
  ctx.beginPath(); ctx.ellipse(x - r * 0.28, y - r * 0.18, r * 0.34, r * 0.24, 0.5, 0, Math.PI * 2); ctx.fill()
  ctx.beginPath(); ctx.ellipse(x + r * 0.3, y + r * 0.3, r * 0.26, r * 0.18, -0.4, 0, Math.PI * 2); ctx.fill()
  ctx.beginPath(); ctx.ellipse(x + r * 0.25, y - r * 0.4, r * 0.18, r * 0.12, 0.2, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke()
  ctx.restore()
}

export function drawMoon(ctx, x, y, r) {
  ctx.save()
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r)
  g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.45, '#CFD8DC'); g.addColorStop(1, '#607D8B')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = 'rgba(84,110,122,0.42)'
  ctx.beginPath(); ctx.arc(x - r * 0.3, y + r * 0.2, r * 0.26, 0, Math.PI * 2); ctx.fill()
  ctx.beginPath(); ctx.arc(x + r * 0.32, y - r * 0.25, r * 0.18, 0, Math.PI * 2); ctx.fill()
  ctx.beginPath(); ctx.arc(x + r * 0.1, y + r * 0.42, r * 0.13, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 0.9
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke()
  ctx.restore()
}

export function drawSatellite(ctx, x, y, s, color, { dark = false } = {}) {
  ctx.save()
  // 太阳能板
  rr(ctx, x - s * 2.3, y - s * 0.5, s * 1.3, s * 1.0, 1.5); ctx.fillStyle = '#1565C0'; ctx.fill()
  rr(ctx, x + s * 1.0, y - s * 0.5, s * 1.3, s * 1.0, 1.5); ctx.fillStyle = '#1565C0'; ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 0.6
  for (let i = -2.3; i <= 2.3; i += 0.45) {
    if (Math.abs(i) < 0.8) continue
    ctx.beginPath(); ctx.moveTo(x + i * s, y - s * 0.5); ctx.lineTo(x + i * s, y + s * 0.5); ctx.stroke()
  }
  // 主体
  rr(ctx, x - s * 0.8, y - s * 0.8, s * 1.6, s * 1.6, 2.5); ctx.fillStyle = color; ctx.fill()
  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.55)' : '#FFFFFF'; ctx.lineWidth = 0.9; ctx.stroke()
  ctx.beginPath(); ctx.arc(x, y, s * 0.32, 0, Math.PI * 2); ctx.fillStyle = '#FFF59D'; ctx.fill()
  ctx.restore()
}

export { rr, txt, FONT, MONO }