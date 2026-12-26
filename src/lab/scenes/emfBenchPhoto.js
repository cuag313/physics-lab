/* emfBenchPhoto — 「测量电源的电动势和内阻」的 NB 实拍件实验台（Tab2）
 *
 * 器材全部复用 bulbBenchPhoto.js 的 NB 原厂实拍件与实测柱心（同一套画法，改那边等于两处一起改）：
 *   · 电压表 0~3 V   → voltmeter2_n.png + 红指针
 *   · 电流表 0~0.6 A → ammeterA_n.png + 红指针
 *   · 滑动变阻器 20 Ω → rheostat_c2.png（无滑片整机）+ 矢量滑片
 *   · 闸刀开关       → TYPES.switch 矢量（开/合两帧）
 *   · 干电池组 2 节  → battery_c.png
 *
 * 台面用「设计坐标 660×740」（等比缩放），左侧给器材，右侧 660 以外留给 U-I 图像卡与拟合卡。
 * 接法固定为教材主推的「甲」：电流表在干路、电压表直接并在电源两端。
 *   ┌───────────────────────────┐
 *   │  Ⓥ 电压表        Ⓐ 电流表 │   上排：V（左，压在电源正上方）、A（中）
 *   │        滑动变阻器          │   中排：滑变（限流：B 进、滑片 D 出）
 *   │  ▭电池组      ⧸闸刀        │   下排：电源、闸刀
 *   └───────────────────────────┘
 * 6 根导线各占一条通道、全部直角顺接、线头落在柱脚，零交叉（乙接法的 V 走线必与干路交叉，
 * 所以「甲乙接法」的系统误差对比放在 Tab1 讲，台面只留无误差争议的甲接法）。
 */
import { rr, T, clamp } from './labArtKit.js'
import {
  DEV, drawMeter, drawRheostatArt, drawSwitchArt, drawBatteryArt,
  benchPhotosReady, loadBenchPhotos,
} from './bulbBenchPhoto.js'

const W = 660   // 设计宽
const H = 740   // 设计高
const RH_OHM = 20   // 滑变全阻值（与 emfModel.RHEO.max 一致，台面标注也写这个数）

/* 器材框（设计坐标） */
const BOX = {
  v: { x: 40, y: 60, w: 141, h: 141 },
  a: { x: 60, y: 290, w: 148, h: 148 },
  rh: { x: 300, y: 300, w: 277, h: 115 },
  bat: { x: 40, y: 590, w: 212, h: 65 },
  sw: { x: 300, y: 560, w: 165, h: 103 },
}

/* 柱心：按 DEV 的比例从器材框折算（与 bulbBenchPhoto.benchLayout 的口径一致） */
const col = (b, d, t) => [b.x + (t[0] / d.w) * b.w, b.y + (t[1] / d.h) * b.h]
const PT = {
  vN: col(BOX.v, DEV.v, DEV.v.t.neg),   // [71.5, 172.8]
  vP: col(BOX.v, DEV.v, DEV.v.t.mid),   // 3 V 档柱（full 是 15 V 档）
  aN: col(BOX.a, DEV.a, DEV.a.t.neg),   // [92.6, 408.4]
  aP: col(BOX.a, DEV.a, DEV.a.t.mid),   // 0.6 A 档柱（full 是 3 A 档）
  rBL: col(BOX.rh, DEV.rh, DEV.rh.t.bl),
  rBR: col(BOX.rh, DEV.rh, DEV.rh.t.br),
  rTL: col(BOX.rh, DEV.rh, DEV.rh.t.tl),
  rTR: col(BOX.rh, DEV.rh, DEV.rh.t.tr),
  bN: col(BOX.bat, DEV.bat, DEV.bat.t.n),
  bP: col(BOX.bat, DEV.bat, DEV.bat.t.p),
  sA: col(BOX.sw, DEV.sw, DEV.sw.t.a),
  sB: col(BOX.sw, DEV.sw, DEV.sw.t.b),
}

/* 6 根导线（设计坐标折线）：全部直角、各占通道、零交叉 */
const WIRES = [
  // ① 电源 + → 闸刀左柱（同排相邻，绕过两件之间）
  { pts: [PT.bP, [280, PT.bP[1]], [280, PT.sA[1]], PT.sA], color: 'red' },
  // ② 闸刀右柱 → 滑变 B 柱（右下进）：出闸刀右缘 → 上抬 → 滑变右缘外 → 从下侧进柱
  { pts: [PT.sB, [500, PT.sB[1]], [500, 470], [580, 470], [580, 380], [PT.rBR[0], 380], PT.rBR], color: 'red' },
  // ③ 滑片 D → 电流表 + 柱：滑变上方一条横带 → 表右缘外下折 → 横进 + 柱
  { pts: [PT.rTR, [PT.rTR[0], 270], [215, 270], [215, 430], [PT.aP[0], 430], PT.aP], color: 'red' },
  // ④ 电流表 − 柱 → 电源 −：表左缘外落下 → 电源上方折回 → 垂直进 − 柱
  { pts: [PT.aN, [PT.aN[0], 570], [PT.bN[0], 570], PT.bN], color: 'dark' },
  // ⑤ 电压表 − → 电源 −：最左一条竖线（台面外沿），绕开电池卡片后横进 − 柱
  { pts: [PT.vN, [30, PT.vN[1]], [30, 660], [PT.bN[0], 660], PT.bN], color: 'dark' },
  // ⑥ 电压表 3 V → 电源 +：表右缘横出 → 一条竖线直落 + 柱（与 ① 同柱）
  { pts: [PT.vP, [PT.bP[0], PT.vP[1]], PT.bP], color: 'red' },
]

const RED = '#E5352B'
const DARK = '#1F2937'

function wire(ctx, u, ox, oy, pts, color) {
  const p = pts.map(([x, y]) => [ox + x * u, oy + y * u])
  const lw = Math.max(3.4, 5.2 * u)
  ctx.save()
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  // 外皮
  ctx.strokeStyle = color === 'red' ? '#A8261E' : '#101820'
  ctx.lineWidth = lw + 2.2 * u
  ctx.beginPath()
  p.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])))
  ctx.stroke()
  // 线芯
  ctx.strokeStyle = color === 'red' ? RED : DARK
  ctx.lineWidth = lw
  ctx.beginPath()
  p.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])))
  ctx.stroke()
  // 顶光
  ctx.strokeStyle = 'rgba(255,255,255,0.42)'
  ctx.lineWidth = lw * 0.30
  ctx.beginPath()
  p.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1] - lw * 0.24) : ctx.moveTo(q[0], q[1] - lw * 0.24)))
  ctx.stroke()
  ctx.restore()
}

function post(ctx, u, ox, oy, pt, fill = '#C8A24A') {
  const x = ox + pt[0] * u
  const y = oy + pt[1] * u
  const r = Math.max(3.2, 5.0 * u)
  ctx.save()
  ctx.beginPath()
  ctx.arc(x, y, r + 1.2 * u, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(38,50,60,0.28)'
  ctx.fill()
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.45, r * 0.15, x, y, r)
  g.addColorStop(0, '#F6E4B4')
  g.addColorStop(0.55, fill)
  g.addColorStop(1, '#8A6A28')
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = g
  ctx.fill()
  ctx.restore()
}

/**
 * 画整张「测电动势和内阻」实验台。
 * @param {CanvasRenderingContext2D} ctx
 * @param {{x:number,y:number,w:number,h:number}} c  设计坐标 660×740 对应的像素矩形
 * @param {{closed:boolean, ratio:number, R:number}} st
 * @param {number} k  场景缩放（与 c 一致，用于字号）
 * @param {{compact?:boolean, pv?:number, pa?:number}} o
 */
export function drawEmfBench(ctx, c, st, k, o = {}) {
  loadBenchPhotos()
  const u = Math.min(c.w / W, c.h / H)
  const ox = c.x + (c.w - W * u) / 2
  const oy = c.y + (c.h - H * u) / 2
  const X = (x) => ox + x * u
  const Y = (y) => oy + y * u
  const fs = (v) => Math.max(8, Math.round(v * u))

  // ── 台垫 + 网格 ──
  ctx.save()
  const bg = ctx.createLinearGradient(c.x, c.y, c.x, c.y + c.h)
  bg.addColorStop(0, '#FBFDFE')
  bg.addColorStop(1, '#EEF4F7')
  rr(ctx, ox, oy, W * u, H * u, 12 * u)
  ctx.fillStyle = bg
  ctx.fill()
  ctx.save()
  ctx.beginPath()
  rr(ctx, ox, oy, W * u, H * u, 12 * u)
  ctx.clip()
  ctx.strokeStyle = 'rgba(148,177,196,0.16)'
  ctx.lineWidth = 1
  for (let x = 20; x < W; x += 20) {
    ctx.beginPath(); ctx.moveTo(X(x), oy); ctx.lineTo(X(x), oy + H * u); ctx.stroke()
  }
  for (let y = 20; y < H; y += 20) {
    ctx.beginPath(); ctx.moveTo(ox, Y(y)); ctx.lineTo(ox + W * u, Y(y)); ctx.stroke()
  }
  ctx.restore()
  ctx.restore()

  // ── 导线（先画，线头会被器材和接线柱压住，看起来是插进柱里）──
  if (benchPhotosReady()) {
    for (const w of WIRES) wire(ctx, u, ox, oy, w.pts, w.color)
  }

  // ── 器材 ──
  const bx = (b) => ({ x: X(b.x), y: Y(b.y), w: b.w * u, h: b.h * u })
  const pv = clamp(o.pv ?? (st.U ?? 0) / 3, -0.02, 1.06)   // 甲接法：闸刀断开时 V 直接量 ε，也有读数
  const pa = clamp(o.pa ?? (st.closed ? st.I / 0.6 : 0), -0.02, 1.06)
  drawBatteryArt(ctx, bx(BOX.bat), k)
  drawSwitchArt(ctx, bx(BOX.sw), !!st.closed)
  /* 滑变是限流接法：B 柱（线圈右端）进、滑片 D 出 → 通电流的是「滑片 → 右端」那一段，
     没接到线圈左端（A 柱空着），所以左段绝不能着金色。滑片位置与高亮段同源：
     用实际接入电阻 R 反推，接入 R 占 20 Ω 的几分之几，高亮段就占线圈的几分之几
     （R 最小 5 Ω，即滑片最多推到线圈 3/4 处，与场景里的拖动热区口径一致）。 */
  const rhB = bx(BOX.rh)
  const coilXL = rhB.x + (DEV.rh.coil[0] / DEV.rh.w) * rhB.w
  const coilXR = rhB.x + (DEV.rh.coil[1] / DEV.rh.w) * rhB.w
  drawRheostatArt(ctx, { rh: rhB, ratio: st.ratio }, st.ratio, !!st.closed, {
    span: 'right',
    wiperX: coilXL + (1 - clamp((st.R ?? RH_OHM) / RH_OHM, 0, 1)) * (coilXR - coilXL),
  })
  drawMeter(ctx, bx(BOX.a), 'a', pa)
  drawMeter(ctx, bx(BOX.v), 'v', pv)

  // ── 接线柱（压在导线端头上）──
  if (benchPhotosReady()) {
    post(ctx, u, ox, oy, PT.vN, '#B9BDC2')
    post(ctx, u, ox, oy, PT.vP, '#B9BDC2')
    post(ctx, u, ox, oy, PT.aN, '#B9BDC2')
    post(ctx, u, ox, oy, PT.aP, '#B9BDC2')
    post(ctx, u, ox, oy, PT.rBR)
    post(ctx, u, ox, oy, PT.rTR)
    post(ctx, u, ox, oy, PT.bN)
    post(ctx, u, ox, oy, PT.bP)
    post(ctx, u, ox, oy, PT.sA)
    post(ctx, u, ox, oy, PT.sB)
  }

  if (o.caption === false) return

  // ── 标注（都放在器材自己的留白里，不压导线）──
  const lbl = { size: fs(9.4), color: '#5B7182', align: 'center' }
  const small = u < 0.55   // 手机横屏：字号有 8 px 下限，相对台面变高，长标注会压到导线，只留最短的
  T(ctx, '电压表 0~3 V（并在电源两端）', X(150), Y(40), { ...lbl, size: fs(9.6), color: '#1565C0', bold: true })
  if (!small) {
    T(ctx, '电流表 0~0.6 A（串联在干路）', X(238), Y(470), { ...lbl, size: fs(9.6), color: '#B3261E', bold: true })
    T(ctx, `滑变 20 Ω · ${(st.R ?? 20).toFixed(1)} Ω`, X(438), Y(286), { ...lbl, bold: true, color: '#4B5A66' })
  } else {
    T(ctx, `滑变 20 Ω · ${(st.R ?? 20).toFixed(1)} Ω`, X(438), Y(444), { ...lbl, bold: true, color: '#4B5A66' })
  }
  T(ctx, '电源（ε ≈ 2.90 V，r ≈ 1.00 Ω）', X(146), Y(676), { ...lbl, size: fs(9.4) })
  T(ctx, st.closed ? '闸刀已合' : '闸刀断开', X(382), Y(546), {
    ...lbl, bold: true, color: st.closed ? '#15803D' : '#B45309',
  })
}