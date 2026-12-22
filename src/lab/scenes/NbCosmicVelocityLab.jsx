import React, { useRef, useEffect, useState } from 'react'
import {
  R_E, V3, V_ESC_SUN,
  ORBIT_V_LEVELS, SYNC_T_LEVELS, V3_V_LEVELS,
  orbitFromSpeed, orbitCurve, orbitTimeAtRadius, fallArc, fallArcPos,
  syncOrbit, v3State,
  cosmicRecordKey, addCosmicRecord, cosmicStats, concludeCosmic, MAX_RECORDS,
} from './cosmicVelocityModel'
import {
  CV_PANEL_W, cvLayout, cvGeom, drawCvLightSpace, drawCvPath, drawCvSun, drawCvArcArrow,
  orbitPosNormalized, rr, txt, FONT, MONO, drawEarth, drawSatellite, drawGvArrow, hexA, drawGvGhost,
} from './cosmicVelocityRig'

const C_BLUE = '#1565C0'
const C_RED = '#C62828'
const C_ORANGE = '#E65100'
const C_GREEN = '#2E7D32'
const C_PURPLE = '#6A1B9A'
const C_TEAL = '#00897B'

const FONT_UI = FONT

const SCHEMES = [
  {
    id: 'orbit', btn: '① 环绕发射', short: '环绕发射', title: '环绕发射 · 速度与轨道', col: C_BLUE, bg: '#E3F2FD',
    formula: 'v₁ = √(GM/R) = 7.9 km/s',
    order: ['earth', 'ring', 'probe', 'arrow'],
    parts: { earth: '地球', ring: '轨道预测环', probe: '探测器', arrow: '速度矢量' },
    shortPart: { earth: '地球', ring: '轨道预测环', probe: '探测器', arrow: '速度矢量' },
    tips: { earth: '按真实半径 R = 6371 km 画的地球', ring: '由发射速度算出的轨道形状', probe: '沿地面切线方向发射的探测器', arrow: '发射瞬间的速度矢量 v（切向）' },
    defaultMsg: '方案 ① 环绕发射：按顺序点装 4 件（地球 → 轨道预测环 → 探测器 → 速度矢量），也可以点橙色按钮一件一件装。',
  },
  {
    id: 'sync', btn: '② 同步卫星', short: '同步卫星', title: '同步卫星 · 定轨道', col: C_PURPLE, bg: '#F3E5F5',
    formula: 'r = ∛(GMT²/4π²)',
    order: ['earth', 'spin', 'ring', 'sat'],
    parts: { earth: '地球', spin: '自转方向箭头', ring: '轨道环', sat: '同步卫星' },
    shortPart: { earth: '地球', spin: '自转箭头', ring: '轨道环', sat: '同步卫星' },
    tips: { earth: '地球（赤道平面）', spin: '地球自西向东自转，周期 23 h 56 min', ring: '由周期反推的轨道半径 r', sat: '相对地面静止的同步卫星' },
    defaultMsg: '方案 ② 同步卫星：按顺序点装 4 件（地球 → 自转方向箭头 → 轨道环 → 同步卫星），也可以点橙色按钮一件一件装。',
  },
  {
    id: 'v3', btn: '③ 第三宇宙速度', short: '第三宇宙速度', title: '第三宇宙速度 · 飞出太阳系', col: C_ORANGE, bg: '#FFF3E0',
    formula: 'v₃ = √(v₂² + v∞′²)',
    order: ['sun', 'earthOrbit', 'earth', 'probe'],
    parts: { sun: '太阳', earthOrbit: '地球公转轨道', earth: '地球', probe: '探测器' },
    shortPart: { sun: '太阳', earthOrbit: '公转轨道', earth: '地球', probe: '探测器' },
    tips: { sun: '太阳（日心）', earthOrbit: '地球绕日公转轨道，v公 = 29.8 km/s', earth: '地球（借它 29.8 km/s 的公转速度）', probe: '从地球出发的探测器' },
    defaultMsg: '方案 ③ 第三宇宙速度：按顺序点装 4 件（太阳 → 地球公转轨道 → 地球 → 探测器），也可以点橙色按钮一件一件装。',
  },
]
const SCHEME_MAP = Object.fromEntries(SCHEMES.map((x) => [x.id, x]))

const SHORT_KIND = { fall: '落回地面', circle: '圆轨道', ellipse: '椭圆轨道', parabola: '抛物线', hyperbola: '双曲线' }

function initState() {
  return {
    scheme: 'orbit',
    installed: {
      orbit: { earth: false, ring: false, probe: false, arrow: false },
      sync: { earth: false, spin: false, ring: false, sat: false },
      v3: { sun: false, earthOrbit: false, earth: false, probe: false },
    },
    phase: 'build', sub: 'idle', simT: 0, t0: 0, clock: 0, run: null,
    records: [], concluded: false, tone: 'info',
    v: 7.9, T: 24, v3v: 16.7, dir: 'pro',
    msg: SCHEMES[0].defaultMsg,
  }
}

function currentParams(s) {
  return { scheme: s.scheme, v: s.v, T: s.T, v3v: s.v3v, dir: s.dir }
}

function orbitDur(o) {
  if (o.kind === 'circle') return 6.6
  if (o.kind === 'ellipse') return 8.0
  if (o.kind === 'fall') return 3.0
  return 7.5
}

function durOf(run) {
  if (run.scheme === 'orbit') return orbitDur(orbitFromSpeed(run.v))
  if (run.scheme === 'sync') return 8.0
  return 7.5
}

function fmtT(o) {
  if (o.kind === 'circle' || o.kind === 'ellipse') return `${(o.T / 60).toFixed(1)}`
  return '—'
}

function describe(s) {
  const p = currentParams(s)
  if (p.scheme === 'orbit') {
    const o = orbitFromSpeed(p.v)
    let extra = ''
    if (o.kind === 'circle') extra = `，T = ${(o.T / 60).toFixed(1)} min`
    else if (o.kind === 'ellipse') extra = `，r_a = ${(o.raKm / 1e4).toFixed(2)}×10⁴ km，T = ${(o.T / 60).toFixed(1)} min`
    else if (o.kind === 'parabola') extra = '，v∞ = 0（刚好挣脱地球）'
    else if (o.kind === 'hyperbola') extra = `，v∞ = ${o.vInfKm.toFixed(2)} km/s`
    else extra = '（v < v₁ = 7.9 km/s，抛出去还会掉下来）'
    return { tone: 'info', msg: `发射速度 v = ${p.v.toFixed(1)} km/s → ${o.kindName}${extra}。点「▶ 演示」看轨迹。` }
  }
  if (p.scheme === 'sync') {
    const sy = syncOrbit(p.T)
    return { tone: 'info', msg: `T = ${p.T === 24 ? '24 h（恒星日 23 h 56 min）' : `${p.T} h`} → r = ${(sy.r / 1e7).toFixed(3)}×10⁷ m = ${sy.rOverR.toFixed(2)} R，h = ${(sy.hKm / 1e4).toFixed(2)}×10⁴ km，v = ${sy.vKm.toFixed(3)} km/s。点「▶ 演示」。` }
  }
  const st = v3State(p.v3v, p.dir)
  const dn = p.dir === 'pro' ? '顺行' : '逆行'
  return {
    tone: 'info',
    msg: `v = ${p.v3v.toFixed(1)} km/s ${dn} → 地球系 v∞ = ${st.vInfKm.toFixed(2)} km/s，日心 vH = ${st.vHKm.toFixed(2)} km/s（逃出需 ≥ ${(V_ESC_SUN / 1000).toFixed(1)}）→ ${st.escape ? '逃出太阳系 ✓' : '未逃出'}。点「▶ 演示」。`,
  }
}

function describeRun(run) {
  if (run.scheme === 'orbit') return `v = ${run.v.toFixed(1)} km/s，${orbitFromSpeed(run.v).kindName}`
  if (run.scheme === 'sync') return `T = ${run.T} h，同步卫星轨道`
  return `v = ${run.v3v.toFixed(1)} km/s ${run.dir === 'pro' ? '顺行' : '逆行'}，${v3State(run.v3v, run.dir).escape ? '逃出太阳系' : '未逃出太阳系'}`
}

function doneMsg(run) {
  if (run.scheme === 'orbit') {
    const o = orbitFromSpeed(run.v)
    return `演示完成：v = ${run.v.toFixed(1)} km/s → ${o.kindName}${o.kind === 'ellipse' ? `（r_a = ${(o.raKm / 1e4).toFixed(2)}×10⁴ km）` : o.kind === 'hyperbola' ? `（v∞ = ${o.vInfKm.toFixed(2)} km/s）` : ''}。点「📌 记录数据」。`
  }
  if (run.scheme === 'sync') {
    const sy = syncOrbit(run.T)
    return `演示完成：T = ${run.T === 24 ? '23 h 56 min' : `${run.T} h`} → r = ${(sy.r / 1e7).toFixed(3)}×10⁷ m，h = ${(sy.hKm / 1e4).toFixed(2)}×10⁴ km，v = ${sy.vKm.toFixed(3)} km/s。点「📌 记录数据」。`
  }
  const st = v3State(run.v3v, run.dir)
  return `演示完成：v = ${run.v3v.toFixed(1)} km/s ${run.dir === 'pro' ? '顺行' : '逆行'} → v∞ = ${st.vInfKm.toFixed(2)} km/s，vH = ${st.vHKm.toFixed(2)} km/s → ${st.escape ? '逃出太阳系 ✓' : '未逃出太阳系 ✗'}。点「📌 记录数据」。`
}

function makeRecord(run) {
  if (run.scheme === 'orbit') {
    const o = orbitFromSpeed(run.v)
    return { scheme: 'orbit', v: run.v, kind: o.kind, kindName: o.kindName, e: o.e, raKm: o.raKm, altKm: o.altKm, T: o.T, vInfKm: o.vInfKm, a: o.a }
  }
  if (run.scheme === 'sync') {
    const sy = syncOrbit(run.T)
    return { scheme: 'sync', T: run.T, rKm: sy.rKm, hKm: sy.hKm, vKm: sy.vKm, isSync: sy.isSync }
  }
  const st = v3State(run.v3v, run.dir)
  return { scheme: 'v3', v: run.v3v, dir: run.dir, vInfKm: st.vInfKm, vHKm: st.vHKm, escape: st.escape, isV3Level: st.isV3Level }
}

function recText(r) {
  if (r.scheme === 'orbit') {
    let ex = ''
    if (r.kind === 'ellipse') ex = ` · r_a ${(r.raKm / 1e4).toFixed(2)}×10⁴ km`
    if (r.kind === 'hyperbola') ex = ` · v∞ ${r.vInfKm.toFixed(2)} km/s`
    return `v = ${r.v} km/s → ${SHORT_KIND[r.kind] || r.kind}${ex}`
  }
  if (r.scheme === 'sync') return `T = ${r.T} h → r ${(r.rKm / 1e4).toFixed(2)}×10⁴ km，h ${(r.hKm / 1e4).toFixed(2)}×10⁴ km，v ${r.vKm.toFixed(2)} km/s`
  return `v = ${r.v} km/s ${r.dir === 'pro' ? '顺行' : '逆行'} → vH ${r.vHKm.toFixed(1)} km/s ${r.escape ? '逃出 ✓' : '未逃出'}`
}

/* ================================================================== */
/* 读数卡（画布 drawReadCards 与 HTML 同源）                             */
/* ================================================================== */
function readCards(S, _t) {
  const run = S.run
  const p = run || currentParams(S)
  if (p.scheme === 'orbit') {
    const o = orbitFromSpeed(p.v)
    const kindCol = o.kind === 'fall' ? C_RED : o.kind === 'circle' ? C_BLUE : o.kind === 'ellipse' ? C_GREEN : C_ORANGE
    const raTxt = Number.isFinite(o.raKm) ? `${(o.raKm / 1e4).toFixed(2)}×10⁴` : '∞'
    return [
      { k: 'v', label: '发射速度 v', value: p.v.toFixed(1), sub: 'km/s', color: C_BLUE },
      { k: 'kind', label: '轨道类型', value: SHORT_KIND[o.kind], sub: `e = ${o.e.toFixed(3)}`, color: kindCol },
      { k: 'ra', label: '远地点 r_a', value: raTxt, sub: 'km', color: C_ORANGE },
      { k: 'T', label: '周期 T', value: fmtT(o), sub: 'min', color: C_PURPLE },
    ]
  }
  if (p.scheme === 'sync') {
    const sy = syncOrbit(p.T)
    return [
      { k: 'T', label: '周期 T', value: (sy.T / 3600).toFixed(2), sub: 'h', color: C_PURPLE },
      { k: 'r', label: '轨道半径 r', value: (sy.r / 1e7).toFixed(2), sub: '×10⁷ m', color: C_BLUE },
      { k: 'h', label: '离地高度 h', value: (sy.hKm / 1e4).toFixed(2), sub: '×10⁴ km', color: C_ORANGE },
      { k: 'v', label: '线速度 v', value: sy.vKm.toFixed(3), sub: 'km/s', color: C_TEAL },
    ]
  }
  const st = v3State(p.v3v, p.dir)
  return [
    { k: 'v', label: '发射速度 v', value: p.v3v.toFixed(1), sub: 'km/s 对地球', color: C_ORANGE },
    { k: 'vi', label: '地球系 v∞', value: st.vInfKm.toFixed(2), sub: 'km/s', color: C_BLUE },
    { k: 'vh', label: '日心速度 vH', value: st.vHKm.toFixed(2), sub: 'km/s', color: C_TEAL },
    { k: 'esc', label: '逃出太阳系', value: st.escape ? '能 ✓' : '不能', sub: `需 ≥ ${(V_ESC_SUN / 1000).toFixed(1)}`, color: st.escape ? C_GREEN : C_RED },
  ]
}

/* ================================================================== */
/* 画布小工具                                                          */
/* ================================================================== */
function fitText(ctx, str, x, y, maxW, o = {}) {
  const base = o.fs || 8.4
  ctx.save(); ctx.font = `${o.weight || 700} ${base}px ${o.font || FONT_UI}`
  const w = ctx.measureText(str).width
  ctx.restore()
  const fs = w > maxW ? Math.max(5.4, (base * maxW) / w) : base
  txt(ctx, str, x, y, { ...o, fs })
}

function lightPill(ctx, x, y, text, color, fs = 8.8) {
  ctx.save(); ctx.font = `800 ${fs}px ${FONT_UI}`
  const tw = ctx.measureText(text).width + 20
  rr(ctx, x - tw / 2, y - 11, tw, 22, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.fill()
  ctx.strokeStyle = hexA(color, 0.6); ctx.lineWidth = 1.1; ctx.stroke()
  ctx.restore()
  txt(ctx, text, x, y + 0.5, { color, fs, weight: 800, align: 'center' })
}

function tag(ctx, text, x, y, color, { fs = 8.0, align = 'center' } = {}) {
  ctx.save(); ctx.font = `800 ${fs}px ${FONT_UI}`
  const tw = ctx.measureText(text).width + 10
  let lx = x - tw / 2
  if (align === 'left') lx = x
  else if (align === 'right') lx = x - tw
  rr(ctx, lx, y - 8, tw, 16, 8)
  ctx.fillStyle = 'rgba(255,255,255,0.94)'; ctx.fill()
  ctx.strokeStyle = hexA(color, 0.55); ctx.lineWidth = 0.9; ctx.stroke()
  ctx.restore()
  txt(ctx, text, lx + tw / 2, y + 0.5, { color, fs, weight: 800, align: 'center' })
}

/** 数学坐标逆时针旋转 90°：近地点 (R, 0) → 顶部 (0, R) */
const ROT = (p) => ({ x: -p.y, y: p.x })

/* ================================================================== */
/* 画布：右侧读数栏                                                    */
/* ================================================================== */
function drawReadCards(ctx, px, y, pw, cards) {
  const gap = 6
  const cw = (pw - gap) / 2
  const chH = 48
  cards.forEach((c, i) => {
    const col = i % 2
    const row = Math.floor(i / 2)
    const x = px + col * (cw + gap)
    const yy = y + row * (chH + gap)
    rr(ctx, x, yy, cw, chH, 9)
    ctx.fillStyle = 'rgba(255,255,255,0.98)'; ctx.fill()
    ctx.strokeStyle = hexA(c.color, 0.45); ctx.lineWidth = 1.1; ctx.stroke()
    ctx.fillStyle = c.color
    rr(ctx, x, yy + 7, 3, chH - 14, 1.5); ctx.fill()
    fitText(ctx, c.label, x + 8, yy + 13, cw - 16, { color: '#78909C', fs: 8.0, weight: 800 })
    fitText(ctx, c.sub, x + cw - 6, yy + 13, cw * 0.42, { color: '#B0BEC5', fs: 6.9, weight: 700, align: 'right', font: MONO })
    fitText(ctx, c.value, x + 8, yy + 36, cw - 14, { color: c.color, fs: 16, weight: 900, font: MONO })
  })
  return y + 2 * chH + gap
}

function drawExtraCard(ctx, px, y, pw, S) {
  const h = 64
  const maxW = pw - 22
  rr(ctx, px, y, pw, h, 10)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1; ctx.stroke()
  const run = S.run
  const p = run || currentParams(S)
  if (p.scheme === 'orbit') {
    const o = orbitFromSpeed(p.v)
    txt(ctx, '⚡ 能量与轨道', px + 11, y + 14, { color: '#263238', fs: 9.4, weight: 900 })
    fitText(ctx, '切向发射：发射点 = 近地点（圆/椭圆）；E = v²/2 − GM/R', px + 11, y + 30, maxW, { color: '#37474F', fs: 8.0, weight: 800, font: MONO })
    let ln = ''
    if (o.kind === 'circle') ln = 'GMm/R² = mv²/R → v₁ = √(GM/R) = 7.9 km/s'
    else if (o.kind === 'ellipse') ln = `e = v²/v₁² − 1 = ${o.e.toFixed(3)}；r_a = R·v²/(2v₁² − v²) = ${(o.raKm / 1e4).toFixed(2)}×10⁴ km`
    else if (o.kind === 'parabola') ln = 'E = 0 → v₂ = √2·v₁ = 11.2 km/s（刚好挣脱）'
    else if (o.kind === 'hyperbola') ln = `v∞ = √(v² − v₂²) = ${o.vInfKm.toFixed(2)} km/s（双曲线逃逸）`
    else ln = 'v < v₁：所需向心力小于引力 → 轨道弯得比地面还快 → 落回地面'
    fitText(ctx, ln, px + 11, y + 47, maxW, { color: C_BLUE, fs: 8.2, weight: 900, font: MONO })
    return h
  }
  if (p.scheme === 'sync') {
    const sy = syncOrbit(p.T)
    txt(ctx, '🧮 同步卫星推导', px + 11, y + 14, { color: '#263238', fs: 9.4, weight: 900 })
    fitText(ctx, 'G·Mm/r² = m·4π²r/T² → r = ∛(GM·T²/4π²) = ' + `${(sy.r / 1e7).toFixed(3)}×10⁷ m`, px + 11, y + 30, maxW, { color: '#37474F', fs: 8.0, weight: 800, font: MONO })
    fitText(ctx, `T = ${sy.T} s → h = r − R = ${(sy.h / 1e7).toFixed(3)}×10⁷ m`, px + 11, y + 46, maxW, { color: '#37474F', fs: 8.0, weight: 800, font: MONO })
    fitText(ctx, `v = 2πr/T = √(GM/r) = ${sy.vKm.toFixed(3)} km/s · 赤道上空、自西向东`, px + 11, y + 61, maxW, { color: C_PURPLE, fs: 8.0, weight: 900, font: MONO })
    return h
  }
  const st = v3State(p.v3v, p.dir)
  txt(ctx, '🚀 逃出太阳系的条件', px + 11, y + 14, { color: '#263238', fs: 9.4, weight: 900 })
  fitText(ctx, `v∞ = √(v² − v₂²) = ${st.vInfKm.toFixed(2)} km/s（相对地球）`, px + 11, y + 30, maxW, { color: '#37474F', fs: 8.0, weight: 800, font: MONO })
  fitText(ctx, `vH = v公 ${p.dir === 'pro' ? '+' : '−'} v∞ = ${st.vHKm.toFixed(2)} km/s（v公 = 29.78）`, px + 11, y + 46, maxW, { color: '#37474F', fs: 8.0, weight: 800, font: MONO })
  fitText(ctx, `逃出条件 vH ≥ √2·v公 = ${(V_ESC_SUN / 1000).toFixed(2)} km/s → ${st.escape ? '逃出 ✓' : '未逃出 ✗'}`, px + 11, y + 61, maxW, { color: st.escape ? C_GREEN : C_RED, fs: 8.2, weight: 900, font: MONO })
  return h
}

const STEP_LINES = [
  '① 选方案 → 按顺序点装 4 件',
  '② 调参数（发射速度 v / 周期 T / 方向）',
  '③ 点「▶ 演示」看轨道（⏸ 暂停 / ↺ 回起点）',
  '④ 读数完成 → 点「📌 记录数据」，三方案达标 → 「✓ 得出结论」',
]
function drawStepsMini(ctx, px, y, pw, activeIdx) {
  const lh = 12.8
  const h = 16 + STEP_LINES.length * lh + 6
  rr(ctx, px, y, pw, h, 11)
  ctx.fillStyle = 'rgba(255,248,231,0.96)'; ctx.fill()
  ctx.strokeStyle = '#FFE0A3'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, '🧭 操作顺序', px + 11, y + 13.5, { color: '#8A5A00', fs: 9.2, weight: 900 })
  STEP_LINES.forEach((ln, i) => {
    const on = i === activeIdx
    fitText(ctx, ln, px + 11, y + 16 + (i + 1) * lh - 1.5, pw - 20, { color: on ? C_ORANGE : '#A1887F', fs: 8.0, weight: on ? 900 : 700 })
  })
  return h
}

function drawRecordsMini(ctx, px, y, pw, records) {
  const st = cosmicStats(records)
  const rowH = 19
  const h = 19 + 3 * rowH + 4
  rr(ctx, px, y, pw, h, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, '📋 记录表（三方案各需达标）', px + 11, y + 14, { color: '#263238', fs: 9.2, weight: 900 })
  txt(ctx, `共 ${st.total} 组`, px + pw - 10, y + 14, { color: '#78909C', fs: 8.2, weight: 800, align: 'right' })
  const rows = [
    { name: '① 环绕发射', ok: st.orbitDone, txt: st.orbitDone ? '✓ 圆 / 椭圆 / 逃逸' : `圆${st.hasCircle ? '✓' : '—'} 椭${st.hasEllipse ? '✓' : '—'} 逃${st.hasEscape ? '✓' : '—'}（${st.orbitN} 档）`, col: C_BLUE },
    { name: '② 同步卫星', ok: st.syncDone, txt: st.syncDone ? '✓ 12 / 24 / 48 h' : `${st.syncN}/3 档${st.hasSync24 ? ' · 含 24 h' : ''}`, col: C_PURPLE },
    { name: '③ 第三宇宙速度', ok: st.v3Done, txt: st.v3Done ? '✓ 16.7 逃出 + 对照' : `${st.v3N} 组${st.hasV3Pro ? ' · 含 16.7 顺行' : ''}`, col: C_ORANGE },
  ]
  rows.forEach((r, i) => {
    const yy = y + 17 + i * rowH
    ctx.fillStyle = r.ok ? r.col : (records.length ? '#FFB74D' : '#CFD8DC')
    ctx.beginPath(); ctx.arc(px + 15, yy + 6, 2.8, 0, Math.PI * 2); ctx.fill()
    txt(ctx, r.name, px + 21, yy + 9, { color: '#37474F', fs: 8.2, weight: 800 })
    fitText(ctx, r.txt, px + pw - 9, yy + 9, pw - 100, { color: r.ok ? C_GREEN : '#8D6E63', fs: 7.8, weight: 800, align: 'right', font: MONO })
  })
  return h
}

function drawEStatus(ctx, L, msg, tone) {
  const col = tone === 'ok' ? C_GREEN : tone === 'warn' ? C_RED : C_BLUE
  const bg = tone === 'ok' ? '#E8F5E9' : tone === 'warn' ? '#FFEBEE' : '#E3F2FD'
  const x = L.left + 16
  const w = L.W - 32
  const y = L.bottom - 36
  rr(ctx, x, y, w, 24, 12)
  ctx.fillStyle = bg; ctx.fill()
  ctx.strokeStyle = hexA(col, 0.5); ctx.lineWidth = 1.1; ctx.stroke()
  fitText(ctx, msg, x + 12, y + 16, w - 24, { color: col, fs: 9.4, weight: 800 })
}

/* ================================================================== */
/* 画布：装配阶段                                                      */
/* ================================================================== */
function drawBuildScene(ctx, G, S, sc, inst, clock) {
  const cx = G.cx
  const cy = G.cy
  const next = sc.order.find((k) => !inst[k])
  let box = null
  const ghostLabel = next ? `点这里安装：${sc.shortPart[next]}` : ''
  if (S.scheme === 'orbit') {
    const s = 70
    const lx = cx
    const ly = cy - s
    if (inst.earth) drawEarth(ctx, cx, cy, s)
    if (inst.ring) {
      ctx.save(); ctx.strokeStyle = C_BLUE; ctx.lineWidth = 1.6; ctx.setLineDash([5, 4])
      ctx.beginPath(); ctx.arc(cx, cy, s + 2, 0, Math.PI * 2); ctx.stroke(); ctx.restore()
    }
    if (inst.probe) drawSatellite(ctx, lx, ly, 4.6, '#FFB300', { dark: false })
    if (inst.arrow) drawGvArrow(ctx, lx + 8, ly, lx + 8 + 40, ly, C_ORANGE, 2.4, 7)
    if (next === 'earth') box = { x: cx - 54, y: cy - 54, w: 108, h: 108 }
    else if (next === 'ring') box = { x: cx - 94, y: cy - 94, w: 188, h: 188 }
    else if (next === 'probe') box = { x: lx - 26, y: ly - 26, w: 52, h: 52 }
    else if (next === 'arrow') box = { x: lx + 6, y: ly - 22, w: 74, h: 44 }
  } else if (S.scheme === 'sync') {
    const s = 22
    const Rorb = 6.62 * s
    if (inst.earth) drawEarth(ctx, cx, cy, s)
    if (inst.spin) drawCvArcArrow(ctx, cx, cy, s + 10, -2.2, -0.4, '#FF8F00', 2.2, { head: 5 })
    if (inst.ring) {
      ctx.save(); ctx.strokeStyle = C_PURPLE; ctx.lineWidth = 1.6; ctx.setLineDash([5, 4])
      ctx.beginPath(); ctx.arc(cx, cy, Rorb, 0, Math.PI * 2); ctx.stroke(); ctx.restore()
    }
    if (inst.sat) drawSatellite(ctx, cx, cy - Rorb, 5, C_PURPLE, { dark: false })
    if (next === 'earth') box = { x: cx - 28, y: cy - 28, w: 56, h: 56 }
    else if (next === 'spin') box = { x: cx - 44, y: cy - 44, w: 88, h: 88 }
    else if (next === 'ring') box = { x: cx - Rorb - 8, y: cy - Rorb - 8, w: 2 * Rorb + 16, h: 2 * Rorb + 16 }
    else if (next === 'sat') box = { x: cx - 24, y: cy - Rorb - 24, w: 48, h: 48 }
  } else {
    const Rorb = 118
    const th = -0.6
    const ex = cx + Rorb * Math.cos(th)
    const ey = cy + Rorb * Math.sin(th)
    if (inst.sun) drawCvSun(ctx, cx, cy, 22, { dark: false })
    if (inst.earthOrbit) {
      ctx.save(); ctx.strokeStyle = '#90A4AE'; ctx.lineWidth = 1.4; ctx.setLineDash([5, 4])
      ctx.beginPath(); ctx.arc(cx, cy, Rorb, 0, Math.PI * 2); ctx.stroke(); ctx.restore()
    }
    if (inst.earth) drawEarth(ctx, ex, ey, 13)
    if (inst.probe) drawSatellite(ctx, ex + 16, ey - 12, 4.2, '#FFB300', { dark: false })
    if (next === 'sun') box = { x: cx - 34, y: cy - 34, w: 68, h: 68 }
    else if (next === 'earthOrbit') box = { x: cx - Rorb - 8, y: cy - Rorb - 8, w: 2 * Rorb + 16, h: 2 * Rorb + 16 }
    else if (next === 'earth') box = { x: ex - 22, y: ey - 22, w: 44, h: 44 }
    else if (next === 'probe') box = { x: ex + 2, y: ey - 32, w: 50, h: 44 }
  }
  if (box) drawGvGhost(ctx, box, ghostLabel, clock)
}

function drawBuildPanel(ctx, L, G, S, sc, inst) {
  const px = G.panelX
  const pw = G.panelW
  const yHead = L.top + 16
  const n = sc.order.filter((k) => inst[k]).length
  const next = sc.order.find((k) => !inst[k])
  const h = 112
  rr(ctx, px, yHead, pw, h, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  fitText(ctx, `🧰 装配模型（${n}/4）`, px + 12, yHead + 15, pw - 96, { color: '#263238', fs: 10.2, weight: 900 })
  fitText(ctx, sc.btn, px + pw - 10, yHead + 15, 70, { color: sc.col, fs: 8.4, weight: 900, align: 'right' })
  if (next) {
    fitText(ctx, `下一件：${sc.parts[next]}（第 ${sc.order.indexOf(next) + 1} 件）`, px + 12, yHead + 34, pw - 24, { color: C_ORANGE, fs: 9.0, weight: 900 })
    fitText(ctx, `先装：${sc.tips[next]}`, px + 12, yHead + 52, pw - 24, { color: '#546E7A', fs: 8.2, weight: 700 })
    const rest = sc.order.slice(sc.order.indexOf(next) + 1).map((k) => sc.shortPart[k])
    if (rest.length) fitText(ctx, `之后还要装：${rest.join(' → ')}`, px + 12, yHead + 74, pw - 24, { color: '#90A4AE', fs: 7.8, weight: 700 })
    fitText(ctx, '按顺序点左侧虚线框（或点右侧橙色按钮）', px + 12, yHead + 94, pw - 24, { color: '#90A4AE', fs: 7.8, weight: 700 })
  } else {
    fitText(ctx, '4 件都装好了！点「▶ 演示」开始。', px + 12, yHead + 40, pw - 24, { color: C_GREEN, fs: 9.2, weight: 900 })
  }
  let y = yHead + h + 8
  y += drawStepsMini(ctx, px, y, pw, n) + 6
  drawRecordsMini(ctx, px, y, pw, S.records)
  drawEStatus(ctx, L, S.msg, S.tone)
}

/* ================================================================== */
/* 画布：演示阶段（三方案）                                             */
/* ================================================================== */
function drawOrbitRun(ctx, G, run, u) {
  const o = orbitFromSpeed(run.v)
  const cx = G.cx
  const cy = G.cy
  const halfW = G.stageW / 2
  const halfH = (G.stageBot - G.stageTop) / 2
  const halfMin = Math.min(halfW, halfH)
  const kind = o.kind
  let s = 80
  let pillText = ''
  let pillCol = C_BLUE

  if (kind === 'fall') {
    const arc = fallArc(run.v)
    s = halfMin / 1.5
    drawEarth(ctx, cx, cy, s)
    const full = arc.pts.map(ROT)
    drawCvPath(ctx, cx, cy, s, full, { color: '#90A4AE', lw: 1.3, dash: [4, 4] })
    const nIdx = Math.max(1, Math.round(u * (arc.pts.length - 1)))
    const tr = arc.pts.slice(0, nIdx + 1).map(ROT)
    if (tr.length > 1) drawCvPath(ctx, cx, cy, s, tr, { color: C_ORANGE, lw: 2.4 })
    const cur = ROT(fallArcPos(arc, u))
    const px = cx + cur.x * s
    const py = cy - cur.y * s
    drawSatellite(ctx, px, py, 4.4, '#FFB300', { dark: false })
    // 发射点
    const lp = ROT(arc.pts[0])
    tag(ctx, '发射点', cx + lp.x * s + 34, cy - lp.y * s + 2, C_ORANGE)
    // 落地点（完成后）
    if (u > 0.96) {
      const ep = ROT(arc.pts[arc.pts.length - 1])
      tag(ctx, '落回地面', cx + ep.x * s + 40, cy - ep.y * s + 12, C_RED)
    }
    pillText = `v = ${run.v.toFixed(1)} km/s < v₁ → 落回地面`
    pillCol = C_RED
  } else {
    const raR = kind === 'circle' ? 1 : kind === 'ellipse' ? o.ra / R_E : 2.45
    s = halfMin / (raR * (kind === 'circle' ? 1.72 : 1.12))
    const er = kind === 'circle' ? s * 0.86 : s * 0.88
    drawEarth(ctx, cx, cy, er)
    const curve = orbitCurve(o, { rMaxR: 2.45 }).map(ROT)
    drawCvPath(ctx, cx, cy, s, curve, { color: '#B0BEC5', lw: 1.2, dash: [4, 4] })
    const tEnd = kind === 'circle' || kind === 'ellipse' ? o.T : orbitTimeAtRadius(o, 2.45 * R_E)
    const tCur = tEnd * u
    const n = 48
    const tr = []
    for (let i = 0; i <= n; i += 1) tr.push(ROT(orbitPosNormalized(o, (tCur * i) / n)))
    const trailCol = kind === 'circle' ? C_BLUE : kind === 'ellipse' ? C_GREEN : C_ORANGE
    drawCvPath(ctx, cx, cy, s, tr, { color: trailCol, lw: 2.4 })
    const pos = orbitPosNormalized(o, tCur)
    const q = orbitPosNormalized(o, tCur + tEnd * 0.006)
    const pr = ROT(pos)
    const qr = ROT(q)
    const px = cx + pr.x * s
    const py = cy - pr.y * s
    const ang = Math.atan2(-(qr.y - pr.y), qr.x - pr.x)
    // 速度矢量
    drawGvArrow(ctx, px + Math.cos(ang) * 10, py + Math.sin(ang) * 10, px + Math.cos(ang) * 34, py + Math.sin(ang) * 34, '#FF8F00', 2.2, 6.5)
    drawSatellite(ctx, px, py, 4.4, '#FFB300', { dark: false })
    // 发射点（近地点，顶部）
    ctx.save(); ctx.fillStyle = C_ORANGE
    ctx.beginPath(); ctx.arc(cx, cy - s, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.restore()
    tag(ctx, '发射点（切向）', cx + 46, cy - s - 12, C_ORANGE)
    if (kind === 'circle') {
      ctx.save(); ctx.strokeStyle = hexA(C_BLUE, 0.6); ctx.lineWidth = 1.2; ctx.setLineDash([3, 3])
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy - s); ctx.stroke(); ctx.restore()
      tag(ctx, 'r = R = 6371 km', cx - 6, cy - er - 16, C_BLUE, { align: 'right' })
      pillText = `v = ${run.v.toFixed(1)} km/s = v₁ → 贴地圆轨道 · T = ${(o.T / 60).toFixed(1)} min`
      pillCol = C_BLUE
    } else if (kind === 'ellipse') {
      const apY = cy + (o.ra / R_E) * s
      ctx.save(); ctx.strokeStyle = hexA(C_GREEN, 0.65); ctx.lineWidth = 1.2; ctx.setLineDash([3, 3])
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, apY); ctx.stroke(); ctx.restore()
      ctx.save(); ctx.fillStyle = C_GREEN
      ctx.beginPath(); ctx.arc(cx, apY, 3, 0, Math.PI * 2); ctx.fill(); ctx.restore()
      tag(ctx, `远地点 r_a = ${(o.raKm / 1e4).toFixed(2)}×10⁴ km`, cx, apY - 17, C_GREEN)
      pillText = `v = ${run.v.toFixed(1)} km/s → 椭圆轨道 · T = ${(o.T / 60).toFixed(1)} min`
      pillCol = C_GREEN
    } else if (kind === 'parabola') {
      pillText = `v = ${run.v.toFixed(1)} km/s = v₂ → 抛物线 · 刚好挣脱（v∞ = 0）`
      pillCol = C_ORANGE
    } else {
      pillText = `v = ${run.v.toFixed(1)} km/s > v₂ → 双曲线逃逸 · v∞ = ${o.vInfKm.toFixed(2)} km/s`
      pillCol = C_ORANGE
    }
  }

  // 顶部胶囊
  lightPill(ctx, G.cx, G.stageTop + 14, pillText, pillCol, 9.2)
  // 左下标尺说明
  fitText(ctx, `切向发射 · 真实轨道按 r/R 归一化（1 R_E = ${s.toFixed(0)} px，地球按 ${kind === 'fall' ? '1.00' : kind === 'circle' ? '0.86' : '0.88'}× 画，避免贴地轨道被遮挡）`, G.x0 + 4, G.stageBot - 6, G.stageW - 8, { color: '#90A4AE', fs: 7.6, weight: 700 })
  // 地球标签
  tag(ctx, '地球', G.cx - 52, G.cy + 30, '#546E7A', { fs: 7.6 })
}

/* 同步卫星 run */
function drawSyncRun(ctx, G, run, u) {
  const sy = syncOrbit(run.T)
  const cx = G.cx
  const cy = G.cy
  const halfW = G.stageW / 2
  const halfH = (G.stageBot - G.stageTop) / 2
  const halfMin = Math.min(halfW, halfH)
  const s = halfMin / (sy.rOverR * 1.14)
  const er = s
  const Rorb = sy.rOverR * s
  drawEarth(ctx, cx, cy, er)
  // 轨道环（虚线）
  ctx.save(); ctx.strokeStyle = hexA(C_PURPLE, 0.75); ctx.lineWidth = 1.6; ctx.setLineDash([5, 4])
  ctx.beginPath(); ctx.arc(cx, cy, Rorb, 0, Math.PI * 2); ctx.stroke(); ctx.restore()
  // 卫星位置（从顶部起，顺时针，屏幕上角度增大 = 顺时针）
  const a0 = -Math.PI / 2
  const ang = a0 + 2 * Math.PI * u
  if (u > 0.002) {
    ctx.save(); ctx.strokeStyle = C_PURPLE; ctx.lineWidth = 2.6; ctx.beginPath()
    ctx.arc(cx, cy, Rorb, a0, ang); ctx.stroke(); ctx.restore()
  }
  const sx = cx + Rorb * Math.cos(ang)
  const sy2 = cy + Rorb * Math.sin(ang)
  drawSatellite(ctx, sx, sy2, 5.2, C_PURPLE, { dark: false })
  // 自转箭头
  const sa = -Math.PI / 2 + 2 * Math.PI * u
  drawCvArcArrow(ctx, cx, cy, er + 10, sa - 0.7, sa, '#FF8F00', 2.2, { head: 5.5 })
  tag(ctx, '地球自转（西→东）', cx, cy + er + 26, C_ORANGE, { fs: 7.8 })
  // 高度标注：从地表（底部）到轨道（底部）
  const xh = cx + 0
  ctx.save(); ctx.strokeStyle = C_ORANGE; ctx.lineWidth = 1.3; ctx.setLineDash([3, 3])
  ctx.beginPath(); ctx.moveTo(xh, cy + er); ctx.lineTo(xh, cy + Rorb); ctx.stroke(); ctx.restore()
  // 双向箭头
  drawGvArrow(ctx, xh, cy + er + 4, xh, cy + Rorb - 4, C_ORANGE, 1.8, 5.5)
  drawGvArrow(ctx, xh, cy + Rorb - 4, xh, cy + er + 4, C_ORANGE, 1.8, 5.5)
  tag(ctx, `h = ${(sy.hKm / 1e4).toFixed(2)}×10⁴ km`, xh + 8, cy + (er + Rorb) / 2, C_ORANGE, { align: 'left', fs: 8.0 })
  // 半径标注：中心 → 右侧轨道点
  ctx.save(); ctx.strokeStyle = hexA(C_PURPLE, 0.6); ctx.lineWidth = 1.2; ctx.setLineDash([3, 3])
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Rorb, cy); ctx.stroke(); ctx.restore()
  tag(ctx, `r = ${(sy.r / 1e7).toFixed(3)}×10⁷ m（${sy.rOverR.toFixed(2)} R）`, cx + Rorb / 2 + 8, cy - 14, C_PURPLE, { fs: 7.8 })
  lightPill(ctx, cx, G.stageTop + 14, `T = ${run.T === 24 ? '23 h 56 min（恒星日）' : `${run.T} h`} → ${run.T === 24 ? '同步卫星 ✓' : '非同步'}`, run.T === 24 ? C_PURPLE : C_RED, 9.2)
  fitText(ctx, `赤道平面内、自西向东运行 · 1 圈 = 1 个恒星日（画面 8 s 压缩）· 示意：1 R = ${s.toFixed(0)} px`, G.x0 + 4, G.stageBot - 6, G.stageW - 8, { color: '#90A4AE', fs: 7.6, weight: 700 })
}

/* 第三宇宙速度 run */
function drawV3Run(ctx, G, run, u) {
  const st = v3State(run.v3v, run.dir)
  const cx = G.cx
  const cy = G.cy
  const halfW = G.stageW / 2
  const halfH = (G.stageBot - G.stageTop) / 2
  const halfMin = Math.min(halfW, halfH)
  const Rorb = halfMin * 0.56
  const sunR = Math.max(14, Rorb * 0.3)
  drawCvSun(ctx, cx, cy, sunR, { dark: false })
  // 地球公转轨道
  ctx.save(); ctx.strokeStyle = '#90A4AE'; ctx.lineWidth = 1.4; ctx.setLineDash([5, 4])
  ctx.beginPath(); ctx.arc(cx, cy, Rorb, 0, Math.PI * 2); ctx.stroke(); ctx.restore()
  const th0 = -0.9
  const thE = th0 - 1.1 * u
  const ex = cx + Rorb * Math.cos(thE)
  const ey = cy + Rorb * Math.sin(thE)
  const er = Math.max(8, Rorb * 0.15)
  drawEarth(ctx, ex, ey, er)
  // 地球公转速度箭头（切向，北极上空俯视：逆时针）
  const ex2 = cx + Rorb * Math.cos(thE - 0.08)
  const ey2 = cy + Rorb * Math.sin(thE - 0.08)
  const dxE = ex2 - ex
  const dyE = ey2 - ey
  const dl = Math.hypot(dxE, dyE) || 1
  drawGvArrow(ctx, ex + (dxE / dl) * (er + 2), ey + (dyE / dl) * (er + 2), ex + (dxE / dl) * (er + 26), ey + (dyE / dl) * (er + 26), C_BLUE, 2.2, 6.5)
  tag(ctx, 'v公 = 29.8 km/s', ex - 28, ey - er - 16, C_BLUE, { fs: 7.8, align: 'right' })

  const pathAt = (uu) => {
    let rp
    let thp
    if (st.escape) {
      rp = Rorb * (1 + 0.44 * Math.pow(uu, 1.3))
      thp = thE - 0.85 * Math.pow(uu, 1.1)
    } else if (run.dir === 'pro') {
      rp = Rorb * (1 + 0.42 * Math.sin(Math.PI * uu))
      thp = thE - 2.3 * uu
    } else {
      rp = Rorb * (1 + 0.18 * Math.sin(Math.PI * uu))
      thp = thE + 2.0 * uu
    }
    return { x: cx + rp * Math.cos(thp), y: cy + rp * Math.sin(thp) }
  }
  // 轨迹
  const trailCol = st.escape ? C_ORANGE : C_PURPLE
  ctx.save(); ctx.strokeStyle = trailCol; ctx.lineWidth = 2.2; ctx.beginPath()
  const n = 48
  for (let i = 0; i <= n; i += 1) {
    const q = pathAt((u * i) / n)
    if (i === 0) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y)
  }
  ctx.stroke(); ctx.restore()
  const pr = pathAt(u)
  const pr2 = pathAt(u + 0.02)
  const ang = Math.atan2(pr2.y - pr.y, pr2.x - pr.x)
  drawGvArrow(ctx, pr.x + Math.cos(ang) * 10, pr.y + Math.sin(ang) * 10, pr.x + Math.cos(ang) * 30, pr.y + Math.sin(ang) * 30, trailCol, 2.1, 6)
  drawSatellite(ctx, pr.x, pr.y, 4.4, '#FFB300', { dark: false })
  tag(ctx, '太阳', cx, cy + sunR + 12, '#B26A00', { fs: 7.8 })
  const dn = run.dir === 'pro' ? '顺行' : '逆行'
  const pillText = `v = ${run.v3v.toFixed(1)} km/s ${dn} → v∞ = ${st.vInfKm.toFixed(2)} · vH = ${st.vHKm.toFixed(2)} km/s → ${st.escape ? '逃出太阳系 ✓' : '未逃出 ✗'}`
  lightPill(ctx, cx, G.stageTop + 14, pillText, st.escape ? C_GREEN : C_RED, 9.0)
  fitText(ctx, `日心局部俯视示意（地球轨道半径按 1 AU 归一化；v₃ = ${(V3 / 1000).toFixed(2)} km/s；逃出条件 vH ≥ √2·v公 = ${(V_ESC_SUN / 1000).toFixed(2)} km/s）`, G.x0 + 4, G.stageBot - 6, G.stageW - 8, { color: '#90A4AE', fs: 7.6, weight: 700 })
}

function drawRunPanel(ctx, L, G, S, sc) {
  const px = G.panelX
  const pw = G.panelW
  const yHead = L.top + 16
  const p = S.run || currentParams(S)
  rr(ctx, px, yHead, pw, 42, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  fitText(ctx, `🔭 ${sc.title}`, px + 12, yHead + 14, pw - (S.compact ? 92 : 118), { color: '#263238', fs: S.compact ? 9.0 : 10.2, weight: 900 })
  fitText(ctx, sc.formula, px + pw - 10, yHead + 14, S.compact ? 86 : 110, { color: sc.col, fs: S.compact ? 7.2 : 8.2, weight: 900, align: 'right', font: MONO })
  let sub = ''
  if (p.scheme === 'orbit') sub = `v = ${p.v.toFixed(1)} km/s · 切向发射（自地面）`
  else if (p.scheme === 'sync') sub = `T = ${p.T} h（${p.T === 24 ? '23 h 56 min' : `${p.T} h`}）· 赤道平面 · 自西向东`
  else sub = `v = ${p.v3v.toFixed(1)} km/s · ${p.dir === 'pro' ? '顺行' : '逆行'} · v公 = 29.8 km/s`
  fitText(ctx, sub, px + 12, yHead + 30, pw - 24, { color: '#78909C', fs: 7.8, weight: 700, font: MONO })
  let y = yHead + 50
  y = drawReadCards(ctx, px, y, pw, readCards(S, S.simT)) + 7
  y += drawExtraCard(ctx, px, y, pw, S) + 7
  const activeStep = S.sub === 'stopped' ? 3 : S.sub === 'moving' ? 2 : 1
  y += drawStepsMini(ctx, px, y, pw, activeStep) + 6
  drawRecordsMini(ctx, px, y, pw, S.records)
  drawEStatus(ctx, L, S.msg, S.tone)
}

function drawScene(ctx, L, S, clock) {
  drawCvLightSpace(ctx, L)
  const G = cvGeom(L, { panelW: CV_PANEL_W })
  const sc = SCHEME_MAP[S.scheme]
  const inst = S.installed[S.scheme]
  if (S.phase === 'build') {
    drawBuildScene(ctx, G, S, sc, inst, clock)
    drawBuildPanel(ctx, L, G, S, sc, inst)
    return
  }
  const run = S.run || { scheme: S.scheme, ...currentParams(S), dur: 0 }
  const u = S.run ? Math.min(1, S.simT / Math.max(0.001, run.dur)) : 0
  if (run.scheme === 'orbit') drawOrbitRun(ctx, G, run, u)
  else if (run.scheme === 'sync') drawSyncRun(ctx, G, run, u)
  else drawV3Run(ctx, G, run, u)
  drawRunPanel(ctx, L, G, S, sc)
}

/* ================================================================== */
/* React 组件                                                          */
/* ================================================================== */
function SegRow({ act, name, label, disp, options, onPick, disabled, compact, basis }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div style={styles.ctlHead}>
        <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.2 } : null) }}>{label}</span>
        <b style={{ ...styles.ctlVal, color: C_PURPLE, ...(compact ? { fontSize: 8.8 } : null) }}>{disp}</b>
      </div>
      <div style={styles.btnRow}>
        {options.map((o) => (
          <button
            key={String(o.v)}
            type="button"
            data-act={act}
            data-val={name}
            data-v={o.v}
            className={`res-sample${o.on ? ' is-on' : ''}`}
            style={{
              ...styles.surfBtn,
              flex: `1 1 ${basis || '30%'}`,
              ...(o.on ? styles.surfOn : null),
              ...(compact ? { fontSize: 8.6, padding: '4px 1px' } : { fontSize: 9.8, padding: '5px 2px' }),
            }}
            disabled={disabled}
            onClick={() => onPick(o.v)}
          >
            {o.on ? '✓ ' : ''}{o.t}
          </button>
        ))}
      </div>
    </div>
  )
}

function PartGlyph({ k, small }) {
  const map = {
    earth: '🌍', ring: '⭕', probe: '🛰️', arrow: '➡️',
    spin: '🔄', sat: '🛰️', sun: '☀️', earthOrbit: '🌀',
  }
  return <span style={{ fontSize: small ? 17 : 21, lineHeight: 1 }} aria-hidden="true">{map[k] || '🔧'}</span>
}

export default function NbCosmicVelocityLab() {
  const [compact, setCompact] = useState(() => typeof window !== 'undefined' && window.innerWidth <= 900)
  const [portrait, setPortrait] = useState(() => typeof window !== 'undefined' && window.innerWidth <= 900 && window.innerHeight > window.innerWidth)
  useEffect(() => {
    const onResize = () => {
      setCompact(window.innerWidth <= 900)
      setPortrait(window.innerWidth <= 900 && window.innerHeight > window.innerWidth)
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const S_ = useRef(initState())
  const canvasRef = useRef(null)
  const animRef = useRef(0)
  const lastKey = useRef('')
  const [, setTick] = useState(0)
  const bump = () => setTick((x) => x + 1)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    const loop = (now) => {
      const S = S_.current
      // 用墙上时钟推进演示（帧率低时也按时结束，不被 dt 上限拖慢）
      S.clock = now / 1000
      if (S.sub === 'moving' && S.run) {
        const el = S.clock - S.t0
        if (el >= S.run.dur) {
          S.simT = S.run.dur
          S.sub = 'stopped'
          S.tone = 'ok'
          S.msg = doneMsg(S.run)
        } else {
          S.simT = el
        }
      }
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (w && h) {
        const dpr = Math.min(devicePixelRatio || 1, 2)
        const cw = Math.round(w * dpr)
        const ch = Math.round(h * dpr)
        if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch }
        const L = cvLayout(w, h)
        const sc = L.k * dpr
        ctx.save()
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        ctx.setTransform(sc, 0, 0, sc, canvas.width / 2, canvas.height / 2)
        try {
          drawScene(ctx, L, S, S.clock)
        } catch (err) {
          ctx.fillStyle = '#B71C1C'
          ctx.font = '12px sans-serif'
          ctx.fillText(String(err && err.message ? err.message : err), -320, -200)
        }
        ctx.restore()
      }
      const instN = SCHEME_MAP[S.scheme].order.filter((k) => S.installed[S.scheme][k]).length
      const bucket = S.sub === 'moving' ? Math.floor(S.simT * 8) : 0
      const key = `${S.phase}|${S.scheme}|${instN}|${S.v}|${S.T}|${S.v3v}|${S.dir}|${S.sub}|${bucket}|${S.records.length}|${S.concluded ? 1 : 0}|${S.msg}`
      if (key !== lastKey.current) {
        lastKey.current = key
        bump()
      }
      animRef.current = requestAnimationFrame(loop)
    }
    animRef.current = requestAnimationFrame(loop)
    return () => { if (animRef.current) cancelAnimationFrame(animRef.current) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [compact])

  function resetRun(s) {
    s.run = null
    s.simT = 0
    s.t0 = s.clock
    s.sub = 'idle'
    s.concluded = false
  }

  function switchScheme(id) {
    const s = S_.current
    if (s.sub === 'moving') {
      s.tone = 'warn'
      s.msg = '正在演示：等这一趟结束（或先「⏸ 暂停」→「↺ 回起点」）再换方案。'
      bump(); return
    }
    if (s.scheme === id) return
    s.scheme = id
    resetRun(s)
    const sc = SCHEME_MAP[id]
    const all = sc.order.every((k) => s.installed[id][k])
    s.phase = all ? 'run' : 'build'
    if (all) {
      const d = describe(s)
      s.tone = 'info'
      s.msg = `已切到「${sc.btn}」：4 件都已装好。${d.msg}`
    } else {
      s.tone = 'info'
      s.msg = `已切到「${sc.btn}」：按顺序点装 4 件（${sc.order.map((k) => sc.shortPart[k]).join(' → ')}）。`
    }
    bump()
  }

  function installPart(k) {
    const s = S_.current
    if (s.phase !== 'build') return
    const sc = SCHEME_MAP[s.scheme]
    const inst = s.installed[s.scheme]
    const nextPart = sc.order.find((x) => !inst[x])
    if (k !== nextPart) {
      s.tone = 'warn'
      s.msg = `「${sc.shortPart[k]}」先等等：要先装「${sc.shortPart[nextPart]}」（第 ${sc.order.indexOf(nextPart) + 1} 个）。`
      bump(); return
    }
    inst[k] = true
    s.tone = 'info'
    s.msg = `已装好「${sc.shortPart[k]}」。`
    const left = sc.order.filter((x) => !inst[x])
    if (!left.length) {
      s.phase = 'run'
      s.sub = 'idle'
      s.run = null
      s.simT = 0
      s.t0 = s.clock
      const d = describe(s)
      s.tone = 'info'
      s.msg = `4 件都装好了！${d.msg}`
    }
    bump()
  }
  function installNext() {
    const s = S_.current
    const sc = SCHEME_MAP[s.scheme]
    const n = sc.order.find((x) => !s.installed[s.scheme][x])
    if (n) installPart(n)
  }

  function setOpt(name, v) {
    const s = S_.current
    if (s.phase === 'run' && s.sub === 'moving') {
      s.tone = 'warn'; s.msg = '正在演示：等这一趟结束（或先「⏸ 暂停」→「↺ 回起点」）再调参数。'
      bump(); return
    }
    if (s[name] === v) {
      if (s.phase === 'run') {
        resetRun(s)
        const d = describe(s)
        s.tone = d.tone; s.msg = d.msg; bump()
      }
      return
    }
    s[name] = v
    const d = describe(s)
    if (s.phase === 'run') {
      resetRun(s)
      s.tone = d.tone
      s.msg = d.msg
    } else {
      s.tone = 'info'
      s.msg = d.msg
    }
    bump()
  }

  function onDrive() {
    const s = S_.current
    if (s.phase !== 'run') return
    if (s.sub === 'moving') {
      s.sub = 'paused'
      s.tone = 'warn'
      s.msg = '已暂停：点「▶ 继续」接着演示；或点「↺ 回起点」重新设置参数。'
      bump(); return
    }
    if (s.sub === 'paused') {
      s.t0 = s.clock - s.simT
      s.sub = 'moving'
      s.tone = 'info'
      s.msg = '继续演示…'
      bump(); return
    }
    const p = currentParams(s)
    const run = { scheme: p.scheme, v: p.v, T: p.T, v3v: p.v3v, dir: p.dir }
    run.dur = durOf(run)
    s.run = run
    s.simT = 0
    s.t0 = s.clock
    s.sub = 'moving'
    s.concluded = false
    s.tone = 'info'
    s.msg = `演示中：${describeRun(run)}…`
    bump()
  }

  function onRewind() {
    const s = S_.current
    if (s.phase !== 'run') return
    resetRun(s)
    const d = describe(s)
    s.tone = 'info'
    s.msg = `已回到起点（t = 0）。${d.msg}`
    bump()
  }

  function onRecord() {
    const s = S_.current
    if (s.phase !== 'run' || s.sub !== 'stopped' || !s.run) return
    const rec = makeRecord(s.run)
    const res = addCosmicRecord(s.records, rec)
    if (!res.ok) {
      s.tone = 'warn'; s.msg = res.reason
      bump(); return
    }
    s.records = res.records
    const n = s.records.length
    s.tone = 'ok'
    s.msg = `已记录第 ${n} 组：${recText(rec)} ✓`
    bump()
  }

  function onConclude() {
    const s = S_.current
    if (s.phase !== 'run') return
    const c = concludeCosmic(s.records)
    if (c.done) {
      s.concluded = true
      s.tone = 'ok'
      s.msg = c.msg.startsWith('✓') ? c.msg : `✓ ${c.msg}`
    } else {
      s.tone = 'warn'
      s.msg = c.msg
    }
    bump()
  }

  function resetAll() {
    S_.current = initState()
    lastKey.current = ''
    bump()
  }

  /* ---------------- 派生显示 ---------------- */
  const s = S_.current
  const sc = SCHEME_MAP[s.scheme]
  const inst = s.installed[s.scheme]
  const nextPart = sc.order.find((k) => !inst[k])
  const moving = s.sub === 'moving'
  const paused = s.sub === 'paused'
  const stopped = s.sub === 'stopped'
  const cards = readCards(s, s.simT)
  const concl = concludeCosmic(s.records)
  const stat = cosmicStats(s.records)
  const schemeDone = { orbit: stat.orbitDone, sync: stat.syncDone, v3: stat.v3Done }
  const already = !!s.run && stopped && s.records.some((r) => r.key === cosmicRecordKey(makeRecord(s.run)))
  const recDisabled = !stopped

  let statusHeading = '装配中'
  let stepTone = C_BLUE
  if (s.phase === 'run') {
    if (s.sub === 'idle') { statusHeading = '待演示'; stepTone = C_ORANGE }
    else if (moving) { statusHeading = '演示中…'; stepTone = C_BLUE }
    else if (paused) { statusHeading = '已暂停'; stepTone = C_ORANGE }
    else { statusHeading = '读数完成 · 待记录'; stepTone = C_GREEN }
  }

  const conclusionView = (() => {
    if (s.concluded && concl.done) {
      return {
        tone: 'ok',
        head: '结论：',
        text: `${concl.msg}。三条合起来：v₁ = √(GM/R) = 7.9 km/s 是最大环绕速度；v₂ = √2·v₁ = 11.2 km/s 挣脱地球；v₃ = √(v₂² + (√2−1)²v公²) = 16.7 km/s 挣脱太阳；同步卫星 T = 24 h → r = ∛(GMT²/4π²) = 4.22×10⁷ m、h = 3.58×10⁴ km、v = 3.07 km/s。`,
      }
    }
    return {
      tone: 'part',
      head: '还不能下结论：',
      text: `${concl.msg.replace(/^还不能下结论：/, '')}。需：① 环绕发射 3 档且含圆 / 椭圆 / 逃逸 + ② 同步卫星 12 / 24 / 48 h + ③ 第三宇宙速度 顺行 16.7 逃出 + 未逃出对照，各演示结束后点「📌 记录数据」。当前共 ${s.records.length} 组。`,
    }
  })()

  const tipText = `口径：人教 2019 必修二 7.4《宇宙航行》。GM = 3.986004×10¹⁴ m³/s²，R = 6.371×10⁶ m；v₁ = √(GM/R) = 7.910 km/s（教材 7.9），v₂ = √2·v₁ = 11.187 km/s（教材 11.2），v₃ = √(v₂² + (√2−1)²v公²) = 16.65 km/s（教材 16.7，v公 = 29.78 km/s）。① 切向发射（发射点 = 近地点）：v = 7.9 圆轨道 T = 84.5 min；9.0 椭圆 e = 0.295、r_a = 1.17×10⁴ km、T = 142.4 min；11.2 抛物线刚好挣脱；13.0 双曲线 v∞ = 6.62 km/s；4.0 落回地面。② 同步卫星用恒星日 T = 86164 s：12 h → r = 2.66×10⁷ m、v = 3.87 km/s；24 h（同步）→ r = 4.216×10⁷ m = 6.62 R、h = 3.579×10⁷ m、v = 3.075 km/s；48 h → r = 6.71×10⁷ m、v = 2.44 km/s；同步卫星必须在赤道平面内、自西向东。③ 第三宇宙速度：地球系 v∞ = √(v² − v₂²)，日心速度 vH = v公 ± v∞，逃出太阳系需 vH ≥ √2·v公 = 42.12 km/s。轨道动画按真实开普勒方程（椭圆偏近点角 / 抛物线 Barker / 双曲线双曲开普勒）计算，画面比例尺为示意并已在画布标注。`

  return (
    <div className="res" style={{ ...styles.wrap, ...(compact && portrait ? styles.wrapStack : null) }}>
      <div className="res-canvas" style={{ ...styles.pane, ...(compact && portrait ? styles.paneStack : null) }}>
        <div style={styles.canvasWrap}>
          <canvas ref={canvasRef} style={styles.canvas} />
        </div>
      </div>

      <aside className="res-bench" style={{ ...styles.bench, ...(compact ? (portrait ? styles.benchStack : styles.benchCompact) : null) }}>
        <div style={styles.benchHead}>
          <span style={{ ...styles.benchTitle, ...(compact ? { fontSize: 11.4 } : null) }}>{compact ? '🚀 宇宙速度' : '🧰 宇宙速度 · 实验台'}</span>
          <span style={styles.benchSub}>{s.phase === 'build' ? '自己动手 · 装配 4 件' : '人教必修二 7.4'}</span>
        </div>

        <div style={styles.schemeRow} data-role="schemes">
          {SCHEMES.map((x) => {
            const on = x.id === s.scheme
            return (
              <button
                key={x.id} type="button" data-act="scheme" data-v={x.id}
                className={`res-sample${on ? ' is-on' : ''}`}
                style={{ ...styles.schemeBtn, ...(on ? { ...styles.schemeOn, borderColor: x.col, background: x.bg, color: x.col } : null), ...(compact ? { fontSize: 8.2, padding: '4px 1px' } : null) }}
                disabled={moving}
                onClick={() => switchScheme(x.id)}
              >
                {on ? '✓ ' : ''}{x.btn}{schemeDone[x.id] ? ' ✓' : ''}
              </button>
            )
          })}
        </div>

        {s.phase === 'build' && (
          <>
            <div style={{ ...styles.palGrid, ...(compact ? { gap: 4 } : null) }} data-role="parts">
              {sc.order.map((k) => {
                const on = !!inst[k]
                const isNext = !on && k === nextPart
                const base = compact ? (on ? styles.palCardOnSmall : styles.palCardSmall) : (on ? styles.palCardOn : styles.palCard)
                return (
                  <button
                    key={k} type="button" data-part={k}
                    className={`res-part${on ? ' is-on' : ''}${isNext ? ' is-next' : ''}`}
                    style={{ ...base, ...(isNext ? styles.palCardNext : null) }}
                    onClick={() => installPart(k)}
                    title={`${sc.parts[k]}：${sc.tips[k]}`}
                  >
                    <PartGlyph k={k} small={compact} />
                    <span style={styles.palName}>{sc.shortPart[k]}{on ? ' ✓' : ''}</span>
                    {isNext && <em style={styles.palBadge}>点我</em>}
                  </button>
                )
              })}
            </div>
            <div style={styles.btnRow}>
              <button
                type="button" className="res-primary res-start" data-act="build"
                style={{ ...styles.startBtn, ...(compact ? { padding: '6px 4px', fontSize: 11 } : null) }}
                onClick={installNext}
              >
                ▶ 装 下一件：{nextPart ? sc.shortPart[nextPart] : '（已装齐）'}
              </button>
            </div>
          </>
        )}

        <div style={{ ...styles.statusBox, ...(compact ? { padding: '5px 7px', fontSize: 9.5, lineHeight: 1.5, gap: 1 } : null) }} data-role="status">
          <b style={{ color: stepTone, fontSize: compact ? 10.5 : 11 }}>{statusHeading}</b>
          <span style={{ color: '#546E7A', lineHeight: 1.55 }}>{s.msg}</span>
        </div>

        {s.phase === 'run' && (
          <>
            <div style={styles.ctlBox}>
              {s.scheme === 'orbit' && (
                <SegRow act="opt" name="v" label="🚀 发射速度 v（沿地面切线）" disp={`v = ${s.v.toFixed(1)} km/s`} compact={compact} disabled={moving} basis="18%"
                  options={ORBIT_V_LEVELS.map((v) => ({ v, t: `${v.toFixed(1)}`, on: v === s.v }))} onPick={(v) => setOpt('v', v)} />
              )}
              {s.scheme === 'sync' && (
                <SegRow act="opt" name="T" label="🕒 目标周期 T" disp={s.T === 24 ? 'T = 24 h（同步 · 恒星日 23 h 56 min）' : `T = ${s.T} h`} compact={compact} disabled={moving} basis="30%"
                  options={SYNC_T_LEVELS.map((T) => ({ v: T, t: `${T} h`, on: T === s.T }))} onPick={(T) => setOpt('T', T)} />
              )}
              {s.scheme === 'v3' && (
                <>
                  <SegRow act="opt" name="v3v" label="🚀 发射速度 v（相对地球）" disp={`v = ${s.v3v.toFixed(1)} km/s`} compact={compact} disabled={moving} basis="22%"
                    options={V3_V_LEVELS.map((v) => ({ v, t: `${v.toFixed(1)}`, on: v === s.v3v }))} onPick={(v) => setOpt('v3v', v)} />
                  <SegRow act="opt" name="dir" label="🧭 发射方向（借地球公转 29.8 km/s）" disp={s.dir === 'pro' ? '顺地球公转' : '逆地球公转'} compact={compact} disabled={moving} basis="44%"
                    options={[{ v: 'pro', t: '顺行', on: s.dir === 'pro' }, { v: 'retro', t: '逆行', on: s.dir === 'retro' }]} onPick={(v) => setOpt('dir', v)} />
                </>
              )}
            </div>

            <div style={styles.btnRow}>
              <button
                type="button" className="res-primary res-start res-drive" data-act="drive"
                style={{ ...styles.startBtn, flex: '2 1 60%', ...(compact ? { padding: '6px 4px', fontSize: 11 } : { padding: '8px 6px', fontSize: 12.4 }) }}
                onClick={onDrive}
              >
                {moving ? '⏸ 暂停' : paused ? '▶ 继续' : stopped ? '▶ 再演示' : '▶ 演示'}
              </button>
              <button
                type="button" data-act="rewind"
                style={{ ...styles.smallBtn, ...(compact ? { fontSize: 9.6, padding: '6px 4px' } : null) }}
                onClick={onRewind}
              >
                ↺ 回起点
              </button>
            </div>

            <div style={styles.btnRow}>
              <button
                type="button" data-act="record" className="res-record"
                style={{ ...styles.recBtn, ...(recDisabled ? styles.disabled : null), ...(compact ? { fontSize: 10.2, padding: '6px 4px' } : null) }}
                disabled={recDisabled}
                title={recDisabled ? '先点「▶ 演示」把这一趟看完' : ''}
                onClick={onRecord}
              >
                {already ? '✓ 已记录（换参数再测）' : '📌 记录数据'}
              </button>
            </div>

            <div style={{ ...styles.cardGrid, ...(compact ? { gap: 4 } : null) }} data-role="cards">
              {cards.map((c) => (
                <div key={c.k} style={{ ...styles.card, ...(compact ? { padding: '4px 6px' } : null), borderColor: `${c.color}55` }}>
                  <div style={styles.cardLabel}>{c.label}<i style={styles.cardSub}>{c.sub}</i></div>
                  <b style={{ ...styles.cardVal, color: c.color, ...(compact ? { fontSize: 13.5 } : null) }}>{c.value}</b>
                </div>
              ))}
            </div>

            <div style={{ ...styles.recBox, ...(compact ? { maxHeight: 92 } : null) }} data-role="records">
              <div style={styles.recHead}>📋 记录表（{s.records.length}/{MAX_RECORDS}）</div>
              {s.records.length === 0 && <div style={styles.recEmpty}>还没有记录：演示完成后点「📌 记录数据」。</div>}
              {s.records.map((r, i) => (
                <div key={r.key} style={styles.recRow}>
                  <span style={{ ...styles.recNo, color: r.scheme === 'orbit' ? C_BLUE : r.scheme === 'sync' ? C_PURPLE : C_ORANGE }}>{i + 1}.</span>
                  <span style={styles.recTxt}>{recText(r)}</span>
                </div>
              ))}
            </div>

            <button
              type="button" data-act="conclude" className="res-primary res-start"
              style={{ ...styles.concludeBtn, ...(compact ? { padding: '6px 4px', fontSize: 11 } : null) }}
              onClick={onConclude}
            >
              ✓ 得出结论
            </button>

            <div data-role="conclusion" data-done={s.concluded && concl.done ? '1' : '0'} style={{ ...styles.conclBox, ...(conclusionView.tone === 'ok' ? styles.conclOk : styles.conclPart), ...(compact ? { padding: '6px 8px', fontSize: 9.2, lineHeight: 1.5 } : null) }}>
              <b style={{ color: conclusionView.tone === 'ok' ? C_GREEN : '#8D6E63' }}>{conclusionView.head}</b>
              <span>{conclusionView.text}</span>
            </div>
          </>
        )}

        <div style={{ ...styles.tipBox, ...(compact ? { display: 'none' } : null) }}>{tipText}</div>
        <button type="button" data-act="res-reset" style={{ ...styles.resetBtn, ...(compact ? { fontSize: 9.8, padding: '5px 6px' } : null) }} onClick={resetAll}>↺ 重置本台</button>
      </aside>
    </div>
  )
}

/* ================================================================== */
/* 样式                                                                */
/* ================================================================== */
const styles = {
  wrap: { display: 'flex', width: '100%', height: '100%', minHeight: 0, background: '#F5F8FC' },
  wrapStack: { flexDirection: 'column', overflowY: 'auto' },
  pane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', padding: 6, boxSizing: 'border-box' },
  paneStack: { flex: '0 0 auto', height: '38vh', minHeight: 260 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvas: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 12, background: '#EAF1F8' },
  bench: { width: 286, flex: '0 0 286px', minHeight: 0, height: '100%', overflowY: 'auto', boxSizing: 'border-box', padding: '8px 9px 12px', background: '#FFFFFF', borderLeft: '1px solid #E3E9EF', display: 'flex', flexDirection: 'column', gap: 6 },
  benchCompact: { width: 222, flex: '0 0 222px', padding: '5px 6px 8px', gap: 4 },
  benchStack: { width: '100%', flex: '0 0 auto', height: 'auto', borderLeft: 'none', borderTop: '1px solid #E3E9EF' },
  benchHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 },
  benchTitle: { fontSize: 13.2, fontWeight: 900, color: '#263238' },
  benchSub: { fontSize: 9.6, color: '#90A4AE', fontWeight: 700 },
  schemeRow: { display: 'flex', gap: 4 },
  schemeBtn: { flex: '1 1 30%', border: '1px solid #D5DEE6', background: '#F7F9FB', color: '#546E7A', borderRadius: 9, padding: '5px 2px', fontSize: 10.4, fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap' },
  schemeOn: { boxShadow: '0 1px 6px rgba(38,50,56,0.12)' },
  palGrid: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 5 },
  palCard: { position: 'relative', display: 'flex', alignItems: 'center', gap: 6, border: '1px solid #D5DEE6', background: '#F7F9FB', borderRadius: 10, padding: '6px 8px', cursor: 'pointer', minWidth: 0 },
  palCardSmall: { position: 'relative', display: 'flex', alignItems: 'center', gap: 4, border: '1px solid #D5DEE6', background: '#F7F9FB', borderRadius: 9, padding: '3px 5px', cursor: 'pointer', minWidth: 0 },
  palCardOn: { border: '1px solid #66BB6A', background: '#E8F5E9' },
  palCardOnSmall: { border: '1px solid #66BB6A', background: '#E8F5E9' },
  palCardNext: { border: '1.5px solid #FB8C00', background: '#FFF8EC', boxShadow: '0 2px 8px rgba(251,140,0,0.18)' },
  palName: { fontSize: 10.4, fontWeight: 800, color: '#37474F', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
  palBadge: { position: 'absolute', right: 3, top: -6, fontStyle: 'normal', fontSize: 8, fontWeight: 900, color: '#FFFFFF', background: '#FB8C00', borderRadius: 6, padding: '1px 4px' },
  statusBox: { display: 'flex', flexDirection: 'column', gap: 2, background: '#F7FAFD', border: '1px solid #E3ECF4', borderRadius: 10, padding: '7px 9px', fontSize: 10.6, lineHeight: 1.55 },
  ctlBox: { display: 'flex', flexDirection: 'column', gap: 5 },
  ctlHead: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 5 },
  ctlLabel: { fontSize: 10.4, fontWeight: 800, color: '#37474F' },
  ctlVal: { fontSize: 10.0, fontWeight: 900, color: C_PURPLE, textAlign: 'right' },
  btnRow: { display: 'flex', gap: 5 },
  surfBtn: { border: '1px solid #D5DEE6', background: '#FFFFFF', color: '#546E7A', borderRadius: 8, padding: '5px 2px', fontSize: 9.8, fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap' },
  surfOn: { border: '1px solid #8E24AA', background: '#F3E5F5', color: C_PURPLE, boxShadow: '0 1px 5px rgba(142,36,170,0.16)' },
  startBtn: { flex: '1 1 auto', border: '1px solid #FB8C00', background: 'linear-gradient(180deg,#FFA726,#F57C00)', color: '#FFFFFF', borderRadius: 9, padding: '8px 6px', fontSize: 12.4, fontWeight: 900, cursor: 'pointer', boxShadow: '0 2px 8px rgba(245,124,0,0.22)' },
  smallBtn: { flex: '1 1 34%', border: '1px solid #F5C98A', background: '#FFF8EC', color: C_ORANGE, borderRadius: 9, padding: '8px 4px', fontSize: 10.6, fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap' },
  recBtn: { flex: '1 1 auto', border: '1px solid #66BB6A', background: '#E8F5E9', color: C_GREEN, borderRadius: 9, padding: '8px 4px', fontSize: 11.4, fontWeight: 900, cursor: 'pointer' },
  disabled: { opacity: 0.45, cursor: 'not-allowed' },
  cardGrid: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 5 },
  card: { border: '1px solid #DDE5ED', background: '#FFFFFF', borderRadius: 8, padding: '5px 7px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 },
  cardLabel: { fontSize: 9.2, color: '#78909C', fontWeight: 800, display: 'flex', justifyContent: 'space-between', gap: 3, whiteSpace: 'nowrap', overflow: 'hidden' },
  cardSub: { fontStyle: 'normal', fontSize: 8.2, color: '#B0BEC5', fontWeight: 700 },
  cardVal: { fontSize: 16, fontWeight: 900, lineHeight: 1.15 },
  recBox: { border: '1px solid #E3E9EF', background: '#FAFCFE', borderRadius: 9, padding: '5px 7px', maxHeight: 104, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 2 },
  recHead: { fontSize: 10.0, fontWeight: 900, color: '#37474F' },
  recEmpty: { fontSize: 9.4, color: '#90A4AE' },
  recRow: { display: 'flex', gap: 3, fontSize: 9.4, lineHeight: 1.45, color: '#455A64' },
  recNo: { fontWeight: 900, flex: '0 0 auto' },
  recTxt: { fontWeight: 700, wordBreak: 'break-all' },
  concludeBtn: { border: '1px solid #FB8C00', background: 'linear-gradient(180deg,#FFF8EC,#FFEFD6)', color: C_ORANGE, borderRadius: 9, padding: '8px 4px', fontSize: 12.2, fontWeight: 900, cursor: 'pointer' },
  conclBox: { display: 'flex', flexDirection: 'column', gap: 2, borderRadius: 9, padding: '7px 9px', fontSize: 10.2, lineHeight: 1.6 },
  conclOk: { background: '#E8F5E9', border: '1px solid #A5D6A7', color: '#1B5E20' },
  conclPart: { background: '#FFF3E0', border: '1px solid #FFCC80', color: '#8D6E63' },
  tipBox: { fontSize: 9.6, lineHeight: 1.6, color: '#78909C', background: '#F7FAFD', border: '1px solid #E3ECF4', borderRadius: 9, padding: '6px 8px' },
  resetBtn: { border: '1px solid #D5DEE6', background: '#FFFFFF', color: '#546E7A', borderRadius: 8, padding: '5px 6px', fontSize: 10.2, fontWeight: 800, cursor: 'pointer' },
}