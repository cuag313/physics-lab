/**
 * pulleyRig.js — 「测量滑轮组机械效率」共享写实画法（Tab1 演示 / Tab2 自己动手 同一套器材）
 *
 * 1:1 实物折算：PPC = 6 px/cm（1 cm = 6 px）
 *   · 滑轮：半径 18 px → Ø 6.0 cm（实验室常见 5–6 cm 滑轮）；一定一动同轴上下对齐
 *   · 钩码：每个 50 g → 0.5 N，Ø 2.0 cm × 高 2.0 cm（12 × 12 px），最多 6 个
 *   · 弹簧测力计：条形盒 0–5 N、分度 0.2 N，长 104 px（≈17.3 cm，含挂环）、盒宽 22 px（≈3.7 cm）
 *   · 刻度尺：0–30 cm（180 px）× 宽 3 cm（18 px），挂在横梁钳口上：0 刻度在下（y = 110），30 cm 在上（y = −70）
 *   · 铁架台：底座 18 cm 宽（108 px）、立杆高 ≈ 35 cm、横梁长 ≈ 49 cm
 * 绳段数 n（与动滑轮相连、承担动滑轮和重物的绳子根数）：
 *   n = 3：固定端系在动滑轮上端挂钩 → 向上绕过定滑轮 → 向下绕过动滑轮 → 自由端向上拉（测力计在动滑轮上方）
 *   n = 2：固定端系在定滑轮框架下钩 → 向下绕过动滑轮 → 向上绕过定滑轮 → 自由端向下拉（测力计在定滑轮下方）
 * 一处改、两处（Tab1 计数/演示、Tab2 实验台）同步生效。
 */
import { MONO, rr, txt, card, tagC } from './densityRig.js'
import { HOOK_N, fmtN, fmtCm, fmtJ, fmtPct } from './pulleyModel.js'

export const PULLEY_PPC = 6.0
export const PULLEY_FX = -52
export const PULLEY_R = 18
export const PULLEY_FY = -112
export const PULLEY_MY0 = -4
export const PULLEY_BEAM_Y = -150
export const PULLEY_ROD_X = -238
export const PULLEY_BENCH_Y = 214
export const PULLEY_RULER_X = 26
export const PULLEY_RULER_TOP = -70 // 30 cm
export const PULLEY_RULER_BOT = 110 // 0 cm
export const PULLEY_HOOK_W = 12
export const PULLEY_HOOK_H = 12
export const PULLEY_HOOK_GAP = 1.5
export const PULLEY_DYN_LEN = 104
export const PULLEY_DYN_W = 22
export const PULLEY_SX3 = PULLEY_FX + PULLEY_R + 13 // n=3 自由端（测力计）x = −21
export const PULLEY_BY3_0 = -36 // n=3 测力计下端挂环（绳端）初始 y
export const PULLEY_YHOOK2_0 = -68 // n=2 测力计上端挂环（绳端）初始 y
export const PULLEY_LIFT_PX = 30 // 提升 h = 5 cm → 30 px
export const PULLEY_CARD_X = 50
export const PULLEY_CARD_W = 296
export const PULLEY_GHOST = {
  stand: { x: -300, y: -166, w: 352, h: 132, txt: '铁架台' },
  fixed: { x: PULLEY_FX - 34, y: PULLEY_FY - 34, w: 68, h: 62, txt: '定滑轮' },
  movable: { x: PULLEY_FX - 34, y: PULLEY_MY0 - 34, w: 68, h: 66, txt: '动滑轮' },
  hooks: { x: -186, y: 182, w: 100, h: 36, txt: '钩码 ×6' },
  scale: { x: 86, y: 106, w: 42, h: 112, txt: '测力计' },
  ruler: { x: 4, y: -82, w: 96, h: 196, txt: '刻度尺' },
}

const C = {
  ink: '#263238',
  sub: '#607D8B',
  steelHi: '#F2F5F7',
  steel: '#C3CED6',
  steelMid: '#8C99A4',
  steelLo: '#65727D',
  steelEdge: '#455A64',
  ropeEdge: '#8A4A12',
  rope: '#F57C00',
  ropeHi: '#FFB74D',
  orange: '#FB8C00',
  orangeDk: '#E65100',
  blue: '#1565C0',
  blueLt: '#1E88E5',
  green: '#2E7D32',
  greenDk: '#1B5E20',
  purple: '#6A1B9A',
  amber: '#FFA000',
  red: '#C62828',
}

/* ================================================================== */
/* 几何：所有 y 由 liftPx（像素，向上为正）推出                          */
/* ================================================================== */
export function pulleyLayout({ n = 3, gh = 2, liftPx = 0 } = {}) {
  const N = Number(n) === 2 ? 2 : 3
  const K = Math.max(1, Math.min(6, Math.round(Number(gh) || 2)))
  const MY = PULLEY_MY0 - liftPx
  const weightsTopY = MY + PULLEY_R + 9 + 3
  const stackH = K * PULLEY_HOOK_H + (K - 1) * PULLEY_HOOK_GAP + 4
  const weightsBottomY = weightsTopY + stackH
  const ropeEndY = N === 3 ? PULLEY_BY3_0 - 3 * liftPx : PULLEY_YHOOK2_0 + 2 * liftPx
  const dynY0 = N === 3 ? ropeEndY - PULLEY_DYN_LEN : ropeEndY
  return {
    n: N, gh: K, MY, weightsTopY, weightsBottomY, ropeEndY, dynY0,
    fixedRot: (N * liftPx) / PULLEY_R,
    movRot: ((N - 1) * liftPx) / PULLEY_R,
  }
}

/** 绳子路径关键点（供绘制与 QA 校验） */
export function pulleyRopePoints({ n = 3, liftPx = 0 } = {}) {
  const FX = PULLEY_FX
  const R = PULLEY_R
  const FY = PULLEY_FY
  const L = pulleyLayout({ n, gh: 2, liftPx })
  const MY = L.MY
  if (L.n === 3) {
    const H3 = [FX, MY - R - 9]
    const d = H3[1] - FY
    const cosT = Math.min(0.98, R / d)
    const sinT = Math.sqrt(1 - cosT * cosT)
    const T3 = [FX + R * sinT, FY + R * cosT]
    const aT = Math.atan2(T3[1] - FY, T3[0] - FX)
    return { n: 3, H: H3, T: T3, aT, L: [FX - R, FY], MX: [FX - R, MY], MR: [FX + R, MY], end: [PULLEY_SX3, L.ropeEndY] }
  }
  const H2 = [FX, FY + R + 9]
  const d = H2[1] - MY
  const cosT = Math.min(0.98, R / d)
  const sinT = Math.sqrt(1 - cosT * cosT)
  const T2 = [FX + R * sinT, MY + R * cosT]
  const aT = Math.atan2(T2[1] - MY, T2[0] - FX)
  return { n: 2, H: H2, T: T2, aT, L: [FX - R, FY], MX: [FX - R, MY], MR: [FX + R, FY], end: [FX + R, L.ropeEndY] }
}

/* ================================================================== */
/* 背景：墙面 + 木台                                                   */
/* ================================================================== */
export function drawPulleyRoom(ctx) {
  const g = ctx.createLinearGradient(0, -240, 0, PULLEY_BENCH_Y)
  g.addColorStop(0, '#D5E3EF')
  g.addColorStop(0.55, '#E6EEF5')
  g.addColorStop(1, '#F0F4F8')
  ctx.fillStyle = g
  ctx.fillRect(-360, -240, 720, 454)
  // 墙面竖直浅纹
  for (let i = 0; i < 6; i += 1) {
    const x = -330 + i * 132
    const lg = ctx.createLinearGradient(x, 0, x + 50, 0)
    lg.addColorStop(0, 'rgba(255,255,255,0)')
    lg.addColorStop(0.5, 'rgba(255,255,255,0.22)')
    lg.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = lg
    ctx.fillRect(x, -240, 50, 454)
  }
  // 木台台面
  const tg = ctx.createLinearGradient(0, PULLEY_BENCH_Y, 0, PULLEY_BENCH_Y + 16)
  tg.addColorStop(0, '#D3A26B')
  tg.addColorStop(0.35, '#C08B52')
  tg.addColorStop(1, '#A8753F')
  ctx.fillStyle = tg
  ctx.fillRect(-360, PULLEY_BENCH_Y, 720, 15)
  ctx.strokeStyle = 'rgba(255,235,205,0.75)'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(-360, PULLEY_BENCH_Y + 0.8)
  ctx.lineTo(360, PULLEY_BENCH_Y + 0.8)
  ctx.stroke()
  // 木台前面
  const fg = ctx.createLinearGradient(0, PULLEY_BENCH_Y + 15, 0, 240)
  fg.addColorStop(0, '#8D5C31')
  fg.addColorStop(1, '#6B431F')
  ctx.fillStyle = fg
  ctx.fillRect(-360, PULLEY_BENCH_Y + 15, 720, 240 - PULLEY_BENCH_Y - 15)
  ctx.strokeStyle = 'rgba(40,22,8,0.35)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(-360, PULLEY_BENCH_Y + 15.5)
  ctx.lineTo(360, PULLEY_BENCH_Y + 15.5)
  ctx.stroke()
}

/* ================================================================== */
/* 铁架台：底座 + 立杆 + 横梁 + 夹块                                    */
/* ================================================================== */
function drawPulleyStand(ctx, { ruler = false, fixed = false } = {}) {
  const rodX = PULLEY_ROD_X
  const by = PULLEY_BEAM_Y
  // 底座上表面（梯形透视）
  ctx.beginPath()
  ctx.moveTo(rodX - 46, 195)
  ctx.lineTo(rodX + 46, 195)
  ctx.lineTo(rodX + 56, 210)
  ctx.lineTo(rodX - 56, 210)
  ctx.closePath()
  const tg = ctx.createLinearGradient(0, 195, 0, 210)
  tg.addColorStop(0, '#77848E')
  tg.addColorStop(1, '#4F5B65')
  ctx.fillStyle = tg
  ctx.fill()
  ctx.strokeStyle = '#2F383F'
  ctx.lineWidth = 1
  ctx.stroke()
  // 底座前面
  const fg = ctx.createLinearGradient(0, 210, 0, 218)
  fg.addColorStop(0, '#414C55')
  fg.addColorStop(1, '#20272D')
  rr(ctx, rodX - 56, 210, 112, 8, 2.5)
  ctx.fillStyle = fg
  ctx.fill()
  ctx.strokeStyle = '#1A2126'
  ctx.lineWidth = 0.9
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(rodX - 42, 196.6)
  ctx.lineTo(rodX + 42, 196.6)
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'
  ctx.lineWidth = 1.4
  ctx.stroke()
  // 立在木台上的投影
  ctx.beginPath()
  ctx.ellipse(rodX, 217, 56, 2.8, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(60,40,20,0.18)'
  ctx.fill()
  // 立杆
  const rg = ctx.createLinearGradient(rodX - 4, 0, rodX + 4, 0)
  rg.addColorStop(0, '#F2F5F7')
  rg.addColorStop(0.35, '#C3CED6')
  rg.addColorStop(0.7, '#8C99A4')
  rg.addColorStop(1, '#65727D')
  rr(ctx, rodX - 4, by - 4, 8, 197 - (by - 4), 2)
  ctx.fillStyle = rg
  ctx.fill()
  ctx.strokeStyle = '#5F6C76'
  ctx.lineWidth = 0.9
  ctx.stroke()
  // 横梁（从立杆向右伸出）
  const x0 = rodX - 14
  const x1 = PULLEY_FX + 96
  const bg = ctx.createLinearGradient(0, by - 5, 0, by + 5)
  bg.addColorStop(0, '#F4F7F9')
  bg.addColorStop(0.35, '#CFD8DE')
  bg.addColorStop(0.75, '#93A0AA')
  bg.addColorStop(1, '#6B7883')
  rr(ctx, x0, by - 5, x1 - x0, 10, 2.5)
  ctx.fillStyle = bg
  ctx.fill()
  ctx.strokeStyle = '#4A5761'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x0 + 5, by - 3.4)
  ctx.lineTo(x1 - 5, by - 3.4)
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  // 立杆与横梁交接的十字夹块 + 紧固旋钮
  const cg = ctx.createLinearGradient(rodX - 12, 0, rodX + 12, 0)
  cg.addColorStop(0, '#7B8893')
  cg.addColorStop(0.45, '#55626D')
  cg.addColorStop(1, '#333D45')
  rr(ctx, rodX - 11, by - 13, 22, 26, 4)
  ctx.fillStyle = cg
  ctx.fill()
  ctx.strokeStyle = '#27313A'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(rodX + 16, by + 1, 4.6, 0, Math.PI * 2)
  ctx.fillStyle = '#263238'
  ctx.fill()
  ctx.strokeStyle = '#B0BEC5'
  ctx.lineWidth = 1
  ctx.stroke()
  // 横梁上挂定滑轮的夹环
  if (fixed) {
    const fg2 = ctx.createLinearGradient(0, by - 8, 0, by + 9)
    fg2.addColorStop(0, '#8B98A3')
    fg2.addColorStop(1, '#4E5B65')
    rr(ctx, PULLEY_FX - 8, by - 8, 16, 17, 3)
    ctx.fillStyle = fg2
    ctx.fill()
    ctx.strokeStyle = '#2B353D'
    ctx.lineWidth = 0.9
    ctx.stroke()
  }
  // 横梁右端夹住刻度尺的钳口
  if (ruler) {
    const rx = PULLEY_RULER_X
    const cg2 = ctx.createLinearGradient(0, by - 9, 0, by + 8)
    cg2.addColorStop(0, '#7B8893')
    cg2.addColorStop(1, '#3E4952')
    rr(ctx, rx - 11, by - 9, 22, 17, 3)
    ctx.fillStyle = cg2
    ctx.fill()
    ctx.strokeStyle = '#27313A'
    ctx.lineWidth = 0.9
    ctx.stroke()
    // 钳爪（两根夹住刻度尺顶端）
    for (const sx of [-11, 6]) {
      const jg = ctx.createLinearGradient(rx + sx, 0, rx + sx + 5, 0)
      jg.addColorStop(0, '#A5B1BA')
      jg.addColorStop(1, '#5E6B76')
      rr(ctx, rx + sx, by + 8, 5, PULLEY_RULER_TOP - by - 6, 2)
      ctx.fillStyle = jg
      ctx.fill()
      ctx.strokeStyle = '#3A454E'
      ctx.lineWidth = 0.8
      ctx.stroke()
    }
    // 钳口螺栓
    ctx.beginPath()
    ctx.arc(rx, by + 2, 3.4, 0, Math.PI * 2)
    ctx.fillStyle = '#263238'
    ctx.fill()
    ctx.strokeStyle = '#B0BEC5'
    ctx.lineWidth = 1
    ctx.stroke()
  }
}

/* ================================================================== */
/* 刻度尺 0–30 cm（0 在下）                                             */
/* ================================================================== */
function drawPulleyRuler(ctx) {
  const x = PULLEY_RULER_X
  const top = PULLEY_RULER_TOP
  const bot = PULLEY_RULER_BOT
  const xL = x - 9
  const w = 18
  // 尺身
  const g = ctx.createLinearGradient(xL, 0, xL + w, 0)
  g.addColorStop(0, '#FBFCF7')
  g.addColorStop(0.5, '#EEF1E6')
  g.addColorStop(1, '#D9DFD0')
  rr(ctx, xL, top, w, bot - top, 2)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#8D9A93'
  ctx.lineWidth = 1
  ctx.stroke()
  // 刻度（每 1 cm 一格 = 6 px，每 5 cm 长刻度并标数）
  for (let i = 0; i <= 30; i += 1) {
    const y = bot - i * PULLEY_PPC
    const long = i % 5 === 0
    ctx.beginPath()
    ctx.moveTo(xL, y)
    ctx.lineTo(xL + (long ? 8.5 : 4.6), y)
    ctx.strokeStyle = '#2B3A44'
    ctx.lineWidth = long ? 1.15 : 0.8
    ctx.stroke()
    if (long) {
      txt(ctx, String(i), xL + 9.6, y, { color: '#1F2D36', fs: 6.4, weight: 800, align: 'left', font: MONO })
    }
  }
  txt(ctx, 'cm', x, bot + 9, { color: '#546E7A', fs: 7.6, weight: 800, align: 'center' })
}

/* ================================================================== */
/* 滑轮（轮 + 轮轴支架 + 上下挂钩）                                      */
/* ================================================================== */
function hookRing(ctx, cx, cy) {
  ctx.beginPath()
  ctx.arc(cx, cy, 2.7, 0, Math.PI * 2)
  ctx.strokeStyle = '#546E7A'
  ctx.lineWidth = 1.6
  ctx.stroke()
}

function drawPulleyWheel(ctx, cx, cy, R, rot) {
  ctx.save()
  // 外圈（绳槽轮胎）
  ctx.beginPath()
  ctx.arc(cx, cy, R, 0, Math.PI * 2)
  ctx.fillStyle = '#3B4650'
  ctx.fill()
  ctx.strokeStyle = '#232C33'
  ctx.lineWidth = 1
  ctx.stroke()
  // 轮盘
  const rIn = R - 3.4
  const g = ctx.createRadialGradient(cx - rIn * 0.35, cy - rIn * 0.4, 1, cx, cy, rIn)
  g.addColorStop(0, '#FFFFFF')
  g.addColorStop(0.45, '#E4EAEE')
  g.addColorStop(0.85, '#B9C4CC')
  g.addColorStop(1, '#96A3AD')
  ctx.beginPath()
  ctx.arc(cx, cy, rIn, 0, Math.PI * 2)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#6E7C87'
  ctx.lineWidth = 0.9
  ctx.stroke()
  // 辐条（随绳转动）
  for (let i = 0; i < 4; i += 1) {
    const a = rot + (i * Math.PI) / 2 + Math.PI / 4
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(a) * 5.2, cy + Math.sin(a) * 5.2)
    ctx.lineTo(cx + Math.cos(a) * (rIn - 3), cy + Math.sin(a) * (rIn - 3))
    ctx.strokeStyle = '#8A98A3'
    ctx.lineWidth = 2
    ctx.lineCap = 'round'
    ctx.stroke()
  }
  // 轮缘标记点（橙色，便于看出转动）
  ctx.beginPath()
  ctx.arc(cx + Math.cos(rot) * (rIn - 4.2), cy + Math.sin(rot) * (rIn - 4.2), 2.1, 0, Math.PI * 2)
  ctx.fillStyle = '#F57C00'
  ctx.fill()
  // 轮毂（金黄轴套）
  const hg = ctx.createRadialGradient(cx - 1.4, cy - 1.6, 0.4, cx, cy, 5.2)
  hg.addColorStop(0, '#FFE082')
  hg.addColorStop(0.55, '#F9A825')
  hg.addColorStop(1, '#B26A00')
  ctx.beginPath()
  ctx.arc(cx, cy, 5.2, 0, Math.PI * 2)
  ctx.fillStyle = hg
  ctx.fill()
  ctx.strokeStyle = '#6D4C00'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(cx, cy, 1.7, 0, Math.PI * 2)
  ctx.fillStyle = '#3E2723'
  ctx.fill()
  ctx.restore()
}

/** 轮轴支架：从 topY 到 bottomY 的竖向夹板（在轮后面），两端挂环 */
function pulleyBracket(ctx, cx, topY, bottomY) {
  const g = ctx.createLinearGradient(cx - 5, 0, cx + 5, 0)
  g.addColorStop(0, '#DCE3E8')
  g.addColorStop(0.4, '#A7B4BE')
  g.addColorStop(1, '#6F7D88')
  rr(ctx, cx - 5, topY, 10, bottomY - topY, 3)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#4A5761'
  ctx.lineWidth = 0.9
  ctx.stroke()
}

function drawFixedPulley(ctx, { connected = false, rot = 0 } = {}) {
  const FX = PULLEY_FX
  const FY = PULLEY_FY
  const R = PULLEY_R
  const topHook = PULLEY_BEAM_Y + 5 // 横梁下沿
  const botHook = FY + R + 9
  // 吊耳到横梁
  ctx.beginPath()
  ctx.moveTo(FX, topHook)
  ctx.lineTo(FX, FY - R - 6)
  ctx.strokeStyle = '#546E7A'
  ctx.lineWidth = 3
  ctx.stroke()
  hookRing(ctx, FX, topHook + 1.5)
  pulleyBracket(ctx, FX, FY - R - 9, botHook)
  drawPulleyWheel(ctx, FX, FY, R, rot)
  // 支架下端挂钩（n=2 的固定端 / 小钩）
  hookRing(ctx, FX, botHook)
  void connected
}

function drawMovablePulley(ctx, { MY, rot = 0 } = {}) {
  const FX = PULLEY_FX
  const FY = MY
  const R = PULLEY_R
  const topHook = MY - R - 9
  const botHook = MY + R + 9
  pulleyBracket(ctx, FX, topHook, botHook)
  drawPulleyWheel(ctx, FX, FY, R, rot)
  hookRing(ctx, FX, topHook)
  hookRing(ctx, FX, botHook)
}

/* ================================================================== */
/* 钩码：一串叠挂（每个 Ø2.0 cm × 高 2.0 cm，50 g）                      */
/* ================================================================== */
function drawHookStack(ctx, cx, yTop, k) {
  let y = yTop
  // 顶端小挂杆
  ctx.beginPath()
  ctx.moveTo(cx, yTop)
  ctx.lineTo(cx, yTop + 3)
  ctx.strokeStyle = '#546E7A'
  ctx.lineWidth = 1.4
  ctx.stroke()
  y += 3
  for (let i = 0; i < k; i += 1) {
    const w = PULLEY_HOOK_W
    const h = PULLEY_HOOK_H
    // 顶部小凸台
    rr(ctx, cx - 2.2, y - 1.6, 4.4, 2.6, 1)
    ctx.fillStyle = '#9AA7B1'
    ctx.fill()
    const g = ctx.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0)
    g.addColorStop(0, '#9AA7B1')
    g.addColorStop(0.28, '#F4F7F9')
    g.addColorStop(0.55, '#D5DDE3')
    g.addColorStop(1, '#7C8A95')
    rr(ctx, cx - w / 2, y, w, h, 1.6)
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = '#55636E'
    ctx.lineWidth = 0.8
    ctx.stroke()
    // 中部槽线
    ctx.beginPath()
    ctx.moveTo(cx - w / 2 + 1.6, y + h * 0.56)
    ctx.lineTo(cx + w / 2 - 1.6, y + h * 0.56)
    ctx.strokeStyle = 'rgba(60,75,88,0.32)'
    ctx.lineWidth = 0.8
    ctx.stroke()
    // 顶端高光
    ctx.beginPath()
    ctx.moveTo(cx - w / 2 + 2, y + 1.6)
    ctx.lineTo(cx + w / 2 - 2, y + 1.6)
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'
    ctx.lineWidth = 0.9
    ctx.stroke()
    y += h + PULLEY_HOOK_GAP
  }
  // 末端小钩
  ctx.beginPath()
  ctx.arc(cx, y - PULLEY_HOOK_GAP + 1.2, 2.2, 0, Math.PI * 2)
  ctx.strokeStyle = '#546E7A'
  ctx.lineWidth = 1.3
  ctx.stroke()
}

/* ================================================================== */
/* 弹簧测力计（条形盒 0–5 N，分度 0.2 N；y0 = 上端挂环顶点，总长 104 px）  */
/* ================================================================== */
function drawDynamometer(ctx, cx, y0, F) {
  const L = PULLEY_DYN_LEN
  const half = PULLEY_DYN_W / 2
  ctx.save()
  // 上挂环
  ctx.beginPath()
  ctx.arc(cx, y0 + 4.2, 3.2, 0, Math.PI * 2)
  ctx.strokeStyle = '#37474F'
  ctx.lineWidth = 1.8
  ctx.stroke()
  // 下挂环
  ctx.beginPath()
  ctx.arc(cx, y0 + L - 4.2, 3.4, 0, Math.PI * 2)
  ctx.strokeStyle = '#37474F'
  ctx.lineWidth = 1.8
  ctx.stroke()
  // 外壳
  const bg = ctx.createLinearGradient(cx - half, 0, cx + half, 0)
  bg.addColorStop(0, '#43A047')
  bg.addColorStop(0.22, '#81C784')
  bg.addColorStop(0.6, '#4CAF50')
  bg.addColorStop(1, '#1B5E20')
  rr(ctx, cx - half, y0 + 8, half * 2, L - 16, 4.4)
  ctx.fillStyle = bg
  ctx.fill()
  ctx.strokeStyle = '#1B5E20'
  ctx.lineWidth = 1.1
  ctx.stroke()
  // 刻度窗
  const wx = cx - half + 2.6
  const ww = half * 2 - 5.2
  const wy = y0 + 14.5
  const wh = L - 30
  rr(ctx, wx, wy, ww, wh, 2.2)
  ctx.fillStyle = '#F8FBF3'
  ctx.fill()
  ctx.strokeStyle = '#2E7D32'
  ctx.lineWidth = 0.8
  ctx.stroke()
  // 刻度：0 N 在窗底，5 N 在窗顶（分度 0.2 N → 25 小格）
  const yOf = (f) => wy + wh - 2 - (f / 5) * (wh - 4)
  for (let i = 0; i <= 25; i += 1) {
    const f = i * 0.2
    const y = yOf(f)
    const whole = i % 5 === 0
    ctx.beginPath()
    ctx.moveTo(wx, y)
    ctx.lineTo(wx + (whole ? 6.2 : 3.4), y)
    ctx.strokeStyle = whole ? '#1F2D36' : '#5B6B74'
    ctx.lineWidth = whole ? 1.1 : 0.7
    ctx.stroke()
    if (whole) {
      txt(ctx, String(i / 5), wx + ww - 1.6, y, { color: '#1F2D36', fs: 6.6, weight: 800, align: 'right', font: MONO })
    }
  }
  // 红色指针
  const yp = yOf(Math.max(0, Math.min(5, F)))
  ctx.beginPath()
  ctx.rect(wx + 0.5, yp - 0.9, ww - 1, 1.9)
  ctx.fillStyle = '#D32F2F'
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(wx + 1, yp - 3.2)
  ctx.lineTo(wx + 6.2, yp)
  ctx.lineTo(wx + 1, yp + 3.2)
  ctx.closePath()
  ctx.fillStyle = '#D32F2F'
  ctx.fill()
  // 顶部小标牌 "N"
  txt(ctx, 'N', cx + 0.2, y0 + 11.4, { color: '#E8F5E9', fs: 6.6, weight: 800, align: 'center', font: MONO })
  ctx.restore()
}

/* ================================================================== */
/* 绳子路径                                                            */
/* ================================================================== */
function ropePath(ctx, n, liftPx) {
  const FX = PULLEY_FX
  const R = PULLEY_R
  const pts = pulleyRopePoints({ n, liftPx })
  const MY = PULLEY_MY0 - liftPx
  ctx.beginPath()
  if (pts.n === 3) {
    ctx.moveTo(pts.H[0], pts.H[1])
    ctx.lineTo(pts.T[0], pts.T[1])
    ctx.arc(FX, PULLEY_FY, R, pts.aT, Math.PI, true)
    ctx.lineTo(FX - R, MY)
    ctx.arc(FX, MY, R, Math.PI, 0, true)
    ctx.lineTo(pts.end[0], pts.end[1])
  } else {
    ctx.moveTo(pts.H[0], pts.H[1])
    ctx.lineTo(pts.T[0], pts.T[1])
    ctx.arc(FX, MY, R, pts.aT, Math.PI, false)
    ctx.lineTo(FX - R, PULLEY_FY)
    ctx.arc(FX, PULLEY_FY, R, Math.PI, Math.PI * 2, false)
    ctx.lineTo(pts.end[0], pts.end[1])
  }
}

function drawRope(ctx, n, liftPx) {
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ropePath(ctx, n, liftPx)
  ctx.strokeStyle = C.ropeEdge
  ctx.lineWidth = 3.6
  ctx.stroke()
  ropePath(ctx, n, liftPx)
  ctx.strokeStyle = C.rope
  ctx.lineWidth = 2.1
  ctx.stroke()
  ropePath(ctx, n, liftPx)
  ctx.strokeStyle = C.ropeHi
  ctx.lineWidth = 0.8
  ctx.stroke()
  ctx.restore()
}

/* ================================================================== */
/* 承重绳高亮 + 编号（Tab1 第①步 / 误区 A）                             */
/* ================================================================== */
function drawCountHighlight(ctx, n, liftPx, k, showFreeX) {
  const FX = PULLEY_FX
  const R = PULLEY_R
  const pts = pulleyRopePoints({ n, liftPx })
  const MY = PULLEY_MY0 - liftPx
  if (k < 1) return
  const segs = []
  let chips = []
  if (n === 3) {
    const H = pts.H
    const T = pts.T
    segs.push(() => { ctx.beginPath(); ctx.moveTo(H[0], H[1]); ctx.lineTo(T[0], T[1]) })
    chips.push([H[0] + (T[0] - H[0]) * 0.45, H[1] + (T[1] - H[1]) * 0.45])
    segs.push(() => { ctx.beginPath(); ctx.moveTo(FX - R, PULLEY_FY); ctx.lineTo(FX - R, MY) })
    chips.push([FX - R, (PULLEY_FY + MY) / 2])
    segs.push(() => { ctx.beginPath(); ctx.moveTo(FX + R, MY); ctx.lineTo(pts.end[0], pts.end[1]) })
    chips.push([(FX + R + pts.end[0]) / 2, (MY + pts.end[1]) / 2 - 2])
  } else {
    const H = pts.H
    const T = pts.T
    segs.push(() => { ctx.beginPath(); ctx.moveTo(H[0], H[1]); ctx.lineTo(T[0], T[1]) })
    chips.push([H[0] + (T[0] - H[0]) * 0.44, H[1] + (T[1] - H[1]) * 0.44])
    segs.push(() => { ctx.beginPath(); ctx.moveTo(FX - R, PULLEY_FY); ctx.lineTo(FX - R, MY) })
    chips.push([FX - R, (PULLEY_FY + MY) / 2])
  }
  const m = Math.min(k, segs.length)
  ctx.save()
  ctx.lineCap = 'round'
  for (let i = 0; i < m; i += 1) {
    segs[i]()
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'
    ctx.lineWidth = 7.4
    ctx.stroke()
  }
  for (let i = 0; i < m; i += 1) {
    segs[i]()
    ctx.strokeStyle = 'rgba(251,140,0,0.62)'
    ctx.lineWidth = 6.2
    ctx.stroke()
  }
  ctx.restore()
  // 编号圆片
  for (let i = 0; i < m; i += 1) {
    const [cx, cy] = chips[i]
    ctx.beginPath()
    ctx.arc(cx, cy, 8.6, 0, Math.PI * 2)
    ctx.fillStyle = C.orange
    ctx.fill()
    ctx.strokeStyle = '#FFFFFF'
    ctx.lineWidth = 1.5
    ctx.stroke()
    txt(ctx, String(i + 1), cx, cy + 0.4, { color: '#FFFFFF', fs: 10.4, weight: 800, align: 'center', font: MONO })
  }
  // 自由端不算（n=2）：灰色 ✗ 圆片
  if (showFreeX && n === 2) {
    const fx = FX + R
    const fy = (PULLEY_FY + pts.end[1]) / 2
    ctx.beginPath()
    ctx.arc(fx, fy, 8, 0, Math.PI * 2)
    ctx.fillStyle = '#90A4AE'
    ctx.fill()
    ctx.strokeStyle = '#FFFFFF'
    ctx.lineWidth = 1.4
    ctx.stroke()
    txt(ctx, '✗', fx, fy + 0.2, { color: '#FFFFFF', fs: 9.6, weight: 800, align: 'center' })
  }
}

/* ================================================================== */
/* 受力标注 + 初末位置标尺线（liftMarks）                                */
/* ================================================================== */
function arrowDown(ctx, x, y0, y1, color) {
  ctx.save()
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(x, y0)
  ctx.lineTo(x, y1 - 5)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x, y1)
  ctx.lineTo(x - 4.2, y1 - 7)
  ctx.lineTo(x + 4.2, y1 - 7)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}
/** 向上箭头：y0 为尾端（下），y1 为箭尖（上，y1 < y0） */
function arrowUp(ctx, x, y0, y1, color) {
  ctx.save()
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(x, y0)
  ctx.lineTo(x, y1 + 5)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x, y1)
  ctx.lineTo(x - 4.2, y1 + 7)
  ctx.lineTo(x + 4.2, y1 + 7)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawAnnot(ctx, st, L, liftPx, marks = false) {
  const FX = PULLEY_FX
  const R = PULLEY_R
  // G：钩码下方橙色向下箭头 + 标签（同时显示 h 括线时标签下移，避免与「h = …」胶囊重叠）
  const gCol = '#E65100'
  arrowDown(ctx, FX, L.weightsBottomY + 5, L.weightsBottomY + 27, gCol)
  tagC(ctx, FX - 54, L.weightsBottomY + (marks ? 41 : 17), `G = ${fmtN(st.G)}`, { bg: 'rgba(255,243,224,0.97)', stroke: '#FFB74D', color: '#BF360C', fs: 9.6, h: 19, weight: 800 })
  // G动：动滑轮下方（左侧）紫色箭头 + 标签
  const mvCol = '#6A1B9A'
  arrowDown(ctx, FX - R - 12, L.MY - 4, L.MY + 20, mvCol)
  tagC(ctx, FX - 56, L.MY + 28, `G动 = ${fmtN(st.gm)}`, { bg: 'rgba(243,229,245,0.97)', stroke: '#CE93D8', color: '#4A148C', fs: 9.6, h: 19, weight: 800 })
  // F：自由端拉力（n=3 向上，n=2 向下）
  const fCol = '#1565C0'
  if (L.n === 3) {
    const topY = L.dynY0
    const base = topY - 2
    const tip = base - 20
    if (tip > -168) arrowUp(ctx, PULLEY_SX3, base, tip, fCol)
    const py = Math.max(tip - 8, topY + 44)
    tagC(ctx, PULLEY_SX3 - 48, py, `F = ${fmtN(st.F)}`, { bg: 'rgba(227,242,253,0.97)', stroke: '#90CAF9', color: '#0D47A1', fs: 9.6, h: 19, weight: 800 })
  } else {
    const y0 = L.dynY0 + PULLEY_DYN_LEN + 5
    arrowDown(ctx, FX + R, y0, y0 + 22, fCol)
    tagC(ctx, FX - 48, y0 + 12, `F = ${fmtN(st.F)}`, { bg: 'rgba(227,242,253,0.97)', stroke: '#90CAF9', color: '#0D47A1', fs: 9.6, h: 19, weight: 800 })
  }
  void liftPx
}

function drawBracket(ctx, x, y0, y1, color, label, side = 'left') {
  ctx.save()
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(x, y0)
  ctx.lineTo(x, y1)
  ctx.stroke()
  // 端帽
  ctx.beginPath()
  ctx.moveTo(x - 5, y0)
  ctx.lineTo(x + 5, y0)
  ctx.moveTo(x - 5, y1)
  ctx.lineTo(x + 5, y1)
  ctx.stroke()
  // 箭头（向内）
  const up = y1 < y0 ? 1 : -1
  ctx.beginPath()
  ctx.moveTo(x, y0)
  ctx.lineTo(x - 3.8, y0 + up * 6.4)
  ctx.lineTo(x + 3.8, y0 + up * 6.4)
  ctx.closePath()
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(x, y1)
  ctx.lineTo(x - 3.8, y1 - up * 6.4)
  ctx.lineTo(x + 3.8, y1 - up * 6.4)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
  const mid = (y0 + y1) / 2
  tagC(ctx, side === 'left' ? x - 44 : x + 44, mid, label, { bg: 'rgba(255,255,255,0.97)', stroke: color, color, fs: 9.4, h: 19, weight: 800 })
}

function drawLiftMarks(ctx, st, L, liftPx) {
  if (!(liftPx > 0.5)) return
  const FX = PULLEY_FX
  const hPx = liftPx
  const sPx = L.n * liftPx
  // 钩码底端：初 / 末 两条虚线引到刻度尺；h 括线在左侧
  const yB0 = pulleyLayout({ n: L.n, gh: L.gh, liftPx: 0 }).weightsBottomY
  const yB1 = L.weightsBottomY
  ctx.save()
  ctx.setLineDash([4, 3])
  ctx.lineWidth = 1.1
  ctx.strokeStyle = 'rgba(230,81,0,0.7)'
  ctx.beginPath()
  ctx.moveTo(FX - 7, yB0)
  ctx.lineTo(PULLEY_RULER_X - 12, yB0)
  ctx.moveTo(FX - 7, yB1)
  ctx.lineTo(PULLEY_RULER_X - 12, yB1)
  ctx.stroke()
  // 绳端（测力计与绳相连的挂环）：初 / 末
  const yE0 = L.n === 3 ? PULLEY_BY3_0 : PULLEY_YHOOK2_0
  const yE1 = L.ropeEndY
  const xE = L.n === 3 ? PULLEY_SX3 : FX + PULLEY_R
  ctx.strokeStyle = 'rgba(21,101,192,0.7)'
  ctx.beginPath()
  ctx.moveTo(xE + 5, yE0)
  ctx.lineTo(PULLEY_RULER_X - 12, yE0)
  ctx.moveTo(xE + 5, yE1)
  ctx.lineTo(PULLEY_RULER_X - 12, yE1)
  ctx.stroke()
  ctx.restore()
  drawBracket(ctx, -102, yB0, yB1, '#E65100', `h = ${fmtCm(st.hCm)}`)
  drawBracket(ctx, -102, yE0, yE1, '#1565C0', `s = ${fmtCm(st.sCm)}`)
  void hPx
  void sPx
}

/* ================================================================== */
/* 主场景：按状态绘制全部器材                                           */
/* ================================================================== */
/**
 * @param {object} s { n, gh, gm, liftPx, parts:{stand,fixed,movable,hooks,scale,ruler}, weigh:gh|null, F }
 * @param {object} o { hl:{k, freeX}|null, annot:boolean, liftMarks:boolean }
 */
export function drawPulleyScene(ctx, s, o = {}) {
  const parts = s.parts || { stand: true, fixed: true, movable: true, hooks: true, scale: true, ruler: true }
  const st = { G: s.gh * HOOK_N, gm: s.gm, F: s.F, hCm: 5, sCm: 5 * s.n }
  if (s.weigh != null) {
    /* 测物重 G：只摆铁架台 + 弹簧测力计（挂横梁左侧）+ 钩码 */
    if (parts.stand) drawPulleyStand(ctx, { ruler: false, fixed: false })
    const k = s.weigh
    const cx = -128
    const y0 = PULLEY_BEAM_Y + 5
    hookRing(ctx, cx, y0 + 2)
    drawDynamometer(ctx, cx, y0, k * HOOK_N)
    drawHookStack(ctx, cx, y0 + PULLEY_DYN_LEN + 1, k)
    return
  }
  if (parts.stand) drawPulleyStand(ctx, { ruler: !!parts.ruler, fixed: !!parts.fixed })
  if (parts.ruler) drawPulleyRuler(ctx)
  const L = pulleyLayout({ n: s.n, gh: s.gh, liftPx: s.liftPx || 0 })
  // 钩码与动滑轮（在绳子后面）
  if (parts.fixed) drawFixedPulley(ctx, { rot: L.fixedRot })
  if (parts.hooks && parts.movable) drawHookStack(ctx, PULLEY_FX, L.weightsTopY, L.gh)
  if (parts.movable) drawMovablePulley(ctx, { MY: L.MY, rot: L.movRot })
  // 绳子（定滑轮 + 动滑轮装好后即有绳；钩码 / 测力计可以后装）
  if (parts.fixed && parts.movable) {
    drawRope(ctx, L.n, s.liftPx || 0)
    if (o.hl && o.hl.k > 0) drawCountHighlight(ctx, L.n, s.liftPx || 0, o.hl.k, !!o.hl.freeX)
  }
  // 弹簧测力计
  if (parts.scale && parts.fixed && parts.movable) {
    const dynX = L.n === 3 ? PULLEY_SX3 : PULLEY_FX + PULLEY_R
    drawDynamometer(ctx, dynX, L.dynY0, s.F)
  }
  if (o.annot) drawAnnot(ctx, st, L, s.liftPx || 0, !!o.liftMarks)
  if (o.liftMarks) drawLiftMarks(ctx, st, L, s.liftPx || 0)
}

/** 装配阶段放在木台上的待装零件（还没装上的器材） */
export function drawBenchedParts(ctx, parts) {
  // 钩码：6 个立着排在木台左侧
  if (!parts.hooks) {
    for (let i = 0; i < 6; i += 1) {
      const cx = -170 + i * 15.4
      const g = ctx.createLinearGradient(cx - 6, 0, cx + 6, 0)
      g.addColorStop(0, '#8E9BA6')
      g.addColorStop(0.3, '#F4F7F9')
      g.addColorStop(0.6, '#D0D9E0')
      g.addColorStop(1, '#7A8893')
      rr(ctx, cx - 6, PULLEY_BENCH_Y - 14, 12, 13, 1.6)
      ctx.fillStyle = g
      ctx.fill()
      ctx.strokeStyle = '#55636E'
      ctx.lineWidth = 0.8
      ctx.stroke()
    }
  }
  // 弹簧测力计：立在木台右侧
  if (!parts.scale) {
    drawDynamometer(ctx, 107, PULLEY_BENCH_Y - 102, 0)
  }
  // 动滑轮：先放在木台上（小轮 + 支架）
  if (!parts.movable) {
    const mx = -30
    const my = PULLEY_BENCH_Y - 22
    pulleyBracket(ctx, mx, my - 24, my + 24)
    drawPulleyWheel(ctx, mx, my, PULLEY_R, 0)
    hookRing(ctx, mx, my - 24)
    hookRing(ctx, mx, my + 24)
  }
}

/* ================================================================== */
/* Tab2 画布内读数卡（右侧一列）+ 状态条                                */
/* ================================================================== */
/** view = { G, gm, gh, showF, F, pulling, showH, hCm, sCm, showEta, WUseful, WTotal, eta, n } */
export function drawPulleyCards(ctx, view) {
  const X = PULLEY_CARD_X
  const W = PULLEY_CARD_W
  const valColor = '#263238'
  const hid = '#90A4AE'
  const mk = (y, h, label, val, sub, tint) => {
    card(ctx, X, y, W, h, tint ? { fill: tint.fill, stroke: tint.stroke } : {})
    txt(ctx, label, X + 14, y + 15.5, { color: '#546E7A', fs: 9.8, weight: 700 })
    txt(ctx, val, X + W - 14, y + 24, { color: val === '—' ? hid : valColor, fs: 19, weight: 800, align: 'right', font: MONO })
    txt(ctx, sub, X + 14, y + 35.5, { color: '#78909C', fs: 8.4, weight: 600 })
  }
  // ① 物重 G
  mk(-224, 46, '物重 G', fmtN(view.G), `${view.gh} 个钩码 × 0.5 N`)
  // ② 拉力 F
  const subF = view.showF ? (view.pulling ? '竖直匀速拉动中读数' : '弹簧测力计示数') : '竖直匀速拉动后读数'
  mk(-172, 46, '拉力 F', view.showF ? fmtN(view.F) : '—', subF)
  // ③ 钩码上升 h（绳端 s）
  const subH = view.showH ? `绳端移动 s = n·h = ${fmtCm(view.sCm)}` : `绳端移动 s = n·h（n = ${view.n}）`
  mk(-120, 46, '钩码上升 h', view.showH ? fmtCm(view.hCm) : '—', subH)
  // ④ W有 / W总 / η
  const etaC = view.showEta
  card(ctx, X, -68, W, 88, etaC ? { fill: '#F3FAF4', stroke: '#A5D6A7', lw: 1.4 } : {})
  const l1 = view.showEta ? `W有 = Gh = ${fmtN(view.G)} × ${(view.hCm / 100).toFixed(2)} m = ${fmtJ(view.WUseful)}` : 'W有 = Gh = ——'
  const l2 = view.showEta ? `W总 = Fs = ${fmtN(view.F)} × ${(view.sCm / 100).toFixed(2)} m = ${fmtJ(view.WTotal)}` : 'W总 = Fs = ——'
  txt(ctx, l1, X + 14, -52, { color: etaC ? '#37474F' : hid, fs: 10, weight: 700 })
  txt(ctx, l2, X + 14, -34, { color: etaC ? '#37474F' : hid, fs: 10, weight: 700 })
  ctx.save()
  ctx.setLineDash([3, 3])
  ctx.strokeStyle = '#CFD8DC'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(X + 14, -22)
  ctx.lineTo(X + W - 14, -22)
  ctx.stroke()
  ctx.restore()
  txt(ctx, 'η = W有 / W总', X + 14, -7, { color: etaC ? '#1B5E20' : hid, fs: 10, weight: 800 })
  txt(ctx, etaC ? fmtPct(view.eta) : '—', X + W - 14, -5, { color: etaC ? '#2E7D32' : hid, fs: 23, weight: 800, align: 'right', font: MONO })
}

export function drawPulleyStatus(ctx, msg, tone = 'info') {
  const X = PULLEY_CARD_X
  const W = PULLEY_CARD_W
  const y = 28
  const h = 30
  const map = {
    info: { bg: '#FFF8E1', stroke: '#FFD54F', color: '#795548' },
    good: { bg: '#E8F5E9', stroke: '#A5D6A7', color: '#1B5E20' },
    warn: { bg: '#FFF3E0', stroke: '#FFB74D', color: '#BF360C' },
    calc: { bg: '#E3F2FD', stroke: '#90CAF9', color: '#0D47A1' },
  }
  const t = map[tone] || map.info
  rr(ctx, X, y, W, h, 9)
  ctx.fillStyle = t.bg
  ctx.fill()
  ctx.strokeStyle = t.stroke
  ctx.lineWidth = 1.2
  ctx.stroke()
  // 最多两行，单行居中
  txt(ctx, msg, X + W / 2, y + h / 2 + 0.4, { color: t.color, fs: 9.6, weight: 800, align: 'center' })
}

export function drawPulleyFoot(ctx) {
  txt(ctx, '钩码 50 g = 0.5 N/个 · 测力计 0–5 N，分度 0.2 N · g 取 10 N/kg', PULLEY_CARD_X + PULLEY_CARD_W / 2, 76, { color: '#78909C', fs: 8, weight: 600, align: 'center' })
}

/** 画布内红色调的小提示（状态条下方第二行，用于「已记录 2 组」等） */
export function drawSmallNote(ctx, text, y = 80, color = '#546E7A') {
  txt(ctx, text, PULLEY_CARD_X + PULLEY_CARD_W / 2, y, { color, fs: 8.6, weight: 700, align: 'center' })
}

export { C as PULLEY_COLORS }