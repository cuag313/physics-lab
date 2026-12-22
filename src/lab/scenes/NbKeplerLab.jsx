import { useEffect, useRef, useState } from 'react'
import {
  DEMO_E, E1_LEVELS, E2_LEVELS, PLANETS, TWO_PI,
  orbitPos,
  simFirst, stateFirst, simSecond, stateSecond, simThird, stateThird,
  firstKey, secondKey, thirdKey, makeFirstRecord, makeSecondRecord, makeThirdRecord,
  addKeplerRecord, keplerStats, concludeKepler, kmS,
} from './keplerModel'
import {
  KP_PANEL_W, KP_PP_DEMO, KP_PP_ONE, KP_SECTORS, KP_COL,
  keplerLayout, kpGeom, drawKpLightSpace, drawSun, drawKpPlanet, kpScreen, drawOrbit, drawSector,
  kpTickMarks, drawKpGraph, drawKpGhost, kpGhostBox, hexA, rr, txt, FONT, MONO,
} from './keplerRig'
import { drawECards, drawEStatus } from './energyRig'

const C_BLUE = '#2F7FE0'
const C_ORANGE = '#E65100'
const C_GREEN = '#2E7D32'
const C_PURPLE = '#6A1B9A'

/* ================================================================== */
/* 三方案定义（Tab2 对标 PhET Kepler's Laws 的 First / Second / Third Law） */
/* ================================================================== */
const SCHEMES = [
  {
    id: 'first', btn: '① 轨道定律', short: '轨道定律', title: '轨道定律 · 椭圆与焦点', formula: 'r₁ + r₂ = 2a',
    col: C_ORANGE, bg: '#FFF3E0',
    order: ['orbit', 'sun', 'planet', 'aux'],
    parts: { orbit: '椭圆轨道（a = 1.00 AU）', sun: '太阳（放在焦点 F₁）', planet: '行星（放在近日点）', aux: '第二焦点 F₂ + 连线 r₁ / r₂' },
    shortPart: { orbit: '椭圆轨道', sun: '太阳', planet: '行星', aux: 'F₂ + 连线' },
    tips: {
      orbit: '先画出行星轨道：半长轴 a = 1.00 AU 的椭圆（e 可调 0 / 0.30 / 0.60 / 0.85，教学放大）',
      sun: '把太阳放到椭圆的一个焦点 F₁ 上 —— 不是椭圆的中心 O！',
      planet: '把行星放到近日点（离太阳最近的点，r近 = a − c）',
      aux: '补上另一个空焦点 F₂，再连两条线 PF₁（r₁）、PF₂（r₂）：r₁ + r₂ 恒等于 2a',
    },
    drive: (run) => `行星从近日点出发绕椭圆 1 圈（${run.dur.toFixed(1)} s），盯住 r₁ + r₂ 是否变化…`,
  },
  {
    id: 'second', btn: '② 面积定律', short: '面积定律', title: '面积定律 · 等时等面积', formula: 'dA/dt = πab/T',
    col: C_BLUE, bg: '#E3F2FD',
    order: ['orbit', 'sun', 'planet', 'ticker'],
    parts: { orbit: '椭圆轨道（a = 1.00 AU）', sun: '太阳（放在焦点 F₁）', planet: '行星（放在近日点）', ticker: '等时计时器（周期 8 等分）' },
    shortPart: { orbit: '椭圆轨道', sun: '太阳', planet: '行星', ticker: '等时计时器' },
    tips: {
      orbit: '画出轨道：半长轴 a = 1.00 AU 的椭圆（e 可调 0.30 / 0.60 / 0.85）',
      sun: '把太阳放到椭圆的焦点 F₁ 上',
      planet: '把行星放到近日点作为计时起点',
      ticker: '等时计时器：把 1 个周期 T 8 等分，每走完 T/8 就从太阳到行星连一条线，扫出一块扇形',
    },
    drive: (run) => `行星从近日点出发绕 1 圈（${run.dur.toFixed(1)} s），每 1/${run.n} 周期扫出一块扇形，看 8 块面积是否相等…`,
  },
  {
    id: 'third', btn: '③ 周期定律', short: '周期定律', title: '周期定律 · 周期与半长轴', formula: 'a³/T² = k',
    col: C_GREEN, bg: '#E8F5E9',
    order: ['sun', 'orbit', 'planet', 'clock'],
    parts: { sun: '中心太阳', orbit: '行星轨道（真实 a、e）', planet: '行星（放在近日点）', clock: '周期计时表' },
    shortPart: { sun: '中心太阳', orbit: '行星轨道', planet: '行星', clock: '周期计时表' },
    tips: {
      sun: '先在中心放太阳',
      orbit: '按所选行星的真实半长轴 a、偏心率 e 画出它的椭圆轨道（单颗放大显示，画布标注 1 AU 对应多少像素）',
      planet: '把行星放到近日点上',
      clock: '装周期计时表：行星绕 1 圈计时 1 个周期 T（年），用来算 a³/T²',
    },
    drive: (run) => `${run.planet.name}从近日点出发公转 1 圈并计时（${run.dur.toFixed(1)} s），看 T 与 a 的关系…`,
  },
]
const SCHEME_MAP = Object.fromEntries(SCHEMES.map((s) => [s.id, s]))

/* ---------------- 音效（失败静默） ---------------- */
let audioCtx = null
function unlockAudio() {
  try {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext
      if (AC) audioCtx = new AC()
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume()
  } catch { /* ignore */ }
}
function beep(freq, dur, gain = 0.05, type = 'sine') {
  try {
    if (!audioCtx) return
    const o = audioCtx.createOscillator()
    const g = audioCtx.createGain()
    o.type = type
    o.frequency.value = freq
    g.gain.setValueAtTime(gain, audioCtx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur)
    o.connect(g); g.connect(audioCtx.destination)
    o.start(); o.stop(audioCtx.currentTime + dur)
  } catch { /* ignore */ }
}
function tickSound() { beep(1320, 0.05, 0.05, 'triangle') }
function dingSound() { beep(1568, 0.12, 0.06); setTimeout(() => beep(2093, 0.14, 0.05), 80) }

/* ---------------- 模型调用 ---------------- */
function buildSim(s) {
  if (s.scheme === 'third') return simThird(s.pid)
  if (s.scheme === 'second') return simSecond(s.e2)
  return simFirst(s.e1)
}
function getPreview(s) {
  const key = `${s.scheme}|${s.e1}|${s.e2}|${s.pid}`
  if (!s._pv || s._pv.key !== key) s._pv = { key, run: buildSim(s) }
  return s._pv.run
}
function runKey(run) {
  if (run.scheme === 'first') return firstKey(run.e)
  if (run.scheme === 'second') return secondKey(run.e)
  return thirdKey(run.pid)
}
function spTxt(sp) {
  return sp < 0.0001 ? '< 0.01%' : `${(sp * 100).toFixed(2)}%`
}
function fmtBig(v) {
  return v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(3)
}
function fmtTick(v) {
  if (v >= 100) return v.toFixed(0)
  if (Math.abs(v - Math.round(v)) < 1e-9) return String(Math.round(v))
  return String(+v.toFixed(2))
}
function niceAxis(v) {
  const c = [0.08, 0.2, 0.4, 1, 4, 10, 40, 160, 400, 900, 1000, 2000]
  return c.find((x) => x >= v * 1.05) || 2000
}

function initState() {
  return {
    phase: 'build', // build | run
    scheme: 'first',
    installed: {
      first: { orbit: false, sun: false, planet: false, aux: false },
      second: { orbit: false, sun: false, planet: false, ticker: false },
      third: { sun: false, orbit: false, planet: false, clock: false },
    },
    e1: DEMO_E, e2: 0.3, pid: 'mercury',
    sub: 'idle', // idle | moving | paused | stopped
    t0: 0, simT: 0, run: null, _pv: null,
    records: [], concluded: false, tone: 'info',
    msg: '方案 ① 轨道定律：按顺序点装 4 件（椭圆轨道 → 太阳 → 行星 → 第二焦点 F₂ + 连线），也可以点橙色按钮一件一件装。',
    clock: 0, compact: false,
  }
}

function describe(s) {
  const sim = getPreview(s)
  if (s.scheme === 'first') {
    return { tone: 'info', msg: `当前 e = ${sim.e.toFixed(2)}：b = ${sim.b.toFixed(3)} AU、c = ${sim.c.toFixed(3)} AU、r近 = ${sim.rPeri.toFixed(2)} AU、r远 = ${sim.rAph.toFixed(2)} AU。点「▶ 演示」看 r₁ + r₂ 是否始终等于 2a。` }
  }
  if (s.scheme === 'second') {
    return { tone: 'info', msg: `当前 e = ${sim.e.toFixed(2)}：周期 T = ${sim.T.toFixed(3)} 年分 ${sim.n} 等分，每份 Δt = ${(sim.T / sim.n).toFixed(3)} 年；理论每块面积 πab/${sim.n} = ${sim.dAExact.toFixed(3)} AU²。点「▶ 演示」。` }
  }
  const pl = sim.planet
  return { tone: 'info', msg: `当前：${pl.name}，a = ${pl.a.toFixed(3)} AU、e = ${pl.e.toFixed(3)}、T = ${sim.T.toFixed(3)} 年。点「▶ 演示」让它在真实轨道上公转 1 圈并计时。` }
}

function doneMsg(s) {
  const r = s.run
  if (!r) return ''
  if (r.scheme === 'first') {
    const st = stateFirst(r, r.dur)
    return `演示完成：e = ${r.e.toFixed(2)}，r₁ + r₂ = ${st.sum.toFixed(3)} AU 始终不变（= 2a）。点「📌 记录数据」。`
  }
  if (r.scheme === 'second') {
    const st = stateSecond(r, r.dur)
    return `演示完成：${r.n} 个等时扇区面积都 ≈ ${st.mean.toFixed(3)} AU²（极差 ${spTxt(st.spread)}），dA/dt = ${st.dAdt.toFixed(3)} AU²/年。点「📌 记录数据」。`
  }
  const st = stateThird(r, r.dur)
  return `演示完成：${r.planet.name}公转 1 圈 T = ${st.tYears.toFixed(3)} 年 → a³/T² = ${r.k.toFixed(3)}。点「📌 记录数据」。`
}

/** 读数卡（画布与 HTML 同源） */
function readCards(S, t) {
  const run = S.run || getPreview(S)
  const tt = S.run ? t : 0
  if (run.scheme === 'first') {
    const st = stateFirst(run, tt)
    return [
      { k: 'r1', label: 'r₁（行星 → 太阳 F₁）', value: st.r1.toFixed(3), color: C_ORANGE, sub: 'AU' },
      { k: 'r2', label: 'r₂（行星 → 空焦点 F₂）', value: st.r2.toFixed(3), color: '#00838F', sub: 'AU' },
      { k: 'sum', label: 'r₁ + r₂', value: st.sum.toFixed(3), color: C_GREEN, sub: '= 2a 恒定' },
      { k: 'ecc', label: '偏心率 e = c / a', value: run.e.toFixed(2), color: C_PURPLE, sub: `c = ${run.c.toFixed(2)} AU` },
    ]
  }
  if (run.scheme === 'second') {
    const st = stateSecond(run, tt)
    return [
      { k: 'area', label: '刚扫过的扇形面积', value: st.area.toFixed(3), color: C_ORANGE, sub: 'AU²' },
      { k: 'dadt', label: '面积速度 dA/dt', value: st.dAdt.toFixed(3), color: C_BLUE, sub: 'AU²/年' },
      { k: 'vperi', label: '近日点速度 v近', value: kmS(run.vPeri).toFixed(1), color: '#C62828', sub: 'km/s' },
      { k: 'vaph', label: '远日点速度 v远', value: kmS(run.vAph).toFixed(1), color: C_GREEN, sub: 'km/s' },
    ]
  }
  const st = stateThird(run, tt)
  return [
    { k: 'a', label: '半长轴 a', value: run.a.toFixed(3), color: C_BLUE, sub: 'AU' },
    { k: 't', label: '计时 t', value: st.tYears.toFixed(3), color: C_ORANGE, sub: `年（T = ${run.T.toFixed(3)}）` },
    { k: 'a3', label: 'a³', value: fmtBig(run.a3), color: C_PURPLE, sub: 'AU³' },
    { k: 'k', label: 'a³ / T²', value: st.kNow != null ? run.k.toFixed(3) : '—', color: C_GREEN, sub: st.kNow != null ? 'AU³/年²' : '满 1 圈出读数' },
  ]
}

/** 记录行文字（HTML 记录表用） */
function recText(r) {
  if (r.scheme === 'first') return `① 轨道 e=${r.e.toFixed(2)} → b=${r.b.toFixed(3)} AU、r₁+r₂=${r.sum.toFixed(3)} AU`
  if (r.scheme === 'second') return `② 面积 e=${r.e.toFixed(2)} → ${r.n} 块均 ${r.mean.toFixed(3)} AU²、极差 ${spTxt(r.spread)}、dA/dt ${r.dAdt.toFixed(3)}`
  return `③ 周期 ${r.name} → a=${r.a.toFixed(3)} AU、T=${r.T.toFixed(3)} 年、a³/T²=${r.k.toFixed(3)}`
}
function recColor(scheme) {
  if (scheme === 'first') return C_ORANGE
  if (scheme === 'second') return C_BLUE
  return C_GREEN
}

/* ---------------- 器材小图标 ---------------- */
function PartThumb({ kind, small }) {
  const common = { width: '100%', height: small ? 24 : 30, viewBox: '0 0 64 44', preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': true }
  if (kind === 'orbit') {
    return (
      <svg {...common}>
        <ellipse cx="31" cy="22" rx="26" ry="13" fill="none" stroke="#5C7FA3" strokeWidth="1.6" strokeDasharray="4 2.4" />
        <circle cx="37" cy="22" r="3.4" fill="#FFB300" stroke="#F57F17" strokeWidth="0.8" />
        <circle cx="57" cy="22" r="2.4" fill="#2F7FE0" />
      </svg>
    )
  }
  if (kind === 'sun') {
    return (
      <svg {...common}>
        <circle cx="32" cy="22" r="8" fill="#FFC107" stroke="#F57F17" strokeWidth="1.2" />
        <path d="M32 6 v5 M32 33 v5 M16 22 h5 M43 22 h5 M21 11 l3.5 3.5 M39.5 29.5 l3.5 3.5 M43 11 l-3.5 3.5 M24.5 29.5 l-3.5 3.5" stroke="#FFB300" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    )
  }
  if (kind === 'planet') {
    return (
      <svg {...common}>
        <defs>
          <radialGradient id="kpThumbP" cx="35%" cy="32%" r="70%">
            <stop offset="0" stopColor="#ffffff" /><stop offset="0.3" stopColor="#8CC0EE" /><stop offset="1" stopColor="#1B5E8C" />
          </radialGradient>
        </defs>
        <circle cx="32" cy="22" r="11" fill="url(#kpThumbP)" />
      </svg>
    )
  }
  if (kind === 'aux') {
    return (
      <svg {...common}>
        <ellipse cx="32" cy="22" rx="26" ry="12" fill="none" stroke="#B0BEC5" strokeWidth="1.2" />
        <path d="M26 22 L44 8 L40 22 Z" fill="none" stroke="#E65100" strokeWidth="1.5" />
        <path d="M44 8 L38 22" stroke="#00838F" strokeWidth="1.5" />
        <circle cx="26" cy="22" r="2.8" fill="#FFB300" />
        <circle cx="38" cy="22" r="2.8" fill="#ffffff" stroke="#00838F" strokeWidth="1.2" />
        <circle cx="44" cy="8" r="2.4" fill="#2F7FE0" />
      </svg>
    )
  }
  if (kind === 'ticker') {
    return (
      <svg {...common}>
        <ellipse cx="32" cy="22" rx="25" ry="12" fill="none" stroke="#5C7FA3" strokeWidth="1.4" />
        <path d="M32 22 L52 13 A25 12 0 0 1 56 22 Z" fill="#FFD54F" opacity="0.75" />
        <path d="M32 22 L12 13 A25 12 0 0 1 8 22 Z" fill="#4DD0E1" opacity="0.6" />
        <circle cx="32" cy="22" r="3" fill="#FFB300" />
        <circle cx="52" cy="16" r="1.6" fill="#455A64" /><circle cx="40" cy="12" r="1.6" fill="#455A64" />
      </svg>
    )
  }
  return (
    <svg {...common}>
      <rect x="14" y="10" width="36" height="26" rx="6" fill="#ECEFF1" stroke="#546E7A" strokeWidth="1.4" />
      <rect x="28" y="5" width="8" height="6" rx="2" fill="#546E7A" />
      <text x="32" y="28" textAnchor="middle" fontSize="10" fontWeight="800" fill="#263238" fontFamily="monospace">t</text>
    </svg>
  )
}

/* ================================================================== */
/* 画布小工具                                                          */
/* ================================================================== */
function drawTag(ctx, text, x, y, color, { fs = 8.4, bg = 'rgba(255,255,255,0.94)' } = {}) {
  ctx.save(); ctx.font = `900 ${fs}px ${FONT}`
  const tw = ctx.measureText(text).width + 12
  rr(ctx, x - tw / 2, y - 8.5, tw, 17, 8.5)
  ctx.fillStyle = bg; ctx.fill()
  ctx.strokeStyle = hexA(color, 0.55); ctx.lineWidth = 1; ctx.stroke()
  ctx.restore()
  txt(ctx, text, x, y + 0.5, { color, fs, weight: 900, align: 'center' })
}

function wrapLines(ctx, text, maxW, font, maxLines) {
  ctx.save(); ctx.font = font
  const lines = []
  let rest = text
  while (rest.length && lines.length < maxLines) {
    let cut = rest.length
    while (cut > 1 && ctx.measureText(rest.slice(0, cut)).width > maxW) cut -= 1
    if (lines.length === maxLines - 1 && cut < rest.length) {
      let t = rest.slice(0, cut)
      while (t.length > 1 && ctx.measureText(`${t}…`).width > maxW) t = t.slice(0, -1)
      lines.push(`${t}…`); rest = ''
    } else {
      lines.push(rest.slice(0, cut)); rest = rest.slice(cut)
    }
  }
  ctx.restore()
  return lines
}

function drawPills(ctx, L, G, compact, y, tStr, pStr) {
  ctx.save(); ctx.font = `800 9.2px ${MONO}`
  const wT = ctx.measureText(tStr).width + 22
  ctx.font = `800 9.2px ${FONT}`
  const wP = ctx.measureText(pStr).width + 22
  ctx.restore()
  let xT; let xP
  if (compact) { xP = G.stageRight - wP; xT = xP - 6 - wT } else { xT = L.left + 16; xP = xT + wT + 8 }
  rr(ctx, xT, y, wT, 24, 12)
  ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.fill()
  ctx.strokeStyle = '#CFD8DC'; ctx.lineWidth = 1; ctx.stroke()
  txt(ctx, tStr, xT + wT / 2, y + 12.5, { color: '#37474F', fs: 9.2, weight: 800, align: 'center', font: MONO })
  rr(ctx, xP, y, wP, 24, 12)
  ctx.fillStyle = 'rgba(106,27,154,0.08)'; ctx.fill()
  ctx.strokeStyle = 'rgba(106,27,154,0.45)'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, pStr, xP + 11, y + 12.5, { color: C_PURPLE, fs: 9.2, weight: 900 })
}

/* ================================================================== */
/* 三方案场景绘制                                                      */
/* ================================================================== */
function drawFirstScene(ctx, G, sim, { parts, pos, live = false, st = null }) {
  const pp = KP_PP_DEMO
  const a = sim.a
  const e = sim.e
  const cx = G.cx
  const cy = G.cy
  const sunX = cx + pp * a * e
  const sunY = cy
  const rightX = cx + pp * a
  const leftX = cx - pp * a
  const fx2 = sunX - 2 * a * e * pp
  const pl = pos || kpScreen(sunX, sunY, pp, { x: a * (1 - e), y: 0 })
  if (parts.orbit) drawOrbit(ctx, sunX, sunY, pp, a, e, { dark: false, color: 'rgba(70,110,160,0.55)', lw: 1.6 })
  if (parts.aux) {
    // 长轴（虚线）+ 半长轴 a 段 + 中心 O
    ctx.save()
    ctx.strokeStyle = 'rgba(96,125,139,0.55)'; ctx.lineWidth = 1; ctx.setLineDash([5, 4])
    ctx.beginPath(); ctx.moveTo(leftX, cy); ctx.lineTo(rightX, cy); ctx.stroke()
    ctx.restore()
    ctx.save()
    ctx.strokeStyle = '#F9A825'; ctx.lineWidth = 2.6; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(rightX, cy); ctx.stroke()
    ctx.restore()
    txt(ctx, `a = ${a.toFixed(2)} AU`, cx + pp * a * 0.36, cy + 11, { color: '#8A5A00', fs: 8.2, weight: 900, align: 'center', font: MONO })
    if (e > 0.03) {
      ctx.beginPath(); ctx.arc(cx, cy, 2.2, 0, Math.PI * 2); ctx.fillStyle = '#37474F'; ctx.fill()
      txt(ctx, 'O', cx - 4, cy - 6, { color: '#546E7A', fs: 7.6, weight: 800, align: 'right' })
    }
    txt(ctx, '近日点', rightX + 6, cy - 12, { color: '#607D8B', fs: 7.6, weight: 800, align: 'left' })
    txt(ctx, '远日点', leftX - 6, cy - 12, { color: '#607D8B', fs: 7.6, weight: 800, align: 'right' })
    if (parts.planet) {
      // r₁（行星→太阳 F₁）、r₂（行星→空焦点 F₂）：先画线，行星后画盖住线头
      ctx.save()
      ctx.lineCap = 'round'
      ctx.strokeStyle = '#E65100'; ctx.lineWidth = 2.1
      ctx.beginPath(); ctx.moveTo(sunX, sunY); ctx.lineTo(pl.x, pl.y); ctx.stroke()
      ctx.strokeStyle = '#00838F'
      ctx.beginPath(); ctx.moveTo(fx2, cy); ctx.lineTo(pl.x, pl.y); ctx.stroke()
      ctx.restore()
    }
    // 空焦点 F₂（e = 0 时与太阳重合，被太阳盖住 → 两焦点重合 = 圆）
    ctx.save()
    ctx.beginPath(); ctx.arc(fx2, cy, 5.2, 0, Math.PI * 2)
    ctx.fillStyle = '#FFFFFF'; ctx.fill()
    ctx.strokeStyle = '#00838F'; ctx.lineWidth = 1.8; ctx.setLineDash([3, 2.2]); ctx.stroke()
    ctx.restore()
  }
  if (parts.sun) drawSun(ctx, sunX, sunY, 13, { dark: false })
  if (parts.planet) drawKpPlanet(ctx, pl.x, pl.y, 8, KP_COL.planet, KP_COL.planetHi, { dark: false })
  if (parts.sun) txt(ctx, '太阳 F₁', sunX, cy - 24, { color: '#B26A00', fs: 8.2, weight: 900, align: 'center' })
  if (parts.aux) {
    txt(ctx, 'F₂（空焦点）', fx2, cy + 22, { color: '#006064', fs: 7.8, weight: 900, align: 'center' })
    if (parts.planet) {
      const m1x = (sunX + pl.x) / 2
      const m1y = (sunY + pl.y) / 2
      const m2x = (fx2 + pl.x) / 2
      const m2y = (cy + pl.y) / 2
      drawTag(ctx, 'r₁', m1x + 9, m1y - 8, C_ORANGE, { fs: 8.2 })
      drawTag(ctx, 'r₂', m2x - 9, m2y - 8, '#00838F', { fs: 8.2 })
    }
    if (live && st) {
      drawTag(ctx, `r₁ + r₂ = ${st.sum.toFixed(3)} AU = 2a（恒定）`, cx, G.stageTop + 14, C_GREEN, { fs: 9.0, bg: 'rgba(232,245,233,0.96)' })
    }
  }
}

function drawSecondScene(ctx, G, sim, { parts, pos, live = false, st = null }) {
  const pp = KP_PP_DEMO
  const a = sim.a
  const e = sim.e
  const n = sim.n
  const cx = G.cx
  const cy = G.cy
  const sunX = cx + pp * a * e
  const sunY = cy
  const pl = pos || kpScreen(sunX, sunY, pp, { x: a * (1 - e), y: 0 })
  if (live && st) {
    const dM = TWO_PI / n
    for (let k = 0; k < st.done; k += 1) {
      const col = KP_SECTORS[k % KP_SECTORS.length]
      drawSector(ctx, sunX, sunY, pp, a, e, k * dM, (k + 1) * dM, hexA(col, 0.36), { stroke: hexA(col, 0.95), dark: false })
    }
    if (st.done < n && st.u > 0 && st.u < 1) {
      const col = KP_SECTORS[st.done % KP_SECTORS.length]
      drawSector(ctx, sunX, sunY, pp, a, e, st.done * dM, st.M, hexA(col, 0.16), { stroke: hexA(col, 0.6), dark: false })
    }
  }
  if (parts.orbit) drawOrbit(ctx, sunX, sunY, pp, a, e, { dark: false, color: 'rgba(55,71,79,0.72)', lw: 1.7 })
  if (parts.ticker) {
    kpTickMarks(n).forEach((M, k) => {
      const p = kpScreen(sunX, sunY, pp, orbitPos(a, e, M))
      ctx.save()
      ctx.beginPath(); ctx.arc(p.x, p.y, 3.0, 0, Math.PI * 2)
      ctx.fillStyle = '#FFFFFF'; ctx.fill()
      ctx.strokeStyle = '#37474F'; ctx.lineWidth = 1.5; ctx.stroke()
      ctx.restore()
      txt(ctx, String(k + 1), p.x, p.y - 7.5, { color: '#37474F', fs: 6.8, weight: 900, align: 'center', font: MONO })
    })
  }
  if (parts.sun) drawSun(ctx, sunX, sunY, 13, { dark: false })
  if (parts.planet) drawKpPlanet(ctx, pl.x, pl.y, 8, KP_COL.planet, KP_COL.planetHi, { dark: false })
  if (parts.ticker) {
    txt(ctx, `等时点 1–${n}：相邻两点之间 Δt = T/${n}（时间间隔相等）`, G.x0 + 6, G.stageBot - 6, { color: '#546E7A', fs: 8.0, weight: 800 })
  }
}

function drawThirdScene(ctx, G, sim, { parts, pos, live = false, st = null }) {
  const pp3 = KP_PP_ONE / sim.a
  const a = sim.a
  const e = sim.e
  const sunX = G.cx
  const sunY = G.cy
  const pl = pos || kpScreen(sunX, sunY, pp3, { x: a * (1 - e), y: 0 })
  if (parts.orbit) drawOrbit(ctx, sunX, sunY, pp3, a, e, { dark: false, color: 'rgba(70,110,160,0.55)', lw: 1.6 })
  if (parts.sun) drawSun(ctx, sunX, sunY, 12, { dark: false })
  if (parts.planet) {
    drawKpPlanet(ctx, pl.x, pl.y, 7.5, sim.planet.color, sim.planet.lite, { dark: false, ring: sim.pid === 'saturn' ? '#C9B274' : null })
    txt(ctx, sim.planet.name, pl.x, pl.y + 17, { color: '#263238', fs: 8.2, weight: 900, align: 'center' })
  }
  if (parts.clock) {
    const bx = G.x0 + 6
    const by = G.stageBot - 40
    const bw = 146
    const bh = 32
    rr(ctx, bx, by, bw, bh, 9)
    ctx.fillStyle = 'rgba(255,255,255,0.96)'; ctx.fill()
    ctx.strokeStyle = '#CFD8DC'; ctx.lineWidth = 1; ctx.stroke()
    const u = st ? st.u : 0
    const tY = st ? st.tYears : 0
    txt(ctx, `⏱ t = ${tY.toFixed(3)} 年`, bx + 8, by + 12, { color: C_ORANGE, fs: 8.8, weight: 900, font: MONO })
    txt(ctx, `T = ${sim.T.toFixed(3)} 年`, bx + bw - 8, by + 12, { color: '#546E7A', fs: 7.8, weight: 800, align: 'right', font: MONO })
    rr(ctx, bx + 8, by + 19, bw - 16, 6, 3)
    ctx.fillStyle = '#ECEFF1'; ctx.fill()
    if (u > 0) {
      rr(ctx, bx + 8, by + 19, Math.max(3, (bw - 16) * u), 6, 3)
      ctx.fillStyle = live && u >= 1 ? '#43A047' : '#FB8C00'; ctx.fill()
    }
  }
  if (parts.orbit) txt(ctx, `单颗放大：1 AU = ${pp3.toFixed(0)} px`, G.stageRight - 2, G.stageTop + 3, { color: '#78909C', fs: 7.6, weight: 700, align: 'right' })
}

/* ================================================================== */
/* 右侧读数栏（画布内）                                                */
/* ================================================================== */
function drawBuildPanel(ctx, L, G, S) {
  const sc = SCHEME_MAP[S.scheme]
  const inst = S.installed[S.scheme]
  const n = sc.order.filter((k) => inst[k]).length
  const next = sc.order.find((k) => !inst[k])
  const px = G.panelX
  const pw = G.panelW
  const y0 = L.top + 16
  rr(ctx, px, y0, pw, 124, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, `🧰 装配模型（${n}/${sc.order.length}）`, px + 14, y0 + 19, { color: '#263238', fs: 12.4, weight: 900 })
  txt(ctx, sc.btn, px + pw - 12, y0 + 19, { color: sc.col, fs: 8.8, weight: 900, align: 'right' })
  if (next) {
    txt(ctx, `下一件：${sc.parts[next]}`, px + 14, y0 + 42, { color: C_ORANGE, fs: 9.6, weight: 900 })
    const lines = wrapLines(ctx, sc.tips[next], pw - 28, `700 9.2px ${FONT}`, 4)
    lines.forEach((ln, i) => txt(ctx, ln, px + 14, y0 + 60 + i * 14.5, { color: '#546E7A', fs: 9.2, weight: 700 }))
  } else {
    txt(ctx, '4 件齐了 ✓', px + 14, y0 + 46, { color: C_GREEN, fs: 12, weight: 900 })
    const lines = wrapLines(ctx, `${sc.short}模型搭好了：点下方「▶ 演示」开始测量。`, pw - 28, `700 9.2px ${FONT}`, 3)
    lines.forEach((ln, i) => txt(ctx, ln, px + 14, y0 + 66 + i * 14.5, { color: '#546E7A', fs: 9.2, weight: 700 }))
  }
}

function drawEllipseCard(ctx, px, y, pw, sim) {
  const h = 78
  rr(ctx, px, y, pw, h, 10)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1; ctx.stroke()
  txt(ctx, '📐 椭圆几何量（a = 1.00 AU）', px + 12, y + 14, { color: '#263238', fs: 9.6, weight: 900 })
  const colW = (pw - 24) / 2
  const rows = [
    [`半短轴 b = ${sim.b.toFixed(3)} AU`, `半焦距 c = ${sim.c.toFixed(3)} AU`],
    [`近日点 r近 = ${sim.rPeri.toFixed(2)} AU`, `远日点 r远 = ${sim.rAph.toFixed(2)} AU`],
  ]
  rows.forEach((r, i) => {
    txt(ctx, r[0], px + 12, y + 35 + i * 15, { color: '#37474F', fs: 8.4, weight: 800, font: MONO })
    txt(ctx, r[1], px + 12 + colW, y + 35 + i * 15, { color: '#37474F', fs: 8.4, weight: 800, font: MONO })
  })
  txt(ctx, 'b = a√(1−e²)　c = ae　b² + c² = a²', px + 12, y + 70, { color: '#78909C', fs: 7.8, weight: 700 })
  return y + h
}

function drawSectorBars(ctx, px, y, pw, sim, st) {
  const h = 100
  rr(ctx, px, y, pw, h, 10)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1; ctx.stroke()
  txt(ctx, '📊 等时扇区面积（AU²）', px + 12, y + 14, { color: '#263238', fs: 9.6, weight: 900 })
  txt(ctx, `理论 πab/${sim.n} = ${sim.dAExact.toFixed(3)}`, px + pw - 10, y + 14, { color: C_ORANGE, fs: 7.6, weight: 900, align: 'right', font: MONO })
  const n = sim.n
  const left = px + 28
  const right = px + pw - 10
  const baseY = y + h - 18
  const plotH = 56
  const yMax = sim.dAExact * 1.28
  const slotW = (right - left) / n
  ctx.save()
  ctx.strokeStyle = '#B0BEC5'; ctx.lineWidth = 1
  ctx.beginPath(); ctx.moveTo(left, baseY); ctx.lineTo(right, baseY); ctx.stroke()
  ctx.restore()
  const yExact = baseY - (sim.dAExact / yMax) * plotH
  ctx.save()
  ctx.strokeStyle = C_ORANGE; ctx.lineWidth = 1; ctx.setLineDash([4, 3])
  ctx.beginPath(); ctx.moveTo(left, yExact); ctx.lineTo(right, yExact); ctx.stroke()
  ctx.restore()
  txt(ctx, sim.dAExact.toFixed(3), left - 4, yExact + 2.6, { color: C_ORANGE, fs: 6.8, weight: 800, align: 'right', font: MONO })
  txt(ctx, '0', left - 4, baseY + 2.4, { color: '#90A4AE', fs: 6.8, weight: 800, align: 'right', font: MONO })
  for (let k = 0; k < n; k += 1) {
    const cx = left + slotW * (k + 0.5)
    const bw = Math.min(20, slotW * 0.64)
    if (k < st.done) {
      const v = sim.areas[k]
      const bh = Math.max(2, (v / yMax) * plotH)
      rr(ctx, cx - bw / 2, baseY - bh, bw, bh, 3)
      ctx.fillStyle = hexA(KP_SECTORS[k % KP_SECTORS.length], 0.9); ctx.fill()
      txt(ctx, v.toFixed(3), cx, baseY - bh + 9, { color: '#263238', fs: 6.0, weight: 800, align: 'center', font: MONO })
    } else {
      rr(ctx, cx - bw / 2, baseY - 3, bw, 3, 1.5)
      ctx.fillStyle = '#E0E7EE'; ctx.fill()
    }
    txt(ctx, String(k + 1), cx, baseY + 10, { color: '#78909C', fs: 7.0, weight: 800, align: 'center', font: MONO })
  }
  return y + h
}

function drawKeplerGraphCard(ctx, px, y, pw, S, run) {
  const st = keplerStats(S.records)
  const fin = !!S.run && S.sub !== 'idle' && S.simT >= S.run.dur - 1e-9
  const list = st.thirdRecs.map((r) => ({ x: r.a3, y: r.t2, color: '#E65100', label: r.name, pid: r.pid }))
  if (fin && !list.some((p) => p.pid === run.pid)) list.push({ x: run.a3, y: run.t2, color: '#2E7D32', label: run.planet.name, pid: run.pid })
  let maxV = 0.04
  list.forEach((p) => { maxV = Math.max(maxV, p.x, p.y) })
  const axis = niceAxis(maxV)
  const ticks = [0.25, 0.5, 0.75].map((f) => ({ v: axis * f, t: fmtTick(axis * f) }))
  const pts = list.map((p) => {
    const u = p.x / axis
    return {
      x: p.x, y: p.y, color: p.color,
      label: u >= 0.035 ? p.label : '',
      labelDx: u > 0.82 ? -5 : 5, labelDy: -5, labelAlign: u > 0.82 ? 'right' : 'left',
    }
  })
  drawKpGraph(ctx, px, y, pw, 106, {
    title: '📈 a³–T² 图（单位 AU³ · 年²）', sub: list.length ? `${list.length} 颗` : '待测',
    xLabel: 'a³', yLabel: 'T²', pts, xMax: axis, yMax: axis, xTicks: ticks, yTicks: ticks,
  })
  return y + 106
}

function drawStepsMini(ctx, px, y, pw, activeIdx) {
  const steps = [
    '① 选方案 → 按顺序装 4 件（或点橙色按钮一件一件装）',
    '② 调参数（e / 行星）→ 点「▶ 演示」（可暂停 / 回起点）',
    '③ 读数完成 → 点「📌 记录数据」（同参数只记 1 次）',
    '④ 三方案都达标 → 点「✓ 得出结论」',
  ]
  const lh = 13.2
  const h = 16 + steps.length * lh + 5
  rr(ctx, px, y, pw, h, 11)
  ctx.fillStyle = 'rgba(255,248,231,0.96)'; ctx.fill()
  ctx.strokeStyle = '#FFE0A3'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, '🧭 操作顺序', px + 12, y + 13.5, { color: '#8A5A00', fs: 9.4, weight: 900 })
  ctx.save(); ctx.font = `800 7.8px ${FONT}`
  steps.forEach((ln, i) => {
    const maxW = pw - 22
    let t = ln
    if (ctx.measureText(t).width > maxW) {
      // 先截断再补省略号（避免把末尾省略号反复切掉再补上造成死循环）
      let cut = t.length
      while (cut > 1 && ctx.measureText(`${t.slice(0, cut)}…`).width > maxW) cut -= 1
      t = `${t.slice(0, cut)}…`
    }
    const on = i === activeIdx
    txt(ctx, t, px + 12, y + 16 + (i + 1) * lh - 1.5, { color: on ? C_ORANGE : '#A1887F', fs: 8.0, weight: on ? 900 : 700 })
  })
  ctx.restore()
  return h
}

function drawRecordsMini(ctx, px, y, pw, records) {
  const st = keplerStats(records)
  const rowH = 20
  const h = 19 + 3 * rowH + 4
  rr(ctx, px, y, pw, h, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, '📋 记录表（三大定律各需达标）', px + 12, y + 12.5, { color: '#263238', fs: 9.6, weight: 900 })
  txt(ctx, `共 ${records.length} 组`, px + pw - 10, y + 12.5, { color: '#78909C', fs: 8.2, weight: 800, align: 'right' })
  const slots = [
    { on: st.firstOk, col: C_ORANGE, name: `① 轨道定律：换 2 个 e（${Math.min(st.firstE.length, 2)}/2）`, val: st.firstOk ? '✓ r₁+r₂=2a' : '待测' },
    { on: st.secondOk, col: C_BLUE, name: `② 面积定律：换 2 个 e（${Math.min(st.secondE.length, 2)}/2）`, val: st.secondOk ? '✓ 8 块等面积' : '待测' },
    { on: st.thirdOk, col: C_GREEN, name: `③ 周期定律：测 3 颗行星（${Math.min(st.thirdIds.length, 3)}/3）`, val: st.thirdOk ? '✓ a³/T²=1' : '待测' },
  ]
  slots.forEach((sl, i) => {
    const ry = y + 21 + i * rowH
    rr(ctx, px + 7, ry, pw - 14, rowH - 3, 6)
    ctx.fillStyle = sl.on ? 'rgba(232,245,233,0.92)' : '#F4F6F8'; ctx.fill()
    ctx.strokeStyle = sl.on ? '#C8E6C9' : '#E0E7EE'; ctx.lineWidth = 0.9; ctx.stroke()
    ctx.beginPath(); ctx.arc(px + 15, ry + (rowH - 3) / 2, 2.6, 0, Math.PI * 2); ctx.fillStyle = sl.col; ctx.fill()
    txt(ctx, sl.name, px + 21, ry + (rowH - 3) / 2, { color: sl.on ? '#1B5E20' : '#546E7A', fs: 7.9, weight: 900 })
    txt(ctx, sl.val, px + pw - 12, ry + (rowH - 3) / 2, { color: sl.on ? '#1B5E20' : '#90A4AE', fs: 7.6, weight: 800, align: 'right', font: MONO })
  })
  return h
}

function drawScene(ctx, L, S, clock) {
  const G = kpGeom(L, { panelW: S.compact ? 238 : KP_PANEL_W })
  drawKpLightSpace(ctx, L)
  const sc = SCHEME_MAP[S.scheme]
  const sim = getPreview(S)
  const inst = S.installed[S.scheme]
  const ppOf = (s) => (s.scheme === 'third' ? KP_PP_ONE / sim.a : KP_PP_DEMO)

  if (S.phase === 'build') {
    if (S.scheme === 'first') drawFirstScene(ctx, G, sim, { parts: inst })
    else if (S.scheme === 'second') drawSecondScene(ctx, G, sim, { parts: inst })
    else drawThirdScene(ctx, G, sim, { parts: inst })
    const next = sc.order.find((k) => !inst[k])
    if (next) {
      const box = kpGhostBox(G, S.scheme, next, { pp: ppOf(S), a: sim.a, e: sim.e })
      drawKpGhostBox(ctx, box, `点这里安装：${sc.shortPart[next]}`, clock)
    }
    drawBuildPanel(ctx, L, G, S)
    const nInst = sc.order.filter((k) => inst[k]).length
    const ySteps = L.top + 16 + 124 + 8
    const hs = drawStepsMini(ctx, G.panelX, ySteps, G.panelW, nInst >= sc.order.length ? 1 : 0)
    drawRecordsMini(ctx, G.panelX, ySteps + hs + 6, G.panelW, S.records)
    drawEStatus(ctx, L, S.msg, S.tone)
    return
  }

  const run = S.run || sim
  const t = S.run ? S.simT : 0
  const all = { orbit: true, sun: true, planet: true, aux: true, ticker: true, clock: true }
  let st = null
  let pos = null
  if (run.scheme === 'first') {
    st = stateFirst(run, t)
    pos = kpScreen(G.cx + KP_PP_DEMO * run.a * run.e, G.cy, KP_PP_DEMO, st)
    drawFirstScene(ctx, G, run, { parts: all, pos, live: true, st })
  } else if (run.scheme === 'second') {
    st = stateSecond(run, t)
    pos = kpScreen(G.cx + KP_PP_DEMO * run.a * run.e, G.cy, KP_PP_DEMO, st)
    drawSecondScene(ctx, G, run, { parts: all, pos, live: true, st })
  } else {
    st = stateThird(run, t)
    pos = kpScreen(G.cx, G.cy, KP_PP_ONE / run.a, st)
    drawThirdScene(ctx, G, run, { parts: all, pos, live: true, st })
  }

  /* ----- 左上 / 右上：时间 + 参数药丸 ----- */
  const pillY = S.compact ? L.top + 14 : L.top + 48
  const tStr = run.scheme === 'third' ? `t = ${st.tYears.toFixed(3)} 年` : `t = ${t.toFixed(2)} s`
  const pStr = run.scheme === 'first'
    ? `e = ${run.e.toFixed(2)} · a = ${run.a.toFixed(2)} AU`
    : run.scheme === 'second'
      ? `e = ${run.e.toFixed(2)} · ${run.n} 等分 · T = ${run.T.toFixed(2)} 年`
      : `${run.planet.name} · a = ${run.a.toFixed(3)} AU · e = ${run.e.toFixed(3)}`
  drawPills(ctx, L, G, S.compact, pillY, tStr, pStr)

  /* ----- 右侧读数栏 ----- */
  const px = G.panelX
  const pw = G.panelW
  const yHead = L.top + 16
  rr(ctx, px, yHead, pw, 42, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, `🪐 ${sc.title}`, px + 12, yHead + 14, { color: '#263238', fs: 10.8, weight: 900 })
  txt(ctx, sc.formula, px + pw - 10, yHead + 14, { color: sc.col, fs: 9.2, weight: 900, align: 'right', font: MONO })
  const headSub = run.scheme === 'first'
    ? `a = ${run.a.toFixed(2)} AU · e = ${run.e.toFixed(2)}（教学放大）`
    : run.scheme === 'second'
      ? `a = ${run.a.toFixed(2)} AU · e = ${run.e.toFixed(2)} · T 分 ${run.n} 等分`
      : `${run.planet.name} · a = ${run.a.toFixed(3)} AU · e = ${run.e.toFixed(3)}`
  txt(ctx, headSub, px + 12, yHead + 30, { color: '#78909C', fs: 8.0, weight: 700, font: MONO })

  let y = yHead + 50
  y = drawECards(ctx, px, y, pw, readCards(S, t)) + 7
  if (run.scheme === 'first') y = drawEllipseCard(ctx, px, y, pw, run) + 7
  else if (run.scheme === 'second') y = drawSectorBars(ctx, px, y, pw, run, st) + 7
  else y = drawKeplerGraphCard(ctx, px, y, pw, S, run) + 7

  const activeStep = S.concluded ? 3 : S.sub === 'stopped' ? 2 : 1
  y += drawStepsMini(ctx, px, y, pw, activeStep) + 6
  drawRecordsMini(ctx, px, y, pw, S.records)

  drawEStatus(ctx, L, S.msg, S.tone)
  txt(ctx, '人教版必修二 7.1《行星的运动》· 行星 a、e、T 取 NASA Planetary Fact Sheet · 演示为模型时间倍速', L.right - 14, L.bottom - 44, { color: '#78909C', fs: 7.4, weight: 700, align: 'right' })
}

/** 小封装：调用 rig 的 ghost 框 + 标签 */
function drawKpGhostBox(ctx, box, label, clock) {
  drawKpGhost(ctx, box, label, clock)
}

/* ================================================================== */
/* React 组件                                                          */
/* ================================================================== */
function SegRow({ act, name, label, value, disp, options, onPick, disabled, compact, basis }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div style={styles.ctlHead}>
        <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.2 } : null) }}>{label}</span>
        <b style={{ ...styles.ctlVal, color: C_PURPLE, ...(compact ? { fontSize: 8.8 } : null) }}>{disp}</b>
      </div>
      <div style={styles.btnRow}>
        {options.map((o) => {
          const on = o.v === value
          return (
            <button
              key={String(o.v)} type="button" data-act={act} data-val={name} data-v={o.v}
              className={`res-sample${on ? ' is-on' : ''}`}
              style={{ ...styles.surfBtn, flex: `1 1 ${basis || '40%'}`, ...(on ? styles.surfOn : null), ...(compact ? { fontSize: 8.6, padding: '4px 1px' } : { fontSize: 9.8, padding: '5px 2px' }) }}
              disabled={disabled}
              onClick={() => onPick(o.v)}
            >
              {on ? '✓ ' : ''}{o.t}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export default function NbKeplerLab() {
  const S_ = useRef(null)
  if (!S_.current) S_.current = initState()
  const [, setTick] = useState(0)
  const bump = () => setTick((n) => (n + 1) % 100000)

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

  const canvasRef = useRef(null)
  const animRef = useRef(0)
  const lastKey = useRef('')

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')

    const loop = (now) => {
      const S = S_.current
      const clock = now / 1000
      S.clock = clock
      S.compact = compact
      if (S.phase === 'run' && S.sub === 'moving' && S.run) {
        const run = S.run
        const el = Math.max(0, clock - S.t0)
        if (el >= run.dur) {
          S.simT = run.dur
          S.sub = 'stopped'
          S.tone = 'ok'
          S.msg = doneMsg(S)
          dingSound()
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
        const layout = keplerLayout(w, h)
        const sc = layout.k * dpr
        ctx.save()
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        ctx.setTransform(sc, 0, 0, sc, canvas.width / 2, canvas.height / 2)
        try {
          drawScene(ctx, layout, S, clock)
        } catch (err) {
          ctx.fillStyle = '#B71C1C'
          ctx.font = '12px sans-serif'
          ctx.fillText(String(err && err.message ? err.message : err), -320, -200)
        }
        ctx.restore()
      }
      const instN = SCHEME_MAP[S.scheme].order.filter((k) => S.installed[S.scheme][k]).length
      const bucket = S.sub === 'moving' ? Math.floor(S.simT * 8) : 0
      const key = `${S.phase}|${S.scheme}|${instN}|${S.e1}|${S.e2}|${S.pid}|${S.sub}|${bucket}|${S.records.length}|${S.concluded ? 1 : 0}|${S.msg}`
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

  /* ---------------- 交互 ---------------- */
  function resetRun(s) {
    s.run = null
    s.simT = 0
    s.t0 = s.clock
    s.sub = 'idle'
    s.concluded = false
  }

  function switchScheme(id) {
    const s = S_.current
    if (s.phase === 'run' && s.sub === 'moving') {
      s.tone = 'warn'; s.msg = '正在演示：等这一趟结束（或先「⏸ 暂停」→「↺ 回起点」）再换方案。'
      tickSound(); bump(); return
    }
    if (s.scheme === id) return
    s.scheme = id
    resetRun(s)
    const sc = SCHEME_MAP[id]
    const all = sc.order.every((k) => s.installed[id][k])
    s.phase = all ? 'run' : 'build'
    s.tone = 'info'
    s.msg = all
      ? `已切到「${sc.btn}」：4 件都已装好。${describe(s).msg}`
      : `已切到「${sc.btn}」：按顺序点装 4 件（${sc.order.map((k) => sc.shortPart[k]).join(' → ')}）。`
    tickSound(); bump()
  }

  function installPart(k) {
    const s = S_.current
    if (s.phase !== 'build') return
    const sc = SCHEME_MAP[s.scheme]
    const inst = s.installed[s.scheme]
    const nextPart = sc.order.find((x) => !inst[x])
    if (k !== nextPart) {
      s.tone = 'warn'
      s.msg = `「${sc.parts[k]}」先等等：要先装「${sc.parts[nextPart]}」（第 ${sc.order.indexOf(nextPart) + 1} 个）。`
      tickSound(); bump(); return
    }
    inst[k] = true
    s.tone = 'info'
    s.msg = `已装好「${sc.parts[k]}」。`
    tickSound()
    if (sc.order.every((x) => inst[x])) {
      s.phase = 'run'
      s.sub = 'idle'
      s.run = null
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
      tickSound(); bump(); return
    }
    const key = name === 'e' ? (s.scheme === 'first' ? 'e1' : 'e2') : 'pid'
    if (s[key] === v) {
      if (s.phase === 'run') {
        resetRun(s)
        const d = describe(s)
        s.tone = d.tone; s.msg = d.msg; bump()
      }
      return
    }
    s[key] = v
    const sim = getPreview(s)
    const label = name === 'e'
      ? `e 改为 ${sim.e.toFixed(2)}（近日点 ${sim.rPeri.toFixed(2)} AU、远日点 ${sim.rAph.toFixed(2)} AU）。`
      : `换成${sim.planet.name}（a = ${sim.a.toFixed(3)} AU、T = ${sim.T.toFixed(3)} 年）。`
    if (s.phase === 'run') {
      resetRun(s)
      const d = describe(s)
      s.tone = d.tone
      s.msg = `${label}　${d.msg}`
    } else {
      s.tone = 'info'
      s.msg = label
    }
    tickSound(); bump()
  }

  function onDrive() {
    const s = S_.current
    if (s.phase !== 'run') return
    unlockAudio()
    if (s.sub === 'moving') {
      s.sub = 'paused'
      s.tone = 'warn'
      s.msg = '已暂停：点「▶ 继续」接着演示；或点「↺ 回起点」重新设置参数。'
      tickSound(); bump(); return
    }
    if (s.sub === 'paused') {
      s.t0 = s.clock - s.simT
      s.sub = 'moving'
      s.tone = 'info'
      s.msg = '继续演示…'
      beep(880, 0.05, 0.05, 'triangle'); bump(); return
    }
    const run = buildSim(s)
    s.run = run
    s.simT = 0
    s.t0 = s.clock
    s.sub = 'moving'
    s.concluded = false
    s.tone = 'info'
    s.msg = `演示中：${SCHEME_MAP[s.scheme].drive(run)}`
    beep(880, 0.05, 0.05, 'triangle'); bump()
  }

  function onRewind() {
    const s = S_.current
    if (s.phase !== 'run') return
    resetRun(s)
    const d = describe(s)
    s.tone = 'info'
    s.msg = `已回到起点（t = 0）。${d.msg}`
    tickSound(); bump()
  }

  function onRecord() {
    const s = S_.current
    if (s.phase !== 'run' || s.sub !== 'stopped' || !s.run) return
    const run = s.run
    let rec = null
    if (run.scheme === 'first') rec = makeFirstRecord(run)
    else if (run.scheme === 'second') rec = makeSecondRecord(run)
    else rec = makeThirdRecord(run.pid)
    const res = addKeplerRecord(s.records, rec)
    if (!res.ok) {
      s.tone = 'warn'; s.msg = res.reason
      tickSound(); bump(); return
    }
    s.records = res.records
    const n = s.records.length
    const r = res.rec
    s.tone = 'ok'
    if (r.scheme === 'first') s.msg = `已记录第 ${n} 组（① 轨道定律）：e = ${r.e.toFixed(2)} → a = ${r.a.toFixed(2)} AU、b = ${r.b.toFixed(3)} AU、r₁ + r₂ = ${r.sum.toFixed(3)} AU ✓。`
    else if (r.scheme === 'second') s.msg = `已记录第 ${n} 组（② 面积定律）：e = ${r.e.toFixed(2)} → ${r.n} 块面积均值 ${r.mean.toFixed(3)} AU²、极差 ${spTxt(r.spread)}、dA/dt = ${r.dAdt.toFixed(3)} AU²/年 ✓。`
    else s.msg = `已记录第 ${n} 组（③ 周期定律）：${r.name} → a = ${r.a.toFixed(3)} AU、T = ${r.T.toFixed(3)} 年、a³/T² = ${r.k.toFixed(3)} ✓。`
    dingSound(); bump()
  }

  function onConclude() {
    const s = S_.current
    if (s.phase !== 'run') return
    unlockAudio()
    const c = concludeKepler(s.records)
    if (c.done) {
      s.concluded = true
      s.tone = 'ok'
      s.msg = c.msg.startsWith('✓') ? c.msg : `✓ ${c.msg}`
      dingSound()
    } else {
      s.tone = 'warn'
      s.msg = c.msg
      tickSound()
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
  const tShown = s.run ? s.simT : 0
  const simPv = getPreview(s)
  const cards = readCards(s, tShown)
  const concl = concludeKepler(s.records)
  const stat = keplerStats(s.records)
  const readyConclude = stat.done
  const already = !!s.run && stopped && s.records.some((r) => r.key === runKey(s.run))
  const recDisabled = !stopped
  const schemeDone = { first: stat.firstOk, second: stat.secondOk, third: stat.thirdOk }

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
        text: `${concl.msg}。三条合起来：轨道定律（r₁ + r₂ = 2a）+ 面积定律（等时扫过等面积，近日点快、远日点慢）+ 周期定律（a³/T² = k，k 只跟中心天体有关）→ 开普勒三大定律。`,
      }
    }
    return {
      tone: 'part',
      head: '还不能下结论：',
      text: `${concl.msg.replace(/^还不能下结论：/, '')}。需：① 轨道定律 2 个不同 e + ② 面积定律 2 个不同 e + ③ 周期定律 3 颗不同行星，各演示满 1 圈后点「📌 记录数据」。当前共 ${s.records.length} 组。`,
    }
  })()

  const tipText = '口径：人教版必修二 7.1《行星的运动》。轨道按椭圆几何 a、b、c 绘制（b = a√(1−e²)、c = ae、r近 = a(1−e)、r远 = a(1+e)），太阳在焦点 F₁，r₁ + r₂ = 2a 恒成立；面积定律：行星与太阳连线在相等时间扫过相等面积，dA/dt = πab/T 恒定，近日点与远日点 v近·r近 = v远·r远；周期定律：a³/T² = k，绕太阳 k ≈ 1.000 AU³/年²。教学椭圆 a = 1.00 AU，e 可调 0 / 0.30 / 0.60 / 0.85（真实行星 e ≤ 0.206，已放大便于观察）；六颗行星 a、e、T 取 NASA Planetary Fact Sheet。演示为模型时间倍速（1 圈 3.2–6.0 s），所有读数按真实轨道几何与周期计算。'

  return (
    <div className="res" style={{ ...styles.wrap, ...(compact && portrait ? styles.wrapStack : null) }}>
      <div className="res-canvas" style={{ ...styles.pane, ...(compact && portrait ? styles.paneStack : null) }}>
        <div style={styles.canvasWrap}>
          <canvas ref={canvasRef} style={styles.canvas} />
        </div>
      </div>

      <aside className="res-bench" style={{ ...styles.bench, ...(compact ? (portrait ? styles.benchStack : styles.benchCompact) : null) }}>
        <div style={styles.benchHead}>
          <span style={{ ...styles.benchTitle, ...(compact ? { fontSize: 11.4 } : null) }}>{compact ? '🚀 开普勒三大定律' : '🧰 行星运动 · 实验台'}</span>
          <span style={styles.benchSub}>{s.phase === 'build' ? '自己动手 · 装配 4 件' : '人教必修二 7.1'}</span>
        </div>

        <div style={styles.schemeRow} data-role="schemes">
          {SCHEMES.map((x) => {
            const on = x.id === s.scheme
            return (
              <button
                key={x.id} type="button" data-act="scheme" data-v={x.id}
                className={`res-sample${on ? ' is-on' : ''}`}
                style={{ ...styles.schemeBtn, ...(on ? { ...styles.schemeOn, borderColor: x.col, background: x.bg, color: x.col } : null), ...(compact ? { fontSize: 8.6, padding: '4px 1px' } : null) }}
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
                    <PartThumb kind={k} small={compact} />
                    <span style={styles.palName}>{sc.shortPart[k]}{on ? ' ✓' : ''}</span>
                    {isNext && <em style={styles.palBadge}>点我</em>}
                  </button>
                )
              })}
            </div>
            <button
              type="button" className="res-primary res-start" data-act="build"
              style={{ ...styles.startBtn, ...(compact ? { padding: '6px 4px', fontSize: 11 } : null) }}
              onClick={installNext}
            >
              ▶ 装 下一件：{nextPart ? sc.shortPart[nextPart] : '（已装齐）'}
            </button>
          </>
        )}

        <div style={{ ...styles.statusBox, ...(compact ? { padding: '5px 7px', fontSize: 9.5, lineHeight: 1.5, gap: 1 } : null) }} data-role="status">
          <b style={{ color: stepTone, fontSize: compact ? 10.5 : 11 }}>{statusHeading}</b>
          <span style={{ color: '#546E7A', lineHeight: 1.55 }}>{s.msg}</span>
        </div>

        {s.phase === 'run' && (
          <>
            {/* 参数 */}
            <div style={styles.ctlBox}>
              {s.scheme === 'first' && (
                <SegRow act="opt" name="e" label="📐 偏心率 e（a = 1.00 AU 不变）" value={s.e1} disp={`e = ${s.e1.toFixed(2)}`} compact={compact} disabled={moving}
                  options={E1_LEVELS.map((v) => ({ v, t: `e ${v.toFixed(2)}` }))} onPick={(v) => setOpt('e', v)} />
              )}
              {s.scheme === 'second' && (
                <SegRow act="opt" name="e" label="📐 偏心率 e（a = 1.00 AU · 8 等分）" value={s.e2} disp={`e = ${s.e2.toFixed(2)}`} compact={compact} disabled={moving}
                  options={E2_LEVELS.map((v) => ({ v, t: `e ${v.toFixed(2)}` }))} onPick={(v) => setOpt('e', v)} />
              )}
              {s.scheme === 'third' && (
                <SegRow act="opt" name="pid" label="🪐 选一颗行星（真实 a、e、T）" value={s.pid} disp={`${simPv.planet.name} · T = ${simPv.T.toFixed(3)} 年`} compact={compact} disabled={moving} basis="27%"
                  options={PLANETS.map((p) => ({ v: p.id, t: p.name }))} onPick={(v) => setOpt('pid', v)} />
              )}
            </div>

            {/* 播放控制 */}
            <div style={styles.btnRow}>
              <button
                type="button" className="res-primary res-start res-drive" data-act="drive"
                style={{ ...styles.startBtn, flex: '2 1 60%', ...(compact ? { padding: '6px 4px', fontSize: 11 } : { padding: '8px 6px', fontSize: 12.4 }) }}
                onClick={onDrive}
              >
                {moving ? '⏸ 暂停' : paused ? '▶ 继续' : stopped ? '▶ 再演示' : '▶ 演示'}
              </button>
              <button
                type="button" className="res-primary res-start" data-act="rewind"
                style={{ ...styles.actBtn, flex: '1 1 30%', width: 'auto', ...(compact ? { padding: '6px 2px', fontSize: 10 } : { padding: '8px 4px', fontSize: 11 }) }}
                onClick={onRewind}
              >
                ↺ 回起点
              </button>
            </div>

            <button
              type="button" className="res-primary res-start" data-act="record" disabled={recDisabled}
              style={{ ...styles.actBtn, ...(recDisabled ? styles.actBtnDim : (already ? { borderColor: '#00897B', background: '#E0F2F1', color: '#00695C' } : { borderColor: '#2E7D32', background: '#E8F5E9', color: '#1B5E20' })), ...(compact ? { padding: '5px 4px', fontSize: 10.4 } : null) }}
              onClick={onRecord}
            >
              {already ? '✓ 这组已记录（换参数再测）' : '📌 记录数据'}
            </button>

            <div className="res-readrow" style={{ ...styles.readRow, ...(compact ? { gridTemplateColumns: '1fr 1fr', gap: 3 } : null) }}>
              {cards.map((c) => (
                <div key={c.k} data-read={c.k} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8 } : null) }}>
                  <span>{c.label}</span>
                  <b style={{ color: c.color, fontSize: compact ? 9.4 : 10.6, fontFamily: MONO }}>{c.value}</b>
                  <em style={{ fontStyle: 'normal', fontSize: compact ? 7.4 : 7.8, color: '#90A4AE' }}>{c.sub}</em>
                </div>
              ))}
            </div>

            {stat.total > 0 && (
              <div style={styles.records} data-role="records">
                <div style={styles.recTitle}>📋 记录表（{stat.total} 组 · ① {Math.min(stat.firstE.length, 2)}/2 · ② {Math.min(stat.secondE.length, 2)}/2 · ③ {Math.min(stat.thirdIds.length, 3)}/3）</div>
                {s.records.map((r, i) => (
                  <div key={r.key} style={styles.recRow}>
                    <b style={{ color: recColor(r.scheme) }}>{i + 1}. {recText(r)} ✓</b>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button" className="res-primary res-start res-drive" data-act="conclude"
              style={{ ...styles.actBtn, ...(readyConclude ? { borderColor: '#2E7D32', background: '#E8F5E9', color: '#1B5E20' } : null), ...(compact ? { padding: '5px 4px', fontSize: 10.4 } : null) }}
              onClick={onConclude}
            >
              ✓ 得出结论
            </button>

            <div
              style={{
                ...styles.conclusion,
                ...(conclusionView.tone === 'ok' ? styles.concOk : styles.concPart),
                ...(compact ? { fontSize: 9, padding: '4px 6px' } : null),
              }}
              data-role="conclusion"
              data-done={s.concluded && concl.done ? '1' : '0'}
            >
              <b style={{ color: conclusionView.tone === 'ok' ? C_GREEN : C_ORANGE }}>{conclusionView.head}</b>
              {conclusionView.text}
            </div>

            {!compact && (
              <div style={styles.tipBox}>
                💡 <b>口径</b>：{tipText}
              </div>
            )}
          </>
        )}

        <button type="button" className="res-reset" data-act="res-reset" style={styles.resetBtn} onClick={resetAll}>↺ 重置本台</button>
      </aside>
    </div>
  )
}

/* ================================================================== */
/* 样式（与 NbCircularMotionLab 同一套实验台外观）                      */
/* ================================================================== */
const styles = {
  wrap: { display: 'flex', width: '100%', height: '100%', minHeight: 0, background: '#F4F7FA' },
  wrapStack: { flexDirection: 'column', overflowY: 'auto' },
  pane: { flex: '1 1 auto', minWidth: 0, minHeight: 0, position: 'relative', background: '#EAF1F8', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  paneStack: { flex: '0 0 auto', height: 260 },
  canvasWrap: { position: 'relative', width: '100%', height: '100%' },
  canvas: { display: 'block', width: '100%', height: '100%', cursor: 'default', touchAction: 'manipulation' },
  bench: {
    width: 286, flex: '0 0 286px', minHeight: 0, background: '#fff', borderLeft: '1px solid #DDE5ED',
    boxShadow: '-6px 0 18px rgba(38,50,56,0.04)', display: 'flex', flexDirection: 'column',
    padding: '8px 10px 8px', boxSizing: 'border-box', gap: 6, overflowY: 'auto',
  },
  benchCompact: { width: 222, flex: '0 0 222px', padding: '6px 7px 36px', gap: 5 },
  benchStack: { width: '100%', flex: '1 1 auto', minHeight: 0, borderLeft: 'none', borderTop: '1px solid #DDE5ED', boxShadow: '0 -6px 18px rgba(38,50,56,0.06)' },
  benchHead: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap', rowGap: 1 },
  benchTitle: { fontSize: 13.5, fontWeight: 800, color: '#263238', whiteSpace: 'nowrap' },
  benchSub: { fontSize: 9.2, color: '#90A4AE', whiteSpace: 'nowrap', flexShrink: 0 },
  schemeRow: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 4, minWidth: 0 },
  schemeBtn: { border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 8, padding: '5px 2px', fontSize: 9.4, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap', minWidth: 0, overflow: 'hidden' },
  schemeOn: { borderWidth: 1.5, fontWeight: 900 },
  palGrid: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 5, minWidth: 0 },
  palCard: {
    display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 1, border: '1px solid #DDE5ED', background: '#FAFCFE',
    color: '#37474F', borderRadius: 8, padding: '4px 5px 4px', fontSize: 10.5, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit', lineHeight: 1.25, minWidth: 0, overflow: 'hidden',
  },
  palCardOn: {
    display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 1, border: '1px solid #A5D6A7', background: '#F1F8E9',
    color: '#2E7D32', borderRadius: 8, padding: '4px 5px 4px', fontSize: 10.5, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit', lineHeight: 1.25, minWidth: 0, overflow: 'hidden',
  },
  palCardSmall: {
    display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 0, border: '1px solid #DDE5ED', background: '#FAFCFE',
    color: '#37474F', borderRadius: 7, padding: '2px 3px 1px', fontSize: 8.8, lineHeight: 1.12, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit', minWidth: 0, overflow: 'hidden',
  },
  palCardOnSmall: {
    display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 0, border: '1px solid #A5D6A7', background: '#F1F8E9',
    color: '#2E7D32', borderRadius: 7, padding: '2px 3px 1px', fontSize: 8.8, lineHeight: 1.12, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit', minWidth: 0, overflow: 'hidden',
  },
  palCardNext: { border: '1px solid #FFB74D', background: '#FFF8EF', boxShadow: '0 0 0 2px rgba(255,152,0,0.16)' },
  palBadge: {
    position: 'absolute', right: -4, top: -8, background: '#FB8C00', color: '#fff', fontStyle: 'normal', fontSize: 9, fontWeight: 800,
    padding: '1px 6px', borderRadius: 8, whiteSpace: 'nowrap', boxShadow: '0 2px 6px rgba(0,0,0,0.18)',
  },
  palName: { textAlign: 'center', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
  startBtn: {
    width: '100%', border: '2px solid #E65100', background: 'linear-gradient(180deg, #FFB74D, #FB8C00)', color: '#fff', borderRadius: 10,
    padding: '10px 6px', fontSize: 13, fontWeight: 900, cursor: 'pointer', fontFamily: 'inherit',
    boxShadow: '0 4px 14px rgba(251,140,0,0.45)', flexShrink: 0, textShadow: '0 1px 2px rgba(120,50,0,0.35)',
  },
  statusBox: {
    background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '6px 8px', fontSize: 10.2,
    lineHeight: 1.55, display: 'flex', flexDirection: 'column', gap: 2,
  },
  ctlBox: { display: 'flex', flexDirection: 'column', gap: 4, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '5px 7px 5px' },
  ctlHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap', rowGap: 1 },
  ctlLabel: { fontSize: 10, fontWeight: 800, color: '#37474F', whiteSpace: 'normal', minWidth: 0, lineHeight: 1.35 },
  ctlVal: { fontSize: 10, fontWeight: 800, whiteSpace: 'nowrap', fontFamily: MONO },
  btnRow: { display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap', rowGap: 4 },
  actBtn: {
    width: '100%', borderWidth: 1.5, borderStyle: 'solid', borderColor: '#FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8,
    padding: '7px 4px', fontSize: 11.4, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', lineHeight: 1.3, flexShrink: 0,
  },
  surfBtn: {
    flex: '1 1 40%', border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 8, padding: '6px 4px', fontSize: 10.2,
    fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap', minWidth: 0,
  },
  surfOn: { border: '1.5px solid #6A1B9A', background: '#F3E5F5', color: '#6A1B9A', fontWeight: 800 },
  actBtnDim: { opacity: 0.55, cursor: 'default' },
  readRow: { display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 4 },
  readCard: { display: 'flex', flexDirection: 'column', gap: 1, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '4px 6px', fontSize: 8.2, color: '#78909C', minWidth: 0 },
  records: { display: 'flex', flexDirection: 'column', gap: 3, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '5px 7px', fontSize: 8.2, color: '#455A64', lineHeight: 1.5, fontFamily: MONO },
  recTitle: { fontWeight: 800, color: '#37474F', fontSize: 9.2, fontFamily: 'inherit' },
  recRow: { borderTop: '1px dashed #E0E7EE', paddingTop: 3, wordBreak: 'break-all' },
  tipBox: { fontSize: 9.2, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8, padding: '5px 8px', lineHeight: 1.55 },
  conclusion: { borderRadius: 8, padding: '6px 8px', fontSize: 10.2, lineHeight: 1.6, whiteSpace: 'pre-wrap' },
  concOk: { background: '#F1F8E9', border: '1px solid #A5D6A7', color: '#33691E' },
  concPart: { background: '#FFF8E1', border: '1px solid #FFE082', color: '#6A4A12' },
  resetBtn: { width: '100%', border: '1px solid #CFD8DC', background: '#fff', color: '#546E7A', borderRadius: 8, padding: '6px 6px', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0 },
}