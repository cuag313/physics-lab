import { useState, useRef, useEffect } from 'react'
import SceneShell from '../ui/SceneShell'
import { useCompactUI } from '../utils/compactUI'
import { THERMAL_LESSONS, THERMAL_HANDS_ON } from './thermalLessons'
import NbHeatLab from './NbHeatLab'

/**
 * SpecificHeatScene — 探究不同物质吸热能力
 *
 * ① 控制变量  — 相同的烧杯、相同的酒精灯、质量相等的水和食用油
 * ② 加热相同时间比升温 — 油的温度升得更快
 * ③ 升高相同温度比加热时间 — 水要的时间更长，吸热能力更强
 */
const LESSON = THERMAL_LESSONS.specificHeat
const DESIGN_H = 360
const STEPS = [{ short: '① 控制变量' }, { short: '② 同时间比升温' }, { short: '③ 同升温比时间' }]

const STEP_GUIDE = {
  0: ['取两只相同的烧杯，分别装入质量相等的水和食用油（各 100 g）。', '用两盏相同规格的酒精灯（或同一个加热器），保证供热快慢相同。', '两杯液体的初温相同，都从 20 ℃ 开始。', '控制变量：只让“物质的种类”不同，其余条件全部相同。'],
  1: ['同时点燃两盏酒精灯，开始计时。', '加热相同时间（如 2 min），比较两杯液体升高的温度。', '食用油升温快、水升温慢。', '相同质量、吸收相同热量时，升温慢的物质吸热能力强。'],
  2: ['让水和食用油都从 20 ℃ 升到 30 ℃。', '水用的时间约为食用油的 2 倍。', '升高相同的温度，水吸收的热量更多。', '用 c = Q/(mΔt) 算出比热容，c水 = 4.2×10³ J/(kg·℃)。'],
}
const STEP_NOTES = {
  0: ['质量不相等，比较就没有意义。', '两只酒精灯的火焰大小要一样。', '温度计玻璃泡全部浸入液体，不碰杯壁和杯底。'],
  1: ['必须同时开始加热、同时读数。', '用加热时间的长短表示吸收热量的多少（转换法）。', '读数时视线与液柱上表面相平。'],
  2: ['水和油都要升到同一末温，末温要读准。', '热量有散失，实测值会略大于理论值。'],
}
const STEP_CAPTION = {
  0: '两只相同烧杯、两盏相同酒精灯，水和食用油质量相等',
  1: '加热相同时间：油的温度升得快，说明水吸热能力强',
  2: '升高相同温度：水用的时间约为油的 2 倍',
}
const CONCLUSION = '质量相等的水和食用油，吸收相同热量时水升温慢；升高相同温度时水吸热多。水的比热容大，c水 = 4.2×10³ J/(kg·℃)。'

const INK = '#2f2a26'
const DEP = { x: 10, y: 6.5 }
const C_WATER = 4200
const C_OIL = 2100
const MASS = 0.1 // kg
const POWER = 100 // W
const T0 = 20

const LIQ = {
  water: {
    name: '水',
    color: '#1565C0',
    top: 'rgba(203,238,252,0.96)',
    bot: 'rgba(126,201,231,0.96)',
    c: C_WATER,
    g: 'c水 = 4.2×10³ J/(kg·℃)',
  },
  oil: {
    name: '食用油',
    color: '#C77700',
    top: 'rgba(255,239,196,0.96)',
    bot: 'rgba(242,199,92,0.96)',
    c: C_OIL,
    g: 'c油 = 2.1×10³ J/(kg·℃)',
  },
}

/* 单台装置的几何（局部坐标：铁架台中心为原点） */
const G = {
  baseX0: -118,
  baseX1: 40,
  baseY: 128,
  baseH: 14,
  rodX: -104,
  rodW: 15,
  rodTop: -168,
  topBarY: -160,
  topBarX1: 6,
  gauzeY: 46,
  gauzeHalf: 52,
  gauzeDx: 9,
  gauzeTh: 5,
  bkHalf: 43,
  bkRim: -40,
  bkRy: 9,
  bkBottom: 42,
  bkRyBot: 3.5,
  liqY: 8,
  liqRy: 8,
  tubeX: -6,
  tubeTop: -176,
  bulbY: 30,
  burnerMouth: 96,
}

export default function SpecificHeatScene() {
  const canvasRef = useRef(null)
  const animRef = useRef(null)

  const S = useRef({
    tab: 1,
    step: 0,
    heating: false,
    t: 0, // 秒
    tw: T0,
    to: T0,
  })

  const [tab, setTab] = useState(1)
  const compact = useCompactUI()
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-height: 560px), (max-width: 700px)').matches)
  const [ui, setUi] = useState(0)
  const bump = () => setUi(v => v + 1)

  useEffect(() => {
    const onResize = () => setNarrow(window.matchMedia('(max-height: 560px), (max-width: 700px)').matches)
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
    const R = {
      canvas,
      ctx: canvas.getContext('2d'),
      W: 0,
      H: 0,
      k: 1,
      resize() {
        const width = canvas.clientWidth
        const height = canvas.clientHeight
        if (!width || !height) return
        const dpr = Math.min(devicePixelRatio || 1, 2)
        canvas.width = width * dpr
        canvas.height = height * dpr
        const k = Math.min(1, height / DESIGN_H) || 1
        this.k = k
        this.ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0)
        this.W = width / k
        this.H = height / k
      },
    }
    R.resize()
    R.render = () => render(R)

    let last = performance.now()
    const loop = now => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      const s = S.current
      if (s.heating) {
        s.t += dt
        const { tw, to } = tempOf(s)
        s.tw = tw
        s.to = to
      } else {
        // 停火后缓慢回落一点，保持“液体有热惯性”的观感
        const { tw, to } = tempOf(s)
        s.tw = tw
        s.to = to
      }
      R.render()
      animRef.current = requestAnimationFrame(loop)
    }
    animRef.current = requestAnimationFrame(loop)

    const onResize = () => R.resize()
    window.addEventListener('resize', onResize)
    let ro = null
    if (typeof ResizeObserver !== 'undefined' && canvas.parentElement) {
      ro = new ResizeObserver(onResize)
      ro.observe(canvas.parentElement)
    }
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current)
      window.removeEventListener('resize', onResize)
      if (ro) ro.disconnect()
    }
  }, [tab])

  /* 吸热升温：ΔT = P·t /(c·m) */
  function tempOf(s) {
    const rise = v => Math.min(72, (POWER * s.t) / (v * MASS))
    return { tw: T0 + rise(C_WATER), to: T0 + rise(C_OIL) }
  }

  function changeTab(next) {
    const s = S.current
    s.tab = next
    if (next === 1) {
      s.step = 0
      s.heating = false
      s.t = 0
      s.tw = T0
      s.to = T0
    }
    setTab(next)
    bump()
  }

  function resetAll() {
    const s = S.current
    if (s.tab === 2) {
      document.dispatchEvent(new CustomEvent('nb-heat-reset'))
      return
    }
    s.step = 0
    s.heating = false
    s.t = 0
    s.tw = T0
    s.to = T0
    bump()
  }

  function chooseStep(i) {
    const s = S.current
    s.step = i
    if (i !== 1) s.heating = false
    if (i === 2) {
      // 第③步是“升高相同温度”的静态对比：两杯都停在 30 ℃
      s.t = 0
      s.tw = T0 + 10
      s.to = T0 + 10
    } else if (i === 0) {
      s.t = 0
      s.tw = T0
      s.to = T0
    }
    bump()
  }

  function toggleHeat() {
    const s = S.current
    s.heating = !s.heating
    if (s.heating && s.t === 0) s.step = 1
    bump()
  }

  /* ---------------- 绘制 ---------------- */
  function render(R) {
    const { ctx, W, H } = R
    if (!W || !H) return
    ctx.clearRect(0, 0, W, H)
    ctx.fillStyle = '#F7FAFD'
    ctx.fillRect(0, 0, W, H)

    const s = S.current
    // 两台装置并排：中心分别在 ±172
    const wide = W >= 640 && H >= 300
    let sc, cx, cy
    if (wide) {
      sc = Math.min((H - 56) / 330, (W * 0.94) / 620, 2.0)
      cx = W / 2
      cy = H / 2 + 6
    } else {
      sc = Math.max(0.5, Math.min((H - 40) / 330, (W * 0.9) / 620))
      cx = W / 2
      cy = H / 2
    }

    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(sc, sc)

    drawRig(ctx, -156, 'water', s.tw, s.heating)
    drawRig(ctx, 156, 'oil', s.to, s.heating)
    drawAnnotations(ctx, s)

    ctx.restore()

    drawCaption(ctx, W, H, s)
  }

  function ink(ctx, w = 2.2) {
    ctx.strokeStyle = INK
    ctx.lineWidth = w
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
  }

  function drawBar(ctx, x0, x1, y, h) {
    ctx.beginPath()
    ctx.moveTo(x0, y)
    ctx.lineTo(x1, y)
    ctx.lineTo(x1 + DEP.x, y - DEP.y)
    ctx.lineTo(x0 + DEP.x, y - DEP.y)
    ctx.closePath()
    ctx.fillStyle = '#dfe4e8'
    ctx.fill()
    ink(ctx, 1.8)
    ctx.stroke()

    ctx.beginPath()
    ctx.rect(x0, y, x1 - x0, h)
    ctx.fillStyle = '#b3bbc1'
    ctx.fill()
    ink(ctx, 2)
    ctx.stroke()

    ctx.beginPath()
    ctx.moveTo(x1, y)
    ctx.lineTo(x1 + DEP.x, y - DEP.y)
    ctx.lineTo(x1 + DEP.x, y - DEP.y + h)
    ctx.lineTo(x1, y + h)
    ctx.closePath()
    ctx.fillStyle = '#8d949b'
    ctx.fill()
    ink(ctx, 1.5)
    ctx.stroke()
  }

  function clampBlock(ctx, cx, cy) {
    const a = 6, b = 10, r = 4
    const P = [
      [-a, -b], [a, -b], [a, -a], [b, -a], [b, a], [a, a], [a, b], [-a, b], [-a, a], [-b, a], [-b, -a], [-a, -a],
    ]
    ctx.beginPath()
    ctx.moveTo(cx + P[0][0], cy + P[0][1])
    for (let i = 1; i < P.length; i++) {
      const prev = P[i - 1]
      const cur = P[i]
      const next = P[(i + 1) % P.length]
      const cross = (cur[0] - prev[0]) * (next[1] - cur[1]) - (cur[1] - prev[1]) * (next[0] - cur[0])
      if (cross < 0) ctx.arcTo(cx + cur[0], cy + cur[1], cx + next[0], cy + next[1], r)
      else ctx.lineTo(cx + cur[0], cy + cur[1])
    }
    ctx.closePath()
    const g = ctx.createLinearGradient(cx - b, 0, cx + b, 0)
    g.addColorStop(0, '#c2c8ce')
    g.addColorStop(0.45, '#eaeff2')
    g.addColorStop(1, '#a6aeb5')
    ctx.fillStyle = g
    ctx.fill()
    ink(ctx, 2.2)
    ctx.stroke()
  }

  function drawRig(ctx, x, kind, temp, lit) {
    const L = LIQ[kind]
    ctx.save()
    ctx.translate(x, -16)

    /* 铁架台：底座三面 + 立杆 + 顶部横杆（夹温度计）+ 中部横杆（托石棉网） */
    const bx0 = G.baseX0
    const bx1 = G.baseX1
    const by = G.baseY
    const bh = G.baseH

    ctx.beginPath()
    ctx.moveTo(bx0, by)
    ctx.lineTo(bx1, by)
    ctx.lineTo(bx1 + DEP.x, by - DEP.y)
    ctx.lineTo(bx0 + DEP.x, by - DEP.y)
    ctx.closePath()
    ctx.fillStyle = '#a39a8d'
    ctx.fill()
    ink(ctx, 2.1)
    ctx.stroke()

    ctx.beginPath()
    ctx.rect(bx0, by, bx1 - bx0, bh)
    const front = ctx.createLinearGradient(0, by, 0, by + bh)
    front.addColorStop(0, '#5f574f')
    front.addColorStop(1, '#463f39')
    ctx.fillStyle = front
    ctx.fill()
    ink(ctx, 2.2)
    ctx.stroke()

    ctx.beginPath()
    ctx.moveTo(bx1, by)
    ctx.lineTo(bx1 + DEP.x, by - DEP.y)
    ctx.lineTo(bx1 + DEP.x, by - DEP.y + bh)
    ctx.lineTo(bx1, by + bh)
    ctx.closePath()
    ctx.fillStyle = '#4a433c'
    ctx.fill()
    ink(ctx, 1.8)
    ctx.stroke()

    const rod = ctx.createLinearGradient(G.rodX, 0, G.rodX + G.rodW, 0)
    rod.addColorStop(0, '#9ba2a9')
    rod.addColorStop(0.34, '#f5f8fa')
    rod.addColorStop(0.72, '#c4ccd2')
    rod.addColorStop(1, '#868d94')
    ctx.beginPath()
    ctx.roundRect(G.rodX, G.rodTop, G.rodW, by - G.rodTop + 2, 3)
    ctx.fillStyle = rod
    ctx.fill()
    ink(ctx, 2.1)
    ctx.stroke()
    ctx.beginPath()
    ctx.roundRect(G.rodX - 1, G.rodTop - 4, G.rodW + 2, 5, 2)
    ctx.fillStyle = '#aab2b9'
    ctx.fill()
    ink(ctx, 1.5)
    ctx.stroke()

    /* 酒精灯（先画，石棉网压住火苗尖） */
    drawBurner(ctx, lit)
    drawFlame(ctx, lit, kind)

    /* 石棉网 */
    drawGauze(ctx)

    /* 烧杯 + 液体 + 温度计 */
    drawBeaker(ctx, L, temp)

    drawBar(ctx, G.rodX + 10, -17, G.topBarY, 6)
    clampBlock(ctx, G.rodX + 10, G.topBarY + 3)

    // 中部十字夹：托住石棉网
    drawBar(ctx, G.rodX + 10, -22, G.gauzeY + 8, 6)
    clampBlock(ctx, G.rodX + 10, G.gauzeY + 11)

    ctx.restore()
  }

  function drawBurner(ctx, lit) {
    const bodyPath = () => {
      ctx.beginPath()
      ctx.moveTo(-33, 126)
      ctx.lineTo(-33, 110)
      ctx.quadraticCurveTo(-33, 99, -17, 95)
      ctx.lineTo(-11, 93)
      ctx.lineTo(-11, 90)
      ctx.lineTo(11, 90)
      ctx.lineTo(11, 93)
      ctx.lineTo(17, 95)
      ctx.quadraticCurveTo(33, 99, 33, 110)
      ctx.lineTo(33, 126)
      ctx.quadraticCurveTo(0, 133, -33, 126)
      ctx.closePath()
    }
    bodyPath()
    const body = ctx.createLinearGradient(-33, 0, 33, 0)
    body.addColorStop(0, 'rgba(196,214,222,0.95)')
    body.addColorStop(0.38, 'rgba(255,255,255,0.96)')
    body.addColorStop(1, 'rgba(176,196,206,0.95)')
    ctx.fillStyle = body
    ctx.fill()

    ctx.save()
    bodyPath()
    ctx.clip()
    ctx.fillStyle = 'rgba(124,212,202,0.5)'
    ctx.fillRect(-36, 108, 72, 26)
    ctx.restore()
    ctx.beginPath()
    ctx.ellipse(0, 108, 27, 6, 0, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(46,110,104,0.6)'
    ctx.lineWidth = 1.3
    ctx.stroke()

    bodyPath()
    ink(ctx, 2.3)
    ctx.stroke()

    // 灯口与灯芯
    ctx.beginPath()
    ctx.ellipse(0, 90, 12, 4.2, 0, 0, Math.PI * 2)
    ctx.fillStyle = '#c9bda0'
    ctx.fill()
    ink(ctx, 1.7)
    ctx.stroke()
    ctx.beginPath()
    ctx.roundRect(-11, 88, 22, 3.2, 1.4)
    ctx.fillStyle = '#b0a284'
    ctx.fill()
    ink(ctx, 1.3)
    ctx.stroke()
    ctx.beginPath()
    ctx.roundRect(-3.2, 82, 6.4, 7, 2)
    ctx.fillStyle = lit ? '#b9ad95' : '#eae0c6'
    ctx.fill()
    ink(ctx, 1.3)
    ctx.stroke()

    // 灯帽（未点燃时盖在灯口上，点燃后立在右边）
    ctx.beginPath()
    if (lit) {
      ctx.moveTo(44, 126)
      ctx.lineTo(44, 116)
      ctx.quadraticCurveTo(52, 122, 60, 116)
      ctx.lineTo(60, 126)
      ctx.quadraticCurveTo(52, 132, 44, 126)
    } else {
      ctx.moveTo(-13, 90)
      ctx.lineTo(-13, 78)
      ctx.quadraticCurveTo(0, 72, 13, 78)
      ctx.lineTo(13, 90)
      ctx.quadraticCurveTo(0, 96, -13, 90)
    }
    ctx.closePath()
    ctx.fillStyle = 'rgba(220,227,233,0.97)'
    ctx.fill()
    ink(ctx, 1.7)
    ctx.stroke()
  }

  function drawFlame(ctx, lit, kind) {
    if (!lit) return
    const t = performance.now() / 1000
    const flick = 1 + 0.06 * Math.sin(t * 9 + (kind === 'oil' ? 1.7 : 0))
    ctx.save()
    ctx.translate(0, 78)
    ctx.scale(1, flick)
    const g = ctx.createLinearGradient(0, -34, 0, 4)
    g.addColorStop(0, '#ffd76a')
    g.addColorStop(0.55, '#ff9f3c')
    g.addColorStop(1, 'rgba(255,140,50,0.75)')
    ctx.beginPath()
    ctx.moveTo(-12, 2)
    ctx.quadraticCurveTo(-12, -20, 0, -34)
    ctx.quadraticCurveTo(12, -20, 12, 2)
    ctx.quadraticCurveTo(0, 8, -12, 2)
    ctx.fillStyle = g
    ctx.fill()
    ink(ctx, 1.4)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(-5.2, 2)
    ctx.quadraticCurveTo(-5.2, -13, 0, -20)
    ctx.quadraticCurveTo(5.2, -13, 5.2, 2)
    ctx.quadraticCurveTo(0, 5, -5.2, 2)
    ctx.fillStyle = 'rgba(255,252,232,0.95)'
    ctx.fill()
    ctx.restore()
  }

  function drawGauze(ctx) {
    const w = G.gauzeHalf
    const front = G.gauzeY
    const back = G.gauzeY - 8

    ctx.beginPath()
    ctx.moveTo(-w, front)
    ctx.lineTo(w, front)
    ctx.lineTo(w + G.gauzeDx, back)
    ctx.lineTo(-w + G.gauzeDx, back)
    ctx.closePath()
    ctx.fillStyle = '#d3d8dd'
    ctx.fill()
    ctx.save()
    ctx.clip()
    ctx.strokeStyle = 'rgba(56,50,44,0.32)'
    ctx.lineWidth = 0.7
    for (let gx = -w; gx <= w; gx += 6) {
      ctx.beginPath()
      ctx.moveTo(gx, front + 1)
      ctx.lineTo(gx + G.gauzeDx, back - 1)
      ctx.stroke()
    }
    ctx.restore()
    ink(ctx, 2)
    ctx.stroke()

    // 前沿厚度
    ctx.beginPath()
    ctx.rect(-w, front, w * 2, G.gauzeTh)
    ctx.fillStyle = '#b4bbc1'
    ctx.fill()
    ink(ctx, 1.8)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(w, front)
    ctx.lineTo(w + G.gauzeDx, back)
    ctx.lineTo(w + G.gauzeDx, back + G.gauzeTh)
    ctx.lineTo(w, front + G.gauzeTh)
    ctx.closePath()
    ctx.fillStyle = '#9aa1a7'
    ctx.fill()
    ink(ctx, 1.4)
    ctx.stroke()
  }

  function drawBeaker(ctx, L, temp) {
    const half = G.bkHalf
    const rim = G.bkRim
    const ry = G.bkRy
    const bottom = G.bkBottom
    const ryBot = G.bkRyBot
    const liqY = G.liqY
    const liqRy = G.liqRy

    // 液体
    ctx.beginPath()
    ctx.moveTo(-half, liqY)
    ctx.lineTo(-half, bottom)
    ctx.quadraticCurveTo(0, bottom + ryBot * 2, half, bottom)
    ctx.lineTo(half, liqY)
    ctx.ellipse(0, liqY, half, liqRy, 0, 0, Math.PI, true)
    ctx.closePath()
    const lg = ctx.createLinearGradient(0, liqY, 0, bottom + ryBot * 2)
    lg.addColorStop(0, L.top)
    lg.addColorStop(1, L.bot)
    ctx.fillStyle = lg
    ctx.fill()
    ctx.strokeStyle = 'rgba(60,90,110,0.4)'
    ctx.lineWidth = 1.1
    ctx.stroke()

    // 液面
    ctx.beginPath()
    ctx.ellipse(0, liqY, half, liqRy, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255,255,255,0.35)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(60,90,110,0.5)'
    ctx.lineWidth = 1.2
    ctx.stroke()

    // 热对流的小气泡（升温后才有）
    const hot = Math.min(1, Math.max(0, (temp - T0) / 40))
    if (hot > 0.05) {
      const tnow = performance.now() / 1000
      ctx.save()
      ctx.beginPath()
      ctx.moveTo(-half, liqY)
      ctx.lineTo(-half, bottom)
      ctx.quadraticCurveTo(0, bottom + ryBot * 2, half, bottom)
      ctx.lineTo(half, liqY)
      ctx.closePath()
      ctx.clip()
      for (let i = 0; i < 8; i++) {
        const ph = ((tnow * 0.5 + i * 0.31) % 1)
        const bx = -half + 10 + ((i * 37) % (half * 2 - 20))
        const by = bottom - 4 - ph * (bottom - liqY - 6)
        ctx.beginPath()
        ctx.arc(bx, by, 1 + (i % 3) * 0.55, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(255,255,255,${0.34 * hot * (1 - ph * 0.5)})`
        ctx.fill()
        ctx.strokeStyle = `rgba(70,110,135,${0.3 * hot})`
        ctx.lineWidth = 0.7
        ctx.stroke()
      }
      ctx.restore()
    }

    // 杯体
    ctx.beginPath()
    ctx.moveTo(-half, rim)
    ctx.lineTo(-half, bottom)
    ctx.quadraticCurveTo(0, bottom + ryBot * 2, half, bottom)
    ctx.lineTo(half, rim)
    ctx.closePath()
    ctx.fillStyle = 'rgba(255,255,255,0.13)'
    ctx.fill()
    ink(ctx, 2.2)
    ctx.stroke()

    // 杯口
    ctx.beginPath()
    ctx.ellipse(0, rim, half, ry, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255,255,255,0.3)'
    ctx.fill()
    ink(ctx, 2)
    ctx.stroke()

    // 杯壁高光
    ctx.beginPath()
    ctx.moveTo(-half + 8, rim + 10)
    ctx.lineTo(-half + 4.5, bottom - 10)
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'
    ctx.lineWidth = 3
    ctx.stroke()

    // 温度计（穿进液面，玻璃泡全部浸入）
    drawThermo(ctx, temp, L)
  }

  function drawThermo(ctx, temp, L) {
    const x = G.tubeX
    const top = G.tubeTop
    const bulbY = G.bulbY
    const scaleTop = top + 16
    const scaleBot = bulbY - 12

    ctx.beginPath()
    ctx.roundRect(x - 4.6, top, 9.2, bulbY - top + 3, 4)
    ctx.fillStyle = 'rgba(255,255,255,0.97)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(47,42,38,0.9)'
    ctx.lineWidth = 1.5
    ctx.stroke()

    // 刻度 0~100 ℃，每 1 ℃ 一小格
    const yOf = v => scaleBot - (v / 100) * (scaleBot - scaleTop)
    ctx.strokeStyle = 'rgba(52,46,40,0.7)'
    for (let v = 0; v <= 100; v += 1) {
      const yy = yOf(v)
      const len = v % 10 === 0 ? 7.4 : v % 5 === 0 ? 5 : 2.9
      ctx.lineWidth = v % 10 === 0 ? 1.15 : 0.62
      ctx.beginPath()
      ctx.moveTo(x + 4.6, yy)
      ctx.lineTo(x + 4.6 + len, yy)
      ctx.stroke()
    }
    ctx.fillStyle = 'rgba(47,42,38,0.9)'
    ctx.font = '700 6.4px "Microsoft YaHei", sans-serif'
    ctx.textAlign = 'right'
    for (let v = 0; v <= 100; v += 20) {
      ctx.fillText(String(v), x - 6.4, yOf(v) + 2.2)
    }

    // 液柱
    const colTop = yOf(Math.max(0, Math.min(100, temp)))
    ctx.beginPath()
    ctx.roundRect(x - 1.8, colTop, 3.6, bulbY - colTop + 2, 1.8)
    ctx.fillStyle = '#e23b34'
    ctx.fill()

    ctx.beginPath()
    ctx.arc(x, bulbY, 6, 0, Math.PI * 2)
    ctx.fillStyle = '#e23b34'
    ctx.fill()
    ctx.strokeStyle = '#b3241f'
    ctx.lineWidth = 1.1
    ctx.stroke()

    /* 铁夹夹住管身：横杆末端夹头 + 两片夹爪 */
    const jawY = G.topBarY + 3
    ctx.beginPath()
    ctx.roundRect(x - 12.5, jawY - 8, 25, 16, 3.4)
    const cg = ctx.createLinearGradient(x - 12.5, 0, x + 12.5, 0)
    cg.addColorStop(0, '#b8bfc6')
    cg.addColorStop(0.42, '#eef3f6')
    cg.addColorStop(1, '#9fa7ae')
    ctx.fillStyle = cg
    ctx.fill()
    ink(ctx, 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.roundRect(x - 5.6, jawY - 5, 11.2, 10, 2.6)
    ctx.fillStyle = 'rgba(70,78,86,0.22)'
    ctx.fill()

    // 杯身标注
    ctx.fillStyle = L.color
    ctx.font = '700 9.4px "Microsoft YaHei", sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(`${L.name} 100 g`, 0, G.baseY + 34)
    ctx.fillStyle = 'rgba(84,110,122,0.95)'
    ctx.font = '600 7.4px "Microsoft YaHei", sans-serif'
    ctx.fillText(L.g, 0, G.baseY + 45)
  }

  /* 三步的图注 */
  function drawAnnotations(ctx, s) {
    const chip = (x, y, w, h, text, fill, stroke, color, fs = 9) => {
      ctx.beginPath()
      ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2)
      ctx.fillStyle = fill
      ctx.fill()
      ctx.strokeStyle = stroke
      ctx.lineWidth = 1.2
      ctx.stroke()
      ctx.fillStyle = color
      ctx.font = `700 ${fs}px "Microsoft YaHei", sans-serif`
      ctx.textAlign = 'center'
      ctx.fillText(text, x, y + fs * 0.36)
    }

    if (s.step === 0) {
      chip(0, -226, 200, 18, '两只相同的烧杯 · 两盏相同规格的酒精灯', 'rgba(255,255,255,0.96)', 'rgba(120,144,156,0.55)', '#37474F', 8.6)
      // 液面等高的虚线：说明质量相等
      ctx.beginPath()
      ctx.moveTo(-156 - G.bkHalf, G.liqY - 16)
      ctx.lineTo(156 + G.bkHalf, G.liqY - 16)
      ctx.strokeStyle = 'rgba(21,101,192,0.42)'
      ctx.lineWidth = 1
      ctx.setLineDash([5, 4])
      ctx.stroke()
      ctx.setLineDash([])
      chip(0, G.liqY - 32, 100, 16, '两杯液面等高 → 质量相等', 'rgba(232,242,252,0.98)', 'rgba(21,101,192,0.45)', '#1565C0', 8)
    } else if (s.step === 1) {
      chip(0, -226, 140, 18, `已加热 ${Math.floor(s.t)} s（同时加热）`, 'rgba(255,255,255,0.96)', 'rgba(120,144,156,0.55)', '#37474F', 8.6)
      chip(-156, 172, 124, 17, `水 20.0→${s.tw.toFixed(1)} ℃`, 'rgba(227,242,253,0.98)', 'rgba(21,101,192,0.5)', '#1565C0', 8.4)
      chip(156, 172, 124, 17, `油 20.0→${s.to.toFixed(1)} ℃`, 'rgba(255,243,224,0.98)', 'rgba(230,145,0,0.55)', '#B26A00', 8.4)
    } else {
      chip(0, -226, 196, 18, '都从 20 ℃ 升到 30 ℃（Δt 相同）', 'rgba(255,255,255,0.96)', 'rgba(120,144,156,0.55)', '#37474F', 8.4)

      // 每台装置旁画一支 Δt = 10 ℃ 的标注尺
      const DY = -16
      const span = (G.bulbY - 12) - (G.tubeTop + 16)
      const yOfT = t => G.bulbY - 12 - (t / 100) * span + DY
      const y20 = yOfT(T0)
      const y30 = yOfT(T0 + 10)
      ;[[-156, '#1565C0'], [156, '#B26A00']].forEach(([rx, color]) => {
        const bx = rx + G.bkHalf + 14
        ctx.beginPath()
        ctx.moveTo(bx, y20)
        ctx.lineTo(bx, y30)
        ctx.strokeStyle = color
        ctx.lineWidth = 1.2
        ctx.stroke()
        ;[y20, y30].forEach(yy => {
          ctx.beginPath()
          ctx.moveTo(bx - 3.4, yy)
          ctx.lineTo(bx + 3.4, yy)
          ctx.stroke()
        })
        ctx.fillStyle = color
        ctx.font = '700 7.4px "Microsoft YaHei", sans-serif'
        ctx.textAlign = 'left'
        ctx.fillText('Δt', bx + 4.6, (y20 + y30) / 2 - 1)
        ctx.fillText('10 ℃', bx + 4.6, (y20 + y30) / 2 + 7.6)
      })

      chip(-156, 172, 132, 17, '水 约 42 s', 'rgba(227,242,253,0.98)', 'rgba(21,101,192,0.5)', '#1565C0', 8.4)
      chip(156, 172, 132, 17, '油 约 21 s', 'rgba(255,243,224,0.98)', 'rgba(230,145,0,0.55)', '#B26A00', 8.4)
    }
  }

  function drawCaption(ctx, W, H, s) {
    const text = STEP_CAPTION[s.step]
    ctx.font = '700 11px "Microsoft YaHei", sans-serif'
    const w = ctx.measureText(text).width
    ctx.textAlign = 'left'
    ctx.beginPath()
    ctx.roundRect(W - w - 34, H - 34, w + 20, 22, 11)
    ctx.fillStyle = 'rgba(255,255,255,0.94)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(120,144,156,0.4)'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.fillStyle = '#37474F'
    ctx.fillText(text, W - w - 24, H - 18.5)
  }

  const s = S.current
  const dW = Math.max(0, s.tw - T0)
  const dO = Math.max(0, s.to - T0)

  if (tab === 2) {
    return (
      <SceneShell
        title="探究不同物质吸热能力"
        tab={tab}
        onTabChange={changeTab}
        onReset={resetAll}
        tab1Label="📊 实验演示"
        tab2Label="🔧 自己动手"
        handsOn={THERMAL_HANDS_ON.specificHeat}
      >
        <NbHeatLab />
      </SceneShell>
    )
  }

  const stacked = (compact || narrow) && typeof window !== 'undefined' && window.innerWidth < window.innerHeight

  return (
    <SceneShell
      title="探究不同物质吸热能力"
      tab={tab}
      onTabChange={changeTab}
      onReset={resetAll}
      tab1Label="📊 实验演示"
      tab2Label="🔧 自己动手"
    >
      <div className="mp-heat" style={{ ...styles.workspace, flexDirection: stacked ? 'column' : 'row' }}>
        <div className="mp-demo" style={{ ...styles.demoPane, ...(stacked ? styles.demoPaneNarrow : null) }}>
          <canvas ref={canvasRef} style={styles.canvasFlex} />
        </div>

        <aside className="scene-side" style={{ ...styles.side, ...(stacked ? styles.sideNarrow : null) }}>
          <div style={styles.sideScroll}>
            <div style={styles.panelHead}>
              <div>
                <div style={styles.panelTitle}>🔥 探究不同物质吸热能力</div>
                <div style={styles.panelSub}>同质量 · 同热源 · 比升温</div>
              </div>
              <span style={styles.badge}>九年级</span>
            </div>

            <div style={styles.stepRow}>
              {STEPS.map((item, i) => (
                <button key={item.short} type="button" style={i === s.step ? styles.stepOn : styles.stepBtn} onClick={() => chooseStep(i)}>
                  {item.short}
                </button>
              ))}
            </div>

            <div style={styles.liveCard}>
              <div style={styles.liveItem}><span>加热时间</span><b style={{ color: '#37474F' }}>{Math.floor(s.t)} s</b></div>
              <div style={styles.liveItem}><span>水</span><b style={{ color: '#1565C0' }}>{s.tw.toFixed(1)} ℃ / +{dW.toFixed(1)}</b></div>
              <div style={styles.liveItem}><span>食用油</span><b style={{ color: '#B26A00' }}>{s.to.toFixed(1)} ℃ / +{dO.toFixed(1)}</b></div>
            </div>

            <Section title="实验目的" color="#1565C0">{LESSON.purpose}</Section>
            <Section title="实验原理" color="#6A1B9A">{LESSON.principle}</Section>
            <Section title="实验器材" color="#0277BD">{LESSON.apparatus}</Section>
            <Section title="操作步骤" color="#2E7D32">
              <ol style={styles.ol}>
                {STEP_GUIDE[s.step].map((line, i) => <li key={i}>{line}</li>)}
              </ol>
            </Section>
            <Section title="注意事项" color="#C62828">
              <ul style={styles.ul}>
                {STEP_NOTES[s.step].map((line, i) => <li key={i}>{line}</li>)}
              </ul>
            </Section>
            <Section title="实验结论" color="#E65100"><div>{CONCLUSION}</div></Section>

          </div>

          <div style={styles.sideFooter}>
            {s.step === 2 ? (
              <div style={styles.staticNote}>两只温度计都升到 30 ℃　Δt 相同，比较加热时间</div>
            ) : (
              <button type="button" style={s.heating ? styles.primaryOn : styles.primary} onClick={toggleHeat}>
                {s.heating ? '⏸ 暂停加热' : '🔥 同时点燃两盏酒精灯'}
              </button>
            )}
            <div style={styles.footNote}>Q = cmΔt　c水 = 4.2×10³　c油 = 2.1×10³ J/(kg·℃)</div>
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
  demoPane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box' },
  demoPaneNarrow: { flex: '0 0 48%', height: '48%', padding: 6 },
  canvasFlex: { width: '100%', height: '100%', display: 'block', borderRadius: 12, background: '#F7FAFD', touchAction: 'none' },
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
  sideNarrow: { width: '100%', flex: '1 1 auto', borderLeft: 'none', borderTop: '1px solid #DDE5ED', boxShadow: '0 -6px 18px rgba(38,50,56,0.04)' },
  sideScroll: { flex: '1 1 auto', minHeight: 0, overflowY: 'auto', padding: '12px 14px 10px', boxSizing: 'border-box' },
  sideFooter: { flex: '0 0 auto', padding: '8px 14px 12px', borderTop: '1px solid #EEF2F6', background: '#fff' },
  panelHead: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 10 },
  panelTitle: { fontSize: 15, fontWeight: 800, color: '#263238' },
  panelSub: { fontSize: 11, color: '#78909C', marginTop: 3 },
  badge: { fontSize: 10, color: '#1565C0', background: '#E3F2FD', borderRadius: 999, padding: '3px 8px', whiteSpace: 'nowrap' },
  stepRow: { display: 'flex', gap: 5, marginBottom: 10, flexWrap: 'wrap' },
  stepBtn: { flex: '1 1 30%', border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 7, padding: '7px 6px', fontSize: 11, cursor: 'pointer' },
  stepOn: { flex: '1 1 30%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 7, padding: '7px 6px', fontSize: 11, fontWeight: 700, cursor: 'pointer' },
  section: { borderTop: '1px solid #EEF2F6', padding: '6px 0 5px' },
  sectionTitle: { fontSize: 11, fontWeight: 800, letterSpacing: 0.4, marginBottom: 4 },
  sectionBody: { fontSize: 11.5, lineHeight: 1.65, color: '#455A64' },
  ol: { margin: 0, paddingLeft: 17 },
  ul: { margin: 0, paddingLeft: 16 },
  liveCard: { display: 'grid', gridTemplateColumns: '0.8fr 1.1fr 1.1fr', gap: 6, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '7px 9px', marginTop: 8 },
  liveItem: { display: 'flex', flexDirection: 'column', gap: 2, fontSize: 10, color: '#78909C' },
  primary: { width: '100%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8, padding: '10px 8px', fontSize: 13, fontWeight: 700, cursor: 'pointer' },
  primaryOn: { width: '100%', border: '1px solid #C62828', background: '#FDECEA', color: '#C62828', borderRadius: 8, padding: '10px 8px', fontSize: 13, fontWeight: 700, cursor: 'pointer' },
  staticNote: { width: '100%', border: '1px solid #CFD8DC', background: '#F4F7FA', color: '#455A64', borderRadius: 8, padding: '10px 10px', fontSize: 12, textAlign: 'center', lineHeight: 1.5 },
  footNote: { marginTop: 6, fontSize: 10, color: '#90A4AE', textAlign: 'center' },
}

