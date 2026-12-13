import { useState, useRef, useEffect } from 'react'
import SceneShell from '../ui/SceneShell'
import NbMeltingLab from './NbMeltingLab'
import { useCompactUI } from '../utils/compactUI'
import { THERMAL_LESSONS, THERMAL_HANDS_ON } from './thermalLessons'

const LESSON = THERMAL_LESSONS.meltingCurve
/* 画布设计高度：画布比它矮（手机横屏约 300）时整体等比缩小，逻辑坐标仍按 360 高排版 */
const DESIGN_H = 360
const STEPS = [
  { short: '① 晶体熔化', name: '晶体熔化', material: 'ice' },
  { short: '② 非晶体熔化', name: '非晶体熔化', material: 'wax' },
  { short: '③ 对比分析', name: '对比分析', material: null },
]

const STEP_GUIDE = {
  0: ['点“开始加热”，水浴加热冰。', '冰升温到 0 ℃ 后开始熔化，继续加热。', '观察 0 ℃ 平台：吸热但温度不变。', '冰完全熔化后，水温继续上升。'],
  1: ['点“开始加热”，水浴加热石蜡。', '石蜡先变软，再逐渐变成液体。', '整个过程中温度持续上升。', '观察曲线：没有固定熔化温度。'],
  2: ['对比两条温度—时间曲线。', '冰有一段水平平台，石蜡没有。', '有固定熔点的是晶体，没有的是非晶体。'],
}

const STEP_NOTES = {
  0: ['温度计玻璃泡浸入碎冰中，不碰试管壁和底。', '水浴加热使冰受热均匀。', '冰熔化时持续吸热，但温度保持 0 ℃。'],
  1: ['石蜡没有固定熔点，熔化过程温度持续上升。', '石蜡先变软再变稀，最后成为液体。', '温度计玻璃泡不要碰到试管壁。'],
  2: ['判断依据：熔化时有没有固定的温度。', '晶体有固定熔点，如冰的熔点是 0 ℃。', '非晶体没有固定熔点，如石蜡。'],
}

export default function MeltingCurveScene() {
  const canvasRef = useRef(null)
  const animRef = useRef(null)

  const S = useRef({
    tab: 1,
    step: 0,
    material: 'ice',
    heating: false,
    t: 0,
    temp: -10,
    melted: false,
    meltClock: 0,
    data: [],
    records: [],
    nextRecord: 0,
    answer: null,
    answerOk: null,
    answerHint: '',
    buildPlaced: {},
    buildComplete: false,
    buildMsg: '',
    buildDrag: null,
    experimentStarted: false,
    bathTemp: 40,
    lastSample: 0,
  })

  const [tab, setTab] = useState(1)
  const compact = useCompactUI()
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && window.innerWidth < 860)
  /* 竖持手机进实验会被整页 rotate(90deg) 成横屏，此时改动左右分栏会变成上下分栏，
     所以单独判断一下：强制横屏用「抽屉」，真横屏用「左右并排」 */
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
        /* 设计稿高度 360：手机横屏画布只有 300 上下高，装置按原尺寸画会被裁掉下半截。
           这里按「实际高 / 360」等比缩小，逻辑画布随之变宽变高；桌面高度足够时 k=1 与原来一致。 */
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
        s.t += dt
        // 演示台是一套完整装置（石棉网/硬纸板等常驻），只按水浴与样品的温差控速。
        s.bathTemp = Math.min(100, s.bathTemp + 2.0 * dt)
        const bathTemp = s.bathTemp
        const rate = Math.max(0, Math.min(2.6, (bathTemp - s.temp) / 32))
        if (bathTemp < s.temp - 0.2) {
          // 水浴低于样品温度时，样品先向水浴放热降温。
          s.temp = Math.max(bathTemp, s.temp - 0.8 * dt)
        } else if (s.material === 'ice') {
          if (s.temp < 0) {
            s.temp = Math.min(0, s.temp + 2.0 * rate * dt)
          } else if (!s.melted) {
            s.temp = 0
            s.meltClock += dt
            if (s.meltClock >= 18) s.melted = true
          } else {
            s.temp = Math.min(100, s.temp + 1.5 * rate * dt)
          }
        } else if (s.material === 'hypo') {
          if (s.temp < 48) {
            s.temp = Math.min(48, s.temp + 2.0 * rate * dt)
          } else if (!s.melted) {
            s.temp = 48
            s.meltClock += dt
            if (s.meltClock >= 18) s.melted = true
          } else {
            s.temp = Math.min(70, s.temp + 1.2 * rate * dt)
          }
        } else {
          s.temp = Math.min(90, s.temp + 1.4 * rate * dt)
        }
        // 按时间采样（10 Hz），与显示器帧率无关：原来按帧数 1600 封顶，60 Hz 下 26.7 s 就永久停画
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

  function meltInfo(s) {
    const isCrystal = s.material !== 'wax'
    const meltPoint = s.material === 'ice' ? 0 : s.material === 'hypo' ? 48 : null
    const phase = s.material === 'ice'
      ? (s.temp < 0 ? '固态' : !s.melted ? '熔化中（固液共存）' : s.temp < 100 ? '液态' : '液态（接近沸腾）')
      : s.material === 'hypo'
        ? (s.temp < 48 ? '固态' : !s.melted ? '熔化中（固液共存）' : '液态')
        : (s.temp < 40 ? '固态' : s.temp < 70 ? '软化中' : '液态')
    return { isCrystal, meltPoint, phase }
  }

  function resetRun() {
    const s = S.current
    const placed = s.buildPlaced || {}
    const coldBath = s.tab === 2 && !!placed.beakerCold
    const hotBath = s.tab === 2 && !!placed.beakerHot
    const baseTemp = s.material === 'ice' ? -10 : s.material === 'hypo' ? 30 : 20
    s.t = 0
    s.temp = coldBath ? (s.material === 'ice' ? -10 : 0) : baseTemp
    s.bathTemp = s.tab === 2 ? (hotBath ? 80 : coldBath ? 0 : 40) : 40
    s.melted = false
    s.meltClock = 0
    s.data = []
    s.lastSample = 0
    s.records = []
    s.nextRecord = 0
    s.answer = null
    s.answerOk = null
    s.answerHint = ''
    s.heating = false
    forceUpdate(v => v + 1)
  }

  function pushRecord() {
    const s = S.current
    const info = meltInfo(s)
    s.records.push({
      id: s.records.length + 1,
      t: s.t,
      temp: s.temp,
      phase: info.phase,
    })
  }

  function resetBuild() {
    const s = S.current
    s.buildPlaced = {}
    s.buildComplete = false
    s.buildMsg = ''
    s.buildDrag = null
    s.experimentStarted = false
    s.bathTemp = 40
    resetRun()
  }

  function changeTab(next) {
    const s = S.current
    s.tab = next
    s.heating = false
    if (next === 2) {
      s.step = 0
      s.material = 'hypo'
      resetBuild()
    } else {
      s.step = 0
      s.material = 'ice'
      s.buildPlaced = {}
      s.buildComplete = false
      s.buildMsg = ''
      s.buildDrag = null
      s.experimentStarted = false
      resetRun()
    }
    setTab(next)
    forceUpdate(v => v + 1)
  }

  function chooseStep(index) {
    const s = S.current
    s.step = index
    s.heating = false
    if (index < 2) {
      s.material = STEPS[index].material
      resetRun()
    } else {
      s.data = []
      s.records = []
      s.answer = null
      s.answerOk = null
      s.answerHint = ''
    }
    forceUpdate(v => v + 1)
  }

  function toggleHeat() {
    const s = S.current
    if (s.step === 2 && s.tab === 1) return
    if (s.tab === 2 && !s.experimentStarted) {
      s.buildMsg = '先完成核心器材搭建，再点击“开始实验”。'
      forceUpdate(v => v + 1)
      return
    }
    if (s.tab === 2 && !s.buildComplete) {
      s.buildMsg = '还差核心器材，不能加热。'
      forceUpdate(v => v + 1)
      return
    }
    if (s.heating) {
      s.heating = false
    } else {
      s.heating = true
      if (s.records.length === 0 && (s.tab !== 2 || s.buildPlaced.stopwatch)) pushRecord()
      if (s.nextRecord <= s.t) s.nextRecord = Math.ceil((s.t + 0.001) / 5) * 5
    }
    forceUpdate(v => v + 1)
  }

  function resetAll() {
    const s = S.current
    if (s.tab === 2) {
      // 自定义事件必须派发在 document 上：派发到 window 时不会向下传播到 document 的监听器
      document.dispatchEvent(new CustomEvent('nb-melting-reset'))
      return
    }
    if (s.tab === 1 && s.step === 2) {
      s.step = 0
      s.material = 'ice'
    }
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
    drawDemo(ctx, W, H)
  }

  function drawDemo(ctx, W, H) {
    const s = S.current
    const info = meltInfo(s)
    const wide = W >= 620 && H >= 300
    const compare = s.tab === 1 && s.step === 2

    if (wide) {
      /* 装置占宽约 30%、占高约 85%，两者取小，避免桌面把装置放大到出血；
         同时按「装置总高 307 个世界单位」限制竖直方向，手机上顶部十字夹不会被裁掉 */
      const sc = Math.max(0.75, Math.min(1.9, (H - 30) / 330, (W * 0.34) / 220))
      const cx = Math.max(158 * sc + 14, W * 0.24)
      const cy = H * 0.5
      drawApparatus(ctx, cx, cy, s, info, compare, sc)
      drawReadouts(ctx, cx, cy, s, info, compare, false, sc)
      const gx = Math.max(W * 0.43, cx + 100 * sc)
      const gy = 22
      drawCurve(ctx, gx, gy, W - gx - 24, H - 44, s, info, compare)
    } else {
      const avail = Math.max(150, H * 0.58)
      const sc = Math.max(0.5, Math.min(1.1, (avail - 16) / 330))
      const cx = W * 0.5
      const cy = 10 + 168 * sc
      drawApparatus(ctx, cx, cy, s, info, compare, sc)
      drawReadouts(ctx, cx, cy, s, info, compare, true, sc)
      const gy = H * 0.6
      drawCurve(ctx, 16, gy, W - 32, H - gy - 14, s, info, compare)
    }
  }

/* ── 演示装置：按抖音同类实验的真实器材重绘 ──
     铁架台（底座/立杆/横杆/铁圈/十字夹）+ 石棉网 + 玻璃烧杯水浴 + 试管 + 刻度温度计 + 酒精灯 + 秒表。
     全部在局部坐标里画（原点在装置中心，整体乘 sc），方便按画布高度缩放。 */
  function drawApparatus(ctx, cx, cy, s, info, compare, sc) {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(sc, sc)

    drawIronStand(ctx)
    drawBurner(ctx)
    /* 石棉网分两遍画：上表面/网纹在烧杯之前（被烧杯挡住中间一段是正常的遮挡），
       前沿厚度在烧杯之后，这样网板是一条连续的板子，不会被烧杯“切断” */
    drawGauze(ctx, 'back')
    drawBeaker(ctx, s, compare)
    drawGauze(ctx, 'front')
    drawFlame(ctx, s)
    if (compare) {
      drawTestTube(ctx, -26, 'ice', s, true)
      drawTestTube(ctx, 26, 'wax', s, true)
      drawThermometer(ctx, -26, 0, 0)
      drawThermometer(ctx, 26, 55, 55)
    } else {
      drawTestTube(ctx, 0, s.material, s, false)
      drawThermometer(ctx, 3, s.temp, s.temp)
    }
    ctx.restore()
    return sc
  }

  /* ── 演示装置：按抖音「熔化和凝固」实拍装置手绘重绘 ──
     统一透视：视点略高于器材、略偏右，水平面一律画成「前立面 + 上表面平行四边形」或椭圆，
     纵深方向统一 (10,-6.5)。铁架台三根横杆：上夹温度计、中夹试管、下托铁圈；
     铁圈上石棉网，烧杯水浴里插试管，杯口压带孔硬纸板，下方酒精灯的火苗舔着石棉网。 */
  const INK = '#2f2a26'
  const DEP = { x: 10, y: 6.5 }
  function inkStroke(ctx, w = 2.2) {
    ctx.strokeStyle = INK
    ctx.lineWidth = w
  }

  // 水平横杆：上表面（平行四边形）+ 前立面 + 右端面，三面同深才有立体感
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

  // 十字夹：夹块 + 旋钮。夹块必须「后画」、并且盖住横杆的根部，
  // 这样横杆是从夹块里长出来的（十字形），不会在接缝处露出断口。
  /* 十字形夹头轮廓：一个「十」字，四角为凸出的圆角耳、内凹处保持尖角，
     轮廓一整条画完，没有内部接缝，横杆插进来就自然「长」在夹头里 */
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
      if (cross < 0) {
        ctx.arcTo(cx + cur[0], cy + cur[1], cx + next[0], cy + next[1], r)
      } else {
        ctx.lineTo(cx + cur[0], cy + cur[1])
      }
    }
    ctx.closePath()
  }

  function drawClampBlock(ctx, cx, cy, w = 25, h = 27) {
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

    // 底座：上表面（看得到一点顶面）+ 前立面 + 右侧面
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

    // 立杆（圆柱：左侧暗、中间亮、右侧灰）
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

    // ① 顶部十字夹：横杆夹温度计（横杆先画、夹块后画盖住接缝）
    drawBar(ctx, -132, -6, -156, 7)
    drawClampBlock(ctx, -132, -152.5)
    ctx.beginPath()
    ctx.ellipse(0, -152, 12, 5.5, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(214,220,226,0.5)'
    ctx.fill()
    inkStroke(ctx, 3.2)
    ctx.stroke()

    // ② 中部十字夹：横杆托住石棉网（铁圈被网板挡住，只留横杆）
    drawBar(ctx, -132, -58, 36, 7)
    drawClampBlock(ctx, -132, 39.5)

    // ③ 下部十字夹：横杆夹住试管（原来缺的这根横杆）
    drawBar(ctx, -132, -22, -96, 6.5)
    drawClampBlock(ctx, -132, -92.75)
    ctx.beginPath()
    ctx.roundRect(-25, -102, 13, 20, 3)
    ctx.fillStyle = '#8d949b'
    ctx.fill()
    inkStroke(ctx, 1.8)
    ctx.stroke()
    ctx.beginPath()
    ctx.roundRect(-22, -94, 8, 5, 2)
    ctx.fillStyle = '#cbd1d6'
    ctx.fill()
    inkStroke(ctx, 1.2)
    ctx.stroke()
  }

  function drawBurner(ctx) {
    // 灯体：圆肩玻璃酒精灯，底部画椭圆弧、灯口画椭圆口，和整体透视一致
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

    // 酒精液面（椭圆）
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

    // 灯口：金属圈（椭圆顶）+ 灯芯管 + 灯芯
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

    // 取下的灯帽：立在底座右边（同样画上口椭圆）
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

  /* 石棉网：一块和铁架台同一套透视的斜置网板。
     前沿在 y=40（靠近观察者）、后沿在 y=16 并向右收 32，纵深斜率和底座一致；
     分两遍画：'back' 画上表面与网纹（会被烧杯正常遮挡），'front' 画前沿厚度与右端面。 */
  const GAUZE = { w: 70, front: 40, back: 16, dx: 32, th: 6 }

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

      // 网纹：一组沿纵深、一组横向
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

    // 前沿厚度（一整条，压在烧杯前方，网板看起来是连续的一块）
    ctx.beginPath()
    ctx.rect(-w, front, w * 2, th)
    ctx.fillStyle = '#b4bbc1'
    ctx.fill()
    inkStroke(ctx, 1.9)
    ctx.stroke()

    // 右端面：沿纵深的一条窄边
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

  function sampleColors(material) {
    if (material === 'wax') return { solid: '#f0dc9c', soft: '#f5dfa3', liquid: '#e8c96b' }
    if (material === 'hypo') return { solid: '#dfeef7', soft: '#cfe3f0', liquid: 'rgba(178,214,236,0.95)' }
    return { solid: '#ffffff', soft: '#e8f6ff', liquid: 'rgba(176,220,244,0.95)' }
  }

  function drawBeaker(ctx, s, compare) {
    const halfW = 52
    const rimY = -48
    const ryRim = 12.5
    const bottomY = 30
    const ryBot = 7
    const waterY = -30
    const ryWater = 11

    // 水（柱体：水面椭圆前弧 + 两侧 + 底部前弧）
    ctx.beginPath()
    ctx.moveTo(-halfW, waterY)
    ctx.lineTo(-halfW, bottomY)
    ctx.quadraticCurveTo(0, bottomY + ryBot * 2, halfW, bottomY)
    ctx.lineTo(halfW, waterY)
    ctx.ellipse(0, waterY, halfW, ryWater, 0, 0, Math.PI, true)
    ctx.closePath()
    const water = ctx.createLinearGradient(0, waterY, 0, bottomY + ryBot * 2)
    water.addColorStop(0, '#c6edf9')
    water.addColorStop(1, '#8ed2ea')
    ctx.fillStyle = water
    ctx.fill()

    // 水面椭圆（前沿亮、后沿暗）
    ctx.beginPath()
    ctx.ellipse(0, waterY, halfW - 1, ryWater, 0, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(47,42,38,0.55)'
    ctx.lineWidth = 1.6
    ctx.stroke()

    // 气泡
    if (s.heating) {
      for (let i = 0; i < 7; i++) {
        const ph = (s.t * 0.5 + i * 0.37) % 1
        const bx = -32 + ((i * 29) % 64)
        const by = bottomY - 2 - ph * (bottomY - waterY - 6)
        ctx.fillStyle = `rgba(255,255,255,${0.6 * (1 - ph) + 0.2})`
        ctx.beginPath()
        ctx.arc(bx, by, 1.8 + (i % 3) * 0.8, 0, Math.PI * 2)
        ctx.fill()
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

    // 杯口椭圆（能看进杯里，透视的关键）
    ctx.beginPath()
    ctx.ellipse(0, rimY, halfW, ryRim, 0, 0, Math.PI * 2)
    inkStroke(ctx, 2.4)
    ctx.stroke()

    // 高光
    ctx.fillStyle = 'rgba(255,255,255,0.8)'
    ctx.beginPath()
    ctx.moveTo(-halfW + 7, rimY + 8)
    ctx.quadraticCurveTo(-halfW + 4, 0, -halfW + 8, bottomY - 14)
    ctx.lineWidth = 4.5
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'
    ctx.stroke()

    // 水蒸气
    if (s.temp > 55 || s.bathTemp > 70) {
      ctx.strokeStyle = 'rgba(140,170,190,0.55)'
      ctx.lineWidth = 1.4
      for (let i = -1; i <= 1; i++) {
        const base = s.t * 1.6 + i * 1.3
        ctx.beginPath()
        ctx.moveTo(i * 26 - 4, -56)
        ctx.quadraticCurveTo(i * 26 + 6 + Math.sin(base) * 4, -68, i * 26 - 2, -80)
        ctx.stroke()
      }
    }

    // 杯口压着的带孔硬纸板
    drawCardboard(ctx, compare)
  }

  function drawCardboard(ctx, compare) {
    const rx = compare ? 62 : 56
    const ry = compare ? 14 : 12.5
    const cy = -51
    const th = 6.5

    // 侧面（前半圈往下拉出厚度）
    ctx.beginPath()
    ctx.ellipse(0, cy, rx, ry, 0, 0, Math.PI)
    ctx.lineTo(-rx, cy + th)
    ctx.ellipse(0, cy + th, rx, ry, 0, Math.PI, 0, true)
    ctx.closePath()
    ctx.fillStyle = '#c8b187'
    ctx.fill()
    inkStroke(ctx, 1.8)
    ctx.stroke()

    // 上表面
    const board = ctx.createLinearGradient(0, cy - ry, 0, cy + ry)
    board.addColorStop(0, '#efe2c2')
    board.addColorStop(1, '#dfcaa0')
    ctx.beginPath()
    ctx.ellipse(0, cy, rx, ry, 0, 0, Math.PI * 2)
    ctx.fillStyle = board
    ctx.fill()
    inkStroke(ctx, 2.1)
    ctx.stroke()

    // 孔（单管一个孔，对比模式两个孔），孔里的管子会盖上去
    const holes = compare ? [-26, 26] : [0]
    holes.forEach((hx) => {
      ctx.beginPath()
      ctx.ellipse(hx, cy, compare ? 16 : 16, 4.4, 0, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(96,124,140,0.35)'
      ctx.fill()
      inkStroke(ctx, 1.4)
      ctx.stroke()
    })
  }

  function drawTestTube(ctx, x, material, s, compare) {
    const w = 15
    const meltP = compare ? 0.35 : Math.max(0, Math.min(1, s.melted ? 1 : s.meltClock / 18))
    const c = sampleColors(material)
    const top = -96
    const bot = 18

    ctx.save()
    ctx.beginPath()
    ctx.moveTo(x - w, bot - 14)
    ctx.lineTo(x - w, top)
    ctx.lineTo(x + w, top)
    ctx.lineTo(x + w, bot - 14)
    ctx.quadraticCurveTo(x + w, bot, x, bot)
    ctx.quadraticCurveTo(x - w, bot, x - w, bot - 14)
    ctx.closePath()
    ctx.clip()

    // 管内样品：装到水浴面以上，碎块泡在水里才有层次
    const st = -34 + meltP * 6
    ctx.fillStyle = 'rgba(196,236,250,0.5)'
    ctx.fillRect(x - w, st - 8, w * 2, bot - st + 8)
    ctx.fillStyle = meltP >= 1 || (material === 'wax' && meltP > 0.35) ? c.liquid : meltP > 0.35 ? c.soft : c.solid
    ctx.fillRect(x - w, st, w * 2, bot - st)
    ctx.fillStyle = 'rgba(255,255,255,0.92)'
    ctx.fillRect(x - w, st, w * 2, 1.8)
    if (meltP < 1) {
      const n = material === 'ice' ? 9 : 7
      for (let i = 0; i < n; i++) {
        const px = x - w + 4.5 + ((i * 37) % Math.max(4, w * 2 - 9))
        const py = st + 3 + ((i * 53) % Math.max(4, bot - st - 6))
        const r = 2.6 * (1 - meltP * 0.45)
        ctx.beginPath()
        ctx.arc(px, py, r, 0, Math.PI * 2)
        ctx.fillStyle = material === 'ice' ? 'rgba(255,255,255,0.95)' : 'rgba(240,222,170,0.95)'
        ctx.fill()
        ctx.strokeStyle = material === 'ice' ? 'rgba(126,186,214,0.85)' : 'rgba(190,160,96,0.85)'
        ctx.lineWidth = 0.8
        ctx.stroke()
      }
    }
    ctx.restore()

    // 管身
    ctx.beginPath()
    ctx.moveTo(x - w, top)
    ctx.lineTo(x - w, bot - 14)
    ctx.quadraticCurveTo(x - w, bot, x, bot)
    ctx.quadraticCurveTo(x + w, bot, x + w, bot - 14)
    ctx.lineTo(x + w, top)
    ctx.fillStyle = 'rgba(255,255,255,0.16)'
    ctx.fill()
    inkStroke(ctx, 2.2)
    ctx.stroke()

    // 管口椭圆（圆柱口）
    ctx.beginPath()
    ctx.ellipse(x, top, w, 4.2, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255,255,255,0.55)'
    ctx.fill()
    inkStroke(ctx, 2.2)
    ctx.stroke()

    // 高光
    ctx.beginPath()
    ctx.moveTo(x - w + 3, top + 6)
    ctx.lineTo(x - w + 3, bot - 18)
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'
    ctx.lineWidth = 2.6
    ctx.stroke()
  }

  function drawThermometer(ctx, x, temp, tempForColumn) {
    const yTop = -152
    const yBot = 2
    // 玻璃管
    ctx.beginPath()
    ctx.roundRect(x - 4, yTop, 8, yBot - yTop, 3.6)
    ctx.fillStyle = 'rgba(255,255,255,0.96)'
    ctx.fill()
    inkStroke(ctx, 1.8)
    ctx.stroke()
    // 顶端小帽
    ctx.beginPath()
    ctx.ellipse(x, yTop, 4, 1.6, 0, 0, Math.PI * 2)
    ctx.fillStyle = '#f2f5f7'
    ctx.fill()
    inkStroke(ctx, 1.4)
    ctx.stroke()
    // 玻璃球
    ctx.beginPath()
    ctx.arc(x, 9, 6, 0, Math.PI * 2)
    ctx.fillStyle = '#e23b34'
    ctx.fill()
    inkStroke(ctx, 1.6)
    ctx.stroke()

    // 刻度（0 ℃ 在下、100 ℃ 在上）
    const y0 = yBot - 6
    const span = y0 - (yTop + 14)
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

    // 红色液柱（从玻璃球往上长）
    const value = Math.max(0, Math.min(100, tempForColumn))
    const h = Math.max(2, (value / 100) * span)
    ctx.fillStyle = '#e23b34'
    ctx.beginPath()
    ctx.roundRect(x - 1.8, y0 - h, 3.6, h + 8, 1.8)
    ctx.fill()
  }

  function drawReadouts(ctx, cx, cy, s, info, compare, compact, sc) {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(sc, sc)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'

    // 材料名（放在温度气泡上方，避开顶部十字夹）
    ctx.fillStyle = '#37474F'
    ctx.font = 'bold 11px sans-serif'
    const name = compare ? '冰 / 石蜡' : s.material === 'ice' ? '冰（晶体）' : s.material === 'hypo' ? '海波（晶体）' : '石蜡（非晶体）'
    ctx.fillText(name, 52, -142)

    // 温度读数气泡（引线指向温度计顶部）
    if (!compare) {
      const bx = 52
      const by = -122
      ctx.fillStyle = '#fff'
      ctx.strokeStyle = '#B0BEC5'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.roundRect(bx - 26, by - 12, 52, 20, 10)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#E53935'
      ctx.font = 'bold 11px sans-serif'
      ctx.fillText(`${s.temp.toFixed(1)} ℃`, bx, by + 3)
      ctx.strokeStyle = '#B0BEC5'
      ctx.beginPath()
      ctx.moveTo(bx - 26, by - 1)
      ctx.lineTo(bx - 40, by + 6)
      ctx.stroke()
    }

    // 秒表 + 计时 + 记录次数（挪到铁架台左侧、底座上方，避开铁圈和横臂）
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
    if (!compact) {
      ctx.fillStyle = '#78909C'
      ctx.font = '8px sans-serif'
      ctx.fillText(`已记录 ${s.records.length} 次`, tx, ty + 38)
    }

    // 状态提示（底座下方）
    ctx.font = 'bold 9.5px sans-serif'
    if (compare) {
      ctx.fillStyle = '#E65100'
      ctx.fillText('对比：冰有 0 ℃ 平台，石蜡没有', 6, 158)
    } else if (info.isCrystal && !s.melted && s.temp >= info.meltPoint - 0.4) {
      ctx.fillStyle = '#E53935'
      ctx.fillText('熔化中：吸热，但温度不变', 6, 158)
    } else if (info.isCrystal && s.temp < info.meltPoint - 0.4) {
      ctx.fillStyle = '#546E7A'
      ctx.font = '9px sans-serif'
      ctx.fillText(`固态升温中 · 水浴 ${s.bathTemp.toFixed(0)} ℃`, 6, 158)
    } else if (s.melted) {
      ctx.fillStyle = '#2E7D32'
      ctx.font = '9px sans-serif'
      ctx.fillText('已完全熔化 · 液态继续升温', 6, 158)
    }

    ctx.restore()
  }

  function drawCurve(ctx, gx, gy, gw, gh, s, info, compare) {
    ctx.fillStyle = '#fff'
    ctx.strokeStyle = '#DDE5ED'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.roundRect(gx, gy, gw, gh, 10)
    ctx.fill()
    ctx.stroke()

    const margin = { top: 26, right: 18, bottom: 34, left: 46 }
    const pw = gw - margin.left - margin.right
    const ph = gh - margin.top - margin.bottom
    const ox = gx + margin.left
    const oy = gy + margin.top
    // 时间轴按实际时长自动松弛：原来 maxT 硬编码 120 s，超过后所有点都压在右边界画成一条竖线
    const maxT = Math.max(120, Math.ceil(s.t / 30) * 30)
    const minT = -15
    const maxV = 100
    const toX = t => ox + Math.min(t / maxT, 1) * pw
    const toY = v => oy + ph - ((v - minT) / (maxV - minT)) * ph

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

    if (!compare && info.isCrystal) {
      const mp = info.meltPoint
      ctx.strokeStyle = 'rgba(33,150,243,0.35)'
      ctx.setLineDash([5, 4])
      ctx.beginPath()
      ctx.moveTo(ox, toY(mp))
      ctx.lineTo(ox + pw, toY(mp))
      ctx.stroke()
      ctx.setLineDash([])
      ctx.fillStyle = '#1565C0'
      ctx.font = '9px sans-serif'
      ctx.textAlign = 'left'
      ctx.fillText(`熔点 ${mp} ℃`, ox + 5, toY(mp) - 5)
    }

    const drawSeries = (points, color) => {
      if (points.length < 2) return
      ctx.strokeStyle = color
      ctx.lineWidth = 2.2
      ctx.beginPath()
      points.forEach((d, i) => {
        const x = toX(d.t)
        const y = toY(d.temp)
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      })
      ctx.stroke()
    }

    if (compare) {
      drawSeries([
        { t: 0, temp: -10 }, { t: 5, temp: 0 }, { t: 23, temp: 0 }, { t: 70, temp: 55 },
      ], '#1565C0')
      drawSeries([
        { t: 0, temp: 20 }, { t: 20, temp: 40 }, { t: 50, temp: 70 }, { t: 80, temp: 90 },
      ], '#FF6F00')
      ctx.font = '10px sans-serif'
      ctx.textAlign = 'left'
      ctx.fillStyle = '#1565C0'
      ctx.fillRect(gx + 12, gy + 12, 14, 3)
      ctx.fillText('冰（晶体）', gx + 31, gy + 16)
      ctx.fillStyle = '#FF6F00'
      ctx.fillRect(gx + 100, gy + 12, 14, 3)
      ctx.fillText('石蜡（非晶体）', gx + 119, gy + 16)
      return
    }

    if (s.data.length > 1) {
      drawSeries(s.data, info.isCrystal ? '#1565C0' : '#FF6F00')
    }

    if (info.isCrystal && s.data.length > 5) {
      const mp = info.meltPoint
      const plateau = s.data.filter(d => Math.abs(d.temp - mp) <= 0.2 && d.t > 3)
      if (plateau.length > 1) {
        const x0 = toX(plateau[0].t)
        const x1 = toX(plateau[plateau.length - 1].t)
        ctx.fillStyle = 'rgba(255,152,0,0.14)'
        ctx.fillRect(x0, toY(mp + 2), Math.max(x1 - x0, 2), toY(mp - 2) - toY(mp + 2))
        ctx.fillStyle = '#E65100'
        ctx.font = '10px sans-serif'
        ctx.textAlign = 'center'
        ctx.fillText('熔化平台：吸热不升温', (x0 + x1) / 2, toY(mp + 2) - 20)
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
  const info = meltInfo(s)
  const stepIndex = s.step
  if (tab === 2) {
    return (
      <SceneShell
        title="探究固体熔化特点"
        tab={tab}
        onTabChange={changeTab}
        onReset={resetAll}
        tab1Label="📊 实验演示"
        tab2Label="🔧 自己动手"
        handsOn={THERMAL_HANDS_ON.meltingCurve}
      >
        <NbMeltingLab />
      </SceneShell>
    )
  }
  return (
    <SceneShell
      title="探究固体熔化特点"
      tab={tab}
      onTabChange={changeTab}
      onReset={resetAll}
      tab1Label="📊 实验演示"
      tab2Label="🔧 自己动手"
    >
      <div className="mp-melt" style={{ ...styles.workspace, flexDirection: (compact ? rotated : narrow) ? 'column' : 'row' }}>
        <div className="mp-demo" style={{ ...styles.demoPane, ...(compact ? styles.demoPaneCompact : narrow ? styles.demoPaneNarrow : null) }}>
          <div style={styles.demoCol}>
            {(compact || narrow) && stepIndex !== 2 && (
              <div style={styles.matBar}>
                <button
                  type="button"
                  style={s.material === 'ice' ? styles.matOn : styles.matBtn}
                  onClick={() => chooseStep(0)}
                >
                  冰（晶体）
                </button>
                <button
                  type="button"
                  style={s.material === 'wax' ? styles.matOn : styles.matBtn}
                  onClick={() => chooseStep(1)}
                >
                  石蜡（非晶体）
                </button>
              </div>
            )}
            <canvas ref={canvasRef} style={styles.canvasFlex} />
          </div>
        </div>

        <aside className="scene-side" style={{ ...styles.side, ...(compact ? (rotated ? styles.sideDrawer : styles.sideCompactSide) : narrow ? styles.sideNarrow : null) }}>
          {(<div style={styles.sideScroll}>
              <div style={styles.panelHead}>
                <div>
                  <div style={styles.panelTitle}>🌡️ 固体熔化特点</div>
                  <div style={styles.panelSub}>水浴加热 · 冰 vs 石蜡</div>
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

              <Section title="实验结论" color="#E65100">
                <div>晶体熔化时持续吸热，但温度保持在熔点不变；非晶体熔化时温度持续上升，没有固定熔点。</div>
              </Section>

              {stepIndex !== 2 && (
                <div style={styles.liveCard}>
                  <div style={styles.liveItem}><span>温度</span><b style={{ color: '#E53935' }}>{s.temp.toFixed(1)} ℃</b></div>
                  <div style={styles.liveItem}><span>状态</span><b style={{ color: '#2E7D32' }}>{info.phase}</b></div>
                  <div style={styles.liveItem}><span>时间</span><b>{s.t.toFixed(1)} s</b></div>
                </div>
              )}

              {stepIndex !== 2 && (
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
              )}

            </div>

          )}
          <div style={{ ...styles.sideFooter, ...(compact && !rotated ? styles.sideFooterCompact : null) }}>
            {stepIndex === 2 ? (
                <div style={styles.hint}>对比视图：两条曲线已同时绘出，不需要加热。</div>
              ) : (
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
              )}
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
  demoPaneNarrow: {
    flex: '0 0 46%',
    height: '46%',
  },
  /* 手机：真横屏时画布与说明栏左右并排，画布占大头 */
  demoPaneCompact: {
    flex: '1 1 auto',
    height: 'auto',
    minHeight: 0,
    padding: 6,
  },
  canvas: {
    width: '100%',
    height: '100%',
    display: 'block',
    borderRadius: 12,
    background: '#F7FAFD',
    touchAction: 'none',
  },
  matPick: {
    position: 'absolute',
    left: 12,
    top: 8,
    display: 'flex',
    gap: 8,
    zIndex: 3,
  },
  demoCol: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    minHeight: 0,
  },
  matBar: {
    display: 'flex',
    gap: 8,
    padding: '0 0 6px',
    flex: '0 0 auto',
  },
  canvasFlex: {
    width: '100%',
    flex: '1 1 auto',
    minHeight: 0,
    display: 'block',
    borderRadius: 12,
    background: '#F7FAFD',
    touchAction: 'none',
  },
  matBtn: {
    padding: '5px 11px',
    fontSize: 12.5,
    borderRadius: 999,
    border: '1px solid rgba(47,42,38,0.22)',
    background: 'rgba(255,255,255,0.92)',
    color: '#37474F',
    fontWeight: 600,
  },
  matOn: {
    padding: '5px 11px',
    fontSize: 12.5,
    borderRadius: 999,
    border: '1px solid #2f6feb',
    background: '#e8f1ff',
    color: '#1b4fb0',
    fontWeight: 700,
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
  /* 手机真横屏：说明栏收到右侧 42%，画布保住左半边 */
  sideCompactSide: {
    width: '42%',
    flex: '0 0 42%',
    height: '100%',
    minHeight: 0,
    borderLeft: '1px solid #DDE5ED',
    borderTop: 'none',
    boxShadow: '-6px 0 18px rgba(38,50,56,0.04)',
  },
  /* 竖持手机（整页 rotate(90deg)）：说明栏改成底部抽屉，默认不占画布 */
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
  footerRow: {
    display: 'flex',
    gap: 7,
  },
  // 手机横屏：右下角浮着「⤢ 全览」，按钮行往上抬 46px 让开，不能压窄（压窄会竖排折行）
  sideFooterCompact: {
    paddingBottom: 54,
  },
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
  section: {
    borderTop: '1px solid #EEF2F6',
    padding: '6px 0 5px',
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: 0.4,
    marginBottom: 4,
  },
  sectionBody: {
    fontSize: 11.5,
    lineHeight: 1.65,
    color: '#455A64',
  },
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
  liveItem: {
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
    fontSize: 10,
    color: '#78909C',
  },
  controlRow: {
    display: 'flex',
    gap: 7,
    marginTop: 9,
    flexWrap: 'wrap',
  },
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
  lockedBtn: {
    flex: 1,
    border: '1px solid #E0E6EC',
    background: '#F5F7FA',
    color: '#90A4AE',
    borderRadius: 7,
    padding: '8px 10px',
    fontSize: 12,
    fontWeight: 700,
    cursor: 'not-allowed',
  },
  smallGhostBtn: {
    marginTop: 7,
    border: '1px solid #CFD8DC',
    background: '#fff',
    color: '#546E7A',
    borderRadius: 6,
    padding: '4px 8px',
    fontSize: 10.5,
    cursor: 'pointer',
  },
  buildProgress: {
    fontSize: 10.5,
    fontWeight: 700,
    color: '#1565C0',
    marginBottom: 5,
  },
  buildList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  buildRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    border: '1px dashed #DDE5ED',
    background: '#FAFCFE',
    borderRadius: 6,
    padding: '4px 7px',
    fontSize: 10.5,
    color: '#78909C',
  },
  buildRowOn: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    border: '1px solid #A5D6A7',
    background: '#F1F8E9',
    borderRadius: 6,
    padding: '4px 7px',
    fontSize: 10.5,
    color: '#2E7D32',
    fontWeight: 700,
  },
  buildDone: { color: '#2E7D32', fontSize: 10 },
  buildCurrent: { color: '#E65100', fontSize: 10, fontWeight: 700 },
  buildWaiting: { color: '#B0BEC5', fontSize: 10 },
  buildMsgBox: {
    marginTop: 6,
    background: '#FFF3E0',
    color: '#E65100',
    borderRadius: 6,
    padding: '5px 7px',
    fontSize: 10.5,
    lineHeight: 1.45,
  },
  subHead: {
    fontSize: 11,
    fontWeight: 800,
    color: '#37474F',
    margin: '10px 0 6px',
  },
  materialRow: { display: 'flex', gap: 7 },
  materialBtn: {
    flex: 1,
    border: '1px solid #CFD8DC',
    background: '#FAFCFE',
    color: '#546E7A',
    borderRadius: 7,
    padding: '7px 8px',
    fontSize: 11,
    cursor: 'pointer',
  },
  materialOn: {
    flex: 1,
    border: '1px solid #1E88E5',
    background: '#E3F2FD',
    color: '#0D47A1',
    borderRadius: 7,
    padding: '7px 8px',
    fontSize: 11,
    fontWeight: 700,
    cursor: 'pointer',
  },
  materialOnWax: {
    flex: 1,
    border: '1px solid #FB8C00',
    background: '#FFF3E0',
    color: '#E65100',
    borderRadius: 7,
    padding: '7px 8px',
    fontSize: 11,
    fontWeight: 700,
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
  answerRow: { display: 'flex', gap: 6, marginTop: 7, flexWrap: 'wrap' },
  answerBtn: {
    flex: '1 1 120px',
    border: '1px solid #CFD8DC',
    background: '#fff',
    color: '#455A64',
    borderRadius: 7,
    padding: '7px 8px',
    fontSize: 11,
    cursor: 'pointer',
  },
  answerOn: {
    flex: '1 1 120px',
    border: '1px solid #2E7D32',
    background: '#E8F5E9',
    color: '#1B5E20',
    borderRadius: 7,
    padding: '7px 8px',
    fontSize: 11,
    fontWeight: 700,
    cursor: 'pointer',
  },
  okBox: {
    marginTop: 8,
    background: '#E8F5E9',
    color: '#1B5E20',
    borderRadius: 6,
    padding: '8px 9px',
    fontSize: 11,
    lineHeight: 1.55,
  },
  badBox: {
    marginTop: 8,
    background: '#FFEBEE',
    color: '#B71C1C',
    borderRadius: 6,
    padding: '8px 9px',
    fontSize: 11,
    lineHeight: 1.55,
  },
}

