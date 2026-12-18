import { useEffect, useRef, useState } from 'react'
import { useCompactUI } from '../utils/compactUI'
import {
  NATURAL_OPTIONS, NATURAL_DEFAULT, DAMPING_OPTIONS, DAMPING_DEFAULT,
  DRIVE_MIN, DRIVE_MAX, DRIVE_STEP, DRIVE_DEFAULT,
  CHART_F_MIN, CHART_F_MAX, CHART_A_MAX,
  SWEEP_FROM, SWEEP_TO, SWEEP_STEP, SWEEP_DURATION,
  naturalOf, dampingOf, ampCm, peakFreq, peakAmpCm, phaseDeg, ratioOf, rpmOf, periodOf,
  inResonance, nearResonance, stateWord, ampWord, snapFreq, curvePoints, sweepFreqAt, bandwidthOf,
} from './soundResonanceModel'
import { createResonanceTone } from './resonanceTone'

/**
 * NbSoundResonanceLab — 「共振实验」Tab2 自己动手：受迫振动共振仪写实实验台（720×480）
 *
 * 1:1 实物还原（1 cm = 8 px）：
 *   - 铁架台：底座 30.5 × 2.5 cm（244×20 px）、立柱 24 cm（192 px，Ø1.2 cm）、横梁 33.5 cm（268×8 px）
 *   - 小型电动机（Ø4×6 cm：32×48 px）挂在横梁右端下方，输出轴前端装偏心轮 Ø3 cm（r=12 px），偏心距 e ≈ 0.56 cm（4.5 px）
 *   - 连杆 → 挂钩 → 弹簧振子：振子 Ø4×5 cm（32×40 px，圆柱形金属块），平衡位置在刻度尺 0 刻度处（y = 78）
 *   - 三根可换弹簧（软 f₀=1.4 Hz 蓝 / 中 f₀=2.0 Hz 绿 / 硬 f₀=2.8 Hz 红），阻尼片（小 ζ=0.05 / 中 0.10 / 大 0.20）
 *   - 竖直刻度尺 20 cm（16×160 px 宽 2 cm），分度 1 cm（8 px），0 刻度对准平衡位置；指针从振子右侧伸到尺面
 *   - 物理模型：A = A₀/√((1−r²)²+(2ζr)²)，A₀ = 0.30 cm，r = f_d/f₀；峰值 3.00 / 1.51 / 0.77 cm（±24 px 内），振子不碰底座、桌面
 *
 * 装配顺序：铁架台 → 电动机与偏心轮 → 弹簧振子 → 刻度尺（点橙色按钮或点画布虚线框均可）。
 */

const DESIGN_W = 720
const DESIGN_H = 480
const FONT = '"Microsoft YaHei", sans-serif'
const MONO = '"Consolas","Courier New",monospace'

const PX_PER_CM = 8 // 1 cm = 8 px
const TABLE_Y = 124 // 桌面线（器材立足处）
const DESK_BOTTOM = 164 // 桌面木板下缘

/* ---- 器材几何（px） ---- */
const BASE = { x0: -194, w: 244, h: 20 } // 底座（30.5 cm × 2.5 cm）
const POLE = { x: -166, w: 10, top: -88, bottom: 104 } // 立柱（24 cm 高）
const BEAM = { y: -88, h: 8, x0: -166, x1: 104 } // 横梁（33.5 cm 长）
const MOTOR = { x0: 68, x1: 100, y0: -78, y1: -30 } // 电动机机身（Ø4×6 cm）
const WHEEL = { cx: 84, cy: -20, r: 12, e: 4.5 } // 偏心轮 Ø3 cm，偏心距 0.56 cm
const CRANK_HOOK_BASE = 2 // 挂钩基准 y
const MASS = { cx: 84, w: 32, h: 40, yEq: 78 } // 振子 Ø4×5 cm，平衡位置
const RULER = { x0: 132, w: 16, top: -36, bottom: 124 } // 刻度尺 20 cm（160 px）
const CHART_CARD = { x: -344, y: -180, w: 326, h: 82 }
const READ_CARD = { x: -6, y: -180, w: 350, h: 82 }

const ORDER = ['stand', 'motor', 'spring', 'ruler']
const PART_INFO = {
  stand: { name: '铁架台', tip: '铁架台 30.5×2.5 cm 底座 + 24 cm 立柱 + 33.5 cm 横梁，铁棕色底座、镀铬立柱' },
  motor: { name: '电动机', tip: '小型电动机 Ø4×6 cm 挂在横梁右端，偏心轮 Ø3 cm（偏心距 0.56 cm）+ 连杆 + 挂钩，由驱动频率 f_d 决定转速' },
  spring: { name: '弹簧振子', tip: '三根可换弹簧：软 1.4 Hz / 中 2.0 Hz / 硬 2.8 Hz；圆柱形振子 Ø4×5 cm（m = 0.20 kg），带水平指针' },
  ruler: { name: '刻度尺', tip: '竖直刻度尺 20 cm、分度值 1 cm（8 px/cm），0 刻度对准振子平衡位置，读振幅 A 用' },
}
const GHOST_TXT = { stand: '① 铁架台', motor: '② 电动机与偏心轮', spring: '③ 弹簧振子', ruler: '④ 刻度尺' }
const GHOST_RECT = {
  stand: [-45, 17, 302, 214],
  motor: [84, -46, 72, 92],
  spring: [84, 54, 64, 98],
  ruler: [140, 44, 56, 184],
}
const INSTALL_MSG = {
  stand: '✓ 铁架台放好了（底座 30.5×2.5 cm、立柱 24 cm、横梁 33.5 cm）：接着装电动机与偏心轮。',
  motor: '✓ 电动机与偏心轮装好了（机身 Ø4×6 cm、偏心轮 Ø3 cm）：偏心轮每转 1 圈把弹簧上端推拉 1 次。接着装弹簧振子。',
  spring: '✓ 弹簧振子挂好了（振子 Ø4×5 cm，中弹簧 f₀ = 2.0 Hz）：最后装上刻度尺，就能读振幅了。',
  ruler: '✓ 刻度尺装好了（20 cm，分度 1 cm，0 刻度对准平衡位置）：器材齐了！选弹簧和阻尼，拖滑块定 f_d，点「▶ 开始驱动」。',
}
const ORDER_TEXT = '铁架台 → 电动机与偏心轮 → 弹簧振子 → 刻度尺'
const NEXT_BTN = {
  stand: '① 放上「铁架台」', motor: '② 装上「电动机与偏心轮」', spring: '③ 挂上「弹簧振子」', ruler: '④ 装上「刻度尺」',
}
const INIT_MSG = `点右侧橙色按钮「${NEXT_BTN.stand}」，或直接点画布上亮着的虚线框开始装配。顺序：${ORDER_TEXT}。`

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
  const rg = ctx.createRadialGradient(-20, 20, 30, -20, 20, 470)
  rg.addColorStop(0, 'rgba(110,160,200,0.20)')
  rg.addColorStop(1, 'rgba(110,160,200,0)')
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

/* ================= 器材：铁架台 ================= */
function drawStand(ctx) {
  ctx.save()
  /* 底座（铁棕色，带倒角高光） */
  const bx = BASE.x0
  const by = TABLE_Y - BASE.h
  const bg = ctx.createLinearGradient(0, by, 0, TABLE_Y)
  bg.addColorStop(0, '#8B9AA6')
  bg.addColorStop(0.18, '#5E6E7A')
  bg.addColorStop(0.6, '#3A4750')
  bg.addColorStop(1, '#222B32')
  rr(ctx, bx, by, BASE.w, BASE.h, 4)
  ctx.fillStyle = bg
  ctx.fill()
  ctx.strokeStyle = '#0E1419'
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.fillStyle = 'rgba(255,255,255,0.28)'
  ctx.fillRect(bx + 3, by + 1.6, BASE.w - 6, 1.6)
  /* 底座两侧调平旋钮 */
  for (const sx of [bx + 16, bx + BASE.w - 16]) {
    rr(ctx, sx - 9, TABLE_Y - 4, 18, 7, 2.5)
    ctx.fillStyle = '#1B242C'
    ctx.fill()
    ctx.strokeStyle = '#0A0F13'
    ctx.lineWidth = 1
    ctx.stroke()
  }
  /* 立柱（Ø1.2 cm 镀铬圆杆） */
  const pg = ctx.createLinearGradient(POLE.x, 0, POLE.x + POLE.w, 0)
  pg.addColorStop(0, '#8D9BA6')
  pg.addColorStop(0.28, '#F2F6F9')
  pg.addColorStop(0.55, '#B6C2CB')
  pg.addColorStop(0.85, '#69777F')
  pg.addColorStop(1, '#3E4A52')
  rr(ctx, POLE.x, POLE.top, POLE.w, POLE.bottom - POLE.top, 3.5)
  ctx.fillStyle = pg
  ctx.fill()
  ctx.strokeStyle = '#0E1419'
  ctx.lineWidth = 1.3
  ctx.stroke()
  /* 立柱顶端螺帽 */
  rr(ctx, POLE.x - 2, POLE.top - 4, POLE.w + 4, 6, 2)
  ctx.fillStyle = '#B0BEC5'
  ctx.fill()
  ctx.strokeStyle = '#0E1419'
  ctx.lineWidth = 1.1
  ctx.stroke()
  /* 横梁（33.5 cm 长钢梁） */
  const bh = BEAM.h
  const bg2 = ctx.createLinearGradient(0, BEAM.y, 0, BEAM.y + bh)
  bg2.addColorStop(0, '#EDF2F5')
  bg2.addColorStop(0.35, '#B9C5CE')
  bg2.addColorStop(0.75, '#7C8B97')
  bg2.addColorStop(1, '#4C5963')
  rr(ctx, BEAM.x0, BEAM.y, BEAM.x1 - BEAM.x0, bh, 2.5)
  ctx.fillStyle = bg2
  ctx.fill()
  ctx.strokeStyle = '#0E1419'
  ctx.lineWidth = 1.3
  ctx.stroke()
  /* 横梁与立柱夹紧块 + 旋钮 */
  rr(ctx, POLE.x - 6, BEAM.y - 4, POLE.w + 12, bh + 8, 3.5)
  ctx.fillStyle = '#54626D'
  ctx.fill()
  ctx.strokeStyle = '#0E1419'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(POLE.x - 12, BEAM.y + bh / 2, 5.5, 0, Math.PI * 2)
  ctx.fillStyle = '#8A99A4'
  ctx.fill()
  ctx.strokeStyle = '#0E1419'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(POLE.x - 12, BEAM.y + bh / 2)
  ctx.lineTo(POLE.x - 8, BEAM.y + bh / 2 - 3)
  ctx.strokeStyle = '#263238'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.restore()
}

/* ================= 器材：电动机 + 偏心轮 + 连杆 ================= */
function drawMotor(ctx, { angle = 0, glow = 0 } = {}) {
  const mx0 = MOTOR.x0
  const mw = MOTOR.x1 - MOTOR.x0
  const my0 = MOTOR.y0
  const mh = MOTOR.y1 - MOTOR.y0
  ctx.save()
  /* 安装支架（钢板夹在横梁下） */
  rr(ctx, mx0 + 2, BEAM.y + BEAM.h - 1, mw - 4, 6, 1.5)
  ctx.fillStyle = '#3E4C57'
  ctx.fill()
  ctx.strokeStyle = '#0E1419'
  ctx.lineWidth = 1.2
  ctx.stroke()
  for (const sx of [mx0 + 7, MOTOR.x1 - 7]) {
    ctx.beginPath()
    ctx.arc(sx, BEAM.y + BEAM.h + 1.6, 1.6, 0, Math.PI * 2)
    ctx.fillStyle = '#B0BEC5'
    ctx.fill()
  }
  /* 机身（Ø4×6 cm 圆柱） */
  rr(ctx, mx0, my0, mw, mh, 5)
  const g = ctx.createLinearGradient(mx0, 0, mx0 + mw, 0)
  g.addColorStop(0, '#6E7C88')
  g.addColorStop(0.22, '#D7DFE5')
  g.addColorStop(0.5, '#A9B6C0')
  g.addColorStop(0.8, '#5F6D79')
  g.addColorStop(1, '#3A454F')
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#0E1419'
  ctx.lineWidth = 1.4
  ctx.stroke()
  /* 散热筋 */
  ctx.strokeStyle = 'rgba(14,20,25,0.35)'
  ctx.lineWidth = 1
  for (let i = 0; i < 5; i++) {
    const y = my0 + 6 + i * 4.2
    ctx.beginPath()
    ctx.moveTo(mx0 + 3, y)
    ctx.lineTo(mx0 + mw - 3, y)
    ctx.stroke()
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'
  for (let i = 0; i < 5; i++) {
    const y = my0 + 7.2 + i * 4.2
    ctx.beginPath()
    ctx.moveTo(mx0 + 3, y)
    ctx.lineTo(mx0 + mw - 3, y)
    ctx.stroke()
  }
  /* 铭牌 */
  rr(ctx, mx0 + 6, my0 + mh - 13, mw - 12, 9, 2)
  ctx.fillStyle = 'rgba(18,26,32,0.82)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(180,200,215,0.5)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  txt(ctx, 'MOTOR', mx0 + mw / 2, my0 + mh - 8.4, '#CFD8DC', 5.4, 'center', 800, MONO)
  /* 接线端子 + 短导线 */
  rr(ctx, mx0 + mw - 2, my0 + 12, 7, 9, 1.5)
  ctx.fillStyle = '#263238'
  ctx.fill()
  ctx.strokeStyle = '#0E1419'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.strokeStyle = '#E57373'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(mx0 + mw + 4, my0 + 14)
  ctx.bezierCurveTo(mx0 + mw + 14, my0 + 14, mx0 + mw + 10, my0 + 28, mx0 + mw + 18, my0 + 30)
  ctx.stroke()
  ctx.strokeStyle = '#64B5F6'
  ctx.beginPath()
  ctx.moveTo(mx0 + mw + 4, my0 + 19)
  ctx.bezierCurveTo(mx0 + mw + 16, my0 + 22, mx0 + mw + 12, my0 + 32, mx0 + mw + 19, my0 + 36)
  ctx.stroke()

  /* 偏心轮（Ø3 cm，装在电机输出轴前端） */
  const wx = WHEEL.cx
  const wy = WHEEL.cy
  /* 轮缘阴影 */
  ctx.beginPath()
  ctx.arc(wx, wy + 1.5, WHEEL.r, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(0,0,0,0.35)'
  ctx.fill()
  /* 轮盘 */
  ctx.beginPath()
  ctx.arc(wx, wy, WHEEL.r, 0, Math.PI * 2)
  const wg = ctx.createRadialGradient(wx - 4, wy - 4, 2, wx, wy, WHEEL.r)
  wg.addColorStop(0, '#F2F6F9')
  wg.addColorStop(0.55, '#B0BEC5')
  wg.addColorStop(1, '#5B6A75')
  ctx.fillStyle = wg
  ctx.fill()
  ctx.strokeStyle = '#0E1419'
  ctx.lineWidth = 1.6
  ctx.stroke()
  /* 辐条（随转角旋转） */
  ctx.strokeStyle = 'rgba(30,40,48,0.55)'
  ctx.lineWidth = 1.4
  for (let k = 0; k < 3; k++) {
    const ang = angle + (k * Math.PI * 2) / 3
    ctx.beginPath()
    ctx.moveTo(wx + Math.cos(ang) * 2.5, wy + Math.sin(ang) * 2.5)
    ctx.lineTo(wx + Math.cos(ang) * (WHEEL.r - 2.5), wy + Math.sin(ang) * (WHEEL.r - 2.5))
    ctx.stroke()
  }
  /* 轴心 */
  ctx.beginPath()
  ctx.arc(wx, wy, 2.6, 0, Math.PI * 2)
  ctx.fillStyle = '#263238'
  ctx.fill()
  ctx.strokeStyle = '#90A4AE'
  ctx.lineWidth = 0.9
  ctx.stroke()

  /* 偏心销 → 连杆 → 挂钩（弹簧上端） */
  const pinX = wx + Math.cos(angle) * WHEEL.e
  const pinY = wy + Math.sin(angle) * WHEEL.e
  const hookY = CRANK_HOOK_BASE + Math.sin(angle) * WHEEL.e
  /* 连杆 */
  ctx.lineCap = 'round'
  ctx.strokeStyle = '#0E1419'
  ctx.lineWidth = 4.6
  ctx.beginPath()
  ctx.moveTo(pinX, pinY)
  ctx.lineTo(MASS.cx, hookY)
  ctx.stroke()
  ctx.strokeStyle = '#B8C4CC'
  ctx.lineWidth = 2.4
  ctx.beginPath()
  ctx.moveTo(pinX, pinY)
  ctx.lineTo(MASS.cx, hookY)
  ctx.stroke()
  /* 偏心销 */
  ctx.beginPath()
  ctx.arc(pinX, pinY, 3.4, 0, Math.PI * 2)
  ctx.fillStyle = '#FF8A50'
  ctx.fill()
  ctx.strokeStyle = '#0E1419'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(pinX - 0.9, pinY - 0.9, 1, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255,255,255,0.7)'
  ctx.fill()
  /* 挂钩（滑块环） */
  ctx.beginPath()
  ctx.arc(MASS.cx, hookY + 2.4, 3.6, 0, Math.PI * 2)
  ctx.strokeStyle = '#0E1419'
  ctx.lineWidth = 3.4
  ctx.stroke()
  ctx.strokeStyle = '#CFD8DC'
  ctx.lineWidth = 1.9
  ctx.stroke()

  /* 共振时：电机周围橙色光晕提示 */
  if (glow > 0.01) {
    const gg = ctx.createRadialGradient(wx, wy, 4, wx, wy, 40)
    gg.addColorStop(0, `rgba(255,152,0,${(0.32 * glow).toFixed(3)})`)
    gg.addColorStop(1, 'rgba(255,152,0,0)')
    ctx.fillStyle = gg
    ctx.beginPath()
    ctx.arc(wx, wy, 40, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
  return hookY
}

/* ================= 器材：弹簧振子 ================= */
function springTopOf(angle) {
  return CRANK_HOOK_BASE + Math.sin(angle) * WHEEL.e + 5.2
}

function drawSpringMass(ctx, { angle, massCY, coil, glow, clock, showPointer }) {
  const cx = MASS.cx
  const sTop = springTopOf(angle)
  const massTop = massCY - MASS.h / 2
  const len = Math.max(8, massTop - sTop)

  ctx.save()
  /* 共振光晕（振子周围） */
  if (glow > 0.01) {
    const pulse = 0.75 + 0.25 * Math.abs(Math.sin(clock * 8))
    const g = ctx.createRadialGradient(cx, massCY, 6, cx, massCY, 58)
    g.addColorStop(0, `rgba(255,140,0,${(0.50 * glow * pulse).toFixed(3)})`)
    g.addColorStop(1, 'rgba(255,140,0,0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(cx, massCY, 58, 0, Math.PI * 2)
    ctx.fill()
  }

  /* 弹簧（锯齿线） */
  const coils = 9
  const ampX = 10
  const zig = () => {
    ctx.beginPath()
    ctx.moveTo(cx, sTop)
    for (let i = 1; i <= coils * 2; i++) {
      const u = i / (coils * 2)
      const yy = sTop + len * u
      const xx = i === coils * 2 ? cx : cx + (i % 2 ? ampX : -ampX)
      ctx.lineTo(xx, yy)
    }
    ctx.lineTo(cx, massTop)
  }
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  zig()
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'
  ctx.lineWidth = 4.4
  ctx.stroke()
  zig()
  ctx.strokeStyle = coil
  ctx.lineWidth = 2.5
  ctx.stroke()
  zig()
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'
  ctx.lineWidth = 0.8
  ctx.stroke()

  /* 振子顶部挂环 */
  ctx.beginPath()
  ctx.arc(cx, massCY - MASS.h / 2 - 2, 3.4, Math.PI * 0.95, Math.PI * 2.05)
  ctx.strokeStyle = '#0E1419'
  ctx.lineWidth = 3.2
  ctx.stroke()
  ctx.strokeStyle = '#CFD8DC'
  ctx.lineWidth = 1.8
  ctx.stroke()

  /* 振子（Ø4×5 cm 圆柱形黄铜块） */
  const mx = cx - MASS.w / 2
  const my = massCY - MASS.h / 2
  rr(ctx, mx, my, MASS.w, MASS.h, 6)
  const mg = ctx.createLinearGradient(mx, 0, mx + MASS.w, 0)
  mg.addColorStop(0, '#8A6024')
  mg.addColorStop(0.2, '#E8C078')
  mg.addColorStop(0.42, '#F7E0AE')
  mg.addColorStop(0.68, '#C6954A')
  mg.addColorStop(1, '#7A541F')
  ctx.fillStyle = mg
  ctx.fill()
  ctx.strokeStyle = '#0E1419'
  ctx.lineWidth = 1.7
  ctx.stroke()
  /* 顶面椭圆 */
  ctx.beginPath()
  ctx.ellipse(cx, my + 4, MASS.w / 2 - 1.4, 4.4, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255,240,205,0.72)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(90,60,20,0.55)'
  ctx.lineWidth = 0.9
  ctx.stroke()
  /* 高光竖条 */
  ctx.fillStyle = 'rgba(255,255,255,0.32)'
  rr(ctx, mx + 5.5, my + 9, 3.2, MASS.h - 17, 1.6)
  ctx.fill()
  /* 环槽（圆柱分节） */
  ctx.strokeStyle = 'rgba(70,45,12,0.38)'
  ctx.lineWidth = 1
  for (const dy of [-5, 5]) {
    ctx.beginPath()
    ctx.moveTo(mx + 3, massCY + dy)
    ctx.lineTo(mx + MASS.w - 3, massCY + dy)
    ctx.stroke()
  }

  /* 指针（从振子右侧水平伸到刻度尺） */
  if (showPointer) {
    ctx.strokeStyle = '#0E1419'
    ctx.lineWidth = 4.2
    ctx.beginPath()
    ctx.moveTo(cx + MASS.w / 2 - 1, massCY)
    ctx.lineTo(RULER.x0 - 1, massCY)
    ctx.stroke()
    ctx.strokeStyle = '#FF5252'
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.moveTo(cx + MASS.w / 2 - 1, massCY)
    ctx.lineTo(RULER.x0 - 1, massCY)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(RULER.x0 + 1, massCY)
    ctx.lineTo(RULER.x0 - 7, massCY - 4.2)
    ctx.lineTo(RULER.x0 - 7, massCY + 4.2)
    ctx.closePath()
    ctx.fillStyle = '#FF5252'
    ctx.fill()
    ctx.strokeStyle = '#0E1419'
    ctx.lineWidth = 1
    ctx.stroke()
    /* 指针根部小圆 */
    ctx.beginPath()
    ctx.arc(cx + MASS.w / 2 - 1, massCY, 3, 0, Math.PI * 2)
    ctx.fillStyle = '#FF5252'
    ctx.fill()
    ctx.strokeStyle = '#0E1419'
    ctx.lineWidth = 1
    ctx.stroke()
  }
  ctx.restore()
}

/* ================= 器材：刻度尺 ================= */
function drawRuler(ctx) {
  const x0 = RULER.x0
  const w = RULER.w
  ctx.save()
  /* 投影 */
  ctx.fillStyle = 'rgba(0,0,0,0.35)'
  rr(ctx, x0 + 2.5, RULER.top + 2, w, RULER.bottom - RULER.top, 2)
  ctx.fill()
  /* 尺身 */
  rr(ctx, x0, RULER.top, w, RULER.bottom - RULER.top, 2)
  const g = ctx.createLinearGradient(x0, 0, x0 + w, 0)
  g.addColorStop(0, '#FBF5E4')
  g.addColorStop(0.6, '#F1E8D0')
  g.addColorStop(1, '#D9CDAF')
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#2A2620'
  ctx.lineWidth = 1.3
  ctx.stroke()
  /* 刻度：分度值 1 cm = 8 px，0 刻度对准平衡位置 yEq */
  ctx.strokeStyle = '#2A2620'
  for (let n = -5; n <= 14; n++) {
    const yy = MASS.yEq - n * PX_PER_CM
    if (yy < RULER.top + 2 || yy > RULER.bottom - 2) continue
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(x0, yy)
    ctx.lineTo(x0 + (n % 2 === 0 ? 8.5 : 6), yy)
    ctx.stroke()
    /* 半厘米短线 */
    const hy = yy - PX_PER_CM / 2
    if (hy > RULER.top + 2) {
      ctx.lineWidth = 0.7
      ctx.beginPath()
      ctx.moveTo(x0, hy)
      ctx.lineTo(x0 + 4, hy)
      ctx.stroke()
    }
    /* 数字（右侧外） */
    if (n !== 0 && n % 2 === 0) {
      txt(ctx, `${Math.abs(n)}`, x0 + w + 3, yy, '#C9D6E0', 5.8, 'left', 700, MONO)
    }
  }
  /* 0 刻度加粗 + 零位红线 */
  ctx.strokeStyle = '#C62828'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(x0, MASS.yEq)
  ctx.lineTo(x0 + 10, MASS.yEq)
  ctx.stroke()
  txt(ctx, '0', x0 + w + 3, MASS.yEq, '#FF8A80', 6.4, 'left', 800, MONO)
  txt(ctx, 'cm', x0 + w / 2, RULER.top - 8, '#9FB3C2', 6.4, 'center', 700, MONO)
  ctx.restore()
}

/* ================= 顶部卡片：共振曲线 A–f ================= */
function drawChartCard(ctx, s, f0, zeta) {
  const { x, y, w, h } = CHART_CARD
  ctx.save()
  rr(ctx, x, y, w, h, 9)
  ctx.fillStyle = 'rgba(13,22,30,0.88)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,160,185,0.42)'
  ctx.lineWidth = 1.2
  ctx.stroke()
  txt(ctx, '📈 共振曲线 A–f（A/cm · f_d/Hz）', x + 11, y + 13, '#B0BEC5', 8.8, 'left', 800)
  txt(ctx, `实测 ${s.rows.length} 点`, x + w - 10, y + 13, '#90A4AE', 7.6, 'right', 700)

  const px0 = x + 28
  const py0 = y + 23
  const pw = w - 28 - 12
  const ph = h - 23 - 15
  const xOf = f => px0 + ((f - CHART_F_MIN) / (CHART_F_MAX - CHART_F_MIN)) * pw
  const yOf = a => py0 + ph - (Math.min(a, CHART_A_MAX) / CHART_A_MAX) * ph

  /* 网格 */
  ctx.strokeStyle = 'rgba(140,175,200,0.14)'
  ctx.lineWidth = 0.7
  for (const a of [1, 2, 3]) {
    ctx.beginPath()
    ctx.moveTo(px0, yOf(a))
    ctx.lineTo(px0 + pw, yOf(a))
    ctx.stroke()
  }
  for (const f of [1, 2, 3, 4]) {
    ctx.beginPath()
    ctx.moveTo(xOf(f), py0)
    ctx.lineTo(xOf(f), py0 + ph)
    ctx.stroke()
  }
  /* 坐标轴 */
  ctx.strokeStyle = 'rgba(160,190,210,0.55)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(px0, py0)
  ctx.lineTo(px0, py0 + ph)
  ctx.lineTo(px0 + pw, py0 + ph)
  ctx.stroke()
  /* 刻度文字 */
  for (const f of [1, 2, 3, 4]) {
    txt(ctx, `${f}`, xOf(f), py0 + ph + 6.5, 'rgba(170,195,215,0.75)', 5.8, 'center', 700, MONO)
  }
  for (const a of [1, 2, 3]) {
    txt(ctx, `${a}`, px0 - 4, yOf(a), 'rgba(170,195,215,0.75)', 5.8, 'right', 700, MONO)
  }

  /* 固有频率 f₀ 虚线 */
  const xf0 = xOf(f0)
  ctx.strokeStyle = 'rgba(255,183,77,0.75)'
  ctx.lineWidth = 1.1
  ctx.setLineDash([4, 3])
  ctx.beginPath()
  ctx.moveTo(xf0, py0)
  ctx.lineTo(xf0, py0 + ph)
  ctx.stroke()
  ctx.setLineDash([])
  txt(ctx, `f₀=${f0.toFixed(1)}`, Math.min(xf0 + 3, px0 + pw - 26), py0 + 5, '#FFB74D', 5.8, 'left', 800, MONO)

  /* 理论曲线 */
  const pts = curvePoints(f0, zeta, 80)
  ctx.strokeStyle = 'rgba(77,208,225,0.92)'
  ctx.lineWidth = 1.6
  ctx.lineJoin = 'round'
  ctx.beginPath()
  pts.forEach((p, i) => {
    const xx = xOf(p.f)
    const yy = yOf(p.a)
    if (i === 0) ctx.moveTo(xx, yy)
    else ctx.lineTo(xx, yy)
  })
  ctx.stroke()

  /* 实测点 */
  s.rows.forEach(r => {
    const xx = xOf(r.f)
    const yy = yOf(r.a)
    const res = inResonance(r.f, f0)
    const near = nearResonance(r.f, f0)
    ctx.beginPath()
    ctx.arc(xx, yy, res ? 3.1 : 2.4, 0, Math.PI * 2)
    ctx.fillStyle = res ? '#FF7043' : near ? '#FFD54F' : '#90CAF9'
    ctx.fill()
    ctx.strokeStyle = 'rgba(10,18,24,0.8)'
    ctx.lineWidth = 0.8
    ctx.stroke()
  })

  /* 当前点 */
  const f = s.f
  const a = ampCm(f, f0, zeta)
  const cx = xOf(f)
  const cy = yOf(a)
  const resNow = s.driving && inResonance(f, f0)
  if (s.driving) {
    ctx.strokeStyle = 'rgba(255,152,0,0.4)'
    ctx.lineWidth = 0.9
    ctx.setLineDash([3, 3])
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.lineTo(cx, py0 + ph)
    ctx.stroke()
    ctx.setLineDash([])
  }
  const pul = resNow ? 1 + 0.22 * Math.abs(Math.sin(s.clock * 9)) : 1
  ctx.beginPath()
  ctx.arc(cx, cy, 4.2 * pul, 0, Math.PI * 2)
  ctx.fillStyle = '#FF9800'
  ctx.fill()
  ctx.strokeStyle = '#FFF3E0'
  ctx.lineWidth = 1.4
  ctx.stroke()
  if (resNow) {
    ctx.beginPath()
    ctx.arc(cx, cy, 8.4 * pul, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(255,112,67,0.8)'
    ctx.lineWidth = 1.2
    ctx.stroke()
  }
  ctx.restore()
}

/* ================= 顶部卡片：实时读数 ================= */
function drawReadCard(ctx, s, f0, zeta) {
  const { x, y, w, h } = READ_CARD
  const f = s.f
  const a = ampCm(f, f0, zeta)
  const r = ratioOf(f, f0)
  const stWord = stateWord(f, f0)
  const stColor = stWord === '共振' ? '#FF7043' : stWord === '接近共振' ? '#FFD54F' : '#90CAF9'
  const col1 = x + 11
  const col2 = x + 182
  ctx.save()
  rr(ctx, x, y, w, h, 9)
  ctx.fillStyle = 'rgba(13,22,30,0.88)'
  ctx.fill()
  ctx.strokeStyle = s.driving && inResonance(f, f0) ? 'rgba(255,112,67,0.85)' : 'rgba(120,160,185,0.42)'
  ctx.lineWidth = s.driving && inResonance(f, f0) ? 1.8 : 1.2
  ctx.stroke()
  txt(ctx, '🔊 实时读数', x + 11, y + 13, '#B0BEC5', 9.2, 'left', 800)
  txt(ctx, s.driving ? (s.sweeping ? '自动扫频中' : '正在驱动') : '待驱动（稳态值）', x + w - 10, y + 13, '#78909C', 7.2, 'right', 700)

  const rows = [
    [col1, `驱动 f_d = ${f.toFixed(2)} Hz（${rpmOf(f)} r/min）`, '#E3F2FD'],
    [col2, `固有 f₀ = ${f0.toFixed(1)} Hz（T₀ = ${periodOf(f0).toFixed(2)} s）`, '#FFF8E1'],
    [col1, `频率比 r = f_d/f₀ = ${r.toFixed(2)}`, '#E3F2FD'],
    [col2, `振幅 A = ${a.toFixed(2)} cm（${ampWord(a)}）`, '#FFE0B2'],
  ]
  const ys = [y + 32, y + 32, y + 50, y + 50]
  rows.forEach((row, i) => {
    txt(ctx, row[1], row[0], ys[i], row[2], 8.2, 'left', 700, MONO)
  })
  /* 状态行 */
  txt(ctx, '状态：', col1, y + 68, '#90A4AE', 8.0, 'left', 700)
  ctx.beginPath()
  ctx.arc(col1 + 27, y + 68, 3.2, 0, Math.PI * 2)
  ctx.fillStyle = stColor
  ctx.fill()
  txt(ctx, stWord, col1 + 34, y + 68, stColor, 9.0, 'left', 800)
  txt(ctx, `相位差 φ = ${phaseDeg(f, f0, zeta).toFixed(0)}°`, col2, y + 68, '#B0BEC5', 7.8, 'left', 700, MONO)
  /* f_d / f₀ 条形指示 */
  const bx = x + w - 86
  const bw = 74
  ctx.fillStyle = 'rgba(120,160,185,0.25)'
  rr(ctx, bx, y + 65, bw, 6, 3)
  ctx.fill()
  const u = clamp01((f - CHART_F_MIN) / (CHART_F_MAX - CHART_F_MIN))
  ctx.fillStyle = stColor
  rr(ctx, bx + u * (bw - 10), y + 65, 10, 6, 3)
  ctx.fill()
  ctx.restore()
  return { a, stWord }
}

/* ================= 底部提示 ================= */
function summaryText(s) {
  const f0 = naturalOf(s.natural).f0
  const zeta = dampingOf(s.damping).zeta
  const f = s.f
  const a = ampCm(f, f0, zeta)
  if (s.sweeping) return `自动扫频中：f_d = ${f.toFixed(2)} Hz，A = ${a.toFixed(2)} cm —— 注意振幅在哪里最大`
  if (s.driving) {
    if (inResonance(f, f0)) return `f_d = f₀ = ${f0.toFixed(1)} Hz：振幅最大（A = ${a.toFixed(2)} cm）—— 发生共振！`
    if (nearResonance(f, f0)) return `f_d = ${f.toFixed(2)} Hz 接近 f₀ = ${f0.toFixed(1)} Hz：振幅明显变大（A = ${a.toFixed(2)} cm）`
    return `f_d = ${f.toFixed(2)} Hz 远离 f₀ = ${f0.toFixed(1)} Hz：振幅很小（A = ${a.toFixed(2)} cm）—— 拖动滑块让 f_d 靠近 f₀ 试试`
  }
  return s.msg
}

/* ================= 场景总绘制 ================= */
function drawScene(ctx, s, W, H, clock) {
  const nat = naturalOf(s.natural)
  const dmp = dampingOf(s.damping)
  const f0 = nat.f0
  const zeta = dmp.zeta
  const f = s.f
  const a = ampCm(f, f0, zeta)
  const phi = (phaseDeg(f, f0, zeta) * Math.PI) / 180
  const resNow = s.driving && inResonance(f, f0)

  drawRoom(ctx, W, H)
  drawDesk(ctx)

  const inst = s.installed
  /* 铁架台 */
  if (inst.stand) drawStand(ctx)
  /* 电动机 + 偏心轮 */
  if (inst.motor) drawMotor(ctx, { angle: s.oscPhase, glow: resNow ? 1 : 0 })
  /* 弹簧振子 */
  if (inst.spring) {
    const A_px = a * PX_PER_CM
    const massCY = MASS.yEq + A_px * s.env * Math.cos(s.oscPhase - phi)
    drawSpringMass(ctx, {
      angle: s.oscPhase, massCY, coil: nat.coil, glow: resNow ? 1 : 0, clock, showPointer: inst.ruler,
    })
    /* 振幅包络标注（驱动中） */
    if (s.driving && s.env > 0.3) {
      const ampPx = A_px * s.env
      const xL = MASS.cx - MASS.w / 2 - 6
      ctx.save()
      ctx.strokeStyle = 'rgba(255,183,77,0.55)'
      ctx.lineWidth = 1
      ctx.setLineDash([3, 3])
      for (const sgn of [-1, 1]) {
        const yy = MASS.yEq + sgn * ampPx
        ctx.beginPath()
        ctx.moveTo(xL, yy)
        ctx.lineTo(RULER.x0 - 10, yy)
        ctx.stroke()
      }
      ctx.setLineDash([])
      ctx.strokeStyle = '#FFB74D'
      ctx.lineWidth = 1.3
      const xA = xL + 2
      ctx.beginPath()
      ctx.moveTo(xA, MASS.yEq - ampPx)
      ctx.lineTo(xA, MASS.yEq + ampPx)
      ctx.stroke()
      txt(ctx, `A=${a.toFixed(2)}cm`, xA - 3, MASS.yEq - ampPx - 9, '#FFD54F', 6.8, 'right', 800, MONO)
      ctx.restore()
    }
  }
  /* 刻度尺 */
  if (inst.ruler) drawRuler(ctx)

  /* 装配阶段的虚线框（只高亮下一个要装的） */
  if (s.phase === 'build') {
    const next = ORDER.find(k => !inst[k])
    if (next) {
      const r = GHOST_RECT[next]
      drawGhostBox(ctx, r[0], r[1], r[2], r[3], GHOST_TXT[next], clock, '点这里安装')
    }
  }

  /* 共振横幅 */
  if (resNow && inst.spring) {
    tag(ctx, -150, -70, '● 共振：f_d = f₀，振幅最大！', {
      bg: 'rgba(120,24,10,0.9)', stroke: '#FF7043', color: '#FFE0B2', fs: 9.6, h: 22, padX: 9,
    })
  } else if (s.driving && inst.spring && nearResonance(f, f0)) {
    tag(ctx, -150, -70, '接近共振：振幅明显变大', {
      bg: 'rgba(90,60,8,0.88)', stroke: '#FFB74D', color: '#FFE0B2', fs: 9.2, h: 22, padX: 9,
    })
  }

  /* 顶部标题 */
  txt(ctx, '受迫振动共振仪 · 自己动手', -344, -214, '#F2F7FA', 15, 'left', 800)
  txt(ctx, '按顺序装配 → 选弹簧与阻尼 → 拖滑块定 f_d → 点「▶ 开始驱动」找共振峰', -344, -195, 'rgba(170,195,215,0.85)', 9.4, 'left', 600)
  const count = ORDER.filter(k => inst[k]).length
  tagRight(ctx, 344, -224, s.phase === 'build' ? `高中提高 · 装配 ${count}/4` : '高中提高 · 受迫振动与共振', {
    bg: 'rgba(20,32,42,0.85)', stroke: 'rgba(120,160,185,0.5)', color: '#CFD8DC', fs: 9.4, h: 21,
  })

  /* 顶部两卡 */
  drawChartCard(ctx, s, f0, zeta)
  drawReadCard(ctx, s, f0, zeta)

  /* 底部文字 */
  const msg = summaryText(s)
  const mfs = fitFs(ctx, msg, 696, 9.8, 7.2, 700)
  txt(ctx, msg, 0, 184, resNow ? '#FFCCBC' : '#E3EEF5', mfs, 'center', 700)
  txt(ctx, `① 选弹簧（软/中/硬） ② 选阻尼（小/中/大） ③ 拖滑块定 f_d ④ 点「▶ 开始驱动」｜电机嗡鸣为示意音效，音调随 f_d、音量随振幅变化`, 0, 200, 'rgba(144,164,174,0.95)', 8.2, 'center', 600)

  /* 结论胶囊 */
  const hasRes = s.rows.some(r => inResonance(r.f, f0))
  if (s.phase === 'run' && s.rows.length >= 5 && hasRes) {
    const am = peakAmpCm(f0, zeta)
    const fm = peakFreq(f0, zeta)
    const text = `结论：f_d 接近 f₀ = ${f0.toFixed(1)} Hz 时振幅最大（f_m ≈ ${fm.toFixed(2)} Hz，A_max = ${am.toFixed(2)} cm）—— 发生共振；阻尼越小，共振峰越高越窄（带宽 Δf = ${bandwidthOf(f0, zeta).toFixed(2)} Hz）`
    const cfs = fitFs(ctx, text, 650, 9.4, 6.6, 800)
    ctx.save()
    ctx.font = `800 ${cfs}px ${FONT}`
    const cw = Math.min(700, ctx.measureText(text).width + 30)
    ctx.restore()
    rr(ctx, -cw / 2, 208, cw, 24, 12)
    ctx.fillStyle = 'rgba(255,243,224,0.96)'
    ctx.fill()
    ctx.strokeStyle = '#FFB74D'
    ctx.lineWidth = 1.2
    ctx.stroke()
    txt(ctx, text, 0, 220, '#BF360C', cfs, 'center', 800)
  }
}

/* ================= 卡片缩略图 ================= */
function drawThumb(ctx, kind) {
  ctx.clearRect(0, 0, 96, 44)
  if (kind === 'stand') {
    /* 铁架台：底座 + 立柱 + 横梁 */
    ctx.fillStyle = '#55646F'
    ctx.beginPath()
    ctx.roundRect(14, 34, 58, 6, 2)
    ctx.fill()
    const pg = ctx.createLinearGradient(22, 0, 27, 0)
    pg.addColorStop(0, '#E8EEF2')
    pg.addColorStop(1, '#7C8B97')
    ctx.fillStyle = pg
    ctx.fillRect(22, 6, 5, 29)
    ctx.fillStyle = '#C3CED6'
    ctx.beginPath()
    ctx.roundRect(18, 5, 62, 4.5, 2)
    ctx.fill()
    ctx.strokeStyle = '#263238'
    ctx.lineWidth = 0.9
    ctx.beginPath()
    ctx.roundRect(18, 5, 62, 4.5, 2)
    ctx.stroke()
  } else if (kind === 'motor') {
    /* 电动机 + 橙色偏心轮 */
    const g = ctx.createLinearGradient(30, 0, 58, 0)
    g.addColorStop(0, '#7C8B97')
    g.addColorStop(0.4, '#DCE4EA')
    g.addColorStop(1, '#4E5B66')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.roundRect(34, 6, 24, 30, 4)
    ctx.fill()
    ctx.strokeStyle = '#0E1419'
    ctx.lineWidth = 1.1
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(42, 27, 9, 0, Math.PI * 2)
    ctx.fillStyle = '#B0BEC5'
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(45, 29, 2.6, 0, Math.PI * 2)
    ctx.fillStyle = '#FF8A50'
    ctx.fill()
    ctx.strokeStyle = '#FF8A50'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(45, 29)
    ctx.lineTo(34, 41)
    ctx.stroke()
  } else if (kind === 'spring') {
    /* 弹簧 + 黄铜振子 */
    ctx.strokeStyle = '#66BB6A'
    ctx.lineWidth = 2
    ctx.lineJoin = 'round'
    ctx.beginPath()
    const x = 30
    for (let i = 0; i <= 10; i++) {
      const yy = 4 + i * 2.2
      const xx = i === 0 || i === 10 ? x : x + (i % 2 ? 7 : -7)
      if (i === 0) ctx.moveTo(x, yy)
      else ctx.lineTo(xx, yy)
    }
    ctx.stroke()
    const mg = ctx.createLinearGradient(19, 0, 41, 0)
    mg.addColorStop(0, '#8A6024')
    mg.addColorStop(0.4, '#F2D59A')
    mg.addColorStop(1, '#7A541F')
    ctx.fillStyle = mg
    ctx.beginPath()
    ctx.roundRect(19, 25, 22, 13, 3.5)
    ctx.fill()
    ctx.strokeStyle = '#0E1419'
    ctx.lineWidth = 1.1
    ctx.stroke()
    ctx.strokeStyle = '#FF5252'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(41, 31.5)
    ctx.lineTo(60, 31.5)
    ctx.stroke()
  } else {
    /* 刻度尺 */
    ctx.fillStyle = '#F3EAD3'
    ctx.beginPath()
    ctx.roundRect(36, 4, 14, 36, 2)
    ctx.fill()
    ctx.strokeStyle = '#2A2620'
    ctx.lineWidth = 1.1
    ctx.stroke()
    ctx.strokeStyle = '#2A2620'
    ctx.lineWidth = 0.9
    for (let i = 0; i < 8; i++) {
      const yy = 8 + i * 4.2
      ctx.beginPath()
      ctx.moveTo(36, yy)
      ctx.lineTo(i % 2 === 0 ? 44 : 41.5, yy)
      ctx.stroke()
    }
    ctx.strokeStyle = '#C62828'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(36, 26)
    ctx.lineTo(47, 26)
    ctx.stroke()
    ctx.strokeStyle = '#FF5252'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(22, 26)
    ctx.lineTo(36, 26)
    ctx.stroke()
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

/* ================= React 组件 ================= */
export default function NbSoundResonanceLab() {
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
    installed: { stand: false, motor: false, spring: false, ruler: false },
    msg: INIT_MSG,
    natural: NATURAL_DEFAULT,
    damping: DAMPING_DEFAULT,
    f: DRIVE_DEFAULT,
    driving: false,
    sweeping: false,
    sweepT0: 0,
    sweepK: -1,
    oscPhase: 0,
    env: 0,
    stableF: null,
    stableT: 0,
    lastT: 0,
    lastMotor: 'off',
    rows: [],
    clock: 0,
  })

  function getTone() {
    if (!toneRef.current) toneRef.current = createResonanceTone()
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

    const addRow = (s, fVal) => {
      const f0 = naturalOf(s.natural).f0
      const zeta = dampingOf(s.damping).zeta
      const fv = snapFreq(fVal)
      const key = `${s.natural}|${s.damping}|${fv.toFixed(2)}`
      if (s.rows.some(r => r.key === key)) return
      s.rows.push({ key, f: fv, a: ampCm(fv, f0, zeta), state: stateWord(fv, f0) })
      s.rows.sort((a, b) => a.f - b.f)
    }

    const loop = (now) => {
      const s = S_.current
      const clock = now / 1000
      s.clock = clock
      const dt = Math.max(0, Math.min(0.05, clock - (s.lastT || clock)))
      s.lastT = clock

      /* 自动扫频 */
      if (s.sweeping) {
        const u = clamp01((clock - s.sweepT0) / SWEEP_DURATION)
        const fs = sweepFreqAt(u)
        s.f = fs
        const kNow = Math.min(Math.round((SWEEP_TO - SWEEP_FROM) / SWEEP_STEP), Math.floor((fs - SWEEP_FROM) / SWEEP_STEP + 1e-6))
        while (s.sweepK < kNow) {
          s.sweepK += 1
          addRow(s, SWEEP_FROM + s.sweepK * SWEEP_STEP)
        }
        if (u >= 1) {
          s.sweeping = false
          s.driving = false
          s.sweepK = -1
          s.stableF = null
          s.msg = '自动扫频完成：从 0.4 Hz 扫到 4.4 Hz，曲线在 f₀ 附近出现共振峰 —— 阻尼越小峰越高越尖。'
        }
      }
      /* 驱动 / 相位累积 / 振幅包络 */
      if (s.driving) {
        s.oscPhase += 2 * Math.PI * s.f * dt
        s.env += (1 - s.env) * Math.min(1, dt * 9)
        /* 手动驱动：f_d 稳定 0.45 s 后自动记录一组 */
        if (!s.sweeping) {
          if (s.stableF !== s.f) {
            s.stableF = s.f
            s.stableT = clock
          } else if (clock - s.stableT >= 0.45) {
            addRow(s, s.f)
          }
        }
      } else {
        s.env += (0 - s.env) * Math.min(1, dt * 9)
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

      /* 电机嗡鸣（连续，音量随振幅） */
      const tone = toneRef.current
      if (tone) {
        if (s.driving) {
          const f0 = naturalOf(s.natural).f0
          const zeta = dampingOf(s.damping).zeta
          const a = ampCm(s.f, f0, zeta)
          const lv = 0.15 + 0.62 * clamp01(a / peakAmpCm(f0, zeta))
          const mKey = `${s.f.toFixed(2)}|${lv.toFixed(2)}`
          if (mKey !== s.lastMotor) {
            s.lastMotor = mKey
            tone.motorSet(s.f, lv)
          }
        } else if (s.lastMotor !== 'off') {
          s.lastMotor = 'off'
          tone.motorSet(1, 0)
        }
      }

      const count = ORDER.filter(k => s.installed[k]).length
      const key = `${s.phase}|${count}|${s.msg}|${s.natural}|${s.damping}|${s.f.toFixed(2)}|${s.driving ? 1 : 0}|${s.sweeping ? 1 : 0}|${s.rows.length}|${s.env > 0.5 ? 1 : 0}`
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
      s.stableF = null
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
    s.stableF = null
    s.stableT = 0
  }

  function stopDrive(s) {
    s.driving = false
    s.sweeping = false
    s.sweepK = -1
    s.env = 0
    s.stableF = null
    if (toneRef.current) toneRef.current.stop()
    s.lastMotor = 'off'
  }

  function toggleDrive() {
    const s = S_.current
    if (s.phase !== 'run') return
    if (s.sweeping) return
    const tone = getTone()
    tone.unlock()
    if (s.driving) {
      s.driving = false
      s.env = 0
      s.stableF = null
      tone.stop()
      s.lastMotor = 'off'
      s.msg = `已停止驱动：f_d = ${s.f.toFixed(2)} Hz 这一组已记录。换一个 f_d 再点「▶ 开始驱动」试试。`
    } else {
      s.driving = true
      s.stableF = null
      s.stableT = performance.now() / 1000
      s.msg = `开始驱动：f_d = ${s.f.toFixed(2)} Hz（电机 ${rpmOf(s.f)} r/min）—— 振子按驱动力频率上下振动，0.45 s 后自动记录一组读数。`
    }
    bump()
  }

  function startSweep() {
    const s = S_.current
    if (s.phase !== 'run' || s.sweeping) return
    const tone = getTone()
    tone.unlock()
    clearRows(s)
    s.driving = true
    s.sweeping = true
    s.sweepT0 = performance.now() / 1000
    s.sweepK = -1
    s.f = SWEEP_FROM
    s.msg = '自动扫频中：f_d 从 0.4 Hz 慢慢增大到 4.4 Hz，每隔 0.2 Hz 自动记录一组（f_d、A、状态）。'
    bump()
  }

  function pickNatural(id) {
    const s = S_.current
    if (s.phase !== 'run' || s.natural === id) return
    stopDrive(s)
    clearRows(s)
    s.natural = id
    const nat = naturalOf(id)
    s.msg = `已换成 ${nat.name}：固有频率 f₀ = ${nat.f0.toFixed(1)} Hz（T₀ = ${periodOf(nat.f0).toFixed(2)} s）—— 观察记录已清空，重新找峰。`
    bump()
  }

  function pickDamping(id) {
    const s = S_.current
    if (s.phase !== 'run' || s.damping === id) return
    stopDrive(s)
    clearRows(s)
    s.damping = id
    const d = dampingOf(id)
    s.msg = `已换成 ${d.name}（ζ = ${d.zeta.toFixed(2)}）：峰值 A_max = ${peakAmpCm(naturalOf(s.natural).f0, d.zeta).toFixed(2)} cm —— 观察记录已清空，重新扫频看峰的高低。`
    bump()
  }

  function setFreq(v) {
    const s = S_.current
    if (s.phase !== 'run' || s.sweeping) return
    s.f = snapFreq(v)
    bump()
  }

  function resetAll() {
    const s = S_.current
    s.phase = 'build'
    s.installed = { stand: false, motor: false, spring: false, ruler: false }
    s.msg = INIT_MSG
    s.natural = NATURAL_DEFAULT
    s.damping = DAMPING_DEFAULT
    s.f = DRIVE_DEFAULT
    s.driving = false
    s.sweeping = false
    s.sweepK = -1
    s.oscPhase = 0
    s.env = 0
    s.stableF = null
    s.stableT = 0
    s.rows = []
    if (toneRef.current) toneRef.current.stop()
    s.lastMotor = 'off'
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
  const nat = naturalOf(s.natural)
  const dmp = dampingOf(s.damping)
  const f0 = nat.f0
  const zeta = dmp.zeta
  const f = s.f
  const a = ampCm(f, f0, zeta)
  const stWord = stateWord(f, f0)
  const stColor = stWord === '共振' ? '#C62828' : stWord === '接近共振' ? '#EF6C00' : '#1565C0'
  const rows = s.rows
  const hasRes = rows.some(r => inResonance(r.f, f0))
  const doneObs = s.phase === 'run' && rows.length >= 5 && hasRes
  const fPct = ((f - DRIVE_MIN) / (DRIVE_MAX - DRIVE_MIN)) * 100

  const statusHeading = s.phase === 'build'
    ? (ORDER.filter(k => inst[k]).length === 0 ? '🔧 先装「铁架台」' : '🔧 装配中')
    : s.sweeping
      ? '📶 自动扫频中'
      : s.driving
        ? (inResonance(f, f0) ? '🔴 共振！振幅最大' : '⚙️ 正在驱动')
        : rows.length ? '✓ 已记录数据' : '✓ 已装好 · 待驱动'

  const segBtn = (on, activeColor) => ({
    ...(compact ? styles.segBtnSmall : styles.segBtn),
    ...(on ? { borderColor: activeColor, background: `${activeColor}22`, color: '#1F2A32', fontWeight: 800, boxShadow: `inset 0 0 0 1px ${activeColor}` } : null),
  })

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
            {s.phase === 'build' ? (compact ? '' : '点橙色「▶」按钮开始') : (compact ? '选弹簧 · 调 f_d · 驱动' : '选弹簧、阻尼 · 调 f_d · 扫频')}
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
            ▶ {NEXT_BTN[nextPart || 'stand']}
          </button>
        )}

        <div
          style={{ ...styles.buildStatus, ...(compact ? { padding: '5px 7px', fontSize: 9.5, lineHeight: 1.5, gap: 1 } : null) }}
          data-role="status"
        >
          <b style={{ color: s.phase === 'build' ? '#EF6C00' : s.sweeping ? '#6A1B9A' : s.driving ? (inResonance(f, f0) ? '#C62828' : '#1565C0') : '#2E7D32', fontSize: compact ? 10.5 : 11 }}>
            {statusHeading}
          </b>
          <span style={{ color: '#546E7A', lineHeight: 1.55 }}>{s.msg}</span>
        </div>

        {s.phase === 'run' && (
          <>
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🌀 弹簧（固有频率 f₀）</span>
                <b style={{ ...styles.ctlVal, color: nat.color === '#69F0AE' ? '#2E7D32' : nat.color === '#4FC3F7' ? '#0277BD' : '#C62828', ...(compact ? { fontSize: 9.5 } : null) }}>{nat.name} {nat.f0.toFixed(1)} Hz</b>
              </div>
              <div style={styles.segRow}>
                {NATURAL_OPTIONS.map(o => (
                  <button
                    key={o.id}
                    type="button"
                    data-nat={o.id}
                    className={`res-seg${s.natural === o.id ? ' is-on' : ''}`}
                    style={segBtn(s.natural === o.id, o.color === '#69F0AE' ? '#2E7D32' : o.color === '#4FC3F7' ? '#0288D1' : '#D32F2F')}
                    disabled={s.sweeping}
                    onClick={() => pickNatural(o.id)}
                  >
                    {o.wave} {o.f0.toFixed(1)}
                  </button>
                ))}
              </div>
            </div>

            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🧲 阻尼（涡流阻尼片）</span>
                <b style={{ ...styles.ctlVal, color: '#6A1B9A', ...(compact ? { fontSize: 9.5 } : null) }}>{dmp.name} ζ={dmp.zeta.toFixed(2)}</b>
              </div>
              <div style={styles.segRow}>
                {DAMPING_OPTIONS.map(o => (
                  <button
                    key={o.id}
                    type="button"
                    data-damp={o.id}
                    className={`res-seg${s.damping === o.id ? ' is-on' : ''}`}
                    style={segBtn(s.damping === o.id, '#7B1FA2')}
                    disabled={s.sweeping}
                    onClick={() => pickDamping(o.id)}
                  >
                    {o.name}
                  </button>
                ))}
              </div>
            </div>

            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🎚 驱动频率 f_d</span>
                <b style={{ ...styles.ctlVal, color: '#1565C0', fontFamily: MONO, ...(compact ? { fontSize: 10 } : null) }}>{f.toFixed(2)} Hz · {rpmOf(f)} r/min</b>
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
                <span>0.40</span>
                <span style={{ color: '#E65100', fontWeight: 800 }}>f₀ = {f0.toFixed(1)} Hz</span>
                <span>4.40 Hz</span>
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
                {s.driving ? '■ 停止驱动' : '▶ 开始驱动'}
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
                { label: '驱动 f_d', value: `${f.toFixed(2)} Hz`, color: '#1565C0' },
                { label: '振幅 A', value: `${a.toFixed(2)} cm`, color: '#E65100' },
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
                💡 <b>控制变量</b>：驱动力幅值一定，只改变驱动频率 f_d。f_d 远离 f₀ 时振幅很小；f_d 接近 f₀ 时振幅急剧增大，f_d = f₀ 时振幅最大 —— 发生共振。阻尼越小，共振峰越高越窄。
              </div>
            )}

            <div style={styles.tableBox}>
              <div style={styles.tableTitle}>📒 观察记录（{rows.length} 组）</div>
              <div className="res-rows" style={{ ...styles.tableScroll, ...(compact ? { maxHeight: 92 } : null) }}>
                <table style={{ ...styles.table, ...(compact ? { fontSize: 8.6 } : null) }}>
                  <thead>
                    <tr>
                      <th style={styles.th}>f_d / Hz</th>
                      <th style={styles.th}>振幅 A / cm</th>
                      <th style={styles.th}>状态</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.length === 0 && (
                      <tr>
                        <td colSpan={3} style={styles.tdEmpty}>
                          点「▶ 开始驱动」或「📶 自动扫频」→ 自动记录 f_d、振幅 A 与状态
                        </td>
                      </tr>
                    )}
                    {rows.map(r => {
                      const hot = inResonance(r.f, f0)
                      return (
                        <tr key={r.key}>
                          <td style={{ ...styles.td, fontWeight: 700, color: hot ? '#C62828' : '#37474F' }}>{r.f.toFixed(2)}</td>
                          <td style={{ ...styles.td, color: hot ? '#C62828' : '#E65100', fontWeight: 800 }}>{r.a.toFixed(2)}</td>
                          <td style={{ ...styles.td, color: hot ? '#C62828' : nearResonance(r.f, f0) ? '#EF6C00' : '#546E7A', fontWeight: 700 }}>
                            {hot ? '● 共振' : r.state}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {doneObs && (
              <div style={styles.conclusion} data-role="conclusion">
                <b style={{ color: '#2E7D32' }}>结论：</b>f_d 接近 f₀ = {f0.toFixed(1)} Hz 时振幅最大（f_m ≈ {peakFreq(f0, zeta).toFixed(2)} Hz，A_max = {peakAmpCm(f0, zeta).toFixed(2)} cm）—— 发生共振；阻尼越小，共振峰越高越窄（半功率带宽 Δf = {bandwidthOf(f0, zeta).toFixed(2)} Hz）。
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
  sliderScale: { display: 'flex', justifyContent: 'space-between', fontSize: 8.6, color: '#90A4AE', fontFamily: MONO },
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
  table: { width: '100%', borderCollapse: 'collapse', fontSize: 9.8, tableLayout: 'fixed' },
  th: {
    background: '#EAF2FC', color: '#1565C0', fontWeight: 800, padding: '3px 1px', borderBottom: '1px solid #C9DAF0',
    textAlign: 'center', whiteSpace: 'normal', lineHeight: 1.25, position: 'sticky', top: 0,
  },
  td: { padding: '2.5px 2px', borderBottom: '1px solid #EEF3F8', textAlign: 'center', whiteSpace: 'normal', lineHeight: 1.35 },
  tdEmpty: { padding: '7px 6px', textAlign: 'center', color: '#90A4AE', fontSize: 9.6, lineHeight: 1.5, whiteSpace: 'normal' },
  conclusion: {
    background: '#F1F8E9', border: '1px solid #A5D6A7', borderRadius: 8, padding: '6px 8px',
    fontSize: 10.2, color: '#33691E', lineHeight: 1.6,
  },
  resetBtn: {
    width: '100%', border: '1px solid #CFD8DC', background: '#fff', color: '#546E7A', borderRadius: 8,
    padding: '6px 6px', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0,
  },
}