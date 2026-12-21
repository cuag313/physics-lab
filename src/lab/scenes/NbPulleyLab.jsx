/**
 * NbPulleyLab.jsx — 测量滑轮组机械效率 Tab2「自己动手」写实实验台（对标 NB 同款器材）
 *
 * 单台六段式（与 NbLeverBalanceLab 同一套实验台外观）：
 *   装 6 件器材（铁架台 → 定滑轮 → 动滑轮 → 钩码 ×6 → 弹簧测力计 → 刻度尺）
 *   → 调条件：绕法 n = 3（固定端系动滑轮挂钩、自由端向上拉）/ n = 2（固定端系定滑轮框架、自由端向下拉）；
 *             钩码个数 1–6（G = 0.5–3.0 N）；动滑轮重 G动 = 0.5 / 1.0 / 1.5 N
 *   → ▶ 竖直匀速拉动：钩码上升 h = 5 cm（刻度尺 0→5），绳端移动 s = n·h，在匀速运动中读 F
 *   → 读数（画布 4 张卡：G / F / h（含 s）/ W有·W总·η；未拉完显示「—」）
 *   → 记录（拉完才可记录；同条件 n|钩码数|G动 去重）
 *   → 得出结论（≥3 组有效数据，且既有「同滑轮组改物重」又有「同物重改动滑轮重」的对比才 data-done=1）
 * 画布走 pulleyRig.js，口径走 pulleyModel.js（s = n·h，n = 与动滑轮相连的绳子段数；F = (G+G动)/n × 1.2）。
 */
import React, { useEffect, useRef, useState } from 'react'
import {
  HOOK_MIN, HOOK_MAX, GM_LIST, LIFT_H_CM,
  clampInt, clampN, clampGm, pulleyState, makeRecord, findRecord, trialKey, concludePulley,
  fmtN, fmtCm, fmtJ, fmtPct,
} from './pulleyModel'
import {
  PULLEY_GHOST, PULLEY_LIFT_PX,
  drawPulleyRoom, drawPulleyScene, drawBenchedParts, drawPulleyCards, drawPulleyStatus, drawPulleyFoot,
} from './pulleyRig'
import { drawBuildBanner, drawNextGhost } from './leverRig'

const MONO = 'Consolas, "Courier New", monospace'
const C_RED = '#C62828'
const C_ORANGE = '#E65100'
const C_BLUE = '#1565C0'
const C_GREEN = '#2E7D32'
const C_TEAL = '#00897B'
const C_PURPLE = '#6A1B9A'

const ORDER = ['stand', 'fixed', 'movable', 'hooks', 'scale', 'ruler']
const GHOSTS = PULLEY_GHOST
const INFO = {
  stand: { name: '铁架台', tip: '底座 + 立杆 + 横梁，横梁下挂定滑轮、右端钳口夹刻度尺' },
  fixed: { name: '定滑轮', tip: '挂在横梁夹环下：不省力，只改变拉力的方向' },
  movable: { name: '动滑轮', tip: '装上后与定滑轮上下对齐，由 n 段绳子共同承担' },
  hooks: { name: '钩码 ×6', tip: '每个 50 g = 0.5 N，可挂 1–6 个（G = 0.5–3.0 N）' },
  scale: { name: '弹簧测力计', tip: '条形盒 0–5 N，分度 0.2 N，读数读到 0.1 N' },
  ruler: { name: '刻度尺', tip: '0–30 cm，夹在横梁右端，0 刻度在下，用来量 h 和 s' },
}
const INSTALL_MSG = {
  stand: '铁架台放稳了（底座 + 立杆 + 横梁）。接着把定滑轮挂到横梁的夹环上。',
  fixed: '定滑轮挂好了（不省力，只改变拉力方向）。接着把动滑轮装到它的正下方。',
  movable: '动滑轮装好了。接着把 6 个钩码挂到动滑轮下端的挂钩上。',
  hooks: '6 个钩码挂好了（每个 50 g = 0.5 N）。最后把弹簧测力计接到绳子自由端。',
  scale: '弹簧测力计接好了（量程 0–5 N，分度 0.2 N）。再把 0–30 cm 刻度尺夹到横梁右端。',
  ruler: '刻度尺夹好了（0 刻度在下，30 cm 在上）。六件器材齐了！当前 n = 3，点「▶ 竖直匀速拉动」开始测量。',
}
const ALL_ON = { stand: true, fixed: true, movable: true, hooks: true, scale: true, ruler: true }

function initState() {
  return {
    phase: 'build',
    installed: { stand: false, fixed: false, movable: false, hooks: false, scale: false, ruler: false },
    n: 3, gh: 2, gm: 0.5,
    lift: 0, settled: false, anim: null,
    records: [], concluded: false,
    msg: '把 6 件器材按顺序装好：铁架台 → 定滑轮 → 动滑轮 → 钩码 → 弹簧测力计 → 刻度尺。',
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
  const common = { width: '100%', height: small ? 24 : 32, viewBox: '0 0 64 44', preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': true }
  if (kind === 'stand') {
    return (
      <svg {...common}>
        <rect x="17" y="5" width="3.4" height="29" fill="#8C99A4" />
        <rect x="15" y="9" width="42" height="4.2" rx="1.2" fill="#B0BEC5" stroke="#5E6B76" strokeWidth="0.8" />
        <path d="M6 34 L36 34 L40 39 L2 39 Z" fill="#3E4850" />
      </svg>
    )
  }
  if (kind === 'fixed') {
    return (
      <svg {...common}>
        <path d="M32 2v6" stroke="#546E7A" strokeWidth="2" />
        <circle cx="32" cy="22" r="13" fill="#3B4650" stroke="#232C33" strokeWidth="1" />
        <circle cx="32" cy="22" r="10" fill="#E1E8ED" stroke="#7C8A95" strokeWidth="0.9" />
        <circle cx="32" cy="22" r="3.6" fill="#F9A825" stroke="#6D4C00" strokeWidth="0.9" />
        <path d="M32 35v4" stroke="#546E7A" strokeWidth="2" />
      </svg>
    )
  }
  if (kind === 'movable') {
    return (
      <svg {...common}>
        <path d="M32 2v5M32 33v6" stroke="#546E7A" strokeWidth="2" />
        <circle cx="32" cy="20" r="12" fill="#3B4650" stroke="#232C33" strokeWidth="1" />
        <circle cx="32" cy="20" r="9.2" fill="#E1E8ED" stroke="#7C8A95" strokeWidth="0.9" />
        <circle cx="32" cy="20" r="3.4" fill="#F9A825" stroke="#6D4C00" strokeWidth="0.9" />
        <path d="M32 39v3" stroke="#F57C00" strokeWidth="3" strokeLinecap="round" />
      </svg>
    )
  }
  if (kind === 'hooks') {
    return (
      <svg {...common}>
        <rect x="16" y="12" width="13" height="11" rx="2" fill="#D5DDE3" stroke="#6B7A86" strokeWidth="1" />
        <rect x="26" y="18" width="13" height="11" rx="2" fill="#D5DDE3" stroke="#6B7A86" strokeWidth="1" />
        <rect x="36" y="24" width="13" height="11" rx="2" fill="#D5DDE3" stroke="#6B7A86" strokeWidth="1" />
      </svg>
    )
  }
  if (kind === 'scale') {
    return (
      <svg {...common}>
        <rect x="23" y="7" width="18" height="33" rx="5" fill="#43A047" stroke="#1B5E20" strokeWidth="1" />
        <rect x="27" y="11" width="10" height="25" rx="2" fill="#F8FBF3" />
        <path d="M27 31h4M27 27h3M27 23h3M27 19h3M27 15h3" stroke="#37474F" strokeWidth="1" />
        <path d="M27 28h10" stroke="#D32F2F" strokeWidth="1.8" />
        <circle cx="32" cy="4.6" r="2.4" fill="none" stroke="#546E7A" strokeWidth="1.6" />
        <circle cx="32" cy="42" r="2.4" fill="none" stroke="#546E7A" strokeWidth="1.6" />
      </svg>
    )
  }
  return (
    <svg {...common}>
      <rect x="25" y="4" width="14" height="36" rx="1.6" fill="#F3F5EA" stroke="#8D9A93" strokeWidth="1" />
      <path d="M25 10h4.5M25 15h4.5M25 20h4.5M25 25h4.5M25 30h4.5M25 35h4.5" stroke="#2B3A44" strokeWidth="1" />
      <path d="M25 9h7M25 19h7M25 29h7M25 39h7" stroke="#2B3A44" strokeWidth="1.2" />
    </svg>
  )
}

function cfgOf(s) { return { n: s.n, gh: s.gh, gm: s.gm, hCm: LIFT_H_CM } }

function pullLine(st) {
  return `匀速拉动完成 ✓ F = ${fmtN(st.F)}（运动中读数）· h = ${fmtCm(st.hCm)} · s = ${fmtCm(st.sCm)}（s = ${st.n}h）→ W有 = ${fmtJ(st.WUseful)}，W总 = ${fmtJ(st.WTotal)}，η = ${fmtPct(st.eta)}。点「✓ 记录这组数据」。`
}
function wireLine(n) {
  return n === 3
    ? '绕法 n = 3：固定端系在动滑轮上端挂钩 → 向上绕过定滑轮 → 向下绕过动滑轮 → 自由端向上拉。3 段绳子承担动滑轮和重物，s = 3h。'
    : '绕法 n = 2：固定端系在定滑轮框架下钩 → 向下绕过动滑轮 → 向上绕过定滑轮 → 自由端向下拉。2 段绳子承担动滑轮和重物，s = 2h。'
}
function recRowText(r, i) {
  return `#${i + 1} ${r.n} 段 · ${r.gh} 个钩码 G ${fmtN(r.G)} · G动 ${fmtN(r.gm)} → F ${fmtN(r.F)} · h ${fmtCm(r.hCm)} · s ${fmtCm(r.sCm)} → W有 ${fmtJ(r.WUseful)} / W总 ${fmtJ(r.WTotal)} · η ${fmtPct(r.eta)}`
}

export default function NbPulleyLab() {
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
        else {
          const q = a.kind === 'pull' ? clamp01(a.p) : easeInOut(clamp01(a.p))
          S.lift = lerp(a.from, a.to, q)
        }
      }
      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const sc = R.k * (R.dpr || 1)
      ctx.setTransform(sc, 0, 0, sc, canvas.width / 2, canvas.height / 2)
      drawScene(ctx, S, clock, compactRef.current)
      ctx.restore()

      const key = `${S.phase}|${Object.values(S.installed).filter(Boolean).length}|${S.n}|${S.gh}|${S.gm}|${S.settled ? 1 : 0}|${S.records.length}|${S.concluded ? 1 : 0}|${S.anim ? S.anim.kind : 'S'}|${S.msg}`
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
    if (s.anim) return
    const next = { ...patch }
    if (next.n !== undefined) next.n = clampN(next.n)
    if (next.gh !== undefined) next.gh = clampInt(next.gh, HOOK_MIN, HOOK_MAX)
    if (next.gm !== undefined) next.gm = clampGm(next.gm)
    let changed = false
    for (const k of Object.keys(next)) if (s[k] !== next[k]) changed = true
    if (!changed) return
    const nChanged = next.n !== undefined && next.n !== s.n
    Object.assign(s, next)
    s.lift = 0
    s.settled = false
    s.anim = null
    s.concluded = false
    const st = pulleyState(cfgOf(s))
    s.msg = nChanged
      ? `${wireLine(s.n)} 现行：G = ${fmtN(st.G)}，G动 = ${fmtN(st.gm)}。点「▶ 竖直匀速拉动」。`
      : `条件已改（重物放回刻度尺 0 刻度处）：G = ${fmtN(st.G)}（${s.gh} 个钩码），G动 = ${fmtN(st.gm)}。点「▶ 竖直匀速拉动」看新读数。`
    tickSound()
    bump()
  }

  function startPull() {
    const s = S_.current
    if (s.phase !== 'run' || s.anim || s.settled) return
    unlockAudio()
    tickSound()
    s.anim = { t0: s.clock, dur: 1.8, kind: 'pull', from: s.lift, to: 1, p: 0 }
    s.msg = '竖直匀速拉动中… 看刻度尺：钩码上升到 5 cm 刻度，绳端移动 n 倍距离，同时读 F 示数。'
    bump()
  }
  function startRewind() {
    const s = S_.current
    if (s.phase !== 'run' || s.anim || !s.settled) return
    unlockAudio()
    tickSound()
    s.anim = { t0: s.clock, dur: 0.9, kind: 'rewind', from: s.lift, to: 0, p: 0 }
    s.msg = '正在把重物放回起点…'
    bump()
  }

  function onRecord() {
    const s = S_.current
    if (s.phase !== 'run' || s.anim || !s.settled) return
    const cfg = cfgOf(s)
    const key = trialKey(cfg)
    if (findRecord(s.records, key)) return
    const rec = makeRecord(cfg)
    if (!rec || !rec.ok) return
    s.records = [...s.records, rec]
    s.concluded = false
    s.msg = `已记录第 ${s.records.length} 组数据：${rec.text}，η = ${fmtPct(rec.eta)}。点「↺ 放下重物」后改条件（物重 / 动滑轮重）再做几组。`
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
  const st = pulleyState(cfgOf(s))
  const animating = !!s.anim
  const pulling = animating && s.anim.kind === 'pull'
  const settled = s.phase === 'run' && s.settled && !animating
  const key = trialKey(cfgOf(s))
  const already = !!findRecord(s.records, key)
  const canRecord = settled && !already
  const concl = concludePulley(s.records)
  const showF = settled || pulling
  const showH = settled
  const showEta = settled

  const installedCount = ORDER.filter((k) => s.installed[k]).length
  const nextPart = ORDER.find((k) => !s.installed[k])

  let statusHeading
  let stepTone = C_BLUE
  if (s.phase === 'build') { statusHeading = `装配器材 ${installedCount}/${ORDER.length}`; stepTone = C_ORANGE }
  else if (pulling) { statusHeading = '竖直匀速拉动中… 运动中读 F 示数'; stepTone = C_BLUE }
  else if (animating) { statusHeading = '正在放下重物… 回到起点'; stepTone = C_BLUE }
  else if (settled) { statusHeading = `匀速拉动完成 ✓ F = ${fmtN(st.F)} · η = ${fmtPct(st.eta)}`; stepTone = C_GREEN }
  else { statusHeading = `待拉动 · n = ${s.n}（s = ${s.n}h）· G = ${fmtN(st.G)} · G动 = ${fmtN(st.gm)}`; stepTone = C_BLUE }

  let runLabel = '▶ 竖直匀速拉动'
  if (pulling) runLabel = '⏳ 竖直匀速拉动中…'
  else if (animating) runLabel = '⏳ 正在放下重物…'
  else if (settled) runLabel = '✓ 已拉到标记处（h = 5 cm）'

  const recLabel = animating
    ? '⏳ 等匀速拉完再记录'
    : !settled
      ? '先点「▶ 竖直匀速拉动」'
      : already
        ? '✓ 这组已记录 · 改条件再试'
        : '✓ 记录这组数据'

  const tipText = '口径（g = 10 N/kg）：每个钩码 50 g → 0.5 N；一定一动滑轮组，n = 与动滑轮（框架/挂钩）相连、承担动滑轮和重物的绳子段数：固定端系动滑轮上端挂钩 → n = 3（自由端向上拉）；固定端系定滑轮框架下钩 → n = 2（自由端向下拉）。不计动滑轮重、绳重和摩擦时 F理 = (G + G动)/n；实际要克服绳重与摩擦，本模型取 F = (G + G动)/n × 1.2（读数落在 0.1 N 估读格上）。每次竖直匀速拉动，h = 5 cm（刻度尺 0→5），s = n·h；W有 = Gh，W总 = Fs，η = W有/W总 = Gh/(Fs) = G/(nF) < 100%。结论需 ≥3 组数据，且既有「同一滑轮组改物重」也有「同一物重改动滑轮重」的对比。'

  let conclusionView
  if (!s.concluded) {
    conclusionView = {
      tone: 'hint', head: '结论区：',
      text: s.records.length === 0
        ? '先做实验再记录。要得结论：至少记录 3 组数据——同一滑轮组（同 n、同 G动）换钩码个数测 2 组（比物重）；再保持钩码个数不变，换一个动滑轮测 1 组（比动滑轮重）。每次都要「▶ 竖直匀速拉动」后再记录。'
        : `已记录 ${concl.valid} 组有效数据（已有物重对比 ${concl.hasG ? '✓' : '✗'} · 动滑轮重对比 ${concl.hasGm ? '✓' : '✗'}）。${concl.done ? '条件齐了，点「✓ 得出结论」。' : concl.hint}`,
    }
  } else if (concl.done) {
    conclusionView = { tone: 'ok', head: '结论：', text: `${concl.okText}\n${concl.lines.join('\n')}` }
  } else {
    conclusionView = { tone: 'part', head: '还不能下结论：', text: `${concl.hint}（已有 ${concl.valid} 组有效数据、物重对比 ${concl.hasG ? '✓' : '✗'}、动滑轮重对比 ${concl.hasGm ? '✓' : '✗'}）` }
  }

  const recordRows = s.records.map((r, i) => (
    <div key={r.key} style={styles.recRow}>
      <b style={{ color: r.gm !== 0.5 ? C_PURPLE : C_TEAL }}>{recRowText(r, i)}</b>
    </div>
  ))

  const htmlRead = [
    { k: 'G', label: '物重 G', val: fmtN(st.G), color: C_RED, sub: `${s.gh} 个 × 0.5 N` },
    { k: 'F', label: '拉力 F', val: showF ? fmtN(st.F) : '—', color: C_BLUE, sub: showF ? (pulling ? '匀速拉动中读数' : '测力计示数') : '匀速拉动后读数' },
    { k: 'h', label: 'h（绳端 s）', val: showH ? `${fmtCm(st.hCm, 0)} / ${fmtCm(st.sCm, 0)}` : '—', color: C_ORANGE, sub: showH ? `s = ${st.n}h = ${st.sCm} cm` : `s = ${st.n}·h` },
    { k: 'eta', label: '机械效率 η', val: showEta ? fmtPct(st.eta) : '—', color: C_GREEN, sub: showEta ? `W有 ${fmtJ(st.WUseful)} / W总 ${fmtJ(st.WTotal)}` : 'W有 / W总' },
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
          <span style={{ ...styles.benchTitle, ...(compact ? { fontSize: 11.4 } : null) }}>{compact ? '🏗️ 测滑轮组机械效率' : '🧰 测滑轮组机械效率'}</span>
          <span style={styles.benchSub}>{s.phase === 'build' ? '自己动手 · 装配 6 件' : '绕法 · 钩码 · G动'}</span>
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
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🔁 绕法（承重绳段数 n）</span>
                <b style={{ ...styles.ctlVal, color: s.n === 3 ? C_ORANGE : C_TEAL, ...(compact ? { fontSize: 9.4 } : null) }}>n = {s.n} · s = {s.n}h</b>
              </div>
              <div style={styles.btnRow}>
                <button
                  type="button" data-act="n" data-val="3" className={`res-sample${s.n === 3 ? ' is-on' : ''}`}
                  style={{ ...styles.surfBtn, ...(s.n === 3 ? styles.surfOnO : null), ...(compact ? { fontSize: 9.4, padding: '4px 2px' } : null) }}
                  onClick={() => changeCond({ n: 3 })}
                  title="固定端系动滑轮上端挂钩，自由端向上拉：3 段绳子承担动滑轮和重物，s = 3h"
                >
                  3 段 · 向上拉
                </button>
                <button
                  type="button" data-act="n" data-val="2" className={`res-sample${s.n === 2 ? ' is-on' : ''}`}
                  style={{ ...styles.surfBtn, ...(s.n === 2 ? styles.surfOn : null), ...(compact ? { fontSize: 9.4, padding: '4px 2px' } : null) }}
                  onClick={() => changeCond({ n: 2 })}
                  title="固定端系定滑轮框架下钩，自由端向下拉：2 段绳子承担动滑轮和重物，s = 2h"
                >
                  2 段 · 向下拉
                </button>
              </div>
            </div>

            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>{compact ? '🪨 钩码 G / 动滑轮 G动' : '🪨 钩码（G）& 动滑轮（G动）'}</span>
                <b style={{ ...styles.ctlVal, color: C_BLUE, ...(compact ? { fontSize: 9.2 } : null) }}>{compact ? `${st.G.toFixed(1)}/${st.gm.toFixed(1)} N` : `${fmtN(st.G)} · ${fmtN(st.gm)}`}</b>
              </div>
              <div style={{ ...styles.btnRow, gap: 4 }}>
                <button type="button" data-act="gh-minus" style={{ ...styles.stepBtn, ...(compact ? { fontSize: 9, padding: '4px 3px' } : null) }} onClick={() => changeCond({ gh: s.gh - 1 })} title="少挂 1 个钩码（G −0.5 N）">− 少 1 个</button>
                <span style={styles.numChip}>钩码 <b>{s.gh}</b> 个</span>
                <button type="button" data-act="gh-plus" style={{ ...styles.stepBtn, ...(compact ? { fontSize: 9, padding: '4px 3px' } : null) }} onClick={() => changeCond({ gh: s.gh + 1 })} title="多挂 1 个钩码（G +0.5 N）">＋ 多 1 个</button>
              </div>
              <div style={{ ...styles.btnRow, gap: 4 }}>
                <span style={{ fontSize: 9.4, color: '#607D8B', fontWeight: 700, whiteSpace: 'nowrap' }}>动滑轮</span>
                {GM_LIST.map((g) => {
                  const on = Math.abs(s.gm - g) < 1e-6
                  return (
                    <button
                      key={g}
                      type="button" data-act="gm" data-val={String(g)} className={`res-sample${on ? ' is-on' : ''}`}
                      style={{ ...styles.gmBtn, ...(on ? styles.surfOnP : null), ...(compact ? { fontSize: 9, padding: '3px 2px' } : null) }}
                      onClick={() => changeCond({ gm: g })}
                      title={`换用重 ${g.toFixed(1)} N 的动滑轮`}
                    >
                      {g.toFixed(1)} N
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
              disabled={animating || settled}
              style={{ ...styles.actBtn, ...(animating || settled ? styles.actBtnDim : { borderColor: '#1E88E5', background: '#E3F2FD', color: '#0D47A1' }), ...(compact ? { padding: '6px 4px', fontSize: 10.6 } : null) }}
              onClick={startPull}
            >
              {runLabel}
            </button>

            <button
              type="button"
              className="res-primary res-start"
              data-act="rewind"
              disabled={!settled}
              style={{ ...styles.actBtn, ...(settled ? { borderColor: '#FB8C00', background: '#FFF3E0', color: '#E65100' } : styles.actBtnDim), ...(compact ? { padding: '5px 4px', fontSize: 10 } : null) }}
              onClick={startRewind}
            >
              ↺ 放下重物（回到起点）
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
                  📋 记录表（{s.records.length} 组 · 有效 {concl.valid} · 物重对比 {concl.hasG ? '✓' : '✗'} · 动滑轮重对比 {concl.hasGm ? '✓' : '✗'}）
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
  if (kind === 'pull') {
    S.lift = 1
    S.settled = true
    S.msg = pullLine(pulleyState(cfgOf(S)))
    dingSound()
  } else {
    S.lift = 0
    S.settled = false
    S.msg = '重物已放回起点（刻度尺 0 刻度处）。条件不变可直接再拉一次；改条件后再拉看新读数。'
    tickSound()
  }
}

/* ================================================================== */
/* 画布绘制（设计坐标 720×480，原点居中）                              */
/* ================================================================== */
function drawScene(ctx, S, clock, compact) {
  drawPulleyRoom(ctx)
  const ins = S.installed
  if (S.phase === 'build') {
    drawPulleyScene(ctx, {
      n: S.n, gh: S.gh, gm: S.gm, liftPx: 0, F: 0,
      parts: { stand: !!ins.stand, fixed: !!ins.fixed, movable: !!ins.movable, hooks: !!ins.hooks, scale: !!ins.scale, ruler: !!ins.ruler },
    }, {})
    drawBenchedParts(ctx, ins)
    const next = ORDER.find((k) => !ins[k])
    const n = ORDER.filter((k) => ins[k]).length
    if (next) drawNextGhost(ctx, GHOSTS[next], clock, ORDER.indexOf(next))
    drawBuildBanner(ctx, `🧰 装配器材（${n}/${ORDER.length}）`, next ? `下一件：${INFO[next].name} — ${INFO[next].tip}` : '', compact)
    return
  }

  const st = pulleyState(cfgOf(S))
  const animating = !!S.anim
  const pulling = animating && S.anim.kind === 'pull'
  const settled = S.settled && !animating
  const liftPx = S.lift * PULLEY_LIFT_PX

  drawPulleyScene(ctx, {
    n: S.n, gh: S.gh, gm: S.gm, liftPx, F: st.F, parts: ALL_ON,
  }, { liftMarks: settled })

  drawPulleyCards(ctx, {
    G: st.G, gm: st.gm, gh: st.gh, n: st.n, F: st.F, hCm: st.hCm, sCm: st.sCm,
    WUseful: st.WUseful, WTotal: st.WTotal, eta: st.eta,
    showF: settled || pulling, pulling, showH: settled, showEta: settled,
  })

  let badge = ''
  let tone = 'info'
  if (pulling) { badge = `竖直匀速拉动中…  h → 5 cm · s → ${st.n}×5 cm`; tone = 'calc' }
  else if (animating) { badge = '↺ 正在放下重物…'; tone = 'info' }
  else if (settled) { badge = `匀速拉动完成 ✓ h = ${fmtCm(st.hCm)} · s = ${fmtCm(st.sCm)} · η = ${fmtPct(st.eta)}`; tone = 'good' }
  else { badge = `待拉动：n = ${S.n}（s = ${S.n}h）· 点「▶ 竖直匀速拉动」`; tone = 'warn' }
  drawPulleyStatus(ctx, badge, tone)
  drawPulleyFoot(ctx)
}

/* ================================================================== */
/* 样式（与 NbLeverBalanceLab 同一套实验台外观）                        */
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
  surfOnO: { border: '1.5px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 800 },
  surfOnP: { border: '1.5px solid #8E24AA', background: '#F3E5F5', color: '#4A148C', fontWeight: 800 },
  gmBtn: { flex: 1, border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 6, padding: '4px 2px', fontSize: 9.8, fontWeight: 700, cursor: 'pointer', fontFamily: MONO, whiteSpace: 'nowrap' },
  stepBtn: { border: '1px solid #CFD8DC', background: '#fff', color: '#1565C0', borderRadius: 6, padding: '4px 5px', fontSize: 9.8, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap' },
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