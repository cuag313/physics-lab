import { rr, txt, FONT, MONO, drawGvDarkSpace, hexA, fitFs } from './shmRig.js'
import { symBattery, symResistor, symMeter } from '../render/symbols.js'
import {
  E, R_IN, RA, RV, RX_LIST, CRIT_RX,
  errPctOf, trial,
} from './voltAmpereMethodHSModel.js'

/**
 * voltAmpereMethodHSRig — Tab1 暗场舞台（原理图口径，符号一律走 render/symbols.js）
 *
 * 舞台：电池组 → 开关 → 待测电阻 Rx → 电流表 A → 滑动变阻器（一上一下，限流）→ 电池组
 * 两种接法只差「电压表 V 支路跨谁」：
 *   外接 = 只跨 Rx 两端（实线）；内接 = 跨 Rx + A 两端（虚线示意 / 实际跨接）
 * 第④步整幅让给误差曲线（ε–Rx），画布右侧面板换成「接法选择表」。
 */

const PW = 286                      // 画布内右侧面板宽（设计单位）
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
  const stageRight = panelX - 12
  const stageTop = L.top + 86
  const stageBot = L.bottom - 44
  const stageW = stageRight - x0
  const cx = (x0 + stageRight) / 2
  return { PW, k: L.k, W: L.W, H: L.H, left: L.left, right: L.right, top: L.top, bottom: L.bottom, panelX, x0, stageRight, stageTop, stageBot, stageW, cx }
}

/** 回路几何：上=滑变，右=空线，下=电池组→开关→Rx→电流表，V 支路在回路内（底部上方） */
export function loopGeom(G) {
  const availTop = G.stageTop + 6
  const availBot = G.stageBot - 30
  const availH = availBot - availTop
  const loopW = Math.min(G.stageW - 10, 352)
  const s = Math.max(0.70, Math.min(1.08, loopW / 330))
  const loopH = Math.round(loopW * 0.42)
  const span = loopH + 26 * s
  const top0 = availTop + Math.max(0, (availH - span) / 2)
  const yT = top0 + 22 * s
  const yB = yT + loopH
  const xL = G.cx - loopW / 2
  const xR = G.cx + loopW / 2
  const RW = 118 * s
  const bxL = G.cx - RW / 2
  const bxR = G.cx + RW / 2
  const boxH = 15 * s
  const yBoxTop = yT + 20 * s
  const yBox = yBoxTop + boxH / 2
  const hMet = 12 * s
  const hBat = 15 * s
  const hSw = 15 * s
  const hRes = 26 * s
  const battX = xL + loopW * 0.17
  const swX = xL + loopW * 0.425
  const rxX = xL + loopW * 0.665
  const amX = xL + loopW * 0.885
  const yV = yB - 52 * s
  const vR = 11.5 * s
  const tapOut = [rxX - hRes - 9 * s, rxX + hRes + 9 * s]
  const tapIn = [rxX - hRes - 9 * s, amX + hMet + 9 * s]
  return { loopW, loopH, s, xL, xR, yT, yB, midY: (yT + yB) / 2, RW, bxL, bxR, boxH, yBoxTop, yBox, jog: bxL - 10 * s, hMet, hBat, hSw, hRes, battX, swX, rxX, amX, yV, vR, tapOut, tapIn }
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

function arrowHead(ctx, x, y, dir, col, size = 3.4) {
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
  const w = 15 * s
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
  const y = G.stageTop - 8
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

function drawLegend(ctx, G, y1, on) {
  const s1 = '红点：电流方向（电源 + 极 → − 极）'
  const s2 = '黄点：自由电子（− 极 → + 极，与电流方向相反）'
  const lx = G.x0 + Math.max(4, (G.stageW - 250) / 2)
  const fs = Math.min(7.8, fitFs(ctx, s2, 7.8, G.stageW - 24))
  ctx.save()
  ctx.fillStyle = on ? '#FF5252' : '#546E7A'
  ctx.beginPath(); ctx.arc(lx + 5, y1, 2.6, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = on ? '#FFD54F' : '#546E7A'
  ctx.beginPath(); ctx.arc(lx + 5, y1 + 14, 2.3, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
  txt(ctx, s1, lx + 14, y1, { color: on ? '#FF8A80' : '#78909C', fs, weight: 800 })
  txt(ctx, s2, lx + 14, y1 + 14, { color: on ? '#FFE082' : '#78909C', fs, weight: 800 })
}

/* ==================== 回路 ==================== */
function drawRheo(ctx, G, LG, ui) {
  const { s, yT, bxL, bxR, yBox, boxH } = LG
  const on = ui.on
  const ink = on ? '#E6EEF5' : '#90A4AE'
  const ax = bxL + ui.r * (bxR - bxL)
  /* 金属杆 */
  ctx.save()
  ctx.strokeStyle = ink; ctx.lineWidth = 2.2 * s; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(bxL, yT); ctx.lineTo(bxR, yT); ctx.stroke()
  ctx.restore()
  /* 电阻体 */
  rr(ctx, bxL, yBox - boxH / 2, bxR - bxL, boxH, 2.4 * s)
  ctx.fillStyle = '#0E1A2E'; ctx.fill()
  ctx.save()
  ctx.strokeStyle = 'rgba(144,164,174,0.40)'; ctx.lineWidth = 0.8 * s
  ctx.beginPath()
  for (let i = 1; i < 20; i++) {
    const tx = bxL + ((bxR - bxL) * i) / 20
    ctx.moveTo(tx, yBox - boxH / 2 + 2 * s); ctx.lineTo(tx, yBox + boxH / 2 - 2 * s)
  }
  ctx.stroke()
  ctx.restore()
  /* 有效段 A → 滑片 */
  ctx.save()
  ctx.strokeStyle = on ? '#FFB74D' : '#8D6E63'; ctx.lineWidth = 3.2 * s; ctx.lineCap = 'round'
  if (on) { ctx.shadowColor = 'rgba(255,183,77,0.6)'; ctx.shadowBlur = 6 }
  ctx.beginPath(); ctx.moveTo(bxL + 1.5 * s, yBox); ctx.lineTo(ax, yBox); ctx.stroke()
  ctx.restore()
  rr(ctx, bxL, yBox - boxH / 2, bxR - bxL, boxH, 2.4 * s)
  ctx.strokeStyle = ink; ctx.lineWidth = 1.5 * s; ctx.stroke()
  /* 滑片 */
  ctx.save()
  const stem = on ? '#FFE082' : '#B0BEC5'
  ctx.strokeStyle = stem; ctx.fillStyle = stem; ctx.lineWidth = 2.0 * s; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(ax, yT); ctx.lineTo(ax, yBox - boxH / 2 - 3 * s); ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(ax, yBox - boxH / 2 + 1 * s)
  ctx.lineTo(ax - 4.2 * s, yBox - boxH / 2 - 4 * s)
  ctx.lineTo(ax + 4.2 * s, yBox - boxH / 2 - 4 * s)
  ctx.closePath(); ctx.fill()
  ctx.beginPath(); ctx.arc(ax, yT, 4.4 * s, 0, Math.PI * 2)
  ctx.fillStyle = '#FFD54F'; ctx.fill()
  ctx.strokeStyle = '#0E1A2E'; ctx.lineWidth = 1.1 * s; ctx.stroke()
  ctx.restore()
  txt(ctx, 'P', ax, yT - 11 * s, { color: '#FFD54F', fs: 8.4 * s, weight: 900, align: 'center' })
  return ax
}

/**
 * 画回路。method: 'outer' | 'inner' | 'both'（第①步两种跨接位置同时显示）
 */
export function drawCircuit(ctx, G, LG, ui, { method = 'outer', showBoth = false, clock = 0 } = {}) {
  const { s, xL, xR, yT, yB, hMet, hBat, hSw, hRes, battX, swX, rxX, amX, yV, vR, tapOut, tapIn } = LG
  const on = ui.on
  const wireOn = on ? '#38BDF8' : '#546E7A'
  const ink = on ? '#E6EEF5' : '#90A4AE'
  const lw = 1.9 + 0.9 * s
  const taps = method === 'inner' ? tapIn : tapOut

  /* 导线 */
  ctx.save()
  ctx.strokeStyle = wireOn; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  if (on) { ctx.shadowColor = 'rgba(56,189,248,0.7)'; ctx.shadowBlur = 7 }
  ctx.beginPath()
  ctx.moveTo(xL, yB); ctx.lineTo(battX - hBat, yB)
  ctx.moveTo(battX + hBat, yB); ctx.lineTo(swX - hSw, yB)
  ctx.moveTo(swX + hSw, yB); ctx.lineTo(rxX - hRes, yB)
  ctx.moveTo(rxX + hRes, yB); ctx.lineTo(amX - hMet, yB)
  ctx.moveTo(amX + hMet, yB); ctx.lineTo(xR, yB); ctx.lineTo(xR, yT)
  ctx.moveTo(xR, yT); ctx.lineTo(LG.bxR, yT)
  ctx.moveTo(LG.bxL, yT); ctx.lineTo(xL, yT); ctx.lineTo(xL, yB)
  ctx.stroke()
  ctx.restore()

  /* 电压表支路：先画「另一种接法」的虚影（第①步与对比时用），再画当前接法 */
  const branch = (tapL, tapR, col, alpha, dash) => {
    const vx = (tapL + tapR) / 2
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.strokeStyle = col; ctx.lineWidth = 1.5 * s + 0.3; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    ctx.setLineDash(dash ? [4.5 * s, 4 * s] : [])
    ctx.beginPath()
    ctx.moveTo(tapL, yB); ctx.lineTo(tapL, yV); ctx.lineTo(vx - vR, yV)
    ctx.moveTo(vx + vR, yV); ctx.lineTo(tapR, yV); ctx.lineTo(tapR, yB)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.fillStyle = col
    ctx.beginPath(); ctx.arc(tapL, yB, 2.2 * s, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.arc(tapR, yB, 2.2 * s, 0, Math.PI * 2); ctx.fill()
    ctx.restore()
    return vx
  }
  const greV = on ? '#A5D6A7' : '#7C8F99'
  let vx
  if (showBoth) {
    branch(tapIn[0], tapIn[1], '#64B5F6', 0.42, true)
    vx = branch(tapOut[0], tapOut[1], greV, 0.95, false)
    txt(ctx, '内接：V 跨 Rx + A', (tapIn[0] + tapIn[1]) / 2, yV - vR - 9 * s, { color: '#64B5F6', fs: 7.6 * s, weight: 800, align: 'center' })
    txt(ctx, '外接：V 只跨 Rx', (tapOut[0] + tapOut[1]) / 2, yV + vR + 15 * s, { color: '#A5D6A7', fs: 7.6 * s, weight: 800, align: 'center' })
  } else {
    vx = branch(taps[0], taps[1], greV, 0.95, false)
  }

  /* 电流方向 + 流动点 */
  if (on) {
    const ac = '#FF8A80'
    const sz = 3.3
    arrowHead(ctx, (battX + hBat + swX - hSw) / 2, yB + 8.5, 'r', ac, sz)
    arrowHead(ctx, (swX + hSw + rxX - hRes) / 2, yB + 8.5, 'r', ac, sz)
    arrowHead(ctx, (rxX + hRes + amX - hMet) / 2, yB + 8.5, 'r', ac, sz)
    arrowHead(ctx, (amX + hMet + xR) / 2, yB + 8.5, 'r', ac, sz)
    arrowHead(ctx, xR + 8.5, (yT + yB) / 2, 'u', ac, sz)
    arrowHead(ctx, (LG.bxR + xR) / 2, yT - 8.5, 'l', ac, sz)
    arrowHead(ctx, (xL + LG.bxL) / 2, yT - 8.5, 'l', ac, sz)
    arrowHead(ctx, xL - 8.5, (yT + yB) / 2, 'd', ac, sz)
    const pts = [
      { x: battX + hBat, y: yB }, { x: swX - hSw, y: yB }, { x: swX + hSw, y: yB },
      { x: rxX - hRes, y: yB }, { x: rxX + hRes, y: yB }, { x: amX - hMet, y: yB },
      { x: amX + hMet, y: yB }, { x: xR, y: yB }, { x: xR, y: yT },
      { x: LG.bxR, y: yT }, { x: LG.bxL, y: yT }, { x: xL, y: yT }, { x: xL, y: yB },
      { x: battX - hBat, y: yB },
    ]
    dotsAlong(ctx, pts, { gap: 24, phase: ui.flow || 0, color: '#FF5252', r: 2.0 * s, alpha: 0.95 })
    dotsAlong(ctx, pts, { gap: 31, phase: ui.flow || 0, color: '#FFD54F', r: 1.6 * s, alpha: 0.85, rev: true })
  }

  /* 器件 */
  symBattery(ctx, battX, yB, { n: 2, scale: s, ink })
  txt(ctx, `电池组 ${f2(E)} V`, battX, yB + 19 * s, { color: on ? '#CFD8DC' : '#90A4AE', fs: fitFs(ctx, `电池组 ${f2(E)} V`, 7.6 * s, LG.loopW * 0.30), weight: 800, align: 'center' })
  drawSwitchSym(ctx, swX, yB, ui.lever, s, on ? '#81C784' : '#B0BEC5')
  txt(ctx, ui.on ? '开关（闭合）' : '开关（断开）', swX, yB + 19 * s, { color: on ? '#A5D6A7' : '#90A4AE', fs: 7.6 * s, weight: 800, align: 'center' })

  symResistor(ctx, rxX, yB, { scale: s, ink, fill: '#0E1A2E' })
  const rxLab = `待测电阻 Rx = ${ui.reading ? ui.reading.Rx : ''} Ω`
  txt(ctx, rxLab, rxX - 2 * s, yB + 19 * s, { color: on ? '#E6EEF5' : '#90A4AE', fs: fitFs(ctx, rxLab, 8.2 * s, LG.loopW * 0.40), weight: 900, align: 'center' })

  symMeter(ctx, amX, yB, { kind: 'A', scale: s, ink: on ? '#7DD3FC' : '#90A4AE', fill: '#0E1A2E' })
  /* 标签放表下方：原来放右上会压到 I_v 虚线标注，也会顶出右竖线 */
  txt(ctx, '电流表 A', amX, yB + 19 * s, { color: '#90A4AE', fs: 7.4 * s, weight: 800, align: 'center' })

  symMeter(ctx, vx, yV, { kind: 'V', scale: s, ink: on ? '#A5D6A7' : '#90A4AE', fill: '#0E1A2E' })
  txt(ctx, '电压表 V', vx + vR + 5 * s, yV - 5 * s, { color: on ? '#A5D6A7' : '#90A4AE', fs: 7.4 * s, weight: 800 })

  /* 滑变 */
  drawRheo(ctx, G, LG, ui)
  txt(ctx, `滑动变阻器（限流）R₁ = ${f2(ui.Rr)} Ω`, G.cx, LG.yBox + 20 * s, { color: on ? '#FFD54F' : '#B0BEC5', fs: fitFs(ctx, `滑动变阻器（限流）R₁ = ${f2(ui.Rr)} Ω`, 8.4 * s, LG.loopW * 0.66), weight: 900, align: 'center' })

  /* ② 外接：电压表分流 Iv */
  if (method === 'outer' && !showBoth) {
    ctx.save()
    ctx.strokeStyle = 'rgba(255,213,79,0.95)'; ctx.lineWidth = 2.4 * s
    ctx.setLineDash([5 * s, 3.4 * s])
    ctx.beginPath(); ctx.moveTo(taps[1], yB - 3 * s); ctx.lineTo(taps[1], yV + 2 * s); ctx.stroke()
    ctx.restore()
    /* 标注往左上方挪：右边是电流表 A，直接放右边会两行字撞在一起 */
    txt(ctx, 'I_v（电压表分流）', taps[1] - 5 * s, yB - 32 * s, { color: '#FFD54F', fs: 7.6 * s, weight: 900, align: 'right' })
  }
  /* ③ 内接：电流表分压 UA */
  if (method === 'inner' && !showBoth) {
    ctx.save()
    ctx.strokeStyle = 'rgba(255,138,128,0.95)'; ctx.lineWidth = 3.4 * s; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(amX - hMet - 2 * s, yB); ctx.lineTo(amX + hMet + 2 * s, yB); ctx.stroke()
    ctx.restore()
    txt(ctx, 'U_A（电流表分压）', amX, yB - 26 * s, { color: '#FF8A80', fs: 7.6 * s, weight: 900, align: 'center' })
  }

  /* ① 高亮环 */
  if (ui.hlIdx >= 0) {
    const pulse = 0.5 + 0.5 * Math.sin(clock * 4.2)
    const boxes = [
      [battX - hBat - 8 * s, yB - 16 * s, (hBat + 8) * 2 * s, 32 * s],
      [swX - hSw - 8 * s, yB - 16 * s, (hSw + 8) * 2 * s, 32 * s],
      [G.cx - LG.RW / 2 - 8 * s, yT - 14 * s, LG.RW + 16 * s, (LG.yBox - yT) + 28 * s],
      [rxX - hRes - 8 * s, yB - 15 * s, (hRes + 8) * 2 * s, 30 * s],
      [amX - hMet - 8 * s, yB - 15 * s, (hMet + 8) * 2 * s, 30 * s],
      [vx - vR - 10 * s, yV - 15 * s, (vR + 10) * 2 * s, 30 * s],
    ]
    const b = boxes[ui.hlIdx]
    if (b) {
      ctx.save()
      ctx.strokeStyle = hexA('#FFD54F', 0.5 + 0.45 * pulse)
      ctx.lineWidth = 1.9
      ctx.shadowColor = 'rgba(255,213,79,0.8)'; ctx.shadowBlur = 11
      rr(ctx, b[0], b[1], b[2], b[3], 10); ctx.stroke()
      ctx.restore()
    }
  }
}

/* ==================== 右侧画布内面板 ==================== */
function cardLine(ctx, x, y, w, label, value, color, { fs = 9.2, bold = true } = {}) {
  txt(ctx, label, x, y, { color: '#8FA6B5', fs: 8.2, weight: 700 })
  txt(ctx, value, x + w, y, { color, fs, weight: bold ? 900 : 700, align: 'right', font: MONO })
}

export function drawPanel(ctx, G, step, t, ui, TL) {
  const x = G.panelX + 4
  const w = G.PW - 8
  const y = G.stageTop - 6
  /* 卡片高度跟着内容走：原来一律铺到舞台底，前两步下半截是大片空白 */
  const need = step === 0 ? 208 : step === 3 ? 306 : 274
  const h = Math.min(G.stageBot - G.stageTop + 4, need)
  darkPanel(ctx, x, y, w, h)
  const px = x + 12
  const innerW = w - 24
  const reading = ui.reading

  if (step === 0) {
    txt(ctx, '两套接法 · 表的口径', px, y + 18, { color: '#E3F2FD', fs: 10, weight: 900 })
    const rows = [
      ['电流表内阻 R_A', `${RA} Ω`],
      ['电压表内阻 R_V', `${RV / 1000} kΩ`],
      ['临界电阻 Rx* = √(R_A·R_V)', `${CRIT_RX.toFixed(1)} Ω`],
      ['电源电动势 E / 内阻 r', `${f2(E)} V / ${R_IN} Ω`],
    ]
    let ry = y + 42
    for (const [k, v] of rows) {
      cardLine(ctx, px, ry, innerW, k, v, '#FFD54F', { fs: 9.4 })
      ry += 21
    }
    txt(ctx, '“电压表抱住谁”', px, ry + 6, { color: '#A5D6A7', fs: 9.4, weight: 900 })
    txt(ctx, '只抱住 Rx → 外接', px, ry + 24, { color: '#CFD8DC', fs: 8.6, weight: 700 })
    txt(ctx, '把 A 也一起抱住 → 内接', px, ry + 40, { color: '#CFD8DC', fs: 8.6, weight: 700 })
  } else if (step === 1 || step === 2) {
    const isOuter = step === 1
    txt(ctx, isOuter ? '外接法读数' : '内接法读数', px, y + 18, { color: isOuter ? '#A5D6A7' : '#FFAB91', fs: 10, weight: 900 })
    const shown = t >= (isOuter ? TL.T1.U : TL.T2.U)
    const shownI = t >= (isOuter ? TL.T1.I : TL.T2.I)
    const shownR = t >= (isOuter ? TL.T1.R : TL.T2.R)
    const shownE = t >= (isOuter ? TL.T1.E : TL.T2.E)
    let ry = y + 44
    cardLine(ctx, px, ry, innerW, '电压表 U', shown ? `${f2(reading.U)} V` : '— V', '#7DD3FC', { fs: 10 })
    ry += 21
    cardLine(ctx, px, ry, innerW, '电流表 I', shownI ? `${f3(reading.I)} A` : '— A', '#7DD3FC', { fs: 10 })
    ry += 21
    cardLine(ctx, px, ry, innerW, 'R测 = U / I', shownR ? `${f2(reading.Rmeas)} Ω` : '— Ω', '#FFD54F', { fs: 10 })
    ry += 21
    cardLine(ctx, px, ry, innerW, '相对误差', shownE ? `${reading.errPct >= 0 ? '+' : ''}${reading.errPct.toFixed(2)}%` : '—', shownE ? (isOuter ? '#FF8A80' : '#FFB74D') : '#78909C', { fs: 10 })
    ry += 26
    /* 误差条 */
    const barW = innerW
    const zero = px + barW * 0.42
    const span = barW * 0.5
    const mag = Math.min(1, Math.abs(reading.errPct) / 4)
    if (shownE) {
      ctx.save()
      ctx.fillStyle = 'rgba(255,255,255,0.10)'
      rr(ctx, px, ry, barW, 9, 4.5); ctx.fill()
      ctx.fillStyle = isOuter ? 'rgba(255,138,128,0.92)' : 'rgba(255,183,77,0.92)'
      const bw = span * mag
      if (isOuter) rr(ctx, zero - bw, ry, bw, 9, 4.5); else rr(ctx, zero, ry, bw, 9, 4.5)
      ctx.fill()
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1
      ctx.beginPath(); ctx.moveTo(zero, ry - 3); ctx.lineTo(zero, ry + 12); ctx.stroke()
      ctx.restore()
      txt(ctx, '偏小', px, ry + 22, { color: '#FF8A80', fs: 7.6, weight: 800 })
      txt(ctx, '偏大', px + barW, ry + 22, { color: '#FFB74D', fs: 7.6, weight: 800, align: 'right' })
    }
    ry += 34
    txt(ctx, isOuter ? 'I测 = I_x + I_v ⇒ I 偏大' : 'U测 = U_x + U_A ⇒ U 偏大', px, ry, { color: isOuter ? '#FFD54F' : '#FF8A80', fs: 8.8, weight: 900 })
    ry += 18
    txt(ctx, isOuter ? 'U 准、I 偏大 ⇒ R测 < Rx' : 'I 准、U 偏大 ⇒ R测 > Rx', px, ry, { color: '#CFD8DC', fs: 8.6, weight: 700 })
    ry += 20
    txt(ctx, `理论式 ε = ${isOuter ? '−Rx/(Rx+R_V)' : '+R_A/Rx'}`, px, ry, { color: '#8FA6B5', fs: 8.2, weight: 700 })
  } else {
    txt(ctx, '接法选择表', px, y + 18, { color: '#E3F2FD', fs: 10, weight: 900 })
    const cols = [px + 4, px + innerW * 0.42, px + innerW * 0.72]
    txt(ctx, 'Rx', cols[0], y + 38, { color: '#90A4AE', fs: 7.8, weight: 800 })
    txt(ctx, 'ε外', cols[1], y + 38, { color: '#90A4AE', fs: 7.8, weight: 800 })
    txt(ctx, 'ε内', cols[2], y + 38, { color: '#90A4AE', fs: 7.8, weight: 800 })
    let ry = y + 56
    RX_LIST.forEach((Rx, i) => {
      const on = t >= TL.SCAN[i]
      const eo = errPctOf('outer', Rx)
      const ei = errPctOf('inner', Rx)
      const pick = Math.abs(eo) < Math.abs(ei) ? '外' : '内'
      txt(ctx, `${Rx} Ω`, cols[0], ry, { color: on ? '#E6EEF5' : '#546E7A', fs: 8.6, weight: 800, font: MONO })
      txt(ctx, on ? `${eo.toFixed(2)}%` : '—', cols[1], ry, { color: on ? '#FF8A80' : '#546E7A', fs: 8.6, weight: 800, font: MONO })
      txt(ctx, on ? `+${ei.toFixed(2)}%` : '—', cols[2], ry, { color: on ? '#FFB74D' : '#546E7A', fs: 8.6, weight: 800, font: MONO })
      if (on) txt(ctx, pick, px + innerW, ry, { color: pick === '外' ? '#A5D6A7' : '#FFCC80', fs: 8.6, weight: 900, align: 'right' })
      ry += 19
    })
    ry += 4
    if (t >= TL.CRIT) {
      txt(ctx, `临界 Rx* ≈ ${CRIT_RX.toFixed(1)} Ω`, px, ry, { color: '#FFD54F', fs: 8.8, weight: 900 })
      ry += 17
      txt(ctx, '小于它用外接，大于它用内接', px, ry, { color: '#CFD8DC', fs: 8.2, weight: 700 })
      ry += 18
    }
    if (t >= TL.TRIAL) {
      const tr = trial()
      txt(ctx, '试触法（Rx = 100 Ω）', px, ry, { color: '#A5D6A7', fs: 8.6, weight: 900 })
      ry += 16
      txt(ctx, `ΔU/U = ${(tr.dU * 100).toFixed(2)}%`, px, ry, { color: '#7DD3FC', fs: 8.2, weight: 700, font: MONO })
      ry += 15
      txt(ctx, `ΔI/I = ${(tr.dI * 100).toFixed(2)}% ⇒ 用内接`, px, ry, { color: '#FFB74D', fs: 8.2, weight: 700, font: MONO })
    }
  }
}

/* ==================== 第④步：误差曲线 ==================== */
export function drawErrorChart(ctx, G, t, TL) {
  /* 左侧预留 42 给 ε 刻度（原来贴边，"+10%" 被画布边缘切掉一半）；
     顶部留 18 给坐标说明；底部留 44 给刻度 + 选法尺 */
  const x0 = G.x0 + 46
  const x1 = G.panelX - 16
  const yTop = G.stageTop + 24
  const yBot = G.stageBot - 40
  const W = x1 - x0
  const H = yBot - yTop
  const RX_MAX = 210
  const EMIN = -8, EMAX = 11
  const xOf = (Rx) => x0 + (W * Math.min(RX_MAX, Rx)) / RX_MAX
  const yOf = (e) => yTop + ((EMAX - Math.max(EMIN, Math.min(EMAX, e))) / (EMAX - EMIN)) * H

  /* 网格与坐标轴 */
  ctx.save()
  ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 1
  ;[10, 5, 0, -5].forEach((e) => {
    ctx.beginPath(); ctx.moveTo(x0, yOf(e)); ctx.lineTo(x1, yOf(e)); ctx.stroke()
  })
  ctx.strokeStyle = 'rgba(255,255,255,0.30)'
  ctx.beginPath(); ctx.moveTo(x0, yOf(0)); ctx.lineTo(x1, yOf(0)); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(x0, yTop); ctx.lineTo(x0, yBot); ctx.stroke()
  ctx.restore()
  ;[10, 5, 0, -5].forEach((e) => {
    txt(ctx, `${e > 0 ? '+' : ''}${e}%`, x0 - 6, yOf(e), { color: '#78909C', fs: 7.6, weight: 700, align: 'right' })
  })
  RX_LIST.forEach((Rx) => {
    txt(ctx, `${Rx}`, xOf(Rx), yBot + 11, { color: '#78909C', fs: 7.6, weight: 700, align: 'center' })
  })
  /* 坐标说明放顶部一行，底部那条位置留给选法尺（原来 "Rx / Ω" 和大电阻那行叠在一起） */
  txt(ctx, '相对系统误差 ε（%） · 横轴 待测电阻 Rx（Ω）', x0 + 2, yTop - 9, { color: '#90A4AE', fs: 8, weight: 800 })

  /* 两条曲线：按揭示进度逐段画出 */
  const p = t < TL.CUR0 ? 0 : t >= TL.CUR1 ? 1 : (t - TL.CUR0) / (TL.CUR1 - TL.CUR0)
  const rxReveal = 2 + (RX_MAX - 2) * smooth(p)
  const sample = (fn) => {
    const pts = []
    for (let i = 0; i <= 90; i++) {
      const Rx = 2 + ((rxReveal - 2) * i) / 90
      pts.push({ x: xOf(Rx), y: yOf(fn(Rx)) })
    }
    return pts
  }
  const plot = (pts, col, lw, dash) => {
    if (pts.length < 2) return
    ctx.save()
    ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineJoin = 'round'
    if (dash) ctx.setLineDash(dash)
    if (lw > 2) { ctx.shadowColor = hexA(col, 0.55); ctx.shadowBlur = 6 }
    ctx.beginPath()
    pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)))
    ctx.stroke()
    ctx.restore()
  }
  if (p > 0) {
    plot(sample((Rx) => errPctOf('inner', Rx)), 'rgba(255,183,77,0.95)', 2.4)
    plot(sample((Rx) => errPctOf('outer', Rx)), 'rgba(255,138,128,0.95)', 2.4)
    txt(ctx, 'ε内 = +R_A/Rx', xOf(120), yOf(errPctOf('inner', 120)) - 12, { color: '#FFB74D', fs: 8, weight: 900 })
    txt(ctx, 'ε外 = −Rx/(Rx+R_V)', xOf(132), yOf(errPctOf('outer', 132)) + 20, { color: '#FF8A80', fs: 8, weight: 900 })
  }

  /* 5 个档位的点（逐档揭示） */
  RX_LIST.forEach((Rx, i) => {
    if (t < TL.SCAN[i]) return
    const pulse = 0.6 + 0.4 * Math.sin(performance.now() / 320)
    ;[['outer', '#FF8A80'], ['inner', '#FFB74D']].forEach(([m, col]) => {
      ctx.save()
      ctx.fillStyle = col
      ctx.shadowColor = hexA(col, 0.7); ctx.shadowBlur = 5 * pulse
      ctx.beginPath(); ctx.arc(xOf(Rx), yOf(errPctOf(m, Rx)), 3.1, 0, Math.PI * 2); ctx.fill()
      ctx.restore()
    })
  })

  /* 临界线 */
  if (t >= TL.CRIT) {
    ctx.save()
    ctx.strokeStyle = 'rgba(255,213,79,0.9)'; ctx.lineWidth = 1.6; ctx.setLineDash([6, 5])
    ctx.beginPath(); ctx.moveTo(xOf(CRIT_RX), yTop); ctx.lineTo(xOf(CRIT_RX), yBot); ctx.stroke()
    ctx.restore()
    rr(ctx, xOf(CRIT_RX) - 44, yBot - 20, 88, 17, 8.5)
    ctx.fillStyle = 'rgba(10,19,37,0.96)'; ctx.fill()
    ctx.strokeStyle = 'rgba(255,213,79,0.6)'; ctx.lineWidth = 1; ctx.stroke()
    txt(ctx, `临界 ${CRIT_RX.toFixed(1)} Ω`, xOf(CRIT_RX), yBot - 11.5, { color: '#FFD54F', fs: 8, weight: 900, align: 'center' })
  }

  /* 选法尺 */
  if (t >= TL.RULER) {
    const ry = yBot + 24
    const half = xOf(CRIT_RX)
    rr(ctx, x0, ry - 7, half - x0, 14, 7)
    ctx.fillStyle = 'rgba(165,214,167,0.20)'; ctx.fill()
    rr(ctx, half, ry - 7, x1 - half, 14, 7)
    ctx.fillStyle = 'rgba(255,183,77,0.20)'; ctx.fill()
    txt(ctx, '← 小电阻：外接（R测 偏小）', x0 + 6, ry, { color: '#A5D6A7', fs: 7.6, weight: 900 })
    txt(ctx, '大电阻：内接（R测 偏大）→', x1 - 6, ry, { color: '#FFCC80', fs: 7.6, weight: 900, align: 'right' })
  }
}

/* ==================== 总装 ==================== */
export function drawScene(ctx, L, step, t, ui, { clock, TL, title, chips, captions, captionDur } = {}) {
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

  if (step === 3) {
    drawErrorChart(ctx, G, t, TL)
  } else {
    const LG = loopGeom(G)
    topPills(ctx, G, ui.pills)
    drawCircuit(ctx, G, LG, ui, { method: step === 2 ? 'inner' : 'outer', showBoth: step === 0, clock })
    drawLegend(ctx, G, LG.yB + 40 * LG.s, ui.on)
  }
  drawPanel(ctx, G, step, t, ui, TL)
}