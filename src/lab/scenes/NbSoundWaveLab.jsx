import { useEffect, useRef, useState } from 'react'
import { useCompactUI } from '../utils/compactUI'
import { chip } from './brownianRig'
import { drawNbBackdrop } from './nbOpticsRealKit'
import {
  WAVE_TYPES, WAVE_MAP, waveSample, periodMs, wavelengthM, pitchWord, clamp,
} from './soundWaveModel'
import { createWaveTone } from './waveTone'

/**
 * NbSoundWaveLab — 「声波可视化与发声」Tab2 自己动手 · 写实器材实验台（720×480 设计画布，1 cm = 10 px）
 *
 * 器材（按实物尺寸折算，桌面 y = 150）：
 *   - 数字示波器 260×116 mm（屏幕 148×90 mm，CH1 输入端接话筒；右侧 4 个旋钮 + BNC 输入口 + 电源灯）
 *   - 音频信号发生器 100×80 mm（数码显示频率、旋钮、拨动式电源开关（可点机身电源键）、红/黑输出接线柱）
 *   - 扬声器（桌面音箱）90×90 mm（纸盆朝前，发声时纸盆随振幅振动，向右辐射声波弧）
 *   - 桌面话筒（高约 85 mm，底座 + 支杆 + 话筒头，拾音指示灯）
 *
 * 流程：
 *   ① 装配：按 示波器 → 信号发生器 → 扬声器 → 话筒 的顺序点右侧器材卡片（乱序会提示），装好自动进入运行
 *   ② 发声：点「▶ 发声」或点机身上的电源键 → 扬声器发声、示波器显示波形
 *   ③ 调参数：频率滑块 110~880 Hz（改音调）/ 振幅滑块 0~100%（改响度）/ 波形切换（改音色）/
 *      拍频开关 + Δf 1~10 Hz（双声源叠加，示波器显示拍频包络，声音忽强忽弱）
 *   ④ 观察记录表 + 结论（频率→音调、振幅→响度、波形→音色）
 *
 * 口径统一在 soundWaveModel.js，音效在 waveTone.js。
 */

const DESIGN_W = 720
const DESIGN_H = 480
const FONT = '"PingFang SC","Microsoft YaHei",system-ui"'
const DESK_Y = 150

/* ===== 器材几何（设计坐标，1 cm = 10 px） ===== */
const GEN = { x0: -336, x1: -236, y0: 70, y1: 150 }
const SPK = { x0: -206, x1: -116, y0: 60, y1: 150, cx: -161, cy: 104 }
const SCOPE = { x0: 46, x1: 306, y0: 34, y1: 150, sx: 58, sy: 46, sw: 148, sh: 90 }
const MIC_CX = -62
const POWER_BTN = { x: -252, y: 128, r: 12 }
const GEN_OUT_R = { x: -316, y: 132 }
const GEN_OUT_B = { x: -304, y: 132 }

const ORDER = ['scope', 'gen', 'speaker', 'mic']
const PART_INFO = {
  scope: { name: '示波器', tip: '260×116 mm，放右边，CH1 用来接话筒' },
  gen: { name: '信号发生器', tip: '100×80 mm，放左边，驱动扬声器' },
  speaker: { name: '扬声器', tip: '90×90 mm 声源，接信号发生器输出端' },
  mic: { name: '话筒', tip: '高约 93 mm，拾音后接示波器 CH1' },
}
const INIT_MSG = '先把「示波器」放到实验台右边（第 1 个器材）。顺序：示波器 → 信号发生器 → 扬声器 → 话筒。'

/* ===== 通用小工具 ===== */
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

function txt(ctx, text, x, y, color, fs = 10, align = 'left', weight = 700) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${FONT}`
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

function casing(ctx, x, y, w, h, r, top = '#5D6E79', bot = '#222C33') {
  ctx.save()
  rr(ctx, x, y, w, h, r)
  const g = ctx.createLinearGradient(0, y, 0, y + h)
  g.addColorStop(0, top)
  g.addColorStop(1, bot)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#0C1216'
  ctx.lineWidth = 1.6
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x + r, y + 3.5)
  ctx.lineTo(x + w - r, y + 3.5)
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.restore()
}

function knob(ctx, x, y, r, ang = -0.8) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.15, x, y, r)
  g.addColorStop(0, '#EDF2F5')
  g.addColorStop(0.62, '#8C9CA7')
  g.addColorStop(1, '#37444D')
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#141B20'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x + Math.cos(ang) * r * 0.22, y + Math.sin(ang) * r * 0.22)
  ctx.lineTo(x + Math.cos(ang) * r * 0.82, y + Math.sin(ang) * r * 0.82)
  ctx.strokeStyle = '#F7FAFC'
  ctx.lineWidth = 1.5
  ctx.stroke()
}

function drawGrid(ctx, x, y, w, h, cols, rows, color = 'rgba(110,220,160,0.2)') {
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = 0.8
  for (let i = 1; i < cols; i++) {
    const xx = x + (w * i) / cols
    ctx.beginPath()
    ctx.moveTo(xx, y)
    ctx.lineTo(xx, y + h)
    ctx.stroke()
  }
  for (let j = 1; j < rows; j++) {
    const yy = y + (h * j) / rows
    ctx.beginPath()
    ctx.moveTo(x, yy)
    ctx.lineTo(x + w, yy)
    ctx.stroke()
  }
  ctx.strokeStyle = 'rgba(150,240,190,0.32)'
  ctx.lineWidth = 0.9
  ctx.beginPath()
  ctx.moveTo(x, y + h / 2)
  ctx.lineTo(x + w, y + h / 2)
  ctx.stroke()
  ctx.restore()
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

/** 信号发生器 100×80 mm（x −336..−236，y 70..150） */
function drawGen(ctx, s) {
  const { x0, y0, x1, y1 } = GEN
  /* 桌面接触阴影 */
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.35)'
  ctx.beginPath()
  ctx.ellipse((x0 + x1) / 2, y1, 56, 5, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  casing(ctx, x0, y0, x1 - x0, y1 - y0, 6, '#5D6E79', '#222C33')

  /* 数码显示屏 64×26 */
  rr(ctx, -328, 78, 64, 26, 4)
  ctx.fillStyle = '#0B1F18'
  ctx.fill()
  ctx.strokeStyle = '#070B09'
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.save()
  ctx.font = '800 12.5px "Consolas","Courier New",monospace'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#7CFFB2'
  ctx.shadowColor = '#4DFF9A'
  ctx.shadowBlur = 5
  ctx.fillText(`${s.freq} Hz`, -296, 91.5)
  ctx.restore()

  /* 频率旋钮（随频率转角） */
  const ang = -2.2 + ((s.freq - 110) / (880 - 110)) * 4.4
  knob(ctx, -254, 92, 11, ang)
  txt(ctx, '频率', -254, 108, 'rgba(200,215,225,0.7)', 6.5, 'center', 700)

  /* 小旋钮（随振幅转角，示意幅度） */
  knob(ctx, -280, 121, 6.5, -2 + (s.ampPct / 100) * 4)
  txt(ctx, '幅度', -280, 133, 'rgba(200,215,225,0.6)', 6, 'center', 700)

  /* 电源按键（可点） */
  const on = s.on
  ctx.save()
  ctx.beginPath()
  ctx.arc(POWER_BTN.x, POWER_BTN.y, POWER_BTN.r, 0, Math.PI * 2)
  const bg = ctx.createRadialGradient(POWER_BTN.x - 3, POWER_BTN.y - 3, 1, POWER_BTN.x, POWER_BTN.y, POWER_BTN.r)
  bg.addColorStop(0, on ? '#B9F6CA' : '#FFCDD2')
  bg.addColorStop(1, on ? '#2E7D32' : '#C62828')
  ctx.fillStyle = bg
  ctx.fill()
  ctx.strokeStyle = '#0C1216'
  ctx.lineWidth = 1.4
  ctx.stroke()
  /* 电源符号 */
  ctx.beginPath()
  ctx.arc(POWER_BTN.x, POWER_BTN.y + 0.5, 4.6, -Math.PI * 0.72, Math.PI * 1.22)
  ctx.strokeStyle = '#FFFFFF'
  ctx.lineWidth = 1.8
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
    ctx.arc(POWER_BTN.x, POWER_BTN.y, POWER_BTN.r + 1, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(105,240,174,0.5)'
    ctx.lineWidth = 2
    ctx.stroke()
  }
  ctx.restore()
  txt(ctx, '电源', POWER_BTN.x, 146, 'rgba(200,215,225,0.75)', 6.5, 'center', 700)

  /* 输出接线柱（红 / 黑） */
  const jacks = [
    { ...GEN_OUT_R, c: '#E53935' },
    { ...GEN_OUT_B, c: '#263238' },
  ]
  for (const j of jacks) {
    ctx.beginPath()
    ctx.arc(j.x, j.y, 4, 0, Math.PI * 2)
    ctx.fillStyle = '#C8D2D8'
    ctx.fill()
    ctx.strokeStyle = '#0C1216'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(j.x, j.y, 2.6, 0, Math.PI * 2)
    ctx.fillStyle = j.c
    ctx.fill()
  }
  txt(ctx, '输出', -310, 121, 'rgba(200,215,225,0.65)', 6, 'center', 700)
}

/** 扬声器（桌面音箱）90×90 mm（x −206..−116，y 60..150） */
function drawSpeaker(ctx, s, emitting) {
  const { x0, x1, y0, y1, cx, cy } = SPK
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.35)'
  ctx.beginPath()
  ctx.ellipse(cx, y1, 53, 6, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  /* 箱体（木纹/深色音箱箱体） */
  rr(ctx, x0, y0, x1 - x0, y1 - y0, 4)
  const cg = ctx.createLinearGradient(x0, y0, x1, y1)
  cg.addColorStop(0, '#5E4938')
  cg.addColorStop(0.5, '#3E2F24')
  cg.addColorStop(1, '#231912')
  ctx.fillStyle = cg
  ctx.fill()
  ctx.strokeStyle = '#110B07'
  ctx.lineWidth = 1.6
  ctx.stroke()
  /* 前面板内框 */
  rr(ctx, x0 + 4, y0 + 4, x1 - x0 - 8, y1 - y0 - 8, 3)
  ctx.strokeStyle = 'rgba(255,220,190,0.16)'
  ctx.lineWidth = 1
  ctx.stroke()
  /* 四角螺丝 */
  for (const [sx, sy] of [[x0 + 8, y0 + 8], [x1 - 8, y0 + 8], [x0 + 8, y1 - 8], [x1 - 8, y1 - 8]]) {
    ctx.beginPath()
    ctx.arc(sx, sy, 2.2, 0, Math.PI * 2)
    ctx.fillStyle = '#8D6E63'
    ctx.fill()
    ctx.strokeStyle = '#1A120C'
    ctx.lineWidth = 0.8
    ctx.stroke()
  }

  const amp = s.ampPct / 100
  /* 扬声器纸盆沿轴向（朝听者方向）振动：正视画面里表现为纸盆/防尘帽的轻微“鼓动”（缩放），不是左右平移 */
  const pulse = emitting ? amp * 1.5 * Math.sin(s.clock * Math.PI * 2 * 6.5) : 0
  const coneR = 32 + pulse
  /* 折环（外圈） */
  ctx.beginPath()
  ctx.arc(cx, cy, 37, 0, Math.PI * 2)
  ctx.strokeStyle = '#6D5645'
  ctx.lineWidth = 5
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(cx, cy, 33.5, 0, Math.PI * 2)
  ctx.strokeStyle = '#20160F'
  ctx.lineWidth = 1.6
  ctx.stroke()
  /* 纸盆（中心固定，向外鼓动） */
  const rg = ctx.createRadialGradient(cx - 6, cy - 6, 3, cx, cy, coneR)
  rg.addColorStop(0, '#9A8B7C')
  rg.addColorStop(0.55, '#5A4C41')
  rg.addColorStop(1, '#1E1712')
  ctx.beginPath()
  ctx.arc(cx, cy, coneR, 0, Math.PI * 2)
  ctx.fillStyle = rg
  ctx.fill()
  ctx.strokeStyle = 'rgba(215,195,172,0.35)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.arc(cx, cy, coneR * 0.78, 0, Math.PI * 2)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(cx, cy, coneR * 0.53, 0, Math.PI * 2)
  ctx.stroke()
  /* 防尘帽 */
  const capR = 9 + pulse * 0.35
  const dg = ctx.createRadialGradient(cx - 3, cy - 3, 1, cx, cy, capR + 1)
  dg.addColorStop(0, '#D9CBB9')
  dg.addColorStop(1, '#5E5348')
  ctx.beginPath()
  ctx.arc(cx, cy, capR, 0, Math.PI * 2)
  ctx.fillStyle = dg
  ctx.fill()
  ctx.strokeStyle = 'rgba(20,15,10,0.8)'
  ctx.lineWidth = 1
  ctx.stroke()

  txt(ctx, '8Ω 5W', cx, 143, 'rgba(230,210,190,0.55)', 6.5, 'center', 700)

  /* 向右辐射的声波弧（空气声波） */
  if (emitting) {
    for (let k = 0; k < 4; k++) {
      const r = 52 + ((s.clock * 70 + k * 16) % 46)
      const a = (1 - (r - 52) / 46) * 0.85 * (0.3 + 0.7 * amp)
      ctx.save()
      ctx.beginPath()
      ctx.arc(cx, cy, r, -0.42, 0.42)
      ctx.strokeStyle = `rgba(255,183,77,${a.toFixed(3)})`
      ctx.lineWidth = 2.2
      ctx.lineCap = 'round'
      ctx.stroke()
      ctx.restore()
    }
  }
}

/** 桌面话筒（高约 85 mm，底座 + 支杆 + 话筒头） */
function drawMic(ctx, s, emitting) {
  const cx = MIC_CX
  /* 底座（椭圆，双片叠出厚度） */
  ctx.beginPath()
  ctx.ellipse(cx, 146.5, 27, 6, 0, 0, Math.PI * 2)
  ctx.fillStyle = '#141B20'
  ctx.fill()
  ctx.beginPath()
  ctx.ellipse(cx, 144, 24, 5, 0, 0, Math.PI * 2)
  const bg = ctx.createLinearGradient(cx - 24, 0, cx + 24, 0)
  bg.addColorStop(0, '#98A9B4')
  bg.addColorStop(0.5, '#5C6C78')
  bg.addColorStop(1, '#2B363E')
  ctx.fillStyle = bg
  ctx.fill()
  ctx.strokeStyle = '#0C1216'
  ctx.lineWidth = 1.2
  ctx.stroke()

  /* 支杆 */
  rr(ctx, cx - 1.8, 102, 3.6, 42, 1.5)
  const rg = ctx.createLinearGradient(cx - 2, 0, cx + 2, 0)
  rg.addColorStop(0, '#D5DEE4')
  rg.addColorStop(0.5, '#8595A0')
  rg.addColorStop(1, '#3C4952')
  ctx.fillStyle = rg
  ctx.fill()
  ctx.strokeStyle = 'rgba(8,12,15,0.7)'
  ctx.lineWidth = 0.8
  ctx.stroke()

  /* 话筒头主体 28×48 */
  rr(ctx, cx - 14, 56, 28, 48, 12)
  const mg = ctx.createLinearGradient(cx - 14, 0, cx + 14, 0)
  mg.addColorStop(0, '#667784')
  mg.addColorStop(0.45, '#34414B')
  mg.addColorStop(1, '#141B20')
  ctx.fillStyle = mg
  ctx.fill()
  ctx.strokeStyle = '#090E12'
  ctx.lineWidth = 1.5
  ctx.stroke()
  /* 网罩横纹 */
  ctx.save()
  ctx.strokeStyle = 'rgba(200,220,232,0.42)'
  ctx.lineWidth = 1
  for (let ly = 63; ly <= 87; ly += 4) {
    ctx.beginPath()
    ctx.moveTo(cx - 10, ly)
    ctx.lineTo(cx + 10, ly)
    ctx.stroke()
  }
  ctx.restore()
  /* 高光 */
  ctx.beginPath()
  ctx.moveTo(cx - 9, 62)
  ctx.lineTo(cx - 9, 86)
  ctx.strokeStyle = 'rgba(255,255,255,0.16)'
  ctx.lineWidth = 2
  ctx.stroke()
  /* 环带 */
  ctx.beginPath()
  ctx.moveTo(cx - 14, 93)
  ctx.lineTo(cx + 14, 93)
  ctx.strokeStyle = 'rgba(215,230,240,0.4)'
  ctx.lineWidth = 2
  ctx.stroke()
  /* 顶部拾音孔 */
  ctx.beginPath()
  ctx.arc(cx, 60.5, 2.1, 0, Math.PI * 2)
  ctx.fillStyle = '#0B1115'
  ctx.fill()
  /* 拾音指示灯 */
  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, 99, 2.5, 0, Math.PI * 2)
  if (emitting) {
    ctx.shadowColor = '#69F0AE'
    ctx.shadowBlur = 6
    ctx.fillStyle = '#69F0AE'
  } else {
    ctx.fillStyle = '#465763'
  }
  ctx.fill()
  ctx.restore()
}

/** 数字示波器 260×116 mm（x 46..306，y 34..150；屏幕 148×90） */
function drawScope(ctx, s, emitting) {
  const { x0, y0, x1, y1, sx, sy, sw, sh } = SCOPE
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.35)'
  ctx.beginPath()
  ctx.ellipse((x0 + x1) / 2, y1, 136, 6, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  casing(ctx, x0, y0, x1 - x0, y1 - y0, 8, '#5D6E79', '#222C33')

  /* 屏幕 */
  rr(ctx, sx, sy, sw, sh, 4)
  ctx.fillStyle = '#0B1F18'
  ctx.fill()
  ctx.strokeStyle = '#080C0A'
  ctx.lineWidth = 2
  ctx.stroke()
  drawGrid(ctx, sx, sy, sw, sh, 6, 4, 'rgba(110,220,160,0.2)')

  const cy = sy + sh / 2
  const ampPx = 8 + 33 * (s.ampPct / 100)
  const clock = s.clock

  if (!emitting) {
    /* 待机：一条直线 */
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(sx, cy)
    ctx.lineTo(sx + sw, cy)
    ctx.strokeStyle = 'rgba(124,255,178,0.5)'
    ctx.lineWidth = 1.8
    ctx.stroke()
    ctx.restore()
    txt(ctx, s.phase === 'run' ? '待机' : 'CH1', sx + 5, sy + 8, 'rgba(170,255,210,0.5)', 7.4, 'left', 700)
  } else if (s.beat) {
    /* 拍频：示波器时基拉长，显示拍频包络（两个同振幅、频率差 Δf 的正弦叠加） */
    const winMs = 2500 / s.df
    ctx.save()
    for (let px = 0; px <= sw; px += 1) {
      const u = px / sw
      const t = (u * winMs) / 1000
      const env = ampPx * Math.abs(Math.cos(Math.PI * s.df * t))
      ctx.beginPath()
      ctx.moveTo(sx + px, cy - env)
      ctx.lineTo(sx + px, cy + env)
      ctx.strokeStyle = 'rgba(124,255,178,0.24)'
      ctx.lineWidth = 1
      ctx.stroke()
    }
    for (const sgn of [-1, 1]) {
      ctx.beginPath()
      for (let px = 0; px <= sw; px += 2) {
        const u = px / sw
        const t = (u * winMs) / 1000
        const env = ampPx * Math.abs(Math.cos(Math.PI * s.df * t))
        const yy = cy + sgn * env
        if (px === 0) ctx.moveTo(sx + px, yy)
        else ctx.lineTo(sx + px, yy)
      }
      ctx.strokeStyle = '#7CFFB2'
      ctx.lineWidth = 1.9
      ctx.shadowColor = '#7CFFB2'
      ctx.shadowBlur = 5
      ctx.stroke()
      ctx.shadowBlur = 0
    }
    ctx.restore()
    txt(ctx, `f拍 = ${s.df} Hz`, sx + sw - 5, sy + sh - 7, 'rgba(170,255,210,0.82)', 7.2, 'right', 700)
  } else {
    /* 普通周期波形：时基窗口 12 ms，λ_px = sw × T / 12ms */
    const winMs = 12
    const T = periodMs(s.freq)
    const lambdaPx = (sw * T) / winMs
    ctx.save()
    ctx.beginPath()
    const N = 240
    for (let i = 0; i <= N; i++) {
      const u = i / N
      const xx = sx + u * sw
      const ph = Math.PI * 2 * ((u * sw) / lambdaPx) - clock * 2.2
      const yy = cy - ampPx * waveSample(s.type, ph)
      if (i === 0) ctx.moveTo(xx, yy)
      else ctx.lineTo(xx, yy)
    }
    ctx.strokeStyle = '#7CFFB2'
    ctx.lineWidth = 2.2
    ctx.lineJoin = 'round'
    ctx.shadowColor = '#7CFFB2'
    ctx.shadowBlur = 6
    ctx.stroke()
    ctx.restore()
    txt(ctx, `CH1 · ${WAVE_MAP[s.type].short}`, sx + 5, sy + 8, 'rgba(170,255,210,0.85)', 7.4, 'left', 700)
    txt(ctx, `T = ${T.toFixed(2)} ms`, sx + sw - 5, sy + sh - 7, 'rgba(170,255,210,0.82)', 7.2, 'right', 700)
  }

  /* 右侧旋钮 / 输入口 / 电源灯 */
  knob(ctx, 236, 64, 10, -0.9)
  knob(ctx, 278, 64, 10, 0.7)
  knob(ctx, 236, 96, 7, -0.4)
  knob(ctx, 278, 96, 7, 1.2)
  /* BNC CH1 输入口 */
  ctx.beginPath()
  ctx.arc(236, 128, 6, 0, Math.PI * 2)
  ctx.fillStyle = '#C8D2D8'
  ctx.fill()
  ctx.strokeStyle = '#2A343B'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(236, 128, 2.3, 0, Math.PI * 2)
  ctx.fillStyle = '#1B2328'
  ctx.fill()
  txt(ctx, 'CH1', 236, 139, 'rgba(220,235,242,0.85)', 7.2, 'center', 700)
  /* 电源指示灯 */
  ctx.save()
  ctx.beginPath()
  ctx.arc(292, 44, 3.2, 0, Math.PI * 2)
  if (emitting) {
    ctx.shadowColor = '#69F0AE'
    ctx.shadowBlur = 7
    ctx.fillStyle = '#69F0AE'
  } else {
    ctx.fillStyle = '#465763'
  }
  ctx.fill()
  ctx.restore()
}

function drawWirePath(ctx, pts, color, lw = 2.4) {
  ctx.save()
  ctx.beginPath()
  if (pts.length === 4) {
    ctx.moveTo(pts[0][0], pts[0][1])
    ctx.bezierCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1], pts[3][0], pts[3][1])
  } else {
    ctx.moveTo(pts[0][0], pts[0][1])
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1])
  }
  ctx.strokeStyle = color
  ctx.lineWidth = lw
  ctx.lineCap = 'round'
  ctx.stroke()
  ctx.restore()
}

/* ================= 场景总绘制 ================= */

function summaryText(s) {
  if (s.phase === 'build') {
    return '按顺序点右侧卡片：示波器 → 信号发生器 → 扬声器 → 话筒，把器材装到实验台上'
  }
  if (!s.on) return '点「▶ 发声」或点信号发生器上的电源键：扬声器振动发声，示波器显示波形'
  if (s.ampPct <= 0) return '振幅 0%：纸盆不振动 → 不发声、示波器只有一条直线；把振幅滑块调大试试'
  const T = periodMs(s.freq).toFixed(2)
  const wl = wavelengthM(s.freq).toFixed(2)
  const w = WAVE_MAP[s.type]
  if (s.beat) {
    return `f₁ = ${s.freq} Hz，f₂ = ${(s.freq + s.df).toFixed(1)} Hz → 拍频 ${s.df} Hz，声音忽强忽弱（不要把这个忽强忽弱当成音调变化）`
  }
  return `f = ${s.freq} Hz · T = ${T} ms · λ = ${wl} m · 振幅 ${s.ampPct}% · ${w.name}（${pitchWord(s.freq)}音）`
}

function drawScene(ctx, s, W) {
  const clock = s.clock
  const inst = s.installed
  const run = s.phase === 'run'
  const emitting = run && s.on && s.ampPct > 0
  /* 手机横屏（画布更宽）：SceneShell 的「动手任务」悬浮徽标在画布左上角，阶段标题右移让开 */
  const ox = W > 760 ? 112 : 0

  /* 未安装的器材：虚线幽灵框 */
  if (!inst.scope) drawGhostBox(ctx, 176, 92, 260, 116, '示波器', clock)
  if (!inst.gen) drawGhostBox(ctx, -286, 110, 100, 80, '信号发生器', clock)
  if (!inst.speaker) drawGhostBox(ctx, -161, 105, 90, 90, '扬声器', clock)
  if (!inst.mic) drawGhostBox(ctx, -62, 100, 40, 96, '话筒', clock)

  if (inst.gen) drawGen(ctx, s)
  if (inst.speaker) drawSpeaker(ctx, s, emitting)
  if (inst.mic) drawMic(ctx, s, emitting)
  if (inst.scope) drawScope(ctx, s, emitting)

  /* 连线：信号发生器 → 扬声器（红 / 黑） */
  if (inst.gen && inst.speaker) {
    drawWirePath(ctx, [[GEN_OUT_R.x, GEN_OUT_R.y], [-292, 162], [-240, 164], [SPK.x0, 131]], '#E53935', 2.4)
    drawWirePath(ctx, [[GEN_OUT_B.x, GEN_OUT_B.y], [-288, 168], [-230, 168], [SPK.x0, 141]], '#90A4AE', 2.4)
  }
  /* 连线：话筒 → 示波器 CH1（红色 BNC 电缆，沿桌面下方走线，不压器材名） */
  if (inst.mic && inst.scope) {
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(MIC_CX + 10, 100)
    ctx.bezierCurveTo(MIC_CX + 26, 192, 30, 202, 120, 196)
    ctx.bezierCurveTo(186, 192, 236, 184, 236, 134)
    ctx.strokeStyle = '#C62828'
    ctx.lineWidth = 2.6
    ctx.lineCap = 'round'
    ctx.stroke()
    ctx.restore()
  }

  /* 器材名称（已装明亮，未装暗淡） */
  const names = [
    ['示波器', 176, inst.scope],
    ['信号发生器', -286, inst.gen],
    ['扬声器（声源）', -161, inst.speaker],
    ['话筒', -62, inst.mic],
  ]
  for (const [nm, nx, ok] of names) {
    txt(ctx, nm, nx, 177, ok ? '#B0BEC5' : 'rgba(144,164,174,0.42)', 10.5, 'center', 800)
  }

  /* ---- 顶部阶段标题 ---- */
  const count = ORDER.filter(k => inst[k]).length
  const head = s.phase === 'build'
    ? `① 装器材（${count}/4）：按顺序点右侧器材台卡片`
    : s.on
      ? '② 正在发声：调频率 / 振幅 / 波形 / 拍频，观察波形与听声音'
      : '② 接通电源：点「▶ 发声」或信号发生器上的电源键'
  txt(ctx, head, -344 + ox, -214, '#E8F1F6', 13, 'left', 800)
  txt(
    ctx,
    s.phase === 'build'
      ? '装配顺序：示波器 → 信号发生器 → 扬声器 → 话筒'
      : '信号发生器驱动扬声器（电→声）· 话筒把声音转成电信号（声→电）· 示波器显示波形（1 cm = 10 px）',
    -344 + ox, -194, '#90A4AE', 9.4, 'left', 600,
  )
  tagRight(ctx, 344, -222, s.on ? '● 正在发声' : '○ 未发声', {
    bg: s.on ? 'rgba(27,94,32,0.55)' : 'rgba(38,50,56,0.7)',
    stroke: s.on ? '#66BB6A' : 'rgba(120,144,156,0.5)',
    color: s.on ? '#B9F6CA' : '#90A4AE',
    fs: 9.6, h: 19,
  })

  /* ---- 信号流程 ---- */
  txt(ctx, '信号发生器 ──电信号──▶ 扬声器 ──空气声波──▶ 话筒 ──电信号──▶ 示波器', 0, -165, '#B0BEC5', 9.4, 'center', 700)

  /* ---- 示波器读数板 ---- */
  rr(ctx, -344, -136, 288, 64, 8)
  ctx.fillStyle = 'rgba(8,14,18,0.72)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,160,185,0.35)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  txt(ctx, '📟 示波器读数', -334, -126, '#90A4AE', 8.4, 'left', 700)
  const tiles = [
    ['频率 f', `${s.freq} Hz`, '#7CFFB2'],
    ['周期 T', `${periodMs(s.freq).toFixed(2)} ms`, '#7CFFB2'],
    ['波长 λ', `${wavelengthM(s.freq).toFixed(2)} m`, '#7CFFB2'],
    ['音调（定性）', `${pitchWord(s.freq)}音`, '#FFD54F'],
  ]
  tiles.forEach(([lb, val, col], i) => {
    const tx = -338 + i * 70
    rr(ctx, tx, -113, 66, 34, 4)
    ctx.fillStyle = 'rgba(20,32,40,0.88)'
    ctx.fill()
    txt(ctx, lb, tx + 33, -105, '#78909C', 7, 'center', 600)
    txt(ctx, val, tx + 33, -91, col, 10.4, 'center', 800)
  })

  /* ---- 当前波形说明卡 ---- */
  const w = WAVE_MAP[s.type]
  rr(ctx, 20, -148, 324, 76, 8)
  ctx.fillStyle = 'rgba(14,24,30,0.74)'
  ctx.fill()
  ctx.strokeStyle = s.beat ? 'rgba(255,213,79,0.55)' : 'rgba(120,160,185,0.35)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  txt(ctx, w.name, 32, -135, w.color, 12.5, 'left', 800)
  txt(ctx, w.harm, 334, -135, '#CFD8DC', 8.8, 'right', 700)
  txt(ctx, w.desc, 32, -115, '#90A4AE', 8.8, 'left', 600)
  if (s.beat) {
    txt(ctx, `拍频：f₂ = f₁ + ${s.df} = ${(s.freq + s.df).toFixed(1)} Hz → f拍 = Δf = ${s.df} Hz，声音忽强忽弱`, 32, -96, '#FFD54F', 8.5, 'left', 700)
  } else {
    txt(ctx, `当前：${s.on ? '发声' : '未发声'} · 振幅 ${s.ampPct}% · 示波器时基 12 ms / 屏`, 32, -96, '#90A4AE', 8.5, 'left', 600)
  }

  /* ---- 底部结论 chip ---- */
  const sum = summaryText(s)
  ctx.save()
  ctx.font = `800 10.5px ${FONT}`
  const sumW = Math.min(690, ctx.measureText(sum).width + 28)
  ctx.restore()
  chip(ctx, 0, 220, sumW, 26, sum, {
    fill: 'rgba(10,16,20,0.88)',
    stroke: 'rgba(120,160,185,0.45)',
    color: '#DCE8F0',
    fs: 10.5,
  })
}

/* ================= React 组件 ================= */

export default function NbSoundWaveLab() {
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
    installed: { scope: false, gen: false, speaker: false, mic: false },
    msg: INIT_MSG,
    on: false,
    freq: 440,
    ampPct: 60,
    type: 'sine',
    beat: false,
    df: 4,
    rows: [],
    clock: 0,
  })

  function getTone() {
    if (!toneRef.current) toneRef.current = createWaveTone()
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

      /* 音效同步：只有用户点过「发声」/切换波形等手势 unlock 后才会真正响 */
      const tone = toneRef.current
      if (tone) {
        if (s.phase === 'run' && s.on && s.ampPct > 0) {
          const lv = (s.ampPct / 100) * 0.95
          tone.setMain(s.type, s.freq, lv)
          if (s.beat) tone.setSecond(s.freq + s.df, lv)
          else tone.setSecond(440, 0)
        } else {
          tone.stop()
        }
      }

      const key = [
        s.phase,
        ORDER.map(k => (s.installed[k] ? 1 : 0)).join(''),
        s.on ? 1 : 0, s.freq, s.ampPct, s.type, s.beat ? 1 : 0, s.df,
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
      s.msg = `「${a}」先等等：要先装「${b}」（第 ${ORDER.indexOf(next) + 1} 个）。顺序是 示波器 → 信号发生器 → 扬声器 → 话筒。`
      bump()
      return
    }
    s.installed[key] = true
    const left = ORDER.filter(k => !s.installed[k])
    if (key === 'scope') {
      s.msg = '✓ 示波器放好了（260×116 mm）：CH1 输入端用来接话筒，屏幕横轴是时间、纵轴是振幅（电压）。'
    } else if (key === 'gen') {
      s.msg = '✓ 信号发生器（100×80 mm）放好了：显示屏读出频率，旋钮调频率，能输出正弦 / 方波 / 三角 / 锯齿四种信号。'
    } else if (key === 'speaker') {
      s.msg = '✓ 扬声器（90×90 mm）接到信号发生器输出端：它把电信号变成纸盆振动，推动空气发声——是声源。'
    } else {
      s.msg = '✓ 话筒（高约 93 mm）接进示波器 CH1：它把声振动转成电信号。器材齐了！点「▶ 发声」或信号发生器的电源键。'
    }
    if (!left.length) s.phase = 'run'
    bump()
  }

  function togglePower() {
    const s = S_.current
    if (s.phase !== 'run') return
    getTone().unlock()
    s.on = !s.on
    const w = WAVE_MAP[s.type]
    if (s.on) {
      if (s.ampPct <= 0) {
        s.msg = '电源接通了，但振幅是 0%：纸盆不振动 → 没有声音，示波器只显示一条直线。先把振幅滑块调大。'
      } else if (s.beat) {
        s.msg = `🔊 扬声器发声了：f₁ = ${s.freq} Hz，第二声源 f₂ = ${(s.freq + s.df).toFixed(1)} Hz，拍频 ${s.df} Hz → 声音忽强忽弱，看屏幕上的拍频包络。`
      } else {
        s.msg = `🔊 扬声器发声了！f = ${s.freq} Hz、振幅 ${s.ampPct}%、${w.name}。听一听音调、响度、音色，看示波器上的波形。`
      }
    } else {
      s.msg = '电源断开：纸盆停止振动，发声停止（振动停止，发声也停止），示波器上只剩一条直线。'
    }
    bump()
  }

  function setFreq(raw) {
    const s = S_.current
    if (s.phase !== 'run') return
    const v = Math.round(clamp(Number(raw) || 110, 110, 880) * 10) / 10
    if (v === s.freq) return
    const old = s.freq
    s.freq = v
    if (s.on) {
      getTone().unlock()
      const up = v > old
      if (s.ampPct <= 0) {
        s.msg = `频率 ${old} → ${v} Hz（振幅 0%，还没有声音）。把振幅滑块调大再听。`
      } else {
        s.msg = `频率 ${old} → ${v} Hz：波形变${up ? '密' : '疏'}了（周期 ${periodMs(old).toFixed(2)} → ${periodMs(v).toFixed(2)} ms），听到的音调变${up ? '高' : '低'}；振幅不变 → 响度不变。`
        upsertRow('freq', '改变频率', `${old} → ${v} Hz，波形变${up ? '密' : '疏'}`, `音调变${up ? '高' : '低'} · 响度不变`)
      }
      if (s.beat) {
        upsertRow('beat', '打开拍频', `f₂ = f₁ + ${s.df} = ${(v + s.df).toFixed(1)} Hz`, `拍频 = |f₁−f₂| = ${s.df} Hz，声音忽强忽弱`)
      }
    } else {
      s.msg = `频率已调到 ${v} Hz。先点「▶ 发声」，才能看到波形、听到音调的变化。`
    }
    bump()
  }

  function setAmp(raw) {
    const s = S_.current
    if (s.phase !== 'run') return
    const v = Math.round(clamp(Number(raw) || 0, 0, 100))
    if (v === s.ampPct) return
    const old = s.ampPct
    s.ampPct = v
    if (s.on) {
      const up = v > old
      if (v <= 0) {
        s.msg = '振幅调到 0%：纸盆不振动 → 声音消失（响度为 0），示波器只剩一条直线。频率没变 → 音调不变。'
      } else if (old <= 0) {
        s.msg = `振幅调到 ${v}%：纸盆又振动起来了，示波器出现波形，听到声音（频率 ${s.freq} Hz 不变 → 音调不变）。`
      } else {
        s.msg = `振幅 ${old}% → ${v}%：波峰变${up ? '高' : '矮'}了，听到的声音变${up ? '强' : '弱'}（响度变${up ? '大' : '小'}）；频率不变 → 音调不变。`
      }
      upsertRow('amp', '改变振幅', `振幅 ${v}%，波峰变${up ? '高' : '矮'}`, `响度变${up ? '大' : '小'} · 音调不变`)
    } else {
      s.msg = `振幅已调到 ${v}%。先点「▶ 发声」，才能看到波峰高低、听到响度的变化。`
    }
    bump()
  }

  function setType(t) {
    const s = S_.current
    if (s.phase !== 'run' || s.type === t || !WAVE_MAP[t]) return
    s.type = t
    const w = WAVE_MAP[t]
    if (s.on) {
      getTone().unlock()
      s.msg = `换成${w.name}：${w.desc}。频率（${s.freq} Hz）和振幅（${s.ampPct}%）都没变 → 音调、响度相同，听到的音色不同。`
      upsertRow('type', `换${w.name}`, '波形形状变了', `${w.harm} → 音色不同`)
    } else {
      s.msg = `波形已切到${w.name}。点「▶ 发声」听一听音色有什么不同。`
    }
    bump()
  }

  function toggleBeat() {
    const s = S_.current
    if (s.phase !== 'run') return
    s.beat = !s.beat
    if (s.beat) {
      getTone().unlock()
      const f2 = (s.freq + s.df).toFixed(1)
      s.msg = s.on
        ? `打开了第二声源：f₁ = ${s.freq} Hz，f₂ = ${f2} Hz。两列波叠加，听到声音忽强忽弱（拍频 = |f₁−f₂| = ${s.df} Hz，每 ${(1 / s.df).toFixed(2)} s 强弱一次）。`
        : `拍频已打开：f₂ = f₁ + ${s.df} = ${f2} Hz。点「▶ 发声」听“忽强忽弱”的声音。`
      upsertRow('beat', '打开拍频', `f₂ = f₁ + ${s.df} = ${f2} Hz`, `拍频 = |f₁−f₂| = ${s.df} Hz，声音忽强忽弱`)
    } else {
      s.msg = '拍频已关闭：只保留一个声源 f₁，声音强弱稳定，示波器上是普通的周期波形。'
    }
    bump()
  }

  function setDf(raw) {
    const s = S_.current
    if (s.phase !== 'run' || !s.beat) return
    const v = Math.round(clamp(Number(raw) || 1, 1, 10) * 2) / 2
    if (v === s.df) return
    s.df = v
    const f2 = (s.freq + v).toFixed(1)
    if (s.on) {
      s.msg = `拍频 Δf = ${v} Hz：f₂ = ${f2} Hz，声音每 ${(1 / v).toFixed(2)} s 忽强忽弱一次（Δf 越大，拍音越急促）。`
    }
    upsertRow('beat', '打开拍频', `f₂ = f₁ + ${v} = ${f2} Hz`, `拍频 = |f₁−f₂| = ${v} Hz，声音忽强忽弱`)
    bump()
  }

  function resetAll() {
    const s = S_.current
    s.phase = 'build'
    s.installed = { scope: false, gen: false, speaker: false, mic: false }
    s.msg = INIT_MSG
    s.on = false
    s.freq = 440
    s.ampPct = 60
    s.type = 'sine'
    s.beat = false
    s.df = 4
    s.rows = []
    if (toneRef.current) toneRef.current.stop()
    lastKey.current = ''
    bump()
  }

  /* ---------------- 画布指针（点机身电源键） ---------------- */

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
  const done = has('freq') && has('amp') && has('type')
  const w = WAVE_MAP[s.type]
  const T = periodMs(s.freq)
  const wl = wavelengthM(s.freq)
  const count = ORDER.filter(k => inst[k]).length
  const statusHeading = s.phase === 'build'
    ? `装配进度 ${count}/4`
    : s.on
      ? '🔊 正在发声'
      : '✓ 已装好 · 未发声'

  return (
    <div className="nbw" style={{ ...styles.wrap, ...(compact && portrait ? styles.wrapStack : null) }}>
      <div className="nbw-canvas" style={{ ...styles.pane, ...(compact && portrait ? styles.paneStack : null) }}>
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
        className="nbw-bench"
        style={{
          ...styles.bench,
          ...(compact ? (portrait ? styles.benchStack : styles.benchCompact) : null),
        }}
      >
        <div style={styles.benchHead}>
          <span style={{ ...styles.benchTitle, ...(compact ? { fontSize: 12 } : null) }}>🧰 器材台</span>
          <span style={{ ...styles.benchSub, ...(compact ? { fontSize: 9 } : null) }}>
            {s.phase === 'build' ? (compact ? '按顺序点卡片装配' : '按顺序点卡片装到实验台') : (compact ? '拖滑块 / 点按钮' : '调滑块、点按钮观察')}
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
                className={`nbw-part${on ? ' is-on' : ''}${isNext ? ' is-next' : ''}`}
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
              className="nbw-primary"
              data-act="power"
              style={{ ...styles.primary, ...(s.on ? styles.primaryStop : null), ...primarySmall }}
              onClick={togglePower}
            >
              {s.on ? '⏹ 停止发声' : '▶ 发声'}
            </button>

            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🌊 波形（音色）· {w.name}</span>
              </div>
              <div style={styles.typeGrid}>
                {WAVE_TYPES.map(t => {
                  const on = s.type === t.key
                  return (
                    <button
                      key={t.key}
                      type="button"
                      data-type={t.key}
                      className={`nbw-type${on ? ' is-on' : ''}`}
                      style={{
                        ...styles.typeBtn,
                        ...(compact ? { fontSize: 9.5, padding: '4px 2px' } : null),
                        ...(on ? { border: `1px solid ${t.color}`, background: 'rgba(21,101,192,0.07)', color: t.colorDeep, fontWeight: 800 } : null),
                      }}
                      onClick={() => setType(t.key)}
                    >
                      {t.short}
                    </button>
                  )
                })}
              </div>
            </div>

            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🎵 频率（音调）</span>
                <b style={{ ...styles.ctlVal, color: '#1565C0', ...(compact ? { fontSize: 10.5 } : null) }}>{s.freq} Hz</b>
              </div>
              <input
                type="range"
                className="nbw-freq"
                aria-label="频率"
                min={110}
                max={880}
                step={1}
                value={s.freq}
                style={styles.range}
                onChange={e => setFreq(e.target.value)}
              />
              <div style={styles.presetRow}>
                {[{ f: 261.6, t: 'do 261.6' }, { f: 440, t: 'la 440' }, { f: 523.3, t: '高do 523.3' }].map(pr => (
                  <button
                    key={pr.t}
                    type="button"
                    className="nbw-preset"
                    data-freq={pr.f}
                    style={{ ...styles.presetBtn, ...(compact ? { fontSize: 8.4, padding: '3px 1px' } : null) }}
                    onClick={() => setFreq(pr.f)}
                  >
                    {pr.t}
                  </button>
                ))}
              </div>
            </div>

            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🔊 振幅（响度）</span>
                <b style={{ ...styles.ctlVal, color: '#D84315', ...(compact ? { fontSize: 10.5 } : null) }}>{s.ampPct}%</b>
              </div>
              <input
                type="range"
                className="nbw-amp"
                aria-label="振幅"
                min={0}
                max={100}
                step={1}
                value={s.ampPct}
                style={styles.range}
                onChange={e => setAmp(e.target.value)}
              />
            </div>

            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🌀 拍频（第二声源）</span>
                <button
                  type="button"
                  className="nbw-beat"
                  data-act="beat"
                  style={{ ...styles.toggleBtn, ...(s.beat ? styles.toggleOn : null), ...(compact ? { fontSize: 9, padding: '2px 9px' } : null) }}
                  onClick={toggleBeat}
                >
                  {s.beat ? '开' : '关'}
                </button>
              </div>
              {s.beat && (
                <>
                  <div style={styles.ctlHead}>
                    <span style={{ fontSize: compact ? 9 : 10, color: '#78909C' }}>Δf = |f₁ − f₂|</span>
                    <b style={{ ...styles.ctlVal, color: '#6A1B9A', ...(compact ? { fontSize: 10.5 } : null) }}>{s.df} Hz</b>
                  </div>
                  <input
                    type="range"
                    className="nbw-df"
                    aria-label="拍频差"
                    min={1}
                    max={10}
                    step={0.5}
                    value={s.df}
                    style={styles.range}
                    onChange={e => setDf(e.target.value)}
                  />
                  <div style={{ ...styles.beatNote, ...(compact ? { fontSize: 8.6 } : null) }}>
                    f₂ = {s.freq} + {s.df} = {(s.freq + s.df).toFixed(1)} Hz · 声音每 {(1 / s.df).toFixed(2)} s 强弱一次
                  </div>
                </>
              )}
            </div>

            <div style={styles.readRow}>
              {[
                { label: '周期 T', value: `${T.toFixed(2)} ms`, color: '#1565C0' },
                { label: '波长 λ', value: `${wl.toFixed(2)} m`, color: '#2E7D32' },
                { label: '音调', value: `${pitchWord(s.freq)}音`, color: '#6A1B9A' },
              ].map(c => (
                <div key={c.label} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8.5 } : null) }}>
                  <span>{c.label}</span>
                  <b style={{ color: c.color, fontSize: compact ? 10 : 12 }}>{c.value}</b>
                </div>
              ))}
            </div>

            {!compact && (
              <div style={styles.tipBox}>
                💡 控制变量：比<b>音调</b>只改频率；比<b>响度</b>只改振幅；比<b>音色</b>只换波形（频率、振幅不变）。λ = v/f（v = 340 m/s），T = 1/f。
              </div>
            )}

            <div style={styles.tableBox}>
              <div style={styles.tableTitle}>📒 观察记录</div>
              <table style={{ ...styles.table, ...(compact ? { fontSize: 9 } : null) }}>
                <thead>
                  <tr>
                    <th style={styles.th}>操作</th>
                    <th style={styles.th}>现象</th>
                    {!compact && <th style={styles.th}>说明</th>}
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={compact ? 2 : 3} style={styles.tdEmpty}>
                        点「▶ 发声」后：改频率、改振幅、换波形、开拍频 → 记录现象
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
                <b style={{ color: '#2E7D32' }}>结论：</b>频率决定音调（f 越大、波形越密，音调越高）；振幅决定响度（振幅越大，响度越大，还与距声源远近有关）；波形（谐波成分）决定音色，由发声体本身的材料、结构决定。拍频 f拍 = |f₁−f₂|。
              </div>
            )}
          </>
        )}

        <button type="button" className="nbw-reset" style={styles.resetBtn} onClick={resetAll}>↺ 重新开始</button>
      </aside>
    </div>
  )
}

/* ================= 卡片缩略图 ================= */

function drawThumb(ctx, kind) {
  ctx.clearRect(0, 0, 96, 44)
  if (kind === 'scope') {
    ctx.fillStyle = '#3F4C56'
    ctx.beginPath()
    ctx.roundRect(6, 7, 84, 30, 4)
    ctx.fill()
    ctx.fillStyle = '#0B1F18'
    ctx.beginPath()
    ctx.roundRect(11, 11, 46, 22, 2)
    ctx.fill()
    ctx.strokeStyle = '#7CFFB2'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    for (let i = 0; i <= 40; i++) {
      const u = i / 40
      const xx = 12 + u * 44
      const yy = 22 - Math.sin(u * Math.PI * 2 * 2.2) * 6.5
      if (i === 0) ctx.moveTo(xx, yy)
      else ctx.lineTo(xx, yy)
    }
    ctx.stroke()
    for (const [kx, ky, kr] of [[67, 15, 3.8], [81, 15, 3.8], [67, 29, 2.8], [81, 29, 2.8]]) {
      ctx.beginPath()
      ctx.arc(kx, ky, kr, 0, Math.PI * 2)
      ctx.fillStyle = '#B0BEC5'
      ctx.fill()
      ctx.strokeStyle = '#1C252B'
      ctx.lineWidth = 1
      ctx.stroke()
    }
    ctx.fillStyle = '#69F0AE'
    ctx.beginPath()
    ctx.arc(86, 10, 1.4, 0, Math.PI * 2)
    ctx.fill()
  } else if (kind === 'gen') {
    ctx.fillStyle = '#3F4C56'
    ctx.beginPath()
    ctx.roundRect(24, 8, 48, 28, 3)
    ctx.fill()
    ctx.fillStyle = '#0B1F18'
    ctx.beginPath()
    ctx.roundRect(28, 12, 24, 10, 1.5)
    ctx.fill()
    ctx.fillStyle = '#7CFFB2'
    ctx.font = '800 7px monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('440', 40, 17.5)
    ctx.beginPath()
    ctx.arc(58, 17, 4, 0, Math.PI * 2)
    ctx.fillStyle = '#B0BEC5'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(60, 29, 3.4, 0, Math.PI * 2)
    ctx.fillStyle = '#66BB6A'
    ctx.fill()
    ctx.fillStyle = '#E53935'
    ctx.beginPath()
    ctx.arc(31, 30, 1.8, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#90A4AE'
    ctx.beginPath()
    ctx.arc(37, 30, 1.8, 0, Math.PI * 2)
    ctx.fill()
  } else if (kind === 'speaker') {
    ctx.fillStyle = '#4A382C'
    ctx.beginPath()
    ctx.roundRect(28, 6, 40, 32, 3)
    ctx.fill()
    ctx.beginPath()
    ctx.arc(48, 22, 14, 0, Math.PI * 2)
    ctx.fillStyle = '#6D5645'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(48, 22, 10.5, 0, Math.PI * 2)
    ctx.fillStyle = '#2A1E16'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(48, 22, 4, 0, Math.PI * 2)
    ctx.fillStyle = '#C7B8A6'
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,183,77,0.9)'
    ctx.lineWidth = 1.4
    for (const r of [8, 14]) {
      ctx.beginPath()
      ctx.arc(74, 22, r, -0.5, 0.5)
      ctx.stroke()
    }
  } else {
    /* mic */
    ctx.fillStyle = '#3A4750'
    ctx.beginPath()
    ctx.ellipse(48, 37, 13, 3.2, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#8A9AA5'
    ctx.fillRect(46.8, 26, 2.4, 10)
    ctx.fillStyle = '#42505A'
    ctx.beginPath()
    ctx.roundRect(41, 7, 14, 22, 6)
    ctx.fill()
    ctx.strokeStyle = 'rgba(200,220,232,0.5)'
    ctx.lineWidth = 0.9
    for (let y = 11; y <= 20; y += 3) {
      ctx.beginPath()
      ctx.moveTo(43, y)
      ctx.lineTo(53, y)
      ctx.stroke()
    }
    ctx.fillStyle = '#69F0AE'
    ctx.beginPath()
    ctx.arc(48, 25.5, 1.4, 0, Math.PI * 2)
    ctx.fill()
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
  ctlVal: { fontSize: 11.5, fontWeight: 800 },
  range: { width: '100%', margin: 0, accentColor: '#FB8C00', touchAction: 'pan-x', height: 18, display: 'block' },
  typeGrid: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 },
  typeBtn: {
    border: '1px solid #CFD8DC',
    background: '#FFFFFF',
    color: '#546E7A',
    borderRadius: 6,
    padding: '5px 2px',
    fontSize: 10.5,
    fontWeight: 700,
    cursor: 'pointer',
    fontFamily: 'inherit',
    whiteSpace: 'nowrap',
  },
  presetRow: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 },
  presetBtn: {
    border: '1px solid #CFD8DC',
    background: '#FFFFFF',
    color: '#455A64',
    borderRadius: 6,
    padding: '4px 1px',
    fontSize: 9.4,
    fontWeight: 700,
    cursor: 'pointer',
    fontFamily: 'inherit',
    whiteSpace: 'nowrap',
  },
  toggleBtn: {
    border: '1px solid #CFD8DC',
    background: '#FFFFFF',
    color: '#546E7A',
    borderRadius: 999,
    padding: '2px 12px',
    fontSize: 10.2,
    fontWeight: 800,
    cursor: 'pointer',
    fontFamily: 'inherit',
  },
  toggleOn: { border: '1px solid #AB47BC', background: '#F3E5F5', color: '#6A1B9A' },
  beatNote: { fontSize: 9.4, color: '#6A1B9A', fontWeight: 700, lineHeight: 1.45 },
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