/**
 * electricFieldDeflectionRig.js — 「带电粒子在电场中的偏转」共享画法（电学第 19 项 / 高中电磁学第 6 项）
 *
 * 通用暗场底 / 卡 / 表 / 横幅一律复用 electricFieldRig.js（与电场线、电势、电容器、自感四课同一套配色），
 * 导线小工具复用 capacitorChargeRig.js。
 * 本文件只补这一课独有的画法：
 *   · Tab1 暗场：示波管**剖面**（阴极 K → 加速极 A → Y 偏转板 → 荧光屏，按 250 mm 真实比例折算）、
 *            荧光屏正视（Ø60 屏 + 5 mm 网格 + 荧光波形）、U–t 双曲线（U_Y 正弦 / U_X 锯齿）、电子束与亮点
 *   · Tab2 1:1 实物台：示波管（NB 无同款 → 按 J2459 型示波管 1:1 矢量：管长 245 mm、屏 Ø60 mm、
 *            颈 Ø30 mm，管座 4 柱 K/A/Y₁/Y₂）、直流高压电源（NB 实拍 highvoltage_c，256²）、
 *            偏转电压源（矢量小机箱 0~50 V）、数字万用表（NB 实拍 multimeter_c，185×256）、
 *            单刀开关（NB 实拍 switch_uni_base 底座 + 矢量刀身）
 *
 * 约定：
 *   ① 加速电压紫 #B794F6、电子束青 #7CE7FF、荧光绿 #B9FF6B、偏转电场琥珀 #FFC94D（与电磁学各课同口径）；
 *   ② 实拍件首帧未解码完时用同轮廓矢量兜底（ready() 成立才贴图）；
 *   ③ 可动件（开关刀身）矢量绕真实转轴，不用「换一张姿态图」冒充档位；
 *   ④ 导线落点统一走 xxxSolid(g) 返回的柱位，场景里不再自己算坐标；导线一律画在实拍件之上。
 */

import {
  rr, txt, FONT, MONO, hexA, EFC, efLayout, efStage, efGeom,
  drawSpace, drawCard, drawPill, drawTable, drawGraph, drawBanner, drawLegend, drawHead, drawArrow,
} from './electricFieldRig.js'
import { drawLead, drawRoute, drawJunction, drawTrace, drawGhost } from './capacitorChargeRig.js'

export {
  rr, txt, FONT, MONO, hexA, EFC, efLayout, efStage, efGeom,
  drawSpace, drawCard, drawPill, drawTable, drawGraph, drawBanner, drawLegend, drawHead, drawArrow,
  drawLead, drawRoute, drawJunction, drawTrace, drawGhost,
}

export const DFC = {
  beam: '#7CE7FF',          // 电子束（青）
  beamSoft: 'rgba(124,231,255,0.34)',
  phosphor: '#B9FF6B',      // 荧光绿
  phosphorSoft: 'rgba(185,255,107,0.22)',
  glass: 'rgba(196,226,245,0.10)',
  glassEdge: 'rgba(206,232,248,0.52)',
  metal: '#C3CFDA',
  metalDark: '#7E8B98',
  brass: '#D8B26A',
  field: '#FFC94D',         // 偏转电场（琥珀）
  fieldSoft: 'rgba(255,201,77,0.70)',
  accel: '#B794F6',         // 加速电压（紫）
  i: '#FFC14D',
  wire: 'rgba(158,182,206,0.80)',
  wireOn: 'rgba(255,193,77,0.92)',
  ink: '#E6F0FA',
}

const FIG_V = '20261225b'
const IMG = (name) => {
  if (typeof window === 'undefined' || typeof window.Image !== 'function') return null
  const im = new window.Image()
  im.decoding = 'async'
  im.src = `/physics-lab/assets/equipment/fig/${name}.png?v=${FIG_V}`
  return im
}
const HV_IMG = IMG('highvoltage_c')
const MM_IMG = IMG('multimeter_c')
const SWU_IMG = IMG('switch_uni_base')
const ready = (im) => !!im && im.complete && im.naturalWidth > 0

/* ==================================================================== */
/*  Tab1：示波管剖面（按真实 mm 比例折算，250 mm 画满舞台宽）              */
/* ==================================================================== */
/**
 * 剖面几何：整根管 250 mm；偏转板 L = 40 mm、板距 d = 8 mm、板右端到屏 L′ = 100 mm。
 * 返回 P(mm) → px，以及 K/A/板/屏的位置和 mm→px 比。
 * @param {object} opt  { padX, cy } —— cy 不给时取舞台竖向中线（Tab1 里上面还要放 U–t 小图，所以由调用方指定管轴高度）
 */
export function tubeGeom(stage, { padX = 26, cy = null } = {}) {
  const x0 = stage.x0 + padX
  const x1 = stage.x1 - padX
  const S = Math.max(120, x1 - x0)
  const mmPx = S / 250
  const ccy = cy === null ? stage.top + stage.h * 0.5 : cy
  const P = (mm) => x0 + mm * mmPx
  return {
    x0, x1, S, mmPx, cy: ccy, P,
    K: P(20), A: P(72), yb0: P(100), yb1: P(140), scr: P(238),
    d: 8 * mmPx, Lpx: 40 * mmPx,
    rNeck: 15 * mmPx, rScreen: 30 * mmPx,
  }
}

/**
 * 示波管剖面
 * @param {object} o
 *   o.hl      高亮的部位：'K' | 'A' | 'Y' | 'SCR' | null
 *   o.field   偏转板是否加电压（画电场箭头 / 极性）
 *   o.accel   加速极是否加电压（画 K → A 的加速箭头）——与 o.field 分开，②步只加速、③步只偏转
 *   o.polarity 上板符号（'+' 电子向上偏、'−' 电子向下偏 —— 电子被正极板吸引）
 *   o.beam    电子束折线（[{x,y}] 屏幕坐标），null 不画
 *   o.beamDot 亮点位置 {x,y}
 *   o.labels  是否写部位标签（①步用）
 *   o.fs      字号基准
 */
export function drawTubeProfile(ctx, tg, o = {}) {
  const {
    hl = null, field = 0, accel = 0, polarity = '+', beam = null, beamDot = null,
    labels = false, fs = 8.6, alpha = 1, dimOthers = false,
  } = o
  const { cy, rNeck, rScreen, P } = tg
  const x0 = P(0)
  const xNeckEnd = P(196)
  const xScr = tg.scr
  const hot = (k) => hl === k
  const base = (k) => (dimOthers && hl && hl !== k ? 0.45 : 1)

  ctx.save()
  ctx.globalAlpha = alpha

  /* ---------- 玻璃外廓 ---------- */
  ctx.save()
  const gx = ctx.createLinearGradient(0, cy - rScreen, 0, cy + rScreen)
  gx.addColorStop(0, 'rgba(206,232,248,0.16)')
  gx.addColorStop(0.42, 'rgba(150,200,232,0.07)')
  gx.addColorStop(1, 'rgba(206,232,248,0.13)')
  ctx.beginPath()
  ctx.moveTo(x0, cy - rNeck)
  ctx.lineTo(xNeckEnd, cy - rNeck)
  ctx.bezierCurveTo(P(214), cy - rNeck, P(220), cy - rScreen, xScr, cy - rScreen)
  ctx.lineTo(xScr, cy + rScreen)
  ctx.bezierCurveTo(P(220), cy + rScreen, P(214), cy + rNeck, xNeckEnd, cy + rNeck)
  ctx.lineTo(x0, cy + rNeck)
  ctx.quadraticCurveTo(x0 - rNeck * 0.5, cy, x0, cy - rNeck)
  ctx.closePath()
  ctx.fillStyle = gx
  ctx.fill()
  ctx.strokeStyle = DFC.glassEdge
  ctx.lineWidth = 1.3
  ctx.stroke()
  /* 高光 */
  ctx.beginPath()
  ctx.moveTo(x0 + 6, cy - rNeck + 3)
  ctx.lineTo(xNeckEnd, cy - rNeck + 3)
  ctx.strokeStyle = 'rgba(240,252,255,0.28)'
  ctx.lineWidth = 1.6
  ctx.stroke()
  ctx.restore()

  /* ---------- 轴线（虚线） ---------- */
  ctx.save()
  ctx.setLineDash([6, 5])
  ctx.strokeStyle = 'rgba(180,212,240,0.22)'
  ctx.lineWidth = 0.9
  ctx.beginPath()
  ctx.moveTo(x0, cy)
  ctx.lineTo(xScr, cy)
  ctx.stroke()
  ctx.restore()

  /* ---------- 阴极 K + 加热丝 ---------- */
  ctx.save()
  ctx.globalAlpha *= base('K')
  const kx = tg.K
  const kr = rNeck * 0.42
  const kg = ctx.createLinearGradient(kx - kr, cy - kr, kx + kr, cy + kr)
  kg.addColorStop(0, '#8C99A6')
  kg.addColorStop(0.5, '#DCE5EE')
  kg.addColorStop(1, '#7B8894')
  ctx.fillStyle = kg
  rr(ctx, kx - kr * 0.9, cy - kr, kr * 1.8, kr * 2, kr * 0.5)
  ctx.fill()
  /* 阴极套（开口朝右） */
  ctx.strokeStyle = DFC.metalDark
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(kx - kr * 1.5, cy - kr * 1.25)
  ctx.lineTo(kx - kr * 0.2, cy - kr * 1.25)
  ctx.moveTo(kx - kr * 1.5, cy + kr * 1.25)
  ctx.lineTo(kx - kr * 0.2, cy + kr * 1.25)
  ctx.stroke()
  if (hot('K')) {
    ctx.strokeStyle = hexA(DFC.field, 0.9)
    ctx.lineWidth = 1.6
    ctx.beginPath()
    for (let i = 0; i <= 8; i += 1) {
      const xx = kx - kr * 0.7 + (i / 8) * kr * 1.4
      const yy = cy + (i % 2 ? 1 : -1) * kr * 0.34
      if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy)
    }
    ctx.stroke()
  }
  ctx.restore()

  /* ---------- 加速极 A（带孔圆片） ---------- */
  ctx.save()
  ctx.globalAlpha *= base('A')
  const ax = tg.A
  const ar = rNeck * 0.62
  const ag = ctx.createLinearGradient(ax, cy - ar, ax, cy + ar)
  ag.addColorStop(0, '#E7EEF5')
  ag.addColorStop(0.5, '#AEBBC7')
  ag.addColorStop(1, '#78848F')
  ctx.fillStyle = ag
  rr(ctx, ax - 2.4, cy - ar, 4.8, ar - 2.6, 1)
  ctx.fill()
  rr(ctx, ax - 2.4, cy + 2.6, 4.8, ar - 2.6, 1)
  ctx.fill()
  ctx.strokeStyle = 'rgba(90,105,120,0.6)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  if (hot('A') || accel > 0) {
    /* 加速电场箭头：K → A */
    for (let i = 0; i < 3; i += 1) {
      const yy = cy - rNeck * 0.5 + i * rNeck * 0.5
      drawArrow(ctx, tg.K + krOk(tg) + 6, yy, ax - 5, yy, hexA(DFC.accel, 0.85), 1.4, { head: 5 })
    }
  }
  ctx.restore()

  /* ---------- Y 偏转板 ---------- */
  ctx.save()
  ctx.globalAlpha *= base('Y')
  const { yb0, yb1, d } = tg
  const th = Math.max(2.4, tg.mmPx * 2)
  const pg = ctx.createLinearGradient(0, cy - d / 2 - th, 0, cy - d / 2)
  pg.addColorStop(0, '#EFF3F7')
  pg.addColorStop(0.5, '#B9C4CF')
  pg.addColorStop(1, '#7C8894')
  ctx.fillStyle = pg
  rr(ctx, yb0, cy - d / 2 - th, yb1 - yb0, th, 1.2)
  ctx.fill()
  const pg2 = ctx.createLinearGradient(0, cy + d / 2, 0, cy + d / 2 + th)
  pg2.addColorStop(0, '#7C8894')
  pg2.addColorStop(0.5, '#B9C4CF')
  pg2.addColorStop(1, '#EFF3F7')
  ctx.fillStyle = pg2
  rr(ctx, yb0, cy + d / 2, yb1 - yb0, th, 1.2)
  ctx.fill()
  if (field > 0) {
    /* 板间匀强电场：+ → − */
    const fromTop = polarity === '+'
    for (let i = 0; i < 4; i += 1) {
      const xx = yb0 + ((yb1 - yb0) * (i + 0.5)) / 4
      if (fromTop) drawArrow(ctx, xx, cy - d / 2, xx, cy + d / 2, hexA(DFC.field, 0.9), 1.3, { head: 5 })
      else drawArrow(ctx, xx, cy + d / 2, xx, cy - d / 2, hexA(DFC.field, 0.9), 1.3, { head: 5 })
    }
    txt(ctx, polarity, yb0 + 3, cy - d / 2 - th - 7, { color: DFC.field, fs: fs * 1.1, weight: 900, align: 'left' })
    txt(ctx, polarity === '+' ? '−' : '+', yb0 + 3, cy + d / 2 + th + 8, { color: DFC.field, fs: fs * 1.1, weight: 900, align: 'left' })
  }
  ctx.restore()

  /* ---------- 荧光屏 ---------- */
  ctx.save()
  ctx.globalAlpha *= base('SCR')
  const sg = ctx.createLinearGradient(xScr - 7, 0, xScr + 3, 0)
  sg.addColorStop(0, 'rgba(60,90,70,0.9)')
  sg.addColorStop(0.55, 'rgba(120,180,110,0.85)')
  sg.addColorStop(1, 'rgba(46,70,54,0.95)')
  ctx.fillStyle = sg
  rr(ctx, xScr - 6, cy - rScreen, 7, rScreen * 2, 2)
  ctx.fill()
  ctx.restore()

  /* ---------- 电子束 ---------- */
  if (beam && beam.length > 1) {
    ctx.save()
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    beam.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
    ctx.strokeStyle = hexA('#7CE7FF', 0.22)
    ctx.lineWidth = 6.5
    ctx.stroke()
    ctx.strokeStyle = DFC.beam
    ctx.lineWidth = 1.9
    ctx.stroke()
    ctx.restore()
  }
  if (beamDot) {
    ctx.save()
    const gl = ctx.createRadialGradient(beamDot.x, beamDot.y, 1, beamDot.x, beamDot.y, 13)
    gl.addColorStop(0, 'rgba(240,255,220,0.95)')
    gl.addColorStop(0.35, hexA(DFC.phosphor, 0.75))
    gl.addColorStop(1, 'rgba(185,255,107,0)')
    ctx.fillStyle = gl
    ctx.beginPath()
    ctx.arc(beamDot.x, beamDot.y, 13, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.arc(beamDot.x, beamDot.y, 2.4, 0, Math.PI * 2)
    ctx.fillStyle = '#F2FFD8'
    ctx.fill()
    ctx.restore()
  }

  /* ---------- 标签 ---------- */
  if (labels) {
    const put = (text, x, y, color, on, align = 'center') => {
      ctx.save()
      ctx.globalAlpha = on ? 1 : 0.6
      const fsz = fs * 0.98
      ctx.font = `800 ${fsz}px ${FONT}`
      const tw = ctx.measureText(text).width + 12
      const bx = align === 'center' ? x - tw / 2 : x
      ctx.fillStyle = on ? hexA(color, 0.20) : 'rgba(10,18,30,0.72)'
      rr(ctx, bx, y - fsz * 0.95, tw, fsz * 1.9, fsz * 0.95)
      ctx.fill()
      ctx.strokeStyle = on ? hexA(color, 0.8) : 'rgba(120,170,215,0.28)'
      ctx.lineWidth = 1
      ctx.stroke()
      txt(ctx, text, bx + tw / 2, y + 0.4, { color: on ? color : 'rgba(198,218,240,0.8)', fs: fsz, align: 'center', weight: 800 })
      ctx.restore()
    }
    put('① 阴极 K', (tg.K + tg.A) / 2 - 4, cy + rNeck + 15, DFC.accel, hot('K'))
    put('② 加速极 A', tg.A + 14, cy - rNeck - 15, DFC.accel, hot('A'))
    put('③ Y 偏转板', yb0 + 6, cy + d / 2 + 26, DFC.field, hot('Y'))
    put('④ 荧光屏', xScr + 20, cy - rScreen - 6, DFC.phosphor, hot('SCR'))
    if (hl === 'Y') {
      /* 板长 L 与板距 d 的尺寸线（画在板上方，避免压住 ③ 标签） */
      const ly = cy - d / 2 - th - 16
      ctx.save()
      ctx.strokeStyle = 'rgba(160,195,230,0.5)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(yb0, ly - 4); ctx.lineTo(yb0, ly - 9)
      ctx.moveTo(yb1, ly - 4); ctx.lineTo(yb1, ly - 9)
      ctx.moveTo(yb0, ly - 7); ctx.lineTo(yb1, ly - 7)
      ctx.stroke()
      txt(ctx, 'L = 40 mm', (yb0 + yb1) / 2, ly - 16, { color: 'rgba(198,218,240,0.86)', fs: fs * 0.86, align: 'center', weight: 800 })
      ctx.restore()
    }
  }

  ctx.restore()
}

const krOk = (tg) => Math.max(6, tg.rNeck * 0.42 * 1.6)

/* ==================================================================== */
/*  Tab1 / Tab2：荧光屏正视（Ø60 屏，5 mm 网格）                          */
/* ==================================================================== */
/**
 * @param {object} o
 *   o.wave   [{x,y}] 归一化波形（x,y ∈ [−1,1]，y 向上为正）—— 示波器第④步
 *   o.spot   {x,y}   亮点（归一化）—— 第②③步
 *   o.mm     每格 mm（默认 5）＝ 屏幕上 5 mm
 *   o.label  屏下方标签
 *   o.trail  是否画「扫过痕迹」的淡光
 */
export function drawScreenFace(ctx, cx, cy, r, o = {}) {
  const {
    wave = null, spot = null, grid = 5, label = '', fs = 8.4, tone = 1, showTicks = true,
  } = o
  ctx.save()
  /* 玻璃屏体 */
  const ring = ctx.createRadialGradient(cx - r * 0.32, cy - r * 0.34, r * 0.1, cx, cy, r * 1.05)
  ring.addColorStop(0, 'rgba(70,110,90,0.95)')
  ring.addColorStop(0.72, 'rgba(30,52,42,0.98)')
  ring.addColorStop(1, 'rgba(14,24,20,0.99)')
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fillStyle = ring
  ctx.fill()
  /* 荧光粉底色 */
  const pg = ctx.createRadialGradient(cx, cy, r * 0.05, cx, cy, r)
  pg.addColorStop(0, hexA(DFC.phosphor, 0.10 * tone))
  pg.addColorStop(1, hexA(DFC.phosphor, 0.02 * tone))
  ctx.fillStyle = pg
  ctx.fill()
  /* 边框 */
  ctx.strokeStyle = 'rgba(214,232,246,0.75)'
  ctx.lineWidth = Math.max(2, r * 0.045)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(cx, cy, r * 1.045, 0, Math.PI * 2)
  ctx.strokeStyle = 'rgba(120,150,170,0.55)'
  ctx.lineWidth = Math.max(1, r * 0.02)
  ctx.stroke()

  /* 网格：每格 = grid mm，屏半径 30 mm */
  const cell = (r / 30) * grid
  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.clip()
  ctx.strokeStyle = 'rgba(150,200,175,0.16)'
  ctx.lineWidth = 0.8
  for (let k = -6; k <= 6; k += 1) {
    if (k === 0) continue
    ctx.beginPath(); ctx.moveTo(cx + k * cell, cy - r); ctx.lineTo(cx + k * cell, cy + r); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(cx - r, cy + k * cell); ctx.lineTo(cx + r, cy + k * cell); ctx.stroke()
  }
  /* 十字轴 */
  ctx.strokeStyle = 'rgba(170,225,190,0.36)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy)
  ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r)
  ctx.stroke()
  ctx.restore()

  /* 刻度数字（±10 / ±20 mm） */
  if (showTicks) {
    ctx.save()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const fsz = Math.max(6, r * 0.085)
    for (const mmv of [-20, -10, 10, 20]) {
      ctx.fillStyle = 'rgba(178,214,196,0.78)'
      ctx.font = `700 ${fsz}px ${MONO}`
      ctx.fillText(String(mmv), cx + (mmv / 30) * r * 0.94, cy - r * 0.06 - fsz * 0.9)
    }
    ctx.restore()
  }

  /* 波形 / 亮点 */
  if (wave && wave.length > 1) {
    ctx.save()
    ctx.beginPath()
    ctx.arc(cx, cy, r * 0.985, 0, Math.PI * 2)
    ctx.clip()
    const PX = (x) => cx + x * r * 0.94
    const PY = (y) => cy - y * r * 0.94
    ctx.beginPath()
    wave.forEach((p, i) => (i ? ctx.lineTo(PX(p.x), PY(p.y)) : ctx.moveTo(PX(p.x), PY(p.y))))
    ctx.strokeStyle = hexA(DFC.phosphor, 0.24)
    ctx.lineWidth = Math.max(4, r * 0.075)
    ctx.lineJoin = 'round'
    ctx.stroke()
    ctx.strokeStyle = DFC.phosphor
    ctx.lineWidth = Math.max(1.6, r * 0.022)
    ctx.stroke()
    ctx.restore()
  }
  if (spot) {
    const sx = cx + spot.x * r * 0.94
    const sy = cy - spot.y * r * 0.94
    ctx.save()
    const gl = ctx.createRadialGradient(sx, sy, 1, sx, sy, r * 0.16)
    gl.addColorStop(0, 'rgba(250,255,235,0.98)')
    gl.addColorStop(0.32, hexA(DFC.phosphor, 0.82))
    gl.addColorStop(1, 'rgba(185,255,107,0)')
    ctx.fillStyle = gl
    ctx.beginPath()
    ctx.arc(sx, sy, r * 0.16, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.arc(sx, sy, Math.max(1.6, r * 0.028), 0, Math.PI * 2)
    ctx.fillStyle = '#F6FFE2'
    ctx.fill()
    ctx.restore()
  }
  if (label) {
    txt(ctx, label, cx, cy + r + 13, { color: 'rgba(198,218,240,0.86)', fs, align: 'center', weight: 800 })
  }
  ctx.restore()
}

/* ==================================================================== */
/*  Tab1 ④：U–t 双曲线（U_Y 正弦 / U_X 锯齿）                            */
/* ==================================================================== */
/**
 * @param {object} o  o.n 每屏周期数；o.um 峰值 V；o.t01 当前相位（0~n）；o.cursor 是否画游标
 */
export function drawMiniWave(ctx, x, y, w, h, o = {}) {
  const { n = 2, um = 30, t01 = 0, cursor = true, fs = 7.6, yLabel = 'U_Y', xLabel = 'U_X' } = o
  drawCard(ctx, x, y, w, h, { accent: DFC.field, fs: 8.2 })
  const padL = 26
  const padR = 10
  const padT = 20
  const padB = 16
  const ix = x + padL
  const iy = y + padT
  const iw = Math.max(20, w - padL - padR)
  const ih = Math.max(14, h - padT - padB)
  const X = (t) => ix + (Math.max(0, Math.min(t, n)) / n) * iw
  const Y = (v) => iy + ih / 2 - (v / (um * 1.15)) * (ih / 2)
  ctx.save()
  /* 零线 + 边框 */
  ctx.strokeStyle = 'rgba(160,195,230,0.34)'
  ctx.lineWidth = 0.9
  ctx.beginPath()
  ctx.moveTo(ix, iy + ih / 2); ctx.lineTo(ix + iw, iy + ih / 2)
  ctx.moveTo(ix, iy); ctx.lineTo(ix, iy + ih)
  ctx.stroke()
  txt(ctx, `+${um}V`, ix - 3, iy + 2, { color: hexA(DFC.field, 0.8), fs: fs * 0.88, align: 'right', weight: 800, font: MONO })
  txt(ctx, `−${um}V`, ix - 3, iy + ih - 1, { color: hexA(DFC.field, 0.8), fs: fs * 0.88, align: 'right', weight: 800, font: MONO })
  /* 锯齿 U_X（细，青色） */
  ctx.beginPath()
  for (let i = 0; i <= 160; i += 1) {
    const t = (i / 160) * n
    const frac = t - Math.floor(t)
    const v = -um + 2 * um * Math.min(0.999, frac)
    if (i === 0) ctx.moveTo(X(t), Y(v)); else ctx.lineTo(X(t), Y(v))
  }
  ctx.strokeStyle = hexA(DFC.beam, 0.6)
  ctx.lineWidth = 1.1
  ctx.stroke()
  /* 正弦 U_Y（主） */
  ctx.beginPath()
  for (let i = 0; i <= 200; i += 1) {
    const t = (i / 200) * n
    const v = um * Math.sin(2 * Math.PI * t)
    if (i === 0) ctx.moveTo(X(t), Y(v)); else ctx.lineTo(X(t), Y(v))
  }
  ctx.strokeStyle = hexA(DFC.field, 0.95)
  ctx.lineWidth = 1.8
  ctx.stroke()
  /* 游标 */
  if (cursor) {
    const cxp = X(t01)
    ctx.strokeStyle = 'rgba(240,255,220,0.55)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(cxp, iy); ctx.lineTo(cxp, iy + ih)
    ctx.stroke()
  }
  /* 图例 */
  txt(ctx, `${yLabel}（Y 板）`, ix + iw, iy + 3, { color: hexA(DFC.field, 0.95), fs: fs * 0.9, align: 'right', weight: 800 })
  txt(ctx, `${xLabel}（X 板 锯齿）`, ix + iw, iy + ih - 3, { color: hexA(DFC.beam, 0.9), fs: fs * 0.9, align: 'right', weight: 800 })
  ctx.restore()
}

/** 亮点（荧光点） */
export function drawSpotGlow(ctx, x, y, r = 10, color = DFC.phosphor) {
  ctx.save()
  const gl = ctx.createRadialGradient(x, y, 1, x, y, r)
  gl.addColorStop(0, 'rgba(255,255,255,0.98)')
  gl.addColorStop(0.3, hexA(color, 0.85))
  gl.addColorStop(1, hexA(color, 0))
  ctx.fillStyle = gl
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/* ==================================================================== */
/*  Tab2：1:1 实物台                                                    */
/* ==================================================================== */
/** 台面 x −26…26 cm、y −10.4…13.2 cm */
export const T2B = { x0: -26, x1: 26, y0: -10.4, y1: 13.2 }

/**
 * 六件器材的统一机位（cm；1:1 实物尺寸）
 *   tube 示波管 245×60 mm（含管座）；hv 高压电源 86×46 mm；dsrc 偏转电源 58×32 mm；
 *   meter 万用表 34×47 mm；sw 单刀开关底板 76×30.5 mm；wire 导线（无落位，装上即接线）
 */
export const SLOT = {
  tube: { cx: -10.4, cy: 7.6, w: 24.6, h: 6.3 },
  hv: { cx: -21.4, cy: -4.6, w: 8.6, h: 4.6 },
  dsrc: { cx: -13.0, cy: -4.4, w: 5.8, h: 3.2 },
  meter: { cx: -7.2, cy: -4.7, w: 3.4, h: 4.7 },
  sw: { cx: -0.6, cy: -4.8, w: 7.6, h: 3.05 },
}
export const T2_KEYS = ['tube', 'hv', 'dsrc', 'meter', 'sw', 'wire']

export function drawBenchT2(ctx, g) {
  const x0 = g.X(T2B.x0)
  const x1 = g.X(T2B.x1)
  const yTop = g.Y(T2B.y1)
  const yBot = g.Y(T2B.y0)
  ctx.save()
  const grad = ctx.createLinearGradient(0, yTop, 0, yBot)
  grad.addColorStop(0, 'rgba(58,43,31,0.96)')
  grad.addColorStop(0.52, 'rgba(41,30,21,0.96)')
  grad.addColorStop(1, 'rgba(24,18,13,0.97)')
  ctx.fillStyle = grad
  rr(ctx, x0, yTop, x1 - x0, yBot - yTop, 12)
  ctx.fill()
  ctx.strokeStyle = 'rgba(216,178,106,0.22)'
  ctx.lineWidth = 1.4
  rr(ctx, x0, yTop, x1 - x0, yBot - yTop, 12)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,220,170,0.045)'
  ctx.lineWidth = 0.8
  for (let i = 0; i < 8; i += 1) {
    const yy = yTop + 14 + i * ((yBot - yTop - 28) / 7)
    ctx.beginPath()
    ctx.moveTo(x0 + 14, yy)
    ctx.bezierCurveTo(g.X(-8), yy + 3, g.X(9), yy - 3, x1 - 14, yy + 1)
    ctx.stroke()
  }
  ctx.fillStyle = 'rgba(0,0,0,0.22)'
  ctx.fillRect(x0 + 6, yTop + 2, x1 - x0 - 12, 5)
  ctx.restore()
}

/* ---------------- 示波管（1:1 矢量：管长 245 mm、屏 Ø60、颈 Ø30） ---------------- */
export function tubeSolid(g, slot = SLOT.tube) {
  const w = slot.w * g.s
  const h = slot.h * g.s
  const x = g.X(slot.cx - slot.w / 2)
  const y = g.Y(slot.cy + slot.h / 2)
  const cy = y + h / 2
  const rNeck = (1.5 / 24.6) * w
  const rScr = (3.0 / 24.6) * w
  const P = (mm) => x + (mm / 245) * w
  return {
    x, y, w, h, x0: x, x1: x + w, y0: y, y1: y + h, cx: x + w / 2, cy,
    rNeck, rScr, P,
    /* 管座 4 柱（导线落点，柱朝下）。柱距 2 cm 左右：挤在 1.4 cm 内皮尺一缩就成一根黑棒 */
    K: { x: P(16), y: cy + rNeck + Math.max(7, rNeck * 0.9) },
    A: { x: P(38), y: cy + rNeck + Math.max(7, rNeck * 0.9) },
    Y1: { x: P(60), y: cy + rNeck + Math.max(7, rNeck * 0.9) },
    Y2: { x: P(80), y: cy + rNeck + Math.max(7, rNeck * 0.9) },
    base: { x0: P(8), x1: P(88), y0: cy - rNeck, y1: cy + rNeck },
    scr: { x: P(238), y: cy },
  }
}

export function drawTubeReal(ctx, g, { beam = null, spot = null, on = 0, slot = SLOT.tube, label = true } = {}) {
  const Tg = tubeSolid(g, slot)
  const { cy, rNeck, rScr, P } = Tg
  ctx.save()
  /* 支架（两只，落在台面上） */
  const yBench = g.Y(-1.6)
  for (const mm of [70, 190]) {
    const sx = P(mm)
    const sg = ctx.createLinearGradient(sx - 3, 0, sx + 3, 0)
    sg.addColorStop(0, '#6C7784')
    sg.addColorStop(0.45, '#C6D0DA')
    sg.addColorStop(1, '#5C6773')
    ctx.fillStyle = sg
    rr(ctx, sx - Math.max(2.4, rNeck * 0.22), cy + rNeck * 0.5, Math.max(4.8, rNeck * 0.44), yBench - (cy + rNeck * 0.5), 2)
    ctx.fill()
    ctx.fillStyle = '#3D4750'
    rr(ctx, sx - rNeck * 0.6, yBench - 3.2, rNeck * 1.2, 3.2, 1.6)
    ctx.fill()
  }
  /* 玻璃管 */
  const gx = ctx.createLinearGradient(0, cy - rScr, 0, cy + rScr)
  gx.addColorStop(0, 'rgba(214,238,250,0.34)')
  gx.addColorStop(0.35, 'rgba(150,200,232,0.13)')
  gx.addColorStop(0.7, 'rgba(210,236,250,0.10)')
  gx.addColorStop(1, 'rgba(214,238,250,0.30)')
  ctx.beginPath()
  ctx.moveTo(P(4), cy - rNeck)
  ctx.lineTo(P(196), cy - rNeck)
  ctx.bezierCurveTo(P(212), cy - rNeck, P(218), cy - rScr, P(236), cy - rScr)
  ctx.lineTo(P(236), cy + rScr)
  ctx.bezierCurveTo(P(218), cy + rScr, P(212), cy + rNeck, P(196), cy + rNeck)
  ctx.lineTo(P(4), cy + rNeck)
  ctx.quadraticCurveTo(P(2), cy, P(4), cy - rNeck)
  ctx.closePath()
  ctx.fillStyle = gx
  ctx.fill()
  ctx.strokeStyle = 'rgba(216,240,252,0.72)'
  ctx.lineWidth = 1.5
  ctx.stroke()
  /* 管座（黑色胶木） */
  const bg = ctx.createLinearGradient(0, Tg.base.y0, 0, Tg.base.y1)
  bg.addColorStop(0, '#3B434C')
  bg.addColorStop(0.5, '#22282E')
  bg.addColorStop(1, '#12161A')
  ctx.fillStyle = bg
  rr(ctx, Tg.base.x0, Tg.base.y0 + 2, Tg.base.x1 - Tg.base.x0, Tg.base.y1 - Tg.base.y0 - 4, 3)
  ctx.fill()
  /* 内部：阴极 / 加速极 / Y 板 */
  ctx.globalAlpha = 0.92
  ctx.fillStyle = '#B9C4CF'
  rr(ctx, P(18) - 2, cy - rNeck * 0.42, 4, rNeck * 0.84, 1)
  ctx.fill()
  ctx.fillStyle = '#AEBAC6'
  rr(ctx, P(30) - 1.6, cy - rNeck * 0.6, 3.2, rNeck * 0.6 - 1.6, 0.8)
  ctx.fill()
  rr(ctx, P(30) - 1.6, cy + 1.6, 3.2, rNeck * 0.6 - 1.6, 0.8)
  ctx.fill()
  const dpx = (0.8 / 24.6) * Tg.w
  ctx.fillStyle = '#C9D4DF'
  rr(ctx, P(100), cy - dpx / 2 - 1.4, (4 / 24.6) * Tg.w, 1.6, 0.6)
  ctx.fill()
  rr(ctx, P(100), cy + dpx / 2 - 0.2, (4 / 24.6) * Tg.w, 1.6, 0.6)
  ctx.fill()
  /* 屏（喇叭口内壁荧光） */
  const sg2 = ctx.createLinearGradient(P(228), 0, P(238), 0)
  sg2.addColorStop(0, hexA(DFC.phosphor, 0.08))
  sg2.addColorStop(1, hexA(DFC.phosphor, on > 0.05 ? 0.42 : 0.16))
  ctx.fillStyle = sg2
  ctx.beginPath()
  ctx.moveTo(P(228), cy - rScr * 0.92)
  ctx.lineTo(P(236), cy - rScr)
  ctx.lineTo(P(236), cy + rScr)
  ctx.lineTo(P(228), cy + rScr * 0.92)
  ctx.closePath()
  ctx.fill()
  ctx.globalAlpha = 1
  /* 电子束（管内） */
  if (beam && beam.length > 1) {
    ctx.save()
    ctx.lineCap = 'round'
    ctx.beginPath()
    beam.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
    ctx.strokeStyle = hexA(DFC.beam, 0.22 + 0.2 * on)
    ctx.lineWidth = 5
    ctx.stroke()
    ctx.strokeStyle = hexA(DFC.beam, 0.6 + 0.4 * on)
    ctx.lineWidth = 1.5
    ctx.stroke()
    ctx.restore()
  }
  /* 管内屏上的亮点 */
  if (spot) {
    ctx.save()
    const sx = P(234)
    const sy = cy - spot.y * rScr * 0.8
    drawSpotGlow(ctx, sx, sy, Math.max(7, rScr * 0.36), DFC.phosphor)
    ctx.restore()
  }
  /* 管座柱 */
  for (const [k, p] of [['K', Tg.K], ['A', Tg.A], ['Y₁', Tg.Y1], ['Y₂', Tg.Y2]]) {
    ctx.beginPath()
    ctx.arc(p.x, p.y - 3, Math.max(2.2, rNeck * 0.2), 0, Math.PI * 2)
    ctx.fillStyle = k === 'K' ? '#3B4249' : k === 'A' ? '#8E2410' : '#8E2410'
    ctx.fill()
    ctx.strokeStyle = 'rgba(230,240,250,0.5)'
    ctx.lineWidth = 0.7
    ctx.stroke()
    txt(ctx, k, p.x, p.y + 9, { color: 'rgba(226,238,250,0.9)', fs: 6.4, align: 'center', weight: 800 })
  }
  if (label) txt(ctx, '示波管（管长 245 mm · 屏 Ø60 mm）', Tg.cx + 6, cy - rScr - 10, { color: 'rgba(226,238,250,0.86)', fs: 7, align: 'center', weight: 800 })
  ctx.restore()
}

/* ---------------- 直流高压电源（NB 实拍 highvoltage_c 256×256） ---------------- */
export function hvSolid(g, slot = SLOT.hv) {
  const w = slot.w * g.s
  const h = slot.h * g.s
  const x = g.X(slot.cx - slot.w / 2)
  const y = g.Y(slot.cy + slot.h / 2)
  return {
    x, y, w, h, x0: x, x1: x + w, y0: y, y1: y + h, cx: x + w / 2,
    /* 照片实测（256² 归一化）：红 + (0.601,0.629)、黑 − (0.800,0.629)、电压调节旋钮 (0.344,0.465) */
    pos: { x: x + w * 0.601, y: y + h * 0.629 },
    neg: { x: x + w * 0.800, y: y + h * 0.629 },
    knob: { x: x + w * 0.344, y: y + h * 0.465 },
  }
}

export function drawHv(ctx, g, { Ua = 1000, slot = SLOT.hv, label = '直流高压电源' } = {}) {
  const H = hvSolid(g, slot)
  ctx.save()
  if (ready(HV_IMG)) {
    ctx.drawImage(HV_IMG, H.x, H.y, H.w, H.h)
  } else {
    const bg = ctx.createLinearGradient(0, H.y, 0, H.y + H.h)
    bg.addColorStop(0, '#E7EBEF')
    bg.addColorStop(0.35, '#CFD6DD')
    bg.addColorStop(1, '#9EA8B2')
    ctx.fillStyle = bg
    rr(ctx, H.x0, H.y0, H.w, H.h, 3)
    ctx.fill()
    for (const p of [H.pos, H.neg]) {
      ctx.beginPath()
      ctx.arc(p.x, p.y, Math.max(2, H.w * 0.045), 0, Math.PI * 2)
      ctx.fillStyle = p === H.pos ? '#C62828' : '#1B1E22'
      ctx.fill()
    }
  }
  /* 档位读数（贴在表头下方，不遮照片主体） */
  const fs = Math.max(6.4, H.w * 0.078)
  ctx.save()
  ctx.font = `900 ${fs}px ${MONO}`
  const text = `${(Ua / 1000).toFixed(Ua % 1000 === 0 ? 0 : 2)} kV`
  const tw = ctx.measureText(text).width + 12
  ctx.fillStyle = 'rgba(10,18,28,0.82)'
  rr(ctx, H.x1 - tw - 5, H.y1 - fs * 2.3, tw, fs * 1.9, fs * 0.95)
  ctx.fill()
  txt(ctx, text, H.x1 - tw / 2 - 5, H.y1 - fs * 1.32, { color: DFC.accel, fs, align: 'center', weight: 900, font: MONO })
  ctx.restore()
  if (label) txt(ctx, label, H.cx, H.y1 + 9, { color: 'rgba(226,238,250,0.9)', fs: 7, align: 'center', weight: 800 })
  ctx.restore()
}

/* ---------------- 偏转电压源（矢量小机箱 0~50 V） ---------------- */
export function dsrcSolid(g, slot = SLOT.dsrc) {
  const w = slot.w * g.s
  const h = slot.h * g.s
  const x = g.X(slot.cx - slot.w / 2)
  const y = g.Y(slot.cy + slot.h / 2)
  return {
    x, y, w, h, x0: x, x1: x + w, y0: y, y1: y + h, cx: x + w / 2,
    pos: { x: x + w * 0.30, y: y + h * 0.80 },
    neg: { x: x + w * 0.70, y: y + h * 0.80 },
    dial: { x: x + w * 0.30, y: y + h * 0.42, r: Math.min(w, h) * 0.2 },
    lcd: { x: x + w * 0.52, y: y + h * 0.26, w: w * 0.40, h: h * 0.30 },
  }
}

export function drawDsrc(ctx, g, { Ud = 30, slot = SLOT.dsrc, label = '偏转电压源 0~50 V' } = {}) {
  const D = dsrcSolid(g, slot)
  ctx.save()
  const bg = ctx.createLinearGradient(0, D.y0, 0, D.y1)
  bg.addColorStop(0, '#4A5560')
  bg.addColorStop(0.4, '#39434C')
  bg.addColorStop(1, '#242B32')
  ctx.fillStyle = bg
  rr(ctx, D.x0, D.y0, D.w, D.h, 2.4)
  ctx.fill()
  ctx.strokeStyle = 'rgba(200,220,236,0.34)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  /* 刻度盘 */
  ctx.beginPath()
  ctx.arc(D.dial.x, D.dial.y, D.dial.r, 0, Math.PI * 2)
  const dg = ctx.createLinearGradient(D.dial.x - D.dial.r, 0, D.dial.x + D.dial.r, 0)
  dg.addColorStop(0, '#C8D2DB')
  dg.addColorStop(0.5, '#EDF3F8')
  dg.addColorStop(1, '#A9B5C0')
  ctx.fillStyle = dg
  ctx.fill()
  ctx.strokeStyle = 'rgba(40,52,62,0.6)'
  ctx.stroke()
  /* 指针（0~50 V，−1~+1 双向） */
  const ang = -Math.PI * 0.75 + ((Ud + 50) / 100) * Math.PI * 1.5
  ctx.beginPath()
  ctx.moveTo(D.dial.x, D.dial.y)
  ctx.lineTo(D.dial.x + Math.cos(ang) * D.dial.r * 0.88, D.dial.y + Math.sin(ang) * D.dial.r * 0.88)
  ctx.strokeStyle = '#C62828'
  ctx.lineWidth = Math.max(1.2, D.dial.r * 0.08)
  ctx.stroke()
  /* 数字窗 */
  ctx.fillStyle = 'rgba(8,20,14,0.94)'
  rr(ctx, D.lcd.x, D.lcd.y, D.lcd.w, D.lcd.h, 1.6)
  ctx.fill()
  txt(ctx, `${Ud.toFixed(0)}V`, D.lcd.x + D.lcd.w / 2, D.lcd.y + D.lcd.h / 2, {
    color: DFC.phosphor, fs: Math.max(6.4, D.lcd.h * 0.72), align: 'center', weight: 900, font: MONO,
  })
  /* 接线柱 */
  for (const [p, col] of [[D.pos, '#C62828'], [D.neg, '#1B1E22']]) {
    ctx.beginPath()
    ctx.arc(p.x, p.y, Math.max(2, D.w * 0.062), 0, Math.PI * 2)
    ctx.fillStyle = col
    ctx.fill()
    ctx.strokeStyle = 'rgba(232,242,250,0.6)'
    ctx.lineWidth = 0.7
    ctx.stroke()
  }
  if (label) txt(ctx, label, D.cx, D.y1 + 9, { color: 'rgba(226,238,250,0.9)', fs: 6.8, align: 'center', weight: 800 })
  ctx.restore()
}

/* ---------------- 数字万用表（NB 实拍 multimeter_c 185×256） ---------------- */
export function meterSolid(g, slot = SLOT.meter) {
  const w = slot.w * g.s
  const h = slot.h * g.s
  const x = g.X(slot.cx - slot.w / 2)
  const y = g.Y(slot.cy + slot.h / 2)
  return {
    x, y, w, h, x0: x, x1: x + w, y0: y, y1: y + h, cx: x + w / 2,
    pos: { x: x + w * 0.80, y: y + h * 0.90 },
    neg: { x: x + w * 0.20, y: y + h * 0.90 },
    lcd: { x: x + w * 0.10, y: y + h * 0.07, w: w * 0.80, h: h * 0.12 },
  }
}

export function drawMeter(ctx, g, { Ud = 30, slot = SLOT.meter, label = '数字万用表（DC 200 V）' } = {}) {
  const M = meterSolid(g, slot)
  ctx.save()
  if (ready(MM_IMG)) {
    ctx.drawImage(MM_IMG, M.x, M.y, M.w, M.h)
  } else {
    const bg = ctx.createLinearGradient(0, M.y0, 0, M.y1)
    bg.addColorStop(0, '#E6EAEE')
    bg.addColorStop(1, '#AeB7C0')
    ctx.fillStyle = bg
    rr(ctx, M.x0, M.y0, M.w, M.h, 2)
    ctx.fill()
  }
  /* LCD 覆盖读数 */
  ctx.fillStyle = 'rgba(24,34,30,0.96)'
  rr(ctx, M.lcd.x, M.lcd.y, M.lcd.w, M.lcd.h, 1.2)
  ctx.fill()
  txt(ctx, `${Ud.toFixed(1)}`, M.lcd.x + M.lcd.w * 0.62, M.lcd.y + M.lcd.h / 2, {
    color: '#DFF7C8', fs: Math.max(5.6, M.lcd.h * 0.86), align: 'center', weight: 900, font: MONO,
  })
  txt(ctx, 'V', M.lcd.x + M.lcd.w * 0.93, M.lcd.y + M.lcd.h / 2, {
    color: '#DFF7C8', fs: Math.max(4.6, M.lcd.h * 0.55), align: 'center', weight: 900, font: MONO,
  })
  if (label) txt(ctx, label, M.cx, M.y1 + 9, { color: 'rgba(226,238,250,0.9)', fs: 6.4, align: 'center', weight: 800 })
  ctx.restore()
}

/* ---------------- 单刀开关（NB 实拍 switch_uni_base 244×98 + 矢量刀身） ---------------- */
const SWU = {
  ar: 244 / 98,
  hinge: { x: 35 / 244, y: 42 / 98 },
  hit: { x: 203 / 244, y: 47 / 98 },
  piv: { x: 62 / 244, y: 34 / 98 },
  jawTop: { x: 168 / 244, y: 20 / 98 },
}

export function swSolid(g, slot = SLOT.sw) {
  const w = slot.w * g.s
  const ih = w / SWU.ar
  const x = g.X(slot.cx - slot.w / 2)
  const yTop = g.Y(slot.cy + slot.h / 2)
  const yBot = yTop + slot.h * g.s
  const y = yBot - ih
  const PX = (f) => x + w * f
  const PY = (f) => y + ih * f
  return {
    x, y, w, h: ih, x0: x, x1: x + w, y0: y, y1: yBot, cx: x + w / 2,
    hinge: { x: PX(SWU.hinge.x), y: PY(SWU.hinge.y) },
    hit: { x: PX(SWU.hit.x), y: PY(SWU.hit.y) },
    piv: { x: PX(SWU.piv.x), y: PY(SWU.piv.y) },
    jawTop: { x: PX(SWU.jawTop.x), y: PY(SWU.jawTop.y) },
  }
}

export function drawSwitch(ctx, g, { closed = false, slot = SLOT.sw, label = '单刀开关' } = {}) {
  const S = swSolid(g, slot)
  ctx.save()
  if (ready(SWU_IMG)) {
    ctx.drawImage(SWU_IMG, S.x, S.y, S.w, S.h)
  } else {
    const bg = ctx.createLinearGradient(0, S.y + S.h * 0.62, 0, S.y1)
    bg.addColorStop(0, '#EEF1F4')
    bg.addColorStop(0.5, '#C9D1D9')
    bg.addColorStop(1, '#8B949D')
    ctx.fillStyle = bg
    rr(ctx, S.x0, S.y + S.h * 0.612, S.w, S.h * 0.388, Math.max(2, S.h * 0.035))
    ctx.fill()
  }
  ctx.restore()

  const H = S.piv
  const gray = S.w * (118 / 244)
  const th = Math.max(2.2, S.w * (12 / 244))
  const hl = S.w * (50 / 244)
  const hw = S.w * (48 / 244)
  const angClosed = Math.atan2(S.jawTop.y - H.y, S.jawTop.x - H.x)
  const ang = closed ? angClosed : angClosed - 0.42
  ctx.save()
  ctx.translate(H.x, H.y)
  ctx.rotate(ang)
  ctx.fillStyle = 'rgba(0,0,0,0.22)'
  rr(ctx, th * 0.4, th * 0.55, gray, th * 0.9, th * 0.45)
  ctx.fill()
  const mg = ctx.createLinearGradient(0, -th / 2, 0, th / 2)
  mg.addColorStop(0, '#EDF2F6')
  mg.addColorStop(0.3, '#CBD4DC')
  mg.addColorStop(0.72, '#A3ADB7')
  mg.addColorStop(1, '#828D97')
  ctx.fillStyle = mg
  ctx.beginPath()
  ctx.moveTo(-th * 0.45, -th * 0.42)
  ctx.lineTo(gray, -th * 0.33)
  ctx.lineTo(gray, th * 0.33)
  ctx.lineTo(-th * 0.45, th * 0.42)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = 'rgba(70,80,92,0.5)'
  ctx.lineWidth = Math.max(0.5, th * 0.09)
  ctx.stroke()
  const hg = ctx.createLinearGradient(0, -hw / 2, 0, hw / 2)
  hg.addColorStop(0, '#454A50')
  hg.addColorStop(0.3, '#262A2E')
  hg.addColorStop(0.72, '#16191C')
  hg.addColorStop(1, '#0C0E10')
  ctx.fillStyle = hg
  rr(ctx, gray - hl * 0.22, -hw / 2, hl, hw, hw * 0.26)
  ctx.fill()
  ctx.strokeStyle = 'rgba(0,0,0,0.55)'
  ctx.lineWidth = 0.7
  ctx.stroke()
  ctx.restore()
  /* 刀轴螺丝 */
  const pr = Math.max(1.6, S.w * 0.052)
  ctx.beginPath()
  ctx.arc(H.x, H.y, pr, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(226,232,239,0.96)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(66,76,88,0.9)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  if (label) txt(ctx, label, S.cx, S.y1 + 10, { color: 'rgba(226,238,250,0.9)', fs: 7, align: 'center', weight: 800 })
}

/* ---------------- 导线 / 电流小箭头 ---------------- */
/** 折线导线；pts 可以混用 [x,y] 与 {x,y}（端子），内部统一归一化 */
export function wirePath(ctx, pts, { on = 0, w = 2.2, color = null } = {}) {
  if (!pts || pts.length < 2) return
  const q = pts.map((p) => (Array.isArray(p) ? p : [p.x, p.y]))
  const a = Math.max(0, Math.min(1, on))
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(q[0][0], q[0][1])
  for (let i = 1; i < q.length; i += 1) ctx.lineTo(q[i][0], q[i][1])
  ctx.strokeStyle = color || (a > 0.02 ? hexA(DFC.i, 0.35 + 0.6 * a) : DFC.wire)
  ctx.lineWidth = w
  ctx.stroke()
  if (a > 0.15) {
    ctx.strokeStyle = hexA('#FFF0C9', 0.22 * a)
    ctx.lineWidth = w * 2.6
    ctx.globalAlpha = 0.5
    ctx.stroke()
  }
  ctx.restore()
}

/** 沿折线跑的电子小箭头（phase 秒） */
export function flowDots(ctx, pts0, { phase = 0, gap = 26, r = 2.2, on = 1, color = DFC.beam } = {}) {
  if (!pts0 || pts0.length < 2 || on <= 0.02) return
  const pts = pts0.map((p) => (Array.isArray(p) ? p : [p.x, p.y]))
  const seg = []
  let total = 0
  for (let i = 0; i < pts.length - 1; i += 1) {
    const d = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1])
    seg.push({ a: pts[i], b: pts[i + 1], d, s0: total })
    total += d
  }
  if (total < 6) return
  const n = Math.max(1, Math.floor(total / gap))
  ctx.save()
  ctx.fillStyle = hexA(color, 0.35 + 0.6 * Math.min(1, on))
  for (let k = 0; k < n; k += 1) {
    const s = ((phase * 46 + (k * total) / n) % total + total) % total
    const sg = seg.find((q) => s >= q.s0 && s <= q.s0 + q.d) || seg[seg.length - 1]
    const f = sg.d > 0 ? (s - sg.s0) / sg.d : 0
    const x = sg.a[0] + (sg.b[0] - sg.a[0]) * f
    const y = sg.a[1] + (sg.b[1] - sg.a[1]) * f
    const ang = Math.atan2(sg.b[1] - sg.a[1], sg.b[0] - sg.a[0])
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(ang)
    ctx.beginPath()
    ctx.moveTo(r * 1.5, 0)
    ctx.lineTo(-r, r * 0.9)
    ctx.lineTo(-r, -r * 0.9)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }
  ctx.restore()
}