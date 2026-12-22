import { useEffect, useRef, useState } from 'react'
import {
  TUBE_MODES, TUBE_SLOW, TUBE_HOLD, INCLINE_ANGLES, INCLINE_DEFAULT,
  MARK_DT,
  tubeFall, stateAtTube, fmtDelta, inclineRun, stateAtIncline,
  makeTubeRecord, makeInclineRecord, tubeRecordKey, inclineRecordKey,
  addGalileoRecord, galileoStats, concludeGalileo,
} from './galileoModel'
import {
  galileoLayout, galGeom, galGhostBox, drawGALLightRoom, drawGalileoTube, drawGalileoIncline, drawFallBars,
  GAL_ORDER, GAL_SCHEMES, GAL_PART_NAME, GAL_PART_SHORT, GAL_PPM_RAMP, GAUGE_MAX,
  rr, txt, MONO,
} from './galileoRig'
import { drawCMChart } from './circularMotionRig'
import { drawECards, drawEStatus } from './energyRig'
import { FONT } from './densityRig'

const C_RED = '#E0483E'
const C_METAL = '#D97B16'
const C_FEATHER = '#C49000'
const C_BLUE = '#2F7FE0'
const C_ORANGE = '#E65100'
const C_GREEN = '#2E7D32'
const C_PURPLE = '#6A1B9A'

const TICK_STOP = 0.25 // 斜面到谷后停留（s）

const INFO = {
  stand: '铁架底座：底座钢板 + 立柱 + 两个夹环，把牛顿管竖直夹稳在桌面上（管底离桌 6 mm 示意）',
  tube: '牛顿管（J2153 规格）：玻璃直管外径 48 mm × 管长 950 mm，上下金属帽；上端帽内是磁吸释放端（灯亮 = 吸住两物体）',
  pump: '抽气系统：下端帽侧面两通阀（蓝色手柄）→ 压力表（0–120 kPa，表盘放大）→ 软管 → 手摇抽气筒（蓝色筒身 + 黑色 T 形拉手）',
  load: '金属片（银色，左）与羽毛片（黄色，右）并排放在管内顶端，由磁吸端吸住；有效下落高度 h = 0.90 m',
  hinge: '铰链底座 + 角度盘（0°–90°，每 10° 一刻）：斜面板低端绕铰链转动，扇区显示当前倾角 θ',
  board: '带槽木板（长 1.20 m，缩尺示意）：上表面刻槽 + 侧边每 0.10 m 刻度，右端由升降支腿托住（高度 = L·sinθ）',
  ball: '青铜球（Ø40 mm）：从木板顶端静止释放，沿槽滚下（理想光滑斜面按滑动写 a = g sinθ）',
  ticker: '节拍器：每 0.10 s 一拍，每拍在球经过的位置落一个等时标记点（白点红边）',
}

const thumbStroke = '#546E7A'

/* ---------------- 器材小图标 ---------------- */
function PartThumb({ kind, small }) {
  const common = { width: '100%', height: small ? 24 : 30, viewBox: '0 0 64 44', preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': true }
  if (kind === 'stand') {
    return (
      <svg {...common}>
        <rect x="6" y="36" width="52" height="5" rx="2" fill="#455A64" />
        <rect x="29" y="8" width="3" height="28" fill="#78909C" />
        <path d="M20 16 a11 11 0 1 1 20 0" fill="none" stroke={thumbStroke} strokeWidth="2.6" />
        <path d="M20 31 a11 11 0 1 1 20 0" fill="none" stroke={thumbStroke} strokeWidth="2.6" />
      </svg>
    )
  }
  if (kind === 'tube') {
    return (
      <svg {...common}>
        <rect x="27" y="8" width="10" height="28" rx="4" fill="#B3E5FC" fillOpacity="0.7" stroke="#4FA3C7" strokeWidth="1.2" />
        <rect x="24" y="4" width="16" height="5" rx="1.6" fill="#455A64" />
        <rect x="24" y="35" width="16" height="5" rx="1.6" fill="#455A64" />
        <circle cx="32" cy="6.5" r="1.6" fill="#FF5252" />
      </svg>
    )
  }
  if (kind === 'pump') {
    return (
      <svg {...common}>
        <rect x="14" y="14" width="9" height="24" rx="4" fill="#4FC3F7" stroke="#0277BD" strokeWidth="1" />
        <rect x="9" y="6" width="19" height="4.4" rx="2.2" fill="#212121" />
        <rect x="16.4" y="9" width="4" height="6" fill="#B0BEC5" />
        <circle cx="42" cy="12" r="9" fill="#FAFAFA" stroke="#37474F" strokeWidth="2.2" />
        <path d="M42 12 L47 8" stroke="#E53935" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M23 30 C 28 38, 34 34, 35 20" fill="none" stroke="#546E7A" strokeWidth="3" strokeLinecap="round" />
      </svg>
    )
  }
  if (kind === 'load') {
    return (
      <svg {...common}>
        <rect x="10" y="16" width="15" height="6" rx="2" fill="#CFD8DC" stroke="#546E7A" strokeWidth="1.2" />
        <path d="M44 8 C 52 16, 51 28, 44 36 C 40 28, 39.4 28, 36 36 C 32 28, 36 16, 44 8 Z" fill="#FDD835" stroke="#C17900" strokeWidth="1" />
        <path d="M42 10 L42 36" stroke="#8D6E63" strokeWidth="1.2" />
      </svg>
    )
  }
  if (kind === 'hinge') {
    return (
      <svg {...common}>
        <circle cx="14" cy="32" r="3.4" fill="#37474F" />
        <path d="M14 32 A 26 26 0 0 1 40 6" fill="none" stroke="#E65100" strokeWidth="2" />
        <path d="M14 32 L40 32" stroke="#78909C" strokeWidth="1.6" />
        <path d="M14 32 L33 13" stroke="#FB8C00" strokeWidth="2.2" />
        <rect x="4" y="32" width="22" height="6" rx="2" fill="#5D4037" />
      </svg>
    )
  }
  if (kind === 'board') {
    return (
      <svg {...common}>
        <path d="M6 34 L56 10" stroke="#B08A52" strokeWidth="5" strokeLinecap="round" />
        <path d="M6 34 L56 10" stroke="#6D4C2F" strokeWidth="1.2" strokeDasharray="4 5" transform="translate(0,-2)" />
        <rect x="48" y="12" width="4" height="26" fill="#607D8B" />
        <rect x="42" y="36" width="18" height="4" rx="1.6" fill="#37474F" />
      </svg>
    )
  }
  if (kind === 'ball') {
    return (
      <svg {...common}>
        <circle cx="32" cy="22" r="11" fill="#B08A62" stroke="#4E342E" strokeWidth="1.2" />
        <circle cx="28.4" cy="18.6" r="3" fill="#fff" opacity="0.75" />
      </svg>
    )
  }
  return (
    <svg {...common}>
      <path d="M20 40 L26 8 L38 8 L44 40 Z" fill="#6D4C41" stroke="#3E2723" strokeWidth="1.2" />
      <path d="M25 36 L29 12 L35 12 L39 36 Z" fill="#EFEBE9" />
      <path d="M32 34 L37 12" stroke="#263238" strokeWidth="2" strokeLinecap="round" />
      <circle cx="34.6" cy="22" r="2.4" fill="#E65100" />
    </svg>
  )
}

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

/* ---------------- 状态 ---------------- */
function initState() {
  return {
    scheme: 'tube', // tube | incline
    phase: 'build', // build | run
    installed: {
      tube: { stand: false, tube: false, pump: false, load: false },
      incline: { hinge: false, board: false, ball: false, ticker: false },
    },
    mode: 'air', // tube：air | vacuum
    theta: INCLINE_DEFAULT, // incline
    sub: 'idle', // idle | moving | paused | stopped
    t0: 0, simT: 0, run: null, _pv: null,
    records: [], concluded: false, tone: 'info',
    msg: '按顺序把 4 件器材装上实验台：① 铁架底座 → ② 牛顿管 → ③ 抽气筒 + 压力表 → ④ 金属片 + 羽毛片。',
    clock: 0, compact: false,
  }
}

function schemeTitle(id) {
  const sc = GAL_SCHEMES.find((x) => x.id === id)
  return sc ? sc.title : '伽利略自由落体实验'
}

/* ---------------- 模型调用 ---------------- */
function buildRun(s) {
  if (s.scheme === 'tube') {
    const fall = tubeFall(s.mode)
    return { scheme: 'tube', fall, tFinish: fall.clipDur }
  }
  const inc = inclineRun(s.theta)
  return { scheme: 'incline', inc, tFinish: inc.tTotal + TICK_STOP }
}
function getPreview(s) {
  const key = `${s.scheme}|${s.mode}|${s.theta}`
  if (!s._pv || s._pv.key !== key) s._pv = { key, run: buildRun(s) }
  return s._pv.run
}

function modeShort(mode) {
  const m = TUBE_MODES.find((x) => x.id === mode) || TUBE_MODES[0]
  return m.short
}

function describe(s) {
  if (s.scheme === 'tube') {
    const f = tubeFall(s.mode)
    return {
      tone: 'info',
      msg: `当前：牛顿管（h = 0.90 m、玻璃管 Ø48 × 950 mm），管内${f.vacuum ? '抽成真空（≈0 kPa）' : '有空气（101 kPa）'}，慢镜 ×${TUBE_SLOW}（画面放慢 ×${(1 / TUBE_SLOW).toFixed(1)}）→ 点「▶ 演示」：磁吸释放后看谁先落地。`,
    }
  }
  const r = inclineRun(s.theta)
  return {
    tone: 'info',
    msg: `当前：斜面 θ = ${s.theta}°，L = 1.20 m，a = g sinθ = ${r.a.toFixed(3)} m/s²，s/t² = ${r.lambda.toFixed(3)} m/s²，t总 = ${r.tTotal.toFixed(3)} s → 点「▶ 演示」。`,
  }
}

function doneMsg(run) {
  if (run.scheme === 'tube') {
    const f = run.fall
    return f.vacuum
      ? `演示完成（真空）：金属片 ${f.tMetal.toFixed(3)} s、羽毛片 ${f.tFeather.toFixed(3)} s 同时落地，Δt = ${fmtDelta(f.dt)} s。点「📌 记录数据」。`
      : `演示完成（有空气）：金属片 ${f.tMetal.toFixed(3)} s、羽毛片 ${f.tFeather.toFixed(3)} s（示意 a = 2.2 m/s²）落地，Δt = ${f.dt.toFixed(3)} s，羽毛明显落后。点「📌 记录数据」。`
  }
  const r = run.inc
  return `演示完成：t = ${r.tTotal.toFixed(3)} s，全程 s/t² = ${r.lambda.toFixed(3)} m/s²（不变 → s ∝ t²），a = g sinθ = ${r.a.toFixed(3)} m/s²，末速度 ${r.vEnd.toFixed(3)} m/s。点「📌 记录数据」。`
}

function recordKeyOf(run) {
  return run.scheme === 'tube' ? tubeRecordKey(run.fall.mode) : inclineRecordKey(run.inc.theta)
}

/** 读数卡（画布与 HTML 同源） */
function readCards(S, t) {
  if (S.scheme === 'tube') {
    const fall = S.run && S.run.scheme === 'tube' ? S.run.fall : getPreview(S).fall
    const released = !!S.run && t >= TUBE_HOLD
    const st = released ? stateAtTube(fall, t - TUBE_HOLD) : { landedM: false, landedF: false }
    const both = st.landedM && st.landedF
    return [
      { k: 'tM', label: '金属片 t（银）', value: st.landedM ? fall.tMetal.toFixed(3) : '—', color: C_METAL, sub: 's' },
      { k: 'tF', label: '羽毛片 t（黄）', value: st.landedF ? fall.tFeather.toFixed(3) : '—', color: C_FEATHER, sub: 's' },
      { k: 'dt', label: '落地时间差 Δt', value: both ? fmtDelta(fall.dt) : '—', color: fall.vacuum ? C_GREEN : C_RED, sub: 's' },
      { k: 'p', label: '管内气压', value: fall.pKpa.toFixed(1), color: C_BLUE, sub: 'kPa' },
    ]
  }
  const inc = S.run && S.run.scheme === 'incline' ? S.run.inc : getPreview(S).inc
  const st = S.run && S.run.scheme === 'incline' ? stateAtIncline(inc, t) : { t: 0, s: 0, v: 0, done: false }
  const live = st.t > 0.03 && !st.done
  return [
    { k: 't', label: '时间 t', value: st.done ? inc.tTotal.toFixed(3) : (S.run ? st.t.toFixed(2) : '—'), color: C_BLUE, sub: 's' },
    { k: 'lam', label: 's/t²（恒量 λ）', value: live ? (st.s / (st.t * st.t)).toFixed(3) : (st.done ? inc.lambda.toFixed(3) : '—'), color: C_PURPLE, sub: 'm/s²' },
    { k: 'a', label: '加速度 a = 2λ', value: live ? ((2 * st.s) / (st.t * st.t)).toFixed(3) : (st.done ? inc.a.toFixed(3) : '—'), color: C_ORANGE, sub: 'm/s²' },
    { k: 'ratio', label: '等时位移比', value: '1 : 4 : 9', color: C_GREEN, sub: '0.1/0.2/0.3 s' },
  ]
}

/* ================================================================== */
/* 画布绘制                                                            */
/* ================================================================== */
function drawBuildPanel(ctx, L, G, S) {
  const order = GAL_ORDER[S.scheme]
  const inst = S.installed[S.scheme]
  const n = order.filter((k) => inst[k]).length
  const next = order.find((k) => !inst[k])
  const px = G.panelX; const pw = G.panelW
  const y0 = L.top + 16
  rr(ctx, px, y0, pw, 118, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, `🧰 装配器材（${n}/${order.length}）`, px + 14, y0 + 19, { color: '#263238', fs: 13, weight: 900 })
  if (next) {
    txt(ctx, `下一件：${GAL_PART_NAME[next]}`, px + 14, y0 + 42, { color: C_ORANGE, fs: 9.8, weight: 900 })
    const lines = []
    let rest = INFO[next]
    ctx.save(); ctx.font = `700 9.2px ${FONT}`
    while (rest.length && lines.length < 3) {
      let cut = rest.length
      while (cut > 1 && ctx.measureText(rest.slice(0, cut)).width > pw - 32) cut -= 1
      lines.push(rest.slice(0, cut)); rest = rest.slice(cut)
    }
    ctx.restore()
    lines.forEach((ln, i) => txt(ctx, ln, px + 14, y0 + 62 + i * 15, { color: '#546E7A', fs: 9.2, weight: 700 }))
  } else {
    txt(ctx, '4 件器材齐了 ✓', px + 14, y0 + 46, { color: C_GREEN, fs: 11.4, weight: 900 })
    txt(ctx, '点「▶ 演示」或右侧按钮开始。', px + 14, y0 + 66, { color: '#546E7A', fs: 9.4, weight: 700 })
  }
  // 方案标签
  txt(ctx, `当前方案：${schemeTitle(S.scheme)}`, px + 14, y0 + 104, { color: '#78909C', fs: 8.6, weight: 800 })
}

function drawGhost(ctx, L, G, box, label, clock) {
  const pulse = 0.55 + 0.45 * Math.sin(clock * 4)
  ctx.save()
  ctx.setLineDash([7, 5])
  ctx.lineDashOffset = -((clock * 16) % 12)
  rr(ctx, box.x, box.y, box.w, box.h, 10)
  ctx.fillStyle = `rgba(255,152,0,${0.08 + 0.07 * pulse})`; ctx.fill()
  ctx.strokeStyle = `rgba(230,81,0,${0.62 + 0.33 * pulse})`; ctx.lineWidth = 2.2; ctx.stroke()
  ctx.restore()
  ctx.save(); ctx.font = `800 9.6px ${FONT}`
  const tw = ctx.measureText(label).width + 20
  ctx.restore()
  let lx = box.x + box.w + 8
  let ly = Math.max(L.top + 50, box.y + 2)
  if (lx + tw > G.panelX - 6) {
    const lxL = box.x - tw - 8
    if (lxL >= L.left + 6) lx = lxL
    else { lx = Math.max(L.left + 6, Math.min(box.x, G.panelX - tw - 4)); ly = Math.max(L.top + 50, box.y - 28) }
  }
  ly = Math.min(ly, L.bottom - 40)
  rr(ctx, lx, ly, tw, 22, 11)
  ctx.fillStyle = 'rgba(255,243,224,0.97)'; ctx.fill()
  ctx.strokeStyle = '#FB8C00'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, label, lx + tw / 2, ly + 11.5, { color: '#E65100', fs: 9.6, weight: 800, align: 'center' })
}

/** 斜面：s/t² – sinθ 图（已记录的点） */
function drawLambdaChart(ctx, px, y, pw, records) {
  const pts = records.filter((r) => r.scheme === 'incline')
  drawCMChart(ctx, px, y, pw, 108, {
    title: '📈 s/t² – sinθ 图（已记录）',
    sub: pts.length >= 2 ? '过原点直线 → s/t² = ½g·sinθ' : '',
    xLabel: 'sinθ', yLabel: 's/t² (m/s²)',
    pts: pts.map((r) => ({ x: r.sinT, y: r.lambda, label: `${r.theta}°`, color: '#E65100' })),
    xMax: 0.8, yMax: 4,
    xTicks: [{ v: 0.2, t: '0.2' }, { v: 0.4, t: '0.4' }, { v: 0.6, t: '0.6' }],
    yTicks: [{ v: 0, t: '0' }, { v: 2, t: '2' }, { v: 4, t: '4' }],
  })
}

function drawStepsMini(ctx, px, y, pw, activeIdx, scheme) {
  const steps = scheme === 'tube'
    ? [
      '① 按顺序装 4 件：底座→牛顿管→抽气筒→金属片+羽毛',
      '② 选 有空气 / 抽成真空 → 点「▶ 演示」（磁吸释放，慢镜 ×0.4）',
      '③ 看谁先落地、读 Δt → 点「📌 记录数据」（同参数去重）',
      '④ 两档都记录齐 → 点「✓ 得出结论」',
    ]
    : [
      '① 按顺序装 4 件：铰链+角度盘→木板+支腿→铜球→节拍器',
      '② 选倾角 θ（10° / 20° / 30° / 45°）→ 点「▶ 演示」',
      '③ 看等时标记与 s/t² 读数 → 点「📌 记录数据」（同 θ 去重）',
      '④ 记满 ≥ 3 个不同倾角 → 点「✓ 得出结论」',
    ]
  const lh = 13.2
  const h = 16 + steps.length * lh + 5
  rr(ctx, px, y, pw, h, 11)
  ctx.fillStyle = 'rgba(255,248,231,0.96)'; ctx.fill()
  ctx.strokeStyle = '#FFE0A3'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, '🧭 操作顺序', px + 12, y + 13.5, { color: '#8A5A00', fs: 9.4, weight: 900 })
  ctx.save(); ctx.font = `800 7.8px ${FONT}`
  steps.forEach((ln, i) => {
    let t = ln
    const maxW = pw - 22
    while (ctx.measureText(t).width > maxW && t.length > 6) t = `${t.slice(0, -3)}…`
    const on = i === activeIdx
    txt(ctx, t, px + 12, y + 16 + (i + 1) * lh - 1.5, { color: on ? C_ORANGE : '#A1887F', fs: 8.0, weight: on ? 900 : 700 })
  })
  ctx.restore()
  return h
}

function drawRecordsMini(ctx, px, y, pw, records) {
  const st = galileoStats(records)
  const rowH = 20
  const h = 19 + 3 * rowH + 4
  rr(ctx, px, y, pw, h, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, '📋 记录表（牛顿管 2 档 + 斜面 ≥ 3 倾角）', px + 12, y + 12.5, { color: '#263238', fs: 9.2, weight: 900 })
  txt(ctx, `共 ${records.length} 组`, px + pw - 10, y + 12.5, { color: '#78909C', fs: 8.2, weight: 800, align: 'right' })
  const slots = [
    { on: !!st.tubeAir, col: C_METAL, name: '牛顿管·有空气', val: st.tubeAir ? `✓ Δt ${st.tubeAir.dt.toFixed(3)} s` : '待测' },
    { on: !!st.tubeVacuum, col: C_GREEN, name: '牛顿管·抽成真空', val: st.tubeVacuum ? '✓ 同时落地' : '待测' },
    { on: st.inclineDone, col: C_PURPLE, name: `斜面不同倾角（${Math.min(st.inclineCount, 3)}/3）`, val: st.inclineDone ? `✓ ${st.angles.map((a) => `${a}°`).join(' ')}` : st.inclineCount ? `${st.inclineCount} 个` : '待测' },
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

function drawSchemePill(ctx, L, S, G, topY, t, run) {
  let pTxt
  if (S.scheme === 'tube') {
    const f = run.fall
    const holding = t < TUBE_HOLD
    pTxt = `牛顿管 · ${f.vacuum ? '抽成真空 ≈0 kPa' : '有空气 101 kPa'} · h 0.90 m · 慢镜 ×${TUBE_SLOW}${holding && S.sub === 'moving' ? ' · 磁吸吸住…' : ''}`
  } else {
    const r = run.inc
    pTxt = `斜面 θ = ${r.theta}° · L 1.20 m · a = g sinθ = ${r.a.toFixed(2)} m/s² · s/t² = ${r.lambda.toFixed(3)} m/s²`
  }
  ctx.save(); ctx.font = `800 9.0px ${FONT}`
  const tw = ctx.measureText(pTxt).width + 22
  ctx.restore()
  const tW = 82
  // 桌面上方左起；紧凑横屏时「动手任务」按钮在左上角，药丸改到舞台右上角
  let tx0 = L.left + 16
  let px0 = L.left + 104
  if (S.compact) {
    px0 = Math.max(L.left + 16 + tW + 8, G.stageRight - tw)
    tx0 = px0 - 8 - tW
  }
  rr(ctx, tx0, topY, tW, 24, 12)
  ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.fill()
  ctx.strokeStyle = '#CFD8DC'; ctx.lineWidth = 1; ctx.stroke()
  txt(ctx, `t = ${t.toFixed(2)} s`, tx0 + tW / 2, topY + 12.5, { color: '#37474F', fs: 9.2, weight: 800, align: 'center', font: MONO })
  rr(ctx, px0, topY, tw, 24, 12)
  ctx.fillStyle = 'rgba(106,27,154,0.10)'; ctx.fill()
  ctx.strokeStyle = 'rgba(106,27,154,0.5)'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, pTxt, px0 + 11, topY + 12.5, { color: C_PURPLE, fs: 9.0, weight: 900 })
}

function drawScene(ctx, L, S, clock) {
  const G = galGeom(L)
  drawGALLightRoom(ctx, L)

  if (S.phase === 'build') {
    const order = GAL_ORDER[S.scheme]
    const inst = S.installed[S.scheme]
    if (S.scheme === 'tube') {
      const f = tubeFall(S.mode)
      drawGalileoTube(ctx, G, {
        theme: 'light', parts: inst, pKpa: f.pKpa, stroke: 0, sM: 0, sF: 0,
        showLabels: false, showSpan: !!inst.tube,
      })
    } else {
      drawGalileoIncline(ctx, G, {
        theme: 'light', parts: inst, theta: S.theta, s: 0, t: 0, running: false, marks: [],
        showLabels: false, showAngle: !!inst.hinge,
      })
    }
    const next = order.find((k) => !inst[k])
    if (next) drawGhost(ctx, L, G, galGhostBox(G, S.scheme, next, S.theta), `点这里安装：${GAL_PART_SHORT[next]}`, clock)
    drawBuildPanel(ctx, L, G, S)
    drawEStatus(ctx, L, S.msg, S.tone)
    return
  }

  const run = S.run || getPreview(S)
  const t = S.run ? S.simT : 0
  if (S.scheme === 'tube') {
    const f = run.fall
    const released = !!S.run && t >= TUBE_HOLD
    const st = released ? stateAtTube(f, t - TUBE_HOLD) : { sM: 0, sF: 0, landedM: false, landedF: false, t: 0 }
    const holding = !!S.run && t < TUBE_HOLD
    // 抽到真空前的画面：若为真空模式且未释放 → 表压已为 ≈0（模式即抽完）
    drawGalileoTube(ctx, G, {
      theme: 'light', parts: null, pKpa: f.pKpa, stroke: 0,
      sM: st.sM, sF: st.sF, hold: holding, released, showLabels: true, showSpan: true,
    })
  } else {
    const r = run.inc
    const st = S.run ? stateAtIncline(r, t) : { s: 0, t: 0 }
    const sChk = Math.min(r.L, st.s)
    let markFor = Math.round(st.t / MARK_DT)
    if (st.s >= r.L - 1e-9) markFor = 99
    const running = S.sub === 'moving'
    const marksOn = S.run ? r.marks.filter((m) => m.k >= 1 && m.k <= (running ? markFor : (st.s >= r.L - 1e-9 ? 99 : 0))) : []
    const marks = marksOn.map((m) => ({ t: m.t, sPx: m.s * GAL_PPM_RAMP })).filter((m) => m.sPx <= r.L * GAL_PPM_RAMP * 0.985)
    drawGalileoIncline(ctx, G, {
      theme: 'light', parts: null, theta: r.theta, s: sChk, t: S.run ? st.t : 0,
      running, marks, showLabels: true, showAngle: true,
    })
  }

  /* ----- 左上：时间 + 参数药丸 ----- */
  const topY = L.top + (S.compact ? 14 : 48) // 紧凑横屏：药丸放舞台顶行右侧，避开「动手任务」按钮与管顶帽
  drawSchemePill(ctx, L, S, G, topY, t, run)

  /* ----- 右侧读数栏 ----- */
  const px = G.panelX; const pw = G.panelW
  let y = L.top + 16
  rr(ctx, px, y, pw, 42, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, S.scheme === 'tube' ? '📊 牛顿管 · 落体读数' : '📊 伽利略斜面 · 等时读数', px + 12, y + 14, { color: '#263238', fs: 11.2, weight: 900 })
  txt(ctx, S.scheme === 'tube' ? 't = √(2h/g)' : 's = ½·a·t²', px + pw - 10, y + 14, { color: C_ORANGE, fs: 9.4, weight: 900, align: 'right', font: MONO })
  txt(ctx, S.scheme === 'tube'
    ? `h = 0.90 m · g = 9.8 m/s² · 慢镜 ×${TUBE_SLOW} · 表量程 0–${GAUGE_MAX} kPa`
    : `L = 1.20 m · Δt = ${MARK_DT} s · a = g sinθ · g = 9.8 m/s²`, px + 12, y + 30, { color: '#78909C', fs: 8.0, weight: 700, font: MONO })
  y += 50

  const cards = readCards(S, t)
  y = drawECards(ctx, px, y, pw, cards)
  y += 7

  if (S.scheme === 'tube') {
    const f = run.fall
    const released = !!S.run && t >= TUBE_HOLD
    const st = released ? stateAtTube(f, t - TUBE_HOLD) : { landedM: false, landedF: false }
    drawFallBars(ctx, px, y, pw, 84, f, st.landedM, st.landedF)
    y += 90
  } else {
    drawLambdaChart(ctx, px, y, pw, S.records)
    y += 114
  }

  const activeStep = S.sub === 'idle' ? 1 : (S.sub === 'moving' || S.sub === 'paused') ? 1 : (S.concluded ? 3 : 2)
  y += drawStepsMini(ctx, px, y, pw, activeStep, S.scheme)
  if (y + 83 <= L.bottom - 44) drawRecordsMini(ctx, px, y + 6, pw, S.records)
  else if (y + 62 <= L.bottom - 44) drawRecordsMini(ctx, px, y + 4, pw, S.records)

  drawEStatus(ctx, L, S.msg, S.tone)
  txt(ctx, S.scheme === 'tube'
    ? '人教版必修一 图 2.4-1 牛顿管（J2153：Ø48 × 950 mm）· 有效 h 0.90 m · 慢镜 ×0.4（画面放慢 ×2.5）'
    : '伽利略斜面（缩尺 1.20 m）· 青铜球 Ø40 mm · 节拍器 0.10 s 等时标记 · 理想光滑斜面 a = g sinθ',
  L.right - 14, L.bottom - 44, { color: '#78909C', fs: 7.6, weight: 700, align: 'right' })
}

/* ================================================================== */
/* React 组件                                                          */
/* ================================================================== */
function SegRow({ act, name, label, value, disp, options, onPick, disabled, compact }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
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
              style={{ ...styles.surfBtn, ...(on ? styles.surfOn : null), ...(compact ? { fontSize: 8.4, padding: '4px 1px' } : { fontSize: 9.8, padding: '5px 2px' }) }}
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

export default function NbGalileoLab() {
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
        if (el >= run.tFinish) {
          S.simT = run.tFinish
          S.sub = 'stopped'
          S.tone = 'ok'
          S.msg = doneMsg(run)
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
        const layout = galileoLayout(w, h)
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
      const order = GAL_ORDER[S.scheme]
      const inst = S.installed[S.scheme]
      const instN = order.filter((k) => inst[k]).length
      const bucket = S.sub === 'moving' ? Math.floor(S.simT * 8) : 0
      const key = `${S.phase}|${S.scheme}|${instN}|${S.mode}|${S.theta}|${S.sub}|${bucket}|${S.records.length}|${S.concluded ? 1 : 0}|${S.msg}`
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

  function installPart(k) {
    const s = S_.current
    if (s.phase !== 'build') return
    const order = GAL_ORDER[s.scheme]
    const inst = s.installed[s.scheme]
    const nextPart = order.find((x) => !inst[x])
    if (k !== nextPart) {
      s.tone = 'warn'
      s.msg = `「${GAL_PART_NAME[k]}」先等等：要先装「${GAL_PART_NAME[nextPart]}」（第 ${order.indexOf(nextPart) + 1} 个）。`
      tickSound(); bump(); return
    }
    inst[k] = true
    s.tone = 'info'
    s.msg = `已装好「${GAL_PART_NAME[k]}」：${INFO[k]}。`
    tickSound()
    if (order.every((x) => inst[x])) {
      s.phase = 'run'
      s.sub = 'idle'
      s.run = null
      const d = describe(s)
      s.tone = 'info'
      s.msg = `4 件器材装好了！${d.msg}`
    }
    bump()
  }
  function installNext() {
    const s = S_.current
    const order = GAL_ORDER[s.scheme]
    const inst = s.installed[s.scheme]
    const n = order.find((x) => !inst[x])
    if (n) installPart(n)
  }

  function switchScheme(id) {
    const s = S_.current
    if (s.scheme === id || s.sub === 'moving') {
      if (s.sub === 'moving') { s.tone = 'warn'; s.msg = '正在演示：等这一趟结束（或先「⏸ 暂停」→「↺ 回起点」）再换方案。'; tickSound(); bump() }
      return
    }
    s.scheme = id
    s.run = null
    s.simT = 0
    s.t0 = s.clock
    s.sub = 'idle'
    s.concluded = false
    const order = GAL_ORDER[id]
    const inst = s.installed[id]
    if (order.every((x) => inst[x])) {
      s.phase = 'run'
      const d = describe(s)
      s.tone = 'info'
      s.msg = `已切到「${schemeTitle(id)}」（器材已装齐）。${d.msg}`
    } else {
      s.phase = 'build'
      const n = order.filter((x) => inst[x]).length
      s.tone = 'info'
      s.msg = `已切到「${schemeTitle(id)}」：${id === 'tube'
        ? '按顺序把 4 件器材装上实验台：① 铁架底座 → ② 牛顿管 → ③ 抽气筒 + 压力表 → ④ 金属片 + 羽毛片。'
        : '按顺序把 4 件器材装上实验台：① 铰链底座 + 角度盘 → ② 带槽木板 + 支腿 → ③ 青铜球 → ④ 节拍器。'}${n > 0 ? `（已装 ${n}/4）` : ''}`
    }
    tickSound(); bump()
  }

  function resetParams(s, patch, after) {
    if (s.phase !== 'run') return
    if (s.sub === 'moving') {
      s.tone = 'warn'; s.msg = '正在演示：等这一趟结束（或先「⏸ 暂停」→「↺ 回起点」）再调参数。'
      tickSound(); bump(); return
    }
    Object.assign(s, patch)
    s._pv = null
    resetRun(s)
    const d = describe(s)
    s.tone = d.tone
    s.msg = after ? `${after}　${d.msg}` : d.msg
    tickSound(); bump()
  }

  function setOpt(name, v) {
    const s = S_.current
    if (s.phase !== 'run') return
    if (s.sub === 'moving') {
      s.tone = 'warn'; s.msg = '正在演示：等这一趟结束（或先「⏸ 暂停」→「↺ 回起点」）再调参数。'
      tickSound(); bump(); return
    }
    if (s[name] === v) { resetParams(s, {}, ''); return }
    let label = ''
    if (name === 'mode') label = `把管内${v === 'vacuum' ? '抽成真空（≈0 kPa）' : '放回空气（101 kPa）'}：气压表指针随之转动。`
    else if (name === 'theta') label = `把斜面倾角调到 θ = ${v}°（木板低端绕铰链转，支腿高度 = L·sinθ）。`
    resetParams(s, { [name]: v }, label)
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
    const run = buildRun(s)
    s.run = run
    s.simT = 0
    s.t0 = s.clock
    s.sub = 'moving'
    s.concluded = false
    s.tone = 'info'
    if (run.scheme === 'tube') {
      const f = run.fall
      s.msg = `演示中（${f.vacuum ? '真空' : '有空气'}，慢镜 ×${TUBE_SLOW}）：顶端磁吸吸住 → 松「吸」同时释放 → 看金属片与羽毛片谁先落到底…`
    } else {
      const r = run.inc
      s.msg = `演示中：θ = ${r.theta}°，青铜球从顶端静止释放沿槽滚下，节拍器每 0.10 s 落一个等时标记…`
    }
    beep(880, 0.05, 0.05, 'triangle'); bump()
  }

  function onRewind() {
    const s = S_.current
    if (s.phase !== 'run') return
    resetRun(s)
    const d = describe(s)
    s.tone = 'info'
    s.msg = `已回到起点（物体在顶端吸住/静止，节拍器待命）。${d.msg}`
    tickSound(); bump()
  }

  function onRecord() {
    const s = S_.current
    if (s.phase !== 'run' || s.sub !== 'stopped' || !s.run) return
    const rec = s.run.scheme === 'tube' ? makeTubeRecord(s.run.fall) : makeInclineRecord(s.run.inc)
    const res = addGalileoRecord(s.records, rec)
    if (!res.ok) {
      s.tone = 'warn'; s.msg = res.reason
      tickSound(); bump(); return
    }
    s.records = res.records
    const n = s.records.length
    s.tone = 'ok'
    if (rec.scheme === 'tube') {
      s.msg = rec.vacuum
        ? `已记录第 ${n} 组：${rec.label} → 金属片 ${rec.tMetal.toFixed(3)} s、羽毛片 ${rec.tFeather.toFixed(3)} s 同时落地，Δt = ${fmtDelta(rec.dt)} s。`
        : `已记录第 ${n} 组：${rec.label} → 金属片 ${rec.tMetal.toFixed(3)} s、羽毛片 ${rec.tFeather.toFixed(3)} s（示意），Δt = ${rec.dt.toFixed(3)} s（羽毛落后）。`
    } else {
      s.msg = `已记录第 ${n} 组：${rec.label} → t = ${rec.tTotal.toFixed(3)} s，s/t² = ${rec.lambda.toFixed(3)} m/s²，a = g sinθ = ${rec.a.toFixed(3)} m/s²。`
    }
    dingSound(); bump()
  }

  function onConclude() {
    const s = S_.current
    if (s.phase !== 'run') return
    unlockAudio()
    const c = concludeGalileo(s.records)
    if (c.done) {
      s.concluded = true
      s.tone = 'ok'
      s.msg = `✓ ${c.msg}`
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
  const order = GAL_ORDER[s.scheme]
  const inst = s.installed[s.scheme]
  const nextPart = order.find((k) => !inst[k])
  const moving = s.sub === 'moving'
  const paused = s.sub === 'paused'
  const stopped = s.sub === 'stopped'
  const tShown = s.run ? s.simT : 0
  const cards = readCards(s, tShown)
  const concl = concludeGalileo(s.records)
  const stat = galileoStats(s.records)
  const readyConclude = stat.done
  const already = !!s.run && stopped && s.records.some((r) => r.key === recordKeyOf(s.run))
  const recDisabled = !stopped
  const pv = getPreview(s)

  let statusHeading = '装配中'
  let stepTone = C_BLUE
  if (s.phase === 'run') {
    if (s.sub === 'idle') { statusHeading = '待演示'; stepTone = C_ORANGE }
    else if (moving) { statusHeading = '演示中…'; stepTone = C_BLUE }
    else if (paused) { statusHeading = '已暂停'; stepTone = C_ORANGE }
    else { statusHeading = '演示完成 · 待记录'; stepTone = C_GREEN }
  }

  const conclusionView = (() => {
    if (s.concluded && concl.done) {
      return {
        tone: 'ok',
        head: '结论：',
        text: `${concl.msg}。有空气时羽毛落后的原因是空气阻力（金属片阻力可忽略）；抽成真空后只有重力，轻重物体下落一样快。`,
      }
    }
    return {
      tone: 'part',
      head: '还不能下结论：',
      text: `${concl.msg}需：牛顿管 2 档（有空气 1 组 + 抽成真空 1 组）+ 斜面 ≥ 3 个不同倾角各 1 组。当前共 ${s.records.length} 组。`,
    }
  })()

  const tipText = `口径：牛顿管（J2153：玻璃管 Ø48 × 950 mm，有效下落 h = 0.90 m）按人教版必修一 2.4 图 2.4-1；真空下落 t = √(2h/g) = 0.429 s（忽略残余空气），画面以慢镜 ×${TUBE_SLOW}（放慢 ×${(1 / TUBE_SLOW).toFixed(1)}）播放；有空气时金属片阻力可忽略（a = g）、羽毛取示意加速度 2.2 m/s²（t = 0.905 s，示意非定量）；压力表量程 0–${GAUGE_MAX} kPa（表盘放大）。斜面为缩尺 1.20 m 带槽木板 + 青铜球 Ø40 mm，理想光滑斜面（不计摩擦）a = g sinθ、s = ½at²、s/t² = ½g sinθ；节拍器 Δt = ${MARK_DT} s 等时标记（累计位移比 1 : 4 : 9 : 16，相邻间隔比 1 : 3 : 5 : 7）；θ 选 10° / 20° / 30° / 45° 四档（冲淡重力）。记录表同参数去重：牛顿管 air / vacuum 各 1 组 + 斜面 ≥ 3 个不同 θ 才能下结论。`

  return (
    <div className="res" style={{ ...styles.wrap, ...(compact && portrait ? styles.wrapStack : null) }}>
      <div className="res-canvas" style={{ ...styles.pane, ...(compact && portrait ? styles.paneStack : null) }}>
        <div style={styles.canvasWrap}>
          <canvas ref={canvasRef} style={styles.canvas} />
        </div>
      </div>

      <aside className="res-bench" style={{ ...styles.bench, ...(compact ? (portrait ? styles.benchStack : styles.benchCompact) : null) }}>
        <div style={styles.benchHead}>
          <span style={{ ...styles.benchTitle, ...(compact ? { fontSize: 11.4 } : null) }}>{compact ? '⚙️ 伽利略自由落体' : `🧰 ${schemeTitle(s.scheme)} · 实验台`}</span>
          <span style={styles.benchSub}>{s.phase === 'build' ? '自己动手 · 装配 4 件' : (s.scheme === 'tube' ? '人教必修一 图 2.4-1' : '伽利略斜面 · 缩尺 1.20 m')}</span>
        </div>

        {/* 方案切换 */}
        <div style={{ ...styles.btnRow, ...(compact ? { gap: 3 } : null) }} data-role="schemes">
          {GAL_SCHEMES.map((sc) => {
            const on = s.scheme === sc.id
            return (
              <button
                key={sc.id} type="button" data-act="scheme" data-val="scheme" data-v={sc.id}
                className={`res-sample${on ? ' is-on' : ''}`}
                style={{ ...styles.surfBtn, ...(on ? styles.schemeOn : null), ...(compact ? { fontSize: 8.6, padding: '4px 1px' } : { fontSize: 10, padding: '5px 2px' }) }}
                disabled={moving}
                onClick={() => switchScheme(sc.id)}
              >
                {on ? '✓ ' : ''}{compact ? sc.short : sc.label}
              </button>
            )
          })}
        </div>

        {s.phase === 'build' && (
          <>
            <div style={{ ...styles.palGrid, ...(compact ? { gap: 4, gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' } : null) }} data-role="parts">
              {order.map((k) => {
                const on = !!inst[k]
                const isNext = !on && k === nextPart
                const base = compact ? (on ? styles.palCardOnSmall : styles.palCardSmall) : (on ? styles.palCardOn : styles.palCard)
                return (
                  <button
                    key={`${s.scheme}-${k}`} type="button" data-part={k}
                    className={`res-part${on ? ' is-on' : ''}${isNext ? ' is-next' : ''}`}
                    style={{ ...base, ...(isNext ? styles.palCardNext : null) }}
                    onClick={() => installPart(k)}
                    title={`${GAL_PART_NAME[k]}：${INFO[k]}`}
                  >
                    <PartThumb kind={k} small={compact} />
                    <span style={styles.palName}>{GAL_PART_SHORT[k]}{on ? ' ✓' : ''}</span>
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
              ▶ 装 下一件：{nextPart ? GAL_PART_SHORT[nextPart] : '（已装齐）'}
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
              {s.scheme === 'tube' ? (
                <SegRow act="opt" name="mode" label="🌬 管内空气（气压表读数）" value={s.mode}
                  disp={`${modeShort(s.mode)} · ${pv.fall.pKpa.toFixed(1)} kPa`} compact={compact} disabled={moving}
                  options={[{ v: 'air', t: '有空气 101 kPa' }, { v: 'vacuum', t: '抽成真空 ≈0' }]} onPick={(v) => setOpt('mode', v)} />
              ) : (
                <SegRow act="opt" name="theta" label="📐 斜面倾角 θ（支腿高度 = L·sinθ）" value={s.theta}
                  disp={`θ = ${s.theta}° · a = ${pv.inc.a.toFixed(3)} m/s²`} compact={compact} disabled={moving}
                  options={INCLINE_ANGLES.map((th) => ({ v: th, t: `${th}°` }))} onPick={(v) => setOpt('theta', v)} />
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
                style={{ ...styles.actBtn, flex: '1 1 30%', ...(compact ? { padding: '6px 2px', fontSize: 10 } : { padding: '8px 4px', fontSize: 11 }) }}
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

            {s.records.length > 0 && (
              <div style={styles.records} data-role="records">
                <div style={styles.recTitle}>📋 记录表（{s.records.length} 组 · 牛顿管 {Number(!!stat.tubeAir) + Number(!!stat.tubeVacuum)}/2 · 斜面倾角 {Math.min(stat.inclineCount, 3)}/3）</div>
                {s.records.map((r, i) => (
                  <div key={r.key} style={styles.recRow}>
                    {r.scheme === 'tube' ? (
                      <b style={{ color: r.vacuum ? C_GREEN : C_METAL }}>
                        {i + 1}. {r.label}：金属片 {r.tMetal.toFixed(3)} s · 羽毛片 {r.tFeather.toFixed(3)} s{r.vacuum ? '' : '（示意）'} → Δt = {fmtDelta(r.dt)} s ✓
                      </b>
                    ) : (
                      <b style={{ color: C_PURPLE }}>
                        {i + 1}. {r.label}：t = {r.tTotal.toFixed(3)} s · s/t² = {r.lambda.toFixed(3)} m/s² · a = {r.a.toFixed(3)} m/s² ✓
                      </b>
                    )}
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
/* 样式（与 NbCircularMotionLab 同一套实验台外观）                       */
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
    fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  },
  surfOn: { border: '1.5px solid #6A1B9A', background: '#F3E5F5', color: '#6A1B9A', fontWeight: 800 },
  schemeOn: { border: '1.5px solid #E65100', background: '#FFF3E0', color: '#E65100', fontWeight: 800 },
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