import { useEffect, useRef, useState } from 'react'
import { useCompactUI } from '../utils/compactUI'
import { chip } from './brownianRig'
import {
  RULER, RULER_RANGE, rulerFreqInt, pitchWord, fmtPeriodMs,
} from './soundPitchModel'
import { createPitchTone } from './pitchTone'

/**
 * NbSoundPitchLab — 「音调与频率」Tab2 自己动手：钢尺伸出桌边写实实验台（720×480）
 *
 * 1:1 实物还原（1 cm = 10 px，全程无压缩刻度）：
 *   - 不锈钢直尺：30 cm × 2.5 cm（300 px × 25 px），厚 0.8 mm，cm/mm 刻度 + 每 5 cm 数字
 *   - 桌面（俯视）：右侧桌边 x = 60，钢尺压块压紧桌面部分，伸出部分悬空（3~15 cm 可调，步长 0.5 cm）
 *   - 压块（44×45 px 铁块）、桌面话筒（Ø24 px 拾音头）、示波器（时基 5 ms/格，满屏 50 ms）与频率计
 *   - 物理模型：悬臂钢尺一阶弯曲振动 f = (1.8751²/2π)·t/L²·√(E/12ρ)，t = 0.8 mm；
 *     3 cm → 725 Hz，8 cm → 102 Hz，15 cm → 29 Hz（均在人耳可听范围内）
 *   - 画面振动为慢放示意；声音由 pitchTone.pluck 按真实频率合成
 *
 * 装配顺序：钢尺 → 压块 → 话筒 → 示波器；装齐后拖动尺子（或滑块）改 L，点「▶ 拨动钢尺」或直接点尺子。
 */

const DESIGN_W = 720
const DESIGN_H = 480
const FONT = '"Microsoft YaHei", sans-serif'
const MONO = '"Consolas","Courier New",monospace'

const PX_PER_CM = 10 // 1 cm = 10 px（与钢尺 30 cm = 300 px 一一对应）
const X_EDGE = 60 // 桌边竖线 x（桌面在左，悬空在右）
const RULER_Y = 44 // 钢尺上边缘 y（俯视厚度 25 px = 2.5 cm）
const RULER_W = RULER.widthCm * PX_PER_CM
const RULER_LEN_PX = RULER.lengthCm * PX_PER_CM
const DESK_BOTTOM = 150
const CYCLE_MS = 1600
const SCOPE_SPAN = 0.05 // 示波器满屏 50 ms（10 格 × 5 ms/格）
const SCOPE_COLS = 10

const ORDER = ['ruler', 'clamp', 'mic', 'scope']
const PART_INFO = {
  ruler: { name: '钢尺', tip: '不锈钢直尺 30 cm × 2.5 cm，厚 0.8 mm，0 刻度在左端' },
  clamp: { name: '压块', tip: '约 4×4 cm 铁块，压在桌面部分把钢尺压紧，只让伸出的那一段振动' },
  mic: { name: '话筒', tip: '桌面话筒对准伸出的尺子，把振动变成电信号' },
  scope: { name: '示波器', tip: '显示波形与周期 T，读出频率 f = 1/T' },
}
const INSTALL_MSG = {
  ruler: '✓ 钢尺（30×2.5 cm，厚 0.8 mm）放到桌边了：0 刻度在左端，伸出桌边多少可以调。',
  clamp: '✓ 压块压在钢尺的桌面部分：压紧后拨动时只有伸出的那一段在振动。',
  mic: '✓ 话筒放好了：对准伸出的钢尺拾音，把振动变成电信号送给示波器。',
  scope: '✓ 示波器接好了：屏幕显示波形与周期 T，频率 f = 1/T。器材齐了！点「▶ 拨动钢尺」。',
}
const ORDER_TEXT = '钢尺 → 压块 → 话筒 → 示波器'
const INIT_MSG = `先把「钢尺」放到桌边（第 1 个器材）。顺序：${ORDER_TEXT}。`

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const clamp01 = v => Math.max(0, Math.min(1, v))

function speedWord(f) {
  if (f < 60) return '很慢'
  if (f < 150) return '较慢'
  if (f < 320) return '中等'
  if (f < 700) return '较快'
  return '很快'
}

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

function drawGhostBox(ctx, x, y, w, h, text, clock) {
  const a = 0.45 + 0.3 * Math.abs(Math.sin(clock * 3.2))
  ctx.save()
  ctx.setLineDash([6, 5])
  ctx.strokeStyle = `rgba(255,196,110,${a.toFixed(3)})`
  ctx.fillStyle = 'rgba(10,16,20,0.38)'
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

/* ================= 器材绘制 ================= */

/** 房间暗底（俯拍桌面：暖光打在桌上） */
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
  const rg = ctx.createRadialGradient(-60, 20, 10, -60, 20, 420)
  rg.addColorStop(0, 'rgba(255,214,150,0.14)')
  rg.addColorStop(1, 'rgba(255,214,150,0)')
  ctx.fillStyle = rg
  ctx.fillRect(lx, top, rx - lx, bot - top)
}

/** 桌面（木纹俯视）：x ∈ [-344, X_EDGE]，y ∈ [-34, 150]，前缘 150..164 */
function drawDesk(ctx, clock) {
  const x0 = -344
  const x1 = X_EDGE
  const y0 = -34
  const y1 = DESK_BOTTOM
  ctx.save()
  /* 投影 */
  ctx.fillStyle = 'rgba(0,0,0,0.35)'
  ctx.fillRect(x1, y0 + 8, 10, y1 - y0 + 10)
  ctx.fillRect(x0, y1 + 6, x1 - x0 + 8, 12)
  /* 桌面木纹 */
  const g = ctx.createLinearGradient(x0, y0, x1, y1)
  g.addColorStop(0, '#8E6040')
  g.addColorStop(0.5, '#7C5233')
  g.addColorStop(1, '#6A4327')
  ctx.fillStyle = g
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0)
  /* 木纹线 */
  ctx.strokeStyle = 'rgba(48,26,12,0.22)'
  ctx.lineWidth = 1.2
  for (let i = 0; i < 7; i++) {
    const yy = y0 + 22 + i * 26 + (i % 2) * 5
    ctx.beginPath()
    ctx.moveTo(x0 + 6, yy)
    ctx.bezierCurveTo(x0 + 120, yy - 5 + Math.sin(clock * 0.4 + i) * 1.2, x1 - 150, yy + 5, x1 - 4, yy)
    ctx.stroke()
  }
  /* 右上角桌面高光 */
  ctx.beginPath()
  ctx.moveTo(x0, y0)
  ctx.lineTo(x1, y0)
  ctx.lineTo(x1, y0 + 10)
  ctx.lineTo(x0, y0 + 18)
  ctx.closePath()
  const hg = ctx.createLinearGradient(0, y0, 0, y0 + 18)
  hg.addColorStop(0, 'rgba(255,228,190,0.22)')
  hg.addColorStop(1, 'rgba(255,228,190,0)')
  ctx.fillStyle = hg
  ctx.fill()
  /* 前缘立面 */
  const fe = ctx.createLinearGradient(0, y1, 0, y1 + 14)
  fe.addColorStop(0, '#5A3820')
  fe.addColorStop(1, '#3A2312')
  ctx.fillStyle = fe
  ctx.fillRect(x0, y1, x1 - x0, 14)
  /* 桌边亮线（右缘） */
  ctx.beginPath()
  ctx.moveTo(x1, y0)
  ctx.lineTo(x1, y1 + 14)
  ctx.strokeStyle = 'rgba(255,224,178,0.55)'
  ctx.lineWidth = 2
  ctx.stroke()
  /* 前缘亮线 */
  ctx.beginPath()
  ctx.moveTo(x0, y1)
  ctx.lineTo(x1, y1)
  ctx.strokeStyle = 'rgba(255,224,178,0.35)'
  ctx.lineWidth = 1.4
  ctx.stroke()
  ctx.restore()
}

/** 一段钢尺（局部坐标：x ∈ [0, lenPx]，y ∈ [0, RULER_W]，absStartPx 为该段左端在整尺上的 cm 坐标 × 10） */
function paintRulerStrip(ctx, lenPx, absStartPx, alpha = 1) {
  if (lenPx <= 0.5) return
  ctx.save()
  ctx.globalAlpha *= alpha
  const g = ctx.createLinearGradient(0, 0, 0, RULER_W)
  g.addColorStop(0, '#F4F7F9')
  g.addColorStop(0.16, '#D9E1E6')
  g.addColorStop(0.46, '#B7C3CA')
  g.addColorStop(0.8, '#8C9AA3')
  g.addColorStop(1, '#64737D')
  rr(ctx, 0, 0, lenPx, RULER_W, 1.5)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#1D2830'
  ctx.lineWidth = 1.3
  ctx.stroke()
  /* 刻度（裁在尺身内） */
  ctx.save()
  rr(ctx, 0.6, 0.6, lenPx - 1.2, RULER_W - 1.2, 1)
  ctx.clip()
  const cmFrom = Math.max(0, Math.floor(absStartPx / PX_PER_CM))
  const cmTo = Math.min(RULER.lengthCm, Math.ceil((absStartPx + lenPx) / PX_PER_CM))
  ctx.lineCap = 'butt'
  for (let mm = cmFrom * 10; mm <= cmTo * 10; mm++) {
    const lx = mm - absStartPx // 1 mm = 1 px
    if (lx < 1 || lx > lenPx - 1) continue
    const isCm = mm % 10 === 0
    const isHalf = mm % 5 === 0
    ctx.beginPath()
    ctx.moveTo(lx, 1.4)
    ctx.lineTo(lx, isCm ? 8.6 : isHalf ? 6.4 : 3.8)
    ctx.strokeStyle = isCm ? 'rgba(18,30,38,0.85)' : isHalf ? 'rgba(18,30,38,0.55)' : 'rgba(18,30,38,0.30)'
    ctx.lineWidth = isCm ? 1 : 0.6
    ctx.stroke()
    if (isCm && (mm / 10) % 5 === 0) {
      ctx.save()
      ctx.fillStyle = '#1E2B33'
      ctx.font = `700 6.4px ${MONO}`
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.fillText(String(mm / 10), lx + 1.5, 17.6)
      ctx.restore()
    }
  }
  /* 尺身底部反光 */
  const rg = ctx.createLinearGradient(0, 10, 0, RULER_W)
  rg.addColorStop(0, 'rgba(255,255,255,0)')
  rg.addColorStop(0.7, 'rgba(255,255,255,0.16)')
  rg.addColorStop(1, 'rgba(255,255,255,0.02)')
  ctx.fillStyle = rg
  ctx.fillRect(0, 10, lenPx, RULER_W - 10)
  ctx.restore()
  ctx.restore()
}

/** 钢尺（俯视）：x1 = X_EDGE + L·10，x0 = x1 − 300；vib 时悬出段绕桌边摆动（慢放示意） */
function drawRuler(ctx, s, L, clock) {
  const Lpx = L * PX_PER_CM
  const x1 = X_EDGE + Lpx
  const x0 = x1 - RULER_LEN_PX
  const cy = RULER_Y + RULER_W / 2
  const vib = s.vib
  let u = 0
  if (vib) u = clamp01((((clock - vib.t0) * 1000) / CYCLE_MS))

  /* 桌面部分（静止，压块压紧） */
  ctx.save()
  ctx.translate(x0, RULER_Y)
  paintRulerStrip(ctx, X_EDGE - x0, 0, 1)
  ctx.restore()

  /* 悬出段 */
  const drawOver = (ang, alpha) => {
    ctx.save()
    ctx.translate(X_EDGE, cy)
    ctx.rotate(ang)
    ctx.translate(0, -RULER_W / 2)
    paintRulerStrip(ctx, Lpx, RULER_LEN_PX - Lpx, alpha)
    ctx.restore()
  }
  if (vib) {
    const env = Math.exp(-1.7 * u)
    const amp = 14 * env + 1.4
    const thetaMax = amp / Math.max(24, Lpx)
    const fVis = 4.6 + 9.5 * clamp01(Math.log(vib.f / 29) / Math.log(725 / 29)) // 慢放示意：29 Hz→4.6 次/秒，725 Hz→14.1 次/秒
    const ang = thetaMax * Math.sin(2 * Math.PI * fVis * (clock - vib.t0))
    for (const k of [-1, -0.78, -0.55, -0.3, 0.3, 0.55, 0.78, 1]) drawOver(ang * k, 0.11)
    drawOver(ang, 1)
    /* 振动范围提示弧（桌边到尖端的扇形轮廓） */
    ctx.save()
    ctx.strokeStyle = `rgba(120,220,255,${(0.25 + 0.35 * env).toFixed(3)})`
    ctx.lineWidth = 1
    ctx.setLineDash([3, 3])
    const r = Math.hypot(Lpx, 0)
    for (const sgn of [-1, 1]) {
      ctx.beginPath()
      ctx.arc(X_EDGE, cy, r, sgn * thetaMax - 0.0, sgn * thetaMax)
      ctx.stroke()
    }
    ctx.restore()
  } else {
    drawOver(0, 1)
  }

  /* 刻度尺量到尖端：伸出长度 L 标注 */
  const ya = RULER_Y - 15
  ctx.save()
  ctx.strokeStyle = '#FFD54F'
  ctx.fillStyle = '#FFD54F'
  ctx.lineWidth = 1.3
  ctx.beginPath()
  ctx.moveTo(X_EDGE, ya - 5)
  ctx.lineTo(X_EDGE, ya + 5)
  ctx.moveTo(x1, ya - 5)
  ctx.lineTo(x1, ya + 5)
  ctx.moveTo(X_EDGE + 5, ya)
  ctx.lineTo(x1 - 5, ya)
  ctx.stroke()
  /* 箭头 */
  for (const [ax, dir] of [[X_EDGE + 2, 1], [x1 - 2, -1]]) {
    ctx.beginPath()
    ctx.moveTo(ax, ya)
    ctx.lineTo(ax + dir * 6, ya - 3)
    ctx.lineTo(ax + dir * 6, ya + 3)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()
  txt(ctx, `伸出 L = ${L.toFixed(1)} cm`, (X_EDGE + x1) / 2, ya - 14, '#FFD54F', 9.2, 'center', 800, MONO)

  /* 指尖拖拽提示（run 且静止时） */
  if (s.phase === 'run' && !vib) {
    const cxx = x1 - 8
    const cyy = cy
    const a = 0.55 + 0.35 * Math.abs(Math.sin(clock * 3))
    ctx.save()
    ctx.strokeStyle = `rgba(255,213,79,${a.toFixed(3)})`
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.arc(cxx, cyy, 13, 0, Math.PI * 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(cxx - 4, cyy)
    ctx.lineTo(cxx + 4, cyy)
    ctx.moveTo(cxx + 1.5, cyy - 2.6)
    ctx.lineTo(cxx + 4, cyy)
    ctx.lineTo(cxx + 1.5, cyy + 2.6)
    ctx.stroke()
    ctx.restore()
  }
}

/** 压块：压在钢尺桌面部分（紧靠桌边），金属块俯视带倒角与沟槽 */
function drawClamp(ctx, centerY) {
  const cx = X_EDGE - 30
  const w = 42 // 4.2 cm（1 cm = 10 px，约 4×4 cm 铁块）
  const h = RULER_W + 18
  ctx.save()
  /* 投影 */
  ctx.fillStyle = 'rgba(0,0,0,0.35)'
  rr(ctx, cx - w / 2 + 3, centerY - h / 2 + 4, w, h, 4)
  ctx.fill()
  /* 块体 */
  const g = ctx.createLinearGradient(cx - w / 2, centerY - h / 2, cx + w / 2, centerY + h / 2)
  g.addColorStop(0, '#8D9BA5')
  g.addColorStop(0.35, '#5E6D78')
  g.addColorStop(0.65, '#48555F')
  g.addColorStop(1, '#2E3941')
  rr(ctx, cx - w / 2, centerY - h / 2, w, h, 4)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#111A20'
  ctx.lineWidth = 1.6
  ctx.stroke()
  /* 倒角高光 */
  ctx.beginPath()
  ctx.moveTo(cx - w / 2 + 4, centerY - h / 2 + 3)
  ctx.lineTo(cx + w / 2 - 4, centerY - h / 2 + 3)
  ctx.strokeStyle = 'rgba(255,255,255,0.42)'
  ctx.lineWidth = 1.4
  ctx.stroke()
  /* 防滑沟槽 */
  ctx.strokeStyle = 'rgba(10,16,20,0.45)'
  ctx.lineWidth = 1.2
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath()
    ctx.moveTo(cx - w / 2 + 7, centerY + i * 9)
    ctx.lineTo(cx + w / 2 - 7, centerY + i * 9)
    ctx.stroke()
  }
  /* 顶部螺丝 */
  ctx.beginPath()
  ctx.arc(cx, centerY - h / 2 + 8, 3.4, 0, Math.PI * 2)
  ctx.fillStyle = '#C5D0D8'
  ctx.fill()
  ctx.strokeStyle = '#1B252D'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(cx - 2.4, centerY - h / 2 + 8)
  ctx.lineTo(cx + 2.4, centerY - h / 2 + 8)
  ctx.stroke()
  ctx.restore()
}

/** 桌面话筒：Ø24 px 拾音头 + 短支架 + 线缆（俯视） */
function drawMic(ctx, clock, vib) {
  const cx = -36
  const cy = 112
  ctx.save()
  /* 投影 */
  ctx.fillStyle = 'rgba(0,0,0,0.3)'
  ctx.beginPath()
  ctx.ellipse(cx + 3, cy + 6, 18, 12, 0, 0, Math.PI * 2)
  ctx.fill()
  /* 支架底座 */
  ctx.beginPath()
  ctx.ellipse(cx, cy + 10, 15, 9, 0, 0, Math.PI * 2)
  ctx.fillStyle = '#2B343B'
  ctx.fill()
  ctx.strokeStyle = '#0E1418'
  ctx.lineWidth = 1.4
  ctx.stroke()
  /* 支杆 */
  ctx.strokeStyle = '#39454D'
  ctx.lineWidth = 5
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(cx + 6, cy + 8)
  ctx.lineTo(cx + 2, cy - 2)
  ctx.stroke()
  /* 线缆（弯向左侧出画） */
  ctx.strokeStyle = '#20282E'
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.moveTo(cx - 10, cy + 12)
  ctx.bezierCurveTo(cx - 40, cy + 26, cx - 70, cy + 12, cx - 110, cy + 22)
  ctx.stroke()
  /* 拾音头外壳（泡沫防风罩 + 金属网） */
  const g = ctx.createRadialGradient(cx - 5, cy - 6, 2, cx, cy, 14)
  g.addColorStop(0, '#7A8A96')
  g.addColorStop(0.55, '#3C4952')
  g.addColorStop(1, '#161D22')
  ctx.beginPath()
  ctx.arc(cx, cy - 2, 12.5, 0, Math.PI * 2)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#0C1216'
  ctx.lineWidth = 1.5
  ctx.stroke()
  /* 网孔 */
  ctx.fillStyle = 'rgba(190,210,220,0.42)'
  for (let ring = 0; ring < 2; ring++) {
    const rr0 = ring === 0 ? 3.2 : 7
    const n = ring === 0 ? 6 : 11
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + ring * 0.3
      ctx.beginPath()
      ctx.arc(cx + Math.cos(a) * rr0, cy - 2 + Math.sin(a) * rr0, 0.95, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  /* 录音指示灯 */
  ctx.beginPath()
  ctx.arc(cx + 9, cy + 10, 2.3, 0, Math.PI * 2)
  ctx.fillStyle = vib ? '#FF5252' : '#5A3020'
  ctx.fill()
  if (vib) {
    ctx.shadowColor = '#FF5252'
    ctx.shadowBlur = 6
    ctx.fill()
    ctx.shadowBlur = 0
  }
  /* 拾音波纹（朝右上方的钢尺） */
  if (vib) {
    const k = 0.6 + 0.4 * Math.abs(Math.sin(clock * 10))
    for (let i = 0; i < 3; i++) {
      ctx.beginPath()
      ctx.arc(cx + 4, cy - 6, 17 + i * 7, -1.15, -0.35)
      ctx.strokeStyle = `rgba(77,208,225,${(0.75 * k * (1 - i * 0.22)).toFixed(3)})`
      ctx.lineWidth = 1.7
      ctx.lineCap = 'round'
      ctx.stroke()
    }
  }
  ctx.restore()
}

/* ================= 顶部仪表卡：示波器 + 频率计 ================= */

function drawScopeCard(ctx, s, clock) {
  const x0 = -344
  const y0 = -160
  const cw = 324
  const ch = 104
  const sx = x0 + 8
  const sy = y0 + 24
  const sw = cw - 16
  const sh = 58
  const ix = sx + 6
  const iw = sw - 12
  const iy = sy + sh / 2

  ctx.save()
  rr(ctx, x0, y0, cw, ch, 9)
  ctx.fillStyle = 'rgba(8,14,18,0.82)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,160,185,0.4)'
  ctx.lineWidth = 1.2
  ctx.stroke()

  const vib = s.vib
  const fShow = vib ? vib.f : (s.last ? s.last.f : null)
  txt(ctx, '📟 示波器（话筒拾音 · 波形）', x0 + 10, y0 + 13, '#CFD8DC', 9.4, 'left', 800)
  if (fShow) {
    txt(ctx, `T = ${fmtPeriodMs(fShow)}`, x0 + cw - 10, y0 + 13, '#FFD54F', 8.4, 'right', 800, MONO)
  } else {
    txt(ctx, '待机', x0 + cw - 10, y0 + 13, '#78909C', 8.4, 'right', 700)
  }

  /* 屏幕 */
  rr(ctx, sx, sy, sw, sh, 5)
  const sg = ctx.createLinearGradient(0, sy, 0, sy + sh)
  sg.addColorStop(0, '#0D231B')
  sg.addColorStop(1, '#07120E')
  ctx.fillStyle = sg
  ctx.fill()
  ctx.strokeStyle = 'rgba(110,200,150,0.55)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  /* 网格：10 列（5 ms/格）× 4 行 */
  ctx.save()
  rr(ctx, sx + 1, sy + 1, sw - 2, sh - 2, 4)
  ctx.clip()
  ctx.strokeStyle = 'rgba(110,220,160,0.14)'
  ctx.lineWidth = 0.8
  for (let i = 1; i < SCOPE_COLS; i++) {
    const gx2 = sx + (sw * i) / SCOPE_COLS
    ctx.beginPath()
    ctx.moveTo(gx2, sy)
    ctx.lineTo(gx2, sy + sh)
    ctx.stroke()
  }
  for (let i = 1; i < 4; i++) {
    const gy2 = sy + (sh * i) / 4
    ctx.beginPath()
    ctx.moveTo(sx, gy2)
    ctx.lineTo(sx + sw, gy2)
    ctx.stroke()
  }
  /* 中线更亮 */
  ctx.strokeStyle = 'rgba(110,220,160,0.3)'
  ctx.beginPath()
  ctx.moveTo(sx, iy)
  ctx.lineTo(sx + sw, iy)
  ctx.stroke()

  if (fShow) {
    const u = vib ? clamp01(((clock - vib.t0) * 1000) / CYCLE_MS) : 1
    const amp = vib ? 21 * (0.42 + 0.58 * Math.exp(-1.9 * u)) : 17
    ctx.beginPath()
    for (let px = 0; px <= iw; px += 1) {
      const tt = (px / iw) * SCOPE_SPAN
      const yy = iy - amp * Math.sin(2 * Math.PI * fShow * tt)
      if (px === 0) ctx.moveTo(ix + px, yy)
      else ctx.lineTo(ix + px, yy)
    }
    ctx.strokeStyle = '#7CFFB2'
    ctx.lineWidth = 1.9
    ctx.lineJoin = 'round'
    ctx.shadowColor = '#7CFFB2'
    ctx.shadowBlur = vib ? 7 : 3
    ctx.stroke()
    ctx.shadowBlur = 0

    /* 一个周期 T 的括号（第一个全振动） */
    const T = 1 / fShow
    const pxT = (T / SCOPE_SPAN) * iw
    const by = sy + 15
    if (pxT >= 15) {
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.moveTo(ix, by - 4)
      ctx.lineTo(ix, by)
      ctx.lineTo(ix + pxT, by)
      ctx.lineTo(ix + pxT, by - 4)
      ctx.stroke()
      txt(ctx, 'T', ix + pxT / 2, by - 8, '#FFFFFF', 7.6, 'center', 800, MONO)
    } else {
      txt(ctx, 'T 很短 · 波很密', ix + 4, by - 8, '#FFFFFF', 6.8, 'left', 800)
    }
    /* 播放光点 */
    if (vib) {
      const pxp = ix + iw * 0.5
      const yyp = iy - amp * Math.sin(2 * Math.PI * fShow * (0.5 * SCOPE_SPAN))
      ctx.beginPath()
      ctx.arc(pxp, yyp, 2.8, 0, Math.PI * 2)
      ctx.fillStyle = '#FFFFFF'
      ctx.fill()
    }
  } else {
    ctx.beginPath()
    ctx.moveTo(ix, iy)
    ctx.lineTo(ix + iw, iy)
    ctx.strokeStyle = 'rgba(124,255,178,0.5)'
    ctx.lineWidth = 1.3
    ctx.stroke()
    txt(ctx, '点「▶ 拨动钢尺」，看波形与周期 T', ix + iw / 2, iy - 14, 'rgba(160,220,190,0.85)', 8.4, 'center', 700)
  }
  txt(ctx, '0', sx + 4, sy + sh - 7, 'rgba(200,230,201,0.7)', 6.4, 'left', 700, MONO)
  txt(ctx, '50 ms', sx + sw - 4, sy + sh - 7, 'rgba(200,230,201,0.7)', 6.4, 'right', 700, MONO)
  ctx.restore()

  txt(ctx, '时基 5 ms/格（满屏 50 ms）· 伸出越短 → 波越密 → 频率越高', x0 + cw / 2, y0 + ch - 12, '#78909C', 7.4, 'center', 600)
  ctx.restore()
}

function drawCalcCard(ctx, s) {
  const x0 = 0
  const y0 = -160
  const cw = 344
  const ch = 104
  const L = s.L
  const last = s.last
  ctx.save()
  rr(ctx, x0, y0, cw, ch, 9)
  ctx.fillStyle = 'rgba(14,24,30,0.8)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,160,185,0.4)'
  ctx.lineWidth = 1.2
  ctx.stroke()

  txt(ctx, '🎵 频率计：f = 1 / T', x0 + 12, y0 + 13, '#CFD8DC', 9.4, 'left', 800)
  txt(ctx, '钢尺 30 cm · 厚 0.8 mm', x0 + cw - 10, y0 + 13, '#78909C', 8.4, 'right', 600)

  if (last) {
    txt(ctx, `① 伸出长度 L = ${last.L.toFixed(1)} cm`, x0 + 12, y0 + 33, '#E8F1F6', 9.2, 'left', 700, FONT)
    txt(ctx, `② 周期 T = 1/f = ${last.T}　→　f = ${last.f} Hz`, x0 + 12, y0 + 50, '#E8F1F6', 9.2, 'left', 700, FONT)
    /* 大号频率数字 */
    ctx.save()
    ctx.font = `800 21px ${MONO}`
    const fw = ctx.measureText(`${last.f}`).width
    ctx.restore()
    txt(ctx, `${last.f}`, x0 + 12, y0 + 76, '#69F0AE', 21, 'left', 800, MONO)
    txt(ctx, 'Hz', x0 + 12 + fw + 4, y0 + 79, '#69F0AE', 11, 'left', 800, MONO)
    txt(ctx, `音调：${last.word} · 振动${last.speed}`, x0 + 12 + fw + 26, y0 + 76, '#FFD54F', 9.4, 'left', 800)
  } else {
    txt(ctx, `① 伸出长度 L = ${L.toFixed(1)} cm`, x0 + 12, y0 + 33, '#90A4AE', 9.2, 'left', 700)
    txt(ctx, '② 频率 f = 1/T = ?　周期 T = ?', x0 + 12, y0 + 50, '#78909C', 9.2, 'left', 700)
    txt(ctx, '— —', x0 + 12, y0 + 76, '#78909C', 16, 'left', 800, MONO)
    txt(ctx, '点「▶ 拨动钢尺」测出频率', x0 + 66, y0 + 76, '#90A4AE', 9, 'left', 700)
  }
  txt(ctx, '伸出越短 → 振动越快 → 频率越高 → 音调越高', x0 + 12, y0 + ch - 9, '#78909C', 7.9, 'left', 600)
  ctx.restore()
}

/* ================= 场景总绘制 ================= */
function summaryText(s) {
  if (s.phase === 'build') return '先把器材按顺序装好：钢尺 → 压块 → 话筒 → 示波器'
  const vib = s.vib
  if (vib) return `正在振动：伸出 L = ${vib.L.toFixed(1)} cm → f = ${vib.f} Hz（T = ${fmtPeriodMs(vib.f)}）· 听一听音调高低`
  if (s.last) return `L = ${s.last.L.toFixed(1)} cm 时 f = ${s.last.f} Hz（T = ${s.last.T}），振动${s.last.speed}；伸出越短 → 频率越高 → 音调越高`
  return '拖动钢尺改变伸出长度 L，点「▶ 拨动钢尺」听音调、看波形与频率 f'
}

function drawScene(ctx, s, W, clock) {
  const inst = s.installed
  const run = s.phase === 'run'
  const ox = W > 760 ? 110 : 0
  const L = s.L
  const fShow = s.vib ? s.vib.f : (s.last ? s.last.f : null)

  drawRoom(ctx, W, DESIGN_H)
  drawDesk(ctx, clock)

  /* ---- 顶部两张卡：示波器 + 频率计 ---- */
  if (inst.scope) {
    drawScopeCard(ctx, s, clock)
    drawCalcCard(ctx, s)
  } else {
    drawGhostBox(ctx, -182, -108, 324, 100, '示波器（看波形）', clock)
    drawGhostBox(ctx, 172, -108, 344, 100, '频率计（读 f、T）', clock)
  }

  /* ---- 未安装器材的幽灵框 ---- */
  if (!inst.ruler) drawGhostBox(ctx, -150, 56, 300, 44, '钢尺 30×2.5 cm', clock)
  if (!inst.clamp) drawGhostBox(ctx, X_EDGE - 30, 56, 52, 50, '压块', clock)
  if (!inst.mic) drawGhostBox(ctx, -36, 116, 62, 48, '话筒', clock)

  /* ---- 桌面器材（安装顺序画） ---- */
  if (inst.ruler) drawRuler(ctx, s, L, clock)
  if (inst.clamp) {
    drawClamp(ctx, RULER_Y + RULER_W / 2)
    txt(ctx, '压块', X_EDGE - 30, RULER_Y + RULER_W + 27, '#FFE0B2', 8.4, 'center', 800)
  }
  if (inst.mic) {
    drawMic(ctx, clock, run && s.vib)
    txt(ctx, '话筒（拾音）', -36, DESK_BOTTOM - 7, '#FBE9D0', 8.4, 'center', 800)
  }

  /* ---- 底部说明两行 ---- */
  const cap1 = inst.ruler
    ? (fShow
      ? `伸出 L = ${L.toFixed(1)} cm → 频率 f = ${fShow} Hz，周期 T = ${fmtPeriodMs(fShow)} · 音调：${pitchWord(fShow)}`
      : '钢尺 30 cm × 2.5 cm（厚 0.8 mm）· 压块压紧桌面部分 · 话筒拾音 → 示波器读周期 T、算频率 f = 1/T')
    : '钢尺 30 cm × 2.5 cm（厚 0.8 mm）· 压块压紧桌面部分 · 话筒拾音 → 示波器读周期 T、算频率 f = 1/T'
  txt(ctx, cap1, 0, 180, '#CFD8DC', 9.4, 'center', 700)
  txt(ctx, '拖动伸出的钢尺或拉右侧滑块改 L（3~15 cm）· 1 cm = 10 px（全程 1:1）· 振动画面慢放，声音是真实频率', 0, 197, '#78909C', 8.2, 'center', 600)

  /* ---- 顶部阶段标题 ---- */
  const count = ORDER.filter(k => inst[k]).length
  const head = s.phase === 'build'
    ? `① 装器材（${count}/4）：按顺序点右侧器材台卡片`
    : s.vib
      ? '② 拨动中：钢尺在振动 → 话筒拾音 → 示波器显示波形与频率'
      : s.last
        ? '② 看示波器与频率计：拖动尺子改变伸出长度 L，再拨动对比'
        : '② 点「▶ 拨动钢尺」（或直接点画布上伸出的尺子）：听音调、看频率'
  txt(ctx, head, -344 + ox, -214, '#E8F1F6', 13, 'left', 800)
  txt(
    ctx,
    s.phase === 'build'
      ? `装配顺序：${ORDER_TEXT}`
      : '音调由频率决定：f = 1/T（T 为周期）· 悬臂钢尺 f ∝ 1/L² · 1 cm = 10 px（全程 1:1）',
    -344 + ox, -194, '#90A4AE', 9.2, 'left', 600,
  )
  const vib = !!s.vib
  tagRight(ctx, 344, -222, vib ? '● 振动中' : s.last ? '● 已测得 · 可换长度' : '○ 待拨动', {
    bg: vib ? 'rgba(255,152,0,0.45)' : s.last ? 'rgba(27,94,32,0.55)' : 'rgba(38,50,56,0.7)',
    stroke: vib ? '#FFB74D' : s.last ? '#66BB6A' : 'rgba(120,144,156,0.5)',
    color: vib ? '#FFE0B2' : s.last ? '#B9F6CA' : '#90A4AE',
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

export default function NbSoundPitchLab() {
  const canvasRef = useRef(null)
  const animRef = useRef(null)
  const toneRef = useRef(null)
  const dragRef = useRef({ active: false, pid: null, startX: 0, L0: 8, moved: false })
  const compact = useCompactUI()
  const [portrait, setPortrait] = useState(() => typeof window !== 'undefined'
    && window.matchMedia('(orientation: portrait)').matches)
  const [, setUi] = useState(0)
  const bump = () => setUi(v => v + 1)
  const lastKey = useRef('')
  const R_ = useRef({ k: 1, W: DESIGN_W, H: DESIGN_H })

  const S_ = useRef({
    phase: 'build',
    installed: { ruler: false, clamp: false, mic: false, scope: false },
    msg: INIT_MSG,
    L: RULER_RANGE.defaultCm,
    clock: 0,
    vib: null,
    last: null,
    rows: [],
  })

  function getTone() {
    if (!toneRef.current) toneRef.current = createPitchTone()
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

      /* 振动结束 */
      if (s.vib && (s.clock - s.vib.t0) * 1000 >= CYCLE_MS) {
        s.vib = null
      }

      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.restore()
      ctx.save()
      ctx.translate(R.current.W / 2, R.current.H / 2)
      drawScene(ctx, s, R.current.W, now / 1000)
      ctx.restore()

      const count = ORDER.filter(k => s.installed[k]).length
      const key = `${s.phase}|${count}|${s.msg}|${s.vib ? 'v' : ''}|${s.last ? s.last.L : ''}|${s.rows.length}`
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

  function setL(v) {
    const s = S_.current
    const step = RULER_RANGE.stepCm
    const L = Math.round(clamp(v, RULER_RANGE.minCm, RULER_RANGE.maxCm) / step) * step
    if (L === s.L) return
    s.L = L
    s.vib = null
    s.last = null
    s.msg = `伸出长度 L 调到 ${L.toFixed(1)} cm：点「▶ 拨动钢尺」，听听音调、看频率是多少？`
    bump()
  }

  function pluck() {
    const s = S_.current
    if (s.phase !== 'run') return
    const tone = getTone()
    tone.unlock()
    const L = s.L
    const f = rulerFreqInt(L)
    const T = fmtPeriodMs(f)
    const word = pitchWord(f)
    const speed = speedWord(f)
    tone.pluck(f, 0.82)
    s.vib = { t0: s.clock || performance.now() / 1000, L, f }
    s.last = { L, f, T, word, speed }
    const row = { key: `L:${L}`, L: `${L.toFixed(1)} cm`, f: `${f} Hz`, T, speed }
    const i = s.rows.findIndex(r => r.key === row.key)
    if (i >= 0) s.rows[i] = row
    else s.rows.push(row)
    s.rows.sort((a, b) => parseFloat(a.L) - parseFloat(b.L))
    s.msg = `♪ 拨动伸出 ${L.toFixed(1)} cm 的钢尺：振动${speed}，f = ${f} Hz（T = ${T}），音调：${word}。`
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

  function resetAll() {
    const s = S_.current
    s.phase = 'build'
    s.installed = { ruler: false, clamp: false, mic: false, scope: false }
    s.msg = INIT_MSG
    s.L = RULER_RANGE.defaultCm
    s.vib = null
    s.last = null
    s.rows = []
    dragRef.current.active = false
    if (toneRef.current) toneRef.current.stop()
    lastKey.current = ''
    bump()
  }

  /* ---------------- 画布指针：拖尺子改 L / 点一下拨动 ---------------- */
  function toDesign(e) {
    const c = canvasRef.current
    const r = c.getBoundingClientRect()
    const k = R_.current.k || 1
    return { x: (e.clientX - r.left - r.width / 2) / k, y: (e.clientY - r.top - r.height / 2) / k }
  }

  function inRuler(p, s) {
    const x1 = X_EDGE + s.L * PX_PER_CM
    return p.x >= X_EDGE - 12 && p.x <= x1 + 18 && p.y >= RULER_Y - 20 && p.y <= RULER_Y + RULER_W + 22
  }

  const onDown = e => {
    const s = S_.current
    if (s.phase !== 'run' || !s.installed.ruler) return
    const p = toDesign(e)
    if (!inRuler(p, s)) return
    dragRef.current = { active: true, pid: e.pointerId, startX: p.x, L0: s.L, moved: false }
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* ignore */ }
    e.currentTarget.style.cursor = 'grabbing'
  }

  const onMove = e => {
    const s = S_.current
    const c = canvasRef.current
    const d = dragRef.current
    if (!d.active) {
      if (c && s.phase === 'run' && s.installed.ruler && !s.vib) {
        c.style.cursor = inRuler(toDesign(e), s) ? 'grab' : 'default'
      }
      return
    }
    const p = toDesign(e)
    const dx = p.x - d.startX
    if (Math.abs(dx) > 3) d.moved = true
    if (d.moved) setL(d.L0 + dx / PX_PER_CM)
  }

  const onUp = () => {
    const c = canvasRef.current
    const d = dragRef.current
    if (!d.active) return
    try {
      if (d.pid != null && c) c.releasePointerCapture(d.pid)
    } catch { /* ignore */ }
    d.active = false
    if (c) c.style.cursor = 'grab'
    if (!d.moved) pluck()
  }

  /* ---------------- 渲染 ---------------- */
  const s = S_.current
  const inst = s.installed
  const nextPart = ORDER.find(k => !inst[k])
  const compactSide = compact && !portrait
  const rows = s.rows
  const doneAll = rows.length >= 3
  const vib = !!s.vib
  const last = s.last

  const statusHeading = s.phase === 'build'
    ? (ORDER.filter(k => inst[k]).length === 0 ? '🔧 先装「钢尺」' : '🔧 装配中')
    : vib
      ? '♪ 正在振动'
      : last ? '✓ 已测得频率' : '✓ 已装好 · 待拨动'

  return (
    <div className="pit" style={{ ...styles.wrap, ...(compact && portrait ? styles.wrapStack : null) }}>
      <div className="pit-canvas" style={{ ...styles.pane, ...(compact && portrait ? styles.paneStack : null) }}>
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
        className="pit-bench"
        style={{
          ...styles.bench,
          ...(compact ? (portrait ? styles.benchStack : styles.benchCompact) : null),
        }}
      >
        <div style={styles.benchHead}>
          <span style={{ ...styles.benchTitle, ...(compact ? { fontSize: 12 } : null) }}>🧰 器材台</span>
          <span style={{ ...styles.benchSub, ...(compact ? { fontSize: 9 } : null) }}>
            {s.phase === 'build' ? (compact ? '按顺序点卡片装配' : '按顺序点卡片装到实验台') : (compact ? '拖尺子 / 点一下拨动' : '调伸出长度、拨动钢尺、看波形')}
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
                className={`pit-part${on ? ' is-on' : ''}${isNext ? ' is-next' : ''}`}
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
          <b style={{ color: s.phase === 'build' ? '#EF6C00' : vib ? '#C62828' : '#2E7D32', fontSize: compact ? 10.5 : 11 }}>
            {statusHeading}
          </b>
          <span style={{ color: '#546E7A', lineHeight: 1.55 }}>{s.msg}</span>
        </div>

        {s.phase === 'run' && (
          <>
            <button
              type="button"
              className="pit-primary"
              data-act="pluck"
              style={{ ...styles.primary, ...(compact ? { padding: '6px 4px', fontSize: 11.5 } : null) }}
              onClick={pluck}
            >
              {vib ? '♪ 正在振动…（再点重拨）' : '▶ 拨动钢尺'}
            </button>

            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>📏 钢尺伸出桌边的长度 L</span>
                <b style={{ ...styles.ctlVal, color: '#E65100', ...(compact ? { fontSize: 10 } : null) }}>{s.L.toFixed(1)} cm</b>
              </div>
              <input
                type="range"
                className="pit-range"
                min={RULER_RANGE.minCm}
                max={RULER_RANGE.maxCm}
                step={RULER_RANGE.stepCm}
                value={s.L}
                onChange={e => setL(parseFloat(e.target.value))}
                style={styles.range}
                aria-label="钢尺伸出桌边的长度"
              />
              <div style={styles.rangeScale}>
                {compact ? (
                  <>
                    <span>3 短</span>
                    <span>拖尺子 / 滑块</span>
                    <span>15 长</span>
                  </>
                ) : (
                  <>
                    <span>{RULER_RANGE.minCm} cm（短·音调高）</span>
                    <span>拖尺子 / 滑块</span>
                    <span>{RULER_RANGE.maxCm} cm（长·音调低）</span>
                  </>
                )}
              </div>
            </div>

            <div style={styles.readRow}>
              {[
                { label: '伸出长度', value: `${s.L.toFixed(1)} cm`, color: '#455A64' },
                { label: '频率 f', value: last ? `${last.f} Hz` : '—', color: '#E65100' },
                { label: '周期 T', value: last ? last.T : '—', color: '#2E7D32' },
              ].map(c => (
                <div key={c.label} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8.5 } : null) }}>
                  <span>{c.label}</span>
                  <b style={{ color: c.color, fontSize: compact ? 10 : 12 }}>{c.value}</b>
                </div>
              ))}
            </div>

            {!compact && (
              <div style={styles.tipBox}>
                💡 钢尺伸出桌边越短，振动越快，频率越高，音调越高（悬臂尺一阶振动 <b>f ∝ 1/L²</b>）。音调由频率决定，与拨动轻重（响度）无关。
              </div>
            )}

            <div style={styles.tableBox}>
              <div style={styles.tableTitle}>📒 观察记录</div>
              <table style={{ ...styles.table, ...(compact ? { fontSize: 8.8 } : null) }}>
                <thead>
                  <tr>
                    <th style={styles.th}>伸出 L</th>
                    <th style={styles.th}>频率 f</th>
                    <th style={styles.th}>周期 T</th>
                    {!compact && <th style={styles.th}>振动快慢</th>}
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={compact ? 3 : 4} style={styles.tdEmpty}>
                        拖动尺子改伸出长度 L，点「▶ 拨动钢尺」→ 记录频率 f 与周期 T
                      </td>
                    </tr>
                  )}
                  {rows.map(r => (
                    <tr key={r.key}>
                      <td style={{ ...styles.td, fontWeight: 700, color: '#37474F' }}>{r.L}</td>
                      <td style={{ ...styles.td, color: '#E65100', fontWeight: 700 }}>{r.f}</td>
                      <td style={{ ...styles.td, color: '#2E7D32', fontWeight: 700 }}>{r.T}</td>
                      {!compact && <td style={{ ...styles.td, color: '#6A1B9A' }}>{r.speed}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {doneAll && (
              <div style={styles.conclusion} data-role="conclusion">
                <b style={{ color: '#2E7D32' }}>结论：</b>钢尺伸出桌边越短，振动越快，频率越高，音调越高；伸出越长，振动越慢，频率越低，音调越低。f = 1/T，且 f ∝ 1/L²（L 变为 2 倍，f 变为原来的 1/4）。
              </div>
            )}
          </>
        )}

        <button type="button" className="pit-reset" style={styles.resetBtn} onClick={resetAll}>↺ 重新开始</button>
      </aside>
    </div>
  )
}

/* ================= 卡片缩略图 ================= */

function drawThumb(ctx, kind) {
  ctx.clearRect(0, 0, 96, 44)
  if (kind === 'ruler') {
    /* 钢尺 */
    const g = ctx.createLinearGradient(0, 14, 0, 28)
    g.addColorStop(0, '#E8EEF1')
    g.addColorStop(0.5, '#AEB9C0')
    g.addColorStop(1, '#6E7C86')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.roundRect(8, 15, 80, 13, 2)
    ctx.fill()
    ctx.strokeStyle = '#22303A'
    ctx.lineWidth = 1.1
    ctx.stroke()
    ctx.strokeStyle = 'rgba(20,32,40,0.7)'
    ctx.lineWidth = 0.8
    for (let i = 0; i <= 16; i++) {
      const x = 10 + i * (76 / 16)
      ctx.beginPath()
      ctx.moveTo(x, 15.5)
      ctx.lineTo(x, i % 4 === 0 ? 22 : 18.5)
      ctx.stroke()
    }
    /* 压块 */
    ctx.fillStyle = '#5E6D78'
    ctx.beginPath()
    ctx.roundRect(14, 11, 14, 21, 2)
    ctx.fill()
    ctx.strokeStyle = '#16202A'
    ctx.stroke()
  } else if (kind === 'clamp') {
    /* 压块 + 下方钢尺局部 */
    ctx.fillStyle = '#AEB9C0'
    ctx.fillRect(8, 29, 80, 6)
    ctx.strokeStyle = '#22303A'
    ctx.lineWidth = 1
    ctx.strokeRect(8, 29, 80, 6)
    const g = ctx.createLinearGradient(20, 6, 76, 38)
    g.addColorStop(0, '#8D9BA5')
    g.addColorStop(0.5, '#5E6D78')
    g.addColorStop(1, '#2E3941')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.roundRect(28, 6, 40, 32, 3)
    ctx.fill()
    ctx.strokeStyle = '#111A20'
    ctx.lineWidth = 1.2
    ctx.stroke()
    ctx.strokeStyle = 'rgba(10,16,20,0.5)'
    for (const y of [16, 22, 28]) {
      ctx.beginPath()
      ctx.moveTo(33, y)
      ctx.lineTo(63, y)
      ctx.stroke()
    }
    ctx.beginPath()
    ctx.arc(48, 11.5, 2.6, 0, Math.PI * 2)
    ctx.fillStyle = '#C5D0D8'
    ctx.fill()
  } else if (kind === 'mic') {
    /* 话筒 */
    ctx.strokeStyle = '#263238'
    ctx.lineWidth = 3
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(48, 38)
    ctx.lineTo(48, 26)
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(48, 38, 13, 4.5, 0, 0, Math.PI * 2)
    ctx.fillStyle = '#37474F'
    ctx.fill()
    const g = ctx.createRadialGradient(43, 13, 2, 48, 18, 15)
    g.addColorStop(0, '#7A8A96')
    g.addColorStop(0.6, '#3C4952')
    g.addColorStop(1, '#161D22')
    ctx.beginPath()
    ctx.arc(48, 18, 11, 0, Math.PI * 2)
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = '#0C1216'
    ctx.lineWidth = 1.2
    ctx.stroke()
    ctx.fillStyle = 'rgba(190,210,220,0.5)'
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      ctx.beginPath()
      ctx.arc(48 + Math.cos(a) * 5, 18 + Math.sin(a) * 5, 0.9, 0, Math.PI * 2)
      ctx.fill()
    }
  } else {
    /* 示波器：正弦波 + 周期括号 */
    ctx.fillStyle = '#0B1A14'
    ctx.beginPath()
    ctx.roundRect(10, 6, 76, 32, 3)
    ctx.fill()
    ctx.strokeStyle = 'rgba(120,200,160,0.6)'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.strokeStyle = 'rgba(110,220,160,0.2)'
    ctx.beginPath()
    ctx.moveTo(10, 22)
    ctx.lineTo(86, 22)
    ctx.stroke()
    ctx.strokeStyle = '#7CFFB2'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    for (let x = 0; x <= 70; x++) {
      const y = 22 - 10 * Math.sin((x / 70) * Math.PI * 2 * 2.4)
      if (x === 0) ctx.moveTo(13 + x, y)
      else ctx.lineTo(13 + x, y)
    }
    ctx.stroke()
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(13, 10)
    ctx.lineTo(13, 8)
    ctx.lineTo(26.5, 8)
    ctx.lineTo(26.5, 10)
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
  ctlBox: {
    display: 'flex', flexDirection: 'column', gap: 4, background: '#F8FAFC', border: '1px solid #E3EAF2',
    borderRadius: 8, padding: '5px 7px 6px',
  },
  ctlHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  ctlLabel: { fontSize: 10.2, fontWeight: 800, color: '#37474F' },
  ctlVal: { fontSize: 10.2, fontWeight: 800 },
  range: { width: '100%', accentColor: '#FB8C00', margin: 0 },
  rangeScale: { display: 'flex', justifyContent: 'space-between', fontSize: 8.2, color: '#90A4AE' },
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