import { useState, useRef, useEffect } from 'react'
import SceneShell from '../ui/SceneShell'
import { useCompactUI } from '../utils/compactUI'
import { THERMAL_LESSONS, THERMAL_HANDS_ON } from './thermalLessons'
import NbThermoLab from './NbThermoLab'

/**
 * ThermometerScene — 用常见温度计测量温度
 *
 * ① 量程分度值 — 先认清量程（-10~110 ℃）和分度值（1 ℃）
 * ② 放对位置  — 玻璃泡全部浸入液体，不碰杯壁、不碰杯底
 * ③ 平视读数  — 视线与液柱上表面相平（俯视偏大、仰视偏小）
 *
 * 装置沿用「熔化 / 沸腾」那套手绘墨线 + 略俯视偏右透视。
 */
const LESSON = THERMAL_LESSONS.thermometer
const DESIGN_H = 360
const STEPS = [{ short: '① 量程分度值' }, { short: '② 放对位置' }, { short: '③ 平视读数' }]

const STEP_GUIDE = {
  0: ['观察温度计的刻度和单位（℃）。', '量程：-10 ℃ ~ 110 ℃，被测温度不能超过量程。', '分度值：相邻两小格代表 1 ℃。', '读数前先确认 0 ℃ 的位置。'],
  1: ['玻璃泡要全部浸入水中，不能只泡一半。', '玻璃泡不能碰烧杯壁，也不能碰杯底。', '位置不对时示数偏高或偏低，甚至不随水温变化。', '调好位置后稍等一会儿，让示数稳定。'],
  2: ['读数时温度计不能离开液体（体温计除外）。', '视线要与液柱上表面相平。', '俯视读数偏大，仰视读数偏小。', '本温度计分度值 1 ℃，读数记到 1 ℃。'],
}

const STEP_NOTES = {
  0: ['温度计上的“℃”是摄氏温度的单位。', '量程太小会胀破玻璃泡；量程太大读数不精确。', '冰盐混合物约 −10 ℃，正好用到量程下限。'],
  1: ['玻璃泡与被测液体充分接触，示数才等于液体温度。', '碰壁读到的是杯壁温度，碰底读到的是杯底温度。'],
  2: ['正确读数 = 液柱上表面所对刻度 + 一位估读。'],
}

const STEP_CAPTION = {
  0: '放大镜里：相邻两小格 = 1 ℃，量程 −10 ℃ ~ 110 ℃',
  1: '玻璃泡全部浸入、不碰杯壁、不碰杯底，示数才等于水温',
  2: '视线与液柱上表面相平，读数才准',
}

/* 五种被测物：20/45/60 ℃ 的常温水、0 ℃ 冰水混合物、−10 ℃ 冰盐混合物 */
const WATER = {
  cold: { t: 20, label: '冷水 20 ℃', top: '#d3f1fd', bot: '#8bd2ec', ice: 0 },
  warm: { t: 45, label: '温水 45 ℃', top: '#cdeefb', bot: '#84cce8', ice: 0 },
  hot: { t: 60, label: '热水 60 ℃', top: '#e0f2f8', bot: '#7dc2e0', ice: 0 },
  iceWater: { t: 0, label: '冰水 0 ℃', top: '#eaf8ff', bot: '#bfe4f6', ice: 3 },
  saltIce: { t: -10, label: '冰盐 −10 ℃', top: '#edf3f6', bot: '#c3d9e3', ice: 3 },
}

const INK = '#2f2a26'
const DEP = { x: 10, y: 6.5 }
const BK = { halfW: 46, rimY: -30, ryRim: 11, bottomY: 60, ryBot: 7, waterY: 2, ryWater: 9 }
const TOP_BAR_Y = -142
const PIVOT = TOP_BAR_Y + 9
const BULB_Y = 46
const GLASS_TOP = -154

const PLACE = {
  ok: { dx: 0, dy: 0, tilt: 0, ok: true, label: '玻璃泡全部浸入，不碰壁不碰底' },
  wall: { dx: 0, dy: 0, tilt: 0.2, ok: false, label: '玻璃泡碰到杯壁了' },
  bottom: { dx: 0, dy: 12, tilt: 0, ok: false, label: '玻璃泡碰到杯底了' },
  air: { dx: 0, dy: -36, tilt: 0, ok: false, label: '玻璃泡露出水面了' },
}
const SIGHT = { level: 0, down: 2, up: -2 }

export default function ThermometerScene() {
  const canvasRef = useRef(null)
  const animRef = useRef(null)
  const S = useRef({
    tab: 1,
    step: 0,
    waterTemp: 45,
    waterKind: 'warm',
    placement: 'ok',
    sight: 'level',
    reading: 22,
  })

  const [tab, setTab] = useState(1)
  const compact = useCompactUI()
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-height: 560px), (max-width: 700px)').matches)
  const [, forceUpdate] = useState(0)
  const [, setUiTick] = useState(0)
  const lastUi = useRef(0)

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
    const loop = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      const s = S.current
      const target = targetOf(s)
      if (Math.abs(s.reading - target) > 0.05) {
        s.reading += (target - s.reading) * Math.min(1, 0.85 * dt)
      } else {
        s.reading = target
      }
      R.render()
      if (now - lastUi.current > 200) {
        lastUi.current = now
        setUiTick(v => v + 1)
      }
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

  function targetOf(s) {
    const p = PLACE[s.placement]
    if (!p.ok) {
      if (s.placement === 'wall') return s.waterTemp - 3
      if (s.placement === 'bottom') return s.waterTemp + 4
      return 22
    }
    return s.waterTemp
  }

  function shownValue(s) {
    return targetOf(s) + SIGHT[s.sight]
  }

  function changeTab(next) {
    const s = S.current
    s.tab = next
    if (next === 1) {
      s.step = 0
      s.placement = 'ok'
      s.sight = 'level'
      s.reading = 22
    }
    setTab(next)
    forceUpdate(v => v + 1)
  }

  function resetAll() {
    const s = S.current
    if (s.tab === 2) {
      document.dispatchEvent(new CustomEvent('nb-thermo-reset'))
      return
    }
    s.step = 0
    s.waterTemp = 45
    s.waterKind = 'warm'
    s.placement = 'ok'
    s.sight = 'level'
    s.reading = 22
    forceUpdate(v => v + 1)
  }

  function chooseStep(index) {
    const s = S.current
    s.step = index
    s.placement = 'ok'
    s.sight = 'level'
    forceUpdate(v => v + 1)
  }

  function setWater(kind) {
    const s = S.current
    s.waterKind = kind
    s.waterTemp = WATER[kind].t
    forceUpdate(v => v + 1)
  }

  function setPlacement(p) {
    S.current.placement = p
    forceUpdate(v => v + 1)
  }

  function setSight(v) {
    S.current.sight = v
    forceUpdate(v => v + 1)
  }

  /* ---------- 几何 ---------- */
  function geomOf(s) {
    const p = PLACE[s.placement]
    const ang = p.tilt || 0
    const bulbY0 = BULB_Y + p.dy
    return {
      ang,
      bulbX: Math.sin(ang) * (bulbY0 - PIVOT),
      bulbY: PIVOT + Math.cos(ang) * (bulbY0 - PIVOT),
      bulbY0,
      dy: p.dy,
    }
  }

  function columnTopY(s, g) {
    const v = Math.max(-10, Math.min(110, s.reading))
    const colBottom = GLASS_BOT_R + g.dy
    const span = colBottom - 8 - (GLASS_TOP + 12)
    return colBottom - 8 - ((v + 10) / 120) * span
  }

  /* ---------- 画 ---------- */
  function render(R) {
    const { ctx, W, H } = R
    if (!W || !H) return
    ctx.clearRect(0, 0, W, H)
    ctx.fillStyle = '#F7FAFD'
    ctx.fillRect(0, 0, W, H)

    const s = S.current
    const wide = W >= 620 && H >= 300
    let sc, cx, cy
    if (wide) {
      sc = Math.min((H - 40) / 250, 1.9)
      cx = W * 0.38
      cy = H / 2 + 28 * sc
    } else {
      sc = Math.max(0.6, Math.min((H - 26) / 250, (W * 0.9) / 300))
      cx = W / 2
      cy = H / 2 + 26 * sc
    }

    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(sc, sc)
    drawTable(ctx)
    drawStand(ctx)
    drawBeaker(ctx, s)
    drawThermometer(ctx, s)
    drawStepOverlay(ctx, s)
    ctx.restore()

    drawCaption(ctx, W, H, s)
  }

  function inkStroke(ctx, w = 2) {
    ctx.strokeStyle = INK
    ctx.lineWidth = w
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
  }

  function drawTable(ctx) {
    // 台面（横向铺满画布）
    const x0 = -700
    const x1 = 700
    ctx.beginPath()
    ctx.rect(x0, 78, x1 - x0, 10)
    ctx.fillStyle = '#efe8da'
    ctx.fill()
    inkStroke(ctx, 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.rect(x0, 88, x1 - x0, 11)
    ctx.fillStyle = '#ddd2be'
    ctx.fill()
    inkStroke(ctx, 1.6)
    ctx.stroke()
  }

  function drawStand(ctx) {
    const bx0 = -150
    const bx1 = 42
    const by = 62
    const bh = 16

    ctx.beginPath()
    ctx.moveTo(bx0, by)
    ctx.lineTo(bx1, by)
    ctx.lineTo(bx1 + DEP.x, by - DEP.y)
    ctx.lineTo(bx0 + DEP.x, by - DEP.y)
    ctx.closePath()
    ctx.fillStyle = '#b2a89a'
    ctx.fill()
    inkStroke(ctx, 2.1)
    ctx.stroke()

    ctx.beginPath()
    ctx.rect(bx0, by, bx1 - bx0, bh)
    ctx.fillStyle = '#5f574f'
    ctx.fill()
    inkStroke(ctx, 2.3)
    ctx.stroke()

    ctx.beginPath()
    ctx.moveTo(bx1, by)
    ctx.lineTo(bx1 + DEP.x, by - DEP.y)
    ctx.lineTo(bx1 + DEP.x, by - DEP.y + bh)
    ctx.lineTo(bx1, by + bh)
    ctx.closePath()
    ctx.fillStyle = '#4a433c'
    ctx.fill()
    inkStroke(ctx, 1.9)
    ctx.stroke()

    // 立杆
    const rod = ctx.createLinearGradient(-146, 0, -128, 0)
    rod.addColorStop(0, '#9ba2a9')
    rod.addColorStop(0.35, '#f4f7f9')
    rod.addColorStop(1, '#848b92')
    ctx.beginPath()
    ctx.roundRect(-146, TOP_BAR_Y + 6, 17, 62 - TOP_BAR_Y, 3)
    ctx.fillStyle = rod
    ctx.fill()
    inkStroke(ctx, 2.1)
    ctx.stroke()

    // 上横杆
    ctx.beginPath()
    ctx.moveTo(-140, TOP_BAR_Y)
    ctx.lineTo(16, TOP_BAR_Y)
    ctx.lineTo(16 + DEP.x, TOP_BAR_Y - DEP.y)
    ctx.lineTo(-140 + DEP.x, TOP_BAR_Y - DEP.y)
    ctx.closePath()
    ctx.fillStyle = '#e3e8ec'
    ctx.fill()
    inkStroke(ctx, 1.9)
    ctx.stroke()
    ctx.beginPath()
    ctx.rect(-140, TOP_BAR_Y, 156, 7)
    ctx.fillStyle = '#b7bfc5'
    ctx.fill()
    inkStroke(ctx, 2.1)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(16, TOP_BAR_Y)
    ctx.lineTo(16 + DEP.x, TOP_BAR_Y - DEP.y)
    ctx.lineTo(16 + DEP.x, TOP_BAR_Y - DEP.y + 7)
    ctx.lineTo(16, TOP_BAR_Y + 7)
    ctx.closePath()
    ctx.fillStyle = '#8d949b'
    ctx.fill()
    inkStroke(ctx, 1.5)
    ctx.stroke()

    // 夹头主体（温度计从中穿过，前爪在 drawThermometer 之后再补）
    ctx.beginPath()
    ctx.roundRect(-12, TOP_BAR_Y - 4, 24, 14, 4)
    const g = ctx.createLinearGradient(-12, 0, 12, 0)
    g.addColorStop(0, '#c2c8ce')
    g.addColorStop(0.45, '#eef3f6')
    g.addColorStop(1, '#a6aeb5')
    ctx.fillStyle = g
    ctx.fill()
    inkStroke(ctx, 2.1)
    ctx.stroke()
  }

  function drawBeaker(ctx, s) {
    const { halfW, rimY, ryRim, bottomY, ryBot, waterY, ryWater } = BK

    // 水
    ctx.beginPath()
    ctx.moveTo(-halfW, waterY)
    ctx.lineTo(-halfW, bottomY)
    ctx.quadraticCurveTo(0, bottomY + ryBot * 2, halfW, bottomY)
    ctx.lineTo(halfW, waterY)
    ctx.ellipse(0, waterY, halfW, ryWater, 0, 0, Math.PI, true)
    ctx.closePath()
    const wk = WATER[s.waterKind] || WATER.warm
    const water = ctx.createLinearGradient(0, waterY, 0, bottomY + ryBot * 2)
    water.addColorStop(0, wk.top)
    water.addColorStop(1, wk.bot)
    ctx.fillStyle = water
    ctx.fill()
    ctx.strokeStyle = 'rgba(60,120,150,0.5)'
    ctx.lineWidth = 1.2
    ctx.stroke()

    // 冰水 / 冰盐混合物：水面上浮着碎冰（画在水面之后，别被水面高光盖住）
    // 水面
    ctx.beginPath()
    ctx.ellipse(0, waterY, halfW, ryWater, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255,255,255,0.45)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(60,120,150,0.6)'
    ctx.lineWidth = 1.3
    ctx.stroke()

    if (wk.ice) {
      drawIce(ctx, wk.ice, s.waterKind === 'saltIce')
    }

    // 温度计管身（在水之后、玻璃之前 → 读作“插在杯里”）
    drawThermometerBody(ctx, s)

    // 杯体
    ctx.beginPath()
    ctx.moveTo(-halfW, rimY)
    ctx.lineTo(-halfW, bottomY)
    ctx.quadraticCurveTo(0, bottomY + ryBot * 2, halfW, bottomY)
    ctx.lineTo(halfW, rimY)
    ctx.closePath()
    ctx.fillStyle = 'rgba(255,255,255,0.14)'
    ctx.fill()
    inkStroke(ctx, 2.3)
    ctx.stroke()

    // 杯口
    ctx.beginPath()
    ctx.ellipse(0, rimY, halfW, ryRim, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255,255,255,0.32)'
    ctx.fill()
    inkStroke(ctx, 2.1)
    ctx.stroke()

    // 杯壁刻度
    ctx.strokeStyle = 'rgba(70,110,135,0.5)'
    ctx.lineWidth = 1
    for (let i = 0; i < 3; i++) {
      const y = 14 + i * 12
      ctx.beginPath()
      ctx.moveTo(halfW - 17, y)
      ctx.lineTo(halfW - 4, y)
      ctx.stroke()
    }

    // 高光
    ctx.beginPath()
    ctx.moveTo(-halfW + 9, rimY + 12)
    ctx.lineTo(-halfW + 5, bottomY - 12)
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'
    ctx.lineWidth = 3.4
    ctx.stroke()
  }

  function drawIce(ctx, count, salty) {
    const chips = [
      { x: -30, y: -1, w: 17, h: 10, r: -0.25 },
      { x: -6, y: -6, w: 14, h: 9, r: 0.32 },
      { x: 20, y: 0, w: 19, h: 11, r: -0.12 },
      { x: 34, y: -8, w: 12, h: 8, r: 0.2 },
    ].slice(0, count)
    chips.forEach((c, i) => {
      ctx.save()
      ctx.translate(c.x, c.y)
      ctx.rotate(c.r)
      ctx.beginPath()
      ctx.roundRect(-c.w / 2, -c.h / 2, c.w, c.h, 3)
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.95)' : 'rgba(238,250,255,0.95)'
      ctx.fill()
      ctx.strokeStyle = salty ? 'rgba(130,160,175,0.9)' : 'rgba(120,175,200,0.9)'
      ctx.lineWidth = 1.1
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(-c.w / 2 + 2.5, -c.h / 2 + 3)
      ctx.lineTo(-c.w / 2 + c.w * 0.45, -c.h / 2 + 3)
      ctx.strokeStyle = 'rgba(255,255,255,0.95)'
      ctx.lineWidth = 1.4
      ctx.stroke()
      ctx.restore()
    })
    if (salty) {
      // 盐粒
      ctx.fillStyle = 'rgba(255,255,255,0.9)'
      ;[[-14, 12], [8, 16], [28, 12], [-2, 24]].forEach(([x, y]) => {
        ctx.beginPath()
        ctx.arc(x, y, 1.2, 0, Math.PI * 2)
        ctx.fill()
      })
    }
  }

  function drawThermometerBody(ctx, s) {
    const g = geomOf(s)
    const yBot = GLASS_BOT_R + g.dy
    ctx.save()
    ctx.translate(0, PIVOT)
    ctx.rotate(g.ang)
    ctx.translate(0, -PIVOT)

    // 管身
    ctx.beginPath()
    ctx.roundRect(-5.4, GLASS_TOP, 10.8, yBot - GLASS_TOP + 3, 4.6)
    ctx.fillStyle = 'rgba(255,255,255,0.97)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(47,42,38,0.9)'
    ctx.lineWidth = 1.7
    ctx.stroke()

    // 玻璃泡
    ctx.beginPath()
    ctx.arc(0, yBot, 7.2, 0, Math.PI * 2)
    ctx.fillStyle = '#e23b34'
    ctx.fill()
    ctx.strokeStyle = '#b3241f'
    ctx.lineWidth = 1.2
    ctx.stroke()

    // 液柱
    const colTop = columnTopY(s, g)
    ctx.beginPath()
    ctx.roundRect(-2.2, colTop, 4.4, yBot - colTop + 2, 2.2)
    ctx.fillStyle = '#e23b34'
    ctx.fill()

    // 刻度（右侧）
    const span = yBot - 8 - (GLASS_TOP + 12)
    ctx.strokeStyle = 'rgba(47,42,38,0.7)'
    ctx.lineWidth = 0.85
    for (let val = 0; val <= 110; val += 2) {
      const yy = yBot - 8 - ((val + 10) / 120) * span
      if (yy < GLASS_TOP + 10) break
      const major = val % 20 === 0
      ctx.beginPath()
      ctx.moveTo(5.4, yy)
      ctx.lineTo(5.4 + (major ? 7.5 : 4.2), yy)
      ctx.stroke()
    }
    ctx.fillStyle = 'rgba(47,42,38,0.88)'
    ctx.font = '600 6.6px "Microsoft YaHei", sans-serif'
    ctx.textAlign = 'left'
    for (let val = 0; val <= 100; val += 20) {
      const yy = yBot - 8 - ((val + 10) / 120) * span
      if (yy < GLASS_TOP + 10) break
      ctx.fillText(String(val), 14, yy + 2.3)
    }
    ctx.restore()
  }

  function drawThermometer(ctx, s) {
    drawThermometerBody(ctx, s)
    // 夹头前爪压住管身（只画近侧半边）
    const g = geomOf(s)
    ctx.save()
    ctx.beginPath()
    ctx.ellipse(0, PIVOT + 3, 11, 5.4, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(226,232,237,0.55)'
    ctx.fill()
    inkStroke(ctx, 2.6)
    ctx.stroke()
    ctx.restore()
    return g
  }

  /* ---------- 步骤图注 ---------- */
  function drawStepOverlay(ctx, s) {
    if (s.step === 0) drawZoomLens(ctx, s)
    else if (s.step === 1) drawPlacementMark(ctx, s)
    else drawSight(ctx, s)
  }

  function drawZoomLens(ctx, s) {
    const g = geomOf(s)
    const cxL = g.bulbX + 104
    const cyL = -74
    const r = 33

    ctx.save()
    ctx.beginPath()
    ctx.arc(cxL, cyL, r, 0, Math.PI * 2)
    ctx.fillStyle = '#ffffff'
    ctx.fill()
    ctx.save()
    ctx.clip()
    ctx.strokeStyle = 'rgba(47,42,38,0.85)'
    ctx.lineWidth = 1.15
    for (let i = 0; i <= 9; i++) {
      const yy = cyL - 22 + i * 5.2
      const major = i % 5 === 0
      ctx.beginPath()
      ctx.moveTo(cxL - 9, yy)
      ctx.lineTo(cxL + (major ? 9 : 4), yy)
      ctx.stroke()
    }
    ctx.fillStyle = '#e23b34'
    ctx.fillRect(cxL - 13, cyL - 3, 4.6, 26)
    ctx.restore()

    ctx.beginPath()
    ctx.arc(cxL, cyL, r, 0, Math.PI * 2)
    ctx.strokeStyle = '#5c6b73'
    ctx.lineWidth = 3.2
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(cxL, cyL, r + 3.6, 0, Math.PI * 2)
    inkStroke(ctx, 1.8)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(16, cyL + 14)
    ctx.lineTo(cxL - r * 0.9, cyL + 20)
    ctx.strokeStyle = 'rgba(47,42,38,0.45)'
    ctx.lineWidth = 1
    ctx.setLineDash([3, 3])
    ctx.stroke()
    ctx.setLineDash([])
    ctx.restore()

    ctx.fillStyle = '#1b3b4a'
    ctx.font = '700 10.5px "Microsoft YaHei", sans-serif'
    ctx.textAlign = 'left'
    ctx.fillText('1 小格 = 1 ℃', cxL + r + 12, cyL - 4)
    ctx.fillStyle = '#546e7a'
    ctx.font = '600 9px "Microsoft YaHei", sans-serif'
    ctx.fillText('量程 -10 ℃ ~ 110 ℃', cxL + r + 12, cyL + 9)
  }

  function drawPlacementMark(ctx, s) {
    const g = geomOf(s)
    const p = PLACE[s.placement]
    const ok = p.ok

    ctx.beginPath()
    ctx.arc(g.bulbX, g.bulbY, 14, 0, Math.PI * 2)
    ctx.strokeStyle = ok ? 'rgba(46,125,50,0.95)' : 'rgba(198,40,40,0.95)'
    ctx.lineWidth = 1.8
    ctx.setLineDash([3.5, 3.5])
    ctx.stroke()
    ctx.setLineDash([])

    const bx = g.bulbX - 27
    const by = g.bulbY - 17
    ctx.beginPath()
    ctx.arc(bx, by, 9, 0, Math.PI * 2)
    ctx.fillStyle = ok ? '#2e7d32' : '#c62828'
    ctx.fill()
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 2.1
    ctx.beginPath()
    if (ok) {
      ctx.moveTo(bx - 4.2, by)
      ctx.lineTo(bx - 1, by + 3.6)
      ctx.lineTo(bx + 4.6, by - 3.8)
    } else {
      ctx.moveTo(bx - 3.8, by - 3.8)
      ctx.lineTo(bx + 3.8, by + 3.8)
      ctx.moveTo(bx + 3.8, by - 3.8)
      ctx.lineTo(bx - 3.8, by + 3.8)
    }
    ctx.stroke()
  }

  function drawSight(ctx, s) {
    const g = geomOf(s)
    const lineY = columnTopY(s, g)
    const tubeX = g.bulbX

    const eyeY = s.sight === 'level' ? lineY : s.sight === 'down' ? lineY - 46 : lineY + 46
    const eyeX = tubeX + 88

    // 液面延长线（与眼睛同高时这条线就是“视线与液面相平”）
    ctx.beginPath()
    ctx.moveTo(eyeX - 14, eyeY)
    ctx.lineTo(tubeX + 6, lineY)
    ctx.strokeStyle = 'rgba(21,101,192,0.92)'
    ctx.lineWidth = 1.7
    ctx.setLineDash([6, 3.5])
    ctx.stroke()
    ctx.setLineDash([])

    // 液面延长线
    ctx.beginPath()
    ctx.moveTo(tubeX + 5, lineY)
    ctx.lineTo(eyeX - 16, lineY)
    ctx.strokeStyle = s.sight === 'level' ? 'rgba(21,101,192,0.55)' : 'rgba(198,40,40,0.42)'
    ctx.lineWidth = 1
    ctx.stroke()

    // 眼睛
    ctx.beginPath()
    ctx.moveTo(eyeX, eyeY - 7.5)
    ctx.quadraticCurveTo(eyeX + 12, eyeY, eyeX, eyeY + 7.5)
    ctx.quadraticCurveTo(eyeX - 12, eyeY, eyeX, eyeY - 7.5)
    ctx.fillStyle = '#fff'
    ctx.fill()
    inkStroke(ctx, 1.7)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(eyeX, eyeY, 3.3, 0, Math.PI * 2)
    ctx.fillStyle = '#1565c0'
    ctx.fill()

    ctx.fillStyle = s.sight === 'level' ? '#1565c0' : '#c62828'
    ctx.font = '700 9.4px "Microsoft YaHei", sans-serif'
    ctx.textAlign = 'left'
    ctx.fillText(s.sight === 'level' ? '平视' : s.sight === 'down' ? '俯视' : '仰视', eyeX + 15, eyeY + 3.4)
  }

  function drawCaption(ctx, W, H, s) {
    const text = s.step === 1 && !PLACE[s.placement].ok
      ? PLACE[s.placement].label
      : s.step === 2 && s.sight !== 'level'
        ? (s.sight === 'down' ? '俯视读数偏大' : '仰视读数偏小') + '，应改为平视'
        : STEP_CAPTION[s.step]
    const warn = (s.step === 1 && !PLACE[s.placement].ok) || (s.step === 2 && s.sight !== 'level')

    ctx.font = '700 11px "Microsoft YaHei", sans-serif'
    const w = ctx.measureText(text).width
    ctx.textAlign = 'left'
    ctx.beginPath()
    ctx.roundRect(W - w - 34, H - 34, w + 20, 22, 11)
    ctx.fillStyle = warn ? 'rgba(253,235,232,0.96)' : 'rgba(255,255,255,0.94)'
    ctx.fill()
    ctx.strokeStyle = warn ? 'rgba(198,40,40,0.5)' : 'rgba(120,144,156,0.4)'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.fillStyle = warn ? '#c62828' : '#37474f'
    ctx.fillText(text, W - w - 24, H - 18.5)
  }

  const s = S.current
  const info = {
    value: shownValue(s).toFixed(0),
    ok: PLACE[s.placement].ok,
    sight: s.sight,
  }

  if (tab === 2) {
    return (
      <SceneShell
        title="用常见温度计测量温度"
        tab={tab}
        onTabChange={changeTab}
        onReset={resetAll}
        tab1Label="📊 实验演示"
        tab2Label="🔧 自己动手"
        handsOn={THERMAL_HANDS_ON.thermometer}
      >
        <NbThermoLab />
      </SceneShell>
    )
  }

  return (
    <SceneShell
      title="用常见温度计测量温度"
      tab={tab}
      onTabChange={changeTab}
      onReset={resetAll}
      tab1Label="📊 实验演示"
      tab2Label="🔧 自己动手"
      lesson={LESSON}
    >
      <div className="mp-thermo" style={{ ...styles.workspace, ...((compact || narrow) ? styles.workspaceStack : null), flexDirection: (compact || narrow) ? 'column' : 'row' }}>
        <div style={{ ...styles.demoPane, ...((compact || narrow) ? styles.demoPaneCompact : null) }}>
          <canvas ref={canvasRef} style={styles.canvasFlex} />
        </div>

        <aside className="scene-side" style={{ ...styles.side, ...((compact || narrow) ? styles.sideCompact : null) }}>
          <div style={styles.stepRow}>
            {STEPS.map((item, i) => (
              <button
                key={item.short}
                type="button"
                style={i === s.step ? styles.stepOn : styles.step}
                onClick={() => chooseStep(i)}
              >
                {item.short}
              </button>
            ))}
          </div>

          <div style={styles.liveCard}>
            <div style={styles.liveLabel}>当 前 读 数</div>
            <div style={styles.liveValue}>
              {info.value}<span style={styles.liveUnit}>℃</span>
            </div>
            <div style={styles.liveSub}>
              {WATER[s.waterKind].label} · {info.ok ? '玻璃泡位置正确' : '位置不对，读数不可信'} · {info.sight === 'level' ? '平视' : info.sight === 'down' ? '俯视' : '仰视'}
            </div>
          </div>

          <div style={styles.guideBox}>
            <div style={styles.guideTitle}>操作要点</div>
            <ol style={styles.ol}>
              {STEP_GUIDE[s.step].map(t => <li key={t} style={styles.li}>{t}</li>)}
            </ol>
            <div style={styles.noteLine}>{STEP_NOTES[s.step].join(' ')}</div>
          </div>

          <div style={styles.footBtns}>
            {s.step === 0 && (
              <>
                {['cold', 'warm', 'hot', 'iceWater', 'saltIce'].map(k => (
                  <button
                    key={k}
                    type="button"
                    style={s.waterKind === k ? styles.pickOn : styles.pick}
                    onClick={() => setWater(k)}
                  >
                    {WATER[k].label}
                  </button>
                ))}
              </>
            )}
            {s.step === 1 && (
              <>
                <button type="button" style={s.placement === 'ok' ? styles.pickOn : styles.pick} onClick={() => setPlacement('ok')}>✅ 正确</button>
                <button type="button" style={s.placement === 'wall' ? styles.pickOn : styles.pick} onClick={() => setPlacement('wall')}>碰杯壁</button>
                <button type="button" style={s.placement === 'bottom' ? styles.pickOn : styles.pick} onClick={() => setPlacement('bottom')}>碰杯底</button>
                <button type="button" style={s.placement === 'air' ? styles.pickOn : styles.pick} onClick={() => setPlacement('air')}>露出水面</button>
              </>
            )}
            {s.step === 2 && (
              <>
                <button type="button" style={s.sight === 'level' ? styles.pickOn : styles.pick} onClick={() => setSight('level')}>平视</button>
                <button type="button" style={s.sight === 'down' ? styles.pickOn : styles.pick} onClick={() => setSight('down')}>俯视</button>
                <button type="button" style={s.sight === 'up' ? styles.pickOn : styles.pick} onClick={() => setSight('up')}>仰视</button>
              </>
            )}
          </div>
        </aside>
      </div>
    </SceneShell>
  )
}

const GLASS_BOT_R = 54

const styles = {
  workspace: { display: 'flex', flex: 1, minHeight: 0, minWidth: 0, gap: 10, padding: 10, boxSizing: 'border-box', background: '#F7FAFD' },
  workspaceStack: { overflowY: 'auto' },
  demoPane: { flex: '1 1 auto', minWidth: 0, minHeight: 0, background: '#fff', border: '1px solid #E0E7EF', borderRadius: 12, overflow: 'hidden', position: 'relative' },
  demoPaneCompact: { flex: '1 1 auto', height: 'auto', minHeight: 180 },
  canvasFlex: { width: '100%', height: '100%', display: 'block' },
  side: { flex: '0 0 300px', minWidth: 250, display: 'flex', flexDirection: 'column', gap: 8, overflow: 'auto' },
  sideCompact: { flex: '0 0 auto', minWidth: 0 },
  stepRow: { display: 'flex', gap: 6, flexWrap: 'wrap' },
  step: { flex: '1 1 auto', border: '1px solid #CFD8DC', background: '#fff', color: '#546E7A', borderRadius: 999, padding: '6px 8px', fontSize: 12, cursor: 'pointer' },
  stepOn: { flex: '1 1 auto', border: '1px solid #1E88E5', background: '#1E88E5', color: '#fff', borderRadius: 999, padding: '6px 8px', fontSize: 12, fontWeight: 700, cursor: 'pointer' },
  liveCard: { background: 'linear-gradient(160deg, #ffffff, #f2f7fb)', border: '1px solid #E0E7EF', borderRadius: 10, padding: '8px 12px', textAlign: 'center' },
  liveLabel: { fontSize: 10, letterSpacing: 2, color: '#90A4AE' },
  liveValue: { fontSize: 30, fontWeight: 800, color: '#C62828', lineHeight: 1.1 },
  liveUnit: { fontSize: 14, marginLeft: 2 },
  liveSub: { fontSize: 11, color: '#78909C', marginTop: 2 },
  guideBox: { background: '#fff', border: '1px solid #E0E7EF', borderRadius: 10, padding: '8px 12px' },
  guideTitle: { fontSize: 12, fontWeight: 700, color: '#37474F', marginBottom: 4 },
  ol: { margin: 0, paddingLeft: 16 },
  li: { fontSize: 12, lineHeight: 1.65, color: '#455A64' },
  noteLine: { marginTop: 6, fontSize: 11, color: '#7B8A93', lineHeight: 1.5, borderTop: '1px dashed #ECEFF1', paddingTop: 6 },
  footBtns: { display: 'flex', gap: 6, flexWrap: 'wrap' },
  pick: { flex: '1 1 auto', border: '1px solid #B0BEC5', background: '#fff', color: '#37474F', borderRadius: 8, padding: '7px 8px', fontSize: 12, cursor: 'pointer' },
  pickOn: { flex: '1 1 auto', border: '1px solid #2E7D32', background: '#E8F5E9', color: '#1B5E20', borderRadius: 8, padding: '7px 8px', fontSize: 12, fontWeight: 700, cursor: 'pointer' },
}
