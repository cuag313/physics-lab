/**
 * NbPressureLab.jsx — Tab2「自己动手」：探究压力作用效果的影响因素 · 写实实验台
 * 对标：NOBOOK 海绵形变（正放 → 加砝码 → 倒放）+ 学科网动画（压力/受力面积/凹陷记录表）+ 帧理 SVG（读数卡常驻）。
 * 五段式：装（4 件按序装配）→ 调（换朝向 / 加减砝码）→ 跑（放上小桌、压入海绵）
 *         → 读（四张读数卡：F / S / p / 凹陷深度 + 记录表）→ 结（按记录自动推断结论）
 * 器材画法统一来自 pressureRig.js（PPC = 9.0 px/cm，1:1 实物折算）。
 */
import React, { useEffect, useRef, useState } from 'react'
import {
  WEIGHT_MAX, ORIENTS, ORIENT_IDS,
  orientOf, contactAreaCm2, forceN, pressurePa, indentCm,
  formatPa, formatArea, formatForce, formatIndent,
  recordKey, makeRecord, concludeFromRecords,
} from './pressureModel'
import {
  drawPressureRoom, drawSponge, drawTable, drawHook50, drawRuler,
  drawForceArrow, drawPressureTag, tableGeom, drawGhost, card, tagC, txt,
} from './pressureRig'

const MONO = 'Consolas, "Courier New", monospace'
const C_RED = '#C62828'
const C_BLUE = '#1565C0'
const C_PURPLE = '#6A1B9A'
const C_ORANGE = '#E65100'
const C_GREEN = '#2E7D32'

const ORDER = ['sponge', 'table', 'weights', 'ruler']
const PART_INFO = {
  sponge: { name: '海绵', tip: '24×16×6 cm，形变明显（转换法）' },
  table: { name: '小桌', tip: '重 2.0 N（200 g），桌面 8×8 cm，4 条腿各 1×1 cm' },
  weights: { name: '砝码', tip: '钩码 2 只，每只 0.5 N（50 g）' },
  ruler: { name: '刻度尺', tip: '0–6 cm 立在海绵右侧，读凹陷深度' },
}
const NEXT_BTN = {
  sponge: '摆好海绵', table: '放上小桌', weights: '备好砝码（2 只）', ruler: '立好刻度尺',
}
const INSTALL_MSG = {
  sponge: '海绵（24×16×6 cm）已放在水平桌面上。它形变明显，用来「显示」压力的作用效果（转换法）。',
  table: '小桌（重 2.0 N）已备好，先悬空提着。桌面 8×8 cm，四条桌腿各 1×1 cm —— 正放和倒放，受力面积大不一样。',
  weights: '砝码（2 只，每只 0.5 N）已立在桌边：加到小桌上就是增大压力，每次加 1 只。',
  ruler: '刻度尺（0–6 cm）已立在海绵右侧，0 刻度对齐海绵原顶面。四件齐了！先选朝向，再点「▶ 放上小桌」。',
}
const INIT_MSG = '按顺序装配：① 海绵 → ② 小桌 → ③ 砝码（2 只）→ ④ 刻度尺。点橙色按钮，或直接点画布上亮着的虚线框。'

/* 悬空高度（cm）：未压入时小桌被提着，不碰海绵 */
const HOVER_CM = 1.6
/* 桌边备用砝码位置 */
const DESK_W = [[150, 216], [180, 216]]

/* 虚线框位置（画布世界坐标） */
const GHOSTS = {
  sponge: { x: -146, y: 84, w: 256, h: 94, txt: '① 海绵' },
  table: { x: -66, y: 34, w: 96, h: 70, txt: '② 小桌' },
  weights: { x: 126, y: 180, w: 84, h: 48, txt: '③ 砝码' },
  ruler: { x: 100, y: 98, w: 36, h: 78, txt: '④ 刻度尺' },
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
    installed: { sponge: false, table: false, weights: false, ruler: false },
    orient: 'legs',
    weightCount: 0,
    tableState: 'hover', // hover | falling | settled | lifting
    liftCm: HOVER_CM,
    sinkCm: 0,
    anim: null,
    lastResult: null,
    records: [],
    concluded: false,
    clock: 0,
    msg: INIT_MSG,
  }
}

/* ---------------- 器材小图标（侧栏） ---------------- */
function PartThumb({ kind, small }) {
  const H = small ? 24 : 34
  const common = { width: '100%', height: H, viewBox: '0 0 64 44', preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': true }
  if (kind === 'sponge') {
    return (
      <svg {...common}>
        <polygon points="8,20 54,20 60,11 14,11" fill="#fbe593" />
        <rect x="8" y="20" width="46" height="16" rx="2.5" fill="#eecb57" />
        {[[16, 25], [26, 30], [37, 24], [45, 31], [22, 22], [33, 29], [50, 26], [12, 31]].map(([x, y], i) => (
          <ellipse key={i} cx={x} cy={y} rx={i % 3 === 0 ? 2 : 1.3} ry={1.1} fill="#b8901f" opacity="0.5" />
        ))}
      </svg>
    )
  }
  if (kind === 'table') {
    return (
      <svg {...common}>
        <polygon points="14,13 48,13 53,8 19,8" fill="#f5d9a8" />
        <rect x="14" y="13" width="34" height="4" fill="#c9985c" />
        <rect x="16.5" y="17" width="3.2" height="17" fill="#c9985c" />
        <rect x="42.3" y="17" width="3.2" height="17" fill="#c9985c" />
        <rect x="20" y="14.5" width="3.2" height="17" fill="#a97b45" />
        <rect x="39" y="14.5" width="3.2" height="17" fill="#a97b45" />
      </svg>
    )
  }
  if (kind === 'weights') {
    return (
      <svg {...common}>
        {[21, 43].map((cx) => (
          <g key={cx}>
            <circle cx={cx} cy="11" r="3.2" fill="none" stroke="#a8853a" strokeWidth="2" />
            <rect x={cx - 3} y="13" width="6" height="3.4" fill="#c9a548" />
            <rect x={cx - 8.5} y="15" width="17" height="17" rx="2.4" fill="#e0b552" />
            <rect x={cx - 5.4} y="16" width="3" height="15" fill="#f8e9ae" />
            <ellipse cx={cx} cy="15.4" rx="8.5" ry="2" fill="#f3de97" />
          </g>
        ))}
      </svg>
    )
  }
  return (
    <svg {...common}>
      <rect x="24" y="4" width="15" height="36" rx="2" fill="#d6ecfa" stroke="#8fb6ce" strokeWidth="1.4" />
      {[9, 15, 21, 27, 33].map((y, i) => (
        <g key={y}>
          <line x1="24.6" y1={y} x2={i % 2 === 0 ? 33 : 30} y2={y} stroke="#37474f" strokeWidth="1.2" />
          {i % 2 === 0 && <text x="34" y={y + 1.6} fontSize="4.6" fill="#37474f" textAnchor="middle" fontWeight="700">{i / 2}</text>}
        </g>
      ))}
      <path d="M19 14 L19 28" stroke="#c62828" strokeWidth="1.6" />
      <path d="M19 30 L16.4 25.6 L21.6 25.6 Z" fill="#c62828" />
    </svg>
  )
}

export default function NbPressureLab() {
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

      // 压入 / 提起动画
      if (s.anim) {
        const a = s.anim
        const p = Math.min(1, (clock - a.t0) / a.dur)
        const ee = easeInOut(p)
        if (a.kind === 'press') {
          s.liftCm = a.fromLift * (1 - ee)
          s.sinkCm = a.dSinkCm * ee
          if (p >= 1) {
            s.anim = null
            s.liftCm = 0
            s.sinkCm = a.dSinkCm
            s.tableState = 'settled'
            const rec = makeRecord(s.orient, s.weightCount)
            s.lastResult = rec
            if (rec) {
              s.msg = `小桌「${rec.orientName}」压在海绵上：压力 ${formatForce(rec.forceN)}，受力面积 ${formatArea(rec.areaCm2)} → 压强 ${formatPa(rec.pressurePa)}，海绵凹陷 ${formatIndent(rec.indentCm)}。点「✓ 记录」按钮。`
            }
            dingSound()
          }
        } else {
          // lift
          s.liftCm = HOVER_CM * ee
          s.sinkCm = a.dSinkCm * (1 - ee)
          if (p >= 1) {
            s.anim = null
            s.liftCm = HOVER_CM
            s.sinkCm = 0
            s.tableState = 'hover'
          }
        }
      }

      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const sc = R.k * (R.dpr || 1)
      ctx.setTransform(sc, 0, 0, sc, canvas.width / 2, canvas.height / 2)
      drawScene(ctx, s, R.W, R.H, clock, compactRef.current)
      ctx.restore()

      const key = `${s.phase}|${ORDER.filter((k) => s.installed[k]).length}|${s.tableState}|${s.orient}|${s.weightCount}|${s.records.length}|${s.concluded}|${s.lastResult ? s.lastResult.key : ''}|${s.msg}`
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
      s.tableState = 'hover'
      s.liftCm = HOVER_CM
      s.sinkCm = 0
      s.msg = '四件齐了！现在保持「正放、0 个砝码」，点「▶ 放上小桌」看海绵凹陷多深。'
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

  function changeOrient(id) {
    const s = S_.current
    if (s.phase !== 'run' || s.anim || !ORIENT_IDS.includes(id) || s.orient === id) return
    const o = orientOf(id)
    s.orient = id
    s.lastResult = null
    s.tableState = 'hover'
    s.liftCm = HOVER_CM
    s.sinkCm = 0
    s.concluded = false
    s.msg = `小桌改为「${o.name}（${o.pose}）」：受力面积 ${formatArea(contactAreaCm2(id))}，上一次读数作废；重新点「▶ 放上小桌」测一次。`
    unlockAudio()
    tickSound()
    bump()
  }

  function changeWeight(delta) {
    const s = S_.current
    if (s.phase !== 'run' || s.anim) return
    const n = s.weightCount + delta
    if (n < 0 || n > WEIGHT_MAX) return
    s.weightCount = n
    s.lastResult = null
    s.tableState = 'hover'
    s.liftCm = HOVER_CM
    s.sinkCm = 0
    s.concluded = false
    s.msg = `小桌上砝码 ${n} 个 → 压力 F = ${forceN(n).toFixed(1)} N：上一次的读数作废，重新点「▶ 放上小桌」测一次。`
    unlockAudio()
    tickSound()
    bump()
  }

  function startPress() {
    const s = S_.current
    if (s.phase !== 'run' || s.anim || s.tableState !== 'hover') return
    const d = indentCm(s.orient, s.weightCount) ?? 0
    s.anim = { kind: 'press', t0: s.clock, dur: 0.9, fromLift: HOVER_CM, dSinkCm: d }
    s.tableState = 'falling'
    s.lastResult = null
    s.concluded = false
    s.msg = `小桌「${orientOf(s.orient).name}」正在放入海绵…观察海绵凹陷多深。`
    unlockAudio()
    tickSound()
    bump()
  }

  function liftTable() {
    const s = S_.current
    if (s.phase !== 'run' || s.anim || s.tableState !== 'settled') return
    const d = indentCm(s.orient, s.weightCount) ?? 0
    s.anim = { kind: 'lift', t0: s.clock, dur: 0.34, dSinkCm: d }
    s.tableState = 'lifting'
    s.lastResult = null
    s.msg = '提起小桌：海绵恢复原状（海绵有弹性，可以反复使用）。'
    unlockAudio()
    tickSound()
    bump()
  }

  function onRecord() {
    const s = S_.current
    if (s.phase !== 'run' || s.tableState !== 'settled' || !s.lastResult) return
    const key = recordKey(s.lastResult.orientId, s.lastResult.weightCount)
    if (s.records.some((r) => r.key === key)) return
    const rec = makeRecord(s.lastResult.orientId, s.lastResult.weightCount)
    if (!rec) return
    s.records = [...s.records, rec]
    s.concluded = false
    s.msg = `已记录：${rec.orientName} · 砝码 ${rec.weightCount} 个（压力 ${formatForce(rec.forceN)}）· 受力面积 ${formatArea(rec.areaCm2)} → 压强 ${formatPa(rec.pressurePa)}，凹陷 ${formatIndent(rec.indentCm)}（共 ${s.records.length} 组）。`
    unlockAudio()
    dingSound()
    bump()
  }

  function onConclude() {
    const s = S_.current
    if (s.phase !== 'run' || s.anim) return
    const c = concludeFromRecords(s.records)
    s.concluded = true
    s.msg = c.done
      ? '两类对比都齐了：压力一定时，受力面积越小效果越明显；受力面积一定时，压力越大效果越明显 ✓'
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
  const F = forceN(s.weightCount)
  const S = contactAreaCm2(s.orient) ?? 0
  const animating = !!s.anim
  const settled = s.tableState === 'settled' && !animating
  const already = s.lastResult ? s.records.some((r) => r.key === s.lastResult.key) : false
  const canRecord = s.phase === 'run' && settled && !!s.lastResult && !already
  const canPress = s.phase === 'run' && s.tableState === 'hover' && !animating
  const canLift = s.phase === 'run' && settled
  const concl = concludeFromRecords(s.records)

  let statusHeading = `装配器材 ${installedCount}/4`
  let stepTone = C_ORANGE
  if (s.phase === 'run') {
    if (animating && s.tableState === 'falling') { statusHeading = '第 3 步 · 小桌压入海绵…'; stepTone = C_BLUE }
    else if (animating && s.tableState === 'lifting') { statusHeading = '提起小桌…'; stepTone = C_BLUE }
    else if (settled && s.lastResult && !already) { statusHeading = '已读数 · 待记录'; stepTone = C_GREEN }
    else { statusHeading = '第 1 步 · 换朝向 / 加减砝码 → 放上小桌'; stepTone = C_BLUE }
  }

  let conclusionView
  if (!s.concluded) {
    conclusionView = {
      tone: 'hint', head: '结论区：',
      text: s.records.length === 0
        ? '先把小桌放上海绵，读出凹陷并记录。至少：同一砝码数下正放+倒放各一次（比受力面积），同一朝向加砝码再测一次（比压力）。'
        : `已记录 ${s.records.length} 组。${concl.hint || '两类对比都齐了，点「✓ 得出结论」。'}`,
    }
  } else if (concl.done) {
    conclusionView = {
      tone: 'ok', head: '结论：',
      text: `① ${concl.areaText}\n② ${concl.forceText}\n${concl.summary}`,
    }
  } else if (concl.areaOk || concl.forceOk) {
    conclusionView = {
      tone: 'part', head: '已得出一条结论：',
      text: `${concl.areaOk ? `① ${concl.areaText}` : `① ${concl.forceText}`}\n还差一步：${concl.hint}`,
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
            {s.phase === 'build' ? (compact ? '' : '点橙色「▶」按钮逐件装配') : (compact ? '换向 · 加码 · 放桌 · 读数' : '换向 · 加码 · 放桌 · 读数 · 记录')}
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
                <PartThumb kind={k} small={compact} />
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
            ▶ {NEXT_BTN[nextPart || 'sponge']}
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
            {/* ① 朝向 → 受力面积 */}
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🔄 小桌朝向（只改受力面积）</span>
                <b style={{ ...styles.ctlVal, color: C_BLUE, fontFamily: MONO, ...(compact ? { fontSize: 10 } : null) }}>
                  S = {formatArea(S)}
                </b>
              </div>
              <div style={styles.btnRow}>
                {ORIENTS.map((x) => {
                  const on = s.orient === x.id
                  return (
                    <button
                      key={x.id}
                      type="button"
                      data-orient={x.id}
                      className={`res-sample${on ? ' is-on' : ''}`}
                      disabled={animating}
                      style={{ ...styles.surfBtn, ...(on ? styles.surfOn : null), ...(animating ? styles.actBtnDim : null), ...(compact ? { fontSize: 9.4, padding: '4px 2px' } : null) }}
                      onClick={() => changeOrient(x.id)}
                      title={`${x.name}：${x.pose}，${x.note}`}
                    >
                      {x.name}<span style={{ fontWeight: 600, opacity: 0.75, fontSize: compact ? 8 : 9 }}>（{x.pose}）</span>
                    </button>
                  )
                })}
              </div>
              <div style={{ fontSize: compact ? 8.2 : 8.8, color: '#78909C', lineHeight: 1.4 }}>
                正放：4 条腿着海绵（4×1.0 cm²）· 倒放：整块桌面着海绵（8×8 cm²）
              </div>
            </div>

            {/* ② 砝码 → 压力 */}
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🟡 砝码 → 改变压力</span>
                <b style={{ ...styles.ctlVal, color: C_RED, fontFamily: MONO, ...(compact ? { fontSize: 10 } : null) }}>
                  {s.weightCount} 个 · F = {F.toFixed(1)} N
                </b>
              </div>
              <div style={styles.btnRow}>
                <button
                  type="button"
                  className="res-ghost"
                  data-act="remove-weight"
                  disabled={animating || s.weightCount <= 0}
                  style={{ ...styles.ghostBtn, flex: 1, ...((animating || s.weightCount <= 0) ? styles.actBtnDim : null), ...(compact ? { padding: '6px 4px', fontSize: 10.5 } : null) }}
                  onClick={() => changeWeight(-1)}
                >
                  － 减砝码
                </button>
                <button
                  type="button"
                  className="res-ghost"
                  data-act="add-weight"
                  disabled={animating || s.weightCount >= WEIGHT_MAX}
                  style={{ ...styles.ghostBtn, flex: 1, ...((animating || s.weightCount >= WEIGHT_MAX) ? styles.actBtnDim : null), ...(compact ? { padding: '6px 4px', fontSize: 10.5 } : null) }}
                  onClick={() => changeWeight(1)}
                >
                  ＋ 加砝码
                </button>
              </div>
            </div>

            {/* ③ 放上 / 提起 */}
            <div style={styles.ctlBox}>
              <button
                type="button"
                className="res-primary res-start res-drive"
                data-act="press"
                disabled={!canPress}
                style={{ ...styles.actBtn, ...(canPress ? null : styles.actBtnDim), ...(compact ? { padding: '6px 4px', fontSize: 10.8 } : null) }}
                onClick={startPress}
              >
                {s.tableState === 'falling' ? '⏳ 小桌压入海绵中…' : '▶ 放上小桌（读出凹陷）'}
              </button>
              <button
                type="button"
                className="res-ghost"
                data-act="lift"
                disabled={!canLift}
                style={{ ...styles.ghostBtn, ...(canLift ? null : styles.actBtnDim), ...(compact ? { padding: '5px 4px', fontSize: 10 } : null) }}
                onClick={liftTable}
              >
                {s.tableState === 'lifting' ? '⏳ 提起中…' : '↺ 提起小桌'}
              </button>
              <div style={{ fontSize: compact ? 8.4 : 9, color: '#78909C', lineHeight: 1.45 }}>
                放上后小桌静止：压力 <b style={{ color: '#455A64' }}>F = 桌重 + 砝码重</b>；凹陷越深 → 压力作用效果越明显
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
              {animating || (s.tableState !== 'settled')
                ? '⏳ 放稳后再记录'
                : already
                  ? '✓ 这组已记录'
                  : s.lastResult
                    ? `✓ 记录：${s.lastResult.orientName} ${s.lastResult.weightCount} 个 → ${formatPa(s.lastResult.pressurePa)}`
                    : '记录读数（先放上小桌）'}
            </button>

            {/* 读数四格（与画布读数卡同源） */}
            <div className="res-readrow" style={styles.readRow}>
              {[
                { label: '压力 F', value: formatForce(F), color: C_RED },
                { label: '受力面积 S', value: formatArea(S), color: C_BLUE },
                { label: '压强 p', value: settled && s.lastResult ? formatPa(s.lastResult.pressurePa) : '—', color: C_PURPLE },
                { label: '凹陷深度', value: settled && s.lastResult ? formatIndent(s.lastResult.indentCm) : '—', color: C_ORANGE },
              ].map((c) => (
                <div key={c.label} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8.2 } : null) }}>
                  <span>{c.label}</span>
                  <b style={{ color: c.color, fontSize: compact ? 9.4 : 11, fontFamily: MONO }}>{c.value}</b>
                </div>
              ))}
            </div>

            {s.records.length > 0 && (
              <div style={styles.records} data-role="records">
                <div style={styles.recTitle}>📋 记录表（{s.records.length} 组）· 朝向 / 压力 / 受力面积 / 压强 / 凹陷</div>
                {s.records.map((r) => (
                  <div key={r.key} style={styles.recRow}>
                    <b style={{ color: C_BLUE }}>{r.orientName}</b>
                    <span> · {r.weightCount} 个 · </span>
                    <span>F = {r.forceN.toFixed(1)} N</span>
                    <span> · S = {r.areaCm2.toFixed(1)} cm²</span>
                    <span> · <b style={{ color: C_PURPLE, fontFamily: MONO }}>p = {formatPa(r.pressurePa)}</b></span>
                    <span> · 凹陷 {formatIndent(r.indentCm)}</span>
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
                💡 <b>口径</b>：g 取 10 N/kg；小桌 2.0 N（200 g），钩码每只 0.5 N（50 g，最多 2 只）→ 压力 F = 2.0 / 2.5 / 3.0 N；受力面积 S：正放 = 4 条腿 4×1.0 cm² = 4.0 cm²，倒放 = 桌面 8.0×8.0 cm = 64.0 cm²；p = F/S：正放 5.00 / 6.25 / 7.50 kPa，倒放 312.5 / 390.6 / 468.8 Pa。海绵凹陷深度为教学示意口径（弹性限度内 d = 0.040 cm/kPa × p，上限 3.00 cm；凹陷不超过桌腿长 4 cm，桌腿仍露 1 cm、桌面不没入海绵）：正放 2.00 / 2.50 / 3.00 cm，倒放 0.13 / 0.16 / 0.19 cm。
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
  const F = forceN(s.weightCount)
  const S = contactAreaCm2(s.orient) ?? 0
  const o = orientOf(s.orient)
  const settled = s.tableState === 'settled'
  const p = pressurePa(s.orient, s.weightCount)
  const d = indentCm(s.orient, s.weightCount) ?? 0
  const w = 163
  const gap = 9
  const h = 74
  const y = -228
  const x0 = compact ? -288 : -(w * 4 + gap * 3) / 2 // 手机横屏：右移让开「动手任务」气泡
  const cards = [
    {
      label: '压力 F', value: formatForce(F), color: '#C62828',
      sub: `小桌 2.0 N + ${s.weightCount}×0.5 N`,
    },
    {
      label: '受力面积 S', value: formatArea(S), color: '#1565C0',
      sub: o && o.id === 'legs' ? '四腿：4 × 1.0 cm²' : '桌面：8.0 × 8.0 cm²',
    },
    {
      label: '压强 p = F/S', value: settled ? formatPa(p) : '—', color: '#6A1B9A',
      sub: settled ? '1 Pa = 1 N/m²' : '放上小桌后读出',
    },
    {
      label: '海绵凹陷深度', value: settled ? formatIndent(d) : '—', color: '#E65100',
      sub: settled ? '同一块海绵 · 越深越明显' : '看刻度尺读数',
    },
  ]
  cards.forEach((c, i) => {
    const x = x0 + i * (w + gap)
    card(ctx, x, y, w, h, { r: 11, fill: 'rgba(255,255,255,0.97)', stroke: settled ? '#C8D6E5' : '#E3EAF2', lw: 1.3 })
    txt(ctx, c.label, x + w / 2, y + 15, { color: '#78909C', fs: 9.6, weight: 800, align: 'center' })
    txt(ctx, c.value, x + w / 2, y + 39, { color: settled ? c.color : '#B0BEC5', fs: 20, weight: 900, align: 'center', font: MONO })
    txt(ctx, c.sub, x + w / 2, y + 61, { color: '#90A4AE', fs: 7.6, weight: 700, align: 'center' })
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
    txt(ctx, `下一件：${PART_INFO[next].name} — ${PART_INFO[next].tip}`, bx0 + 16, -187, { color: `rgba(230,81,0,${0.75 + 0.25 * pulse})`, fs: 11.5, weight: 700 })
  }
}

function drawCoachBanner(ctx, s) {
  const o = orientOf(s.orient)
  const F = forceN(s.weightCount)
  const S = contactAreaCm2(s.orient) ?? 0
  const p = pressurePa(s.orient, s.weightCount)
  const d = indentCm(s.orient, s.weightCount) ?? 0
  const animating = !!s.anim
  let title
  let sub
  let bg = 'rgba(255,255,255,0.95)'
  let stroke = '#DDE5ED'
  let color = '#37474F'
  if (s.tableState === 'falling' && animating) {
    title = '小桌正在压入海绵…'
    sub = '看海绵凹陷多深：凹陷越深，压力作用效果越明显（转换法）'
    bg = 'rgba(227,242,253,0.95)'; stroke = '#90CAF9'; color = '#0D47A1'
  } else if (s.tableState === 'lifting' && animating) {
    title = '提起小桌…'
    sub = '海绵恢复原状（有弹性，可反复实验）'
    bg = 'rgba(227,242,253,0.95)'; stroke = '#90CAF9'; color = '#0D47A1'
  } else if (s.lastResult) {
    const already = s.records.some((r) => r.key === s.lastResult.key)
    title = `凹陷 ${formatIndent(d)} · p = ${formatPa(p)}`
    sub = already
      ? `已记录：${o.name} · 砝码 ${s.weightCount} 个（F = ${F.toFixed(1)} N，S = ${formatArea(S)}）。换条件再测下一组`
      : `F = ${F.toFixed(1)} N，S = ${formatArea(S)} → p = F/S = ${formatPa(p)}；点右侧「✓ 记录」`
    bg = 'rgba(232,245,233,0.95)'; stroke = '#81C784'; color = '#1B5E20'
  } else if (s.records.length > 0) {
    title = '已提起小桌：换一个条件，再放上去测下一组'
    sub = '控制变量：只改一个量（朝向 或 砝码），其余保持不变'
    bg = 'rgba(255,248,231,0.95)'; stroke = '#E6C37A'; color = '#8A5A00'
  } else {
    title = '① 选朝向 / 加减砝码 → ② 点「▶ 放上小桌」'
    sub = '小桌先悬空提着；放上去后海绵被压出凹陷，凹陷越深效果越明显'
    bg = 'rgba(255,248,231,0.95)'; stroke = '#E6C37A'; color = '#8A5A00'
  }
  card(ctx, -238, -72, 476, 70, { r: 14, fill: bg, stroke, lw: 1.4 })
  txt(ctx, title, 0, -48, { color, fs: 15.2, weight: 900, align: 'center' })
  txt(ctx, sub, 0, -25, { color: '#546E7A', fs: 9.6, weight: 700, align: 'center' })
}

function drawScene(ctx, s, W, H, clock, compact = false) {
  drawPressureRoom(ctx, W, H)
  const inst = s.installed

  if (s.phase === 'build') {
    if (inst.sponge) drawSponge(ctx, { orient: 'legs', sinkCm: 0 })
    if (inst.table) drawTable(ctx, tableGeom('legs', 0, 0, HOVER_CM))
    if (inst.weights) {
      for (let i = 0; i < WEIGHT_MAX; i++) drawHook50(ctx, DESK_W[i][0], DESK_W[i][1])
    }
    if (inst.ruler) drawRuler(ctx, { sinkCm: 0, active: false })
    drawBuildBanner(ctx, s, clock, compact)
    const next = ORDER.find((k) => !inst[k])
    if (next) {
      const gh = GHOSTS[next]
      drawGhost(ctx, gh.x, gh.y, gh.w, gh.h, gh.txt, clock, ORDER.indexOf(next))
    }
    return
  }

  // 运行阶段：海绵（含压痕）→ 小桌（含钩码）→ 桌边备用钩码 → 刻度尺 → 受力标注
  const settled = s.tableState === 'settled'
  drawSponge(ctx, { orient: s.orient, sinkCm: s.sinkCm })
  const g = tableGeom(s.orient, s.weightCount, s.sinkCm, s.liftCm)
  drawTable(ctx, g)
  for (let i = s.weightCount; i < WEIGHT_MAX; i++) {
    drawHook50(ctx, DESK_W[i][0], DESK_W[i][1])
  }
  drawRuler(ctx, { sinkCm: s.sinkCm, active: settled })
  if (settled && s.sinkCm > 0.01) {
    drawForceArrow(ctx, g, s.weightCount, { labels: true })
    drawPressureTag(ctx, s.orient, s.weightCount)
  }

  drawReadCards(ctx, s, compact)
  const o = orientOf(s.orient)
  tagC(ctx, 0, -134, `朝向：${o.name}（${o.pose}）· 砝码 ${s.weightCount} 个 · 压力 ${formatForce(forceN(s.weightCount))}`, {
    bg: 'rgba(255,248,231,0.96)', stroke: '#E6C37A', color: '#8A5A00', fs: 9.6, h: 20, padX: 12,
  })
  drawCoachBanner(ctx, s)
}

/* ================================================================== */
/* 样式（与 NbFrictionLab / NbDensityLab 同一套实验台外观）             */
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
  readRow: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 },
  readCard: { display: 'flex', flexDirection: 'column', gap: 2, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '4px 5px', fontSize: 9, color: '#78909C', minWidth: 0 },
  records: { display: 'flex', flexDirection: 'column', gap: 3, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '5px 7px', fontSize: 9.4, color: '#455A64', lineHeight: 1.5, fontFamily: MONO },
  recTitle: { fontWeight: 800, color: '#37474F', fontSize: 9.8, fontFamily: 'inherit' },
  recRow: { borderTop: '1px dashed #E0E7EE', paddingTop: 3 },
  tipBox: { fontSize: 9.8, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8, padding: '5px 8px', lineHeight: 1.55 },
  conclusion: { borderRadius: 8, padding: '6px 8px', fontSize: 10.2, lineHeight: 1.6, whiteSpace: 'pre-wrap' },
  concOk: { background: '#F1F8E9', border: '1px solid #A5D6A7', color: '#33691E' },
  concPart: { background: '#FFF8E1', border: '1px solid #FFE082', color: '#6A4A12' },
  concHint: { background: '#F8FAFC', border: '1px solid #DDE5ED', color: '#546E7A' },
  resetBtn: { width: '100%', border: '1px solid #CFD8DC', background: '#fff', color: '#546E7A', borderRadius: 8, padding: '6px 6px', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0 },
}