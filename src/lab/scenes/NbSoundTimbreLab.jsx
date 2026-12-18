import { useEffect, useRef, useState } from 'react'
import { useCompactUI } from '../utils/compactUI'
import { chip } from './brownianRig'
import {
  BASE_FREQ, SCOPE_WINDOW_S, TIMBRES, TIMBRE_IDS, PEAK_GRID,
  timbreOf, waveValue,
} from './soundTimbreModel'
import { createTimbreTone } from './timbreTone'

/**
 * NbSoundTimbreLab — 「音色与波形」Tab2 自己动手：音色音源盒 + 示波器写实实验台（720×480）
 *
 * 1:1 实物还原（1 cm = 10 px，全程无压缩刻度）：
 *   - 音色音源盒（电子音色发生器）：16 × 11 cm（160 × 110 px），正面 4 个带指示灯的按键
 *     正弦波（音叉）/ 方波（单簧管近似）/ 三角波（长笛近似）/ 锯齿波（小提琴近似），内置小喇叭，左侧 OUT 插孔
 *   - 数字示波器：30 × 19 cm（300 × 190 px），屏 20.4 × 11.8 cm；时基 2 ms/格（满屏 20 ms = 440 Hz 的 8.8 个波），
 *     纵向每格 = 屏幕高度的 1/10，峰高固定 4 格；CH1 BNC 输入
 *   - BNC 信号线：音源盒 OUT → 示波器 CH1
 *   - 物理模型：四种音色都发 440 Hz（音调相同）、峰高 4 格（振幅相同 → 响度相同），只有波形形状（谐波组成）不同 → 音色不同；
 *     发声按有效值做等响度均衡（soundTimbreModel.playGainOf），频率真实 440 Hz，不做慢放。
 *
 * 装配顺序：音色音源盒 → 示波器 → 信号线（BNC）；接好后点画布上音源盒的音色键（或右侧按钮）发声并看波形、记一行。
 */

const DESIGN_W = 720
const DESIGN_H = 480
const FONT = '"Microsoft YaHei", sans-serif'
const MONO = '"Consolas","Courier New",monospace'

const PX_PER_CM = 10 // 1 cm = 10 px
const TABLE_Y = 124 // 桌面线（器材立足处）
const DESK_BOTTOM = 164 // 桌面木板下缘

/* ---- 示波器（30 × 19 cm）---- */
const SCOPE_X0 = -300
const SCOPE_W = 300
const SCOPE_H = 190
const SCOPE_CX = SCOPE_X0 + SCOPE_W / 2 // −150
const SCOPE_TOP = TABLE_Y - SCOPE_H // −66
const SCR_X = SCOPE_X0 + 14 // −286
const SCR_Y = SCOPE_TOP + 18 // −48
const SCR_W = 204
const SCR_H = 118
const BNC_X = SCOPE_X0 + 262 // −38
const BNC_Y = SCOPE_TOP + 134 // 68
const KNOB1_Y = SCOPE_TOP + 44 // −22
const KNOB2_Y = SCOPE_TOP + 86 // 20

/* ---- 音色音源盒（16 × 11 cm）---- */
const BOX_W = 160
const BOX_H = 110
const BOX_X0 = 88
const BOX_TOP = TABLE_Y - BOX_H // 14
const BOX_CX = BOX_X0 + BOX_W / 2 // 168
const BOX_JACK = { x: BOX_X0, y: BOX_TOP + 86 } // (88, 100) 左侧 OUT
const KEY_X = BOX_X0 + 8 // 96
const KEY_W = BOX_W - 16 // 144
const KEY_H = 18
const KEY_Y0 = BOX_TOP + 23 // 37
const KEY_GAP = 2.5
const SPK = { x: BOX_X0 + BOX_W - 16, y: BOX_TOP + 11 } // 小喇叭

const PLAY_S = 1.25 // 单次播放时长（s）
const ORDER = ['box', 'scope', 'cable']
const HARM_SHORT = {
  sine: '只有基频',
  square: '奇次 1,3,5…',
  triangle: '奇次·衰减快',
  sawtooth: '全部 1,2,3…',
}

const PART_INFO = {
  box: { name: '音色音源盒', tip: '电子音色发生器 16×11 cm：4 个带灯按键（正弦波/方波/三角波/锯齿波），内置喇叭，均发 440 Hz、响度均衡' },
  scope: { name: '示波器', tip: '数字示波器 30×19 cm：时基 2 ms/格（满屏 20 ms），峰高固定 4 格，CH1 BNC 输入' },
  cable: { name: '信号线（BNC）', tip: 'BNC 同轴信号线：音源盒 OUT → 示波器 CH1，接好后示波器才有波形' },
}
const INSTALL_MSG = {
  box: '✓ 音色音源盒放好了（16×11 cm）：4 个音色键都发 440 Hz、响度已均衡，只改变波形（音色）。',
  scope: '✓ 示波器放好了（30×19 cm）：时基 2 ms/格、满屏 20 ms；峰高固定 4 格（振幅相同 → 响度相同）。',
  cable: '✓ 信号线接好了：音源盒 OUT → 示波器 CH1。器材齐了！依次点音源盒上的 4 个音色键，听音色、看波形。',
}
const ORDER_TEXT = '音色音源盒 → 示波器 → 信号线（BNC）'
const NEXT_BTN = { box: '① 放上「音色音源盒」', scope: '② 放上「示波器」', cable: '③ 接上「信号线（BNC）」' }
const INIT_MSG = `点右侧橙色按钮「${NEXT_BTN.box}」，或直接点桌上亮着的虚线框，开始装配。顺序：${ORDER_TEXT}。`

/* ---------------- 小工具 ---------------- */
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

/** 带半透明底托的小字（叠在波形 / 屏幕上保证可读） */
function pillText(ctx, text, x, y, color, fs = 6.4, align = 'left', weight = 700, font = FONT) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${font}`
  const w = ctx.measureText(text).width + 8
  const px = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x
  rr(ctx, px, y - fs * 0.78, w, fs * 1.56, 3)
  ctx.fillStyle = 'rgba(4,12,10,0.62)'
  ctx.fill()
  txt(ctx, text, px + 4, y, color, fs, 'left', weight, font)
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
  /* 文字自动缩小到框内（最长不超过 w − 14） */
  ctx.font = `800 12.5px ${FONT}`
  const mw = ctx.measureText(text).width
  const tfs = mw > w - 14 ? Math.max(8.5, (12.5 * (w - 14)) / mw) : 12.5
  if (sub) {
    ctx.font = `800 ${tfs}px ${FONT}`
    ctx.fillStyle = `rgba(255,224,170,${Math.min(1, a + 0.3).toFixed(3)})`
    ctx.fillText(text, x, y - 11)
    /* 上下轻微浮动的“点这里”提示 */
    const bob = Math.sin(clock * 4.2) * 2.4
    ctx.font = `800 17px ${FONT}`
    ctx.fillStyle = '#FFB74D'
    ctx.fillText('👆', x, y + 9 + bob)
    ctx.font = `800 11px ${FONT}`
    const sw = ctx.measureText(sub).width
    const sfs = sw > w - 12 ? Math.max(8, (11 * (w - 12)) / sw) : 11
    ctx.font = `800 ${sfs}px ${FONT}`
    ctx.fillStyle = '#FFE0B2'
    ctx.fillText(sub, x, y + 28)
  } else {
    ctx.font = `800 ${tfs}px ${FONT}`
    ctx.fillStyle = `rgba(255,214,150,${a.toFixed(3)})`
    ctx.fillText(text, x, y)
  }
  ctx.restore()
}

/** 音源盒第 i 个音色键的矩形（绘制与点击命中共用） */
function keyRect(i) {
  return { x: KEY_X, y: KEY_Y0 + i * (KEY_H + KEY_GAP), w: KEY_W, h: KEY_H }
}

/** 未安装器材的虚线框（中心 x, y，宽，高）——画布点击命中用 */
const GHOST_RECT = {
  box: [BOX_CX, (BOX_TOP + TABLE_Y) / 2, BOX_W, BOX_H],
  scope: [SCOPE_CX, (SCOPE_TOP + TABLE_Y) / 2, SCOPE_W, SCOPE_H],
}
function inGhost(r, p) {
  return Math.abs(p.x - r[0]) <= r[2] / 2 && Math.abs(p.y - r[1]) <= r[3] / 2
}

/* ================= 背景：房间 + 桌面 ================= */
function drawRoom(ctx, W, H) {
  const lx = -Math.max(360, W / 2 + 10)
  const rx = Math.max(360, W / 2 + 10)
  const top = -Math.max(240, H / 2 + 10)
  const bot = Math.max(240, H / 2 + 10)
  const g = ctx.createLinearGradient(0, top, 0, bot)
  g.addColorStop(0, '#26323B')
  g.addColorStop(0.55, '#1B242C')
  g.addColorStop(1, '#10161C')
  ctx.fillStyle = g
  ctx.fillRect(lx, top, rx - lx, bot - top)
  const rg = ctx.createRadialGradient(-30, 30, 20, -30, 30, 460)
  rg.addColorStop(0, 'rgba(120,160,190,0.18)')
  rg.addColorStop(1, 'rgba(120,160,190,0)')
  ctx.fillStyle = rg
  ctx.fillRect(lx, top, rx - lx, bot - top)
}

function drawDesk(ctx) {
  const wg = ctx.createLinearGradient(0, TABLE_Y - 2, 0, DESK_BOTTOM)
  wg.addColorStop(0, '#C68B52')
  wg.addColorStop(0.18, '#AE7440')
  wg.addColorStop(0.6, '#8F5A2E')
  wg.addColorStop(1, '#6F4420')
  ctx.fillStyle = wg
  ctx.fillRect(-720, TABLE_Y, 1440, DESK_BOTTOM - TABLE_Y)
  ctx.fillStyle = 'rgba(255,224,178,0.6)'
  ctx.fillRect(-720, TABLE_Y, 1440, 1.6)
  ctx.fillStyle = 'rgba(43,24,10,0.5)'
  ctx.fillRect(-720, DESK_BOTTOM - 1.5, 1440, 1.5)
  /* 木纹 */
  ctx.save()
  ctx.strokeStyle = 'rgba(60,32,12,0.22)'
  ctx.lineWidth = 1
  for (let i = 0; i < 7; i++) {
    const y = TABLE_Y + 6 + i * 5
    ctx.beginPath()
    ctx.moveTo(-720, y)
    for (let x = -720; x <= 720; x += 40) ctx.lineTo(x, y + Math.sin((x + i * 37) * 0.03) * 1.3)
    ctx.stroke()
  }
  ctx.restore()
  const bg = ctx.createLinearGradient(0, DESK_BOTTOM, 0, DESK_BOTTOM + 120)
  bg.addColorStop(0, '#3A2A1B')
  bg.addColorStop(0.25, '#1D1712')
  bg.addColorStop(1, '#10151A')
  ctx.fillStyle = bg
  ctx.fillRect(-720, DESK_BOTTOM, 1440, 300)
}

/* ================= 旋钮 / BNC ================= */
function drawKnob(ctx, cx, cy, r, angleDeg, label) {
  ctx.save()
  /* 刻度 */
  for (let i = 0; i < 9; i++) {
    const a = ((-135 + i * 33.75) * Math.PI) / 180
    ctx.strokeStyle = i === 4 ? 'rgba(220,232,240,0.85)' : 'rgba(170,190,205,0.5)'
    ctx.lineWidth = i === 4 ? 1.2 : 0.8
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(a) * (r + 2), cy + Math.sin(a) * (r + 2))
    ctx.lineTo(cx + Math.cos(a) * (r + 4.5), cy + Math.sin(a) * (r + 4.5))
    ctx.stroke()
  }
  /* 旋钮帽 */
  const k1 = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.15, cx, cy, r * 1.05)
  k1.addColorStop(0, '#7C8A96')
  k1.addColorStop(0.6, '#3E4A55')
  k1.addColorStop(1, '#1D262E')
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fillStyle = k1
  ctx.fill()
  ctx.strokeStyle = '#0C1218'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(cx, cy, r * 0.68, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(22,30,37,0.75)'
  ctx.fill()
  /* 指示线 */
  const a = (angleDeg * Math.PI) / 180
  ctx.strokeStyle = '#FFD54F'
  ctx.lineWidth = 1.8
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(cx + Math.cos(a) * r * 0.18, cy + Math.sin(a) * r * 0.18)
  ctx.lineTo(cx + Math.cos(a) * r * 0.82, cy + Math.sin(a) * r * 0.82)
  ctx.stroke()
  /* 标签 */
  if (label) txt(ctx, label, cx, cy + r + 8, '#9FB3C2', 5.8, 'center', 700)
  ctx.restore()
}

function drawBNC(ctx, cx, cy, r = 9) {
  ctx.save()
  /* 六角螺母 + 外圈 */
  const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.15, cx, cy, r * 1.1)
  g.addColorStop(0, '#F0F4F7')
  g.addColorStop(0.5, '#B9C4CC')
  g.addColorStop(1, '#6B7883')
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#1C252D'
  ctx.lineWidth = 1.1
  ctx.stroke()
  /* 齿纹 */
  ctx.strokeStyle = 'rgba(40,52,62,0.5)'
  ctx.lineWidth = 0.9
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.8)
    ctx.lineTo(cx + Math.cos(a) * r * 0.98, cy + Math.sin(a) * r * 0.98)
    ctx.stroke()
  }
  /* 内环 */
  ctx.beginPath()
  ctx.arc(cx, cy, r * 0.62, 0, Math.PI * 2)
  ctx.fillStyle = '#141C22'
  ctx.fill()
  ctx.strokeStyle = 'rgba(210,222,230,0.55)'
  ctx.lineWidth = 0.9
  ctx.stroke()
  /* 中心插针孔 */
  ctx.beginPath()
  ctx.arc(cx, cy, r * 0.26, 0, Math.PI * 2)
  ctx.fillStyle = '#C9A227'
  ctx.fill()
  ctx.strokeStyle = '#3D2F08'
  ctx.lineWidth = 0.8
  ctx.stroke()
  ctx.restore()
}

/* ================= 音色音源盒 ================= */
function drawSourceBox(ctx, s, playId, clock) {
  const x0 = BOX_X0
  const y0 = BOX_TOP
  ctx.save()
  /* 桌面投影 */
  ctx.fillStyle = 'rgba(0,0,0,0.35)'
  ctx.beginPath()
  ctx.ellipse(BOX_CX, TABLE_Y + 2, 88, 4.6, 0, 0, Math.PI * 2)
  ctx.fill()

  /* 机身 */
  rr(ctx, x0, y0, BOX_W, BOX_H, 7)
  const bg = ctx.createLinearGradient(0, y0, 0, y0 + BOX_H)
  bg.addColorStop(0, '#3A4752')
  bg.addColorStop(0.45, '#27313A')
  bg.addColorStop(1, '#161D24')
  ctx.fillStyle = bg
  ctx.fill()
  ctx.strokeStyle = '#0A0F14'
  ctx.lineWidth = 1.5
  ctx.stroke()
  rr(ctx, x0 + 3, y0 + 2.4, BOX_W - 6, 2.6, 1.3)
  ctx.fillStyle = 'rgba(255,255,255,0.14)'
  ctx.fill()

  /* 标题 + 440 Hz 标记 */
  txt(ctx, '音色音源盒', x0 + 10, y0 + 11, '#E6EEF3', 8.2, 'left', 800)
  txt(ctx, '440 Hz', SPK.x - 14, y0 + 11, '#7FD8FF', 6.6, 'right', 700, MONO)

  /* 内置小喇叭（圆孔网罩） */
  ctx.beginPath()
  ctx.arc(SPK.x, SPK.y, 6.6, 0, Math.PI * 2)
  ctx.fillStyle = '#0E1419'
  ctx.fill()
  ctx.strokeStyle = '#63737F'
  ctx.lineWidth = 1.1
  ctx.stroke()
  ctx.fillStyle = 'rgba(170,190,205,0.5)'
  for (let ring = 0; ring < 2; ring++) {
    const n = ring === 0 ? 6 : 1
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + (ring === 0 ? 0.3 : 0)
      const rr2 = ring === 0 ? 2.6 : 0
      ctx.beginPath()
      ctx.arc(SPK.x + Math.cos(a) * rr2, SPK.y + Math.sin(a) * rr2, 0.75, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  /* 发声时的小喇叭声波弧 */
  if (playId) {
    const t = timbreOf(playId)
    ctx.save()
    const k = 0.6 + 0.4 * Math.abs(Math.sin(clock * 13))
    for (let i = 0; i < 3; i++) {
      const r = 9 + i * 4.2 + 1.2 * Math.abs(Math.sin(clock * 9 - i * 0.7))
      ctx.beginPath()
      ctx.arc(SPK.x, SPK.y, r, -0.62, 0.62)
      ctx.strokeStyle = t.color
      ctx.lineWidth = 1.8
      ctx.globalAlpha = (0.9 - i * 0.24) * k
      ctx.stroke()
    }
    ctx.restore()
  }

  /* 4 个音色键 */
  TIMBRES.forEach((t, i) => {
    const r = keyRect(i)
    const active = playId === t.id
    const sel = s.sel === t.id
    rr(ctx, r.x, r.y, r.w, r.h, 4)
    if (active) {
      ctx.fillStyle = t.color
      ctx.shadowColor = t.color
      ctx.shadowBlur = 10
      ctx.fill()
      ctx.shadowBlur = 0
    } else {
      ctx.fillStyle = '#11181E'
      ctx.fill()
    }
    ctx.strokeStyle = active ? 'rgba(255,255,255,0.85)' : sel ? t.color : 'rgba(255,255,255,0.12)'
    ctx.lineWidth = active ? 1.3 : sel ? 1.2 : 1
    ctx.stroke()

    /* LED 指示灯 */
    ctx.beginPath()
    ctx.arc(r.x + 10, r.y + r.h / 2, 2.5, 0, Math.PI * 2)
    if (active) {
      ctx.fillStyle = '#FFFFFF'
      ctx.fill()
    } else {
      ctx.fillStyle = t.color
      ctx.globalAlpha = sel ? 0.95 : 0.6
      ctx.fill()
      ctx.globalAlpha = 1
      ctx.strokeStyle = 'rgba(0,0,0,0.5)'
      ctx.lineWidth = 0.7
      ctx.stroke()
    }

    /* 文字 */
    txt(ctx, t.wave, r.x + 17, r.y + r.h / 2, active ? '#0D1A22' : '#E2EDF4', 8.2, 'left', 800)
    txt(ctx, t.source, r.x + r.w - 6, r.y + r.h / 2, active ? '#0D1A22' : 'rgba(190,208,220,0.85)', 7.0, 'right', 700)
  })

  /* 左侧 OUT 插孔 */
  ctx.beginPath()
  ctx.arc(x0, BOX_JACK.y, 4.6, 0, Math.PI * 2)
  ctx.fillStyle = '#B9C4CC'
  ctx.fill()
  ctx.strokeStyle = '#1C252D'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(x0, BOX_JACK.y, 1.9, 0, Math.PI * 2)
  ctx.fillStyle = '#141C22'
  ctx.fill()
  ctx.restore()
}

/* ================= 示波器 ================= */
function drawScopeDevice(ctx, s, playId, showId, clock) {
  const x0 = SCOPE_X0
  const y0 = SCOPE_TOP
  ctx.save()
  /* 桌面投影 */
  ctx.fillStyle = 'rgba(0,0,0,0.36)'
  ctx.beginPath()
  ctx.ellipse(SCOPE_CX, TABLE_Y + 3, SCOPE_W * 0.545, 5.4, 0, 0, Math.PI * 2)
  ctx.fill()

  /* 机身 */
  rr(ctx, x0, y0, SCOPE_W, SCOPE_H, 9)
  const bg = ctx.createLinearGradient(0, y0, 0, y0 + SCOPE_H)
  bg.addColorStop(0, '#4B5864')
  bg.addColorStop(0.4, '#2F3A44')
  bg.addColorStop(1, '#1A2229')
  ctx.fillStyle = bg
  ctx.fill()
  ctx.strokeStyle = '#0A1015'
  ctx.lineWidth = 1.6
  ctx.stroke()
  rr(ctx, x0 + 3, y0 + 2.4, SCOPE_W - 6, 3, 1.5)
  ctx.fillStyle = 'rgba(255,255,255,0.16)'
  ctx.fill()

  /* 顶部品牌 */
  txt(ctx, 'DIGITAL OSCILLOSCOPE', x0 + 14, y0 + 10, '#A9BDCB', 6.8, 'left', 800)
  txt(ctx, '20 MHz · 2 CH', x0 + SCOPE_W - 14, y0 + 10, '#8096A6', 6.2, 'right', 700, MONO)

  /* 屏幕内凹框 */
  rr(ctx, SCR_X - 4, SCR_Y - 4, SCR_W + 8, SCR_H + 8, 6)
  ctx.fillStyle = '#090D10'
  ctx.fill()
  ctx.strokeStyle = '#5D6D7A'
  ctx.lineWidth = 1.1
  ctx.stroke()

  /* 屏幕玻璃 */
  const sx = SCR_X
  const sy = SCR_Y
  const sw = SCR_W
  const sh = SCR_H
  rr(ctx, sx, sy, sw, sh, 4)
  const sg = ctx.createLinearGradient(0, sy, 0, sy + sh)
  sg.addColorStop(0, '#0D251D')
  sg.addColorStop(1, '#050D0A')
  ctx.fillStyle = sg
  ctx.fill()
  ctx.strokeStyle = 'rgba(110,210,160,0.55)'
  ctx.lineWidth = 1.1
  ctx.stroke()

  ctx.save()
  rr(ctx, sx + 1, sy + 1, sw - 2, sh - 2, 3.5)
  ctx.clip()
  /* 网格：横向 10 格（2 ms/格），纵向 10 格（中心 ±5 格） */
  ctx.strokeStyle = 'rgba(110,220,160,0.14)'
  ctx.lineWidth = 0.8
  for (let i = 1; i < 10; i++) {
    const gx = sx + (sw * i) / 10
    ctx.beginPath()
    ctx.moveTo(gx, sy)
    ctx.lineTo(gx, sy + sh)
    ctx.stroke()
  }
  for (let j = 1; j < 10; j++) {
    const gy = sy + (sh * j) / 10
    ctx.beginPath()
    ctx.moveTo(sx, gy)
    ctx.lineTo(sx + sw, gy)
    ctx.stroke()
  }
  /* 中线 + 中心刻度 */
  const iy = sy + sh / 2
  ctx.strokeStyle = 'rgba(110,220,160,0.34)'
  ctx.lineWidth = 0.9
  ctx.beginPath()
  ctx.moveTo(sx, iy)
  ctx.lineTo(sx + sw, iy)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(110,220,160,0.4)'
  ctx.lineWidth = 0.8
  for (let i = 0; i < 10; i++) {
    const mx = sx + (sw * (i + 0.5)) / 10
    ctx.beginPath()
    ctx.moveTo(mx, iy - 2)
    ctx.lineTo(mx, iy + 2)
    ctx.stroke()
  }

  /* 波形（峰高 4 格 = sh/10×4；满屏 20 ms → 8.8 个波） */
  const DY = sh / 10
  if (showId) {
    const t = timbreOf(showId)
    const amp = DY * PEAK_GRID
    const live = !!playId
    ctx.save()
    ctx.strokeStyle = t.color
    ctx.lineWidth = 2.1
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.shadowColor = t.color
    ctx.shadowBlur = live ? 5 + 4 * Math.abs(Math.sin(clock * 9)) : 6
    ctx.beginPath()
    const steps = Math.ceil(sw)
    for (let i = 0; i <= steps; i++) {
      const u = i / steps
      const px = sx + 3 + (sw - 6) * u
      const yy = iy - amp * waveValue(showId, u * BASE_FREQ * SCOPE_WINDOW_S)
      if (i === 0) ctx.moveTo(px, yy)
      else ctx.lineTo(px, yy)
    }
    ctx.stroke()
    ctx.restore()
  } else {
    /* 待机：平线 */
    ctx.strokeStyle = 'rgba(124,255,178,0.55)'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(sx + 4, iy)
    ctx.lineTo(sx + sw - 4, iy)
    ctx.stroke()
    txt(ctx, '待机：点音色键看波形', sx + sw / 2, iy - 12, 'rgba(170,240,205,0.72)', 8.4, 'center', 700)
  }
  ctx.restore()

  /* 屏内四角小标签（带底托） */
  pillText(ctx, 'CH1 · 峰高 4 格', sx + 5, sy + 9, 'rgba(200,255,225,0.95)', 6.0, 'left', 700, MONO)
  if (showId) {
    const t = timbreOf(showId)
    pillText(ctx, t.wave, sx + sw - 5, sy + 9, t.color, 6.6, 'right', 800)
  } else {
    pillText(ctx, '440 Hz', sx + sw - 5, sy + 9, 'rgba(200,255,225,0.85)', 6.0, 'right', 700, MONO)
  }
  pillText(ctx, '2 ms/格', sx + 5, sy + sh - 8, 'rgba(200,255,225,0.85)', 6.0, 'left', 700, MONO)
  pillText(ctx, '20 ms', sx + sw - 5, sy + sh - 8, 'rgba(200,255,225,0.85)', 6.0, 'right', 700, MONO)

  /* 右侧控制列：两个旋钮 + CH1 BNC + RUN 指示灯 */
  const colX = SCOPE_X0 + 262 // −38
  drawKnob(ctx, colX, KNOB1_Y, 11, -10, 'SEC/DIV')
  drawKnob(ctx, colX, KNOB2_Y, 11, 25, 'VOLTS')
  drawBNC(ctx, BNC_X, BNC_Y, 9.5)
  txt(ctx, 'CH1', BNC_X, BNC_Y + 17, '#A9BDCB', 6.4, 'center', 800, MONO)
  /* RUN 指示灯 */
  const ly = y0 + SCOPE_H - 16
  ctx.beginPath()
  ctx.arc(colX - 16, ly, 3.2, 0, Math.PI * 2)
  ctx.fillStyle = playId ? '#69F0AE' : '#4B7A5E'
  ctx.fill()
  ctx.strokeStyle = '#0B1218'
  ctx.lineWidth = 0.9
  ctx.stroke()
  txt(ctx, 'RUN', colX - 8, ly, '#9FB3C2', 6.0, 'left', 700, MONO)
  ctx.restore()
}

/* ================= BNC 信号线 ================= */
function cableCurve(ctx) {
  /* 从示波器 CH1 插头垂到桌面，再接到音源盒 OUT */
  ctx.beginPath()
  ctx.moveTo(BNC_X, BNC_Y + 8)
  ctx.bezierCurveTo(BNC_X - 3, TABLE_Y + 4, 32, TABLE_Y + 4, BOX_JACK.x, BOX_JACK.y + 6)
}

function drawCable(ctx) {
  ctx.save()
  /* 桌面上的线影 */
  ctx.strokeStyle = 'rgba(0,0,0,0.28)'
  ctx.lineWidth = 5.5
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(BNC_X, BNC_Y + 12)
  ctx.bezierCurveTo(BNC_X - 3, TABLE_Y + 6, 32, TABLE_Y + 6, BOX_JACK.x, BOX_JACK.y + 8)
  ctx.stroke()
  /* 线缆本体 */
  cableCurve(ctx)
  ctx.strokeStyle = '#0C1217'
  ctx.lineWidth = 5.2
  ctx.lineCap = 'round'
  ctx.stroke()
  cableCurve(ctx)
  ctx.strokeStyle = '#33414C'
  ctx.lineWidth = 2.6
  ctx.stroke()
  cableCurve(ctx)
  ctx.strokeStyle = 'rgba(150,175,195,0.35)'
  ctx.lineWidth = 0.8
  ctx.setLineDash([5, 6])
  ctx.stroke()
  ctx.setLineDash([])

  /* 两端 BNC 插头（银色滚花） */
  const plug = (px, py) => {
    const g = ctx.createLinearGradient(px - 7, 0, px + 7, 0)
    g.addColorStop(0, '#8B98A3')
    g.addColorStop(0.45, '#E8EEF2')
    g.addColorStop(1, '#6B7883')
    rr(ctx, px - 6.5, py, 13, 11, 2.5)
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = '#1B242C'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.strokeStyle = 'rgba(40,52,62,0.5)'
    ctx.lineWidth = 0.7
    for (let i = 0; i < 3; i++) {
      ctx.beginPath()
      ctx.moveTo(px - 6, py + 2.6 + i * 3)
      ctx.lineTo(px + 6, py + 2.6 + i * 3)
      ctx.stroke()
    }
  }
  plug(BNC_X, BNC_Y + 6)
  plug(BOX_JACK.x, BOX_JACK.y + 1)
  ctx.restore()
}

function drawGhostCable(ctx, clock) {
  const a = 0.45 + 0.3 * Math.abs(Math.sin(clock * 3.2))
  ctx.save()
  ctx.setLineDash([6, 5])
  ctx.strokeStyle = `rgba(255,196,110,${a.toFixed(3)})`
  ctx.lineWidth = 2.4
  ctx.lineCap = 'round'
  cableCurve(ctx)
  ctx.stroke()
  ctx.setLineDash([])
  pillText(ctx, '信号线（BNC）', 22, 92, '#FFD08A', 8.2, 'center', 800)
  ctx.restore()
}

/* ================= 顶部两张卡：示波器读数 + 音色识别 ================= */
function drawScopeCard(ctx, s, showId, live) {
  const x0 = -344
  const y0 = -180
  const cw = 324
  const ch = 82
  ctx.save()
  rr(ctx, x0, y0, cw, ch, 10)
  const pg = ctx.createLinearGradient(0, y0, 0, y0 + ch)
  pg.addColorStop(0, '#16252F')
  pg.addColorStop(1, '#0B1319')
  ctx.fillStyle = pg
  ctx.fill()
  ctx.strokeStyle = live ? '#FFB74D' : 'rgba(120,160,185,0.45)'
  ctx.lineWidth = live ? 1.8 : 1.2
  ctx.stroke()

  txt(ctx, '📟 示波器（CH1 · 波形）', x0 + 12, y0 + 12, '#CFE3F2', 9.8, 'left', 800)
  const t = showId ? timbreOf(showId) : null
  txt(ctx, t ? `${t.wave} · 峰高 4 格` : '待机 · 峰高 4 格', x0 + cw - 12, y0 + 12, live ? '#FFD54F' : (t ? '#B9F6CA' : '#78909C'), 8.4, 'right', 800)

  /* 屏幕 */
  const sx = x0 + 10
  const sy = y0 + 21
  const sw = cw - 20
  const sh = 48
  const DY = 4.2 // 纵向每格 4.2 px：峰高 4 格 = 16.8 px（屏半高 24）
  rr(ctx, sx, sy, sw, sh, 5)
  const sg = ctx.createLinearGradient(0, sy, 0, sy + sh)
  sg.addColorStop(0, '#0D231B')
  sg.addColorStop(1, '#06100C')
  ctx.fillStyle = sg
  ctx.fill()
  ctx.strokeStyle = 'rgba(110,210,160,0.55)'
  ctx.lineWidth = 1.1
  ctx.stroke()

  const iy = sy + sh / 2
  ctx.save()
  rr(ctx, sx + 1, sy + 1, sw - 2, sh - 2, 4.5)
  ctx.clip()
  /* 网格：横向 10 格（2 ms/格），纵向每 4.2 px 一格 */
  ctx.strokeStyle = 'rgba(110,220,160,0.13)'
  ctx.lineWidth = 0.8
  for (let i = 1; i < 10; i++) {
    const gx = sx + (sw * i) / 10
    ctx.beginPath()
    ctx.moveTo(gx, sy)
    ctx.lineTo(gx, sy + sh)
    ctx.stroke()
  }
  for (let d = 1; d <= 5; d++) {
    for (const sgn of [-1, 1]) {
      const gy = iy + sgn * d * DY
      if (gy > sy + 1 && gy < sy + sh - 1) {
        ctx.beginPath()
        ctx.moveTo(sx, gy)
        ctx.lineTo(sx + sw, gy)
        ctx.stroke()
      }
    }
  }
  ctx.strokeStyle = 'rgba(110,220,160,0.32)'
  ctx.lineWidth = 0.9
  ctx.beginPath()
  ctx.moveTo(sx, iy)
  ctx.lineTo(sx + sw, iy)
  ctx.stroke()

  if (t) {
    const amp = DY * PEAK_GRID
    const wx = sx + 4
    const ww = sw - 8
    ctx.save()
    ctx.strokeStyle = t.color
    ctx.lineWidth = 1.9
    ctx.lineJoin = 'round'
    ctx.shadowColor = t.color
    ctx.shadowBlur = 7
    ctx.beginPath()
    const steps = Math.ceil(ww)
    for (let i = 0; i <= steps; i++) {
      const u = i / steps
      const px = wx + ww * u
      const yy = iy - amp * waveValue(showId, u * BASE_FREQ * SCOPE_WINDOW_S)
      if (i === 0) ctx.moveTo(px, yy)
      else ctx.lineTo(px, yy)
    }
    ctx.stroke()
    ctx.restore()
  } else {
    ctx.strokeStyle = 'rgba(124,255,178,0.5)'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(sx + 4, iy)
    ctx.lineTo(sx + sw - 4, iy)
    ctx.stroke()
    txt(ctx, '点音色键 → 示波器显示波形', sx + sw / 2, iy - 8, 'rgba(170,240,205,0.7)', 8.0, 'center', 700)
  }
  ctx.restore()
  pillText(ctx, '0 ms', sx + 4, sy + sh - 6.5, 'rgba(200,230,201,0.8)', 5.6, 'left', 700, MONO)
  pillText(ctx, '20 ms · 8.8 个波', sx + sw - 4, sy + sh - 6.5, 'rgba(200,230,201,0.8)', 5.6, 'right', 700, MONO)

  txt(ctx, '时基 2 ms/格（满屏 20 ms）· 峰高 4 格（振幅相同）· 440 Hz · 8.8 个波', x0 + 12, y0 + ch - 7, '#78909C', 7.3, 'left', 600)
  ctx.restore()
}

function drawInfoCard(ctx, s, playId) {
  const x0 = 0
  const y0 = -180
  const cw = 344
  const ch = 82
  const id = playId || s.lastId || s.sel
  const t = timbreOf(id)
  const live = !!playId
  ctx.save()
  rr(ctx, x0, y0, cw, ch, 10)
  const pg = ctx.createLinearGradient(0, y0, 0, y0 + ch)
  pg.addColorStop(0, '#16252F')
  pg.addColorStop(1, '#0B1319')
  ctx.fillStyle = pg
  ctx.fill()
  ctx.strokeStyle = live ? '#FFB74D' : s.lastId ? 'rgba(102,187,106,0.7)' : 'rgba(120,160,185,0.45)'
  ctx.lineWidth = live ? 1.8 : 1.2
  ctx.stroke()

  txt(ctx, '🔊 音色识别', x0 + 12, y0 + 12, '#CFE3F2', 9.8, 'left', 800)
  txt(ctx, `${BASE_FREQ} Hz · 峰高 4 格（音调、响度相同）`, x0 + cw - 12, y0 + 12, '#90A4AE', 7.6, 'right', 700)

  if (!s.lastId && !live) {
    txt(ctx, '— —', x0 + 12, y0 + 31, '#78909C', 12, 'left', 800, MONO)
    txt(ctx, '接好信号线后点音源盒上的音色键：听一听、看波形', x0 + 12, y0 + 46, '#90A4AE', 8.2, 'left', 700)
  } else {
    txt(ctx, `发声体：${t.sourceLong}`, x0 + 12, y0 + 28, '#B0BEC5', 8.2, 'left', 700)
    txt(ctx, `波形：${t.wave} · ${t.shape}`, x0 + 12, y0 + 41, '#B0BEC5', 8.2, 'left', 700)
    txt(ctx, `音色：${t.timbreWord}`, x0 + 12, y0 + 60, t.color, 13.0, 'left', 800)
    txt(ctx, `谐波：${t.harmonics}`, x0 + cw - 12, y0 + 60, '#DCE8F0', 8.4, 'right', 800)
  }
  txt(ctx, '音调、响度相同时，波形形状（谐波组成）不同 → 音色不同', x0 + 12, y0 + ch - 7, '#78909C', 7.3, 'left', 600)
  ctx.restore()
}

/* ================= 场景总绘制 ================= */
function summaryText(s) {
  if (s.phase === 'build') return '先把器材按顺序装好：音色音源盒 → 示波器 → 信号线（BNC）'
  if (s.playing) {
    const t = timbreOf(s.playing.id)
    return `正在播放 ${t.wave}（${t.source}）：${t.shapeLong} → 谐波${t.harmonics} → 音色${t.timbreWord}`
  }
  if (s.rows.length >= TIMBRE_IDS.length) {
    return '四种音色都是 440 Hz、峰高 4 格（音调、响度相同），波形形状与谐波组成不同 → 音色不同；音色由发声体材料、结构决定'
  }
  if (s.lastId) {
    const t = timbreOf(s.lastId)
    return `${t.wave}（${t.source}）：${t.shapeLong}，${t.harmonics} → 音色${t.timbreWord}；频率 440 Hz、峰高 4 格不变`
  }
  return '依次点音源盒上的音色键（正弦 / 方波 / 三角 / 锯齿）：都是 440 Hz、峰高 4 格，听音色、看波形'
}

function drawScene(ctx, s, W, clock) {
  const inst = s.installed
  const ox = W > 760 ? 110 : 0
  const playingNow = !!(s.playing && clock - s.playing.t0 < s.playing.dur + 0.05)
  const playId = playingNow ? s.playing.id : null
  const showId = playId || s.lastId

  drawRoom(ctx, W, DESIGN_H)
  drawDesk(ctx)

  /* ---- 桌面器材（按安装顺序） ---- */
  if (inst.scope) drawScopeDevice(ctx, s, playId, showId, clock)
  if (inst.box) drawSourceBox(ctx, s, playId, clock)
  if (inst.cable) drawCable(ctx)
  else if (inst.scope && inst.box) drawGhostCable(ctx, clock)

  /* ---- 未安装器材的虚线框：下一个要装的画得又亮又大，点它即可放上 ---- */
  const nextPart = ORDER.find(k => !inst[k])
  if (!inst.scope) {
    const isNext = nextPart === 'scope'
    drawGhostBox(
      ctx, SCOPE_CX, (SCOPE_TOP + TABLE_Y) / 2, SCOPE_W, SCOPE_H,
      `${isNext ? '② ' : ''}示波器（30×19 cm）`, clock,
      isNext ? `点这里放上示波器（或点右侧橙色按钮）` : '第 2 步',
    )
  }
  if (!inst.box) {
    const isNext = nextPart === 'box'
    drawGhostBox(
      ctx, BOX_CX, (BOX_TOP + TABLE_Y) / 2, BOX_W, BOX_H,
      `${isNext ? '① ' : ''}音色音源盒（16×11 cm）`, clock,
      isNext ? '点这里放上（或点右侧按钮）' : '第 1 步',
    )
  }

  /* ---- 顶部两张卡：示波器读数 + 音色识别 ---- */
  if (inst.scope) {
    drawScopeCard(ctx, s, showId, !!playId)
    drawInfoCard(ctx, s, playId)
  } else {
    drawGhostBox(ctx, -182, -139, 324, 82, '示波器读数（波形）', clock)
    drawGhostBox(ctx, 172, -139, 344, 82, '音色识别（谐波）', clock)
  }

  /* ---- 底部说明两行（按阶段换文案） ---- */
  if (s.phase === 'build') {
    txt(ctx, `① 点右侧橙色按钮「${NEXT_BTN[ORDER.find(k => !inst[k]) || 'box']}」，或直接点桌上那个又亮又大的虚线框（1 cm = ${PX_PER_CM} px，全程 1:1）`, 0, 184, '#FFE0B2', 8.8, 'center', 700)
    txt(ctx, '按顺序装好 3 件器材：音色音源盒（4 个音色键）→ 示波器 → 信号线（BNC）；每放好一件，下一件会自动变亮提示', 0, 200, '#90A4AE', 8.0, 'center', 600)
  } else {
    txt(ctx, `音色音源盒 16×11 cm（4 键均 440 Hz、响度均衡）· 示波器 30×19 cm（2 ms/格 · 满屏 20 ms · 8.8 个波）· 1 cm = ${PX_PER_CM} px（全程 1:1）`, 0, 184, '#CFD8DC', 8.4, 'center', 700)
    txt(ctx, '点音源盒上的音色键（或右侧按钮）：听音色、看波形 → 记录波形形状与谐波组成 · 四种音色峰高都是 4 格（振幅相同 → 响度相同）', 0, 200, '#78909C', 8.0, 'center', 600)
  }

  /* ---- 顶部阶段标题 ---- */
  const count = ORDER.filter(k => inst[k]).length
  const head = s.phase === 'build'
    ? (count === 0 ? `① 开始：点一下桌上亮着的虚线框，或点右侧橙色按钮「${NEXT_BTN.box}」` : `① 装器材（${count}/3）：下一步 —— ${NEXT_BTN[nextPart] || ''}`)
    : playId
      ? `② 正在发声：${timbreOf(playId).wave}（${timbreOf(playId).source}）→ 听一听、看示波器波形`
      : s.lastId
        ? '② 对比不同音色：再点其他音色键，看波形哪里不同'
        : '② 点音源盒上的音色键（或右侧按钮）：听音色、看波形'
  txt(ctx, head, -344 + ox, -214, '#E8F1F6', 13, 'left', 800)
  txt(
    ctx,
    s.phase === 'build'
      ? `装配顺序：${ORDER_TEXT}`
      : '音色由发声体的材料、结构决定：音调（疏密）和响度（峰高）相同时，波形形状（谐波结构）不同 → 音色不同 · 1 cm = 10 px（全程 1:1）',
    -344 + ox, -194, '#90A4AE', 8.6, 'left', 600,
  )
  const allDone = s.rows.length >= TIMBRE_IDS.length
  tagRight(ctx, 344, -222, playId ? '● 正在发声' : allDone ? '● 已测完' : s.lastId ? '● 已记录 · 可换音色' : '○ 待发声', {
    bg: playId ? 'rgba(255,152,0,0.45)' : s.lastId ? 'rgba(27,94,32,0.55)' : 'rgba(38,50,56,0.7)',
    stroke: playId ? '#FFB74D' : s.lastId ? '#66BB6A' : 'rgba(120,144,156,0.5)',
    color: playId ? '#FFE0B2' : s.lastId ? '#B9F6CA' : '#90A4AE',
    fs: 9.4, h: 19,
  })

  /* ---- 底部结论胶囊 ---- */
  const sum = summaryText(s)
  ctx.save()
  ctx.font = `700 10.3px ${FONT}`
  const rawW = ctx.measureText(sum).width
  const sumFs = rawW + 32 > 696 ? Math.max(7.2, (10.3 * (696 - 32)) / rawW) : 10.3
  ctx.font = `700 ${sumFs}px ${FONT}`
  const sumW = Math.min(696, ctx.measureText(sum).width + 32)
  ctx.restore()
  chip(ctx, 0, 220, sumW, 26, sum, {
    fill: 'rgba(10,16,20,0.9)',
    stroke: 'rgba(120,160,185,0.45)',
    color: '#DCE8F0',
    fs: sumFs,
  })
}

/* ================= React 组件 ================= */

export default function NbSoundTimbreLab() {
  const canvasRef = useRef(null)
  const animRef = useRef(null)
  const toneRef = useRef(null)
  const compact = useCompactUI()
  const [portrait, setPortrait] = useState(() => typeof window !== 'undefined'
    && window.matchMedia('(orientation: portrait)').matches)
  const [, setUi] = useState(0)
  const bump = () => setUi(v => v + 1)
  const lastKey = useRef('')
  const R_ = useRef({ k: 1, W: DESIGN_W, H: DESIGN_H })

  const S_ = useRef({
    phase: 'build',
    installed: { box: false, scope: false, cable: false },
    msg: INIT_MSG,
    sel: 'sine',
    playing: null,
    lastId: null,
    rows: [],
    clock: 0,
  })

  function getTone() {
    if (!toneRef.current) toneRef.current = createTimbreTone()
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
      if (s.playing && (clock - s.playing.t0) * 1000 >= s.playing.dur * 1000 + 60) {
        s.playing = null
      }

      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.restore()
      ctx.save()
      ctx.translate(R.current.W / 2, R.current.H / 2)
      drawScene(ctx, s, R.current.W, clock)
      ctx.restore()

      const count = ORDER.filter(k => s.installed[k]).length
      const key = `${s.phase}|${count}|${s.msg}|${s.playing ? 'p' + s.playing.id : ''}|${s.lastId || ''}|${s.sel}|${s.rows.length}`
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
      if (toneRef.current) toneRef.current.close()
      toneRef.current = null
    }
  }, [])

  /* ---------------- 操作 ---------------- */

  function playTimbre(id) {
    const s = S_.current
    if (s.phase !== 'run') return
    if (!TIMBRE_IDS.includes(id)) return
    const tone = getTone()
    tone.unlock()
    tone.play(id, { dur: PLAY_S })
    const t = timbreOf(id)
    s.sel = id
    s.lastId = id
    s.playing = { id, t0: performance.now() / 1000, dur: PLAY_S }
    const row = {
      key: `t:${id}`, wave: t.wave, harm: HARM_SHORT[id], timbre: t.timbreShort,
    }
    const i = s.rows.findIndex(r => r.key === row.key)
    if (i >= 0) s.rows[i] = row
    else s.rows.push(row)
    s.rows.sort((a, b) => TIMBRE_IDS.indexOf(a.key.slice(2)) - TIMBRE_IDS.indexOf(b.key.slice(2)))
    s.msg = `♪ 播放 ${t.wave}（${t.source}）：${t.shapeLong}，${t.harmonics} → 音色${t.timbreWord}。`
    bump()
  }

  function installPart(key) {
    const s = S_.current
    if (s.phase !== 'build' || s.installed[key]) return
    const next = ORDER.find(k => !s.installed[k])
    if (key !== next) {
      s.msg = `「${PART_INFO[key].name}」先等等：要先装「${PART_INFO[next].name}」（第 ${ORDER.indexOf(next) + 1} 个）。顺序是 ${ORDER_TEXT}。`
      bump()
      return
    }
    s.installed[key] = true
    s.msg = INSTALL_MSG[key]
    const left = ORDER.filter(k => !s.installed[k])
    if (!left.length) s.phase = 'run'
    bump()
  }

  function installNext() {
    const s = S_.current
    if (s.phase !== 'build') return
    const next = ORDER.find(k => !s.installed[k])
    if (next) installPart(next)
  }

  function resetAll() {
    const s = S_.current
    s.phase = 'build'
    s.installed = { box: false, scope: false, cable: false }
    s.msg = INIT_MSG
    s.sel = 'sine'
    s.playing = null
    s.lastId = null
    s.rows = []
    if (toneRef.current) toneRef.current.stop()
    lastKey.current = ''
    bump()
  }

  /* ---------------- 画布指针：点音源盒上的 4 个音色键 ---------------- */
  function toDesign(e) {
    const c = canvasRef.current
    const r = c.getBoundingClientRect()
    const k = R_.current.k || 1
    return { x: (e.clientX - r.left - r.width / 2) / k, y: (e.clientY - r.top - r.height / 2) / k }
  }

  const keyAt = (p) => {
    for (let i = 0; i < TIMBRES.length; i++) {
      const r = keyRect(i)
      if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) return TIMBRES[i].id
    }
    return null
  }

  const onClick = (e) => {
    const s = S_.current
    const p = toDesign(e)
    if (s.phase === 'build') {
      /* 装器材阶段：直接点桌上亮着的虚线框（或任何未装的虚线框）都能装 */
      const next = ORDER.find(k => !s.installed[k])
      if (!next) return
      if (GHOST_RECT[next] && inGhost(GHOST_RECT[next], p)) { installPart(next); return }
      if (next === 'cable' && p.y > 40 && p.y < TABLE_Y + 14) { installPart('cable'); return }
      for (const k of ORDER) {
        if (s.installed[k] || k === next || !GHOST_RECT[k]) continue
        if (inGhost(GHOST_RECT[k], p)) { installPart(k); return }
      }
      return
    }
    if (!s.installed.box) return
    const id = keyAt(p)
    if (id) playTimbre(id)
  }

  const onMove = (e) => {
    const c = canvasRef.current
    const s = S_.current
    if (!c) return
    const p = toDesign(e)
    if (s.phase === 'build') {
      const next = ORDER.find(k => !s.installed[k])
      const overNext = next && (GHOST_RECT[next] ? inGhost(GHOST_RECT[next], p) : (p.y > 40 && p.y < TABLE_Y + 14))
      const overOther = ORDER.some(k => !s.installed[k] && k !== next && GHOST_RECT[k] && inGhost(GHOST_RECT[k], p))
      c.style.cursor = overNext || overOther ? 'pointer' : 'default'
      return
    }
    if (!s.installed.box) {
      c.style.cursor = 'default'
      return
    }
    c.style.cursor = keyAt(p) ? 'pointer' : 'default'
  }

  /* ---------------- 渲染 ---------------- */
  const s = S_.current
  const inst = s.installed
  const nextPart = ORDER.find(k => !inst[k])
  const compactSide = compact && !portrait
  const rows = s.rows
  const allDone = rows.length >= TIMBRE_IDS.length
  const playing = !!s.playing
  const curId = (s.playing && s.playing.id) || s.lastId || s.sel
  const cur = timbreOf(curId)

  const statusHeading = s.phase === 'build'
    ? (ORDER.filter(k => inst[k]).length === 0 ? '🔧 先装「音色音源盒」' : '🔧 装配中')
    : playing
      ? '♪ 正在发声'
      : s.lastId ? '✓ 已记录音色' : '✓ 已装好 · 待发声'

  return (
    <div className="tim" style={{ ...styles.wrap, ...(compact && portrait ? styles.wrapStack : null) }}>
      <div className="tim-canvas" style={{ ...styles.pane, ...(compact && portrait ? styles.paneStack : null) }}>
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
        className="tim-bench"
        style={{
          ...styles.bench,
          ...(compact ? (portrait ? styles.benchStack : styles.benchCompact) : null),
        }}
      >
        <div style={styles.benchHead}>
          <span style={{ ...styles.benchTitle, ...(compact ? { fontSize: 12 } : null) }}>🧰 器材台</span>
          <span style={{ ...styles.benchSub, ...(compact ? { fontSize: 9 } : null) }}>
            {s.phase === 'build' ? (compact ? '' : '点橙色「▶」按钮开始') : (compact ? '点音色 · 听声看波形' : '点音色键、听声、看波形')}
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
                className={`tim-part${on ? ' is-on' : ''}${isNext ? ' is-next' : ''}`}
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
            className="tim-primary tim-start"
            data-act="build"
            style={{ ...styles.startBtn, ...(compact ? { padding: '6px 4px', fontSize: 11.5 } : null) }}
            onClick={installNext}
          >
            ▶ {NEXT_BTN[nextPart || 'box']}
          </button>
        )}

        <div
          style={{
            ...styles.buildStatus,
            ...(compact ? { padding: '5px 7px', fontSize: 9.5, lineHeight: 1.5, gap: 1 } : null),
          }}
          data-role="status"
        >
          <b style={{ color: s.phase === 'build' ? '#EF6C00' : playing ? '#C62828' : '#2E7D32', fontSize: compact ? 10.5 : 11 }}>
            {statusHeading}
          </b>
          <span style={{ color: '#546E7A', lineHeight: 1.55 }}>{s.msg}</span>
        </div>

        {s.phase === 'run' && (
          <>
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, whiteSpace: 'nowrap', ...(compact ? { fontSize: 9.5 } : null) }}>{compact ? '🎹 音色键' : '🎹 音色键（都是 440 Hz）'}</span>
                <b style={{ ...styles.ctlVal, color: cur.color, whiteSpace: 'nowrap', ...(compact ? { fontSize: 9.5 } : null) }}>{cur.wave} · {cur.timbreShort}</b>
              </div>
              <div style={{ ...styles.keyGrid, ...(compact ? { gap: 3 } : null) }}>
                {TIMBRES.map(t => {
                  const on = curId === t.id
                  const isPlaying = playing && s.playing.id === t.id
                  return (
                    <button
                      key={t.id}
                      type="button"
                      data-timbre={t.id}
                      className={`tim-key${on ? ' is-on' : ''}${isPlaying ? ' is-playing' : ''}`}
                      style={{
                        ...(compact ? styles.timKeySmall : styles.timKey),
                        ...(on ? { borderColor: t.color, background: `${t.color}1f` } : null),
                        ...(isPlaying ? { boxShadow: `0 0 0 2px ${t.color}66` } : null),
                      }}
                      onClick={() => playTimbre(t.id)}
                    >
                      <i style={{ ...styles.keyDot, background: t.color }} />
                      <span style={{ flex: 1, textAlign: 'left' }}>
                        <b style={{ color: on ? '#1F2A32' : '#37474F' }}>{t.wave}</b>
                        <em style={{ ...styles.keySrc, color: on ? '#455A64' : '#90A4AE' }}>{t.source.replace('（近似）', '')}</em>
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            <button
              type="button"
              className="tim-primary"
              data-act="play"
              style={{ ...styles.primary, ...(compact ? { padding: '6px 4px', fontSize: 11.5 } : null) }}
              onClick={() => playTimbre(s.sel)}
            >
              {playing ? `♪ 正在发声：${timbreOf(s.playing.id).wave}…` : `▶ 播放：${timbreOf(s.sel).wave}（${timbreOf(s.sel).source}）`}
            </button>

            <div style={styles.readRow}>
              {[
                { label: '音调（频率）', value: `${BASE_FREQ} Hz`, color: '#455A64' },
                { label: '响度（峰高）', value: `${PEAK_GRID} 格`, color: '#E65100' },
                { label: '音色', value: s.lastId ? timbreOf(s.lastId).timbreShort : '—', color: '#2E7D32' },
              ].map(c => (
                <div key={c.label} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8.5 } : null) }}>
                  <span>{c.label}</span>
                  <b style={{ color: c.color, fontSize: compact ? 10 : 12 }}>{c.value}</b>
                </div>
              ))}
            </div>

            {!compact && (
              <div style={styles.tipBox}>
                💡 <b>控制变量</b>：四种音色的音调（440 Hz）和响度（峰高 4 格）都相同，只有波形形状（谐波组成）不同 → 音色不同。音色由发声体的材料、结构决定。
              </div>
            )}

            <div style={styles.tableBox}>
              <div style={styles.tableTitle}>📒 观察记录</div>
              <table style={{ ...styles.table, ...(compact ? { fontSize: 8.8 } : null) }}>
                <thead>
                  <tr>
                    <th style={styles.th}>波形</th>
                    <th style={styles.th}>谐波</th>
                    {!compact && <th style={styles.th}>音色</th>}
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={compact ? 2 : 3} style={styles.tdEmpty}>
                        依次点 4 个音色键 → 记录波形、谐波组成与音色特点
                      </td>
                    </tr>
                  )}
                  {rows.map(r => (
                    <tr key={r.key}>
                      <td style={{ ...styles.td, fontWeight: 700, color: '#37474F' }}>{r.wave}</td>
                      <td style={{ ...styles.td, color: '#1565C0', fontWeight: 700 }}>{r.harm}</td>
                      {!compact && <td style={{ ...styles.td, color: '#2E7D32', fontWeight: 700 }}>{r.timbre}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {allDone && (
              <div style={styles.conclusion} data-role="conclusion">
                <b style={{ color: '#2E7D32' }}>结论：</b>四种音色都是 440 Hz、峰高 4 格（音调、响度相同），波形形状（谐波组成）不同 → 音色不同；音色由发声体的材料、结构决定。
              </div>
            )}
          </>
        )}

        <button type="button" className="tim-reset" style={styles.resetBtn} onClick={resetAll}>↺ 重新开始</button>
      </aside>
    </div>
  )
}

/* ================= 卡片缩略图 ================= */

function drawThumb(ctx, kind) {
  ctx.clearRect(0, 0, 96, 44)
  if (kind === 'box') {
    /* 音色音源盒：小盒 + 4 色键 + 喇叭 */
    ctx.fillStyle = '#27323C'
    ctx.beginPath()
    ctx.roundRect(24, 5, 48, 34, 4)
    ctx.fill()
    ctx.strokeStyle = '#5B6C7A'
    ctx.lineWidth = 1.2
    ctx.stroke()
    /* 喇叭 */
    ctx.beginPath()
    ctx.arc(34, 14, 4.5, 0, Math.PI * 2)
    ctx.fillStyle = '#0E1419'
    ctx.fill()
    ctx.strokeStyle = '#7E909E'
    ctx.lineWidth = 0.9
    ctx.stroke()
    ctx.fillStyle = '#9FB0BE'
    ctx.beginPath()
    ctx.arc(34, 14, 1.2, 0, Math.PI * 2)
    ctx.fill()
    /* 4 色键 */
    const cs = ['#4FC3F7', '#FFD54F', '#69F0AE', '#FF8A80']
    for (let i = 0; i < 4; i++) {
      ctx.beginPath()
      ctx.roundRect(44, 10 + i * 7, 23, 4.6, 1.5)
      ctx.fillStyle = cs[i]
      ctx.fill()
      ctx.fillStyle = 'rgba(10,16,22,0.85)'
      ctx.beginPath()
      ctx.arc(48, 12.3 + i * 7, 1.1, 0, Math.PI * 2)
      ctx.fill()
    }
  } else if (kind === 'scope') {
    /* 示波器：小屏 + 绿波形 + 旋钮 */
    ctx.fillStyle = '#2C3843'
    ctx.beginPath()
    ctx.roundRect(10, 6, 74, 32, 4)
    ctx.fill()
    ctx.strokeStyle = '#0E1419'
    ctx.lineWidth = 1.2
    ctx.stroke()
    ctx.fillStyle = '#0B1A14'
    ctx.beginPath()
    ctx.roundRect(14, 9, 46, 26, 2.5)
    ctx.fill()
    ctx.strokeStyle = 'rgba(110,210,160,0.6)'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.strokeStyle = '#7CFFB2'
    ctx.lineWidth = 1.7
    ctx.beginPath()
    for (let i = 0; i <= 42; i++) {
      const x = 17 + i
      const y = 22 - 8.5 * Math.sin(((x - 17) / 42) * 8.8 * 2 * Math.PI)
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
    /* 旋钮 + BNC */
    ctx.fillStyle = '#6C7B88'
    ctx.strokeStyle = '#0E1419'
    ctx.lineWidth = 0.9
    for (const cy of [14, 24]) {
      ctx.beginPath()
      ctx.arc(69, cy, 3.8, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }
    ctx.beginPath()
    ctx.arc(69, 34, 3.2, 0, Math.PI * 2)
    ctx.fillStyle = '#C8D2DA'
    ctx.fill()
    ctx.stroke()
  } else {
    /* BNC 信号线：弯曲线 + 两端银色插头 */
    ctx.strokeStyle = '#0C1217'
    ctx.lineWidth = 4.4
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(22, 12)
    ctx.bezierCurveTo(30, 40, 62, 40, 74, 12)
    ctx.stroke()
    ctx.strokeStyle = '#3A4A56'
    ctx.lineWidth = 2.1
    ctx.beginPath()
    ctx.moveTo(22, 12)
    ctx.bezierCurveTo(30, 40, 62, 40, 74, 12)
    ctx.stroke()
    for (const px of [22, 74]) {
      ctx.fillStyle = '#D3DBE1'
      ctx.beginPath()
      ctx.roundRect(px - 4.5, 6, 9, 8, 1.8)
      ctx.fill()
      ctx.strokeStyle = '#1B242C'
      ctx.lineWidth = 1
      ctx.stroke()
    }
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
  startBtn: {
    width: '100%', border: '2px solid #E65100', background: 'linear-gradient(180deg, #FFB74D, #FB8C00)',
    color: '#fff', borderRadius: 10, padding: '10px 6px', fontSize: 13.5, fontWeight: 900,
    cursor: 'pointer', fontFamily: 'inherit', boxShadow: '0 4px 14px rgba(251,140,0,0.45)', flexShrink: 0,
    textShadow: '0 1px 2px rgba(120,50,0,0.35)',
  },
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
  ctlBox: {
    display: 'flex', flexDirection: 'column', gap: 5, background: '#F8FAFC', border: '1px solid #E3EAF2',
    borderRadius: 8, padding: '5px 7px 6px',
  },
  ctlHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  ctlLabel: { fontSize: 10.2, fontWeight: 800, color: '#37474F' },
  ctlVal: { fontSize: 10.2, fontWeight: 800 },
  keyGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 },
  timKey: {
    display: 'flex', alignItems: 'center', gap: 5, borderWidth: 1.5, borderStyle: 'solid', borderColor: '#CFD8DC', background: '#fff', color: '#263238',
    borderRadius: 7, padding: '4px 5px', fontSize: 10.2, cursor: 'pointer', fontFamily: 'inherit', lineHeight: 1.2,
  },
  timKeySmall: {
    display: 'flex', alignItems: 'center', gap: 4, borderWidth: 1.5, borderStyle: 'solid', borderColor: '#CFD8DC', background: '#fff', color: '#263238',
    borderRadius: 6, padding: '3px 4px', fontSize: 9, cursor: 'pointer', fontFamily: 'inherit', lineHeight: 1.15,
  },
  keyDot: { width: 8, height: 8, borderRadius: 999, flex: '0 0 8px', display: 'inline-block' },
  keySrc: { display: 'block', fontStyle: 'normal', fontSize: 8.4, fontWeight: 600 },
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
    background: '#F1F8E9', border: '1px solid #A5D6A7', borderRadius: 8, padding: '6px 8px',
    fontSize: 10.2, color: '#33691E', lineHeight: 1.6,
  },
  resetBtn: {
    width: '100%', border: '1px solid #CFD8DC', background: '#fff', color: '#546E7A', borderRadius: 8,
    padding: '6px 6px', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0,
  },
}