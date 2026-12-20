/**
 * NbFrictionLab.jsx — Tab2「自己动手」：探究滑动摩擦力大小与哪些因素有关 · 写实实验台
 * 对标：NOBOOK / 学科网动画（匀速拉动按钮 + 稳定读数）+ 嗅嗅小宝（忽快忽慢读数不可用）+ 帧理 SVG（示数卡常驻）。
 * 五段式：装（6 件按序装配）→ 调（测力计调零、选接触面、加减砝码）→ 跑（匀速拉动 / 加速猛拉反例）
 *         → 读（示数卡 + 记录表）→ 结（按记录自动推断结论）
 * 器材画法统一来自 frictionRig.js（PPC = 6.0 px/cm，1:1 实物折算）。
 */
import React, { useEffect, useRef, useState } from 'react'
import {
  SPRING, WEIGHT_MAX, SURFACES, SURFACE_IDS,
  roundToDiv, surfaceOf, normalForceN, frictionN, meterReadingN,
  recordKey, makeRecord, concludeFromRecords,
} from './frictionModel'
import {
  START_BX, TRAVEL, WEIGHT_R, BS, BDX, BDY, withBench,
  drawFrictionRoom, drawBoard, drawFabricPad, drawFabricStrip, drawBlock,
  drawHookWeight, drawScale, drawHand, drawForceArrows, drawGhost,
  benchGeom, weightBaseY, weightCx, card, tagC, txt, rr,
} from './frictionRig'

const MONO = 'Consolas, "Courier New", monospace'
const C_RED = '#C62828'
const C_BLUE = '#1565C0'
const C_GREEN = '#2E7D32'
const C_ORANGE = '#E65100'

const ORDER = ['board', 'cotton', 'towel', 'block', 'weights', 'scale']
const PART_INFO = {
  board: { name: '长木板', tip: '50×12×1 cm，较光滑（μ≈0.40）' },
  cotton: { name: '棉布', tip: '较粗糙（μ≈0.60）' },
  towel: { name: '毛巾', tip: '更粗糙（μ≈0.80）' },
  block: { name: '木块', tip: '重 2.0 N（200 g），带挂钩' },
  weights: { name: '砝码', tip: '钩码 2 只，每只 1.0 N（100 g）' },
  scale: { name: '弹簧测力计', tip: '条形盒，5 N，分度 0.2 N' },
}
const NEXT_BTN = {
  board: '摆放长木板', cotton: '备好棉布', towel: '备好毛巾',
  block: '放上木块', weights: '放上砝码（2 只）', scale: '挂上弹簧测力计',
}
const INSTALL_MSG = {
  board: '长木板（50×12×1 cm）已放在水平桌面上，较光滑。',
  cotton: '棉布已折好放在桌边：探究粗糙程度时铺到木板上。',
  towel: '毛巾已备好（更粗糙）：铺到木板上比棉布更粗糙。',
  block: '木块（重 2.0 N）已放在长木板左端，右侧挂钩朝拉动方向。',
  weights: '砝码（2 只，每只 1.0 N）已立在桌边：加到木块上就是增大压力。',
  scale: '弹簧测力计（5 N，分度 0.2 N）已挂在木块上，手握住圆环。六件齐了！先调零，再匀速拉动木块。',
}
const INIT_MSG = '按顺序装配：① 长木板 → ② 棉布 → ③ 毛巾 → ④ 木块 → ⑤ 砝码 → ⑥ 弹簧测力计。点橙色按钮，或直接点画布上亮着的虚线框。'

/* 桌面摆放位置（设计坐标） */
const PAD = { cotton: { cx: 66, baseY: 222 }, towel: { cx: 150, baseY: 222 } }
const DESK_W = [[48, 236], [76, 236]]
/* 虚线框位置（画布世界坐标）：长木板 / 木块画在放大的实验台坐标系里，布垫 / 砝码 / 测力计在桌面上 */
const GHOSTS = {
  board: { x: BDX + BS * -341, y: BDY + BS * 130, w: BS * 364, h: BS * 44, txt: '① 长木板' },
  cotton: { x: 24, y: 190, w: 90, h: 36, txt: '② 棉布' },
  towel: { x: 108, y: 190, w: 90, h: 36, txt: '③ 毛巾' },
  block: { x: BDX + BS * (START_BX - 33), y: BDY + BS * 110, w: BS * 74, h: BS * 48, txt: '④ 木块' },
  weights: { x: 232, y: 196, w: 66, h: 36, txt: '⑤ 砝码' },
  scale: { x: 212, y: 208, w: 124, h: 32, txt: '⑥ 弹簧测力计' },
}

/* ---------------- 音效 ---------------- */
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

function clamp01(x) {
  return Math.max(0, Math.min(1, x))
}
function easeInOut(p) {
  return p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p)
}

function initState() {
  return {
    phase: 'build',
    installed: { board: false, cotton: false, towel: false, block: false, weights: false, scale: false },
    zeroed: false,
    surface: 'wood',
    weightCount: 0,
    pull: null,
    bx: START_BX,
    reading: SPRING.zeroErrN,
    lastResult: null,
    jerkTried: false,
    records: [],
    concluded: false,
    clock: 0,
    msg: INIT_MSG,
  }
}

/* ---------------- 任意时刻的测力计示数 ---------------- */
function readingNow(s) {
  const pl = s.pull
  // 匀速读数后示数「保持」在表盘上（直到换条件或重新拉动），避免读数卡里 f 有值而示数为 0 的割裂
  if (!pl) return s.lastResult ? s.lastResult.frictionN : (s.zeroed ? 0 : SPRING.zeroErrN)
  if (pl.mode === 'ret') return s.zeroed ? 0 : SPRING.zeroErrN
  if (pl.mode === 'steady') {
    const p = clamp01((s.clock - pl.t0) / pl.dur)
    const target = meterReadingN({ surfaceId: s.surface, weightCount: s.weightCount, mode: 'steady', zeroed: s.zeroed }) || 0
    if (p < 0.12) {
      const k = p / 0.12
      return Math.max(0, Math.min(SPRING.rangeN, roundToDiv(target * k * 1.06) || 0))
    }
    return target
  }
  // accel：猛拉，示数在「摩擦力 + 0.6 N」附近抖动 ±0.2 N
  const target = meterReadingN({ surfaceId: s.surface, weightCount: s.weightCount, mode: 'accel', zeroed: s.zeroed }) || 0
  const wobble = Math.sin(s.clock * 27) * 0.2 + Math.sin(s.clock * 43) * 0.1
  return Math.max(0, Math.min(SPRING.rangeN, roundToDiv(target + wobble) || 0))
}

function beginPull(s, mode) {
  s.bx = START_BX
  s.lastResult = null
  s.pull = { mode, t0: s.clock, dur: mode === 'steady' ? 2.0 : 0.62, from: START_BX, to: START_BX + TRAVEL }
  s.msg = mode === 'steady'
    ? '正在沿水平方向匀速直线拉动木块…观察指针是否稳定。'
    : '猛拉！注意示数是不是在乱跳、比匀速时大。'
}

/* ---------------- 器材小图标（侧栏） ---------------- */
function PartThumb({ kind, small }) {
  const H = small ? 24 : 34
  const common = { width: '100%', height: H, viewBox: '0 0 64 44', preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': true }
  if (kind === 'board') {
    return (
      <svg {...common}>
        <rect x="4" y="18" width="56" height="8" rx="1.5" fill="#b07a45" />
        <polygon points="9,18 60,18 64,12 13,12" fill="#d9a668" />
        <line x1="14" y1="15" x2="54" y2="15" stroke="#a8743e" strokeWidth="1" />
      </svg>
    )
  }
  if (kind === 'cotton') {
    return (
      <svg {...common}>
        <rect x="8" y="24" width="44" height="8" rx="2" fill="#7f97ab" />
        <polygon points="12,24 52,24 58,14 18,14" fill="#a8bfd1" />
        <line x1="22" y1="19" x2="46" y2="19" stroke="#fff" strokeOpacity="0.45" strokeWidth="1" />
      </svg>
    )
  }
  if (kind === 'towel') {
    return (
      <svg {...common}>
        <rect x="8" y="24" width="44" height="8" rx="2" fill="#c3843f" />
        <polygon points="12,24 52,24 58,14 18,14" fill="#efc184" />
        <polygon points="24,24 30,24 36,14 30,14" fill="#c67e36" />
        <polygon points="38,24 44,24 50,14 44,14" fill="#c67e36" />
      </svg>
    )
  }
  if (kind === 'block') {
    return (
      <svg {...common}>
        <polygon points="14,24 42,24 50,14 22,14" fill="#f4d9ab" />
        <polygon points="42,24 50,14 50,26 42,36" fill="#c8995f" />
        <rect x="14" y="24" width="28" height="12" fill="#e2bb82" />
        <circle cx="42" cy="30" r="2" fill="none" stroke="#7f8a96" strokeWidth="1.4" />
      </svg>
    )
  }
  if (kind === 'weights') {
    return (
      <svg {...common}>
        {[22, 42].map((cx) => (
          <g key={cx}>
            <circle cx={cx} cy="9" r="3.4" fill="none" stroke="#a8853a" strokeWidth="2" />
            <rect x={cx - 3} y="11" width="6" height="4" fill="#c9a548" />
            <rect x={cx - 8} y="14" width="16" height="14" rx="2" fill="#e0b552" />
            <rect x={cx - 5} y="15" width="3" height="12" fill="#f8e9ae" />
          </g>
        ))}
      </svg>
    )
  }
  return (
    <svg {...common}>
      <ellipse cx="60" cy="22" rx="3" ry="6" fill="none" stroke="#8f9aa6" strokeWidth="2" />
      <rect x="8" y="13" width="48" height="18" rx="4" fill="#1f7a6b" />
      <rect x="11" y="16" width="42" height="12" rx="2" fill="#fbfdfb" />
      <rect x="14" y="20" width="36" height="4" rx="1.6" fill="#1d2a2a" />
      <line x1="30" y1="17" x2="30" y2="27" stroke="#d5342a" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M8 22 L3 22 Q1 24 2 28" fill="none" stroke="#9aa5b0" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  )
}

export default function NbFrictionLab() {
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

      // 拉动动画
      if (s.pull) {
        const pl = s.pull
        const p = Math.min(1, (clock - pl.t0) / pl.dur)
        const ee = pl.mode === 'accel' ? p * p : easeInOut(p)
        s.bx = pl.from + (pl.to - pl.from) * ee
        if (p >= 1) {
          s.bx = pl.to
          if (pl.mode === 'ret') {
            if (pl.then) beginPull(s, pl.then)
            else s.pull = null
          } else if (pl.mode === 'steady') {
            s.pull = null
            const rec = makeRecord(s.surface, s.weightCount)
            s.lastResult = rec ? { ...rec, key: recordKey(s.surface, s.weightCount) } : null
            if (rec) {
              s.msg = `匀速直线拉动，示数稳定在 ${rec.frictionN.toFixed(1)} N。二力平衡 → 滑动摩擦力 f = ${rec.frictionN.toFixed(1)} N。点「记录这组数据」。`
            }
            dingSound()
          } else {
            s.pull = null
            s.lastResult = null
            s.jerkTried = true
            const r = meterReadingN({ surfaceId: s.surface, weightCount: s.weightCount, mode: 'accel', zeroed: true }) || 0
            const f = frictionN(s.surface, s.weightCount) || 0
            s.msg = `猛拉时木块做加速运动：拉力大于滑动摩擦力，示数冲到 ${r.toFixed(1)} N 还忽大忽小，不等于 ${f.toFixed(1)} N，不能当摩擦力读数。用「匀速拉动」重测。`
            tickSound()
          }
        }
      }
      s.reading = readingNow(s)

      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const sc = R.k * (R.dpr || 1)
      ctx.setTransform(sc, 0, 0, sc, canvas.width / 2, canvas.height / 2)
      drawScene(ctx, s, R.W, R.H, clock, compactRef.current)
      ctx.restore()

      const animating = !!s.pull
      const key = `${s.phase}|${ORDER.filter((k) => s.installed[k]).length}|${s.zeroed}|${s.surface}|${s.weightCount}|${s.records.length}|${s.concluded}|${s.lastResult ? s.lastResult.key : ''}|${animating ? Math.round((clock - s.pull.t0) * 12) : 0}|${s.msg}`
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

  /* ---------------- 操作 ---------------- */
  function installPart(key) {
    const s = S_.current
    if (s.phase !== 'build' || s.installed[key]) return
    const next = ORDER.find((k) => !s.installed[k])
    if (key !== next) {
      s.msg = `「${PART_INFO[key].name}」先等等：要先装「${PART_INFO[next].name}」（第 ${ORDER.indexOf(next) + 1} 个）。`
      bump()
      return
    }
    s.installed = { ...s.installed, [key]: true }
    s.msg = INSTALL_MSG[key]
    if (ORDER.every((k) => s.installed[k])) {
      s.phase = 'run'
      s.reading = SPRING.zeroErrN
    }
    unlockAudio()
    tickSound()
    bump()
  }

  function installNext() {
    const s = S_.current
    const next = ORDER.find((k) => !s.installed[k])
    if (next) installPart(next)
  }

  function finishZero() {
    const s = S_.current
    if (s.phase !== 'run' || s.zeroed || s.pull) return
    s.zeroed = true
    s.msg = '指针已对准 0 刻度 ✓。接着选接触面、加减砝码，再点「匀速拉动木块」。'
    unlockAudio()
    dingSound()
    bump()
  }

  function chooseSurface(id) {
    const s = S_.current
    if (s.phase !== 'run' || s.pull || !SURFACE_IDS.includes(id) || s.surface === id) return
    s.surface = id
    s.bx = START_BX
    s.lastResult = null
    s.msg = `接触面换成「${surfaceOf(id).name}」：上一次的读数作废，需要重新匀速拉动测一次。`
    unlockAudio()
    tickSound()
    bump()
  }

  function changeWeight(delta) {
    const s = S_.current
    if (s.phase !== 'run' || s.pull) return
    const n = s.weightCount + delta
    if (n < 0 || n > WEIGHT_MAX) return
    s.weightCount = n
    s.bx = START_BX
    s.lastResult = null
    s.msg = `木块上砝码 ${n} 个 → 压力 N = ${normalForceN(n).toFixed(1)} N：上一次的读数作废，重新匀速拉动测一次。`
    unlockAudio()
    tickSound()
    bump()
  }

  function startPull(mode) {
    const s = S_.current
    if (s.phase !== 'run' || s.pull) return
    if (!s.zeroed) {
      s.msg = '先调零：指针没有对准 0 刻度，测出的示数会偏大 0.2 N。'
      bump()
      return
    }
    unlockAudio()
    tickSound()
    s.concluded = false
    if (s.bx > START_BX + 0.5) {
      s.pull = { mode: 'ret', t0: s.clock, dur: 0.36, from: s.bx, to: START_BX, then: mode }
      s.msg = mode === 'steady' ? '木块回到起点，准备匀速拉动…' : '木块回到起点，准备猛拉…'
    } else {
      beginPull(s, mode)
    }
    bump()
  }

  function onRecord() {
    const s = S_.current
    if (s.phase !== 'run' || s.pull || !s.lastResult) return
    const key = `${s.lastResult.surfaceId}:${s.lastResult.weightCount}`
    if (s.records.some((r) => `${r.surfaceId}:${r.weightCount}` === key)) return
    const rec = makeRecord(s.lastResult.surfaceId, s.lastResult.weightCount)
    if (!rec) return
    s.records = [...s.records, rec]
    s.msg = `已记录：${rec.surfaceName}、压力 ${rec.pressureN.toFixed(1)} N → 滑动摩擦力 ${rec.frictionN.toFixed(1)} N（共 ${s.records.length} 组）。`
    s.concluded = false
    unlockAudio()
    dingSound()
    bump()
  }

  function onConclude() {
    const s = S_.current
    if (s.phase !== 'run' || s.pull) return
    const c = concludeFromRecords(s.records)
    s.concluded = true
    s.msg = c.done
      ? '两类对比都齐了：压力越大、接触面越粗糙，滑动摩擦力越大 ✓'
      : c.hint
    unlockAudio()
    if (c.done) dingSound(); else tickSound()
    bump()
  }

  function resetAll() {
    S_.current = initState()
    lastKey.current = ''
    bump()
  }

  /* 画布点击：点中「下一个器材」的虚线框即可装配 */
  function onClick(e) {
    const s = S_.current
    if (s.phase !== 'build') return
    const canvas = canvasRef.current
    if (!canvas) return
    const R = R_.current
    const next = ORDER.find((k) => !s.installed[k])
    if (!next) return
    const rect = canvas.getBoundingClientRect()
    const x = (e.clientX - rect.left - rect.width / 2) / R.k
    const y = (e.clientY - rect.top - rect.height / 2) / R.k
    const g = GHOSTS[next]
    if (x >= g.x && x <= g.x + g.w && y >= g.y && y <= g.y + g.h) installPart(next)
  }
  function onMove(e) {
    const s = S_.current
    const canvas = canvasRef.current
    if (!canvas) return
    let cursor = 'default'
    if (s.phase === 'build') {
      const next = ORDER.find((k) => !s.installed[k])
      if (next) {
        const R = R_.current
        const rect = canvas.getBoundingClientRect()
        const x = (e.clientX - rect.left - rect.width / 2) / R.k
        const y = (e.clientY - rect.top - rect.height / 2) / R.k
        const g = GHOSTS[next]
        if (x >= g.x && x <= g.x + g.w && y >= g.y && y <= g.y + g.h) cursor = 'pointer'
      }
    }
    canvas.style.cursor = cursor
  }

  /* ---------------- 渲染派生值 ---------------- */
  const s = S_.current
  const installedCount = ORDER.filter((k) => s.installed[k]).length
  const nextPart = ORDER.find((k) => !s.installed[k]) || null
  const N = normalForceN(s.weightCount) ?? 0
  const surf = surfaceOf(s.surface)
  const pulling = !!s.pull
  const pullMode = s.pull ? s.pull.mode : null
  const canPull = s.phase === 'run' && s.zeroed && !pulling
  const already = s.lastResult ? s.records.some((r) => r.surfaceId === s.lastResult.surfaceId && r.weightCount === s.lastResult.weightCount) : false
  const canRecord = s.phase === 'run' && !pulling && !!s.lastResult && !already
  const concl = concludeFromRecords(s.records)
  const compactSide = compact && !portrait

  let statusHeading = `装配器材 ${installedCount}/6`
  let stepTone = C_ORANGE
  if (s.phase === 'run') {
    if (!s.zeroed) { statusHeading = '第 1 步 · 测力计调零'; stepTone = C_RED }
    else if (pulling) { statusHeading = pullMode === 'steady' ? '正在匀速拉动…' : pullMode === 'accel' ? '加速猛拉（反例）' : '木块回位…'; stepTone = C_BLUE }
    else if (s.lastResult && !already) { statusHeading = '已读数 · 待记录'; stepTone = C_GREEN }
    else { statusHeading = '第 2 步 · 选条件 → 匀速拉动'; stepTone = C_BLUE }
  }

  let conclusionView
  if (!s.concluded) {
    conclusionView = {
      tone: 'hint', head: '结论区：',
      text: s.records.length === 0
        ? '先匀速拉动木块测出示数并记录。至少测 2 组不同压力 + 2 种接触面，才能用控制变量法下结论。'
        : `已记录 ${s.records.length} 组。${concl.hint || '两类对比都齐了，点「✓ 得出结论」。'}`,
    }
  } else if (concl.done) {
    conclusionView = {
      tone: 'ok', head: '结论：',
      text: `① ${concl.pressure.text}\n② ${concl.roughness.text}\n${concl.summary}（与接触面积、运动速度无关）`,
    }
  } else if (concl.pressure || concl.roughness) {
    conclusionView = {
      tone: 'part', head: '已得出一条结论：',
      text: `${concl.pressure ? `① ${concl.pressure.text}` : `① ${concl.roughness.text}`}\n还差一步：${concl.hint}`,
    }
  } else {
    conclusionView = { tone: 'hint', head: '还不能下结论：', text: concl.hint }
  }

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
            {s.phase === 'build' ? (compact ? '' : '点橙色「▶」按钮逐件装配') : (compact ? '调零 · 拉动 · 读数' : '调零 · 选面 · 加码 · 拉动 · 记录')}
          </span>
        </div>

        <div style={{ ...styles.palGrid, ...(compact ? { gap: 4 } : null) }}>
          {ORDER.map((k) => {
            const p = PART_INFO[k]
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
                title={`${p.name}：${p.tip}`}
              >
                <PartThumb kind={k} small={compactSide} />
                <span style={styles.palName}>{p.name}{on ? ' ✓' : ''}</span>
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
            ▶ {NEXT_BTN[nextPart || 'board']}
          </button>
        )}

        <div
          style={{ ...styles.statusBox, ...(compact ? { padding: '5px 7px', fontSize: 9.5, lineHeight: 1.5, gap: 1 } : null) }}
          data-role="status"
        >
          <b style={{ color: stepTone, fontSize: compact ? 10.5 : 11 }}>{statusHeading}</b>
          <span style={{ color: '#546E7A', lineHeight: 1.55 }}>{s.msg}</span>
        </div>

        {s.phase === 'run' && (
          <>
            {/* ① 调零 */}
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🧭 测力计调零</span>
                <b style={{ ...styles.ctlVal, color: s.zeroed ? C_GREEN : C_RED, fontFamily: MONO, ...(compact ? { fontSize: 10 } : null) }}>
                  {s.zeroed ? '✓ 已调零' : '指针偏 0.2 N'}
                </b>
              </div>
              {!s.zeroed ? (
                <button
                  type="button"
                  className="res-primary res-start"
                  data-act="zero"
                  disabled={pulling}
                  style={{ ...styles.actBtn, ...(compact ? { padding: '6px 4px', fontSize: 10.5 } : null) }}
                  onClick={finishZero}
                >
                  ↤ 指针调零（对准 0 刻度）
                </button>
              ) : (
                <div style={{ fontSize: compact ? 8.4 : 9, color: '#78909C', lineHeight: 1.45 }}>
                  使用前先调零；读数时视线正对指针，量程 5 N，分度 0.2 N。
                </div>
              )}
            </div>

            {/* ② 接触面 */}
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🟫 接触面（只改粗糙程度）</span>
                <b style={{ ...styles.ctlVal, color: C_ORANGE, fontFamily: MONO, ...(compact ? { fontSize: 10 } : null) }}>
                  μ≈{surf.mu.toFixed(2)}
                </b>
              </div>
              <div style={styles.btnRow}>
                {SURFACES.map((x) => {
                  const on = s.surface === x.id
                  return (
                    <button
                      key={x.id}
                      type="button"
                      data-surface={x.id}
                      className={`res-sample${on ? ' is-on' : ''}`}
                      disabled={pulling}
                      style={{ ...styles.surfBtn, ...(on ? styles.surfOn : null), ...(pulling ? styles.actBtnDim : null), ...(compact ? { fontSize: 9.4, padding: '4px 2px' } : null) }}
                      onClick={() => chooseSurface(x.id)}
                      title={`${x.name}：${x.note}`}
                    >
                      {x.name}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* ③ 砝码 */}
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🟡 砝码 → 改变压力</span>
                <b style={{ ...styles.ctlVal, color: C_BLUE, fontFamily: MONO, ...(compact ? { fontSize: 10 } : null) }}>
                  {s.weightCount} 个 · {N.toFixed(1)} N
                </b>
              </div>
              <div style={styles.btnRow}>
                <button
                  type="button"
                  className="res-ghost"
                  data-act="remove-weight"
                  disabled={pulling || s.weightCount <= 0}
                  style={{ ...styles.ghostBtn, flex: 1, ...((pulling || s.weightCount <= 0) ? styles.actBtnDim : null), ...(compact ? { padding: '6px 4px', fontSize: 10.5 } : null) }}
                  onClick={() => changeWeight(-1)}
                >
                  － 减砝码
                </button>
                <button
                  type="button"
                  className="res-ghost"
                  data-act="add-weight"
                  disabled={pulling || s.weightCount >= WEIGHT_MAX}
                  style={{ ...styles.ghostBtn, flex: 1, ...((pulling || s.weightCount >= WEIGHT_MAX) ? styles.actBtnDim : null), ...(compact ? { padding: '6px 4px', fontSize: 10.5 } : null) }}
                  onClick={() => changeWeight(1)}
                >
                  ＋ 加砝码
                </button>
              </div>
            </div>

            {/* ④ 拉动 */}
            <div style={styles.ctlBox}>
              <button
                type="button"
                className="res-primary res-start res-drive"
                data-act="pull"
                disabled={!canPull}
                style={{ ...styles.actBtn, ...(canPull ? null : styles.actBtnDim), ...(compact ? { padding: '6px 4px', fontSize: 10.8 } : null) }}
                onClick={() => startPull('steady')}
              >
                {pullMode === 'steady' ? '⏳ 匀速拉动中…' : '▶ 匀速拉动木块'}
              </button>
              <button
                type="button"
                className="res-ghost"
                data-act="pull-fast"
                disabled={!canPull}
                style={{ ...styles.ghostBtn, ...(canPull ? null : styles.actBtnDim), ...(compact ? { padding: '5px 4px', fontSize: 10 } : null) }}
                onClick={() => startPull('accel')}
                title="反例：加速猛拉时拉力大于滑动摩擦力，示数不稳定，不能当摩擦力读数"
              >
                {pullMode === 'accel' ? '⏳ 猛拉中…' : '⚡ 加速猛拉（反例）'}
              </button>
              <div style={{ fontSize: compact ? 8.4 : 9, color: '#78909C', lineHeight: 1.45 }}>
                沿水平方向<b style={{ color: '#455A64' }}>匀速直线</b>拉动，二力平衡 → 示数 = 滑动摩擦力
              </div>
            </div>

            <button
              type="button"
              className="res-primary res-start"
              data-act="record"
              disabled={!canRecord}
              style={{ ...styles.actBtn, ...(canRecord ? null : styles.actBtnDim), ...(compact ? { padding: '6px 4px', fontSize: 10.5 } : null) }}
              onClick={onRecord}
            >
              {pulling
                ? (pullMode === 'accel' ? '⏳ 加速猛拉不能记录' : '⏳ 正在拉动…')
                : already
                  ? '✓ 这组已记录'
                  : s.lastResult
                    ? `✓ 记录：${s.lastResult.surfaceName} ${s.lastResult.pressureN.toFixed(1)} N → ${s.lastResult.frictionN.toFixed(1)} N`
                    : '记录读数（先匀速拉动）'}
            </button>

            {/* 读数三格（与画布读数卡同源） */}
            <div style={styles.readRow}>
              {[
                { label: '测力计示数', value: `${s.reading.toFixed(1)} N`, color: C_RED },
                { label: '压力 N', value: `${N.toFixed(1)} N`, color: C_BLUE },
                { label: '滑动摩擦力 f', value: s.lastResult ? `${s.lastResult.frictionN.toFixed(1)} N` : '—', color: C_GREEN },
              ].map((c) => (
                <div key={c.label} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8.5 } : null) }}>
                  <span>{c.label}</span>
                  <b style={{ color: c.color, fontSize: compact ? 10 : 12, fontFamily: MONO }}>{c.value}</b>
                </div>
              ))}
            </div>

            {s.records.length > 0 && (
              <div style={styles.records} data-role="records">
                <div style={styles.recTitle}>📋 记录表（{s.records.length} 组）· 接触面 / 压力 / 摩擦力</div>
                {s.records.map((r) => (
                  <div key={`${r.surfaceId}:${r.weightCount}`} style={styles.recRow}>
                    <b style={{ color: C_BLUE }}>{r.surfaceName}</b>
                    <span> · 砝码 {r.weightCount} 个</span>
                    <span> · N = {r.pressureN.toFixed(1)} N</span>
                    <span> → <b style={{ color: C_GREEN, fontFamily: MONO }}>f = {r.frictionN.toFixed(1)} N</b></span>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              className="res-primary res-start res-drive"
              data-act="conclude"
              disabled={pulling}
              style={{ ...styles.actBtn, ...(pulling ? styles.actBtnDim : null), ...(compact ? { padding: '6px 4px', fontSize: 10.5 } : null) }}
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
                💡 <b>口径</b>：g 取 10 N/kg；木块 2.0 N（200 g），砝码每个 1.0 N（100 g）；条形盒测力计 5 N、分度 0.2 N。f = μN，μ：木板 0.40 / 棉布 0.60 / 毛巾 0.80 → 读数 0.8 / 1.2 / 1.6（木板）、1.2 / 1.8 / 2.4（棉布）、1.6 / 2.4 / 3.2 N（毛巾），全部落在 0.2 N 分度上。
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

function drawReadCards(ctx, s, reading, compact = false) {
  const N = normalForceN(s.weightCount) ?? 0
  const surfName = surfaceOf(s.surface)?.name || ''
  const carts = [
    {
      label: '弹簧测力计示数',
      value: `${reading.toFixed(1)} N`,
      sub: !s.zeroed ? '⚠ 未调零：指针偏 0.2 N' : s.lastResult ? '匀速读数保持 · 分度 0.2 N' : '量程 5 N · 分度 0.2 N',
      color: '#C62828',
      warn: !s.zeroed,
    },
    {
      label: '压力 N（木块对接触面）',
      value: `${N.toFixed(1)} N`,
      sub: `木块 2.0 N ＋ 砝码 ${s.weightCount}×1.0 N`,
      color: '#1565C0',
    },
    {
      label: '滑动摩擦力 f',
      value: s.lastResult ? `${s.lastResult.frictionN.toFixed(1)} N` : '—',
      sub: s.lastResult ? `${surfName} · 匀速直线读数` : '匀速拉动后才有效',
      color: '#2E7D32',
    },
  ]
  const w = 222
  const gap = 10
  const x0 = compact ? -288 : -(w * 3 + gap * 2) / 2 // 手机横屏：右移让开 SceneShell 左上角「动手任务」气泡
  const y = -228
  const h = 82
  carts.forEach((c, i) => {
    const x = x0 + i * (w + gap)
    card(ctx, x, y, w, h, { r: 12, fill: 'rgba(255,255,255,0.97)', stroke: c.warn ? '#F0A6A0' : '#DDE5ED', lw: 1.2 })
    // 左侧色条
    ctx.save()
    ctx.fillStyle = c.color
    rr(ctx, x + 1.5, y + 12, 4, h - 24, 2)
    ctx.fill()
    ctx.restore()
    txt(ctx, c.label, x + 14, y + 16, { color: '#607D8B', fs: 10, weight: 700 })
    txt(ctx, c.value, x + 13, y + 45, { color: c.color, fs: 26, weight: 900, font: MONO })
    txt(ctx, c.sub, x + 14, y + 69, { color: c.warn ? '#C62828' : '#78909C', fs: 8.8, weight: 700 })
  })
}

function drawBuildBanner(ctx, s, clock, compact = false) {
  const n = ORDER.filter((k) => s.installed[k]).length
  const next = ORDER.find((k) => !s.installed[k])
  const bx0 = compact ? -288 : -344 // 手机横屏：右移让开 SceneShell 左上角「动手任务」气泡
  const bw = compact ? 632 : 688
  card(ctx, bx0, -228, bw, 58, { r: 12 })
  txt(ctx, `🧰 按顺序装配器材（${n}/6）`, bx0 + 16, -208, { color: '#263238', fs: 15, weight: 800 })
  if (next) {
    const pulse = 0.6 + 0.4 * Math.sin(clock * 3.4)
    txt(ctx, `下一件：${PART_INFO[next].name} — ${PART_INFO[next].tip}`, bx0 + 16, -187, { color: `rgba(230,81,0,${0.75 + 0.25 * pulse})`, fs: 11.5, weight: 700 })
  }
}

/** 画布中部「教练横幅」：把当前该做什么 / 刚读到了什么，用大字说清楚（抖音字幕式） */
function drawCoachBanner(ctx, s) {
  const pulling = !!s.pull
  const mode = s.pull ? s.pull.mode : null
  const f = s.lastResult ? s.lastResult.frictionN : null
  const surfName = surfaceOf(s.surface)?.name || ''
  let title
  let sub
  let bg = 'rgba(255,255,255,0.95)'
  let stroke = '#DDE5ED'
  let color = '#37474F'
  if (!s.zeroed) {
    title = '第 1 步：给弹簧测力计调零'
    sub = '指针停在 0.2 N 没对准 0 刻度 —— 点右侧「↤ 指针调零」'
    bg = 'rgba(255,235,238,0.95)'; stroke = '#EF9A9A'; color = '#B71C1C'
  } else if (pulling && mode === 'steady') {
    title = '匀速直线拉动中…'
    sub = '二力平衡 → 弹簧测力计示数 = 滑动摩擦力 f'
    bg = 'rgba(227,242,253,0.95)'; stroke = '#90CAF9'; color = '#0D47A1'
  } else if (pulling && mode === 'accel') {
    title = '加速猛拉（反例）：拉力 ＞ 滑动摩擦力'
    sub = '木块在做加速运动，示数忽大忽小，不能当作摩擦力读数'
    bg = 'rgba(255,235,238,0.95)'; stroke = '#EF9A9A'; color = '#B71C1C'
  } else if (pulling) {
    title = '木块回到起点…'
    sub = '稍等，马上开始'
    bg = 'rgba(227,242,253,0.95)'; stroke = '#90CAF9'; color = '#0D47A1'
  } else if (f == null && s.jerkTried) {
    title = '猛拉 ≠ 摩擦力：示数忽大忽小，不能读数'
    sub = '木块加速运动 → 拉力大于滑动摩擦力，请重新点「▶ 匀速拉动木块」'
    bg = 'rgba(255,235,238,0.95)'; stroke = '#EF9A9A'; color = '#B71C1C'
  } else if (f != null) {
    const already = s.records.some((r) => r.surfaceId === s.lastResult.surfaceId && r.weightCount === s.lastResult.weightCount)
    title = `读数 F = ${f.toFixed(1)} N ＝ 滑动摩擦力 f = ${f.toFixed(1)} N`
    sub = already
      ? `已记录：${surfName} · 压力 ${s.lastResult.pressureN.toFixed(1)} N → f = ${f.toFixed(1)} N。换条件再测下一组`
      : `匀速直线 · 二力平衡 · 再点右侧「✓ 记录这组数据」`
    bg = 'rgba(232,245,233,0.95)'; stroke = '#81C784'; color = '#1B5E20'
  } else {
    title = '选条件 → 匀速拉动 → 读数 → 记录'
    sub = '只改一个量（压力 或 接触面粗糙程度），其余保持不变'
    bg = 'rgba(255,248,231,0.95)'; stroke = '#E6C37A'; color = '#8A5A00'
  }
  card(ctx, -238, -62, 476, 74, { r: 14, fill: bg, stroke, lw: 1.4 })
  txt(ctx, title, 0, -37, { color, fs: 15.5, weight: 900, align: 'center' })
  txt(ctx, sub, 0, -13, { color: '#546E7A', fs: 10.2, weight: 700, align: 'center' })
}

function drawScene(ctx, s, W, H, clock, compact = false) {
  drawFrictionRoom(ctx, W, H)
  const inst = s.installed
  const surf = s.surface
  const showStrip = inst.board && surf !== 'wood'

  // 1 桌边折叠布垫（始终可见；正在使用时压暗并标注）
  for (const id of ['cotton', 'towel']) {
    if (!inst[id]) continue
    const p = PAD[id]
    const inUse = surf === id
    drawFabricPad(ctx, p.cx, p.baseY, id, { dim: inUse })
    tagC(ctx, p.cx + 4, p.baseY - 34, id === 'cotton' ? '棉布' : '毛巾', {
      bg: inUse ? 'rgba(227,242,253,0.95)' : 'rgba(255,255,255,0.9)',
      stroke: inUse ? '#64B5F6' : '#CFD8DC',
      color: inUse ? '#0D47A1' : '#546E7A',
      fs: 8.4, h: 16, padX: 8,
    })
  }
  // 2 砝码：还没加到木块上的，立在桌面（未放大坐标）
  const onBlock = inst.block && inst.weights ? Math.min(WEIGHT_MAX, s.weightCount) : 0
  if (inst.weights) {
    for (let i = onBlock; i < WEIGHT_MAX; i++) {
      const [cx, by] = DESK_W[i]
      drawHookWeight(ctx, cx, by)
    }
  }

  // 3~9 放大后的实验台：木板 → 接触面 → 木块 → 砝码 → 细绳 → 测力计 → 手 → 箭头 → 浮签
  const g = benchGeom(s.bx, surf)
  const fTrue = frictionN(s.surface, s.weightCount) ?? 0
  withBench(ctx, (c) => {
    if (inst.board) drawBoard(c)
    if (showStrip) drawFabricStrip(c, surf)
    if (inst.block) drawBlock(c, { bx: s.bx, lift: g.lift })
    if (inst.block && onBlock > 0) {
      c.save()
      c.fillStyle = 'rgba(70,45,15,0.22)'
      for (let i = 0; i < onBlock; i++) {
        const cx = weightCx(g.topCx, onBlock, i)
        c.beginPath()
        c.ellipse(cx, weightBaseY(g.topCy) + 0.6, WEIGHT_R + 1.8, 3.6, 0, 0, Math.PI * 2)
        c.fill()
      }
      c.restore()
      for (let i = 0; i < onBlock; i++) {
        drawHookWeight(c, weightCx(g.topCx, onBlock, i), weightBaseY(g.topCy))
      }
    }
    if (inst.scale && inst.block) {
      c.save()
      c.strokeStyle = '#6b7280'
      c.lineWidth = 1.5
      c.lineCap = 'round'
      c.beginPath()
      c.moveTo(g.hookX + 1.5, g.hookY)
      c.quadraticCurveTo((g.hookX + g.scaleX - 7) / 2, g.hookY + 2.4, g.scaleX - 7.5, g.scaleCy + 3.5)
      c.stroke()
      c.restore()
      drawScale(c, g.scaleX, g.scaleCy, { reading: Math.max(0, Math.min(SPRING.rangeN, s.reading)) })
      drawHand(c, g.ringCx, g.scaleCy)
    }
    // 加速猛拉：速度线
    if (s.pull && s.pull.mode === 'accel') {
      c.save()
      c.strokeStyle = 'rgba(198,40,40,0.55)'
      c.lineWidth = 2
      c.lineCap = 'round'
      for (let i = 0; i < 3; i++) {
        const y = g.baseY - 6 - i * 7
        const x1 = s.bx - 36 - (i % 2) * 6
        c.beginPath()
        c.moveTo(x1 - 16 - i * 4, y)
        c.lineTo(x1, y)
        c.stroke()
      }
      c.restore()
    }
    // 受力箭头（匀速读数后或匀速拉动中；加速时 F > f 也画出）
    if (inst.scale && inst.block && (s.pull?.mode === 'steady' || s.pull?.mode === 'accel' || s.lastResult)) {
      drawForceArrows(c, { bx: s.bx, lift: g.lift, F: s.reading, f: fTrue, labels: true })
    }
    // 拉动状态浮签
    if (s.pull && s.pull.mode === 'steady') {
      tagC(c, s.bx + 4, 92, '匀速直线 · 二力平衡 F = f', { bg: 'rgba(232,245,233,0.96)', stroke: '#66BB6A', color: '#2E7D32', fs: 9.4, h: 19, padX: 9 })
    } else if (s.pull && s.pull.mode === 'accel') {
      tagC(c, s.bx + 4, 92, '加速猛拉 · 拉力 > 滑动摩擦力', { bg: 'rgba(255,235,238,0.96)', stroke: '#EF9A9A', color: '#C62828', fs: 9.4, h: 19, padX: 9 })
    }
  })

  // 10 装配阶段：下一个器材的虚线框 / 运行阶段：读数卡 + 工况签 + 教练横幅
  if (s.phase === 'build') {
    drawBuildBanner(ctx, s, clock, compact)
    const next = ORDER.find((k) => !inst[k])
    if (next) {
      const gh = GHOSTS[next]
      drawGhost(ctx, gh.x, gh.y, gh.w, gh.h, gh.txt, clock, ORDER.indexOf(next))
    }
  } else {
    drawReadCards(ctx, s, s.reading, compact)
    // 工况浮签
    const surfName = surfaceOf(surf)?.name || ''
    tagC(ctx, 0, -130, `接触面：${surfName} · 砝码 ${s.weightCount} 个 · 压力 ${(normalForceN(s.weightCount) ?? 0).toFixed(1)} N`, {
      bg: 'rgba(255,248,231,0.96)', stroke: '#E6C37A', color: '#8A5A00', fs: 9.6, h: 20, padX: 12,
    })
    drawCoachBanner(ctx, s)
  }
}

const styles = {
  wrap: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#F8FAFC' },
  wrapStack: { flexDirection: 'column' },
  pane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },
  paneStack: { flex: '0 0 auto', height: '42vh', minHeight: 240 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvas: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 12, background: '#F4F8FC', touchAction: 'manipulation', cursor: 'default' },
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
  btnRow: { display: 'flex', gap: 5 },
  actBtn: {
    width: '100%', borderWidth: 1.5, borderStyle: 'solid', borderColor: '#FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8,
    padding: '8px 4px', fontSize: 11.6, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', lineHeight: 1.3,
  },
  ghostBtn: {
    borderWidth: 1.5, borderStyle: 'solid', borderColor: '#90A4AE', background: '#ECEFF1', color: '#455A64', borderRadius: 8,
    padding: '8px 4px', fontSize: 11, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit',
  },
  surfBtn: {
    flex: 1, border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 8, padding: '6px 4px', fontSize: 11,
    fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit',
  },
  surfOn: { border: '1.5px solid #00897B', background: '#E0F2F1', color: '#00695C', fontWeight: 800 },
  actBtnDim: { opacity: 0.55, cursor: 'default' },
  readRow: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 },
  readCard: { display: 'flex', flexDirection: 'column', gap: 2, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '4px 6px', fontSize: 9.5, color: '#78909C', minWidth: 0 },
  records: { display: 'flex', flexDirection: 'column', gap: 3, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '5px 7px', fontSize: 9.6, color: '#455A64', lineHeight: 1.5, fontFamily: MONO },
  recTitle: { fontWeight: 800, color: '#37474F', fontSize: 10, fontFamily: 'inherit' },
  recRow: { borderTop: '1px dashed #E0E7EE', paddingTop: 3 },
  tipBox: { fontSize: 10, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8, padding: '5px 8px', lineHeight: 1.55 },
  conclusion: { borderRadius: 8, padding: '6px 8px', fontSize: 10.2, lineHeight: 1.6, whiteSpace: 'pre-wrap' },
  concOk: { background: '#F1F8E9', border: '1px solid #A5D6A7', color: '#33691E' },
  concPart: { background: '#FFF8E1', border: '1px solid #FFE082', color: '#6A4A12' },
  concHint: { background: '#F8FAFC', border: '1px solid #DDE5ED', color: '#546E7A' },
  resetBtn: { width: '100%', border: '1px solid #CFD8DC', background: '#fff', color: '#546E7A', borderRadius: 8, padding: '6px 6px', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0 },
}