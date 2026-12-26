/* ampereBenchPhoto — 「探究安培力影响因素」Tab2 的 NB 风格实物台
 *
 * 器材口径（NB 原厂实拍件优先，图集里没有的用矢量 1:1 复刻并注明）：
 *   · 电流表 0–0.6 A / 0–3 A → ammeterA_n.png（NB 原厂实拍件，本课接 3 A 档）
 *   · 闸刀开关               → switch_c.png（NB 原厂实拍件，开/合两帧）
 *   · 可调直流电源（数显 0–1.2 A）→ 矢量 1:1（NB 图集无同规格件，ampereArt.drawSupply）
 *   · 支架 + 角度盘 + U 形磁铁 + 单匝导线 → 矢量 1:1（ampereArt.drawRig，磁感线垂直纸面向里）
 *   · 0.01 g 无线电子天平 → 矢量 1:1（ampereArt.drawBalance，磁铁压在秤盘上）
 *   · 三根单匝导线 l₁/l₂/l₃ = 1/2/3 cm → 台面上的挂架，点一下换线
 *
 * 台面 = 设计坐标 600×760 的白底网格垫（与「测电动势/测小灯泡」同款），右侧留给读数卡与图像卡。
 * 走线（全部直角、各占通道、零交叉、线头落柱）：
 *   ① 电源 + → 电流表 3 A 柱   ② 电流表 − → 闸刀 a（从下方进柱）
 *   ③ 闸刀 b → 支架左柱         ④ 支架右柱 → 绕台面外沿 → 电源 −
 */
import { rr, T, clamp } from './labArtKit.js'
import { drawRig, drawBalance, drawSupply } from './ampereArt.js'
import {
  DEV, drawMeter, drawSwitchArt, benchPhotosReady, loadBenchPhotos,
} from './bulbBenchPhoto.js'

const W = 600
const H = 760

/* 器材框（设计坐标 600×760）——按电路顺序顺时针排：电流表、电源、闸刀、支架/天平 */
export const BOX = {
  sup: { x: 200, y: 24, w: 168, h: 160 },
  amm: { x: 12, y: 26, w: 140, h: 140 },
  sw: { x: 12, y: 250, w: 158, h: 99 },
  rack: { x: 12, y: 470, w: 158, h: 116 },
  rig: { cx: 400, topY: 260, panY: 590, socketY: 396 },
  bal: { x: 250, y: 604, w: 300, h: 150 },
}

const col = (b, d, t) => [b.x + (t[0] / d.w) * b.w, b.y + (t[1] / d.h) * b.h]
export const PT = {
  sN: [BOX.sup.x + 32, BOX.sup.y + BOX.sup.h - 22],   // 电源 −
  sP: [BOX.sup.x + 80, BOX.sup.y + BOX.sup.h - 22],   // 电源 +
  aN: col(BOX.amm, DEV.a, DEV.a.t.neg),
  aF: col(BOX.amm, DEV.a, DEV.a.t.full),              // 3 A 档柱
  kA: col(BOX.sw, DEV.sw, DEV.sw.t.a),
  kB: col(BOX.sw, DEV.sw, DEV.sw.t.b),
  rA: [BOX.rig.cx - 58, BOX.rig.topY + 20],
  rB: [BOX.rig.cx + 58, BOX.rig.topY + 20],
}

/* 四根导线：一条串联链，每台一条回线，各占通道，零交叉 */
const WIRES = [
  // ① 电源 + → 电流表「3 A」柱（从下方进柱）
  { pts: [PT.sP, [PT.sP[0], 200], [PT.aF[0], 200], PT.aF], color: 'red' },
  // ② 电流表 − → 闸刀左柱（从上往下直进柱）
  { pts: [PT.aN, [PT.aN[0], PT.kA[1]], PT.kA], color: 'dark' },
  // ③ 闸刀右柱 → 支架左柱
  { pts: [PT.kB, [PT.kB[0], 430], [246, 430], [246, PT.rA[1]], PT.rA], color: 'red' },
  // ④ 支架右柱 → 台面右侧转回电源 −
  { pts: [PT.rB, [560, PT.rB[1]], [560, 220], [PT.sN[0], 220], PT.sN], color: 'dark' },
]

const RED = '#E5352B'
const DARK = '#1F2937'

function wire(ctx, u, ox, oy, pts, color) {
  const p = pts.map(([x, y]) => [ox + x * u, oy + y * u])
  const lw = Math.max(3.2, 5.0 * u)
  ctx.save()
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.strokeStyle = color === 'red' ? '#A8261E' : '#101820'
  ctx.lineWidth = lw + 2 * u
  ctx.beginPath()
  p.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])))
  ctx.stroke()
  ctx.strokeStyle = color === 'red' ? RED : DARK
  ctx.lineWidth = lw
  ctx.beginPath()
  p.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])))
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.40)'
  ctx.lineWidth = lw * 0.28
  ctx.beginPath()
  p.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1] - lw * 0.22) : ctx.moveTo(q[0], q[1] - lw * 0.22)))
  ctx.stroke()
  ctx.restore()
}

function post(ctx, x, y, u, fill = '#C8A24A') {
  const r = Math.max(2.8, 4.6 * u)
  ctx.save()
  ctx.beginPath()
  ctx.arc(x, y, r + 1.1 * u, 0, Math.PI * 2)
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

/* 三根单匝导线（挂在台面左下的挂架上，点一下换长度） */
function rackWires(ctx, st, o) {
  const { X, Y, V } = o
  const b = BOX.rack
  const lab = (v) => Math.max(7, Math.round(v * o.u * 10) / 10)
  ctx.save()
  ctx.fillStyle = 'rgba(255,255,255,0.86)'
  rr(ctx, X(b.x), Y(b.y), V(b.w), V(b.h), V(8))
  ctx.fill()
  ctx.strokeStyle = '#D5E0E6'
  ctx.lineWidth = 1
  rr(ctx, X(b.x), Y(b.y), V(b.w), V(b.h), V(8))
  ctx.stroke()
  T(ctx, '单匝导线（点一下换上）', X(b.x + 8), Y(b.y + 15), { size: lab(9.2), color: '#4B5A66', bold: true })
  for (let i = 0; i < 3; i += 1) {
    const active = i === st.lenIdx
    const bx = b.x + 10 + i * 48
    const by = b.y + 30
    const wPx = 10 + (i + 1) * 8
    // 挂架横杆
    ctx.strokeStyle = '#B8C5CE'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(X(bx - 4), Y(by + 2))
    ctx.lineTo(X(bx + wPx + 8), Y(by + 2))
    ctx.stroke()
    // 单匝导线：U 形铜线（长度按 1/2/3 cm 递增）
    ctx.strokeStyle = active ? '#C0763C' : '#B9A48E'
    ctx.lineWidth = V(active ? 2.4 : 1.8)
    ctx.beginPath()
    ctx.moveTo(X(bx), Y(by + 8))
    ctx.lineTo(X(bx), Y(by + 40))
    ctx.lineTo(X(bx + wPx), Y(by + 40))
    ctx.lineTo(X(bx + wPx), Y(by + 8))
    ctx.stroke()
    T(ctx, `${i + 1} cm`, X(bx + wPx / 2), Y(by + 56), {
      size: lab(9), color: active ? '#B9772E' : '#8A959C', align: 'center', bold: active,
    })
    if (active) {
      ctx.strokeStyle = '#E0A25C'
      ctx.lineWidth = 1.4
      rr(ctx, X(bx - 8), Y(by - 4), V(wPx + 16), V(64), V(6))
      ctx.stroke()
    }
    o.hits.push({
      x: X(bx - 8), y: Y(by - 4), w: V(wPx + 16), h: V(64),
      cursor: 'pointer',
      onClick: () => o.act.setLen(i),
    })
  }
  ctx.restore()
}

/**
 * 画整张「探究安培力」实物台。
 * @param {CanvasRenderingContext2D} ctx
 * @param {{x:number,y:number,w:number,h:number}} c 设计坐标 600×760 对应的像素矩形
 * @param {{closed:boolean,I:number,theta:number,lenIdx:number,tare:boolean,reading:number}} st
 * @param {number} k 场景缩放（字号）
 * @param {{compact?:boolean, act?:object, hits?:Array}} o
 */
export function drawAmpereBench(ctx, c, st, k, o = {}) {
  loadBenchPhotos()
  const u = Math.min(c.w / W, c.h / H)
  const ox = c.x + (c.w - W * u) / 2
  const oy = c.y + (c.h - H * u) / 2
  const X = (x) => ox + x * u
  const Y = (y) => oy + y * u
  const V = (v) => v * u
  const fs = (v) => Math.max(7, Math.round(v * u))
  const hits = o.hits || []
  const act = o.act || {}
  const ctxBox = (b) => ({ x: X(b.x), y: Y(b.y), w: b.w * u, h: b.h * u })

  // ── 台垫 + 网格 ──
  ctx.save()
  const bg = ctx.createLinearGradient(c.x, c.y, c.x, c.y + c.h)
  bg.addColorStop(0, '#FBFDFE')
  bg.addColorStop(1, '#EDF3F6')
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

  // ── 导线（先画，线头被器材与接线柱压住）──
  if (benchPhotosReady()) {
    for (const w of WIRES) wire(ctx, u, ox, oy, w.pts, w.color)
  }

  // ── 器材 ──
  const sup = drawSupply(ctx, ctxBox(BOX.sup), 1, { I: st.I, closed: !!st.closed })
  const frac = clamp(st.I / 3, -0.02, 1.06)          // 电流表接 3 A 档
  drawMeter(ctx, ctxBox(BOX.amm), 'a', frac)
  drawSwitchArt(ctx, ctxBox(BOX.sw), !!st.closed)
  rackWires(ctx, st, { X, Y, V, hits, act, u })
  // drawRig 内部按设计单位画（绝对坐标），这里换成设计坐标系再调用
  ctx.save()
  ctx.translate(ox, oy)
  ctx.scale(u, u)
  const rig = drawRig(ctx, {
    cx: BOX.rig.cx, topY: BOX.rig.topY, panY: BOX.rig.panY, socketY: BOX.rig.socketY,
    theta: st.theta, lenCm: st.lenCm, closed: !!st.closed, showLenLabel: false,
  })
  ctx.restore()
  const bal = drawBalance(ctx, ctxBox(BOX.bal), 1, { reading: st.reading, tare: !!st.tare })

  // ── 接线柱（压在导线端头上）──
  if (benchPhotosReady()) {
    post(ctx, X(PT.sN[0]), Y(PT.sN[1]), u, '#B9BDC2')
    post(ctx, X(PT.sP[0]), Y(PT.sP[1]), u)
    post(ctx, X(PT.aN[0]), Y(PT.aN[1]), u, '#B9BDC2')
    post(ctx, X(PT.aF[0]), Y(PT.aF[1]), u, '#B9BDC2')
    post(ctx, X(PT.kA[0]), Y(PT.kA[1]), u)
    post(ctx, X(PT.kB[0]), Y(PT.kB[1]), u)
  }

  // ── 热区：电源开关 / 电流旋钮 / 闸刀 / 天平置零 / 角度盘 ──
  hits.push({
    x: X(sup.switchHit.x), y: Y(sup.switchHit.y), w: V(sup.switchHit.w), h: V(sup.switchHit.h),
    cursor: 'pointer',
    onClick: () => act.toggleSwitch && act.toggleSwitch(),
  })
  hits.push({
    x: X(sup.knob.cx - 26), y: Y(sup.knob.cy - 26), w: V(52), h: V(52),
    cursor: 'ns-resize',
    onDrag: (x, y, dy) => act.setIByDrag && act.setIByDrag(-(dy / u) * 0.012),
    onClick: () => act.focusI && act.focusI(),
  })
  hits.push({
    x: X(BOX.sw.x), y: Y(BOX.sw.y), w: V(BOX.sw.w), h: V(BOX.sw.h),
    cursor: 'pointer',
    onClick: () => act.toggleSwitch && act.toggleSwitch(),
  })
  hits.push({
    x: bal.tare.x, y: bal.tare.y, w: bal.tare.w, h: bal.tare.h,
    cursor: 'pointer',
    onClick: () => act.tare && act.tare(),
  })
  hits.push({
    x: X(rig.dial.cx - rig.dial.r - 6), y: Y(rig.dial.cy - rig.dial.r - 6),
    w: V((rig.dial.r + 6) * 2), h: V((rig.dial.r + 6) * 2),
    cursor: 'grab',
    onDrag: (x, y) => {
      const ang = (Math.atan2(Y(rig.dial.cy) - y, x - X(rig.dial.cx)) * 180) / Math.PI
      if (act.setAngle) act.setAngle(clamp(ang, 0, 90))
    },
    onClick: () => act.focusA && act.focusA(),
  })

  // ── 标注（只留器材没有自述的那几处，统一放在台面顶行）──
  // 紧凑界面（手机横屏）台面只有 300×380，顶行两条标注会压到电流表与电源上，且字号已缩到 3 px 看不清，直接不画
  if (!o.compact) {
    const lbl = { size: fs(8.6), color: '#5B7182', align: 'center' }
    T(ctx, '电流表 0–3 A（串在回路中）', X(82), Y(18), { ...lbl, color: '#B3261E', bold: true })
    T(ctx, '可调直流电源 0–1.2 A', X(284), Y(18), { ...lbl, color: '#1565C0', bold: true })
  }
  return { rig, bal }
}