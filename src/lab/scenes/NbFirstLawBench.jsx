import { useEffect, useRef, useState } from 'react'
import { useCompactUI } from '../utils/compactUI'
import { chip } from './brownianRig'
import {
  GAS, ROWS, CHART_UT, stateAt, utPoint, adiabaticT,
} from './thermoFirstModel'

/**
 * NbFirstLawBench — 「热力学第一定律」Tab2 自己动手 · 单过程实验台（720×480 设计画布）
 *
 * 器材 1:1（1 cm = 8 px）：玻璃气缸 S = 40 cm²（内径 Ø 7.14 cm → 内宽 57 px），刻度 0~800 mL（1 mL = 0.20 px），
 * 活塞（活塞头 + 连杆 + 手柄）随气体体积上下滑动；右侧数据采集器两块 LCD 显示温度 t（−10~200 ℃）与压强 p（0~250 kPa）；
 * 另有温度探头线与压强导管接到缸底。
 *
 * 四种过程（variant）：
 *   adiabatic  ① 绝热压缩：绝热套包住气缸（Q = 0），向下拖活塞或点「压缩一档」，6 个停靠位 V 600→390 mL
 *   isochoric  ② 等容加热：门形固定架锁住活塞（W = 0），点电热板或「加热一档」，V = 600 mL，t 27→127 ℃
 *   isobaric   ③ 等压膨胀：轻活塞自由滑动（p = 100 kPa 不变），加热一档 → 活塞上升，V 600→800 mL
 *   isothermal ④ 等温压缩：气缸浸在 27 ℃ 恒温槽中缓慢压缩，T = 300 K 不变，ΔU = 0，Q = −W
 *
 * 交互：压缩类可拖活塞（松手吸附到最近刻线，也可点「压缩一档」）；加热类可点电热板或「加热一档」；
 * 主按钮：记录第 n 组 → （≥4 组）连线作图 → 重新做一次。作图：U–T 图（U = 0.30T，过原点直线）。
 * 物理自检：读数与画布同帧（rAF key）；电热板只在加热动画中发光，到温即断电；传感器量程覆盖全部读数。
 */

const DESIGN_W = 720
const DESIGN_H = 480
const FONT = '"PingFang SC","Microsoft YaHei",system-ui'

/* ---------- 器材几何（设计坐标，1 cm = 8 px） ---------- */
const CYL = {
  cx: 140,
  hwIn: 28.5,            // 内半宽 28.5 px → 内宽 57 px ↔ 内径 7.14 cm（S = 40 cm²）
  hwOut: 35.5,
  y0: 158,               // 0 mL 刻线（缸内底）
  pxMl: 0.20,            // 1 mL = 0.20 px（S = 40 cm²、8 px/cm）
  rimY: -22,             // 缸口（容量 900 mL）
  glassBot: 163,
  pistH: 10,
  handleY: -64,
  handleH: 9,
  handleHW: 20,
  rodTop: -56,
}
const BENCH_Y = 180
const TANK = { x0: 54, x1: 226, rimY: -6, innerBot: 164, waterY: 26, wx0: 58, wx1: 222 }
const PLATE = { x: 76, y: 163, w: 128, h: 17 }       // 电热板（等容 / 等压）
const JACKET = { pad: 10, top: CYL.rimY - 2 }        // 绝热套（绝热）
const METER = { x: 252, y: 26, w: 94, h: 126 }       // 数据采集器 LCD

/* 左侧图表面板（U–T 图） */
const PANEL = { x: -348, y: -202, w: 320, h: 356 }
const PLOT = { x: -296, y: -158, w: 216, h: 250 }

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const e = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)

/** 带符号整数：+30 / −20 / 0 */
function fmtSign(v) {
  const r = Math.round(v)
  return r > 0 ? `+${r}` : r < 0 ? `−${Math.abs(r)}` : '0'
}

const COLOR = { t: '#0277BD', V: '#E65100', p: '#00695C', Q: '#D32F2F', W: '#1565C0', dU: '#2E7D32' }

const HEAT_VARIANTS = new Set(['isochoric', 'isobaric'])

const META = {
  adiabatic: {
    tag: '绝热套 · Q = 0',
    sub: '绝热压缩：外界对气体做功，内能增加（Q = 0）',
    line1: '① 绝热压缩：Q = 0，外界对气体做功 W → ΔU = W',
    line2: st => `绝热套包裹 · 向下拖活塞 · t = ${Math.round(st.t)} ℃（T = ${Math.round(st.T)} K）· V = ${Math.round(st.V)} mL`,
    stepWord: '压缩',
    obs: [
      '绝热套包住气缸：Q = 0，ΔU = W —— 外界对气体做的功全部变成气体的内能。',
      '向下压活塞：V 减小、T 升高、p 升高（p = nRT/V）。',
      '本气体 U = 0.30·T J（一定质量理想气体的内能只与温度有关），初态 300 K → U = 90 J。',
      '每一步 ΔT = 20 K：W = ΔU = 0.30×20 = 6 J；6 档共 ΔU = +30 J（27 → 127 ℃）。',
      '温度传感器 −10~200 ℃、压强传感器 0~250 kPa：全程读数 t 27~127 ℃、p 100~205 kPa 都在量程内。',
      '活塞能向下拖，也能拖回上面的刻线重测该位置；松手会吸附到最近的刻线。',
    ],
    concl: '绝热 Q = 0：ΔU = W。每一组数据都满足 ΔU = Q + W；U–T 图线过原点 → 一定质量理想气体的内能 U ∝ T。',
  },
  isochoric: {
    tag: '活塞锁定 · W = 0',
    sub: '等容加热：活塞锁住 V 不变，W = 0，ΔU = Q',
    line1: '② 等容加热：活塞锁定 V 不变，W = 0 → ΔU = Q',
    line2: st => `电热板加热 · 温度传感器 −10~200 ℃ · t = ${Math.round(st.t)} ℃ · p = ${Math.round(st.p)} kPa`,
    stepWord: '加热',
    obs: [
      '活塞被固定架锁住：V = 600 mL 不变，气体不做功也不被做功，W = 0，ΔU = Q。',
      '电热板只在「加热一档」的约 1 s 内通电发光，到温即断电（不再加热，温度就不再升高）。',
      '每档 T 升高 20 K：Q = ΔU = 0.30×20 = 6 J；6 档共 ΔU = +30 J（27 → 127 ℃）。',
      '等容：p/T = 恒量 —— 压强 100 → 133 kPa，随温度成正比升高。',
      '温度传感器 −10~200 ℃、压强传感器 0~250 kPa 覆盖全程读数。',
    ],
    concl: '等容 W = 0：ΔU = Q。每一组数据都满足 ΔU = Q + W；U–T 图线过原点 → 一定质量理想气体的内能 U ∝ T。',
  },
  isobaric: {
    tag: '轻活塞 · p = 100 kPa',
    sub: '等压膨胀：吸热的同时对外做功，ΔU = Q + W',
    line1: '③ 等压膨胀：轻活塞自由滑动，p = p₀ = 100 kPa 不变',
    line2: st => `吸热 Q 同时对外做功 W < 0：ΔU = Q + W · V = ${Math.round(st.V)} mL · t = ${Math.round(st.t)} ℃`,
    stepWord: '加热',
    obs: [
      '轻活塞与大气相通、可自由滑动：气体压强始终 p = p₀ = 100 kPa（等压）。',
      '吸热的同时活塞上升对外做功：W = −pΔV，6 档共 W = −20 J（取负）；Q = +50 J；ΔU = Q + W = +30 J。',
      '每档 V 增加 40 mL（600 → 800 mL）、T 升高 20 K：V/T = 2.0 mL/K 恒量。',
      '电热板只在加热动画中发光，到温即断电；活塞跟着气体膨胀平移上升。',
      '温度传感器 −10~200 ℃、压强传感器 0~250 kPa 覆盖全程读数。',
    ],
    concl: '等压：ΔU = Q + W（吸热一部分用于对外做功）。每一组数据都满足 ΔU = Q + W；U–T 图线过原点 → 一定质量理想气体的内能 U ∝ T。',
  },
  isothermal: {
    tag: '恒温槽 27 ℃ · T = 300 K',
    sub: '等温压缩：T 不变 ΔU = 0，Q = −W（向外放热）',
    line1: '④ 等温压缩：气缸浸在 27 ℃ 恒温槽中缓慢压缩，T = 300 K 不变 → ΔU = 0',
    line2: st => `外界做功 W > 0，同时向恒温槽放热 Q = −W < 0 · V = ${Math.round(st.V)} mL · p = ${Math.round(st.p)} kPa`,
    stepWord: '压缩',
    obs: [
      '气缸浸在 27 ℃ 恒温槽中：缓慢压缩，气体与槽水充分热交换，T = 300 K 不变 → ΔU = 0。',
      '缓慢下压活塞：外界对气体做功 W > 0，同时向恒温槽放热 Q = −W < 0（放出的热等于外界做的功）。',
      'W = nRT·ln(V₀/V)：每档 V 减少 60 mL（600 → 300 mL），W = 6、13、21、31、42 J（越压越费力）。',
      '等温线：pV = nRT = 60 J 恒量 —— 压强由 100 升到 200 kPa。',
      '压强传感器 0~250 kPa、温度传感器 −10~200 ℃ 覆盖全程读数。',
    ],
    concl: '等温 ΔU = 0：Q = −W（放出的热等于外界做的功）。每一组数据都满足 ΔU = Q + W；U–T 图上 6 个点重合在 (300 K, 90 J)。',
  },
}

/* 气体分子（固定散布；位置按解析反射现算，速度 ∝ √(T/300)） */
const MOLS = Array.from({ length: 12 }, (_, i) => {
  const h1 = Math.sin(i * 12.9898 + 2.7) * 43758.5453
  const h2 = Math.sin(i * 78.233 + 5.2) * 12543.123
  const u = h1 - Math.floor(h1)
  const v = h2 - Math.floor(h2)
  const a = i * 2.399963
  return { u, v, vx: Math.cos(a) * (26 + (i % 3) * 8), vy: Math.sin(a) * (30 + (i % 4) * 7) }
})

export default function NbFirstLawBench({ variant = 'adiabatic', active = true }) {
  const isHeat = HEAT_VARIANTS.has(variant)
  const isCompressDrag = variant === 'adiabatic' || variant === 'isothermal'
  const canvasRef = useRef(null)
  const animRef = useRef(null)
  const compact = useCompactUI()
  const [portrait, setPortrait] = useState(() => typeof window !== 'undefined'
    && window.matchMedia('(orientation: portrait)').matches)
  const [, setUi] = useState(0)
  const bump = () => setUi(v => v + 1)
  const lastKey = useRef('')
  const R_ = useRef({ k: 1, W: DESIGN_W, H: DESIGN_H, resize: null })
  const activeRef = useRef(active)
  activeRef.current = active

  const S_ = useRef({
    k: 0,                 // 停靠位（0..5，连续；整数 = 刻线停靠位）
    rows: [],
    phase: 'collect',     // collect | linking | graphed
    linkT: 0,
    anim: null,           // { from, to, t, dur, heating }
    drag: false,
    grabDY: 0,
    clock: 0,
  })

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
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    const R = R_
    const resize = () => {
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      if (!width || !height) return
      const dpr = Math.min(devicePixelRatio || 1, 2)
      canvas.width = width * dpr
      canvas.height = height * dpr
      const k = Math.min(width / DESIGN_W, height / DESIGN_H) || 1
      R.current.k = k
      ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0)
      R.current.W = width / k
      R.current.H = height / k
    }
    resize()
    R.current.resize = resize
    window.addEventListener('resize', resize)

    let last = performance.now()
    const loop = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      /* 被切到后台（display:none）时不跑时间线也不画，省电；切回来时 resize 重新量尺寸 */
      if (!activeRef.current) {
        animRef.current = requestAnimationFrame(loop)
        return
      }
      const s = S_.current
      s.clock = now / 1000
      stepAnim(dt)
      draw(ctx, R.current)
      const key = `${s.k.toFixed(3)}|${s.rows.length}|${s.phase}|${s.anim ? 1 : 0}|${s.phase === 'linking' ? s.linkT.toFixed(2) : ''}`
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
  }, [])

  /* 从后台切回来：立刻按当前尺寸重新量一次 */
  useEffect(() => {
    if (active) R_.current.resize?.()
  }, [active])

  /* ---------------- 时间线 ---------------- */
  function stepAnim(dt) {
    const s = S_.current
    if (s.anim) {
      const a = s.anim
      a.t += dt
      const u = Math.min(1, a.t / a.dur)
      s.k = a.from + (a.to - a.from) * e(u)
      if (u >= 1) { s.k = a.to; s.anim = null }
    }
    if (s.phase === 'linking') {
      s.linkT += dt
      if (s.linkT >= 0.9) { s.linkT = 0.9; s.phase = 'graphed' }
    }
  }

  /* ---------------- 交互辅助 ---------------- */
  function toDesign(ev) {
    const canvas = canvasRef.current
    const rect = canvas.getBoundingClientRect()
    const k = R_.current.k || 1
    return {
      x: (ev.clientX - rect.left) / k - R_.current.W * 0.5,
      y: (ev.clientY - rect.top) / k - R_.current.H * 0.5,
    }
  }

  const kInt = Math.round(S_.current.k)
  const atStop = Math.abs(S_.current.k - kInt) < 0.02
  const nextK = kInt < GAS.stops - 1 ? kInt + 1 : undefined

  const isRecorded = kk => S_.current.rows.some(r => r.k === kk)
  function canRecord() {
    const s = S_.current
    if (s.phase !== 'collect' || s.anim || s.drag) return false
    if (Math.abs(s.k - Math.round(s.k)) > 0.02) return false
    return !isRecorded(Math.round(s.k))
  }

  function stepTo(target, customDur) {
    const s = S_.current
    if (s.phase !== 'collect' || s.anim || target === undefined) return
    if (Math.abs(target - s.k) < 1e-6) return
    s.anim = { from: s.k, to: target, t: 0, dur: customDur || (isHeat ? 1.0 : 0.7), heating: isHeat }
    bump()
  }

  function record() {
    const s = S_.current
    if (!canRecord()) return
    const kk = Math.round(s.k)
    const row = ROWS[variant][kk]
    s.rows.push({ ...row, no: s.rows.length + 1 })
    bump()
  }

  function startLink() {
    const s = S_.current
    if (s.phase !== 'collect' || s.rows.length < 4 || s.anim) return
    s.phase = 'linking'
    s.linkT = 0
    bump()
  }

  function reset() {
    const s = S_.current
    s.k = 0
    s.rows = []
    s.phase = 'collect'
    s.linkT = 0
    s.anim = null
    s.drag = false
    bump()
  }

  /* 主按钮：记录 → 操作下一档 → 连线作图 → 重新做一次 */
  function primary() {
    const s = S_.current
    if (s.phase === 'graphed') { reset(); return }
    if (s.phase === 'linking' || s.anim) return
    if (canRecord()) { record(); return }
    if (s.rows.length >= 4 && atStop && !s.drag) { startLink(); return }
    if (nextK !== undefined && (atStop || !isCompressDrag)) { stepTo(nextK); return }
    if (kInt === GAS.stops - 1 && s.rows.length < 4 && !s.drag) { reset(); return }
    bump()
  }

  /* ---------------- 指针事件 ---------------- */
  function onDown(ev) {
    const s = S_.current
    if (s.phase !== 'collect' || s.anim) return
    const p = toDesign(ev)
    if (isHeat) {
      /* 点电热板 = 加热一档 */
      if (p.x >= PLATE.x - 6 && p.x <= PLATE.x + PLATE.w + 6 && p.y >= PLATE.y - 8 && p.y <= PLATE.y + PLATE.h + 6) {
        if (nextK !== undefined) {
          stepTo(nextK)
          ev.preventDefault()
        }
      }
      return
    }
    /* 压缩类：按住活塞（手柄 / 连杆 / 活塞头）上下拖 */
    const yFace = CYL.y0 - stateAt(variant, s.k).V * CYL.pxMl
    if (p.x >= CYL.cx - 46 && p.x <= CYL.cx + 46 && p.y >= CYL.handleY - 16 && p.y <= yFace + 12) {
      s.drag = true
      s.grabDY = p.y - yFace
      try { canvasRef.current.setPointerCapture(ev.pointerId) } catch { /* 忽略 */ }
      ev.preventDefault()
      bump()
    }
  }

  function onMove(ev) {
    const s = S_.current
    if (!s.drag) return
    const p = toDesign(ev)
    const faceTarget = p.y - s.grabDY
    const V = clamp((CYL.y0 - faceTarget) / CYL.pxMl, ROWS[variant][GAS.stops - 1].V, GAS.V0)
    let kk
    if (variant === 'isothermal') kk = (GAS.V0 - V) / GAS.dV_iso
    else {
      const T = adiabaticT(Math.max(1, V))
      kk = (T - GAS.T0) / GAS.dT
    }
    kk = clamp(kk, 0, GAS.stops - 1)
    if (Math.abs(kk - s.k) > 1e-4) {
      s.k = kk
      bump()
    }
    ev.preventDefault()
  }

  function onUp(ev) {
    const s = S_.current
    if (!s.drag) return
    s.drag = false
    /* 松手吸附到最近的刻线停靠位 */
    s.k = clamp(Math.round(s.k), 0, GAS.stops - 1)
    void ev
    bump()
  }

  /* ================= 画布 ================= */

  /** 保温棉（绝热套） */
  function drawJacket(ctx) {
    const L = CYL.cx - CYL.hwOut - JACKET.pad
    const R = CYL.cx + CYL.hwOut + JACKET.pad
    const T = JACKET.top
    const B = BENCH_Y
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(L, T, R - L, B - T, 9)
    const jg = ctx.createLinearGradient(L, 0, R, 0)
    jg.addColorStop(0, '#D3DEE6')
    jg.addColorStop(0.5, '#F3F7FA')
    jg.addColorStop(1, '#C2D1DB')
    ctx.fillStyle = jg
    ctx.fill()
    ctx.clip()
    ctx.strokeStyle = 'rgba(110,132,148,0.30)'
    ctx.lineWidth = 1.2
    for (let xx = L - B - 10; xx < R + B + 10; xx += 11) {
      ctx.beginPath()
      ctx.moveTo(xx, B)
      ctx.lineTo(xx + (B - T), T)
      ctx.stroke()
    }
    ctx.restore()
    ctx.beginPath()
    ctx.roundRect(L, T, R - L, B - T, 9)
    ctx.strokeStyle = 'rgba(60,76,88,0.82)'
    ctx.lineWidth = 2
    ctx.stroke()
  }

  /** 恒温槽（等温）：背壁玻璃 + 水 + 水面 */
  function drawTankBack(ctx) {
    const L = TANK.x0
    const R = TANK.x1
    const T = TANK.rimY
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(L, T, R - L, BENCH_Y - T, [0, 0, 10, 10])
    const tg = ctx.createLinearGradient(L, 0, R, 0)
    tg.addColorStop(0, 'rgba(214,234,246,0.60)')
    tg.addColorStop(0.3, 'rgba(248,252,255,0.34)')
    tg.addColorStop(0.7, 'rgba(240,248,253,0.30)')
    tg.addColorStop(1, 'rgba(198,224,240,0.58)')
    ctx.fillStyle = tg
    ctx.fill()
    ctx.restore()
    /* 水 */
    const wt = TANK.waterY
    const wb = TANK.innerBot
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(TANK.wx0, wt, TANK.wx1 - TANK.wx0, wb - wt, [2, 2, 8, 8])
    ctx.clip()
    const wg = ctx.createLinearGradient(0, wt, 0, wb)
    wg.addColorStop(0, 'rgba(150,204,232,0.36)')
    wg.addColorStop(1, 'rgba(104,172,214,0.42)')
    ctx.fillStyle = wg
    ctx.fillRect(TANK.wx0, wt, TANK.wx1 - TANK.wx0, wb - wt)
    ctx.restore()
    ctx.beginPath()
    ctx.ellipse((TANK.wx0 + TANK.wx1) / 2, wt, (TANK.wx1 - TANK.wx0) / 2, 7, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(214,238,250,0.72)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'
    ctx.lineWidth = 1.5
    ctx.stroke()
  }

  /** 恒温槽前景：浸液缸体压水色 + 槽壁描边 / 高光 / 槽口 + 标签 */
  function drawTankFront(ctx) {
    const L = TANK.x0
    const R = TANK.x1
    const T = TANK.rimY
    /* 浸液器材压一层水色（只压缸体浸在水面以下的那一段） */
    ctx.save()
    ctx.beginPath()
    ctx.rect(TANK.wx0, TANK.waterY, TANK.wx1 - TANK.wx0, TANK.innerBot - TANK.waterY)
    ctx.clip()
    ctx.beginPath()
    ctx.roundRect(CYL.cx - CYL.hwOut, CYL.rimY, CYL.hwOut * 2, CYL.glassBot - CYL.rimY, [0, 0, 9, 9])
    ctx.fillStyle = 'rgba(126,192,222,0.20)'
    ctx.fill()
    ctx.restore()
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(L, T, R - L, BENCH_Y - T, [0, 0, 10, 10])
    ctx.strokeStyle = 'rgba(84,108,124,0.78)'
    ctx.lineWidth = 2.2
    ctx.stroke()
    ctx.fillStyle = 'rgba(255,255,255,0.66)'
    ctx.fillRect(L + 4, T + 10, 4, BENCH_Y - T - 44)
    ctx.fillStyle = 'rgba(255,255,255,0.34)'
    ctx.fillRect(R - 9, T + 12, 3, BENCH_Y - T - 50)
    ctx.beginPath()
    ctx.ellipse(140, T, (R - L) / 2, 7, 0, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(84,108,124,0.86)'
    ctx.lineWidth = 2.2
    ctx.stroke()
    ctx.restore()
  }

  /** 电热板（只在加热动画中发光发热；电源线接数据采集器） */
  function drawHeater(ctx, glowing, clock) {
    const { x, y, w, h } = PLATE
    ctx.save()
    if (glowing) {
      const a = 0.75 + 0.25 * Math.sin(clock * 14)
      const rg = ctx.createRadialGradient(CYL.cx, y + 4, 4, CYL.cx, y + 4, 96)
      rg.addColorStop(0, `rgba(255,120,40,${0.42 * a})`)
      rg.addColorStop(1, 'rgba(255,120,40,0)')
      ctx.fillStyle = rg
      ctx.fillRect(CYL.cx - 104, y - 52, 208, 104)
    }
    /* 电源线 */
    ctx.beginPath()
    ctx.moveTo(x + w - 4, y + h - 5)
    ctx.quadraticCurveTo(x + w + 28, y + h + 8, METER.x + 14, METER.y + METER.h)
    ctx.strokeStyle = glowing ? '#8A4A32' : '#5D6B76'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, 4.5)
    const pg = ctx.createLinearGradient(0, y, 0, y + h)
    if (glowing) {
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
    ctx.strokeStyle = 'rgba(40,50,58,0.85)'
    ctx.lineWidth = 1.8
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(x + 6, y + 2.6)
    ctx.lineTo(x + w - 6, y + 2.6)
    ctx.strokeStyle = glowing ? 'rgba(255,224,186,0.95)' : 'rgba(255,255,255,0.75)'
    ctx.lineWidth = 1.6
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(x + 11, y + h - 5.5, 2.6, 0, Math.PI * 2)
    ctx.fillStyle = glowing ? '#FFEB3B' : '#90A4AE'
    ctx.fill()
    ctx.restore()
  }

  /** 等容：门形固定架锁住活塞手柄（V 不变，W = 0） */
  function drawLock(ctx) {
    const barTop = CYL.handleY - 8
    const barH = 8
    ctx.save()
    for (const px of [CYL.cx - 43, CYL.cx + 43]) {
      const pg = ctx.createLinearGradient(px - 2.6, 0, px + 2.6, 0)
      pg.addColorStop(0, '#8A97A1')
      pg.addColorStop(0.45, '#EDF2F5')
      pg.addColorStop(1, '#76848E')
      ctx.fillStyle = pg
      ctx.fillRect(px - 2.6, barTop + 2, 5.2, BENCH_Y - barTop - 4)
      ctx.strokeStyle = 'rgba(40,50,58,0.8)'
      ctx.lineWidth = 1.1
      ctx.strokeRect(px - 2.6, barTop + 2, 5.2, BENCH_Y - barTop - 4)
    }
    ctx.beginPath()
    ctx.roundRect(CYL.cx - 50, barTop, 100, barH, 3.6)
    const bg = ctx.createLinearGradient(0, barTop, 0, barTop + barH)
    bg.addColorStop(0, '#E9EEF1')
    bg.addColorStop(0.5, '#A9B5BE')
    bg.addColorStop(1, '#74828C')
    ctx.fillStyle = bg
    ctx.fill()
    ctx.strokeStyle = 'rgba(40,50,58,0.85)'
    ctx.lineWidth = 1.4
    ctx.stroke()
    for (const px of [CYL.cx - 43, CYL.cx + 43]) {
      ctx.beginPath()
      ctx.arc(px, barTop + barH / 2, 4.2, 0, Math.PI * 2)
      ctx.fillStyle = '#3E4750'
      ctx.fill()
      ctx.strokeStyle = '#1F262C'
      ctx.lineWidth = 1
      ctx.stroke()
    }
    for (const px of [CYL.cx - 12, CYL.cx + 12]) {
      ctx.beginPath()
      ctx.arc(px, CYL.handleY + CYL.handleH / 2, 3, 0, Math.PI * 2)
      ctx.fillStyle = '#2F3A43'
      ctx.fill()
    }
    ctx.restore()
  }

  /** 数据采集器（温度 t / 压强 p 两块 LCD） */
  function drawLcd(ctx, x, y, w, h, label, value) {
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, 4)
    ctx.fillStyle = '#CFE3E8'
    ctx.fill()
    ctx.strokeStyle = 'rgba(96,120,136,0.7)'
    ctx.lineWidth = 1.1
    ctx.stroke()
    ctx.fillStyle = '#4E6B75'
    ctx.font = `700 7.6px ${FONT}`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText(label, x + 5, y + 9)
    ctx.fillStyle = '#0D2F5E'
    ctx.font = `800 13.5px ${FONT}`
    ctx.textAlign = 'right'
    ctx.fillText(value, x + w - 4, y + 27)
    ctx.restore()
  }

  function drawMeter(ctx, st) {
    const { x, y, w, h } = METER
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, 8)
    const g = ctx.createLinearGradient(0, y, 0, y + h)
    g.addColorStop(0, '#FBFDFE')
    g.addColorStop(1, '#E3EBF0')
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = 'rgba(72,90,104,0.85)'
    ctx.lineWidth = 1.8
    ctx.stroke()
    ctx.fillStyle = '#37474F'
    ctx.font = `800 8.6px ${FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('数据采集器', x + w / 2, y + 13)
    drawLcd(ctx, x + 9, y + 24, w - 18, 40, '温度 t', `${Math.round(st.t)} ℃`)
    drawLcd(ctx, x + 9, y + 72, w - 18, 40, '压强 p', `${Math.round(st.p)} kPa`)
    ctx.restore()
  }

  /** 竖直箭头（长直线 + 三角头） */
  function drawVArrow(ctx, x, yFrom, yTo, color, lw = 2.6) {
    ctx.save()
    ctx.strokeStyle = color
    ctx.fillStyle = color
    ctx.lineWidth = lw
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(x, yFrom)
    ctx.lineTo(x, yTo)
    ctx.stroke()
    const sgn = yTo > yFrom ? 1 : -1
    ctx.beginPath()
    ctx.moveTo(x - 5.5, yTo - sgn * 8)
    ctx.lineTo(x, yTo)
    ctx.lineTo(x + 5.5, yTo - sgn * 8)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }

  /** 缸内热流箭头（加热时红色向上） */
  function drawHeatArrows(ctx, clock) {
    ctx.save()
    ctx.lineCap = 'round'
    for (let i = 0; i < 3; i++) {
      const x = CYL.cx - 14 + i * 14
      const a = 0.42 + 0.4 * Math.abs(Math.sin(clock * 7 + i * 1.3))
      const len = 15 + 4 * Math.sin(clock * 5 + i)
      ctx.beginPath()
      ctx.moveTo(x, CYL.y0 - 5)
      ctx.quadraticCurveTo(x + 3 * Math.sin(clock * 6 + i), CYL.y0 - 5 - len * 0.5, x, CYL.y0 - 5 - len)
      ctx.strokeStyle = `rgba(229,57,53,${a})`
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(x - 3.4, CYL.y0 - 5 - len + 3.8)
      ctx.lineTo(x, CYL.y0 - 5 - len)
      ctx.lineTo(x + 3.4, CYL.y0 - 5 - len + 3.8)
      ctx.stroke()
    }
    ctx.restore()
  }

  /** 器材主体（设计坐标） */
  function drawApparatus(ctx, s, st, clock, heating) {
    const { cx, hwIn, hwOut, y0, pxMl, rimY, glassBot, pistH, handleY, handleH, handleHW, rodTop } = CYL
    const yFace = y0 - st.V * pxMl
    const xL = cx - hwOut
    const xR = cx + hwOut
    const warm = clamp((st.T - 300) / 100, 0, 1)

    /* 1) 接触阴影 */
    ctx.save()
    ctx.beginPath()
    ctx.ellipse(cx, BENCH_Y + 2, 74, 6, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(36,58,78,0.13)'
    ctx.fill()
    ctx.restore()

    /* 2) 背景附件 */
    if (variant === 'isothermal') drawTankBack(ctx)
    else if (variant === 'adiabatic') drawJacket(ctx)
    else drawHeater(ctx, heating, clock)

    /* 3) 玻璃气缸（背壁） */
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(xL, rimY, hwOut * 2, glassBot - rimY, [0, 0, 9, 9])
    const gl = ctx.createLinearGradient(xL, 0, xR, 0)
    gl.addColorStop(0, 'rgba(214,234,246,0.66)')
    gl.addColorStop(0.3, 'rgba(248,252,255,0.40)')
    gl.addColorStop(0.72, 'rgba(240,248,253,0.36)')
    gl.addColorStop(1, 'rgba(202,226,242,0.60)')
    ctx.fillStyle = gl
    ctx.fill()
    ctx.restore()

    /* 4) 气体区域：蓝染 + 受热暖色 + 分子 + 热流箭头 */
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(cx - hwIn, Math.min(yFace, y0 - 2), hwIn * 2, Math.max(3, y0 - yFace + 2), [1.5, 1.5, 5, 5])
    ctx.clip()
    const gg = ctx.createLinearGradient(cx - hwIn, 0, cx + hwIn, 0)
    gg.addColorStop(0, 'rgba(96,158,220,0.42)')
    gg.addColorStop(0.45, 'rgba(162,208,242,0.25)')
    gg.addColorStop(1, 'rgba(84,144,206,0.44)')
    ctx.fillStyle = gg
    ctx.fillRect(cx - hwIn, yFace - 2, hwIn * 2, y0 - yFace + 4)
    if (warm > 0.01) {
      ctx.fillStyle = `rgba(255,142,58,${0.04 + 0.30 * warm})`
      ctx.fillRect(cx - hwIn, yFace - 2, hwIn * 2, y0 - yFace + 4)
    }
    const f = Math.sqrt(st.T / 300)
    const spanX = hwIn * 2 - 14
    const spanY = Math.max(8, y0 - yFace - 12)
    for (let i = 0; i < MOLS.length; i++) {
      const m = MOLS[i]
      const px = m.u * spanX + m.vx * f * clock
      const py = m.v * spanY + m.vy * f * clock
      const fx = ((px % (2 * spanX)) + 2 * spanX) % (2 * spanX)
      const fy = ((py % (2 * spanY)) + 2 * spanY) % (2 * spanY)
      const X = cx - spanX / 2 + (fx > spanX ? 2 * spanX - fx : fx)
      const Y = yFace + 6 + (fy > spanY ? 2 * spanY - fy : fy)
      ctx.beginPath()
      ctx.arc(X, Y, 2.1, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(25,90,150,0.85)'
      ctx.fill()
    }
    if (heating) drawHeatArrows(ctx, clock)
    ctx.restore()

    /* 5) 连杆 + 手柄 + 活塞头 */
    const headTop = yFace - pistH
    const rodG = ctx.createLinearGradient(cx - 4, 0, cx + 4, 0)
    rodG.addColorStop(0, '#93A0AA')
    rodG.addColorStop(0.45, '#F4F7F9')
    rodG.addColorStop(1, '#79868F')
    ctx.save()
    ctx.fillStyle = rodG
    ctx.fillRect(cx - 4, rodTop, 8, Math.max(1, headTop - rodTop))
    ctx.strokeStyle = 'rgba(52,64,74,0.75)'
    ctx.lineWidth = 1.2
    ctx.strokeRect(cx - 4, rodTop, 8, Math.max(1, headTop - rodTop))
    ctx.beginPath()
    ctx.roundRect(cx - handleHW, handleY, handleHW * 2, handleH, 4.6)
    const hg = ctx.createLinearGradient(0, handleY, 0, handleY + handleH)
    hg.addColorStop(0, '#F8FBFD')
    hg.addColorStop(0.5, '#BCC8D0')
    hg.addColorStop(1, '#7F8C96')
    ctx.fillStyle = hg
    ctx.fill()
    ctx.strokeStyle = 'rgba(46,58,68,0.9)'
    ctx.lineWidth = 1.7
    ctx.stroke()
    ctx.beginPath()
    ctx.roundRect(cx - hwIn + 0.6, headTop, hwIn * 2 - 1.2, pistH, 3)
    const ph = ctx.createLinearGradient(0, headTop, 0, yFace)
    ph.addColorStop(0, '#F8FBFC')
    ph.addColorStop(0.45, '#C8D2D9')
    ph.addColorStop(1, '#8B969F')
    ctx.fillStyle = ph
    ctx.fill()
    ctx.strokeStyle = 'rgba(46,58,68,0.9)'
    ctx.lineWidth = 1.7
    ctx.stroke()
    ctx.strokeStyle = 'rgba(44,56,66,0.5)'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(cx - hwIn + 4, headTop + pistH * 0.34)
    ctx.lineTo(cx + hwIn - 4, headTop + pistH * 0.34)
    ctx.moveTo(cx - hwIn + 4, headTop + pistH * 0.68)
    ctx.lineTo(cx + hwIn - 4, headTop + pistH * 0.68)
    ctx.stroke()
    ctx.restore()

    /* 6) 玻璃前壁：描边 + 高光 + 缸口 */
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(xL, rimY, hwOut * 2, glassBot - rimY, [0, 0, 9, 9])
    ctx.strokeStyle = 'rgba(72,96,112,0.88)'
    ctx.lineWidth = 2.4
    ctx.stroke()
    ctx.fillStyle = 'rgba(255,255,255,0.72)'
    ctx.fillRect(xL + 3.4, rimY + 10, 3.6, glassBot - rimY - 30)
    ctx.fillStyle = 'rgba(255,255,255,0.32)'
    ctx.fillRect(xR - 7.6, rimY + 12, 2.8, glassBot - rimY - 34)
    ctx.beginPath()
    ctx.ellipse(cx, rimY, hwOut, 6, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(222,240,250,0.42)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(72,96,112,0.9)'
    ctx.lineWidth = 2.2
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(cx, rimY, hwIn, 4, 0, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(140,168,186,0.7)'
    ctx.lineWidth = 1.2
    ctx.stroke()
    ctx.restore()

    /* 7) 体积刻度（右侧壁外：0~800 mL，每 50 mL 短线 / 每 200 mL 主刻 + 数字） */
    ctx.save()
    ctx.strokeStyle = '#2F4654'
    ctx.fillStyle = '#2F4654'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    for (let v = 0; v <= 800; v += 50) {
      const y = y0 - v * pxMl
      const major = v % 200 === 0
      ctx.beginPath()
      ctx.lineWidth = major ? 1.6 : 1.1
      ctx.moveTo(xR + 1.6, y)
      ctx.lineTo(xR + (major ? 8 : 5), y)
      ctx.stroke()
      if (major) {
        ctx.font = `800 8.6px ${FONT}`
        ctx.fillText(String(v), xR + 11, y + 0.4)
      }
    }
    ctx.restore()

    /* 8) 等温：恒温槽前景 / 等容：锁定架 */
    if (variant === 'isothermal') drawTankFront(ctx)
    if (variant === 'isochoric') drawLock(ctx)

    /* 9) 探头线 / 导管 → 数据采集器 */
    ctx.save()
    ctx.strokeStyle = '#5D6B76'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(xR, glassBot - 10)
    ctx.quadraticCurveTo(xR + 40, glassBot + 4, METER.x, METER.y + 90)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(21,101,192,0.55)'
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.moveTo(xR, glassBot - 20)
    ctx.quadraticCurveTo(xR + 44, glassBot - 24, METER.x, METER.y + 42)
    ctx.stroke()
    ctx.restore()
    drawMeter(ctx, st)

    /* 10) 过程箭头与标注 */
    ctx.save()
    ctx.textBaseline = 'middle'
    if (variant === 'adiabatic') {
      drawVArrow(ctx, 24, -12, 54, COLOR.W)
      ctx.textAlign = 'center'
      ctx.font = `800 9.8px ${FONT}`
      ctx.fillStyle = COLOR.W
      ctx.fillText('W > 0', 24, -34)
      ctx.font = `700 8.6px ${FONT}`
      ctx.fillStyle = '#37474F'
      ctx.fillText('外界对气体做功', 24, -20)
    } else if (variant === 'isochoric') {
      ctx.textAlign = 'center'
      ctx.font = `800 9.4px ${FONT}`
      ctx.fillStyle = COLOR.Q
      ctx.fillText('Q > 0 吸热', 20, 100)
      ctx.font = `700 8.4px ${FONT}`
      ctx.fillStyle = '#607D8B'
      ctx.fillText('W = 0', 20, 114)
    } else if (variant === 'isobaric') {
      ctx.textAlign = 'center'
      ctx.font = `800 9.4px ${FONT}`
      ctx.fillStyle = COLOR.Q
      ctx.fillText('Q > 0 吸热', 20, 96)
      drawVArrow(ctx, 218, 54, 4, COLOR.W)
      ctx.save()
      ctx.translate(234, 30)
      ctx.rotate(-Math.PI / 2)
      ctx.textAlign = 'center'
      ctx.font = `800 8.8px ${FONT}`
      ctx.fillStyle = COLOR.W
      ctx.fillText('气体对外做功 W < 0', 0, 0)
      ctx.restore()
    } else {
      /* 等温：向恒温槽放热（蓝箭头向左出槽） */
      ctx.strokeStyle = COLOR.W
      ctx.fillStyle = COLOR.W
      ctx.lineWidth = 2.4
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(50, 92)
      ctx.lineTo(18, 92)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(26, 86.5)
      ctx.lineTo(18, 92)
      ctx.lineTo(26, 97.5)
      ctx.closePath()
      ctx.fill()
      ctx.textAlign = 'center'
      ctx.font = `800 9px ${FONT}`
      ctx.fillText('Q < 0 放热', 26, 76)
      drawVArrow(ctx, 26, -12, 54, COLOR.W)
      ctx.font = `800 9.4px ${FONT}`
      ctx.fillText('W > 0', 26, -30)
      ctx.font = `700 8.2px ${FONT}`
      ctx.fillStyle = '#37474F'
      ctx.fillText('外界做功', 26, -18)
    }
    /* 右上过程标签 */
    ctx.textAlign = 'left'
    ctx.font = `800 10.6px ${FONT}`
    ctx.fillStyle = '#1565C0'
    ctx.fillText(META[variant].tag, 194, -44)
    ctx.restore()
  }

  /* ---------------- U–T 图表（连线作图） ---------------- */
  function drawChart(ctx, s) {
    const cfg = CHART_UT
    const rows = s.rows
    const { x, y, w, h } = PLOT
    const toX = v => x + (v / cfg.xMax) * w
    const toY = v => y + h - (v / cfg.yMax) * h

    ctx.save()
    ctx.beginPath()
    ctx.roundRect(PANEL.x, PANEL.y, PANEL.w, PANEL.h, 8)
    ctx.fillStyle = 'rgba(255,255,255,0.94)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(207,216,220,0.95)'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.fillStyle = '#37474F'
    ctx.font = `800 10.4px ${FONT}`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText(cfg.title, PANEL.x + 10, PANEL.y + 17)

    /* 网格 */
    ctx.strokeStyle = 'rgba(176,190,197,0.38)'
    ctx.lineWidth = 0.8
    for (const tx of cfg.xTicks) {
      if (tx <= 0) continue
      ctx.beginPath()
      ctx.moveTo(toX(tx), y)
      ctx.lineTo(toX(tx), y + h)
      ctx.stroke()
    }
    for (const ty of cfg.yTicks) {
      if (ty <= 0) continue
      ctx.beginPath()
      ctx.moveTo(x, toY(ty))
      ctx.lineTo(x + w, toY(ty))
      ctx.stroke()
    }
    /* 坐标轴 */
    ctx.strokeStyle = '#455A64'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(x, y - 4)
    ctx.lineTo(x, y + h)
    ctx.lineTo(x + w + 6, y + h)
    ctx.stroke()
    ctx.fillStyle = '#37474F'
    ctx.font = `700 10px ${FONT}`
    ctx.textAlign = 'center'
    ctx.fillText(cfg.xLabel, x + w / 2, y + h + 26)
    ctx.save()
    ctx.translate(x - 36, y + h / 2)
    ctx.rotate(-Math.PI / 2)
    ctx.fillText(cfg.yLabel, 0, 0)
    ctx.restore()
    ctx.font = `600 9px ${FONT}`
    ctx.fillStyle = '#546E7A'
    ctx.textAlign = 'center'
    for (const tx of cfg.xTicks) {
      if (tx === 0) continue
      ctx.fillText(String(tx), toX(tx), y + h + 13)
    }
    ctx.textAlign = 'right'
    for (const ty of cfg.yTicks) ctx.fillText(String(ty), x - 5, toY(ty) + 3.2)
    ctx.font = `italic 700 9.5px ${FONT}`
    ctx.fillStyle = '#546E7A'
    ctx.textAlign = 'right'
    ctx.fillText('O', x - 6, y + h + 13)

    /* 已记录数据点 */
    const pts = rows.map(utPoint)
    if (variant === 'isothermal') {
      if (pts.length > 0) {
        const px = toX(pts[0].x)
        const py = toY(pts[0].y)
        ctx.beginPath()
        ctx.moveTo(px, py - 5)
        ctx.lineTo(px + 5, py)
        ctx.lineTo(px, py + 5)
        ctx.lineTo(px - 5, py)
        ctx.closePath()
        ctx.fillStyle = '#E65100'
        ctx.fill()
        ctx.strokeStyle = '#fff'
        ctx.lineWidth = 1
        ctx.stroke()
        ctx.fillStyle = '#BF360C'
        ctx.font = `700 9px ${FONT}`
        ctx.textAlign = 'left'
        ctx.fillText(`${pts.length} 组重合（T 不变）`, px + 10, py - 8)
      }
    } else {
      /* 先画全部圆点，再统一写序号（写在点的右下方，避免被下一个点盖住） */
      pts.forEach(pt => {
        const px = toX(pt.x)
        const py = toY(pt.y)
        ctx.beginPath()
        ctx.arc(px, py, 3.2, 0, Math.PI * 2)
        ctx.fillStyle = '#E65100'
        ctx.fill()
        ctx.strokeStyle = '#fff'
        ctx.lineWidth = 1
        ctx.stroke()
      })
      ctx.fillStyle = '#BF360C'
      ctx.font = `700 8.6px ${FONT}`
      ctx.textAlign = 'left'
      pts.forEach((pt, i) => {
        ctx.fillText(String(i + 1), toX(pt.x) + 4.8, toY(pt.y) + 11.4)
      })
    }

    /* 连线作图：过原点的直线（虚线延长到原点 + 数据段实线） */
    if (s.phase === 'linking' || s.phase === 'graphed') {
      const prog = s.phase === 'graphed' ? 1 : e(clamp(s.linkT / 0.9, 0, 1))
      const tFirst = rows.length ? rows[0].T : cfg.xTicks[2]
      const tLast = rows.length ? rows[rows.length - 1].T : cfg.xTicks[3]
      const tCur = tFirst + (tLast - tFirst) * prog
      const tDashEnd = Math.min(tCur, tFirst)
      ctx.beginPath()
      ctx.moveTo(toX(0), toY(0))
      ctx.lineTo(toX(tDashEnd), toY(cfg.curve(tDashEnd)))
      ctx.setLineDash([5, 4])
      ctx.strokeStyle = 'rgba(33,150,243,0.78)'
      ctx.lineWidth = 1.9
      ctx.stroke()
      ctx.setLineDash([])
      if (tCur > tFirst + 1e-6) {
        ctx.beginPath()
        const N = 24
        for (let i = 0; i <= N; i++) {
          const T = tFirst + (tCur - tFirst) * (i / N)
          const X = toX(T)
          const Y = toY(cfg.curve(T))
          if (i === 0) ctx.moveTo(X, Y)
          else ctx.lineTo(X, Y)
        }
        ctx.strokeStyle = '#1565C0'
        ctx.lineWidth = 2.3
        ctx.stroke()
      }
      if (s.phase === 'graphed') {
        ctx.fillStyle = '#2E7D32'
        ctx.font = `800 9.6px ${FONT}`
        ctx.textAlign = 'center'
        ctx.fillText(variant === 'isothermal'
          ? '等温：6 个点重合 → ΔU = 0'
          : cfg.note, PANEL.x + PANEL.w / 2 + 40, PANEL.y + PANEL.h - 14)
      }
    }
    ctx.restore()
  }

  /* ---------------- 整帧 ---------------- */
  function tipOf(s) {
    const st = stateAt(variant, s.k)
    const meta = META[variant]
    const tNext = nextK !== undefined ? Math.round(stateAt(variant, nextK).t) : undefined
    const vNext = nextK !== undefined ? ROWS[variant][nextK].V : undefined
    if (s.phase === 'linking') return '正在连线作图…'
    if (s.phase === 'graphed') return meta.concl
    if (s.anim) {
      if (s.anim.heating) return `正在加热：t ${Math.round(st.t)} → ${tNext} ℃（电热板通电，到温即断电）`
      return `正在压缩：V ${Math.round(st.V)} → ${vNext} mL（外界对气体做功）`
    }
    if (s.drag) return `拖活塞中：V = ${Math.round(st.V)} mL（松手吸附到最近的刻线）`
    if (canRecord()) {
      return `停靠位：t = ${Math.round(st.t)} ℃、V = ${Math.round(st.V)} mL → 点「📌 记录第 ${s.rows.length + 1} 组数据」`
    }
    if (atStop) {
      if (isRecorded(kInt)) {
        if (nextK === undefined) {
          if (s.rows.length >= 4) return `${s.rows.length} 组都记完了 → 点「📈 连线作图，得出结论」`
          return '已到终态但数据不足 4 组：点「重新开始」再做一次，每到一站先记录再操作'
        }
        if (isHeat) return `这组已记录 → 点「🔥 加热一档」（→ ${tNext} ℃），稳定后再记录`
        return `这组已记录 → 点「⬇ 压缩一档」（→ ${vNext} mL），或继续向下拖活塞`
      }
    }
    return meta.line1
  }

  function draw(ctx, RR) {
    const W = RR.W
    const H = RR.H
    const s = S_.current
    const st = stateAt(variant, s.k)
    const clock = s.clock
    const heating = !!(s.anim && s.anim.heating)
    const meta = META[variant]

    ctx.fillStyle = '#F6FAFC'
    ctx.fillRect(0, 0, W, H)
    ctx.save()
    ctx.translate(W * 0.5, H * 0.5)

    /* 墙面 + 实验台面 */
    const lx = -Math.max(370, W * 0.5 + 36)
    const rx = Math.max(370, W * 0.5 + 36)
    const top = -Math.max(250, H * 0.5 + 30)
    const bot = Math.max(250, H * 0.5 + 30)
    const wall = ctx.createLinearGradient(0, top, 0, BENCH_Y)
    wall.addColorStop(0, '#F8FBFD')
    wall.addColorStop(1, '#E9F2F6')
    ctx.fillStyle = wall
    ctx.fillRect(lx, top, rx - lx, BENCH_Y - top)
    const tbl = ctx.createLinearGradient(0, BENCH_Y, 0, bot)
    tbl.addColorStop(0, '#D3E7EF')
    tbl.addColorStop(1, '#C0DCE8')
    ctx.fillStyle = tbl
    ctx.fillRect(lx, BENCH_Y, rx - lx, bot - BENCH_Y)
    ctx.beginPath()
    ctx.moveTo(lx, BENCH_Y)
    ctx.lineTo(rx, BENCH_Y)
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'
    ctx.lineWidth = 2
    ctx.stroke()

    drawApparatus(ctx, s, st, clock, heating)
    drawChart(ctx, s)

    /* 左上两行说明 */
    ctx.save()
    ctx.fillStyle = '#1565C0'
    ctx.font = `700 10px ${FONT}`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText(meta.line1, -344, -224)
    ctx.fillStyle = '#607D8B'
    ctx.font = `600 9.2px ${FONT}`
    ctx.fillText(meta.line2(st), -344, -211)
    ctx.restore()

    chip(ctx, 0, 220, 692, 24, tipOf(s), { fs: 10 })

    ctx.restore()
  }

  /* ---------------- render ---------------- */
  const s = S_.current
  const st = stateAt(variant, s.k)
  const meta = META[variant]
  const heating = !!(s.anim && s.anim.heating)
  const tNext = nextK !== undefined ? Math.round(stateAt(variant, nextK).t) : undefined
  const vNext = nextK !== undefined ? ROWS[variant][nextK].V : undefined
  const recOk = canRecord()
  const linkable = s.phase === 'collect' && s.rows.length >= 4 && !s.anim && atStop && !s.drag

  const cards = [
    { label: '温度 t', value: `${Math.round(st.t)} ℃`, color: COLOR.t },
    { label: '体积 V', value: `${Math.round(st.V)} mL`, color: COLOR.V },
    { label: '压强 p', value: `${Math.round(st.p)} kPa`, color: COLOR.p },
    { label: 'Q 热量', value: `${fmtSign(st.Q)} J`, color: COLOR.Q },
    { label: 'W 做功', value: `${fmtSign(st.W)} J`, color: COLOR.W },
    { label: 'ΔU 内能', value: `${fmtSign(st.dU)} J`, color: COLOR.dU },
  ]

  let primaryLabel
  if (s.phase === 'linking') primaryLabel = '连线作图中…'
  else if (s.phase === 'graphed') primaryLabel = '↺ 重新做一次'
  else if (recOk) primaryLabel = `📌 记录第 ${s.rows.length + 1} 组数据`
  else if (linkable) primaryLabel = '📈 连线作图，得出结论'
  else if (s.anim) primaryLabel = isHeat ? '🔥 加热中…' : '⬇ 压缩中…'
  else if (s.drag) primaryLabel = '松开活塞，吸附到刻线'
  else if (nextK !== undefined && (atStop || !isCompressDrag)) {
    primaryLabel = isHeat
      ? `🔥 先加热一档（→ ${tNext} ℃），再记录`
      : `⬇ 先压缩一档（→ ${vNext} mL），再记录`
  } else if (kInt === GAS.stops - 1 && s.rows.length < 4) primaryLabel = '↺ 重新开始（至少记 4 组）'
  else primaryLabel = isHeat ? '🔥 加热中…' : '⬇ 压缩中…'
  const primaryBusy = !!s.anim || s.phase === 'linking'

  const stepBtnLabel = isHeat
    ? (heating ? `🔥 加热中（→ ${tNext} ℃）` : `🔥 加热一档${tNext !== undefined ? `（→ ${tNext} ℃）` : ''}`)
    : (s.anim ? `⬇ 压缩中（→ ${vNext} mL）` : `⬇ 压缩一档${vNext !== undefined ? `（→ ${vNext} mL）` : ''}`)
  const stepDisabled = !!s.anim || s.phase !== 'collect' || nextK === undefined || s.drag

  return (
    <div className="nbfl" style={{ ...styles.wrap, ...(compact && portrait ? styles.wrapStack : null) }}>
      <div className="nbfl-canvas" style={{ ...styles.pane, ...(compact && portrait ? styles.paneStack : null) }}>
        <div style={styles.canvasWrap}>
          <canvas
            ref={canvasRef}
            style={{ ...styles.canvas, cursor: s.phase === 'collect' && !s.anim && (isCompressDrag || nextK !== undefined) ? 'pointer' : 'default' }}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
          />
        </div>
      </div>

      <aside style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
        <div style={styles.sideScroll}>
          <div style={styles.head}>
            <div>
              <div style={styles.title}>🧪 热力学第一定律 · 自己动手</div>
              <div style={styles.sub}>{meta.sub}</div>
            </div>
            <span style={styles.badge}>选择性必修三</span>
          </div>

          <div style={styles.readRow}>
            {cards.map(c => (
              <div key={c.label} style={styles.readCard}>
                <span>{c.label}</span>
                <b style={{ color: c.color, fontSize: 11 }}>{c.value}</b>
              </div>
            ))}
          </div>

          <div style={styles.btnCol}>
            <button
              type="button"
              style={{ ...styles.primary, ...(primaryBusy ? styles.primaryBusy : null) }}
              disabled={primaryBusy}
              onClick={primary}
            >
              {primaryLabel}
            </button>
            <div style={styles.btnRow}>
              <button
                type="button"
                style={{ ...styles.ghost, ...(stepDisabled ? styles.primaryBusy : null) }}
                disabled={stepDisabled}
                onClick={() => stepTo(nextK)}
              >
                {stepBtnLabel}
              </button>
              <button type="button" style={{ ...styles.ghost, flex: '0 0 82px' }} onClick={reset}>↺ 重新开始</button>
            </div>
            <div style={styles.modeRow}>
              <span style={styles.modeLabel}>作图：</span>
              <span style={styles.modeOn}>U–T 图</span>
              <span style={styles.modeLabel}>ΔU = Q + W · U ∝ T</span>
              <span style={styles.modeHint}>{s.rows.length} / 6 组</span>
            </div>
          </div>

          <div style={styles.tip}>
            {s.phase === 'graphed' ? (
              <>
                <b style={{ color: '#2E7D32' }}>结论：</b>{meta.concl}
              </>
            ) : (
              <>
                <b>当前：</b>{tipOf(s)}
              </>
            )}
          </div>

          <Section title="观察要点" color="#2E7D32">
            <ul style={styles.ul}>
              {meta.obs.map((line, i) => <li key={i}>{line}</li>)}
            </ul>
          </Section>

          <Section title="数据记录（相对初态：27 ℃、600 mL）" color="#1565C0">
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>序号</th>
                  <th style={styles.th}>t/℃</th>
                  <th style={styles.th}>V/mL</th>
                  <th style={styles.th}>Q/J</th>
                  <th style={styles.th}>W/J</th>
                  <th style={styles.th}>ΔU/J</th>
                  <th style={styles.th}>验算</th>
                </tr>
              </thead>
              <tbody>
                {s.rows.length === 0 && (
                  <tr>
                    <td colSpan={7} style={{ ...styles.td, color: '#90A4AE', textAlign: 'center' }}>
                      还没有数据：先点「记录第 1 组」，再逐档{meta.stepWord}、逐组记录（共 6 组）
                    </td>
                  </tr>
                )}
                {s.rows.map(r => (
                  <tr key={r.no}>
                    <td style={styles.td}>{r.no}</td>
                    <td style={styles.td}>{r.t}</td>
                    <td style={styles.td}>{r.V}</td>
                    <td style={{ ...styles.td, color: COLOR.Q }}>{fmtSign(r.Q)}</td>
                    <td style={{ ...styles.td, color: COLOR.W }}>{fmtSign(r.W)}</td>
                    <td style={{ ...styles.td, color: COLOR.dU, fontWeight: 700 }}>{fmtSign(r.dU)}</td>
                    <td style={{ ...styles.td, color: r.ok ? '#2E7D32' : '#C62828', fontWeight: 700 }}>{r.ok ? '✓' : '✗'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div style={{ marginTop: 6, fontSize: 10.5, color: '#78909C' }}>
              各量为相对初态（27 ℃、600 mL）的累计值，取整到 1 J；逐行验算 Q + W = ΔU。
              （Q 吸热为正；W 外界对气体做功为正、气体对外做功为负）
            </div>
          </Section>
        </div>
      </aside>
    </div>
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
  wrap: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#F6FAFC' },
  wrapStack: { flexDirection: 'column' },
  pane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },
  paneStack: { flex: '0 0 auto', height: '42vh', minHeight: 240 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvas: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 12, background: '#F6FAFC', touchAction: 'none' },
  side: {
    width: 330,
    flex: '0 0 330px',
    minHeight: 0,
    background: '#fff',
    borderLeft: '1px solid #DDE5ED',
    display: 'flex',
    flexDirection: 'column',
  },
  sideCompact: { width: 268, flex: '0 0 268px' },
  sideStack: {
    width: '100%',
    flex: '1 1 auto',
    maxHeight: 'none',
    minHeight: 0,
    borderLeft: 'none',
    borderTop: '1px solid #DDE5ED',
    boxShadow: '0 -6px 18px rgba(38,50,56,0.10)',
  },
  sideScroll: { flex: '1 1 auto', minHeight: 0, overflowY: 'auto', padding: '12px 14px 12px', boxSizing: 'border-box' },
  head: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 10 },
  title: { fontSize: 15, fontWeight: 800, color: '#263238' },
  sub: { fontSize: 11, color: '#78909C', marginTop: 3 },
  badge: { fontSize: 10, color: '#1565C0', background: '#E3F2FD', borderRadius: 999, padding: '3px 8px', whiteSpace: 'nowrap' },
  readRow: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5, marginBottom: 8 },
  readCard: { display: 'flex', flexDirection: 'column', gap: 2, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '5px 8px', fontSize: 10, color: '#78909C', minWidth: 0 },
  btnCol: { display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 },
  btnRow: { display: 'flex', gap: 6 },
  primary: { width: '100%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8, padding: '10px 8px', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' },
  primaryBusy: { opacity: 0.55, cursor: 'default' },
  ghost: { flex: '1 1 0', border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 8, padding: '8px 4px', fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap' },
  modeRow: { display: 'flex', alignItems: 'center', gap: 5, marginTop: 2, flexWrap: 'wrap' },
  modeLabel: { fontSize: 10, color: '#78909C' },
  modeOn: { border: '1px solid #1565C0', background: '#E3F2FD', color: '#1565C0', borderRadius: 999, padding: '3px 9px', fontSize: 10.5, fontWeight: 700 },
  modeHint: { marginLeft: 'auto', fontSize: 10, color: '#90A4AE' },
  tip: { marginTop: 10, fontSize: 11.5, lineHeight: 1.65, color: '#455A64', background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '8px 10px' },
  section: { borderTop: '1px solid #EEF2F6', padding: '8px 0 4px', marginTop: 6 },
  sectionTitle: { fontSize: 11, fontWeight: 800, letterSpacing: 0.4, marginBottom: 5 },
  sectionBody: { fontSize: 11.5, lineHeight: 1.65, color: '#455A64' },
  ul: { margin: 0, paddingLeft: 16 },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: 10.5 },
  th: { textAlign: 'left', padding: '4px 3px', color: '#607D8B', fontWeight: 700, borderBottom: '1px solid #DDE6EE', whiteSpace: 'nowrap' },
  td: { borderBottom: '1px solid #F1F5F9', padding: '5px 3px', color: '#37474F' },
}