import { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import { useCompactUI } from '../utils/compactUI'
import { THERMAL_LESSONS, THERMAL_HANDS_ON } from './thermalLessons'
import NbFirstLawLab from './NbFirstLawLab'
import { chip } from './brownianRig'
import { stateAt } from './thermoFirstModel'

/**
 * ThermodynamicsFirstScene — 热力学第一定律（人教版选择性必修三 第三章）
 *
 * Tab1 实验演示（墨线手绘，三步，每步一段动画 + 侧栏读数 + 能量账本条形图）：
 *   ① 绝热压缩：带活塞的气缸包绝热层（Q = 0），快速下压活塞 V 600 → 390 mL，外界对气体做功，
 *      温度 27 → 127 ℃（T 300 → 400 K），ΔU = W = +30 J。
 *   ② 等容传热：活塞插销锁住（V = 600 mL，W = 0），缸底电热板加热 Q = +30 J，
 *      温度同样 27 → 127 ℃，ΔU = Q = +30 J —— 做功与热传递改变内能等效。
 *   ③ 等压膨胀：松开活塞（轻活塞自由滑动，p = 100 kPa 不变），加热吸热 Q = +50 J，
 *      气体膨胀对外做功 20 J（W = −20 J），V 600 → 800 mL，ΔU = Q + W = +30 J。
 *
 * Tab2 自己动手：NbFirstLawLab（四个过程可切换：① 绝热压缩 ② 等容加热 ③ 等压膨胀 ④ 等温压缩）。
 * 读数口径统一在 thermoFirstModel.js（nR = 0.20 J/K，U = 0.30·T J，初态 27 ℃、600 mL、100 kPa、90 J）。
 */

const DESIGN_W = 620
const DESIGN_H = 380

const DUR = [3.2, 3.6, 4.0]
const STEP_PROC = ['adiabatic', 'isochoric', 'isobaric']

const STEPS = [
  { short: '① 绝热压缩', name: '绝热压缩 Q = 0' },
  { short: '② 等容传热', name: '等容传热 W = 0' },
  { short: '③ 等压膨胀', name: '等压膨胀 ΔU = Q + W' },
]

const STEP_GUIDE = {
  0: [
    '带活塞的气缸里封闭一定质量的理想气体：初温 27 ℃（T = 300 K）、体积 600 mL、压强 100 kPa。',
    '气缸外包着绝热层，与外界没有热交换：Q = 0。',
    '快速向下压活塞：体积由 600 mL 压到 390 mL，外界对气体做功 W = +30 J。',
    '温度由 27 ℃ 升到 127 ℃，内能增加 ΔU = +30 J：ΔU = Q + W = 0 + 30 J = +30 J —— 做功使气体内能增加。',
  ],
  1: [
    '仍从初态出发（27 ℃、600 mL），把活塞用插销锁住：体积不变，W = 0。',
    '缸底的电热板通电加热，向气体传热 Q = +30 J（缓慢加热，热量全部进入气体）。',
    '温度由 27 ℃ 升到 127 ℃，内能同样增加 ΔU = +30 J。',
    'ΔU = Q + W = 30 J + 0 = +30 J：与①做功 30 J 的效果相同 —— 做功和热传递改变内能是等效的。',
  ],
  2: [
    '仍从初态出发，松开插销，轻活塞与大气相通、可自由滑动：气体压强始终等于大气压 p = 100 kPa（等压）。',
    '缸底电热板加热：气体吸热 Q = +50 J，同时膨胀把活塞向上顶起，体积 600 → 800 mL，气体对外做功 20 J（W = −20 J）。',
    '温度同样由 27 ℃ 升到 127 ℃：ΔU = 0.30 × (400 − 300) = +30 J。',
    'ΔU = Q + W = (+50 J) + (−20 J) = +30 J：吸收的热量一部分（20 J）用来对外做功，其余 30 J 变成内能。',
  ],
}

const STEP_NOTES = {
  0: [
    '绝热：气缸用绝热层包裹，Q = 0，ΔU = W；如果压得很慢、热量来得及散失，Q ≠ 0，就不能用 ΔU = W。',
    '符号约定：外界对气体做功 W 取正（压缩）；气体对外做功 W 取负（膨胀）；吸热 Q 取正、放热 Q 取负。',
    '一定质量理想气体的内能只与温度有关：温度升高 → 分子平均动能增大 → 内能增大。',
  ],
  1: [
    '等容：活塞锁定，体积 V 不变，气体既不对外做功也不被做功：W = 0，ΔU = Q。',
    '电热板只在加热动画中通电发光，到 127 ℃ 即断电，温度不再上升。',
    '吸热 Q 取正、放热 Q 取负；内能增加 ΔU 取正、减少 ΔU 取负。',
  ],
  2: [
    '等压：轻活塞自由滑动、上方与大气相通，气体压强始终 p = p₀ = 100 kPa。',
    '气体对外做功 W = −pΔV = −100 kPa × 0.20 L = −20 J（负值）；吸热 Q = ΔU − W = +50 J。',
    '单位配套：1 kPa·L = 1 J；也可把体积化成 m³、压强化成 Pa，再算 pΔV。',
  ],
}

const CONCLUSION = {
  0: '绝热过程 Q = 0：ΔU = W = +30 J —— 外界对气体做的功全部转化为气体的内能，温度由 27 ℃ 升到 127 ℃。',
  1: '等容过程 W = 0：ΔU = Q = +30 J —— 气体吸收的热量全部变为内能，同样从 27 ℃ 升到 127 ℃：做功与热传递改变内能的效果相同。',
  2: '等压膨胀：Q = +50 J、W = −20 J → ΔU = Q + W = +30 J。吸收的热量一部分用于对外做功（20 J），其余（30 J）使内能增加。',
}

const LESSON = THERMAL_LESSONS.thermodynamicsFirst
const FONT = '"PingFang SC","Microsoft YaHei",system-ui'
const INK = '#2F2A26'
const CQ = '#D32F2F'
const CW = '#1565C0'
const CDU = '#2E7D32'

const clamp01 = v => Math.max(0, Math.min(1, v))

/** 带符号整数：+30 / −20 / 0（显示用减号 −） */
const fmtSign = v => {
  const r = Math.round(v)
  return r > 0 ? `+${r}` : r < 0 ? `−${Math.abs(r)}` : '0'
}

/* ---------- 器材几何（Tab1 墨线，设计坐标；1 cm = 7 px） ----------
 * S = 40 cm² → 内径 Ø ≈ 7.14 cm → 内宽 50 px（HW_IN 25）；1 mL = 7/40 = 0.175 px
 * 0 mL 刻线 y = 116，800 mL 在 y = −24，900 mL 容量到缸口 y = −42
 */
const CX = -64
const HW_IN = 25
const HW_OUT = 31
const Y0 = 116
const PXML = 0.175
const RIM_Y = -42
const GLASS_BOT = 123
const PIST_H = 8
const HANDLE_Y = -64
const HANDLE_H = 9
const HANDLE_HW = 17
const BENCH_Y = 140
const PLATE = { x: CX - 54, y: 123, w: 108, h: 16 }
const JACKET_PAD = 8
const JACKET_BOT = 123

/* 气体分子（固定散布；位置按解析反射现算，速度 ∝ √(T/300)，不用随机数） */
const MOLS = Array.from({ length: 11 }, (_, i) => {
  const h1 = Math.sin(i * 12.9898 + 1.3) * 43758.5453
  const h2 = Math.sin(i * 78.233 + 4.1) * 12543.123
  const u = h1 - Math.floor(h1)
  const v = h2 - Math.floor(h2)
  const a = i * 2.399963
  return { u, v, vx: Math.cos(a) * (20 + (i % 3) * 6), vy: Math.sin(a) * (26 + (i % 4) * 5) }
})

/* 能量账本面板（设计坐标） */
const PANEL = { x: 38, y: -160, w: 242, h: 290 }
const AX = { x0: 86, x1: 262, yb: 34, scy: 2.2, vMax: 60, vMin: -20 }
const BARS = [
  { key: 'Q', label: 'Q', color: CQ, bx: 116 },
  { key: 'W', label: 'W', color: CW, bx: 174 },
  { key: 'dU', label: 'ΔU', color: CDU, bx: 232 },
]

/** 时间 t → 当前步骤状态（画布与侧栏共用同一份） */
function demoState(step, t, run) {
  const dur = DUR[step]
  const u = clamp01(t / dur)
  const st = stateAt(STEP_PROC[step], 5 * u)
  const done = run && t >= dur
  const running = run && t < dur
  return { st, u, done, running }
}

export default function ThermodynamicsFirstScene() {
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
  /* Tab2 顶部「重置」：换 key 让 NbFirstLawLab 整块重挂载 */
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
      const key = `${s.step}|${Math.round(st.t)}|${Math.round(st.V)}|${Math.round(st.Q)}|${Math.round(st.W)}|${Math.round(st.dU)}|${phase}`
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
    const { st, done, running } = demoState(step, s.t, s.run)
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
    const heating = running && (step === 1 || step === 2)

    /* ---- ① 绝热层（侧面外套 + 底部绝热垫）；②③ 换成电热板（缸体不包绝热层） ---- */
    if (step === 0) {
      insulBlock(ctx, CX - HW_OUT - JACKET_PAD, RIM_Y - 2, (HW_OUT + JACKET_PAD) * 2, JACKET_BOT - (RIM_Y - 2), 7)
      insulBlock(ctx, CX - 46, GLASS_BOT, 92, 14, 4)
    } else {
      drawHeater(ctx, heating, clock)
    }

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

    /* ---- 气体区域：蓝染 + 受热暖色 + 分子 ---- */
    const warm = clamp01((st.T - 300) / 100)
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

    /* ---- 加热时的热流箭头（缸底向上） ---- */
    if (heating) drawHeatArrows(ctx, clock, st.T)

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

    /* ---- ② 等容：活塞锁定插销 ---- */
    if (step === 1) {
      ctx.save()
      const barY = HANDLE_Y - 9
      ctx.strokeStyle = '#5D6B76'
      ctx.fillStyle = '#8C99A3'
      for (const sx of [CX - 34, CX + 34]) {
        ctx.beginPath()
        ctx.roundRect(sx - 2.5, barY + 3, 5, RIM_Y - barY - 1, 2)
        ctx.fill()
        ctx.stroke()
      }
      ctx.beginPath()
      ctx.roundRect(CX - 40, barY - 4, 80, 8, 3.5)
      const bg = ctx.createLinearGradient(0, barY - 4, 0, barY + 4)
      bg.addColorStop(0, '#E6ECF0')
      bg.addColorStop(1, '#7E8B95')
      ctx.fillStyle = bg
      ctx.fill()
      ctx.strokeStyle = 'rgba(40,50,58,0.85)'
      ctx.lineWidth = 1.3
      ctx.stroke()
      /* 两颗销钉 */
      for (const px of [CX - 11, CX + 11]) {
        ctx.beginPath()
        ctx.arc(px, HANDLE_Y + HANDLE_H / 2, 2.6, 0, Math.PI * 2)
        ctx.fillStyle = '#3E4A54'
        ctx.fill()
        ctx.strokeStyle = '#20282E'
        ctx.lineWidth = 0.9
        ctx.stroke()
      }
      ctx.restore()
    }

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

    /* ---- 做功箭头（① 下压 / ③ 上升）与文字 ---- */
    if (s.run && step === 0) drawWorkArrow(ctx, CX - 52, -36, 18, 'down', ['W > 0（+30 J）', '外界对气体做功'])
    if (s.run && step === 2) drawWorkArrow(ctx, CX - 52, 18, -40, 'up', ['W < 0（−20 J）', '气体对外做功'])

    /* ---- 装置旁小标签 ---- */
    ctx.save()
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#455A64'
    ctx.font = `700 8.4px ${FONT}`
    if (step === 0) {
      ctx.textAlign = 'right'
      ctx.fillText('绝热层：Q = 0', PLATE.x - 4, 130)
    } else {
      ctx.textAlign = 'right'
      ctx.fillText(step === 1 ? '电热板：Q = +30 J' : '电热板：Q = +50 J', PLATE.x - 4, 131)
    }
    ctx.textAlign = 'center'
    ctx.fillStyle = step === 1 ? '#455A64' : '#1565C0'
    if (step === 1) ctx.fillText('活塞锁定（V 不变）', 4, -82)
    if (step === 2) ctx.fillText('p = p₀ 不变（等压）', 2, -82)
    ctx.restore()

    /* ---- 左上实时读数卡 ---- */
    drawReadout(ctx, [
      ['t 温度', `${Math.round(st.t)} ℃${running ? ' ↑' : ''}`, '#1565C0'],
      ['V 体积', `${Math.round(st.V)} mL`, '#E65100'],
      ['p 压强', `${Math.round(st.p)} kPa`, '#00695C'],
      ['U 内能', `${Math.round(st.U)} J`, CDU],
    ])

    /* ---- 右侧：能量账本条形图 ---- */
    drawEnergyPanel(ctx, st)

    /* ---- 上 / 下提示 chip ---- */
    chip(ctx, 0, -171, 598, 22, step === 0
      ? '① 绝热压缩：气缸包着绝热层，Q = 0；外界对气体做功 W → 内能增加 ΔU = W'
      : step === 1
        ? '② 等容传热：活塞锁住 V 不变，W = 0；电热板传热 Q → 内能增加 ΔU = Q'
        : '③ 等压膨胀：p = p₀ = 100 kPa 不变；吸热 Q 的同时气体对外做功 W < 0', { fs: 10 })

    let foot
    if (step === 0) {
      foot = !s.run
        ? '初始：t = 27 ℃（T = 300 K），V = 600 mL，U = 90 J → 点「快速下压活塞」'
        : done
          ? 'ΔU = Q + W = 0 + (+30 J) = +30 J：外界做的功全部变成内能，27 ℃ → 127 ℃'
          : `压缩中：V = ${Math.round(st.V)} mL，t = ${Math.round(st.t)} ℃，Q = 0，W = +${Math.round(st.W)} J → ΔU = +${Math.round(st.dU)} J`
    } else if (step === 1) {
      foot = !s.run
        ? '初始：t = 27 ℃（T = 300 K），V = 600 mL 锁定，U = 90 J → 点「电热板加热」'
        : done
          ? 'ΔU = Q + W = (+30 J) + 0 = +30 J：吸热全部变成内能，27 ℃ → 127 ℃（与①等效）'
          : `加热中：Q = +${Math.round(st.Q)} J，W = 0，t = ${Math.round(st.t)} ℃ → ΔU = +${Math.round(st.dU)} J`
    } else {
      foot = !s.run
        ? '初始：t = 27 ℃（T = 300 K），V = 600 mL，p = 100 kPa → 点「加热膨胀」'
        : done
          ? 'ΔU = Q + W = (+50 J) + (−20 J) = +30 J：吸热 50 J，对外做功 20 J，内能增加 30 J'
          : `加热膨胀中：Q = +${Math.round(st.Q)} J，W = −${Math.abs(Math.round(st.W))} J，V = ${Math.round(st.V)} mL → ΔU = +${Math.round(st.dU)} J`
    }
    chip(ctx, 0, 165, 596, 24, foot, {
      fill: done ? '#FFF8E1' : 'rgba(255,255,255,0.96)',
      stroke: 'rgba(226,161,0,0.6)',
      color: '#7A4E00',
      fs: 10,
    })

    ctx.restore()
  }

  /** 保温棉块（斜线缝纹） */
  function insulBlock(ctx, x, y, w, h, r) {
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, r)
    const jg = ctx.createLinearGradient(x, 0, x + w, 0)
    jg.addColorStop(0, '#D5E0E7')
    jg.addColorStop(0.5, '#F1F5F8')
    jg.addColorStop(1, '#C4D2DB')
    ctx.fillStyle = jg
    ctx.fill()
    ctx.clip()
    ctx.strokeStyle = 'rgba(96,120,136,0.30)'
    ctx.lineWidth = 0.9
    for (let xx = x - h - 8; xx < x + w + h; xx += 6.5) {
      ctx.beginPath()
      ctx.moveTo(xx, y + h)
      ctx.lineTo(xx + h, y)
      ctx.stroke()
    }
    ctx.restore()
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, r)
    ctx.strokeStyle = INK
    ctx.lineWidth = 1.5
    ctx.stroke()
  }

  /** 电热板（只在加热动画期间发光发热） */
  function drawHeater(ctx, glow, clock) {
    const { x, y, w, h } = PLATE
    ctx.save()
    if (glow) {
      const a = 0.75 + 0.25 * Math.sin(clock * 14)
      const rg = ctx.createRadialGradient(CX, y + 4, 4, CX, y + 4, 82)
      rg.addColorStop(0, `rgba(255,120,40,${0.42 * a})`)
      rg.addColorStop(1, 'rgba(255,120,40,0)')
      ctx.fillStyle = rg
      ctx.fillRect(CX - 88, y - 48, 176, 96)
    }
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, 4)
    const pg = ctx.createLinearGradient(0, y, 0, y + h)
    if (glow) {
      pg.addColorStop(0, '#FF9550')
      pg.addColorStop(0.4, '#E4572E')
      pg.addColorStop(1, '#8E3B24')
    } else {
      pg.addColorStop(0, '#E8EEF2')
      pg.addColorStop(0.4, '#AEBBC4')
      pg.addColorStop(1, '#6E7B85')
    }
    ctx.fillStyle = pg
    ctx.fill()
    ctx.strokeStyle = INK
    ctx.lineWidth = 1.4
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(x + 5, y + 2.4)
    ctx.lineTo(x + w - 5, y + 2.4)
    ctx.strokeStyle = glow ? 'rgba(255,224,186,0.95)' : 'rgba(255,255,255,0.75)'
    ctx.lineWidth = 1.4
    ctx.stroke()
    /* 指示灯 */
    ctx.beginPath()
    ctx.arc(x + 9, y + h - 5, 2.3, 0, Math.PI * 2)
    ctx.fillStyle = glow ? '#FFEB3B' : '#90A4AE'
    ctx.fill()
    ctx.restore()
  }

  /** 加热时缸内热流箭头（红色，向上） */
  function drawHeatArrows(ctx, clock, T) {
    ctx.save()
    for (let i = 0; i < 3; i++) {
      const x = CX - 13 + i * 13
      const a = 0.4 + 0.4 * Math.abs(Math.sin(clock * 7 + i * 1.3))
      const len = 13 + 4 * Math.sin(clock * 5 + i)
      ctx.beginPath()
      ctx.moveTo(x, Y0 - 5)
      ctx.quadraticCurveTo(x + 3 * Math.sin(clock * 6 + i), Y0 - 5 - len * 0.5, x, Y0 - 5 - len)
      ctx.strokeStyle = `rgba(229,57,53,${a})`
      ctx.lineWidth = 1.8
      ctx.lineCap = 'round'
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(x - 3, Y0 - 5 - len + 3.4)
      ctx.lineTo(x, Y0 - 5 - len)
      ctx.lineTo(x + 3, Y0 - 5 - len + 3.4)
      ctx.stroke()
    }
    void T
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
    const y = -160
    const w = 124
    const h = 100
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
      const yy = y + 16 + i * 22.5
      ctx.font = `700 9.2px ${FONT}`
      ctx.fillStyle = '#78909C'
      ctx.textAlign = 'left'
      ctx.fillText(k, x + 9, yy)
      ctx.font = `800 10px ${FONT}`
      ctx.fillStyle = color || '#37474F'
      ctx.textAlign = 'right'
      ctx.fillText(v, x + w - 8, yy)
    })
    ctx.restore()
  }

  /** 右侧能量账本：Q / W / ΔU 三根带符号的柱 + 一行 ΔU = Q + W 验算 */
  function drawEnergyPanel(ctx, st) {
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(PANEL.x, PANEL.y, PANEL.w, PANEL.h, 8)
    ctx.fillStyle = 'rgba(255,255,255,0.94)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(207,216,220,0.95)'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.fillStyle = INK
    ctx.font = `800 9.8px ${FONT}`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText('能量账本（单位：J）', PANEL.x + 10, PANEL.y + 17)

    const { x0, x1, yb, scy, vMax, vMin } = AX
    const yOf = v => yb - v * scy
    ctx.strokeStyle = 'rgba(176,190,197,0.42)'
    ctx.lineWidth = 0.8
    ctx.font = `600 7.8px ${FONT}`
    ctx.fillStyle = '#78909C'
    ctx.textAlign = 'right'
    ctx.textBaseline = 'middle'
    for (let v = vMax; v >= vMin; v -= 20) {
      const y = yOf(v)
      ctx.beginPath()
      ctx.moveTo(x0, y)
      ctx.lineTo(x1, y)
      ctx.stroke()
      ctx.fillText(String(v).replace('-', '−'), x0 - 5, y + 0.4)
    }
    ctx.strokeStyle = '#455A64'
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.moveTo(x0, yOf(vMax) - 6)
    ctx.lineTo(x0, yOf(vMin) + 6)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(x0 - 4, yb)
    ctx.lineTo(x1 + 6, yb)
    ctx.stroke()

    /* 三根柱：Q / W / ΔU */
    BARS.forEach(b => {
      const v = Math.round(st[b.key])
      const y = yOf(v)
      ctx.beginPath()
      if (v >= 0) ctx.roundRect(b.bx - 15, Math.min(y, yb), 30, Math.abs(yb - y), [3, 3, 0, 0])
      else ctx.roundRect(b.bx - 15, yb, 30, Math.abs(yb - y), [0, 0, 3, 3])
      ctx.fillStyle = v === 0 ? 'rgba(144,164,174,0.0)' : b.color
      ctx.fill()
      if (v === 0) {
        ctx.strokeStyle = 'rgba(144,164,174,0.55)'
        ctx.lineWidth = 1
        ctx.stroke()
      }
      /* 数值标签 */
      ctx.font = `800 9.4px ${FONT}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = v === 0 ? '#90A4AE' : b.color
      const label = `${fmtSign(v)} J`
      if (v > 0) ctx.fillText(label, b.bx, y - 8)
      else if (v < 0) ctx.fillText(label, b.bx, y + 9)
      else ctx.fillText('0', b.bx, yb - 7)
      /* 柱名 */
      ctx.font = `800 10px ${FONT}`
      ctx.fillStyle = b.color
      ctx.fillText(b.label, b.bx, yb + 67)
    })

    /* 验算：ΔU = Q + W */
    const Qd = Math.round(st.Q)
    const Wd = Math.round(st.W)
    const Ud = Math.round(st.dU)
    const ok = Math.abs(Qd + Wd - Ud) <= 1
    const wStr = Wd < 0 ? `(${fmtSign(Wd)})` : fmtSign(Wd)
    ctx.font = `800 8.8px ${FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = ok ? '#2E7D32' : '#78909C'
    ctx.fillText(`ΔU = Q + W：${fmtSign(Ud)} = ${fmtSign(Qd)} + ${wStr}${ok ? ' ✓' : ''}`, PANEL.x + PANEL.w / 2, PANEL.y + PANEL.h - 16)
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

  const primaryLabel = step === 0
    ? (!s.run ? '🔽 快速下压活塞（绝热压缩）' : done ? '↺ 再演示一次' : '压缩中…')
    : step === 1
      ? (!s.run ? '🔥 电热板加热（等容）' : done ? '↺ 再演示一次' : '加热中…')
      : (!s.run ? '🔥 加热膨胀（等压）' : done ? '↺ 再演示一次' : '加热膨胀中…')

  const footNote = step === 0
    ? '绝热：Q = 0，ΔU = W；外界对气体做功 W 取正（+30 J）'
    : step === 1
      ? '等容：V 不变 W = 0，ΔU = Q；吸热 Q 取正（+30 J）'
      : '等压：p = p₀ 不变，气体对外做功 W 取负（−20 J）'

  const live = {
    items: [
      ['Q 热量', `${fmtSign(st.Q)} J`, CQ],
      ['W 做功', `${fmtSign(st.W)} J`, CW],
      ['ΔU 内能', `${fmtSign(st.dU)} J`, CDU],
    ],
  }

  if (tab === 2) {
    return (
      <SceneShell
        title="热力学第一定律"
        tab={tab}
        onTabChange={changeTab}
        onReset={resetAll}
        tab1Label="📊 实验演示"
        tab2Label="🔧 自己动手"
        handsOn={THERMAL_HANDS_ON.thermodynamicsFirst}
      >
        <NbFirstLawLab key={labKey} />
      </SceneShell>
    )
  }

  return (
    <SceneShell
      title="热力学第一定律"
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
                <div style={styles.panelTitle}>🌡 热力学第一定律</div>
                <div style={styles.panelSub}>做功与热传递改变内能 · ΔU = Q + W</div>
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
  stepBtn: { flex: '1 1 30%', border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 7, padding: '7px 4px', fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap' },
  stepOn: { flex: '1 1 30%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 7, padding: '7px 4px', fontSize: 11, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' },
  section: { borderTop: '1px solid #EEF2F6', padding: '6px 0 5px' },
  sectionTitle: { fontSize: 11, fontWeight: 800, letterSpacing: 0.4, marginBottom: 4 },
  sectionBody: { fontSize: 11.5, lineHeight: 1.65, color: '#455A64' },
  ol: { margin: 0, paddingLeft: 17 },
  ul: { margin: 0, paddingLeft: 16 },
  liveCard: { display: 'grid', gridTemplateColumns: '1fr 1fr 1.1fr', gap: 6, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '7px 9px', marginTop: 4 },
  liveCardCompact: { gridTemplateColumns: '1fr 1fr 1.05fr' },
  liveItem: { display: 'flex', flexDirection: 'column', gap: 2, fontSize: 10, color: '#78909C', minWidth: 0 },
  railBtn: { border: '1px solid #CFD8DC', background: 'rgba(255,255,255,0.92)', color: '#546E7A', borderRadius: 999, padding: '5px 10px', fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 1px 4px rgba(38,50,56,0.08)' },
  railOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 700 },
  railGo: { border: '1px solid #FB8C00', background: 'rgba(255,243,224,0.95)', color: '#E65100', fontWeight: 700 },
  primary: { width: '100%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8, padding: '10px 8px', fontSize: 13, fontWeight: 700, cursor: 'pointer' },
  busy: { opacity: 0.62, cursor: 'default' },
  footNote: { marginTop: 6, fontSize: 10, color: '#90A4AE', textAlign: 'center' },
}