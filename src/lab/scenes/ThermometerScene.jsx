import { useState, useRef, useEffect } from 'react'
import SceneShell from '../ui/SceneShell'
import { useCompactUI } from '../utils/compactUI'
import { THERMAL_LESSONS, THERMAL_HANDS_ON } from './thermalLessons'
import NbThermoLab from './NbThermoLab'

/**
 * ThermometerScene — 用常见温度计测量温度
 *
 * ① 量程分度值 — 量程 −10~110 ℃，分度值 1 ℃（每小格 1 ℃）
 * ② 放对位置  — 玻璃泡全部浸入液体，不碰杯壁、不碰杯底
 * ③ 平视读数  — 视线与液柱上表面相平（俯视偏大、仰视偏小）
 *
 * 版式与「熔化 / 沸腾」一致：左边手绘装置，右边实验说明与操作面板。
 */
const LESSON = THERMAL_LESSONS.thermometer
const DESIGN_H = 360
const STEPS = [{ short: '① 量程分度值' }, { short: '② 放对位置' }, { short: '③ 平视读数' }]

const STEP_GUIDE = {
  0: ['观察温度计的刻度和单位（℃）。', '量程：−10 ℃ ~ 110 ℃，被测温度不能超过量程。', '分度值：相邻两小格代表 1 ℃。', '读数前先确认 0 ℃ 的位置。'],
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
  1: '玻璃泡全部浸入、不碰杯壁、不碰杯底，示数才等于液体温度',
  2: '视线与液柱上表面相平，读数才准',
}

const CONCLUSION = '看量程、认分度，玻璃泡全浸入、不碰壁不碰底，示数稳定后平视读数。'

/* 五种被测物：常温水、0 ℃ 冰水混合物、−10 ℃ 冰盐混合物 */
const WATER = {
  cold: { t: 20, label: '冷水 20 ℃', top: '#d3f1fd', bot: '#8bd2ec', ice: 0 },
  warm: { t: 45, label: '温水 45 ℃', top: '#cdeefb', bot: '#84cce8', ice: 0 },
  hot: { t: 60, label: '热水 60 ℃', top: '#e0f2f8', bot: '#7dc2e0', ice: 0 },
  iceWater: { t: 0, label: '冰水 0 ℃', top: '#eaf8ff', bot: '#bfe4f6', ice: 3 },
  saltIce: { t: -10, label: '冰盐 −10 ℃', top: '#edf3f6', bot: '#c3d9e3', ice: 3 },
}

const INK = '#2f2a26'
const DEP = { x: 10, y: 6.5 }
const BK = { halfW: 46, rimY: -30, ryRim: 11, bottomY: 51, ryBot: 4, waterY: 2, ryWater: 9 }
const BASE_Y = 62
const ROD_X = -140
const TOP_BAR_Y = -150
const BAR_H = 7
const BLOCK_Y0 = -162
const BLOCK_Y1 = -140
const BLOCK_CY = (BLOCK_Y0 + BLOCK_Y1) / 2
const PIVOT = BLOCK_CY
const BULB_Y = 39
const GLASS_TOP = -168
const GLASS_BOT = 39

const PLACE = {
  ok: { dy: 0, tilt: 0, ok: true, label: '玻璃泡全部浸入，不碰壁不碰底' },
  wall: { dy: 0, tilt: 0.2, ok: false, label: '玻璃泡碰到杯壁了' },
  bottom: { dy: 12, tilt: 0, ok: false, label: '玻璃泡碰到杯底了' },
  air: { dy: -36, tilt: 0, ok: false, label: '玻璃泡露出水面了' },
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
  const [ui, setUi] = useState(0)
  const lastUi = useRef(0)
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
    const loop = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      const s = S.current
      const target = targetOf(s)
      if (Math.abs(s.reading - target) > 0.05) {
        s.reading += (target - s.reading) * Math.min(1, 0.8 * dt)
      } else {
        s.reading = target
      }
      R.render()
      if (now - lastUi.current > 200) {
        lastUi.current = now
        setUi(v => v + 1)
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
    bump()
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
    bump()
  }

  function chooseStep(index) {
    const s = S.current
    s.step = index
    s.placement = 'ok'
    s.sight = 'level'
    bump()
  }

  function setWater(kind) {
    const s = S.current
    s.waterKind = kind
    s.waterTemp = WATER[kind].t
    bump()
  }

  function setPlacement(p) {
    S.current.placement = p
    bump()
  }

  function setSight(v) {
    S.current.sight = v
    bump()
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
    const colBottom = GLASS_BOT + g.dy - 4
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
      sc = Math.min((H - 40) / 252, (W * 0.94) / 330, 2.62)
      cx = W * 0.42
      cy = H / 2 + 42 * sc
    } else {
      sc = Math.max(0.55, Math.min((H - 26) / 245, (W * 0.86) / 330))
      cx = W / 2
      cy = H / 2 + 40 * sc
    }

    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(sc, sc)
    drawIronStand(ctx)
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

  /* 横杆：上表面 + 前立面 + 右端面 */
  function drawBar(ctx, x0, x1, y, h) {
    ctx.beginPath()
    ctx.moveTo(x0, y)
    ctx.lineTo(x1, y)
    ctx.lineTo(x1 + DEP.x, y - DEP.y)
    ctx.lineTo(x0 + DEP.x, y - DEP.y)
    ctx.closePath()
    ctx.fillStyle = '#dfe4e8'
    ctx.fill()
    inkStroke(ctx, 1.9)
    ctx.stroke()

    ctx.beginPath()
    ctx.rect(x0, y, x1 - x0, h)
    ctx.fillStyle = '#b3bbc1'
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

  /* 十字夹头：闭合轮廓，横杆从夹头里长出来，不留断口 */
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

  /* 铁架台：铸铁底座三面 + 镀铬立杆 + 顶部横杆与十字夹 */
  function drawIronStand(ctx) {
    const bx0 = -152
    const bx1 = 60
    const bh = 16

    // 底座上表面
    ctx.beginPath()
    ctx.moveTo(bx0, BASE_Y)
    ctx.lineTo(bx1, BASE_Y)
    ctx.lineTo(bx1 + DEP.x, BASE_Y - DEP.y)
    ctx.lineTo(bx0 + DEP.x, BASE_Y - DEP.y)
    ctx.closePath()
    ctx.fillStyle = '#a39a8d'
    ctx.fill()
    inkStroke(ctx, 2.2)
    ctx.stroke()

    // 前立面
    const front = ctx.createLinearGradient(0, BASE_Y, 0, BASE_Y + bh)
    front.addColorStop(0, '#5f574f')
    front.addColorStop(1, '#463f39')
    ctx.beginPath()
    ctx.rect(bx0, BASE_Y, bx1 - bx0, bh)
    ctx.fillStyle = front
    ctx.fill()
    inkStroke(ctx, 2.4)
    ctx.stroke()

    // 右侧面
    ctx.beginPath()
    ctx.moveTo(bx1, BASE_Y)
    ctx.lineTo(bx1 + DEP.x, BASE_Y - DEP.y)
    ctx.lineTo(bx1 + DEP.x, BASE_Y - DEP.y + bh)
    ctx.lineTo(bx1, BASE_Y + bh)
    ctx.closePath()
    ctx.fillStyle = '#4a433c'
    ctx.fill()
    inkStroke(ctx, 2)
    ctx.stroke()

    // 底座顶面的高光
    ctx.beginPath()
    ctx.moveTo(bx0 + 8, BASE_Y - 2.4)
    ctx.lineTo(bx1 - 8, BASE_Y - 2.4)
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'
    ctx.lineWidth = 1.4
    ctx.stroke()

    // 立杆：左暗、中亮、右灰
    const rod = ctx.createLinearGradient(ROD_X - 2, 0, ROD_X + 16, 0)
    rod.addColorStop(0, '#9ba2a9')
    rod.addColorStop(0.32, '#f6f9fb')
    rod.addColorStop(0.7, '#c6ced4')
    rod.addColorStop(1, '#868d94')
    ctx.beginPath()
    ctx.roundRect(ROD_X, TOP_BAR_Y - 10, 16, BASE_Y - (TOP_BAR_Y - 10) + 2, 3)
    ctx.fillStyle = rod
    ctx.fill()
    inkStroke(ctx, 2.2)
    ctx.stroke()

    // 杆顶盖
    ctx.beginPath()
    ctx.roundRect(ROD_X - 1, TOP_BAR_Y - 12, 18, 5, 2)
    ctx.fillStyle = '#aab2b9'
    ctx.fill()
    inkStroke(ctx, 1.6)
    ctx.stroke()

    // 顶部横杆 + 十字夹（横杆先画，夹块后画盖住接缝）
    drawBar(ctx, ROD_X + 8, 12, TOP_BAR_Y, BAR_H)
    drawClampBlock(ctx, ROD_X + 8, TOP_BAR_Y + BAR_H / 2)
  }

  /* 温度计被十字夹夹住：夹头穿过横杆、两片夹爪咬住管身（夹头先画，管身压在上面） */
  function drawThermoClamp(ctx) {
    const x0 = -15
    const x1 = 15
    const h = BLOCK_Y1 - BLOCK_Y0

    // 夹头主体
    ctx.beginPath()
    ctx.roundRect(x0, BLOCK_Y0, x1 - x0, h, 4)
    const g = ctx.createLinearGradient(x0, 0, x1, 0)
    g.addColorStop(0, '#b8bfc6')
    g.addColorStop(0.4, '#eef3f6')
    g.addColorStop(1, '#9fa7ae')
    ctx.fillStyle = g
    ctx.fill()
    inkStroke(ctx, 2.3)
    ctx.stroke()

    // 通孔阴影（管身从这里穿过去）
    ctx.beginPath()
    ctx.roundRect(-6.6, BLOCK_Y0 + 3.2, 13.2, h - 6.4, 3)
    ctx.fillStyle = 'rgba(70,78,86,0.28)'
    ctx.fill()

    // 夹爪咬口
    ctx.strokeStyle = 'rgba(52,46,40,0.85)'
    ctx.lineWidth = 1.5
    ;[-1, 1].forEach(sgn => {
      const bx = sgn * 6.6
      ctx.beginPath()
      ctx.moveTo(bx, BLOCK_Y0 + 2.4)
      ctx.lineTo(bx, BLOCK_CY - 4)
      ctx.moveTo(bx, BLOCK_CY + 4)
      ctx.lineTo(bx, BLOCK_Y1 - 2.4)
      ctx.stroke()
    })

    // 紧固旋钮
    ctx.beginPath()
    ctx.roundRect(15, BLOCK_CY - 5, 8, 10, 2.5)
    const kg = ctx.createLinearGradient(15, 0, 23, 0)
    kg.addColorStop(0, '#8e969d')
    kg.addColorStop(0.5, '#cfd6dc')
    kg.addColorStop(1, '#79818a')
    ctx.fillStyle = kg
    ctx.fill()
    inkStroke(ctx, 1.6)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(16.6, BLOCK_CY)
    ctx.lineTo(21.4, BLOCK_CY)
    ctx.strokeStyle = 'rgba(47,42,38,0.7)'
    ctx.lineWidth = 1.2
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

    // 水面
    ctx.beginPath()
    ctx.ellipse(0, waterY, halfW, ryWater, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255,255,255,0.45)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(60,120,150,0.6)'
    ctx.lineWidth = 1.3
    ctx.stroke()

    // 碎冰（画在水面之上，别被高光盖住）
    if (wk.ice) drawIce(ctx, wk.ice, s.waterKind === 'saltIce')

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
    const yBot = GLASS_BOT + g.dy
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
    ctx.roundRect(-2.1, colTop, 4.2, yBot - colTop + 2, 2.1)
    ctx.fillStyle = '#e23b34'
    ctx.fill()

    /* 刻度：每小格 1 ℃，5 ℃ 中刻度，10 ℃ 长刻度，每 20 ℃ 标数字 */
    const span = yBot - 8 - (GLASS_TOP + 12)
    const yOfVal = val => yBot - 8 - ((val + 10) / 120) * span
    ctx.strokeStyle = 'rgba(52,46,40,0.78)'
    for (let val = -10; val <= 110; val += 1) {
      const yy = yOfVal(val)
      if (yy < GLASS_TOP + 8) break
      if (yy > yBot - 5.4) continue
      const len = val % 10 === 0 ? 9.6 : val % 5 === 0 ? 6.4 : 3.8
      ctx.lineWidth = val % 10 === 0 ? 1.5 : val % 5 === 0 ? 1.05 : 0.75
      ctx.beginPath()
      ctx.moveTo(5.4, yy)
      ctx.lineTo(5.4 + len, yy)
      ctx.stroke()
    }
    ctx.fillStyle = 'rgba(47,42,38,0.9)'
    ctx.font = '600 6.4px "Microsoft YaHei", sans-serif'
    ctx.textAlign = 'left'
    for (let val = 0; val <= 100; val += 20) {
      const yy = yOfVal(val)
      if (yy < GLASS_TOP + 8) break
      ctx.fillText(String(val), 15.2, yy + 2.3)
    }
    ctx.restore()
  }

  function drawThermometer(ctx, s) {
    drawThermoClamp(ctx)
    drawThermometerBody(ctx, s)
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
    // 放大后每小格 1 ℃：间距 4.6，5 格一条长线
    ctx.strokeStyle = 'rgba(47,42,38,0.85)'
    for (let i = -7; i <= 7; i++) {
      const yy = cyL + i * 4.6
      const major = i % 5 === 0
      ctx.lineWidth = major ? 1.2 : 0.8
      ctx.beginPath()
      ctx.moveTo(cxL - 9, yy)
      ctx.lineTo(cxL + (major ? 11 : 5), yy)
      ctx.stroke()
    }
    ctx.fillStyle = '#e23b34'
    ctx.fillRect(cxL - 14, cyL - 3, 4.6, 26)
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
    ctx.lineTo(cxL - r * 0.9, cyL + 18)
    ctx.strokeStyle = 'rgba(47,42,38,0.45)'
    ctx.lineWidth = 1
    ctx.setLineDash([3, 3])
    ctx.stroke()
    ctx.setLineDash([])
    ctx.restore()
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

    const bx = g.bulbX - 11
    const by = g.bulbY - 12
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
    const eyeX = tubeX + 86

    // 视线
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

  // 手机一律走「左画布 + 240px 侧栏」的横排（index.css 的 .scene-side 紧凑规则），只有竖屏才上下堆叠
  const stacked = narrow
    && typeof window !== 'undefined'
    && window.innerWidth < window.innerHeight

  return (
    <SceneShell
      title="用常见温度计测量温度"
      tab={tab}
      onTabChange={changeTab}
      onReset={resetAll}
      tab1Label="📊 实验演示"
      tab2Label="🔧 自己动手"
    >
      <div className="mp-thermo" style={{ ...styles.workspace, flexDirection: stacked ? 'column' : 'row' }}>
        <div className="mp-demo" style={{ ...styles.demoPane, ...(stacked ? styles.demoPaneNarrow : null) }}>
          <canvas ref={canvasRef} style={styles.canvasFlex} />
        </div>

        <aside className="scene-side" style={{ ...styles.side, ...(stacked ? styles.sideNarrow : null) }}>
          <div style={styles.sideScroll}>
            <div style={styles.panelHead}>
              <div>
                <div style={styles.panelTitle}>🌡 用常见温度计测量温度</div>
                <div style={styles.panelSub}>认量程 · 泡全浸 · 平视读</div>
              </div>
              <span style={styles.badge}>八年级</span>
            </div>

            <div style={styles.stepRow}>
              {STEPS.map((item, i) => (
                <button
                  key={item.short}
                  type="button"
                  style={i === s.step ? styles.stepOn : styles.stepBtn}
                  onClick={() => chooseStep(i)}
                >
                  {item.short}
                </button>
              ))}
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

            <div style={styles.liveCard}>
              <div style={styles.liveItem}><span>被测物</span><b style={{ color: '#0277BD' }}>{WATER[s.waterKind].label}</b></div>
              <div style={styles.liveItem}><span>示数</span><b style={{ color: '#E53935' }}>{info.value} ℃</b></div>
              <div style={styles.liveItem}><span>位置</span><b style={{ color: info.ok ? '#2E7D32' : '#E53935' }}>{info.ok ? '正确' : '不对'}</b></div>
            </div>
          </div>

          <div style={styles.sideFooter}>
            {s.step === 0 && (
              <div style={styles.btnGrid}>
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
              </div>
            )}
            {s.step === 1 && (
              <div style={styles.btnGrid}>
                <button type="button" style={s.placement === 'ok' ? styles.pickOn : styles.pick} onClick={() => setPlacement('ok')}>✅ 正确</button>
                <button type="button" style={s.placement === 'wall' ? styles.pickOn : styles.pick} onClick={() => setPlacement('wall')}>碰杯壁</button>
                <button type="button" style={s.placement === 'bottom' ? styles.pickOn : styles.pick} onClick={() => setPlacement('bottom')}>碰杯底</button>
                <button type="button" style={s.placement === 'air' ? styles.pickOn : styles.pick} onClick={() => setPlacement('air')}>露出水面</button>
              </div>
            )}
            {s.step === 2 && (
              <div style={styles.btnGrid}>
                <button type="button" style={s.sight === 'level' ? styles.pickOn : styles.pick} onClick={() => setSight('level')}>平视</button>
                <button type="button" style={s.sight === 'down' ? styles.pickOn : styles.pick} onClick={() => setSight('down')}>俯视</button>
                <button type="button" style={s.sight === 'up' ? styles.pickOn : styles.pick} onClick={() => setSight('up')}>仰视</button>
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
  liveCard: { display: 'grid', gridTemplateColumns: '1.2fr 1fr 0.8fr', gap: 6, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '7px 9px', marginTop: 8 },
  liveItem: { display: 'flex', flexDirection: 'column', gap: 2, fontSize: 10, color: '#78909C' },
  btnGrid: { display: 'flex', flexWrap: 'wrap', gap: 6 },
  pick: { flex: '1 1 44%', border: '1px solid #CFD8DC', background: '#fff', color: '#37474F', borderRadius: 7, padding: '8px 6px', fontSize: 11.5, cursor: 'pointer' },
  pickOn: { flex: '1 1 44%', border: '1px solid #2E7D32', background: '#E8F5E9', color: '#1B5E20', borderRadius: 7, padding: '8px 6px', fontSize: 11.5, fontWeight: 700, cursor: 'pointer' },
}






