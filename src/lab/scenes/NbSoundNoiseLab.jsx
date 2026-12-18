import { useEffect, useRef, useState } from 'react'
import { useCompactUI } from '../utils/compactUI'
import { chip } from './brownianRig'
import { drawNbBackdrop } from './nbOpticsRealKit'
import {
  NOISE_SOURCES, SOURCE_MAP, MEASURES, MEASURE_MAP, DB_STRIP,
  receiverDb, reducedDb, levelInfo, dbToLevel, melodyFreq, clamp,
} from './soundNoiseModel'
import { createNoiseTone } from './noiseTone'

/**
 * NbSoundNoiseLab — 「噪声的防治」Tab2 自己动手 · 写实器材实验台（720×480 设计画布，1 cm = 10 px）
 *
 * 器材（按实物尺寸折算，桌面 y = 150）：
 *   - 手持式数字声级计：机身 54×136 mm（x 106..160，y 14..150），顶部话筒颈 + Ø40 mm 防风海绵球
 *     （球心 y = −12，球顶 y = −32，总高 182 mm ≈ 18 cm），屏幕显示 dB，机身下方圆形电源键可点（POWER_BTN）
 *   - 噪声源音箱：160×115 mm（x −334..−174，y 35..150），模拟 交通噪声 70 / 施工电钻 80 / 广场音响 65 dB
 *     （未采取任何防治措施时，放在听音位的声级计读数）
 *   - 隔音板：演示件 180×155 mm（x −104..76，y −5..150），采取“传播中”措施时立在声源和听音位之间
 *   - 隔音耳罩：罩杯外径 Ø75 mm，展开总宽约 180 mm、总高约 170 mm（x 162.5..341.5，y −20..150）
 *
 * 流程：
 *   ① 装配：按 声级计 → 噪声源音箱 → 隔音板 → 隔音耳罩 的顺序点右侧卡片（乱序提示），装好进入测量
 *   ② 测量：点「▶ 开始测量」或点声级计机身电源键 → 声级计显示听音位的声级
 *   ③ 探究：切换三种噪声源；逐项采取 声源处（消声罩 / 禁鸣 −10 dB）、传播中（隔音板 −12 dB）、
 *      人耳处（隔音耳罩 −20 dB），观察读数与色带变化，记录到观察记录表
 *   ④ 三项都试过后给出结论：控制噪声的三条途径
 *
 * 口径统一在 soundNoiseModel.js，音效在 noiseTone.js。
 */

const DESIGN_W = 720
const DESIGN_H = 480
const FONT = '"PingFang SC","Microsoft YaHei",system-ui"'
const DESK_Y = 150

/* ===== 器材几何（设计坐标，1 cm = 10 px） ===== */
const SPK = { x0: -334, x1: -174, y0: 35, y1: 150, cx: -254, cy: 100 }
const BARRIER = { x0: -104, x1: 76, y0: -5, y1: 150, w: 180, h: 155 }
const METER = { x0: 106, x1: 160, y0: 14, y1: 150, cx: 133, w: 54, h: 136 }
const MIC_BALL = { x: 133, y: -12, r: 20 }
const POWER_BTN = { x: 133, y: 113, r: 13 }
const EARMUFF = { cx: 252, cy: 108, rx: 52, cupR: 37.5, leftX: 200, rightX: 304 }

const ORDER = ['meter', 'speaker', 'barrier', 'earmuff']
const PART_INFO = {
  meter: { name: '声级计', tip: '机身约 54×136 mm，加 Ø40 mm 防风海绵球，总高约 18 cm；放在听音位测声级' },
  speaker: { name: '噪声源音箱', tip: '约 160×115 mm，模拟交通 / 施工 / 广场音响三种声源' },
  barrier: { name: '隔音板', tip: '约 180×155 mm，立在声源和听音位之间，阻断噪声传播' },
  earmuff: { name: '隔音耳罩', tip: '罩杯外径约 75 mm，展开总宽约 180 mm，防止噪声进入人耳' },
}
const INIT_MSG = '先把「声级计」放到听音位（第 1 个器材）。顺序：声级计 → 噪声源音箱 → 隔音板 → 隔音耳罩。'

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

function tagCentered(ctx, cx, y, text, opts = {}) {
  const { fs = 10, padX = 9 } = opts
  ctx.save()
  ctx.font = `700 ${fs}px ${FONT}`
  const w = ctx.measureText(text).width + padX * 2
  ctx.restore()
  return tag(ctx, cx - w / 2, y, text, opts)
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

/** 噪声源音箱 160×115 mm（x −334..−174，y 35..150） */
function drawSpeaker(ctx, s, emitting, amp) {
  const { x0, y0, x1, y1, cx } = SPK
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.4)'
  ctx.beginPath()
  ctx.ellipse(cx, y1, 84, 6, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  /* 木质箱体 */
  rr(ctx, x0, y0, x1 - x0, y1 - y0, 5)
  const cg = ctx.createLinearGradient(x0, y0, x1, y1)
  cg.addColorStop(0, '#6A503C')
  cg.addColorStop(0.5, '#463427')
  cg.addColorStop(1, '#251A12')
  ctx.fillStyle = cg
  ctx.fill()
  ctx.strokeStyle = '#110B07'
  ctx.lineWidth = 1.8
  ctx.stroke()
  /* 前面板内框 */
  rr(ctx, x0 + 6, y0 + 6, x1 - x0 - 12, y1 - y0 - 12, 4)
  ctx.strokeStyle = 'rgba(255,220,190,0.16)'
  ctx.lineWidth = 1
  ctx.stroke()
  /* 四角螺丝 */
  for (const [sx, sy] of [[x0 + 11, y0 + 11], [x1 - 11, y0 + 11], [x0 + 11, y1 - 11], [x1 - 11, y1 - 11]]) {
    ctx.beginPath()
    ctx.arc(sx, sy, 2.3, 0, Math.PI * 2)
    ctx.fillStyle = '#9A7B62'
    ctx.fill()
    ctx.strokeStyle = '#1A120C'
    ctx.lineWidth = 0.8
    ctx.stroke()
  }
  txt(ctx, 'NOISE BOX', cx, y0 + 15, 'rgba(255,232,205,0.62)', 7.2, 'center', 800)

  /* 高音单元 */
  const tw = { x: cx, y: 66 }
  ctx.beginPath()
  ctx.arc(tw.x, tw.y, 12, 0, Math.PI * 2)
  ctx.fillStyle = '#1B1612'
  ctx.fill()
  ctx.strokeStyle = '#6D5645'
  ctx.lineWidth = 2
  ctx.stroke()
  const tg = ctx.createRadialGradient(tw.x - 2.5, tw.y - 2.5, 1, tw.x, tw.y, 9)
  tg.addColorStop(0, '#C9C2BA')
  tg.addColorStop(1, '#5C554E')
  ctx.beginPath()
  ctx.arc(tw.x, tw.y, 8, 0, Math.PI * 2)
  ctx.fillStyle = tg
  ctx.fill()

  /* 低音/纸盆单元（发声时沿轴向轻微鼓动） */
  const wy = 108
  const pulse = emitting ? amp * 2.2 * Math.sin(s.clock * Math.PI * 2 * 5.5) : 0
  const coneR = 27 + pulse
  ctx.beginPath()
  ctx.arc(cx, wy, 32, 0, Math.PI * 2)
  ctx.strokeStyle = '#6D5645'
  ctx.lineWidth = 4.5
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(cx, wy, 29, 0, Math.PI * 2)
  ctx.strokeStyle = '#1D140E'
  ctx.lineWidth = 1.4
  ctx.stroke()
  const rg = ctx.createRadialGradient(cx - 6, wy - 6, 2, cx, wy, coneR)
  rg.addColorStop(0, '#A2937F')
  rg.addColorStop(0.55, '#5F5045')
  rg.addColorStop(1, '#1D1612')
  ctx.beginPath()
  ctx.arc(cx, wy, coneR, 0, Math.PI * 2)
  ctx.fillStyle = rg
  ctx.fill()
  ctx.beginPath()
  ctx.arc(cx, wy, coneR * 0.76, 0, Math.PI * 2)
  ctx.strokeStyle = 'rgba(215,195,172,0.3)'
  ctx.lineWidth = 1
  ctx.stroke()
  const capR = 8 + pulse * 0.4
  const dg = ctx.createRadialGradient(cx - 2.5, wy - 2.5, 1, cx, wy, capR + 1)
  dg.addColorStop(0, '#E0D2C0')
  dg.addColorStop(1, '#5E5348')
  ctx.beginPath()
  ctx.arc(cx, wy, capR, 0, Math.PI * 2)
  ctx.fillStyle = dg
  ctx.fill()
  ctx.strokeStyle = 'rgba(20,15,10,0.8)'
  ctx.lineWidth = 1
  ctx.stroke()

  /* 倒相孔 */
  ctx.beginPath()
  ctx.arc(x0 + 26, y1 - 20, 4.6, 0, Math.PI * 2)
  ctx.fillStyle = '#120C08'
  ctx.fill()
  ctx.strokeStyle = 'rgba(200,170,140,0.35)'
  ctx.lineWidth = 1
  ctx.stroke()
}

/** 隔音板（启用时）：演示件 180×155 mm（x −104..76，y −5..150） */
function drawBarrier(ctx) {
  const { x0, y0, w, h } = BARRIER
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.42)'
  ctx.beginPath()
  ctx.ellipse(x0 + w / 2, 150, 94, 5.5, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  /* 外框 */
  rr(ctx, x0, y0, w, h, 6)
  const fg = ctx.createLinearGradient(x0, y0, x0 + w, y0 + h)
  fg.addColorStop(0, '#768A98')
  fg.addColorStop(0.5, '#4C5E6B')
  fg.addColorStop(1, '#2B3741')
  ctx.fillStyle = fg
  ctx.fill()
  ctx.strokeStyle = '#0C1216'
  ctx.lineWidth = 1.8
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x0 + 8, y0 + 3)
  ctx.lineTo(x0 + w - 8, y0 + 3)
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'
  ctx.lineWidth = 1.2
  ctx.stroke()

  /* 顶部标签条 */
  rr(ctx, x0 + 7, y0 + 6, w - 14, 16, 3)
  ctx.fillStyle = '#1D2A33'
  ctx.fill()
  txt(ctx, '隔音板 · 吸音 / 隔声', x0 + w / 2, y0 + 14.5, '#B0BEC5', 8, 'center', 800)

  /* 吸音孔板面 */
  const fx = x0 + 7
  const fy = y0 + 26
  const fw = w - 14
  const fh = h - 34
  rr(ctx, fx, fy, fw, fh, 4)
  const pg = ctx.createLinearGradient(0, fy, 0, fy + fh)
  pg.addColorStop(0, '#4D606E')
  pg.addColorStop(1, '#28343E')
  ctx.fillStyle = pg
  ctx.fill()
  ctx.strokeStyle = '#131C22'
  ctx.lineWidth = 1.2
  ctx.stroke()
  /* 穿孔：每行错位 */
  ctx.save()
  rr(ctx, fx, fy, fw, fh, 4)
  ctx.clip()
  for (let row = 0, yy = fy + 8; yy < fy + fh - 2; yy += 9, row++) {
    const off = row % 2 === 0 ? 0 : 5
    for (let xx = fx + 7 + off; xx < fx + fw - 3; xx += 10) {
      ctx.beginPath()
      ctx.arc(xx, yy, 1.35, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(200,224,240,0.42)'
      ctx.fill()
    }
  }
  ctx.restore()
  /* 底脚 */
  rr(ctx, x0 + 14, 143, 22, 7, 2)
  ctx.fillStyle = '#202B33'
  ctx.fill()
  rr(ctx, x0 + w - 36, 143, 22, 7, 2)
  ctx.fillStyle = '#202B33'
  ctx.fill()
}

/** 手持式数字声级计：机身 54×136 mm + 话筒颈 + Ø40 mm 防风海绵球（总高约 18 cm） */
function drawMeter(ctx, s, emitting, db) {
  const { x0, x1, y0, y1, cx } = METER
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.4)'
  ctx.beginPath()
  ctx.ellipse(cx, y1, 36, 5, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  /* 话筒颈 */
  rr(ctx, cx - 4.5, 2, 9, 14, 2)
  ctx.fillStyle = '#3A4650'
  ctx.fill()
  ctx.strokeStyle = '#12181C'
  ctx.lineWidth = 1.1
  ctx.stroke()
  for (let yy = 4; yy < 14; yy += 3) {
    ctx.beginPath()
    ctx.moveTo(cx - 4, yy)
    ctx.lineTo(cx + 4, yy)
    ctx.strokeStyle = 'rgba(200,220,235,0.35)'
    ctx.lineWidth = 0.9
    ctx.stroke()
  }

  /* 防风海绵球 Ø40 mm */
  const bg = ctx.createRadialGradient(MIC_BALL.x - 7, MIC_BALL.y - 7, 2, MIC_BALL.x, MIC_BALL.y, MIC_BALL.r)
  bg.addColorStop(0, '#6C747C')
  bg.addColorStop(0.6, '#3A4046')
  bg.addColorStop(1, '#15191D')
  ctx.beginPath()
  ctx.arc(MIC_BALL.x, MIC_BALL.y, MIC_BALL.r, 0, Math.PI * 2)
  ctx.fillStyle = bg
  ctx.fill()
  ctx.strokeStyle = '#0B0F12'
  ctx.lineWidth = 1.4
  ctx.stroke()
  /* 海绵细孔质感（固定分布） */
  ctx.save()
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4
    const rr0 = 4 + ((i * 7) % 13)
    ctx.beginPath()
    ctx.arc(MIC_BALL.x + Math.cos(a) * rr0, MIC_BALL.y + Math.sin(a) * rr0 * 0.9, 0.8, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255,255,255,0.12)'
    ctx.fill()
  }
  ctx.restore()

  /* 机身（工程塑料橙黄双色） */
  rr(ctx, x0, y0, x1 - x0, y1 - y0, 9)
  const mg = ctx.createLinearGradient(x0, y0, x1, y1)
  mg.addColorStop(0, '#FFCB52')
  mg.addColorStop(0.55, '#F0A51C')
  mg.addColorStop(1, '#C97F0C')
  ctx.fillStyle = mg
  ctx.fill()
  ctx.strokeStyle = '#4E3300'
  ctx.lineWidth = 1.8
  ctx.stroke()
  /* 两侧防滑橡胶 */
  rr(ctx, x0 - 2, 62, 5.5, 62, 2.5)
  ctx.fillStyle = '#2B3238'
  ctx.fill()
  rr(ctx, x1 - 3.5, 62, 5.5, 62, 2.5)
  ctx.fillStyle = '#2B3238'
  ctx.fill()

  /* LCD 液晶屏（42×36 mm） */
  rr(ctx, 112, 26, 42, 36, 3)
  ctx.fillStyle = emitting ? '#C9E3B8' : '#A9BAA3'
  ctx.fill()
  ctx.strokeStyle = '#33341A'
  ctx.lineWidth = 1.5
  ctx.stroke()
  if (emitting) {
    txt(ctx, 'A', 116, 32, '#2A3A26', 6, 'left', 800, 'Consolas, monospace')
    txt(ctx, db.toFixed(1), 131, 44, '#12251A', 14.5, 'center', 800, '"Consolas","Courier New",monospace')
    txt(ctx, 'dB', 151, 56, '#2A3A26', 6.5, 'right', 800)
  } else {
    txt(ctx, '- - -', 133, 43, '#3A463A', 10.5, 'center', 800, '"Consolas","Courier New",monospace')
    txt(ctx, '待机', 133, 55, '#3A463A', 6.2, 'center', 700)
  }

  /* 屏下小字与按键（控制在机身宽度 54 mm 内） */
  txt(ctx, '30~130 dB', 133, 69, 'rgba(74,50,0,0.82)', 5.8, 'center', 700)
  for (const bx of [116, 131, 146]) {
    rr(ctx, bx - 5.5, 76, 11, 6, 2)
    ctx.fillStyle = '#3D4850'
    ctx.fill()
    ctx.strokeStyle = '#1A2024'
    ctx.lineWidth = 0.7
    ctx.stroke()
  }

  /* 电源键（可点） */
  const on = emitting
  ctx.save()
  ctx.beginPath()
  ctx.arc(POWER_BTN.x, POWER_BTN.y, 11.5, 0, Math.PI * 2)
  const pbg = ctx.createRadialGradient(POWER_BTN.x - 3, POWER_BTN.y - 3, 1, POWER_BTN.x, POWER_BTN.y, 11.5)
  pbg.addColorStop(0, on ? '#5D7A66' : '#4C5862')
  pbg.addColorStop(1, on ? '#23392C' : '#20272D')
  ctx.fillStyle = pbg
  ctx.fill()
  ctx.strokeStyle = on ? '#9BE7A6' : '#0E1317'
  ctx.lineWidth = on ? 2 : 1.4
  ctx.stroke()
  /* 电源符号 */
  ctx.beginPath()
  ctx.arc(POWER_BTN.x, POWER_BTN.y + 0.5, 4.4, -Math.PI * 0.72, Math.PI * 1.22)
  ctx.strokeStyle = '#F2F7F4'
  ctx.lineWidth = 1.7
  ctx.lineCap = 'round'
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(POWER_BTN.x, POWER_BTN.y - 6)
  ctx.lineTo(POWER_BTN.x, POWER_BTN.y - 0.5)
  ctx.stroke()
  if (on) {
    ctx.shadowColor = '#69F0AE'
    ctx.shadowBlur = 10
    ctx.beginPath()
    ctx.arc(POWER_BTN.x, POWER_BTN.y, 13.5, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(105,240,174,0.45)'
    ctx.lineWidth = 2
    ctx.stroke()
  }
  ctx.restore()
  txt(ctx, '电源', POWER_BTN.x, 131, 'rgba(74,50,0,0.82)', 6.2, 'center', 700)
  /* 底部小喇叭孔 */
  for (let i = 0; i < 3; i++) {
    ctx.beginPath()
    ctx.moveTo(122, 140 + i * 2.8)
    ctx.lineTo(144, 140 + i * 2.8)
    ctx.strokeStyle = 'rgba(74,50,0,0.5)'
    ctx.lineWidth = 1.1
    ctx.stroke()
  }
}

/** 隔音耳罩：罩杯外径 Ø75 mm，展开总宽约 180 mm、总高约 170 mm */
function drawEarmuff(ctx, active) {
  const { cx, cy, rx, cupR, leftX, rightX } = EARMUFF
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.4)'
  ctx.beginPath()
  ctx.ellipse(cx, 150, 88, 6, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  /* 头带（半椭圆，从 y=−20 跨到两侧罩杯） */
  const ry = 128
  ctx.save()
  ctx.beginPath()
  ctx.ellipse(cx, cy, rx, ry, 0, Math.PI, Math.PI * 2)
  ctx.strokeStyle = '#10161A'
  ctx.lineWidth = 13
  ctx.lineCap = 'round'
  ctx.stroke()
  ctx.strokeStyle = active ? '#2E7D32' : '#39454E'
  ctx.lineWidth = 8
  ctx.stroke()
  ctx.strokeStyle = 'rgba(220,235,245,0.32)'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.ellipse(cx, cy, rx, ry - 2, 0, Math.PI * 1.06, Math.PI * 1.94)
  ctx.stroke()
  /* 头带顶部软垫 */
  rr(ctx, cx - 22, cy - ry - 8, 44, 14, 7)
  ctx.fillStyle = active ? '#43A047' : '#3D4A54'
  ctx.fill()
  ctx.strokeStyle = '#10161A'
  ctx.lineWidth = 1.3
  ctx.stroke()
  ctx.restore()

  /* 左右罩杯 */
  for (const cupX of [leftX, rightX]) {
    /* 外耳垫（厚海绵圈） */
    ctx.beginPath()
    ctx.arc(cupX, cy, cupR, 0, Math.PI * 2)
    const og = ctx.createRadialGradient(cupX - 12, cy - 12, 4, cupX, cy, cupR)
    og.addColorStop(0, '#3A454E')
    og.addColorStop(0.7, '#1E262C')
    og.addColorStop(1, '#0C1013')
    ctx.fillStyle = og
    ctx.fill()
    ctx.strokeStyle = active ? '#66BB6A' : '#070A0C'
    ctx.lineWidth = active ? 2.4 : 1.5
    if (active) {
      ctx.save()
      ctx.shadowColor = '#69F0AE'
      ctx.shadowBlur = 9
      ctx.stroke()
      ctx.restore()
    } else {
      ctx.stroke()
    }
    /* 耳垫皮纹虚线 */
    ctx.beginPath()
    ctx.setLineDash([3.2, 2.4])
    ctx.arc(cupX, cy, cupR - 5, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(210,225,235,0.22)'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.setLineDash([])
    /* 外壳圆盘 */
    ctx.beginPath()
    ctx.arc(cupX, cy, cupR - 11, 0, Math.PI * 2)
    const dg = ctx.createRadialGradient(cupX - 8, cy - 8, 2, cupX, cy, cupR - 11)
    dg.addColorStop(0, active ? '#5E8F6A' : '#63737E')
    dg.addColorStop(0.6, active ? '#2C5238' : '#303B43')
    dg.addColorStop(1, '#12181C')
    ctx.fillStyle = dg
    ctx.fill()
    ctx.strokeStyle = '#070B0E'
    ctx.lineWidth = 1.4
    ctx.stroke()
    /* 中心小标 */
    ctx.beginPath()
    ctx.arc(cupX, cy, 5.5, 0, Math.PI * 2)
    ctx.fillStyle = active ? '#A5D6A7' : '#8FA1AD'
    ctx.fill()
    ctx.strokeStyle = 'rgba(10,16,20,0.7)'
    ctx.lineWidth = 1
    ctx.stroke()
    /* 高光弧 */
    ctx.beginPath()
    ctx.arc(cupX, cy, cupR - 16, Math.PI * 1.05, Math.PI * 1.55)
    ctx.strokeStyle = 'rgba(255,255,255,0.28)'
    ctx.lineWidth = 1.6
    ctx.stroke()
  }
}

/* ================= 场景总绘制 ================= */

/* 左卡“读数”区一行提示（宽度有限，只放短句；完整说明见右侧提示框与状态栏） */
const SHORT_TIP = {
  听觉下限: '0 dB 是听觉下限，不是无声',
  极安静: '如树叶沙沙声',
  理想安静: '30~40 dB，较理想的安静环境',
  安静: '不超过 50 dB，能保证休息',
  较吵: '超过 50 dB 会影响休息',
  很吵: '超过 70 dB，会干扰工作学习',
  损伤听力: '长期 90 dB 以上伤听力',
}

function summaryText(s) {
  if (s.phase === 'build') return '按顺序点右侧卡片：声级计 → 噪声源音箱 → 隔音板 → 隔音耳罩，把器材摆到实验台'
  if (!s.on) return '点「▶ 开始测量」或声级计上的电源键：听噪声、看读数；再逐项采取防治措施'
  const src = SOURCE_MAP[s.source]
  const db = receiverDb(s.source, s.m)
  const lv = levelInfo(Math.round(db))
  const shortName = { source: '消声罩', path: '隔音板', ear: '耳罩' }
  const used = MEASURES.filter(m => s.m[m.key]).map(m => shortName[m.key])
  if (!used.length) return `未采取防治措施：${src.name} ≈ ${db} dB（${lv.word}）→ 试试声源处、传播中、人耳处三种措施`
  return `${src.name}：未防治 ${src.baseDb} dB → 已用 ${used.join(' + ')} → ${db} dB（${lv.word}）`
}

function drawScene(ctx, s, W) {
  const clock = s.clock
  const inst = s.installed
  const run = s.phase === 'run'
  const emitting = run && s.on
  const src = SOURCE_MAP[s.source]
  const db = receiverDb(s.source, s.m)
  const dbR = Math.round(db)
  const lv = levelInfo(dbR)
  const amp = dbToLevel(db, 72, 0.9, 0.02)
  /* 手机横屏（画布更宽）：SceneShell 的「动手任务」悬浮徽标在画布左上角，阶段标题右移让开 */
  const ox = W > 760 ? 112 : 0

  /* ---- 未安装的器材 / 未启用的隔音板：虚线幽灵框 ---- */
  if (!inst.meter) drawGhostBox(ctx, METER.cx, 70, 60, 164, '声级计', clock)
  if (!inst.speaker) drawGhostBox(ctx, SPK.cx, 93, 160, 115, '噪声源音箱', clock)
  if (!inst.barrier || !s.m.path) {
    drawGhostBox(ctx, BARRIER.x0 + BARRIER.w / 2, 72.5, BARRIER.w, BARRIER.h, inst.barrier ? '点「传播中」立起隔音板' : '隔音板', clock)
  }
  if (!inst.earmuff) drawGhostBox(ctx, EARMUFF.cx + 4, 65, 176, 170, '隔音耳罩', clock)

  /* ---- 声波（从音箱向右传播；有隔音板时主声波被挡住） ---- */
  if (emitting && inst.speaker) {
    const pathOn = s.m.path
    const baseR = 82
    const maxR = pathOn ? 148 : 290
    for (let k = 0; k < 4; k++) {
      const span = pathOn ? 66 : 208
      const r = baseR + ((clock * 72 + k * (span / 4)) % span)
      if (r > maxR) continue
      const a = (1 - (r - baseR) / (maxR - baseR + 10)) * 0.78 * (0.3 + 0.7 * amp)
      if (a < 0.03) continue
      ctx.save()
      ctx.beginPath()
      ctx.arc(SPK.cx, 100, r, -0.4, 0.4)
      ctx.strokeStyle = `rgba(255,176,70,${a.toFixed(3)})`
      ctx.lineWidth = 2.4
      ctx.lineCap = 'round'
      ctx.stroke()
      ctx.restore()
    }
  }

  /* ---- 器材 ---- */
  if (inst.speaker) drawSpeaker(ctx, s, emitting, amp)
  /* 声源处措施：给音箱加装“消声罩 / 禁鸣”框架 */
  if (run && inst.speaker && s.m.source) {
    ctx.save()
    rr(ctx, SPK.x0 - 5, SPK.y0 - 5, SPK.x1 - SPK.x0 + 10, SPK.y1 - SPK.y0 + 7, 9)
    ctx.fillStyle = 'rgba(18,46,28,0.22)'
    ctx.fill()
    ctx.strokeStyle = '#66BB6A'
    ctx.lineWidth = 2.2
    ctx.stroke()
    /* 四角螺栓 */
    for (const [bx, by] of [[SPK.x0 - 2, SPK.y0 - 2], [SPK.x1 + 2, SPK.y0 - 2], [SPK.x0 - 2, SPK.y1 + 0], [SPK.x1 + 2, SPK.y1 + 0]]) {
      ctx.beginPath()
      ctx.arc(bx, by, 2.6, 0, Math.PI * 2)
      ctx.fillStyle = '#A5D6A7'
      ctx.fill()
    }
    ctx.restore()
    tag(ctx, SPK.x0 - 2, 10, '声源处：消声罩 / 禁鸣  −10 dB', {
      bg: 'rgba(20,60,32,0.88)', stroke: '#66BB6A', color: '#C8E6C9', fs: 8.4, h: 19, padX: 8,
    })
  }

  if (inst.barrier && s.m.path) drawBarrier(ctx)

  /* 透过隔音板继续向右传播的残余弱声波 */
  if (emitting && inst.speaker && s.m.path) {
    for (let k = 0; k < 3; k++) {
      const r = 10 + ((clock * 44 + k * 18) % 54)
      const a = (1 - r / 66) * 0.34 * (0.3 + 0.7 * amp)
      ctx.save()
      ctx.beginPath()
      ctx.arc(BARRIER.x1 - 4, 100, r, -0.36, 0.36)
      ctx.strokeStyle = `rgba(255,176,70,${a.toFixed(3)})`
      ctx.lineWidth = 1.8
      ctx.lineCap = 'round'
      ctx.stroke()
      ctx.restore()
    }
  }

  if (inst.meter) drawMeter(ctx, s, emitting, db)
  if (inst.earmuff) {
    drawEarmuff(ctx, s.m.ear)
    if (run && s.m.ear) {
      tagCentered(ctx, EARMUFF.cx, -52, '人耳处：佩戴隔音耳罩  −20 dB', {
        bg: 'rgba(20,60,32,0.88)', stroke: '#66BB6A', color: '#C8E6C9', fs: 8.4, h: 19, padX: 8,
      })
    }
  }

  /* ---- 器材名称 ---- */
  const names = [
    ['噪声源音箱', SPK.cx, inst.speaker, run && s.m.source],
    ['隔音板（传播中）', -14, inst.barrier && s.m.path, run && s.m.path],
    ['声级计（听音位）', METER.cx, inst.meter, false],
    ['隔音耳罩（人耳处）', EARMUFF.cx, inst.earmuff, run && s.m.ear],
  ]
  for (const [nm, nx, ok, active] of names) {
    txt(ctx, nm, nx, 174, active ? '#C8E6C9' : ok ? '#B0BEC5' : 'rgba(144,164,174,0.42)', 10.2, 'center', 800)
  }
  txt(ctx, '声级计放在听音位（人耳处）· 戴耳罩后读数为进入人耳的等效声级 · 数值为示例约值', 0, 194, '#78909C', 8.4, 'center', 600)

  /* ---- 顶部阶段标题 ---- */
  const count = ORDER.filter(k => inst[k]).length
  const head = s.phase === 'build'
    ? `① 装器材（${count}/4）：按顺序点右侧器材台卡片`
    : emitting
      ? '② 测量中：切换噪声源、逐项采取防治措施，看声级计读数'
      : '② 点「▶ 开始测量」或声级计上的电源键'
  txt(ctx, head, -344 + ox, -214, '#E8F1F6', 13, 'left', 800)
  txt(
    ctx,
    s.phase === 'build'
      ? '装配顺序：声级计 → 噪声源音箱 → 隔音板 → 隔音耳罩'
      : '声源处（防止噪声产生）→ 传播中（阻断传播）→ 人耳处（防止进入人耳）· 1 cm = 10 px',
    -344 + ox, -194, '#90A4AE', 9.4, 'left', 600,
  )
  tagRight(ctx, 344, -222, emitting ? '● 测量中' : '○ 未测量', {
    bg: emitting ? 'rgba(27,94,32,0.55)' : 'rgba(38,50,56,0.7)',
    stroke: emitting ? '#66BB6A' : 'rgba(120,144,156,0.5)',
    color: emitting ? '#B9F6CA' : '#90A4AE',
    fs: 9.6, h: 19,
  })

  /* ---- 左卡：声级计读数（大字 + 色带） ---- */
  rr(ctx, -344, -160, 320, 102, 9)
  ctx.fillStyle = 'rgba(8,14,18,0.74)'
  ctx.fill()
  ctx.strokeStyle = emitting ? lv.color : 'rgba(120,160,185,0.35)'
  ctx.lineWidth = emitting ? 1.6 : 1.1
  ctx.stroke()
  txt(ctx, '📟 声级计读数（听音位）', -334, -147, '#90A4AE', 8.4, 'left', 700)
  txt(ctx, src.name, -34, -147, src.color, 8.6, 'right', 800)
  if (emitting) {
    txt(ctx, db.toFixed(1), -334, -113, lv.color, 29, 'left', 800, '"Consolas","Courier New",monospace')
    txt(ctx, 'dB', -258, -103, lv.color, 12, 'left', 800)
    txt(ctx, lv.word, -208, -119, lv.color, 14.5, 'left', 800)
    txt(ctx, SHORT_TIP[lv.word] || '', -208, -101, '#90A4AE', 7.3, 'left', 600)
  } else {
    txt(ctx, '--.-', -334, -113, '#78909C', 29, 'left', 800, '"Consolas","Courier New",monospace')
    txt(ctx, 'dB', -258, -103, '#78909C', 12, 'left', 800)
    txt(ctx, '待测量', -208, -119, '#B0BEC5', 14.5, 'left', 800)
    txt(ctx, '点「▶ 开始测量」或声级计电源键', -208, -101, '#78909C', 7.6, 'left', 600)
  }
  /* 色带 0~120 dB */
  const bx0 = -334
  const bx1 = -34
  const by0 = -84
  const bh = 8
  const bw = bx1 - bx0
  const dbx = d => bx0 + (clamp(d, 0, 120) / 120) * bw
  ctx.save()
  rr(ctx, bx0, by0, bw, bh, 4)
  ctx.clip()
  for (const z of DB_STRIP) {
    ctx.fillStyle = z.color
    ctx.fillRect(dbx(z.from), by0, dbx(z.to) - dbx(z.from) + 0.5, bh)
  }
  ctx.restore()
  rr(ctx, bx0, by0, bw, bh, 4)
  ctx.strokeStyle = 'rgba(144,164,174,0.5)'
  ctx.lineWidth = 0.9
  ctx.stroke()
  if (emitting) {
    const px = dbx(db)
    ctx.beginPath()
    ctx.moveTo(px, by0 - 2)
    ctx.lineTo(px, by0 + bh + 2)
    ctx.strokeStyle = '#FFFFFF'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(px, by0 + bh / 2, 5, 0, Math.PI * 2)
    ctx.fillStyle = '#FFFFFF'
    ctx.fill()
    ctx.strokeStyle = '#263238'
    ctx.lineWidth = 1.6
    ctx.stroke()
  }
  for (const [d, al] of [[0, 'left'], [50, 'center'], [70, 'center'], [90, 'center'], [120, 'right']]) {
    const px = d === 0 ? bx0 : d === 120 ? bx1 : dbx(d)
    txt(ctx, d === 0 ? '0' : d === 120 ? '120 dB' : String(d), px, -68, '#78909C', 6.8, al, 700)
  }

  /* ---- 右卡：三条控制途径状态 + 计算 ---- */
  rr(ctx, 0, -160, 344, 102, 9)
  ctx.fillStyle = 'rgba(14,24,30,0.76)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,160,185,0.35)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  txt(ctx, '🛡 三条控制途径（已采取措施）', 12, -147, '#90A4AE', 8.4, 'left', 700)
  txt(ctx, `未防治 ${src.baseDb} dB`, 334, -147, src.color, 8.4, 'right', 800)
  MEASURES.forEach((m, i) => {
    const tx = 12 + i * 112
    const on = s.m[m.key]
    rr(ctx, tx, -136, 100, 54, 6)
    ctx.fillStyle = on ? 'rgba(22,44,34,0.92)' : 'rgba(20,32,40,0.9)'
    ctx.fill()
    ctx.strokeStyle = on ? m.color : 'rgba(120,160,185,0.3)'
    ctx.lineWidth = on ? 1.5 : 1
    ctx.stroke()
    txt(ctx, `${i + 1} ${m.zone}`, tx + 8, -126, on ? m.color : '#90A4AE', 8.4, 'left', 800)
    txt(ctx, m.name, tx + 8, -112, on ? '#E8F1F6' : '#B0BEC5', 8.4, 'left', 800)
    txt(ctx, on ? `−${m.cut} dB ✓` : '未使用', tx + 8, -96, on ? m.color : '#607D8B', on ? 9.4 : 8.2, 'left', 800)
  })
  if (emitting) {
    const parts = [String(src.baseDb)]
    MEASURES.forEach(m => { if (s.m[m.key]) parts.push(`−${m.cut}`) })
    txt(ctx, parts.length > 1 ? `计算：${parts.join(' ')} = ${db} dB（示例约值）` : `尚未采取防治措施：读数 ${db} dB（示例约值）`, 12, -70, '#CFD8DC', 8.4, 'left', 700)
  } else if (run) {
    txt(ctx, '先「▶ 开始测量」，再逐项采取措施，看读数下降多少', 12, -70, '#90A4AE', 8.4, 'left', 600)
  } else {
    txt(ctx, '装好器材后：听噪声 → 看声级计读数 → 逐项采取防治措施', 12, -70, '#90A4AE', 8.4, 'left', 600)
  }

  /* ---- 底部结论 chip ---- */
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

export default function NbSoundNoiseLab() {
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
    installed: { meter: false, speaker: false, barrier: false, earmuff: false },
    msg: INIT_MSG,
    on: false,
    source: 'traffic',
    m: { source: false, path: false, ear: false },
    rows: [],
    clock: 0,
  })

  function getTone() {
    if (!toneRef.current) toneRef.current = createNoiseTone()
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
      s.clock = now / 1000
      draw(ctx, R.current)

      /* 音效同步：只有点过「开始测量」/切换声源等手势 unlock 后才会真正响 */
      const tone = toneRef.current
      if (tone) {
        if (s.phase === 'run' && s.on) {
          const src = SOURCE_MAP[s.source]
          const lv = dbToLevel(receiverDb(s.source, s.m), 72, 0.9, 0.02)
          const cutoff = s.m.ear ? 800 : s.m.path ? 3500 : 6000
          if (src.kind === 'music') {
            tone.setNoise(0)
            tone.setTone('triangle', melodyFreq(s.clock), lv)
          } else {
            tone.setTone('sine', 440, 0)
            tone.setNoise(lv, cutoff)
          }
        } else {
          tone.stop()
        }
      }

      const key = [
        s.phase,
        ORDER.map(k => (s.installed[k] ? 1 : 0)).join(''),
        s.on ? 1 : 0, s.source,
        MEASURES.map(m => (s.m[m.key] ? 1 : 0)).join(''),
        s.rows.map(r => `${r.key}:${r.seen}`).join(','), s.msg,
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

  function draw(ctx, R) {
    const s = S_.current
    const W = R.W
    const H = R.H
    drawNbBackdrop(ctx, W, H, { spotY: H * 0.44, floorY: H * 0.79 })
    ctx.save()
    ctx.translate(W / 2, H / 2)
    drawBackdrop(ctx, W, H)
    drawScene(ctx, s, W)
    ctx.restore()
  }

  /* ---------------- 操作 ---------------- */

  function upsertRow(key, op, seen, note) {
    const rows = S_.current.rows
    const i = rows.findIndex(r => r.key === key)
    const row = { key, op, seen, note }
    if (i >= 0) rows[i] = row
    else rows.push(row)
  }

  function installPart(key) {
    const s = S_.current
    if (s.phase !== 'build' || s.installed[key]) return
    const next = ORDER.find(k => !s.installed[k])
    if (key !== next) {
      const a = PART_INFO[key].name
      const b = PART_INFO[next].name
      s.msg = `「${a}」先等等：要先装「${b}」（第 ${ORDER.indexOf(next) + 1} 个）。顺序是 声级计 → 噪声源音箱 → 隔音板 → 隔音耳罩。`
      bump()
      return
    }
    s.installed[key] = true
    const left = ORDER.filter(k => !s.installed[k])
    if (key === 'meter') {
      s.msg = '✓ 声级计放好了（机身 54×136 mm，加 Ø40 mm 防风海绵球总高约 18 cm）：放在听音位，话筒对着声源，读数单位是 dB。'
    } else if (key === 'speaker') {
      s.msg = '✓ 噪声源音箱（160×115 mm）放好了：能模拟交通噪声（70 dB）、施工电钻（80 dB）、广场音响（65 dB）——读数指未防治时。'
    } else if (key === 'barrier') {
      s.msg = '✓ 隔音板（演示件 180×155 mm）备好了：测量时点「传播中」把它立在声源和听音位之间，阻断噪声传播。'
    } else {
      s.msg = '✓ 隔音耳罩（罩杯 Ø75 mm）放好了：测量时点「人耳处」戴上它，防止噪声进入人耳。器材齐了！点「▶ 开始测量」。'
    }
    if (!left.length) s.phase = 'run'
    bump()
  }

  function togglePower() {
    const s = S_.current
    if (s.phase !== 'run') return
    getTone().unlock()
    s.on = !s.on
    const src = SOURCE_MAP[s.source]
    const db = receiverDb(s.source, s.m)
    const lv = levelInfo(Math.round(db))
    const any = MEASURES.some(m => s.m[m.key])
    if (s.on) {
      s.msg = any
        ? `🔊 开始测量：${src.name}，保留已选措施后读数 ${db.toFixed(1)} dB（${lv.word}）。${lv.tip}。`
        : `🔊 开始测量：${src.name}，未采取防治措施时读数 ${db.toFixed(1)} dB（${lv.word}）。${src.desc}。点下面三项措施逐一试试。`
    } else {
      s.msg = '停止测量：声级计回到待机状态。'
    }
    bump()
  }

  function setSource(k) {
    const s = S_.current
    if (s.phase !== 'run' || s.source === k || !SOURCE_MAP[k]) return
    s.source = k
    s.rows = []
    const src = SOURCE_MAP[k]
    if (s.on) {
      getTone().unlock()
      const db = receiverDb(k, s.m)
      const lv = levelInfo(Math.round(db))
      const any = MEASURES.some(m => s.m[m.key])
      s.msg = `已换成「${src.name}」：${src.desc}。未防治读数 ${src.baseDb} dB${any ? `，保留当前措施后为 ${db.toFixed(1)} dB（${lv.word}）` : `（${lv.word}）`}。记录表已清空，重新逐项试一试。`
    } else {
      s.msg = `已选择「${src.name}」（未防治约 ${src.baseDb} dB）。点「▶ 开始测量」听一听、看读数。`
    }
    bump()
  }

  function toggleMeasure(k) {
    const s = S_.current
    if (s.phase !== 'run') return
    const m = MEASURE_MAP[k]
    if (!m) return
    const before = receiverDb(s.source, s.m)
    const next = { ...s.m, [k]: !s.m[k] }
    s.m = next
    const after = receiverDb(s.source, s.m)
    if (s.on) {
      getTone().unlock()
      if (next[k]) {
        if (k === 'source') {
          s.msg = `声源处：给噪声源加消声罩 / 禁鸣（${m.how}）→ 读数 ${before.toFixed(1)} → ${after.toFixed(1)} dB（降低约 ${m.cut} dB）。`
        } else if (k === 'path') {
          s.msg = `传播中：立起隔音板（${m.how}）→ 读数 ${before.toFixed(1)} → ${after.toFixed(1)} dB（降低约 ${m.cut} dB）。隔音板只能减弱，不能完全消除。`
        } else {
          s.msg = `人耳处：戴上隔音耳罩（${m.how}）→ 进入人耳的等效声级 ${before.toFixed(1)} → ${after.toFixed(1)} dB（降低约 ${m.cut} dB）。耳罩不让声源停止振动。`
        }
        upsertRow(k, `${m.zone} · ${m.name}`, `${before.toFixed(1)} → ${after.toFixed(1)} dB`, `${m.how}（−${m.cut} dB）`)
      } else {
        s.msg = `已撤销「${m.name}」（${m.zone}）：读数 ${before.toFixed(1)} → ${after.toFixed(1)} dB（回升 ${m.cut} dB）。`
      }
    } else {
      s.msg = next[k]
        ? `已选择「${m.name}」（${m.zone} · ${m.how}）；点「▶ 开始测量」看读数变化。`
        : `已撤销「${m.name}」；点「▶ 开始测量」看读数。`
    }
    bump()
  }

  function resetAll() {
    const s = S_.current
    s.phase = 'build'
    s.installed = { meter: false, speaker: false, barrier: false, earmuff: false }
    s.msg = INIT_MSG
    s.on = false
    s.source = 'traffic'
    s.m = { source: false, path: false, ear: false }
    s.rows = []
    if (toneRef.current) toneRef.current.stop()
    lastKey.current = ''
    bump()
  }

  /* ---------------- 画布指针（点声级计电源键） ---------------- */

  function toDesign(ev) {
    const c = canvasRef.current
    const rect = c.getBoundingClientRect()
    const k = R_.current.k || 1
    return {
      x: (ev.clientX - rect.left) / k - R_.current.W / 2,
      y: (ev.clientY - rect.top) / k - R_.current.H / 2,
    }
  }

  function nearPower(pt) {
    return Math.hypot(pt.x - POWER_BTN.x, pt.y - POWER_BTN.y) <= 17
  }

  function onDown(ev) {
    const s = S_.current
    if (s.phase !== 'run') return
    const pt = toDesign(ev)
    if (nearPower(pt)) {
      ev.preventDefault()
      togglePower()
    }
  }

  function onMove(ev) {
    const c = canvasRef.current
    if (!c) return
    const s = S_.current
    c.style.cursor = s.phase === 'run' && nearPower(toDesign(ev)) ? 'pointer' : 'default'
  }

  /* ---------------- 右侧器材台 ---------------- */

  const s = S_.current
  const inst = s.installed
  const nextPart = ORDER.find(k => !inst[k])
  const compactSide = compact && !portrait
  const primarySmall = compact ? { fontSize: 10.5, padding: '6px 4px' } : null
  const rows = s.rows
  const has = k => rows.some(r => r.key === k)
  const done = has('source') && has('path') && has('ear')
  const src = SOURCE_MAP[s.source]
  const db = receiverDb(s.source, s.m)
  const reduced = reducedDb(s.source, s.m)
  const lv = levelInfo(Math.round(db))
  const count = ORDER.filter(k => inst[k]).length
  const statusHeading = s.phase === 'build'
    ? `装配进度 ${count}/4`
    : s.on
      ? '🔊 正在测量'
      : '✓ 已装好 · 未测量'

  return (
    <div className="nbn" style={{ ...styles.wrap, ...(compact && portrait ? styles.wrapStack : null) }}>
      <div className="nbn-canvas" style={{ ...styles.pane, ...(compact && portrait ? styles.paneStack : null) }}>
        <div style={styles.canvasWrap}>
          <canvas
            ref={canvasRef}
            style={styles.canvas}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerLeave={() => {
              const c = canvasRef.current
              if (c) c.style.cursor = 'default'
            }}
          />
        </div>
      </div>

      <aside
        className="nbn-bench"
        style={{
          ...styles.bench,
          ...(compact ? (portrait ? styles.benchStack : styles.benchCompact) : null),
        }}
      >
        <div style={styles.benchHead}>
          <span style={{ ...styles.benchTitle, ...(compact ? { fontSize: 12 } : null) }}>🧰 器材台</span>
          <span style={{ ...styles.benchSub, ...(compact ? { fontSize: 9 } : null) }}>
            {s.phase === 'build' ? (compact ? '按顺序点卡片装配' : '按顺序点卡片装到实验台') : (compact ? '切换声源 / 采取措施' : '切换声源、逐项采取防治措施')}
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
                className={`nbn-part${on ? ' is-on' : ''}${isNext ? ' is-next' : ''}`}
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
              className="nbn-primary"
              data-act="power"
              style={{ ...styles.primary, ...(s.on ? styles.primaryStop : null), ...primarySmall }}
              onClick={togglePower}
            >
              {s.on ? '⏹ 停止测量' : '▶ 开始测量'}
            </button>

            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🔊 噪声源（切换情境）</span>
                <b style={{ ...styles.ctlVal, color: src.color, ...(compact ? { fontSize: 10 } : null) }}>未防治 {src.baseDb} dB</b>
              </div>
              <div style={{ ...styles.srcGrid, ...(compact ? { gap: 3 } : null) }}>
                {NOISE_SOURCES.map(o => {
                  const on = s.source === o.key
                  return (
                    <button
                      key={o.key}
                      type="button"
                      data-source={o.key}
                      className={`nbn-src${on ? ' is-on' : ''}`}
                      style={{
                        ...styles.srcBtn,
                        ...(compact ? { fontSize: 8.6, padding: '4px 1px' } : null),
                        ...(on ? { border: `1px solid ${o.color}`, background: '#FFF8EF', color: '#263238', fontWeight: 800 } : null),
                      }}
                      onClick={() => setSource(o.key)}
                      title={o.desc}
                    >
                      {compact ? `${o.short} ${o.baseDb}` : `${o.short} ${o.baseDb} dB`}
                    </button>
                  )
                })}
              </div>
            </div>

            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🛡 防治措施（逐项采取）</span>
                <span style={{ fontSize: compact ? 8 : 8.8, color: '#90A4AE' }}>示例约值</span>
              </div>
              <div style={styles.methodList}>
                {MEASURES.map((m, i) => {
                  const on = s.m[m.key]
                  return (
                    <button
                      key={m.key}
                      type="button"
                      data-m={m.key}
                      className={`nbn-method${on ? ' is-on' : ''}`}
                      style={{
                        ...styles.methodBtn,
                        ...(compact ? { fontSize: 9, padding: '4px 5px' } : null),
                        ...(on ? { border: `1.5px solid ${m.color}`, background: '#F1F8E9', color: '#1B5E20' } : null),
                      }}
                      onClick={() => toggleMeasure(m.key)}
                      title={`${m.zone}：${m.name}（${m.how}，约 −${m.cut} dB）。例：${m.examples}`}
                    >
                      <span style={{ textAlign: 'left' }}>
                        {`${i + 1} ${m.zone} · ${m.name}`}
                        {!compact && <em style={{ fontStyle: 'normal', color: '#90A4AE', fontSize: 8.4, marginLeft: 4 }}>{m.how}</em>}
                      </span>
                      <b style={{ color: on ? '#1B5E20' : '#546E7A', whiteSpace: 'nowrap' }}>
                        {on ? `−${m.cut} dB ✓` : `−${m.cut} dB`}
                      </b>
                    </button>
                  )
                })}
              </div>
            </div>

            <div style={styles.readRow}>
              {[
                { label: '未防治读数', value: `${src.baseDb}.0 dB`, color: '#455A64' },
                { label: '已减弱', value: `${reduced} dB`, color: '#2E7D32' },
                { label: '声级等级', value: lv.word, color: lv.color },
              ].map(c => (
                <div key={c.label} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8.5 } : null) }}>
                  <span>{c.label}</span>
                  <b style={{ color: c.color, fontSize: compact ? 10 : 12 }}>{c.value}</b>
                </div>
              ))}
            </div>

            {!compact && (
              <div style={styles.tipBox}>
                💡 三条途径：<b>声源处</b>（防止产生）→ <b>传播中</b>（阻断传播）→ <b>人耳处</b>（防止进入）。dB 是对数单位：降低 10 dB ≈ 声音强度变为 1/10；隔音板只能减弱不能完全消除；0 dB 是听觉下限，不是没有声音。
              </div>
            )}

            <div style={styles.tableBox}>
              <div style={styles.tableTitle}>📒 观察记录</div>
              <table style={{ ...styles.table, ...(compact ? { fontSize: 9 } : null) }}>
                <thead>
                  <tr>
                    <th style={styles.th}>采取的措施</th>
                    <th style={styles.th}>读数变化</th>
                    {!compact && <th style={styles.th}>说明</th>}
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={compact ? 2 : 3} style={styles.tdEmpty}>
                        点「▶ 开始测量」后，逐项采取防治措施 → 记录读数变化
                      </td>
                    </tr>
                  )}
                  {rows.map(r => (
                    <tr key={r.key}>
                      <td style={{ ...styles.td, fontWeight: 700, color: '#37474F' }}>{r.op}</td>
                      <td style={{ ...styles.td, color: '#E65100', fontWeight: 700 }}>{r.seen}</td>
                      {!compact && <td style={{ ...styles.td, color: '#2E7D32' }}>{r.note}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {done && (
              <div style={styles.conclusion} data-role="conclusion">
                <b style={{ color: '#2E7D32' }}>结论：</b>控制噪声的三种途径——① 声源处：防止噪声产生（消声器、禁止鸣笛）；② 传播中：阻断噪声传播（隔音墙、绿化带）；③ 人耳处：防止噪声进入人耳（耳塞、耳罩）。隔音墙只能减弱不能完全消除；0 dB 不是没有声音，而是听觉下限。
              </div>
            )}
          </>
        )}

        <button type="button" className="nbn-reset" style={styles.resetBtn} onClick={resetAll}>↺ 重新开始</button>
      </aside>
    </div>
  )
}

/* ================= 卡片缩略图 ================= */

function drawThumb(ctx, kind) {
  ctx.clearRect(0, 0, 96, 44)
  if (kind === 'meter') {
    /* 防风海绵球 */
    ctx.beginPath()
    ctx.arc(48, 6.5, 5, 0, Math.PI * 2)
    ctx.fillStyle = '#2E3439'
    ctx.fill()
    ctx.fillStyle = '#4A5560'
    ctx.fillRect(46.5, 10, 3, 4)
    /* 橙黄机身 */
    ctx.fillStyle = '#E8A81A'
    ctx.beginPath()
    ctx.roundRect(36, 13, 24, 27, 4)
    ctx.fill()
    ctx.strokeStyle = '#4E3300'
    ctx.lineWidth = 1.2
    ctx.stroke()
    ctx.fillStyle = '#C9E3B8'
    ctx.beginPath()
    ctx.roundRect(39, 16, 18, 11, 1.5)
    ctx.fill()
    ctx.strokeStyle = '#33341A'
    ctx.lineWidth = 0.8
    ctx.stroke()
    ctx.fillStyle = '#12251A'
    ctx.font = '800 7px monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('65', 48, 21.5)
    ctx.beginPath()
    ctx.arc(48, 33, 2.8, 0, Math.PI * 2)
    ctx.fillStyle = '#34424C'
    ctx.fill()
  } else if (kind === 'speaker') {
    ctx.fillStyle = '#4A382C'
    ctx.beginPath()
    ctx.roundRect(22, 8, 52, 30, 3)
    ctx.fill()
    ctx.strokeStyle = '#1A120C'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(48, 15, 4, 0, Math.PI * 2)
    ctx.fillStyle = '#3A322B'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(48, 28, 10, 0, Math.PI * 2)
    ctx.fillStyle = '#2A1E16'
    ctx.fill()
    ctx.strokeStyle = '#6D5645'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(48, 28, 4, 0, Math.PI * 2)
    ctx.fillStyle = '#B7A896'
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,183,77,0.9)'
    ctx.lineWidth = 1.5
    for (const r of [7, 12]) {
      ctx.beginPath()
      ctx.arc(74, 24, r, -0.5, 0.5)
      ctx.stroke()
    }
  } else if (kind === 'barrier') {
    ctx.fillStyle = '#4C5E6B'
    ctx.beginPath()
    ctx.roundRect(25, 4, 46, 36, 2)
    ctx.fill()
    ctx.strokeStyle = '#0C1216'
    ctx.lineWidth = 1.2
    ctx.stroke()
    ctx.fillStyle = '#1D2A33'
    ctx.fillRect(28, 7, 40, 5)
    ctx.fillStyle = 'rgba(200,224,240,0.5)'
    for (let y = 17; y < 37; y += 4) {
      for (let x = 30; x < 67; x += 4) {
        ctx.beginPath()
        ctx.arc(x + ((y - 17) / 4) % 2 * 2, y, 0.8, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  } else {
    /* earmuff */
    ctx.strokeStyle = '#39454E'
    ctx.lineWidth = 4.5
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.ellipse(48, 30, 18, 24, 0, Math.PI, Math.PI * 2)
    ctx.stroke()
    for (const cx of [30, 66]) {
      ctx.beginPath()
      ctx.arc(cx, 30, 8, 0, Math.PI * 2)
      ctx.fillStyle = '#1E262C'
      ctx.fill()
      ctx.strokeStyle = '#5A6670'
      ctx.lineWidth = 1.3
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(cx, 30, 4, 0, Math.PI * 2)
      ctx.fillStyle = '#6B7A85'
      ctx.fill()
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
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 1,
    border: '1px solid #DDE5ED',
    background: '#FAFCFE',
    color: '#37474F',
    borderRadius: 8,
    padding: '4px 5px 4px',
    fontSize: 10.5,
    fontWeight: 700,
    cursor: 'pointer',
    position: 'relative',
    fontFamily: 'inherit',
    lineHeight: 1.25,
  },
  palCardOn: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 1,
    border: '1px solid #A5D6A7',
    background: '#F1F8E9',
    color: '#2E7D32',
    borderRadius: 8,
    padding: '4px 5px 4px',
    fontSize: 10.5,
    fontWeight: 700,
    cursor: 'pointer',
    position: 'relative',
    fontFamily: 'inherit',
    lineHeight: 1.25,
  },
  palCardSmall: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 0,
    border: '1px solid #DDE5ED',
    background: '#FAFCFE',
    color: '#37474F',
    borderRadius: 7,
    padding: '2px 3px 1px',
    fontSize: 9,
    lineHeight: 1.12,
    fontWeight: 700,
    cursor: 'pointer',
    position: 'relative',
    fontFamily: 'inherit',
  },
  palCardOnSmall: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 0,
    border: '1px solid #A5D6A7',
    background: '#F1F8E9',
    color: '#2E7D32',
    borderRadius: 7,
    padding: '2px 3px 1px',
    fontSize: 9,
    lineHeight: 1.12,
    fontWeight: 700,
    cursor: 'pointer',
    position: 'relative',
    fontFamily: 'inherit',
  },
  palCardNext: {
    border: '1px solid #FFB74D',
    background: '#FFF8EF',
    boxShadow: '0 0 0 2px rgba(255,152,0,0.16)',
  },
  palName: { textAlign: 'center', whiteSpace: 'nowrap' },
  thumb: { width: '100%', height: 'auto', aspectRatio: '96 / 44', display: 'block', pointerEvents: 'none' },
  thumbSmall: { width: 'auto', height: 22, aspectRatio: '96 / 44', display: 'block', margin: '0 auto', pointerEvents: 'none' },
  buildStatus: {
    background: '#F8FAFC',
    border: '1px solid #E3EAF2',
    borderRadius: 8,
    padding: '6px 8px',
    fontSize: 10.2,
    lineHeight: 1.55,
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
  },
  primary: {
    width: '100%',
    border: '1px solid #FB8C00',
    background: '#FFF3E0',
    color: '#E65100',
    borderRadius: 8,
    padding: '8px 6px',
    fontSize: 12.5,
    fontWeight: 800,
    cursor: 'pointer',
    fontFamily: 'inherit',
    flexShrink: 0,
  },
  primaryStop: { border: '1px solid #EF5350', background: '#FFEBEE', color: '#C62828' },
  ctlBox: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    background: '#F8FAFC',
    border: '1px solid #E3EAF2',
    borderRadius: 8,
    padding: '5px 7px 6px',
  },
  ctlHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  ctlLabel: { fontSize: 10.2, fontWeight: 800, color: '#37474F' },
  ctlVal: { fontSize: 10.2, fontWeight: 800 },
  srcGrid: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 },
  srcBtn: {
    border: '1px solid #CFD8DC',
    background: '#FFFFFF',
    color: '#546E7A',
    borderRadius: 6,
    padding: '5px 1px',
    fontSize: 9.2,
    fontWeight: 700,
    cursor: 'pointer',
    fontFamily: 'inherit',
    whiteSpace: 'nowrap',
  },
  methodList: { display: 'flex', flexDirection: 'column', gap: 4 },
  methodBtn: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
    width: '100%',
    border: '1px solid #CFD8DC',
    background: '#FFFFFF',
    color: '#455A64',
    borderRadius: 6,
    padding: '5px 6px',
    fontSize: 9.8,
    fontWeight: 700,
    cursor: 'pointer',
    fontFamily: 'inherit',
    boxSizing: 'border-box',
  },
  readRow: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 },
  readCard: { display: 'flex', flexDirection: 'column', gap: 2, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '4px 6px', fontSize: 9.5, color: '#78909C', minWidth: 0 },
  tipBox: {
    fontSize: 10,
    color: '#6A4A12',
    background: '#FFF8E1',
    border: '1px solid #FFE082',
    borderRadius: 8,
    padding: '5px 8px',
    lineHeight: 1.55,
  },
  tableBox: { display: 'flex', flexDirection: 'column', gap: 4 },
  tableTitle: { fontSize: 11, fontWeight: 800, color: '#1565C0' },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: 10, tableLayout: 'fixed' },
  th: {
    background: '#EAF2FC',
    color: '#1565C0',
    fontWeight: 800,
    padding: '4px 2px',
    border: '1px solid #C9DAF0',
    textAlign: 'center',
    whiteSpace: 'nowrap',
  },
  td: { padding: '3px 2px', border: '1px solid #DDE6F0', textAlign: 'center', whiteSpace: 'normal', wordBreak: 'break-all', lineHeight: 1.35 },
  tdEmpty: { padding: '7px 6px', border: '1px solid #DDE6F0', textAlign: 'center', color: '#90A4AE', fontSize: 9.8, lineHeight: 1.5, whiteSpace: 'normal' },
  conclusion: {
    background: '#F1F8E9',
    border: '1px solid #C5E1A5',
    borderRadius: 8,
    padding: '7px 9px',
    fontSize: 10.2,
    lineHeight: 1.6,
    color: '#2E4A1A',
  },
  resetBtn: {
    width: '100%',
    marginTop: 'auto',
    border: '1px solid #CFD8DC',
    background: '#FAFCFE',
    color: '#455A64',
    borderRadius: 8,
    padding: '7px 6px',
    fontSize: 11.5,
    fontWeight: 700,
    cursor: 'pointer',
    fontFamily: 'inherit',
    flexShrink: 0,
  },
}