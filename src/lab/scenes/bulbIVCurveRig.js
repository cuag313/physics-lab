import { rr, txt, FONT, MONO, drawGvDarkSpace, hexA, fitFs } from './shmRig.js'
import { symBattery, symSwitch, symBulb, symMeter } from '../render/symbols.js'
import { drawDarkRheostat } from './darkRheostat.js'
import {
  E, RHEO_MAX, A_FS, V_FS, BULB,
  LIMIT_MIN, POINTS, FIXED_R, COLD_R, RATED, fixedI,
} from './bulbIVCurveModel.js'

/**
 * bulbIVCurveRig — 「测绘小灯泡伏安特性曲线」Tab1 暗场舞台
 *
 * 舞台（标准电路符号，一律走 render/symbols.js）：
 *   上层 = 负载支路：灯 → 电流表（外接，串在灯支路）→ 右立轨 → D 柱
 *   中层 = 滑动变阻器（darkRheostat 分压模式：下柱 A、B 接电源两端，上柱 D 取输出）
 *   下层 = 学生电源 3 V + 开关，A 侧接 +、B 侧经开关接 −
 *   ⇒ 灯两端电压 U_AP 可从 0.00 V 连续调到 2.92 V；限流接法最低只能到 0.20 V（第②步对照）
 *
 * 第③④步整幅让给坐标纸：8 个实测点逐点落账 → 描成向下弯的 I–U 曲线 → 与 8 Ω 定值电阻直线对照。
 */

const f2 = (v) => v.toFixed(2)
const f3 = (v) => v.toFixed(3)
const clamp01 = (v) => Math.max(0, Math.min(1, v))
export const smooth = (x) => { const c = clamp01(x); return c * c * (3 - 2 * c) }

/* ==================== 布局 ==================== */
export function ecLayout(w, h) {
  const k = Math.min(h / 500, w / 700) || 1
  const W = w / k
  const H = h / k
  return { k, W, H, left: -W / 2, right: W / 2, top: -H / 2, bottom: H / 2 }
}

export function ecGeom(L) {
  const x0 = L.left + 16
  const x1 = L.right - 16
  const stageTop = L.top + 84
  const stageBot = L.bottom - 36
  return {
    k: L.k, W: L.W, H: L.H, left: L.left, right: L.right, top: L.top, bottom: L.bottom,
    x0, x1, stageW: x1 - x0, cx: (x0 + x1) / 2, stageTop, stageBot, stageH: stageBot - stageTop,
  }
}

/** 分压回路几何（三层：上层负载支路 yL / 中层滑变 yT+yBox / 下层电源 yB） */
export function divGeom(G) {
  const s = Math.max(0.78, Math.min(1.85, Math.min(G.stageW / 305, G.stageH / 286)))
  const RW = 210 * s
  const off = 8 * s
  const sideGap = 30 * s
  const totalW = RW + off + sideGap
  const xA = G.cx - totalW / 2
  const bxL = xA + sideGap
  const bxR = bxL + RW
  const xB = bxR + off
  const yL = G.stageTop + 42 * s          /* 负载支路：灯 → 电流表 */
  const yV = yL + 44 * s                  /* 电压表（只并灯两端） */
  const yT = yL + 86 * s                  /* 滑变金属杆线（C / D 柱） */
  const boxH = 20 * s
  const yBoxTop = yT + 30 * s
  const yBox = yBoxTop + boxH / 2
  const yBoxBot = yBoxTop + boxH
  const yB = yBoxBot + 44 * s             /* 电源 / 开关 */
  const rLamp = 13 * s
  const rMet = 14 * s
  const xLamp = xA + 62 * s
  const xAm = xA + 140 * s
  const rV = 13 * s
  const battX = xA + 52 * s
  const swX = xA + 124 * s
  const hBat = 13.5 * s
  const hSw = 19 * s
  return {
    s, RW, off, xA, xB, bxL, bxR, xD: bxR, yL, yT, yV, yB,
    boxH, yBoxTop, yBox, yBoxBot,
    rLamp, rMet, xLamp, xAm, rV, battX, swX, hBat, hSw,
    jog: bxL - 12 * s,
    /* 灯支路两端（电压表并接点） */
    lampL: xLamp - rLamp - 9 * s,
    lampR: xLamp + rLamp + 9 * s,
  }
}

/** 坐标纸几何（第③④步） */
export function plotGeom(G) {
  const padL = 58
  const padR = 30
  const padT = 30
  const padB = 52
  const x0 = G.x0 + padL
  const x1 = G.x1 - padR
  const y0 = G.stageBot - padB
  const y1 = G.stageTop + padT
  const UMAX = 2.6
  const IMAX = 0.32
  const X = (u) => x0 + (Math.max(0, Math.min(UMAX, u)) / UMAX) * (x1 - x0)
  const Y = (v) => y0 - (Math.max(0, Math.min(IMAX, v)) / IMAX) * (y0 - y1)
  return { x0, x1, y0, y1, UMAX, IMAX, X, Y, w: x1 - x0, h: y0 - y1 }
}

/* ==================== 公共件 ==================== */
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
    const dx = pts[i + 1].x - pts[i].x
    const dy = pts[i + 1].y - pts[i].y
    const len = Math.hypot(dx, dy)
    if (len < 0.01) continue
    segs.push({ a: pts[i], b: pts[i + 1], len })
    total += len
  }
  if (!total) return
  const n = Math.max(4, Math.floor(total / gap))
  ctx.save()
  ctx.fillStyle = hexA(color, alpha)
  for (let d = 0; d < n; d++) {
    let pos = (((rev ? -phase : phase) + d * (total / n)) % total + total) % total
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

export function drawTopBar(ctx, G, title, chips) {
  txt(ctx, title, G.x0, G.top + 20, { color: '#F3F7FB', fs: fitFs(ctx, title, 14.2, G.x1 - G.x0, FONT, 900), weight: 900 })
  ctx.save()
  ctx.font = `800 8.8px ${FONT}`
  let x = G.x0
  const y = G.top + 34
  for (const c of chips) {
    const w = ctx.measureText(c).width + 16
    if (x + w > G.x1) break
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
  let x = G.x0 + 2
  const y = G.stageTop - 6
  for (const [label, col] of items) {
    ctx.save()
    ctx.font = `900 ${fs}px ${FONT}`
    const w = ctx.measureText(label).width + 18
    ctx.restore()
    if (x + w > G.x1) break
    rr(ctx, x, y, w, 19, 9.5)
    ctx.fillStyle = hexA(col, 0.16); ctx.fill()
    ctx.strokeStyle = hexA(col, 0.55); ctx.lineWidth = 1; ctx.stroke()
    txt(ctx, label, x + w / 2, y + 9.8, { color: col, fs, weight: 900, align: 'center' })
    x += w + 6
  }
}

function drawLegend(ctx, G, y1, on) {
  const s1 = '红点 = 电流方向（+ 极 → 外电路 → − 极）　黄点 = 自由电子（反向）'
  const fs = Math.min(7.8, fitFs(ctx, s1, 7.8, G.stageW - 24))
  const lx = G.x0 + Math.max(4, (G.stageW - 300) / 2)
  ctx.save()
  ctx.fillStyle = on ? '#FF5252' : '#546E7A'
  ctx.beginPath(); ctx.arc(lx + 5, y1, 2.6, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = on ? '#FFD54F' : '#546E7A'
  ctx.beginPath(); ctx.arc(lx + 15, y1, 2.3, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
  txt(ctx, s1, lx + 26, y1, { color: on ? '#B0C4D0' : '#78909C', fs, weight: 800 })
}

/* ==================== 灯（发光晕随功率变） ==================== */
function drawLamp(ctx, G, LG, ui) {
  const { xLamp, yL, rLamp, s } = LG
  const bright = clamp01(ui.P / RATED.P)
  if (ui.on && bright > 0.01) {
    const g = ctx.createRadialGradient(xLamp, yL, 1, xLamp, yL, rLamp * (2.4 + 2.2 * bright))
    g.addColorStop(0, hexA('#FFE082', 0.55 * bright + 0.18))
    g.addColorStop(0.45, hexA('#FFB300', 0.22 * bright))
    g.addColorStop(1, 'rgba(255,179,0,0)')
    ctx.save()
    ctx.fillStyle = g
    ctx.beginPath(); ctx.arc(xLamp, yL, rLamp * (2.6 + 2.4 * bright), 0, Math.PI * 2); ctx.fill()
    ctx.restore()
  }
  const on = ui.on
  symBulb(ctx, xLamp, yL, {
    scale: s,
    r: 13,
    ink: on ? '#E6EEF5' : '#90A4AE',
    fill: on && bright > 0.05 ? `rgba(255,${Math.round(224 - 40 * bright)},${Math.round(130 - 90 * bright)},0.92)` : '#0E1A2E',
  })
  const lab = `小灯泡 ${BULB.Ur} V ${BULB.Ir} A`
  txt(ctx, lab, xLamp, yL - rLamp - 10 * s, {
    color: on ? (ui.U > BULB.Ur * 1.08 ? '#FF8A80' : '#FFE082') : '#90A4AE',
    fs: fitFs(ctx, lab, 7.8 * s, 130 * s), weight: 900, align: 'center',
  })
}

/* ==================== 分压回路 ==================== */
export function drawCircuit(ctx, G, LG, ui, { showLimitHint = false, clock = 0 } = {}) {
  const { s, xA, xB, bxL, bxR, xD, yL, yT, yV, yB, yBox, yBoxBot, rV, battX, swX, hBat, hSw, xLamp, xAm, rMet } = LG
  const on = ui.on
  const wire = on ? '#38BDF8' : '#546E7A'
  const ink = on ? '#E6EEF5' : '#90A4AE'
  const lw = 1.9 + 0.7 * s

  /* ---- 导线 ---- */
  ctx.save()
  ctx.strokeStyle = wire
  ctx.lineWidth = lw
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  if (on) { ctx.shadowColor = 'rgba(56,189,248,0.65)'; ctx.shadowBlur = 7 }
  ctx.beginPath()
  /* 左立轨 = A 节点：电源 + ↑ 灯支路左端，中途横出接 A 柱 */
  ctx.moveTo(xA, yL); ctx.lineTo(xA, yB)
  ctx.moveTo(xA, yBox); ctx.lineTo(bxL - LG.off, yBox)
  /* 负载支路：A → 灯 → 电流表 → D 柱（杆右端） */
  ctx.moveTo(xA, yL); ctx.lineTo(LG.lampL, yL)
  ctx.moveTo(LG.lampR, yL); ctx.lineTo(xAm - rMet, yL)
  ctx.moveTo(xAm + rMet, yL); ctx.lineTo(xD, yL)
  ctx.moveTo(xD, yL); ctx.lineTo(xD, yT)
  /* 下环：电源 + → 开关 → B 柱（筒右端外侧） */
  ctx.moveTo(xA, yB); ctx.lineTo(battX - hBat, yB)
  ctx.moveTo(battX + hBat, yB); ctx.lineTo(swX - hSw, yB)
  ctx.moveTo(swX + hSw, yB); ctx.lineTo(xB, yB)
  ctx.moveTo(xB, yB); ctx.lineTo(xB, yBox)
  /* 电压表支路：只并灯两端 = 外接 */
  ctx.moveTo(LG.lampL, yL); ctx.lineTo(LG.lampL, yV)
  ctx.moveTo(LG.lampL, yV); ctx.lineTo(xLamp - rV, yV)
  ctx.moveTo(xLamp + rV, yV); ctx.lineTo(LG.lampR, yV)
  ctx.moveTo(LG.lampR, yV); ctx.lineTo(LG.lampR, yL)
  ctx.stroke()
  ctx.restore()

  /* ---- 电流方向箭头 ---- */
  if (on) {
    const ac = '#FF8A80'
    const sz = 3.2
    arrowHead(ctx, (xA + LG.lampL) / 2, yL - 9, 'r', ac, sz)
    arrowHead(ctx, (LG.lampR + xAm - rMet) / 2, yL - 9, 'r', ac, sz)
    arrowHead(ctx, (xAm + rMet + xD) / 2, yL - 9, 'r', ac, sz)
    arrowHead(ctx, xD + 9, (yL + yT) / 2, 'd', ac, sz)
    arrowHead(ctx, xA - 9, (yBox + yB) / 2, 'u', ac, sz)
    arrowHead(ctx, (swX + hSw + xB) / 2, yB + 10, 'l', ac, sz)
    arrowHead(ctx, (battX + hBat + swX - hSw) / 2, yB + 10, 'l', ac, sz)
    arrowHead(ctx, (xA + battX - hBat) / 2, yB + 10, 'r', ac, sz)
  }

  /* ---- 器件 ---- */
  drawLamp(ctx, G, LG, ui)

  symMeter(ctx, xAm, yL, { kind: 'A', scale: s, ink: on ? '#7DD3FC' : '#90A4AE', fill: '#0E1A2E' })
  txt(ctx, `电流表 ${A_FS} A`, xAm, yL - rMet - 9 * s, { color: on ? '#7DD3FC' : '#90A4AE', fs: 7.6 * s, weight: 900, align: 'center' })

  symMeter(ctx, xLamp, yV, { kind: 'V', scale: s, ink: on ? '#A5D7A7' : '#90A4AE', fill: '#0E1A2E' })
  txt(ctx, `电压表 ${V_FS} V`, xLamp, yV + rV + 9 * s, { color: on ? '#A5D6A7' : '#90A4AE', fs: 7.4 * s, weight: 900, align: 'center' })

  symBattery(ctx, battX, yB, { n: 2, scale: s, ink, flip: true })
  txt(ctx, `学生电源 ${f2(E)} V`, battX, yB + 17 * s, { color: on ? '#CFD8DC' : '#90A4AE', fs: 7.6 * s, weight: 800, align: 'center' })

  symSwitch(ctx, swX, yB, { closed: ui.lever > 0.86, scale: s, ink: on ? '#81C784' : '#B0BEC5' })
  txt(ctx, ui.on ? '开关（闭合）' : '开关（断开）', swX, yB + 17 * s, { color: on ? '#A5D6A7' : '#90A4AE', fs: 7.6 * s, weight: 800, align: 'center' })

  /* 滑变：分压模式（下柱 A、B 接电源，上柱 D 取输出） */
  const { ax } = drawDarkRheostat(ctx, LG, { r: ui.ratio, on, hl: ui.hlIdx === 2 ? 1 : 0, clock, mode: 'divider' })
  const ratioTag = `滑动变阻器 ${RHEO_MAX} Ω 2 A · 分压三端（两下 + 一上）`
  txt(ctx, ratioTag, bxL + LG.RW / 2, yBoxBot + 15 * s, {
    color: on ? '#FFD54F' : '#B0BEC5', fs: fitFs(ctx, ratioTag, 7.8 * s, LG.RW + 60 * s), weight: 900, align: 'center',
  })

  /* 取出的电压段：A → P 括线（画在杆上方；窄画布只留括线，读数看右栏） */
  if (ax - bxL > 26 * s) {
    const yBr = yT - 8 * s
    ctx.save()
    ctx.strokeStyle = 'rgba(255,213,79,0.85)'
    ctx.lineWidth = 1.2 * s
    ctx.beginPath()
    ctx.moveTo(bxL, yBr + 4 * s); ctx.lineTo(bxL, yBr)
    ctx.moveTo(bxL, yBr); ctx.lineTo(ax, yBr)
    ctx.moveTo(ax, yBr); ctx.lineTo(ax, yBr + 4 * s)
    ctx.stroke()
    ctx.restore()
    if (G.k > 0.9) {
      txt(ctx, `A → P 取出的电压 U = ${f2(ui.U)} V`, bxR, yBr - 8 * s, { color: '#FFD54F', fs: 7.4 * s, weight: 900, align: 'right' })
    }
  }

  /* ---- 流动点 ---- */
  if (on) {
    const ph = ui.flow || 0
    /* 电源回路（丝内电流 = 两支路之和） */
    const loop = [
      { x: battX - hBat, y: yB }, { x: xA, y: yB }, { x: xA, y: yBox },
      { x: bxL - LG.off, y: yBox }, { x: bxL, y: yBox }, { x: bxR, y: yBox },
      { x: xB, y: yBox }, { x: xB, y: yB }, { x: swX + hSw, y: yB },
      { x: swX - hSw, y: yB }, { x: battX + hBat, y: yB },
    ]
    dotsAlong(ctx, loop, { gap: 24 * s, phase: ph, color: '#FF5252', r: 1.9 * s, alpha: 0.95 })
    dotsAlong(ctx, loop, { gap: 34 * s, phase: ph, color: '#FFD54F', r: 1.5 * s, alpha: 0.8, rev: true })
    /* 负载支路（灯 + 电流表，电流较小） */
    const load = [
      { x: xA, y: yL }, { x: LG.lampL, y: yL }, { x: LG.lampR, y: yL },
      { x: xAm - rMet, y: yL }, { x: xAm + rMet, y: yL }, { x: xD, y: yL },
      { x: xD, y: yT }, { x: bxR, y: yT }, { x: ax, y: yT }, { x: ax, y: yBox },
    ]
    dotsAlong(ctx, load, { gap: 30 * s, phase: ph * 0.6, color: '#FF8A65', r: 1.7 * s, alpha: 0.9 })
  }

  /* ---- ① 高亮环 ---- */
  if (ui.hlIdx >= 0) {
    const pulse = 0.5 + 0.5 * Math.sin(clock * 4.2)
    const boxes = [
      [battX - hBat - 9 * s, yB - 17 * s, (hBat + 9) * 2 * s, 36 * s],
      [swX - hSw - 9 * s, yB - 17 * s, (hSw + 9) * 2 * s, 36 * s],
      [bxL - 16 * s, yT - 14 * s, LG.RW + 32 * s, (yBoxBot - yT) + 30 * s],
      [xLamp - LG.rLamp - 10 * s, yL - 16 * s, (LG.rLamp + 10) * 2 * s, 34 * s],
      [xAm - rMet - 10 * s, yL - 16 * s, (rMet + 10) * 2 * s, 34 * s],
      [xLamp - rV - 12 * s, yV - 16 * s, (rV + 12) * 2 * s, 34 * s],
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
    const names = ['学生电源', '开关', '滑动变阻器（分压三端）', '小灯泡', '电流表（外接：串在灯支路）', '电压表（只并灯）']
    const n = names[ui.hlIdx]
    if (n) {
      txt(ctx, `← ${n}`, G.x0 + 2, G.stageTop + 24, { color: hexA('#FFD54F', 0.6 + 0.4 * pulse), fs: 9.2, weight: 900 })
    }
  }

  /* ---- ② 分压 vs 限流：电压区间条 ---- */
  if (showLimitHint) {
    const barW = Math.min(G.stageW - 30, 430)
    const bx0 = G.cx - barW / 2
    const by = G.stageBot - 40
    const xOf = (u) => bx0 + (Math.max(0, Math.min(E, u)) / E) * barW
    ctx.save()
    ctx.fillStyle = 'rgba(255,255,255,0.10)'
    rr(ctx, bx0, by - 6, barW, 12, 6); ctx.fill()
    ctx.fillStyle = 'rgba(56,189,248,0.85)'
    rr(ctx, bx0, by - 6, Math.max(0, xOf(ui.U) - bx0), 12, 6); ctx.fill()
    ctx.restore()
    txt(ctx, '0 V', bx0 - 4, by, { color: '#90A4AE', fs: 7.4, weight: 800, align: 'right' })
    txt(ctx, `${f2(E)} V`, bx0 + barW + 4, by, { color: '#90A4AE', fs: 7.4, weight: 800 })
    /* 限流最低点 */
    const xl = xOf(LIMIT_MIN.U)
    ctx.save()
    ctx.strokeStyle = 'rgba(255,138,128,0.95)'
    ctx.lineWidth = 1.6
    ctx.setLineDash([4, 3])
    ctx.beginPath(); ctx.moveTo(xl, by - 14); ctx.lineTo(xl, by + 8); ctx.stroke()
    ctx.restore()
    txt(ctx, `限流最低 ${f2(LIMIT_MIN.U)} V`, xl + 6, by + 14, { color: '#FF8A80', fs: 7.6, weight: 900 })
    txt(ctx, `分压可从 0.00 V 起调（现在 ${f2(ui.U)} V）`, bx0, by - 12, { color: '#7DD3FC', fs: 7.6, weight: 900 })
  }
}

/* ==================== 坐标纸（③④） ==================== */
function drawGrid(ctx, P) {
  ctx.save()
  ctx.strokeStyle = 'rgba(150,190,230,0.13)'
  ctx.lineWidth = 1
  for (let u = 0; u <= P.UMAX + 1e-6; u += 0.2) {
    ctx.beginPath(); ctx.moveTo(P.X(u), P.y1); ctx.lineTo(P.X(u), P.y0); ctx.stroke()
  }
  for (let v = 0; v <= P.IMAX + 1e-6; v += 0.04) {
    ctx.beginPath(); ctx.moveTo(P.x0, P.Y(v)); ctx.lineTo(P.x1, P.Y(v)); ctx.stroke()
  }
  ctx.strokeStyle = 'rgba(210,230,250,0.55)'
  ctx.lineWidth = 1.4
  ctx.beginPath(); ctx.moveTo(P.x0, P.y0); ctx.lineTo(P.x1, P.y0); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(P.x0, P.y0); ctx.lineTo(P.x0, P.y1); ctx.stroke()
  ctx.restore()
  for (let u = 0; u <= P.UMAX + 1e-6; u += 0.4) {
    txt(ctx, u.toFixed(1), P.X(u), P.y0 + 12, { color: '#8FA6B5', fs: 8, weight: 700, align: 'center' })
  }
  for (let v = 0; v <= P.IMAX + 1e-6; v += 0.08) {
    txt(ctx, v.toFixed(2), P.x0 - 7, P.Y(v), { color: '#8FA6B5', fs: 8, weight: 700, align: 'right' })
  }
  txt(ctx, 'U / V', P.x1, P.y0 + 28, { color: '#B0C4D0', fs: 9.4, weight: 900, align: 'right' })
  txt(ctx, 'I / A', P.x0, P.y1 - 10, { color: '#B0C4D0', fs: 9.4, weight: 900 })
}

function drawPointsCurve(ctx, P, pts, { reveal = 1, curve = true, color = '#FFD54F', origin = false } = {}) {
  const vis = pts.filter((p) => p.U <= reveal * 3 + 0.001 && p.shown !== false)
  if (curve && vis.length >= 2) {
    ctx.save()
    ctx.strokeStyle = hexA(color, 0.92)
    ctx.lineWidth = 2.4
    ctx.lineJoin = 'round'
    ctx.shadowColor = hexA(color, 0.5)
    ctx.shadowBlur = 7
    ctx.beginPath()
    if (origin) ctx.moveTo(P.X(0), P.Y(0))
    vis.forEach((p, i) => {
      const x = P.X(p.U)
      const y = P.Y(p.I)
      if (!i) { if (origin) ctx.lineTo(x, y); else ctx.moveTo(x, y) }
      else {
        const a = vis[i - 1]
        const mx = (P.X(a.U) + x) / 2
        const my = (P.Y(a.I) + y) / 2
        ctx.quadraticCurveTo(P.X(a.U), P.Y(a.I), mx, my)
        if (i === vis.length - 1) ctx.quadraticCurveTo(x, y, x, y)
      }
    })
    ctx.stroke()
    ctx.restore()
  }
  vis.forEach((p) => {
    ctx.save()
    ctx.fillStyle = color
    ctx.shadowColor = hexA(color, 0.8)
    ctx.shadowBlur = 6
    ctx.beginPath(); ctx.arc(P.X(p.U), P.Y(p.I), 3.2, 0, Math.PI * 2); ctx.fill()
    ctx.restore()
  })
  /* 原点：U = 0 时 I 必为 0（教材必测的第 0 点） */
  if (origin && vis.length >= 2) {
    ctx.save()
    ctx.strokeStyle = hexA(color, 0.85)
    ctx.lineWidth = 1.4
    ctx.beginPath(); ctx.arc(P.X(0), P.Y(0), 3.0, 0, Math.PI * 2); ctx.stroke()
    ctx.restore()
    txt(ctx, 'U = 0 时 I 必为 0（不必单测）', P.X(0) + 5, P.Y(0) + 30, { color: hexA(color, 0.8), fs: 7.4, weight: 800 })
  }
}

export function drawPlot(ctx, G, ui, { step = 2, t = 0, TL = {} } = {}) {
  const P = plotGeom(G)
  /* 坐标纸底板 */
  ctx.save()
  rr(ctx, P.x0 - 44, P.y1 - 18, P.w + 72, P.h + 62, 12)
  ctx.fillStyle = 'rgba(8,16,30,0.55)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,170,230,0.18)'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.restore()
  drawGrid(ctx, P)

  const pts = ui.points || []
  const revealP = step === 3 ? 1 : clamp01((t - (TL.CUR0 || 0.8)) / Math.max(0.001, (TL.CUR1 || 3.2) - (TL.CUR0 || 0.8)))
  const shownCount = step === 3 ? pts.length : Math.min(pts.length, Math.floor(revealP * pts.length + 1e-6))
  const vis = pts.slice(0, shownCount)
  drawPointsCurve(ctx, P, vis, { reveal: 9, curve: true, origin: true })

  /* ④ 定值电阻直线对照 */
  if (step === 3) {
    const lp = clamp01((t - (TL.LINE0 || 3.4)) / Math.max(0.001, (TL.LINE1 || 5.2) - (TL.LINE0 || 3.4)))
    if (lp > 0) {
      const uEnd = 2.4 * smooth(lp)
      ctx.save()
      ctx.strokeStyle = 'rgba(165,214,167,0.9)'
      ctx.lineWidth = 2
      ctx.setLineDash([6, 4])
      ctx.beginPath()
      ctx.moveTo(P.X(0), P.Y(0))
      ctx.lineTo(P.X(uEnd), P.Y(fixedI(uEnd)))
      ctx.stroke()
      ctx.restore()
      if (lp > 0.9) {
        txt(ctx, `${FIXED_R} Ω 定值电阻：I 与 U 成正比（直线）`, P.X(1.05), P.Y(fixedI(1.05)) - 13, {
          color: '#A5D6A7', fs: 8.2, weight: 900, align: 'left',
        })
      }
    }
  }

  /* 逐点数值（③ 只标最新一个，④ 全标） */
  if (vis.length) {
    const last = vis[vis.length - 1]
    ctx.save()
    const lx = P.X(last.U)
    const ly = P.Y(last.I)
    ctx.strokeStyle = 'rgba(255,213,79,0.5)'
    ctx.lineWidth = 1
    ctx.setLineDash([3, 3])
    ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx, P.y0); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(P.x0, ly); ctx.stroke()
    ctx.restore()
    const lab = `(${f2(last.U)} V, ${f3(last.I)} A)`
    txt(ctx, lab, Math.min(P.x1 - 6, lx + 8), Math.max(P.y1 + 12, ly - 12), { color: '#FFE082', fs: 8.4, weight: 900, align: 'left' })
  }

  /* ④ R–U 派生小图 */
  if (step === 3) {
    const rp = clamp01((t - (TL.RU0 || 5.4)) / Math.max(0.001, (TL.RU1 || 7.6) - (TL.RU0 || 5.4)))
    if (rp > 0) {
      const w = Math.min(180, P.w * 0.34)
      const h = Math.min(114, P.h * 0.36)
      const bx = P.x1 - w - 6
      const by = P.y0 - h - 16
      ctx.save()
      rr(ctx, bx, by, w, h, 9)
      ctx.fillStyle = 'rgba(10,20,38,0.92)'
      ctx.fill()
      ctx.strokeStyle = 'rgba(120,170,230,0.30)'
      ctx.lineWidth = 1
      ctx.stroke()
      ctx.restore()
      txt(ctx, 'R = U/I（Ω）', bx + 8, by + 12, { color: '#B0C4D0', fs: 7.6, weight: 900 })
      const Rmax = 9
      const gx0 = bx + 26
      const gx1 = bx + w - 10
      const gy0 = by + h - 16
      const gy1 = by + 22
      const RX = (u) => gx0 + (Math.max(0, Math.min(2.5, u)) / 2.5) * (gx1 - gx0)
      const RY = (r) => gy0 - (Math.max(0, Math.min(Rmax, r)) / Rmax) * (gy0 - gy1)
      ctx.save()
      ctx.strokeStyle = 'rgba(210,230,250,0.45)'
      ctx.lineWidth = 1.1
      ctx.beginPath(); ctx.moveTo(gx0, gy0); ctx.lineTo(gx1, gy0); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(gx0, gy0); ctx.lineTo(gx0, gy1); ctx.stroke()
      ctx.restore()
      txt(ctx, '1.2', gx0 - 3, RY(COLD_R), { color: '#78909C', fs: 6.8, weight: 700, align: 'right' })
      txt(ctx, '8.3', gx0 - 3, RY(RATED.R), { color: '#78909C', fs: 6.8, weight: 700, align: 'right' })
      txt(ctx, '2.5 V', gx1, gy0 + 8, { color: '#78909C', fs: 6.8, weight: 700, align: 'right' })
      const n = Math.max(2, Math.round(rp * (POINTS.length + 1)))
      const series = [{ U: 0, R: COLD_R }, ...POINTS.map((p) => ({ U: p.U, R: p.R }))]
      ctx.save()
      ctx.strokeStyle = '#FFB74D'
      ctx.lineWidth = 2
      ctx.beginPath()
      series.slice(0, n).forEach((p, i) => {
        const x = RX(p.U)
        const y = RY(p.R)
        if (!i) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      })
      ctx.stroke()
      ctx.restore()
      series.slice(0, n).forEach((p, i) => {
        ctx.save()
        ctx.fillStyle = i === 0 ? '#7DD3FC' : '#FFB74D'
        ctx.beginPath(); ctx.arc(RX(p.U), RY(p.R), 2.2, 0, Math.PI * 2); ctx.fill()
        ctx.restore()
      })
      if (rp > 0.75) {
        txt(ctx, `0 V：${f2(COLD_R)} Ω → 2.5 V：${f2(RATED.R)} Ω`, bx + 8, by + h - 5, { color: '#FFE082', fs: 6.8, weight: 800 })
      }
    }
  }
}

/* ==================== 总装 ==================== */
export function drawScene(ctx, L, step, t, ui, { clock, TL, title, chips, captions, captionDur } = {}) {
  const G = ecGeom(L)
  drawGvDarkSpace(ctx, L)
  drawTopBar(ctx, G, title, chips)

  const arr = captions || []
  if (arr.length) {
    const ci = Math.min(arr.length - 1, Math.floor((t / (captionDur || 10)) * arr.length))
    const cap = `▸ ${arr[ci]}`
    txt(ctx, cap, L.left + 16, L.top + L.H - 12, { color: '#B0C4D0', fs: fitFs(ctx, cap, 9.2, L.W - 34), weight: 700 })
  }

  if (step >= 2) {
    topPills(ctx, G, ui.pills)
    drawPlot(ctx, G, ui, { step, t, TL })
    return
  }

  const LG = divGeom(G)
  topPills(ctx, G, ui.pills)
  drawCircuit(ctx, G, LG, ui, { showLimitHint: step === 1, clock })
  drawLegend(ctx, G, G.stageBot - 2, ui.on)

  /* 读数卡（画布右上角，与右栏 live 同源） */
  const cw = 132
  const ch = 66
  const cx = G.x1 - cw
  const cy = G.stageTop + 6
  ctx.save()
  rr(ctx, cx, cy, cw, ch, 10)
  ctx.fillStyle = 'rgba(10,20,38,0.92)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,170,230,0.30)'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.restore()
  txt(ctx, '两表读数', cx + 10, cy + 12, { color: '#8FA6B5', fs: 7.4, weight: 800 })
  txt(ctx, `U = ${f2(ui.U)} V`, cx + 10, cy + 28, { color: '#A5D6A7', fs: 10.4, weight: 900, font: MONO })
  txt(ctx, `I = ${f3(ui.I)} A`, cx + 10, cy + 43, { color: '#7DD3FC', fs: 10.4, weight: 900, font: MONO })
  txt(ctx, `R = ${ui.U > 0.02 ? `${f2(ui.R)} Ω` : `${f2(COLD_R)} Ω`}`, cx + 10, cy + 58, {
    color: '#FFD54F', fs: 9.6, weight: 900, font: MONO,
  })
}