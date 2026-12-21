/**
 * NbParallelogramLab.jsx — Tab2「自己动手」验证力的平行四边形定则（力学 · 高中力学 · 必修一）
 *
 * 对标 NB 模板页「探究力的平行四边形法则」（111_9de135c82c1d867bbe994ff3b8164790，见 docs/references/parallelogramRule/tab2.md）
 * 与人教版必修一 P60–62 实验《探究两个互成角度的力的合成规律》：
 *   装配 4 件（木板与白纸 → 橡皮条 → 两个细绳套 → 两只弹簧测力计）
 *   → run：选方案（A 3.0+4.0 N 90° ｜ B 2.5+2.5 N 60° ｜ C 2.0+3.0 N 90°）
 *      → ① 两力拉结点到 O（两测力计互成角度，结点 O₀ → O，读数 F₁、F₂，描 O 点与两绳方向）
 *      → ② 一力拉回 O（等效替代：一只测力计把结点拉回同一位置 O，读 F′）
 *      → ③ 作平行四边形对比（F₁、F₂ 图示 → 虚线补全 → 对角线 F → 比较 F 与 F′）
 *      → 记录（同方案去重）→ 结论闸门：≥ 2 个不同方案成功 → data-done="1"
 * 口径全部来自 parallelogramModel.js；画法来自 parallelogramRig.js（设计坐标 720×480 原点居中）。
 */
import React, { useEffect, useRef, useState } from 'react'
import {
  PLANS, planFor, solvedFor, recordFor, addRecord, concludePara, MIN_PLANS, TOL_PCT, TOL_DEG,
} from './parallelogramModel'
import {
  PR_PARTS, PR_PART_INFO, PR_INSTALL_MSG, PR_GHOSTS, PR_O, PR_O0, PR_COL, PR_PPU,
  drawPrBoard, drawPrBand, drawPrString, drawPrTrial, drawPrReadCards, drawPrCompareStrip,
  drawPrLegend, drawPrBuildHelp, clamp01, lerp, easeOut,
} from './parallelogramRig'
import { drawSfRoom } from './springForceRig'
import { drawUaStatus, drawUaFoot } from './uniformAccelRig'
import { drawBuildBanner, drawNextGhost } from './leverRig'

const MONO = 'Consolas, "Courier New", monospace'
const C_TEAL = '#00897B'
const C_ORANGE = '#E65100'
const C_BLUE = '#1565C0'
const C_GREEN = '#2E7D32'

const ANIM_DUR = 0.95
const DRAW_DUR = 2.6

function initState() {
  return {
    phase: 'build', // build | run
    installed: {},
    planId: 'A',
    stage: 'ready', // ready | two | one | para
    anim: null, // { kind:'pull2'|'pull1', t0 }
    drawT0: 0,
    drawP: 0,
    drawAnnounced: false,
    records: [],
    concluded: false,
    msg: '把 4 件器材按顺序装好：木板与白纸 → 橡皮条 → 两个细绳套 → 两只弹簧测力计。',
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
  if (kind === 'paper') {
    return (
      <svg {...common}>
        <rect x="12" y="3" width="40" height="34" rx="2.5" fill="#E3912F" stroke="#8A4C12" strokeWidth="1" />
        <rect x="16" y="7" width="32" height="26" rx="1" fill="#FFFEFA" stroke="#D7CDB6" strokeWidth="0.8" />
        <circle cx="19" cy="10" r="1.7" fill="#B0BEC5" stroke="#546E7A" strokeWidth="0.5" />
        <circle cx="45" cy="10" r="1.7" fill="#B0BEC5" stroke="#546E7A" strokeWidth="0.5" />
        <circle cx="19" cy="30" r="1.7" fill="#B0BEC5" stroke="#546E7A" strokeWidth="0.5" />
        <circle cx="45" cy="30" r="1.7" fill="#B0BEC5" stroke="#546E7A" strokeWidth="0.5" />
      </svg>
    )
  }
  if (kind === 'band') {
    return (
      <svg {...common}>
        <rect x="27" y="10" width="6" height="20" rx="2.5" fill="#FF7A3B" stroke="#C63D00" strokeWidth="0.9" />
        <circle cx="30" cy="7" r="3.2" fill="#CFD8DC" stroke="#546E7A" strokeWidth="0.8" />
        <circle cx="30" cy="32" r="4.2" fill="none" stroke="#78909C" strokeWidth="2" />
      </svg>
    )
  }
  if (kind === 'strings') {
    return (
      <svg {...common}>
        <circle cx="32" cy="9" r="3.6" fill="none" stroke="#78909C" strokeWidth="1.8" />
        <path d="M30 12 L15 34 M34 12 L49 34" stroke="#546E7A" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M30 12 L15 34 M34 12 L49 34" stroke="#ECEFF1" strokeWidth="1.3" strokeLinecap="round" />
        <circle cx="15" cy="34" r="2.6" fill="none" stroke="#90A4AE" strokeWidth="1.3" />
        <circle cx="49" cy="34" r="2.6" fill="none" stroke="#90A4AE" strokeWidth="1.3" />
      </svg>
    )
  }
  return (
    <svg {...common}>
      <rect x="8" y="12" width="20" height="24" rx="4" fill="#2E9B57" stroke="#12532E" strokeWidth="1" />
      <rect x="12" y="15" width="12" height="18" rx="2" fill="#FCFEFC" />
      <rect x="12" y="25" width="12" height="1.8" fill="#D32F2F" />
      <rect x="36" y="12" width="20" height="24" rx="4" fill="#2E9B57" stroke="#12532E" strokeWidth="1" />
      <rect x="40" y="15" width="12" height="18" rx="2" fill="#FCFEFC" />
      <rect x="40" y="21" width="12" height="1.8" fill="#D32F2F" />
    </svg>
  )
}

/* ---------------- 派生读数（画布与 DOM 共用） ---------------- */
function liveReads(S) {
  const sp = solvedFor(S.planId)
  const out = { F1: 0, F2: 0, F: null, Fp: null }
  const inRun = S.phase === 'run'
  if (!inRun) return out
  if (S.stage === 'ready' && S.anim && S.anim.kind === 'pull2') {
    const p = easeOut(clamp01((S.clock - S.anim.t0) / ANIM_DUR))
    out.F1 = sp.F1 * p
    out.F2 = sp.F2 * p
  } else if (S.stage === 'two') {
    out.F1 = sp.F1
    out.F2 = sp.F2
  } else if (S.stage === 'ready' && S.anim && S.anim.kind === 'pull1') {
    const p = easeOut(clamp01((S.clock - S.anim.t0) / ANIM_DUR))
    out.F1 = sp.F1
    out.F2 = sp.F2
    out.Fp = sp.Fp * p
  } else if (S.stage === 'one') {
    out.F1 = sp.F1
    out.F2 = sp.F2
    out.Fp = sp.Fp
  } else if (S.stage === 'para') {
    out.F1 = sp.F1
    out.F2 = sp.F2
    out.Fp = sp.Fp
    if (S.drawP >= 0.78) out.F = sp.F
  }
  return out
}

/* ---------------- 画布：整幅场景 ---------------- */
function drawScene(ctx, S, clock, compact) {
  drawSfRoom(ctx)
  const sp = solvedFor(S.planId)

  if (S.phase === 'build') {
    const ins = S.installed
    drawPrBoard(ctx, { paper: !!ins.paper, pins: !!ins.paper })
    if (ins.band) drawPrBand(ctx, PR_O0, { pin: true })
    if (ins.strings) {
      drawPrString(ctx, PR_O0.x, PR_O0.y, PR_O0.x + sp.d1.x * 46, PR_O0.y + sp.d1.y * 46)
      drawPrString(ctx, PR_O0.x, PR_O0.y, PR_O0.x + sp.d2.x * 46, PR_O0.y + sp.d2.y * 46)
    }
    if (ins.scales) {
      drawPrTrial(ctx, { planId: S.planId, knot: PR_O0, read1: 0, read2: 0, scales: 'both', showBoard: false, showBand: false })
    }
    const next = PR_PARTS.find((k) => !ins[k])
    if (next) drawNextGhost(ctx, PR_GHOSTS[next], clock, PR_PARTS.indexOf(next))
    drawPrBuildHelp(ctx, ins)
    drawBuildBanner(
      ctx,
      '🧰 自己动手：装好器材，再验证力的平行四边形定则',
      next ? `下一件：${PR_PART_INFO[next].name} —— ${PR_PART_INFO[next].tip}` : '器材已装齐！',
      compact,
    )
    return
  }

  // ---- run 阶段：器材 + 拉力状态 ----
  let knot = PR_O0
  let read1 = 0
  let read2 = 0
  let readFp = 0
  let scales = 'both'
  let rays = 0
  let oMark = false
  let fpArrow = 0
  let diag = null
  let target = false
  let showAngle = false

  const animating = !!S.anim
  const ap = animating ? easeOut(clamp01((clock - S.anim.t0) / ANIM_DUR)) : 1
  if (S.stage === 'ready' && animating && S.anim.kind === 'pull2') {
    knot = { x: PR_O0.x, y: lerp(PR_O0.y, PR_O.y, ap) }
    read1 = sp.F1 * ap
    read2 = sp.F2 * ap
    target = ap < 0.99
  } else if (S.stage === 'two') {
    knot = PR_O
    read1 = sp.F1
    read2 = sp.F2
    oMark = true
    rays = 1
  } else if (S.stage === 'ready' && animating && S.anim.kind === 'pull1') {
    knot = { x: PR_O0.x, y: lerp(PR_O0.y, PR_O.y, ap) }
    readFp = sp.Fp * ap
    scales = 'single'
    rays = 1
    oMark = true
    target = ap < 0.99
  } else if (S.stage === 'one') {
    knot = PR_O
    readFp = sp.Fp
    scales = 'single'
    rays = 2
    oMark = true
    fpArrow = 1
  } else if (S.stage === 'para') {
    knot = PR_O
    scales = 'none'
    rays = 2
    oMark = true
    fpArrow = 1
    showAngle = true
    diag = { p: S.drawP }
  } else {
    // ready 静止：两测力计挂好、读数 0
    knot = PR_O0
  }

  drawPrTrial(ctx, {
    planId: S.planId, knot, read1, read2, readFp, scales, rays, oMark, fpArrow, diag, target, showAngle,
  })

  // 右侧读数卡 / 比较条 / 图例
  const lr = liveReads(S)
  const cards = [
    { label: 'F₁（左测力计）', val: `${lr.F1.toFixed(1)} N`, color: PR_COL.F1, sub: `方案 ${sp.id} · 分力 1` },
    { label: 'F₂（右测力计）', val: `${lr.F2.toFixed(1)} N`, color: PR_COL.F2, sub: `夹角 φ = ${sp.phi}°` },
    { label: 'F（作图合力）', val: lr.F != null ? `${lr.F.toFixed(2)} N` : '—', color: PR_COL.F, sub: '平行四边形对角线' },
    { label: 'F′（实测合力）', val: lr.Fp != null ? `${lr.Fp.toFixed(1)} N` : '—', color: PR_COL.Fp, sub: '一只测力计读数' },
  ]
  drawPrReadCards(ctx, cards)
  const cmp = S.stage === 'para' && S.drawP >= 1 ? { relPct: sp.relPct, dTheta: sp.dTheta } : null
  drawPrCompareStrip(ctx, cmp)
  drawPrLegend(ctx)

  // 顶部状态药丸 + 底部口径
  let badge
  let tone
  if (S.concluded) {
    badge = '✓ 结论：在误差允许范围内，F 与 F′ 大小相等、方向相同，验证了力的平行四边形定则'
    tone = 'good'
  } else if (S.stage === 'para') {
    if (S.drawP >= 1) {
      badge = `F = ${sp.F.toFixed(2)} N（作图）与 F′ = ${sp.Fp.toFixed(1)} N 重合：ΔF/F = ${sp.relPct.toFixed(1)}% ✓`
      tone = 'good'
    } else {
      badge = '正在白纸上作图：F₁、F₂ 图示 → 虚线补全平行四边形 → 对角线 F…'
      tone = 'calc'
    }
  } else if (S.stage === 'one') {
    badge = `结点回到同一位置 O：F′ = ${sp.Fp.toFixed(1)} N（实测）→ 点「③ 作平行四边形对比」`
    tone = 'calc'
  } else if (S.stage === 'two') {
    badge = `结点到达 O：F₁ = ${sp.F1.toFixed(1)} N、F₂ = ${sp.F2.toFixed(1)} N，夹角 ${sp.phi}° → 换一只测力计拉回 O`
    tone = 'calc'
  } else if (animating && S.anim.kind === 'pull2') {
    badge = '两只测力计互成角度拉橡皮条：结点从 O₀ 移向 O…'
    tone = 'info'
  } else if (animating && S.anim.kind === 'pull1') {
    badge = '改用一只测力计，沿合力方向把结点从 O₀ 重新拉向 O…'
    tone = 'info'
  } else {
    badge = `方案 ${sp.id}：${sp.brief} → 点「① 两力拉结点到 O」开始`
    tone = 'info'
  }
  drawUaStatus(ctx, badge, tone)
  drawUaFoot(ctx, `标度 1 N = ${PR_PPU} px ｜ 测力计 0–5 N，分度 0.2 N，读数到 0.1 N ｜ 误差允许 ΔF/F ≤ ${TOL_PCT}%、Δθ ≤ ${TOL_DEG}°`)
}

/* ================================================================== */
export default function NbParallelogramLab() {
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
      const sp = solvedFor(S.planId)
      // 拉动动画完成
      if (S.anim) {
        const p = (clock - S.anim.t0) / ANIM_DUR
        if (p >= 1) {
          const kind = S.anim.kind
          S.anim = null
          if (kind === 'pull2') {
            S.stage = 'two'
            S.msg = `结点到达 O：F₁ = ${sp.F1.toFixed(1)} N、F₂ = ${sp.F2.toFixed(1)} N，夹角 ${sp.phi}°；已描下 O 点和两绳方向。现在点「② 一力拉回 O」做等效替代。`
          } else {
            S.stage = 'one'
            S.msg = `结点再次到达同一位置 O：一只测力计读数 F′ = ${sp.Fp.toFixed(1)} N（实测），与两个力 F₁、F₂ 的作用效果相同。点「③ 作平行四边形对比」。`
          }
          dingSound()
        }
      }
      // 作图动画与记录
      if (S.stage === 'para') {
        S.drawP = clamp01((clock - S.drawT0) / DRAW_DUR)
        if (S.drawP >= 1 && !S.drawAnnounced) {
          S.drawAnnounced = true
          const rec = recordFor(S.planId)
          const r = addRecord(S.records, rec)
          if (r.added) S.records = r.records
          const c = concludePara(S.records)
          if (!S.concluded) {
            if (r.added) {
              S.msg = `F = ${sp.F.toFixed(2)} N（作图）与 F′ = ${sp.Fp.toFixed(1)} N（实测）重合：ΔF/F = ${sp.relPct.toFixed(1)}% ≤ ${TOL_PCT}%、Δθ = 0° ✓。已记录方案 ${sp.id}（共 ${c.count} 组）。${c.enough ? `已用 ${c.count} 个不同方案验证——点「✓ 得出结论」！` : '换一个方案，再完整验证一次。'}`
            } else {
              S.msg = `方案 ${sp.id} 的对比结果已经记录过（不重复计数）：F = ${sp.F.toFixed(2)} N，F′ = ${sp.Fp.toFixed(1)} N。换一个方案再验证一次。`
            }
          }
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

      const animBucket = S.anim ? Math.round(clamp01((clock - S.anim.t0) / ANIM_DUR) * 10) : -1
      const drawBucket = S.stage === 'para' ? Math.round(S.drawP * 12) : -1
      const key = `${S.phase}|${Object.values(S.installed).filter(Boolean).length}|${S.planId}|${S.stage}|${animBucket}|${drawBucket}|${S.records.length}|${S.concluded ? 1 : 0}|${S.msg}`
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
    unlockAudio()
    const nextPart = PR_PARTS.find((x) => !s.installed[x])
    if (!nextPart) return
    if (s.installed[k]) {
      s.msg = `「${PR_PART_INFO[k].name}」已经装好了：按 ①木板白纸 → ②橡皮条 → ③两绳套 → ④两只测力计 的顺序继续。`
      tickSound(); bump(); return
    }
    if (k !== nextPart) {
      s.msg = `⚠ 先装「${PR_PART_INFO[nextPart].name}」（第 ${PR_PARTS.indexOf(nextPart) + 1} 件）：${PR_PART_INFO[nextPart].tip}。`
      tickSound(); bump(); return
    }
    s.installed[k] = true
    s.msg = PR_INSTALL_MSG[k]
    tickSound()
    if (PR_PARTS.every((x) => S_.current.installed[x])) {
      s.phase = 'run'
      s.msg = '四件器材装好了！选一个方案，点「① 两力拉结点到 O」：两只弹簧测力计互成角度把橡皮条结点拉到 O。'
    }
    bump()
  }
  function installNext() {
    const n = PR_PARTS.find((x) => !S_.current.installed[x])
    if (n) installPart(n)
  }

  function onPlan(id) {
    const s = S_.current
    if (s.phase !== 'run') return
    unlockAudio()
    if (s.anim) { s.msg = '测力计还在拉动中：等结点稳定后再换方案。'; tickSound(); bump(); return }
    if (s.planId === id && s.stage === 'ready') {
      const p = solvedFor(id)
      s.msg = `当前就是方案 ${id}：${p.brief}。点「① 两力拉结点到 O」开始拉动。`
      tickSound(); bump(); return
    }
    s.planId = id
    s.stage = 'ready'
    s.anim = null
    s.drawP = 0
    s.drawAnnounced = false
    s.drawT0 = 0
    const p = solvedFor(id)
    s.msg = `换成方案 ${id}：${p.brief}，合力沿 AO 延长线（竖直向下，理论值 ${p.F.toFixed(2)} N）。点「① 两力拉结点到 O」开始。`
    tickSound(); bump()
  }

  function onPull2() {
    const s = S_.current
    if (s.phase !== 'run') return
    unlockAudio()
    if (s.anim) { s.msg = '正在拉动中：等结点稳定后再操作。'; tickSound(); bump(); return }
    const sp = solvedFor(s.planId)
    s.stage = 'ready'
    s.drawP = 0
    s.drawAnnounced = false
    s.drawT0 = 0
    s.anim = { kind: 'pull2', t0: s.clock }
    s.msg = `两只测力计互成角度拉橡皮条：结点从自然位置 O₀ 移向 O（方案 ${sp.id}：F₁ = ${sp.F1.toFixed(1)} N、F₂ = ${sp.F2.toFixed(1)} N，互成 ${sp.phi}°）…`
    tickSound(); bump()
  }

  function onPull1() {
    const s = S_.current
    if (s.phase !== 'run') return
    unlockAudio()
    if (s.anim) { s.msg = '正在拉动中：等结点稳定后再操作。'; tickSound(); bump(); return }
    if (s.stage === 'ready') {
      s.msg = '⚠ 先用两只测力计互成角度把结点拉到 O（点「① 两力拉结点到 O」），记下 O 点位置、两绳方向和 F₁、F₂，再换一只测力计。'
      tickSound(); bump(); return
    }
    s.stage = 'ready'
    s.drawP = 0
    s.drawAnnounced = false
    s.drawT0 = 0
    s.anim = { kind: 'pull1', t0: s.clock }
    s.msg = '改用一只测力计（等效替代）：沿着 F₁、F₂ 的合力方向，把结点从 O₀ 重新拉到同一位置 O…'
    tickSound(); bump()
  }

  function onPara() {
    const s = S_.current
    if (s.phase !== 'run') return
    unlockAudio()
    if (s.anim) { s.msg = '测力计还在拉动中：等结点稳定后再作图。'; tickSound(); bump(); return }
    if (s.stage === 'para') {
      s.msg = s.drawP >= 1
        ? '图已经作好了：看右侧 F 与 F′ 的比较结果。换一个方案再验证，或点「✓ 得出结论」。'
        : '正在白纸上作图：等平行四边形与对角线 F 画完。'
      tickSound(); bump(); return
    }
    if (s.stage === 'ready') {
      s.msg = '⚠ 还没拉结点：先点「① 两力拉结点到 O」，再点「② 一力拉回 O」，最后作图对比。'
      tickSound(); bump(); return
    }
    if (s.stage === 'two') {
      s.msg = '⚠ 还没做等效替代：先点「② 一力拉回 O」，用一只测力计把结点拉到同一位置 O。'
      tickSound(); bump(); return
    }
    s.stage = 'para'
    s.drawT0 = s.clock
    s.drawP = 0
    s.drawAnnounced = false
    s.concluded = false
    s.msg = `取下测力计，在白纸上作图（标度 1 N = ${PR_PPU} px）：作 F₁、F₂ 的图示 → 虚线补全平行四边形 → 画对角线 F…`
    tickSound(); bump()
  }

  function onConclude() {
    const s = S_.current
    if (s.phase !== 'run') return
    unlockAudio()
    if (s.stage === 'para' && !s.drawAnnounced) {
      s.msg = '图还在画：等平行四边形与对角线 F 画完、记录写入后再下结论。'
      tickSound(); bump(); return
    }
    const c = concludePara(s.records)
    if (!c.done) {
      s.msg = `⚠ ${c.hint}`
      tickSound(); bump(); return
    }
    s.concluded = true
    s.msg = `${c.okText}（${c.lines[1]}）`
    dingSound(); bump()
  }

  function onBack() {
    const s = S_.current
    if (s.phase !== 'run') return
    unlockAudio()
    if (s.anim) { s.msg = '正在拉动中：等结束再返回。'; tickSound(); bump(); return }
    if (s.stage === 'ready') {
      s.msg = `已经在实验台起点（方案 ${s.planId}）：点「① 两力拉结点到 O」开始。已记录的 ${s.records.length} 组验证保留。`
      tickSound(); bump(); return
    }
    s.stage = 'ready'
    s.drawP = 0
    s.drawAnnounced = false
    s.concluded = false
    s.msg = `回到实验台起点（方案 ${s.planId}）：可以点「①」重做本方案，或在上面换一个方案。已记录的 ${s.records.length} 组验证保留。`
    tickSound(); bump()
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
  const nextPart = PR_PARTS.find((k) => !ins[k])
  const installedCnt = PR_PARTS.filter((k) => ins[k]).length
  const isRun = s.phase === 'run'
  const plan = planFor(s.planId)
  const sp = solvedFor(s.planId)
  const lr = liveReads(s)
  const concl = concludePara(s.records)
  const concludedNow = s.concluded && concl.done

  const statusHeading = s.phase === 'build'
    ? `装配器材 ${installedCnt}/${PR_PARTS.length}`
    : concludedNow
      ? '结论已得出 ✓'
      : s.stage === 'two'
        ? '两力拉结点到 O ✓'
        : s.stage === 'one'
          ? `一力拉回 O：F′ = ${sp.Fp.toFixed(1)} N ✓`
          : s.stage === 'para'
            ? (s.drawP >= 1 ? '作图对比完成 ✓' : '正在作平行四边形…')
            : `实验台 · 方案 ${plan.id}`
  const statusTone = concludedNow ? C_GREEN : s.stage === 'para' && s.drawP >= 1 && isRun ? C_GREEN : C_BLUE

  const htmlRead = [
    { k: 'F1', label: 'F₁ 左', val: `${lr.F1.toFixed(1)} N`, color: PR_COL.F1, sub: '左测力计' },
    { k: 'F2', label: 'F₂ 右', val: `${lr.F2.toFixed(1)} N`, color: PR_COL.F2, sub: `夹角 ${sp.phi}°` },
    { k: 'F', label: 'F 作图', val: lr.F != null ? `${lr.F.toFixed(2)} N` : '—', color: PR_COL.F, sub: '对角线' },
    { k: 'Fp', label: 'F′ 实测', val: lr.Fp != null ? `${lr.Fp.toFixed(1)} N` : '—', color: PR_COL.Fp, sub: '一只测力计' },
  ]

  const conclusionView = concludedNow
    ? { tone: 'ok', head: '结论：', text: `${concl.okText.replace(/^结论[:：]\s*/, '')}\n${concl.lines.join('\n')}` }
    : {
      tone: 'hint',
      head: '结论区：',
      text: `装齐 4 件 → 选方案 → 「① 两力拉结点到 O」→「② 一力拉回 O」→「③ 作平行四边形对比」；至少 ${MIN_PLANS} 个不同方案各完成一次对比后，点「✓ 得出结论」。`,
    }

  const tipText = `模型口径：木板俯视。橡皮条 A 端固定，自然伸长到 O₀、拉到 O（伸长 46 px）。方案 A：F₁ = 3.0 N、F₂ = 4.0 N 互成 90°，F = 5.00 N；B：2.5 N ×2 互成 60°，F = 4.33 N；C：2.0 N、3.0 N 互成 90°，F = 3.61 N。两分力方向满足水平分量抵消，合力沿 AO 延长线竖直向下；单测力计拉时结点二力平衡，F′ 沿同一直线，读数按 0.1 N 估读（B：4.3 N，C：3.6 N）。标度 1 N = ${PR_PPU} px；误差允许 ΔF/F ≤ ${TOL_PCT}%、Δθ ≤ ${TOL_DEG}°；结论闸门：≥ ${MIN_PLANS} 个不同方案。`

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
          <span style={{ ...styles.benchTitle, ...(compact ? { fontSize: 11.2 } : null) }}>🧰 验证力的平行四边形定则</span>
          <span style={styles.benchSub}>{s.phase === 'build' ? '自己动手 · 装配 4 件' : '两力拉 O → 一力拉回 O → 作图'}</span>
        </div>

        {s.phase === 'build' && (
          <>
            <div style={{ ...styles.palGrid, ...(compact ? { gap: 4 } : null) }}>
              {PR_PARTS.map((k) => {
                const pi = PR_PART_INFO[k]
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
              ▶ 装下一件：{nextPart ? PR_PART_INFO[nextPart].name : '（已装齐）'}
            </button>
          </>
        )}

        <div style={{ ...styles.statusBox, ...(compact ? { padding: '5px 7px', fontSize: 9.4, lineHeight: 1.5, gap: 1 } : null) }} data-role="status">
          <b style={{ color: statusTone, fontSize: compact ? 10.2 : 11 }}>{statusHeading}</b>
          <span style={{ color: '#546E7A', lineHeight: 1.55 }}>{s.msg}</span>
        </div>

        {isRun && (
          <>
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.4 } : null) }}>🧪 实验方案（分力大小 · 夹角）</span>
                <b style={{ ...styles.ctlVal, color: C_BLUE, ...(compact ? { fontSize: 9 } : null) }}>方案 {plan.id}</b>
              </div>
              <div style={styles.btnRow}>
                {PLANS.map((p) => {
                  const on = s.planId === p.id
                  return (
                    <button
                      key={p.id}
                      type="button"
                      data-act="plan"
                      data-val={p.id}
                      className={`res-sample${on ? ' is-on' : ''}`}
                      style={{ ...styles.surfBtn, ...(on ? styles.surfOnB : null), ...(compact ? { fontSize: 8.8, padding: '4px 2px' } : null) }}
                      onClick={() => onPlan(p.id)}
                      title={p.brief}
                    >
                      {on ? '✓ ' : ''}{p.id} · {p.short}
                    </button>
                  )
                })}
              </div>
            </div>

            <button
              type="button" className="res-primary res-start" data-act="pull2"
              style={{ ...styles.actBtn, ...(s.stage === 'two' ? { borderColor: '#2E7D32', background: '#E8F5E9', color: '#1B5E20' } : s.stage === 'ready' && !s.anim ? { borderColor: '#E65100', background: '#FFB74D', color: '#fff', textShadow: '0 1px 2px rgba(120,50,0,0.35)' } : null), ...btnCompact }}
              onClick={onPull2}
            >
              {s.stage === 'two' ? '✓ ① 两力已拉到 O' : '① 两力拉结点到 O'}
            </button>
            <button
              type="button" className="res-primary res-start" data-act="pull1"
              style={{ ...styles.actBtn, ...(s.stage === 'one' ? { borderColor: '#2E7D32', background: '#E8F5E9', color: '#1B5E20' } : s.stage === 'two' ? { borderColor: '#C62828', background: '#FFEBEE', color: '#C62828' } : null), ...btnCompact }}
              onClick={onPull1}
            >
              {s.stage === 'one' ? '✓ ② 一力已拉回 O' : '② 一力拉回 O（等效替代）'}
            </button>
            <button
              type="button" className="res-primary res-start res-drive" data-act="para"
              style={{ ...styles.actBtn, ...(s.stage === 'para' && s.drawP >= 1 ? { borderColor: '#2E7D32', background: '#E8F5E9', color: '#1B5E20' } : s.stage === 'one' ? { borderColor: '#6A1B9A', background: '#F3E5F5', color: '#4A148C' } : null), ...btnCompact }}
              onClick={onPara}
            >
              {s.stage === 'para' && s.drawP < 1 ? '📐 正在作图…' : '③ 作平行四边形对比'}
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
                <div style={styles.recTitle}>📋 验证记录（{s.records.length} 个方案）</div>
                <div style={{ ...styles.recRow, borderTop: 'none', paddingTop: 0, color: '#90A4AE' }}>方案  F₁+F₂    φ    F/N   F′/N  ΔF/F</div>
                {s.records.map((r) => (
                  <div key={r.planId} style={styles.recRow}>
                    <b style={{ color: C_TEAL }}>{r.planId}  {r.F1.toFixed(1)}+{r.F2.toFixed(1)}  {r.phi}°  {r.F.toFixed(2)}  {r.Fp.toFixed(1)}  {r.relPct.toFixed(1)}% {r.ok ? '✓' : '✗'}</b>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button" className="res-primary res-start res-drive"
              data-act="conclude"
              style={{ ...styles.actBtn, ...(concl.done ? { borderColor: '#E65100', background: '#FFB74D', color: '#fff', textShadow: '0 1px 2px rgba(120,50,0,0.35)' } : null), ...btnCompact }}
              onClick={onConclude}
            >
              ✓ 得出结论（{concl.count}/{MIN_PLANS} 个方案）
            </button>

            <button
              type="button" className="res-primary res-start"
              data-act="back"
              style={{ ...styles.actBtn, ...btnCompact }}
              onClick={onBack}
            >
              ↩ 换方案重做（回起点）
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

/* ================================================================== */
/* 样式（与 NbSpringForceLab 同一套实验台外观）                          */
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