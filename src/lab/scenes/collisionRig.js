/**
 * collisionRig.js — 「碰撞实验室」共享写实画法（Tab1 暗场抖音风 / Tab2 亮色 PhET 风共用）
 *
 * 设计坐标：基准 700×500（与 energyRig / momentumRig 同源），实际按 min(h/500, w/700) 缩放。
 * 几何：水平光滑轨道 0–10 m（x = 0..TRACK_LEN），轨面 y = C_TRACK_TOP(126)；
 *       两球骑在轨面上（球心 y = 轨面 − r_px）；轨道正面印刻度（0.5 m 小格、1 m 大格带数字）。
 * 右侧 300 px 信息卡栏（panelX = right − 16 − 300）；左带留给器材。
 * 小球：A 红、B 蓝（PhET 球面编号）；半径 r = ballRadius(m)·ppc；e 越小描边越粗（PhET 弹性层约定）。
 */
import { rr, txt, FONT, MONO } from './densityRig.js'
import { drawEnergyRoom, drawECards, drawEStatus, drawETag, drawEPanel } from './energyRig.js'
import { TRACK_LEN, X1_START, X2_START, ballRadius } from './collisionModel.js'

export const C_TRACK_TOP = 126
export const C_RAIL_H = 16
export const C_TABLE_T = 176
export const C_PANEL_W = 300

/** 与 momentumLayout / energyLayout 同源：H 基准 500、W ≥ 700 */
export function collisionLayout(w, h) {
  const k = Math.min(h / 500, w / 700) || 1
  const W = w / k
  const H = h / k
  return { k, W, H, left: -W / 2, right: W / 2, top: -H / 2, bottom: H / 2 }
}

/** 左带（轨道 0–10 m）+ 右栏（300 px） */
export function cGeom(L, { panel = true, panelW = C_PANEL_W } = {}) {
  const panelX = L.right - 16 - panelW
  const x0 = L.left + 20
  const x1 = panel ? panelX - 14 : L.right - 24
  const ppc = (x1 - x0) / TRACK_LEN
  return {
    panelX, panelW, x0, x1, ppc,
    px: (m) => x0 + m * ppc,
    trackTop: C_TRACK_TOP, railH: C_RAIL_H, tableT: C_TABLE_T,
    arrowK: ppc * 0.6, // 速度矢量 px / (m/s)
    momK: ppc * 0.25, // 动量矢量 px / (kg·m/s)
  }
}

/* ================================================================== */
/* 背景：亮色 PhET 画布（浅蓝灰网格 + 浅木色实验台）                      */
/* ================================================================== */
export function drawCLightRoom(ctx, L) {
  const g = ctx.createLinearGradient(0, L.top, 0, L.bottom)
  g.addColorStop(0, '#F3F7FB'); g.addColorStop(0.55, '#E6EEF6'); g.addColorStop(1, '#D8E4F0')
  ctx.fillStyle = g; ctx.fillRect(L.left, L.top, L.W, L.H)
  // 淡网格（PhET 画布感）
  ctx.save()
  ctx.strokeStyle = 'rgba(120,144,156,0.11)'; ctx.lineWidth = 0.8
  for (let x = L.left + 40; x < L.right; x += 40) { ctx.beginPath(); ctx.moveTo(x, L.top); ctx.lineTo(x, L.bottom); ctx.stroke() }
  for (let y = L.top + 40; y < L.bottom; y += 40) { ctx.beginPath(); ctx.moveTo(L.left, y); ctx.lineTo(L.right, y); ctx.stroke() }
  ctx.restore()
  const T = C_TABLE_T
  // 地面
  ctx.fillStyle = '#C7D5E3'; ctx.fillRect(L.left, T + 26, L.W, Math.max(0, L.bottom - T - 26))
  // 台面
  const tg = ctx.createLinearGradient(0, T - 10, 0, T + 2)
  tg.addColorStop(0, '#F5ECDC'); tg.addColorStop(1, '#E4D5BD')
  ctx.fillStyle = tg; rr(ctx, L.left, T - 10, L.W, 12, 2); ctx.fill()
  // 台沿 + 挡板
  const eg = ctx.createLinearGradient(0, T + 2, 0, T + 12)
  eg.addColorStop(0, '#DAC9AC'); eg.addColorStop(1, '#C5B190')
  ctx.fillStyle = eg; rr(ctx, L.left, T + 2, L.W, 10, 2); ctx.fill()
  ctx.fillStyle = '#B4A07E'; ctx.fillRect(L.left, T + 12, L.W, 14)
  ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(L.left + 4, T - 9, L.W - 8, 1.4)
}

/* ================================================================== */
/* 轨道 + 刻度尺 + 端部缓冲挡块 + 支腿                                   */
/* ================================================================== */
export function drawCTrack(ctx, G, dark) {
  const { x0, x1, trackTop: y, railH: h } = G
  const legTop = y + h
  const legBot = G.tableT - 10
  // 支腿（距两端各约 1.1 m）
  for (const lx of [G.px(1.1), G.px(TRACK_LEN - 1.1)]) {
    const lg = ctx.createLinearGradient(lx - 4, 0, lx + 4, 0)
    lg.addColorStop(0, dark ? '#607D8B' : '#90A4AE'); lg.addColorStop(1, dark ? '#263238' : '#546E7A')
    ctx.fillStyle = lg; rr(ctx, lx - 4, legTop, 8, legBot - legTop + 2, 2); ctx.fill()
    ctx.fillStyle = dark ? '#1C262B' : '#78909C'; rr(ctx, lx - 9, legBot - 2, 18, 4.5, 2); ctx.fill()
  }
  // 端部缓冲挡块
  ctx.fillStyle = dark ? '#263238' : '#607D8B'
  rr(ctx, x0 - 10, y - 5, 8, h + 10, 2.5); ctx.fill()
  rr(ctx, x1 + 2, y - 5, 8, h + 10, 2.5); ctx.fill()
  // 轨体
  const rg = ctx.createLinearGradient(0, y, 0, y + h)
  if (dark) {
    rg.addColorStop(0, '#ECEFF1'); rg.addColorStop(0.2, '#B0BEC5'); rg.addColorStop(0.58, '#78909C'); rg.addColorStop(1, '#546E7A')
  } else {
    rg.addColorStop(0, '#FFFFFF'); rg.addColorStop(0.24, '#DCE7EF'); rg.addColorStop(0.62, '#B3C4D3'); rg.addColorStop(1, '#8FA3B5')
  }
  rr(ctx, x0 - 4, y, x1 - x0 + 8, h, 3.5); ctx.fillStyle = rg; ctx.fill()
  ctx.strokeStyle = dark ? 'rgba(15,25,32,0.7)' : 'rgba(55,71,79,0.6)'; ctx.lineWidth = 0.9; ctx.stroke()
  // 顶面高光
  ctx.fillStyle = dark ? 'rgba(255,255,255,0.6)' : 'rgba(255,255,255,0.85)'
  ctx.fillRect(x0 - 2, y + 1.3, x1 - x0 + 4, 1.6)
  // 刻度（0.5 m 小格、1 m 大格）：画在轨体正面下沿
  const tickCol = dark ? 'rgba(15,25,32,0.8)' : 'rgba(38,50,56,0.82)'
  ctx.save(); ctx.strokeStyle = tickCol; ctx.lineWidth = 0.8
  for (let i = 0; i <= TRACK_LEN * 2; i += 1) {
    const tx = G.px(i / 2)
    const major = i % 2 === 0
    ctx.beginPath(); ctx.moveTo(tx, y + h - (major ? 6.4 : 3.6)); ctx.lineTo(tx, y + h - 0.9); ctx.stroke()
  }
  ctx.restore()
  // 整米数字
  for (let m = 0; m <= TRACK_LEN; m += 1) {
    txt(ctx, String(m), G.px(m), y + h + 10, { color: dark ? '#B0BEC5' : '#455A64', fs: 7.4, weight: 800, align: 'center' })
  }
  // 单位 x / m 放左端上方（右端上方让给球 B 碰后的速度 / 动量标签）
  txt(ctx, 'x / m', x0 - 2, y - 9, { color: dark ? '#B0BEC5' : '#546E7A', fs: 7.4, weight: 800, align: 'left' })
}

/* ================================================================== */
/* 小球（A 红 / B 蓝）                                                   */
/* ================================================================== */
export const BALL_PAL = {
  A: { hi: '#FF9E94', mid: '#E53935', dark: '#8E1B1B', rim: '#B71C1C' },
  B: { hi: '#8CB8FF', mid: '#1E88E5', dark: '#0D3C61', rim: '#1565C0' },
}

export function drawBall(ctx, cx, cy, R, kind, label, e = 1) {
  const P = BALL_PAL[kind]
  // 轨面影子
  ctx.save(); ctx.fillStyle = 'rgba(0,0,0,0.20)'
  ctx.beginPath(); ctx.ellipse(cx, cy + R - 0.8, R * 0.86, 2.4, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore()
  // 球体
  const g = ctx.createRadialGradient(cx - R * 0.36, cy - R * 0.4, R * 0.1, cx, cy, R * 1.06)
  g.addColorStop(0, P.hi); g.addColorStop(0.5, P.mid); g.addColorStop(1, P.dark)
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill()
  // e 越小描边越粗（PhET：描边粗细代表弹性层）
  ctx.save()
  ctx.lineWidth = 1.1 + 3.2 * (1 - Math.max(0, Math.min(1, e)))
  ctx.strokeStyle = P.rim; ctx.stroke()
  ctx.restore()
  // 高光
  ctx.save(); ctx.fillStyle = 'rgba(255,255,255,0.45)'
  ctx.beginPath(); ctx.ellipse(cx - R * 0.34, cy - R * 0.42, R * 0.26, R * 0.15, -0.6, 0, Math.PI * 2); ctx.fill(); ctx.restore()
  if (label) txt(ctx, label, cx, cy + 0.5, { color: '#FFFFFF', fs: Math.min(Math.max(R * 1.02, 8), 19), weight: 900, align: 'center' })
}

/* ================================================================== */
/* 箭头（速度 / 动量）                                                    */
/* ================================================================== */
function drawHArrow(ctx, x, y, len, col, lw = 2.2) {
  if (Math.abs(len) < 1.2) return
  const s = Math.sign(len)
  const tip = x + len
  ctx.save()
  ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(tip - s * 7.5, y); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(tip, y); ctx.lineTo(tip - s * 9, y - 4.4); ctx.lineTo(tip - s * 9, y + 4.4); ctx.closePath(); ctx.fill()
  ctx.restore()
}

function fmtSigned(v, digits = 2) {
  if (Math.abs(v) < 0.005) return '0'
  return `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(digits)}`
}

function drawVecRow(ctx, cx, cy, len, v, name, pal, colPos, colNeg, fs, lim = {}) {
  // 起点在球心；标签放在箭头尖端外侧。
  // lim.xMin / lim.xMax：轨道左右边界（设计坐标），箭头不得越过；
  //   标签放不下时：有 lim.labelAbove → 把标签移到球（行）上方居中（近端壁的球用）；否则截短箭头给标签让位
  const xMin = lim.xMin ?? -1e9
  const xMax = lim.xMax ?? 1e9
  const label = `${name} ${fmtSigned(v, 2)}`
  if (Math.abs(len) < 2) {
    txt(ctx, `${name} 0`, Math.min(cx + 12, xMax - 4), cy, { color: pal.muted, fs: fs - 0.4, weight: 800, align: 'left' })
    return
  }
  ctx.save(); ctx.font = `900 ${fs}px ${FONT}`
  const tw = ctx.measureText(label).width
  ctx.restore()
  const s = Math.sign(len)
  const col = v > 0 ? colPos : colNeg
  const fits = s > 0 ? cx + len + 5 + tw <= xMax : cx + len - 5 - tw >= xMin
  let L = len
  let above = false
  if (!fits) {
    if (lim.labelAbove) {
      above = true
      L = s > 0 ? Math.min(len, Math.max(6, xMax - cx - 4)) : Math.max(len, Math.min(-6, xMin - cx + 4))
    } else {
      const maxTip = s > 0 ? xMax - tw - 6 : xMin + tw + 6
      L = s > 0 ? Math.min(len, Math.max(4, maxTip - cx)) : Math.max(len, Math.min(-4, maxTip - cx))
    }
  }
  drawHArrow(ctx, cx, cy, L, col, 2.3)
  const tip = cx + L
  if (above) txt(ctx, label, cx, cy - lim.labelAbove, { color: col, fs, weight: 900, align: 'center' })
  else txt(ctx, label, s > 0 ? tip + 5 : tip - 5, cy - 0.5, { color: col, fs, weight: 900, align: s > 0 ? 'left' : 'right' })
}

/**
 * 画舞台：背景 + 轨道 + 质心 × + 两球 + 碰撞闪光 + 速度箭头（+ 可选动量箭头）
 * o = { theme:'light'|'dark', parts:{track,ball1,ball2,com}, m1, m2, e, x1, x2, v1, v2,
 *       showVec, showMom, showCom, flash, minFont }
 */
export function drawCollisionStage(ctx, L, G, o) {
  const dark = o.theme !== 'dark'
  if (dark) drawCLightRoom(ctx, L)
  else drawEnergyRoom(ctx, L)
  const parts = o.parts || { track: true, ball1: true, ball2: true, com: true }
  if (!parts.track) return
  drawCTrack(ctx, G, !dark)
  const y = G.trackTop
  const m1 = o.m1 ?? 1; const m2 = o.m2 ?? 1
  const r1 = ballRadius(m1) * G.ppc; const r2 = ballRadius(m2) * G.ppc
  const x1 = o.x1 ?? X1_START; const x2 = o.x2 ?? X2_START
  const c1 = G.px(x1); const c2 = G.px(x2)
  const y1 = y - r1; const y2 = y - r2
  const pal = dark
    ? { pos: '#2E7D32', neg: '#C62828', mom: '#6A1B9A', com: '#263238', muted: '#78909C' }
    : { pos: '#69F0AE', neg: '#FF8A80', mom: '#E1BEE7', com: '#ECEFF1', muted: '#B0BEC5' }
  const fs = Math.max(7, Math.min(G.ppc * 0.19, 10.5))

  // 粘合同速（e = 0 碰后）：两球贴合、速度相同 → 逐球标签必然叠在一起，改为「箭头抬到球顶上方 + 一行合并标签」
  // 粘合时整条标注带（速度合并标签 → 质心 × → 动量行）要往上让位，避免「质心 ×」压在速度标签上
  const v1v = o.v1 ?? 0; const v2v = o.v2 ?? 0
  const stuck = parts.ball1 && parts.ball2 && Math.abs(c2 - c1) <= r1 + r2 + 2.5 && Math.abs(v1v - v2v) < 1e-6 && Math.abs(v1v) > 1e-6
  const lim = { xMin: G.x0 - 4, xMax: G.x1 + 6 }
  const comLift = stuck ? 52 : 34

  // 质心 ×（球上方）
  if (parts.com && o.showCom) {
    const xcm = (m1 * x1 + m2 * x2) / (m1 + m2)
    const cx = G.px(xcm)
    const cy0 = y - Math.max(r1, r2) - comLift
    ctx.save(); ctx.strokeStyle = pal.com; ctx.lineWidth = 1.9
    ctx.beginPath(); ctx.moveTo(cx - 4.6, cy0 - 4.6); ctx.lineTo(cx + 4.6, cy0 + 4.6)
    ctx.moveTo(cx + 4.6, cy0 - 4.6); ctx.lineTo(cx - 4.6, cy0 + 4.6); ctx.stroke(); ctx.restore()
    txt(ctx, '质心', cx, cy0 - 12.5, { color: pal.com, fs: Math.max(6.8, fs - 1.4), weight: 800, align: 'center' })
  }

  // 两球
  if (parts.ball1) drawBall(ctx, c1, y1, r1, 'A', 'A', o.e ?? 1)
  if (parts.ball2) drawBall(ctx, c2, y2, r2, 'B', 'B', o.e ?? 1)

  // 碰撞闪光
  if (o.flash > 0) {
    const fx = G.px((x1 + x2) / 2)
    const fy = y - Math.max(r1, r2)
    const fr = Math.max(r1, r2) * 2.3
    const gr = ctx.createRadialGradient(fx, fy, 1, fx, fy, fr)
    gr.addColorStop(0, `rgba(255,241,118,${0.92 * o.flash})`); gr.addColorStop(1, 'rgba(255,241,118,0)')
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(fx, fy, fr, 0, Math.PI * 2); ctx.fill()
    txt(ctx, '碰撞！', fx, fy - fr - 4, { color: dark ? '#E65100' : '#FFE082', fs: 10.5, weight: 900, align: 'center' })
  }

  // 速度矢量（从球心出发，向右为正）
  if (o.showVec !== false && parts.ball1 && parts.ball2) {
    const AK = G.arrowK
    if (stuck) {
      const yTop = Math.min(y1 - r1, y2 - r2) - 6 // 贴近球顶，给上方「质心 ×」留出空位
      const col = v1v >= 0 ? pal.pos : pal.neg
      drawHArrow(ctx, c1, yTop, v1v * AK, col, 2.2)
      drawHArrow(ctx, c2, yTop, v2v * AK, col, 2.2)
      txt(ctx, `v₁ = v₂ = ${fmtSigned(v1v, 2)} m/s（粘合同速）`, (c1 + c2) / 2, yTop - 8, { color: col, fs, weight: 900, align: 'center' })
    } else {
      drawVecRow(ctx, c1, y1, v1v * AK, v1v, 'v₁', pal, pal.pos, pal.neg, fs, { ...lim, labelAbove: r1 + fs + 3 })
      drawVecRow(ctx, c2, y2, v2v * AK, v2v, 'v₂', pal, pal.pos, pal.neg, fs, { ...lim, labelAbove: r2 + fs + 3 })
    }
  }

  // 动量矢量（球顶上方一行，紫色）
  if (o.showMom && parts.ball1 && parts.ball2) {
    const MK = G.momK
    const my = y - Math.max(r1, r2) - (o.showCom && parts.com ? comLift + 30 : 16)
    const p1 = m1 * v1v; const p2 = m2 * v2v
    if (stuck) {
      drawHArrow(ctx, c1, my, p1 * MK, pal.mom, 2.1)
      drawHArrow(ctx, c2, my, p2 * MK, pal.mom, 2.1)
      txt(ctx, `p₁ ${fmtSigned(p1)} ｜ p₂ ${fmtSigned(p2)}`, (c1 + c2) / 2, my - 9, { color: pal.mom, fs: fs - 0.6, weight: 900, align: 'center' })
    } else {
      drawVecRow(ctx, c1, my, p1 * MK, p1, 'p₁', pal, pal.mom, pal.mom, fs - 0.6, { ...lim, labelAbove: fs + 6 })
      drawVecRow(ctx, c2, my, p2 * MK, p2, 'p₂', pal, pal.mom, pal.mom, fs - 0.6, { ...lim, labelAbove: fs + 6 })
    }
  }
}

/* ================================================================== */
/* 卡片：通用的「a / b 双横条」对照图（p前 vs p后 / Ek前 vs Ek后）         */
/* ================================================================== */
/**
 * rows: [{ label, a, b, max?, note, ok?, cA?, cB? }]
 * 返回卡片高度。行高 24 px；标题行 24 px。
 */
export function drawCChart(ctx, x, y, w, { title, legend = ['碰前', '碰后'], rows, cA = '#1E88E5', cB = '#FB8C00' } = {}) {
  const rowH = 24
  const h = 26 + rows.length * rowH + 4
  rr(ctx, x, y, w, h, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, title, x + 11, y + 14, { color: '#263238', fs: 10, weight: 900 })
  // 图例右对齐，避开标题
  const lx = x + w - 10
  txt(ctx, `▬ ${legend[1]}`, lx, y + 14, { color: cB, fs: 7.8, weight: 800, align: 'right' })
  txt(ctx, `▬ ${legend[0]}`, lx - 54, y + 14, { color: cA, fs: 7.8, weight: 800, align: 'right' })
  rows.forEach((r, i) => {
    const ry = y + 26 + i * rowH
    const colA = r.cA || cA
    const colB = r.cB || cB
    txt(ctx, r.label, x + 11, ry + 8, { color: '#37474F', fs: 8.2, weight: 900 })
    const bx = x + 60
    const bMax = x + w - 62
    const bw = bMax - bx
    const mx = r.max || Math.max(Math.abs(r.a), Math.abs(r.b), 1e-9)
    // 底槽
    rr(ctx, bx, ry, bw, 16, 4); ctx.fillStyle = '#ECEFF1'; ctx.fill()
    // a / b 两条（b 在下）
    const wa = Math.max(1.5, bw * Math.abs(r.a) / mx)
    const wb = Math.max(1.5, bw * Math.abs(r.b) / mx)
    rr(ctx, bx, ry + 1.5, wa, 5.6, 2.8); ctx.fillStyle = colA; ctx.fill()
    rr(ctx, bx, ry + 9, wb, 5.6, 2.8); ctx.fillStyle = colB; ctx.fill()
    // 右侧注记
    const okCol = r.ok === false ? '#C62828' : r.ok === true ? '#2E7D32' : '#546E7A'
    txt(ctx, r.note || '', x + w - 9, ry + 8, { color: okCol, fs: 7.6, weight: 800, align: 'right', font: MONO })
  })
  return h
}

/** Tab2 用：碰前 vs 碰后（动量 + 动能两行） */
export function drawCCompare(ctx, x, y, w, { run, stopped, live }) {
  const R = run
  const showAfter = !!R && (stopped || live)
  const pOk = showAfter && R.pErrPct < 0.01
  const rows = [
    {
      label: '动量 p', a: showAfter ? R.pBefore : 0, b: showAfter ? R.pAfter : 0,
      note: showAfter ? `Δ ${(R.pAfter - R.pBefore >= 0 ? '+' : '−')}${Math.abs(R.pErrPct).toFixed(2)}%` : '待运行',
      ok: showAfter ? pOk : null, cA: '#1E88E5', cB: '#FB8C00',
    },
    {
      label: '动能 Ek', a: showAfter ? R.ekBefore : 0, b: showAfter ? R.ekAfter : 0,
      note: showAfter ? `损失 ${R.ekLossPct.toFixed(1)}%` : '待运行',
      ok: showAfter ? R.ekLossPct < 0.05 : null, cA: '#2E7D32', cB: '#EF6C00',
    },
  ]
  return drawCChart(ctx, x, y, w, { title: '📊 碰前 vs 碰后', legend: ['碰前', '碰后'], rows })
}

export { rr, txt, FONT, MONO, drawEnergyRoom, drawECards, drawEStatus, drawETag, drawEPanel }