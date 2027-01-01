/**
 * energyRig.js — 验证机械能守恒定律 共享写实画法（力学第 19 项 · 高中力学）
 *
 * 对标 NB（NOBOOK「验证机械能守恒定律」）+ 人教 2019 必修二 P95–97 装置图：
 *   深灰暗场 + 橙色实验桌 + 长杆铁架台（立杆 95 cm、底座 24×10 cm）
 *   + 竖直固定在铁架台上的电磁打点计时器（13×12 cm，银灰机壳 + 红黑接线柱 + 顶部限位孔）
 *   + 学生电源（黑面板 + 红黑接线柱 + 红黑导线连续画到计时器，无断点）
 *   + 竖向白色纸带（宽 6 px，有意加宽；长 40 cm 按 3 px/cm）+ 点迹（锚在限位孔生成、随纸带下移）
 *   + 银色重锤（Ø 3.5 × 5 cm 圆柱 + 挂夹）+ 毫米刻度尺（主视图 0–30 cm；放大读数条自适应 1 mm ≈ 1 px）。
 * 设计基准：纵 500 px（y −250..250），横 ≥ 640 px 随画布自适应；E_PPC = 300 px/m = 3 px/cm。
 * 所有物理量来自 energyModel.js；Tab1 / Tab2 共用本文件。
 */
import { rr, txt, FONT, MONO } from './densityRig'
import { TAPE_DOTS, T_DOT } from './energyModel'

/* 画布 UI 文字倍率（仅 Tab1 宽屏手机横屏设为 1.5；Tab2 与桌面恒 1）。
   只作用于读数条/图像/对比条/读数卡/状态条/标签等 UI 文字，
   器材自身的写实标注保持原尺寸，避免电源小机壳内文字与旋钮相碰。 */
let UI_SCALE = 1
export function setEnergyTextScale(v) { UI_SCALE = v > 1 ? v : 1 }
function etxt(ctx, text, x, y, o = {}) {
  return txt(ctx, text, x, y, { ...o, fs: (o.fs ?? 10) * UI_SCALE })
}

export const E_PPC = 300 // px / m = 3 px / cm
export const E_BASE_W = 640
export const E_BASE_H = 500
export const E_PARTS = ['stand', 'ticker', 'supply', 'tape', 'weight', 'ruler']
export const E_PART_NAME = { stand: '铁架台', ticker: '打点计时器', supply: '学生电源', tape: '纸带', weight: '重锤', ruler: '毫米刻度尺' }

export const E_Y = {
  HOLE: -104, // 限位孔 / 打点处 y（纸带从这里向下被拖走）
  TICKER_T: -112, TICKER_B: -76, TICKER_W: 39,
  TAPE_TOP0: -194, // 纸带上端（手提出口）初始 y：限位孔上方 30 cm
  CLIP0: -74, // 重锤挂夹初始 y：限位孔下方 10 cm
  TAPE_H: 120, TAPE_W: 6,
  TABLE: 176, ROD_TOP: -110,
  PSU_W: 88, PSU_H: 46,
}

/** 自适应布局：纵向恒 500 设计高，横向 W ≥ 640（更宽时两端留白更大） */
export function energyLayout(w, h) {
  const k = Math.min(h / E_BASE_H, w / E_BASE_W) || 1
  const W = w / k
  const H = h / k
  return { W, H, k, left: -W / 2, right: W / 2, top: -H / 2, bottom: H / 2 }
}

/** 场景关键锚点：xs 立杆 x、xt 纸带/计时器中心 x、psuX 电源左沿、panelX 右侧面板左沿 */
export function eGeom(L) {
  // 宽屏手机横屏（Tab1 专有）：把整套器材从左上角移到文字区右侧；同时保证器材右侧标注
  //（重锤/刻度尺/电源等）不会被右侧白色信息面板裁掉（右侧最远标注约在 xs+117）
  const xs = L.tab1Wide && L.panelX != null
    ? Math.min(L.left + (L.panelX - L.left) * 0.745, L.panelX - 134)
    : L.left + 136
  const xt = xs + 30
  const psuX = xs - 126
  return {
    xs, xt, psuX, psuY: E_Y.TABLE - 1 - E_Y.PSU_H,
    panelX: L.right - 316, panelW: 300,
  }
}

export function eGhostBox(L, part) {
  const G = eGeom(L)
  switch (part) {
    case 'stand': return { x: G.xs - 46, y: E_Y.ROD_TOP - 18, w: 92, h: E_Y.TABLE - E_Y.ROD_TOP + 8 }
    case 'ticker': return { x: G.xt - 25, y: E_Y.TICKER_T - 16, w: 50, h: 58 }
    case 'supply': return { x: G.psuX - 5, y: G.psuY - 5, w: E_Y.PSU_W + 10, h: E_Y.PSU_H + 10 }
    case 'tape': return { x: G.xt - 12, y: E_Y.TAPE_TOP0 - 6, w: 24, h: E_Y.TAPE_H + 12 }
    case 'weight': return { x: G.xt - 13, y: E_Y.CLIP0 - 10, w: 26, h: 40 }
    default: return { x: G.xt + 19, y: E_Y.HOLE - 2, w: 21, h: 96 }
  }
}

/* ================================================================== */
/* 背景：NB 同款深灰暗场 + 橙色实验桌                                   */
/* ================================================================== */
export function drawEnergyRoom(ctx, L) {
  const G = eGeom(L)
  const g = ctx.createLinearGradient(0, L.top, 0, L.bottom)
  g.addColorStop(0, '#3E444B')
  g.addColorStop(0.55, '#31373D')
  g.addColorStop(1, '#252A2F')
  ctx.fillStyle = g
  ctx.fillRect(L.left, L.top, L.W, L.H)
  const rg = ctx.createRadialGradient(G.xt, -10, 40, G.xt, -10, 460)
  rg.addColorStop(0, 'rgba(255,255,255,0.07)')
  rg.addColorStop(1, 'rgba(0,0,0,0.20)')
  ctx.fillStyle = rg
  ctx.fillRect(L.left, L.top, L.W, L.H)

  const T = E_Y.TABLE
  // 地面
  ctx.fillStyle = 'rgba(0,0,0,0.28)'
  ctx.fillRect(L.left, T + 26, L.W, L.bottom - T - 26)
  // 桌腿（左右各一）
  const leg = (x) => {
    const lg = ctx.createLinearGradient(x, 0, x + 18, 0)
    lg.addColorStop(0, '#F2A443'); lg.addColorStop(0.55, '#DE8A26'); lg.addColorStop(1, '#B96A17')
    ctx.fillStyle = lg
    rr(ctx, x, T + 20, 18, Math.max(10, L.bottom - T - 16), 3); ctx.fill()
  }
  leg(L.left + 22); leg(L.right - 40)
  // 桌裙
  ctx.fillStyle = '#C9741E'
  rr(ctx, L.left, T + 6, L.W, 16, 2); ctx.fill()
  // 桌面板厚（前沿）
  const eg = ctx.createLinearGradient(0, T, 0, T + 8)
  eg.addColorStop(0, '#F6AC48'); eg.addColorStop(1, '#D57F1F')
  ctx.fillStyle = eg
  rr(ctx, L.left, T, L.W, 8, 2); ctx.fill()
  // 桌面上表面
  const tg = ctx.createLinearGradient(0, T - 9, 0, T + 1)
  tg.addColorStop(0, '#FFC163'); tg.addColorStop(1, '#F09A33')
  ctx.fillStyle = tg
  rr(ctx, L.left, T - 9, L.W, 10, 2); ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.30)'
  ctx.fillRect(L.left + 4, T - 8, L.W - 8, 1.4)
}

/* ================================================================== */
/* 学生电源 + 红黑导线（连续画到计时器接线柱）                          */
/* ================================================================== */
function tickerPostXY(L, k) {
  const G = eGeom(L)
  return { x: G.xt - 13 + k * 10, y: E_Y.TICKER_T - 6 }
}

function drawSupply(ctx, L, powered, clock) {
  const G = eGeom(L)
  const { psuX: X, psuY: Y, psuW: W, psuH: H } = { ...G, psuW: E_Y.PSU_W, psuH: E_Y.PSU_H }
  // 导线：电源顶部接线柱 → 计时器顶部接线柱（一根贝塞尔画到底，端点落在接线柱上）
  const p0 = { x: X + 32, y: Y }
  const p1 = { x: X + 60, y: Y }
  const t0 = tickerPostXY(L, 0)
  const t1 = tickerPostXY(L, 1)
  const wire = (a, b, color, bend) => {
    ctx.save()
    ctx.strokeStyle = color
    ctx.lineWidth = 2.4
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(a.x, a.y)
    ctx.bezierCurveTo(a.x - bend, a.y - 58, b.x - 16, b.y + 58, b.x, b.y)
    ctx.stroke()
    ctx.restore()
  }
  wire(p0, t0, '#E53935', 10)
  wire(p1, t1, '#1C1F22', 4)
  // 机壳
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.45)'
  ctx.shadowBlur = 8
  ctx.shadowOffsetY = 3
  const bg = ctx.createLinearGradient(0, Y, 0, Y + H)
  bg.addColorStop(0, '#F1F4F6'); bg.addColorStop(1, '#B9C3CA')
  rr(ctx, X, Y, W, H, 5)
  ctx.fillStyle = bg
  ctx.fill()
  ctx.restore()
  ctx.strokeStyle = 'rgba(30,38,46,0.6)'
  ctx.lineWidth = 1
  rr(ctx, X, Y, W, H, 5); ctx.stroke()
  // 黑色面板
  rr(ctx, X + 6, Y + 6, W - 12, H - 18, 4)
  ctx.fillStyle = '#23282D'
  ctx.fill()
  txt(ctx, '学生电源', X + 12, Y + 16, { color: '#E8EEF3', fs: 10, weight: 800 })
  txt(ctx, '50 Hz · 6 V', X + 12, Y + 29, { color: '#9FB0BC', fs: 7.8, weight: 700, font: MONO })
  // 旋钮
  ctx.beginPath()
  ctx.arc(X + W - 18, Y + 22, 6.5, 0, Math.PI * 2)
  ctx.fillStyle = '#546E7A'; ctx.fill()
  ctx.strokeStyle = '#0F1418'; ctx.lineWidth = 1; ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(X + W - 18, Y + 22)
  ctx.lineTo(X + W - 13.5, Y + 17.5)
  ctx.strokeStyle = '#ECEFF1'; ctx.lineWidth = 1.3; ctx.stroke()
  // 指示灯挪到「学生电源」字样与旋钮之间的空隙，光晕不再压住「源」字
  const pulse = 0.6 + 0.4 * Math.sin(clock * 5)
  if (powered) {
    ctx.beginPath()
    ctx.arc(X + 58, Y + 15, 5, 0, Math.PI * 2)
    ctx.fillStyle = `rgba(102,255,140,${0.2 + 0.12 * pulse})`
    ctx.fill()
  }
  ctx.beginPath()
  ctx.arc(X + 58, Y + 15, 2.4, 0, Math.PI * 2)
  ctx.fillStyle = powered ? `rgba(120,255,150,${0.8 + 0.2 * pulse})` : '#3E4A52'
  ctx.fill()
  // 顶部接线柱（红 / 黑）+ 底座
  const term = (p, color) => {
    ctx.fillStyle = '#B0BEC5'
    rr(ctx, p.x - 3, Y - 7, 6, 9, 1.4); ctx.fill()
    ctx.beginPath()
    ctx.arc(p.x, Y - 7, 3.4, 0, Math.PI * 2)
    ctx.fillStyle = color; ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 0.8; ctx.stroke()
  }
  term(p0, '#E53935'); term(p1, '#1C1F22')
  // 状态字在银色下边框上：用深色字（亮绿/浅灰在浅底上看不清）
  txt(ctx, powered ? '已通电' : '未通电', X + W / 2, Y + H - 6, { color: powered ? '#1B5E20' : '#455A64', fs: 7.6, weight: 800, align: 'center' })
}

/* ================================================================== */
/* 铁架台                                                              */
/* ================================================================== */
function drawStand(ctx, L) {
  const G = eGeom(L)
  const T = E_Y.TABLE
  const { xs } = G
  // 底座投影
  ctx.fillStyle = 'rgba(0,0,0,0.38)'
  ctx.beginPath()
  ctx.ellipse(xs, T - 1, 42, 5, 0, 0, Math.PI * 2)
  ctx.fill()
  // 底座（铸铁 + 上表面）
  const bg = ctx.createLinearGradient(0, T - 10, 0, T - 1)
  bg.addColorStop(0, '#546E7A'); bg.addColorStop(0.5, '#37474F'); bg.addColorStop(1, '#263238')
  rr(ctx, xs - 36, T - 10, 72, 9, 2.5)
  ctx.fillStyle = bg; ctx.fill()
  ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 0.9; ctx.stroke()
  ctx.fillStyle = 'rgba(255,255,255,0.16)'
  ctx.fillRect(xs - 32, T - 9.2, 64, 1.3)
  // 底座固定螺丝
  ctx.beginPath(); ctx.arc(xs - 26, T - 5.4, 2, 0, Math.PI * 2); ctx.fillStyle = '#78909C'; ctx.fill()
  ctx.beginPath(); ctx.arc(xs + 26, T - 5.4, 2, 0, Math.PI * 2); ctx.fill()
  // 立杆（不锈钢拉丝）
  const rodT = E_Y.ROD_TOP
  const rodB = T - 8
  const rg = ctx.createLinearGradient(xs - 3.2, 0, xs + 3.2, 0)
  rg.addColorStop(0, '#6B7A86'); rg.addColorStop(0.35, '#F5F8FA'); rg.addColorStop(0.65, '#B0BEC5'); rg.addColorStop(1, '#5C6A75')
  ctx.fillStyle = rg
  rr(ctx, xs - 3.2, rodT, 6.4, rodB - rodT, 2)
  ctx.fill()
  ctx.strokeStyle = 'rgba(20,28,34,0.5)'; ctx.lineWidth = 0.7; ctx.stroke()
  // 立杆顶帽
  rr(ctx, xs - 4.6, rodT - 6, 9.2, 8, 3)
  ctx.fillStyle = '#CFD8DD'; ctx.fill()
  ctx.strokeStyle = 'rgba(20,28,34,0.55)'; ctx.lineWidth = 0.8; ctx.stroke()
  // 底座护套（立杆根部）
  rr(ctx, xs - 6, rodB - 10, 12, 10, 2)
  ctx.fillStyle = '#455A64'; ctx.fill()
  // 护套贴桌面处留空：标注放在底座右上方的暗场里，不被橙色桌面盖住
  txt(ctx, '铁架台', xs + 12, T - 20, { color: '#FFD9A6', fs: 8.6, weight: 800 })
}

/* ================================================================== */
/* 电磁打点计时器（竖直固定 + 铁夹）                                    */
/* ================================================================== */
function drawTicker(ctx, L, powered, clock) {
  const G = eGeom(L)
  const { xt, xs } = G
  const x0 = xt - E_Y.TICKER_W / 2
  const y0 = E_Y.TICKER_T
  const H = E_Y.TICKER_B - E_Y.TICKER_T
  // 铁夹（把计时器背板夹在立杆上）
  ctx.fillStyle = '#7A8A96'
  rr(ctx, xs - 6, y0 + 12, xt - E_Y.TICKER_W / 2 - xs + 8, 9, 2); ctx.fill()
  ctx.strokeStyle = 'rgba(18,26,32,0.6)'; ctx.lineWidth = 0.8; ctx.stroke()
  ctx.beginPath(); ctx.arc(xs - 7, y0 + 16.5, 4.2, 0, Math.PI * 2); ctx.fillStyle = '#B0BEC5'; ctx.fill()
  ctx.strokeStyle = '#37474F'; ctx.lineWidth = 1; ctx.stroke()
  ctx.beginPath(); ctx.moveTo(xs - 9.5, y0 + 16.5); ctx.lineTo(xs - 4.5, y0 + 16.5)
  ctx.strokeStyle = '#37474F'; ctx.lineWidth = 1.3; ctx.stroke()
  // 机壳（银灰渐变 + 阴影）
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.5)'
  ctx.shadowBlur = 7
  ctx.shadowOffsetY = 3
  const g = ctx.createLinearGradient(0, y0, 0, y0 + H)
  g.addColorStop(0, '#F6F8FA'); g.addColorStop(0.5, '#C9D2D9'); g.addColorStop(1, '#93A0AA')
  rr(ctx, x0, y0, E_Y.TICKER_W, H, 3.5)
  ctx.fillStyle = g; ctx.fill()
  ctx.restore()
  ctx.strokeStyle = 'rgba(20,28,34,0.65)'; ctx.lineWidth = 1; rr(ctx, x0, y0, E_Y.TICKER_W, H, 3.5); ctx.stroke()
  // 顶部接线柱（红 / 黑）
  const posts = [{ k: 0, c: '#E53935' }, { k: 1, c: '#1C1F22' }]
  posts.forEach(({ k, c }) => {
    const p = tickerPostXY(L, k)
    ctx.fillStyle = c
    rr(ctx, p.x - 3, y0 - 8, 6, 10, 1.6); ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 0.7; ctx.stroke()
  })
  // 顶部限位孔（纸带穿过的深色导槽）
  ctx.fillStyle = '#23292E'
  rr(ctx, xt - 7, y0 + 1, 14, 8, 2); ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.18)'
  ctx.fillRect(xt - 6, y0 + 1.6, 12, 1)
  // 复写纸圆盘（限位孔下方）
  ctx.beginPath(); ctx.arc(xt, y0 + 24, 8, 0, Math.PI * 2)
  ctx.fillStyle = '#2F363C'; ctx.fill()
  ctx.strokeStyle = '#90A4AE'; ctx.lineWidth = 1; ctx.stroke()
  ctx.beginPath(); ctx.arc(xt, y0 + 24, 3, 0, Math.PI * 2)
  ctx.fillStyle = powered ? '#FFD54F' : '#78909C'; ctx.fill()
  // 振片抖动提示（通电时）
  if (powered) {
    const amp = 1.2 + 0.6 * Math.sin(clock * 46)
    ctx.strokeStyle = 'rgba(255,213,79,0.85)'; ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(xt + 11, y0 + 22)
    ctx.lineTo(xt + 14 + amp, y0 + 24)
    ctx.stroke()
  }
  // 指示灯（左上角，避开纸带与铭牌）
  ctx.beginPath(); ctx.arc(x0 + 5.5, y0 + 5.5, 2.3, 0, Math.PI * 2)
  ctx.fillStyle = powered ? '#69F0AE' : '#4B5A63'; ctx.fill()
  // 铭牌写在机壳外的暗场里（纸带从机壳正中穿过，写在壳上必被压住/与刻度尺叠字）
  txt(ctx, '打点计时器', xs - 10, y0 + 4, { color: '#E3EAEF', fs: 8.6, weight: 800, align: 'right' })
}

/* ================================================================== */
/* 毫米刻度尺（主视图竖向，0 在限位孔处 → 向下 0–30 cm）                 */
/* ================================================================== */
function drawRuler(ctx, L) {
  const G = eGeom(L)
  // 贴在计时器右侧（xt+22 起），不与机壳（右沿 xt+19.5）重叠，0 刻度线完整可见
  const rx = G.xt + 22
  const ry = E_Y.HOLE - 2
  const rw = 15
  const rh = 92
  const g = ctx.createLinearGradient(rx, 0, rx + rw, 0)
  g.addColorStop(0, '#F7FAFC'); g.addColorStop(0.6, '#E3E9ED'); g.addColorStop(1, '#C3CED6')
  rr(ctx, rx, ry, rw, rh, 2)
  ctx.fillStyle = g; ctx.fill()
  ctx.strokeStyle = 'rgba(30,40,48,0.55)'; ctx.lineWidth = 0.8; ctx.stroke()
  for (let cm = 0; cm <= 30; cm += 1) {
    const y = ry + cm * 3
    const major = cm % 5 === 0
    ctx.strokeStyle = '#37474F'
    ctx.lineWidth = major ? 1 : 0.55
    ctx.beginPath()
    ctx.moveTo(rx, y)
    ctx.lineTo(rx + (major ? 7 : cm % 1 === 0 ? 5 : 3), y)
    ctx.stroke()
  }
  txt(ctx, 'cm', rx + rw - 2, ry + rh + 7, { color: '#B0BEC5', fs: 6.4, weight: 700, align: 'right' })
}

/* ================================================================== */
/* 纸带（竖向）+ 重锤                                                   */
/* ================================================================== */
function drawTapeAndWeight(ctx, L, o, parts) {
  const G = eGeom(L)
  const { xt } = G
  const disp = o.disp || 0
  const dPx = disp * E_PPC
  const hasTape = parts.tape
  const hasWeight = parts.weight
  const yTop = E_Y.TAPE_TOP0 + dPx
  const yClip = E_Y.CLIP0 + dPx
  const dots = o.dots || []
  if (hasTape) {
    const yBot = yTop + E_Y.TAPE_H
    // 纸带投影
    ctx.fillStyle = 'rgba(0,0,0,0.25)'
    ctx.fillRect(xt - 2, yTop + 3, E_Y.TAPE_W, E_Y.TAPE_H)
    const g = ctx.createLinearGradient(xt - 3, 0, xt + 3, 0)
    g.addColorStop(0, '#FFFDF7'); g.addColorStop(0.5, '#F6F1E4'); g.addColorStop(1, '#E2DBC9')
    ctx.fillStyle = g
    rr(ctx, xt - E_Y.TAPE_W / 2, yTop, E_Y.TAPE_W, E_Y.TAPE_H, 1.2); ctx.fill()
    ctx.strokeStyle = 'rgba(80,70,50,0.4)'; ctx.lineWidth = 0.6
    rr(ctx, xt - E_Y.TAPE_W / 2, yTop, E_Y.TAPE_W, E_Y.TAPE_H, 1.2); ctx.stroke()
    // 点迹：s_k 的点已被纸带带下 (disp − s_k)·PPC
    dots.forEach((d) => {
      if (d.s > disp + 1e-9) return
      const y = E_Y.HOLE + (disp - d.s) * E_PPC
      if (y < yTop + 2 || y > yBot - 2) return
      ctx.beginPath()
      ctx.arc(xt, y, d.big ? 2.2 : 1.55, 0, Math.PI * 2)
      ctx.fillStyle = d.big ? '#11161A' : '#2B3238'
      ctx.fill()
      if (o.letters && (!o.labelSet || o.labelSet.includes(d.i))) {
        txt(ctx, String(d.i), xt - 8, y, { color: d.big ? '#FFE082' : '#CFD8DC', fs: d.big ? 9 : 8, weight: 800, align: 'right', font: MONO })
      }
    })
  }
  if (hasWeight) {
    // 挂夹（把纸带下端夹住）
    ctx.fillStyle = '#B0BEC5'
    rr(ctx, xt - 4, yClip - 4, 8, 8, 1.6); ctx.fill()
    ctx.strokeStyle = 'rgba(24,32,38,0.65)'; ctx.lineWidth = 0.8; ctx.stroke()
    ctx.beginPath(); ctx.arc(xt, yClip - 5, 2.6, Math.PI, 0); ctx.strokeStyle = '#CFD8DD'; ctx.lineWidth = 1.3; ctx.stroke()
    // 重锤圆柱 Ø 3.5 cm × 5 cm = 10.5 × 15 px
    const wy = yClip + 5
    const wg = ctx.createLinearGradient(xt - 5.5, 0, xt + 5.5, 0)
    wg.addColorStop(0, '#6E7C88'); wg.addColorStop(0.35, '#F7FAFC'); wg.addColorStop(0.65, '#B8C3CB'); wg.addColorStop(1, '#5E6B76')
    rr(ctx, xt - 5.5, wy, 11, 15, 2.2)
    ctx.fillStyle = wg; ctx.fill()
    ctx.strokeStyle = 'rgba(20,28,34,0.7)'; ctx.lineWidth = 0.8; ctx.stroke()
    ctx.fillStyle = 'rgba(255,255,255,0.55)'
    rr(ctx, xt - 3.4, wy + 1.6, 1.6, 11.8, 0.8); ctx.fill()
    // 顶面椭圆
    ctx.beginPath(); ctx.ellipse(xt, wy + 0.6, 5.2, 1.6, 0, 0, Math.PI * 2)
    ctx.fillStyle = '#E8EEF2'; ctx.fill()
    if (!o.hideLabels) {
      // 写在刻度尺（右沿 xt+37）之外，释放前重锤位置高时也不会压在尺面上
      txt(ctx, `重锤 ${o.massG || 300} g`, xt + 41, wy + 8, { color: '#E3EAEF', fs: 8.8, weight: 800 })
    }
  }
}

/* ================================================================== */
/* 器材总装（Tab1 / Tab2 共用）                                         */
/* ================================================================== */
export function drawEnergyApparatus(ctx, L, o = {}) {
  const parts = { stand: true, ticker: true, supply: true, tape: true, weight: true, ruler: false, ...(o.parts || {}) }
  drawEnergyRoom(ctx, L)
  if (parts.stand) drawStand(ctx, L)
  if (parts.supply) drawSupply(ctx, L, !!o.powered, o.clock || 0)
  if (parts.ruler) drawRuler(ctx, L)
  if (parts.ticker) drawTicker(ctx, L, !!o.powered, o.clock || 0)
  drawTapeAndWeight(ctx, L, o, parts)
  // 手（释放前托住纸带上端）— 可选
  if (o.hand) {
    const G = eGeom(L)
    const y = E_Y.TAPE_TOP0 + (o.disp || 0) * E_PPC
    ctx.save()
    ctx.fillStyle = '#F3C9A5'
    ctx.strokeStyle = '#B98253'
    ctx.lineWidth = 1.2
    rr(ctx, G.xt - 9, y - 13, 18, 13, 5); ctx.fill(); ctx.stroke()
    for (let k = 0; k < 3; k += 1) {
      ctx.beginPath()
      ctx.moveTo(G.xt - 5 + k * 5, y - 11)
      ctx.lineTo(G.xt - 5 + k * 5, y - 2)
      ctx.strokeStyle = 'rgba(150,95,50,0.6)'; ctx.lineWidth = 0.9; ctx.stroke()
    }
    ctx.restore()
    if (o.showHandLabel !== false) txt(ctx, '手竖直提住纸带', G.xt + 14, y - 8, { color: '#FFE0B2', fs: 8.8, weight: 800 })
  }
}

/* ================================================================== */
/* 纸带放大读数条（横向：点 0 在左 → 向右增大；下方毫米刻度尺）         */
/* ================================================================== */
export function stripGeom({ x, y, w, tape }) {
  const sLast = tape.dots[tape.dots.length - 1].s
  const scale = Math.min(1300, (w - 44) / sLast) // px / m：整条纸带铺满卡片，上限 13 px/cm（1 mm = 1.3 px）
  const x0 = x + 26 // 点 0 的 x
  const big = UI_SCALE > 1
  return {
    x, y, w, scale, x0,
    yTape: y + (big ? 44 : 36), tapeH: 30, yMid: y + (big ? 59 : 51), // 纸带上方留给标题与 A/B 药丸标签
    yRuler: y + (big ? 78 : 70), rulerH: 24,
    cardH: big ? 138 : 118,
    xs: tape.dots.map((d) => x0 + d.s * scale),
  }
}

/** Tab2 点击命中：返回最近的计数点下标（半径 9 px 内），否则 -1 */
export function stripPick(geom, px, py) {
  if (py < geom.yTape - 10 || py > geom.yRuler + geom.rulerH + 8) return -1
  let best = -1
  let bd = 10
  geom.xs.forEach((cx, i) => {
    const d = Math.abs(px - cx)
    if (d < bd) { bd = d; best = i }
  })
  return best
}

export function drawTapeStrip(ctx, geom, o = {}) {
  const { x, y, w, scale, x0, yTape, tapeH, yMid, yRuler, rulerH, xs } = geom
  const tape = o.tape
  const A = o.A
  const B = o.B
  const sLast = tape.dots[tape.dots.length - 1].s
  const xEnd = x0 + sLast * scale + 14
  // 卡片底
  rr(ctx, x, y, w, geom.cardH, 10)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  etxt(ctx, o.title || '纸带读数（放大）', x + 12, y + 13, { color: '#37474F', fs: 10.4, weight: 900 })
  etxt(ctx, `1 mm = ${(scale / 1000).toFixed(2)} px`, x + w - 12, y + 13, { color: '#90A4AE', fs: 8, weight: 700, align: 'right', font: MONO })
  // 纸带条
  rr(ctx, x + 10, yTape, xEnd - x - 10, tapeH, 3)
  const tg = ctx.createLinearGradient(0, yTape, 0, yTape + tapeH)
  tg.addColorStop(0, '#FFFDF7'); tg.addColorStop(1, '#EAE3D2')
  ctx.fillStyle = tg; ctx.fill()
  ctx.strokeStyle = 'rgba(80,70,50,0.35)'; ctx.lineWidth = 0.8; ctx.stroke()
  // 毫米刻度尺
  const rg = ctx.createLinearGradient(0, yRuler, 0, yRuler + rulerH)
  rg.addColorStop(0, '#F4F7F9'); rg.addColorStop(1, '#C9D4DC')
  rr(ctx, x + 10, yRuler, xEnd - x - 10, rulerH, 2.5)
  ctx.fillStyle = rg; ctx.fill()
  ctx.strokeStyle = 'rgba(30,40,48,0.5)'; ctx.lineWidth = 0.8; ctx.stroke()
  const mmPx = scale / 1000
  const cmMax = Math.floor(sLast * 100 + 1e-6)
  for (let cm = 0; cm <= cmMax; cm += 1) {
    const cx = x0 + cm * scale / 100
    const isMajor = cm % 5 === 0
    if (cm > 0 && mmPx >= 1.6) {
      for (let mm = 1; mm < 10; mm += 1) {
        const mx = cx - (10 - mm) * mmPx
        ctx.strokeStyle = mm === 5 ? 'rgba(55,71,79,0.7)' : 'rgba(55,71,79,0.42)'
        ctx.lineWidth = mm === 5 ? 0.7 : 0.5
        ctx.beginPath(); ctx.moveTo(mx, yRuler); ctx.lineTo(mx, yRuler + (mm === 5 ? 8 : 5)); ctx.stroke()
      }
    } else if (cm > 0) {
      const mx = cx - 5 * mmPx
      ctx.strokeStyle = 'rgba(55,71,79,0.65)'; ctx.lineWidth = 0.7
      ctx.beginPath(); ctx.moveTo(mx, yRuler); ctx.lineTo(mx, yRuler + 8); ctx.stroke()
    }
    ctx.strokeStyle = '#263238'; ctx.lineWidth = isMajor ? 1.2 : 0.9
    ctx.beginPath(); ctx.moveTo(cx, yRuler); ctx.lineTo(cx, yRuler + (isMajor ? 12 : 10)); ctx.stroke()
    if (cm % 5 === 0) {
      etxt(ctx, String(cm), cx, yRuler + 17, { color: '#263238', fs: 8.4, weight: 800, align: 'center', font: MONO })
    }
  }
  etxt(ctx, 'cm', xEnd - 12, yRuler + 6, { color: '#607D8B', fs: 7.4, weight: 800, align: 'right' })
  // 点迹
  tape.dots.forEach((d, i) => {
    if (i >= xs.length) return
    if (o.upto != null && i > o.upto) return
    const cx = xs[i]
    const sel = i === A || i === B
    ctx.beginPath(); ctx.arc(cx, yMid, sel ? 3 : 2.1, 0, Math.PI * 2)
    ctx.fillStyle = sel ? '#D84315' : '#1B2227'; ctx.fill()
    if (sel) {
      ctx.beginPath(); ctx.arc(cx, yMid, 6.2, 0, Math.PI * 2)
      ctx.strokeStyle = i === A ? '#1E88E5' : '#EF6C00'; ctx.lineWidth = 1.8; ctx.stroke()
    }
  })
  // 选中点竖直引线 + 标签
  const mark = (i, tag, color) => {
    if (i == null || i < 0 || i >= xs.length) return
    const cx = xs[i]
    ctx.save()
    ctx.setLineDash([3, 2.5])
    ctx.strokeStyle = color; ctx.lineWidth = 1.2
    ctx.beginPath(); ctx.moveTo(cx, yTape - 4); ctx.lineTo(cx, yRuler + 2); ctx.stroke()
    ctx.restore()
    const label = `${tag}  s=${tape.dots[i].s.toFixed(4)} m`
    const fsM = 8.4 * UI_SCALE
    const big = UI_SCALE > 1
    const ph = big ? fsM + 4.5 : 14
    ctx.font = `800 ${fsM}px ${FONT}`
    const tw = ctx.measureText(label).width + (big ? 16 : 12)
    let lx = cx - tw / 2
    lx = Math.max(x + 6, Math.min(x + w - tw - 6, lx))
    const py = big ? yTape - 3 - ph : yTape - 17
    rr(ctx, lx, py, tw, ph, big ? ph / 2 : 4)
    ctx.fillStyle = color; ctx.fill()
    txt(ctx, label, lx + tw / 2, py + ph / 2, { color: '#FFFFFF', fs: fsM, weight: 800, align: 'center' })
  }
  if (o.showMarks) { mark(A, 'A', '#1E88E5'); mark(B, 'B', '#EF6C00') }
  if (o.hint) {
    etxt(ctx, o.hint, x + w - 12, y + geom.cardH - 10, { color: o.hintTone || '#607D8B', fs: 8.8, weight: 800, align: 'right' })
  }
  // mark 内已 save/restore，虚线设置不影响后续绘制
}

/* ================================================================== */
/* E–h 图像（Ek、Ep、E总 三线）                                         */
/* ================================================================== */
export function drawEnergyGraph(ctx, x, y, w, h, o = {}) {
  const series = o.series || []
  const prog = o.prog == null ? 1 : o.prog
  rr(ctx, x, y, w, h, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  etxt(ctx, o.title || 'E–h 图像（以纸带最低点为零势能面）', x + 11, y + 14, { color: '#37474F', fs: 9.8, weight: 900 })
  const gx = x + 40
  const gy = y + 40
  const gw = w - 54
  const gh = h - 64
  // 坐标轴
  ctx.strokeStyle = '#546E7A'; ctx.lineWidth = 1.1
  ctx.beginPath()
  ctx.moveTo(gx, gy); ctx.lineTo(gx, gy + gh); ctx.lineTo(gx + gw, gy + gh)
  ctx.stroke()
  const hMax = 24 // cm
  const eMax = 3.0 // J/kg
  const X = (cm) => gx + (cm / hMax) * gw
  const Y = (e) => gy + gh - (e / eMax) * gh
  // 网格与刻度
  for (let e = 0; e <= eMax; e += 1) {
    ctx.strokeStyle = 'rgba(120,144,156,0.28)'; ctx.lineWidth = 0.7
    ctx.beginPath(); ctx.moveTo(gx, Y(e)); ctx.lineTo(gx + gw, Y(e)); ctx.stroke()
    etxt(ctx, e.toFixed(0), gx - 5, Y(e), { color: '#607D8B', fs: 7.8, weight: 700, align: 'right', font: MONO })
  }
  for (let cm = 4; cm <= hMax; cm += 4) {
    ctx.strokeStyle = 'rgba(120,144,156,0.22)'; ctx.lineWidth = 0.7
    ctx.beginPath(); ctx.moveTo(X(cm), gy); ctx.lineTo(X(cm), gy + gh); ctx.stroke()
    etxt(ctx, String(cm), X(cm), gy + gh + 9, { color: '#607D8B', fs: 7.8, weight: 700, align: 'center', font: MONO })
  }
  etxt(ctx, 'E/m (J/kg)', gx - 30, gy - 12, { color: '#607D8B', fs: 7.8, weight: 800 })
  if (UI_SCALE > 1) {
    // 放大档横轴名放到标题行右侧，避免与最右刻度“24”叠字
    etxt(ctx, 'h (cm)', x + w - 11, y + 14, { color: '#607D8B', fs: 7.8, weight: 800, align: 'right' })
  } else {
    etxt(ctx, 'h (cm)', gx + gw, gy + gh + 20, { color: '#607D8B', fs: 7.8, weight: 800, align: 'right' })
  }
  if (!series.length) return
  const n = series.length
  const shown = Math.max(0, Math.min(n, Math.ceil(prog * n)))
  const drawLine = (key, color) => {
    ctx.save()
    ctx.strokeStyle = color; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'
    ctx.beginPath()
    for (let i = 0; i < shown; i += 1) {
      const px = X(Math.max(0, series[i].sCm))
      const py = Y(series[i][key])
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py)
    }
    ctx.stroke()
    ctx.restore()
    for (let i = 0; i < shown; i += 1) {
      ctx.beginPath(); ctx.arc(X(Math.max(0, series[i].sCm)), Y(series[i][key]), 2.4, 0, Math.PI * 2)
      ctx.fillStyle = color; ctx.fill()
    }
  }
  // 过原点的 Ek 起点 (0, 0)
  const s0 = [{ sCm: 0, ek: 0, ep: series[0].etot, etot: series[0].etot }, ...series]
  const seg = s0.slice(0, Math.max(1, shown))
  const drawSeg = (key, color) => {
    ctx.save()
    ctx.strokeStyle = color; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'
    ctx.beginPath()
    seg.forEach((p, i) => {
      const px = X(p.sCm); const py = Y(p[key])
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py)
    })
    ctx.stroke()
    ctx.restore()
  }
  if (o.mode === 'split') {
    drawSeg('ep', '#1E88E5')
    drawSeg('ek', '#FB8C00')
    drawSeg('etot', '#43A047')
  } else {
    drawLine('ek', '#FB8C00'); drawLine('ep', '#1E88E5'); drawLine('etot', '#43A047')
  }
  // 图例
  const legend = [['Ek', '#FB8C00'], ['Ep', '#1E88E5'], ['E总', '#43A047']]
  legend.forEach(([name, color], i) => {
    const lx = gx + gw - 138 + i * 46
    ctx.strokeStyle = color; ctx.lineWidth = 2.4
    ctx.beginPath(); ctx.moveTo(lx, gy + 6); ctx.lineTo(lx + 10, gy + 6); ctx.stroke()
    etxt(ctx, name, lx + 13, gy + 6.5, { color: '#37474F', fs: 8, weight: 800 })
  })
  if (o.note) etxt(ctx, o.note, x + w - 11, y + 14, { color: o.noteTone || '#43A047', fs: 8.4, weight: 800, align: 'right' })
}

/* ================================================================== */
/* ΔEp / ΔEk 对比条                                                     */
/* ================================================================== */
export function drawEnergyCompare(ctx, x, y, w, o = {}) {
  const { pair, pass } = o
  const h = 64
  rr(ctx, x, y, w, h, 10)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = pair ? (pass ? '#A5D6A7' : '#EF9A9A') : '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  etxt(ctx, '减少的重力势能 vs 增加的动能（每 1 kg）', x + 11, y + 13, { color: '#37474F', fs: 8.8, weight: 900 })
  if (!pair) {
    etxt(ctx, '选好 A、B 两点并计算后显示', x + w / 2, y + 40, { color: '#90A4AE', fs: 9, weight: 700, align: 'center' })
    return
  }
  const maxE = Math.max(pair.dEp, pair.dEk) * 1.08
  const bx = x + (UI_SCALE > 1 ? 50 : 46)
  const bw = w - (UI_SCALE > 1 ? 140 : 136)
  const bar = (yy, label, val, color) => {
    etxt(ctx, label, x + 10, yy + 5, { color: '#455A64', fs: 8, weight: 800 })
    rr(ctx, bx, yy, bw, 9, 4.5)
    ctx.fillStyle = 'rgba(176,190,197,0.35)'; ctx.fill()
    rr(ctx, bx, yy, Math.max(4, (val / maxE) * bw), 9, 4.5)
    ctx.fillStyle = color; ctx.fill()
    etxt(ctx, `${val.toFixed(3)} J/kg`, bx + bw + 6, yy + 5, { color: '#263238', fs: 8.2, weight: 800, font: MONO })
  }
  bar(y + 26, 'ΔEp', pair.dEp, '#1E88E5')
  bar(y + 42, 'ΔEk', pair.dEk, '#FB8C00')
  etxt(ctx, `误差 ${pair.errPct >= 0 ? '' : '+'}${pair.errPct.toFixed(2)}% ${pass ? '✓' : '✗'}`, x + w - 10, y + 14, { color: pass ? '#2E7D32' : '#C62828', fs: 8.4, weight: 900, align: 'right' })
}

/* ================================================================== */
/* 读数卡 / 结论条 / 状态条 / 装配 ghost                                */
/* ================================================================== */
export function drawECards(ctx, x, y, w, cards, { cols = 2, cardH = 46, gap = 6 } = {}) {
  const cw = (w - gap * (cols - 1)) / cols
  cards.forEach((c, i) => {
    const cx = x + (i % cols) * (cw + gap)
    const cy = y + Math.floor(i / cols) * (cardH + gap)
    rr(ctx, cx, cy, cw, cardH, 9)
    ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
    ctx.strokeStyle = c.color ? `${c.color}66` : '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
    ctx.fillStyle = c.color || '#1E88E5'
    rr(ctx, cx, cy + 8, 3.4, cardH - 16, 1.7); ctx.fill()
    etxt(ctx, c.label, cx + 10, cy + 13, { color: '#78909C', fs: 8.4, weight: 800 })
    etxt(ctx, c.value, cx + 10, cy + 30, { color: c.color || '#263238', fs: c.value.length > 11 ? 10.4 : 12.6, weight: 900, font: MONO })
    if (c.sub) etxt(ctx, c.sub, cx + cw - 7, cy + 13, { color: '#90A4AE', fs: 7.6, weight: 700, align: 'right' })
  })
  return y + Math.ceil(cards.length / cols) * (cardH + gap) - gap
}

export function drawEStatus(ctx, L, msg, tone = 'info') {
  const colors = {
    info: { bg: 'rgba(225,245,254,0.95)', bd: '#81D4FA', fg: '#01579B' },
    ok: { bg: 'rgba(232,245,233,0.96)', bd: '#A5D6A7', fg: '#1B5E20' },
    warn: { bg: 'rgba(255,243,224,0.96)', bd: '#FFCC80', fg: '#E65100' },
    err: { bg: 'rgba(255,235,238,0.96)', bd: '#EF9A9A', fg: '#B71C1C' },
  }
  const c = colors[tone] || colors.info
  const big = UI_SCALE > 1
  const fsS = 9.6 * UI_SCALE
  const hh = big ? 28 : 24
  const pad = big ? 18 : 12
  ctx.save()
  ctx.font = `800 ${fsS}px ${FONT}`
  const maxW = L.W - 36
  let text = msg
  while (ctx.measureText(text).width > maxW - pad * 2 && text.length > 4) text = `${text.slice(0, -2)}…`
  const tw = ctx.measureText(text).width + pad * 2
  const x = L.left + 18
  const y = L.bottom - 34
  rr(ctx, x, y, tw, hh, hh / 2)
  ctx.fillStyle = c.bg; ctx.fill()
  ctx.strokeStyle = c.bd; ctx.lineWidth = 1.1; ctx.stroke()
  ctx.restore()
  txt(ctx, text, x + pad, y + hh / 2 + 0.5, { color: c.fg, fs: fsS, weight: 800 })
}

export function drawEGhost(ctx, box, label, clock) {
  const dash = (clock * 18) % 14
  ctx.save()
  ctx.setLineDash([7, 5])
  ctx.lineDashOffset = -dash
  ctx.strokeStyle = '#FFB300'
  ctx.lineWidth = 2.2
  rr(ctx, box.x, box.y, box.w, box.h, 9)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.fillStyle = 'rgba(255,193,7,0.12)'
  rr(ctx, box.x, box.y, box.w, box.h, 9); ctx.fill()
  // 手形图标
  const hx = box.x + box.w - 8
  const hy = box.y + box.h - 6
  ctx.fillStyle = '#FFE082'
  rr(ctx, hx - 5, hy - 10, 8, 11, 3); ctx.fill()
  rr(ctx, hx - 7, hy - 6, 3, 6, 1.5); ctx.fill()
  ctx.restore()
  // 标签
  txt(ctx, label, box.x + box.w / 2, box.y - 9, { color: '#FFE082', fs: 9.6, weight: 900, align: 'center' })
}

/** 小标题药丸（用于步骤分区的画布标注） */
export function drawETag(ctx, x, y, text, { bg = 'rgba(255,248,231,0.96)', bd = '#E6C37A', fg = '#8A5A00', fs = 8.8, maxRight = null } = {}) {
  const fsz = fs * UI_SCALE
  const big = UI_SCALE > 1
  const hh = big ? fsz + 8 : 18
  ctx.save()
  ctx.font = `800 ${fsz}px ${FONT}`
  const tw = ctx.measureText(text).width + (big ? 22 : 14)
  ctx.restore()
  const px = maxRight != null ? Math.min(x, maxRight - tw) : x
  rr(ctx, px, y - hh / 2, tw, hh, hh / 2)
  ctx.fillStyle = bg; ctx.fill()
  ctx.strokeStyle = bd; ctx.lineWidth = 1; ctx.stroke()
  txt(ctx, text, px + tw / 2, y + 0.5, { color: fg, fs: fsz, weight: 800, align: 'center' })
  return tw
}

/** 半透明卡片底板（Tab1 右侧信息卡） */
export function drawEPanel(ctx, x, y, w, h, title) {
  rr(ctx, x, y, w, h, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  if (title) txt(ctx, title, x + 11, y + 14, { color: '#37474F', fs: 10, weight: 900 })
}

export { TAPE_DOTS, T_DOT }