/**
 * multimeterBench.js — 「练习使用多用电表」Tab2 · 1:1 实物实验台（电学第 23 项）
 *
 * 台面 42 × 24 cm，器材按 NB 原厂实拍件 1:1 摆放（`public/assets/equipment/fig/`）：
 *   · MF-47 型指针式多用电表   矢量 1:1（图集 multimeter_c / 万用表* 全是数字表，与教材这台指针表不是同一台，
 *                              故表体按实物面板矢量复刻，沿用「电容器 / 分流器」自制先例）
 *   · 3 V 干电池组             battery_c      两节 1.5 V + 电池座，15 × 4.2 cm
 *   · 单刀开关                 switch_uni_base 底板 7.6 cm，刀身矢量绕刀轴转
 *   · 小灯泡与灯座             bulb_c         灯座板 7.0 × 3.3 cm，黑柱 −、红柱 +
 *   · 半导体二极管             diode_c        NB 图集「9半导体二极管」裁图，5.6 × 3.0 cm
 *   · 断口接线板（铜排）        矢量 1:1，5.2 × 2.6 cm，两柱 + 可掀起的铜排
 *   · 定值电阻板 R₁ 12 Ω / R₂ 12 kΩ  矢量 1:1，6.4 × 3.0 cm（图集无定值电阻件，按图集同款灰底板 + 红黑柱形制）
 *   · 短接铜片                 欧姆调零时两笔尖搭在这里
 *
 * 三条硬口径（与第 18/20/21 项一致）：
 *   ① 实拍件只贴不动部分，会动的部位（指针、旋钮、刀身、铜排）一律矢量重绘；
 *   ② 导线落点只认 `xxxSolid()` 返回的柱位，场景侧不再自己算柱位；
 *   ③ 装配是拖动：器材区按住拖到台面同名虚框才就位，一件落下立刻显示实物。
 */
import { rr, T, hexA, clamp } from './labArtKit.js'
import { efLayout, efStage, efGeom, drawSpace, drawPill, EFC } from './electricFieldRig.js'
import { wirePath, flowDots, postMark, drawSwitch, swSolid } from './selfInductionRig.js'
import { drawGhost } from './capacitorChargeRig.js'
import { drawMultimeter } from './multimeterArt.js'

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
const ART = {
  batt: IMG('battery_c'),
  bulb: IMG('bulb_c'),
  diode: IMG('diode_c'),
}
const ready = (im) => !!im && im.complete && im.naturalWidth > 0

/* ==================================================================== */
/*  台面与器材位（cm，y 向上）                                            */
/* ==================================================================== */
export const T2B = { cw: 42, ch: 24 }

export const KEYS = ['mm', 'batt', 'sw', 'brk', 'bulb', 'r1', 'r2', 'diode']

/** 每件器材在台面上的固定机位（组装前后同一位置，虚框即此矩形） */
export const SLOT = {
  mm: { cx: -12.6, cy: -2.0, w: 15.5, h: 10.5 },
  batt: { cx: -13.5, cy: 9.2, w: 15.0, h: 4.22 },
  sw: { cx: -2.0, cy: 9.5, w: 7.6, h: 3.06 },
  brk: { cx: 4.8, cy: 9.5, w: 5.2, h: 2.6 },
  bulb: { cx: 13.2, cy: 9.4, w: 7.0, h: 3.3 },
  r1: { cx: 5.4, cy: 4.2, w: 6.4, h: 3.0 },
  r2: { cx: 5.4, cy: -1.4, w: 6.4, h: 3.0 },
  diode: { cx: 13.6, cy: 2.0, w: 5.6, h: 3.0 },
}

export const NAMES = {
  mm: '多用电表 MF-47',
  batt: '3 V 干电池组',
  sw: '单刀开关',
  brk: '断口接线板（铜排）',
  bulb: '小灯泡与灯座',
  r1: '定值电阻 R₁ 12 Ω',
  r2: '定值电阻 R₂ 12 kΩ',
  diode: '半导体二极管',
}

export const DESC = {
  mm: '指针式，Ω×1 中值 15 Ω',
  batt: '两节 1.5 V，15 × 4.2 cm',
  sw: 'NB 底座，刀身绕刀轴转',
  brk: '掀开铜排把表串进去',
  bulb: '2.5 V 0.3 A，黑柱 − 红柱 +',
  r1: '色环 棕红黑金',
  r2: '色环 棕红黑橙',
  diode: 'NB 图集件，黑笔接 ＋ 才导通',
}

/** 欧姆调零用的短接铜片（摆在台面右侧空处，两笔尖搭上去短接） */
export const SHORT_PAD = { cx: 12.4, cy: -6.6, w: 2.8, h: 1.1 }
/** 表笔搁置点（不测的时候笔尖并排放在表右侧，避开表盘） */
export const REST = { red: { x: -8.7, y: -8.6 }, black: { x: -5.3, y: -8.6 } }
/** 长回线走的台面后沿 */
const LANE_BACK = 11.55

/* ==================================================================== */
/*  画布几何                                                            */
/* ==================================================================== */
export function benchGeom(W, H) {
  const L = efLayout(W, H)
  const stage = efStage(L, { top: 34, bot: 20, pad: 10 })
  const g = efGeom(stage, { cw: T2B.cw, ch: T2B.ch })
  return { L, stage, g }
}

/** 画布 CSS px（0..W）→ 台面 cm，与 benchGeom 的居中变换一致 */
export function benchCM(W, H, px, py) {
  const { L, g } = benchGeom(W, H)
  const dx = (px - W / 2) / L.k
  const dy = (py - H / 2) / L.k
  return { x: (dx - g.ox) / g.s, y: (g.oy - dy) / g.s }
}

/** 台面 cm → 画布 CSS px（QA / 提示定位用） */
export function cmToCanvas(W, H, cmx, cmy) {
  const { L, g } = benchGeom(W, H)
  return { x: g.X(cmx) * L.k + W / 2, y: g.Y(cmy) * L.k + H / 2 }
}

/** 绘图空间 px → 台面 cm */
export function toCM(g, px, py) {
  return { x: (px - g.ox) / g.s, y: (g.oy - py) / g.s }
}

/* ==================================================================== */
/*  木台面                                                              */
/* ==================================================================== */
export function drawBenchTop(ctx, g) {
  const x0 = g.X(-T2B.cw / 2)
  const x1 = g.X(T2B.cw / 2)
  const yT = g.Y(T2B.ch / 2)
  const yB = g.Y(-T2B.ch / 2)
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.30)'
  rr(ctx, x0 + 4, yT + 7, x1 - x0, yB - yT, 14)
  ctx.fill()
  const gd = ctx.createLinearGradient(0, yT, 0, yB)
  gd.addColorStop(0, 'rgba(66,48,34,0.97)')
  gd.addColorStop(0.46, 'rgba(47,35,25,0.97)')
  gd.addColorStop(1, 'rgba(28,21,15,0.98)')
  ctx.fillStyle = gd
  rr(ctx, x0, yT, x1 - x0, yB - yT, 12)
  ctx.fill()
  ctx.strokeStyle = 'rgba(216,178,106,0.24)'
  ctx.lineWidth = 1.4
  rr(ctx, x0, yT, x1 - x0, yB - yT, 12)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,220,170,0.05)'
  ctx.lineWidth = 0.8
  for (let i = 0; i < 9; i += 1) {
    const y = yT + 10 + i * ((yB - yT - 20) / 8)
    ctx.beginPath()
    ctx.moveTo(x0 + 16, y)
    ctx.bezierCurveTo(g.X(-10), y + 3, g.X(10), y - 3, x1 - 16, y + 1)
    ctx.stroke()
  }
  ctx.fillStyle = 'rgba(0,0,0,0.22)'
  ctx.fillRect(x0 + 6, yT + 2, x1 - x0 - 12, 5)
  ctx.restore()
}

/* ==================================================================== */
/*  公共：板式底座 + 接线柱                                              */
/* ==================================================================== */
function plateSolid(g, slot) {
  const w = slot.w * g.s
  const h = slot.h * g.s
  const x = g.X(slot.cx - slot.w / 2)
  const y = g.Y(slot.cy + slot.h / 2)
  return { x, y, w, h, x0: x, x1: x + w, y0: y, y1: y + h, cx: x + w / 2 }
}

/** NB 图集那种「银灰底板 + 红/黑接线柱」的小板 */
function drawPlate(ctx, P, { thick = 0.42 } = {}) {
  const yTop = P.y + P.h * (1 - thick) * 0.52
  const ph = P.h * thick
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.34)'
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
  return { yTop, yBot: yTop + ph, midY: yTop + ph * 0.32 }
}

function drawPostCap(ctx, x, y, r, cap) {
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.34)'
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
  ctx.strokeStyle = 'rgba(60,70,80,0.45)'
  ctx.lineWidth = Math.max(0.5, r * 0.12)
  rr(ctx, x - r * 1.05, y - r * 0.5, r * 2.1, r * 1.15, r * 0.32)
  ctx.stroke()
  const cg = ctx.createRadialGradient(x - r * 0.3, y - r * 0.5, r * 0.15, x, y - r * 0.1, r)
  cg.addColorStop(0, cap === '#C62828' ? '#E4544C' : '#4A5057')
  cg.addColorStop(0.55, cap)
  cg.addColorStop(1, cap === '#C62828' ? '#7E1B16' : '#0B0D10')
  ctx.fillStyle = cg
  ctx.beginPath()
  ctx.arc(x, y - r * 0.12, r * 0.74, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'
  ctx.lineWidth = Math.max(0.4, r * 0.1)
  ctx.stroke()
  ctx.restore()
}

/* ==================================================================== */
/*  3 V 干电池组（NB battery_c，1024×288）                               */
/* ==================================================================== */
export function battSolid(g, slot) {
  const P = plateSolid(g, slot)
  return {
    ...P,
    neg: { x: P.x + P.w * 0.105, y: P.y + P.h * 0.45 },
    pos: { x: P.x + P.w * 0.92, y: P.y + P.h * 0.52 },
  }
}

export function drawBatt(ctx, g, slot, { caption = '' } = {}) {
  const B = battSolid(g, slot)
  const im = ART.batt
  ctx.save()
  if (ready(im)) {
    ctx.drawImage(im, B.x, B.y, B.w, B.h)
  } else {
    ctx.fillStyle = '#8E9AA4'
    rr(ctx, B.x + B.w * 0.1, B.y + B.h * 0.6, B.w * 0.8, B.h * 0.35, 2)
    ctx.fill()
  }
  if (caption) {
    T(ctx, caption, B.cx, B.y1 + Math.max(8, g.s * 0.62), {
      size: Math.max(7, g.s * 0.52), color: hexA('#F3E6CE', 0.95), bold: true, align: 'center',
    })
  }
  ctx.restore()
  return B
}

/* ==================================================================== */
/*  小灯泡与灯座（NB bulb_c，256×121）                                    */
/* ==================================================================== */
const BULB = { a: [0.148, 0.627], b: [0.830, 0.627], glass: [0.5, 0.28] }

export function bulbSolid(g, slot) {
  const P = plateSolid(g, slot)
  const at = (f) => ({ x: P.x + f[0] * P.w, y: P.y + f[1] * P.h })
  return {
    ...P,
    L: at(BULB.a),
    R: at(BULB.b),
    glass: at(BULB.glass),
  }
}

export function drawBulbStation(ctx, g, slot, { lit = 0, caption = '', jumpOpen = false } = {}) {
  const B = bulbSolid(g, slot)
  const im = ART.bulb
  ctx.save()
  if (ready(im)) {
    ctx.drawImage(im, B.x, B.y, B.w, B.h)
  } else {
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
  if (caption) {
    T(ctx, caption, B.cx, B.y1 + Math.max(8, g.s * 0.62), {
      size: Math.max(7, g.s * 0.52), color: hexA('#F3E6CE', 0.95), bold: true, align: 'center',
    })
  }
  if (jumpOpen) {
    /* 断口不在灯座上：这里只提示「灯座两柱可夹表笔」 */
    void jumpOpen
  }
  ctx.restore()
  return B
}

/* ==================================================================== */
/*  半导体二极管（NB 图集件 9半导体二极管 裁图，256×203）                  */
/* ==================================================================== */
const DIODE = { a: [0.175, 0.845], k: [0.862, 0.862] }

export function diodeSolid(g, slot) {
  const P = plateSolid(g, slot)
  const at = (f) => ({ x: P.x + f[0] * P.w, y: P.y + f[1] * P.h })
  return { ...P, da: at(DIODE.a), dk: at(DIODE.k) }
}

export function drawDiodeStation(ctx, g, slot, { caption = '', on = false } = {}) {
  const D = diodeSolid(g, slot)
  const im = ART.diode
  ctx.save()
  if (ready(im)) {
    ctx.drawImage(im, D.x, D.y, D.w, D.h)
  } else {
    ctx.fillStyle = '#B7C0C8'
    rr(ctx, D.x, D.y + D.h * 0.7, D.w, D.h * 0.22, 3)
    ctx.fill()
  }
  if (on) {
    ctx.strokeStyle = 'rgba(255,193,77,0.9)'
    ctx.lineWidth = Math.max(1.2, g.s * 0.2)
    rr(ctx, D.x0 + 2, D.y0 + 2, D.w - 4, D.h - 4, 6)
    ctx.stroke()
  }
  if (caption) {
    T(ctx, caption, D.cx, D.y1 + Math.max(8, g.s * 0.62), {
      size: Math.max(7, g.s * 0.52), color: hexA('#F3E6CE', 0.95), bold: true, align: 'center',
    })
  }
  ctx.restore()
  return D
}

/* ==================================================================== */
/*  定值电阻板（矢量 1:1：图集无定值电阻件，按同款灰底板 + 红黑柱形制）      */
/* ==================================================================== */
export function rBoardSolid(g, slot) {
  const P = plateSolid(g, slot)
  return {
    ...P,
    a: { x: P.x + P.w * 0.155, y: P.y + P.h * 0.70 },
    b: { x: P.x + P.w * 0.845, y: P.y + P.h * 0.70 },
  }
}

const RING_C = {
  棕: '#7A4A21', 红: '#C62828', 黑: '#1D2024', 橙: '#E8761F', 金: '#C9A227',
}

export function drawRBoard(ctx, g, slot, { caption = '', value = '', rings = ['棕', '红', '黑', '金'] } = {}) {
  const R = rBoardSolid(g, slot)
  const plate = drawPlate(ctx, R, { thick: 0.4 })
  const capR = Math.max(2.4, g.s * 0.2)
  const postY = R.y + R.h * 0.70
  /* 引脚 */
  const bx0 = R.x + R.w * 0.30
  const bx1 = R.x + R.w * 0.70
  ctx.save()
  ctx.strokeStyle = '#B9C2CB'
  ctx.lineWidth = Math.max(1, g.s * 0.09)
  ctx.beginPath()
  ctx.moveTo(R.a.x, postY)
  ctx.lineTo(bx0, plate.yTop + plate.yBot - plate.yTop)
  ctx.moveTo(bx1, plate.yTop + (plate.yBot - plate.yTop))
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
  /* 端帽 */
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
  if (caption) {
    T(ctx, caption, R.cx, R.y1 + Math.max(8, g.s * 0.62), {
      size: Math.max(7, g.s * 0.52), color: hexA('#F3E6CE', 0.95), bold: true, align: 'center',
    })
  }
  if (value) {
    T(ctx, value, R.cx, R.y1 + Math.max(16, g.s * 1.16), {
      size: Math.max(6.4, g.s * 0.46), color: 'rgba(255,214,140,0.95)', bold: true, align: 'center',
    })
  }
  return R
}

/* ==================================================================== */
/*  断口接线板（铜排可掀起：掀开后两柱就是串表的两个接点）                  */
/* ==================================================================== */
export function brkSolid(g, slot) {
  const P = plateSolid(g, slot)
  return {
    ...P,
    l: { x: P.x + P.w * 0.18, y: P.y + P.h * 0.62 },
    r: { x: P.x + P.w * 0.82, y: P.y + P.h * 0.62 },
  }
}

export function drawBrk(ctx, g, slot, { closed = true, caption = '' } = {}) {
  const B = brkSolid(g, slot)
  const plate = drawPlate(ctx, B, { thick: 0.44 })
  const capR = Math.max(2.2, g.s * 0.18)
  const y = B.l.y
  ctx.save()
  if (closed) {
    const barH = Math.max(3, g.s * 0.34)
    const gd = ctx.createLinearGradient(0, y - barH, 0, y + barH * 0.3)
    gd.addColorStop(0, '#F6D79A')
    gd.addColorStop(0.35, '#D9A24A')
    gd.addColorStop(0.75, '#A8702A')
    gd.addColorStop(1, '#7C4E1C')
    ctx.fillStyle = gd
    rr(ctx, B.l.x - capR * 0.4, y - barH * 0.95, B.r.x - B.l.x + capR * 0.8, barH, barH * 0.3)
    ctx.fill()
    ctx.strokeStyle = 'rgba(70,44,16,0.55)'
    ctx.lineWidth = Math.max(0.5, barH * 0.12)
    rr(ctx, B.l.x - capR * 0.4, y - barH * 0.95, B.r.x - B.l.x + capR * 0.8, barH, barH * 0.3)
    ctx.stroke()
  } else {
    /* 掀起的铜排：绕左柱转 -58°，右端离柱，露出断口 */
    const len = B.r.x - B.l.x
    ctx.translate(B.l.x, y)
    ctx.rotate((-58 * Math.PI) / 180)
    const barH = Math.max(3, g.s * 0.34)
    const gd = ctx.createLinearGradient(0, -barH, 0, barH * 0.3)
    gd.addColorStop(0, '#F6D79A')
    gd.addColorStop(0.35, '#D9A24A')
    gd.addColorStop(1, '#7C4E1C')
    ctx.fillStyle = gd
    rr(ctx, 0, -barH * 0.95, len, barH, barH * 0.3)
    ctx.fill()
    ctx.strokeStyle = 'rgba(70,44,16,0.55)'
    ctx.lineWidth = Math.max(0.5, barH * 0.12)
    rr(ctx, 0, -barH * 0.95, len, barH, barH * 0.3)
    ctx.stroke()
  }
  ctx.restore()
  drawPostCap(ctx, B.l.x, y, capR, '#C62828')
  drawPostCap(ctx, B.r.x, y, capR, '#22262B')
  /* 断口标记：掀开时两柱之间画一段红色虚线，提示「这里串表」 */
  if (!closed) {
    ctx.save()
    ctx.setLineDash([4, 4])
    ctx.strokeStyle = 'rgba(255,120,110,0.8)'
    ctx.lineWidth = Math.max(1, g.s * 0.1)
    ctx.beginPath()
    ctx.moveTo(B.l.x + capR, y - capR * 1.5)
    ctx.lineTo(B.r.x - capR, y - capR * 1.5)
    ctx.stroke()
    ctx.restore()
  }
  if (caption) {
    T(ctx, caption, B.cx, B.y1 + Math.max(8, g.s * 0.62), {
      size: Math.max(7, g.s * 0.52), color: hexA('#F3E6CE', 0.95), bold: true, align: 'center',
    })
  }
  void plate
  return B
}

/* ==================================================================== */
/*  多用电表（矢量 1:1 MF-47，表体 15.5 × 10.5 cm）                       */
/* ==================================================================== */
export function mmSolid(g, slot) {
  return plateSolid(g, slot)
}

export function drawMM(ctx, g, slot, st = {}) {
  const P = mmSolid(g, slot)
  const rect = { x: P.x, y: P.y, w: P.w, h: P.h }
  const geo = drawMultimeter(ctx, rect, st)
  return { ...P, ...geo, box: rect }
}

/* ==================================================================== */
/*  短接铜片                                                            */
/* ==================================================================== */
export function drawShortPad(ctx, g) {
  const P = plateSolid(g, SHORT_PAD)
  const capR = Math.max(2, g.s * 0.16)
  drawPlate(ctx, P, { thick: 0.5 })
  const y = P.y + P.h * 0.54
  ctx.save()
  const gd = ctx.createLinearGradient(0, y - g.s * 0.22, 0, y + g.s * 0.12)
  gd.addColorStop(0, '#F6D79A')
  gd.addColorStop(0.4, '#D9A24A')
  gd.addColorStop(1, '#8C5A20')
  ctx.fillStyle = gd
  rr(ctx, P.x0 + P.w * 0.12, y - g.s * 0.16, P.w * 0.76, g.s * 0.26, g.s * 0.1)
  ctx.fill()
  ctx.restore()
  drawPostCap(ctx, P.x0 + P.w * 0.12, y, capR, '#22262B')
  drawPostCap(ctx, P.x0 + P.w * 0.88, y, capR, '#C62828')
  T(ctx, '短接片', P.cx, P.y1 + Math.max(7, g.s * 0.5), {
    size: Math.max(6.6, g.s * 0.46), color: hexA('#F3E6CE', 0.9), bold: true, align: 'center',
  })
  return { pad: { x: P.cx, y: y - g.s * 0.05, r: Math.max(6, P.w * 0.22) } }
}

/* ==================================================================== */
/*  导线（器材 → 导线顺序：导线压在器材上，柱位处自然收口）                  */
/* ==================================================================== */
function P(g, x, y) { return [g.X(x), g.Y(y)] }
function cmOfPx(g, p) { return { x: (p[0] - g.ox) / g.s, y: (g.oy - p[1]) / g.s } }

export function drawLampWires(ctx, g, S, { on = 0, phase = 0 } = {}) {
  if (!S.batt || !S.sw || !S.brk || !S.bulb) return null
  const c = (p) => cmOfPx(g, [p.x, p.y])
  const bp = c(S.batt.pos)
  const bn = c(S.batt.neg)
  const sh = c(S.sw.hinge)
  const st = c(S.sw.hit)
  const bl = c(S.brk.l)
  const br = c(S.brk.r)
  const lu = c(S.bulb.L)
  const lr = c(S.bulb.R)

  const seg = []
  /* ① 电源 + → 开关刀轴 */
  seg.push([S.batt.pos, P(g, bp.x + 0.5, bp.y), P(g, sh.x - 0.6, bp.y), P(g, sh.x - 0.6, sh.y), S.sw.hinge])
  /* ② 开关刀尖 → 断口左柱 */
  seg.push([S.sw.hit, P(g, st.x + 0.6, st.y), P(g, bl.x - 0.6, st.y), P(g, bl.x - 0.6, bl.y), S.brk.l])
  /* ③ 断口右柱 → 灯座黑柱 */
  seg.push([S.brk.r, P(g, br.x + 0.6, br.y), P(g, lu.x - 0.7, br.y), P(g, lu.x - 0.7, lu.y), S.bulb.L])
  /* ④ 灯座红柱 → 后沿长回线 → 电源 − */
  seg.push([
    S.bulb.R,
    P(g, lr.x + 0.8, lr.y),
    P(g, lr.x + 0.8, LANE_BACK),
    P(g, bn.x - 0.9, LANE_BACK),
    P(g, bn.x - 0.9, bn.y),
    S.batt.neg,
  ])

  for (const pts of seg) wirePath(ctx, pts, { on, w: Math.max(2.2, g.s * 0.13) })
  if (on > 0.02) {
    const all = seg.flatMap((s2, i) => (i === 0 ? s2 : s2.slice(1)))
    flowDots(ctx, all, { on: 0.35 + 0.65 * Math.min(1, on), phase, gap: Math.max(22, g.s * 2.4) })
  }
  return seg
}

/* ==================================================================== */
/*  虚框（还没装的器材）                                                 */
/* ==================================================================== */
export function drawSlotGhost(ctx, g, key, { hot = false } = {}) {
  const s = SLOT[key]
  const x = g.X(s.cx - s.w / 2) - 3
  const y = g.Y(s.cy + s.h / 2) - 3
  const w = s.w * g.s + 6
  const h = s.h * g.s + 6
  drawGhost(ctx, { x, y, w, h, label: NAMES[key] })
  if (hot) {
    ctx.save()
    ctx.setLineDash([7, 5])
    ctx.strokeStyle = 'rgba(255,193,77,0.95)'
    ctx.lineWidth = 2.4
    rr(ctx, x, y, w, h, 8)
    ctx.stroke()
    ctx.restore()
    T(ctx, '松手放这里', x + w / 2, y - 9, {
      size: Math.max(8, g.s * 0.6), color: EFC.amber, bold: true, align: 'center',
    })
  }
}

/* ==================================================================== */
/*  顶部/底部状态                                                       */
/* ==================================================================== */
export function drawBenchChrome(ctx, g, stage, { head = '', tip = '', tone = 'info', compact = false } = {}) {
  if (!compact && head) {
    T(ctx, head, stage.x0 + 2, stage.top + 3, { size: 9.6, color: EFC.ink, bold: true })
  }
  if (!compact && tip) {
    drawPill(ctx, stage.cx, stage.bot + 7, tip, {
      color: EFC.ink, fs: 8.8, bg: 'rgba(12,22,38,0.9)',
      border: tone === 'warn' ? 'rgba(255,140,120,0.6)' : 'rgba(120,170,215,0.4)',
    })
  }
  void g
}

export { drawSwitch, swSolid, drawSpace, postMark, clamp }