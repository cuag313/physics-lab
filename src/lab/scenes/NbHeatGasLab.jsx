import { useEffect, useRef, useState } from 'react'
import { useCompactUI } from '../utils/compactUI'
import { chip } from './brownianRig'
import {
  CHARLES, GAYLUSSAC, CHARTS, ROOM_T_C, cToK, charlesP, charlesPT, charlesPoint,
  gayV, gayVT, gayL, gayPoint,
} from './gasLawModel'

/* NB 器材库实物素材：
 *   wb.png   = NB「SensorTempAndPascal」图集裁出的整套装置（铁架台 + 温度传感器 −10~200 ℃ + 压强传感器 0~700 kPa
 *              + 带塞试管（塞下插 NTC 探头）+ 空 250 mL 烧杯 + 石棉网 + 底盘），查理定律 1:1 使用
 *   lamp.png = NB「Bunsen」图集裁出的玻璃酒精灯（NB 无火焰帧，火焰自画） */
import wbPng from '../../assets/nb/gas/wb.png'
import lampPng from '../../assets/nb/gas/lamp.png'

/**
 * NbHeatGasLab — 「气体实验定律」自己动手 · 水浴加热类实验（查理 / 盖-吕萨克）
 *
 * 两套实验共用同一套 NB 装置像素坐标（wb.png 素材 px，671×1614），
 * 再用统一变换（AX, AY, K）落到 720×480 设计画布上，保证两个子实验的烧杯、石棉网、酒精灯、底盘完全同一比例。
 *
 * 查理（等容，variant='charles'）：
 *   · 装置 = wb.png 原图（带塞试管浸在烧杯水浴中，温度传感器 NTC 探头在试管内测气体温度，压强传感器经蓝管接试管内）
 *   · 烧杯里自画水（素材里是空杯）+ 压水色；两块 LCD 显示区写实时读数（旋转 −90°，与 NB 印字同向）
 *   · 酒精灯 lamp.png 放在石棉网正下方（火焰自画，只在加热中点燃），管内空气柱蓝染（体积不变）
 *   · 气体 p = p0·T/T0，p/T 恒量 → p–T 图（过原点直线，延长线虚线）
 *
 * 盖-吕萨克（等压，variant='gay'）：
 *   · NB 库里没有「玻璃筒 + 自由活塞」素材 → 按同一套像素坐标（烧杯 Ø256 px ↔ 250 mL 烧杯实物 Ø70 mm → 3.66 px/mm）
 *     自画写实玻璃：铁架台 + 石棉网 + 250 mL 烧杯水浴 + 竖直玻璃筒（S = 2.0 cm²，1 cm ↔ 29 px）
 *   · 玻璃筒内空气柱 L = 5.00 → 6.00 cm（V = 10.0 → 12.0 mL），轻活塞（金属圆片）自由滑动、始终浸在水面以下
 *   · 玻璃温度计（0~100 ℃，浸在水浴里）+ NB 酒精灯；p = p0 不变 → V–T 图（过原点直线）
 *
 * 物理自检：水浴 27 → 87 ℃（< 100 ℃，水不沸腾）；火焰只在「加热一档」动画期间点燃；撤火/结束后立刻熄灭；
 * 查理压强 100 → 120 kPa（压强传感器量程 700 kPa）；温度 27 → 87 ℃（温度传感器量程 −10~200 ℃）；
 * 白气（小水珠）只在 > 60 ℃ 出现；分子平均速率 ∝ √(T/300)。读数为热力学温度 T = t + 273 K。
 */

const DESIGN_W = 720
const DESIGN_H = 480

/* ---------- 器材定位（wb.png 素材像素坐标 671×1614） ---------- */
const K = 0.27
const AX = -345
const AY = -231
/* 盖-吕萨克没有两只高挂的传感器，装置只占烧杯以下那一段 → 用更大的比例（0.5）单独定位，
 * 坐标仍全部是同一套素材 px（烧杯、石棉网、酒精灯、底盘和查理实验一模一样） */
const GK = 0.50
const GX = -415
const GY = -610

/* 烧杯内腔（素材 px，由带网格放大图量得）：内壁 x 275 / 496，内底 y 1185，杯口 y ≈ 922 */
const WATER_L = 275
const WATER_R = 496
const WATER_B = 1185
const WATER_Y = { charles: 1008, gay: 975 }   // 水面（素材 px）：盖-吕萨克要没到活塞（L=6 cm 时活塞顶 993）

/* 酒精灯（lamp.png 131×132 → 素材空间放大 1.87 倍 ≈ 245 px 宽，底部 1592 落在底盘上） */
const LAMP = { x: 260, y: 1345, w: 131 * 1.87, h: 132 * 1.87 }
const FLAME = { cx: 380, y0: 1352, y1: 1238 }   // 灯芯顶 → 石棉网底面（素材 px）

/* 查理：wb.png 试管内腔 x 376..410（中心 393），塞底 y 978，管内底 1184；NTC 探头球心 (392,1127) r16 */
const CT = { cx: 393, l: 376, r: 410, gasTop: 978, gasBot: 1184 }

/* 盖-吕萨克（同样用素材 px，和烧杯同一把尺）：玻璃筒中心 384，内半宽 29（内宽 58 px ↔ S = 2 cm² → 29 px/cm） */
const GL = {
  cx: 384, hwIn: 29, hwOut: 34,
  mouth: 890,        // 筒口（高出杯口）
  y0: 1178,          // 筒内底 = 0 cm 刻线
  pxcm: 29,          // 1 cm ↔ 29 px（58 px × 29 px = 2 cm² ↔ 2 cm³ ✓）
  disc: 11,          // 轻活塞厚
}

/* 图表面板（设计坐标，与玻意耳实验一致） */
const PLOT = { x: -60, y: -173, w: 300, h: 265 }
const PANEL = { x: -96, y: -200, w: 356, h: 328 }

const FONT = '"PingFang SC","Microsoft YaHei",system-ui'

const e = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

/* 气体分子（固定散布，速度 ∝ √(T/300) 由时间解析求出，不存状态） */
const MOL = Array.from({ length: 12 }, (_, i) => {
  const h1 = Math.sin(i * 12.9898 + 2.7) * 43758.5453
  const h2 = Math.sin(i * 78.233 + 5.2) * 12543.123
  const u = h1 - Math.floor(h1)
  const v = h2 - Math.floor(h2)
  const a = i * 2.399963
  return { u, v, vx: Math.cos(a) * (32 + (i % 3) * 9), vy: Math.sin(a) * (30 + (i % 4) * 7) }
})

const TIP = {
  linking: '正在连线作图…',
}

export default function NbHeatGasLab({ variant = 'charles', active = true }) {
  const isC = variant === 'charles'
  const canvasRef = useRef(null)
  const animRef = useRef(null)
  const imgRef = useRef({})
  const [imgsReady, setImgsReady] = useState(0)
  const R_ = useRef({ k: 1, W: DESIGN_W, H: DESIGN_H, resize: null })
  const activeRef = useRef(active)
  activeRef.current = active
  const S_ = useRef({
    tc: CHARLES.t0,      // 水浴温度 ℃（连续值，加热动画中缓动；停在 6 个读数点上）
    rows: [],
    phase: 'collect',    // collect | linking | graphed
    linkT: 0,
    heat: null,          // { from, to, t, dur }
    clock: 0,
  })
  const compact = useCompactUI()
  const [portrait, setPortrait] = useState(() => typeof window !== 'undefined'
    && window.matchMedia('(orientation: portrait)').matches)
  const [, setUi] = useState(0)
  const bump = () => setUi(v => v + 1)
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

  /* 载入 NB 实物素材（查理用 wb + lamp；盖-吕萨克只用 lamp，装置自画） */
  useEffect(() => {
    const srcs = isC ? { wb: wbPng, lamp: lampPng } : { lamp: lampPng }
    let alive = true
    let loaded = 0
    Object.entries(srcs).forEach(([key, src]) => {
      const img = new Image()
      img.onload = () => { if (!alive) return; imgRef.current[key] = img; loaded += 1; setImgsReady(loaded) }
      img.onerror = () => { if (!alive) return; loaded += 1; setImgsReady(loaded) }
      img.src = src
    })
    return () => { alive = false }
  }, [isC])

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
      /* 被切到后台（display:none）时不跑时间线也不画，省电；切回来时 ResizeObserver 会重新量尺寸 */
      if (!activeRef.current) {
        animRef.current = requestAnimationFrame(loop)
        return
      }
      const s = S_.current
      s.clock = now / 1000
      step(dt)
      draw(ctx, R.current)
      const key = `${s.tc.toFixed(1)}|${s.rows.length}|${s.phase}|${s.heat ? 1 : 0}|${s.linkT > 0 ? 1 : 0}`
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
    if (s.heat) {
      const h = s.heat
      h.t += dt
      const u = Math.min(1, h.t / h.dur)
      s.tc = h.from + (h.to - h.from) * e(u)
      if (u >= 1) { s.tc = h.to; s.heat = null }   // 到温即撤火（火焰只在加热期间点燃）
    }
    if (s.phase === 'linking') {
      s.linkT += dt
      if (s.linkT >= 0.9) { s.linkT = 0.9; s.phase = 'graphed' }
    }
  }

  /* ================= 画布（素材空间内）的公用部件 ================= */

  /** 烧杯里的水：渐变水色 + 水面椭圆 + 受热暖色 + 浸在液体里的器材自然被压一层水色 */
  function drawWater(ctx, s) {
    const ySurf = WATER_Y[variant]
    const warm = clamp((s.tc - ROOM_T_C) / 60, 0, 1)
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(WATER_L, ySurf)
    ctx.lineTo(WATER_L + 1.5, WATER_B - 24)
    ctx.quadraticCurveTo(WATER_L + 2, WATER_B, WATER_L + 24, WATER_B)
    ctx.lineTo(WATER_R - 24, WATER_B)
    ctx.quadraticCurveTo(WATER_R - 2, WATER_B, WATER_R - 1.5, WATER_B - 24)
    ctx.lineTo(WATER_R, ySurf)
    ctx.closePath()
    const wg = ctx.createLinearGradient(0, ySurf, 0, WATER_B)
    wg.addColorStop(0, `rgba(126,192,222,${0.20 + 0.04 * warm})`)
    wg.addColorStop(1, `rgba(96,170,214,${0.30 + 0.04 * warm})`)
    ctx.fillStyle = wg
    ctx.fill()
    /* 受热后的暖色（很淡，只在有温差时叠加） */
    if (warm > 0.01) {
      ctx.fillStyle = `rgba(236,126,70,${0.03 + 0.08 * warm})`
      ctx.fill()
    }
    /* 左侧竖带高光 */
    ctx.save()
    ctx.clip()
    const hl = ctx.createLinearGradient(WATER_L, 0, WATER_L + 46, 0)
    hl.addColorStop(0, 'rgba(255,255,255,0)')
    hl.addColorStop(0.45, 'rgba(255,255,255,0.22)')
    hl.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = hl
    ctx.fillRect(WATER_L, ySurf, 46, WATER_B - ySurf)
    ctx.restore()
    /* 水面（椭圆）+ 波纹（加热时轻微起伏） */
    const cx = (WATER_L + WATER_R) / 2
    const rx = (WATER_R - WATER_L) / 2
    ctx.beginPath()
    ctx.ellipse(cx, ySurf, rx, 6.5, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(212,236,249,0.62)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.92)'
    ctx.lineWidth = 1.6
    ctx.stroke()
    ctx.beginPath()
    for (let i = 0; i <= 24; i++) {
      const u = i / 24
      const x = WATER_L + 16 + u * (WATER_R - WATER_L - 32)
      const amp = s.heat ? 1.3 : 0.35
      const y = ySurf + 2.5 + Math.sin(u * 15 + s.clock * (s.heat ? 5 : 1.4)) * amp * Math.sin(u * Math.PI)
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.strokeStyle = 'rgba(70,140,186,0.40)'
    ctx.lineWidth = 1.1
    ctx.stroke()
    ctx.restore()
  }

  /** 酒精灯（NB lamp.png）+ 火焰（只在加热动画期间点燃；尖触石棉网底） */
  function drawLamp(ctx, s, img) {
    if (img.lamp) ctx.drawImage(img.lamp, LAMP.x, LAMP.y, LAMP.w, LAMP.h)
    if (!s.heat) return
    const t = s.clock
    const flick = 1 + 0.05 * Math.sin(t * 21) + 0.03 * Math.sin(t * 13.3 + 1.1)
    const { cx, y0, y1 } = FLAME
    const h = (y0 - y1) * (0.94 + 0.06 * (s.heat.t / s.heat.dur))
    const apex = y0 - h * flick
    const halfW = 21 + 1.6 * Math.sin(t * 17)
    ctx.save()
    /* 外焰 */
    const og = ctx.createLinearGradient(0, apex, 0, y0)
    og.addColorStop(0, 'rgba(255,214,110,0.55)')
    og.addColorStop(0.28, 'rgba(255,150,44,0.88)')
    og.addColorStop(0.75, 'rgba(255,112,28,0.92)')
    og.addColorStop(1, 'rgba(120,170,255,0.85)')
    ctx.beginPath()
    ctx.moveTo(cx, apex)
    ctx.bezierCurveTo(cx + halfW * 0.55, y0 - h * 0.52, cx + halfW, y0 - h * 0.24, cx + halfW * 0.82, y0 - h * 0.08)
    ctx.quadraticCurveTo(cx, y0 + 3, cx - halfW * 0.82, y0 - h * 0.08)
    ctx.bezierCurveTo(cx - halfW, y0 - h * 0.24, cx - halfW * 0.55, y0 - h * 0.52, cx, apex)
    ctx.closePath()
    ctx.fillStyle = og
    ctx.fill()
    /* 内焰（亮芯） */
    const ig = ctx.createLinearGradient(0, apex + h * 0.28, 0, y0)
    ig.addColorStop(0, 'rgba(255,246,196,0)')
    ig.addColorStop(0.35, 'rgba(255,240,170,0.85)')
    ig.addColorStop(1, 'rgba(255,226,130,0.92)')
    ctx.beginPath()
    ctx.moveTo(cx, apex + h * 0.30)
    ctx.bezierCurveTo(cx + halfW * 0.34, y0 - h * 0.40, cx + halfW * 0.5, y0 - h * 0.16, cx + halfW * 0.42, y0 - h * 0.05)
    ctx.quadraticCurveTo(cx, y0, cx - halfW * 0.42, y0 - h * 0.05)
    ctx.bezierCurveTo(cx - halfW * 0.5, y0 - h * 0.16, cx - halfW * 0.34, y0 - h * 0.40, cx, apex + h * 0.30)
    ctx.closePath()
    ctx.fillStyle = ig
    ctx.fill()
    ctx.restore()
  }

  /** 白气（小水珠）：只在 > 60 ℃ 出现，从杯口向上飘散（素材空间）
   *  浅色背景上白气看不见 → 沿用 Tab1 的两遍描法：先描淡蓝灰轮廓，再描白芯 */
  function drawSteam(ctx, s) {
    const a = clamp((s.tc - 60) / 27, 0, 1) * 0.9
    if (a <= 0.01) return
    ctx.save()
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    const strands = [[296, 0, 74], [328, 1.7, 62], [442, 3.1, 70], [474, 4.4, 58]]
    for (const [wx, ph, len] of strands) {
      const path = () => {
        ctx.beginPath()
        for (let i = 0; i <= 16; i++) {
          const q = i / 16
          const X = wx + Math.sin(q * 7 + s.clock * 2.3 + ph) * (5 + q * 5) + Math.sin(s.clock * 1.1 + ph) * 3
          const Y = 916 - q * len
          if (i === 0) ctx.moveTo(X, Y)
          else ctx.lineTo(X, Y)
        }
      }
      path()
      ctx.strokeStyle = `rgba(146,184,208,${a * 0.55})`
      ctx.lineWidth = 11
      ctx.stroke()
      path()
      ctx.strokeStyle = `rgba(255,255,255,${a})`
      ctx.lineWidth = 6.5
      ctx.stroke()
    }
    ctx.restore()
  }

  /** 液晶数字（旋转 −90°，与 NB 印字方向一致） */
  function lcdText(ctx, rect, text, fs) {
    const [x, y, w, h] = rect
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, 7)
    ctx.fillStyle = '#D4E6F4'
    ctx.fill()
    ctx.strokeStyle = 'rgba(120,152,184,0.55)'
    ctx.lineWidth = 1.3
    ctx.stroke()
    ctx.translate(x + w / 2, y + h / 2)
    ctx.rotate(-Math.PI / 2)
    ctx.fillStyle = '#0F2C74'
    ctx.font = `800 ${fs}px ${FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, 0, 1)
    ctx.restore()
  }

  /* ---------------- 查理：NB wb.png 1:1 装置 ---------------- */
  function drawCharlesApparatus(ctx, s, img) {
    const pCont = CHARLES.p0 * cToK(s.tc) / CHARLES.T0
    const kPa = Math.round(pCont * 100)
    /* 接触阴影 */
    ctx.save()
    ctx.beginPath()
    ctx.ellipse(380, 1604, 300, 12, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(36,58,78,0.12)'
    ctx.fill()
    ctx.restore()

    if (img.wb) ctx.drawImage(img.wb, 0, 0, 671, 1614)

    /* 烧杯里的水（压住浸在水里的试管玻璃与 NTC 探头 →「浸液器材压一层水色」） */
    drawWater(ctx, s)

    /* 试管内空气柱（密封，V 不变）：塞底 → 管内底，蓝染 + 玻璃高光 */
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(CT.l, CT.gasTop, CT.r - CT.l, CT.gasBot - CT.gasTop, [0, 0, 15, 15])
    ctx.clip()
    const gg = ctx.createLinearGradient(CT.l, 0, CT.r, 0)
    gg.addColorStop(0, 'rgba(96,158,220,0.42)')
    gg.addColorStop(0.45, 'rgba(160,206,242,0.26)')
    gg.addColorStop(1, 'rgba(84,144,206,0.44)')
    ctx.fillStyle = gg
    ctx.fillRect(CT.l, CT.gasTop, CT.r - CT.l, CT.gasBot - CT.gasTop)
    ctx.fillStyle = 'rgba(255,255,255,0.36)'
    ctx.fillRect(CT.l + 6, CT.gasTop, 3.4, CT.gasBot - CT.gasTop)
    ctx.restore()

    /* 两块传感器 LCD 的示数 */
    lcdText(ctx, [458, 219, 60, 160], `${Math.round(s.tc)}℃`, 40)
    lcdText(ctx, [373, 550, 44, 162], `${kPa}kPa`, 27)

    /* 酒精灯 + 火焰（只在加热中点燃） */
    drawLamp(ctx, s, img)

    /* 白气（> 60 ℃） */
    drawSteam(ctx, s)
  }

  /* ---------------- 盖-吕萨克：自画写实装置（同一把素材 px 尺） ---------------- */
  function drawGayApparatus(ctx, s, img) {
    const tK = cToK(s.tc)
    const L = GAYLUSSAC.L0 * tK / GAYLUSSAC.T0                 // 连续值（cm），动画中平滑
    const faceY = GL.y0 - L * GL.pxcm                           // 活塞底面

    /* 1) 铁架台：竖杆 + 底盘（NB 同款深灰底盘，素材 px 位置 y 1490..1612） */
    ctx.save()
    ctx.beginPath()
    ctx.ellipse(340, 1610, 320, 12, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(30,44,58,0.16)'
    ctx.fill()
    ctx.restore()
    /* 底盘 */
    const baseG = ctx.createLinearGradient(0, 1490, 0, 1612)
    baseG.addColorStop(0, '#56616B')
    baseG.addColorStop(0.18, '#434D57')
    baseG.addColorStop(1, '#2C343C')
    ctx.beginPath()
    ctx.moveTo(86, 1490)
    ctx.lineTo(606, 1490)
    ctx.lineTo(652, 1512)
    ctx.lineTo(668, 1612)
    ctx.lineTo(4, 1612)
    ctx.lineTo(22, 1512)
    ctx.closePath()
    ctx.fillStyle = baseG
    ctx.fill()
    ctx.strokeStyle = 'rgba(20,26,32,0.6)'
    ctx.lineWidth = 1.6
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(22, 1512)
    ctx.lineTo(652, 1512)
    ctx.strokeStyle = 'rgba(190,206,220,0.35)'
    ctx.lineWidth = 1.6
    ctx.stroke()
    /* 竖杆 */
    const poleG = ctx.createLinearGradient(140, 0, 166, 0)
    poleG.addColorStop(0, '#7E8A94')
    poleG.addColorStop(0.35, '#E8EEF2')
    poleG.addColorStop(0.62, '#AEB9C1')
    poleG.addColorStop(1, '#6C7882')
    ctx.beginPath()
    ctx.roundRect(140, 44, 26, 1462, 5)
    ctx.fillStyle = poleG
    ctx.fill()
    ctx.strokeStyle = 'rgba(64,78,90,0.55)'
    ctx.lineWidth = 1.4
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(153, 48, 13, 5, 0, 0, Math.PI * 2)
    ctx.fillStyle = '#DCE4EA'
    ctx.fill()
    ctx.stroke()

    /* 2) 夹住玻璃筒的铁夹：横臂 + 夹环（画在玻璃筒后面） */
    const armG = ctx.createLinearGradient(0, 938, 0, 960)
    armG.addColorStop(0, '#DDE5EB')
    armG.addColorStop(0.5, '#98A5AE')
    armG.addColorStop(1, '#6E7B85')
    ctx.beginPath()
    ctx.roundRect(150, 938, 220, 22, 7)
    ctx.fillStyle = armG
    ctx.fill()
    ctx.strokeStyle = 'rgba(52,64,74,0.6)'
    ctx.lineWidth = 1.4
    ctx.stroke()
    /* 铁架杆上的固定旋钮 */
    ctx.beginPath()
    ctx.roundRect(120, 932, 46, 34, 6)
    ctx.fillStyle = '#3E4750'
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(143, 949, 9, 0, Math.PI * 2)
    ctx.fillStyle = '#252C33'
    ctx.fill()

    /* 3) 石棉网（x 185..575，y 1172..1234） */
    drawGauze(ctx)

    /* 4) 玻璃烧杯（外壁 262..508，杯口 y 928，内底 1186）：先画背壁淡色再画水，最后画前壁高光与口沿 */
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(262, 930)
    ctx.lineTo(266, 1168)
    ctx.quadraticCurveTo(268, 1192, 294, 1192)
    ctx.lineTo(478, 1192)
    ctx.quadraticCurveTo(502, 1192, 504, 1168)
    ctx.lineTo(508, 930)
    ctx.closePath()
    const glassFill = ctx.createLinearGradient(262, 0, 508, 0)
    glassFill.addColorStop(0, 'rgba(228,242,250,0.50)')
    glassFill.addColorStop(0.22, 'rgba(248,252,255,0.22)')
    glassFill.addColorStop(0.78, 'rgba(240,248,253,0.20)')
    glassFill.addColorStop(1, 'rgba(214,232,244,0.46)')
    ctx.fillStyle = glassFill
    ctx.fill()
    ctx.restore()

    /* 5) 水（压住玻璃筒浸在水里的那一段） */
    drawWater(ctx, s)

    /* 6) 玻璃筒 + 空气柱 + 轻活塞 + 刻度 */
    drawCylinder(ctx, s, faceY)

    /* 烧杯玻璃的前壁：口沿椭圆 + 两侧亮边 + 左侧倾倒嘴 + 外壁描边 */
    ctx.save()
    ctx.strokeStyle = 'rgba(96,120,136,0.62)'
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.moveTo(262, 931)
    ctx.lineTo(266, 1168)
    ctx.quadraticCurveTo(268, 1192, 294, 1192)
    ctx.lineTo(478, 1192)
    ctx.quadraticCurveTo(502, 1192, 504, 1168)
    ctx.lineTo(508, 931)
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(385, 930, 123, 11, 0, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(104,128,144,0.75)'
    ctx.lineWidth = 2.4
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(385, 930, 117, 8, 0, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'
    ctx.lineWidth = 1.4
    ctx.stroke()
    /* 前壁高光竖带 */
    const hlg = ctx.createLinearGradient(276, 0, 296, 0)
    hlg.addColorStop(0, 'rgba(255,255,255,0)')
    hlg.addColorStop(0.5, 'rgba(255,255,255,0.55)')
    hlg.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = hlg
    ctx.fillRect(276, 944, 20, 226)
    ctx.fillStyle = 'rgba(255,255,255,0.30)'
    ctx.fillRect(488, 944, 8, 226)
    /* 左侧倾倒嘴 */
    ctx.beginPath()
    ctx.moveTo(262, 930)
    ctx.quadraticCurveTo(238, 934, 232, 948)
    ctx.quadraticCurveTo(246, 944, 262, 942)
    ctx.strokeStyle = 'rgba(104,128,144,0.75)'
    ctx.lineWidth = 2.2
    ctx.stroke()
    ctx.restore()

    /* 7) 玻璃温度计（0~100 ℃，0 ℃ 在 y=1122，100 ℃ 在 y=902 → 2.2 px/℃）+ 铁夹臂 */
    drawGayThermometer(ctx, s)

    /* 8) 酒精灯 + 火焰 + 白气 */
    drawLamp(ctx, s, img)
    drawSteam(ctx, s)
  }

  function drawGauze(ctx) {
    /* 石棉网：上面一层银灰铁丝网（透视梯形），前面一条网边，中间白瓷片 */
    ctx.save()
    /* 顶面 */
    ctx.beginPath()
    ctx.moveTo(212, 1176)
    ctx.lineTo(548, 1176)
    ctx.lineTo(576, 1206)
    ctx.lineTo(186, 1206)
    ctx.closePath()
    const tg = ctx.createLinearGradient(0, 1176, 0, 1206)
    tg.addColorStop(0, '#C8D0D6')
    tg.addColorStop(1, '#8E99A2')
    ctx.fillStyle = tg
    ctx.fill()
    ctx.strokeStyle = 'rgba(50,60,68,0.55)'
    ctx.lineWidth = 1.2
    ctx.stroke()
    /* 网线（顶面） */
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(212, 1176)
    ctx.lineTo(548, 1176)
    ctx.lineTo(576, 1206)
    ctx.lineTo(186, 1206)
    ctx.closePath()
    ctx.clip()
    ctx.strokeStyle = 'rgba(52,62,70,0.42)'
    ctx.lineWidth = 1
    for (let i = 0; i <= 34; i++) {
      const x0 = 212 + i * 10
      ctx.beginPath()
      ctx.moveTo(x0, 1176)
      ctx.lineTo(x0 - 26 * 1.06, 1206)
      ctx.stroke()
    }
    for (let i = 1; i < 5; i++) {
      const y = 1176 + i * 6
      ctx.beginPath()
      ctx.moveTo(212 - i * 5, y)
      ctx.lineTo(548 + i * 5.5, y)
      ctx.stroke()
    }
    ctx.restore()
    /* 中间白瓷片（俯视椭圆） */
    ctx.beginPath()
    ctx.ellipse(382, 1190, 74, 13, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(236,230,216,0.92)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(120,112,96,0.5)'
    ctx.lineWidth = 1.2
    ctx.stroke()
    /* 前立面（金属包边） */
    const ff = ctx.createLinearGradient(0, 1206, 0, 1234)
    ff.addColorStop(0, '#78838D')
    ff.addColorStop(0.5, '#5C6771')
    ff.addColorStop(1, '#434C55')
    ctx.beginPath()
    ctx.roundRect(190, 1206, 382, 28, 3)
    ctx.fillStyle = ff
    ctx.fill()
    ctx.strokeStyle = 'rgba(30,36,42,0.6)'
    ctx.lineWidth = 1.2
    ctx.stroke()
    ctx.strokeStyle = 'rgba(210,220,228,0.45)'
    ctx.lineWidth = 1.2
    for (let i = 1; i < 32; i++) {
      const x = 190 + i * 12
      ctx.beginPath()
      ctx.moveTo(x, 1209)
      ctx.lineTo(x, 1231)
      ctx.stroke()
    }
    ctx.restore()
  }

  function drawCylinder(ctx, s, faceY) {
    const { cx, hwIn, hwOut, mouth, y0, pxcm, disc } = GL
    ctx.save()

    /* 玻璃筒整体（背壁淡青）：筒口 → 底部圆角 */
    ctx.beginPath()
    ctx.moveTo(cx - hwOut, mouth)
    ctx.lineTo(cx - hwOut, y0 + 5)
    ctx.quadraticCurveTo(cx - hwOut, y0 + 30, cx, y0 + 30)
    ctx.quadraticCurveTo(cx + hwOut, y0 + 30, cx + hwOut, y0 + 5)
    ctx.lineTo(cx + hwOut, mouth)
    ctx.closePath()
    const tg = ctx.createLinearGradient(cx - hwOut, 0, cx + hwOut, 0)
    tg.addColorStop(0, 'rgba(214,234,246,0.44)')
    tg.addColorStop(0.3, 'rgba(246,252,255,0.20)')
    tg.addColorStop(0.72, 'rgba(236,246,252,0.18)')
    tg.addColorStop(1, 'rgba(198,224,240,0.42)')
    ctx.fillStyle = tg
    ctx.fill()

    /* 空气柱（活塞底面 → 筒内底）：蓝染 + 高光 */
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(cx - hwIn, mouth, hwIn * 2, y0 - mouth, [4, 4, 22, 22])
    ctx.clip()
    const gg = ctx.createLinearGradient(cx - hwIn, 0, cx + hwIn, 0)
    gg.addColorStop(0, 'rgba(96,158,220,0.46)')
    gg.addColorStop(0.45, 'rgba(162,208,242,0.28)')
    gg.addColorStop(1, 'rgba(84,144,206,0.48)')
    ctx.fillStyle = gg
    ctx.fillRect(cx - hwIn, faceY, hwIn * 2, y0 - faceY + 6)
    ctx.fillStyle = 'rgba(255,255,255,0.38)'
    ctx.fillRect(cx - hwIn + 6, faceY, 3.6, y0 - faceY)
    ctx.restore()

    /* 轻活塞（自由滑动，无连杆）：金属圆片 + 两道密封线 + 顶部小凸台 */
    const pg = ctx.createLinearGradient(0, faceY - disc, 0, faceY)
    pg.addColorStop(0, '#F8FBFC')
    pg.addColorStop(0.45, '#C8D2D9')
    pg.addColorStop(1, '#8B969F')
    ctx.beginPath()
    ctx.roundRect(cx - hwIn + 1, faceY - disc, hwIn * 2 - 2, disc, 3.2)
    ctx.fillStyle = pg
    ctx.fill()
    ctx.strokeStyle = 'rgba(56,70,82,0.85)'
    ctx.lineWidth = 1.6
    ctx.stroke()
    ctx.strokeStyle = 'rgba(44,56,66,0.5)'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(cx - hwIn + 4, faceY - disc * 0.34)
    ctx.lineTo(cx + hwIn - 4, faceY - disc * 0.34)
    ctx.moveTo(cx - hwIn + 4, faceY - disc * 0.68)
    ctx.lineTo(cx + hwIn - 4, faceY - disc * 0.68)
    ctx.stroke()
    ctx.beginPath()
    ctx.roundRect(cx - 7, faceY - disc - 6.5, 14, 6.5, 2.4)
    ctx.fillStyle = '#B4C0C8'
    ctx.fill()
    ctx.stroke()

    /* 玻璃筒前壁：两侧亮边 + 外描边 */
    ctx.beginPath()
    ctx.moveTo(cx - hwOut, mouth)
    ctx.lineTo(cx - hwOut, y0 + 5)
    ctx.quadraticCurveTo(cx - hwOut, y0 + 30, cx, y0 + 30)
    ctx.quadraticCurveTo(cx + hwOut, y0 + 30, cx + hwOut, y0 + 5)
    ctx.lineTo(cx + hwOut, mouth)
    ctx.strokeStyle = 'rgba(84,108,124,0.72)'
    ctx.lineWidth = 2.2
    ctx.stroke()
    /* 竖条高光 */
    ctx.fillStyle = 'rgba(255,255,255,0.72)'
    ctx.fillRect(cx - hwOut + 3, mouth + 8, 3.6, y0 - mouth - 34)
    ctx.fillStyle = 'rgba(255,255,255,0.34)'
    ctx.fillRect(cx + hwOut - 8, mouth + 10, 2.6, y0 - mouth - 40)
    /* 筒口椭圆 */
    ctx.beginPath()
    ctx.ellipse(cx, mouth, hwOut, 6.5, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(214,236,248,0.35)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(84,108,124,0.8)'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(cx, mouth, hwIn, 4.4, 0, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(150,178,196,0.65)'
    ctx.lineWidth = 1.2
    ctx.stroke()

    /* 刻度（左侧，0 在筒内底 y0，每 0.5 cm 短刻线、每 1 cm 长刻线 + 数字） */
    ctx.strokeStyle = '#2F4654'
    ctx.fillStyle = '#2F4654'
    ctx.textAlign = 'right'
    ctx.textBaseline = 'middle'
    for (let half = 0; half <= 14; half++) {
      const y = y0 - half * (pxcm / 2)
      const major = half % 2 === 0
      ctx.beginPath()
      ctx.lineWidth = major ? 2.2 : 1.3
      ctx.moveTo(cx - hwOut - 2, y)
      ctx.lineTo(cx - hwOut - (major ? 15 : 8), y)
      ctx.stroke()
      if (major) {
        ctx.font = `800 24px ${FONT}`
        ctx.fillText(String(half / 2), cx - hwOut - 20, y + 0.5)
      }
    }
    ctx.font = `800 22px ${FONT}`
    ctx.fillText('cm', cx - hwOut - 8, y0 - 7 * pxcm - 30)
    ctx.restore()
  }

  function drawGayThermometer(ctx, s) {
    const tx = 462
    const top = 836                       // 温度计顶（高出杯口；夹臂抬到玻璃筒口 890 以上，不横穿筒口）
    const y0C = 1122                      // 0 ℃ 刻线
    const pxC = 2.2                       // 素材 px / ℃（100 ℃ 在 902）
    const yT = y0C - s.tc * pxC
    const bulbY = 1152
    ctx.save()
    /* 铁夹臂（从竖杆到温度计，y 846..864） */
    const armG = ctx.createLinearGradient(0, 846, 0, 864)
    armG.addColorStop(0, '#DDE5EB')
    armG.addColorStop(0.5, '#98A5AE')
    armG.addColorStop(1, '#6E7B85')
    ctx.beginPath()
    ctx.roundRect(150, 846, 300, 18, 6)
    ctx.fillStyle = armG
    ctx.fill()
    ctx.strokeStyle = 'rgba(52,64,74,0.6)'
    ctx.lineWidth = 1.3
    ctx.stroke()
    ctx.beginPath()
    ctx.roundRect(120, 840, 46, 30, 6)
    ctx.fillStyle = '#3E4750'
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(143, 855, 8, 0, Math.PI * 2)
    ctx.fillStyle = '#252C33'
    ctx.fill()

    /* 玻璃管身 */
    ctx.beginPath()
    ctx.roundRect(tx - 5.5, top, 11, bulbY - top + 4, 5)
    ctx.fillStyle = 'rgba(242,250,255,0.88)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(84,108,124,0.75)'
    ctx.lineWidth = 1.6
    ctx.stroke()
    /* 毛细管 + 酒精柱 */
    ctx.fillStyle = 'rgba(255,255,255,0.9)'
    ctx.fillRect(tx - 2, top + 8, 4, bulbY - top - 12)
    ctx.fillStyle = '#D32F2F'
    ctx.fillRect(tx - 2, yT, 4, bulbY - yT + 4)
    /* 液泡 */
    ctx.beginPath()
    ctx.arc(tx, bulbY + 6, 9.5, 0, Math.PI * 2)
    ctx.fillStyle = '#D32F2F'
    ctx.fill()
    ctx.strokeStyle = 'rgba(120,26,26,0.7)'
    ctx.lineWidth = 1.2
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(tx - 3, bulbY + 2.5, 2.6, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255,255,255,0.65)'
    ctx.fill()
    /* 刻度（右侧，每 10 ℃ 一线，每 20 ℃ 标数字） */
    ctx.strokeStyle = '#2F4654'
    ctx.fillStyle = '#2F4654'
    ctx.font = `800 21px ${FONT}`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    for (let c = 0; c <= 100; c += 10) {
      const y = y0C - c * pxC
      const major = c % 20 === 0
      ctx.beginPath()
      ctx.lineWidth = major ? 1.8 : 1.1
      ctx.moveTo(tx + 5.5, y)
      ctx.lineTo(tx + 5.5 + (major ? 10 : 6), y)
      ctx.stroke()
      if (major) ctx.fillText(String(c), tx + 21, y + 0.5)
    }
    ctx.font = `800 21px ${FONT}`
    ctx.fillText('℃', tx + 21, y0C - 100 * pxC - 18)
    /* 夹住温度计的夹口（画在管身前面） */
    ctx.beginPath()
    ctx.roundRect(tx - 12, 842, 24, 22, 5)
    ctx.fillStyle = '#4A545E'
    ctx.fill()
    ctx.strokeStyle = 'rgba(28,36,44,0.7)'
    ctx.lineWidth = 1.3
    ctx.stroke()
    ctx.restore()
  }

  /* ---------------- 图表（p–T / V–T，过原点直线 + 延长线虚线） ---------------- */
  function drawChart(ctx, s) {
    const cfg = isC ? CHARTS.charlesPT : CHARTS.gayVT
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
    for (const tx of cfg.xTicks) ctx.fillText(String(tx), toX(tx), y + h + 13)
    ctx.textAlign = 'right'
    for (const ty of cfg.yTicks) ctx.fillText(String(ty), x - 5, toY(ty) + 3.2)
    /* 原点 O */
    ctx.font = `italic 700 9.5px ${FONT}`
    ctx.fillStyle = '#546E7A'
    ctx.textAlign = 'right'
    ctx.fillText('O', x - 5, y + h + 13)

    /* 已记录的数据点：先画全部圆点，再统一写序号（序号写在点的右下方、偏离图线，
       避免相邻点挨得太近时后画的圆点把前一个序号盖掉——T 300~360 K 六点只占约 45×35 px） */
    ctx.font = `700 8.4px ${FONT}`
    const pts = s.rows.map(r => (isC ? charlesPoint(r) : gayPoint(r)))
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
    ctx.textAlign = 'left'
    pts.forEach((pt, i) => {
      ctx.fillText(String(i + 1), toX(pt.x) + 4.6, toY(pt.y) + 10.2)
    })

    /* 连线作图：数据段（T 300→360 实线）+ 反向延长到原点的虚线 */
    if (s.phase === 'linking' || s.phase === 'graphed') {
      const prog = s.phase === 'graphed' ? 1 : e(clamp(s.linkT / 0.9, 0, 1))
      const tData0 = CHARLES.T0
      const tEnd = 372
      const cur = tEnd * prog
      const dashEnd = Math.min(cur, tData0)
      ctx.beginPath()
      ctx.moveTo(toX(0), toY(0))
      ctx.lineTo(toX(dashEnd), toY(cfg.curve(dashEnd)))
      ctx.setLineDash([5, 4])
      ctx.strokeStyle = 'rgba(33,150,243,0.75)'
      ctx.lineWidth = 1.8
      ctx.stroke()
      ctx.setLineDash([])
      if (cur > tData0) {
        ctx.beginPath()
        const N = 24
        for (let i = 0; i <= N; i++) {
          const T = tData0 + (cur - tData0) * (i / N)
          const X = toX(T)
          const Y = toY(cfg.curve(T))
          if (i === 0) ctx.moveTo(X, Y)
          else ctx.lineTo(X, Y)
        }
        ctx.strokeStyle = '#1565C0'
        ctx.lineWidth = 2.2
        ctx.stroke()
      }
      if (s.phase === 'graphed') {
        ctx.fillStyle = '#2E7D32'
        ctx.font = `800 9.6px ${FONT}`
        ctx.textAlign = 'right'
        ctx.fillText(cfg.note, PANEL.x + PANEL.w - 10, PANEL.y + 17)
      }
    }
    ctx.restore()
  }

  /* ---------------- 微观示意（设计坐标） ---------------- */
  function drawMicro(ctx, s) {
    const cx = 304
    const top = -112
    const bot = 24
    const halfW = 27
    const t = s.clock
    const f = Math.sqrt(cToK(s.tc) / CHARLES.T0)          // 分子平均速率 ∝ √T
    const boxTop = isC ? top : top + 28                    // 等压：给活塞杆与手柄留位置
    const boxH = bot - boxTop
    const V0 = GAYLUSSAC.V0
    const Vmax = GAYLUSSAC.V0 * (CHARLES.T0 + 60) / CHARLES.T0
    const vCur = V0 * cToK(s.tc) / CHARLES.T0
    const gasH = isC ? boxH : (vCur / (Vmax + 1.2)) * boxH
    const gTop = bot - gasH

    ctx.save()
    /* 外壁 */
    ctx.beginPath()
    ctx.roundRect(cx - halfW - 4, boxTop - 6, halfW * 2 + 8, boxH + 12, [0, 0, 6, 6])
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
    /* 活塞：等容 = 固定不动（画在顶端）；等压 = 随体积上下浮动，带杆和手柄 */
    ctx.fillStyle = '#90a4ae'
    ctx.fillRect(cx - halfW - 2, gTop - 6, halfW * 2 + 4, 6)
    ctx.strokeStyle = '#546e7a'
    ctx.lineWidth = 0.9
    ctx.strokeRect(cx - halfW - 2, gTop - 6, halfW * 2 + 4, 6)
    if (!isC) {
      ctx.beginPath()
      ctx.moveTo(cx, gTop - 6)
      ctx.lineTo(cx, boxTop - 20)
      ctx.strokeStyle = '#78909c'
      ctx.lineWidth = 3
      ctx.stroke()
      ctx.beginPath()
      ctx.roundRect(cx - 12, boxTop - 25, 24, 6, 2)
      ctx.fillStyle = '#b0bec5'
      ctx.fill()
      ctx.stroke()
    }
    /* 分子：解析反射，速度 ∝ √(T/300) */
    const spanX = halfW * 2 - 10
    const spanY = Math.max(10, gasH - 10)
    for (let i = 0; i < MOL.length; i++) {
      const m = MOL[i]
      const px = m.u * spanX + m.vx * f * t
      const py = m.v * spanY + m.vy * f * t
      const fx = ((px % (2 * spanX)) + 2 * spanX) % (2 * spanX)
      const fy = ((py % (2 * spanY)) + 2 * spanY) % (2 * spanY)
      const X = cx - spanX / 2 + (fx > spanX ? 2 * spanX - fx : fx)
      const Y = gTop + 5 + (fy > spanY ? 2 * spanY - fy : fy)
      ctx.beginPath()
      ctx.arc(X, Y, 2.1, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(25,90,150,0.85)'
      ctx.fill()
    }
    /* 等容：器壁撞击箭头（闪得越来越快）；等压：活塞向上的浮动箭头 */
    if (isC) {
      for (let i = 0; i < 3; i++) {
        const a = 0.32 + 0.36 * Math.abs(Math.sin(t * 6 * f + i * 2.1))
        ctx.beginPath()
        ctx.moveTo(cx - 16 + i * 16, bot - 1)
        ctx.lineTo(cx - 16 + i * 16, bot - 7)
        ctx.strokeStyle = `rgba(230,81,0,${a})`
        ctx.lineWidth = 1.4
        ctx.stroke()
      }
      for (let i = 0; i < 2; i++) {
        const a = 0.28 + 0.34 * Math.abs(Math.sin(t * 6 * f + i * 2.6 + 1))
        const yy = boxTop + 20 + i * 30
        ctx.beginPath()
        ctx.moveTo(cx + halfW - 8 - i * 10, yy)
        ctx.lineTo(cx + halfW - 2 - i * 10, yy)
        ctx.strokeStyle = `rgba(230,81,0,${a})`
        ctx.lineWidth = 1.3
        ctx.stroke()
      }
    } else {
      const a = 0.5 + 0.4 * Math.sin(t * 5)
      ctx.beginPath()
      ctx.moveTo(cx + halfW + 10, bot - 6)
      ctx.lineTo(cx + halfW + 10, gTop + 4)
      ctx.strokeStyle = `rgba(230,81,0,${Math.max(0.15, a)})`
      ctx.lineWidth = 1.6
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(cx + halfW + 6.6, gTop + 9)
      ctx.lineTo(cx + halfW + 10, gTop + 3)
      ctx.lineTo(cx + halfW + 13.4, gTop + 9)
      ctx.stroke()
    }
    ctx.restore()

    ctx.fillStyle = '#546e7a'
    ctx.font = `700 9.5px ${FONT}`
    ctx.textAlign = 'center'
    ctx.fillText('微观示意', cx, isC ? top - 34 : top - 18)
    ctx.font = `600 8.6px ${FONT}`
    ctx.fillText(`T 升高 → 分子运动加剧`, cx, bot + 20)
    ctx.fillText(isC ? '撞击器壁更频繁、更猛' : '活塞被顶得更高', cx, bot + 33)
    ctx.fillText(isC ? '→ 压强 p 变大' : '→ 体积 V 变大（p 不变）', cx, bot + 46)
  }

  /* ---------------- 整帧 ---------------- */
  function stopIndexOf(tc) {
    return CHARLES.tempsC.findIndex(v => Math.abs(v - tc) < 0.06)
  }
  function nextTempOf(tc) {
    return CHARLES.tempsC.find(v => v > tc + 0.3)
  }
  function canRecord() {
    const s = S_.current
    if (s.heat || s.phase !== 'collect') return false
    const idx = stopIndexOf(s.tc)
    if (idx < 0) return false
    return !s.rows.some(r => r.t === CHARLES.tempsC[idx])
  }

  function tipOf(s) {
    if (s.phase === 'linking') return TIP.linking
    if (s.phase === 'graphed') {
      return isC
        ? 'p–T 图线是一条过原点的直线（虚线延长指向原点）→ p 与 T 成正比：p/T = 333 Pa/K'
        : 'V–T 图线是一条过原点的直线（虚线延长指向原点）→ V 与 T 成正比：V/T = 0.0333 mL/K'
    }
    if (s.heat) return `正在水浴加热：${s.tc.toFixed(0)} → ${s.heat.to.toFixed(0)} ℃（火焰加热中，温度升高）`
    const idx = stopIndexOf(s.tc)
    if (idx >= 0 && canRecord()) {
      return `水浴 ${s.tc.toFixed(0)} ℃（T = ${Math.round(cToK(s.tc))} K）：读数已稳定 → 点「记录第 ${s.rows.length + 1} 组数据」`
    }
    if (idx >= 0) {
      const nt = nextTempOf(s.tc)
      return nt === undefined
        ? `6 个温度点都记完了 → 点「连线作图，得出结论」`
        : `${s.tc.toFixed(0)} ℃ 这组已记录 → 点「加热一档」升到 ${nt} ℃，稳定后再记`
    }
    if (s.rows.length >= 4) return `已记 ${s.rows.length} 组 → 点「连线作图，得出结论」（建议把 6 组记满）`
    return isC
      ? '初始状态：水浴 27 ℃，压强传感器读数 100 kPa（= 1.00×10⁵ Pa）→ 点「记录第 1 组数据」'
      : '初始状态：水浴 27 ℃，空气柱长 5.00 cm、V = 10.0 mL → 点「记录第 1 组数据」'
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

    /* 器材（在素材 px 空间里画；盖-吕萨克用 GK/GX/GY 单独定位） */
    ctx.save()
    if (isC) { ctx.translate(AX, AY); ctx.scale(K, K) } else { ctx.translate(GX, GY); ctx.scale(GK, GK) }
    if (isC) drawCharlesApparatus(ctx, s, img)
    else drawGayApparatus(ctx, s, img)
    ctx.restore()

    drawChart(ctx, s)
    drawMicro(ctx, s)

    /* 图上方的两行说明 */
    const tK = Math.round(cToK(s.tc))
    ctx.save()
    ctx.fillStyle = '#1565C0'
    ctx.font = `700 10px ${FONT}`
    ctx.textAlign = 'left'
    if (isC) {
      ctx.fillText(`等容：试管密封，管内空气 V = ${CHARLES.V.toFixed(1)} mL 保持不变`, -142, -219)
      ctx.fillStyle = '#607D8B'
      ctx.font = `600 9.2px ${FONT}`
      ctx.fillText(`水浴 ${s.tc.toFixed(0)} ℃（T = ${tK} K）· 温度传感器 −10~200 ℃ · 压强传感器 0~700 kPa`, -142, -205)
    } else {
      const Lc = GAYLUSSAC.L0 * cToK(s.tc) / GAYLUSSAC.T0
      const Vc = Lc * GAYLUSSAC.S
      ctx.fillText(`空气柱 L = ${Lc.toFixed(2)} cm（S = ${GAYLUSSAC.S.toFixed(1)} cm² → V = ${Vc.toFixed(1)} mL）`, -142, -219)
      ctx.fillStyle = '#607D8B'
      ctx.font = `600 9.2px ${FONT}`
      ctx.fillText(`等压：轻活塞自由滑动，p = p₀ = 1.00×10⁵ Pa 不变 · 水浴 ${s.tc.toFixed(0)} ℃（T = ${tK} K）`, -142, -205)
    }
    ctx.restore()

    chip(ctx, -10, 224, 640, 24, tipOf(s), { fs: 10.2 })

    ctx.restore()
  }

  /* ---------------- 交互 ---------------- */
  function record() {
    const s = S_.current
    if (!canRecord()) return
    const t = CHARLES.tempsC[stopIndexOf(s.tc)]
    if (isC) {
      s.rows.push({ no: s.rows.length + 1, t, T: cToK(t), p: charlesP(t), pT: charlesPT(t) })
    } else {
      s.rows.push({ no: s.rows.length + 1, t, T: cToK(t), V: gayV(t), VT: gayVT(t), L: gayL(t) })
    }
    bump()
  }

  function heatNext() {
    const s = S_.current
    if (s.heat || s.phase !== 'collect') return
    const next = nextTempOf(s.tc)
    if (next === undefined) return
    s.heat = { from: s.tc, to: next, t: 0, dur: 1.05 }
    bump()
  }

  function startLink() {
    const s = S_.current
    if (s.phase !== 'collect' || s.rows.length < 4 || s.heat) return
    s.phase = 'linking'
    s.linkT = 0
    bump()
  }

  function reset() {
    const s = S_.current
    s.tc = CHARLES.t0
    s.rows = []
    s.phase = 'collect'
    s.linkT = 0
    s.heat = null
    bump()
  }

  function primary() {
    const s = S_.current
    if (s.phase === 'graphed') { reset(); return }
    if (s.phase === 'linking' || s.heat) return
    if (canRecord()) { record(); return }
    if (s.rows.length >= 4) { startLink(); return }
    if (nextTempOf(s.tc) !== undefined) { heatNext(); return }
    bump()
  }

  function toDesign(ev) {
    const canvas = canvasRef.current
    const rect = canvas.getBoundingClientRect()
    const k = R_.current.k || 1
    return {
      x: (ev.clientX - rect.left) / k - R_.current.W * 0.5,
      y: (ev.clientY - rect.top) / k - R_.current.H * 0.5,
    }
  }

  /* 玻璃酒精灯也可直接点：点灯 = 加热一档（只在可加热时） */
  const APP_T = isC ? { x: AX, y: AY, k: K } : { x: GX, y: GY, k: GK }
  const LAMP_HIT = {
    x0: APP_T.x + (LAMP.x - 10) * APP_T.k, x1: APP_T.x + (LAMP.x + LAMP.w + 10) * APP_T.k,
    y0: APP_T.y + (LAMP.y - 130) * APP_T.k, y1: APP_T.y + (LAMP.y + LAMP.h + 4) * APP_T.k,
  }
  function onDown(ev) {
    const s = S_.current
    if (s.phase !== 'collect' || s.heat) return
    const p = toDesign(ev)
    if (p.x >= LAMP_HIT.x0 && p.x <= LAMP_HIT.x1 && p.y >= LAMP_HIT.y0 && p.y <= LAMP_HIT.y1) {
      heatNext()
      ev.preventDefault()
    }
  }

  /* ---------------- render ---------------- */
  const s = S_.current
  const tc = s.tc
  const heating = !!s.heat
  const recOk = canRecord()
  const nextT = nextTempOf(tc)
  const linkable = s.phase === 'collect' && s.rows.length >= 4 && !heating

  const cards = isC
    ? [
      { label: '温度 t', value: `${tc.toFixed(0)} ℃`, color: '#1565C0' },
      { label: '压强 p', value: `${charlesP(tc).toFixed(2)}×10⁵ Pa`, color: '#E65100' },
      { label: 'p/T', value: `${charlesPT(tc)} Pa/K`, color: '#2E7D32' },
    ]
    : [
      { label: '温度 t', value: `${tc.toFixed(0)} ℃`, color: '#1565C0' },
      { label: '体积 V', value: `${gayV(tc).toFixed(1)} mL`, color: '#E65100' },
      { label: 'V/T', value: `${gayVT(tc).toFixed(4)} mL/K`, color: '#2E7D32' },
    ]

  const primaryLabel = s.phase === 'linking'
    ? '连线作图中…'
    : s.phase === 'graphed'
      ? '↺ 重新做一次'
      : recOk
        ? `📌 记录第 ${s.rows.length + 1} 组数据`
        : linkable
          ? '📈 连线作图，得出结论'
          : nextT !== undefined
            ? `🔥 先加热一档（→ ${nextT} ℃），再记录`
            : '已到 87 ℃ → 连线作图'
  const primaryBusy = heating || s.phase === 'linking'

  return (
    <div className="nbgl" style={{ ...styles.wrap, ...(compact && portrait ? styles.wrapStack : null) }}>
      <div className="nbgl-canvas" style={{ ...styles.pane, ...(compact && portrait ? styles.paneStack : null) }}>
        <div style={styles.canvasWrap}>
          <canvas
            ref={canvasRef}
            style={{ ...styles.canvas, cursor: s.phase === 'collect' && !heating && nextT !== undefined ? 'pointer' : 'default' }}
            data-imgs={imgsReady}
            onPointerDown={onDown}
          />
        </div>
      </div>

      <aside style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
        <div style={styles.sideScroll}>
          <div style={styles.head}>
            <div>
              <div style={styles.title}>🧪 气体定律 · 自己动手</div>
              <div style={styles.sub}>
                {isC ? '探究等容情况下 p 与 T 的关系（查理定律）' : '探究等压情况下 V 与 T 的关系（盖-吕萨克定律）'}
              </div>
            </div>
            <span style={styles.badge}>选择性必修三</span>
          </div>

          <div style={{ ...styles.readRow, ...(compact ? styles.readRowCompact : null) }}>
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
                style={{ ...styles.ghost, ...((heating || s.phase !== 'collect' || nextT === undefined) ? styles.primaryBusy : null) }}
                disabled={heating || s.phase !== 'collect' || nextT === undefined}
                onClick={heatNext}
              >
                {heating
                  ? `🔥 加热中（→ ${s.heat.to} ℃）`
                  : `🔥 加热一档${nextT !== undefined ? `（→ ${nextT} ℃）` : ''}`}
              </button>
              <button type="button" style={{ ...styles.ghost, flex: '0 0 82px' }} onClick={reset}>↺ 重新开始</button>
            </div>
            <div style={styles.modeRow}>
              <span style={styles.modeLabel}>作图：</span>
              <span style={styles.modeOn}>{isC ? 'p–T 图' : 'V–T 图'}</span>
              <span style={styles.modeLabel}>{isC ? 'p 与热力学温度 T 成正比' : 'V 与热力学温度 T 成正比'}</span>
              <span style={styles.modeHint}>{s.rows.length} / 6 组</span>
            </div>
          </div>

          <div style={styles.tip}>
            <b>当前：</b>{tipOf(s)}
            {s.phase === 'graphed' && (
              <>
                <br />
                {isC ? (
                  <><b style={{ color: '#2E7D32' }}>结论：</b>体积不变时，一定质量的气体压强与热力学温度成正比 —
                    p/T = 333 Pa/K（恒量），即 p₁/T₁ = p₂/T₂。</>
                ) : (
                  <><b style={{ color: '#2E7D32' }}>结论：</b>压强不变时，一定质量的气体体积与热力学温度成正比 —
                    V/T = 0.0333 mL/K（恒量），即 V₁/T₁ = V₂/T₂。</>
                )}
              </>
            )}
          </div>

          <Section title="观察要点" color="#2E7D32">
            {isC ? (
              <ul style={styles.ul}>
                <li>试管用橡胶塞密封，管内空气 V = {CHARLES.V.toFixed(1)} mL 保持不变（等容）。</li>
                <li>水浴加热：NTC 探头在试管内，温度传感器（−10~200 ℃）示数就是气体温度。</li>
                <li>压强传感器量程 0~700 kPa：27 ℃ 时 100 kPa，加热到 87 ℃ 时 120 kPa（1.20×10⁵ Pa）。</li>
                <li>水浴只升到 87 ℃（＜100 ℃，水不沸腾）；火焰只在「加热一档」时点燃，到温即熄。</li>
                <li>温度必须用热力学温度 T = t + 273 K（27 ℃ → 300 K，87 ℃ → 360 K）：p–T 图是过原点的直线。</li>
              </ul>
            ) : (
              <ul style={styles.ul}>
                <li>玻璃筒横截面积 S = {GAYLUSSAC.S.toFixed(1)} cm²：V = 空气柱长 L × 2.0 cm²，由筒壁刻度读出。</li>
                <li>轻活塞与大气相通、可自由滑动 → 气体压强始终等于大气压 p = 1.00×10⁵ Pa（等压）。</li>
                <li>水浴缓慢升温 27 → 87 ℃（＜100 ℃，水不沸腾），气体浸在水浴中，温度与水浴相同。</li>
                <li>空气柱 5.00 → 6.00 cm：V 从 10.0 mL 增到 12.0 mL，活塞始终在水面以下。</li>
                <li>温度用热力学温度 T = t + 273 K：V–T 图是过原点的直线 → V 与 T 成正比。</li>
              </ul>
            )}
          </Section>

          <Section title={isC ? '数据记录（p 单位：×10⁵ Pa）' : '数据记录（V 单位：mL）'} color="#1565C0">
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>次数</th>
                  <th style={styles.th}>t / ℃</th>
                  <th style={styles.th}>T / K</th>
                  {isC ? (
                    <><th style={styles.th}>p</th><th style={styles.th}>p/T</th></>
                  ) : (
                    <><th style={styles.th}>V</th><th style={styles.th}>V/T</th></>
                  )}
                </tr>
              </thead>
              <tbody>
                {s.rows.length === 0 && (
                  <tr>
                    <td colSpan={5} style={{ ...styles.td, color: '#90A4AE', textAlign: 'center' }}>
                      还没有数据：点「加热一档」升到下一个温度，稳定后再点「记录」（共 {CHARLES.tempsC.length} 个温度点）
                    </td>
                  </tr>
                )}
                {s.rows.map(r => (
                  <tr key={r.no}>
                    <td style={styles.td}>第 {r.no} 组</td>
                    <td style={styles.td}>{r.t}</td>
                    <td style={styles.td}>{r.T}</td>
                    {isC ? (
                      <>
                        <td style={styles.td}>{r.p.toFixed(2)}</td>
                        <td style={{ ...styles.td, color: '#2E7D32', fontWeight: 700 }}>{r.pT}</td>
                      </>
                    ) : (
                      <>
                        <td style={styles.td}>{r.V.toFixed(1)}</td>
                        <td style={{ ...styles.td, color: '#2E7D32', fontWeight: 700 }}>{r.VT.toFixed(4)}</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            <div style={{ marginTop: 6, fontSize: 10.5, color: '#78909C' }}>
              {isC
                ? 'T = t + 273 K；p/T 由当次 p 与 T 现算（取整 Pa/K），6 组都是 333 —— 恒量。'
                : 'T = t + 273 K；V = L×S = L×2.0 cm²，V/T 保留四位有效数字，6 组都是 0.0333 —— 恒量。'}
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
  readRow: { display: 'grid', gridTemplateColumns: '0.8fr 1.2fr 1.05fr', gap: 6, marginBottom: 8 },
  readRowCompact: { gridTemplateColumns: '0.72fr 1.2fr 1.08fr' },
  readCard: { display: 'flex', flexDirection: 'column', gap: 2, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '6px 8px', fontSize: 10, color: '#78909C', minWidth: 0 },
  btnCol: { display: 'flex', flexDirection: 'column', gap: 6, marginTop: 6 },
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