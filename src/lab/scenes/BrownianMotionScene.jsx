import { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import { useCompactUI } from '../utils/compactUI'
import { THERMAL_LESSONS, THERMAL_HANDS_ON } from './thermalLessons'
import BrownianLab from './BrownianLab'
import {
  FONT, chip, drawMicroscope, drawView,
  makeParticle, makeMolecules, stepMolecules, stepWalk,
} from './brownianRig'

/**
 * BrownianMotionScene — 布朗运动
 *
 * Tab1 实验演示（手绘墨线，三步）：
 *   ① 发现：显微镜下花粉/碳粒的无规则运动（排除风与震动、炒熟花粉、矿物粉末都一样）
 *   ② 成因：水分子从各方向撞击不平衡 → 合力方向不断改变
 *   ③ 影响因素：温度越高、颗粒越小，运动越剧烈
 * Tab2 自己动手：滴墨制悬浊液 → 制片 → 调焦 → 每 3 s 记点 → 连成折线
 */

const DESIGN_H = 360
const MARK_INTERVAL = 3 // s，视频里的“每隔三秒记录一次”

const STEPS = [
  { short: '① 发现', name: '布朗的发现' },
  { short: '② 成因', name: '分子撞击不平衡' },
  { short: '③ 影响因素', name: '温度与颗粒大小' },
]

const STEP_GUIDE = {
  0: [
    '把花粉（或墨汁碳粒）制成悬浊液，滴在载玻片上，放在显微镜载物台上。',
    '换到密闭、无风、无震动的环境重做一遍，颗粒仍在无规则运动。',
    '把花粉炒熟、用保存几百年的花粉、用没有生命的矿物粉末，结果都一样。',
    '结论：这不是生命活动，也不是外界干扰，是液体分子在“推”它。',
  ],
  1: [
    '水分子永不停息地做无规则运动，不断从各个方向撞击小颗粒。',
    '某一瞬间各方向撞击的次数不一定相等：撞得多的一侧把颗粒往另一边推。',
    '受力不平衡，合力把颗粒推向撞击少的一侧；下一瞬间方向又变。',
    '所以颗粒的路线是无数条杂乱小折线连成的无规则运动。',
  ],
  2: [
    '同一颗粒：温度越高，水分子运动越剧烈、撞击越频繁，布朗运动越明显。',
    '同一温度：颗粒越小，各方向撞击的差别越容易体现出来，运动越剧烈。',
    '颗粒太大（如汤里的胡椒粉翻滚）多是对流造成的，不算布朗运动。',
  ],
}

const STEP_NOTES = {
  0: [
    '显微镜下看到的是固体“小颗粒”，不是水分子——水分子太小，光学显微镜看不见。',
    '颗粒要悬浮在液体里，沉底或浮在表面都不能算。',
  ],
  1: [
    '布朗运动是悬浮颗粒的运动，不是分子本身的运动。',
    '但它能反映液体分子在永不停息地做无规则运动。',
  ],
  2: [
    '必须排除风、震动、对流等外界影响后再观察到的无规则运动，才是布朗运动。',
    '轨迹是“每隔一段时间记一个位置再连线”得到的折线，真实路线比折线乱得多。',
  ],
}

const CONCLUSION = '布朗运动是悬浮在液体中的固体小颗粒的无规则运动，由液体分子从各个方向撞击不平衡引起；颗粒越小、温度越高，布朗运动越明显。它反映了液体分子的无规则运动。'

const LESSON = THERMAL_LESSONS.brownianMotion

export default function BrownianMotionScene() {
  const canvasRef = useRef(null)
  const animRef = useRef(null)
  const S = useRef({
    tab: 1,
    step: 0,
    running: true,
    temp: 20,
    size: 0.6,      // μm
    cmpMode: 'temp', // 第③步对照维度：temp 温度 / size 颗粒大小
    t: 0,
    mark: 0,
    a: null,
    b: null,
    molA: [],
    molB: [],
  })

  const [tab, setTab] = useState(1)
  const compact = useCompactUI()
  const [rotated, setRotated] = useState(() => typeof document !== 'undefined'
    && document.documentElement.classList.contains('force-landscape'))
  const [portrait, setPortrait] = useState(() => typeof window !== 'undefined'
    && window.matchMedia('(pointer: coarse)').matches && window.innerHeight > window.innerWidth)
  const [ui, setUi] = useState(0)
  void ui
  const lastUiAt = useRef(0)
  const bump = () => setUi(v => v + 1)

  useEffect(() => {
    const onResize = () => {
      setRotated(document.documentElement.classList.contains('force-landscape'))
      setPortrait(window.matchMedia('(pointer: coarse)').matches && window.innerHeight > window.innerWidth)
    }
    window.addEventListener('resize', onResize)
    window.addEventListener('orientationchange', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      window.removeEventListener('orientationchange', onResize)
    }
  }, [])

  /* 初次布籽：视野内的颗粒与水分子 */
  function seed(s, boundA = 108) {
    const pr = 4.2 + s.size * 5.4
    s.a = makeParticle({ x: -10, y: 6, r: pr, seed: 1.2 })
    s.b = makeParticle({ x: 12, y: -8, r: pr, seed: 3.4 })
    s.molA = makeMolecules(26, boundA - 6, 2.1)
    s.molB = makeMolecules(26, boundA - 6, 2.1)
    s.t = 0
    s.mark = 0
  }

  useEffect(() => {
    const s = S.current
    if (!s.a) seed(s)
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
      const k = Math.min(1, height / DESIGN_H) || 1
      R.k = k
      R.ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0)
      R.W = width / k
      R.H = height / k
    }
    R.resize()
    R.render = () => render(R)

    let last = performance.now()
    const loop = now => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      const st = S.current
      if (st.running) {
        st.t += dt
        const step = st.step
        const radiusPx = 4.2 + st.size * 5.4
        if (step !== 2) {
          if (st.a) {
            st.a.r = radiusPx
            stepWalk(st.a, dt, { tempC: st.temp, radiusUm: st.size, bound: step === 1 ? 142 : 106 })
          }
          stepMolecules(st.molA, dt, step === 1 ? 142 : 106, 0.9 + st.temp / 90)
        } else {
          const sizeMode = st.cmpMode === 'size'
          const tA = sizeMode ? st.temp : 20
          const tB = sizeMode ? st.temp : 85
          if (st.a) {
            st.a.r = sizeMode ? 8.6 : 5.6
            stepWalk(st.a, dt, { tempC: tA, radiusUm: sizeMode ? 1.1 : st.size, bound: 92 })
          }
          if (st.b) {
            st.b.r = sizeMode ? 4.2 : 5.6
            stepWalk(st.b, dt, { tempC: tB, radiusUm: sizeMode ? 0.22 : st.size, bound: 92 })
          }
          stepMolecules(st.molA, dt, 92, 0.9 + tA / 90)
          stepMolecules(st.molB, dt, 92, 0.9 + tB / 90)
        }

        const due = Math.floor(st.t / MARK_INTERVAL)
        if (due > st.mark) {
          st.mark = due
          if (st.a) st.a.marks.push({ x: st.a.x, y: st.a.y })
          if (step === 2 && st.b) st.b.marks.push({ x: st.b.x, y: st.b.y })
          if (now - lastUiAt.current > 200) { lastUiAt.current = now; setUi(v => v + 1) }
        }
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab])

  function changeTab(next) {
    const s = S.current
    s.tab = next
    if (next === 1) {
      s.step = 0
      s.running = true
      seed(s)
    }
    setTab(next)
    bump()
  }

  function resetAll() {
    const s = S.current
    if (s.tab === 2) {
      document.dispatchEvent(new CustomEvent('nb-brownian-reset'))
      return
    }
    s.step = 0
    s.running = true
    s.temp = 20
    s.size = 0.6
    seed(s)
    bump()
  }

  function chooseStep(i) {
    const s = S.current
    s.step = i
    s.t = 0
    s.mark = 0
    if (s.a) s.a.marks = [{ x: s.a.x, y: s.a.y }]
    if (s.b) s.b.marks = [{ x: s.b.x, y: s.b.y }]
    if (i === 2) {
      s.b = makeParticle({ x: 12, y: -8, r: 4.2 + s.size * 5.4, seed: 3.4 })
      s.molB = makeMolecules(26, 86, 2.1)
    }
    s.running = true
    bump()
  }

  function setCmpMode(mode) {
    const s = S.current
    if (s.cmpMode === mode) return
    s.cmpMode = mode
    s.t = 0
    s.mark = 0
    s.a = makeParticle({ x: -14, y: 8, r: mode === 'size' ? 8.6 : 5.6, seed: 1.2 })
    s.b = makeParticle({ x: 16, y: -6, r: mode === 'size' ? 4.2 : 5.6, seed: 3.4 })
    s.molA = makeMolecules(26, 86, 2.1)
    s.molB = makeMolecules(26, 86, 2.1)
    s.running = true
    bump()
  }

  function toggleRun() {
    S.current.running = !S.current.running
    bump()
  }

  function setTemp(v) {
    S.current.temp = v
    bump()
  }

  function setSize(v) {
    S.current.size = v
    bump()
  }

  /* ---------------- 绘制 ---------------- */

  function render(R) {
    const { ctx, W, H } = R
    if (!W || !H) return
    const s = S.current
    ctx.clearRect(0, 0, W, H)
    ctx.fillStyle = '#F7FAFD'
    ctx.fillRect(0, 0, W, H)

    if (s.step === 2) drawCompare(ctx, W, H, s)
    else drawObserve(ctx, W, H, s)

    if (!compact) drawCaption(ctx, W, H, s)
  }

  /* ① 发现 / ② 成因：显微镜 + 一个视野 */
  function drawObserve(ctx, W, H, s) {
    if (portrait) { drawObservePortrait(ctx, W, H, s); return }
    const wide = W >= 700 && H >= 360
    const sc = wide
      ? Math.min((H - 34) / 360, W / 780, 1.5)
      : Math.max(0.44, Math.min((H - 10) / 350, W / 760))

    ctx.save()
    ctx.translate(W * 0.5, H * 0.52)
    ctx.scale(sc, sc)

    if (s.step === 0) {
      drawMicroscope(ctx, { x: -212, y: 22, scale: 0.94, slide: true })
      const cx = 146
      const cy = -36
      const r = 116
      // 放大光路（虚线锥）
      ctx.save()
      ctx.setLineDash([5, 4])
      ctx.strokeStyle = 'rgba(120,144,156,0.55)'
      ctx.lineWidth = 1.1
      ctx.beginPath()
      ctx.moveTo(-212, -22)
      ctx.lineTo(cx - r, cy - 46)
      ctx.moveTo(-212, -22)
      ctx.lineTo(cx - r, cy + 46)
      ctx.stroke()
      ctx.restore()
      chip(ctx, -212 + 74, -150, 62, 17, '目镜', { fs: 8.6 })
      chip(ctx, -212 + 6, -14, 54, 16, '物镜', { fs: 8.4, fill: 'rgba(255,255,255,0.9)' })
      chip(ctx, -212 + 92, 6, 66, 16, '载物台', { fs: 8.4, fill: 'rgba(255,255,255,0.9)' })
      chip(ctx, -212 + 4, 96, 58, 16, '反光镜', { fs: 8.4, fill: 'rgba(255,255,255,0.9)' })

      drawView(ctx, cx, cy, r, {
        temp: s.temp,
        particles: s.a ? [s.a] : [],
        label: '显微镜视野 · 花粉悬浊液',
      })
      chip(ctx, cx, cy + r + 30, 236, 20, '方向不定、快慢不定 → 无规则运动', {
        fill: 'rgba(232,242,252,0.98)', stroke: 'rgba(21,101,192,0.4)', color: '#1565C0', fs: 9.2,
      })
    } else {
      drawMicroscope(ctx, { x: -300, y: 66, scale: 0.58, dim: true, slide: true })
      const cx = 30
      const cy = -14
      const r = 150
      drawView(ctx, cx, cy, r, {
        temp: s.temp,
        particles: s.a ? [s.a] : [],
        molecules: s.molA,
        mode: 'impact',
        label: '放大：水分子撞击颗粒',
      })
      chip(ctx, cx, cy + r + 30, 250, 20, '各方向撞击次数不等 → 合力不断改变', {
        fill: 'rgba(253,236,234,0.98)', stroke: 'rgba(198,40,40,0.4)', color: '#C62828', fs: 9.2,
      })
    }
    ctx.restore()
  }

  /* 竖屏：显微镜在上、视野在下（不缩放世界坐标，保证图注字号可读） */
  function drawObservePortrait(ctx, W, H, s) {
    ctx.save()
    ctx.translate(W * 0.5, 0)
    /* 左：显微镜；右：圆形视野（避免显微镜遮挡视野与图注） */
    const r = Math.min(W * 0.46, H * 0.3)
    const cx = W * 0.5 - r - 10
    const cy = H * 0.4
    const msx = -W * 0.5 + 46
    const msy = H * 0.62
    if (s.step === 0) {
      drawMicroscope(ctx, { x: msx, y: msy, scale: 0.46, slide: true })
      ctx.save()
      ctx.setLineDash([5, 4])
      ctx.strokeStyle = 'rgba(120,144,156,0.55)'
      ctx.lineWidth = 1.1
      ctx.beginPath()
      ctx.moveTo(msx + 18, msy - 92)
      ctx.lineTo(cx - r * 0.78, cy - r * 0.45)
      ctx.stroke()
      ctx.restore()
      drawView(ctx, cx, cy, r, {
        temp: s.temp,
        particles: s.a ? [s.a] : [],
        label: '显微镜视野 · 花粉悬浊液',
      })
      chip(ctx, 0, cy + r + 34, Math.min(W - 16, 250), 20, '方向不定、快慢不定 → 无规则运动', {
        fill: 'rgba(232,242,252,0.98)', stroke: 'rgba(21,101,192,0.4)', color: '#1565C0', fs: 9,
      })
    } else {
      drawMicroscope(ctx, { x: msx, y: msy, scale: 0.42, dim: true, slide: true })
      drawView(ctx, cx, cy, r, {
        temp: s.temp,
        particles: s.a ? [s.a] : [],
        molecules: s.molA,
        mode: 'impact',
        label: '放大：水分子撞击颗粒',
      })
      chip(ctx, 0, cy + r + 34, Math.min(W - 16, 260), 20, '各方向撞击次数不等 → 合力不断改变', {
        fill: 'rgba(253,236,234,0.98)', stroke: 'rgba(198,40,40,0.4)', color: '#C62828', fs: 9,
      })
    }
    ctx.restore()
  }

  /* ③ 影响因素：两种对照并排（温度 / 颗粒大小） */
  function drawCompare(ctx, W, H, s) {
    if (portrait) { drawComparePortrait(ctx, W, H, s); return }
    const wide = W >= 700 && H >= 360
    const sc = wide
      ? Math.min((H - 30) / 330, W / 700, 1.5)
      : Math.max(0.42, Math.min((H - 8) / 320, W / 700))
    ctx.save()
    ctx.translate(W * 0.5, H * 0.52)
    ctx.scale(sc, sc)

    const r = 104
    const sizeMode = s.cmpMode === 'size'
    const tA = sizeMode ? s.temp : 20
    const tB = sizeMode ? s.temp : 85

    drawView(ctx, -132, -22, r, {
      temp: tA,
      particles: s.a ? [s.a] : [],
      molecules: s.molA,
      label: sizeMode ? '大颗粒 · 1.1 μm' : '冷水 · 20 ℃',
    })
    drawView(ctx, 132, -22, r, {
      temp: tB,
      particles: s.b ? [s.b] : [],
      molecules: s.molB,
      label: sizeMode ? '小颗粒 · 0.2 μm' : '热水 · 85 ℃',
    })

    // 两条轨迹：3 s 平均位移 + 散布范围（直观量化“谁更剧烈”）
    const stats = p => {
      if (!p || p.marks.length < 2) return { step: 0, spread: 0 }
      const ms = p.marks
      let sum = 0
      for (let i = 1; i < ms.length; i++) sum += Math.hypot(ms[i].x - ms[i - 1].x, ms[i].y - ms[i - 1].y)
      const xs = ms.map(m => m.x)
      const ys = ms.map(m => m.y)
      return {
        step: Math.round(sum / (ms.length - 1)),
        spread: Math.round(Math.max(
          Math.max(...xs) - Math.min(...xs),
          Math.max(...ys) - Math.min(...ys),
        )),
      }
    }
    const sa = stats(s.a)
    const sb = stats(s.b)
    chip(ctx, -132, -22 + r + 32, 150, 18, `3 s 走 ${sa.step} · 散布 ${sa.spread}`, {
      fill: 'rgba(255,255,255,0.95)', stroke: 'rgba(21,101,192,0.35)', color: '#1565C0', fs: 8.4,
    })
    chip(ctx, 132, -22 + r + 32, 150, 18, `3 s 走 ${sb.step} · 散布 ${sb.spread}`, {
      fill: 'rgba(255,255,255,0.95)', stroke: 'rgba(198,40,40,0.35)', color: '#C62828', fs: 8.4,
    })
    chip(ctx, 0, -22 + r + 58, 330, 20, sizeMode
      ? '同一温度：颗粒越小，撞击越不平衡 → 布朗运动越剧烈'
      : '温度越高，分子撞击越猛 → 布朗运动越剧烈', {
      fill: 'rgba(255,243,224,0.98)', stroke: 'rgba(230,145,0,0.4)', color: '#B26A00', fs: 9,
    })
    chip(ctx, 0, -22 + r + 82, 396, 18, 'A 起点 · B 现在；蓝色小点是水分子示意（真实显微镜看不到）', {
      fill: 'rgba(255,255,255,0.9)', stroke: 'rgba(176,190,197,0.7)', color: '#607D8B', fs: 8.2,
    })
    ctx.restore()
  }

  function drawComparePortrait(ctx, W, H, s) {
    ctx.save()
    ctx.translate(W * 0.5, 0)
    const r = Math.min(W * 0.225, H * 0.2)
    const cy = H * 0.4
    const sizeMode = s.cmpMode === 'size'
    const tA = sizeMode ? s.temp : 20
    const tB = sizeMode ? s.temp : 85
    drawView(ctx, -r - 8, cy, r, {
      temp: tA,
      particles: s.a ? [s.a] : [],
      molecules: s.molA,
      label: sizeMode ? '大颗粒 1.1 μm' : '冷水 20 ℃',
    })
    drawView(ctx, r + 8, cy, r, {
      temp: tB,
      particles: s.b ? [s.b] : [],
      molecules: s.molB,
      label: sizeMode ? '小颗粒 0.2 μm' : '热水 85 ℃',
    })

    const stat = p => {
      if (!p || p.marks.length < 2) return '3 s 走 0'
      const ms = p.marks
      let sum = 0
      for (let i = 1; i < ms.length; i++) sum += Math.hypot(ms[i].x - ms[i - 1].x, ms[i].y - ms[i - 1].y)
      return `3 s 走 ${Math.round(sum / (ms.length - 1))}`
    }
    chip(ctx, -r - 8, cy + r + 30, Math.min(r * 2, 120), 17, stat(s.a), {
      fill: 'rgba(255,255,255,0.95)', stroke: 'rgba(21,101,192,0.35)', color: '#1565C0', fs: 8.2,
    })
    chip(ctx, r + 8, cy + r + 30, Math.min(r * 2, 120), 17, stat(s.b), {
      fill: 'rgba(255,255,255,0.95)', stroke: 'rgba(198,40,40,0.35)', color: '#C62828', fs: 8.2,
    })
    chip(ctx, 0, cy + r + 56, Math.min(W - 12, 320), 19, sizeMode
      ? '同一温度：颗粒越小 → 布朗运动越剧烈'
      : '温度越高，分子撞击越猛 → 布朗运动越剧烈', {
      fill: 'rgba(255,243,224,0.98)', stroke: 'rgba(230,145,0,0.4)', color: '#B26A00', fs: 8.8,
    })
    ctx.restore()
  }

  function drawCaption(ctx, W, H, s) {
    const text = [
      '① 1827 年布朗用显微镜观察水中的花粉：颗粒在不停地做无规则运动',
      '② 水分子从各个方向撞击颗粒，某一瞬间合力不为零 → 颗粒被推着乱走',
      '③ 同一颗粒：温度越高越剧烈；同一温度：颗粒越小越剧烈',
    ][s.step]
    ctx.font = `600 9.6px ${FONT}`
    const w = ctx.measureText(text).width
    const bw = Math.min(W - 24, w + 26)
    ctx.beginPath()
    ctx.roundRect(12, H - 30, bw, 19, 9)
    ctx.fillStyle = 'rgba(255,255,255,0.94)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(207,216,220,0.9)'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.fillStyle = '#455A64'
    ctx.textAlign = 'left'
    ctx.fillText(text, 24, H - 17)
  }

  const s = S.current
  const marks = s.a ? s.a.marks.length : 0

  if (tab === 2) {
    return (
      <SceneShell
        title="布朗运动"
        tab={tab}
        onTabChange={changeTab}
        onReset={resetAll}
        tab1Label="📊 实验演示"
        tab2Label="🔧 自己动手"
        handsOn={THERMAL_HANDS_ON.brownianMotion}
      >
        <BrownianLab />
      </SceneShell>
    )
  }

  return (
    <SceneShell
      title="布朗运动"
      tab={tab}
      onTabChange={changeTab}
      onReset={resetAll}
      tab1Label="📊 实验演示"
      tab2Label="🔧 自己动手"
    >
      <div className="mp-heat" style={{ ...styles.workspace, ...(portrait ? styles.workspacePortrait : null) }}>
        <div className="mp-demo" style={{ ...styles.demoPane, ...(compact && portrait ? styles.demoPanePortrait : null) }}>
          <canvas ref={canvasRef} style={styles.canvasFlex} />
          {compact && (
            <div
              className="sh-step-rail"
              style={{ ...styles.stepRail, ...(portrait ? styles.stepRailPortrait : rotated ? null : styles.stepRailBottom) }}
            >
              {STEPS.map((item, i) => (
                <button
                  key={item.short}
                  type="button"
                  style={{ ...styles.railBtn, ...(i === s.step ? styles.railOn : null) }}
                  onClick={() => chooseStep(i)}
                >
                  {item.short}
                </button>
              ))}
              <button
                type="button"
                style={{ ...styles.railBtn, ...styles.railFire, ...(s.running ? styles.railFireOn : null) }}
                onClick={toggleRun}
              >
                {s.running ? '⏸ 暂停' : '▶ 观察'}
              </button>
            </div>
          )}
          {compact && !portrait && (
            <div className="sh-readout" style={styles.readout}>
              <div style={styles.readoutRow}><span>计时</span><b>{Math.floor(s.t)} s</b></div>
              <div style={styles.readoutRow}><span>温度</span><b style={{ color: s.temp >= 55 ? '#C62828' : '#1565C0' }}>{s.temp} ℃</b></div>
              <div style={styles.readoutRow}><span>记点</span><b>{marks}</b></div>
            </div>
          )}
        </div>

        <aside
          className="scene-side"
          style={{
            ...styles.side,
            ...(compact ? (portrait ? styles.sidePortrait : rotated ? styles.sideDrawer : styles.sideCompactSide) : null),
          }}
        >
          <div style={styles.sideScroll}>
            <div style={styles.panelHead}>
              <div>
                <div style={styles.panelTitle}>🌾 布朗运动</div>
                <div style={styles.panelSub}>悬浮颗粒 · 看折线 · 论成因</div>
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

            {s.step === 2 && (
              <div style={styles.cmpRow}>
                <button type="button" style={s.cmpMode === 'temp' ? styles.cmpOn : styles.cmpBtn} onClick={() => setCmpMode('temp')}>
                  温度对比
                </button>
                <button type="button" style={s.cmpMode === 'size' ? styles.cmpOn : styles.cmpBtn} onClick={() => setCmpMode('size')}>
                  颗粒大小对比
                </button>
              </div>
            )}

            <div style={styles.liveCard}>
              <div style={styles.liveItem}><span>观察时间</span><b style={{ color: '#37474F' }}>{Math.floor(s.t)} s</b></div>
              <div style={styles.liveItem}><span>液体温度</span><b style={{ color: s.temp >= 55 ? '#C62828' : '#1565C0' }}>{s.step === 2 ? (s.cmpMode === 'size' ? `${s.temp} ℃（相同）` : '20 / 85 ℃') : `${s.temp} ℃`}</b></div>
              <div style={styles.liveItem}><span>记录点</span><b style={{ color: '#C62828' }}>{marks} 个</b></div>
            </div>

            {s.step !== 2 && (
              <div style={styles.ctrlRow}>
                <span style={styles.ctrlName}>温度</span>
                <input type="range" min="10" max="90" step="5" value={s.temp} onChange={e => setTemp(+e.target.value)} style={styles.slider} />
                <span style={styles.ctrlVal}>{s.temp} ℃</span>
              </div>
            )}
            {s.step === 2 && s.cmpMode === 'size' && (
              <div style={styles.ctrlRow}>
                <span style={styles.ctrlName}>温度</span>
                <input type="range" min="10" max="90" step="5" value={s.temp} onChange={e => setTemp(+e.target.value)} style={styles.slider} />
                <span style={styles.ctrlVal}>{s.temp} ℃</span>
              </div>
            )}
            {!(s.step === 2 && s.cmpMode === 'size') && (
              <div style={styles.ctrlRow}>
                <span style={styles.ctrlName}>颗粒直径</span>
                <input type="range" min="0.2" max="1.2" step="0.1" value={s.size} onChange={e => setSize(+e.target.value)} style={styles.slider} />
                <span style={styles.ctrlVal}>{s.size.toFixed(1)} μm</span>
              </div>
            )}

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
            <button type="button" style={s.running ? styles.primaryOn : styles.primary} onClick={toggleRun}>
              {s.running ? '⏸ 暂停观察' : '▶ 继续观察'}
            </button>
            <div style={styles.footNote}>每 {MARK_INTERVAL} s 自动记一个位置，折线只是取样连线，真实路线更乱</div>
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
  workspacePortrait: { flexDirection: 'column', height: 'auto', minHeight: 0 },
  demoPanePortrait: { flex: '0 0 auto', height: '58vh', minHeight: 300, maxHeight: 560 },
  sidePortrait: { width: '100%', flex: '0 0 auto', maxHeight: 'none', borderLeft: 'none', borderTop: '1px solid #DDE5ED' },
  demoPane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box' },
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
  sideCompactSide: {
    width: '40%',
    flex: '0 0 40%',
    minHeight: 0,
    borderTop: 'none',
  },
  sideDrawer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    maxHeight: '52%',
    flex: '0 0 auto',
    minHeight: 0,
    zIndex: 8,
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
  cmpRow: { display: 'flex', gap: 6, marginBottom: 8 },
  cmpBtn: { flex: '1 1 0', border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 7, padding: '6px 4px', fontSize: 10.5, cursor: 'pointer' },
  cmpOn: { flex: '1 1 0', border: '1px solid #6A1B9A', background: '#F3E5F5', color: '#6A1B9A', borderRadius: 7, padding: '6px 4px', fontSize: 10.5, fontWeight: 700, cursor: 'pointer' },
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
  slider: { flex: '1 1 auto', minWidth: 0, accentColor: '#C62828' },
  ctrlVal: { fontSize: 10.5, color: '#37474F', width: 46, textAlign: 'right' },
  stepRail: { position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)', display: 'flex', flexDirection: 'column', gap: 6, zIndex: 4 },
  stepRailBottom: { left: 8, top: 6, bottom: 'auto', transform: 'none', flexDirection: 'row', flexWrap: 'wrap', maxWidth: '78%', rowGap: 5 },
  stepRailPortrait: { left: 8, top: 'auto', bottom: 8, transform: 'none', flexDirection: 'row', flexWrap: 'wrap', maxWidth: '92%', rowGap: 5 },
  railBtn: { border: '1px solid #CFD8DC', background: 'rgba(255,255,255,0.92)', color: '#546E7A', borderRadius: 999, padding: '5px 10px', fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 1px 4px rgba(38,50,56,0.08)' },
  railOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 700 },
  railFire: { border: '1px solid #FB8C00', background: 'rgba(255,243,224,0.95)', color: '#E65100', fontWeight: 700 },
  railFireOn: { border: '1px solid #C62828', background: 'rgba(253,236,234,0.96)', color: '#C62828' },
  readout: { position: 'absolute', right: 8, top: 8, display: 'flex', flexDirection: 'column', gap: 1, padding: '6px 9px', background: 'rgba(255,255,255,0.93)', border: '1px solid #E3EAF2', borderRadius: 9, boxShadow: '0 1px 6px rgba(38,50,56,0.08)', zIndex: 4 },
  readoutRow: { display: 'flex', alignItems: 'baseline', gap: 6, fontSize: 10, color: '#90A4AE', whiteSpace: 'nowrap' },
  primary: { width: '100%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8, padding: '10px 8px', fontSize: 13, fontWeight: 700, cursor: 'pointer' },
  primaryOn: { width: '100%', border: '1px solid #C62828', background: '#FDECEA', color: '#C62828', borderRadius: 8, padding: '10px 8px', fontSize: 13, fontWeight: 700, cursor: 'pointer' },
  footNote: { marginTop: 6, fontSize: 10, color: '#90A4AE', textAlign: 'center' },
}
