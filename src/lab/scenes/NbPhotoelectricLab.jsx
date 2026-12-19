/**
 * NbPhotoelectricLab.jsx — 「光电效应与普朗克常量测定」Tab2「自己动手」：写实光电效应实验台
 *
 * 画面：720×480 设计坐标（中心 0,0），夜间实验室 + 木桌面 + 防滑实验垫（−338..338 × −94..98）。
 *   - 单色光源（左，出光口朝右，带 λ 数显与波长色）  x −304..−218, y 0..50，出光口 (−218, 25)
 *   - 光电管（中，玻璃泡 Ø56，内含 K 阴极板与 A 阳极杆，下面管颈+底座） 泡心 (−118, 22)
 *   - 微安表（右，数显 μA，0–2.40 μA）  x 44..150, y 6..56
 *   - 可调直流电源（右，数显 U / V，旋钮）  x 190..330, y 6..56
 *   - 顶部两卡：左「I–U 特性曲线」（理论曲线 + 扫描轨迹点 + 当前点），右「实时读数」
 *   - 底部：状态摘要、公式提示、完成结论胶囊
 * 物理口径（photoelectricModel.js）：h=6.626e-34 J·s、e=1.602e-19 C、c=2.998e8 m/s；
 *   hν = hc/λ；E_km = hν − W₀；Uc = E_km/e；I(U) = I_sat·[1 − e^{−(U+Uc)/U0}]（U>−Uc），否则 0；
 *   I_sat ∝ 光强；Uc 与光强无关；Uc–ν 直线斜率 k = h/e → h = e·k。
 *   自动扫描：U 从 +1.20 V 匀速降到 −(Uc + 0.05) V（6 s 慢动示意，非真实时间），记录 (λ, ν, Uc)。
 *   音效：本实验无声，不加载音频模块（与声学实验不同）。
 *
 * 装配顺序：① 光电管 → ② 单色光源 → ③ 微安表 → ④ 可调直流电源（橙色大按钮 / 亮虚线框 + 「点我」徽标）。
 * QA DOM 约定：
 *   .res-bench [data-role="status"|"conclusion"|"records"]、.res-bench [data-act="build"|"drive"|"rewind"]、
 *   .res-bench .res-slider[data-role="lam"|"inten"|"u"]、.res-bench .res-mat[data-mat="zinc"|"sodium"|"cesium"]、
 *   .res-bench .res-part[data-part="tube"|"lamp"|"ammeter"|"source"]、.res-canvas canvas
 */
import { useEffect, useRef, useState } from 'react'
import {
  MATERIALS, MAT_KEYS, MAT_DEFAULT,
  LAM_STEP, LAM_DEFAULT, INT_MIN, INT_MAX, INT_STEP, INT_DEFAULT,
  U_MIN, U_MAX, U_STEP, U_DEFAULT, U_SCAN_START, I_SAT_FULL, RUN_DURATION,
  materialOf, lamRangeOf, clampLambda, freqOf, photonEnergyEV, cutoffWavelength, cutoffFreq,
  isEmitting, maxKineticEV, stoppingVoltage, satCurrent, photocurrent, uiCurve, scanEndU,
  planckFit, wavelengthColor,
} from './photoelectricModel'

const FONT = '"Microsoft YaHei", "PingFang SC", sans-serif'
const MONO = 'Consolas, "Courier New", monospace'

/* 实验台几何（设计坐标，中心为 0,0） */
const MAT = { x0: -338, x1: 338, y0: -94, y1: 98 }
const CHART_CARD = { x: -344, y: -180, w: 330, h: 82 }
const READ_CARD = { x: -6, y: -180, w: 350, h: 82 }
const LAMP = { x: -304, y: 0, w: 86, h: 50, apX: -218, apY: 25 }
const TUBE = { cx: -118, cy: 22, r: 28 }
const AMM = { x: 44, y: 6, w: 106, h: 50 }
const SRC = { x: 190, y: 6, w: 140, h: 50 }
const CHIP_Y = 85
const I_MAX = I_SAT_FULL * 1.12

const ORDER = ['tube', 'lamp', 'ammeter', 'source']
const PART_INFO = {
  tube: { name: '光电管', tip: '玻璃泡内阴极 K（受光逸出光电子）与阳极 A（收集光电子），光从左侧窗口射到 K' },
  lamp: { name: '单色光源', tip: '发出波长可调的单色光（λ 245–700 nm，每种材料量程不同），出光口正对光电管' },
  ammeter: { name: '微安表', tip: '串联在回路中测微弱的光电流（0–2.40 μA）' },
  source: { name: '可调直流电源', tip: '给 A、K 之间加电压 U（U<0 为反向电压：A 接负、K 接正，阻碍光电子）' },
}
const GHOST_RECT = {
  tube: [-118, 16, 86, 86],
  lamp: [-262, 20, 104, 98],
  ammeter: [97, 24, 112, 80],
  source: [260, 24, 146, 80],
}
const GHOST_TXT = { tube: '① 光电管', lamp: '② 单色光源', ammeter: '③ 微安表', source: '④ 可调直流电源' }
const NEXT_BTN = { tube: '装「光电管」', lamp: '装「单色光源」', ammeter: '装「微安表」', source: '装「可调直流电源」' }
const INSTALL_MSG = {
  tube: '✓ 光电管装好了 —— 阴极 K 朝左窗口，等单色光照射。',
  lamp: '✓ 单色光源装好了 —— 出光口正对光电管窗口。',
  ammeter: '✓ 微安表装好了 —— 串联进回路，微弱的光电流也能读出来。',
}
const READY_MSG = '✓ 四件器材全部装好！先拖「电压 U」看光电流随电压的变化，或点「▶ 自动扫描电压」测遏止电压 Uc。'
const INIT_MSG = '按顺序装配：① 光电管 → ② 单色光源 → ③ 微安表 → ④ 可调直流电源。点橙色按钮，或直接点画布上亮着的虚线框。'
const ORDER_TEXT = '光电管 → 单色光源 → 微安表 → 可调直流电源'

const clamp01 = v => Math.max(0, Math.min(1, v))
const fmtSigned = v => `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(2)}`
const fmtNu = f => `${(f / 1e14).toFixed(2)}×10¹⁴ Hz`

function makeState() {
  return {
    phase: 'build',
    installed: { tube: false, lamp: false, ammeter: false, source: false },
    mat: MAT_DEFAULT,
    lam: LAM_DEFAULT,
    inten: INT_DEFAULT,
    U: U_DEFAULT,
    running: false,
    completed: false,
    runT: 0,
    trace: [],
    records: [],
    msg: INIT_MSG,
    clock: 0,
  }
}

/* ================= 画布小工具 ================= */
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}
function txt(ctx, text, x, y, color, fs, align = 'left', weight = 700, font = FONT) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${font}`
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.fillStyle = color
  ctx.fillText(text, x, y)
  ctx.restore()
}
function fitFs(ctx, text, maxW, fs, minFs, weight = 700, font = FONT) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${font}`
  const w = ctx.measureText(text).width
  ctx.restore()
  return w > maxW ? Math.max(minFs, (fs * maxW) / w) : fs
}
function tag(ctx, x, y, text, { bg = 'rgba(255,248,231,0.96)', stroke = '#E6C37A', color = '#8A5A00', fs = 10.5, h = 21, padX = 9, weight = 800 } = {}) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${FONT}`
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
  ctx.save()
  ctx.font = `800 ${opts.fs || 10.5}px ${FONT}`
  const w = ctx.measureText(text).width + (opts.padX || 9) * 2
  ctx.restore()
  return tag(ctx, rightX - w, y, text, opts)
}
/** 居中胶囊小标签（用于画布上器材旁的标注） */
function miniChip(ctx, text, x, y, { fs = 7.2, color = '#CDE3F2', bg = 'rgba(10,18,24,0.82)', stroke = 'rgba(120,160,185,0.4)', weight = 800, padX = 5 } = {}) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${FONT}`
  const w = ctx.measureText(text).width + padX * 2
  rr(ctx, x - w / 2, y - fs * 0.78, w, fs * 1.56, fs * 0.78)
  ctx.fillStyle = bg
  ctx.fill()
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = 0.7
    ctx.stroke()
  }
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x, y + 0.4)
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
function hexA(hex, a) {
  const h = hex.replace('#', '')
  const r = parseInt(h.slice(0, 2), 16)
  const g = parseInt(h.slice(2, 4), 16)
  const b = parseInt(h.slice(4, 6), 16)
  return `rgba(${r},${g},${b},${a})`
}
function glowDot(ctx, x, y, r, color, a = 1) {
  ctx.save()
  ctx.globalAlpha = a
  ctx.beginPath()
  ctx.arc(x, y, r * 2.3, 0, Math.PI * 2)
  ctx.fillStyle = hexA(color, 0.24)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = color
  ctx.fill()
  ctx.restore()
}
function terminal(ctx, x, y, color) {
  ctx.save()
  ctx.beginPath()
  ctx.arc(x, y, 3.4, 0, Math.PI * 2)
  ctx.fillStyle = color
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.6)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  ctx.restore()
}

/* ================= 背景：夜间实验室 + 木桌面 + 防滑实验垫 ================= */
function drawRoom(ctx, W, H) {
  const lx = -Math.max(360, W / 2 + 10)
  const rx = Math.max(360, W / 2 + 10)
  const top = -Math.max(240, H / 2 + 10)
  const bot = Math.max(240, H / 2 + 10)
  const g = ctx.createLinearGradient(0, top, 0, bot)
  g.addColorStop(0, '#1E2A35')
  g.addColorStop(0.5, '#141D26')
  g.addColorStop(1, '#0C1218')
  ctx.fillStyle = g
  ctx.fillRect(lx, top, rx - lx, bot - top)
  const rg = ctx.createRadialGradient(-60, -190, 10, -60, -190, 380)
  rg.addColorStop(0, 'rgba(255,236,200,0.10)')
  rg.addColorStop(1, 'rgba(255,236,200,0)')
  ctx.fillStyle = rg
  ctx.fillRect(lx, top, rx - lx, bot - top)
}
function drawDeskAndMat(ctx) {
  const dx0 = -352
  const dy0 = -100
  const dw = 704
  const dh = 268
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.45)'
  rr(ctx, dx0 + 4, dy0 + 8, dw, dh, 16)
  ctx.fill()
  const wg = ctx.createLinearGradient(0, dy0, 0, dy0 + dh)
  wg.addColorStop(0, '#6B4A33')
  wg.addColorStop(0.35, '#553A27')
  wg.addColorStop(1, '#33221A')
  rr(ctx, dx0, dy0, dw, dh, 15)
  ctx.fillStyle = wg
  ctx.fill()
  ctx.strokeStyle = '#1E130D'
  ctx.lineWidth = 2.2
  ctx.stroke()
  ctx.save()
  rr(ctx, dx0, dy0, dw, dh, 15)
  ctx.clip()
  ctx.strokeStyle = 'rgba(0,0,0,0.12)'
  ctx.lineWidth = 1
  for (let i = 0; i < 9; i++) {
    const y = dy0 + 16 + i * 29
    ctx.beginPath()
    for (let xx = dx0; xx <= dx0 + dw; xx += 40) {
      const yy = y + Math.sin((xx + i * 37) * 0.02) * 2.2
      if (xx === dx0) ctx.moveTo(xx, yy)
      else ctx.lineTo(xx, yy)
    }
    ctx.stroke()
  }
  ctx.restore()
  /* 防滑实验垫 */
  ctx.fillStyle = 'rgba(0,0,0,0.35)'
  rr(ctx, MAT.x0 + 2, MAT.y0 + 4, MAT.x1 - MAT.x0, MAT.y1 - MAT.y0, 10)
  ctx.fill()
  const mg = ctx.createLinearGradient(0, MAT.y0, 0, MAT.y1)
  mg.addColorStop(0, '#182631')
  mg.addColorStop(1, '#0F1921')
  rr(ctx, MAT.x0, MAT.y0, MAT.x1 - MAT.x0, MAT.y1 - MAT.y0, 10)
  ctx.fillStyle = mg
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,160,185,0.42)'
  ctx.lineWidth = 1.2
  ctx.stroke()
  /* 淡网格 */
  ctx.save()
  rr(ctx, MAT.x0, MAT.y0, MAT.x1 - MAT.x0, MAT.y1 - MAT.y0, 10)
  ctx.clip()
  ctx.strokeStyle = 'rgba(130,170,195,0.07)'
  ctx.lineWidth = 0.9
  for (let gx = MAT.x0 + 46; gx < MAT.x1; gx += 46) {
    ctx.beginPath()
    ctx.moveTo(gx, MAT.y0)
    ctx.lineTo(gx, MAT.y1)
    ctx.stroke()
  }
  for (let gy = MAT.y0 + 48; gy < MAT.y1; gy += 48) {
    ctx.beginPath()
    ctx.moveTo(MAT.x0, gy)
    ctx.lineTo(MAT.x1, gy)
    ctx.stroke()
  }
  ctx.restore()
  /* 垫板下方木桌面上的小铭牌 */
  txt(ctx, '光电效应实验台 · 实物示意（非真实比例尺）', 340, 140, 'rgba(255,224,178,0.55)', 7.6, 'right', 700)
  ctx.restore()
}

/* ================= 器材：单色光源 ================= */
function drawLamp(ctx, s) {
  const { x, y, w, h, apX, apY } = LAMP
  const col = wavelengthColor(s.lam)
  const active = s.phase === 'run'
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.35)'
  rr(ctx, x + 4, 52, w - 4, 7, 4)
  ctx.fill()
  /* 底座 */
  const bg = ctx.createLinearGradient(0, 46, 0, 56)
  bg.addColorStop(0, '#455A64')
  bg.addColorStop(1, '#1B262C')
  rr(ctx, x + 6, 46, w - 12, 10, 3)
  ctx.fillStyle = bg
  ctx.fill()
  /* 机身 */
  const g = ctx.createLinearGradient(0, y, 0, y + h)
  g.addColorStop(0, '#5C7785')
  g.addColorStop(0.4, '#3B4F5C')
  g.addColorStop(1, '#1F2A30')
  rr(ctx, x, y, w, h, 7)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#0A1116'
  ctx.lineWidth = 1.4
  ctx.stroke()
  rr(ctx, x + 5, y + 3, w - 10, 3.5, 1.7)
  ctx.fillStyle = 'rgba(255,255,255,0.12)'
  ctx.fill()
  /* 散热槽 */
  for (let i = 0; i < 4; i++) {
    ctx.beginPath()
    ctx.moveTo(x + 58 + i * 6.5, y + 7)
    ctx.lineTo(x + 58 + i * 6.5, y + 15)
    ctx.strokeStyle = 'rgba(0,0,0,0.38)'
    ctx.lineWidth = 1.4
    ctx.stroke()
  }
  /* λ 小显示窗 */
  rr(ctx, x + 7, y + 9, 44, 16, 3)
  ctx.fillStyle = '#0B2E1E'
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,200,160,0.45)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  txt(ctx, `${s.lam} nm`, x + 29, y + 17.5, '#7CFFB2', 7.6, 'center', 800, MONO)
  txt(ctx, '单色光源', x + 29, y + 35, 'rgba(207,227,241,0.88)', 7.4, 'center', 800)
  /* 出光口：右端面环 + 发光窗 */
  ctx.beginPath()
  ctx.ellipse(apX - 1, apY, 5, 14, 0, -Math.PI / 2, Math.PI / 2)
  ctx.fillStyle = '#1F2A30'
  ctx.fill()
  ctx.strokeStyle = '#90A4AE'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.beginPath()
  ctx.ellipse(apX, apY, 3, 9.5, 0, -Math.PI / 2, Math.PI / 2)
  ctx.fillStyle = col
  ctx.fill()
  /* 发光光晕 */
  const rg = ctx.createRadialGradient(apX, apY, 1, apX, apY, 24)
  rg.addColorStop(0, hexA(col, active ? 0.55 : 0.34))
  rg.addColorStop(1, hexA(col, 0))
  ctx.fillStyle = rg
  ctx.beginPath()
  ctx.arc(apX, apY, 24, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/* ================= 器材：光电管 ================= */
function drawTube(ctx) {
  const { cx, cy, r } = TUBE
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.35)'
  rr(ctx, cx - 22, 54, 44, 8, 4)
  ctx.fill()
  /* 底座 */
  const bg = ctx.createLinearGradient(0, 48, 0, 57)
  bg.addColorStop(0, '#90A4AE')
  bg.addColorStop(1, '#263238')
  rr(ctx, cx - 20, 48, 40, 9, 3)
  ctx.fillStyle = bg
  ctx.fill()
  ctx.strokeStyle = '#0A1116'
  ctx.lineWidth = 1
  ctx.stroke()
  /* 管颈 */
  rr(ctx, cx - 8, 42, 16, 8, 1)
  ctx.fillStyle = '#37474F'
  ctx.fill()
  /* 玻璃泡 */
  const gg = ctx.createRadialGradient(cx - 9, cy - 10, 3, cx, cy, r)
  gg.addColorStop(0, 'rgba(214,238,252,0.42)')
  gg.addColorStop(0.55, 'rgba(140,190,220,0.18)')
  gg.addColorStop(1, 'rgba(40,75,100,0.42)')
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fillStyle = gg
  ctx.fill()
  ctx.strokeStyle = 'rgba(190,230,250,0.85)'
  ctx.lineWidth = 1.5
  ctx.stroke()
  /* 泡内电极：K 阴极板（铜橙色）、A 阳极杆 */
  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, r - 1.5, 0, Math.PI * 2)
  ctx.clip()
  const kx = cx - 20
  const kg = ctx.createLinearGradient(kx, 0, kx + 8, 0)
  kg.addColorStop(0, '#8D5A2B')
  kg.addColorStop(0.5, '#E8A45A')
  kg.addColorStop(1, '#B5651D')
  rr(ctx, kx, cy - 12, 8, 24, 2)
  ctx.fillStyle = kg
  ctx.fill()
  ctx.strokeStyle = '#4E2E12'
  ctx.lineWidth = 0.9
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(cx + 16, cy + 18)
  ctx.lineTo(cx + 16, cy - 10)
  ctx.strokeStyle = '#CFD8DC'
  ctx.lineWidth = 2.2
  ctx.lineCap = 'round'
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(cx + 16, cy - 11, 2.6, 0, Math.PI * 2)
  ctx.fillStyle = '#ECEFF1'
  ctx.fill()
  ctx.restore()
  /* 玻璃高光 */
  ctx.beginPath()
  ctx.arc(cx, cy, r - 5, Math.PI * 1.08, Math.PI * 1.42)
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'
  ctx.lineWidth = 2
  ctx.lineCap = 'round'
  ctx.stroke()
  /* K / A 小字 */
  txt(ctx, 'K', kx + 4, cy + 20, 'rgba(255,236,200,0.95)', 6.6, 'center', 800, MONO)
  txt(ctx, 'A', cx + 16, cy + 20, 'rgba(220,240,255,0.95)', 6.6, 'center', 800, MONO)
  ctx.restore()
}

/* ================= 入射光束（含光子点） ================= */
function drawBeam(ctx, s, clock) {
  const col = wavelengthColor(s.lam)
  const { apX, apY } = LAMP
  const x1 = -134
  const half = 13
  ctx.save()
  const g = ctx.createLinearGradient(apX, 0, x1, 0)
  g.addColorStop(0, hexA(col, 0.36))
  g.addColorStop(1, hexA(col, 0.13))
  ctx.beginPath()
  ctx.moveTo(apX, apY - 4)
  ctx.lineTo(x1, apY - half)
  ctx.lineTo(x1, apY + half)
  ctx.lineTo(apX, apY + 4)
  ctx.closePath()
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = hexA(col, 0.5)
  ctx.lineWidth = 1
  ctx.stroke()
  /* 光子点：数量 ∝ 光强（光强越大，单位时间光子越多） */
  const n = Math.max(3, Math.round(s.inten / 8))
  for (let j = 0; j < n; j++) {
    const p = (((clock * 0.5 + j / n) % 1) + 1) % 1
    const x = apX + (x1 - apX - 4) * p
    const hh = 4 + (half - 4) * p
    const y = apY + Math.sin(j * 2.3 + 0.7) * hh * 0.62
    glowDot(ctx, x, y, 2, col, 0.95)
  }
  ctx.restore()
}

/* ================= 光电子（K → A） ================= */
function drawElectrons(ctx, s, clock) {
  if (!isEmitting(s.mat, s.lam)) return
  const sat = satCurrent(s.inten)
  const I = photocurrent(s.mat, s.lam, s.inten, s.U)
  const ratio = I / sat
  const kx = -134.5
  const ax = -103
  ctx.save()
  if (ratio > 0.004) {
    const n = Math.max(2, Math.round(8 * Math.min(1, ratio + 0.08)))
    const rate = 0.42 + 0.58 * ratio
    for (let j = 0; j < n; j++) {
      const p = (((clock * rate + j / n) % 1) + 1) % 1
      const x = kx + (ax - 6 - kx) * p
      const y = TUBE.cy + Math.sin(j * 1.7 + p * 2.2) * 7.5
      glowDot(ctx, x, y, 2.1, '#4FC3F7', 0.92)
    }
  } else {
    /* U ≤ −Uc：电子刚离开阴极就被反向电场拉回，到不了阳极 */
    for (let j = 0; j < 3; j++) {
      const p = (((clock * 0.55 + j / 3) % 1) + 1) % 1
      const d = Math.sin(p * Math.PI)
      const x = kx + 15 * d
      const y = TUBE.cy + (j - 1) * 7 + Math.sin(p * 4 + j) * 1.2
      glowDot(ctx, x, y, 2.1, '#4FC3F7', 0.3 + 0.55 * d)
    }
  }
  ctx.restore()
}

/* ================= 微安表 ================= */
function drawAmmeter(ctx, s, I) {
  const { x, y, w, h } = AMM
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.35)'
  rr(ctx, x + 3, y + h + 1, w, 6, 4)
  ctx.fill()
  const g = ctx.createLinearGradient(0, y, 0, y + h)
  g.addColorStop(0, '#6B8796')
  g.addColorStop(0.35, '#455A64')
  g.addColorStop(1, '#1F2A30')
  rr(ctx, x, y, w, h, 7)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#0A1116'
  ctx.lineWidth = 1.4
  ctx.stroke()
  rr(ctx, x + 4, y + 3, w - 8, 3, 1.5)
  ctx.fillStyle = 'rgba(255,255,255,0.12)'
  ctx.fill()
  rr(ctx, x + 7, y + 9, w - 14, 30, 3)
  ctx.fillStyle = '#0B2E1E'
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,200,160,0.45)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  txt(ctx, `${I.toFixed(2)} μA`, x + w / 2, y + 20.5, '#7CFFB2', 12, 'center', 800, MONO)
  txt(ctx, '光电流 I', x + w / 2, y + 33.5, 'rgba(124,255,178,0.62)', 6.4, 'center', 700)
  terminal(ctx, x + 16, y + h, '#263238')
  terminal(ctx, x + 82, y + h, '#263238')
  ctx.restore()
}

/* ================= 可调直流电源 ================= */
function drawSource(ctx, s, U) {
  const { x, y, w, h } = SRC
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.35)'
  rr(ctx, x + 3, y + h + 1, w, 6, 4)
  ctx.fill()
  const g = ctx.createLinearGradient(0, y, 0, y + h)
  g.addColorStop(0, '#6B8796')
  g.addColorStop(0.35, '#455A64')
  g.addColorStop(1, '#1F2A30')
  rr(ctx, x, y, w, h, 7)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#0A1116'
  ctx.lineWidth = 1.4
  ctx.stroke()
  rr(ctx, x + 4, y + 3, w - 8, 3, 1.5)
  ctx.fillStyle = 'rgba(255,255,255,0.12)'
  ctx.fill()
  rr(ctx, x + 7, y + 9, 86, 30, 3)
  ctx.fillStyle = '#0B2E1E'
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,200,160,0.45)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  const neg = U < -0.005
  txt(ctx, `U=${U >= 0 ? '+' : '−'}${Math.abs(U).toFixed(2)}V`, x + 50, y + 20, neg ? '#FFB74D' : '#7CFFB2', 11.6, 'center', 800, MONO)
  txt(ctx, neg ? '反向电压 · 阻碍光电子' : '正向电压 · 加速光电子', x + 50, y + 33, neg ? '#FFAB91' : 'rgba(124,255,178,0.66)', 6.2, 'center', 700)
  /* 调压旋钮 */
  const kx = x + w - 27
  const ky = y + 23
  ctx.beginPath()
  ctx.arc(kx, ky, 9.5, 0, Math.PI * 2)
  const kg = ctx.createRadialGradient(kx - 3, ky - 3, 1, kx, ky, 10)
  kg.addColorStop(0, '#CFD8DC')
  kg.addColorStop(1, '#37474F')
  ctx.fillStyle = kg
  ctx.fill()
  ctx.strokeStyle = '#0A1116'
  ctx.lineWidth = 1
  ctx.stroke()
  const ang = (-0.75 + clamp01((U - U_MIN) / (U_MAX - U_MIN)) * 1.5) * Math.PI
  ctx.beginPath()
  ctx.moveTo(kx + Math.cos(ang) * 3, ky + Math.sin(ang) * 3)
  ctx.lineTo(kx + Math.cos(ang) * 8, ky + Math.sin(ang) * 8)
  ctx.strokeStyle = '#FFB74D'
  ctx.lineWidth = 2
  ctx.lineCap = 'round'
  ctx.stroke()
  txt(ctx, '调压', kx, y + 44, 'rgba(207,227,241,0.7)', 6.2, 'center', 700)
  terminal(ctx, x + 22, y + h, '#E53935')
  terminal(ctx, x + 50, y + h, '#263238')
  ctx.restore()
}

/* ================= 导线 ================= */
function drawWire(ctx, x1, y1, x2, y2, sag, color) {
  const sy = Math.max(y1, y2) + sag * 2
  ctx.save()
  ctx.lineCap = 'round'
  ctx.strokeStyle = 'rgba(0,0,0,0.4)'
  ctx.lineWidth = 3.8
  ctx.beginPath()
  ctx.moveTo(x1, y1 + 1.2)
  ctx.bezierCurveTo(x1, sy + 1.2, x2, sy + 1.2, x2, y2 + 1.2)
  ctx.stroke()
  ctx.strokeStyle = color
  ctx.lineWidth = 2.4
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.bezierCurveTo(x1, sy, x2, sy, x2, y2)
  ctx.stroke()
  ctx.restore()
}
function drawWires(ctx, inst) {
  const kP = TUBE.cx - 14
  const aP = TUBE.cx + 14
  const aL = AMM.x + 16
  const aR = AMM.x + 82
  const s1 = SRC.x + 22
  const s2 = SRC.x + 50
  const yP = 56
  if (inst.tube && inst.ammeter) drawWire(ctx, kP, yP, aL, yP, 7, '#607D8B')
  if (inst.ammeter && inst.source) drawWire(ctx, aR, yP, s1, yP, 6, '#607D8B')
  if (inst.tube && inst.source) drawWire(ctx, aP, yP, s2, yP, 11, '#EF5350')
}

/* ================= 顶部左卡：I–U 特性曲线 ================= */
function drawChartCard(ctx, s) {
  const { x, y, w, h } = CHART_CARD
  rr(ctx, x, y, w, h, 9)
  ctx.fillStyle = 'rgba(13,21,28,0.88)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,160,185,0.38)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  const mat = materialOf(s.mat)
  txt(ctx, `I–U 特性曲线（${mat.name} · λ=${s.lam} nm · 光强 ${s.inten}%）`, x + 10, y + 11, '#CFE3F1', 7.8, 'left', 800)
  txt(ctx, 'I / μA', x + w - 10, y + 11, 'rgba(144,164,174,0.9)', 6.8, 'right', 700, MONO)
  const px0 = x + 30
  const px1 = x + w - 12
  const py0 = y + 23
  const py1 = y + h - 17
  const xOf = u => px0 + ((u - U_MIN) / (U_MAX - U_MIN)) * (px1 - px0)
  const yOf = i => py1 - (i / I_MAX) * (py1 - py0)
  rr(ctx, px0, py0, px1 - px0, py1 - py0, 3)
  ctx.fillStyle = 'rgba(255,255,255,0.03)'
  ctx.fill()
  /* x 轴（I = 0）与刻度 */
  ctx.beginPath()
  ctx.moveTo(px0, py1)
  ctx.lineTo(px1, py1)
  ctx.strokeStyle = 'rgba(170,200,220,0.55)'
  ctx.lineWidth = 1
  ctx.stroke()
  for (const u of [-2, -1.5, -1, -0.5, 0, 0.5, 1]) {
    const px = xOf(u)
    ctx.beginPath()
    ctx.moveTo(px, py1)
    ctx.lineTo(px, py1 + 2.5)
    ctx.strokeStyle = 'rgba(170,200,220,0.55)'
    ctx.lineWidth = 0.9
    ctx.stroke()
    txt(ctx, u === 0 ? '0' : u < 0 ? `−${Math.abs(u)}` : `${u}`, px, py1 + 8, '#78909C', 6.2, 'center', 700, MONO)
  }
  /* y 轴（U = 0）与 I 刻度 */
  ctx.save()
  ctx.setLineDash([2, 3])
  ctx.beginPath()
  ctx.moveTo(xOf(0), py0)
  ctx.lineTo(xOf(0), py1)
  ctx.strokeStyle = 'rgba(170,200,220,0.28)'
  ctx.lineWidth = 0.9
  ctx.stroke()
  ctx.restore()
  for (const i of [0, 1.2, 2.4]) {
    txt(ctx, i === 0 ? '0' : i.toFixed(1), px0 - 3, yOf(i), '#78909C', 6.2, 'right', 700, MONO)
  }
  txt(ctx, 'U / V', px1 - 3, py0 + 5, 'rgba(120,144,156,0.85)', 6.2, 'right', 700, MONO)

  const emit = isEmitting(s.mat, s.lam)
  const uc = stoppingVoltage(s.mat, s.lam)
  if (emit) {
    /* −Uc 虚线 */
    if (-uc >= U_MIN) {
      const ux = xOf(-uc)
      ctx.save()
      ctx.setLineDash([3, 2])
      ctx.beginPath()
      ctx.moveTo(ux, py0 + 1)
      ctx.lineTo(ux, py1)
      ctx.strokeStyle = 'rgba(239,83,80,0.85)'
      ctx.lineWidth = 1
      ctx.stroke()
      ctx.restore()
      const nearL = ux < px0 + 50
      txt(ctx, `−Uc=${uc.toFixed(2)}`, ux + (nearL ? 3 : -3), py1 - 6, '#EF9A9A', 6.2, nearL ? 'left' : 'right', 700, MONO)
    }
    /* 理论 I–U 曲线 */
    const pts = uiCurve(s.mat, s.lam, s.inten, U_MIN, U_MAX, 140)
    ctx.save()
    ctx.beginPath()
    ctx.lineWidth = 1.9
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#FFB74D'
    pts.forEach((p, idx) => {
      const px = xOf(p.u)
      const py = yOf(p.i)
      if (idx === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    })
    ctx.stroke()
    ctx.restore()
    /* 自动扫描轨迹点 */
    for (const t of s.trace) {
      ctx.beginPath()
      ctx.arc(xOf(t.u), yOf(t.i), 1.4, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(79,195,247,0.92)'
      ctx.fill()
    }
  } else {
    txt(ctx, 'ν < ν₀：无光电子，I ≡ 0（光再强也一样）', (px0 + px1) / 2, (py0 + py1) / 2, '#EF9A9A', 8.4, 'center', 800)
  }
  /* 当前工作点 */
  const iNow = photocurrent(s.mat, s.lam, s.inten, s.U)
  const cx = Math.max(px0, Math.min(px1, xOf(s.U)))
  const cy = Math.max(py0, Math.min(py1, yOf(iNow)))
  ctx.save()
  ctx.setLineDash([2, 3])
  ctx.beginPath()
  ctx.moveTo(cx, cy)
  ctx.lineTo(cx, py1)
  ctx.strokeStyle = 'rgba(255,238,88,0.55)'
  ctx.lineWidth = 0.9
  ctx.stroke()
  ctx.restore()
  glowDot(ctx, cx, cy, 3, '#FFEE58', 1)
}

/* ================= 顶部右卡：实时读数 ================= */
function drawReadCard(ctx, s, I) {
  const { x, y, w, h } = READ_CARD
  rr(ctx, x, y, w, h, 9)
  ctx.fillStyle = 'rgba(13,21,28,0.88)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,160,185,0.38)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  const mat = materialOf(s.mat)
  const emit = isEmitting(s.mat, s.lam)
  const uc = stoppingVoltage(s.mat, s.lam)
  const ek = maxKineticEV(s.mat, s.lam)
  const E = photonEnergyEV(s.lam)
  const f = freqOf(s.lam)
  const col = wavelengthColor(s.lam)
  const sat = satCurrent(s.inten)
  const pct = Math.round(clamp01(I / sat) * 100)
  /* 第 1 行：材料 + 入射光 */
  txt(ctx, `阴极 ${mat.name}：W₀ = ${mat.W0.toFixed(2)} eV，λ₀ = ${cutoffWavelength(s.mat).toFixed(0)} nm`, x + 10, y + 13, '#FFCC80', 8.2, 'left', 700)
  ctx.beginPath()
  ctx.arc(x + w - 86, y + 13, 4, 0, Math.PI * 2)
  ctx.fillStyle = col
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  txt(ctx, `λ = ${s.lam} nm`, x + w - 10, y + 13, '#E1F5FE', 8.6, 'right', 800, MONO)
  /* 第 2 行：光电流（大）+ E_km */
  txt(ctx, `I = ${I.toFixed(2)} μA`, x + 10, y + 36, '#FFD54F', 17, 'left', 800, MONO)
  txt(ctx, `E_km = ${ek.toFixed(2)} eV`, x + w - 10, y + 36, '#81D4FA', 11, 'right', 800, MONO)
  /* 第 3 行：hν、ν + Uc */
  txt(ctx, `hν = ${E.toFixed(2)} eV · ν = ${fmtNu(f)}`, x + 10, y + 54, 'rgba(207,227,241,0.92)', 7.8, 'left', 700, MONO)
  txt(ctx, `Uc = ${emit ? `${uc.toFixed(2)} V` : '—'}`, x + w - 10, y + 54, '#EF9A9A', 8.8, 'right', 800, MONO)
  /* 第 4 行：状态 */
  let st
  let stCol
  if (!emit) {
    st = `ν < ν₀（${fmtNu(cutoffFreq(s.mat))}）→ 不逸出光电子，光再强也不行`
    stCol = '#EF9A9A'
  } else if (s.U <= -uc) {
    st = `U ≤ −Uc → 光电流恰好为 0：遏止电压 Uc = ${uc.toFixed(2)} V`
    stCol = '#FF8A80'
  } else {
    st = `U = ${fmtSigned(s.U)} V → 光电流为饱和值的 ${pct}%（I_sat = ${sat.toFixed(2)} μA，∝ 光强）`
    stCol = '#A5D6A7'
  }
  txt(ctx, st, x + 10, y + 70, stCol, fitFs(ctx, st, w - 20, 8.2, 6.8, 800), 'left', 800)
}

/* ================= 场景总绘制 ================= */
function drawScene(ctx, s, W, H, clock) {
  drawRoom(ctx, W, H)
  drawDeskAndMat(ctx)

  const inst = s.installed
  const run = s.phase === 'run'
  const nextPart = ORDER.find(k => !inst[k])
  const mat = materialOf(s.mat)
  const I = photocurrent(s.mat, s.lam, s.inten, s.U)

  /* 光束 → 光电管 → 导线 → 器材 */
  if (inst.lamp && inst.tube) drawBeam(ctx, s, clock)
  if (inst.lamp) drawLamp(ctx, s)
  if (inst.tube) {
    drawTube(ctx)
    drawElectrons(ctx, s, clock)
  }
  if (inst.ammeter) drawAmmeter(ctx, s, run ? I : 0)
  if (inst.source) drawSource(ctx, s, run ? s.U : U_DEFAULT)
  drawWires(ctx, inst)

  /* 器材标注（垫子底部一排） */
  if (inst.lamp) miniChip(ctx, `单色光源 · ${s.lam} nm`, -262, CHIP_Y, { fs: 7, color: '#FFE0B2', stroke: 'rgba(255,160,70,0.4)' })
  if (inst.tube) miniChip(ctx, `光电管 · ${mat.name}阴极 K`, TUBE.cx, CHIP_Y, { fs: 7, color: '#CDE3F2' })
  if (inst.ammeter) miniChip(ctx, '微安表', AMM.x + AMM.w / 2, CHIP_Y, { fs: 7, color: '#CDE3F2' })
  if (inst.source) miniChip(ctx, '可调直流电源', SRC.x + SRC.w / 2, CHIP_Y, { fs: 7, color: '#CDE3F2' })

  /* 装配阶段：亮虚线框标出下一件器材 */
  if (!run && nextPart) {
    const r = GHOST_RECT[nextPart]
    drawGhostBox(ctx, r[0], r[1], r[2], r[3], GHOST_TXT[nextPart], clock, '👆 点这里安装')
  }

  /* 运行阶段：状态横幅（垫板下方左侧空位） */
  if (run) {
    const emit = isEmitting(s.mat, s.lam)
    const uc = stoppingVoltage(s.mat, s.lam)
    let text
    let bg
    let stroke
    let color
    if (!emit) {
      text = `● ν < ν₀：不逸出光电子 → I ≡ 0（光强再大也没用）`
      bg = 'rgba(70,16,16,0.92)'
      stroke = 'rgba(255,120,120,0.7)'
      color = '#FFCDD2'
    } else if (s.running) {
      text = `● 自动扫描：U = ${fmtSigned(s.U)} V → I = ${I.toFixed(2)} μA（光电流随反向电压增大而减小）`
      bg = 'rgba(66,44,6,0.92)'
      stroke = 'rgba(255,183,77,0.7)'
      color = '#FFE0B2'
    } else if (s.completed) {
      text = `● 光电流恰好为 0 → 遏止电压 Uc = ${uc.toFixed(2)} V（eUc = E_km = ${maxKineticEV(s.mat, s.lam).toFixed(2)} eV）`
      bg = 'rgba(27,94,32,0.92)'
      stroke = 'rgba(129,199,132,0.75)'
      color = '#DCEDC8'
    } else if (s.runT > 0) {
      text = `⏸ 已暂停在 U = ${fmtSigned(s.U)} V，I = ${I.toFixed(2)} μA —— 再点「▶ 继续扫描」`
      bg = 'rgba(48,30,66,0.92)'
      stroke = 'rgba(179,136,255,0.7)'
      color = '#E1D5FF'
    } else {
      text = `● ${mat.name}阴极 W₀ = ${mat.W0.toFixed(2)} eV，λ = ${s.lam} nm：hν = ${photonEnergyEV(s.lam).toFixed(2)} eV ${emit ? `> W₀ → 有光电子，Uc = ${uc.toFixed(2)} V` : '≤ W₀ → 不逸出'}`
      bg = 'rgba(12,36,66,0.92)'
      stroke = 'rgba(100,181,246,0.7)'
      color = '#BBDEFB'
    }
    const tfs = fitFs(ctx, text, 668, 9.6, 7.4, 800)
    ctx.save()
    ctx.font = `800 ${tfs}px ${FONT}`
    const tw = Math.min(676, ctx.measureText(text).width + 20)
    ctx.restore()
    tag(ctx, -336, 102, text, { bg, stroke, color, fs: tfs, h: 21, padX: 8 })
    void tw
  }

  /* 顶部卡片 */
  if (run) {
    drawChartCard(ctx, s)
    drawReadCard(ctx, s, I)
  }

  /* 顶部标题（手机横屏：SceneShell 的「动手任务」气泡浮在画布左上角，标题右移让开、副标题隐藏） */
  const kUi = Math.min(W / 720, H / 480)
  const landCompact = W / H > 1.72
  const ox = Math.max(100, 100 / kUi)
  txt(ctx, '光电效应与普朗克常量测定 · 自己动手', -344 + ox, -214, '#F2F7FA', 15, 'left', 800)
  if (!landCompact) {
    txt(ctx, '按顺序装配 → 调 λ、光强、电压 U → 自动扫描找遏止电压 Uc → 换波长重测求 h = e·k', -344 + ox, -195, 'rgba(170,195,215,0.85)', 9.4, 'left', 600)
  }
  tagRight(ctx, 344, -217, run ? `高二提高 · λ=${s.lam} nm · 光强 ${s.inten}%` : `高二提高 · 装配 ${ORDER.filter(k => inst[k]).length}/4`, {
    fs: 9, h: 18, padX: 8, bg: 'rgba(21,101,192,0.28)', stroke: 'rgba(100,181,246,0.6)', color: '#BBDEFB',
  })

  /* 底部：状态摘要 + 提示 + 结论胶囊 */
  const fit = planckFit(s.records.map(r => ({ nu: r.nu, uc: r.uc })))
  const sum = summaryText(s, I)
  txt(ctx, sum, 0, 184, 'rgba(220,235,245,0.95)', fitFs(ctx, sum, 684, 10.2, 7.2, 700), 'center', 700)
  const hint = hintText(s)
  txt(ctx, hint, 0, 200, 'rgba(150,175,195,0.8)', fitFs(ctx, hint, 694, 7.6, 6.2, 600), 'center', 600)

  if (run && s.completed) {
    const cTxt = canvasConclusion(s, fit)
    const cfs = fitFs(ctx, cTxt, 668, 8.8, 6.6, 800)
    ctx.save()
    ctx.font = `800 ${cfs}px ${FONT}`
    const cw = Math.min(704, ctx.measureText(cTxt).width + 26)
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

/* ================= 摘要 / 提示 / 结论文案 ================= */
function summaryText(s, I) {
  if (s.phase === 'build') return s.msg
  const mat = materialOf(s.mat)
  const emit = isEmitting(s.mat, s.lam)
  const f = freqOf(s.lam)
  if (!emit) {
    return `${mat.name}：λ = ${s.lam} nm（ν = ${fmtNu(f)}）< ν₀ = ${fmtNu(cutoffFreq(s.mat))}（λ > λ₀ = ${cutoffWavelength(s.mat).toFixed(0)} nm）→ 不发生光电效应，光电流 I ≡ 0`
  }
  const uc = stoppingVoltage(s.mat, s.lam)
  const ek = maxKineticEV(s.mat, s.lam)
  if (s.running) {
    const sat = satCurrent(s.inten)
    return `自动扫描中：U = ${fmtSigned(s.U)} V（从 +1.20 V 减小）→ 光电流 I = ${I.toFixed(2)} μA（饱和值的 ${Math.round(clamp01(I / sat) * 100)}%）`
  }
  if (s.completed) {
    return `扫描完成：U 降到 −${uc.toFixed(2)} V 时光电流恰好为 0 → 遏止电压 Uc = ${uc.toFixed(2)} V，E_km = eUc = hν − W₀ = ${ek.toFixed(2)} eV`
  }
  if (s.runT > 0) {
    return `已暂停：U = ${fmtSigned(s.U)} V，I = ${I.toFixed(2)} μA —— 点「▶ 继续扫描」接着扫，或拖「电压 U」手动测量`
  }
  return `已装好：${mat.name}阴极 W₀ = ${mat.W0.toFixed(2)} eV，λ = ${s.lam} nm，hν = ${photonEnergyEV(s.lam).toFixed(2)} eV，Uc = ${uc.toFixed(2)} V —— 拖「电压 U」看光电流，或点「▶ 自动扫描电压」测 Uc`
}
function hintText(s) {
  if (s.phase !== 'run') {
    return '实验台按 1:1 实物示意绘制：左侧单色光源 → 中部光电管（玻璃泡内 K 阴极板、A 阳极杆）→ 右侧微安表、可调直流电源；点橙色按钮或亮虚线框安装下一件器材'
  }
  if (s.running) return '● 反向电压 U 增大（A 接负、K 接正）→ 光电子被阻碍 → 光电流减小；I 恰好为 0 那一刻的电压就是遏止电压 Uc（6 s 慢动示意）'
  if (s.completed) return '✓ 已记录一组 (ν, Uc)：换一个波长 λ 再扫描，得到多组数据；Uc–ν 直线斜率 k = h/e → 普朗克常量 h = e·k'
  return '💡 eUc = E_km = hν − W₀（爱因斯坦光电方程）；U ≤ −Uc 时 I = 0；饱和光电流 ∝ 光强，遏止电压与光强无关；换几个 λ 扫描，Uc–ν 斜率 k = h/e'
}
function canvasConclusion(s, fit) {
  const mat = materialOf(s.mat)
  if (!isEmitting(s.mat, s.lam)) {
    return `结论：ν < ν₀（λ > λ₀）→ 不逸出光电子 —— 能否发生光电效应只由入射光频率决定，与光强无关`
  }
  const uc = stoppingVoltage(s.mat, s.lam)
  const ek = maxKineticEV(s.mat, s.lam)
  const E = photonEnergyEV(s.lam)
  const base = `结论：eUc = E_km = hν − W₀ = ${E.toFixed(2)} − ${mat.W0.toFixed(2)} = ${ek.toFixed(2)} eV → Uc = ${uc.toFixed(2)} V（与光强无关）`
  if (fit) return `${base}；${fit.n} 组拟合 h = e·k = ${(fit.h * 1e34).toFixed(2)}×10⁻³⁴ J·s`
  return `${base}；换 λ 再测，用 Uc–ν 斜率 k = h/e 求 h`
}

/* ================= Tab2 侧栏结论文案 ================= */
function conclusionText(s) {
  const mat = materialOf(s.mat)
  if (!isEmitting(s.mat, s.lam)) {
    return `λ = ${s.lam} nm 的入射光 ν = ${fmtNu(freqOf(s.lam))} < ν₀ = ${fmtNu(cutoffFreq(s.mat))}（λ₀ = ${cutoffWavelength(s.mat).toFixed(0)} nm），不发生光电效应 —— 光强再大也没有光电子，能否发生光电效应只由频率决定。`
  }
  const uc = stoppingVoltage(s.mat, s.lam)
  const ek = maxKineticEV(s.mat, s.lam)
  const E = photonEnergyEV(s.lam)
  const fit = planckFit(s.records.map(r => ({ nu: r.nu, uc: r.uc })))
  const base = `${mat.name}（W₀ = ${mat.W0.toFixed(2)} eV）用 λ = ${s.lam} nm（hν = ${E.toFixed(2)} eV）：E_km = eUc = hν − W₀ = ${ek.toFixed(2)} eV → Uc = ${uc.toFixed(2)} V；光强只改变饱和光电流（I_sat ∝ 光强），不改变遏止电压。`
  if (fit) return `${base} 已测 ${fit.n} 组 (ν, Uc)：斜率 k = ${(fit.slope * 1e15).toFixed(3)}×10⁻¹⁵ V·s → h = e·k = ${(fit.h * 1e34).toFixed(2)}×10⁻³⁴ J·s（公认值 6.626×10⁻³⁴）。`
  return `${base} 换几个波长 λ 再扫描（记录 ${s.records.length} 组）：由 Uc–ν 直线的斜率 k = h/e 得 h = e·k。`
}

/* ================= 器材卡片缩略图（96×44） ================= */
function drawThumb(ctx, kind) {
  ctx.clearRect(0, 0, 96, 44)
  if (kind === 'tube') {
    const gg = ctx.createRadialGradient(38, 17, 2, 46, 22, 17)
    gg.addColorStop(0, 'rgba(214,238,252,0.6)')
    gg.addColorStop(1, 'rgba(40,75,100,0.55)')
    ctx.beginPath()
    ctx.arc(46, 21, 15, 0, Math.PI * 2)
    ctx.fillStyle = gg
    ctx.fill()
    ctx.strokeStyle = '#90CAF9'
    ctx.lineWidth = 1.2
    ctx.stroke()
    rr(ctx, 37, 14, 5, 13, 1.5)
    ctx.fillStyle = '#E8A45A'
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(53, 32)
    ctx.lineTo(53, 13)
    ctx.strokeStyle = '#CFD8DC'
    ctx.lineWidth = 1.8
    ctx.lineCap = 'round'
    ctx.stroke()
    rr(ctx, 38, 35, 16, 6, 2.5)
    ctx.fillStyle = '#546E7A'
    ctx.fill()
    txt(ctx, 'K', 39.5, 32.5, '#FFE0B2', 6, 'center', 800, MONO)
    txt(ctx, 'A', 53, 33.5, '#E3F2FD', 6, 'center', 800, MONO)
  } else if (kind === 'lamp') {
    rr(ctx, 8, 11, 46, 24, 5)
    const g = ctx.createLinearGradient(0, 11, 0, 35)
    g.addColorStop(0, '#546E7A')
    g.addColorStop(1, '#1F2A30')
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = '#0A1116'
    ctx.lineWidth = 1.1
    ctx.stroke()
    rr(ctx, 12, 15, 22, 10, 2)
    ctx.fillStyle = '#0B2E1E'
    ctx.fill()
    txt(ctx, '300', 23, 20.5, '#7CFFB2', 6.4, 'center', 800, MONO)
    ctx.beginPath()
    ctx.ellipse(55, 23, 4, 9, 0, -Math.PI / 2, Math.PI / 2)
    ctx.fillStyle = '#AB47BC'
    ctx.fill()
    for (let i = 0; i < 3; i++) {
      ctx.beginPath()
      ctx.moveTo(58, 23 + (i - 1) * 5)
      ctx.lineTo(86, 23 + (i - 1) * 10)
      ctx.strokeStyle = 'rgba(171,71,188,0.8)'
      ctx.lineWidth = 1.4
      ctx.stroke()
    }
  } else if (kind === 'ammeter') {
    rr(ctx, 10, 8, 76, 28, 5)
    const g = ctx.createLinearGradient(0, 8, 0, 36)
    g.addColorStop(0, '#607D8B')
    g.addColorStop(1, '#1F2A30')
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = '#0A1116'
    ctx.lineWidth = 1.1
    ctx.stroke()
    rr(ctx, 16, 13, 42, 18, 2)
    ctx.fillStyle = '#0B2E1E'
    ctx.fill()
    txt(ctx, '1.43', 26, 22.5, '#7CFFB2', 7.6, 'center', 800, MONO)
    txt(ctx, 'μA', 46, 22.5, '#7CFFB2', 6.2, 'center', 800, MONO)
    ctx.beginPath()
    ctx.arc(74, 22, 6, 0, Math.PI * 2)
    ctx.fillStyle = '#90A4AE'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(74, 22, 2, 0, Math.PI * 2)
    ctx.fillStyle = '#263238'
    ctx.fill()
  } else {
    rr(ctx, 10, 8, 76, 28, 5)
    const g = ctx.createLinearGradient(0, 8, 0, 36)
    g.addColorStop(0, '#607D8B')
    g.addColorStop(1, '#1F2A30')
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = '#0A1116'
    ctx.lineWidth = 1.1
    ctx.stroke()
    rr(ctx, 15, 13, 46, 18, 2)
    ctx.fillStyle = '#0B2E1E'
    ctx.fill()
    txt(ctx, 'U=−0.79V', 38, 22.5, '#7CFFB2', 6.4, 'center', 800, MONO)
    ctx.beginPath()
    ctx.arc(76, 22, 6.5, 0, Math.PI * 2)
    ctx.fillStyle = '#B0BEC5'
    ctx.fill()
    ctx.strokeStyle = '#263238'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(76, 22)
    ctx.lineTo(81, 19)
    ctx.strokeStyle = '#FFB74D'
    ctx.lineWidth = 1.8
    ctx.stroke()
  }
}
function PartThumb({ kind, small }) {
  const ref = useRef(null)
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const ctx = c.getContext('2d')
    const dpr = Math.min(devicePixelRatio || 1, 2)
    c.width = 96 * dpr
    c.height = 44 * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    drawThumb(ctx, kind)
  }, [kind])
  return <canvas ref={ref} style={small ? styles.thumbSmall : styles.thumb} />
}

/* ================= 主组件 ================= */
export default function NbPhotoelectricLab() {
  const [compact, setCompact] = useState(() => typeof window !== 'undefined' && window.innerWidth <= 900)
  const [portrait, setPortrait] = useState(() => typeof window !== 'undefined' && window.innerHeight > window.innerWidth)
  useEffect(() => {
    const onResize = () => {
      setCompact(window.innerWidth <= 900)
      setPortrait(window.innerHeight > window.innerWidth)
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  const compactSide = compact && !portrait

  const canvasRef = useRef(null)
  const S_ = useRef(null)
  if (!S_.current) S_.current = makeState()
  const R_ = useRef({ W: 720, H: 480, k: 1, dpr: 1 })
  const [, setTick] = useState(0)
  const bump = () => setTick(t => t + 1)

  /* ---------------- 画布循环 ---------------- */
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    const R = { W: 720, H: 480, k: 1, dpr: 1 }
    R_.current = R
    const resize = () => {
      const cw = canvas.clientWidth || 720
      const ch = canvas.clientHeight || 480
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = Math.max(1, Math.round(cw * dpr))
      const h = Math.max(1, Math.round(ch * dpr))
      if (canvas.width !== w) canvas.width = w
      if (canvas.height !== h) canvas.height = h
      R.k = Math.min(cw / 720, ch / 480)
      R.dpr = dpr
      R.W = cw / R.k
      R.H = ch / R.k
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)

    let last = performance.now()
    let lastKey = ''
    let raf = 0
    const loop = now => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
      last = now
      const s = S_.current
      const clock = (s.clock += dt)
      if (s.running && s.phase === 'run') stepSweep(s, dt)
      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const sc = R.k * (R.dpr || 1)
      ctx.setTransform(sc, 0, 0, sc, canvas.width / 2, canvas.height / 2)
      drawScene(ctx, s, R.W, R.H, clock)
      ctx.restore()
      const key = buildKey(s)
      if (key !== lastKey) {
        lastKey = key
        setTick(t => t + 1)
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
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
    s.installed[key] = true
    const left = ORDER.filter(k => !s.installed[k])
    if (!left.length) {
      s.phase = 'run'
      s.U = U_DEFAULT
      s.running = false
      s.completed = false
      s.runT = 0
      s.trace = []
      s.msg = READY_MSG
    } else {
      s.msg = INSTALL_MSG[key]
    }
    bump()
  }

  function installNext() {
    const s = S_.current
    if (s.phase !== 'build') return
    const next = ORDER.find(k => !s.installed[k])
    if (next) installPart(next)
  }

  function toggleDrive() {
    const s = S_.current
    if (s.phase !== 'run') return
    if (s.running) {
      s.running = false
      s.msg = `已暂停在 U = ${fmtSigned(s.U)} V：I = ${photocurrent(s.mat, s.lam, s.inten, s.U).toFixed(2)} μA。再点「▶ 继续扫描」接着扫，或拖「电压 U」手动测量。`
      bump()
      return
    }
    if (!isEmitting(s.mat, s.lam)) {
      /* 无逸出：试扫描也扫不出光电流，直接给出“不发生光电效应”的结论 */
      s.running = false
      s.completed = true
      s.runT = 0
      s.trace = []
      s.msg = `当前 λ = ${s.lam} nm（ν = ${fmtNu(freqOf(s.lam))}）< ν₀ = ${fmtNu(cutoffFreq(s.mat))}（λ₀ = ${cutoffWavelength(s.mat).toFixed(0)} nm）：不发生光电效应 —— 光强再大也没有光电子，光电流始终为 0，也无遏止电压可言。`
      bump()
      return
    }
    s.running = true
    s.completed = false
    s.runT = 0
    s.trace = []
    s.U = U_SCAN_START
    s.msg = `开始扫描：U 从 +1.20 V 逐渐减小到负值，光电流随反向电压增大而减小，直到恰好为 0。`
    bump()
  }

  function rewind() {
    const s = S_.current
    if (s.phase !== 'run') return
    s.running = false
    s.completed = false
    s.runT = 0
    s.trace = []
    s.U = U_SCAN_START
    s.msg = '已回到起点：U = +1.20 V。点「▶ 自动扫描电压」重新扫描，或拖「电压 U」手动测量。'
    bump()
  }

  function setVoltage(v) {
    const s = S_.current
    if (s.phase !== 'run') return
    const wasRunning = s.running
    const wasPaused = !s.running && !s.completed && s.runT > 0
    s.running = false
    if (wasPaused) {
      s.runT = 0
      s.trace = []
    }
    s.U = Math.max(U_MIN, Math.min(U_MAX, v))
    const I = photocurrent(s.mat, s.lam, s.inten, s.U)
    const emit = isEmitting(s.mat, s.lam)
    const uc = stoppingVoltage(s.mat, s.lam)
    if (wasRunning) {
      s.msg = `已暂停在 U = ${fmtSigned(s.U)} V：I = ${I.toFixed(2)} μA。再点「▶ 继续扫描」从当前状态继续，或拖滑块手动测。`
    } else if (!emit) {
      s.msg = `手动调压 U = ${fmtSigned(s.U)} V：ν < ν₀，不逸出光电子，I 恒为 0（光强再大也没用）。`
    } else if (s.U <= -uc) {
      s.msg = `手动调压 U = ${fmtSigned(s.U)} V：U ≤ −Uc（−${uc.toFixed(2)} V）→ 光电子到不了阳极，I = 0。`
    } else {
      s.msg = `手动调压 U = ${fmtSigned(s.U)} V：I = ${I.toFixed(2)} μA（饱和值的 ${Math.round(clamp01(I / satCurrent(s.inten)) * 100)}%）。`
    }
    bump()
  }

  function setLambda(v) {
    const s = S_.current
    if (s.phase !== 'run') return
    const lam = clampLambda(s.mat, v)
    s.running = false
    s.completed = false
    s.runT = 0
    s.trace = []
    s.lam = lam
    const mat = materialOf(s.mat)
    const emit = isEmitting(s.mat, lam)
    if (emit) {
      s.msg = `λ = ${lam} nm：ν = ${fmtNu(freqOf(lam))}，hν = ${photonEnergyEV(lam).toFixed(2)} eV > W₀ = ${mat.W0.toFixed(2)} eV → 逸出光电子，Uc = ${stoppingVoltage(s.mat, lam).toFixed(2)} V。点「▶ 自动扫描电压」测一测。`
    } else {
      s.msg = `λ = ${lam} nm：ν = ${fmtNu(freqOf(lam))} < ν₀ = ${fmtNu(cutoffFreq(s.mat))}（λ > λ₀ = ${cutoffWavelength(s.mat).toFixed(0)} nm）→ 不逸出光电子，光再强也没用。`
    }
    bump()
  }

  function setIntensity(v) {
    const s = S_.current
    if (s.phase !== 'run') return
    s.running = false
    s.completed = false
    s.runT = 0
    s.trace = []
    s.inten = Math.max(INT_MIN, Math.min(INT_MAX, Math.round(v)))
    const emit = isEmitting(s.mat, s.lam)
    if (emit) {
      s.msg = `光强 ${s.inten}%：饱和光电流 I_sat = ${satCurrent(s.inten).toFixed(2)} μA（∝ 光强）；遏止电压 Uc 仍为 ${stoppingVoltage(s.mat, s.lam).toFixed(2)} V —— 与光强无关。`
    } else {
      s.msg = `光强 ${s.inten}%：ν < ν₀，光强再大也不逸出光电子，I 恒为 0。`
    }
    bump()
  }

  function setMaterial(k) {
    const s = S_.current
    if (s.phase !== 'run' || s.mat === k) return
    s.mat = k
    s.lam = clampLambda(k, s.lam)
    s.running = false
    s.completed = false
    s.runT = 0
    s.trace = []
    s.records = []
    s.U = U_SCAN_START
    const mat = materialOf(k)
    s.msg = `换成「${mat.name}」阴极：W₀ = ${mat.W0.toFixed(2)} eV，λ₀ = ${cutoffWavelength(k).toFixed(0)} nm（ν₀ = ${fmtNu(cutoffFreq(k))}）。波长量程 ${lamRangeOf(k).min}–${lamRangeOf(k).max} nm，之前的记录已清空。`
    bump()
  }

  function resetAll() {
    S_.current = makeState()
    bump()
  }

  function toDesign(e) {
    const c = canvasRef.current
    const r = c.getBoundingClientRect()
    const k = R_.current.k
    return { x: (e.clientX - r.left - r.width / 2) / k, y: (e.clientY - r.top - r.height / 2) / k }
  }

  function onClick(e) {
    const s = S_.current
    if (s.phase !== 'build') return
    const next = ORDER.find(k => !s.installed[k])
    if (!next) return
    const p = toDesign(e)
    if (inGhost(GHOST_RECT[next], p)) installPart(next)
  }

  function onMove(e) {
    const c = canvasRef.current
    if (!c) return
    const s = S_.current
    if (s.phase !== 'build') {
      c.style.cursor = 'default'
      return
    }
    const next = ORDER.find(k => !s.installed[k])
    if (!next) {
      c.style.cursor = 'default'
      return
    }
    c.style.cursor = inGhost(GHOST_RECT[next], toDesign(e)) ? 'pointer' : 'default'
  }

  /* ---------------- 渲染 ---------------- */
  const s = S_.current
  const inst = s.installed
  const nextPart = ORDER.find(k => !inst[k])
  const rng = lamRangeOf(s.mat)
  const emit = isEmitting(s.mat, s.lam)
  const uc = stoppingVoltage(s.mat, s.lam)
  const I = s.phase === 'run' ? photocurrent(s.mat, s.lam, s.inten, s.U) : 0
  const fit = planckFit(s.records.map(r => ({ nu: r.nu, uc: r.uc })))
  const lamPct = ((s.lam - rng.min) / (rng.max - rng.min)) * 100
  const intPct = ((s.inten - INT_MIN) / (INT_MAX - INT_MIN)) * 100
  const uPct = ((s.U - U_MIN) / (U_MAX - U_MIN)) * 100
  const col = wavelengthColor(s.lam)
  const lamType = s.lam < 380 ? '紫外' : s.lam >= 380 && s.lam < 700 ? '可见光' : ''

  const statusHeading = s.phase === 'build'
    ? (ORDER.filter(k => inst[k]).length === 0 ? '🔧 先装「光电管」' : '🔧 装配中')
    : s.running
      ? '🔴 正在扫描电压 U…'
      : s.completed
        ? (emit ? '✓ 测得遏止电压 Uc' : '✓ 无光电子逸出')
        : s.runT > 0
          ? '⏸ 已暂停扫描'
          : '✓ 已装好 · 待测量'
  const stColor = s.phase === 'build' ? '#EF6C00' : s.running ? '#C62828' : s.completed ? '#2E7D32' : s.runT > 0 ? '#6A1B9A' : '#546E7A'
  const driveLabel = s.running ? '■ 暂停' : s.completed ? '↺ 再扫描一次' : s.runT > 0 ? '▶ 继续扫描' : '▶ 自动扫描电压'
  const fNow = freqOf(s.lam)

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
            {s.phase === 'build' ? (compact ? '' : '点橙色「▶」按钮开始') : (compact ? '调 λ / 光强 / U · 扫描' : '调 λ、光强、电压 U · 自动扫描')}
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
            ▶ {NEXT_BTN[nextPart || 'tube']}
          </button>
        )}

        <div
          style={{ ...styles.buildStatus, ...(compact ? { padding: '5px 7px', fontSize: 9.5, lineHeight: 1.5, gap: 1 } : null) }}
          data-role="status"
        >
          <b style={{ color: stColor, fontSize: compact ? 10.5 : 11 }}>{statusHeading}</b>
          <span style={{ color: '#546E7A', lineHeight: 1.55 }}>{s.msg}</span>
        </div>

        {s.phase === 'run' && (
          <>
            {/* 阴极材料 */}
            <div style={styles.matRow}>
              {MAT_KEYS.map(k => {
                const m = MATERIALS[k]
                const on = s.mat === k
                return (
                  <button
                    key={k}
                    type="button"
                    data-mat={k}
                    className={`res-mat${on ? ' is-on' : ''}`}
                    style={{ ...styles.matBtn, ...(on ? styles.matBtnOn : null), ...(compact ? { padding: '3px 1px' } : null) }}
                    onClick={() => setMaterial(k)}
                    title={`${m.name}阴极：逸出功 W₀ = ${m.W0} eV，截止波长 λ₀ = ${cutoffWavelength(k).toFixed(0)} nm`}
                  >
                    <b style={{ fontSize: compact ? 10 : 11 }}>{m.name}</b>
                    <small style={{ display: 'block', fontSize: compact ? 7.4 : 8, fontWeight: 600, opacity: 0.82 }}>W₀={m.W0} eV</small>
                  </button>
                )
              })}
            </div>

            {/* 入射光波长 λ */}
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>
                  <i style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 4, background: col, marginRight: 4, verticalAlign: 'middle' }} />
                  {compact ? '入射光波长 λ' : '入射光波长 λ（单色光源）'}
                </span>
                <b style={{ ...styles.ctlVal, color: '#6A1B9A', fontFamily: MONO, ...(compact ? { fontSize: 10 } : null) }}>{s.lam} nm{lamType === '紫外' ? ' · 紫外' : ''}</b>
              </div>
              <input
                type="range"
                className="res-slider"
                data-role="lam"
                min={rng.min}
                max={rng.max}
                step={LAM_STEP}
                value={s.lam}
                onChange={e => setLambda(parseFloat(e.target.value))}
                style={{ ...styles.slider, background: `linear-gradient(90deg, #8E24AA 0%, #8E24AA ${lamPct}%, #DDE5ED ${lamPct}%, #DDE5ED 100%)` }}
              />
              <div style={styles.sliderScale}>
                <span>{rng.min} nm</span>
                <span style={{ color: '#6A1B9A', fontWeight: 800 }}>ν = {fmtNu(fNow)}</span>
                <span>{rng.max} nm</span>
              </div>
            </div>

            {/* 光强 */}
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>{compact ? '💡 光强（相对）' : '💡 光强（相对强弱，光子数 ∝ 光强）'}</span>
                <b style={{ ...styles.ctlVal, color: '#E65100', fontFamily: MONO, ...(compact ? { fontSize: 10 } : null) }}>{s.inten}%</b>
              </div>
              <input
                type="range"
                className="res-slider"
                data-role="inten"
                min={INT_MIN}
                max={INT_MAX}
                step={INT_STEP}
                value={s.inten}
                onChange={e => setIntensity(parseFloat(e.target.value))}
                style={{ ...styles.slider, background: `linear-gradient(90deg, #F9A825 0%, #F9A825 ${intPct}%, #DDE5ED ${intPct}%, #DDE5ED 100%)` }}
              />
              <div style={styles.sliderScale}>
                <span>{INT_MIN}%</span>
                <span style={{ color: '#E65100', fontWeight: 800 }}>I_sat = {satCurrent(s.inten).toFixed(2)} μA</span>
                <span>{INT_MAX}%</span>
              </div>
            </div>

            {/* 电压 U */}
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>{compact ? '🔌 电压 U（A−K）' : '🔌 电压 U（U = φ_A − φ_K）'}</span>
                <b style={{ ...styles.ctlVal, color: '#1565C0', fontFamily: MONO, ...(compact ? { fontSize: 10 } : null) }}>U = {fmtSigned(s.U)} V</b>
              </div>
              <input
                type="range"
                className="res-slider"
                data-role="u"
                min={U_MIN}
                max={U_MAX}
                step={U_STEP}
                value={s.U}
                onChange={e => setVoltage(parseFloat(e.target.value))}
                style={{ ...styles.slider, background: `linear-gradient(90deg, #1E88E5 0%, #1E88E5 ${uPct}%, #DDE5ED ${uPct}%, #DDE5ED 100%)` }}
              />
              <div style={styles.sliderScale}>
                <span>{U_MIN.toFixed(1)} V 反向</span>
                <span style={{ color: '#1565C0', fontWeight: 800 }}>U &lt; 0 阻碍 · U &gt; 0 加速</span>
                <span>+{U_MAX.toFixed(1)} V</span>
              </div>
            </div>

            <div style={styles.btnRow}>
              <button
                type="button"
                className="res-primary res-drive"
                data-act="drive"
                style={{
                  ...styles.driveBtn,
                  ...(s.running ? styles.driveBtnOn : null),
                  ...(compact ? { padding: '6px 4px', fontSize: 10.4 } : null),
                }}
                onClick={toggleDrive}
              >
                {driveLabel}
              </button>
              <button
                type="button"
                className="res-rewind"
                data-act="rewind"
                style={{ ...styles.rewindBtn, ...(s.U === U_SCAN_START && !s.running && !s.completed && s.runT === 0 && s.trace.length === 0 ? styles.busy : null), ...(compact ? { padding: '6px 4px', fontSize: 10 } : null) }}
                disabled={s.U === U_SCAN_START && !s.running && !s.completed && s.runT === 0 && s.trace.length === 0}
                onClick={rewind}
              >
                ↺ 回到起点
              </button>
            </div>

            <div style={styles.readRow}>
              {[
                { label: '光电流 I', value: `${I.toFixed(2)} μA`, color: '#F9A825' },
                { label: '遏止电压 Uc', value: emit ? `${uc.toFixed(2)} V` : '—', color: '#C62828' },
                { label: '状态', value: !emit ? '不逸出' : s.U <= -uc ? '电流为 0' : '有光电流', color: !emit ? '#C62828' : s.U <= -uc ? '#C62828' : '#2E7D32' },
              ].map(c => (
                <div key={c.label} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8.5 } : null) }}>
                  <span>{c.label}</span>
                  <b style={{ color: c.color, fontSize: compact ? 10 : 12 }}>{c.value}</b>
                </div>
              ))}
            </div>

            {s.records.length > 0 && (
              <div style={styles.recBox} data-role="records">
                <div style={styles.recHead}>
                  <span>📋 已测记录（{s.records.length} 组）</span>
                  <b style={{ color: fit ? '#2E7D32' : '#90A4AE' }}>
                    {fit ? `h = ${(fit.h * 1e34).toFixed(2)}×10⁻³⁴ J·s` : '再测一组可拟合'}
                  </b>
                </div>
                <div style={styles.recChips}>
                  {s.records.map(r => (
                    <span key={r.lam} style={styles.recChip}>{r.lam}nm → {r.uc.toFixed(2)}V</span>
                  ))}
                </div>
              </div>
            )}

            {!compact && (
              <div style={styles.tipBox}>
                💡 <b>公式</b>：爱因斯坦光电方程 hν = W₀ + E_km；eUc = E_km = hν − W₀ → Uc = (h/e)·ν − W₀/e。Uc–ν 直线斜率 k = h/e（与材料无关），纵截距 −W₀/e，横截距 ν₀。光强只影响饱和光电流（I_sat ∝ 光强），不改变 Uc。h = 6.626×10⁻³⁴ J·s，e = 1.602×10⁻¹⁹ C，1 eV = 1.602×10⁻¹⁹ J，hc ≈ 1240 eV·nm。
              </div>
            )}

            {s.completed && (
              <div style={styles.conclusion} data-role="conclusion">
                <b style={{ color: '#2E7D32' }}>结论：</b>{conclusionText(s)}
              </div>
            )}
          </>
        )}

        <button type="button" className="res-reset" style={styles.resetBtn} onClick={resetAll}>↺ 重新开始</button>
      </aside>
    </div>
  )
}

/* ================= 物理推进（自动扫描） ================= */
function stepSweep(s, dt) {
  const uc = stoppingVoltage(s.mat, s.lam)
  const endU = scanEndU(s.mat, s.lam)
  if (endU === null) {
    s.running = false
    s.completed = true
    return
  }
  s.runT += dt
  const p = clamp01(s.runT / RUN_DURATION)
  s.U = U_SCAN_START + (endU - U_SCAN_START) * p
  const i = photocurrent(s.mat, s.lam, s.inten, s.U)
  const last = s.trace[s.trace.length - 1]
  if (!last || Math.abs(last.u - s.U) > 0.04) s.trace.push({ u: s.U, i })
  if (p >= 1) {
    s.running = false
    s.completed = true
    s.U = Math.round(endU * 100) / 100
    s.msg = `扫描完成：电压降到 −${uc.toFixed(2)} V 时光电流恰好为 0 → 遏止电压 Uc = ${uc.toFixed(2)} V。已记录 (λ = ${s.lam} nm, Uc = ${uc.toFixed(2)} V)。`
    const nu = freqOf(s.lam)
    s.records = s.records.filter(r => r.lam !== s.lam)
    s.records.push({ mat: s.mat, lam: s.lam, nu, uc })
    s.records.sort((a, b) => a.nu - b.nu)
  }
}

/* 画布刷新 key：任何会改变画面或侧栏读数的状态变化都要让 React 重渲染 */
function buildKey(s) {
  return [
    s.phase,
    ORDER.map(k => (s.installed[k] ? '1' : '0')).join(''),
    s.msg,
    s.running ? 1 : 0,
    s.completed ? 1 : 0,
    s.runT > 0 ? 1 : 0,
    s.U.toFixed(2),
    s.lam,
    s.inten,
    s.mat,
    s.records.length,
    s.records.length ? s.records[s.records.length - 1].lam : 0,
  ].join('|')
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
  palName: { textAlign: 'center', whiteSpace: 'nowrap' },
  startBtn: {
    width: '100%', border: '2px solid #E65100', background: 'linear-gradient(180deg, #FFB74D, #FB8C00)',
    color: '#fff', borderRadius: 10, padding: '10px 6px', fontSize: 13, fontWeight: 900,
    cursor: 'pointer', fontFamily: 'inherit', boxShadow: '0 4px 14px rgba(251,140,0,0.45)', flexShrink: 0,
    textShadow: '0 1px 2px rgba(120,50,0,0.35)',
  },
  thumb: { width: '100%', height: 'auto', aspectRatio: '96 / 44', display: 'block', pointerEvents: 'none' },
  thumbSmall: { width: 'auto', height: 22, aspectRatio: '96 / 44', display: 'block', margin: '0 auto', pointerEvents: 'none' },
  buildStatus: {
    background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '6px 8px',
    fontSize: 10.2, lineHeight: 1.55, display: 'flex', flexDirection: 'column', gap: 2,
  },
  matRow: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 },
  matBtn: {
    border: '1px solid #DDE5ED', background: '#FAFCFE', color: '#455A64', borderRadius: 7,
    padding: '3px 2px', fontSize: 10, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit',
    lineHeight: 1.25, textAlign: 'center',
  },
  matBtnOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', boxShadow: '0 0 0 1px rgba(251,140,0,0.18)' },
  ctlBox: {
    display: 'flex', flexDirection: 'column', gap: 5, background: '#F8FAFC', border: '1px solid #E3EAF2',
    borderRadius: 8, padding: '5px 7px 6px',
  },
  ctlHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  ctlLabel: { fontSize: 10.2, fontWeight: 800, color: '#37474F', whiteSpace: 'nowrap' },
  ctlVal: { fontSize: 10.2, fontWeight: 800, whiteSpace: 'nowrap' },
  slider: { width: '100%', height: 6, borderRadius: 999, appearance: 'none', WebkitAppearance: 'none', outline: 'none', margin: '4px 0 2px', cursor: 'pointer', accentColor: '#FB8C00' },
  sliderScale: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', fontSize: 8.8, color: '#90A4AE', fontFamily: MONO, gap: 3 },
  btnRow: { display: 'flex', gap: 5 },
  driveBtn: {
    flex: '1.3 1 0', borderWidth: 1.5, borderStyle: 'solid', borderColor: '#FB8C00', background: '#FFF3E0', color: '#E65100',
    borderRadius: 8, padding: '8px 4px', fontSize: 12, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  },
  driveBtnOn: { borderColor: '#C62828', background: '#FFEBEE', color: '#C62828' },
  rewindBtn: {
    flex: '1 1 0', borderWidth: 1.5, borderStyle: 'solid', borderColor: '#546E7A', background: '#ECEFF1', color: '#455A64',
    borderRadius: 8, padding: '8px 4px', fontSize: 11, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  },
  busy: { opacity: 0.55, cursor: 'default' },
  readRow: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 },
  readCard: { display: 'flex', flexDirection: 'column', gap: 2, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '4px 6px', fontSize: 9.5, color: '#78909C', minWidth: 0 },
  recBox: { background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '5px 7px', display: 'flex', flexDirection: 'column', gap: 4 },
  recHead: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 4, fontSize: 9.5, color: '#546E7A', fontWeight: 700, whiteSpace: 'nowrap' },
  recChips: { display: 'flex', flexWrap: 'wrap', gap: 3 },
  recChip: { fontSize: 8.6, fontFamily: MONO, color: '#1565C0', background: '#E3F2FD', border: '1px solid #BBDEFB', borderRadius: 6, padding: '1px 4px', whiteSpace: 'nowrap' },
  tipBox: {
    fontSize: 10, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8,
    padding: '5px 8px', lineHeight: 1.55,
  },
  conclusion: {
    background: '#F1F8E9', border: '1px solid #A5D6A7', borderRadius: 8, padding: '6px 8px',
    fontSize: 10.2, color: '#33691E', lineHeight: 1.6,
  },
  resetBtn: {
    width: '100%', border: '1px solid #CFD8DC', background: '#fff', color: '#546E7A', borderRadius: 8,
    padding: '6px 6px', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0,
  },
}