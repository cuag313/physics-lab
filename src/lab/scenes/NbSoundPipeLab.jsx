import { useEffect, useRef, useState } from 'react'
import { useCompactUI } from '../utils/compactUI'
import {
  V_SOUND, PIPE_DEFAULT, PIPE_TYPES,
  L_MIN, L_MAX, L_STEP, L_DEFAULT,
  DRIVE_MIN, DRIVE_MAX, DRIVE_STEP, DRIVE_DEFAULT,
  AMP_PEAK_PX, CHART_AMP_MAX, SWEEP_DURATION,
  pipeTypeOf, harmonicsOf, baseFreq, wavelengthOf,
  modeAmpsNorm, pipeAmpNorm, nearestHarmonic,
  snapFreq, sweepRange, sweepFreqAt, shapeAt,
  nodePositions, antinodePositions, modeShapeText,
} from './soundPipeModel'
import { createPipeTone } from './pipeTone'

/**
 * NbSoundPipeLab — 「管内驻波」Tab2 自己动手：共鸣管写实实验台（720×480）
 *
 * 1:1 实物还原（1 cm = 4 px）：
 *   - 木质刻度底座 105 × 5.5 cm，顶面 0~100 cm 刻度尺（分度 1 cm = 4 px）
 *   - 透明亚克力共鸣管：外径 Ø5 cm（半高 10 px）、内径 Ø4.4 cm（半高 8.8 px），
 *     左端开口固定在 0 cm（x = −300），右端（活塞/管口）随管长 L ∈ [0.30, 1.00] m 移动（x = −300 + 400L）
 *   - 闭管：右端插软塞作为封闭端（波节）；开管：两端开口（均为波腹）；左端管口外放 Ø5 cm 扬声器（不封管口）
 *   - 音频信号发生器 42.5 × 14 cm（170 × 56 px）：面板 LCD 显示输出频率 f，旋钮，红黑导线接到扬声器
 *   - 物理模型：v = 340 m/s（约 15 ℃ 空气）；开管 f₁ = v/(2L)、谐波 n = 1,2,3…（含偶次）；
 *     闭管 f₁ = v/(4L)、谐波 n = 1,3,5…（只含奇次）；λ_n = 2L/n（开管）、4L/n（闭管）；
 *     驱动频率与允许谐波的相对偏差 ≤ 1% 判为驻波（共振），总振幅按各允许谐波的共振线型叠加（ζ = 0.04），
 *     管内位移驻波曲线 ∑A_n·shape(n,u)·cos(ωt) 慢动示意
 *
 * 装配顺序：刻度底座 → 透明共鸣管 → 扬声器 → 信号发生器（点橙色按钮或点画布虚线框均可）。
 */

const DESIGN_W = 720
const DESIGN_H = 480
const FONT = '"Microsoft YaHei", sans-serif'
const MONO = '"Consolas","Courier New",monospace'

const PX_PER_CM = 4 // 1 cm = 4 px
const TUBE_Y = 42 // 管中心线
const R_OUT = 10 // 外半径 2.5 cm → Ø5 cm
const R_IN = 8.8 // 内半径 2.2 cm → Ø4.4 cm
const CM0_X = -300 // 0 cm / 左端开口
const cmToX = cm => CM0_X + cm * PX_PER_CM
const xBOf = L => cmToX(L * 100)
const BOARD = { x0: -310, x1: 110, top: 58, bottom: 80 } // 105 × 5.5 cm 木质底座
const TABLE_Y = 80
const DESK_BOTTOM = 150
const SPK = { x0: -356, x1: -312, top: 20, bottom: 64 } // 11 × 11 cm 扬声器箱
const GEN = { x0: 150, x1: 320, top: 24, bottom: 80 } // 42.5 × 14 cm 音频信号发生器
const CHART_CARD = { x: -344, y: -180, w: 326, h: 82 }
const READ_CARD = { x: -6, y: -180, w: 350, h: 82 }
const VIS_HZ = 1.8 // 画面驻波慢动频率（Hz）

const ORDER = ['rail', 'tube', 'speaker', 'gen']
const PART_INFO = {
  rail: { name: '刻度底座', tip: '木质底座 105×5.5 cm + 0~100 cm 刻度尺（分度 1 cm = 4 px），管长 L 可直接读出' },
  tube: { name: '透明共鸣管', tip: '亚克力管 Ø5 cm（内径 Ø4.4 cm），左端开口，右端可插软塞（闭管）或取下（开管），管长 L 0.30~1.00 m' },
  speaker: { name: '扬声器', tip: 'Ø5 cm 小扬声器对着左管口（不封管口），把信号发生器的电信号变成声波送进管内' },
  gen: { name: '信号发生器', tip: '音频信号发生器：输出频率 f 可调（50~2000 Hz），面板显示实时频率，红黑导线接扬声器' },
}
const GHOST_TXT = { rail: '① 刻度底座', tube: '② 透明共鸣管', speaker: '③ 扬声器', gen: '④ 信号发生器' }
const GHOST_RECT = {
  rail: [-100, 69, 432, 34],
  tube: [-100, 40, 424, 40],
  speaker: [-326, 42, 64, 66],
  gen: [235, 52, 182, 68],
}
const INSTALL_MSG = {
  rail: '✓ 刻度底座放好了（木质底座 105 cm + 0~100 cm 刻度尺，分度 1 cm）：接着放透明共鸣管。',
  tube: '✓ 透明共鸣管放好了（外径 Ø5 cm、内径 Ø4.4 cm；左端在 0 cm 开口，右端软塞可插可取）：接着装扬声器。',
  speaker: '✓ 扬声器装好了（Ø5 cm 喇叭对着左管口，不封住管口）：最后接上信号发生器。',
  gen: '✓ 信号发生器接好了（红黑导线已接扬声器）：器材齐了！选管型（开管/闭管）、调管长 L 与声源频率 f，点「▶ 开始发声」找驻波。',
}
const ORDER_TEXT = '刻度底座 → 透明共鸣管 → 扬声器 → 信号发生器'
const NEXT_BTN = {
  rail: '① 放上「刻度底座」', tube: '② 放上「透明共鸣管」', speaker: '③ 装上「扬声器」', gen: '④ 接上「信号发生器」',
}
const INIT_MSG = `点右侧橙色按钮「${NEXT_BTN.rail}」，或直接点画布上亮着的虚线框开始装配。顺序：${ORDER_TEXT}。`

const clamp01 = v => Math.max(0, Math.min(1, v))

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
function fitFs(ctx, text, maxW, baseFs, minFs, weight = 700) {
  ctx.save()
  ctx.font = `${weight} ${baseFs}px ${FONT}`
  const w = ctx.measureText(text).width
  ctx.restore()
  return w > maxW ? Math.max(minFs, (baseFs * maxW) / w) : baseFs
}
function tag(ctx, x, y, text, {
  bg = 'rgba(20,32,40,0.88)', stroke = 'rgba(120,160,185,0.5)', color = '#CFD8DC', fs = 10, h = 21, padX = 9,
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
function bracket(ctx, x1, x2, y, color = '#FFB74D') {
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = 1.3
  ctx.beginPath()
  ctx.moveTo(x1, y + 4)
  ctx.lineTo(x1, y)
  ctx.lineTo(x2, y)
  ctx.lineTo(x2, y + 4)
  ctx.stroke()
  ctx.restore()
}

/* ================= 背景：夜间实验室 + 桌面 ================= */
function drawRoom(ctx, W, H) {
  const lx = -Math.max(360, W / 2 + 10)
  const rx = Math.max(360, W / 2 + 10)
  const top = -Math.max(240, H / 2 + 10)
  const bot = Math.max(240, H / 2 + 10)
  const g = ctx.createLinearGradient(0, top, 0, bot)
  g.addColorStop(0, '#1F2B36')
  g.addColorStop(0.55, '#16202A')
  g.addColorStop(1, '#0E151C')
  ctx.fillStyle = g
  ctx.fillRect(lx, top, rx - lx, bot - top)
  const rg = ctx.createRadialGradient(-30, 50, 30, -30, 50, 470)
  rg.addColorStop(0, 'rgba(110,160,200,0.20)')
  rg.addColorStop(1, 'rgba(110,160,200,0)')
  ctx.fillStyle = rg
  ctx.fillRect(lx, top, rx - lx, bot - top)
}

function drawDesk(ctx) {
  const x0 = -720
  const x1 = 720
  const w = x1 - x0
  const wg = ctx.createLinearGradient(0, TABLE_Y - 2, 0, DESK_BOTTOM)
  wg.addColorStop(0, '#C68B52')
  wg.addColorStop(0.16, '#AE7440')
  wg.addColorStop(0.55, '#8F5A2E')
  wg.addColorStop(1, '#6F4420')
  ctx.fillStyle = wg
  ctx.fillRect(x0, TABLE_Y, w, DESK_BOTTOM - TABLE_Y)
  ctx.fillStyle = 'rgba(255,224,178,0.6)'
  ctx.fillRect(x0, TABLE_Y, w, 1.6)
  ctx.fillStyle = 'rgba(43,24,10,0.5)'
  ctx.fillRect(x0, DESK_BOTTOM - 1.5, w, 1.5)
  ctx.save()
  ctx.strokeStyle = 'rgba(60,32,12,0.22)'
  ctx.lineWidth = 1
  for (let i = 0; i < 5; i++) {
    const y = TABLE_Y + 10 + i * 12
    ctx.beginPath()
    ctx.moveTo(x0, y)
    for (let x = x0; x <= x1; x += 40) ctx.lineTo(x, y + Math.sin((x + i * 37) * 0.03) * 1.3)
    ctx.stroke()
  }
  ctx.restore()
  const bg = ctx.createLinearGradient(0, DESK_BOTTOM, 0, DESK_BOTTOM + 120)
  bg.addColorStop(0, '#3A2A1B')
  bg.addColorStop(0.25, '#1D1712')
  bg.addColorStop(1, '#10151A')
  ctx.fillStyle = bg
  ctx.fillRect(x0, DESK_BOTTOM, w, 320)
}

/* ================= 器材：木质刻度底座（0~100 cm） ================= */
function drawBase(ctx) {
  const { x0, x1, top, bottom } = BOARD
  const w = x1 - x0
  const h = bottom - top
  /* 桌面投影 */
  ctx.fillStyle = 'rgba(0,0,0,0.4)'
  ctx.beginPath()
  ctx.ellipse((x0 + x1) / 2, bottom + 1.5, w / 2 - 6, 4, 0, 0, Math.PI * 2)
  ctx.fill()
  /* 木质底座 */
  const g = ctx.createLinearGradient(0, top, 0, bottom)
  g.addColorStop(0, '#B9854F')
  g.addColorStop(0.3, '#9A6A3C')
  g.addColorStop(0.7, '#7B5230')
  g.addColorStop(1, '#5A3A20')
  rr(ctx, x0, top, w, h, 3)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#1B120B'
  ctx.lineWidth = 1.4
  ctx.stroke()
  ctx.fillStyle = 'rgba(255,226,180,0.5)'
  ctx.fillRect(x0 + 3, top, w - 6, 1.6)
  /* 刻度尺纸条：0~100 cm（1 cm = 4 px） */
  const sx0 = cmToX(0)
  const sx1 = cmToX(100)
  const ry0 = top + 3
  const rh = 13
  rr(ctx, sx0 - 3, ry0, sx1 - sx0 + 6, rh, 1.5)
  ctx.fillStyle = '#FBF3DF'
  ctx.fill()
  ctx.strokeStyle = '#3B2A16'
  ctx.lineWidth = 0.9
  ctx.stroke()
  ctx.strokeStyle = '#2A2018'
  for (let c = 0; c <= 100; c++) {
    const xx = cmToX(c)
    const major = c % 10 === 0
    const mid = c % 5 === 0
    ctx.lineWidth = major ? 1 : 0.65
    ctx.beginPath()
    ctx.moveTo(xx, ry0)
    ctx.lineTo(xx, ry0 + (major ? 7.5 : mid ? 5.2 : 3))
    ctx.stroke()
    if (major && c % 20 === 0) {
      txt(ctx, `${c}`, xx, ry0 + rh - 3, '#37474F', 5.2, 'center', 700, MONO)
    }
  }
  txt(ctx, 'cm', sx1 + 9, ry0 + rh / 2, '#546E7A', 6.4, 'left', 700, MONO)
}

/* ================= 器材：透明共鸣管（含软塞）+ 支架 ================= */
function drawCradles(ctx, xA, xB) {
  const xs = [xA + 36, xB - 36]
  for (const cx of xs) {
    rr(ctx, cx - 7, TUBE_Y + R_OUT - 1, 14, 9.5, 2)
    ctx.fillStyle = '#263238'
    ctx.fill()
    ctx.strokeStyle = '#0F171C'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.fillStyle = 'rgba(144,202,249,0.35)'
    ctx.fillRect(cx - 5, TUBE_Y + R_OUT - 0.5, 10, 1.2)
  }
}

function drawTube(ctx, s) {
  const xA = CM0_X
  const xB = xBOf(s.L)
  const y = TUBE_Y
  const len = xB - xA
  ctx.save()
  /* 管腔（淡蓝玻璃） */
  const gg = ctx.createLinearGradient(0, y - R_OUT, 0, y + R_OUT)
  gg.addColorStop(0, 'rgba(190,230,255,0.28)')
  gg.addColorStop(0.45, 'rgba(120,180,220,0.10)')
  gg.addColorStop(1, 'rgba(190,230,255,0.22)')
  rr(ctx, xA, y - R_OUT, len, R_OUT * 2, 3)
  ctx.fillStyle = gg
  ctx.fill()
  /* 管壁（上下） */
  ctx.fillStyle = 'rgba(200,235,255,0.55)'
  ctx.fillRect(xA, y - R_OUT, len, R_OUT - R_IN)
  ctx.fillRect(xA, y + R_IN, len, R_OUT - R_IN)
  /* 玻璃高光 */
  ctx.fillStyle = 'rgba(255,255,255,0.5)'
  ctx.fillRect(xA + 3, y - R_IN + 2.2, len - 6, 1.1)
  /* 轮廓线 */
  ctx.strokeStyle = 'rgba(160,210,240,0.85)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(xA, y - R_OUT)
  ctx.lineTo(xB, y - R_OUT)
  ctx.moveTo(xA, y + R_OUT)
  ctx.lineTo(xB, y + R_OUT)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(200,235,255,0.35)'
  ctx.lineWidth = 0.8
  ctx.beginPath()
  ctx.moveTo(xA, y - R_IN)
  ctx.lineTo(xB, y - R_IN)
  ctx.moveTo(xA, y + R_IN)
  ctx.lineTo(xB, y + R_IN)
  ctx.stroke()
  /* 左端开口椭圆 */
  ctx.beginPath()
  ctx.ellipse(xA, y, 3.2, R_OUT, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(190,230,255,0.30)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(180,225,250,0.9)'
  ctx.lineWidth = 1.2
  ctx.stroke()
  /* 右端：闭管 = 软塞（封闭端），开管 = 开口椭圆 */
  if (s.type === 'closed') {
    rr(ctx, xB - 5.5, y - R_OUT - 1.6, 8.5, R_OUT * 2 + 3.2, 2)
    const cg = ctx.createLinearGradient(0, y - R_OUT, 0, y + R_OUT)
    cg.addColorStop(0, '#D7A86E')
    cg.addColorStop(0.5, '#B98752')
    cg.addColorStop(1, '#8E6238')
    ctx.fillStyle = cg
    ctx.fill()
    ctx.strokeStyle = '#4E342E'
    ctx.lineWidth = 1.1
    ctx.stroke()
    ctx.strokeStyle = 'rgba(78,42,20,0.45)'
    ctx.lineWidth = 0.8
    ctx.beginPath()
    ctx.moveTo(xB - 2.5, y - 4.5)
    ctx.lineTo(xB + 1, y - 1.5)
    ctx.moveTo(xB - 2.5, y + 2)
    ctx.lineTo(xB + 1, y + 5)
    ctx.stroke()
  } else {
    ctx.beginPath()
    ctx.ellipse(xB, y, 3.2, R_OUT, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(190,230,255,0.22)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(180,225,250,0.9)'
    ctx.lineWidth = 1.2
    ctx.stroke()
  }
  ctx.restore()
  /* 支架 */
  drawCradles(ctx, xA, xB)
}

/* ================= 器材：扬声器（Ø5 cm 喇叭对着管口） ================= */
function drawSpeaker(ctx, { active = false, clock = 0 } = {}) {
  const { x0, x1, top, bottom } = SPK
  const cy = TUBE_Y
  ctx.save()
  /* 底座 + 立柱 */
  ctx.fillStyle = '#263238'
  rr(ctx, x0 + 6, 77, 40, 3.5, 1.5)
  ctx.fill()
  ctx.fillStyle = '#37474F'
  ctx.fillRect(x0 + 20, bottom, 10, 77 - bottom)
  ctx.strokeStyle = '#102027'
  ctx.lineWidth = 1
  ctx.strokeRect(x0 + 20, bottom, 10, 77 - bottom)
  /* 音箱（木纹深色） */
  const g = ctx.createLinearGradient(x0, top, x1, bottom)
  g.addColorStop(0, '#546E7A')
  g.addColorStop(0.45, '#37474F')
  g.addColorStop(1, '#1F2A30')
  rr(ctx, x0, top, x1 - x0, bottom - top, 4)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#0F171C'
  ctx.lineWidth = 1.4
  ctx.stroke()
  ctx.fillStyle = 'rgba(255,255,255,0.14)'
  ctx.fillRect(x0 + 3, top + 2, x1 - x0 - 6, 1.6)
  /* 喇叭圆锥（侧视，朝右对着管口） */
  ctx.beginPath()
  ctx.moveTo(x1, cy - 15)
  ctx.lineTo(x1 + 10, cy - R_OUT)
  ctx.lineTo(x1 + 10, cy + R_OUT)
  ctx.lineTo(x1, cy + 15)
  ctx.closePath()
  const cg = ctx.createLinearGradient(x1, cy - 15, x1 + 10, cy + 15)
  cg.addColorStop(0, '#78909C')
  cg.addColorStop(0.5, '#455A64')
  cg.addColorStop(1, '#263238')
  ctx.fillStyle = cg
  ctx.fill()
  ctx.strokeStyle = '#102027'
  ctx.lineWidth = 1.1
  ctx.stroke()
  /* 振膜（开口椭圆） */
  ctx.beginPath()
  ctx.ellipse(x1 + 10, cy, 2.8, R_OUT, 0, 0, Math.PI * 2)
  ctx.fillStyle = '#1A242B'
  ctx.fill()
  ctx.strokeStyle = '#90A4AE'
  ctx.lineWidth = 1
  ctx.stroke()
  if (active) {
    const pul = 0.5 + 0.5 * Math.abs(Math.sin(clock * 9))
    ctx.beginPath()
    ctx.ellipse(x1 + 10, cy, 4.6 + pul * 2.2, R_OUT + 2 + pul * 2.2, 0, 0, Math.PI * 2)
    ctx.strokeStyle = `rgba(255,183,77,${(0.25 + 0.5 * pul).toFixed(3)})`
    ctx.lineWidth = 1.6
    ctx.stroke()
  }
  /* 红色指示灯 */
  ctx.beginPath()
  ctx.arc(x1 - 6, bottom - 7, 2.2, 0, Math.PI * 2)
  ctx.fillStyle = active ? '#FF5252' : '#5D4037'
  ctx.fill()
  ctx.restore()
}

/* ================= 器材：音频信号发生器 + 导线 ================= */
function drawWires(ctx) {
  /* 红黑导线：信号发生器输出端 → 沿桌面 → 扬声器底部 */
  const y0 = 66
  const yb = 85
  for (const [color, off] of [['#E53935', 0], ['#212121', 3.5]]) {
    ctx.save()
    ctx.strokeStyle = color
    ctx.lineWidth = 1.7
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(GEN.x0 + 12, y0 + off)
    ctx.bezierCurveTo(GEN.x0 - 20, y0 + 14 + off, 40, yb + off + 4, -80, yb + off + 2)
    ctx.bezierCurveTo(-200, yb + off + (off ? 6 : 1), -280, yb + off, -326, 66 + off)
    ctx.stroke()
    ctx.restore()
  }
}

function drawGen(ctx, s, { active = false, clock = 0 } = {}) {
  const { x0, x1, top, bottom } = GEN
  const w = x1 - x0
  const h = bottom - top
  ctx.save()
  /* 投影 */
  ctx.fillStyle = 'rgba(0,0,0,0.35)'
  ctx.beginPath()
  ctx.ellipse((x0 + x1) / 2, bottom + 1, w / 2 - 6, 3.5, 0, 0, Math.PI * 2)
  ctx.fill()
  /* 机箱 */
  const g = ctx.createLinearGradient(0, top, 0, bottom)
  g.addColorStop(0, '#546E7A')
  g.addColorStop(0.14, '#455A64')
  g.addColorStop(0.7, '#2F3E47')
  g.addColorStop(1, '#1B262D')
  rr(ctx, x0, top, w, h, 5)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#0C1418'
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.fillStyle = 'rgba(255,255,255,0.16)'
  ctx.fillRect(x0 + 4, top + 1.6, w - 8, 1.4)
  /* 面板凹槽 */
  rr(ctx, x0 + 6, top + 6, w - 12, h - 12, 3)
  ctx.fillStyle = 'rgba(12,20,26,0.55)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,144,156,0.35)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  /* LCD 显示屏 */
  const lx = x0 + 12
  const ly = top + 11
  rr(ctx, lx, ly, 92, 22, 2.5)
  ctx.fillStyle = active ? '#0B2E1E' : '#0A1F15'
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,200,160,0.35)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  txt(ctx, `${Math.round(s.f)}`, lx + 8, ly + 11, active ? '#7CFFB2' : '#3E8E66', 15, 'left', 800, MONO)
  txt(ctx, 'Hz', lx + 80, ly + 13, active ? '#4DB6AC' : '#2E5E4A', 7.5, 'right', 700, MONO)
  /* LCD 下方标注：频率显示 */
  txt(ctx, 'FREQUENCY', lx + 2, ly + 30, '#90A4AE', 6.4, 'left', 700, MONO)
  /* 输出电平柱（发声时跳动） */
  for (let i = 0; i < 4; i++) {
    const hh = active ? 4 + 9 * Math.abs(Math.sin(clock * 5 + i * 1.3)) : 3
    ctx.fillStyle = active ? '#4DD0E1' : '#37474F'
    ctx.fillRect(x0 + 70 + i * 7, top + 40 - hh, 4, hh)
  }
  /* OUT 指示灯 */
  ctx.beginPath()
  ctx.arc(x0 + 119, top + 17, 2.8, 0, Math.PI * 2)
  ctx.fillStyle = active ? '#FF5252' : '#5D4037'
  ctx.fill()
  txt(ctx, 'OUT', x0 + 124, top + 18, '#B0BEC5', 6.6, 'left', 700, MONO)
  /* 旋钮（频率调节，角度随 f 变化） */
  const kx = x0 + 146
  const ky = top + 26
  ctx.beginPath()
  ctx.arc(kx, ky, 10, 0, Math.PI * 2)
  ctx.fillStyle = '#546E7A'
  ctx.fill()
  ctx.strokeStyle = '#B0BEC5'
  ctx.lineWidth = 1.2
  ctx.stroke()
  const ang = -Math.PI * 0.75 + (Math.PI * 1.5 * (s.f - DRIVE_MIN)) / (DRIVE_MAX - DRIVE_MIN)
  ctx.strokeStyle = '#ECEFF1'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(kx + Math.cos(ang) * 2, ky + Math.sin(ang) * 2)
  ctx.lineTo(kx + Math.cos(ang) * 8, ky + Math.sin(ang) * 8)
  ctx.stroke()
  txt(ctx, 'FREQ', kx, ky + 17, '#90A4AE', 6.6, 'center', 700, MONO)
  /* 输出插孔 */
  ctx.beginPath()
  ctx.arc(x0 + 12, top + 42, 3.4, 0, Math.PI * 2)
  ctx.fillStyle = '#ECEFF1'
  ctx.fill()
  ctx.strokeStyle = '#455A64'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(x0 + 12, top + 42, 1.4, 0, Math.PI * 2)
  ctx.fillStyle = '#263238'
  ctx.fill()
  txt(ctx, 'OUTPUT', x0 + 19, top + 45, '#90A4AE', 6.2, 'left', 700, MONO)
  /* 铭牌 */
  txt(ctx, '音频信号发生器', (x0 + x1) / 2, top - 9, '#CFD8DC', 8, 'center', 800)
  ctx.restore()
}

/* ================= 管内驻波曲线 + 波节/波腹 ================= */
function profileAt(u, amps, hs, type) {
  let v = 0
  for (let i = 0; i < hs.length; i++) v += amps[i] * shapeAt(type, hs[i], u)
  return v
}

function drawWave(ctx, s, f1, hh) {
  const xA = CM0_X + 1
  const xB = xBOf(s.L) - 1
  const len = xB - xA
  const y = TUBE_Y
  const type = s.type
  const hs = harmonicsOf(type)
  const ampsRaw = modeAmpsNorm(s.f, type, f1)
  const env = s.env
  const amps = ampsRaw.map(a => a * env)
  const c = Math.cos(s.visPhase)
  let peak = 0
  for (let i = 0; i <= 40; i++) peak = Math.max(peak, Math.abs(profileAt(i / 40, amps, hs, type)))
  if (peak > 0.02) {
    /* 平衡位置 */
    ctx.save()
    ctx.strokeStyle = 'rgba(200,230,250,0.22)'
    ctx.lineWidth = 0.8
    ctx.setLineDash([3, 3])
    ctx.beginPath()
    ctx.moveTo(xA, y)
    ctx.lineTo(xB, y)
    ctx.stroke()
    ctx.setLineDash([])
    /* 包络虚线 ±AMP_PEAK_PX·profile(u) */
    ctx.strokeStyle = 'rgba(255,213,79,0.55)'
    ctx.lineWidth = 1.1
    ctx.setLineDash([4, 3])
    for (const sgn of [-1, 1]) {
      ctx.beginPath()
      for (let i = 0; i <= 120; i++) {
        const u = i / 120
        const yy = y - sgn * AMP_PEAK_PX * profileAt(u, amps, hs, type)
        const xx = xA + len * u
        if (i === 0) ctx.moveTo(xx, yy)
        else ctx.lineTo(xx, yy)
      }
      ctx.stroke()
    }
    ctx.setLineDash([])
    /* 驻波曲线 */
    ctx.strokeStyle = '#FFD54F'
    ctx.lineWidth = 2.5
    ctx.lineJoin = 'round'
    ctx.beginPath()
    for (let i = 0; i <= 160; i++) {
      const u = i / 160
      const yy = y - AMP_PEAK_PX * profileAt(u, amps, hs, type) * c
      const xx = xA + len * u
      if (i === 0) ctx.moveTo(xx, yy)
      else ctx.lineTo(xx, yy)
    }
    ctx.stroke()
    /* 驻波明显（共振且振幅已建立）时标出波节 / 波腹 */
    if (hh.res && env > 0.35) {
      const h = hh.h
      const pul = 1 + 0.16 * Math.abs(Math.sin(s.visPhase + 0.6))
      for (const u of nodePositions(type, h)) {
        if (u < -1e-6 || u > 1 + 1e-6) continue
        const xx = xA + len * u
        ctx.beginPath()
        ctx.arc(xx, y, 2.8, 0, Math.PI * 2)
        ctx.fillStyle = '#64B5F6'
        ctx.fill()
        ctx.strokeStyle = '#0D2233'
        ctx.lineWidth = 0.9
        ctx.stroke()
      }
      for (const u of antinodePositions(type, h)) {
        if (u < -1e-6 || u > 1 + 1e-6) continue
        const xx = xA + len * u
        const yy = y - AMP_PEAK_PX * shapeAt(type, h, u) * env * c
        ctx.beginPath()
        ctx.arc(xx, yy, 3 * pul, 0, Math.PI * 2)
        ctx.fillStyle = '#FF5252'
        ctx.fill()
        ctx.strokeStyle = '#fff'
        ctx.lineWidth = 1
        ctx.stroke()
      }
    }
    ctx.restore()
  } else {
    /* 没有明显驻波：只画一根平直细线（空气静止） */
    ctx.save()
    ctx.strokeStyle = 'rgba(255,213,79,0.35)'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(xA, y)
    ctx.lineTo(xB, y)
    ctx.stroke()
    ctx.restore()
  }
}

/* ================= 顶部卡片：振幅–频率曲线 / 实时读数 ================= */
function chartCurvePoints(type, f1, xMax) {
  const pts = []
  const N = 90
  const hs = harmonicsOf(type)
  const add = f => {
    const a = pipeAmpNorm(f, type, f1)
    pts.push([f, Math.min(a, CHART_AMP_MAX)])
  }
  for (let i = 0; i <= N; i++) add((xMax * i) / N)
  for (const h of hs) {
    const fh = h * f1
    if (fh > xMax) continue
    const w = Math.max(0.6, fh * 0.012)
    for (let k = -14; k <= 14; k++) {
      const f = fh + (k / 14) * w
      if (f > 0 && f <= xMax) add(f)
    }
  }
  pts.sort((a, b) => a[0] - b[0])
  return pts
}

function chartXMax(type, f1) {
  const hs = harmonicsOf(type)
  return Math.min(hs[hs.length - 1] * f1 * 1.05, DRIVE_MAX)
}

function drawChartCard(ctx, s, f1) {
  const { x, y, w, h } = CHART_CARD
  const type = s.type
  const hs = harmonicsOf(type)
  ctx.save()
  rr(ctx, x, y, w, h, 10)
  ctx.fillStyle = 'rgba(17,27,36,0.94)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(90,130,160,0.4)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  txt(ctx, '📈 振幅–频率曲线（A–f，相对振幅）', x + 12, y + 12, '#DCE8F0', 10.2, 'left', 800)
  const rows = s.rows
  txt(ctx, `实测 ${rows.length} 峰`, x + w - 10, y + 12, 'rgba(200,220,235,0.7)', 8.4, 'right', 700)

  const px0 = x + 32
  const py0 = y + 25
  const pw = w - 46
  const ph = h - 43
  const xMax = chartXMax(type, f1)
  const xOf = f => px0 + (f / xMax) * pw
  const yOf = a => py0 + ph - (Math.min(a, CHART_AMP_MAX) / CHART_AMP_MAX) * ph

  /* 网格 */
  ctx.strokeStyle = 'rgba(130,160,180,0.16)'
  ctx.lineWidth = 0.7
  for (let i = 0; i <= 2; i++) {
    const gy = py0 + (ph * i) / 2
    ctx.beginPath()
    ctx.moveTo(px0, gy)
    ctx.lineTo(px0 + pw, gy)
    ctx.stroke()
  }
  ctx.strokeStyle = 'rgba(150,180,200,0.45)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(px0, py0)
  ctx.lineTo(px0, py0 + ph)
  ctx.lineTo(px0 + pw, py0 + ph)
  ctx.stroke()
  txt(ctx, '0', px0 - 4, py0 + ph, 'rgba(170,195,215,0.8)', 6.6, 'right', 700, MONO)
  txt(ctx, '1.0', px0 - 4, yOf(1), 'rgba(170,195,215,0.8)', 6.6, 'right', 700, MONO)
  txt(ctx, 'A/A₀', px0 - 24, py0 + 12, '#78909C', 5.6, 'left', 700, MONO)

  /* 各允许谐波位置的竖虚线 + 标签 */
  const tagsTxt = ['₁', '₂', '₃', '₄', '₅', '₆', '₇', '₈', '₉']
  hs.forEach(h => {
    const fh = h * f1
    if (fh > xMax + 1e-6) return
    const gx = xOf(fh)
    ctx.save()
    ctx.strokeStyle = 'rgba(255,152,0,0.45)'
    ctx.lineWidth = 0.9
    ctx.setLineDash([3, 3])
    ctx.beginPath()
    ctx.moveTo(gx, py0)
    ctx.lineTo(gx, py0 + ph)
    ctx.stroke()
    ctx.restore()
    txt(ctx, `${h > 1 ? h : ''}f${tagsTxt[h - 1] || ''}`, gx, py0 + ph + 9, 'rgba(255,183,77,0.9)', 6.6, 'center', 700)
  })
  /* 右端量程标签：与最后一个谐波刻度挤在一起时省略，避免叠字 */
  if (xOf(hs[hs.length - 1] * f1) < px0 + pw - 44) {
    txt(ctx, `${xMax.toFixed(0)} Hz`, px0 + pw, py0 + ph + 9, 'rgba(170,195,215,0.7)', 6.6, 'right', 700, MONO)
  }

  /* 曲线 */
  const pts = chartCurvePoints(type, f1, xMax)
  ctx.strokeStyle = '#4DD0E1'
  ctx.lineWidth = 1.6
  ctx.lineJoin = 'round'
  ctx.beginPath()
  pts.forEach(([f, a], i) => {
    const px = xOf(f)
    const py = yOf(a)
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  })
  ctx.stroke()

  /* 已记录的共振峰 */
  rows.forEach(r => {
    const px = xOf(r.f)
    const py = yOf(pipeAmpNorm(r.f, type, f1))
    ctx.beginPath()
    ctx.arc(px, py, 3, 0, Math.PI * 2)
    ctx.fillStyle = '#FF9800'
    ctx.fill()
    ctx.strokeStyle = '#1A242C'
    ctx.lineWidth = 1
    ctx.stroke()
  })
  /* 当前工作点 */
  const hh = nearestHarmonic(s.f, type, f1)
  if (s.driving) {
    const px = xOf(s.f)
    const py = yOf(pipeAmpNorm(s.f, type, f1))
    const pul = 1 + 0.25 * Math.abs(Math.sin(s.clock * 6))
    ctx.beginPath()
    ctx.arc(px, py, 3.4 * pul, 0, Math.PI * 2)
    ctx.fillStyle = '#FFFFFF'
    ctx.fill()
    ctx.strokeStyle = hh.res ? '#76FF03' : '#FFAB40'
    ctx.lineWidth = 1.6
    ctx.stroke()
  }
  ctx.restore()
}

function drawReadCard(ctx, s, f1, hh) {
  const { x, y, w, h } = READ_CARD
  const type = s.type
  const tp = pipeTypeOf(type)
  ctx.save()
  rr(ctx, x, y, w, h, 10)
  ctx.fillStyle = 'rgba(17,27,36,0.94)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(90,130,160,0.4)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  txt(ctx, '🔊 实时读数', x + 12, y + 12, '#DCE8F0', 10.2, 'left', 800)
  const stateTxt = s.sweeping ? '自动扫频中' : s.driving ? '正在发声' : '待发声'
  txt(ctx, stateTxt, x + w - 10, y + 12, s.sweeping ? '#CE93D8' : s.driving ? '#FFB74D' : 'rgba(200,220,235,0.6)', 8.4, 'right', 700)

  txt(ctx, `驱动 f = ${s.f.toFixed(0)} Hz`, x + 12, y + 30, '#FFD54F', 9.6, 'left', 800, MONO)
  txt(ctx, `基频 f₁ = ${f1.toFixed(1)} Hz`, x + w - 10, y + 30, '#4DD0E1', 9.6, 'right', 800, MONO)
  txt(ctx, `L = ${s.L.toFixed(2)} m   v = ${V_SOUND} m/s`, x + 12, y + 46, 'rgba(200,220,235,0.9)', 8.6, 'left', 700, MONO)
  txt(ctx, `${tp.name} · ${tp.sub}`, x + w - 10, y + 46, tp.id === 'open' ? '#80CBC4' : '#F48FB1', 8.4, 'right', 700)

  const stColor = hh.res ? '#76FF03' : hh.near ? '#FFB300' : '#90CAF9'
  txt(ctx, `状态：${hh.res ? `● 驻波（第 ${hh.h} 次谐波）` : hh.near ? '接近驻波' : '无驻波（行波）'}`, x + 12, y + 64, stColor, 9.4, 'left', 800)
  if (hh.res) {
    const lam = wavelengthOf(type, s.L, hh.h)
    txt(ctx, `λ = ${type === 'open' ? '2L' : '4L'}/${hh.h} = ${lam.toFixed(3)} m`, x + w - 10, y + 64, '#FFE0B2', 8.4, 'right', 700, MONO)
  } else {
    const inRange = harmonicsOf(type).map(h => h * f1).filter(v => v >= DRIVE_MIN && v <= DRIVE_MAX).slice(0, 3)
    txt(ctx, `各阶：${inRange.map(v => v.toFixed(0)).join('/')} Hz`, x + w - 10, y + 64, 'rgba(180,200,215,0.85)', 8, 'right', 700, MONO)
  }
  ctx.restore()
}

function summaryText(s) {
  const type = s.type
  const f1 = baseFreq(type, s.L)
  const hh = nearestHarmonic(s.f, type, f1)
  if (s.sweeping) {
    return `自动扫频中：f = ${s.f.toFixed(0)} Hz（${s.sweepFrom.toFixed(0)} → ${s.sweepTo.toFixed(0)} Hz），经过各阶 n·f₁ 时出现驻波并自动记录…`
  }
  if (s.driving && hh.res) {
    const lam = wavelengthOf(type, s.L, hh.h)
    return `${type === 'open' ? '开管（两端波腹）' : '闭管（左端开口波腹 · 右端封闭波节）'}：f = ${hh.h}·f₁ = ${(hh.h * f1).toFixed(1)} Hz → 第 ${hh.h} 次谐波驻波，λ = ${type === 'open' ? '2L' : '4L'}/${hh.h} = ${lam.toFixed(3)} m，管内 ${modeShapeText(type, hh.h)}`
  }
  if (s.driving && hh.near) {
    return `接近 ${hh.h}·f₁：管内振幅已明显变大，但还不是稳定驻波 —— 把 f 微调到 ${(hh.h * f1).toFixed(1)} Hz，或点「调到 ${hh.h}·f₁」`
  }
  if (s.driving) {
    return `${pipeTypeOf(type).name} f = ${s.f.toFixed(0)} Hz（f/f₁ = ${(s.f / f1).toFixed(2)}）：不是 f₁ 的${type === 'closed' ? '奇数' : '整数'}倍，管内以行波为主、振幅很小；把 f 调到 n·f₁ 或点「自动扫频」`
  }
  if (s.rows.length >= 3) {
    return `已记录 ${s.rows.length} 个共振峰：${type === 'open' ? '开管 f = n·v/(2L)（n = 1,2,3…）' : '闭管 f = n·v/(4L)（n = 1,3,5…）'}，f·λ = v = ${V_SOUND} m/s 不变`
  }
  return s.msg
}

/* ================= 场景总绘制 ================= */
function drawScene(ctx, s, W, H, clock) {
  drawRoom(ctx, W, H)
  drawDesk(ctx)

  const inst = s.installed
  const run = s.phase === 'run'
  const active = s.driving && s.env > 0.04
  const nextPart = ORDER.find(k => !inst[k])

  if (run) drawWires(ctx)
  if (inst.rail) drawBase(ctx)
  if (inst.tube) drawTube(ctx, s)
  if (inst.speaker) drawSpeaker(ctx, { active, clock })
  if (inst.gen) drawGen(ctx, s, { active, clock })

  /* 装配阶段：只把“下一个要装”的器材用亮虚线框标出来，可点击 */
  if (!run && nextPart) {
    const r = GHOST_RECT[nextPart]
    drawGhostBox(ctx, r[0], r[1], r[2], r[3], GHOST_TXT[nextPart], clock, '👆 点这里安装')
  }

  const f1 = baseFreq(s.type, s.L)
  const hh = nearestHarmonic(s.f, s.type, f1)

  if (run && inst.tube) {
    drawWave(ctx, s, f1, hh)
    /* L 括号（管子上方） */
    const xA = CM0_X
    const xB = xBOf(s.L)
    bracket(ctx, xA, xB, TUBE_Y - R_OUT - 26, 'rgba(220,235,245,0.75)')
    txt(ctx, `L = ${s.L.toFixed(2)} m`, (xA + xB) / 2, TUBE_Y - R_OUT - 34, '#E3F2FD', 8.6, 'center', 800, MONO)
    /* 驻波时：λ/2 或 λ/4 括号（画在桌面木纹上，深色底条） + 驻波横幅 */
    if (hh.res && s.env > 0.3) {
      const len = xB - xA
      const span = len / hh.h
      const y = 92
      ctx.save()
      rr(ctx, xA - 8, y - 2, span + 16, 21, 5)
      ctx.fillStyle = 'rgba(12,18,24,0.72)'
      ctx.fill()
      ctx.restore()
      ctx.save()
      ctx.strokeStyle = '#FFB74D'
      ctx.lineWidth = 1.3
      ctx.beginPath()
      ctx.moveTo(xA, y + 4)
      ctx.lineTo(xA, y)
      ctx.lineTo(xA + span, y)
      ctx.lineTo(xA + span, y + 4)
      ctx.stroke()
      ctx.restore()
      const lamTxt = s.type === 'open' ? 'λ/2' : 'λ/4'
      const spTxt = (s.L / hh.h).toFixed(s.L / hh.h < 0.1 ? 3 : 2)
      txt(ctx, `${lamTxt} = L/${hh.h} = ${spTxt} m`, xA + span / 2, y + 11, '#FFE0B2', 8.4, 'center', 800, MONO)
      tag(ctx, -150, -84, `● 驻波：f = ${hh.h}·f₁，第 ${hh.h} 次谐波${s.type === 'closed' ? '（只含奇次）' : `（${hh.h % 2 === 0 ? '偶次' : '奇次'}）`}`, {
        bg: 'rgba(16,62,40,0.88)', stroke: 'rgba(102,187,106,0.75)', color: '#C8E6C9', fs: 10,
      })
    } else if (s.driving && hh.near) {
      tag(ctx, -150, -84, `≈ 接近 ${hh.h}·f₁：振幅变大，微调到 ${(hh.h * f1).toFixed(1)} Hz 才是驻波`, {
        bg: 'rgba(80,52,10,0.9)', stroke: 'rgba(255,183,77,0.7)', color: '#FFE0B2', fs: 10,
      })
    }
  }

  /* 顶部卡片 */
  if (run) {
    drawChartCard(ctx, s, f1)
    drawReadCard(ctx, s, f1, hh)
  }

  /* 顶部标题（手机横屏：SceneShell 的「动手任务」气泡浮在画布左上角，标题右移让开、副标题隐藏） */
  const kUi = Math.min(W / 720, H / 480)
  const landCompact = W / H > 1.72
  const ox = landCompact ? Math.max(92, 92 / kUi) : 0
  txt(ctx, '共鸣管 · 管内驻波 · 自己动手', -344 + ox, -214, '#F2F7FA', 15, 'left', 800)
  if (!landCompact) {
    txt(ctx, '按顺序装配 → 选管型、调管长 L 与声源频率 f → 点「▶ 开始发声」找驻波', -344, -195, 'rgba(170,195,215,0.85)', 9.4, 'left', 600)
  }
  tagRight(ctx, 344, -217, run ? `高中提高 · ${s.type === 'open' ? '开管（两端开口）' : '闭管（一端封闭）'}` : `高中提高 · 装配 ${ORDER.filter(k => inst[k]).length}/4`, {
    fs: 9, h: 18, padX: 8, bg: 'rgba(21,101,192,0.28)', stroke: 'rgba(100,181,246,0.6)', color: '#BBDEFB',
  })

  /* 底部：状态摘要 + 提示 + 结论胶囊 */
  const sum = summaryText(s)
  const sumFs = fitFs(ctx, sum, 684, 10.6, 7.4, 700)
  txt(ctx, sum, 0, 184, 'rgba(220,235,245,0.95)', sumFs, 'center', 700)
  const hint = run
    ? '💡 开管：f = n·v/(2L)（n = 1,2,3…含偶次），两端波腹；闭管：f = n·v/(4L)（n = 1,3,5…只含奇次），封闭端波节 · v = 340 m/s（约 15 ℃ 空气）'
    : `顺序：${ORDER_TEXT}（点橙色按钮，或直接点画布上亮着的虚线框）`
  txt(ctx, hint, 0, 200, 'rgba(150,175,195,0.8)', fitFs(ctx, hint, 690, 7.8, 6.6, 600), 'center', 600)

  const doneObs = run && s.rows.length >= 3 && s.rows.some(r => r.h > 1)
  if (doneObs) {
    const cTxt = '结论：开管 f = n·v/(2L)（n = 1,2,3…，两端波腹）；闭管 f = n·v/(4L)（n = 1,3,5…，只含奇次，封闭端波节、开口端波腹）；f·λ = v = 340 m/s 不变 —— 相邻波节与波腹间距 = λ/4'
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

/* ================= 器材缩略图 ================= */
function drawThumb(ctx, kind) {
  ctx.clearRect(0, 0, 96, 44)
  if (kind === 'rail') {
    rr(ctx, 4, 13, 88, 18, 3)
    ctx.fillStyle = '#8D5F34'
    ctx.fill()
    ctx.strokeStyle = '#2B1A0C'
    ctx.lineWidth = 1
    ctx.stroke()
    rr(ctx, 7, 16, 82, 12, 1.5)
    ctx.fillStyle = '#FBF3DF'
    ctx.fill()
    ctx.strokeStyle = '#4E3A22'
    ctx.lineWidth = 0.7
    ctx.stroke()
    ctx.strokeStyle = '#2A2018'
    for (let i = 0; i <= 10; i++) {
      const x = 10 + i * 7.6
      ctx.lineWidth = i % 5 === 0 ? 1 : 0.6
      ctx.beginPath()
      ctx.moveTo(x, 16)
      ctx.lineTo(x, i % 5 === 0 ? 24 : 21)
      ctx.stroke()
    }
  } else if (kind === 'tube') {
    rr(ctx, 5, 11, 86, 22, 9)
    ctx.fillStyle = 'rgba(120,190,235,0.28)'
    ctx.fill()
    ctx.strokeStyle = '#90CAF9'
    ctx.lineWidth = 1.6
    ctx.stroke()
    ctx.strokeStyle = '#FFD54F'
    ctx.lineWidth = 2
    ctx.beginPath()
    for (let i = 0; i <= 40; i++) {
      const u = i / 40
      const y = 22 - 8 * Math.cos(2 * Math.PI * u) * 0.9
      const x = 9 + u * 74
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
    rr(ctx, 84, 8, 8, 28, 2)
    ctx.fillStyle = '#B98752'
    ctx.fill()
    ctx.strokeStyle = '#4E342E'
    ctx.lineWidth = 1
    ctx.stroke()
  } else if (kind === 'speaker') {
    rr(ctx, 10, 9, 42, 26, 4)
    ctx.fillStyle = '#37474F'
    ctx.fill()
    ctx.strokeStyle = '#102027'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(52, 14)
    ctx.lineTo(66, 6)
    ctx.lineTo(66, 38)
    ctx.lineTo(52, 30)
    ctx.closePath()
    ctx.fillStyle = '#546E7A'
    ctx.fill()
    ctx.strokeStyle = '#102027'
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(66, 22, 4, 16, 0, 0, Math.PI * 2)
    ctx.fillStyle = '#263238'
    ctx.fill()
    ctx.strokeStyle = '#90A4AE'
    ctx.stroke()
    ctx.fillStyle = '#455A64'
    ctx.fillRect(26, 35, 10, 6)
    ctx.fillStyle = '#263238'
    ctx.fillRect(18, 40, 26, 2.5)
  } else {
    rr(ctx, 4, 8, 88, 28, 4)
    ctx.fillStyle = '#455A64'
    ctx.fill()
    ctx.strokeStyle = '#0C1418'
    ctx.lineWidth = 1
    ctx.stroke()
    rr(ctx, 9, 12, 40, 13, 2)
    ctx.fillStyle = '#0B2E1E'
    ctx.fill()
    ctx.fillStyle = '#7CFFB2'
    ctx.font = `800 9px ${MONO}`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText('200 Hz', 12, 19)
    ctx.beginPath()
    ctx.arc(80, 19, 6, 0, Math.PI * 2)
    ctx.fillStyle = '#546E7A'
    ctx.fill()
    ctx.strokeStyle = '#B0BEC5'
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(36, 30, 2, 0, Math.PI * 2)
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
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, 96, 44)
    drawThumb(ctx, kind)
  }, [kind])
  return <canvas ref={ref} width={96} height={44} style={small ? styles.thumbSmall : styles.thumb} />
}

/* ================= React 组件 ================= */
export default function NbSoundPipeLab() {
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
    installed: { rail: false, tube: false, speaker: false, gen: false },
    msg: INIT_MSG,
    type: PIPE_DEFAULT,
    L: L_DEFAULT,
    f: DRIVE_DEFAULT,
    driving: false,
    sweeping: false,
    sweepT0: 0,
    sweepDone: [],
    sweepFrom: 0,
    sweepTo: 0,
    visPhase: 0,
    env: 0,
    stableH: null,
    stableT: 0,
    lastT: 0,
    lastHold: 'off',
    rows: [],
    clock: 0,
  })

  function getTone() {
    if (!toneRef.current) toneRef.current = createPipeTone()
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

    const addResRow = (s, h) => {
      const f1 = baseFreq(s.type, s.L)
      const key = `${s.type}|${s.L.toFixed(2)}|${h}`
      if (s.rows.some(r => r.key === key)) return false
      const lam = wavelengthOf(s.type, s.L, h)
      const fh = h * f1
      s.rows.push({ key, h, f: fh, lambda: lam, v: fh * lam })
      s.rows.sort((a, b) => a.h - b.h)
      return true
    }

    const loop = (now) => {
      const s = S_.current
      const clock = now / 1000
      s.clock = clock
      const dt = Math.max(0, Math.min(0.05, clock - (s.lastT || clock)))
      s.lastT = clock
      s.visPhase += 2 * Math.PI * VIS_HZ * dt

      const f1 = baseFreq(s.type, s.L)
      const hs = harmonicsOf(s.type)

      /* 自动扫频 */
      if (s.sweeping) {
        const u = clamp01((clock - s.sweepT0) / SWEEP_DURATION)
        s.f = snapFreq(sweepFreqAt(u, s.sweepFrom, s.sweepTo))
        for (const h of hs) {
          const fn = h * f1
          if (fn < s.sweepFrom - 1e-6 || fn > s.sweepTo + 1e-6) continue
          const frac = (fn - s.sweepFrom) / (s.sweepTo - s.sweepFrom)
          if (u >= frac && !s.sweepDone.includes(h)) {
            s.sweepDone.push(h)
            addResRow(s, h)
          }
        }
        if (u >= 1) {
          const lastH = s.sweepDone[s.sweepDone.length - 1]
          s.sweeping = false
          /* 扫频结束停在找到的最后一个共振峰上继续发声（而不是回到扫频上限）：画面、读数、音效都停在驻波状态 */
          s.f = snapFreq(lastH ? lastH * f1 : s.sweepTo)
          s.stableH = lastH || null
          s.stableT = clock
          if (!lastH) s.driving = false
          s.msg = `自动扫频完成：共找到 ${s.rows.length} 个共振峰（第 ${s.rows.map(r => r.h).join('、')} 次谐波）—— 每个 f = n·f₁ 都出现驻波，f·λ = v = ${V_SOUND} m/s 不变。`
        }
      }
      /* 发声 / 包络 / 手动记录 */
      if (s.driving) {
        s.env += (1 - s.env) * Math.min(1, dt * 8)
        if (!s.sweeping) {
          const hh = nearestHarmonic(s.f, s.type, f1)
          if (hh.res) {
            if (s.stableH !== hh.h) {
              s.stableH = hh.h
              s.stableT = clock
            } else if (clock - s.stableT >= 0.45 && s.env > 0.6) {
              if (addResRow(s, hh.h)) {
                const lam = wavelengthOf(s.type, s.L, hh.h)
                s.msg = `✓ 已记录第 ${hh.h} 次谐波驻波：f = ${hh.h}·f₁ = ${s.f.toFixed(0)} Hz，λ = ${s.type === 'open' ? '2L' : '4L'}/${hh.h} = ${lam.toFixed(3)} m，f·λ = ${(s.f * lam).toFixed(1)} m/s。换一个谐波再找找看。`
              }
            }
          } else {
            s.stableH = null
          }
        }
      } else {
        s.env += (0 - s.env) * Math.min(1, dt * 8)
        if (s.env < 0.002) s.env = 0
      }

      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.restore()
      ctx.save()
      ctx.translate(R.current.W / 2, R.current.H / 2)
      drawScene(ctx, s, R.current.W, R.current.H, clock)
      ctx.restore()

      /* 管音（连续，音调随 f、音量随振幅） */
      const tone = toneRef.current
      if (tone) {
        if (s.driving) {
          const norm = clamp01(pipeAmpNorm(s.f, s.type, f1) / 1.05)
          const lv = 0.13 + 0.27 * norm
          const hKey = `${s.f.toFixed(0)}|${lv.toFixed(2)}`
          if (hKey !== s.lastHold) {
            s.lastHold = hKey
            tone.hold(s.f, lv)
          }
        } else if (s.lastHold !== 'off') {
          s.lastHold = 'off'
          tone.stopHold()
        }
      }

      const count = ORDER.filter(k => s.installed[k]).length
      const key = `${s.phase}|${count}|${s.msg}|${s.type}|${s.L.toFixed(2)}|${s.f.toFixed(0)}|${s.driving ? 1 : 0}|${s.sweeping ? 1 : 0}|${s.rows.length}|${s.env > 0.5 ? 1 : 0}`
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
      s.stableH = null
      s.stableT = 0
    }
    bump()
  }

  function installNext() {
    const s = S_.current
    if (s.phase !== 'build') return
    const next = ORDER.find(k => !s.installed[k])
    if (next) installPart(next)
  }

  function clearRows(s) {
    s.rows = []
    s.stableH = null
    s.stableT = 0
  }

  function stopDrive(s) {
    s.driving = false
    s.sweeping = false
    s.sweepDone = []
    s.env = 0
    s.stableH = null
    if (toneRef.current) toneRef.current.stopHold()
    s.lastHold = 'off'
  }

  function toggleDrive() {
    const s = S_.current
    if (s.phase !== 'run' || s.sweeping) return
    const tone = getTone()
    tone.unlock()
    const f1 = baseFreq(s.type, s.L)
    if (s.driving) {
      s.driving = false
      s.env = 0
      s.stableH = null
      tone.stopHold()
      s.lastHold = 'off'
      s.msg = `已停止发声：f = ${s.f.toFixed(0)} Hz（f₁ = ${f1.toFixed(2)} Hz）。${s.rows.length ? '观察记录仍保留在表中，换一个 f 再点「▶ 开始发声」继续找。' : '换一个 f 再点「▶ 开始发声」试试。'}`
    } else {
      s.driving = true
      s.stableH = null
      s.stableT = performance.now() / 1000
      const hh0 = nearestHarmonic(s.f, s.type, f1)
      const hint = hh0.res
        ? `f ≈ ${hh0.h}·f₁，管内出现第 ${hh0.h} 次谐波驻波，稳定 0.45 s 后自动记入观察表。`
        : hh0.near
          ? `f 接近 ${hh0.h}·f₁ 但还不够准：再微调 f，或点下方「调到 ${hh0.h}·f₁」按钮。`
          : `f 不是 f₁ 的${s.type === 'closed' ? '奇数' : '整数'}倍（${s.type === 'closed' ? '闭管只含奇次：1、3、5…' : '开管含全部整数：1、2、3…'}），管内以行波为主、振幅很小；把 f 调到 n·f₁ 或点「📶 自动扫频」找驻波。`
      s.msg = `开始发声：f = ${s.f.toFixed(0)} Hz（f₁ = ${f1.toFixed(2)} Hz，f/f₁ = ${(s.f / f1).toFixed(2)}）—— ${hint}`
    }
    bump()
  }

  function startSweep() {
    const s = S_.current
    if (s.phase !== 'run' || s.sweeping) return
    const tone = getTone()
    tone.unlock()
    const f1 = baseFreq(s.type, s.L)
    const r = sweepRange(s.type, f1)
    clearRows(s)
    s.driving = true
    s.sweeping = true
    s.sweepT0 = performance.now() / 1000
    s.sweepDone = []
    s.sweepFrom = r.from
    s.sweepTo = r.to
    s.f = snapFreq(r.from)
    s.msg = `自动扫频中：f 从 ${r.from.toFixed(0)} Hz 扫到 ${r.to.toFixed(0)} Hz（${SWEEP_DURATION} s），经过各阶 n·f₁ 时出现驻波并自动记录。`
    bump()
  }

  function pickType(id) {
    const s = S_.current
    if (s.phase !== 'run' || s.type === id) return
    stopDrive(s)
    clearRows(s)
    s.type = id
    const tp = pipeTypeOf(id)
    const f1 = baseFreq(id, s.L)
    const lam1 = wavelengthOf(id, s.L, 1)
    s.msg = `已换成${tp.name}（${tp.sub}）：f₁ = v/(${tp.factorTxt}) = ${f1.toFixed(2)} Hz，λ₁ = ${tp.factorTxt} = ${lam1.toFixed(2)} m —— ${id === 'closed' ? '只含奇次谐波（1、3、5…）' : '含全部谐波（1、2、3…）'}，观察记录已清空，重新找驻波。`
    bump()
  }

  function setLength(v) {
    const s = S_.current
    if (s.phase !== 'run' || s.sweeping) return
    const L = Math.round(v / L_STEP) * L_STEP
    if (Math.abs(L - s.L) < 1e-6) return
    stopDrive(s)
    clearRows(s)
    s.L = +L.toFixed(2)
    const tp = pipeTypeOf(s.type)
    const f1 = baseFreq(s.type, s.L)
    s.msg = `管长 L = ${s.L.toFixed(2)} m（右端在 ${(s.L * 100).toFixed(0)} cm 处）：${tp.name} f₁ = ${f1.toFixed(2)} Hz，λ₁ = ${tp.factorTxt} = ${(tp.factor * s.L).toFixed(2)} m —— 观察记录已清空。`
    bump()
  }

  function setFreq(v) {
    const s = S_.current
    if (s.phase !== 'run' || s.sweeping) return
    s.f = snapFreq(v)
    bump()
  }

  function jumpHarmonic(h) {
    const s = S_.current
    if (s.phase !== 'run' || s.sweeping) return
    s.f = snapFreq(h * baseFreq(s.type, s.L))
    bump()
  }

  function resetAll() {
    const s = S_.current
    s.phase = 'build'
    s.installed = { rail: false, tube: false, speaker: false, gen: false }
    s.msg = INIT_MSG
    s.type = PIPE_DEFAULT
    s.L = L_DEFAULT
    s.f = DRIVE_DEFAULT
    s.driving = false
    s.sweeping = false
    s.sweepDone = []
    s.visPhase = 0
    s.env = 0
    s.stableH = null
    s.stableT = 0
    s.rows = []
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
  const tp = pipeTypeOf(s.type)
  const hs = harmonicsOf(s.type)
  const f1 = baseFreq(s.type, s.L)
  const f = s.f
  const hh = nearestHarmonic(f, s.type, f1)
  const stWord = hh.res ? `第 ${hh.h} 次驻波` : hh.near ? '接近驻波' : '无驻波'
  const stColor = hh.res ? '#2E7D32' : hh.near ? '#EF6C00' : '#1565C0'
  const rows = s.rows
  const doneObs = s.phase === 'run' && rows.length >= 3 && rows.some(r => r.h > 1)
  const fPct = ((f - DRIVE_MIN) / (DRIVE_MAX - DRIVE_MIN)) * 100
  const lPct = ((s.L - L_MIN) / (L_MAX - L_MIN)) * 100

  const statusHeading = s.phase === 'build'
    ? (ORDER.filter(k => inst[k]).length === 0 ? '🔧 先装「刻度底座」' : '🔧 装配中')
    : s.sweeping
      ? '📶 自动扫频中'
      : s.driving
        ? (hh.res ? `🔴 驻波！第 ${hh.h} 次谐波` : '⚙️ 正在发声')
        : rows.length ? '✓ 已记录数据' : '✓ 已装好 · 待发声'

  const segBtn = (on, activeColor) => ({
    ...(compact ? styles.segBtnSmall : styles.segBtn),
    ...(on ? { borderColor: activeColor, background: `${activeColor}22`, color: '#1F2A32', fontWeight: 800, boxShadow: `inset 0 0 0 1px ${activeColor}` } : null),
  })
  const secondLine = { display: 'block', fontSize: compact ? 8 : 8.6, fontWeight: 700, fontFamily: MONO }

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
            {s.phase === 'build' ? (compact ? '' : '点橙色「▶」按钮开始') : (compact ? '选管型 · 调 L/f · 发声' : '选管型 · 调 L、f · 扫频')}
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
          <b style={{ color: s.phase === 'build' ? '#EF6C00' : s.sweeping ? '#6A1B9A' : s.driving ? (hh.res ? '#C62828' : '#1565C0') : '#2E7D32', fontSize: compact ? 10.5 : 11 }}>
            {statusHeading}
          </b>
          <span style={{ color: '#546E7A', lineHeight: 1.55 }}>{s.msg}</span>
        </div>

        {s.phase === 'run' && (
          <>
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>{compact ? '🔉 管型' : '🔉 管型（开管 / 闭管）'}</span>
                <b style={{ ...styles.ctlVal, color: '#1565C0', fontFamily: MONO, ...(compact ? { fontSize: 9.5 } : null) }}>f₁ = {f1.toFixed(1)} Hz</b>
              </div>
              <div style={styles.segRow}>
                {PIPE_TYPES.map(t => (
                  <button
                    key={t.id}
                    type="button"
                    data-type={t.id}
                    className={`res-seg${s.type === t.id ? ' is-on' : ''}`}
                    style={{ ...segBtn(s.type === t.id, t.id === 'open' ? '#00897B' : '#C2185B'), whiteSpace: 'normal', lineHeight: 1.15, padding: compact ? '2px 1px' : '3px 2px' }}
                    disabled={s.sweeping}
                    onClick={() => pickType(t.id)}
                  >
                    <span style={{ display: 'block' }}>{t.name}</span>
                    <span style={{ ...secondLine, fontWeight: 600 }}>{t.sub}</span>
                  </button>
                ))}
              </div>
            </div>

            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>{compact ? '📏 管长 L' : '📏 管长 L（左开口 → 右端）'}</span>
                <b style={{ ...styles.ctlVal, color: '#1565C0', fontFamily: MONO, ...(compact ? { fontSize: 10 } : null) }}>{s.L.toFixed(2)} m</b>
              </div>
              <input
                type="range"
                className="res-slider"
                data-role="len"
                min={L_MIN}
                max={L_MAX}
                step={L_STEP}
                value={s.L}
                disabled={s.sweeping}
                onChange={e => setLength(parseFloat(e.target.value))}
                style={{ ...styles.slider, background: `linear-gradient(90deg, #1E88E5 0%, #1E88E5 ${lPct}%, #DDE5ED ${lPct}%, #DDE5ED 100%)` }}
              />
              <div style={styles.sliderScale}>
                <span>{L_MIN.toFixed(2)} m</span>
                <span style={{ color: '#1565C0', fontWeight: 800 }}>λ₁ = {tp.factorTxt} = {(tp.factor * s.L).toFixed(2)} m</span>
                <span>{L_MAX.toFixed(2)} m</span>
              </div>
            </div>

            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>{compact ? '🎚 声源频率 f' : '🎚 声源频率 f（扬声器）'}</span>
                <b style={{ ...styles.ctlVal, color: '#1565C0', fontFamily: MONO, ...(compact ? { fontSize: 10 } : null) }}>{f.toFixed(0)} Hz</b>
              </div>
              <input
                type="range"
                className="res-slider"
                data-role="freq"
                min={DRIVE_MIN}
                max={DRIVE_MAX}
                step={DRIVE_STEP}
                value={f}
                disabled={s.sweeping}
                onChange={e => setFreq(parseFloat(e.target.value))}
                style={{ ...styles.slider, background: `linear-gradient(90deg, #FB8C00 0%, #FB8C00 ${fPct}%, #DDE5ED ${fPct}%, #DDE5ED 100%)` }}
              />
              <div style={styles.sliderScale}>
                <span>{DRIVE_MIN} Hz</span>
                <span>步进 {DRIVE_STEP} Hz</span>
                <span>{DRIVE_MAX} Hz</span>
              </div>
              <div style={{ ...styles.segRow, flexWrap: 'wrap' }}>
                {hs.slice(0, 3).map(h => {
                  const fh = h * f1
                  const inRange = fh >= DRIVE_MIN && fh <= DRIVE_MAX
                  return (
                    <button
                      key={h}
                      type="button"
                      data-h={h}
                      className="res-seg"
                      title={inRange ? `把声源频率调到 ${h}·f₁（${fh.toFixed(1)} Hz）` : `${h}·f₁ = ${fh.toFixed(1)} Hz 超出声源频率量程（${DRIVE_MIN}~${DRIVE_MAX} Hz）`}
                      style={{
                        ...segBtn(hh.res && hh.h === h, '#2E7D32'),
                        whiteSpace: 'normal', lineHeight: 1.15, padding: compact ? '2px 1px' : '3px 2px',
                        ...(inRange ? null : { opacity: 0.45, cursor: 'default' }),
                      }}
                      disabled={s.sweeping || !inRange}
                      onClick={() => jumpHarmonic(h)}
                    >
                      <span style={{ display: 'block' }}>调到 {h}·f₁</span>
                      <span style={{ ...secondLine, fontWeight: 800 }}>
                        {inRange ? `${snapFreq(fh).toFixed(0)} Hz` : '超出量程'}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div style={styles.btnRow}>
              <button
                type="button"
                className="res-primary res-drive"
                data-act="drive"
                style={{
                  ...styles.driveBtn,
                  ...(s.driving ? styles.driveBtnOn : null),
                  ...(s.sweeping ? styles.busy : null),
                  ...(compact ? { padding: '6px 4px', fontSize: 10.8 } : null),
                }}
                disabled={s.sweeping}
                onClick={toggleDrive}
              >
                {s.driving ? '■ 停止发声' : '▶ 开始发声'}
              </button>
              <button
                type="button"
                className="res-sweep"
                data-act="sweep"
                style={{ ...styles.sweepBtn, ...(s.sweeping ? styles.sweepBtnOn : null), ...(compact ? { padding: '6px 4px', fontSize: 10.2 } : null) }}
                disabled={s.sweeping}
                onClick={startSweep}
              >
                {s.sweeping ? '⏳ 扫频中…' : '📶 自动扫频'}
              </button>
            </div>

            <div style={styles.readRow}>
              {[
                { label: '驱动 f', value: `${f.toFixed(0)} Hz`, color: '#1565C0' },
                { label: '谐波次数 n', value: hh.res ? `第 ${hh.h} 次` : hh.near ? `近 ${hh.h} 次` : '—', color: '#E65100' },
                { label: '状态', value: stWord, color: stColor },
              ].map(c => (
                <div key={c.label} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8.5 } : null) }}>
                  <span>{c.label}</span>
                  <b style={{ color: c.color, fontSize: compact ? 10 : 12 }}>{c.value}</b>
                </div>
              ))}
            </div>

            {!compact && (
              <div style={styles.tipBox}>
                💡 <b>找共振</b>：开管 f = n·v/(2L)（n = 1,2,3…，两端波腹）；闭管 f = n·v/(4L)（n = 1,3,5…，只含奇次，封闭端波节、开口端波腹）。先点「调到 1·f₁」再点「开始发声」，或点「自动扫频」一次扫出各阶驻波，记录 f、n、λ 与 f·λ。v 取 340 m/s（约 15 ℃ 空气）。
              </div>
            )}

            <div style={styles.tableBox}>
              <div style={styles.tableTitle}>📒 观察记录（{rows.length} 个共振峰）</div>
              <div className="res-rows" style={{ ...styles.tableScroll, ...(compact ? { maxHeight: 92 } : null) }}>
                <table style={{ ...styles.table, ...(compact ? { fontSize: 8.6 } : null) }}>
                  <thead>
                    <tr>
                      <th style={styles.th}>次数 n</th>
                      <th style={styles.th}>f / Hz</th>
                      <th style={styles.th}>λ / m</th>
                      <th style={styles.th}>f·λ /(m/s)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.length === 0 && (
                      <tr>
                        <td colSpan={4} style={styles.tdEmpty}>
                          调到 n·f₁ 后点「▶ 开始发声」，或点「📶 自动扫频」→ 自动记录 n、f、λ、f·λ
                        </td>
                      </tr>
                    )}
                    {rows.map(r => {
                      const hot = hh.res && hh.h === r.h
                      return (
                        <tr key={r.key}>
                          <td style={{ ...styles.td, fontWeight: 800, color: hot ? '#C62828' : '#37474F' }}>{r.h}</td>
                          <td style={{ ...styles.td, color: hot ? '#C62828' : '#1565C0', fontWeight: 700 }}>{r.f.toFixed(1)}</td>
                          <td style={{ ...styles.td, color: '#E65100', fontWeight: 700 }}>{r.lambda.toFixed(2)}</td>
                          <td style={{ ...styles.td, color: '#2E7D32', fontWeight: 800 }}>{r.v.toFixed(1)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {doneObs && (
              <div style={styles.conclusion} data-role="conclusion">
                <b style={{ color: '#2E7D32' }}>结论：</b>开管 f = n·v/(2L) = n·f₁（n = 1,2,3…，两端波腹）；闭管 f = n·v/(4L) = n·f₁（n = 1,3,5…，只含奇次，封闭端波节、开口端波腹）；f·λ = v = {V_SOUND} m/s（约 15 ℃ 空气）不变，相邻波节与波腹间距 = λ/4。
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
  startBtn: {
    width: '100%', border: '2px solid #E65100', background: 'linear-gradient(180deg, #FFB74D, #FB8C00)',
    color: '#fff', borderRadius: 10, padding: '10px 6px', fontSize: 13, fontWeight: 900,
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
  ctlBox: {
    display: 'flex', flexDirection: 'column', gap: 5, background: '#F8FAFC', border: '1px solid #E3EAF2',
    borderRadius: 8, padding: '5px 7px 6px',
  },
  ctlHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  ctlLabel: { fontSize: 10.2, fontWeight: 800, color: '#37474F', whiteSpace: 'nowrap' },
  ctlVal: { fontSize: 10.2, fontWeight: 800, whiteSpace: 'nowrap' },
  segRow: { display: 'flex', gap: 4 },
  segBtn: {
    flex: '1 1 0', borderWidth: 1.2, borderStyle: 'solid', borderColor: '#CFD8DC', background: '#fff', color: '#455A64',
    borderRadius: 7, padding: '4px 2px', fontSize: 10, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  },
  segBtnSmall: {
    flex: '1 1 0', borderWidth: 1.2, borderStyle: 'solid', borderColor: '#CFD8DC', background: '#fff', color: '#455A64',
    borderRadius: 6, padding: '3px 1px', fontSize: 9, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  },
  slider: { width: '100%', height: 6, borderRadius: 999, appearance: 'none', WebkitAppearance: 'none', outline: 'none', margin: '4px 0 2px', cursor: 'pointer', accentColor: '#FB8C00' },
  sliderScale: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', fontSize: 8.8, color: '#90A4AE', fontFamily: MONO, gap: 3 },
  btnRow: { display: 'flex', gap: 5 },
  driveBtn: {
    flex: '1.15 1 0', borderWidth: 1.5, borderStyle: 'solid', borderColor: '#FB8C00', background: '#FFF3E0', color: '#E65100',
    borderRadius: 8, padding: '8px 4px', fontSize: 12, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  },
  driveBtnOn: { borderColor: '#C62828', background: '#FFEBEE', color: '#C62828' },
  sweepBtn: {
    flex: '1 1 0', borderWidth: 1.5, borderStyle: 'solid', borderColor: '#7B1FA2', background: '#F3E5F5', color: '#6A1B9A',
    borderRadius: 8, padding: '8px 4px', fontSize: 11.5, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  },
  sweepBtnOn: { opacity: 0.7 },
  busy: { opacity: 0.6, cursor: 'default' },
  readRow: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 },
  readCard: { display: 'flex', flexDirection: 'column', gap: 2, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '4px 6px', fontSize: 9.5, color: '#78909C', minWidth: 0 },
  tipBox: {
    fontSize: 10, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8,
    padding: '5px 8px', lineHeight: 1.55,
  },
  tableBox: { display: 'flex', flexDirection: 'column', gap: 4 },
  tableTitle: { fontSize: 11, fontWeight: 800, color: '#1565C0' },
  tableScroll: { maxHeight: 148, overflowY: 'auto', border: '1px solid #DDE6F0', borderRadius: 6 },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: 9.6, tableLayout: 'fixed' },
  th: {
    background: '#EAF2FC', color: '#1565C0', fontWeight: 800, padding: '3px 1px', borderBottom: '1px solid #C9DAF0',
    textAlign: 'center', whiteSpace: 'normal', lineHeight: 1.25, position: 'sticky', top: 0,
  },
  td: { padding: '2.5px 2px', borderBottom: '1px solid #EEF3F8', textAlign: 'center', whiteSpace: 'normal', lineHeight: 1.35 },
  tdEmpty: { padding: '7px 6px', textAlign: 'center', color: '#90A4AE', fontSize: 9.4, lineHeight: 1.5, whiteSpace: 'normal' },
  conclusion: {
    background: '#F1F8E9', border: '1px solid #A5D6A7', borderRadius: 8, padding: '6px 8px',
    fontSize: 10.2, color: '#33691E', lineHeight: 1.6,
  },
  resetBtn: {
    width: '100%', border: '1px solid #CFD8DC', background: '#fff', color: '#546E7A', borderRadius: 8,
    padding: '6px 6px', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0,
  },
}