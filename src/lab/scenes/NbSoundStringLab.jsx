import { useEffect, useRef, useState } from 'react'
import { useCompactUI } from '../utils/compactUI'
import {
  STRING_OPTIONS, STRING_DEFAULT, MAX_HARMONIC, ZETA,
  L_MIN, L_MAX, L_STEP, L_DEFAULT,
  MASS_MIN, MASS_MAX, MASS_STEP, MASS_DEFAULT,
  DRIVE_MIN, DRIVE_MAX, DRIVE_STEP, DRIVE_DEFAULT,
  AMP_PEAK_PX, CHART_AMP_MAX, SWEEP_DURATION,
  stringOf, muKgOf, tensionOf, waveSpeed, fundamental, wavelengthOf,
  modeAmpsNorm, normModeAmp, stringAmpNorm, nearestHarmonic, stateString,
  snapFreq, sweepRange, sweepFreqAt,
} from './soundStringModel'
import { createStringTone } from './stringTone'

/**
 * NbSoundStringLab — 「弦振动与驻波」Tab2 自己动手：弦音计写实实验台（720×480）
 *
 * 1:1 实物还原（1 cm = 4 px）：
 *   - 共鸣箱木盒：110 × 10 × 8 cm（440 × 40 × 32 px），顶面/前面 0~100 cm 刻度尺（分度 1 cm = 4 px）
 *   - 两个三角桥码：A 固定在 15 cm（x = −270），B 随弦长 L 移动（x = cmToX(15 + 100L)）
 *     L ∈ [0.20, 0.80] m → B 在 35~95 cm（x = −190 ~ +50），桥码高 4 cm（16 px）
 *   - 右端滑轮 Ø6 cm（r = 12 px，圆心 (118, 88)），弦绕过滑轮竖直挂砝码盘 + 槽码（每片 0.5 kg，1~6 片）
 *     m ∈ [0.5, 3.0] kg → T = mg（g 取 10 N/kg）→ 2~30 N
 *   - 左端电磁驱动器 7.5 × 6.5 cm（30 × 26 px），橙色指示灯随驱动闪烁
 *   - 三档弦：细钢丝 0.50 g/m / 钢丝 1.00 g/m / 粗铜丝 2.00 g/m（μ 用颜色区分：蓝 / 绿 / 橙）
 *   - 物理模型：f₁ = (1/2L)·√(T/μ)，f_n = n·f₁，λ_n = 2L/n，v = √(T/μ)；
 *     驱动频率 f 与 n·f₁ 相对偏差 ≤ 1.5% 判为驻波（模态振幅最大、声音最响），振幅按
 *     A_n = A₀/√((1−r_n²)²+(2ζ r_n)²) 归一化（ζ = 0.04），弦波形为 Σ A_n sin(nπu)cos(ωt) 慢动示意
 *
 * 装配顺序：弦音计 → 滑轮与砝码 → 钢丝弦 → 电磁驱动器（点橙色按钮或点画布虚线框均可）。
 */

const DESIGN_W = 720
const DESIGN_H = 480
const FONT = '"Microsoft YaHei", sans-serif'
const MONO = '"Consolas","Courier New",monospace'

const PX_PER_CM = 4 // 1 cm = 4 px
const TABLE_Y = 124 // 桌面线（木盒底面）
const DESK_BOTTOM = 164
const DESK_RIGHT = 118 // 桌面右缘（滑轮在桌缘外侧，砝码垂在桌边）

/* ---- 器材几何（px） ---- */
const BOX = { x0: -340, x1: 100, top: 92, bottom: 124 } // 110 × 8 cm 木盒（正面）
const CM0_X = -330 // 刻度尺 0 cm / 弦钉位置
const BRIDGE_A_CM = 15 // 桥码 A 固定位置
const BRIDGE_H = 16 // 桥码高 4 cm
const STRING_Y = BOX.top - BRIDGE_H // 76
const PULLEY = { cx: 118, cy: 88, r: 12 } // 滑轮 Ø6 cm，顶切点 y = 76
const HANG_X = PULLEY.cx + PULLEY.r // 130
const DRIVER = { x0: -338, x1: -308, top: 66, bottom: 92 } // 7.5 × 6.5 cm 驱动器
const CHART_CARD = { x: -344, y: -180, w: 326, h: 82 }
const READ_CARD = { x: -6, y: -180, w: 350, h: 82 }
const VIS_HZ = 1.8 // 画面驻波慢动频率（Hz）

const cmToX = cm => CM0_X + cm * PX_PER_CM
const xAOf = () => cmToX(BRIDGE_A_CM)
const xBOf = L => cmToX(BRIDGE_A_CM + L * 100)

const ORDER = ['box', 'pulley', 'string', 'driver']
const PART_INFO = {
  box: { name: '弦音计', tip: '共鸣箱 110×10×8 cm，前面刻度尺 0~100 cm（分度 1 cm），桥码 A 固定在 15 cm 处' },
  pulley: { name: '滑轮与砝码', tip: '右端滑轮 Ø6 cm + 砝码盘 + 槽码（每片 0.5 kg），张力 T = mg（g 取 10 N/kg）' },
  string: { name: '钢丝弦', tip: '细钢丝 0.50 g/m / 钢丝 1.00 g/m / 粗铜丝 2.00 g/m，一端固定在 0 cm 弦钉，跨过桥码 A、B 与滑轮' },
  driver: { name: '电磁驱动器', tip: '左端电磁驱动器（7.5×6.5 cm）：驱动频率 f 可调（20~650 Hz），把弦持续激发起来' },
}
const GHOST_TXT = { box: '① 弦音计', pulley: '② 滑轮与砝码', string: '③ 钢丝弦', driver: '④ 电磁驱动器' }
const GHOST_RECT = {
  box: [-120, 96, 464, 62],
  pulley: [128, 92, 76, 54],
  string: [-100, 62, 380, 46],
  driver: [-320, 78, 60, 42],
}
const INSTALL_MSG = {
  box: '✓ 弦音计放好了（共鸣箱 110×8 cm，刻度尺 0~100 cm，分度 1 cm；桥码 A 固定在 15 cm 处）：接着装滑轮与砝码。',
  pulley: '✓ 滑轮与砝码装好了（滑轮 Ø6 cm 在右端；砝码 m = 1.0 kg → T = mg = 10 N）：接着挂上钢丝弦。',
  string: '✓ 钢丝弦挂好了（μ = 1.00 g/m，一端固定在 0 cm 弦钉，跨过桥码 A、B 和滑轮）：最后装上电磁驱动器。',
  driver: '✓ 电磁驱动器装好了：器材齐了！选弦、调弦长 L 与砝码 m，拖「驱动频率 f」，点「▶ 开始驱动」找驻波。',
}
const ORDER_TEXT = '弦音计 → 滑轮与砝码 → 钢丝弦 → 电磁驱动器'
const NEXT_BTN = {
  box: '① 放上「弦音计」', pulley: '② 装上「滑轮与砝码」', string: '③ 挂上「钢丝弦」', driver: '④ 装上「电磁驱动器」',
}
const INIT_MSG = `点右侧橙色按钮「${NEXT_BTN.box}」，或直接点画布上亮着的虚线框开始装配。顺序：${ORDER_TEXT}。`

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

/* ================= 背景：夜间实验室 + 桌面（桌缘在滑轮处，砝码垂在桌边） ================= */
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
  const rg = ctx.createRadialGradient(-40, 20, 30, -40, 20, 470)
  rg.addColorStop(0, 'rgba(110,160,200,0.20)')
  rg.addColorStop(1, 'rgba(110,160,200,0)')
  ctx.fillStyle = rg
  ctx.fillRect(lx, top, rx - lx, bot - top)
}

function drawDesk(ctx) {
  const x0 = -720
  const x1 = DESK_RIGHT
  const w = x1 - x0
  const wg = ctx.createLinearGradient(0, TABLE_Y - 2, 0, DESK_BOTTOM)
  wg.addColorStop(0, '#C68B52')
  wg.addColorStop(0.18, '#AE7440')
  wg.addColorStop(0.6, '#8F5A2E')
  wg.addColorStop(1, '#6F4420')
  ctx.fillStyle = wg
  ctx.fillRect(x0, TABLE_Y, w, DESK_BOTTOM - TABLE_Y)
  ctx.fillStyle = 'rgba(255,224,178,0.6)'
  ctx.fillRect(x0, TABLE_Y, w, 1.6)
  ctx.fillStyle = 'rgba(43,24,10,0.5)'
  ctx.fillRect(x0, DESK_BOTTOM - 1.5, w, 1.5)
  /* 桌右缘立面（让滑轮伸出桌外） */
  ctx.fillStyle = 'rgba(58,34,14,0.85)'
  ctx.fillRect(x1 - 3, TABLE_Y, 3, DESK_BOTTOM - TABLE_Y)
  ctx.save()
  ctx.strokeStyle = 'rgba(60,32,12,0.22)'
  ctx.lineWidth = 1
  for (let i = 0; i < 7; i++) {
    const y = TABLE_Y + 6 + i * 5
    ctx.beginPath()
    ctx.moveTo(x0, y)
    for (let x = x0; x <= x1; x += 40) ctx.lineTo(x, y + Math.sin((x + i * 37) * 0.03) * 1.3)
    ctx.stroke()
  }
  ctx.restore()
  /* 桌下暗部（桌缘以左） */
  const bg = ctx.createLinearGradient(0, DESK_BOTTOM, 0, DESK_BOTTOM + 120)
  bg.addColorStop(0, '#3A2A1B')
  bg.addColorStop(0.25, '#1D1712')
  bg.addColorStop(1, '#10151A')
  ctx.fillStyle = bg
  ctx.fillRect(x0, DESK_BOTTOM, w, 300)
  ctx.fillStyle = 'rgba(10,14,18,0.55)'
  ctx.fillRect(x1, TABLE_Y, 720 - x1, 320)
}

/* ================= 器材：弦音计木盒 + 刻度尺 ================= */
function drawBox(ctx) {
  const { x0, x1, top, bottom } = BOX
  const w = x1 - x0
  const h = bottom - top
  ctx.save()
  /* 桌面上的投影 */
  ctx.fillStyle = 'rgba(0,0,0,0.4)'
  ctx.beginPath()
  ctx.ellipse((x0 + x1) / 2, bottom + 2, w / 2 - 6, 4, 0, 0, Math.PI * 2)
  ctx.fill()
  /* 箱体正面（胡桃木） */
  const g = ctx.createLinearGradient(0, top, 0, bottom)
  g.addColorStop(0, '#B9854F')
  g.addColorStop(0.22, '#9A6A3C')
  g.addColorStop(0.65, '#7B5230')
  g.addColorStop(1, '#5A3A20')
  rr(ctx, x0, top, w, h, 3.5)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#1B120B'
  ctx.lineWidth = 1.5
  ctx.stroke()
  /* 顶面高光 + 木纹 */
  ctx.fillStyle = 'rgba(255,226,180,0.55)'
  ctx.fillRect(x0 + 2, top, w - 4, 1.8)
  ctx.save()
  ctx.strokeStyle = 'rgba(50,28,10,0.25)'
  ctx.lineWidth = 1
  for (let i = 0; i < 3; i++) {
    const y = bottom - 11 + i * 4
    if (y > bottom - 2) break
    ctx.beginPath()
    ctx.moveTo(x0 + 4, y)
    for (let x = x0 + 4; x <= x1 - 4; x += 30) ctx.lineTo(x, y + Math.sin((x + i * 53) * 0.035) * 0.9)
    ctx.stroke()
  }
  ctx.restore()
  /* 刻度尺纸条：0~100 cm（1 cm = 4 px） */
  const sx0 = cmToX(0)
  const sx1 = cmToX(100)
  const ry0 = top + 3
  const rh = 13
  rr(ctx, sx0 - 4, ry0, sx1 - sx0 + 8, rh, 1.5)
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
    ctx.lineTo(xx, ry0 + (major ? 8 : mid ? 6 : 3.4))
    ctx.stroke()
    if (major) {
      txt(ctx, `${c}`, xx, ry0 + rh + 7.5, '#F0DCC0', 6.2, 'center', 700, MONO)
    }
  }
  txt(ctx, 'cm', sx1 + 11, ry0 + rh / 2, '#E8D4B8', 6.2, 'left', 700, MONO)
  ctx.restore()
}

/* ================= 器材：桥码 ================= */
function drawBridge(ctx, x, name, fixed) {
  const top = BOX.top
  const baseY = top
  ctx.save()
  /* 底座小滑槽 */
  rr(ctx, x - 11, baseY - 2, 22, 3.5, 1.5)
  ctx.fillStyle = fixed ? '#78868F' : '#90A4AE'
  ctx.fill()
  ctx.strokeStyle = '#0E1419'
  ctx.lineWidth = 1
  ctx.stroke()
  /* 三角桥码 */
  ctx.beginPath()
  ctx.moveTo(x - 8, baseY)
  ctx.lineTo(x + 8, baseY)
  ctx.lineTo(x, STRING_Y)
  ctx.closePath()
  const g = ctx.createLinearGradient(x - 8, 0, x + 8, 0)
  g.addColorStop(0, '#5C6B75')
  g.addColorStop(0.35, '#E3EBF0')
  g.addColorStop(0.65, '#9FB0BB')
  g.addColorStop(1, '#3C4A54')
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#0E1419'
  ctx.lineWidth = 1.4
  ctx.stroke()
  /* 顶部弦槽 */
  ctx.beginPath()
  ctx.arc(x, STRING_Y, 2.2, 0, Math.PI * 2)
  ctx.fillStyle = '#1E2930'
  ctx.fill()
  ctx.strokeStyle = '#B0C0CC'
  ctx.lineWidth = 0.8
  ctx.stroke()
  /* 标签 */
  txt(ctx, name, x, STRING_Y - 9, '#E3F2FD', 7.6, 'center', 800, MONO)
  ctx.restore()
}

/* ================= 器材：滑轮 + 砝码盘 + 槽码 ================= */
function drawPulley(ctx, { angle = 0 } = {}) {
  const { cx, cy, r } = PULLEY
  ctx.save()
  /* 支架（从木盒右端伸出） */
  rr(ctx, BOX.x1 - 8, cy - 3, 20, 7, 2.5)
  const sg = ctx.createLinearGradient(0, cy - 3, 0, cy + 4)
  sg.addColorStop(0, '#E3EBF0')
  sg.addColorStop(1, '#5C6B75')
  ctx.fillStyle = sg
  ctx.fill()
  ctx.strokeStyle = '#0E1419'
  ctx.lineWidth = 1.2
  ctx.stroke()
  /* 轮盘 */
  ctx.beginPath()
  ctx.arc(cx, cy + 1.5, r, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(0,0,0,0.35)'
  ctx.fill()
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  const wg = ctx.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, r)
  wg.addColorStop(0, '#F2F6F9')
  wg.addColorStop(0.55, '#B0BEC5')
  wg.addColorStop(1, '#5B6A75')
  ctx.fillStyle = wg
  ctx.fill()
  ctx.strokeStyle = '#0E1419'
  ctx.lineWidth = 1.6
  ctx.stroke()
  /* 轮槽（内圈） */
  ctx.beginPath()
  ctx.arc(cx, cy, r - 3.2, 0, Math.PI * 2)
  ctx.strokeStyle = 'rgba(30,42,52,0.5)'
  ctx.lineWidth = 1.2
  ctx.stroke()
  /* 辐条 */
  ctx.strokeStyle = 'rgba(30,40,48,0.55)'
  ctx.lineWidth = 1.3
  for (let k = 0; k < 3; k++) {
    const ang = angle + (k * Math.PI * 2) / 3
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(ang) * 2.4, cy + Math.sin(ang) * 2.4)
    ctx.lineTo(cx + Math.cos(ang) * (r - 3.5), cy + Math.sin(ang) * (r - 3.5))
    ctx.stroke()
  }
  /* 轴心 */
  ctx.beginPath()
  ctx.arc(cx, cy, 2.6, 0, Math.PI * 2)
  ctx.fillStyle = '#263238'
  ctx.fill()
  ctx.strokeStyle = '#90A4AE'
  ctx.lineWidth = 0.9
  ctx.stroke()
  ctx.restore()
}

function drawWeights(ctx, massKg) {
  const x = HANG_X
  const hookY = PULLEY.cy
  ctx.save()
  /* 吊线 */
  ctx.strokeStyle = '#0E1419'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(x, hookY)
  ctx.lineTo(x, 100)
  ctx.stroke()
  ctx.strokeStyle = '#CFD8DC'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(x, hookY)
  ctx.lineTo(x, 100)
  ctx.stroke()
  /* 吊钩 */
  ctx.beginPath()
  ctx.arc(x, 101, 3.2, -Math.PI * 0.5, Math.PI * 0.9)
  ctx.strokeStyle = '#0E1419'
  ctx.lineWidth = 3
  ctx.stroke()
  ctx.strokeStyle = '#CFD8DC'
  ctx.lineWidth = 1.6
  ctx.stroke()
  /* 砝码盘 */
  const plateY = 104
  rr(ctx, x - 19, plateY, 38, 5, 2.2)
  const pg = ctx.createLinearGradient(0, plateY, 0, plateY + 5)
  pg.addColorStop(0, '#E8EEF2')
  pg.addColorStop(0.45, '#A9B8C2')
  pg.addColorStop(1, '#586771')
  ctx.fillStyle = pg
  ctx.fill()
  ctx.strokeStyle = '#0E1419'
  ctx.lineWidth = 1.3
  ctx.stroke()
  /* 槽码（每片 0.5 kg，1~6 片，每片 6 px 高） */
  const n = Math.max(1, Math.min(6, Math.round(massKg / 0.5)))
  for (let i = 0; i < n; i++) {
    const y = plateY + 5.4 + i * 6.1
    rr(ctx, x - 15, y, 30, 5.2, 2.2)
    const sg = ctx.createLinearGradient(x - 15, 0, x + 15, 0)
    sg.addColorStop(0, '#5C6B75')
    sg.addColorStop(0.3, '#ECEFF1')
    sg.addColorStop(0.7, '#90A4AE')
    sg.addColorStop(1, '#455A64')
    ctx.fillStyle = sg
    ctx.fill()
    ctx.strokeStyle = '#0E1419'
    ctx.lineWidth = 1
    ctx.stroke()
    /* 槽口 */
    ctx.fillStyle = 'rgba(20,28,34,0.65)'
    ctx.fillRect(x - 2.5, y + 1.3, 5, 2.6)
  }
  /* 标注 */
  const T = tensionOf(massKg)
  txt(ctx, `m = ${massKg.toFixed(1)} kg`, x + 22, 108, '#E3F2FD', 8.2, 'left', 800, MONO)
  txt(ctx, `T = mg = ${T.toFixed(1)} N`, x + 22, 121, '#FFE0B2', 8.2, 'left', 800, MONO)
  ctx.restore()
}

/* ================= 器材：电磁驱动器 ================= */
function drawDriver(ctx, { active = false, clock = 0 } = {}) {
  const { x0, x1, top, bottom } = DRIVER
  const w = x1 - x0
  const h = bottom - top
  ctx.save()
  /* 接线 */
  ctx.lineCap = 'round'
  ctx.strokeStyle = '#E57373'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(x0 + 4, bottom - 4)
  ctx.bezierCurveTo(x0 - 8, bottom, x0 - 6, bottom + 14, x0 - 12, bottom + 22)
  ctx.stroke()
  ctx.strokeStyle = '#64B5F6'
  ctx.beginPath()
  ctx.moveTo(x0 + 9, bottom - 3)
  ctx.bezierCurveTo(x0 - 5, bottom + 4, x0 - 2, bottom + 16, x0 - 9, bottom + 26)
  ctx.stroke()
  /* 机身 */
  rr(ctx, x0, top, w, h, 4.5)
  const g = ctx.createLinearGradient(x0, 0, x1, 0)
  g.addColorStop(0, '#37474F')
  g.addColorStop(0.35, '#546E7A')
  g.addColorStop(0.7, '#2E3B44')
  g.addColorStop(1, '#1C262E')
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#0B1014'
  ctx.lineWidth = 1.4
  ctx.stroke()
  /* 散热格栅 */
  ctx.strokeStyle = 'rgba(180,200,215,0.25)'
  ctx.lineWidth = 0.9
  for (let i = 0; i < 3; i++) {
    const y = bottom - 7 - i * 3
    ctx.beginPath()
    ctx.moveTo(x0 + 4, y)
    ctx.lineTo(x0 + w * 0.55, y)
    ctx.stroke()
  }
  /* 铭牌 */
  txt(ctx, 'DRIVER', x0 + 7, top + 7.5, '#B0BEC5', 5.2, 'left', 800, MONO)
  /* 指示灯 */
  const ledX = x1 - 7
  const ledY = top + 8
  if (active) {
    const pul = 0.55 + 0.45 * Math.abs(Math.sin(clock * 7))
    const lg = ctx.createRadialGradient(ledX, ledY, 1, ledX, ledY, 11)
    lg.addColorStop(0, `rgba(255,167,60,${(0.75 * pul).toFixed(3)})`)
    lg.addColorStop(1, 'rgba(255,167,60,0)')
    ctx.fillStyle = lg
    ctx.beginPath()
    ctx.arc(ledX, ledY, 11, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.beginPath()
  ctx.arc(ledX, ledY, 2.6, 0, Math.PI * 2)
  ctx.fillStyle = active ? '#FFB74D' : '#4A5A66'
  ctx.fill()
  ctx.strokeStyle = '#0B1014'
  ctx.lineWidth = 0.9
  ctx.stroke()
  /* 输出臂（右端，弦由此出发） */
  rr(ctx, x1 - 1, STRING_Y - 2.5, 6, 5, 1.5)
  ctx.fillStyle = '#90A4AE'
  ctx.fill()
  ctx.strokeStyle = '#0E1419'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.restore()
}

/* ================= 弦线（含驻波波形） ================= */
function drawString(ctx, { s, xA, xB, amps, visPhase, color }) {
  const lineCol = color
  const span = xB - xA
  const waveAt = u => {
    let y = 0
    for (let n = 1; n <= amps.length; n++) {
      const a = amps[n - 1]
      if (a > 0.01) y += a * Math.sin(n * Math.PI * u) * Math.cos(visPhase)
    }
    return STRING_Y + y
  }
  ctx.save()
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  const base = () => {
    ctx.beginPath()
    // 驱动器出口 → A
    ctx.moveTo(DRIVER.x1 + 4, STRING_Y)
    ctx.lineTo(xA, STRING_Y)
    // 振动段
    const N = 96
    for (let i = 0; i <= N; i++) {
      const u = i / N
      ctx.lineTo(xA + span * u, waveAt(u))
    }
    // B → 滑轮顶切点
    ctx.lineTo(PULLEY.cx, PULLEY.cy - PULLEY.r)
    // 绕滑轮到右切点 (HANG_X, cy)
    ctx.arc(PULLEY.cx, PULLEY.cy, PULLEY.r, -Math.PI / 2, 0)
    // 竖直向下
    ctx.lineTo(HANG_X, 100)
  }
  base()
  ctx.strokeStyle = 'rgba(0,0,0,0.6)'
  ctx.lineWidth = 3.8
  ctx.stroke()
  base()
  ctx.strokeStyle = lineCol
  ctx.lineWidth = 2.1
  ctx.stroke()
  ctx.restore()
  void s
}

/* ================= 顶部卡片：振幅–频率曲线 ================= */
function chartCurvePoints(f1, xMax) {
  const fs = []
  for (let i = 0; i <= 80; i++) fs.push((xMax * i) / 80)
  const k = Math.min(MAX_HARMONIC, Math.floor(xMax / f1 + 1e-6))
  for (let n = 1; n <= k; n++) {
    const fn = n * f1
    for (let j = -14; j <= 14; j++) {
      const fv = fn * (1 + j * 0.011)
      if (fv > 0 && fv <= xMax) fs.push(fv)
    }
  }
  fs.sort((a, b) => a - b)
  const out = []
  let prev = -1
  for (const fv of fs) {
    if (fv - prev < 1e-6) continue
    prev = fv
    out.push({ f: fv, a: stringAmpNorm(fv, f1, ZETA, MAX_HARMONIC) })
  }
  return out
}

function drawChartCard(ctx, s, f1) {
  const { x, y, w, h } = CHART_CARD
  const xMax = Math.min(5.4 * f1, DRIVE_MAX)
  ctx.save()
  rr(ctx, x, y, w, h, 9)
  ctx.fillStyle = 'rgba(13,22,30,0.88)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,160,185,0.42)'
  ctx.lineWidth = 1.2
  ctx.stroke()
  txt(ctx, '📈 振幅–频率曲线（A–f，相对振幅）', x + 11, y + 13, '#B0BEC5', 8.8, 'left', 800)
  txt(ctx, `实测 ${s.rows.length} 阶`, x + w - 10, y + 13, '#90A4AE', 7.6, 'right', 700)

  const px0 = x + 28
  const py0 = y + 23
  const pw = w - 28 - 12
  const ph = h - 23 - 15
  const xOf = fv => px0 + (fv / xMax) * pw
  const yOf = a => py0 + ph - (Math.min(a, CHART_AMP_MAX) / CHART_AMP_MAX) * ph

  /* 网格 */
  ctx.strokeStyle = 'rgba(140,175,200,0.14)'
  ctx.lineWidth = 0.7
  for (const a of [0.5, 1.0]) {
    ctx.beginPath()
    ctx.moveTo(px0, yOf(a))
    ctx.lineTo(px0 + pw, yOf(a))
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
  txt(ctx, '0', px0 - 4, py0 + ph, 'rgba(170,195,215,0.75)', 5.8, 'right', 700, MONO)
  txt(ctx, '1.0', px0 - 4, yOf(1), 'rgba(170,195,215,0.75)', 5.8, 'right', 700, MONO)
  txt(ctx, `${xMax.toFixed(0)}`, px0 + pw, py0 + ph + 7, 'rgba(170,195,215,0.75)', 5.8, 'right', 700, MONO)
  txt(ctx, 'f / Hz', px0 + pw - 30, py0 + ph + 7, 'rgba(144,164,174,0.85)', 5.8, 'right', 700, MONO)

  /* 各阶固有频率虚线 */
  const k = Math.min(MAX_HARMONIC, Math.floor(xMax / f1 + 1e-6))
  for (let n = 1; n <= k; n++) {
    const fn = n * f1
    const xx = xOf(fn)
    ctx.strokeStyle = 'rgba(255,183,77,0.55)'
    ctx.lineWidth = 1
    ctx.setLineDash([3, 3])
    ctx.beginPath()
    ctx.moveTo(xx, py0)
    ctx.lineTo(xx, py0 + ph)
    ctx.stroke()
    ctx.setLineDash([])
    txt(ctx, n === 1 ? 'f₁' : `${n}f₁`, Math.min(xx + 2, px0 + pw - 12), py0 + 5, '#FFB74D', 5.6, 'left', 800, MONO)
  }

  /* 理论曲线 */
  const pts = chartCurvePoints(f1, xMax)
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

  /* 已记录的驻波点 */
  s.rows.forEach(r => {
    const xx = xOf(r.f)
    const yy = yOf(Math.min(CHART_AMP_MAX, stringAmpNorm(r.f, f1, ZETA, MAX_HARMONIC)))
    ctx.beginPath()
    ctx.arc(xx, yy, 2.9, 0, Math.PI * 2)
    ctx.fillStyle = '#FF7043'
    ctx.fill()
    ctx.strokeStyle = 'rgba(10,18,24,0.8)'
    ctx.lineWidth = 0.8
    ctx.stroke()
  })

  /* 当前点 */
  const f = s.f
  const a = stringAmpNorm(f, f1, ZETA, MAX_HARMONIC)
  const cx = xOf(f)
  const cy = yOf(a)
  const hh = nearestHarmonic(f, f1)
  const resNow = s.driving && hh.res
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
function drawReadCard(ctx, s, nat) {
  const { x, y, w, h } = READ_CARD
  const mu = muKgOf(s.stringId)
  const T = tensionOf(s.mass)
  const v = waveSpeed(T, mu)
  const f1 = fundamental(T, mu, s.L)
  const f = s.f
  const hh = nearestHarmonic(f, f1)
  const stWord = hh.res ? `驻波（第 ${hh.n} 阶）` : hh.near ? '接近驻波' : '无驻波（行波）'
  const stColor = hh.res ? '#FF7043' : hh.near ? '#FFD54F' : '#90CAF9'
  const col1 = x + 11
  const col2 = x + 180
  ctx.save()
  rr(ctx, x, y, w, h, 9)
  ctx.fillStyle = 'rgba(13,22,30,0.88)'
  ctx.fill()
  ctx.strokeStyle = s.driving && hh.res ? 'rgba(255,112,67,0.85)' : 'rgba(120,160,185,0.42)'
  ctx.lineWidth = s.driving && hh.res ? 1.8 : 1.2
  ctx.stroke()
  txt(ctx, '🔊 实时读数', x + 11, y + 13, '#B0BEC5', 9.2, 'left', 800)
  txt(ctx, s.driving ? (s.sweeping ? '自动扫频中' : '正在驱动') : '待驱动（稳态值）', x + w - 10, y + 13, '#78909C', 7.2, 'right', 700)

  txt(ctx, `驱动 f = ${f.toFixed(1)} Hz`, col1, y + 32, '#E3F2FD', 8.4, 'left', 800, MONO)
  txt(ctx, `基频 f₁ = ${f1.toFixed(2)} Hz`, col2, y + 32, '#FFF8E1', 8.4, 'left', 800, MONO)
  txt(ctx, `L=${s.L.toFixed(2)} m T=${T.toFixed(1)} N v=${v.toFixed(1)} m/s`, col1, y + 49, '#B0BEC5', 7.2, 'left', 700, MONO)
  txt(ctx, `μ=${nat.muG.toFixed(2)} g/m  f/f₁=${(f / f1).toFixed(2)}`, col2, y + 49, '#B0BEC5', 7.2, 'left', 700, MONO)
  txt(ctx, '状态：', col1, y + 67, '#90A4AE', 8.0, 'left', 700)
  ctx.beginPath()
  ctx.arc(col1 + 27, y + 67, 3.2, 0, Math.PI * 2)
  ctx.fillStyle = stColor
  ctx.fill()
  txt(ctx, stWord, col1 + 34, y + 67, stColor, 8.8, 'left', 800)
  const lam = wavelengthOf(s.L, hh.res ? hh.n : 1)
  /* 只列出驱动频率量程（20~650 Hz）内够得着的各阶固有频率 */
  const hList = [1, 2, 3, 4, 5].map(n => n * f1).filter(fv => fv >= DRIVE_MIN && fv <= DRIVE_MAX).slice(0, 3)
  txt(ctx, hh.res ? `λ=2L/n=${lam.toFixed(2)} m` : `各阶：${hList.map(fv => fv.toFixed(0)).join('/')} Hz`, x + w - 10, y + 67, hh.res ? '#FFE0B2' : '#78909C', 7.6, 'right', 700, MONO)
  ctx.restore()
  return { stWord, hh, f1 }
}

/* ================= 底部提示 ================= */
function summaryText(s) {
  const mu = muKgOf(s.stringId)
  const T = tensionOf(s.mass)
  const f1 = fundamental(T, mu, s.L)
  const f = s.f
  const hh = nearestHarmonic(f, f1)
  if (s.sweeping) return `自动扫频中：f = ${f.toFixed(1)} Hz（f₁ = ${f1.toFixed(2)} Hz）→ ${stateString(f, f1)}`
  if (s.driving) {
    if (hh.res) return `f = ${hh.n}·f₁ = ${f.toFixed(1)} Hz：出现第 ${hh.n} 阶驻波（${hh.n} 个波腹）—— λ = 2L/n = ${wavelengthOf(s.L, hh.n).toFixed(2)} m，f·λ = ${(f * wavelengthOf(s.L, hh.n)).toFixed(1)} m/s`
    if (hh.near) return `f = ${f.toFixed(1)} Hz 接近 ${hh.n}·f₁ = ${hh.fn.toFixed(1)} Hz：振幅明显变大（接近驻波，再靠近一点）`
    return `f = ${f.toFixed(1)} Hz（f/f₁ = ${(f / f1).toFixed(2)}）不是 f₁ 的整数倍：弦上没有形成稳定驻波 —— 把 f 调到 f₁ = ${f1.toFixed(1)} Hz（或 2f₁、3f₁…）试试`
  }
  return s.msg
}

/* ================= 场景总绘制 ================= */
function drawScene(ctx, s, W, H, clock) {
  const nat = stringOf(s.stringId)
  const inst = s.installed
  const mu = muKgOf(s.stringId)
  const T = tensionOf(s.mass)
  const v = waveSpeed(T, mu)
  const f1 = fundamental(T, mu, s.L)
  const f = s.f
  const hh = nearestHarmonic(f, f1)
  const resNow = s.driving && hh.res
  const xA = xAOf()
  const xB = xBOf(s.L)

  drawRoom(ctx, W, H)
  drawDesk(ctx)

  /* 木盒 + 桥码 */
  if (inst.box) {
    drawBox(ctx)
    drawBridge(ctx, xA, 'A', true)
    drawBridge(ctx, xB, 'B', false)
  }
  /* 滑轮（先画，弦再压上去） */
  if (inst.pulley) drawPulley(ctx, { angle: s.visPhase * 0.35 })
  /* 弦 */
  if (inst.string) {
    const norms = modeAmpsNorm(f, f1, ZETA, MAX_HARMONIC)
    const amps = norms.map(a => a * AMP_PEAK_PX * s.env)
    drawString(ctx, { s, xA, xB, amps, visPhase: s.visPhase, color: nat.line })
    /* 驻波标注 */
    if (resNow && s.env > 0.5 && inst.box) {
      const n = hh.n
      const span = xB - xA
      const ampPx = normModeAmp(f, n * f1, ZETA) * AMP_PEAK_PX * s.env
      /* 包络虚线 */
      ctx.save()
      ctx.strokeStyle = 'rgba(255,183,77,0.45)'
      ctx.lineWidth = 1
      ctx.setLineDash([3, 3])
      for (const sgn of [-1, 1]) {
        ctx.beginPath()
        for (let i = 0; i <= 60; i++) {
          const u = i / 60
          const xx = xA + span * u
          const yy = STRING_Y - sgn * ampPx * Math.abs(Math.sin(n * Math.PI * u))
          if (i === 0) ctx.moveTo(xx, yy)
          else ctx.lineTo(xx, yy)
        }
        ctx.stroke()
      }
      ctx.setLineDash([])
      ctx.restore()
      /* 波节（蓝） */
      for (let k = 0; k <= n; k++) {
        const xx = xA + (span * k) / n
        ctx.beginPath()
        ctx.arc(xx, STRING_Y, 2.8, 0, Math.PI * 2)
        ctx.fillStyle = '#4FC3F7'
        ctx.fill()
        ctx.strokeStyle = '#0E1419'
        ctx.lineWidth = 0.8
        ctx.stroke()
      }
      /* 波腹（红） */
      for (let k = 0; k < n; k++) {
        const u = (k + 0.5) / n
        const xx = xA + span * u
        const pul = 1 + 0.2 * Math.abs(Math.sin(clock * 8))
        ctx.beginPath()
        ctx.arc(xx, STRING_Y - ampPx * Math.cos(s.visPhase), 3.2 * pul, 0, Math.PI * 2)
        ctx.fillStyle = '#FF5252'
        ctx.fill()
        ctx.strokeStyle = '#0E1419'
        ctx.lineWidth = 0.8
        ctx.stroke()
      }
      /* L 括号 */
      ctx.save()
      ctx.strokeStyle = '#90CAF9'
      ctx.lineWidth = 1.1
      ctx.beginPath()
      ctx.moveTo(xA, 48)
      ctx.lineTo(xA, 42)
      ctx.lineTo(xB, 42)
      ctx.lineTo(xB, 48)
      ctx.stroke()
      ctx.restore()
      txt(ctx, `L = ${s.L.toFixed(2)} m`, (xA + xB) / 2, 35, '#E3F2FD', 8.4, 'center', 800, MONO)
      /* λ/2 括号（第一个波环） */
      const loopW = span / n
      ctx.save()
      ctx.strokeStyle = '#FFB74D'
      ctx.lineWidth = 1.1
      ctx.beginPath()
      ctx.moveTo(xA, 60)
      ctx.lineTo(xA, 54)
      ctx.lineTo(xA + loopW, 54)
      ctx.lineTo(xA + loopW, 60)
      ctx.stroke()
      ctx.restore()
      txt(ctx, `λ/2 = ${(s.L / n).toFixed(2)} m`, xA + loopW + 5, 54, '#FFE0B2', 7.6, 'left', 800, MONO)
    }
  }
  /* 砝码 */
  if (inst.pulley) drawWeights(ctx, s.mass)
  /* 驱动器 */
  if (inst.driver) drawDriver(ctx, { active: s.driving, clock })

  /* 装配虚线框 */
  if (s.phase === 'build') {
    const next = ORDER.find(k => !inst[k])
    if (next) {
      const r = GHOST_RECT[next]
      drawGhostBox(ctx, r[0], r[1], r[2], r[3], GHOST_TXT[next], clock, '点这里安装')
    }
  }

  /* 驻波/接近横幅 */
  if (inst.string && inst.box) {
    if (resNow) {
      tag(ctx, -150, -84, `● 驻波：f = ${hh.n}·f₁，第 ${hh.n} 阶（${hh.n} 个波腹）`, {
        bg: 'rgba(120,24,10,0.9)', stroke: '#FF7043', color: '#FFE0B2', fs: 9.6, h: 22, padX: 9,
      })
    } else if (s.driving && hh.near) {
      tag(ctx, -150, -84, '接近驻波：振幅明显变大', {
        bg: 'rgba(90,60,8,0.88)', stroke: '#FFB74D', color: '#FFE0B2', fs: 9.2, h: 22, padX: 9,
      })
    }
  }

  /* 顶部标题（手机横屏：SceneShell 的「动手任务」气泡浮在画布左上角，标题右移让开、副标题隐藏） */
  const kUi = Math.min(W / 720, H / 480)
  const landCompact = W / H > 1.72
  const ox = landCompact ? Math.max(92, 92 / kUi) : 0
  txt(ctx, '弦音计 · 弦振动与驻波 · 自己动手', -344 + ox, -214, '#F2F7FA', 15, 'left', 800)
  if (!landCompact) {
    txt(ctx, '按顺序装配 → 选弦、调弦长 L 与砝码 m → 调驱动频率 f → 点「▶ 开始驱动」找驻波', -344, -195, 'rgba(170,195,215,0.85)', 9.4, 'left', 600)
  }
  const count = ORDER.filter(k => inst[k]).length
  tagRight(ctx, 344, -224, s.phase === 'build' ? `高中提高 · 装配 ${count}/4` : '高中提高 · 弦振动与驻波', {
    bg: 'rgba(20,32,42,0.85)', stroke: 'rgba(120,160,185,0.5)', color: '#CFD8DC', fs: 9.4, h: 21,
  })

  /* 顶部两卡 */
  drawChartCard(ctx, s, f1)
  drawReadCard(ctx, s, nat)

  /* 底部文字 */
  const msg = summaryText(s)
  const mfs = fitFs(ctx, msg, 696, 9.8, 7.2, 700)
  txt(ctx, msg, 0, 184, resNow ? '#FFCCBC' : '#E3EEF5', mfs, 'center', 700)
  txt(ctx, `① 选弦（μ）② 调弦长 L 与砝码 m（T = mg）③ 调 f 或「自动扫频」④ 点「▶ 开始驱动」｜弦音为示意音效，音调随 f、音量随振幅变化`, 0, 200, 'rgba(144,164,174,0.95)', 8.2, 'center', 600)

  /* 结论胶囊 */
  const hasMulti = s.rows.length >= 3 && s.rows.some(r => r.n >= 2)
  if (s.phase === 'run' && hasMulti) {
    const text = `结论：f = n·v/(2L) = n·f₁（n = 1,2,3…）时出现稳定驻波，λ = 2L/n，f·λ = v = √(T/μ) = ${v.toFixed(1)} m/s 不变 —— 相邻波节间距 = λ/2`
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
  if (kind === 'box') {
    /* 弦音计木盒 + 刻度尺 + 两个桥码 */
    const g = ctx.createLinearGradient(0, 20, 0, 38)
    g.addColorStop(0, '#B9854F')
    g.addColorStop(1, '#5A3A20')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.roundRect(10, 20, 76, 18, 3)
    ctx.fill()
    ctx.strokeStyle = '#1B120B'
    ctx.lineWidth = 1.1
    ctx.stroke()
    ctx.fillStyle = '#FBF3DF'
    ctx.beginPath()
    ctx.roundRect(14, 22.5, 68, 6, 1.2)
    ctx.fill()
    ctx.strokeStyle = '#2A2018'
    ctx.lineWidth = 0.8
    for (let i = 0; i <= 16; i++) {
      const xx = 14 + i * 4.25
      ctx.beginPath()
      ctx.moveTo(xx, 22.5)
      ctx.lineTo(xx, i % 4 === 0 ? 27.5 : 25)
      ctx.stroke()
    }
    for (const bx of [28, 62]) {
      ctx.beginPath()
      ctx.moveTo(bx - 3.5, 20)
      ctx.lineTo(bx + 3.5, 20)
      ctx.lineTo(bx, 12)
      ctx.closePath()
      ctx.fillStyle = '#B0BEC5'
      ctx.fill()
      ctx.strokeStyle = '#0E1419'
      ctx.lineWidth = 1
      ctx.stroke()
    }
    ctx.strokeStyle = '#B9F6CA'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(12, 12)
    ctx.lineTo(84, 12)
    ctx.stroke()
  } else if (kind === 'pulley') {
    /* 滑轮 + 砝码盘 */
    ctx.strokeStyle = '#90A4AE'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(14, 16)
    ctx.lineTo(32, 16)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(40, 16, 11, 0, Math.PI * 2)
    ctx.fillStyle = '#CFD8DC'
    ctx.fill()
    ctx.strokeStyle = '#0E1419'
    ctx.lineWidth = 1.2
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(40, 16, 3, 0, Math.PI * 2)
    ctx.fillStyle = '#263238'
    ctx.fill()
    ctx.strokeStyle = '#CFD8DC'
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.moveTo(51, 16)
    ctx.lineTo(51, 26)
    ctx.stroke()
    ctx.fillStyle = '#B0BEC5'
    ctx.beginPath()
    ctx.roundRect(41, 26, 20, 3.5, 1.5)
    ctx.fill()
    for (let i = 0; i < 2; i++) {
      const sg = ctx.createLinearGradient(43, 0, 59, 0)
      sg.addColorStop(0, '#607D8B')
      sg.addColorStop(0.4, '#ECEFF1')
      sg.addColorStop(1, '#546E7A')
      ctx.fillStyle = sg
      ctx.beginPath()
      ctx.roundRect(43, 30 + i * 5, 16, 4, 1.6)
      ctx.fill()
      ctx.strokeStyle = '#0E1419'
      ctx.lineWidth = 0.8
      ctx.stroke()
    }
  } else if (kind === 'string') {
    /* 两段驻波 + 波节 */
    ctx.strokeStyle = 'rgba(120,160,185,0.4)'
    ctx.lineWidth = 0.9
    ctx.setLineDash([3, 3])
    ctx.beginPath()
    ctx.moveTo(10, 22)
    ctx.lineTo(86, 22)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.strokeStyle = '#B9F6CA'
    ctx.lineWidth = 2
    ctx.lineJoin = 'round'
    ctx.beginPath()
    for (let i = 0; i <= 48; i++) {
      const u = i / 48
      const xx = 10 + 76 * u
      const yy = 22 - 10 * Math.sin(2 * Math.PI * u)
      if (i === 0) ctx.moveTo(xx, yy)
      else ctx.lineTo(xx, yy)
    }
    ctx.stroke()
    for (const u of [0, 0.5, 1]) {
      ctx.beginPath()
      ctx.arc(10 + 76 * u, 22, 2.4, 0, Math.PI * 2)
      ctx.fillStyle = '#4FC3F7'
      ctx.fill()
    }
  } else {
    /* 电磁驱动器 */
    const g = ctx.createLinearGradient(30, 0, 64, 0)
    g.addColorStop(0, '#546E7A')
    g.addColorStop(1, '#1C262E')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.roundRect(30, 10, 36, 26, 4)
    ctx.fill()
    ctx.strokeStyle = '#0B1014'
    ctx.lineWidth = 1.1
    ctx.stroke()
    ctx.fillStyle = '#FFB74D'
    ctx.beginPath()
    ctx.arc(58, 16, 3, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#E57373'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(34, 36)
    ctx.bezierCurveTo(24, 38, 26, 42, 16, 42)
    ctx.stroke()
    ctx.strokeStyle = '#64B5F6'
    ctx.beginPath()
    ctx.moveTo(40, 36)
    ctx.bezierCurveTo(28, 40, 30, 42, 20, 42)
    ctx.stroke()
    ctx.strokeStyle = '#CFD8DC'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(66, 22)
    ctx.lineTo(86, 22)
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
export default function NbSoundStringLab() {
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
    installed: { box: false, pulley: false, string: false, driver: false },
    msg: INIT_MSG,
    stringId: STRING_DEFAULT,
    L: L_DEFAULT,
    mass: MASS_DEFAULT,
    f: DRIVE_DEFAULT,
    driving: false,
    sweeping: false,
    sweepT0: 0,
    sweepDone: [],
    sweepFrom: 0,
    sweepTo: 0,
    visPhase: 0,
    env: 0,
    stableN: null,
    stableT: 0,
    lastT: 0,
    lastHold: 'off',
    rows: [],
    clock: 0,
  })

  function getTone() {
    if (!toneRef.current) toneRef.current = createStringTone()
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

    const addResRow = (s, n) => {
      const mu = muKgOf(s.stringId)
      const T = tensionOf(s.mass)
      const f1 = fundamental(T, mu, s.L)
      const key = `${s.stringId}|${s.L.toFixed(2)}|${s.mass.toFixed(1)}|${n}`
      if (s.rows.some(r => r.key === key)) return false
      const lam = wavelengthOf(s.L, n)
      s.rows.push({ key, n, f: n * f1, lambda: lam, v: n * f1 * lam })
      s.rows.sort((a, b) => a.n - b.n)
      return true
    }

    const loop = (now) => {
      const s = S_.current
      const clock = now / 1000
      s.clock = clock
      const dt = Math.max(0, Math.min(0.05, clock - (s.lastT || clock)))
      s.lastT = clock
      s.visPhase += 2 * Math.PI * VIS_HZ * dt

      const mu = muKgOf(s.stringId)
      const T = tensionOf(s.mass)
      const f1 = fundamental(T, mu, s.L)

      /* 自动扫频 */
      if (s.sweeping) {
        const u = clamp01((clock - s.sweepT0) / SWEEP_DURATION)
        const fs = sweepFreqAt(u, f1)
        s.f = snapFreq(fs)
        for (let n = 1; n <= MAX_HARMONIC; n++) {
          const fn = n * f1
          if (fn < s.sweepFrom || fn > s.sweepTo) continue
          const frac = (fn - s.sweepFrom) / (s.sweepTo - s.sweepFrom)
          if (u >= frac && !s.sweepDone.includes(n)) {
            s.sweepDone.push(n)
            addResRow(s, n)
          }
        }
        if (u >= 1) {
          const lastN = s.sweepDone[s.sweepDone.length - 1]
          s.sweeping = false
          /* 扫频结束停在找到的最后一阶驻波上继续驱动（而不是回到扫频上限）：画面、读数、音效都停在驻波状态 */
          s.f = snapFreq(lastN ? lastN * f1 : s.sweepTo)
          s.stableN = lastN || null
          s.stableT = clock
          if (!lastN) s.driving = false
          const v = waveSpeed(T, mu)
          s.msg = `自动扫频完成：共找到 ${s.rows.length} 阶驻波（n = ${s.rows.map(r => r.n).join('、') || '—'}）—— 每次 f = n·f₁ 都出现驻波，且 f·λ = v = ${v.toFixed(1)} m/s 不变。`
        }
      }
      /* 驱动 / 包络 / 手动记录 */
      if (s.driving) {
        s.env += (1 - s.env) * Math.min(1, dt * 8)
        if (!s.sweeping) {
          const hh = nearestHarmonic(s.f, f1)
          if (hh.res) {
            if (s.stableN !== hh.n) {
              s.stableN = hh.n
              s.stableT = clock
            } else if (clock - s.stableT >= 0.45 && s.env > 0.6) {
              if (addResRow(s, hh.n)) {
                const lam = wavelengthOf(s.L, hh.n)
                s.msg = `✓ 已记录第 ${hh.n} 阶驻波：f = n·f₁ = ${s.f.toFixed(1)} Hz，λ = 2L/n = ${lam.toFixed(2)} m，f·λ = ${(s.f * lam).toFixed(1)} m/s。换一个阶数（换 f）再找找看。`
              }
            }
          } else {
            s.stableN = null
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

      /* 弦音（连续，音调随 f、音量随振幅） */
      const tone = toneRef.current
      if (tone) {
        if (s.driving) {
          const norm = clamp01(stringAmpNorm(s.f, f1, ZETA, MAX_HARMONIC) / 1.05)
          const lv = 0.13 + 0.27 * norm
          const hKey = `${s.f.toFixed(1)}|${lv.toFixed(2)}`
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
      const key = `${s.phase}|${count}|${s.msg}|${s.stringId}|${s.L.toFixed(2)}|${s.mass.toFixed(1)}|${s.f.toFixed(1)}|${s.driving ? 1 : 0}|${s.sweeping ? 1 : 0}|${s.rows.length}|${s.env > 0.5 ? 1 : 0}`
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
      s.stableN = null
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
    s.stableN = null
    s.stableT = 0
  }

  function stopDrive(s) {
    s.driving = false
    s.sweeping = false
    s.sweepDone = []
    s.env = 0
    s.stableN = null
    if (toneRef.current) toneRef.current.stopHold()
    s.lastHold = 'off'
  }

  function toggleDrive() {
    const s = S_.current
    if (s.phase !== 'run' || s.sweeping) return
    const tone = getTone()
    tone.unlock()
    const mu = muKgOf(s.stringId)
    const T = tensionOf(s.mass)
    const f1 = fundamental(T, mu, s.L)
    if (s.driving) {
      s.driving = false
      s.env = 0
      s.stableN = null
      tone.stopHold()
      s.lastHold = 'off'
      s.msg = `已停止驱动：f = ${s.f.toFixed(1)} Hz（f₁ = ${f1.toFixed(2)} Hz）。${s.rows.length ? '观察记录仍保留在表中，换一个 f 再点「▶ 开始驱动」继续找。' : '换一个 f 再点「▶ 开始驱动」试试。'}`
    } else {
      s.driving = true
      s.stableN = null
      s.stableT = performance.now() / 1000
      const hh0 = nearestHarmonic(s.f, f1)
      const hint = hh0.res
        ? `f ≈ ${hh0.n}·f₁，弦上出现第 ${hh0.n} 阶驻波，稳定 0.45 s 后自动记入观察表。`
        : hh0.near
          ? `f 接近 ${hh0.n}·f₁ 但还不够准：再微调 f，或点下方「调到 ${hh0.n}·f₁」按钮。`
          : 'f 不是 f₁ 的整数倍，弦上以行波为主、振幅很小；把 f 调到 n·f₁ 或点「📶 自动扫频」找驻波。'
      s.msg = `开始驱动：f = ${s.f.toFixed(1)} Hz（f₁ = ${f1.toFixed(2)} Hz，f/f₁ = ${(s.f / f1).toFixed(2)}）—— ${hint}`
    }
    bump()
  }

  function startSweep() {
    const s = S_.current
    if (s.phase !== 'run' || s.sweeping) return
    const tone = getTone()
    tone.unlock()
    const mu = muKgOf(s.stringId)
    const T = tensionOf(s.mass)
    const f1 = fundamental(T, mu, s.L)
    const r = sweepRange(f1)
    clearRows(s)
    s.driving = true
    s.sweeping = true
    s.sweepT0 = performance.now() / 1000
    s.sweepDone = []
    s.sweepFrom = r.from
    s.sweepTo = r.to
    s.f = snapFreq(r.from)
    s.msg = `自动扫频中：f 从 ${r.from.toFixed(1)} Hz 扫到 ${r.to.toFixed(1)} Hz（${SWEEP_DURATION} s），经过 n·f₁ 时出现驻波并自动记录。`
    bump()
  }

  function pickString(id) {
    const s = S_.current
    if (s.phase !== 'run' || s.stringId === id) return
    stopDrive(s)
    clearRows(s)
    s.stringId = id
    const nat = stringOf(id)
    const mu = muKgOf(id)
    const T = tensionOf(s.mass)
    const f1 = fundamental(T, mu, s.L)
    s.msg = `已换成 ${nat.name}（μ = ${nat.muG.toFixed(2)} g/m）：v = ${waveSpeed(T, mu).toFixed(1)} m/s，f₁ = ${f1.toFixed(2)} Hz —— 观察记录已清空，重新找驻波。`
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
    const mu = muKgOf(s.stringId)
    const T = tensionOf(s.mass)
    s.msg = `弦长 L = ${s.L.toFixed(2)} m（桥码 B 在 ${(BRIDGE_A_CM + s.L * 100).toFixed(0)} cm 处）：f₁ = ${fundamental(T, mu, s.L).toFixed(2)} Hz，λ₁ = 2L = ${(2 * s.L).toFixed(2)} m —— 观察记录已清空。`
    bump()
  }

  function setMass(v) {
    const s = S_.current
    if (s.phase !== 'run' || s.sweeping) return
    const m = Math.round(v / MASS_STEP) * MASS_STEP
    if (Math.abs(m - s.mass) < 1e-6) return
    stopDrive(s)
    clearRows(s)
    s.mass = +m.toFixed(1)
    const mu = muKgOf(s.stringId)
    const T = tensionOf(s.mass)
    s.msg = `砝码 m = ${s.mass.toFixed(1)} kg → 张力 T = mg = ${T.toFixed(1)} N（g 取 10 N/kg）：f₁ = ${fundamental(T, mu, s.L).toFixed(2)} Hz —— 观察记录已清空。`
    bump()
  }

  function setFreq(v) {
    const s = S_.current
    if (s.phase !== 'run' || s.sweeping) return
    s.f = snapFreq(v)
    bump()
  }

  function jumpHarmonic(n) {
    const s = S_.current
    if (s.phase !== 'run' || s.sweeping) return
    const mu = muKgOf(s.stringId)
    const T = tensionOf(s.mass)
    const f1 = fundamental(T, mu, s.L)
    s.f = snapFreq(n * f1)
    bump()
  }

  function resetAll() {
    const s = S_.current
    s.phase = 'build'
    s.installed = { box: false, pulley: false, string: false, driver: false }
    s.msg = INIT_MSG
    s.stringId = STRING_DEFAULT
    s.L = L_DEFAULT
    s.mass = MASS_DEFAULT
    s.f = DRIVE_DEFAULT
    s.driving = false
    s.sweeping = false
    s.sweepDone = []
    s.visPhase = 0
    s.env = 0
    s.stableN = null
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
  const nat = stringOf(s.stringId)
  const mu = muKgOf(s.stringId)
  const T = tensionOf(s.mass)
  const v = waveSpeed(T, mu)
  const f1 = fundamental(T, mu, s.L)
  const f = s.f
  const hh = nearestHarmonic(f, f1)
  const stWord = hh.res ? `第 ${hh.n} 阶驻波` : hh.near ? '接近驻波' : '无驻波'
  const stColor = hh.res ? '#C62828' : hh.near ? '#EF6C00' : '#1565C0'
  const rows = s.rows
  const doneObs = s.phase === 'run' && rows.length >= 3 && rows.some(r => r.n >= 2)
  const fPct = ((f - DRIVE_MIN) / (DRIVE_MAX - DRIVE_MIN)) * 100
  const lPct = ((s.L - L_MIN) / (L_MAX - L_MIN)) * 100
  const mPct = ((s.mass - MASS_MIN) / (MASS_MAX - MASS_MIN)) * 100

  const statusHeading = s.phase === 'build'
    ? (ORDER.filter(k => inst[k]).length === 0 ? '🔧 先装「弦音计」' : '🔧 装配中')
    : s.sweeping
      ? '📶 自动扫频中'
      : s.driving
        ? (hh.res ? `🔴 驻波！第 ${hh.n} 阶` : '⚙️ 正在驱动')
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
            {s.phase === 'build' ? (compact ? '' : '点橙色「▶」按钮开始') : (compact ? '选弦 · 调 L/m · 驱动' : '选弦 · 调 L、砝码 · 扫频')}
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
            ▶ {NEXT_BTN[nextPart || 'box']}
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
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🧵 弦（线密度 μ）</span>
                <b style={{ ...styles.ctlVal, color: nat.id === 'thin' ? '#0277BD' : nat.id === 'mid' ? '#2E7D32' : '#C62828', ...(compact ? { fontSize: 9.5 } : null) }}>f₁ = {f1.toFixed(1)} Hz</b>
              </div>
              <div style={styles.segRow}>
                {STRING_OPTIONS.map(o => (
                  <button
                    key={o.id}
                    type="button"
                    data-str={o.id}
                    className={`res-seg${s.stringId === o.id ? ' is-on' : ''}`}
                    style={segBtn(s.stringId === o.id, o.id === 'thin' ? '#0288D1' : o.id === 'mid' ? '#2E7D32' : '#D32F2F')}
                    disabled={s.sweeping}
                    onClick={() => pickString(o.id)}
                  >
                    {o.name} {o.muG.toFixed(2)}
                  </button>
                ))}
              </div>
            </div>

            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>📏 弦长 L（桥码 A、B 间距）</span>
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
                <span>0.20 m</span>
                <span style={{ color: '#1565C0', fontWeight: 800 }}>λ₁ = 2L = {(2 * s.L).toFixed(2)} m</span>
                <span>0.80 m</span>
              </div>
            </div>

            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>⚖️ 砝码质量 m（T = mg）</span>
                <b style={{ ...styles.ctlVal, color: '#E65100', fontFamily: MONO, ...(compact ? { fontSize: 10 } : null) }}>{s.mass.toFixed(1)} kg → {T.toFixed(1)} N</b>
              </div>
              <input
                type="range"
                className="res-slider"
                data-role="mass"
                min={MASS_MIN}
                max={MASS_MAX}
                step={MASS_STEP}
                value={s.mass}
                disabled={s.sweeping}
                onChange={e => setMass(parseFloat(e.target.value))}
                style={{ ...styles.slider, background: `linear-gradient(90deg, #FB8C00 0%, #FB8C00 ${mPct}%, #DDE5ED ${mPct}%, #DDE5ED 100%)` }}
              />
              <div style={styles.sliderScale}>
                <span>0.5 kg</span>
                <span style={{ color: '#E65100', fontWeight: 800 }}>v = √(T/μ) = {v.toFixed(1)} m/s</span>
                <span>3.0 kg</span>
              </div>
            </div>

            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🎚 驱动频率 f</span>
                <b style={{ ...styles.ctlVal, color: '#1565C0', fontFamily: MONO, ...(compact ? { fontSize: 10 } : null) }}>{f.toFixed(1)} Hz</b>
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
                <span>步进 0.5 Hz</span>
                <span>{DRIVE_MAX} Hz</span>
              </div>
              <div style={{ ...styles.segRow, flexWrap: 'wrap' }}>
                {[1, 2, 3].map(n => {
                  const fh = n * f1
                  const inRange = fh >= DRIVE_MIN && fh <= DRIVE_MAX
                  return (
                    <button
                      key={n}
                      type="button"
                      data-h={n}
                      className="res-seg"
                      title={inRange ? `把驱动频率调到 ${n}·f₁（${fh.toFixed(2)} Hz）` : `${n}·f₁ = ${fh.toFixed(1)} Hz 超出驱动频率量程（${DRIVE_MIN}~${DRIVE_MAX} Hz）`}
                      style={{
                        ...segBtn(hh.res && hh.n === n, '#2E7D32'),
                        whiteSpace: 'normal', lineHeight: 1.15, padding: compact ? '2px 1px' : '3px 2px',
                        ...(inRange ? null : { opacity: 0.45, cursor: 'default' }),
                      }}
                      disabled={s.sweeping || !inRange}
                      onClick={() => jumpHarmonic(n)}
                    >
                      <span style={{ display: 'block' }}>调到 {n}·f₁</span>
                      <span style={{ display: 'block', fontSize: compact ? 8 : 8.6, fontFamily: MONO, fontWeight: 800 }}>
                        {inRange ? `${snapFreq(fh).toFixed(1)} Hz` : '超出量程'}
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
                { label: '驱动 f', value: `${f.toFixed(1)} Hz`, color: '#1565C0' },
                { label: '驻波阶数 n', value: hh.res ? `第 ${hh.n} 阶` : hh.near ? `近 ${hh.n} 阶` : '—', color: '#E65100' },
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
                💡 <b>找驻波</b>：f = n·f₁（n = 1~5）时弦上出现稳定驻波（n 个波腹），振幅最大、声音最响。先点「调到 1·f₁」再驱动，或点「自动扫频」一次扫出各阶驻波，记录 f、n、λ 与 f·λ。张力 T = mg（g 取 10 N/kg）。
              </div>
            )}

            <div style={styles.tableBox}>
              <div style={styles.tableTitle}>📒 观察记录（{rows.length} 阶）</div>
              <div className="res-rows" style={{ ...styles.tableScroll, ...(compact ? { maxHeight: 92 } : null) }}>
                <table style={{ ...styles.table, ...(compact ? { fontSize: 8.6 } : null) }}>
                  <thead>
                    <tr>
                      <th style={styles.th}>n</th>
                      <th style={styles.th}>f / Hz</th>
                      <th style={styles.th}>λ / m</th>
                      <th style={styles.th}>f·λ /(m/s)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.length === 0 && (
                      <tr>
                        <td colSpan={4} style={styles.tdEmpty}>
                          调到 n·f₁ 后点「▶ 开始驱动」，或点「📶 自动扫频」→ 自动记录 n、f、λ、f·λ
                        </td>
                      </tr>
                    )}
                    {rows.map(r => {
                      const hot = hh.res && hh.n === r.n
                      return (
                        <tr key={r.key}>
                          <td style={{ ...styles.td, fontWeight: 800, color: hot ? '#C62828' : '#37474F' }}>{r.n}</td>
                          <td style={{ ...styles.td, color: hot ? '#C62828' : '#1565C0', fontWeight: 700 }}>{r.f.toFixed(2)}</td>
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
                <b style={{ color: '#2E7D32' }}>结论：</b>f = n·v/(2L) = n·f₁（n = 1,2,3…）时出现稳定驻波，λ = 2L/n，f·λ = v = √(T/μ) = {v.toFixed(1)} m/s 保持不变；相邻波节间距 = λ/2，波节不动、波腹振幅最大。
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