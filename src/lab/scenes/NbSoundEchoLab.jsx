import { useEffect, useRef, useState } from 'react'
import { useCompactUI } from '../utils/compactUI'
import { chip } from './brownianRig'
import { drawNbBackdrop } from './nbOpticsRealKit'
import {
  V_AIR, ultrasonicMeasure, cmToM, fmtMs,
  MEASURE_RANGE,
} from './soundEchoModel'

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
import { createEchoTone } from './echoTone'

/**
 * NbSoundEchoLab — 「回声与声测距」Tab2 自己动手 · 写实实验台（720×480 设计画布，1 cm = 10 px，全程 1:1）
 *
 * 器材（按实物尺寸折算，桌面 y = 150）：
 *   - 刻度尺：长 600 mm = 60 cm（x −285 … +315，0 点在超声模块发射面），每 1 cm 一小格、每 10 cm 一大格
 *   - 超声波测距模块 HC-SR04：电路板约 45×20 mm（x −332..−287，y 60..80），两只 Ø16 mm 压电换能器
 *     （T 发射 / R 接收，中心 y = 70），下方 4 根引脚，亚克力小支架立在桌面
 *   - 挡板：约 100×120 mm、厚 15 mm（x = faceX−15..faceX，y 30..150，faceX = −285 + 10·d），
 *     可沿刻度尺在 10~50 cm 间拖动；可换「软海绵」（松软多孔，吸收超声波，回波太弱）
 *   - 示波器（左上卡片）：Trig 触发脉冲 + Echo 高电平脉宽；Echo 高电平持续时间 = 超声波往返时间 Δt
 *
 * 流程：① 装配 刻度尺 → 超声测距模块 → 挡板 → 示波器（乱序提示）
 *       ② 点「▶ 开始测距」：模块发射超声波 → 遇挡板反射 → 接收回波（慢放示意）
 *          示波器显示 Echo 脉宽 Δt，右上卡片按 s = v·Δt/2 算出距离，并与刻度尺读数对照
 *       ③ 拖动挡板或拖右侧滑块改变距离（10~50 cm），逐点记录；换成软海绵看回波消失
 *       ④ 记录 ≥3 个不同位置后给出结论
 *
 * 口径：soundEchoModel.js；音效：echoTone.js（超声人耳听不到，界面“嘀”声为提示音）。
 */

const DESIGN_W = 720
const DESIGN_H = 480
const FONT = '"PingFang SC","Microsoft YaHei",system-ui"'
const MONO = '"Consolas","Courier New",monospace'
const DESK_Y = 150
const PX_PER_CM = 10
const FX = -285 // 模块发射面 x（刻度尺 0 点）
const WAVE_Y = 70
const CYCle_MS = 1600 // 一次测距动画时长（毫秒）

/* 器材几何 */
const PCB = { x0: -332, x1: -287, y0: 60, y1: 80 }
const TRANS = [{ x: -322, y: 70 }, { x: -298, y: 70 }]
const BOARD = { thick: 15, top: 30, bottom: DESK_Y, h: 120 }

const ORDER = ['rail', 'module', 'board', 'screen']
const PART_INFO = {
  rail: { name: '刻度尺', tip: '长 60 cm，0 点对准模块发射面；每小格 1 cm' },
  module: { name: '超声模块', tip: 'HC-SR04：约 45×20 mm，两只 Ø16 mm 换能器（T 发射、R 接收）' },
  board: { name: '挡板', tip: '约 10×12 cm、厚 15 mm，立在刻度尺上，可左右移动改变距离 s' },
  screen: { name: '示波器', tip: '看 Trig 触发脉冲与 Echo 回波脉宽，Echo 高电平时间 = 往返时间 Δt' },
}
const INIT_MSG = '先把「刻度尺」铺到桌面（第 1 个器材）。顺序：刻度尺 → 超声测距模块 → 挡板 → 示波器。'

const SRC_NAME = { wood: '木板（坚硬光滑）', sponge: '海绵（松软多孔）' }

/* ===== 通用小工具 ===== */
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

function txt(ctx, text, x, y, color, fs = 10, align = 'left', weight = 700, font = FONT) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${font}`
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.fillStyle = color
  ctx.fillText(text, x, y + 0.5)
  ctx.restore()
}

function tag(ctx, x, y, text, {
  bg = 'rgba(20,32,40,0.85)', stroke = 'rgba(120,160,185,0.5)', color = '#CFD8DC', fs = 10, h = 21, padX = 9,
} = {}) {
  ctx.save()
  ctx.font = `700 ${fs}px ${FONT}`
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
  const { fs = 10, padX = 9 } = opts
  ctx.save()
  ctx.font = `700 ${fs}px ${FONT}`
  const w = ctx.measureText(text).width + padX * 2
  ctx.restore()
  return tag(ctx, rightX - w, y, text, opts)
}

function drawGhostBox(ctx, x, y, w, h, text, clock) {
  const a = 0.45 + 0.3 * Math.abs(Math.sin(clock * 3.2))
  ctx.save()
  ctx.setLineDash([6, 5])
  ctx.strokeStyle = `rgba(255,196,110,${a.toFixed(3)})`
  ctx.fillStyle = 'rgba(255,196,110,0.06)'
  ctx.lineWidth = 2
  rr(ctx, x - w / 2, y - h / 2, w, h, 8)
  ctx.fill()
  ctx.stroke()
  ctx.setLineDash([])
  ctx.font = `800 11px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = `rgba(255,214,150,${a.toFixed(3)})`
  ctx.fillText(text, x, y)
  ctx.restore()
}

function drawBackdrop(ctx, W, H) {
  const lx = -Math.max(360, W / 2 + 10)
  const rx = Math.max(360, W / 2 + 10)
  const top = -Math.max(240, H / 2 + 10)
  const bot = Math.max(240, H / 2 + 10)
  const wall = ctx.createLinearGradient(0, top, 0, DESK_Y + 2)
  wall.addColorStop(0, '#2B343C')
  wall.addColorStop(1, '#1A2127')
  ctx.fillStyle = wall
  ctx.fillRect(lx, top, rx - lx, DESK_Y + 2 - top)
  const desk = ctx.createLinearGradient(0, DESK_Y + 2, 0, bot)
  desk.addColorStop(0, '#232C33')
  desk.addColorStop(1, '#10151A')
  ctx.fillStyle = desk
  ctx.fillRect(lx, DESK_Y + 2, rx - lx, bot - DESK_Y - 2)
  ctx.beginPath()
  ctx.moveTo(lx, DESK_Y + 2)
  ctx.lineTo(rx, DESK_Y + 2)
  ctx.strokeStyle = 'rgba(150,190,215,0.35)'
  ctx.lineWidth = 2
  ctx.stroke()
}

/* ================= 器材绘制 ================= */

/** 刻度尺：60 cm 钢尺（x −285..315，y 147..156） */
function drawRail(ctx) {
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.4)'
  rr(ctx, FX - 2, 156, 604, 4, 2)
  ctx.fill()
  rr(ctx, FX, 147, 600, 9, 1.5)
  const g = ctx.createLinearGradient(0, 147, 0, 156)
  g.addColorStop(0, '#F2F5F7')
  g.addColorStop(0.45, '#CBD5DA')
  g.addColorStop(1, '#8696A0')
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#33424C'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.restore()
  /* 刻度线（顶边向下） */
  for (let cm = 0; cm <= 60; cm++) {
    const x = FX + cm * PX_PER_CM
    const len = cm % 10 === 0 ? 6 : cm % 5 === 0 ? 4.4 : 2.8
    ctx.beginPath()
    ctx.moveTo(x, 147)
    ctx.lineTo(x, 147 + len)
    ctx.strokeStyle = cm % 10 === 0 ? '#1B262E' : 'rgba(27,38,46,0.72)'
    ctx.lineWidth = cm % 10 === 0 ? 1.1 : 0.7
    ctx.stroke()
  }
  /* 大格数字 */
  for (let cm = 0; cm <= 60; cm += 10) {
    const x = FX + cm * PX_PER_CM
    txt(ctx, cm === 60 ? '60 cm' : String(cm), cm === 60 ? x - 6 : x, 165, '#90A4AE', 6.8, cm === 60 ? 'right' : 'center', 700, MONO)
  }
}

/** 超声测距模块 HC-SR04（45×20 mm 电路板，两只 Ø16 mm 换能器） */
function drawModule(ctx) {
  ctx.save()
  /* 投影 */
  ctx.fillStyle = 'rgba(0,0,0,0.4)'
  ctx.beginPath()
  ctx.ellipse(-310, DESK_Y, 26, 4.5, 0, 0, Math.PI * 2)
  ctx.fill()
  /* 亚克力支架：底座 + 立柱 */
  rr(ctx, -326, 143, 32, 7, 2)
  ctx.fillStyle = '#3A4650'
  ctx.fill()
  ctx.strokeStyle = '#12181C'
  ctx.lineWidth = 1.1
  ctx.stroke()
  rr(ctx, -314.5, 80, 9, 64, 1.5)
  const pg = ctx.createLinearGradient(-314.5, 0, -305.5, 0)
  pg.addColorStop(0, '#8FA6B4')
  pg.addColorStop(0.5, '#5D7382')
  pg.addColorStop(1, '#3D4E5A')
  ctx.fillStyle = pg
  ctx.fill()
  ctx.strokeStyle = '#131A1F'
  ctx.lineWidth = 1.1
  ctx.stroke()

  /* 4 根引脚（VCC / Trig / Echo / GND） */
  for (let i = 0; i < 4; i++) {
    const px = -316 + i * 4.6
    ctx.beginPath()
    ctx.moveTo(px, PCB.y1)
    ctx.lineTo(px, PCB.y1 + 7)
    ctx.strokeStyle = '#C9A227'
    ctx.lineWidth = 1.4
    ctx.stroke()
  }

  /* PCB 电路板 45×20 mm */
  rr(ctx, PCB.x0, PCB.y0, PCB.x1 - PCB.x0, PCB.y1 - PCB.y0, 2.5)
  const bg = ctx.createLinearGradient(PCB.x0, PCB.y0, PCB.x1, PCB.y1)
  bg.addColorStop(0, '#1F5E9C')
  bg.addColorStop(1, '#123A63')
  ctx.fillStyle = bg
  ctx.fill()
  ctx.strokeStyle = '#0A1E33'
  ctx.lineWidth = 1.4
  ctx.stroke()
  /* 四角安装孔 */
  for (const [hx, hy] of [[PCB.x0 + 3.4, PCB.y0 + 3.4], [PCB.x1 - 3.4, PCB.y0 + 3.4], [PCB.x0 + 3.4, PCB.y1 - 3.4], [PCB.x1 - 3.4, PCB.y1 - 3.4]]) {
    ctx.beginPath()
    ctx.arc(hx, hy, 1.2, 0, Math.PI * 2)
    ctx.fillStyle = '#0B1622'
    ctx.fill()
    ctx.strokeStyle = 'rgba(210,225,235,0.55)'
    ctx.lineWidth = 0.6
    ctx.stroke()
  }
  txt(ctx, 'HC-SR04', -309.5, 67.6, 'rgba(230,240,250,0.82)', 5.2, 'center', 800, MONO)

  /* 两只 Ø16 mm（r = 8 px）压电换能器 */
  TRANS.forEach((t, i) => {
    /* 金属外圈 */
    ctx.beginPath()
    ctx.arc(t.x, t.y, 8, 0, Math.PI * 2)
    const mg = ctx.createLinearGradient(t.x - 8, t.y - 8, t.x + 8, t.y + 8)
    mg.addColorStop(0, '#F1F4F6')
    mg.addColorStop(0.5, '#AEB9C0')
    mg.addColorStop(1, '#5F6C75')
    ctx.fillStyle = mg
    ctx.fill()
    ctx.strokeStyle = '#0A1622'
    ctx.lineWidth = 1.2
    ctx.stroke()
    /* 网罩 */
    ctx.beginPath()
    ctx.arc(t.x, t.y, 5.6, 0, Math.PI * 2)
    ctx.fillStyle = '#2B343B'
    ctx.fill()
    ctx.strokeStyle = 'rgba(230,238,244,0.5)'
    ctx.lineWidth = 0.7
    ctx.stroke()
    for (let k = 0; k < 3; k++) {
      ctx.beginPath()
      ctx.arc(t.x, t.y, 1.8 + k * 1.5, 0, Math.PI * 2)
      ctx.strokeStyle = 'rgba(200,212,220,0.4)'
      ctx.lineWidth = 0.6
      ctx.stroke()
    }
    txt(ctx, i === 0 ? 'T' : 'R', t.x, t.y + 13.4, i === 0 ? '#FFD54F' : '#7CFFB2', 6.4, 'center', 800, MONO)
  })
  ctx.restore()
}

/** 挡板（木板 / 软海绵）：面 x = xb，厚 15 mm，高 12 cm（y 30..150），带托脚 */
function drawBoard(ctx, d, mat) {
  const xb = FX + d * PX_PER_CM
  const x0 = xb - BOARD.thick
  const y0 = BOARD.top
  ctx.save()
  /* 投影 */
  ctx.fillStyle = 'rgba(0,0,0,0.42)'
  ctx.beginPath()
  ctx.ellipse(xb - BOARD.thick / 2, DESK_Y, 18, 4.5, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  /* 底托（铝托脚，压在刻度尺上） */
  rr(ctx, xb - 21, 143, 26, 7, 2)
  ctx.fillStyle = '#4B5A66'
  ctx.fill()
  ctx.strokeStyle = '#10161B'
  ctx.lineWidth = 1.1
  ctx.stroke()

  if (mat === 'wood') {
    /* 木板：15×120 mm */
    rr(ctx, x0, y0, BOARD.thick, BOARD.h, 1.5)
    const g = ctx.createLinearGradient(x0, 0, xb, 0)
    g.addColorStop(0, '#B98A55')
    g.addColorStop(0.45, '#D2A56C')
    g.addColorStop(1, '#916538')
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = '#3D2610'
    ctx.lineWidth = 1.5
    ctx.stroke()
    /* 木纹 */
    ctx.save()
    rr(ctx, x0, y0, BOARD.thick, BOARD.h, 1.5)
    ctx.clip()
    ctx.strokeStyle = 'rgba(90,55,22,0.42)'
    ctx.lineWidth = 0.9
    for (let k = 0; k < 9; k++) {
      const yy = y0 + 8 + k * 13
      ctx.beginPath()
      ctx.moveTo(x0 + 1, yy)
      ctx.bezierCurveTo(x0 + 5, yy - 2, x0 + 9, yy + 2, xb - 1, yy)
      ctx.stroke()
    }
    ctx.restore()
    /* 受声面高光（面向模块的左边缘） */
    ctx.beginPath()
    ctx.moveTo(x0 + 1.6, y0 + 3)
    ctx.lineTo(x0 + 1.6, y0 + BOARD.h - 2)
    ctx.strokeStyle = 'rgba(255,236,205,0.55)'
    ctx.lineWidth = 1.4
    ctx.stroke()
  } else {
    /* 软海绵（松软多孔）：同尺寸厚 15 mm，米黄孔洞 */
    rr(ctx, x0, y0, BOARD.thick, BOARD.h, 3)
    const g = ctx.createLinearGradient(x0, 0, xb, 0)
    g.addColorStop(0, '#F0E0AC')
    g.addColorStop(0.5, '#E2CD8E')
    g.addColorStop(1, '#BFA765')
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = '#6B5A2A'
    ctx.lineWidth = 1.5
    ctx.stroke()
    /* 孔隙（固定分布） */
    for (let i = 0; i < 46; i++) {
      const px = x0 + 2 + ((i * 7) % 11)
      const py = y0 + 4 + ((i * 53) % (BOARD.h - 8))
      ctx.beginPath()
      ctx.arc(px, py, 0.7 + (i % 3) * 0.35, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(120,95,40,0.5)'
      ctx.fill()
    }
    /* 波浪边（海绵的柔软感） */
    ctx.beginPath()
    ctx.moveTo(x0, y0 + 3)
    ctx.lineTo(x0, y0 + BOARD.h - 3)
    ctx.strokeStyle = 'rgba(255,248,220,0.6)'
    ctx.lineWidth = 1.4
    ctx.setLineDash([3, 3])
    ctx.stroke()
    ctx.setLineDash([])
  }
}

/** 示波器卡片（左上）：Trig 触发 + Echo 高电平脉宽 */
function drawScope(ctx, s) {
  const res = s.res
  const ok = !!(res && res.ok)
  rr(ctx, -344, -160, 324, 104, 9)
  ctx.fillStyle = 'rgba(8,14,18,0.8)'
  ctx.fill()
  ctx.strokeStyle = ok ? 'rgba(255,213,79,0.55)' : 'rgba(120,160,185,0.35)'
  ctx.lineWidth = 1.2
  ctx.stroke()
  txt(ctx, '📟 示波器（Trig 触发 / Echo 回波脉宽）', -334, -147, '#90A4AE', 8.2, 'left', 700)
  txt(ctx, ok ? `Δt = ${fmtMs(res.dtMs)}` : 'Δt = —', -30, -147, ok ? '#FFD54F' : '#607D8B', 8.6, 'right', 800, MONO)

  /* 屏幕 */
  const sx0 = -334
  const sy0 = -136
  const sw = 304
  const sh = 62
  rr(ctx, sx0, sy0, sw, sh, 4)
  ctx.fillStyle = '#08130F'
  ctx.fill()
  ctx.strokeStyle = 'rgba(110,220,160,0.4)'
  ctx.lineWidth = 1
  ctx.stroke()
  /* 网格：10 列 × 3 行 */
  ctx.save()
  rr(ctx, sx0, sy0, sw, sh, 4)
  ctx.clip()
  ctx.strokeStyle = 'rgba(110,220,160,0.16)'
  ctx.lineWidth = 0.8
  for (let i = 1; i < 10; i++) {
    const xx = sx0 + (sw * i) / 10
    ctx.beginPath()
    ctx.moveTo(xx, sy0)
    ctx.lineTo(xx, sy0 + sh)
    ctx.stroke()
  }
  for (let j = 1; j < 3; j++) {
    const yy = sy0 + (sh * j) / 3
    ctx.beginPath()
    ctx.moveTo(sx0, yy)
    ctx.lineTo(sx0 + sw, yy)
    ctx.stroke()
  }
  ctx.restore()

  const TSPAN = 5.0 // 5 ms 满屏，0.5 ms/格
  const tx = ms => sx0 + 6 + (clamp(ms, 0, TSPAN) / TSPAN) * (sw - 12)
  const trigBase = -117
  const trigHigh = -128
  const echoBase = -87
  const echoHigh = -103

  /* Trig 通道（绿）：触发脉冲在 0.25 ms 处 */
  ctx.save()
  ctx.strokeStyle = '#7CFFB2'
  ctx.lineWidth = 1.8
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(sx0 + 2, trigBase)
  ctx.lineTo(tx(0.25), trigBase)
  ctx.lineTo(tx(0.25), trigHigh)
  ctx.lineTo(tx(0.32), trigHigh)
  ctx.lineTo(tx(0.32), trigBase)
  ctx.lineTo(sx0 + sw - 2, trigBase)
  ctx.stroke()
  ctx.restore()
  txt(ctx, 'Trig', sx0 + sw - 4, trigBase - 5.5, 'rgba(124,255,178,0.85)', 6.6, 'right', 800, MONO)

  /* Echo 通道（黄）：高电平从 0.32 ms 持续 Δt */
  const echoRise = 0.32
  ctx.save()
  if (ok) {
    const dt = res.dtMs
    const x1 = tx(echoRise)
    const x2 = tx(echoRise + dt)
    /* 高电平下填充 */
    ctx.fillStyle = 'rgba(255,213,79,0.16)'
    ctx.fillRect(x1, echoHigh, x2 - x1, echoBase - echoHigh)
    ctx.strokeStyle = '#FFD54F'
    ctx.lineWidth = 1.8
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(sx0 + 2, echoBase)
    ctx.lineTo(x1, echoBase)
    ctx.lineTo(x1, echoHigh)
    ctx.lineTo(x2, echoHigh)
    ctx.lineTo(x2, echoBase)
    ctx.lineTo(sx0 + sw - 2, echoBase)
    ctx.stroke()
    /* Δt 标注 */
    const yb = echoHigh - 5
    if (x2 - x1 > 12) {
      ctx.strokeStyle = '#FFD54F'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(x1, yb)
      ctx.lineTo(x2, yb)
      ctx.moveTo(x1, yb - 3)
      ctx.lineTo(x1, yb + 3)
      ctx.moveTo(x2, yb - 3)
      ctx.lineTo(x2, yb + 3)
      ctx.stroke()
      if (x2 - x1 > 26) txt(ctx, 'Δt', (x1 + x2) / 2, yb - 6, '#FFD54F', 6.8, 'center', 800, MONO)
    }
  } else {
    ctx.strokeStyle = 'rgba(255,213,79,0.75)'
    ctx.lineWidth = 1.8
    ctx.beginPath()
    ctx.moveTo(sx0 + 2, echoBase)
    ctx.lineTo(sx0 + sw - 2, echoBase)
    ctx.stroke()
    if (res && !res.ok) {
      /* 软海绵：仅有微弱衰减纹，无回波脉冲 */
      ctx.strokeStyle = 'rgba(255,138,101,0.7)'
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.arc(tx(1.2), echoBase - 2, 5, Math.PI * 1.15, Math.PI * 1.85)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(tx(1.2), echoBase - 2, 9, Math.PI * 1.2, Math.PI * 1.8)
      ctx.strokeStyle = 'rgba(255,138,101,0.4)'
      ctx.stroke()
      txt(ctx, '回波太弱，接收不到', tx(1.5), echoHigh + 2, '#FF8A65', 8, 'left', 800)
    } else if (s.phase === 'run' && s.on && s.cycle) {
      txt(ctx, '正在发射超声波…', tx(1.6), echoHigh + 2, 'rgba(255,213,79,0.7)', 8, 'left', 700)
    } else {
      txt(ctx, '点「▶ 开始测距」后显示回波脉宽', tx(0.8), echoHigh + 2, 'rgba(144,164,174,0.75)', 7.6, 'left', 700)
    }
  }
  txt(ctx, 'Echo', sx0 + sw - 4, echoBase - 5.5, 'rgba(255,213,79,0.85)', 6.6, 'right', 800, MONO)
  ctx.restore()
  /* 时间轴刻度说明 */
  txt(ctx, '0', tx(0), sy0 + sh - 6, 'rgba(144,164,174,0.8)', 6.2, 'center', 700, MONO)
  txt(ctx, '2.5 ms', tx(2.5), sy0 + sh - 6, 'rgba(144,164,174,0.8)', 6.2, 'center', 700, MONO)
  txt(ctx, '5.0 ms', sx0 + sw - 4, sy0 + sh - 6, 'rgba(144,164,174,0.8)', 6.2, 'right', 700, MONO)

  /* 卡底说明 */
  txt(ctx, 'Echo 高电平持续时间 = 超声波往返时间 Δt（0.5 ms/格）', -182, -63, '#78909C', 7.1, 'center', 600)
}

/** 回声测距计算卡片（右上） */
function drawCalc(ctx, s) {
  const res = s.res
  const d = s.d
  rr(ctx, 0, -160, 344, 104, 9)
  ctx.fillStyle = 'rgba(14,24,30,0.78)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,160,185,0.35)'
  ctx.lineWidth = 1.2
  ctx.stroke()
  txt(ctx, '🧮 回声测距计算', 12, -147, '#90A4AE', 8.4, 'left', 700)
  txt(ctx, `v = ${V_AIR} m/s（15 ℃ 空气）`, 334, -147, '#FFD54F', 8.2, 'right', 700, FONT)

  if (res && res.ok) {
    const dm = cmToM(res.d)
    const dt = res.dtMs / 1000
    const round = 2 * dm
    txt(ctx, `① 往返路程 s′ = v·Δt = ${V_AIR} × ${dt.toFixed(5)} s ≈ ${round.toFixed(2)} m`, 12, -128, '#CFD8DC', 8.8, 'left', 700)
    txt(ctx, `② 到挡板距离 s = s′ ÷ 2 = ${round.toFixed(2)} ÷ 2 = ${dm.toFixed(2)} m`, 12, -109, '#CFD8DC', 9.1, 'left', 700)
    txt(ctx, '测得距离 s =', 12, -86, '#90A4AE', 9.2, 'left', 700)
    txt(ctx, `${dm.toFixed(2)} m`, 72, -86, '#69F0AE', 14.5, 'left', 800, MONO)
    txt(ctx, `（${res.d} cm）`, 152, -84, '#69F0AE', 9.6, 'left', 800, MONO)
    txt(ctx, `刻度尺 ${res.d}.0 cm ✓`, 334, -85, '#90A4AE', 8.0, 'right', 700)
    txt(ctx, '公式：s = v·Δt / 2　（Δt 为 Echo 高电平时间，即往返时间）', 12, -67, '#78909C', 7.6, 'left', 600)
  } else if (res && !res.ok) {
    txt(ctx, '① 海绵松软多孔，吸收超声波', 12, -128, '#FFCCBC', 9.2, 'left', 700)
    txt(ctx, '② 回波太弱，模块收不到 Echo 脉冲', 12, -109, '#FFCCBC', 9.2, 'left', 700)
    txt(ctx, '测得距离 s =', 12, -86, '#90A4AE', 9.2, 'left', 700)
    txt(ctx, '— —', 72, -86, '#FF8A65', 14.5, 'left', 800, MONO)
    txt(ctx, '海绵吸声 · 无回波', 334, -85, '#FFCCBC', 8.2, 'right', 700)
    txt(ctx, '坚硬光滑的表面反射强（回波明显），松软多孔的材料吸声', 12, -67, '#78909C', 7.6, 'left', 600)
  } else {
    txt(ctx, '① 往返路程 s′ = v · Δt = ?', 12, -128, '#78909C', 9.2, 'left', 700)
    txt(ctx, '② 到挡板距离 s = s′ ÷ 2 = ?', 12, -109, '#78909C', 9.2, 'left', 700)
    txt(ctx, '测得距离 s =', 12, -86, '#90A4AE', 9.2, 'left', 700)
    txt(ctx, '— —', 72, -86, '#607D8B', 14.5, 'left', 800, MONO)
    txt(ctx, `刻度尺读数 ${d}.0 cm`, 334, -85, '#90A4AE', 8.2, 'right', 700)
    txt(ctx, '公式：s = v·Δt / 2　（Δt 为 Echo 高电平时间，即往返时间）', 12, -67, '#78909C', 7.6, 'left', 600)
  }
}

/** 超声脉冲波前（发射: 淡青色；回波: 橙色） */
function drawPulse(ctx, s, clock) {
  if (!s.cycle || s.phase !== 'run' || !s.on) return
  const { t0, d, mat } = s.cycle
  const prog = clamp((clock - t0) * 1000 / CYCle_MS, 0, 1)
  const dpx = d * PX_PER_CM
  const faceX = FX + dpx
  ctx.save()
  if (prog <= 0.5) {
    const u = prog / 0.5
    for (let k = 0; k < 3; k++) {
      const r = u * dpx - k * 18
      if (r > 4 && r < dpx) {
        ctx.beginPath()
        ctx.arc(FX, WAVE_Y, r, -0.32, 0.32)
        ctx.strokeStyle = 'rgba(77,208,225,0.9)'
        ctx.globalAlpha = 0.9 - k * 0.2
        ctx.lineWidth = 2.3
        ctx.lineCap = 'round'
        ctx.stroke()
      }
    }
  } else if (mat === 'wood') {
    const u = (prog - 0.5) / 0.5
    for (let k = 0; k < 3; k++) {
      const r = u * dpx - k * 18
      if (r > 4 && r < dpx) {
        ctx.beginPath()
        ctx.arc(faceX, WAVE_Y, r, Math.PI - 0.32, Math.PI + 0.32)
        ctx.strokeStyle = 'rgba(255,183,77,0.92)'
        ctx.globalAlpha = 0.92 - k * 0.2
        ctx.lineWidth = 2.3
        ctx.lineCap = 'round'
        ctx.stroke()
      }
    }
  } else {
    /* 软海绵：微弱回波很快衰减 */
    const u = (prog - 0.5) / 0.5
    const r = u * 36
    ctx.beginPath()
    ctx.arc(faceX, WAVE_Y, r + 6, Math.PI - 0.3, Math.PI + 0.3)
    ctx.strokeStyle = 'rgba(255,138,101,0.55)'
    ctx.globalAlpha = Math.max(0, 0.55 * (1 - u * 1.6))
    ctx.lineWidth = 1.8
    ctx.lineCap = 'round'
    ctx.stroke()
    ctx.globalAlpha = Math.max(0, 0.5 * (1 - u * 1.6))
    txt(ctx, '被吸收', faceX - 22, WAVE_Y - 14, '#FFAB91', 8, 'center', 800)
  }
  /* 打在挡板上的闪光 */
  if (Math.abs(prog - 0.5) < 0.035) {
    ctx.globalAlpha = 1
    ctx.strokeStyle = mat === 'wood' ? '#FFD54F' : '#FF8A65'
    ctx.lineWidth = 2
    ctx.lineCap = 'round'
    for (let i = 0; i < 6; i++) {
      const a = Math.PI * 0.62 + i * (Math.PI * 0.26 / 5)
      const r1 = 6 + Math.abs(prog - 0.5) * 300
      const r2 = r1 + 8
      ctx.beginPath()
      ctx.moveTo(faceX + Math.cos(a) * r1, WAVE_Y + Math.sin(a) * r1)
      ctx.lineTo(faceX + Math.cos(a) * r2, WAVE_Y + Math.sin(a) * r2)
      ctx.stroke()
    }
  }
  ctx.restore()
}

/* ================= 场景总绘制 ================= */

function summaryText(s) {
  if (s.phase === 'build') return '按顺序点右侧卡片：刻度尺 → 超声测距模块 → 挡板 → 示波器，搭好桌面测距装置'
  if (!s.on) return '点「▶ 开始测距」：模块发出超声波，遇到挡板反射回来，Echo 输出高电平脉冲'
  if (s.cycle) {
    const c = s.cycle
    return c.mat === 'sponge'
      ? '软海绵吸收超声波，回波很弱…'
      : `正在测距：发射超声波 → 挡板（${c.d} cm）反射 → 接收回波…`
  }
  const res = s.res
  if (res && res.ok) {
    return `挡板 s = ${res.d} cm：Echo 脉宽 Δt = ${fmtMs(res.dtMs)} → s = v·Δt/2 = ${cmToM(res.d).toFixed(2)} m（与刻度尺一致）`
  }
  if (res && !res.ok) {
    return '软海绵松软多孔，吸收超声波 → 回波太弱，收不到 → 测不出距离（海绵、软包能减弱回声）'
  }
  return (s.mat === 'sponge' ? '已换成软海绵：' : '') + `挡板在 ${s.d} cm 处，点「▶ 开始测距」看回波`
}

function drawScene(ctx, s, W, clock) {
  const inst = s.installed
  const run = s.phase === 'run'
  const ox = W > 760 ? 112 : 0

  /* ---- 幽灵框（未安装的器材 / 未安装的示波器） ---- */
  if (!inst.rail) drawGhostBox(ctx, 15, 149, 604, 24, '刻度尺（60 cm）', clock)
  if (!inst.module) drawGhostBox(ctx, -310, 102, 62, 106, '超声模块', clock)
  if (!inst.board) drawGhostBox(ctx, 8, 90, 48, 132, '挡板', clock)
  if (!inst.screen) drawGhostBox(ctx, -182, -111, 324, 98, '示波器（待安装）', clock)

  /* ---- 器材 ---- */
  if (inst.rail) drawRail(ctx)
  if (inst.module) drawModule(ctx)
  if (inst.board) drawBoard(ctx, run ? s.d : 30, s.mat)
  if (inst.board && run) {
    const xb = FX + s.d * PX_PER_CM
    txt(ctx, `s = ${s.d} cm`, xb - BOARD.thick / 2, 20, '#FFD54F', 9.6, 'center', 800, MONO)
  }
  /* 超声脉冲波前 */
  if (inst.module && inst.board) drawPulse(ctx, s, clock)

  /* ---- 顶部卡片 ---- */
  if (inst.screen) {
    drawScope(ctx, s)
    drawCalc(ctx, s)
  }

  /* ---- 器材名称 ---- */
  if (inst.module) txt(ctx, '超声测距模块', -310, 182, '#B0BEC5', 9.8, 'center', 800)
  if (inst.board && run) {
    txt(ctx, s.mat === 'wood' ? '挡板（木板）' : '挡板（软海绵）', FX + s.d * PX_PER_CM - 7.5, 182,
      s.mat === 'wood' ? '#D7CCC8' : '#FFE082', 9.8, 'center', 800)
  }
  txt(ctx, '刻度尺 0 点在模块发射面 · 可拖动挡板改变 s · 1 cm = 10 px（全程 1:1）· “嘀”为提示音（超声波人耳听不到）', 0, 198, '#78909C', 8.3, 'center', 600)

  /* ---- 顶部阶段标题 ---- */
  const count = ORDER.filter(k => inst[k]).length
  const head = s.phase === 'build'
    ? `① 装器材（${count}/4）：按顺序点右侧器材台卡片`
    : s.on
      ? (s.cycle ? '② 测距中：超声波发射 → 挡板反射 → 接收回波' : '② 测距完成：拖动挡板改变距离 s，自动重测')
      : '② 点「▶ 开始测距」，再拖动挡板改变距离 s'
  txt(ctx, head, -344 + ox, -214, '#E8F1F6', 13, 'left', 800)
  txt(
    ctx,
    s.phase === 'build'
      ? '装配顺序：刻度尺 → 超声测距模块 → 挡板 → 示波器'
      : '回声测距：s = v·Δt / 2（v = 340 m/s，Δt 为 Echo 高电平的持续时间）· 桌面演示：慢放示意',
    -344 + ox, -194, '#90A4AE', 9.4, 'left', 600,
  )
  const measuring = s.on && s.cycle
  tagRight(ctx, 344, -222, measuring ? '● 测距中' : s.on ? (s.res ? '● 已测完 · 可换位置' : '● 测距中') : '○ 待测距', {
    bg: s.on ? 'rgba(27,94,32,0.55)' : 'rgba(38,50,56,0.7)',
    stroke: s.on ? '#66BB6A' : 'rgba(120,144,156,0.5)',
    color: s.on ? '#B9F6CA' : '#90A4AE',
    fs: 9.6, h: 19,
  })

  /* ---- 底部结论胶囊 ---- */
  const sum = summaryText(s)
  ctx.save()
  ctx.font = `800 10.3px ${FONT}`
  const rawW = ctx.measureText(sum).width
  const sumFs = rawW + 32 > 696 ? Math.max(8.2, 10.3 * (696 - 32) / rawW) : 10.3
  ctx.font = `800 ${sumFs}px ${FONT}`
  const sumW = Math.min(696, ctx.measureText(sum).width + 32)
  ctx.restore()
  chip(ctx, 0, 220, sumW, 26, sum, {
    fill: 'rgba(10,16,20,0.88)',
    stroke: 'rgba(120,160,185,0.45)',
    color: '#DCE8F0',
    fs: sumFs,
  })
}

/* ================= React 组件 ================= */

export default function NbSoundEchoLab() {
  const canvasRef = useRef(null)
  const animRef = useRef(null)
  const toneRef = useRef(null)
  const dragRef = useRef({ active: false, offX: 0 })
  const compact = useCompactUI()
  const [portrait, setPortrait] = useState(() => typeof window !== 'undefined'
    && window.matchMedia('(orientation: portrait)').matches)
  const [, setUi] = useState(0)
  const bump = () => setUi(v => v + 1)
  const lastKey = useRef('')
  const R_ = useRef({ k: 1, W: DESIGN_W, H: DESIGN_H })

  const S_ = useRef({
    phase: 'build',
    installed: { rail: false, module: false, board: false, screen: false },
    msg: INIT_MSG,
    on: false,
    d: 30,
    mat: 'wood',
    cycle: null,
    needCycle: false,
    res: null,
    rows: [],
    clock: 0,
  })

  function getTone() {
    if (!toneRef.current) toneRef.current = createEchoTone()
    return toneRef.current
  }

  useEffect(() => {
    const onResize = () => setPortrait(window.matchMedia('(orientation: portrait)').matches)
    window.addEventListener('resize', onResize)
    window.addEventListener('orientationchange', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      window.removeEventListener('orientationchange', onResize)
    }
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    const R = R_
    const resize = () => {
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      if (!width || !height) return
      const dpr = Math.min(devicePixelRatio || 1, 2)
      canvas.width = width * dpr
      canvas.height = height * dpr
      const k = Math.min(width / DESIGN_W, height / DESIGN_H) || 1
      R.current.k = k
      ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0)
      R.current.W = width / k
      R.current.H = height / k
    }
    resize()
    window.addEventListener('resize', resize)

    const loop = (now) => {
      const s = S_.current
      const clock = now / 1000
      s.clock = clock

      /* ---- 测距状态机 ---- */
      if (s.phase === 'run' && s.on) {
        if (!s.cycle && s.needCycle) {
          s.cycle = { t0: clock, d: s.d, mat: s.mat }
          s.needCycle = false
          s.res = null
        }
        if (s.cycle && (clock - s.cycle.t0) * 1000 >= CYCle_MS) {
          const cyc = s.cycle
          s.cycle = null
          const dm = cmToM(cyc.d)
          if (cyc.mat === 'wood') {
            const m = ultrasonicMeasure(dm)
            s.res = { ok: true, d: cyc.d, mat: cyc.mat, dtMs: m.dtMs, roundTrip: m.roundTrip }
            const row = { key: `w:${cyc.d}`, op: `s = ${cyc.d} cm`, dt: fmtMs(m.dtMs), measured: `${dm.toFixed(2)} m`, note: '与刻度尺一致 ✓' }
            const i = s.rows.findIndex(r => r.key === row.key)
            if (i >= 0) s.rows[i] = row
            else s.rows.push(row)
            s.rows.sort((a, b) => parseInt(a.op.slice(4), 10) - parseInt(b.op.slice(4), 10))
            s.msg = `✓ 测得 s = ${dm.toFixed(2)} m（${cyc.d} cm）：Echo 脉宽 Δt = ${fmtMs(m.dtMs)}，s = v·Δt/2 = ${V_AIR} × ${(m.dtMs / 1000).toFixed(5)} ÷ 2 ≈ ${dm.toFixed(2)} m，与刻度尺读数 ${cyc.d}.0 cm 一致。`
            const tone = toneRef.current
            if (tone) {
              tone.ping(1250, 0.42)
              tone.ping(1250, 0.26, { echo: true, delay: 0.16 })
            }
          } else {
            s.res = { ok: false, d: cyc.d, mat: cyc.mat }
            const row = { key: 'sponge', op: '软海绵', dt: '无回波', measured: '—', note: '多孔吸声，无回波' }
            const i = s.rows.findIndex(r => r.key === 'sponge')
            if (i >= 0) s.rows[i] = row
            else s.rows.push(row)
            s.msg = `✗ 软海绵（${cyc.d} cm 处）：松软多孔的材料吸收超声波，回波太弱，模块收不到 → 测不出距离。这说明海绵、软包能吸收声波、减弱回声。`
          }
        }
      }
      /* 画布 */
      draw(ctx, R.current, clock)

      const key = [
        s.phase,
        ORDER.map(k => (s.installed[k] ? 1 : 0)).join(''),
        s.on ? 1 : 0, s.d, s.mat,
        s.cycle ? `c${s.cycle.d}${s.cycle.mat}` : '-',
        s.res ? `${s.res.ok ? 1 : 0}${s.res.d}` : '-',
        s.rows.map(r => r.key).join(','), s.msg,
      ].join('|')
      if (key !== lastKey.current) {
        lastKey.current = key
        bump()
      }
      animRef.current = requestAnimationFrame(loop)
    }
    animRef.current = requestAnimationFrame(loop)
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null
    if (ro) ro.observe(canvas)
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current)
      window.removeEventListener('resize', resize)
      if (ro) ro.disconnect()
      if (toneRef.current) {
        toneRef.current.close()
        toneRef.current = null
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function draw(ctx, R, clock) {
    const s = S_.current
    const W = R.W
    const H = R.H
    drawNbBackdrop(ctx, W, H, { spotY: H * 0.44, floorY: H * 0.79 })
    ctx.save()
    ctx.translate(W / 2, H / 2)
    drawBackdrop(ctx, W, H)
    drawScene(ctx, s, W, clock)
    ctx.restore()
  }

  /* ---------------- 操作 ---------------- */

  function setDistance(v) {
    const s = S_.current
    const d = Math.round(clamp(v, MEASURE_RANGE.min, MEASURE_RANGE.max))
    if (d === s.d) return
    s.d = d
    if (s.phase === 'run' && s.on) {
      s.cycle = null
      s.needCycle = true
      s.res = null
      s.msg = `挡板移到 ${d} cm：重新发射超声波测量…`
    } else if (s.phase === 'run') {
      s.msg = `挡板移到 ${d} cm（刻度尺读数 ${d}.0 cm），点「▶ 开始测距」测量。`
    }
    bump()
  }

  function setMaterial(mat) {
    const s = S_.current
    if (s.mat === mat || !SRC_NAME[mat]) return
    s.mat = mat
    if (s.phase === 'run' && s.on) {
      s.cycle = null
      s.needCycle = true
      s.res = null
      s.msg = mat === 'sponge'
        ? '已把挡板换成软海绵（松软多孔）：重新发射超声波，看回波还能不能回来…'
        : '已把挡板换回硬木板（坚硬光滑）：重新发射超声波测量…'
    } else if (s.phase === 'run') {
      s.res = null
      s.msg = mat === 'sponge'
        ? '已把挡板换成软海绵（松软多孔）：点「▶ 开始测距」试试还能不能收到回波。'
        : '已把挡板换回硬木板（坚硬光滑）：点「▶ 开始测距」测量。'
    }
    bump()
  }

  function installPart(key) {
    const s = S_.current
    if (s.phase !== 'build' || s.installed[key]) return
    const next = ORDER.find(k => !s.installed[k])
    if (key !== next) {
      s.msg = `「${PART_INFO[key].name}」先等等：要先装「${PART_INFO[next].name}」（第 ${ORDER.indexOf(next) + 1} 个）。顺序是 刻度尺 → 超声测距模块 → 挡板 → 示波器。`
      bump()
      return
    }
    s.installed[key] = true
    const left = ORDER.filter(k => !s.installed[k])
    if (key === 'rail') {
      s.msg = '✓ 刻度尺（长 60 cm）铺好了：0 点对准模块要放的位置（发射面），每小格 1 cm、每大格 10 cm。'
    } else if (key === 'module') {
      s.msg = '✓ 超声测距模块（HC-SR04，约 45×20 mm）放好了：T 发射超声波、R 接收回波，发射面对准刻度尺 0 点。'
    } else if (key === 'board') {
      s.msg = '✓ 挡板（约 10×12 cm、厚 15 mm）立好了：可在刻度尺 10~50 cm 之间左右拖动，改变到模块的距离 s。'
    } else {
      s.msg = '✓ 示波器接好了：Trig 是触发脉冲，Echo 高电平的持续时间就是超声波的往返时间 Δt。器材齐了！点「▶ 开始测距」。'
    }
    if (!left.length) s.phase = 'run'
    bump()
  }

  function togglePower() {
    const s = S_.current
    if (s.phase !== 'run') return
    getTone().unlock()
    s.on = !s.on
    if (s.on) {
      s.cycle = null
      s.needCycle = true
      s.res = null
      s.msg = s.mat === 'sponge'
        ? '开始测距：挡板是软海绵（松软多孔），看模块还能不能收到回波…'
        : `开始测距：模块从发射面发出超声波，挡板在 ${s.d} cm 处，遇到挡板反射回来…`
    } else {
      s.cycle = null
      s.needCycle = false
      s.res = null
      s.msg = '已停止测距：示波器回到待机，Echo 无脉冲。'
    }
    bump()
  }

  function resetAll() {
    const s = S_.current
    s.phase = 'build'
    s.installed = { rail: false, module: false, board: false, screen: false }
    s.msg = INIT_MSG
    s.on = false
    s.d = 30
    s.mat = 'wood'
    s.cycle = null
    s.needCycle = false
    s.res = null
    s.rows = []
    dragRef.current.active = false
    if (toneRef.current) toneRef.current.stop()
    lastKey.current = ''
    bump()
  }

  /* ---------------- 画布指针：拖动挡板 ---------------- */

  function toDesign(ev) {
    const c = canvasRef.current
    const rect = c.getBoundingClientRect()
    const k = R_.current.k || 1
    return {
      x: (ev.clientX - rect.left) / k - R_.current.W / 2,
      y: (ev.clientY - rect.top) / k - R_.current.H / 2,
    }
  }

  function overBoard(pt) {
    const s = S_.current
    const xb = FX + s.d * PX_PER_CM
    return pt.x >= xb - BOARD.thick - 12 && pt.x <= xb + 10 && pt.y >= BOARD.top - 10 && pt.y <= DESK_Y + 8
  }

  function onDown(ev) {
    const s = S_.current
    if (s.phase !== 'run' || !s.installed.board) return
    const pt = toDesign(ev)
    if (overBoard(pt)) {
      ev.preventDefault()
      dragRef.current = { active: true, offX: pt.x - (FX + s.d * PX_PER_CM) }
      try { canvasRef.current.setPointerCapture(ev.pointerId) } catch { /* ignore */ }
    }
  }

  function onMove(ev) {
    const c = canvasRef.current
    if (!c) return
    const s = S_.current
    const pt = toDesign(ev)
    if (dragRef.current.active) {
      const raw = (pt.x - dragRef.current.offX - FX) / PX_PER_CM
      setDistance(raw)
      return
    }
    c.style.cursor = s.phase === 'run' && s.installed.board && overBoard(pt) ? 'ew-resize' : 'default'
  }

  function onUp(ev) {
    if (!dragRef.current.active) return
    dragRef.current.active = false
    try { canvasRef.current.releasePointerCapture(ev.pointerId) } catch { /* ignore */ }
    const s = S_.current
    if (s.phase === 'run' && s.on && !s.cycle) {
      s.needCycle = true
      s.msg = `挡板停在 ${s.d} cm：重新发射超声波测量…`
      bump()
    }
  }

  /* ---------------- 渲染数据 ---------------- */
  const s = S_.current
  const inst = s.installed
  const nextPart = ORDER.find(k => !inst[k])
  const compactSide = compact && !portrait
  const primarySmall = compact ? { fontSize: 10.5, padding: '6px 4px' } : null
  const rows = s.rows
  const okRows = rows.filter(r => r.key.startsWith('w:'))
  const doneAll = okRows.length >= 3
  const res = s.res
  const count = ORDER.filter(k => inst[k]).length
  const statusHeading = s.phase === 'build'
    ? `装配进度 ${count}/4`
    : s.on
      ? (s.cycle ? '🔊 正在测距' : '✓ 测距中')
      : '✓ 已装好 · 待测距'

  return (
    <div className="ech" style={{ ...styles.wrap, ...(compact && portrait ? styles.wrapStack : null) }}>
      <div className="ech-canvas" style={{ ...styles.pane, ...(compact && portrait ? styles.paneStack : null) }}>
        <div style={styles.canvasWrap}>
          <canvas
            ref={canvasRef}
            style={styles.canvas}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            onPointerLeave={() => {
              const c = canvasRef.current
              if (c) c.style.cursor = 'default'
            }}
          />
        </div>
      </div>

      <aside
        className="ech-bench"
        style={{
          ...styles.bench,
          ...(compact ? (portrait ? styles.benchStack : styles.benchCompact) : null),
        }}
      >
        <div style={styles.benchHead}>
          <span style={{ ...styles.benchTitle, ...(compact ? { fontSize: 12 } : null) }}>🧰 器材台</span>
          <span style={{ ...styles.benchSub, ...(compact ? { fontSize: 9 } : null) }}>
            {s.phase === 'build' ? (compact ? '按顺序点卡片装配' : '按顺序点卡片装到实验台') : (compact ? '拖动挡板 / 选材质' : '拖动挡板、换材质、看示波器')}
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
                className={`ech-part${on ? ' is-on' : ''}${isNext ? ' is-next' : ''}`}
                style={{ ...base, ...(isNext ? styles.palCardNext : null) }}
                onClick={() => installPart(k)}
                title={`${p.name}：${p.tip}`}
              >
                <PartThumb kind={k} small={compactSide} />
                <span style={styles.palName}>{p.name}{on ? ' ✓' : ''}</span>
              </button>
            )
          })}
        </div>

        <div
          style={{
            ...styles.buildStatus,
            ...(compact ? { padding: '5px 7px', fontSize: 9.5, lineHeight: 1.5, gap: 1 } : null),
          }}
          data-role="status"
        >
          <b style={{ color: s.phase === 'build' ? '#EF6C00' : s.on ? '#2E7D32' : '#1565C0', fontSize: compact ? 10.5 : 11 }}>
            {statusHeading}
          </b>
          <span style={{ color: '#546E7A', lineHeight: 1.55 }}>{s.msg}</span>
        </div>

        {s.phase === 'run' && (
          <>
            <button
              type="button"
              className="ech-primary"
              data-act="power"
              style={{ ...styles.primary, ...(s.on ? styles.primaryStop : null), ...primarySmall }}
              onClick={togglePower}
            >
              {s.on ? '⏹ 停止测距' : '▶ 开始测距'}
            </button>

            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>📏 挡板到模块的距离 s</span>
                <b style={{ ...styles.ctlVal, color: '#E65100', ...(compact ? { fontSize: 10 } : null) }}>{s.d}.0 cm</b>
              </div>
              <input
                type="range"
                className="ech-range"
                min={MEASURE_RANGE.min}
                max={MEASURE_RANGE.max}
                step={1}
                value={s.d}
                onChange={e => setDistance(parseInt(e.target.value, 10))}
                style={styles.range}
                aria-label="挡板到模块的距离"
              />
              <div style={styles.rangeScale}>
                <span>{MEASURE_RANGE.min} cm</span>
                <span>拖动挡板或滑块</span>
                <span>{MEASURE_RANGE.max} cm</span>
              </div>
            </div>

            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🪵 挡板材质</span>
              </div>
              <div style={styles.matGrid}>
                {[['wood', '木板 · 坚硬光滑'], ['sponge', '海绵 · 松软多孔']].map(([k, label]) => {
                  const on = s.mat === k
                  return (
                    <button
                      key={k}
                      type="button"
                      data-mat={k}
                      className={`ech-mat${on ? ' is-on' : ''}`}
                      style={{
                        ...styles.matBtn,
                        ...(compact ? { fontSize: 8.8, padding: '4px 2px' } : null),
                        ...(on ? { border: `1px solid ${k === 'wood' ? '#A1887F' : '#FBC02D'}`, background: k === 'wood' ? '#EFEBE9' : '#FFFDE7', color: '#263238', fontWeight: 800 } : null),
                      }}
                      onClick={() => setMaterial(k)}
                    >
                      {compact ? (k === 'wood' ? '木板（硬）' : '海绵（软）') : label}
                    </button>
                  )
                })}
              </div>
            </div>

            <div style={styles.readRow}>
              {[
                { label: '刻度尺读数', value: `${s.d}.0 cm`, color: '#455A64' },
                { label: 'Echo 脉宽 Δt', value: res && res.ok ? fmtMs(res.dtMs) : '—', color: '#E65100' },
                { label: '模块测得', value: res && res.ok ? `${cmToM(res.d).toFixed(2)} m` : '—', color: res && res.ok ? '#2E7D32' : '#90A4AE' },
              ].map(c => (
                <div key={c.label} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8.5 } : null) }}>
                  <span>{c.label}</span>
                  <b style={{ color: c.color, fontSize: compact ? 10 : 12 }}>{c.value}</b>
                </div>
              ))}
            </div>

            {!compact && (
              <div style={styles.tipBox}>
                💡 Echo 高电平的持续时间 = 超声波往返时间 Δt，<b>s = v·Δt / 2</b>（v = 340 m/s）。坚硬光滑的表面反射强（回声明显）；松软多孔的材料（海绵）吸收声波，回波弱——这就是海绵、软包能减弱回声的道理。
              </div>
            )}

            <div style={styles.tableBox}>
              <div style={styles.tableTitle}>📒 观察记录</div>
              <table style={{ ...styles.table, ...(compact ? { fontSize: 8.8 } : null) }}>
                <thead>
                  <tr>
                    <th style={styles.th}>位置</th>
                    <th style={styles.th}>Echo Δt</th>
                    <th style={styles.th}>测得距离</th>
                    {!compact && <th style={styles.th}>说明</th>}
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={compact ? 3 : 4} style={styles.tdEmpty}>
                        点「▶ 开始测距」，拖动挡板到不同位置 → 记录 Δt 和测得距离
                      </td>
                    </tr>
                  )}
                  {rows.map(r => (
                    <tr key={r.key}>
                      <td style={{ ...styles.td, fontWeight: 700, color: '#37474F' }}>{r.op}</td>
                      <td style={{ ...styles.td, color: '#E65100', fontWeight: 700 }}>{r.dt}</td>
                      <td style={{ ...styles.td, color: r.measured === '—' ? '#C62828' : '#2E7D32', fontWeight: 700 }}>{r.measured}</td>
                      {!compact && <td style={{ ...styles.td, color: '#2E7D32' }}>{r.note}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {doneAll && (
              <div style={styles.conclusion} data-role="conclusion">
                <b style={{ color: '#2E7D32' }}>结论：</b>多次测距，s 与 Δt 成正比，<b>s = v·Δt / 2</b>（v = 340 m/s）。超声模块把“看不见的往返时间”变成 Echo 高电平脉宽来测距。坚硬光滑的表面反射强、回声明显；松软多孔的材料吸收声波、回波弱（海绵、软包能减弱回声）。
              </div>
            )}
          </>
        )}

        <button type="button" className="ech-reset" style={styles.resetBtn} onClick={resetAll}>↺ 重新开始</button>
      </aside>
    </div>
  )
}

/* ================= 卡片缩略图 ================= */

function drawThumb(ctx, kind) {
  ctx.clearRect(0, 0, 96, 44)
  if (kind === 'rail') {
    ctx.fillStyle = '#C9D4DA'
    ctx.beginPath()
    ctx.roundRect(10, 22, 76, 12, 2)
    ctx.fill()
    ctx.strokeStyle = '#33424C'
    ctx.lineWidth = 1
    ctx.stroke()
    for (let i = 0; i <= 15; i++) {
      const x = 10 + i * (76 / 15)
      ctx.beginPath()
      ctx.moveTo(x, 22)
      ctx.lineTo(x, i % 5 === 0 ? 29 : 26)
      ctx.stroke()
    }
  } else if (kind === 'module') {
    ctx.fillStyle = '#1B4F8A'
    ctx.beginPath()
    ctx.roundRect(22, 12, 52, 22, 2)
    ctx.fill()
    ctx.strokeStyle = '#0A1E33'
    ctx.lineWidth = 1
    ctx.stroke()
    for (const cx of [36, 60]) {
      ctx.beginPath()
      ctx.arc(cx, 23, 8, 0, Math.PI * 2)
      ctx.fillStyle = '#B8C4CB'
      ctx.fill()
      ctx.beginPath()
      ctx.arc(cx, 23, 5, 0, Math.PI * 2)
      ctx.fillStyle = '#2B343B'
      ctx.fill()
    }
    ctx.fillStyle = '#FFD54F'
    ctx.font = '800 7px monospace'
    ctx.fillText('T', 33.5, 40)
    ctx.fillStyle = '#7CFFB2'
    ctx.fillText('R', 57.5, 40)
  } else if (kind === 'board') {
    ctx.fillStyle = '#C8995F'
    ctx.beginPath()
    ctx.roundRect(40, 4, 14, 34, 2)
    ctx.fill()
    ctx.strokeStyle = '#3D2610'
    ctx.lineWidth = 1.2
    ctx.stroke()
    ctx.strokeStyle = 'rgba(90,55,22,0.5)'
    ctx.lineWidth = 0.8
    for (let y = 9; y < 36; y += 5) {
      ctx.beginPath()
      ctx.moveTo(42, y)
      ctx.lineTo(52, y)
      ctx.stroke()
    }
    /* 进入波 */
    ctx.strokeStyle = '#4DD0E1'
    ctx.lineWidth = 1.5
    for (const r of [6, 12]) {
      ctx.beginPath()
      ctx.arc(24, 21, r, -0.5, 0.5)
      ctx.stroke()
    }
    /* 反射波 */
    ctx.strokeStyle = '#FFB74D'
    for (const r of [6, 12]) {
      ctx.beginPath()
      ctx.arc(56, 21, r, Math.PI - 0.5, Math.PI + 0.5)
      ctx.stroke()
    }
  } else {
    /* 示波器 */
    ctx.fillStyle = '#0B1A14'
    ctx.beginPath()
    ctx.roundRect(12, 6, 72, 32, 3)
    ctx.fill()
    ctx.strokeStyle = 'rgba(120,200,160,0.6)'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.strokeStyle = '#7CFFB2'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(15, 16)
    ctx.lineTo(24, 16)
    ctx.lineTo(24, 10)
    ctx.lineTo(27, 10)
    ctx.lineTo(27, 16)
    ctx.lineTo(81, 16)
    ctx.stroke()
    ctx.strokeStyle = '#FFD54F'
    ctx.beginPath()
    ctx.moveTo(15, 32)
    ctx.lineTo(27, 32)
    ctx.lineTo(27, 22)
    ctx.lineTo(54, 22)
    ctx.lineTo(54, 32)
    ctx.lineTo(81, 32)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(255,213,79,0.5)'
    ctx.setLineDash([2, 2])
    ctx.beginPath()
    ctx.moveTo(27, 19)
    ctx.lineTo(27, 36)
    ctx.moveTo(54, 19)
    ctx.lineTo(54, 36)
    ctx.stroke()
    ctx.setLineDash([])
  }
}

function PartThumb({ kind, small }) {
  const ref = useRef(null)
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const dpr = Math.min(devicePixelRatio || 1, 2)
    c.width = 96 * dpr
    c.height = 44 * dpr
    const ctx = c.getContext('2d')
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    drawThumb(ctx, kind)
  }, [kind])
  return <canvas ref={ref} style={small ? styles.thumbSmall : styles.thumb} />
}

const styles = {
  wrap: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#10151A' },
  wrapStack: { flexDirection: 'column' },
  pane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },
  paneStack: { flex: '0 0 auto', height: '42vh', minHeight: 240 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvas: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 12, background: '#141A20', touchAction: 'none' },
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
  benchTitle: { fontSize: 13.5, fontWeight: 800, color: '#263238' },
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
  palName: { textAlign: 'center', whiteSpace: 'nowrap' },
  thumb: { width: '100%', height: 'auto', aspectRatio: '96 / 44', display: 'block', pointerEvents: 'none' },
  thumbSmall: { width: 'auto', height: 22, aspectRatio: '96 / 44', display: 'block', margin: '0 auto', pointerEvents: 'none' },
  buildStatus: {
    background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '6px 8px',
    fontSize: 10.2, lineHeight: 1.55, display: 'flex', flexDirection: 'column', gap: 2,
  },
  primary: {
    width: '100%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8,
    padding: '8px 6px', fontSize: 12.5, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0,
  },
  primaryStop: { border: '1px solid #EF5350', background: '#FFEBEE', color: '#C62828' },
  ctlBox: {
    display: 'flex', flexDirection: 'column', gap: 4, background: '#F8FAFC', border: '1px solid #E3EAF2',
    borderRadius: 8, padding: '5px 7px 6px',
  },
  ctlHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  ctlLabel: { fontSize: 10.2, fontWeight: 800, color: '#37474F' },
  ctlVal: { fontSize: 10.2, fontWeight: 800 },
  range: { width: '100%', accentColor: '#FB8C00', margin: 0 },
  rangeScale: { display: 'flex', justifyContent: 'space-between', fontSize: 8.4, color: '#90A4AE' },
  matGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 },
  matBtn: {
    border: '1px solid #CFD8DC', background: '#FFFFFF', color: '#546E7A', borderRadius: 6, padding: '5px 2px',
    fontSize: 9.4, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  },
  readRow: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 },
  readCard: { display: 'flex', flexDirection: 'column', gap: 2, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '4px 6px', fontSize: 9.5, color: '#78909C', minWidth: 0 },
  tipBox: {
    fontSize: 10, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8,
    padding: '5px 8px', lineHeight: 1.55,
  },
  tableBox: { display: 'flex', flexDirection: 'column', gap: 4 },
  tableTitle: { fontSize: 11, fontWeight: 800, color: '#1565C0' },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: 10, tableLayout: 'fixed' },
  th: {
    background: '#EAF2FC', color: '#1565C0', fontWeight: 800, padding: '3px 1px', border: '1px solid #C9DAF0',
    textAlign: 'center', whiteSpace: 'normal', lineHeight: 1.25, wordBreak: 'keep-all',
  },
  td: { padding: '3px 2px', border: '1px solid #DDE6F0', textAlign: 'center', whiteSpace: 'normal', wordBreak: 'break-all', lineHeight: 1.35 },
  tdEmpty: { padding: '7px 6px', border: '1px solid #DDE6F0', textAlign: 'center', color: '#90A4AE', fontSize: 9.8, lineHeight: 1.5, whiteSpace: 'normal' },
  conclusion: {
    background: '#F1F8E9', border: '1px solid #C5E1A5', borderRadius: 8, padding: '7px 9px',
    fontSize: 10.2, lineHeight: 1.6, color: '#2E4A1A',
  },
  resetBtn: {
    width: '100%', marginTop: 'auto', border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#455A64',
    borderRadius: 8, padding: '7px 6px', fontSize: 11.5, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0,
  },
}