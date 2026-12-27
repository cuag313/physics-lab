/**
 * meterConversionBench.js — 「电表改装与校准」Tab2 · 1:1 实物校准台（电学第 21 项）
 *
 * 台面 56 × 27 cm，器材全部按 NB 原厂实拍件 1:1 摆放（`public/assets/equipment/fig/`）：
 *   · 3 V 干电池组        battery_c      两节 1.5 V 电池 + 电池座，15 × 4.2 cm
 *   · 6 V 蓄电池          accumulator_c  9 × 9.3 cm（柱位沿用 selfInductionRig.accumSolid）
 *   · 单刀开关            switch_uni_base 底板 7.6 cm（刀身矢量绕左刀座转）
 *   · 滑动变阻器 20 Ω     rheostat_c2    20 × 8.3 cm，四柱（A/B 线圈两端、C/D 滑杆两端）
 *   · 表头 G（1 mA）      ammeter6_c     8.6 × 8.6 cm；表盘白面重绘（刻度 0–1.0 mA / 改装后 0.6 A·3 A）
 *   · 标准电流表          ammeterA_c     8.6 cm，0.6 / 3 A 双量程
 *   · 标准电压表          voltmeter_c    8.4 cm，3 / 15 V 双量程
 *   · 电阻箱 Rf           resbox_c       8 × 10.9 cm，0~9999 Ω
 *   · 分流电阻 Rs         自制分流器（矢量）：0.167 Ω，跨接表头两柱
 *
 * 三条硬口径（与第 18/20 项一致）：
 *   ① 实拍件只贴不动部分；会动/会变的部位（指针、表盘刻度、滑片、开关刀身）一律矢量重绘，
 *      不用「换一张姿态图 + 压暗」冒充档位；
 *   ② 导线落点只认 `xxxSolid()` 返回的接线柱坐标，场景里不再自己算柱位；
 *   ③ 装配是拖动：器材区按住在 DOM 里起拖，落到台面同名虚框才就位，一件落下立刻显示实物。
 */

import { rr, txt, MONO, EFC, efLayout, efStage, efGeom, drawSpace, drawPill, hexA } from './electricFieldRig.js'
import { drawGhost } from './capacitorChargeRig.js'
import { wirePath, flowDots, postMark, drawAccum, accumSolid, drawSwitch, swSolid } from './selfInductionRig.js'

/* ==================================================================== */
/*  实拍件                                                              */
/* ==================================================================== */
const FIG_V = '20261225c'
const IMG = (name) => {
  if (typeof window === 'undefined' || typeof window.Image !== 'function') return null
  const im = new window.Image()
  im.decoding = 'async'
  im.src = `/physics-lab/assets/equipment/fig/${name}.png?v=${FIG_V}`
  return im
}
const ART = {
  batt: IMG('battery_c'),
  gal: IMG('ammeter6_c'),
  std: IMG('ammeterA_c'),
  stdv: IMG('voltmeter_c'),
  rf: IMG('resbox_c'),
  rheo: IMG('rheostat_c2'),
}
const ready = (im) => !!im && im.complete && im.naturalWidth > 0

/* ==================================================================== */
/*  台面与器材清单                                                       */
/* ==================================================================== */
export const T2B = { cw: 56, ch: 27 }

export const KEYS_A = ['batt', 'sw', 'rheo', 'std', 'gal', 'sh']
export const KEYS_V = ['acc', 'sw2', 'rheo2', 'stdv', 'gal2', 'rf']

/** 电流表台（限流接法）：3 V 电池组 + 单刀开关 + 20 Ω 滑变 + 标准电流表 + 表头（跨分流电阻） */
export const SLOT_A = {
  batt: { cx: -20.5, cy: 9.7, w: 15.0, h: 4.22 },
  sw: { cx: -21.0, cy: 3.4, w: 7.6, h: 3.06 },
  rheo: { cx: 5.5, cy: 9.0, w: 20.0, h: 8.30 },
  std: { cx: -8.5, cy: -2.6, w: 8.6, h: 8.6 },
  gal: { cx: 4.2, cy: -2.6, w: 8.6, h: 8.6 },
  sh: { cx: 4.2, cy: -5.9, w: 4.6, h: 2.0 },
}

/**
 * 电压表台（分压接法）：6 V 蓄电池 + 单刀开关 + 20 Ω 滑变（三端）+ 标准电压表 + 表头串电阻箱
 * —— 蓄电池放左下、开关放它右上，两根电源引线都在空处走直线；
 *    两表与电阻箱整体压低一档，把「滑变下沿 ~ 表名牌」之间让成一条干净的中带走线。
 */
export const SLOT_V = {
  acc: { cx: -22.0, cy: 2.0, w: 9.0, h: 9.26 },
  sw2: { cx: -14.0, cy: 7.2, w: 7.6, h: 3.06 },
  rheo2: { cx: 6.0, cy: 9.0, w: 20.0, h: 8.30 },
  stdv: { cx: -9.0, cy: -5.2, w: 8.4, h: 8.57 },
  gal2: { cx: 3.0, cy: -5.2, w: 8.6, h: 8.6 },
  rf: { cx: 17.5, cy: -3.9, w: 8.0, h: 10.9 },
}

export const slotOf = (bench, key) => (bench === 'amp' ? SLOT_A[key] : SLOT_V[key])
export const keysOf = (bench) => (bench === 'amp' ? KEYS_A : KEYS_V)

export const NAMES = {
  batt: '3 V 干电池组',
  sw: '单刀开关',
  rheo: '滑动变阻器 20 Ω',
  std: '标准电流表',
  gal: '表头 G',
  sh: '分流电阻 Rs',
  acc: '6 V 蓄电池',
  sw2: '单刀开关',
  rheo2: '滑动变阻器 20 Ω',
  stdv: '标准电压表',
  gal2: '表头 G',
  rf: '电阻箱 Rf',
}

export const DESC = {
  batt: '两节 1.5 V + 电池座，15 × 4.2 cm',
  sw: 'NB 单刀开关底座，刀身绕左刀座转',
  rheo: '四柱，20 × 8.3 cm，限流一上一下',
  std: 'NB 电流表，0.6 A / 3 A 双量程',
  gal: 'Ig = 1.0 mA，Rg = 100 Ω',
  sh: '0.167 Ω，跨接表头两柱',
  acc: 'NB 蓄电池，9 × 9.3 cm',
  sw2: 'NB 单刀开关底座，刀身绕左刀座转',
  rheo2: '三端接分压器，20 × 8.3 cm',
  stdv: 'NB 电压表，3 V / 15 V 双量程',
  gal2: 'Ig = 1.0 mA，Rg = 100 Ω',
  rf: '0~9999 Ω（1 V 档 900 Ω / 3 V 档 2900 Ω）',
}

/* ==================================================================== */
/*  画布几何                                                            */
/* ==================================================================== */
export function benchGeom(W, H) {
  const L = efLayout(W, H)
  const stage = efStage(L, { top: 46, bot: 24, pad: 10 })
  const g = efGeom(stage, { cw: T2B.cw, ch: T2B.ch })
  return { L, stage, g }
}

/** 绘图空间 px（以画布中心为原点）→ 台面 cm */
export function toCM(g, px, py) {
  return { x: (px - g.ox) / g.s, y: (g.oy - py) / g.s }
}

/** 画布 CSS px（0..W，事件坐标）→ 台面 cm：先按 efLayout 的 k 与中心平移还原绘图空间 */
export function canvasCM(W, H, px, py) {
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

/* ==================================================================== */
/*  木台面                                                              */
/* ==================================================================== */
function drawBenchTop(ctx, g) {
  const x0 = g.X(-T2B.cw / 2)
  const x1 = g.X(T2B.cw / 2)
  const yT = g.Y(T2B.ch / 2)
  const yB = g.Y(-T2B.ch / 2)
  ctx.save()
  /* 台下阴影 */
  ctx.fillStyle = 'rgba(0,0,0,0.28)'
  rr(ctx, x0 + 4, yT + 6, x1 - x0, yB - yT, 14)
  ctx.fill()
  const gd = ctx.createLinearGradient(0, yT, 0, yB)
  gd.addColorStop(0, 'rgba(64,47,33,0.97)')
  gd.addColorStop(0.46, 'rgba(46,34,24,0.97)')
  gd.addColorStop(1, 'rgba(27,20,14,0.98)')
  ctx.fillStyle = gd
  rr(ctx, x0, yT, x1 - x0, yB - yT, 12)
  ctx.fill()
  ctx.strokeStyle = 'rgba(216,178,106,0.24)'
  ctx.lineWidth = 1.4
  rr(ctx, x0, yT, x1 - x0, yB - yT, 12)
  ctx.stroke()
  /* 木纹 */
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
/*  表（表头 / 标准电流表 / 标准电压表）                                  */
/* ==================================================================== */
/* 逐像素实测（原图坐标）：白面矩形、指针轴心、接线柱（y 一致）；表盘刻度重绘 */
const MART = {
  gal: { art: 'gal', iw: 256, ih: 256, face: [25, 27, 206, 143], hub: [128, 164], posts: [59.5, 196.5], postY: 194 },
  std: { art: 'std', iw: 256, ih: 256, face: [24, 30, 208, 140], hub: [128, 166], posts: [63.5, 128, 196.5], postY: 194 },
  stdv: { art: 'stdv', iw: 248, ih: 253, face: [22, 32, 204, 138], hub: [124, 168], posts: [55, 124, 191], postY: 195 },
}

export function meterSolid(g, kind, slot) {
  const A = MART[kind]
  const w = slot.w * g.s
  const h = slot.h * g.s
  const x = g.X(slot.cx - slot.w / 2)
  const y = g.Y(slot.cy + slot.h / 2)
  const fx = (v) => x + (v / A.iw) * w
  const fy = (v) => y + (v / A.ih) * h
  return {
    x, y, w, h, x0: x, x1: x + w, y0: y, y1: y + h, cx: x + w / 2,
    posts: A.posts.map((v) => ({ x: fx(v), y: fy(A.postY) })),
    face: { x: fx(A.face[0]), y: fy(A.face[1]), w: (A.face[2] / A.iw) * w, h: (A.face[3] / A.ih) * h },
    hub: { x: fx(A.hub[0]), y: fy(A.hub[1]) },
  }
}

const RAD = (d) => (d * Math.PI) / 180

/**
 * 一块 1:1 表：实拍机身打底 → 白面盖住印死的指针 → 自己的刻度弧 / 数字 / 指针。
 * @param {object} o {frac, labels, unit, over, title, sub, dim}
 */
export function drawMeter(ctx, g, kind, slot, o = {}) {
  const S = meterSolid(g, kind, slot)
  const A = MART[kind]
  const { frac = 0, labels = [], unit = 'A', over = false, title = '', sub = '', dim = false } = o
  const im = ART[A.art]
  ctx.save()
  if (ready(im)) {
    ctx.drawImage(im, S.x, S.y, S.w, S.h)
  } else {
    /* 首帧兜底：同轮廓矢量黑壳，避免闪空 */
    ctx.fillStyle = '#242B34'
    rr(ctx, S.x + S.w * 0.04, S.y + S.h * 0.02, S.w * 0.92, S.h * 0.74, 3)
    ctx.fill()
    ctx.fillStyle = '#161C22'
    rr(ctx, S.x + S.w * 0.01, S.y + S.h * 0.76, S.w * 0.98, S.h * 0.2, 3)
    ctx.fill()
  }

  /* 表头：实拍件底座上印的「−500~500」是这只灵敏电流计的原厂刻度，
     改装后学生看到的是新表盘，故用一块同色铭牌盖掉，标成 G（不改表体其它部位） */
  if (kind === 'gal') {
    ctx.fillStyle = 'rgba(20,26,33,0.94)'
    rr(ctx, S.x + S.w * 0.18, S.y + S.h * 0.868, S.w * 0.64, S.h * 0.104, Math.max(1.6, S.w * 0.022))
    ctx.fill()
    txt(ctx, 'G', S.cx, S.y + S.h * 0.952, { color: 'rgba(196,208,220,0.9)', fs: Math.max(5.6, S.w * 0.072), weight: 900, align: 'center', font: MONO })
  }

  const f = S.face
  const fsTick = Math.max(5.6, S.w * 0.058)
  const fsNum = Math.max(6.2, S.w * 0.077)
  const fsUnit = Math.max(7.2, S.w * 0.10)

  /* ① 白面（盖掉实拍图里那根印死的指针） */
  const faceG = ctx.createLinearGradient(0, f.y, 0, f.y + f.h)
  faceG.addColorStop(0, '#FFFFFF')
  faceG.addColorStop(0.62, '#FDFDFB')
  faceG.addColorStop(1, '#F1F0EC')
  ctx.fillStyle = faceG
  ctx.beginPath()
  rr(ctx, f.x, f.y, f.w, f.h, Math.max(2, S.w * 0.016))
  ctx.fill()
  ctx.strokeStyle = 'rgba(20,26,32,0.22)'
  ctx.lineWidth = Math.max(0.6, S.w * 0.006)
  ctx.beginPath()
  rr(ctx, f.x + 0.4, f.y + 0.4, f.w - 0.8, f.h - 0.8, Math.max(2, S.w * 0.016))
  ctx.stroke()

  /* ② 刻度弧 + 齿 */
  const hub = S.hub
  const R = Math.min(f.w * 0.42, f.h * 0.92)
  const a0 = 214
  const a1 = 326
  const at = (deg, r) => [hub.x + Math.cos(RAD(deg)) * r, hub.y + Math.sin(RAD(deg)) * r]
  ctx.beginPath()
  for (let i = 0; i <= 40; i += 1) {
    const [px, py] = at(a0 + ((a1 - a0) * i) / 40, R)
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.strokeStyle = '#585d62'
  ctx.lineWidth = Math.max(0.8, S.w * 0.012)
  ctx.lineJoin = 'round'
  ctx.stroke()

  const NT = 20
  for (let i = 0; i <= NT; i += 1) {
    const deg = a0 + ((a1 - a0) * i) / NT
    const major = i % 4 === 0
    const [px, py] = at(deg, R)
    const nx = px - hub.x
    const ny = py - hub.y
    const L = Math.hypot(nx, ny) || 1
    const len = (major ? 0.10 : 0.055) * R
    ctx.beginPath()
    ctx.moveTo(px, py)
    ctx.lineTo(px + (nx / L) * len, py + (ny / L) * len)
    ctx.strokeStyle = major ? '#3F4448' : '#767B80'
    ctx.lineWidth = major ? Math.max(1, S.w * 0.014) : Math.max(0.7, S.w * 0.008)
    ctx.stroke()
  }

  /* ③ 数字（按 labels 均分弧长） */
  if (labels.length) {
    ctx.fillStyle = '#2F3438'
    for (let i = 0; i < labels.length; i += 1) {
      const k = labels.length === 1 ? 0 : i / (labels.length - 1)
      const [px, py] = at(a0 + (a1 - a0) * k, R * 0.74)
      txt(ctx, labels[i], px, py, { color: '#2F3438', fs: fsNum, weight: 900, align: 'center' })
    }
  }

  /* ④ 单位（压在指针轴上方，像真表那样） */
  txt(ctx, unit, hub.x, hub.y - R * 0.30, { color: '#3A4045', fs: fsUnit, weight: 900, align: 'center', font: MONO })

  /* ⑤ 指针 + 轴帽 */
  const fr = Math.max(-0.06, Math.min(1.08, frac))
  const deg = a0 + (a1 - a0) * fr
  const tip = at(deg, R * 0.96)
  const tail = at(deg, -R * 0.16)
  ctx.save()
  ctx.strokeStyle = over ? '#E53935' : '#D32F2F'
  ctx.lineWidth = Math.max(1.2, S.w * 0.017)
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(tail[0], tail[1])
  ctx.lineTo(tip[0], tip[1])
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'
  ctx.lineWidth = Math.max(0.5, S.w * 0.006)
  ctx.beginPath()
  ctx.moveTo(tail[0], tail[1])
  ctx.lineTo(tip[0], tip[1])
  ctx.stroke()
  ctx.restore()
  /* 轴帽 */
  const rHub = Math.max(2.4, S.w * 0.052)
  const hubG = ctx.createRadialGradient(hub.x - rHub * 0.3, hub.y - rHub * 0.3, 0.4, hub.x, hub.y, rHub)
  hubG.addColorStop(0, '#F4F6F8')
  hubG.addColorStop(0.55, '#C6CCD2')
  hubG.addColorStop(1, '#8B9298')
  ctx.fillStyle = hubG
  ctx.beginPath()
  ctx.arc(hub.x, hub.y, rHub, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = 'rgba(60,66,72,0.35)'
  ctx.lineWidth = Math.max(0.5, S.w * 0.006)
  ctx.stroke()

  if (over) {
    ctx.strokeStyle = 'rgba(229,57,53,0.85)'
    ctx.lineWidth = Math.max(1.4, S.w * 0.02)
    rr(ctx, S.x0 + 1, S.y0 + 1, S.w - 2, S.h - 2, Math.max(3, S.w * 0.03))
    ctx.stroke()
  }

  /* ⑥ 台上铭牌：名称 + 读数（一律压在表体上方，绝不与下方导线打架） */
  if (title) {
    const fsS = Math.max(6.4, S.w * 0.082)
    const fsT = Math.max(6.8, S.w * 0.086)
    const yS = S.y0 - Math.max(6, S.w * 0.05)
    const yT = sub ? yS - Math.max(7.5, S.w * 0.095) : yS
    txt(ctx, title, S.cx, yT, { color: hexA('#F3E6CE', dim ? 0.62 : 0.95), fs: fsT, weight: 900, align: 'center' })
    if (sub) {
      txt(ctx, sub, S.cx, yS, { color: hexA('#FFC14D', dim ? 0.55 : 0.95), fs: fsS, weight: 900, align: 'center', font: MONO })
    }
  }
  ctx.restore()
  return { ...S, fsTick }
}

/* ==================================================================== */
/*  滑动变阻器（NB 实拍 rheostat_c2，448×186）                            */
/* ==================================================================== */
const RHEO = {
  A: [0.075, 0.47], B: [0.925, 0.47], C: [0.045, 0.075], D: [0.958, 0.075],
  rodX0: 0.115, rodX1: 0.885, rodY: 0.085, coilY: 0.20,
}

export function rheoSolid(g, slot) {
  const w = slot.w * g.s
  const h = slot.h * g.s
  const x = g.X(slot.cx - slot.w / 2)
  const y = g.Y(slot.cy + slot.h / 2)
  const P = (f) => ({ x: x + f[0] * w, y: y + f[1] * h })
  return {
    x, y, w, h, x0: x, x1: x + w, y0: y, y1: y + h, cx: x + w / 2,
    A: P(RHEO.A), B: P(RHEO.B), C: P(RHEO.C), D: P(RHEO.D),
    rodY: y + RHEO.rodY * h,
    rodX0: x + RHEO.rodX0 * w,
    rodX1: x + RHEO.rodX1 * w,
    coilTop: y + RHEO.coilY * h,
  }
}

/**
 * 滑动变阻器（NB 实拍）
 * @param {object} o rodTo  滑杆通电段的外端：'D'（滑片→滑杆右端，本台两处都用 D）| 'C' | 'none'
 * @param {object} o coilFrom 线圈通电段的内端：'A' | 'B' | 'all' | 'none'
 *   限流（A + D）：线圈只通「滑片→A」那一段，长度按接入电阻占全阻的比例；
 *   分压（A、B 接电源）：整根线圈都通，滑杆只有「滑片→D」。
 */
export function drawRheo(ctx, g, slot, o = {}) {
  const { ratio = 0, on = false, caption = '', sub = '', rodTo = 'D', coilFrom = 'A' } = o
  const R = rheoSolid(g, slot)
  const im = ART.rheo
  ctx.save()
  if (ready(im)) {
    ctx.drawImage(im, R.x, R.y, R.w, R.h)
  } else {
    const bg = ctx.createLinearGradient(0, R.y, 0, R.y + R.h)
    bg.addColorStop(0, '#C9D3DB')
    bg.addColorStop(1, '#7E8A94')
    ctx.fillStyle = bg
    rr(ctx, R.x, R.y + R.h * 0.15, R.w, R.h * 0.5, 3)
    ctx.fill()
  }

  /* 滑片：金属抱箍骑在滑杆上 + 下方压在电阻丝上的弹簧触点（矢量，随 ratio 走） */
  const sx = R.rodX0 + Math.max(0, Math.min(1, ratio)) * (R.rodX1 - R.rodX0)
  const bw = Math.max(6, g.s * 0.95)
  const bh = Math.max(7, g.s * 1.25)

  /* 通电段：先铺在贴图上、后画滑片，避免盖住滑片与旋钮。
     滑杆只通「滑片→进线那端」；线圈限流只通「滑片→A」，分压整根。亮段端点取滑片位置，
     与接入电阻同一套映射（rr = 20·ratio），不会出现「亮段和滑片对不上」。 */
  if (on) {
    const coilL = R.x + RHEO.A[0] * R.w
    const coilR = R.x + RHEO.B[0] * R.w
    const yT = R.coilTop
    const yB = R.y + R.h * 0.62
    let a1 = coilFrom === 'all' ? coilL : R.x
    let a2 = coilFrom === 'all' ? coilR : R.x
    if (coilFrom === 'A') { a1 = coilL; a2 = Math.min(coilR, Math.max(coilL, sx)) }
    else if (coilFrom === 'B') { a1 = Math.max(coilL, Math.min(coilR, sx)); a2 = coilR }
    if (a2 - a1 > 0.6) {
      const live = ctx.createLinearGradient(0, yT, 0, yB)
      live.addColorStop(0, 'rgba(255,178,44,0.30)')
      live.addColorStop(1, 'rgba(255,122,20,0.10)')
      ctx.fillStyle = live
      ctx.fillRect(a1, yT, a2 - a1, yB - yT)
      ctx.strokeStyle = 'rgba(255,204,102,0.85)'
      ctx.lineWidth = Math.max(1, g.s * 0.10)
      ctx.beginPath()
      ctx.moveTo(a1, yT)
      ctx.lineTo(a2, yT)
      ctx.stroke()
    }
    if (rodTo === 'D' || rodTo === 'C') {
      const ex = rodTo === 'D' ? R.D.x : R.C.x
      const x0 = Math.min(sx, ex)
      const x1 = Math.max(sx, ex)
      ctx.lineCap = 'round'
      ctx.strokeStyle = 'rgba(255,193,77,0.24)'
      ctx.lineWidth = Math.max(2.6, bh * 0.66)
      ctx.beginPath()
      ctx.moveTo(x0, R.rodY)
      ctx.lineTo(x1, R.rodY)
      ctx.stroke()
      ctx.strokeStyle = 'rgba(255,206,112,0.92)'
      ctx.lineWidth = Math.max(1, bh * 0.20)
      ctx.beginPath()
      ctx.moveTo(x0, R.rodY)
      ctx.lineTo(x1, R.rodY)
      ctx.stroke()
      ctx.lineCap = 'butt'
    }
  }

  ctx.save()
  /* 触点片：从滑杆一直压到线圈顶 */
  const strip = ctx.createLinearGradient(sx - bw * 0.16, 0, sx + bw * 0.16, 0)
  strip.addColorStop(0, '#9DA8B2')
  strip.addColorStop(0.45, '#EEF3F7')
  strip.addColorStop(1, '#8E99A3')
  ctx.fillStyle = strip
  ctx.fillRect(sx - bw * 0.16, R.rodY, bw * 0.32, R.coilTop - R.rodY + g.s * 0.5)
  /* 抱箍 */
  const cg = ctx.createLinearGradient(0, R.rodY - bh * 0.62, 0, R.rodY + bh * 0.62)
  cg.addColorStop(0, '#F2F6F9')
  cg.addColorStop(0.5, '#C3CBD3')
  cg.addColorStop(1, '#7C868F')
  ctx.fillStyle = cg
  rr(ctx, sx - bw / 2, R.rodY - bh * 0.52, bw, bh, Math.max(2, bw * 0.22))
  ctx.fill()
  ctx.strokeStyle = 'rgba(44,52,58,0.45)'
  ctx.lineWidth = Math.max(0.6, g.s * 0.06)
  ctx.stroke()
  /* 胶木旋钮 */
  const kr = Math.max(3.2, g.s * 0.42)
  const kg = ctx.createRadialGradient(sx - kr * 0.35, R.rodY - bh * 0.62 - kr * 0.35, 0.4, sx, R.rodY - bh * 0.62, kr)
  kg.addColorStop(0, '#4A5057')
  kg.addColorStop(0.6, '#22282E')
  kg.addColorStop(1, '#101418')
  ctx.fillStyle = kg
  ctx.beginPath()
  ctx.arc(sx, R.rodY - bh * 0.62, kr, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  /* 四柱高光（导线落点） */
  for (const p of [R.A, R.B, R.C, R.D]) postMark(ctx, p, { r: Math.max(1.6, g.s * 0.16) })

  if (caption) {
    txt(ctx, caption, R.cx, R.y1 + Math.max(2, g.s * 0.14), { color: hexA('#F3E6CE', 0.95), fs: Math.max(6.8, g.s * 0.62), weight: 900, align: 'center' })
    if (sub) {
      txt(ctx, sub, R.cx, R.y1 + Math.max(9, g.s * 0.52), { color: '#FFC14D', fs: Math.max(6.6, g.s * 0.6), weight: 900, align: 'center', font: MONO })
    }
  }
  ctx.restore()
  return R
}

/* ==================================================================== */
/*  3 V 干电池组（NB battery_c，1024×288）                               */
/* ==================================================================== */
export function battSolid(g, slot) {
  const w = slot.w * g.s
  const h = slot.h * g.s
  const x = g.X(slot.cx - slot.w / 2)
  const y = g.Y(slot.cy + slot.h / 2)
  return {
    x, y, w, h, x0: x, x1: x + w, y0: y, y1: y + h, cx: x + w / 2,
    neg: { x: x + w * 0.105, y: y + h * 0.45 },
    pos: { x: x + w * 0.92, y: y + h * 0.52 },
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
    txt(ctx, caption, B.cx, B.y1 + Math.max(8, g.s * 0.8), { color: hexA('#F3E6CE', 0.95), fs: Math.max(6.8, g.s * 0.62), weight: 900, align: 'center' })
  }
  ctx.restore()
  return B
}

/* ==================================================================== */
/*  电阻箱 Rf（NB resbox_c，188×256）                                    */
/* ==================================================================== */
export function rfSolid(g, slot) {
  const w = slot.w * g.s
  const h = slot.h * g.s
  const x = g.X(slot.cx - slot.w / 2)
  const y = g.Y(slot.cy + slot.h / 2)
  return {
    x, y, w, h, x0: x, x1: x + w, y0: y, y1: y + h, cx: x + w / 2,
    a: { x: x + w * 0.17, y: y + h * 0.81 },
    b: { x: x + w * 0.80, y: y + h * 0.81 },
  }
}

export function drawRf(ctx, g, slot, { value = 2900 } = {}) {
  const R = rfSolid(g, slot)
  const im = ART.rf
  ctx.save()
  if (ready(im)) {
    ctx.drawImage(im, R.x, R.y, R.w, R.h)
  } else {
    ctx.fillStyle = '#3E4A63'
    rr(ctx, R.x, R.y, R.w, R.h, 2)
    ctx.fill()
  }
  /* 读数牌：盖住照片底部「电阻箱 NOBOOK」那行，写成当前实际阻值 */
  const ph = Math.max(11, R.h * 0.115)
  const py = R.y + R.h * 0.735
  ctx.fillStyle = 'rgba(18,22,30,0.94)'
  rr(ctx, R.x + R.w * 0.06, py, R.w * 0.88, ph, 2)
  ctx.fill()
  txt(ctx, `${value} Ω`, R.x + R.w * 0.5, py + ph * 0.52, {
    color: '#7CF3C1', fs: Math.max(6.4, ph * 0.62), weight: 900, align: 'center', font: MONO,
  })
  txt(ctx, '电阻箱 Rf', R.cx, R.y1 + Math.max(8, g.s * 0.8), { color: hexA('#F3E6CE', 0.95), fs: Math.max(6.6, g.s * 0.6), weight: 900, align: 'center' })
  ctx.restore()
  return R
}

/* ==================================================================== */
/*  分流电阻 Rs（跨接表头两柱的自制分流器，矢量写实）                       */
/* ==================================================================== */
export function shuntSolid(g, slot, galSolid) {
  const mid = (galSolid.posts[0].x + galSolid.posts[galSolid.posts.length - 1].x) / 2
  const w = (galSolid.posts[galSolid.posts.length - 1].x - galSolid.posts[0].x) + g.s * 0.8
  const h = g.s * 1.2
  const y = galSolid.posts[0].y + g.s * 0.78
  return { x: mid - w / 2, y, w, h, cx: mid, x0: mid - w / 2, x1: mid + w / 2, y0: y, y1: y + h }
}

export function drawShunt(ctx, g, slot, galSolid, { value = 0.167 } = {}) {
  const S = shuntSolid(g, slot, galSolid)
  ctx.save()
  /* 投在台面上的影子 */
  ctx.fillStyle = 'rgba(0,0,0,0.3)'
  rr(ctx, S.x + 1.5, S.y + 2.5, S.w, S.h, 3)
  ctx.fill()
  /* 胶木座 */
  const bg = ctx.createLinearGradient(0, S.y, 0, S.y + S.h)
  bg.addColorStop(0, '#4A3A2C')
  bg.addColorStop(0.5, '#33261C')
  bg.addColorStop(1, '#1E1712')
  ctx.fillStyle = bg
  rr(ctx, S.x, S.y, S.w, S.h, Math.max(2, S.h * 0.18))
  ctx.fill()
  ctx.strokeStyle = 'rgba(214,178,106,0.45)'
  ctx.lineWidth = Math.max(0.5, g.s * 0.05)
  ctx.stroke()
  /* 两端铜夹（压在表头接线柱上） */
  for (const px of [S.x + g.s * 0.36, S.x1 - g.s * 0.36]) {
    const cg = ctx.createLinearGradient(px - g.s * 0.2, 0, px + g.s * 0.2, 0)
    cg.addColorStop(0, '#8C6A2E')
    cg.addColorStop(0.45, '#E8C87C')
    cg.addColorStop(1, '#8C6A2E')
    ctx.fillStyle = cg
    rr(ctx, px - g.s * 0.17, S.y - g.s * 0.1, g.s * 0.34, S.h * 0.72, Math.max(1.4, g.s * 0.09))
    ctx.fill()
  }
  /* 锰铜电阻丝（中间绕几圈） */
  ctx.strokeStyle = '#C9A46B'
  ctx.lineWidth = Math.max(0.9, g.s * 0.1)
  ctx.beginPath()
  const x0 = S.x + g.s * 0.7
  const x1 = S.x1 - g.s * 0.7
  const yMid = S.y + S.h * 0.52
  for (let i = 0; i <= 16; i += 1) {
    const x = x0 + ((x1 - x0) * i) / 16
    const y = yMid + (i % 2 === 0 ? -S.h * 0.16 : S.h * 0.16)
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.stroke()
  txt(ctx, `Rs ${value.toFixed(3)} Ω`, S.x1 + g.s * 0.5, S.y + S.h * 0.72, {
    color: '#FFC14D', fs: Math.max(6.2, g.s * 0.56), weight: 900, align: 'left', font: MONO,
  })
  ctx.restore()
  return S
}

/* ==================================================================== */
/*  走线（2026-12-25 重排：单向串联链 + 后沿/侧沿走线，不留悬空短头）      */
/* ==================================================================== */
const cm = (g, x, y) => [g.X(x), g.Y(y)]
const cmX = (g, p) => (p.x - g.ox) / g.s
const cmY = (g, p) => (g.oy - p.y) / g.s

/* 表柱高度、走线通道一律从几何反算，换机位不用改数 */
const LANE_A_BACK = 13.0   /* 电流表台：台面后沿（电池上沿与台边之间） */
const LANE_V_MID = 3.0     /* 电压表台：中带（滑变下沿 4.85 与表名牌之间） */
const LANE_V_TOP = 10.2    /* 电压表台：高带（电池 − → A 的电源线，跨过开关上方） */
const LANE_V_LOW = -11.0   /* 电压表台：台面下沿（低于电阻箱铭牌） */

/**
 * 电流表台（限流）：电池 + → 单刀开关 → 标准表（0.6 / 3 A 柱）→ 改装表（∥Rs）→ 滑变 D…A → 电池 −
 * 三条口径：① 串联链一律「左 → 右」单向推进，不走回头路（回头是旧版四条平行横轨的根源）；
 *          ② 除后沿一条回流线外不再叠轨，每条导线最多两次拐弯；
 *          ③ 不留悬空短头，只有真 T 形接点才点柱。
 * @param {number} stdIdx 标准电流表用的量程柱（0.6 A → 1；3 A → 2）
 */
function wiresAmp(ctx, g, S, on, stdIdx = 1) {
  const { B, SW, R, STD, G } = S
  const lw = Math.max(1.7, g.s * 0.16)
  const P = (pts) => wirePath(ctx, pts, { on, w: lw })
  const stdOut = STD.posts[Math.min(stdIdx, STD.posts.length - 1)]
  const yPost = cmY(g, STD.posts[0])

  /* ① 电池 +（右柱）→ 开关左黑柱：下到电池下方再横过去，落柱 */
  P([B.pos, cm(g, cmX(g, B.pos), 5.9), cm(g, cmX(g, SW.hinge), 5.9), SW.hinge])
  /* ② 开关右红柱 → 标准表「−」：一条 L，横段与表柱同高 */
  P([SW.hit, cm(g, cmX(g, SW.hit), yPost), STD.posts[0]])
  /* ③ 标准表量程柱 → 改装表「−」：同高直连（从两表座后走，只在两表之间露出） */
  P([stdOut, G.posts[0]])
  /* ④ 改装表「+」→ 滑变 D（滑杆右端）：沿台面右侧上去，从右端进柱 */
  P([G.posts[1], cm(g, 19.4, yPost), cm(g, 19.4, cmY(g, R.D)), R.D])
  /* ⑤ 滑变 A（线圈左端）→ 电池 −：绕滑变左肩上台面后沿，再从左端落回电池 − */
  P([
    R.A, cm(g, -5.6, cmY(g, R.A)), cm(g, -5.6, LANE_A_BACK),
    cm(g, -27.2, LANE_A_BACK), cm(g, -27.2, cmY(g, B.neg)), B.neg,
  ])
}

/**
 * 电压表台（分压）：蓄电池跨 A—B；负载（标准电压表 ∥ 改装表串 Rf）跨 A—D
 * 电源 + 走中带总线到 B；电源 − 抬到 A 高度直进 A；负载 − 从 A 左侧下落接两表「−」；
 * 负载 + 从 D 沿右侧下行，一路接电阻箱 b、一路沿台面下沿回标准表「+」。
 * 中带总线在 A 支路垂线处断开一个口（跨线不相连）。
 */
function wiresVolt(ctx, g, S, on) {
  const { B, SW, R, STD, G, RF } = S
  const lw = Math.max(1.7, g.s * 0.16)
  const P = (pts) => wirePath(ctx, pts, { on, w: lw })
  const dropX = -4.6 /* A 支路下落线，也是中带总线的断口位置 */
  const yPost = cmY(g, STD.posts[0])
  const pv = cm(g, dropX, yPost)
  const pv2 = cm(g, 22.2, cmY(g, RF.b))
  const busY = g.Y(LANE_V_MID)
  const gapPx = Math.max(4, g.s * 0.45)

  /* ① 电池 + → 开关左黑柱：抬到刀轴柱高度再横过去 */
  P([B.pos, cm(g, cmX(g, B.pos), cmY(g, SW.hinge)), SW.hinge])
  /* ② 开关右红柱 → 滑变 B（线圈右端）：先下到中带，右侧绕过滑变，从右端进 B */
  const xh = cmX(g, SW.hit) + 1.0
  P([SW.hit, cm(g, xh, cmY(g, SW.hit)), cm(g, xh, LANE_V_MID), [g.X(dropX) - gapPx, busY]])
  P([[g.X(dropX) + gapPx, busY], cm(g, 17.2, LANE_V_MID), cm(g, 17.2, cmY(g, R.B)), R.B])
  /* ③ 电池 − → 滑变 A：出电池后走高带（台面后沿下），到 A 支路垂线处落下来汇进 A 节点。
     注意：不能与 ① 同高，也不能斜着抄近路——斜线会让「+ / − 两条电源线」看起来是短路的 */
  P([B.neg, cm(g, cmX(g, B.neg), LANE_V_TOP), cm(g, dropX, LANE_V_TOP), cm(g, dropX, cmY(g, R.A))])
  /* ④ A 节点 → 两表「−」：A 先左出到落线，再顺落线下到表柱高度，左右各一枝（T 点标柱） */
  P([R.A, cm(g, dropX, cmY(g, R.A)), pv, STD.posts[0]])
  P([pv, G.posts[0]])
  postMark(ctx, pv, { r: Math.max(2, g.s * 0.2) })
  /* ⑤ D 节点 → 电阻箱 b 与标准表「+」：右侧下行，一路接 b，一路沿下沿回标准表 + */
  P([R.D, cm(g, 22.2, cmY(g, R.D)), pv2, RF.b])
  P([pv2, cm(g, 22.2, LANE_V_LOW), cm(g, cmX(g, STD.posts[1]), LANE_V_LOW), STD.posts[1]])
  postMark(ctx, pv2, { r: Math.max(2, g.s * 0.2) })
  /* ⑥ 改装表「+」→ 电阻箱 a：串联成分压电阻，只拐两个直角弯 */
  P([
    G.posts[1], cm(g, cmX(g, G.posts[1]) + 0.7, cmY(g, G.posts[1])),
    cm(g, cmX(g, G.posts[1]) + 0.7, cmY(g, RF.a)), RF.a,
  ])
}

/* ==================================================================== */
/*  主绘制                                                              */
/* ==================================================================== */
/**
 * @param {object} st  { bench, inst:{amp,volt}, closed:{amp,volt}, ratio:{amp,volt}, drag, msg }
 * @param {object} view { c, Ifs, idx, unit, compact, eps }
 */
export function drawT2(ctx, W, H, st, view) {
  const { stage, g } = benchGeom(W, H)
  drawSpace(ctx, W, H)
  drawBenchTop(ctx, g)

  const bench = st.bench
  const inst = st.inst[bench]
  const keys = keysOf(bench)
  const cnt = keys.filter((k) => inst[k]).length
  const { c, Ifs, compact } = view
  const closed = !!st.closed[bench]
  const ratio = st.ratio[bench] || 0

  /* ---------- 器材实体几何（先算，导线要用柱位） ---------- */
  const S = {}
  if (bench === 'amp') {
    S.B = battSolid(g, SLOT_A.batt)
    S.SW = swSolid(g, SLOT_A.sw)
    S.R = rheoSolid(g, SLOT_A.rheo)
    S.STD = meterSolid(g, 'std', SLOT_A.std)
    S.G = meterSolid(g, 'gal', SLOT_A.gal)
    S.SH = shuntSolid(g, SLOT_A.sh, S.G)
  } else {
    S.B = accumSolid(g, SLOT_V.acc)
    S.SW = swSolid(g, SLOT_V.sw2)
    S.R = rheoSolid(g, SLOT_V.rheo2)
    S.STD = meterSolid(g, 'stdv', SLOT_V.stdv)
    S.G = meterSolid(g, 'gal', SLOT_V.gal2)
    S.RF = rfSolid(g, SLOT_V.rf)
  }

  /* ---------- 导线（画在器材之前，柱位处被器材压住，接头自然） ---------- */
  if (cnt === keys.length) {
    const on = closed ? 1 : 0
    const stdIdx = bench === 'amp' && Ifs > 1 ? 2 : 1
    if (bench === 'amp') wiresAmp(ctx, g, S, on, stdIdx)
    else wiresVolt(ctx, g, S, on)
    if (on > 0 && bench === 'amp') {
      /* 电流小箭头：沿整条串联回路跑（电压表台是分压支路，箭头会飘在空处，故只给电流表台） */
      const sx = S.R.rodX0 + Math.max(0, Math.min(1, ratio)) * (S.R.rodX1 - S.R.rodX0)
      const yP = g.Y(cmY(g, S.STD.posts[0]))
      const ampP = [
        S.B.pos, [S.B.pos.x, g.Y(5.9)], [S.SW.hinge.x, g.Y(5.9)], S.SW.hinge,
        S.SW.hit, [S.SW.hit.x, yP], S.STD.posts[0],
        S.STD.posts[stdIdx], S.G.posts[0], S.G.posts[1],
        cm(g, 19.4, cmY(g, S.STD.posts[0])), cm(g, 19.4, cmY(g, S.R.D)), S.R.D,
        [sx, S.R.rodY], [sx, S.R.coilTop], [S.R.A.x, S.R.coilTop], S.R.A,
        cm(g, -5.6, cmY(g, S.R.A)), cm(g, -5.6, LANE_A_BACK),
        cm(g, -27.2, LANE_A_BACK), cm(g, -27.2, cmY(g, S.B.neg)), S.B.neg,
      ]
      const inten = bench === 'amp' ? Math.min(1, c.I / Math.max(0.02, Ifs)) : Math.min(1, c.U / Math.max(0.05, Ifs))
      flowDots(ctx, ampP, { on: 0.4 + 0.6 * inten, phase: st.phase || 0, gap: Math.max(18, g.s * 2.6) })
    }
  }

  /* ---------- 器材 ---------- */
  const gapFill = (px, py, w2, h2, label) => {
    drawGhost(ctx, { x: px, y: py, w: w2, h: h2, label })
  }

  if (bench === 'amp') {
    if (inst.batt) drawBatt(ctx, g, SLOT_A.batt, { caption: compact ? '' : '3 V 干电池组' })
    if (inst.sw) drawSwitch(ctx, g, { closed, label: compact ? '' : '单刀开关', slot: SLOT_A.sw })
    if (inst.rheo) {
      drawRheo(ctx, g, SLOT_A.rheo, {
        ratio, on: closed, rodTo: 'D', coilFrom: 'A',
        caption: compact ? '' : `滑动变阻器 20 Ω（限流 · A + D）· 接入 ${(c.rr || 0).toFixed(1)} Ω`,
        sub: '',
      })
    }
    if (inst.std) {
      drawMeter(ctx, g, 'std', SLOT_A.std, {
        frac: closed ? Math.min(1.08, c.I / Ifs) : 0,
        labels: ampLabels(Ifs),
        unit: 'A',
        over: closed && c.I > Ifs * 1.05,
        title: compact ? '标准表' : '标准电流表（真值）',
        sub: closed ? `${c.I.toFixed(3)} A` : '—',
        dim: !closed,
      })
    }
    if (inst.gal) {
      const conv = !!inst.sh
      drawMeter(ctx, g, 'gal', SLOT_A.gal, {
        frac: closed ? c.frac : 0,
        labels: conv ? ampLabels(Ifs) : ['0', '0.2', '0.4', '0.6', '0.8', '1.0'],
        unit: conv ? 'A' : 'mA',
        over: closed && c.over,
        title: compact ? (conv ? '改装表' : '表头 G') : (conv ? `改装电流表 ${Ifs} A` : '表头 G（1 mA / 100 Ω）'),
        sub: closed ? (conv ? `${c.read.toFixed(3)} A` : `${(c.Ig * 1000).toFixed(2)} mA`) : '—',
        dim: !closed,
      })
    }
    if (inst.sh) drawShunt(ctx, g, SLOT_A.sh, S.G, { value: c.Rs || 0.167 })
  } else {
    if (inst.acc) drawAccum(ctx, g, { slot: SLOT_V.acc, label: compact ? '' : '6 V 蓄电池' })
    if (inst.sw2) drawSwitch(ctx, g, { closed, label: compact ? '' : '单刀开关', slot: SLOT_V.sw2 })
    if (inst.rheo2) {
      drawRheo(ctx, g, SLOT_V.rheo2, {
        ratio, on: closed, rodTo: 'D', coilFrom: 'all',
        caption: compact ? '' : `滑动变阻器 20 Ω（分压：A、B + 滑杆 D）· 分压段 ${(c.rr || 0).toFixed(1)} Ω`,
        sub: '',
      })
    }
    if (inst.stdv) {
      drawMeter(ctx, g, 'stdv', SLOT_V.stdv, {
        frac: closed ? Math.min(1.08, c.U / Ifs) : 0,
        labels: voltLabels(Ifs),
        unit: 'V',
        over: closed && c.U > Ifs * 1.05,
        title: compact ? '标准表' : '标准电压表（真值）',
        sub: closed ? `${c.U.toFixed(3)} V` : '—',
        dim: !closed,
      })
    }
    if (inst.gal2) {
      const conv = !!inst.rf
      drawMeter(ctx, g, 'gal', SLOT_V.gal2, {
        frac: closed ? c.frac : 0,
        labels: conv ? voltLabels(Ifs) : ['0', '0.02', '0.04', '0.06', '0.08', '0.10'],
        unit: 'V',
        over: closed && c.over,
        title: compact ? (conv ? '改装表' : '表头 G') : (conv ? `改装电压表 ${Ifs} V` : '表头 G（0.1 V 满偏）'),
        sub: closed ? `${c.read.toFixed(3)} V` : '—',
        dim: !closed,
      })
    }
    if (inst.rf) drawRf(ctx, g, SLOT_V.rf, { value: Math.round(c.Rf || 2900) })
  }

  /* ---------- 虚框（没装的器材） ---------- */
  for (const k of keys) {
    if (inst[k]) continue
    const s = slotOf(bench, k)
    if (k === 'sh') {
      const sh = shuntSolid(g, SLOT_A.sh, S.G)
      gapFill(sh.x0 - 3, sh.y0 - 3, sh.x1 - sh.x0 + 6, sh.y1 - sh.y0 + 6, NAMES.sh)
      continue
    }
    const gx = g.X(s.cx - s.w / 2) - 3
    const gy = g.Y(s.cy + s.h / 2) - 3
    gapFill(gx, gy, s.w * g.s + 6, s.h * g.s + 6, NAMES[k])
  }

  /* ---------- 正在拖的那一件：对应虚框打亮 ---------- */
  if (st.drag && st.drag.key && !inst[st.drag.key]) {
    const s = slotOf(bench, st.drag.key)
    let gx = g.X(s.cx - s.w / 2) - 3
    let gy = g.Y(s.cy + s.h / 2) - 3
    let gw = s.w * g.s + 6
    let gh = s.h * g.s + 6
    if (st.drag.key === 'sh') {
      const sh = shuntSolid(g, SLOT_A.sh, S.G)
      gx = sh.x0 - 3; gy = sh.y0 - 3; gw = sh.x1 - sh.x0 + 6; gh = sh.y1 - sh.y0 + 6
    }
    ctx.save()
    ctx.setLineDash([7, 5])
    ctx.strokeStyle = 'rgba(255,193,77,0.95)'
    ctx.lineWidth = 2.2
    rr(ctx, gx, gy, gw, gh, 8)
    ctx.stroke()
    ctx.restore()
    txt(ctx, '松手放这里', gx + gw / 2, gy - 8, { color: EFC.amber, fs: 8.6, weight: 900, align: 'center' })
  }

  /* ---------- 顶部状态 + 底部提示 ---------- */
  const head = bench === 'amp'
    ? (cnt < keys.length ? `① 组装电流表台　${cnt}/${keys.length}` : '② 校准电流表：合闸 → 拖滑片 → 记录 → 看 δ')
    : (cnt < keys.length ? `① 组装电压表台　${cnt}/${keys.length}` : '② 校准电压表：合闸 → 拖滑片 → 记录 → 看 δ')
  if (!compact) txt(ctx, head, stage.x0 + 4, stage.top + 2, { color: EFC.ink, fs: 10, weight: 900 })

  const tip = st.msg || (cnt < keys.length
    ? `按住右边器材，拖到台面同名虚框里松手（还差 ${keys.length - cnt} 件）`
    : (closed ? `已合闸：${bench === 'amp' ? `标准 ${c.I.toFixed(3)} A / 改装 ${c.read.toFixed(3)} A` : `标准 ${c.U.toFixed(3)} V / 改装 ${c.read.toFixed(3)} V`}　δ ${c.errPct >= 0 ? '+' : ''}${c.errPct.toFixed(2)}%` : '合闸前把滑片放到最大阻值端'))
  if (!compact) {
    drawPill(ctx, stage.cx, stage.bot + 6, tip, {
      color: EFC.ink, fs: 8.8, bg: 'rgba(12,22,38,0.9)',
      border: closed ? hexA(EFC.amber, 0.6) : 'rgba(120,170,215,0.4)',
    })
  }
  return { S, cnt, total: keys.length }
}

/** 电流表刻度数字（0.6 A：0/0.2/0.4/0.6；3 A：0/1/2/3） */
export function ampLabels(Ifs) {
  if (Ifs <= 1) return ['0', '0.2', '0.4', '0.6']
  return ['0', '1', '2', '3']
}

/** 电压表刻度数字（1 V 档：0~1；3 V 档：0~3） */
export function voltLabels(Ufs) {
  if (Ufs <= 1) return ['0', '0.2', '0.4', '0.6', '0.8', '1']
  return ['0', '1', '2', '3']
}