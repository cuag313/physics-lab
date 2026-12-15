import { useEffect, useRef, useState } from 'react'
import { useCompactUI } from '../utils/compactUI'
import { chip } from './brownianRig'
import {
  RIG, drawBeakerReal, drawBurner, drawFlame, drawGauze, drawIronStand, drawThermometer,
} from './thermalRig'
import { drawIodineHammer, drawSteam } from './phaseChangeRig'

/**
 * NbPhaseChangeLab — 物态变化「自己动手」：碘的升华与凝华（水浴法）
 *
 * 参照 NB 的同名实验重做：
 *   铁架台 + 石棉网 + 250 mL 烧杯（装水）+ 温度计 + 酒精灯，碘锤立在烧杯水里做水浴；
 *   点燃酒精灯 → 水温升到 96 ℃（低于碘熔点 113.7 ℃）→ 碘只升华；
 *   取出碘锤放进冰水 → 碘蒸气直接凝华成针状晶体。
 *
 * 关键设计
 * 1) 器材 1:1 实物：本场景 1 cm = 13.1 px。thermalRig 的 RIG 按 16 单位/cm 画，
 *    整套器材统一 ctx.scale(13.1/16) 复用，尺寸不打折；250 mL 烧杯 Ø70×95 mm、
 *    碘锤总长 80 mm（球头 Ø20×32、柄 Ø7×48）。
 * 2) 只讲一件事：水浴 96 ℃ ＜ 碘熔点 113.7 ℃ → 碘不能熔化，只能升华；
 *    侧栏专门解释"为什么不用酒精灯直接烧碘锤"（外焰约 400 ℃，会先熔化再汽化）。
 * 3) 温度计测水温，读数跟着水浴走，撤火后缓慢回落。
 */

const DESIGN_W = 900
const DESIGN_H = 560
const BENCH = 206

const SC = 13.1 / 16                       // 13.1 px/cm ÷ 16 单位/cm
const GX = -80                             // 水浴装置（烧杯中心）的设计坐标
const GY = BENCH - 139 * SC                 // 铁架台底座落在台面上

/* 250 mL 烧杯：16 单位/cm 下 Ø70×95 mm → 宽 112、通高 152（含杯口 13、杯底 7.5） */
const B16 = { ...RIG.beaker, rimY: -101.5, waterY: -30 }

/* 右侧冰水杯：设计坐标下 13.1 px/cm → 宽 92、通高 131 */
const BEK = { halfW: 46, rimY: -72, ryRim: 12, ryBot: 9, bottomY: 38, waterY: -24, ryWater: 10 }
const ICE_X = 208
const ICE_Y = BENCH - (BEK.bottomY + BEK.ryBot)

const HS = 0.819                           // 128 局部单位 × 0.819 = 104.8 px = 8.0 cm
const BATH_POS = { x: GX - 22 * SC, y: GY + 10 * SC }
const ICE_POS = { x: ICE_X, y: ICE_Y + 15 }

const ROOM_T = 24
const BATH_T = 96

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

export default function NbPhaseChangeLab() {
  const canvasRef = useRef(null)
  const compact = useCompactUI()
  const [, setUi] = useState(0)
  const bump = () => setUi(v => v + 1)

  const S = useRef({
    clock: 0,
    heat: false,
    waterT: ROOM_T,
    where: 'bath',              // bath | ice
    hx: BATH_POS.x,
    hy: BATH_POS.y,
    vapor: 0,
    crystals: 0,
    rows: [],
    q1: null,
    q2: null,
    q3: null,
    done: false,
  })

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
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

    /* 水浴：点燃酒精灯升到 96 ℃（水不沸腾，也低于碘熔点），撤火后慢慢回落 */
    if (s.heat) s.waterT = Math.min(BATH_T, s.waterT + 5.2 * dt)
    else s.waterT = Math.max(ROOM_T - 2, s.waterT - 2.0 * dt)

    /* 碘锤：泡在热水里且水温够高才升华；拿出来（冰水或台面）就凝华 */
    if (s.where === 'bath') {
      if (s.waterT > 70) {
        s.vapor = Math.min(1, s.vapor + (dt * (s.waterT - 70)) / 26 / 7)
        s.crystals = Math.max(0, s.crystals - dt / 10)
      }
    } else {
      const fast = s.where === 'ice' ? 5 : 11
      s.vapor = Math.max(0, s.vapor - dt / fast)
      s.crystals = Math.min(1, s.crystals + dt / (fast + 1))
    }

    /* 碘锤位置：两处目标点之间平滑移动 */
    const tgt = s.where === 'bath' ? BATH_POS : ICE_POS
    const kk = Math.min(1, dt * 6)
    s.hx += (tgt.x - s.hx) * kk
    s.hy += (tgt.y - s.hy) * kk

    /* 数据记录 */
    if (s.where === 'bath' && s.vapor > 0.10 && !s.rows.some(r => r.k === 1)) {
      s.rows = [...s.rows, {
        k: 1, act: '① 水浴加热', see: '出现紫色气体，碘颗粒变少', change: '升华', heat: '吸热',
      }]
    }
    if (s.where === 'ice' && s.crystals > 0.10 && !s.rows.some(r => r.k === 2)) {
      s.rows = [...s.rows, {
        k: 2, act: '② 放进冰水', see: '紫色变淡，内壁长出针状晶体', change: '凝华', heat: '放热',
      }]
    }
    if (!s.done && s.crystals > 0.86) s.done = true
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
    drawApparatus(ctx, s)
    drawIceBeaker(ctx, s)
    drawHammer(ctx, s)
    if (s.where === 'bath') {
      waterTint(ctx, GX, GY + B16.waterY * SC, 56 * SC, GY + 37.5 * SC, 8.5, 0.16)
    }
    drawMagnifier(ctx, s)
    drawInfoCard(ctx)
    drawHeader(ctx, s)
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

  /* 水浴装置：thermalRig 按 16 单位/cm 画，这里整体 ×0.819 落到 13.1 px/cm，尺寸不变形 */
  function drawApparatus(ctx, s) {
    ctx.save()
    ctx.translate(GX, GY)
    ctx.scale(SC, SC)

    drawIronStand(ctx, {
      rig: RIG,
      jaw: { x: RIG.tube.x, y: RIG.topBar.y + RIG.topBar.h / 2, rx: 12, ry: 5.5 },
    })
    drawBurner(ctx, { capOff: s.heat, rig: RIG })
    drawGauze(ctx, 'back', RIG)

    drawBeakerReal(ctx, {
      beaker: B16,
      hasWater: true,
      levelY: B16.waterY,
      warm: clamp((s.waterT - ROOM_T) / (BATH_T - ROOM_T), 0, 1),
      tube: () => drawThermometer(ctx, {
        x: RIG.tube.x,
        temp: s.waterT,
        labels: false,
        ticks: 'coarse',
        tMin: 0,
        tMax: 110,
      }),
    })

    drawGauze(ctx, 'front', RIG)
    drawFlame(ctx, { on: s.heat, t: s.clock })

    /* 热水会冒"白气"（小水珠），不是水蒸气 */
    if (s.waterT > 72) {
      drawSteam(ctx, {
        x: 4,
        y: B16.rimY - 2,
        intensity: clamp((s.waterT - 72) / 26, 0, 1) * 0.5,
        clock: s.clock,
        width: 92,
        count: 8,
        rise: 62,
      })
    }
    ctx.restore()

    /* 读数贴纸 */
    const tx = GX + RIG.tube.x * SC + 10
    const ty = GY + (RIG.tube.top + 12) * SC
    chip(ctx, tx + 56, ty, 96, 19, `水温 ${s.waterT.toFixed(0)} ℃`, {
      fs: 9,
      fill: 'rgba(255,255,255,0.97)',
      stroke: s.waterT > 88 ? 'rgba(230,110,40,0.65)' : 'rgba(120,144,156,0.5)',
      color: s.waterT > 88 ? '#C62828' : '#455A64',
    })
    chip(ctx, GX - 4, BENCH + 32, 150, 20, `水浴 ${s.waterT.toFixed(0)} ℃ ＜ 碘熔点 113.7 ℃`, {
      fs: 8.4,
      fill: 'rgba(255,248,225,0.98)',
      stroke: 'rgba(255,182,60,0.55)',
      color: '#B26A00',
    })
  }

  function drawIceBeaker(ctx, s) {
    const on = s.where === 'ice'
    ctx.save()
    ctx.translate(ICE_X, ICE_Y)
    drawBeakerReal(ctx, {
      beaker: BEK,
      hasWater: true,
      liquid: { top: 'rgba(232,248,253,0.96)', bot: 'rgba(126,193,225,0.98)' },
      levelY: BEK.waterY,
    })
    drawIceCubes(ctx)
    ctx.restore()

    chip(ctx, ICE_X, ICE_Y + BEK.rimY - 26, 104, 19, '冰水 0 ℃', {
      fs: 8.8,
      fill: on ? 'rgba(232,245,253,0.99)' : 'rgba(255,255,255,0.96)',
      stroke: on ? 'rgba(64,148,196,0.72)' : 'rgba(176,190,199,0.82)',
      color: on ? '#1565C0' : '#78909C',
    })
  }

  function drawIceCubes(ctx) {
    /* 冰只画在杯壁以内，别让它冒出杯口 */
    ctx.save()
    ctx.beginPath()
    ctx.rect(-BEK.halfW + 4, BEK.rimY + 8, BEK.halfW * 2 - 8, BEK.bottomY - BEK.rimY)
    ctx.clip()
    ;[[-18, BEK.waterY + 6, 1], [16, BEK.waterY - 2, 0.86]].forEach(([ix, iy, sc]) => {
      ctx.save()
      ctx.translate(ix, iy)
      ctx.rotate(0.26 * sc)
      ctx.beginPath()
      ctx.roundRect(-10 * sc, -7 * sc, 20 * sc, 14 * sc, 3 * sc)
      const g = ctx.createLinearGradient(-10, -7, 10, 7)
      g.addColorStop(0, 'rgba(255,255,255,0.96)')
      g.addColorStop(1, 'rgba(178,222,242,0.92)')
      ctx.fillStyle = g
      ctx.fill()
      ctx.strokeStyle = 'rgba(130,180,208,0.8)'
      ctx.lineWidth = 0.9
      ctx.stroke()
      ctx.restore()
    })
    ctx.restore()
  }

  function drawHammer(ctx, s) {
    ctx.save()
    ctx.translate(s.hx, s.hy)
    ctx.scale(HS, HS)
    drawIodineHammer(ctx, {
      vapor: s.vapor,
      crystals: s.crystals,
      solid: Math.max(0.3, 1 - s.vapor * 0.72),
      clock: s.clock,
      stemUp: true,
    })
    ctx.restore()
  }

  /* 泡在水里的那截压一层水色，读起来才像"浸在水浴里" */
  function waterTint(ctx, cx, top, halfW, botY, ry, alpha) {
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(cx - halfW, top)
    ctx.lineTo(cx - halfW, botY)
    ctx.quadraticCurveTo(cx, botY + ry * 1.6, cx + halfW, botY)
    ctx.lineTo(cx + halfW, top)
    ctx.closePath()
    ctx.fillStyle = `rgba(126,192,222,${alpha})`
    ctx.fill()
    ctx.restore()
  }

  /* 放大镜：×2 看管腔里的物态变化 */
  function drawMagnifier(ctx, s) {
    const R = 74
    const mx = 330
    const my = -96

    ctx.save()
    ctx.beginPath()
    ctx.moveTo(mx - R * 0.7, my + R * 0.7)
    ctx.lineTo(s.hx + 10, s.hy - 8)
    ctx.strokeStyle = 'rgba(140,120,160,0.38)'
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
    ctx.translate(mx, my + 4)
    ctx.scale(1.3, 1.3)
    drawIodineHammer(ctx, {
      vapor: s.vapor,
      crystals: s.crystals,
      solid: Math.max(0.3, 1 - s.vapor * 0.72),
      clock: s.clock,
      stemUp: true,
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

    chip(ctx, mx, my - R - 4, 92, 17, '管内放大 ×2', {
      fs: 8.4, fill: 'rgba(255,255,255,0.97)', stroke: 'rgba(140,120,160,0.5)', color: '#6A1B9A',
    })
    const vaporOn = s.vapor > 0.28
    chip(ctx, mx, my + R + 4, 100, 17,
      vaporOn ? '紫色碘蒸气' : s.crystals > 0.28 ? '内壁针状晶体' : '固态碘颗粒', {
        fs: 8.4,
        fill: vaporOn ? 'rgba(248,238,252,0.98)' : 'rgba(255,255,255,0.97)',
        stroke: vaporOn ? 'rgba(140,80,160,0.55)' : 'rgba(120,144,156,0.45)',
        color: vaporOn ? '#6A1B9A' : '#455A64',
      })
  }

  /* 左上角温度清单：把"为什么水浴"的数字摆在台面上 */
  function drawInfoCard(ctx) {
    const x = -376
    const y = -268
    const w = 214
    const h = 96
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, 10)
    ctx.fillStyle = 'rgba(255,255,255,0.97)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(176,196,210,0.7)'
    ctx.lineWidth = 1.2
    ctx.stroke()

    ctx.fillStyle = '#37474F'
    ctx.font = '700 10px "PingFang SC", "Microsoft YaHei", sans-serif'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText('关键温度', x + 12, y + 15)

    const rows = [
      ['碘', '熔点 113.7 ℃ · 沸点 184.3 ℃', '#6A1B9A'],
      ['水浴', '最高 96 ℃（水不沸腾）', '#1565C0'],
      ['火焰', '外焰约 400 ℃ ＞ 熔点', '#C62828'],
    ]
    rows.forEach(([k, v, c], i) => {
      const ry = y + 38 + i * 20
      ctx.beginPath()
      ctx.arc(x + 16, ry, 2.6, 0, Math.PI * 2)
      ctx.fillStyle = c
      ctx.fill()
      ctx.fillStyle = '#78909C'
      ctx.font = '9px "PingFang SC", "Microsoft YaHei", sans-serif'
      ctx.fillText(k, x + 24, ry)
      ctx.fillStyle = c
      ctx.font = '700 9.4px "PingFang SC", "Microsoft YaHei", sans-serif'
      ctx.fillText(v, x + 54, ry)
    })
    ctx.restore()
  }

  function drawHeader(ctx, s) {
    const text = s.where === 'ice'
      ? '放进冰水：紫色变淡，内壁长出针状晶体（凝华 · 放热）'
      : s.heat
        ? '水浴加热中：管内紫色碘蒸气越来越浓（升华 · 吸热）'
        : (s.vapor > 0.05 ? '撤火后台面冷却：管内碘蒸气慢慢凝华（放热）' : '点燃酒精灯，用热水浴给碘锤加热')
    const hot = s.where === 'bath' && s.heat
    chip(ctx, 96, -262, 470, 24, text, {
      fs: 9.6,
      fill: hot ? 'rgba(252,240,248,0.99)' : 'rgba(255,255,255,0.97)',
      stroke: hot ? 'rgba(140,80,160,0.6)' : 'rgba(120,144,156,0.4)',
      color: hot ? '#6A1B9A' : '#455A64',
    })
  }

  /* ---------------- 交互 ---------------- */
  function toggleHeat() {
    const s = S.current
    s.heat = !s.heat
    if (s.heat && s.where !== 'bath') s.where = 'bath'
    bump()
  }

  function togglePlace() {
    const s = S.current
    s.where = s.where === 'bath' ? 'ice' : 'bath'
    bump()
  }

  function again() {
    const s = S.current
    s.heat = false
    s.waterT = ROOM_T
    s.where = 'bath'
    s.vapor = 0
    s.crystals = 0
    s.rows = []
    s.q1 = null
    s.q2 = null
    s.q3 = null
    s.done = false
    s.hx = BATH_POS.x
    s.hy = BATH_POS.y
    bump()
  }

  const s = S.current

  const q1Options = [
    { k: 'a', t: '热水浴最高 96 ℃，低于碘熔点，碘只能升华', ok: true },
    { k: 'b', t: '热水比火焰更均匀，而且更省酒精', ok: false },
  ]
  const q2Options = [
    { k: 'a', t: '碘先熔化成液态，再汽化成紫色气体', ok: false },
    { k: 'b', t: '固态碘直接升华成气态', ok: true },
  ]
  const q3Options = [
    { k: 'a', t: '碘蒸气液化成液态碘', ok: false },
    { k: 'b', t: '碘蒸气直接凝华成固态碘', ok: true },
  ]

  return (
    <div className="scene-split nbpc" style={styles.wrap}>
      <div className="scene-canvas nbpc-canvas" style={styles.pane}>
        <canvas
          ref={canvasRef}
          style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none' }}
        />
      </div>

      <aside className="scene-side" style={{ ...styles.side, ...(compact ? styles.sideCompact : null) }}>
        <div style={styles.head}>
          <div>
            <div style={styles.title}>🧪 碘的升华与凝华 · 水浴法</div>
            <div style={styles.sub}>水浴 96 ℃ 升华 → 冰水 0 ℃ 凝华</div>
          </div>
          <span style={styles.badge}>八年级</span>
        </div>

        <div style={styles.reads}>
          <div>
            <div style={styles.readK}>位置</div>
            <div style={styles.readV}>{s.where === 'bath' ? '水浴中' : '冰水中'}</div>
          </div>
          <div>
            <div style={styles.readK}>水温</div>
            <div style={{ ...styles.readV, color: s.heat ? '#C62828' : '#37474F' }}>
              {s.waterT.toFixed(0)} ℃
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

        <button type="button" style={styles.primary} onClick={toggleHeat}>
          {s.heat ? '⏹ 熄灭酒精灯' : '🔥 点燃酒精灯'}
        </button>
        <button type="button" style={styles.btn2} onClick={togglePlace}>
          {s.where === 'bath' ? '🧊 取出碘锤，放进冰水' : '🔥 把碘锤放回热水浴'}
        </button>
        <button type="button" style={styles.btn3} onClick={again}>↻ 重新做一遍</button>

        <div style={styles.warn}>
          <b>为什么用水浴法？</b>酒精灯外焰约 400 ℃，远高于碘的熔点 113.7 ℃，直接烧碘锤会让碘先熔化成液态、
          再汽化，管内能看到液滴，就不是“直接升华”了。热水浴最高 96 ℃，低于熔点，碘熔不了，只能升华。
        </div>

        <p style={styles.note}>
          碘锤是密封玻璃管，球头里装着暗紫色固态碘颗粒，球头朝下泡在烧杯的热水里。水浴受热均匀、升温平缓，
          点着酒精灯后盯住温度计——水温过了 70 ℃ 才看到紫色冒出来。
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
                  <td style={styles.td}>{k === 1 ? '① 水浴加热' : '② 放进冰水'}</td>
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
        <div style={styles.q}>1. 为什么用热水浴，而不是用酒精灯直接烧碘锤？</div>
        {q1Options.map(o => (
          <button key={o.k} type="button" style={qStyle(s.q1, o.k, o.ok)} onClick={() => { s.q1 = o.k; bump() }}>
            {o.t}
          </button>
        ))}
        {s.q1 && (
          <div style={s.q1 === 'a' ? styles.ok : styles.bad}>
            {s.q1 === 'a'
              ? '✓ 对。水浴最高 96 ℃，低于碘熔点 113.7 ℃，碘不可能熔化，只能直接升华。'
              : '✗ 再想想：关键不在快慢，而在温度不能超过熔点，否则会先熔化。'}
          </div>
        )}

        <div style={styles.q}>2. 管内紫色气体是哪来的？</div>
        {q2Options.map(o => (
          <button key={o.k} type="button" style={qStyle(s.q2, o.k, o.ok)} onClick={() => { s.q2 = o.k; bump() }}>
            {o.t}
          </button>
        ))}
        {s.q2 && (
          <div style={s.q2 === 'b' ? styles.ok : styles.bad}>
            {s.q2 === 'b'
              ? '✓ 对。管内自始至终没有液态碘，是固态碘直接升华成气态（吸热）。'
              : '✗ 再想想：水浴 96 ℃ 达不到熔点 113.7 ℃，管内看不到液态碘。'}
          </div>
        )}

        <div style={styles.q}>3. 内壁的针状晶体是哪来的？</div>
        {q3Options.map(o => (
          <button key={o.k} type="button" style={qStyle(s.q3, o.k, o.ok)} onClick={() => { s.q3 = o.k; bump() }}>
            {o.t}
          </button>
        ))}
        {s.q3 && (
          <div style={s.q3 === 'b' ? styles.ok : styles.bad}>
            {s.q3 === 'b'
              ? '✓ 对。碘蒸气遇冷直接变回固态，在内壁长成针状——凝华，放热。'
              : '✗ 再想想：管内没有液态碘，是气态直接变回固态。'}
          </div>
        )}

        {s.done && (
          <div style={styles.conclusion}>
            <b>结论：</b>水浴 96 ℃ → 升华（吸热）；冰水 0 ℃ → 凝华（放热）。
            固态碘 ⇄ 紫色碘蒸气，中间没有液态碘。
          </div>
        )}

        <p style={styles.foot}>水浴温度始终低于碘熔点 113.7 ℃，这是“只升华不熔化”的关键。</p>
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
    display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 6, marginTop: 10,
    background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '7px 9px',
  },
  readK: { fontSize: 10, color: '#78909C' },
  readV: { fontSize: 13, fontWeight: 800, color: '#263238', marginTop: 2 },
  primary: {
    width: '100%', marginTop: 10, padding: '9px 10px', borderRadius: 9, border: '1px solid #FFCC80',
    background: '#FFF6E5', color: '#B26A00', fontWeight: 800, fontSize: 13, cursor: 'pointer',
  },
  btn2: {
    width: '100%', marginTop: 6, padding: '9px 10px', borderRadius: 9, border: '1px solid #B3E5FC',
    background: '#EAF7FE', color: '#1565C0', fontWeight: 800, fontSize: 13, cursor: 'pointer',
  },
  btn3: {
    width: '100%', marginTop: 6, padding: '7px 10px', borderRadius: 9, border: '1px solid #E3EAF2',
    background: '#F8FAFC', color: '#607D8B', fontWeight: 700, fontSize: 12, cursor: 'pointer',
  },
  warn: {
    marginTop: 10, fontSize: 11.5, lineHeight: 1.62, color: '#8D5B00', background: '#FFF8E1',
    border: '1px solid #FFE0A3', borderRadius: 9, padding: '9px 10px',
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
