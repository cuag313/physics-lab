/**
 * NbLiquidPressureLab.jsx — Tab2「自己动手」：探究液体内部压强（U形管压强计）· 写实实验台
 * 对标：NOBOOK「探究液体压强的特点」（煤油/水/盐水三烧杯 + 红色 U 形管压强计 + 探头换向）
 *       + 帧理 SVG（读数卡常驻）+ 人教版 9.2 微小压强计实验
 * 六段式：装（4 件按序装配）→ 检（轻按橡皮膜查气密性）→ 调（选液体 / 深度滑块 / 橡皮膜朝向）
 *         → 探（探头浸入，U 形管液面差实时变化）→ 读（四张读数卡 + 记录表）→ 结（按记录自动推断三类结论）
 * 物理口径统一来自 liquidPressureModel.js；画法统一来自 liquidPressureRig.js（PPC = 9 px/cm，1:1 实物折算）。
 */
import React, { useEffect, useRef, useState } from 'react'
import {
  LIQUIDS, liquidOf, DIRS, dirOf, clampDepth, DEPTH_MAX_CM, DEPTH_STEP_CM,
  pressurePa, manometerDiffCm, formatPa, formatCm,
  makeRecord, findRecord, concludeFromRecords,
} from './liquidPressureModel'
import {
  drawLiquidRoom, drawDepthRuler, drawBeakerGlass, drawManometer, drawProbe, drawHose, drawLiquidBench,
  HOSE_JOINT, WATER_Y, BEAKER_X,
} from './liquidPressureRig'
import { drawGhost, card, tagC, txt } from './densityRig'

const MONO = 'Consolas, "Courier New", monospace'
const C_RED = '#C62828'
const C_BLUE = '#1565C0'
const C_TEAL = '#00695C'
const C_PURPLE = '#6A1B9A'
const C_ORANGE = '#E65100'
const C_GREEN = '#2E7D32'

const ORDER = ['beaker', 'manometer', 'probe', 'ruler']
const PART_INFO = {
  beaker: { name: '烧杯', tip: '500 mL（Ø8.5×11 cm），盛 8.5 cm 深液体' },
  manometer: { name: '压强计', tip: 'U形管内装染红的水，刻度板 ±15 cm、每小格 5 mm' },
  probe: { name: '探头', tip: '金属盒 Ø3.4 cm，端面蒙红色橡皮膜，经软管接左管' },
  ruler: { name: '直尺', tip: '立在烧杯左侧，量液面到橡皮膜的深度 h' },
}
const NEXT_BTN = {
  beaker: '放好烧杯', manometer: '立好压强计', probe: '接好探头', ruler: '立好直尺',
}
const INSTALL_MSG = {
  beaker: '烧杯（500 mL，Ø8.5×11 cm）已放好，里面盛有 8.5 cm 深的液体。液体的压强看不见，要靠压强计「转换」出来。',
  manometer: 'U形管压强计已立好：刻度板 ±15 cm（每小格 5 mm），管内装染红的水，现在两管液面相平（0 刻度）。左管连探头、右管开口通大气。',
  probe: '探头（金属盒 + 红色橡皮膜）已接好：软管把橡皮膜上方的空气封在金属盒与左管之间（密闭）。橡皮膜受压 → 封闭空气挤压红水 → 左管下降、右管上升。',
  ruler: '直尺立在烧杯左侧（0 刻度在桌面）。四件齐了！下一步：先轻按橡皮膜检查气密性。',
}
const INIT_MSG = '按顺序装配：① 烧杯 → ② U形管压强计 → ③ 探头（金属盒+橡皮膜+软管）→ ④ 直尺。点橙色按钮，或直接点画布上亮着的虚线框。'
const SEAL_DIFF_CM = 2.0 // 气密性检查时轻按橡皮膜产生的液面差（示意）

/* 虚线框位置（画布世界坐标） */
const GHOSTS = {
  beaker: { x: -208, y: 104, w: 88, h: 108, txt: '① 烧杯' },
  manometer: { x: 116, y: -170, w: 68, h: 356, txt: '② 压强计' },
  probe: { x: -190, y: 92, w: 50, h: 34, txt: '③ 探头' },
  ruler: { x: -230, y: 104, w: 29, h: 108, txt: '④ 直尺' },
}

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
    installed: { beaker: false, manometer: false, probe: false, ruler: false },
    airtight: false,
    check: null, // { t0, dur, press, seal }
    liquid: 'water',
    pendingLiquid: null,
    depthCm: 0, // 目标深度
    depthCur: 0, // 画面中的探头深度（动画）
    diffCur: 0, // 画面中的液面差（缓动）
    dirId: 'down',
    records: [],
    concluded: false,
    clock: 0,
    lastT: 0,
    msg: INIT_MSG,
  }
}

const DEPTH_PRESETS = (() => {
  const arr = []
  for (let v = 0; v <= DEPTH_MAX_CM + 1e-9; v += DEPTH_STEP_CM) arr.push(Math.round(v * 10) / 10)
  return arr
})()

/* ---------------- 器材小图标（侧栏） ---------------- */
function PartThumb({ kind, small }) {
  const H = small ? 24 : 34
  const common = { width: '100%', height: H, viewBox: '0 0 64 44', preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': true }
  if (kind === 'beaker') {
    return (
      <svg {...common}>
        <path d="M18 8 H46 V35 Q46 38 43 38 H21 Q18 38 18 35 Z" fill="#e8f5fd" stroke="#7fa6bd" strokeWidth="1.6" />
        <path d="M20 21 H44 V35 Q44 37 42 37 H22 Q20 37 20 35 Z" fill="#7cc4f0" opacity="0.75" />
        <ellipse cx="32" cy="21" rx="12" ry="2.2" fill="#b3ddf7" />
        {[25, 29, 33].map((y, i) => (
          <line key={y} x1="38" y1={y} x2={i === 1 ? 41.5 : 43} y2={y} stroke="#3b5a6e" strokeWidth="1.1" />
        ))}
      </svg>
    )
  }
  if (kind === 'manometer') {
    return (
      <svg {...common}>
        <rect x="22" y="3" width="20" height="38" rx="2.4" fill="#fffcf0" stroke="#c2ae86" strokeWidth="1.3" />
        {[8, 12, 16, 20, 24, 28, 32, 36].map((y) => (
          <line key={y} x1="23.5" y1={y} x2="26.5" y2={y} stroke="#6d4c41" strokeWidth="0.8" />
        ))}
        <path d="M28.5 10 V32 Q28.5 36 32 36 Q35.5 36 35.5 32 V8" fill="none" stroke="#e53935" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    )
  }
  if (kind === 'probe') {
    return (
      <svg {...common}>
        <path d="M16 20 H8 Q3 20 3 13 V7" fill="none" stroke="#c0703f" strokeWidth="3" strokeLinecap="round" />
        <rect x="15" y="12.5" width="20" height="15" rx="2.5" fill="#cfd8dc" stroke="#6e828e" strokeWidth="1.3" />
        <ellipse cx="35" cy="20" rx="3" ry="7.5" fill="#eef3f6" stroke="#6e828e" strokeWidth="1" />
        <path d="M41 12.8 Q45.5 20 41 27.2 Z" fill="#e53935" stroke="#8e1b1b" strokeWidth="1" />
      </svg>
    )
  }
  return (
    <svg {...common}>
      <rect x="24" y="3" width="16" height="38" rx="2" fill="#fdf9ee" stroke="#b7a582" strokeWidth="1.4" />
      {[8, 13, 18, 23, 28, 33, 38].map((y, i) => (
        <g key={y}>
          <line x1="40" y1={y} x2={i % 2 === 0 ? 31 : 35} y2={y} stroke="#37474f" strokeWidth="1.2" />
          {i % 2 === 0 && <text x="33.2" y={y + 1.6} fontSize="4.8" fill="#37474f" textAnchor="middle" fontWeight="700">{1 + i / 2}</text>}
        </g>
      ))}
    </svg>
  )
}

function wrapLines(ctx, text, maxW) {
  const lines = []
  let cur = ''
  for (const ch of text) {
    const test = cur + ch
    if (ctx.measureText(test).width > maxW && cur) {
      lines.push(cur)
      cur = ch
    } else {
      cur = test
    }
  }
  if (cur) lines.push(cur)
  return lines.slice(0, 4)
}

export default function NbLiquidPressureLab() {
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

      if (s.phase === 'check' && s.check) {
        const a = s.check
        const p = Math.min(1, (clock - a.t0) / a.dur)
        if (p < 0.42) {
          const k = easeInOut(p / 0.42)
          a.press = k
          a.seal = SEAL_DIFF_CM * k
        } else if (p < 0.6) {
          a.press = 1
          a.seal = SEAL_DIFF_CM
        } else {
          const k = 1 - easeInOut((p - 0.6) / 0.4)
          a.press = k
          a.seal = SEAL_DIFF_CM * k
        }
        if (p >= 1) {
          s.check = null
          s.airtight = true
          s.phase = 'run'
          s.depthCm = 0
          s.depthCur = 0
          s.diffCur = 0
          s.msg = '气密性良好 ✓：按压时两管出现高度差，松手后回到相平。现在拖动滑块把探头浸入液体，看 U 形管液面差。'
          dingSound()
        }
      } else if (s.phase === 'run') {
        if (s.depthCur !== s.depthCm) {
          const step = 10 * dt // cm/s
          const dif = s.depthCm - s.depthCur
          s.depthCur = Math.abs(dif) <= step ? s.depthCm : Math.round((s.depthCur + Math.sign(dif) * step) * 1000) / 1000
        }
        if (s.depthCur === 0 && s.pendingLiquid) {
          s.liquid = s.pendingLiquid
          s.pendingLiquid = null
        }
        const tgt = manometerDiffCm(s.liquid, s.depthCur) ?? 0
        s.diffCur += (tgt - s.diffCur) * (1 - Math.exp(-dt * 16))
        if (Math.abs(tgt - s.diffCur) < 0.004) s.diffCur = tgt
      }

      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const sc = R.k * (R.dpr || 1)
      ctx.setTransform(sc, 0, 0, sc, canvas.width / 2, canvas.height / 2)
      drawScene(ctx, s, R.W, R.H, clock, compactRef.current)
      ctx.restore()

      const tgtNow = manometerDiffCm(s.liquid, s.depthCur) ?? 0
      const settledNow = s.phase === 'run' && s.airtight && s.depthCur === s.depthCm && Math.abs(s.diffCur - tgtNow) < 0.04
      const key = `${s.phase}|${ORDER.filter((k) => s.installed[k]).length}|${s.liquid}|${s.pendingLiquid || ''}|${s.depthCm}|${s.depthCur === s.depthCm ? 'S' : 'M'}|${settledNow ? 1 : 0}|${s.dirId}|${s.records.length}|${s.concluded}|${s.check ? Math.round((s.check.seal || 0) * 10) : ''}|${s.msg}`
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
      s.phase = 'check'
      s.msg = '四件齐了！先检查气密性：点「👉 轻按橡皮膜」，看 U 形管两管液面是否出现高度差、松手后是否回到相平。'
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

  function startCheck() {
    const s = S_.current
    if (s.phase !== 'check' || s.check) return
    s.check = { t0: s.clock, dur: 1.7, press: 0, seal: 0 }
    s.msg = '轻按橡皮膜：膜向内凹 → 封闭空气被压缩 → 左管（连探头）液面下降、右管（开口）液面上升…松手看是否回到相平。'
    unlockAudio()
    tickSound()
    bump()
  }

  function changeLiquid(id) {
    const s = S_.current
    if (s.phase !== 'run' || !liquidOf(id)) return
    if (id === s.liquid && !s.pendingLiquid) return
    if (s.depthCur > 0) {
      s.pendingLiquid = id
      s.depthCm = 0
      s.concluded = false
      s.msg = `换液体前先把探头提出水面（不能把探头留在液体里直接换）…提出来后再倒入「${liquidOf(id).name}」，这样才能保证「同一深度、同一朝向，只改液体密度」。`
    } else {
      s.pendingLiquid = null
      s.liquid = id
      s.concluded = false
      const l = liquidOf(id)
      s.msg = `换成「${l.name}」（ρ = ${(l.rho / 1000).toFixed(1)}×10³ kg/m³）。把探头浸到与其他液体相同的深度（例如 4.0 cm、朝下），比较 Δh。`
    }
    unlockAudio()
    tickSound()
    bump()
  }

  function changeDepth(v) {
    const s = S_.current
    if (s.phase !== 'run') return
    const h = clampDepth(v)
    if (s.pendingLiquid) {
      s.liquid = s.pendingLiquid
      s.pendingLiquid = null
    }
    if (h === s.depthCm && s.depthCur !== s.depthCm) return
    s.depthCm = h
    s.concluded = false
    if (h <= 0) {
      s.msg = '探头未浸入液体：橡皮膜不受液体压强，U 形管两管液面相平（Δh = 0）。'
    } else {
      const l = liquidOf(s.liquid)
      const p = pressurePa(s.liquid, h)
      const diff = manometerDiffCm(s.liquid, h)
      s.msg = `${l.name}，深度 h = ${formatCm(h)}：p = ρgh = ${l.rho}×10×${(h / 100).toFixed(3)} = ${formatPa(p)} → Δh = p/(ρ水·g) = ${formatCm(diff)}（左管降 ${(diff / 2).toFixed(1)} cm、右管升 ${(diff / 2).toFixed(1)} cm）。`
    }
    unlockAudio()
    tickSound()
    bump()
  }

  function changeDir(id) {
    const s = S_.current
    if (s.phase !== 'run' || !dirOf(id) || s.dirId === id) return
    s.dirId = id
    s.concluded = false
    const d = dirOf(id)
    if (s.depthCm > 0) {
      const diff = manometerDiffCm(s.liquid, s.depthCm)
      s.msg = `橡皮膜改为「${d.name}」：同一液体、同一深度 ${formatCm(s.depthCm)}，Δh 仍是 ${formatCm(diff)} → 液体内部向各个方向的压强相等（记录一次来对比）。`
    } else {
      s.msg = `橡皮膜改为「${d.name}」。把探头浸入液体，看同一深度不同朝向的 Δh。`
    }
    unlockAudio()
    tickSound()
    bump()
  }

  function currentRec() {
    const s = S_.current
    if (s.phase !== 'run' || s.depthCm <= 0) return null
    return makeRecord(s.liquid, s.depthCm, s.dirId)
  }

  function onRecord() {
    const s = S_.current
    if (s.phase !== 'run' || s.depthCur !== s.depthCm) return
    const rec = currentRec()
    if (!rec) return
    if (s.records.some((r) => r.key === rec.key)) return
    s.records = [...s.records, rec]
    s.concluded = false
    const p = pressurePa(rec.liquidId, rec.depthCm)
    s.msg = `已记录：${rec.liquidName} · h = ${formatCm(rec.depthCm)} · ${rec.dirName} → p = ${formatPa(p)}，Δh = ${formatCm(rec.diffCm)}（共 ${s.records.length} 组）。`
    unlockAudio()
    dingSound()
    bump()
  }

  function onConclude() {
    const s = S_.current
    if (s.phase !== 'run' || s.depthCur !== s.depthCm) return
    const c = concludeFromRecords(s.records)
    s.concluded = true
    s.msg = c.done
      ? `三类对比都齐了：${c.depthText}；${c.dirText}；${c.densityText}。由 p = ρgh 知：液体内部压强只与深度和液体密度有关 ✓`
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
  const l = liquidOf(s.liquid)
  const d = dirOf(s.dirId)
  const moving = s.phase === 'run' && s.depthCur !== s.depthCm
  const checked = s.phase === 'run' && s.airtight
  const targetDiff = s.phase === 'run' ? (manometerDiffCm(s.liquid, s.depthCur) ?? 0) : 0
  const settled = checked && !moving && Math.abs(s.diffCur - targetDiff) < 0.04
  const immersed = settled && s.depthCm > 0
  const p = immersed ? pressurePa(s.liquid, s.depthCm) : null
  const diff = immersed ? manometerDiffCm(s.liquid, s.depthCm) : null
  const rec = immersed ? currentRec() : null
  const already = rec ? !!findRecord(s.records, rec.liquidId, rec.depthCm, rec.dirId) : false
  const canRecord = checked && immersed && !!rec && !already
  const concl = concludeFromRecords(s.records)

  let statusHeading = `装配器材 ${installedCount}/4`
  let stepTone = C_ORANGE
  if (s.phase === 'check') {
    statusHeading = s.check ? '检查气密性 · 轻按橡皮膜…' : '检查气密性'
    stepTone = C_BLUE
  } else if (s.phase === 'run') {
    if (moving) { statusHeading = '探头移动中…'; stepTone = C_BLUE }
    else if (s.depthCm <= 0) { statusHeading = '第 1 步 · 把探头浸入液体'; stepTone = C_BLUE }
    else if (immersed && rec && !already) { statusHeading = '已读数 · 待记录'; stepTone = C_GREEN }
    else { statusHeading = '第 2 步 · 换条件对比 → 读数 → 记录'; stepTone = C_BLUE }
  }

  let conclusionView
  if (!s.concluded) {
    conclusionView = {
      tone: 'hint', head: '结论区：',
      text: s.records.length === 0
        ? '先记录数据。要下三类结论：① 同种液体、同一朝向，换 2 个以上深度；② 同一液体、同一深度，换 2 个以上朝向；③ 同一深度、同一朝向，换 2 种以上液体。'
        : `已记录 ${s.records.length} 组。${concl.hint || '三类对比都齐了，点「✓ 得出结论」。'}`,
    }
  } else if (concl.done) {
    conclusionView = {
      tone: 'ok', head: '结论：',
      text: `① ${concl.depthText}\n② ${concl.dirText}\n③ ${concl.densityText}\n${concl.summary}`,
    }
  } else if (concl.depthOk || concl.dirOk || concl.densityOk) {
    const lines = []
    if (concl.depthOk) lines.push(`✓ ${concl.depthText}`)
    if (concl.dirOk) lines.push(`✓ ${concl.dirText}`)
    if (concl.densityOk) lines.push(`✓ ${concl.densityText}`)
    conclusionView = {
      tone: 'part', head: '已得出部分结论：',
      text: `${lines.join('\n')}\n${concl.hint}`,
    }
  } else {
    conclusionView = { tone: 'hint', head: '还不能下结论：', text: concl.hint }
  }

  const readCards = [
    { label: '深度 h（液面→橡皮膜）', value: immersed ? formatCm(s.depthCm) : '—', color: C_BLUE },
    { label: '液体密度 ρ', value: `${(l.rho / 1000).toFixed(1)}×10³ kg/m³`, color: C_TEAL },
    { label: '压强 p = ρgh', value: immersed ? formatPa(p) : '—', color: C_PURPLE },
    { label: '液面高度差 Δh', value: immersed ? formatCm(diff) : '—', color: C_RED },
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
            {s.phase === 'build' ? (compact ? '' : '点橙色「▶」按钮逐件装配') : s.phase === 'check' ? '查气密 → 浸探头 → 读数' : (compact ? '换液 · 调深 · 换向 · 记录' : '换液 · 调深 · 换向 · 读数 · 记录')}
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
            ▶ {NEXT_BTN[nextPart || 'beaker']}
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
              <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🔎 检查气密性（用前必查）</span>
            </div>
            <button
              type="button"
              className="res-primary res-start res-drive"
              data-act="check"
              disabled={!!s.check}
              style={{ ...styles.actBtn, ...(s.check ? styles.actBtnDim : { borderColor: '#1E88E5', background: '#E3F2FD', color: '#0D47A1' }), ...(compact ? { padding: '6px 4px', fontSize: 10.8 } : null) }}
              onClick={startCheck}
            >
              {s.check ? '⏳ 正在按压 / 松开…看 U 形管液面' : '👉 轻按橡皮膜（检查气密性）'}
            </button>
            <div style={{ fontSize: compact ? 8.4 : 8.8, color: '#78909C', lineHeight: 1.45 }}>
              轻按橡皮膜 → 封闭空气被压 → <b style={{ color: '#C62828' }}>左管下降、右管上升</b>出现 Δh；松手后<b style={{ color: '#2E7D32' }}>回到相平</b> → 装置不漏气，才能做实验。
            </div>
          </div>
        )}

        {checked && (
          <>
            {/* ① 液体 → 密度 */}
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🧪 液体（只改密度）</span>
                <b style={{ ...styles.ctlVal, color: C_TEAL, fontFamily: MONO, ...(compact ? { fontSize: 10 } : null) }}>
                  ρ = {(l.rho / 1000).toFixed(1)}×10³ kg/m³
                </b>
              </div>
              <div style={styles.btnRow}>
                {LIQUIDS.map((x) => {
                  const on = s.liquid === x.id || s.pendingLiquid === x.id
                  return (
                    <button
                      key={x.id}
                      type="button"
                      data-liquid={x.id}
                      className={`res-sample${on ? ' is-on' : ''}`}
                      style={{ ...styles.surfBtn, ...(on ? styles.surfOn : null), ...(compact ? { fontSize: 9.4, padding: '4px 2px' } : null) }}
                      onClick={() => changeLiquid(x.id)}
                      title={`${x.name}：ρ = ${(x.rho / 1000).toFixed(1)}×10³ kg/m³`}
                    >
                      {x.name}<span style={{ fontWeight: 600, opacity: 0.75, fontSize: compact ? 8 : 9 }}> {(x.rho / 1000).toFixed(1)}</span>
                    </button>
                  )
                })}
              </div>
              <div style={{ fontSize: compact ? 8.2 : 8.8, color: '#78909C', lineHeight: 1.4 }}>
                换液体时探头会先自动提出水面（保证「只改液体密度」）
              </div>
            </div>

            {/* ② 深度 */}
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>📏 深度 h（只改深度）</span>
                <b style={{ ...styles.ctlVal, color: C_BLUE, fontFamily: MONO, ...(compact ? { fontSize: 10 } : null) }}>
                  h = {formatCm(s.depthCm)}
                </b>
              </div>
              <div style={styles.btnRow}>
                <button
                  type="button"
                  className="res-ghost"
                  data-act="depth-up"
                  disabled={s.depthCm <= 0}
                  style={{ ...styles.ghostBtn, flex: '0 0 auto', padding: compact ? '4px 8px' : '5px 10px', ...(s.depthCm <= 0 ? styles.actBtnDim : null), ...(compact ? { fontSize: 10.5 } : null) }}
                  onClick={() => changeDepth(s.depthCm - DEPTH_STEP_CM)}
                  title="提起探头 0.5 cm"
                >
                  ▲ 提起
                </button>
                <input
                  type="range"
                  data-act="depth"
                  aria-label="探头深度 h（cm）"
                  min={0}
                  max={DEPTH_MAX_CM}
                  step={DEPTH_STEP_CM}
                  value={s.depthCm}
                  list="lp-depth-ticks"
                  onChange={(e) => changeDepth(Number(e.target.value))}
                  style={styles.slider}
                />
                <button
                  type="button"
                  className="res-ghost"
                  data-act="depth-down"
                  disabled={s.depthCm >= DEPTH_MAX_CM}
                  style={{ ...styles.ghostBtn, flex: '0 0 auto', padding: compact ? '4px 8px' : '5px 10px', ...(s.depthCm >= DEPTH_MAX_CM ? styles.actBtnDim : null), ...(compact ? { fontSize: 10.5 } : null) }}
                  onClick={() => changeDepth(s.depthCm + DEPTH_STEP_CM)}
                  title="下放探头 0.5 cm"
                >
                  下放 ▼
                </button>
                <datalist id="lp-depth-ticks">
                  {DEPTH_PRESETS.filter((v) => Math.round(v * 2) % 2 === 0).map((v) => <option key={v} value={v} />)}
                </datalist>
              </div>
              <div style={{ fontSize: compact ? 8.2 : 8.8, color: '#78909C', lineHeight: 1.4 }}>
                深度 h = 橡皮膜中心到液面的竖直距离（0–6.0 cm）；拖到 0 探头提出水面
              </div>
            </div>

            {/* ③ 朝向 */}
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🔄 橡皮膜朝向（只改方向）</span>
                <b style={{ ...styles.ctlVal, color: C_ORANGE, fontFamily: MONO, ...(compact ? { fontSize: 10 } : null) }}>
                  {d.name}
                </b>
              </div>
              <div style={styles.btnRow}>
                {DIRS.map((x) => {
                  const on = s.dirId === x.id
                  return (
                    <button
                      key={x.id}
                      type="button"
                      data-dir={x.id}
                      className={`res-sample${on ? ' is-on' : ''}`}
                      style={{ ...styles.surfBtn, ...(on ? styles.surfOn : null), ...(compact ? { fontSize: 9.4, padding: '4px 2px' } : null) }}
                      onClick={() => changeDir(x.id)}
                      title={x.hint}
                    >
                      {x.name}
                    </button>
                  )
                })}
              </div>
              <div style={{ fontSize: compact ? 8.2 : 8.8, color: '#78909C', lineHeight: 1.4 }}>
                同一深度只改朝向：Δh 不变 → 向各个方向压强相等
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
              {moving || !settled
                ? '⏳ 等液面稳定后再记录'
                : already
                  ? '✓ 这组已记录'
                  : rec
                    ? `✓ 记录：${rec.liquidName} ${rec.depthCm.toFixed(1)} cm ${rec.dirName} → ${formatPa(rec.pressurePa)}`
                    : '记录读数（先把探头浸入液体）'}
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
                <div style={styles.recTitle}>📋 记录表（{s.records.length} 组）· 液体 / 深度 / 朝向 / 压强 / Δh</div>
                {s.records.map((r) => (
                  <div key={r.key} style={styles.recRow}>
                    <b style={{ color: C_TEAL }}>{r.liquidName}</b>
                    <span> · h = {r.depthCm.toFixed(1)} cm</span>
                    <span> · {r.dirName}</span>
                    <span> · <b style={{ color: C_PURPLE, fontFamily: MONO }}>p = {formatPa(r.pressurePa)}</b></span>
                    <span> · Δh = {formatCm(r.diffCm)}</span>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              className="res-primary res-start res-drive"
              data-act="conclude"
              disabled={moving}
              style={{ ...styles.actBtn, ...(moving ? styles.actBtnDim : null), ...(compact ? { padding: '6px 4px', fontSize: 10.5 } : null) }}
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
                💡 <b>口径</b>：g 取 10 N/kg；U 形管内装<b>染红的水</b>（ρ = 1.0×10³ kg/m³），不是水银。橡皮膜受压 → 左管（连探头）下降 Δh/2、右管（开口）上升 Δh/2。p = ρgh（h 用 m）：<b>水</b> 200 Pa/cm、<b>盐水</b>（1.1×10³）220 Pa/cm、<b>酒精</b>（0.8×10³）160 Pa/cm；Δh = p/(ρ水·g) = (ρ液/ρ水)·h：水 = h、盐水 = 1.1h、酒精 = 0.8h。例：水 h = 4.0 cm → p = 400 Pa、Δh = 4.0 cm（左降 2.0、右升 2.0）。最大读数 Δh = 盐水 6.0 cm → 6.6 cm（刻度板 ±15 cm 内 ✓）。忽略空气压缩与橡皮膜弹力（理想模型）；同一支压强计，Δh 越大压强越大。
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
  const l = liquidOf(s.liquid)
  const moving = s.depthCur !== s.depthCm
  const targetDiff = manometerDiffCm(s.liquid, s.depthCur) ?? 0
  const settled = s.phase === 'run' && !moving && Math.abs(s.diffCur - targetDiff) < 0.04
  const immersed = settled && s.depthCm > 0
  const p = pressurePa(s.liquid, s.depthCm)
  const diff = manometerDiffCm(s.liquid, s.depthCm)
  const w = 163
  const gap = 9
  const h = 68
  const y = -236
  const x0 = compact ? -288 : -(w * 4 + gap * 3) / 2
  const cards = [
    {
      label: '深度 h（液面→橡皮膜）', value: immersed ? formatCm(s.depthCm) : '—', color: '#1565C0',
      sub: immersed ? `液面下 ${s.depthCm.toFixed(1)} cm` : (moving ? '探头移动中…' : '拖滑块把探头浸入'),
    },
    {
      label: '液体密度 ρ', value: `${(l.rho / 1000).toFixed(1)}×10³`, color: '#00695C',
      sub: `kg/m³ · ${l.name}`,
    },
    {
      label: '压强 p = ρgh', value: immersed ? formatPa(p) : '—', color: '#6A1B9A',
      sub: immersed ? `ρgh = ${l.rho}×10×${(s.depthCm / 100).toFixed(2)}` : 'g = 10 N/kg',
    },
    {
      label: '液面高度差 Δh', value: immersed ? formatCm(diff) : '—', color: '#C62828',
      sub: immersed ? `左管↓${(diff / 2).toFixed(1)} · 右管↑${(diff / 2).toFixed(1)} cm` : '未受压：两管相平',
    },
  ]
  cards.forEach((c, i) => {
    const x = x0 + i * (w + gap)
    card(ctx, x, y, w, h, { r: 11, fill: 'rgba(255,255,255,0.97)', stroke: immersed && i !== 1 ? '#C8D6E5' : '#E3EAF2', lw: 1.3 })
    txt(ctx, c.label, x + w / 2, y + 14, { color: '#78909C', fs: 9.2, weight: 800, align: 'center' })
    txt(ctx, c.value, x + w / 2, y + 36, { color: (immersed || i === 1) ? c.color : '#B0BEC5', fs: 18.5, weight: 900, align: 'center', font: MONO })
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
  txt(ctx, '🔎 检查气密性：轻按探头橡皮膜，看 U 形管液面', bx0 + 16, -208, { color: '#0D47A1', fs: 14.6, weight: 800 })
  txt(ctx, pressing
    ? '按压中：橡皮膜内凹 → 封闭空气被压 → 左管下降、右管上升（出现 Δh）'
    : '松手后两管回到相平 → 装置不漏气 ✓；若松手后液面差回不去，说明漏气，要重新塞紧', bx0 + 16, -187, { color: '#1565C0', fs: 11, weight: 700 })
}

function drawWorkTag(ctx, s) {
  const l = liquidOf(s.liquid)
  const d = dirOf(s.dirId)
  const hTxt = s.depthCm > 0 ? formatCm(s.depthCm) : '0（未浸入）'
  tagC(ctx, 2, 150, `${l.name}（${(l.rho / 1000).toFixed(1)}×10³）· h = ${hTxt} · 橡皮膜${d.name}`, {
    bg: 'rgba(255,248,231,0.96)', stroke: '#E6C37A', color: '#8A5A00', fs: 9.2, h: 20, padX: 11,
  })
}

function drawCoachCard(ctx, s) {
  const l = liquidOf(s.liquid)
  const moving = s.depthCur !== s.depthCm
  let title
  let sub
  let bg = 'rgba(255,255,255,0.95)'
  let stroke = '#DDE5ED'
  let color = '#37474F'
  if (s.phase === 'check') {
    if (s.check) {
      const a = s.check
      if (a.press > 0.06 && a.seal > 0.1) {
        title = '✋ 按压中：左管下降、右管上升'
        sub = '橡皮膜受压内凹 → 封闭空气被压 → 红水被推向开口管（转换法）'
        bg = 'rgba(227,242,253,0.95)'; stroke = '#90CAF9'; color = '#0D47A1'
      } else {
        title = '✋ 松开橡皮膜…'
        sub = '松手后两管液面回到相平 → 气密性良好 ✓'
        bg = 'rgba(232,245,233,0.95)'; stroke = '#81C784'; color = '#1B5E20'
      }
    } else {
      title = '🔎 检查气密性：轻按橡皮膜'
      sub = '按压出现高度差、松手回到相平 → 装置不漏气，才能做实验'
      bg = 'rgba(255,248,231,0.95)'; stroke = '#E6C37A'; color = '#8A5A00'
    }
  } else if (moving) {
    title = '探头正在移动…'
    sub = `目标深度 h = ${formatCm(s.depthCm)}；液面差 Δh 会随深度变化`
    bg = 'rgba(227,242,253,0.95)'; stroke = '#90CAF9'; color = '#0D47A1'
  } else if (s.depthCm <= 0) {
    title = '① 探头还没浸入液体'
    sub = '拖动滑块 / 点「下放 ▼」：把探头浸入液体，h = 液面到橡皮膜的竖直深度'
    bg = 'rgba(255,248,231,0.95)'; stroke = '#E6C37A'; color = '#8A5A00'
  } else {
    const rec = makeRecord(s.liquid, s.depthCm, s.dirId)
    const already = rec ? s.records.some((r) => r.key === rec.key) : false
    const p = pressurePa(s.liquid, s.depthCm)
    const diff = manometerDiffCm(s.liquid, s.depthCm)
    if (rec && already) {
      title = '✓ 已记录这组数据'
      sub = '只改一个量：换液体 / 换深度 / 换朝向，再测下一组做对比'
      bg = 'rgba(232,245,233,0.95)'; stroke = '#81C784'; color = '#1B5E20'
    } else {
      title = `${l.name} h=${s.depthCm.toFixed(1)} cm → Δh=${formatCm(diff)}`
      sub = `p = ρgh = ${formatPa(p)}；点「✓ 记录」存下这组`
      bg = 'rgba(255,248,231,0.95)'; stroke = '#E6C37A'; color = '#8A5A00'
    }
  }
  const x = -120
  const w = 244
  const y = 24
  const h = 104
  card(ctx, x, y, w, h, { r: 12, fill: bg, stroke, lw: 1.3 })
  ctx.save()
  ctx.font = `800 11.6px ${'system-ui, "PingFang SC", "Microsoft YaHei", sans-serif'}`
  const titleLines = wrapLines(ctx, title, w - 22).slice(0, 2)
  ctx.font = `700 8.6px ${'system-ui, "PingFang SC", "Microsoft YaHei", sans-serif'}`
  const subLines = wrapLines(ctx, sub, w - 22).slice(0, 4)
  ctx.restore()
  let ty = y + 20
  for (const ln of titleLines) {
    txt(ctx, ln, x + w / 2, ty, { color, fs: 11.6, weight: 800, align: 'center' })
    ty += 15
  }
  ty += 2
  for (const ln of subLines) {
    txt(ctx, ln, x + w / 2, ty, { color: '#546E7A', fs: 8.6, weight: 700, align: 'center' })
    ty += 12.4
  }
}

function drawScene(ctx, s, W, H, clock, compact = false) {
  drawLiquidRoom(ctx, W, H)
  const inst = s.installed

  if (s.phase === 'build') {
    if (inst.beaker) drawBeakerGlass(ctx, { liquidId: 'water' })
    if (inst.manometer) drawManometer(ctx, { diffCm: 0, labels: true })
    if (inst.ruler) drawDepthRuler(ctx)
    if (inst.probe) {
      const nz = drawProbe(ctx, { dirId: 'down', depthCm: 0, clock })
      if (inst.manometer) drawHose(ctx, nz, HOSE_JOINT, 'down')
      if (inst.beaker) {
        tagC(ctx, BEAKER_X, WATER_Y - 42, '探头（橡皮膜 + 金属盒）', {
          bg: 'rgba(255,248,231,0.96)', stroke: '#E6C37A', color: '#8A5A00', fs: 9, h: 18,
        })
      }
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
    drawLiquidBench(ctx, {
      liquidId: 'water', depthCm: 0, dirId: 'down',
      diffCm: a ? a.seal : 0, press: a ? a.press : 0,
      labels: true, clock, W, H, room: false,
    })
    drawCheckBanner(ctx, s, compact)
    drawCoachCard(ctx, s)
    return
  }

  // run
  drawLiquidBench(ctx, {
    liquidId: s.liquid, depthCm: s.depthCur, dirId: s.dirId,
    diffCm: s.diffCur, labels: true, clock, W, H, room: false,
  })
  drawReadCards(ctx, s, compact)
  drawWorkTag(ctx, s)
  drawCoachCard(ctx, s)
}

/* ================================================================== */
/* 样式（与 NbPressureLab / NbFrictionLab / NbDensityLab 同一套实验台外观） */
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
  slider: { flex: '1 1 auto', minWidth: 0, accentColor: '#1565C0', cursor: 'pointer', margin: 0 },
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