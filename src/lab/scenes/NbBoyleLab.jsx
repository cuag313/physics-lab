import { useEffect, useRef, useState } from 'react'
import { useCompactUI } from '../utils/compactUI'
import { chip } from './brownianRig'
import {
  BOYLE, BOYLE_C, BOYLE_ROWS, CHARTS, boyleV, boyleP, boylePV, boylePoint, ROOM_T_C,
} from './gasLawModel'

/* 器材库实物素材：NB「AirTempExp / 探究气体等温变化的规律」图集逐帧裁剪（与 NB 原实验同一套图） */
import standPng from '../../assets/nb/gas/stand.png'
import gaugePng from '../../assets/nb/gas/gauge.png'
import needlePng from '../../assets/nb/gas/needle.png'
import dotPng from '../../assets/nb/gas/dot.png'
import knobPng from '../../assets/nb/gas/knob.png'

/**
 * NbGasLawLab — 「气体实验定律」自己动手：探究等温情况下一定质量气体压强与体积的关系（玻意耳定律）
 *
 * 按 NB AirTempExp 的装置 1:1 复刻：
 *   · 铁架台 + 蓝色夹具夹住刻度玻璃管（0~4 cm，S = 1 cm²），上端接压力表（0~2.0×10⁵ Pa）
 *   · 压强表 = gauge.png（表盘 + 导管）+ 指针 needle.png（绕表心转）+ 中心圆点 dot.png
 *   · 刻度管 0 刻线在 y=467.5、4 刻线在 y=314.5（stand.png 素材像素）→ 38.25 素材px/cm，小格 0.2 cm
 *   · 活塞面在刻度管里的位置：y = 467.5 − L×38.25（L = 空气柱长度 cm，V = L×1 cm² = L mL）
 *   · 空气柱在「活塞面 ↔ 0 刻线（管底封闭端）」之间：活塞读数 L（cm）就是空气柱长，V = L×1 cm²；
 *     向下压活塞 L 由 4.0 cm 压到 2.0 cm → V 4.0→2.0 mL，p 1.00→2.00×10⁵ Pa（pV 恒 4.00）
 *
 * 指针角度照 NB conf：r(p) = 0.4363 + (p − 1.0)·π/2（p 单位 ×10⁵ Pa；1.0 指正上，2.0 指正右）
 * 画布 720×480 设计单位；器材整体 k = 0.60（底座落在 y≈208，给底部提示条留出空隙）。
 */

const DESIGN_W = 720
const DESIGN_H = 480

/* ---------- 器材（stand.png 素材像素坐标） ---------- */
const K = 0.60                 // 素材 px → 设计单位
const AX = -345                // stand.png 左上角在设计坐标里的位置
const AY = -148
const BARREL_L = 190           // 刻度管内腔左边界（素材 px）
const BARREL_R = 228           // 内腔右边界
const BARREL_CX = 209          // 管中心
const Y_0CM = 467.5            // 0 cm 刻线（4 cm 刻线在 y = 467.5 − 4×38.25 = 314.5）
const PX_CM = 38.25            // 素材 px / cm
const GAUGE_DX = 96            // gauge.png 左上角相对 stand.png 的偏移（照 NB conf 节点坐标换算）
const GAUGE_DY = -145.5
const PIVOT_X = 207.65         // 指针转轴（= 表盘圆心）
const PIVOT_Y = -37.5
const KNOB_X = 196             // 铜旋钮（活塞手柄）原位置
const KNOB_Y = 473

const PX_PER_CM_D = PX_CM * K  // 设计单位 / cm（≈ 23.7）

/* 气体分子的微观示意（固定散布，速度由时间决定） */
const MOL = Array.from({ length: 12 }, (_, i) => {
  const h1 = Math.sin(i * 12.9898 + 1.3) * 43758.5453
  const h2 = Math.sin(i * 78.233 + 4.1) * 12543.123
  const u = h1 - Math.floor(h1)
  const v = h2 - Math.floor(h2)
  const a = i * 2.399963
  return { u, v, vx: Math.cos(a) * (34 + (i % 3) * 9), vy: Math.sin(a) * (30 + (i % 4) * 7) }
})

function needleAngle(p) { return 0.4363 + (p - 1.0) * Math.PI * 0.5 }   // p：×10⁵ Pa

/* 图表面板（设计坐标） */
const PLOT = { x: -60, y: -173, w: 300, h: 265 }
const PANEL = { x: -96, y: -200, w: 356, h: 328 }

const e = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

const TIP = {
  collect0: '初始状态：活塞在 4.0 cm 刻线（管口），空气柱长 4.0 cm、V = 4.0 mL，压力表读数 1.00×10⁵ Pa。点「记录第 1 组数据」',
  move: '向下推活塞（或点「压缩一档」）：活塞下降，空气柱变短、压强变大，观察压力表指针与 pV 读数',
  recorded: '这组已记下 → 继续向下压活塞，再记下一组（至少记 5 组）',
  linking: '正在连线作图…',
}

export default function NbBoyleLab({ active = true }) {
  const canvasRef = useRef(null)
  const animRef = useRef(null)
  const imgRef = useRef({})
  const [imgsReady, setImgsReady] = useState(0)
  const R_ = useRef({ k: 1, W: DESIGN_W, H: DESIGN_H, resize: null })
  const activeRef = useRef(active)
  activeRef.current = active
  const S_ = useRef({
    L: BOYLE.L0,          // 空气柱长 cm（2.0 ~ 4.0）
    rows: [],             // 已记录的数据
    mode: 'pv',           // 图像：pv = p–V，pinv = p–1/V
    phase: 'collect',     // collect | linking | graphed
    linkT: 0,
    move: null,           // { from, to, t, dur }
    drag: false,
    dragY0: 0,
    dragL0: BOYLE.L0,
    clock: 0,
    LShown: BOYLE.L0,     // 上一帧的 L（用于判断要不要刷新侧栏）
  })

  const compact = useCompactUI()
  const [portrait, setPortrait] = useState(() => typeof window !== 'undefined'
    && window.matchMedia('(orientation: portrait)').matches)
  const [, setUi] = useState(0)
  const bump = () => setUi(v => v + 1)
  const lastKey = useRef('')

  useEffect(() => {
    const onResize = () => {
      setPortrait(window.matchMedia('(orientation: portrait)').matches)
    }
    window.addEventListener('resize', onResize)
    window.addEventListener('orientationchange', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      window.removeEventListener('orientationchange', onResize)
    }
  }, [])

  /* 载入 NB 实物素材 */
  useEffect(() => {
    const srcs = { stand: standPng, gauge: gaugePng, needle: needlePng, dot: dotPng, knob: knobPng }
    let alive = true
    let loaded = 0
    Object.entries(srcs).forEach(([key, src]) => {
      const img = new Image()
      img.onload = () => {
        if (!alive) return
        imgRef.current[key] = img
        loaded += 1
        setImgsReady(loaded)
      }
      img.onerror = () => {
        if (!alive) return
        loaded += 1
        setImgsReady(loaded)
      }
      img.src = src
    })
    return () => { alive = false }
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
      /* 被切到后台（display:none）时不跑时间线也不画，省电；切回来时由 active effect / ResizeObserver 重新量尺寸 */
      if (!activeRef.current) {
        animRef.current = requestAnimationFrame(loop)
        return
      }
      const s = S_.current
      s.clock = now / 1000
      step(dt)
      draw(ctx, R.current)
      /* 与画面同帧刷新侧栏：活塞位置 / 记录组数 / 图像类型 / 阶段 任一变化才刷新 */
      const key = `${s.L.toFixed(2)}|${s.rows.length}|${s.mode}|${s.phase}|${s.move ? 1 : 0}|${s.drag ? 1 : 0}|${s.linkT > 0 ? 1 : 0}`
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

  /* 从后台切回来：立刻按当前尺寸重新量一次（此时布局已完成），避免用隐藏时的 0 尺寸画布 */
  useEffect(() => {
    if (active) R_.current.resize?.()
  }, [active])

  /* ---------------- 时间线 ---------------- */
  function step(dt) {
    const s = S_.current
    if (s.move) {
      const m = s.move
      m.t += dt
      const u = Math.min(1, m.t / m.dur)
      s.L = m.from + (m.to - m.from) * e(u)
      if (u >= 1) { s.L = m.to; s.move = null }
    }
    if (s.phase === 'linking') {
      s.linkT += dt
      if (s.linkT >= 0.9) { s.linkT = 0.9; s.phase = 'graphed' }
    }
  }

  /* ---------------- 绘制 ---------------- */
  function drawApparatus(ctx, s, img) {
    /* 素材空间：原点 = stand.png 左上角，单位 = 素材 px */
    ctx.save()
    ctx.translate(AX, AY)
    ctx.scale(K, K)

    /* 接触阴影（底座下） */
    ctx.save()
    ctx.beginPath()
    ctx.ellipse(96, 590, 128, 12, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(36,58,78,0.12)'
    ctx.fill()
    ctx.restore()

    if (img.stand) ctx.drawImage(img.stand, 0, 0)

    /* 空气柱：活塞面 → 0 刻线（管底封闭端）。活塞读数 L 就是空气柱长（cm），V = L×1 cm² */
    const faceY = Y_0CM - s.L * PX_CM
    ctx.save()
    ctx.beginPath()
    ctx.rect(BARREL_L, faceY, BARREL_R - BARREL_L, Y_0CM - faceY)
    ctx.clip()
    const gg = ctx.createLinearGradient(BARREL_L, 0, BARREL_R, 0)
    gg.addColorStop(0, 'rgba(104,166,224,0.50)')
    gg.addColorStop(0.45, 'rgba(166,210,244,0.36)')
    gg.addColorStop(1, 'rgba(88,148,210,0.50)')
    ctx.fillStyle = gg
    ctx.fillRect(BARREL_L, faceY, BARREL_R - BARREL_L, Y_0CM - faceY)
    /* 空气柱内的高光条（玻璃管质感） */
    ctx.fillStyle = 'rgba(255,255,255,0.34)'
    ctx.fillRect(BARREL_L + 9, faceY, 5, Y_0CM - faceY)
    ctx.restore()

    /* 活塞（金属头 + 连杆 + 铜旋钮手柄） */
    const push = (BOYLE.L0 - s.L) * PX_CM        // 活塞上移的素材 px
    const knobY = KNOB_Y + push
    /* 连杆：从活塞面下侧一直伸到铜旋钮 */
    if (push > 0.5) {
      const rodG = ctx.createLinearGradient(BARREL_CX - 4, 0, BARREL_CX + 4, 0)
      rodG.addColorStop(0, '#8f9aa2')
      rodG.addColorStop(0.4, '#eef2f4')
      rodG.addColorStop(1, '#7d8891')
      ctx.fillStyle = rodG
      ctx.fillRect(BARREL_CX - 4, faceY + 3, 8, knobY - faceY - 2)
      ctx.strokeStyle = 'rgba(70,84,94,0.65)'
      ctx.lineWidth = 0.8
      ctx.strokeRect(BARREL_CX - 4, faceY + 3, 8, knobY - faceY - 2)
    }
    /* 活塞头：横跨内腔的金属圆片 */
    const ph = 7
    const pg = ctx.createLinearGradient(0, faceY - ph / 2, 0, faceY + ph / 2)
    pg.addColorStop(0, '#f4f7f9')
    pg.addColorStop(0.5, '#c3ccd3')
    pg.addColorStop(1, '#8a959d')
    ctx.beginPath()
    ctx.roundRect(BARREL_L + 1, faceY - ph / 2, BARREL_R - BARREL_L - 2, ph, 2.5)
    ctx.fillStyle = pg
    ctx.fill()
    ctx.strokeStyle = 'rgba(62,76,86,0.8)'
    ctx.lineWidth = 0.9
    ctx.stroke()
    /* 活塞密封圈（两道细线） */
    ctx.strokeStyle = 'rgba(52,66,76,0.5)'
    ctx.lineWidth = 0.7
    ctx.beginPath()
    ctx.moveTo(BARREL_L + 2, faceY - 1.6)
    ctx.lineTo(BARREL_R - 2, faceY - 1.6)
    ctx.moveTo(BARREL_L + 2, faceY + 1.6)
    ctx.lineTo(BARREL_R - 2, faceY + 1.6)
    ctx.stroke()
    /* 铜旋钮（活塞手柄） */
    if (img.knob) ctx.drawImage(img.knob, KNOB_X, knobY, 17, 20)

    /* 压力表：表盘 + 导管（gauge.png），再叠指针 + 中心圆点 */
    if (img.gauge) ctx.drawImage(img.gauge, GAUGE_DX, GAUGE_DY)
    const p = BOYLE_C / (s.L * BOYLE.S)
    if (img.needle) {
      ctx.save()
      ctx.translate(PIVOT_X, PIVOT_Y)
      ctx.rotate(needleAngle(p))
      ctx.drawImage(img.needle, -1.7, -81.35, 36, 73)
      ctx.restore()
    }
    if (img.dot) ctx.drawImage(img.dot, 197, -45.5, 20, 20)

    ctx.restore()
  }

  function drawMicro(ctx, s) {
    /* 微观示意：体积越小 → 分子数密度越大 → 单位时间撞击器壁次数越多 → 压强越大 */
    const cx = 304
    const top = -112
    const bot = 24
    const halfW = 27
    const H = bot - top
    const gasH = (s.L / BOYLE.L0) * H
    const gTop = bot - gasH

    ctx.save()
    /* 外壁 */
    ctx.beginPath()
    ctx.roundRect(cx - halfW - 4, top - 6, halfW * 2 + 8, H + 12, [0, 0, 6, 6])
    ctx.fillStyle = 'rgba(255,255,255,0.9)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(144,164,174,0.9)'
    ctx.lineWidth = 1.4
    ctx.stroke()
    /* 气体区域 */
    const gg = ctx.createLinearGradient(0, gTop, 0, bot)
    gg.addColorStop(0, 'rgba(144,196,238,0.42)')
    gg.addColorStop(1, 'rgba(96,160,214,0.46)')
    ctx.fillStyle = gg
    ctx.fillRect(cx - halfW, gTop, halfW * 2, gasH)
    /* 活塞 */
    ctx.fillStyle = '#90a4ae'
    ctx.fillRect(cx - halfW - 2, gTop - 6, halfW * 2 + 4, 6)
    ctx.strokeStyle = '#546e7a'
    ctx.lineWidth = 0.9
    ctx.strokeRect(cx - halfW - 2, gTop - 6, halfW * 2 + 4, 6)
    ctx.beginPath()
    ctx.moveTo(cx, gTop - 6)
    ctx.lineTo(cx, top - 20)
    ctx.strokeStyle = '#78909c'
    ctx.lineWidth = 3
    ctx.stroke()
    ctx.beginPath()
    ctx.roundRect(cx - 12, top - 25, 24, 6, 2)
    ctx.fillStyle = '#b0bec5'
    ctx.fill()
    ctx.stroke()
    /* 分子：在气体区域里往返（用解析反射，不存状态，暂停也稳定） */
    const spanX = halfW * 2 - 10
    const spanY = Math.max(10, gasH - 10)
    const t = s.clock
    for (let i = 0; i < MOL.length; i++) {
      const m = MOL[i]
      const px = m.u * spanX + m.vx * t
      const py = m.v * spanY + m.vy * t
      const fx = ((px % (2 * spanX)) + 2 * spanX) % (2 * spanX)
      const fy = ((py % (2 * spanY)) + 2 * spanY) % (2 * spanY)
      const X = cx - spanX / 2 + (fx > spanX ? 2 * spanX - fx : fx)
      const Y = gTop + 5 + (fy > spanY ? 2 * spanY - fy : fy)
      ctx.beginPath()
      ctx.arc(X, Y, 2.1, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(25,90,150,0.85)'
      ctx.fill()
    }
    /* 器壁撞击提示：底边上闪烁的小箭头 */
    const hits = 3
    for (let i = 0; i < hits; i++) {
      const a = 0.35 + 0.35 * Math.sin(t * 6 + i * 2.1)
      ctx.beginPath()
      ctx.moveTo(cx - 16 + i * 16, bot - 1)
      ctx.lineTo(cx - 16 + i * 16, bot - 7)
      ctx.strokeStyle = `rgba(230,81,0,${Math.max(0.12, a)})`
      ctx.lineWidth = 1.4
      ctx.stroke()
    }
    ctx.restore()

    ctx.fillStyle = '#546e7a'
    ctx.font = '700 9.5px "PingFang SC","Microsoft YaHei",system-ui'
    ctx.textAlign = 'center'
    ctx.fillText('微观示意', cx, top - 34)
    ctx.font = '600 8.8px "PingFang SC","Microsoft YaHei",system-ui'
    ctx.fillText(`分子密度 ${s.L >= 3.2 ? '小' : s.L >= 2.5 ? '中' : '大'}`, cx, bot + 20)
    ctx.fillText('撞击器壁更频繁', cx, bot + 33)
    ctx.fillText('→ 压强 p 变大', cx, bot + 46)
  }

  function drawChart(ctx, s) {
    const mode = s.mode
    const cfg = mode === 'pv' ? CHARTS.boylePV : CHARTS.boylePInvV
    const { x, y, w, h } = PLOT
    const toX = v => x + (v / cfg.xMax) * w
    const toY = v => y + h - (v / cfg.yMax) * h
    const FONT = '"PingFang SC","Microsoft YaHei",system-ui'

    ctx.save()
    /* 面板 */
    ctx.beginPath()
    ctx.roundRect(PANEL.x, PANEL.y, PANEL.w, PANEL.h, 8)
    ctx.fillStyle = 'rgba(255,255,255,0.94)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(207,216,220,0.95)'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.fillStyle = '#37474F'
    ctx.font = `800 11px ${FONT}`
    ctx.textAlign = 'left'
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
    /* 轴名 */
    ctx.fillStyle = '#37474F'
    ctx.font = `700 10px ${FONT}`
    ctx.textAlign = 'center'
    ctx.fillText(cfg.xLabel, x + w / 2, y + h + 26)
    ctx.save()
    ctx.translate(x - 36, y + h / 2)
    ctx.rotate(-Math.PI / 2)
    ctx.fillText(cfg.yLabel, 0, 0)
    ctx.restore()
    /* 刻度 */
    ctx.font = `600 9px ${FONT}`
    ctx.fillStyle = '#546E7A'
    ctx.textAlign = 'center'
    for (const tx of cfg.xTicks) ctx.fillText(String(tx), toX(tx), y + h + 13)
    ctx.textAlign = 'right'
    for (const ty of cfg.yTicks) ctx.fillText(String(ty), x - 5, toY(ty) + 3.2)

    /* 已记录的数据点（带序号） */
    ctx.font = `700 8.6px ${FONT}`
    s.rows.forEach((r, i) => {
      const pt = boylePoint(r, mode)
      const px = toX(pt.x)
      const py = toY(pt.y)
      ctx.beginPath()
      ctx.arc(px, py, 3.2, 0, Math.PI * 2)
      ctx.fillStyle = '#E65100'
      ctx.fill()
      ctx.strokeStyle = '#fff'
      ctx.lineWidth = 1
      ctx.stroke()
      ctx.fillStyle = '#BF360C'
      ctx.textAlign = 'left'
      ctx.fillText(String(i + 1), px + 5, py - 4)
    })

    /* 连线作图（graphed / linking 时画出理论线） */
    if (s.phase === 'linking' || s.phase === 'graphed') {
      const prog = s.phase === 'graphed' ? 1 : e(clamp(s.linkT / 0.9, 0, 1))
      const [d0, d1] = cfg.domain
      const end = d0 + (d1 - d0) * prog
      ctx.beginPath()
      const N = 70
      let started = false
      for (let i = 0; i <= N; i++) {
        const u = d0 + (end - d0) * (i / N)
        const vy = cfg.curve(u)
        if (!Number.isFinite(vy) || vy < 0 || vy > cfg.yMax) continue
        const X = toX(u)
        const Y = toY(vy)
        if (!started) { ctx.moveTo(X, Y); started = true } else ctx.lineTo(X, Y)
      }
      ctx.strokeStyle = '#1565C0'
      ctx.lineWidth = 2.1
      ctx.stroke()

      if (s.phase === 'graphed') {
        ctx.fillStyle = mode === 'pv' ? '#1565C0' : '#2E7D32'
        ctx.font = `800 10.5px ${FONT}`
        ctx.textAlign = 'right'
        ctx.fillText(mode === 'pv' ? `pV = ${BOYLE_C.toFixed(2)}（恒量）` : 'p ∝ 1/V（过原点直线）',
          PANEL.x + PANEL.w - 10, PANEL.y + 17)
      }
    }
    ctx.restore()
  }

  function draw(ctx, RR) {
    const W = RR.W
    const H = RR.H
    const s = S_.current
    const img = imgRef.current
    ctx.fillStyle = '#F6FAFC'
    ctx.fillRect(0, 0, W, H)
    ctx.save()
    ctx.translate(W * 0.5, H * 0.5)

    const lx = -Math.max(370, W * 0.5 + 36)
    const rx = Math.max(370, W * 0.5 + 36)
    const top = -Math.max(250, H * 0.5 + 30)
    const bot = Math.max(250, H * 0.5 + 30)
    const BENCH_Y = 196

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

    drawApparatus(ctx, s, img)
    drawChart(ctx, s)
    drawMicro(ctx, s)

    /* 图上方的活塞提示（指向空气柱） */
    ctx.save()
    ctx.fillStyle = '#1565C0'
    ctx.font = '700 10px "PingFang SC","Microsoft YaHei",system-ui'
    ctx.textAlign = 'left'
    ctx.fillText(`空气柱 L = ${s.L.toFixed(1)} cm（S = 1 cm² → V = ${boyleV(s.L).toFixed(1)} mL）`, -142, -219)
    ctx.fillStyle = '#607D8B'
    ctx.font = '600 9.4px "PingFang SC","Microsoft YaHei",system-ui'
    ctx.fillText(`等温：缓慢推拉活塞，气体温度保持 ${ROOM_T_C} ℃（${BOYLE.T} K）`, -142, -205)
    /* 指向活塞的手势：活塞上方向下压（压缩时活塞面往下走） */
    if (s.phase === 'collect' && !s.move && !s.drag) {
      const bob = Math.sin(s.clock * 3.2) * 2.4
      const faceYd = AY + (Y_0CM - s.L * PX_CM) * K
      ctx.beginPath()
      ctx.moveTo(-182, faceYd - 18 + bob)
      ctx.lineTo(-182, faceYd - 4 + bob)
      ctx.strokeStyle = 'rgba(230,81,0,0.9)'
      ctx.lineWidth = 1.9
      ctx.lineCap = 'round'
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(-186.8, faceYd - 9 + bob)
      ctx.lineTo(-182, faceYd - 3 + bob)
      ctx.lineTo(-177.2, faceYd - 9 + bob)
      ctx.stroke()
    }
    ctx.restore()

    const tip = s.phase === 'linking' ? TIP.linking
      : s.phase === 'graphed'
        ? (s.mode === 'pv'
          ? `p–V 图像是双曲线的一支（pV = ${BOYLE_C.toFixed(2)} 恒量）→ 再切到 p–1/V 看看`
          : 'p–1/V 图像是过原点的直线 → p 与 V 成反比：玻意耳定律 pV = C')
        : s.rows.length === 0 && Math.abs(s.L - BOYLE.L0) < 0.02
        ? TIP.collect0
        : canRecord()
          ? `活塞停在 ${s.L.toFixed(1)} cm 刻度 → 点「记录第 ${s.rows.length + 1} 组数据」`
          : s.rows.length >= 4 && !s.move
            ? `已记 ${s.rows.length} 组 → 点「连线作图，得出结论」（建议把 6 组记满）`
            : rowAt(s.L)
              ? `L = ${s.L.toFixed(1)} cm 这组已记录 → 继续向下压一档（下一个刻线位置）`
              : TIP.recorded
    chip(ctx, -10, 224, 640, 24, tip, { fs: 10.2 })

    ctx.restore()
  }

  /* ---------------- 交互 ---------------- */
  function rowAt(L) {
    return S_.current.rows.find(r => Math.abs(r.L - L) < 0.021)
  }

  function canRecord() {
    const s = S_.current
    if (s.move || s.drag || s.phase !== 'collect') return false
    if (s.rows.length >= 8) return false
    if (!BOYLE.stops.some(st => Math.abs(st - s.L) < 0.021)) return false
    return !rowAt(s.L)
  }

  function record() {
    const s = S_.current
    if (!canRecord()) return
    const L = s.L
    s.rows.push({ no: s.rows.length + 1, L, V: boyleV(L), p: boyleP(L), pV: boylePV(L) })
    bump()
  }

  function stepDown() {
    /* 压缩一档：移到下一个更短的读数位置 */
    const s = S_.current
    if (s.move || s.phase !== 'collect') return
    const next = BOYLE.stops.find(st => st < s.L - 0.02)
    if (next === undefined) return
    s.move = { from: s.L, to: next, t: 0, dur: 0.6 }
    bump()
  }

  function startLink() {
    const s = S_.current
    if (s.phase !== 'collect' || s.rows.length < 4 || s.move) return
    s.phase = 'linking'
    s.linkT = 0
    bump()
  }

  function reset() {
    const s = S_.current
    s.L = BOYLE.L0
    s.rows = []
    s.mode = 'pv'
    s.phase = 'collect'
    s.linkT = 0
    s.move = null
    s.drag = false
    bump()
  }

  function setMode(m) {
    S_.current.mode = m
    bump()
  }

  function primary() {
    const s = S_.current
    if (s.phase === 'graphed') { reset(); return }
    if (s.phase === 'linking') return
    if (canRecord()) { record(); return }
    if (s.rows.length >= 4) { startLink(); return }
    if (s.L > BOYLE.LMin + 0.02) { stepDown(); return }
    bump()
  }

  /* ---- pointer 拖动活塞（相对位移，命中区放宽到整根刻度管） ---- */
  function toDesign(ev) {
    const canvas = canvasRef.current
    const rect = canvas.getBoundingClientRect()
    const k = R_.current.k || 1
    return {
      x: (ev.clientX - rect.left) / k - R_.current.W * 0.5,
      y: (ev.clientY - rect.top) / k - R_.current.H * 0.5,
    }
  }

  function onDown(ev) {
    const s = S_.current
    if (s.phase !== 'collect' || s.move) return
    const p = toDesign(ev)
    /* 命中区：刻度管及其左右（覆盖活塞、铜旋钮） */
    if (p.x < -345 || p.x > -130 || p.y < -20 || p.y > 200) return
    s.drag = true
    s.dragY0 = p.y
    s.dragL0 = s.L
    try { canvasRef.current.setPointerCapture(ev.pointerId) } catch { /* 忽略 */ }
    ev.preventDefault()
    bump()
  }

  function onMove(ev) {
    const s = S_.current
    if (!s.drag) return
    const p = toDesign(ev)
    const raw = s.dragL0 - (p.y - s.dragY0) / PX_PER_CM_D
    const snapped = Math.round(clamp(raw, BOYLE.LMin, BOYLE.L0) * 10) / 10
    if (Math.abs(snapped - s.L) > 1e-6) {
      s.L = snapped
      bump()
    }
    ev.preventDefault()
  }

  function onUp(ev) {
    const s = S_.current
    if (!s.drag) return
    s.drag = false
    /* 松手吸附到最近的读数位置（6 个停靠位之一），保证记录的每一组都能整读到 4.00 */
    let best = BOYLE.stops[0]
    for (const st of BOYLE.stops) {
      if (Math.abs(st - s.L) < Math.abs(best - s.L)) best = st
    }
    s.L = best
    try { canvasRef.current.releasePointerCapture(ev.pointerId) } catch { /* 忽略 */ }
    bump()
  }

  const s = S_.current
  const L = s.L
  const V = boyleV(L)
  const pShown = boyleP(L)
  const pV = boylePV(L)
  const moving = !!s.move
  const linkable = s.phase === 'collect' && s.rows.length >= 4 && !moving
  const recOk = canRecord()

  const primaryLabel = s.phase === 'linking'
    ? '连线作图中…'
    : s.phase === 'graphed'
      ? '↺ 重新做一次'
      : recOk
        ? `📌 记录第 ${s.rows.length + 1} 组数据`
        : linkable
          ? '📈 连线作图，得出结论'
          : L > BOYLE.LMin + 0.02
            ? '⬇ 先压缩一档，再记录'
            : '活塞已压到最短 → 连线作图'
  const primaryBusy = moving || s.phase === 'linking'
  const nextStop = BOYLE.stops.find(st => st < L - 0.02)
  const tipText = s.phase === 'linking'
    ? TIP.linking
    : s.phase === 'graphed'
      ? (s.mode === 'pv'
        ? '六组数据点都落在同一条双曲线上：pV = 4.00×10⁵ Pa·mL 保持不变。'
        : 'p–1/V 图像是一条过原点的直线：p 与 1/V 成正比，也就是 p 与 V 成反比。')
      : TIP.move

  return (
    <div className="nbgl" style={{ ...styles.wrap, ...(compact && portrait ? styles.wrapStack : null) }}>
      <div className="nbgl-canvas" style={{ ...styles.pane, ...(compact && portrait ? styles.paneStack : null) }}>
        <div style={styles.canvasWrap}>
          <canvas
            ref={canvasRef}
            style={{ ...styles.canvas, cursor: s.phase === 'collect' && !moving ? 'grab' : 'default' }}
            data-imgs={imgsReady}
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
              <div style={styles.title}>🧪 气体定律 · 自己动手</div>
              <div style={styles.sub}>探究等温情况下 p 与 V 的关系（玻意耳定律）</div>
            </div>
            <span style={styles.badge}>选择性必修三</span>
          </div>

          <div style={{ ...styles.readRow, ...(compact ? styles.readRowCompact : null) }}>
            <div style={styles.readCard}>
              <span>空气柱 V</span>
              <b style={{ color: '#1565C0', fontSize: 11 }}>{V.toFixed(1)} mL</b>
            </div>
            <div style={styles.readCard}>
              <span>压强 p</span>
              <b style={{ color: '#E65100', fontSize: 11 }}>{pShown.toFixed(2)}×10⁵ Pa</b>
            </div>
            <div style={styles.readCard}>
              <span>pV</span>
              <b style={{ color: '#2E7D32', fontSize: 11 }}>{pV.toFixed(2)}</b>
            </div>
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
                style={{ ...styles.ghost, ...((moving || s.phase !== 'collect' || nextStop === undefined) ? styles.primaryBusy : null) }}
                disabled={moving || s.phase !== 'collect' || nextStop === undefined}
                onClick={stepDown}
              >
                ⬇ 压缩一档{nextStop !== undefined ? `（→ ${nextStop.toFixed(1)} cm）` : ''}
              </button>
              <button type="button" style={{ ...styles.ghost, flex: '0 0 82px' }} onClick={reset}>↺ 重新开始</button>
            </div>
            <div style={styles.modeRow}>
              <span style={styles.modeLabel}>作图：</span>
              <button
                type="button"
                style={s.mode === 'pv' ? styles.modeOn : styles.modeBtn}
                onClick={() => setMode('pv')}
              >
                p–V 图
              </button>
              <button
                type="button"
                style={s.mode === 'pinv' ? styles.modeOn : styles.modeBtn}
                onClick={() => setMode('pinv')}
              >
                p–1/V 图
              </button>
              <span style={styles.modeHint}>{s.rows.length} / 6 组</span>
            </div>
          </div>

          <div style={styles.tip}>
            <b>当前：</b>{tipText}
            {s.phase === 'graphed' && (
              <>
                <br />
                <b style={{ color: '#2E7D32' }}>结论：</b>温度不变时，一定质量的气体压强与体积成反比 —
                pV = {BOYLE_C.toFixed(2)}×10⁵ Pa·mL（恒量），即 p₁V₁ = p₂V₂。
              </>
            )}
          </div>

          <Section title="观察要点" color="#2E7D32">
            <ul style={styles.ul}>
              <li>缓慢推拉活塞，让气体与外界充分热交换：温度保持 {ROOM_T_C} ℃（{BOYLE.T} K）不变。</li>
              <li>刻度管 S = 1 cm²：体积 V = 空气柱长 L × 1 cm²，由 0~4 cm 刻度直接读出。</li>
              <li>压力表量程 0~2.0×10⁵ Pa；活塞最多推到 2.0 cm（V = 2.0 mL，p = 2.00×10⁵ Pa 满量程）。</li>
              <li>每记一组先等指针稳定；至少记 5 组，再「连线作图」。</li>
              <li>p–V 图是双曲线的一支；换成 p–1/V 图是过原点的直线 → p 与 V 成反比。</li>
            </ul>
          </Section>

          <Section title="数据记录（p 单位：×10⁵ Pa）" color="#1565C0">
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>次数</th>
                  <th style={styles.th}>V / mL</th>
                  <th style={styles.th}>p</th>
                  <th style={styles.th}>pV</th>
                </tr>
              </thead>
              <tbody>
                {s.rows.length === 0 && (
                  <tr>
                    <td colSpan={4} style={{ ...styles.td, color: '#90A4AE', textAlign: 'center' }}>
                      还没有数据：拖动活塞或点「压缩一档」，再点「记录」({BOYLE_ROWS.length} 个读数位置)
                    </td>
                  </tr>
                )}
                {s.rows.map(r => (
                  <tr key={r.no}>
                    <td style={styles.td}>第 {r.no} 组</td>
                    <td style={styles.td}>{r.V.toFixed(1)}</td>
                    <td style={styles.td}>{r.p.toFixed(2)}</td>
                    <td style={{ ...styles.td, color: '#2E7D32', fontWeight: 700 }}>{r.pV.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div style={{ marginTop: 6, fontSize: 10.5, color: '#78909C' }}>
              {s.phase === 'graphed'
                ? `6 个位置全部量完：pV 都是 ${BOYLE_C.toFixed(2)}，在读数误差范围内是恒量。`
                : 'V = L×S = L×1 cm²；每一组都由当次的 V 与 p 现乘现算，不写死。'}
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
  paneStack: { flex: '0 0 auto', height: '44vh', minHeight: 260 },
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
  readRow: { display: 'grid', gridTemplateColumns: '1fr 1.15fr 0.8fr', gap: 6, marginBottom: 8 },
  readRowCompact: { gridTemplateColumns: '0.9fr 1.25fr 0.7fr' },
  readCard: { display: 'flex', flexDirection: 'column', gap: 2, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '6px 8px', fontSize: 10, color: '#78909C', minWidth: 0 },
  btnCol: { display: 'flex', flexDirection: 'column', gap: 6, marginTop: 6 },
  btnRow: { display: 'flex', gap: 6 },
  primary: { width: '100%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8, padding: '10px 8px', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' },
  primaryBusy: { opacity: 0.55, cursor: 'default' },
  ghost: { flex: '1 1 0', border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 8, padding: '8px 4px', fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap' },
  modeRow: { display: 'flex', alignItems: 'center', gap: 5, marginTop: 2 },
  modeLabel: { fontSize: 10.5, color: '#78909C' },
  modeBtn: { border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 999, padding: '4px 10px', fontSize: 10.5, cursor: 'pointer' },
  modeOn: { border: '1px solid #1565C0', background: '#E3F2FD', color: '#1565C0', borderRadius: 999, padding: '4px 10px', fontSize: 10.5, fontWeight: 700, cursor: 'pointer' },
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