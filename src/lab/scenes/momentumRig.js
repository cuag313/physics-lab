/**
 * momentumRig.js — 探究动量守恒定律 共享写实画法（力学第 20 项 · 高中力学）
 *
 * 对标 NB 暗场画风 + 人教选择性必修一 §1.4「气垫导轨 + 两只光电门 + 数字计时器」装置图：
 *   深灰暗场 + 橙色实验桌（沿用 energyRig.drawEnergyRoom 同一套）
 *   + 气垫导轨（1.20 m = 360 px，3 px/cm；银灰拉丝轨面 + 一排气孔 + 两端缓冲头 + 两只三角支架）
 *   + 气源（桌上小箱体，绿色电源灯 + 导管连续接到导轨左端进气口，无断点）
 *   + 两只滑块 A（橙）/ B（蓝），12×5.3 cm = 36×16 px，顶部中央竖「挡光片」（宽 d = 1.00 cm）
 *   + 两只光电门（立柱 + 上下叉臂 + 竖直红外光束，挡光片过门时红色 LED 亮）
 *   + 数字计时器（桌上左前，绿色 LCD 显示「门1 / 门2」挡光时间 Δt，0.1 ms 分辨率）
 * 设计基准：纵 500 px（y −250..250），横 ≥ 700 px 随画布自适应；M_PPC = 300 px/m = 3 px/cm。
 * 所有物理量来自 momentumModel.js；Tab1 / Tab2 共用本文件。
 */
import { rr, txt, FONT, MONO } from './densityRig'
import { drawEnergyRoom, drawECards, drawEStatus, drawETag } from './energyRig'
import { GLIDER_LEN, X1_START, X2_START, X_GATE1, X_GATE2, TRACK_LEN } from './momentumModel'

export const M_PPC = 300 // px / m = 3 px / cm
export const M_BASE_W = 700
export const M_BASE_H = 500
export const M_PARTS = ['track', 'pump', 'glider1', 'glider2', 'gate1', 'gate2', 'timer']
export const M_PART_NAME = {
  track: '气垫导轨', pump: '气源', glider1: '滑块 A', glider2: '滑块 B',
  gate1: '光电门 1', gate2: '光电门 2', timer: '数字计时器',
}

export const M_Y = {
  TABLE: 176, // 桌面上表面 y（同 energyRig）
  RAIL_TOP: 96, // 轨面上表面 y（离桌 80 px ≈ 26.7 cm）
  RAIL_H: 14,
  GLIDER_W: 36, // 12 cm
  GLIDER_H: 16, // 5.3 cm
  GLIDER_TOP: 80, // 96 − 16
  FLAG_TOP: 64, FLAG_BOT: 74, FLAG_WPX: 3, // 挡光片（可见宽 3 px = 1.00 cm d；高 10 px）
  GATE_TOP: 56,
  TIMER_X: 4, TIMER_Y: 124, TIMER_W: 56, TIMER_H: 48,
  PUMP_X: 80, PUMP_Y: 145, PUMP_W: 86, PUMP_H: 31,
  PANEL_W: 300,
}

/** 自适应布局：纵向恒 500 设计高，横向 W ≥ 700（更宽时两端留白更大） */
export function momentumLayout(w, h) {
  const k = Math.min(h / M_BASE_H, w / M_BASE_W) || 1
  const W = w / k
  const H = h / k
  return { W, H, k, left: -W / 2, right: W / 2, top: -H / 2, bottom: H / 2 }
}

/** 场景关键锚点：x0 导轨左端、gx1/gx2 光电门中心、panelX 右侧读数栏左沿 */
export function mGeom(L) {
  const x0 = L.left + 16
  const gx1 = x0 + X_GATE1 * M_PPC
  const gx2 = x0 + X_GATE2 * M_PPC
  const timerX = L.left + M_Y.TIMER_X
  const timerY = M_Y.TIMER_Y
  const pumpX = L.left + M_Y.PUMP_X
  const pumpY = M_Y.PUMP_Y
  return {
    x0, gx1, gx2, timerX, timerY, pumpX, pumpY,
    px: (xm) => x0 + xm * M_PPC,
    leg1: x0 + 170, leg2: x0 + 330,
    panelX: L.right - M_Y.PANEL_W - 16, panelW: M_Y.PANEL_W,
  }
}

/** 装配阶段：待装器材的虚线框位置 */
export function mGhostBox(L, part) {
  const G = mGeom(L)
  switch (part) {
    case 'track': return { x: G.x0 - 6, y: M_Y.RAIL_TOP - 8, w: TRACK_LEN * M_PPC + 12, h: 30 }
    case 'pump': return { x: G.pumpX - 5, y: G.pumpY - 5, w: M_Y.PUMP_W + 10, h: M_Y.PUMP_H + 5 }
    case 'glider1': return { x: G.px(X1_START) - 20, y: M_Y.FLAG_TOP - 2, w: 40, h: 36 }
    case 'glider2': return { x: G.px(X2_START) - 20, y: M_Y.FLAG_TOP - 2, w: 40, h: 36 }
    case 'gate1': return { x: G.gx1 - 22, y: M_Y.GATE_TOP - 2, w: 44, h: 124 }
    case 'gate2': return { x: G.gx2 - 22, y: M_Y.GATE_TOP - 2, w: 44, h: 124 }
    default: return { x: G.timerX - 2, y: G.timerY - 2, w: M_Y.TIMER_W + 4, h: M_Y.TIMER_H + 6 }
  }
}

/* ================================================================== */
/* 画法零件                                                            */
/* ================================================================== */
function metalGrad(ctx, x, y0, y1, stops) {
  const g = ctx.createLinearGradient(x, y0, x, y1)
  stops.forEach(([p, c]) => g.addColorStop(p, c))
  return g
}

function drawTrack(ctx, L, on) {
  const G = mGeom(L)
  const { x0, leg1, leg2, gx1, gx2 } = G
  const LEN = TRACK_LEN * M_PPC
  const T = M_Y.RAIL_TOP
  const B = T + M_Y.RAIL_H
  // 两只三角支架（先画，压在导轨下面）
  ;[leg1, leg2].forEach((cx) => {
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(cx - 12, B)
    ctx.lineTo(cx + 12, B)
    ctx.lineTo(cx + 17, M_Y.TABLE)
    ctx.lineTo(cx - 17, M_Y.TABLE)
    ctx.closePath()
    ctx.fillStyle = metalGrad(ctx, cx, B, M_Y.TABLE, [[0, '#5A6772'], [0.5, '#3E4A54'], [1, '#2A323A']])
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1; ctx.stroke()
    ctx.restore()
    rr(ctx, cx - 15, B - 1, 30, 5, 1.5); ctx.fillStyle = '#79868F'; ctx.fill()
    rr(ctx, cx - 21, M_Y.TABLE - 6, 42, 6, 1.8); ctx.fillStyle = '#232A30'; ctx.fill()
  })
  // 导轨主体
  rr(ctx, x0, T, LEN, M_Y.RAIL_H, 2.5)
  ctx.fillStyle = metalGrad(ctx, x0, T, B, [[0, '#EDF2F6'], [0.3, '#CDD6DE'], [0.72, '#9FACB8'], [1, '#77848F']])
  ctx.fill()
  ctx.strokeStyle = '#5E6B76'; ctx.lineWidth = 0.9; ctx.stroke()
  // 轨面高光
  ctx.fillStyle = 'rgba(255,255,255,0.88)'
  ctx.fillRect(x0 + 2.5, T + 1, LEN - 5, 1.8)
  // 一排气孔
  for (let x = x0 + 10; x <= x0 + LEN - 10; x += 10.5) {
    ctx.beginPath()
    ctx.arc(x, T + 8.6, 1.0, 0, Math.PI * 2)
    ctx.fillStyle = '#4E5A65'; ctx.fill()
  }
  // 两端缓冲头
  rr(ctx, x0 - 4, T + 2, 6, M_Y.RAIL_H - 4, 1.5); ctx.fillStyle = '#66737E'; ctx.fill()
  rr(ctx, x0 + LEN - 2, T + 2, 6, M_Y.RAIL_H - 4, 1.5); ctx.fillStyle = '#66737E'; ctx.fill()
  // 刻度（每 10 cm 一小格，标在轨底前沿下）
  ctx.save()
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 0.9
  for (let cm = 0; cm <= 120; cm += 10) {
    const x = x0 + cm * 3
    ctx.beginPath(); ctx.moveTo(x, B + 1); ctx.lineTo(x, B + (cm % 30 === 0 ? 5 : 3)); ctx.stroke()
  }
  ctx.restore()
  // 进气口（导轨左端下方）+ 气源开时的淡蓝气流
  rr(ctx, x0 + 1, B - 1, 7, 5, 1.5); ctx.fillStyle = on ? '#26C6DA' : '#5B6772'; ctx.fill()
  // 两只光电门底座位置提示（由 drawGate 画）
  void gx1; void gx2
}

function drawPump(ctx, L, installed, on, clock) {
  if (!installed) return
  const G = mGeom(L)
  const { x, y } = { x: G.pumpX, y: G.pumpY }
  const W = M_Y.PUMP_W
  const H = M_Y.PUMP_H
  // 导管：气源顶部 → 上方横走 → 导轨左端进气口（连续贝塞尔，无断点）
  const hx0 = x + W - 26
  const hx1 = G.x0 + 4.5
  const hy = y - 25
  ctx.save()
  ctx.lineCap = 'round'
  ctx.strokeStyle = '#3F6E7A'; ctx.lineWidth = 3.4
  ctx.beginPath()
  ctx.moveTo(hx0, y + 1)
  ctx.bezierCurveTo(hx0, hy - 10, hx0 - 22, hy, hx0 - 48, hy)
  ctx.lineTo(hx1 + 14, hy)
  ctx.bezierCurveTo(hx1 + 3, hy, hx1, hy + 4, hx1, M_Y.RAIL_TOP + M_Y.RAIL_H + 2)
  ctx.stroke()
  ctx.strokeStyle = on ? 'rgba(128,222,234,0.9)' : 'rgba(144,164,174,0.75)'; ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(hx0, y + 1)
  ctx.bezierCurveTo(hx0, hy - 10, hx0 - 22, hy, hx0 - 48, hy)
  ctx.lineTo(hx1 + 14, hy)
  ctx.bezierCurveTo(hx1 + 3, hy, hx1, hy + 4, hx1, M_Y.RAIL_TOP + M_Y.RAIL_H + 2)
  ctx.stroke()
  ctx.restore()
  // 机箱
  rr(ctx, x, y, W, H, 4)
  ctx.fillStyle = metalGrad(ctx, x, y, y + H, [[0, '#DCE4EA'], [0.45, '#B4C0CA'], [1, '#8794A0']])
  ctx.fill()
  ctx.strokeStyle = '#5E6B76'; ctx.lineWidth = 1; ctx.stroke()
  // 底部脚垫
  rr(ctx, x + 6, y + H - 2, 12, 3, 1.5); ctx.fillStyle = '#232A30'; ctx.fill()
  rr(ctx, x + W - 18, y + H - 2, 12, 3, 1.5); ctx.fillStyle = '#232A30'; ctx.fill()
  // 顶面提手
  rr(ctx, x + 12, y - 3, W - 50, 4, 2); ctx.fillStyle = '#7A8792'; ctx.fill()
  // 面板：散热格栅
  ctx.save()
  ctx.strokeStyle = 'rgba(38,50,56,0.45)'; ctx.lineWidth = 1.3
  for (let i = 0; i < 4; i += 1) {
    const ly = y + 9 + i * 4.6
    ctx.beginPath(); ctx.moveTo(x + 10, ly); ctx.lineTo(x + 40, ly); ctx.stroke()
  }
  ctx.restore()
  // 电源灯 + 开关
  const lx = x + 50
  const ly = y + 12
  if (on) {
    const g = ctx.createRadialGradient(lx, ly, 0.5, lx, ly, 8)
    g.addColorStop(0, 'rgba(105,240,174,0.85)'); g.addColorStop(1, 'rgba(105,240,174,0)')
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(lx, ly, 8, 0, Math.PI * 2); ctx.fill()
  }
  ctx.beginPath(); ctx.arc(lx, ly, 2.6, 0, Math.PI * 2)
  ctx.fillStyle = on ? '#00E676' : '#37474F'; ctx.fill()
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 0.8; ctx.stroke()
  txt(ctx, on ? '气源 开' : '气源 关', lx, y + 22, { color: on ? '#1B5E20' : '#455A64', fs: 7.2, weight: 900, align: 'center' })
  txt(ctx, '气泵', x + 68, y + 11, { color: '#37474F', fs: 8.2, weight: 900, align: 'center' })
  txt(ctx, 'AC 220V', x + 68, y + 21, { color: '#546E7A', fs: 5.8, weight: 700, align: 'center', font: MONO })
  // 开气源时导管口小气泡
  if (on) {
    for (let i = 0; i < 3; i += 1) {
      const ph = (clock * 1.6 + i * 0.37) % 1
      ctx.beginPath()
      ctx.arc(hx0 - 26 - ph * 26, hy - 2 - ph * 3, 1.4 - ph * 0.6, 0, Math.PI * 2)
      ctx.fillStyle = `rgba(178,235,242,${0.75 - ph * 0.5})`; ctx.fill()
    }
  }
}

function drawGate(ctx, gx, label, active) {
  const B = M_Y.TABLE - 7
  // 底座
  rr(ctx, gx - 22, B, 16, 7, 1.8)
  ctx.fillStyle = metalGrad(ctx, 0, B, B + 7, [[0, '#5E6B76'], [1, '#2C353C']])
  ctx.fill()
  // 立柱
  rr(ctx, gx - 16, M_Y.GATE_TOP + 2, 6, B - M_Y.GATE_TOP, 1.5)
  ctx.fillStyle = metalGrad(ctx, gx - 16, 0, gx - 10, [[0, '#8B98A3'], [0.5, '#5C6973'], [1, '#3B454D']])
  ctx.fill()
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 0.7; ctx.stroke()
  // 上下叉臂（水平伸到挡光片两侧）
  rr(ctx, gx - 16, M_Y.GATE_TOP, 30, 6, 2); ctx.fillStyle = '#2E3942'; ctx.fill()
  rr(ctx, gx - 16, M_Y.FLAG_BOT + 1, 30, 5, 2); ctx.fillStyle = '#2E3942'; ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.16)'
  ctx.fillRect(gx - 13, M_Y.GATE_TOP + 1, 24, 1.1)
  // 红外光束（上下叉臂之间）
  ctx.save()
  ctx.lineCap = 'round'
  if (active) {
    ctx.strokeStyle = 'rgba(255,23,68,0.35)'; ctx.lineWidth = 4.2
    ctx.beginPath(); ctx.moveTo(gx, M_Y.GATE_TOP + 6); ctx.lineTo(gx, M_Y.FLAG_BOT + 1); ctx.stroke()
  }
  ctx.strokeStyle = active ? '#FF1744' : 'rgba(255,110,110,0.8)'
  ctx.lineWidth = active ? 2 : 1.1
  ctx.beginPath(); ctx.moveTo(gx, M_Y.GATE_TOP + 6); ctx.lineTo(gx, M_Y.FLAG_BOT + 1); ctx.stroke()
  ctx.restore()
  // 指示灯
  const lx = gx + 8
  const ly = M_Y.GATE_TOP + 3
  if (active) {
    const g = ctx.createRadialGradient(lx, ly, 0.4, lx, ly, 7)
    g.addColorStop(0, 'rgba(255,82,82,0.9)'); g.addColorStop(1, 'rgba(255,82,82,0)')
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(lx, ly, 7, 0, Math.PI * 2); ctx.fill()
  }
  ctx.beginPath(); ctx.arc(lx, ly, 2.1, 0, Math.PI * 2)
  ctx.fillStyle = active ? '#FF5252' : '#6D2B2B'; ctx.fill()
  // 标签药丸（门头上方暗场）
  ctx.save()
  ctx.font = `800 8.2px ${FONT}`
  const tw = ctx.measureText(label).width + 14
  rr(ctx, gx - 2 - tw / 2, M_Y.GATE_TOP - 20, tw, 14, 7)
  ctx.fillStyle = 'rgba(15,22,28,0.72)'; ctx.fill()
  ctx.strokeStyle = 'rgba(255,213,79,0.5)'; ctx.lineWidth = 0.8; ctx.stroke()
  ctx.restore()
  txt(ctx, label, gx - 2, M_Y.GATE_TOP - 12.6, { color: '#FFE082', fs: 8.2, weight: 800, align: 'center' })
}

function drawGlider(ctx, L, { xm, color, letter, massG, type, stuckToRight, showFlag = true }) {
  const G = mGeom(L)
  const cx = G.px(xm)
  const W = M_Y.GLIDER_W
  const H = M_Y.GLIDER_H
  const top = M_Y.GLIDER_TOP
  const x = cx - W / 2
  // 挡光片：竖杆 + 顶部挡光板（过门时挡光板横截光束）
  if (showFlag) {
    ctx.fillStyle = '#B0BEC5'
    ctx.fillRect(cx - 0.9, M_Y.FLAG_BOT, 1.8, top - M_Y.FLAG_BOT)
    rr(ctx, cx - M_Y.FLAG_WPX / 2, M_Y.FLAG_TOP, M_Y.FLAG_WPX, M_Y.FLAG_BOT - M_Y.FLAG_TOP, 0.8)
    ctx.fillStyle = '#ECEFF1'; ctx.fill()
    ctx.strokeStyle = '#78909C'; ctx.lineWidth = 0.7; ctx.stroke()
  }
  // 滑块身
  const cs = color === 'A'
    ? [[0, '#FFB067'], [0.42, '#F57C2E'], [1, '#C63F0E']]
    : [[0, '#7FC8FF'], [0.42, '#3B8FE0'], [1, '#1657A8']]
  rr(ctx, x, top, W, H, 4)
  ctx.fillStyle = metalGrad(ctx, x, top, top + H, cs)
  ctx.fill()
  ctx.strokeStyle = color === 'A' ? '#8E2A06' : '#0D3A72'; ctx.lineWidth = 1; ctx.stroke()
  // 顶部高光
  ctx.fillStyle = 'rgba(255,255,255,0.42)'
  rr(ctx, x + 3.5, top + 1.6, W - 7, 1.8, 0.9); ctx.fill()
  // 碰端：弹性 = 银色缓冲弹簧片；非弹性 = 黑色尼龙搭扣
  const padX = color === 'A' ? x + W - 3.2 : x
  if (color === 'A') {
    if (type === 'elastic') {
      rr(ctx, padX, top + 4, 3.2, H - 8, 1.2); ctx.fillStyle = '#E0E6EB'; ctx.fill()
      ctx.strokeStyle = '#607D8B'; ctx.lineWidth = 0.7; ctx.stroke()
      ctx.strokeStyle = '#90A4AE'; ctx.lineWidth = 0.8
      ctx.beginPath()
      ctx.moveTo(padX + 1.6, top + 5)
      for (let i = 1; i <= 4; i += 1) ctx.lineTo(padX + (i % 2 ? 3.6 : 0), top + 4 + (i * (H - 8)) / 4)
      ctx.stroke()
    } else {
      rr(ctx, padX, top + 4, 2.8, H - 8, 1); ctx.fillStyle = '#263238'; ctx.fill()
    }
  } else if (type === 'elastic') {
    rr(ctx, padX, top + 4, 3.2, H - 8, 1.2); ctx.fillStyle = '#E0E6EB'; ctx.fill()
    ctx.strokeStyle = '#607D8B'; ctx.lineWidth = 0.7; ctx.stroke()
    ctx.strokeStyle = '#90A4AE'; ctx.lineWidth = 0.8
    ctx.beginPath()
    ctx.moveTo(padX + 1.6, top + 5)
    for (let i = 1; i <= 4; i += 1) ctx.lineTo(padX + (i % 2 ? -0.4 : 3.2), top + 4 + (i * (H - 8)) / 4)
    ctx.stroke()
  } else {
    rr(ctx, padX, top + 4, 2.8, H - 8, 1); ctx.fillStyle = '#263238'; ctx.fill()
  }
  // 粘合钩（非弹性已粘连）
  if (stuckToRight) {
    ctx.strokeStyle = '#ECEFF1'; ctx.lineWidth = 1.4
    ctx.beginPath(); ctx.moveTo(x + W - 0.6, top + 8); ctx.lineTo(x + W - 0.2, top + 8); ctx.stroke()
  }
  // 滑块上的白色标识
  txt(ctx, `${letter} ${massG} g`, cx, top + H / 2 + 0.4, { color: '#FFFFFF', fs: 8.4, weight: 900, align: 'center' })
}

function drawTimer(ctx, L, installed, pulses) {
  if (!installed) return
  const G = mGeom(L)
  const { timerX: x, timerY: y } = G
  const W = M_Y.TIMER_W
  const H = M_Y.TIMER_H
  rr(ctx, x, y, W, H, 3.5)
  ctx.fillStyle = metalGrad(ctx, x, y, y + H, [[0, '#E3E9EE'], [0.45, '#BCC7D0'], [1, '#8C99A5']])
  ctx.fill()
  ctx.strokeStyle = '#5E6B76'; ctx.lineWidth = 1; ctx.stroke()
  txt(ctx, '数字计时器', x + W / 2, y + 6.6, { color: '#37474F', fs: 6.2, weight: 900, align: 'center' })
  // LCD
  rr(ctx, x + 4, y + 11.5, W - 8, H - 15.5, 2.5)
  ctx.fillStyle = '#0B3528'; ctx.fill()
  ctx.strokeStyle = '#052018'; ctx.lineWidth = 0.9; ctx.stroke()
  // 两门脉冲 → 三行读数（先门1 碰前；再门2；第三次挡光同门第二行）
  const g1 = pulses && pulses.g1 ? pulses.g1 : []
  const g2 = pulses && pulses.g2 ? pulses.g2 : []
  const rows = []
  if (g1[0]) rows.push(`门1 ${g1[0].dtMs.toFixed(1).padStart(5)} ms`)
  if (g2[0]) rows.push(`门2 ${g2[0].dtMs.toFixed(1).padStart(5)} ms`)
  const third = g2[1] || g1[1]
  if (third) rows.push(`${g2[1] ? '门2' : '门1'} ${third.dtMs.toFixed(1).padStart(5)} ms`)
  for (let i = 0; i < 3; i += 1) {
    const txtRow = rows[i] || (i === 0 ? '门1   --.- ms' : i === 1 ? '门2   --.- ms' : '')
    if (!txtRow) continue
    txt(ctx, txtRow, x + 7, y + 18.4 + i * 8.3, { color: rows[i] ? '#6BFFB0' : 'rgba(107,255,176,0.32)', fs: 6.3, weight: 800, font: MONO })
  }
  // 状态小灯
  ctx.beginPath(); ctx.arc(x + W - 9, y - 0.5, 1.8, 0, Math.PI * 2)
  ctx.fillStyle = rows.length ? '#00E676' : '#455A64'; ctx.fill()
}

/**
 * 整套气垫导轨装置（Tab1 / Tab2 共用）
 * o = { parts:{track,pump,glider1,glider2,gate1,gate2,timer}, air, clock, x1m, x2m, m1G, m2G,
 *       type:'elastic'|'inelastic', stuck, pulses:{g1,g2}, activeGate:0|1|2, hintPush }
 */
export function drawMomentumApparatus(ctx, L, o = {}) {
  const G = mGeom(L)
  const p = o.parts || {}
  const air = !!o.air
  const clock = o.clock || 0
  // 1) 后层：导轨支架 + 导轨
  if (p.track) drawTrack(ctx, L, air)
  // 2) 光电门（在滑块后面画，挡光片压在门缝里）
  if (p.gate1) drawGate(ctx, G.gx1, '光电门 1', o.activeGate === 1)
  if (p.gate2) drawGate(ctx, G.gx2, '光电门 2', o.activeGate === 2)
  // 3) 滑块（带气垫光晕/落座阴影）
  const x1m = o.x1m == null ? X1_START : o.x1m
  const x2m = o.x2m == null ? X2_START : o.x2m
  const gliders = []
  if (p.glider2) gliders.push({ key: 'B', xm: x2m, massG: o.m2G || 0 })
  if (p.glider1) gliders.push({ key: 'A', xm: x1m, massG: o.m1G || 0 })
  gliders.forEach((g) => {
    const cx = G.px(g.xm)
    // 气垫光晕 / 落座阴影
    ctx.save()
    const eg = ctx.createRadialGradient(cx, M_Y.RAIL_TOP + 1, 1, cx, M_Y.RAIL_TOP + 1, 26)
    if (air) {
      eg.addColorStop(0, 'rgba(128,235,255,0.62)'); eg.addColorStop(0.55, 'rgba(77,208,225,0.28)'); eg.addColorStop(1, 'rgba(77,208,225,0)')
    } else {
      eg.addColorStop(0, 'rgba(0,0,0,0.42)'); eg.addColorStop(1, 'rgba(0,0,0,0)')
    }
    ctx.fillStyle = eg
    ctx.beginPath(); ctx.ellipse(cx, M_Y.RAIL_TOP + 2, 24, 4.2, 0, 0, Math.PI * 2); ctx.fill()
    ctx.restore()
    // 浮起 0.7 px（通气时）
    if (air) { ctx.save(); ctx.translate(0, -0.7) }
    drawGlider(ctx, L, {
      xm: g.xm, color: g.key, letter: g.key, massG: g.massG, type: o.type || 'elastic',
      stuckToRight: !!o.stuck && g.key === 'A',
    })
    if (air) ctx.restore()
  })
  // 4) 气源 + 导管 + 计时器（桌面器材，压在最前；导管要等导轨装好才画）
  drawPump(ctx, L, !!p.pump && !!p.track, air, clock)
  drawTimer(ctx, L, !!p.timer, o.pulses || { g1: [], g2: [] })
  // 5) 待推提示（首次运行前轻推 A）
  if (o.hintPush && p.glider1) {
    const ax = G.px(x1m)
    const pulse = 0.6 + 0.4 * Math.sin(clock * 4.2)
    ctx.save()
    ctx.globalAlpha = pulse
    txt(ctx, '轻推 A →', ax, M_Y.FLAG_TOP - 14, { color: '#FFE082', fs: 8.4, weight: 900, align: 'center' })
    ctx.restore()
  }
}

/** p前 / p后 对比条（Tab1 / Tab2 共用） */
export function drawMCompare(ctx, x, y, w, { run, pass } = {}) {
  const h = 64
  rr(ctx, x, y, w, h, 10)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = run ? (pass ? '#A5D6A7' : '#EF9A9A') : '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, '碰前总动量 p前 vs 碰后总动量 p后', x + 11, y + 14, { color: '#37474F', fs: 8.8, weight: 900 })
  if (!run) {
    txt(ctx, '碰后两只滑块都过门读数后显示', x + w / 2, y + 40, { color: '#90A4AE', fs: 9, weight: 700, align: 'center' })
    return
  }
  const maxP = Math.max(run.pBefore, run.pAfter) * 1.08
  const bx = x + 48
  const bw = w - 146
  const bar = (yy, label, val, color) => {
    txt(ctx, label, x + 10, yy + 4.5, { color: '#455A64', fs: 8, weight: 800 })
    rr(ctx, bx, yy, bw, 9, 4.5)
    ctx.fillStyle = 'rgba(176,190,197,0.35)'; ctx.fill()
    rr(ctx, bx, yy, Math.max(4, (Math.max(0, val) / maxP) * bw), 9, 4.5)
    ctx.fillStyle = color; ctx.fill()
    txt(ctx, `${val.toFixed(3)}`, bx + bw + 6, yy + 4.5, { color: '#263238', fs: 8.2, weight: 800, font: MONO })
  }
  bar(y + 29, 'p前', run.pBefore, '#1E88E5')
  bar(y + 45, 'p后', run.pAfter, '#FB8C00')
  txt(ctx, `误差 ${run.errPct >= 0 ? '+' : ''}${run.errPct.toFixed(2)}% ${pass ? '✓' : '✗'}`, x + w - 10, y + 14, { color: pass ? '#2E7D32' : '#C62828', fs: 8.4, weight: 900, align: 'right' })
}

/** Tab1 结论/公式卡片（结果卡用白色圆角卡） */
export function drawMFormulaCard(ctx, x, y, w, lines, { ok = true, title = '' } = {}) {
  const lh = 13
  const h = (title ? 20 : 8) + lines.length * lh + 8
  rr(ctx, x, y, w, h, 10)
  ctx.fillStyle = ok ? 'rgba(232,245,233,0.97)' : 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = ok ? '#66BB6A' : '#DDE5ED'; ctx.lineWidth = ok ? 1.5 : 1.1; ctx.stroke()
  if (title) txt(ctx, title, x + 11, y + 14, { color: ok ? '#1B5E20' : '#37474F', fs: 10, weight: 900 })
  lines.forEach((ln, i) => {
    txt(ctx, ln, x + 11, y + (title ? 26 : 12) + i * lh, { color: '#1B5E20', fs: 9.6, weight: 800, font: MONO })
  })
  return h
}

export { drawEnergyRoom, drawECards, drawEStatus, drawETag, GLIDER_LEN }