import { useEffect, useRef, useState } from 'react'
import { useCompactUI } from '../utils/compactUI'
import { eventToCanvas } from '../utils/pointerPos'
import { chip } from './brownianRig'
import { drawBeakerReal } from './thermalRig'
import { drawIodineHammer } from './phaseChangeRig'

/**
 * NbPhaseChangeLab — 物态变化「自己动手」（碘锤：升华与凝华）
 *
 * 设计要旨
 * 1) 器材 1:1 实物：场景内 1 cm ≈ 13.1 px。250 mL 烧杯 Ø70×95 mm（宽高比 0.74）、
 *    碘锤总长 80 mm（锤头 Ø20×32、柄 Ø7×50），按毫米折算，玻璃用写实画法。
 * 2) 交互就是「动手」：抓住碘锤拖进热水浴 / 冰水浴，松手即定位；拖回台面就是取出。
 * 3) 关键现象放大：右上角放大镜 3.4× 看管腔——紫色碘蒸气 / 针状晶体 / 固态颗粒。
 * 4) 只讲一件事：热水 96 ℃ < 碘熔点 113.7 ℃，碘只能升华，全程没有液态碘。
 */

const DESIGN_W = 900
const DESIGN_H = 560

const BENCH = 206                                            // 台面线（设计坐标）
const BEK = { halfW: 46, rimY: -72, ryRim: 12, ryBot: 9, bottomY: 38, waterY: -24, ryWater: 10 }
const BEAKER_Y = BENCH - (BEK.bottomY + BEK.ryBot)            // 杯底正好落在台面上

const HOT_X = -20
const COLD_X = 150
const REST_X = -250

const HOT_T = 96
const COLD_T = 0                                            // 杯里带浮冰 → 冰水混合物 0 ℃，不能写 12 ℃

const HAMMER_SCALE = 0.82                                     // 128 局部单位 = 80 mm ≈ 105 px（13.1 px/cm）
const HEAD_HALF = 25.6 * HAMMER_SCALE                        // 球头半高 ≈ 21 px，用来「落在」台面/杯底
const REST_Y = BENCH - HEAD_HALF                             // 平放在台面上
const BATH_Y = BEAKER_Y + BEK.bottomY - 20                    // 立在杯底上
const CARD_W = 96
const CARD_H = 100
const CARD_X = -390
const CARD_Y = [-150, -34, 82]

const CARD_DEF = [
  { key: 'hammer', name: '碘锤', sub: '密封玻璃管' },
  { key: 'hot', name: '热水', sub: `约 ${HOT_T} ℃` },
  { key: 'cold', name: '冰水', sub: `约 ${COLD_T} ℃` },
]

export default function NbPhaseChangeLab() {
  const canvasRef = useRef(null)
  const compact = useCompactUI()
  const [, setUi] = useState(0)
  const bump = () => setUi(v => v + 1)

  const S = useRef({
    clock: 0,
    placed: { hammer: false, hot: false, cold: false },
    where: 'rest',            // rest | hot | cold
    phase: 'idle',            // idle | hot | cold | done
    hx: REST_X,
    hy: REST_Y,
    tx: REST_X,
    ty: REST_Y,
    vapor: 0,
    crystals: 0,
    t: 0,
    rows: [],
    q1: null,
    q2: null,
    drag: false,
    hover: null,
  })

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    const R = { W: DESIGN_W, H: DESIGN_H, k: 1 }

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

    let last = performance.now()
    let uiAt = 0
    let raf = 0
    const loop = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      tick(S.current, dt)
      draw(ctx, R, S.current)
      if (now - uiAt > 160) { uiAt = now; bump() }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)

    window.addEventListener('resize', resize)
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null
    if (ro) ro.observe(canvas)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      if (ro) ro.disconnect()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* ---------------- 物理 ---------------- */
  function tick(s, dt) {
    s.clock += dt
    if (!s.placed.hammer) return

    if (s.drag) {
      s.hx += (s.tx - s.hx) * 0.55
      s.hy += (s.ty - s.hy) * 0.55
      return
    }

    const target = s.where === 'hot'
      ? { x: HOT_X, y: BATH_Y }
      : s.where === 'cold'
        ? { x: COLD_X, y: BATH_Y }
        : { x: REST_X, y: REST_Y }
    const kk = Math.min(1, dt * 7)
    s.hx += (target.x - s.hx) * kk
    s.hy += (target.y - s.hy) * kk

    if (s.where === 'hot') {
      s.t += dt
      s.vapor = Math.min(1, s.vapor + dt / 6)
      s.crystals = Math.max(0, s.crystals - dt / 8)
    } else if (s.where === 'cold') {
      s.t += dt
      s.vapor = Math.max(0, s.vapor - dt / 6)
      s.crystals = Math.min(1, s.crystals + dt / 6)
    } else if (s.vapor > 0) {
      /* 取出放回台面：管内 96 ℃ 的饱和碘蒸气落到室温，必然在管壁直接凝华（比浸冰水慢） */
      s.t += dt
      s.vapor = Math.max(0, s.vapor - dt / 11)
      s.crystals = Math.min(1, s.crystals + dt / 11)
    }
  }

  /* ---------------- 绘制 ---------------- */
  function draw(ctx, R, s) {
    ctx.clearRect(0, 0, R.W, R.H)
    const bg = ctx.createLinearGradient(0, 0, 0, R.H)
    bg.addColorStop(0, '#F8FBFE')
    bg.addColorStop(1, '#EDF4F9')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, R.W, R.H)

    ctx.save()
    ctx.translate(R.W * 0.5, R.H * 0.5)
    drawBackdrop(ctx, R)
    drawCards(ctx, s)
    drawBenchItems(ctx, s)
    if (s.placed.hammer) drawHammer(ctx, s)
    drawMagnifier(ctx, s)
    drawHeader(ctx, s)
    drawFoot(ctx)
    ctx.restore()
  }

  function drawBackdrop(ctx, R) {
    const halfW = Math.max(480, R.W * 0.5 + 60)
    const top = -Math.max(300, R.H * 0.5 + 60)

    const wg = ctx.createLinearGradient(0, top, 0, BENCH)
    wg.addColorStop(0, 'rgba(244,249,253,1)')
    wg.addColorStop(1, 'rgba(230,240,247,1)')
    ctx.fillStyle = wg
    ctx.fillRect(-halfW, top, halfW * 2, BENCH - top)

    const tg = ctx.createLinearGradient(0, BENCH, 0, -top)
    tg.addColorStop(0, 'rgba(203,221,232,1)')
    tg.addColorStop(0.4, 'rgba(214,229,238,0.97)')
    tg.addColorStop(1, 'rgba(228,239,245,0.9)')
    ctx.fillStyle = tg
    ctx.fillRect(-halfW, BENCH, halfW * 2, -top - BENCH)

    ctx.beginPath()
    ctx.moveTo(-halfW, BENCH)
    ctx.lineTo(halfW, BENCH)
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'
    ctx.lineWidth = 2.2
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(-halfW, BENCH + 3.5)
    ctx.lineTo(halfW, BENCH + 3.5)
    ctx.strokeStyle = 'rgba(96,132,152,0.3)'
    ctx.lineWidth = 2.6
    ctx.stroke()
  }

  function drawCards(ctx, s) {
    ctx.font = '700 10px "PingFang SC","Microsoft YaHei",system-ui'
    ctx.fillStyle = 'rgba(120,144,156,0.95)'
    ctx.textAlign = 'center'
    ctx.fillText('器材（1:1 实物）', CARD_X, CARD_Y[0] - CARD_H / 2 - 14)

    CARD_DEF.forEach((card, i) => {
      const cy = CARD_Y[i]
      const done = s.placed[card.key]
      ctx.save()
      ctx.beginPath()
      ctx.roundRect(CARD_X - CARD_W / 2, cy - CARD_H / 2, CARD_W, CARD_H, 12)
      ctx.fillStyle = done ? 'rgba(244,251,246,0.99)' : 'rgba(255,255,255,0.97)'
      ctx.fill()
      ctx.strokeStyle = done ? 'rgba(76,150,110,0.62)' : 'rgba(176,190,199,0.9)'
      ctx.lineWidth = done ? 1.5 : 1.1
      ctx.stroke()

      ctx.save()
      ctx.translate(CARD_X - 16, cy - 8)
      if (card.key === 'hammer') {
        ctx.scale(0.34, 0.34)
        ctx.rotate(Math.PI - 0.16)
        ctx.translate(0, -14)
        drawIodineHammer(ctx, { vapor: 0.1, crystals: 0, solid: 1, clock: s.clock })
      } else {
        ctx.scale(0.36, 0.36)
        ctx.translate(0, 14)
        drawBeakerReal(ctx, {
          beaker: BEK,
          hasWater: true,
          liquid: card.key === 'hot'
            ? { top: 'rgba(238,249,253,0.95)', bot: 'rgba(148,204,229,0.97)' }
            : { top: 'rgba(232,248,253,0.96)', bot: 'rgba(126,193,225,0.98)' },
          warm: card.key === 'hot' ? 0.45 : 0,
        })
        if (card.key === 'cold') drawIceCubes(ctx, 1)
      }
      ctx.restore()

      ctx.textAlign = 'left'
      ctx.font = '700 11px "PingFang SC","Microsoft YaHei",system-ui'
      ctx.fillStyle = done ? '#2E7D32' : '#37474F'
      ctx.fillText(card.name, CARD_X + 4, cy + 2)
      ctx.font = '600 9px "PingFang SC","Microsoft YaHei",system-ui'
      ctx.fillStyle = done ? '#66BB6A' : '#90A4AE'
      ctx.fillText(done ? '已上台面 ✓' : card.sub, CARD_X + 4, cy + 17)

      if (done) {
        ctx.strokeStyle = 'rgba(76,150,110,0.55)'
        ctx.lineWidth = 1.6
        ctx.beginPath()
        ctx.arc(CARD_X + CARD_W / 2 - 12, cy - CARD_H / 2 + 12, 7, 0, Math.PI * 2)
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(CARD_X + CARD_W / 2 - 15.5, cy - CARD_H / 2 + 12)
        ctx.lineTo(CARD_X + CARD_W / 2 - 12.6, cy - CARD_H / 2 + 15)
        ctx.lineTo(CARD_X + CARD_W / 2 - 8.4, cy - CARD_H / 2 + 9)
        ctx.stroke()
      }
      ctx.restore()

      canvasRef.current._cards = canvasRef.current._cards || []
      canvasRef.current._cards[i] = {
        x: CARD_X - CARD_W / 2, y: cy - CARD_H / 2, w: CARD_W, h: CARD_H, key: card.key,
      }
    })
  }

  function drawBenchItems(ctx, s) {
    const bath = (cx, hot) => {
      ctx.save()
      ctx.translate(cx, BEAKER_Y)
      drawBeakerReal(ctx, {
        beaker: BEK,
        hasWater: true,
        liquid: hot
          ? { top: 'rgba(238,249,253,0.95)', bot: 'rgba(148,204,229,0.97)' }
          : { top: 'rgba(232,248,253,0.96)', bot: 'rgba(126,193,225,0.98)' },
        warm: hot ? 0.45 : 0,
      })
      if (!hot) drawIceCubes(ctx, 1)
      ctx.restore()

      const on = hot ? s.where === 'hot' : s.where === 'cold'
      chip(ctx, cx, BENCH + 30, 106, 19, hot ? `热水浴 ${HOT_T} ℃` : `冰水浴 ${COLD_T} ℃`, {
        fs: 8.6,
        fill: on
          ? (hot ? 'rgba(255,244,231,0.99)' : 'rgba(232,245,253,0.99)')
          : 'rgba(255,255,255,0.96)',
        stroke: hot ? 'rgba(230,145,40,0.62)' : 'rgba(64,148,196,0.62)',
        color: hot ? '#B26A00' : '#1565C0',
      })
    }

    if (s.placed.hot) bath(HOT_X, true)
    else drawGhost(ctx, HOT_X, '热水')

    if (s.placed.cold) bath(COLD_X, false)
    else drawGhost(ctx, COLD_X, '冰水')
  }

  function drawGhost(ctx, cx, name) {
    ctx.save()
    ctx.translate(cx, BEAKER_Y)
    ctx.beginPath()
    ctx.moveTo(-BEK.halfW, BEK.rimY)
    ctx.lineTo(-BEK.halfW, BEK.bottomY)
    ctx.quadraticCurveTo(0, BEK.bottomY + BEK.ryBot * 2, BEK.halfW, BEK.bottomY)
    ctx.lineTo(BEK.halfW, BEK.rimY)
    ctx.setLineDash([6, 5])
    ctx.strokeStyle = 'rgba(150,168,180,0.65)'
    ctx.lineWidth = 1.4
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(0, BEK.rimY, BEK.halfW, BEK.ryRim, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.font = '700 10px "PingFang SC","Microsoft YaHei",system-ui'
    ctx.fillStyle = 'rgba(144,164,174,0.95)'
    ctx.textAlign = 'center'
    ctx.fillText(name, 0, 2)
    ctx.restore()

    chip(ctx, cx, BENCH + 30, 106, 19, `点左侧「${name}」`, {
      fs: 8.4, fill: 'rgba(255,255,255,0.92)', stroke: 'rgba(176,190,199,0.8)', color: '#90A4AE',
    })
  }

  function drawIceCubes(ctx, alpha = 1) {
    /* 冰浮在水面上：冰块中心压在水面线附近，一半露出水面 */
    const cubes = [[-17, BEK.waterY - 3, 0.85], [8, BEK.waterY - 9, 0.7]]
    cubes.forEach(([ix, iy, sc]) => {
      ctx.save()
      ctx.translate(ix, iy)
      ctx.rotate(0.26 * sc)
      ctx.beginPath()
      ctx.roundRect(-10 * sc, -7 * sc, 20 * sc, 14 * sc, 3 * sc)
      const g = ctx.createLinearGradient(-10, -7, 10, 7)
      g.addColorStop(0, 'rgba(255,255,255,0.95)')
      g.addColorStop(1, 'rgba(178,222,242,0.9)')
      ctx.globalAlpha = alpha
      ctx.fillStyle = g
      ctx.fill()
      ctx.strokeStyle = 'rgba(130,180,208,0.75)'
      ctx.lineWidth = 0.9
      ctx.stroke()
      ctx.restore()
    })
  }

  function drawHammer(ctx, s) {
    const solid = Math.max(0.3, 1 - s.vapor * 0.72)
    ctx.save()
    ctx.translate(s.hx, s.hy)
    ctx.scale(HAMMER_SCALE, HAMMER_SCALE)
    ctx.rotate(Math.PI - 0.16)
    drawIodineHammer(ctx, { vapor: s.vapor, crystals: s.crystals, solid, clock: s.clock })
    ctx.restore()

    /* 泡在水里：只给碘锤附近压一条水色，做出「浸在液体中」的质感 */
    if (!s.drag && (s.where === 'hot' || s.where === 'cold')) {
      const cx = s.where === 'hot' ? HOT_X : COLD_X
      ctx.save()
      ctx.translate(cx, BEAKER_Y)
      ctx.beginPath()
      ctx.moveTo(-BEK.halfW, BEK.waterY)
      ctx.lineTo(-BEK.halfW, BEK.bottomY)
      ctx.quadraticCurveTo(0, BEK.bottomY + BEK.ryBot * 2, BEK.halfW, BEK.bottomY)
      ctx.lineTo(BEK.halfW, BEK.waterY)
      ctx.ellipse(0, BEK.waterY, BEK.halfW, BEK.ryWater, 0, 0, Math.PI, true)
      ctx.closePath()
      ctx.clip()
      const lx = s.hx - cx
      const x0 = Math.max(-BEK.halfW, lx - 28)
      const x1 = Math.min(BEK.halfW, lx + 28)
      ctx.fillStyle = 'rgba(126,192,222,0.26)'
      ctx.fillRect(x0, BEK.waterY - 3, x1 - x0, BEK.bottomY + BEK.ryBot * 2 - BEK.waterY)
      ctx.restore()
    }

    if (s.drag) {
      ctx.save()
      ctx.setLineDash([5, 5])
      ctx.strokeStyle = 'rgba(120,144,156,0.75)'
      ctx.lineWidth = 1.3
      ctx.beginPath()
      ctx.arc(s.hx, s.hy, 44, 0, Math.PI * 2)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.restore()
    }
  }

  /* 放大镜：2.0× 看管腔内的物态变化（球头 Ø2 cm 放大后正好填满镜面） */
  function drawMagnifier(ctx, s) {
    if (!s.placed.hammer) return
    const R = 80
    const mx = 318
    const my = -108

    ctx.save()
    ctx.beginPath()
    ctx.moveTo(mx - R * 0.72, my + R * 0.66)
    ctx.lineTo(s.hx + 8, s.hy - 10)
    ctx.strokeStyle = 'rgba(140,120,160,0.4)'
    ctx.lineWidth = 1.2
    ctx.setLineDash([5, 4])
    ctx.stroke()
    ctx.restore()

    ctx.save()
    ctx.beginPath()
    ctx.arc(mx, my, R, 0, Math.PI * 2)
    ctx.fillStyle = '#FFFFFF'
    ctx.fill()
    ctx.clip()
    ctx.save()
    ctx.translate(mx, my + 20)
    ctx.scale(1.62, 1.62)
    drawIodineHammer(ctx, {
      vapor: s.vapor,
      crystals: s.crystals,
      solid: Math.max(0.3, 1 - s.vapor * 0.72),
      clock: s.clock,
    })
    ctx.restore()
    ctx.restore()

    ctx.beginPath()
    ctx.arc(mx, my, R, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(126,110,146,0.75)'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(mx, my, R + 3.5, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(255,255,255,0.92)'
    ctx.lineWidth = 2.4
    ctx.stroke()

    chip(ctx, mx, my - R - 2, 92, 17, '管内放大 ×2', {
      fs: 8.4, fill: 'rgba(255,255,255,0.97)', stroke: 'rgba(140,120,160,0.5)', color: '#6A1B9A',
    })

    const vaporOn = s.vapor > 0.28
    chip(ctx, mx, my + R + 2, 98, 17, vaporOn ? '紫色碘蒸气' : s.crystals > 0.28 ? '内壁针状晶体' : '固态碘颗粒', {
      fs: 8.4,
      fill: vaporOn ? 'rgba(248,238,252,0.98)' : 'rgba(255,255,255,0.97)',
      stroke: vaporOn ? 'rgba(140,80,160,0.55)' : 'rgba(120,144,156,0.45)',
      color: vaporOn ? '#6A1B9A' : '#455A64',
    })
  }

  function drawHeader(ctx, s) {
    const step = s.phase === 'done' ? 4
      : s.where === 'cold' ? 3
        : s.where === 'hot' ? 2
          : (s.placed.hammer && s.placed.hot && s.placed.cold) ? 2 : 1

    const steps = ['① 器材上台面', '② 浸入热水', '③ 移入冰水', '④ 完成']
    steps.forEach((label, i) => {
      const on = step > i
      const cur = step === i + 1
      chip(ctx, -336 + i * 96, -238, 90, 21, label, {
        fs: 8.4,
        fill: cur ? 'rgba(255,248,235,0.99)' : on ? 'rgba(240,250,244,0.98)' : 'rgba(255,255,255,0.9)',
        stroke: cur ? 'rgba(230,145,40,0.7)' : on ? 'rgba(76,150,110,0.55)' : 'rgba(176,190,199,0.75)',
        color: cur ? '#B26A00' : on ? '#2E7D32' : '#90A4AE',
      })
    })

    const text = s.phase === 'done'
      ? '两步都做完了：升华吸热、凝华放热，全程没有液态碘'
      : s.where === 'hot'
        ? '碘在升华：管内紫色碘蒸气越来越浓（吸热）'
        : s.where === 'cold'
          ? '碘在凝华：紫色变淡，内壁长出针状晶体（放热）'
          : s.vapor > 0.04
            ? '取出后台面冷却：管内碘蒸气也在管壁慢慢凝华（放热）'
            : s.drag
            ? '松手就放进去：拖到热水浴里'
            : (!s.placed.hot || !s.placed.cold)
              ? '先把器材放上台面：点左侧器材卡'
              : '抓住碘锤，拖进热水浴'
    chip(ctx, 214, -238, 330, 24, text, {
      fs: 9.4,
      fill: s.phase === 'done' ? 'rgba(240,250,244,0.99)' : 'rgba(255,255,255,0.97)',
      stroke: s.phase === 'done' ? 'rgba(76,150,110,0.6)' : 'rgba(120,144,156,0.4)',
      color: s.phase === 'done' ? '#2E7D32' : '#455A64',
    })
  }

  function drawFoot(ctx) {
    chip(ctx, 0, BENCH + 62, 476, 22, '碘熔点 113.7 ℃ ＞ 热水 96 ℃：碘不会熔化，只能直接升华', {
      fs: 9.2, fill: 'rgba(255,248,225,0.98)', stroke: 'rgba(255,182,60,0.6)', color: '#B26A00',
    })
  }

  /* ---------------- 交互 ---------------- */
  const toDesign = (e) => {
    const canvas = canvasRef.current
    const { x, y } = eventToCanvas(canvas, e)
    const k = Math.min(canvas.clientWidth / DESIGN_W, canvas.clientHeight / DESIGN_H) || 1
    return {
      x: (x - canvas.clientWidth / 2) / k,
      y: (y - canvas.clientHeight / 2) / k,
    }
  }

  const inRect = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h

  const hammerBounds = (s) => ({ x: s.hx - 26, y: s.hy - 84, w: 52, h: 104 })

  function onPointerDown(e) {
    const s = S.current
    const p = toDesign(e)
    const cards = canvasRef.current._cards || []
    for (const c of cards) {
      if (s.placed[c.key] || !inRect(p, c)) continue
      s.placed = { ...s.placed, [c.key]: true }
      if (c.key === 'hammer') {
        s.hx = REST_X
        s.hy = REST_Y
        s.tx = s.hx
        s.ty = s.hy
        s.where = 'rest'
      }
      bump()
      return
    }
    if (s.placed.hammer && inRect(p, hammerBounds(s))) {
      s.drag = true
      s.tx = p.x
      s.ty = p.y
      if (canvasRef.current.setPointerCapture) canvasRef.current.setPointerCapture(e.pointerId)
    }
  }

  function onPointerMove(e) {
    const s = S.current
    if (!s.drag) return
    const p = toDesign(e)
    s.tx = p.x
    s.ty = p.y
    s.hover = (s.placed.hot && p.x > HOT_X - BEK.halfW && p.x < HOT_X + BEK.halfW)
      ? 'hot'
      : (s.placed.cold && p.x > COLD_X - BEK.halfW && p.x < COLD_X + BEK.halfW)
        ? 'cold'
        : null
  }

  function onPointerUp(e) {
    const s = S.current
    if (!s.drag) return
    s.drag = false
    if (canvasRef.current.releasePointerCapture) canvasRef.current.releasePointerCapture(e.pointerId)
    const p = toDesign(e)
    const dropHot = s.placed.hot && p.x > HOT_X - BEK.halfW && p.x < HOT_X + BEK.halfW
    const dropCold = s.placed.cold && p.x > COLD_X - BEK.halfW && p.x < COLD_X + BEK.halfW
    const next = dropHot ? 'hot' : dropCold ? 'cold' : 'rest'

    if (next !== s.where) {
      s.where = next
      if (next === 'hot') {
        s.phase = 'hot'
        if (!s.rows.some(r => r.k === 1)) {
          s.rows = [...s.rows, {
            k: 1, act: '① 放入热水', see: '出现紫色气体，碘颗粒变少', change: '升华', heat: '吸热',
          }]
        }
      }
      if (next === 'cold') {
        s.phase = 'cold'
        if (!s.rows.some(r => r.k === 2)) {
          s.rows = [...s.rows, {
            k: 2, act: '② 放入冰水', see: '紫色变淡，内壁长出针状晶体', change: '凝华', heat: '放热',
          }]
          setTimeout(() => {
            if (S.current.where === 'cold') { S.current.phase = 'done'; bump() }
          }, 4200)
        }
      }
      if (next === 'rest' && s.phase === 'done') s.phase = 'cold'
    }
    s.hover = null
    bump()
  }

  function placeAll() {
    const s = S.current
    s.placed = { hammer: true, hot: true, cold: true }
    s.hx = REST_X
    s.hy = REST_Y
    s.tx = s.hx
    s.ty = s.hy
    bump()
  }

  function again() {
    const s = S.current
    s.vapor = 0
    s.crystals = 0
    s.where = 'rest'
    s.phase = 'idle'
    s.rows = []
    s.q1 = null
    s.q2 = null
    s.hx = REST_X
    s.hy = REST_Y
    s.tx = s.hx
    s.ty = s.hy
    s.t = 0
    bump()
  }

  const s = S.current
  const ready = s.placed.hammer && s.placed.hot && s.placed.cold
  const done = s.phase === 'done'

  const q1Options = [
    { k: 'a', t: '碘先熔化成液态，再汽化成紫色气体', ok: false },
    { k: 'b', t: '固态碘直接升华成气态', ok: true },
  ]
  const q2Options = [
    { k: 'a', t: '碘蒸气液化成液态碘', ok: false },
    { k: 'b', t: '碘蒸气直接凝华成固态碘', ok: true },
  ]

  return (
    <div className="scene-split nbpc" style={styles.wrap}>
      <div className="scene-canvas nbpc-canvas" style={styles.pane}>
        <canvas
          ref={canvasRef}
          style={{
            width: '100%',
            height: '100%',
            display: 'block',
            touchAction: 'none',
            cursor: s.drag ? 'grabbing' : 'default',
          }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        />
      </div>

      <aside className="scene-side" style={{ ...styles.side, ...(compact ? styles.sideCompact : null) }}>
        <div style={styles.head}>
          <div>
            <div style={styles.title}>🧪 碘锤 · 自己动手</div>
            <div style={styles.sub}>热水浴升华 → 冰水浴凝华</div>
          </div>
          <span style={styles.badge}>八年级</span>
        </div>

        <div style={styles.reads}>
          <div>
            <div style={styles.readK}>位置</div>
            <div style={styles.readV}>
              {s.where === 'hot' ? '热水浴' : s.where === 'cold' ? '冰水浴' : '台面'}
            </div>
          </div>
          <div>
            <div style={styles.readK}>碘蒸气</div>
            <div style={{ ...styles.readV, color: '#7B1FA2' }}>{Math.round(s.vapor * 100)}%</div>
          </div>
          <div>
            <div style={styles.readK}>内壁晶体</div>
            <div style={{ ...styles.readV, color: '#4A148C' }}>{Math.round(s.crystals * 100)}%</div>
          </div>
        </div>

        {ready
          ? <button type="button" style={styles.primary} onClick={again}>↻ 再做一次</button>
          : <button type="button" style={styles.primary} onClick={placeAll}>⚙ 一键把三件器材放上台面</button>}

        <p style={styles.note}>
          碘锤是一只密封玻璃管，底部装着暗紫色的固态碘颗粒。抓住它拖进热水浴，管里会充满紫色气体；
          再拖进冰水浴（0 ℃，杯里带浮冰），紫色慢慢变淡，内壁上长出一层针状晶体。
        </p>

        <div style={styles.secTitle}>数据记录</div>
        <table style={styles.table}>
          <thead>
            <tr>
              <th style={styles.th}>操作</th>
              <th style={styles.th}>现象</th>
              <th style={styles.th}>变化</th>
              <th style={styles.th}>热</th>
            </tr>
          </thead>
          <tbody>
            {[1, 2].map(k => {
              const row = s.rows.find(r => r.k === k)
              return (
                <tr key={k}>
                  <td style={styles.td}>{k === 1 ? '① 放入热水' : '② 放入冰水'}</td>
                  <td style={styles.td}>{row ? row.see : '—'}</td>
                  <td style={{ ...styles.td, color: row ? '#6A1B9A' : '#B0BEC5', fontWeight: 700 }}>
                    {row ? row.change : '—'}
                  </td>
                  <td style={{
                    ...styles.td,
                    color: row ? (row.heat === '吸热' ? '#C62828' : '#1565C0') : '#B0BEC5',
                    fontWeight: 700,
                  }}>
                    {row ? row.heat : '—'}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>

        <div style={styles.secTitle}>想一想</div>
        <div style={styles.q}>1. 紫色碘蒸气是哪来的？</div>
        {q1Options.map(o => (
          <button
            key={o.k}
            type="button"
            style={qStyle(s.q1, o.k, o.ok)}
            onClick={() => { s.q1 = o.k; bump() }}
          >
            {o.t}
          </button>
        ))}
        {s.q1 && (
          <div style={s.q1 === 'b' ? styles.ok : styles.bad}>
            {s.q1 === 'b'
              ? '✓ 对。热水只有 96 ℃，达不到碘的熔点 113.7 ℃，碘熔不了，只能直接升华。'
              : '✗ 再想想：碘熔点 113.7 ℃，热水才 96 ℃，管里不会出现液态碘。'}
          </div>
        )}

        <div style={styles.q}>2. 内壁的针状晶体是哪来的？</div>
        {q2Options.map(o => (
          <button
            key={o.k}
            type="button"
            style={qStyle(s.q2, o.k, o.ok)}
            onClick={() => { s.q2 = o.k; bump() }}
          >
            {o.t}
          </button>
        ))}
        {s.q2 && (
          <div style={s.q2 === 'b' ? styles.ok : styles.bad}>
            {s.q2 === 'b'
              ? '✓ 对。碘蒸气遇冷直接变成固态碘，在内壁长成针状——这是凝华，放热。'
              : '✗ 再想想：管内自始至终没有液态碘，是气态直接变回固态（凝华）。'}
          </div>
        )}

        {done && (
          <div style={styles.conclusion}>
            <b>结论：</b>固态碘 ⇄ 紫色碘蒸气，中间没有液态碘。升华吸热、凝华放热，两步都不经过熔化与液化。
          </div>
        )}

        <p style={styles.foot}>碘熔点 113.7 ℃ ＞ 热水 96 ℃：碘不会熔化，只能直接升华。</p>
      </aside>
    </div>
  )
}

function qStyle(picked, key, correct) {
  const base = {
    width: '100%', textAlign: 'left', padding: '8px 10px', marginTop: 6,
    borderRadius: 8, fontSize: 12, lineHeight: 1.45, cursor: 'pointer',
    background: '#fff', border: '1px solid #E3EAF2', color: '#37474F',
  }
  if (picked !== key) return base
  return correct
    ? { ...base, background: '#EAF7EE', border: '1.5px solid #66BB6A', color: '#2E7D32', fontWeight: 700 }
    : { ...base, background: '#FDECEA', border: '1.5px solid #EF9A9A', color: '#C62828' }
}

const styles = {
  wrap: { display: 'flex', flex: 1, minHeight: 0, gap: 10, padding: '8px 10px 10px' },
  pane: { flex: 1, minWidth: 0, display: 'flex', alignItems: 'stretch', justifyContent: 'center' },
  side: {
    width: 306, flexShrink: 0, overflowY: 'auto', background: '#fff',
    border: '1px solid #E6EDF4', borderRadius: 12, padding: '10px 12px 12px',
  },
  sideCompact: { width: 272 },
  head: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  title: { fontSize: 15, fontWeight: 800, color: '#1B2B36' },
  sub: { fontSize: 11, color: '#78909C', marginTop: 2 },
  badge: { fontSize: 10, color: '#1E88E5', background: '#E7F3FE', borderRadius: 999, padding: '2px 8px' },
  reads: {
    display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6, marginTop: 10,
    background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '7px 9px',
  },
  readK: { fontSize: 10, color: '#78909C' },
  readV: { fontSize: 13, fontWeight: 800, color: '#263238', marginTop: 2 },
  primary: {
    width: '100%', marginTop: 10, padding: '9px 10px', borderRadius: 9, border: '1px solid #FFCC80',
    background: '#FFF6E5', color: '#B26A00', fontWeight: 800, fontSize: 13, cursor: 'pointer',
  },
  note: { fontSize: 11.5, lineHeight: 1.62, color: '#546E7A', margin: '10px 0 0' },
  secTitle: { fontSize: 12, fontWeight: 800, color: '#37474F', margin: '12px 0 4px' },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: 10.5 },
  th: { textAlign: 'left', color: '#78909C', fontWeight: 700, borderBottom: '1px solid #E6EDF4', padding: '4px 3px' },
  td: { borderBottom: '1px solid #F1F5F9', padding: '5px 3px', color: '#37474F', lineHeight: 1.4 },
  q: { fontSize: 12, fontWeight: 700, color: '#37474F', marginTop: 10 },
  ok: { marginTop: 6, fontSize: 11, lineHeight: 1.55, color: '#2E7D32', background: '#EAF7EE', borderRadius: 8, padding: '7px 9px' },
  bad: { marginTop: 6, fontSize: 11, lineHeight: 1.55, color: '#C62828', background: '#FDECEA', borderRadius: 8, padding: '7px 9px' },
  conclusion: {
    marginTop: 10, fontSize: 11.5, lineHeight: 1.6, color: '#2E7D32', background: '#EFF9F1',
    border: '1px solid #B7E1C4', borderRadius: 9, padding: '9px 10px',
  },
  foot: { margin: '12px 0 0', fontSize: 10, color: '#90A4AE', textAlign: 'center' },
}