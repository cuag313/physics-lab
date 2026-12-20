/**
 * NbPascalLab.jsx — Tab2「自己动手」：帕斯卡原理（液压机）· 写实实验台
 * 对标：NOBOOK / 帧理 SVG 同类实验台（装配式实验台 + 四读数卡 + 记录表 + 引导式结论），
 *       双注射器经典连通实验 / UMD 液压机演示（真实液柱举板）。
 * 六段式：装（4 件按序装配：油缸与底座 → 小活塞 → 大活塞 → 刻度尺）→ 检（轻压小活塞查密闭性）
 *         → 调（施加力 F₁ 滑块 / 大活塞 Ø6·Ø9·Ø12 三档）→ 压（下压小活塞一次 Δh₁ = 4.0 cm）
 *         → 读（四张读数卡 + 记录表）→ 结（按记录自动推断三类结论）
 * 物理口径统一来自 pascalModel.js；画法统一来自 pascalRig.js（PPC = 9.0 px/cm，1:1 实物折算）。
 */
import React, { useEffect, useRef, useState } from 'react'
import {
  SMALL_D_CM, SMALL_AREA_CM2, STROKE_CM, F1_MIN, F1_MAX, F1_STEP, F1_DEFAULT,
  BIG_CYLS, BIG_DEFAULT, bigOf, clampF1, ratioOf, pressurePa, outputForceN,
  strokeUpMm, formatPressure, formatN, formatCm, formatMm, formatArea, formatJ,
  makeRecord, findRecord, concludeFromRecords,
} from './pascalModel'
import {
  drawPascalRoom, drawPascalBench,
  SMALL_X, BIG_X, TOP_Y, DH1_PX, PPC, RULER_X, RULER_TOP, RULER_BOT,
} from './pascalRig'
import { drawGhost, card, tagC, txt } from './densityRig'

const MONO = 'Consolas, "Courier New", monospace'
const C_RED = '#C62828'
const C_BLUE = '#1565C0'
const C_TEAL = '#00695C'
const C_PURPLE = '#6A1B9A'
const C_ORANGE = '#E65100'
const C_GREEN = '#2E7D32'

const ORDER = ['base', 'small', 'big', 'ruler']
const PART_INFO = {
  base: { name: '油缸与底座', tip: '金属底座 + 透明油缸两只 + 连通管（已注满液压油，无气泡）' },
  small: { name: '小活塞', tip: 'Ø3.0 cm（S₁ = 7.07 cm²），下压一次行程 Δh₁ = 4.0 cm' },
  big: { name: '大活塞', tip: 'Ø6 / Ø9 / Ø12 cm 可换，上方放负载' },
  ruler: { name: '刻度尺', tip: '立在小活塞缸左侧，0–4 cm、分度 5 mm' },
}
const NEXT_BTN = { base: '放好油缸与底座', small: '装入小活塞', big: '装入大活塞', ruler: '立好刻度尺' }
const INSTALL_MSG = {
  base: '油缸与底座已放好：两只透明油缸 + 底部连通管，里面注满液压油（无气泡，液体不可压缩）。',
  small: '小活塞已装入（Ø3.0 cm，S₁ ≈ 7.07 cm²）：下端浸在油里，压帽在上方，可向下施加力 F₁。',
  big: '大活塞已装入（当前 Ø9 cm，S₂ ≈ 63.62 cm²），上方放着负载。四件差最后一件：刻度尺。',
  ruler: '刻度尺立好了（0–4 cm，分度 5 mm）。四件齐了！下一步：先轻压小活塞检查密闭性。',
}
const INIT_MSG = '按顺序装配：① 油缸与底座 → ② 小活塞 → ③ 大活塞 → ④ 刻度尺。点橙色按钮，或直接点画布上亮着的虚线框。'
const CHECK_PRESS_CM = 1.0 // 检查密闭性时小活塞轻压 1 cm（示意）
const PRESS_DUR = 0.9 // 单次下压动画（s）
const CHECK_DUR = 1.6 // 检查密闭性动画（s）
const MAX_STROKES = 6 // 大活塞最多累计 6 次行程，防顶出

const GHOSTS = {
  base: { x: BIG_X - 58, y: TOP_Y - 8, w: (BIG_X + 58) - (SMALL_X - 22), h: 224, txt: '① 油缸与底座' },
  small: { x: SMALL_X - 22, y: 0, w: 44, h: 104, txt: '② 小活塞' },
  big: { x: BIG_X - 58, y: 52, w: 116, h: 70, txt: '③ 大活塞' },
  ruler: { x: RULER_X - 20, y: RULER_TOP - 4, w: 62, h: RULER_BOT - RULER_TOP + 8, txt: '④ 刻度尺' },
}
GHOSTS.base.x = SMALL_X - 24
GHOSTS.base.w = BIG_X + 62 - (SMALL_X - 24)

/* 画布内可点击热区：小活塞（下压） */
const PRESS_ZONE = { x: SMALL_X - 30, y: -56, w: 60, h: 190 }

/* ---------------- 音效（与其它 Tab2 一致，失败静默） ---------------- */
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

function initState() {
  return {
    phase: 'build',
    installed: { base: false, small: false, big: false, ruler: false },
    airtight: false,
    check: null, // { t0, dur, press }
    dId: BIG_DEFAULT,
    f1: F1_DEFAULT,
    runAnim: null, // { t0, dur, baseLift }
    smallDownCur: 0, // px
    bigLiftPx: 0, // 大活塞累计上升 px
    flow: 0,
    strokeDone: false, // 当前条件下是否已完成一次下压读数
    records: [],
    concluded: false,
    clock: 0,
    lastT: 0,
    msg: INIT_MSG,
  }
}

/* ---------------- 器材小图标（侧栏） ---------------- */
function PartThumb({ kind, small }) {
  const H = small ? 24 : 34
  const common = { width: '100%', height: H, viewBox: '0 0 64 44', preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': true }
  if (kind === 'base') {
    return (
      <svg {...common}>
        <rect x="10" y="33" width="44" height="7" rx="2" fill="#b0bec5" stroke="#607d8b" strokeWidth="1.2" />
        <rect x="14" y="6" width="14" height="27" fill="#e0f2f9" stroke="#6e95ab" strokeWidth="1.3" />
        <rect x="38" y="6" width="16" height="27" fill="#fbe3ad" opacity="0.85" stroke="#6e95ab" strokeWidth="1.3" />
        <line x1="21" y1="36" x2="46" y2="36" stroke="#c9a25e" strokeWidth="3.4" strokeLinecap="round" />
      </svg>
    )
  }
  if (kind === 'small') {
    return (
      <svg {...common}>
        <line x1="22" y1="2" x2="22" y2="12" stroke="#c62828" strokeWidth="2" />
        <path d="M18.5 12 L25.5 12 L22 16 Z" fill="#c62828" />
        <rect x="12" y="17" width="20" height="5" rx="2" fill="#fb8c00" stroke="#bf360c" strokeWidth="1" />
        <rect x="19" y="22" width="6" height="9" fill="#cfd8dc" stroke="#607d8b" strokeWidth="1" />
        <rect x="14" y="30" width="16" height="6" rx="1.5" fill="#b0bec5" stroke="#546e7a" strokeWidth="1" />
      </svg>
    )
  }
  if (kind === 'big') {
    return (
      <svg {...common}>
        <rect x="16" y="5" width="32" height="13" rx="3" fill="#cfdde8" stroke="#56707f" strokeWidth="1.2" />
        <text x="32" y="14.6" fontSize="6.4" fill="#26424f" textAnchor="middle" fontWeight="800">负载</text>
        <rect x="12" y="19" width="40" height="6" rx="1.5" fill="#b0bec5" stroke="#546e7a" strokeWidth="1" />
        <rect x="14" y="25" width="36" height="14" fill="#fbe3ad" opacity="0.8" stroke="#6e95ab" strokeWidth="1.2" />
      </svg>
    )
  }
  return (
    <svg {...common}>
      <rect x="24" y="4" width="16" height="36" rx="2" fill="#fffdf3" stroke="#b7a582" strokeWidth="1.3" />
      {[9, 14, 19, 24, 29, 34, 39].map((y, i) => (
        <g key={y}>
          <line x1="40" y1={y} x2={i % 2 === 0 ? 30 : 34} y2={y} stroke="#37474f" strokeWidth="1.1" />
          {i % 2 === 0 && <text x="33" y={y + 1.5} fontSize="4.6" fill="#37474f" textAnchor="middle" fontWeight="700">{i / 2}</text>}
        </g>
      ))}
    </svg>
  )
}

function wrapLines(ctx, text, maxW, maxLines = 4) {
  // 按「词」折行：连续的拉丁字母/数字/单位/运算符（如 4.4 mm、F₁ = 20 N、kPa）不拆开，中文逐字可断
  const tokens = []
  let ascii = ''
  for (const ch of text) {
    if (/[A-Za-z0-9\u2080-\u209c.\-+×/%=≈()]/.test(ch)) {
      ascii += ch
    } else {
      if (ascii) { tokens.push(ascii); ascii = '' }
      tokens.push(ch)
    }
  }
  if (ascii) tokens.push(ascii)
  const lines = []
  let cur = ''
  for (const tk of tokens) {
    if (cur && ctx.measureText(cur + tk).width > maxW && tk !== ' ' && !/^[，。；、：）」』！？]$/.test(tk)) {
      lines.push(cur.replace(/\s+$/, ''))
      cur = tk === ' ' ? '' : tk
    } else {
      cur += tk
    }
  }
  if (cur.trim()) lines.push(cur.replace(/\s+$/, ''))
  return lines.slice(0, maxLines)
}

export default function NbPascalLab() {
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
      const s = S_.current
      const clock = now / 1000
      s.clock = clock
      const dtRaw = s.lastT ? (now - s.lastT) / 1000 : 0
      s.lastT = now
      const dt = Math.min(0.05, Math.max(0, dtRaw))

      // ---------- 检查密闭性动画 ----------
      if (s.phase === 'check' && s.check) {
        const a = s.check
        const p = Math.min(1, (clock - a.t0) / a.dur)
        if (p < 0.45) {
          a.press = easeInOut(p / 0.45)
        } else if (p < 0.56) {
          a.press = 1
        } else {
          a.press = 1 - easeInOut((p - 0.56) / 0.44)
        }
        if (p >= 1) {
          s.check = null
          s.airtight = true
          s.phase = 'run'
          s.smallDownCur = 0
          s.bigLiftPx = 0
          s.strokeDone = false
          s.msg = `密闭性良好 ✓：轻压时大活塞同步微升、松手回原位（不漏油、无气泡）。现在选 F₁ 和大活塞，点「⬇ 下压小活塞一次」。`
          dingSound()
        }
      }

      // ---------- 下压动画（run） ----------
      if (s.phase === 'run' && s.runAnim) {
        const a = s.runAnim
        const ratio = ratioOf(s.dId)
        const liftPx = DH1_PX / ratio
        const p = Math.min(1, (clock - a.t0) / a.dur)
        if (p < 0.55) {
          const k = easeInOut(p / 0.55)
          s.smallDownCur = DH1_PX * k
          s.bigLiftPx = a.baseLift + liftPx * k
          s.flow = p
        } else {
          const k2 = easeInOut((p - 0.55) / 0.45)
          s.smallDownCur = DH1_PX * (1 - k2)
          s.bigLiftPx = a.baseLift + liftPx
          s.flow = 0
        }
        if (p >= 1) {
          s.runAnim = null
          s.smallDownCur = 0
          s.bigLiftPx = a.baseLift + liftPx
          s.flow = 0
          s.strokeDone = true
          const rec = makeRecord(s.dId, s.f1)
          s.msg = `已下压一次：小活塞 Δh₁ = 4.0 cm → 大活塞升高 Δh₂ = ${formatMm(rec.dh2Mm)}，F₂ = ${formatN(rec.f2)}。点「✓ 记录」存下这组。`
          tickSound()
        }
      } else if (s.phase === 'run') {
        s.smallDownCur = 0
        s.flow = 0
      }
      // 防止未用告警（dt 保留给后续扩展缓动）
      void dt

      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const sc = R.k * (R.dpr || 1)
      ctx.setTransform(sc, 0, 0, sc, canvas.width / 2, canvas.height / 2)
      drawScene(ctx, s, R.W, R.H, clock, compactRef.current)
      ctx.restore()

      const animatingNow = !!s.runAnim || !!s.check
      const key = `${s.phase}|${ORDER.filter((k) => s.installed[k]).length}|${s.dId}|${s.f1}|${s.strokeDone ? 1 : 0}|${animatingNow ? 'A' : 'S'}|${s.bigLiftPx > 0 ? 'L' : '0'}|${s.records.length}|${s.concluded ? 1 : 0}|${s.check ? Math.round((s.check.press || 0) * 10) : ''}|${s.msg}`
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
    const next = ORDER.find((x) => !s.installed[x])
    if (k !== next) {
      s.msg = `「${PART_INFO[k].name}」先等等：要先装「${PART_INFO[next].name}」（第 ${ORDER.indexOf(next) + 1} 个）。`
      tickSound()
      bump()
      return
    }
    s.installed[k] = true
    s.msg = INSTALL_MSG[k]
    tickSound()
    const left = ORDER.filter((x) => !s.installed[x])
    if (left.length === 0) {
      s.phase = 'check'
      s.msg = '四件齐了！先检查密闭性：点「👉 轻压小活塞」，看大活塞是否同步微升、松手后回到原位。'
    }
    bump()
  }

  function installNext() {
    const s = S_.current
    const next = ORDER.find((x) => !s.installed[x])
    if (next) installPart(next)
  }

  function startCheck() {
    const s = S_.current
    if (s.phase !== 'check' || s.check) return
    unlockAudio()
    s.check = { t0: s.clock, dur: CHECK_DUR, press: 0 }
    s.msg = '轻压小活塞中…看大活塞：同步微升说明油液把压强传过去了。'
    bump()
  }

  function resetStroke(msg) {
    const s = S_.current
    s.smallDownCur = 0
    s.bigLiftPx = 0
    s.runAnim = null
    s.flow = 0
    s.strokeDone = false
    s.msg = msg
  }

  function changeF1(v) {
    const s = S_.current
    if (s.phase !== 'run' || !s.airtight || s.runAnim) return
    const f = clampF1(v)
    if (f === s.f1) return
    s.f1 = f
    resetStroke(`已换施加力 F₁ = ${formatN(f)}：大活塞回到初始位置，重新点「⬇ 下压小活塞一次」，再看 F₂ 与行程。`)
    tickSound()
    bump()
  }

  function changeBig(id) {
    const s = S_.current
    if (s.phase !== 'run' || !s.airtight || s.runAnim) return
    const b = bigOf(id)
    if (b.id === s.dId) return
    s.dId = b.id
    resetStroke(`已换 ${b.name}（S₂ = ${formatArea(b.areaCm2)}，S₂/S₁ = ${b.ratio}）：大活塞回到初始位置，重新点「⬇ 下压小活塞一次」。`)
    tickSound()
    bump()
  }

  function startPress() {
    const s = S_.current
    if (s.phase !== 'run' || !s.airtight || s.runAnim) return
    const b = bigOf(s.dId)
    const liftPx = DH1_PX / b.ratio
    if (s.bigLiftPx + liftPx > MAX_STROKES * liftPx) {
      s.msg = '大活塞已升到顶：请换 F₁ / 换大活塞（会自动复位），或点「↺ 重新开始」。'
      tickSound()
      bump()
      return
    }
    unlockAudio()
    s.runAnim = { t0: s.clock, dur: PRESS_DUR, baseLift: s.bigLiftPx }
    s.strokeDone = false
    s.msg = '下压中：小活塞 ↓ Δh₁ = 4.0 cm → 不可压缩的油液被挤向大活塞 → 大活塞被顶起…'
    tickSound()
    bump()
  }

  function onRecord() {
    const s = S_.current
    if (s.phase !== 'run' || !s.airtight || s.runAnim || !s.strokeDone) return
    const rec = makeRecord(s.dId, s.f1)
    if (findRecord(s.records, s.dId, s.f1)) return
    s.records = [...s.records, rec]
    s.concluded = false
    s.msg = `已记录：${rec.bigName} · F₁ = ${formatN(rec.f1)} → p = ${formatPressure(rec.pressurePa)}，F₂ = ${formatN(rec.f2)}，Δh₂ = ${formatMm(rec.dh2Mm)}（共 ${s.records.length} 组）。`
    tickSound()
    bump()
  }

  function onConclude() {
    const s = S_.current
    if (s.phase !== 'run' || s.runAnim) return
    const c = concludeFromRecords(s.records)
    s.concluded = true
    if (c.done) dingSound(); else tickSound()
    bump()
  }

  function resetAll() {
    S_.current = initState()
    lastKey.current = ''
    tickSound()
    bump()
  }

  /* 画布坐标换算 */
  function toLogical(e) {
    const canvas = canvasRef.current
    const R = R_.current
    const rect = canvas.getBoundingClientRect()
    const cssK = Math.min(rect.width / 720, rect.height / 480) || 1
    return {
      x: (e.clientX - rect.left - rect.width / 2) / cssK,
      y: (e.clientY - rect.top - rect.height / 2) / cssK,
      k: R.k,
    }
  }
  const inBox = (px, py, g) => px >= g.x && px <= g.x + g.w && py >= g.y && py <= g.y + g.h

  function onClick(e) {
    const s = S_.current
    const { x, y } = toLogical(e)
    if (s.phase === 'build') {
      const next = ORDER.find((k) => !s.installed[k])
      if (next && inBox(x, y, GHOSTS[next])) installPart(next)
      else {
        for (const k of ORDER) {
          if (!s.installed[k] && k !== next && inBox(x, y, GHOSTS[k])) { installPart(k); break }
        }
      }
      return
    }
    if (s.phase === 'run' && inBox(x, y, PRESS_ZONE)) startPress()
  }

  function onMove(e) {
    const s = S_.current
    const c = canvasRef.current
    if (!c) return
    const { x, y } = toLogical(e)
    let ptr = false
    if (s.phase === 'build') {
      const next = ORDER.find((k) => !s.installed[k])
      ptr = !!next && inBox(x, y, GHOSTS[next])
      for (const k of ORDER) if (!s.installed[k] && inBox(x, y, GHOSTS[k])) ptr = true
    } else if (s.phase === 'run') {
      ptr = inBox(x, y, PRESS_ZONE)
    }
    c.style.cursor = ptr ? 'pointer' : 'default'
  }

  /* ---------------- 渲染派生值 ---------------- */
  const s = S_.current
  const installedCount = ORDER.filter((k) => s.installed[k]).length
  const nextPart = ORDER.find((k) => !s.installed[k]) || null
  const b = bigOf(s.dId)
  const animating = s.phase === 'run' && !!s.runAnim
  const checked = s.phase === 'run' && s.airtight
  const shown = checked && s.strokeDone && !animating
  const rec = makeRecord(s.dId, s.f1)
  const already = !!findRecord(s.records, s.dId, s.f1)
  const canRecord = checked && s.strokeDone && !animating && !already
  const concl = concludeFromRecords(s.records)

  let statusHeading = `装配器材 ${installedCount}/4`
  let stepTone = C_ORANGE
  if (s.phase === 'check') {
    statusHeading = s.check ? '检查密闭性 · 轻压小活塞…' : '检查密闭性'
    stepTone = C_BLUE
  } else if (s.phase === 'run') {
    if (animating) { statusHeading = '下压中…'; stepTone = C_BLUE }
    else if (!s.strokeDone) { statusHeading = `第 1 步 · 调条件 → 下压小活塞（${b.short} · F₁ ${formatN(s.f1)}）`; stepTone = C_BLUE }
    else if (already) { statusHeading = '这组已记录 · 换条件再压'; stepTone = C_GREEN }
    else { statusHeading = '已读数 · 待记录'; stepTone = C_GREEN }
  }

  let conclusionView
  if (!s.concluded) {
    conclusionView = {
      tone: 'hint', head: '结论区：',
      text: s.records.length === 0
        ? '先记录数据。要下三类结论：① 同一大活塞、换 2 个以上 F₁；② 同一 F₁、换 2 种以上大活塞；③ 比较 F₁Δh₁ 与 F₂Δh₂。'
        : `已记录 ${s.records.length} 组。${concl.hint || '三类对比都齐了，点「✓ 得出结论」。'}`,
    }
  } else if (concl.done) {
    conclusionView = {
      tone: 'ok', head: '结论：',
      text: `① ${concl.forceText}\n② ${concl.areaText}\n③ ${concl.distText}\n${concl.summary}`,
    }
  } else if (concl.forceOk || concl.areaOk || concl.distOk) {
    const lines = []
    if (concl.forceOk) lines.push(`✓ ${concl.forceText}`)
    if (concl.areaOk) lines.push(`✓ ${concl.areaText}`)
    if (concl.distOk) lines.push(`✓ ${concl.distText}`)
    conclusionView = {
      tone: 'part', head: '已得出部分结论：',
      text: `${lines.join('\n')}\n${concl.hint}`,
    }
  } else {
    conclusionView = { tone: 'hint', head: '还不能下结论：', text: concl.hint }
  }

  const readCards = [
    { label: '施加力 F₁', value: formatN(s.f1), color: C_RED },
    { label: '压强 p = F₁/S₁', value: shown ? formatPressure(pressurePa(s.f1)) : '—', color: C_PURPLE },
    { label: '大活塞受力 F₂', value: shown ? formatN(outputForceN(s.f1, s.dId)) : '—', color: C_ORANGE },
    { label: '大活塞行程 Δh₂', value: shown ? formatMm(strokeUpMm(s.dId)) : '—', color: C_TEAL },
  ]

  return (
    <div className="res" style={{ ...styles.wrap, ...(compact && portrait ? styles.wrapStack : null) }}>
      <div className="res-canvas" style={{ ...styles.pane, ...(compact && portrait ? styles.paneStack : null) }}>
        <div style={styles.canvasWrap}>
          <canvas
            ref={canvasRef}
            style={styles.canvas}
            onClick={onClick}
            onPointerMove={onMove}
            onPointerLeave={() => {
              const c = canvasRef.current
              if (c) c.style.cursor = 'default'
            }}
          />
        </div>
      </div>

      <aside
        className="res-bench"
        style={{ ...styles.bench, ...(compact ? (portrait ? styles.benchStack : styles.benchCompact) : null) }}
      >
        <div style={styles.benchHead}>
          <span style={{ ...styles.benchTitle, ...(compact ? { fontSize: 12 } : null) }}>🧰 器材台</span>
          <span style={{ ...styles.benchSub, ...(compact ? { fontSize: 9 } : null) }}>
            {s.phase === 'build' ? (compact ? '' : '点橙色「▶」按钮逐件装配') : s.phase === 'check' ? '查密闭 → 下压 → 读数' : (compact ? '调 F₁ · 换缸 · 下压 · 记录' : '调 F₁ · 换大活塞 · 下压 · 读数 · 记录')}
          </span>
        </div>

        <div style={{ ...styles.palGrid, ...(compact ? { gap: 4 } : null) }}>
          {ORDER.map((k) => {
            const pi = PART_INFO[k]
            const on = !!s.installed[k]
            const isNext = !on && k === nextPart && s.phase === 'build'
            const base = compact
              ? (on ? styles.palCardOnSmall : styles.palCardSmall)
              : (on ? styles.palCardOn : styles.palCard)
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

        {s.phase === 'build' && (
          <button
            type="button"
            className="res-primary res-start"
            data-act="build"
            style={{ ...styles.startBtn, ...(compact ? { padding: '6px 4px', fontSize: 11 } : null) }}
            onClick={installNext}
          >
            ▶ {NEXT_BTN[nextPart || 'base']}
          </button>
        )}

        <div
          style={{ ...styles.statusBox, ...(compact ? { padding: '5px 7px', fontSize: 9.5, lineHeight: 1.5, gap: 1 } : null) }}
          data-role="status"
        >
          <b style={{ color: stepTone, fontSize: compact ? 10.5 : 11 }}>{statusHeading}</b>
          <span style={{ color: '#546E7A', lineHeight: 1.55 }}>{s.msg}</span>
        </div>

        {s.phase === 'check' && (
          <div style={styles.ctlBox}>
            <div style={styles.ctlHead}>
              <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🔎 检查密闭性（用前必查）</span>
            </div>
            <button
              type="button"
              className="res-primary res-start res-drive"
              data-act="check"
              disabled={!!s.check}
              style={{ ...styles.actBtn, ...(s.check ? styles.actBtnDim : { borderColor: '#1E88E5', background: '#E3F2FD', color: '#0D47A1' }), ...(compact ? { padding: '6px 4px', fontSize: 10.8 } : null) }}
              onClick={startCheck}
            >
              {s.check ? '⏳ 正在轻压 / 松开…看大活塞' : '👉 轻压小活塞（检查密闭性）'}
            </button>
            <div style={{ fontSize: compact ? 8.4 : 8.8, color: '#78909C', lineHeight: 1.45 }}>
              轻压小活塞（下压 1 cm）→ 油液把压强传过去 → <b style={{ color: '#C62828' }}>大活塞同步微升</b>；松手后<b style={{ color: '#2E7D32' }}>回到原位</b> → 不漏油、无气泡，才能做实验。
            </div>
          </div>
        )}

        {checked && (
          <>
            {/* ① 施加力 F₁ */}
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>💪 施加力 F₁（只改力）</span>
                <b style={{ ...styles.ctlVal, color: C_RED, fontFamily: MONO, ...(compact ? { fontSize: 10 } : null) }}>
                  F₁ = {formatN(s.f1)}
                </b>
              </div>
              <div style={styles.btnRow}>
                <input
                  type="range"
                  data-act="force"
                  aria-label="施加力 F₁（N）"
                  min={F1_MIN}
                  max={F1_MAX}
                  step={F1_STEP}
                  value={s.f1}
                  onChange={(e) => changeF1(Number(e.target.value))}
                  style={styles.slider}
                />
              </div>
              <div style={{ fontSize: compact ? 8.2 : 8.8, color: '#78909C', lineHeight: 1.4 }}>
                5–40 N（步进 5 N）· 小活塞 Ø{SMALL_D_CM.toFixed(1)} cm，S₁ = {formatArea(SMALL_AREA_CM2)}
              </div>
            </div>

            {/* ② 大活塞（面积比） */}
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🛢 大活塞（只改面积比）</span>
                <b style={{ ...styles.ctlVal, color: C_TEAL, fontFamily: MONO, ...(compact ? { fontSize: 10 } : null) }}>
                  S₂/S₁ = {b.ratio}
                </b>
              </div>
              <div style={styles.btnRow}>
                {BIG_CYLS.map((x) => {
                  const on = s.dId === x.id
                  return (
                    <button
                      key={x.id}
                      type="button"
                      data-big={x.id}
                      className={`res-sample${on ? ' is-on' : ''}`}
                      style={{ ...styles.surfBtn, ...(on ? styles.surfOn : null), ...(compact ? { fontSize: 9.4, padding: '4px 2px' } : null) }}
                      onClick={() => changeBig(x.id)}
                      title={`${x.name}：S₂ = ${formatArea(x.areaCm2)}，S₂/S₁ = ${x.ratio}`}
                    >
                      {x.short}<span style={{ fontWeight: 600, opacity: 0.75, fontSize: compact ? 8 : 9 }}> ×{x.ratio}</span>
                    </button>
                  )
                })}
              </div>
              <div style={{ fontSize: compact ? 8.2 : 8.8, color: '#78909C', lineHeight: 1.4 }}>
                换大活塞会自动复位；直径 ×2 → 面积 ×4（Ø6 ↔ Ø12）
              </div>
            </div>

            <button
              type="button"
              className="res-primary res-start res-drive"
              data-act="press"
              disabled={animating}
              style={{ ...styles.actBtn, ...(animating ? styles.actBtnDim : { borderColor: '#E65100', background: '#FFE0B2', color: '#BF360C' }), ...(compact ? { padding: '6px 4px', fontSize: 10.8 } : null) }}
              onClick={startPress}
            >
              {animating ? '⏳ 正在下压…' : `⬇ 下压小活塞一次（Δh₁ = ${formatCm(STROKE_CM)}）`}
            </button>

            <button
              type="button"
              className="res-primary res-start"
              data-act="record"
              disabled={!canRecord}
              style={{ ...styles.actBtn, ...(canRecord ? null : styles.actBtnDim), ...(compact ? { padding: '6px 4px', fontSize: 10.5 } : null) }}
              onClick={onRecord}
            >
              {animating
                ? '⏳ 等按压完成后再记录'
                : !s.strokeDone
                  ? '先下压小活塞一次，再记录'
                  : already
                    ? '✓ 这组已记录'
                    : `✓ 记录：F₁ ${formatN(s.f1)} → F₂ ${formatN(rec.f2)}`}
            </button>

            {/* 读数四格（与画布读数卡同源） */}
            <div className="res-readrow" style={styles.readRow}>
              {readCards.map((c) => (
                <div key={c.label} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8.2 } : null) }}>
                  <span>{c.label}</span>
                  <b style={{ color: c.color, fontSize: compact ? 9.4 : 10.6, fontFamily: MONO }}>{c.value}</b>
                </div>
              ))}
            </div>

            {s.records.length > 0 && (
              <div style={styles.records} data-role="records">
                <div style={styles.recTitle}>📋 记录表（{s.records.length} 组）· 大活塞 / F₁ / p / F₂ / Δh₂</div>
                {s.records.map((r) => (
                  <div key={r.key} style={styles.recRow}>
                    <b style={{ color: C_TEAL }}>{r.bigShort}</b>
                    <span> · F₁ = {formatN(r.f1)}</span>
                    <span> · <b style={{ color: C_PURPLE, fontFamily: MONO }}>p = {formatPressure(r.pressurePa)}</b></span>
                    <span> · <b style={{ color: C_ORANGE, fontFamily: MONO }}>F₂ = {formatN(r.f2)}</b></span>
                    <span> · Δh₂ = {formatMm(r.dh2Mm)}</span>
                    <span> · W = {formatJ(r.w1)}</span>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              className="res-primary res-start res-drive"
              data-act="conclude"
              disabled={animating}
              style={{ ...styles.actBtn, ...(animating ? styles.actBtnDim : null), ...(compact ? { padding: '6px 4px', fontSize: 10.5 } : null) }}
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
                💡 <b>口径</b>：理想模型 —— 液压油不可压缩、不计摩擦 / 活塞自重 / 油液重力；1 cm² = 10⁻⁴ m²。小活塞 Ø3.0 cm（S₁ ≈ 7.07 cm²），大活塞 Ø6 / Ø9 / Ø12 cm（S₂ ≈ 28.27 / 63.62 / 113.10 cm²，S₂/S₁ = 4 / 9 / 16）。p = F₁/S₁：F₁ = 5–40 N → p ≈ 7.07–56.59 kPa；F₂ = F₁·S₂/S₁（20 N → 80 / 180 / 320 N）。Δh₁ = 4.0 cm → Δh₂ = Δh₁·S₁/S₂ = 10.0 / 4.4 / 2.5 mm（按真实比例，不放大）；F₁Δh₁ = F₂Δh₂（省力不省功）。
              </div>
            )}
          </>
        )}

        <button type="button" className="res-reset" style={styles.resetBtn} onClick={resetAll}>↺ 重新开始</button>
      </aside>
    </div>
  )
}

/* ================================================================== */
/* 画布绘制（设计坐标 720×480，原点居中）                              */
/* ================================================================== */

function drawReadCards(ctx, s, compact = false) {
  const b = bigOf(s.dId)
  const animating = !!s.runAnim
  const shown = s.phase === 'run' && s.strokeDone && !animating
  const rec = makeRecord(s.dId, s.f1)
  const w = 163
  const gap = 9
  const h = 68
  const y = -236
  const x0 = compact ? -288 : -(w * 4 + gap * 3) / 2
  const cards = [
    {
      label: '施加力 F₁', value: formatN(s.f1), color: C_RED,
      sub: `小活塞 Ø${SMALL_D_CM.toFixed(1)} cm · S₁ = ${formatArea(SMALL_AREA_CM2)}`,
    },
    {
      label: '压强 p = F₁/S₁', value: shown ? formatPressure(rec.pressurePa) : '—', color: C_PURPLE,
      sub: `p₁ = p₂（传递不变）`,
    },
    {
      label: '大活塞受力 F₂', value: shown ? formatN(rec.f2) : '—', color: C_ORANGE,
      sub: `${b.name} · S₂/S₁ = ${b.ratio}`,
    },
    {
      label: '大活塞行程 Δh₂（单次）', value: shown ? formatMm(rec.dh2Mm) : '—', color: C_TEAL,
      sub: `Δh₁ = ${formatCm(STROKE_CM)} · F₁Δh₁ = F₂Δh₂`,
    },
  ]
  cards.forEach((c, i) => {
    const x = x0 + i * (w + gap)
    card(ctx, x, y, w, h, { r: 11, fill: 'rgba(255,255,255,0.97)', stroke: shown && i > 0 ? '#C8D6E5' : '#E3EAF2', lw: 1.3 })
    txt(ctx, c.label, x + w / 2, y + 14, { color: '#78909C', fs: 9.2, weight: 800, align: 'center' })
    txt(ctx, c.value, x + w / 2, y + 36, { color: (shown || i === 0) ? c.color : '#B0BEC5', fs: 18.5, weight: 900, align: 'center', font: MONO })
    txt(ctx, c.sub, x + w / 2, y + 56, { color: '#90A4AE', fs: 7.4, weight: 700, align: 'center' })
  })
}

function drawBuildBanner(ctx, s, clock, compact = false) {
  const n = ORDER.filter((k) => s.installed[k]).length
  const next = ORDER.find((k) => !s.installed[k])
  const bx0 = compact ? -288 : -344
  const bw = compact ? 632 : 688
  card(ctx, bx0, -228, bw, 58, { r: 12 })
  txt(ctx, `🧰 按顺序装配器材（${n}/4）`, bx0 + 16, -208, { color: '#263238', fs: 15, weight: 800 })
  if (next) {
    const pulse = 0.6 + 0.4 * Math.sin(clock * 3.4)
    txt(ctx, `下一件：${PART_INFO[next].name} — ${PART_INFO[next].tip}`, bx0 + 16, -187, { color: `rgba(230,81,0,${0.75 + 0.25 * pulse})`, fs: 11.2, weight: 700 })
  }
}

function drawCheckBanner(ctx, s, compact = false) {
  const a = s.check
  const pressing = !!a && a.press > 0.06
  const bx0 = compact ? -288 : -344
  const bw = compact ? 632 : 688
  card(ctx, bx0, -228, bw, 58, { r: 12, fill: 'rgba(227,242,253,0.97)', stroke: '#90CAF9', lw: 1.3 })
  txt(ctx, '🔎 检查密闭性：轻压小活塞，看大活塞是否同步微升', bx0 + 16, -208, { color: '#0D47A1', fs: 14.6, weight: 800 })
  txt(ctx, pressing
    ? '轻压中：小活塞下压 → 不可压缩的油液把压强传到大活塞 → 大活塞同步微升'
    : '松手后回到原位 → 不漏油、无气泡，密闭液体 ✓（若大活塞不动，说明漏油或有气泡）', bx0 + 16, -187, { color: '#1565C0', fs: 11, weight: 700 })
}

function drawWorkTag(ctx, s) {
  const b = bigOf(s.dId)
  tagC(ctx, 2, 150, `${b.name}（S₂ = ${formatArea(b.areaCm2)}，S₂/S₁ = ${b.ratio}）· F₁ = ${formatN(s.f1)} → F₂ = ${formatN(s.f1 * b.ratio)}`, {
    bg: 'rgba(255,248,231,0.96)', stroke: '#E6C37A', color: '#8A5A00', fs: 9.2, h: 20, padX: 11,
  })
}

function drawCoachCard(ctx, s) {
  const b = bigOf(s.dId)
  let title
  let sub
  let bg = 'rgba(255,255,255,0.95)'
  let stroke = '#DDE5ED'
  let color = '#37474F'
  if (s.phase === 'check') {
    if (s.check) {
      if (s.check.press > 0.06) {
        title = '✋ 轻压中：大活塞同步微升'
        sub = '小活塞 ↓ → 油液把压强传向各个方向 → 大活塞 ↑'
        bg = 'rgba(227,242,253,0.95)'; stroke = '#90CAF9'; color = '#0D47A1'
      } else {
        title = '✋ 松开小活塞…'
        sub = '大活塞回到原位 → 密闭性良好 ✓'
        bg = 'rgba(232,245,233,0.95)'; stroke = '#81C784'; color = '#1B5E20'
      }
    } else {
      title = '🔎 检查密闭性：轻压小活塞'
      sub = '轻压一下：大活塞同步微升、松手回原位 → 不漏油、无气泡'
      bg = 'rgba(255,248,231,0.95)'; stroke = '#E6C37A'; color = '#8A5A00'
    }
  } else if (s.runAnim) {
    title = '⬇ 下压中：小活塞 ↓ → 大活塞 ↑'
    sub = `F₁ = ${formatN(s.f1)} → p = ${formatPressure(pressurePa(s.f1))} → F₂ = ${formatN(s.f1 * b.ratio)}`
    bg = 'rgba(227,242,253,0.95)'; stroke = '#90CAF9'; color = '#0D47A1'
  } else if (!s.strokeDone) {
    title = `① 还没下压（${b.short}）`
    sub = `F₁ = ${formatN(s.f1)}：点「⬇ 下压小活塞一次」，看大活塞升高多少`
    bg = 'rgba(255,248,231,0.95)'; stroke = '#E6C37A'; color = '#8A5A00'
  } else {
    const rec = makeRecord(s.dId, s.f1)
    const already = !!findRecord(s.records, s.dId, s.f1)
    if (already) {
      title = '✓ 已记录这组数据'
      sub = '只改一个量：换 F₁ 或换大活塞，再压一次做对比'
      bg = 'rgba(232,245,233,0.95)'; stroke = '#81C784'; color = '#1B5E20'
    } else {
      title = `F₂ = ${formatN(rec.f2)}（${b.ratio} 倍）`
      sub = `Δh₂ = ${formatMm(rec.dh2Mm)} · p = ${formatPressure(rec.pressurePa)}；点「✓ 记录」`
      bg = 'rgba(255,248,231,0.95)'; stroke = '#E6C37A'; color = '#8A5A00'
    }
  }
  const x = -146
  const w = 206
  const y = 30
  const h = 104
  card(ctx, x, y, w, h, { r: 12, fill: bg, stroke, lw: 1.3 })
  ctx.save()
  ctx.font = `800 11.2px ${'system-ui, "PingFang SC", "Microsoft YaHei", sans-serif'}`
  const titleLines = wrapLines(ctx, title, w - 20).slice(0, 2)
  ctx.font = `700 8.6px ${'system-ui, "PingFang SC", "Microsoft YaHei", sans-serif'}`
  const subLines = wrapLines(ctx, sub, w - 20).slice(0, 4)
  ctx.restore()
  let ty = y + 20
  for (const ln of titleLines) {
    txt(ctx, ln, x + w / 2, ty, { color, fs: 11.2, weight: 800, align: 'center' })
    ty += 15
  }
  ty += 2
  for (const ln of subLines) {
    txt(ctx, ln, x + w / 2, ty, { color: '#546E7A', fs: 8.6, weight: 700, align: 'center' })
    ty += 12.6
  }
}

function drawScene(ctx, s, W, H, clock, compact = false) {
  drawPascalRoom(ctx, W, H)
  const inst = s.installed

  if (s.phase === 'build') {
    if (inst.base || inst.small || inst.big || inst.ruler) {
      drawPascalBench(ctx, {
        dId: s.dId, f1: s.f1, smallDown: 0, bigUp: 0,
        installed: { base: !!inst.base, small: !!inst.small, big: !!inst.big, ruler: !!inst.ruler },
        labels: false, room: false,
      })
    }
    drawBuildBanner(ctx, s, clock, compact)
    const next = ORDER.find((k) => !inst[k])
    if (next) {
      const gh = GHOSTS[next]
      drawGhost(ctx, gh.x, gh.y, gh.w, gh.h, gh.txt, clock, ORDER.indexOf(next))
    }
    return
  }

  if (s.phase === 'check') {
    const a = s.check
    const press = a ? a.press : 0
    const ratio = ratioOf(s.dId)
    drawPascalBench(ctx, {
      dId: s.dId, f1: s.f1,
      smallDown: press * CHECK_PRESS_CM * PPC,
      bigUp: (press * CHECK_PRESS_CM * PPC) / ratio,
      labels: false, room: false, flow: press > 0.02 ? press : 0,
    })
    drawCheckBanner(ctx, s, compact)
    drawCoachCard(ctx, s)
    return
  }

  // run
  drawPascalBench(ctx, {
    dId: s.dId, f1: s.f1,
    smallDown: s.smallDownCur, bigUp: s.bigLiftPx,
    labels: true, room: false, flow: s.flow,
  })
  drawReadCards(ctx, s, compact)
  drawWorkTag(ctx, s)
  drawCoachCard(ctx, s)
}

/* ================================================================== */
/* 样式（与 NbLiquidPressureLab / NbPressureLab 同一套实验台外观）      */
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
  records: { display: 'flex', flexDirection: 'column', gap: 3, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '5px 7px', fontSize: 9.4, color: '#455A64', lineHeight: 1.5, fontFamily: MONO },
  recTitle: { fontWeight: 800, color: '#37474F', fontSize: 9.6, fontFamily: 'inherit' },
  recRow: { borderTop: '1px dashed #E0E7EE', paddingTop: 3 },
  tipBox: { fontSize: 9.6, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8, padding: '5px 8px', lineHeight: 1.55 },
  conclusion: { borderRadius: 8, padding: '6px 8px', fontSize: 10.2, lineHeight: 1.6, whiteSpace: 'pre-wrap' },
  concOk: { background: '#F1F8E9', border: '1px solid #A5D6A7', color: '#33691E' },
  concPart: { background: '#FFF8E1', border: '1px solid #FFE082', color: '#6A4A12' },
  concHint: { background: '#F8FAFC', border: '1px solid #DDE5ED', color: '#546E7A' },
  resetBtn: { width: '100%', border: '1px solid #CFD8DC', background: '#fff', color: '#546E7A', borderRadius: 8, padding: '6px 6px', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0 },
}