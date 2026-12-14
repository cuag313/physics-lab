import { useEffect, useRef, useState } from 'react'
import { useCompactUI } from '../utils/compactUI'
import { chip } from './brownianRig'

/* 器材库实物素材（与沸腾/熔化/吸热那几台实验同一套 NB 素材） */
import cupPng from '../../assets/nb/icon256/4/Cold_water.png'
import lampPng from '../../assets/nb/frames/Bunsen/Bunsen_酒精灯.png.png'
import gauzePng from '../../assets/nb/frames/Gauze_with_asbestos/Gauze_with_asbestos_石棉网.png_复制.png'
import basePng from '../../assets/nb/frames/Brandreth_table_B/Brandreth_table_B_Bitmap_4.png'
import ringPng from '../../assets/nb/frames/Brandreth_table_B/Brandreth_table_B_夹子3.png.png'
import balancePng from '../../assets/thermal/balance.png'

/**
 * NbEvaporationLab — 蒸发「自己动手」（教科版「探究水蒸发快慢与温度的关系」）
 *
 * 器材全部用器材库实物素材：铁架台 + 铁圈 + 石棉网 + 酒精灯 + 玻璃烧杯 + 玻璃温度计 + 托盘天平。
 * 两个相同烧杯里各装 280 g 水，把其中一杯加热到高温后，两杯并排静置 3 分钟，
 * 再比较两杯水的质量减少：减少越多，说明蒸发越快。
 */

const DESIGN_W = 720
const DESIGN_H = 520

const AMB = 18          // 室温 ℃
const M0 = 280          // 每杯水的初始质量 g
const DUR = 180         // 静置 3 分钟
const TS = 12           // 时间加速：3 min → 15 s
const C = 0.00147       // 蒸发系数 g/(s·kPa)，标定到 80 ℃ 静置 3 min 约减少 8 g
const COOL = 0.0021     // 牛顿冷却系数 1/s，80 ℃ 静置 3 min 降到约 60 ℃

/* ---------- 台面与器材几何（设计坐标，原点在画布中心） ---------- */
const BENCH = 150       // 台面线
const STAND_X = -300    // 铁架台立杆的 x
const S = 0.524         // 铁架台素材缩放（台面到铁圈 248×S ≈ 130）
const RING_Y = BENCH - 130        // 铁圈 / 石棉网的高度
const RIG_CX = STAND_X + 85       // 铁圈、石棉网、酒精灯、加热时的烧杯的 x
const BASE_W = 365 * S, BASE_H = 125 * S
const RING_W = 281 * S, RING_H = 60 * S
const GAUZE_W = 122, GAUZE_H = 33
const LAMP_W = 135 * 0.66, LAMP_H = 134 * 0.66

const CUP_H = 92                  // 烧杯素材绘制高度
const CUP_PAD = CUP_H * 0.055     // 素材底部留给投影的空白
const CUP_TOP_ON_RING = RING_Y - 4

const BAL_W = 210
const BAL_H = Math.round(BAL_W * 376 / 579)
const BAL_TOP = BENCH - BAL_H
const PAN_DX = BAL_W * 0.221      // 左盘中心相对天平左边
const PAN_Y = BAL_TOP + BAL_H * 0.298

const BAL_A_CX = -20
const BAL_B_CX = 205
const CUP_A_IDLE_X = BAL_A_CX - BAL_W / 2 + PAN_DX
const CUP_B_X = BAL_B_CX - BAL_W / 2 + PAN_DX
const CUP_ON_PAN = PAN_Y + 2

/* 饱和水蒸气压（kPa，Magnus 公式，0~100 ℃） */
function pSat(T) {
  return 0.61094 * Math.exp((17.625 * T) / (T + 243.04))
}
const PAIR = 0.5 * pSat(AMB)

function mmss(t) {
  const s = Math.max(0, Math.round(t))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

const ease = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)

export default function NbEvaporationLab() {
  const canvasRef = useRef(null)
  const animRef = useRef(null)
  const imgRef = useRef({})
  const [imgsReady, setImgsReady] = useState(0)
  const S_ = useRef({
    phase: 'idle',      // idle | heating | stand | done
    heatT: 0,
    liftA: 0,           // A 杯被搬上石棉网的程度 0..1
    target: 80,
    t: 0,
    paused: false,
    A: { T: AMB, m: M0 },
    B: { T: AMB, m: M0 },
    ptsA: [],
    ptsB: [],
    prev: null,
    clock: 0,
  })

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

  /* 载入实物素材 */
  useEffect(() => {
    const srcs = {
      cup: cupPng, lamp: lampPng, gauze: gauzePng,
      base: basePng, ring: ringPng, balance: balancePng,
    }
    let alive = true
    let loaded = 0
    Object.entries(srcs).forEach(([key, src]) => {
      const img = new Image()
      img.onload = () => {
        if (!alive) return
        imgRef.current[key] = img
        loaded += 1
        setImgsReady(loaded)
      }
      img.onerror = () => {
        if (!alive) return
        loaded += 1
        setImgsReady(loaded)
      }
      img.src = src
    })
    return () => { alive = false }
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    const R = { W: 0, H: 0, k: 1 }
    const resize = () => {
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      if (!width || !height) return
      const dpr = Math.min(devicePixelRatio || 1, 2)
      canvas.width = width * dpr
      canvas.height = height * dpr
      const k = Math.min(width / DESIGN_W, height / DESIGN_H) || 1
      R.k = k
      ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0)
      R.W = width / k
      R.H = height / k
    }
    resize()
    window.addEventListener('resize', resize)

    let last = performance.now()
    const loop = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      S_.current.clock = now / 1000
      step(dt)
      draw(ctx, R)
      if (now - lastUiAt.current > 400) { lastUiAt.current = now; bump() }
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

  /* ---------------- 物理 ---------------- */
  function step(dt) {
    const s = S_.current

    const wantLift = s.phase === 'heating' ? 1 : 0
    s.liftA += (wantLift - s.liftA) * Math.min(1, dt * 3.4)
    if (Math.abs(wantLift - s.liftA) < 0.004) s.liftA = wantLift

    if (s.phase === 'heating') {
      if (s.liftA > 0.94) {
        s.heatT += dt
      }
      s.A.T = AMB + (s.target - AMB) * Math.min(1, s.heatT / 3)
      if (s.heatT >= 3) {
        s.A.T = s.target
        s.phase = 'stand'
        s.t = 0
      }
      return
    }
    if (s.phase !== 'stand' || s.paused) return

    const ds = dt * TS
    s.t += ds

    s.A.T += (AMB - s.A.T) * COOL * ds
    s.B.T += (AMB - s.B.T) * COOL * ds

    s.A.m -= C * Math.max(0, pSat(s.A.T) - PAIR) * ds
    s.B.m -= C * Math.max(0, pSat(s.B.T) - PAIR) * ds

    if (!s.ptsA.length || s.t - s.ptsA[s.ptsA.length - 1].t > 2) {
      s.ptsA.push({ t: s.t, d: M0 - s.A.m })
      s.ptsB.push({ t: s.t, d: M0 - s.B.m })
    }
    if (s.t >= DUR) { s.t = DUR; s.phase = 'done' }
  }

  /* ---------------- 绘制 ---------------- */
  function draw(ctx, R) {
    const W = R.W
    const H = R.H
    const s = S_.current
    const img = imgRef.current
    ctx.fillStyle = '#F7FAFD'
    ctx.fillRect(0, 0, W, H)
    ctx.save()
    ctx.translate(W * 0.5, H * 0.5)

    /* 背景墙 + 浅蓝实验台（照视频里的蓝布台面） */
    const lx = -Math.max(380, W * 0.5 + 40)
    const rx = Math.max(380, W * 0.5 + 40)
    const top = -Math.max(270, H * 0.5 + 40)
    const bot = Math.max(270, H * 0.5 + 40)
    const wg = ctx.createLinearGradient(0, top, 0, BENCH)
    wg.addColorStop(0, 'rgba(246,249,251,0.99)')
    wg.addColorStop(1, 'rgba(232,239,243,0.99)')
    ctx.fillStyle = wg
    ctx.fillRect(lx, top, rx - lx, BENCH - top)

    ctx.beginPath()
    ctx.rect(lx, BENCH, rx - lx, bot - BENCH)
    const dg = ctx.createLinearGradient(0, BENCH, 0, bot)
    dg.addColorStop(0, 'rgba(191,220,231,0.99)')
    dg.addColorStop(0.35, 'rgba(203,228,237,0.94)')
    dg.addColorStop(1, 'rgba(216,235,242,0.70)')
    ctx.fillStyle = dg
    ctx.fill()

    ctx.beginPath()
    ctx.moveTo(lx, BENCH)
    ctx.lineTo(rx, BENCH)
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(lx, BENCH + 3)
    ctx.lineTo(rx, BENCH + 3)
    ctx.strokeStyle = 'rgba(120,150,164,0.32)'
    ctx.lineWidth = 1
    ctx.stroke()

    /* 台面上的两处接触阴影 */
    softShadow(ctx, STAND_X + 50, BENCH + 3, 120, 9)
    softShadow(ctx, BAL_A_CX, BENCH + 3, 112, 8)
    softShadow(ctx, BAL_B_CX, BENCH + 3, 112, 8)

    const lift = ease(Math.max(0, Math.min(1, s.liftA)))
    const heating = s.phase === 'heating' && lift > 0.9

    /* ---------- 左：铁架台 + 铁圈 + 石棉网 + 酒精灯 ---------- */
    drawStand(ctx, img, heating)

    /* ---------- 两台托盘天平 ---------- */
    drawBalance(ctx, img, BAL_A_CX, s.A.m, lift < 0.02)
    drawBalance(ctx, img, BAL_B_CX, s.B.m, true)

    /* ---------- 两个烧杯（A 杯加热时搬到石棉网上） ---------- */
    const cupAX = lerp(CUP_A_IDLE_X, RIG_CX, lift)
    const cupAY = lerp(CUP_ON_PAN, CUP_TOP_ON_RING, lift) - Math.sin(Math.PI * lift) * 8
    drawCup(ctx, img, cupAX, cupAY, s.A.T)
    drawCup(ctx, img, CUP_B_X, CUP_ON_PAN, s.B.T)

    /* ---------- 水汽 ---------- */
    steam(ctx, cupAX, cupAY - CUP_H, s.A.T)
    steam(ctx, CUP_B_X, CUP_ON_PAN - CUP_H, s.B.T)

    /* ---------- 标注 ---------- */
    drawLabels(ctx, s, cupAX, cupAY, lift)

    /* 质量—时间曲线 */
    drawChart(ctx, { x: -352, y: BENCH + 12, w: 372, h: 92, s })

    /* 结论 */
    const lostA = M0 - s.A.m
    const lostB = M0 - s.B.m
    drawNote(ctx, 30, BENCH + 12, 322, 92, s, lostA, lostB)

    ctx.restore()
  }

  function softShadow(ctx, x, y, rx, ry) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, rx)
    g.addColorStop(0, 'rgba(96,124,138,0.26)')
    g.addColorStop(0.6, 'rgba(96,124,138,0.10)')
    g.addColorStop(1, 'rgba(96,124,138,0)')
    ctx.save()
    ctx.beginPath()
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
    ctx.fillStyle = g
    ctx.fill()
    ctx.restore()
  }

  function drawStand(ctx, img, lit) {
    /* 底座 */
    const baseLeft = STAND_X - 88 * S
    if (img.base) ctx.drawImage(img.base, baseLeft, BENCH - BASE_H + 2, BASE_W, BASE_H)

    /* 立杆（照 NB：底座上的杆位在立杆 x 处） */
    const rodW = 9
    const rodTop = BENCH - 344
    const rg = ctx.createLinearGradient(STAND_X - rodW / 2, 0, STAND_X + rodW / 2, 0)
    rg.addColorStop(0, '#6b7178')
    rg.addColorStop(0.35, '#eef2f5')
    rg.addColorStop(0.62, '#aeb5bb')
    rg.addColorStop(1, '#5b6167')
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(STAND_X - rodW / 2, rodTop, rodW, BENCH - rodTop - 6, 2)
    ctx.fillStyle = rg
    ctx.fill()
    /* 杆顶圆头 */
    ctx.beginPath()
    ctx.ellipse(STAND_X, rodTop + 2, rodW / 2, 3, 0, 0, Math.PI * 2)
    ctx.fillStyle = '#d7dde2'
    ctx.fill()
    ctx.restore()

    /* 铁圈（夹在立杆上，圈心在烧杯正下方） */
    if (img.ring) {
      const left = RIG_CX - 195 / 281 * RING_W
      ctx.drawImage(img.ring, left, RING_Y - 30 / 60 * RING_H, RING_W, RING_H)
    }

    /* 酒精灯（在铁圈正下方、底座上） */
    const lampLeft = RIG_CX - LAMP_W / 2
    const lampTop = BENCH - LAMP_H + 6

    /* 火焰（点着时） */
    if (lit) {
      const fx = RIG_CX - 1
      const fBottom = lampTop + 12
      const fTop = RING_Y - 4
      const fh = fBottom - fTop
      const flick = 1 + Math.sin(S_.current.clock * 11) * 0.06
      const glow = ctx.createRadialGradient(fx, fBottom - fh * 0.55, 2, fx, fBottom - fh * 0.55, 46)
      glow.addColorStop(0, 'rgba(255,206,120,0.55)')
      glow.addColorStop(0.5, 'rgba(255,175,70,0.22)')
      glow.addColorStop(1, 'rgba(255,160,50,0)')
      ctx.save()
      ctx.beginPath()
      ctx.ellipse(fx, fBottom - fh * 0.55, 40, 48, 0, 0, Math.PI * 2)
      ctx.fillStyle = glow
      ctx.fill()

      ctx.beginPath()
      ctx.moveTo(fx - 11, fBottom)
      ctx.quadraticCurveTo(fx - 13, fBottom - fh * 0.5, fx, fTop - fh * 0.06 * flick)
      ctx.quadraticCurveTo(fx + 13, fBottom - fh * 0.5, fx + 11, fBottom)
      ctx.closePath()
      const fg = ctx.createLinearGradient(0, fBottom, 0, fTop)
      fg.addColorStop(0, 'rgba(255,168,40,0.95)')
      fg.addColorStop(0.45, 'rgba(255,196,86,0.95)')
      fg.addColorStop(1, 'rgba(255,240,190,0.9)')
      ctx.fillStyle = fg
      ctx.fill()
      /* 焰心 */
      ctx.beginPath()
      ctx.moveTo(fx - 5, fBottom)
      ctx.quadraticCurveTo(fx - 6, fBottom - fh * 0.45, fx, fTop + fh * 0.28)
      ctx.quadraticCurveTo(fx + 6, fBottom - fh * 0.45, fx + 5, fBottom)
      ctx.closePath()
      ctx.fillStyle = 'rgba(255,252,235,0.9)'
      ctx.fill()
      ctx.restore()
    }

    if (img.lamp) ctx.drawImage(img.lamp, lampLeft, lampTop, LAMP_W, LAMP_H)

    /* 石棉网压在铁圈上 */
    if (img.gauze) {
      ctx.drawImage(img.gauze, RIG_CX - GAUZE_W / 2, RING_Y - GAUZE_H * 0.5, GAUZE_W, GAUZE_H)
    }
  }

  function drawBalance(ctx, img, cx, mass, show) {
    if (!img.balance) return
    const left = cx - BAL_W / 2
    ctx.drawImage(img.balance, left, BAL_TOP, BAL_W, BAL_H)

    /* 读数小牌（托盘天平本身没有数显，标出称到的质量） */
    if (show) {
      chip(ctx, left + 46, BAL_TOP + BAL_H * 0.87, 62, 16, `${mass.toFixed(1)} g`, {
        fs: 9, fill: 'rgba(255,255,255,0.96)', stroke: 'rgba(120,144,156,0.55)', color: '#37474F',
      })
    }
  }

  function drawCup(ctx, img, cx, bottomY, temp) {
    const topY = bottomY - CUP_H + CUP_PAD
    const rimY = topY + CUP_H * 0.06
    const tubeX = cx + CUP_H * 0.16
    const tubeTop = rimY - 64

    /* 温度计在烧杯后面（玻璃杯壁和水会自然盖住下半截） */
    drawThermometer(ctx, {
      x: tubeX,
      rimY,
      bulbY: bottomY - CUP_H * 0.12,
      topY: tubeTop,
      temp,
    })

    if (img.cup) {
      ctx.drawImage(img.cup, cx - CUP_H / 2, topY, CUP_H, CUP_H)
    }

    /* 管顶读数牌（悬在管口上方，不压住刻度） */
    chip(ctx, tubeX + 3, tubeTop - 18, 58, 15, `${temp.toFixed(1)} ℃`, {
      fs: 8.2, fill: 'rgba(255,255,255,0.96)', stroke: 'rgba(120,144,156,0.5)', color: temp > 40 ? '#C62828' : '#37474F',
    })
  }

  /* 玻璃温度计：照器材库那支的画法——白玻璃管、刻度在管右内侧、数字在管左内侧、红液柱居中 */
  function drawThermometer(ctx, { x, rimY, bulbY, topY, temp }) {
    const w = 20
    const hw = w / 2
    const y0 = bulbY          // 0 ℃
    const y1 = topY + 6       // 100 ℃
    const yOf = v => y0 - (Math.max(0, Math.min(100, v)) / 100) * (y0 - y1)

    ctx.save()

    /* 液泡 */
    ctx.beginPath()
    ctx.ellipse(x, bulbY + 7, 6.2, 7.2, 0, 0, Math.PI * 2)
    ctx.fillStyle = '#FCFCF9'
    ctx.fill()
    ctx.strokeStyle = 'rgba(150,170,185,0.82)'
    ctx.lineWidth = 1
    ctx.stroke()

    /* 管身（玻璃：左浅右深的竖向渐变） */
    const tubeTop = topY
    const tubeH = bulbY + 11 - tubeTop
    ctx.beginPath()
    ctx.roundRect(x - hw, tubeTop, w, tubeH, 5, 5)
    const tg = ctx.createLinearGradient(x - hw, 0, x + hw, 0)
    tg.addColorStop(0, 'rgba(228,238,245,0.96)')
    tg.addColorStop(0.26, 'rgba(255,255,255,0.99)')
    tg.addColorStop(0.74, 'rgba(243,248,251,0.99)')
    tg.addColorStop(1, 'rgba(206,222,232,0.96)')
    ctx.fillStyle = tg
    ctx.fill()
    ctx.strokeStyle = 'rgba(150,170,185,0.85)'
    ctx.lineWidth = 1
    ctx.stroke()

    /* 红液柱（居中，从液泡往上） */
    const colTop = yOf(temp)
    ctx.beginPath()
    ctx.roundRect(x - 2.1, colTop, 4.2, bulbY + 9 - colTop, 2.1, 2.1)
    const rg = ctx.createLinearGradient(x - 2.1, 0, x + 2.1, 0)
    rg.addColorStop(0, '#ff5c4c')
    rg.addColorStop(0.55, '#dc1c1c')
    rg.addColorStop(1, '#b71515')
    ctx.fillStyle = rg
    ctx.fill()

    /* 刻度：管右内侧，每 5 ℃ 一短线、每 10 ℃ 略长；数字在管左内侧（只画杯口以上） */
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    for (let v = 0; v <= 100; v += 5) {
      const y = yOf(v)
      if (y > rimY - 2) continue
      const major = v % 20 === 0
      const mid = v % 10 === 0
      ctx.beginPath()
      ctx.moveTo(x + hw - 1.5, y)
      ctx.lineTo(x + hw - 1.5 - (major ? 6.2 : mid ? 4.4 : 2.8), y)
      ctx.strokeStyle = major ? 'rgba(28,33,38,0.92)' : mid ? 'rgba(52,62,70,0.78)' : 'rgba(96,112,120,0.6)'
      ctx.lineWidth = major ? 1.1 : 0.8
      ctx.stroke()
      if (major) {
        ctx.font = '600 6.2px "PingFang SC","Microsoft YaHei",system-ui'
        ctx.fillStyle = '#23282d'
        ctx.fillText(String(v), x - hw + 1.4, y - 0.6)
      }
    }

    /* 管顶帽 */
    ctx.beginPath()
    ctx.moveTo(x - hw + 2.5, tubeTop + 2)
    ctx.lineTo(x + hw - 2.5, tubeTop + 2)
    ctx.strokeStyle = 'rgba(150,170,185,0.6)'
    ctx.lineWidth = 1
    ctx.stroke()

    ctx.restore()
  }

  function steam(ctx, cx, rimY, temp) {
    const over = Math.max(0, (temp - AMB) / 42)
    if (over <= 0.02) return
    const clock = S_.current.clock
    for (let i = 0; i < 6; i++) {
      const ph = (clock * (0.26 + over * 0.22) + i * 0.17) % 1
      const x = cx - 26 + i * 11 + Math.sin(clock * 1.8 + i) * 4
      const y = rimY - 8 - ph * 62
      const a = over * 0.46 * Math.sin(Math.PI * ph)
      if (a <= 0.01) continue
      ctx.beginPath()
      ctx.moveTo(x, y + 10)
      ctx.quadraticCurveTo(x + 7, y, x, y - 10)
      ctx.strokeStyle = `rgba(255,255,255,${(a * 0.95).toFixed(3)})`
      ctx.lineWidth = 2.6
      ctx.stroke()
      ctx.strokeStyle = `rgba(160,192,208,${(a * 0.5).toFixed(3)})`
      ctx.lineWidth = 1
      ctx.stroke()
    }
  }

  function drawLabels(ctx, s, cupAX, cupAY, lift) {
    /* 杯名标签（挂在杯子右侧，避开温度计） */
    chip(ctx, cupAX + CUP_H * 0.78, cupAY - CUP_H * 0.78, 74, 17, lift > 0.5 ? 'A 杯 · 加热' : 'A 杯', {
      fs: 8.6, fill: 'rgba(253,236,234,0.97)', stroke: 'rgba(198,40,40,0.42)', color: '#B23A16',
    })
    chip(ctx, CUP_B_X + CUP_H * 0.78, CUP_ON_PAN - CUP_H * 0.78, 74, 17, 'B 杯 · 室温', {
      fs: 8.6, fill: 'rgba(227,242,253,0.97)', stroke: 'rgba(21,101,192,0.4)', color: '#1565C0',
    })

    /* 状态条 */
    const status = s.phase === 'idle'
      ? '把 A 杯搬到石棉网上加热，再让两杯并排静置 3 分钟'
      : s.phase === 'heating'
        ? (lift < 0.9 ? '正在把 A 杯搬上石棉网…' : '点燃酒精灯，正在加热 A 杯…')
        : s.phase === 'done'
          ? '3 分钟到：A 杯质量减少更多 → 温度越高，蒸发越快'
          : (s.paused ? '已暂停' : '两杯并排静置，水在不断蒸发')
    chip(ctx, 40, -246, 520, 20, status, {
      fs: 9.2, fill: s.phase === 'done' ? 'rgba(255,248,225,0.98)' : 'rgba(255,255,255,0.96)',
      stroke: s.phase === 'done' ? 'rgba(255,182,60,0.65)' : 'rgba(207,216,220,0.9)',
      color: s.phase === 'done' ? '#B26A00' : '#455A64',
    })
  }

  function drawChart(ctx, { x, y, w, h, s }) {
    ctx.save()
    ctx.translate(x, y)
    ctx.beginPath()
    ctx.roundRect(0, 0, w, h, 9)
    ctx.fillStyle = 'rgba(255,255,255,0.95)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(207,216,220,0.9)'
    ctx.lineWidth = 1
    ctx.stroke()

    ctx.font = '700 9px "PingFang SC","Microsoft YaHei",system-ui'
    ctx.fillStyle = '#546E7A'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText('水的质量减少量 — 时间', 10, 14)

    const px = 30
    const py = 22
    const pw = w - 44
    const ph = h - 40
    const yMax = 10

    ctx.beginPath()
    ctx.moveTo(px, py)
    ctx.lineTo(px, py + ph)
    ctx.lineTo(px + pw, py + ph)
    ctx.strokeStyle = 'rgba(176,190,197,0.85)'
    ctx.lineWidth = 1
    ctx.stroke()

    const mapX = t => px + (Math.min(t, DUR) / DUR) * pw
    const mapY = d => py + ph - Math.min(d, yMax) / yMax * ph

    ctx.strokeStyle = 'rgba(176,190,197,0.35)'
    ctx.setLineDash([3, 3])
    ctx.font = '600 7.4px "PingFang SC","Microsoft YaHei",system-ui'
    ctx.fillStyle = '#90A4AE'
    ;[5, 10].forEach(g => {
      ctx.beginPath()
      ctx.moveTo(px, mapY(g))
      ctx.lineTo(px + pw, mapY(g))
      ctx.stroke()
      ctx.textAlign = 'right'
      ctx.fillText(`${g}`, px - 4, mapY(g) + 2.6)
    })
    ctx.setLineDash([])
    ctx.textAlign = 'right'
    ctx.fillText('0', px - 4, py + ph + 2.6)

    const line = (pts, color, wd) => {
      if (!pts || pts.length < 2) return
      ctx.beginPath()
      pts.forEach((p, i) => {
        const X = mapX(p.t)
        const Y = mapY(p.d)
        if (i === 0) ctx.moveTo(X, Y)
        else ctx.lineTo(X, Y)
      })
      ctx.strokeStyle = color
      ctx.lineWidth = wd
      ctx.lineJoin = 'round'
      ctx.stroke()
    }
    if (s.prev) {
      line(s.prev.a, 'rgba(198,120,100,0.42)', 1.5)
      line(s.prev.b, 'rgba(120,160,200,0.42)', 1.5)
    }
    line(s.ptsB, '#2E7D9A', 2.2)
    line(s.ptsA, '#D84315', 2.2)

    ctx.font = '600 7.6px "PingFang SC","Microsoft YaHei",system-ui'
    ctx.fillStyle = '#90A4AE'
    ctx.textAlign = 'center'
    ctx.fillText('0', px, py + ph + 12)
    ctx.fillText('90 s', px + pw * 0.5, py + ph + 12)
    ctx.fillText('180 s', px + pw, py + ph + 12)

    ctx.textAlign = 'left'
    ctx.fillStyle = '#D84315'
    ctx.fillText('A 杯（加热）', px + 6, py + 10)
    ctx.fillStyle = '#2E7D9A'
    ctx.fillText('B 杯（室温）', px + 82, py + 10)
    ctx.restore()
  }

  function drawNote(ctx, x, y, w, h, s, lostA, lostB) {
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, 9)
    ctx.fillStyle = 'rgba(255,255,255,0.95)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(207,216,220,0.9)'
    ctx.lineWidth = 1
    ctx.stroke()

    ctx.font = '700 9px "PingFang SC","Microsoft YaHei",system-ui'
    ctx.fillStyle = '#546E7A'
    ctx.textAlign = 'left'
    ctx.fillText('质量减少', x + 10, y + 16)

    ctx.font = '700 10px "PingFang SC","Microsoft YaHei",system-ui'
    ctx.fillStyle = '#D84315'
    ctx.fillText(`A 杯减少 ${Math.max(0, lostA).toFixed(1)} g`, x + 10, y + 34)
    ctx.fillStyle = '#2E7D9A'
    ctx.fillText(`B 杯减少 ${Math.max(0, lostB).toFixed(1)} g`, x + 10, y + 50)

    const ratio = lostB > 0.01 ? (lostA / lostB) : 0
    ctx.font = '600 9px "PingFang SC","Microsoft YaHei",system-ui'
    ctx.fillStyle = '#455A64'
    ctx.fillText(s.phase === 'done' ? `A 的蒸发量约是 B 的 ${Math.round(ratio)} 倍` : '静置 3 分钟后比较…', x + 10, y + 68)

    ctx.font = '600 8.6px "PingFang SC","Microsoft YaHei",system-ui'
    ctx.fillStyle = '#B26A00'
    ctx.fillText('温度越高，蒸发越快', x + 10, y + 84)
    ctx.restore()
  }

  /* ---------------- 交互 ---------------- */
  function resetKeepPrev(keepPrev) {
    const s = S_.current
    if (keepPrev) {
      if (s.ptsA.length > 5) {
        s.prev = { a: s.ptsA.slice(), b: s.ptsB.slice() }
      }
    } else {
      s.prev = null
    }
    s.phase = 'idle'
    s.heatT = 0
    s.t = 0
    s.paused = false
    s.A = { T: AMB, m: M0 }
    s.B = { T: AMB, m: M0 }
    s.ptsA = []
    s.ptsB = []
  }

  function run() {
    const s = S_.current
    if (s.phase === 'idle') {
      s.phase = 'heating'
      s.heatT = 0
      s.paused = false
    } else if (s.phase === 'stand') {
      s.paused = !s.paused
    } else if (s.phase === 'done') {
      const target = s.target
      resetKeepPrev(true)
      S_.current.target = target
      S_.current.phase = 'heating'
      S_.current.heatT = 0
    }
    bump()
  }

  const s = S_.current
  const lostA = M0 - s.A.m
  const lostB = M0 - s.B.m

  const primaryLabel = s.phase === 'idle'
    ? `🔥 加热 A 杯到 ${s.target} ℃，静置 3 分钟`
    : s.phase === 'heating'
      ? '加热中…'
      : s.phase === 'done'
        ? '↺ 再做一次（曲线留作对照）'
        : s.paused ? '▶ 继续静置' : '⏸ 暂停'

  return (
    <div className="nbev" style={{ ...styles.wrap, ...(compact && portrait ? styles.wrapStack : null) }}>
      <div className="nbev-canvas" style={{ ...styles.pane, ...(compact && portrait ? styles.paneStack : null) }}>
        <div style={styles.canvasWrap}>
          <canvas ref={canvasRef} style={styles.canvas} data-imgs={imgsReady} />
        </div>
      </div>

      <aside style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
        <div style={styles.sideScroll}>
          <div style={styles.head}>
            <div>
              <div style={styles.title}>🧪 蒸发 · 自己动手</div>
              <div style={styles.sub}>两杯等质量的水，只差温度</div>
            </div>
            <span style={styles.badge}>八年级</span>
          </div>

          <div style={styles.readRow}>
            <div style={styles.readCard}>
              <span>计时</span>
              <b style={{ color: '#37474F' }}>{mmss(s.t)}</b>
            </div>
            <div style={styles.readCard}>
              <span>A 杯</span>
              <b style={{ color: '#D84315' }}>{s.A.m.toFixed(1)} g</b>
            </div>
            <div style={styles.readCard}>
              <span>B 杯</span>
              <b style={{ color: '#2E7D9A' }}>{s.B.m.toFixed(1)} g</b>
            </div>
          </div>

          <div style={styles.ctrlRow}>
            <span style={styles.ctrlName}>加热到</span>
            <input type="range" min="40" max="90" step="5" value={s.target}
              onChange={(e) => {
                S_.current.target = +e.target.value
                if (S_.current.phase === 'idle') S_.current.A.T = AMB
                else resetKeepPrev(true)
              }} style={styles.slider} />
            <span style={styles.ctrlVal}>{s.target} ℃</span>
          </div>

          <div style={styles.btnCol}>
            <button type="button" style={styles.primary} onClick={run}>{primaryLabel}</button>
            <button type="button" style={styles.ghost} onClick={() => { resetKeepPrev(true); bump() }}>
              ↺ 重新开始（上次曲线留作对照）
            </button>
          </div>

          <div style={styles.tip}>
            两杯水都是 280 g、表面积相同、都放在同一张桌上，只有温度不同。静置 3 分钟后质量减少得多的那杯，蒸发了更多的水。
          </div>

          <Section title="观察要点" color="#2E7D32">
            <ul style={styles.ul}>
              <li>两杯水的质量、表面积、周围空气流动都必须相同，只改变温度。</li>
              <li>A 杯加热后温度更高，会不断有水蒸气往上升——那都是跑掉的水。</li>
              <li>停止加热后 A 杯慢慢降温，蒸发也随之变慢，曲线慢慢变平。</li>
              <li>质量减少 = 变成水蒸气跑掉的水，减少越多，蒸发越快。</li>
            </ul>
          </Section>

          <Section title="数据记录" color="#1565C0">
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}> </th>
                  <th style={styles.th}>初质量</th>
                  <th style={styles.th}>末温</th>
                  <th style={styles.th}>末质量</th>
                  <th style={styles.th}>减少</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style={{ ...styles.td, color: '#D84315', fontWeight: 700 }}>A 杯</td>
                  <td style={styles.td}>{M0.toFixed(1)} g</td>
                  <td style={styles.td}>{s.A.T.toFixed(1)} ℃</td>
                  <td style={styles.td}>{s.A.m.toFixed(1)} g</td>
                  <td style={{ ...styles.td, color: '#D84315', fontWeight: 700 }}>{lostA.toFixed(1)} g</td>
                </tr>
                <tr>
                  <td style={{ ...styles.td, color: '#2E7D9A', fontWeight: 700 }}>B 杯</td>
                  <td style={styles.td}>{M0.toFixed(1)} g</td>
                  <td style={styles.td}>{s.B.T.toFixed(1)} ℃</td>
                  <td style={styles.td}>{s.B.m.toFixed(1)} g</td>
                  <td style={{ ...styles.td, color: '#2E7D9A', fontWeight: 700 }}>{lostB.toFixed(1)} g</td>
                </tr>
              </tbody>
            </table>
            <div style={{ marginTop: 6, fontSize: 10.5, color: '#78909C' }}>
              {s.phase === 'done'
                ? `温度高的 A 杯多蒸发了 ${(lostA - lostB).toFixed(1)} g 水：水的温度越高，蒸发得越快。`
                : '静置满 3 分钟后，比较两杯质量减少了多少。'}
            </div>
            <div style={{ marginTop: 4, fontSize: 10, color: '#90A4AE', lineHeight: 1.5 }}>
              末质量由蒸发模型实时算出：水温越高，液面上方饱和水汽压越大，单位时间跑掉的水分子越多；A 杯离开加热后逐渐降温，蒸发也随之减慢。
            </div>
          </Section>
        </div>
      </aside>
    </div>
  )
}

function lerp(a, b, t) {
  return a + (b - a) * t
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
  wrap: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#F7FAFD' },
  wrapStack: { flexDirection: 'column' },
  pane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },
  paneStack: { flex: '0 0 auto', height: '44vh', minHeight: 260 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvas: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 12, background: '#F7FAFD', touchAction: 'none' },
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
  readRow: { display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6, marginBottom: 8 },
  readCard: { display: 'flex', flexDirection: 'column', gap: 2, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '6px 8px', fontSize: 10, color: '#78909C' },
  ctrlRow: { display: 'flex', alignItems: 'center', gap: 6, marginTop: 8 },
  ctrlName: { fontSize: 10.5, color: '#546E7A', whiteSpace: 'nowrap', fontWeight: 700 },
  slider: { flex: '1 1 auto', minWidth: 0, accentColor: '#E64A19' },
  ctrlVal: { fontSize: 10.5, color: '#37474F', width: 52, textAlign: 'right' },
  btnCol: { display: 'flex', flexDirection: 'column', gap: 6, marginTop: 10 },
  primary: { width: '100%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8, padding: '10px 8px', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' },
  ghost: { width: '100%', border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 8, padding: '8px', fontSize: 11.5, cursor: 'pointer' },
  tip: { marginTop: 10, fontSize: 11.5, lineHeight: 1.65, color: '#455A64', background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '8px 10px' },
  section: { borderTop: '1px solid #EEF2F6', padding: '8px 0 4px', marginTop: 6 },
  sectionTitle: { fontSize: 11, fontWeight: 800, letterSpacing: 0.4, marginBottom: 5 },
  sectionBody: { fontSize: 11.5, lineHeight: 1.65, color: '#455A64' },
  ul: { margin: 0, paddingLeft: 16 },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: 10.5 },
  th: { borderBottom: '1px solid #E3EAF2', padding: '4px 3px', textAlign: 'left', color: '#78909C', fontWeight: 700 },
  td: { borderBottom: '1px solid #F1F5F9', padding: '5px 3px', color: '#37474F' },
}