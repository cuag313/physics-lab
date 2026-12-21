import { useEffect, useRef, useState } from 'react'
import {
  H_LEVELS, THETA_R_LEVELS, MU_LEVELS, H_DEFAULT, THETA_R_DEFAULT, MU_DEFAULT, PRESETS, TRACK_LEN,
  MIN_EQ_ANGLES, MIN_FLAT_MUS, simulate, stateAt, recordKey, addRecord, concludeNewton,
} from './newtonFirstModel'
import {
  newtonFirstLayout, nfGeom, nfGhostBox, drawNFLightRoom, drawNFApparatus, drawNChart,
  N_ORDER, N_PART_NAME, rr, txt, MONO,
} from './newtonFirstRig'
import { drawECards, drawEStatus } from './energyRig'
import { FONT } from './densityRig'

const C_ORANGE = '#E65100'
const C_BLUE = '#1565C0'
const C_GREEN = '#2E7D32'
const C_PURPLE = '#6A1B9A'

const INFO = {
  base: { name: N_PART_NAME.base, tip: '铝合金底座：左端托住固定斜面，右侧印 0–2.6 m 水平标尺（放平后当轨道用）' },
  rampL: { name: N_PART_NAME.rampL, tip: '固定 30° 的斜槽轨道：小球每次都从同一个释放高度 h 由静止滚下' },
  rampR: { name: N_PART_NAME.rampR, tip: '绕底端铰链转动的斜槽轨道：倾角 θ₂ 可调 10°–45°，放到 0° 就是水平长轨' },
  ball: { name: N_PART_NAME.ball, tip: '钢球（实物 φ20 mm，画面示意放大）：从左边 h 高处由静止释放' },
}

function initState() {
  return {
    phase: 'build', // build | run
    installed: {},
    hIdx: H_LEVELS.indexOf(H_DEFAULT),
    thIdx: THETA_R_LEVELS.indexOf(THETA_R_DEFAULT),
    muIdx: MU_LEVELS.indexOf(MU_DEFAULT),
    sub: 'idle', // idle | moving | paused | stopped
    t0: 0,
    simT: 0,
    run: null,
    showRef: true,
    showVec: true,
    records: [],
    concluded: false,
    tone: 'info',
    msg: '把 4 件器材按顺序装好：底座 → 左斜面（30°）→ 右斜面（可倾斜/放平）→ 钢球。',
    clock: 0,
    compact: false,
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
    o.connect(g); g.connect(audioCtx.destination)
    o.start(); o.stop(audioCtx.currentTime + dur)
  } catch { /* ignore */ }
}
function tickSound() { beep(1320, 0.05, 0.05, 'triangle') }
function dingSound() { beep(1568, 0.12, 0.06); setTimeout(() => beep(2093, 0.14, 0.05), 80) }

/* ---------------- 器材小图标 ---------------- */
function PartThumb({ kind, small }) {
  const common = { width: '100%', height: small ? 24 : 30, viewBox: '0 0 64 44', preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': true }
  if (kind === 'base') {
    return (
      <svg {...common}>
        <rect x="3" y="24" width="58" height="9" rx="2.5" fill="#CFDCE8" stroke="#607D8B" strokeWidth="1.2" />
        <rect x="8" y="33" width="10" height="3.5" rx="1.5" fill="#37474F" /><rect x="46" y="33" width="10" height="3.5" rx="1.5" fill="#37474F" />
        <path d="M14 27 V30 M20 27 V30 M26 27 V30 M32 27 V30 M38 27 V30 M44 27 V30 M50 27 V30" stroke="#455A64" strokeWidth="0.9" />
      </svg>
    )
  }
  if (kind === 'rampL') {
    return (
      <svg {...common}>
        <path d="M10 34 L42 10 L46 16 L10 40 Z" fill="#B0BEC5" stroke="#546E7A" strokeWidth="1.2" />
        <path d="M14 36 L44 13" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.8" />
        <path d="M36 14 V36" stroke="#78909C" strokeWidth="2.4" />
        <path d="M10 38 H56" stroke="#607D8B" strokeWidth="2" strokeLinecap="round" />
      </svg>
    )
  }
  if (kind === 'rampR') {
    return (
      <svg {...common}>
        <path d="M8 36 L56 36" stroke="#90A4AE" strokeWidth="2" strokeDasharray="4 3" />
        <path d="M8 36 L52 12" stroke="#B0BEC5" strokeWidth="5" strokeLinecap="round" />
        <path d="M8 36 L52 12" stroke="#FFFFFF" strokeWidth="1.3" opacity="0.85" />
        <circle cx="8" cy="36" r="3.4" fill="#78909C" stroke="#37474F" strokeWidth="1" />
        <path d="M16 36 A10 10 0 0 0 15 31" fill="none" stroke="#1565C0" strokeWidth="1.2" />
      </svg>
    )
  }
  return (
    <svg {...common}>
      <defs>
        <radialGradient id="nfball" cx="35%" cy="32%" r="75%">
          <stop offset="0%" stopColor="#FFFFFF" /><stop offset="45%" stopColor="#C5D0D9" /><stop offset="100%" stopColor="#5B6B78" />
        </radialGradient>
      </defs>
      <ellipse cx="32" cy="37" rx="10" ry="2.2" fill="rgba(0,0,0,0.18)" />
      <circle cx="32" cy="22" r="12" fill="url(#nfball)" stroke="#455A64" strokeWidth="1.3" />
      <path d="M28 12 V32 M36 12 V32" stroke="#455A64" strokeWidth="0.9" opacity="0.5" />
      <ellipse cx="27.5" cy="17" rx="3" ry="1.8" fill="#fff" opacity="0.8" transform="rotate(-30 27.5 17)" />
    </svg>
  )
}

/* ================================================================== */
/* 画布绘制                                                            */
/* ================================================================== */
function drawBuildPanel(ctx, L, G, S) {
  const n = N_ORDER.filter((k) => S.installed[k]).length
  const next = N_ORDER.find((k) => !S.installed[k])
  const px = G.panelX; const pw = G.panelW
  const y0 = L.top + 16
  rr(ctx, px, y0, pw, 118, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, `🧰 装配器材（${n}/${N_ORDER.length}）`, px + 14, y0 + 19, { color: '#263238', fs: 13, weight: 900 })
  if (next) {
    txt(ctx, `下一件：${INFO[next].name}`, px + 14, y0 + 44, { color: '#E65100', fs: 11.4, weight: 900 })
    const lines = []
    let rest = INFO[next].tip
    ctx.save(); ctx.font = `700 9.4px ${FONT}`
    while (rest.length && lines.length < 3) {
      let cut = rest.length
      while (cut > 1 && ctx.measureText(rest.slice(0, cut)).width > pw - 32) cut -= 1
      lines.push(rest.slice(0, cut)); rest = rest.slice(cut)
    }
    ctx.restore()
    lines.forEach((ln, i) => txt(ctx, ln, px + 14, y0 + 64 + i * 15, { color: '#546E7A', fs: 9.4, weight: 700 }))
  } else {
    txt(ctx, '4 件器材齐了 ✓', px + 14, y0 + 46, { color: C_GREEN, fs: 11.4, weight: 900 })
    txt(ctx, '点击下方「▶ 释放小球」开始第一次运动。', px + 14, y0 + 66, { color: '#546E7A', fs: 9.4, weight: 700 })
  }
}

function drawScene(ctx, L, S, clock) {
  const G = nfGeom(L)
  const h = H_LEVELS[S.hIdx]
  const thetaR = THETA_R_LEVELS[S.thIdx]
  const mu = MU_LEVELS[S.muIdx]

  /* ---------- 装配阶段 ---------- */
  if (S.phase === 'build') {
    const parts = {}
    N_ORDER.forEach((k) => { parts[k] = !!S.installed[k] })
    drawNFLightRoom(ctx, L)
    drawNFApparatus(ctx, L, G, { theme: 'light', parts, h, thetaR, ball: null, showRef: false })
    const next = N_ORDER.find((k) => !S.installed[k])
    if (next) {
      const box = nfGhostBox(G, next, h, thetaR)
      const pulse = 0.55 + 0.45 * Math.sin(clock * 4)
      ctx.save()
      ctx.setLineDash([7, 5])
      ctx.lineDashOffset = -((clock * 16) % 12)
      rr(ctx, box.x, box.y, box.w, box.h, 10)
      ctx.fillStyle = `rgba(255,152,0,${0.08 + 0.07 * pulse})`; ctx.fill()
      ctx.strokeStyle = `rgba(230,81,0,${0.62 + 0.33 * pulse})`; ctx.lineWidth = 2.2; ctx.stroke()
      ctx.restore()
      const label = `点这里安装：${INFO[next].name}`
      ctx.save(); ctx.font = `800 9.6px ${FONT}`
      const tw = ctx.measureText(label).width + 20
      ctx.restore()
      let lx = box.x + box.w + 8
      let ly = Math.max(L.top + 50, box.y + 2)
      if (lx + tw > G.panelX - 6) {
        const lxL = box.x - tw - 8
        if (lxL >= L.left + 6) lx = lxL
        else { lx = Math.max(L.left + 6, box.x); ly = Math.max(L.top + 50, box.y - 28) }
      }
      rr(ctx, lx, ly, tw, 22, 11)
      ctx.fillStyle = 'rgba(255,243,224,0.97)'; ctx.fill()
      ctx.strokeStyle = '#FB8C00'; ctx.lineWidth = 1.1; ctx.stroke()
      txt(ctx, label, lx + tw / 2, ly + 11.5, { color: '#E65100', fs: 9.6, weight: 800, align: 'center' })
    }
    drawBuildPanel(ctx, L, G, S)
    drawEStatus(ctx, L, S.msg, S.tone)
    return
  }

  /* ---------- 运行阶段 ---------- */
  const run = S.run || simulate({ h, thetaR, mu })
  const t = S.run ? S.simT : 0
  const st = stateAt(run, t)
  const stopped = S.sub === 'stopped'
  const moving = S.sub === 'moving'
  const isRamp = run.mode === 'ramp'
  const eq = isRamp && Math.abs(run.heightRatio - 1) < 0.005

  drawNFLightRoom(ctx, L)
  drawNFApparatus(ctx, L, G, {
    theme: 'light', h, thetaR,
    ball: { run, st },
    showRef: S.showRef, showVec: S.showVec,
    showReached: stopped && isRamp,
    showStopLabel: stopped,
  })

  // 左上角：时间药丸 + 参数药丸（下移让开 SceneHandle「动手任务」标签）
  const topY = L.top + (S.compact ? 78 : 48)
  rr(ctx, L.left + 16, topY, 86, 24, 12)
  ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.fill()
  ctx.strokeStyle = '#CFD8DC'; ctx.lineWidth = 1; ctx.stroke()
  txt(ctx, `t = ${t.toFixed(2)} s`, L.left + 59, topY + 12.5, { color: '#37474F', fs: 9.2, weight: 800, align: 'center', font: MONO })

  const pCol = mu === 0 ? C_BLUE : C_ORANGE
  const pTxt = `μ = ${mu.toFixed(2)} · h = ${h.toFixed(2)} m · θ₂ = ${thetaR === 0 ? '0°（放平）' : `${thetaR}°`}`
  ctx.save(); ctx.font = `800 9.2px ${FONT}`
  const tw2 = ctx.measureText(pTxt).width + 22
  ctx.restore()
  rr(ctx, L.left + 108, topY, tw2, 24, 12)
  ctx.fillStyle = `${pCol}1A`; ctx.fill()
  ctx.strokeStyle = `${pCol}88`; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, pTxt, L.left + 119, topY + 12.5, { color: pCol, fs: 9.2, weight: 900 })

  /* ----- 右侧读数栏 ----- */
  const px = G.panelX; const pw = G.panelW
  let y = L.top + 16
  rr(ctx, px, y, pw, 42, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, '📊 斜面读数', px + 12, y + 14, { color: '#263238', fs: 11.4, weight: 900 })
  txt(ctx, isRamp ? (mu === 0 ? '理想光滑 · 右斜面' : '有摩擦 · 右斜面') : (mu === 0 ? '理想光滑 · 水平面' : '有摩擦 · 水平面'), px + pw - 10, y + 14, { color: pCol, fs: 8.8, weight: 800, align: 'right' })
  txt(ctx, `h = ${h.toFixed(2)} m · θ₂ = ${thetaR}° · μ = ${mu.toFixed(2)}`, px + 12, y + 30, { color: '#78909C', fs: 8.4, weight: 700, font: MONO })
  y += 50

  const showReached = stopped && isRamp
  const cards = [
    { label: '底端速度 v底', value: run.vBottom.toFixed(2), color: '#1E88E5', sub: 'm/s' },
    isRamp
      ? { label: '到达高度 h′', value: showReached ? run.hReach.toFixed(3) : '—', color: C_GREEN, sub: showReached ? 'm' : '待到达最高点' }
      : { label: '水平滑行 x', value: stopped ? (run.forever ? '∞ 不停' : run.xStop.toFixed(2)) : '—', color: '#1E88E5', sub: stopped ? (run.forever ? '匀速 · 无终点' : 'm · 停下') : '待停下' },
    isRamp
      ? { label: '高度比 h′/h', value: showReached ? `${(run.heightRatio * 100).toFixed(1)}%` : '—', color: eq || showReached ? C_GREEN : C_ORANGE, sub: showReached ? (eq ? '= h ✓ 等高' : '< 100% 有摩擦') : '待到达最高点' }
      : { label: '滑行时间 t停', value: stopped && !run.forever ? `${run.tUp.toFixed(2)}` : '—', color: C_PURPLE, sub: stopped && !run.forever ? 's' : '—' },
    isRamp
      ? { label: '沿斜面路程 s', value: showReached ? run.sUp.toFixed(3) : '—', color: C_PURPLE, sub: showReached ? 'm（h/sinθ₂）' : '待到达最高点' }
      : { label: '底端 → 水平', value: '匀速/减速', color: '#546E7A', sub: run.forever ? 'v 不变' : `a = ${run.aUp.toFixed(2)} m/s²` },
  ]
  y = drawECards(ctx, px, y, pw, cards)
  y += 8

  // 对比条（右斜面：高度 h′ vs h；水平面：滑行 x vs 标尺 2.6 m）
  if (isRamp) {
    drawNChart(ctx, px, y, pw, {
      title: '📊 到达高度 h′ vs 释放高度 h', legend: ['到达 h′', '释放 h'], cA: C_GREEN, cB: '#FB8C00',
      rows: [{
        label: '高度', a: showReached ? run.hReach : 0, b: h, max: 0.30,
        note: showReached ? (eq ? '= h ✓' : `${(run.heightRatio * 100).toFixed(1)}%`) : '待到达',
        ok: showReached ? eq : null,
        cA: showReached ? C_GREEN : '#CFD8DC', cB: showReached ? '#FB8C00' : '#CFD8DC',
      }],
    })
  } else {
    drawNChart(ctx, px, y, pw, {
      title: '📊 水平滑行 x vs 标尺 2.6 m', legend: ['滑行 x', '标尺'], cA: '#1E88E5', cB: '#9E9E9E',
      rows: [{
        label: '距离', a: stopped ? (run.forever ? TRACK_LEN : run.xStop) : 0, b: TRACK_LEN, max: TRACK_LEN,
        note: stopped ? (run.forever ? '∞ 不停' : `${run.xStop.toFixed(2)} m`) : '待停下',
        ok: stopped ? run.forever : null,
        cA: stopped ? '#1E88E5' : '#CFD8DC', cB: stopped ? '#9E9E9E' : '#CFD8DC',
      }],
    })
  }
  y += 54 + 8

  // 操作顺序
  const steps = [
    '① 调 h、倾角 θ₂、摩擦 μ（或点预设）',
    '② 点「▶ 释放小球」：下滑 → 冲上右斜面 / 水平滑行',
    '③ 读 v底、h′、高度比 / 水平滑行距离 x',
    `④ 记录：等高 ${MIN_EQ_ANGLES} 倾角 + 水平 ${MIN_FLAT_MUS} 个 μ → 结论`,
  ]
  const stepLH = 12.4
  const stepH = 16 + steps.length * stepLH + 6
  rr(ctx, px, y, pw, stepH, 11)
  ctx.fillStyle = 'rgba(255,248,231,0.96)'; ctx.fill()
  ctx.strokeStyle = '#FFE0A3'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, '🧭 操作顺序', px + 12, y + 15, { color: '#8A5A00', fs: 9.6, weight: 900 })
  const activeStep = S.sub === 'idle' ? 0 : moving || S.sub === 'paused' ? 1 : stopped ? (S.concluded ? 3 : 2) : 0
  steps.forEach((ln, i) => {
    const on2 = i === activeStep
    txt(ctx, ln, px + 12, y + 15 + (i + 1) * stepLH - 1.4, { color: on2 ? '#E65100' : '#A1887F', fs: 8.6, weight: on2 ? 900 : 700 })
  })
  y += stepH + 8

  // 记录表（两组槽位）
  const stat = concludeNewton(S.records)
  const rowH = 21
  const recH = 20 + 2 * rowH + 6
  rr(ctx, px, y, pw, recH, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, '📋 记录表', px + 12, y + 13, { color: '#263238', fs: 9.8, weight: 900 })
  txt(ctx, `共 ${S.records.length} 组`, px + pw - 10, y + 13, { color: '#78909C', fs: 8.4, weight: 800, align: 'right' })
  const eqOk = stat.angles.length >= MIN_EQ_ANGLES && stat.equalOk
  const flatOk = stat.mus.length >= MIN_FLAT_MUS && stat.hasZero && stat.monotonic
  const slots = [
    {
      on: eqOk, col: C_GREEN,
      name: `等高组（μ=0 右斜面 · ${Math.min(stat.angles.length, MIN_EQ_ANGLES)}/${MIN_EQ_ANGLES} 倾角）`,
      val: stat.angles.length ? `${stat.angles.map((a) => `${a}°`).join(' / ')}${stat.equalOk ? ' ✓' : ' ✗'}` : '待测：至少 2 个不同 θ₂',
    },
    {
      on: flatOk, col: C_BLUE,
      name: `水平组（放平 · ${Math.min(stat.mus.length, MIN_FLAT_MUS)}/${MIN_FLAT_MUS} 个 μ）`,
      val: stat.mus.length ? `${stat.mus.map((m) => m.toFixed(2)).join(' / ')}${stat.hasZero ? ' ✓' : '（缺 0）'}` : '待测：至少 3 个不同 μ（含 0）',
    },
  ]
  slots.forEach((sl, i) => {
    const ry = y + 22 + i * rowH
    rr(ctx, px + 7, ry, pw - 14, rowH - 3, 6)
    ctx.fillStyle = sl.on ? 'rgba(232,245,233,0.92)' : '#F4F6F8'; ctx.fill()
    ctx.strokeStyle = sl.on ? '#C8E6C9' : '#E0E7EE'; ctx.lineWidth = 0.9; ctx.stroke()
    ctx.beginPath(); ctx.arc(px + 15, ry + (rowH - 3) / 2, 2.6, 0, Math.PI * 2); ctx.fillStyle = sl.col; ctx.fill()
    txt(ctx, sl.name, px + 21, ry + (rowH - 3) / 2, { color: sl.on ? '#1B5E20' : '#546E7A', fs: 8, weight: 900 })
    txt(ctx, sl.val, px + pw - 12, ry + (rowH - 3) / 2, { color: sl.on ? '#1B5E20' : '#90A4AE', fs: 7.6, weight: 800, align: 'right', font: MONO })
  })

  drawEStatus(ctx, L, S.msg, S.tone)
  txt(ctx, '伽利略理想斜面 · μ = 0 为理想模型（无摩擦、无空气阻力）· 1× 真实时间', L.right - 14, L.bottom - 44, { color: '#78909C', fs: 7.6, weight: 700, align: 'right' })
}

/* ================================================================== */
/* React 组件                                                          */
/* ================================================================== */
export default function NbNewtonFirstLab() {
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
  const animRef = useRef(0)
  const lastKey = useRef('')

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')

    const loop = (now) => {
      const S = S_.current
      const clock = now / 1000
      S.clock = clock
      S.compact = compact
      if (S.phase === 'run' && S.sub === 'moving' && S.run) {
        const run = S.run
        const el = Math.max(0, clock - S.t0)
        if (el >= run.tFinish) {
          S.simT = run.tFinish
          S.sub = 'stopped'
          S.tone = 'ok'
          if (run.mode === 'ramp') {
            const eqq = Math.abs(run.heightRatio - 1) < 0.005
            S.msg = eqq
              ? `小球到达右斜面最高点（v = 0）：h′ = ${run.hReach.toFixed(3)} m = h ✓ 等高（与倾角无关）。点「📌 记录结果」。`
              : `小球到达右斜面最高点（v = 0）：h′ = ${run.hReach.toFixed(3)} m < h（${(run.heightRatio * 100).toFixed(1)}% h，有摩擦）。点「📌 记录结果」。`
          } else if (run.forever) {
            S.msg = `小球以 v = ${run.vBottom.toFixed(2)} m/s 匀速滚到标尺末端（2.6 m）：速度不变 —— 理想光滑水平面上永不停下（标尺只是示意）。点「📌 记录结果」。`
          } else {
            S.msg = `小球在水平面滑行 x = ${run.xStop.toFixed(2)} m 后停下（v = 0）：μ 越小滑得越远。点「📌 记录结果」。`
          }
          dingSound()
        } else {
          S.simT = el
        }
      }
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (w && h) {
        const dpr = Math.min(devicePixelRatio || 1, 2)
        const cw = Math.round(w * dpr)
        const ch = Math.round(h * dpr)
        if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch }
        const layout = newtonFirstLayout(w, h)
        const sc = layout.k * dpr
        ctx.save()
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        ctx.setTransform(sc, 0, 0, sc, canvas.width / 2, canvas.height / 2)
        try {
          drawScene(ctx, layout, S, clock)
        } catch (err) {
          ctx.fillStyle = '#B71C1C'
          ctx.font = '12px sans-serif'
          ctx.fillText(String(err && err.message ? err.message : err), -320, -200)
        }
        ctx.restore()
      }
      const bucket = S.sub === 'moving' ? Math.floor(S.simT * 10) : 0
      const key = `${S.phase}|${Object.values(S.installed).filter(Boolean).length}|${S.hIdx}|${S.thIdx}|${S.muIdx}|${S.showRef ? 1 : 0}${S.showVec ? 1 : 0}|${S.sub}|${bucket}|${S.records.length}|${S.concluded ? 1 : 0}|${S.msg}`
      if (key !== lastKey.current) {
        lastKey.current = key
        bump()
      }
      animRef.current = requestAnimationFrame(loop)
    }
    animRef.current = requestAnimationFrame(loop)
    return () => { if (animRef.current) cancelAnimationFrame(animRef.current) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [compact])

  /* ---------------- 交互 ---------------- */
  function installPart(k) {
    const s = S_.current
    if (s.phase !== 'build') return
    const nextPart = N_ORDER.find((x) => !s.installed[x])
    if (k !== nextPart) {
      s.tone = 'warn'
      s.msg = `「${INFO[k].name}」先等等：要先装「${INFO[nextPart].name}」（第 ${N_ORDER.indexOf(nextPart) + 1} 个）。`
      tickSound(); bump(); return
    }
    s.installed[k] = true
    s.tone = 'info'
    s.msg = `已装好「${INFO[k].name}」：${INFO[k].tip}。`
    tickSound()
    if (N_ORDER.every((x) => s.installed[x])) {
      s.phase = 'run'
      s.sub = 'idle'
      s.run = null
      s.tone = 'info'
      s.msg = '4 件器材装好了！默认：h = 0.30 m、右斜面 θ₂ = 30°、μ = 0（理想光滑）→ 点「▶ 释放小球」，或先调参数 / 点预设。'
    }
    bump()
  }
  function installNext() {
    const n = N_ORDER.find((x) => !S_.current.installed[x])
    if (n) installPart(n)
  }

  function curParams(s) {
    return { h: H_LEVELS[s.hIdx], thetaR: THETA_R_LEVELS[s.thIdx], mu: MU_LEVELS[s.muIdx] }
  }

  function resetRun(s) {
    s.run = null
    s.simT = 0
    s.t0 = s.clock
    s.sub = 'idle'
    s.concluded = false
  }

  function describe(p) {
    const r = simulate(p)
    if (r.mode === 'ramp') {
      if (Math.abs(r.heightRatio - 1) < 0.005) {
        return { tone: 'info', msg: `当前：μ = 0（理想光滑），θ₂ = ${r.thetaR}° → v底 = ${r.vBottom.toFixed(2)} m/s，右斜面会回到同一高度 h′ = h = ${r.hReach.toFixed(3)} m。点「▶ 释放小球」。` }
      }
      return { tone: 'info', msg: `当前：μ = ${r.mu.toFixed(2)}，θ₂ = ${r.thetaR}° → v底 = ${r.vBottom.toFixed(2)} m/s，到达高度 h′ = ${r.hReach.toFixed(3)} m（${(r.heightRatio * 100).toFixed(1)}% h）< h。点「▶ 释放小球」。` }
    }
    if (r.forever) {
      return { tone: 'info', msg: `当前：放平（θ₂ = 0°）+ μ = 0（理想光滑）→ 匀速直线运动，v = ${r.vBottom.toFixed(2)} m/s 保持不变，永不停下（标尺 0–2.6 m 只是示意）。点「▶ 释放小球」。` }
    }
    return { tone: 'info', msg: `当前：放平（θ₂ = 0°）+ μ = ${r.mu.toFixed(2)} → 水平滑行 x = ${r.xStop.toFixed(2)} m 停下（t停 = ${r.tUp.toFixed(2)} s）。点「▶ 释放小球」开始。` }
  }

  function applyParams(patch, after) {
    const s = S_.current
    if (s.phase !== 'run') return
    if (s.sub === 'moving') {
      s.tone = 'warn'; s.msg = '正在滚：等这一趟到最高点 / 停下（或先点「⏸ 暂停」→「↺ 回起点」）再调。'
      tickSound(); bump(); return
    }
    Object.assign(s, patch)
    resetRun(s)
    const d = describe(curParams(s))
    s.tone = d.tone
    s.msg = after ? `${after}　${d.msg}` : d.msg
    tickSound(); bump()
  }

  function setSlider(key, idxRaw) {
    const s = S_.current
    if (s.phase !== 'run' || s.sub === 'moving') { applyParams({}); return }
    const len = key === 'h' ? H_LEVELS.length : key === 'thetaR' ? THETA_R_LEVELS.length : MU_LEVELS.length
    const idx = Math.max(0, Math.min(len - 1, Math.round(idxRaw)))
    const field = key === 'h' ? 'hIdx' : key === 'thetaR' ? 'thIdx' : 'muIdx'
    if (idx === s[field]) return
    let label = ''
    if (key === 'h') label = `释放高度 h = ${H_LEVELS[idx].toFixed(2)} m。`
    else if (key === 'thetaR') label = THETA_R_LEVELS[idx] === 0 ? '右斜面放平（θ₂ = 0°）→ 变成水平长轨。' : `右斜面倾角 θ₂ = ${THETA_R_LEVELS[idx]}°。`
    else label = MU_LEVELS[idx] === 0 ? '摩擦系数 μ = 0（理想光滑）。' : `摩擦系数 μ = ${MU_LEVELS[idx].toFixed(2)}。`
    applyParams({ [field]: idx }, label)
  }

  function setPreset(id) {
    const p = PRESETS.find((x) => x.id === id)
    if (!p) return
    applyParams({
      hIdx: H_LEVELS.indexOf(p.h),
      thIdx: THETA_R_LEVELS.indexOf(p.thetaR),
      muIdx: MU_LEVELS.indexOf(p.mu),
    }, `预设「${p.name}」：${p.sub}。`)
  }

  function toggleOpt(key) {
    const s = S_.current
    if (s.phase !== 'run') return
    s[key] = !s[key]
    s.tone = 'info'
    s.msg = `${s[key] ? '显示' : '隐藏'}${key === 'showRef' ? '等高参考线' : '速度矢量'}（只是显示开关，不影响运动与读数）。`
    tickSound(); bump()
  }

  function onPlay() {
    const s = S_.current
    if (s.phase !== 'run') return
    unlockAudio()
    if (s.sub === 'moving') {
      s.sub = 'paused'
      s.tone = 'warn'
      s.msg = '已暂停：点「▶ 继续」接着滚；或点「↺ 回起点」重新设置参数。'
      tickSound(); bump(); return
    }
    if (s.sub === 'paused') {
      s.t0 = s.clock - s.simT
      s.sub = 'moving'
      s.tone = 'info'
      s.msg = '继续播放：小球沿轨道运动（1× 真实时间）…'
      beep(880, 0.05, 0.05, 'triangle'); bump(); return
    }
    const p = curParams(s)
    s.run = simulate(p)
    s.simT = 0
    s.t0 = s.clock
    s.sub = 'moving'
    s.concluded = false
    s.tone = 'info'
    s.msg = s.run.mode === 'ramp'
      ? '播放中：小球从 h 高处由静止滚下 → 冲上右斜面减速（1× 真实时间）…'
      : s.run.forever
        ? '播放中：小球从 h 高处滚下 → 冲上水平面后匀速直线运动（v 不变）…'
        : '播放中：小球从 h 高处滚下 → 水平面上减速滑行直至停下（1× 真实时间）…'
    beep(880, 0.05, 0.05, 'triangle'); bump()
  }

  function onRewind() {
    const s = S_.current
    if (s.phase !== 'run') return
    resetRun(s)
    s.tone = 'info'
    s.msg = '已回到起点：小球停在左斜面顶端（h 高处，v = 0），可以调参数，再点「▶ 释放小球」。'
    tickSound(); bump()
  }

  function onRecord() {
    const s = S_.current
    if (s.phase !== 'run' || s.sub !== 'stopped' || !s.run) return
    const r = s.run
    const res = addRecord(s.records, r)
    if (!res.ok) {
      s.tone = 'warn'; s.msg = res.reason
      tickSound(); bump(); return
    }
    s.records = res.records
    const n = s.records.length
    const how = r.mode === 'ramp'
      ? `右斜面 θ₂ = ${r.thetaR}°${r.mu === 0 ? '、μ = 0：h′ = h ✓ 等高' : `、μ = ${r.mu.toFixed(2)}：h′ = ${r.hReach.toFixed(3)} m（${(r.heightRatio * 100).toFixed(1)}% h）`}`
      : `水平面 μ = ${r.mu.toFixed(2)}：${r.forever ? '匀速直线运动、永不停下' : `滑行 x = ${r.xStop.toFixed(2)} m 停下`}`
    s.tone = 'ok'
    s.msg = `已记录第 ${n} 组：h = ${r.h.toFixed(2)} m，${how}。`
    dingSound(); bump()
  }

  function onConclude() {
    const s = S_.current
    if (s.phase !== 'run') return
    unlockAudio()
    const c = concludeNewton(s.records)
    if (c.done) {
      s.concluded = true
      s.tone = 'ok'
      s.msg = `✓ ${c.msg}（共 ${s.records.length} 组记录）`
      dingSound()
    } else {
      s.tone = 'warn'
      s.msg = `还不能下结论：${c.msg}`
      tickSound()
    }
    bump()
  }

  function resetAll() {
    S_.current = initState()
    lastKey.current = ''
    bump()
  }

  /* ---------------- 派生显示 ---------------- */
  const s = S_.current
  const nextPart = N_ORDER.find((k) => !s.installed[k])
  const moving = s.sub === 'moving'
  const paused = s.sub === 'paused'
  const stopped = s.sub === 'stopped'
  const curP = curParams(s)
  const preview = simulate(curP)
  const concl = concludeNewton(s.records)
  const h = curP.h; const thetaR = curP.thetaR; const mu = curP.mu
  const isRamp = preview.mode === 'ramp'

  let statusHeading = '装配中'
  let stepTone = C_BLUE
  if (s.phase === 'run') {
    if (s.sub === 'idle') { statusHeading = '待释放'; stepTone = C_ORANGE }
    else if (moving) { statusHeading = '滚动中…'; stepTone = C_BLUE }
    else if (paused) { statusHeading = '已暂停'; stepTone = C_ORANGE }
    else { statusHeading = '读数完成 · 待记录'; stepTone = C_GREEN }
  }

  const shown = stopped && s.run ? s.run : preview
  const showReached = stopped && !!s.run && s.run.mode === 'ramp'
  const htmlRead = [
    { k: 'v', label: '底端速度 v底', val: preview.vBottom.toFixed(2), sub: 'm/s', color: '#1E88E5' },
    isRamp
      ? { k: 'hreach', label: '到达高度 h′', val: showReached ? shown.hReach.toFixed(3) : '—', sub: showReached ? 'm' : '待到达', color: C_GREEN }
      : { k: 'hreach', label: '水平滑行 x', val: stopped ? (shown.forever ? '∞ 不停' : shown.xStop.toFixed(2)) : '—', sub: stopped ? (shown.forever ? '匀速不停止' : 'm · 停下') : '待停下', color: C_GREEN },
    isRamp
      ? { k: 'ratio', label: '高度比 h′/h', val: showReached ? `${(shown.heightRatio * 100).toFixed(1)}%` : '—', sub: showReached ? (Math.abs(shown.heightRatio - 1) < 0.005 ? '= h ✓ 等高' : '< 100% 有摩擦') : '待到达', color: showReached && Math.abs(shown.heightRatio - 1) < 0.005 ? C_GREEN : C_ORANGE }
      : { k: 'ratio', label: '滑行时间 t停', val: stopped && !shown.forever ? shown.tUp.toFixed(2) : '—', sub: stopped && !shown.forever ? 's' : '—', color: C_PURPLE },
    isRamp
      ? { k: 'dist', label: '沿斜面路程 s', val: showReached ? shown.sUp.toFixed(3) : '—', sub: showReached ? 'm（h/sinθ₂）' : '待到达', color: C_PURPLE }
      : { k: 'dist', label: '水平加速度 a', val: shown.forever ? '0' : shown.aUp.toFixed(2), sub: 'm/s²（= μg）', color: '#546E7A' },
  ]

  const already = !!s.run && stopped && s.records.some((r) => r.key === recordKey(s.run))
  const recDisabled = !stopped
  const rangeDisabled = moving
  const eqOk = concl.angles.length >= MIN_EQ_ANGLES && concl.equalOk
  const flatOk = concl.mus.length >= MIN_FLAT_MUS && concl.hasZero && concl.monotonic
  const readyConclude = eqOk && flatOk

  const conclusionView = (() => {
    if (s.concluded && concl.done) {
      return {
        tone: 'ok',
        head: '结论：',
        text: `${concl.msg}。\n等高组（μ = 0）：右侧倾角不同，小球都能回到同一高度 h → 斜面越缓，小球滚得越远，但总能“追回”原来的高度；\n推理组（放平）：μ 越小滑行越远，μ = 0 时永远匀速直线运动 → 伽利略理想实验（可靠事实 + 逻辑推理）→ 牛顿第一定律。`,
      }
    }
    return {
      tone: 'part',
      head: '还不能下结论：',
      text: `${concl.msg}。需：等高组 μ = 0 的右斜面 ≥ ${MIN_EQ_ANGLES} 个不同倾角且都到达 h（已测 ${concl.angles.length} 个）；水平组放平 ≥ ${MIN_FLAT_MUS} 个不同 μ、含 μ = 0、滑行距离随 μ 减小而严格增大（已测 ${concl.mus.length} 个）。`,
    }
  })()

  const tipText = `口径：左斜面固定 30°（L₁ = h/sin30° = 2h），右斜面倾角 θ₂ ∈ {0°, 10°, 15°, 20°, 30°, 45°}（0° 即放平），释放高度 h ∈ {0.15, 0.20, 0.25, 0.30} m；同一个摩擦系数 μ ∈ {0, 0.10, 0.15, 0.20, 0.25} 作用于所有斜面与水平面（μ = 0 为理想光滑，忽略空气阻力与滚动摩擦）。下滑 a下 = g(sin30° − μcos30°)，底端 v底 = √(2gh(1 − μcot30°))；右斜面（θ₂ > 0）：a上 = g(sinθ₂ + μcosθ₂)，路程 s = v底²/(2a上)，到达高度 h′ = s·sinθ₂（μ = 0 时 h′ = h，与倾角无关）；放平（θ₂ = 0）：μ > 0 滑行 x = v底²/(2μg) 停下，μ = 0 匀速直线运动、永不停止（水平标尺 0–2.6 m 只是示意，实际无限长）。小球为示意尺寸（实物 φ20 mm），1× 真实时间；改参数自动回起点；同参数不重复记录。`

  return (
    <div className="res" style={{ ...styles.wrap, ...(compact && portrait ? styles.wrapStack : null) }}>
      <div className="res-canvas" style={{ ...styles.pane, ...(compact && portrait ? styles.paneStack : null) }}>
        <div style={styles.canvasWrap}>
          <canvas ref={canvasRef} style={styles.canvas} />
        </div>
      </div>

      <aside className="res-bench" style={{ ...styles.bench, ...(compact ? (portrait ? styles.benchStack : styles.benchCompact) : null) }}>
        <div style={styles.benchHead}>
          <span style={{ ...styles.benchTitle, ...(compact ? { fontSize: 11.4 } : null) }}>{compact ? '⚙️ 伽利略理想斜面' : '🧰 伽利略理想斜面实验台'}</span>
          <span style={styles.benchSub}>{s.phase === 'build' ? '自己动手 · 装配 4 件' : 'PhET 同款 · 倾角 + 摩擦'}</span>
        </div>

        {s.phase === 'build' && (
          <>
            <div style={{ ...styles.palGrid, ...(compact ? { gap: 4, gridTemplateColumns: '1fr 1fr 1fr 1fr' } : null) }} data-role="parts">
              {N_ORDER.map((k) => {
                const pi = INFO[k]
                const on = !!s.installed[k]
                const isNext = !on && k === nextPart
                const base = compact ? (on ? styles.palCardOnSmall : styles.palCardSmall) : (on ? styles.palCardOn : styles.palCard)
                return (
                  <button
                    key={k} type="button" data-part={k}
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
              type="button" className="res-primary res-start" data-act="build"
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
            {/* 预设 */}
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🎛 预设组合</span>
                <b style={{ ...styles.ctlVal, color: mu === 0 ? C_BLUE : C_ORANGE, ...(compact ? { fontSize: 9 } : null) }}>{isRamp ? `右斜面 ${thetaR}°` : '放平 · 水平'}</b>
              </div>
              <div style={styles.btnRow}>
                {PRESETS.map((p) => (
                  <button
                    key={p.id} type="button" data-act="preset" data-val={p.id}
                    className="res-sample"
                    style={{ ...styles.surfBtn, ...(compact ? { fontSize: 8.6, padding: '4px 1px', flex: '1 1 28%' } : { flex: '1 1 30%' }) }}
                    onClick={() => setPreset(p.id)}
                    title={p.sub}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            </div>

            {/* 参数滑块（按档位索引） */}
            <div style={styles.ctlBox}>
              {[
                { k: 'h', idx: s.hIdx, label: '📏 释放高度 h', disp: `${h.toFixed(2)} m`, color: '#E65100' },
                { k: 'thetaR', idx: s.thIdx, label: '📐 右斜面倾角 θ₂', disp: thetaR === 0 ? '0°（放平）' : `${thetaR}°`, color: '#1565C0' },
                { k: 'mu', idx: s.muIdx, label: '🧱 摩擦系数 μ', disp: mu === 0 ? '0（理想光滑）' : mu.toFixed(2), color: '#C62828' },
              ].map((row) => (
                <div key={row.k} style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <div style={styles.ctlHead}>
                    <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.2 } : null) }}>{row.label}</span>
                    <b style={{ ...styles.ctlVal, color: row.color, ...(compact ? { fontSize: 8.8 } : null) }}>{row.disp}</b>
                  </div>
                  <input
                    type="range" data-act="slider" data-val={row.k} aria-label={row.label}
                    min={0} max={(row.k === 'h' ? H_LEVELS.length : row.k === 'thetaR' ? THETA_R_LEVELS.length : MU_LEVELS.length) - 1}
                    step={1} value={row.idx} disabled={rangeDisabled}
                    onChange={(ev) => setSlider(row.k, parseFloat(ev.target.value))}
                    style={{ ...styles.range, accentColor: row.color }}
                  />
                </div>
              ))}
            </div>

            {/* 显示开关 */}
            <div style={styles.btnRow}>
              {[
                { k: 'showRef', t: '等高参考线' },
                { k: 'showVec', t: '速度矢量' },
              ].map((o) => {
                const on = !!s[o.k]
                return (
                  <button
                    key={o.k} type="button" data-act="opt" data-val={o.k} aria-pressed={on}
                    className={`res-sample${on ? ' is-on' : ''}`}
                    style={{ ...styles.surfBtn, ...(on ? styles.surfOnO : null), ...(compact ? { fontSize: 8.8, padding: '4px 2px' } : { fontSize: 10 }) }}
                    onClick={() => toggleOpt(o.k)}
                  >
                    {on ? '✓ ' : ''}{o.t}
                  </button>
                )
              })}
            </div>

            {/* 播放控制 */}
            <div style={styles.btnRow}>
              <button
                type="button" className="res-primary res-start res-drive" data-act="play"
                style={{ ...styles.startBtn, flex: '2 1 60%', ...(compact ? { padding: '6px 4px', fontSize: 11 } : { padding: '8px 6px', fontSize: 12.4 }) }}
                onClick={onPlay}
              >
                {moving ? '⏸ 暂停' : paused ? '▶ 继续' : stopped ? '▶ 再次释放' : '▶ 释放小球'}
              </button>
              <button
                type="button" className="res-primary res-start" data-act="rewind"
                style={{ ...styles.actBtn, flex: '1 1 30%', ...(compact ? { padding: '6px 2px', fontSize: 10 } : { padding: '8px 4px', fontSize: 11 }) }}
                onClick={onRewind}
              >
                ↺ 回起点
              </button>
            </div>

            <button
              type="button" className="res-primary res-start" data-act="record" disabled={recDisabled}
              style={{ ...styles.actBtn, ...(recDisabled ? styles.actBtnDim : (already ? { borderColor: '#00897B', background: '#E0F2F1', color: '#00695C' } : { borderColor: '#2E7D32', background: '#E8F5E9', color: '#1B5E20' })), ...(compact ? { padding: '5px 4px', fontSize: 10.4 } : null) }}
              onClick={onRecord}
            >
              {already ? '✓ 这组已记录（换参数再测）' : '📌 记录结果'}
            </button>

            <div className="res-readrow" style={{ ...styles.readRow, ...(compact ? { gridTemplateColumns: '1fr 1fr', gap: 3 } : null) }}>
              {htmlRead.map((c) => (
                <div key={c.k} data-read={c.k} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8 } : null) }}>
                  <span>{c.label}</span>
                  <b style={{ color: c.color, fontSize: compact ? 9.4 : 10.4, fontFamily: MONO }}>{c.val}</b>
                  <em style={{ fontStyle: 'normal', fontSize: compact ? 7.4 : 7.8, color: '#90A4AE' }}>{c.sub}</em>
                </div>
              ))}
            </div>

            {s.records.length > 0 && (
              <div style={styles.records} data-role="records">
                <div style={styles.recTitle}>📋 记录表（{s.records.length} 组 · 等高组 {concl.angles.length} 个倾角 · 水平组 {concl.mus.length} 个 μ）</div>
                {s.records.map((r, i) => (
                  <div key={r.key} style={styles.recRow}>
                    <b style={{ color: r.mode === 'ramp' ? (r.mu === 0 ? C_GREEN : C_ORANGE) : (r.forever ? C_BLUE : C_PURPLE) }}>
                      #{i + 1} h={r.h.toFixed(2)} m｜θ₂={r.thetaR}°｜μ={r.mu.toFixed(2)}｜{r.mode === 'ramp' ? `h′=${r.hReach.toFixed(3)} m（${(r.heightRatio * 100).toFixed(1)}%）` : (r.forever ? 'x → ∞ 匀速不停' : `x=${r.xStop.toFixed(2)} m 停下`)} ✓
                    </b>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button" className="res-primary res-start res-drive" data-act="conclude"
              style={{ ...styles.actBtn, ...(readyConclude ? { borderColor: '#2E7D32', background: '#E8F5E9', color: '#1B5E20' } : null), ...(compact ? { padding: '5px 4px', fontSize: 10.4 } : null) }}
              onClick={onConclude}
            >
              ✓ 得出结论
            </button>

            <div
              style={{
                ...styles.conclusion,
                ...(conclusionView.tone === 'ok' ? styles.concOk : styles.concPart),
                ...(compact ? { fontSize: 9, padding: '4px 6px' } : null),
              }}
              data-role="conclusion"
              data-done={s.concluded && concl.done ? '1' : '0'}
            >
              <b style={{ color: conclusionView.tone === 'ok' ? C_GREEN : C_ORANGE }}>{conclusionView.head}</b>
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
/* 样式（与 NbCollisionLab 同一套实验台外观）                           */
/* ================================================================== */
const styles = {
  wrap: { display: 'flex', width: '100%', height: '100%', minHeight: 0, background: '#F4F7FA' },
  wrapStack: { flexDirection: 'column', overflowY: 'auto' },
  pane: { flex: '1 1 auto', minWidth: 0, minHeight: 0, position: 'relative', background: '#EAF1F8', display: 'flex', alignItems: 'center', justifyContent: 'center' },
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
  palName: { textAlign: 'center', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
  startBtn: {
    width: '100%', border: '2px solid #E65100', background: 'linear-gradient(180deg, #FFB74D, #FB8C00)', color: '#fff', borderRadius: 10,
    padding: '10px 6px', fontSize: 13, fontWeight: 900, cursor: 'pointer', fontFamily: 'inherit',
    boxShadow: '0 4px 14px rgba(251,140,0,0.45)', flexShrink: 0, textShadow: '0 1px 2px rgba(120,50,0,0.35)',
  },
  statusBox: {
    background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '6px 8px', fontSize: 10.2,
    lineHeight: 1.55, display: 'flex', flexDirection: 'column', gap: 2,
  },
  ctlBox: { display: 'flex', flexDirection: 'column', gap: 4, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '5px 7px 5px' },
  ctlHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  ctlLabel: { fontSize: 10, fontWeight: 800, color: '#37474F', whiteSpace: 'nowrap' },
  ctlVal: { fontSize: 10, fontWeight: 800, whiteSpace: 'nowrap', fontFamily: MONO },
  range: { width: '100%', height: 16, margin: 0, cursor: 'pointer' },
  btnRow: { display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap', rowGap: 4 },
  actBtn: {
    width: '100%', borderWidth: 1.5, borderStyle: 'solid', borderColor: '#FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8,
    padding: '7px 4px', fontSize: 11.4, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', lineHeight: 1.3, flexShrink: 0,
  },
  surfBtn: {
    flex: '1 1 40%', border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 8, padding: '6px 4px', fontSize: 10.2,
    fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  },
  surfOnO: { border: '1.5px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 800 },
  actBtnDim: { opacity: 0.55, cursor: 'default' },
  readRow: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 },
  readCard: { display: 'flex', flexDirection: 'column', gap: 1, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '4px 5px', fontSize: 8.2, color: '#78909C', minWidth: 0 },
  records: { display: 'flex', flexDirection: 'column', gap: 3, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '5px 7px', fontSize: 8.2, color: '#455A64', lineHeight: 1.5, fontFamily: MONO },
  recTitle: { fontWeight: 800, color: '#37474F', fontSize: 9.2, fontFamily: 'inherit' },
  recRow: { borderTop: '1px dashed #E0E7EE', paddingTop: 3, wordBreak: 'break-all' },
  tipBox: { fontSize: 9.2, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8, padding: '5px 8px', lineHeight: 1.55 },
  conclusion: { borderRadius: 8, padding: '6px 8px', fontSize: 10.2, lineHeight: 1.6, whiteSpace: 'pre-wrap' },
  concOk: { background: '#F1F8E9', border: '1px solid #A5D6A7', color: '#33691E' },
  concPart: { background: '#FFF8E1', border: '1px solid #FFE082', color: '#6A4A12' },
  resetBtn: { width: '100%', border: '1px solid #CFD8DC', background: '#fff', color: '#546E7A', borderRadius: 8, padding: '6px 6px', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0 },
}