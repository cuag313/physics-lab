/**
 * bernoulliRig.js — 流体压强与流速关系（伯努利原理）共享写实画法（Tab1 / Tab2 共用）
 *
 * 设计坐标 720×480，原点居中。三套子台（口径见 bernoulliModel.js）：
 *   A pipe  变截面管道（水流）  PPC = 4.0 px/cm：高位水箱 H = 55 cm（水面 y = −124）、
 *           粗段 Ø40 mm（半高 8 px，壁 3 mm≈1.4 px）、细段 Ø30/20/16 mm、
 *           两根竖直测压管（内径 10 mm、外径 14 mm）、刻度尺 0–55 cm、右端出水口 + 烧杯
 *   B wing  机翼升力（风洞/电风扇）PPC = 5.0 px/cm：机翼弦长 10 cm = 50 px、展向 3D 拉伸 25 cm、
 *           托盘测力计（读数 N = G − F）、风速计（0.0–12.0 m/s）、上红下蓝流线
 *   C paper 吹纸实验（气体射流）PPC = 6.0 px/cm：纸条 10×20 cm = 60×120 px、初始间距 4 cm = 24 px、
 *           铁架台（横杆）+ NB 同款斜二测白纸（上端卷成圆筒挂在横杆上，吹气时向中间弯曲靠拢）
 *           + 吹气嘴（接小气泵）、U 形微压计（液柱差放大 4× 显示，仅示意）
 *
 * 所有读数来自模型函数实参（st），本文件只负责画；小位移/小液柱差有放大的地方都在标注里写明。
 */
import { txt, rr, card, tagC } from './densityRig'
import {
  PIPE_D1_MM, PIPE_HEAD_CM,
  WING_WEIGHT_N,
  formatSpeed, formatRatioNum, formatHeadCm, formatPa, formatForceN, formatMmWater, formatCl, formatKpa1, formatQ,
} from './bernoulliModel'

const FONT = 'system-ui, "PingFang SC", "Microsoft YaHei", sans-serif'
const MONO = 'Consolas, "Courier New", monospace'

/* 配色 */
const C_BLUE = '#1565C0'
const GLASS_EDGE = 'rgba(94,136,162,0.92)'
const WATER_MID = '#6FBBE8'
const WATER_LO = '#3E93CC'

export const READ_CARD = { y: -232, h: 56 }

/* ================================================================== */
/* 通用背景：墙面 + 木桌面 / 实验台                                       */
/* ================================================================== */
function drawLabWall(ctx, benchY = 182, W = 720, H = 480) {
  const g = ctx.createLinearGradient(0, -H / 2, 0, benchY)
  g.addColorStop(0, '#EDF4FA')
  g.addColorStop(1, '#F8FBFD')
  ctx.save()
  ctx.fillStyle = g
  ctx.fillRect(-W / 2, -H / 2, W, benchY + H / 2)
  // 墙面极淡的竖向分格
  ctx.strokeStyle = 'rgba(180,200,214,0.18)'
  ctx.lineWidth = 1
  for (let x = -300; x <= 300; x += 120) {
    ctx.beginPath()
    ctx.moveTo(x, -H / 2)
    ctx.lineTo(x, benchY)
    ctx.stroke()
  }
  ctx.restore()
}

function drawBench(ctx, benchY = 182, H = 480) {
  ctx.save()
  const tg = ctx.createLinearGradient(0, benchY, 0, benchY + 10)
  tg.addColorStop(0, '#E6C591')
  tg.addColorStop(0.5, '#D2A870')
  tg.addColorStop(1, '#B98B52')
  ctx.fillStyle = tg
  ctx.fillRect(-360, benchY, 720, 10)
  ctx.fillStyle = 'rgba(255,255,255,0.32)'
  ctx.fillRect(-360, benchY, 720, 1.8)
  const fg = ctx.createLinearGradient(0, benchY + 10, 0, H / 2)
  fg.addColorStop(0, '#AD7F49')
  fg.addColorStop(0.5, '#9A6D3A')
  fg.addColorStop(1, '#805A2B')
  ctx.fillStyle = fg
  ctx.fillRect(-360, benchY + 10, 720, H / 2 - benchY - 10)
  ctx.strokeStyle = 'rgba(80,50,18,0.16)'
  ctx.lineWidth = 1
  for (let i = 0; i < 3; i += 1) {
    const y = benchY + 22 + i * 16
    ctx.beginPath()
    ctx.moveTo(-360, y)
    ctx.bezierCurveTo(-120, y + 2, 120, y - 2, 360, y + 1)
    ctx.stroke()
  }
  ctx.restore()
}

/* 地面/台面柔和投影 */
function softShadow(ctx, cx, cy, rx, ry, a = 0.14) {
  ctx.save()
  ctx.fillStyle = `rgba(50,66,80,${a})`
  ctx.beginPath()
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/* 通用：顶部读数卡（Tab2 组件调用同源布局） */
export function drawReadCards(ctx, cards, compact = false) {
  const w = compact ? 150 : 163
  const gap = compact ? 8 : 9
  const h = READ_CARD.h
  const y = READ_CARD.y
  const x0 = compact ? -288 : -(w * 4 + gap * 3) / 2
  cards.forEach((c, i) => {
    const x = x0 + i * (w + gap)
    const lit = !!c.lit
    card(ctx, x, y, w, h, { r: 11, fill: 'rgba(255,255,255,0.97)', stroke: lit ? '#C8D6E5' : '#E3EAF2', lw: 1.3 })
    txt(ctx, c.label, x + w / 2, y + 13.5, { color: '#78909C', fs: 8.8, weight: 800, align: 'center' })
    txt(ctx, c.value, x + w / 2, y + 32.5, {
      color: c.active ? c.color : '#B0BEC5', fs: compact ? 15 : 17, weight: 900, align: 'center', font: MONO,
    })
    txt(ctx, c.sub || '', x + w / 2, y + 48, { color: '#90A4AE', fs: 7.2, weight: 700, align: 'center' })
  })
}

/* 通用：装配提示条（Tab2 装配阶段） */
export function drawBuildBanner(ctx, title, sub, compact = false) {
  const bx0 = compact ? -288 : -344
  const bw = compact ? 632 : 688
  card(ctx, bx0, -230, bw, 54, { r: 12 })
  txt(ctx, title, bx0 + 16, -210, { color: '#263238', fs: 14.6, weight: 800 })
  if (sub) txt(ctx, sub, bx0 + 16, -191, { color: '#E65100', fs: 10.6, weight: 700 })
}

/* 通用：闪烁的「下一件」虚线框（画布内可点） */
export function drawNextGhost(ctx, box, clock, idx = 0) {
  ctx.save()
  const pulse = 0.55 + 0.45 * Math.sin(clock * 4 + idx)
  ctx.setLineDash([8, 5])
  ctx.lineDashOffset = -clock * 16
  rr(ctx, box.x, box.y, box.w, box.h, 10)
  ctx.fillStyle = `rgba(255,152,0,${0.07 + 0.06 * pulse})`
  ctx.fill()
  ctx.strokeStyle = `rgba(230,81,0,${0.6 + 0.35 * pulse})`
  ctx.lineWidth = 2.4
  ctx.stroke()
  ctx.setLineDash([])
  ctx.font = `800 12px ${FONT}`
  const tw = Math.max(64, ctx.measureText(box.txt).width + 20)
  const tx = box.x + box.w / 2 - tw / 2
  const ty = box.y + box.h / 2 - 11
  rr(ctx, tx, ty, tw, 22, 11)
  ctx.fillStyle = 'rgba(255,243,224,0.96)'
  ctx.fill()
  ctx.strokeStyle = '#FB8C00'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.fillStyle = '#E65100'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(box.txt, box.x + box.w / 2, box.y + box.h / 2 + 0.5)
  ctx.restore()
}

/* ================================================================== */
/* A 变截面管道（水流）                                                  */
/* ================================================================== */
export const PIPE_PPC = 4.0
export const PIPE_CY = 96
export const PIPE_BENCH_Y = 182
export const PIPE_H_PX = PIPE_HEAD_CM * PIPE_PPC // 220
export const PIPE_WATER_Y = PIPE_CY - PIPE_H_PX // −124
export const PIPE_TANK = { x0: -352, x1: -296, top: -152, bot: 180 }
export const PIPE_R_WIDE_IN = (PIPE_D1_MM / 20) * PIPE_PPC // 8 px
export const PIPE_WALL = 1.4 // 3 mm
export const PIPE_R_WIDE_OUT = PIPE_R_WIDE_IN + PIPE_WALL // 9.4
export const PIPE_X0 = -302
export const PIPE_X1 = 330
export const PIPE_CONE0 = -56
export const PIPE_NARROW0 = -26
export const PIPE_NARROW1 = 26
export const PIPE_CONE1 = 56
export const PIPE_TUBE_A_X = -132
export const PIPE_TUBE_B_X = 0
export const PIPE_TUBE_TOP = -140
export const PIPE_TUBE_IN_HALF = 2.0 // 内径 10 mm
export const PIPE_TUBE_OUT_HALF = 2.8 // 外径 14 mm
export const PIPE_RULER = { x: -190, w: 20 }
export const PIPE_BEAKER = { x0: 288, x1: 346, top: 122, bot: 182, waterY: 148 }
export const PIPE_OUT_X = 322
export const PIPE_SUPPORTS = [-266, 256]

export const PIPE_ORDER = ['tank', 'pipe', 'tubes', 'ruler']
export const PIPE_PART_INFO = {
  tank: { name: '高位水箱', tip: '水面高出管中心线 55 cm，总水头 H 恒定' },
  pipe: { name: '变截面管道', tip: '粗段 Ø40 mm + 可换细段 Ø30 / Ø20 / Ø16 mm' },
  tubes: { name: '两根测压管', tip: '竖直玻璃管：液柱越高，该处压强越大（h = p/ρg）' },
  ruler: { name: '刻度尺', tip: '0–55 cm：读两根测压管的液柱高度 h₁、h₂' },
}
export const PIPE_GHOSTS = {
  tank: { x: -360, y: -156, w: 74, h: 342, txt: '高位水箱' },
  pipe: { x: -276, y: 64, w: 356, h: 62, txt: '变截面管道' },
  tubes: { x: -152, y: -142, w: 166, h: 240, txt: '两根测压管' },
  ruler: { x: -244, y: -130, w: 84, h: 238, txt: '刻度尺' },
}

function pipeHalfNarrow(d2Mm) {
  return (d2Mm / 20) * PIPE_PPC // Ø20 → 4 px，Ø30 → 6，Ø16 → 3.2
}

function pipeContour(ctx, halfWide, halfNarrow) {
  ctx.beginPath()
  ctx.moveTo(PIPE_X0, PIPE_CY - halfWide)
  ctx.lineTo(PIPE_CONE0, PIPE_CY - halfWide)
  ctx.bezierCurveTo(PIPE_CONE0 + 13, PIPE_CY - halfWide, PIPE_NARROW0 - 13, PIPE_CY - halfNarrow, PIPE_NARROW0, PIPE_CY - halfNarrow)
  ctx.lineTo(PIPE_NARROW1, PIPE_CY - halfNarrow)
  ctx.bezierCurveTo(PIPE_NARROW1 + 13, PIPE_CY - halfNarrow, PIPE_CONE1 - 13, PIPE_CY - halfWide, PIPE_CONE1, PIPE_CY - halfWide)
  ctx.lineTo(PIPE_X1, PIPE_CY - halfWide)
  ctx.lineTo(PIPE_X1, PIPE_CY + halfWide)
  ctx.lineTo(PIPE_CONE1, PIPE_CY + halfWide)
  ctx.bezierCurveTo(PIPE_CONE1 - 13, PIPE_CY + halfWide, PIPE_NARROW1 + 13, PIPE_CY + halfNarrow, PIPE_NARROW1, PIPE_CY + halfNarrow)
  ctx.lineTo(PIPE_NARROW0, PIPE_CY + halfNarrow)
  ctx.bezierCurveTo(PIPE_NARROW0 - 13, PIPE_CY + halfNarrow, PIPE_CONE0 + 13, PIPE_CY + halfWide, PIPE_CONE0, PIPE_CY + halfWide)
  ctx.lineTo(PIPE_X0, PIPE_CY + halfWide)
  ctx.closePath()
}

function drawPipeTank(ctx) {
  const { x0, x1, top, bot } = PIPE_TANK
  const w = x1 - x0
  // 玻璃背板
  rr(ctx, x0, top, w, bot - top, 5)
  const gb = ctx.createLinearGradient(x0, 0, x1, 0)
  gb.addColorStop(0, 'rgba(208,230,244,0.62)')
  gb.addColorStop(0.45, 'rgba(240,248,252,0.4)')
  gb.addColorStop(1, 'rgba(196,224,240,0.62)')
  ctx.fillStyle = gb
  ctx.fill()
  // 水
  const ix0 = x0 + 3.5
  const ix1 = x1 - 3.5
  const iy0 = PIPE_WATER_Y
  const iy1 = bot - 3
  const gw = ctx.createLinearGradient(0, iy0, 0, iy1)
  gw.addColorStop(0, 'rgba(160,212,240,0.93)')
  gw.addColorStop(0.45, 'rgba(104,181,227,0.94)')
  gw.addColorStop(1, 'rgba(58,140,196,0.96)')
  ctx.fillStyle = gw
  ctx.fillRect(ix0, iy0, ix1 - ix0, iy1 - iy0)
  // 水面椭圆 + 高光
  ctx.fillStyle = 'rgba(226,244,253,0.96)'
  ctx.beginPath()
  ctx.ellipse((ix0 + ix1) / 2, iy0, (ix1 - ix0) / 2, 3, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.ellipse((ix0 + ix1) / 2, iy0, (ix1 - ix0) / 2 - 1, 2.4, 0, Math.PI * 1.05, Math.PI * 1.95)
  ctx.stroke()
  // 前玻璃反光
  ctx.fillStyle = 'rgba(255,255,255,0.3)'
  rr(ctx, x0 + 7, top + 7, 4, bot - top - 16, 2)
  ctx.fill()
  // 边框
  rr(ctx, x0, top, w, bot - top, 5)
  ctx.strokeStyle = GLASS_EDGE
  ctx.lineWidth = 1.5
  ctx.stroke()
  // 顶沿高光
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(x0 + 5, top + 1.6)
  ctx.lineTo(x1 - 5, top + 1.6)
  ctx.stroke()
}

/* 测压管：玻璃外壁 + 水柱 + 弯月面 */
function drawManometerTube(ctx, x, rInPipe, topY, hCm, hl = false) {
  const baseY = PIPE_CY - rInPipe // 管内水流与测压管相接处（管中心线以上内壁顶）
  const botY = baseY + 2.2
  // 玻璃外壁
  rr(ctx, x - PIPE_TUBE_OUT_HALF, topY, PIPE_TUBE_OUT_HALF * 2, botY - topY, PIPE_TUBE_OUT_HALF)
  ctx.fillStyle = 'rgba(232,244,251,0.66)'
  ctx.fill()
  ctx.strokeStyle = GLASS_EDGE
  ctx.lineWidth = hl ? 1.7 : 1.0
  ctx.stroke()
  // 水柱
  const yS = Math.max(topY + 1.4, Math.min(botY, PIPE_CY - hCm * PIPE_PPC))
  ctx.save()
  rr(ctx, x - PIPE_TUBE_IN_HALF, topY + 1.4, PIPE_TUBE_IN_HALF * 2, botY - topY - 2.8, PIPE_TUBE_IN_HALF)
  ctx.clip()
  const gw = ctx.createLinearGradient(x - PIPE_TUBE_IN_HALF, 0, x + PIPE_TUBE_IN_HALF, 0)
  gw.addColorStop(0, '#4A9DD3')
  gw.addColorStop(0.45, '#8AC9EE')
  gw.addColorStop(1, '#3F8FC8')
  ctx.fillStyle = gw
  ctx.fillRect(x - PIPE_TUBE_IN_HALF, yS, PIPE_TUBE_IN_HALF * 2, botY - yS)
  // 弯月面
  ctx.fillStyle = 'rgba(214,238,250,0.96)'
  ctx.beginPath()
  ctx.ellipse(x, yS, PIPE_TUBE_IN_HALF, 1.25, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  // 管顶玻璃口
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'
  ctx.lineWidth = 0.9
  ctx.beginPath()
  ctx.moveTo(x - PIPE_TUBE_OUT_HALF + 1, topY + 2.5)
  ctx.lineTo(x - PIPE_TUBE_OUT_HALF + 1, botY - 6)
  ctx.stroke()
  // 与主管连接的橡胶套环
  rr(ctx, x - 4.2, baseY - 3.4, 8.4, 5.6, 1.6)
  ctx.fillStyle = '#9FB6C6'
  ctx.fill()
  ctx.strokeStyle = '#67808F'
  ctx.lineWidth = 0.8
  ctx.stroke()
}

function drawPipeRuler(ctx) {
  const { x, w } = PIPE_RULER
  const bottom = PIPE_CY
  const top = PIPE_CY - PIPE_H_PX
  const g = ctx.createLinearGradient(x, 0, x + w, 0)
  g.addColorStop(0, '#FFFEF6')
  g.addColorStop(1, '#F1EAD6')
  rr(ctx, x, top, w, bottom - top, 2.5)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#B7A582'
  ctx.lineWidth = 1
  ctx.stroke()
  for (let cm = 0; cm <= PIPE_HEAD_CM; cm += 1) {
    const y = bottom - cm * PIPE_PPC
    const major = cm % 5 === 0
    ctx.beginPath()
    ctx.moveTo(x + w, y)
    ctx.lineTo(x + w - (major ? 8 : 4), y)
    ctx.strokeStyle = '#4E6070'
    ctx.lineWidth = major ? 1.1 : 0.7
    ctx.stroke()
    if (cm % 10 === 0) txt(ctx, String(cm), x + 2.6, y + 0.2, { color: '#37474F', fs: 6.4, weight: 800 })
  }
  txt(ctx, 'cm', x + w / 2, top - 6, { color: '#78909C', fs: 6.4, weight: 800, align: 'center' })
}

function drawPipeBeaker(ctx, t, flowing) {
  const { x0, x1, top, bot, waterY } = PIPE_BEAKER
  softShadow(ctx, (x0 + x1) / 2, bot + 2, 34, 4, 0.14)
  // 玻璃
  rr(ctx, x0, top, x1 - x0, bot - top, 4)
  ctx.fillStyle = 'rgba(230,244,251,0.42)'
  ctx.fill()
  // 水
  const gw = ctx.createLinearGradient(0, waterY, 0, bot)
  gw.addColorStop(0, 'rgba(150,208,240,0.88)')
  gw.addColorStop(1, 'rgba(70,156,212,0.92)')
  ctx.fillStyle = gw
  ctx.fillRect(x0 + 2.6, waterY, x1 - x0 - 5.2, bot - waterY - 2.6)
  ctx.fillStyle = 'rgba(230,246,254,0.95)'
  ctx.beginPath()
  ctx.ellipse((x0 + x1) / 2, waterY, (x1 - x0) / 2 - 2.6, 2.4, 0, 0, Math.PI * 2)
  ctx.fill()
  // 刻线
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'
  ctx.lineWidth = 0.9
  for (let i = 0; i < 4; i += 1) {
    const y = bot - 8 - i * 12
    ctx.beginPath()
    ctx.moveTo(x0 + 3, y)
    ctx.lineTo(x0 + (i % 2 === 0 ? 13 : 9), y)
    ctx.stroke()
  }
  rr(ctx, x0, top, x1 - x0, bot - top, 4)
  ctx.strokeStyle = GLASS_EDGE
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.fillStyle = 'rgba(255,255,255,0.35)'
  rr(ctx, x0 + 5, top + 5, 3, bot - top - 12, 1.5)
  ctx.fill()
  // 落水
  if (flowing) {
    ctx.save()
    const wob = Math.sin(t * 9) * 1.6
    ctx.beginPath()
    ctx.moveTo(PIPE_OUT_X - 2.6, 122)
    ctx.bezierCurveTo(PIPE_OUT_X - 4 + wob, 134, PIPE_OUT_X - 5 - wob, 142, PIPE_OUT_X - 4, waterY + 1)
    ctx.lineTo(PIPE_OUT_X + 3, waterY + 1)
    ctx.bezierCurveTo(PIPE_OUT_X + 2 - wob, 142, PIPE_OUT_X + 3 + wob, 134, PIPE_OUT_X + 2.4, 122)
    ctx.closePath()
    ctx.fillStyle = 'rgba(124,192,236,0.8)'
    ctx.fill()
    // 水面涟漪
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.ellipse(PIPE_OUT_X, waterY + 0.5, 6 + 1.6 * Math.sin(t * 8), 1.4, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }
}

function drawPipeFlow(ctx, st, t, alpha, grow) {
  if (alpha <= 0.01) return
  const rInN = pipeHalfNarrow(st.d2Mm)
  const SPEED_K = 92 // px/s per (m/s)
  const K = 10.4
  const regions = [
    { x0: PIPE_X0 + 10, x1: PIPE_CONE0, v: st.v1, r: PIPE_R_WIDE_IN },
    { x0: PIPE_NARROW0 + 1, x1: PIPE_NARROW1 - 1, v: st.v2, r: rInN },
    { x0: PIPE_CONE1, x1: PIPE_X1 - 8, v: st.v1, r: PIPE_R_WIDE_IN },
  ]
  ctx.save()
  pipeContour(ctx, PIPE_R_WIDE_IN, rInN)
  ctx.clip()
  ctx.fillStyle = `rgba(255,255,255,${0.62 * alpha})`
  for (const reg of regions) {
    const len = reg.x1 - reg.x0
    const sp = Math.max(4.6, K / Math.max(0.05, reg.v))
    const n = Math.ceil(len / sp)
    for (const row of [-0.36, 0.36]) {
      const y = PIPE_CY + row * reg.r * 2
      for (let i = 0; i < n; i += 1) {
        const x = reg.x0 + ((i * sp + t * SPEED_K * reg.v) % len)
        const dashL = Math.min(6, Math.max(3.2, sp * 0.55))
        rr(ctx, Math.min(x, reg.x1 - dashL), y - 1.05, dashL, 2.1, 1.05)
        ctx.fill()
      }
    }
  }
  // 主流线（细亮线）随 grow 出现
  ctx.strokeStyle = `rgba(255,255,255,${0.28 * alpha})`
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(PIPE_X0 + 4, PIPE_CY)
  ctx.lineTo(PIPE_X1 - 4, PIPE_CY)
  ctx.stroke()
  void grow
  ctx.restore()
}

/**
 * A 变截面管道整场
 * st: pipeState()；o: { parts, flow (0..1 水流开关/动画), grow (0..1 液柱从 H 降到 h 的进度),
 *                      t (秒，粒子相位), showLabels, showFoot }
 */
export function drawPipeScene(ctx, st, o = {}) {
  const { parts = { tank: true, pipe: true, tubes: true, ruler: true }, flow = 1, grow = 1, t = 0, showLabels = true, showFoot = true } = o
  const idle = !(flow > 0.001)
  const rInN = pipeHalfNarrow(st.d2Mm)
  const rOutN = rInN + PIPE_WALL
  const h1 = idle ? PIPE_HEAD_CM : PIPE_HEAD_CM + (st.h1Cm - PIPE_HEAD_CM) * grow
  const h2 = idle ? PIPE_HEAD_CM : PIPE_HEAD_CM + (st.h2Cm - PIPE_HEAD_CM) * grow

  drawLabWall(ctx, PIPE_BENCH_Y)
  drawBench(ctx, PIPE_BENCH_Y)

  // —— 支架（始终在，属于实验台）——
  for (const sx of PIPE_SUPPORTS) {
    const g = ctx.createLinearGradient(sx - 5, 0, sx + 5, 0)
    g.addColorStop(0, '#DCEAF3')
    g.addColorStop(0.5, '#F6FBFD')
    g.addColorStop(1, '#C4D9E6')
    rr(ctx, sx - 5, PIPE_CY + PIPE_R_WIDE_OUT - 1, 10, PIPE_BENCH_Y - (PIPE_CY + PIPE_R_WIDE_OUT) + 1, 2)
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = 'rgba(120,150,170,0.55)'
    ctx.lineWidth = 0.9
    ctx.stroke()
  }
  // 烧杯（接出水）
  drawPipeBeaker(ctx, t, parts.pipe && !idle && flow > 0.05)

  if (parts.tank) drawPipeTank(ctx)

  if (parts.pipe) {
    // 外壁
    pipeContour(ctx, PIPE_R_WIDE_OUT, rOutN)
    ctx.fillStyle = 'rgba(222,240,250,0.6)'
    ctx.fill()
    // 内腔水
    ctx.save()
    pipeContour(ctx, PIPE_R_WIDE_IN, rInN)
    ctx.clip()
    const gw = ctx.createLinearGradient(0, PIPE_CY - PIPE_R_WIDE_IN, 0, PIPE_CY + PIPE_R_WIDE_IN)
    gw.addColorStop(0, '#B4DDF4')
    gw.addColorStop(0.35, WATER_MID)
    gw.addColorStop(1, WATER_LO)
    ctx.fillStyle = gw
    ctx.fillRect(PIPE_X0, PIPE_CY - 12, PIPE_X1 - PIPE_X0, 24)
    // 顶部玻璃高光
    ctx.fillStyle = 'rgba(255,255,255,0.4)'
    ctx.fillRect(PIPE_X0, PIPE_CY - PIPE_R_WIDE_IN + 1.1, PIPE_X1 - PIPE_X0, 1.3)
    ctx.restore()
    // 粒子
    drawPipeFlow(ctx, st, t, flow, grow)
    // 玻璃外轮廓
    pipeContour(ctx, PIPE_R_WIDE_OUT, rOutN)
    ctx.strokeStyle = GLASS_EDGE
    ctx.lineWidth = 1.35
    ctx.stroke()
    // 内壁细线
    pipeContour(ctx, PIPE_R_WIDE_IN, rInN)
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'
    ctx.lineWidth = 0.8
    ctx.stroke()

    // 右端出水弯头（向下）
    ctx.save()
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    const elbow = () => {
      ctx.beginPath()
      ctx.moveTo(PIPE_X1 - 16, PIPE_CY)
      ctx.lineTo(PIPE_OUT_X, PIPE_CY)
      ctx.quadraticCurveTo(PIPE_OUT_X + 9, PIPE_CY, PIPE_OUT_X + 9, PIPE_CY + 9)
      ctx.lineTo(PIPE_OUT_X + 9, 121)
    }
    elbow()
    ctx.strokeStyle = '#CFE4F1'
    ctx.lineWidth = PIPE_R_WIDE_OUT * 2
    ctx.stroke()
    elbow()
    ctx.strokeStyle = '#5FAADB'
    ctx.lineWidth = PIPE_R_WIDE_IN * 2
    ctx.stroke()
    elbow()
    ctx.strokeStyle = 'rgba(94,136,162,0.9)'
    ctx.lineWidth = 1.2
    ctx.stroke()
    // 重新给内腔一条中心高光
    ctx.beginPath()
    ctx.moveTo(PIPE_X1 - 30, PIPE_CY - 4.2)
    ctx.lineTo(PIPE_X1 - 6, PIPE_CY - 4.2)
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'
    ctx.lineWidth = 1.2
    ctx.stroke()
    ctx.restore()
    // 水箱前玻璃（盖住管道插入处，透明可见）
    if (parts.tank) {
      const { x0, x1, top, bot } = PIPE_TANK
      rr(ctx, x0, top, x1 - x0, bot - top, 5)
      ctx.fillStyle = 'rgba(226,243,252,0.16)'
      ctx.fill()
      ctx.strokeStyle = GLASS_EDGE
      ctx.lineWidth = 1.5
      ctx.stroke()
    }
  }

  if (parts.tubes && parts.pipe) {
    drawManometerTube(ctx, PIPE_TUBE_A_X, PIPE_R_WIDE_IN, PIPE_TUBE_TOP, h1, true)
    drawManometerTube(ctx, PIPE_TUBE_B_X, rInN, PIPE_TUBE_TOP, h2, true)
  }
  if (parts.ruler) drawPipeRuler(ctx)

  /* ---------- 标注 ---------- */
  if (showLabels) {
    // 水箱标签
    tagC(ctx, -250, -164, `高位水箱 · H = ${PIPE_HEAD_CM.toFixed(0)} cm`, {
      bg: 'rgba(236,247,253,0.97)', stroke: '#8FBAD4', color: '#0D4B6E', fs: 8.6, h: 18, padX: 9,
    })
    if (parts.tubes && parts.pipe) {
      tagC(ctx, PIPE_TUBE_A_X, -152, `h₁ = ${formatHeadCm(h1)}`, {
        bg: 'rgba(255,255,255,0.97)', stroke: '#8FBAD4', color: '#0D4B6E', fs: 9.2, h: 19, padX: 9,
      })
      tagC(ctx, PIPE_TUBE_B_X, -152, `h₂ = ${formatHeadCm(h2)}`, {
        bg: idle ? 'rgba(255,255,255,0.97)' : 'rgba(255,243,224,0.98)',
        stroke: idle ? '#8FBAD4' : '#F0A858', color: idle ? '#0D4B6E' : '#A84300', fs: 9.2, h: 19, padX: 9,
      })
    }
    if (parts.pipe) {
      const v1t = idle ? '0（静止）' : formatSpeed(st.v1)
      const v2t = idle ? '0（静止）' : formatSpeed(st.v2)
      tagC(ctx, -148, 140, `粗段 Ø${PIPE_D1_MM} mm · A₁ ${st.a1Cm2.toFixed(2)} cm² · v₁ ${v1t}`, {
        bg: 'rgba(255,255,255,0.95)', stroke: '#BFD3E0', color: '#1B4F6E', fs: 8.5, h: 19, padX: 9,
      })
      tagC(ctx, 98, 140, `细段 Ø${st.d2Mm} mm · A₂ ${st.a2Cm2.toFixed(2)} cm² · v₂ ${v2t}`, {
        bg: 'rgba(255,255,255,0.95)', stroke: '#F0C08A', color: '#A84300', fs: 8.5, h: 19, padX: 9,
      })
      // 动能/压强提示（细段上方的小箭头）
      if (!idle) {
        const k = grow
        ctx.save()
        ctx.globalAlpha = k
        // 细段：向下的「p 小」标记；粗段：向下的「p 大」标记
        ctx.strokeStyle = C_BLUE
        ctx.lineWidth = 2.2
        ctx.beginPath()
        ctx.moveTo(PIPE_TUBE_B_X, 62)
        ctx.lineTo(PIPE_TUBE_B_X, 44)
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(PIPE_TUBE_B_X - 5, 50)
        ctx.lineTo(PIPE_TUBE_B_X, 43)
        ctx.lineTo(PIPE_TUBE_B_X + 5, 50)
        ctx.stroke()
        ctx.restore()
      }
    }
    if (showFoot) {
      const foot = idle
        ? `静止（无水流动）：两管液柱都与水箱水面齐平 h₁ = h₂ = H = ${PIPE_HEAD_CM.toFixed(0)} cm`
        : `A₁v₁ = A₂v₂ → v₂ = ${formatRatioNum(st.k)} v₁；Δp = p₁ − p₂ = ½ρ(v₂² − v₁²) = ${formatPa(st.deltaPPa)}；Q = ${formatQ(st.qLps)}`
      tagC(ctx, 0, 214, foot, {
        bg: 'rgba(255,255,255,0.95)', stroke: '#D5E2EB', color: '#37474F', fs: 8.6, h: 21, padX: 12,
      })
    }
  }
}

/* ================================================================== */
/* B 机翼升力（电风扇 + 机翼模型 + 托盘测力计 + 风速计）                    */
/* ================================================================== */
export const WING_PPC = 5.0
export const WING_BENCH_Y = 182
export const WING_FAN = { x: -238, y: 60, r: 62 }
export const WING_PIVOT = { x: 6, y: 30 }
export const WING_SCALE = { trayX0: -74, trayX1: 98, trayY: 138, bodyX0: -62, bodyX1: 86, bodyY0: 150, bodyY1: 182, lcd: { x: 4, y: 157, w: 74, h: 21 } }
export const WING_ANEMO = { x: 286, headX0: 270, headX1: 302, headY0: 60, headY1: 102, rotorY: 42, baseX0: 266, baseX1: 306, baseY: 182 }
export const WING_HUB_LOCAL = 12.5 // 弦长 50 px 的 1/4

export const WING_ORDER = ['fan', 'scale', 'wing', 'anemo']
export const WING_PART_INFO = {
  fan: { name: '电风扇', tip: '风速 v∞ 0–12 m/s 可调，正对机翼水平吹风' },
  scale: { name: '托盘测力计', tip: '读出机翼对托盘的压力 N（静止时 = 重力 G = 2.50 N）' },
  wing: { name: '机翼模型', tip: '翼展 25 cm × 弦长 10 cm，S = 0.025 m²；可切换上凸下平 / 对称翼' },
  anemo: { name: '风速计', tip: '读出机翼前方的风速 v∞（m/s）' },
}
export const WING_GHOSTS = {
  fan: { x: -308, y: -8, w: 140, h: 196, txt: '电风扇' },
  scale: { x: -80, y: 130, w: 184, h: 58, txt: '托盘测力计' },
  wing: { x: -28, y: -6, w: 84, h: 66, txt: '机翼模型' },
  anemo: { x: 254, y: 24, w: 64, h: 162, txt: '风速计' },
}

function drawFan(ctx, spin) {
  const { x, y, r } = WING_FAN
  softShadow(ctx, x, 183, 46, 4.5, 0.16)
  // 底座
  const gb = ctx.createLinearGradient(0, 174, 0, 186)
  gb.addColorStop(0, '#E5EAEE')
  gb.addColorStop(0.5, '#B7C3CB')
  gb.addColorStop(1, '#8494A0')
  rr(ctx, x - 46, 174, 92, 10, 4.5)
  ctx.fillStyle = gb
  ctx.fill()
  ctx.strokeStyle = '#66757F'
  ctx.lineWidth = 1
  ctx.stroke()
  // 立柱
  const gc = ctx.createLinearGradient(x - 7, 0, x + 7, 0)
  gc.addColorStop(0, '#DCE3E8')
  gc.addColorStop(0.5, '#F2F5F7')
  gc.addColorStop(1, '#A8B6C0')
  rr(ctx, x - 6.5, y + r - 12, 13, 174 - (y + r - 12), 4)
  ctx.fillStyle = gc
  ctx.fill()
  ctx.strokeStyle = '#6D7D88'
  ctx.lineWidth = 1
  ctx.stroke()
  // 后挡盘
  ctx.beginPath()
  ctx.arc(x, y, r - 5, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(222,235,244,0.6)'
  ctx.fill()
  // 扇叶（4 片）
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(spin)
  for (let i = 0; i < 4; i += 1) {
    ctx.save()
    ctx.rotate((i * Math.PI) / 2)
    ctx.beginPath()
    ctx.moveTo(8, -4.5)
    ctx.bezierCurveTo(22, -40, 52, -34, 55, -11)
    ctx.bezierCurveTo(53, -2, 26, -1, 8, 2.4)
    ctx.closePath()
    const bg = ctx.createLinearGradient(10, 0, 56, 0)
    bg.addColorStop(0, '#E3F5FE')
    bg.addColorStop(1, '#7FD0F7')
    ctx.fillStyle = bg
    ctx.fill()
    ctx.strokeStyle = 'rgba(2,119,180,0.55)'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.restore()
  }
  ctx.restore()
  // 轮毂
  const gh = ctx.createRadialGradient(x - 3, y - 4, 1, x, y, 13)
  gh.addColorStop(0, '#F7FAFC')
  gh.addColorStop(1, '#8193A0')
  ctx.beginPath()
  ctx.arc(x, y, 12.5, 0, Math.PI * 2)
  ctx.fillStyle = gh
  ctx.fill()
  ctx.strokeStyle = '#546E7A'
  ctx.lineWidth = 1.1
  ctx.stroke()
  // 网罩：外圈 + 同心圈 + 放射丝
  ctx.strokeStyle = '#6F8594'
  ctx.lineWidth = 3.2
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(84,110,122,0.5)'
  ctx.lineWidth = 1
  for (const rr0 of [0.82, 0.55, 0.3]) {
    ctx.beginPath()
    ctx.arc(x, y, r * rr0, 0, Math.PI * 2)
    ctx.stroke()
  }
  for (let i = 0; i < 16; i += 1) {
    const a = (i * Math.PI) / 8
    ctx.beginPath()
    ctx.moveTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14)
    ctx.lineTo(x + Math.cos(a) * (r - 1), y + Math.sin(a) * (r - 1))
    ctx.stroke()
  }
}

function drawTrayScale(ctx, readingN) {
  const S = WING_SCALE
  // 托盘
  const gt = ctx.createLinearGradient(0, S.trayY, 0, S.trayY + 8)
  gt.addColorStop(0, '#F7F9FA')
  gt.addColorStop(0.45, '#CBD5DB')
  gt.addColorStop(1, '#93A1AB')
  rr(ctx, S.trayX0, S.trayY, S.trayX1 - S.trayX0, 8, 3)
  ctx.fillStyle = gt
  ctx.fill()
  ctx.strokeStyle = '#5F6E79'
  ctx.lineWidth = 1.1
  ctx.stroke()
  // 立柱连接
  rr(ctx, 2, S.trayY + 8, 9, S.bodyY0 - S.trayY - 8 + 1, 1.5)
  ctx.fillStyle = '#8D9CA7'
  ctx.fill()
  // 表体
  const gb = ctx.createLinearGradient(0, S.bodyY0, 0, S.bodyY1)
  gb.addColorStop(0, '#F0F3F5')
  gb.addColorStop(0.45, '#C6D0D6')
  gb.addColorStop(1, '#97A5AE')
  rr(ctx, S.bodyX0, S.bodyY0, S.bodyX1 - S.bodyX0, S.bodyY1 - S.bodyY0, 6)
  ctx.fillStyle = gb
  ctx.fill()
  ctx.strokeStyle = '#5C6B76'
  ctx.lineWidth = 1.25
  ctx.stroke()
  // 面板高光
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(S.bodyX0 + 8, S.bodyY0 + 2.2)
  ctx.lineTo(S.bodyX1 - 8, S.bodyY0 + 2.2)
  ctx.stroke()
  // 左侧小标签
  txt(ctx, '托盘', -40, 163, { color: '#546E7A', fs: 7.6, weight: 800, align: 'center' })
  txt(ctx, '测力计', -40, 172.5, { color: '#546E7A', fs: 7.6, weight: 800, align: 'center' })
  // LCD
  const L = S.lcd
  rr(ctx, L.x, L.y, L.w, L.h, 4)
  ctx.fillStyle = '#0E2A1E'
  ctx.fill()
  ctx.strokeStyle = '#3F5D4E'
  ctx.lineWidth = 1
  ctx.stroke()
  txt(ctx, formatForceN(readingN), L.x + L.w / 2, L.y + L.h / 2 + 0.6, { color: '#7CFFB2', fs: 13.2, weight: 900, align: 'center', font: MONO })
}

function airfoilPath(ctx, typeId) {
  ctx.beginPath()
  if (typeId === 'sym') {
    ctx.moveTo(0, 0)
    ctx.bezierCurveTo(10, -4.8, 36, -4.8, 50, 0)
    ctx.bezierCurveTo(36, 4.8, 10, 4.8, 0, 0)
    ctx.closePath()
  } else {
    ctx.moveTo(0, 0.2)
    ctx.bezierCurveTo(8, -6.8, 22, -9.8, 34, -6.0)
    ctx.bezierCurveTo(42, -3.4, 47, -0.6, 50, 0.6)
    ctx.bezierCurveTo(38, 1.9, 16, 1.5, 0, 0.2)
    ctx.closePath()
  }
}

/* 机翼：局部坐标弦长 0..50 px，前缘在左；绕 1/4 弦点（12.5 px）俯仰 */
function drawWingModel(ctx, typeId, alphaDeg, flow) {
  const p = WING_PIVOT
  const lean = Math.min(1, flow) // 升力拉起时的小幅上浮（视觉反馈，≤2 px）
  ctx.save()
  ctx.translate(p.x, p.y - 2.2 * lean)
  ctx.rotate((alphaDeg * Math.PI) / 180)
  ctx.translate(-WING_HUB_LOCAL, 0)
  // 3D 展向拉伸（后 → 前 9 层）
  const N = 9
  for (let i = 0; i < N; i += 1) {
    const f = i / N
    const ox = -14 * (1 - f)
    const oy = -11 * (1 - f)
    ctx.save()
    ctx.translate(ox, oy)
    airfoilPath(ctx, typeId)
    const sh = Math.round(148 + 44 * f)
    ctx.fillStyle = `rgb(${sh},${sh + 14},${sh + 26})`
    ctx.fill()
    ctx.restore()
  }
  // 前面
  airfoilPath(ctx, typeId)
  const g = ctx.createLinearGradient(0, -8, 0, 4)
  g.addColorStop(0, '#FFFFFF')
  g.addColorStop(0.45, '#E3EBF1')
  g.addColorStop(1, '#B4C2CE')
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#5B7285'
  ctx.lineWidth = 1.15
  ctx.stroke()
  // 上表面高光
  ctx.beginPath()
  if (typeId === 'sym') {
    ctx.moveTo(3, -1.4)
    ctx.bezierCurveTo(12, -3.8, 34, -3.8, 46, -1.2)
  } else {
    ctx.moveTo(3, -1.2)
    ctx.bezierCurveTo(9, -5.4, 22, -7.8, 33, -4.9)
    ctx.bezierCurveTo(40, -3, 45, -1.2, 47, -0.4)
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  // 前缘示意
  ctx.beginPath()
  ctx.moveTo(1, -0.4)
  ctx.lineTo(1, 0.8)
  ctx.strokeStyle = 'rgba(60,84,102,0.5)'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.restore()
}

function drawPivotRod(ctx) {
  const S = WING_SCALE
  const p = WING_PIVOT
  const gr = ctx.createLinearGradient(p.x - 2.4, 0, p.x + 2.4, 0)
  gr.addColorStop(0, '#8E9DA8')
  gr.addColorStop(0.4, '#F4F7F9')
  gr.addColorStop(1, '#7C8C98')
  rr(ctx, p.x - 2.4, p.y + 1, 4.8, S.trayY - p.y - 0.5, 2)
  ctx.fillStyle = gr
  ctx.fill()
  ctx.strokeStyle = '#5B6B77'
  ctx.lineWidth = 0.8
  ctx.stroke()
  // 黄铜转轴
  const gh = ctx.createRadialGradient(p.x - 1.5, p.y - 1.5, 0.6, p.x, p.y, 5.6)
  gh.addColorStop(0, '#FFE9B0')
  gh.addColorStop(0.6, '#E2B352')
  gh.addColorStop(1, '#9C6F1E')
  ctx.beginPath()
  ctx.arc(p.x, p.y, 5.2, 0, Math.PI * 2)
  ctx.fillStyle = gh
  ctx.fill()
  ctx.strokeStyle = '#7A5716'
  ctx.lineWidth = 1
  ctx.stroke()
}

const STREAM_ABOVE = [[16, 30], [3, 4], [-10, -22], [-23, -48]]
const STREAM_BELOW = [[45, 58], [63, 88], [81, 118]]

function drawStreamlines(ctx, flow, t, v) {
  if (flow <= 0.02) return
  const xa = -168
  const xb = 324
  const xc = 14
  const half = 120
  const gx = (x) => {
    const d = Math.abs(x - xc) / half
    if (d >= 1) return 1
    const u = d
    return u * u * (3 - 2 * u)
  }
  ctx.save()
  ctx.lineCap = 'round'
  const drawSet = (set, color, speed, lw) => {
    for (const [near, far] of set) {
      ctx.beginPath()
      for (let x = xa; x <= xb; x += 6) {
        const y = near + (far - near) * gx(x)
        if (x === xa) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.strokeStyle = color
      ctx.globalAlpha = 0.2 * flow
      ctx.lineWidth = lw
      ctx.setLineDash([])
      ctx.stroke()
      ctx.globalAlpha = 0.95 * flow
      ctx.lineWidth = lw + 0.5
      ctx.setLineDash([13, 17])
      ctx.lineDashOffset = -t * speed
      ctx.stroke()
    }
  }
  drawSet(STREAM_ABOVE, '#DD4B34', 46 + v * 11, 1.9)
  drawSet(STREAM_BELOW, '#2F7FC4', 30 + v * 6.2, 1.9)
  ctx.restore()
}

function drawAnemo(ctx, v, spin) {
  const A = WING_ANEMO
  softShadow(ctx, A.x, 183, 22, 3.4, 0.15)
  // 底座
  const gb = ctx.createLinearGradient(0, 176, 0, 184)
  gb.addColorStop(0, '#DDE5EA')
  gb.addColorStop(1, '#8497A4')
  rr(ctx, A.baseX0, 176, A.baseX1 - A.baseX0, 8, 3)
  ctx.fillStyle = gb
  ctx.fill()
  ctx.strokeStyle = '#5E7382'
  ctx.lineWidth = 1
  ctx.stroke()
  // 立杆
  const gp = ctx.createLinearGradient(A.x - 2.4, 0, A.x + 2.4, 0)
  gp.addColorStop(0, '#8697A3')
  gp.addColorStop(0.45, '#F2F5F7')
  gp.addColorStop(1, '#7E909D')
  rr(ctx, A.x - 2.4, A.headY1 - 1, 4.8, 176 - A.headY1 + 1, 2)
  ctx.fillStyle = gp
  ctx.fill()
  ctx.strokeStyle = '#5E7382'
  ctx.lineWidth = 0.8
  ctx.stroke()
  // 表头
  const gh = ctx.createLinearGradient(0, A.headY0, 0, A.headY1)
  gh.addColorStop(0, '#F5F8FA')
  gh.addColorStop(0.5, '#C9D5DD')
  gh.addColorStop(1, '#98A9B5')
  rr(ctx, A.headX0, A.headY0, A.headX1 - A.headX0, A.headY1 - A.headY0, 5)
  ctx.fillStyle = gh
  ctx.fill()
  ctx.strokeStyle = '#5B6F7E'
  ctx.lineWidth = 1.1
  ctx.stroke()
  // 小屏
  rr(ctx, A.headX0 + 4, A.headY0 + 6, 24, 15, 2.5)
  ctx.fillStyle = '#0E2A1E'
  ctx.fill()
  txt(ctx, v.toFixed(1), A.headX0 + 16, A.headY0 + 14, { color: '#7CFFB2', fs: 8.6, weight: 900, align: 'center', font: MONO })
  txt(ctx, 'm/s', A.x, A.headY0 + 30, { color: '#42586A', fs: 6.8, weight: 800, align: 'center' })
  txt(ctx, '风速计', A.x, A.headY1 - 6, { color: '#42586A', fs: 6.6, weight: 800, align: 'center' })
  // 风杯转子
  ctx.save()
  ctx.translate(A.x, A.rotorY)
  ctx.rotate(spin)
  ctx.strokeStyle = '#546E7A'
  ctx.lineWidth = 1.1
  for (let i = 0; i < 3; i += 1) {
    const a = (i * Math.PI * 2) / 3
    const cx = Math.cos(a) * 9
    const cy = Math.sin(a) * 9
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(cx, cy)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(cx, cy, 4, 0, Math.PI * 2)
    ctx.fillStyle = '#E3F2FD'
    ctx.fill()
    ctx.strokeStyle = '#2F7FC4'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.strokeStyle = '#546E7A'
    ctx.lineWidth = 1.1
  }
  ctx.restore()
  ctx.beginPath()
  ctx.arc(A.x, A.rotorY, 2.6, 0, Math.PI * 2)
  ctx.fillStyle = '#607D8B'
  ctx.fill()
}

/**
 * B 机翼升力整场
 * st: wingState()；o: { parts, flow (0..1 风开关/动画), t, spin (风扇累计转角 rad), showLabels, showFoot }
 */
export function drawWingScene(ctx, st, o = {}) {
  const { parts = { fan: true, scale: true, wing: true, anemo: true }, flow = 1, t = 0, spin = 0, showLabels = true, showFoot = true } = o
  const kF = Math.max(0, Math.min(1, flow))
  const liftNow = st.liftN * kF
  const readingN = WING_WEIGHT_N - liftNow

  drawLabWall(ctx, WING_BENCH_Y)
  drawBench(ctx, WING_BENCH_Y)

  if (parts.fan) drawFan(ctx, spin)
  // 流线在器材后面
  if (parts.fan && parts.wing) drawStreamlines(ctx, kF, t, st.v)
  if (parts.scale) drawTrayScale(ctx, readingN)
  if (parts.wing) {
    drawWingModel(ctx, st.typeId, st.alphaDeg, kF)
    if (parts.scale) drawPivotRod(ctx)
  }
  if (parts.anemo) drawAnemo(ctx, st.v, spin * 0.5)

  /* ---------- 标注 ---------- */
  if (showLabels) {
    if (parts.anemo) {
      tagC(ctx, WING_FAN.x + 6, -108, `风速 v∞ = ${formatSpeed(st.v, 1)}`, {
        bg: 'rgba(255,255,255,0.97)', stroke: '#BFD3E0', color: '#0D4B6E', fs: 9.2, h: 19, padX: 10,
      })
    }
    if (kF > 0.05 && parts.wing) {
      ctx.save()
      ctx.globalAlpha = Math.min(1, kF * 1.4)
      txt(ctx, '上方流速大 → 压强小', 196, -66, { color: '#B3321F', fs: 10.4, weight: 900, align: 'center' })
      txt(ctx, '下方流速小 → 压强大', 206, 133, { color: '#14508F', fs: 10.4, weight: 900, align: 'center' })
      ctx.restore()
    }
    // 升力箭头
    if (kF > 0.06 && liftNow > 0.004 && parts.wing) {
      const p = WING_PIVOT
      const a = (st.alphaDeg * Math.PI) / 180
      // 机翼弦中点（转到世界坐标）
      const lx = 16 - WING_HUB_LOCAL
      const wx = p.x + lx * Math.cos(a)
      const wy = p.y - 2.2 * kF + lx * Math.sin(a) - 10
      const len = (14 + 24 * Math.min(1, liftNow / 2.0)) * kF
      const y1 = wy - len
      ctx.save()
      ctx.strokeStyle = '#D32F2F'
      ctx.fillStyle = '#D32F2F'
      ctx.lineWidth = 3.4
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(wx, wy)
      ctx.lineTo(wx, y1 + 4)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(wx, y1 - 4)
      ctx.lineTo(wx - 6.4, y1 + 6)
      ctx.lineTo(wx + 6.4, y1 + 6)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
      tagC(ctx, wx + 62, y1 + 1, `F升 = ${formatForceN(liftNow)}`, {
        bg: 'rgba(255,235,238,0.97)', stroke: '#E57373', color: '#B71C1C', fs: 9.2, h: 19, padX: 9,
      })
    }
    // 示数说明（重力 − 升力）
    if (parts.scale && kF > 0.5) {
      tagC(ctx, -28, 106, `G ${formatForceN(st.weightN)} − F升 ${formatForceN(liftNow)} = ${formatForceN(readingN)}`, {
        bg: 'rgba(255,255,255,0.94)', stroke: '#CFD8DC', color: '#37474F', fs: 8.4, h: 18, padX: 9,
      })
    }
    if (showFoot) {
      const foot = kF > 0.02
        ? `理想薄翼模型：C_L = 2π·sin(α + α₀) = ${formatCl(st.cl)}（${st.typeName}）；Δp = ½ρv∞²·C_L = ${formatPa(st.deltaPPa)}；F = Δp·S（S = 0.025 m²）`
        : '电风扇未开：机翼静止在托盘上，测力计示数 = 重力 G = 2.50 N'
      tagC(ctx, 0, 214, foot, {
        bg: 'rgba(255,255,255,0.95)', stroke: '#E3D5CC', color: '#37474F', fs: 8.4, h: 21, padX: 12,
      })
    }
  }
}

/* ================================================================== */
/* C 吹纸实验（气体射流）                                                */
/* ================================================================== */
export const PAPER_PPC = 6.0
export const PAPER_BENCH_Y = 196
export const PAPER_STAND = { baseX0: -302, baseX1: -166, baseY0: 184, baseY1: 198, rodX: -238, rodW: 9, rodTop: -130, barX0: -252, barX1: -52, barY: -100, barH: 7 }
export const PAPER_GAP_CX = -150
export const PAPER_W_PX = 60
export const PAPER_H_PX = 120 // 纸高 20 cm（竖直真实长度）
export const PAPER_OBL = { wx: 34, wy: 49 } // 斜二测：纸宽 10 cm 的屏幕投影（向右下 ≈55°，NB 同款观感）
export const PAPER_TOP_Y = -98 // 卷筒后端点（左上）中心 y；前端点 = (x + wx, y + wy)
export const PAPER_BOT_Y = PAPER_TOP_Y + PAPER_H_PX // 22：后侧下角 y；前侧下角 = 22 + wy = 71
export const PAPER_GAP0_PX = 24
// 左纸后边 x = −196（前面 −162），右纸后边 x = −138（前面 −104），纸间 24 px = 4.0 cm
export const PAPER_LEFT_X = PAPER_GAP_CX - PAPER_GAP0_PX / 2 - PAPER_OBL.wx
export const PAPER_RIGHT_X = PAPER_GAP_CX + PAPER_GAP0_PX / 2
export const PAPER_CL = PAPER_LEFT_X + PAPER_OBL.wx / 2
export const PAPER_CR = PAPER_RIGHT_X + PAPER_OBL.wx / 2
export const PAPER_ROLL_R = 3.4
export const PAPER_NOZZLE = { x: -150, tipY: -116, coneTop: -136, collarTop: -148 }
export const PAPER_HOSE_Y = -157
export const PAPER_UTUBE = { xL: 190, xR: 222, top: 8, botY: 116, r: 16, baseY: 62, mag: 4 }
export const PAPER_PUMP = { x0: 276, x1: 342, y0: 122, y1: 196 }
export const PAPER_MAX_IN_PX = 10.8 // 每张纸下端最大内移（两纸下端间距 24 → 2.4 px，几乎相贴）
export const PAPER_BEND_P = 0.62 // closeFrac → 内移比例的幂指数（低风速也看得出靠拢）

export const PAPER_ORDER = ['stand', 'paperL', 'paperR', 'nozzle']
export const PAPER_PART_INFO = {
  stand: { name: '铁架台', tip: '立杆 + 横杆，把两张卷好的纸挂在横杆上' },
  paperL: { name: '左纸', tip: '10 cm × 20 cm 白纸，上端卷成圆筒挂在横杆上，自然下垂' },
  paperR: { name: '右纸', tip: '与左纸相距 4.0 cm 平行悬挂' },
  nozzle: { name: '吹气嘴', tip: '接小气泵（0–16 m/s），悬在两纸正中上方，向下吹气' },
}
export const PAPER_GHOSTS = {
  stand: { x: -306, y: -134, w: 64, h: 334, txt: '铁架台' },
  paperL: { x: -204, y: -106, w: 46, h: 182, txt: '左纸' },
  paperR: { x: -144, y: -106, w: 46, h: 182, txt: '右纸' },
  nozzle: { x: -180, y: -152, w: 60, h: 52, txt: '吹气嘴' },
}

function drawRetortStand(ctx) {
  const S = PAPER_STAND
  softShadow(ctx, (S.baseX0 + S.baseX1) / 2, S.baseY1 + 1, 70, 4.5, 0.16)
  // 底座
  const gb = ctx.createLinearGradient(0, S.baseY0, 0, S.baseY1)
  gb.addColorStop(0, '#5D6D7A')
  gb.addColorStop(0.4, '#3D4C58')
  gb.addColorStop(1, '#26323B')
  rr(ctx, S.baseX0, S.baseY0, S.baseX1 - S.baseX0, S.baseY1 - S.baseY0, 4)
  ctx.fillStyle = gb
  ctx.fill()
  ctx.strokeStyle = '#1B252C'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.fillStyle = 'rgba(255,255,255,0.18)'
  rr(ctx, S.baseX0 + 6, S.baseY0 + 2, S.baseX1 - S.baseX0 - 12, 2.2, 1.1)
  ctx.fill()
  // 竖杆
  const gr = ctx.createLinearGradient(S.rodX - S.rodW / 2, 0, S.rodX + S.rodW / 2, 0)
  gr.addColorStop(0, '#4E5E6B')
  gr.addColorStop(0.35, '#DCE4EA')
  gr.addColorStop(0.6, '#8A9AA6')
  gr.addColorStop(1, '#3E4C58')
  rr(ctx, S.rodX - S.rodW / 2, S.rodTop, S.rodW, S.baseY0 - S.rodTop, 2.5)
  ctx.fillStyle = gr
  ctx.fill()
  ctx.strokeStyle = '#26323B'
  ctx.lineWidth = 1
  ctx.stroke()
  // 十字夹（固定横杆）
  const gcl = ctx.createLinearGradient(0, S.barY - 14, 0, S.barY + 16)
  gcl.addColorStop(0, '#E1E8ED')
  gcl.addColorStop(0.5, '#98A8B4')
  gcl.addColorStop(1, '#66757F')
  rr(ctx, S.rodX - 12, S.barY - 13, 32, 28, 5)
  ctx.fillStyle = gcl
  ctx.fill()
  ctx.strokeStyle = '#3E4C58'
  ctx.lineWidth = 1.1
  ctx.stroke()
  // 旋钮
  ctx.beginPath()
  ctx.arc(S.rodX + 24, S.barY + 12, 5, 0, Math.PI * 2)
  ctx.fillStyle = '#37474F'
  ctx.fill()
  ctx.strokeStyle = '#1B252C'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(S.rodX + 24, S.barY + 12)
  ctx.lineTo(S.rodX + 27.4, S.barY + 9)
  ctx.strokeStyle = '#B0BEC5'
  ctx.stroke()
  // 横杆
  const gbar = ctx.createLinearGradient(0, S.barY - S.barH / 2, 0, S.barY + S.barH / 2)
  gbar.addColorStop(0, '#F3F6F8')
  gbar.addColorStop(0.5, '#B4C2CC')
  gbar.addColorStop(1, '#75858F')
  rr(ctx, S.barX0, S.barY - S.barH / 2, S.barX1 - S.barX0, S.barH, 3.5)
  ctx.fillStyle = gbar
  ctx.fill()
  ctx.strokeStyle = '#4B5B66'
  ctx.lineWidth = 1
  ctx.stroke()
  // 杆端封帽
  rr(ctx, S.barX1 - 4, S.barY - S.barH / 2 - 1, 6, S.barH + 2, 2)
  ctx.fillStyle = '#37474F'
  ctx.fill()
}

/* 吹纸台：NB 同款斜二测白纸 + 上端卷筒
 * cx0：纸后边（左上）的 x；dir：+1 左纸（向内 = +x）、−1 右纸（向内 = −x）
 * D：纸下端内移量（px，0 = 自然下垂）；u∈[0,1] 沿纸宽（后→前），s∈[0,1] 沿纸高（上→下） */
function paperPoint(cx0, dir, D, u, s) {
  const { wx, wy } = PAPER_OBL
  const b = D * Math.pow(s, 1.7) // 上端卷住不动，越往下越向纸间弯
  return { x: cx0 + u * wx + dir * b, y: PAPER_TOP_Y + u * wy + s * PAPER_H_PX - 0.16 * b }
}

/* 上端卷成的圆筒（纸卷在细杆上），沿纸的上边斜放；近端有圆盖 */
function drawPaperRoll(ctx, cx0) {
  const { wx, wy } = PAPER_OBL
  const x0 = cx0
  const y0 = PAPER_TOP_Y
  const x1 = cx0 + wx
  const y1 = y0 + wy
  const r = PAPER_ROLL_R
  const len = Math.hypot(wx, wy)
  const nx = -wy / len // 垂直轴向、指向左下
  const ny = wx / len
  ctx.save()
  ctx.lineCap = 'round'
  // 卷筒投在纸面上的软影
  ctx.strokeStyle = 'rgba(70,86,100,0.16)'
  ctx.lineWidth = r * 2 + 1.6
  ctx.beginPath()
  ctx.moveTo(x0 + 0.9, y0 + 2.4)
  ctx.lineTo(x1 + 0.9, y1 + 2.4)
  ctx.stroke()
  // 柱身（沿轴向的圆柱渐变：左暗 → 上高光 → 右暗）
  const g = ctx.createLinearGradient(x0 + nx * r, y0 + ny * r, x0 - nx * r, y0 - ny * r)
  g.addColorStop(0, '#6F7C87')
  g.addColorStop(0.22, '#A8B4BD')
  g.addColorStop(0.48, '#F7F9FA')
  g.addColorStop(0.72, '#C9D2D9')
  g.addColorStop(1, '#7B8791')
  ctx.strokeStyle = g
  ctx.lineWidth = r * 2
  ctx.beginPath()
  ctx.moveTo(x0, y0)
  ctx.lineTo(x1, y1)
  ctx.stroke()
  // 卷纸接缝（极细暗线，表现卷起来的纸边）
  ctx.strokeStyle = 'rgba(86,100,114,0.42)'
  ctx.lineWidth = 0.7
  ctx.beginPath()
  ctx.moveTo(x0 + 2.4 + nx * r * 0.5, y0 + 3.4 + ny * r * 0.5)
  ctx.lineTo(x1 - 2.2 + nx * r * 0.5, y1 - 3.1 + ny * r * 0.5)
  ctx.stroke()
  // 远端圆头
  ctx.beginPath()
  ctx.arc(x0, y0, r, 0, Math.PI * 2)
  ctx.fillStyle = '#9BA7B0'
  ctx.fill()
  ctx.strokeStyle = 'rgba(72,86,98,0.7)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  // 近端圆盖
  const gc = ctx.createRadialGradient(x1 - r * 0.35, y1 - r * 0.4, r * 0.15, x1, y1, r)
  gc.addColorStop(0, '#FBFCFD')
  gc.addColorStop(0.55, '#C7D0D7')
  gc.addColorStop(1, '#7E8B95')
  ctx.beginPath()
  ctx.arc(x1, y1, r, 0, Math.PI * 2)
  ctx.fillStyle = gc
  ctx.fill()
  ctx.strokeStyle = 'rgba(72,86,98,0.75)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  ctx.restore()
}

/* 一张白纸：斜二测平行四边形（竖边 + 斜上/下边），吹气时下端向纸间弯曲 */
function drawPaperSheet(ctx, cx0, dir, D, glow = 0) {
  const N = 16
  const pt = (u, s) => paperPoint(cx0, dir, D, u, s)
  const trace = () => {
    ctx.beginPath()
    let p = pt(0, 0)
    ctx.moveTo(p.x, p.y)
    p = pt(1, 0)
    ctx.lineTo(p.x, p.y) // 上边（卷在圆筒上）
    for (let i = 1; i <= N; i += 1) { p = pt(1, i / N); ctx.lineTo(p.x, p.y) } // 近（右）竖边
    p = pt(0, 1)
    ctx.lineTo(p.x, p.y) // 下边（自由端）
    for (let i = N - 1; i >= 1; i -= 1) { p = pt(0, i / N); ctx.lineTo(p.x, p.y) } // 远（左）竖边
    ctx.closePath()
  }
  // 纸面：白，沿纸宽有极淡明暗（远边偏冷灰、近边亮白）
  ctx.save()
  trace()
  const a = pt(0, 0.45)
  const b = pt(1, 0.45)
  const gw = ctx.createLinearGradient(a.x, a.y, b.x, b.y)
  gw.addColorStop(0, '#E7EDF2')
  gw.addColorStop(0.4, '#F9FAFA')
  gw.addColorStop(0.75, '#FFFFFF')
  gw.addColorStop(1, '#EEF1F1')
  ctx.fillStyle = gw
  ctx.shadowColor = 'rgba(60,78,94,0.24)'
  ctx.shadowBlur = 4 + glow * 4
  ctx.shadowOffsetX = 1.6
  ctx.shadowOffsetY = 2.2
  ctx.fill()
  ctx.restore()
  // 竖向明暗：卷筒下方有一道软影，纸下部略暗
  ctx.save()
  trace()
  ctx.clip()
  const ta = pt(0.5, 0)
  const tb = pt(0.5, 1)
  const gv = ctx.createLinearGradient(ta.x, ta.y, tb.x, tb.y)
  gv.addColorStop(0, 'rgba(70,86,100,0.20)')
  gv.addColorStop(0.12, 'rgba(70,86,100,0.03)')
  gv.addColorStop(0.7, 'rgba(120,135,150,0)')
  gv.addColorStop(1, 'rgba(120,135,150,0.10)')
  ctx.fillStyle = gv
  ctx.fillRect(-360, -240, 720, 480)
  ctx.restore()
  // 轮廓
  trace()
  ctx.strokeStyle = 'rgba(118,134,148,0.62)'
  ctx.lineWidth = 1
  ctx.stroke()
  // 下边（自由端）加重一点：强调纸很薄、有边
  const b1 = pt(1, 1)
  const b0 = pt(0, 1)
  ctx.beginPath()
  ctx.moveTo(b1.x, b1.y)
  ctx.lineTo(b0.x, b0.y)
  ctx.strokeStyle = 'rgba(86,100,114,0.75)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  // 近（右）竖边再压一道淡线
  const t1 = pt(1, 0)
  ctx.beginPath()
  ctx.moveTo(t1.x, t1.y)
  for (let i = 1; i <= N; i += 1) { const p = pt(1, i / N); ctx.lineTo(p.x, p.y) }
  ctx.strokeStyle = 'rgba(118,134,148,0.45)'
  ctx.lineWidth = 1
  ctx.stroke()
}

function drawNozzleAndHose(ctx, blow) {
  const N = PAPER_NOZZLE
  const P = PAPER_PUMP
  // 气泵
  softShadow(ctx, (P.x0 + P.x1) / 2, P.y1 + 1.5, 36, 4, 0.16)
  const g = ctx.createLinearGradient(0, P.y0, 0, P.y1)
  g.addColorStop(0, '#F2F6F8')
  g.addColorStop(0.5, '#CBD8E0')
  g.addColorStop(1, '#93A6B3')
  rr(ctx, P.x0, P.y0, P.x1 - P.x0, P.y1 - P.y0, 6)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#5E7382'
  ctx.lineWidth = 1.25
  ctx.stroke()
  // 面板
  rr(ctx, P.x0 + 6, P.y0 + 8, P.x1 - P.x0 - 12, 26, 4)
  ctx.fillStyle = 'rgba(255,255,255,0.55)'
  ctx.fill()
  txt(ctx, '小气泵', (P.x0 + P.x1) / 2, P.y0 + 16, { color: '#334D5E', fs: 7.6, weight: 800, align: 'center' })
  txt(ctx, '0–16 m/s', (P.x0 + P.x1) / 2, P.y0 + 27, { color: '#5A7386', fs: 7, weight: 700, align: 'center' })
  // 旋钮
  ctx.beginPath()
  ctx.arc(P.x0 + 20, P.y0 + 52, 7.5, 0, Math.PI * 2)
  ctx.fillStyle = '#ECEFF1'
  ctx.fill()
  ctx.strokeStyle = '#546E7A'
  ctx.lineWidth = 1.1
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(P.x0 + 20, P.y0 + 52)
  ctx.lineTo(P.x0 + 20 + Math.cos(-0.9 + blow * 2.2) * 5.4, P.y0 + 52 + Math.sin(-0.9 + blow * 2.2) * 5.4)
  ctx.strokeStyle = '#E65100'
  ctx.lineWidth = 1.8
  ctx.stroke()
  // 散热格栅
  ctx.strokeStyle = 'rgba(70,95,112,0.5)'
  ctx.lineWidth = 1
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath()
    ctx.moveTo(P.x1 - 22, P.y0 + 42 + i * 5.5)
    ctx.lineTo(P.x1 - 6, P.y0 + 42 + i * 5.5)
    ctx.stroke()
  }
  // 指示灯
  ctx.beginPath()
  ctx.arc(P.x1 - 12, P.y1 - 10, 3.2, 0, Math.PI * 2)
  ctx.fillStyle = blow > 0.05 ? '#43A047' : '#90A4AE'
  ctx.fill()
  ctx.strokeStyle = '#33546A'
  ctx.lineWidth = 0.8
  ctx.stroke()
  // 正面的进风格栅（竖条）
  // 气管：气泵顶 (300, 122) → 上到 y = −157 → 左行到气嘴上方 → 弯进气嘴
  const hoseX = 304
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  const hose = () => {
    ctx.beginPath()
    ctx.moveTo(hoseX, P.y0 + 1)
    ctx.lineTo(hoseX, PAPER_HOSE_Y + 8)
    ctx.quadraticCurveTo(hoseX, PAPER_HOSE_Y, hoseX - 8, PAPER_HOSE_Y)
    ctx.lineTo(N.x + 18, PAPER_HOSE_Y)
    ctx.quadraticCurveTo(N.x, PAPER_HOSE_Y, N.x, PAPER_HOSE_Y + 10)
    ctx.lineTo(N.x, N.collarTop)
  }
  hose()
  ctx.strokeStyle = '#3B4C59'
  ctx.lineWidth = 5.4
  ctx.stroke()
  hose()
  ctx.strokeStyle = 'rgba(150,176,196,0.7)'
  ctx.lineWidth = 1.6
  ctx.stroke()
  ctx.restore()
  // 吹气嘴（接头 + 锥形嘴）
  rr(ctx, N.x - 6, N.collarTop - 2, 12, 10, 2.5)
  ctx.fillStyle = '#9FB2C0'
  ctx.fill()
  ctx.strokeStyle = '#4E6373'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(N.x - 8, N.coneTop)
  ctx.lineTo(N.x + 8, N.coneTop)
  ctx.lineTo(N.x + 3.4, N.tipY)
  ctx.lineTo(N.x - 3.4, N.tipY)
  ctx.closePath()
  const gn = ctx.createLinearGradient(N.x - 8, 0, N.x + 8, 0)
  gn.addColorStop(0, '#B7C8D4')
  gn.addColorStop(0.45, '#F4F8FA')
  gn.addColorStop(1, '#8FA3B2')
  ctx.fillStyle = gn
  ctx.fill()
  ctx.strokeStyle = '#4E6373'
  ctx.lineWidth = 1.1
  ctx.stroke()
}

function drawAirJet(ctx, blow, v, t) {
  if (blow <= 0.02) return
  const x = PAPER_NOZZLE.x
  const yTop = PAPER_NOZZLE.tipY + 1
  const yBot = PAPER_BOT_Y + PAPER_OBL.wy * 0.62 // 到弯曲后的纸下端中部（≈52）
  const len = yBot - yTop
  ctx.save()
  // 气流柱（淡蓝）
  const gj = ctx.createLinearGradient(0, yTop, 0, yBot)
  gj.addColorStop(0, `rgba(126,196,240,${0.3 * blow})`)
  gj.addColorStop(0.8, `rgba(126,196,240,${0.16 * blow})`)
  gj.addColorStop(1, 'rgba(126,196,240,0)')
  ctx.fillStyle = gj
  ctx.beginPath()
  ctx.moveTo(x - 3.2, yTop)
  ctx.lineTo(x + 3.2, yTop)
  ctx.lineTo(x + 4.4, yBot)
  ctx.lineTo(x - 4.4, yBot)
  ctx.closePath()
  ctx.fill()
  // 流动条纹
  const sp = 9 + v * 0.9
  const speed = 26 + v * 9.5
  const n = Math.ceil(len / sp) + 1
  ctx.strokeStyle = `rgba(38,132,196,${0.72 * blow})`
  ctx.lineWidth = 1.5
  ctx.lineCap = 'round'
  for (let i = 0; i < n; i += 1) {
    const yy = yTop + ((i * sp + t * speed) % len)
    const fade = Math.min(1, (yy - yTop) / 14) * Math.min(1, (yBot - yy) / 18)
    ctx.globalAlpha = fade * blow
    ctx.beginPath()
    ctx.moveTo(x - 0.6, yy)
    ctx.lineTo(x - 0.6, yy + 5.2)
    ctx.stroke()
  }
  ctx.restore()
}

function drawUTube(ctx, st, blowK) {
  const U = PAPER_UTUBE
  const dPx = (st.deltaHMm * (PAPER_PPC / 10) * U.mag) * blowK // mm → px：1 mm = 0.1 cm = 0.6 px；再放大 4×
  const yL = U.baseY + dPx / 2
  const yR = U.baseY - dPx / 2
  const R = U.r
  // 支架底座
  softShadow(ctx, (U.xL + U.xR) / 2 + 6, 190, 34, 4, 0.12)
  rr(ctx, U.xL - 22, 186, U.xR - U.xL + 44, 9, 3)
  ctx.fillStyle = '#9AAAB6'
  ctx.fill()
  ctx.strokeStyle = '#5B6F7E'
  ctx.lineWidth = 1
  ctx.stroke()
  const gp = ctx.createLinearGradient(0, 130, 0, 186)
  gp.addColorStop(0, '#B6C4CE')
  gp.addColorStop(1, '#7C8E9B')
  rr(ctx, (U.xL + U.xR) / 2 + 2, 130, 8, 58, 2)
  ctx.fillStyle = gp
  ctx.fill()
  ctx.strokeStyle = '#5B6F7E'
  ctx.lineWidth = 0.8
  ctx.stroke()
  // 背板（白底衬托）
  rr(ctx, U.xL - 22, -10, U.xR - U.xL + 46, 150, 8)
  ctx.fillStyle = 'rgba(255,255,255,0.72)'
  ctx.fill()
  ctx.strokeStyle = '#D5E0E8'
  ctx.lineWidth = 1
  ctx.stroke()
  const legPath = (yLeft, yRight) => {
    ctx.beginPath()
    ctx.moveTo(U.xL, yLeft)
    ctx.lineTo(U.xL, U.botY)
    ctx.arc((U.xL + U.xR) / 2, U.botY, R, Math.PI, 0, true)
    ctx.lineTo(U.xR, yRight)
  }
  ctx.save()
  ctx.lineCap = 'round'
  // 玻璃外
  legPath(U.top, U.top)
  ctx.strokeStyle = '#CFE1EC'
  ctx.lineWidth = 10.5
  ctx.stroke()
  legPath(U.top, U.top)
  ctx.strokeStyle = '#F5FAFD'
  ctx.lineWidth = 7
  ctx.stroke()
  // 水银/水柱（左右液面）
  ctx.save()
  ctx.beginPath()
  ctx.rect(U.xL - 8, U.top, U.xR - U.xL + 16, 140)
  ctx.clip()
  legPath(yL, yR)
  const gw = ctx.createLinearGradient(0, 0, 0, 140)
  gw.addColorStop(0, '#8FCBEF')
  gw.addColorStop(1, '#3F91C9')
  ctx.strokeStyle = gw
  ctx.lineWidth = 7
  ctx.stroke()
  ctx.restore()
  // 两液面亮线
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(U.xL - 3.5, yL)
  ctx.lineTo(U.xL + 3.5, yL)
  ctx.moveTo(U.xR - 3.5, yR)
  ctx.lineTo(U.xR + 3.5, yR)
  ctx.stroke()
  // 玻璃轮廓
  legPath(U.top, U.top)
  ctx.strokeStyle = 'rgba(94,136,162,0.85)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  ctx.restore()
  // 说明文字
  txt(ctx, '通纸间', U.xL, -1, { color: '#0D4B6E', fs: 7.4, weight: 800, align: 'center' })
  txt(ctx, '通大气', U.xR, -1, { color: '#0D4B6E', fs: 7.4, weight: 800, align: 'center' })
  // Δh 标注（放大 4×）
  const bx = U.xR + 12
  ctx.save()
  ctx.strokeStyle = '#8A5A00'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(U.xR + 5, yL)
  ctx.lineTo(bx + 2, yL)
  ctx.moveTo(U.xR + 5, yR)
  ctx.lineTo(bx + 2, yR)
  ctx.stroke()
  ctx.setLineDash([3, 3])
  ctx.beginPath()
  ctx.moveTo(U.xL - 4, yL)
  ctx.lineTo(bx, yL)
  ctx.moveTo(U.xL - 4, yR)
  ctx.lineTo(bx, yR)
  ctx.stroke()
  ctx.restore()
  ctx.beginPath()
  ctx.moveTo(bx, yR + 1)
  ctx.lineTo(bx, yL - 1)
  ctx.strokeStyle = '#8A5A00'
  ctx.lineWidth = 1.6
  ctx.stroke()
  txt(ctx, `Δh = ${formatMmWater(st.deltaHMm * blowK)}`, bx + 6, (yL + yR) / 2 - 6, { color: '#8A5A00', fs: 8.2, weight: 800 })
  txt(ctx, '（放大 4× 显示）', bx + 6, (yL + yR) / 2 + 8, { color: '#90A4AE', fs: 6.8, weight: 700 })
}

/**
 * C 吹纸实验整场
 * st: paperState()；o: { parts, blow (0..1 吹气开关/动画), t, showLabels, showFoot }
 */
export function drawPaperScene(ctx, st, o = {}) {
  const { parts = { stand: true, paperL: true, paperR: true, nozzle: true }, blow = 1, t = 0, showLabels = true, showFoot = true } = o
  const k = Math.max(0, Math.min(1, blow))
  const cf = Math.max(0, Math.min(1, st.closeFrac))
  // 靠拢弯曲量：幂指数 0.62 → 低风速也看得出（v=10 时下端间距约减半）；最大时两纸下端几乎相贴
  const flut = 1 + 0.035 * Math.sin(t * 19) * k
  const inPx = PAPER_MAX_IN_PX * Math.pow(cf, PAPER_BEND_P) * k * flut

  drawLabWall(ctx, PAPER_BENCH_Y)
  drawBench(ctx, PAPER_BENCH_Y)

  drawUTube(ctx, st, k)
  if (parts.nozzle) drawNozzleAndHose(ctx, parts.stand && parts.paperL && parts.paperR ? k : 0)
  if (parts.stand) drawRetortStand(ctx)
  // NB 同款：白纸上端卷成圆筒挂在横杆上（左纸向内 = +x，右纸向内 = −x）
  if (parts.paperL) {
    drawPaperSheet(ctx, PAPER_LEFT_X, 1, inPx, k)
    drawPaperRoll(ctx, PAPER_LEFT_X)
  }
  if (parts.paperR) {
    drawPaperSheet(ctx, PAPER_RIGHT_X, -1, inPx, k)
    drawPaperRoll(ctx, PAPER_RIGHT_X)
  }
  if (parts.nozzle && parts.stand && parts.paperL && parts.paperR) drawAirJet(ctx, k, st.v, t)

  /* ---------- 标注 ---------- */
  if (showLabels) {
    if (parts.nozzle && k > 0.04) {
      // 两侧向内的压力箭头（外侧压强大）：左纸外边 = 后竖边（x = PAPER_LEFT_X），右纸外边 = 前竖边（x = PAPER_RIGHT_X + wx）
      const yA = 2
      const len = 15 + 11 * cf * k
      ctx.save()
      ctx.strokeStyle = '#1565C0'
      ctx.fillStyle = '#1565C0'
      ctx.lineWidth = 3
      ctx.lineCap = 'round'
      ctx.globalAlpha = Math.min(1, k * 1.6)
      // 左：向右
      const xL0 = PAPER_LEFT_X - 3
      ctx.beginPath()
      ctx.moveTo(xL0 - len, yA)
      ctx.lineTo(xL0 - 3, yA)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(xL0, yA)
      ctx.lineTo(xL0 - 8, yA - 5)
      ctx.lineTo(xL0 - 8, yA + 5)
      ctx.closePath()
      ctx.fill()
      // 右：向左
      const xR0 = PAPER_RIGHT_X + PAPER_OBL.wx + 3
      ctx.beginPath()
      ctx.moveTo(xR0 + len, yA)
      ctx.lineTo(xR0 + 3, yA)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(xR0, yA)
      ctx.lineTo(xR0 + 8, yA - 5)
      ctx.lineTo(xR0 + 8, yA + 5)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
      tagC(ctx, xL0 - len - 30, yA, '外侧压强大', {
        bg: 'rgba(255,255,255,0.95)', stroke: '#BBD3E8', color: '#14508F', fs: 8.4, h: 17, padX: 6,
      })
      txt(ctx, '外侧压强大', xR0 + len + 28, yA + 3, { color: '#14508F', fs: 8.8, weight: 800, align: 'center' })
      tagC(ctx, PAPER_GAP_CX, 92, '纸间流速大、压强小', {
        bg: 'rgba(255,243,224,0.97)', stroke: '#F0A858', color: '#A84300', fs: 9, h: 19, padX: 10,
      })
    }
    if (parts.nozzle) {
      tagC(ctx, -46, -126, `纸间风速 v = ${formatSpeed(st.v, 1)}`, {
        bg: 'rgba(255,255,255,0.97)', stroke: '#BFD3E0', color: '#0D4B6E', fs: 9, h: 19, padX: 10,
      })
    }
    if (showFoot) {
      const foot = k > 0.03
        ? `纸间压强 p内 = p₀ − Δp = ${formatKpa1(st.pInPa)}（p₀ = 101.33 kPa）；Δp = ½ρv² = ${formatPa(st.deltaPPa)}；单张纸压力差 F = Δp·S = ${formatForceN(st.forceN * k)}（S = 0.02 m²）`
        : '未吹气：两纸自然下垂（间距 4.0 cm），纸间与外侧都是大气压 → 不靠拢'
      tagC(ctx, -10, 216, foot, {
        bg: 'rgba(255,255,255,0.95)', stroke: '#E3D5CC', color: '#37474F', fs: 8.2, h: 21, padX: 12,
      })
    }
  }
}

/* ================================================================== */
/* Tab1 易错辨析小画：倒置漏斗吹乒乓球、站台安全线                          */
/* ================================================================== */
export function drawFunnelBallSketch(ctx, cx, cy, k, blowK, t) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.scale(k, k)
  // 倒置漏斗：上口宽、下端细管向下
  const g = ctx.createLinearGradient(-40, 0, 40, 0)
  g.addColorStop(0, 'rgba(206,230,244,0.8)')
  g.addColorStop(0.5, 'rgba(244,250,253,0.75)')
  g.addColorStop(1, 'rgba(190,220,238,0.8)')
  ctx.beginPath()
  ctx.moveTo(-42, -26)
  ctx.lineTo(42, -26)
  ctx.lineTo(10, 26)
  ctx.lineTo(10, 56)
  ctx.lineTo(-10, 56)
  ctx.lineTo(-10, 26)
  ctx.closePath()
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = GLASS_EDGE
  ctx.lineWidth = 1.8
  ctx.stroke()
  // 管口气流（向上，从细管进入漏斗，越过球）
  if (blowK > 0.02) {
    ctx.strokeStyle = `rgba(38,132,196,${0.75 * blowK})`
    ctx.lineWidth = 1.8
    ctx.lineCap = 'round'
    for (let i = 0; i < 5; i += 1) {
      const x = -22 + i * 11
      const off = (t * 60 + i * 13) % 40
      ctx.beginPath()
      ctx.moveTo(x, 52 - off)
      ctx.lineTo(x, 44 - off)
      ctx.stroke()
    }
  }
  // 乒乓球
  const br = 13
  const bg = ctx.createRadialGradient(-4, -1, 2, 0, 0, br)
  bg.addColorStop(0, '#FFE0B2')
  bg.addColorStop(0.55, '#FFB74D')
  bg.addColorStop(1, '#E07A12')
  ctx.beginPath()
  ctx.arc(0, 0, br, 0, Math.PI * 2)
  ctx.fillStyle = bg
  ctx.fill()
  ctx.strokeStyle = '#B25A00'
  ctx.lineWidth = 1.2
  ctx.stroke()
  // 高光
  ctx.beginPath()
  ctx.arc(-4.4, -4.6, 3.4, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255,255,255,0.75)'
  ctx.fill()
  // 受力箭头：上方小压力（向下小箭头，蓝色），下方大压力（向上红箭头）
  if (blowK > 0.02) {
    ctx.globalAlpha = Math.min(1, blowK * 1.6)
    ctx.strokeStyle = '#1565C0'
    ctx.fillStyle = '#1565C0'
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.moveTo(-34, -2)
    ctx.lineTo(-34, 8)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(-34, 11)
    ctx.lineTo(-39, 4)
    ctx.lineTo(-29, 4)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = '#D32F2F'
    ctx.fillStyle = '#D32F2F'
    ctx.lineWidth = 3.4
    ctx.beginPath()
    ctx.moveTo(34, 26)
    ctx.lineTo(34, 4)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(34, 0)
    ctx.lineTo(28, 9)
    ctx.lineTo(40, 9)
    ctx.closePath()
    ctx.fill()
    ctx.globalAlpha = 1
  }
  ctx.restore()
}

export function drawPlatformSketch(ctx, cx, cy, k, t) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.scale(k, k)
  // 地面
  ctx.fillStyle = 'rgba(120,144,156,0.35)'
  ctx.fillRect(-86, 46, 172, 6)
  // 列车（右侧驶来：车头朝左）
  const g = ctx.createLinearGradient(0, -44, 0, 46)
  g.addColorStop(0, '#F3F7FA')
  g.addColorStop(0.55, '#C7D6E2')
  g.addColorStop(1, '#8FA6B8')
  rr(ctx, 22, -44, 72, 90, 9)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#4A6275'
  ctx.lineWidth = 1.6
  ctx.stroke()
  // 车头斜鼻
  ctx.beginPath()
  ctx.moveTo(24, -40)
  ctx.quadraticCurveTo(4, -24, 8, 46)
  ctx.lineTo(26, 46)
  ctx.closePath()
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#4A6275'
  ctx.stroke()
  // 车窗与腰线
  rr(ctx, 34, -30, 46, 20, 4)
  ctx.fillStyle = '#3E6C8E'
  ctx.fill()
  ctx.fillStyle = '#2B7CC4'
  ctx.fillRect(12, 24, 82, 6)
  // 黄色安全线
  ctx.strokeStyle = '#F2B705'
  ctx.lineWidth = 4
  ctx.setLineDash([])
  ctx.beginPath()
  ctx.moveTo(-12, 46)
  ctx.lineTo(-12, 52)
  ctx.stroke()
  txt(ctx, '安全线', -12, 62, { color: '#B07C00', fs: 8, weight: 800, align: 'center' })
  // 人（站在安全线外，线左侧）
  ctx.fillStyle = '#37474F'
  ctx.beginPath()
  ctx.arc(-48, -12, 8, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#37474F'
  ctx.lineWidth = 6
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(-48, -4)
  ctx.lineTo(-48, 22)
  ctx.moveTo(-48, 22)
  ctx.lineTo(-54, 44)
  ctx.moveTo(-48, 22)
  ctx.lineTo(-42, 44)
  ctx.moveTo(-48, 4)
  ctx.lineTo(-60, 14)
  ctx.stroke()
  // 人与车之间的气流线（向右）
  ctx.strokeStyle = '#2B7CC4'
  ctx.lineWidth = 2
  for (let i = 0; i < 3; i += 1) {
    const yy = -24 + i * 14
    const off = ((t * 46 + i * 20) % 36)
    ctx.beginPath()
    ctx.moveTo(-34 + off, yy)
    ctx.lineTo(-22 + off, yy)
    ctx.stroke()
  }
  // 把人推向列车的箭头
  ctx.strokeStyle = '#D32F2F'
  ctx.fillStyle = '#D32F2F'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(-34, 30)
  ctx.lineTo(-8, 30)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(-2, 30)
  ctx.lineTo(-11, 25)
  ctx.lineTo(-11, 35)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}