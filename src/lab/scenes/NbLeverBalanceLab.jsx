/**
 * NbLeverBalanceLab.jsx — 探究杠杆平衡条件 Tab2「自己动手」写实实验台（对标 NB 同款器材）
 *
 * 单台六段式（与 NbFloatSinkLab 同一套实验台外观）：
 *   装 4 件器材（铁架台 → 杠杆尺 → 钩码 ×6 → 弹簧测力计）
 *   → 调条件（手托住杠杆保持水平）：左侧钩码个数/格数；右侧可换「钩码」或「弹簧测力计 + 斜拉角 α」
 *   → 松手观察：不平衡则绕支点倾斜（左端下沉/右端下沉），平衡则保持水平
 *   → 读数（画布 4 张卡：F₁ / l₁ / F₂ / l₂ 或 l₂′；未松手稳定前显示「—」）
 *   → 记录（只收平衡数据，同条件去重）
 *   → 得出结论（≥3 组平衡数据且条件有变化才 data-done=1）
 * 亮点：弹簧测力计斜拉（0°→60°）时，l₂′ = l₂·cos α 变短、示数变大；算得 F₂ > 5 N 判超量程、拉不住（左端下沉）。
 * 画布走 leverRig.js，口径走 leverModel.js。
 */
import React, { useEffect, useRef, useState } from 'react'
import {
  HOOK_MAX, GRID_MAX, SCALE_MAX_N, ANGLE_MIN, ANGLE_MAX, ANGLE_STEP,
  clampInt, clampAngle, leverState, scaleState, makeRecord, findRecord, trialKey, concludeLever,
  formatN, formatL,
} from './leverModel'
import {
  LB_ORDER, LB_PART_INFO, LB_GHOSTS, C_RED, C_BLUE, C_TEAL, C_ORANGE, C_GREEN, C_PURPLE,
  drawLeverScene, drawReadCards, drawBuildBanner, drawNextGhost,
} from './leverRig'

const MONO = 'Consolas, "Courier New", monospace'

const ORDER = LB_ORDER
const INFO = LB_PART_INFO
const GHOSTS = LB_GHOSTS

const INSTALL_MSG = {
  stand: '铁架台放稳了（铸铁底座 + 银色立杆 + 支点夹环）。接着把杠杆尺装到支点上。',
  beam: '杠杆尺装好了（全长 50 cm，两侧各 5 格、每格 5 cm，两端有平衡螺母）。接着放钩码。',
  hooks: '6 个钩码放到台面左侧（每个 50 g = 0.5 N）。最后放弹簧测力计。',
  scale: '弹簧测力计也放好了（量程 0–5 N，分度 0.2 N）。四件齐了！调好两侧钩码，点「▶ 松手观察」看杠杆是否平衡。',
}

function initState() {
  return {
    phase: 'build',
    installed: { stand: false, beam: false, hooks: false, scale: false },
    mode: 'hook',
    n1: 2, k1: 3, n2: 3, k2: 2, angle: 0,
    held: true, released: false, tilt: 0,
    anim: null, records: [], concluded: false,
    msg: '把 4 件器材按顺序装好：铁架台 → 杠杆尺 → 钩码 → 弹簧测力计。',
    clock: 0,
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

function easeInOut(p) { return p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p) }
function clamp01(v) { return Math.max(0, Math.min(1, v)) }
function lerp(a, b, t) { return a + (b - a) * t }

/* ---------------- 器材小图标（侧栏） ---------------- */
function PartThumb({ kind, small }) {
  const common = { width: '100%', height: small ? 24 : 34, viewBox: '0 0 64 44', preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': true }
  if (kind === 'stand') {
    return (
      <svg {...common}>
        <rect x="30" y="6" width="4" height="28" fill="#8C99A4" />
        <path d="M12 34 L52 34 L56 39 L8 39 Z" fill="#3E4850" />
        <rect x="27" y="14" width="10" height="7" rx="1.5" fill="#546E7A" />
      </svg>
    )
  }
  if (kind === 'beam') {
    return (
      <svg {...common}>
        <rect x="4" y="19" width="56" height="7" rx="1.6" fill="#D5DDE3" stroke="#7C8A95" strokeWidth="1" />
        <path d="M16 19v5M26 19v5M36 19v5M46 19v5" stroke="#2B3A44" strokeWidth="1.1" />
        <circle cx="2.6" cy="22.5" r="2.6" fill="#B88B2B" />
        <circle cx="61.4" cy="22.5" r="2.6" fill="#B88B2B" />
      </svg>
    )
  }
  if (kind === 'hooks') {
    return (
      <svg {...common}>
        <rect x="10" y="16" width="13" height="12" rx="2" fill="#C7D1D8" stroke="#6B7A86" strokeWidth="1" />
        <rect x="26" y="16" width="13" height="12" rx="2" fill="#C7D1D8" stroke="#6B7A86" strokeWidth="1" />
        <rect x="42" y="16" width="13" height="12" rx="2" fill="#C7D1D8" stroke="#6B7A86" strokeWidth="1" />
        <path d="M16.5 14v2M32.5 14v2M48.5 14v2" stroke="#607D8B" strokeWidth="1.4" />
      </svg>
    )
  }
  return (
    <svg {...common}>
      <rect x="25" y="6" width="14" height="30" rx="5" fill="#2E9B57" stroke="#12532E" strokeWidth="1" />
      <rect x="28.5" y="10" width="7" height="22" rx="2" fill="#FBFDFB" />
      <path d="M29 18h6" stroke="#D32F2F" strokeWidth="1.6" />
      <circle cx="32" cy="39" r="2.2" fill="none" stroke="#546E7A" strokeWidth="1.6" />
    </svg>
  )
}

function recRowText(r, i) {
  if (r.mode === 'scale') {
    return `#${i + 1} 斜拉：左 ${r.n1} 个@${r.k1} 格 → F₁ ${r.F1.toFixed(1)} N×${r.l1} cm = ${r.M1.toFixed(1)} ‖ 测力计 ${r.k2} 格 ${r.angleDeg}° → l₂′ ${r.l2Eff.toFixed(1)} cm，F₂ ${r.F2.toFixed(2)} N（${r.M2.toFixed(1)} N·cm）`
  }
  return `#${i + 1} 钩码：左 ${r.n1} 个@${r.k1} 格 → F₁ ${r.F1.toFixed(1)} N×${r.l1} cm = ${r.M1.toFixed(1)} ‖ 右 ${r.n2} 个@${r.k2} 格 → F₂ ${r.F2.toFixed(1)} N×${r.l2} cm = ${r.M2.toFixed(1)} N·cm`
}

function cfgOf(s) {
  return s.mode === 'scale'
    ? { mode: 'scale', n1: s.n1, k1: s.k1, k2: s.k2, angleDeg: s.angle }
    : { mode: 'hook', n1: s.n1, k1: s.k1, n2: s.n2, k2: s.k2 }
}

function releaseLine(s) {
  if (s.mode === 'scale') {
    const st = scaleState({ n1: s.n1, k1: s.k1, k2: s.k2, angleDeg: s.angle })
    if (st.inRange) {
      return `水平平衡 ✓ 测力计示数 F₂ = ${st.F2.toFixed(2)} N：力臂 l₂′ = ${st.l2.toFixed(0)} cm × cos${st.angleDeg}° = ${st.l2Eff.toFixed(1)} cm，F₂×l₂′ = ${(st.F2 * st.l2Eff).toFixed(1)} N·cm = F₁×l₁。`
    }
    return `左端下沉：α = ${st.angleDeg}° 时力臂只剩 ${st.l2Eff.toFixed(1)} cm，需要 ${st.F2.toFixed(1)} N 才能拉住，超过弹簧测力计量程 5 N（最多只能拉 5 N）→ 拉不住。换小一点的钩码数/格数，或减小倾角再试。`
  }
  const st = leverState({ n1: s.n1, k1: s.k1, n2: s.n2, k2: s.k2 })
  if (st.balanced) {
    return `水平平衡 ✓ F₁×l₁ = ${st.F1.toFixed(1)} N × ${st.l1} cm = ${st.M1.toFixed(1)} N·cm，F₂×l₂ = ${st.F2.toFixed(1)} N × ${st.l2} cm = ${st.M2.toFixed(1)} N·cm，两边相等。点「✓ 记录这组平衡数据」。`
  }
  if (st.side === 'left') {
    return `左端下沉：F₁×l₁ = ${st.F1.toFixed(1)}×${st.l1} = ${st.M1.toFixed(1)} N·cm > F₂×l₂ = ${st.F2.toFixed(1)}×${st.l2} = ${st.M2.toFixed(1)} N·cm。改钩码个数或悬挂位置，让两边乘积相等。`
  }
  if (st.side === 'right') {
    return `右端下沉：F₁×l₁ = ${st.F1.toFixed(1)}×${st.l1} = ${st.M1.toFixed(1)} N·cm < F₂×l₂ = ${st.F2.toFixed(1)}×${st.l2} = ${st.M2.toFixed(1)} N·cm。改钩码个数或悬挂位置，让两边乘积相等。`
  }
  return '杠杆水平静止（两边都还没挂钩码或一侧没挂）：挂上钩码再看。'
}

export default function NbLeverBalanceLab() {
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
      const a = S.anim
      if (a) {
        a.p = Math.min(1, (clock - a.t0) / a.dur)
        if (a.p >= 1) finishAnim(S, a.kind)
        else S.tilt = lerp(a.from, a.to, easeInOut(clamp01(a.p)))
      }
      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const sc = R.k * (R.dpr || 1)
      ctx.setTransform(sc, 0, 0, sc, canvas.width / 2, canvas.height / 2)
      drawScene(ctx, S, clock, compactRef.current)
      ctx.restore()

      const key = `${S.phase}|${Object.values(S.installed).filter(Boolean).length}|${S.mode}|${S.n1}|${S.k1}|${S.n2}|${S.k2}|${S.angle}|${S.held ? 1 : 0}|${S.released ? 1 : 0}|${S.records.length}|${S.concluded ? 1 : 0}|${S.anim ? S.anim.kind : 'S'}|${S.msg}`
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
    if (left.length === 0) s.phase = 'run'
    bump()
  }
  function installNext() {
    const n = ORDER.find((x) => !S_.current.installed[x])
    if (n) installPart(n)
  }

  function changeCond(patch) {
    const s = S_.current
    if (s.phase !== 'run') return
    const next = { ...patch }
    if (next.n1 !== undefined) next.n1 = clampInt(next.n1, 0, HOOK_MAX)
    if (next.n2 !== undefined) next.n2 = clampInt(next.n2, 0, HOOK_MAX)
    if (next.k1 !== undefined) next.k1 = clampInt(next.k1, 1, GRID_MAX)
    if (next.k2 !== undefined) next.k2 = clampInt(next.k2, 1, GRID_MAX)
    if (next.angle !== undefined) next.angle = clampAngle(Math.round(next.angle / ANGLE_STEP) * ANGLE_STEP)
    let changed = false
    for (const k of Object.keys(next)) if (s[k] !== next[k]) changed = true
    if (!changed) return
    Object.assign(s, next)
    s.held = true
    s.released = false
    s.anim = null
    s.tilt = 0
    s.concluded = false
    s.msg = '条件已改：杠杆被托住保持水平，点「▶ 松手观察」看它是否平衡。'
    tickSound()
    bump()
  }

  function startRun() {
    const s = S_.current
    if (s.phase !== 'run' || s.anim) return
    unlockAudio()
    tickSound()
    const target = s.mode === 'scale'
      ? scaleState({ n1: s.n1, k1: s.k1, k2: s.k2, angleDeg: s.angle }).tiltDeg
      : leverState({ n1: s.n1, k1: s.k1, n2: s.n2, k2: s.k2 }).tiltDeg
    s.held = false
    s.released = true
    s.anim = { t0: s.clock, dur: 0.85, kind: 'release', from: 0, to: target, p: 0 }
    s.msg = '松手… 看杠杆往哪边沉（或保持水平）。'
    bump()
  }

  function onRecord() {
    const s = S_.current
    if (s.phase !== 'run' || s.anim || s.held || !s.released) return
    const cfg = cfgOf(s)
    const key = trialKey(cfg)
    if (findRecord(s.records, key)) return
    const rec = makeRecord(cfg)
    if (!rec || !rec.ok) return
    s.records = [...s.records, rec]
    s.concluded = false
    s.msg = `已记录第 ${s.records.length} 组平衡数据：${rec.text}。改变钩码个数/位置${s.mode === 'scale' ? '或斜拉角度' : ''}，再做几组。`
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
  const isScale = s.mode === 'scale'
  const ls = leverState({ n1: s.n1, k1: s.k1, n2: s.n2, k2: s.k2 })
  const ss = scaleState({ n1: s.n1, k1: s.k1, k2: s.k2, angleDeg: s.angle })
  const animating = !!s.anim
  const released = s.released && !s.held
  const settled = s.phase === 'run' && released && !animating
  const balancedNow = isScale ? (ss.inRange && ss.n1 > 0) : ls.balanced
  const key = trialKey(cfgOf(s))
  const already = !!findRecord(s.records, key)
  const canRecord = settled && balancedNow && !already
  const concl = concludeLever(s.records)
  const showVals = settled

  const installedCount = ORDER.filter((k) => s.installed[k]).length
  const nextPart = ORDER.find((k) => !s.installed[k])

  let statusHeading
  let stepTone = C_BLUE
  if (s.phase === 'build') { statusHeading = `装配器材 ${installedCount}/${ORDER.length}`; stepTone = C_ORANGE }
  else if (animating) { statusHeading = '松手观察中… 杠杆正在转动'; stepTone = C_BLUE }
  else if (s.held) { statusHeading = '调条件中 · 杠杆被托住保持水平'; stepTone = C_BLUE }
  else if (balancedNow) { statusHeading = isScale ? `水平平衡 ✓ 测力计示数 F₂ = ${ss.F2.toFixed(2)} N` : `水平平衡 ✓ F₁l₁ = F₂l₂ = ${ls.M1.toFixed(1)} N·cm`; stepTone = C_GREEN }
  else if (isScale) { statusHeading = `超出量程：需 ${ss.F2.toFixed(1)} N > 5 N，拉不住 → 左端下沉`; stepTone = C_RED }
  else if (ls.side === 'left') { statusHeading = `左端下沉：F₁l₁ ${ls.M1.toFixed(1)} > F₂l₂ ${ls.M2.toFixed(1)} N·cm`; stepTone = C_RED }
  else if (ls.side === 'right') { statusHeading = `右端下沉：F₁l₁ ${ls.M1.toFixed(1)} < F₂l₂ ${ls.M2.toFixed(1)} N·cm`; stepTone = C_RED }
  else { statusHeading = '杠杆水平静止（还没挂钩码）'; stepTone = C_BLUE }

  const runLabel = animating ? '⏳ 正在观察…' : '▶ 松手观察'
  const recLabel = animating
    ? '⏳ 等杠杆稳定后再记录'
    : s.held
      ? '先点「▶ 松手观察」'
      : !balancedNow
        ? '尚未平衡 · 暂不能记录'
        : already
          ? '✓ 这组已记录 · 换条件再试'
          : '✓ 记录这组平衡数据'

  const tipText = '口径（g = 10 N/kg）：每个钩码 50 g → 0.5 N；杠杆尺两侧各 5 格、每格 5 cm；左侧 = 动力 F₁、动力臂 l₁，右侧 = 阻力 F₂、阻力臂 l₂。杠杆水平时钩码拉力竖直向下，力臂 = 支点到悬挂点的水平距离，可直接从刻度读出。弹簧测力计量程 0–5 N、分度 0.2 N：斜拉时拉力方向与竖直方向成 α 角，力臂 l₂′ = l₂·cos α（变短），示数 F₂ = F₁l₁ / l₂′（变大）；算得 F₂ > 5 N 即超出量程、拉不住。结论需 ≥3 组平衡数据，且至少换过一次条件（避免偶然性、结论更有普遍性）。'

  let conclusionView
  if (!s.concluded) {
    conclusionView = {
      tone: 'hint', head: '结论区：',
      text: s.records.length === 0
        ? '先做实验再记录。要得结论：至少记录 3 组平衡数据（例如钩码：2 个@3 格 对 3 个@2 格；1 个@4 格 对 2 个@2 格；1 个@3 格 对 3 个@1 格），条件要有变化；也可以用弹簧测力计斜拉。'
        : `已记录 ${concl.valid} 组平衡数据（条件组合 ${concl.variety} 种）。${concl.done ? '条件齐了，点「✓ 得出结论」。' : concl.hint}`,
    }
  } else if (concl.done) {
    conclusionView = { tone: 'ok', head: '结论：', text: `${concl.okText}\n${concl.lines.join('\n')}` }
  } else {
    conclusionView = { tone: 'part', head: '还不能下结论：', text: `${concl.hint}（已有 ${concl.valid} 组平衡数据、条件组合 ${concl.variety} 种）` }
  }

  const recordRows = s.records.map((r, i) => (
    <div key={r.key} style={styles.recRow}>
      <b style={{ color: r.mode === 'scale' ? C_PURPLE : C_TEAL }}>{recRowText(r, i)}</b>
    </div>
  ))

  const htmlRead = [
    {
      k: 'F1', label: '动力 F₁（左侧钩码）',
      val: showVals && s.n1 > 0 ? formatN(ls.F1, 1) : '—',
      color: C_RED, sub: s.n1 > 0 ? `${s.n1} 个 × 0.5 N` : '左侧没挂钩码',
    },
    {
      k: 'l1', label: '动力臂 l₁（支点→挂点）',
      val: showVals && s.n1 > 0 ? formatL(ls.l1) : '—',
      color: C_ORANGE, sub: `${s.k1} 格 × 5 cm`,
    },
    {
      k: 'F2', label: isScale ? '阻力 F₂（测力计示数）' : '阻力 F₂（右侧钩码）',
      val: showVals
        ? (isScale ? (ss.inRange ? formatN(ss.F2, 2) : `>${SCALE_MAX_N.toFixed(1)} N`) : (s.n2 > 0 ? formatN(ls.F2, 1) : '—'))
        : '—',
      color: C_BLUE,
      sub: isScale ? (showVals && !ss.inRange ? '超出量程 5 N' : `倾角 α = ${s.angle}°`) : (s.n2 > 0 ? `${s.n2} 个 × 0.5 N` : '右侧没挂钩码'),
    },
    {
      k: 'l2', label: isScale ? '阻力臂 l₂′ = l₂·cos α' : '阻力臂 l₂（支点→挂点）',
      val: showVals
        ? (isScale ? formatL(ss.l2Eff) : (s.n2 > 0 ? formatL(ls.l2) : '—'))
        : '—',
      color: C_TEAL,
      sub: isScale ? `原 ${ss.l2.toFixed(0)} cm × cos${s.angle}°` : `${s.k2} 格 × 5 cm`,
    },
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
          <span style={{ ...styles.benchTitle, ...(compact ? { fontSize: 11.4 } : null) }}>{compact ? '⚖️ 杠杆平衡条件' : '🧰 自己动手 · 探究杠杆平衡条件'}</span>
          <span style={{ ...styles.benchSub, ...(compact ? { fontSize: 9 } : null) }}>{s.phase === 'build' ? (compact ? '' : '按顺序逐件装配器材') : (compact ? '' : '钩码 · 测力计斜拉')}</span>
        </div>

        {s.phase === 'build' && (
          <>
            <div style={{ ...styles.palGrid, ...(compact ? { gap: 4, gridTemplateColumns: '1fr 1fr' } : null) }}>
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
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🔬 实验方式（右侧）</span>
                <b style={{ ...styles.ctlVal, color: isScale ? C_PURPLE : C_TEAL, ...(compact ? { fontSize: 9.4 } : null) }}>{isScale ? `α = ${s.angle}° · l₂′ = ${ss.l2Eff.toFixed(1)} cm` : '钩码竖直下拉'}</b>
              </div>
              <div style={styles.btnRow}>
                <button
                  type="button" data-act="mode" data-val="hook" className={`res-sample${!isScale ? ' is-on' : ''}`}
                  style={{ ...styles.surfBtn, ...(!isScale ? styles.surfOn : null), ...(compact ? { fontSize: 9.4, padding: '4px 2px' } : null) }}
                  onClick={() => changeCond({ mode: 'hook' })}
                  title="右侧用钩码竖直向下拉：F₂ = n₂ × 0.5 N，l₂ = k₂ × 5 cm"
                >
                  🪝 钩码实验
                </button>
                <button
                  type="button" data-act="mode" data-val="scale" className={`res-sample${isScale ? ' is-on' : ''}`}
                  style={{ ...styles.surfBtn, ...(isScale ? styles.surfOn : null), ...(compact ? { fontSize: 9.4, padding: '4px 2px' } : null) }}
                  onClick={() => changeCond({ mode: 'scale' })}
                  title="右侧用弹簧测力计斜向下拉（量程 5 N）：看倾角变大时力臂和示数怎么变"
                >
                  📏 测力计斜拉
                </button>
              </div>
            </div>

            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🔴 动力侧 · 左侧</span>
                <b style={{ ...styles.ctlVal, color: C_RED, ...(compact ? { fontSize: 9.4 } : null) }}>F₁ = {formatN(ls.F1, 1)} · l₁ = {ls.n1 > 0 ? formatL(ls.l1) : '—'}</b>
              </div>
              <div style={{ ...styles.btnRow, gap: 4 }}>
                <button type="button" data-act="n1-minus" style={{ ...styles.stepBtn, ...(compact ? { fontSize: 9, padding: '4px 3px' } : null) }} onClick={() => changeCond({ n1: s.n1 - 1 })} title="左侧少挂 1 个钩码">− 少 1 个</button>
                <span style={styles.numChip}>钩码 <b>{s.n1}</b> 个</span>
                <button type="button" data-act="n1-plus" style={{ ...styles.stepBtn, ...(compact ? { fontSize: 9, padding: '4px 3px' } : null) }} onClick={() => changeCond({ n1: s.n1 + 1 })} title="左侧多挂 1 个钩码">＋ 多 1 个</button>
                <button type="button" data-act="k1-minus" style={{ ...styles.stepBtn, ...(compact ? { fontSize: 9, padding: '4px 3px' } : null) }} onClick={() => changeCond({ k1: s.k1 - 1 })} title="左侧钩码向支点移 1 格（力臂 −5 cm）">◀ 向支点</button>
                <span style={styles.numChip}>第 <b>{s.k1}</b> 格</span>
                <button type="button" data-act="k1-plus" style={{ ...styles.stepBtn, ...(compact ? { fontSize: 9, padding: '4px 3px' } : null) }} onClick={() => changeCond({ k1: s.k1 + 1 })} title="左侧钩码远离支点 1 格（力臂 +5 cm）">远离 ▶</button>
              </div>
            </div>

            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🔵 阻力侧 · 右侧</span>
                <b style={{ ...styles.ctlVal, color: C_BLUE, ...(compact ? { fontSize: 9.4 } : null) }}>
                  {isScale ? `F₂ ${ss.inRange ? formatN(ss.F2, 2) : '>5.0 N'} · 第 ${s.k2} 格` : `F₂ = ${formatN(ls.F2, 1)} · l₂ = ${ls.n2 > 0 ? formatL(ls.l2) : '—'}`}
                </b>
              </div>
              {!isScale ? (
                <div style={{ ...styles.btnRow, gap: 4 }}>
                  <button type="button" data-act="n2-minus" style={{ ...styles.stepBtn, ...(compact ? { fontSize: 9, padding: '4px 3px' } : null) }} onClick={() => changeCond({ n2: s.n2 - 1 })} title="右侧少挂 1 个钩码">− 少 1 个</button>
                  <span style={styles.numChip}>钩码 <b>{s.n2}</b> 个</span>
                  <button type="button" data-act="n2-plus" style={{ ...styles.stepBtn, ...(compact ? { fontSize: 9, padding: '4px 3px' } : null) }} onClick={() => changeCond({ n2: s.n2 + 1 })} title="右侧多挂 1 个钩码">＋ 多 1 个</button>
                  <button type="button" data-act="k2-minus" style={{ ...styles.stepBtn, ...(compact ? { fontSize: 9, padding: '4px 3px' } : null) }} onClick={() => changeCond({ k2: s.k2 - 1 })} title="右侧钩码向支点移 1 格（力臂 −5 cm）">◀ 向支点</button>
                  <span style={styles.numChip}>第 <b>{s.k2}</b> 格</span>
                  <button type="button" data-act="k2-plus" style={{ ...styles.stepBtn, ...(compact ? { fontSize: 9, padding: '4px 3px' } : null) }} onClick={() => changeCond({ k2: s.k2 + 1 })} title="右侧钩码远离支点 1 格（力臂 +5 cm）">远离 ▶</button>
                </div>
              ) : (
                <>
                  <div style={{ ...styles.btnRow, gap: 4 }}>
                    <button type="button" data-act="k2-minus" style={{ ...styles.stepBtn, ...(compact ? { fontSize: 9, padding: '4px 3px' } : null) }} onClick={() => changeCond({ k2: s.k2 - 1 })} title="测力计挂点向支点移 1 格">◀ 向支点</button>
                    <span style={styles.numChip}>挂点第 <b>{s.k2}</b> 格（l₂ = {ss.l2} cm）</span>
                    <button type="button" data-act="k2-plus" style={{ ...styles.stepBtn, ...(compact ? { fontSize: 9, padding: '4px 3px' } : null) }} onClick={() => changeCond({ k2: s.k2 + 1 })} title="测力计挂点远离支点 1 格">远离 ▶</button>
                  </div>
                  <div style={{ ...styles.btnRow, marginTop: 4, gap: 4 }}>
                    <span style={{ ...styles.numChip, border: 'none', background: 'transparent', paddingLeft: 0 }}>倾角 α</span>
                    <input
                      type="range"
                      data-role="angle"
                      aria-label="测力计拉力方向与竖直方向的夹角"
                      min={ANGLE_MIN}
                      max={ANGLE_MAX}
                      step={ANGLE_STEP}
                      value={s.angle}
                      onChange={(e) => changeCond({ angle: parseInt(e.target.value, 10) })}
                      style={{ flex: 1, minWidth: 40, accentColor: C_PURPLE }}
                    />
                    <b style={{ fontSize: 10.2, color: C_PURPLE, fontFamily: MONO, whiteSpace: 'nowrap' }}>{s.angle}°</b>
                  </div>
                </>
              )}
            </div>
          </>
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
              {runLabel}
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
                  <b style={{ color: c.val === '—' ? '#B0BEC5' : c.color, fontSize: compact ? 9.2 : 10.4, fontFamily: MONO }}>{c.val}</b>
                  <em style={{ fontStyle: 'normal', fontSize: compact ? 7.4 : 8, color: '#90A4AE' }}>{c.sub}</em>
                </div>
              ))}
            </div>

            {s.records.length > 0 && (
              <div style={styles.records} data-role="records">
                <div style={styles.recTitle}>
                  📋 记录表（{s.records.length} 组 · 有效 {concl.valid} · 条件组合 {concl.variety} 种）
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
/* 状态推进                                                            */
/* ================================================================== */
function finishAnim(S, kind) {
  S.anim = null
  if (kind === 'release') {
    const target = S.mode === 'scale'
      ? scaleState({ n1: S.n1, k1: S.k1, k2: S.k2, angleDeg: S.angle }).tiltDeg
      : leverState({ n1: S.n1, k1: S.k1, n2: S.n2, k2: S.k2 }).tiltDeg
    S.tilt = target
    S.msg = releaseLine(S)
  }
  tickSound()
}

/* ================================================================== */
/* 画布绘制（设计坐标 720×480，原点居中）                              */
/* ================================================================== */
function drawScene(ctx, S, clock, compact) {
  if (S.phase === 'build') {
    const ins = S.installed
    drawLeverScene(ctx, {
      stand: !!ins.stand, beam: !!ins.beam, hooksRest: !!ins.hooks, scaleRest: !!ins.scale,
      n1: 0, n2: 0, mode: 'hook', arrows: false, arms: false, tilt: 0,
    })
    const next = ORDER.find((k) => !ins[k])
    const n = ORDER.filter((k) => ins[k]).length
    if (next) drawNextGhost(ctx, GHOSTS[next], clock, ORDER.indexOf(next))
    drawBuildBanner(ctx, `🧰 装配器材（${n}/${ORDER.length}）`, next ? `下一件：${INFO[next].name} — ${INFO[next].tip}` : '', compact)
    return
  }

  const isScale = S.mode === 'scale'
  const ls = leverState({ n1: S.n1, k1: S.k1, n2: S.n2, k2: S.k2 })
  const ss = scaleState({ n1: S.n1, k1: S.k1, k2: S.k2, angleDeg: S.angle })
  const animating = !!S.anim
  const released = S.released && !S.held
  const settled = released && !animating
  const balancedNow = isScale ? (ss.inRange && ss.n1 > 0) : ls.balanced

  let badge = ''
  let badgeColor = C_BLUE
  if (S.held || animating) { badge = '✋ 托住杠杆 · 保持水平'; badgeColor = C_BLUE }
  else if (balancedNow) { badge = '水平平衡 ✓'; badgeColor = C_GREEN }
  else if (isScale) { badge = '超出量程 · 左端下沉'; badgeColor = C_RED }
  else if (ls.side === 'left') { badge = '左端下沉 ↓'; badgeColor = C_RED }
  else if (ls.side === 'right') { badge = '右端下沉 ↓'; badgeColor = C_RED }

  const arms = settled && balancedNow
    ? (isScale ? { l1: true, prime: true } : { l1: true, l2: true })
    : false

  drawLeverScene(ctx, {
    n1: S.n1, k1: S.k1, n2: isScale ? 0 : S.n2, k2: S.k2,
    mode: S.mode, angle: S.angle, tilt: S.tilt,
    arrows: settled, arms, badge, badgeColor,
  })

  drawReadCards(ctx, [
    {
      label: '动力 F₁（左侧钩码）',
      value: settled && S.n1 > 0 ? formatN(ls.F1, 1) : '—',
      active: settled && S.n1 > 0, color: C_RED,
      sub: S.n1 > 0 ? `${S.n1} 个 × 0.5 N` : '左侧没挂钩码', wait: true,
    },
    {
      label: '动力臂 l₁（支点→挂点）',
      value: settled && S.n1 > 0 ? formatL(ls.l1) : '—',
      active: settled && S.n1 > 0, color: C_ORANGE,
      sub: `${S.k1} 格 × 5 cm`, wait: true,
    },
    {
      label: isScale ? '阻力 F₂（测力计示数）' : '阻力 F₂（右侧钩码）',
      value: settled
        ? (isScale ? (ss.inRange ? formatN(ss.F2, 2) : `>${SCALE_MAX_N.toFixed(1)} N`) : (S.n2 > 0 ? formatN(ls.F2, 1) : '—'))
        : '—',
      active: settled,
      color: isScale && !ss.inRange ? C_RED : C_BLUE,
      sub: isScale ? (settled && !ss.inRange ? '超出量程 5 N' : `倾角 α = ${S.angle}°`) : `${S.n2} 个 × 0.5 N`,
      wait: true,
    },
    {
      label: isScale ? '阻力臂 l₂′ = l₂·cos α' : '阻力臂 l₂（支点→挂点）',
      value: settled ? (isScale ? formatL(ss.l2Eff) : (S.n2 > 0 ? formatL(ls.l2) : '—')) : '—',
      active: settled,
      color: C_TEAL,
      sub: isScale ? `原 ${ss.l2.toFixed(0)} cm × cos${S.angle}°` : `${S.k2} 格 × 5 cm`,
      wait: true,
    },
  ], compact)
}

/* ================================================================== */
/* 样式（与 NbFloatSinkLab 同一套实验台外观）                           */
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
  ctlLabel: { fontSize: 10.2, fontWeight: 800, color: '#37474F', whiteSpace: 'nowrap' },
  ctlVal: { fontSize: 10.2, fontWeight: 800, whiteSpace: 'nowrap', fontFamily: MONO },
  btnRow: { display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap', rowGap: 4 },
  numChip: { fontSize: 9.6, color: '#455A64', fontWeight: 700, whiteSpace: 'nowrap', background: '#fff', border: '1px solid #E3EAF2', borderRadius: 6, padding: '3px 5px', fontFamily: MONO },
  actBtn: {
    width: '100%', borderWidth: 1.5, borderStyle: 'solid', borderColor: '#FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8,
    padding: '7px 4px', fontSize: 11.4, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', lineHeight: 1.3, flexShrink: 0,
  },
  surfBtn: {
    flex: 1, border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 8, padding: '6px 4px', fontSize: 11,
    fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  },
  surfOn: { border: '1.5px solid #00897B', background: '#E0F2F1', color: '#00695C', fontWeight: 800 },
  stepBtn: { border: '1px solid #CFD8DC', background: '#fff', color: '#1565C0', borderRadius: 6, padding: '4px 5px', fontSize: 9.8, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap' },
  actBtnDim: { opacity: 0.55, cursor: 'default' },
  readRow: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 },
  readCard: { display: 'flex', flexDirection: 'column', gap: 1, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '4px 5px', fontSize: 8.2, color: '#78909C', minWidth: 0 },
  records: { display: 'flex', flexDirection: 'column', gap: 3, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '5px 7px', fontSize: 8.6, color: '#455A64', lineHeight: 1.5, fontFamily: MONO },
  recTitle: { fontWeight: 800, color: '#37474F', fontSize: 9.4, fontFamily: 'inherit' },
  recRow: { borderTop: '1px dashed #E0E7EE', paddingTop: 3, wordBreak: 'break-all' },
  tipBox: { fontSize: 9.2, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8, padding: '5px 8px', lineHeight: 1.55 },
  conclusion: { borderRadius: 8, padding: '6px 8px', fontSize: 10.2, lineHeight: 1.6, whiteSpace: 'pre-wrap' },
  concOk: { background: '#F1F8E9', border: '1px solid #A5D6A7', color: '#33691E' },
  concPart: { background: '#FFF8E1', border: '1px solid #FFE082', color: '#6A4A12' },
  concHint: { background: '#F8FAFC', border: '1px solid #DDE5ED', color: '#546E7A' },
  resetBtn: { width: '100%', border: '1px solid #CFD8DC', background: '#fff', color: '#546E7A', borderRadius: 8, padding: '6px 6px', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0 },
}

