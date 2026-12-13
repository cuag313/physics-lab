import { useState, useRef, useEffect } from 'react'
import SceneShell from '../ui/SceneShell'
import { useCompactUI } from '../utils/compactUI'
import { THERMAL_LESSONS, THERMAL_HANDS_ON } from './thermalLessons'

/**
 * BoilingWaterScene — 探究水的沸腾
 *
 * 加热至沸腾，沸腾过程中温度保持不变（沸点）
 * 沸点与气压有关：气压越低沸点越低
 *
 * ① 沸腾现象 — 加热至沸腾，观察气泡由小变大、上升至水面破裂
 * ② 沸点不变 — 沸腾过程持续吸热，温度保持在沸点不变
 * ③ 沸点与气压 — 拖动气压滑条，观察沸点变化
 *
 * 演示装置的画法与「探究固体熔化特点」同一套手绘墨线 + 统一轻微俯视偏右透视。
 */
const LESSON = THERMAL_LESSONS.boilingWater
const DESIGN_H = 360
const STEPS = [
  { short: '① 沸腾现象' },
  { short: '② 沸点不变' },
  { short: '③ 沸点与气压' },
]

const STEP_GUIDE = {
  0: ['点“开始加热”，用酒精灯外焰加热烧杯。', '水温上升，杯壁和杯底出现小气泡。', '快沸腾时气泡变多，上升途中逐渐变大。', '沸腾时大量气泡上升到水面破裂。'],
  1: ['继续加热，每 5 s 自动记录一次温度。', '温度升到沸点后不再上升。', '观察曲线：出现一段水平的“沸腾平台”。', '结论：沸腾时持续吸热，温度不变。'],
  2: ['拖动“气压”滑条改变液面上方气压。', '气压降低 → 沸点降低，90 ℃ 左右就沸腾。', '气压升高 → 沸点升高。', '高压锅就是靠增大气压提高沸点。'],
}

const STEP_NOTES = {
  0: ['温度计玻璃泡全部浸入水中，不碰杯壁和杯底。', '用酒精灯外焰加热，石棉网使受热均匀。', '沸腾是液体内部和表面同时发生的剧烈汽化。'],
  1: ['沸腾的两个条件：达到沸点 + 继续吸热。', '沸腾过程中温度不变，但仍要继续加热。', '读数时视线与温度计液柱上表面相平。'],
  2: ['标准大气压下水的沸点是 100 ℃。', '液面上方气压越低，沸点越低（高山上饭不易煮熟）。', '增大气压可提高沸点（高压锅）。'],
}

const CONCLUSION = '水沸腾时持续吸热，但温度保持在沸点不变；液面上方气压越低，水的沸点越低。'

/* Tab2 器材台：点卡片把器材装到装置上（顺序自由，但没装烧杯不能倒水、没放酒精灯不能点火） */
const PALETTE = [
  { key: 'stand', name: '铁架台', icon: '🗜️' },
  { key: 'gauze', name: '石棉网', icon: '▦' },
  { key: 'beaker', name: '烧杯', icon: '🥛' },
  { key: 'water', name: '水', icon: '💧' },
  { key: 'thermometer', name: '温度计', icon: '🌡️' },
  { key: 'cardboard', name: '硬纸板', icon: '🟫' },
  { key: 'burner', name: '酒精灯', icon: '🕯️' },
  { key: 'matches', name: '火柴', icon: '🔥' },
]

export default function BoilingWaterScene() {
  const canvasRef = useRef(null)
  const animRef = useRef(null)

  const S = useRef({
    tab: 1,
    step: 0,
    heating: false,
    pressure: 1.0, // atm
    t: 0,
    temp: 25,
    data: [],
    records: [],
    nextRecord: 0,
    lastSample: 0,
    // Tab2 组装台
    placed: {},
    lit: false,
    buildMsg: '',
  })

  const [tab, setTab] = useState(1)
  const compact = useCompactUI()
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && window.innerWidth < 860)
  const [rotated, setRotated] = useState(() => typeof document !== 'undefined'
    && document.documentElement.classList.contains('force-landscape'))
  const [, forceUpdate] = useState(0)
  const [, setUiTick] = useState(0)
  const lastUi = useRef(0)

  useEffect(() => {
    const onResize = () => {
      setNarrow(window.innerWidth < 860)
      setRotated(document.documentElement.classList.contains('force-landscape'))
    }
    window.addEventListener('resize', onResize)
    window.addEventListener('orientationchange', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      window.removeEventListener('orientationchange', onResize)
    }
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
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
        /* 设计稿高 360：手机横屏画布矮，整体等比缩小，逻辑画布宽度随之变大 */
        const k = Math.min(1, height / DESIGN_H) || 1
        this.k = k
        this.ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0)
        this.W = width / k
        this.H = height / k
      },
    }
    R.resize()
    canvasRef.current._R = R

    let last = performance.now()
    const loop = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      const s = S.current

      if (s.heating) {
        const boilT = 100 * s.pressure
        s.t += dt
        if (s.temp < boilT - 0.05) {
          /* 越接近沸点升得越慢（水吸热同时向外散热），约 30 s 烧开 */
          const rate = 2.7 * Math.max(0.4, 1 - Math.max(0, s.temp - 25) / 190)
          s.temp = Math.min(boilT, s.temp + rate * dt)
        } else {
          /* 沸腾后温度保持在沸点，只有极小的波动 */
          s.temp = boilT + 0.12 * Math.sin(s.t * 2.4) + 0.06 * Math.sin(s.t * 5.7)
        }
        if (s.t - s.lastSample >= 0.1) {
          s.lastSample = s.t
          s.data.push({ t: s.t, temp: s.temp })
          if (s.data.length > 7200) s.data.shift()
        }
        if (s.t >= s.nextRecord) {
          pushRecord()
          s.nextRecord = Math.ceil((s.t + 0.001) / 5) * 5
        }
      }

      R.render()
      if (now - lastUi.current > 220) {
        lastUi.current = now
        setUiTick(v => v + 1)
      }
      animRef.current = requestAnimationFrame(loop)
    }

    R.render = () => render(R)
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

  function boilInfo(s) {
    const boilT = Math.round(100 * s.pressure * 10) / 10
    const isBoiling = s.heating && s.temp >= boilT - 0.15
    const phase = s.temp >= boilT - 0.15
      ? '沸腾中'
      : s.temp >= 80 ? '接近沸腾'
        : s.temp >= 55 ? '有气泡产生'
          : s.temp >= 35 ? '加热中' : '冷水'
    return { boilT, isBoiling, phase }
  }

  function pushRecord() {
    const s = S.current
    const info = boilInfo(s)
    s.records.push({ id: s.records.length + 1, t: s.t, temp: s.temp, phase: info.phase })
  }

  function resetRun() {
    const s = S.current
    s.t = 0
    s.temp = 25
    s.data = []
    s.records = []
    s.nextRecord = 0
    s.lastSample = 0
    s.heating = false
    forceUpdate(v => v + 1)
  }

  function chooseStep(index) {
    const s = S.current
    s.step = index
    if (index === 2 && Math.abs(s.pressure - 1) < 0.001) s.pressure = 0.85
    if (index !== 2) s.pressure = 1
    resetRun()
  }

  function setPressure(p) {
    const s = S.current
    s.pressure = p
    resetRun()
  }

  function toggleHeat() {
    const s = S.current
    if (s.tab === 2) {
      if (!s.heating) {
        const miss = missingCore()
        if (miss.length) {
          s.buildMsg = `还差：${miss.join('、')}。装齐后才能加热。`
          forceUpdate(v => v + 1)
          return
        }
        if (!s.lit) {
          s.buildMsg = '酒精灯还没点燃，先点“火柴”点火。'
          forceUpdate(v => v + 1)
          return
        }
        s.buildMsg = ''
      }
    }
    s.heating = !s.heating
    if (s.heating && s.records.length === 0) pushRecord()
    if (s.nextRecord <= s.t) s.nextRecord = Math.ceil((s.t + 0.001) / 5) * 5
    forceUpdate(v => v + 1)
  }

  const CORE_ITEMS = [
    { key: 'stand', name: '铁架台' },
    { key: 'gauze', name: '石棉网' },
    { key: 'beaker', name: '烧杯' },
    { key: 'water', name: '水' },
    { key: 'cardboard', name: '硬纸板' },
    { key: 'thermometer', name: '温度计' },
    { key: 'burner', name: '酒精灯' },
  ]

  function missingCore() {
    const p = S.current.placed || {}
    return CORE_ITEMS.filter(it => !p[it.key]).map(it => it.name)
  }

  function placeItem(key) {
    const s = S.current
    s.heating = false
    if (key === 'matches') {
      if (!s.placed.burner) {
        s.buildMsg = '先把酒精灯放到底座上，再用火柴点燃。'
      } else if (s.lit) {
        s.buildMsg = '酒精灯已经点燃了（再点酒精灯卡片可以盖灭）。'
      } else {
        s.lit = true
        s.placed.matches = true
        s.buildMsg = ''
      }
      forceUpdate(v => v + 1)
      return
    }
    if (key === 'burner' && s.placed.burner && s.lit) {
      s.lit = false
      s.placed.matches = false
      s.buildMsg = '酒精灯已用灯帽盖灭。'
      forceUpdate(v => v + 1)
      return
    }
    if (key === 'water' && !s.placed.beaker) {
      s.buildMsg = '先把烧杯放到石棉网上，再往里倒水。'
      forceUpdate(v => v + 1)
      return
    }
    s.placed[key] = true
    s.buildMsg = ''
    forceUpdate(v => v + 1)
  }

  function changeTab(next) {
    const s = S.current
    s.tab = next
    s.heating = false
    if (next === 1) {
      s.step = 0
      s.pressure = 1
      resetRun()
    } else {
      s.step = 0
      s.pressure = 1
      s.placed = {}
      s.lit = false
      s.buildMsg = ''
      resetRun()
    }
    setTab(next)
    forceUpdate(v => v + 1)
  }

  function resetAll() {
    const s = S.current
    if (s.tab === 2) {
      s.placed = {}
      s.lit = false
      s.buildMsg = ''
      resetRun()
      return
    }
    s.step = 0
    s.pressure = 1
    resetRun()
  }

  function render(R) {
    if (!canvasRef.current) return
    const ctx = R.ctx
    const W = R.W
    const H = R.H
    if (!W || !H) return
    ctx.clearRect(0, 0, W, H)
    ctx.fillStyle = '#F7FAFD'
    ctx.fillRect(0, 0, W, H)
    if (S.current.tab === 1) drawDemo(ctx, W, H)
    else drawAssemble(ctx, W, H)
  }

  function drawDemo(ctx, W, H) {
    const s = S.current
    const info = boilInfo(s)
    const wide = W >= 620 && H >= 300

    if (wide) {
      const sc = Math.max(0.72, Math.min(1.9, (H - 26) / 320, (W * 0.36) / 235))
      const cx = Math.max(160 * sc + 16, W * 0.245)
      const cy = H * 0.5
      drawApparatus(ctx, cx, cy, s, info, sc)
      drawReadouts(ctx, cx, cy, s, info, false, sc)
      const gx = Math.max(W * 0.42, cx + 120 * sc)
      drawCurve(ctx, gx, 22, W - gx - 24, H - 44, s, info)
    } else {
      const avail = Math.max(150, H * 0.6)
      const sc = Math.max(0.48, Math.min(1.1, (avail - 14) / 320))
      const cx = W * 0.5
      const cy = 8 + 156 * sc
      drawApparatus(ctx, cx, cy, s, info, sc)
      drawReadouts(ctx, cx, cy, s, info, true, sc)
      const gy = H * 0.62
      drawCurve(ctx, 14, gy, W - 28, H - gy - 12, s, info)
    }
  }

  /* ── 演示装置 ───────────────────────────────────────────────
     铁架台（底座 + 立杆 + 上夹温度计 / 中托石棉网）+ 石棉网 + 烧杯水
     + 带孔硬纸板 + 刻度温度计（玻璃泡浸在水的中部）+ 酒精灯 + 火焰。
     全部画在局部坐标里（原点在烧杯中部），整体乘 sc。 */
  const INK = '#2f2a26'
  const DEP = { x: 10, y: 6.5 }
  const GAUZE = { w: 70, front: 40, back: 16, dx: 32, th: 6 }
  const BK = { halfW: 56, rimY: -58, ryRim: 13, bottomY: 30, ryBot: 7.5, waterY: -22, ryWater: 11.5, holeX: 10 }

  function inkStroke(ctx, w = 2.2) {
    ctx.strokeStyle = INK
    ctx.lineWidth = w
  }

  /* 水平横杆：上表面平行四边形 + 前立面 + 右端面，三面同深才有立体感 */
  function drawBar(ctx, x0, x1, y, h, top = '#dfe4e8', front = '#b3bbc1') {
    ctx.beginPath()
    ctx.moveTo(x0, y)
    ctx.lineTo(x1, y)
    ctx.lineTo(x1 + DEP.x, y - DEP.y)
    ctx.lineTo(x0 + DEP.x, y - DEP.y)
    ctx.closePath()
    ctx.fillStyle = top
    ctx.fill()
    inkStroke(ctx, 1.9)
    ctx.stroke()

    ctx.beginPath()
    ctx.rect(x0, y, x1 - x0, h)
    ctx.fillStyle = front
    ctx.fill()
    inkStroke(ctx, 2.2)
    ctx.stroke()

    ctx.beginPath()
    ctx.moveTo(x1, y)
    ctx.lineTo(x1 + DEP.x, y - DEP.y)
    ctx.lineTo(x1 + DEP.x, y - DEP.y + h)
    ctx.lineTo(x1, y + h)
    ctx.closePath()
    ctx.fillStyle = '#8d949b'
    ctx.fill()
    inkStroke(ctx, 1.6)
    ctx.stroke()
  }

  /* 十字形夹头：一整条闭合轮廓，横杆插进来就像从夹头里长出来，不留断口 */
  function plusPath(ctx, cx, cy, a, b, r) {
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
  }

  function drawClampBlock(ctx, cx, cy) {
    plusPath(ctx, cx, cy, 6.5, 11, 4.5)
    const g = ctx.createLinearGradient(cx - 11, 0, cx + 11, 0)
    g.addColorStop(0, '#c2c8ce')
    g.addColorStop(0.45, '#e9eef2')
    g.addColorStop(1, '#a6aeb5')
    ctx.fillStyle = g
    ctx.fill()
    inkStroke(ctx, 2.4)
    ctx.stroke()
    ctx.beginPath()
    ctx.roundRect(cx - 4.5, cy - 4.5, 9, 9, 2.5)
    ctx.fillStyle = '#7f868d'
    ctx.fill()
    inkStroke(ctx, 1.4)
    ctx.stroke()
  }

  function drawIronStand(ctx) {
    const bx0 = -152
    const bx1 = 56
    const by = 124
    const bh = 15

    // 底座：上表面 + 前立面 + 右侧面
    ctx.beginPath()
    ctx.moveTo(bx0, by)
    ctx.lineTo(bx1, by)
    ctx.lineTo(bx1 + DEP.x, by - DEP.y)
    ctx.lineTo(bx0 + DEP.x, by - DEP.y)
    ctx.closePath()
    ctx.fillStyle = '#a39a8d'
    ctx.fill()
    inkStroke(ctx, 2.2)
    ctx.stroke()

    ctx.beginPath()
    ctx.rect(bx0, by, bx1 - bx0, bh)
    ctx.fillStyle = '#5f574f'
    ctx.fill()
    inkStroke(ctx, 2.4)
    ctx.stroke()

    ctx.beginPath()
    ctx.moveTo(bx1, by)
    ctx.lineTo(bx1 + DEP.x, by - DEP.y)
    ctx.lineTo(bx1 + DEP.x, by - DEP.y + bh)
    ctx.lineTo(bx1, by + bh)
    ctx.closePath()
    ctx.fillStyle = '#4a433c'
    ctx.fill()
    inkStroke(ctx, 2)
    ctx.stroke()

    // 立杆（圆柱：左暗、中亮、右灰）
    const rod = ctx.createLinearGradient(-140, 0, -124, 0)
    rod.addColorStop(0, '#9ba2a9')
    rod.addColorStop(0.35, '#f3f6f8')
    rod.addColorStop(1, '#868d94')
    ctx.beginPath()
    ctx.roundRect(-140, -158, 16, 279, 3)
    ctx.fillStyle = rod
    ctx.fill()
    inkStroke(ctx, 2.2)
    ctx.stroke()

    // ① 顶部十字夹：横杆夹温度计（横杆先画，夹块后画盖住接缝）
    drawBar(ctx, -132, 4, -156, 7)
    drawClampBlock(ctx, -132, -152.5)
    // 夹爪（夹住温度计玻璃管）
    ctx.beginPath()
    ctx.ellipse(BK.holeX, -152, 12, 5.5, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(214,220,226,0.5)'
    ctx.fill()
    inkStroke(ctx, 3.2)
    ctx.stroke()

    // ② 中部十字夹：横杆托住石棉网
    drawBar(ctx, -132, -60, 36, 7)
    drawClampBlock(ctx, -132, 39.5)
  }

  function drawBurner(ctx) {
    const bodyPath = () => {
      ctx.beginPath()
      ctx.moveTo(-36, 124)
      ctx.lineTo(-36, 108)
      ctx.quadraticCurveTo(-36, 96, -18, 92)
      ctx.lineTo(-12, 90)
      ctx.lineTo(-12, 87)
      ctx.lineTo(12, 87)
      ctx.lineTo(12, 90)
      ctx.lineTo(18, 92)
      ctx.quadraticCurveTo(36, 96, 36, 108)
      ctx.lineTo(36, 124)
      ctx.quadraticCurveTo(0, 132, -36, 124)
      ctx.closePath()
    }

    const body = ctx.createLinearGradient(-36, 0, 36, 0)
    body.addColorStop(0, 'rgba(196,214,222,0.95)')
    body.addColorStop(0.38, 'rgba(255,255,255,0.95)')
    body.addColorStop(1, 'rgba(176,196,206,0.95)')
    bodyPath()
    ctx.fillStyle = body
    ctx.fill()

    // 酒精液面
    ctx.save()
    bodyPath()
    ctx.clip()
    ctx.fillStyle = 'rgba(124,212,202,0.55)'
    ctx.fillRect(-40, 106, 80, 28)
    ctx.restore()
    ctx.beginPath()
    ctx.ellipse(0, 106, 30, 6.5, 0, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(46,110,104,0.65)'
    ctx.lineWidth = 1.4
    ctx.stroke()

    bodyPath()
    inkStroke(ctx, 2.4)
    ctx.stroke()

    // 灯口：金属圈 + 灯芯管 + 灯芯
    ctx.beginPath()
    ctx.ellipse(0, 87, 13, 4.6, 0, 0, Math.PI * 2)
    ctx.fillStyle = '#c9bda0'
    ctx.fill()
    inkStroke(ctx, 1.8)
    ctx.stroke()
    ctx.beginPath()
    ctx.roundRect(-13, 85, 26, 3.6, 1.6)
    ctx.fillStyle = '#b0a284'
    ctx.fill()
    inkStroke(ctx, 1.4)
    ctx.stroke()
    ctx.beginPath()
    ctx.roundRect(-5, 79, 10, 7, 2)
    ctx.fillStyle = '#cfc8b6'
    ctx.fill()
    inkStroke(ctx, 1.5)
    ctx.stroke()
    ctx.beginPath()
    ctx.roundRect(-3.4, 73, 6.8, 7, 2)
    ctx.fillStyle = '#eae0c6'
    ctx.fill()
    inkStroke(ctx, 1.3)
    ctx.stroke()

    // 取下的灯帽：立在底座右边
    ctx.beginPath()
    ctx.moveTo(45, 122)
    ctx.lineTo(45, 112)
    ctx.quadraticCurveTo(54, 118, 63, 112)
    ctx.lineTo(63, 122)
    ctx.quadraticCurveTo(54, 128, 45, 122)
    ctx.closePath()
    ctx.fillStyle = 'rgba(214,222,228,0.95)'
    ctx.fill()
    inkStroke(ctx, 1.8)
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(54, 112, 9, 3.6, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(236,241,244,0.95)'
    ctx.fill()
    inkStroke(ctx, 1.6)
    ctx.stroke()
  }

  function drawFlame(ctx, s) {
    if (!s.heating) return
    const flick = 1 + 0.05 * Math.sin(s.t * 11)
    ctx.save()
    ctx.translate(0, 74)
    ctx.scale(1, flick)
    const g = ctx.createLinearGradient(0, -33, 0, 4)
    g.addColorStop(0, '#ffd76a')
    g.addColorStop(0.55, '#ff9f3c')
    g.addColorStop(1, 'rgba(255,140,50,0.75)')
    ctx.beginPath()
    ctx.moveTo(-12, 1)
    ctx.quadraticCurveTo(-12, -20, 0, -33)
    ctx.quadraticCurveTo(12, -20, 12, 1)
    ctx.quadraticCurveTo(0, 7, -12, 1)
    ctx.fillStyle = g
    ctx.fill()
    inkStroke(ctx, 1.5)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(-5.4, 1)
    ctx.quadraticCurveTo(-5.4, -12, 0, -19)
    ctx.quadraticCurveTo(5.4, -12, 5.4, 1)
    ctx.quadraticCurveTo(0, 4, -5.4, 1)
    ctx.fillStyle = 'rgba(255,252,232,0.95)'
    ctx.fill()
    ctx.restore()
  }

  /* 石棉网：与铁架台同一套透视的斜置网板，分两遍画（上表面 / 前沿厚度） */
  function drawGauze(ctx, phase = 'back') {
    const { w, front, back, dx, th } = GAUZE
    const depth = front - back

    if (phase === 'back') {
      ctx.beginPath()
      ctx.moveTo(-w, front)
      ctx.lineTo(w, front)
      ctx.lineTo(w + dx, back)
      ctx.lineTo(-w + dx, back)
      ctx.closePath()
      ctx.fillStyle = '#d3d8dd'
      ctx.fill()

      ctx.save()
      ctx.clip()
      ctx.strokeStyle = 'rgba(56,50,44,0.36)'
      ctx.lineWidth = 0.8
      for (let x = -w; x <= w; x += 7) {
        ctx.beginPath()
        ctx.moveTo(x, front + 1)
        ctx.lineTo(x + dx, back - 1)
        ctx.stroke()
      }
      for (let t = 0; t <= 1.0001; t += 0.2) {
        const yy = front - depth * t
        ctx.beginPath()
        ctx.moveTo(-w + dx * t, yy)
        ctx.lineTo(w + dx * t, yy)
        ctx.stroke()
      }
      ctx.restore()

      inkStroke(ctx, 2.2)
      ctx.stroke()
      return
    }

    ctx.beginPath()
    ctx.rect(-w, front, w * 2, th)
    ctx.fillStyle = '#b4bbc1'
    ctx.fill()
    inkStroke(ctx, 1.9)
    ctx.stroke()

    ctx.beginPath()
    ctx.moveTo(w, front)
    ctx.lineTo(w + dx, back)
    ctx.lineTo(w + dx, back + th)
    ctx.lineTo(w, front + th)
    ctx.closePath()
    ctx.fillStyle = '#9aa1a7'
    ctx.fill()
    inkStroke(ctx, 1.5)
    ctx.stroke()
  }

  function drawBeaker(ctx, s, info, hasWater = true) {
    const { halfW, rimY, ryRim, bottomY, ryBot, waterY, ryWater } = BK

    if (hasWater) {
      // 水（柱体）
      ctx.beginPath()
    ctx.moveTo(-halfW, waterY)
    ctx.lineTo(-halfW, bottomY)
    ctx.quadraticCurveTo(0, bottomY + ryBot * 2, halfW, bottomY)
    ctx.lineTo(halfW, waterY)
    ctx.ellipse(0, waterY, halfW, ryWater, 0, 0, Math.PI, true)
    ctx.closePath()
    const water = ctx.createLinearGradient(0, waterY, 0, bottomY + ryBot * 2)
    water.addColorStop(0, '#cdeefb')
    water.addColorStop(1, '#8bd0e9')
    ctx.fillStyle = water
    ctx.fill()

    // 气泡（裁在水里画）
    ctx.save()
    ctx.clip()
    const tNow = s.t
    const bubble = (bx, by, r, a) => {
      ctx.beginPath()
      ctx.arc(bx, by, r, 0, Math.PI * 2)
      ctx.fillStyle = `rgba(247,253,255,${a * 0.55})`
      ctx.fill()
      ctx.strokeStyle = `rgba(58,110,140,${a})`
      ctx.lineWidth = 0.95
      ctx.stroke()
      // 高光：左上一个小弧，才像气泡而不是圆点
      ctx.beginPath()
      ctx.arc(bx - r * 0.28, by - r * 0.3, r * 0.42, Math.PI * 0.95, Math.PI * 1.6)
      ctx.strokeStyle = 'rgba(255,255,255,0.95)'
      ctx.lineWidth = 0.9
      ctx.stroke()
    }
    if (info.isBoiling) {
      for (let i = 0; i < 16; i++) {
        const ph = ((tNow * 0.62 + i * 0.237) % 1)
        const bx = -halfW + 9 + ((i * 43) % (halfW * 2 - 18)) + Math.sin(ph * 5 + i * 1.7) * 2.5
        const by = bottomY - 2 - ph * (bottomY - waterY - 2)
        const r = (0.9 + (i % 3) * 0.35) + ph * (4.4 + (i % 2) * 1.2)
        bubble(bx, by, r, 0.42 + 0.3 * ph)
      }
      // 杯底还在生成的小气泡
      for (let i = 0; i < 7; i++) {
        const bx = -halfW + 8 + ((i * 29) % (halfW * 2 - 16))
        bubble(bx, bottomY - 3 - (i % 3) * 1.6, 0.9 + (i % 2) * 0.5, 0.5)
      }
    } else if (s.temp > 52) {
      /* 沸腾前：气泡只贴在杯底和杯壁上，上升途中变小、到不了水面 */
      const kk = Math.min(1, (s.temp - 52) / 48)
      const n = 3 + Math.round(kk * 4)
      for (let i = 0; i < n; i++) {
        const ph = ((tNow * 0.35 + i * 0.41) % 1)
        const side = i % 2 === 0 ? -1 : 1
        const bx = side * (halfW - 7 - ((i * 13) % 12)) + Math.sin(ph * 6 + i) * 1.2
        const by = bottomY - 3 - ph * (bottomY - waterY) * (0.25 + 0.4 * kk)
        const r = (1.9 + 1.1 * kk) * (1 - ph * 0.75)
        bubble(bx, by, Math.max(0.6, r), 0.5)
      }
      // 杯壁上的细小气泡（沸腾前贴壁）
      for (let i = 0; i < 4; i++) {
        const side = i % 2 === 0 ? -1 : 1
        const bx = side * (halfW - 3.5)
        const by = bottomY - 8 - Math.floor(i / 2) * 9 - (i % 2) * 2
        bubble(bx, by, 1.1, 0.55)
      }
    }
    ctx.restore()

    // 水面椭圆
    ctx.beginPath()
    ctx.ellipse(0, waterY, halfW - 1, ryWater, 0, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(47,42,38,0.5)'
    ctx.lineWidth = 1.5
    ctx.stroke()

    // 沸腾时水面上破裂的气泡
    if (info.isBoiling) {
      for (let i = 0; i < 5; i++) {
        const ph = ((tNow * 0.9 + i * 0.21) % 1)
        const bx = -halfW + 12 + ((i * 47) % (halfW * 2 - 24))
        const by = waterY - 1 - ph * 5
        ctx.beginPath()
        ctx.arc(bx, by, 1.3 + ph * 1.7, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(255,255,255,${0.85 * (1 - ph)})`
        ctx.fill()
      }
    }
    }

    // 杯体玻璃
    ctx.beginPath()
    ctx.moveTo(-halfW, rimY)
    ctx.lineTo(-halfW, bottomY)
    ctx.quadraticCurveTo(0, bottomY + ryBot * 2, halfW, bottomY)
    ctx.lineTo(halfW, rimY)
    ctx.ellipse(0, rimY, halfW, ryRim, 0, 0, Math.PI, true)
    ctx.closePath()
    ctx.fillStyle = 'rgba(255,255,255,0.16)'
    ctx.fill()
    inkStroke(ctx, 2.4)
    ctx.stroke()

    // 杯口椭圆
    ctx.beginPath()
    ctx.ellipse(0, rimY, halfW, ryRim, 0, 0, Math.PI * 2)
    inkStroke(ctx, 2.4)
    ctx.stroke()

    // 杯壁刻度（100 / 200 / 300 mL 的三条短刻线）
    ctx.strokeStyle = 'rgba(47,42,38,0.55)'
    ctx.lineWidth = 1
    ;[12, 22, 32].forEach((yy, i) => {
      ctx.beginPath()
      ctx.moveTo(-halfW + 2, yy)
      ctx.lineTo(-halfW + 2 + (i === 1 ? 12 : 9), yy)
      ctx.stroke()
    })

    // 高光
    ctx.beginPath()
    ctx.moveTo(-halfW + 7, rimY + 8)
    ctx.quadraticCurveTo(-halfW + 4, 0, -halfW + 8, bottomY - 14)
    ctx.lineWidth = 4.5
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'
    ctx.stroke()
  }

  /* 杯口的带孔硬纸板：孔偏右一点，温度计从孔里插进水里 */
  function drawCardboard(ctx) {
    const rx = 60
    const ry = 13.5
    const cy = -61
    const th = 6.5

    ctx.beginPath()
    ctx.ellipse(0, cy, rx, ry, 0, 0, Math.PI)
    ctx.lineTo(-rx, cy + th)
    ctx.ellipse(0, cy + th, rx, ry, 0, Math.PI, 0, true)
    ctx.closePath()
    ctx.fillStyle = '#c8b187'
    ctx.fill()
    inkStroke(ctx, 1.8)
    ctx.stroke()

    const board = ctx.createLinearGradient(0, cy - ry, 0, cy + ry)
    board.addColorStop(0, '#efe2c2')
    board.addColorStop(1, '#dfcaa0')
    ctx.beginPath()
    ctx.ellipse(0, cy, rx, ry, 0, 0, Math.PI * 2)
    ctx.fillStyle = board
    ctx.fill()
    inkStroke(ctx, 2.1)
    ctx.stroke()

    // 孔
    ctx.beginPath()
    ctx.ellipse(BK.holeX, cy, 8, 3.4, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(96,124,140,0.35)'
    ctx.fill()
    inkStroke(ctx, 1.4)
    ctx.stroke()
  }

  function drawThermometer(ctx, x, temp) {
    const yTop = -152
    const yBot = 2
    const y0 = yBot - 6
    const span = y0 - (yTop + 14)

    ctx.beginPath()
    ctx.roundRect(x - 4, yTop, 8, yBot - yTop, 3.6)
    ctx.fillStyle = 'rgba(255,255,255,0.96)'
    ctx.fill()
    inkStroke(ctx, 1.8)
    ctx.stroke()

    ctx.beginPath()
    ctx.ellipse(x, yTop, 4, 1.6, 0, 0, Math.PI * 2)
    ctx.fillStyle = '#f2f5f7'
    ctx.fill()
    inkStroke(ctx, 1.4)
    ctx.stroke()

    // 玻璃泡
    ctx.beginPath()
    ctx.arc(x, 9, 6, 0, Math.PI * 2)
    ctx.fillStyle = '#e23b34'
    ctx.fill()
    inkStroke(ctx, 1.6)
    ctx.stroke()

    // 刻度
    ctx.strokeStyle = 'rgba(60,54,48,0.8)'
    ctx.lineWidth = 0.8
    for (let v = 0; v <= 100; v += 10) {
      const y = y0 - (v / 100) * span
      const long = v % 20 === 0
      ctx.beginPath()
      ctx.moveTo(x - 4, y)
      ctx.lineTo(x - 4 - (long ? 7 : 3.6), y)
      ctx.stroke()
    }

    // 红色液柱（从玻璃泡往上长）
    const value = Math.max(0, Math.min(100, temp))
    const h = Math.max(2, (value / 100) * span)
    ctx.fillStyle = '#e23b34'
    ctx.beginPath()
    ctx.roundRect(x - 1.8, y0 - h, 3.6, h + 8, 1.8)
    ctx.fill()
  }

  /* 孔里冒出的白汽 */
  function drawSteam(ctx, s, info) {
    const level = info.isBoiling ? 1 : Math.max(0, (s.temp - 72) / 28)
    if (level <= 0.04) return
    ctx.strokeStyle = `rgba(150,176,192,${0.45 * level})`
    ctx.lineWidth = 1.4
    for (let i = -1; i <= 1; i++) {
      const base = s.t * 1.7 + i * 1.1
      ctx.beginPath()
      ctx.moveTo(BK.holeX + i * 4, -70)
      ctx.quadraticCurveTo(BK.holeX + 8 + Math.sin(base) * 4, -82, BK.holeX + 3 + Math.sin(base * 1.3) * 5, -94)
      ctx.stroke()
    }
  }

  function drawApparatus(ctx, cx, cy, s, info, sc) {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(sc, sc)

    drawIronStand(ctx)
    drawBurner(ctx)
    drawGauze(ctx, 'back')
    drawBeaker(ctx, s, info, true)
    drawCardboard(ctx)
    drawGauze(ctx, 'front')
    drawFlame(ctx, s)
    drawThermometer(ctx, BK.holeX, s.temp)
    drawSteam(ctx, s, info)

    ctx.restore()
  }

  /* Tab2：按装上的器材逐件画；没装的就不画 */
  function drawAssemble(ctx, W, H) {
    const s = S.current
    const info = boilInfo(s)
    const pl = s.placed || {}
    const sc = Math.max(0.5, Math.min(1.8, (H - 26) / 320, (W * 0.86) / 250))
    const cx = W * 0.5
    const cy = H * 0.5

    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(sc, sc)

    if (pl.stand) drawIronStand(ctx)
    if (pl.burner) drawBurner(ctx)
    if (pl.gauze) drawGauze(ctx, 'back')
    if (pl.beaker) drawBeaker(ctx, s, info, !!pl.water)
    if (pl.cardboard) drawCardboard(ctx)
    if (pl.gauze) drawGauze(ctx, 'front')
    if (s.lit) drawFlame(ctx, s)
    if (pl.thermometer) drawThermometer(ctx, BK.holeX, s.temp)
    if (pl.water) drawSteam(ctx, s, info)

    ctx.restore()

    // 温度 / 计时 气泡，压在装置右侧
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(sc, sc)
    ctx.textAlign = 'center'

    const none = !pl.stand && !pl.burner && !pl.beaker && !pl.thermometer
    if (none) {
      ctx.fillStyle = '#90A4AE'
      ctx.font = 'bold 14px sans-serif'
      ctx.textBaseline = 'middle'
      ctx.fillText('点右侧「器材台」的卡片，一件件把装置装起来', 0, -16)
      ctx.font = '11.5px sans-serif'
      ctx.fillText('铁架台 → 石棉网 → 烧杯 → 水 → 温度计 → 硬纸板 → 酒精灯 → 火柴', 0, 10)
      ctx.restore()
      return
    }
    if (pl.thermometer) {
      ctx.fillStyle = '#fff'
      ctx.strokeStyle = '#B0BEC5'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.roundRect(28, -136, 56, 20, 10)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#E53935'
      ctx.font = 'bold 11px sans-serif'
      ctx.fillText(`${s.temp.toFixed(1)} ℃`, 56, -121)
    }
    ctx.restore()
  }

  function drawReadouts(ctx, cx, cy, s, info, compactView, sc) {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(sc, sc)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'

    // 顶部标注：水 / 气压（放低一点，避开顶部夹爪）
    ctx.fillStyle = '#37474F'
    ctx.font = 'bold 11px sans-serif'
    ctx.fillText(s.pressure === 1 ? '水（常压）' : `水（${s.pressure.toFixed(2)} atm）`, 54, -134)

    // 温度读数气泡（引线指向温度计）
    const bx = 54
    const by = -114
    ctx.fillStyle = '#fff'
    ctx.strokeStyle = '#B0BEC5'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.roundRect(bx - 27, by - 12, 54, 20, 10)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#E53935'
    ctx.font = 'bold 11px sans-serif'
    ctx.fillText(`${s.temp.toFixed(1)} ℃`, bx, by + 3)
    ctx.strokeStyle = '#B0BEC5'
    ctx.beginPath()
    ctx.moveTo(bx - 27, by - 1)
    ctx.lineTo(bx - 42, by + 6)
    ctx.stroke()

    // 秒表
    const tx = -104
    const ty = 72
    ctx.fillStyle = '#FFFDE7'
    ctx.strokeStyle = '#90A4AE'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.arc(tx, ty, 15, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#546E7A'
    ctx.fillRect(tx - 1.4, ty - 24, 2.8, 6)
    const hand = -((s.t % 60) / 60) * Math.PI * 2
    ctx.strokeStyle = '#E53935'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(tx, ty)
    ctx.lineTo(tx + Math.sin(hand) * 10, ty - Math.cos(hand) * 10)
    ctx.stroke()
    ctx.fillStyle = '#37474F'
    ctx.font = 'bold 9px sans-serif'
    ctx.fillText(`${s.t.toFixed(1)} s`, tx, ty + 27)
    if (!compactView) {
      ctx.fillStyle = '#78909C'
      ctx.font = '8px sans-serif'
      ctx.fillText(`已记录 ${s.records.length} 次`, tx, ty + 38)
    }

    // 状态提示（底座下方）
    ctx.font = 'bold 9.5px sans-serif'
    if (info.isBoiling) {
      ctx.fillStyle = '#E65100'
      ctx.fillText(`沸腾中：气泡大量上升，温度保持 ${info.boilT.toFixed(1)} ℃`, 6, 158)
    } else if (s.temp > 56) {
      ctx.fillStyle = '#0277BD'
      ctx.font = '9px sans-serif'
      ctx.fillText('气泡上升途中变大 · 还没到沸点', 6, 158)
    } else if (s.heating) {
      ctx.fillStyle = '#546E7A'
      ctx.font = '9px sans-serif'
      ctx.fillText(`加热中 · ${s.temp.toFixed(1)} ℃`, 6, 158)
    } else {
      ctx.fillStyle = '#78909C'
      ctx.font = '9px sans-serif'
      ctx.fillText('点“开始加热”观察沸腾现象', 6, 158)
    }

    ctx.restore()
  }

  function drawCurve(ctx, gx, gy, gw, gh, s, info) {
    ctx.fillStyle = '#fff'
    ctx.strokeStyle = '#DDE5ED'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.roundRect(gx, gy, gw, gh, 10)
    ctx.fill()
    ctx.stroke()

    const margin = { top: 26, right: 18, bottom: 34, left: 46 }
    const pw = Math.max(40, gw - margin.left - margin.right)
    const ph = Math.max(40, gh - margin.top - margin.bottom)
    const ox = gx + margin.left
    const oy = gy + margin.top
    const maxT = Math.max(120, Math.ceil(s.t / 30) * 30)
    const minV = 0
    const maxV = 110
    const toX = t => ox + Math.min(t / maxT, 1) * pw
    const toY = v => oy + ph - ((v - minV) / (maxV - minV)) * ph

    ctx.strokeStyle = '#B0BEC5'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(ox, oy)
    ctx.lineTo(ox, oy + ph)
    ctx.lineTo(ox + pw, oy + ph)
    ctx.stroke()

    ctx.fillStyle = '#37474F'
    ctx.font = 'bold 11px sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('时间 t / s', ox + pw / 2, gy + gh - 8)
    ctx.save()
    ctx.translate(gx + 13, oy + ph / 2)
    ctx.rotate(-Math.PI / 2)
    ctx.fillText('温度 T / ℃', 0, 0)
    ctx.restore()

    ctx.strokeStyle = '#EEF2F6'
    ctx.lineWidth = 1
    ctx.font = '10px sans-serif'
    ctx.fillStyle = '#90A4AE'
    for (let v = 0; v <= 100; v += 20) {
      const y = toY(v)
      ctx.textAlign = 'right'
      ctx.fillText(String(v), ox - 7, y + 3)
      ctx.beginPath()
      ctx.moveTo(ox, y)
      ctx.lineTo(ox + pw, y)
      ctx.stroke()
    }
    const tickStep = maxT > 120 ? 30 : 20
    for (let t = 0; t <= maxT; t += tickStep) {
      ctx.textAlign = 'center'
      ctx.fillText(String(t), toX(t), oy + ph + 16)
      ctx.beginPath()
      ctx.moveTo(toX(t), oy)
      ctx.lineTo(toX(t), oy + ph)
      ctx.stroke()
    }

    // 沸点虚线
    const boilT = Math.min(info.boilT, maxV - 2)
    ctx.strokeStyle = 'rgba(255,152,0,0.5)'
    ctx.setLineDash([5, 4])
    ctx.beginPath()
    ctx.moveTo(ox, toY(boilT))
    ctx.lineTo(ox + pw, toY(boilT))
    ctx.stroke()
    ctx.setLineDash([])
    ctx.fillStyle = '#E65100'
    ctx.font = '9px sans-serif'
    ctx.textAlign = 'left'
    ctx.fillText(`沸点 ${info.boilT.toFixed(1)} ℃`, ox + 5, toY(boilT) - 5)

    if (s.data.length > 1) {
      ctx.strokeStyle = '#E53935'
      ctx.lineWidth = 2.2
      ctx.beginPath()
      s.data.forEach((d, i) => {
        const x = toX(d.t)
        const y = toY(d.temp)
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      })
      ctx.stroke()

      // 沸腾平台高亮
      const plateau = s.data.filter(d => d.t > 2 && d.temp >= info.boilT - 0.6)
      if (plateau.length > 1) {
        const x0 = toX(plateau[0].t)
        const x1 = toX(plateau[plateau.length - 1].t)
        ctx.fillStyle = 'rgba(255,152,0,0.14)'
        ctx.fillRect(x0, toY(boilT + 2.5), Math.max(x1 - x0, 2), toY(boilT - 2.5) - toY(boilT + 2.5))
        if (x1 - x0 > 60) {
          ctx.fillStyle = '#E65100'
          ctx.font = '10px sans-serif'
          ctx.textAlign = 'center'
          ctx.fillText('沸腾平台：吸热不升温', (x0 + x1) / 2, toY(boilT + 2.5) - 8)
        }
      }
    }

    if (s.heating && s.data.length > 0) {
      const last = s.data[s.data.length - 1]
      ctx.fillStyle = '#E53935'
      ctx.beginPath()
      ctx.arc(toX(last.t), toY(last.temp), 4.5, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#fff'
      ctx.lineWidth = 1.5
      ctx.stroke()
    }
  }

  const s = S.current
  const info = boilInfo(s)
  const stepIndex = s.step
  const canvasProps = { ref: canvasRef }

  if (tab === 2) {
    const pl = s.placed || {}
    const miss = missingCore()
    const ready = miss.length === 0 && s.lit
    return (
      <SceneShell
        title="探究水的沸腾"
        tab={tab}
        onTabChange={changeTab}
        onReset={resetAll}
        tab1Label="📊 实验演示"
        tab2Label="🔧 自己动手"
        handsOn={THERMAL_HANDS_ON.boilingWater}
      >
        <div style={{ ...styles.workspace, flexDirection: 'row' }}>
          <div style={{ flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 6, boxSizing: 'border-box', position: 'relative' }}>
            <canvas {...canvasProps} style={styles.canvasFlex} />
            <div style={styles.buildBadge}>
              {miss.length ? `还差 ${miss.length} 件核心器材` : s.lit ? '装置就绪，可以加热' : '装置就绪，点火柴点火'}
            </div>
          </div>

          <div className="boil-bench" style={{ ...styles.bench, ...((compact || narrow) ? styles.benchCompact : null) }}>
            <div style={styles.benchHead}>
              <div style={styles.benchTitle}>🧰 器材台</div>
              {!(compact || narrow) && <div style={styles.benchSub}>点卡片放入</div>}
            </div>

            <div style={styles.palGrid}>
              {PALETTE.map(it => {
                const on = it.key === 'matches' ? s.placed.matches : pl[it.key]
                const small = compact || narrow
                return (
                  <button
                    key={it.key}
                    type="button"
                    style={on
                      ? (small ? styles.palCardOnSmall : styles.palCardOn)
                      : (small ? styles.palCardSmall : styles.palCard)}
                    onClick={() => placeItem(it.key)}
                  >
                    <span style={styles.palIcon}>{it.icon}</span>
                    <span style={styles.palName}>{it.name}</span>
                    {on && !small && <span style={styles.palTick}>✓</span>}
                  </button>
                )
              })}
            </div>

            <div style={styles.buildStatus}>
              <div style={{ color: '#37474F' }}>温度 <b style={{ color: '#E53935' }}>{s.temp.toFixed(1)} ℃</b></div>
              <div style={{ color: '#78909C' }}>{info.phase} · {s.t.toFixed(1)} s · 记录 {s.records.length} 次</div>
              {s.buildMsg && <div style={styles.buildMsg}>{s.buildMsg}</div>}
            </div>

            {s.records.length > 0 && !(compact || narrow) && (
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>#</th>
                    <th style={styles.th}>t/s</th>
                    <th style={styles.th}>T/℃</th>
                  </tr>
                </thead>
                <tbody>
                  {s.records.slice(-3).map(r => (
                    <tr key={r.id}>
                      <td style={styles.td}>{r.id}</td>
                      <td style={styles.td}>{r.t.toFixed(0)}</td>
                      <td style={styles.td}>{r.temp.toFixed(1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <div style={styles.benchBtns}>
              <button
                type="button"
                style={s.heating ? styles.pauseBtn : (ready ? styles.primaryBtn : styles.lockedBtn)}
                onClick={toggleHeat}
              >
                {s.heating ? '⏸ 暂停加热' : '🔥 开始加热'}
              </button>
              <button type="button" style={styles.ghostBtn} onClick={resetAll}>重装</button>
            </div>
          </div>
        </div>
      </SceneShell>
    )
  }

  return (
    <SceneShell
      title="探究水的沸腾"
      tab={tab}
      onTabChange={changeTab}
      onReset={resetAll}
      tab1Label="📊 实验演示"
      tab2Label="🔧 自己动手"
    >
      <div className="mp-boil" style={{ ...styles.workspace, flexDirection: (compact ? rotated : narrow) ? 'column' : 'row' }}>
        <div className="mp-demo" style={{ ...styles.demoPane, ...(compact ? styles.demoPaneCompact : narrow ? styles.demoPaneNarrow : null) }}>
          <canvas {...canvasProps} style={styles.canvasFlex} />
        </div>

        <aside className="scene-side" style={{ ...styles.side, ...(compact ? (rotated ? styles.sideDrawer : styles.sideCompactSide) : narrow ? styles.sideNarrow : null) }}>
          <div style={styles.sideScroll}>
            <div style={styles.panelHead}>
              <div>
                <div style={styles.panelTitle}>💧 水的沸腾</div>
                <div style={styles.panelSub}>常压加热 · 气泡与沸点</div>
              </div>
              <span style={styles.badge}>八年级</span>
            </div>

            <div style={styles.stepRow}>
              {STEPS.map((item, i) => (
                <button
                  key={item.short}
                  type="button"
                  style={i === stepIndex ? styles.stepOn : styles.stepBtn}
                  onClick={() => chooseStep(i)}
                >
                  {item.short}
                </button>
              ))}
            </div>

            <Section title="实验目的" color="#1565C0">{LESSON.purpose}</Section>
            <Section title="实验原理" color="#6A1B9A">{LESSON.principle}</Section>
            <Section title="操作步骤" color="#2E7D32">
              <ol style={styles.ol}>
                {STEP_GUIDE[stepIndex].map((line, i) => <li key={i}>{line}</li>)}
              </ol>
            </Section>
            <Section title="注意事项" color="#C62828">
              <ul style={styles.ul}>
                {STEP_NOTES[stepIndex].map((line, i) => <li key={i}>{line}</li>)}
              </ul>
            </Section>
            <Section title="实验结论" color="#E65100"><div>{CONCLUSION}</div></Section>

            <div style={styles.liveCard}>
              <div style={styles.liveItem}><span>温度</span><b style={{ color: '#E53935' }}>{s.temp.toFixed(1)} ℃</b></div>
              <div style={styles.liveItem}><span>状态</span><b style={{ color: info.isBoiling ? '#E65100' : '#2E7D32' }}>{info.phase}</b></div>
              <div style={styles.liveItem}><span>时间</span><b>{s.t.toFixed(1)} s</b></div>
            </div>

            <Section title="数据记录" color="#2E7D32">
              {s.records.length === 0 ? (
                <div style={styles.empty}>点“开始加热”，每 5 s 自动记录一次。</div>
              ) : (
                <div style={{ ...styles.tableWrap, maxHeight: 118 }}>
                  <table style={styles.table}>
                    <thead>
                      <tr>
                        <th style={styles.th}>#</th>
                        <th style={styles.th}>t/s</th>
                        <th style={styles.th}>T/℃</th>
                        <th style={styles.th}>状态</th>
                      </tr>
                    </thead>
                    <tbody>
                      {s.records.slice(-4).map(r => (
                        <tr key={r.id}>
                          <td style={styles.td}>{r.id}</td>
                          <td style={styles.td}>{r.t.toFixed(0)}</td>
                          <td style={styles.td}>{r.temp.toFixed(1)}</td>
                          <td style={styles.td}>{r.phase}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Section>
          </div>

          <div style={{ ...styles.sideFooter, ...(compact && !rotated ? styles.sideFooterCompact : null) }}>
            {stepIndex === 2 && (
              <div style={styles.pressureBox}>
                <div style={styles.pressureHead}>
                  <span>液面上方气压</span>
                  <b style={{ color: '#6A1B9A' }}>{s.pressure.toFixed(2)} atm · 沸点 {info.boilT.toFixed(1)} ℃</b>
                </div>
                <input
                  type="range"
                  min="0.7"
                  max="1.3"
                  step="0.01"
                  value={s.pressure}
                  onChange={(e) => setPressure(Number(e.target.value))}
                  style={styles.pressureRange}
                />
                <div style={styles.pressureScale}><span>低气压 0.70</span><span>常压 1.00</span><span>高压 1.30</span></div>
              </div>
            )}
            <div style={styles.footerRow}>
              <button
                type="button"
                style={s.heating ? styles.pauseBtn : styles.primaryBtn}
                onClick={toggleHeat}
              >
                {s.heating ? '⏸ 暂停加热' : '🔥 开始加热'}
              </button>
              <button type="button" style={styles.ghostBtn} onClick={resetRun}>重置本步</button>
            </div>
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
  workspace: {
    display: 'flex',
    width: '100%',
    height: '100%',
    minHeight: 0,
    position: 'relative',
    background: '#F7FAFD',
  },
  demoPane: {
    position: 'relative',
    flex: '1 1 auto',
    minWidth: 0,
    minHeight: 0,
    padding: 8,
    boxSizing: 'border-box',
  },
  demoPaneNarrow: { flex: '0 0 46%', height: '46%' },
  demoPaneCompact: { flex: '1 1 auto', height: 'auto', minHeight: 0, padding: 6 },
  canvas: {
    width: '100%',
    display: 'block',
    borderRadius: 12,
    background: '#F7FAFD',
    touchAction: 'none',
  },
  canvasFlex: {
    width: '100%',
    height: '100%',
    display: 'block',
    borderRadius: 12,
    background: '#F7FAFD',
    touchAction: 'none',
  },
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
  sideNarrow: {
    width: '100%',
    flex: '1 1 auto',
    borderLeft: 'none',
    borderTop: '1px solid #DDE5ED',
    boxShadow: '0 -6px 18px rgba(38,50,56,0.04)',
  },
  sideCompactSide: {
    width: '42%',
    flex: '0 0 42%',
    height: '100%',
    minHeight: 0,
    borderLeft: '1px solid #DDE5ED',
    borderTop: 'none',
    boxShadow: '-6px 0 18px rgba(38,50,56,0.04)',
  },
  sideDrawer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    maxHeight: '58%',
    minHeight: 0,
    zIndex: 8,
    borderLeft: 'none',
    borderTop: '1px solid #DDE5ED',
    boxShadow: '0 -6px 18px rgba(38,50,56,0.10)',
  },
  sideScroll: {
    flex: '1 1 auto',
    minHeight: 0,
    overflowY: 'auto',
    padding: '12px 14px 10px',
    boxSizing: 'border-box',
  },
  sideFooter: {
    flex: '0 0 auto',
    padding: '8px 14px 12px',
    borderTop: '1px solid #EEF2F6',
    background: '#fff',
  },
  sideFooterCompact: { paddingBottom: 54 },
  footerRow: { display: 'flex', gap: 7 },
  panelHead: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 10,
  },
  panelTitle: { fontSize: 15, fontWeight: 800, color: '#263238' },
  panelSub: { fontSize: 11, color: '#78909C', marginTop: 3 },
  badge: {
    fontSize: 10,
    color: '#1565C0',
    background: '#E3F2FD',
    borderRadius: 999,
    padding: '3px 8px',
    whiteSpace: 'nowrap',
  },
  stepRow: { display: 'flex', gap: 5, marginBottom: 10, flexWrap: 'wrap' },
  stepBtn: {
    flex: '1 1 30%',
    border: '1px solid #CFD8DC',
    background: '#FAFCFE',
    color: '#546E7A',
    borderRadius: 7,
    padding: '7px 6px',
    fontSize: 11,
    cursor: 'pointer',
  },
  stepOn: {
    flex: '1 1 30%',
    border: '1px solid #FB8C00',
    background: '#FFF3E0',
    color: '#E65100',
    borderRadius: 7,
    padding: '7px 6px',
    fontSize: 11,
    fontWeight: 700,
    cursor: 'pointer',
  },
  section: { borderTop: '1px solid #EEF2F6', padding: '6px 0 5px' },
  sectionTitle: { fontSize: 11, fontWeight: 800, letterSpacing: 0.4, marginBottom: 4 },
  sectionBody: { fontSize: 11.5, lineHeight: 1.65, color: '#455A64' },
  ol: { margin: 0, paddingLeft: 17 },
  ul: { margin: 0, paddingLeft: 16 },
  liveCard: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr 1fr',
    gap: 6,
    background: '#F8FAFC',
    border: '1px solid #E3EAF2',
    borderRadius: 8,
    padding: '7px 9px',
    marginTop: 8,
  },
  liveItem: { display: 'flex', flexDirection: 'column', gap: 2, fontSize: 10, color: '#78909C' },
  primaryBtn: {
    flex: '1 1 120px',
    border: '1px solid #E53935',
    background: '#E53935',
    color: '#fff',
    borderRadius: 7,
    padding: '8px 10px',
    fontSize: 12,
    fontWeight: 700,
    cursor: 'pointer',
  },
  pauseBtn: {
    flex: '1 1 120px',
    border: '1px solid #FB8C00',
    background: '#FB8C00',
    color: '#fff',
    borderRadius: 7,
    padding: '8px 10px',
    fontSize: 12,
    fontWeight: 700,
    cursor: 'pointer',
  },
  ghostBtn: {
    flex: '0 0 auto',
    border: '1px solid #CFD8DC',
    background: '#fff',
    color: '#546E7A',
    borderRadius: 7,
    padding: '8px 10px',
    fontSize: 12,
    cursor: 'pointer',
  },
  hint: { fontSize: 10.5, color: '#90A4AE', lineHeight: 1.5, marginTop: 5 },
  tableWrap: { maxHeight: 190, overflow: 'auto', border: '1px solid #E3EAF2', borderRadius: 6 },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: 10.5 },
  th: {
    textAlign: 'left',
    padding: '5px 5px',
    color: '#546E7A',
    background: '#F5F8FB',
    borderBottom: '1px solid #DDE5ED',
    position: 'sticky',
    top: 0,
  },
  td: { padding: '4px 5px', color: '#37474F', borderBottom: '1px solid #F0F3F6' },
  empty: {
    border: '1px dashed #CFD8DC',
    borderRadius: 7,
    padding: '7px 8px',
    color: '#90A4AE',
    fontSize: 11,
    textAlign: 'center',
  },
  pressureBox: {
    border: '1px solid #E1D5EE',
    background: '#FBF7FE',
    borderRadius: 8,
    padding: '7px 9px 6px',
    marginBottom: 8,
  },
  pressureHead: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: 6,
    fontSize: 10.5,
    color: '#78909C',
  },
  pressureRange: { width: '100%', margin: '6px 0 2px' },
  pressureScale: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: 9,
    color: '#B0BEC5',
  },
  /* Tab2 器材台 */
  bench: {
    width: 236,
    flex: '0 0 236px',
    minHeight: 0,
    background: '#fff',
    borderLeft: '1px solid #DDE5ED',
    boxShadow: '-6px 0 18px rgba(38,50,56,0.04)',
    display: 'flex',
    flexDirection: 'column',
    padding: '10px 10px 8px',
    boxSizing: 'border-box',
    gap: 8,
    overflowY: 'auto',
  },
  benchHead: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 6 },
  benchCompact: {
    width: 150,
    flex: '0 0 150px',
    padding: '8px 8px 50px',
    gap: 6,
  },
  benchTitle: { fontSize: 13.5, fontWeight: 800, color: '#263238' },
  benchSub: { fontSize: 10, color: '#90A4AE' },
  palGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 },
  palCard: {
    display: 'flex',
    alignItems: 'center',
    gap: 5,
    border: '1px solid #DDE5ED',
    background: '#FAFCFE',
    color: '#37474F',
    borderRadius: 8,
    padding: '7px 6px',
    fontSize: 11.5,
    cursor: 'pointer',
    position: 'relative',
  },
  palCardOn: {
    display: 'flex',
    alignItems: 'center',
    gap: 5,
    border: '1px solid #A5D6A7',
    background: '#F1F8E9',
    color: '#2E7D32',
    borderRadius: 8,
    padding: '7px 6px',
    fontSize: 11.5,
    fontWeight: 700,
    cursor: 'pointer',
    position: 'relative',
  },
  palIcon: { fontSize: 14, lineHeight: 1 },
  palName: { flex: '1 1 auto', textAlign: 'left' },
  palTick: { color: '#43A047', fontSize: 11 },
  /* 手机：卡片改成「图标在上、名字在下」，两列就能塞下 8 件 */
  palCardSmall: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
    border: '1px solid #DDE5ED',
    background: '#FAFCFE',
    color: '#37474F',
    borderRadius: 7,
    padding: '5px 2px',
    fontSize: 9.5,
    lineHeight: 1.15,
    cursor: 'pointer',
    position: 'relative',
  },
  palCardOnSmall: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
    border: '1px solid #A5D6A7',
    background: '#F1F8E9',
    color: '#2E7D32',
    borderRadius: 7,
    padding: '5px 2px',
    fontSize: 9.5,
    fontWeight: 700,
    lineHeight: 1.15,
    cursor: 'pointer',
    position: 'relative',
  },
  buildStatus: {
    background: '#F8FAFC',
    border: '1px solid #E3EAF2',
    borderRadius: 8,
    padding: '7px 9px',
    fontSize: 10.5,
    lineHeight: 1.6,
    display: 'flex',
    flexDirection: 'column',
    gap: 1,
  },
  buildMsg: {
    marginTop: 4,
    background: '#FFF3E0',
    color: '#E65100',
    borderRadius: 6,
    padding: '5px 7px',
    fontSize: 10.5,
    lineHeight: 1.45,
  },
  benchBtns: { display: 'flex', gap: 6, marginTop: 'auto' },
  lockedBtn: {
    flex: '1 1 120px',
    border: '1px solid #E0E6EC',
    background: '#F5F7FA',
    color: '#90A4AE',
    borderRadius: 7,
    padding: '8px 10px',
    fontSize: 12,
    fontWeight: 700,
    cursor: 'not-allowed',
  },
  buildBadge: {
    position: 'absolute',
    right: 14,
    top: 14,
    background: 'rgba(255,251,239,0.95)',
    border: '1px solid #F0C58A',
    color: '#8D5A16',
    borderRadius: 999,
    padding: '4px 10px',
    fontSize: 11,
    fontWeight: 600,
    pointerEvents: 'none',
  },
}
