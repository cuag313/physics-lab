/**
 * NbUniformAccelLab.jsx — Tab2「自己动手」研究匀变速直线运动（高中力学 · 必修一）
 *
 * 对标 NB（NOBOOK 高中必修 1 模板页「Measure velocity with a ticker-tape timer」）：
 *   装配 6 件（带滑轮长木板 → 学生电源 → 打点计时器 → 纸带 → 小车 → 钩码）
 *   → 调条件（钩码 1 / 2 / 3 只）→ 🔌 接通电源 → ▶ 释放小车（须先通电，否则提示）
 *   → 小车拖纸带匀加速前进、50 Hz 打点（由密变疏）→ 到终点自动停 → ✂ 取下纸带
 *   → 纸带特写 + 刻度尺：计数点 O..F、读数 d₁..d₆、前三段 / 后三段括线、逐差法三行公式
 *   → ✓ 记录这组数据（按钩码数去重）→ 换钩码再测一条 → ✓ 得出结论（≥2 组且钩码数不同）
 * 口径全部来自 uniformAccelModel.js；画法来自 uniformAccelRig.js（设计坐标 720×480 原点居中）。
 */
import React, { useEffect, useRef, useState } from 'react'
import {
  motionParams, tapeData, pointVelocity, accelByDiff, successiveDiffs, makeRecord, findRecord,
  concludeUniform, fmtV, fmtA, fmtCm, clampHooks, HOOKS_LIST, N_POINTS, T_COUNT, pointName,
} from './uniformAccelModel'
import {
  drawUaRoom, drawUaApparatus, drawUaTapeView, drawUaCards, drawUaStatus, drawUaFoot,
  UA_PARTS,
} from './uniformAccelRig'
import { drawBuildBanner, drawNextGhost } from './leverRig'

const MONO = 'Consolas, "Courier New", monospace'
const C_RED = '#C62828'
const C_ORANGE = '#E65100'
const C_BLUE = '#1565C0'
const C_GREEN = '#2E7D32'
const C_TEAL = '#00897B'

const ORDER = UA_PARTS
const T_END = (N_POINTS - 1) * T_COUNT + 0.05 // 0.6 s 打满 O..F，再走 0.05 s 停下

const INFO = {
  board: { name: '带滑轮长木板', tip: '木板右端带定滑轮，放在实验桌上' },
  supply: { name: '学生电源', tip: '50 Hz 交流输出，红黑接线柱接打点计时器' },
  ticker: { name: '打点计时器', tip: '接 50 Hz 交流电，每 0.02 s 打一个点' },
  tape: { name: '纸带', tip: '穿过计时器限位孔，右端固定在小车后面' },
  car: { name: '小车', tip: '先停在靠近打点计时器处' },
  hooks: { name: '钩码', tip: '细绳跨过滑轮挂 1–3 只钩码（每只 50 g ≈ 0.5 N）' },
}
const INSTALL_MSG = {
  board: '木板放正了：右端滑轮伸出桌边，左端留给打点计时器。',
  supply: '学生电源摆在左上方：红、黑导线接到打点计时器的两个接线柱。',
  ticker: '打点计时器固定在木板左端，纸带从限位孔穿过。',
  tape: '纸带穿过计时器，左端露出、右端固定在小车后面。',
  car: '小车停在靠近打点计时器的地方（纸带拉直）。',
  hooks: '细绳跨过滑轮挂上钩码。六件器材齐了！',
}
const ALL_ON = { board: true, supply: true, ticker: true, tape: true, car: true, hooks: true }

const GHOSTS = {
  board: { x: -182, y: 88, w: 324, h: 36, txt: '带滑轮长木板' },
  supply: { x: -197, y: -162, w: 134, h: 80, txt: '学生电源' },
  ticker: { x: -172, y: 54, w: 64, h: 58, txt: '计时器' },
  tape: { x: -262, y: 72, w: 122, h: 22, txt: '纸带' },
  car: { x: -122, y: 64, w: 66, h: 52, txt: '小车' },
  hooks: { x: 128, y: 66, w: 44, h: 74, txt: '钩码' },
}

function initState() {
  return {
    phase: 'build', // build | run | tape
    installed: {},
    hooks: 2,
    sub: 'idle', // idle | powered | moving | stopped
    powered: false,
    t0: 0,
    tSim: 0,
    x: 0,
    records: [],
    concluded: false,
    msg: '把 6 件器材按顺序装好：带滑轮长木板 → 学生电源 → 打点计时器 → 纸带 → 小车 → 钩码。',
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
    o.stop(audioCtx.currentTime + dur)
  } catch { /* ignore */ }
}
function tickSound() { beep(1320, 0.05, 0.05, 'triangle') }
function dingSound() { beep(1568, 0.12, 0.06); setTimeout(() => beep(2093, 0.14, 0.05), 80) }

/* ---------------- 器材小图标 ---------------- */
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
        <rect x="14" y="12" width="36" height="22" rx="3" fill="#C9D2D9" stroke="#5E6B76" strokeWidth="1" />
        <rect x="20" y="8" width="5" height="6" rx="1.2" fill="#D32F2F" />
        <rect x="36" y="8" width="5" height="6" rx="1.2" fill="#1C1F22" />
        <rect x="6" y="20" width="52" height="5" rx="1" fill="#F7F4EC" stroke="#A79F8C" strokeWidth="0.8" />
        <circle cx="26" cy="22.5" r="3.4" fill="#37474F" />
        <circle cx="26" cy="22.5" r="1.2" fill="#FFD54F" />
      </svg>
    )
  }
  if (kind === 'tape') {
    return (
      <svg {...common}>
        <rect x="6" y="17" width="52" height="9" rx="1.4" fill="#F7F4EC" stroke="#A79F8C" strokeWidth="1" />
        <path d="M12 21.5h1.4M14.6 21.5h1.4M17.4 21.5h1.4M20.6 21.5h1.6M24.4 21.5h1.6M28.8 21.5h1.8M33.6 21.5h1.8M39 21.5h2M45 21.5h2" stroke="#3A3F45" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    )
  }
  if (kind === 'car') {
    return (
      <svg {...common}>
        <rect x="12" y="12" width="40" height="16" rx="3" fill="#D32F2F" stroke="#7F1D1A" strokeWidth="1" />
        <rect x="16" y="14.5" width="30" height="3" rx="1.2" fill="#FF8A80" opacity="0.7" />
        <circle cx="21" cy="31" r="5" fill="#262B30" /><circle cx="21" cy="31" r="2" fill="#AEB8C0" />
        <circle cx="43" cy="31" r="5" fill="#262B30" /><circle cx="43" cy="31" r="2" fill="#AEB8C0" />
      </svg>
    )
  }
  return (
    <svg {...common}>
      <path d="M32 2v10" stroke="#D7DEE4" strokeWidth="1.6" />
      <rect x="22" y="13" width="20" height="9" rx="2" fill="#D5DDE3" stroke="#6B7A86" strokeWidth="1" />
      <rect x="22" y="24" width="20" height="9" rx="2" fill="#C3CCD3" stroke="#6B7A86" strokeWidth="1" />
      <path d="M32 33v5" stroke="#B0BEC5" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  )
}

function drawScene(ctx, S, clock, compact) {
  drawUaRoom(ctx)
  const ins = S.installed
  if (S.phase === 'build') {
    drawUaApparatus(ctx, {
      hooks: S.hooks, x: 0, tSim: 0, powered: false, moving: false, clock,
      parts: { board: !!ins.board, supply: !!ins.supply, ticker: !!ins.ticker, tape: !!ins.tape, car: !!ins.car, hooks: !!ins.hooks },
    })
    const next = ORDER.find((k) => !ins[k])
    const n = ORDER.filter((k) => ins[k]).length
    if (next) drawNextGhost(ctx, GHOSTS[next], clock, ORDER.indexOf(next))
    drawBuildBanner(ctx, `🧰 装配器材（${n}/${ORDER.length}）`, next ? `下一件：${INFO[next].name} — ${INFO[next].tip}` : '', compact)
    return
  }

  const foot = '打点计时器 50 Hz（0.02 s/点）· 每 5 点取 1 计数点 → T = 0.1 s · 钩码 50 g ≈ 0.5 N/只 · a = F/M（忽略摩擦，M = 1.0 kg）'
  if (S.phase === 'run') {
    const p = motionParams(S.hooks)
    const tSim = S.sub === 'idle' ? 0 : S.tSim
    const xNow = S.sub === 'idle' ? 0 : S.x
    const vNow = p.v0 + p.a * tSim
    const on = S.powered || S.sub === 'moving'
    ctx.save()
    ctx.translate(-110, 12)
    ctx.scale(0.8, 0.8)
    drawUaApparatus(ctx, { hooks: S.hooks, x: xNow, tSim, powered: on, moving: S.sub === 'moving', clock, letters: false, parts: ALL_ON })
    // eslint 无意：on = 已通电（待释放或运动中）
    ctx.restore()
    drawUaCards(ctx, [
      { label: '钩码拉力 F', val: `${p.F.toFixed(1)} N`, color: C_RED, sub: `${S.hooks} 只钩码 × 0.5 N`, fs: 19 },
      { label: '运动时间 t', val: `${tSim.toFixed(2)} s`, color: C_BLUE, sub: '释放小车起计时', fs: 19 },
      { label: '位移 x', val: `${(xNow * 100).toFixed(1)} cm`, color: C_ORANGE, sub: 'x = v₀t + ½at²', fs: 19 },
      { label: '速度 v', val: `${vNow.toFixed(2)} m/s`, color: C_GREEN, sub: 'v = v₀ + at', fs: 19 },
    ])
    let badge = `待接通电源 · 钩码 ${S.hooks} 只（F = ${p.F.toFixed(1)} N）`
    let tone = 'warn'
    if (S.sub === 'powered') { badge = '电源已接通 ✓ 50 Hz 打点中 · 点「▶ 释放小车」'; tone = 'calc' }
    else if (S.sub === 'moving') { badge = `小车被钩码拉动：拖纸带加速前进… t = ${tSim.toFixed(2)} s`; tone = 'calc' }
    else if (S.sub === 'stopped') { badge = `小车到终点 ✓ 纸带打好了（${S.hooks} 只钩码）· 点「✂ 取下纸带」`; tone = 'good' }
    drawUaStatus(ctx, badge, tone)
    drawUaFoot(ctx, foot)
    return
  }

  // tape 分析视图
  const t = tapeData(S.hooks)
  drawUaTapeView(ctx, {
    hooks: S.hooks, y: -44, letters: true, showD: true, ruler: true,
    brackets: [
      { k1: 0, k2: 3, label: '前三段 s₁+s₂+s₃', color: '#1E88E5', yy: -112 },
      { k1: 3, k2: 6, label: '后三段 s₄+s₅+s₆', color: '#EF6C00', yy: -112 },
    ],
  })
  const vD = pointVelocity({ hooks: S.hooks, k: 4 })
  const aDiff = accelByDiff(S.hooks)
  const diffs = successiveDiffs(S.hooks)
  const s = t.s
  const lines = [
    `v_D = (s₄+s₅)/(2T) = (${(s[3] * 100).toFixed(2)}+${(s[4] * 100).toFixed(2)}) cm ÷ ${(2 * T_COUNT).toFixed(1)} s = ${vD.toFixed(2)} m/s`,
    `Δs = s₂−s₁ = … = ${(diffs[0] * 100).toFixed(2)} cm（恒定）→ 匀加速直线运动`,
    `a = [(s₄+s₅+s₆) − (s₁+s₂+s₃)] / (3T)² = (${((s[3] + s[4] + s[5]) * 100).toFixed(2)}−${((s[0] + s[1] + s[2]) * 100).toFixed(2)}) cm ÷ ${(9 * T_COUNT * T_COUNT).toFixed(2)} s² = ${aDiff.toFixed(2)} m/s²`,
  ]
  lines.forEach((ln, i) => {
    const y = 96 + i * 34
    const bx = -340
    const bw = 680
    ctx.save()
    ctx.font = `800 14px Consolas, "Courier New", monospace`
    const tw = ctx.measureText(ln).width
    ctx.restore()
    const fs = Math.min(14, 14 * (bw - 28) / Math.max(1, tw))
    ctx.fillStyle = i === 2 ? 'rgba(232,245,233,0.96)' : 'rgba(255,255,255,0.95)'
    ctx.strokeStyle = i === 2 ? '#66BB6A' : '#DDE5ED'
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.roundRect ? ctx.roundRect(bx, y - 14, bw, 28, 8) : ctx.rect(bx, y - 14, bw, 28)
    ctx.fill(); ctx.stroke()
    ctx.fillStyle = i === 2 ? '#1B5E20' : '#37474F'
    ctx.font = `800 ${fs}px Consolas, "Courier New", monospace`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(ln, 0, y + 0.5)
  })
  drawUaStatus(ctx, `纸带打好 ✓ 计数点 ${pointName(0)}–${pointName(6)} 已标出（每 5 点取 1 点，T = 0.1 s）· 点「✓ 记录这组数据」`, 'good')
  drawUaFoot(ctx, foot)
}

export default function NbUniformAccelLab() {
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
  const R_ = useRef({ W: 720, H: 480, k: 1, dpr: 1 })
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
      const k = Math.min(w / 720, h / 480) || 1
      R.k = k
      R.dpr = dpr
      R.W = w / k
      R.H = h / k
    }
    resize()

    const loop = (now) => {
      const S = S_.current
      const clock = now / 1000
      S.clock = clock
      if (S.sub === 'moving') {
        const dt = clock - S.t0
        const tt = Math.min(dt, T_END)
        const p = motionParams(S.hooks)
        S.tSim = tt
        S.x = p.v0 * tt + 0.5 * p.a * tt * tt
        if (dt >= T_END) {
          S.sub = 'stopped'
          S.powered = false
          S.msg = `小车到终点 ✓ 计时器停止打点（${S.hooks} 只钩码）。纸带打好了：点「✂ 取下纸带」，到纸带上取计数点、用逐差法算加速度。`
          dingSound()
        }
      }
      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const sc = R.k * (R.dpr || 1)
      ctx.setTransform(sc, 0, 0, sc, canvas.width / 2, canvas.height / 2)
      drawScene(ctx, S, clock, compactRef.current)
      ctx.restore()

      // 运动中每 0.1 s 刷新一次 DOM 读数；状态切换立即刷新
      const bucket = S.sub === 'moving' ? Math.floor(S.tSim * 10) : 0
      const key = `${S.phase}|${Object.values(S.installed).filter(Boolean).length}|${S.hooks}|${S.sub}|${bucket}|${S.records.length}|${S.concluded ? 1 : 0}|${S.msg}`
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

  /* ---------------- 交互 ---------------- */
  function installPart(k) {
    const s = S_.current
    if (s.phase !== 'build') return
    const nextPart = ORDER.find((x) => !s.installed[x])
    if (k !== nextPart) {
      s.msg = `「${INFO[k].name}」先等等：要先装「${INFO[nextPart].name}」（第 ${ORDER.indexOf(nextPart) + 1} 个）。`
      tickSound()
      bump()
      return
    }
    s.installed[k] = true
    s.msg = INSTALL_MSG[k]
    tickSound()
    if (ORDER.every((x) => s.installed[x])) {
      s.phase = 'run'
      s.msg = '六件器材装好了！先点「🔌 接通电源」，再点「▶ 释放小车」（顺序不能反）。'
    }
    bump()
  }
  function installNext() {
    const n = ORDER.find((x) => !S_.current.installed[x])
    if (n) installPart(n)
  }

  function setHooks(n) {
    const s = S_.current
    if (s.phase !== 'run') return
    if (s.sub === 'moving') return
    if (s.sub === 'stopped') {
      s.msg = `纸带已经打好了（${s.hooks} 只钩码）：先点「✂ 取下纸带」分析完、记录，再换钩码重新打一条。`
      tickSound()
      bump()
      return
    }
    const h = clampHooks(n)
    if (h === s.hooks) return
    s.hooks = h
    s.sub = 'idle'
    s.powered = false
    s.tSim = 0
    s.x = 0
    const p = motionParams(h)
    s.msg = `换成 ${h} 只钩码：F = ${p.F.toFixed(1)} N，模型 a = ${p.a.toFixed(2)} m/s²。先点「🔌 接通电源」。`
    tickSound()
    bump()
  }

  function onPower() {
    const s = S_.current
    if (s.phase !== 'run' || s.sub === 'moving' || s.sub === 'stopped') return
    unlockAudio()
    tickSound()
    if (s.sub === 'idle') {
      s.sub = 'powered'
      s.powered = true
      s.tSim = 0
      s.x = 0
      s.msg = '电源已接通：打点计时器 50 Hz 振动打点（每 0.02 s 一点）。点「▶ 释放小车」放开纸带。'
    } else {
      s.sub = 'idle'
      s.powered = false
      s.msg = '电源已关闭：先没有接通电源就释放，小车跑了纸带上却没有点。准备好再接通电源。'
    }
    bump()
  }

  function onRelease() {
    const s = S_.current
    if (s.phase !== 'run' || s.sub === 'moving' || s.sub === 'stopped') return
    unlockAudio()
    if (s.sub !== 'powered') {
      s.msg = '⚠ 先接通电源，再释放纸带！否则纸带上可能没有点或开头缺一段——这是实验顺序的硬要求。'
      tickSound()
      bump()
      return
    }
    tickSound()
    s.sub = 'moving'
    s.t0 = s.clock
    s.tSim = 0
    s.x = 0
    s.msg = '小车被钩码拉动：拖着纸带加速前进，计时器 50 Hz 打点… 看纸带上的点由密变疏。'
    bump()
  }

  function onTake() {
    const s = S_.current
    if (s.phase !== 'run' || s.sub !== 'stopped') return
    s.phase = 'tape'
    s.msg = `纸带取下来了（${s.hooks} 只钩码）：标出计数点 O..F，量出 d₁..d₆ 与各段 s₁..s₆；用逐差法算出 a，再点「✓ 记录这组数据」。`
    tickSound()
    bump()
  }

  function onRecord() {
    const s = S_.current
    if (s.phase !== 'tape') return
    if (findRecord(s.records, { hooks: s.hooks })) return
    const rec = makeRecord(s.hooks)
    s.records = [...s.records, rec]
    s.concluded = false
    s.msg = `已记录第 ${s.records.length} 组：${rec.text}。点「↻ 换钩码再测一条」改钩码数再打一条纸带；点「✓ 得出结论」看对比。`
    dingSound()
    bump()
  }

  function onAgain() {
    const s = S_.current
    if (s.phase !== 'tape') return
    s.phase = 'run'
    s.sub = 'idle'
    s.powered = false
    s.tSim = 0
    s.x = 0
    s.msg = `回到实验台（记录保留 ${s.records.length} 组）：换用不同个数的钩码，先点「🔌 接通电源」再「▶ 释放小车」。`
    tickSound()
    bump()
  }

  function onConclude() {
    const s = S_.current
    if (s.phase !== 'tape') return
    s.concluded = true
    unlockAudio()
    tickSound()
    bump()
  }

  function resetAll() {
    const rec = S_.current.records
    S_.current = { ...initState(), records: rec }
    lastKey.current = ''
    tickSound()
    bump()
  }

  /* ---------------- 视图派生 ---------------- */
  const s = S_.current
  const st = motionParams(s.hooks)
  const isTape = s.phase === 'tape'
  const rec = findRecord(s.records, { hooks: s.hooks })
  const already = !!rec
  const aDiff = accelByDiff(s.hooks)
  const diffs = successiveDiffs(s.hooks)
  const vD = pointVelocity({ hooks: s.hooks, k: 4 })
  const concl = concludeUniform(s.records)
  const canRecord = isTape && !already
  const installedCount = ORDER.filter((k) => s.installed[k]).length
  const nextPart = ORDER.find((k) => !s.installed[k])

  let statusHeading = ''
  let stepTone = C_BLUE
  if (s.phase === 'build') { statusHeading = `装配器材 ${installedCount}/${ORDER.length}`; stepTone = C_ORANGE }
  else if (s.phase === 'run') {
    if (s.sub === 'idle') { statusHeading = `待接通电源 · 钩码 ${s.hooks} 只（F = ${st.F.toFixed(1)} N）`; stepTone = C_BLUE }
    else if (s.sub === 'powered') { statusHeading = '电源已接通 · 50 Hz 打点中'; stepTone = C_GREEN }
    else if (s.sub === 'moving') { statusHeading = `小车被拉动中… t = ${s.tSim.toFixed(2)} s`; stepTone = C_BLUE }
    else { statusHeading = `小车到终点 ✓ 纸带打好了（${s.hooks} 只钩码）`; stepTone = C_GREEN }
  } else { statusHeading = `纸带分析 · ${s.hooks} 只钩码 → a = ${aDiff.toFixed(2)} m/s²`; stepTone = C_GREEN }

  const powerLabel = s.sub === 'powered' ? '⏻ 关闭电源' : '🔌 接通电源'
  const powerDisabled = s.sub === 'moving' || s.sub === 'stopped'
  const relDisabled = s.sub === 'moving' || s.sub === 'stopped'

  let conclusionView
  if (!s.concluded) {
    conclusionView = {
      tone: 'hint', head: '结论区：',
      text: s.records.length === 0
        ? '先打纸带、取纸带、算 a 并「✓ 记录这组数据」。要得结论：至少记 2 组、且钩码数不同（改拉力再看 a 怎么变）。'
        : `已记录 ${concl.valid} 组有效数据（钩码数不同：${concl.hasCompare ? '✓' : '✗'}）。${concl.done ? '条件齐了，点「✓ 得出结论」。' : concl.hint}`,
    }
  } else if (concl.done) {
    conclusionView = { tone: 'ok', head: '结论：', text: `${concl.okText.replace(/^结论[:：]\s*/, '')}\n${concl.lines.join('\n')}` }
  } else {
    conclusionView = { tone: 'part', head: '还不能下结论：', text: `${concl.hint}（已有 ${concl.valid} 组有效数据、钩码数不同：${concl.hasCompare ? '✓' : '✗'}）` }
  }

  const tipText = '打点计时器接 50 Hz 交流电，打点周期 0.02 s；每 5 个点取 1 个计数点，相邻计数点时间间隔 T = 0.1 s。纸带 7 个计数点 O..F、6 段位移 s₁..s₆ = d₁, d₂−d₁, … ；瞬时速度用对称平均 v_D = (s₄+s₅)/(2T)；相邻位移差 Δs = aT²；逐差法 a = [(s₄+s₅+s₆)−(s₁+s₂+s₃)]/(3T)²。模型口径：小车总质量 M = 1.0 kg、每只钩码 50 g ≈ 0.5 N，忽略摩擦与纸带阻力：F = 0.5n N、a = F/M = 0.50/1.00/1.50 m/s²（1/2/3 只钩码），释放初速度 v₀ = 0.20 m/s。结论需 ≥2 组记录且钩码数不同。'

  const htmlRead = isTape
    ? [
      { k: 'vD', label: 'v_D（D 点）', val: fmtV(vD), color: C_BLUE, sub: '(s₄+s₅)/(2T)' },
      { k: 'ds', label: '相邻差 Δs', val: fmtCm(diffs[0]), color: C_ORANGE, sub: `aT² = ${fmtCm(diffs[0])}` },
      { k: 'a', label: '逐差法 a', val: fmtA(aDiff), color: C_GREEN, sub: '[(s₄+s₅+s₆)−(s₁+s₂+s₃)]/(3T)²' },
      { k: 'F', label: '拉力 F', val: `${st.F.toFixed(1)} N`, color: C_RED, sub: `${s.hooks} 只钩码 × 0.5 N` },
    ]
    : [
      { k: 'F', label: '钩码拉力 F', val: `${st.F.toFixed(1)} N`, color: C_RED, sub: `${s.hooks} 只 × 0.5 N` },
      { k: 't', label: '时间 t', val: `${(s.sub === 'idle' ? 0 : s.tSim).toFixed(2)} s`, color: C_BLUE, sub: '释放起计时' },
      { k: 'x', label: '位移 x', val: `${((s.sub === 'idle' ? 0 : s.x) * 100).toFixed(1)} cm`, color: C_ORANGE, sub: 'x = v₀t + ½at²' },
      { k: 'v', label: '速度 v', val: `${(st.v0 + st.a * (s.sub === 'idle' ? 0 : s.tSim)).toFixed(2)} m/s`, color: C_GREEN, sub: 'v = v₀ + at' },
    ]

  return (
    <div className="res" style={{ ...styles.wrap, ...(compact && portrait ? styles.wrapStack : null) }}>
      <div className="res-canvas" style={{ ...styles.pane, ...(compact && portrait ? styles.paneStack : null) }}>
        <div style={styles.canvasWrap}>
          <canvas ref={canvasRef} style={styles.canvas} />
        </div>
      </div>

      <aside className="res-bench" style={{ ...styles.bench, ...(compact ? (portrait ? styles.benchStack : styles.benchCompact) : null) }}>
        <div style={styles.benchHead}>
          <span style={{ ...styles.benchTitle, ...(compact ? { fontSize: 11.4 } : null) }}>{compact ? '🏗️ 研究匀变速直线运动' : '🧰 研究匀变速直线运动'}</span>
          <span style={styles.benchSub}>{s.phase === 'build' ? '自己动手 · 装配 6 件' : isTape ? '纸带 · 逐差法' : '电源 · 钩码 · 释放'}</span>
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
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🪝 钩码（1–3 只，每只 0.5 N）</span>
                <b style={{ ...styles.ctlVal, color: C_BLUE, ...(compact ? { fontSize: 9.2 } : null) }}>{compact ? `F ${st.F.toFixed(1)} N · a ${st.a.toFixed(1)}` : `a理 = ${st.a.toFixed(2)} m/s²`}</b>
              </div>
              <div style={styles.btnRow}>
                {HOOKS_LIST.map((h) => {
                  const on = s.hooks === h
                  return (
                    <button
                      key={h}
                      type="button" data-act="hooks" data-val={String(h)} className={`res-sample${on ? ' is-on' : ''}`}
                      style={{ ...styles.surfBtn, ...(on ? styles.surfOnO : null), ...(compact ? { fontSize: 9.4, padding: '4px 2px' } : null) }}
                      onClick={() => setHooks(h)}
                      title={`挂 ${h} 只钩码：F = ${(h * 0.5).toFixed(1)} N`}
                    >
                      {h} 只 · {h * 0.5} N
                    </button>
                  )
                })}
              </div>
            </div>

            <button
              type="button" className="res-primary res-start"
              data-act="power" disabled={powerDisabled}
              style={{ ...styles.actBtn, ...(powerDisabled ? styles.actBtnDim : (s.sub === 'powered' ? { borderColor: '#2E7D32', background: '#E8F5E9', color: '#1B5E20' } : { borderColor: '#1E88E5', background: '#E3F2FD', color: '#0D47A1' })), ...(compact ? { padding: '5px 4px', fontSize: 10.4 } : null) }}
              onClick={onPower}
            >
              {powerLabel}
            </button>

            <button
              type="button" className="res-primary res-start res-drive"
              data-act="release" disabled={relDisabled}
              style={{ ...styles.actBtn, ...(relDisabled ? styles.actBtnDim : { borderColor: '#FB8C00', background: '#FFF3E0', color: '#E65100' }), ...(compact ? { padding: '6px 4px', fontSize: 10.6 } : null) }}
              onClick={onRelease}
            >
              {s.sub === 'moving' ? '⏳ 小车被拉动中…' : s.sub === 'stopped' ? '✓ 小车已到终点' : '▶ 释放小车'}
            </button>

            <button
              type="button" className="res-primary res-start"
              data-act="take" disabled={s.sub !== 'stopped'}
              style={{ ...styles.actBtn, ...(s.sub !== 'stopped' ? styles.actBtnDim : { borderColor: '#6A1B9A', background: '#F3E5F5', color: '#4A148C' }), ...(compact ? { padding: '5px 4px', fontSize: 10.2 } : null) }}
              onClick={onTake}
            >
              ✂ 取下纸带（看计数点与读数）
            </button>

            <div className="res-readrow" style={styles.readRow}>
              {htmlRead.map((c) => (
                <div key={c.k} data-read={c.k} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8 } : null) }}>
                  <span>{c.label}</span>
                  <b style={{ color: c.color, fontSize: compact ? 9.2 : 10.4, fontFamily: MONO }}>{c.val}</b>
                  <em style={{ fontStyle: 'normal', fontSize: compact ? 7.4 : 8, color: '#90A4AE' }}>{c.sub}</em>
                </div>
              ))}
            </div>
          </>
        )}

        {isTape && (
          <>
            <div className="res-readrow" style={styles.readRow}>
              {htmlRead.map((c) => (
                <div key={c.k} data-read={c.k} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8 } : null) }}>
                  <span>{c.label}</span>
                  <b style={{ color: c.color, fontSize: compact ? 9.2 : 10.4, fontFamily: MONO }}>{c.val}</b>
                  <em style={{ fontStyle: 'normal', fontSize: compact ? 7.4 : 8, color: '#90A4AE' }}>{c.sub}</em>
                </div>
              ))}
            </div>

            <button
              type="button" className="res-primary res-start"
              data-act="record" disabled={!canRecord}
              style={{ ...styles.actBtn, ...(canRecord ? { borderColor: '#2E7D32', background: '#E8F5E9', color: '#1B5E20' } : styles.actBtnDim), ...(compact ? { padding: '5px 4px', fontSize: 10.4 } : null) }}
              onClick={onRecord}
            >
              {already ? `✓ ${s.hooks} 只钩码这组已记录 · 换钩码再测` : '✓ 记录这组数据'}
            </button>

            <button
              type="button" className="res-primary res-start"
              data-act="again"
              style={{ ...styles.actBtn, ...(compact ? { padding: '5px 4px', fontSize: 10 } : null) }}
              onClick={onAgain}
            >
              ↻ 换钩码再测一条纸带
            </button>

            {s.records.length > 0 && (
              <div style={styles.records} data-role="records">
                <div style={styles.recTitle}>
                  📋 记录表（{s.records.length} 组 · 有效 {concl.valid} · 钩码数不同 {concl.hasCompare ? '✓' : '✗'}）
                </div>
                {s.records.map((r, i) => (
                  <div key={r.key} style={styles.recRow}>
                    <b style={{ color: C_TEAL }}>#{i + 1} {r.text}</b>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button" className="res-primary res-start res-drive"
              data-act="conclude"
              style={{ ...styles.actBtn, ...(compact ? { padding: '5px 4px', fontSize: 10.4 } : null) }}
              onClick={onConclude}
            >
              ✓ 得出结论
            </button>

            <div
              style={{
                ...styles.conclusion,
                ...(conclusionView.tone === 'ok' ? styles.concOk : conclusionView.tone === 'part' ? styles.concPart : styles.concHint),
                ...(compact ? { fontSize: 9, padding: '4px 6px' } : null),
              }}
              data-role="conclusion"
              data-done={s.concluded && concl.done ? '1' : '0'}
            >
              <b style={{ color: conclusionView.tone === 'ok' ? C_GREEN : conclusionView.tone === 'part' ? C_ORANGE : '#546E7A' }}>{conclusionView.head}</b>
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
/* 样式（与 NbPulleyLab 同一套实验台外观）                              */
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
    flex: 1, border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 8, padding: '6px 4px', fontSize: 11,
    fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  },
  surfOnO: { border: '1.5px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 800 },
  actBtnDim: { opacity: 0.55, cursor: 'default' },
  readRow: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 },
  readCard: { display: 'flex', flexDirection: 'column', gap: 1, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '4px 5px', fontSize: 8.2, color: '#78909C', minWidth: 0 },
  records: { display: 'flex', flexDirection: 'column', gap: 3, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '5px 7px', fontSize: 8.4, color: '#455A64', lineHeight: 1.5, fontFamily: MONO },
  recTitle: { fontWeight: 800, color: '#37474F', fontSize: 9.2, fontFamily: 'inherit' },
  recRow: { borderTop: '1px dashed #E0E7EE', paddingTop: 3, wordBreak: 'break-all' },
  tipBox: { fontSize: 9.2, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8, padding: '5px 8px', lineHeight: 1.55 },
  conclusion: { borderRadius: 8, padding: '6px 8px', fontSize: 10.2, lineHeight: 1.6, whiteSpace: 'pre-wrap' },
  concOk: { background: '#F1F8E9', border: '1px solid #A5D6A7', color: '#33691E' },
  concPart: { background: '#FFF8E1', border: '1px solid #FFE082', color: '#6A4A12' },
  concHint: { background: '#F8FAFC', border: '1px solid #DDE5ED', color: '#546E7A' },
  resetBtn: { width: '100%', border: '1px solid #CFD8DC', background: '#fff', color: '#546E7A', borderRadius: 8, padding: '6px 6px', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0 },
}