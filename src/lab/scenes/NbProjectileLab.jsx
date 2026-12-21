/**
 * NbProjectileLab.jsx — Tab2「自己动手」斜抛运动仿真实验（力学 · 高中力学 · 必修二）
 *
 * 对标 PhET Projectile Motion（docs/references/projectileMotion/tab2.md）：
 *   装（4 件错序装配：发射座 → 角度盘 → 弹丸 → 地面卷尺）
 *   → 调（弹丸 6 种 / 发射角 θ 5°–85° / 初速度 v₀ 5–30 m/s / 空气阻力开关 / 速度矢量开关）
 *   → 跑（▶ 发射：1× 实时飞行，等时间点 0.2 s；历史弹道最多叠 5 条）
 *   → 读（2×2 读数卡 t / x / y / v；本次结果卡 R / H / T / v落地；地面卷尺量 R）
 *   → 记（✓ 记录这次结果，同条件不重复计数；阻力记录只作对比）
 *   → 结（规律闸门：① 角度——同一 v₀ 下 45° 最大、互余角相等；② 速度——同一 θ 下 R ∝ v₀²）
 *        两条都通过 → ✓ 得出结论 data-done="1"
 * 口径全部来自 projectileModel.js；画法来自 projectileRig.js（设计坐标 720×480 原点居中）。
 */
import React, { useEffect, useRef, useState } from 'react'
import {
  DEFAULTS, ANGLE_PRESETS, V0_PRESETS, TRAIL_COLORS,
  PROJ_ORDER as PROJS, PROJECTILES, ANGLE_MIN, ANGLE_MAX, ANGLE_STEP, V0_MIN, V0_MAX, V0_STEP,
  projOf, dragK, makeTrajectory, stateAt, equalTimeDots, shotFromTraj, addRecord, concludeProjectile,
} from './projectileModel'
import {
  PM_PARTS, PM_PART_INFO, PM_INSTALL_MSG, PM_GHOSTS,
  pmX, pmY, drawPmBackdrop, drawPmGround, drawPmLauncher, drawPmBall, drawPmTrail, drawPmFlag,
  drawPmTape, drawPmVectors, drawPmReadCards, drawPmResultCard, drawPmLawCard,
  drawUaStatus, drawUaFoot, drawBuildBanner, drawNextGhost,
} from './projectileRig'

const MONO = 'Consolas, "Courier New", monospace'
const C_TEAL = '#00897B'
const C_ORANGE = '#E65100'
const C_BLUE = '#1565C0'
const C_PURPLE = '#7B1FA2'

function initState() {
  return {
    phase: 'build', // build | run
    installed: {},
    projId: DEFAULTS.projId,
    deg: DEFAULTS.angle,
    v0: DEFAULTS.v0,
    air: DEFAULTS.air,
    vectors: true,
    flight: null, // { t0, traj }
    last: null, // 已落地的本次 traj
    trails: [], // 历史弹道（落地后追加，最多 5 条）
    records: [],
    concluded: false,
    msg: '把 4 件器材按顺序装好：发射座 → 角度盘 → 弹丸 → 地面卷尺。',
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

function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v }

/* ---------------- 器材小图标（装配卡片） ---------------- */
function PartThumb({ kind, small }) {
  const common = { width: '100%', height: small ? 24 : 30, viewBox: '0 0 64 44', preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': true }
  if (kind === 'seat') {
    return (
      <svg {...common}>
        <ellipse cx="32" cy="33" rx="24" ry="7" fill="#2F3A44" stroke="#131A20" strokeWidth="1" />
        <circle cx="32" cy="21" r="13" fill="#7B8894" stroke="#11171D" strokeWidth="1.2" />
        <circle cx="32" cy="21" r="8.6" fill="#C98A3C" stroke="#7A4A14" strokeWidth="0.9" />
        <circle cx="32" cy="21" r="5.6" fill="#0E1419" />
      </svg>
    )
  }
  if (kind === 'dial') {
    const ticks = []
    for (let a = 0; a <= 90; a += 15) {
      const r = (a * Math.PI) / 180
      ticks.push(<line key={a} x1={12 + 22 * Math.cos(r)} y1={34 - 22 * Math.sin(r)} x2={12 + 27 * Math.cos(r)} y2={34 - 27 * Math.sin(r)} stroke="#607D8B" strokeWidth="1.1" />)
    }
    return (
      <svg {...common}>
        <path d="M12 34 A27 27 0 0 1 39 7 L39 34 Z" fill="#F3FAFF" stroke="#8FA3B0" strokeWidth="1.1" />
        {ticks}
        <path d="M12 34 A27 27 0 0 1 31 9.2" fill="none" stroke="#E65100" strokeWidth="2.4" />
        <line x1="12" y1="34" x2="44" y2="10" stroke="#5A6672" strokeWidth="5" strokeLinecap="round" />
        <line x1="30" y1="21.7" x2="33" y2="19.4" stroke="#C98A3C" strokeWidth="5" />
        <circle cx="12" cy="34" r="4.2" fill="#7B8894" stroke="#11171D" strokeWidth="1" />
      </svg>
    )
  }
  if (kind === 'ball') {
    return (
      <svg {...common}>
        <circle cx="32" cy="22" r="16" fill="#F57C00" stroke="#5D2E00" strokeWidth="1.2" />
        <path d="M32 6 V38 M16 22 H48" stroke="#4E2600" strokeWidth="1.1" />
        <path d="M19 10 Q25 22 19 34 M45 10 Q39 22 45 34" fill="none" stroke="#4E2600" strokeWidth="1.1" />
        <ellipse cx="26.5" cy="15" rx="3.4" ry="2" fill="rgba(255,255,255,0.45)" transform="rotate(-30 26.5 15)" />
      </svg>
    )
  }
  // tape
  return (
    <svg {...common}>
      <rect x="4" y="18" width="56" height="9" rx="2" fill="#FBC02D" stroke="#B98600" strokeWidth="1" />
      {[8, 16, 24, 32, 40, 48, 56].map((x, i) => (
        <line key={x} x1={x} y1="18" x2={x} y2={i % 2 === 0 ? 13 : 15} stroke="#7A5A00" strokeWidth="1" />
      ))}
      <rect x="2" y="12" width="3" height="20" rx="1" fill="#B98600" />
      <rect x="59" y="12" width="3" height="20" rx="1" fill="#B98600" />
    </svg>
  )
}

/* ---------------- 飞行中的部分轨迹 ---------------- */
function drawPartialTrail(ctx, traj, tNow, { color = '#E65100', width = 2.8, dots = true } = {}) {
  const S = traj.samples
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(pmX(0), pmY(0))
  const stride = Math.max(1, Math.floor(S.length / 360))
  for (let i = stride; i < S.length && S[i].t <= tNow; i += stride) ctx.lineTo(pmX(S[i].x), pmY(S[i].y))
  const cur = stateAt(traj, tNow)
  ctx.lineTo(pmX(cur.x), pmY(cur.y))
  ctx.stroke()
  if (dots) {
    equalTimeDots(traj.T).forEach((t) => {
      if (t > tNow + 1e-9) return
      const st = stateAt(traj, t)
      ctx.beginPath()
      ctx.arc(pmX(st.x), pmY(st.y), 2.5, 0, Math.PI * 2)
      ctx.fillStyle = color
      ctx.fill()
      ctx.strokeStyle = 'rgba(255,255,255,0.95)'
      ctx.lineWidth = 0.9
      ctx.stroke()
    })
  }
  ctx.restore()
}

function drawScene(ctx, S, clock, compact, hud) {
  drawPmBackdrop(ctx)
  drawPmGround(ctx, { ruler: !!S.installed.tape })

  if (S.phase === 'build') {
    const ins = S.installed
    drawPmLauncher(ctx, { seat: !!ins.seat, dial: !!ins.dial, ball: !!ins.ball, deg: 45, v0: 20, showV0: false })
    const nextPart = PM_PARTS.find((k) => !ins[k])
    const n = PM_PARTS.filter((k) => ins[k]).length
    if (nextPart) drawNextGhost(ctx, PM_GHOSTS[nextPart], clock, PM_PARTS.indexOf(nextPart))
    drawBuildBanner(ctx, '🎯 斜抛运动仿真实验 · 动手装配', `已装 ${n}/4 件 · 下一件：${PM_PART_INFO[nextPart].name}`, compact)
    if (hud) drawUaFoot(ctx, hud.foot)
    return
  }

  // —— 历史弹道（≤5 条）；同一角度只标一次，标签左右错开避免互压 ——
  const seenDeg = new Set()
  S.trails.forEach((tr, i) => {
    const col = TRAIL_COLORS[i % TRAIL_COLORS.length]
    drawPmTrail(ctx, tr, { color: col, width: 1.8, alpha: 0.92 })
    const lab = seenDeg.has(tr.deg) ? '' : `${tr.deg}°`
    seenDeg.add(tr.deg)
    drawPmFlag(ctx, tr.R, lab, col, i % 3, -7)
  })

  // —— 本次（飞行中 / 已落地）——
  let live = null
  if (S.flight) {
    const tr = S.flight.traj
    const t = Math.min(Math.max(0, clock - S.flight.t0), tr.T)
    live = stateAt(tr, t)
    const col = tr.air ? C_PURPLE : C_ORANGE
    if (tr.air) drawPmTrail(ctx, tr, { color: col, width: 2.4, alpha: 0.35, dash: [6, 4] })
    drawPartialTrail(ctx, tr, t, { color: col, width: 2.8 })
  } else if (S.last) {
    const tr = S.last
    const col = tr.air ? C_PURPLE : C_ORANGE
    live = stateAt(tr, tr.T)
    drawPmTrail(ctx, tr, { color: col, width: 2.8, dots: true, dash: tr.air ? [7, 4] : null })
    drawPmFlag(ctx, tr.R, seenDeg.has(tr.deg) ? '' : `${tr.deg}°`, col, 0, 8)
    drawPmTape(ctx, tr.R)
  }

  drawPmLauncher(ctx, { seat: true, dial: true, ball: !S.flight, deg: S.deg, v0: S.v0, projId: S.projId, showV0: !S.flight && !S.last })

  if (live && S.flight) {
    const bx = pmX(live.x)
    const by = pmY(live.y)
    drawPmBall(ctx, bx, by, S.flight.traj.projId, 6.4)
    if (S.vectors) drawPmVectors(ctx, live, bx, by)
  }

  drawPmReadCards(ctx, live)
  drawPmResultCard(ctx, S.last ? shotFromTraj(S.last) : null, !!S.flight)
  drawPmLawCard(ctx, concludeProjectile(S.records))
  if (hud) {
    drawUaStatus(ctx, hud.badge, hud.tone)
    drawUaFoot(ctx, hud.foot)
  }
}

/* ================================================================== */
export default function NbProjectileLab() {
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
  const hudRef = useRef({ badge: '', tone: 'info', foot: '' })
  const R_ = useRef({ k: 1, dpr: 1 })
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
      R.k = Math.min(w / 720, h / 480) || 1
      R.dpr = dpr
    }
    resize()

    const loop = (now) => {
      const S = S_.current
      const clock = now / 1000
      S.clock = clock
      // —— 飞行结束：落地 ——
      if (S.flight) {
        const tr = S.flight.traj
        const t = clock - S.flight.t0
        if (t >= tr.T) {
          S.flight = null
          S.last = tr
          const p = projOf(tr.projId)
          S.msg = `落地！R = ${tr.R.toFixed(1)} m，H = ${tr.H.toFixed(1)} m，T = ${tr.T.toFixed(2)} s，落地速度 ${tr.vLand.toFixed(1)} m/s（与水平成 ${tr.landDeg.toFixed(1)}°）。${tr.air ? `含空气阻力（${p.name}）。` : '不计空气阻力。'}点「✓ 记录这次结果」，或改参数再发射。`
          dingSound()
        }
      }
      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const sc = R.k * (R.dpr || 1)
      ctx.setTransform(sc, 0, 0, sc, canvas.width / 2, canvas.height / 2)
      drawScene(ctx, S, clock, compactRef.current, hudRef.current)
      ctx.restore()

      const b1 = S.flight ? Math.round(clamp01((clock - S.flight.t0) / S.flight.traj.T) * 12) : -1
      const key = `${S.phase}|${PM_PARTS.filter((k) => S.installed[k]).length}|${S.projId}|${S.deg}|${S.v0}|${S.air ? 1 : 0}|${S.vectors ? 1 : 0}|${b1}|${S.last ? `${S.last.deg}/${S.last.v0}/${S.last.air ? S.last.projId : 'x'}` : ''}|${S.trails.length}|${S.records.length}|${S.concluded ? 1 : 0}|${S.msg}`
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

  /** 起飞时刻一律取 S.clock（由 rAF 循环写入；按钮点击发生在两次 rAF 之间，S.clock 不会晚于真实时间） */

  /* ---------------- 交互：装配 ---------------- */
  function installPart(k) {
    const s = S_.current
    if (s.phase !== 'build') return
    unlockAudio()
    const nextPart = PM_PARTS.find((x) => !s.installed[x])
    if (!nextPart) return
    if (s.installed[k]) {
      s.msg = `「${PM_PART_INFO[k].name}」已经装好了：按 ①发射座 → ②角度盘 → ③弹丸 → ④地面卷尺 的顺序继续。`
      tickSound(); bump(); return
    }
    if (k !== nextPart) {
      s.msg = `⚠ 先装「${PM_PART_INFO[nextPart].name}」（第 ${PM_PARTS.indexOf(nextPart) + 1} 件）：${PM_PART_INFO[nextPart].tip}。`
      tickSound(); bump(); return
    }
    s.installed[k] = true
    s.msg = PM_INSTALL_MSG[k]
    tickSound()
    if (PM_PARTS.every((x) => S_.current.installed[x])) {
      s.phase = 'run'
      s.msg = '四件器材装好了！默认 θ = 45°、v₀ = 20 m/s、炮弹、不计阻力——点「▶ 发射」，或先调参数。'
      dingSound()
    }
    bump()
  }
  function installNext() {
    const n = PM_PARTS.find((x) => !S_.current.installed[x])
    if (n) installPart(n)
  }

  /* ---------------- 交互：参数 ---------------- */
  function guardFlight(s) {
    if (s.flight) {
      s.msg = '炮弹飞行中：等落地后再调参数。'
      tickSound(); bump(); return true
    }
    return false
  }
  function afterParamChange(s, what) {
    // 改参数时把上一次落地的弹道收进「历史弹道」（≤5 条淡色叠画），再清空本次结果
    if (s.last) {
      s.trails.push(s.last)
      if (s.trails.length > 5) s.trails.shift()
    }
    s.last = null
    const p = projOf(s.projId)
    s.msg = `${what} → θ = ${s.deg}°，v₀ = ${s.v0} m/s，${p.name}，${s.air ? '空气阻力开' : '不计阻力'}。点「▶ 发射」。`
    tickSound(); bump()
  }
  function setProj(id) {
    const s = S_.current
    if (s.phase !== 'run' || guardFlight(s)) return
    unlockAudio()
    if (id === s.projId) { tickSound(); bump(); return }
    s.projId = id
    afterParamChange(s, `换成「${projOf(id).name}」`)
  }
  function setAngle(deg) {
    const s = S_.current
    if (s.phase !== 'run' || guardFlight(s)) return
    unlockAudio()
    const d = Math.min(ANGLE_MAX, Math.max(ANGLE_MIN, Math.round(deg)))
    if (d === s.deg) { tickSound(); bump(); return }
    s.deg = d
    afterParamChange(s, `发射角调到 ${d}°`)
  }
  function setV0(v) {
    const s = S_.current
    if (s.phase !== 'run' || guardFlight(s)) return
    unlockAudio()
    const n = Math.min(V0_MAX, Math.max(V0_MIN, Math.round(v)))
    if (n === s.v0) { tickSound(); bump(); return }
    s.v0 = n
    afterParamChange(s, `初速度调到 ${n} m/s`)
  }
  function toggleAir() {
    const s = S_.current
    if (s.phase !== 'run' || guardFlight(s)) return
    unlockAudio()
    s.air = !s.air
    afterParamChange(s, s.air ? '打开空气阻力' : '关闭空气阻力')
  }
  function toggleVec() {
    const s = S_.current
    s.vectors = !s.vectors
    tickSound(); bump()
  }

  /* ---------------- 交互：发射 / 落地 ---------------- */
  function launch() {
    const s = S_.current
    if (s.phase !== 'run') return
    unlockAudio()
    if (s.flight) { s.msg = '炮弹飞行中：等落地后再发射（或等它落地）。'; tickSound(); bump(); return }
    if (s.last) {
      s.trails.push(s.last)
      if (s.trails.length > 5) s.trails.shift()
    }
    s.last = null
    const traj = makeTrajectory({ v0: s.v0, deg: s.deg, air: s.air, projId: s.projId })
    s.flight = { t0: s.clock, traj }
    const p = projOf(s.projId)
    s.msg = `✈ 发射！θ = ${s.deg}°，v₀ = ${s.v0} m/s，${p.name}，${s.air ? '空气阻力开' : '不计阻力'}——正在飞行（预计 ${traj.T.toFixed(2)} s）…`
    tickSound(); bump()
  }
  function recordShot() {
    const s = S_.current
    if (s.phase !== 'run') return
    unlockAudio()
    if (s.flight) { s.msg = '等落地、读数稳定后再记录。'; tickSound(); bump(); return }
    if (!s.last) { s.msg = '还没有本次落点：先点「▶ 发射」，落地后再点「✓ 记录这次结果」。'; tickSound(); bump(); return }
    const shot = shotFromTraj(s.last)
    const r = addRecord(s.records, shot)
    if (!r.added) {
      s.msg = `这组条件已经记录过了（θ = ${shot.theta}°，v₀ = ${shot.v0} m/s，${shot.air ? '含阻力·' + projOf(shot.projId).name : '不计阻力'}）——不重复计数，换一个参数再测。`
      tickSound(); bump(); return
    }
    s.records = r.records
    const c = concludeProjectile(s.records)
    if (shot.air) {
      s.msg = `已记录第 ${s.records.length} 组（含空气阻力·${projOf(shot.projId).name}）：只作对比，不计入规律验证。`
    } else {
      s.msg = `✓ 已记录第 ${s.records.length} 组：θ = ${shot.theta}°、v₀ = ${shot.v0} m/s、R = ${shot.R.toFixed(1)} m。${c.done ? '两条规律都通过——点「✓ 得出结论」！' : `还差：${c.hint}`}`
    }
    dingSound(); bump()
  }
  function conquer() {
    const s = S_.current
    if (s.phase !== 'run') return
    unlockAudio()
    if (s.flight) { s.msg = '等这次落地后再下结论。'; tickSound(); bump(); return }
    const c = concludeProjectile(s.records)
    if (c.done) {
      s.concluded = true
      s.msg = '✓ 结论已给出：斜抛 = 水平匀速 + 竖直匀变速；等高且不计阻力时 45° 射程最大、互余角相等，R = v₀²sin2θ/g，R ∝ v₀²。'
      dingSound()
    } else {
      s.concluded = false
      s.msg = `⚠ 还不能下结论：${c.hint}`
      tickSound()
    }
    bump()
  }
  function clearTrails() {
    const s = S_.current
    if (s.phase !== 'run') return
    if (s.flight) { s.msg = '飞行中：等落地后再清空。'; tickSound(); bump(); return }
    s.last = null
    s.trails = []
    s.msg = '已清空弹道与本次结果（参数与数据记录保留）。'
    tickSound(); bump()
  }
  function resetAll() {
    S_.current = initState()
    tickSound(); bump()
  }

  /* ================================================================ */
  const s = S_.current
  const ins = s.installed
  const installedCount = PM_PARTS.filter((k) => ins[k]).length
  const nextPart = PM_PARTS.find((k) => !ins[k])
  const inRun = s.phase === 'run'
  const p = projOf(s.projId)
  const flying = !!s.flight
  const flightT = s.flight ? Math.min(Math.max(0, s.clock - s.flight.t0), s.flight.traj.T) : 0
  const liveSt = s.flight
    ? stateAt(s.flight.traj, flightT)
    : (s.last ? stateAt(s.last, s.last.T) : null)
  const concl = concludeProjectile(s.records)
  const concludedNow = s.concluded && concl.done
  const kOverM = dragK(s.projId)

  let badge = ''
  let tone = 'info'
  if (!inRun) {
    badge = nextPart ? `装配器材 ${installedCount}/4：下一件「${PM_PART_INFO[nextPart].name}」` : '装配完成'
  } else if (flying) {
    badge = `✈ 飞行中… t = ${flightT.toFixed(2)} s / ${s.flight.traj.T.toFixed(2)} s`
    tone = 'calc'
  } else if (concludedNow) {
    badge = '✓ 两条规律都验证通过：结论已给出'
    tone = 'good'
  } else if (s.last) {
    badge = `落点：R = ${s.last.R.toFixed(1)} m · H = ${s.last.H.toFixed(1)} m · T = ${s.last.T.toFixed(2)} s${s.last.air ? '（含阻力）' : ''} → 点「✓ 记录这次结果」`
    tone = s.last.air ? 'info' : 'good'
  } else {
    badge = '调好 θ 与 v₀，点「▶ 发射」'
  }
  const foot = '横轴 7 px/m · θ 每格 5° · 等时间点间隔 0.2 s · g = 9.8 m/s² · 发射点与落地点等高（h = 0）· 炮身与弹丸为示意放大'
  hudRef.current = { badge, tone, foot }

  const htmlRead = [
    { k: 't', label: '时间 t', val: liveSt ? `${liveSt.t.toFixed(2)} s` : '—', color: '#263238', sub: 's（秒）' },
    { k: 'x', label: '水平位移 x', val: liveSt ? `${liveSt.x.toFixed(1)} m` : '—', color: '#00695C', sub: 'm（米）' },
    { k: 'y', label: '离地高度 y', val: liveSt ? `${liveSt.y.toFixed(1)} m` : '—', color: '#5D4037', sub: 'm（米）' },
    { k: 'v', label: '速度大小 v', val: liveSt ? `${liveSt.v.toFixed(1)} m/s` : '—', color: C_ORANGE, sub: 'm/s' },
  ]

  const conclusionView = concludedNow
    ? { tone: 'ok', head: '结论：', text: `${concl.lines.join('\n')}\n（验证数据：θ 不变改 v₀ 时 R/v₀² = ${concl.speed.mean.toFixed(3)}，波动 ${concl.speed.maxDev < 1e-6 ? '0.00' : concl.speed.maxDev.toFixed(2)}% ≤ 1%）` }
    : {
      tone: 'hint', head: '结论区：',
      text: `装齐 4 件 → 调 θ、v₀ → ▶ 发射 → ✓ 记录这次结果 → 两条规律都 ✓ 后点「✓ 得出结论」。\n当前：${concl.hint}`,
    }

  const tipText = `弹丸 6 种（PhET 取值）：炮弹 17.6 kg/Ø0.18 m/Cd 0.47、棒球 0.145/0.074/0.35、高尔夫球 0.046/0.043/0.25、篮球 0.625/0.24/0.47、保龄球 6.35/0.218/0.47、橄榄球 0.41/0.17/0.05。空气阻力 F = ½ρCdAv²（ρ = 1.225 kg/m³），a = −g − (k/m)·v·v⃗，RK4 积分 dt = 0.002 s；本台 k/m = ${kOverM.toFixed(5)} 1/m。不计阻力时射程与质量、形状无关。闸门：角度规律需同一 v₀ 下 ≥3 个角含 45° 与一对互余角；速度规律需同一 θ 下 ≥3 个不同 v₀ 且 R/v₀² 波动 ≤ 1%。`

  const ctlVal = compact ? { fontSize: 9.4 } : null

  return (
    <div className="res" style={{ ...styles.wrap, ...(compact && portrait ? styles.wrapStack : null) }}>
      <div className="res-canvas" style={{ ...styles.pane, ...(compact && portrait ? styles.paneStack : null) }}>
        <div style={styles.canvasWrap}>
          <canvas ref={canvasRef} style={styles.canvas} />
        </div>
      </div>

      <aside className="res-bench" style={{ ...styles.bench, ...(compact ? (portrait ? styles.benchStack : styles.benchCompact) : null) }}>
        <div style={styles.benchHead}>
          <span style={{ ...styles.benchTitle, ...(compact ? { fontSize: 11.2 } : null) }}>🎯 斜抛运动仿真实验</span>
          <span style={styles.benchSub}>{compact ? (inRun ? '调·跑·读·结' : '装配 4 件') : (inRun ? '自己动手 · 调·跑·读·结' : '自己动手 · 装配 4 件')}</span>
        </div>

        {!inRun && (
          <>
            <div style={{ ...styles.palGrid, ...(compact ? { gap: 4 } : null) }}>
              {PM_PARTS.map((k) => {
                const pi = PM_PART_INFO[k]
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
              🔧 装配下一件（{installedCount}/4）
            </button>
            <div style={{ ...styles.statusBox, ...(compact ? { fontSize: 9.6, padding: '4px 6px', lineHeight: 1.45 } : null) }} data-role="status" data-tone={tone}>
              <span style={{ color: '#263238' }}>{s.msg}</span>
            </div>
          </>
        )}

        {inRun && (
          <>
            {/* 弹丸 */}
            <div style={{ ...styles.ctlBox, ...(compact ? { gap: 3, padding: '3px 5px 4px' } : null) }}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...ctlVal }}>{compact ? '弹丸' : '弹丸（质量·直径·Cd）'}</span>
                <span style={{ ...styles.ctlVal, color: C_ORANGE, ...ctlVal }}>{p.name} {p.mass} kg · Ø{Math.round(p.diameter * 1000)} mm</span>
              </div>
              <div style={{ ...styles.grid3, ...(compact ? { gap: 3 } : null) }}>
                {PROJS.map((id) => {
                  const q = PROJECTILES[id]
                  const on = id === s.projId
                  return (
                    <button
                      key={id}
                      type="button"
                      data-act="proj"
                      data-val={id}
                      aria-pressed={on}
                      className={`res-sample${on ? ' is-on' : ''}`}
                      style={{ ...(compact ? styles.chipSm : styles.chipBtn), ...(on ? styles.chipOn : null) }}
                      onClick={() => setProj(id)}
                      title={`${q.name}：m = ${q.mass} kg，d = ${q.diameter} m，Cd = ${q.Cd}`}
                    >
                      {q.name}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* 发射角 θ */}
            <div style={{ ...styles.ctlBox, ...(compact ? { gap: 3, padding: '3px 5px 4px' } : null) }}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...ctlVal }}>发射角 θ（仰角）</span>
                <span style={{ ...styles.ctlVal, color: C_BLUE, ...ctlVal }}>{s.deg}°</span>
              </div>
              <input
                type="range"
                data-role="angle"
                min={ANGLE_MIN}
                max={ANGLE_MAX}
                step={ANGLE_STEP}
                value={s.deg}
                className="res-range"
                style={styles.range}
                onChange={(e) => setAngle(Number(e.target.value))}
              />
              <div style={{ ...styles.btnRow, ...(compact ? { gap: 3, rowGap: 3 } : null) }}>
                {ANGLE_PRESETS.map((a) => (
                  <button
                    key={a}
                    type="button"
                    data-act="angle-preset"
                    data-val={a}
                    className={`res-sample${a === s.deg ? ' is-on' : ''}`}
                    style={{ ...styles.chipSm, ...(a === s.deg ? styles.chipOn : null) }}
                    onClick={() => setAngle(a)}
                  >
                    {a}°
                  </button>
                ))}
              </div>
            </div>

            {/* 初速度 v₀ */}
            <div style={{ ...styles.ctlBox, ...(compact ? { gap: 3, padding: '3px 5px 4px' } : null) }}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...ctlVal }}>初速度 v₀</span>
                <span style={{ ...styles.ctlVal, color: C_TEAL, ...ctlVal }}>{s.v0} m/s</span>
              </div>
              <input
                type="range"
                data-role="v0"
                min={V0_MIN}
                max={V0_MAX}
                step={V0_STEP}
                value={s.v0}
                className="res-range"
                style={styles.range}
                onChange={(e) => setV0(Number(e.target.value))}
              />
              <div style={{ ...styles.btnRow, ...(compact ? { gap: 3, rowGap: 3 } : null) }}>
                {V0_PRESETS.map((v) => (
                  <button
                    key={v}
                    type="button"
                    data-act="v0-preset"
                    data-val={v}
                    className={`res-sample${v === s.v0 ? ' is-on' : ''}`}
                    style={{ ...styles.chipSm, ...(v === s.v0 ? styles.chipOn : null) }}
                    onClick={() => setV0(v)}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>

            {/* 开关 */}
            <div style={{ ...styles.btnRow, ...(compact ? { gap: 4 } : null) }}>
              <button
                type="button"
                data-act="toggle-air"
                aria-pressed={s.air}
                className={`res-sample${s.air ? ' is-on' : ''}`}
                style={{ ...styles.surfBtn, ...(s.air ? styles.surfOnAir : null), ...(compact ? { fontSize: 9.2, padding: '4px 2px' } : null) }}
                onClick={toggleAir}
              >
                空气阻力：{s.air ? '开' : '关'}
              </button>
              <button
                type="button"
                data-act="toggle-vec"
                aria-pressed={s.vectors}
                className={`res-sample${s.vectors ? ' is-on' : ''}`}
                style={{ ...styles.surfBtn, ...(s.vectors ? styles.surfOnB : null), ...(compact ? { fontSize: 9.2, padding: '4px 2px' } : null) }}
                onClick={toggleVec}
              >
                速度矢量：{s.vectors ? '开' : '关'}
              </button>
            </div>

            {/* 发射 / 记录 / 清空 */}
            <button
              type="button"
              className="res-primary res-start res-drive"
              data-act="launch"
              style={{ ...styles.startBtn, ...(compact ? { padding: '6px 4px', fontSize: 11.6 } : null), ...(flying ? { opacity: 0.75 } : null) }}
              onClick={launch}
            >
              {flying ? '⏳ 飞行中…' : `▶ 发射（θ=${s.deg}°，v₀=${s.v0} m/s）`}
            </button>
            <div style={{ ...styles.btnRow, ...(compact ? { gap: 4 } : null) }}>
              <button
                type="button"
                data-act="record"
                className="res-sample"
                style={{ ...styles.actBtn, flex: 1.35, width: 'auto', ...(compact ? { padding: '4px 2px', fontSize: 10 } : null) }}
                onClick={recordShot}
              >
                ✓ 记录这次结果（{s.records.length}）
              </button>
              <button
                type="button"
                data-act="clear"
                className="res-sample"
                style={{ ...styles.surfBtn, ...(compact ? { fontSize: 9.4, padding: '4px 2px' } : null) }}
                onClick={clearTrails}
              >
                🧹 清空轨迹
              </button>
            </div>

            {/* 实时读数 */}
            <div className="res-readrow" style={styles.readRow}>
              {htmlRead.map((c) => (
                <div key={c.k} className="res-readcard" data-read={c.k} style={styles.readCard}>
                  <span style={{ fontSize: 8, whiteSpace: 'nowrap' }}>{c.label}</span>
                  <b style={{ fontSize: compact ? 9.4 : 10.4, color: c.color, fontFamily: MONO, fontWeight: 900, whiteSpace: 'nowrap' }}>{c.val}</b>
                  <span style={{ fontSize: 7.4, color: '#B0BEC5' }}>{c.sub}</span>
                </div>
              ))}
            </div>

            {/* 本次结果条 */}
            <div style={styles.resultLine} data-role="result">
              {s.last
                ? <><b style={{ color: C_ORANGE }}>本次：</b>R = {s.last.R.toFixed(1)} m · H = {s.last.H.toFixed(1)} m · T = {s.last.T.toFixed(2)} s · v落地 = {s.last.vLand.toFixed(1)} m/s{s.last.air ? ` · 阻力·${projOf(s.last.projId).name}` : ''}</>
                : (flying ? '✈ 飞行中…（等时间点间隔 0.2 s）' : '本次：还没有落点')}
            </div>

            {/* 状态 */}
            <div style={{ ...styles.statusBox, ...(compact ? { fontSize: 9.6, padding: '4px 6px', lineHeight: 1.45 } : null) }} data-role="status" data-tone={tone}>
              <span style={{ color: '#263238' }}>{s.msg}</span>
            </div>

            {/* 数据记录 */}
            <div style={styles.records} data-role="records">
              <div style={styles.recTitle}>📋 数据记录 {s.records.length} 组</div>
              {s.records.length === 0 && <div style={{ color: '#90A4AE' }}>（空）发射 → 落地 → 点「✓ 记录这次结果」</div>}
              {s.records.map((r, i) => (
                <div key={r.key} style={styles.recRow}>
                  {i + 1}. θ={r.theta}° v₀={r.v0} {r.air ? `阻力·${projOf(r.projId).name}` : '无阻力'} R={r.R.toFixed(1)} H={r.H.toFixed(1)} T={r.T.toFixed(2)}{r.air ? '' : ` R/v₀²=${(r.R / (r.v0 * r.v0)).toFixed(3)}`}
                </div>
              ))}
            </div>

            {/* 结论 */}
            <div
              className="res-conclusion"
              data-role="conclusion"
              data-done={concludedNow ? '1' : '0'}
              style={{ ...styles.conclusion, ...(concludedNow ? styles.concOk : (concl.count > 0 ? styles.concPart : styles.concHint)) }}
            >
              <b>{conclusionView.head}</b>{conclusionView.text}
            </div>
            <button
              type="button"
              className="res-primary res-start res-drive"
              data-act="conclude"
              style={{ ...styles.startBtn, ...(compact ? { padding: '5px 4px', fontSize: 11 } : null) }}
              onClick={conquer}
            >
              ✓ 得出结论
            </button>

            {!compact && <div style={styles.tipBox}>{tipText}</div>}
          </>
        )}

        <div style={{ flex: '1 1 auto' }} />
        <button
          type="button"
          className="res-reset"
          data-act="res-reset"
          style={styles.resetBtn}
          onClick={resetAll}
        >
          ↺ 重置本台
        </button>
      </aside>
    </div>
  )
}

/* ================================================================== */
/* 样式（与 NbNewtonLab / NbParallelogramLab 同一套实验台外观）          */
/* ================================================================== */
const styles = {
  wrap: { display: 'flex', width: '100%', height: '100%', minHeight: 0, background: '#F4F7FA' },
  wrapStack: { flexDirection: 'column', overflowY: 'auto' },
  pane: { flex: '1 1 auto', minWidth: 0, minHeight: 0, position: 'relative', background: '#F4F7FA', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  paneStack: { flex: '0 0 auto', height: 260 },
  canvasWrap: { position: 'relative', width: '100%', height: '100%' },
  canvas: { display: 'block', width: '100%', height: '100%', cursor: 'default', touchAction: 'manipulation' },
  bench: {
    width: 292, flex: '0 0 292px', minHeight: 0, background: '#fff', borderLeft: '1px solid #DDE5ED',
    boxShadow: '-6px 0 18px rgba(38,50,56,0.04)', display: 'flex', flexDirection: 'column',
    padding: '8px 10px 8px', boxSizing: 'border-box', gap: 6, overflowY: 'auto',
  },
  benchCompact: { width: 226, flex: '0 0 226px', padding: '6px 7px 36px', gap: 5 },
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
    lineHeight: 1.55, display: 'flex', flexDirection: 'column', gap: 2, flexShrink: 0,
  },
  ctlBox: { display: 'flex', flexDirection: 'column', gap: 5, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '5px 7px 6px', flexShrink: 0 },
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
  surfOnAir: { border: '1.5px solid #AB47BC', background: '#F3E5F5', color: '#6A1B9A', fontWeight: 800 },
  chipBtn: {
    flex: '1 1 0', border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 7, padding: '5px 1px', fontSize: 9.8,
    fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap', minWidth: 0,
  },
  chipSm: {
    flex: '1 1 0', border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 7, padding: '4px 1px', fontSize: 9.4,
    fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap', minWidth: 0,
  },
  chipOn: { border: '1.5px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 800 },
  grid3: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 },
  range: { width: '100%', accentColor: '#E65100', margin: 0, height: 16 },
  readRow: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4, flexShrink: 0 },
  readCard: { display: 'flex', flexDirection: 'column', gap: 1, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '4px 5px', fontSize: 8.2, color: '#78909C', minWidth: 0 },
  resultLine: { fontSize: 9.6, color: '#37474F', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8, padding: '4px 7px', lineHeight: 1.5, flexShrink: 0 },
  records: { display: 'flex', flexDirection: 'column', gap: 3, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '5px 7px', fontSize: 8.2, color: '#455A64', lineHeight: 1.5, fontFamily: MONO, flexShrink: 0 },
  recTitle: { fontWeight: 800, color: '#37474F', fontSize: 9.2, fontFamily: 'inherit' },
  recRow: { borderTop: '1px dashed #E0E7EE', paddingTop: 3, wordBreak: 'break-all' },
  tipBox: { fontSize: 9.2, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8, padding: '5px 8px', lineHeight: 1.55, flexShrink: 0 },
  conclusion: { borderRadius: 8, padding: '6px 8px', fontSize: 10.2, lineHeight: 1.6, whiteSpace: 'pre-wrap', flexShrink: 0 },
  concOk: { background: '#F1F8E9', border: '1px solid #A5D6A7', color: '#33691E' },
  concPart: { background: '#FFF8E1', border: '1px solid #FFE082', color: '#6A4A12' },
  concHint: { background: '#F8FAFC', border: '1px solid #DDE5ED', color: '#546E7A' },
  resetBtn: { width: '100%', border: '1px solid #CFD8DC', background: '#fff', color: '#546E7A', borderRadius: 8, padding: '6px 6px', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0 },
}