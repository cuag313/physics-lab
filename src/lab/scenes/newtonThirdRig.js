/**
 * newtonThirdRig.js — 「牛顿第三定律（作用力与反作用力）」共享写实画法
 *   Tab1 暗场（抖音风，深灰 + 橙色实验台）与 Tab2 亮色（PhET/NB 风，浅蓝灰网格 + 浅木实验台）共用。
 *
 * 设计坐标：基准 700×500（与 newtonFirstRig / energyRig 同源），实际按 min(h/500, w/700) 缩放。
 * 桌面线 NT_DESK_Y = 122（器材都压在这条线上）。
 *   方案① spring：水平实验板上两只 0–5 N 弹簧测力计（分度 0.2 N）反向勾挂；世界坐标 u ∈ [0, 0.42] m（u=0 为 A 提环端，u=0.42 为 B 提环端），挂钩在 u≈0.21 处勾连。
 *   方案② carts / 方案③ magnet：光滑长轨（1.2 m，带 0–1.2 m 刻度尺），世界坐标 m 即轨道上的米数；G.win 为显示窗口（可局部放大）。
 * 颜色语义：A 受的力红 #E0483E、B 受的力蓝 #2F7FE0（成对等长、反向、共线）；A 车蓝、B 车橙；磁铁 N 红 / S 蓝。
 */
import { rr, txt, FONT, MONO } from './densityRig.js'
import {
  CART_BODY, BUMPER_L, X_A0, X_B0, DYN_RANGE, DYN_DIV,
} from './newtonThirdModel.js'

export const NT_PANEL_W = 300
export const NT_DESK_Y = 122
export const NT_SPRING_SPAN = 0.42 // m
/** 弹簧测力计几何（mm，沿受力方向 u：提环端 0 → 挂钩端 220） */
const DYN = {
  RING_R: 8.6, BODY_X0: 6, BODY_X1: 196, BODY_H: 38,
  S0: 38, S5: 158, // 刻度 0 N 与 5 N 位置（mm）
  SPR0: 162, SPR1: 191, // 可见弹簧段
  HOOK_C: 212, HOOK_R: 6.2, TOTAL: 221,
}

export const NT_ORDER = {
  spring: ['board', 'dynA', 'dynB', 'hook'],
  carts: ['track', 'cartA', 'cartB', 'bumper'],
  magnet: ['track', 'cartA', 'cartB', 'magnets'],
}
export const NT_PART_NAME = {
  board: '水平实验板', dynA: '弹簧测力计 A', dynB: '弹簧测力计 B', hook: '挂钩（互相勾住）',
  track: '光滑长轨（0–1.2 m）', cartA: '小车 A', cartB: '小车 B', bumper: '缓冲弹簧片', magnets: '条形磁铁 ×2',
}

export function newtonThirdLayout(w, h) {
  const k = Math.min(h / 500, w / 700) || 1
  const W = w / k
  const H = h / k
  return { k, W, H, left: -W / 2, right: W / 2, top: -H / 2, bottom: H / 2 }
}

/**
 * 舞台几何。scheme: 'spring' | 'carts' | 'magnet'；win：[m0, m1] 轨道显示窗口（仅 carts/magnet 用）。
 */
export function ntGeom(L, { scheme = 'spring', panel = true, panelW = NT_PANEL_W, win = null } = {}) {
  const panelX = L.right - 16 - panelW
  const x0 = L.left + 14
  const stageRight = panel ? panelX - 14 : L.right - 18
  const stageW = stageRight - x0
  if (scheme === 'spring') {
    const pad = 24 // 两端留给拉绳/握柄（或墙）的余量
    const ppc = (stageW - 2 * pad) / NT_SPRING_SPAN
    const mm = ppc / 1000
    const bodyH = DYN.BODY_H * mm
    const cy = NT_DESK_Y - 3 - bodyH / 2
    return {
      scheme, panelX, panelW, x0, stageRight, stageW, ppc, mm,
      win: [0, NT_SPRING_SPAN], deskY: NT_DESK_Y, cySpring: cy, bodyH,
      wx: (m) => x0 + pad + m * ppc,
    }
  }
  const w0 = win || (scheme === 'carts' ? [0.06, 1.12] : [0.24, 0.92])
  const ppc = stageW / (w0[1] - w0[0])
  return {
    scheme, panelX, panelW, x0, stageRight, stageW, ppc, mm: ppc / 1000,
    win: w0, deskY: NT_DESK_Y, yBase: NT_DESK_Y - 6,
    wx: (m) => x0 + (m - w0[0]) * ppc,
  }
}

/* ================================================================== */
/* 背景                                                                */
/* ================================================================== */
export function drawNTDarkRoom(ctx, L) {
  ctx.save()
  const g = ctx.createLinearGradient(0, L.top, 0, L.bottom)
  g.addColorStop(0, '#3E444B'); g.addColorStop(0.55, '#31373D'); g.addColorStop(1, '#252A2F')
  ctx.fillStyle = g; ctx.fillRect(L.left, L.top, L.W, L.H)
  const rg = ctx.createRadialGradient(0, NT_DESK_Y - 70, 10, 0, NT_DESK_Y - 70, 430)
  rg.addColorStop(0, 'rgba(255,214,150,0.11)'); rg.addColorStop(1, 'rgba(255,214,150,0)')
  ctx.fillStyle = rg; ctx.fillRect(L.left, L.top, L.W, L.H)
  const T = NT_DESK_Y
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

export function drawNTLightRoom(ctx, L) {
  const g = ctx.createLinearGradient(0, L.top, 0, L.bottom)
  g.addColorStop(0, '#F3F7FB'); g.addColorStop(0.55, '#E6EEF6'); g.addColorStop(1, '#D8E4F0')
  ctx.fillStyle = g; ctx.fillRect(L.left, L.top, L.W, L.H)
  ctx.save()
  ctx.strokeStyle = 'rgba(120,144,156,0.11)'; ctx.lineWidth = 0.8
  for (let x = L.left + 40; x < L.right; x += 40) { ctx.beginPath(); ctx.moveTo(x, L.top); ctx.lineTo(x, L.bottom); ctx.stroke() }
  for (let y = L.top + 40; y < L.bottom; y += 40) { ctx.beginPath(); ctx.moveTo(L.left, y); ctx.lineTo(L.right, y); ctx.stroke() }
  ctx.restore()
  const T = NT_DESK_Y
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
/** 水平箭头：从 (x, y) 沿 dir（+1 右 / −1 左）画 len 长 */
export function drawNTArrowH(ctx, x, y, dir, len, col, lw = 2.4, head = 9.5) {
  if (len < 3) return
  const tx = x + dir * len
  const hl = Math.min(head, len * 0.7)
  ctx.save(); ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(tx - dir * hl * 0.8, y); ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(tx, y)
  ctx.lineTo(tx - dir * hl, y - hl * 0.48)
  ctx.lineTo(tx - dir * hl, y + hl * 0.48)
  ctx.closePath(); ctx.fill()
  ctx.restore()
}

/**
 * 一对等大反向的相互作用力箭头：从公共点 (x, y) 分别向右（红，B 对 A 或 A 对 B 按调用者给）与向左（蓝）画等长箭头。
 * 返回箭头长度。
 */
export function drawNTForcePair(ctx, {
  x, y, F, Fref, dark = false, maxLen = 74, minLen = 18,
  colR = '#E0483E', colL = '#2F7FE0', labelR = '', labelL = '', subR = '', subL = '',
}) {
  if (!(F > 1e-6)) return 0
  const len = minLen + (maxLen - minLen) * Math.max(0, Math.min(1, F / Fref))
  drawNTArrowH(ctx, x, y, +1, len, colR)
  drawNTArrowH(ctx, x, y, -1, len, colL)
  ctx.save()
  ctx.beginPath(); ctx.arc(x, y, 2.8, 0, Math.PI * 2); ctx.fillStyle = dark ? '#FFFFFF' : '#263238'; ctx.fill()
  ctx.beginPath(); ctx.arc(x, y, 1.2, 0, Math.PI * 2); ctx.fillStyle = dark ? '#263238' : '#FFFFFF'; ctx.fill()
  ctx.restore()
  // 标签统一放在箭头上方：型号字在箭线上一行，说明小字再上一行
  if (labelR) txt(ctx, labelR, x + len + 3, y - 8.5, { color: dark ? '#FF8A80' : colR, fs: 10.6, weight: 900, align: 'left', font: MONO })
  if (labelL) txt(ctx, labelL, x - len - 3, y - 8.5, { color: dark ? '#90CAF9' : colL, fs: 10.6, weight: 900, align: 'right', font: MONO })
  if (subR) txt(ctx, subR, x + len, y - 20, { color: dark ? '#FFCCBC' : colR, fs: 7.8, weight: 800, align: 'center' })
  if (subL) txt(ctx, subL, x - len, y - 20, { color: dark ? '#BBDEFB' : colL, fs: 7.8, weight: 800, align: 'center' })
  return len
}

function coilH(ctx, x0, x1, y, amp, turns, col, lw) {
  if (x1 - x0 < 3) return
  ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.lineCap = 'round'
  const n = turns * 2
  ctx.beginPath(); ctx.moveTo(x0, y)
  for (let i = 1; i <= n; i += 1) {
    const u = i / (n + 1)
    ctx.lineTo(x0 + (x1 - x0) * u, y + (i % 2 ? -amp : amp))
  }
  ctx.lineTo(x1, y)
  ctx.stroke(); ctx.restore()
}

/* ================================================================== */
/* 方案① 弹簧测力计（0–5 N，分度 0.2 N）+ 水平实验板                     */
/* ================================================================== */
/** 水平实验板（深色薄板，测力计平放在上面） */
export function drawNTBoard(ctx, G, { dark = false } = {}) {
  const y0 = G.cySpring + G.bodyH / 2 + 1
  const h = Math.max(3, G.deskY - y0 + 1)
  rr(ctx, G.x0 - 2, y0, G.stageW + 4, h, 2)
  ctx.fillStyle = dark ? '#4E5A66' : '#C9B593'; ctx.fill()
  ctx.strokeStyle = dark ? '#2E3740' : '#A8926E'; ctx.lineWidth = 0.8; ctx.stroke()
  ctx.fillStyle = dark ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.5)'
  ctx.fillRect(G.x0, y0 + 1, G.stageW, 1.1)
}

/**
 * 画一只弹簧测力计（水平放置）。x = 提环外端屏幕坐标，y = 轴线 y，flip=true 时挂钩朝左（B 表）。
 * 返回锚点 {hookX, ringX, top, bottom, bodyH}。
 */
export function drawDynamometer(ctx, { x, y, ppc, reading = 0, flip = false, dark = false, dim = false }) {
  const mm = ppc / 1000
  const sg = flip ? -1 : 1
  const X = (u) => x + sg * u * mm
  const r = Math.max(0, Math.min(DYN_RANGE, reading))
  const bodyH = DYN.BODY_H * mm
  const yT = y - bodyH / 2
  const yB = y + bodyH / 2

  ctx.save()
  if (dim) ctx.globalAlpha = 0.34

  // 提环（钢环）
  const ringCx = X(DYN.RING_R + 1)
  ctx.save()
  ctx.lineWidth = Math.max(1.5, 2.9 * mm)
  const rg = ctx.createLinearGradient(0, y - 10 * mm, 0, y + 10 * mm)
  rg.addColorStop(0, '#ECEFF1'); rg.addColorStop(0.5, '#90A4AE'); rg.addColorStop(1, '#546E7A')
  ctx.strokeStyle = rg
  ctx.beginPath(); ctx.arc(ringCx, y, DYN.RING_R * mm, 0, Math.PI * 2); ctx.stroke()
  ctx.restore()

  // 外壳
  const bx0 = Math.min(X(DYN.BODY_X0), X(DYN.BODY_X1))
  const bw = Math.abs(X(DYN.BODY_X1) - X(DYN.BODY_X0))
  const bg = ctx.createLinearGradient(0, yT, 0, yB)
  bg.addColorStop(0, dark ? '#FFFFFF' : '#FDFDFB'); bg.addColorStop(0.45, '#F1F3EF'); bg.addColorStop(1, dark ? '#C6CDCB' : '#D5DBD8')
  rr(ctx, bx0, yT, bw, bodyH, Math.max(2, 5 * mm)); ctx.fillStyle = bg; ctx.fill()
  ctx.strokeStyle = dark ? 'rgba(15,25,32,0.75)' : '#7F949E'; ctx.lineWidth = 1.05; ctx.stroke()
  // 上沿高光
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; rr(ctx, bx0 + 2, yT + 1.2, bw - 4, Math.max(1.2, 1.6 * mm), 1); ctx.fill()

  // 刻度板（米白底板）
  const plU0 = DYN.S0 - 5; const plU1 = DYN.S5 + 5
  const px0 = Math.min(X(plU0), X(plU1)); const pw = Math.abs(X(plU1) - X(plU0))
  const pyT = yT + 4.2 * mm; const ph = bodyH - 8.4 * mm
  rr(ctx, px0, pyT, pw, ph, Math.max(1.2, 2 * mm)); ctx.fillStyle = '#FFFDF2'; ctx.fill()
  ctx.strokeStyle = '#C7BE9E'; ctx.lineWidth = 0.7; ctx.stroke()

  // 刻度线：0–5 N，每 0.2 N 一小格（25 格），整数 N 长刻线 + 数字
  const uOf = (v) => DYN.S0 + (v / DYN_RANGE) * (DYN.S5 - DYN.S0)
  ctx.save()
  ctx.lineCap = 'butt'
  for (let i = 0; i <= 25; i += 1) {
    const v = i * DYN_DIV
    const major = i % 5 === 0
    const u = uOf(v)
    ctx.strokeStyle = '#263238'
    ctx.lineWidth = major ? Math.max(0.9, 1.15 * mm) : Math.max(0.55, 0.65 * mm)
    ctx.beginPath(); ctx.moveTo(X(u), pyT + 1.2 * mm); ctx.lineTo(X(u), pyT + (major ? 9.6 : 5.6) * mm); ctx.stroke()
  }
  ctx.restore()
  const numFs = Math.max(5.4, Math.min(9.2, 7.6 * mm))
  for (let i = 0; i <= 5; i += 1) {
    txt(ctx, String(i), X(uOf(i)), pyT + 14.8 * mm, { color: '#1C262B', fs: numFs, weight: 900, align: 'center', font: MONO })
  }
  const nFs = Math.max(5, Math.min(7.6, 6.2 * mm))
  txt(ctx, 'N', X(uOf(DYN_RANGE)) + sg * 6.4 * mm, pyT + 14.8 * mm, { color: '#37474F', fs: nFs, weight: 900, align: sg > 0 ? 'left' : 'right' })

  // 红色指针（随读数沿刻度板滑动）
  const up = uOf(r)
  const ptrW = Math.max(1.7, 1.9 * mm)
  ctx.save()
  ctx.fillStyle = '#E53935'
  rr(ctx, X(up) - ptrW / 2, pyT + 0.4 * mm, ptrW, ph - 0.8 * mm, ptrW / 2); ctx.fill()
  // 顶部小三角
  ctx.beginPath()
  ctx.moveTo(X(up), pyT - 2.2 * mm)
  ctx.lineTo(X(up) - 2.6 * mm, pyT - 5.2 * mm)
  ctx.lineTo(X(up) + 2.6 * mm, pyT - 5.2 * mm)
  ctx.closePath(); ctx.fill()
  ctx.restore()

  // 可见弹簧段 + 中心杆
  ctx.save()
  ctx.strokeStyle = '#9E9E9E'; ctx.lineWidth = Math.max(0.9, 1.2 * mm)
  ctx.beginPath(); ctx.moveTo(X(DYN.S5 + 5), y); ctx.lineTo(X(DYN.BODY_X1 - 2), y); ctx.stroke()
  ctx.restore()
  coilH(ctx, X(DYN.SPR0), X(DYN.SPR1), y, Math.max(2.2, 5.6 * mm), 5.5, '#616161', Math.max(1.1, 1.25 * mm))

  // 内部标牌：量程与分度（微缩）
  const labFs = Math.max(4.8, Math.min(6.6, 5.2 * mm))
  txt(ctx, '0–5 N', X(14), yT + 6.4 * mm, { color: '#78909C', fs: labFs, weight: 800, align: sg > 0 ? 'left' : 'right' })

  // 挂钩：连杆 + 弯钩
  const hookLw = Math.max(1.7, 3.1 * mm)
  const hx = X(DYN.BODY_X1)
  ctx.save()
  ctx.strokeStyle = '#6B7C86'; ctx.lineWidth = Math.max(2.2, 4.4 * mm); ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(hx, y); ctx.lineTo(X(DYN.HOOK_C - DYN.HOOK_R), y); ctx.stroke()
  const a0 = sg > 0 ? -0.78 * Math.PI : 0.22 * Math.PI
  const a1 = sg > 0 ? 0.78 * Math.PI : 1.78 * Math.PI
  ctx.strokeStyle = '#78909C'; ctx.lineWidth = hookLw
  ctx.beginPath(); ctx.arc(X(DYN.HOOK_C), y, DYN.HOOK_R * mm, a0, a1); ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = Math.max(0.6, 0.9 * mm)
  ctx.beginPath(); ctx.arc(X(DYN.HOOK_C), y, DYN.HOOK_R * mm, a0, a1); ctx.stroke()
  ctx.restore()

  ctx.restore()
  return { hookX: X(DYN.HOOK_C), ringX: X(0), top: yT, bottom: yB, bodyH }
}

/** 墙角（A 端固定）或拉绳 */
function drawPullSide(ctx, G, { side = 'left', wall = false, dark = false, reading = 0 }) {
  const y = G.cySpring
  const mm = G.mm
  const isL = side === 'left'
  const sg = isL ? -1 : 1
  const edge = isL ? G.wx(0) : G.wx(NT_SPRING_SPAN) // 提环外端（u=0 或 u=0.42）
  const ext = 13 * mm // 提环外沿到绳/墙的距离
  if (wall) {
    // 墙板 + 固定支架 + 绳
    const wx0 = edge + sg * (ext + 7)
    ctx.save()
    const wg = ctx.createLinearGradient(wx0 - 5, 0, wx0 + 5, 0)
    wg.addColorStop(0, dark ? '#6B7785' : '#90A4AE'); wg.addColorStop(0.5, dark ? '#8C99A6' : '#B0BEC5'); wg.addColorStop(1, dark ? '#4E5A66' : '#78909C')
    rr(ctx, Math.min(wx0 - 4, wx0 + 4), y - 34, 8, 68, 2); ctx.fillStyle = wg; ctx.fill()
    ctx.strokeStyle = dark ? '#1E262D' : '#546E7A'; ctx.lineWidth = 0.8; ctx.stroke()
    // 斜线阴影（墙）
    ctx.strokeStyle = dark ? 'rgba(207,216,220,0.55)' : 'rgba(69,90,100,0.6)'; ctx.lineWidth = 0.9
    for (let k = -3; k <= 3; k += 1) {
      const yy = y + k * 10
      ctx.beginPath(); ctx.moveTo(wx0 + sg * 4, yy); ctx.lineTo(wx0 + sg * 11, yy - 5); ctx.stroke()
    }
    // 绳
    ctx.strokeStyle = dark ? '#CFD8DC' : '#607D8B'; ctx.lineWidth = 1.6
    ctx.beginPath(); ctx.moveTo(edge, y); ctx.lineTo(wx0 + sg * 4, y); ctx.stroke()
    ctx.restore()
    return
  }
  // 拉绳 + 握柄（拉环）
  const gripW = 12 * mm; const gripH = Math.max(9, 34 * mm)
  const gx = edge + sg * (ext + gripW / 2)
  ctx.save()
  ctx.strokeStyle = dark ? '#CFD8DC' : '#607D8B'; ctx.lineWidth = 1.5
  ctx.beginPath(); ctx.moveTo(edge + sg * 2 * mm, y); ctx.lineTo(gx, y); ctx.stroke()
  const gg = ctx.createLinearGradient(0, y - gripH / 2, 0, y + gripH / 2)
  gg.addColorStop(0, '#8D6E63'); gg.addColorStop(0.5, '#6D4C41'); gg.addColorStop(1, '#4E342E')
  rr(ctx, gx - gripW / 2, y - gripH / 2, gripW, gripH, 3); ctx.fillStyle = gg; ctx.fill()
  ctx.strokeStyle = '#3E2723'; ctx.lineWidth = 0.8; ctx.stroke()
  ctx.restore()
  void reading
}

/**
 * 方案① 总装：实验板 + A/B 两只测力计 + 提环端（拉绳/墙） + 挂钩连接 + 一对等大反向箭头。
 * o = { theme:'dark'|'light', parts:{board,dynA,dynB,hook}, reading, fixedA, showArrows, showConnector }
 */
export function drawNTSpringApparatus(ctx, G, o = {}) {
  const dark = o.theme === 'dark'
  const parts = o.parts || { board: true, dynA: true, dynB: true, hook: true }
  const reading = o.reading || 0
  const ppc = G.ppc
  const mm = ppc / 1000
  const y = G.cySpring
  if (parts.board) drawNTBoard(ctx, G, { dark })

  // 挂钩连接（两只钩子互扣）：在两表都装好时由 B 表自身钩子体现；hook 部件 = 在 u≈0.21 处画一个扣环套住两钩
  const edgeAL = G.wx(0)
  const edgeBR = G.wx(NT_SPRING_SPAN)
  const hookJunctionX = G.wx(0.21)

  if (parts.dynA) {
    drawPullSide(ctx, G, { side: 'left', wall: !!o.fixedA, dark, reading })
    drawDynamometer(ctx, { x: edgeAL, y, ppc, reading, flip: false, dark })
    // A 标签
    txt(ctx, 'A', G.wx(0.035), y - G.bodyH / 2 - 9, { color: dark ? '#90CAF9' : '#1565C0', fs: 11, weight: 900, align: 'center', font: MONO })
  }
  if (parts.dynB) {
    drawPullSide(ctx, G, { side: 'right', wall: false, dark, reading })
    drawDynamometer(ctx, { x: edgeBR, y, ppc, reading, flip: true, dark })
    txt(ctx, 'B', G.wx(NT_SPRING_SPAN - 0.035), y - G.bodyH / 2 - 9, { color: dark ? '#FFB74D' : '#E65100', fs: 11, weight: 900, align: 'center', font: MONO })
  }
  if (parts.dynA && parts.dynB && parts.hook) {
    // 扣环（套住两只互扣的挂钩）：小钢环
    ctx.save()
    ctx.strokeStyle = '#90A4AE'; ctx.lineWidth = Math.max(1.6, 2.2 * mm)
    ctx.beginPath(); ctx.arc(hookJunctionX + 1.5, y, Math.max(4.6, 7.6 * mm), 0, Math.PI * 2); ctx.stroke()
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = Math.max(0.6, 0.8 * mm)
    ctx.beginPath(); ctx.arc(hookJunctionX + 1.5, y, Math.max(4.6, 7.6 * mm), -2.4, -1.2); ctx.stroke()
    ctx.restore()
  }
  if (o.showArrows && parts.dynA && parts.dynB) {
    // 一对相互作用力：从挂钩连接点出发，向右红（B 拉 A）、向左蓝（A 拉 B）
    const ay = y - G.bodyH / 2 - 15
    // 虚线连到轴线
    ctx.save(); ctx.strokeStyle = dark ? 'rgba(255,255,255,0.35)' : 'rgba(55,71,79,0.35)'; ctx.lineWidth = 0.9; ctx.setLineDash([2.2, 2.2])
    ctx.beginPath(); ctx.moveTo(hookJunctionX, ay + 3); ctx.lineTo(hookJunctionX, y - 3); ctx.stroke(); ctx.restore()
    drawNTForcePair(ctx, {
      x: hookJunctionX, y: ay, F: reading, Fref: 4.0, dark,
      labelR: "F′", labelL: 'F', subR: 'B 拉 A', subL: 'A 拉 B',
      maxLen: Math.min(86, G.stageW * 0.24),
    })
  }
}

/** 刻度放大镜（Tab2 方案①用）：在 (cx, cy) 画半径 R 的圆，显示以 reading 为中心的 1.2 N 窗口 */
export function drawNTMagnifier(ctx, cx, cy, R, reading, { dark = false } = {}) {
  const span = 1.2 // 放大窗口宽度（N）
  const lo = Math.max(-0.3, Math.min(DYN_RANGE - span + 0.3, reading - span / 2))
  const sx = (v) => cx + ((v - (lo + span / 2)) / (span / 2)) * (R * 0.72)
  ctx.save()
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2)
  ctx.fillStyle = '#FFFDF2'; ctx.fill()
  ctx.strokeStyle = dark ? '#90A4AE' : '#607D8B'; ctx.lineWidth = 2.4; ctx.stroke()
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip()
  // 刻度线
  for (let i = 0; i <= 30; i += 1) {
    const v = i * DYN_DIV
    if (v < lo - 1e-9 || v > lo + span + 1e-9) continue
    const major = i % 5 === 0
    const x = sx(v)
    ctx.strokeStyle = '#263238'; ctx.lineWidth = major ? 1.5 : 1
    ctx.beginPath(); ctx.moveTo(x, cy - R * 0.56); ctx.lineTo(x, cy - R * (major ? 0.1 : 0.28)); ctx.stroke()
    if (major) txt(ctx, String(Math.round(v)), x, cy + R * 0.32, { color: '#1C262B', fs: R * 0.34, weight: 900, align: 'center', font: MONO })
  }
  // 指针
  const xp = sx(reading)
  ctx.fillStyle = '#E53935'
  rr(ctx, xp - 1.6, cy - R * 0.62, 3.2, R * 0.72, 1.6); ctx.fill()
  ctx.beginPath(); ctx.moveTo(xp, cy - R * 0.78); ctx.lineTo(xp - 5, cy - R * 0.62); ctx.lineTo(xp + 5, cy - R * 0.62); ctx.closePath(); ctx.fill()
  // 读数文字
  txt(ctx, `${reading.toFixed(1)} N`, cx, cy + R * 0.68, { color: '#B71C1C', fs: R * 0.36, weight: 900, align: 'center', font: MONO })
  ctx.restore()
  // 玻璃反光
  ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2
  ctx.beginPath(); ctx.arc(cx, cy, R - 4.5, -2.3, -1.45); ctx.stroke(); ctx.restore()
}

/* ================================================================== */
/* 方案②③ 光滑长轨 + 小车 + 磁铁                                       */
/* ================================================================== */
export function drawNTTrack(ctx, G, { dark = false } = {}) {
  const yB = G.yBase
  const x0 = G.x0; const x1 = G.stageRight
  // 支脚（压在桌面上）
  ctx.fillStyle = dark ? '#15191C' : '#37474F'
  const footW = Math.max(16, G.stageW * 0.07)
  rr(ctx, x0 + 4, yB + 5, footW, G.deskY - yB - 4, 2); ctx.fill()
  rr(ctx, x1 - 4 - footW, yB + 5, footW, G.deskY - yB - 4, 2); ctx.fill()
  // 导轨主体（铝合金）
  const rg = ctx.createLinearGradient(0, yB, 0, yB + 9)
  if (dark) { rg.addColorStop(0, '#F5F7F8'); rg.addColorStop(0.25, '#B0BEC5'); rg.addColorStop(0.6, '#78909C'); rg.addColorStop(1, '#455A64') }
  else { rg.addColorStop(0, '#FFFFFF'); rg.addColorStop(0.22, '#DCE7EF'); rg.addColorStop(0.62, '#B3C4D3'); rg.addColorStop(1, '#8FA3B5') }
  rr(ctx, x0, yB, x1 - x0, 9, 2.4); ctx.fillStyle = rg; ctx.fill()
  ctx.strokeStyle = dark ? 'rgba(15,25,32,0.7)' : 'rgba(55,71,79,0.6)'; ctx.lineWidth = 0.9; ctx.stroke()
  ctx.fillStyle = dark ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.9)'
  ctx.fillRect(x0 + 2, yB + 0.9, x1 - x0 - 4, 1.2)
  // 端头螺栓
  for (const bx of [x0 + 7, x1 - 7]) {
    ctx.beginPath(); ctx.arc(bx, yB + 4.5, 2, 0, Math.PI * 2); ctx.fillStyle = dark ? '#37474F' : '#607D8B'; ctx.fill()
  }
  // 刻度线（画在导轨下沿 / 桌沿上）
  const [w0, w1] = G.win
  const step = 0.05
  const i0 = Math.ceil(w0 / step - 1e-9); const i1 = Math.floor(w1 / step + 1e-9)
  const labelEvery = G.ppc * 0.1 >= 52 ? 0.1 : 0.2
  ctx.save()
  for (let i = i0; i <= i1; i += 1) {
    const m = i * step
    const x = G.wx(m)
    if (x < x0 + 1 || x > x1 - 1) continue
    const isLab = Math.abs(m / labelEvery - Math.round(m / labelEvery)) < 1e-6
    const isMid = i % 2 === 0
    ctx.strokeStyle = dark ? 'rgba(15,25,32,0.85)' : 'rgba(38,50,56,0.82)'; ctx.lineWidth = isLab ? 1 : 0.8
    ctx.beginPath(); ctx.moveTo(x, yB + 2.2); ctx.lineTo(x, yB + (isLab ? 7.6 : isMid ? 6 : 4.8)); ctx.stroke()
    if (isLab) {
      txt(ctx, m.toFixed(1), x, G.deskY + 19, { color: dark ? '#FFE0B2' : '#455A64', fs: 7.4, weight: 800, align: 'center', font: MONO })
    }
  }
  ctx.restore()
  // 单位
  txt(ctx, 'm', x1 - 2, G.deskY + 19, { color: dark ? '#FFE0B2' : '#455A64', fs: 7.4, weight: 800, align: 'left', font: MONO })
}

/** 小车（侧面），cxM = 车体中心（m）。o = {kind:'A'|'B', bumper: 弹簧片当前长度(m)|null, magnet:{facing:'N'|'S'}|null, dark} */
export function drawNTCart(ctx, G, cxM, o = {}) {
  const { kind = 'A', bumper = null, magnet = null } = o
  const mm = G.mm
  const cx = G.wx(cxM)
  const yB = G.yBase
  const rW = 12 * mm // 轮半径 12 mm（Φ24 mm）
  const bodyL = CART_BODY * 1000 * mm
  const bodyH = 30 * mm
  const yW = yB - rW
  const byB = yW - 3.5 * mm
  const byT = byB - bodyH
  const bx = cx - bodyL / 2
  const isA = kind === 'A'

  // 投影
  ctx.save(); ctx.fillStyle = 'rgba(0,0,0,0.20)'
  ctx.beginPath(); ctx.ellipse(cx, yB + 0.8, bodyL * 0.55, 2.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore()

  // 缓冲弹簧片（A 车前端）
  if (isA && bumper != null) {
    const fx0 = bx + bodyL
    const fx1 = fx0 + Math.max(0, bumper) * G.ppc
    coilH(ctx, fx0, fx1, byT + bodyH * 0.5, Math.max(1.8, 6.4 * mm), 4.2, '#78909C', Math.max(1.2, 1.5 * mm))
    // 端片
    ctx.fillStyle = '#546E7A'; rr(ctx, fx1 - 0.6, byT + bodyH * 0.5 - 4.4 * mm, Math.max(1.4, 1.8 * mm), 8.8 * mm, 1); ctx.fill()
  }

  // 车轮
  for (const dx of [-22 * mm, 22 * mm]) {
    const wx = cx + dx
    ctx.beginPath(); ctx.arc(wx, yW, rW, 0, Math.PI * 2)
    ctx.fillStyle = '#263238'; ctx.fill()
    ctx.strokeStyle = '#11161A'; ctx.lineWidth = 0.8; ctx.stroke()
    ctx.beginPath(); ctx.arc(wx, yW, rW * 0.52, 0, Math.PI * 2); ctx.fillStyle = '#B0BEC5'; ctx.fill()
    ctx.beginPath(); ctx.arc(wx, yW, rW * 0.2, 0, Math.PI * 2); ctx.fillStyle = '#546E7A'; ctx.fill()
  }

  // 车身
  const bg = ctx.createLinearGradient(0, byT, 0, byB)
  if (isA) { bg.addColorStop(0, '#6FB1F2'); bg.addColorStop(0.4, '#2F7FE0'); bg.addColorStop(1, '#1B4F9C') }
  else { bg.addColorStop(0, '#F7B267'); bg.addColorStop(0.4, '#E08A2F'); bg.addColorStop(1, '#A35A12') }
  rr(ctx, bx, byT, bodyL, bodyH, Math.max(2, 5 * mm)); ctx.fillStyle = bg; ctx.fill()
  ctx.strokeStyle = isA ? '#173F7A' : '#7A4009'; ctx.lineWidth = 0.9; ctx.stroke()
  // 上沿高光 + 车号
  ctx.fillStyle = 'rgba(255,255,255,0.30)'; rr(ctx, bx + 2, byT + 1.4, bodyL - 4, Math.max(1.2, 2 * mm), 1); ctx.fill()
  const tagFs = Math.max(6, Math.min(12, 13 * mm))
  txt(ctx, kind, cx, byT + bodyH * 0.52, { color: 'rgba(255,255,255,0.95)', fs: tagFs, weight: 900, align: 'center' })

  // 条形磁铁（放在车顶）
  if (magnet) {
    const mL = 50 * mm; const mH = 20 * mm
    const myT = byT - mH
    const mx = cx - mL / 2
    const facing = magnet.facing === 'N' ? 'N' : 'S' // A 车面向右侧的磁极；B 车面向左侧的磁极
    const colN = '#E53935'; const colS = '#1E88E5'
    // A 车：左半 = 背向极，右半 = 面向极；B 车：左半 = 面向极，右半 = 背向极
    const leftPole = isA ? (facing === 'N' ? 'S' : 'N') : facing
    const rightPole = leftPole === 'N' ? 'S' : 'N'
    const xm = mx, wHalf = mL / 2
    // 左半
    ctx.fillStyle = leftPole === 'N' ? colN : colS
    rr(ctx, xm, myT, wHalf, mH, 0); ctx.fill()
    ctx.fillStyle = rightPole === 'N' ? colN : colS
    rr(ctx, xm + wHalf, myT, wHalf, mH, 0); ctx.fill()
    // 高光
    ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fillRect(xm + 0.6, myT + 0.8, mL - 1.2, Math.max(1, mH * 0.2))
    ctx.strokeStyle = '#263238'; ctx.lineWidth = 0.8; rr(ctx, xm, myT, mL, mH, 1.4); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(xm + wHalf, myT); ctx.lineTo(xm + wHalf, myT + mH); ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 0.8; ctx.stroke()
    const plFs = Math.max(5.4, Math.min(10.5, 12 * mm))
    txt(ctx, leftPole, xm + wHalf / 2, myT + mH * 0.52, { color: '#FFFFFF', fs: plFs, weight: 900, align: 'center', font: MONO })
    txt(ctx, rightPole, xm + wHalf * 1.5, myT + mH * 0.52, { color: '#FFFFFF', fs: plFs, weight: 900, align: 'center', font: MONO })
  }
  return { bx, byT, byB, bodyL, bodyH, top: byT }
}

/** 车身顶/磁铁顶部的标注药丸（如 "A 0.2 kg"），autos 避让由调用者控制位置 */
export function drawNTTag(ctx, x, y, text, { bg = 'rgba(255,255,255,0.94)', bd = '#90A4AE', fg = '#263238', fs = 8.4, dark = false } = {}) {
  ctx.save(); ctx.font = `800 ${fs}px ${FONT}`
  const tw = ctx.measureText(text).width + 14
  ctx.restore()
  rr(ctx, x - tw / 2, y - 8.5, tw, 17, 8.5)
  ctx.fillStyle = dark ? 'rgba(20,28,40,0.85)' : bg; ctx.fill()
  ctx.strokeStyle = dark ? 'rgba(144,202,249,0.55)' : bd; ctx.lineWidth = 1; ctx.stroke()
  txt(ctx, text, x, y + 0.4, { color: dark ? '#E3F2FD' : fg, fs, weight: 800, align: 'center' })
  return tw
}

/** 力–时间 镜像双线小图（方案②读卡用）：F_AB(t) 与 F_BA(t) = −F_AB(t)，横轴 t ∈ [tCol−0.04, tCol+Δt+0.06] */
export function drawNTForceTimeChart(ctx, x, y, w, h, run, tNow, { dark = false, title = '撞击力 F–t（等大反向）' } = {}) {
  rr(ctx, x, y, w, h, 11)
  ctx.fillStyle = dark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.18)' : '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  const ink = dark ? '#ECEFF1' : '#263238'
  const sub = dark ? '#90A4AE' : '#78909C'
  txt(ctx, title, x + 10, y + 13, { color: ink, fs: 9.4, weight: 900 })
  txt(ctx, '▬ F′（B 对 A）', x + w - 10, y + 13, { color: dark ? '#FF8A80' : '#E0483E', fs: 7.6, weight: 800, align: 'right' })
  txt(ctx, '▬ F（A 对 B）', x + w - 96, y + 13, { color: dark ? '#90CAF9' : '#2F7FE0', fs: 7.6, weight: 800, align: 'right' })
  const gx0 = x + 30; const gx1 = x + w - 12
  const gy = y + 26 + (h - 44) / 2 // 零线（F = 0）
  const halfH = Math.max(10, (h - 56) / 2)
  const tA = run.tCol - 0.05; const tB = run.tCol + run.tContact + 0.07
  const tx = (t) => gx0 + ((t - tA) / (tB - tA)) * (gx1 - gx0)
  const fMax = run.Fpeak * 1.12
  // 零线 + 轴
  ctx.save()
  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.35)' : '#B0BEC5'; ctx.lineWidth = 1
  ctx.beginPath(); ctx.moveTo(gx0 - 4, gy); ctx.lineTo(gx1 + 2, gy); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(gx0, gy - halfH - 2); ctx.lineTo(gx0, gy + halfH + 2); ctx.stroke()
  ctx.restore()
  txt(ctx, `+${run.Fpeak.toFixed(1)}`, gx0 - 4, gy - (run.Fpeak / fMax) * halfH, { color: dark ? '#FF8A80' : '#E0483E', fs: 7.2, weight: 800, align: 'right', font: MONO })
  txt(ctx, `−${run.Fpeak.toFixed(1)}`, gx0 - 4, gy + (run.Fpeak / fMax) * halfH, { color: dark ? '#90CAF9' : '#2F7FE0', fs: 7.2, weight: 800, align: 'right', font: MONO })
  txt(ctx, '0', gx0 - 4, gy, { color: sub, fs: 7, weight: 700, align: 'right', font: MONO })
  txt(ctx, `t碰 ${run.tCol.toFixed(2)} s`, tx(run.tCol), y + h - 7, { color: sub, fs: 7, weight: 700, align: 'center', font: MONO })
  txt(ctx, `Δt ${(run.tContact * 1000).toFixed(0)} ms`, tx(run.tCol + run.tContact) + 4, y + h - 7, { color: sub, fs: 7, weight: 700, align: 'left', font: MONO })
  // 曲线：在 t ∈ [tCol, tCol+Δt] 采样 24 点，画到 min(tNow, ...) 的进度
  const tStop = Math.min(tNow, run.tCol + run.tContact)
  if (tStop > run.tCol) {
    const N = 24
    const curve = (sign, col) => {
      ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.lineJoin = 'round'
      ctx.beginPath()
      for (let i = 0; i <= N; i += 1) {
        const tc = (run.tCol + (run.tContact * i) / N)
        if (tc > tStop + 1e-9) break
        const F = run.Fpeak * Math.sin((Math.PI * (tc - run.tCol)) / run.tContact)
        const px = tx(tc); const py = gy - sign * (F / fMax) * halfH
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py)
      }
      ctx.stroke(); ctx.restore()
    }
    curve(+1, dark ? '#FF8A80' : '#E0483E') // 蓝线要画在下面……
    curve(-1, dark ? '#90CAF9' : '#2F7FE0')
  }
  // 当前时刻游标
  if (tNow >= tA && tNow <= tB) {
    const cx = tx(tNow)
    ctx.save(); ctx.strokeStyle = dark ? 'rgba(255,255,255,0.55)' : 'rgba(38,50,56,0.45)'; ctx.lineWidth = 1; ctx.setLineDash([3, 2.5])
    ctx.beginPath(); ctx.moveTo(cx, gy - halfH - 3); ctx.lineTo(cx, gy + halfH + 3); ctx.stroke(); ctx.restore()
  }
}

/** 磁力 F–d 小图（方案③读卡用）：F = k/d² 曲线 + 当前 d 游标 */
export function drawNTForceDistChart(ctx, x, y, w, h, run, dNow, { dark = false } = {}) {
  rr(ctx, x, y, w, h, 11)
  ctx.fillStyle = dark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.18)' : '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  const ink = dark ? '#ECEFF1' : '#263238'
  const sub = dark ? '#90A4AE' : '#78909C'
  txt(ctx, '磁力 F–d（简化模型 F = k/d²）', x + 10, y + 13, { color: ink, fs: 9.2, weight: 900 })
  const gx0 = x + 34; const gx1 = x + w - 14
  const gy0 = y + h - 22; const gy1 = y + 24
  const dLo = run.polarity === 'attract' ? run.gapMin * 0.85 : Math.min(run.d0, 0.04) * 0.8
  const dHi = run.polarity === 'attract' ? Math.max(run.d0, 0.12) * 1.06 : run.repelMax * 1.06
  const fMax = (run.k / (dLo * dLo)) * 1.06
  const dx = (d) => gx0 + ((d - dLo) / (dHi - dLo)) * (gx1 - gx0)
  const dy = (F) => gy0 - (F / fMax) * (gy0 - gy1)
  ctx.save()
  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.4)' : '#B0BEC5'; ctx.lineWidth = 1
  ctx.beginPath(); ctx.moveTo(gx0, gy0); ctx.lineTo(gx1, gy0); ctx.lineTo(gx1, gy1 - 2); ctx.stroke()
  ctx.restore()
  // 曲线
  ctx.save(); ctx.strokeStyle = dark ? '#FFB74D' : '#E65100'; ctx.lineWidth = 2; ctx.beginPath()
  const N = 40
  for (let i = 0; i <= N; i += 1) {
    const d = dLo + ((dHi - dLo) * i) / N
    const F = run.k / (d * d)
    const px = dx(d); const py = dy(F)
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py)
  }
  ctx.stroke(); ctx.restore()
  txt(ctx, `d = ${dNow.toFixed(3)} m`, x + w - 12, y + 13, { color: ink, fs: 8.2, weight: 900, align: 'right', font: MONO })
  txt(ctx, 'd/m', gx1, gy0 + 9, { color: sub, fs: 7, weight: 700, align: 'right', font: MONO })
  txt(ctx, 'F/N', gx0 - 3, gy1 - 2, { color: sub, fs: 7, weight: 700, align: 'right', font: MONO })
  // 当前点
  const Fn = run.k / (dNow * dNow)
  ctx.beginPath(); ctx.arc(dx(dNow), dy(Fn), 3.4, 0, Math.PI * 2); ctx.fillStyle = dark ? '#FFFFFF' : '#E65100'; ctx.fill()
  ctx.strokeStyle = '#E0483E'; ctx.lineWidth = 1.4; ctx.stroke()
}

/* ================================================================== */
/* 装配 ghost 框                                                       */
/* ================================================================== */
export function ntGhostBox(G, scheme, key) {
  const mm = G.mm
  if (scheme === 'spring') {
    const y = G.cySpring; const bh = G.bodyH
    if (key === 'board') return { x: G.x0 + 1, y: y + bh / 2 - 2, w: G.stageW - 2, h: Math.max(12, G.deskY - (y + bh / 2) + 4) }
    if (key === 'dynA') return { x: G.wx(0) - 3, y: y - bh / 2 - 6, w: G.wx(0.218) - G.wx(0) + 6, h: bh + 12 }
    if (key === 'dynB') return { x: G.wx(0.202) - 3, y: y - bh / 2 - 6, w: G.wx(NT_SPRING_SPAN) - G.wx(0.202) + 6, h: bh + 12 }
    return { x: G.wx(0.185), y: y - bh / 2 - 6, w: G.wx(0.235) - G.wx(0.185), h: bh + 14 } // hook
  }
  if (key === 'track') return { x: G.x0 + 1, y: G.yBase - 3, w: G.stageW - 2, h: G.deskY - G.yBase + 6 }
  const yB = G.yBase
  const cartW = (CART_BODY + BUMPER_L) * 1000 * mm
  const top0 = yB - 48 * mm // 含磁铁/车轮的总高区
  if (key === 'cartA') return { x: G.wx(X_A0) - cartW / 2 - 4, y: top0 - 6, w: cartW + 8, h: 50 * mm + 8 }
  if (key === 'cartB') return { x: G.wx(X_B0) - (CART_BODY * 1000 * mm) / 2 - 4, y: top0 - 6, w: CART_BODY * 1000 * mm + 8, h: 48 * mm + 8 }
  if (key === 'bumper') return { x: G.wx(X_A0) + (CART_BODY * 1000 * mm) / 2 - 2, y: yB - 34 * mm, w: BUMPER_L * G.ppc + 8, h: 34 * mm }
  // magnets：两车顶各一块
  const cx = G.wx(X_A0)
  const mw = 50 * mm + 10
  const mh = 20 * mm + 8
  return { x: cx - mw / 2, y: yB - 46 * mm - mh - 2, w: mw, h: mh }
}

export { rr, txt, FONT, MONO }