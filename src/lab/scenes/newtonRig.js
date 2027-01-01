/**
 * newtonRig.js — 验证牛顿第二定律 共享写实画法（力学第 17 项 · 高中力学 · 必修一）
 *
 * 对标 NB（NOBOOK 高中必修一模板「验证牛顿第二定律」）与 NB 同款「打点计时器测速度」素材风格：
 *   深灰底 + 橙色实验桌 + 橙色带滑轮长木板（一端垫高，绕滑轮端支点旋转）+ 红色小车（可叠 50 g 砝码）
 *   + 银灰打点计时器 + 学生电源（黑面板、红黑接线柱、导线）+ 白色纸带（50 Hz 原始点迹）
 *   + 细绳跨过定滑轮挂银色槽码盘（可叠 5 g 槽码）。
 * 设计坐标 720×480 原点居中；N_PPC = 300 px/m（3 px/cm）：
 *   木板 100 cm = 300 px；垫块高 h cm = 3h px；小车 10×5 cm = 30×15 px；计时器 13 cm = 39 px；定滑轮 Ø6 cm = 18 px。
 *   （纸带条宽画 6 px 略加宽、槽码盘 22 px 略放大，已知偏差见 tab2.md。）
 * 所有物理量来自 newtonModel.js；Tab1 / Tab2 共用本文件。
 */
import { rr, txt, card, FONT, MONO } from './densityRig'
import {
  N_INT, POINT_NAMES, T_COUNT, boardIncline,
} from './newtonModel'

export const N_PPC = 300 // px / m = 3 px / cm
export const NG = {
  TABLE_L: -292, TABLE_R: 112, TABLE_TOP: 112, TABLE_BOT: 224,
  BOARD_L: -170, BOARD_R: 130, BOARD_TOP: 100, BOARD_BOT: 112, // 顶面 y = 100，底面 y = 112（支点在桌面 y = 112 上）
  PIVOT: { x: 130, y: 112 },
  TICKER_L: -160, TICKER_R: -121, TICKER_TOP: 67,
  TAPE_X: -140, TAPE_Y: 84,
  CAR_X0: -95, CAR_W: 30, CAR_H: 15,
  PULLEY_X: 140, PULLEY_Y: 78, PULLEY_R: 9,
  PSU_X: -196, PSU_Y: -158, PSU_W: 116, PSU_H: 56,
  PAD_X0: -191, PAD_X1: -165,
}
export const N_PARTS = ['board', 'supply', 'ticker', 'tape', 'car', 'pan']
export const N_PART_INFO = {
  board: { name: '带滑轮长木板', tip: '木板右端带定滑轮、伸出桌边；不带滑轮的一端待垫高' },
  supply: { name: '学生电源', tip: '50 Hz 交流输出，红黑导线接打点计时器' },
  ticker: { name: '打点计时器', tip: '接 50 Hz 交流电，每 0.02 s 打一个点' },
  tape: { name: '纸带', tip: '穿过计时器限位孔，右端固定在小车后面' },
  car: { name: '小车', tip: '200 g；先停在靠近打点计时器处' },
  pan: { name: '槽码盘与槽码', tip: '细绳跨过滑轮挂槽码盘（10 g）+ 槽码（5 g/个）' },
}
export const N_INSTALL_MSG = {
  board: '木板放正了：右端滑轮伸出桌边，左端留给打点计时器。',
  supply: '学生电源摆在左上方：红、黑导线接到打点计时器的两个接线柱。',
  ticker: '打点计时器固定在木板左端（高的一端），纸带从限位孔穿过。',
  tape: '纸带穿过计时器，左端露出、右端固定在小车后面。',
  car: '小车停在靠近打点计时器的地方（纸带拉直）。',
  pan: '细绳跨过滑轮挂上槽码盘（10 g）。六件器材齐了！下一步：平衡摩擦力。',
}
export const N_GHOSTS = {
  board: { x: -182, y: 88, w: 324, h: 36, txt: '带滑轮长木板' },
  supply: { x: -208, y: -172, w: 140, h: 84, txt: '学生电源' },
  ticker: { x: -172, y: 54, w: 64, h: 58, txt: '计时器' },
  tape: { x: -262, y: 72, w: 122, h: 22, txt: '纸带' },
  car: { x: -122, y: 60, w: 66, h: 56, txt: '小车' },
  pan: { x: 132, y: 84, w: 56, h: 78, txt: '槽码盘' },
}
export const N_COL = {
  blue: '#1565C0', orange: '#E65100', red: '#C62828', teal: '#00796B', green: '#2E7D32',
  purple: '#6A1B9A', gray: '#546E7A',
}

/* ---------------- 几何：绕滑轮端支点旋转（y 向下，正角使左端抬高） ---------------- */
export function rotPoint(x, y, theta) {
  const dx = x - NG.PIVOT.x
  const dy = y - NG.PIVOT.y
  const c = Math.cos(theta)
  const s = Math.sin(theta)
  return { x: NG.PIVOT.x + dx * c - dy * s, y: NG.PIVOT.y + dx * s + dy * c }
}
/** 定滑轮圆心世界坐标（θ 为木板倾角，弧度） */
export function pulleyWorld(theta) {
  return rotPoint(NG.PULLEY_X, NG.PULLEY_Y, theta)
}
/** 槽码盘挂环的世界坐标（carDisp 米 → 下降 carDisp×300 px） */
export function panRingWorld(theta, carDispPx) {
  const pw = pulleyWorld(theta)
  return { x: pw.x + NG.PULLEY_R, y: pw.y + 16 + carDispPx }
}

/* ================================================================== */
/* 背景 / 桌 / 垫块                                                     */
/* ================================================================== */
export function drawNTable(ctx) {
  const { TABLE_L: L, TABLE_R: R, TABLE_TOP: T, TABLE_BOT: B } = NG
  const w = R - L
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.30)'
  ctx.beginPath()
  ctx.ellipse((L + R) / 2, B, w * 0.52, 12, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  ctx.fillStyle = '#A85F17'
  rr(ctx, L + 22, T + 26, 16, B - T - 26, 2); ctx.fill()
  rr(ctx, R - 40, T + 26, 16, B - T - 26, 2); ctx.fill()
  const leg = (x) => {
    const lg = ctx.createLinearGradient(x, 0, x + 20, 0)
    lg.addColorStop(0, '#F2A443')
    lg.addColorStop(0.55, '#DE8A26')
    lg.addColorStop(1, '#B96A17')
    ctx.fillStyle = lg
    rr(ctx, x, T + 22, 20, B - T - 22, 3); ctx.fill()
    ctx.strokeStyle = 'rgba(90,45,5,0.45)'
    ctx.lineWidth = 1
    ctx.stroke()
  }
  leg(L + 10); leg(R - 30)
  ctx.fillStyle = '#C9741E'
  rr(ctx, L, T + 12, w, 14, 2); ctx.fill()
  const eg = ctx.createLinearGradient(0, T + 6, 0, T + 14)
  eg.addColorStop(0, '#F6AC48')
  eg.addColorStop(1, '#D57F1F')
  ctx.fillStyle = eg
  rr(ctx, L, T + 4, w, 10, 2); ctx.fill()
  const tg = ctx.createLinearGradient(0, T - 6, 0, T + 6)
  tg.addColorStop(0, '#FFC163')
  tg.addColorStop(1, '#F09A33')
  ctx.fillStyle = tg
  rr(ctx, L, T - 6, w, 12, 3); ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.28)'
  ctx.fillRect(L + 4, T - 5, w - 8, 1.6)
}

function drawNPad(ctx, padCm) {
  const h = (padCm * N_PPC) / 100 // cm → px（3 px/cm）
  if (h <= 0.5) return
  const { PAD_X0: x0, PAD_X1: x1, TABLE_TOP: T } = NG
  const w = x1 - x0
  const g = ctx.createLinearGradient(0, T - h, 0, T)
  g.addColorStop(0, '#EFBE7A')
  g.addColorStop(0.3, '#D4974B')
  g.addColorStop(1, '#A56C26')
  rr(ctx, x0, T - h, w, h, 1.6)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = 'rgba(80,40,5,0.65)'
  ctx.lineWidth = 1
  rr(ctx, x0, T - h, w, h, 1.6); ctx.stroke()
  // 木纹
  ctx.strokeStyle = 'rgba(80,45,10,0.28)'
  ctx.lineWidth = 0.8
  for (let i = 1; i <= 2; i += 1) {
    const yy = T - h + (h * i) / 3
    ctx.beginPath()
    ctx.moveTo(x0 + 3, yy)
    ctx.lineTo(x1 - 3, yy - 0.6)
    ctx.stroke()
  }
}

/* ================================================================== */
/* 木板（局部坐标，调用方已 rotate） + 滑轮                             */
/* ================================================================== */
function drawNBoardLocal(ctx) {
  const { BOARD_L: L, BOARD_R: R, BOARD_TOP: T, BOARD_BOT: B, PULLEY_X: PX, PULLEY_Y: PY, PULLEY_R: PR } = NG
  ctx.fillStyle = 'rgba(60,30,0,0.28)'
  rr(ctx, L + 4, B - 2, R - L, 4, 2); ctx.fill()
  ctx.fillStyle = '#CE7A1D'
  rr(ctx, L, T + 2, R - L, B - T - 2, 2); ctx.fill()
  const g = ctx.createLinearGradient(0, T, 0, T + 8)
  g.addColorStop(0, '#F7B24E')
  g.addColorStop(1, '#E8932C')
  ctx.fillStyle = g
  rr(ctx, L, T, R - L, 8, 2); ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.30)'
  ctx.fillRect(L + 3, T + 1.2, R - L - 6, 1.3)
  // 左端挡块
  ctx.fillStyle = '#B96A17'
  rr(ctx, L - 3, T - 16, 5, 28, 1.5); ctx.fill()
  // 滑轮支架
  ctx.save()
  ctx.strokeStyle = '#8D99A3'
  ctx.lineWidth = 3
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(R - 2, T)
  ctx.lineTo(PX, PY)
  ctx.moveTo(R - 22, T)
  ctx.lineTo(PX, PY)
  ctx.stroke()
  ctx.restore()
  // 滑轮（银白轮盘 + 黄芯）
  ctx.beginPath()
  ctx.arc(PX, PY, PR, 0, Math.PI * 2)
  ctx.fillStyle = '#E7ECEF'
  ctx.fill()
  ctx.strokeStyle = '#6F7C87'
  ctx.lineWidth = 1.6
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(PX, PY, PR * 0.45, 0, Math.PI * 2)
  ctx.fillStyle = '#F2A93B'
  ctx.fill()
  ctx.strokeStyle = '#8A5A0A'
  ctx.lineWidth = 0.9
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(PX, PY, 1.5, 0, Math.PI * 2)
  ctx.fillStyle = '#4E5A64'
  ctx.fill()
}

/* ================================================================== */
/* 学生电源 + 导线（世界坐标；导线端点跟随倾斜后的计时器接线柱）        */
/* ================================================================== */
function drawNSupply(ctx, powered, clock) {
  const { PSU_X: X, PSU_Y: Y, PSU_W: W, PSU_H: H } = NG
  const wx = [X + 44, X + 74]
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.45)'
  ctx.shadowBlur = 10
  ctx.shadowOffsetY = 4
  const bg = ctx.createLinearGradient(0, Y, 0, Y + H)
  bg.addColorStop(0, '#F1F4F6')
  bg.addColorStop(1, '#B9C3CA')
  rr(ctx, X, Y, W, H, 5)
  ctx.fillStyle = bg
  ctx.fill()
  ctx.restore()
  ctx.strokeStyle = 'rgba(30,38,46,0.6)'
  ctx.lineWidth = 1
  rr(ctx, X, Y, W, H, 5); ctx.stroke()
  rr(ctx, X + 8, Y + 8, W - 16, H - 22, 4)
  ctx.fillStyle = '#23282D'
  ctx.fill()
  txt(ctx, '学生电源', X + 15, Y + 19, { color: '#E8EEF3', fs: 10.6, weight: 800 })
  txt(ctx, '50 Hz · 6 V', X + 15, Y + 31, { color: '#9FB0BC', fs: 8.4, weight: 700, font: MONO })
  // 旋钮
  ctx.beginPath()
  ctx.arc(X + W - 22, Y + 24, 7.5, 0, Math.PI * 2)
  ctx.fillStyle = '#546E7A'
  ctx.fill()
  ctx.strokeStyle = '#0F1418'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(X + W - 22, Y + 24)
  ctx.lineTo(X + W - 17, Y + 19)
  ctx.strokeStyle = '#ECEFF1'
  ctx.lineWidth = 1.4
  ctx.stroke()
  const pulse = 0.6 + 0.4 * Math.sin(clock * 5)
  ctx.beginPath()
  ctx.arc(X + W - 44, Y + 15, 3.4, 0, Math.PI * 2)
  ctx.fillStyle = powered ? `rgba(102,255,140,${0.75 + 0.25 * pulse})` : '#3E4A52'
  ctx.fill()
  if (powered) {
    ctx.beginPath()
    ctx.arc(X + W - 44, Y + 15, 7, 0, Math.PI * 2)
    ctx.fillStyle = `rgba(102,255,140,${0.22 + 0.12 * pulse})`
    ctx.fill()
  }
  // 红黑接线柱
  const term = (x, color) => {
    ctx.fillStyle = '#B0BEC5'
    rr(ctx, x - 3.4, Y + H - 13, 6.8, 8, 1.5); ctx.fill()
    ctx.beginPath()
    ctx.arc(x, Y + H - 2, 4.2, 0, Math.PI * 2)
    ctx.fillStyle = color
    ctx.fill()
  }
  term(wx[0], '#D32F2F'); term(wx[1], '#1C1F22')
}

/* ================================================================== */
/* 打点计时器（局部坐标）                                               */
/* ================================================================== */
function drawNTickerLocal(ctx, powered, clock, mini) {
  const { TICKER_L: L, TICKER_R: R, TICKER_TOP: T, BOARD_TOP: BT, TAPE_X: TX, TAPE_Y: TY } = NG
  const W = R - L
  const H = BT - T
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.45)'
  ctx.shadowBlur = 6
  ctx.shadowOffsetY = 3
  const g = ctx.createLinearGradient(0, T, 0, BT)
  g.addColorStop(0, '#F4F6F8')
  g.addColorStop(0.5, '#C9D2D9')
  g.addColorStop(1, '#96A2AC')
  rr(ctx, L, T, W, H, 3)
  ctx.fillStyle = g
  ctx.fill()
  ctx.restore()
  ctx.strokeStyle = 'rgba(24,30,36,0.65)'
  ctx.lineWidth = 1
  rr(ctx, L, T, W, H, 3); ctx.stroke()
  const tx = [L + 12, L + 31]
  tx.forEach((x, i) => {
    ctx.fillStyle = i === 0 ? '#D32F2F' : '#1C1F22'
    rr(ctx, x - 3, T - 8, 6, 10, 1.6); ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'
    ctx.lineWidth = 0.8
    ctx.stroke()
  })
  ctx.fillStyle = '#2B3238'
  rr(ctx, TX - 9, TY - 5, 18, 10, 1.5); ctx.fill()
  ctx.beginPath()
  ctx.arc(TX, TY, 7.5, 0, Math.PI * 2)
  ctx.fillStyle = '#37474F'
  ctx.fill()
  ctx.strokeStyle = '#90A4AE'
  ctx.lineWidth = 1
  ctx.stroke()
  const jig = powered ? Math.sin(clock * 60) * 0.6 : 0
  ctx.beginPath()
  ctx.arc(TX + jig, TY, 2.4, 0, Math.PI * 2)
  ctx.fillStyle = powered ? '#FFD54F' : '#B0BEC5'
  ctx.fill()
  if (!mini) {
    txt(ctx, '打点计时器', L + 5, BT - 6.6, { color: '#455A64', fs: 6.6, weight: 800 })
  }
}

/* ================================================================== */
/* 纸带条（局部坐标）+ 50 Hz 原始点迹                                    */
/* ================================================================== */
function drawNTapeLocal(ctx, tapeLeft, tapeRight, carDisp, dots) {
  const { TAPE_Y: TY, TAPE_X: TX } = NG
  const h = 6
  const g = ctx.createLinearGradient(0, TY - h / 2, 0, TY + h / 2)
  g.addColorStop(0, '#FCFAF4')
  g.addColorStop(1, '#E7E1D2')
  const w = Math.max(4, tapeRight - tapeLeft)
  ctx.fillStyle = g
  rr(ctx, tapeLeft, TY - h / 2, w, h, 1.6); ctx.fill()
  ctx.strokeStyle = 'rgba(80,70,50,0.35)'
  ctx.lineWidth = 0.6
  rr(ctx, tapeLeft, TY - h / 2, w, h, 1.6); ctx.stroke()
  if (dots && dots.length) {
    dots.forEach((d) => {
      const dx = TX + (carDisp - d.x) * N_PPC
      if (dx < tapeLeft + 1.5 || dx > tapeRight - 1 || dx > TX + 1) return
      ctx.beginPath()
      ctx.arc(dx, TY, d.counting ? 1.9 : 1.05, 0, Math.PI * 2)
      ctx.fillStyle = d.counting ? '#1E2429' : '#3A3F45'
      ctx.fill()
    })
  }
}

/* ================================================================== */
/* 红色小车（局部坐标）+ 车上砝码（50 g/只）                             */
/* ================================================================== */
function drawNCarLocal(ctx, cx, extraWeights) {
  const { BOARD_TOP: BT, CAR_W: W, CAR_H: H } = NG
  const wheelR = 4.4
  const wheelY = BT - wheelR
  ctx.fillStyle = 'rgba(50,25,0,0.30)'
  rr(ctx, cx - W / 2 + 2, BT - 1.6, W, 3.2, 1.6); ctx.fill()
  const bodyTop = wheelY - wheelR - H
  const g = ctx.createLinearGradient(0, bodyTop, 0, bodyTop + H)
  g.addColorStop(0, '#F05545')
  g.addColorStop(0.5, '#D32F2F')
  g.addColorStop(1, '#9F1F1A')
  rr(ctx, cx - W / 2, bodyTop, W, H, 3)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = 'rgba(50,10,8,0.7)'
  ctx.lineWidth = 0.9
  ctx.stroke()
  ctx.fillStyle = 'rgba(255,255,255,0.35)'
  rr(ctx, cx - W / 2 + 2, bodyTop + 1.6, W - 4, 2.2, 1); ctx.fill()
  ctx.fillStyle = '#F7E6D8'
  rr(ctx, cx + W / 2 - 8, bodyTop + 5, 5.4, 4.4, 1); ctx.fill()
  const wheel = (wx) => {
    ctx.beginPath()
    ctx.arc(wx, wheelY, wheelR, 0, Math.PI * 2)
    ctx.fillStyle = '#262B30'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(wx, wheelY, wheelR * 0.4, 0, Math.PI * 2)
    ctx.fillStyle = '#AEB8C0'
    ctx.fill()
  }
  wheel(cx - W / 2 + 7); wheel(cx + W / 2 - 7)
  // 车上砝码（50 g 一只）：深灰圆角块叠在车顶
  const n = Math.max(0, Math.min(8, extraWeights | 0))
  for (let k = 0; k < n; k += 1) {
    const y0 = bodyTop - (k + 1) * 4.9
    const wg = ctx.createLinearGradient(cx - 8, 0, cx + 8, 0)
    wg.addColorStop(0, '#7C8893')
    wg.addColorStop(0.45, '#C9D2D9')
    wg.addColorStop(1, '#6E7A85')
    rr(ctx, cx - 8, y0, 16, 4.6, 1.2)
    ctx.fillStyle = wg
    ctx.fill()
    ctx.strokeStyle = 'rgba(30,38,46,0.55)'
    ctx.lineWidth = 0.6
    ctx.stroke()
  }
}

/* ================================================================== */
/* 细绳 + 槽码盘 + 槽码（世界坐标，细绳一根画到底、无断点）              */
/* ================================================================== */
function drawNStringPan(ctx, { theta, pw, carDisp, weights }) {
  const R = NG.PULLEY_R
  const carCx = NG.CAR_X0 + carDisp * N_PPC
  const carRightW = rotPoint(carCx + NG.CAR_W / 2, 82, theta)
  const T1 = { x: pw.x - R * Math.sin(theta), y: pw.y - R * Math.cos(theta) }
  const HX = pw.x + R
  const ringY = pw.y + 16 + carDisp * N_PPC
  ctx.save()
  ctx.strokeStyle = '#D7DEE4'
  ctx.lineWidth = 1.5
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(carRightW.x, carRightW.y)
  ctx.lineTo(T1.x, T1.y)
  ctx.arc(pw.x, pw.y, R, -Math.PI / 2 - theta, 0)
  ctx.lineTo(HX, ringY)
  ctx.stroke()
  ctx.restore()
  // 挂环
  ctx.beginPath()
  ctx.arc(HX, ringY, 2.4, 0, Math.PI * 2)
  ctx.strokeStyle = '#B0BEC5'
  ctx.lineWidth = 1.3
  ctx.stroke()
  // 吊线（V 形）
  const panY = ringY + 11
  ctx.strokeStyle = '#B0BEC5'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(HX, ringY + 2)
  ctx.lineTo(HX - 8, panY - 1.2)
  ctx.moveTo(HX, ringY + 2)
  ctx.lineTo(HX + 8, panY - 1.2)
  ctx.stroke()
  // 槽码（从盘面往上叠）
  const n = Math.max(0, weights | 0)
  for (let k = 0; k < n; k += 1) {
    const cy = panY - 2.4 - k * 4.4
    const g = ctx.createLinearGradient(HX - 5, 0, HX + 5, 0)
    g.addColorStop(0, '#8C99A4')
    g.addColorStop(0.4, '#F1F4F6')
    g.addColorStop(0.7, '#C3CCD3')
    g.addColorStop(1, '#7E8B96')
    ctx.beginPath()
    ctx.ellipse(HX, cy, 5.2, 2.5, 0, 0, Math.PI * 2)
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = 'rgba(30,38,46,0.6)'
    ctx.lineWidth = 0.6
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(HX, cy, 1.7, 0.9, 0, 0, Math.PI * 2)
    ctx.fillStyle = '#6B7883'
    ctx.fill()
  }
  // 槽码盘
  const pg = ctx.createLinearGradient(0, panY - 4, 0, panY + 4)
  pg.addColorStop(0, '#F3F6F8')
  pg.addColorStop(0.5, '#C6D0D8')
  pg.addColorStop(1, '#8C99A4')
  ctx.beginPath()
  ctx.ellipse(HX, panY, 11, 3.8, 0, 0, Math.PI * 2)
  ctx.fillStyle = pg
  ctx.fill()
  ctx.strokeStyle = 'rgba(30,38,46,0.6)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  ctx.beginPath()
  ctx.ellipse(HX, panY - 0.6, 8.2, 2, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255,255,255,0.35)'
  ctx.fill()
}

/* ================================================================== */
/* 器材总装（Tab1 / Tab2 共用）                                         */
/* ================================================================== */
/**
 * o = { padCm=0, parts:{board,supply,ticker,tape,car,pan}, carDisp=0 (m), tSim=0 (s),
 *       powered=false, clock=0, weights=0 (槽码个数), extraWeights=0 (车上 50 g 砝码只数),
 *       dots=[] ({t,x,counting}), mini=false }
 * dots：{x} 为打点时刻小车沿板位移（m），绘制在纸带上（以 0.02 s 为间隔由调用方生成）
 */
export function drawNApparatus(ctx, o = {}) {
  const {
    padCm = 0, clock = 0, powered = false, carDisp = 0, weights = 0, extraWeights = 0,
    dots = null, mini = false, parts = {}, tapeStart = -222,
  } = o
  const P = {
    board: true, supply: true, ticker: true, tape: true, car: true, pan: true, ...parts,
  }
  const theta = boardIncline(padCm).theta
  const pw = pulleyWorld(theta)
  drawNTable(ctx)
  if (P.supply && P.ticker) {
    // 导线要先于电源/木板画（被电源盖住起点、被计时器盖住终点）
    const { PSU_X: X, PSU_Y: Y, PSU_H: H, TICKER_L: TL, TICKER_TOP: TT } = NG
    const t1 = rotPoint(TL + 12, TT - 8, theta)
    const t2 = rotPoint(TL + 31, TT - 8, theta)
    const wire = (x0, t, color) => {
      ctx.save()
      ctx.strokeStyle = color
      ctx.lineWidth = 2.6
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(x0, Y + H)
      ctx.bezierCurveTo(x0 - 6, Y + H + 54, t.x + 4, t.y - 60, t.x, t.y)
      ctx.stroke()
      ctx.restore()
    }
    wire(X + 44, t1, '#D32F2F')
    wire(X + 74, t2, '#1C1F22')
  }
  if (P.board) {
    if (padCm > 0) drawNPad(ctx, padCm)
    const carCx = NG.CAR_X0 + carDisp * N_PPC
    ctx.save()
    ctx.translate(NG.PIVOT.x, NG.PIVOT.y)
    ctx.rotate(theta)
    ctx.translate(-NG.PIVOT.x, -NG.PIVOT.y)
    drawNBoardLocal(ctx)
    if (P.tape) {
      const tapeLeft = tapeStart + carDisp * N_PPC
      const tapeRight = carCx - NG.CAR_W / 2 + 2
      drawNTapeLocal(ctx, tapeLeft, tapeRight, carDisp, dots)
    }
    if (P.ticker) drawNTickerLocal(ctx, powered, clock, mini)
    if (P.car) drawNCarLocal(ctx, carCx, extraWeights)
    ctx.restore()
  }
  if (P.supply) drawNSupply(ctx, powered, clock)
  if (P.board && P.car && P.pan) {
    drawNStringPan(ctx, { theta, pw, carDisp, weights })
  }
}

/* ================================================================== */
/* 纸带点迹对比小条（Tab1 ①：7 个计数点，按段长等比缩放）                */
/* ================================================================== */
export function drawNDotStrip(ctx, cx, cy, w, segs, { color = '#263238', accent = '#FB8C00' } = {}) {
  const list = segs && segs.length ? segs : [1, 1, 1, 1, 1, 1]
  const total = list.reduce((s, v) => s + v, 0) || 1
  let x = cx - w / 2
  const xs = [x]
  list.forEach((v) => {
    x += (v / total) * w
    xs.push(x)
  })
  ctx.save()
  ctx.strokeStyle = 'rgba(38,50,56,0.16)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(cx - w / 2 - 4, cy)
  ctx.lineTo(cx + w / 2 + 4, cy)
  ctx.stroke()
  ctx.restore()
  xs.forEach((px, i) => {
    ctx.beginPath()
    ctx.arc(px, cy, i === 0 || i === xs.length - 1 ? 3.2 : 2.7, 0, Math.PI * 2)
    ctx.fillStyle = i % 2 === 0 ? color : accent
    ctx.fill()
  })
}

/* ================================================================== */
/* Tab2 右侧 2×2 读数卡（x 176..348）                                   */
/* ================================================================== */
export function drawNReadCards(ctx, cards) {
  const X0 = 176
  const Y0 = -158
  const W = 83
  const H = 48
  const GX = 6
  const GY = 6
  cards.slice(0, 4).forEach((c, i) => {
    const x = X0 + (i % 2) * (W + GX)
    const y = Y0 + Math.floor(i / 2) * (H + GY)
    ctx.save()
    ctx.shadowColor = 'rgba(0,0,0,0.30)'
    ctx.shadowBlur = 7
    ctx.shadowOffsetY = 2
    rr(ctx, x, y, W, H, 8)
    ctx.fillStyle = c.fill || 'rgba(255,255,255,0.97)'
    ctx.fill()
    ctx.restore()
    ctx.strokeStyle = c.stroke || '#E3EAF2'
    ctx.lineWidth = 1.1
    rr(ctx, x, y, W, H, 8)
    ctx.stroke()
    txt(ctx, c.label, x + 7, y + 12, { color: '#78909C', fs: 8.2, weight: 800 })
    txt(ctx, c.val, x + 7, y + 29, { color: c.color || '#263238', fs: c.fs || 13.4, weight: 900, font: MONO })
    txt(ctx, c.sub, x + 7, y + 41.5, { color: '#90A4AE', fs: 7.4, weight: 700 })
  })
}

/* ================================================================== */
/* 提示卡（Tab2 右栏下方 x 176..348）                                   */
/* ================================================================== */
export function drawNHintCard(ctx, x, y, w, h, title, lines, { tone = 'info' } = {}) {
  const map = {
    info: { fill: 'rgba(255,255,255,0.96)', stroke: '#DDE5ED', color: '#455A64', title: '#37474F' },
    calc: { fill: 'rgba(227,242,253,0.97)', stroke: '#90CAF9', color: '#0D47A1', title: '#0D47A1' },
    good: { fill: 'rgba(232,245,233,0.97)', stroke: '#A5D6A7', color: '#1B5E20', title: '#1B5E20' },
    warn: { fill: 'rgba(255,243,224,0.97)', stroke: '#FFB74D', color: '#BF360C', title: '#BF360C' },
  }
  const t = map[tone] || map.info
  card(ctx, x, y, w, h, { r: 9, fill: t.fill, stroke: t.stroke, lw: 1.2 })
  if (title) txt(ctx, title, x + 8, y + 13, { color: t.title, fs: 9.2, weight: 900 })
  lines.forEach((ln, i) => {
    const base = 8.2
    ctx.save()
    ctx.font = `700 ${base}px ${FONT}`
    const tw = ctx.measureText(ln).width
    ctx.restore()
    const fs = Math.min(base, (base * (w - 16)) / Math.max(1, tw))
    txt(ctx, ln, x + 8, y + (title ? 27 : 13) + i * 13.2, { color: t.color, fs, weight: 700 })
  })
}

/* ================================================================== */
/* 图像卡：a–F 或 a–1/m（Tab2 右栏 x 176 y −50 w 172 h 176；Tab1 亦可调用） */
/* ================================================================== */
export const N_AP_RECT = { x: 176, y: -50, w: 172, h: 176 }
export const N_GRAPH_CFG = {
  F: { xMax: 0.34, xTicks: [0, 0.1, 0.2, 0.3], xLabel: 'F/N' },
  M: { xMax: 4.4, xTicks: [0, 1, 2, 3, 4], xLabel: 'm⁻¹/kg⁻¹' },
}
/** 坐标换算：value → px（供 Tab2 与测试用；x∈[0,xMax]，y∈[0,0.55]） */
export function nPlotMap(x, y, w, h, s) {
  const gx0 = x + 32 * s
  const gx1 = x + w - 9 * s
  const gyT = y + 24 * s
  const gyB = y + h - 24 * s
  return { gx0, gx1, gyT, gyB }
}

export function drawNGraph(ctx, x, y, w, h, o = {}) {
  const { series = 'F', points = [], fit = null, p = 0, relPct = null, pass = false } = o
  const cfg = N_GRAPH_CFG[series] || N_GRAPH_CFG.F
  const yMax = 0.55
  const s = Math.min(1, w / 172)
  card(ctx, x, y, w, h, { r: 9, fill: 'rgba(255,255,255,0.97)', stroke: '#DDE5ED', lw: 1.2 })
  txt(ctx, series === 'F' ? 'a–F 图像（m 一定）' : 'a–1/m 图像（F 一定）', x + 8 * s, y + 13.5 * s, { color: '#263238', fs: 9.6 * s, weight: 900 })
  const { gx0, gx1, gyT, gyB } = nPlotMap(x, y, w, h, s)
  const X = (v) => gx0 + (v / cfg.xMax) * (gx1 - gx0)
  const Y = (v) => gyB - (v / yMax) * (gyB - gyT)
  // 网格
  ctx.save()
  ctx.strokeStyle = '#EDF1F5'
  ctx.lineWidth = 0.8
  for (let k = 1; k <= 5; k += 1) {
    const yy = Y(0.1 * k)
    ctx.beginPath(); ctx.moveTo(gx0, yy); ctx.lineTo(gx1, yy); ctx.stroke()
  }
  cfg.xTicks.forEach((t) => {
    if (t <= 0) return
    ctx.beginPath(); ctx.moveTo(X(t), gyT); ctx.lineTo(X(t), gyB); ctx.stroke()
  })
  ctx.restore()
  // 坐标轴
  ctx.save()
  ctx.strokeStyle = '#455A64'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(gx0, gyT - 4 * s); ctx.lineTo(gx0, gyB); ctx.lineTo(gx1 + 5 * s, gyB)
  ctx.stroke()
  ctx.fillStyle = '#455A64'
  ctx.beginPath()
  ctx.moveTo(gx1 + 5 * s, gyB); ctx.lineTo(gx1, gyB - 2.4 * s); ctx.lineTo(gx1, gyB + 2.4 * s); ctx.closePath(); ctx.fill()
  ctx.beginPath()
  ctx.moveTo(gx0, gyT - 4 * s); ctx.lineTo(gx0 - 2.4 * s, gyT + 1.5 * s); ctx.lineTo(gx0 + 2.4 * s, gyT + 1.5 * s); ctx.closePath(); ctx.fill()
  ctx.restore()
  // 刻度
  ctx.save()
  ctx.strokeStyle = '#455A64'
  ctx.lineWidth = 1
  ;[0, 0.2, 0.4].forEach((v) => {
    const yy = Y(v)
    ctx.beginPath(); ctx.moveTo(gx0 - 3 * s, yy); ctx.lineTo(gx0, yy); ctx.stroke()
  })
  ctx.restore()
  txt(ctx, 'O', gx0 - 7 * s, gyB + 9 * s, { color: '#455A64', fs: 7.6 * s, weight: 800, align: 'center', font: MONO })
  txt(ctx, '0.2', gx0 - 4.5 * s, Y(0.2) + 2.6 * s, { color: '#607D8B', fs: 7.2 * s, weight: 700, align: 'right', font: MONO })
  txt(ctx, '0.4', gx0 - 4.5 * s, Y(0.4) + 2.6 * s, { color: '#607D8B', fs: 7.2 * s, weight: 700, align: 'right', font: MONO })
  cfg.xTicks.forEach((t) => {
    if (t <= 0) return
    ctx.save()
    ctx.strokeStyle = '#455A64'
    ctx.lineWidth = 1
    ctx.beginPath(); ctx.moveTo(X(t), gyB); ctx.lineTo(X(t), gyB + 3 * s); ctx.stroke()
    ctx.restore()
    txt(ctx, String(t), X(t), gyB + 10.5 * s, { color: '#607D8B', fs: 7.2 * s, weight: 700, align: 'center', font: MONO })
  })
  // 轴名
  txt(ctx, cfg.xLabel, gx1, gyB + 20.5 * s, { color: '#455A64', fs: 7.4 * s, weight: 800, align: 'right', font: MONO })
  ctx.save()
  ctx.translate(x + 11 * s, (gyT + gyB) / 2)
  ctx.rotate(-Math.PI / 2)
  txt(ctx, 'a/(m·s⁻²)', 0, 0, { color: '#455A64', fs: 7.4 * s, weight: 800, align: 'center', font: MONO })
  ctx.restore()
  // 描点
  points.forEach((pt) => {
    const px = X(pt.x)
    const py = Y(pt.y)
    ctx.beginPath()
    ctx.arc(px, py, 3.4 * s, 0, Math.PI * 2)
    ctx.fillStyle = '#1565C0'
    ctx.fill()
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 1.1
    ctx.stroke()
  })
  // 拟合线（过原点，生长动画）
  if (fit && p > 0) {
    let xEnd = cfg.xMax * Math.min(1, p)
    if (fit.k * xEnd > yMax) xEnd = yMax / fit.k
    const yEnd = fit.k * xEnd
    ctx.save()
    ctx.strokeStyle = '#C62828'
    ctx.lineWidth = 2.1
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(gx0, gyB)
    ctx.lineTo(X(xEnd), Y(yEnd))
    ctx.stroke()
    ctx.restore()
    if (p >= 1) {
      ctx.beginPath()
      ctx.arc(X(xEnd), Y(yEnd), 3 * s, 0, Math.PI * 2)
      ctx.fillStyle = '#C62828'
      ctx.fill()
    }
  }
  // 拟合结果（左上空白区）
  if (fit && p >= 1) {
    const c = pass ? '#2E7D32' : '#C62828'
    txt(ctx, `k = ${fit.k.toFixed(series === 'F' ? 3 : 4)}`, gx0 + 6 * s, gyT + 12 * s, { color: '#B71C1C', fs: 8.2 * s, weight: 900, font: MONO })
    if (relPct != null) {
      txt(ctx, `偏差 ${relPct.toFixed(1)}% ${pass ? '✓' : '✗'}`, gx0 + 6 * s, gyT + 23 * s, { color: c, fs: 8 * s, weight: 800, font: MONO })
    }
  } else if (points.length === 0) {
    txt(ctx, '记录数据后自动描点', (gx0 + gx1) / 2, (gyT + gyB) / 2, { color: '#B0BEC5', fs: 8.2 * s, weight: 700, align: 'center' })
  }
}

/* ================================================================== */
/* 纸带特写分析视图（Tab2 tape 子阶段；整幅画布）                        */
/* ================================================================== */
/**
 * o = { trial, y=-118, letters=true, ruler=true, formulas=true }
 * trial 来自 makeTrial（seg 已按 0.1 mm 取整）；几何用 segExact 定位原始点、seg 标注读数
 */
export function drawNTapeView(ctx, o = {}) {
  const { trial, y = -88, letters = true, ruler = true } = o
  if (!trial) return
  const X0 = -270
  const SPAN = 540
  const totalCm = trial.segExact.reduce((s, v) => s + v, 0) * 100
  const sc = SPAN / totalCm
  const TY = y
  const TH = 34
  const cum = [0]
  trial.segExact.forEach((s) => cum.push(cum[cum.length - 1] + s * 100))
  const pxCm = (c) => X0 + c * sc
  // 纸带纸面
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.35)'
  ctx.shadowBlur = 10
  ctx.shadowOffsetY = 4
  const g = ctx.createLinearGradient(0, TY - TH / 2, 0, TY + TH / 2)
  g.addColorStop(0, '#FCFAF4')
  g.addColorStop(1, '#EAE4D6')
  rr(ctx, X0, TY - TH / 2, SPAN, TH, 3)
  ctx.fillStyle = g
  ctx.fill()
  ctx.restore()
  ctx.strokeStyle = '#C9C2B2'
  ctx.lineWidth = 1.2
  rr(ctx, X0, TY - TH / 2, SPAN, TH, 3); ctx.stroke()
  ctx.setLineDash([6, 5])
  ctx.strokeStyle = 'rgba(160,150,130,0.55)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(X0 + 4, TY - TH / 2 + 3); ctx.lineTo(X0 + SPAN - 4, TY - TH / 2 + 3)
  ctx.stroke()
  ctx.setLineDash([])
  // 原始 50 Hz 点迹（每 0.02 s 一点；每 5 点 1 个计数点）
  const rawN = Math.round((N_INT * T_COUNT) / 0.02)
  for (let i = 0; i <= rawN; i += 1) {
    const tt = i * 0.02
    const xx = 0.5 * trial.a * tt * tt * 100 // cm
    const counting = i % 5 === 0
    ctx.beginPath()
    ctx.arc(pxCm(xx), TY, counting ? 3.4 : 1.4, 0, Math.PI * 2)
    ctx.fillStyle = counting ? '#1B2025' : 'rgba(58,63,69,0.6)'
    ctx.fill()
  }
  // 字母（计数点）
  if (letters) {
    for (let k = 0; k <= N_INT; k += 1) {
      txt(ctx, POINT_NAMES[k], pxCm(cum[k]), TY - TH / 2 - 24, { color: '#FFE082', fs: 13.8, weight: 900, align: 'center' })
    }
  }
  // 段长读数（cm，两位小数）：段够宽写在纸带内，段太窄写在纸带上方
  for (let i = 0; i < N_INT; i += 1) {
    const a = pxCm(cum[i])
    const b = pxCm(cum[i + 1])
    const label = (trial.seg[i] * 100).toFixed(2)
    const fw = b - a
    const estW = label.length * 6.4
    if (estW + 6 <= fw) {
      txt(ctx, label, (a + b) / 2, TY, { color: '#1B2025', fs: 11.4, weight: 800, align: 'center', font: MONO })
    } else {
      txt(ctx, label, (a + b) / 2, TY - TH / 2 - 8.5, { color: '#FFE082', fs: 9.6, weight: 800, align: 'center', font: MONO })
    }
  }
  // 刻度尺
  if (ruler) {
    const RY = TY + TH / 2 + 8
    const RH = 30
    const rg = ctx.createLinearGradient(0, RY, 0, RY + RH)
    rg.addColorStop(0, '#F2F5F7')
    rg.addColorStop(1, '#C7D0D8')
    ctx.fillStyle = rg
    rr(ctx, X0, RY, SPAN, RH, 2.5); ctx.fill()
    ctx.strokeStyle = 'rgba(30,38,46,0.55)'
    ctx.lineWidth = 1
    rr(ctx, X0, RY, SPAN, RH, 2.5); ctx.stroke()
    ctx.strokeStyle = '#37474F'
    const cmMax = Math.floor(totalCm + 1e-9)
    for (let c = 0; c <= cmMax + 0.5; c += 0.5) {
      if (c > totalCm) break
      const x = pxCm(c)
      const major = Math.abs(c - Math.round(c)) < 1e-6
      ctx.beginPath()
      ctx.moveTo(x, RY)
      ctx.lineTo(x, RY + (major ? 11 : 6))
      ctx.lineWidth = major ? 1.2 : 0.8
      ctx.stroke()
      if (major) {
        const edge = c <= 0 ? 'left' : 'center'
        txt(ctx, String(Math.round(c)), c <= 0 ? x + 3 : x, RY + 21, { color: '#263238', fs: 9.6, weight: 700, align: edge, font: MONO })
      }
    }
    txt(ctx, 'cm', X0 + SPAN - 4, RY + RH - 5, { color: '#37474F', fs: 9, weight: 800, align: 'right' })
  }
  // 括线：前三段 / 后三段
  const yy = TY - TH / 2 - 46
  const brs = [
    { k1: 0, k2: 3, label: `前三段 s₁+s₂+s₃ = ${(trial.front * 100).toFixed(2)} cm`, color: '#1E88E5' },
    { k1: 3, k2: 6, label: `后三段 s₄+s₅+s₆ = ${(trial.back * 100).toFixed(2)} cm`, color: '#EF6C00' },
  ]
  brs.forEach((br) => {
    const a = pxCm(cum[br.k1])
    const b = pxCm(cum[br.k2])
    ctx.save()
    ctx.strokeStyle = br.color
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(a, yy + 8); ctx.lineTo(a, yy); ctx.lineTo(b, yy); ctx.lineTo(b, yy + 8)
    ctx.stroke()
    ctx.restore()
    ctx.save()
    ctx.font = `800 12px ${FONT}`
    const tw = ctx.measureText(br.label).width + 16
    rr(ctx, (a + b) / 2 - tw / 2, yy - 24, tw, 20, 10)
    ctx.fillStyle = br.color
    ctx.fill()
    ctx.restore()
    txt(ctx, br.label, (a + b) / 2, yy - 13.8, { color: '#fff', fs: 11.4, weight: 800, align: 'center' })
  })
  // 三行公式卡
  const segTxt = trial.seg.map((s) => (s * 100).toFixed(2)).join(', ')
  const lines = [
    `s₁…s₆ = ${segTxt} cm（每 5 点取 1 计数点，T = ${T_COUNT} s）`,
    `后三段和 − 前三段和 = ${(trial.back * 100).toFixed(2)} − ${(trial.front * 100).toFixed(2)} = ${((trial.back - trial.front) * 100).toFixed(2)} cm，9T² = ${(9 * T_COUNT * T_COUNT).toFixed(2)} s²`,
    `a = [(s₄+s₅+s₆) − (s₁+s₂+s₃)] / (9T²) = ${trial.aTape.toFixed(3)} m/s²`,
  ]
  lines.forEach((ln, i) => {
    const yy2 = 44 + i * 38
    const bx = -340
    const bw = 680
    ctx.save()
    ctx.font = `800 14px ${MONO}`
    const tw = ctx.measureText(ln).width
    ctx.restore()
    const fs = Math.min(14, (14 * (bw - 28)) / Math.max(1, tw))
    rr(ctx, bx, yy2 - 14, bw, 28, 8)
    ctx.fillStyle = i === 2 ? 'rgba(232,245,233,0.96)' : 'rgba(255,255,255,0.95)'
    ctx.fill()
    ctx.strokeStyle = i === 2 ? '#66BB6A' : '#DDE5ED'
    ctx.lineWidth = 1.3
    ctx.stroke()
    txt(ctx, ln, 0, yy2 + 0.5, { color: i === 2 ? '#1B5E20' : '#37474F', fs, weight: 800, align: 'center', font: MONO })
  })
}

/** 纸带特写顶部小标题 */
export function drawNTapeTitle(ctx, text) {
  txt(ctx, text, 0, -184, { color: '#E3EAEF', fs: 10.8, weight: 800, align: 'center' })
}