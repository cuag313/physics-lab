import { useEffect, useRef, useState } from 'react'
import { useCompactUI } from '../utils/compactUI'
import {
  F_MIN, F_MAX, F_STEP, F_DEFAULT,
  D_MIN, D_MAX, D_STEP, D_DEFAULT,
  MIC_X_MIN, MIC_X_MAX, MIC_X_STEP, MIC_X_DEFAULT,
  MIC_Y_MIN, MIC_Y_MAX, MIC_Y_STEP, MIC_Y_DEFAULT,
  SCAN_DURATION,
  lambdaOf, pathDiff, normAmp, ampFactor, phaseDeg,
  classifyDr, fringeLines, scanCrossings,
} from './soundInterferenceModel'
import { createInterferenceTone } from './interferenceTone'

/**
 * NbSoundInterferenceLab — 「声波干涉」Tab2 自己动手：双扬声器干涉写实实验台（720×480）
 *
 * 示意画法（1 m = 100 px，SC = 100）：
 *   - 竖直刻度滑轨（分度 0.1 m）：底座放桌面（y = 74..80），立杆 x ≈ −317，刻度在立杆左侧
 *   - 一对同频同相小扬声器 S₁（上）、S₂（下）：沿滑轨上下对称滑动，间距 d ∈ [0.30, 1.20] m；
 *     喇叭口朝右（朝向麦克风测量区），箱体 16×18 px（示意）
 *   - 探测麦克风 M：置于可升降话筒架上，沿测量区 x ∈ [0.40, 3.00] m、y ∈ [−0.80, 0.80] m（向上为正）移动
 *   - 音频信号发生器 42.5×14 cm（170×56 px）：LCD 显示输出频率 f ∈ [300, 1000] Hz，红黑导线接滑轨
 *   - 声场：按 A = 2A₀|cos(πΔr/λ)| 逐点计算（x ∈ FIELD），暖红 = 加强区、蓝色 = 减弱区；
 *     叠加红实线（加强线 Δr = nλ）与蓝虚线（减弱线 Δr = (n+½)λ）双曲线族
 *   - 读数：r₁、r₂、Δr、Δφ = 2πΔr/λ、A/A₀（最大 2A₀）与判定（Δr/λ 与整数或半整数相差 ≤ 0.03）
 *   - 自动扫描：麦克风沿 x = 常数 的竖直测量线从 y = −0.80 m 扫到 +0.80 m（8 s），
 *     依次跨过 Δr = k·λ/2 自动记录加强点 / 减弱点（scanCrossings 二分法）
 *   - 音效：f 的真实正弦音，音量随合振幅 |cos(πΔr/λ)| 变化（示意），不是真实声压级
 *
 * 装配顺序：扬声器滑轨 → 一对扬声器 → 探测麦克风 → 信号发生器（点橙色按钮或点画布虚线框均可）。
 */

const DESIGN_W = 720
const DESIGN_H = 480
const FONT = '"Microsoft YaHei", sans-serif'
const MONO = '"Consolas","Courier New",monospace'

const SC = 100 // 1 m = 100 px
const CY = -8 // 声场中线（设计坐标 y）
const SPK_X = -300 // 扬声器阵面 x（物理 x = 0）
const HALF_Y = 82 // 声场纵向半高（px）
const FIELD = { x0: -288, x1: 142, y0: CY - HALF_Y, y1: CY + HALF_Y } // −90..74
const TABLE_Y = 80
const DESK_BOTTOM = 150
const GEN = { x0: 150, x1: 320, top: 24, bottom: 80 } // 42.5 × 14 cm 音频信号发生器
const CHART_CARD = { x: -344, y: -180, w: 326, h: 82 }
const READ_CARD = { x: -6, y: -180, w: 350, h: 82 }

const ORDER = ['rail', 'spk', 'mic', 'gen']
const PART_INFO = {
  rail: { name: '扬声器滑轨', tip: '竖直刻度滑轨（分度 0.1 m，1 m = 100 px），底座放桌面，两只扬声器沿滑轨上下对称滑动，间距 d 0.30~1.20 m 可调' },
  spk: { name: '扬声器 S₁·S₂', tip: '一对同频同相小扬声器：S₁ 在上、S₂ 在下，喇叭都朝右（朝向麦克风测量区），间距 d 默认 0.50 m' },
  mic: { name: '探测麦克风', tip: '探测麦克风 M：置于可升降话筒架上，沿测量区移动（x 0.40~3.00 m，y −0.80~0.80 m），读出该点声波合振幅' },
  gen: { name: '信号发生器', tip: '音频信号发生器：输出频率 f 300~1000 Hz 可调，经红黑导线同时驱动两只扬声器（同频、同相）' },
}
const GHOST_TXT = { rail: '① 扬声器滑轨', spk: '② 一对扬声器', mic: '③ 探测麦克风', gen: '④ 信号发生器' }
const GHOST_RECT = {
  rail: [-308, -6, 88, 162],
  spk: [-296, -8, 104, 104],
  mic: [-200, -38, 108, 60],
  gen: [235, 50, 182, 62],
}
const INSTALL_MSG = {
  rail: '✓ 扬声器滑轨放好了（竖直刻度滑轨，分度 0.1 m，两只扬声器可沿滑轨上下对称滑动调间距 d）：接着装扬声器。',
  spk: '✓ 一对扬声器装好了（S₁ 在上、S₂ 在下，同频同相，喇叭都朝右；默认间距 d = 0.50 m）：接着放探测麦克风。',
  mic: '✓ 探测麦克风放好了（话筒 M 置于可升降架上，可沿测量区移动，读该点声波合振幅）：最后接上信号发生器。',
  gen: '✓ 信号发生器接好了（红黑导线已接扬声器滑轨）：器材齐了！两扬声器同频同相发声，移动麦克风 M 找加强点与减弱点，或点「📶 自动扫描」。',
}
const ORDER_TEXT = '扬声器滑轨 → 一对扬声器 → 探测麦克风 → 信号发生器'
const NEXT_BTN = {
  rail: '① 放上「扬声器滑轨」', spk: '② 装上「一对扬声器」', mic: '③ 放上「探测麦克风」', gen: '④ 接上「信号发生器」',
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

/* ================= 导线：信号发生器 → 扬声器滑轨 ================= */
function drawWires(ctx) {
  const wires = [['#E53935', 0], ['#212121', 3.4]]
  for (const [color, off] of wires) {
    ctx.save()
    ctx.strokeStyle = color
    ctx.lineWidth = 1.7
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(GEN.x0 + 12, 66 + off)
    ctx.bezierCurveTo(GEN.x0 - 40, 78 + off, 80, 90 + off, -40, 90 + off)
    ctx.bezierCurveTo(-180, 90 + off, -270, 88 + off, -316, 77 + off)
    ctx.stroke()
    ctx.restore()
  }
  /* 红线 + 黑线接到滑轨底座的小接线柱 */
  ctx.save()
  ctx.fillStyle = '#E53935'
  ctx.beginPath()
  ctx.arc(-320, 75, 2.1, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#212121'
  ctx.beginPath()
  ctx.arc(-315, 76.5, 2.1, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/* ================= 器材：竖直刻度滑轨 ================= */
function drawRail(ctx, d) {
  ctx.save()
  /* 桌面投影 */
  ctx.fillStyle = 'rgba(0,0,0,0.4)'
  ctx.beginPath()
  ctx.ellipse(-316, 80.5, 26, 3.8, 0, 0, Math.PI * 2)
  ctx.fill()
  /* 底座（金属底板） */
  const bg = ctx.createLinearGradient(0, 73, 0, 80)
  bg.addColorStop(0, '#607D8B')
  bg.addColorStop(0.4, '#455A64')
  bg.addColorStop(1, '#263238')
  rr(ctx, -340, 73, 48, 7, 2.2)
  ctx.fillStyle = bg
  ctx.fill()
  ctx.strokeStyle = '#0C1418'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.fillStyle = 'rgba(255,255,255,0.18)'
  ctx.fillRect(-336, 74, 40, 1.2)
  /* 立杆 */
  const rg = ctx.createLinearGradient(-320, 0, -312, 0)
  rg.addColorStop(0, '#90A4AE')
  rg.addColorStop(0.45, '#546E7A')
  rg.addColorStop(1, '#263238')
  rr(ctx, -320, CY - 79, 6, 154, 2.2)
  ctx.fillStyle = rg
  ctx.fill()
  ctx.strokeStyle = '#0C1418'
  ctx.lineWidth = 1.1
  ctx.stroke()
  /* 刻度：分度 0.1 m = 10 px，每 0.2 m 标数（0 在中线） */
  for (let k = -7; k <= 7; k++) {
    const y = CY + k * 10
    const major = k % 2 === 0
    ctx.strokeStyle = major ? 'rgba(236,239,241,0.9)' : 'rgba(176,190,197,0.6)'
    ctx.lineWidth = major ? 1.1 : 0.8
    ctx.beginPath()
    ctx.moveTo(-320, y)
    ctx.lineTo(-320 - (major ? 5.5 : 3), y)
    ctx.stroke()
    if (major) {
      txt(ctx, k === 0 ? '0' : (Math.abs(k) / 10).toFixed(1), -327, y, 'rgba(207,216,220,0.85)', 5.2, 'right', 700, MONO)
    }
  }
  /* 扬声器间距 d 的括号（立杆左侧）与滑块位置 */
  const y1 = CY - (d / 2) * SC
  const y2 = CY + (d / 2) * SC
  ctx.strokeStyle = '#FFB74D'
  ctx.lineWidth = 1.3
  ctx.beginPath()
  ctx.moveTo(-335, y1)
  ctx.lineTo(-341, y1)
  ctx.lineTo(-341, y2)
  ctx.lineTo(-335, y2)
  ctx.stroke()
  /* 两个扬声器在立杆上的滑块 */
  for (const yy of [y1, y2]) {
    rr(ctx, -322, yy - 5, 10, 10, 2)
    ctx.fillStyle = '#FFB74D'
    ctx.fill()
    ctx.strokeStyle = '#5D4037'
    ctx.lineWidth = 0.9
    ctx.stroke()
  }
  ctx.restore()
}

/* ================= 器材：小扬声器（朝向右侧） ================= */
function drawSpeakerMini(ctx, x, y, { active = false, clock = 0 } = {}) {
  ctx.save()
  /* 投影 */
  ctx.fillStyle = 'rgba(0,0,0,0.32)'
  ctx.beginPath()
  ctx.ellipse(x, y + 10, 12, 3, 0, 0, Math.PI * 2)
  ctx.fill()
  /* 箱体 */
  const g = ctx.createLinearGradient(0, y - 9, 0, y + 9)
  g.addColorStop(0, '#78909C')
  g.addColorStop(0.45, '#455A64')
  g.addColorStop(1, '#1F2A30')
  rr(ctx, x - 12, y - 9, 14, 18, 2.5)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#0C1418'
  ctx.lineWidth = 1.1
  ctx.stroke()
  /* 锥盆（喇叭口朝右） */
  const cg = ctx.createLinearGradient(x + 2, 0, x + 12, 0)
  cg.addColorStop(0, '#B0BEC5')
  cg.addColorStop(0.55, '#607D8B')
  cg.addColorStop(1, '#2F3E47')
  ctx.beginPath()
  ctx.moveTo(x + 2, y - 8.2)
  ctx.lineTo(x + 11, y - 11)
  ctx.lineTo(x + 11, y + 11)
  ctx.lineTo(x + 2, y + 8.2)
  ctx.closePath()
  ctx.fillStyle = cg
  ctx.fill()
  ctx.strokeStyle = '#0C1418'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.beginPath()
  ctx.ellipse(x + 11, y, 2.4, 10.4, 0, 0, Math.PI * 2)
  ctx.fillStyle = '#1A242B'
  ctx.fill()
  ctx.strokeStyle = '#90A4AE'
  ctx.lineWidth = 0.9
  ctx.stroke()
  /* 指示灯 */
  ctx.beginPath()
  ctx.arc(x - 6.5, y - 6, 1.8, 0, Math.PI * 2)
  ctx.fillStyle = active ? '#FF5252' : '#5D4037'
  ctx.fill()
  /* 发声脉冲环 */
  if (active) {
    for (let i = 0; i < 2; i++) {
      const ph = (clock * 1.8 + i * 0.5) % 1
      const al = (1 - ph) * 0.55
      ctx.beginPath()
      ctx.ellipse(x + 11, y, 4 + ph * 9, 11 + ph * 4, 0, -1.05, 1.05)
      ctx.strokeStyle = `rgba(255,183,77,${al.toFixed(3)})`
      ctx.lineWidth = 1.4
      ctx.stroke()
    }
  }
  ctx.restore()
}

/* ================= 器材：探测麦克风（可升降话筒架） ================= */
function drawMic(ctx, x, y, { ringColor = 'rgba(176,190,197,0.85)', clock = 0 } = {}) {
  ctx.save()
  /* 底座 + 探杆 */
  ctx.fillStyle = 'rgba(0,0,0,0.35)'
  ctx.beginPath()
  ctx.ellipse(x, 75.5, 9, 2.4, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#0C1418'
  ctx.lineWidth = 3.4
  ctx.beginPath()
  ctx.moveTo(x, y + 7.5)
  ctx.lineTo(x, 74)
  ctx.stroke()
  ctx.strokeStyle = '#B0BEC5'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(x, y + 7.5)
  ctx.lineTo(x, 73.4)
  ctx.stroke()
  ctx.fillStyle = '#455A64'
  ctx.beginPath()
  ctx.ellipse(x, 74, 8.5, 2.7, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#0C1418'
  ctx.lineWidth = 1
  ctx.stroke()
  /* 话筒头（防喷罩网罩胶囊） */
  const mg = ctx.createLinearGradient(x - 5, 0, x + 5, 0)
  mg.addColorStop(0, '#90A4AE')
  mg.addColorStop(0.5, '#546E7A')
  mg.addColorStop(1, '#263238')
  rr(ctx, x - 4.6, y - 7, 9.2, 15, 4.2)
  ctx.fillStyle = mg
  ctx.fill()
  ctx.strokeStyle = '#ECEFF1'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.strokeStyle = 'rgba(207,216,220,0.6)'
  ctx.lineWidth = 0.8
  for (const dy of [-3.4, -0.6, 2.2]) {
    ctx.beginPath()
    ctx.moveTo(x - 3, y + dy)
    ctx.lineTo(x + 3, y + dy)
    ctx.stroke()
  }
  /* 位置标记环（颜色表示当前点状态：红=加强、蓝=减弱、橙=中间） */
  const pul = 1 + 0.08 * Math.sin(clock * 5)
  ctx.beginPath()
  ctx.arc(x, y, 11.5 * pul, 0, Math.PI * 2)
  ctx.strokeStyle = ringColor
  ctx.lineWidth = 1.9
  ctx.stroke()
  /* 'M' 徽标 */
  rr(ctx, x + 10, y - 17.5, 13.5, 11.5, 3)
  ctx.fillStyle = 'rgba(10,16,20,0.85)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,160,185,0.5)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  txt(ctx, 'M', x + 16.8, y - 11, '#FFFFFF', 7.8, 'center', 800, MONO)
  ctx.restore()
}

/* ================= 器材：音频信号发生器 ================= */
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
  txt(ctx, 'FREQUENCY', lx + 2, ly + 30, '#90A4AE', 6.4, 'left', 700, MONO)
  /* 输出电平柱 */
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
  const ang = -Math.PI * 0.75 + (Math.PI * 1.5 * (s.f - F_MIN)) / (F_MAX - F_MIN)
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

/* ================= 声场：逐点计算底色缓存 + 双曲线族 + 波前 ================= */
let fieldCache = { key: '', canvas: null }
function buildFieldCanvas(key, f, d) {
  const lam = lambdaOf(f)
  const w = FIELD.x1 - FIELD.x0
  const h = FIELD.y1 - FIELD.y0
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const cctx = c.getContext('2d')
  const img = cctx.createImageData(w, h)
  const data = img.data
  let p = 0
  for (let j = 0; j < h; j++) {
    const Y = FIELD.y0 + j + 0.5
    const ym = (CY - Y) / SC
    for (let i = 0; i < w; i++) {
      const X = FIELD.x0 + i + 0.5
      const xm = (X - SPK_X) / SC
      const dr = pathDiff(d, xm, ym).dr
      const t = normAmp(dr, lam) ** 2 // 相对声强 I ∝ A²
      data[p++] = Math.round(255 * t)
      data[p++] = Math.round(170 * t * t)
      data[p++] = Math.round(70 + 140 * (1 - t))
      data[p++] = 255
    }
  }
  cctx.putImageData(img, 0, 0)
  fieldCache = { key, canvas: c }
}

function drawField(ctx, s, clock) {
  const lam = lambdaOf(s.f)
  const key = `${s.f}|${s.d.toFixed(2)}`
  if (fieldCache.key !== key || !fieldCache.canvas) buildFieldCanvas(key, s.f, s.d)
  const FW = FIELD.x1 - FIELD.x0
  const FH = FIELD.y1 - FIELD.y0
  const sy1 = CY - (s.d / 2) * SC
  const sy2 = CY + (s.d / 2) * SC

  /* 底色（透明度随发声包络变化：待发声时暗淡可见） */
  ctx.save()
  ctx.globalAlpha = 0.30 + 0.62 * s.env
  ctx.drawImage(fieldCache.canvas, FIELD.x0, FIELD.y0, FW, FH)
  ctx.restore()
  ctx.save()
  ctx.strokeStyle = 'rgba(120,150,175,0.45)'
  ctx.lineWidth = 1
  ctx.strokeRect(FIELD.x0, FIELD.y0, FW, FH)
  ctx.restore()

  ctx.save()
  ctx.beginPath()
  ctx.rect(FIELD.x0, FIELD.y0, FW, FH)
  ctx.clip()

  /* 扩散波前（发声时，间距一个波长，慢动） */
  if (s.env > 0.05) {
    const PXM = SC * lam
    const shift = (clock * 26) % PXM
    for (const sy of [sy1, sy2]) {
      for (let i = 0; i < 8; i++) {
        const rad = i * PXM + shift
        if (rad < 8) continue
        const alpha = 0.24 * s.env * (1 - rad / (8 * PXM))
        if (alpha < 0.012) continue
        ctx.beginPath()
        ctx.arc(SPK_X + 11, sy, rad, 0, Math.PI * 2)
        ctx.strokeStyle = `rgba(255,236,179,${alpha.toFixed(3)})`
        ctx.lineWidth = 1
        ctx.stroke()
      }
    }
  }

  /* 双曲线族：红实线 = 加强线（Δr = nλ），蓝虚线 = 减弱线（Δr = (n+½)λ） */
  const lines = fringeLines(s.d, lam, (FIELD.x1 - SPK_X) / SC, HALF_Y / SC)
  const lineAlpha = 0.42 + 0.5 * s.env
  for (const l of lines) {
    ctx.strokeStyle = l.constructive
      ? `rgba(255,120,90,${lineAlpha.toFixed(3)})`
      : `rgba(120,205,255,${lineAlpha.toFixed(3)})`
    ctx.lineWidth = l.constructive ? 1.5 : 1.3
    ctx.setLineDash(l.constructive ? [] : [4, 3])
    if (l.order === 0) {
      /* 中垂线 y = 0：水平直线（等波程，始终加强） */
      ctx.beginPath()
      ctx.moveTo(FIELD.x0, CY)
      ctx.lineTo(FIELD.x1, CY)
      ctx.stroke()
    } else {
      for (const sgn of [1, -1]) {
        ctx.beginPath()
        l.pts.forEach(([xm, ym], idx) => {
          const X = SPK_X + xm * SC
          const Y = CY - sgn * ym * SC
          if (idx === 0) ctx.moveTo(X, Y)
          else ctx.lineTo(X, Y)
        })
        ctx.stroke()
      }
    }
  }
  ctx.setLineDash([])
  ctx.restore()

  /* 图例（声场左下角） */
  ctx.save()
  rr(ctx, FIELD.x0 + 5, FIELD.y1 - 17, 190, 13, 3)
  ctx.fillStyle = 'rgba(10,16,20,0.66)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,150,120,0.9)'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(FIELD.x0 + 10, FIELD.y1 - 10.5)
  ctx.lineTo(FIELD.x0 + 22, FIELD.y1 - 10.5)
  ctx.stroke()
  txt(ctx, '加强线 Δr=nλ', FIELD.x0 + 26, FIELD.y1 - 10.5, '#FFCCBC', 6.4, 'left', 700)
  ctx.strokeStyle = 'rgba(120,205,255,0.95)'
  ctx.setLineDash([3, 2])
  ctx.beginPath()
  ctx.moveTo(FIELD.x0 + 96, FIELD.y1 - 10.5)
  ctx.lineTo(FIELD.x0 + 108, FIELD.y1 - 10.5)
  ctx.stroke()
  ctx.setLineDash([])
  txt(ctx, '减弱线 (n+½)λ', FIELD.x0 + 112, FIELD.y1 - 10.5, '#B3E5FC', 6.4, 'left', 700)
  ctx.restore()
}

/* ================= 顶部卡片：A–Δr 曲线 ================= */
function chartXMaxOf(d, lam) {
  return Math.max(d * 1.05, 1.6 * lam)
}
function tickLabelOf(m) {
  /* m = Δr/λ 的 0.5 倍整数：0, 0.5, 1, 1.5, 2 … */
  if (m === 0) return '0'
  if (m === 2) return 'λ'
  if (m % 2 === 0) return `${m / 2}λ`
  if (m === 1) return 'λ/2'
  return `${m}λ/2`
}
function drawChartCard(ctx, s) {
  const { x, y, w, h } = CHART_CARD
  const lam = lambdaOf(s.f)
  ctx.save()
  rr(ctx, x, y, w, h, 10)
  ctx.fillStyle = 'rgba(17,27,36,0.94)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(90,130,160,0.4)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  txt(ctx, '📈 合振幅–波程差曲线（A/A₀ – Δr）', x + 12, y + 12, '#DCE8F0', 10.2, 'left', 800)
  txt(ctx, `实测 ${s.rows.length} 点`, x + w - 10, y + 12, 'rgba(200,220,235,0.7)', 8.4, 'right', 700)

  const px0 = x + 32
  const py0 = y + 25
  const pw = w - 46
  const ph = h - 43
  const xMax = chartXMaxOf(s.d, lam)
  const xOf = dr => px0 + (dr / xMax) * pw
  const yOf = a => py0 + ph - (a / 2) * ph // a ∈ [0, 2]（A/A₀）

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
  txt(ctx, '2A₀', px0 - 4, py0, 'rgba(170,195,215,0.8)', 6.4, 'right', 700, MONO)
  txt(ctx, 'A/A₀', px0 - 26, py0 - 3, '#78909C', 5.6, 'left', 700, MONO)

  /* Δr = k·λ/2 竖虚线 + 刻度：偶 k（整数 λ）加强，奇 k 减弱 */
  const mMax = Math.floor((xMax / lam) * 2 + 1e-9)
  for (let m = 0; m <= mMax; m++) {
    const drv = (m * lam) / 2
    if (drv > xMax + 1e-9) break
    const gx = xOf(drv)
    const con = m % 2 === 0
    ctx.save()
    ctx.strokeStyle = con ? 'rgba(255,120,90,0.5)' : 'rgba(100,170,255,0.5)'
    ctx.lineWidth = 0.9
    ctx.setLineDash([3, 3])
    ctx.beginPath()
    ctx.moveTo(gx, py0)
    ctx.lineTo(gx, py0 + ph)
    ctx.stroke()
    ctx.restore()
    txt(ctx, tickLabelOf(m), gx, py0 + ph + 9, con ? 'rgba(255,150,120,0.95)' : 'rgba(130,200,255,0.95)', 6.4, 'center', 700, MONO)
  }

  /* 理论曲线 A/A₀ = 2|cos(πΔr/λ)| */
  ctx.strokeStyle = '#4DD0E1'
  ctx.lineWidth = 1.6
  ctx.lineJoin = 'round'
  ctx.beginPath()
  const N = 150
  for (let i = 0; i <= N; i++) {
    const drv = (xMax * i) / N
    const a = ampFactor(drv, lam)
    const px = xOf(drv)
    const py = yOf(a)
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.stroke()

  /* 自动扫描记录点 */
  s.rows.forEach(r => {
    const px = xOf(r.dr)
    const py = yOf(ampFactor(r.dr, lam))
    ctx.beginPath()
    ctx.arc(px, py, 2.8, 0, Math.PI * 2)
    ctx.fillStyle = r.constructive ? '#FF5252' : '#40C4FF'
    ctx.fill()
    ctx.strokeStyle = '#101A22'
    ctx.lineWidth = 1
    ctx.stroke()
  })

  /* 当前麦克风工作点 */
  const pd = pathDiff(s.d, s.micX, s.micY)
  const cls = classifyDr(pd.dr, lam)
  const px = xOf(Math.min(pd.dr, xMax))
  const py = yOf(ampFactor(pd.dr, lam))
  const pul = 1 + 0.25 * Math.abs(Math.sin(s.clock * 6))
  ctx.beginPath()
  ctx.arc(px, py, 3.3 * pul, 0, Math.PI * 2)
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  ctx.strokeStyle = cls.type === 'constructive' ? '#FF5252' : cls.type === 'destructive' ? '#40C4FF' : '#FFB300'
  ctx.lineWidth = 1.6
  ctx.stroke()
  ctx.restore()
}

/* ================= 顶部卡片：实时读数 ================= */
function drawReadCard(ctx, s) {
  const { x, y, w, h } = READ_CARD
  const lam = lambdaOf(s.f)
  const pd = pathDiff(s.d, s.micX, s.micY)
  const cls = classifyDr(pd.dr, lam)
  const deg = phaseDeg(pd.dr, lam)
  const amp = ampFactor(pd.dr, lam)
  const ratio = pd.dr / lam
  ctx.save()
  rr(ctx, x, y, w, h, 10)
  ctx.fillStyle = 'rgba(17,27,36,0.94)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(90,130,160,0.4)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  txt(ctx, '🔊 实时读数', x + 12, y + 12, '#DCE8F0', 10.2, 'left', 800)
  const stateTxt = s.scanning ? '自动扫描中' : s.driving ? '正在发声' : '待发声'
  txt(ctx, stateTxt, x + w - 10, y + 12, s.scanning ? '#CE93D8' : s.driving ? '#FFB74D' : 'rgba(200,220,235,0.6)', 8.4, 'right', 700)

  txt(ctx, `f = ${s.f.toFixed(0)} Hz  →  λ = ${lam.toFixed(3)} m`, x + 12, y + 30, '#FFD54F', 9.2, 'left', 800, MONO)
  txt(ctx, `d = ${s.d.toFixed(2)} m`, x + w - 10, y + 30, '#4DD0E1', 9.2, 'right', 800, MONO)
  txt(ctx, `M (x = ${s.micX.toFixed(2)} m, y = ${s.micY.toFixed(2)} m)`, x + 12, y + 43, 'rgba(200,220,235,0.9)', 8.2, 'left', 700, MONO)
  txt(ctx, `r₁ = ${pd.r1.toFixed(3)}  r₂ = ${pd.r2.toFixed(3)} m`, x + w - 10, y + 43, 'rgba(200,220,235,0.9)', 8.2, 'right', 700, MONO)
  txt(ctx, `Δr = ${pd.dr.toFixed(3)} m = ${ratio.toFixed(2)}λ   Δφ = ${deg.toFixed(0)}°`, x + 12, y + 56, '#FFE082', 8.4, 'left', 700, MONO)

  const stColor = cls.type === 'constructive' ? '#76FF03' : cls.type === 'destructive' ? '#40C4FF' : '#FFB300'
  txt(ctx, `A/A₀ = ${amp.toFixed(2)}   状态：● ${cls.label}`, x + 12, y + 70, stColor, 8.8, 'left', 800)
  ctx.restore()
}

/* ================= 底部状态摘要 ================= */
function summaryText(s) {
  const lam = lambdaOf(s.f)
  const pd = pathDiff(s.d, s.micX, s.micY)
  const cls = classifyDr(pd.dr, lam)
  const ratio = pd.dr / lam
  const amp = ampFactor(pd.dr, lam)
  if (s.scanning) {
    return `自动扫描中：麦克风沿 x = ${s.micX.toFixed(2)} m 的竖直测量线从 y = ${MIC_Y_MIN.toFixed(2)} m 扫到 +${MIC_Y_MAX.toFixed(2)} m（当前 y = ${s.micY.toFixed(2)} m），跨过 Δr = nλ 加强、Δr = (n+½)λ 减弱时自动记录…`
  }
  if (s.driving) {
    if (cls.type === 'constructive') {
      return `加强（相长干涉）：Δr = r₂ − r₁ = ${pd.dr.toFixed(3)} m ≈ ${cls.ratioLabel} → Δφ = ${phaseDeg(pd.dr, lam).toFixed(0)}°（同相）→ 合振幅 A = ${amp.toFixed(2)} A₀ ≈ 2A₀（最响）`
    }
    if (cls.type === 'destructive') {
      return `减弱（相消干涉）：Δr = r₂ − r₁ = ${pd.dr.toFixed(3)} m ≈ ${cls.ratioLabel} → Δφ = ${phaseDeg(pd.dr, lam).toFixed(0)}°（反相）→ 合振幅 A = ${amp.toFixed(2)} A₀ ≈ 0（几乎无声）`
    }
    return `中间状态：Δr = ${pd.dr.toFixed(3)} m = ${ratio.toFixed(2)}λ，Δφ = ${phaseDeg(pd.dr, lam).toFixed(0)}° → A = 2A₀|cos(πΔr/λ)| = ${amp.toFixed(2)} A₀（${cls.label}）—— 再移麦克风或调 f、d`
  }
  if (s.rows.length >= 3) {
    const nc = s.rows.filter(r => r.constructive).length
    return `已记录 ${s.rows.length} 个点：加强点 ${nc} 个（Δr = nλ，A = 2A₀）、减弱点 ${s.rows.length - nc} 个（Δr = (n+½)λ，A = 0）—— 合振幅只由 Δr/λ 决定`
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
  const lam = lambdaOf(s.f)
  const sy1 = CY - (s.d / 2) * SC
  const sy2 = CY + (s.d / 2) * SC

  if (run) drawWires(ctx)
  if (run) drawField(ctx, s, clock)
  if (inst.rail) drawRail(ctx, s.d)
  if (inst.spk) {
    drawSpeakerMini(ctx, SPK_X, sy1, { active, clock })
    drawSpeakerMini(ctx, SPK_X, sy2, { active, clock })
    txt(ctx, 'S₁', SPK_X - 2, sy1 - 13, '#E0F7FA', 7.8, 'center', 800, MONO)
    txt(ctx, 'S₂', SPK_X - 2, sy2 + 13, '#E0F7FA', 7.8, 'center', 800, MONO)
  }

  /* 麦克风与当前判定 */
  const pd = pathDiff(s.d, s.micX, s.micY)
  const cls = classifyDr(pd.dr, lam)
  const amp = ampFactor(pd.dr, lam)
  const clsColor = cls.type === 'constructive' ? '#FF5252' : cls.type === 'destructive' ? '#40C4FF' : '#FFB300'
  if (inst.mic) {
    const mx = SPK_X + s.micX * SC
    const my = CY - s.micY * SC
    drawMic(ctx, mx, my, { ringColor: s.driving ? clsColor : 'rgba(176,190,197,0.85)', clock })
  }
  if (inst.gen) drawGen(ctx, s, { active, clock })

  /* 装配阶段：亮虚线框标出下一个要装的器材（可点击） */
  if (!run && nextPart) {
    const r = GHOST_RECT[nextPart]
    drawGhostBox(ctx, r[0], r[1], r[2], r[3], GHOST_TXT[nextPart], clock, '👆 点这里安装')
  }

  /* 运行阶段：判定横幅（桌面木纹上方） */
  if (run && inst.mic && s.driving) {
    let text
    let bg
    let stroke
    let color
    if (cls.type === 'constructive') {
      text = `● 加强（相长干涉）：Δr ≈ ${cls.ratioLabel} = ${pd.dr.toFixed(3)} m → A ≈ ${amp.toFixed(2)} A₀（最响）`
      bg = 'rgba(16,62,40,0.9)'
      stroke = 'rgba(102,187,106,0.75)'
      color = '#C8E6C9'
    } else if (cls.type === 'destructive') {
      text = `● 减弱（相消干涉）：Δr ≈ ${cls.ratioLabel} = ${pd.dr.toFixed(3)} m → A ≈ ${amp.toFixed(2)} A₀（几乎无声）`
      bg = 'rgba(14,40,80,0.92)'
      stroke = 'rgba(100,181,246,0.75)'
      color = '#BBDEFB'
    } else {
      text = `● 中间（${cls.label.slice(3, -1)}）：Δr = ${pd.dr.toFixed(3)} m = ${(pd.dr / lam).toFixed(2)}λ → A = ${amp.toFixed(2)} A₀`
      bg = 'rgba(70,50,10,0.92)'
      stroke = 'rgba(255,183,77,0.7)'
      color = '#FFE0B2'
    }
    ctx.save()
    ctx.font = `700 10px ${FONT}`
    const tw = ctx.measureText(text).width + 18
    ctx.restore()
    tag(ctx, -tw / 2, 86, text, { bg, stroke, color, fs: 10, h: 21 })
  }

  /* 顶部卡片 */
  if (run) {
    drawChartCard(ctx, s)
    drawReadCard(ctx, s)
  }

  /* 顶部标题（手机横屏：SceneShell 的「动手任务」气泡浮在画布左上角，标题右移让开、副标题隐藏） */
  const kUi = Math.min(W / 720, H / 480)
  const landCompact = W / H > 1.72
  const ox = landCompact ? Math.max(92, 92 / kUi) : 0
  txt(ctx, '声波干涉 · 双扬声器 · 自己动手', -344 + ox, -214, '#F2F7FA', 15, 'left', 800)
  if (!landCompact) {
    txt(ctx, '按顺序装配 → 调频率 f、间距 d → 移动麦克风 M 或自动扫描 → 读 Δr、Δφ、A/A₀', -344, -195, 'rgba(170,195,215,0.85)', 9.4, 'left', 600)
  }
  tagRight(ctx, 344, -217, run ? `高中挑战 · d = ${s.d.toFixed(2)} m` : `高中挑战 · 装配 ${ORDER.filter(k => inst[k]).length}/4`, {
    fs: 9, h: 18, padX: 8, bg: 'rgba(21,101,192,0.28)', stroke: 'rgba(100,181,246,0.6)', color: '#BBDEFB',
  })

  /* 底部：状态摘要 + 提示 + 结论胶囊 */
  const sum = summaryText(s)
  const sumFs = fitFs(ctx, sum, 684, 10.6, 7.4, 700)
  txt(ctx, sum, 0, 184, 'rgba(220,235,245,0.95)', sumFs, 'center', 700)
  const hint = run
    ? '💡 Δr = r₁ − r₂（M 到 S₁、S₂ 的波程差）；Δφ = 2πΔr/λ；A = 2A₀|cos(Δφ/2)| = 2A₀|cos(πΔr/λ)|；Δr = nλ 加强（A = 2A₀），Δr = (n+½)λ 减弱（A = 0）；v = 340 m/s（约 15 ℃ 空气）'
    : `顺序：${ORDER_TEXT}（点橙色按钮，或直接点画布上亮着的虚线框）`
  txt(ctx, hint, 0, 200, 'rgba(150,175,195,0.8)', fitFs(ctx, hint, 690, 7.8, 6.6, 600), 'center', 600)

  const doneObs = run && s.rows.length >= 3 && s.rows.some(r => r.constructive) && s.rows.some(r => !r.constructive)
  if (doneObs) {
    const cTxt = '结论：Δr = nλ 处加强（相长干涉，A = 2A₀）；Δr = (n+½)λ 处减弱（相消干涉，A = 0）；合振幅 A = 2A₀|cos(φ/2)| 只由 Δr/λ 决定 —— 加强区与减弱区相间分布'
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
    rr(ctx, 30, 36, 36, 5, 1.5)
    ctx.fillStyle = '#455A64'
    ctx.fill()
    ctx.strokeStyle = '#0C1418'
    ctx.lineWidth = 1
    ctx.stroke()
    const rg = ctx.createLinearGradient(45, 0, 51, 0)
    rg.addColorStop(0, '#90A4AE')
    rg.addColorStop(1, '#263238')
    rr(ctx, 45, 4, 6, 34, 2)
    ctx.fillStyle = rg
    ctx.fill()
    ctx.strokeStyle = '#0C1418'
    ctx.stroke()
    ctx.strokeStyle = '#ECEFF1'
    for (let i = 0; i < 7; i++) {
      ctx.lineWidth = i % 2 === 0 ? 0.9 : 0.6
      ctx.beginPath()
      ctx.moveTo(45, 7 + i * 4.6)
      ctx.lineTo(i % 2 === 0 ? 41 : 43, 7 + i * 4.6)
      ctx.stroke()
    }
    rr(ctx, 43, 16, 10, 5, 1)
    ctx.fillStyle = '#FFB74D'
    ctx.fill()
    rr(ctx, 43, 26, 10, 5, 1)
    ctx.fill()
  } else if (kind === 'spk') {
    for (const y of [15, 32]) {
      rr(ctx, 30, y - 6.5, 12, 13, 2)
      ctx.fillStyle = '#455A64'
      ctx.fill()
      ctx.strokeStyle = '#0C1418'
      ctx.lineWidth = 1
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(42, y - 5.5)
      ctx.lineTo(51, y - 7.5)
      ctx.lineTo(51, y + 7.5)
      ctx.lineTo(42, y + 5.5)
      ctx.closePath()
      ctx.fillStyle = '#78909C'
      ctx.fill()
      ctx.stroke()
      ctx.beginPath()
      ctx.ellipse(51, y, 1.8, 7.2, 0, 0, Math.PI * 2)
      ctx.fillStyle = '#1A242B'
      ctx.fill()
    }
    txt(ctx, 'S₁', 24, 15, '#B0BEC5', 7.5, 'right', 800, MONO)
    txt(ctx, 'S₂', 24, 32, '#B0BEC5', 7.5, 'right', 800, MONO)
  } else if (kind === 'mic') {
    ctx.strokeStyle = '#B0BEC5'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(52, 20)
    ctx.lineTo(52, 40)
    ctx.stroke()
    ctx.fillStyle = '#455A64'
    ctx.beginPath()
    ctx.ellipse(52, 40, 7, 2.2, 0, 0, Math.PI * 2)
    ctx.fill()
    const mg = ctx.createLinearGradient(46, 0, 58, 0)
    mg.addColorStop(0, '#90A4AE')
    mg.addColorStop(1, '#263238')
    rr(ctx, 46, 6, 12, 17, 5)
    ctx.fillStyle = mg
    ctx.fill()
    ctx.strokeStyle = '#ECEFF1'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(52, 14.5, 13.5, 0, Math.PI * 2)
    ctx.strokeStyle = '#FB8C00'
    ctx.lineWidth = 1.6
    ctx.stroke()
    txt(ctx, 'M', 66, 10, '#FFE0B2', 7.5, 'center', 800, MONO)
  } else if (kind === 'gen') {
    const g = ctx.createLinearGradient(0, 10, 0, 36)
    g.addColorStop(0, '#546E7A')
    g.addColorStop(1, '#1B262D')
    rr(ctx, 8, 10, 80, 26, 3)
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = '#0C1418'
    ctx.lineWidth = 1
    ctx.stroke()
    rr(ctx, 13, 14, 30, 13, 2)
    ctx.fillStyle = '#0B2E1E'
    ctx.fill()
    txt(ctx, '680', 16, 21, '#7CFFB2', 8.5, 'left', 800, MONO)
    txt(ctx, 'Hz', 41, 22, '#4DB6AC', 5.5, 'right', 700, MONO)
    ctx.beginPath()
    ctx.arc(66, 21, 7.5, 0, Math.PI * 2)
    ctx.fillStyle = '#546E7A'
    ctx.fill()
    ctx.strokeStyle = '#B0BEC5'
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(18, 33, 2, 0, Math.PI * 2)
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
export default function NbSoundInterferenceLab() {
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
    installed: { rail: false, spk: false, mic: false, gen: false },
    msg: INIT_MSG,
    f: F_DEFAULT,
    d: D_DEFAULT,
    micX: MIC_X_DEFAULT,
    micY: MIC_Y_DEFAULT,
    driving: false,
    scanning: false,
    scanT0: 0,
    scanList: [],
    env: 0,
    lastT: 0,
    lastHold: 'off',
    rows: [],
    clock: 0,
  })

  function getTone() {
    if (!toneRef.current) toneRef.current = createInterferenceTone()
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
      const dt = Math.max(0, Math.min(0.05, clock - (s.lastT || clock)))
      s.lastT = clock

      /* 自动扫描：麦克风沿 x = const 的竖直测量线从 y = −MIC_Y_MAX 上扫到 +MIC_Y_MAX（整条对称测量线） */
      if (s.scanning) {
        const u = clamp01((clock - s.scanT0) / SCAN_DURATION)
        s.micY = Math.round((MIC_Y_MIN + (MIC_Y_MAX - MIC_Y_MIN) * u) * 1000) / 1000
        for (const c of s.scanList) {
          if (c.rec || s.micY < c.y - 1e-9) continue
          c.rec = true
          s.rows.push({
            key: `${s.f}|${s.d.toFixed(2)}|${s.micX.toFixed(2)}|${c.y.toFixed(3)}`,
            y: c.y,
            dr: c.dr,
            ratio: c.ratio,
            constructive: c.constructive,
            n: c.n,
            ratioLabel: c.ratioLabel,
          })
          s.rows.sort((a, b) => a.y - b.y)
          s.msg = `✓ 记录（y = ${c.y.toFixed(3)} m）：Δr = ${c.ratioLabel} λ = ${c.dr.toFixed(3)} m → ${c.constructive ? `加强（n = ${c.n}，A = 2A₀）` : '减弱（A = 0）'}。继续扫描…`
        }
        if (u >= 1) {
          s.scanning = false
          s.micY = MIC_Y_MAX
          const nc = s.rows.filter(r => r.constructive).length
          const nd = s.rows.length - nc
          s.msg = `自动扫描完成（x = ${s.micX.toFixed(2)} m，y：${MIC_Y_MIN.toFixed(2)} → +${MIC_Y_MAX.toFixed(2)} m）：记录 ${s.rows.length} 个点 —— 加强点 ${nc} 个（Δr = nλ，A = 2A₀）、减弱点 ${nd} 个（Δr = (n+½)λ，A = 0）；图样关于 y = 0 上下对称，合振幅只由 Δr/λ 决定。`
        }
      }

      /* 发声包络 */
      if (s.driving) {
        s.env += (1 - s.env) * Math.min(1, dt * 8)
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

      /* 干涉声效：两列同频同相正弦波，音量随合振幅 |cos(πΔr/λ)| 变化（示意） */
      const tone = toneRef.current
      if (tone) {
        if (s.driving) {
          const lam = lambdaOf(s.f)
          const pd = pathDiff(s.d, s.micX, s.micY)
          const k = normAmp(pd.dr, lam)
          const lv = Math.round(0.27 * k * 100) / 100
          const hKey = `${s.f.toFixed(0)}|${lv.toFixed(2)}`
          if (hKey !== s.lastHold) {
            s.lastHold = hKey
            if (lv > 0.004) tone.holdPair(s.f, lv, 0)
            else tone.stopHold()
          }
        } else if (s.lastHold !== 'off') {
          s.lastHold = 'off'
          tone.stopHold()
        }
      }

      const lam = lambdaOf(s.f)
      const pd = pathDiff(s.d, s.micX, s.micY)
      const cls = classifyDr(pd.dr, lam)
      const count = ORDER.filter(k => s.installed[k]).length
      const key = `${s.phase}|${count}|${s.msg}|${s.f}|${s.d.toFixed(2)}|${s.micX.toFixed(2)}|${s.micY.toFixed(2)}|${cls.type}|${s.driving ? 1 : 0}|${s.scanning ? 1 : 0}|${s.rows.length}|${s.env > 0.5 ? 1 : 0}`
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
    s.scanList = []
  }

  function stopDrive(s) {
    s.driving = false
    s.scanning = false
    s.scanList = []
    s.env = 0
    if (toneRef.current) toneRef.current.stopHold()
    s.lastHold = 'off'
  }

  function toggleDrive() {
    const s = S_.current
    if (s.phase !== 'run' || s.scanning) return
    const tone = getTone()
    tone.unlock()
    const lam = lambdaOf(s.f)
    const pd = pathDiff(s.d, s.micX, s.micY)
    const cls = classifyDr(pd.dr, lam)
    const amp = ampFactor(pd.dr, lam)
    if (s.driving) {
      s.driving = false
      s.env = 0
      tone.stopHold()
      s.lastHold = 'off'
      s.msg = `已停止发声：f = ${s.f.toFixed(0)} Hz。${s.rows.length ? '观察记录仍保留在表中；移动麦克风 M 再点「▶ 开始发声」听声音大小。' : '把麦克风 M 移到加强点或减弱点，再点「▶ 开始发声」听声音大小。'}`
    } else {
      s.driving = true
      const feel = cls.type === 'constructive' ? '声音最响' : cls.type === 'destructive' ? '几乎听不到' : '介于最响与最弱之间'
      s.msg = `开始发声：f = ${s.f.toFixed(0)} Hz（λ = ${lam.toFixed(3)} m）—— M 点 Δr = ${pd.dr.toFixed(3)} m = ${(pd.dr / lam).toFixed(2)}λ，Δφ = ${phaseDeg(pd.dr, lam).toFixed(0)}° → ${cls.label}，A = ${amp.toFixed(2)} A₀（${feel}）。`
    }
    bump()
  }

  function startScan() {
    const s = S_.current
    if (s.phase !== 'run' || s.scanning) return
    const tone = getTone()
    tone.unlock()
    const lam = lambdaOf(s.f)
    clearRows(s)
    s.driving = true
    s.scanning = true
    s.scanT0 = performance.now() / 1000
    s.micY = MIC_Y_MIN
    const base = scanCrossings(s.d, lam, s.micX, MIC_Y_MAX)
    const list = []
    for (const c of base) {
      /* 测量线关于 y = 0 对称：y > 0 的交叉点在 y < 0 处也有一处（Δr 相同） */
      if (c.y > 1e-9) list.push({ ...c, y: -c.y, rec: false })
      list.push({ ...c, rec: false })
    }
    list.sort((a, b) => a.y - b.y)
    s.scanList = list
    s.msg = `自动扫描中：麦克风沿 x = ${s.micX.toFixed(2)} m 的竖直测量线从 y = ${MIC_Y_MIN.toFixed(2)} m 扫到 +${MIC_Y_MAX.toFixed(2)} m（${SCAN_DURATION} s），经过各加强点 Δr = nλ 与减弱点 Δr = (n+½)λ 时自动记录。`
    bump()
  }

  function setFreq(v) {
    const s = S_.current
    if (s.phase !== 'run' || s.scanning) return
    const f = Math.round(v / F_STEP) * F_STEP
    if (f === s.f) return
    stopDrive(s)
    clearRows(s)
    s.f = f
    const lam = lambdaOf(f)
    s.msg = `声源频率 f = ${f} Hz：λ = v/f = ${lam.toFixed(3)} m，d/λ = ${(s.d / lam).toFixed(2)} —— 声场图样与曲线已更新，观察记录已清空。`
    bump()
  }

  function setD(v) {
    const s = S_.current
    if (s.phase !== 'run' || s.scanning) return
    const d = Math.round(Math.round(v / D_STEP) * D_STEP * 100) / 100
    if (Math.abs(d - s.d) < 1e-6) return
    stopDrive(s)
    clearRows(s)
    s.d = d
    s.msg = `扬声器间距 d = ${d.toFixed(2)} m（S₁ 上、S₂ 下沿滑轨对称移动）：d/λ = ${(d / lambdaOf(s.f)).toFixed(2)} —— 声场图样与曲线已更新，观察记录已清空。`
    bump()
  }

  function setMicX(v) {
    const s = S_.current
    if (s.phase !== 'run' || s.scanning) return
    const x = Math.round(Math.round(v / MIC_X_STEP) * MIC_X_STEP * 100) / 100
    if (Math.abs(x - s.micX) < 1e-6) return
    s.micX = Math.max(MIC_X_MIN, Math.min(MIC_X_MAX, x))
    clearRows(s)
    s.msg = `麦克风水平距离 x = ${s.micX.toFixed(2)} m：r₁、r₂、Δr 已重新计算（观察记录已清空）。${s.driving ? '' : '点「▶ 开始发声」听该点声音大小。'}`
    bump()
  }

  function setMicY(v) {
    const s = S_.current
    if (s.phase !== 'run' || s.scanning) return
    const y = Math.round(Math.round(v / MIC_Y_STEP) * MIC_Y_STEP * 100) / 100
    s.micY = Math.max(MIC_Y_MIN, Math.min(MIC_Y_MAX, y))
    bump()
  }

  function resetAll() {
    const s = S_.current
    s.phase = 'build'
    s.installed = { rail: false, spk: false, mic: false, gen: false }
    s.msg = INIT_MSG
    s.f = F_DEFAULT
    s.d = D_DEFAULT
    s.micX = MIC_X_DEFAULT
    s.micY = MIC_Y_DEFAULT
    s.driving = false
    s.scanning = false
    s.scanList = []
    s.env = 0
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
  const lam = lambdaOf(s.f)
  const pd = pathDiff(s.d, s.micX, s.micY)
  const cls = classifyDr(pd.dr, lam)
  const deg = phaseDeg(pd.dr, lam)
  const rows = s.rows
  const doneObs = s.phase === 'run' && rows.length >= 3 && rows.some(r => r.constructive) && rows.some(r => !r.constructive)
  const fPct = ((s.f - F_MIN) / (F_MAX - F_MIN)) * 100
  const dPct = ((s.d - D_MIN) / (D_MAX - D_MIN)) * 100
  const mxPct = ((s.micX - MIC_X_MIN) / (MIC_X_MAX - MIC_X_MIN)) * 100
  const stColor = cls.type === 'constructive' ? '#C62828' : cls.type === 'destructive' ? '#1565C0' : '#E65100'

  const statusHeading = s.phase === 'build'
    ? (ORDER.filter(k => inst[k]).length === 0 ? '🔧 先装「扬声器滑轨」' : '🔧 装配中')
    : s.scanning
      ? '📶 自动扫描中'
      : s.driving
        ? (cls.type === 'constructive' ? '🔴 加强！相长干涉' : cls.type === 'destructive' ? '🔵 减弱！相消干涉' : '⚙️ 正在发声')
        : rows.length ? '✓ 已记录数据' : '✓ 已装好 · 待发声'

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
            {s.phase === 'build' ? (compact ? '' : '点橙色「▶」按钮开始') : (compact ? '调 f/d · 移 M · 扫描' : '调 f、d · 移麦克风 · 扫描')}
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
          <b style={{ color: s.phase === 'build' ? '#EF6C00' : s.scanning ? '#6A1B9A' : s.driving ? stColor : '#2E7D32', fontSize: compact ? 10.5 : 11 }}>
            {statusHeading}
          </b>
          <span style={{ color: '#546E7A', lineHeight: 1.55 }}>{s.msg}</span>
        </div>

        {s.phase === 'run' && (
          <>
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>{compact ? '🎚 声源频率 f' : '🎚 声源频率 f（两扬声器同频同相）'}</span>
                <b style={{ ...styles.ctlVal, color: '#E65100', fontFamily: MONO, ...(compact ? { fontSize: 10 } : null) }}>{s.f.toFixed(0)} Hz</b>
              </div>
              <input
                type="range"
                className="res-slider"
                data-role="freq"
                min={F_MIN}
                max={F_MAX}
                step={F_STEP}
                value={s.f}
                disabled={s.scanning}
                onChange={e => setFreq(parseFloat(e.target.value))}
                style={{ ...styles.slider, background: `linear-gradient(90deg, #FB8C00 0%, #FB8C00 ${fPct}%, #DDE5ED ${fPct}%, #DDE5ED 100%)` }}
              />
              <div style={styles.sliderScale}>
                <span>{F_MIN} Hz</span>
                <span style={{ color: '#1565C0', fontWeight: 800 }}>λ = v/f = {lam.toFixed(3)} m</span>
                <span>{F_MAX} Hz</span>
              </div>
            </div>

            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>{compact ? '📏 扬声器间距 d' : '📏 扬声器间距 d（沿滑轨对称）'}</span>
                <b style={{ ...styles.ctlVal, color: '#00695C', fontFamily: MONO, ...(compact ? { fontSize: 10 } : null) }}>{s.d.toFixed(2)} m</b>
              </div>
              <input
                type="range"
                className="res-slider"
                data-role="d"
                min={D_MIN}
                max={D_MAX}
                step={D_STEP}
                value={s.d}
                disabled={s.scanning}
                onChange={e => setD(parseFloat(e.target.value))}
                style={{ ...styles.slider, background: `linear-gradient(90deg, #00897B 0%, #00897B ${dPct}%, #DDE5ED ${dPct}%, #DDE5ED 100%)` }}
              />
              <div style={styles.sliderScale}>
                <span>{D_MIN.toFixed(2)} m</span>
                <span style={{ color: '#00695C', fontWeight: 800 }}>d/λ = {(s.d / lam).toFixed(2)}</span>
                <span>{D_MAX.toFixed(2)} m</span>
              </div>
            </div>

            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>{compact ? '🎯 麦克风 M' : '🎯 麦克风 M 的位置'}</span>
                <b style={{ ...styles.ctlVal, color: '#1565C0', fontFamily: MONO, ...(compact ? { fontSize: 9 } : null) }}>
                  x {s.micX.toFixed(2)} · y {s.micY.toFixed(2)} m
                </b>
              </div>
              <div style={styles.subRow}>
                <span style={styles.subLbl}>x 水平距离</span>
                <b style={styles.subVal}>{s.micX.toFixed(2)} m</b>
              </div>
              <input
                type="range"
                className="res-slider"
                data-role="micx"
                min={MIC_X_MIN}
                max={MIC_X_MAX}
                step={MIC_X_STEP}
                value={s.micX}
                disabled={s.scanning}
                onChange={e => setMicX(parseFloat(e.target.value))}
                style={{ ...styles.slider, margin: '1px 0 1px', background: `linear-gradient(90deg, #1E88E5 0%, #1E88E5 ${mxPct}%, #DDE5ED ${mxPct}%, #DDE5ED 100%)` }}
              />
              <div style={styles.subRow}>
                <span style={styles.subLbl}>y 竖直偏移（+ 向上）</span>
                <b style={styles.subVal}>{s.micY.toFixed(2)} m</b>
              </div>
              <input
                type="range"
                className="res-slider"
                data-role="micy"
                min={MIC_Y_MIN}
                max={MIC_Y_MAX}
                step={MIC_Y_STEP}
                value={s.micY}
                disabled={s.scanning}
                onChange={e => setMicY(parseFloat(e.target.value))}
                style={{ ...styles.slider, margin: '1px 0 1px', background: `linear-gradient(90deg, #DDE5ED 0%, #6A1B9A 50%, #DDE5ED 100%)` }}
              />
              <div style={styles.sliderScale}>
                <span>{MIC_X_MIN.toFixed(2)} m</span>
                <span>y：−{Math.abs(MIC_Y_MIN).toFixed(2)} ~ +{MIC_Y_MAX.toFixed(2)} m</span>
                <span>{MIC_X_MAX.toFixed(2)} m</span>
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
                  ...(s.scanning ? styles.busy : null),
                  ...(compact ? { padding: '6px 4px', fontSize: 10.8 } : null),
                }}
                disabled={s.scanning}
                onClick={toggleDrive}
              >
                {s.driving ? '■ 停止发声' : '▶ 开始发声'}
              </button>
              <button
                type="button"
                className="res-sweep"
                data-act="scan"
                style={{ ...styles.sweepBtn, ...(s.scanning ? styles.sweepBtnOn : null), ...(compact ? { padding: '6px 4px', fontSize: 10.2 } : null) }}
                disabled={s.scanning}
                onClick={startScan}
              >
                {s.scanning ? '⏳ 扫描中…' : '📶 自动扫描'}
              </button>
            </div>

            <div style={styles.readRow}>
              {[
                { label: '波程差 Δr', value: `${pd.dr.toFixed(3)} m`, color: '#1565C0' },
                { label: '相位差 Δφ', value: `${deg.toFixed(0)}°`, color: '#6A1B9A' },
                { label: '状态', value: cls.short, color: stColor },
              ].map(c => (
                <div key={c.label} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8.5 } : null) }}>
                  <span>{c.label}</span>
                  <b style={{ color: c.color, fontSize: compact ? 10 : 12 }}>{c.value}</b>
                </div>
              ))}
            </div>

            {!compact && (
              <div style={styles.tipBox}>
                💡 <b>判断方法</b>：r₁、r₂ 是 M 到 S₁（上）、S₂（下）的距离，波程差 Δr = r₁ − r₂，相位差 Δφ = 2πΔr/λ。Δr/λ 与整数相差 ≤ 0.03 判为加强（Δr = nλ，A = 2A₀）；与半整数相差 ≤ 0.03 判为减弱（Δr = (n+½)λ，A = 0）；否则为中间。合振幅 A = 2A₀|cos(πΔr/λ)|；v 取 340 m/s（约 15 ℃ 空气）。
              </div>
            )}

            <div style={styles.tableBox}>
              <div style={styles.tableTitle}>📒 观察记录（{rows.length} 个点）</div>
              <div className="res-rows" style={{ ...styles.tableScroll, ...(compact ? { maxHeight: 92 } : null) }}>
                <table style={{ ...styles.table, ...(compact ? { fontSize: 8.6 } : null) }}>
                  <thead>
                    <tr>
                      <th style={styles.th}>判定</th>
                      <th style={styles.th}>y / m</th>
                      <th style={styles.th}>Δr / m</th>
                      <th style={styles.th}>Δr / λ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.length === 0 && (
                      <tr>
                        <td colSpan={4} style={styles.tdEmpty}>
                          点「📶 自动扫描」→ 麦克风沿竖直测量线上升，自动记录加强点（Δr = nλ）与减弱点（Δr = (n+½)λ）
                        </td>
                      </tr>
                    )}
                    {rows.map(r => (
                      <tr key={r.key}>
                        <td style={{ ...styles.td, fontWeight: 800, color: r.constructive ? '#C62828' : '#1565C0' }}>
                          {r.constructive ? `加强 n=${r.n}` : '减弱'}
                        </td>
                        <td style={{ ...styles.td, color: '#37474F', fontWeight: 700 }}>{r.y.toFixed(3)}</td>
                        <td style={{ ...styles.td, color: '#E65100', fontWeight: 700 }}>{r.dr.toFixed(3)}</td>
                        <td style={{ ...styles.td, color: '#2E7D32', fontWeight: 800 }}>{r.ratio.toFixed(1)}λ</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {doneObs && (
              <div style={styles.conclusion} data-role="conclusion">
                <b style={{ color: '#2E7D32' }}>结论：</b>波程差 Δr = r₁ − r₂ 决定该点强弱：Δr = nλ 处加强（相长干涉，A = 2A₀）；Δr = (n+½)λ 处减弱（相消干涉，A = 0，等幅）；合振幅 A = 2A₀|cos(Δφ/2)| = 2A₀|cos(πΔr/λ)| 只由 Δr/λ 决定 —— 加强区与减弱区相间分布（双曲线族）。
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
  subRow: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 6, fontSize: 9, color: '#607D8B', marginTop: 1 },
  subLbl: { fontSize: 9, color: '#607D8B' },
  subVal: { fontSize: 9.4, color: '#1565C0', fontFamily: MONO, fontWeight: 800 },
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