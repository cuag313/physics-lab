/**
 * liquidPressureRig.js — 「探究液体内部压强（U形管压强计）」共享写实画法（Tab1 与 Tab2 共用）
 *
 * 比例：PPC = 9 px/cm（场景内统一），全部器材按 mm 折算：
 *   烧杯 500 mL：Ø85 mm × 高 110 mm → 76.5 × 99 px（内壁半宽 36.75，杯底壁厚 2.6 px）
 *   液深 8.5 cm → 液面 y = TABLE_Y − 8.5×9 = 133.5（500 mL 刻度线 9.47 cm 在液面之上 ✓）
 *   金属盒探头：Ø34 mm × 厚 10 mm → Ø30.6 × 9 px（端面红色橡皮膜微鼓）
 *   刻度尺（直尺）：宽 14 mm → 12.6 px，0 刻度在桌面 TABLE_Y，1 cm 一格（放在烧杯左侧，不插进液体）
 *   微小压强计（JY/T 0415-2010 规格）：刻度板 39×365 mm → 35.1×328.5 px；U 形管长 370 mm、两管中心距 21 mm → 9.45 px 半距
 *     管外径 6 mm → 5.4 px、内径 4 mm → 3.6 px；弯管外半径 12.15 px；刻度总长 300 mm → 135 px（±15 cm），0 刻度在刻度板正中
 *     最小刻度 5 mm → 4.5 px；刻度板下接支杆与底座
 *   坐标系：设计画布 720×480，原点居中；x ∈ [−360, 360]，y ∈ [−240, 240]
 *   物理：左管经软管连探头（密闭），受压下降 Δh/2；右管开口通大气，上升 Δh/2；h = 0 时两管相平（ZERO_Y）
 */
import { rr, txt, card, tagC } from './densityRig.js'
import { liquidOf, manometerDiffCm, formatCm, LIQUID_LEVEL_CM, DEPTH_MAX_CM } from './liquidPressureModel.js'

export const PPC = 9 // px / cm
export const TABLE_Y = 210 // 桌面
export const BEAKER_X = -165 // 烧杯中心
export const BEAKER_R = 38.25 // 烧杯外半径（Ø8.5 cm）
export const BEAKER_RIN = 36.75 // 烧杯内半径
export const BEAKER_H = 99 // 烧杯高 11 cm
export const BEAKER_TOP = TABLE_Y - BEAKER_H // 111
export const WATER_Y = TABLE_Y - LIQUID_LEVEL_CM * PPC // 133.5 液面

export const MANO_X = 150 // 刻度板中心
export const BOARD_W = 35.1 // 39 mm
export const BOARD_H = 328.5 // 365 mm
export const BOARD_BOT = TABLE_Y - 26 // 184
export const BOARD_TOP = BOARD_BOT - BOARD_H // −144.5
export const BOARD_L = MANO_X - BOARD_W / 2 // 132.45
export const BOARD_R = MANO_X + BOARD_W / 2 // 167.55
export const ZERO_Y = BOARD_BOT - BOARD_H / 2 // 19.75 刻度 0 刻度线
export const SCALE_HALF_CM = 15 // 刻度 ±15 cm
export const TUBE_DX = 9.45 // 两管中心距 21 mm 的一半
export const TX_L = MANO_X - TUBE_DX // 140.55（连探头，受压下降）
export const TX_R = MANO_X + TUBE_DX // 159.45（通大气，上升）
export const TUBE_R_OUT = 2.7 // 外半宽 6 mm
export const TUBE_R_IN = 1.8 // 内半宽 4 mm
export const TUBE_TOP = BOARD_TOP - 4.5 // −149
export const BEND_CY = BOARD_BOT - 12.6 // 171.4 U 形弯中心
export const STUB_TOP = TUBE_TOP - 14 // −163 软管接头
export const HOSE_JOINT = { x: TX_L, y: STUB_TOP }

export const ARROW_X = 180 // Δh 双箭头横坐标（刻度板右侧）
export const RULER_X = -222 // 深度直尺左缘
export const RULER_W = 12.6

export const PROBE_R = 15.3 // 金属盒半径 Ø3.4 cm
export const PROBE_TH = 9 // 金属盒厚 1.0 cm

const LIQ_STYLE = {
  water: { c1: 'rgba(96,170,233,0.46)', c2: 'rgba(46,128,204,0.60)', surf: 'rgba(168,216,250,0.72)', edge: 'rgba(30,104,170,0.55)' },
  saltwater: { c1: 'rgba(56,168,178,0.50)', c2: 'rgba(22,122,140,0.62)', surf: 'rgba(146,222,226,0.75)', edge: 'rgba(14,96,112,0.6)' },
  alcohol: { c1: 'rgba(164,144,226,0.40)', c2: 'rgba(116,92,190,0.54)', surf: 'rgba(214,202,248,0.72)', edge: 'rgba(86,64,160,0.55)' },
}

export function probePivotY(depthCm) {
  // 未浸入（h = 0）：探头悬在液面上方一小段，明显在空气中
  if (!(depthCm > 0)) return WATER_Y - 15
  return WATER_Y + depthCm * PPC
}

/* ------------------------------------------------------------------ */
/* 背景：实验室墙面 + 木桌面                                            */
/* ------------------------------------------------------------------ */
export function drawLiquidRoom(ctx, W = 720, H = 480, tableY = TABLE_Y) {
  const x0 = -W / 2
  const y0 = -H / 2
  const y1 = H / 2
  ctx.save()
  const g = ctx.createLinearGradient(0, y0, 0, tableY)
  g.addColorStop(0, '#E6F1FA')
  g.addColorStop(1, '#F8FBFE')
  ctx.fillStyle = g
  ctx.fillRect(x0, y0, W, tableY - y0)
  // 桌面（木纹）
  const g2 = ctx.createLinearGradient(0, tableY, 0, tableY + 34)
  g2.addColorStop(0, '#DDB98F')
  g2.addColorStop(0.35, '#CBA070')
  g2.addColorStop(1, '#A8794F')
  ctx.fillStyle = g2
  ctx.fillRect(x0, tableY, W, 34)
  // 桌面立面
  const g3 = ctx.createLinearGradient(0, tableY + 34, 0, tableY + 94)
  g3.addColorStop(0, '#9B6E45')
  g3.addColorStop(1, '#8A5F3A')
  ctx.fillStyle = g3
  ctx.fillRect(x0, tableY + 34, W, Math.max(0, y1 - (tableY + 34)))
  // 桌面高光线
  ctx.fillStyle = 'rgba(255,236,209,0.85)'
  ctx.fillRect(x0, tableY, W, 1.6)
  // 桌面投影
  const sh = ctx.createLinearGradient(0, tableY + 1.6, 0, tableY + 12)
  sh.addColorStop(0, 'rgba(80,50,20,0.20)')
  sh.addColorStop(1, 'rgba(80,50,20,0)')
  ctx.fillStyle = sh
  ctx.fillRect(x0, tableY + 1.6, W, 11)
  ctx.restore()
}

/* ------------------------------------------------------------------ */
/* 深度直尺（0 刻度在桌面，立在烧杯左侧，不插入液体）                     */
/* ------------------------------------------------------------------ */
export function drawDepthRuler(ctx) {
  const top = TABLE_Y - 11.6 * PPC // 105.6
  ctx.save()
  ctx.shadowColor = 'rgba(40,60,80,0.18)'
  ctx.shadowBlur = 3
  ctx.shadowOffsetX = 1.5
  ctx.shadowOffsetY = 1.5
  rr(ctx, RULER_X, top, RULER_W, TABLE_Y - top, 1.6)
  ctx.fillStyle = 'rgba(253,249,238,0.96)'
  ctx.fill()
  ctx.restore()
  ctx.save()
  rr(ctx, RULER_X, top, RULER_W, TABLE_Y - top, 1.6)
  ctx.strokeStyle = '#B7A582'
  ctx.lineWidth = 0.9
  ctx.stroke()
  ctx.strokeStyle = '#5D4037'
  for (let i = 0; i <= 23; i += 1) {
    const v = i * 0.5
    const y = TABLE_Y - v * PPC
    if (y < top + 1) continue
    const isInt = i % 2 === 0
    const len = isInt ? 4.6 : 2.4
    ctx.lineWidth = isInt ? 0.75 : 0.55
    ctx.beginPath()
    ctx.moveTo(RULER_X + RULER_W - 0.8, y)
    ctx.lineTo(RULER_X + RULER_W - 0.8 - len, y)
    ctx.stroke()
    if (isInt && v >= 1 && v <= 11) {
      txt(ctx, `${v}`, RULER_X + 1.5, y + 0.2, { fs: 5.8, color: '#5D4037', align: 'left', weight: 700 })
    }
  }
  txt(ctx, 'cm', RULER_X + RULER_W / 2, top + 4.2, { fs: 5.4, color: '#8D6E63', align: 'center', weight: 700 })
  ctx.restore()
}

/* ------------------------------------------------------------------ */
/* 烧杯（500 mL 低型）+ 液体                                            */
/* ------------------------------------------------------------------ */
export function drawBeakerGlass(ctx, { liquidId = 'water' } = {}) {
  const st = LIQ_STYLE[liquidId] || LIQ_STYLE.water
  const cx = BEAKER_X
  const R = BEAKER_R
  const top = BEAKER_TOP
  const bot = TABLE_Y
  const rimRY = 4.2
  ctx.save()

  // 桌面接触阴影
  ctx.beginPath()
  ctx.ellipse(cx, bot + 0.5, R + 3, 4.4, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(70,45,20,0.22)'
  ctx.fill()

  const outerPath = () => {
    ctx.beginPath()
    ctx.moveTo(cx - R, top)
    ctx.lineTo(cx - R, bot - 9)
    ctx.quadraticCurveTo(cx - R, bot - 1.4, cx - R + 8, bot - 1.4)
    ctx.lineTo(cx + R - 8, bot - 1.4)
    ctx.quadraticCurveTo(cx + R, bot - 1.4, cx + R, bot - 9)
    ctx.lineTo(cx + R, top)
    ctx.closePath()
  }
  // 玻璃体
  outerPath()
  ctx.fillStyle = 'rgba(232,244,251,0.38)'
  ctx.fill()

  // 液体（裁剪在烧杯内壁里）
  ctx.save()
  ctx.beginPath()
  const RIN = BEAKER_RIN
  ctx.moveTo(cx - RIN, WATER_Y - 6)
  ctx.lineTo(cx - RIN, bot - 9)
  ctx.quadraticCurveTo(cx - RIN, bot - 3.2, cx - RIN + 7, bot - 3.2)
  ctx.lineTo(cx + RIN - 7, bot - 3.2)
  ctx.quadraticCurveTo(cx + RIN, bot - 3.2, cx + RIN, bot - 9)
  ctx.lineTo(cx + RIN, WATER_Y - 6)
  ctx.closePath()
  ctx.clip()
  const lg = ctx.createLinearGradient(0, WATER_Y, 0, bot - 3)
  lg.addColorStop(0, st.c1)
  lg.addColorStop(1, st.c2)
  ctx.fillStyle = lg
  ctx.fillRect(cx - R, WATER_Y, 2 * R, bot - WATER_Y)
  // 底部略深
  const dg = ctx.createLinearGradient(0, bot - 22, 0, bot - 3)
  dg.addColorStop(0, 'rgba(0,40,80,0)')
  dg.addColorStop(1, 'rgba(0,40,80,0.18)')
  ctx.fillStyle = dg
  ctx.fillRect(cx - R, bot - 22, 2 * R, 19)
  // 液面（透视椭圆）
  ctx.beginPath()
  ctx.ellipse(cx, WATER_Y, RIN, 3.9, 0, 0, Math.PI * 2)
  ctx.fillStyle = st.surf
  ctx.fill()
  ctx.strokeStyle = st.edge
  ctx.lineWidth = 0.9
  ctx.stroke()
  ctx.restore()

  // 刻度线 100–500 mL（内半径 4.1 cm → 52.8 mL/cm）
  const perCm = Math.PI * 4.1 * 4.1
  for (let v = 100; v <= 500; v += 100) {
    const y = bot - 3.2 - ((v / perCm) * PPC)
    ctx.strokeStyle = 'rgba(38,60,78,0.72)'
    ctx.lineWidth = 0.75
    ctx.beginPath()
    ctx.moveTo(cx + RIN - 2.2, y)
    ctx.lineTo(cx + RIN - 8.8, y)
    ctx.stroke()
    txt(ctx, `${v}`, cx + RIN - 10, y + 0.2, { fs: 5.4, color: 'rgba(28,48,64,0.85)', align: 'right', weight: 700 })
  }

  // 玻璃外壁描边
  ctx.save()
  outerPath()
  ctx.strokeStyle = '#87A6BA'
  ctx.lineWidth = 1.7
  ctx.stroke()
  ctx.restore()
  // 杯口（椭圆）
  ctx.beginPath()
  ctx.ellipse(cx, top, R, rimRY, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(240,249,254,0.55)'
  ctx.fill()
  ctx.strokeStyle = '#87A6BA'
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.beginPath()
  ctx.ellipse(cx, top, R - 2.6, rimRY - 0.9, 0, 0, Math.PI * 2)
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'
  ctx.lineWidth = 0.9
  ctx.stroke()
  // 倒液嘴（左上小三角）
  ctx.beginPath()
  ctx.moveTo(cx - R, top - 1.2)
  ctx.lineTo(cx - R - 5.5, top - 3.6)
  ctx.lineTo(cx - R - 0.8, top + 3.4)
  ctx.closePath()
  ctx.fillStyle = 'rgba(236,246,252,0.9)'
  ctx.fill()
  ctx.strokeStyle = '#87A6BA'
  ctx.lineWidth = 1.1
  ctx.stroke()
  // 竖向高光
  rr(ctx, cx - R + 5.2, top + 10, 3.1, bot - top - 26, 1.6)
  ctx.fillStyle = 'rgba(255,255,255,0.5)'
  ctx.fill()
  // 底部厚玻璃折光
  ctx.beginPath()
  ctx.moveTo(cx - R + 7, bot - 4.4)
  ctx.lineTo(cx + R - 7, bot - 4.4)
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.restore()
}

/* ------------------------------------------------------------------ */
/* 微小压强计（刻度板 + U形管 + 染红的水 + 支杆底座）                     */
/* ------------------------------------------------------------------ */
export function drawManometer(ctx, { diffCm = 0, labels = true } = {}) {
  const d = Math.max(0, Number(diffCm) || 0)
  const yL = ZERO_Y + (d / 2) * PPC // 左管（连探头）：下降
  const yR = ZERO_Y - (d / 2) * PPC // 右管（通大气）：上升
  ctx.save()

  // 底座 + 支杆（在刻度板后面）
  ctx.beginPath()
  ctx.ellipse(MANO_X, TABLE_Y + 0.8, 46, 6.8, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(60,40,20,0.25)'
  ctx.fill()
  const bg = ctx.createLinearGradient(0, TABLE_Y - 7, 0, TABLE_Y + 2)
  bg.addColorStop(0, '#607D8B')
  bg.addColorStop(1, '#37474F')
  ctx.beginPath()
  ctx.ellipse(MANO_X, TABLE_Y - 1.5, 44, 6.4, 0, 0, Math.PI * 2)
  ctx.fillStyle = bg
  ctx.fill()
  ctx.strokeStyle = '#263238'
  ctx.lineWidth = 0.9
  ctx.stroke()
  ctx.beginPath()
  ctx.ellipse(MANO_X, TABLE_Y - 4, 44, 5.6, 0, 0, Math.PI * 2)
  ctx.fillStyle = '#78909C'
  ctx.fill()
  const rg = ctx.createLinearGradient(MANO_X - 5.4, 0, MANO_X + 5.4, 0)
  rg.addColorStop(0, '#B0BEC5')
  rg.addColorStop(0.45, '#ECEFF1')
  rg.addColorStop(1, '#78909C')
  rr(ctx, MANO_X - 5.4, BOARD_BOT - 4, 10.8, TABLE_Y - 4.5 - (BOARD_BOT - 4), 2.4)
  ctx.fillStyle = rg
  ctx.fill()
  ctx.strokeStyle = '#607D8B'
  ctx.lineWidth = 0.8
  ctx.stroke()

  // 刻度板
  card(ctx, BOARD_L, BOARD_TOP, BOARD_W, BOARD_H, { r: 6, fill: '#FFFCF0', stroke: '#C2AE86', lw: 1.4 })
  // 木板内边框
  rr(ctx, BOARD_L + 1.8, BOARD_TOP + 1.8, BOARD_W - 3.6, BOARD_H - 3.6, 4.5)
  ctx.strokeStyle = 'rgba(190,168,124,0.55)'
  ctx.lineWidth = 0.6
  ctx.stroke()
  // 板头文字（39 mm 宽：小字）
  txt(ctx, 'U形管压强计', MANO_X, BOARD_TOP + 9.5, { fs: 6.1, color: '#5D4037', align: 'center', weight: 800 })
  txt(ctx, 'cm', MANO_X, BOARD_TOP + 19.5, { fs: 5.6, color: '#8D6E63', align: 'center', weight: 700 })

  // 刻度（5 mm 一小格；整厘米中刻度；每 5 cm 长刻度）
  for (let i = -30; i <= 30; i += 1) {
    const v = i * 0.5
    const y = ZERO_Y - v * PPC
    if (y < BOARD_TOP + 26 || y > BOARD_BOT - 5) continue
    const isInt = i % 2 === 0
    const isFive = i % 10 === 0
    const len = isFive ? 6.6 : isInt ? 4.6 : 2.3
    ctx.strokeStyle = 'rgba(78,52,46,0.9)'
    ctx.lineWidth = isFive ? 0.9 : isInt ? 0.72 : 0.5
    ctx.beginPath()
    ctx.moveTo(BOARD_L + 1.4, y)
    ctx.lineTo(BOARD_L + 1.4 + len, y)
    ctx.moveTo(BOARD_R - 1.4, y)
    ctx.lineTo(BOARD_R - 1.4 - len, y)
    ctx.stroke()
    if (isInt) {
      const val = Math.round(v)
      txt(ctx, `${val}`, MANO_X, y + 0.2, { fs: val % 10 === 0 && val !== 0 ? 5.4 : 5.8, color: '#4E342E', align: 'center', weight: 700 })
    }
  }

  // U 形管外轮廓（玻璃）
  const ro = TUBE_DX + TUBE_R_OUT // 12.15
  ctx.beginPath()
  ctx.moveTo(TX_L - TUBE_R_OUT, TUBE_TOP)
  ctx.lineTo(TX_L - TUBE_R_OUT, BEND_CY)
  ctx.arc(MANO_X, BEND_CY, ro, Math.PI, 0, true)
  ctx.lineTo(TX_R + TUBE_R_OUT, TUBE_TOP)
  ctx.closePath()
  ctx.fillStyle = 'rgba(214,233,244,0.42)'
  ctx.fill()

  // 染红的水：左管到 yL，经弯管到右管 yR
  const lg = ctx.createLinearGradient(0, Math.min(yR, yL) - 2, 0, BEND_CY + TUBE_DX + 2)
  lg.addColorStop(0, '#EF5350')
  lg.addColorStop(0.5, '#E53935')
  lg.addColorStop(1, '#B71C1C')
  ctx.beginPath()
  ctx.moveTo(TX_L, yL)
  ctx.lineTo(TX_L, BEND_CY)
  ctx.arc(MANO_X, BEND_CY, TUBE_DX, Math.PI, 0, true)
  ctx.lineTo(TX_R, yR)
  ctx.strokeStyle = lg
  ctx.lineWidth = TUBE_R_IN * 2
  ctx.lineCap = 'butt'
  ctx.lineJoin = 'round'
  ctx.stroke()
  // 液柱高光
  ctx.beginPath()
  ctx.moveTo(TX_L - 0.7, yL + 1.5)
  ctx.lineTo(TX_L - 0.7, BEND_CY - 2)
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'
  ctx.lineWidth = 0.9
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(TX_R - 0.7, yR + 1.5)
  ctx.lineTo(TX_R - 0.7, BEND_CY - 2)
  ctx.stroke()

  // 管内壁细线 + 外壁线
  ctx.strokeStyle = 'rgba(120,144,156,0.55)'
  ctx.lineWidth = 0.55
  for (const sx of [-1, 1]) {
    ctx.beginPath()
    ctx.moveTo(TX_L + sx * TUBE_R_IN, TUBE_TOP + 1)
    ctx.lineTo(TX_L + sx * TUBE_R_IN, BEND_CY)
    ctx.moveTo(TX_R + sx * TUBE_R_IN, TUBE_TOP + 1)
    ctx.lineTo(TX_R + sx * TUBE_R_IN, BEND_CY)
    ctx.stroke()
  }
  ctx.strokeStyle = '#7E97A6'
  ctx.lineWidth = 1.15
  ctx.beginPath()
  ctx.moveTo(TX_L - TUBE_R_OUT, TUBE_TOP)
  ctx.lineTo(TX_L - TUBE_R_OUT, BEND_CY)
  ctx.arc(MANO_X, BEND_CY, ro, Math.PI, 0, true)
  ctx.lineTo(TX_R + TUBE_R_OUT, TUBE_TOP)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'
  ctx.lineWidth = 0.7
  ctx.beginPath()
  ctx.moveTo(TX_L - TUBE_R_OUT + 1.1, TUBE_TOP + 6)
  ctx.lineTo(TX_L - TUBE_R_OUT + 1.1, BEND_CY - 6)
  ctx.stroke()
  // 管口
  ctx.strokeStyle = '#7E97A6'
  ctx.lineWidth = 0.9
  ctx.beginPath()
  ctx.ellipse(TX_L, TUBE_TOP, TUBE_R_OUT, 1.5, 0, 0, Math.PI * 2)
  ctx.moveTo(TX_R + TUBE_R_OUT, TUBE_TOP)
  ctx.ellipse(TX_R, TUBE_TOP, TUBE_R_OUT, 1.5, 0, 0, Math.PI * 2)
  ctx.stroke()

  // 左管口橡胶塞 + 软管接头（右管口敞开通大气）
  const sg = ctx.createLinearGradient(TX_L - 3.8, 0, TX_L + 3.8, 0)
  sg.addColorStop(0, '#6D4C41')
  sg.addColorStop(0.5, '#8D6E63')
  sg.addColorStop(1, '#4E342E')
  rr(ctx, TX_L - 3.9, TUBE_TOP - 8.5, 7.8, 10.5, 2)
  ctx.fillStyle = sg
  ctx.fill()
  ctx.strokeStyle = '#3E2723'
  ctx.lineWidth = 0.8
  ctx.stroke()
  const jg = ctx.createLinearGradient(TX_L - 3, 0, TX_L + 3, 0)
  jg.addColorStop(0, '#90A4AE')
  jg.addColorStop(0.45, '#CFD8DC')
  jg.addColorStop(1, '#607D8B')
  rr(ctx, TX_L - 2.9, STUB_TOP, 5.8, TUBE_TOP - 7.5 - STUB_TOP + 2, 1.4)
  ctx.fillStyle = jg
  ctx.fill()
  ctx.strokeStyle = '#546E7A'
  ctx.lineWidth = 0.7
  ctx.stroke()

  // Δh 标注
  if (d > 0.05) {
    ctx.strokeStyle = 'rgba(198,40,40,0.60)'
    ctx.lineWidth = 0.95
    ctx.setLineDash([3, 2.4])
    ctx.beginPath()
    ctx.moveTo(TX_R, yR)
    ctx.lineTo(ARROW_X + 5, yR)
    ctx.moveTo(TX_L, yL)
    ctx.lineTo(ARROW_X + 5, yL)
    ctx.stroke()
    ctx.setLineDash([])
    // 双箭头
    ctx.strokeStyle = '#C62828'
    ctx.fillStyle = '#C62828'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(ARROW_X, yR + 4)
    ctx.lineTo(ARROW_X, yL - 4)
    ctx.stroke()
    triangle(ctx, ARROW_X, yR, 'up', 4.2)
    triangle(ctx, ARROW_X, yL, 'down', 4.2)
    if (labels) {
      tagC(ctx, ARROW_X + 50, (yL + yR) / 2, `Δh = ${formatCm(d)}`, {
        bg: 'rgba(255,241,240,0.97)', stroke: '#E57373', color: '#B71C1C', fs: 9.2,
      })
    }
  } else if (labels) {
    tagC(ctx, ARROW_X + 34, ZERO_Y, '两管相平', {
      bg: 'rgba(232,245,233,0.97)', stroke: '#81C784', color: '#2E7D32', fs: 9.2,
    })
  }
  ctx.restore()
  return { leftY: yL, rightY: yR, zeroY: ZERO_Y, diffCm: d }
}

function triangle(ctx, x, y, dir, size) {
  ctx.beginPath()
  if (dir === 'up') {
    ctx.moveTo(x, y)
    ctx.lineTo(x - size * 0.72, y + size)
    ctx.lineTo(x + size * 0.72, y + size)
  } else if (dir === 'down') {
    ctx.moveTo(x, y)
    ctx.lineTo(x - size * 0.72, y - size)
    ctx.lineTo(x + size * 0.72, y - size)
  } else if (dir === 'left') {
    ctx.moveTo(x, y)
    ctx.lineTo(x + size, y - size * 0.72)
    ctx.lineTo(x + size, y + size * 0.72)
  } else {
    ctx.moveTo(x, y)
    ctx.lineTo(x - size, y - size * 0.72)
    ctx.lineTo(x - size, y + size * 0.72)
  }
  ctx.closePath()
  ctx.fill()
}

/* ------------------------------------------------------------------ */
/* 金属盒探头（橡皮膜随朝向：朝下/朝上/朝左/朝右）                        */
/* 返回软管接头位置 { x, y }                                             */
/* ------------------------------------------------------------------ */
export function drawProbe(ctx, { dirId = 'down', depthCm = 0, clock = 0, press = 0 } = {}) {
  const px = BEAKER_X
  const py = probePivotY(depthCm)
  const R = PROBE_R
  const TH = PROBE_TH
  const dir = dirId === 'up' || dirId === 'left' || dirId === 'right' ? dirId : 'down'
  // 橡皮膜鼓出量：平时微微鼓出（轻呼吸感）；press ∈ [0,1] 表示「用手按压橡皮膜」，膜向内凹 → 管内空气被压 → 两管出现高度差
  const bulge = 2.3 - Math.max(0, Math.min(1, press)) * 4.2 + 0.25 * Math.sin(clock * 2.4)
  ctx.save()

  const metalV = (y0, y1) => {
    const g = ctx.createLinearGradient(0, y0, 0, y1)
    g.addColorStop(0, '#F4F7F9')
    g.addColorStop(0.45, '#C7D2D9')
    g.addColorStop(1, '#8B9AA5')
    return g
  }
  const metalH = (x0, x1) => {
    const g = ctx.createLinearGradient(x0, 0, x1, 0)
    g.addColorStop(0, '#F4F7F9')
    g.addColorStop(0.45, '#C7D2D9')
    g.addColorStop(1, '#8B9AA5')
    return g
  }
  const membraneFill = (x0, y0, x1, y1) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1)
    g.addColorStop(0, '#FF8A80')
    g.addColorStop(1, '#C62828')
    return g
  }
  const nozzle = (nx, ny, w, h, vertical) => {
    // 软管接头小圆柱
    if (vertical) {
      rr(ctx, nx - w / 2, ny, w, h, 1.4)
    } else {
      rr(ctx, nx, ny - w / 2, h, w, 1.4)
    }
    ctx.fillStyle = metalV(ny, ny + h)
    if (!vertical) ctx.fillStyle = metalH(nx, nx + h)
    ctx.fill()
    ctx.strokeStyle = '#607D8B'
    ctx.lineWidth = 0.8
    ctx.stroke()
  }

  if (dir === 'down') {
    const top = py - TH
    // 盒侧壁
    rr(ctx, px - R, top, 2 * R, TH, 2.2)
    ctx.fillStyle = metalV(top, py)
    ctx.fill()
    ctx.strokeStyle = '#6E828E'
    ctx.lineWidth = 1
    ctx.stroke()
    // 顶面椭圆（圆柱透视）
    ctx.beginPath()
    ctx.ellipse(px, top, R, 3.4, 0, 0, Math.PI * 2)
    ctx.fillStyle = '#EEF3F6'
    ctx.fill()
    ctx.strokeStyle = '#7E939F'
    ctx.lineWidth = 0.9
    ctx.stroke()
    // 橡皮膜（鼓包）
    ctx.beginPath()
    ctx.moveTo(px - R, py - 0.4)
    ctx.bezierCurveTo(px - R * 0.62, py + bulge * 1.9, px + R * 0.62, py + bulge * 1.9, px + R, py - 0.4)
    ctx.bezierCurveTo(px + R * 0.55, py + 2.4, px - R * 0.55, py + 2.4, px - R, py - 0.4)
    ctx.closePath()
    ctx.fillStyle = membraneFill(px, py, px, py + bulge * 1.6)
    ctx.fill()
    ctx.strokeStyle = '#8E1B1B'
    ctx.lineWidth = 0.9
    ctx.stroke()
    // 压环
    ctx.beginPath()
    ctx.ellipse(px, py - 0.2, R, 3.0, 0, 0, Math.PI * 2)
    ctx.strokeStyle = '#607D8B'
    ctx.lineWidth = 1.1
    ctx.stroke()
    // 接头（顶面中央向上）
    nozzle(px, top - 7.5, 6.6, 8, true)
    ctx.restore()
    return { x: px, y: top - 7.5 }
  }

  if (dir === 'up') {
    const bot = py + TH
    rr(ctx, px - R, py, 2 * R, TH, 2.2)
    ctx.fillStyle = metalV(py, bot)
    ctx.fill()
    ctx.strokeStyle = '#6E828E'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(px, bot, R, 3.4, 0, 0, Math.PI * 2)
    ctx.fillStyle = '#8B9AA5'
    ctx.fill()
    ctx.strokeStyle = '#6E828E'
    ctx.lineWidth = 0.9
    ctx.stroke()
    // 橡皮膜在上方（向上鼓）
    ctx.beginPath()
    ctx.moveTo(px - R, py + 0.4)
    ctx.bezierCurveTo(px - R * 0.62, py - bulge * 1.9, px + R * 0.62, py - bulge * 1.9, px + R, py + 0.4)
    ctx.bezierCurveTo(px + R * 0.55, py - 2.4, px - R * 0.55, py - 2.4, px - R, py + 0.4)
    ctx.closePath()
    ctx.fillStyle = membraneFill(px, py, px, py - bulge * 1.6)
    ctx.fill()
    ctx.strokeStyle = '#8E1B1B'
    ctx.lineWidth = 0.9
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(px, py + 0.2, R, 3.0, 0, 0, Math.PI * 2)
    ctx.strokeStyle = '#607D8B'
    ctx.lineWidth = 1.1
    ctx.stroke()
    nozzle(px, bot - 0.5, 6.6, 8, true)
    ctx.restore()
    return { x: px, y: bot + 7.5 }
  }

  // 水平朝向：圆盒竖放（侧视胶囊）
  const left = dir === 'left'
  const x0 = left ? px : px - TH // 盒体 [x0, x0+TH]
  const x1 = x0 + TH
  rr(ctx, x0, py - R, TH, 2 * R, 2.2)
  ctx.fillStyle = metalH(x0, x1)
  ctx.fill()
  ctx.strokeStyle = '#6E828E'
  ctx.lineWidth = 1
  ctx.stroke()
  // 背面椭圆（远离膜的一端）
  ctx.beginPath()
  ctx.ellipse(left ? x1 : x0, py, 3.0, R, 0, 0, Math.PI * 2)
  ctx.fillStyle = left ? '#8B9AA5' : '#EEF3F6'
  ctx.fill()
  ctx.strokeStyle = '#7E939F'
  ctx.lineWidth = 0.9
  ctx.stroke()
  // 橡皮膜（竖直面，向 outside 鼓）
  const mx = px
  const s = left ? -1 : 1
  ctx.beginPath()
  ctx.moveTo(mx - s * 0.4, py - R)
  ctx.bezierCurveTo(mx + s * bulge * 1.9, py - R * 0.62, mx + s * bulge * 1.9, py + R * 0.62, mx - s * 0.4, py + R)
  ctx.bezierCurveTo(mx + s * 2.4, py + R * 0.55, mx + s * 2.4, py - R * 0.55, mx - s * 0.4, py - R)
  ctx.closePath()
  ctx.fillStyle = membraneFill(mx, py - R, mx + s * bulge * 1.6, py + R)
  ctx.fill()
  ctx.strokeStyle = '#8E1B1B'
  ctx.lineWidth = 0.9
  ctx.stroke()
  ctx.beginPath()
  ctx.ellipse(mx + s * 0.2, py, 3.0, R, 0, 0, Math.PI * 2)
  ctx.strokeStyle = '#607D8B'
  ctx.lineWidth = 1.1
  ctx.stroke()
  if (left) {
    // 接头在盒体右端中央，向右伸出
    nozzle(x1 - 0.5, py, 6.6, 8, false)
    ctx.restore()
    return { x: x1 + 7.5, y: py }
  }
  nozzle(x0 - 7.5, py, 6.6, 8, false)
  ctx.restore()
  return { x: x0 - 7.5, y: py }
}

/* ------------------------------------------------------------------ */
/* 乳胶软管：探头接头 → 左管橡胶塞接头                                   */
/* ------------------------------------------------------------------ */
export function drawHose(ctx, from, to, dirId = 'down') {
  if (!from || !to) return
  let c1
  if (dirId === 'left') c1 = { x: from.x + 42, y: from.y - 104 }
  else if (dirId === 'right') c1 = { x: from.x - 22, y: from.y - 88 }
  else c1 = { x: from.x - 25, y: from.y - 120 }
  const c2 = { x: to.x - 28, y: to.y - 34 }
  ctx.save()
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(from.x, from.y)
  ctx.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, to.x, to.y)
  ctx.strokeStyle = '#B5653A'
  ctx.lineWidth = 4.4
  ctx.stroke()
  ctx.strokeStyle = 'rgba(240,180,130,0.85)'
  ctx.lineWidth = 1.5
  ctx.stroke()
  // 两端卡箍
  for (const p of [from, to]) {
    ctx.beginPath()
    ctx.arc(p.x, p.y, 3.1, 0, Math.PI * 2)
    ctx.fillStyle = '#6D4C41'
    ctx.fill()
    ctx.strokeStyle = '#3E2723'
    ctx.lineWidth = 0.7
    ctx.stroke()
  }
  ctx.restore()
}

/* ------------------------------------------------------------------ */
/* 深度 h 标注（液面 → 橡皮膜中心）                                      */
/* ------------------------------------------------------------------ */
export function drawDepthMark(ctx, depthCm) {
  if (!(depthCm > 0)) {
    tagC(ctx, -288, WATER_Y - 22, '探头未浸入', {
      bg: 'rgba(236,244,250,0.97)', stroke: '#90A4AE', color: '#455A64', fs: 9,
    })
    return
  }
  const py = probePivotY(depthCm)
  ctx.save()
  ctx.strokeStyle = 'rgba(21,101,192,0.62)'
  ctx.lineWidth = 0.95
  ctx.setLineDash([3, 2.4])
  ctx.beginPath()
  ctx.moveTo(-250, WATER_Y)
  ctx.lineTo(BEAKER_X - BEAKER_R, WATER_Y)
  ctx.moveTo(-250, py)
  ctx.lineTo(BEAKER_X - BEAKER_R, py)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.strokeStyle = '#1565C0'
  ctx.fillStyle = '#1565C0'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(-238, WATER_Y)
  ctx.lineTo(-238, py)
  ctx.stroke()
  triangle(ctx, -238, WATER_Y, 'up', 4.2)
  triangle(ctx, -238, py, 'down', 4.2)
  ctx.restore()
  tagC(ctx, -292, (WATER_Y + py) / 2, `h = ${formatCm(depthCm)}`, {
    bg: 'rgba(232,244,253,0.97)', stroke: '#64B5F6', color: '#0D47A1', fs: 9.2,
  })
}

/* ------------------------------------------------------------------ */
/* 整套实验台                                                          */
/* ------------------------------------------------------------------ */
export function drawLiquidBench(ctx, {
  liquidId = 'water',
  depthCm = 0,
  dirId = 'down',
  diffCm = null,
  press = 0,
  labels = true,
  labelText = true,
  clock = 0,
  W = 720,
  H = 480,
  room = true,
  showProbe = true,
} = {}) {
  if (room) drawLiquidRoom(ctx, W, H)
  const d = diffCm != null ? diffCm : (manometerDiffCm(liquidId, depthCm) ?? 0)
  drawDepthRuler(ctx)
  drawBeakerGlass(ctx, { liquidId })
  drawManometer(ctx, { diffCm: d, labels })
  if (showProbe) {
    const nz = drawProbe(ctx, { dirId, depthCm, clock, press })
    drawHose(ctx, nz, HOSE_JOINT, dirId)
  }
  if (labels) {
    drawDepthMark(ctx, depthCm)
    if (labelText) {
      const l = liquidOf(liquidId)
      txt(ctx, `500 mL 烧杯（${l ? l.name : ''}）`, BEAKER_X, TABLE_Y + 16, { align: 'center', fs: 9.2, color: '#37474F', weight: 800 })
      txt(ctx, 'U形管压强计（内装染红的水）', MANO_X + 4, TABLE_Y + 16, { align: 'center', fs: 9.2, color: '#37474F', weight: 800 })
    }
  }
  return { diffCm: d }
}

/** 场景坐标 → 屏幕坐标（Tab1 缩放视口用）：sx = tx + k·x，sy = ty + k·y */
export function viewPoint(tx, ty, k, x, y) {
  return { x: tx + k * x, y: ty + k * y }
}

export { DEPTH_MAX_CM }