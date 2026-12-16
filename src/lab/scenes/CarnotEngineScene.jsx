import { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import { useCompactUI } from '../utils/compactUI'
import { THERMAL_LESSONS, THERMAL_HANDS_ON } from './thermalLessons'
import NbCarnotLab from './NbCarnotLab'
import { chip } from './brownianRig'
import {
  CARNOT, STAGES, stateAt, cycleConsts, pvCurve, fmtSign, fmtP, fmtV,
} from './carnotModel'

/**
 * CarnotEngineScene — 卡诺循环与热机效率（人教版选择性必修三 第三章）
 *
 * Tab1 实验演示（墨线手绘，四步，每步一段动画 + 侧栏读数 + 右侧 p–V 图 + 能量汇总）：
 *   ① 等温膨胀（1→2）：缸底接触高温热源 T₁ = 400 K（127 ℃），T 不变，V 200 → 256.8 mL，
 *      吸热 Q₁ = +20 J，气体对外做功 20 J（W = −20 J），ΔU = 0。
 *   ② 绝热膨胀（2→3）：缸底换上绝热垫 Q = 0，V 256.8 → 395.4 mL，气体对外做功 30 J（W = −30 J），
 *      ΔU = W = −30 J，温度 127 → 27 ℃（T 400 → 300 K）。
 *   ③ 等温压缩（3→4）：缸底接触低温热源 T₂ = 300 K（27 ℃），T 不变，V 395.4 → 307.9 mL，
 *      外界做功 15 J（W = +15 J），放热 Q₂ = −15 J，ΔU = 0。
 *   ④ 绝热压缩（4→1）：再换绝热垫 Q = 0，V 307.9 → 200 mL，外界做功 30 J（W = +30 J），
 *      ΔU = W = +30 J，温度 27 → 127 ℃，回到初态 1：循环闭合，W净 = Q₁ − Q₂ = 5 J，η = 25% = 1 − T₂/T₁。
 *
 * Tab2 自己动手：NbCarnotLab（高温热源 T₁ 可选 400 / 500 / 600 K，走完 4 个过程 × 6 个停靠位求效率）。
 * 读数口径统一在 carnotModel.js（与热力学第一定律同一份气体：nR = 0.20 J/K，cU = 0.30 J/K，γ = 5/3）。
 */

const DESIGN_W = 620
const DESIGN_H = 380

const T1 = CARNOT.T1_DEFAULT // 400 K
const T2 = CARNOT.T2 // 300 K
const CONST = cycleConsts(T1)

const DUR = [4.0, 3.8, 4.0, 3.8]

const STEPS = STAGES.map(s => ({ short: s.short, name: s.name, color: s.color }))

const PRIMARY = [
  ['🔥 接触高温热源，等温膨胀', '等温膨胀中…'],
  ['🧱 包上绝热层，绝热膨胀', '绝热膨胀中…'],
  ['❄️ 接触低温热源，等温压缩', '等温压缩中…'],
  ['🧱 包上绝热层，绝热压缩', '绝热压缩中…'],
]

const TAG = [
  '① 等温膨胀：T₁ = 400 K 不变',
  '② 绝热膨胀：Q = 0',
  '③ 等温压缩：T₂ = 300 K 不变',
  '④ 绝热压缩：Q = 0',
]

const TOP_CHIP = [
  '① 等温膨胀：接触高温热源 T₁ = 400 K，吸热 Q₁ = 20 J、对外做功 20 J，ΔU = 0',
  '② 绝热膨胀：包上绝热层 Q = 0，气体对外做功 30 J，内能减少 30 J，127 ℃ → 27 ℃',
  '③ 等温压缩：接触低温热源 T₂ = 300 K，外界做功 15 J，放热 Q₂ = 15 J，ΔU = 0',
  '④ 绝热压缩：包上绝热层 Q = 0，外界做功 30 J，内能增加 30 J，27 ℃ → 127 ℃ 回到初态',
]

const FOOT_NOTES = [
  '等温：ΔU = 0，Q₁ = +20 J 全部对外做功（W = −20 J）',
  '绝热：Q = 0，ΔU = W = −30 J；气体对外做功 30 J（W = −30 J）',
  '等温：ΔU = 0，外界做功 W = +15 J，放热 Q₂ = −15 J',
  '绝热：Q = 0，ΔU = W = +30 J；回到初态 → W净 = 5 J，η = 25%',
]

const STEP_GUIDE = {
  0: [
    '气缸里的理想气体初态 1：温度 127 ℃（T₁ = 400 K）、体积 200 mL、压强 400 kPa（U = 0.30 × 400 = 120 J）。',
    '把缸底与高温热源（127 ℃）充分接触，缓慢推动活塞：气体温度始终等于热源温度 T₁ = 400 K（等温）。',
    '活塞由 200 mL 缓慢升到 256.8 mL（体积比 V₂/V₁ = e^0.25 ≈ 1.284），吸热 Q₁ = +20 J，同时气体对外做功 20 J（W = −20 J）。',
    '温度不变 → 内能不变 ΔU = 0：ΔU = Q + W = (+20 J) + (−20 J) = 0 —— 从高温热源吸收的热量全部用来对外做功。',
  ],
  1: [
    '从状态 2（127 ℃、256.8 mL、311.5 kPa）出发：把缸底换成绝热垫，气缸与外界不再交换热量（Q = 0）。',
    '气体继续膨胀，活塞升到 395.4 mL：气体对外做功 30 J（W = −30 J），没有热量补充，只能消耗内能。',
    '温度由 400 K 降到 300 K（127 → 27 ℃），内能减少 ΔU = −30 J：ΔU = Q + W = 0 + (−30 J) = −30 J。',
    '绝热膨胀：Q = 0，ΔU = W；气体对外做功 W 取负（−30 J），压强由 311.5 kPa 降到 151.8 kPa。',
  ],
  2: [
    '从状态 3（27 ℃、395.4 mL、151.8 kPa）出发：把缸底与低温热源（27 ℃）充分接触，温度始终等于 T₂ = 300 K。',
    '缓慢下压活塞：体积由 395.4 mL 压到 307.9 mL（V₃/V₄ = e^0.25），外界对气体做功 15 J（W = +15 J）。',
    '压缩时外界做的功变成热量，向低温热源放出 15 J：Q₂ = −15 J（放热取负）。',
    '温度不变 → ΔU = 0：ΔU = Q + W = (−15 J) + (+15 J) = 0 —— 放出的热等于外界做的功。',
  ],
  3: [
    '从状态 4（27 ℃、307.9 mL、194.9 kPa）出发：再次换上绝热垫，Q = 0。',
    '继续向下压活塞，体积由 307.9 mL 回到 200 mL：外界对气体做功 30 J（W = +30 J）。',
    '温度由 300 K 升回 400 K（27 → 127 ℃），内能增加 ΔU = +30 J：ΔU = Q + W = 0 + (+30 J) = +30 J。',
    '回到初态 1，循环闭合：一个循环内能变化 ΔU总 = 0，对外净功 W净 = Q₁ − Q₂ = 20 J − 15 J = 5 J，效率 η = 5/20 = 25% = 1 − T₂/T₁。',
  ],
}

const STEP_NOTES = {
  0: [
    '等温膨胀必须缓慢进行，让气体随时与高温热源充分热交换，温度始终等于 T₁（不能一边膨胀一边降温）。',
    '符号约定：吸热 Q > 0、放热 Q < 0；外界对气体做功 W > 0（压缩为正、膨胀为负）。',
    '等温：ΔU = 0，Q = −W —— 吸热 20 J 全部用来对外做功 20 J。',
  ],
  1: [
    '绝热：气缸被绝热层包住、Q = 0，ΔU = W；没有热交换，气体对外做功只能靠内能减少（温度下降）。',
    '绝热线的 p 变化比等温线更陡：V 增大时 p 掉得更快（本步 p 由 311.5 kPa 降到 151.8 kPa）。',
  ],
  2: [
    '等温压缩：外界对气体做功（W = +15 J），气体同时向低温热源放热（Q₂ = −15 J），内能不变。',
    '压缩产生的热量必须全部交给低温热源（T₂ = 300 K），温度才能保持 300 K 不变。',
  ],
  3: [
    '绝热压缩：外界做功 30 J（W = +30 J）全部变成内能，温度从 300 K 升回 400 K（回到初态）。',
    '完整循环：ΔU总 = 0（内能是状态量，回到初态就不变）；净吸收热量 Q₁ − Q₂ = 5 J 全部变成对外净功 5 J。',
  ],
}

const CONCLUSION = {
  0: '等温膨胀：ΔU = 0，Q₁ = +20 J，W = −20 J —— 从高温热源吸收 20 J 热量全部对外做功；温度 127 ℃ 不变，体积由 200 升到 256.8 mL。',
  1: '绝热膨胀：Q = 0，W = −30 J，ΔU = −30 J —— 气体对外做功 30 J 靠内能减少，温度由 127 ℃ 降到 27 ℃。',
  2: '等温压缩：ΔU = 0，W = +15 J，Q₂ = −15 J —— 外界做功 15 J，向低温热源放出 15 J 热量；温度 27 ℃ 不变。',
  3: '绝热压缩：Q = 0，W = +30 J，ΔU = +30 J —— 外界做功 30 J 全部变成内能，温度由 27 ℃ 升回 127 ℃，回到初态。全循环净功 W净 = 5 J，η = 5/20 = 25% = 1 − T₂/T₁。',
}

const LESSON = THERMAL_LESSONS.carnotEngine
const FONT = '"PingFang SC","Microsoft YaHei",system-ui'
const INK = '#2F2A26'
const CQ = '#D32F2F'
const CW = '#1565C0'
const CDU = '#2E7D32'

const clamp01 = v => Math.max(0, Math.min(1, v))

/* ---------- 器材几何（Tab1 墨线，设计坐标；1 cm = 7 px） ----------
 * S = 40 cm² → 内径 Ø ≈ 7.14 cm → 内宽 50 px（HW_IN 25）；1 mL = 7/40 = 0.175 px
 * 0 mL 刻线 y = 112，800 mL 在 y = −28，缸口 y = −44（容量 ≈ 890 mL）
 * 最大读数 V₃ = 395.4 mL → 活塞面 y = 42.8，离缸口仍有充足余量
 */
const CX = -80
const HW_IN = 25
const HW_OUT = 31
const Y0 = 112
const PXML = 0.175
const RIM_Y = -44
const GLASS_BOT = 119
const PIST_H = 8
const HANDLE_Y = -62
const HANDLE_H = 8
const HANDLE_HW = 17
const BENCH_Y = 142
const BASE = { x: CX - 52, y: 121, w: 104, h: 19 }

/* 气体分子（固定散布；位置按解析反射现算，速度 ∝ √(T/300)，不用随机数） */
const MOLS = Array.from({ length: 10 }, (_, i) => {
  const h1 = Math.sin(i * 12.9898 + 1.3) * 43758.5453
  const h2 = Math.sin(i * 78.233 + 4.1) * 12543.123
  const u = h1 - Math.floor(h1)
  const v = h2 - Math.floor(h2)
  const a = i * 2.399963
  return { u, v, vx: Math.cos(a) * (20 + (i % 3) * 6), vy: Math.sin(a) * (26 + (i % 4) * 5) }
})

/* p–V 图面板（设计坐标） */
const PV = {
  panel: { x: 46, y: -158, w: 258, h: 294 },
  plot: { x: 96, y: -130, w: 200, h: 176 },
  vMax: 450,
  pMax: 450,
}

/** 时间 t → 当前步骤状态（画布与侧栏共用同一份） */
function demoState(step, t, run) {
  const dur = DUR[step]
  const u = clamp01(t / dur)
  const st = stateAt(T1, step, u)
  const done = run && t >= dur
  const running = run && t < dur
  return { st, u, done, running }
}

function footText(step, run, done, st) {
  if (!run) {
    return [
      '初始：状态 1（127 ℃、200 mL、400 kPa、U = 120 J）→ 点「接触高温热源，等温膨胀」',
      '初始：状态 2（127 ℃、256.8 mL、311.5 kPa）→ 点「包上绝热层，绝热膨胀」',
      '初始：状态 3（27 ℃、395.4 mL、151.8 kPa）→ 点「接触低温热源，等温压缩」',
      '初始：状态 4（27 ℃、307.9 mL、194.9 kPa）→ 点「包上绝热层，绝热压缩」',
    ][step]
  }
  if (done) {
    return [
      'ΔU = Q + W = (+20 J) + (−20 J) = 0：吸热 20 J 全部对外做功，T = 400 K 不变',
      'ΔU = Q + W = 0 + (−30 J) = −30 J：气体对外做功 30 J 靠内能减少，127 ℃ → 27 ℃',
      'ΔU = Q + W = (−15 J) + (+15 J) = 0：外界做功 15 J、放热 15 J，T = 300 K 不变',
      '回到初态：ΔU总 = 0，W净 = Q₁ − Q₂ = 20 J − 15 J = 5 J，η = 5/20 = 25% = 1 − T₂/T₁',
    ][step]
  }
  const V = Math.round(st.V)
  const tC = Math.round(st.t)
  return [
    `等温膨胀中：V = ${V} mL，T = ${tC} ℃ 不变，Q = +${Math.round(st.Q)} J，W = −${Math.abs(Math.round(st.W))} J → ΔU = 0`,
    `绝热膨胀中：Q = 0，V = ${V} mL，T = ${tC} ℃，W = −${Math.abs(Math.round(st.W))} J → ΔU = −${Math.abs(Math.round(st.dU))} J`,
    `等温压缩中：V = ${V} mL，T = ${tC} ℃ 不变，W = +${Math.round(st.W)} J，Q = −${Math.abs(Math.round(st.Q))} J → ΔU = 0`,
    `绝热压缩中：Q = 0，V = ${V} mL，T = ${tC} ℃，W = +${Math.round(st.W)} J → ΔU = +${Math.round(st.dU)} J`,
  ][step]
}

export default function CarnotEngineScene() {
  const canvasRef = useRef(null)
  const animRef = useRef(null)

  const S = useRef({
    tab: 1,
    step: 0,
    t: 0,
    run: false,
  })

  const [tab, setTab] = useState(1)
  const compact = useCompactUI()
  const [portrait, setPortrait] = useState(() => typeof window !== 'undefined'
    && window.matchMedia('(orientation: portrait)').matches)
  const [, setUi] = useState(0)
  const bump = () => setUi(v => v + 1)
  /* Tab2 顶部「重置」：换 key 让 NbCarnotLab 整块重挂载 */
  const [labKey, setLabKey] = useState(0)
  const lastKey = useRef('')

  useEffect(() => {
    const onResize = () => setPortrait(window.matchMedia('(orientation: portrait)').matches)
    window.addEventListener('resize', onResize)
    window.addEventListener('orientationchange', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      window.removeEventListener('orientationchange', onResize)
    }
  }, [])

  useEffect(() => {
    if (tab !== 1) return undefined
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    const R = { W: 0, H: 0, k: 1 }
    const resize = () => {
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      if (!width || !height) return
      const dpr = Math.min(devicePixelRatio || 1, 2)
      canvas.width = width * dpr
      canvas.height = height * dpr
      const k = Math.min(width / DESIGN_W, height / DESIGN_H) || 1
      R.k = k
      ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0)
      R.W = width / k
      R.H = height / k
    }
    resize()
    window.addEventListener('resize', resize)

    let last = performance.now()
    const loop = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      const s = S.current
      if (s.run) {
        s.t += dt
        const dur = DUR[s.step] || 0
        if (s.t >= dur) s.t = dur
      }
      render(ctx, R)
      /* 侧栏读数与画面同帧：按显示精度拼 key，变了才刷新 */
      const { st, done, running } = demoState(s.step, s.t, s.run)
      const phase = done ? 'd' : running ? 'r' : 'i'
      const key = `${s.step}|${Math.round(st.t)}|${Math.round(st.V)}|${st.p.toFixed(1)}|${Math.round(st.Q)}|${Math.round(st.W)}|${Math.round(st.dU)}|${phase}`
      if (key !== lastKey.current) {
        lastKey.current = key
        bump()
      }
      animRef.current = requestAnimationFrame(loop)
    }
    animRef.current = requestAnimationFrame(loop)
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null
    if (ro) ro.observe(canvas)
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current)
      window.removeEventListener('resize', resize)
      if (ro) ro.disconnect()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab])

  /* ================= 绘制 ================= */
  function render(ctx, R) {
    const W = R.W
    const H = R.H
    const s = S.current
    const step = s.step
    const { st, u, done, running } = demoState(step, s.t, s.run)
    const clock = performance.now() / 1000

    ctx.fillStyle = '#F7FAFD'
    ctx.fillRect(0, 0, W, H)
    ctx.save()
    ctx.translate(W / 2, H / 2)

    /* 墙面 + 实验台面 */
    const lx = -Math.max(310, W / 2 + 10)
    const rx = Math.max(310, W / 2 + 10)
    const top = -Math.max(190, H / 2 + 10)
    const bot = Math.max(190, H / 2 + 10)
    const wall = ctx.createLinearGradient(0, top, 0, BENCH_Y)
    wall.addColorStop(0, '#F9FCFE')
    wall.addColorStop(1, '#EBF3F7')
    ctx.fillStyle = wall
    ctx.fillRect(lx, top, rx - lx, BENCH_Y - top)
    const tbl = ctx.createLinearGradient(0, BENCH_Y, 0, bot)
    tbl.addColorStop(0, '#D5E8F0')
    tbl.addColorStop(1, '#C2DDE9')
    ctx.fillStyle = tbl
    ctx.fillRect(lx, BENCH_Y, rx - lx, bot - BENCH_Y)
    ctx.beginPath()
    ctx.moveTo(lx, BENCH_Y)
    ctx.lineTo(rx, BENCH_Y)
    ctx.strokeStyle = 'rgba(255,255,255,0.92)'
    ctx.lineWidth = 2
    ctx.stroke()

    /* 接触阴影 */
    ctx.beginPath()
    ctx.ellipse(CX, BENCH_Y + 2, 62, 5.5, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(36,58,78,0.13)'
    ctx.fill()

    const yFace = Y0 - st.V * PXML
    const moving = running
    const heatIn = moving && step === 0
    const heatOut = moving && step === 2

    /* ---- 缸底：高温热源 / 绝热垫 / 低温热源 ---- */
    drawBase(ctx, step, clock, heatIn, heatOut)

    /* ---- 玻璃气缸（背壁） ---- */
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(CX - HW_OUT, RIM_Y, HW_OUT * 2, GLASS_BOT - RIM_Y, [0, 0, 8, 8])
    const gl = ctx.createLinearGradient(CX - HW_OUT, 0, CX + HW_OUT, 0)
    gl.addColorStop(0, 'rgba(216,234,246,0.62)')
    gl.addColorStop(0.3, 'rgba(248,252,255,0.36)')
    gl.addColorStop(0.72, 'rgba(240,248,253,0.32)')
    gl.addColorStop(1, 'rgba(204,228,243,0.56)')
    ctx.fillStyle = gl
    ctx.fill()
    ctx.restore()

    /* ---- 气体区域：蓝染 + 温度暖色 + 分子 ---- */
    const warm = clamp01((st.T - T2) / (T1 - T2))
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(CX - HW_IN, Math.min(yFace, Y0 - 2), HW_IN * 2, Math.max(3, Y0 - yFace + 1), [1.5, 1.5, 4, 4])
    ctx.clip()
    const gg = ctx.createLinearGradient(CX - HW_IN, 0, CX + HW_IN, 0)
    gg.addColorStop(0, 'rgba(96,158,220,0.42)')
    gg.addColorStop(0.45, 'rgba(162,208,242,0.25)')
    gg.addColorStop(1, 'rgba(84,144,206,0.44)')
    ctx.fillStyle = gg
    ctx.fillRect(CX - HW_IN, yFace - 2, HW_IN * 2, Y0 - yFace + 4)
    if (warm > 0.01) {
      ctx.fillStyle = `rgba(255,142,58,${0.04 + 0.30 * warm})`
      ctx.fillRect(CX - HW_IN, yFace - 2, HW_IN * 2, Y0 - yFace + 4)
    }
    /* 分子：解析反射，速度 ∝ √(T/300) */
    const f = Math.sqrt(st.T / 300)
    const spanX = HW_IN * 2 - 14
    const spanY = Math.max(8, Y0 - yFace - 11)
    for (let i = 0; i < MOLS.length; i++) {
      const m = MOLS[i]
      const px = m.u * spanX + m.vx * f * clock
      const py = m.v * spanY + m.vy * f * clock
      const fx = ((px % (2 * spanX)) + 2 * spanX) % (2 * spanX)
      const fy = ((py % (2 * spanY)) + 2 * spanY) % (2 * spanY)
      const X = CX - spanX / 2 + (fx > spanX ? 2 * spanX - fx : fx)
      const Y = yFace + 5.5 + (fy > spanY ? 2 * spanY - fy : fy)
      ctx.beginPath()
      ctx.arc(X, Y, 1.9, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(25,90,150,0.85)'
      ctx.fill()
    }
    ctx.restore()

    /* ---- 吸热 / 放热箭头（缸内底部） ---- */
    if (heatIn) drawHeatFlow(ctx, 'in', clock)
    if (heatOut) drawHeatFlow(ctx, 'out', clock)

    /* ---- 活塞：活塞头 + 连杆 + 手柄 ---- */
    ctx.save()
    const rodTop = HANDLE_Y + HANDLE_H - 1
    const headTop = yFace - PIST_H
    const rodG = ctx.createLinearGradient(CX - 3.5, 0, CX + 3.5, 0)
    rodG.addColorStop(0, '#9AA7B0')
    rodG.addColorStop(0.45, '#F2F6F8')
    rodG.addColorStop(1, '#7C8A94')
    ctx.fillStyle = rodG
    ctx.fillRect(CX - 3.2, rodTop, 6.4, Math.max(1, headTop - rodTop))
    ctx.strokeStyle = 'rgba(52,64,74,0.75)'
    ctx.lineWidth = 1.1
    ctx.strokeRect(CX - 3.2, rodTop, 6.4, Math.max(1, headTop - rodTop))
    /* 活塞头 */
    ctx.beginPath()
    ctx.roundRect(CX - HW_IN + 0.6, headTop, HW_IN * 2 - 1.2, PIST_H, 2.6)
    const ph = ctx.createLinearGradient(0, headTop, 0, yFace)
    ph.addColorStop(0, '#F8FBFC')
    ph.addColorStop(0.45, '#C6D1D8')
    ph.addColorStop(1, '#87949E')
    ctx.fillStyle = ph
    ctx.fill()
    ctx.strokeStyle = 'rgba(46,58,68,0.9)'
    ctx.lineWidth = 1.5
    ctx.stroke()
    ctx.strokeStyle = 'rgba(44,56,66,0.5)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(CX - HW_IN + 3, headTop + PIST_H * 0.36)
    ctx.lineTo(CX + HW_IN - 3, headTop + PIST_H * 0.36)
    ctx.moveTo(CX - HW_IN + 3, headTop + PIST_H * 0.68)
    ctx.lineTo(CX + HW_IN - 3, headTop + PIST_H * 0.68)
    ctx.stroke()
    /* 手柄 */
    ctx.beginPath()
    ctx.roundRect(CX - HANDLE_HW, HANDLE_Y, HANDLE_HW * 2, HANDLE_H, 4.2)
    const hg = ctx.createLinearGradient(0, HANDLE_Y, 0, HANDLE_Y + HANDLE_H)
    hg.addColorStop(0, '#F6F9FB')
    hg.addColorStop(0.5, '#BAC6CE')
    hg.addColorStop(1, '#7F8C96')
    ctx.fillStyle = hg
    ctx.fill()
    ctx.strokeStyle = 'rgba(46,58,68,0.9)'
    ctx.lineWidth = 1.5
    ctx.stroke()
    ctx.restore()

    /* ---- 玻璃前壁：描边、缸口椭圆、高光 ---- */
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(CX - HW_OUT, RIM_Y, HW_OUT * 2, GLASS_BOT - RIM_Y, [0, 0, 8, 8])
    ctx.strokeStyle = 'rgba(72,96,112,0.85)'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.fillStyle = 'rgba(255,255,255,0.72)'
    ctx.fillRect(CX - HW_OUT + 2.4, RIM_Y + 8, 2.8, GLASS_BOT - RIM_Y - 22)
    ctx.fillStyle = 'rgba(255,255,255,0.30)'
    ctx.fillRect(CX + HW_OUT - 5.4, RIM_Y + 10, 2.2, GLASS_BOT - RIM_Y - 26)
    /* 缸口 */
    ctx.beginPath()
    ctx.ellipse(CX, RIM_Y, HW_OUT, 5.2, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(222,240,250,0.42)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(72,96,112,0.9)'
    ctx.lineWidth = 1.8
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(CX, RIM_Y, HW_IN, 3.4, 0, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(140,168,186,0.7)'
    ctx.lineWidth = 1.1
    ctx.stroke()
    ctx.restore()

    /* ---- 体积刻度（右侧：0~800 mL，每 50 mL 短线 / 每 200 mL 主刻 + 数字） ---- */
    ctx.save()
    ctx.strokeStyle = '#2F4654'
    ctx.fillStyle = '#2F4654'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    for (let v = 0; v <= 800; v += 50) {
      const y = Y0 - v * PXML
      const major = v % 200 === 0
      ctx.beginPath()
      ctx.lineWidth = major ? 1.5 : 1
      ctx.moveTo(CX + HW_OUT + 1.5, y)
      ctx.lineTo(CX + HW_OUT + (major ? 7.5 : 4), y)
      ctx.stroke()
      if (major) {
        ctx.font = `700 8px ${FONT}`
        ctx.fillText(String(v), CX + HW_OUT + 10, y + 0.4)
      }
    }
    ctx.restore()

    /* ---- 做功箭头（活塞左侧）与两行文字 ---- */
    if (s.run) {
      const fin = stateAt(T1, step, 1)
      if (step < 2) drawWorkArrow(ctx, CX - 52, 40, -18, 'up', [`W = ${fmtSign(fin.W)} J`, '气体对外做功'])
      else drawWorkArrow(ctx, CX - 52, -18, 40, 'down', [`W = ${fmtSign(fin.W)} J`, '外界对气体做功'])
    }

    /* ---- 装置上方：过程标签 ---- */
    ctx.save()
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'center'
    ctx.fillStyle = STAGES[step].color
    ctx.font = `800 9.2px ${FONT}`
    ctx.fillText(TAG[step], CX, -80)
    ctx.restore()

    /* ---- 左上实时读数卡 ---- */
    drawReadout(ctx, [
      ['t 温度', `${Math.round(st.t)} ℃${running && step !== 0 && step !== 2 ? (step === 1 ? ' ↓' : ' ↑') : ''}`, '#1565C0'],
      ['V 体积', `${running ? Math.round(st.V) : fmtV(Math.round(st.V * 10) / 10)} mL${running && step < 2 ? ' ↑' : running ? ' ↓' : ''}`, '#E65100'],
      ['p 压强', `${fmtP(st.p)} kPa${running ? (step < 2 ? ' ↓' : ' ↑') : ''}`, '#00695C'],
      ['U 内能', `${Math.round(st.U)} J${running && step === 1 ? ' ↓' : running && step === 3 ? ' ↑' : ''}`, CDU],
    ])

    /* ---- 右侧：p–V 图（卡诺循环）+ 能量汇总 ---- */
    drawPvPanel(ctx, step, st, u, done)

    /* ---- 上 / 下提示 chip ---- */
    chip(ctx, 0, -171, 598, 22, TOP_CHIP[step], { fs: 10 })
    chip(ctx, 0, 165, 596, 24, footText(step, s.run, done, st), {
      fill: done ? '#FFF8E1' : 'rgba(255,255,255,0.96)',
      stroke: 'rgba(226,161,0,0.6)',
      color: '#7A4E00',
      fs: 10,
    })

    ctx.restore()
  }

  /** 保温棉/绝热垫块（斜线缝纹） */
  function insulBlock(ctx, xIn, yIn, wIn, hIn, r) {
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(xIn, yIn, wIn, hIn, r)
    const jg = ctx.createLinearGradient(xIn, 0, xIn + wIn, 0)
    jg.addColorStop(0, '#D5E0E7')
    jg.addColorStop(0.5, '#F1F5F8')
    jg.addColorStop(1, '#C4D2DB')
    ctx.fillStyle = jg
    ctx.fill()
    ctx.clip()
    ctx.strokeStyle = 'rgba(96,120,136,0.30)'
    ctx.lineWidth = 0.9
    for (let xx = xIn - hIn - 8; xx < xIn + wIn + hIn; xx += 6.5) {
      ctx.beginPath()
      ctx.moveTo(xx, yIn + hIn)
      ctx.lineTo(xx + hIn, yIn)
      ctx.stroke()
    }
    ctx.restore()
    ctx.beginPath()
    ctx.roundRect(xIn, yIn, wIn, hIn, r)
    ctx.strokeStyle = INK
    ctx.lineWidth = 1.5
    ctx.stroke()
  }

  /** 缸底模块：高温热源（红）/ 绝热垫（斜线）/ 低温热源（蓝） */
  function drawBase(ctx, step, clock, heatIn, heatOut) {
    const { x, y, w, h } = BASE
    ctx.save()
    if (step === 0) {
      if (heatIn) {
        const a = 0.7 + 0.3 * Math.sin(clock * 9)
        const rg = ctx.createRadialGradient(CX, y + 4, 4, CX, y + 4, 78)
        rg.addColorStop(0, `rgba(255,112,40,${0.36 * a})`)
        rg.addColorStop(1, 'rgba(255,112,40,0)')
        ctx.fillStyle = rg
        ctx.fillRect(CX - 84, y - 44, 168, 92)
      }
      ctx.beginPath()
      ctx.roundRect(x, y, w, h, 4)
      const pg = ctx.createLinearGradient(0, y, 0, y + h)
      pg.addColorStop(0, '#FFC69C')
      pg.addColorStop(0.42, '#E4572E')
      pg.addColorStop(1, '#8E3B24')
      ctx.fillStyle = pg
      ctx.fill()
      ctx.strokeStyle = INK
      ctx.lineWidth = 1.4
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(x + 5, y + 2.2)
      ctx.lineTo(x + w - 5, y + 2.2)
      ctx.strokeStyle = 'rgba(255,236,214,0.9)'
      ctx.lineWidth = 1.3
      ctx.stroke()
      ctx.fillStyle = '#fff'
      ctx.font = `800 8.4px ${FONT}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('高温热源 127 ℃', CX, y + h / 2 + 1)
    } else if (step === 2) {
      if (heatOut) {
        const a = 0.6 + 0.3 * Math.sin(clock * 9)
        const rg = ctx.createRadialGradient(CX, y + 4, 4, CX, y + 4, 70)
        rg.addColorStop(0, `rgba(33,150,243,${0.26 * a})`)
        rg.addColorStop(1, 'rgba(33,150,243,0)')
        ctx.fillStyle = rg
        ctx.fillRect(CX - 76, y - 40, 152, 86)
      }
      ctx.beginPath()
      ctx.roundRect(x, y, w, h, 4)
      const pg = ctx.createLinearGradient(0, y, 0, y + h)
      pg.addColorStop(0, '#CFE8FB')
      pg.addColorStop(0.42, '#4A9FE0')
      pg.addColorStop(1, '#1E5FA8')
      ctx.fillStyle = pg
      ctx.fill()
      ctx.strokeStyle = INK
      ctx.lineWidth = 1.4
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(x + 5, y + 2.2)
      ctx.lineTo(x + w - 5, y + 2.2)
      ctx.strokeStyle = 'rgba(232,244,255,0.9)'
      ctx.lineWidth = 1.3
      ctx.stroke()
      ctx.fillStyle = '#fff'
      ctx.font = `800 8.4px ${FONT}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('低温热源 27 ℃', CX, y + h / 2 + 1)
    } else {
      insulBlock(ctx, x, y, w, h, 4)
      ctx.fillStyle = '#37474F'
      ctx.font = `800 8.4px ${FONT}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('绝热垫（Q = 0）', CX, y + h / 2 + 0.6)
    }
    ctx.restore()
  }

  /** 缸内热流箭头：'in' 红色向上（吸热）/ 'out' 蓝色向下（放热） */
  function drawHeatFlow(ctx, mode, clock) {
    ctx.save()
    ctx.lineCap = 'round'
    ctx.lineWidth = 1.8
    for (let i = 0; i < 3; i++) {
      const x = CX - 13 + i * 13
      const a = 0.42 + 0.42 * Math.abs(Math.sin(clock * 7 + i * 1.2))
      const len = 14 + 4 * Math.sin(clock * 5 + i)
      ctx.beginPath()
      if (mode === 'in') {
        const yb = Y0 - 6
        const yt = yb - len
        ctx.moveTo(x, yb)
        ctx.quadraticCurveTo(x + 3 * Math.sin(clock * 6 + i), yb - len * 0.5, x, yt)
        ctx.strokeStyle = `rgba(229,57,53,${a})`
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(x - 3, yt + 3.4)
        ctx.lineTo(x, yt)
        ctx.lineTo(x + 3, yt + 3.4)
        ctx.stroke()
      } else {
        const yEnd = Y0 - 8
        const yStart = yEnd - len
        ctx.moveTo(x, yStart)
        ctx.quadraticCurveTo(x + 3 * Math.sin(clock * 6 + i), yStart + len * 0.5, x, yEnd)
        ctx.strokeStyle = `rgba(21,101,192,${a})`
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(x - 3, yEnd - 3.4)
        ctx.lineTo(x, yEnd)
        ctx.lineTo(x + 3, yEnd - 3.4)
        ctx.stroke()
      }
    }
    ctx.restore()
  }

  /** 做功箭头（活塞旁）：dir 'down' | 'up'，配两行文字 */
  function drawWorkArrow(ctx, x, y0, y1, dir, lines) {
    ctx.save()
    ctx.strokeStyle = '#1565C0'
    ctx.fillStyle = '#1565C0'
    ctx.lineWidth = 2.4
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(x, y0)
    ctx.lineTo(x, y1)
    ctx.stroke()
    const tip = dir === 'down' ? Math.max(y0, y1) : Math.min(y0, y1)
    const sgn = dir === 'down' ? 1 : -1
    ctx.beginPath()
    ctx.moveTo(x - 5, tip - sgn * 7)
    ctx.lineTo(x, tip)
    ctx.lineTo(x + 5, tip - sgn * 7)
    ctx.closePath()
    ctx.fill()
    ctx.font = `800 8.8px ${FONT}`
    ctx.textAlign = 'right'
    ctx.textBaseline = 'middle'
    const mid = (y0 + y1) / 2
    ctx.fillText(lines[0], x - 8, mid - 8)
    ctx.font = `700 8.4px ${FONT}`
    ctx.fillStyle = '#37474F'
    ctx.fillText(lines[1], x - 8, mid + 6)
    ctx.restore()
  }

  /** 左上实时读数卡（4 行） */
  function drawReadout(ctx, rows) {
    const x = -302
    const y = -158
    const w = 122
    const h = 94
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, 8)
    ctx.fillStyle = 'rgba(255,255,255,0.96)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(207,216,220,0.95)'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.textBaseline = 'middle'
    rows.forEach(([k, v, color], i) => {
      const yy = y + 15 + i * 21.5
      ctx.font = `700 9.2px ${FONT}`
      ctx.fillStyle = '#78909C'
      ctx.textAlign = 'left'
      ctx.fillText(k, x + 8, yy)
      ctx.font = `800 9.8px ${FONT}`
      ctx.fillStyle = color || '#37474F'
      ctx.textAlign = 'right'
      ctx.fillText(v, x + w - 7, yy)
    })
    ctx.restore()
  }

  /** 箭头头部（从 x0,y0 指向 x1,y1） */
  function arrowHead(ctx, x0, y0, x1, y1, color, size = 5) {
    const ang = Math.atan2(y1 - y0, x1 - x0)
    ctx.save()
    ctx.translate(x1, y1)
    ctx.rotate(ang)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(-size, -size * 0.55)
    ctx.lineTo(-size, size * 0.55)
    ctx.closePath()
    ctx.fillStyle = color
    ctx.fill()
    ctx.restore()
  }

  /** 右侧 p–V 图面板：完整卡诺循环虚线 + 已走过/当前过程的实线描迹 + 状态点 + 能量汇总 3 行 */
  function drawPvPanel(ctx, step, st, u, done) {
    const { panel, plot, vMax, pMax } = PV
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(panel.x, panel.y, panel.w, panel.h, 8)
    ctx.fillStyle = 'rgba(255,255,255,0.94)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(207,216,220,0.95)'
    ctx.lineWidth = 1
    ctx.stroke()

    ctx.fillStyle = INK
    ctx.font = `800 9.8px ${FONT}`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText('p–V 图（卡诺循环 1→2→3→4→1）', panel.x + 10, panel.y + 16)

    const { x, y, w, h } = plot
    const X = v => x + v * (w / vMax)
    const Y = p => y + h - p * (h / pMax)

    /* 网格 */
    ctx.strokeStyle = 'rgba(176,190,197,0.38)'
    ctx.lineWidth = 0.8
    for (let v = 100; v <= 400; v += 100) {
      ctx.beginPath()
      ctx.moveTo(X(v), y)
      ctx.lineTo(X(v), y + h)
      ctx.stroke()
    }
    for (let p = 100; p <= 400; p += 100) {
      ctx.beginPath()
      ctx.moveTo(x, Y(p))
      ctx.lineTo(x + w, Y(p))
      ctx.stroke()
    }

    /* 坐标轴 + 箭头 */
    ctx.strokeStyle = '#455A64'
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.moveTo(x, y + h + 3)
    ctx.lineTo(x, y - 8)
    ctx.moveTo(x - 3, y + h)
    ctx.lineTo(x + w + 8, y + h)
    ctx.stroke()
    ctx.fillStyle = '#455A64'
    arrowHead(ctx, x, y - 2, x, y - 10, '#455A64', 4.6)
    arrowHead(ctx, x + w + 2, y + h, x + w + 10, y + h, '#455A64', 4.6)

    /* 刻度数字 + 轴名 */
    ctx.font = `600 7.8px ${FONT}`
    ctx.fillStyle = '#78909C'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (let v = 0; v <= 400; v += 100) ctx.fillText(String(v), X(v), y + h + 11)
    ctx.textAlign = 'right'
    for (let p = 100; p <= 400; p += 100) ctx.fillText(String(p), x - 5, Y(p))
    ctx.textAlign = 'center'
    ctx.font = `700 8.4px ${FONT}`
    ctx.fillStyle = '#455A64'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText('V / mL', x + w / 2, y + h + 26)
    ctx.save()
    ctx.translate(x - 30, y + h / 2)
    ctx.rotate(-Math.PI / 2)
    ctx.fillText('p / kPa', 0, 0)
    ctx.restore()

    /* 完整理论循环（浅灰虚线作参照） */
    ctx.setLineDash([3, 3])
    ctx.strokeStyle = 'rgba(144,164,174,0.7)'
    ctx.lineWidth = 1.1
    for (let s2 = 0; s2 < 4; s2++) {
      const pts = pvCurve(T1, s2, 0, 1, 28)
      ctx.beginPath()
      pts.forEach((pt, i) => {
        const px = X(pt.V)
        const py = Y(pt.p)
        if (i === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      })
      ctx.stroke()
    }
    ctx.setLineDash([])

    /* 已走过 + 当前过程：彩色实线描迹 */
    for (let s2 = 0; s2 < 4; s2++) {
      const uTo = s2 < step ? 1 : s2 === step ? u : 0
      if (uTo <= 0.004) continue
      const color = STAGES[s2].color
      const pts = pvCurve(T1, s2, 0, uTo, Math.max(3, Math.ceil(28 * uTo)))
      ctx.beginPath()
      pts.forEach((pt, i) => {
        const px = X(pt.V)
        const py = Y(pt.p)
        if (i === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      })
      ctx.strokeStyle = color
      ctx.lineWidth = 2.4
      ctx.lineJoin = 'round'
      ctx.lineCap = 'round'
      ctx.stroke()
      /* 已走完的分支：在末端加方向箭头 */
      const completed = s2 < step || (s2 === step && done)
      if (completed && pts.length >= 2) {
        const p1 = pts[pts.length - 2]
        const p2 = pts[pts.length - 1]
        arrowHead(ctx, X(p1.V), Y(p1.p), X(p2.V), Y(p2.p), color, 5.2)
      }
    }

    /* 状态点 1~4 + 编号 */
    const OFF = [[-9, 3], [3, -10], [9, 2], [2, 11]]
    CONST.states.forEach((sp, i) => {
      const px = X(sp.V)
      const py = Y(sp.p)
      ctx.beginPath()
      ctx.arc(px, py, 2.8, 0, Math.PI * 2)
      ctx.fillStyle = '#37474F'
      ctx.fill()
      ctx.strokeStyle = '#fff'
      ctx.lineWidth = 1.1
      ctx.stroke()
      ctx.font = `800 8.8px ${FONT}`
      ctx.fillStyle = '#37474F'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(String(i + 1), px + OFF[i][0], py + OFF[i][1])
    })

    /* 当前状态游标 */
    const cx = X(st.V)
    const cy = Y(st.p)
    ctx.beginPath()
    ctx.arc(cx, cy, 5.4, 0, Math.PI * 2)
    ctx.fillStyle = '#fff'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(cx, cy, 3.6, 0, Math.PI * 2)
    ctx.fillStyle = STAGES[step].color
    ctx.fill()
    ctx.strokeStyle = 'rgba(38,50,56,0.65)'
    ctx.lineWidth = 1
    ctx.stroke()

    /* 能量汇总 4 行（到达才点亮） */
    const reach1 = step > 0 || done
    const reach2 = step > 2 || (step === 2 && done)
    const reachAll = step === 3 && done
    const q1 = step === 0 ? Math.round(st.Q) : Math.round(CONST.Q1)
    const q2 = step === 2 ? Math.round(-st.Q) : Math.round(CONST.Q2)
    const GRAY = '#9EADB5'
    const rows = [
      [`吸热 Q₁ = +${q1} J（① 高温热源 T₁）`, reach1 ? CQ : GRAY],
      [`放热 Q₂ = −${q2} J（③ 低温热源 T₂）`, reach2 ? '#1565C0' : GRAY],
      [`净功 W净 = Q₁ − Q₂ = +${Math.round(CONST.Wnet)} J`, reachAll ? '#2E7D32' : GRAY],
      [`η = W净/Q₁ = ${Math.round(CONST.Wnet)}/${Math.round(CONST.Q1)} = ${Math.round(CONST.eta * 100)}% = 1 − T₂/T₁`, reachAll ? '#E65100' : GRAY],
    ]
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.font = `800 8.9px ${FONT}`
    rows.forEach(([text, color], i) => {
      ctx.fillStyle = color
      ctx.fillText(text, panel.x + 11, 82 + i * 14.6)
    })
    ctx.restore()
  }

  /* ---------------- 交互 ---------------- */
  function chooseStep(i) {
    const s = S.current
    s.step = i
    s.t = 0
    s.run = false
    bump()
  }

  function changeTab(next) {
    S.current.tab = next
    setTab(next)
    if (next === 1) chooseStep(0)
    bump()
  }

  function resetAll() {
    if (S.current.tab === 2) {
      setLabKey(k => k + 1)
      bump()
      return
    }
    chooseStep(0)
  }

  const s = S.current
  const step = s.step
  const { st, done, running } = demoState(step, s.t, s.run)

  function primaryFn() {
    const cur = S.current
    const d = DUR[cur.step]
    if (!cur.run || cur.t >= d) {
      cur.t = 0
      cur.run = true
    }
    bump()
  }

  const primaryLabel = !s.run ? PRIMARY[step][0] : done ? '↺ 再演示一次' : PRIMARY[step][1]
  const footNote = FOOT_NOTES[step]

  const live = {
    items: [
      ['Q 吸放热', `${fmtSign(st.Q)} J`, CQ],
      ['W 外界做功', `${fmtSign(st.W)} J`, CW],
      ['ΔU 内能', `${fmtSign(st.dU)} J`, CDU],
    ],
  }

  if (tab === 2) {
    return (
      <SceneShell
        title="卡诺循环与热机效率"
        tab={tab}
        onTabChange={changeTab}
        onReset={resetAll}
        tab1Label="📊 实验演示"
        tab2Label="🔧 自己动手"
        handsOn={THERMAL_HANDS_ON.carnotEngine}
      >
        <NbCarnotLab key={labKey} />
      </SceneShell>
    )
  }

  return (
    <SceneShell
      title="卡诺循环与热机效率"
      tab={tab}
      onTabChange={changeTab}
      onReset={resetAll}
      tab1Label="📊 实验演示"
      tab2Label="🔧 自己动手"
    >
      <div className="mp-diff" style={{ ...styles.workspace, ...(compact && portrait ? styles.workspaceStack : null) }}>
        <div className="mp-demo" style={{ ...styles.demoPane, ...(compact && portrait ? styles.demoPaneStack : null) }}>
          {compact && (
            <div className="sh-step-rail" style={styles.railRow}>
              {STEPS.map((item, i) => (
                <button
                  key={item.short}
                  type="button"
                  style={{ ...styles.railBtn, ...(i === step ? styles.railOn : null) }}
                  onClick={() => chooseStep(i)}
                >
                  {item.short}
                </button>
              ))}
              <button
                type="button"
                style={{ ...styles.railBtn, ...styles.railGo, ...(running ? styles.busy : null) }}
                disabled={running}
                onClick={primaryFn}
              >
                {primaryLabel}
              </button>
            </div>
          )}
          <div style={styles.canvasWrap}>
            <canvas ref={canvasRef} style={styles.canvasAbs} />
          </div>
        </div>

        <aside className="scene-side" style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
          <div style={styles.sideScroll}>
            <div style={styles.panelHead}>
              <div>
                <div style={styles.panelTitle}>🌡 卡诺循环与热机效率</div>
                <div style={styles.panelSub}>两个热源之间的理想循环 · η = 1 − T₂/T₁</div>
              </div>
              <span style={styles.badge}>选择性必修三</span>
            </div>

            <div style={styles.stepRow}>
              {STEPS.map((item, i) => (
                <button key={item.short} type="button" style={i === step ? styles.stepOn : styles.stepBtn} onClick={() => chooseStep(i)}>
                  {item.short}
                </button>
              ))}
            </div>

            <div style={{ ...styles.liveCard, ...(compact ? styles.liveCardCompact : null) }}>
              {live.items.map(([k, v, color]) => (
                <div key={k} style={styles.liveItem}>
                  <span>{k}</span>
                  <b style={{ color }}>{v}</b>
                </div>
              ))}
            </div>

            {!compact && (
              <>
                <Section title="实验目的" color="#1565C0">{LESSON.purpose}</Section>
                <Section title="实验原理" color="#6A1B9A">{LESSON.principle}</Section>
                <Section title="实验器材" color="#0277BD">{LESSON.apparatus}</Section>
              </>
            )}
            <Section title="操作步骤" color="#2E7D32">
              <ol style={styles.ol}>
                {STEP_GUIDE[step].map((line, i) => <li key={i}>{line}</li>)}
              </ol>
            </Section>
            <Section title="注意事项" color="#C62828">
              <ul style={styles.ul}>
                {STEP_NOTES[step].map((line, i) => <li key={i}>{line}</li>)}
              </ul>
            </Section>
            <Section title="实验结论" color="#E65100"><div>{CONCLUSION[step]}</div></Section>
          </div>

          <div style={styles.sideFooter}>
            <button
              type="button"
              style={{ ...styles.primary, ...(running ? styles.busy : null) }}
              disabled={running}
              onClick={primaryFn}
            >
              {primaryLabel}
            </button>
            <div style={styles.footNote}>{footNote}</div>
          </div>
        </aside>
      </div>
    </SceneShell>
  )
}

function Section({ title, color, children }) {
  return (
    <section style={styles.section}>
      <div style={{ ...styles.sectionTitle, color }}>{title}</div>
      <div style={styles.sectionBody}>{children}</div>
    </section>
  )
}

const styles = {
  workspace: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#F7FAFD' },
  workspaceStack: { flexDirection: 'column' },
  demoPane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },
  demoPaneStack: { flex: '0 0 auto', height: '38vh', minHeight: 250 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvasAbs: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 12, background: '#F7FAFD', touchAction: 'none' },
  railRow: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 6, flex: '0 0 auto' },
  side: {
    width: 350,
    flex: '0 0 350px',
    minHeight: 0,
    background: '#fff',
    borderLeft: '1px solid #DDE5ED',
    boxShadow: '-6px 0 18px rgba(38,50,56,0.04)',
    display: 'flex',
    flexDirection: 'column',
  },
  sideCompact: { width: 284, flex: '0 0 284px' },
  sideStack: {
    width: '100%',
    flex: '1 1 auto',
    maxHeight: 'none',
    minHeight: 0,
    borderLeft: 'none',
    borderTop: '1px solid #DDE5ED',
    boxShadow: '0 -6px 18px rgba(38,50,56,0.10)',
  },
  sideScroll: { flex: '1 1 auto', minHeight: 0, overflowY: 'auto', padding: '12px 14px 10px', boxSizing: 'border-box' },
  sideFooter: { flex: '0 0 auto', padding: '8px 14px 12px', borderTop: '1px solid #EEF2F6', background: '#fff' },
  panelHead: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 10 },
  panelTitle: { fontSize: 15, fontWeight: 800, color: '#263238' },
  panelSub: { fontSize: 11, color: '#78909C', marginTop: 3 },
  badge: { fontSize: 10, color: '#1565C0', background: '#E3F2FD', borderRadius: 999, padding: '3px 8px', whiteSpace: 'nowrap' },
  stepRow: { display: 'flex', gap: 5, marginBottom: 10, flexWrap: 'wrap' },
  stepBtn: { flex: '1 1 22%', border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 7, padding: '7px 3px', fontSize: 10.5, cursor: 'pointer', whiteSpace: 'nowrap' },
  stepOn: { flex: '1 1 22%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 7, padding: '7px 3px', fontSize: 10.5, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' },
  section: { borderTop: '1px solid #EEF2F6', padding: '6px 0 5px' },
  sectionTitle: { fontSize: 11, fontWeight: 800, letterSpacing: 0.4, marginBottom: 4 },
  sectionBody: { fontSize: 11.5, lineHeight: 1.65, color: '#455A64' },
  ol: { margin: 0, paddingLeft: 17 },
  ul: { margin: 0, paddingLeft: 16 },
  liveCard: { display: 'grid', gridTemplateColumns: '1fr 1.08fr 1.05fr', gap: 6, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '7px 9px', marginTop: 4 },
  liveCardCompact: { gridTemplateColumns: '1fr 1.08fr 1.05fr' },
  liveItem: { display: 'flex', flexDirection: 'column', gap: 2, fontSize: 10, color: '#78909C', minWidth: 0 },
  railBtn: { border: '1px solid #CFD8DC', background: 'rgba(255,255,255,0.92)', color: '#546E7A', borderRadius: 999, padding: '5px 10px', fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 1px 4px rgba(38,50,56,0.08)' },
  railOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 700 },
  railGo: { border: '1px solid #FB8C00', background: 'rgba(255,243,224,0.95)', color: '#E65100', fontWeight: 700 },
  primary: { width: '100%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8, padding: '10px 8px', fontSize: 13, fontWeight: 700, cursor: 'pointer' },
  busy: { opacity: 0.62, cursor: 'default' },
  footNote: { marginTop: 6, fontSize: 10, color: '#90A4AE', textAlign: 'center' },
}