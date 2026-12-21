/**
 * NbSpringForceLab.jsx — Tab2「自己动手」探究弹力和弹簧伸长关系（力学第 14 项 · 高中力学 · 必修一）
 *
 * 对标 NB 模板页「弹簧伸长量和拉力的关系」（148_57c1a80c…，封面见 docs/references/springForce/nb-cover.png）：
 *   装配 4 件（悬挂横条 → 刻度尺 → 弹簧 → 钩码 ×5）
 *   → run：📏 测原长 l₀（不挂钩码，指针 7.00 cm）→ ＋挂 1 只钩码（弹簧过冲-阻尼伸长，指针下移 2.00 cm / 只）
 *          → 📌 读数并记录（F = 0.5n N，l = 7.00+2.00n cm，x = l − l₀）
 *   → 📈 作 F-x 图像（≥4 组）：坐标纸逐点描出 → 过原点连线 → 斜率三角形 → k = 25.0 N/m
 *   → ✓ 得出结论（结论闸门：≥4 组且已作图）→ data-done="1"
 * 口径全部来自 springForceModel.js；画法来自 springForceRig.js（设计坐标 720×480 原点居中）。
 */
import React, { useEffect, useRef, useState } from 'react'
import {
  readingCm, forceN, uniqueRows, hasRecord, concludeSpring,
  MAX_HOOKS, L0_CM, SPRING_K, MIN_RECORDS, fmtL, fmtX, fmtF,
} from './springForceModel'
import {
  drawSfRoom, drawSfApparatus, drawSfGraph, drawSfTiles, rowText,
  SF_ORDER, SF_PART_INFO, SF_INSTALL_MSG, SF_GHOSTS, SF_ALL_ON,
} from './springForceRig'
import { drawUaStatus, drawUaFoot } from './uniformAccelRig'
import { drawBuildBanner, drawNextGhost } from './leverRig'

const MONO = 'Consolas, "Courier New", monospace'
const C_RED = '#C62828'
const C_ORANGE = '#E65100'
const C_BLUE = '#1565C0'
const C_GREEN = '#2E7D32'

const ORDER = SF_ORDER
const INFO = SF_PART_INFO
const RUN_VIEW = { k: 0.9, tx: -6, ty: -150 }
const ANIM_DUR = 0.6

function initState() {
  return {
    phase: 'build', // build | run | graph
    installed: {},
    n: 0,
    l0: null,
    pointerCm: L0_CM,
    animOn: false,
    animT0: 0,
    animFrom: L0_CM,
    animTo: L0_CM,
    records: [],
    graphed: false,
    concluded: false,
    graphT0: 0,
    graphAnnounced: false,
    msg: '把 4 件器材按顺序装好：悬挂横条 → 刻度尺 → 弹簧 → 钩码 ×5。',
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

/* ---------------- 器材小图标（装配卡片） ---------------- */
function PartThumb({ kind, small }) {
  const common = { width: small ? 34 : 46, height: small ? 22 : 28, viewBox: '0 0 64 40', style: { display: 'block', margin: '0 auto' } }
  if (kind === 'clamp') {
    return (
      <svg {...common}>
        <rect x="6" y="13" width="52" height="12" rx="2.5" fill="#FB9A2E" stroke="#B45309" strokeWidth="1" />
        <line x1="11" y1="17" x2="52" y2="17" stroke="rgba(255,255,255,.4)" strokeWidth="1.2" />
        <circle cx="32" cy="28" r="3" fill="none" stroke="#9AA7B1" strokeWidth="1.6" />
      </svg>
    )
  }
  if (kind === 'ruler') {
    return (
      <svg {...common}>
        <rect x="22" y="3" width="20" height="34" rx="1.6" fill="#C9D1D8" stroke="#5E6B76" strokeWidth="1" />
        <path d="M32 7h9M32 12h6M32 17h9M32 22h6M32 27h9M32 32h6" stroke="#263238" strokeWidth="1.2" />
        <text x="24" y="12" fontSize="6.4" fill="#263238" fontFamily="monospace">0</text>
        <text x="24" y="34" fontSize="6.4" fill="#263238" fontFamily="monospace">20</text>
      </svg>
    )
  }
  if (kind === 'spring') {
    return (
      <svg {...common}>
        <path d="M32 2v4" stroke="#C9D1D8" strokeWidth="1.6" />
        <path d="M32 6 C42 8, 22 10, 32 12 C42 14, 22 16, 32 18 C42 20, 22 22, 32 24 C42 26, 22 28, 32 30 C42 32, 22 34, 32 36" fill="none" stroke="#B0BEC5" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M32 36 q-5 0 -5 4" fill="none" stroke="#C9D1D8" strokeWidth="1.4" />
      </svg>
    )
  }
  return (
    <svg {...common}>
      <rect x="14" y="12" width="16" height="13" rx="2.5" fill="#C9D1D8" stroke="#5E6B76" strokeWidth="1" />
      <rect x="34" y="12" width="16" height="13" rx="2.5" fill="#C9D1D8" stroke="#5E6B76" strokeWidth="1" />
      <path d="M22 12 a3 3 0 1 1 0 -6 M42 12 a3 3 0 1 1 0 -6 M22 25 a3 3 0 0 0 0 6 M42 25 a3 3 0 0 0 0 6" fill="none" stroke="#B0BEC5" strokeWidth="1.4" />
      <text x="22" y="22" fontSize="6" textAnchor="middle" fill="#263238" fontFamily="monospace">50g</text>
      <text x="42" y="22" fontSize="6" textAnchor="middle" fill="#263238" fontFamily="monospace">50g</text>
    </svg>
  )
}

/* 弹簧伸长的“过冲-阻尼”动画：p∈[0,1] → f∈[0,1]（带 10% 左右回弹，p=1 时精确为 1） */
function springEase(p) {
  if (p >= 1) return 1
  if (p <= 0) return 0
  return 1 - Math.exp(-5 * p) * Math.cos(p * 2.2 * Math.PI)
}

function drawScene(ctx, S, clock, compact) {
  drawSfRoom(ctx)
  const ins = S.installed
  if (S.phase === 'build') {
    const parts = { clamp: !!ins.clamp, ruler: !!ins.ruler, spring: !!ins.spring, hooks: !!ins.hooks }
    ctx.save()
    ctx.translate(RUN_VIEW.tx, RUN_VIEW.ty)
    ctx.scale(RUN_VIEW.k, RUN_VIEW.k)
    drawSfApparatus(ctx, {
      parts, n: 0, pointerCm: L0_CM,
      showGuide: !!(parts.ruler && parts.spring),
      guideTag: parts.ruler && parts.spring ? `l₀ = ${L0_CM.toFixed(2)} cm` : null, guideTone: 'info',
    })
    ctx.restore()
    const next = ORDER.find((k) => !ins[k])
    const cnt = ORDER.filter((k) => ins[k]).length
    if (next) drawNextGhost(ctx, SF_GHOSTS[next], clock, ORDER.indexOf(next))
    drawBuildBanner(ctx, `🧰 装配器材（${cnt}/${ORDER.length}）`, next ? `下一件：${INFO[next].name} — ${INFO[next].tip}` : '', compact)
    return
  }

  const foot = '刻度尺 0 在上、毫米分度（读数估读到 0.01 cm）· 钩码 50 g ≈ 0.5 N/只（g = 10 N/kg）· 原长 l₀ = 7.00 cm（竖直悬挂）· k = 25.0 N/m'
  if (S.phase === 'run') {
    ctx.save()
    ctx.translate(RUN_VIEW.tx, RUN_VIEW.ty)
    ctx.scale(RUN_VIEW.k, RUN_VIEW.k)
    const tag = S.n === 0 ? `l₀ = ${S.pointerCm.toFixed(2)} cm` : `l = ${S.pointerCm.toFixed(2)} cm`
    drawSfApparatus(ctx, {
      parts: SF_ALL_ON, n: S.n, pointerCm: S.pointerCm, showGuide: true,
      guideTag: tag, guideTone: S.n === 0 ? 'info' : (hasRecord(S.records, S.n) ? 'good' : 'calc'),
    })
    ctx.restore()
    const l = S.pointerCm
    const x = S.l0 != null ? Math.max(0, l - S.l0) : null
    drawSfTiles(ctx, [
      { label: '钩码 n', val: `${S.n} 只`, sub: `F = ${forceN(S.n).toFixed(1)} N`, color: C_ORANGE },
      { label: '原长 l₀', val: S.l0 != null ? fmtL(S.l0) : '未测', sub: S.l0 != null ? '竖直悬挂时读数' : '先点「测原长 l₀」', color: C_BLUE, fs: 13.6 },
      { label: '指针读数 l', val: fmtL(l), sub: '平视刻度尺读数', color: '#37474F', fs: 13.4 },
      { label: '伸长量 x', val: x != null ? fmtX(x) : '—', sub: x != null ? 'x = l − l₀' : '测得 l₀ 后才有', color: C_GREEN, fs: 13.4 },
    ])
    let badge
    let tone = 'calc'
    if (S.l0 == null) { badge = '第 1 步：不挂钩码，读指针 → 原长 l₀'; tone = 'warn' }
    else if (S.n === 0) { badge = '原长 l₀ = 7.00 cm ✓ 点「＋挂 1 只钩码」开始测'; tone = 'good' }
    else if (S.animOn) { badge = '弹簧正在伸缩…等稳定静止后再读数'; tone = 'calc' }
    else { badge = `${S.n} 只钩码 · F = ${forceN(S.n).toFixed(1)} N · 指针读数 ${fmtL(l)} → 点「📌 读数并记录」`; tone = hasRecord(S.records, S.n) ? 'good' : 'calc' }
    drawUaStatus(ctx, badge, tone)
    drawUaFoot(ctx, foot)
    return
  }

  // graph 阶段：F-x 坐标纸
  const rows = uniqueRows(S.records)
  const p = Math.min(1, (clock - S.graphT0) / 1.6)
  drawSfGraph(ctx, { rows, p: Math.max(0.001, p), k: SPRING_K })
  let gBadge
  let gTone
  if (S.concluded) { gBadge = `✓ 结论：弹性限度内 F = kx，F-x 图线过原点、斜率 = k = ${SPRING_K.toFixed(1)} N/m`; gTone = 'good' }
  else if (p < 1) { gBadge = '正在描点、连线、作斜率三角形…'; gTone = 'calc' }
  else { gBadge = `F-x 图线过原点、斜率 = k = ${SPRING_K.toFixed(1)} N/m → 点「✓ 得出结论」`; gTone = 'good' }
  drawUaStatus(ctx, gBadge, gTone)
  drawUaFoot(ctx, foot)
}

export default function NbSpringForceLab() {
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
      if (S.animOn) {
        const dt = clock - S.animT0
        const p = dt / ANIM_DUR
        if (p >= 1) {
          S.animOn = false
          S.pointerCm = S.animTo
        } else if (p > 0) {
          S.pointerCm = S.animFrom + (S.animTo - S.animFrom) * springEase(p)
        }
      }
      if (S.phase === 'graph') {
        const gp = (clock - S.graphT0) / 1.6
        if (gp >= 1 && !S.graphAnnounced) {
          S.graphAnnounced = true
          S.graphed = true
          if (!S.concluded) {
            S.msg = `F-x 图线是一条过原点的倾斜直线：斜率 = k = ${SPRING_K.toFixed(1)} N/m。可以点「✓ 得出结论」了。`
          }
        }
      }
      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const sc = R.k * (R.dpr || 1)
      ctx.setTransform(sc, 0, 0, sc, canvas.width / 2, canvas.height / 2)
      drawScene(ctx, S, clock, compactRef.current)
      ctx.restore()

      const gpBucket = S.phase === 'graph' ? Math.floor(Math.min(1, (clock - S.graphT0) / 1.6) * 8) : 0
      const key = `${S.phase}|${Object.values(S.installed).filter(Boolean).length}|${S.n}|${S.l0}|${S.animOn ? 1 : 0}|${Math.round(S.pointerCm * 20)}|${S.records.length}|${S.graphed ? 1 : 0}|${S.concluded ? 1 : 0}|${gpBucket}|${S.msg}`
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
  function startStretch(toN) {
    const s = S_.current
    s.animFrom = s.pointerCm
    s.animTo = readingCm(toN)
    s.animT0 = s.clock
    s.animOn = true
  }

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
    s.msg = SF_INSTALL_MSG[k]
    tickSound()
    if (ORDER.every((x) => S_.current.installed[x])) {
      s.phase = 'run'
      s.msg = '四件器材装好了！先点「📏 测原长 l₀」：不挂钩码、弹簧静止时指针的读数。'
    }
    bump()
  }
  function installNext() {
    const n = ORDER.find((x) => !S_.current.installed[x])
    if (n) installPart(n)
  }

  function onMeasureL0() {
    const s = S_.current
    if (s.phase !== 'run') return
    unlockAudio()
    if (s.n !== 0) {
      s.msg = '弹簧上还挂着钩码：先把钩码取下（点「↩ 取下 1 只」），不挂钩码时才是原长 l₀。'
      tickSound(); bump(); return
    }
    if (s.l0 != null) {
      s.msg = `原长已经测过了：l₀ = ${fmtL(s.l0)}（竖直悬挂、不挂钩码时指针的读数）。`
      tickSound(); bump(); return
    }
    s.l0 = L0_CM
    s.pointerCm = L0_CM
    s.msg = `原长测好了：竖直悬挂、不挂钩码时指针指在 ${fmtL(s.l0)} → l₀ = ${fmtL(s.l0)}。接着点「＋挂 1 只钩码」。`
    dingSound(); bump()
  }

  function onAdd() {
    const s = S_.current
    if (s.phase !== 'run') return
    unlockAudio()
    if (s.l0 == null) {
      s.msg = '⚠ 先测原长 l₀：不挂钩码时指针的读数（7.00 cm）。没有 l₀ 就算不出伸长量 x = l − l₀。'
      tickSound(); bump(); return
    }
    if (s.n >= MAX_HOOKS) {
      s.msg = `5 只钩码都挂上了（F = ${fmtF(forceN(MAX_HOOKS))}）：再挂就超过弹性限度，胡克定律不再成立。`
      tickSound(); bump(); return
    }
    s.n += 1
    s.concluded = false
    startStretch(s.n)
    s.msg = `挂上第 ${s.n} 只钩码：F = ${fmtF(forceN(s.n))}（${s.n} × 0.5 N）。等弹簧稳定，指针将停在 ${fmtL(readingCm(s.n))}，伸长量 x = ${fmtX(readingCm(s.n) - s.l0)}。`
    tickSound(); bump()
  }

  function onRemove() {
    const s = S_.current
    if (s.phase !== 'run') return
    unlockAudio()
    if (s.n <= 0) {
      s.msg = '弹簧上没有钩码（n = 0）：指针指在原长 l₀ = 7.00 cm。'
      tickSound(); bump(); return
    }
    s.n -= 1
    s.concluded = false
    startStretch(s.n)
    s.msg = s.n === 0
      ? '钩码全部取下了：弹簧回到原长 l₀ = 7.00 cm。'
      : `取下 1 只：还剩 ${s.n} 只钩码，F = ${fmtF(forceN(s.n))}，指针将回到 ${fmtL(readingCm(s.n))}。`
    tickSound(); bump()
  }

  function onRecord() {
    const s = S_.current
    if (s.phase !== 'run') return
    unlockAudio()
    if (s.l0 == null) {
      s.msg = '⚠ 先测原长 l₀，再挂钩码读数并记录。'
      tickSound(); bump(); return
    }
    if (s.n <= 0) {
      s.msg = '还没挂钩码：至少挂 1 只（F = 0.5 N）再读数记录。'
      tickSound(); bump(); return
    }
    if (s.animOn) {
      s.msg = '弹簧还在伸缩：等它稳定静止后再点「📌 读数并记录」。'
      tickSound(); bump(); return
    }
    if (hasRecord(s.records, s.n)) {
      s.msg = `这组（${s.n} 只钩码）已经记录过了：换一个钩码数（再挂 1 只或取下 1 只）再测。`
      tickSound(); bump(); return
    }
    s.records.push({ n: s.n })
    s.animFrom = readingCm(s.n)
    s.animTo = readingCm(s.n)
    s.pointerCm = readingCm(s.n)
    const cnt = uniqueRows(s.records).length
    s.msg = cnt >= MIN_RECORDS
      ? `已记录第 ${cnt} 组：${rowText(s.n)}。数据够 ${MIN_RECORDS} 组了——点「📈 作 F-x 图像」。`
      : `已记录第 ${cnt} 组：${rowText(s.n)}。再换钩码数多测几组（至少 ${MIN_RECORDS} 组）。`
    dingSound(); bump()
  }

  function onGraph() {
    const s = S_.current
    if (s.phase === 'graph') return
    unlockAudio()
    const cnt = uniqueRows(s.records).length
    if (cnt < MIN_RECORDS) {
      s.msg = `至少测 ${MIN_RECORDS} 组不同钩码数的数据才能作图（现在 ${cnt} 组）：继续挂不同的钩码数、读数并记录。`
      tickSound(); bump(); return
    }
    s.phase = 'graph'
    s.graphT0 = s.clock
    s.graphAnnounced = false
    s.graphed = false
    s.msg = '正在坐标纸上描点（F 为纵轴、x 为横轴）→ 过原点连线 → 作斜率三角形…'
    tickSound(); bump()
  }

  function onBack() {
    const s = S_.current
    if (s.phase !== 'graph') return
    s.phase = 'run'
    s.msg = '回到实验台：可以继续加减钩码补测，或点「📈 作 F-x 图像」再看一次。'
    tickSound(); bump()
  }

  function onConclude() {
    const s = S_.current
    if (s.phase !== 'graph') return
    unlockAudio()
    const c = concludeSpring(s.records, s.graphed)
    if (!c.done) {
      s.msg = c.graphed ? c.hint : '图像还在描点…等图线画完、斜率三角形出来后，再点「✓ 得出结论」。'
      tickSound(); bump(); return
    }
    s.concluded = true
    s.msg = `${c.okText}。F-x 图线过原点、斜率 = 劲度系数 k。`
    dingSound(); bump()
  }

  function resetAll() {
    const keep = S_.current.records
    S_.current = initState()
    S_.current.records = keep
    tickSound(); bump()
  }

  /* ---------------- 渲染用派生值 ---------------- */
  const s = S_.current
  const ins = s.installed
  const nextPart = ORDER.find((k) => !ins[k])
  const installedCnt = ORDER.filter((k) => ins[k]).length
  const isRun = s.phase === 'run'
  const isGraph = s.phase === 'graph'
  const rows = uniqueRows(s.records)
  const count = rows.length
  const concl = concludeSpring(s.records, s.graphed)
  const lNow = s.pointerCm
  const xNow = s.l0 != null ? Math.max(0, lNow - s.l0) : null
  const already = isRun && s.n > 0 && hasRecord(s.records, s.n)

  const statusHeading = s.phase === 'build'
    ? `装配器材 ${installedCnt}/${ORDER.length}`
    : isGraph
      ? (s.graphed ? 'F-x 图像：过原点的倾斜直线' : '正在作 F-x 图像…')
      : (s.l0 == null ? '第 1 步：测原长 l₀（不挂钩码）' : s.n === 0 ? `原长 l₀ = ${fmtL(s.l0)} ✓` : `${s.n} 只钩码 · F = ${fmtF(forceN(s.n))}`)
  const statusTone = s.concluded ? C_GREEN : isGraph ? (s.graphed ? C_GREEN : C_BLUE) : s.l0 == null && isRun ? C_ORANGE : C_BLUE

  const htmlRead = isGraph
    ? [
      { k: 'k', label: '劲度系数 k', val: `${SPRING_K.toFixed(1)} N/m`, color: C_ORANGE, sub: '斜率 = k' },
      { k: 'kcm', label: '换算', val: '0.25 N/cm', color: C_ORANGE, sub: '×100 = N/m' },
      { k: 'x', label: '最大伸长 x', val: rows.length ? fmtX(rows[rows.length - 1].x) : '—', color: C_GREEN, sub: `${rows.length} 组数据` },
      { k: 'F', label: '最大弹力 F', val: rows.length ? fmtF(rows[rows.length - 1].F) : '—', color: C_RED, sub: 'F = kx' },
    ]
    : [
      { k: 'l0', label: '原长 l₀', val: s.l0 != null ? fmtL(s.l0) : '未测', color: C_BLUE, sub: '竖直悬挂读数' },
      { k: 'l', label: '指针读数 l', val: fmtL(lNow), color: '#37474F', sub: s.n === 0 ? '不挂钩码' : `${s.n} 只钩码` },
      { k: 'x', label: '伸长量 x', val: xNow != null ? fmtX(xNow) : '—', color: C_GREEN, sub: 'x = l − l₀' },
      { k: 'F', label: '弹力 F', val: fmtF(forceN(s.n)), color: C_RED, sub: `${s.n} × 0.5 N` },
    ]

  const conclusionView = s.concluded && concl.done
    ? { tone: 'ok', head: '结论：', text: `${concl.okText.replace(/^结论[:：]\s*/, '')}。\n${concl.lines.join('\n')}` }
    : { tone: 'hint', head: '结论区：', text: `先测原长 l₀ → 挂 1–5 只钩码，每挂一只点「📌 读数并记录」→ 至少 ${MIN_RECORDS} 组后点「📈 作 F-x 图像」→ 再点「✓ 得出结论」。` }

  const tipText = `模型口径：弹簧竖直悬挂（消除自重影响），不挂钩码时指针读数 l₀ = 7.00 cm；每只钩码 50 g，g = 10 N/kg，F = 0.5n N；劲度系数 k = ${SPRING_K} N/m = 0.25 N/cm，每只钩码使弹簧伸长 Δx = F/k = 2.00 cm；n 只钩码：l = 7.00 + 2.00n cm、x = l − l₀ = 2.00n cm。刻度尺 0 在上、毫米分度，读数估读到 0.01 cm。F-x 图线过原点、斜率即 k；最多 5 只钩码（伸长 10.00 cm < 弹性限度 12 cm）。`

  const graphP = isGraph ? Math.min(1, (s.clock - s.graphT0) / 1.6) : 0
  const graphDone = isGraph && (s.graphed || graphP >= 1)

  return (
    <div className="res" style={{ ...styles.wrap, ...(compact && portrait ? styles.wrapStack : null) }}>
      <div className="res-canvas" style={{ ...styles.pane, ...(compact && portrait ? styles.paneStack : null) }}>
        <div style={styles.canvasWrap}>
          <canvas ref={canvasRef} style={styles.canvas} />
        </div>
      </div>

      <aside className="res-bench" style={{ ...styles.bench, ...(compact ? (portrait ? styles.benchStack : styles.benchCompact) : null) }}>
        <div style={styles.benchHead}>
          <span style={{ ...styles.benchTitle, ...(compact ? { fontSize: 11.4 } : null) }}>{compact ? '🧰 探究弹力和弹簧伸长关系' : '🧰 探究弹力和弹簧伸长关系'}</span>
          <span style={styles.benchSub}>{s.phase === 'build' ? '自己动手 · 装配 4 件' : isGraph ? 'F-x 图像 · 求 k' : '测原长 · 挂钩码 · 读数'}</span>
        </div>

        {s.phase === 'build' && (
          <>
            <div style={{ ...styles.palGrid, ...(compact ? { gap: 4, gridTemplateColumns: '1fr 1fr' } : null) }}>
              {ORDER.map((k) => {
                const pi = INFO[k]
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
              ▶ 装下一件：{nextPart ? INFO[nextPart].name : '（已装齐）'}
            </button>
          </>
        )}

        <div style={{ ...styles.statusBox, ...(compact ? { padding: '5px 7px', fontSize: 9.5, lineHeight: 1.5, gap: 1 } : null) }} data-role="status">
          <b style={{ color: statusTone, fontSize: compact ? 10.5 : 11 }}>{statusHeading}</b>
          <span style={{ color: '#546E7A', lineHeight: 1.55 }}>{s.msg}</span>
        </div>

        {isRun && (
          <>
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🪝 钩码（每只 0.5 N）</span>
                <b style={{ ...styles.ctlVal, color: C_BLUE, ...(compact ? { fontSize: 9.2 } : null) }}>{compact ? `${s.n} 只` : `${s.n} 只 · F = ${fmtF(forceN(s.n))}`}</b>
              </div>
              <div style={styles.btnRow}>
                <button
                  type="button" data-act="l0" className={`res-sample${s.l0 != null ? ' is-on' : ''}`}
                  style={{ ...styles.surfBtn, ...(s.l0 != null ? styles.surfOnB : styles.surfOnO), ...(compact ? { fontSize: 9.2, padding: '4px 2px' } : null) }}
                  onClick={onMeasureL0}
                  title="不挂钩码时，指针在刻度尺上的读数就是原长 l₀"
                >
                  📏 {s.l0 != null ? `l₀ = ${fmtL(s.l0)} ✓` : '测原长 l₀'}
                </button>
                <button
                  type="button" data-act="add" className="res-sample"
                  style={{ ...styles.surfBtn, ...(compact ? { fontSize: 9.2, padding: '4px 2px' } : null) }}
                  onClick={onAdd}
                  title="在弹簧下端再挂 1 只 50 g 钩码"
                >
                  ＋挂 1 只
                </button>
                <button
                  type="button" data-act="remove" className="res-sample"
                  style={{ ...styles.surfBtn, ...(compact ? { fontSize: 9.2, padding: '4px 2px' } : null) }}
                  onClick={onRemove}
                  title="把弹簧下端的钩码取下 1 只"
                >
                  ↩ 取下 1 只
                </button>
              </div>
            </div>

            <button
              type="button" className="res-primary res-start"
              data-act="record" disabled={already}
              style={{ ...styles.actBtn, ...(already ? styles.actBtnDim : { borderColor: '#2E7D32', background: '#E8F5E9', color: '#1B5E20' }), ...(compact ? { padding: '5px 4px', fontSize: 10.4 } : null) }}
              onClick={onRecord}
            >
              {already ? `✓ ${s.n} 只钩码这组已记录 · 换钩码数再测` : '📌 读数并记录'}
            </button>

            <button
              type="button" className="res-primary res-start res-drive"
              data-act="graph"
              style={{ ...styles.actBtn, ...(count >= MIN_RECORDS ? { borderColor: '#E65100', background: '#FFB74D', color: '#fff', textShadow: '0 1px 2px rgba(120,50,0,0.35)' } : null), ...(compact ? { padding: '6px 4px', fontSize: 10.6 } : null) }}
              onClick={onGraph}
            >
              📈 作 F-x 图像（{count}/{MIN_RECORDS} 组）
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

            {s.records.length > 0 && (
              <div style={styles.records} data-role="records">
                <div style={styles.recTitle}>📋 记录表（{count} 组 · l₀ = {s.l0 != null ? fmtL(s.l0) : '—'}）</div>
                <div style={{ ...styles.recRow, borderTop: 'none', paddingTop: 0, color: '#90A4AE' }}>#  n   F/N    l/cm    x/cm</div>
                {rows.map((r, i) => (
                  <div key={r.n} style={styles.recRow}>
                    <b style={{ color: C_TEAL }}>#{i + 1}  {r.n}  {r.F.toFixed(1)}  {r.l.toFixed(2)}  {r.x.toFixed(2)}</b>
                  </div>
                ))}
              </div>
            )}

            <div
              style={{
                ...styles.conclusion,
                ...(s.concluded && concl.done ? styles.concOk : styles.concHint),
                ...(compact ? { fontSize: 9, padding: '4px 6px' } : null),
              }}
              data-role="conclusion"
              data-done="0"
            >
              <b style={{ color: s.concluded && concl.done ? C_GREEN : '#546E7A' }}>{conclusionView.head}</b>{conclusionView.text}
            </div>

            {!compact && (
              <div style={styles.tipBox}>
                💡 <b>口径</b>：{tipText}
              </div>
            )}
          </>
        )}

        {isGraph && (
          <>
            <div className="res-readrow" style={styles.readRow}>
              {htmlRead.map((c) => (
                <div key={c.k} data-read={c.k} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8 } : null) }}>
                  <span>{c.label}</span>
                  <b style={{ color: c.color, fontSize: compact ? 9 : 10, fontFamily: MONO }}>{c.val}</b>
                  <em style={{ fontStyle: 'normal', fontSize: compact ? 7.2 : 7.8, color: '#90A4AE' }}>{c.sub}</em>
                </div>
              ))}
            </div>

            <div style={{ ...styles.kBox, ...(graphDone ? styles.kBoxOn : null) }} data-role="kresult">
              <span style={{ fontSize: 9.6, color: '#78909C', fontWeight: 800 }}>斜率 = 劲度系数 k</span>
              <b style={{ fontSize: compact ? 15 : 19, fontFamily: MONO, color: C_ORANGE }}>k = {SPRING_K.toFixed(1)} N/m</b>
              <span style={{ fontSize: 9, color: '#8A5A00' }}>k = ΔF/Δx = 0.5 N ÷ 0.02 m = 0.25 N/cm = 25.0 N/m</span>
            </div>

            {s.records.length > 0 && (
              <div style={styles.records} data-role="records">
                <div style={styles.recTitle}>📋 记录表（{count} 组 · l₀ = {fmtL(s.l0 != null ? s.l0 : L0_CM)}）</div>
                {rows.map((r, i) => (
                  <div key={r.n} style={styles.recRow}>
                    <b style={{ color: C_TEAL }}>#{i + 1}  {r.n} 只 · F = {r.F.toFixed(1)} N · l = {r.l.toFixed(2)} cm · x = {r.x.toFixed(2)} cm</b>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button" className="res-primary res-start res-drive"
              data-act="conclude"
              style={{ ...styles.actBtn, ...(graphDone ? {} : styles.actBtnDim), ...(compact ? { padding: '5px 4px', fontSize: 10.4 } : null) }}
              onClick={onConclude}
            >
              ✓ 得出结论
            </button>

            <button
              type="button" className="res-primary res-start"
              data-act="back"
              style={{ ...styles.actBtn, ...(compact ? { padding: '5px 4px', fontSize: 10 } : null) }}
              onClick={onBack}
            >
              ↩ 回实验台继续测
            </button>

            <div
              style={{
                ...styles.conclusion,
                ...(s.concluded && concl.done ? styles.concOk : graphDone ? styles.concPart : styles.concHint),
                ...(compact ? { fontSize: 9, padding: '4px 6px' } : null),
              }}
              data-role="conclusion"
              data-done={s.concluded && concl.done ? '1' : '0'}
            >
              <b style={{ color: s.concluded && concl.done ? C_GREEN : graphDone ? C_ORANGE : '#546E7A' }}>{s.concluded && concl.done ? '结论：' : '下一步：'}</b>
              {s.concluded && concl.done ? `${concl.okText.replace(/^结论[:：]\s*/, '')}。\n${concl.lines.join('\n')}` : 'F-x 图线画好了：斜率 = k = 25.0 N/m、图线过原点 → 点「✓ 得出结论」。'}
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
/* 样式（与 NbUniformAccelLab 同一套实验台外观）                        */
/* ================================================================== */
const C_TEAL = '#00897B'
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
  benchTitle: { fontSize: 12.6, fontWeight: 800, color: '#263238', whiteSpace: 'nowrap' },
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
  ctlLabel: { fontSize: 10.2, fontWeight: 800, color: '#37474F', whiteSpace: 'nowrap' },
  ctlVal: { fontSize: 10.2, fontWeight: 800, whiteSpace: 'nowrap', fontFamily: MONO },
  btnRow: { display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap', rowGap: 4 },
  actBtn: {
    width: '100%', borderWidth: 1.5, borderStyle: 'solid', borderColor: '#FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8,
    padding: '7px 4px', fontSize: 11.4, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', lineHeight: 1.3, flexShrink: 0,
  },
  surfBtn: {
    flex: 1, border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 8, padding: '6px 4px', fontSize: 10.8,
    fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  },
  surfOnO: { border: '1.5px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 800 },
  surfOnB: { border: '1.5px solid #66BB6A', background: '#E8F5E9', color: '#1B5E20', fontWeight: 800 },
  actBtnDim: { opacity: 0.55, cursor: 'default' },
  readRow: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 },
  readCard: { display: 'flex', flexDirection: 'column', gap: 1, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '4px 5px', fontSize: 8.2, color: '#78909C', minWidth: 0 },
  records: { display: 'flex', flexDirection: 'column', gap: 3, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '5px 7px', fontSize: 8.4, color: '#455A64', lineHeight: 1.5, fontFamily: MONO },
  recTitle: { fontWeight: 800, color: '#37474F', fontSize: 9.2, fontFamily: 'inherit' },
  recRow: { borderTop: '1px dashed #E0E7EE', paddingTop: 3, wordBreak: 'break-all' },
  kBox: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, background: '#FFF3E0', border: '1px solid #FB8C00', borderRadius: 8, padding: '5px 6px', textAlign: 'center' },
  kBoxOn: { boxShadow: '0 0 0 2px rgba(251,140,0,0.22)' },
  tipBox: { fontSize: 9.2, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8, padding: '5px 8px', lineHeight: 1.55 },
  conclusion: { borderRadius: 8, padding: '6px 8px', fontSize: 10.2, lineHeight: 1.6, whiteSpace: 'pre-wrap' },
  concOk: { background: '#F1F8E9', border: '1px solid #A5D6A7', color: '#33691E' },
  concPart: { background: '#FFF8E1', border: '1px solid #FFE082', color: '#6A4A12' },
  concHint: { background: '#F8FAFC', border: '1px solid #DDE5ED', color: '#546E7A' },
  resetBtn: { width: '100%', border: '1px solid #CFD8DC', background: '#fff', color: '#546E7A', borderRadius: 8, padding: '6px 6px', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0 },
}