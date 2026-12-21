/**
 * NbMomentumLab.jsx — Tab2「自己动手」探究动量守恒定律（高中力学 · 选择性必修一）
 *
 * 对标 NB 暗场画风 + 人教选择性必修一 §1.4「气垫导轨 + 两光电门 + 数字计时器」装置：
 *   装配 7 件（气垫导轨 → 气源 → 滑块 A → 滑块 B → 光电门 1 → 光电门 2 → 数字计时器）
 *   → 选碰撞类型（弹性·弹簧片 / 完全非弹性·尼龙搭扣）与质量组合（300–100 / 300–200 / 300–300 / 200–300 g）
 *   → 💨 打开气源 → 👆 轻推滑块 A（未开气源点推拦错）→ 真实时间 1× 运行：
 *      碰前 A 过门 1（Δt₁ = 20.0 ms）→ 碰撞 → 碰后 B 过门 2、A 反弹过门 1 / 停住 / 继续过门 2
 *   → 计时器 LCD 三行读数 → 右侧读数卡（p前、p后、误差、动能损失）+ 对比条
 *   → 📌 计算并记录（同「质量组合 + 碰撞类型」去重）→ ≥ 3 组合格记录 → ✓ 得出结论（data-done="1"）
 * 口径全部来自 momentumModel.js；画法来自 momentumRig.js（纵 500 设计高、横 ≥ 700 自适应）。
 */
import React, { useEffect, useRef, useState } from 'react'
import {
  TOL_PCT, MIN_TRIALS, PAIRS, TYPES, FLAG_W, DEFAULT_PAIR, DEFAULT_TYPE,
  simulateRun, stateAt, pulsesUntil, pairById, addTrial, concludeMomentum,
} from './momentumModel'
import {
  momentumLayout, mGeom, mGhostBox, M_PARTS, M_PART_NAME,
  drawMomentumApparatus, drawMCompare, drawECards, drawEStatus, drawEnergyRoom,
} from './momentumRig'
import { rr, txt, FONT, MONO } from './densityRig'

const C_RED = '#C62828'
const C_ORANGE = '#E65100'
const C_BLUE = '#1565C0'
const C_GREEN = '#2E7D32'
const C_TEAL = '#00897B'
const C_PURPLE = '#6A1B9A'

const ORDER = M_PARTS

const INFO = {
  track: { name: '气垫导轨', tip: '1.20 m 铝合金导轨，轨面一排气孔；先装在实验桌上' },
  pump: { name: '气源', tip: '小型气泵，导管接到导轨左端进气口；先开气源再放滑块' },
  glider1: { name: '滑块 A', tip: '橙滑块（默认 300 g），顶部竖挡光片（d = 1.00 cm），放左端' },
  glider2: { name: '滑块 B', tip: '蓝滑块（默认 200 g），静止在两光电门之间' },
  gate1: { name: '光电门 1', tip: '放在 0.22 m 处：测碰前 A 的挡光时间 Δt₁' },
  gate2: { name: '光电门 2', tip: '放在 0.70 m 处：测碰后滑块的挡光时间' },
  timer: { name: '数字计时器', tip: '显示每只光电门的挡光时间 Δt（0.1 ms），v = d/Δt' },
}

function initState() {
  return {
    phase: 'build', // build | run
    installed: {},
    type: DEFAULT_TYPE, // elastic | inelastic
    pairId: DEFAULT_PAIR,
    sub: 'idle', // idle | air | moving | stopped
    air: false,
    t0: 0,
    simT: 0,
    run: null,
    records: [],
    concluded: false,
    tone: 'info',
    msg: '把 7 件器材按顺序装好：气垫导轨 → 气源 → 滑块 A → 滑块 B → 光电门 1 → 光电门 2 → 数字计时器。',
    clock: 0,
    compact: false,
  }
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
function gateBlip() { beep(1976, 0.04, 0.045, 'square') }
function clack() { beep(320, 0.06, 0.06, 'triangle'); setTimeout(() => beep(520, 0.05, 0.04, 'triangle'), 30) }

/* ---------------- 器材小图标 ---------------- */
function PartThumb({ kind, small }) {
  const common = { width: '100%', height: small ? 24 : 30, viewBox: '0 0 64 44', preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': true }
  if (kind === 'track') {
    return (
      <svg {...common}>
        <rect x="3" y="18" width="58" height="7" rx="2" fill="#B0BEC5" stroke="#607D8B" strokeWidth="1.2" />
        <circle cx="12" cy="21.5" r="0.9" fill="#455A64" /><circle cx="22" cy="21.5" r="0.9" fill="#455A64" /><circle cx="32" cy="21.5" r="0.9" fill="#455A64" /><circle cx="42" cy="21.5" r="0.9" fill="#455A64" /><circle cx="52" cy="21.5" r="0.9" fill="#455A64" />
        <path d="M14 25 L10 38 H22 Z" fill="#455A64" /><path d="M50 25 L46 38 H58 Z" fill="#455A64" />
      </svg>
    )
  }
  if (kind === 'pump') {
    return (
      <svg {...common}>
        <rect x="8" y="18" width="42" height="20" rx="3" fill="#B0BEC5" stroke="#546E7A" strokeWidth="1.2" />
        <circle cx="42" cy="25" r="2.6" fill="#00E676" stroke="#2E7D32" strokeWidth="0.8" />
        <path d="M30 18 C30 8, 12 12, 6 8" fill="none" stroke="#4DD0E1" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M14 25 H24 M14 29 H24" stroke="#546E7A" strokeWidth="1.2" />
      </svg>
    )
  }
  if (kind === 'glider1' || kind === 'glider2') {
    const a = kind === 'glider1'
    return (
      <svg {...common}>
        <rect x="32" y="9" width="2.4" height="9" fill="#90A4AE" />
        <rect x="30.4" y="7" width="5.6" height="6" rx="1" fill="#ECEFF1" stroke="#78909C" strokeWidth="0.8" />
        <rect x="12" y="18" width="40" height="15" rx="4" fill={a ? '#F57C2E' : '#3B8FE0'} stroke={a ? '#8E2A06' : '#0D3A72'} strokeWidth="1.2" />
        <text x="32" y="29" textAnchor="middle" fontSize="10" fontWeight="900" fill="#fff">{a ? 'A' : 'B'}</text>
      </svg>
    )
  }
  if (kind === 'gate1' || kind === 'gate2') {
    return (
      <svg {...common}>
        <rect x="14" y="8" width="32" height="5" rx="1.5" fill="#2E3942" />
        <rect x="14" y="20" width="32" height="4.5" rx="1.5" fill="#2E3942" />
        <rect x="16" y="11" width="5" height="27" rx="1.5" fill="#607D8B" />
        <rect x="8" y="36" width="20" height="4" rx="1.5" fill="#37474F" />
        <line x1="40" y1="13" x2="40" y2="20" stroke="#FF1744" strokeWidth="1.6" />
        <circle cx="38" cy="10.5" r="1.8" fill="#FF5252" />
      </svg>
    )
  }
  return (
    <svg {...common}>
      <rect x="12" y="7" width="40" height="30" rx="4" fill="#B0BEC5" stroke="#546E7A" strokeWidth="1.2" />
      <rect x="16" y="12" width="32" height="21" rx="2" fill="#0B3528" />
      <text x="32" y="21" textAnchor="middle" fontSize="7" fontWeight="800" fill="#6BFFB0" fontFamily="monospace">20.0</text>
      <text x="32" y="30" textAnchor="middle" fontSize="7" fontWeight="800" fill="#6BFFB0" fontFamily="monospace">16.7</text>
    </svg>
  )
}

/* ---------------- 画布绘制 ---------------- */
function drawBanner(ctx, L, title, sub) {
  const y0 = L.top + 48 // 让开左上角「动手任务」标签
  rr(ctx, L.left + 14, y0, L.W - 28, 46, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.96)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, title, L.left + 28, y0 + 16, { color: '#263238', fs: 13.2, weight: 900 })
  if (sub) txt(ctx, sub, L.left + 28, y0 + 33, { color: C_ORANGE, fs: 9.8, weight: 800 })
}

function activeGateAt(run, t) {
  if (!run) return 0
  for (let i = 0; i < run.events.length; i += 1) {
    const e = run.events[i]
    if (e.kind === 'gate' && Math.abs(t - e.t) <= 0.028) return e.gate
  }
  return 0
}

function drawScene(ctx, L, S, clock) {
  const G = mGeom(L)
  const pair = pairById(S.pairId) || PAIRS[1]

  /* ---------- 装配阶段 ---------- */
  if (S.phase === 'build') {
    drawEnergyRoom(ctx, L)
    const parts = {}
    ORDER.forEach((k) => { parts[k] = !!S.installed[k] })
    drawMomentumApparatus(ctx, L, {
      parts, air: false, clock, x1m: undefined, x2m: undefined,
      m1G: pair.m1G, m2G: pair.m2G, type: S.type, pulses: { g1: [], g2: [] },
    })
    const next = ORDER.find((k) => !S.installed[k])
    const n = ORDER.filter((k) => S.installed[k]).length
    if (next) {
      const box = mGhostBox(L, next)
      const pulse = 0.55 + 0.45 * Math.sin(clock * 4)
      ctx.save()
      ctx.setLineDash([7, 5])
      ctx.lineDashOffset = -((clock * 16) % 12)
      rr(ctx, box.x, box.y, box.w, box.h, 9)
      ctx.fillStyle = `rgba(255,152,0,${0.08 + 0.07 * pulse})`; ctx.fill()
      ctx.strokeStyle = `rgba(230,81,0,${0.62 + 0.33 * pulse})`; ctx.lineWidth = 2.2; ctx.stroke()
      ctx.restore()
      // 标签药丸：优先放框右侧，不够放左侧，再不够放框上方
      const label = `点这里安装：${M_PART_NAME[next]}`
      ctx.save()
      ctx.font = `800 9.6px ${FONT}`
      const tw = ctx.measureText(label).width + 20
      let lx = box.x + box.w + 8
      let ly = Math.max(L.top + 104, box.y + 2)
      if (lx + tw > L.right - 10) {
        const lxL = box.x - tw - 8
        if (lxL >= L.left + 8) lx = lxL
        else { lx = Math.max(L.left + 8, box.x); ly = Math.max(L.top + 104, box.y - 26) }
      }
      rr(ctx, lx, ly, tw, 22, 11)
      ctx.fillStyle = 'rgba(255,243,224,0.97)'; ctx.fill()
      ctx.strokeStyle = '#FB8C00'; ctx.lineWidth = 1.1; ctx.stroke()
      ctx.restore()
      txt(ctx, label, lx + tw / 2, ly + 11.5, { color: '#E65100', fs: 9.6, weight: 800, align: 'center' })
    }
    drawBanner(ctx, L, `🧰 装配器材（${n}/${ORDER.length}）`, next ? `下一件：${INFO[next].name} — ${INFO[next].tip}` : '器材齐了')
    drawEStatus(ctx, L, S.msg, S.tone)
    return
  }

  /* ---------- 运行阶段 ---------- */
  const run = S.run
  const moving = S.sub === 'moving'
  const stopped = S.sub === 'stopped'
  const t = stopped ? (run ? run.tEnd : 0) : S.simT
  const st = run && (moving || stopped) ? stateAt(run, t) : { x1: 0.10, v1: 0, x2: 0.52, v2: 0 }
  const pulses = run && (moving || stopped) ? pulsesUntil(run, t) : { g1: [], g2: [] }
  const gateOn = moving ? activeGateAt(run, t) : 0
  const stuckNow = !!(run && run.stuck && (moving || stopped) && t >= run.tCol)

  drawEnergyRoom(ctx, L)
  drawMomentumApparatus(ctx, L, {
    parts: { track: true, pump: true, glider1: true, glider2: true, gate1: true, gate2: true, timer: true },
    air: S.air, clock,
    x1m: st.x1, x2m: st.x2, m1G: pair.m1G, m2G: pair.m2G,
    type: S.type, stuck: stuckNow, pulses, activeGate: gateOn,
    hintPush: S.sub === 'air',
  })
  // 碰撞闪光（碰撞瞬间 ±0.06 s）
  if (moving && run && Math.abs(t - run.tCol) < 0.06) {
    const cx = G.px(0.40 + 0.06)
    const a = 1 - Math.abs(t - run.tCol) / 0.06
    const g = ctx.createRadialGradient(cx, 88, 1, cx, 88, 26)
    g.addColorStop(0, `rgba(255,241,118,${0.85 * a})`); g.addColorStop(1, 'rgba(255,241,118,0)')
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, 88, 26, 0, Math.PI * 2); ctx.fill()
    txt(ctx, '碰撞！', cx, 30, { color: '#FFE082', fs: 10.5, weight: 900, align: 'center' })
  }

  /* ----- 右侧读数栏 ----- */
  const px = G.panelX
  const pw = G.panelW
  let y = L.top + 16
  rr(ctx, px, y, pw, 42, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.96)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, '📊 实时读数', px + 12, y + 14, { color: '#263238', fs: 11.4, weight: 900 })
  txt(ctx, `${S.type === 'elastic' ? '弹性 · 弹簧片' : '非弹性 · 粘合'}｜${pair.m1G} g → ${pair.m2G} g`, px + pw - 10, y + 14, { color: S.type === 'elastic' ? C_TEAL : C_PURPLE, fs: 8.6, weight: 800, align: 'right' })
  txt(ctx, `挡光片 d = ${(FLAG_W * 100).toFixed(2)} cm · v = d / Δt · 两门相距 48 cm`, px + 12, y + 30, { color: '#78909C', fs: 8.4, weight: 700 })
  y += 50
  const pAfterShown = stopped && run
  y = drawECards(ctx, px, y, pw, [
    { label: '碰前总动量 p前', value: `${((pair.m1G / 1000) * 0.5).toFixed(3)} kg·m/s`, color: C_BLUE, sub: 'm₁v₁' },
    { label: '碰后总动量 p后', value: pAfterShown ? `${run.pAfter.toFixed(3)} kg·m/s` : '—', color: C_ORANGE, sub: pAfterShown ? 'm₁v₁′+m₂v₂′' : '待读数' },
    { label: '相对误差', value: pAfterShown ? `${run.errPct >= 0 ? '+' : ''}${run.errPct.toFixed(2)}%` : '—', color: pAfterShown ? (run.pass ? C_GREEN : C_RED) : '#90A4AE', sub: `允许 ±${TOL_PCT}%` },
    { label: '动能损失', value: pAfterShown ? `${run.ekLossPct.toFixed(1)}%` : '—', color: S.type === 'elastic' ? C_TEAL : C_PURPLE, sub: S.type === 'elastic' ? '弹性≈守恒' : '非弹性减少' },
  ])
  y += 8
  drawMCompare(ctx, px, y, pw, { run: pAfterShown ? run : null, pass: pAfterShown && run.pass })
  y += 72
  // 操作顺序卡（高度按行数算，不写死）
  const steps = [
    '① 选碰撞类型与质量组合（默认 弹性 300↔200 g）',
    '② 点「💨 打开气源」：气垫把滑块托起（无摩擦）',
    '③ 点「👆 轻推滑块 A」：过门 1 → 碰撞 → 碰后过门读数',
    '④ 点「📌 计算并记录」→ 换组合测 ≥ 3 组 → 得出结论',
  ]
  const stepLH = 12.4
  const stepH = 16 + steps.length * stepLH + 6
  rr(ctx, px, y, pw, stepH, 11)
  ctx.fillStyle = 'rgba(255,248,231,0.95)'; ctx.fill()
  ctx.strokeStyle = '#FFE0A3'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, '🧭 操作顺序', px + 12, y + 15, { color: '#8A5A00', fs: 9.6, weight: 900 })
  const activeStep = S.sub === 'idle' ? 0 : S.sub === 'air' ? 1 : moving ? 2 : 3
  steps.forEach((ln, i) => {
    const on2 = i === activeStep
    txt(ctx, ln, px + 12, y + 15 + (i + 1) * stepLH - 1.4, { color: on2 ? '#E65100' : '#A1887F', fs: 8.6, weight: on2 ? 900 : 700 })
  })
  y += stepH + 8
  // 记录表卡
  const passN = S.records.filter((r) => r.pass).length
  const rowH = 22
  const recH = 20 + Math.max(1, S.records.length) * rowH + 6
  rr(ctx, px, y, pw, recH, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.96)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, '📋 记录表', px + 12, y + 13, { color: '#263238', fs: 9.8, weight: 900 })
  txt(ctx, `合格 ${passN} / 需 ${MIN_TRIALS} 组`, px + pw - 10, y + 13, { color: passN >= MIN_TRIALS ? C_GREEN : C_ORANGE, fs: 8.6, weight: 800, align: 'right' })
  if (!S.records.length) {
    txt(ctx, '还没有记录：碰后点「📌 计算并记录」', px + 12, y + 31, { color: '#90A4AE', fs: 8.6, weight: 700 })
  } else {
    S.records.forEach((r, i) => {
      const ry = y + 22 + i * rowH
      rr(ctx, px + 7, ry, pw - 14, rowH - 3, 6)
      ctx.fillStyle = r.pass ? 'rgba(232,245,233,0.92)' : 'rgba(255,235,238,0.92)'; ctx.fill()
      ctx.strokeStyle = r.pass ? '#C8E6C9' : '#FFCDD2'; ctx.lineWidth = 0.9; ctx.stroke()
      const tn = r.type === 'elastic' ? '弹性' : '非弹性'
      txt(ctx, `#${i + 1} ${tn} ${r.m1G}→${r.m2G} g ｜ p后 ${r.pAfter.toFixed(3)} ｜ 误差 ${r.errPct >= 0 ? '+' : ''}${r.errPct.toFixed(2)}% ${r.pass ? '✓' : '✗'}`, px + 12, ry + (rowH - 3) / 2, { color: r.pass ? '#1B5E20' : C_RED, fs: 7.7, weight: 800, font: MONO })
    })
  }

  drawEStatus(ctx, L, S.msg, S.tone)
  txt(ctx, `3 px/cm · 导轨 1.20 m · 滑块 12 cm · 挡光片 d = 1.00 cm · 1× 真实时间`, L.right - 14, L.bottom - 44, { color: '#B0BEC5', fs: 7.8, weight: 700, align: 'right' })
}

/* ================================================================== */
/* React 组件                                                          */
/* ================================================================== */
export default function NbMomentumLab() {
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
  const LRef = useRef(momentumLayout(760, 540))
  const animRef = useRef(0)
  const lastKey = useRef('')
  const firedRef = useRef('')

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
        const el = Math.max(0, clock - S.t0)
        const run = S.run
        // 过门 / 碰撞音效（每个事件只响一次）
        run.events.forEach((e, i) => {
          const key = `${run.m1G}-${run.m2G}-${run.type}-${i}-${Math.round(S.t0 * 100)}`
          if (el >= e.t && el < e.t + 0.25 && firedRef.current !== key) {
            firedRef.current = key
            if (e.kind === 'collision') clack(); else gateBlip()
          }
        })
        if (el >= run.tEnd) {
          S.simT = run.tEnd
          S.sub = 'stopped'
          const okTxt = run.pass ? '合格 ✓' : `超过 ${TOL_PCT}% ✗`
          S.tone = run.pass ? 'ok' : 'warn'
          S.msg = `碰撞完成：碰后总动量 ${run.pAfter.toFixed(3)} kg·m/s，与碰前相差 ${run.errPct >= 0 ? '+' : ''}${run.errPct.toFixed(2)}%（${okTxt}）。点「📌 计算并记录」。`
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
        const layout = momentumLayout(w, h)
        LRef.current = layout
        const sc = layout.k * dpr
        ctx.save()
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        ctx.setTransform(sc, 0, 0, sc, canvas.width / 2, canvas.height / 2)
        drawScene(ctx, layout, S, clock)
        ctx.restore()
      }
      const bucket = S.sub === 'moving' ? Math.floor(S.simT * 100) : 0
      const key = `${S.phase}|${Object.values(S.installed).filter(Boolean).length}|${S.type}|${S.pairId}|${S.air ? 1 : 0}|${S.sub}|${bucket}|${S.records.length}|${S.concluded ? 1 : 0}|${S.msg}`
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
  function installPart(k) {
    const s = S_.current
    if (s.phase !== 'build') return
    const nextPart = ORDER.find((x) => !s.installed[x])
    if (k !== nextPart) {
      s.tone = 'warn'
      s.msg = `「${INFO[k].name}」先等等：要先装「${INFO[nextPart].name}」（第 ${ORDER.indexOf(nextPart) + 1} 个）。`
      tickSound(); bump(); return
    }
    s.installed[k] = true
    s.tone = 'info'
    s.msg = `已装好「${INFO[k].name}」：${INFO[k].tip}。`
    tickSound()
    if (ORDER.every((x) => s.installed[x])) {
      s.phase = 'run'
      s.sub = 'idle'
      s.air = false
      s.tone = 'warn'
      s.msg = '七件器材装好了！先选碰撞类型和质量组合（默认 弹性 300 g ↔ 200 g）→ 点「💨 打开气源」→ 再点「👆 轻推滑块 A」。'
    }
    bump()
  }
  function installNext() {
    const n = ORDER.find((x) => !S_.current.installed[x])
    if (n) installPart(n)
  }

  function resetRunState(s) {
    s.run = null
    s.simT = 0
    s.t0 = s.clock
    s.sub = s.air ? 'air' : 'idle'
  }

  function setType(t) {
    const s = S_.current
    if (s.phase !== 'run') return
    if (s.sub === 'moving') {
      s.tone = 'warn'; s.msg = '本次碰撞还没跑完：等碰后读数结束（或点「↻ 再碰撞一次」）再换类型。'
      tickSound(); bump(); return
    }
    if (t === s.type) return
    s.type = t
    resetRunState(s)
    const p = pairById(s.pairId)
    s.tone = 'info'
    s.msg = t === 'elastic'
      ? `换成弹性碰撞（碰端装缓冲弹簧片）：${p.m1G} g 撞 ${p.m2G} g，碰后各自分开。`
      : `换成完全非弹性碰撞（碰端尼龙搭扣）：${p.m1G} g 撞 ${p.m2G} g，碰后粘在一起同速前进。`
    tickSound(); bump()
  }

  function setPair(id) {
    const s = S_.current
    if (s.phase !== 'run') return
    if (s.sub === 'moving') {
      s.tone = 'warn'; s.msg = '本次碰撞还没跑完：等碰后读数结束再换质量组合。'
      tickSound(); bump(); return
    }
    if (id === s.pairId) return
    const p = pairById(id)
    if (!p) return
    s.pairId = id
    resetRunState(s)
    s.tone = 'info'
    s.msg = `换成滑块 A ${p.m1G} g、滑块 B ${p.m2G} g${s.type === 'elastic' ? '（弹性）' : '（粘合）'}：${p.m1G > p.m2G ? 'A 碰后继续向右，B 先过门 2、A 慢慢跟上' : p.m1G === p.m2G ? '等质量弹性碰撞：A 停住、B 以接近原速前进' : 'A 碰后反弹向左过门 1（速度取负），B 过门 2'}。`
    tickSound(); bump()
  }

  function onAir() {
    const s = S_.current
    if (s.phase !== 'run') return
    if (s.sub === 'moving') {
      s.tone = 'warn'; s.msg = '碰撞进行中：别动气源，等碰后读数结束。'
      tickSound(); bump(); return
    }
    unlockAudio()
    if (!s.air) {
      s.air = true
      if (s.sub === 'idle') s.sub = 'air'
      s.tone = 'ok'
      s.msg = '气源已打开：轨面气孔喷气，两只滑块被气垫托起（近似无摩擦）。可以点「👆 轻推滑块 A」。'
      beep(660, 0.08, 0.05)
    } else {
      s.air = false
      if (s.sub === 'air') s.sub = 'idle'
      s.tone = 'info'
      s.msg = '气源已关闭：滑块落回轨面。未通气时滑块与导轨摩擦大，不能做碰撞实验。'
      tickSound()
    }
    bump()
  }

  function onPush() {
    const s = S_.current
    if (s.phase !== 'run') return
    if (s.sub === 'moving') return
    if (!s.air) {
      s.tone = 'err'
      s.msg = '先打开气源！未通气时滑块压在导轨上，摩擦很大：碰前后总动量会明显不相等。'
      tickSound(); bump(); return
    }
    if (s.sub === 'stopped' && s.run) {
      // 已测完：再推一次视为重做本次
      s.run = null
      s.simT = 0
    }
    unlockAudio()
    const p = pairById(s.pairId)
    s.run = simulateRun({ m1G: p.m1G, m2G: p.m2G, type: s.type })
    s.sub = 'moving'
    s.t0 = s.clock
    s.simT = 0
    s.tone = 'info'
    s.msg = `轻推滑块 A：过门 1 记下 Δt₁ = 20.0 ms（v₁ = 0.500 m/s）→ 撞上静止的滑块 B → 碰后各过门读 Δt…`
    beep(880, 0.05, 0.05, 'triangle')
    bump()
  }

  function onAgain() {
    const s = S_.current
    if (s.phase !== 'run' || s.sub === 'moving') return
    resetRunState(s)
    s.tone = 'info'
    s.msg = '已复位到起点：可以换碰撞类型或质量组合，也可以直接再点「👆 轻推滑块 A」再测一次。'
    tickSound(); bump()
  }

  function onRecord() {
    const s = S_.current
    if (s.phase !== 'run' || s.sub !== 'stopped' || !s.run) return
    const r = s.run
    const rec = {
      pairId: s.pairId, type: s.type, m1G: r.m1G, m2G: r.m2G,
      dt1Ms: r.dt1Ms, dtPost1Ms: r.dtPost1Ms, dtPost2Ms: r.dtPost2Ms,
      v1Pre: r.v1Pre, v1Post: r.v1Post, v2Post: r.v2Post,
      pBefore: r.pBefore, pAfter: r.pAfter, errPct: r.errPct, pass: r.pass,
      ekLossPct: r.ekLossPct,
    }
    const res = addTrial(s.records, rec)
    if (!res.added) {
      s.tone = 'warn'
      s.msg = '这一组（质量组合 + 碰撞类型）已经记录过了，不重复计数：换一组质量或碰撞类型再测。'
      tickSound(); bump(); return
    }
    s.records = res.records
    const n = s.records.length
    s.tone = rec.pass ? 'ok' : 'warn'
    s.msg = rec.pass
      ? `已记录第 ${n} 组：${rec.type === 'elastic' ? '弹性' : '非弹性'} ${rec.m1G}→${rec.m2G} g，误差 ${rec.errPct >= 0 ? '+' : ''}${rec.errPct.toFixed(2)}% ✓ 合格。换一组再测（合格 ${concludeMomentum(s.records).passN}/${MIN_TRIALS}）。`
      : `已记录第 ${n} 组：误差 ${rec.errPct.toFixed(2)}% 超过 ±${TOL_PCT}% ✗，不计入合格数；重做或换组合。`
    if (rec.pass) dingSound(); else tickSound()
    bump()
  }

  function onConclude() {
    const s = S_.current
    if (s.phase !== 'run') return
    unlockAudio()
    const c = concludeMomentum(s.records)
    if (c.done) {
      s.concluded = true
      s.tone = 'ok'
      s.msg = `✓ ${c.msg}（共 ${s.records.length} 组记录，合格 ${c.passN} 组）`
      dingSound()
    } else {
      s.tone = 'warn'
      s.msg = `还不能下结论：${c.msg}`
      tickSound()
    }
    bump()
  }

  function resetAll() {
    S_.current = initState()
    firedRef.current = ''
    lastKey.current = ''
    bump()
  }

  /* ---------------- 派生显示 ---------------- */
  const s = S_.current
  const pair = pairById(s.pairId) || PAIRS[1]
  const nextPart = ORDER.find((k) => !s.installed[k])
  const moving = s.sub === 'moving'
  const stopped = s.sub === 'stopped'
  const concl = concludeMomentum(s.records)

  let statusHeading = '装配中'
  let stepTone = C_BLUE
  if (s.phase === 'run') {
    if (s.sub === 'idle') { statusHeading = s.air ? '待轻推滑块 A' : '待打开气源'; stepTone = C_ORANGE }
    else if (s.sub === 'air') { statusHeading = '气源已开 · 待轻推滑块 A'; stepTone = C_ORANGE }
    else if (s.sub === 'moving') { statusHeading = '碰撞进行中…'; stepTone = C_BLUE }
    else { statusHeading = '读数完成 · 待记录'; stepTone = C_GREEN }
  }

  const run = s.run
  const htmlRead = [
    { k: 'p前', label: '碰前 p前', val: `${((pair.m1G / 1000) * 0.5).toFixed(3)}`, sub: 'kg·m/s', color: C_BLUE },
    { k: 'p后', label: '碰后 p后', val: stopped && run ? run.pAfter.toFixed(3) : '—', sub: stopped && run ? 'kg·m/s' : '待读数', color: C_ORANGE },
    { k: '误差', label: '误差', val: stopped && run ? `${run.errPct >= 0 ? '+' : ''}${run.errPct.toFixed(2)}%` : '—', sub: `允许 ±${TOL_PCT}%`, color: stopped && run ? (run.pass ? C_GREEN : C_RED) : '#90A4AE' },
    { k: '动能', label: 'ΔEk 损失', val: stopped && run ? `${run.ekLossPct.toFixed(1)}%` : '—', sub: s.type === 'elastic' ? '近似守恒' : '动能减少', color: s.type === 'elastic' ? C_TEAL : C_PURPLE },
  ]

  const already = !!run && s.records.some((r) => r.key === `${s.pairId}|${s.type}`)
  const recDisabled = !stopped
  const slideDisabled = moving
  const airDisabled = moving
  const againDisabled = moving

  const conclusionView = (() => {
    if (s.concluded && concl.done) {
      return {
        tone: 'ok',
        head: '结论：',
        text: `${concl.msg}\n共 ${s.records.length} 组记录（合格 ${concl.passN} 组）：碰前 p前 = m₁v₁ + m₂v₂，碰后 p后 = m₁v₁′ + m₂v₂′，两者在 ±${TOL_PCT}% 内相等。动量是矢量（反弹取负）；弹性碰撞动能也近似守恒，非弹性碰撞动能减少但动量仍守恒。`,
      }
    }
    return {
      tone: 'part',
      head: '还不能下结论：',
      text: `${concl.msg}。已合格 ${concl.passN} 组，目标 ≥ ${MIN_TRIALS} 组（每组 = 一种质量组合 × 一种碰撞类型）。`,
    }
  })()

  const tipText = `气垫导轨已调平，气源打开后残余阻力与挡光片空气阻力合并为每只滑块 F = 0.0008 N（方向与运动方向相反）。挡光片宽 d = 1.00 cm，计时器读挡光时间 Δt（0.1 ms 取整），v = d/Δt；轻推 A 过门 1 时 v₁ = 0.500 m/s（Δt₁ = 20.0 ms）。碰后 B 先过门 2，A 视质量关系：反弹向左过门 1（速度取负）/ 停住（v₁′ = 0）/ 继续向右过门 2；完全非弹性时两滑块粘合，总质量 m₁ + m₂，只过一次门 2。|误差| = |p′ − p|/p ≤ ${TOL_PCT}% 记合格，需 ${MIN_TRIALS} 组不同「质量组合 × 碰撞类型」的合格记录。画面为 1× 真实时间（不慢放），碰后滑块过门后由手轻挡减速停下。`

  return (
    <div className="res" style={{ ...styles.wrap, ...(compact && portrait ? styles.wrapStack : null) }}>
      <div className="res-canvas" style={{ ...styles.pane, ...(compact && portrait ? styles.paneStack : null) }}>
        <div style={styles.canvasWrap}>
          <canvas ref={canvasRef} style={styles.canvas} />
        </div>
      </div>

      <aside className="res-bench" style={{ ...styles.bench, ...(compact ? (portrait ? styles.benchStack : styles.benchCompact) : null) }}>
        <div style={styles.benchHead}>
          <span style={{ ...styles.benchTitle, ...(compact ? { fontSize: 11.4 } : null) }}>{compact ? '⚙️ 探究动量守恒' : '🧰 探究动量守恒定律'}</span>
          <span style={styles.benchSub}>{s.phase === 'build' ? '自己动手 · 装配 7 件' : '气垫导轨 · 两光电门'}</span>
        </div>

        {s.phase === 'build' && (
          <>
            <div style={{ ...styles.palGrid, ...(compact ? { gap: 4, gridTemplateColumns: '1fr 1fr 1fr' } : null) }}>
              {ORDER.map((k) => {
                const pi = INFO[k]
                const on = !!s.installed[k]
                const isNext = !on && k === nextPart
                const base = compact ? (on ? styles.palCardOnSmall : styles.palCardSmall) : (on ? styles.palCardOn : styles.palCard)
                return (
                  <button
                    key={k} type="button" data-part={k}
                    className={`res-part${on ? ' is-on' : ''}${isNext ? ' is-next' : ''}`}
                    style={{ ...base, ...(isNext ? styles.palCardNext : null) }}
                    onClick={() => installPart(k)}
                    title={`${pi.name}：${pi.tip}`}
                  >
                    <PartThumb kind={k} small={compact} />
                    <span style={styles.palName}>{pi.name}{on ? ' ✓' : ''}</span>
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
              ▶ 装 下一件：{nextPart ? INFO[nextPart].name : '（已装齐）'}
            </button>
          </>
        )}

        <div style={{ ...styles.statusBox, ...(compact ? { padding: '5px 7px', fontSize: 9.5, lineHeight: 1.5, gap: 1 } : null) }} data-role="status">
          <b style={{ color: stepTone, fontSize: compact ? 10.5 : 11 }}>{statusHeading}</b>
          <span style={{ color: '#546E7A', lineHeight: 1.55 }}>{s.msg}</span>
        </div>

        {s.phase === 'run' && (
          <>
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>💥 碰撞类型</span>
                <b style={{ ...styles.ctlVal, color: s.type === 'elastic' ? C_TEAL : C_PURPLE, ...(compact ? { fontSize: 9 } : null) }}>{s.type === 'elastic' ? '碰后分开' : '碰后粘合'}</b>
              </div>
              <div style={styles.btnRow}>
                {TYPES.map((ty) => {
                  const on = s.type === ty.id
                  return (
                    <button
                      key={ty.id} type="button" data-act="type" data-val={ty.id}
                      className={`res-sample${on ? ' is-on' : ''}`}
                      style={{ ...styles.surfBtn, ...(on ? (ty.id === 'elastic' ? styles.surfOnT : styles.surfOnP) : null), ...(compact ? { fontSize: 9.2, padding: '4px 2px' } : null) }}
                      onClick={() => setType(ty.id)}
                      title={`${ty.name}：${ty.sub}`}
                    >
                      {ty.id === 'elastic' ? '弹性·弹簧片' : '非弹性·粘合'}
                    </button>
                  )
                })}
              </div>
              <div style={{ ...styles.ctlHead, marginTop: 2 }}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>⚖️ 质量组合（A ↔ B）</span>
                <b style={{ ...styles.ctlVal, color: C_BLUE, ...(compact ? { fontSize: 9.2 } : null) }}>{pair.m1G} g ↔ {pair.m2G} g</b>
              </div>
              <div style={styles.btnRow}>
                {PAIRS.map((p) => {
                  const on = s.pairId === p.id
                  return (
                    <button
                      key={p.id} type="button" data-act="pair" data-val={p.id}
                      className={`res-sample${on ? ' is-on' : ''}`}
                      style={{ ...styles.surfBtn, ...(on ? styles.surfOnO : null), ...(compact ? { fontSize: 9, padding: '4px 1px' } : null) }}
                      onClick={() => setPair(p.id)}
                      title={`滑块 A ${p.m1G} g、滑块 B ${p.m2G} g`}
                    >
                      {p.m1G}–{p.m2G} g
                    </button>
                  )
                })}
              </div>
            </div>

            <button
              type="button" className="res-primary res-start" data-act="air" disabled={airDisabled}
              style={{
                ...styles.actBtn,
                ...(airDisabled ? styles.actBtnDim : (s.air ? { borderColor: '#00838F', background: '#E0F7FA', color: '#006064' } : { borderColor: '#1E88E5', background: '#E3F2FD', color: '#0D47A1' })),
                ...(compact ? { padding: '5px 4px', fontSize: 10.4 } : null),
              }}
              onClick={onAir}
            >
              {s.air ? '💨 气源已开（点此关闭）' : '💨 打开气源'}
            </button>

            <button
              type="button" className="res-primary res-start res-drive" data-act="push" disabled={slideDisabled}
              style={{ ...styles.actBtn, ...(slideDisabled ? styles.actBtnDim : { borderColor: '#FB8C00', background: '#FFF3E0', color: '#E65100' }), ...(compact ? { padding: '6px 4px', fontSize: 10.6 } : null) }}
              onClick={onPush}
            >
              {moving ? '⏳ 碰撞进行中…' : stopped ? '↻ 再推一次 A（重测本组）' : '👆 轻推滑块 A'}
            </button>

            <button
              type="button" className="res-primary res-start" data-act="record" disabled={recDisabled}
              style={{ ...styles.actBtn, ...(recDisabled ? styles.actBtnDim : (already ? { borderColor: '#00897B', background: '#E0F2F1', color: '#00695C' } : { borderColor: '#2E7D32', background: '#E8F5E9', color: '#1B5E20' })), ...(compact ? { padding: '5px 4px', fontSize: 10.4 } : null) }}
              onClick={onRecord}
            >
              {already ? '✓ 本组已记录（换组合再测）' : '📌 计算并记录'}
            </button>

            <div className="res-readrow" style={{ ...styles.readRow, ...(compact ? { gridTemplateColumns: '1fr 1fr', gap: 3 } : null) }}>
              {htmlRead.map((c) => (
                <div key={c.k} data-read={c.k} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8 } : null) }}>
                  <span>{c.label}</span>
                  <b style={{ color: c.color, fontSize: compact ? 9.4 : 10.4, fontFamily: MONO }}>{c.val}</b>
                  <em style={{ fontStyle: 'normal', fontSize: compact ? 7.4 : 7.8, color: '#90A4AE' }}>{c.sub}</em>
                </div>
              ))}
            </div>

            <button
              type="button" className="res-primary res-start" data-act="again"
              style={{ ...styles.actBtn, ...(againDisabled ? styles.actBtnDim : null), ...(compact ? { padding: '5px 4px', fontSize: 10 } : null) }}
              onClick={onAgain}
            >
              ↻ 再碰撞一次（回到起点）
            </button>

            {s.records.length > 0 && (
              <div style={styles.records} data-role="records">
                <div style={styles.recTitle}>📋 记录表（{s.records.length} 组 · 合格 {concl.passN} · 目标 ≥ {MIN_TRIALS}）</div>
                {s.records.map((r, i) => (
                  <div key={r.key} style={styles.recRow}>
                    <b style={{ color: r.pass ? C_TEAL : C_RED }}>#{i + 1} {r.type === 'elastic' ? '弹性' : '非弹性'} {r.m1G}→{r.m2G} g｜p后 {r.pAfter.toFixed(3)}｜误差 {r.errPct >= 0 ? '+' : ''}${r.errPct.toFixed(2)}% {r.pass ? '✓' : '✗'}</b>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button" className="res-primary res-start res-drive" data-act="conclude"
              style={{ ...styles.actBtn, ...(compact ? { padding: '5px 4px', fontSize: 10.4 } : null) }}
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
/* 样式（与 NbEnergyLab / NbUniformAccelLab 同一套实验台外观）          */
/* ================================================================== */
const styles = {
  wrap: { display: 'flex', width: '100%', height: '100%', minHeight: 0, background: '#F4F7FA' },
  wrapStack: { flexDirection: 'column', overflowY: 'auto' },
  pane: { flex: '1 1 auto', minWidth: 0, minHeight: 0, position: 'relative', background: '#F4F7FA', display: 'flex', alignItems: 'center', justifyContent: 'center' },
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
  benchHead: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 6 },
  benchTitle: { fontSize: 13.5, fontWeight: 800, color: '#263238', whiteSpace: 'nowrap' },
  benchSub: { fontSize: 9.2, color: '#90A4AE', whiteSpace: 'nowrap', flexShrink: 0 },
  palGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 },
  palCard: {
    display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 1, border: '1px solid #DDE5ED', background: '#FAFCFE',
    color: '#37474F', borderRadius: 8, padding: '4px 5px 4px', fontSize: 10.5, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit', lineHeight: 1.25,
  },
  palCardOn: {
    display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 1, border: '1px solid #A5D6A7', background: '#F1F8E9',
    color: '#2E7D32', borderRadius: 8, padding: '4px 5px 4px', fontSize: 10.5, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit', lineHeight: 1.25,
  },
  palCardSmall: {
    display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 0, border: '1px solid #DDE5ED', background: '#FAFCFE',
    color: '#37474F', borderRadius: 7, padding: '2px 3px 1px', fontSize: 8.8, lineHeight: 1.12, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit',
  },
  palCardOnSmall: {
    display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 0, border: '1px solid #A5D6A7', background: '#F1F8E9',
    color: '#2E7D32', borderRadius: 7, padding: '2px 3px 1px', fontSize: 8.8, lineHeight: 1.12, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit',
  },
  palCardNext: { border: '1px solid #FFB74D', background: '#FFF8EF', boxShadow: '0 0 0 2px rgba(255,152,0,0.16)' },
  palBadge: {
    position: 'absolute', right: -4, top: -8, background: '#FB8C00', color: '#fff', fontStyle: 'normal', fontSize: 9, fontWeight: 800,
    padding: '1px 6px', borderRadius: 8, whiteSpace: 'nowrap', boxShadow: '0 2px 6px rgba(0,0,0,0.18)',
  },
  palName: { textAlign: 'center', whiteSpace: 'nowrap' },
  startBtn: {
    width: '100%', border: '2px solid #E65100', background: 'linear-gradient(180deg, #FFB74D, #FB8C00)', color: '#fff', borderRadius: 10,
    padding: '10px 6px', fontSize: 13, fontWeight: 900, cursor: 'pointer', fontFamily: 'inherit',
    boxShadow: '0 4px 14px rgba(251,140,0,0.45)', flexShrink: 0, textShadow: '0 1px 2px rgba(120,50,0,0.35)',
  },
  statusBox: {
    background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '6px 8px', fontSize: 10.2,
    lineHeight: 1.55, display: 'flex', flexDirection: 'column', gap: 2,
  },
  ctlBox: { display: 'flex', flexDirection: 'column', gap: 5, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '5px 7px 6px' },
  ctlHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  ctlLabel: { fontSize: 10.2, fontWeight: 800, color: '#37474F', whiteSpace: 'nowrap' },
  ctlVal: { fontSize: 10.2, fontWeight: 800, whiteSpace: 'nowrap', fontFamily: MONO },
  btnRow: { display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap', rowGap: 4 },
  actBtn: {
    width: '100%', borderWidth: 1.5, borderStyle: 'solid', borderColor: '#FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8,
    padding: '7px 4px', fontSize: 11.4, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', lineHeight: 1.3, flexShrink: 0,
  },
  surfBtn: {
    flex: '1 1 40%', border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 8, padding: '6px 4px', fontSize: 10.6,
    fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  },
  surfOnO: { border: '1.5px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 800 },
  surfOnT: { border: '1.5px solid #00897B', background: '#E0F2F1', color: '#00695C', fontWeight: 800 },
  surfOnP: { border: '1.5px solid #6A1B9A', background: '#F3E5F5', color: '#4A148C', fontWeight: 800 },
  actBtnDim: { opacity: 0.55, cursor: 'default' },
  readRow: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 },
  readCard: { display: 'flex', flexDirection: 'column', gap: 1, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '4px 5px', fontSize: 8.2, color: '#78909C', minWidth: 0 },
  records: { display: 'flex', flexDirection: 'column', gap: 3, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '5px 7px', fontSize: 8.2, color: '#455A64', lineHeight: 1.5, fontFamily: MONO },
  recTitle: { fontWeight: 800, color: '#37474F', fontSize: 9.2, fontFamily: 'inherit' },
  recRow: { borderTop: '1px dashed #E0E7EE', paddingTop: 3, wordBreak: 'break-all' },
  tipBox: { fontSize: 9.2, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8, padding: '5px 8px', lineHeight: 1.55 },
  conclusion: { borderRadius: 8, padding: '6px 8px', fontSize: 10.2, lineHeight: 1.6, whiteSpace: 'pre-wrap' },
  concOk: { background: '#F1F8E9', border: '1px solid #A5D6A7', color: '#33691E' },
  concPart: { background: '#FFF8E1', border: '1px solid #FFE082', color: '#6A4A12' },
  resetBtn: { width: '100%', border: '1px solid #CFD8DC', background: '#fff', color: '#546E7A', borderRadius: 8, padding: '6px 6px', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0 },
}