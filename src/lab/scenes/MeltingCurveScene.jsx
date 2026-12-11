import { useState, useRef, useEffect } from 'react'
import SceneShell from '../ui/SceneShell'
import NbMeltingLab from './NbMeltingLab'
import { THERMAL_LESSONS, THERMAL_HANDS_ON } from './thermalLessons'

const LESSON = THERMAL_LESSONS.meltingCurve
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
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && window.innerWidth < 860)
  const [, forceUpdate] = useState(0)
  const [, setUiTick] = useState(0)
  const lastUi = useRef(0)

  useEffect(() => {
    const onResize = () => setNarrow(window.innerWidth < 860)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const R = {
      canvas,
      ctx: canvas.getContext('2d'),
      W: 0,
      H: 0,
      resize() {
        const width = canvas.clientWidth
        const height = canvas.clientHeight
        if (!width || !height) return
        canvas.width = width * devicePixelRatio
        canvas.height = height * devicePixelRatio
        this.ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0)
        this.W = width
        this.H = height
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
    const wide = W >= 760
    const compare = s.tab === 1 && s.step === 2

    if (wide) {
      const cx = s.tab === 2 ? Math.max(260, W * 0.22) : W * 0.2
      drawApparatus(ctx, cx, H * 0.5, s, info, compare)
      const gx = s.tab === 2 ? Math.max(W * 0.39, cx + 155) : W * 0.39
      const gy = 22
      drawCurve(ctx, gx, gy, W - gx - 24, H - 44, s, info, compare)
    } else {
      drawApparatus(ctx, W * 0.5, H * 0.23, s, info, compare)
      const gy = H * 0.47
      drawCurve(ctx, 20, gy, W - 40, H - gy - 20, s, info, compare)
    }
  }

  function drawApparatus(ctx, cx, cy, s, info, compare) {
    const bw = 122
    const bh = 112
    const sc = 1.35
    const placed = s.buildPlaced || {}
    const legacy = s.tab !== 2
    const hotBath = legacy || !!placed.beakerHot
    const coldBath = !legacy && !!placed.beakerCold

    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(sc, sc)
    ctx.translate(-cx, -cy)

    ctx.save()
    ctx.shadowColor = 'rgba(38, 50, 56, 0.08)'
    ctx.shadowBlur = 12
    ctx.fillStyle = 'rgba(255,255,255,0.78)'
    ctx.strokeStyle = '#CFD8DC'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.roundRect(cx - bw / 2 - 18, cy - bh / 2 - 24, bw + 36, bh + 76, 12)
    ctx.fill()
    ctx.stroke()
    ctx.restore()

    // 铁架台：底座、立杆和横杆，位于烧杯后方
    ctx.fillStyle = '#90A4AE'
    ctx.strokeStyle = '#78909C'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.roundRect(cx - 100, cy + bh / 2 + 48, 132, 8, 3)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#78909C'
    ctx.fillRect(cx - 92, cy - bh / 2 - 30, 7, bh + 76)
    ctx.fillRect(cx - 92, cy - bh / 2 - 30, 78, 6)
    ctx.fillRect(cx - 17, cy - bh / 2 - 27, 4, 13)
    ctx.fillStyle = '#B0BEC5'
    ctx.fillRect(cx - 88, cy - 18, 34, 5)

    ctx.fillStyle = 'rgba(200,230,255,0.4)'
    ctx.strokeStyle = '#90A4AE'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.roundRect(cx - bw / 2, cy - bh / 2, bw, bh, [4, 4, 12, 12])
    ctx.fill()
    ctx.stroke()

    ctx.fillStyle = hotBath ? 'rgba(255,183,77,0.2)' : 'rgba(66,165,245,0.22)'
    ctx.fillRect(cx - bw / 2 + 4, cy - bh / 2 + 14, bw - 8, bh - 18)
    if (coldBath) {
      ctx.fillStyle = 'rgba(225,245,254,0.9)'
      ctx.beginPath()
      ctx.arc(cx - 30, cy + 30, 7, 0, Math.PI * 2)
      ctx.arc(cx + 20, cy + 36, 6, 0, Math.PI * 2)
      ctx.fill()
    }
    if (hotBath) {
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'
      ctx.lineWidth = 1
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath()
        ctx.moveTo(cx + i * 22, cy - bh / 2 - 6)
        ctx.quadraticCurveTo(cx + i * 22 + 6, cy - bh / 2 - 16, cx + i * 22, cy - bh / 2 - 24)
        ctx.stroke()
      }
    }

    if (!legacy && placed.mesh) {
      ctx.fillStyle = '#CFD8DC'
      ctx.strokeStyle = '#78909C'
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.roundRect(cx - 62, cy + bh / 2 + 2, 124, 6, 2)
      ctx.fill()
      ctx.stroke()
      ctx.strokeStyle = '#90A4AE'
      for (let i = -6; i <= 6; i++) {
        ctx.beginPath()
        ctx.moveTo(cx + i * 9, cy + bh / 2 + 2)
        ctx.lineTo(cx + i * 9, cy + bh / 2 + 8)
        ctx.stroke()
      }
    }

    // 酒精灯灯体与灯芯
    ctx.fillStyle = '#FFE0B2'
    ctx.strokeStyle = '#FB8C00'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.roundRect(cx - 18, cy + bh / 2 + 2, 36, 24, 5)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#FFB74D'
    ctx.fillRect(cx - 5, cy + bh / 2 - 6, 10, 8)

    if (s.heating) {      ctx.fillStyle = '#FF9800'
      ctx.beginPath()
      ctx.moveTo(cx - 15, cy + bh / 2 + 8)
      ctx.lineTo(cx, cy + bh / 2 - 14)
      ctx.lineTo(cx + 15, cy + bh / 2 + 8)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#FFEB3B'
      ctx.beginPath()
      ctx.moveTo(cx - 8, cy + bh / 2 + 8)
      ctx.lineTo(cx, cy + bh / 2 - 7)
      ctx.lineTo(cx + 8, cy + bh / 2 + 8)
      ctx.closePath()
      ctx.fill()
    }

    const tx = cx
    const ty = cy - 16
    ctx.fillStyle = 'rgba(255,255,255,0.78)'
    ctx.strokeStyle = '#78909C'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.roundRect(tx - 18, ty - 46, 36, 70, [3, 3, 9, 9])
    ctx.fill()
    ctx.stroke()

    const fillH = 46 * Math.max(0.18, Math.min(1, (s.temp + 10) / 60))
    if (info.isCrystal) {
      ctx.fillStyle = s.temp < 0 ? 'rgba(180,220,255,0.9)' : 'rgba(66,165,245,0.5)'
      ctx.fillRect(tx - 15, ty - 43, 30, fillH)
      if (s.temp < 0) {
        ctx.fillStyle = '#fff'
        ctx.font = '10px sans-serif'
        ctx.textAlign = 'center'
        ctx.fillText('❄', tx, ty - 25)
      }
    } else {
      ctx.fillStyle = s.temp < 40 ? '#FFF9C4' : s.temp < 70 ? '#FFE082' : '#FFB74D'
      ctx.fillRect(tx - 15, ty - 43, 30, fillH)
    }

    if (info.isCrystal && !s.melted && s.temp >= info.meltPoint - 0.5) {
      ctx.fillStyle = 'rgba(255,255,255,0.9)'
      ctx.strokeStyle = 'rgba(120,144,156,0.5)'
      ctx.lineWidth = 0.8
      ;[[-7, 5], [5, 12], [-3, 22]].forEach(([dx, dy]) => {
        ctx.beginPath()
        ctx.arc(tx + dx, ty + dy, 4.2, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
      })
    }

    const thx = tx + 29
    if (legacy || placed.thermometer) {
      ctx.strokeStyle = '#546E7A'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(thx, ty - 48)
      ctx.lineTo(thx, ty + 16)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(thx, ty + 19, 5, 0, Math.PI * 2)
      ctx.stroke()
      const riseH = Math.max(0, Math.min(1, (s.temp + 10) / 60)) * 52
      ctx.fillStyle = '#E53935'
      ctx.fillRect(thx - 2, ty + 16 - riseH, 4, riseH)
      ctx.beginPath()
      ctx.arc(thx, ty + 19, 3.5, 0, Math.PI * 2)
      ctx.fill()
    }

    if (!legacy && placed.sensor) {
      const sx = tx + 66
      ctx.fillStyle = '#E3F2FD'
      ctx.strokeStyle = '#1E88E5'
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.roundRect(sx - 23, ty - 42, 46, 30, 4)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#0D47A1'
      ctx.font = 'bold 8px monospace'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(`${s.temp.toFixed(1)}℃`, sx, ty - 27)
      ctx.strokeStyle = '#1E88E5'
      ctx.beginPath()
      ctx.moveTo(sx, ty - 12)
      ctx.lineTo(sx, ty + 26)
      ctx.stroke()
    }

    if (!legacy && placed.cardboard) {
      ctx.fillStyle = '#D7CCC8'
      ctx.strokeStyle = '#8D6E63'
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.roundRect(cx - 70, cy - bh / 2 - 28, 140, 7, 3)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#fff'
      ctx.beginPath()
      ctx.arc(cx, cy - bh / 2 - 24, 4, 0, Math.PI * 2)
      ctx.fill()
    }

    if (!legacy && placed.stopwatch) {
      const sx = cx - 158
      const sy = cy - 48
      ctx.fillStyle = '#FFFDE7'
      ctx.strokeStyle = '#90A4AE'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(sx, sy, 23, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#546E7A'
      ctx.fillRect(sx - 9, sy - 9, 18, 3)
      ctx.fillRect(sx - 1.5, sy - 21, 3, 14)
      ctx.fillStyle = '#37474F'
      ctx.font = 'bold 8px monospace'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(s.t.toFixed(1), sx, sy + 9)
    }

    if (!legacy && placed.burningDish) {
      const bx = cx + 92
      const by = cy + 96
      ctx.fillStyle = '#CFD8DC'
      ctx.strokeStyle = '#78909C'
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.ellipse(bx, by, 25, 9, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = 'rgba(120,144,156,0.22)'
      ctx.beginPath()
      ctx.ellipse(bx, by - 2, 17, 5, 0, 0, Math.PI * 2)
      ctx.fill()
    }

    if (!legacy && placed.match) {
      const mx = cx - 166
      const my = cy + 118
      ctx.fillStyle = '#FFE0B2'
      ctx.strokeStyle = '#A1887F'
      ctx.lineWidth = 1.1
      ctx.beginPath()
      ctx.roundRect(mx - 22, my - 8, 44, 16, 3)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#E53935'
      ctx.fillRect(mx + 4, my - 16, 3, 10)
    }

    if (!legacy && placed.stirrer) {
      ctx.strokeStyle = '#90A4AE'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(tx - 12, ty + 34)
      ctx.lineTo(tx + 14, ty - 66)
      ctx.stroke()
    }

    ctx.fillStyle = '#37474F'
    ctx.font = 'bold 11px sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'top'
    const labelX = legacy || placed.thermometer ? thx : tx + 66
    ctx.fillText(s.temp.toFixed(1) + ' ℃', labelX, ty - 64)
    ctx.fillStyle = '#455A64'
    ctx.font = '10px sans-serif'
    const materialLabel = compare ? '冰 vs 石蜡' : s.material === 'ice' ? '冰（晶体）' : s.material === 'hypo' ? '海波（晶体）' : '石蜡（非晶体）'
    ctx.fillText(materialLabel, cx, cy - bh / 2 - 46)
    if (compare) {
      ctx.fillStyle = '#E65100'
      ctx.font = 'bold 10px sans-serif'
      ctx.fillText('对比：冰有 0 ℃ 平台，石蜡没有', cx, cy + bh / 2 + 44)
    } else if (info.isCrystal && s.temp >= -0.5 && s.temp <= 0.5 && s.melted === false && s.t > 3) {
      ctx.fillStyle = '#E53935'
      ctx.font = 'bold 10px sans-serif'
      ctx.fillText('熔化中：吸热，但温度不变', cx, cy + bh / 2 + 44)
    }
    ctx.textBaseline = 'alphabetic'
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
      <div className="mp-melt" style={{ ...styles.workspace, flexDirection: narrow ? 'column' : 'row' }}>
        <div className="mp-demo" style={{ ...styles.demoPane, ...(narrow ? styles.demoPaneNarrow : null) }}>
          <canvas ref={canvasRef} style={styles.canvas} />
        </div>

        <aside className="scene-side" style={{ ...styles.side, ...(narrow ? styles.sideNarrow : null) }}>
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
          <div style={styles.sideFooter}>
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
    background: '#F7FAFD',
  },
  demoPane: {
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
  canvas: {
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

