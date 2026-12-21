/**
 * NbArchimedesLab.jsx — 阿基米德原理（探究浮力的大小与排开液体所受重力的关系）Tab2「自己动手」写实实验台
 *
 * 单台六段式（与 NbBernoulliLab 同一套实验台外观）：
 *   装 5 件器材（铁架台 → 弹簧测力计 → 溢水杯 → 小桶 → 物块）
 *   → 选条件（液体 水/酒精/盐水 · 物块 铝块/大铝块/铁块 · 溢水杯 装满/未装满）
 *   → 按 ①→④ 做四步测量（① 测 G → ② 测 G桶 → ③ 物块浸没溢水杯、小桶接水读 F示 → ④ 测 G总）
 *   → 读数（画布 4 张卡：F浮 = G − F示 / G排 = G总 − G桶 / 比较）→ 记录（同条件去重、重复禁用）
 *   → 得出结论（≥3 组「装满水」正确数据且 液体≥2 种、物块≥2 种 才 data-done=1；⚠ 未装满记录不计入）
 * 改任一条件 → 回到 stage 0（四步重做，必须重新测）。画布走 archimedesRig.js，口径走 archimedesModel.js。
 */
import React, { useEffect, useRef, useState } from 'react'
import {
  LIQUIDS, BLOCKS, BUCKET_WEIGHT_N, blockWeightN, archState, makeTrialRecord, findTrialRecord, concludeVerify,
  formatN, formatCm3,
} from './archimedesModel'
import {
  ARCH_ORDER, ARCH_PART_INFO, ARCH_GHOSTS, ARCH_BENCH_Y, ARCH_HOOK_Y, ARCH_DYN, ARCH_CUP, ARCH_BUCKET, ARCH_BLOCK_HOME_X,
  blockDimsPx, drawArchScene, drawReadCards, drawBuildBanner, drawNextGhost,
} from './archimedesRig'

const MONO = 'Consolas, "Courier New", monospace'
const C_RED = '#C62828'
const C_BLUE = '#1565C0'
const C_TEAL = '#00695C'
const C_ORANGE = '#E65100'
const C_GREEN = '#2E7D32'

const ORDER = ARCH_ORDER
const INFO = ARCH_PART_INFO
const GHOSTS = ARCH_GHOSTS
const ALL = { stand: true, dyn: true, cup: true, bucket: true, block: true }
const LIQUID_BTN = { water: '💧 水', alcohol: '🍶 酒精', brine: '🧂 盐水' }
const BLOCK_BTN = { alu100: '铝块 100', alu150: '大铝块 150', iron50: '铁块 50' }
const CUP_BTN = [{ v: true, label: '装满到溢水口' }, { v: false, label: '没装满' }]

const ANIM = {
  weighG: { dur: 0.9, label: '⏳ 正在把物块挂上测力计…读 G' },
  weighBucket: { dur: 0.9, label: '⏳ 正在把空小桶挂上测力计…读 G桶' },
  immerse: { dur: 1.8, label: '⏳ 物块慢慢浸没，小桶接溢出的水…' },
  weighTotal: { dur: 1.3, label: '⏳ 正在把桶和水挂上测力计…读 G总' },
}
const STAGE_ACT = [
  '▶ ① 测物块重力 G（挂上测力计）',
  '▶ ② 测空小桶重力 G桶',
  '▶ ③ 物块浸没溢水杯，小桶接水',
  '▶ ④ 测小桶和水总重 G总',
]
const INSTALL_MSG = {
  stand: '铁架台就位（底座 + 立杆 + 横杆），横杆上可以挂弹簧测力计了。接着装弹簧测力计。',
  dyn: '弹簧测力计（量程 0–5 N，分度 0.2 N）挂在横杆上、正对溢水杯的位置。接着放溢水杯。',
  cup: '溢水杯放好了，水面与溢水口齐平（装满水才能保证排开的水全部溢出）。接着在溢水口下方放小桶。',
  bucket: `小桶放在溢水口下方，用来接排开的水（空桶重 G桶 = ${formatN(BUCKET_WEIGHT_N)}）。最后把物块放上台面。`,
  block: '物块放好了，五件齐了！现在按 ①→④ 的顺序测：G → G桶 → 浸没接水读 F示 → G总，点「▶ ① 测物块重力 G」开始。',
}

function initState() {
  return {
    phase: 'build',
    installed: { stand: false, dyn: false, cup: false, bucket: false, block: false },
    liquidId: 'water', blockId: 'alu100', full: true,
    stage: 0, anim: null, records: [], concluded: false,
    msg: '把 5 件器材按顺序装好：铁架台 → 弹簧测力计 → 溢水杯 → 小桶 → 物块。',
    clock: 0, lastT: 0,
  }
}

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
function lerp(a, b, t) { return a + (b - a) * t }

/* ---------------- 器材小图标（侧栏） ---------------- */
function PartThumb({ kind, small }) {
  const common = { width: '100%', height: small ? 24 : 34, viewBox: '0 0 64 44', preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': true }
  if (kind === 'stand') {
    return (
      <svg {...common}>
        <rect x="8" y="36" width="26" height="5" rx="2" fill="#37474f" />
        <rect x="17" y="5" width="4" height="32" fill="#90a4ae" stroke="#37474f" strokeWidth="0.8" />
        <rect x="16" y="11" width="38" height="4" rx="1.8" fill="#b0bec5" stroke="#4b5b66" strokeWidth="0.8" />
      </svg>
    )
  }
  if (kind === 'dyn') {
    return (
      <svg {...common}>
        <circle cx="32" cy="6" r="3.6" fill="none" stroke="#607d8b" strokeWidth="1.5" />
        <rect x="25" y="10" width="14" height="26" rx="2.6" fill="#eef3f6" stroke="#5b7183" strokeWidth="1.3" />
        <rect x="27.4" y="12.6" width="9.2" height="20.6" rx="1" fill="#fffdf3" stroke="#b8b09a" strokeWidth="0.7" />
        {[15, 19, 23, 27, 31].map((y, i) => (
          <line key={y} x1="36.4" y1={y} x2={i % 2 === 0 ? 30 : 33} y2={y} stroke="#37474f" strokeWidth="0.9" />
        ))}
        <line x1="28" y1="21.6" x2="36" y2="21.6" stroke="#C62828" strokeWidth="1.3" />
        <line x1="32" y1="36" x2="32" y2="40" stroke="#607d8b" strokeWidth="1.4" />
        <path d="M28.6 39.6 a3.4 3.4 0 1 0 6.8 0" fill="none" stroke="#607d8b" strokeWidth="1.3" />
      </svg>
    )
  }
  if (kind === 'cup') {
    return (
      <svg {...common}>
        <path d="M14 5 H44 V37 Q44 39 42 39 H16 Q14 39 14 37 Z" fill="#e3f2fb" stroke="#58829c" strokeWidth="1.3" />
        <path d="M16.4 15 H42.4 V37.2 H16.4 Z" fill="#9fd0ea" opacity="0.9" />
        <line x1="16.4" y1="15" x2="42.4" y2="15" stroke="#f0faff" strokeWidth="1.4" />
        <path d="M44 12 L55 17 V21 L44 18 Z" fill="#d6eaf6" stroke="#58829c" strokeWidth="1.2" />
      </svg>
    )
  }
  if (kind === 'bucket') {
    return (
      <svg {...common}>
        <path d="M21 13 Q32 -2 43 13" fill="none" stroke="#6d7c89" strokeWidth="1.9" />
        <path d="M18 13 H46 L42 39 H22 Z" fill="#eef2f5" stroke="#566a7a" strokeWidth="1.3" />
        <path d="M20.4 25 H43.6 L42 37 H22 Z" fill="#9fd0ea" opacity="0.9" />
        <ellipse cx="32" cy="13" rx="14" ry="2.8" fill="#5d6b78" stroke="#4f6070" strokeWidth="1" />
      </svg>
    )
  }
  // block
  return (
    <svg {...common}>
      <circle cx="32" cy="6.4" r="2.8" fill="none" stroke="#6f7f8d" strokeWidth="1.4" />
      <ellipse cx="32" cy="37" rx="10" ry="3.2" fill="#8d99a6" />
      <rect x="22" y="12" width="20" height="25" fill="#b9c3cd" />
      <rect x="26" y="13" width="4" height="23" fill="#eef2f5" opacity="0.8" />
      <ellipse cx="32" cy="12" rx="10" ry="3.2" fill="#e6ebf0" stroke="#7b8a97" strokeWidth="0.9" />
      <path d="M22 12 V37 M42 12 V37" stroke="#5f6c79" strokeWidth="1" fill="none" />
    </svg>
  )
}

/* ================================================================== */
export default function NbArchimedesLab() {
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
      S.lastT = now

      /* ---------- 四步测量动画 ---------- */
      const a = S.anim
      if (a) {
        a.p = Math.min(1, (clock - a.t0) / a.dur)
        if (a.p >= 1) finishAnim(S, a.kind)
      }

      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const sc = R.k * (R.dpr || 1)
      ctx.setTransform(sc, 0, 0, sc, canvas.width / 2, canvas.height / 2)
      drawScene(ctx, S, clock, compactRef.current)
      ctx.restore()

      const key = `${S.phase}|${Object.values(S.installed).filter(Boolean).length}|${S.liquidId}|${S.blockId}|${S.full ? 1 : 0}|${S.stage}|${S.records.length}|${S.concluded ? 1 : 0}|${S.anim ? 'A' : 'S'}|${S.msg}`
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
    const left = ORDER.filter((x) => !s.installed[x])
    if (left.length === 0) {
      s.phase = 'run'
      s.msg = INSTALL_MSG[k].replace('点「▶ ① 测物块重力 G」开始', '先点「▶ ① 测物块重力 G」')
    }
    bump()
  }
  function installNext() {
    const n = ORDER.find((x) => !S_.current.installed[x])
    if (n) installPart(n)
  }

  function startRun() {
    const s = S_.current
    if (s.phase !== 'run' || s.anim || s.stage >= 4) return
    const kind = ['weighG', 'weighBucket', 'immerse', 'weighTotal'][s.stage]
    s.anim = { t0: s.clock, dur: ANIM[kind].dur, kind, p: 0 }
    s.msg = {
      weighG: '把物块挂到测力计下、静止在空气中：指针稳定后读数就是物块重力 G。',
      weighBucket: '物块放回台面；把空小桶挂到测力计下：静止后读数就是空桶重 G桶。',
      immerse: '小桶放回溢水口下方；物块挂上测力计慢慢浸没，溢出的水全部流进小桶，读出测力计示数 F示。',
      weighTotal: '物块提出水面放回台面；把装着水的小桶挂上测力计，读出桶和水总重 G总。',
    }[kind]
    s.concluded = false
    unlockAudio()
    tickSound()
    bump()
  }

  function changeCond(patch, desc) {
    const s = S_.current
    if (s.phase !== 'run' || s.anim) return
    let changed = false
    for (const k of Object.keys(patch)) {
      if (s[k] !== patch[k]) changed = true
    }
    if (!changed) return
    Object.assign(s, patch)
    s.stage = 0
    s.concluded = false
    s.msg = `已换条件（${desc}）：器材回到初始位置，四步测量要重新做。先点「▶ ① 测物块重力 G」。`
    tickSound()
    bump()
  }

  function onRecord() {
    const s = S_.current
    if (s.phase !== 'run' || s.anim || s.stage !== 4) return
    if (findTrialRecord(s.records, s.blockId, s.liquidId, s.full)) return
    const st = archState({ blockId: s.blockId, liquidId: s.liquidId, full: s.full })
    s.records = [...s.records, makeTrialRecord(st)]
    s.concluded = false
    s.msg = st.ok
      ? `已记录 ${s.records.length} 组：${st.blockName} 浸没${st.liquidName}，F浮 ${formatN(st.buoyN)} = G排 ${formatN(st.displacedWeightN)} ✓。换一种液体或物块再测。`
      : `已记录 ${s.records.length} 组（⚠ 不计入结论）：溢水杯没装满，G排 只有 ${formatN(st.displacedWeightN)}，比 F浮 ${formatN(st.buoyN)} 小 ${formatN(st.diffN)}。把溢水杯装满水重新做四步。`
    dingSound()
    bump()
  }

  function onConclude() {
    const s = S_.current
    if (s.phase !== 'run' || s.anim) return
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
  const st = archState({ blockId: s.blockId, liquidId: s.liquidId, full: s.full })
  const animating = !!s.anim
  const installedCount = ORDER.filter((k) => s.installed[k]).length
  const nextPart = ORDER.find((k) => !s.installed[k])
  const shown = s.stage >= 4 && !animating
  const already = !!findTrialRecord(s.records, s.blockId, s.liquidId, s.full)
  const canRecord = shown && !already
  const concl = concludeVerify(s.records)

  let statusHeading
  let stepTone = C_BLUE
  if (s.phase === 'build') { statusHeading = `装配器材 ${installedCount}/5`; stepTone = C_ORANGE }
  else if (animating) { statusHeading = '测量中…'; stepTone = C_BLUE }
  else if (s.stage === 0) { statusHeading = '第 ① 步 · 测物块重力 G'; stepTone = C_BLUE }
  else if (s.stage === 1) { statusHeading = '第 ② 步 · 测空小桶重 G桶'; stepTone = C_BLUE }
  else if (s.stage === 2) { statusHeading = '第 ③ 步 · 物块浸没接水读 F示'; stepTone = C_BLUE }
  else if (s.stage === 3) { statusHeading = '第 ④ 步 · 测桶和水总重 G总'; stepTone = C_BLUE }
  else if (already) { statusHeading = '这组已记录 · 换条件再测'; stepTone = C_GREEN }
  else if (st.ok) { statusHeading = '四步测完 · F浮 = G排 ✓ 待记录'; stepTone = C_GREEN }
  else { statusHeading = '四步测完 · ⚠ G排 偏小 待记录'; stepTone = C_ORANGE }

  let runLabel
  if (s.stage >= 4) runLabel = already ? '✓ 这组已记录 · 换条件再测' : '✓ 四步测完（记录后换条件再测）'
  else runLabel = STAGE_ACT[s.stage]
  const animLabel = animating ? ANIM[s.anim.kind].label : runLabel

  const recLabel = animating
    ? '⏳ 等测量完成后再记录'
    : s.stage < 4
      ? `先做完四步测量（已完成 ${s.stage}/4）`
      : already
        ? '✓ 这组已记录'
        : st.ok
          ? `✓ 记录：F浮 ${formatN(st.buoyN)} = G排 ${formatN(st.displacedWeightN)}`
          : `⚠ 记录这组（未装满，不计入结论）`

  const tipText = `口径（g = 10 N/kg；ρ水 = 1.0、ρ酒精 = 0.8、ρ盐水 = 1.1 g/cm³）：铝块 100 cm³（G = 2.70 N）、大铝块 150 cm³（G = 4.05 N）、铁块 50 cm³（G = 3.95 N）；小桶重 G桶 = 0.30 N；弹簧测力计 0–5 N、分度 0.2 N。称重法 F浮 = G − F示；溢水杯装满水时 G排 = G总 − G桶 = ρ液·g·V排，与 F浮 相等。溢水杯没装满时，水面到溢水口之间空出 40 cm³ 的“缺额”，排开的水先补进杯里、不会流出，所以小桶收集到的水偏少、G排 偏小、验证失败（教学示意：按体积折算）。`

  /* ---------------- 结论区 ---------------- */
  let conclusionView
  if (!s.concluded) {
    const zero = s.records.length === 0
    conclusionView = {
      tone: 'hint', head: '结论区：',
      text: zero
        ? '先记录数据。要得结论：至少 3 组「装满水」的正确数据，其中 液体 ≥2 种、物块 ≥2 种（每次只换一个量，看 F浮 与 G排 是否始终相等）。'
        : `已记录 ${s.records.length} 组（有效 ${concl.okCount} 组）。${concl.done ? '对照都齐了，点「✓ 得出结论」。' : concl.hint}`,
    }
  } else if (concl.done) {
    conclusionView = { tone: 'ok', head: '结论：', text: `① ${concl.okText}\n② ${concl.liquidLine}\n③ ${concl.blockLine}\n${concl.badNote ? `${concl.badNote}\n` : ''}${concl.summary}` }
  } else {
    const parts = []
    if (concl.liquidOk) parts.push(`✓ ${concl.liquidLine}`)
    if (concl.blockOk) parts.push(`✓ ${concl.blockLine}`)
    if (parts.length > 0) conclusionView = { tone: 'part', head: '已得出部分结论：', text: `${parts.join('\n')}\n${concl.hint}` }
    else conclusionView = { tone: 'hint', head: '还不能下结论：', text: concl.hint }
  }

  /* 记录行文本 */
  const recordRows = s.records.map((r) => (
    <div key={r.key} style={{ ...styles.recRow, ...(r.ok ? null : { color: '#B71C1C' }) }}>
      <b style={{ color: r.ok ? C_TEAL : '#B71C1C' }}>{r.liquidName}·{r.blockName}{r.volumeCm3}</b>
      <span> · G {formatN(r.weightN)} · F示 {formatN(r.springN)} → <b style={{ color: C_RED }}>F浮 {formatN(r.buoyN)}</b></span>
      <span> · G桶 {formatN(r.bucketN)} · G总 {formatN(r.bucketFullN)} → <b style={{ color: C_BLUE }}>G排 {formatN(r.displacedWeightN)}</b></span>
      <span> · {r.ok ? '✓ 相等' : `⚠ 偏小 ${formatN(r.diffN)}`}</span>
    </div>
  ))

  const htmlRead = [
    { k: 'G', label: 'G 物重', val: s.stage >= 1 && !(animating && s.anim.kind === 'weighG') ? formatN(st.weightN) : '—', c: C_TEAL },
    { k: 'F', label: 'F示 浸没示数', val: s.stage >= 3 && !(animating && (s.anim.kind === 'weighG' || s.anim.kind === 'weighBucket')) ? formatN(st.springN) : '—', c: C_RED },
    { k: 'Gb', label: 'G桶 空桶', val: s.stage >= 2 && !(animating && (s.anim.kind === 'weighG' || s.anim.kind === 'weighBucket')) ? formatN(st.bucketN) : '—', c: C_TEAL },
    { k: 'Gt', label: 'G总 桶+水', val: shown ? formatN(st.bucketFullN) : '—', c: C_BLUE },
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
          <span style={{ ...styles.benchTitle, ...(compact ? { fontSize: 11.4 } : null) }}>{compact ? '🧪 阿基米德原理' : '🧰 自己动手 · 阿基米德原理'}</span>
          <span style={{ ...styles.benchSub, ...(compact ? { fontSize: 9 } : null) }}>{s.phase === 'build' ? (compact ? '' : '按顺序逐件装配器材') : (compact ? '' : '验证 F浮 = G排')}</span>
        </div>

        {s.phase === 'build' && (
          <>
            <div style={{ ...styles.palGrid, ...(compact ? { gap: 4 } : null), ...(compact ? { gridTemplateColumns: '1fr 1fr 1fr' } : null) }}>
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
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>💧 液体（只改液体）</span>
                <b style={{ ...styles.ctlVal, color: C_BLUE, ...(compact ? { fontSize: 9.4 } : null) }}>ρ液 = {st.rhoLiquid / 1000} g/cm³</b>
              </div>
              <div style={styles.btnRow}>
                {LIQUIDS.map((l) => {
                  const on = s.liquidId === l.id
                  return (
                    <button
                      key={l.id}
                      type="button"
                      data-act="liquid"
                      data-val={l.id}
                      className={`res-sample${on ? ' is-on' : ''}`}
                      style={{ ...styles.surfBtn, ...(on ? styles.surfOn : null), ...(compact ? { fontSize: 9.2, padding: '4px 2px' } : null) }}
                      onClick={() => changeCond({ liquidId: l.id }, `${l.name}（ρ = ${l.rho / 1000} g/cm³）`)}
                      title={`把溢水杯里的液体换成${l.name}（ρ = ${l.rho} kg/m³）`}
                    >
                      {LIQUID_BTN[l.id]}
                    </button>
                  )
                })}
              </div>
            </div>
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🔩 物块（只改物块）</span>
                <b style={{ ...styles.ctlVal, color: C_ORANGE, ...(compact ? { fontSize: 9.4 } : null) }}>V = {st.volumeCm3} cm³</b>
              </div>
              <div style={styles.btnRow}>
                {BLOCKS.map((b) => {
                  const on = s.blockId === b.id
                  return (
                    <button
                      key={b.id}
                      type="button"
                      data-act="block"
                      data-val={b.id}
                      className={`res-sample${on ? ' is-on' : ''}`}
                      style={{ ...styles.surfBtn, ...(on ? styles.surfOn : null), ...(compact ? { fontSize: 8.8, padding: '4px 1px' } : null) }}
                      onClick={() => changeCond({ blockId: b.id }, `${b.short}（G = ${formatN(blockWeightN(b.id))}）`)}
                      title={`${b.short}：V = ${b.volumeCm3} cm³，ρ = ${b.rho} kg/m³`}
                    >
                      {BLOCK_BTN[b.id]}
                    </button>
                  )
                })}
              </div>
            </div>
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🥛 溢水杯里的水（只改水位）</span>
                <b style={{ ...styles.ctlVal, color: s.full ? C_TEAL : C_RED, ...(compact ? { fontSize: 9.4 } : null) }}>{s.full ? '与溢水口齐平' : '低于溢水口'}</b>
              </div>
              <div style={styles.btnRow}>
                {CUP_BTN.map((c) => {
                  const on = s.full === c.v
                  return (
                    <button
                      key={String(c.v)}
                      type="button"
                      data-act="full"
                      data-val={c.v ? '1' : '0'}
                      className={`res-sample${on ? ' is-on' : ''}`}
                      style={{ ...styles.surfBtn, ...(on ? styles.surfOn : null), ...(compact ? { fontSize: 9.2, padding: '4px 2px' } : null) }}
                      onClick={() => changeCond({ full: c.v }, c.v ? '溢水杯装满到溢水口' : '溢水杯没装满（水面低于溢水口）')}
                      title={c.v ? '装满水：水面与溢水口齐平，排开的水全部溢出' : '没装满：水面低于溢水口，排开的水先补缺额、小桶接不到多少'}
                    >
                      {c.label}
                    </button>
                  )
                })}
              </div>
            </div>
          </>
        )}

        {s.phase === 'run' && (
          <>
            <button
              type="button"
              className="res-primary res-start res-drive"
              data-act="run"
              disabled={animating || s.stage >= 4}
              style={{ ...styles.actBtn, ...(animating || s.stage >= 4 ? styles.actBtnDim : { borderColor: '#1E88E5', background: '#E3F2FD', color: '#0D47A1' }), ...(compact ? { padding: '6px 4px', fontSize: 10.6 } : null) }}
              onClick={startRun}
            >
              {animLabel}
            </button>

            <button
              type="button"
              className="res-primary res-start"
              data-act="record"
              disabled={!canRecord}
              style={{ ...styles.actBtn, ...(canRecord ? null : styles.actBtnDim), ...(compact ? { padding: '6px 4px', fontSize: 10.2 } : null), ...(!canRecord ? null : { borderColor: '#2E7D32', background: '#E8F5E9', color: '#1B5E20' }) }}
              onClick={onRecord}
            >
              {recLabel}
            </button>

            <div className="res-readrow" style={styles.readRow}>
              {htmlRead.map((c) => (
                <div key={c.k} data-read={c.k} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8 } : null) }}>
                  <span>{c.label}</span>
                  <b style={{ color: c.val === '—' ? '#B0BEC5' : c.c, fontSize: compact ? 9.2 : 10.4, fontFamily: MONO }}>{c.val}</b>
                </div>
              ))}
            </div>

            {s.records.length > 0 && (
              <div style={styles.records} data-role="records">
                <div style={styles.recTitle}>
                  📋 记录表（{s.records.length} 组 · 有效 {concl.okCount}）· 液体·物块 / G·F示→F浮 / G桶·G总→G排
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
/* 状态推进：动画结束落位，并把这一步的读数写进提示                    */
/* ================================================================== */
function finishAnim(S, kind) {
  S.anim = null
  const st = archState({ blockId: S.blockId, liquidId: S.liquidId, full: S.full })
  if (kind === 'weighG') {
    S.stage = 1
    S.msg = `已测出物块重力 G = ${formatN(st.weightN)}（物块挂在测力计下、静止在空气中）。下一步 ②：物块放回台面，测空小桶重 G桶。`
  } else if (kind === 'weighBucket') {
    S.stage = 2
    S.msg = `已测出空小桶重 G桶 = ${formatN(st.bucketN)}。下一步 ③：小桶放回溢水口下方，物块挂上测力计慢慢浸没，溢出的水流入小桶。`
  } else if (kind === 'immerse') {
    S.stage = 3
    const note = S.full
      ? `小桶收集到 ${formatCm3(st.collectedCm3)} 排开的水。`
      : st.collectedCm3 > 0
        ? `⚠ 溢水杯没装满，小桶只收集到 ${formatCm3(st.collectedCm3)}（少了一部分）。`
        : '⚠ 溢水杯没装满，水只升到溢水口下方，小桶一滴也没接到。'
    S.msg = `物块浸没后测力计示数 F示 = ${formatN(st.springN)} → 称重法 F浮 = G − F示 = ${formatN(st.buoyN)}；${note}下一步 ④：测桶和水总重 G总。`
  } else if (kind === 'weighTotal') {
    S.stage = 4
    S.msg = st.ok
      ? `已测出 G总 = ${formatN(st.bucketFullN)} → G排 = G总 − G桶 = ${formatN(st.displacedWeightN)}。F浮 ${formatN(st.buoyN)} = G排 ✓。点「✓ 记录」存下这一组。`
      : `已测出 G总 = ${formatN(st.bucketFullN)} → G排 = G总 − G桶 = ${formatN(st.displacedWeightN)}。⚠ G排 比 F浮 ${formatN(st.buoyN)} 小 ${formatN(st.diffN)}：溢水杯没装满，排开的水没有全部流进小桶。点「⚠ 记录」也可存下（不计入结论）。`
  }
  tickSound()
}

/* ================================================================== */
/* 视图：由 (stage / 条件 / 动画进度 p) 推出画布上的摆放与示数          */
/* ================================================================== */
function viewOf(s) {
  const st = archState({ blockId: s.blockId, liquidId: s.liquidId, full: s.full })
  const { h } = blockDimsPx(s.blockId)
  const benchTop = ARCH_BENCH_Y - h
  const hookTop = ARCH_HOOK_Y + 9
  const bucketHookRim = ARCH_HOOK_Y + ARCH_BUCKET.handleH
  const cupFull = s.full || st.collectedCm3 > 0 ? 'full' : 'low'
  const base = { liquidId: s.liquidId, blockId: s.blockId, full: s.full, cupLevel: cupFull, parts: ALL, showLabels: false }
  const a = s.anim
  if (!a) {
    if (s.stage === 0) return { ...base, blockAt: 'bench', bucketAt: 'bench', bucketWaterCm3: 0, readN: null, showRead: false, pourK: 0 }
    if (s.stage === 1) return { ...base, blockAt: 'hook', bucketAt: 'bench', bucketWaterCm3: 0, readN: st.weightN, showRead: true, pourK: 0 }
    if (s.stage === 2) return { ...base, blockAt: 'bench', bucketAt: 'hook', bucketWaterCm3: 0, readN: st.bucketN, showRead: true, pourK: 0 }
    if (s.stage === 3) {
      return { ...base, blockAt: 'water', immersion: 1, bucketAt: 'bench', bucketWaterCm3: st.collectedCm3, readN: st.springN, showRead: true, pourK: st.collectedCm3 > 0 ? 1 : 0 }
    }
    return { ...base, blockAt: 'bench', bucketAt: 'hook', bucketWaterCm3: st.collectedCm3, readN: st.bucketFullN, showRead: true, pourK: 0 }
  }
  const p = clamp01(a.p)
  if (a.kind === 'weighG') {
    const e = easeInOut(clamp01(p / 0.8))
    const read = st.weightN * easeInOut(clamp01((p - 0.42) / 0.5))
    return {
      ...base, blockAt: 'hook',
      blockFree: { cx: lerp(ARCH_BLOCK_HOME_X, ARCH_DYN.x, e), topY: lerp(benchTop, hookTop, e), hang: p > 0.55 },
      bucketAt: 'bench', bucketWaterCm3: 0, readN: read, showRead: p > 0.42, pourK: 0,
    }
  }
  if (a.kind === 'weighBucket') {
    const e = easeInOut(clamp01(p / 0.8))
    const read = st.bucketN * easeInOut(clamp01((p - 0.42) / 0.5))
    return {
      ...base, blockAt: 'bench',
      bucketFree: { cx: lerp(ARCH_BUCKET.homeX, ARCH_DYN.x, e), rimY: lerp(ARCH_BUCKET.rimY, bucketHookRim, e) },
      bucketWaterCm3: 0, readN: read, showRead: p > 0.42, pourK: 0,
    }
  }
  if (a.kind === 'immerse') {
    // 0–0.20 小桶回台面；0.12–0.34 物块从台面提到挂钩；0.34–0.44 下放到刚接触液面；0.44–0.72 浸没；0.44–0.96 溢水流入小桶
    const eB = easeInOut(clamp01(p / 0.20))
    const bk = eB < 1 ? { cx: lerp(ARCH_DYN.x, ARCH_BUCKET.homeX, eB), rimY: lerp(bucketHookRim, ARCH_BUCKET.rimY, eB) } : null
    const eUp = easeInOut(clamp01((p - 0.12) / 0.22))
    const eDown = easeInOut(clamp01((p - 0.34) / 0.10))
    const im = easeInOut(clamp01((p - 0.44) / 0.28))
    const contactTop = ARCH_CUP.waterY - h // 下表面刚碰到液面
    if (p < 0.44) {
      const cx = p < 0.34 ? lerp(ARCH_BLOCK_HOME_X, ARCH_DYN.x, eUp) : ARCH_DYN.x
      const topY = p < 0.34 ? lerp(benchTop, hookTop, eUp) : lerp(hookTop, contactTop, eDown)
      return {
        ...base, blockAt: 'hook', blockFree: { cx, topY, hang: p > 0.2 },
        bucketAt: 'bench', bucketFree: bk, bucketWaterCm3: 0,
        readN: st.weightN, showRead: p > 0.2, pourK: 0,
      }
    }
    const bWater = st.collectedCm3 * clamp01((p - 0.44) / 0.52)
    return {
      ...base, blockAt: 'water', immersion: im,
      bucketAt: 'bench', bucketFree: bk, bucketWaterCm3: bWater,
      readN: st.weightN - st.buoyN * im, showRead: true, pourK: st.collectedCm3 > 0 ? 1 : 0,
    }
  }
  // weighTotal：0–0.24 物块提出水面到挂钩；0.16–0.48 放回台面；0.34–0.78 小桶提到挂钩；0.55–0.95 指针 0.30 → G总
  const eUp = easeInOut(clamp01(p / 0.24))
  const eOut = easeInOut(clamp01((p - 0.16) / 0.32))
  const eLift = easeInOut(clamp01((p - 0.34) / 0.44))
  const read = lerp(st.bucketN, st.bucketFullN, easeInOut(clamp01((p - 0.55) / 0.40)))
  let blockFree = null
  if (p < 0.48) {
    const cx = p < 0.24 ? ARCH_DYN.x : lerp(ARCH_DYN.x, ARCH_BLOCK_HOME_X, eOut)
    const topY = p < 0.24 ? lerp(ARCH_CUP.waterY, hookTop, eUp) : lerp(hookTop, benchTop, eOut)
    blockFree = { cx, topY, hang: p < 0.26 }
  }
  const bk = eLift < 1 ? { cx: lerp(ARCH_BUCKET.homeX, ARCH_DYN.x, eLift), rimY: lerp(ARCH_BUCKET.rimY, bucketHookRim, eLift) } : null
  return {
    ...base, blockAt: 'bench', blockFree,
    bucketAt: 'hook', bucketFree: bk, bucketWaterCm3: st.collectedCm3,
    readN: read, showRead: p > 0.3, pourK: 0,
  }
}

/* ================================================================== */
/* 画布绘制（设计坐标 720×480，原点居中）                              */
/* ================================================================== */
function drawScene(ctx, S, clock, compact) {
  if (S.phase === 'build') {
    drawArchScene(ctx, {
      liquidId: S.liquidId, blockId: S.blockId, full: S.full, cupLevel: 'full',
      parts: S.installed, blockAt: 'bench', bucketAt: 'bench', bucketWaterCm3: 0, t: clock, showLabels: false,
    })
    const next = ORDER.find((k) => !S.installed[k])
    const n = ORDER.filter((k) => S.installed[k]).length
    drawBuildBanner(ctx, `🧰 装配器材（${n}/${ORDER.length}）`, next ? `下一件：${INFO[next].name} — ${INFO[next].tip}` : '', compact)
    if (next) drawNextGhost(ctx, GHOSTS[next], clock, ORDER.indexOf(next))
    return
  }
  const vw = viewOf(S)
  drawArchScene(ctx, { ...vw, t: clock })
  const st = archState({ blockId: S.blockId, liquidId: S.liquidId, full: S.full })
  const animating = !!S.anim
  const rN = vw.readN
  const show1 = rN != null && S.stage >= 1
  const show2 = S.stage >= 3 && !(animating && (S.anim.kind === 'weighG' || S.anim.kind === 'weighBucket'))
  const show3 = S.stage >= 4 && !animating
  const sub1 = S.stage === 1 ? 'G：物块重力' : S.stage === 2 ? 'G桶：空桶重力' : S.stage === 3 ? 'F示：浸没时的示数' : S.stage >= 4 ? 'G总：桶 + 水' : '正在读数…'
  drawReadCards(ctx, [
    { label: '测力计示数', value: show1 ? formatN(rN) : '—', active: show1, color: C_TEAL, sub: sub1, lit: show1 },
    { label: '浮力 F浮 = G − F示', value: show2 ? formatN(st.buoyN) : '—', active: show2, color: C_RED, sub: show2 ? `${formatN(st.weightN)} − ${formatN(st.springN)}` : '称重法：先测 G、再读 F示', lit: show2 },
    { label: '排开的水 G排 = G总 − G桶', value: show3 ? formatN(st.displacedWeightN) : '—', active: show3, color: C_BLUE, sub: show3 ? (st.ok ? `桶中水 ${formatCm3(st.collectedCm3)}：${formatN(st.bucketFullN)} − ${formatN(st.bucketN)}` : `⚠ 只收集到 ${formatCm3(st.collectedCm3)}（未装满）`) : '溢水溢出、小桶接住', lit: show3 },
    { label: '比较 F浮 与 G排', value: show3 ? (st.ok ? '相等 ✓' : 'G排偏小 ⚠') : '—', active: show3, color: show3 && st.ok ? C_GREEN : C_ORANGE, sub: show3 ? `${formatN(st.buoyN)} ${st.ok ? '=' : '≠'} ${formatN(st.displacedWeightN)}` : 'F浮 = G排 ？', lit: show3 },
  ], compact)
}

/* ================================================================== */
/* 样式（与 NbBernoulliLab / NbPascalLab 同一套实验台外观）              */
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
  actBtn: {
    width: '100%', borderWidth: 1.5, borderStyle: 'solid', borderColor: '#FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8,
    padding: '8px 4px', fontSize: 11.6, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', lineHeight: 1.3,
  },
  surfBtn: {
    flex: 1, border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 8, padding: '6px 4px', fontSize: 11,
    fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  },
  surfOn: { border: '1.5px solid #00897B', background: '#E0F2F1', color: '#00695C', fontWeight: 800 },
  actBtnDim: { opacity: 0.55, cursor: 'default' },
  readRow: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 },
  readCard: { display: 'flex', flexDirection: 'column', gap: 2, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '4px 5px', fontSize: 8.4, color: '#78909C', minWidth: 0 },
  records: { display: 'flex', flexDirection: 'column', gap: 3, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '5px 7px', fontSize: 9, color: '#455A64', lineHeight: 1.5, fontFamily: MONO },
  recTitle: { fontWeight: 800, color: '#37474F', fontSize: 9.4, fontFamily: 'inherit' },
  recRow: { borderTop: '1px dashed #E0E7EE', paddingTop: 3 },
  tipBox: { fontSize: 9.2, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8, padding: '5px 8px', lineHeight: 1.55 },
  conclusion: { borderRadius: 8, padding: '6px 8px', fontSize: 10.2, lineHeight: 1.6, whiteSpace: 'pre-wrap' },
  concOk: { background: '#F1F8E9', border: '1px solid #A5D6A7', color: '#33691E' },
  concPart: { background: '#FFF8E1', border: '1px solid #FFE082', color: '#6A4A12' },
  concHint: { background: '#F8FAFC', border: '1px solid #DDE5ED', color: '#546E7A' },
  resetBtn: { width: '100%', border: '1px solid #CFD8DC', background: '#fff', color: '#546E7A', borderRadius: 8, padding: '6px 6px', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0 },
}