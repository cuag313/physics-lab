/**
 * NbMeasureSpeedLab.jsx — 「测量平均速度」Tab2 自己动手（对标 NB / PhET / 帧理 SVG）
 *
 * 五段式：装 → 调 → 跑 → 读 → 结
 *   装：按顺序装配 6 件器材（斜面木板 → 垫块 → 刻度尺 → 小车 → 金属片 → 电子停表），
 *       可点橙色按钮，也可直接点画布上亮着的虚线框；未到顺序会提示先装哪一件。
 *   调：垫高 h（6.0–20.0 cm，步进 0.5）与金属片位置（30.0–95.0 cm，步进 0.5，附 90 / 50 预设）。
 *   跑：点「▶ 释放小车」，小车由静止匀加速下滑（真实时间），撞上金属片「叮」停表自动停止。
 *   读：停表读数 t = 真实时间 + 固定序列反应误差（±0.05 s）；路程 s = 金属片刻度 − 10.00 cm；
 *       v = s / t。换 h 或金属片位置会回到起点，但保留已有测量记录。
 *   结：按路程分组多次测量求 t̄、v̄ = s / t̄；同时测过 s = 80.00 cm（全程）与 s = 40.00 cm（上半程）后
 *       自动给出 v₂ < v₁ < v₃（越来越快）的结论。
 *
 * 设计坐标 720×480（居中 0,0），1 cm = 4.4 px，斜面长木板 100 cm = 440 px，实物 1:1 折算。
 * QA 锚点：.res / .res-canvas canvas / .res-bench / .res-part[data-part] / [data-act="build"|"drive"|"rewind"] /
 *         [data-role="status"|"records"|"conclusion"] / .res-slider[data-role="h"|"plate"] / .res-reset
 */
import { useEffect, useRef, useState } from 'react'
import {
  START_CM, PLATE_MIN_CM, PLATE_MAX_CM, PLATE_DEFAULT_CM, PLATE_MID_CM,
  H_MIN_CM, H_MAX_CM, H_DEFAULT_CM, RULER_DIV_CM, STOPWATCH_RESOLUTION_S, REACTION_MAX_S,
  rampAngleDeg, slopeAccel, slideThresholdCm, travelTime, distanceCm,
  measuredTime, formatStopwatch, mean, groupByDistance,
} from './measureSpeedModel'

const FONT = '"Microsoft YaHei", "PingFang SC", sans-serif'
const MONO = 'Consolas, "Courier New", monospace'
const C_RED = '#C62828'
const C_BLUE = '#1565C0'
const C_TEAL = '#00838F'
const C_ORANGE = '#E65100'
const C_GREEN = '#2E7D32'

/* —— 设计坐标（720×480，居中 0,0） —— */
const PPC = 4.4 // px/cm
const DESK_Y = 150
const BX = 240 // 斜面底端（100 cm 处）x
const BY = DESK_Y
const BOARD_T = 1.5 * PPC
const RULER_TOP = 8.5
const RULER_H = 3.0 * PPC
const CAR_LEN = 10 * PPC
const CAR_H = 4 * PPC
const WHEEL_R = 1.2 * PPC
const PLATE_H = 5 * PPC
const PLATE_T = 0.9 * PPC
const SW_X = 292 // 电子停表左上角
const SW_Y = 168
const SW_W = 7 * PPC
const SW_H = 6 * PPC
const CARD_L = { x: -344, y: -224, w: 328, h: 88 }
const CARD_R = { x: 16, y: -224, w: 328, h: 88 }

const ORDER = ['ramp', 'block', 'ruler', 'car', 'plate', 'stopwatch']
const PART_INFO = {
  ramp: { name: '斜面木板', tip: '长 100 cm 的木板，一端垫高做斜面' },
  block: { name: '垫块', tip: '垫在斜面顶端下方，垫高 h 决定坡度' },
  ruler: { name: '刻度尺', tip: '0～100 cm，分度 1 mm，0 刻度在斜面顶端' },
  car: { name: '小车', tip: '车头对准起点刻度 10.00 cm，由静止释放' },
  plate: { name: '金属片', tip: '挡在斜面底端 90.00 cm，撞击发声、停表即停' },
  stopwatch: { name: '电子停表', tip: '分度 0.01 s，测小车下滑时间 t' },
}
const GHOST_RECT = {
  ramp: [6, 106, 460, 96],
  block: [-186, 126, 74, 56],
  ruler: [21, 144, 468, 52],
  car: [-162, 88, 88, 52],
  plate: [204, 128, 48, 50],
  stopwatch: [SW_X + SW_W / 2, SW_Y + SW_H / 2, 50, 42],
}
const GHOST_TXT = {
  ramp: '① 斜面木板', block: '② 垫块', ruler: '③ 刻度尺', car: '④ 小车', plate: '⑤ 金属片', stopwatch: '⑥ 电子停表',
}
const NEXT_BTN = {
  ramp: '装「斜面木板」', block: '装「垫块」', ruler: '装「刻度尺」', car: '装「小车」', plate: '装「金属片」', stopwatch: '装「电子停表」',
}
const INSTALL_MSG = {
  ramp: '✓ 斜面木板就位（长 100 cm，底端落在桌面、顶端向左上抬起）。接着装「垫块」：垫在顶端下方把斜面撑成小坡度。',
  block: '✓ 垫块就位：垫高 h 之后可用滑块调（6–20 cm）。接着装「刻度尺」：沿斜面量路程。',
  ruler: '✓ 刻度尺就位（0～100 cm，分度 1 mm，0 刻度在斜面顶端）。接着装「小车」：车头对准起点刻度 10.00 cm。',
  car: '✓ 小车就位（车头对准起点 10.00 cm，由静止释放）。接着装「金属片」：放在斜面底端 90.00 cm 处挡住小车。',
  plate: '✓ 金属片就位（底端 90.00 cm，之后可拖滑块挪到中点 50.00 cm）。最后装「电子停表」。',
  stopwatch: '✓ 六件器材全部装好！点「▶ 释放小车」测第 1 次：撞上金属片「叮」一声停表自动停止。',
}
const INIT_MSG = '按顺序装配：① 斜面木板 → ② 垫块 → ③ 刻度尺 → ④ 小车 → ⑤ 金属片 → ⑥ 电子停表。点橙色按钮，或直接点画布上亮着的虚线框。'
const ORDER_TEXT = '斜面木板 → 垫块 → 刻度尺 → 小车 → 金属片 → 电子停表'

const clamp01 = (v) => Math.max(0, Math.min(1, v))

/* ================= 音效（WebAudio，失败不影响演示） ================= */
let AC = null
function unlockAudio() {
  try {
    const Ctor = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)
    if (!Ctor) return
    if (!AC) AC = new Ctor()
    if (AC.state === 'suspended') AC.resume()
  } catch { /* ignore */ }
}
function beep(freq, dur, gain, type = 'sine') {
  try {
    if (!AC) return
    const t0 = AC.currentTime
    const o = AC.createOscillator()
    const g = AC.createGain()
    o.type = type
    o.frequency.value = freq
    g.gain.setValueAtTime(gain, t0)
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur)
    o.connect(g)
    g.connect(AC.destination)
    o.start(t0)
    o.stop(t0 + dur + 0.02)
  } catch { /* ignore */ }
}
function tickSound() {
  beep(680, 0.06, 0.07, 'square')
}
function dingSound() {
  beep(1046.5, 0.24, 0.16)
  beep(1568, 0.17, 0.09)
  beep(2093, 0.12, 0.05)
}

/* ================= 画布小工具 ================= */
function rr(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2))
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, rad)
}
function txt(ctx, text, x, y, color, fs, align = 'left', weight = 700, font = FONT, baseline = 'middle') {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${font}`
  ctx.textAlign = align
  ctx.textBaseline = baseline
  ctx.fillStyle = color
  ctx.fillText(text, x, y)
  ctx.restore()
}
function card(ctx, x, y, w, h, { fill = 'rgba(255,255,255,0.97)', stroke = '#DDE5ED', r = 12 } = {}) {
  ctx.save()
  ctx.shadowColor = 'rgba(38,50,56,0.13)'
  ctx.shadowBlur = 10
  ctx.shadowOffsetY = 2
  rr(ctx, x, y, w, h, r)
  ctx.fillStyle = fill
  ctx.fill()
  ctx.restore()
  rr(ctx, x, y, w, h, r)
  ctx.strokeStyle = stroke
  ctx.lineWidth = 1
  ctx.stroke()
}
function tagC(ctx, cx, cy, text, { bg = 'rgba(255,248,231,0.96)', stroke = '#E6C37A', color = '#8A5A00', fs = 9.2, h = 19, weight = 800 } = {}) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${FONT}`
  const w = ctx.measureText(text).width + 14
  rr(ctx, cx - w / 2, cy - h / 2, w, h, h / 2)
  ctx.fillStyle = bg
  ctx.fill()
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = 1
    ctx.stroke()
  }
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, cx, cy + 0.4)
  ctx.restore()
  return w
}
function drawGhost(ctx, x, y, w, h, text, clock) {
  const a = 0.5 + 0.3 * Math.abs(Math.sin(clock * 3.2))
  ctx.save()
  ctx.setLineDash([6, 5])
  ctx.strokeStyle = `rgba(245,124,0,${Math.min(1, a + 0.15).toFixed(3)})`
  ctx.fillStyle = 'rgba(255,183,77,0.16)'
  ctx.lineWidth = 2.2
  rr(ctx, x - w / 2, y - h / 2, w, h, 10)
  ctx.fill()
  ctx.stroke()
  ctx.setLineDash([])
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `800 12px ${FONT}`
  const mw = ctx.measureText(text).width
  const tfs = mw > w - 12 ? Math.max(8.5, (12 * (w - 12)) / mw) : 12
  ctx.font = `800 ${tfs}px ${FONT}`
  ctx.fillStyle = '#BF5F00'
  ctx.fillText(text, x, y - 11)
  const bob = Math.sin(clock * 4.2) * 2.2
  ctx.font = `800 16px ${FONT}`
  ctx.fillStyle = '#F57C00'
  ctx.fillText('👆', x, y + 7 + bob)
  ctx.font = `700 9.5px ${FONT}`
  ctx.fillStyle = '#A65300'
  ctx.fillText('点我', x, y + 22)
  ctx.restore()
}
function inGhost(r, p) {
  return Math.abs(p.x - r[0]) <= r[2] / 2 && Math.abs(p.y - r[1]) <= r[3] / 2
}

/* ================= 几何 ================= */
function geom(hCm) {
  const th = (rampAngleDeg(hCm) * Math.PI) / 180
  const cos = Math.cos(th)
  const sin = Math.sin(th)
  const tx = BX - 100 * PPC * cos
  const ty = BY - 100 * PPC * sin
  const pt = (cm) => ({ x: tx + cm * PPC * cos, y: ty + cm * PPC * sin })
  return { th, cos, sin, tx, ty, pt }
}

/* ================= 背景：教室墙面 + 木桌面 ================= */
function drawBg(ctx, W, H) {
  const hw = Math.max(370, W / 2 + 10)
  const hh = Math.max(250, H / 2 + 10)
  const g = ctx.createLinearGradient(0, -hh, 0, DESK_Y)
  g.addColorStop(0, '#F4F8FC')
  g.addColorStop(1, '#E2EBF4')
  ctx.fillStyle = g
  ctx.fillRect(-hw, -hh, hw * 2, hh + DESK_Y)
  // 墙上柔和光斑
  const rg = ctx.createRadialGradient(-110, -150, 10, -110, -150, 300)
  rg.addColorStop(0, 'rgba(255,255,255,0.75)')
  rg.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = rg
  ctx.fillRect(-hw, -hh, hw * 2, hh)
  // 桌面
  const dg = ctx.createLinearGradient(0, DESK_Y, 0, hh)
  dg.addColorStop(0, '#EAD7B7')
  dg.addColorStop(0.28, '#E0C79F')
  dg.addColorStop(1, '#C39C68')
  ctx.fillStyle = dg
  ctx.fillRect(-hw, DESK_Y, hw * 2, hh - DESK_Y)
  ctx.fillStyle = 'rgba(255,255,255,0.55)'
  ctx.fillRect(-hw, DESK_Y, hw * 2, 2)
  ctx.fillStyle = 'rgba(90,60,30,0.28)'
  ctx.fillRect(-hw, DESK_Y + 2, hw * 2, 1)
  // 木纹
  ctx.save()
  ctx.strokeStyle = 'rgba(120,85,45,0.11)'
  ctx.lineWidth = 1
  for (let i = 0; i < 8; i++) {
    const y = DESK_Y + 12 + i * 12
    ctx.beginPath()
    ctx.moveTo(-hw, y)
    for (let x = -hw; x <= hw; x += 40) ctx.lineTo(x, y + Math.sin((x + i * 60) * 0.02) * 1.6)
    ctx.stroke()
  }
  // 桌面拼板线（竖线）
  ctx.strokeStyle = 'rgba(110,75,35,0.10)'
  for (const x of [-260, -60, 140, 320]) {
    ctx.beginPath()
    ctx.moveTo(x, DESK_Y + 4)
    ctx.lineTo(x - 18, hh)
    ctx.stroke()
  }
  ctx.restore()
  // 桌面前沿（底部一点厚度）
  ctx.fillStyle = 'rgba(120,85,45,0.16)'
  ctx.fillRect(-hw, hh - 14, hw * 2, 14)
}

/* ================= 器材绘制 ================= */
function drawBlock(ctx, g, hCm) {
  const bw = 6 * PPC
  const bTop = g.ty + 3
  const bg = ctx.createLinearGradient(0, bTop, 0, BY)
  bg.addColorStop(0, '#D9A967')
  bg.addColorStop(1, '#A9773D')
  ctx.save()
  ctx.shadowColor = 'rgba(80,55,25,0.25)'
  ctx.shadowBlur = 5
  ctx.shadowOffsetY = 2
  ctx.fillStyle = bg
  rr(ctx, g.tx + 1.5, bTop, bw, Math.max(0, BY - bTop), 2)
  ctx.fill()
  ctx.restore()
  ctx.strokeStyle = 'rgba(80,50,20,0.45)'
  ctx.lineWidth = 1
  rr(ctx, g.tx + 1.5, bTop, bw, Math.max(0, BY - bTop), 2)
  ctx.stroke()
  // 木纹
  ctx.strokeStyle = 'rgba(90,55,20,0.18)'
  ctx.lineWidth = 1
  for (let i = 1; i <= 3; i++) {
    const yy = bTop + ((BY - bTop) * i) / 4
    ctx.beginPath()
    ctx.moveTo(g.tx + 3.5, yy)
    ctx.lineTo(g.tx + bw - 0.5, yy)
    ctx.stroke()
  }
  // 高度标注
  const dx = g.tx - 15
  ctx.save()
  ctx.strokeStyle = '#1565C0'
  ctx.lineWidth = 1.1
  ctx.beginPath()
  ctx.moveTo(dx, g.ty)
  ctx.lineTo(dx, BY)
  ctx.stroke()
  ctx.setLineDash([3, 2])
  ctx.beginPath()
  ctx.moveTo(dx, g.ty)
  ctx.lineTo(g.tx + 2, g.ty)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(dx, BY)
  ctx.lineTo(g.tx + 2, BY)
  ctx.stroke()
  ctx.setLineDash([])
  // 箭头
  ctx.fillStyle = '#1565C0'
  ctx.beginPath()
  ctx.moveTo(dx, g.ty)
  ctx.lineTo(dx - 3.4, g.ty + 6)
  ctx.lineTo(dx + 3.4, g.ty + 6)
  ctx.closePath()
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(dx, BY)
  ctx.lineTo(dx - 3.4, BY - 6)
  ctx.lineTo(dx + 3.4, BY - 6)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
  // h 标签（放在箭头左侧；h 较小时上下错开也不挤）
  tagC(ctx, dx - 40, (g.ty + BY) / 2, `h = ${hCm.toFixed(1)} cm`, { bg: 'rgba(227,242,253,0.96)', stroke: '#90CAF9', color: C_BLUE, fs: 9.4, h: 19 })
}

function drawCarLocal(ctx, frontX, wheelRot = 0) {
  const L = CAR_LEN
  const H = CAR_H
  const bodyH = 11.6
  const top = -H
  const bot = -H + bodyH
  ctx.save()
  ctx.translate(frontX, 0)
  ctx.fillStyle = 'rgba(62,39,35,0.16)'
  ctx.beginPath()
  ctx.ellipse(-L / 2, 1.2, L / 2 + 2, 2.2, 0, 0, Math.PI * 2)
  ctx.fill()
  const bg = ctx.createLinearGradient(0, top, 0, bot)
  bg.addColorStop(0, '#FF8A80')
  bg.addColorStop(0.45, '#E53935')
  bg.addColorStop(1, '#B71C1C')
  ctx.fillStyle = bg
  ctx.beginPath()
  ctx.moveTo(-L + 2, bot)
  ctx.lineTo(-L + 1.5, top + 2.5)
  ctx.quadraticCurveTo(-L + 2, top, -L + 6, top)
  ctx.lineTo(-22, top)
  ctx.quadraticCurveTo(-16, top, -13, top + 3.2)
  ctx.lineTo(-5.5, top + 3.2)
  ctx.quadraticCurveTo(0, top + 3.4, 0, top + 6.5)
  ctx.lineTo(0, bot - 1.5)
  ctx.quadraticCurveTo(0, bot, -2.2, bot)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = '#8E1B1B'
  ctx.lineWidth = 1
  ctx.stroke()
  // 车窗
  ctx.fillStyle = '#B3E5FC'
  ctx.beginPath()
  ctx.moveTo(-21.5, top + 1.6)
  ctx.lineTo(-15, top + 1.6)
  ctx.lineTo(-11.6, top + 5.4)
  ctx.lineTo(-21.5, top + 5.4)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = '#5C6BC0'
  ctx.lineWidth = 0.7
  ctx.stroke()
  // 高光
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'
  ctx.lineWidth = 1.1
  ctx.beginPath()
  ctx.moveTo(-L + 5, top + 6.6)
  ctx.lineTo(-14, top + 6.6)
  ctx.stroke()
  // 车灯
  ctx.fillStyle = '#FFF59D'
  rr(ctx, -2.4, top + 4.6, 2.6, 2.2, 0.6)
  ctx.fill()
  // 车轮
  for (const wx of [-8.5, -35.5]) {
    ctx.save()
    ctx.translate(wx, -WHEEL_R)
    ctx.rotate(wheelRot)
    ctx.fillStyle = '#263238'
    ctx.beginPath()
    ctx.arc(0, 0, WHEEL_R, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#90A4AE'
    ctx.beginPath()
    ctx.arc(0, 0, WHEEL_R * 0.42, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#ECEFF1'
    ctx.lineWidth = 1
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2
      ctx.beginPath()
      ctx.moveTo(Math.cos(a) * 1.6, Math.sin(a) * 1.6)
      ctx.lineTo(Math.cos(a) * (WHEEL_R - 1.4), Math.sin(a) * (WHEEL_R - 1.4))
      ctx.stroke()
    }
    ctx.restore()
  }
  ctx.restore()
}

function drawStopwatchDesk(ctx, x, y, { t = 0, active = false, hasTime = false } = {}) {
  ctx.save()
  ctx.fillStyle = 'rgba(38,50,56,0.20)'
  ctx.beginPath()
  ctx.ellipse(x + SW_W / 2, y + SW_H + 2, SW_W * 0.5, 3.2, 0, 0, Math.PI * 2)
  ctx.fill()
  const g = ctx.createLinearGradient(0, y, 0, y + SW_H)
  g.addColorStop(0, '#4F5D68')
  g.addColorStop(1, '#2B363F')
  ctx.fillStyle = g
  rr(ctx, x, y, SW_W, SW_H, 4.5)
  ctx.fill()
  ctx.strokeStyle = '#1C262D'
  ctx.lineWidth = 1
  ctx.stroke()
  // 按键
  ctx.fillStyle = '#FB8C00'
  rr(ctx, x + 5.5, y - 3, 8, 3.6, 1.3)
  ctx.fill()
  ctx.fillStyle = '#B0BEC5'
  rr(ctx, x + SW_W - 13.5, y - 3, 8, 3.6, 1.3)
  ctx.fill()
  // 屏
  ctx.fillStyle = active ? '#D7FAD3' : '#BFE3C0'
  rr(ctx, x + 3.2, y + 7.6, SW_W - 6.4, 14, 1.8)
  ctx.fill()
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  txt(ctx, hasTime || active ? formatStopwatch(t) : '--:--.--', x + SW_W / 2, y + 15, '#1B3A1B', 7.6, 'center', 800, MONO)
  txt(ctx, '电子停表', x + SW_W / 2, y + SW_H - 4, '#CFD8DC', 6, 'center', 700)
  ctx.restore()
  txt(ctx, '分度 0.01 s', x + SW_W / 2, y + SW_H + 12, '#6D4C41', 8.4, 'center', 700)
}

/** 斜面木板 + 刻度尺 + 金属片 + 小车（局部旋转坐标：+x 沿斜面向下，原点=板面顶端） */
function drawInclined(ctx, s, g, { carCm, wheelRot = 0, plateCm, annotate = false, flash = 0, tShow, swActive, swHas }) {
  const inst = s.installed
  ctx.save()
  ctx.translate(g.tx, g.ty)
  ctx.rotate(g.th)

  // 木板
  if (inst.ramp) {
    const bgr = ctx.createLinearGradient(0, 0, 0, BOARD_T)
    bgr.addColorStop(0, '#E7C592')
    bgr.addColorStop(0.55, '#D2A66C')
    bgr.addColorStop(1, '#B0804B')
    rr(ctx, 0, 0, 440, BOARD_T, 2)
    ctx.fillStyle = bgr
    ctx.fill()
    ctx.strokeStyle = 'rgba(74,48,20,0.6)'
    ctx.lineWidth = 1.1
    ctx.stroke()
    // 木纹
    ctx.strokeStyle = 'rgba(100,65,25,0.15)'
    ctx.lineWidth = 1
    for (let i = 0; i < 15; i++) {
      const xx = 10 + i * 29
      ctx.beginPath()
      ctx.moveTo(xx, 1.3)
      ctx.lineTo(xx + 17, 1.3)
      ctx.moveTo(xx + 4, BOARD_T - 1.4)
      ctx.lineTo(xx + 20, BOARD_T - 1.4)
      ctx.stroke()
    }
  }

  // 刻度尺
  if (inst.ramp && inst.ruler) {
    ctx.fillStyle = '#FFF8DC'
    rr(ctx, 0, RULER_TOP, 440, RULER_H, 1.6)
    ctx.fill()
    ctx.strokeStyle = '#B9A77A'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.strokeStyle = '#5D4A1F'
    for (let k = 0; k <= 200; k++) {
      const x = k * (PPC / 2)
      if (x > 440.01) break
      const is10 = k % 20 === 0
      const is5 = k % 10 === 0
      const is1 = k % 2 === 0
      const len = is10 ? RULER_H * 0.62 : is5 ? RULER_H * 0.5 : is1 ? RULER_H * 0.36 : RULER_H * 0.22
      ctx.lineWidth = is10 ? 1.1 : 0.6
      ctx.beginPath()
      ctx.moveTo(x, RULER_TOP + 0.5)
      ctx.lineTo(x, RULER_TOP + 0.5 + len)
      ctx.stroke()
      if (is10) {
        txt(ctx, String(k / 2), x + 1.6, RULER_TOP + RULER_H - 4.4, '#4E342E', 7.8, 'left', 700, MONO)
      }
    }
    txt(ctx, 'cm', 427, RULER_TOP + 7.5, '#6D4C41', 7.4, 'right', 800)
  }

  // 运行阶段的标注：中点线、路程括号、标签
  if (annotate) {
    // 中点辅助线
    const mx = PLATE_MID_CM * PPC
    ctx.strokeStyle = 'rgba(21,101,192,0.55)'
    ctx.lineWidth = 1.1
    ctx.setLineDash([4, 3])
    ctx.beginPath()
    ctx.moveTo(mx, -26)
    ctx.lineTo(mx, BOARD_T + 4)
    ctx.stroke()
    ctx.setLineDash([])
    const x0 = START_CM * PPC
    const x1 = plateCm * PPC
    // 路程括号
    ctx.strokeStyle = 'rgba(0,131,143,0.95)'
    ctx.lineWidth = 1.3
    ctx.setLineDash([5, 3])
    ctx.beginPath()
    ctx.moveTo(x0, -40)
    ctx.lineTo(x1, -40)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.beginPath()
    ctx.moveTo(x0, -40)
    ctx.lineTo(x0, -25)
    ctx.moveTo(x1, -40)
    ctx.lineTo(x1, -25)
    ctx.stroke()
    txt(ctx, `s = ${(plateCm - START_CM).toFixed(2)} cm`, (x0 + x1) / 2, -48, C_TEAL, 10.6, 'center', 800, MONO)
    // 顶部标签
    const atMid = Math.abs(plateCm - PLATE_MID_CM) < 0.01
    const atEnd = Math.abs(plateCm - PLATE_DEFAULT_CM) < 0.01
    txt(ctx, '起点 10.00 cm', x0 + 2, -68, C_BLUE, 9, 'center', 800)
    txt(ctx, `金属片 ${plateCm.toFixed(2)} cm${atMid ? '（中点）' : atEnd ? '（底端）' : ''}`, Math.min(x1, 392), -68, '#C62828', 9, 'center', 800)
    if (!atMid) txt(ctx, '中点 50.00 cm', mx, -86, C_BLUE, 8.4, 'center', 700)
  }

  // 金属片
  if (inst.ramp && inst.plate) {
    ctx.save()
    ctx.translate(plateCm * PPC, 0)
    ctx.shadowColor = 'rgba(38,50,56,0.25)'
    ctx.shadowBlur = 4
    const pg = ctx.createLinearGradient(-PLATE_T / 2, 0, PLATE_T / 2, 0)
    pg.addColorStop(0, '#B0BEC5')
    pg.addColorStop(0.5, '#ECEFF1')
    pg.addColorStop(1, '#78909C')
    ctx.fillStyle = pg
    rr(ctx, -PLATE_T / 2, -PLATE_H, PLATE_T, PLATE_H + 1, 0.8)
    ctx.fill()
    ctx.shadowBlur = 0
    ctx.strokeStyle = '#455A64'
    ctx.lineWidth = 0.9
    ctx.stroke()
    ctx.fillStyle = '#546E7A'
    rr(ctx, -PLATE_T / 2 - 3, -2, PLATE_T + 6, 3.4, 1)
    ctx.fill()
    ctx.restore()
  }

  // 小车
  if (inst.ramp && inst.car) {
    drawCarLocal(ctx, carCm * PPC, wheelRot)
  }
  ctx.restore()

  // 撞击闪光（全局坐标）
  if (flash > 0) {
    const p = g.pt(plateCm)
    ctx.save()
    ctx.translate(p.x, p.y - PLATE_H - 4)
    ctx.globalAlpha = flash
    ctx.fillStyle = '#FF9800'
    for (let i = 0; i < 6; i++) {
      ctx.save()
      ctx.rotate(-Math.PI * 0.9 + i * 0.36)
      ctx.beginPath()
      ctx.moveTo(8, -1.8)
      ctx.lineTo(22, 0)
      ctx.lineTo(8, 1.8)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
    }
    txt(ctx, '叮！', 22, -15, C_RED, 15, 'center', 900)
    ctx.restore()
  }

  // 桌面上的电子停表
  if (inst.ramp && inst.stopwatch) {
    drawStopwatchDesk(ctx, SW_X, SW_Y, { t: tShow, active: swActive, hasTime: swHas })
  }
}

/* ================= 顶部读数卡 ================= */
function drawReadCards(ctx, s) {
  const sCm = distanceCm(s.plateCm)
  const sM = sCm / 100
  const cur = s.cur
  const tShow = s.running ? s.tNow : s.completed && cur ? cur.tMeas : 0
  const hasTime = s.running || s.completed
  const vNow = s.completed && cur ? cur.sM / cur.tMeas : null

  // 左卡：电子停表
  card(ctx, CARD_L.x, CARD_L.y, CARD_L.w, CARD_L.h, { r: 12 })
  txt(ctx, '⏱ 电子停表', CARD_L.x + 16, CARD_L.y + 18, '#78909C', 11, 'left', 800)
  let stateTxt = '待测'
  let stateCol = '#78909C'
  if (s.phase === 'build') {
    stateTxt = '装配中'
  } else if (s.running) {
    stateTxt = '计时中…'
    stateCol = C_RED
  } else if (s.completed) {
    stateTxt = `第 ${s.trials.length} 次 · 已停表`
    stateCol = C_GREEN
  } else if (s.trials.length) {
    stateTxt = `已有 ${s.trials.length} 次记录`
    stateCol = '#546E7A'
  }
  tagC(ctx, CARD_L.x + CARD_L.w - 62, CARD_L.y + 18, stateTxt, {
    bg: s.running ? '#FFEBEE' : s.completed ? '#E8F5E9' : '#F5F7FA',
    stroke: s.running ? '#EF9A9A' : s.completed ? '#A5D6A7' : '#CFD8DC',
    color: stateCol,
    fs: 9.2,
    h: 19,
  })
  const timeStr = hasTime ? formatStopwatch(tShow) : '--:--.--'
  txt(ctx, timeStr, CARD_L.x + CARD_L.w / 2, CARD_L.y + 51, hasTime ? (s.completed ? '#B71C1C' : C_RED) : '#90A4AE', 30, 'center', 800, MONO)
  let sub = `分度值 ${STOPWATCH_RESOLUTION_S.toFixed(2)} s · 含 ±${REACTION_MAX_S.toFixed(2)} s 反应误差`
  if (s.running) sub = '停表计时中… 小车撞上金属片「叮」自动停止'
  if (s.completed && cur) {
    const off = cur.offset
    sub = `t真 = ${cur.tTrue.toFixed(3)} s · 反应误差 Δ = ${off >= 0 ? '+' : ''}${off.toFixed(3)} s · t = ${cur.tMeas.toFixed(3)} s`
  }
  txt(ctx, sub, CARD_L.x + CARD_L.w / 2, CARD_L.y + 75, '#607D8B', 9.2, 'center', 600, FONT)

  // 右卡：路程与平均速度
  card(ctx, CARD_R.x, CARD_R.y, CARD_R.w, CARD_R.h, { r: 12 })
  txt(ctx, '📏 读数与计算', CARD_R.x + 16, CARD_R.y + 18, '#78909C', 11, 'left', 800)
  txt(ctx, `s = ${s.plateCm.toFixed(2)} − 10.00 = ${sCm.toFixed(2)} cm = ${sM.toFixed(4)} m`, CARD_R.x + 16, CARD_R.y + 42, C_TEAL, 10.4, 'left', 800, MONO)
  txt(ctx, '平均速度 v = s / t', CARD_R.x + 16, CARD_R.y + 68, '#607D8B', 10.4, 'left', 700)
  let vTxt = '—'
  let vCol = '#90A4AE'
  if (s.running) {
    vTxt = '计时中…'
    vCol = '#90A4AE'
  } else if (vNow != null) {
    vTxt = `≈ ${vNow.toFixed(2)} m/s`
    vCol = C_ORANGE
  }
  txt(ctx, vTxt, CARD_R.x + CARD_R.w - 16, CARD_R.y + 68, vCol, 18, 'right', 800, MONO)
}

/* ================= 整帧绘制 ================= */
function drawScene(ctx, s, W, H, clock) {
  drawBg(ctx, W, H)
  const g = geom(s.hCm)
  const inst = s.installed
  const build = s.phase === 'build'

  if (inst.block) drawBlock(ctx, g, s.hCm)

  // 小车位置：下滑时按 s·(t/dur)² 匀加速过程，撞片后停在金属片处
  let carCm = START_CM
  let wheelRot = 0
  if (!build && inst.car) {
    const sCm = distanceCm(s.plateCm)
    if (s.running && s.cur) {
      const u = clamp01(s.tNow / s.cur.dur)
      carCm = START_CM + sCm * u * u
    } else if (s.completed) {
      carCm = s.plateCm
    }
    wheelRot = ((carCm - START_CM) * PPC) / WHEEL_R
  }
  const flash = !build && s.completed && s.cur ? Math.max(0, 1 - clamp01((s.clock - s.cur.doneWall) / 0.5)) : 0
  const tShow = s.running ? s.tNow : s.completed && s.cur ? s.cur.tMeas : 0
  drawInclined(ctx, s, g, {
    carCm, wheelRot, plateCm: s.plateCm, annotate: !build,
    flash: s.running ? 0 : flash,
    tShow, swActive: s.running, swHas: s.running || s.completed,
  })

  // 装配阶段：虚线幽灵框
  if (build) {
    const next = ORDER.find((k) => !inst[k])
    if (next) {
      const r = GHOST_RECT[next]
      drawGhost(ctx, r[0], r[1], r[2], r[3], GHOST_TXT[next], clock)
    }
    // 装配进度
    const done = ORDER.filter((k) => inst[k]).length
    tagC(ctx, 330, -232, `装配 ${done} / 6`, { bg: 'rgba(255,247,237,0.96)', stroke: '#FFCC80', color: '#E65100', fs: 9.6, h: 20 })
  }

  drawReadCards(ctx, s)

  // 运行阶段：底部小提示（第几次 / 坡度）+ 刻度尺分度说明（放在桌面左下空白处，避开垫块与刻度尺）
  if (!build) {
    const a = slopeAccel(s.hCm)
    txt(ctx, `垫高 h = ${s.hCm.toFixed(1)} cm ｜ 倾角 θ = ${rampAngleDeg(s.hCm).toFixed(1)}° ｜ 加速度 a = ${a.toFixed(2)} m/s²（μ = 0.05 示意）`, -344, 229, '#6D4C41', 9.4, 'left', 700)
    txt(ctx, `已测 ${s.trials.length} 次`, 344, 229, '#6D4C41', 9.4, 'right', 800)
    if (inst.ruler) {
      txt(ctx, `刻度尺：0～100 cm · 分度 ${RULER_DIV_CM * 10} mm（估读到 0.01 cm）· 0 刻度在斜面顶端`, -344, 191, '#8A6A3A', 9.2, 'left', 700)
    }
  } else if (inst.ruler) {
    txt(ctx, `刻度尺：0～100 cm · 分度 ${RULER_DIV_CM * 10} mm（估读到 0.01 cm）· 0 刻度在斜面顶端`, -344, 191, '#8A6A3A', 9.2, 'left', 700)
  }
}

/* ================= 记录统计与结论 ================= */
function groupFor(trials, hCm, sCm) {
  const ts = trials.filter((t) => t.hCm === hCm && Math.abs(t.sCm - sCm) < 1e-6).map((t) => t.t)
  const tm = mean(ts)
  if (tm == null) return null
  return { n: ts.length, tMean: tm, sM: sCm / 100, v: sCm / 100 / tm }
}

function buildConclusion(trials, hCm, plateCm) {
  const full = groupFor(trials, hCm, 80)
  const half = groupFor(trials, hCm, 40)
  const sCm = distanceCm(plateCm)
  if (full && half) {
    const t3 = full.tMean - half.tMean
    if (t3 > 0) {
      const v3 = 0.4 / t3
      return {
        tone: 'ok',
        text: `同一坡度（h = ${hCm.toFixed(1)} cm）：上半程 v₂ ≈ ${half.v.toFixed(2)} m/s（t̄₂ = ${half.tMean.toFixed(2)} s），全程 v₁ ≈ ${full.v.toFixed(2)} m/s（t̄₁ = ${full.tMean.toFixed(2)} s），下半程 v₃ = 0.40 m ÷ (t̄₁ − t̄₂) = 0.40 m ÷ ${t3.toFixed(2)} s ≈ ${v3.toFixed(2)} m/s —— v₃ > v₁ > v₂，小车沿斜面下滑越来越快。`,
      }
    }
  }
  if (full) {
    return {
      tone: 'guide',
      text: `全程 s = 80.00 cm：t̄ = ${full.tMean.toFixed(2)} s（${full.n} 次平均），v̄ = s / t̄ ≈ ${full.v.toFixed(2)} m/s。再把金属片拖到中点 50.00 cm（上半程 s = 40.00 cm）测几次，就能比较全程、上半程、下半程的平均速度。`,
    }
  }
  if (half) {
    return {
      tone: 'guide',
      text: `上半程 s = 40.00 cm：t̄ = ${half.tMean.toFixed(2)} s（${half.n} 次平均），v̄ = s / t̄ ≈ ${half.v.toFixed(2)} m/s。再把金属片放回底端 90.00 cm（全程 s = 80.00 cm）测几次来对比。`,
    }
  }
  return {
    tone: 'guide',
    text: `当前金属片在 ${plateCm.toFixed(2)} cm，路程 s = ${sCm.toFixed(2)} cm。提示：金属片放底端 90.00 cm 测全程（s = 80.00 cm）、放中点 50.00 cm 测上半程（s = 40.00 cm），各测 2–3 次就能得到三段平均速度并比较。`,
  }
}

/* ================= 器材小图标（器材台按钮） ================= */
function PartThumb({ kind, small }) {
  const dims = small ? { height: 20, width: 44 } : { width: '100%', height: 'auto' }
  const common = { viewBox: '0 0 96 44', style: { ...dims, display: 'block', pointerEvents: 'none' }, 'aria-hidden': true }
  if (kind === 'ramp') {
    return (
      <svg {...common}>
        <line x1="8" y1="14" x2="84" y2="34" stroke="#B88A55" strokeWidth="5" strokeLinecap="round" />
        <line x1="10" y1="19" x2="82" y2="38" stroke="#FFF8DC" strokeWidth="3" />
        <rect x="8" y="24" width="10" height="11" fill="#C68B45" />
        <line x1="8" y1="35" x2="90" y2="35" stroke="#A1887F" strokeWidth="1.4" />
      </svg>
    )
  }
  if (kind === 'block') {
    return (
      <svg {...common}>
        <rect x="30" y="14" width="36" height="22" rx="2" fill="#D9A967" stroke="#8D6E63" strokeWidth="1.5" />
        <line x1="34" y1="21" x2="62" y2="21" stroke="rgba(90,55,20,0.35)" strokeWidth="1.2" />
        <line x1="34" y1="29" x2="62" y2="29" stroke="rgba(90,55,20,0.35)" strokeWidth="1.2" />
      </svg>
    )
  }
  if (kind === 'ruler') {
    return (
      <svg {...common}>
        <rect x="6" y="15" width="84" height="14" rx="1.5" fill="#FFF8DC" stroke="#B9A77A" strokeWidth="1.4" />
        {[10, 20, 30, 40, 50, 60, 70, 80].map((x, i) => (
          <line key={x} x1={x + 2} y1="15" x2={x + 2} y2={i % 2 === 0 ? 25 : 21} stroke="#5D4A1F" strokeWidth="1.2" />
        ))}
      </svg>
    )
  }
  if (kind === 'car') {
    return (
      <svg {...common}>
        <rect x="14" y="15" width="68" height="13" rx="5" fill="#E53935" stroke="#8E1B1B" strokeWidth="1.3" />
        <rect x="24" y="11" width="34" height="8" rx="4" fill="#E53935" stroke="#8E1B1B" strokeWidth="1.2" />
        <rect x="29" y="13" width="13" height="4.4" rx="1.5" fill="#B3E5FC" />
        <rect x="45" y="13" width="10" height="4.4" rx="1.5" fill="#B3E5FC" />
        <circle cx="31" cy="30" r="6" fill="#263238" />
        <circle cx="31" cy="30" r="2.4" fill="#90A4AE" />
        <circle cx="66" cy="30" r="6" fill="#263238" />
        <circle cx="66" cy="30" r="2.4" fill="#90A4AE" />
      </svg>
    )
  }
  if (kind === 'plate') {
    return (
      <svg {...common}>
        <rect x="44" y="6" width="8" height="30" rx="2" fill="#CFD8DC" stroke="#455A64" strokeWidth="1.4" />
        <rect x="37" y="33" width="22" height="5" rx="2" fill="#546E7A" />
      </svg>
    )
  }
  // stopwatch
  return (
    <svg {...common}>
      <rect x="22" y="8" width="52" height="28" rx="7" fill="#37474F" stroke="#1C262D" strokeWidth="1.5" />
      <rect x="28" y="15" width="40" height="13" rx="2" fill="#BFE3C0" />
      <rect x="32" y="4" width="10" height="4" rx="1.5" fill="#FB8C00" />
      <rect x="56" y="4" width="10" height="4" rx="1.5" fill="#B0BEC5" />
      <text x="48" y="25" textAnchor="middle" fontSize="9" fontFamily="Consolas, monospace" fontWeight="800" fill="#1B3A1B">1.80</text>
    </svg>
  )
}

/* ============================ 组件 ============================ */
export default function NbMeasureSpeedLab() {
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
  const R_ = useRef({ W: 720, H: 480, k: 1, dpr: 1 })
  const animRef = useRef(0)
  const lastKey = useRef('')
  const S_ = useRef({
    phase: 'build',
    installed: { ramp: false, block: false, ruler: false, car: false, plate: false, stopwatch: false },
    hCm: H_DEFAULT_CM,
    plateCm: PLATE_DEFAULT_CM,
    msg: INIT_MSG,
    running: false,
    completed: false,
    tNow: 0,
    startWall: 0,
    cur: null,
    trials: [],
    clock: 0,
  })
  const [, setTick] = useState(0)
  const bump = () => setTick((x) => x + 1)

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

      if (s.phase === 'run' && s.running && s.cur) {
        const t = clock - s.startWall
        if (t >= s.cur.dur) {
          const cur = s.cur
          s.tNow = cur.dur
          s.running = false
          s.completed = true
          cur.doneWall = clock + cur.dur - t // 对齐到实际到片时刻
          const tr = {
            id: s.trials.length + 1,
            hCm: cur.hCm,
            plateCm: cur.plateCm,
            sCm: cur.sCm,
            sM: cur.sM,
            t: cur.tMeas,
            v: cur.sM / cur.tMeas,
            offset: cur.offset,
            tTrue: cur.tTrue,
          }
          s.trials.push(tr)
          const off = cur.offset
          s.msg = `叮！第 ${tr.id} 次完成：停表 t = ${cur.tMeas.toFixed(2)} s（t真 = ${cur.tTrue.toFixed(2)} s，反应误差 ${off >= 0 ? '+' : ''}${off.toFixed(3)} s）→ v = s/t = ${cur.sM.toFixed(4)} m ÷ ${cur.tMeas.toFixed(2)} s ≈ ${tr.v.toFixed(2)} m/s。可点「↺ 再测一次」重测同一路程，或换金属片位置测别的路程。`
          dingSound()
          bump()
        } else {
          s.tNow = Math.max(0, t)
        }
      }

      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const sc = R.k * (R.dpr || 1)
      ctx.setTransform(sc, 0, 0, sc, canvas.width / 2, canvas.height / 2)
      drawScene(ctx, s, R.W, R.H, clock)
      ctx.restore()

      const count = ORDER.filter((k) => s.installed[k]).length
      const key = `${s.phase}|${count}|${s.msg}|${s.hCm}|${s.plateCm.toFixed(2)}|${s.running ? 1 : 0}|${s.completed ? 1 : 0}|${s.trials.length}|${Math.floor(s.tNow * 20)}`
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
    }
  }, [])

  /* ---------------- 操作 ---------------- */
  function installPart(key) {
    const s = S_.current
    if (s.phase !== 'build' || s.installed[key]) return
    const next = ORDER.find((k) => !s.installed[k])
    if (key !== next) {
      s.msg = `「${PART_INFO[key].name}」先等等：要先装「${PART_INFO[next].name}」（第 ${ORDER.indexOf(next) + 1} 个）。顺序是 ${ORDER_TEXT}。`
      bump()
      return
    }
    unlockAudio()
    tickSound()
    s.installed[key] = true
    s.msg = INSTALL_MSG[key]
    if (!ORDER.some((k) => !s.installed[k])) {
      s.phase = 'run'
      s.msg = `${INSTALL_MSG.stopwatch} 现在点「▶ 释放小车」开始实验：小车由静止下滑，撞上金属片时停表自动停止。`
    }
    bump()
  }

  function installNext() {
    const s = S_.current
    if (s.phase !== 'build') return
    const next = ORDER.find((k) => !s.installed[k])
    if (next) installPart(next)
  }

  function rewindCar(s, msg) {
    s.running = false
    s.completed = false
    s.tNow = 0
    s.cur = null
    if (msg) s.msg = msg
  }

  function startDrive() {
    const s = S_.current
    if (s.phase !== 'run') return
    if (s.running) return
    unlockAudio()
    const sCm = distanceCm(s.plateCm)
    const sM = sCm / 100
    const tTrue = travelTime(s.hCm, sM)
    if (tTrue == null) {
      s.msg = `当前垫高 h = ${s.hCm.toFixed(1)} cm 太小：重力分力小于摩擦，小车不会启动。请把 h 调大。`
      bump()
      return
    }
    const idx = s.trials.length
    const tMeas = measuredTime(s.hCm, sM, idx)
    s.cur = {
      hCm: s.hCm, plateCm: s.plateCm, sCm, sM,
      tTrue, tMeas, dur: tMeas, offset: tMeas - tTrue, idx, doneWall: 0,
    }
    s.running = true
    s.completed = false
    s.tNow = 0
    s.startWall = performance.now() / 1000
    s.msg = `第 ${idx + 1} 次：小车从起点 10.00 cm 由静止释放（h = ${s.hCm.toFixed(1)} cm，a = ${slopeAccel(s.hCm).toFixed(2)} m/s²）→ 盯住停表 t 和车头刻度，撞上金属片 ${s.plateCm.toFixed(2)} cm「叮」一声停表。`
    bump()
  }

  function rewind() {
    const s = S_.current
    if (s.phase !== 'run') return
    if (s.running) {
      rewindCar(s, '已中止本次测量（不计入记录）：小车回到起点 10.00 cm，停表清零，可重新点「▶ 释放小车」。')
      bump()
      return
    }
    if (s.completed || s.tNow > 0) {
      rewindCar(s, '小车已回到起点 10.00 cm，停表清零；已有测量记录保留，可再点「▶ 释放小车」重测。')
      bump()
    }
  }

  function applyParam(s, msg) {
    const wasRunning = s.running
    rewindCar(s, wasRunning ? `${msg}（本次下滑已中止，不计入记录）` : msg)
    lastKey.current = ''
    bump()
  }

  function setH(v) {
    const s = S_.current
    if (s.phase !== 'run') return
    const h = Math.round(v / 0.5) * 0.5
    if (Math.abs(h - s.hCm) < 1e-6) return
    s.hCm = Math.max(H_MIN_CM, Math.min(H_MAX_CM, h))
    const a = slopeAccel(s.hCm)
    const t1 = travelTime(s.hCm, distanceCm(s.plateCm) / 100)
    applyParam(s, `垫高 h = ${s.hCm.toFixed(1)} cm（倾角 θ = ${rampAngleDeg(s.hCm).toFixed(1)}°，a = ${a.toFixed(2)} m/s²）：全程理论时间 t₁ ≈ ${t1 != null ? t1.toFixed(2) : '—'} s${s.hCm <= 5.5 ? '；h 接近 5 cm 时小车几乎不启动' : ''}。`)
  }

  function setPlate(v) {
    const s = S_.current
    if (s.phase !== 'run') return
    const p = Math.round(v / 0.5) * 0.5
    if (Math.abs(p - s.plateCm) < 1e-6) return
    s.plateCm = Math.max(PLATE_MIN_CM, Math.min(PLATE_MAX_CM, p))
    const sCm = distanceCm(s.plateCm)
    const where = Math.abs(s.plateCm - 90) < 1e-6 ? '（底端：全程）' : Math.abs(s.plateCm - 50) < 1e-6 ? '（中点：上半程）' : ''
    applyParam(s, `金属片位置 = ${s.plateCm.toFixed(2)} cm${where}：路程 s = ${s.plateCm.toFixed(2)} − 10.00 = ${sCm.toFixed(2)} cm = ${(sCm / 100).toFixed(4)} m。`)
  }

  function resetAll() {
    const s = S_.current
    s.phase = 'build'
    s.installed = { ramp: false, block: false, ruler: false, car: false, plate: false, stopwatch: false }
    s.msg = INIT_MSG
    s.hCm = H_DEFAULT_CM
    s.plateCm = PLATE_DEFAULT_CM
    s.running = false
    s.completed = false
    s.tNow = 0
    s.startWall = 0
    s.cur = null
    s.trials = []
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
    const next = ORDER.find((k) => !s.installed[k])
    if (!next) return
    if (inGhost(GHOST_RECT[next], p)) {
      installPart(next)
      return
    }
    for (const k of ORDER) {
      if (s.installed[k] || k === next) continue
      if (inGhost(GHOST_RECT[k], p)) {
        installPart(k)
        return
      }
    }
  }
  const onMove = (e) => {
    const c = canvasRef.current
    const s = S_.current
    if (!c) return
    if (s.phase !== 'build') {
      c.style.cursor = 'default'
      return
    }
    const p = toDesign(e)
    const over = ORDER.some((k) => !s.installed[k] && inGhost(GHOST_RECT[k], p))
    c.style.cursor = over ? 'pointer' : 'default'
  }

  /* ---------------- 渲染 ---------------- */
  const s = S_.current
  const inst = s.installed
  const nextPart = ORDER.find((k) => !inst[k])
  const compactSide = compact && !portrait
  const sCm = distanceCm(s.plateCm)
  const aNow = slopeAccel(s.hCm)
  const groups = s.trials.length ? groupByDistance(s.trials) : []
  const lastTrial = s.trials.length ? s.trials[s.trials.length - 1] : null
  const conclusion = buildConclusion(s.trials, s.hCm, s.plateCm)

  const statusHeading = s.phase === 'build'
    ? (!ORDER.some((k) => inst[k]) ? '🔧 先装「斜面木板」' : '🔧 装配中')
    : s.running
      ? '⏳ 小车下滑中…'
      : s.completed
        ? '✓ 本次测量完成'
        : s.trials.length
          ? '✓ 已装好 · 已有测量记录'
          : '✓ 六件器材已就绪 · 待释放小车'

  const driveLabel = s.running ? '⏳ 小车下滑中…' : s.completed ? '↺ 再测一次' : s.tNow > 0 ? '▶ 继续' : '▶ 释放小车'

  const hPct = ((s.hCm - H_MIN_CM) / (H_MAX_CM - H_MIN_CM)) * 100
  const pPct = ((s.plateCm - PLATE_MIN_CM) / (PLATE_MAX_CM - PLATE_MIN_CM)) * 100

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
            {s.phase === 'build' ? (compact ? '' : '点橙色「▶」按钮逐件装配') : (compact ? '调 h / 金属片 · 释放小车' : '调 h、金属片 · 释放小车 · 多次测量')}
          </span>
        </div>

        <div style={{ ...styles.palGrid, ...(compact ? { gap: 4 } : null) }}>
          {ORDER.map((k) => {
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
            ▶ {NEXT_BTN[nextPart || 'ramp']}
          </button>
        )}

        <div
          style={{ ...styles.buildStatus, ...(compact ? { padding: '5px 7px', fontSize: 9.5, lineHeight: 1.5, gap: 1 } : null) }}
          data-role="status"
        >
          <b style={{ color: s.phase === 'build' ? '#EF6C00' : s.running ? C_RED : s.completed ? C_GREEN : '#546E7A', fontSize: compact ? 10.5 : 11 }}>
            {statusHeading}
          </b>
          <span style={{ color: '#546E7A', lineHeight: 1.55 }}>{s.msg}</span>
        </div>

        {s.phase === 'run' && (
          <>
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>{compact ? '🔧 垫高 h' : '🔧 垫高 h（垫块高度）'}</span>
                <b style={{ ...styles.ctlVal, color: C_BLUE, fontFamily: MONO, ...(compact ? { fontSize: 10 } : null) }}>{s.hCm.toFixed(1)} cm</b>
              </div>
              <input
                type="range"
                className="res-slider"
                data-role="h"
                min={H_MIN_CM}
                max={H_MAX_CM}
                step={0.5}
                value={s.hCm}
                onChange={(e) => setH(parseFloat(e.target.value))}
                style={{ ...styles.slider, background: `linear-gradient(90deg, #1E88E5 0%, #1E88E5 ${hPct}%, #DDE5ED ${hPct}%, #DDE5ED 100%)` }}
              />
              <div style={styles.sliderScale}>
                <span>{H_MIN_CM.toFixed(1)} cm 缓</span>
                <span style={{ color: C_BLUE, fontWeight: 800 }}>θ = {rampAngleDeg(s.hCm).toFixed(1)}° · a = {aNow.toFixed(2)} m/s²</span>
                <span>{H_MAX_CM.toFixed(1)} cm 陡</span>
              </div>
            </div>

            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>{compact ? '📌 金属片位置' : '📌 金属片位置（0 刻度在斜面顶端）'}</span>
                <b style={{ ...styles.ctlVal, color: C_TEAL, fontFamily: MONO, ...(compact ? { fontSize: 10 } : null) }}>{s.plateCm.toFixed(2)} cm</b>
              </div>
              <input
                type="range"
                className="res-slider"
                data-role="plate"
                min={PLATE_MIN_CM}
                max={PLATE_MAX_CM}
                step={0.5}
                value={s.plateCm}
                onChange={(e) => setPlate(parseFloat(e.target.value))}
                style={{ ...styles.slider, background: `linear-gradient(90deg, #00897B 0%, #00897B ${pPct}%, #DDE5ED ${pPct}%, #DDE5ED 100%)` }}
              />
              <div style={styles.sliderScale}>
                <span>{PLATE_MIN_CM} cm</span>
                <span style={{ color: C_TEAL, fontWeight: 800 }}>s = {s.plateCm.toFixed(2)} − 10.00 = {sCm.toFixed(2)} cm</span>
                <span>{PLATE_MAX_CM} cm</span>
              </div>
              <div style={styles.presetRow}>
                <button
                  type="button"
                  className="res-preset"
                  data-preset="90"
                  style={{ ...styles.presetBtn, ...(Math.abs(s.plateCm - PLATE_DEFAULT_CM) < 1e-6 ? styles.presetOn : null) }}
                  onClick={() => setPlate(PLATE_DEFAULT_CM)}
                >
                  底端 90.00 cm（全程 s = 80.00 cm）
                </button>
                <button
                  type="button"
                  className="res-preset"
                  data-preset="50"
                  style={{ ...styles.presetBtn, ...(Math.abs(s.plateCm - PLATE_MID_CM) < 1e-6 ? styles.presetOn : null) }}
                  onClick={() => setPlate(PLATE_MID_CM)}
                >
                  中点 50.00 cm（上半程 s = 40.00 cm）
                </button>
              </div>
              <div style={{ fontSize: compact ? 8.2 : 8.8, color: aNow <= 0.02 ? C_RED : '#90A4AE', lineHeight: 1.4 }}>
                {aNow > 0.02
                  ? `h ≤ ${slideThresholdCm().toFixed(1)} cm 时 a ≤ 0 小车不动，滑块下限取 ${H_MIN_CM.toFixed(1)} cm`
                  : `⚠ h = ${s.hCm.toFixed(1)} cm 时 a = ${aNow.toFixed(3)} m/s² ≤ 0：小车几乎不启动`}
              </div>
            </div>

            <div style={styles.btnRow}>
              <button
                type="button"
                className="res-primary res-drive"
                data-act="drive"
                style={{
                  ...styles.driveBtn,
                  ...(s.running ? styles.driveBtnBusy : null),
                  ...(compact ? { padding: '6px 4px', fontSize: 10.8 } : null),
                }}
                disabled={s.running}
                onClick={startDrive}
              >
                {driveLabel}
              </button>
              <button
                type="button"
                className="res-rewind"
                data-act="rewind"
                style={{ ...styles.rewindBtn, ...((!s.running && !s.completed) ? styles.busy : null), ...(compact ? { padding: '6px 4px', fontSize: 10.2 } : null) }}
                disabled={!s.running && !s.completed}
                onClick={rewind}
              >
                ↺ 回起点
              </button>
            </div>

            <div style={styles.readRow}>
              {[
                {
                  label: '停表 t',
                  value: (s.running || s.completed) && s.cur ? `${(s.running ? s.tNow : s.cur.tMeas).toFixed(2)} s` : '—',
                  color: s.completed ? C_RED : '#546E7A',
                },
                { label: '路程 s', value: `${sCm.toFixed(2)} cm`, color: C_TEAL },
                {
                  label: '平均速度 v',
                  value: s.completed && s.cur ? `≈ ${(s.cur.sM / s.cur.tMeas).toFixed(2)} m/s` : s.running ? '计时中…' : '—',
                  color: C_ORANGE,
                },
              ].map((c) => (
                <div key={c.label} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8.5 } : null) }}>
                  <span>{c.label}</span>
                  <b style={{ color: c.color, fontSize: compact ? 10 : 12 }}>{c.value}</b>
                </div>
              ))}
            </div>

            {s.trials.length > 0 && (
              <div style={styles.records} data-role="records">
                <div style={styles.recTitle}>📋 测量记录（共 {s.trials.length} 次，按路程分组求平均）</div>
                {groups.map((g) => (
                  <div key={g.sCm.toFixed(2)} style={styles.recRow}>
                    <span style={{ color: C_TEAL, fontWeight: 800 }}>s = {g.sCm.toFixed(2)} cm</span>
                    <span>
                      {g.n} 次 · t̄ = {g.tMean.toFixed(3)} s → <b style={{ color: C_ORANGE }}>v̄ = s/t̄ ≈ {g.v.toFixed(2)} m/s</b>
                    </span>
                  </div>
                ))}
                {lastTrial && (
                  <div style={styles.recLast}>
                    最近一次：h = {lastTrial.hCm.toFixed(1)} cm，s = {lastTrial.sCm.toFixed(2)} cm，t = {lastTrial.t.toFixed(2)} s（t真 = {lastTrial.tTrue.toFixed(2)} s，误差 {lastTrial.offset >= 0 ? '+' : ''}{lastTrial.offset.toFixed(3)} s）→ v = {lastTrial.v.toFixed(2)} m/s
                  </div>
                )}
              </div>
            )}

            <div
              style={{
                ...styles.conclusion,
                ...(conclusion.tone === 'ok' ? null : { background: '#F8FAFC', borderColor: '#DDE5ED', color: '#546E7A' }),
                ...(compact ? { fontSize: 9.2, padding: '4px 6px' } : null),
              }}
              data-role="conclusion"
            >
              <b style={{ color: conclusion.tone === 'ok' ? C_GREEN : '#EF6C00' }}>{conclusion.tone === 'ok' ? '结论：' : '提示：'}</b>
              {conclusion.text}
            </div>

            {!compact && (
              <div style={styles.tipBox}>
                💡 <b>口径</b>：斜面长木板 100 cm（1.0000 m），刻度尺分度 1 mm（读数 0.01 cm），车头起点刻度 10.00 cm；s = 金属片刻度 − 10.00 cm。停表读数 t = 真实下滑时间 + ±0.05 s 固定序列反应误差（多次测量取平均可减小误差）。教学简化模型 a = g(sinθ − μcosθ)，g = 9.8 m/s²，μ = 0.05（等效阻力示意值）。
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
  wrap: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#F8FAFC' },
  wrapStack: { flexDirection: 'column' },
  pane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },
  paneStack: { flex: '0 0 auto', height: '42vh', minHeight: 240 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvas: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 12, background: '#F4F8FC', touchAction: 'manipulation', cursor: 'default' },
  bench: {
    width: 276,
    flex: '0 0 276px',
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
    width: 214,
    flex: '0 0 214px',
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
    boxShadow: '0 2px 6px rgba(0,0,0,0.18)',
  },
  palName: { textAlign: 'center', whiteSpace: 'nowrap' },
  startBtn: {
    width: '100%', border: '2px solid #E65100', background: 'linear-gradient(180deg, #FFB74D, #FB8C00)',
    color: '#fff', borderRadius: 10, padding: '10px 6px', fontSize: 13, fontWeight: 900,
    cursor: 'pointer', fontFamily: 'inherit', boxShadow: '0 4px 14px rgba(251,140,0,0.45)', flexShrink: 0,
    textShadow: '0 1px 2px rgba(120,50,0,0.35)',
  },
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
  presetRow: { display: 'flex', flexDirection: 'column', gap: 3 },
  presetBtn: {
    width: '100%', border: '1px solid #CFD8DC', background: '#fff', color: '#546E7A', borderRadius: 6,
    padding: '4px 5px', fontSize: 9.4, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left',
  },
  presetOn: { border: '1px solid #00897B', background: '#E0F2F1', color: '#00695C' },
  btnRow: { display: 'flex', gap: 5 },
  driveBtn: {
    flex: '1.3 1 0', borderWidth: 1.5, borderStyle: 'solid', borderColor: '#FB8C00', background: '#FFF3E0', color: '#E65100',
    borderRadius: 8, padding: '8px 4px', fontSize: 12, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  },
  driveBtnBusy: { borderColor: '#C62828', background: '#FFEBEE', color: '#C62828', opacity: 0.85, cursor: 'default' },
  rewindBtn: {
    flex: '1 1 0', borderWidth: 1.5, borderStyle: 'solid', borderColor: '#546E7A', background: '#ECEFF1', color: '#455A64',
    borderRadius: 8, padding: '8px 4px', fontSize: 11, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  },
  busy: { opacity: 0.5, cursor: 'default' },
  readRow: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 },
  readCard: { display: 'flex', flexDirection: 'column', gap: 2, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '4px 6px', fontSize: 9.5, color: '#78909C', minWidth: 0 },
  records: {
    display: 'flex', flexDirection: 'column', gap: 3, background: '#F8FAFC', border: '1px solid #E3EAF2',
    borderRadius: 8, padding: '5px 7px', fontSize: 9.6, color: '#455A64', lineHeight: 1.5,
  },
  recTitle: { fontWeight: 800, color: '#37474F', fontSize: 10 },
  recRow: { display: 'flex', flexDirection: 'column', gap: 0, borderTop: '1px dashed #E0E7EE', paddingTop: 2 },
  recLast: { color: '#78909C', fontSize: 8.8, borderTop: '1px dashed #E0E7EE', paddingTop: 3 },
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