/**
 * NbFloatSinkLab.jsx — 物体的浮沉条件 Tab2「自己动手」写实实验台
 *
 * 单台六段式（与 NbArchimedesLab 同一套实验台外观）：
 *   装 4 件器材（烧杯 → 液体 → 物块 → 玻璃棒）
 *   → 选条件（物块：木块/蜡块/悬浮球/鸡蛋/铁块/铁皮船；液体：水/酒精/盐水；盐水 ρ 可在 1.00–1.20 g/cm³ 间加盐/加水调节）
 *   → 投放物块（落到液面 → 下沉/悬浮/漂浮 动画，受力箭头 + 液面上升跟着变）
 *   → 读数（画布 4 张卡：G物 / F浮 / 状态 / 支持力 N）
 *   → 记录（同条件去重；记录漂浮 / 悬浮 / 下沉各 ≥1 组）
 *   → 得出结论（三类状态齐了才 data-done=1）
 * 亮点：物块已投放时调盐水密度 → 玻璃棒搅拌，物块自己浮沉到新的平衡位置（对应「盐水浮鸡蛋」）。
 * 改物块 / 换液体 → 物块回到台面托盘，需重新投放。画布走 floatSinkRig.js，口径走 floatSinkModel.js。
 */
import React, { useEffect, useRef, useState } from 'react'
import {
  OBJECTS, OBJECT_ORDER, LIQUIDS, LIQUID_ORDER, BRINE_MIN, BRINE_MAX, BRINE_STEP, BRINE_DEFAULT,
  liquidRho, liquidName, objectState, makeRecord, findRecord, trialKey, concludeFloatSink,
  formatN, formatRho, formatPct,
} from './floatSinkModel'
import {
  FS_ORDER, FS_PART_INFO, FS_GHOSTS, FS_BEAKER, FS_BLOCK_HOME,
  fsObjGeom, fsLiquidY, fsFloatBottomY, fsSuspendBottomY, fsFloorBottomY,
  drawFloatSinkScene, drawReadCards, drawBuildBanner, drawNextGhost,
} from './floatSinkRig'

const MONO = 'Consolas, "Courier New", monospace'
const C_RED = '#C62828'
const C_BLUE = '#1565C0'
const C_TEAL = '#00695C'
const C_ORANGE = '#E65100'
const C_GREEN = '#2E7D32'
const C_PURPLE = '#6A1B9A'

const ORDER = FS_ORDER
const INFO = FS_PART_INFO
const GHOSTS = FS_GHOSTS
const OBJ_BTN = { wood: '🪵 木块', wax: '🕯️ 蜡块', ball: '⚪ 悬浮球', egg: '🥚 鸡蛋', iron: '🔩 铁块', boat: '⛵ 铁皮船' }
const LIQ_BTN = { water: '💧 水', alcohol: '🍶 酒精', brine: '🧂 盐水' }

const INSTALL_MSG = {
  beaker: '1000 mL 烧杯放好了（外径 10.5 cm × 高 14.5 cm，白瓷刻度 100–900 mL）。接着往杯里倒液体。',
  water: '先倒入清水（约 840 mL 位置），液面贴到刻度线上方。接着把物块托盘放上台面。',
  block: '物块托盘放好了：木块 / 蜡块 / 悬浮球 / 鸡蛋 / 铁块 / 铁皮船（空心）。最后放玻璃棒。',
  rod: '玻璃棒靠在烧杯左侧。四件齐了！选好物块和液体，点「▶ 投放物块」观察它是漂浮、悬浮还是下沉。',
}
const PHASE_COLOR = { float: C_GREEN, suspend: C_PURPLE, sink: C_ORANGE }
const PHASE_SHORT = { float: '漂浮', suspend: '悬浮', sink: '下沉' }

function initState() {
  return {
    phase: 'build',
    installed: { beaker: false, water: false, block: false, rod: false },
    objId: 'wood', liqId: 'water', brineRho: BRINE_DEFAULT,
    dropped: false, anim: null, records: [], concluded: false,
    msg: '把 4 件器材按顺序装好：烧杯 → 液体 → 物块 → 玻璃棒。',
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
  if (kind === 'beaker') {
    return (
      <svg {...common}>
        <path d="M14 5 L14 37 Q14 40 18 40 L46 40 Q50 40 50 37 L50 5" fill="rgba(210,232,244,0.55)" stroke="#5f8296" strokeWidth="1.6" />
        <path d="M12 5 L58 5" stroke="#5f8296" strokeWidth="1.6" />
        <path d="M22 19 L27 19 M22 25 L27 25 M22 31 L27 31" stroke="#7f9db0" strokeWidth="1" />
      </svg>
    )
  }
  if (kind === 'water') {
    return (
      <svg {...common}>
        <path d="M22 6 Q24 22 20 38 L44 38 Q40 22 42 6 Z" fill="rgba(120,186,230,0.6)" stroke="#3E97CF" strokeWidth="1.4" />
        <ellipse cx="32" cy="9" rx="9" ry="2.6" fill="rgba(200,232,250,0.9)" stroke="#3E97CF" strokeWidth="1" />
      </svg>
    )
  }
  if (kind === 'block') {
    return (
      <svg {...common}>
        <rect x="8" y="18" width="16" height="18" rx="2" fill="#C08F4F" stroke="#7a5222" strokeWidth="1.2" />
        <ellipse cx="38" cy="27" rx="9" ry="11" fill="#EBCB9B" stroke="#9a6a34" strokeWidth="1.2" />
        <rect x="50" y="22" width="10" height="14" rx="1.5" fill="#6E7F8D" stroke="#3d4a55" strokeWidth="1.1" />
      </svg>
    )
  }
  return (
    <svg {...common}>
      <line x1="16" y1="39" x2="46" y2="6" stroke="rgba(160,200,224,0.9)" strokeWidth="5" strokeLinecap="round" />
      <line x1="16" y1="39" x2="46" y2="6" stroke="rgba(100,146,176,0.9)" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  )
}

/* ---------------- 平衡位置（物块底面 y） ---------------- */
function equilibrium(objId, rhoLiq) {
  const st = objectState(objId, rhoLiq)
  const g = fsObjGeom(objId)
  let finalBottom
  if (st.phase === 'sink') finalBottom = fsFloorBottomY()
  else if (st.phase === 'suspend') finalBottom = fsSuspendBottomY(objId, st.displacedCm3)
  else finalBottom = fsFloatBottomY(objId, st.submergedFrac, st.displacedCm3)
  return { st, g, finalBottom }
}

export default function NbFloatSinkLab() {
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
      }
      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const sc = R.k * (R.dpr || 1)
      ctx.setTransform(sc, 0, 0, sc, canvas.width / 2, canvas.height / 2)
      drawScene(ctx, S, clock, compactRef.current)
      ctx.restore()

      const key = `${S.phase}|${Object.values(S.installed).filter(Boolean).length}|${S.objId}|${S.liqId}|${S.brineRho}|${S.dropped ? 1 : 0}|${S.records.length}|${S.concluded ? 1 : 0}|${S.anim ? S.anim.kind : 'S'}|${S.msg}`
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

  function changeCond(patch, desc) {
    const s = S_.current
    if (s.phase !== 'run' || s.anim) return
    let changed = false
    for (const k of Object.keys(patch)) if (s[k] !== patch[k]) changed = true
    if (!changed) return
    const wasDropped = s.dropped
    Object.assign(s, patch)
    s.concluded = false
    const rhoLiq = liquidRho(s.liqId, s.brineRho)
    const eq = equilibrium(s.objId, rhoLiq)
    if (patch.objId !== undefined || patch.liqId !== undefined) {
      if (wasDropped) s.dropped = false
      s.msg = `已换成 ${eq.st.objName} + ${liquidName(s.liqId, rhoLiq)}（ρ物 ${formatRho(eq.st.rhoObj)}，ρ液 ${formatRho(rhoLiq)}）：点「▶ 投放物块」观察它的浮沉。`
    }
    void desc
    tickSound()
    bump()
  }

  function setBrine(next) {
    const s = S_.current
    if (s.phase !== 'run') return
    if (s.anim && s.anim.kind === 'drop') return
    const clamped = Math.max(BRINE_MIN, Math.min(BRINE_MAX, Math.round(next / BRINE_STEP) * BRINE_STEP))
    if (s.liqId !== 'brine') {
      changeCond({ liqId: 'brine', brineRho: clamped }, '盐水')
      return
    }
    if (clamped === s.brineRho) return
    const oldEq = equilibrium(s.objId, liquidRho('brine', s.brineRho))
    let fromBottom = oldEq.finalBottom
    let fromDisplaced = oldEq.st.displacedCm3
    if (s.dropped && s.anim && s.anim.kind === 'adjust') {
      const e = easeInOut(clamp01(s.anim.p))
      fromBottom = lerp(s.anim.fromBottom, oldEq.finalBottom, e)
      fromDisplaced = lerp(s.anim.fromDisplaced, oldEq.st.displacedCm3, e)
    }
    s.brineRho = clamped
    s.concluded = false
    if (s.dropped) {
      s.anim = { t0: s.clock, dur: 0.6, kind: 'adjust', p: 0, fromBottom, fromDisplaced }
      s.msg = `调盐水密度：ρ盐水 = ${formatRho(clamped)}（鸡蛋 ρ = 1.05 g/cm³）——玻璃棒搅拌，看物块怎么动。`
    } else {
      s.anim = { t0: s.clock, dur: 0.55, kind: 'stir', p: 0 }
      s.msg = `调盐水密度：ρ盐水 = ${formatRho(clamped)}——玻璃棒搅拌，让盐完全溶解。`
    }
    tickSound()
    bump()
  }

  function startDrop() {
    const s = S_.current
    if (s.phase !== 'run' || s.anim) return
    unlockAudio()
    tickSound()
    s.anim = { t0: s.clock, dur: 1.7, kind: 'drop', p: 0 }
    s.dropped = false
    s.concluded = false
    const eq = equilibrium(s.objId, liquidRho(s.liqId, s.brineRho))
    s.msg = `把 ${eq.st.objName} 放入 ${liquidName(s.liqId, liquidRho(s.liqId, s.brineRho))} 中…看它上浮、悬浮还是下沉。`
    bump()
  }

  function onRecord() {
    const s = S_.current
    if (s.phase !== 'run' || s.anim || !s.dropped) return
    const rhoLiq = liquidRho(s.liqId, s.brineRho)
    const key = trialKey(s.objId, s.liqId, rhoLiq)
    if (findRecord(s.records, key)) return
    const rec = makeRecord({ objId: s.objId, liqId: s.liqId, rhoLiq })
    if (!rec) return
    s.records = [...s.records, rec]
    s.concluded = false
    s.msg = `已记录第 ${s.records.length} 组：${rec.objName} 在${rec.liqName}中 → ${rec.phaseText}（G物 ${formatN(rec.G_N)}，F浮 ${formatN(rec.fBuoyN)}）。换物块或换液体再试。`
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
  const rhoLiq = liquidRho(s.liqId, s.brineRho)
  const eq = equilibrium(s.objId, rhoLiq)
  const st = eq.st
  const animating = !!s.anim
  const moving = animating && (s.anim.kind === 'drop' || s.anim.kind === 'adjust')
  const installedCount = ORDER.filter((k) => s.installed[k]).length
  const nextPart = ORDER.find((k) => !s.installed[k])
  const settled = s.phase === 'run' && s.dropped && !animating
  const key = trialKey(s.objId, s.liqId, rhoLiq)
  const already = !!findRecord(s.records, key)
  const canRecord = settled && !already
  const concl = concludeFloatSink(s.records)
  const showVals = settled || (animating && s.anim.kind === 'adjust' && s.anim.p > 0.4) || (animating && s.anim.kind === 'stir' && s.dropped)

  const phaseColor = PHASE_COLOR[st.phase]
  let statusHeading
  let stepTone = C_BLUE
  if (s.phase === 'build') { statusHeading = `装配器材 ${installedCount}/${ORDER.length}`; stepTone = C_ORANGE }
  else if (animating && s.anim.kind === 'drop') { statusHeading = '投放中…'; stepTone = C_BLUE }
  else if (animating && s.anim.kind === 'adjust') { statusHeading = '调盐水中 · 物块随密度浮沉'; stepTone = C_PURPLE }
  else if (animating) { statusHeading = '搅拌溶解中…'; stepTone = C_PURPLE }
  else if (!s.dropped) { statusHeading = '选好条件 · 点「▶ 投放物块」'; stepTone = C_BLUE }
  else if (already) { statusHeading = `${st.objName} → ${st.phaseText} · 这组已记录`; stepTone = phaseColor }
  else { statusHeading = `${st.objName} → ${st.phaseText} · 待记录`; stepTone = phaseColor }

  let runLabel
  if (animating && s.anim.kind === 'drop') runLabel = '⏳ 正在投放…'
  else if (animating && s.anim.kind === 'adjust') runLabel = '⏳ 搅拌中…看它浮沉'
  else if (animating) runLabel = '⏳ 搅拌溶解中…'
  else runLabel = s.dropped ? '↻ 重新投放' : '▶ 投放物块'

  const recLabel = moving
    ? '⏳ 等物块稳定后再记录'
    : !s.dropped
      ? '先点「▶ 投放物块」'
      : already
        ? '✓ 这组已记录 · 换条件再测'
        : `✓ 记录：${st.objName}·${liquidName(s.liqId, rhoLiq)} → ${st.phaseText}`

  const tipText = '口径（g = 10 N/kg）：木块 ρ = 0.6 g/cm³（100 cm³）、蜡块 0.9（80 cm³）、悬浮球 1.0（50 cm³）、鸡蛋 1.05（40 cm³）、实心铁块 7.9（10 cm³）、铁皮船平均密度 0.5（200 cm³）。盐水 ρ 1000–1200 kg/m³ 可调、步长 50（0.05 g/cm³；1.00 / 1.05 悬浮 / 1.10 …），模拟加盐/加水后搅拌溶解。漂浮、悬浮时 F浮 = G物；下沉沉底时 F浮 < G物，杯底支持力 N = G物 − F浮（F浮 + N = G物）。浸入比 = V排 ÷ V物；空心物体用平均密度比较。'

  /* ---------------- 结论区 ---------------- */
  let conclusionView
  if (!s.concluded) {
    conclusionView = {
      tone: 'hint', head: '结论区：',
      text: s.records.length === 0
        ? '先做实验再记录。要得结论：漂浮、悬浮、下沉三类状态各至少记录 1 组（例如 木块·水 → 漂浮；悬浮球·水 → 悬浮；铁块·水 → 下沉；或鸡蛋在盐水中调密度：沉底 → 悬浮 → 漂浮）。'
        : `已记录 ${s.records.length} 组（漂浮 ${concl.floatN} · 悬浮 ${concl.suspendN} · 下沉 ${concl.sinkN}）。${concl.done ? '三类状态都齐了，点「✓ 得出结论」。' : concl.hint}`,
    }
  } else if (concl.done) {
    conclusionView = { tone: 'ok', head: '结论：', text: `${concl.okText}\n${concl.lines.join('\n')}` }
  } else {
    conclusionView = { tone: 'part', head: '还不能下结论：', text: `${concl.hint}（已记录：漂浮 ${concl.floatN} · 悬浮 ${concl.suspendN} · 下沉 ${concl.sinkN}）` }
  }

  const recordRows = s.records.map((r) => (
    <div key={r.key} style={styles.recRow}>
      <b style={{ color: PHASE_COLOR[r.phase] }}>{r.liqName}·{r.objName} → {r.phaseText}</b>
      <span> · G物 {formatN(r.G_N)} · F浮 {formatN(r.fBuoyN)} · 浸入 {formatPct(r.submergedFrac)}{r.supportN > 0.0005 ? ` · N ${formatN(r.supportN)}` : ''}</span>
    </div>
  ))

  const htmlRead = [
    { k: 'G', label: 'G物 重力', val: showVals ? formatN(st.G_N) : '—', c: C_RED },
    { k: 'F', label: 'F浮 浮力', val: showVals ? formatN(st.fBuoyN) : '—', c: C_BLUE },
    { k: 'state', label: '状态', val: showVals ? PHASE_SHORT[st.phase] : '—', c: PHASE_COLOR[st.phase] },
    { k: 'N', label: '支持力 N', val: showVals ? formatN(st.supportN) : '—', c: C_TEAL },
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
          <span style={{ ...styles.benchTitle, ...(compact ? { fontSize: 11.4 } : null) }}>{compact ? '🧪 物体的浮沉条件' : '🧰 自己动手 · 物体的浮沉条件'}</span>
          <span style={{ ...styles.benchSub, ...(compact ? { fontSize: 9 } : null) }}>{s.phase === 'build' ? (compact ? '' : '按顺序逐件装配器材') : (compact ? '' : '漂浮 · 悬浮 · 下沉')}</span>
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
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🧊 物块（只改物块）</span>
                <b style={{ ...styles.ctlVal, color: C_ORANGE, ...(compact ? { fontSize: 9.4 } : null) }}>ρ物 = {formatRho(st.rhoObj)}</b>
              </div>
              <div style={{ ...styles.btnRow, flexWrap: 'wrap', rowGap: 4 }}>
                {OBJECT_ORDER.map((oid) => {
                  const o = OBJECTS[oid]
                  const on = s.objId === oid
                  return (
                    <button
                      key={oid}
                      type="button"
                      data-act="obj"
                      data-val={oid}
                      className={`res-sample${on ? ' is-on' : ''}`}
                      style={{ ...styles.surfBtn, ...styles.surfChip, ...(on ? styles.surfOn : null), ...(compact ? { fontSize: 9, padding: '4px 3px' } : null) }}
                      onClick={() => changeCond({ objId: oid }, o.name)}
                      title={`${o.name}：${o.note}，V = ${o.volumeCm3} cm³`}
                    >
                      {OBJ_BTN[oid]}
                    </button>
                  )
                })}
              </div>
            </div>

            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>💧 液体（只改液体）</span>
                <b style={{ ...styles.ctlVal, color: C_BLUE, ...(compact ? { fontSize: 9.4 } : null) }}>ρ液 = {formatRho(rhoLiq)}</b>
              </div>
              <div style={styles.btnRow}>
                {LIQUID_ORDER.map((lid) => {
                  const on = s.liqId === lid
                  return (
                    <button
                      key={lid}
                      type="button"
                      data-act="liq"
                      data-val={lid}
                      className={`res-sample${on ? ' is-on' : ''}`}
                      style={{ ...styles.surfBtn, ...(on ? styles.surfOn : null), ...(compact ? { fontSize: 9.2, padding: '4px 2px' } : null) }}
                      onClick={() => changeCond({ liqId: lid }, LIQUIDS[lid].name)}
                      title={lid === 'brine' ? '盐水：加盐/加水可把密度调到 1.00–1.20 g/cm³' : `${LIQUIDS[lid].name}：ρ = ${LIQUIDS[lid].rho / 1000} g/cm³`}
                    >
                      {LIQ_BTN[lid]}
                    </button>
                  )
                })}
              </div>
              {s.liqId === 'brine' && (
                <div style={{ ...styles.btnRow, marginTop: 4, gap: 4 }}>
                  <button
                    type="button"
                    data-act="salt-minus"
                    style={{ ...styles.stepBtn, ...(compact ? { fontSize: 9, padding: '4px 2px' } : null) }}
                    onClick={() => setBrine(s.brineRho - BRINE_STEP)}
                    title="加水稀释：ρ盐水 −0.05 g/cm³"
                  >
                    ＋水
                  </button>
                  <input
                    type="range"
                    data-role="brine"
                    aria-label="盐水密度"
                    min={BRINE_MIN}
                    max={BRINE_MAX}
                    step={BRINE_STEP}
                    value={s.brineRho}
                    onChange={(e) => setBrine(parseInt(e.target.value, 10))}
                    style={{ flex: 1, minWidth: 40, accentColor: C_BLUE }}
                  />
                  <button
                    type="button"
                    data-act="salt-plus"
                    style={{ ...styles.stepBtn, ...(compact ? { fontSize: 9, padding: '4px 2px' } : null) }}
                    onClick={() => setBrine(s.brineRho + BRINE_STEP)}
                    title="加盐：ρ盐水 +0.05 g/cm³"
                  >
                    加盐＋
                  </button>
                </div>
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
              onClick={startDrop}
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
                  <b style={{ color: c.val === '—' ? '#B0BEC5' : c.c, fontSize: compact ? 9.2 : 10.4, fontFamily: MONO }}>{c.val}</b>
                </div>
              ))}
            </div>

            {s.records.length > 0 && (
              <div style={styles.records} data-role="records">
                <div style={styles.recTitle}>
                  📋 记录表（{s.records.length} 组 · 漂浮 {concl.floatN} / 悬浮 {concl.suspendN} / 下沉 {concl.sinkN}）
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
function stateLine(st) {
  const rhoTxt = `ρ物 ${formatRho(st.rhoObj)} ${st.phase === 'float' ? '<' : st.phase === 'suspend' ? '=' : '>'} ρ液 ${formatRho(st.rhoLiq)}`
  if (st.phase === 'float') {
    return `${st.objName} 漂浮：F浮 = G物 = ${formatN(st.fBuoyN)}，V排 = ${st.displacedCm3.toFixed(0)} cm³（浸入 ${formatPct(st.submergedFrac)}、露出 ${formatPct(1 - st.submergedFrac)}）；${rhoTxt}。`
  }
  if (st.phase === 'suspend') {
    return `${st.objName} 悬浮在液体中：F浮 = G物 = ${formatN(st.fBuoyN)}，V排 = V物 = ${st.volumeCm3} cm³（浸没）；${rhoTxt}。`
  }
  return `${st.objName} 下沉、沉底：G物 ${formatN(st.G_N)} > F浮 ${formatN(st.fBuoyN)}，杯底支持力 N = ${formatN(st.supportN)}（F浮 + N = G物）；${rhoTxt}。`
}

function finishAnim(S, kind) {
  S.anim = null
  const rhoLiq = liquidRho(S.liqId, S.brineRho)
  const eq = equilibrium(S.objId, rhoLiq)
  if (kind === 'drop') {
    S.dropped = true
    S.msg = `${stateLine(eq.st)}点「✓ 记录」存下这一组。`
  } else if (kind === 'adjust') {
    S.msg = `搅拌后稳定：${stateLine(eq.st)}`
  } else {
    S.msg = `玻璃棒搅拌完毕：ρ盐水 = ${formatRho(rhoLiq)} 已溶解均匀。${S.dropped ? '' : '点「▶ 投放物块」看物块怎么浮沉。'}`
  }
  tickSound()
}

/* ================================================================== */
/* 视图：由 (dropped / 条件 / 动画进度 p) 推出画布上的摆放与读数         */
/* ================================================================== */
function viewOf(s) {
  const rhoLiq = liquidRho(s.liqId, s.brineRho)
  const { st, g, finalBottom } = equilibrium(s.objId, rhoLiq)
  const dispFinal = st.displacedCm3
  const base = { objId: s.objId, liqId: s.liqId, rhoLiq, filled: true, beaker: true, rod: 'rest' }
  const arrowsOf = (cy, show) => ({ cy, G: st.G_N, F: st.fBuoyN, N: st.supportN, show })
  const a = s.anim
  if (!a) {
    if (!s.dropped) {
      return { ...base, displacedCm3: 0, obj: { cx: FS_BLOCK_HOME.cx, bottomY: FS_BLOCK_HOME.bottomY }, arrows: null }
    }
    return { ...base, displacedCm3: dispFinal, obj: { cx: FS_BEAKER.cx, bottomY: finalBottom }, arrows: arrowsOf(finalBottom - g.h / 2, true) }
  }
  const p = clamp01(a.p)
  if (a.kind === 'drop') {
    const wy0 = fsLiquidY(0)
    const hoverBottom = wy0 - 16
    const entryBottom = st.phase === 'suspend' ? finalBottom : wy0 + g.h * 0.99
    if (p < 0.28) {
      const e = easeInOut(p / 0.28)
      return { ...base, displacedCm3: 0, obj: { cx: lerp(FS_BLOCK_HOME.cx, FS_BEAKER.cx, e), bottomY: lerp(FS_BLOCK_HOME.bottomY, hoverBottom, e) }, arrows: null }
    }
    if (p < 0.42) {
      const e = easeInOut((p - 0.28) / 0.14)
      const bottom = lerp(hoverBottom, entryBottom, e)
      const frac = clamp01((bottom - wy0) / g.h)
      return { ...base, displacedCm3: dispFinal * frac, obj: { cx: FS_BEAKER.cx, bottomY: bottom }, arrows: null }
    }
    const e = easeInOut(clamp01((p - 0.42) / 0.58))
    const bottom = lerp(entryBottom, finalBottom, e)
    return { ...base, displacedCm3: dispFinal, obj: { cx: FS_BEAKER.cx, bottomY: bottom }, arrows: arrowsOf(bottom - g.h / 2, p > 0.55) }
  }
  if (a.kind === 'adjust') {
    const e = easeInOut(p)
    const bottom = lerp(a.fromBottom, finalBottom, e)
    const displaced = lerp(a.fromDisplaced, dispFinal, e)
    const cy = bottom - g.h / 2
    return { ...base, displacedCm3: displaced, obj: { cx: FS_BEAKER.cx, bottomY: bottom }, arrows: arrowsOf(cy, true), rod: 'stir', stirK: p }
  }
  // 仅搅拌（物块还在托盘上）
  return { ...base, displacedCm3: 0, obj: { cx: FS_BLOCK_HOME.cx, bottomY: FS_BLOCK_HOME.bottomY }, arrows: null, rod: 'stir', stirK: p }
}

/* ================================================================== */
/* 画布绘制（设计坐标 720×480，原点居中）                              */
/* ================================================================== */
/* 实验台画面横向偏移：让 烧杯—托盘—玻璃棒 这一组器材在宽画布里居中（读数卡/提示条不偏移） */
const SCENE_TX = 142

function drawScene(ctx, S, clock, compact) {
  if (S.phase === 'build') {
    const ins = S.installed
    ctx.save()
    ctx.translate(SCENE_TX, 0)
    drawFloatSinkScene(ctx, {
      objId: S.objId, liqId: S.liqId, rhoLiq: liquidRho(S.liqId, S.brineRho),
      beaker: !!ins.beaker, filled: !!ins.water, displacedCm3: 0,
      obj: ins.block ? { cx: FS_BLOCK_HOME.cx, bottomY: FS_BLOCK_HOME.bottomY } : null,
      arrows: null, rod: ins.rod ? 'rest' : null, t: clock, label: false,
    })
    const next = ORDER.find((k) => !ins[k])
    const n = ORDER.filter((k) => ins[k]).length
    if (next) drawNextGhost(ctx, GHOSTS[next], clock, ORDER.indexOf(next))
    ctx.restore()
    drawBuildBanner(ctx, `🧰 装配器材（${n}/${ORDER.length}）`, next ? `下一件：${INFO[next].name} — ${INFO[next].tip}` : '', compact)
    return
  }
  const vw = viewOf(S)
  ctx.save()
  ctx.translate(SCENE_TX, 0)
  drawFloatSinkScene(ctx, { ...vw, t: clock, rod: S.anim && S.anim.kind === 'stir' ? 'stir' : vw.rod === 'stir' ? 'stir' : vw.rod, stirK: vw.stirK ?? 0 })
  ctx.restore()
  const rhoLiq = liquidRho(S.liqId, S.brineRho)
  const st = objectState(S.objId, rhoLiq)
  const animating = !!S.anim
  const moving = animating && (S.anim.kind === 'drop' || S.anim.kind === 'adjust')
  const settled = S.dropped && !animating
  const showVals = settled || (animating && S.anim.kind === 'adjust' && S.anim.p > 0.4) || (animating && S.anim.kind === 'stir' && S.dropped)
  const phText = PHASE_SHORT[st.phase]
  const phColor = PHASE_COLOR[st.phase]
  const subState = st.phase === 'float' ? `浸入 ${formatPct(st.submergedFrac)} · 露出 ${formatPct(1 - st.submergedFrac)}`
    : st.phase === 'suspend' ? `浸没 100% · V排 = V物` : `沉底 · 浸没 100%`
  void moving
  drawReadCards(ctx, [
    { label: '物重 G物 = ρ物·g·V物', value: showVals ? formatN(st.G_N) : '—', active: showVals, color: C_RED, sub: `${st.objName} ${formatRho(st.rhoObj)} · ${st.volumeCm3} cm³`, lit: showVals },
    { label: '浮力 F浮 = ρ液·g·V排', value: showVals ? formatN(st.fBuoyN) : '—', active: showVals, color: C_BLUE, sub: showVals ? `V排 ${st.displacedCm3.toFixed(0)} cm³ · ρ液 ${formatRho(rhoLiq)}` : 'F浮 与 G物 谁大？', lit: showVals },
    { label: '状态（ρ物 与 ρ液）', value: showVals ? phText : '—', active: showVals, color: phColor, sub: showVals ? subState : '漂浮 / 悬浮 / 下沉', lit: showVals },
    { label: '杯底支持力 N', value: showVals ? formatN(st.supportN) : '—', active: showVals, color: C_TEAL, sub: showVals ? (st.phase === 'sink' ? 'F浮 + N = G物' : 'F浮 = G物 · N = 0') : '只有沉底才有 N', lit: showVals },
  ], compact)
}

/* ================================================================== */
/* 样式（与 NbArchimedesLab 同一套实验台外观）                            */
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
  surfChip: { flex: '1 1 28%', minWidth: 0, padding: '5px 2px', fontSize: 10.4 },
  surfOn: { border: '1.5px solid #00897B', background: '#E0F2F1', color: '#00695C', fontWeight: 800 },
  stepBtn: { border: '1px solid #CFD8DC', background: '#fff', color: '#1565C0', borderRadius: 6, padding: '4px 6px', fontSize: 10, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap' },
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