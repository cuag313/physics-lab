import { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import { useCompactUI } from '../utils/compactUI'
import { THERMAL_LESSONS, THERMAL_HANDS_ON } from './thermalLessons'
import NbDiffusionLab from './NbDiffusionLab'
import { chip } from './brownianRig'
import { RIG, drawBeaker } from './thermalRig'

/**
 * DiffusionScene — 扩散现象与分子热运动
 *
 * Tab1 实验演示（手绘墨线，三步，按抖音「扩散现象 物理九年级」的顺序）：
 *   ① 气体扩散：二氧化氮（红棕色、密度大）在下、空气在上，抽去玻璃片后往上跑
 *   ② 液体扩散：冷、热水中各滴一滴红墨水，热水先整杯变红（温度越高扩散越快）
 *   ③ 固体扩散：铅块与金块压合 5 年，切开后互渗约 1 mm
 * Tab2 自己动手：玻璃箱隔板两侧两种气体，抽去隔板看扩散；调温度比较快慢（PhET 扩散/气体性质思路）
 */

const DESIGN_W = 620
const DESIGN_H = 380

const STEPS = [
  { short: '① 气体扩散', name: '二氧化氮与空气' },
  { short: '② 液体扩散', name: '冷热水中的红墨水' },
  { short: '③ 固体扩散', name: '铅块与金块压合 5 年' },
]

const STEP_GUIDE = {
  0: [
    '下方集气瓶装红棕色的二氧化氮，上方集气瓶装空气，中间用玻璃片隔开。',
    '二氧化氮密度比空气大，按“重的在下、轻的在上”摆放，本来应该稳定不动。',
    '抽去玻璃片后，红棕色气体却逐渐向上飘，最后两瓶颜色一样。',
    '这说明分子在永不停息地做无规则运动——密度大也照样往各个方向乱窜。',
  ],
  1: [
    '在两个烧杯里分别装冷水、热水，各滴入一滴红墨水。',
    '红墨水不会停在原处，而是慢慢散开，最后整杯水都变红。',
    '热水中的水分子运动更剧烈，红墨水分子扩散得更快，先整杯变红。',
    '结论：扩散快慢与温度有关，温度越高，扩散越快。',
  ],
  2: [
    '把铅块和金块的接触面打磨光滑，用力压在一起，放置 5 年。',
    '5 年后切开，发现两块已经“粘”在一起，界面附近两者互相渗入约 1 mm。',
    '固体分子也在做无规则运动，只是运动能力最弱，扩散非常慢。',
    '结论：气体扩散最快，液体次之，固体最慢，但一切物质的分子都在不停地运动。',
  ]
}

const STEP_NOTES = {
  0: [
    '扩散是分子自发进入对方的现象，不需要搅拌，也不需要外力。',
    '二氧化氮有毒，真实实验要在通风处进行；这里用动画代替。',
  ],
  1: [
    '两杯水的温度、水量要相同，只有温度不同，才能比较扩散快慢。',
    '红墨水要滴在水面下，别贴杯壁，否则是“水流带着走”而不是扩散。',
  ],
  2: [
    '固体扩散极慢，需要几年甚至更长时间，肉眼几乎看不出。',
    '把两块压紧是为了让接触面足够近，分子才有机会“换位置”。',
  ]
}

const CONCLUSION = '不同物质相互接触时，彼此进入对方的现象叫扩散。扩散是分子永不停息的无规则运动造成的：气体最快、液体次之、固体最慢；温度越高，扩散越快。'

const LESSON = THERMAL_LESSONS.diffusion

/* ---------------- 画图小工具 ---------------- */

const GLASS_EDGE = 'rgba(255,255,255,0.95)'

/* 集气瓶（正放/倒放）：返回内部路径，供裁剪气体用 */
/* 单个集气瓶子路径（不重置当前路径，便于拼接复合区域） */
function jarSub(ctx, x0, dir) {
  const w = 62
  const r = 12
  const top = dir === 1 ? 32 : -148
  const bot = dir === 1 ? 148 : -32
  const mouth = dir === 1 ? 5 : -5
  const shoulder = dir === 1 ? top - 10 : bot + 10
  if (dir === 1) {
    ctx.moveTo(x0 - w, top)
    ctx.lineTo(x0 - w, bot - r)
    ctx.quadraticCurveTo(x0 - w, bot, x0 - w + r, bot)
    ctx.lineTo(x0 + w - r, bot)
    ctx.quadraticCurveTo(x0 + w, bot, x0 + w, bot - r)
    ctx.lineTo(x0 + w, top)
    ctx.quadraticCurveTo(x0 + w - 8, top - 7, x0 + 20, shoulder)
    ctx.lineTo(x0 + 20, mouth)
    ctx.lineTo(x0 - 20, mouth)
    ctx.lineTo(x0 - 20, shoulder)
    ctx.quadraticCurveTo(x0 - w + 8, top - 7, x0 - w, top)
  } else {
    ctx.moveTo(x0 - w, top + r)
    ctx.quadraticCurveTo(x0 - w, top, x0 - w + r, top)
    ctx.lineTo(x0 + w - r, top)
    ctx.quadraticCurveTo(x0 + w, top, x0 + w, top + r)
    ctx.lineTo(x0 + w, bot)
    ctx.quadraticCurveTo(x0 + w - 8, bot + 7, x0 + 20, shoulder)
    ctx.lineTo(x0 + 20, mouth)
    ctx.lineTo(x0 - 20, mouth)
    ctx.lineTo(x0 - 20, shoulder)
    ctx.quadraticCurveTo(x0 - w + 8, bot + 7, x0 - w, bot)
  }
  ctx.closePath()
}

function jarPath(ctx, x0, y0, dir) {
  ctx.beginPath()
  jarSub(ctx, x0, dir)
}

/* 两个瓶子 + 中间颈部（连通区域） */
function bothJars(ctx) {
  ctx.beginPath()
  jarSub(ctx, 0, 1)
  jarSub(ctx, 0, -1)
  ctx.rect(-22, -8, 44, 16)
}

function drawJarGlass(ctx, x0, dir, { tint = null, label = '' } = {}) {
  ctx.save()
  jarPath(ctx, x0, 0, dir)
  const g = ctx.createLinearGradient(x0 - 62, 0, x0 + 62, 0)
  g.addColorStop(0, 'rgba(226,240,248,0.46)')
  g.addColorStop(0.2, 'rgba(255,255,255,0.20)')
  g.addColorStop(0.75, 'rgba(255,255,255,0.12)')
  g.addColorStop(1, 'rgba(206,226,236,0.46)')
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = GLASS_EDGE
  ctx.lineWidth = 1.8
  ctx.stroke()
  ctx.strokeStyle = 'rgba(150,172,184,0.45)'
  ctx.lineWidth = 3
  ctx.stroke()
  // 主高光
  ctx.beginPath()
  ctx.moveTo(x0 - 52, dir === 1 ? 55 : -140)
  ctx.lineTo(x0 - 50, dir === 1 ? 140 : -55)
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'
  ctx.lineWidth = 5
  ctx.stroke()
  if (tint) {
    jarPath(ctx, x0, 0, dir)
    ctx.fillStyle = tint
    ctx.fill()
  }
  ctx.restore()
}

/* 两种气体的浓度云（分别夹在两个瓶内） */
function drawGasCloud(ctx, alphaBottom, alphaTop) {
  const fillJar = (dir, a) => {
    ctx.save()
    ctx.beginPath()
    jarSub(ctx, 0, dir)
    ctx.clip()
    const y0 = dir === 1 ? 140 : -30
    const y1 = dir === 1 ? 30 : -140
    const g = ctx.createLinearGradient(0, y0, 0, y1)
    g.addColorStop(0, `rgba(148,34,10,${(a * 1.06).toFixed(3)})`)
    g.addColorStop(1, `rgba(148,34,10,${(a * 0.78).toFixed(3)})`)
    ctx.fillStyle = g
    ctx.fillRect(-110, -160, 220, 320)
    ctx.restore()
  }
  fillJar(1, alphaBottom)
  fillJar(-1, alphaTop)
  /* 抽片后颈部连通 */
  ctx.save()
  ctx.beginPath()
  ctx.rect(-22, -8, 44, 16)
  const ng = ctx.createLinearGradient(0, 8, 0, -8)
  ng.addColorStop(0, `rgba(148,34,10,${alphaBottom.toFixed(3)})`)
  ng.addColorStop(1, `rgba(148,34,10,${alphaTop.toFixed(3)})`)
  ctx.fillStyle = ng
  ctx.fill()
  ctx.restore()
}

/* 玻璃片 */
function drawPlate(ctx, offset) {
  ctx.save()
  ctx.translate(offset, 0)
  ctx.beginPath()
  ctx.roundRect(-106, -5, 212, 10, 2)
  ctx.fillStyle = 'rgba(238,247,252,0.8)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.98)'
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.strokeStyle = 'rgba(150,174,186,0.3)'
  ctx.lineWidth = 3.2
  ctx.stroke()
  /* 手柄 */
  ctx.beginPath()
  ctx.roundRect(106, -8, 30, 15, 3)
  ctx.fillStyle = 'rgba(200,212,219,0.75)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(150,174,186,0.5)'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.restore()
}

export default function DiffusionScene() {
  const canvasRef = useRef(null)
  const animRef = useRef(null)
  const S = useRef({
    tab: 1,
    step: 0,
    t: 0,
    temp: 20,          // ℃（第二步冷水温度；热水固定 80）
    open: false,       // 玻璃片是否抽掉
    mix: 0,            // 气体混合度 0~1
    year: 0,           // 第三步压合年数 0~5
    pressing: false,
    specks: [],        // 气体小颗粒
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

  function seedSpecks() {
    const arr = []
    // 40 个二氧化氮分子（下瓶）+ 24 个空气分子（上瓶）
    for (let i = 0; i < 40; i++) {
      arr.push({
        x: (Math.random() - 0.5) * 120,
        y: 18 + Math.random() * 112,
        vx: (Math.random() - 0.5) * 26,
        vy: (Math.random() - 0.5) * 26,
        r: 1.3 + Math.random() * 1.2,
        kind: 'no2',
      })
    }
    for (let i = 0; i < 24; i++) {
      arr.push({
        x: (Math.random() - 0.5) * 120,
        y: -130 + Math.random() * 112,
        vx: (Math.random() - 0.5) * 26,
        vy: (Math.random() - 0.5) * 26,
        r: 1.1 + Math.random() * 0.9,
        kind: 'air',
      })
    }
    return arr
  }

  useEffect(() => {
    const s = S.current
    if (!s.specks.length) s.specks = seedSpecks()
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
    R.render = () => render(R)

    let last = performance.now()
    const loop = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      const st = S.current

      if (st.step === 0 && st.open) {
        st.t += dt
        st.mix = 1 - Math.exp(-st.t / 6.5)
      }
      if (st.step === 1) {
        st.t += dt
      }
      if (st.step === 2 && st.pressing) {
        st.year = Math.min(5, st.year + dt * 0.85)
        if (st.year >= 5) st.pressing = false
      }

      /* 气体小颗粒一直乱窜；抽片后允许往另一瓶走 */
      const speed = st.step === 0 ? 26 : 20
      for (const p of st.specks) {
        p.x += p.vx * dt * (0.6 + speed / 26)
        p.y += p.vy * dt * (0.6 + speed / 26)
        p.vx += (Math.random() - 0.5) * 1.6
        p.vy += (Math.random() - 0.5) * 1.6
        p.vx = Math.max(-34, Math.min(34, p.vx))
        p.vy = Math.max(-34, Math.min(34, p.vy))
        if (p.x < -58) { p.x = -58; p.vx = Math.abs(p.vx) }
        if (p.x > 58) { p.x = 58; p.vx = -Math.abs(p.vx) }
        if (p.y < -142) { p.y = -142; p.vy = Math.abs(p.vy) }
        if (p.y > 142) { p.y = 142; p.vy = -Math.abs(p.vy) }
        /* 玻璃片还在：不许穿过中间 */
        if (!st.open && p.y > -6 && p.y < 6) {
          if (p.vy > 0) { p.y = -6; p.vy = -Math.abs(p.vy) } else if (p.vy < 0) { p.y = 6; p.vy = Math.abs(p.vy) }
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
    const s = S.current
    if (s.step === 0) renderGas(ctx, W, H, s)
    else if (s.step === 1) renderLiquid(ctx, W, H, s)
    else renderSolid(ctx, W, H, s)
    ctx.restore()
  }

  /* ---------- ① 气体扩散 ---------- */
  function renderGas(ctx, W, H, s) {
    /* 两个瓶子容积相同：二氧化氮全部在下瓶（100%），
       扩散完成后两瓶各分到一半，所以上下瓶浓度都趋向 50% */
    const cBot = 1 - 0.5 * s.mix
    const cTop = 0.5 * s.mix
    const bot = 0.62 * cBot + 0.02
    const top = 0.62 * cTop + 0.05
    drawGasCloud(ctx, bot, top)
    /* 玻璃片（画在瓶后面，像夹在两瓶中间） */
    drawPlate(ctx, s.open ? 170 : 0)
    drawJarGlass(ctx, 0, 1)
    drawJarGlass(ctx, 0, -1)
    /* 瓶内小颗粒（气体分子示意） */
    ctx.save()
    bothJars(ctx)
    ctx.clip()
    for (const p of s.specks) {
      const c = p.kind === 'no2' ? '92,30,8' : '58,116,168'
      const a = (p.kind === 'no2' ? 0.5 : 0.34) - (s.step === 0 ? 0.12 * s.mix : 0)
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
      ctx.fillStyle = `rgba(${c},${Math.max(0.18, a).toFixed(3)})`
      ctx.fill()
    }
    ctx.restore()

    /* 玻璃片 */
    if (!s.open) {
      chip(ctx, 214, -1, 100, 16, '玻璃片', { fs: 8.4, fill: 'rgba(255,255,255,0.95)' })
    }

    chip(ctx, -178, 86, 146, 17, '二氧化氮（密度大）', {
      fs: 8.2, fill: 'rgba(253,236,234,0.96)', stroke: 'rgba(198,40,40,0.45)', color: '#8D3A12',
    })
    chip(ctx, 0, 158, 190, 17, '瓶内气体分子一直在乱窜', {
      fs: 8.4, fill: 'rgba(248,250,252,0.96)', stroke: 'rgba(207,216,220,0.9)', color: '#546E7A',
    })
    chip(ctx, -178, -86, 132, 17, '空气（密度小）', {
      fs: 8.4, fill: 'rgba(227,242,253,0.96)', stroke: 'rgba(21,101,192,0.4)', color: '#1565C0',
    })

    if (s.open && s.mix > 0.12) {
      chip(ctx, 0, -176, 268, 18, s.mix > 0.93 ? '两瓶浓度都是 50%：扩散完成' : '密度大也照样往上跑 → 扩散', {
        fs: 8.6, fill: 'rgba(255,248,225,0.97)', stroke: 'rgba(255,182,60,0.6)', color: '#B26A00',
      })
    }

    /* 浓度读数：下瓶 100% → 50%，上瓶 0% → 50% */
    const pct = v => `${Math.round(v * 100)}%`
    chip(ctx, -178, 112, 132, 16, `下瓶浓度 ${pct(cBot)}`, { fs: 8, fill: 'rgba(255,255,255,0.94)' })
    chip(ctx, 206, -86, 132, 16, `上瓶浓度 ${pct(cTop)}`, { fs: 8, fill: 'rgba(255,255,255,0.94)' })
  }

  /* ---------- ② 液体扩散 ---------- */
  function renderLiquid(ctx, W, H, s) {
    const coldT = s.temp
    const hotT = 80
    const tau = T => 30 - 0.26 * (T - 15)   // 温度越高，扩散越快
    const pOf = (t, T) => 1 - Math.exp(-t / tau(T))

    const drawCup = (cx, T, tintLabel, color) => {
      const p = pOf(s.t, T)
      ctx.save()
      ctx.translate(cx, 0)
      ctx.scale(1.35, 1.35)
      const liqTop = '#cdeefb'
      const liqBot = '#8bd0e9'
      drawBeaker(ctx, {
        beaker: RIG.beaker,
        glass: 'photo',
        liquid: { top: liqTop, bot: liqBot },
        decorate: g => {
          if (p <= 0.001) return
          // 墨团：中心最浓，随扩散变大变淡
          const rad = 10 + 50 * Math.min(1, p * 1.12)
          const ig = g.createRadialGradient(0, -12, 2, 0, -12, rad)
          ig.addColorStop(0, `rgba(178,20,52,${(0.62 * (1 - p * 0.55)).toFixed(3)})`)
          ig.addColorStop(0.45, `rgba(196,54,86,${(0.34 * (1 - p * 0.5)).toFixed(3)})`)
          ig.addColorStop(1, 'rgba(198,80,104,0)')
          g.fillStyle = ig
          g.beginPath()
          g.arc(0, -12, rad, 0, Math.PI * 2)
          g.fill()
        },
      })
      ctx.restore()

      chip(ctx, cx, 80, 104, 17, tintLabel, {
        fs: 8.6, fill: 'rgba(255,255,255,0.96)', stroke: 'rgba(120,144,156,0.45)', color,
      })
      chip(ctx, cx, 101, 106, 15, `混合度 ${Math.round(p * 100)}%`, {
        fs: 8, fill: 'rgba(248,250,252,0.96)', stroke: 'rgba(207,216,220,0.8)', color: '#455A64',
      })
    }

    drawCup(-186, coldT, `冷水 ${coldT} ℃`, '#1565C0')
    drawCup(186, hotT, '热水 80 ℃', '#C62828')

    chip(ctx, 0, 80, 112, 17, `计时 ${s.t.toFixed(1)} s`, { fs: 8.4, fill: 'rgba(255,255,255,0.95)' })
    chip(ctx, 0, -140, 252, 18, '同一滴红墨水：热水里散得更快 → 温度越高扩散越快', {
      fs: 8.6, fill: 'rgba(255,248,225,0.97)', stroke: 'rgba(255,182,60,0.6)', color: '#B26A00',
    })

    /* 墨滴（刚开始下落） */
    if (s.t < 1.6) {
      const k = s.t / 1.6
      const xs = [-186, 186]
      ctx.save()
      xs.forEach((cx) => {
        ctx.beginPath()
        ctx.ellipse(cx, -95 + k * 78, 4.4, 6.6, 0, 0, Math.PI * 2)
        ctx.fillStyle = 'rgba(190,30,60,0.85)'
        ctx.fill()
      })
      ctx.restore()
    }
  }

  /* ---------- ③ 固体扩散 ---------- */
  function renderSolid(ctx, W, H, s) {
    const prog = s.year / 5
    const band = 6 + 18 * prog           // 互渗层半宽（px）
    const mm = (0.05 + 0.95 * prog)      // 0.05 → 1.0 mm

    /* 桌面 */
    ctx.beginPath()
    ctx.moveTo(-330, 96)
    ctx.lineTo(330, 96)
    ctx.strokeStyle = 'rgba(120,148,162,0.45)'
    ctx.lineWidth = 2
    ctx.stroke()

    /* 铅块 */
    const leadG = ctx.createLinearGradient(-134, 0, -4, 0)
    leadG.addColorStop(0, '#CFD8DD')
    leadG.addColorStop(0.35, '#B4C0C6')
    leadG.addColorStop(1, '#8B9AA3')
    ctx.beginPath()
    ctx.roundRect(-134, -78, 134, 174, 4)
    ctx.fillStyle = leadG
    ctx.fill()
    ctx.strokeStyle = 'rgba(60,72,80,0.5)'
    ctx.lineWidth = 1.6
    ctx.stroke()
    /* 磨光面的高光 */
    ctx.beginPath()
    ctx.moveTo(-118, -64)
    ctx.lineTo(-118, 78)
    ctx.strokeStyle = 'rgba(255,255,255,0.32)'
    ctx.lineWidth = 4
    ctx.stroke()

    /* 金块 */
    const goldG = ctx.createLinearGradient(4, 0, 134, 0)
    goldG.addColorStop(0, '#F7DB7F')
    goldG.addColorStop(0.35, '#DEBB52')
    goldG.addColorStop(1, '#B08C2A')
    ctx.beginPath()
    ctx.roundRect(0, -78, 134, 174, 4)
    ctx.fillStyle = goldG
    ctx.fill()
    ctx.strokeStyle = 'rgba(110,84,20,0.45)'
    ctx.lineWidth = 1.6
    ctx.stroke()

    /* 互渗层：两种原子在界面附近互换位置 */
    ctx.save()
    ctx.beginPath()
    ctx.rect(-134, -77, 268, 172)
    ctx.clip()
    const gw = ctx.createLinearGradient(-band, 0, 0, 0)
    gw.addColorStop(0, 'rgba(214,176,74,0)')
    gw.addColorStop(1, `rgba(214,176,74,${(0.55 * Math.min(1, prog * 1.2)).toFixed(3)})`)
    ctx.fillStyle = gw
    ctx.fillRect(-band, -78, band, 174)
    const lw = ctx.createLinearGradient(0, 0, band, 0)
    lw.addColorStop(0, `rgba(150,166,178,${(0.55 * Math.min(1, prog * 1.2)).toFixed(3)})`)
    lw.addColorStop(1, 'rgba(150,166,178,0)')
    ctx.fillStyle = lw
    ctx.fillRect(0, -78, band, 174)
    /* 互换位置的分子 */
    for (let i = 0; i < 20; i++) {
      const yy = -70 + (i * 7.9) % 160
      const jitter = Math.sin(s.t * 1.6 + i) * band * 0.5
      const xx = (i % 2 === 0 ? -1 : 1) * (1 + Math.abs(jitter))
      const inBand = Math.min(1, prog * 1.4)
      ctx.beginPath()
      ctx.arc(xx, yy, 1.8, 0, Math.PI * 2)
      ctx.fillStyle = i % 2 === 0
        ? `rgba(247,219,127,${(0.8 * inBand).toFixed(2)})`
        : `rgba(140,158,170,${(0.8 * inBand).toFixed(2)})`
      ctx.fill()
    }
    ctx.restore()

    /* 界面虚线 */
    ctx.beginPath()
    ctx.moveTo(0, -78)
    ctx.lineTo(0, 96)
    ctx.setLineDash([4, 5])
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'
    ctx.lineWidth = 1.3
    ctx.stroke()
    ctx.setLineDash([])

    chip(ctx, -66, -112, 118, 17, '铅块', { fs: 8.8, fill: 'rgba(255,255,255,0.95)', color: '#546E7A' })
    chip(ctx, 66, -112, 118, 17, '金块', { fs: 8.8, fill: 'rgba(255,248,225,0.96)', stroke: 'rgba(255,182,60,0.6)', color: '#A67C00' })

    /* 互渗层宽度标注（1 mm） */
    ctx.save()
    const bw = Math.max(10, band)
    ctx.beginPath()
    ctx.moveTo(-bw, -78)
    ctx.lineTo(-bw, -88)
    ctx.moveTo(bw, -78)
    ctx.lineTo(bw, -88)
    ctx.moveTo(-bw, -88)
    ctx.lineTo(bw, -88)
    ctx.strokeStyle = 'rgba(84,110,122,0.75)'
    ctx.lineWidth = 1.4
    ctx.stroke()
    ctx.fillStyle = '#546E7A'
    ctx.font = '700 8.4px "PingFang SC","Microsoft YaHei",system-ui'
    ctx.textAlign = 'center'
    ctx.fillText(`互渗 ≈ ${mm.toFixed(2)} mm`, 0, -93)
    ctx.textAlign = 'left'
    ctx.restore()

    chip(ctx, 0, 114, 268, 18, `互渗层 ${mm.toFixed(2)} mm　·　压合 ${s.year.toFixed(1)} 年`, {
      fs: 8.8, fill: 'rgba(255,255,255,0.96)', stroke: 'rgba(120,144,156,0.4)', color: '#37474F',
    })

    chip(ctx, 0, -152, 300, 18, '固体分子也在无规则运动，只是最慢：压合 5 年才互渗约 1 mm', {
      fs: 8.6, fill: 'rgba(255,248,225,0.97)', stroke: 'rgba(255,182,60,0.6)', color: '#B26A00',
    })
  }

  /* ---------------- 交互 ---------------- */
  function chooseStep(i) {
    const s = S.current
    s.step = i
    s.t = 0
    s.mix = 0
    s.open = false
    s.year = 0
    s.pressing = false
    bump()
  }

  function changeTab(next) {
    S.current.tab = next
    setTab(next)
    if (next === 1) chooseStep(0)
    bump()
  }

  function togglePlate() {
    const s = S.current
    s.open = !s.open
    if (s.open) s.t = 0
    bump()
  }

  function dropInk() {
    const s = S.current
    s.t = 0
    bump()
  }

  function startPress() {
    const s = S.current
    if (s.year >= 5) { s.year = 0; s.t = 0 }
    s.pressing = !s.pressing
    bump()
  }

  function resetAll() {
    const s = S.current
    s.temp = 20
    s.specks = seedSpecks()
    chooseStep(0)
  }

  const s = S.current
  const step = s.step
  const inkP = 1 - Math.exp(-s.t / (30 - 0.26 * (s.temp - 15)))
  const hotP = 1 - Math.exp(-s.t / (30 - 0.26 * (80 - 15)))

  const primaryLabel = step === 0
    ? (s.open ? '🧩 装回玻璃片' : '🧩 抽去玻璃片')
    : step === 1
      ? '💧 各滴一滴红墨水'
      : (s.pressing ? '⏸ 暂停压合' : s.year >= 5 ? '↺ 重新压合' : '⏳ 压合 5 年')

  const primaryFn = step === 0 ? togglePlate : step === 1 ? dropInk : startPress

  const footNote = step === 0
    ? '抽片后红棕色气体往上扩散，约 20 s 左右两瓶颜色趋于一致'
    : step === 1
      ? '两杯水量、墨水相同，只有温度不同；热水先整杯变红'
      : '真实实验要放置 5 年，这里把 5 年压缩成几秒'

  if (tab === 2) {
    return (
      <SceneShell
        title="扩散现象与分子热运动"
        tab={tab}
        onTabChange={changeTab}
        onReset={resetAll}
        tab1Label="📊 实验演示"
        tab2Label="🔧 自己动手"
        handsOn={THERMAL_HANDS_ON.diffusion}
      >
        <NbDiffusionLab />
      </SceneShell>
    )
  }

  return (
    <SceneShell
      title="扩散现象与分子热运动"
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
              <button type="button" style={{ ...styles.railBtn, ...styles.railGo }} onClick={primaryFn}>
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
                <div style={styles.panelTitle}>💨 扩散现象</div>
                <div style={styles.panelSub}>分子热运动 · 气体 &gt; 液体 &gt; 固体</div>
              </div>
              <span style={styles.badge}>九年级</span>
            </div>

            <div style={styles.stepRow}>
              {STEPS.map((item, i) => (
                <button key={item.short} type="button" style={i === step ? styles.stepOn : styles.stepBtn} onClick={() => chooseStep(i)}>
                  {item.short}
                </button>
              ))}
            </div>

            <div style={styles.liveCard}>
              {step === 0 && (
                <>
                  <div style={styles.liveItem}><span>时间</span><b style={{ color: '#37474F' }}>{s.open ? `${Math.floor(s.t)} s` : '—'}</b></div>
                  <div style={styles.liveItem}><span>上瓶</span><b style={{ color: '#8D3A12' }}>{Math.round(0.5 * s.mix * 100)}%</b></div>
                  <div style={styles.liveItem}><span>下瓶</span><b style={{ color: '#8D3A12' }}>{Math.round((1 - 0.5 * s.mix) * 100)}%</b></div>
                </>
              )}
              {step === 1 && (
                <>
                  <div style={styles.liveItem}><span>计时</span><b style={{ color: '#37474F' }}>{s.t.toFixed(0)} s</b></div>
                  <div style={styles.liveItem}><span>冷水 {s.temp}℃</span><b style={{ color: '#1565C0' }}>{Math.round(inkP * 100)}%</b></div>
                  <div style={styles.liveItem}><span>热水 80℃</span><b style={{ color: '#C62828' }}>{Math.round(hotP * 100)}%</b></div>
                </>
              )}
              {step === 2 && (
                <>
                  <div style={styles.liveItem}><span>压合</span><b style={{ color: '#37474F' }}>{s.year.toFixed(1)} 年</b></div>
                  <div style={styles.liveItem}><span>互渗层</span><b style={{ color: '#A67C00' }}>{(0.05 + 0.95 * s.year / 5).toFixed(2)} mm</b></div>
                  <div style={styles.liveItem}><span>状态</span><b style={{ color: '#1565C0' }}>{s.pressing ? '压合中' : s.year >= 5 ? '已切开' : '待压合'}</b></div>
                </>
              )}
            </div>

            {step === 1 && (
              <div style={styles.ctrlRow}>
                <span style={styles.ctrlName}>冷水温度</span>
                <input
                  type="range" min="10" max="40" step="5" value={s.temp}
                  onChange={e => { S.current.temp = +e.target.value; S.current.t = 0; bump() }}
                  style={styles.slider}
                />
                <span style={styles.ctrlVal}>{s.temp} ℃</span>
              </div>
            )}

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
            <Section title="实验结论" color="#E65100"><div>{CONCLUSION}</div></Section>
          </div>

          <div style={styles.sideFooter}>
            <button type="button" style={styles.primary} onClick={primaryFn}>{primaryLabel}</button>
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
  sideCompact: {
    width: 284,
    flex: '0 0 284px',
  },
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
  slider: { flex: '1 1 auto', minWidth: 0, accentColor: '#C62828' },
  ctrlVal: { fontSize: 10.5, color: '#37474F', width: 46, textAlign: 'right' },
  railBtn: { border: '1px solid #CFD8DC', background: 'rgba(255,255,255,0.92)', color: '#546E7A', borderRadius: 999, padding: '5px 10px', fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 1px 4px rgba(38,50,56,0.08)' },
  railOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 700 },
  railGo: { border: '1px solid #FB8C00', background: 'rgba(255,243,224,0.95)', color: '#E65100', fontWeight: 700 },
  primary: { width: '100%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8, padding: '10px 8px', fontSize: 13, fontWeight: 700, cursor: 'pointer' },
  footNote: { marginTop: 6, fontSize: 10, color: '#90A4AE', textAlign: 'center' },
}
