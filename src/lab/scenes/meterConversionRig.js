import { rr, txt, FONT, MONO, drawGvDarkSpace, hexA, fitFs } from './shmRig.js'
import { symBattery, symResistor } from '../render/symbols.js'
import { drawDarkRheostat, darkRheoAx, darkRheoLeadLeft, darkRheoFlow } from './darkRheostat.js'
import {
  IG, RG, UG, E_AMP, A_SET, V_SET,
  RsFor, RfFor, RconvAmp, RconvVolt, ampCircuit, ampPoints, rrOfRatio,
} from './meterConversionModel.js'

/**
 * meterConversionRig — Tab1 暗场舞台（原理图口径）
 *
 * ① 认识表头 G：表头只能吃 Ig = 1 mA / Ug = 0.1 V，量程墙就在眼前
 * ② 改装电流表：表头 ∥ 分流电阻 Rs（Rs = Rg/(n−1)）→ 量程扩 n 倍、内阻变小
 * ③ 改装电压表：表头 串 分压电阻 Rf（Rf = U/Ig − Rg）→ 量程扩 n 倍、内阻变大
 * ④ 校准：真实校准台（电池组 3 V → 开关 → 滑变限流 → 改装表 → 标准表），滑片扫动比对
 *
 * 表盘刻度数字一律排在指针够不到的位置（指针 0.70R、数字 0.80R、弧线 0.92R），
 * 旧版把数字贴在弧线内侧、指针正压「0.6」，小数点被遮成「0 6」。
 */

const PW = 276
const f2 = (v) => v.toFixed(2)
const f3 = (v) => v.toFixed(3)
const clamp01 = (v) => Math.max(0, Math.min(1, v))
export const smooth = (x) => { const c = clamp01(x); return c * c * (3 - 2 * c) }

/* ==================== 布局 ==================== */
export function ecLayout(w, h) {
  const k = Math.min(h / 500, w / 700) || 1
  const W = w / k, H = h / k
  return { k, W, H, left: -W / 2, right: W / 2, top: -H / 2, bottom: H / 2 }
}

export function ecGeom(L) {
  const panelX = L.right - 14 - PW
  const x0 = L.left + 14
  const stageTop = L.top + 88
  const stageBot = L.bottom - 46
  return {
    PW, k: L.k, W: L.W, H: L.H, left: L.left, right: L.right, top: L.top, bottom: L.bottom,
    panelX, x0, stageRight: panelX - 12, stageTop, stageBot,
    stageW: panelX - 12 - x0, cx: (x0 + panelX - 12) / 2,
  }
}

/** 第④步校准台的回路几何（滑变在上、电池/开关/两表在下） */
export function calGeom(G) {
  const availTop = G.stageTop + 10
  const availBot = G.stageBot - 34
  const availH = availBot - availTop
  const loopW = Math.min(G.stageW - 8, 372)
  const s = Math.max(0.66, Math.min(1.06, loopW / 348))
  const loopH = Math.round(loopW * 0.40)
  const span = loopH + 34 * s
  const top0 = availTop + Math.max(0, (availH - span) / 2)
  const yT = top0 + 26 * s
  const yB = yT + loopH
  const xL = G.cx - loopW / 2
  const xR = G.cx + loopW / 2
  const RW = 116 * s
  const bxL = G.cx - RW / 2
  const bxR = G.cx + RW / 2
  const boxH = 15 * s
  const yBoxTop = yT + 20 * s
  const yBox = yBoxTop + boxH / 2
  const hBat = 15 * s
  const hSw = 14 * s
  const hMet = 13 * s
  return {
    loopW, loopH, s, xL, xR, yT, yB, RW, bxL, bxR, boxH, yBoxTop, yBox,
    jog: bxL - 22 * s, hBat, hSw, hMet,
    battX: xL + loopW * 0.13, swX: xL + loopW * 0.32,
    convX: xL + loopW * 0.57, stdX: xL + loopW * 0.80,
  }
}

/* ==================== 公共件 ==================== */
function darkPanel(ctx, x, y, w, h) {
  rr(ctx, x, y, w, h, 12)
  const g = ctx.createLinearGradient(0, y, 0, y + h)
  g.addColorStop(0, 'rgba(22,36,62,0.92)')
  g.addColorStop(1, 'rgba(12,22,42,0.92)')
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,170,230,0.22)'
  ctx.lineWidth = 1
  ctx.stroke()
}

function arrowHead(ctx, x, y, dir, col, size = 3.2) {
  const ang = dir === 'r' ? 0 : dir === 'd' ? Math.PI / 2 : dir === 'l' ? Math.PI : -Math.PI / 2
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(ang)
  ctx.fillStyle = hexA(col, 0.95)
  ctx.beginPath()
  ctx.moveTo(size * 1.7, 0); ctx.lineTo(-size, size * 0.9); ctx.lineTo(-size, -size * 0.9)
  ctx.closePath(); ctx.fill()
  ctx.restore()
}

function dotsAlong(ctx, pts, { gap, phase, color, r, alpha = 1, rev = false }) {
  let total = 0
  const segs = []
  for (let i = 0; i < pts.length - 1; i++) {
    const dx = pts[i + 1].x - pts[i].x, dy = pts[i + 1].y - pts[i].y
    const len = Math.hypot(dx, dy)
    segs.push({ a: pts[i], b: pts[i + 1], len })
    total += len
  }
  if (!total) return
  const n = Math.max(4, Math.floor(total / gap))
  ctx.save()
  ctx.fillStyle = hexA(color, alpha)
  for (let d = 0; d < n; d++) {
    let pos = ((rev ? -phase : phase) + d * (total / n) + total) % total
    for (const sg of segs) {
      if (pos <= sg.len) {
        const q = sg.len ? pos / sg.len : 0
        ctx.beginPath()
        ctx.arc(sg.a.x + (sg.b.x - sg.a.x) * q, sg.a.y + (sg.b.y - sg.a.y) * q, r, 0, Math.PI * 2)
        ctx.fill()
        break
      }
      pos -= sg.len
    }
  }
  ctx.restore()
}

function drawSwitchSym(ctx, x, y, lever, s, col) {
  const w = 14 * s
  ctx.save()
  ctx.strokeStyle = col; ctx.lineWidth = 1.9 * s; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(x - w, y); ctx.lineTo(x + w, y); ctx.stroke()
  const a = -Math.PI * 0.42 * (1 - 0.10 * lever) * (1 - 0.92 * lever)
  const ex = x + w * Math.cos(a), ey = y + w * Math.sin(a)
  ctx.strokeStyle = lever > 0.86 ? '#A5D6A7' : col
  ctx.beginPath(); ctx.moveTo(x - 2 * s, y); ctx.lineTo(ex, ey); ctx.stroke()
  ctx.fillStyle = lever > 0.86 ? '#A5D6A7' : col
  ctx.beginPath(); ctx.arc(x - 2 * s, y, 2.2 * s, 0, Math.PI * 2); ctx.fill()
  ctx.beginPath(); ctx.arc(x + w * 0.86, y, 2.0 * s, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
}

export function drawTopBar(ctx, G, title, chips) {
  txt(ctx, title, G.x0, G.top + 20, { color: '#F3F7FB', fs: fitFs(ctx, title, 14.2, G.panelX - 18 - G.x0, FONT, 900), weight: 900 })
  ctx.save()
  ctx.font = `800 8.8px ${FONT}`
  let x = G.x0
  const maxX = G.panelX - 8
  const y = G.top + 34
  for (const c of chips) {
    const w = ctx.measureText(c).width + 16
    if (x + w > maxX) break
    rr(ctx, x, y, w, 19, 9.5)
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 0.8; ctx.stroke()
    txt(ctx, c, x + w / 2, y + 10, { color: '#CFD8DC', fs: 8.8, weight: 800, align: 'center' })
    x += w + 5
  }
  ctx.restore()
}

function topPills(ctx, G, items) {
  if (!items || !items.length) return
  const fs = 8.2
  const maxX = G.panelX - 8
  let x = G.x0 + 2
  const y = G.stageTop - 10
  for (const [label, col] of items) {
    ctx.save()
    ctx.font = `900 ${fs}px ${FONT}`
    const w = ctx.measureText(label).width + 18
    ctx.restore()
    if (x + w > maxX) break
    rr(ctx, x, y, w, 19, 9.5)
    ctx.fillStyle = hexA(col, 0.16); ctx.fill()
    ctx.strokeStyle = hexA(col, 0.55); ctx.lineWidth = 1; ctx.stroke()
    txt(ctx, label, x + w / 2, y + 9.8, { color: col, fs, weight: 900, align: 'center' })
    x += w + 6
  }
}

/* ==================== 表盘 ==================== */
/**
 * 表盘：指针 0.70R、刻度数字 0.80R、弧线 0.92R —— 三条半径分开，指针永远压不到数字。
 * @param {object} o { x, y, R, letter, unit, frac, ticks, theme, over, sub }
 */
export function dialArt(ctx, o) {
  const { x, y, R, letter, unit, frac = 0, ticks = [], theme = 'dark', over = false, sub = '' } = o
  const dark = theme === 'dark'
  const A0 = -Math.PI * 0.82
  const A1 = -Math.PI * 0.18
  const angOf = (v) => A0 + (A1 - A0) * clamp01(v)
  const arcR = R * 0.86
  const boxW = R * 2.12
  const boxTop = y - R * 0.90
  const boxH = R * 1.80
  /* 盘面 */
  ctx.save()
  rr(ctx, x - boxW / 2, boxTop, boxW, boxH, R * 0.16)
  const g = ctx.createLinearGradient(0, boxTop, 0, boxTop + boxH)
  if (dark) { g.addColorStop(0, '#FAFCFE'); g.addColorStop(1, '#DFE8F0') } else { g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, '#E8EFF5') }
  ctx.fillStyle = g; ctx.fill()
  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.55)' : '#B9C6D0'
  ctx.lineWidth = Math.max(1, R * 0.03); ctx.stroke()
  ctx.restore()

  /* 弧线 */
  ctx.save()
  ctx.strokeStyle = '#5B6B78'; ctx.lineWidth = Math.max(1.1, R * 0.042); ctx.lineCap = 'round'
  ctx.beginPath(); ctx.arc(x, y, arcR, A0, A1); ctx.stroke()
  ctx.restore()

  /* 刻度线（只画小刻度，不写字） */
  const nTick = 12
  for (let i = 0; i <= nTick; i++) {
    const a = angOf(i / nTick)
    const big = i % 3 === 0
    const r1 = arcR - R * (big ? 0.09 : 0.05)
    ctx.save()
    ctx.strokeStyle = '#4A5A66'; ctx.lineWidth = Math.max(0.7, R * (big ? 0.030 : 0.018))
    ctx.beginPath()
    ctx.moveTo(x + Math.cos(a) * arcR, y + Math.sin(a) * arcR)
    ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1)
    ctx.stroke()
    ctx.restore()
  }
  /* 刻度数字：排在 0.64R 的环上，指针只到 0.56R —— 永远压不到 */
  for (const [v, label] of ticks) {
    const a = angOf(v)
    const rl = R * 0.64
    txt(ctx, label, x + Math.cos(a) * rl, y + Math.sin(a) * rl + R * 0.07, {
      color: '#33434F', fs: Math.max(6.2, R * 0.155), weight: 900, align: 'center',
    })
  }

  /* 指针 */
  const a = angOf(frac)
  ctx.save()
  ctx.strokeStyle = over ? '#D32F2F' : '#C62828'
  ctx.lineWidth = Math.max(1.3, R * 0.045)
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x - Math.cos(a) * R * 0.08, y - Math.sin(a) * R * 0.08)
  ctx.lineTo(x + Math.cos(a) * R * 0.56, y + Math.sin(a) * R * 0.56)
  ctx.stroke()
  ctx.fillStyle = '#37474F'
  ctx.beginPath(); ctx.arc(x, y, R * 0.065, 0, Math.PI * 2); ctx.fill()
  ctx.restore()

  /* 表头字母与单位（字母在盘心下方，单位贴在弧线右端外） */
  txt(ctx, letter, x, y + R * 0.36, { color: '#263238', fs: Math.max(9, R * 0.26), weight: 900, align: 'center' })
  if (unit && unit !== letter) txt(ctx, unit, x + R * 0.86, y + R * 0.30, { color: '#5B6B78', fs: Math.max(6, R * 0.135), weight: 800, align: 'center' })
  /* 说明文字放在盘面之外的下方，不再挤进刻度里 */
  if (sub) txt(ctx, sub, x, boxTop + boxH + R * 0.24, { color: over ? '#C62828' : '#78909C', fs: Math.max(6.4, R * 0.155), weight: 800, align: 'center' })
}

/* ==================== 步骤 ① 表头特写 ==================== */
function stepHeadG(ctx, G, ui) {
  const R = Math.min(G.stageW * 0.22, 104)
  const cx = G.cx - G.stageW * 0.20
  const cy = G.stageTop + (G.stageBot - G.stageTop) * 0.42
  dialArt(ctx, {
    x: cx, y: cy, R, letter: 'G', unit: 'mA', frac: ui.dial, over: false,
    ticks: [[0, '0'], [0.5, '0.5'], [1, '1.0']],
    sub: '表头 G · 0 ~ 1.0 mA',
  })
  /* 三个参数卡 */
  const items = [
    ['满偏电流 Ig', '1.0 mA', '#7DD3FC'],
    ['表头内阻 Rg', `${RG} Ω`, '#A5D6A7'],
    ['满偏电压 Ug = Ig·Rg', `${f3(UG)} V`, '#FFD54F'],
  ]
  const bx = cx + R * 1.24
  let by = cy - R * 0.72
  for (const [k, v, col] of items) {
    darkPanel(ctx, bx, by, G.stageRight - 10 - bx, 30)
    txt(ctx, k, bx + 9, by + 11, { color: '#90A4AE', fs: 7.6, weight: 800 })
    txt(ctx, v, bx + 9, by + 24, { color: col, fs: 10.4, weight: 900, font: MONO })
    by += 36
  }
  /* 量程墙 */
  const wy = by + 4
  darkPanel(ctx, bx, wy, G.stageRight - 10 - bx, 40)
  txt(ctx, '量程墙：只能测 1 mA / 0.1 V', bx + 9, wy + 13, { color: '#FF8A80', fs: 7.8, weight: 900 })
  txt(ctx, '再大 → 表头线圈烧断，必须改装', bx + 9, wy + 28, { color: '#CFD8DC', fs: 7.6, weight: 700 })
}

/* ==================== 步骤 ②③ 改装原理示意 ==================== */
function stepConvert(ctx, G, ui, mode) {
  const R = Math.min(G.stageW * 0.20, 96)
  const cx = G.cx - G.stageW * 0.22
  const cy = G.stageTop + (G.stageBot - G.stageTop) * 0.42
  const Ifs = mode === 'amp' ? A_SET[0] : V_SET[1]
  const conv = mode === 'amp'
    ? { letter: 'A', unit: 'A', range: `0 ~ ${Ifs} A`, ticks: [[0, '0'], [0.5, '0.30'], [1, '0.6']] }
    : { letter: 'V', unit: 'V', range: `0 ~ ${Ifs} V`, ticks: [[0, '0'], [0.5, '1.5'], [1, '3.0']] }
  dialArt(ctx, {
    x: cx, y: cy, R, letter: conv.letter, unit: conv.unit, frac: ui.dial,
    ticks: conv.ticks, sub: `改装后 ${conv.range}`,
  })

  /* 内部接线示意（右侧） */
  const bx = cx + R * 1.20
  const bw = G.stageRight - 8 - bx
  const bh = Math.min(210, G.stageBot - G.stageTop - 4)
  const by = G.stageTop + 2
  darkPanel(ctx, bx, by, bw, bh)
  const s = Math.max(0.66, Math.min(1.05, bw / 200))
  const gx = bx + bw * 0.28
  const gy = by + bh * 0.42
  const gr = 17 * s
  const topY = gy - gr - 22 * s
  const botY = gy + gr + 30 * s
  const rx = bx + bw * 0.72
  /* 表头 G 方框 */
  const boxH = mode === 'amp' ? gr * 3.0 : gr * 2
  rr(ctx, gx - gr * 1.5, gy - boxH / 2, gr * 3, boxH, 5)
  ctx.fillStyle = 'rgba(125,211,252,0.14)'; ctx.fill()
  ctx.strokeStyle = '#7DD3FC'; ctx.lineWidth = 1.4; ctx.stroke()
  txt(ctx, 'G', gx, gy - boxH * 0.12, { color: '#7DD3FC', fs: 12 * s, weight: 900, align: 'center' })
  if (mode === 'amp') {
    txt(ctx, `Rg ${RG} Ω`, gx, gy + boxH * 0.32, { color: '#A5D6A7', fs: 7.2 * s, weight: 800, align: 'center' })
  } else {
    txt(ctx, `Rg ${RG} Ω`, gx, gy + gr + 11 * s, { color: '#A5D6A7', fs: 7.2 * s, weight: 800, align: 'center' })
  }

  if (mode === 'amp') {
    txt(ctx, '并联分流', bx + 8, by + 15, { color: '#FFE082', fs: 7.8, weight: 900 })
    ctx.save()
    ctx.strokeStyle = ui.on ? '#FFD54F' : '#546E7A'; ctx.lineWidth = 1.6 * s; ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(gx, gy - boxH / 2); ctx.lineTo(gx, topY); ctx.lineTo(rx, topY); ctx.lineTo(rx, gy - 9 * s)
    ctx.moveTo(rx, gy + 9 * s); ctx.lineTo(rx, botY); ctx.lineTo(gx, botY); ctx.lineTo(gx, gy + boxH / 2)
    ctx.stroke()
    ctx.restore()
    symResistor(ctx, rx, gy, { scale: s * 0.95, ink: ui.on ? '#FFD54F' : '#90A4AE', fill: '#0E1A2E' })
    txt(ctx, `Rs ${RsFor(Ifs).toFixed(4)} Ω`, rx, gy - gr - 8 * s, { color: '#FFD54F', fs: 7.4 * s, weight: 900, align: 'center' })
    txt(ctx, `I = ${f3(Ifs)} A`, bx + 8, gy - gr - 34 * s, { color: '#FF8A80', fs: 8.2, weight: 900 })
    txt(ctx, `Ig = 1.0 mA`, gx, botY + 15 * s, { color: '#7DD3FC', fs: 7.6 * s, weight: 900, align: 'center' })
    txt(ctx, `Is = ${f3(Ifs - IG)} A`, rx, botY + 15 * s, { color: '#FFD54F', fs: 7.6 * s, weight: 900, align: 'center' })
    txt(ctx, `n = ${(Ifs / IG).toFixed(0)} · R内 = ${RconvAmp(Ifs).toFixed(3)} Ω`, bx + 8, by + bh - 8, { color: '#A5D6A7', fs: 7.4 * s, weight: 800 })
  } else {
    txt(ctx, '串联分压', bx + 8, by + 15, { color: '#FFE082', fs: 7.8, weight: 900 })
    ctx.save()
    ctx.strokeStyle = ui.on ? '#FFD54F' : '#546E7A'; ctx.lineWidth = 1.6 * s; ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(bx + bw * 0.06, gy); ctx.lineTo(gx - gr * 1.5, gy)
    ctx.moveTo(gx + gr * 1.5, gy); ctx.lineTo(rx - 18 * s, gy)
    ctx.moveTo(rx + 18 * s, gy); ctx.lineTo(bx + bw * 0.94, gy)
    ctx.stroke()
    ctx.restore()
    symResistor(ctx, rx, gy, { scale: s * 0.95, ink: ui.on ? '#FFD54F' : '#90A4AE', fill: '#0E1A2E' })
    txt(ctx, `Rf ${RfFor(Ifs)} Ω`, rx, gy + gr + 14 * s, { color: '#FFD54F', fs: 7.4 * s, weight: 900, align: 'center' })
    txt(ctx, `Ug = ${f3(UG)} V`, gx, gy - gr - 10 * s, { color: '#7DD3FC', fs: 7.4 * s, weight: 900, align: 'center' })
    txt(ctx, `U_Rf = ${f3(Ifs - UG)} V`, rx, gy - gr - 10 * s, { color: '#FFD54F', fs: 7.4 * s, weight: 900, align: 'center' })
    txt(ctx, `U = ${f3(Ifs)} V`, bx + 8, gy - gr - 42 * s, { color: '#FF8A80', fs: 8.2, weight: 900 })
    txt(ctx, `n = ${(Ifs / UG).toFixed(0)} · RV = ${RconvVolt(Ifs)} Ω`, bx + 8, by + bh - 8, { color: '#A5D6A7', fs: 7.4 * s, weight: 800 })
  }
}
/* ==================== 步骤 ④ 校准台 ==================== */
export function drawCalBench(ctx, G, ui) {
  const LG = calGeom(G)
  const { s, xL, xR, yT, yB, hBat, hSw, hMet, battX, swX, convX, stdX } = LG
  const on = ui.on
  const over = ui.c.over
  const wireOn = on ? (over ? '#F87171' : '#38BDF8') : '#546E7A'
  const lw = 1.9 + 0.9 * s

  ctx.save()
  ctx.strokeStyle = wireOn; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  if (on) { ctx.shadowColor = over ? 'rgba(248,113,113,0.75)' : 'rgba(56,189,248,0.7)'; ctx.shadowBlur = 7 }
  ctx.beginPath()
  ctx.moveTo(xL, yB); ctx.lineTo(battX - hBat, yB)
  ctx.moveTo(battX + hBat, yB); ctx.lineTo(swX - hSw, yB)
  ctx.moveTo(swX + hSw, yB); ctx.lineTo(convX - hMet, yB)
  ctx.moveTo(convX + hMet, yB); ctx.lineTo(stdX - hMet, yB)
  ctx.moveTo(stdX + hMet, yB); ctx.lineTo(xR, yB); ctx.lineTo(xR, yT)
  ctx.moveTo(xR, yT); ctx.lineTo(LG.bxR, yT)
  const lead = darkRheoLeadLeft(LG)
  ctx.moveTo(lead[0].x, lead[0].y)
  for (let i = 1; i < lead.length; i++) ctx.lineTo(lead[i].x, lead[i].y)
  ctx.lineTo(xL, yT); ctx.lineTo(xL, yB)
  ctx.stroke()
  ctx.restore()

  /* 器件 */
  const ink = on ? '#E6EEF5' : '#90A4AE'
  symBattery(ctx, battX, yB, { n: 2, scale: s * 0.94, ink })
  txt(ctx, `电池组 ${f2(E_AMP)} V`, battX, yB + 20 * s, { color: on ? '#CFD8DC' : '#90A4AE', fs: 7.6 * s, weight: 800, align: 'center' })
  drawSwitchSym(ctx, swX, yB, ui.lever, s, on ? '#81C784' : '#B0BEC5')
  txt(ctx, on ? '开关（闭合）' : '开关（断开）', swX, yB + 20 * s, { color: on ? '#A5D6A7' : '#90A4AE', fs: 7.6 * s, weight: 800, align: 'center' })

  /* 两只表：改装表（左，带 ssp 主题）+ 标准表 */
  const mr = Math.min(19 * s, (yB - yT) * 0.20)
  dialArt(ctx, {
    x: convX, y: yB - mr * 0.10, R: mr, letter: 'A', unit: 'A',
    frac: on ? ui.c.frac : 0, over, ticks: [[0, '0'], [0.5, '0.3'], [1, '0.6']],
    sub: `改装 ${f3(A_SET[0])} A`,
  })
  dialArt(ctx, {
    x: stdX, y: yB - mr * 0.10, R: mr, letter: 'A', unit: 'A',
    frac: on ? Math.min(1.04, ui.c.I / A_SET[0]) : 0,
    over: on && ui.c.I > A_SET[0] * 1.05,
    ticks: [[0, '0'], [0.5, '0.3'], [1, '0.6']], sub: '标准表',
  })
  txt(ctx, `读数 ${on ? f3(ui.c.read) : '0.000'} A`, convX, yB - mr * 0.10 + mr * 1.62, { color: over ? '#F87171' : '#FFD54F', fs: 8 * s, weight: 900, align: 'center' })
  txt(ctx, `读数 ${on ? f3(ui.c.I) : '0.000'} A`, stdX, yB - mr * 0.10 + mr * 1.62, { color: '#A5D6A7', fs: 8 * s, weight: 900, align: 'center' })

  /* 滑变 */
  drawDarkRheostat(ctx, LG, { r: ui.r, on, hl: 0, clock: ui.clock || 0 })
  txt(ctx, `滑动变阻器（限流）R₁ = ${f2(ui.rr)} Ω`, G.cx, LG.yBox + 20 * s, {
    color: on ? '#FFD54F' : '#B0BEC5', fs: fitFs(ctx, '滑动变阻器（限流）R₁ = 0.00 Ω', 8.4 * s, LG.loopW * 0.66), weight: 900, align: 'center',
  })
  if (G.k > 0.8) {
    txt(ctx, '一上一下 · 接入段 A→P', G.cx, LG.yBox + 32 * s, { color: on ? '#FFE082' : '#78909C', fs: 7.6 * s, weight: 800, align: 'center' })
  }

  /* 流动点 */
  if (on) {
    const ax0 = darkRheoAx(LG, ui.r)
    const pts = [
      { x: battX + hBat, y: yB }, { x: swX - hSw, y: yB }, { x: swX + hSw, y: yB },
      { x: convX - hMet, y: yB }, { x: convX + hMet, y: yB },
      { x: stdX - hMet, y: yB }, { x: stdX + hMet, y: yB }, { x: xR, y: yB }, { x: xR, y: yT },
      ...darkRheoFlow(LG, ax0),
      { x: xL, y: yT }, { x: xL, y: yB }, { x: battX - hBat, y: yB },
    ]
    dotsAlong(ctx, pts, { gap: 24, phase: ui.flow || 0, color: '#FF5252', r: 2.0 * s, alpha: 0.95 })
    dotsAlong(ctx, pts, { gap: 31, phase: ui.flow || 0, color: '#FFD54F', r: 1.6 * s, alpha: 0.85, rev: true })
    arrowHead(ctx, (battX + hBat + swX - hSw) / 2, yB + 9 * s, 'r', '#FF8A80')
    arrowHead(ctx, xR + 9 * s, (yT + yB) / 2, 'u', '#FF8A80')
  }

  /* 超量程警示 */
  if (over) {
    const wy = yT - 30 * s
    rr(ctx, G.cx - 92, wy - 12, 184, 24, 12)
    ctx.fillStyle = 'rgba(198,40,40,0.92)'; ctx.fill()
    txt(ctx, '⚠ 超量程：指针打表，立即断开开关', G.cx, wy + 1, { color: '#FFF', fs: 8.4, weight: 900, align: 'center' })
  }
}

/* ==================== 右侧面板 ==================== */
function drawPanel(ctx, G, step, t, ui, TL) {
  const x = G.panelX
  const y = G.top + 62
  const w = G.PW
  const h = G.bottom - 40 - y
  darkPanel(ctx, x, y, w, h)
  const px = x + 12
  let py = y + 18
  const line = (s2, o = {}) => { txt(ctx, s2, o.x ?? px, py, { color: o.color ?? '#CFD8DC', fs: o.fs ?? 8.4, weight: o.weight ?? 700, font: o.mono ? MONO : undefined }); py += o.gap ?? 15 }
  const head = (s2, color) => {
    py += 3
    txt(ctx, s2, px, py, { color, fs: 9.2, weight: 900 })
    py += 15
  }

  if (step === 0) {
    head('① 表头 G 是什么', '#7DD3FC')
    line('只能流过 1.0 mA、只能承受 0.1 V', { color: '#E6EEF5' })
    line('超了就烧线圈 —— 所以要改装', { color: '#FF8A80' })
    head('三个参数（全课都从这三个数推）', '#A5D6A7')
    line(`Ig = 1.0 mA`, { mono: true, color: '#7DD3FC' })
    line(`Rg = ${RG} Ω`, { mono: true, color: '#A5D6A7' })
    line(`Ug = Ig·Rg = ${f3(UG)} V`, { mono: true, color: '#FFD54F' })
    head('改装思路只有两条', '#FFD54F')
    line('测大电流 → 并一个小电阻分流', { color: '#CFD8DC' })
    line('测大电压 → 串一个大电阻分压', { color: '#CFD8DC' })
    line('表头本身一个也不改，只加「帮手电阻」', { color: '#90A4AE', fs: 8 })
  } else if (step === 1) {
    const Ifs = A_SET[0]
    head('② 改装电流表：并一个 Rs', '#FFD54F')
    line(`n = Ifs/Ig = ${(Ifs / IG).toFixed(0)} 倍`, { mono: true, color: '#FFD54F' })
    line(`Rs = Rg/(n−1) = ${RsFor(Ifs).toFixed(4)} Ω`, { mono: true, color: '#FFD54F' })
    line(`I = Ig + Is → Is 承担 ${(100 * (1 - 1 / (Ifs / IG))).toFixed(1)}%`, { color: '#E6EEF5', fs: 8 })
    head('改装后内阻变小', '#A5D6A7')
    line(`R内 = Rs∥Rg = Rg/n = ${RconvAmp(Ifs).toFixed(3)} Ω`, { mono: true, color: '#A5D6A7' })
    line('原 100 Ω → 0.167 Ω，比原来小 600 倍', { color: '#90A4AE', fs: 8 })
    head('结论', '#7DD3FC')
    line('量程扩 n 倍，内阻缩到 1/n', { color: '#E6EEF5' })
    line('并联 → 对被测电路「分流影响」变小', { color: '#90A4AE', fs: 8 })
  } else if (step === 2) {
    const Ufs = V_SET[1]
    head('③ 改装电压表：串一个 Rf', '#FFD54F')
    line(`n = Ufs/Ug = ${(Ufs / UG).toFixed(0)} 倍`, { mono: true, color: '#FFD54F' })
    line(`Rf = U/Ig − Rg = ${RfFor(Ufs)} Ω`, { mono: true, color: '#FFD54F' })
    line(`Ug 只占 ${(100 * UG / Ufs).toFixed(1)}%，其余压在 Rf 上`, { color: '#E6EEF5', fs: 8 })
    head('改装后内阻变大', '#A5D6A7')
    line(`RV = Rg + Rf = U/Ig = ${RconvVolt(Ufs)} Ω`, { mono: true, color: '#A5D6A7' })
    line('15 V 档同理：Rf = 15/1mA − 100 Ω = 14.9 kΩ', { color: '#90A4AE', fs: 7.8 })
    head('结论', '#7DD3FC')
    line('量程扩 n 倍，内阻也扩 n 倍', { color: '#E6EEF5' })
    line('串联 → 对被测电路「分压影响」变小', { color: '#90A4AE', fs: 8 })
  } else {
    head('④ 校准：标准表说了算', '#7DD3FC')
    line('同一回路里两只表同时读数，才有可比性', { color: '#E6EEF5', fs: 8 })
    line(`标准表 = 真值 I，改装表 = 被检读数 I′`, { color: '#CFD8DC', mono: true, fs: 8 })
    head('偏差', '#FFD54F')
    line('δ = (I′ − I)/I × 100%', { mono: true, color: '#FFD54F' })
    line('|δ| ≤ 2.5% 判合格', { color: '#A5D6A7' })
    head('本台真能校到哪', '#FF8A80')
    const rg = ampCircuit({ Ifs: A_SET[0], rr: 0 })
    line(`滑变 0 Ω 时 I = ${rg.I.toFixed(2)} A（表会烧）`, { color: '#FF8A80', fs: 8 })
    line('所以先置最大阻值，再慢慢减小', { color: '#FFE082', fs: 8 })
    head('当前读数', '#7DD3FC')
    line(`标准 ${ui.on ? f3(ui.c.I) : '0.000'} A · 改装 ${ui.on ? f3(ui.c.read) : '0.000'} A`, { mono: true, color: '#E6EEF5' })
    line(`δ = ${ui.on ? `${ui.c.errPct >= 0 ? '+' : ''}${ui.c.errPct.toFixed(2)}%` : '—'}`, { mono: true, color: Math.abs(ui.c.errPct) <= 2.5 ? '#A5D6A7' : '#FF8A80' })
  }

  /* 底部：校准五点进度（第④步） */
  if (step === 3) {
    const pts = ampPoints(A_SET[0])
    const by2 = y + h - 52
    txt(ctx, '校准点（量程的 25/50/75/100%）', px, by2, { color: '#90A4AE', fs: 7.8, weight: 800 })
    pts.forEach((p, i) => {
      const on2 = t >= (TL?.PT?.[i] ?? 99)
      const cxx = px + 6 + i * ((w - 24) / 4)
      ctx.save()
      ctx.fillStyle = on2 ? '#FFD54F' : 'rgba(255,255,255,0.14)'
      ctx.beginPath(); ctx.arc(cxx, by2 + 18, 4.2, 0, Math.PI * 2); ctx.fill()
      ctx.restore()
      txt(ctx, p.I.toFixed(2), cxx, by2 + 32, { color: on2 ? '#FFD54F' : '#607D8B', fs: 7.2, weight: 800, align: 'center' })
    })
  }
}

/* ==================== 总装 ==================== */
export function drawScene(ctx, L, step, t, ui, { TL, title, chips, captions, captionDur } = {}) {
  const G = ecGeom(L)
  drawGvDarkSpace(ctx, L)
  drawTopBar(ctx, G, title, chips)

  const arr = captions || []
  const ci = arr.length ? Math.min(arr.length - 1, Math.floor((t / (captionDur || 10)) * arr.length)) : 0
  if (arr.length) {
    const cap = `▸ ${arr[ci]}`
    const capMaxW = G.panelX - 10 - (L.left + 16)
    txt(ctx, cap, L.left + 16, L.top + L.H - 14, { color: '#B0C4D0', fs: fitFs(ctx, cap, 9.2, capMaxW), weight: 700 })
  }

  topPills(ctx, G, ui.pills)
  if (step === 0) stepHeadG(ctx, G, ui)
  else if (step === 1) stepConvert(ctx, G, ui, 'amp')
  else if (step === 2) stepConvert(ctx, G, ui, 'volt')
  else drawCalBench(ctx, G, ui)
  drawPanel(ctx, G, step, t, ui, TL)
}

export { rrOfRatio }