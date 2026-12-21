import { useEffect, useRef, useState } from 'react'
import {
  M_MIN, M_MAX, M_STEP, V_MIN, V_MAX, V_STEP, E_STEP, DEFAULT_PARAMS, PRESETS, TYPES,
  X1_START, X2_START, MIN_TYPES, ballRadius, collide, simulate, stateAt, typeOfE,
  addRecord, concludeCollision,
} from './collisionModel'
import {
  collisionLayout, cGeom, drawCollisionStage, drawCCompare,
  drawECards, drawEStatus,
} from './collisionRig'
import { rr, txt, MONO } from './densityRig'

const C_RED = '#C62828'
const C_ORANGE = '#E65100'
const C_BLUE = '#1565C0'
const C_GREEN = '#2E7D32'
const C_PURPLE = '#6A1B9A'

const ORDER = ['track', 'ball1', 'ball2', 'com']

const INFO = {
  track: { name: '光滑水平轨道', tip: '长 10 m、带刻度尺的光滑轨道：球在无摩擦水平面上运动' },
  ball1: { name: '球 A', tip: '红球 A（默认 1.0 kg），放在 2.5 m 处，初速度 +2.0 m/s 向右' },
  ball2: { name: '球 B', tip: '蓝球 B（默认 1.0 kg），放在 6.5 m 处，初速度 −1.0 m/s 向左' },
  com: { name: '质心标记', tip: '系统质心 ×：合外力为零，碰撞前后质心都匀速前进' },
}

const TYPE_COL = { elastic: C_GREEN, partial: C_ORANGE, inelastic: C_RED }

function roundTo(x, step) {
  return Math.round(Math.round(x / step) * step * 1000) / 1000
}

function initState() {
  return {
    phase: 'build', // build | run
    installed: {},
    ...DEFAULT_PARAMS,
    sub: 'idle', // idle | moving | paused | stopped | nohit
    t0: 0,
    simT: 0,
    run: null,
    showVec: true,
    showMom: true,
    showCom: true,
    records: [],
    concluded: false,
    tone: 'info',
    msg: '把 4 件按顺序装好：光滑水平轨道 → 球 A → 球 B → 质心标记。',
    clock: 0,
    compact: false,
  }
}

function ghostBox(G, key, m1, m2) {
  const y = G.trackTop
  if (key === 'track') return { x: G.x0 - 15, y: y - 12, w: G.x1 - G.x0 + 30, h: (G.tableT - 10) - (y - 12) + 2 }
  if (key === 'ball1' || key === 'ball2') {
    const r = ballRadius(key === 'ball1' ? m1 : m2) * G.ppc + 6
    const cx = G.px(key === 'ball1' ? X1_START : X2_START)
    return { x: cx - r, y: y - 2 * r + 6, w: 2 * r, h: 2 * r }
  }
  const xcm = (m1 * X1_START + m2 * X2_START) / (m1 + m2)
  const r = Math.max(ballRadius(m1), ballRadius(m2)) * G.ppc
  const cx = G.px(xcm)
  const cy = y - r - 34
  return { x: cx - 18, y: cy - 24, w: 36, h: 42 }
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
function clack(e) {
  beep(300, 0.06, 0.06, 'triangle'); setTimeout(() => beep(480 + 160 * (1 - e), 0.05, 0.04, 'triangle'), 28)
}

/* ---------------- 器材小图标 ---------------- */
function PartThumb({ kind, small }) {
  const common = { width: '100%', height: small ? 24 : 30, viewBox: '0 0 64 44', preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': true }
  if (kind === 'track') {
    return (
      <svg {...common}>
        <rect x="3" y="17" width="58" height="8" rx="2.5" fill="#CFDCE8" stroke="#607D8B" strokeWidth="1.2" />
        <path d="M14 25 L11 39 H17 Z" fill="#78909C" /><path d="M50 25 L47 39 H53 Z" fill="#78909C" />
        <path d="M10 20 V22 M18 20 V22 M26 20 V22 M34 20 V22 M42 20 V22 M50 20 V22" stroke="#455A64" strokeWidth="1" />
      </svg>
    )
  }
  if (kind === 'ball1' || kind === 'ball2') {
    const a = kind === 'ball1'
    return (
      <svg {...common}>
        <defs>
          <radialGradient id={`cball-${kind}`} cx="35%" cy="32%" r="75%">
            <stop offset="0%" stopColor={a ? '#FF9E94' : '#8CB8FF'} />
            <stop offset="55%" stopColor={a ? '#E53935' : '#1E88E5'} />
            <stop offset="100%" stopColor={a ? '#8E1B1B' : '#0D3C61'} />
          </radialGradient>
        </defs>
        <ellipse cx="32" cy="38" rx="13" ry="2.4" fill="rgba(0,0,0,0.16)" />
        <circle cx="32" cy="23" r="13" fill={`url(#cball-${kind})`} stroke={a ? '#B71C1C' : '#1565C0'} strokeWidth="1.4" />
        <text x="32" y="27.5" textAnchor="middle" fontSize="13" fontWeight="900" fill="#fff">{a ? 'A' : 'B'}</text>
      </svg>
    )
  }
  return (
    <svg {...common}>
      <line x1="8" y1="24" x2="56" y2="24" stroke="#90A4AE" strokeWidth="2" strokeLinecap="round" />
      <path d="M27 15 L37 25 M37 15 L27 25 M27 25 L37 35 M37 25 L27 35" stroke="#263238" strokeWidth="2.6" strokeLinecap="round" />
      <text x="32" y="12" textAnchor="middle" fontSize="8" fontWeight="800" fill="#455A64">质心</text>
    </svg>
  )
}

/* ================================================================== */
/* 画布绘制                                                            */
/* ================================================================== */
function drawBuildPanel(ctx, L, G, S) {
  const n = ORDER.filter((k) => S.installed[k]).length
  const next = ORDER.find((k) => !S.installed[k])
  const px = G.panelX; const pw = G.panelW
  const y0 = L.top + 16
  rr(ctx, px, y0, pw, 118, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, `🧰 装配器材（${n}/${ORDER.length}）`, px + 14, y0 + 19, { color: '#263238', fs: 13, weight: 900 })
  if (next) {
    txt(ctx, `下一件：${INFO[next].name}`, px + 14, y0 + 44, { color: '#E65100', fs: 11.4, weight: 900 })
    // 说明最多两行
    const lines = []
    let rest = INFO[next].tip
    ctx.save(); ctx.font = `700 9.4px "Microsoft YaHei", sans-serif`
    while (rest.length && lines.length < 3) {
      let cut = rest.length
      while (cut > 1 && ctx.measureText(rest.slice(0, cut)).width > pw - 32) cut -= 1
      lines.push(rest.slice(0, cut)); rest = rest.slice(cut)
    }
    ctx.restore()
    lines.forEach((ln, i) => txt(ctx, ln, px + 14, y0 + 64 + i * 15, { color: '#546E7A', fs: 9.4, weight: 700 }))
  } else {
    txt(ctx, '4 件器材齐了 ✓', px + 14, y0 + 46, { color: C_GREEN, fs: 11.4, weight: 900 })
    txt(ctx, '点击下方「▶ 播放」开始第一次碰撞。', px + 14, y0 + 66, { color: '#546E7A', fs: 9.4, weight: 700 })
  }
}

function drawScene(ctx, L, S, clock) {
  const G = cGeom(L)

  /* ---------- 装配阶段 ---------- */
  if (S.phase === 'build') {
    const parts = {}
    ORDER.forEach((k) => { parts[k] = !!S.installed[k] })
    drawCollisionStage(ctx, L, G, {
      theme: 'light', parts, m1: S.m1, m2: S.m2, e: S.e,
      x1: X1_START, x2: X2_START, v1: S.v1, v2: S.v2,
      showVec: true, showMom: false, showCom: true, flash: 0,
    })
    const next = ORDER.find((k) => !S.installed[k])
    if (next) {
      const box = ghostBox(G, next, S.m1, S.m2)
      const pulse = 0.55 + 0.45 * Math.sin(clock * 4)
      ctx.save()
      ctx.setLineDash([7, 5])
      ctx.lineDashOffset = -((clock * 16) % 12)
      rr(ctx, box.x, box.y, box.w, box.h, 10)
      ctx.fillStyle = `rgba(255,152,0,${0.08 + 0.07 * pulse})`; ctx.fill()
      ctx.strokeStyle = `rgba(230,81,0,${0.62 + 0.33 * pulse})`; ctx.lineWidth = 2.2; ctx.stroke()
      ctx.restore()
      const label = `点这里安装：${INFO[next].name}`
      ctx.save(); ctx.font = '800 9.6px "Microsoft YaHei", sans-serif'
      const tw = ctx.measureText(label).width + 20
      ctx.restore()
      let lx = box.x + box.w + 8
      let ly = Math.max(L.top + 50, box.y + (next === 'com' ? -8 : 2))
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
  const preview = S.run || simulate({ m1: S.m1, m2: S.m2, v1: S.v1, v2: S.v2, e: S.e })
  const active = S.run || preview
  const t = S.run ? S.simT : 0
  const st = stateAt(active, t)
  const moving = S.sub === 'moving'
  const flash = moving && active.collided && Math.abs(t - active.tCol) < 0.07 ? 1 - Math.abs(t - active.tCol) / 0.07 : 0

  drawCollisionStage(ctx, L, G, {
    theme: 'light', parts: { track: true, ball1: true, ball2: true, com: true },
    m1: S.m1, m2: S.m2, e: S.e, x1: st.x1, x2: st.x2, v1: st.v1, v2: st.v2,
    showVec: S.showVec, showMom: S.showMom, showCom: S.showCom, flash,
  })

  // 左上角：时间药丸 + 碰撞类型药丸（下移让开 SceneShell 的「动手任务」悬浮标签；手机横屏气泡更大，再低一行）
  const topY = L.top + (S.compact ? 78 : 48)
  const ty = typeOfE(S.e)
  rr(ctx, L.left + 16, topY, 86, 24, 12)
  ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.fill()
  ctx.strokeStyle = '#CFD8DC'; ctx.lineWidth = 1; ctx.stroke()
  txt(ctx, `t = ${t.toFixed(2)} s`, L.left + 59, topY + 12.5, { color: '#37474F', fs: 9.2, weight: 800, align: 'center', font: MONO })
  const tCol = TYPE_COL[ty.id]
  ctx.save(); ctx.font = '800 9.2px "Microsoft YaHei", sans-serif'
  const typeTxt = `e = ${(S.e * 100).toFixed(0)}% · ${ty.name}`
  const tw2 = ctx.measureText(typeTxt).width + 22
  ctx.restore()
  rr(ctx, L.left + 108, topY, tw2, 24, 12)
  ctx.fillStyle = `${tCol}1A`; ctx.fill()
  ctx.strokeStyle = `${tCol}88`; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, typeTxt, L.left + 119, topY + 12.5, { color: tCol, fs: 9.2, weight: 900 })

  // 如果两球不会相遇，在轨道上方给一句提示
  if (S.run && S.sub === 'nohit') {
    txt(ctx, '两球没有相遇：v₁ ≤ v₂，碰不到', L.left + 18, topY + 46, { color: '#C62828', fs: 10.2, weight: 900 })
  }

  /* ----- 右侧读数栏 ----- */
  const px = G.panelX; const pw = G.panelW
  let y = L.top + 16
  const afterShown = S.sub === 'stopped' || ((S.sub === 'paused' || moving) && st.collided)
  const R = active
  rr(ctx, px, y, pw, 42, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, '📊 碰撞读数', px + 12, y + 14, { color: '#263238', fs: 11.4, weight: 900 })
  txt(ctx, ty.name, px + pw - 10, y + 14, { color: tCol, fs: 8.8, weight: 800, align: 'right' })
  txt(ctx, `m₁ ${S.m1.toFixed(1)} kg ↔ m₂ ${S.m2.toFixed(1)} kg · e = ${(S.e * 100).toFixed(0)}%`, px + 12, y + 30, { color: '#78909C', fs: 8.4, weight: 700, font: MONO })
  y += 50

  const ekSub = ty.id === 'elastic' ? 'e=1 守恒' : ty.id === 'partial' ? 'e<1 减少' : 'e=0 最多'
  y = drawECards(ctx, px, y, pw, [
    { label: '碰前动量 p前', value: `${R.pBefore.toFixed(3)}`, color: '#1E88E5', sub: 'kg·m/s' },
    { label: '碰后动量 p后', value: afterShown ? `${R.pAfter.toFixed(3)}` : '—', color: '#FB8C00', sub: afterShown ? 'kg·m/s' : '待碰后' },
    { label: '恢复系数 e', value: afterShown ? `${R.eCheck.toFixed(2)}` : '—', color: tCol, sub: afterShown ? '分离/接近' : '待碰后' },
    { label: '动能损失', value: afterShown ? `${R.ekLossPct.toFixed(1)}%` : '—', color: C_PURPLE, sub: ekSub },
  ])
  y += 8
  drawCCompare(ctx, px, y, pw, { run: afterShown ? R : null, stopped: afterShown, live: false })
  y += 76
  y += 8

  // 操作顺序（高度按行数导出）
  const steps = [
    '① 调参数：m₁ m₂、v₁ v₂、弹性系数 e（或点预设）',
    '② 点「▶ 播放」：两球匀速靠近 → 碰撞 → 碰后分开/粘合',
    '③ 读数据：p前 = p后？动能损失多少？e 实测 = ?',
    '④ 点「📌 记录结果」→ 三类碰撞各测 1 组 → 得出结论',
  ]
  const stepLH = 12.4
  const stepH = 16 + steps.length * stepLH + 6
  rr(ctx, px, y, pw, stepH, 11)
  ctx.fillStyle = 'rgba(255,248,231,0.96)'; ctx.fill()
  ctx.strokeStyle = '#FFE0A3'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, '🧭 操作顺序', px + 12, y + 15, { color: '#8A5A00', fs: 9.6, weight: 900 })
  const activeStep = S.sub === 'idle' ? 0 : moving || S.sub === 'paused' ? 1 : S.sub === 'stopped' ? 2 : 0
  steps.forEach((ln, i) => {
    const on2 = i === activeStep && !S.concluded
    txt(ctx, ln, px + 12, y + 15 + (i + 1) * stepLH - 1.4, { color: on2 ? '#E65100' : '#A1887F', fs: 8.6, weight: on2 ? 900 : 700 })
  })
  y += stepH + 8

  // 记录表（三类槽位）
  const rowH = 21
  const recH = 20 + TYPES.length * rowH + 6
  rr(ctx, px, y, pw, recH, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, '📋 记录表', px + 12, y + 13, { color: '#263238', fs: 9.8, weight: 900 })
  const haveKinds = TYPES.filter((tt) => S.records.some((r) => r.type === tt.id)).length
  txt(ctx, `已测 ${haveKinds} / ${MIN_TYPES} 类`, px + pw - 10, y + 13, { color: haveKinds >= MIN_TYPES ? C_GREEN : C_ORANGE, fs: 8.6, weight: 800, align: 'right' })
  TYPES.forEach((tt, i) => {
    const ry = y + 22 + i * rowH
    const rec = [...S.records].reverse().find((r) => r.type === tt.id)
    rr(ctx, px + 7, ry, pw - 14, rowH - 3, 6)
    ctx.fillStyle = rec ? 'rgba(232,245,233,0.92)' : '#F4F6F8'; ctx.fill()
    ctx.strokeStyle = rec ? '#C8E6C9' : '#E0E7EE'; ctx.lineWidth = 0.9; ctx.stroke()
    ctx.beginPath(); ctx.arc(px + 15, ry + (rowH - 3) / 2, 2.6, 0, Math.PI * 2); ctx.fillStyle = TYPE_COL[tt.id]; ctx.fill()
    txt(ctx, tt.short, px + 21, ry + (rowH - 3) / 2, { color: rec ? '#1B5E20' : '#546E7A', fs: 8, weight: 900 })
    if (rec) {
      txt(ctx, `e=${(rec.e * 100).toFixed(0)}%｜${rec.m1.toFixed(1)}↔${rec.m2.toFixed(1)} kg｜损失 ${rec.ekLossPct.toFixed(1)}% ✓`, px + pw - 12, ry + (rowH - 3) / 2, { color: '#1B5E20', fs: 7.2, weight: 800, align: 'right', font: MONO })
    } else {
      txt(ctx, `待测：${tt.sub}`, px + pw - 12, ry + (rowH - 3) / 2, { color: '#90A4AE', fs: 7.6, weight: 700, align: 'right' })
    }
  })

  drawEStatus(ctx, L, S.msg, S.tone)
  txt(ctx, '光滑水平轨道 0–10 m · 无摩擦、无转动 · 1× 真实时间', L.right - 14, L.bottom - 44, { color: '#78909C', fs: 7.6, weight: 700, align: 'right' })
}

/* ================================================================== */
/* React 组件                                                          */
/* ================================================================== */
export default function NbCollisionLab() {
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
  const LRef = useRef(collisionLayout(760, 540))
  const animRef = useRef(0)
  const lastKey = useRef('')
  const firedRef = useRef('')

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
        // 碰撞音效（每次只响一次）
        if (run.collided) {
          const key = `${run.m1}-${run.m2}-${run.v1}-${run.v2}-${run.e}-${Math.round(S.t0 * 100)}`
          if (el >= run.tCol && el < run.tCol + 0.3 && firedRef.current !== key) {
            firedRef.current = key
            clack(run.e)
          }
        }
        if (el >= run.tEnd) {
          S.simT = run.tEnd
          if (run.collided) {
            S.sub = 'stopped'
            S.tone = 'ok'
            const ty = typeOfE(run.e)
            S.msg = `碰撞完成：p前 = p后 = ${run.pAfter.toFixed(3)} kg·m/s（误差 ${run.pErrPct.toFixed(2)}%，动量守恒 ✓）；${ty.name}（e = ${(run.e * 100).toFixed(0)}%）动能损失 ${run.ekLossPct.toFixed(1)}%。点「📌 记录结果」。`
            dingSound()
          } else {
            S.sub = 'nohit'
            S.tone = 'warn'
            S.msg = '两球没有相遇（v₁ ≤ v₂）：把 v₁ 调大或把 v₂ 调小，让两球相向运动 / 后面的球更快，再点「▶ 播放」。'
            tickSound()
          }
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
        const layout = collisionLayout(w, h)
        LRef.current = layout
        const sc = layout.k * dpr
        ctx.save()
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        ctx.setTransform(sc, 0, 0, sc, canvas.width / 2, canvas.height / 2)
        drawScene(ctx, layout, S, clock)
        ctx.restore()
      }
      const bucket = S.sub === 'moving' ? Math.floor(S.simT * 10) : 0
      const key = `${S.phase}|${Object.values(S.installed).filter(Boolean).length}|${S.m1}|${S.m2}|${S.v1}|${S.v2}|${S.e}|${S.showVec ? 1 : 0}${S.showMom ? 1 : 0}${S.showCom ? 1 : 0}|${S.sub}|${bucket}|${S.records.length}|${S.concluded ? 1 : 0}|${S.msg}`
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
    const nextPart = ORDER.find((x) => !s.installed[x])
    if (k !== nextPart) {
      s.tone = 'warn'
      s.msg = `「${INFO[k].name}」先等等：要先装「${INFO[nextPart].name}」（第 ${ORDER.indexOf(nextPart) + 1} 个）。`
      tickSound(); bump(); return
    }
    s.installed[k] = true
    s.tone = 'info'
    s.msg = `已装好「${INFO[k].name}」：${INFO[k].tip}。`
    tickSound()
    if (ORDER.every((x) => s.installed[x])) {
      s.phase = 'run'
      s.sub = 'idle'
      s.run = null
      s.tone = 'info'
      s.msg = '4 件器材装好了！默认：等质量 1.0 kg ↔ 1.0 kg，+2.0 / −1.0 m/s，e = 100%（弹性）。点「▶ 播放」，或先调参数 / 点预设。'
    }
    bump()
  }
  function installNext() {
    const n = ORDER.find((x) => !S_.current.installed[x])
    if (n) installPart(n)
  }

  function resetRun(s) {
    s.run = null
    s.simT = 0
    s.t0 = s.clock
    s.sub = 'idle'
    s.concluded = false
  }

  function describeParams(p) {
    const info = collide(p)
    if (!info.approaching) {
      return { tone: 'warn', msg: `v₁ = ${info.v1.toFixed(1)} ≤ v₂ = ${info.v2.toFixed(1)} m/s：两球不会相遇（后面的球不比前面快）——调大 v₁ 或调小 v₂。` }
    }
    const ty = typeOfE(info.e)
    return {
      tone: 'info',
      msg: `当前：p前 = ${info.pBefore.toFixed(3)} kg·m/s，Ek前 = ${info.ekBefore.toFixed(2)} J，e = ${(info.e * 100).toFixed(0)}%（${ty.name}）→ 点「▶ 播放」。`,
    }
  }

  function applyParams(patch, after) {
    const s = S_.current
    if (s.phase !== 'run') return
    if (s.sub === 'moving') {
      s.tone = 'warn'; s.msg = '播放中不能改参数：等这一趟跑完（或先点「⏸ 暂停」→「↺ 回起点」）再调。'
      tickSound(); bump(); return
    }
    Object.assign(s, patch)
    resetRun(s)
    const p = { m1: s.m1, m2: s.m2, v1: s.v1, v2: s.v2, e: s.e }
    const d = describeParams(p)
    s.tone = d.tone
    s.msg = after ? `${after}　${d.msg}` : d.msg
    tickSound(); bump()
  }

  function setParam(key, raw) {
    const s = S_.current
    if (s.phase !== 'run' || s.sub === 'moving') { applyParams({}); return }
    const step = key === 'e' ? E_STEP : key === 'v1' || key === 'v2' ? V_STEP : M_STEP
    let v = roundTo(raw, step)
    if (key === 'e') v = Math.max(0, Math.min(1, v))
    if (key === 'm1' || key === 'm2') v = Math.max(M_MIN, Math.min(M_MAX, v))
    if (key === 'v1' || key === 'v2') v = Math.max(V_MIN, Math.min(V_MAX, v))
    if (Math.abs(v - s[key]) < 1e-9) return
    const names = { m1: 'm₁', m2: 'm₂', v1: 'v₁', v2: 'v₂', e: 'e' }
    const label = key === 'e' ? `e = ${(v * 100).toFixed(0)}%` : `${names[key]} = ${v > 0 && (key === 'v1' || key === 'v2') ? '+' : ''}${v.toFixed(key === 'e' ? 2 : 1)}${key === 'm1' || key === 'm2' ? ' kg' : ' m/s'}`
    applyParams({ [key]: v }, `${label}。`)
  }

  function setPreset(id) {
    const p = PRESETS.find((x) => x.id === id)
    if (!p) return
    applyParams({ m1: p.m1, m2: p.m2, v1: p.v1, v2: p.v2, e: p.e }, `预设「${p.name}」：${p.sub}。`)
  }

  function toggleOpt(key) {
    const s = S_.current
    if (s.phase !== 'run') return
    s[key] = !s[key]
    const nm = key === 'showVec' ? '速度矢量' : key === 'showMom' ? '动量箭头' : '质心标记'
    s.tone = 'info'
    s.msg = `${s[key] ? '显示' : '隐藏'}${nm}（只是显示开关，不影响运动与读数）。`
    tickSound(); bump()
  }

  function onPlay() {
    const s = S_.current
    if (s.phase !== 'run') return
    unlockAudio()
    if (s.sub === 'moving') {
      s.sub = 'paused'
      s.tone = 'warn'
      s.msg = '已暂停：点「▶ 继续」接着跑；或点「↺ 回起点」重新设置参数。'
      tickSound(); bump(); return
    }
    if (s.sub === 'paused') {
      s.t0 = s.clock - s.simT
      s.sub = 'moving'
      s.tone = 'info'
      s.msg = '继续播放：两球匀速运动（1× 真实时间）…'
      beep(880, 0.05, 0.05, 'triangle'); bump(); return
    }
    // idle / stopped / nohit → 从起点开始
    s.run = simulate({ m1: s.m1, m2: s.m2, v1: s.v1, v2: s.v2, e: s.e })
    s.simT = 0
    s.t0 = s.clock
    s.sub = 'moving'
    s.concluded = false
    firedRef.current = ''
    s.tone = 'info'
    s.msg = '播放中：两球匀速靠近 → 碰撞 → 碰后按 e 分开或粘合（1× 真实时间）。'
    beep(880, 0.05, 0.05, 'triangle'); bump()
  }

  function onRewind() {
    const s = S_.current
    if (s.phase !== 'run') return
    resetRun(s)
    s.tone = 'info'
    s.msg = '已回到起点（两球在 2.5 m / 6.5 m）：可以调参数，再点「▶ 播放」。'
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
    const ty = typeOfE(r.e)
    s.tone = 'ok'
    s.msg = `已记录第 ${n} 组：${ty.name}（e = ${(r.e * 100).toFixed(0)}%），p前 = p后 = ${r.pAfter.toFixed(3)} kg·m/s（误差 ${r.pErrPct.toFixed(2)}% ✓），动能损失 ${r.ekLossPct.toFixed(1)}%。`
    dingSound(); bump()
  }

  function onConclude() {
    const s = S_.current
    if (s.phase !== 'run') return
    unlockAudio()
    const c = concludeCollision(s.records)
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
    firedRef.current = ''
    lastKey.current = ''
    bump()
  }

  /* ---------------- 派生显示 ---------------- */
  const s = S_.current
  const nextPart = ORDER.find((k) => !s.installed[k])
  const moving = s.sub === 'moving'
  const paused = s.sub === 'paused'
  const stopped = s.sub === 'stopped'
  const previewInfo = collide({ m1: s.m1, m2: s.m2, v1: s.v1, v2: s.v2, e: s.e })
  const ty = typeOfE(s.e)
  const concl = concludeCollision(s.records)

  // 运行时：用 simT 时刻的状态决定是否已碰后；静止待机：用碰前读数
  let afterNow = false
  if (s.phase === 'run' && s.run) {
    const st = stateAt(s.run, s.simT)
    afterNow = st.collided
  }
  const shown = afterNow && s.run ? s.run : null

  let statusHeading = '装配中'
  let stepTone = C_BLUE
  if (s.phase === 'run') {
    if (s.sub === 'idle') { statusHeading = '待播放'; stepTone = C_ORANGE }
    else if (moving) { statusHeading = '播放中…'; stepTone = C_BLUE }
    else if (paused) { statusHeading = '已暂停'; stepTone = C_ORANGE }
    else if (stopped) { statusHeading = '读数完成 · 待记录'; stepTone = C_GREEN }
    else { statusHeading = '两球未相遇'; stepTone = C_RED }
  }

  const htmlRead = [
    { k: 'p前', label: '碰前 p前', val: previewInfo.pBefore.toFixed(3), sub: 'kg·m/s', color: '#1E88E5' },
    { k: 'p后', label: '碰后 p后', val: shown ? shown.pAfter.toFixed(3) : '—', sub: shown ? 'kg·m/s' : '待碰后', color: '#FB8C00' },
    { k: 'e', label: 'e 实测', val: shown ? shown.eCheck.toFixed(2) : '—', sub: shown ? '分离/接近' : `设定 ${(s.e * 100).toFixed(0)}%`, color: TYPE_COL[ty.id] },
    { k: 'ek', label: '动能损失', val: shown ? `${shown.ekLossPct.toFixed(1)}%` : '—', sub: ty.id === 'elastic' ? 'e=1 守恒' : ty.id === 'partial' ? 'e<1 减少' : 'e=0 最多', color: C_PURPLE },
  ]

  const already = !!s.run && stopped && s.records.some((r) => r.key === `${s.m1.toFixed(1)}|${s.m2.toFixed(1)}|${s.v1.toFixed(1)}|${s.v2.toFixed(1)}|${(s.e * 100).toFixed(0)}`)
  const recDisabled = !stopped
  const rangeDisabled = moving
  const alreadyThree = new Set(s.records.map((r) => r.type)).size >= MIN_TYPES

  const conclusionView = (() => {
    if (s.concluded && concl.done) {
      return {
        tone: 'ok',
        head: '结论：',
        text: `${concl.msg}。\n共 ${s.records.length} 组记录：m₁v₁ + m₂v₂ = m₁v₁′ + m₂v₂′ 恒成立（与 e 无关）；e = 1 → 动能守恒；0 < e < 1 → 动能部分损失；e = 0 → 粘合同速，动能损失最大。`,
      }
    }
    return {
      tone: 'part',
      head: '还不能下结论：',
      text: `${concl.msg}。已测 ${new Set(s.records.map((r) => r.type)).size} / ${MIN_TYPES} 类（弹性 e=100% · 部分弹性 0<e<100% · 完全非弹性 e=0%），每类至少记录 1 组。`,
    }
  })()

  const tipText = `光滑水平轨道长 10 m（0.5 m 小格、1 m 大格），两球初位置 x₁ = 2.5 m、x₂ = 6.5 m，横坐标向右为正。球半径 r = (0.18 + 0.16·∛m) m（随质量增大，1 kg → 0.34 m），e 越小球缘描边越粗（PhET 的“弹性层”约定）。一维碰撞（v₁ > v₂ 时相遇）：v₁′ = [(m₁ − e·m₂)v₁ + (1+e)m₂v₂]/(m₁+m₂)，v₂′ = [(m₂ − e·m₁)v₂ + (1+e)m₁v₁]/(m₁+m₂)；恢复系数 e = (v₂′ − v₁′)/(v₁ − v₂) = 分离速度 / 接近速度；动量恒守恒，动能损失 = ½μ(1 − e²)(v₁ − v₂)²（μ = m₁m₂/(m₁+m₂)）。e = 0 时两球粘在一起以共同速度 p前/(m₁+m₂) 前进（不是停下）。球到轨道端即停（最长演示到碰撞后 ${2.4} s，1× 真实时间）；两球不满足 v₁ > v₂ 时不会相遇，运行到先碰壁的球为止并提示。改参数自动回起点；同一组参数不重复记录；弹性 / 部分弹性 / 完全非弹性三类各至少 1 组记录才能下结论。`

  return (
    <div className="res" style={{ ...styles.wrap, ...(compact && portrait ? styles.wrapStack : null) }}>
      <div className="res-canvas" style={{ ...styles.pane, ...(compact && portrait ? styles.paneStack : null) }}>
        <div style={styles.canvasWrap}>
          <canvas ref={canvasRef} style={styles.canvas} />
        </div>
      </div>

      <aside className="res-bench" style={{ ...styles.bench, ...(compact ? (portrait ? styles.benchStack : styles.benchCompact) : null) }}>
        <div style={styles.benchHead}>
          <span style={{ ...styles.benchTitle, ...(compact ? { fontSize: 11.4 } : null) }}>{compact ? '⚙️ 碰撞实验室' : '🧰 碰撞实验室（一维）'}</span>
          <span style={styles.benchSub}>{s.phase === 'build' ? '自己动手 · 装配 4 件' : 'PhET 同款 · 恢复系数 e'}</span>
        </div>

        {s.phase === 'build' && (
          <>
            <div style={{ ...styles.palGrid, ...(compact ? { gap: 4, gridTemplateColumns: '1fr 1fr 1fr 1fr' } : null) }} data-role="parts">
              {ORDER.map((k) => {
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
                <b style={{ ...styles.ctlVal, color: TYPE_COL[ty.id], ...(compact ? { fontSize: 9 } : null) }}>{ty.name}</b>
              </div>
              <div style={styles.btnRow}>
                {PRESETS.map((p) => (
                  <button
                    key={p.id} type="button" data-act="preset" data-val={p.id}
                    className="res-sample"
                    style={{ ...styles.surfBtn, ...(compact ? { fontSize: 8.8, padding: '4px 1px', flex: '1 1 46%' } : null) }}
                    onClick={() => setPreset(p.id)}
                    title={p.sub}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🪢 弹性系数 e</span>
                <b style={{ ...styles.ctlVal, color: TYPE_COL[ty.id], ...(compact ? { fontSize: 9 } : null) }}>e = {(s.e * 100).toFixed(0)}%</b>
              </div>
              <div style={styles.btnRow}>
                {[{ v: 1, t: 'e = 100%（弹性）' }, { v: 0.5, t: 'e = 50%（部分弹性）' }, { v: 0, t: 'e = 0%（完全非弹性）' }].map((b) => {
                  const on = Math.abs(s.e - b.v) < 1e-6
                  return (
                    <button
                      key={b.v} type="button" data-act="e" data-val={String(Math.round(b.v * 100))}
                      className={`res-sample${on ? ' is-on' : ''}`}
                      style={{ ...styles.surfBtn, ...(on ? styles.surfOnP : null), ...(compact ? { fontSize: 8.6, padding: '3px 2px', flex: '1 1 28%' } : { flex: '1 1 30%', fontSize: 9.8 }) }}
                      onClick={() => setParam('e', b.v)}
                    >
                      {b.t}
                    </button>
                  )
                })}
              </div>
              <input
                type="range" data-act="slider" data-val="e" aria-label="弹性系数 e"
                min={0} max={1} step={E_STEP} value={s.e} disabled={rangeDisabled}
                onChange={(ev) => setParam('e', parseFloat(ev.target.value))}
                style={{ ...styles.range, accentColor: TYPE_COL[ty.id] }}
              />
            </div>

            {/* 参数滑块 */}
            <div style={styles.ctlBox}>
              {[
                { k: 'm1', label: '🔴 A 质量 m₁', unit: 'kg', min: M_MIN, max: M_MAX, step: M_STEP, val: s.m1, disp: s.m1.toFixed(1), color: '#C62828' },
                { k: 'v1', label: '🔴 A 初速度 v₁', unit: 'm/s', min: V_MIN, max: V_MAX, step: V_STEP, val: s.v1, disp: `${s.v1 >= 0 ? '+' : '−'}${Math.abs(s.v1).toFixed(1)}`, color: '#C62828' },
                { k: 'm2', label: '🔵 B 质量 m₂', unit: 'kg', min: M_MIN, max: M_MAX, step: M_STEP, val: s.m2, disp: s.m2.toFixed(1), color: '#1565C0' },
                { k: 'v2', label: '🔵 B 初速度 v₂', unit: 'm/s', min: V_MIN, max: V_MAX, step: V_STEP, val: s.v2, disp: `${s.v2 >= 0 ? '+' : '−'}${Math.abs(s.v2).toFixed(1)}`, color: '#1565C0' },
              ].map((row) => (
                <div key={row.k} style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <div style={styles.ctlHead}>
                    <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.2 } : null) }}>{row.label}</span>
                    <b style={{ ...styles.ctlVal, color: row.color, ...(compact ? { fontSize: 8.8 } : null) }}>{row.disp} {row.unit}</b>
                  </div>
                  <input
                    type="range" data-act="slider" data-val={row.k} aria-label={row.label}
                    min={row.min} max={row.max} step={row.step} value={row.val} disabled={rangeDisabled}
                    onChange={(ev) => setParam(row.k, parseFloat(ev.target.value))}
                    style={{ ...styles.range, accentColor: row.color }}
                  />
                </div>
              ))}
            </div>

            {/* 显示开关 */}
            <div style={styles.btnRow}>
              {[
                { k: 'showVec', t: '速度矢量' },
                { k: 'showMom', t: '动量箭头' },
                { k: 'showCom', t: '质心 ×' },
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
                {moving ? '⏸ 暂停' : paused ? '▶ 继续' : stopped || s.sub === 'nohit' ? '▶ 重新播放' : '▶ 播放'}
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
                <div style={styles.recTitle}>📋 记录表（{s.records.length} 组 · 已测 {new Set(s.records.map((r) => r.type)).size}/{MIN_TYPES} 类）</div>
                {s.records.map((r, i) => (
                  <div key={r.key} style={styles.recRow}>
                    <b style={{ color: TYPE_COL[r.type] }}>#{i + 1} {typeOfE(r.e).short} e={(r.e * 100).toFixed(0)}%｜{r.m1.toFixed(1)}↔{r.m2.toFixed(1)} kg｜p后 {r.pAfter.toFixed(3)}｜Ek 损失 {r.ekLossPct.toFixed(1)}% ✓</b>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button" className="res-primary res-start res-drive" data-act="conclude"
              style={{ ...styles.actBtn, ...(alreadyThree ? { borderColor: '#2E7D32', background: '#E8F5E9', color: '#1B5E20' } : null), ...(compact ? { padding: '5px 4px', fontSize: 10.4 } : null) }}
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
/* 样式（与 NbMomentumLab / NbEnergyLab 同一套实验台外观）              */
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
  surfOnP: { border: '1.5px solid #6A1B9A', background: '#F3E5F5', color: '#4A148C', fontWeight: 800 },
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