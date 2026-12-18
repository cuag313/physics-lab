/**
 * NbSoundDopplerLab.jsx — 「多普勒效应」Tab2「自己动手」：俯视写实多普勒效应实验台
 *
 * 画面：720×480 设计坐标，俯视实验台（1 m = 110 px）。
 *   - 防滑实验垫（−338..338 × −94..98）：刻度网格，承载滑轨、声源小车、麦克风与波前圆环
 *   - 直线滑轨：x ∈ [−1.20, +1.20] m（2.40 m，分度 0.10 m），放在 y = 0 的轴线上
 *   - 发声小车 S：车载小扬声器，沿轨道从左端向右端匀速运动；顶部红色警示灯在发声时闪烁
 *   - 探测麦克风 M：置于轨道前侧 y = +0.20 m，位置 x_M 可调（−1.60..+1.60 m）
 *   - 数字频率计：位于实验垫右下方木桌面，LCD 实时显示接收频率 f′（0.1 Hz）
 *   - 波前圆环：圆心为各次发射位置，半径 = u_v·(t − t_e)；前密后疏（与真实公式同一比例）
 *   - 顶部两卡：左「f′ 随小车位置 x_s 的曲线」，右「实时读数 f′、Δf、r、cosθ、状态」
 *
 * 物理口径（dopplerModel.js）：v = 340 m/s；f′ = f₀·v/(v − v_s·cosθ)，
 *   cosθ = (x_M − x_s)/r，r = √[(x_M − x_s)² + 0.20²]。
 * 画面时间：小车 9 s 走完 2.40 m 轨道（慢动示意，非真实时间）；屏幕波长 λ_px = λ·SC 与真实成正比。
 * 音效：按接收频率 f′ 播放（真实 Hz），f′ 随小车位置连续变化（音量仅示意）。
 *
 * 装配顺序：① 直线滑轨 → ② 发声小车 → ③ 探测麦克风 → ④ 数字频率计（橙色大按钮 / 亮虚线框）。
 * QA DOM 约定：
 *   .res-bench [data-role="status"|"conclusion"]、.res-primary.res-start[data-act="build"]、
 *   [data-act="drive"]、[data-act="rewind"]、.res-slider[data-role="f0"|"vs"|"micx"]、
 *   .res-part[data-part="rail"|"cart"|"mic"|"meter"]、.res-canvas canvas
 */
import { useEffect, useRef, useState } from 'react'
import { createDopplerTone } from './dopplerTone'
import {
  V_SOUND, F0_MIN, F0_MAX, F0_STEP, F0_DEFAULT, VS_MIN, VS_MAX, VS_STEP, VS_DEFAULT,
  XM_MIN, XM_MAX, XM_STEP, XM_DEFAULT, TRACK_HALF, MIC_OFFSET, RUN_DURATION,
  lambdaOf, sourceAt, geometry, receivedFreq, phaseAt, freqCurve, freqRange,
} from './dopplerModel'

const FONT = '"Microsoft YaHei", "PingFang SC", sans-serif'
const MONO = 'Consolas, "Courier New", monospace'

/* 俯视实验台几何（设计坐标，中心为 0,0） */
const SC = 110 // px / m
const MAT = { x0: -338, x1: 338, y0: -94, y1: 98 } // w 676, h 192
const METER = { x0: 176, x1: 334, top: 102, bottom: 158 }
const CHART_CARD = { x: -344, y: -180, w: 326, h: 82 }
const READ_CARD = { x: -6, y: -180, w: 350, h: 82 }
const MIC_Y_PX = MIC_OFFSET * SC // 22 px

const ORDER = ['rail', 'cart', 'mic', 'meter']
const PART_INFO = {
  rail: { name: '直线滑轨', tip: '长 2.40 m 刻度滑轨，分度 0.10 m，左端 −1.20 m 为起点' },
  cart: { name: '发声小车', tip: '车载小扬声器，发 f₀ 单频声，沿轨道匀速行驶' },
  mic: { name: '探测麦克风', tip: '置于轨道前侧 0.20 m，位置 x_M 可调' },
  meter: { name: '数字频率计', tip: '接麦克风，实时显示接收频率 f′（0.1 Hz）' },
}
const GHOST_RECT = {
  rail: [0, 0, 306, 76],
  cart: [-132, 0, 88, 66],
  mic: [0, 28, 88, 88],
  meter: [255, 130, 176, 66],
}
const GHOST_TXT = { rail: '① 直线滑轨', cart: '② 发声小车', mic: '③ 探测麦克风', meter: '④ 数字频率计' }
const NEXT_BTN = { rail: '装「直线滑轨」', cart: '装「发声小车」', mic: '装「探测麦克风」', meter: '装「数字频率计」' }
const INSTALL_MSG = {
  rail: '✓ 滑轨装好了（x ∈ [−1.20, +1.20] m，分度 0.10 m）。接着装「发声小车」：把它放到轨道左端起点。',
  cart: '✓ 发声小车就位（车载小扬声器，发 f₀ 单频声）。接着装「探测麦克风」：放在轨道前侧 0.20 m 处。',
  mic: '✓ 探测麦克风装好了（M 位于轨道前侧 0.20 m，x_M = 0.00 m）。最后装「数字频率计」：接上麦克风。',
  meter: '✓ 四件器材全部装好！先按默认参数（f₀ = 500 Hz，v_s = 60 m/s，x_M = 0）点「▶ 启动小车」试一次。',
}
const INIT_MSG = '按顺序装配：① 直线滑轨 → ② 发声小车 → ③ 探测麦克风 → ④ 数字频率计。点橙色按钮，或直接点画布上亮着的虚线框。'
const ORDER_TEXT = '直线滑轨 → 发声小车 → 探测麦克风 → 数字频率计'

const clamp01 = v => Math.max(0, Math.min(1, v))

/* ================= 画布小工具 ================= */
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}
function txt(ctx, text, x, y, color, fs, align = 'left', weight = 700, font = FONT) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${font}`
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.fillStyle = color
  ctx.fillText(text, x, y)
  ctx.restore()
}
function fitFs(ctx, text, maxW, fs, minFs, weight = 700, font = FONT) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${font}`
  const w = ctx.measureText(text).width
  ctx.restore()
  return w > maxW ? Math.max(minFs, (fs * maxW) / w) : fs
}
function tag(ctx, x, y, text, { bg = 'rgba(255,248,231,0.96)', stroke = '#E6C37A', color = '#8A5A00', fs = 10.5, h = 21, padX = 9, weight = 800 } = {}) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${FONT}`
  const w = ctx.measureText(text).width + padX * 2
  rr(ctx, x, y, w, h, h / 2)
  ctx.fillStyle = bg
  ctx.fill()
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = 1.1
    ctx.stroke()
  }
  ctx.fillStyle = color
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x + padX, y + h / 2 + 0.5)
  ctx.restore()
  return w
}
function tagRight(ctx, rightX, y, text, opts = {}) {
  ctx.save()
  ctx.font = `800 ${opts.fs || 10.5}px ${FONT}`
  const w = ctx.measureText(text).width + (opts.padX || 9) * 2
  ctx.restore()
  return tag(ctx, rightX - w, y, text, opts)
}
/** 居中胶囊小标签（用于画布上器材旁的标注） */
function miniChip(ctx, text, x, y, { fs = 7.2, color = '#CDE3F2', bg = 'rgba(10,18,24,0.82)', stroke = 'rgba(120,160,185,0.4)', weight = 800, padX = 5 } = {}) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${FONT}`
  const w = ctx.measureText(text).width + padX * 2
  rr(ctx, x - w / 2, y - fs * 0.78, w, fs * 1.56, fs * 0.78)
  ctx.fillStyle = bg
  ctx.fill()
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = 0.7
    ctx.stroke()
  }
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x, y + 0.4)
  ctx.restore()
}
function drawGhostBox(ctx, x, y, w, h, text, clock, sub) {
  const a = 0.45 + 0.3 * Math.abs(Math.sin(clock * 3.2))
  ctx.save()
  ctx.setLineDash([6, 5])
  ctx.strokeStyle = sub ? `rgba(255,170,60,${Math.min(1, a + 0.2).toFixed(3)})` : `rgba(255,196,110,${a.toFixed(3)})`
  ctx.fillStyle = sub ? 'rgba(40,28,10,0.34)' : 'rgba(10,16,20,0.38)'
  ctx.lineWidth = sub ? 2.6 : 2
  rr(ctx, x - w / 2, y - h / 2, w, h, 8)
  ctx.fill()
  ctx.stroke()
  ctx.setLineDash([])
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `800 12.5px ${FONT}`
  const mw = ctx.measureText(text).width
  const tfs = mw > w - 14 ? Math.max(8.5, (12.5 * (w - 14)) / mw) : 12.5
  if (sub) {
    ctx.font = `800 ${tfs}px ${FONT}`
    ctx.fillStyle = `rgba(255,224,170,${Math.min(1, a + 0.3).toFixed(3)})`
    ctx.fillText(text, x, y - 12)
    const bob = Math.sin(clock * 4.2) * 2.4
    ctx.font = `800 17px ${FONT}`
    ctx.fillStyle = '#FFB74D'
    ctx.fillText('👆', x, y + 8 + bob)
    ctx.font = `800 11px ${FONT}`
    const sw = ctx.measureText(sub).width
    const sfs = sw > w - 10 ? Math.max(8, (11 * (w - 10)) / sw) : 11
    ctx.font = `800 ${sfs}px ${FONT}`
    ctx.fillStyle = '#FFE0B2'
    ctx.fillText(sub, x, y + 27)
  } else {
    ctx.font = `800 ${tfs}px ${FONT}`
    ctx.fillStyle = `rgba(255,214,150,${a.toFixed(3)})`
    ctx.fillText(text, x, y)
  }
  ctx.restore()
}
function inGhost(r, p) {
  return Math.abs(p.x - r[0]) <= r[2] / 2 && Math.abs(p.y - r[1]) <= r[3] / 2
}

/* ================= 背景：夜间实验室 + 俯视木桌面 + 防滑实验垫 ================= */
function drawRoom(ctx, W, H) {
  const lx = -Math.max(360, W / 2 + 10)
  const rx = Math.max(360, W / 2 + 10)
  const top = -Math.max(240, H / 2 + 10)
  const bot = Math.max(240, H / 2 + 10)
  const g = ctx.createLinearGradient(0, top, 0, bot)
  g.addColorStop(0, '#1E2A35')
  g.addColorStop(0.5, '#141D26')
  g.addColorStop(1, '#0C1218')
  ctx.fillStyle = g
  ctx.fillRect(lx, top, rx - lx, bot - top)
  /* 顶部微弱灯光晕 */
  const rg = ctx.createRadialGradient(-60, -190, 10, -60, -190, 380)
  rg.addColorStop(0, 'rgba(255,236,200,0.10)')
  rg.addColorStop(1, 'rgba(255,236,200,0)')
  ctx.fillStyle = rg
  ctx.fillRect(lx, top, rx - lx, bot - top)
}
function drawDeskAndMat(ctx) {
  /* 俯视木桌面 */
  const dx0 = -352
  const dy0 = -100
  const dw = 704
  const dh = 268
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.45)'
  rr(ctx, dx0 + 4, dy0 + 8, dw, dh, 16)
  ctx.fill()
  const wg = ctx.createLinearGradient(0, dy0, 0, dy0 + dh)
  wg.addColorStop(0, '#6B4A33')
  wg.addColorStop(0.35, '#553A27')
  wg.addColorStop(1, '#33221A')
  rr(ctx, dx0, dy0, dw, dh, 15)
  ctx.fillStyle = wg
  ctx.fill()
  ctx.strokeStyle = '#1E130D'
  ctx.lineWidth = 2.2
  ctx.stroke()
  /* 木纹 */
  ctx.save()
  rr(ctx, dx0, dy0, dw, dh, 15)
  ctx.clip()
  ctx.strokeStyle = 'rgba(0,0,0,0.12)'
  ctx.lineWidth = 1
  for (let i = 0; i < 9; i++) {
    const y = dy0 + 16 + i * 29
    ctx.beginPath()
    for (let xx = dx0; xx <= dx0 + dw; xx += 40) {
      const yy = y + Math.sin((xx + i * 37) * 0.02) * 2.2
      if (xx === dx0) ctx.moveTo(xx, yy)
      else ctx.lineTo(xx, yy)
    }
    ctx.stroke()
  }
  ctx.restore()
  /* 防滑实验垫（俯视深色垫板） */
  ctx.fillStyle = 'rgba(0,0,0,0.35)'
  rr(ctx, MAT.x0 + 2, MAT.y0 + 4, MAT.x1 - MAT.x0, MAT.y1 - MAT.y0, 10)
  ctx.fill()
  const mg = ctx.createLinearGradient(0, MAT.y0, 0, MAT.y1)
  mg.addColorStop(0, '#182631')
  mg.addColorStop(1, '#0F1921')
  rr(ctx, MAT.x0, MAT.y0, MAT.x1 - MAT.x0, MAT.y1 - MAT.y0, 10)
  ctx.fillStyle = mg
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,160,185,0.42)'
  ctx.lineWidth = 1.2
  ctx.stroke()
  /* 刻度网格：每 0.5 m 一条淡线（55 px），原点在轨道中点 (0,0) */
  ctx.save()
  rr(ctx, MAT.x0, MAT.y0, MAT.x1 - MAT.x0, MAT.y1 - MAT.y0, 10)
  ctx.clip()
  ctx.strokeStyle = 'rgba(130,170,195,0.08)'
  ctx.lineWidth = 0.9
  const step = 0.5 * SC
  for (let gx = 0; gx <= 330; gx += step) {
    for (const sg of gx === 0 ? [0] : [-1, 1]) {
      ctx.beginPath()
      ctx.moveTo(sg * gx, MAT.y0)
      ctx.lineTo(sg * gx, MAT.y1)
      ctx.stroke()
    }
  }
  for (let gy = 0; gy <= 150; gy += step) {
    for (const sg of gy === 0 ? [0] : [-1, 1]) {
      const yy = gy === 0 ? 0 : sg * gy
      if (yy < MAT.y0 + 4 || yy > MAT.y1 - 4) continue
      ctx.beginPath()
      ctx.moveTo(MAT.x0, yy)
      ctx.lineTo(MAT.x1, yy)
      ctx.stroke()
    }
  }
  /* 垫边角标：坐标方向提示 */
  txt(ctx, '俯视实验台 · 1 m = 110 px（刻度网格 0.5 m）', MAT.x0 + 10, MAT.y0 + 11, 'rgba(150,180,200,0.78)', 7.4, 'left', 700)
  txt(ctx, '→ +x 小车行驶方向', MAT.x1 - 10, MAT.y0 + 11, 'rgba(150,180,200,0.7)', 7.2, 'right', 600)
  ctx.restore()
  ctx.restore()
}

/* ================= 器材：直线滑轨（2.40 m 刻度尺） ================= */
function drawTrack(ctx) {
  const x0 = -TRACK_HALF * SC
  const x1 = TRACK_HALF * SC
  ctx.save()
  /* 投影 */
  ctx.fillStyle = 'rgba(0,0,0,0.4)'
  rr(ctx, x0 - 17, -4, x1 - x0 + 34, 16, 5)
  ctx.fill()
  /* 轨体（铝合金氧化深灰） */
  const g = ctx.createLinearGradient(0, -7, 0, 7)
  g.addColorStop(0, '#8CA3AD')
  g.addColorStop(0.35, '#4E6570')
  g.addColorStop(1, '#1D282E')
  rr(ctx, x0 - 15, -7, x1 - x0 + 30, 14, 4)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#0A1116'
  ctx.lineWidth = 1.4
  ctx.stroke()
  /* 双导轨亮线 */
  ctx.strokeStyle = 'rgba(230,240,245,0.32)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(x0 - 11, -2.8)
  ctx.lineTo(x1 + 11, -2.8)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'
  ctx.beginPath()
  ctx.moveTo(x0 - 11, 2.2)
  ctx.lineTo(x1 + 11, 2.2)
  ctx.stroke()
  /* 两端限位块 */
  for (const ex of [x0 - 19, x1 + 12]) {
    rr(ctx, ex, -10, 7, 20, 2)
    ctx.fillStyle = '#B0BEC5'
    ctx.fill()
    ctx.strokeStyle = '#0A1116'
    ctx.lineWidth = 1
    ctx.stroke()
  }
  /* 刻度（下侧）：分度 0.10 m = 11 px；每 0.5 m 加长并标数值 */
  for (let i = -12; i <= 12; i++) {
    const x = i * 11
    const major = i % 5 === 0
    ctx.strokeStyle = major ? 'rgba(225,238,245,0.95)' : 'rgba(190,210,222,0.65)'
    ctx.lineWidth = major ? 1.3 : 0.9
    ctx.beginPath()
    ctx.moveTo(x, 8)
    ctx.lineTo(x, major ? 16 : 12.5)
    ctx.stroke()
    if (major) {
      txt(ctx, i === 0 ? '0' : (i / 10).toFixed(1), x, 23.5, 'rgba(205,225,238,0.95)', 7.4, 'center', 800, MONO)
    }
  }
  txt(ctx, 'x / m', x1 + 22, 23.5, 'rgba(160,190,210,0.8)', 6.6, 'left', 700)
  ctx.restore()
}

/* ================= 器材：发声小车（俯视：底盘 + 车轮 + 车载扬声器 + 警示灯） ================= */
function drawCart(ctx, xs, { active = false, clock = 0, running = false } = {}) {
  ctx.save()
  /* 投影 */
  ctx.fillStyle = 'rgba(0,0,0,0.45)'
  rr(ctx, xs - 21, -10, 46, 30, 8)
  ctx.fill()
  /* 四只车轮（俯视露出车身两侧） */
  for (const dx of [-13.5, 13.5]) {
    for (const dy of [-13.5, 13.5]) {
      rr(ctx, xs + dx - 5, dy - 2.8, 10, 5.6, 2)
      ctx.fillStyle = '#0C1318'
      ctx.fill()
      ctx.strokeStyle = '#37474F'
      ctx.lineWidth = 0.8
      ctx.stroke()
    }
  }
  /* 底盘 */
  const bg = ctx.createLinearGradient(0, -13, 0, 13)
  bg.addColorStop(0, '#5D6E79')
  bg.addColorStop(0.4, '#37474F')
  bg.addColorStop(1, '#1B2429')
  rr(ctx, xs - 21, -12.5, 42, 25, 7)
  ctx.fillStyle = bg
  ctx.fill()
  ctx.strokeStyle = '#0A1116'
  ctx.lineWidth = 1.4
  ctx.stroke()
  /* 橙色前饰条（指向行驶方向 +x） */
  rr(ctx, xs + 16.5, -8, 3.4, 16, 1.6)
  ctx.fillStyle = '#FF8F00'
  ctx.fill()
  /* 车载扬声器（圆形纸盆俯视） */
  const sx = xs - 2
  const sy = 0
  ctx.beginPath()
  ctx.arc(sx, sy, 8.6, 0, Math.PI * 2)
  const sg = ctx.createRadialGradient(sx - 2.4, sy - 2.4, 1, sx, sy, 8.6)
  sg.addColorStop(0, '#ECEFF1')
  sg.addColorStop(0.55, '#78909C')
  sg.addColorStop(1, '#1C262C')
  ctx.fillStyle = sg
  ctx.fill()
  ctx.strokeStyle = '#0A1116'
  ctx.lineWidth = 1.1
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(sx, sy, 5.2, 0, Math.PI * 2)
  ctx.strokeStyle = 'rgba(18,26,32,0.75)'
  ctx.lineWidth = 0.9
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(sx, sy, 2.2, 0, Math.PI * 2)
  ctx.fillStyle = '#10181D'
  ctx.fill()
  /* 发声时的声波弧（围绕扬声器） */
  if (active) {
    for (let i = 0; i < 2; i++) {
      const ph = (clock * 1.7 + i * 0.5) % 1
      ctx.beginPath()
      ctx.arc(sx, sy, 10 + ph * 12, 0, Math.PI * 2)
      ctx.strokeStyle = `rgba(255,196,110,${((1 - ph) * 0.55).toFixed(3)})`
      ctx.lineWidth = 1.4
      ctx.stroke()
    }
  }
  /* 顶部红色警示灯 */
  const lx = xs + 12
  const ly = -7.5
  const blink = running ? 0.55 + 0.45 * Math.abs(Math.sin(clock * 7)) : 0
  if (blink > 0.05) {
    const glow = ctx.createRadialGradient(lx, ly, 0.5, lx, ly, 9)
    glow.addColorStop(0, `rgba(255,82,82,${(0.8 * blink).toFixed(3)})`)
    glow.addColorStop(1, 'rgba(255,82,82,0)')
    ctx.fillStyle = glow
    ctx.beginPath()
    ctx.arc(lx, ly, 9, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.beginPath()
  ctx.arc(lx, ly, 2.4, 0, Math.PI * 2)
  ctx.fillStyle = blink > 0.2 ? '#FF5252' : '#6D3B37'
  ctx.fill()
  ctx.strokeStyle = '#FFFFFF'
  ctx.lineWidth = 0.7
  ctx.stroke()
  ctx.restore()
}

/* ================= 器材：探测麦克风（俯视：底座 + 话筒胶囊朝向轨道） ================= */
function drawMicTop(ctx, mx, { ringColor = 'rgba(176,190,197,0.85)', clock = 0, active = false } = {}) {
  const my = MIC_Y_PX
  ctx.save()
  /* 投影 */
  ctx.fillStyle = 'rgba(0,0,0,0.42)'
  ctx.beginPath()
  ctx.ellipse(mx, my + 3.4, 11, 4.8, 0, 0, Math.PI * 2)
  ctx.fill()
  /* 底座 */
  ctx.beginPath()
  ctx.ellipse(mx, my + 2, 9, 5, 0, 0, Math.PI * 2)
  ctx.fillStyle = '#37474F'
  ctx.fill()
  ctx.strokeStyle = '#0A1116'
  ctx.lineWidth = 1.1
  ctx.stroke()
  ctx.beginPath()
  ctx.ellipse(mx, my + 0.8, 5.6, 2.8, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(120,144,156,0.55)'
  ctx.fill()
  /* 话筒胶囊（朝向轨道 −y 方向） */
  const mg = ctx.createLinearGradient(mx - 4.8, 0, mx + 4.8, 0)
  mg.addColorStop(0, '#B0BEC5')
  mg.addColorStop(0.45, '#607D8B')
  mg.addColorStop(1, '#263238')
  rr(ctx, mx - 4.8, my - 15, 9.6, 21, 4.4)
  ctx.fillStyle = mg
  ctx.fill()
  ctx.strokeStyle = '#ECEFF1'
  ctx.lineWidth = 1
  ctx.stroke()
  /* 网罩纹 */
  ctx.strokeStyle = 'rgba(207,216,220,0.65)'
  ctx.lineWidth = 0.8
  for (const dy of [-11, -8.2, -5.4]) {
    ctx.beginPath()
    ctx.moveTo(mx - 3.1, my + dy)
    ctx.lineTo(mx + 3.1, my + dy)
    ctx.stroke()
  }
  /* 拾音状态环（红=趋近高频 / 蓝=远离低频 / 橙=侧向 f′=f₀） */
  const pul = 1 + (active ? 0.08 * Math.sin(clock * 5) : 0)
  ctx.beginPath()
  ctx.arc(mx, my - 4.5, 14.5 * pul, 0, Math.PI * 2)
  ctx.strokeStyle = ringColor
  ctx.lineWidth = 1.9
  ctx.stroke()
  /* 'M' 徽标 */
  rr(ctx, mx + 10.5, my - 18, 13, 11, 3)
  ctx.fillStyle = 'rgba(8,14,18,0.88)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,160,185,0.55)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  txt(ctx, 'M', mx + 17, my - 12.4, '#FFFFFF', 7.4, 'center', 800, MONO)
  ctx.restore()
}

/* ================= 器材：数字频率计（接麦克风，LCD 显示 f′） ================= */
function drawMeter(ctx, s, { fNow, active = false } = {}) {
  const { x0, x1, top, bottom } = METER
  const w = x1 - x0
  const h = bottom - top
  ctx.save()
  /* 投影 */
  ctx.fillStyle = 'rgba(0,0,0,0.42)'
  ctx.beginPath()
  ctx.ellipse((x0 + x1) / 2, bottom + 2, w / 2 - 8, 4, 0, 0, Math.PI * 2)
  ctx.fill()
  /* 机箱 */
  const g = ctx.createLinearGradient(0, top, 0, bottom)
  g.addColorStop(0, '#5B717C')
  g.addColorStop(0.15, '#455A64')
  g.addColorStop(0.7, '#2C3B44')
  g.addColorStop(1, '#1A242A')
  rr(ctx, x0, top, w, h, 6)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#0A1116'
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.fillStyle = 'rgba(255,255,255,0.16)'
  ctx.fillRect(x0 + 5, top + 1.8, w - 10, 1.4)
  /* 面板凹槽 */
  rr(ctx, x0 + 6, top + 6, w - 12, h - 12, 3.5)
  ctx.fillStyle = 'rgba(10,18,24,0.55)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,144,156,0.32)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  /* LCD */
  const lx = x0 + 11
  const ly = top + 10
  const lw = 100
  const lh = 26
  rr(ctx, lx, ly, lw, lh, 3)
  ctx.fillStyle = active ? '#0B2E1E' : '#0A2016'
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,200,160,0.38)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  const ledColor = active ? '#7CFFB2' : '#3E8E66'
  txt(ctx, fNow.toFixed(1), lx + 7, ly + 13.5, ledColor, 16, 'left', 800, MONO)
  txt(ctx, 'Hz', lx + lw - 6, ly + 15.5, active ? '#4DB6AC' : '#2E5E4A', 7.6, 'right', 700, MONO)
  /* LCD 下方说明 */
  txt(ctx, `f′ 接收频率（参考 f₀ = ${s.f0} Hz）`, lx + 1, ly + lh + 9, '#90A4AE', 6.6, 'left', 700)
  /* 右侧：旋钮与指示灯 */
  const kx = x0 + 134
  const ky = top + 19
  ctx.beginPath()
  ctx.arc(kx, ky, 6.5, 0, Math.PI * 2)
  ctx.fillStyle = '#546E7A'
  ctx.fill()
  ctx.strokeStyle = '#B0BEC5'
  ctx.lineWidth = 1.1
  ctx.stroke()
  ctx.strokeStyle = '#ECEFF1'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(kx, ky)
  ctx.lineTo(kx + 4.6, ky - 4)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(kx, top + 39, 3, 0, Math.PI * 2)
  ctx.fillStyle = active ? '#FF5252' : '#5D4037'
  ctx.fill()
  txt(ctx, 'REC', kx + 7, top + 39.5, '#B0BEC5', 6.2, 'left', 700, MONO)
  /* 铭牌 */
  txt(ctx, '数字频率计（接 M）', (x0 + x1) / 2, top - 8, '#CFD8DC', 7.8, 'center', 800)
  ctx.restore()
}

/* ================= 波前圆环（慢动：圆心为各次发射位置） ================= */
function ringParams(f0, vs, runU) {
  const uS = (2 * TRACK_HALF * SC) / RUN_DURATION // px/s（小车屏幕速度）
  const uV = (uS * V_SOUND) / vs // px/s（波前屏幕速度，与真实 v/v_s 同比例）
  const lamPx = lambdaOf(f0) * SC
  const tau = lamPx / uV // 发射间隔（s）
  const ta = runU * RUN_DURATION
  return { uS, uV, lamPx, tau, ta }
}
function drawRings(ctx, s) {
  if (s.phase !== 'run' || s.runU <= 0) return
  const { uV, tau, ta } = ringParams(s.f0, s.vs, s.runU)
  ctx.save()
  rr(ctx, MAT.x0, MAT.y0, MAT.x1 - MAT.x0, MAT.y1 - MAT.y0, 10)
  ctx.clip()
  const maxR = 360
  const k0 = Math.max(0, Math.floor((ta - maxR / uV) / tau))
  const k1 = Math.floor(ta / tau)
  for (let k = k0; k <= k1 && k < 600; k++) {
    const te = k * tau
    if (te < 0) continue
    const age = ta - te
    const r = uV * age
    if (r < 1.2 || r > maxR) continue
    const xe = sourceAt(te / RUN_DURATION) * SC
    const al = Math.max(0.05, 0.8 * (1 - r / (maxR + 20)))
    ctx.beginPath()
    ctx.arc(xe, 0, r, 0, Math.PI * 2)
    ctx.strokeStyle = `rgba(255,196,92,${(al * 0.25).toFixed(3)})`
    ctx.lineWidth = 5
    ctx.stroke()
    ctx.strokeStyle = `rgba(255,214,120,${al.toFixed(3)})`
    ctx.lineWidth = 1.5
    ctx.stroke()
  }
  ctx.restore()
}

/* ================= 顶部左卡：f′ 随小车位置 x_s 的曲线 ================= */
function drawChartCard(ctx, s) {
  const { x, y, w, h } = CHART_CARD
  rr(ctx, x, y, w, h, 9)
  ctx.fillStyle = 'rgba(13,21,28,0.88)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,160,185,0.38)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  txt(ctx, `接收频率 f′ 随小车位置 x_s 的曲线（v_s = ${s.vs} m/s）`, x + 10, y + 11, '#CFE3F1', 7.8, 'left', 800)
  const px0 = x + 36
  const px1 = x + w - 12
  const py0 = y + 23
  const py1 = y + h - 18
  const range = freqRange(s.f0, s.vs, s.micX, MIC_OFFSET)
  const pad = Math.max(6, (range.max - range.min) * 0.12)
  const fLo = range.min - pad
  const fHi = range.max + pad
  const xOf = xm => px0 + ((xm + TRACK_HALF) / (2 * TRACK_HALF)) * (px1 - px0)
  const yOf = f => py1 - ((f - fLo) / (fHi - fLo)) * (py1 - py0)
  /* 背景框 */
  rr(ctx, px0, py0, px1 - px0, py1 - py0, 3)
  ctx.fillStyle = 'rgba(255,255,255,0.035)'
  ctx.fill()
  /* 麦克风位置竖线（若在轨道范围内） */
  if (s.micX >= -TRACK_HALF && s.micX <= TRACK_HALF) {
    ctx.save()
    ctx.setLineDash([3, 3])
    ctx.strokeStyle = 'rgba(120,200,255,0.55)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(xOf(s.micX), py0)
    ctx.lineTo(xOf(s.micX), py1)
    ctx.stroke()
    ctx.restore()
    const nearRight = s.micX > TRACK_HALF - 0.25
    txt(ctx, 'x_M', xOf(s.micX) + (nearRight ? -3 : 3), py0 + 5, 'rgba(120,200,255,0.9)', 6.2, nearRight ? 'right' : 'left', 700, MONO)
  }
  /* f₀ 参考虚线 */
  ctx.save()
  ctx.setLineDash([4, 3])
  ctx.strokeStyle = 'rgba(176,190,197,0.65)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(px0, yOf(s.f0))
  ctx.lineTo(px1, yOf(s.f0))
  ctx.stroke()
  ctx.restore()
  txt(ctx, `f₀ ${s.f0}`, px1 - 2, yOf(s.f0) - 5.5, 'rgba(176,190,197,0.9)', 6.2, 'right', 700, MONO)
  /* 曲线 */
  const pts = freqCurve(s.f0, s.vs, s.micX, MIC_OFFSET, 120)
  ctx.save()
  ctx.lineWidth = 2
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#FFB300'
  ctx.beginPath()
  pts.forEach((p, i) => {
    const gx = xOf(p.x)
    const gy = yOf(p.f)
    if (i === 0) ctx.moveTo(gx, gy)
    else ctx.lineTo(gx, gy)
  })
  ctx.stroke()
  ctx.restore()
  /* 纵轴刻度（max / min） */
  txt(ctx, range.max.toFixed(0), px0 - 3, yOf(range.max), 'rgba(160,190,210,0.85)', 6.0, 'right', 700, MONO)
  txt(ctx, range.min.toFixed(0), px0 - 3, yOf(range.min), 'rgba(160,190,210,0.85)', 6.0, 'right', 700, MONO)
  /* 横轴刻度 */
  txt(ctx, '−1.2', px0, py1 + 8, 'rgba(160,190,210,0.8)', 6.2, 'left', 700, MONO)
  txt(ctx, '0', (px0 + px1) / 2, py1 + 8, 'rgba(160,190,210,0.8)', 6.2, 'center', 700, MONO)
  txt(ctx, '+1.2 m', px1, py1 + 8, 'rgba(160,190,210,0.8)', 6.2, 'right', 700, MONO)
  /* 当前点 */
  const xNow = sourceAt(s.runU)
  const fNow = receivedFreq(s.f0, s.vs, xNow, s.micX, MIC_OFFSET)
  const col = fNow > s.f0 + 0.05 ? '#FF6B6B' : fNow < s.f0 - 0.05 ? '#4FC3F7' : '#FFB300'
  ctx.save()
  ctx.beginPath()
  ctx.arc(xOf(xNow), yOf(fNow), 4.2, 0, Math.PI * 2)
  ctx.fillStyle = col
  ctx.fill()
  ctx.strokeStyle = '#FFFFFF'
  ctx.lineWidth = 1.4
  ctx.stroke()
  ctx.restore()
}

/* ================= 顶部右卡：实时读数 ================= */
function drawReadCard(ctx, s, xS, geo, fNow, phase) {
  const { x, y, w, h } = READ_CARD
  rr(ctx, x, y, w, h, 9)
  ctx.fillStyle = 'rgba(13,21,28,0.88)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,160,185,0.38)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  const lam0 = lambdaOf(s.f0)
  const col = phase === 'approach' ? '#FF6B6B' : phase === 'recede' ? '#4FC3F7' : '#FFB300'
  const stText = phase === 'approach' ? '趋近：f′ > f₀（音调变高）' : phase === 'recede' ? '远离：f′ < f₀（音调变低）' : '侧向最近点：f′ = f₀'
  txt(ctx, `声源 f₀ = ${s.f0} Hz，v_s = ${s.vs} m/s`, x + 10, y + 12, '#CFE3F1', 7.6, 'left', 700)
  txt(ctx, `λ₀ = ${lam0.toFixed(3)} m`, x + w - 10, y + 12, 'rgba(160,190,210,0.85)', 7.6, 'right', 700, MONO)
  txt(ctx, `f′ = ${fNow.toFixed(1)} Hz`, x + 10, y + 30, col, 15.5, 'left', 800, MONO)
  const df = fNow - s.f0
  txt(ctx, `Δf = ${df >= 0 ? '+' : ''}${df.toFixed(1)} Hz`, x + w - 10, y + 30, col, 9.8, 'right', 800, MONO)
  txt(ctx, `小车 x_s = ${xS.toFixed(2)} m（−1.20 → +1.20）`, x + 10, y + 48, 'rgba(190,214,230,0.9)', 7.2, 'left', 700, MONO)
  txt(ctx, `x_M = ${s.micX.toFixed(2)} m（前侧 0.20 m）`, x + w - 10, y + 48, 'rgba(190,214,230,0.9)', 7.0, 'right', 600)
  txt(ctx, `r = ${geo.r.toFixed(2)} m，cosθ = ${geo.cos.toFixed(2)}`, x + 10, y + 62, 'rgba(176,200,218,0.9)', 7.4, 'left', 700, MONO)
  txt(ctx, `θ = ${(Math.acos(Math.max(-1, Math.min(1, geo.cos))) * 180 / Math.PI).toFixed(0)}°`, x + w - 60, y + 62, 'rgba(176,200,218,0.9)', 7.4, 'right', 700, MONO)
  txt(ctx, stText, x + 10, y + 74, col, 7.8, 'left', 800)
}

/* ================= 场景总绘制 ================= */
function drawScene(ctx, s, W, H, clock) {
  drawRoom(ctx, W, H)
  drawDeskAndMat(ctx)

  const inst = s.installed
  const run = s.phase === 'run'
  const xS = sourceAt(s.runU)
  const xsPx = xS * SC
  const geo = geometry(xS, s.micX, MIC_OFFSET)
  const fNow = receivedFreq(s.f0, s.vs, xS, s.micX, MIC_OFFSET)
  const phase = phaseAt(xS, s.micX)
  const col = phase === 'approach' ? '#FF6B6B' : phase === 'recede' ? '#4FC3F7' : '#FFB300'
  const nextPart = ORDER.find(k => !inst[k])
  const active = run && s.running

  /* 波前圆环（在管线层之上，器材之下） */
  drawRings(ctx, s)

  /* 轨道 / 小车 / 麦克风 / 频率计 */
  if (inst.rail) drawTrack(ctx)
  if (inst.cart) {
    const cx = run ? xsPx : -TRACK_HALF * SC
    drawCart(ctx, cx, { active, clock, running: run && s.running })
    const cTxt = run ? (s.running ? `S · ${s.vs} m/s →` : s.completed ? 'S · 已到右端' : s.runU > 0 ? 'S · 已暂停' : `S · f₀ = ${s.f0} Hz`) : `S · f₀ = ${s.f0} Hz`
    miniChip(ctx, cTxt, cx, -27, { fs: 6.9, color: '#FFE0B2', bg: 'rgba(30,18,8,0.85)', stroke: 'rgba(255,160,70,0.45)' })
  }
  if (inst.mic) {
    const mx = run ? s.micX * SC : XM_DEFAULT * SC
    const ringCol = run ? col : 'rgba(176,190,197,0.85)'
    drawMicTop(ctx, mx, { ringColor: ringCol, clock, active: run && s.running })
    miniChip(ctx, `x_M = ${(run ? s.micX : XM_DEFAULT).toFixed(2)} m`, mx, 50, { fs: 6.7, color: '#CFE3F1' })
  }
  if (inst.meter) drawMeter(ctx, s, { fNow: run ? fNow : s.f0, active: run && s.running })

  /* 装配阶段：亮虚线框标出下一件器材 */
  if (!run && nextPart) {
    const r = GHOST_RECT[nextPart]
    drawGhostBox(ctx, r[0], r[1], r[2], r[3], GHOST_TXT[nextPart], clock, '👆 点这里安装')
  }

  /* 运行阶段：状态横幅（垫板下方左侧空位） */
  if (run && s.running) {
    let text
    let bg
    let stroke
    let color
    if (phase === 'approach') {
      text = `● 趋近：f′ = ${fNow.toFixed(1)} Hz > f₀ → 音调变高`
      bg = 'rgba(70,16,16,0.92)'
      stroke = 'rgba(255,120,120,0.7)'
      color = '#FFCDD2'
    } else if (phase === 'recede') {
      text = `● 远离：f′ = ${fNow.toFixed(1)} Hz < f₀ → 音调变低`
      bg = 'rgba(12,36,66,0.92)'
      stroke = 'rgba(100,181,246,0.7)'
      color = '#BBDEFB'
    } else {
      text = `● 经过最近点：cosθ ≈ 0 → f′ = f₀ = ${fNow.toFixed(1)} Hz`
      bg = 'rgba(66,44,6,0.92)'
      stroke = 'rgba(255,183,77,0.7)'
      color = '#FFE0B2'
    }
    ctx.save()
    ctx.font = `700 10px ${FONT}`
    const tw = ctx.measureText(text).width + 18
    ctx.restore()
    const bx = -336 + tw / 2 + 4
    tag(ctx, bx - tw / 2, 104, text, { bg, stroke, color, fs: 10, h: 21 })
  }

  /* 顶部卡片 */
  if (run) {
    drawChartCard(ctx, s)
    drawReadCard(ctx, s, xS, geo, fNow, phase)
  }

  /* 顶部标题（手机横屏：SceneShell 的「动手任务」气泡浮在画布左上角，标题右移让开、副标题隐藏） */
  const kUi = Math.min(W / 720, H / 480)
  const landCompact = W / H > 1.72
  const ox = Math.max(100, 100 / kUi)
  txt(ctx, '多普勒效应 · 发声小车 · 自己动手', -344 + ox, -214, '#F2F7FA', 15, 'left', 800)
  if (!landCompact) {
    txt(ctx, '按顺序装配 → 调 f₀、v_s、x_M → 启动小车驶过麦克风 → 读 f′ 与音调变化', -344 + ox, -195, 'rgba(170,195,215,0.85)', 9.4, 'left', 600)
  }
  tagRight(ctx, 344, -217, run ? `高中挑战 · v_s = ${s.vs} m/s` : `高中挑战 · 装配 ${ORDER.filter(k => inst[k]).length}/4`, {
    fs: 9, h: 18, padX: 8, bg: 'rgba(21,101,192,0.28)', stroke: 'rgba(100,181,246,0.6)', color: '#BBDEFB',
  })

  /* 底部：状态摘要 + 提示 + 结论胶囊 */
  const sum = summaryText(s)
  const sumFs = fitFs(ctx, sum, 684, 10.6, 7.4, 700)
  txt(ctx, sum, 0, 184, 'rgba(220,235,245,0.95)', sumFs, 'center', 700)
  const hint = run
    ? '💡 f′ = f₀·v/(v − v_s·cosθ)，cosθ = (x_M − x_s)/r；趋近 f′ > f₀（音调高），远离 f′ < f₀（音调低），最近点 f′ = f₀；v = 340 m/s（约 15 ℃ 空气）；小车 9 s 走完 2.40 m 为慢动示意'
    : '俯视实验台 1 m = 110 px（网格 0.5 m）；波前圆环圆心为各次发射点，波长与真实值同比例；点橙色按钮或亮虚线框安装下一件器材'
  txt(ctx, hint, 0, 200, 'rgba(150,175,195,0.8)', fitFs(ctx, hint, 690, 7.8, 6.6, 600), 'center', 600)

  if (run && s.completed) {
    const cTxt = '结论：多普勒效应 —— 声源趋近 M 时 f′ > f₀（音调变高），经过最近点（cosθ = 0）时 f′ = f₀，远离时 f′ < f₀（音调变低）；f′ = f₀·v/(v − v_s·cosθ)，v_s 越大频移越大'
    const cfs = fitFs(ctx, cTxt, 668, 8.8, 6.8, 800)
    ctx.save()
    ctx.font = `800 ${cfs}px ${FONT}`
    const cw = Math.min(700, ctx.measureText(cTxt).width + 26)
    ctx.restore()
    rr(ctx, -cw / 2, 209, cw, 22, 11)
    ctx.fillStyle = 'rgba(27,94,32,0.55)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(129,199,132,0.75)'
    ctx.lineWidth = 1.1
    ctx.stroke()
    txt(ctx, cTxt, 0, 220, '#DCEDC8', cfs, 'center', 800)
  }
}

/* ================= 摘要文案 ================= */
function summaryText(s) {
  if (s.phase === 'build') return s.msg
  const xS = sourceAt(s.runU)
  const fNow = receivedFreq(s.f0, s.vs, xS, s.micX, MIC_OFFSET)
  const phase = phaseAt(xS, s.micX)
  if (s.running) {
    const tagTxt = phase === 'approach' ? '趋近麦克风 M' : phase === 'recede' ? '远离麦克风 M' : '经过最近点'
    const cmp = phase === 'approach' ? '高于 f₀，音调变高' : phase === 'recede' ? '低于 f₀，音调变低' : `≈ f₀`
    return `小车向右行驶：x_s = ${xS.toFixed(2)} m → ${tagTxt}：f′ = ${fNow.toFixed(1)} Hz（${cmp}）`
  }
  if (s.completed) {
    const r = freqRange(s.f0, s.vs, s.micX, MIC_OFFSET)
    return `小车到达右端 +1.20 m：全程 f′ 由 ${r.max.toFixed(1)} Hz 变化到 ${r.min.toFixed(1)} Hz —— 声源 f₀ = ${s.f0} Hz 始终不变，变化的是接收频率 f′`
  }
  if (s.runU > 0) return `已暂停在 x_s = ${xS.toFixed(2)} m：f′ = ${fNow.toFixed(1)} Hz —— 点「▶ 继续行驶」或拖动滑块改变参数`
  return `点「▶ 启动小车」：发声小车从轨道左端 −1.20 m 出发向右匀速行驶到 +1.20 m（画面慢动 9 s），数字频率计实时显示麦克风 M 处的接收频率 f′`
}

/* ================= 器材缩略图（96×44） ================= */
function drawThumb(ctx, kind) {
  ctx.clearRect(0, 0, 96, 44)
  if (kind === 'rail') {
    rr(ctx, 8, 19, 80, 7, 2)
    ctx.fillStyle = '#546E7A'
    ctx.fill()
    ctx.strokeStyle = '#263238'
    ctx.lineWidth = 1
    ctx.stroke()
    for (let i = 0; i <= 12; i++) {
      const x = 12 + i * 6
      ctx.strokeStyle = '#90A4AE'
      ctx.lineWidth = 0.8
      ctx.beginPath()
      ctx.moveTo(x, 27)
      ctx.lineTo(x, i % 3 === 0 ? 33 : 30)
      ctx.stroke()
    }
    txt(ctx, '2.40 m', 48, 12, '#37474F', 7.5, 'center', 800, MONO)
  } else if (kind === 'cart') {
    for (const dy of [17, 30]) {
      rr(ctx, 18, dy, 9, 4.5, 2)
      ctx.fillStyle = '#263238'
      ctx.fill()
      rr(ctx, 69, dy, 9, 4.5, 2)
      ctx.fill()
    }
    rr(ctx, 14, 16, 68, 20, 6)
    ctx.fillStyle = '#455A64'
    ctx.fill()
    ctx.strokeStyle = '#1B262C'
    ctx.lineWidth = 1.2
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(44, 26, 7.5, 0, Math.PI * 2)
    ctx.fillStyle = '#CFD8DC'
    ctx.fill()
    ctx.strokeStyle = '#37474F'
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(44, 26, 3, 0, Math.PI * 2)
    ctx.fillStyle = '#263238'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(72, 21, 2.2, 0, Math.PI * 2)
    ctx.fillStyle = '#FF5252'
    ctx.fill()
  } else if (kind === 'mic') {
    ctx.beginPath()
    ctx.ellipse(48, 38, 12, 4, 0, 0, Math.PI * 2)
    ctx.fillStyle = '#455A64'
    ctx.fill()
    const g = ctx.createLinearGradient(42, 0, 54, 0)
    g.addColorStop(0, '#B0BEC5')
    g.addColorStop(0.5, '#607D8B')
    g.addColorStop(1, '#263238')
    rr(ctx, 42, 8, 12, 24, 5.5)
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = '#ECEFF1'
    ctx.lineWidth = 1
    ctx.stroke()
    for (const dy of [13, 17, 21]) {
      ctx.beginPath()
      ctx.moveTo(45, dy)
      ctx.lineTo(51, dy)
      ctx.strokeStyle = 'rgba(236,239,241,0.7)'
      ctx.lineWidth = 0.8
      ctx.stroke()
    }
  } else {
    rr(ctx, 12, 9, 72, 27, 5)
    const g = ctx.createLinearGradient(0, 9, 0, 36)
    g.addColorStop(0, '#546E7A')
    g.addColorStop(1, '#1F2A30')
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = '#0A1116'
    ctx.lineWidth = 1.2
    ctx.stroke()
    rr(ctx, 17, 14, 44, 15, 2.5)
    ctx.fillStyle = '#0B2E1E'
    ctx.fill()
    ctx.strokeStyle = 'rgba(120,200,160,0.5)'
    ctx.lineWidth = 0.8
    ctx.stroke()
    txt(ctx, '605.4', 20, 22, '#7CFFB2', 8.6, 'left', 800, MONO)
    ctx.beginPath()
    ctx.arc(73, 19, 4.5, 0, Math.PI * 2)
    ctx.fillStyle = '#90A4AE'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(73, 29, 2, 0, Math.PI * 2)
    ctx.fillStyle = '#FF5252'
    ctx.fill()
  }
}
function PartThumb({ kind, small }) {
  const ref = useRef(null)
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const ctx = c.getContext('2d')
    const dpr = Math.min(devicePixelRatio || 1, 2)
    c.width = 96 * dpr
    c.height = 44 * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    drawThumb(ctx, kind)
  }, [kind])
  return <canvas ref={ref} style={small ? styles.thumbSmall : styles.thumb} />
}

/* ================= 主组件 ================= */
export default function NbSoundDopplerLab() {
  const [compact, setCompact] = useState(() => typeof window !== 'undefined' && window.innerWidth <= 900)
  const [portrait, setPortrait] = useState(() => typeof window !== 'undefined' && window.innerHeight > window.innerWidth)
  useEffect(() => {
    const onResize = () => {
      setCompact(window.innerWidth <= 900)
      setPortrait(window.innerHeight > window.innerWidth)
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const canvasRef = useRef(null)
  const R_ = useRef({ W: 720, H: 480, k: 1 })
  const animRef = useRef(0)
  const toneRef = useRef(null)
  const lastKey = useRef('')
  const S_ = useRef({
    phase: 'build',
    installed: { rail: false, cart: false, mic: false, meter: false },
    f0: F0_DEFAULT,
    vs: VS_DEFAULT,
    micX: XM_DEFAULT,
    msg: INIT_MSG,
    running: false,
    completed: false,
    runU: 0,
    runT0: 0,
    clock: 0,
    lastHold: 'off',
  })
  const [, setTick] = useState(0)
  const bump = () => setTick(x => x + 1)

  function getTone() {
    if (!toneRef.current) toneRef.current = createDopplerTone()
    return toneRef.current
  }

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    const R = R_.current
    const resize = () => {
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (!w || !h) return
      const dpr = Math.min(devicePixelRatio || 1, 2)
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      const k = Math.min(w / 720, h / 480) || 1
      R.k = k
      R.dpr = dpr
      R.W = w / k
      R.H = h / k
    }
    resize()

    const loop = (now) => {
      const s = S_.current
      const clock = now / 1000
      s.clock = clock

      /* 小车沿轨道匀速行驶（慢动 9 s 走完全程 2.40 m） */
      if (s.phase === 'run' && s.running) {
        const u = clamp01((clock - s.runT0) / RUN_DURATION)
        s.runU = u
        const xS = sourceAt(u)
        const fNow = receivedFreq(s.f0, s.vs, xS, s.micX, MIC_OFFSET)
        const ph = phaseAt(xS, s.micX)
        s.msg = `小车行驶中：x_s = ${xS.toFixed(2)} m，f′ = ${fNow.toFixed(1)} Hz —— ${ph === 'approach' ? '趋近 M：f′ > f₀，音调变高 ↑' : ph === 'recede' ? '远离 M：f′ < f₀，音调变低 ↓' : '经过最近点：cosθ ≈ 0，f′ ≈ f₀'}`
        if (u >= 1) {
          s.running = false
          s.completed = true
          const r = freqRange(s.f0, s.vs, s.micX, MIC_OFFSET)
          s.msg = `小车到达右端 +1.20 m：全程 f′ 由 ${r.max.toFixed(1)} Hz 变化到 ${r.min.toFixed(1)} Hz —— 声源 f₀ = ${s.f0} Hz 始终不变，变化的是接收频率 f′（多普勒效应）。改一个参数再试一次，或点「↺ 重新开始」重置装配。`
          if (toneRef.current) toneRef.current.stopHold()
          s.lastHold = 'off'
          bump()
        }
      }

      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const sc = R.k * (R.dpr || 1)
      ctx.setTransform(sc, 0, 0, sc, canvas.width / 2, canvas.height / 2)
      drawScene(ctx, s, R.W, R.H, clock)
      ctx.restore()

      /* 音效：按接收频率 f′ 播放（真实 Hz，随小车位置连续变化；音量仅示意） */
      const tone = toneRef.current
      if (tone) {
        if (s.phase === 'run' && s.running) {
          const xS = sourceAt(s.runU)
          const fNow = receivedFreq(s.f0, s.vs, xS, s.micX, MIC_OFFSET)
          const hKey = `h|${Math.round(fNow)}|0.16`
          if (hKey !== s.lastHold) {
            s.lastHold = hKey
            tone.hold(fNow, 0.16)
          }
        } else if (s.lastHold !== 'off') {
          s.lastHold = 'off'
          tone.stopHold()
        }
      }

      const count = ORDER.filter(k => s.installed[k]).length
      const key = `${s.phase}|${count}|${s.msg}|${s.f0}|${s.vs}|${s.micX.toFixed(2)}|${s.running ? 1 : 0}|${s.completed ? 1 : 0}|${s.runU.toFixed(3)}`
      if (key !== lastKey.current) {
        lastKey.current = key
        bump()
      }
      animRef.current = requestAnimationFrame(loop)
    }
    animRef.current = requestAnimationFrame(loop)
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null
    if (ro) ro.observe(canvas)
    window.addEventListener('resize', resize)
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current)
      window.removeEventListener('resize', resize)
      if (ro) ro.disconnect()
      if (toneRef.current) toneRef.current.close()
      toneRef.current = null
    }
  }, [])

  /* ---------------- 操作 ---------------- */
  function installPart(key) {
    const s = S_.current
    if (s.phase !== 'build' || s.installed[key]) return
    const next = ORDER.find(k => !s.installed[k])
    if (key !== next) {
      s.msg = `「${PART_INFO[key].name}」先等等：要先装「${PART_INFO[next].name}」（第 ${ORDER.indexOf(next) + 1} 个）。顺序是 ${ORDER_TEXT}。`
      bump()
      return
    }
    getTone().unlock()
    getTone().tick(0.5)
    s.installed[key] = true
    s.msg = INSTALL_MSG[key]
    const left = ORDER.filter(k => !s.installed[k])
    if (!left.length) {
      s.phase = 'run'
      s.msg = `${INSTALL_MSG.meter} 现在点「▶ 启动小车」开始实验。`
    }
    bump()
  }

  function installNext() {
    const s = S_.current
    if (s.phase !== 'build') return
    const next = ORDER.find(k => !s.installed[k])
    if (next) installPart(next)
  }

  function stopAudio() {
    if (toneRef.current) toneRef.current.stopHold()
    S_.current.lastHold = 'off'
  }

  function rewindRun(s, msg) {
    s.running = false
    s.completed = false
    s.runU = 0
    s.lastMsgT = 0
    stopAudio()
    if (msg) s.msg = msg
  }

  function toggleDrive() {
    const s = S_.current
    if (s.phase !== 'run') return
    const tone = getTone()
    tone.unlock()
    if (s.running) {
      s.running = false
      stopAudio()
      const xS = sourceAt(s.runU)
      const fNow = receivedFreq(s.f0, s.vs, xS, s.micX, MIC_OFFSET)
      s.msg = `已暂停在 x_s = ${xS.toFixed(2)} m：f′ = ${fNow.toFixed(1)} Hz。再点「▶ 继续行驶」接着走，或拖滑块改参数。`
      bump()
      return
    }
    if (s.completed || s.runU >= 1) {
      s.runU = 0
      s.completed = false
    }
    s.running = true
    s.runT0 = performance.now() / 1000 - s.runU * RUN_DURATION
    s.lastMsgT = 0
    const xS = sourceAt(s.runU)
    const f0Now = receivedFreq(s.f0, s.vs, xS, s.micX, MIC_OFFSET)
    s.msg = `${s.runU > 0 ? `从 x_s = ${xS.toFixed(2)} m（f′ = ${f0Now.toFixed(1)} Hz）继续` : '启动'}：小车以 v_s = ${s.vs} m/s 向右匀速行驶（画面慢动 9 s 走完 2.40 m）→ 盯住频率计 f′ 和音调变化。`
    bump()
  }

  function rewind() {
    const s = S_.current
    if (s.phase !== 'run') return
    rewindRun(s, '小车已回到轨道左端起点（x_s = −1.20 m），f′、曲线动点与音效都已复位；点「▶ 启动小车」重新开始。')
    bump()
  }

  function applyParam(s, msg) {
    rewindRun(s, msg)
    s.lastMsgT = 0
    bump()
  }

  function setF0(v) {
    const s = S_.current
    if (s.phase !== 'run') return
    const f0 = Math.round(v / F0_STEP) * F0_STEP
    if (f0 === s.f0) return
    const wasRunning = s.running
    s.f0 = Math.max(F0_MIN, Math.min(F0_MAX, f0))
    const lam = lambdaOf(s.f0)
    applyParam(s, `声源频率 f₀ = ${s.f0} Hz：λ₀ = v/f₀ = ${lam.toFixed(3)} m，f′ 曲线与读数已更新${wasRunning ? '（小车已回到起点）' : ''}。`)
  }

  function setVs(v) {
    const s = S_.current
    if (s.phase !== 'run') return
    const vs = Math.round(v / VS_STEP) * VS_STEP
    if (vs === s.vs) return
    const wasRunning = s.running
    s.vs = Math.max(VS_MIN, Math.min(VS_MAX, vs))
    const fa = (s.f0 * V_SOUND) / (V_SOUND - s.vs)
    const fr = (s.f0 * V_SOUND) / (V_SOUND + s.vs)
    applyParam(s, `声源速度 v_s = ${s.vs} m/s（v_s/v = ${(s.vs / V_SOUND).toFixed(2)}）：轨道延长线上趋近 f′ = ${fa.toFixed(1)} Hz、远离 f′ = ${fr.toFixed(1)} Hz${wasRunning ? '；小车已回到起点' : ''}。`)
  }

  function setMicX(v) {
    const s = S_.current
    if (s.phase !== 'run') return
    const x = Math.round(v / XM_STEP) * XM_STEP
    const nx = Math.max(XM_MIN, Math.min(XM_MAX, Math.round(x * 100) / 100))
    if (Math.abs(nx - s.micX) < 1e-6) return
    const wasRunning = s.running
    s.micX = nx
    const where = nx === 0 ? '轨道中点正前方' : nx > 0 ? '偏右（右半段/右侧）' : '偏左（左半段/左侧）'
    applyParam(s, `麦克风位置 x_M = ${nx.toFixed(2)} m（${where}，距轨道 0.20 m）：f′–x_s 曲线上的最近点（f′ = f₀）位置已移动${wasRunning ? '；小车已回到起点' : ''}。`)
  }

  function resetAll() {
    const s = S_.current
    s.phase = 'build'
    s.installed = { rail: false, cart: false, mic: false, meter: false }
    s.msg = INIT_MSG
    s.f0 = F0_DEFAULT
    s.vs = VS_DEFAULT
    s.micX = XM_DEFAULT
    s.running = false
    s.completed = false
    s.runU = 0
    s.runT0 = 0
    s.lastMsgT = 0
    if (toneRef.current) toneRef.current.stop()
    s.lastHold = 'off'
    lastKey.current = ''
    bump()
  }

  /* ---------------- 画布指针 ---------------- */
  function toDesign(e) {
    const c = canvasRef.current
    const r = c.getBoundingClientRect()
    const k = R_.current.k || 1
    return { x: (e.clientX - r.left - r.width / 2) / k, y: (e.clientY - r.top - r.height / 2) / k }
  }
  const onClick = (e) => {
    const s = S_.current
    if (s.phase !== 'build') return
    const p = toDesign(e)
    const next = ORDER.find(k => !s.installed[k])
    if (!next) return
    if (inGhost(GHOST_RECT[next], p)) { installPart(next); return }
    for (const k of ORDER) {
      if (s.installed[k] || k === next) continue
      if (inGhost(GHOST_RECT[k], p)) { installPart(k); return }
    }
  }
  const onMove = (e) => {
    const c = canvasRef.current
    const s = S_.current
    if (!c) return
    if (s.phase !== 'build') { c.style.cursor = 'default'; return }
    const p = toDesign(e)
    const over = ORDER.some(k => !s.installed[k] && inGhost(GHOST_RECT[k], p))
    c.style.cursor = over ? 'pointer' : 'default'
  }

  /* ---------------- 渲染 ---------------- */
  const s = S_.current
  const inst = s.installed
  const nextPart = ORDER.find(k => !inst[k])
  const compactSide = compact && !portrait
  const xS = sourceAt(s.runU)
  const fNow = receivedFreq(s.f0, s.vs, xS, s.micX, MIC_OFFSET)
  const phase = phaseAt(xS, s.micX)
  const df = fNow - s.f0
  const stColor = phase === 'approach' ? '#C62828' : phase === 'recede' ? '#1565C0' : '#E65100'
  const stShort = phase === 'approach' ? '趋近' : phase === 'recede' ? '远离' : '侧向'
  const lam0 = lambdaOf(s.f0)
  const f0Pct = ((s.f0 - F0_MIN) / (F0_MAX - F0_MIN)) * 100
  const vsPct = ((s.vs - VS_MIN) / (VS_MAX - VS_MIN)) * 100
  const mxPct = ((s.micX - XM_MIN) / (XM_MAX - XM_MIN)) * 100

  const statusHeading = s.phase === 'build'
    ? (ORDER.filter(k => inst[k]).length === 0 ? '🔧 先装「直线滑轨」' : '🔧 装配中')
    : s.running
      ? (phase === 'approach' ? '🔴 正在趋近 → 音调变高' : phase === 'recede' ? '🔵 正在远离 → 音调变低' : '🟠 经过最近点：f′ ≈ f₀')
      : s.completed
        ? '✓ 全程完成'
        : '✓ 已装好 · 待启动'

  const driveLabel = s.running ? '■ 暂停' : s.completed ? '↺ 再驶一次' : s.runU > 0 ? '▶ 继续行驶' : '▶ 启动小车'

  return (
    <div className="res" style={{ ...styles.wrap, ...(compact && portrait ? styles.wrapStack : null) }}>
      <div className="res-canvas" style={{ ...styles.pane, ...(compact && portrait ? styles.paneStack : null) }}>
        <div style={styles.canvasWrap}>
          <canvas
            ref={canvasRef}
            style={styles.canvas}
            onClick={onClick}
            onPointerMove={onMove}
            onPointerLeave={() => {
              const c = canvasRef.current
              if (c) c.style.cursor = 'default'
            }}
          />
        </div>
      </div>

      <aside
        className="res-bench"
        style={{ ...styles.bench, ...(compact ? (portrait ? styles.benchStack : styles.benchCompact) : null) }}
      >
        <div style={styles.benchHead}>
          <span style={{ ...styles.benchTitle, ...(compact ? { fontSize: 12 } : null) }}>🧰 器材台</span>
          <span style={{ ...styles.benchSub, ...(compact ? { fontSize: 9 } : null) }}>
            {s.phase === 'build' ? (compact ? '' : '点橙色「▶」按钮开始') : (compact ? '调 f₀/v_s/x_M · 启动小车' : '调 f₀、v_s、x_M · 启动小车')}
          </span>
        </div>

        <div style={{ ...styles.palGrid, ...(compact ? { gap: 4 } : null) }}>
          {ORDER.map(k => {
            const p = PART_INFO[k]
            const on = !!inst[k]
            const isNext = !on && k === nextPart && s.phase === 'build'
            const base = compact
              ? (on ? styles.palCardOnSmall : styles.palCardSmall)
              : (on ? styles.palCardOn : styles.palCard)
            return (
              <button
                key={k}
                type="button"
                data-part={k}
                className={`res-part${on ? ' is-on' : ''}${isNext ? ' is-next' : ''}`}
                style={{ ...base, ...(isNext ? styles.palCardNext : null) }}
                onClick={() => installPart(k)}
                title={`${p.name}：${p.tip}`}
              >
                <PartThumb kind={k} small={compactSide} />
                <span style={styles.palName}>{p.name}{on ? ' ✓' : ''}</span>
                {isNext && <em style={styles.palBadge}>点我</em>}
              </button>
            )
          })}
        </div>

        {s.phase === 'build' && (
          <button
            type="button"
            className="res-primary res-start"
            data-act="build"
            style={{ ...styles.startBtn, ...(compact ? { padding: '6px 4px', fontSize: 11 } : null) }}
            onClick={installNext}
          >
            ▶ {NEXT_BTN[nextPart || 'rail']}
          </button>
        )}

        <div
          style={{ ...styles.buildStatus, ...(compact ? { padding: '5px 7px', fontSize: 9.5, lineHeight: 1.5, gap: 1 } : null) }}
          data-role="status"
        >
          <b style={{ color: s.phase === 'build' ? '#EF6C00' : s.running ? stColor : s.completed ? '#2E7D32' : '#546E7A', fontSize: compact ? 10.5 : 11 }}>
            {statusHeading}
          </b>
          <span style={{ color: '#546E7A', lineHeight: 1.55 }}>{s.msg}</span>
        </div>

        {s.phase === 'run' && (
          <>
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>{compact ? '🎚 声源频率 f₀' : '🎚 声源频率 f₀（小车扬声器）'}</span>
                <b style={{ ...styles.ctlVal, color: '#E65100', fontFamily: MONO, ...(compact ? { fontSize: 10 } : null) }}>{s.f0.toFixed(0)} Hz</b>
              </div>
              <input
                type="range"
                className="res-slider"
                data-role="f0"
                min={F0_MIN}
                max={F0_MAX}
                step={F0_STEP}
                value={s.f0}
                onChange={e => setF0(parseFloat(e.target.value))}
                style={{ ...styles.slider, background: `linear-gradient(90deg, #FB8C00 0%, #FB8C00 ${f0Pct}%, #DDE5ED ${f0Pct}%, #DDE5ED 100%)` }}
              />
              <div style={styles.sliderScale}>
                <span>{F0_MIN} Hz</span>
                <span style={{ color: '#1565C0', fontWeight: 800 }}>λ₀ = v/f₀ = {lam0.toFixed(3)} m</span>
                <span>{F0_MAX} Hz</span>
              </div>
            </div>

            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>{compact ? '🚗 声源速度 v_s' : '🚗 声源速度 v_s（向右 +x）'}</span>
                <b style={{ ...styles.ctlVal, color: '#00695C', fontFamily: MONO, ...(compact ? { fontSize: 10 } : null) }}>{s.vs.toFixed(0)} m/s</b>
              </div>
              <input
                type="range"
                className="res-slider"
                data-role="vs"
                min={VS_MIN}
                max={VS_MAX}
                step={VS_STEP}
                value={s.vs}
                onChange={e => setVs(parseFloat(e.target.value))}
                style={{ ...styles.slider, background: `linear-gradient(90deg, #00897B 0%, #00897B ${vsPct}%, #DDE5ED ${vsPct}%, #DDE5ED 100%)` }}
              />
              <div style={styles.sliderScale}>
                <span>{VS_MIN} m/s</span>
                <span style={{ color: '#00695C', fontWeight: 800 }}>v_s / v = {(s.vs / V_SOUND).toFixed(2)}（必须 &lt; 1）</span>
                <span>{VS_MAX} m/s</span>
              </div>
            </div>

            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>{compact ? '🎯 麦克风位置 x_M' : '🎯 麦克风 M 的位置 x_M（轨道前侧 0.20 m）'}</span>
                <b style={{ ...styles.ctlVal, color: '#1565C0', fontFamily: MONO, ...(compact ? { fontSize: 9.6 } : null) }}>{s.micX.toFixed(2)} m</b>
              </div>
              <input
                type="range"
                className="res-slider"
                data-role="micx"
                min={XM_MIN}
                max={XM_MAX}
                step={XM_STEP}
                value={s.micX}
                onChange={e => setMicX(parseFloat(e.target.value))}
                style={{ ...styles.slider, background: `linear-gradient(90deg, #1E88E5 0%, #1E88E5 ${mxPct}%, #DDE5ED ${mxPct}%, #DDE5ED 100%)` }}
              />
              <div style={styles.sliderScale}>
                <span>{XM_MIN.toFixed(2)} m</span>
                <span style={{ color: '#1565C0', fontWeight: 800 }}>0 = 正对轨道中点</span>
                <span>+{XM_MAX.toFixed(2)} m</span>
              </div>
            </div>

            <div style={styles.btnRow}>
              <button
                type="button"
                className="res-primary res-drive"
                data-act="drive"
                style={{
                  ...styles.driveBtn,
                  ...(s.running ? styles.driveBtnOn : null),
                  ...(compact ? { padding: '6px 4px', fontSize: 10.8 } : null),
                }}
                onClick={toggleDrive}
              >
                {driveLabel}
              </button>
              <button
                type="button"
                className="res-rewind"
                data-act="rewind"
                style={{ ...styles.rewindBtn, ...(s.runU === 0 && !s.running && !s.completed ? styles.busy : null), ...(compact ? { padding: '6px 4px', fontSize: 10.2 } : null) }}
                disabled={s.runU === 0 && !s.running && !s.completed}
                onClick={rewind}
              >
                ↺ 回到起点
              </button>
            </div>

            <div style={styles.readRow}>
              {[
                { label: '接收频率 f′', value: `${fNow.toFixed(1)} Hz`, color: stColor },
                { label: '频移 Δf', value: `${df >= 0 ? '+' : ''}${df.toFixed(1)} Hz`, color: stColor },
                { label: '状态', value: stShort, color: stColor },
              ].map(c => (
                <div key={c.label} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8.5 } : null) }}>
                  <span>{c.label}</span>
                  <b style={{ color: c.color, fontSize: compact ? 10 : 12 }}>{c.value}</b>
                </div>
              ))}
            </div>

            {!compact && (
              <div style={styles.tipBox}>
                💡 <b>公式</b>：f′ = f₀·v/(v − v_s·cosθ)，cosθ = (x_M − x_s)/r 为速度方向与“声源→M”连线夹角余弦。趋近（cosθ &gt; 0）f′ &gt; f₀、音调变高；远离（cosθ &lt; 0）f′ &lt; f₀、音调变低；经过最近点（cosθ = 0）f′ = f₀。v = 340 m/s（约 15 ℃ 空气）；小车 9 s 走完 2.40 m 为慢动示意（非真实时间），波前与 f′ 均按真实公式计算。
              </div>
            )}

            {s.completed && (
              <div style={styles.conclusion} data-role="conclusion">
                <b style={{ color: '#2E7D32' }}>结论：</b>多普勒效应 —— 声源趋近 M 时 f′ &gt; f₀（音调变高），经过最近点（cosθ = 0）时 f′ = f₀，远离时 f′ &lt; f₀（音调变低）；f′ = f₀·v/(v − v_s·cosθ)，v_s 越大频移越大 —— 声源频率 f₀ 本身不变。
              </div>
            )}
          </>
        )}

        <button type="button" className="res-reset" style={styles.resetBtn} onClick={resetAll}>↺ 重新开始</button>
      </aside>
    </div>
  )
}

const styles = {
  wrap: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#10151A' },
  wrapStack: { flexDirection: 'column' },
  pane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },
  paneStack: { flex: '0 0 auto', height: '42vh', minHeight: 240 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvas: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 12, background: '#141A20', touchAction: 'manipulation', cursor: 'default' },
  bench: {
    width: 248,
    flex: '0 0 248px',
    minHeight: 0,
    background: '#fff',
    borderLeft: '1px solid #DDE5ED',
    boxShadow: '-6px 0 18px rgba(38,50,56,0.04)',
    display: 'flex',
    flexDirection: 'column',
    padding: '8px 10px 8px',
    boxSizing: 'border-box',
    gap: 7,
    overflowY: 'auto',
  },
  benchCompact: {
    width: 200,
    flex: '0 0 200px',
    padding: '6px 7px 36px',
    gap: 5,
  },
  benchStack: {
    width: '100%',
    flex: '1 1 auto',
    minHeight: 0,
    borderLeft: 'none',
    borderTop: '1px solid #DDE5ED',
    boxShadow: '0 -6px 18px rgba(38,50,56,0.06)',
  },
  benchHead: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 6 },
  benchTitle: { fontSize: 13.5, fontWeight: 800, color: '#263238', whiteSpace: 'nowrap' },
  benchSub: { fontSize: 10, color: '#90A4AE' },
  palGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 },
  palCard: {
    display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 1,
    border: '1px solid #DDE5ED', background: '#FAFCFE', color: '#37474F', borderRadius: 8,
    padding: '4px 5px 4px', fontSize: 10.5, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit', lineHeight: 1.25,
  },
  palCardOn: {
    display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 1,
    border: '1px solid #A5D6A7', background: '#F1F8E9', color: '#2E7D32', borderRadius: 8,
    padding: '4px 5px 4px', fontSize: 10.5, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit', lineHeight: 1.25,
  },
  palCardSmall: {
    display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 0,
    border: '1px solid #DDE5ED', background: '#FAFCFE', color: '#37474F', borderRadius: 7,
    padding: '2px 3px 1px', fontSize: 9, lineHeight: 1.12, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit',
  },
  palCardOnSmall: {
    display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 0,
    border: '1px solid #A5D6A7', background: '#F1F8E9', color: '#2E7D32', borderRadius: 7,
    padding: '2px 3px 1px', fontSize: 9, lineHeight: 1.12, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit',
  },
  palCardNext: { border: '1px solid #FFB74D', background: '#FFF8EF', boxShadow: '0 0 0 2px rgba(255,152,0,0.16)' },
  palBadge: {
    position: 'absolute', right: -4, top: -8, background: '#FB8C00', color: '#fff', fontStyle: 'normal',
    fontSize: 9, fontWeight: 800, padding: '1px 6px', borderRadius: 8, whiteSpace: 'nowrap',
    boxShadow: '0 2px 6px rgba(0,0,0,0.25)',
  },
  palName: { textAlign: 'center', whiteSpace: 'nowrap' },
  startBtn: {
    width: '100%', border: '2px solid #E65100', background: 'linear-gradient(180deg, #FFB74D, #FB8C00)',
    color: '#fff', borderRadius: 10, padding: '10px 6px', fontSize: 13, fontWeight: 900,
    cursor: 'pointer', fontFamily: 'inherit', boxShadow: '0 4px 14px rgba(251,140,0,0.45)', flexShrink: 0,
    textShadow: '0 1px 2px rgba(120,50,0,0.35)',
  },
  thumb: { width: '100%', height: 'auto', aspectRatio: '96 / 44', display: 'block', pointerEvents: 'none' },
  thumbSmall: { width: 'auto', height: 22, aspectRatio: '96 / 44', display: 'block', margin: '0 auto', pointerEvents: 'none' },
  buildStatus: {
    background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '6px 8px',
    fontSize: 10.2, lineHeight: 1.55, display: 'flex', flexDirection: 'column', gap: 2,
  },
  ctlBox: {
    display: 'flex', flexDirection: 'column', gap: 5, background: '#F8FAFC', border: '1px solid #E3EAF2',
    borderRadius: 8, padding: '5px 7px 6px',
  },
  ctlHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  ctlLabel: { fontSize: 10.2, fontWeight: 800, color: '#37474F', whiteSpace: 'nowrap' },
  ctlVal: { fontSize: 10.2, fontWeight: 800, whiteSpace: 'nowrap' },
  slider: { width: '100%', height: 6, borderRadius: 999, appearance: 'none', WebkitAppearance: 'none', outline: 'none', margin: '4px 0 2px', cursor: 'pointer', accentColor: '#FB8C00' },
  sliderScale: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', fontSize: 8.8, color: '#90A4AE', fontFamily: MONO, gap: 3 },
  btnRow: { display: 'flex', gap: 5 },
  driveBtn: {
    flex: '1.3 1 0', borderWidth: 1.5, borderStyle: 'solid', borderColor: '#FB8C00', background: '#FFF3E0', color: '#E65100',
    borderRadius: 8, padding: '8px 4px', fontSize: 12, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  },
  driveBtnOn: { borderColor: '#C62828', background: '#FFEBEE', color: '#C62828' },
  rewindBtn: {
    flex: '1 1 0', borderWidth: 1.5, borderStyle: 'solid', borderColor: '#546E7A', background: '#ECEFF1', color: '#455A64',
    borderRadius: 8, padding: '8px 4px', fontSize: 11, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  },
  busy: { opacity: 0.55, cursor: 'default' },
  readRow: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 },
  readCard: { display: 'flex', flexDirection: 'column', gap: 2, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '4px 6px', fontSize: 9.5, color: '#78909C', minWidth: 0 },
  tipBox: {
    fontSize: 10, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8,
    padding: '5px 8px', lineHeight: 1.55,
  },
  conclusion: {
    background: '#F1F8E9', border: '1px solid #A5D6A7', borderRadius: 8, padding: '6px 8px',
    fontSize: 10.2, color: '#33691E', lineHeight: 1.6,
  },
  resetBtn: {
    width: '100%', border: '1px solid #CFD8DC', background: '#fff', color: '#546E7A', borderRadius: 8,
    padding: '6px 6px', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0,
  },
}