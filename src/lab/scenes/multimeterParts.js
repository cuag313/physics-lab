/**
 * multimeterParts.js — 「练习使用多用电表」Tab2 卡片内的 NB 1:1 器件画法
 *
 * 只负责「器材本体」怎么画：按 NB 原厂实拍件尺寸 1:1（cm 定标），
 * 卡片版式、交互与任务判定仍留在 MultimeterScene.jsx。
 *
 *   · 3 V 干电池组        battery_c           15 × 4.22 cm
 *   · 单刀开关            selfInductionRig    7.6 × 3.06 cm（刀身绕刀轴转）
 *   · 断口接线板（铜排）   矢量 1:1            5.2 × 2.6 cm
 *   · 小灯泡与灯座        bulb_c              7.0 × 3.3 cm
 *   · 半导体二极管        diode_c             5.6 × 3.0 cm
 *   · 定值电阻板          矢量 1:1            6.4 × 3.0 cm（图集无定值电阻件）
 *
 * 同一张卡内所有器件共用 one 比例尺（约 24–30 px/cm），互相比例一致。
 */
import { rr, T, drawBoard } from './labArtKit.js'
import { drawSwitch, swSolid } from './selfInductionRig.js'

/* ==================================================================== */
/*  实拍件                                                              */
/* ==================================================================== */
const FIG_V = '20261226a'
const IMG = (name) => {
  if (typeof window === 'undefined' || typeof window.Image !== 'function') return null
  const im = new window.Image()
  im.decoding = 'async'
  im.src = `/physics-lab/assets/equipment/fig/${name}.png?v=${FIG_V}`
  return im
}
const ART = { batt: IMG('battery_c'), bulb: IMG('bulb_c'), diode: IMG('diode_c') }
const ready = (im) => !!im && im.complete && im.naturalWidth > 0

/* ==================================================================== */
/*  cm → px 几何                                                        */
/* ==================================================================== */
/** 以 (x0, yBot) 为 cm 原点、s px/cm 的换算（y 向上为正） */
export function partGeom(x0, yBot, s) {
  return { s, ox: x0, oy: yBot, X: (u) => x0 + u * s, Y: (v) => yBot - v * s }
}

function slotOf(cx, cy, w, h) { return { cx, cy, w, h } }

function plateSolid(g, slot) {
  const w = slot.w * g.s
  const h = slot.h * g.s
  const x = g.X(slot.cx - slot.w / 2)
  const y = g.Y(slot.cy + slot.h / 2)
  return { x, y, w, h, x0: x, x1: x + w, y0: y, y1: y + h, cx: x + w / 2 }
}

/** NB 图集那种「银灰底板」小板 */
function drawPlate(ctx, P, { thick = 0.42 } = {}) {
  const yTop = P.y + P.h * (1 - thick) * 0.52
  const ph = P.h * thick
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.20)'
  rr(ctx, P.x0 + P.w * 0.02, yTop + ph * 0.72, P.w * 0.96, ph * 0.9, ph * 0.28)
  ctx.fill()
  const gd = ctx.createLinearGradient(0, yTop, 0, yTop + ph)
  gd.addColorStop(0, '#F1F4F7')
  gd.addColorStop(0.24, '#CDD5DD')
  gd.addColorStop(0.62, '#A9B3BC')
  gd.addColorStop(1, '#7C8790')
  ctx.fillStyle = gd
  rr(ctx, P.x0, yTop, P.w, ph, ph * 0.24)
  ctx.fill()
  ctx.strokeStyle = 'rgba(58,68,78,0.35)'
  ctx.lineWidth = Math.max(0.6, ph * 0.06)
  rr(ctx, P.x0, yTop, P.w, ph, ph * 0.24)
  ctx.stroke()
  ctx.restore()
  return { yTop, yBot: yTop + ph }
}

function drawPostCap(ctx, x, y, r, cap) {
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.24)'
  ctx.beginPath()
  ctx.ellipse(x + r * 0.18, y + r * 0.42, r * 1.02, r * 0.5, 0, 0, Math.PI * 2)
  ctx.fill()
  const gd = ctx.createLinearGradient(x - r, y - r, x + r, y + r)
  gd.addColorStop(0, '#F6F9FB')
  gd.addColorStop(0.35, '#D3DBE2')
  gd.addColorStop(1, '#8A949D')
  ctx.fillStyle = gd
  rr(ctx, x - r * 1.05, y - r * 0.5, r * 2.1, r * 1.15, r * 0.32)
  ctx.fill()
  const cg = ctx.createRadialGradient(x - r * 0.3, y - r * 0.5, r * 0.15, x, y - r * 0.1, r)
  cg.addColorStop(0, cap === '#C62828' ? '#E4544C' : '#4A5057')
  cg.addColorStop(0.55, cap)
  cg.addColorStop(1, cap === '#C62828' ? '#7E1B16' : '#0B0D10')
  ctx.fillStyle = cg
  ctx.beginPath()
  ctx.arc(x, y - r * 0.12, r * 0.74, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = 'rgba(0,0,0,0.40)'
  ctx.lineWidth = Math.max(0.4, r * 0.1)
  ctx.stroke()
  ctx.restore()
}

/* ==================================================================== */
/*  器件：电池组 / 灯泡 / 二极管（实拍件）                                 */
/* ==================================================================== */
export function battSolid(g, slot) {
  const P = plateSolid(g, slot)
  return {
    ...P,
    neg: { x: P.x + P.w * 0.100, y: P.y + P.h * 0.640 },
    pos: { x: P.x + P.w * 0.918, y: P.y + P.h * 0.640 },
  }
}

function drawBattPhoto(ctx, g, slot) {
  const B = battSolid(g, slot)
  const im = ART.batt
  ctx.save()
  if (ready(im)) ctx.drawImage(im, B.x, B.y, B.w, B.h)
  else {
    ctx.fillStyle = '#8E9AA4'
    rr(ctx, B.x + B.w * 0.1, B.y + B.h * 0.6, B.w * 0.8, B.h * 0.35, 2)
    ctx.fill()
  }
  ctx.restore()
  return B
}

const BULB = { a: [0.150, 0.660], b: [0.835, 0.660], glass: [0.5, 0.28] }

export function bulbSolid(g, slot) {
  const P = plateSolid(g, slot)
  const at = (f) => ({ x: P.x + f[0] * P.w, y: P.y + f[1] * P.h })
  return { ...P, L: at(BULB.a), R: at(BULB.b), glass: at(BULB.glass) }
}

function drawBulbPhoto(ctx, g, slot, { lit = 0 } = {}) {
  const B = bulbSolid(g, slot)
  const im = ART.bulb
  ctx.save()
  if (ready(im)) ctx.drawImage(im, B.x, B.y, B.w, B.h)
  else {
    ctx.fillStyle = '#B7C0C8'
    rr(ctx, B.x, B.y + B.h * 0.6, B.w, B.h * 0.34, 3)
    ctx.fill()
    ctx.fillStyle = '#EAF0F4'
    ctx.beginPath()
    ctx.arc(B.glass.x, B.glass.y, B.w * 0.16, 0, Math.PI * 2)
    ctx.fill()
  }
  if (lit > 0.02) {
    const r = B.w * (0.2 + 0.16 * lit)
    const gl = ctx.createRadialGradient(B.glass.x, B.glass.y, r * 0.1, B.glass.x, B.glass.y, r)
    gl.addColorStop(0, `rgba(255,246,208,${0.85 * lit})`)
    gl.addColorStop(0.35, `rgba(255,214,110,${0.5 * lit})`)
    gl.addColorStop(1, 'rgba(255,180,60,0)')
    ctx.fillStyle = gl
    ctx.beginPath()
    ctx.arc(B.glass.x, B.glass.y, r, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = `rgba(255,252,232,${0.9 * lit})`
    ctx.beginPath()
    ctx.arc(B.glass.x, B.glass.y, B.w * 0.055, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
  return B
}

const DIODE = { a: [0.175, 0.845], k: [0.862, 0.862] }

export function diodeSolid(g, slot) {
  const P = plateSolid(g, slot)
  const at = (f) => ({ x: P.x + f[0] * P.w, y: P.y + f[1] * P.h })
  return { ...P, da: at(DIODE.a), dk: at(DIODE.k) }
}

function drawDiodePhoto(ctx, g, slot) {
  const D = diodeSolid(g, slot)
  const im = ART.diode
  ctx.save()
  if (ready(im)) ctx.drawImage(im, D.x, D.y, D.w, D.h)
  else {
    ctx.fillStyle = '#B7C0C8'
    rr(ctx, D.x, D.y + D.h * 0.7, D.w, D.h * 0.22, 3)
    ctx.fill()
  }
  ctx.restore()
  return D
}

/* ==================================================================== */
/*  器件：定值电阻板（矢量 1:1，图集无此件）                               */
/* ==================================================================== */
export function rBoardSolid(g, slot) {
  const P = plateSolid(g, slot)
  return {
    ...P,
    a: { x: P.x + P.w * 0.155, y: P.y + P.h * 0.70 },
    b: { x: P.x + P.w * 0.845, y: P.y + P.h * 0.70 },
  }
}

const RING_C = { 棕: '#7A4A21', 红: '#C62828', 黑: '#1D2024', 橙: '#E8761F', 金: '#C9A227' }

function drawRBoardArt(ctx, g, slot, { rings = ['棕', '红', '黑', '金'] } = {}) {
  const R = rBoardSolid(g, slot)
  const plate = drawPlate(ctx, R, { thick: 0.4 })
  const capR = Math.max(2.4, g.s * 0.2)
  const postY = R.y + R.h * 0.70
  const bx0 = R.x + R.w * 0.30
  const bx1 = R.x + R.w * 0.70
  ctx.save()
  ctx.strokeStyle = '#B9C2CB'
  ctx.lineWidth = Math.max(1, g.s * 0.09)
  ctx.beginPath()
  ctx.moveTo(R.a.x, postY)
  ctx.lineTo(bx0, plate.yTop)
  ctx.moveTo(bx1, plate.yTop)
  ctx.lineTo(R.b.x, postY)
  ctx.stroke()
  /* 陶瓷管身 */
  const bh = Math.max(5, R.h * 0.30)
  const by = plate.yTop - bh * 0.62
  const bg = ctx.createLinearGradient(0, by, 0, by + bh)
  bg.addColorStop(0, '#F4E4C2')
  bg.addColorStop(0.42, '#E2CE9E')
  bg.addColorStop(1, '#B99F70')
  ctx.fillStyle = bg
  rr(ctx, bx0, by, bx1 - bx0, bh, bh * 0.22)
  ctx.fill()
  ctx.strokeStyle = 'rgba(90,72,44,0.45)'
  ctx.lineWidth = Math.max(0.5, bh * 0.07)
  rr(ctx, bx0, by, bx1 - bx0, bh, bh * 0.22)
  ctx.stroke()
  ctx.fillStyle = '#C6CED6'
  rr(ctx, bx0, by, (bx1 - bx0) * 0.07, bh, bh * 0.2)
  ctx.fill()
  rr(ctx, bx1 - (bx1 - bx0) * 0.07, by, (bx1 - bx0) * 0.07, bh, bh * 0.2)
  ctx.fill()
  /* 色环 */
  const bandW = Math.max(1.4, (bx1 - bx0) * 0.055)
  const startX = bx0 + (bx1 - bx0) * 0.16
  const step = (bx1 - bx0) * 0.15
  rings.forEach((c, i) => {
    ctx.fillStyle = RING_C[c] || '#333'
    ctx.fillRect(startX + i * step, by + bh * 0.06, bandW, bh * 0.88)
  })
  ctx.restore()
  drawPostCap(ctx, R.a.x, postY, capR, '#C62828')
  drawPostCap(ctx, R.b.x, postY, capR, '#22262B')
  return R
}

/* ==================================================================== */
/*  导线：沿卡片外沿折线「顺接」，末端压进接线柱                            */
/* ==================================================================== */
/** 圆角折线路径（px 坐标），rad 为拐角半径 */
function wirePath(ctx, pts, rad) {
  const n = pts.length
  ctx.beginPath()
  ctx.moveTo(pts[0].x, pts[0].y)
  for (let i = 1; i < n - 1; i += 1) {
    const a = pts[i - 1]
    const b = pts[i]
    const c = pts[i + 1]
    const la = Math.hypot(a.x - b.x, a.y - b.y) || 1
    const lc = Math.hypot(c.x - b.x, c.y - b.y) || 1
    const d1 = Math.min(rad, la / 2)
    const d2 = Math.min(rad, lc / 2)
    ctx.lineTo(b.x + ((a.x - b.x) / la) * d1, b.y + ((a.y - b.y) / la) * d1)
    ctx.quadraticCurveTo(b.x, b.y, b.x + ((c.x - b.x) / lc) * d2, b.y + ((c.y - b.y) / lc) * d2)
  }
  ctx.lineTo(pts[n - 1].x, pts[n - 1].y)
}

function wire(ctx, pts, color, w, rad) {
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  wirePath(ctx, pts, rad)
  ctx.strokeStyle = 'rgba(16,26,32,0.22)'
  ctx.lineWidth = Math.max(3.4, w * 1.7)
  ctx.stroke()
  wirePath(ctx, pts, rad)
  ctx.strokeStyle = color
  ctx.lineWidth = Math.max(2, w)
  ctx.stroke()
  ctx.restore()
}

/** 线头落点：贴在接线柱「柱身」侧下方、由柱子压住，不从柱顶螺母上过。
 *  post 是柱心，from 是导线来向（前一个折点）。 */
function landAt(post, from, pr) {
  const dx = post.x - from.x
  const dy = post.y - from.y
  const L = Math.hypot(dx, dy) || 1
  return {
    x: post.x - (dx / L) * pr * 0.62,
    y: post.y - (dy / L) * pr * 0.62 + pr * 0.52,
  }
}

/* ==================================================================== */
/*  卡片 ①：定值电阻 R₁ / R₂（NB 定值电阻板 6.4 × 3.0 cm）                 */
/* ==================================================================== */
export function drawRCard(ctx, p, k, { hint = true } = {}) {
  drawBoard(ctx, p)
  T(ctx, '定值电阻（先估再选档）', p.x + 14 * k, p.y + 16 * k, {
    size: Math.round(11 * k), bold: true, color: '#25313A',
  })
  const innerH = p.h - 38 * k
  const innerW = p.w - 26 * k
  const s = Math.min(30 * k, (innerH - 18 * k) / 3.0, (innerW * 0.54) / 12.8)
  const top = p.y + 28 * k
  const g = partGeom(p.x + 13 * k, top + 3.0 * s, s)

  const row = (cx, rings, label, ids) => {
    const R = drawRBoardArt(ctx, g, slotOf(cx, 1.5, 6.4, 3.0), { rings })
    T(ctx, label, R.cx, g.Y(-0.55), { size: Math.max(8, 9.5 * k), color: '#4B5A66', align: 'center' })
    return { a: { x: R.a.x, y: R.a.y }, b: { x: R.b.x, y: R.b.y }, ids }
  }
  const r1 = row(3.2, ['棕', '红', '黑', '金'], 'R₁ · 12 Ω', ['r1a', 'r1b'])
  const r2 = row(9.9, ['棕', '红', '黑', '橙'], 'R₂ · 12 kΩ', ['r2a', 'r2b'])

  const posts = {}
  const put = (row2) => {
    posts[row2.ids[0]] = { x: row2.a.x, y: row2.a.y, r: Math.max(6, 7.5 * k) }
    posts[row2.ids[1]] = { x: row2.b.x, y: row2.b.y, r: Math.max(6, 7.5 * k) }
  }
  put(r1)
  put(r2)

  if (hint) {
    const hx = p.x + p.w * 0.60
    const hy = p.y + p.h * 0.34
    T(ctx, '选档口诀', hx, hy, { size: Math.round(10.5 * k), bold: true, color: '#1565C0' })
    T(ctx, '指针落在刻度中段 → 读数最准', hx, hy + 18 * k, { size: Math.round(9 * k), color: '#4B5A66' })
    T(ctx, '12 Ω 用 ×1 档；12 kΩ 用 ×1k 档', hx, hy + 34 * k, { size: Math.round(9 * k), color: '#4B5A66' })
    T(ctx, '换档后必须重新短接调零', hx, hy + 50 * k, { size: Math.round(9 * k), color: '#C2410C', bold: true })
  }
  return { posts, board: p }
}

/* ==================================================================== */
/*  卡片 ②：二极管（NB 图集件 5.6 × 3.0 cm）                               */
/* ==================================================================== */
export function drawDiodeCard(ctx, p, k) {
  drawBoard(ctx, p)
  T(ctx, '二极管（黑表笔接 ＋ 端才导通）', p.x + 14 * k, p.y + 16 * k, {
    size: Math.round(11 * k), bold: true, color: '#25313A',
  })
  const innerH = p.h - 34 * k
  const innerW = p.w - 26 * k
  const s = Math.min(30 * k, (innerH - 12 * k) / 3.0, (innerW * 0.36) / 5.6)
  const top = p.y + 26 * k
  const g = partGeom(p.x + 13 * k, top + 3.0 * s, s)
  const D = drawDiodePhoto(ctx, g, slotOf(2.8, 1.5, 5.6, 3.0))
  T(ctx, '＋ 阳极', D.da.x, g.Y(-0.5), { size: Math.max(7.5, 8.6 * k), color: '#C2410C', align: 'center' })
  T(ctx, '阴极 －', D.dk.x, g.Y(-0.5), { size: Math.max(7.5, 8.6 * k), color: '#4B5A66', align: 'center' })
  const nx = p.x + p.w * 0.46
  T(ctx, '正接读数小 · 反接 ∞', nx, p.y + p.h * 0.46, { size: Math.round(9.5 * k), color: '#4B5A66' })
  T(ctx, 'Ω 档内部电池正极接黑表笔', nx, p.y + p.h * 0.46 + 17 * k, { size: Math.round(9 * k), color: '#6B7A83' })
  return {
    posts: {
      da: { x: D.da.x, y: D.da.y, r: Math.max(6, 7.5 * k) },
      dk: { x: D.dk.x, y: D.dk.y, r: Math.max(6, 7.5 * k) },
    },
    board: p,
  }
}

/* ==================================================================== */
/*  卡片 ③：小灯泡电路（电池组 / 灯座 / 闸刀，全部 NB 1:1）                */
/* ==================================================================== */
export function drawBulbCard(ctx, p, k, st = {}) {
  drawBoard(ctx, p)
  const closed = !!st.closed
  const series = !!st.series
  const lit = st.lit || 0
  const on = lit > 0.05
  T(ctx, '小灯泡电路（断开关串表测流）', p.x + 14 * k, p.y + 16 * k, {
    size: Math.round(11 * k), bold: true, color: '#25313A',
  })
  const status = series ? '表跨在两柱上：0.31 A，灯略暗'
    : closed ? '开关已合，灯亮'
      : '开关断开：两柱跨上表笔即测流'
  T(ctx, status, p.x + p.w - 14 * k, p.y + 16 * k, {
    size: Math.round(9.5 * k), color: series ? '#C2410C' : on ? '#15803D' : '#8A9AA4', align: 'right',
  })

  const innerW = p.w - 28 * k
  const innerH = p.h - 44 * k
  /* 一只开关就够：闸刀本身兼作测流断口——断开后把两根表笔跨在两柱上，
     电流表就替换了开关。电池左下、灯泡上中、闸刀右下，
     三根导线沿卡片外沿折线顺接，绕一周回到电源负极，彼此不交叉。 */
  const single = innerH / innerW < 0.4
  const cmW = single ? 34.5 : 26.0
  const cmH = single ? 5.6 : 11.4
  const s = Math.min(innerW / cmW, innerH / cmH, 26 * k)
  const g = partGeom(p.x + 14 * k, p.y + 44 * k + (innerH + cmH * s) / 2, s)

  const pos = single
    ? { batt: 8.2, bulb: 20.2, sw: 29.8, battY: 2.11, bulbY: 2.0, swY: 1.55 }
    : { batt: 8.4, bulb: 11.9, sw: 20.3, battY: 2.11, bulbY: 8.6, swY: 1.55 }

  const batt = drawBattPhoto(ctx, g, slotOf(pos.batt, pos.battY, 15.0, 4.22))
  const bulb = drawBulbPhoto(ctx, g, slotOf(pos.bulb, pos.bulbY, 7.0, 3.3), { lit })
  const swSlot = slotOf(pos.sw, pos.swY, 7.6, 3.06)
  const sw = swSolid(g, swSlot)
  drawSwitch(ctx, g, { closed, label: '', slot: swSlot })
  /* 闸刀两个接线柱（左黑 / 右红）在底座图上的真实位置：导线与表笔都落这里 */
  const swL = { x: sw.x + sw.w * 0.120, y: sw.y + sw.h * 0.626 }
  const swR = { x: sw.x + sw.w * 0.898, y: sw.y + sw.h * 0.626 }

  const P = (u, v) => ({ x: g.X(u), y: g.Y(v) })
  const RED = '#A3221A'
  const BLK = '#1C1F23'
  const w = Math.max(2.4, 2.9 * k)
  const rad = 0.55 * g.s
  const pr = g.s * 0.3 // 接线柱半径（px）
  /* 线头一律落在柱身侧下方（由柱子压住），不从柱顶螺母上盖过去 */
  const L0 = (post, from) => landAt(post, from, pr)
  const paths = single
    ? [
      /* 单排：电池 → 灯泡 → 闸刀，回线从器件上方绕回电池 − 极 */
      { pts: [batt.pos, bulb.L], color: RED },
      { pts: [bulb.R, swL], color: RED },
      {
        pts: [swR, { x: P(34.0, 0).x, y: swR.y }, P(34.0, 5.0), P(0.3, 5.0),
          { x: P(0.3, 0).x, y: batt.neg.y }, batt.neg],
        color: BLK,
      },
    ]
    : [
      /* 两排：电池 − → 左外沿 → 灯泡左柱；电池 + → 闸刀左柱；闸刀右柱 → 右外沿 → 灯泡右柱 */
      {
        pts: [batt.neg, { x: P(0.55, 0).x, y: batt.neg.y }, { x: P(0.55, 0).x, y: bulb.L.y }, bulb.L],
        color: BLK,
      },
      { pts: [batt.pos, swL], color: RED },
      {
        pts: [swR, { x: P(25.1, 0).x, y: swR.y }, { x: P(25.1, 0).x, y: bulb.R.y }, bulb.R],
        color: RED,
      },
    ]
  for (const pa of paths) {
    const pts = pa.pts.slice()
    /* 两头都换成「柱身落点」；有折点时把相邻折点对到落点高度，走线保持平直 */
    pts[0] = L0(pa.pts[0], pa.pts[1])
    pts[pts.length - 1] = L0(pa.pts[pa.pts.length - 1], pa.pts[pa.pts.length - 2])
    if (pts.length > 2) {
      pts[1] = { x: pa.pts[1].x, y: pts[0].y }
      pts[pts.length - 2] = { x: pa.pts[pa.pts.length - 2].x, y: pts[pts.length - 1].y }
    }
    wire(ctx, pts, pa.color, w, rad)
  }

  T(ctx, '闸刀：点一下合 / 断', sw.cx, Math.min(p.y + p.h - 8 * k, sw.y1 + 15 * k), {
    size: Math.max(7.5, 8.6 * k), color: '#6B7A83', align: 'center',
  })
  if (st.caption !== false) {
    T(ctx, '灯泡两端（测电压并联）', bulb.glass.x, Math.max(p.y + 24 * k, bulb.y - 8 * k), {
      size: Math.round(9 * k), color: '#4B5A66', align: 'center',
    })
  }

  return {
    posts: {
      bulbL: { x: bulb.L.x, y: bulb.L.y, r: Math.max(6, 7.5 * k) },
      bulbR: { x: bulb.R.x, y: bulb.R.y, r: Math.max(6, 7.5 * k) },
      /* 闸刀两个接线柱就是「测流断口」的两端 */
      brk1: { x: swL.x, y: swL.y, r: Math.max(6, 7.5 * k) },
      brk2: { x: swR.x, y: swR.y, r: Math.max(6, 7.5 * k) },
    },
    switchHit: { x: sw.x0 - 3 * k, y: sw.y0 - 13 * k, w: sw.w + 6 * k, h: sw.h + 26 * k },
    bulb,
  }
}



