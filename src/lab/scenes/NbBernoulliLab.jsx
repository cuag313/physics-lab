/**
 * NbBernoulliLab.jsx — 伯努利原理（流体压强与流速关系）Tab2「自己动手」写实实验台
 *
 * 三子台（data-sub）：pipe 变截面管道（水流）| wing 机翼升力（风洞/风扇）| paper 吹纸实验（气体射流）
 * 每个子台六段式：装 4 件器材 → 调参数（一次只改一个量）→ 演（通水 / 吹风 / 吹气，0.9 s）→ 读 4 张读数卡
 *   → 记录（未读数 / 重复组合禁用并说明原因）→ 得出结论（缺哪类对照就给哪类提示，齐了才 data-done=1）
 * 改任一条件 → measured = false（回到静止态，必须重演一遍）。画布绘制走 bernoulliRig.js，口径走 bernoulliModel.js。
 */
import React, { useEffect, useRef, useState } from 'react'
import {
  PIPE_D2_OPTIONS, PIPE_D2_DEFAULT, PIPE_V1_MIN, PIPE_V1_MAX, PIPE_V1_STEP, PIPE_V1_DEFAULT, PIPE_HEAD_CM,
  WING_V_MIN, WING_V_MAX, WING_V_STEP, WING_V_DEFAULT, WING_ALPHAS, WING_ALPHA_DEFAULT, WING_TYPE_DEFAULT, WING_TYPES, wingTypeOf, WING_WEIGHT_N, WING_AREA_M2,
  PAPER_V_MIN, PAPER_V_MAX, PAPER_V_STEP, PAPER_V_DEFAULT, PAPER_AREA_M2,
  clampPipeV1, clampPipeD2, pipeState, clampWingV, clampWingAlpha, wingState, clampPaperV, paperState,
  makePipeRecord, findPipeRecord, concludePipe, makeWingRecord, findWingRecord, concludeWing, makePaperRecord, findPaperRecord, concludePaper,
  formatSpeed, formatRatioNum, formatHeadCm, formatPa, formatForceN, formatCl, formatKpa1,
} from './bernoulliModel'
import {
  PIPE_ORDER, PIPE_PART_INFO, PIPE_GHOSTS, PIPE_SUPPORTS,
  WING_ORDER, WING_PART_INFO, WING_GHOSTS,
  PAPER_ORDER, PAPER_PART_INFO, PAPER_GHOSTS,
  drawPipeScene, drawWingScene, drawPaperScene, drawReadCards, drawBuildBanner, drawNextGhost,
} from './bernoulliRig'

const MONO = 'Consolas, "Courier New", monospace'
const C_RED = '#C62828'
const C_BLUE = '#1565C0'
const C_TEAL = '#00695C'
const C_PURPLE = '#6A1B9A'
const C_ORANGE = '#E65100'
const C_GREEN = '#2E7D32'

const RUN_DUR = 0.9

/* ---------------- 音效（失败静默） ---------------- */
let audioCtx = null
function unlockAudio() {
  try {
    if (!audioCtx) {
      const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)
      if (AC) audioCtx = new AC()
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume()
  } catch { /* ignore */ }
}
function beep(freq, dur, gain, type = 'sine') {
  try {
    unlockAudio()
    if (!audioCtx) return
    const o = audioCtx.createOscillator()
    const g = audioCtx.createGain()
    o.type = type
    o.frequency.value = freq
    g.gain.value = gain
    o.connect(g)
    g.connect(audioCtx.destination)
    o.start()
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur)
    o.stop(audioCtx.currentTime + dur)
  } catch { /* ignore */ }
}
function tickSound() { beep(1320, 0.05, 0.05, 'triangle') }
function dingSound() { beep(1760, 0.09, 0.06); setTimeout(() => beep(2093, 0.1, 0.05), 80) }

function easeInOut(p) {
  return p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p)
}
function clamp01(v) { return Math.max(0, Math.min(1, v)) }

/* ---------------- 子台配置 ---------------- */
const SUB_KEYS = ['pipe', 'wing', 'paper']
const SUB_LABEL = { pipe: '🔬 管道', wing: '✈ 机翼', paper: '📄 吹纸' }
const SUB_NAME = { pipe: '变截面管道', wing: '机翼升力', paper: '吹纸实验' }
const CFG = {
  pipe: {
    order: PIPE_ORDER, info: PIPE_PART_INFO, ghosts: PIPE_GHOSTS,
    title: '🔬 变截面管道',
    sub: '调 v₁ / 细管直径 → 通水 → 读数 → 记录',
    initMsg: '把 4 件器材按顺序装好：高位水箱 → 变截面管道 → 两根测压管 → 刻度尺。',
    installMsg: {
      tank: '高位水箱就位：水面高出管中心线 H = 55 cm，总水头恒定。接下来装变截面管道。',
      pipe: '变截面管道接好了：粗段 Ø40 mm + 中间可换细段（Ø30 / Ø20 / Ø16 mm）。接着装两根竖直测压管。',
      tubes: '两根测压管接在粗段和细段的顶部静压孔：下端通水、上端通大气。最后装刻度尺。',
      ruler: '刻度尺（0–55 cm）就位，四件齐了！现在调 v₁ 和细管直径，点「▶ 通水测量」读数。',
    },
    tailTip: `还要装：`,
  },
  wing: {
    order: WING_ORDER, info: WING_PART_INFO, ghosts: WING_GHOSTS,
    title: '✈ 机翼升力',
    sub: '调风速 / 迎角 / 翼型 → 开风扇 → 读数 → 记录',
    initMsg: '把 4 件器材按顺序装好：电风扇 → 托盘测力计 → 机翼模型 → 风速计。',
    installMsg: {
      fan: '电风扇放好（风速 v∞ 0–12 m/s 可调，正对机翼水平吹风）。接着放托盘测力计。',
      scale: `托盘测力计就位：它测的是机翼对托盘的压力 N，静止时 N = 重力 G = ${formatForceN(WING_WEIGHT_N)}。接着装机翼模型。`,
      wing: '机翼模型（翼展 25 cm × 弦长 10 cm，S = 0.025 m²）装在托盘上。最后装风速计。',
      anemo: '风速计放好，四件齐了！现在调风速 v∞、迎角、翼型，点「💨 开风扇吹风」读数。',
    },
    tailTip: '还要装：',
  },
  paper: {
    order: PAPER_ORDER, info: PAPER_PART_INFO, ghosts: PAPER_GHOSTS,
    title: '📄 吹纸实验',
    sub: '调吹气风速 → 吹气 → 读数 → 记录',
    initMsg: '把 4 件器材按顺序装好：铁架台 → 左纸 → 右纸 → 吹气嘴。',
    installMsg: {
      stand: '铁架台就位（立杆 + 横杆）。接着挂左纸。',
      paperL: '左纸（10 cm × 20 cm）上端卷成圆筒挂在横杆上，自然下垂。接着挂右纸。',
      paperR: '右纸挂好了：两张纸相距 4.0 cm 平行下垂。最后装吹气嘴。',
      nozzle: '吹气嘴接好小气泵（0–16 m/s），四件齐了！调吹气风速，点「💨 吹气」看两张纸怎么动。',
    },
    tailTip: '还要装：',
  },
}
const ALL_PARTS = {
  pipe: { tank: true, pipe: true, tubes: true, ruler: true },
  wing: { fan: true, scale: true, wing: true, anemo: true },
  paper: { stand: true, paperL: true, paperR: true, nozzle: true },
}

function initSub(key) {
  const base = { phase: 'build', concluded: false, records: [], anim: null, measured: false, msg: CFG[key].initMsg }
  if (key === 'pipe') {
    return {
      ...base,
      installed: { tank: false, pipe: false, tubes: false, ruler: false },
      v1: PIPE_V1_DEFAULT, d2Mm: PIPE_D2_DEFAULT, flow: 0, grow: 0,
    }
  }
  if (key === 'wing') {
    return {
      ...base,
      installed: { fan: false, scale: false, wing: false, anemo: false },
      v: WING_V_DEFAULT, alphaDeg: WING_ALPHA_DEFAULT, typeId: WING_TYPE_DEFAULT, flow: 0, spin: 0,
    }
  }
  return {
    ...base,
    installed: { stand: false, paperL: false, paperR: false, nozzle: false },
    v: PAPER_V_DEFAULT, blow: 0,
  }
}

function initState() {
  return {
    sub: 'pipe',
    pipe: initSub('pipe'),
    wing: initSub('wing'),
    paper: initSub('paper'),
    clock: 0,
    lastT: 0,
  }
}

/* ---------------- 器材小图标（侧栏） ---------------- */
function PartThumb({ kind, small }) {
  const common = { width: '100%', height: small ? 24 : 34, viewBox: '0 0 64 44', preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': true }
  if (kind === 'tank') {
    return (
      <svg {...common}>
        <rect x="18" y="5" width="28" height="34" rx="2.5" fill="#e3f2fd" stroke="#6e95ab" strokeWidth="1.4" />
        <rect x="20.2" y="14" width="23.6" height="22.6" fill="#7ec4ec" opacity="0.85" />
        <line x1="20" y1="14" x2="44" y2="14" stroke="#e1f5fe" strokeWidth="1.6" />
        <line x1="50" y1="14" x2="50" y2="39" stroke="#607d8b" strokeWidth="1" strokeDasharray="2 1.5" />
      </svg>
    )
  }
  if (kind === 'pipe') {
    return (
      <svg {...common}>
        <path d="M4 17 H22 L30 20.5 H34 L42 17 H60 V27 H42 L34 23.5 H30 L22 27 H4 Z" fill="#9fd4f0" stroke="#5e88a2" strokeWidth="1.3" />
        <line x1="30" y1="20.4" x2="34" y2="20.4" stroke="#fff" strokeWidth="1.4" />
      </svg>
    )
  }
  if (kind === 'tubes') {
    return (
      <svg {...common}>
        <rect x="14" y="4" width="6" height="36" fill="#e3f2fd" stroke="#6e95ab" strokeWidth="1.2" />
        <rect x="15" y="10" width="4" height="28" fill="#5aa9d8" />
        <rect x="40" y="4" width="6" height="36" fill="#e3f2fd" stroke="#6e95ab" strokeWidth="1.2" />
        <rect x="41" y="22" width="4" height="16" fill="#5aa9d8" />
      </svg>
    )
  }
  if (kind === 'ruler') {
    return (
      <svg {...common}>
        <rect x="23" y="3" width="18" height="38" rx="1.5" fill="#fffdf3" stroke="#b7a582" strokeWidth="1.3" />
        {[8, 13, 18, 23, 28, 33, 38].map((y, i) => (
          <line key={y} x1="41" y1={y} x2={i % 2 === 0 ? 30 : 35} y2={y} stroke="#37474f" strokeWidth="1.1" />
        ))}
      </svg>
    )
  }
  if (kind === 'fan') {
    return (
      <svg {...common}>
        <circle cx="32" cy="19" r="15" fill="#e1f5fe" stroke="#6f8594" strokeWidth="1.6" />
        <path d="M32 19 C26 10 34 5 40 11 C37 14 34 16 32 19" fill="#81d4fa" stroke="#0288d1" strokeWidth="1" />
        <path d="M32 19 C41 13 46 21 40 27 C37 24 35 21 32 19" fill="#81d4fa" stroke="#0288d1" strokeWidth="1" />
        <path d="M32 19 C38 28 30 33 24 27 C27 24 29 22 32 19" fill="#81d4fa" stroke="#0288d1" strokeWidth="1" />
        <path d="M32 19 C23 25 18 17 24 11 C27 14 29 17 32 19" fill="#81d4fa" stroke="#0288d1" strokeWidth="1" />
        <circle cx="32" cy="19" r="3.4" fill="#90a4ae" />
        <rect x="30" y="34" width="4" height="5" fill="#90a4ae" />
        <rect x="22" y="38" width="20" height="3.4" rx="1.5" fill="#90a4ae" />
      </svg>
    )
  }
  if (kind === 'scale') {
    return (
      <svg {...common}>
        <rect x="8" y="14" width="48" height="5" rx="2" fill="#cfd8dc" stroke="#607d8b" strokeWidth="1.1" />
        <rect x="14" y="20" width="36" height="18" rx="3" fill="#e3eaee" stroke="#607d8b" strokeWidth="1.2" />
        <rect x="26" y="25" width="24" height="9" rx="1.5" fill="#0e2a1e" />
        <text x="38" y="32" fontSize="6.4" fill="#7cffb2" textAnchor="middle" fontFamily="monospace" fontWeight="800">2.50 N</text>
      </svg>
    )
  }
  if (kind === 'wing') {
    return (
      <svg {...common}>
        <path d="M8 30 C16 18 34 12 52 24 C40 27 26 29 16 32 Z" fill="#eef3f7" stroke="#5b7285" strokeWidth="1.4" />
        <path d="M12 28 C20 19 34 15 48 23" fill="none" stroke="#fff" strokeWidth="1.4" />
        <line x1="30" y1="29" x2="30" y2="38" stroke="#78909c" strokeWidth="2" />
      </svg>
    )
  }
  if (kind === 'anemo') {
    return (
      <svg {...common}>
        <circle cx="32" cy="10" r="7" fill="none" stroke="#546e7a" strokeWidth="1.3" strokeDasharray="3 3" />
        <circle cx="32" cy="10" r="2" fill="#546e7a" />
        <rect x="22" y="18" width="20" height="16" rx="3" fill="#dbe4ea" stroke="#5b6f7e" strokeWidth="1.2" />
        <rect x="25" y="21" width="14" height="8" rx="1.4" fill="#0e2a1e" />
        <text x="32" y="27.4" fontSize="6" fill="#7cffb2" textAnchor="middle" fontFamily="monospace" fontWeight="800">8.0</text>
        <rect x="30.4" y="34" width="3.2" height="5" fill="#90a4ae" />
        <rect x="23" y="38.6" width="18" height="3" rx="1.3" fill="#90a4ae" />
      </svg>
    )
  }
  if (kind === 'stand') {
    return (
      <svg {...common}>
        <rect x="8" y="36" width="24" height="5" rx="2" fill="#37474f" />
        <rect x="17" y="5" width="4" height="32" fill="#90a4ae" stroke="#37474f" strokeWidth="0.8" />
        <rect x="16" y="11" width="36" height="4" rx="1.8" fill="#b0bec5" stroke="#4b5b66" strokeWidth="0.8" />
      </svg>
    )
  }
  if (kind === 'paperL' || kind === 'paperR') {
    // NB 同款：白纸上端卷成圆筒（斜二测）
    return (
      <svg {...common}>
        <path d="M22 6 H36.5 V32.5 L22 21.5 Z" fill="#fbfcfc" stroke="#8f9eaa" strokeWidth="1.2" />
        <path d="M26 9.5 L26 24" stroke="#e2e9ee" strokeWidth="1.2" />
        <line x1="22" y1="6" x2="36.5" y2="17" stroke="#aab6bf" strokeWidth="5" strokeLinecap="round" />
        <line x1="22.6" y1="5" x2="36" y2="15.4" stroke="#f5f8fa" strokeWidth="1.3" strokeLinecap="round" />
        <circle cx="36.5" cy="17" r="2.5" fill="#cfd8de" stroke="#6e7a84" strokeWidth="0.8" />
      </svg>
    )
  }
  // nozzle
  return (
    <svg {...common}>
      <rect x="7" y="9" width="16" height="5" rx="2.4" fill="#3b4c59" />
      <path d="M23 7 H33 L37 26 H19 Z" fill="#dbe7ef" stroke="#4e6373" strokeWidth="1.3" />
      <path d="M27 29 V40 M31 29 V40 M35 29 V40" stroke="#2684c4" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

/* ================================================================== */
export default function NbBernoulliLab() {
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
      const dtRaw = S.lastT ? (now - S.lastT) / 1000 : 0
      S.lastT = now
      const dt = Math.min(0.05, Math.max(0, dtRaw))

      /* ---------- pipe 通水动画 ---------- */
      const q = S.pipe
      if (q.anim) {
        const a = q.anim
        const p = Math.min(1, (clock - a.t0) / a.dur)
        q.flow = easeInOut(Math.min(1, p / 0.32))
        q.grow = easeInOut(clamp01((p - 0.08) / 0.84))
        if (p >= 1) {
          q.anim = null
          q.flow = 1
          q.grow = 1
          q.measured = true
          const st = pipeState({ v1: q.v1, d2Mm: q.d2Mm })
          q.msg = `已读数：v₁ = ${formatSpeed(st.v1)} → v₂ = ${formatSpeed(st.v2)}（A₁v₁ = A₂v₂）；h₁ = ${formatHeadCm(st.h1Cm)}，h₂ = ${formatHeadCm(st.h2Cm)}，Δp = ${formatPa(st.deltaPPa)}。点「✓ 记录」存下这组。`
          tickSound()
        }
      }

      /* ---------- wing 吹风动画 ---------- */
      const w = S.wing
      if (w.anim) {
        const a = w.anim
        const p = Math.min(1, (clock - a.t0) / a.dur)
        w.flow = easeInOut(Math.min(1, p / 0.8))
        if (p >= 1) {
          w.anim = null
          w.flow = 1
          w.measured = true
          const st = wingState({ v: w.v, alphaDeg: w.alphaDeg, typeId: w.typeId })
          w.msg = `已读数：升力 F = ${formatForceN(st.liftN)}，托盘秤示数 N = ${formatForceN(st.scaleN)}（N = G − F），上下压强差 Δp = ${formatPa(st.deltaPPa)}。点「✓ 记录」存下这组。`
          tickSound()
        }
      }
      // 风扇 / 风杯只在有风时转
      {
        const sp = w.measured && !w.anim ? 1 : w.anim ? clamp01(w.flow) : 0
        if (sp > 0.01) w.spin += dt * (3 + w.v * 2.4) * sp
      }

      /* ---------- paper 吹气动画 ---------- */
      const r = S.paper
      if (r.anim) {
        const a = r.anim
        const p = Math.min(1, (clock - a.t0) / a.dur)
        r.blow = easeInOut(Math.min(1, p / 0.85))
        if (p >= 1) {
          r.anim = null
          r.blow = 1
          r.measured = true
          const st = paperState({ v: r.v })
          r.msg = `已读数：纸间压强差 Δp = ${formatPa(st.deltaPPa)}，p内 = ${formatKpa1(st.pInPa)}，单张纸压力差 F = ${formatForceN(st.forceN)}。点「✓ 记录」存下这组。`
          tickSound()
        }
      }

      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const sc = R.k * (R.dpr || 1)
      ctx.setTransform(sc, 0, 0, sc, canvas.width / 2, canvas.height / 2)
      drawScene(ctx, S, clock, compactRef.current)
      ctx.restore()

      const animNow = !!q.anim || !!w.anim || !!r.anim
      const key = `${S.sub}|${q.phase}|${Object.values(q.installed).filter(Boolean).length}|${q.v1}|${q.d2Mm}|${q.measured ? 1 : 0}|${q.records.length}|${q.concluded ? 1 : 0}|${w.phase}|${Object.values(w.installed).filter(Boolean).length}|${w.v}|${w.alphaDeg}|${w.typeId}|${w.measured ? 1 : 0}|${w.records.length}|${w.concluded ? 1 : 0}|${r.phase}|${Object.values(r.installed).filter(Boolean).length}|${r.v}|${r.measured ? 1 : 0}|${r.records.length}|${r.concluded ? 1 : 0}|${animNow ? 'A' : 'S'}|${q.msg}|${w.msg}|${r.msg}`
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
  function cur() {
    const S = S_.current
    return { S, s: S[S.sub], key: S.sub }
  }

  function switchSub(next) {
    const S = S_.current
    if (S.sub === next) return
    S.sub = next
    lastKey.current = ''
    tickSound()
    bump()
  }

  function installPart(k) {
    const { s, key } = cur()
    const cfg = CFG[key]
    if (s.phase !== 'build') return
    const nextPart = cfg.order.find((x) => !s.installed[x])
    if (k !== nextPart) {
      s.msg = `「${cfg.info[k].name}」先等等：要先装「${cfg.info[nextPart].name}」（第 ${cfg.order.indexOf(nextPart) + 1} 个）。`
      tickSound()
      bump()
      return
    }
    s.installed[k] = true
    s.msg = cfg.installMsg[k]
    tickSound()
    const left = cfg.order.filter((x) => !s.installed[x])
    if (left.length === 0) {
      s.phase = 'run'
      s.msg = cfg.installMsg[k].replace('点', '现在点')
    }
    bump()
  }

  function installNext() {
    const { s, key } = cur()
    const n = CFG[key].order.find((x) => !s.installed[x])
    if (n) installPart(n)
  }

  function stopRun(msg) {
    const { s, key } = cur()
    s.anim = null
    s.measured = false
    s.concluded = false
    if (key === 'pipe') { s.flow = 0; s.grow = 0 } else if (key === 'wing') { s.flow = 0 } else { s.blow = 0 }
    s.msg = msg
  }

  /* ---- pipe ---- */
  function changePipeV1(val) {
    const { s, key } = cur()
    if (key !== 'pipe' || s.phase !== 'run' || s.anim) return
    const v = clampPipeV1(val)
    if (v === s.v1) return
    s.v1 = v
    stopRun(`已改粗段流速 v₁ = ${formatSpeed(v)}：回到静止状态（两管液柱齐平 55 cm）。重新点「▶ 通水测量」读数。`)
    tickSound()
    bump()
  }
  function changePipeD2(val) {
    const { s, key } = cur()
    if (key !== 'pipe' || s.phase !== 'run' || s.anim) return
    const d = clampPipeD2(val)
    if (d === s.d2Mm) return
    s.d2Mm = d
    stopRun(`已换细管 Ø${d} mm（A₁/A₂ = ${formatRatioNum((40 / d) ** 2)}）：回到静止状态，重新点「▶ 通水测量」读数。`)
    tickSound()
    bump()
  }

  /* ---- wing ---- */
  function changeWingV(val) {
    const { s, key } = cur()
    if (key !== 'wing' || s.phase !== 'run' || s.anim) return
    const v = clampWingV(val)
    if (v === s.v) return
    s.v = v
    stopRun(`已改风速 v∞ = ${formatSpeed(v, 1)}：风扇停、机翼回到静止（示数 = 2.50 N）。重新点「💨 开风扇吹风」读数。`)
    tickSound()
    bump()
  }
  function changeWingAlpha(val) {
    const { s, key } = cur()
    if (key !== 'wing' || s.phase !== 'run' || s.anim) return
    const a = clampWingAlpha(val)
    if (a === s.alphaDeg) return
    s.alphaDeg = a
    stopRun(`已改迎角 α = ${a}°：风扇停、机翼回到静止。重新点「💨 开风扇吹风」读数。`)
    tickSound()
    bump()
  }
  function changeWingType(val) {
    const { s, key } = cur()
    if (key !== 'wing' || s.phase !== 'run' || s.anim) return
    const t = wingTypeOf(val)
    if (t.id === s.typeId) return
    s.typeId = t.id
    stopRun(`已换「${t.name}」：风扇停、机翼回到静止。重新点「💨 开风扇吹风」读数。`)
    tickSound()
    bump()
  }

  /* ---- paper ---- */
  function changePaperV(val) {
    const { s, key } = cur()
    if (key !== 'paper' || s.phase !== 'run' || s.anim) return
    const v = clampPaperV(val)
    if (v === s.v) return
    s.v = v
    stopRun(`已改吹气风速 v = ${formatSpeed(v, 1)}：停止吹气，两张纸自然下垂。重新点「💨 吹气」读数。`)
    tickSound()
    bump()
  }

  function startRun() {
    const { s, key } = cur()
    if (s.phase !== 'run' || s.anim) return
    unlockAudio()
    s.anim = { t0: S_.current.clock, dur: RUN_DUR }
    s.measured = false
    s.concluded = false
    if (key === 'pipe') {
      s.flow = 0.0001
      s.grow = 0
      s.msg = '通水中：水从高位水箱流进管道——粗段慢、细段快；两根测压管的液柱开始下降…'
    } else if (key === 'wing') {
      s.flow = 0.0001
      s.msg = `风扇启动：风速 v∞ = ${formatSpeed(s.v, 1)}，气流经过机翼——上方流线变密，升力把托盘“托轻”…`
    } else {
      s.blow = 0.0001
      s.msg = `吹气中：纸间风速 v = ${formatSpeed(s.v, 1)}，纸间压强比外侧低——两张纸下端开始向中间靠拢…`
    }
    tickSound()
    bump()
  }

  function onRecord() {
    const { s, key } = cur()
    if (s.phase !== 'run' || s.anim || !s.measured) return
    if (key === 'pipe') {
      if (findPipeRecord(s.records, s.v1, s.d2Mm)) return
      const rec = makePipeRecord({ v1: s.v1, d2Mm: s.d2Mm })
      s.records = [...s.records, rec]
      s.concluded = false
      s.msg = `已记录：细管 Ø${rec.d2Mm} mm、v₁ = ${formatSpeed(rec.v1)} → v₂ = ${formatSpeed(rec.v2)}；h₁ = ${formatHeadCm(rec.h1Cm)} → h₂ = ${formatHeadCm(rec.h2Cm)}（Δh = ${formatHeadCm(rec.deltaHCm, 2)}）。共 ${s.records.length} 组。`
    } else if (key === 'wing') {
      if (findWingRecord(s.records, s.v, s.alphaDeg, s.typeId)) return
      const rec = makeWingRecord({ v: s.v, alphaDeg: s.alphaDeg, typeId: s.typeId })
      s.records = [...s.records, rec]
      s.concluded = false
      s.msg = `已记录：${rec.typeName}、迎角 ${rec.alphaDeg}°、v∞ = ${formatSpeed(rec.v, 1)} → F升 = ${formatForceN(rec.liftN)}，托盘示数 ${formatForceN(rec.scaleN)}。共 ${s.records.length} 组。`
    } else {
      if (findPaperRecord(s.records, s.v)) return
      const rec = makePaperRecord({ v: s.v })
      s.records = [...s.records, rec]
      s.concluded = false
      s.msg = `已记录：v = ${formatSpeed(rec.v, 1)} → Δp = ${formatPa(rec.deltaPPa)}，p内 = ${formatKpa1(rec.pInPa)}。共 ${s.records.length} 组。`
    }
    tickSound()
    bump()
  }

  function onConclude() {
    const { s, key } = cur()
    if (s.phase !== 'run' || s.anim) return
    const c = key === 'pipe' ? concludePipe(s.records) : key === 'wing' ? concludeWing(s.records) : concludePaper(s.records)
    s.concluded = true
    if (c.done) dingSound(); else tickSound()
    bump()
  }

  function resetSub() {
    const S = S_.current
    S[S.sub] = initSub(S.sub)
    lastKey.current = ''
    tickSound()
    bump()
  }

  /* 画布坐标换算 */
  function toLogical(e) {
    const canvas = canvasRef.current
    const rect = canvas.getBoundingClientRect()
    const cssK = Math.min(rect.width / 720, rect.height / 480) || 1
    return {
      x: (e.clientX - rect.left - rect.width / 2) / cssK,
      y: (e.clientY - rect.top - rect.height / 2) / cssK,
    }
  }
  const inBox = (px, py, g) => px >= g.x && px <= g.x + g.w && py >= g.y && py <= g.y + g.h

  function onClick(e) {
    const S = S_.current
    const s = S[S.sub]
    const cfg = CFG[S.sub]
    const { x, y } = toLogical(e)
    if (s.phase === 'build') {
      const next = cfg.order.find((k) => !s.installed[k])
      if (next && inBox(x, y, cfg.ghosts[next])) installPart(next)
      else {
        for (const k of cfg.order) {
          if (!s.installed[k] && k !== next && inBox(x, y, cfg.ghosts[k])) { installPart(k); break }
        }
      }
    }
  }

  function onMove(e) {
    const S = S_.current
    const s = S[S.sub]
    const cfg = CFG[S.sub]
    const c = canvasRef.current
    if (!c) return
    const { x, y } = toLogical(e)
    let ptr = false
    if (s.phase === 'build') {
      for (const k of cfg.order) if (!s.installed[k] && inBox(x, y, cfg.ghosts[k])) ptr = true
    }
    c.style.cursor = ptr ? 'pointer' : 'default'
  }

  /* ---------------- 渲染派生值 ---------------- */
  const S = S_.current
  const sub = S.sub
  const s = S[sub]
  const cfg = CFG[sub]
  const installedCount = cfg.order.filter((k) => s.installed[k]).length
  const nextPart = cfg.order.find((k) => !s.installed[k]) || null
  const animating = !!s.anim
  const shown = s.phase === 'run' && s.measured && !animating

  let cards = []
  let already = false
  let canRecord = false
  let concl = null
  let statusHeading = `装配器材 ${installedCount}/4`
  let stepTone = C_ORANGE
  let runLabel = '▶ 通水测量'
  let animLabel = '⏳ 正在通水…'
  let recLabel = ''
  let tipText = ''

  if (sub === 'pipe') {
    const st = pipeState({ v1: s.v1, d2Mm: s.d2Mm })
    already = !!findPipeRecord(s.records, s.v1, s.d2Mm)
    canRecord = shown && !already
    concl = concludePipe(s.records)
    cards = [
      { label: '粗段流速 v₁', value: formatSpeed(st.v1), active: true, color: C_BLUE, sub: `设定值 · 粗段 Ø40 mm（默认 0.40）`, lit: true },
      { label: '细段流速 v₂', value: shown ? formatSpeed(st.v2) : '—', active: shown, color: C_ORANGE, sub: `v₂ = ${formatRatioNum(st.k)} × v₁（A₁v₁ = A₂v₂）`, lit: shown },
      { label: '粗段液柱 h₁', value: shown ? formatHeadCm(st.h1Cm) : '—', active: shown, color: C_BLUE, sub: shown ? `p₁ = ${formatPa(st.p1Pa)}（表压）` : 'h = p / ρg', lit: shown },
      { label: '细段液柱 h₂', value: shown ? formatHeadCm(st.h2Cm) : '—', active: shown, color: C_ORANGE, sub: shown ? `Δp = p₁ − p₂ = ${formatPa(st.deltaPPa)}` : '细处流速大 → 压强小', lit: shown },
    ]
    runLabel = `▶ 通水测量（v₁ = ${formatSpeed(st.v1)}，细管 Ø${st.d2Mm} mm）`
    animLabel = '⏳ 正在通水…看两根测压管液柱'
    recLabel = animating
      ? '⏳ 等通水完成后再记录'
      : !shown
        ? '先点「▶ 通水测量」读数，再记录'
        : already
          ? '✓ 这组已记录'
          : `✓ 记录：Ø${st.d2Mm} mm · v₁ ${formatSpeed(st.v1)} → h₂ ${formatHeadCm(st.h2Cm)}`
    tipText = `口径（理想液体，g = 10 N/kg）：粗段 Ø40 mm（A₁ = 12.57 cm²），细段 Ø30 / Ø20 / Ø16 mm（A₂ = 7.07 / 3.14 / 2.01 cm²，A₁/A₂ = 1.78 / 4 / 6.25）。A₁v₁ = A₂v₂；总水头 H = ${PIPE_HEAD_CM.toFixed(0)} cm 恒定：h = H − v²/(2g)，p = ρgh（表压）；Δp = ½ρ(v₂² − v₁²)。两管液柱最低 ${st.h2Cm.toFixed(2)} cm（当前档），永不为负。`
    if (s.phase === 'build') { statusHeading = `装配器材 ${installedCount}/4`; stepTone = C_ORANGE } else if (animating) { statusHeading = '通水中…'; stepTone = C_BLUE } else if (!shown) { statusHeading = '调条件 → 通水测量'; stepTone = C_BLUE } else if (already) { statusHeading = '这组已记录 · 换条件再测'; stepTone = C_GREEN } else { statusHeading = '已读数 · 待记录'; stepTone = C_GREEN }
  } else if (sub === 'wing') {
    const st = wingState({ v: s.v, alphaDeg: s.alphaDeg, typeId: s.typeId })
    already = !!findWingRecord(s.records, s.v, s.alphaDeg, s.typeId)
    canRecord = shown && !already
    concl = concludeWing(s.records)
    cards = [
      { label: '风速 v∞', value: formatSpeed(st.v, 1), active: true, color: C_BLUE, sub: shown ? `动压 q = ½ρv∞² = ${st.qPa.toFixed(1)} Pa` : '设定值 · 0–12 m/s', lit: true },
      { label: '升力 F = Δp·S', value: shown ? formatForceN(st.liftN) : '—', active: shown, color: C_RED, sub: `C_L = ${formatCl(st.cl)}（${st.typeName} · ${st.alphaDeg}°）`, lit: shown },
      { label: '托盘秤示数 N', value: shown ? formatForceN(st.scaleN) : '—', active: shown, color: C_TEAL, sub: `N = G − F（G = ${formatForceN(WING_WEIGHT_N)}）`, lit: shown },
      { label: '上下压强差 Δp', value: shown ? formatPa(st.deltaPPa) : '—', active: shown, color: C_PURPLE, sub: 'Δp = q·C_L（上小下大）', lit: shown },
    ]
    runLabel = `▶ 开风扇吹风（v∞ = ${formatSpeed(st.v, 1)}，${st.alphaDeg}°，${st.typeName}）`
    animLabel = '⏳ 风扇加速中…看托盘秤示数'
    recLabel = animating
      ? '⏳ 等吹风稳定后再记录'
      : !shown
        ? '先点「💨 开风扇吹风」读数，再记录'
        : already
          ? '✓ 这组已记录'
          : `✓ 记录：v∞ ${formatSpeed(st.v, 1)} → F升 ${formatForceN(st.liftN)}`
    tipText = `口径（理想薄翼模型，g = 10 N/kg，ρ空气 = 1.225 kg/m³）：机翼 25 cm × 10 cm → S = 0.025 m²；质量 0.25 kg → G = 2.50 N。C_L = 2π·sin(α + α₀)（上凸下平 α₀ = 2°，对称翼 α₀ = 0°；迎角 0/4/8°，失速前）；q = ½ρv∞²；Δp = q·C_L；F = Δp·S；托盘示数 N = G − F（全范围 ≥ 0.09 N，不会吹离托盘）。真实机翼升力还与翼型、环流、下洗有关，本模型仅作教学定量对比。`
    if (s.phase === 'build') { statusHeading = `装配器材 ${installedCount}/4`; stepTone = C_ORANGE } else if (animating) { statusHeading = '吹风中…'; stepTone = C_BLUE } else if (!shown) { statusHeading = '调条件 → 开风扇读数'; stepTone = C_BLUE } else if (already) { statusHeading = '这组已记录 · 换条件再测'; stepTone = C_GREEN } else { statusHeading = '已读数 · 待记录'; stepTone = C_GREEN }
  } else {
    const st = paperState({ v: s.v })
    already = !!findPaperRecord(s.records, s.v)
    canRecord = shown && !already
    concl = concludePaper(s.records)
    cards = [
      { label: '纸间风速 v', value: formatSpeed(st.v, 1), active: true, color: C_BLUE, sub: '设定值 · 0–16 m/s', lit: true },
      { label: '纸间压强差 Δp', value: shown ? formatPa(st.deltaPPa) : '—', active: shown, color: C_ORANGE, sub: 'Δp = ½ρv²（ρ = 1.225）', lit: shown },
      { label: '纸间压强 p内', value: shown ? formatKpa1(st.pInPa) : '—', active: shown, color: C_PURPLE, sub: 'p内 = p₀ − Δp（p₀ = 101.33 kPa）', lit: shown },
      { label: '单张纸压力差 F', value: shown ? formatForceN(st.forceN) : '—', active: shown, color: C_RED, sub: `F = Δp·S（S = ${PAPER_AREA_M2} m²）`, lit: shown },
    ]
    runLabel = `▶ 吹气（纸间风速 v = ${formatSpeed(st.v, 1)}）`
    animLabel = '⏳ 吹气中…看两张纸向中间靠拢'
    recLabel = animating
      ? '⏳ 等吹气稳定后再记录'
      : !shown
        ? '先点「💨 吹气」读数，再记录'
        : already
          ? '✓ 这组已记录'
          : `✓ 记录：v ${formatSpeed(st.v, 1)} → Δp ${formatPa(st.deltaPPa)}`
    tipText = `口径（理想射流模型，ρ空气 = 1.225 kg/m³，g = 10 N/kg）：两张纸条各 10 cm × 20 cm（S = 0.02 m²），自然下垂间距 4.0 cm。纸间气流静压比外侧低 Δp = ½ρv²；p内 = p₀ − Δp（p₀ = 101.325 kPa）；单张纸内外压力差 F = Δp·S。U 形管液柱差 Δh = Δp/(ρ水 g) 仅放大 4× 示意（真实值 0–15.7 mm）；两纸靠拢幅度为定性示意。`
    if (s.phase === 'build') { statusHeading = `装配器材 ${installedCount}/4`; stepTone = C_ORANGE } else if (animating) { statusHeading = '吹气中…'; stepTone = C_BLUE } else if (!shown) { statusHeading = '调风速 → 吹气读数'; stepTone = C_BLUE } else if (already) { statusHeading = '这组已记录 · 换风速再测'; stepTone = C_GREEN } else { statusHeading = '已读数 · 待记录'; stepTone = C_GREEN }
  }

  let conclusionView
  if (!s.concluded) {
    const zero = s.records.length === 0
    const initText = sub === 'pipe'
      ? '先记录数据。要得两类结论：① 同一细管、换 2 档以上 v₁；② 同一 v₁、换 2 种以上细管。'
      : sub === 'wing'
        ? '先记录数据。要得三类结论：① 同一机翼、同一迎角，换 2 档以上风速；② 同一风速、同一机翼，换 2 种以上迎角；③ 同一风速、同一迎角，比较上凸下平与对称翼。'
        : '先记录数据。要得结论：至少记录 3 组不同吹气风速，看 Δp 与 v 的关系。'
    conclusionView = {
      tone: 'hint', head: '结论区：',
      text: zero ? initText : `已记录 ${s.records.length} 组。${concl.hint || '对照都齐了，点「✓ 得出结论」。'}`,
    }
  } else if (concl.done) {
    if (sub === 'pipe') {
      conclusionView = { tone: 'ok', head: '结论：', text: `① ${concl.thinText}\n② ${concl.areaText}\n${concl.summary}` }
    } else if (sub === 'wing') {
      conclusionView = { tone: 'ok', head: '结论：', text: `① ${concl.speedText}\n② ${concl.alphaText}\n③ ${concl.shapeText}\n${concl.summary}` }
    } else {
      conclusionView = { tone: 'ok', head: '结论：', text: `${concl.speedText}\n${concl.summary}` }
    }
  } else {
    const parts = []
    if (sub === 'pipe') {
      if (concl.thinOk) parts.push(`✓ ${concl.thinText}`)
      if (concl.areaOk) parts.push(`✓ ${concl.areaText}`)
    } else if (sub === 'wing') {
      if (concl.speedOk) parts.push(`✓ ${concl.speedText}`)
      if (concl.alphaOk) parts.push(`✓ ${concl.alphaText}`)
      if (concl.shapeOk) parts.push(`✓ ${concl.shapeText}`)
    }
    if (parts.length > 0) {
      conclusionView = { tone: 'part', head: '已得出部分结论：', text: `${parts.join('\n')}\n${concl.hint}` }
    } else {
      conclusionView = { tone: 'hint', head: '还不能下结论：', text: concl.hint }
    }
  }

  const benchTitle = compact ? cfg.title : `🧰 自己动手 · ${SUB_NAME[sub]}`
  const benchSub = s.phase === 'build' ? (compact ? '' : '按顺序逐件装配器材') : (compact ? '' : cfg.sub)

  /* 记录行文本 */
  let recordRows = []
  if (sub === 'pipe') {
    recordRows = s.records.map((r) => (
      <div key={r.key} style={styles.recRow}>
        <b style={{ color: C_TEAL }}>Ø{r.d2Mm} mm</b>
        <span> · v₁ {formatSpeed(r.v1)} → <b style={{ color: C_ORANGE }}>v₂ {formatSpeed(r.v2)}</b></span>
        <span> · h₁ {formatHeadCm(r.h1Cm)} → <b style={{ color: C_ORANGE }}>h₂ {formatHeadCm(r.h2Cm)}</b></span>
        <span> · Δh {formatHeadCm(r.deltaHCm, 2)}</span>
      </div>
    ))
  } else if (sub === 'wing') {
    recordRows = s.records.map((r) => (
      <div key={r.key} style={styles.recRow}>
        <b style={{ color: C_TEAL }}>{r.typeId === 'sym' ? '对称翼' : '上凸下平'} {r.alphaDeg}°</b>
        <span> · v∞ {formatSpeed(r.v, 1)}</span>
        <span> · <b style={{ color: C_RED }}>F升 {formatForceN(r.liftN)}</b></span>
        <span> · 示数 {formatForceN(r.scaleN)}</span>
      </div>
    ))
  } else {
    recordRows = s.records.map((r) => (
      <div key={r.key} style={styles.recRow}>
        <b style={{ color: C_TEAL }}>v {formatSpeed(r.v, 1)}</b>
        <span> · <b style={{ color: C_ORANGE }}>Δp {formatPa(r.deltaPPa)}</b></span>
        <span> · p内 {formatKpa1(r.pInPa)}</span>
        <span> · F {formatForceN(r.forceN)}</span>
      </div>
    ))
  }

  return (
    <div className="res" style={{ ...styles.wrap, ...(compact && portrait ? styles.wrapStack : null) }}>
      <div className="res-canvas" style={{ ...styles.pane, ...(compact && portrait ? styles.paneStack : null) }}>
        <div style={styles.canvasWrap}>
          <canvas ref={canvasRef} style={styles.canvas} onClick={onClick} onPointerMove={onMove} onPointerLeave={() => { const c = canvasRef.current; if (c) c.style.cursor = 'default' }} />
        </div>
      </div>

      <aside className="res-bench" style={{ ...styles.bench, ...(compact ? (portrait ? styles.benchStack : styles.benchCompact) : null) }}>
        <div style={styles.benchHead}>
          <span style={{ ...styles.benchTitle, ...(compact ? { fontSize: 11.4 } : null) }}>{benchTitle}</span>
          <span style={{ ...styles.benchSub, ...(compact ? { fontSize: 9 } : null) }}>{benchSub}</span>
        </div>

        {/* 三个子实验台 */}
        <div style={styles.subRow} data-role="sub">
          {SUB_KEYS.map((k) => (
            <button
              key={k}
              type="button"
              data-sub={k}
              className={`res-sub${sub === k ? ' is-on' : ''}`}
              style={{ ...styles.subBtn, ...(sub === k ? styles.subOn : null), ...(compact ? { fontSize: 9.4, padding: '4px 2px' } : null) }}
              onClick={() => switchSub(k)}
              title={`自己动手：切换到「${SUB_NAME[k]}」子实验台`}
            >
              {SUB_LABEL[k]}
            </button>
          ))}
        </div>

        {s.phase === 'build' && (
          <>
            <div style={{ ...styles.palGrid, ...(compact ? { gap: 4 } : null) }}>
              {cfg.order.map((k) => {
                const pi = cfg.info[k]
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
              ▶ 装 下一件：{nextPart ? cfg.info[nextPart].name : '（已装齐）'}
            </button>
          </>
        )}

        <div style={{ ...styles.statusBox, ...(compact ? { padding: '5px 7px', fontSize: 9.5, lineHeight: 1.5, gap: 1 } : null) }} data-role="status">
          <b style={{ color: stepTone, fontSize: compact ? 10.5 : 11 }}>{statusHeading}</b>
          <span style={{ color: '#546E7A', lineHeight: 1.55 }}>{s.msg}</span>
        </div>

        {s.phase === 'run' && sub === 'pipe' && (
          <>
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>💧 粗段流速 v₁（只改流速）</span>
                <b style={{ ...styles.ctlVal, color: C_BLUE, fontFamily: MONO, ...(compact ? { fontSize: 10 } : null) }}>{formatSpeed(s.v1)}</b>
              </div>
              <div style={styles.btnRow}>
                <input type="range" data-act="v1" aria-label="粗段流速 v₁（m/s）" min={PIPE_V1_MIN} max={PIPE_V1_MAX} step={PIPE_V1_STEP} value={s.v1} onChange={(e) => changePipeV1(Number(e.target.value))} style={styles.slider} />
              </div>
              <div style={{ fontSize: compact ? 8.2 : 8.8, color: '#78909C', lineHeight: 1.4 }}>
                0.20–0.50 m/s（步进 0.05）· 水平管总水头 H = {PIPE_HEAD_CM.toFixed(0)} cm
              </div>
            </div>
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🔧 细段直径（只改截面）</span>
                <b style={{ ...styles.ctlVal, color: C_ORANGE, fontFamily: MONO, ...(compact ? { fontSize: 10 } : null) }}>A₁/A₂ = {formatRatioNum((40 / s.d2Mm) ** 2)}</b>
              </div>
              <div style={styles.btnRow}>
                {PIPE_D2_OPTIONS.map((d) => {
                  const on = s.d2Mm === d
                  return (
                    <button
                      key={d}
                      type="button"
                      data-act="d2"
                      data-val={d}
                      className={`res-sample${on ? ' is-on' : ''}`}
                      style={{ ...styles.surfBtn, ...(on ? styles.surfOn : null), ...(compact ? { fontSize: 9.2, padding: '4px 1px' } : null) }}
                      onClick={() => changePipeD2(d)}
                      title={`细段内径 Ø${d} mm：A₂ = ${(Math.PI * (d / 20) ** 2).toFixed(2)} cm²，A₁/A₂ = ${formatRatioNum((40 / d) ** 2)}`}
                    >
                      Ø{d}<span style={{ fontWeight: 600, opacity: 0.75, fontSize: compact ? 8 : 9 }}> ×{formatRatioNum((40 / d) ** 2)}</span>
                    </button>
                  )
                })}
              </div>
              <div style={{ fontSize: compact ? 8.2 : 8.8, color: '#78909C', lineHeight: 1.4 }}>
                粗段 Ø40 mm（A₁ = 12.57 cm²）不变；细管越细，A₂ 越小、v₂ 越大
              </div>
            </div>
          </>
        )}

        {s.phase === 'run' && sub === 'wing' && (
          <>
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🌀 风速 v∞（只改风速）</span>
                <b style={{ ...styles.ctlVal, color: C_BLUE, fontFamily: MONO, ...(compact ? { fontSize: 10 } : null) }}>{formatSpeed(s.v, 1)}</b>
              </div>
              <div style={styles.btnRow}>
                <input type="range" data-act="v" aria-label="风速 v∞（m/s）" min={WING_V_MIN} max={WING_V_MAX} step={WING_V_STEP} value={s.v} onChange={(e) => changeWingV(Number(e.target.value))} style={styles.slider} />
              </div>
              <div style={{ fontSize: compact ? 8.2 : 8.8, color: '#78909C', lineHeight: 1.4 }}>
                0–12 m/s（步进 1）· 机翼 S = {WING_AREA_M2} m²，G = {formatForceN(WING_WEIGHT_N)}
              </div>
            </div>
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>📐 迎角 α（只改迎角）</span>
                <b style={{ ...styles.ctlVal, color: C_TEAL, fontFamily: MONO, ...(compact ? { fontSize: 10 } : null) }}>α = {s.alphaDeg}°</b>
              </div>
              <div style={styles.btnRow}>
                {WING_ALPHAS.map((a) => {
                  const on = s.alphaDeg === a
                  return (
                    <button
                      key={a}
                      type="button"
                      data-act="alpha"
                      data-val={a}
                      className={`res-sample${on ? ' is-on' : ''}`}
                      style={{ ...styles.surfBtn, ...(on ? styles.surfOn : null), ...(compact ? { fontSize: 9.4, padding: '4px 2px' } : null) }}
                      onClick={() => changeWingAlpha(a)}
                      title={`迎角 ${a}°（失速前 0 / 4 / 8°）`}
                    >
                      α = {a}°
                    </button>
                  )
                })}
              </div>
            </div>
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🪶 翼型（只改翼型）</span>
                <b style={{ ...styles.ctlVal, color: C_PURPLE, ...(compact ? { fontSize: 9.6 } : null) }}>{wingTypeOf(s.typeId).short}</b>
              </div>
              <div style={styles.btnRow}>
                {WING_TYPES.map((t) => {
                  const on = s.typeId === t.id
                  return (
                    <button
                      key={t.id}
                      type="button"
                      data-act="wing-type"
                      data-val={t.id}
                      className={`res-sample${on ? ' is-on' : ''}`}
                      style={{ ...styles.surfBtn, ...(on ? styles.surfOn : null), ...(compact ? { fontSize: 9.2, padding: '4px 2px' } : null) }}
                      onClick={() => changeWingType(t.id)}
                      title={`${t.name}：C_L = 2π·sin(α + ${t.alpha0Deg}°)`}
                    >
                      {t.short}
                    </button>
                  )
                })}
              </div>
            </div>
          </>
        )}

        {s.phase === 'run' && sub === 'paper' && (
          <div style={styles.ctlBox}>
            <div style={styles.ctlHead}>
              <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>💨 吹气风速 v（只改风速）</span>
              <b style={{ ...styles.ctlVal, color: C_BLUE, fontFamily: MONO, ...(compact ? { fontSize: 10 } : null) }}>{formatSpeed(s.v, 1)}</b>
            </div>
            <div style={styles.btnRow}>
              <input type="range" data-act="v" aria-label="吹气风速 v（m/s）" min={PAPER_V_MIN} max={PAPER_V_MAX} step={PAPER_V_STEP} value={s.v} onChange={(e) => changePaperV(Number(e.target.value))} style={styles.slider} />
            </div>
            <div style={{ fontSize: compact ? 8.2 : 8.8, color: '#78909C', lineHeight: 1.4 }}>
              0–16 m/s（步进 1）· 纸条 10 cm × 20 cm，初始间距 4.0 cm
            </div>
          </div>
        )}

        {s.phase === 'run' && (
          <>
            <button
              type="button"
              className="res-primary res-start res-drive"
              data-act="run"
              disabled={animating}
              style={{ ...styles.actBtn, ...(animating ? styles.actBtnDim : { borderColor: '#1E88E5', background: '#E3F2FD', color: '#0D47A1' }), ...(compact ? { padding: '6px 4px', fontSize: 10.6 } : null) }}
              onClick={startRun}
            >
              {animating ? animLabel : runLabel}
            </button>

            <button
              type="button"
              className="res-primary res-start"
              data-act="record"
              disabled={!canRecord}
              style={{ ...styles.actBtn, ...(canRecord ? null : styles.actBtnDim), ...(compact ? { padding: '6px 4px', fontSize: 10.4 } : null) }}
              onClick={onRecord}
            >
              {recLabel}
            </button>

            <div className="res-readrow" style={styles.readRow}>
              {cards.map((c) => (
                <div key={c.label} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8.2 } : null) }}>
                  <span>{c.label}</span>
                  <b style={{ color: c.active ? c.color : '#B0BEC5', fontSize: compact ? 9.4 : 10.6, fontFamily: MONO }}>{c.value}</b>
                </div>
              ))}
            </div>

            {s.records.length > 0 && (
              <div style={styles.records} data-role="records">
                <div style={styles.recTitle}>
                  📋 记录表（{s.records.length} 组）· {sub === 'pipe' ? '细管 / v₁ → v₂ / h₁ → h₂ / Δh' : sub === 'wing' ? '翼型·迎角 / v∞ / F升 / 示数' : 'v / Δp / p内 / F'}
                </div>
                {recordRows}
              </div>
            )}

            <button
              type="button"
              className="res-primary res-start res-drive"
              data-act="conclude"
              disabled={animating}
              style={{ ...styles.actBtn, ...(animating ? styles.actBtnDim : null), ...(compact ? { padding: '6px 4px', fontSize: 10.4 } : null) }}
              onClick={onConclude}
            >
              ✓ 得出结论
            </button>

            <div
              style={{
                ...styles.conclusion,
                ...(conclusionView.tone === 'ok' ? styles.concOk : conclusionView.tone === 'part' ? styles.concPart : styles.concHint),
                ...(compact ? { fontSize: 9.2, padding: '4px 6px' } : null),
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

        <button type="button" className="res-reset" data-act="res-reset" style={styles.resetBtn} onClick={resetSub}>↺ 重置本台</button>
      </aside>
    </div>
  )
}

/* ================================================================== */
/* 画布绘制（设计坐标 720×480，原点居中）                              */
/* ================================================================== */
function drawScene(ctx, S, clock, compact) {
  const sub = S.sub
  if (sub === 'pipe') {
    const p = S.pipe
    const st = pipeState({ v1: p.v1, d2Mm: p.d2Mm })
    if (p.phase === 'build') {
      drawPipeScene(ctx, st, { parts: p.installed, flow: 0, grow: 0, t: clock, showLabels: false, showFoot: false })
      const next = PIPE_ORDER.find((k) => !p.installed[k])
      const n = PIPE_ORDER.filter((k) => p.installed[k]).length
      drawBuildBanner(ctx, `🧰 装配器材（${n}/4）`, next ? `下一件：${PIPE_PART_INFO[next].name} — ${PIPE_PART_INFO[next].tip}` : '', compact)
      if (next) drawNextGhost(ctx, PIPE_GHOSTS[next], clock, PIPE_ORDER.indexOf(next))
      return
    }
    const flowing = p.anim || p.measured
    drawPipeScene(ctx, st, { parts: ALL_PARTS.pipe, flow: flowing ? p.flow : 0, grow: p.grow, t: clock, showLabels: true, showFoot: true })
    const shown = p.measured && !p.anim
    drawReadCards(ctx, [
      { label: '粗段流速 v₁', value: formatSpeed(st.v1), active: true, color: C_BLUE, sub: '设定值 · 粗段 Ø40 mm', lit: true },
      { label: '细段流速 v₂', value: shown ? formatSpeed(st.v2) : '—', active: shown, color: C_ORANGE, sub: `v₂ = ${formatRatioNum(st.k)} × v₁`, lit: shown },
      { label: '粗段液柱 h₁', value: shown ? formatHeadCm(st.h1Cm) : '—', active: shown, color: C_BLUE, sub: shown ? `p₁ = ${formatPa(st.p1Pa)}` : 'h = p / ρg', lit: shown },
      { label: '细段液柱 h₂', value: shown ? formatHeadCm(st.h2Cm) : '—', active: shown, color: C_ORANGE, sub: shown ? `Δp = ${formatPa(st.deltaPPa)}` : '细处流速大 → 压强小', lit: shown },
    ], compact)
    return
  }
  if (sub === 'wing') {
    const w = S.wing
    const st = wingState({ v: w.v, alphaDeg: w.alphaDeg, typeId: w.typeId })
    if (w.phase === 'build') {
      drawWingScene(ctx, st, { parts: w.installed, flow: 0, t: clock, spin: 0, showLabels: false, showFoot: false })
      const next = WING_ORDER.find((k) => !w.installed[k])
      const n = WING_ORDER.filter((k) => w.installed[k]).length
      drawBuildBanner(ctx, `🧰 装配器材（${n}/4）`, next ? `下一件：${WING_PART_INFO[next].name} — ${WING_PART_INFO[next].tip}` : '', compact)
      if (next) drawNextGhost(ctx, WING_GHOSTS[next], clock, WING_ORDER.indexOf(next))
      return
    }
    const blowing = w.anim || w.measured
    drawWingScene(ctx, st, { parts: ALL_PARTS.wing, flow: blowing ? w.flow : 0, t: clock, spin: w.spin, showLabels: true, showFoot: true })
    const shown = w.measured && !w.anim
    drawReadCards(ctx, [
      { label: '风速 v∞', value: formatSpeed(st.v, 1), active: true, color: C_BLUE, sub: shown ? `q = ½ρv∞² = ${st.qPa.toFixed(1)} Pa` : '设定值 · 0–12 m/s', lit: true },
      { label: '升力 F = Δp·S', value: shown ? formatForceN(st.liftN) : '—', active: shown, color: C_RED, sub: `C_L = ${formatCl(st.cl)}（${w.alphaDeg}°）`, lit: shown },
      { label: '托盘秤示数 N', value: shown ? formatForceN(st.scaleN) : '—', active: shown, color: C_TEAL, sub: 'N = G − F（G = 2.50 N）', lit: shown },
      { label: '上下压强差 Δp', value: shown ? formatPa(st.deltaPPa) : '—', active: shown, color: C_PURPLE, sub: 'Δp = q·C_L（上小下大）', lit: shown },
    ], compact)
    return
  }
  const r = S.paper
  const st = paperState({ v: r.v })
  if (r.phase === 'build') {
    drawPaperScene(ctx, st, { parts: r.installed, blow: 0, t: clock, showLabels: false, showFoot: false })
    const next = PAPER_ORDER.find((k) => !r.installed[k])
    const n = PAPER_ORDER.filter((k) => r.installed[k]).length
    drawBuildBanner(ctx, `🧰 装配器材（${n}/4）`, next ? `下一件：${PAPER_PART_INFO[next].name} — ${PAPER_PART_INFO[next].tip}` : '', compact)
    if (next) drawNextGhost(ctx, PAPER_GHOSTS[next], clock, PAPER_ORDER.indexOf(next))
    return
  }
  const blowing = r.anim || r.measured
  drawPaperScene(ctx, st, { parts: ALL_PARTS.paper, blow: blowing ? r.blow : 0, t: clock, showLabels: true, showFoot: true })
  const shown = r.measured && !r.anim
  drawReadCards(ctx, [
    { label: '纸间风速 v', value: formatSpeed(st.v, 1), active: true, color: C_BLUE, sub: '设定值 · 0–16 m/s', lit: true },
    { label: '纸间压强差 Δp', value: shown ? formatPa(st.deltaPPa) : '—', active: shown, color: C_ORANGE, sub: 'Δp = ½ρv²', lit: shown },
    { label: '纸间压强 p内', value: shown ? formatKpa1(st.pInPa) : '—', active: shown, color: C_PURPLE, sub: 'p内 = p₀ − Δp', lit: shown },
    { label: '单张纸压力差 F', value: shown ? formatForceN(st.forceN) : '—', active: shown, color: C_RED, sub: 'F = Δp·S（S = 0.02 m²）', lit: shown },
  ], compact)
}

/* ================================================================== */
/* 样式（与 NbPascalLab / NbAtmosphericLab 同一套实验台外观）           */
/* ================================================================== */
const styles = {
  wrap: { display: 'flex', width: '100%', height: '100%', minHeight: 0, background: '#F4F7FA' },
  wrapStack: { flexDirection: 'column', overflowY: 'auto' },
  pane: { flex: '1 1 auto', minWidth: 0, minHeight: 0, position: 'relative', background: '#F4F7FA', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  paneStack: { flex: '0 0 auto', height: 260 },
  canvasWrap: { position: 'relative', width: '100%', height: '100%' },
  canvas: { display: 'block', width: '100%', height: '100%', cursor: 'default', touchAction: 'manipulation' },
  bench: {
    width: 276, flex: '0 0 276px', minHeight: 0, background: '#fff', borderLeft: '1px solid #DDE5ED',
    boxShadow: '-6px 0 18px rgba(38,50,56,0.04)', display: 'flex', flexDirection: 'column',
    padding: '8px 10px 8px', boxSizing: 'border-box', gap: 7, overflowY: 'auto',
  },
  benchCompact: { width: 214, flex: '0 0 214px', padding: '6px 7px 36px', gap: 5 },
  benchStack: { width: '100%', flex: '1 1 auto', minHeight: 0, borderLeft: 'none', borderTop: '1px solid #DDE5ED', boxShadow: '0 -6px 18px rgba(38,50,56,0.06)' },
  benchHead: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 6 },
  benchTitle: { fontSize: 13.5, fontWeight: 800, color: '#263238', whiteSpace: 'nowrap' },
  benchSub: { fontSize: 10, color: '#90A4AE' },
  subRow: { display: 'flex', gap: 5 },
  subBtn: {
    flex: 1, border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 8, padding: '5px 4px', fontSize: 11,
    fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  },
  subOn: { border: '1.5px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 800 },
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
  ctlLabel: { fontSize: 10.2, fontWeight: 800, color: '#37474F' },
  ctlVal: { fontSize: 10.2, fontWeight: 800, whiteSpace: 'nowrap' },
  btnRow: { display: 'flex', gap: 5, alignItems: 'center' },
  slider: { flex: '1 1 auto', minWidth: 0, accentColor: '#C62828', cursor: 'pointer', margin: 0 },
  actBtn: {
    width: '100%', borderWidth: 1.5, borderStyle: 'solid', borderColor: '#FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8,
    padding: '8px 4px', fontSize: 11.6, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', lineHeight: 1.3,
  },
  surfBtn: {
    flex: 1, border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 8, padding: '6px 4px', fontSize: 11,
    fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit',
  },
  surfOn: { border: '1.5px solid #00897B', background: '#E0F2F1', color: '#00695C', fontWeight: 800 },
  actBtnDim: { opacity: 0.55, cursor: 'default' },
  readRow: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 },
  readCard: { display: 'flex', flexDirection: 'column', gap: 2, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '4px 5px', fontSize: 8.6, color: '#78909C', minWidth: 0 },
  records: { display: 'flex', flexDirection: 'column', gap: 3, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '5px 7px', fontSize: 9.2, color: '#455A64', lineHeight: 1.5, fontFamily: MONO },
  recTitle: { fontWeight: 800, color: '#37474F', fontSize: 9.4, fontFamily: 'inherit' },
  recRow: { borderTop: '1px dashed #E0E7EE', paddingTop: 3 },
  tipBox: { fontSize: 9.2, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8, padding: '5px 8px', lineHeight: 1.55 },
  conclusion: { borderRadius: 8, padding: '6px 8px', fontSize: 10.2, lineHeight: 1.6, whiteSpace: 'pre-wrap' },
  concOk: { background: '#F1F8E9', border: '1px solid #A5D6A7', color: '#33691E' },
  concPart: { background: '#FFF8E1', border: '1px solid #FFE082', color: '#6A4A12' },
  concHint: { background: '#F8FAFC', border: '1px solid #DDE5ED', color: '#546E7A' },
  resetBtn: { width: '100%', border: '1px solid #CFD8DC', background: '#fff', color: '#546E7A', borderRadius: 8, padding: '6px 6px', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0 },
}

void PIPE_SUPPORTS