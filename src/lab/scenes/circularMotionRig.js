/**
 * circularMotionRig.js — 「圆周运动与向心力」共享写实画法
 *   Tab1 暗场（抖音风：深灰 + 暖橙实验台）与 Tab2 亮色（PhET/NB 风：浅蓝灰网格 + 浅木实验台）共用。
 *
 * 设计坐标：基准 700×500（与 newtonThirdRig / energyRig 同源），实际按 min(h/500, w/700) 缩放。
 * 桌面线 CM_DESK_Y = 122；向心力演示器（人教版必修二 图 6.2-4）落在桌面上，略带俯视的透视：
 *   - 底座：天蓝色铸铁（两拱脚 + 中梁，梁下白色大传动轮 + 黑色手摇柄随 ω_A 转动）
 *   - 左右两座三层变速塔轮（椭圆盘 rx = 22 / 16.5 / 11），皮带连在档位对应的两级轮缘上
 *   - 左右立柱：标尺筒（红白等分格 0–16 格，bandH = 4.4 px/格）+ 黑色弹簧测力套筒（随格数下降、上方露格）+ 银白弹簧
 *   - 旋转臂（长槽 A / 短槽 B）：沿椭圆轨道绕轴旋转，小球（钢球 / 铝球）在轨道上环绕
 *   - 球心可选画向心力箭头（红，指向轴心）
 * 世界坐标：半径 r(m) → 像素 ppc = CM_PPM = 250 px/m（r 0.06→15 px、0.12→30 px、0.18→45 px）；
 *           轨道椭圆短半轴 b = a × CM_ORBIT_K（0.30）。
 * 颜色语义：向心力红 #E0483E、速度绿 #2E7D32、半径橙 #E65100；左球 A 蓝标 #2F7FE0、右球 B 橙标 #E08A2F。
 */
import { rr, txt, FONT, MONO } from './densityRig.js'
import {
  BALL_NAME, R_SHORT, MAX_CELLS, fmtCells,
} from './circularMotionModel.js'

export const CM_PANEL_W = 300
export const CM_DESK_Y = 122
export const CM_PPM = 250 // px / m
export const CM_ORBIT_K = 0.30 // 轨道椭圆 短半轴 / 长半轴
export const CM_BAND_H = 4.4 // px / 格（0–16 格 → 70.4 px）
export const CM_SCALE_H = MAX_CELLS * CM_BAND_H
export const CM_COL_HALF = 6.5 // 标尺带宽的一半

export const CM_ORDER = ['stand', 'pulleys', 'arms', 'balls']
export const CM_PART_NAME = {
  stand: '向心力演示器主机（底座 + 手柄 + 传动轮）',
  pulleys: '变速塔轮 ×2 + 皮带',
  arms: '长槽 / 短槽 + 横臂挡板 + 标尺套筒',
  balls: '小球（钢球 / 铝球）',
}

export const CM_COL = {
  force: '#E0483E', vel: '#2E7D32', radius: '#E65100',
  colA: '#2F7FE0', colB: '#E08A2F',
  bandRed: '#D32F2F', bandWhite: '#FAFAFA',
  baseHi: '#54BDDB', base: '#3FA9C9', baseLo: '#277F9D', baseTop: '#86D3E6',
  metalHi: '#5B7684', metal: '#37474F', metalLo: '#1E272C', rim: '#90A4AE',
}

export function circularLayout(w, h) {
  const k = Math.min(h / 500, w / 700) || 1
  const W = w / k
  const H = h / k
  return { k, W, H, left: -W / 2, right: W / 2, top: -H / 2, bottom: H / 2 }
}

/** 舞台几何：面板列（右 300 px）+ 演示器舞台（居中） */
export function cmGeom(L, { panel = true, panelW = CM_PANEL_W } = {}) {
  const panelX = L.right - 16 - panelW
  const x0 = L.left + 14
  const stageRight = panel ? panelX - 14 : L.right - 16
  const stageW = stageRight - x0
  const cx = (x0 + stageRight) / 2
  const deskY = CM_DESK_Y
  const ppc = CM_PPM
  const axisSep = Math.min(168, Math.max(118, stageW * 0.42))
  const xAL = cx - axisSep / 2
  const xAR = cx + axisSep / 2
  const yArm = deskY - 84 // 旋转臂 / 轨道平面
  const yS = deskY - 232 // 标尺顶
  const halfBase = axisSep / 2 + 40
  return {
    panelX, panelW, x0, stageRight, stageW, cx, deskY, ppc, axisSep, xAL, xAR,
    yArm, yS, bandH: CM_BAND_H, maxCells: MAX_CELLS, halfBase,
  }
}

/* ================================================================== */
/* 背景（与 newtonThirdRig 同一套质感）                                 */
/* ================================================================== */
export function drawCMDarkRoom(ctx, L) {
  ctx.save()
  const g = ctx.createLinearGradient(0, L.top, 0, L.bottom)
  g.addColorStop(0, '#3E444B'); g.addColorStop(0.55, '#31373D'); g.addColorStop(1, '#252A2F')
  ctx.fillStyle = g; ctx.fillRect(L.left, L.top, L.W, L.H)
  const rg = ctx.createRadialGradient(0, CM_DESK_Y - 80, 10, 0, CM_DESK_Y - 80, 430)
  rg.addColorStop(0, 'rgba(255,214,150,0.11)'); rg.addColorStop(1, 'rgba(255,214,150,0)')
  ctx.fillStyle = rg; ctx.fillRect(L.left, L.top, L.W, L.H)
  const T = CM_DESK_Y
  const tg = ctx.createLinearGradient(0, T - 5, 0, T + 3)
  tg.addColorStop(0, '#FFC163'); tg.addColorStop(1, '#F09A33')
  ctx.fillStyle = tg; rr(ctx, L.left, T - 5, L.W, 8.6, 2); ctx.fill()
  const eg = ctx.createLinearGradient(0, T + 3, 0, T + 16)
  eg.addColorStop(0, '#E0861F'); eg.addColorStop(1, '#C56C12')
  ctx.fillStyle = eg; ctx.fillRect(L.left, T + 3.4, L.W, 12)
  const fg = ctx.createLinearGradient(0, T + 15, 0, L.bottom)
  fg.addColorStop(0, '#8E4F12'); fg.addColorStop(0.2, '#6E3C0E'); fg.addColorStop(1, '#3A2108')
  ctx.fillStyle = fg; ctx.fillRect(L.left, T + 15.4, L.W, Math.max(0, L.bottom - T - 15.4))
  ctx.fillStyle = 'rgba(255,255,255,0.32)'; ctx.fillRect(L.left, T - 4.2, L.W, 1.2)
  ctx.restore()
}

export function drawCMLightRoom(ctx, L) {
  const g = ctx.createLinearGradient(0, L.top, 0, L.bottom)
  g.addColorStop(0, '#F3F7FB'); g.addColorStop(0.55, '#E6EEF6'); g.addColorStop(1, '#D8E4F0')
  ctx.fillStyle = g; ctx.fillRect(L.left, L.top, L.W, L.H)
  ctx.save()
  ctx.strokeStyle = 'rgba(120,144,156,0.11)'; ctx.lineWidth = 0.8
  for (let x = L.left + 40; x < L.right; x += 40) { ctx.beginPath(); ctx.moveTo(x, L.top); ctx.lineTo(x, L.bottom); ctx.stroke() }
  for (let y = L.top + 40; y < L.bottom; y += 40) { ctx.beginPath(); ctx.moveTo(L.left, y); ctx.lineTo(L.right, y); ctx.stroke() }
  ctx.restore()
  const T = CM_DESK_Y
  ctx.fillStyle = '#C7D5E3'; ctx.fillRect(L.left, T + 14, L.W, Math.max(0, L.bottom - T - 14))
  const tg = ctx.createLinearGradient(0, T - 8, 0, T + 2)
  tg.addColorStop(0, '#F5ECDC'); tg.addColorStop(1, '#E4D5BD')
  ctx.fillStyle = tg; rr(ctx, L.left, T - 8, L.W, 10, 2); ctx.fill()
  const eg = ctx.createLinearGradient(0, T + 2, 0, T + 10)
  eg.addColorStop(0, '#DAC9AC'); eg.addColorStop(1, '#C5B190')
  ctx.fillStyle = eg; rr(ctx, L.left, T + 2, L.W, 8, 2); ctx.fill()
  ctx.fillStyle = '#B4A07E'; ctx.fillRect(L.left, T + 10, L.W, 5)
  ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(L.left + 4, T - 7.2, L.W - 8, 1.4)
}

/* ================================================================== */
/* 通用小工具                                                          */
/* ================================================================== */
/** 任意方向箭头：(x0,y0) → (x1,y1) */
export function drawCMArrow(ctx, x0, y0, x1, y1, col, lw = 2.2, head = 8) {
  const dx = x1 - x0
  const dy = y1 - y0
  const len = Math.hypot(dx, dy)
  if (len < 2) return
  const ux = dx / len
  const uy = dy / len
  const hl = Math.min(head, len * 0.62)
  ctx.save()
  ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 - ux * hl * 0.75, y1 - uy * hl * 0.75); ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x1 - ux * hl - uy * hl * 0.46, y1 - uy * hl + ux * hl * 0.46)
  ctx.lineTo(x1 - ux * hl + uy * hl * 0.46, y1 - uy * hl - ux * hl * 0.46)
  ctx.closePath(); ctx.fill()
  ctx.restore()
}

/** 弹簧（竖直方向锯齿）：中心 x，从 y0 到 y1，振幅 amp，圈数 turns */
export function drawCoilV(ctx, x, y0, y1, amp = 5, turns = 7, col = '#CFD8DC', lw = 1.5) {
  const len = y1 - y0
  if (len < 6) return
  const n = Math.max(2, Math.round(turns)) * 2
  ctx.save()
  ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(x, y0)
  for (let i = 1; i <= n; i += 1) {
    const v = i / (n + 1)
    ctx.lineTo(x + (i % 2 ? amp : -amp), y0 + len * v)
  }
  ctx.lineTo(x, y1)
  ctx.stroke(); ctx.restore()
}

/** 像素位置：小球在椭圆轨道上的投影（θ 弧度；sinθ > 0 → 远侧/上半） */
export function cmBallPos(G, axisX, r, ang) {
  const a = r * G.ppc
  return { x: axisX + a * Math.cos(ang), y: G.yArm - a * CM_ORBIT_K * Math.sin(ang), a }
}

/** 变速塔轮三层台阶：半径（px）与高度偏移（相对 deskY 的像素，自下而上） */
const TOWER_STEPS = [
  { r: 22, dy: -62 },
  { r: 16.5, dy: -67 },
  { r: 11, dy: -72 },
]
/** 档位 → [左台阶下标, 右台阶下标]：半径比 = 左 : 右 */
function gearSteps(gear) {
  if (gear === 'left2') return [0, 2]
  if (gear === 'right2') return [2, 0]
  return [1, 1]
}

/* ================================================================== */
/* 部件 ① 主机底座（含手摇柄 + 传动轮）                                  */
/* ================================================================== */
function drawStand(ctx, G, { dark = false, crank = 0 } = {}) {
  const { cx, deskY, halfBase, axisSep } = G
  ctx.save()
  // 桌面接触阴影
  ctx.fillStyle = dark ? 'rgba(0,0,0,0.34)' : 'rgba(40,62,84,0.14)'
  ctx.beginPath(); ctx.ellipse(cx, deskY + 1, halfBase + 6, 4.2, 0, 0, Math.PI * 2); ctx.fill()
  // 两只拱形脚
  const legGrad = ctx.createLinearGradient(0, deskY - 26, 0, deskY)
  legGrad.addColorStop(0, CM_COL.base); legGrad.addColorStop(1, CM_COL.baseLo)
  ctx.fillStyle = legGrad
  rr(ctx, cx - halfBase + 2, deskY - 26, 26, 25, 6); ctx.fill()
  rr(ctx, cx + halfBase - 28, deskY - 26, 26, 25, 6); ctx.fill()
  ctx.fillStyle = dark ? 'rgba(0,0,0,0.22)' : 'rgba(20,60,80,0.18)'
  rr(ctx, cx - halfBase + 2, deskY - 26, 26, 5, 4); ctx.fill()
  rr(ctx, cx + halfBase - 28, deskY - 26, 26, 5, 4); ctx.fill()
  // 中梁（主机身）
  const g = ctx.createLinearGradient(0, deskY - 58, 0, deskY - 20)
  g.addColorStop(0, CM_COL.baseHi); g.addColorStop(0.42, CM_COL.base); g.addColorStop(1, CM_COL.baseLo)
  ctx.fillStyle = g
  rr(ctx, cx - halfBase, deskY - 56, halfBase * 2, 38, 7); ctx.fill()
  // 顶面（略俯视 → 一条浅色高光顶面）
  ctx.fillStyle = CM_COL.baseTop
  rr(ctx, cx - halfBase + 2, deskY - 61, halfBase * 2 - 4, 9, 4.5); ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.35)'
  rr(ctx, cx - halfBase + 6, deskY - 60.2, halfBase * 2 - 12, 2.2, 1.1); ctx.fill()
  // 白色大传动轮（梁下）+ 黑色手摇柄
  const wx = cx + axisSep * 0.20
  const wy = deskY - 14
  ctx.fillStyle = '#ECEFF1'
  ctx.beginPath(); ctx.ellipse(wx, wy, 10.5, 5.2, 0, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = '#90A4AE'; ctx.lineWidth = 1; ctx.stroke()
  ctx.fillStyle = '#37474F'
  ctx.beginPath(); ctx.arc(wx, wy, 2.4, 0, Math.PI * 2); ctx.fill()
  const kx = wx + 15 * Math.cos(crank)
  const ky = wy + 5.2 + 4.4 * Math.sin(crank)
  ctx.strokeStyle = '#263238'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(kx, ky); ctx.stroke()
  ctx.fillStyle = '#11181C'
  ctx.beginPath(); ctx.arc(kx, ky, 3, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = '#607D8B'; ctx.lineWidth = 0.9; ctx.stroke()
  ctx.restore()
}

/* ================================================================== */
/* 部件 ② 变速塔轮 ×2 + 皮带                                             */
/* ================================================================== */
function drawTower(ctx, x, { ang = 0, hiIdx = 1, dark = false } = {}) {
  TOWER_STEPS.forEach((st, i) => {
    const cy = CM_DESK_Y + st.dy
    const g = ctx.createLinearGradient(0, cy - st.r * 0.3, 0, cy + st.r * 0.3)
    g.addColorStop(0, '#546E7A'); g.addColorStop(0.5, '#37474F'); g.addColorStop(1, '#1E272C')
    ctx.fillStyle = g
    ctx.beginPath(); ctx.ellipse(x, cy, st.r, st.r * 0.3, 0, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = i === hiIdx ? '#B0BEC5' : (dark ? '#607D8B' : '#78909C')
    ctx.lineWidth = i === hiIdx ? 1.4 : 0.9
    ctx.stroke()
    // 轮缘槽线
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 0.8
    ctx.beginPath(); ctx.ellipse(x, cy, st.r * 0.74, st.r * 0.22, 0, 0, Math.PI * 2); ctx.stroke()
  })
  // 转动标记点（在所用台阶上随 ang 旋转）
  const st = TOWER_STEPS[hiIdx]
  const cy = CM_DESK_Y + st.dy
  ctx.fillStyle = '#ECEFF1'
  ctx.beginPath(); ctx.arc(x + st.r * 0.8 * Math.cos(ang), cy + st.r * 0.24 * Math.sin(ang), 1.6, 0, Math.PI * 2); ctx.fill()
}

function drawBelt(ctx, G, gear, angA) {
  const [iL, iR] = gearSteps(gear)
  const sL = TOWER_STEPS[iL]
  const sR = TOWER_STEPS[iR]
  const yL = CM_DESK_Y + sL.dy
  const yR = CM_DESK_Y + sR.dy
  const { xAL, xAR } = G
  ctx.save()
  ctx.strokeStyle = '#1B2125'; ctx.lineWidth = 3.2; ctx.lineCap = 'round'
  // 两条外公切线
  ctx.beginPath()
  ctx.moveTo(xAL, yL - sL.r * 0.3 - 1.4); ctx.lineTo(xAR, yR - sR.r * 0.3 - 1.4); ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(xAL, yL + sL.r * 0.3 + 1.4); ctx.lineTo(xAR, yR + sR.r * 0.3 + 1.4); ctx.stroke()
  // 绕轮缘
  ctx.lineWidth = 2.4
  ctx.beginPath(); ctx.ellipse(xAL, yL, sL.r + 1.2, sL.r * 0.3 + 1.2, 0, 0, Math.PI * 2); ctx.stroke()
  ctx.beginPath(); ctx.ellipse(xAR, yR, sR.r + 1.2, sR.r * 0.3 + 1.2, 0, 0, Math.PI * 2); ctx.stroke()
  // 皮带上的白色跑动标记（左轮缘处）
  const bx = xAL + (sL.r + 1.2) * Math.cos(angA * 0.8)
  const by = yL - (sL.r * 0.3 + 1.2) * Math.sin(angA * 0.8)
  ctx.fillStyle = '#FFD54F'
  ctx.beginPath(); ctx.arc(bx, by, 1.7, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
}

function drawPulleys(ctx, G, o) {
  const { gear, angA } = o
  const [iL, iR] = gearSteps(gear)
  drawTower(ctx, G.xAL, { ang: angA, hiIdx: iL, dark: o.dark })
  drawTower(ctx, G.xAR, { ang: angA * (TOWER_STEPS[iL].r / TOWER_STEPS[iR].r), hiIdx: iR, dark: o.dark })
  drawBelt(ctx, G, gear, angA)
}

/* ================================================================== */
/* 部件 ③ 立柱（标尺 + 套筒 + 弹簧）+ 旋转臂                             */
/* ================================================================== */
function drawColumn(ctx, G, x, { cells = 0, ang = 0, kind = 'A', dark = false, r = 0.06 } = {}) {
  const { yS, yArm, bandH } = G
  const yBot = yS + CM_SCALE_H
  ctx.save()
  // 立柱（深灰细杆）
  ctx.fillStyle = dark ? '#546E7A' : '#607D8B'
  ctx.fillRect(x - 2.2, yS, 4.4, yArm - yS)
  // 标尺红白等分格（0–16 格，自上而下）
  for (let i = 0; i < MAX_CELLS; i += 1) {
    const y = yS + i * bandH
    ctx.fillStyle = i % 2 === 0 ? CM_COL.bandRed : CM_COL.bandWhite
    ctx.fillRect(x - CM_COL_HALF, y, CM_COL_HALF * 2, bandH)
    ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 0.4
    ctx.strokeRect(x - CM_COL_HALF, y, CM_COL_HALF * 2, bandH)
  }
  // 标尺顶部小帽
  ctx.fillStyle = '#263238'
  rr(ctx, x - 8, yS - 4.6, 16, 5, 2); ctx.fill()
  // 黑色弹簧测力套筒：顶边在 yS + cells·bandH，随格数下降（上方露出红白格）
  const c = Math.max(0, Math.min(MAX_CELLS, cells))
  const sTop = yS + c * bandH
  const sBot = yBot + 6
  if (sBot - sTop > 3) {
    const g = ctx.createLinearGradient(x - 8.5, 0, x + 8.5, 0)
    g.addColorStop(0, '#546E7A'); g.addColorStop(0.3, '#37474F'); g.addColorStop(0.7, '#21282D'); g.addColorStop(1, '#15191C')
    ctx.fillStyle = g
    rr(ctx, x - 8.5, sTop, 17, sBot - sTop, 3.2); ctx.fill()
    ctx.strokeStyle = '#607D8B'; ctx.lineWidth = 0.8; ctx.stroke()
    ctx.fillStyle = 'rgba(255,255,255,0.16)'
    rr(ctx, x - 5.5, sTop + 2, 2, Math.max(0, sBot - sTop - 4), 1); ctx.fill()
    // 套筒上沿高光线
    ctx.fillStyle = '#B0BEC5'
    rr(ctx, x - 8, sTop + 0.6, 16, 1.6, 0.8); ctx.fill()
  }
  // 银白弹簧（套筒下方 → 横臂上方）
  drawCoilV(ctx, x, sBot + 1, yArm - 4, 5.2, 7, dark ? '#CFD8DC' : '#90A4AE', 1.5)
  // 轴心套（横臂处）
  ctx.fillStyle = '#263238'
  ctx.beginPath(); ctx.ellipse(x, yArm, 7.4, 3.1, 0, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = '#90A4AE'; ctx.lineWidth = 0.9; ctx.stroke()
  ctx.restore()

  // 旋转臂（长槽 A：u ∈ [−0.035, 0.205]；短槽 B：u ∈ [−0.035, 0.085]）
  const u0 = -0.035
  const u1 = kind === 'A' ? 0.205 : 0.085
  const px = (u) => x + u * G.ppc * Math.cos(ang)
  const py = (u) => yArm - u * G.ppc * CM_ORBIT_K * Math.sin(ang)
  ctx.save()
  ctx.strokeStyle = dark ? '#78909C' : '#455A64'
  ctx.lineWidth = 4.6; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(px(u0), py(u0)); ctx.lineTo(px(u1), py(u1)); ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1.2
  ctx.beginPath(); ctx.moveTo(px(u0), py(u0) - 0.9); ctx.lineTo(px(u1), py(u1) - 0.9); ctx.stroke()
  // 长槽孔位（0.06 / 0.12 / 0.18 m）
  if (kind === 'A') {
    const holes = [0.06, 0.12, 0.18]
    holes.forEach((hh) => {
      const nearHole = Math.abs(hh - r) < 1e-6
      ctx.fillStyle = nearHole ? '#FFD54F' : '#B0BEC5'
      ctx.strokeStyle = '#263238'; ctx.lineWidth = 0.7
      ctx.beginPath(); ctx.arc(px(hh), py(hh), nearHole ? 2 : 1.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
    })
  } else {
    ctx.fillStyle = '#B0BEC5'
    ctx.beginPath(); ctx.arc(px(R_SHORT), py(R_SHORT), 1.6, 0, Math.PI * 2); ctx.fill()
  }
  ctx.restore()
}

/* ================================================================== */
/* 小球 + 向心力箭头                                                    */
/* ================================================================== */
function drawBall(ctx, x, y, { kind = 'steel', label = '', ring = '#2F7FE0', dark = false } = {}) {
  const r = 6.2
  ctx.save()
  // 外圈标识色（A 蓝 / B 橙）
  ctx.beginPath(); ctx.arc(x, y, r + 2.2, 0, Math.PI * 2)
  ctx.fillStyle = dark ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.85)'; ctx.fill()
  ctx.strokeStyle = ring; ctx.lineWidth = 1.5; ctx.stroke()
  // 球体
  const g = ctx.createRadialGradient(x - 2.2, y - 2.4, 0.6, x, y, r)
  if (kind === 'steel') {
    g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.35, '#CFD8DC'); g.addColorStop(0.8, '#78909C'); g.addColorStop(1, '#37474F')
  } else {
    g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.45, '#E3E8EB'); g.addColorStop(0.85, '#B0BEC5'); g.addColorStop(1, '#78909C')
  }
  ctx.fillStyle = g
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = 'rgba(38,50,56,0.55)'; ctx.lineWidth = 0.8; ctx.stroke()
  if (label) {
    txt(ctx, label, x, y - r - 6.5, { color: dark ? '#FFFFFF' : '#263238', fs: 8.4, weight: 900, align: 'center', font: MONO })
  }
  ctx.restore()
}

/* ================================================================== */
/* 总装：向心力演示器                                                    */
/* ================================================================== */
/**
 * o = { theme:'dark'|'light', parts:{stand,pulleys,arms,balls}|null, gear, mAKey, mBKey, rA,
 *       angA, angB, cellsA, cellsB, showForce, showLabels, showCells, ballTags }
 */
export function drawCMApparatus(ctx, G, o = {}) {
  const {
    theme = 'dark', parts = null, gear = 'same', mAKey = 'steel', mBKey = 'steel', rA = 0.06,
    angA = 0, angB = 0, cellsA = 0, cellsB = 0,
    showForce = false, showLabels = true, showCells = true,
  } = o
  const dark = theme === 'dark'
  const P = parts || { stand: true, pulleys: true, arms: true, balls: true }
  const { xAL, xAR, yArm, yS, ppc } = G
  const rB = R_SHORT

  if (P.stand) drawStand(ctx, G, { dark, crank: angA })
  if (P.pulleys) drawPulleys(ctx, G, { dark, gear, angA })

  const sides = [
    { x: xAL, kind: 'A', r: rA, ang: angA, cells: cellsA, mKey: mAKey, ring: CM_COL.colA },
    { x: xAR, kind: 'B', r: rB, ang: angB, cells: cellsB, mKey: mBKey, ring: CM_COL.colB },
  ]

  if (P.arms) {
    sides.forEach((s) => {
      // 轨道椭圆（虚线）
      const a = s.r * ppc
      ctx.save()
      ctx.setLineDash([3, 3])
      ctx.strokeStyle = dark ? 'rgba(255,255,255,0.26)' : 'rgba(60,86,108,0.32)'
      ctx.lineWidth = 1
      ctx.beginPath(); ctx.ellipse(s.x, yArm, a, a * CM_ORBIT_K, 0, 0, Math.PI * 2); ctx.stroke()
      ctx.restore()
      drawColumn(ctx, G, s.x, { cells: s.cells, ang: s.ang, kind: s.kind, dark, r: s.r })
    })
  }

  if (P.balls) {
    sides.forEach((s) => {
      const p = cmBallPos(G, s.x, s.r, s.ang)
      drawBall(ctx, p.x, p.y, { kind: s.mKey, ring: s.ring, dark, label: '' })
      if (showForce && s.cells > 0.02) {
        // 向心力：从球心指向轴心 (s.x, yArm)
        const dx = s.x - p.x
        const dy = yArm - p.y
        const d = Math.hypot(dx, dy) || 1
        const len = 13 + Math.min(1, s.cells / MAX_CELLS) * 30
        drawCMArrow(ctx, p.x, p.y, p.x + (dx / d) * len, p.y + (dy / d) * len, CM_COL.force, 2.1, 7.4)
      }
    })
  }

  if (showLabels) {
    const lA = `A ${BALL_NAME[mAKey]} · r ${rA.toFixed(2)} m`
    const lB = `B ${BALL_NAME[mBKey]} · r ${rB.toFixed(2)} m`
    txt(ctx, lA, xAL, yS - 14, { color: dark ? '#E3F2FD' : '#1B3A57', fs: 8.4, weight: 800, align: 'center' })
    txt(ctx, lB, xAR, yS - 14, { color: dark ? '#E3F2FD' : '#1B3A57', fs: 8.4, weight: 800, align: 'center' })
  }
  if (showCells) {
    txt(ctx, `${fmtCells(cellsA)} 格`, xAL - CM_COL_HALF - 2, yS + 15, { color: dark ? '#FF8A80' : '#C62828', fs: 10.6, weight: 900, align: 'right', font: MONO })
    txt(ctx, `${fmtCells(cellsB)} 格`, xAR + CM_COL_HALF + 2, yS + 15, { color: dark ? '#FF8A80' : '#C62828', fs: 10.6, weight: 900, align: 'left', font: MONO })
  }
}

/** 装配 ghost 框（按部件） */
export function cmGhostBox(G, key) {
  const { xAL, xAR, x0, stageRight, deskY, yS, yArm, halfBase } = G
  const stageMid = (x0 + stageRight) / 2
  const half = Math.min(halfBase + 6, (stageRight - x0) / 2 - 4)
  if (key === 'stand') return { x: stageMid - half, y: deskY - 64, w: half * 2, h: 66 }
  if (key === 'pulleys') return { x: xAL - 30, y: deskY - 82, w: xAR - xAL + 60, h: 28 }
  if (key === 'arms') return { x: xAL - 26, y: yS - 10, w: xAR - xAL + 52, h: yArm + 8 - (yS - 10) }
  return { x: xAL - 50, y: yArm - 24, w: xAR - xAL + 100, h: 44 } // balls
}

/* ================================================================== */
/* Tab1 小图：F–ω² / F–r（过原点直线 + 数据点）                          */
/* ================================================================== */
/**
 * pts: [{x, y, shown, label}]；xMax/yMax 轴上限；xTicks/yTicks 显示刻度 [{v, t}]
 */
export function drawCMChart(ctx, x, y, w, h, {
  title = '', sub = '', xLabel = '', yLabel = '', pts = [], xMax = 1, yMax = 1,
  xTicks = [], yTicks = [], dark = false,
} = {}) {
  ctx.save()
  rr(ctx, x, y, w, h, 10)
  ctx.fillStyle = dark ? 'rgba(28,33,38,0.9)' : 'rgba(255,255,255,0.97)'
  ctx.fill()
  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.14)' : '#DDE5ED'; ctx.lineWidth = 1; ctx.stroke()
  ctx.restore()
  const fg = dark ? '#ECEFF1' : '#263238'
  const fg2 = dark ? '#B0BEC5' : '#607D8B'
  txt(ctx, title, x + 10, y + 13.5, { color: fg, fs: 9.6, weight: 900 })
  if (sub) txt(ctx, sub, x + w - 10, y + 13.5, { color: fg2, fs: 8, weight: 800, align: 'right', font: MONO })
  const ox = x + 34
  const oy = y + h - 18
  const pw = w - 46
  const ph = h - 44
  // 轴
  ctx.save()
  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.5)' : '#90A4AE'; ctx.lineWidth = 1.1
  ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + pw, oy); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox, oy - ph); ctx.stroke()
  ctx.restore()
  // 刻度
  xTicks.forEach((t) => {
    const tx = ox + (t.v / xMax) * pw
    ctx.save(); ctx.strokeStyle = dark ? 'rgba(255,255,255,0.4)' : '#B0BEC5'; ctx.lineWidth = 0.9
    ctx.beginPath(); ctx.moveTo(tx, oy - 2.5); ctx.lineTo(tx, oy + 2.5); ctx.stroke(); ctx.restore()
    txt(ctx, t.t, tx, oy + 9, { color: fg2, fs: 7.4, weight: 700, align: 'center', font: MONO })
  })
  yTicks.forEach((t) => {
    const ty = oy - (t.v / yMax) * ph
    ctx.save(); ctx.strokeStyle = dark ? 'rgba(255,255,255,0.4)' : '#B0BEC5'; ctx.lineWidth = 0.9
    ctx.beginPath(); ctx.moveTo(ox - 2.5, ty); ctx.lineTo(ox + 2.5, ty); ctx.stroke(); ctx.restore()
    txt(ctx, t.t, ox - 5, ty + 2.6, { color: fg2, fs: 7.4, weight: 700, align: 'right', font: MONO })
  })
  txt(ctx, xLabel, ox + pw, oy + 9.4, { color: fg2, fs: 7.6, weight: 800, align: 'right' })
  txt(ctx, yLabel, ox + 4, oy - ph - 3, { color: fg2, fs: 7.6, weight: 800, align: 'left' })
  // 过原点直线（连到已显示的最大点）
  const shown = pts.filter((p) => p.shown !== false)
  if (shown.length >= 1) {
    const far = shown.reduce((m, p) => (p.x > m.x ? p : m), shown[0])
    ctx.save()
    ctx.strokeStyle = dark ? '#FFB74D' : '#E65100'; ctx.lineWidth = 1.4
    ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + (far.x / xMax) * pw, oy - (far.y / yMax) * ph); ctx.stroke()
    ctx.restore()
  }
  // 数据点
  pts.forEach((p) => {
    if (p.shown === false) return
    const px = ox + (p.x / xMax) * pw
    const py = oy - (p.y / yMax) * ph
    ctx.save()
    ctx.beginPath(); ctx.arc(px, py, 3.6, 0, Math.PI * 2)
    ctx.fillStyle = p.color || '#E0483E'; ctx.fill()
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.2; ctx.stroke()
    ctx.restore()
    if (p.label) txt(ctx, p.label, px, py - 7, { color: fg, fs: 7.8, weight: 900, align: 'center', font: MONO })
  })
}

export { rr, txt, FONT, MONO }