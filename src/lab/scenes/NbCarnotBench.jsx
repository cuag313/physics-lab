import { useEffect, useRef, useState } from 'react'
import { useCompactUI } from '../utils/compactUI'
import { chip } from './brownianRig'
import {
  CARNOT, STAGES, stateAt, cycleConsts, cycleSummary, buildRows,
  uOfV, pvCurve, fmtV, fmtP, fmtSign,
} from './carnotModel'

/**
 * NbCarnotBench — 「卡诺循环与热机效率」Tab2 自己动手 · 卡诺热机实验台（720×480 设计画布）
 *
 * 器材 1:1（1 cm = 8 px）：玻璃气缸 S = 40 cm²（内径 Ø 7.14 cm → 内宽 57 px），刻度 0~800 mL（1 mL = 0.20 px），
 * 活塞（活塞头 + 连杆 + 手柄）随气体体积上下滑动；缸底按过程切换：高温热源（红，127/227/327 ℃）/
 * 低温热源（蓝，27 ℃）/ 绝热垫（斜线缝纹，Q = 0，绝热过程气缸外再包绝热套）。
 * 右侧数据采集器三块 LCD：温度 t（−10~400 ℃）、压强 p（0~700 kPa）、热量计 Q（吸/放热累计，J）；
 * 另有温度探头线、压强导管和热量计线与缸体/缸底相连。
 *
 * 一个循环四个过程（同一台热机顺序完成，p–V 图上顺时针 1→2→3→4→1）：
 *   ① 等温膨胀 isoExp：接高温热源 T₁，T 不变，V₁ → V₂，吸热 Q₁、对外做功
 *   ② 绝热膨胀 adiExp：包绝热层 Q = 0，V₂ → V₃，T₁ → T₂，气体对外做功靠内能减少
 *   ③ 等温压缩 isoComp：接低温热源 T₂，T 不变，V₃ → V₄，外界做功、放热 Q₂
 *   ④ 绝热压缩 adiComp：包绝热层 Q = 0，V₄ → V₁，T₂ → T₁，回到初态
 * 每个过程 6 个停靠位（k = 0..5，含起点）：可拖活塞（松手吸附到最近刻线）或点「膨胀/压缩一档」；
 * 主按钮：记录第 n 组 → 进入下一过程 →（4 个过程都记完）计算热机效率 → 重新做一次。
 * 读数口径 / 数据表 / 循环汇总全部来自 carnotModel.js（与热力学第一定律同一份气体：nR = 0.20 J/K，cU = 0.30 J/K）。
 * 物理自检：读数与画布同帧（rAF key）；热源只在活塞运动（吸/放热）时发光发热；传感器量程覆盖全部读数。
 */

const DESIGN_W = 720
const DESIGN_H = 480
const FONT = '"PingFang SC","Microsoft YaHei",system-ui'

/* ---------- 器材几何（设计坐标，1 cm = 8 px） ---------- */
const CYL = {
  cx: 140,
  hwIn: 28.5,            // 内半宽 28.5 px → 内宽 57 px ↔ 内径 7.14 cm（S = 40 cm²）
  hwOut: 35.5,
  y0: 150,               // 0 mL 刻线（缸内底）
  pxMl: 0.20,            // 1 mL = 0.20 px（S = 40 cm²、8 px/cm）
  rimY: -14,             // 缸口（容量 ≈ 820 mL，最大读数 V₃ = 726.4 mL）
  glassBot: 155,
  pistH: 10,
  handleY: -30,
  handleH: 9,
  handleHW: 20,
  rodTop: -22,
}
const BENCH_Y = 180
const BASE = { x: 140 - 54, y: 155, w: 108, h: 23 }   // 缸底：高温热源 / 低温热源 / 绝热垫
const METER = { x: 252, y: 12, w: 94, h: 160 }        // 数据采集器（三块 LCD）

/* 左侧图表面板（p–V 图） */
const PANEL = { x: -348, y: -202, w: 320, h: 356 }
const PLOT = { x: -296, y: -158, w: 216, h: 250 }
const CH = { vMax: 800, pMax: 700 }

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const e = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)

const COLOR = { t: '#0277BD', V: '#E65100', p: '#00695C', Q: '#D32F2F', W: '#1565C0', dU: '#2E7D32' }

/* 气体分子（固定散布；位置按解析反射现算，速度 ∝ √(T/300)） */
const MOLS = Array.from({ length: 14 }, (_, i) => {
  const h1 = Math.sin(i * 12.9898 + 2.7) * 43758.5453
  const h2 = Math.sin(i * 78.233 + 5.2) * 12543.123
  const u = h1 - Math.floor(h1)
  const v = h2 - Math.floor(h2)
  const a = i * 2.399963
  return { u, v, vx: Math.cos(a) * (26 + (i % 3) * 8), vy: Math.sin(a) * (30 + (i % 4) * 7) }
})

export default function NbCarnotBench({ T1 = CARNOT.T1_DEFAULT, runs = [], onFinish, active = true }) {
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
    stage: 0,             // 当前过程 0..3
    k: 0,                 // 本过程停靠位（0..5，连续；整数 = 刻线停靠位）
    rows: [[], [], [], []], // 每个过程已记录的 6 个停靠位
    phase: 'run',         // run | done
    anim: null,           // { from, to, t, dur }
    drag: false,
    grabDY: 0,
    clock: 0,
  })

  const C = cycleConsts(T1)
  const ROWS = buildRows(T1)
  const SUM = cycleSummary(T1)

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
      if (!activeRef.current) {
        animRef.current = requestAnimationFrame(loop)
        return
      }
      const s = S_.current
      s.clock = now / 1000
      stepAnim(dt)
      draw(ctx, R.current)
      const key = `${s.stage}|${s.k.toFixed(3)}|${s.rows.map(r => r.length).join(',')}|${s.phase}|${s.anim ? 1 : 0}|${s.drag ? 1 : 0}`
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

  function atStopOf(cur) {
    return Math.abs(cur.k - Math.round(cur.k)) < 0.02
  }

  function canRecordNow(cur) {
    if (cur.phase !== 'run' || cur.anim || cur.drag) return false
    if (!atStopOf(cur)) return false
    const kk = Math.round(cur.k)
    return !cur.rows[cur.stage].some(r => r.k === kk)
  }

  function stepTo(target) {
    const cur = S_.current
    if (cur.phase !== 'run' || cur.anim || target === undefined) return
    const to = clamp(target, 0, CARNOT.stops - 1)
    if (Math.abs(to - cur.k) < 1e-6) return
    cur.anim = { from: cur.k, to, t: 0, dur: Math.abs(to - cur.k) * 0.16 + 0.12 }
    bump()
  }

  function record() {
    const cur = S_.current
    if (!canRecordNow(cur)) return
    const kk = Math.round(cur.k)
    const row = ROWS[cur.stage][kk]
    cur.rows[cur.stage].push({ ...row, no: cur.rows[cur.stage].length + 1 })
    bump()
  }

  function nextStage() {
    const cur = S_.current
    if (cur.stage >= STAGES.length - 1) { finish(); return }
    cur.stage += 1
    cur.k = 0
    cur.anim = null
    bump()
  }

  function finish() {
    const cur = S_.current
    if (cur.phase === 'done') return
    cur.phase = 'done'
    cur.anim = null
    cur.drag = false
    if (onFinish) onFinish(SUM)
    bump()
  }

  function resetCycle() {
    const cur = S_.current
    cur.stage = 0
    cur.k = 0
    cur.rows = [[], [], [], []]
    cur.phase = 'run'
    cur.anim = null
    cur.drag = false
    bump()
  }

  /* 主按钮：记录 → 下一档 → 下一过程 → 计算效率 → 重新做一次 */
  function primary() {
    const cur = S_.current
    if (cur.phase === 'done') { resetCycle(); return }
    if (cur.anim || cur.drag) return
    if (canRecordNow(cur)) { record(); return }
    const rowsNow = cur.rows[cur.stage]
    if (rowsNow.length === CARNOT.stops && atStopOf(cur)) {
      if (cur.stage < STAGES.length - 1) nextStage()
      else finish()
      return
    }
    if (atStopOf(cur)) {
      const kk = Math.round(cur.k)
      if (kk < CARNOT.stops - 1) { stepTo(kk + 1); return }
      /* k = 5 已到终点但还没记满 6 组：退回最大的未记录刻线补记 */
      for (let j = CARNOT.stops - 2; j >= 0; j--) {
        if (!rowsNow.some(r => r.k === j)) { stepTo(j); return }
      }
    }
    bump()
  }

  /* 小按钮：膨胀/压缩一档；到终点后变成「退回上一档」 */
  function ghostStep() {
    const cur = S_.current
    if (cur.phase !== 'run' || cur.anim || cur.drag || !atStopOf(cur)) return
    const kk = Math.round(cur.k)
    if (kk < CARNOT.stops - 1) stepTo(kk + 1)
    else stepTo(kk - 1)
  }

  /* ---------------- 指针事件 ---------------- */
  function onDown(ev) {
    const cur = S_.current
    if (cur.phase !== 'run' || cur.anim) return
    const p = toDesign(ev)
    const yFace = CYL.y0 - stateAt(T1, cur.stage, cur.k / (CARNOT.stops - 1)).V * CYL.pxMl
    if (p.x >= CYL.cx - 46 && p.x <= CYL.cx + 46 && p.y >= CYL.handleY - 16 && p.y <= yFace + 12) {
      cur.drag = true
      cur.grabDY = p.y - yFace
      try { canvasRef.current.setPointerCapture(ev.pointerId) } catch { /* 忽略 */ }
      ev.preventDefault()
      bump()
    }
  }

  function onMove(ev) {
    const cur = S_.current
    if (!cur.drag) return
    const p = toDesign(ev)
    const faceTarget = p.y - cur.grabDY
    const Vraw = clamp((CYL.y0 - faceTarget) / CYL.pxMl, 0, CARNOT.Vmax)
    const v0 = stateAt(T1, cur.stage, 0).V
    const v1 = stateAt(T1, cur.stage, 1).V
    const V = clamp(Vraw, Math.min(v0, v1), Math.max(v0, v1))
    const kk = clamp(uOfV(T1, cur.stage, V) * (CARNOT.stops - 1), 0, CARNOT.stops - 1)
    if (Math.abs(kk - cur.k) > 1e-4) {
      cur.k = kk
      bump()
    }
    ev.preventDefault()
  }

  function onUp(ev) {
    const cur = S_.current
    if (!cur.drag) return
    cur.drag = false
    /* 松手吸附到最近的刻线停靠位 */
    cur.k = clamp(Math.round(cur.k), 0, CARNOT.stops - 1)
    void ev
    bump()
  }

  /* ================= 画布 ================= */

  /** 绝热套（绝热过程包住气缸侧面） */
  function drawJacket(ctx) {
    const pad = 9
    const L = CYL.cx - CYL.hwOut - pad
    const R = CYL.cx + CYL.hwOut + pad
    const T = CYL.rimY - 2
    const B = CYL.glassBot + 2
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(L, T, R - L, B - T, 9)
    const jg = ctx.createLinearGradient(L, 0, R, 0)
    jg.addColorStop(0, '#D3DEE6')
    jg.addColorStop(0.5, '#F3F7FA')
    jg.addColorStop(1, '#C2D1DB')
    ctx.fillStyle = jg
    ctx.fill()
    ctx.save()
    ctx.clip()
    ctx.strokeStyle = 'rgba(110,132,148,0.30)'
    ctx.lineWidth = 1.2
    for (let xx = L - 200; xx < R + 200; xx += 11) {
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
    ctx.restore()
  }

  /** 缸底模块：高温热源（红）/ 低温热源（蓝）/ 绝热垫（斜线） */
  function drawBase(ctx, stage, moving, clock) {
    const { x, y, w, h } = BASE
    ctx.save()
    if (stage === 0 || stage === 2) {
      const hot = stage === 0
      if (moving) {
        const a = 0.65 + 0.35 * Math.sin(clock * (hot ? 9 : 6))
        const rg = ctx.createRadialGradient(CYL.cx, y + 4, 4, CYL.cx, y + 4, 98)
        rg.addColorStop(0, hot ? `rgba(255,112,40,${0.36 * a})` : `rgba(33,150,243,${0.26 * a})`)
        rg.addColorStop(1, hot ? 'rgba(255,112,40,0)' : 'rgba(33,150,243,0)')
        ctx.fillStyle = rg
        ctx.fillRect(CYL.cx - 106, y - 56, 212, 104)
      }
      ctx.beginPath()
      ctx.roundRect(x, y, w, h, 4.5)
      const pg = ctx.createLinearGradient(0, y, 0, y + h)
      if (hot) {
        pg.addColorStop(0, '#FFC69C')
        pg.addColorStop(0.42, '#E4572E')
        pg.addColorStop(1, '#8E3B24')
      } else {
        pg.addColorStop(0, '#CFE8FB')
        pg.addColorStop(0.42, '#4A9FE0')
        pg.addColorStop(1, '#1E5FA8')
      }
      ctx.fillStyle = pg
      ctx.fill()
      ctx.strokeStyle = 'rgba(40,50,58,0.85)'
      ctx.lineWidth = 1.8
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(x + 6, y + 2.8)
      ctx.lineTo(x + w - 6, y + 2.8)
      ctx.strokeStyle = hot ? 'rgba(255,236,214,0.9)' : 'rgba(232,244,255,0.9)'
      ctx.lineWidth = 1.6
      ctx.stroke()
      ctx.fillStyle = '#fff'
      ctx.font = `800 9.6px ${FONT}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(hot ? `高温热源 ${T1 - 273} ℃` : '低温热源 27 ℃', CYL.cx, y + h / 2 + 1)
    } else {
      /* 绝热垫（斜线缝纹） */
      ctx.beginPath()
      ctx.roundRect(x, y, w, h, 4.5)
      const ig = ctx.createLinearGradient(0, y, 0, y + h)
      ig.addColorStop(0, '#F1F5F8')
      ig.addColorStop(1, '#C4D2DB')
      ctx.fillStyle = ig
      ctx.fill()
      ctx.save()
      ctx.clip()
      ctx.strokeStyle = 'rgba(96,120,136,0.32)'
      ctx.lineWidth = 1.1
      for (let xx = x - h - 10; xx < x + w + h + 10; xx += 9) {
        ctx.beginPath()
        ctx.moveTo(xx, y + h)
        ctx.lineTo(xx + h, y)
        ctx.stroke()
      }
      ctx.restore()
      ctx.beginPath()
      ctx.roundRect(x, y, w, h, 4.5)
      ctx.strokeStyle = 'rgba(40,50,58,0.85)'
      ctx.lineWidth = 1.8
      ctx.stroke()
      ctx.fillStyle = '#37474F'
      ctx.font = `800 9.6px ${FONT}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('绝热垫（Q = 0）', CYL.cx, y + h / 2 + 1)
    }
    ctx.restore()
  }

  /** 数据采集器单块 LCD */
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
    ctx.font = `800 12.6px ${FONT}`
    ctx.textAlign = 'right'
    ctx.fillText(value, x + w - 4, y + 27)
    ctx.restore()
  }

  /** 数据采集器（温度 t / 压强 p / 热量计 Q 三块 LCD） */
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
    ctx.fillText('数据采集器', x + w / 2, y + 12)
    drawLcd(ctx, x + 7, y + 22, w - 14, 40, '温度 t', `${Math.round(st.t)} ℃`)
    drawLcd(ctx, x + 7, y + 66, w - 14, 40, '压强 p', `${fmtP(st.p)} kPa`)
    drawLcd(ctx, x + 7, y + 110, w - 14, 40, '热量计 Q', `${fmtSign(st.Q)} J`)
    ctx.restore()
  }

  /** 缸内热流箭头：mode 'in' 红色向上（吸热）/ 'out' 蓝色向下（放热） */
  function drawHeatArrows(ctx, clock, mode) {
    ctx.save()
    ctx.lineCap = 'round'
    ctx.lineWidth = 2
    for (let i = 0; i < 3; i++) {
      const x = CYL.cx - 14 + i * 14
      const a = 0.42 + 0.4 * Math.abs(Math.sin(clock * 7 + i * 1.3))
      const len = 15 + 4 * Math.sin(clock * 5 + i)
      if (mode === 'in') {
        const yb = CYL.y0 - 5
        const yt = yb - len
        ctx.beginPath()
        ctx.moveTo(x, yb)
        ctx.quadraticCurveTo(x + 3 * Math.sin(clock * 6 + i), yb - len * 0.5, x, yt)
        ctx.strokeStyle = `rgba(229,57,53,${a})`
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(x - 3.4, yt + 3.8)
        ctx.lineTo(x, yt)
        ctx.lineTo(x + 3.4, yt + 3.8)
        ctx.stroke()
      } else {
        const yb = CYL.y0 - 6
        const yt = yb - len
        ctx.beginPath()
        ctx.moveTo(x, yt)
        ctx.quadraticCurveTo(x + 3 * Math.sin(clock * 6 + i), yt + len * 0.5, x, yb)
        ctx.strokeStyle = `rgba(21,101,192,${a})`
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(x - 3.4, yb - 3.8)
        ctx.lineTo(x, yb)
        ctx.lineTo(x + 3.4, yb - 3.8)
        ctx.stroke()
      }
    }
    ctx.restore()
  }

  /** 器材主体（设计坐标） */
  function drawApparatus(ctx, s, st, clock) {
    const { cx, hwIn, hwOut, y0, pxMl, rimY, glassBot, pistH, handleY, handleH, handleHW, rodTop } = CYL
    const stage = s.stage
    const yFace = y0 - st.V * pxMl
    const xL = cx - hwOut
    const xR = cx + hwOut
    const moving = !!(s.anim || s.drag)
    const warm = clamp((st.T - 300) / (T1 - 300), 0, 1)
    const meta = STAGES[stage]

    /* 1) 接触阴影 */
    ctx.save()
    ctx.beginPath()
    ctx.ellipse(cx, BENCH_Y + 2, 74, 6, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(36,58,78,0.13)'
    ctx.fill()
    ctx.restore()

    /* 2) 绝热过程：气缸外再包绝热套 */
    if (stage === 1 || stage === 3) drawJacket(ctx)

    /* 3) 缸底：热源 / 绝热垫 */
    drawBase(ctx, stage, moving, clock)

    /* 4) 玻璃气缸（背壁） */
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

    /* 5) 气体区域：蓝染 + 温度暖色 + 分子 + 热流箭头 */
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
    if (stage === 0 && moving) drawHeatArrows(ctx, clock, 'in')
    if (stage === 2 && moving) drawHeatArrows(ctx, clock, 'out')
    ctx.restore()

    /* 6) 连杆 + 手柄 + 活塞头 */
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

    /* 7) 玻璃前壁：描边 + 高光 + 缸口 */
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

    /* 8) 体积刻度（右侧壁外：0~800 mL，每 50 mL 短线 / 每 200 mL 主刻 + 数字） */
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

    /* 9) 探头线 / 导管 / 热量计线 → 数据采集器 */
    ctx.save()
    ctx.strokeStyle = '#5D6B76'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(xR, glassBot - 10)
    ctx.quadraticCurveTo(xR + 40, glassBot + 4, METER.x, METER.y + 110)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(21,101,192,0.55)'
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.moveTo(xR, glassBot - 20)
    ctx.quadraticCurveTo(xR + 44, glassBot - 24, METER.x, METER.y + 74)
    ctx.stroke()
    /* 热量计线：从缸底模块右侧接到采集器底部 */
    ctx.strokeStyle = 'rgba(229,57,53,0.6)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(BASE.x + BASE.w - 3, BASE.y + BASE.h - 6)
    ctx.quadraticCurveTo(BASE.x + BASE.w + 46, BASE.y + BASE.h + 2, METER.x + 18, METER.y + METER.h)
    ctx.stroke()
    ctx.restore()
    drawMeter(ctx, st)

    /* 10) 右上过程标签 */
    ctx.save()
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.font = `800 10.6px ${FONT}`
    ctx.fillStyle = meta.color
    ctx.fillText(stage === 0
      ? `T₁ = ${T1} K（高温热源 · ${T1 - 273} ℃）`
      : stage === 2
        ? 'T₂ = 300 K（低温热源 · 27 ℃）'
        : '绝热 · Q = 0', 194, -44)
    ctx.restore()
  }

  /* ---------------- p–V 图表 ---------------- */
  function drawChart(ctx, s, st) {
    const { x, y, w, h } = PLOT
    const { vMax, pMax } = CH
    const toX = v => x + (v / vMax) * w
    const toY = p => y + h - (p / pMax) * h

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
    ctx.fillText(`p–V 图 · T₁ = ${T1} K / T₂ = 300 K`, PANEL.x + 10, PANEL.y + 17)

    /* 网格 */
    ctx.strokeStyle = 'rgba(176,190,197,0.38)'
    ctx.lineWidth = 0.8
    for (let v = 200; v <= 800; v += 200) {
      ctx.beginPath()
      ctx.moveTo(toX(v), y)
      ctx.lineTo(toX(v), y + h)
      ctx.stroke()
    }
    for (let p = 100; p <= 700; p += 100) {
      ctx.beginPath()
      ctx.moveTo(x, toY(p))
      ctx.lineTo(x + w, toY(p))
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
    ctx.fillText('V / mL', x + w / 2, y + h + 26)
    ctx.save()
    ctx.translate(x - 36, y + h / 2)
    ctx.rotate(-Math.PI / 2)
    ctx.fillText('p / kPa', 0, 0)
    ctx.restore()
    ctx.font = `600 9px ${FONT}`
    ctx.fillStyle = '#546E7A'
    ctx.textAlign = 'center'
    for (let v = 200; v <= 800; v += 200) ctx.fillText(String(v), toX(v), y + h + 13)
    ctx.textAlign = 'right'
    for (let p = 100; p <= 700; p += 100) ctx.fillText(String(p), x - 5, toY(p) + 3.2)
    ctx.font = `italic 700 9.5px ${FONT}`
    ctx.textAlign = 'right'
    ctx.fillText('O', x - 6, y + h + 13)

    /* 理论循环（浅灰虚线作参照） */
    ctx.setLineDash([4, 3])
    ctx.strokeStyle = 'rgba(144,164,174,0.62)'
    ctx.lineWidth = 1.2
    for (let s2 = 0; s2 < 4; s2++) {
      const pts = pvCurve(T1, s2, 0, 1, 26)
      ctx.beginPath()
      pts.forEach((pt, i) => {
        const px = toX(pt.V)
        const py = toY(pt.p)
        if (i === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      })
      ctx.stroke()
    }
    ctx.setLineDash([])

    /* 循环完成：围成的面积轻染 */
    if (s.phase === 'done') {
      ctx.beginPath()
      for (let s2 = 0; s2 < 4; s2++) {
        const pts = pvCurve(T1, s2, 0, 1, 22)
        pts.forEach((pt, i) => {
          const px = toX(pt.V)
          const py = toY(pt.p)
          if (s2 === 0 && i === 0) ctx.moveTo(px, py)
          else ctx.lineTo(px, py)
        })
      }
      ctx.closePath()
      ctx.fillStyle = 'rgba(46,125,50,0.10)'
      ctx.fill()
    }

    /* 已记录的数据：每过程按记录到的最大刻线描曲线 + 数据点 */
    for (let s2 = 0; s2 < 4; s2++) {
      const rr = s.rows[s2]
      if (!rr.length) continue
      const color = STAGES[s2].color
      const kMax = Math.max(...rr.map(r => r.k))
      const uMax = kMax / (CARNOT.stops - 1)
      if (uMax > 0.001) {
        const pts = pvCurve(T1, s2, 0, uMax, Math.max(3, Math.ceil(26 * uMax)))
        ctx.beginPath()
        pts.forEach((pt, i) => {
          const px = toX(pt.V)
          const py = toY(pt.p)
          if (i === 0) ctx.moveTo(px, py)
          else ctx.lineTo(px, py)
        })
        ctx.strokeStyle = color
        ctx.lineWidth = 2.4
        ctx.lineJoin = 'round'
        ctx.lineCap = 'round'
        ctx.stroke()
      }
      rr.forEach(r => {
        const stt = stateAt(T1, s2, r.k / (CARNOT.stops - 1))
        ctx.beginPath()
        ctx.arc(toX(stt.V), toY(stt.p), 2.7, 0, Math.PI * 2)
        ctx.fillStyle = color
        ctx.fill()
        ctx.strokeStyle = '#fff'
        ctx.lineWidth = 1
        ctx.stroke()
      })
    }

    /* 四段编号（标在各段中点旁） */
    const NUM = ['①', '②', '③', '④']
    const OFFS = [[-17, 2], [10, -7], [7, 13], [-19, 5]]
    ctx.font = `800 9px ${FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (let s2 = 0; s2 < 4; s2++) {
      const mid = stateAt(T1, s2, 0.5)
      ctx.fillStyle = STAGES[s2].color
      ctx.fillText(NUM[s2], toX(mid.V) + OFFS[s2][0], toY(mid.p) + OFFS[s2][1])
    }

    /* 当前状态游标 */
    const px = toX(st.V)
    const py = toY(st.p)
    ctx.beginPath()
    ctx.arc(px, py, 5.6, 0, Math.PI * 2)
    ctx.fillStyle = '#fff'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(px, py, 3.8, 0, Math.PI * 2)
    ctx.fillStyle = STAGES[s.stage].color
    ctx.fill()
    ctx.strokeStyle = 'rgba(38,50,56,0.7)'
    ctx.lineWidth = 1.1
    ctx.stroke()

    /* 图例 */
    const ly = PANEL.y + PANEL.h - 23
    let lx = PANEL.x + 14
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.font = `700 8.6px ${FONT}`
    for (let s2 = 0; s2 < 4; s2++) {
      const meta = STAGES[s2]
      ctx.beginPath()
      ctx.roundRect(lx, ly - 3.5, 7, 7, 2)
      ctx.fillStyle = meta.color
      ctx.fill()
      ctx.fillStyle = '#455A64'
      ctx.fillText(meta.name, lx + 10, ly + 0.5)
      lx += 10 + meta.name.length * 8.6 + 10
    }

    /* 面板底注 */
    ctx.font = `700 8.8px ${FONT}`
    ctx.textAlign = 'center'
    ctx.fillStyle = s.phase === 'done' ? '#2E7D32' : '#78909C'
    ctx.fillText(s.phase === 'done'
      ? `阴影面积 = 循环净功 W净 = Q₁ − Q₂ = ${Math.round(SUM.Wnet)} J`
      : '按 ①②③④ 顺序描出四段曲线，围成的面积 = 对外净功 W净', PANEL.x + PANEL.w / 2, PANEL.y + PANEL.h - 8)
    ctx.restore()
  }

  /* ---------------- 整帧 ---------------- */
  function line1Of(stage) {
    return [
      `① 等温膨胀：接高温热源 T₁ = ${T1} K（${T1 - 273} ℃），V ${fmtV(C.V1)} → ${fmtV(C.V2)} mL，吸热 Q₁ = ${Math.round(C.Q1)} J`,
      `② 绝热膨胀：包上绝热层 Q = 0，T ${T1} → 300 K，V ${fmtV(C.V2)} → ${fmtV(C.V3)} mL`,
      `③ 等温压缩：接低温热源 T₂ = 300 K（27 ℃），V ${fmtV(C.V3)} → ${fmtV(C.V4)} mL，放热 Q₂ = 15 J`,
      `④ 绝热压缩：包上绝热层 Q = 0，T 300 → ${T1} K，V ${fmtV(C.V4)} → ${fmtV(C.V1)} mL`,
    ][stage]
  }

  function line2Of(st) {
    return `当前：t = ${Math.round(st.t)} ℃（T = ${Math.round(st.T)} K）· V = ${fmtV(st.V)} mL · p = ${fmtP(st.p)} kPa · Q = ${fmtSign(st.Q)} J · W = ${fmtSign(st.W)} J`
  }

  function tipOf(s) {
    const stage = s.stage
    const rows = s.rows[stage]
    const kInt = Math.round(s.k)
    const atStop = Math.abs(s.k - kInt) < 0.02
    const st = stateAt(T1, stage, s.k / (CARNOT.stops - 1))
    if (s.phase === 'done') {
      return `循环完成：W净 = Q₁ − Q₂ = ${Math.round(SUM.Q1)} − ${Math.round(SUM.Q2)} = ${Math.round(SUM.Wnet)} J，η = W净/Q₁ = ${Math.round(SUM.etaM * 100)}%，与 1 − T₂/T₁ 相等`
    }
    if (s.anim) {
      const toSt = stateAt(T1, stage, s.anim.to / (CARNOT.stops - 1))
      return `${s.anim.to > s.anim.from ? '活塞上升' : '活塞下降'}中：V → ${fmtV(toSt.V)} mL，t → ${Math.round(toSt.t)} ℃（${STAGES[stage].name}）`
    }
    if (s.drag) return `拖活塞中：V = ${fmtV(st.V)} mL（松手吸附到最近刻线）`
    if (canRecordNow(s)) {
      return `停靠位 ${rows.length + 1}/6：t = ${Math.round(st.t)} ℃、V = ${fmtV(st.V)} mL、p = ${fmtP(st.p)} kPa → 点「📌 记录第 ${rows.length + 1} 组数据」`
    }
    if (rows.length === CARNOT.stops && atStop) {
      return stage < 3
        ? `本过程 6 组记完 → 点「➡ 进入下一过程：${STAGES[stage + 1].label}」`
        : '4 个过程全部记完 → 点「✅ 计算热机效率，得出结论」'
    }
    if (atStop) {
      if (kInt === CARNOT.stops - 1) return '已到过程终点，但还有刻线没记录 → 点「↩ 退回刻线，补记未记录的组」'
      const vNext = fmtV(stateAt(T1, stage, (kInt + 1) / (CARNOT.stops - 1)).V)
      if (rows.some(r => r.k === kInt)) {
        return `这组已记录 → 点「${stage < 2 ? '⬆ 先膨胀一档' : '⬇ 先压缩一档'}」（→ ${vNext} mL），到位后再记录`
      }
    }
    return line1Of(stage)
  }

  function draw(ctx, RR) {
    const W = RR.W
    const H = RR.H
    const s = S_.current
    const st = stateAt(T1, s.stage, s.k / (CARNOT.stops - 1))
    const clock = s.clock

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

    drawApparatus(ctx, s, st, clock)
    drawChart(ctx, s, st)

    /* 左上两行说明 */
    ctx.save()
    ctx.fillStyle = '#1565C0'
    ctx.font = `700 10px ${FONT}`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText(line1Of(s.stage), -344, -224)
    ctx.fillStyle = '#607D8B'
    ctx.font = `600 9.2px ${FONT}`
    ctx.fillText(line2Of(st), -344, -211)
    ctx.restore()

    chip(ctx, 0, 220, 692, 24, tipOf(s), { fs: 10 })

    ctx.restore()
  }

  /* ---------------- render ---------------- */
  const s = S_.current
  const stage = s.stage
  const stageRows = s.rows[stage]
  const st = stateAt(T1, stage, s.k / (CARNOT.stops - 1))
  const kInt = Math.round(s.k)
  const atStop = Math.abs(s.k - kInt) < 0.02
  const recOk = canRecordNow(s)
  const allComplete = s.rows.every(r => r.length === CARNOT.stops)

  const cards = [
    { label: '温度 t', value: `${Math.round(st.t)} ℃`, color: COLOR.t },
    { label: '体积 V', value: `${fmtV(st.V)} mL`, color: COLOR.V },
    { label: '压强 p', value: `${fmtP(st.p)} kPa`, color: COLOR.p },
    { label: 'Q 热量', value: `${fmtSign(st.Q)} J`, color: COLOR.Q },
    { label: 'W 外界做功', value: `${fmtSign(st.W)} J`, color: COLOR.W },
    { label: 'ΔU 内能', value: `${fmtSign(st.dU)} J`, color: COLOR.dU },
  ]

  let primaryLabel
  if (s.phase === 'done') primaryLabel = `↺ 重新做一次（T₁ = ${T1} K）`
  else if (s.anim) primaryLabel = s.anim.to > s.anim.from ? '⬆ 活塞上升中…' : '⬇ 活塞下降中…'
  else if (s.drag) primaryLabel = '松开活塞，吸附到刻线'
  else if (recOk) primaryLabel = `📌 记录第 ${stageRows.length + 1} 组数据`
  else if (stageRows.length === CARNOT.stops && atStop) {
    primaryLabel = stage < 3 ? `➡ 进入下一过程：${STAGES[stage + 1].label}` : '✅ 计算热机效率，得出结论'
  } else if (atStop) {
    if (kInt === CARNOT.stops - 1) primaryLabel = '↩ 退回刻线，补记未记录的组'
    else {
      const vNext = fmtV(stateAt(T1, stage, (kInt + 1) / (CARNOT.stops - 1)).V)
      primaryLabel = stage < 2
        ? `⬆ 先膨胀一档（→ ${vNext} mL），再记录`
        : `⬇ 先压缩一档（→ ${vNext} mL），再记录`
    }
  } else primaryLabel = '定位中…'
  const primaryBusy = !!s.anim || s.drag

  let stepBtnLabel
  let stepDisabled = !!s.anim || s.phase !== 'run' || s.drag
  if (s.anim) stepBtnLabel = s.anim.to > s.anim.from ? '⬆ 膨胀中…' : '⬇ 压缩中…'
  else if (atStop && kInt < CARNOT.stops - 1) {
    stepBtnLabel = `${stage < 2 ? '⬆ 膨胀一档' : '⬇ 压缩一档'}（→ ${fmtV(stateAt(T1, stage, (kInt + 1) / (CARNOT.stops - 1)).V)} mL）`
  } else if (atStop && kInt === CARNOT.stops - 1) {
    stepBtnLabel = `↩ 退回上一档（→ ${fmtV(stateAt(T1, stage, (kInt - 1) / (CARNOT.stops - 1)).V)} mL）`
  } else {
    stepBtnLabel = '移动中…'
    stepDisabled = true
  }

  const dAd = Math.round(0.3 * (T1 - 300))
  const obs = [
    `① 等温膨胀：接高温热源（${T1 - 273} ℃），T 恒为 T₁ = ${T1} K —— T 不变则 ΔU = 0，吸热 Q₁ = +${Math.round(C.Q1)} J 全部对外做功（W = −${Math.round(C.Q1)} J）。`,
    `② 绝热膨胀：包绝热层 Q = 0，气体对外做功 ${dAd} J（W = −${dAd} J）→ 内能减少 ΔU = −${dAd} J，温度由 ${T1} K 降到 300 K（${T1 - 273} → 27 ℃）。`,
    '③ 等温压缩：接低温热源（27 ℃），T 恒为 300 K → ΔU = 0，外界做功 15 J（W = +15 J）全部以热量放出：Q₂ = −15 J。',
    `④ 绝热压缩：Q = 0，外界做功 ${dAd} J（W = +${dAd} J）全部变成内能 ΔU = +${dAd} J，温度由 300 K 升回 ${T1} K，回到初态 1。`,
    `循环一周：ΔU总 = 0；W净 = Q₁ − Q₂ = ${Math.round(C.Q1)} − 15 = ${Math.round(C.Wnet)} J；η = W净/Q₁ = ${Math.round(C.eta * 100)}% = 1 − T₂/T₁（换 T₁ = 500、600 K 再做一遍，η 会变，但始终等于 1 − T₂/T₁）。`,
    `量程核对：温度传感器 −10~400 ℃ 覆盖 27~${T1 - 273} ℃；压强传感器 0~700 kPa 覆盖 ${fmtP(C.states[2].p)}~${T1} kPa；体积刻度 0~800 mL 覆盖 ${fmtV(C.V1)}~${fmtV(C.V3)} mL；每个过程 6 个停靠位（含起点），共 24 组数据。`,
  ]

  const conclText = `T₁ = ${T1} K、T₂ = 300 K：Q₁ = ${Math.round(SUM.Q1)} J，Q₂ = ${Math.round(SUM.Q2)} J，W净 = ${Math.round(SUM.Wnet)} J，η = ${Math.round(SUM.etaM * 100)}% = 1 − 300/${T1} —— 卡诺热机的效率只由两个热源的温度决定。`

  return (
    <div className="nbcb" style={{ ...styles.wrap, ...(compact && portrait ? styles.wrapStack : null) }}>
      <div className="nbcb-canvas" style={{ ...styles.pane, ...(compact && portrait ? styles.paneStack : null) }}>
        <div style={styles.canvasWrap}>
          <canvas
            ref={canvasRef}
            style={{ ...styles.canvas, cursor: s.phase === 'run' && !s.anim ? 'pointer' : 'default' }}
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
              <div style={styles.title}>🧪 卡诺热机 · 自己动手</div>
              <div style={styles.sub}>T₁ = {T1} K（{T1 - 273} ℃）· T₂ = 300 K（27 ℃）· V₂/V₁ = e^0.25 ≈ 1.284</div>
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
                onClick={ghostStep}
              >
                {stepBtnLabel}
              </button>
              <button type="button" style={{ ...styles.ghost, flex: '0 0 82px' }} onClick={resetCycle}>↺ 重新开始</button>
            </div>
            <div style={styles.modeRow}>
              <span style={styles.modeLabel}>过程：</span>
              <span style={{ ...styles.modeOn, color: STAGES[stage].color, borderColor: STAGES[stage].color }}>{STAGES[stage].label}</span>
              <span style={styles.modeLabel}>{stage + 1} / 4</span>
              <span style={styles.modeHint}>本过程 {stageRows.length} / {CARNOT.stops} 组</span>
            </div>
          </div>

          <div style={styles.tip}>
            {s.phase === 'done' ? (
              <>
                <b style={{ color: '#2E7D32' }}>结论：</b>{conclText}
              </>
            ) : (
              <>
                <b>当前：</b>{tipOf(s)}
              </>
            )}
          </div>

          <Section title="观察要点" color="#2E7D32">
            <ul style={styles.ul}>
              {obs.map((line, i) => <li key={i}>{line}</li>)}
            </ul>
          </Section>

          <Section title={`本过程数据：${STAGES[stage].label}（相对本过程起点）`} color="#1565C0">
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
                {stageRows.length === 0 && (
                  <tr>
                    <td colSpan={7} style={{ ...styles.td, color: '#90A4AE', textAlign: 'center' }}>
                      还没有数据：从停靠位 1 开始，每到一站先「记录」，再{stage < 2 ? '向上' : '向下'}走一档（共 6 组）
                    </td>
                  </tr>
                )}
                {stageRows.map(r => (
                  <tr key={`${stage}-${r.k}`}>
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
            <div style={styles.tableNote}>
              各量为相对本过程起点的累计值，取整到 1 J；逐行验算 Q + W = ΔU。
              （Q 吸热为正、放热为负；W 外界对气体做功为正、气体对外做功为负）
            </div>
          </Section>

          <Section title="循环汇总（4 个过程）" color="#E65100">
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>过程</th>
                  <th style={styles.th}>Q/J</th>
                  <th style={styles.th}>W/J（外界）</th>
                  <th style={styles.th}>ΔU/J</th>
                </tr>
              </thead>
              <tbody>
                {STAGES.map((m, i) => {
                  const lastRow = s.rows[i].length === CARNOT.stops ? ROWS[i][CARNOT.stops - 1] : null
                  return (
                    <tr key={m.key}>
                      <td style={{ ...styles.td, color: m.color, fontWeight: 700 }}>{m.short}</td>
                      <td style={{ ...styles.td, color: COLOR.Q }}>{lastRow ? fmtSign(lastRow.Q) : '—'}</td>
                      <td style={{ ...styles.td, color: COLOR.W }}>{lastRow ? fmtSign(lastRow.W) : '—'}</td>
                      <td style={{ ...styles.td, color: COLOR.dU }}>{lastRow ? fmtSign(lastRow.dU) : '—'}</td>
                    </tr>
                  )
                })}
                <tr>
                  <td style={{ ...styles.td, fontWeight: 800 }}>循环总计</td>
                  <td style={{ ...styles.td, color: COLOR.Q, fontWeight: 800 }}>{allComplete ? fmtSign(SUM.Qtot) : '—'}</td>
                  <td style={{ ...styles.td, color: COLOR.W, fontWeight: 800 }}>{allComplete ? fmtSign(SUM.WOn) : '—'}</td>
                  <td style={{ ...styles.td, color: COLOR.dU, fontWeight: 800 }}>{allComplete ? fmtSign(SUM.dUtot) : '—'}</td>
                </tr>
              </tbody>
            </table>
            {s.phase === 'done' ? (
              <div style={styles.etaBox}>
                <div>W净 = −W总 = Q₁ − Q₂ = {Math.round(SUM.Q1)} − {Math.round(SUM.Q2)} = <b>{Math.round(SUM.Wnet)} J</b></div>
                <div>η 实测 = W净 / Q₁ = {Math.round(SUM.Wnet)} / {Math.round(SUM.Q1)} = <b>{Math.round(SUM.etaM * 100)}%</b></div>
                <div>理论：1 − T₂/T₁ = 1 − 300/{T1} = <b>{Math.round(SUM.etaCarnot * 100)}%</b> ✓ 两者相等</div>
              </div>
            ) : (
              <div style={styles.etaHint}>走完 4 个过程（每过程 6 组，共 24 组）后：W净 = Q₁ − Q₂，η = W净/Q₁，再与 1 − T₂/T₁ 比较。</div>
            )}
          </Section>

          <Section title="效率记录（不同高温热源 T₁）" color="#6A1B9A">
            {runs.length === 0 ? (
              <div style={styles.etaHint}>还没有记录：换成 T₁ = 500 K、600 K 再做一遍，比较 η 与 1 − T₂/T₁。</div>
            ) : (
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>T₁/K</th>
                    <th style={styles.th}>Q₁/J</th>
                    <th style={styles.th}>W净/J</th>
                    <th style={styles.th}>η 实测</th>
                    <th style={styles.th}>1 − T₂/T₁</th>
                  </tr>
                </thead>
                <tbody>
                  {runs.map(r => (
                    <tr key={r.T1}>
                      <td style={styles.td}>{r.T1}</td>
                      <td style={styles.td}>{Math.round(r.Q1)}</td>
                      <td style={styles.td}>{Math.round(r.Wnet)}</td>
                      <td style={{ ...styles.td, color: '#2E7D32', fontWeight: 700 }}>{Math.round(r.etaM * 100)}%</td>
                      <td style={styles.td}>{Math.round(r.etaCarnot * 100)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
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
  modeOn: { border: '1px solid #1565C0', background: '#F5F9FF', color: '#1565C0', borderRadius: 999, padding: '3px 9px', fontSize: 10.5, fontWeight: 700 },
  modeHint: { marginLeft: 'auto', fontSize: 10, color: '#90A4AE' },
  tip: { marginTop: 10, fontSize: 11.5, lineHeight: 1.65, color: '#455A64', background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '8px 10px' },
  section: { borderTop: '1px solid #EEF2F6', padding: '8px 0 4px', marginTop: 6 },
  sectionTitle: { fontSize: 11, fontWeight: 800, letterSpacing: 0.4, marginBottom: 5 },
  sectionBody: { fontSize: 11.5, lineHeight: 1.65, color: '#455A64' },
  ul: { margin: 0, paddingLeft: 16 },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: 10.5 },
  th: { textAlign: 'left', padding: '4px 3px', color: '#607D8B', fontWeight: 700, borderBottom: '1px solid #DDE6EE', whiteSpace: 'nowrap' },
  td: { borderBottom: '1px solid #F1F5F9', padding: '5px 3px', color: '#37474F' },
  tableNote: { marginTop: 6, fontSize: 10.2, color: '#78909C', lineHeight: 1.55 },
  etaBox: { marginTop: 7, background: '#F1F8E9', border: '1px solid #C5E1A5', borderRadius: 8, padding: '7px 9px', fontSize: 11, lineHeight: 1.7, color: '#33691E' },
  etaHint: { marginTop: 7, fontSize: 10.4, color: '#90A4AE', lineHeight: 1.55 },
}