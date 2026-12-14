import { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import { useCompactUI } from '../utils/compactUI'
import { THERMAL_HANDS_ON } from './thermalLessons'
import NbEvaporationLab from './NbEvaporationLab'
import { chip } from './brownianRig'
import { inkStroke } from './thermalRig'

/**
 * EvaporationScene — 探究蒸发快慢的影响因素
 *
 * Tab1 实验演示（手绘器材，三步，按抖音「影响蒸发快慢的因素」的顺序）：
 *   ① 表面积：两块相同玻璃片各滴一滴等质量的水，一块摊开 —— 摊开的先干
 *   ② 空气流速：一块用吹风机吹冷风 —— 被吹的先干
 *   ③ 液体温度：一块放到加热板上 —— 温度高的先干
 *   每一步只改变一个因素，其余两个保持相同（控制变量法）。
 * Tab2 自己动手：两杯等质量的水，一杯加热到高温，并排静置 3 分钟，用电子秤比较质量减少。
 */

const DESIGN_W = 620
const DESIGN_H = 380

const STEPS = [
  { short: '① 表面积', tiny: '① 表面积', name: '摊开 与 不摊开' },
  { short: '② 空气流速', tiny: '② 流速', name: '吹冷风 与 不吹' },
  { short: '③ 液体温度', tiny: '③ 温度', name: '加热板 与 常温' },
]

const STEP_GUIDE = {
  0: [
    '两块相同的玻璃片，各滴一滴质量相同的水。',
    '用玻璃棒把右边那滴摊开，摊成一片薄薄的水膜，表面积变大。',
    '两块玻璃片放在同一张桌子上，周围空气流动、温度都相同。',
    '摊开的那滴先干：表面积越大，水蒸发得越快。',
  ],
  1: [
    '两块玻璃片上各滴一滴质量相同的水，都不摊开，表面积相同。',
    '用吹风机对着右边那滴吹冷风，左边那滴不吹。',
    '两块玻璃片温度相同，只有水面上方的空气流动速度不同。',
    '被吹的那滴先干：水面空气流动越快，蒸发越快。',
  ],
  2: [
    '两块玻璃片上各滴一滴质量相同的水，表面积、空气流动都相同。',
    '把右边那块放到加热板上，让水保持较高温度；左边留在桌面上。',
    '温度越高，液体分子的平均动能越大，越容易跑出液面。',
    '加热的那滴先干：温度越高，蒸发越快。',
  ],
}

const STEP_NOTES = {
  0: [
    '两滴水的质量必须相同，只有表面积不同，才能比较快慢。',
    '摊开后水膜很薄，暴露在空气中的分子更多，蒸发自然更快。',
  ],
  1: [
    '必须用冷风：热风会同时把温度也改变了，就不是单一变量。',
    '风把液面上方已经“挤满”的水蒸气吹走，水分子更容易跑出来。',
  ],
  2: [
    '水量、表面积、空气流动都要相同，只改变温度。',
    '控制变量法是这类探究实验的关键：一次只动一个因素。',
  ],
}

const STEP_TIP = {
  0: '摊开的那滴先干 → 表面积越大，蒸发越快',
  1: '被吹的那滴先干 → 空气流动越快，蒸发越快',
  2: '加热的那滴先干 → 温度越高，蒸发越快',
}

const CONCLUSION =
  '影响蒸发快慢的因素：液体的表面积、液面上方空气流动的速度、液体的温度。表面积越大、空气流动越快、温度越高，蒸发越快。探究其中一个因素时，另外两个必须保持相同——这就是控制变量法。'

/* 玻璃片：略俯视 + 偏右的透视（远边往右上方错开，看到的是前侧和右侧面） */
const PLATE = { half: 100, dx: 40, dy: 58 }

function platePath(ctx, cx, fy) {
  const { half, dx, dy } = PLATE
  ctx.beginPath()
  ctx.moveTo(cx - half, fy)
  ctx.lineTo(cx + half, fy)
  ctx.lineTo(cx + half + dx, fy - dy)
  ctx.lineTo(cx - half + dx, fy - dy)
  ctx.closePath()
}

/* 把画布切到玻璃片台面坐标：u 沿近边方向、v 沿纵深方向，都归一化到 0~1。
   这样画圆 = 台面上的圆按透视压扁，水滴、水膜、水痕自然贴合玻璃面 */
function platePlane(ctx, cx, fy) {
  const { half, dx, dy } = PLATE
  ctx.translate(cx - half, fy)
  ctx.transform(2 * half, 0, dx, -dy, 0, 0)
}

export default function EvaporationScene() {
  const canvasRef = useRef(null)
  const animRef = useRef(null)
  const S = useRef({
    tab: 1,
    step: 0,
    t: 0,
    started: false,
    paused: false,
    heat: 60,
    clock: 0,
  })

  const [tab, setTab] = useState(1)
  const compact = useCompactUI()
  const [portrait, setPortrait] = useState(() => typeof window !== 'undefined'
    && window.matchMedia('(orientation: portrait)').matches)
  const [, setUi] = useState(0)
  const bump = () => setUi(v => v + 1)
  const lastUiAt = useRef(0)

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

  /* 干完一滴水需要的时间（秒）：对照 30 s，实验组按各因素加快 */
  function timeToDry(step, side, heat) {
    const base = 30
    if (step === 0) return side === 'L' ? base : base / 2.5
    if (step === 1) return side === 'L' ? base : base / 2.8
    return side === 'L' ? base : base / (1 + (heat - 20) * 0.035)
  }

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const R = { canvas, ctx: canvas.getContext('2d'), W: 0, H: 0, k: 1 }
    R.resize = () => {
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      if (!width || !height) return
      const dpr = Math.min(devicePixelRatio || 1, 2)
      canvas.width = width * dpr
      canvas.height = height * dpr
      const k = Math.min(width / DESIGN_W, height / DESIGN_H) || 1
      R.k = k
      canvas.getContext('2d').setTransform(dpr * k, 0, 0, dpr * k, 0, 0)
      R.W = width / k
      R.H = height / k
    }
    R.resize()

    let last = performance.now()
    const loop = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      const st = S.current
      st.clock = now / 1000
      if (st.started && !st.paused) {
        st.t += dt
        const tl = timeToDry(st.step, 'L', st.heat)
        const tr = timeToDry(st.step, 'R', st.heat)
        if (st.t >= Math.max(tl, tr)) {
          st.t = Math.max(tl, tr)
          st.paused = true
        }
      }
      if (now - lastUiAt.current > 500) { lastUiAt.current = now; bump() }
      render(R)
      animRef.current = requestAnimationFrame(loop)
    }
    animRef.current = requestAnimationFrame(loop)

    const onResize = () => R.resize()
    window.addEventListener('resize', onResize)
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => R.resize()) : null
    if (ro) ro.observe(canvas)
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current)
      window.removeEventListener('resize', onResize)
      if (ro) ro.disconnect()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function render(R) {
    const ctx = R.ctx
    const W = R.W
    const H = R.H
    ctx.clearRect(0, 0, W, H)
    ctx.fillStyle = '#F7FAFD'
    ctx.fillRect(0, 0, W, H)
    ctx.save()
    ctx.translate(W * 0.5, H * 0.5)
    drawScene(ctx, S.current)
    ctx.restore()
  }

  /* ---------------- 器材 ---------------- */
  function drawSlide(ctx, cx, fy) {
    const { half, dx, dy } = PLATE
    const T = 2.6   // 玻璃片厚度（很薄，只是让边缘立起来）

    /* 右侧厚度（远边右上错开 → 看到的是右侧面） */
    ctx.beginPath()
    ctx.moveTo(cx + half, fy)
    ctx.lineTo(cx + half + dx, fy - dy)
    ctx.lineTo(cx + half + dx, fy - dy + T)
    ctx.lineTo(cx + half, fy + T)
    ctx.closePath()
    const sg = ctx.createLinearGradient(cx + half, fy - dy, cx + half + dx, fy)
    sg.addColorStop(0, 'rgba(206,230,242,0.95)')
    sg.addColorStop(1, 'rgba(168,203,220,0.95)')
    ctx.fillStyle = sg
    ctx.fill()
    ctx.strokeStyle = 'rgba(108,140,158,0.55)'
    ctx.lineWidth = 0.9
    ctx.stroke()

    /* 前侧厚度 */
    ctx.beginPath()
    ctx.rect(cx - half, fy, half * 2, T)
    ctx.fillStyle = 'rgba(214,233,242,0.98)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(120,150,166,0.55)'
    ctx.lineWidth = 0.9
    ctx.stroke()

    /* 台面 */
    platePath(ctx, cx, fy)
    const g = ctx.createLinearGradient(cx + dx * 0.5, fy - dy, cx, fy)
    g.addColorStop(0, 'rgba(222,240,249,0.98)')
    g.addColorStop(0.55, 'rgba(247,252,255,0.98)')
    g.addColorStop(1, 'rgba(236,248,253,0.98)')
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = 'rgba(120,150,166,0.45)'
    ctx.lineWidth = 1
    ctx.stroke()

    /* 台面高光：沿左边缘的一道反光 */
    ctx.save()
    platePlane(ctx, cx, fy)
    ctx.beginPath()
    ctx.moveTo(0.045, 0.86)
    ctx.lineTo(0.045, 0.1)
    ctx.lineTo(0.12, 0.06)
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'
    ctx.lineWidth = 0.028
    ctx.lineJoin = 'round'
    ctx.stroke()
    ctx.restore()
  }

  /* 玻璃片落在桌面上的接触阴影（贴着整块玻璃片的投影） */
  function drawPlateShadow(ctx, cx, fy) {
    const { half, dx, dy } = PLATE
    ctx.save()
    platePlane(ctx, cx, fy)
    ctx.beginPath()
    ctx.ellipse(0.5, 0.44, 0.54, 0.72, 0, 0, Math.PI * 2)
    const g = ctx.createRadialGradient(0.5, 0.44, 0.04, 0.5, 0.44, 0.6)
    g.addColorStop(0, 'rgba(52,72,86,0.22)')
    g.addColorStop(0.7, 'rgba(52,72,86,0.11)')
    g.addColorStop(1, 'rgba(52,72,86,0)')
    ctx.fillStyle = g
    ctx.fill()
    ctx.restore()
  }

  /* 水膜/水滴：都在玻璃片台面坐标里画，自然跟着透视走 */
  function drawPuddle(ctx, cx, fy, remain, area) {
    const big = area > 1.5
    const k = Math.sqrt(remain)
    const u0 = 0.5
    const v0 = 0.5

    ctx.save()
    platePlane(ctx, cx, fy)

    if (remain <= 0.002) {
      /* 干后的水痕：只留一圈很淡的印子 */
      ctx.beginPath()
      ctx.ellipse(u0, v0, (big ? 0.17 : 0.1) * area, (big ? 0.15 : 0.12) * area, 0, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(176,206,220,0.18)'
      ctx.fill()
      ctx.strokeStyle = 'rgba(148,186,204,0.3)'
      ctx.lineWidth = 0.006
      ctx.stroke()
      ctx.restore()
      return
    }

    const ru = (big ? 0.16 : 0.088) * area * k
    const rv = (big ? 0.145 : 0.112) * area * k

    if (big) {
      /* 摊开的水膜：薄薄一层，边缘略深，表面反光只是一道弧 */
      const fg = ctx.createLinearGradient(u0, v0 - rv, u0, v0 + rv)
      fg.addColorStop(0, 'rgba(178,222,242,0.60)')
      fg.addColorStop(0.5, 'rgba(150,209,238,0.48)')
      fg.addColorStop(1, 'rgba(126,192,226,0.60)')
      ctx.beginPath()
      ctx.ellipse(u0, v0, ru, rv, 0, 0, Math.PI * 2)
      ctx.fillStyle = fg
      ctx.fill()
      ctx.strokeStyle = 'rgba(70,138,178,0.45)'
      ctx.lineWidth = 0.006
      ctx.stroke()
      ctx.beginPath()
      ctx.ellipse(u0 - ru * 0.08, v0, ru * 0.8, rv * 0.66, 0, Math.PI * 1.12, Math.PI * 1.86)
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'
      ctx.lineWidth = 0.009
      ctx.stroke()
      ctx.restore()
      return
    }

    const g = ctx.createRadialGradient(u0 - ru * 0.32, v0 - rv * 0.42, 0.004, u0, v0, ru)
    g.addColorStop(0, 'rgba(186,228,246,0.95)')
    g.addColorStop(0.55, 'rgba(150,209,238,0.86)')
    g.addColorStop(1, 'rgba(112,180,220,0.66)')
    ctx.beginPath()
    ctx.ellipse(u0, v0, ru, rv, 0, 0, Math.PI * 2)
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = 'rgba(70,138,178,0.45)'
    ctx.lineWidth = 0.006
    ctx.stroke()

    /* 镜面高光 */
    ctx.beginPath()
    ctx.ellipse(u0 - ru * 0.3, v0 - rv * 0.34, ru * 0.2, rv * 0.24, -0.32, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255,255,255,0.7)'
    ctx.fill()
    ctx.restore()
  }

  /* 蒸发的水汽：细波浪线往上飘 */
  function drawVapor(ctx, cx, fy, strength, clock, seed) {
    for (let i = 0; i < 4; i++) {
      const ph = (clock * 0.34 + i * 0.25 + seed) % 1
      const x = cx - 22 + i * 15 + Math.sin(clock * 2 + i) * 2.5
      const y = fy - 14 - ph * 44
      const a = strength * 0.42 * Math.sin(Math.PI * ph)
      if (a <= 0.01) continue
      ctx.beginPath()
      ctx.moveTo(x, y + 7)
      ctx.quadraticCurveTo(x + 4.5, y, x, y - 7)
      ctx.strokeStyle = `rgba(150,186,204,${a.toFixed(3)})`
      ctx.lineWidth = 1.3
      ctx.stroke()
    }
  }

  /* 胶头滴管：滴一滴水 */
  function drawDropper(ctx, x, y) {
    ctx.save()
    ctx.translate(x, y)
    /* 胶头 */
    ctx.beginPath()
    ctx.ellipse(0, -26, 7.4, 9, 0, 0, Math.PI * 2)
    const bg = ctx.createLinearGradient(-7, -32, 7, -18)
    bg.addColorStop(0, '#8E9BA6')
    bg.addColorStop(0.45, '#C7D2DA')
    bg.addColorStop(1, '#7C8892')
    ctx.fillStyle = bg
    ctx.fill()
    inkStroke(ctx, 1.3)
    ctx.stroke()
    /* 玻璃管 */
    ctx.beginPath()
    ctx.roundRect(-2.6, -18, 5.2, 26, 2.2)
    ctx.fillStyle = 'rgba(232,246,252,0.95)'
    ctx.fill()
    inkStroke(ctx, 1.1)
    ctx.stroke()
    /* 管内液体 */
    ctx.beginPath()
    ctx.roundRect(-1.8, -4, 3.6, 12, 1.6)
    ctx.fillStyle = 'rgba(122,190,226,0.9)'
    ctx.fill()
    ctx.restore()
  }

  /* 吹风机：出风口在 (tipX, tipY)，朝右吹 */
  function drawDryer(ctx, tipX, tipY, clock) {
    ctx.save()
    /* 手柄 */
    ctx.beginPath()
    ctx.roundRect(tipX - 66, tipY + 6, 18, 38, 7)
    const hg = ctx.createLinearGradient(tipX - 66, 0, tipX - 48, 0)
    hg.addColorStop(0, '#5D6B77')
    hg.addColorStop(0.5, '#8D9AA5')
    hg.addColorStop(1, '#4E5A65')
    ctx.fillStyle = hg
    ctx.fill()
    inkStroke(ctx, 1.4)
    ctx.stroke()

    /* 机身 */
    ctx.beginPath()
    ctx.roundRect(tipX - 88, tipY - 16, 64, 32, 10)
    const bg = ctx.createLinearGradient(0, tipY - 16, 0, tipY + 16)
    bg.addColorStop(0, '#96A3AE')
    bg.addColorStop(0.42, '#E6EDF2')
    bg.addColorStop(1, '#79868F')
    ctx.fillStyle = bg
    ctx.fill()
    inkStroke(ctx, 1.6)
    ctx.stroke()

    /* 进风格栅 */
    ctx.strokeStyle = 'rgba(70,84,94,0.45)'
    ctx.lineWidth = 1
    for (let i = 0; i < 3; i++) {
      ctx.beginPath()
      ctx.moveTo(tipX - 84, tipY - 8 + i * 8)
      ctx.lineTo(tipX - 72, tipY - 8 + i * 8)
      ctx.stroke()
    }

    /* 出风嘴 */
    ctx.beginPath()
    ctx.moveTo(tipX - 26, tipY - 14)
    ctx.lineTo(tipX - 2, tipY - 9)
    ctx.lineTo(tipX - 2, tipY + 9)
    ctx.lineTo(tipX - 26, tipY + 14)
    ctx.closePath()
    const ng = ctx.createLinearGradient(0, tipY - 14, 0, tipY + 14)
    ng.addColorStop(0, '#C9D4DB')
    ng.addColorStop(1, '#8C99A3')
    ctx.fillStyle = ng
    ctx.fill()
    inkStroke(ctx, 1.5)
    ctx.stroke()

    /* 出风：几条连续的流线斜着扫过水面 */
    for (let i = 0; i < 3; i++) {
      const y0 = tipY - 11 + i * 9
      ctx.beginPath()
      for (let x = 6; x <= 168; x += 6) {
        const yy = y0 + x * 0.18 + Math.sin(x * 0.055 + clock * 4.2 + i * 0.8) * 2.4
        if (x === 6) ctx.moveTo(x, yy)
        else ctx.lineTo(x, yy)
      }
      ctx.strokeStyle = `rgba(96,158,200,${(0.34 + 0.1 * i).toFixed(3)})`
      ctx.lineWidth = 1.5
      ctx.stroke()
    }

    /* 被吹走的小水珠 */
    for (let i = 0; i < 6; i++) {
      const ph = (clock * 0.85 + i * 0.16) % 1
      const x = 8 + ph * 150
      const y = tipY - 8 + x * 0.18 + Math.sin(clock * 6 + i) * 5
      ctx.beginPath()
      ctx.arc(x, y, 1.6, 0, Math.PI * 2)
      ctx.fillStyle = `rgba(112,180,220,${(0.75 * Math.sin(Math.PI * ph)).toFixed(3)})`
      ctx.fill()
    }
    ctx.restore()
  }

  /* 电加热板：机身坐在桌面上，台面（顶面）比桌面高出一个机身 */
  function drawHotPlate(ctx, cx, baseY, clock) {
    /* 顶面与玻璃片同一透视：dx/dy 与 PLATE 一致，玻璃片正好坐满顶面 */
    const half = 118
    const dx = PLATE.dx
    const bodyH = 18
    const topY = baseY - bodyH
    const dy = PLATE.dy

    /* 顶面 */
    ctx.beginPath()
    ctx.moveTo(cx - half, topY)
    ctx.lineTo(cx + half, topY)
    ctx.lineTo(cx + half + dx, topY - dy)
    ctx.lineTo(cx - half + dx, topY - dy)
    ctx.closePath()
    const tg = ctx.createLinearGradient(cx, topY - dy, cx, topY)
    tg.addColorStop(0, '#5A6169')
    tg.addColorStop(1, '#3A4046')
    ctx.fillStyle = tg
    ctx.fill()
    inkStroke(ctx, 1.3)
    ctx.stroke()

    /* 发热圈：台面边缘一圈暖红（玻璃片盖住中间，只露四周） */
    const pulse = 0.30 + 0.10 * Math.sin(clock * 3.4)
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(cx - half, topY)
    ctx.lineTo(cx + half, topY)
    ctx.lineTo(cx + half + dx, topY - dy)
    ctx.lineTo(cx - half + dx, topY - dy)
    ctx.closePath()
    ctx.strokeStyle = `rgba(255,116,58,${(pulse + 0.22).toFixed(3)})`
    ctx.lineWidth = 7
    ctx.stroke()
    ctx.restore()

    /* 正面 */
    ctx.beginPath()
    ctx.roundRect(cx - half, topY, half * 2, bodyH, 3)
    const fg = ctx.createLinearGradient(cx, topY, cx, baseY)
    fg.addColorStop(0, '#6E767D')
    fg.addColorStop(1, '#3C4248')
    ctx.fillStyle = fg
    ctx.fill()
    inkStroke(ctx, 1.6)
    ctx.stroke()

    /* 指示灯 + 旋钮 */
    ctx.beginPath()
    ctx.arc(cx + half - 22, topY + bodyH / 2, 3.6, 0, Math.PI * 2)
    ctx.fillStyle = '#FF6B4A'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(cx - half + 22, topY + bodyH / 2, 5, 0, Math.PI * 2)
    ctx.fillStyle = '#A7B0B7'
    ctx.fill()
    inkStroke(ctx, 1.1)
    ctx.stroke()
  }

  /* ---------------- 场景 ---------------- */
  function drawScene(ctx, s) {
    const step = s.step
    const tL = timeToDry(step, 'L', s.heat)
    const tR = timeToDry(step, 'R', s.heat)
    const remL = Math.max(0, 1 - s.t / tL)
    const remR = Math.max(0, 1 - s.t / tR)

    const geoL = { cx: -160, fy: 70 }
    const geoR = step === 2 ? { cx: 160, fy: 54 } : { cx: 150, fy: 70 }

    /* 背景墙 */
    const wg = ctx.createLinearGradient(0, -210, 0, 74)
    wg.addColorStop(0, 'rgba(230,241,250,0.95)')
    wg.addColorStop(1, 'rgba(249,252,254,0.95)')
    ctx.fillStyle = wg
    ctx.fillRect(-330, -220, 660, 296)
    const vg = ctx.createRadialGradient(-40, -60, 40, -40, -60, 420)
    vg.addColorStop(0, 'rgba(255,255,255,0.85)')
    vg.addColorStop(1, 'rgba(214,229,240,0.35)')
    ctx.fillStyle = vg
    ctx.fillRect(-330, -220, 660, 296)

    /* 桌面 */
    const tg = ctx.createLinearGradient(0, 74, 0, 210)
    tg.addColorStop(0, 'rgba(213,228,237,0.96)')
    tg.addColorStop(1, 'rgba(196,214,225,0.55)')
    ctx.fillStyle = tg
    ctx.fillRect(-330, 74, 660, 160)
    ctx.beginPath()
    ctx.moveTo(-330, 74)
    ctx.lineTo(330, 74)
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'
    ctx.lineWidth = 2.4
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(-330, 75.4)
    ctx.lineTo(330, 75.4)
    ctx.strokeStyle = 'rgba(120,148,162,0.3)'
    ctx.lineWidth = 1
    ctx.stroke()

    if (step === 2) drawHotPlate(ctx, geoR.cx, 74, s.clock)

    /* 两块玻璃片 */
    drawPlateShadow(ctx, geoL.cx, geoL.fy)
    if (step !== 2) drawPlateShadow(ctx, geoR.cx, geoR.fy)
    drawSlide(ctx, geoL.cx, geoL.fy)
    drawSlide(ctx, geoR.cx, geoR.fy)

    /* 水 */
    drawPuddle(ctx, geoL.cx, geoL.fy, remL, 1)
    drawPuddle(ctx, geoR.cx, geoR.fy, remR, step === 0 ? 2.5 : 1)

    /* 水汽：越接近干、越弱 */
    if (s.started) {
      drawVapor(ctx, geoL.cx + 20, geoL.fy - 26, Math.min(1, remL * 1.6) * 0.7, s.clock, 0)
      drawVapor(ctx, geoR.cx + 20, geoR.fy - 26, Math.min(1, remR * 1.6) * (step === 1 ? 1.15 : 0.95), s.clock, 0.4)
    }

    /* 一开始的滴管 */
    if (s.started && s.t < 1.1) {
      const k = s.t / 1.1
      const dy = -70 + k * 56
      drawDropper(ctx, geoL.cx + 20, geoL.fy - 34 + dy)
      drawDropper(ctx, geoR.cx + 20, geoR.fy - 34 + dy)
    }

    /* 第二步：吹风机 */
    if (step === 1) drawDryer(ctx, 40, geoR.fy - 56, s.clock)

    /* 计时 */
    const bothDry = remL <= 0.002 && remR <= 0.002
    chip(ctx, 0, -152, 218, 19, bothDry
      ? '两滴都干了：看谁先干'
      : (s.started ? `计时 ${s.t.toFixed(1)} s` : '点右侧按钮：各滴一滴水'), {
      fs: 9, fill: 'rgba(255,255,255,0.96)', stroke: 'rgba(207,216,220,0.9)', color: '#455A64',
    })

    /* 每块玻璃片上方的标注（引线指向玻璃片） */
    const labels = step === 0
      ? ['不摊开（表面积小）', '摊开（表面积大）']
      : step === 1
        ? ['不吹风', '吹冷风']
        : ['常温 20 ℃', `加热板 ${s.heat} ℃`]

    const callout = (cx, fy, text, hot) => {
      const cy = -46
      chip(ctx, cx, cy, 186, 19, text, hot
        ? { fs: 9, fill: 'rgba(255,248,225,0.97)', stroke: 'rgba(255,182,60,0.6)', color: '#B26A00' }
        : { fs: 9, fill: 'rgba(255,255,255,0.97)', stroke: 'rgba(120,144,156,0.45)', color: '#455A64' })
      const endY = fy - PLATE.dy + 4
      ctx.beginPath()
      ctx.moveTo(cx, cy + 10)
      ctx.lineTo(cx, endY)
      ctx.setLineDash([3, 3])
      ctx.strokeStyle = hot ? 'rgba(214,150,40,0.55)' : 'rgba(120,144,156,0.5)'
      ctx.lineWidth = 1.2
      ctx.stroke()
      ctx.setLineDash([])
    }
    callout(geoL.cx + 20, geoL.fy, labels[0], false)
    callout(geoR.cx + 20, geoR.fy, labels[1], true)

    const stateChip = (rem) => {
      if (!S.current.started) return '还没滴'
      if (rem <= 0.002) return '已干 ✓'
      return `剩 ${Math.round(rem * 100)}%`
    }
    chip(ctx, geoL.cx + 20, 100, 124, 16, stateChip(remL), {
      fs: 8.4, fill: 'rgba(248,250,252,0.96)', stroke: 'rgba(207,216,220,0.8)', color: '#546E7A',
    })
    chip(ctx, geoR.cx + 20, 100, 124, 16, stateChip(remR), {
      fs: 8.4, fill: 'rgba(248,250,252,0.96)', stroke: 'rgba(207,216,220,0.8)', color: '#546E7A',
    })

    /* 底部结论 */
    chip(ctx, 0, 168, 430, 20, STEP_TIP[step], {
      fs: 9.2, fill: 'rgba(255,248,225,0.97)', stroke: 'rgba(255,182,60,0.6)', color: '#B26A00',
    })
  }

  /* ---------------- 交互 ---------------- */
  function chooseStep(i) {
    const s = S.current
    s.step = i
    s.t = 0
    s.started = false
    s.paused = false
    bump()
  }

  function changeTab(next) {
    S.current.tab = next
    setTab(next)
    if (next === 1) chooseStep(0)
    bump()
  }

  function primary() {
    const s = S.current
    if (!s.started) { s.started = true; s.paused = false; s.t = 0; bump(); return }
    const tl = timeToDry(s.step, 'L', s.heat)
    const tr = timeToDry(s.step, 'R', s.heat)
    if (s.t >= Math.max(tl, tr)) { s.t = 0; s.paused = false; bump(); return }
    s.paused = !s.paused
    bump()
  }

  function resetAll() {
    const s = S.current
    s.heat = 60
    chooseStep(0)
  }

  const s = S.current
  const step = s.step
  const tL = timeToDry(step, 'L', s.heat)
  const tR = timeToDry(step, 'R', s.heat)
  const remL = Math.max(0, 1 - s.t / tL)
  const remR = Math.max(0, 1 - s.t / tR)
  const bothDry = s.started && remL <= 0.002 && remR <= 0.002

  const primaryLabel = !s.started
    ? '💧 各滴一滴水'
    : bothDry
      ? '↺ 再来一次'
      : s.paused ? '▶ 继续' : '⏸ 暂停'

  const footNote = step === 0
    ? '两滴水量相同，只有表面积不同：摊开的那滴约 12 s 先干，另一滴要 30 s'
    : step === 1
      ? '只有空气流动不同：被吹的那滴约 11 s 干，不吹的要 30 s'
      : '只有温度不同：加热的那滴随温度升高而更快干，常温那滴要 30 s'

  if (tab === 2) {
    return (
      <SceneShell
        title="探究蒸发快慢的影响因素"
        tab={tab}
        onTabChange={changeTab}
        onReset={resetAll}
        tab1Label="📊 实验演示"
        tab2Label="🔧 自己动手"
        handsOn={THERMAL_HANDS_ON.evaporation}
      >
        <NbEvaporationLab />
      </SceneShell>
    )
  }

  return (
    <SceneShell
      title="探究蒸发快慢的影响因素"
      tab={tab}
      onTabChange={changeTab}
      onReset={resetAll}
      tab1Label="📊 实验演示"
      tab2Label="🔧 自己动手"
    >
      <div className="mp-evap" style={{ ...styles.workspace, ...(compact && portrait ? styles.workspaceStack : null) }}>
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
              <button type="button" style={{ ...styles.railBtn, ...styles.railGo }} onClick={primary}>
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
                <div style={styles.panelTitle}>💧 蒸发快慢</div>
                <div style={styles.panelSub}>控制变量法 · 表面积 / 流速 / 温度</div>
              </div>
              <span style={styles.badge}>八年级</span>
            </div>

            <div style={styles.stepRow}>
              {STEPS.map((item, i) => (
                <button key={item.short} type="button" style={i === step ? styles.stepOn : styles.stepBtn} onClick={() => chooseStep(i)}>
                  {compact ? item.tiny : item.short}
                </button>
              ))}
            </div>

            <div style={styles.liveCard}>
              <div style={styles.liveItem}><span>时间</span><b style={{ color: '#37474F' }}>{s.started ? `${s.t.toFixed(1)} s` : '—'}</b></div>
              <div style={styles.liveItem}><span>左边</span><b style={{ color: '#546E7A' }}>{s.started ? (remL <= 0.002 ? '已干' : `${Math.round(remL * 100)}%`) : '—'}</b></div>
              <div style={styles.liveItem}><span>右边</span><b style={{ color: '#B26A00' }}>{s.started ? (remR <= 0.002 ? '已干' : `${Math.round(remR * 100)}%`) : '—'}</b></div>
            </div>

            {step === 2 && (
              <div style={styles.ctrlRow}>
                <span style={styles.ctrlName}>加热板</span>
                <input
                  type="range" min="40" max="90" step="5" value={s.heat}
                  onChange={e => { S.current.heat = +e.target.value; S.current.t = 0; S.current.paused = false; bump() }}
                  style={styles.slider}
                />
                <span style={styles.ctrlVal}>{s.heat} ℃</span>
              </div>
            )}

            {!compact && (
              <>
                <Section title="实验目的" color="#1565C0">
                  <div>用控制变量法，探究液体的<b>表面积</b>、<b>空气流动速度</b>、<b>温度</b>对蒸发快慢的影响。</div>
                </Section>
                <Section title="实验原理" color="#6A1B9A">
                  <div>蒸发是只在液体表面发生的缓慢汽化现象。表面积越大、液面上方空气流动越快、温度越高，蒸发越快；不同液体蒸发快慢也不同，酒精比水快。</div>
                </Section>
                <Section title="实验器材" color="#0277BD">
                  <div>两块相同的玻璃片、胶头滴管、玻璃棒、水、吹风机（冷风）、电加热板、秒表。</div>
                </Section>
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
            <Section title="实验结论" color="#E65100"><div>{CONCLUSION}</div></Section>
          </div>

          <div style={styles.sideFooter}>
            <button type="button" style={styles.primary} onClick={primary}>{primaryLabel}</button>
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
  stepBtn: { flex: '1 1 30%', border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 7, padding: '7px 6px', fontSize: 11, cursor: 'pointer' },
  stepOn: { flex: '1 1 30%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 7, padding: '7px 6px', fontSize: 11, fontWeight: 700, cursor: 'pointer' },
  section: { borderTop: '1px solid #EEF2F6', padding: '6px 0 5px' },
  sectionTitle: { fontSize: 11, fontWeight: 800, letterSpacing: 0.4, marginBottom: 4 },
  sectionBody: { fontSize: 11.5, lineHeight: 1.65, color: '#455A64' },
  ol: { margin: 0, paddingLeft: 17 },
  ul: { margin: 0, paddingLeft: 16 },
  liveCard: { display: 'grid', gridTemplateColumns: '0.9fr 1fr 1fr', gap: 6, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '7px 9px', marginTop: 8 },
  liveItem: { display: 'flex', flexDirection: 'column', gap: 2, fontSize: 10, color: '#78909C' },
  ctrlRow: { display: 'flex', alignItems: 'center', gap: 6, marginTop: 7 },
  ctrlName: { fontSize: 10.5, color: '#546E7A', whiteSpace: 'nowrap', fontWeight: 700 },
  slider: { flex: '1 1 auto', minWidth: 0, accentColor: '#E64A19' },
  ctrlVal: { fontSize: 10.5, color: '#37474F', width: 46, textAlign: 'right' },
  railBtn: { border: '1px solid #CFD8DC', background: 'rgba(255,255,255,0.92)', color: '#546E7A', borderRadius: 999, padding: '5px 10px', fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 1px 4px rgba(38,50,56,0.08)' },
  railOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 700 },
  railGo: { border: '1px solid #FB8C00', background: 'rgba(255,243,224,0.95)', color: '#E65100', fontWeight: 700 },
  primary: { width: '100%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8, padding: '10px 8px', fontSize: 13, fontWeight: 700, cursor: 'pointer' },
  footNote: { marginTop: 6, fontSize: 10, color: '#90A4AE', textAlign: 'center' },
}