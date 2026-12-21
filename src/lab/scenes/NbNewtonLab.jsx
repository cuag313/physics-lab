/**
 * NbNewtonLab.jsx — Tab2「自己动手」验证牛顿第二定律（探究加速度与力、质量的关系）
 * 力学 · 高中力学 · 必修一（人教 2019 第四章第 2 节）
 *
 * 对标 NB 模板页「验证牛顿第二定律」（docs/references/newtonSecondLaw/tab2.md）：
 *   装配 6 件（带滑轮长木板 → 学生电源 → 打点计时器 → 纸带 → 小车 → 槽码盘与槽码）
 *   → run
 *     · balance：取下槽码盘，选垫块 0/3/5/7 cm → 轻推小车 → 看点距（均匀=匀速 ✓）
 *                 垫 5.0 cm 判为已平衡（tanθ = μ）；未平衡不能进入正式实验
 *     · exp：系列 ①（m 一定 600 g，改槽码 10→30 g）｜系列 ②（F 一定 0.098 N，改小车 250→600 g）
 *            选条件 → ▶ 接通电源，释放小车（慢放 1.8 s，50 Hz 打点）→ 纸带特写逐差法算 a
 *     · tape：纸带特写 + 刻度尺 + 6 段读数 + 逐差法三行公式 → ✓ 记录这组数据（同条件不重复计数）
 *     · exp：5 组齐 → 📈 描点作图与拟合（过原点最小二乘，a–F 或 a–1/m）
 *   → 两个系列都通过（斜率与理论值偏差 ≤ 5%）→ ✓ 得出结论（F = ma）data-done="1"
 * 口径全部来自 newtonModel.js；画法来自 newtonRig.js（设计坐标 720×480 原点居中）。
 */
import React, { useEffect, useRef, useState } from 'react'
import {
  CONDITIONS, SERIES, SERIES_IDS, MIN_TRIALS, TOL_PCT, G, T_RUN, T_COUNT, MU,
  balanceOf, pushMotion, makeTrial, conditionFor, destructureMassG, seriesPoints,
  analyzeSeries, addTrial, concludeNewton, fmtPct,
} from './newtonModel'
import {
  N_PARTS, N_PART_INFO, N_INSTALL_MSG, N_GHOSTS, N_COL as C, N_AP_RECT,
  drawNApparatus, drawNReadCards, drawNHintCard, drawNGraph, drawNTapeView, drawNTapeTitle,
} from './newtonRig'
import { drawSfRoom } from './springForceRig'
import { drawUaStatus, drawUaFoot } from './uniformAccelRig'
import { drawBuildBanner, drawNextGhost } from './leverRig'

const MONO = 'Consolas, "Courier New", monospace'
const C_TEAL = '#00897B'
const C_ORANGE = '#E65100'
const C_BLUE = '#1565C0'
const C_GREEN = '#2E7D32'
const C_RED = '#C62828'

const PUSH_ANIM = 1.8 // s 真实时长（模拟 0.6 s 慢放 3×）
const REL_ANIM = 1.8
const PLOT_DUR = 2.2

function initState() {
  return {
    phase: 'build', // build | run
    installed: {},
    sub: 'balance', // balance | exp | tape
    pad: 0,
    push: null, // { t0, pad }
    pushedPad: null, // { pad, kind:'uniform'|'decel'|'accel', a0, tan }
    balanced: false,
    series: 'F',
    condId: 'F0',
    anim: null, // { t0, rec, series, condId }
    tapeTrial: null,
    records: { F: [], M: [] },
    plots: { F: null, M: null },
    plotAnim: null, // { t0, series }
    concluded: false,
    msg: '把 6 件器材按顺序装好：带滑轮长木板 → 学生电源 → 打点计时器 → 纸带 → 小车 → 槽码盘与槽码。',
    clock: 0,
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
    o.connect(g)
    g.connect(audioCtx.destination)
    o.start()
    o.stop(audioCtx.currentTime + dur + 0.02)
  } catch { /* ignore */ }
}
function tickSound() { beep(1320, 0.05, 0.05, 'triangle') }
function dingSound() { beep(1568, 0.12, 0.06); setTimeout(() => beep(2093, 0.14, 0.05), 80) }

function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v }
function easeInOut(p) { return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2 }

/* ---------------- 器材小图标（装配卡片） ---------------- */
function PartThumb({ kind, small }) {
  const common = { width: '100%', height: small ? 24 : 30, viewBox: '0 0 64 44', preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': true }
  if (kind === 'board') {
    return (
      <svg {...common}>
        <rect x="4" y="19" width="52" height="7" rx="1.5" fill="#F2A03D" stroke="#B96A17" strokeWidth="1" />
        <circle cx="56" cy="21" r="5.5" fill="#E7ECEF" stroke="#6F7C87" strokeWidth="1.2" />
        <circle cx="56" cy="21" r="2.2" fill="#F2A93B" stroke="#8A5A0A" strokeWidth="0.8" />
        <path d="M52 26v10" stroke="#CFD8DC" strokeWidth="1.6" />
        <rect x="49" y="36" width="8" height="5" rx="1" fill="#C3CCD3" stroke="#6F7C87" strokeWidth="0.8" />
      </svg>
    )
  }
  if (kind === 'supply') {
    return (
      <svg {...common}>
        <rect x="12" y="5" width="40" height="30" rx="3.5" fill="#D3DBE1" stroke="#6F7C87" strokeWidth="1" />
        <rect x="16" y="9" width="32" height="18" rx="2" fill="#23282D" />
        <circle cx="42" cy="18" r="4" fill="#546E7A" stroke="#0F1418" strokeWidth="0.8" />
        <circle cx="22" cy="27.5" r="2.2" fill="#D32F2F" />
        <circle cx="30" cy="27.5" r="2.2" fill="#1C1F22" />
        <circle cx="38" cy="13.5" r="1.6" fill="#7CFF9B" />
      </svg>
    )
  }
  if (kind === 'ticker') {
    return (
      <svg {...common}>
        <rect x="20" y="2" width="4" height="7" rx="1" fill="#D32F2F" />
        <rect x="29" y="2" width="4" height="7" rx="1" fill="#1C1F22" />
        <rect x="12" y="10" width="36" height="24" rx="3" fill="#D5DDE3" stroke="#6B7A86" strokeWidth="1" />
        <rect x="26" y="17" width="8" height="10" rx="1.5" fill="#2B3238" />
        <circle cx="30" cy="22" r="3" fill="#FFD54F" />
      </svg>
    )
  }
  if (kind === 'tape') {
    return (
      <svg {...common}>
        <rect x="4" y="17" width="56" height="10" rx="1.5" fill="#FCFAF4" stroke="#C9C2B2" strokeWidth="1" />
        <circle cx="12" cy="22" r="1.4" fill="#3A3F45" />
        <circle cx="20" cy="22" r="1.4" fill="#3A3F45" />
        <circle cx="30" cy="22" r="2" fill="#1B2025" />
        <circle cx="38" cy="22" r="1.4" fill="#3A3F45" />
        <circle cx="48" cy="22" r="2" fill="#1B2025" />
      </svg>
    )
  }
  if (kind === 'car') {
    return (
      <svg {...common}>
        <rect x="12" y="14" width="38" height="14" rx="3" fill="#D32F2F" stroke="#8E1B16" strokeWidth="1" />
        <rect x="16" y="9" width="26" height="6" rx="1.5" fill="#8C99A4" stroke="#5E6B76" strokeWidth="0.8" />
        <circle cx="21" cy="30" r="4.4" fill="#262B30" />
        <circle cx="21" cy="30" r="1.8" fill="#AEB8C0" />
        <circle cx="43" cy="30" r="4.4" fill="#262B30" />
        <circle cx="43" cy="30" r="1.8" fill="#AEB8C0" />
      </svg>
    )
  }
  return (
    <svg {...common}>
      <path d="M32 4v14" stroke="#D7DEE4" strokeWidth="1.8" />
      <circle cx="32" cy="19" r="2.6" fill="none" stroke="#B0BEC5" strokeWidth="1.5" />
      <path d="M32 21v5M32 26L22 31M32 26l10 5" stroke="#B0BEC5" strokeWidth="1.3" />
      <ellipse cx="32" cy="32" rx="14" ry="4.2" fill="#C6D0D8" stroke="#6B7A86" strokeWidth="1" />
      <ellipse cx="32" cy="26.5" rx="6.4" ry="3" fill="#E7ECEF" stroke="#6B7A86" strokeWidth="0.9" />
      <ellipse cx="32" cy="22.5" rx="6.4" ry="3" fill="#F1F4F6" stroke="#6B7A86" strokeWidth="0.9" />
    </svg>
  )
}

/* ---------------- 派生：当前推动 / 释放动画的画面量（画布与 DOM 共用） ---------------- */
function pushView(S, clock) {
  if (!S.push) return null
  const p = easeInOut(clamp01((clock - S.push.t0) / PUSH_ANIM))
  const tSim = p * T_RUN
  const m = pushMotion(S.push.pad, tSim)
  const dots = []
  for (let i = 0; i <= Math.round(T_RUN / 0.02); i += 1) {
    const tt = i * 0.02
    if (tt > tSim + 1e-9) break
    dots.push({ t: tt, x: pushMotion(S.push.pad, tt).x, counting: i % 5 === 0 })
  }
  return { p, tSim, carDisp: m.x, dots, pad: S.push.pad }
}

function relView(S, clock) {
  if (!S.anim) return null
  const p = easeInOut(clamp01((clock - S.anim.t0) / REL_ANIM))
  const tSim = p * T_RUN
  const rec = S.anim.rec
  const carDisp = 0.5 * rec.a * tSim * tSim
  const dots = []
  for (let i = 0; i <= Math.round(T_RUN / 0.02); i += 1) {
    const tt = i * 0.02
    if (tt > tSim + 1e-9) break
    dots.push({ t: tt, x: 0.5 * rec.a * tt * tt, counting: i % 5 === 0 })
  }
  return { p, tSim, carDisp, dots, rec }
}

/* ---------------- 画布：整幅场景 ---------------- */
function drawScene(ctx, S, clock, compact) {
  drawSfRoom(ctx)
  const ins = S.installed
  const allOn = { board: true, supply: true, ticker: true, tape: true, car: true, pan: true }

  if (S.phase === 'build') {
    drawNApparatus(ctx, {
      padCm: 0, clock, powered: false, mini: true,
      parts: { board: !!ins.board, supply: !!ins.supply, ticker: !!ins.ticker, tape: !!ins.tape, car: !!ins.car, pan: !!ins.pan },
    })
    const next = N_PARTS.find((k) => !ins[k])
    if (next) drawNextGhost(ctx, N_GHOSTS[next], clock, N_PARTS.indexOf(next))
    drawBuildBanner(
      ctx,
      '🧰 自己动手：装好器材，探究加速度与力、质量的关系',
      next ? `下一件：${N_PART_INFO[next].name} —— ${N_PART_INFO[next].tip}` : '器材已装齐！',
      compact,
    )
    return
  }

  const foot = `打点计时器 50 Hz（0.02 s/点）· 每 5 点取 1 计数点 → T = ${T_COUNT} s · 逐差法 a = [(s₄+s₅+s₆)−(s₁+s₂+s₃)]/(9T²) · g = ${G} m/s² · μ = ${MU.toFixed(3)}`

  /* ---------- 平衡摩擦力 ---------- */
  if (S.sub === 'balance') {
    const pv = pushView(S, clock)
    const padNow = pv ? pv.pad : S.pad
    const b = balanceOf(padNow)
    drawNApparatus(ctx, {
      padCm: padNow, clock, powered: !!pv, carDisp: pv ? pv.carDisp : 0,
      weights: 0, extraWeights: 0, dots: pv ? pv.dots : null, mini: false,
      parts: { ...allOn, pan: false },
    })
    const verdict = S.pushedPad && S.pushedPad.pad === padNow ? S.pushedPad.kind : null
    const vMap = {
      uniform: { txt: '已平衡 ✓', color: C_GREEN },
      decel: { txt: '减速 ✗', color: C_RED },
      accel: { txt: '过度 ✗', color: C_ORANGE },
    }
    const v = verdict ? vMap[verdict] : (pv ? { txt: '打点中…', color: C_BLUE } : { txt: '待检验', color: C_GRAY })
    drawNReadCards(ctx, [
      { label: '垫块高 h', val: `${padNow} cm`, color: C_ORANGE, sub: '木板长 1.00 m' },
      { label: '倾角 θ', val: `${b.thetaDeg.toFixed(2)}°`, color: C_BLUE, sub: 'sinθ = h/L' },
      { label: 'tanθ', val: b.tan.toFixed(4), color: C.purple, sub: `判据 μ = ${MU.toFixed(3)}` },
      { label: '判定', val: v.txt, color: v.color, fs: 13.2, sub: 'tanθ = μ ?' },
    ])
    const hintCls = verdict === 'uniform' ? 'good' : verdict === 'decel' || verdict === 'accel' ? 'warn' : 'info'
    drawNHintCard(ctx, 176, -44, 172, 176, '🧭 平衡摩擦力怎么判？', [
      '① 取下槽码盘（不挂槽码）',
      '② 垫高木板不带滑轮的一端',
      '③ 轻推小车，看纸带点距：',
      '   · 均匀 → 匀速 → 已平衡 ✓',
      '   · 越来越小 → 减速（垫得不够）',
      '   · 越来越大 → 加速（垫过头）',
      '判据：mg sinθ = μmg cosθ',
      '        → tanθ = μ = 0.050',
      '本台 h = 5.0 cm 时',
      '  tanθ ≈ 0.0501 ≈ μ ✓',
    ], { tone: hintCls })
    // 点距对比条（右栏下方）
    if (S.pushedPad) {
      const pp = S.pushedPad
      const gaps = []
      for (let i = 0; i < 6; i += 1) {
        const x0 = pushMotion(pp.pad, i * 0.1).x
        const x1 = pushMotion(pp.pad, (i + 1) * 0.1).x
        gaps.push(x1 - x0)
      }
      drawNHintCard(ctx, 176, 138, 172, 58, `📏 点距（垫 ${pp.pad} cm，每 0.1 s 一段）`, [
        pp.kind === 'uniform' ? '6 段等长 → 匀速直线运动 ✓' : pp.kind === 'decel' ? `${gaps[0].toFixed(2)}→${(gaps[0] / gaps[5]).toFixed(1)} 倍缩小 → 减速` : `6 段越来越长（约 ${(gaps[5] / gaps[0]).toFixed(1)} 倍）→ 加速`,
      ], { tone: pp.kind === 'uniform' ? 'good' : 'warn' })
    }

    let badge
    let tone
    if (pv) {
      badge = `不挂槽码盘、垫 ${pv.pad} cm：接通电源轻推小车，纸带正在打点（慢放）…`
      tone = 'calc'
    } else if (verdict === 'uniform') {
      badge = `✓ 点距均匀：小车匀速下滑，摩擦力已平衡（tanθ = ${S.pushedPad.tan.toFixed(4)} ≈ μ = 0.050）→ 进入正式实验`
      tone = 'good'
    } else if (verdict === 'decel') {
      badge = `✗ 垫 ${padNow} cm：点距越来越小 → 小车减速，平衡不足（tanθ = ${b.tan.toFixed(4)} < μ）→ 换更高的垫块`
      tone = 'warn'
    } else if (verdict === 'accel') {
      badge = `✗ 垫 ${padNow} cm：点距越来越大 → 小车加速，平衡过度（tanθ = ${b.tan.toFixed(4)} > μ）→ 换矮一些的垫块`
      tone = 'warn'
    } else {
      badge = `步骤 ① 平衡摩擦力：选垫块高度（当前 h = ${S.pad} cm）→ 点「▶ 轻推小车（接通电源）」看点距`
      tone = 'info'
    }
    drawUaStatus(ctx, badge, tone)
    drawUaFoot(ctx, foot)
    return
  }

  /* ---------- 纸带特写（tape） ---------- */
  if (S.sub === 'tape' && S.tapeTrial) {
    const tr = S.tapeTrial
    drawNTapeTitle(ctx, `✂ 纸带特写（${tr.series === 'F' ? 'm 一定 · 槽码 ' + tr.MhangG + ' g' : 'F 一定 · 小车 ' + tr.mG + ' g'}）——每 5 点取 1 计数点，T = ${T_COUNT} s，共 6 段`)
    drawNTapeView(ctx, { trial: tr, y: -88 })
    drawUaStatus(ctx, `纸带打好 ✓ 计数点 A–G 已标出 · 逐差法 a = ${tr.aTape.toFixed(3)} m/s²（m = ${tr.mG} g，F = ${tr.F.toFixed(3)} N）→ 点「✓ 记录这组数据」`, 'good')
    drawUaFoot(ctx, foot)
    return
  }

  /* ---------- 正式实验（exp） ---------- */
  const rv = relView(S, clock)
  const cond = rv ? { id: rv.rec.condId, series: rv.rec.series, mG: rv.rec.mG, MhangG: rv.rec.MhangG, slot: rv.rec.slot } : conditionFor(S.series, S.condId)
  const extraW = destructureMassG(cond) / 50
  const weights = cond.slot
  drawNApparatus(ctx, {
    padCm: 5, clock, powered: !!rv, carDisp: rv ? rv.carDisp : 0,
    weights, extraWeights: extraW, dots: rv ? rv.dots : null, mini: false, parts: allOn,
  })
  // 读数：动画中取当前 rec，否则取已记录的当前条件（若有），否则只有质量
  const recNow = rv ? rv.rec : (S.records[S.series].find((r) => r.condId === S.condId) || null)
  const mG = cond.mG
  const F = (cond.MhangG / 1000) * G
  const aVal = recNow ? recNow.aTape : null
  drawNReadCards(ctx, [
    { label: '拉力 F = Mg', val: `${F.toFixed(3)} N`, color: C.orange, sub: `槽码 ${cond.MhangG} g`, fs: 12.2 },
    { label: '小车质量 m', val: `${mG} g`, color: C.blue, sub: `200 g + ${destructureMassG(cond)} g 砝码`, fs: 12.6 },
    { label: '加速度 a', val: aVal != null ? `${aVal.toFixed(3)}` : '—', color: C.purple, sub: aVal != null ? 'm/s²（逐差法）' : '释放小车后测出', fs: 13.4 },
    { label: 'm·a', val: aVal != null ? `${(mG / 1000 * aVal).toFixed(3)} N` : '—', color: C.teal, sub: '与 F 比较', fs: 12.6 },
  ])
  // 图像卡
  const recs = S.records[S.series]
  const pts = seriesPoints(S.series, recs)
  const plotted = S.plots[S.series]
  const pa = S.plotAnim && S.plotAnim.series === S.series ? easeInOut(clamp01((clock - S.plotAnim.t0) / PLOT_DUR)) : (plotted ? 1 : 0)
  drawNGraph(ctx, N_AP_RECT.x, N_AP_RECT.y, N_AP_RECT.w, N_AP_RECT.h, {
    series: S.series, points: pts, fit: plotted ? plotted.fit : null, p: pa,
    relPct: plotted ? plotted.relPct : null, pass: plotted ? plotted.pass : false,
  })
  drawNHintCard(ctx, 176, 134, 172, 62, '🧮 逐差法测 a', [
    '6 段 s₁…s₆，T = 0.1 s',
    'a = [(s₄+s₅+s₆) − (s₁+s₂+s₃)] / (9T²)',
    'F = Mg 近似绳拉力（M ≪ m）',
  ], { tone: 'info' })

  // 状态药丸
  let badge
  let tone
  if (S.concluded) {
    badge = '✓ 结论：m 一定时 a ∝ F，F 一定时 a ∝ 1/m ⇒ a ∝ F/m ⇒ F = ma（牛顿第二定律）'
    tone = 'good'
  } else if (rv) {
    badge = `接通电源、释放小车（慢放）：拖纸带加速下滑，打点计时器每 0.02 s 打一点… t = ${rv.tSim.toFixed(2)} s`
    tone = 'calc'
  } else if (S.plotAnim) {
    badge = `正在描点作图（${SERIES[S.series].title}）：5 个数据点 → 过原点拟合直线…`
    tone = 'calc'
  } else if (plotted) {
    badge = `${plotted.pass ? '✓' : '✗'} ${SERIES[S.series].title}：k = ${plotted.fit.k.toFixed(S.series === 'F' ? 3 : 4)}，理论 ${plotted.target.toFixed(S.series === 'F' ? 3 : 4)}，偏差 ${fmtPct(plotted.relPct)} ${plotted.pass ? '≤' : '＞'} ${TOL_PCT}% · R² = ${plotted.fit.r2.toFixed(4)}`
    tone = plotted.pass ? 'good' : 'warn'
  } else if (recs.length >= MIN_TRIALS) {
    badge = `「${SERIES[S.series].name}」5 组数据齐了（${recs.length}/5）→ 点「📈 描点作图与拟合」`
    tone = 'info'
  } else {
    badge = `步骤 ② 正式实验 · ${SERIES[S.series].name}：已记录 ${recs.length}/${MIN_TRIALS} 组（当前条件 ${cond.series === 'F' ? '槽码 ' + cond.MhangG + ' g' : '小车 ' + cond.mG + ' g'}）`
    tone = 'info'
  }
  drawUaStatus(ctx, badge, tone)
  drawUaFoot(ctx, foot)
}

/* ================================================================== */
export default function NbNewtonLab() {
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
  const compactRef = useRef(compact)
  compactRef.current = compact
  const R_ = useRef({ k: 1, dpr: 1 })
  const animRef = useRef(0)
  const lastKey = useRef('')

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    const R = R_.current
    const resize = () => {
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (!w || !h) return
      const dpr = Math.min(devicePixelRatio || 1, 2)
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      R.k = Math.min(w / 720, h / 480) || 1
      R.dpr = dpr
    }
    resize()

    const loop = (now) => {
      const S = S_.current
      const clock = now / 1000
      S.clock = clock
      // —— 轻推小车动画完成 ——
      if (S.push) {
        const p = (clock - S.push.t0) / PUSH_ANIM
        if (p >= 1) {
          const pad = S.push.pad
          const b = balanceOf(pad)
          const kind = b.status === 'ok' ? 'uniform' : b.a0 < 0 ? 'decel' : 'accel'
          S.push = null
          S.pushedPad = { pad, kind, a0: b.a0, tan: b.tan }
          S.balanced = kind === 'uniform'
          if (kind === 'uniform') {
            S.msg = `✓ 点距均匀：小车拖着纸带匀速下滑——摩擦力已平衡（tanθ = ${b.tan.toFixed(4)} ≈ μ = ${MU.toFixed(3)}）。点「→ 进入正式实验」。`
            dingSound()
          } else if (kind === 'decel') {
            S.msg = `✗ 点距越来越小：小车做减速运动 → 垫得不够（tanθ = ${b.tan.toFixed(4)} < μ），还要把不带滑轮的一端垫高一些（试试 5 cm）。`
            tickSound()
          } else {
            S.msg = `✗ 点距越来越大：小车做加速运动 → 垫得过头（tanθ = ${b.tan.toFixed(4)} > μ），平衡过度，把垫块换矮一些。`
            tickSound()
          }
        }
      }
      // —— 释放小车动画完成 → 纸带特写 ——
      if (S.anim) {
        const p = (clock - S.anim.t0) / REL_ANIM
        if (p >= 1) {
          const rec = S.anim.rec
          S.anim = null
          S.tapeTrial = rec
          S.sub = 'tape'
          S.msg = `纸带打好了（${rec.series === 'F' ? '槽码 ' + rec.MhangG + ' g' : '小车 ' + rec.mG + ' g'}）：选点迹清晰的一段，每 5 点取 1 计数点，用逐差法算出 a = ${rec.aTape.toFixed(3)} m/s²。点「✓ 记录这组数据」。`
          dingSound()
        }
      }
      // —— 描点作图动画完成 ——
      if (S.plotAnim) {
        const p = (clock - S.plotAnim.t0) / PLOT_DUR
        if (p >= 1) {
          const sr = S.plotAnim.series
          const an = analyzeSeries(sr, S.records[sr])
          S.plotAnim = null
          S.plots[sr] = an
          S.concluded = false
          const other = sr === 'F' ? 'M' : 'F'
          const kTxt = sr === 'F' ? an.fit.k.toFixed(3) : an.fit.k.toFixed(4)
          const tTxt = sr === 'F' ? an.target.toFixed(3) : an.target.toFixed(4)
          S.msg = `${an.pass ? '✓' : '✗'} ${SERIES[sr].title}：过原点拟合 k = ${kTxt}，理论值 ${tTxt}，偏差 ${fmtPct(an.relPct)} ${an.pass ? '≤' : '＞'} ${TOL_PCT}%（R² = ${an.fit.r2.toFixed(4)}）。${S.plots[other] ? '两个系列都完成了——点「✓ 得出结论」！' : `换系列「${SERIES[other].name}」，同样测 5 组再作图。`}`
          if (an.pass) dingSound(); else tickSound()
        }
      }
      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const sc = R.k * (R.dpr || 1)
      ctx.setTransform(sc, 0, 0, sc, canvas.width / 2, canvas.height / 2)
      drawScene(ctx, S, clock, compactRef.current)
      ctx.restore()

      const b1 = S.push ? Math.round(clamp01((clock - S.push.t0) / PUSH_ANIM) * 10) : -1
      const b2 = S.anim ? Math.round(clamp01((clock - S.anim.t0) / REL_ANIM) * 10) : -1
      const b3 = S.plotAnim ? Math.round(clamp01((clock - S.plotAnim.t0) / PLOT_DUR) * 12) : -1
      const key = `${S.phase}|${N_PARTS.filter((k) => S.installed[k]).length}|${S.sub}|${S.pad}|${S.pushedPad ? S.pushedPad.pad + S.pushedPad.kind : ''}|${S.balanced ? 1 : 0}|${S.series}|${S.condId}|${b1}|${b2}|${S.tapeTrial ? S.tapeTrial.condId : ''}|${S.records.F.length}|${S.records.M.length}|${S.plots.F ? S.plots.F.pass : '-'}|${S.plots.M ? S.plots.M.pass : '-'}|${b3}|${S.concluded ? 1 : 0}|${S.msg}`
      if (key !== lastKey.current) {
        lastKey.current = key
        bump()
      }
      animRef.current = requestAnimationFrame(loop)
    }
    animRef.current = requestAnimationFrame(loop)
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null
    if (ro) ro.observe(canvas)
    window.addEventListener('resize', resize)
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current)
      window.removeEventListener('resize', resize)
      if (ro) ro.disconnect()
    }
  }, [])

  const busy = (s) => !!(s.push || s.anim || s.plotAnim)
  const busyMsg = (s) => s.push ? '小车正在运动、纸带正在打点：等这次轻推结束再看结果。' : s.anim ? '小车正在释放中：等纸带打完再做下一步。' : '正在描点作图：等拟合直线画完再操作。'

  /* ---------------- 交互：装配 ---------------- */
  function installPart(k) {
    const s = S_.current
    if (s.phase !== 'build') return
    unlockAudio()
    const nextPart = N_PARTS.find((x) => !s.installed[x])
    if (!nextPart) return
    if (s.installed[k]) {
      s.msg = `「${N_PART_INFO[k].name}」已经装好了：按 ①木板 → ②电源 → ③计时器 → ④纸带 → ⑤小车 → ⑥槽码盘 的顺序继续。`
      tickSound(); bump(); return
    }
    if (k !== nextPart) {
      s.msg = `⚠ 先装「${N_PART_INFO[nextPart].name}」（第 ${N_PARTS.indexOf(nextPart) + 1} 件）：${N_PART_INFO[nextPart].tip}。`
      tickSound(); bump(); return
    }
    s.installed[k] = true
    s.msg = N_INSTALL_MSG[k]
    tickSound()
    if (N_PARTS.every((x) => S_.current.installed[x])) {
      s.phase = 'run'
      s.sub = 'balance'
      s.msg = '六件器材装好了！先平衡摩擦力：把槽码盘取下（不挂槽码），选垫块高度，再点「▶ 轻推小车（接通电源）」看点距。'
    }
    bump()
  }
  function installNext() {
    const n = N_PARTS.find((x) => !S_.current.installed[x])
    if (n) installPart(n)
  }

  /* ---------------- 交互：平衡摩擦力 ---------------- */
  function onPad(p) {
    const s = S_.current
    if (s.phase !== 'run' || s.sub !== 'balance') return
    unlockAudio()
    if (s.push) { s.msg = '小车正在运动：等这次轻推结束、看清点距后再换垫块。'; tickSound(); bump(); return }
    if (p === s.pad && s.pushedPad && s.pushedPad.pad === p) {
      s.msg = s.balanced
        ? `当前垫块 h = ${p} cm（tanθ = ${s.pushedPad.tan.toFixed(4)} ≈ μ），点距均匀 ✓ 已平衡，点「→ 进入正式实验」。`
        : `当前垫块 h = ${p} cm 刚刚已经试过（${s.pushedPad.kind === 'decel' ? '点距变小：减速' : '点距变大：加速'}）——换一个高度再轻推。`
      tickSound(); bump(); return
    }
    s.pad = p
    s.balanced = false
    s.pushedPad = null
    const b = balanceOf(p)
    s.msg = `换成垫块 h = ${p} cm（倾角 θ = ${b.thetaDeg.toFixed(2)}°，tanθ = ${b.tan.toFixed(4)}）。点「▶ 轻推小车（接通电源）」验证是否平衡。`
    tickSound(); bump()
  }
  function onPush() {
    const s = S_.current
    if (s.phase !== 'run' || s.sub !== 'balance') return
    unlockAudio()
    if (s.push) { s.msg = '小车正在运动、纸带正在打点：等这次轻推结束。'; tickSound(); bump(); return }
    s.push = { t0: s.clock, pad: s.pad }
    s.balanced = false
    s.pushedPad = null
    s.msg = `不挂槽码盘，接通电源轻推小车（垫块 ${s.pad} cm）：纸带正在打点…（慢放）`
    tickSound(); bump()
  }
  function onToExp() {
    const s = S_.current
    if (s.phase !== 'run' || s.sub !== 'balance') return
    unlockAudio()
    if (s.push) { s.msg = '小车正在运动：等这次轻推结束再进入正式实验。'; tickSound(); bump(); return }
    if (!s.balanced) {
      s.msg = '⚠ 还没平衡摩擦力：要把木板不带滑轮的一端垫到「轻推小车、纸带点距均匀（匀速）」（本台 h = 5.0 cm，tanθ ≈ μ），才能进入正式实验。'
      tickSound(); bump(); return
    }
    s.sub = 'exp'
    s.series = 'F'
    s.condId = CONDITIONS.F[0].id
    s.msg = '已平衡摩擦力 ✓ 正式实验 ①：保持小车 m = 600 g 不变（小车 200 g + 8×50 g 砝码），改变槽码质量（盘 10 g + 槽码 0→4 个×5 g）。选条件后点「▶ 接通电源，释放小车」。'
    dingSound(); bump()
  }

  /* ---------------- 交互：正式实验 ---------------- */
  function onSeries(id) {
    const s = S_.current
    if (s.phase !== 'run' || s.sub !== 'exp') return
    unlockAudio()
    if (busy(s)) { s.msg = busyMsg(s); tickSound(); bump(); return }
    if (s.series === id) {
      s.msg = `当前就是系列「${SERIES[id].name}」：已记录 ${s.records[id].length}/${MIN_TRIALS} 组。选条件 → 释放小车。`
      tickSound(); bump(); return
    }
    s.series = id
    s.condId = CONDITIONS[id][0].id
    s.msg = id === 'F'
      ? '切换到系列 ①：保持 m = 600 g 不变，改变槽码质量（盘 10 g，槽码 5 g/个，最多 4 个）→ 测 5 组不同 F 下的 a，作 a–F 图。'
      : '切换到系列 ②：保持槽码 10 g 不变（F = 0.098 N），改变小车上的砝码（小车 250 / 300 / 400 / 500 / 600 g）→ 测 5 组不同 m 下的 a，作 a–1/m 图。'
    tickSound(); bump()
  }
  function onCond(id) {
    const s = S_.current
    if (s.phase !== 'run' || s.sub !== 'exp') return
    unlockAudio()
    if (busy(s)) { s.msg = busyMsg(s); tickSound(); bump(); return }
    const c = conditionFor(s.series, id)
    const had = s.records[s.series].some((r) => r.condId === id)
    s.condId = id
    if (s.series === 'F') {
      s.msg = `条件：槽码 ${c.MhangG} g（F = ${(c.MhangG / 1000 * G).toFixed(3)} N），小车 600 g${had ? ' · 这个条件已测过（重测不重复计数）' : ''}。点「▶ 接通电源，释放小车」。`
    } else {
      s.msg = `条件：小车 ${c.mG} g（200 g + ${destructureMassG(c)} g 砝码），槽码盘 10 g（F = 0.098 N）${had ? ' · 这个条件已测过（重测不重复计数）' : ''}。点「▶ 接通电源，释放小车」。`
    }
    tickSound(); bump()
  }
  function onRelease() {
    const s = S_.current
    if (s.phase !== 'run' || s.sub !== 'exp') return
    unlockAudio()
    if (busy(s)) { s.msg = busyMsg(s); tickSound(); bump(); return }
    const rec = makeTrial(s.series, s.condId)
    s.anim = { t0: s.clock, rec, series: s.series, condId: s.condId }
    s.msg = `接通电源、释放小车（慢放）：小车拖着纸带加速下滑，打点计时器每 0.02 s 打一个点…（F = ${rec.F.toFixed(3)} N，m = ${rec.mG} g）`
    tickSound(); bump()
  }
  function onRecord() {
    const s = S_.current
    if (s.phase !== 'run' || s.sub !== 'tape' || !s.tapeTrial) return
    unlockAudio()
    const tr = s.tapeTrial
    const r = addTrial(s.records[tr.series], tr)
    s.records[tr.series] = r.records
    const n = r.records.length
    s.tapeTrial = null
    s.sub = 'exp'
    s.concluded = false
    if (r.added) {
      s.msg = `✓ 已记录条件 ${tr.condId}：F = ${tr.F.toFixed(3)} N，m = ${tr.mG} g，a = ${tr.aTape.toFixed(3)} m/s²（${n}/${MIN_TRIALS} 组）。${n >= MIN_TRIALS ? '5 组齐了！点「📈 描点作图与拟合」。' : '换下一个条件继续测。'}`
      dingSound()
    } else {
      s.msg = `条件 ${tr.condId} 之前已经记录过（不重复计数，仍为 ${n}/${MIN_TRIALS} 组）。换一个条件继续测。`
      tickSound()
    }
    bump()
  }
  function onPlot() {
    const s = S_.current
    if (s.phase !== 'run' || s.sub !== 'exp') return
    unlockAudio()
    if (busy(s)) { s.msg = busyMsg(s); tickSound(); bump(); return }
    const an = analyzeSeries(s.series, s.records[s.series])
    if (!an.ready) {
      s.msg = `⚠ 还差 ${MIN_TRIALS - an.n} 组：「${SERIES[s.series].name}」目前只有 ${an.n}/${MIN_TRIALS} 组数据，测满 ${MIN_TRIALS} 组再描点作图。`
      tickSound(); bump(); return
    }
    if (s.plots[s.series]) {
      s.msg = `「${SERIES[s.series].title}」已经作好了：k = ${s.plots[s.series].fit.k.toFixed(s.series === 'F' ? 3 : 4)}，偏差 ${fmtPct(s.plots[s.series].relPct)}。${s.plots[s.series === 'F' ? 'M' : 'F'] ? '两个系列都完成了——点「✓ 得出结论」。' : '换另一个系列再测 5 组。'}`
      tickSound(); bump(); return
    }
    s.plotAnim = { t0: s.clock, series: s.series }
    s.msg = `正在描点作图（${SERIES[s.series].title}）：5 个数据点 → 过原点最小二乘拟合直线…`
    tickSound(); bump()
  }
  function onConclude() {
    const s = S_.current
    if (s.phase !== 'run' || s.sub !== 'exp') return
    unlockAudio()
    if (busy(s)) { s.msg = busyMsg(s); tickSound(); bump(); return }
    const c = concludeNewton(s.plots)
    if (!c.done) {
      s.msg = `⚠ ${c.hint}`
      tickSound(); bump(); return
    }
    s.concluded = true
    s.msg = `结论：${c.lines.join('；')}。`
    dingSound(); bump()
  }
  function resetAll() {
    S_.current = initState()
    tickSound(); bump()
  }

  /* ---------------- 渲染用派生值 ---------------- */
  const s = S_.current
  const ins = s.installed
  const nextPart = N_PARTS.find((k) => !ins[k])
  const installedCnt = N_PARTS.filter((k) => ins[k]).length
  const isRun = s.phase === 'run'
  const inBalance = isRun && s.sub === 'balance'
  const inExp = isRun && s.sub === 'exp'
  const inTape = isRun && s.sub === 'tape'
  const cond = conditionFor(s.series, s.condId)
  const conds = CONDITIONS[s.series]
  const recF = s.records.F.length
  const recM = s.records.M.length
  const recsNow = s.records[s.series]
  const inList = recsNow.some((r) => r.condId === s.condId)
  const pv = pushView(s, s.clock)
  const rv = relView(s, s.clock)
  const bal = balanceOf(pv ? pv.pad : s.pad)
  const verdict = s.pushedPad && s.pushedPad.pad === (pv ? pv.pad : s.pad) ? s.pushedPad.kind : null
  const plotted = s.plots[s.series]
  const concl = concludeNewton(s.plots)
  const concludedNow = s.concluded && concl.done

  const statusHeading = s.phase === 'build'
    ? `装配器材 ${installedCnt}/${N_PARTS.length}`
    : concludedNow
      ? '结论已得出 ✓'
      : inBalance
        ? (s.push ? '小车运动、纸带打点中…' : verdict === 'uniform' ? '已平衡摩擦力 ✓' : verdict ? '这个垫块高度不行 ✗' : '步骤 ① 平衡摩擦力')
        : inTape
          ? '纸带打好 ✓ 逐差法算 a'
          : s.plotAnim
            ? `正在作图：${SERIES[s.series].title}…`
            : plotted
              ? (plotted.pass ? `${SERIES[s.series].title} 通过 ✓` : `${SERIES[s.series].title} 未通过 ✗`)
              : `步骤 ② 正式实验 · ${SERIES[s.series].name}`
  const statusTone = concludedNow || (plotted && plotted.pass && inExp) || verdict === 'uniform' ? C_GREEN : C_BLUE

  const htmlRead = inBalance
    ? [
      { k: 'h', label: '垫块 h', val: `${pv ? pv.pad : s.pad} cm`, color: C.ORANGE, sub: '木板 1.00 m' },
      { k: 'theta', label: '倾角 θ', val: `${bal.thetaDeg.toFixed(2)}°`, color: C_BLUE, sub: 'sinθ = h/L' },
      { k: 'tan', label: 'tanθ', val: bal.tan.toFixed(4), color: C.purple, sub: `μ = ${MU.toFixed(3)}` },
      { k: 'verdict', label: '判定', val: verdict === 'uniform' ? '已平衡 ✓' : verdict === 'decel' ? '减速 ✗' : verdict === 'accel' ? '过度 ✗' : pv ? '打点中…' : '待检验', color: verdict === 'uniform' ? C_GREEN : verdict ? C_RED : '#78909C', sub: 'tanθ = μ ?' },
    ]
    : (() => {
      const c2 = rv ? { MhangG: rv.rec.MhangG, mG: rv.rec.mG } : cond
      const recNow = rv ? rv.rec : (s.sub === 'tape' && s.tapeTrial ? s.tapeTrial : (recsNow.find((r) => r.condId === s.condId) || null))
      const F = (c2.MhangG / 1000) * G
      const av = recNow ? recNow.aTape : null
      return [
        { k: 'F', label: '拉力 F', val: `${F.toFixed(3)} N`, color: C.orange, sub: `槽码 ${c2.MhangG} g` },
        { k: 'm', label: '小车 m', val: `${c2.mG} g`, color: C.blue, sub: `${c2.mG - 200} g 砝码` },
        { k: 'a', label: '加速度 a', val: av != null ? `${av.toFixed(3)}` : '—', color: C.purple, sub: 'm/s² · 逐差法' },
        { k: 'ma', label: 'm·a', val: av != null ? `${(c2.mG / 1000 * av).toFixed(3)} N` : '—', color: C_TEAL, sub: '与 F 比较' },
      ]
    })()

  const conclusionView = concludedNow
    ? { tone: 'ok', head: '结论：', text: `${concl.lines.join('\n')}\n斜率验证：a–F 偏差 ${fmtPct(s.plots.F.relPct)}，a–1/m 偏差 ${fmtPct(s.plots.M.relPct)}（均 ≤ ${TOL_PCT}%）` }
    : {
      tone: 'hint', head: '结论区：',
      text: `装齐 6 件 → 平衡摩擦力（垫 5.0 cm 轻推点距均匀）→ 系列 ① m 一定测 5 组 → 作图；系列 ② F 一定测 5 组 → 作图；两个系列偏差都 ≤ ${TOL_PCT}% 后点「✓ 得出结论」。`,
    }

  const tipText = `木板长 1.00 m，μ = ${MU.toFixed(3)}，平衡摩擦力 tanθ = μ ↔ 垫块 5.0 cm（θ = 2.87°）。平衡后 a = Mg/(m+M)，绳拉力 T = mMg/(m+M) < Mg，实验用 F = Mg 近似（本台 M/m ≤ 0.05，偏差 ≤ 4.8%）。系列 ①：m = 600 g，槽码盘 10 g + 槽码 0–4 个×5 g（F = 0.098–0.294 N）；系列 ②：槽码 10 g（F = 0.098 N），m = 250–600 g。纸带 50 Hz、每 5 点 1 计数点（T = 0.1 s）、6 段逐差法 a = [(s₄+s₅+s₆)−(s₁+s₂+s₃)]/(9T²)，读数精确到 0.1 mm。拟合：过原点最小二乘，斜率与理论值（1/m 或 F）偏差 ≤ ${TOL_PCT}% 通过。`

  const btnCompact = compact ? { padding: '4px 3px', fontSize: 9.6 } : null

  return (
    <div className="res" style={{ ...styles.wrap, ...(compact && portrait ? styles.wrapStack : null) }}>
      <div className="res-canvas" style={{ ...styles.pane, ...(compact && portrait ? styles.paneStack : null) }}>
        <div style={styles.canvasWrap}>
          <canvas ref={canvasRef} style={styles.canvas} />
        </div>
      </div>

      <aside className="res-bench" style={{ ...styles.bench, ...(compact ? (portrait ? styles.benchStack : styles.benchCompact) : null) }}>
        <div style={styles.benchHead}>
          <span style={{ ...styles.benchTitle, ...(compact ? { fontSize: 11.2 } : null) }}>🧰 验证牛顿第二定律</span>
          <span style={styles.benchSub}>{s.phase === 'build' ? '自己动手 · 装配 6 件' : inBalance ? '① 平衡摩擦力' : inTape ? '✂ 纸带分析' : '② 控制变量实验'}</span>
        </div>

        {s.phase === 'build' && (
          <>
            <div style={{ ...styles.palGrid, ...(compact ? { gap: 4 } : null) }}>
              {N_PARTS.map((k) => {
                const pi = N_PART_INFO[k]
                const on = !!ins[k]
                const isNext = !on && k === nextPart
                const base = compact ? (on ? styles.palCardOnSmall : styles.palCardSmall) : (on ? styles.palCardOn : styles.palCard)
                return (
                  <button
                    key={k}
                    type="button"
                    data-part={k}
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
              type="button"
              className="res-primary res-start"
              data-act="build"
              style={{ ...styles.startBtn, ...(compact ? { padding: '6px 4px', fontSize: 11 } : null) }}
              onClick={installNext}
            >
              ▶ 装下一件：{nextPart ? N_PART_INFO[nextPart].name : '（已装齐）'}
            </button>
          </>
        )}

        <div style={{ ...styles.statusBox, ...(compact ? { padding: '5px 7px', fontSize: 9.4, lineHeight: 1.5, gap: 1 } : null) }} data-role="status">
          <b style={{ color: statusTone, fontSize: compact ? 10.2 : 11 }}>{statusHeading}</b>
          <span style={{ color: '#546E7A', lineHeight: 1.55 }}>{s.msg}</span>
        </div>

        {/* ---------------- 平衡摩擦力面板 ---------------- */}
        {inBalance && (
          <>
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.4 } : null) }}>🪵 垫块高度（不带滑轮一端）</span>
                <b style={{ ...styles.ctlVal, color: C_BLUE, ...(compact ? { fontSize: 9 } : null) }}>h = {pv ? pv.pad : s.pad} cm</b>
              </div>
              <div style={styles.btnRow}>
                {[0, 3, 5, 7].map((p) => {
                  const on = (pv ? pv.pad : s.pad) === p
                  return (
                    <button
                      key={p}
                      type="button"
                      data-act="pad"
                      data-val={String(p)}
                      className={`res-sample${on ? ' is-on' : ''}`}
                      style={{ ...styles.surfBtn, ...(on ? styles.surfOnB : null), ...(compact ? { fontSize: 9.2, padding: '4px 2px' } : null) }}
                      onClick={() => onPad(p)}
                    >
                      {on ? '✓ ' : ''}{p} cm
                    </button>
                  )
                })}
              </div>
            </div>
            <button
              type="button" className="res-primary res-start" data-act="push"
              style={{ ...styles.startBtn, ...(compact ? { padding: '6px 4px', fontSize: 11 } : null) }}
              onClick={onPush}
            >
              {s.push ? '⏳ 小车运动、纸带打点中…' : '▶ 轻推小车（接通电源，不挂槽码盘）'}
            </button>
            <button
              type="button" className="res-primary res-start" data-act="toexp"
              style={{ ...styles.actBtn, ...(s.balanced ? { borderColor: '#2E7D32', background: '#E8F5E9', color: '#1B5E20' } : null), ...btnCompact }}
              onClick={onToExp}
            >
              → 进入正式实验{balancedNow(s) ? ' ✓' : ''}
            </button>
            <div className="res-readrow" style={styles.readRow}>
              {htmlRead.map((c) => (
                <div key={c.k} data-read={c.k} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8 } : null) }}>
                  <span>{c.label}</span>
                  <b style={{ color: c.color, fontSize: compact ? 9 : 10, fontFamily: MONO }}>{c.val}</b>
                  <em style={{ fontStyle: 'normal', fontSize: compact ? 7.2 : 7.8, color: '#90A4AE' }}>{c.sub}</em>
                </div>
              ))}
            </div>
            <div style={styles.tipBox}>
              💡 <b>判据</b>：不挂槽码盘，轻推小车能拖着纸带<b>匀速下滑</b>（纸带点距均匀）⇔ mg sinθ = μmg cosθ ⇔ <b>tanθ = μ</b>。本台 μ = 0.050、L = 1.00 m → 垫块 h = L sinθ ≈ <b>5.0 cm</b>。垫矮了减速、垫高了加速。
            </div>
          </>
        )}

        {/* ---------------- 纸带分析面板 ---------------- */}
        {inTape && s.tapeTrial && (
          <>
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.4 } : null) }}>✂ 这次测量的纸带</span>
                <b style={{ ...styles.ctlVal, color: C_BLUE, ...(compact ? { fontSize: 9 } : null) }}>
                  {s.tapeTrial.series === 'F' ? `槽码 ${s.tapeTrial.MhangG} g · m ${s.tapeTrial.mG} g` : `m ${s.tapeTrial.mG} g · 槽码 ${s.tapeTrial.MhangG} g`}
                </b>
              </div>
              <div style={styles.tapeInfo}>
                <div>s₁…s₆（cm）：<b style={{ fontFamily: MONO }}>{s.tapeTrial.seg.map((v) => (v * 100).toFixed(2)).join('、')}</b></div>
                <div>前 3 段和 = <b>{(s.tapeTrial.front * 100).toFixed(2)} cm</b>；后 3 段和 = <b>{(s.tapeTrial.back * 100).toFixed(2)} cm</b>；9T² = <b>0.09 s²</b></div>
                <div style={{ color: C_GREEN }}>a = [(s₄+s₅+s₆) − (s₁+s₂+s₃)] / (9T²) = <b>{s.tapeTrial.aTape.toFixed(3)} m/s²</b></div>
              </div>
            </div>
            <div className="res-readrow" style={styles.readRow}>
              {htmlRead.map((c) => (
                <div key={c.k} data-read={c.k} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8 } : null) }}>
                  <span>{c.label}</span>
                  <b style={{ color: c.color, fontSize: compact ? 9 : 10, fontFamily: MONO }}>{c.val}</b>
                  <em style={{ fontStyle: 'normal', fontSize: compact ? 7.2 : 7.8, color: '#90A4AE' }}>{c.sub}</em>
                </div>
              ))}
            </div>
            <button
              type="button" className="res-primary res-start res-drive" data-act="record"
              style={{ ...styles.startBtn, ...(compact ? { padding: '6px 4px', fontSize: 11 } : null) }}
              onClick={onRecord}
            >
              ✓ 记录这组数据（{recsNow.length}/{MIN_TRIALS}{inList ? ' · 该条件已测' : ''}）
            </button>
          </>
        )}

        {/* ---------------- 正式实验面板 ---------------- */}
        {inExp && (
          <>
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.4 } : null) }}>🧪 控制变量 · 系列</span>
                <b style={{ ...styles.ctlVal, color: C_BLUE, ...(compact ? { fontSize: 9 } : null) }}>记录 {recF}/5 · {recM}/5</b>
              </div>
              <div style={styles.btnRow}>
                {SERIES_IDS.map((id) => {
                  const on = s.series === id
                  return (
                    <button
                      key={id}
                      type="button"
                      data-act="series"
                      data-val={id}
                      className={`res-sample${on ? ' is-on' : ''}`}
                      style={{ ...styles.surfBtn, ...(on ? styles.surfOnB : null), ...(compact ? { fontSize: 8.8, padding: '4px 2px' } : null) }}
                      onClick={() => onSeries(id)}
                      title={SERIES[id].name}
                    >
                      {on ? '✓ ' : ''}{id === 'F' ? '① m 一定 · 改 F' : '② F 一定 · 改 m'}
                    </button>
                  )
                })}
              </div>
            </div>

            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.4 } : null) }}>{s.series === 'F' ? '⚖ 槽码质量（盘 10 g + 槽码 5 g/个）' : '⚖ 小车质量（200 g + 50 g 砝码）'}</span>
                <b style={{ ...styles.ctlVal, color: C_BLUE, ...(compact ? { fontSize: 9 } : null) }}>m = {cond.mG} g</b>
              </div>
              <div style={styles.btnRow}>
                {conds.map((c) => {
                  const on = s.condId === c.id
                  const had = recsNow.some((r) => r.condId === c.id)
                  return (
                    <button
                      key={c.id}
                      type="button"
                      data-act="cond"
                      data-val={c.id}
                      data-had={had ? '1' : '0'}
                      className={`res-sample${on ? ' is-on' : ''}`}
                      style={{ ...styles.chipBtn, ...(on ? styles.chipOn : null), ...(had ? styles.chipHad : null), ...(compact ? { fontSize: 8.6, padding: '4px 1px' } : null) }}
                      onClick={() => onCond(c.id)}
                    >
                      {on ? '✓' : had ? '✓' : ''}{c.short}
                    </button>
                  )
                })}
              </div>
            </div>

            <button
              type="button" className="res-primary res-start" data-act="release"
              style={{ ...styles.startBtn, ...(compact ? { padding: '6px 4px', fontSize: 11 } : null) }}
              onClick={onRelease}
            >
              {s.anim ? '⏳ 释放中：小车运动、打点计时器打点…' : '▶ 接通电源，释放小车'}
            </button>

            <div className="res-readrow" style={styles.readRow}>
              {htmlRead.map((c) => (
                <div key={c.k} data-read={c.k} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8 } : null) }}>
                  <span>{c.label}</span>
                  <b style={{ color: c.color, fontSize: compact ? 9 : 10, fontFamily: MONO }}>{c.val}</b>
                  <em style={{ fontStyle: 'normal', fontSize: compact ? 7.2 : 7.8, color: '#90A4AE' }}>{c.sub}</em>
                </div>
              ))}
            </div>

            <button
              type="button" className="res-primary res-start res-drive" data-act="plot"
              style={{
                ...styles.actBtn,
                ...(plotted ? { borderColor: '#2E7D32', background: '#E8F5E9', color: '#1B5E20' } : recsNow.length >= MIN_TRIALS && !s.plotAnim ? { borderColor: '#6A1B9A', background: '#F3E5F5', color: '#4A148C' } : null),
                ...btnCompact,
              }}
              onClick={onPlot}
            >
              {s.plotAnim && s.plotAnim.series === s.series ? '📐 正在描点作图…' : plotted ? `✓ 已作图：${SERIES[s.series].title}` : `📈 描点作图与拟合（${recsNow.length}/${MIN_TRIALS}）`}
            </button>

            <div style={styles.records} data-role="records">
              <div style={styles.recTitle}>📋 数据记录（m 一定 {recF}/5 · F 一定 {recM}/5）</div>
              {recsNow.length === 0 && <div style={{ color: '#90A4AE' }}>还没有数据：选条件 → 释放小车 → 纸带逐差法 → 记录。</div>}
              {recsNow.length > 0 && (
                <div style={{ ...styles.recRow, borderTop: 'none', paddingTop: 0, color: '#90A4AE' }}>
                  {s.series === 'F' ? '条件   F/N      a/(m/s²)   m·a/N' : '条件   m/g   1/m     a/(m/s²)'}
                </div>
              )}
              {recsNow.map((r) => (
                <div key={r.condId} style={styles.recRow}>
                  {s.series === 'F'
                    ? <b style={{ color: C_TEAL }}>{r.condId}  {r.F.toFixed(3)}  {r.aTape.toFixed(3)}   {r.ma.toFixed(3)}</b>
                    : <b style={{ color: C_TEAL }}>{r.condId}  {r.mG}  {(1 / r.mKg).toFixed(2)}  {r.aTape.toFixed(3)}</b>}
                </div>
              ))}
              {plotted && (
                <div style={{ ...styles.recRow, color: plotted.pass ? C_GREEN : C_RED }}>
                  <b>
                    {s.series === 'F'
                      ? `k = ${plotted.fit.k.toFixed(3)} vs 1/m = ${plotted.target.toFixed(3)}（偏差 ${fmtPct(plotted.relPct)} ${plotted.pass ? '✓' : '✗'}）R²=${plotted.fit.r2.toFixed(4)}`
                      : `k = ${plotted.fit.k.toFixed(4)} vs F = ${plotted.target.toFixed(4)}（偏差 ${fmtPct(plotted.relPct)} ${plotted.pass ? '✓' : '✗'}）R²=${plotted.fit.r2.toFixed(4)}`}
                  </b>
                </div>
              )}
            </div>

            <button
              type="button" className="res-primary res-start res-drive"
              data-act="conclude"
              style={{ ...styles.actBtn, ...(concl.done ? { borderColor: '#E65100', background: '#FFB74D', color: '#fff', textShadow: '0 1px 2px rgba(120,50,0,0.35)' } : null), ...btnCompact }}
              onClick={onConclude}
            >
              ✓ 得出结论（{concl.count}/2 个系列）
            </button>

            <div
              style={{
                ...styles.conclusion,
                ...(concludedNow ? styles.concOk : concl.done ? styles.concPart : styles.concHint),
                ...(compact ? { fontSize: 8.8, padding: '4px 6px' } : null),
              }}
              data-role="conclusion"
              data-done={concludedNow ? '1' : '0'}
            >
              <b style={{ color: concludedNow ? C_GREEN : concl.done ? C_ORANGE : '#546E7A' }}>{conclusionView.head}</b>{conclusionView.text}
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

function balancedNow(s) { return s.balanced && !!s.pushedPad }
const C_GRAY = '#78909C'

/* ================================================================== */
/* 样式（与 NbParallelogramLab 同一套实验台外观）                        */
/* ================================================================== */
const styles = {
  wrap: { display: 'flex', width: '100%', height: '100%', minHeight: 0, background: '#F4F7FA' },
  wrapStack: { flexDirection: 'column', overflowY: 'auto' },
  pane: { flex: '1 1 auto', minWidth: 0, minHeight: 0, position: 'relative', background: '#F4F7FA', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  paneStack: { flex: '0 0 auto', height: 260 },
  canvasWrap: { position: 'relative', width: '100%', height: '100%' },
  canvas: { display: 'block', width: '100%', height: '100%', cursor: 'default', touchAction: 'manipulation' },
  bench: {
    width: 292, flex: '0 0 292px', minHeight: 0, background: '#fff', borderLeft: '1px solid #DDE5ED',
    boxShadow: '-6px 0 18px rgba(38,50,56,0.04)', display: 'flex', flexDirection: 'column',
    padding: '8px 10px 8px', boxSizing: 'border-box', gap: 6, overflowY: 'auto',
  },
  benchCompact: { width: 226, flex: '0 0 226px', padding: '6px 7px 36px', gap: 5 },
  benchStack: { width: '100%', flex: '1 1 auto', minHeight: 0, borderLeft: 'none', borderTop: '1px solid #DDE5ED', boxShadow: '0 -6px 18px rgba(38,50,56,0.06)' },
  benchHead: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 6 },
  benchTitle: { fontSize: 12.4, fontWeight: 800, color: '#263238', whiteSpace: 'nowrap' },
  benchSub: { fontSize: 9, color: '#90A4AE', whiteSpace: 'nowrap', flexShrink: 0 },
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
    color: '#37474F', borderRadius: 7, padding: '2px 3px 1px', fontSize: 9, lineHeight: 1.12, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit',
  },
  palCardOnSmall: {
    display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 0, border: '1px solid #A5D6A7', background: '#F1F8E9',
    color: '#2E7D32', borderRadius: 7, padding: '2px 3px 1px', fontSize: 9, lineHeight: 1.12, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit',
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
  ctlLabel: { fontSize: 10.1, fontWeight: 800, color: '#37474F', whiteSpace: 'nowrap' },
  ctlVal: { fontSize: 10.1, fontWeight: 800, whiteSpace: 'nowrap', fontFamily: MONO },
  btnRow: { display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap', rowGap: 4 },
  actBtn: {
    width: '100%', borderWidth: 1.5, borderStyle: 'solid', borderColor: '#FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8,
    padding: '6px 4px', fontSize: 11.2, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', lineHeight: 1.3, flexShrink: 0,
  },
  surfBtn: {
    flex: 1, border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 8, padding: '5px 3px', fontSize: 10,
    fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  },
  surfOnB: { border: '1.5px solid #66BB6A', background: '#E8F5E9', color: '#1B5E20', fontWeight: 800 },
  chipBtn: {
    flex: '1 1 0', border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 7, padding: '5px 1px', fontSize: 9.6,
    fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap', minWidth: 0,
  },
  chipOn: { border: '1.5px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 800 },
  chipHad: { borderColor: '#A5D6A7', background: '#F1F8E9', color: '#2E7D32' },
  tapeInfo: { display: 'flex', flexDirection: 'column', gap: 3, fontSize: 9.6, color: '#37474F', lineHeight: 1.5 },
  readRow: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 },
  readCard: { display: 'flex', flexDirection: 'column', gap: 1, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '4px 5px', fontSize: 8.2, color: '#78909C', minWidth: 0 },
  records: { display: 'flex', flexDirection: 'column', gap: 3, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '5px 7px', fontSize: 8.2, color: '#455A64', lineHeight: 1.5, fontFamily: MONO },
  recTitle: { fontWeight: 800, color: '#37474F', fontSize: 9.2, fontFamily: 'inherit' },
  recRow: { borderTop: '1px dashed #E0E7EE', paddingTop: 3, wordBreak: 'break-all' },
  tipBox: { fontSize: 9.2, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8, padding: '5px 8px', lineHeight: 1.55 },
  conclusion: { borderRadius: 8, padding: '6px 8px', fontSize: 10.2, lineHeight: 1.6, whiteSpace: 'pre-wrap' },
  concOk: { background: '#F1F8E9', border: '1px solid #A5D6A7', color: '#33691E' },
  concPart: { background: '#FFF8E1', border: '1px solid #FFE082', color: '#6A4A12' },
  concHint: { background: '#F8FAFC', border: '1px solid #DDE5ED', color: '#546E7A' },
  resetBtn: { width: '100%', border: '1px solid #CFD8DC', background: '#fff', color: '#546E7A', borderRadius: 8, padding: '6px 6px', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0 },
}