/**
 * lorentzArt.js — J2433-1 洛伦兹力演示仪（2D 画法）
 *
 * 造型照抖音视频里的实物（型号 J2433-1）：
 *   · 一对米黄色亥姆霍兹大环（正面看是一外一内两只同心环），环上 4 只金属夹、顶部连接块
 *   · 环中央一只玻璃泡，泡底接一根带红标签的玻璃管柱，管柱穿到控制箱顶
 *   · 灰色控制箱，面板从左到右：偏转板电压、加速极电压、励磁电流三只旋钮，
 *     左下有极性开关（上正下负），右下「励磁」「偏转」两只拨动开关和红色电源
 *
 * 物理口径（两种偏转，对应视频里的两段实验）：
 *   ① 偏转板电压 Ud → 电场偏转，电子受力与电场反向；Ud 越大偏转角越大，极性开关换向
 *   ② 励磁电流 I → 磁场偏转，B = 0.8 mT × I，v = √(2eU/m)，r = mv/(eB)
 *      U 越圆环越大，I 越圆环越小；只改方向不改速度 → 匀速圆周运动
 */
import { rr, T, line, clamp } from './labArtKit'

export const LZ = {
  U_MIN: 60,
  U_MAX: 250,
  I_MIN: 0,
  I_MAX: 2.5,
  UD_MAX: 300,
  B_PER_A: 0.8e-3,
  PX_PER_CM: 10,
}

export const GEO = {
  base: { x: 121, y: 456, w: 380, h: 148 },
  coilBack: { cx: 311, cy: 300, R: 132, tube: 15 },
  coilFront: { cx: 311, cy: 300, R: 160, tube: 20 },
  bubble: { cx: 311, cy: 302, r: 92 },
  /** 泡底玻璃管柱 */
  neck: { x: 292, y: 388, w: 38, h: 68 },
  /** 枪口：泡内中下部，水平朝右发射 */
  gunPort: { x: 311, y: 356 },
  gunTail: 255,
  knobs: {
    Ud: { x: 225, y: 530, r: 22 },
    U: { x: 311, y: 530, r: 22 },
    I: { x: 397, y: 530, r: 22 },
  },
  pol: { x: 148, y: 508, w: 26, h: 46 },
  swE: { x: 430, y: 508, w: 20, h: 28 },
  swB: { x: 452, y: 508, w: 20, h: 28 },
  power: { x: 474, y: 558, r: 9 },
}

/* 电子比荷倒数 m/e，与 √(2e/m) */
const E_OVER_M = 5.69e-12
const V_K = 5.9265e5

export function beamPhysics(U, I) {
  const v = V_K * Math.sqrt(Math.max(0, U))
  const B = LZ.B_PER_A * Math.max(0, I)
  const r = B > 1e-7 ? E_OVER_M * v / B : Infinity
  const T = B > 1e-7 ? (2 * Math.PI * E_OVER_M) / B : Infinity
  return { v, B, r, rCm: r * 100, T }
}

/**
 * 电子束轨迹关键点（已按泡内裁切）。
 *   枪口在泡内中下部、水平朝右。
 *   磁场：圆心在枪口正上方，电子向上绕圈（视频里绿圆环）
 *   电场：极性为正时向上偏、为负时向下偏，Ud 越大弧度越弯
 */
export function beamPath(st) {
  const on = !!st.closed && st.U >= 60
  if (!on) return { pts: [], rpx: 0, on: false, kind: 'off' }

  const b = GEO.bubble
  const s = GEO.gunPort
  const magnetic = !!st.bOn && st.I > 0.05
  const electric = !!st.eOn && st.Ud > 5

  if (!magnetic && !electric) {
    const pts = []
    const halfAt = Math.sqrt(Math.max(0, b.r * b.r - (s.y - b.cy) ** 2))
    const xEnd = b.cx + halfAt - 5
    for (let x = s.x; x <= xEnd; x += 3) pts.push({ x, y: s.y })
    return { pts, rpx: 0, on: true, kind: 'straight' }
  }

  let rpx
  let dir
  let kind
  if (magnetic) {
    const { rCm } = beamPhysics(st.U, st.I)
    rpx = clamp(rCm * LZ.PX_PER_CM, 16, 900)
    dir = 1
    kind = 'circle'
  } else {
    // 电场：Ud 越小越直；满量程时在泡内弯出约 40°
    rpx = 420 / (1 + 6 * clamp(st.Ud / LZ.UD_MAX, 0, 1))
    dir = st.pol >= 0 ? 1 : -1
    kind = 'electric'
  }

  // 枪口水平朝右：圆心在起点正上/正下方，θ 从 0 起沿圆周绕
  const cx = s.x
  const cy = s.y - dir * rpx
  const rr2 = (b.r - 4) ** 2
  const steps = 300
  const pts = []
  let started = false
  for (let i = 0; i <= steps; i += 1) {
    const th = Math.PI * 2 * (i / steps)
    const x = cx + Math.sin(th) * rpx
    const y = cy + dir * Math.cos(th) * rpx
    const dx = x - b.cx
    const dy = y - b.cy
    const inside = dx * dx + dy * dy <= rr2
    if (!inside) {
      if (started) break
      continue
    }
    started = true
    pts.push({ x, y })
  }
  return { pts, rpx, on: true, kind, dir }
}

/* ==================================================================
 *  主绘制
 * ================================================================== */

export function drawLorentzRig(ctx, st) {
  const U = clamp(st.U, 0, LZ.U_MAX)
  const Ud = clamp(st.Ud, 0, LZ.UD_MAX)
  const I = clamp(st.I, 0, LZ.I_MAX)
  const closed = !!st.closed
  const live = closed && st.warm >= 1

  drawBase(ctx, { ...st, U, Ud, I, closed, live })
  drawCoil(ctx, GEO.coilBack, st, true, live)
  drawBubbleInterior(ctx, st, live)
  drawGun(ctx, st, live)
  drawBeam(ctx, { ...st, U, Ud, I, closed, live })
  drawNeck(ctx)
  drawBubbleGlass(ctx)
  drawCoil(ctx, GEO.coilFront, st, false, live)

  if (st.callouts) drawCallouts(ctx)

  return {
    knobs: GEO.knobs,
    pol: GEO.pol,
    swE: GEO.swE,
    swB: GEO.swB,
    power: GEO.power,
  }
}

/* ---------------------------- 底座 ---------------------------- */

function drawBase(ctx, st) {
  const b = GEO.base
  ctx.save()

  // 投影
  ctx.fillStyle = 'rgba(40,48,44,0.30)'
  rr(ctx, b.x + 9, b.y + 16, b.w, b.h, 14)
  ctx.fill()

  // 顶面（略深的灰，带一条散热槽）
  const topH = 16
  ctx.fillStyle = '#5A6068'
  rr(ctx, b.x + 4, b.y - topH, b.w - 8, topH + 10, 8)
  ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.10)'
  rr(ctx, b.x + 10, b.y - topH + 2, b.w - 20, 2, 1)
  ctx.fill()

  // 箱体正脸（灰）
  const g = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h)
  g.addColorStop(0, '#7E858C')
  g.addColorStop(0.42, '#6B7278')
  g.addColorStop(1, '#575D63')
  ctx.fillStyle = g
  rr(ctx, b.x, b.y, b.w, b.h, 10)
  ctx.fill()
  ctx.strokeStyle = '#3E444A'
  ctx.lineWidth = 1.2
  rr(ctx, b.x, b.y, b.w, b.h, 10)
  ctx.stroke()

  // 面板凹槽（浅灰）
  const p = { x: b.x + 10, y: b.y + 16, w: b.w - 20, h: b.h - 28 }
  const pg = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h)
  pg.addColorStop(0, '#949AA1')
  pg.addColorStop(1, '#82888E')
  ctx.fillStyle = pg
  rr(ctx, p.x, p.y, p.w, p.h, 6)
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'
  ctx.lineWidth = 1
  rr(ctx, p.x, p.y, p.w, p.h, 6)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(30,36,42,0.35)'
  rr(ctx, p.x + 1, p.y + 1, p.w - 2, p.h - 2, 5)
  ctx.stroke()

  // 铭牌
  T(ctx, 'J2433-1  洛伦兹力演示仪', b.x + 16, b.y + b.h - 12, {
    size: 8.4, color: '#3D434A', bold: true,
  })

  // 三只旋钮 + 上方蓝色标签条
  drawKnob(ctx, GEO.knobs.Ud, st.Ud / LZ.UD_MAX, '#F2A03C', '偏转板电压')
  drawKnob(ctx, GEO.knobs.U, st.U / LZ.U_MAX, '#4C97E8', '加速极电压')
  drawKnob(ctx, GEO.knobs.I, st.I / LZ.I_MAX, '#49C08B', '励磁电流')

  // 极性开关（上正 / 下负）
  drawPolSwitch(ctx, st.pol)

  // 励磁 / 偏转 两只拨动开关
  drawFlip(ctx, GEO.swB, '励磁', !!st.bOn)
  drawFlip(ctx, GEO.swE, '偏转', !!st.eOn)

  // 红色电源
  drawPower(ctx, !!st.closed, !!st.live)

  ctx.restore()
}

function drawKnob(ctx, c, ratio, color, label) {
  const ang = -140 + 280 * clamp(ratio, 0, 1)
  ctx.save()

  // 蓝色标签条
  rr(ctx, c.x - 39, c.y - 48, 78, 15, 3)
  ctx.fillStyle = '#38506E'
  ctx.fill()
  T(ctx, label, c.x, c.y - 38, { size: 7.4, color: '#DCE6F2', align: 'center', bold: true })

  // 刻度弧 + 刻度线
  ctx.strokeStyle = 'rgba(40,48,56,0.42)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.arc(c.x, c.y, c.r + 5, (-140 * Math.PI) / 180, (140 * Math.PI) / 180)
  ctx.stroke()
  for (let i = 0; i <= 10; i += 1) {
    const a = ((-140 + i * 28) * Math.PI) / 180
    const r1 = c.r + 2
    const r2 = c.r + (i % 5 === 0 ? 8 : 5)
    line(ctx, c.x + Math.cos(a) * r1, c.y + Math.sin(a) * r1,
      c.x + Math.cos(a) * r2, c.y + Math.sin(a) * r2, 'rgba(40,48,56,0.55)', i % 5 === 0 ? 1.4 : 0.9)
  }

  // 旋钮体
  const g = ctx.createRadialGradient(c.x - c.r * 0.3, c.y - c.r * 0.35, c.r * 0.15, c.x, c.y, c.r)
  g.addColorStop(0, '#5C646C')
  g.addColorStop(0.6, '#333A41')
  g.addColorStop(1, '#1B2127')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = 'rgba(16,20,24,0.7)'
  ctx.lineWidth = 1
  ctx.stroke()

  // 指示线
  const a = (ang * Math.PI) / 180
  ctx.strokeStyle = '#F2F6F9'
  ctx.lineWidth = Math.max(2, c.r * 0.15)
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(c.x, c.y)
  ctx.lineTo(c.x + Math.cos(a) * c.r * 0.84, c.y + Math.sin(a) * c.r * 0.84)
  ctx.stroke()
  ctx.lineCap = 'butt'

  // 彩色内圈
  ctx.strokeStyle = color
  ctx.globalAlpha = 0.9
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.arc(c.x, c.y, c.r * 0.6, 0, Math.PI * 2)
  ctx.stroke()
  ctx.globalAlpha = 1
  ctx.restore()
}

function drawPolSwitch(ctx, pol) {
  const s = GEO.pol
  ctx.save()
  ctx.fillStyle = '#1A1F24'
  rr(ctx, s.x, s.y, s.w, s.h, 5)
  ctx.fill()
  ctx.strokeStyle = 'rgba(30,36,42,0.6)'
  ctx.lineWidth = 1
  rr(ctx, s.x, s.y, s.w, s.h, 5)
  ctx.stroke()

  const seg = [
    { v: 1, t: '＋', y: s.y + 11 },
    { v: -1, t: '－', y: s.y + 35 },
  ]
  seg.forEach((sg) => {
    const on = pol === sg.v
    ctx.fillStyle = on ? (sg.v > 0 ? '#4C97E8' : '#E0A21C') : '#39424A'
    rr(ctx, s.x + 3, sg.y - 8, s.w - 6, 16, 3)
    ctx.fill()
    T(ctx, sg.t, s.x + s.w / 2, sg.y + 3, {
      size: 11, color: on ? '#FFFFFF' : '#7A858E', align: 'center', bold: true,
    })
  })
  T(ctx, '极性', s.x + s.w / 2, s.y - 7, {
    size: 7, color: '#3D434A', align: 'center', bold: true,
  })
  ctx.restore()
}

function drawFlip(ctx, s, label, on) {
  ctx.save()
  ctx.fillStyle = '#1A1F24'
  rr(ctx, s.x, s.y, s.w, s.h, 4)
  ctx.fill()
  ctx.strokeStyle = 'rgba(30,36,42,0.6)'
  ctx.lineWidth = 1
  rr(ctx, s.x, s.y, s.w, s.h, 4)
  ctx.stroke()

  const knobY = on ? s.y + 8 : s.y + s.h - 8
  ctx.fillStyle = on ? '#D9DFE4' : '#8A9299'
  rr(ctx, s.x + 3, knobY - 5, s.w - 6, 10, 3)
  ctx.fill()
  ctx.strokeStyle = 'rgba(20,24,28,0.5)'
  ctx.lineWidth = 0.8
  rr(ctx, s.x + 3, knobY - 5, s.w - 6, 10, 3)
  ctx.stroke()

  T(ctx, label, s.x + s.w / 2, s.y - 7, {
    size: 7, color: on ? '#2E6B48' : '#3D434A', align: 'center', bold: true,
  })
  ctx.restore()
}

function drawPower(ctx, closed, live) {
  const p = GEO.power
  ctx.save()
  ctx.fillStyle = '#0F1317'
  rr(ctx, p.x - 11, p.y - 13, 22, 26, 4)
  ctx.fill()
  ctx.strokeStyle = '#3B444B'
  ctx.lineWidth = 1
  rr(ctx, p.x - 11, p.y - 13, 22, 26, 4)
  ctx.stroke()

  const pg = ctx.createLinearGradient(p.x, p.y - 10, p.x, p.y + 10)
  if (closed) {
    pg.addColorStop(0, '#E14B3A')
    pg.addColorStop(1, '#A82A1D')
  } else {
    pg.addColorStop(0, '#6B3630')
    pg.addColorStop(1, '#3E201C')
  }
  ctx.fillStyle = pg
  rr(ctx, p.x - 8, p.y - 10, 16, 20, 3)
  ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.24)'
  rr(ctx, p.x - 6, p.y - 8, 5, 7, 2)
  ctx.fill()

  T(ctx, '电源', p.x, p.y + 22, { size: 7, color: '#3D434A', align: 'center', bold: true })

  // 指示灯
  const lx = p.x - 26
  ctx.beginPath()
  ctx.arc(lx, p.y, 4.6, 0, Math.PI * 2)
  ctx.fillStyle = closed ? (live ? '#E8533F' : '#B4671E') : '#2A2F34'
  ctx.fill()
  if (closed) {
    ctx.strokeStyle = live ? 'rgba(240,90,70,0.8)' : 'rgba(200,140,40,0.6)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(lx, p.y, 7, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.restore()
}

/* ---------------------------- 线圈（亥姆霍兹双环） ---------------------------- */

function drawCoil(ctx, c, st, back, live) {
  ctx.save()

  if (!back) {
    ctx.strokeStyle = 'rgba(40,48,44,0.20)'
    ctx.lineWidth = c.tube + 6
    ctx.beginPath()
    ctx.arc(c.cx + 3, c.cy + 7, c.R, 0, Math.PI * 2)
    ctx.stroke()
  }

  const g = ctx.createLinearGradient(c.cx - c.R, c.cy - c.R, c.cx + c.R, c.cy + c.R)
  if (back) {
    g.addColorStop(0, '#C7B78C')
    g.addColorStop(0.4, '#DDCFA6')
    g.addColorStop(0.75, '#BFB085')
    g.addColorStop(1, '#9C8F69')
  } else {
    g.addColorStop(0, '#E0D3AC')
    g.addColorStop(0.28, '#F7EDCE')
    g.addColorStop(0.62, '#E2D5AE')
    g.addColorStop(1, '#BCAE83')
  }
  ctx.lineWidth = c.tube
  ctx.strokeStyle = g
  ctx.beginPath()
  ctx.arc(c.cx, c.cy, c.R, 0, Math.PI * 2)
  ctx.stroke()

  // 通电时的磁场微光
  if (live && st.bOn && !back) {
    ctx.strokeStyle = 'rgba(90,200,150,0.10)'
    ctx.lineWidth = c.tube + 6
    ctx.beginPath()
    ctx.arc(c.cx, c.cy, c.R, 0, Math.PI * 2)
    ctx.stroke()
  }

  // 内外边缘
  ctx.strokeStyle = back ? 'rgba(120,108,72,0.22)' : 'rgba(110,98,64,0.72)'
  ctx.lineWidth = 1.1
  for (const dR of [-c.tube / 2, c.tube / 2]) {
    ctx.beginPath()
    ctx.arc(c.cx, c.cy, c.R + dR, 0, Math.PI * 2)
    ctx.stroke()
  }

  // 高光（只在前环画，后环被泡玻璃压暗）
  if (!back) {
    ctx.strokeStyle = 'rgba(255,252,236,0.6)'
    ctx.lineWidth = Math.max(1.5, c.tube * 0.15)
    ctx.beginPath()
    ctx.arc(c.cx, c.cy, c.R - c.tube * 0.16, -2.5, -1.25)
    ctx.stroke()
  }

  ctx.restore()

  if (!back) {
    ctx.save()
    // 4 只金属夹
    for (const a of [150, 30, 210, 330]) {
      const rad = (a * Math.PI) / 180
      const bx = c.cx + Math.cos(rad) * c.R
      const by = c.cy + Math.sin(rad) * c.R
      ctx.fillStyle = '#C9D1D7'
      rr(ctx, bx - 11, by - 9, 22, 18, 3)
      ctx.fill()
      ctx.strokeStyle = 'rgba(60,66,72,0.55)'
      ctx.lineWidth = 1
      rr(ctx, bx - 11, by - 9, 22, 18, 3)
      ctx.stroke()
      ctx.fillStyle = 'rgba(255,255,255,0.35)'
      rr(ctx, bx - 8, by - 6, 6, 12, 2)
      ctx.fill()
    }

    // 顶部连接块
    ctx.fillStyle = '#DCE2E7'
    rr(ctx, c.cx - 13, c.cy - c.R - 20, 26, 24, 3)
    ctx.fill()
    ctx.strokeStyle = 'rgba(60,66,72,0.5)'
    ctx.lineWidth = 1
    rr(ctx, c.cx - 13, c.cy - c.R - 20, 26, 24, 3)
    ctx.stroke()

    // 底部托架
    ctx.fillStyle = '#AEB5BB'
    rr(ctx, c.cx - 40, c.cy + c.R - 2, 80, 10, 3)
    ctx.fill()
    ctx.restore()
  }
}

/* ---------------------------- 玻璃泡 ---------------------------- */

function drawBubbleInterior(ctx, st, live) {
  const b = GEO.bubble
  ctx.save()
  const g = ctx.createRadialGradient(b.cx - 10, b.cy - 18, 10, b.cx, b.cy, b.r)
  g.addColorStop(0, 'rgba(236,245,247,0.09)')
  g.addColorStop(0.62, 'rgba(206,226,230,0.08)')
  g.addColorStop(0.92, 'rgba(168,196,202,0.07)')
  g.addColorStop(1, 'rgba(128,158,166,0.12)')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(b.cx, b.cy, b.r, 0, Math.PI * 2)
  ctx.fill()

  // 稀薄气体（通电时泛绿）
  if (live) {
    const haze = ctx.createRadialGradient(b.cx, b.cy, b.r * 0.1, b.cx, b.cy, b.r)
    haze.addColorStop(0, 'rgba(120,230,180,0.10)')
    haze.addColorStop(1, 'rgba(120,230,180,0)')
    ctx.fillStyle = haze
    ctx.beginPath()
    ctx.arc(b.cx, b.cy, b.r, 0, Math.PI * 2)
    ctx.fill()
  }

  // 泡内两片挡板
  ctx.fillStyle = 'rgba(206,226,232,0.12)'
  rr(ctx, b.cx - 58, b.cy - 54, 104, 7, 3)
  ctx.fill()
  ctx.fillStyle = 'rgba(206,226,232,0.08)'
  rr(ctx, b.cx - 44, b.cy - 41, 78, 6, 3)
  ctx.fill()
  ctx.restore()
}

function drawNeck(ctx) {
  const n = GEO.neck
  ctx.save()
  // 玻璃管柱
  const g = ctx.createLinearGradient(n.x, 0, n.x + n.w, 0)
  g.addColorStop(0, 'rgba(212,236,240,0.20)')
  g.addColorStop(0.35, 'rgba(240,250,252,0.30)')
  g.addColorStop(1, 'rgba(170,200,208,0.16)')
  ctx.fillStyle = g
  rr(ctx, n.x, n.y, n.w, n.h, 4)
  ctx.fill()
  ctx.strokeStyle = 'rgba(196,222,228,0.55)'
  ctx.lineWidth = 1.2
  rr(ctx, n.x, n.y, n.w, n.h, 4)
  ctx.stroke()

  // 管内电极
  ctx.fillStyle = 'rgba(120,132,140,0.5)'
  rr(ctx, n.x + 12, n.y + 4, 5, n.h - 8, 2)
  ctx.fill()
  rr(ctx, n.x + n.w - 17, n.y + 4, 5, n.h - 8, 2)
  ctx.fill()

  // 红色标签带
  ctx.fillStyle = '#B2372B'
  rr(ctx, n.x - 2, n.y + 16, n.w + 4, 20, 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.9)'
  rr(ctx, n.x + 2, n.y + 21, n.w - 4, 2, 1)
  ctx.fill()
  rr(ctx, n.x + 2, n.y + 29, n.w - 4, 2, 1)
  ctx.fill()
  ctx.restore()
}

/* ---------------------------- 电子枪（泡内横臂） ---------------------------- */

function drawGun(ctx, st, live) {
  const gx = GEO.gunPort.x
  const gy = GEO.gunPort.y
  const tail = GEO.gunTail
  ctx.save()

  // 枪管（从泡内左侧伸到枪口）
  const g = ctx.createLinearGradient(0, gy - 8, 0, gy + 8)
  g.addColorStop(0, '#D3DBE0')
  g.addColorStop(0.34, '#AEB8BF')
  g.addColorStop(0.7, '#7E888F')
  g.addColorStop(1, '#4E585F')
  ctx.fillStyle = g
  rr(ctx, tail, gy - 8, gx - tail, 16, 3)
  ctx.fill()
  ctx.strokeStyle = 'rgba(32,40,46,0.55)'
  ctx.lineWidth = 1
  rr(ctx, tail, gy - 8, gx - tail, 16, 3)
  ctx.stroke()

  // 电极环
  for (const x of [tail + 8, tail + 18, tail + 28]) {
    ctx.fillStyle = '#B08348'
    rr(ctx, x, gy - 10, 5, 20, 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.28)'
    rr(ctx, x + 1, gy - 9, 2, 18, 1)
    ctx.fill()
  }

  // 枪口（朝右）
  ctx.fillStyle = '#2E373E'
  ctx.beginPath()
  ctx.moveTo(gx - 12, gy - 8)
  ctx.lineTo(gx + 1, gy - 4)
  ctx.lineTo(gx + 1, gy + 4)
  ctx.lineTo(gx - 12, gy + 8)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = 'rgba(20,26,30,0.5)'
  ctx.lineWidth = 1
  ctx.stroke()

  // 枪口辉光
  if (live) {
    const gl = ctx.createRadialGradient(gx + 2, gy, 1, gx + 2, gy, 12)
    gl.addColorStop(0, 'rgba(200,255,210,0.55)')
    gl.addColorStop(1, 'rgba(140,240,180,0)')
    ctx.fillStyle = gl
    ctx.beginPath()
    ctx.arc(gx + 2, gy, 12, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

/* ---------------------------- 电子束 ---------------------------- */

function drawBeam(ctx, st) {
  const path = beamPath(st)
  if (!path.on || path.pts.length < 3) return
  const b = GEO.bubble
  const bright = clamp(0.55 + 0.45 * (st.U - LZ.U_MIN) / (LZ.U_MAX - LZ.U_MIN), 0.45, 1)

  ctx.save()
  ctx.beginPath()
  ctx.arc(b.cx, b.cy, b.r - 2, 0, Math.PI * 2)
  ctx.clip()

  // 外层柔光
  ctx.strokeStyle = `rgba(120,240,170,${0.34 * bright})`
  ctx.lineWidth = 12
  ctx.beginPath()
  path.pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
  ctx.stroke()

  // 主线（视频里是绿色荧光）
  ctx.strokeStyle = `rgba(176,255,196,${0.98 * bright})`
  ctx.lineWidth = 4.6
  ctx.shadowColor = 'rgba(110,240,160,0.95)'
  ctx.shadowBlur = 14
  ctx.beginPath()
  path.pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
  ctx.stroke()
  ctx.shadowBlur = 0

  // 流动亮点
  const n = path.pts.length
  const phase = ((st.phase || 0) % 1 + 1) % 1
  for (let d = 0; d < 4; d += 1) {
    const idx = Math.floor(((phase + d / 4) % 1) * (n - 1))
    const p = path.pts[idx]
    const gr = ctx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, 6)
    gr.addColorStop(0, 'rgba(235,255,240,0.95)')
    gr.addColorStop(0.5, 'rgba(150,255,190,0.55)')
    gr.addColorStop(1, 'rgba(150,255,190,0)')
    ctx.fillStyle = gr
    ctx.beginPath()
    ctx.arc(p.x, p.y, 6, 0, Math.PI * 2)
    ctx.fill()
  }

  // 枪口亮点
  const g0 = path.pts[0]
  ctx.fillStyle = 'rgba(225,255,235,0.95)'
  ctx.beginPath()
  ctx.arc(g0.x, g0.y, 3.4, 0, Math.PI * 2)
  ctx.fill()

  // 弧末端荧光斑
  const gEnd = path.pts[path.pts.length - 1]
  const ge = ctx.createRadialGradient(gEnd.x, gEnd.y, 1, gEnd.x, gEnd.y, 10)
  ge.addColorStop(0, 'rgba(210,255,225,0.85)')
  ge.addColorStop(1, 'rgba(150,255,190,0)')
  ctx.fillStyle = ge
  ctx.beginPath()
  ctx.arc(gEnd.x, gEnd.y, 10, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function drawBubbleGlass(ctx) {
  const b = GEO.bubble
  ctx.save()
  const g = ctx.createRadialGradient(b.cx - 30, b.cy - 36, 6, b.cx, b.cy, b.r)
  g.addColorStop(0, 'rgba(255,255,255,0.08)')
  g.addColorStop(0.42, 'rgba(200,228,232,0.04)')
  g.addColorStop(0.82, 'rgba(140,175,185,0.06)')
  g.addColorStop(1, 'rgba(70,100,110,0.18)')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(b.cx, b.cy, b.r, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = 'rgba(206,232,236,0.66)'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.arc(b.cx, b.cy, b.r, 0, Math.PI * 2)
  ctx.stroke()

  // 高光（视频里泡上有两处亮反光）
  ctx.fillStyle = 'rgba(255,255,255,0.26)'
  ctx.beginPath()
  ctx.ellipse(b.cx - 36, b.cy - 44, 24, 12, -0.6, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.18)'
  ctx.beginPath()
  ctx.ellipse(b.cx - 52, b.cy + 16, 10, 22, -0.3, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/* ---------------------------- 认识器材标注 ---------------------------- */

function drawCallouts(ctx) {
  const marks = [
    { n: 1, x: 262, y: 326 },
    { n: 2, x: 372, y: 210 },
    { n: 3, x: 150, y: 300 },
    { n: 4, x: 225, y: 470 },
    { n: 5, x: 311, y: 470 },
    { n: 6, x: 397, y: 470 },
  ]
  ctx.save()
  for (const m of marks) {
    ctx.fillStyle = 'rgba(30,107,59,0.94)'
    ctx.beginPath()
    ctx.arc(m.x, m.y, 11, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.arc(m.x, m.y, 11, 0, Math.PI * 2)
    ctx.stroke()
    T(ctx, String(m.n), m.x, m.y + 4.4, {
      size: 11, color: '#FFFFFF', align: 'center', bold: true,
    })
  }
  ctx.restore()
}
