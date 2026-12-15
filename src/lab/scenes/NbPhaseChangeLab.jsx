import { useEffect, useRef, useState } from 'react'
import { useCompactUI } from '../utils/compactUI'
import { eventToCanvas } from '../utils/pointerPos'
import { chip } from './brownianRig'
import { drawBeakerReal } from './thermalRig'
import { drawIodineHammer, drawSteam } from './phaseChangeRig'

/**
 * NbPhaseChangeLab — 物态变化「自己动手」（碘锤：升华与凝华）
 *
 * 器材：碘锤（密封玻璃管）、热水烧杯、冷水烧杯。
 * 学生点左侧器材卡把三样放到台面，再按顺序操作：
 *   ① 把碘锤放进热水（≈96 ℃）—— 管内出现紫色碘蒸气，碘颗粒变少 → 升华（吸热）
 *   ② 取出放进冷水（≈12 ℃）—— 紫色变淡，内壁长出针状晶体 → 凝华（放热）
 * 关键：热水不超过 100 ℃，低于碘的熔点 113.7 ℃，所以碘不可能先熔化再汽化。
 */

const DESIGN_W = 720
const DESIGN_H = 500
const BENCH = 96
const BEAKER_Y = BENCH - 42

const HOT_X = -64
const COLD_X = 112
const REST_X = 22

const BEK = { halfW: 46, rimY: -72, ryRim: 12, ryBot: 9, bottomY: 38, waterY: -24, ryWater: 10 }

const HOT_T = 96
const COLD_T = 12

const CARDS = [
  { key: 'hammer', name: '碘锤', sub: '密封玻璃管' },
  { key: 'hot', name: '热水', sub: '约 96 ℃' },
  { key: 'cold', name: '冷水', sub: '约 12 ℃' },
]

export default function NbPhaseChangeLab() {
  const canvasRef = useRef(null)
  const animRef = useRef(null)
  const S = useRef({
    phase: 'idle',          // idle | hot | cold | done
    t: 0,
    vapor: 0,
    crystals: 0,
    placed: { hammer: false, hot: false, cold: false },
    where: 'rest',
    hx: REST_X,
    hy: BENCH - 20,
    rot: -2.55,
    rows: [],
    row1: false,
    row2: false,
    answers: { q1: null, q2: null },
    clock: 0,
    hint: '',
  })

  const compact = useCompactUI()
  const [, setUi] = useState(0)
  const bump = () => setUi(v => v + 1)
  const lastUiAt = useRef(0)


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

    let last = performance.now()
    const loop = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      const s = S.current
      s.clock = now / 1000
      step(s, dt)
      draw(ctx, R, s)
      if (now - lastUiAt.current > 400) { lastUiAt.current = now; bump() }
      animRef.current = requestAnimationFrame(loop)
    }
    animRef.current = requestAnimationFrame(loop)

    window.addEventListener('resize', resize)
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
  function step(s, dt) {
    if (s.phase === 'hot') {
      s.t += dt
      s.vapor = Math.min(1, s.vapor + dt / 6)
      s.crystals = Math.max(0, s.crystals - dt / 8)
      if (s.vapor >= 0.72 && !s.row1) {
        s.row1 = true
        s.rows = [...s.rows, {
          op: '① 放入热水', obs: '出现紫色气体，碘颗粒变少', change: '升华', heat: '吸热',
        }]
        bump()
      }
    } else if (s.phase === 'cold') {
      s.t += dt
      s.vapor = Math.max(0, s.vapor - dt / 7)
      s.crystals = Math.min(1, s.crystals + dt / 7)
      if (s.crystals >= 0.72 && !s.row2) {
        s.row2 = true
        s.rows = [...s.rows, {
          op: '② 放入冷水', obs: '紫色变淡，内壁长出针状晶体', change: '凝华', heat: '放热',
        }]
        s.phase = 'done'
        bump()
      }
    }

    const target = s.where === 'hot'
      ? { x: HOT_X, y: 40 }
      : s.where === 'cold'
        ? { x: COLD_X, y: 40 }
        : { x: REST_X, y: BENCH - 20 }
    const k = Math.min(1, dt * 3.2)
    s.hx += (target.x - s.hx) * k
    s.hy += (target.y - s.hy) * k
  }

  /* ---------------- 绘制 ---------------- */
  function draw(ctx, R, s) {
    const W = R.W
    const H = R.H
    ctx.clearRect(0, 0, W, H)
    ctx.fillStyle = '#F7FAFD'
    ctx.fillRect(0, 0, W, H)
    ctx.save()
    ctx.translate(W * 0.5, H * 0.5)
    canvasRef.current._areas = []

    drawBackdrop(ctx, W, H)
    drawPalette(ctx, s)
    drawBenchItems(ctx, s)

    /* 顶部提示 */
    const head = s.phase === 'idle'
      ? (s.placed.hammer && s.placed.hot
        ? '点右侧「放入热水」，看碘锤里的变化'
        : '先点左侧器材卡：碘锤、热水、冷水')
      : s.phase === 'hot'
        ? '碘在升华：紫色碘蒸气越来越多（吸热）'
        : s.phase === 'cold'
          ? '碘在凝华：紫色变淡，内壁长出针状晶体（放热）'
          : '两步都做完了：升华吸热、凝华放热，全程没有液态碘'
    chip(ctx, 60, -232, 400, 24, head, {
      fs: 10,
      fill: s.row2 ? 'rgba(240,248,244,0.98)' : 'rgba(255,255,255,0.97)',
      stroke: s.row2 ? 'rgba(76,150,110,0.6)' : 'rgba(120,144,156,0.45)',
      color: s.row2 ? '#2E7D32' : '#455A64',
    })

    /* 底部关键提示 */
    chip(ctx, 60, 178, 470, 22, '碘熔点 113.7 ℃ ＞ 热水 96 ℃：碘不会熔化，只能直接升华', {
      fs: 9.4,
      fill: 'rgba(255,248,225,0.98)',
      stroke: 'rgba(255,182,60,0.6)',
      color: '#B26A00',
    })

    ctx.restore()
  }

  function drawBackdrop(ctx, W, H) {
    const halfW = Math.max(380, W * 0.5 + 40)
    const top = -Math.max(270, H * 0.5 + 40)
    const bot = Math.max(270, H * 0.5 + 40)

    const wg = ctx.createLinearGradient(0, top, 0, BENCH)
    wg.addColorStop(0, 'rgba(242,247,251,0.99)')
    wg.addColorStop(1, 'rgba(228,239,246,0.99)')
    ctx.fillStyle = wg
    ctx.fillRect(-halfW, top, halfW * 2, BENCH - top)

    const tg = ctx.createLinearGradient(0, BENCH, 0, bot)
    tg.addColorStop(0, 'rgba(208,226,236,0.99)')
    tg.addColorStop(0.4, 'rgba(216,232,240,0.92)')
    tg.addColorStop(1, 'rgba(228,240,245,0.7)')
    ctx.fillStyle = tg
    ctx.fillRect(-halfW, BENCH, halfW * 2, bot - BENCH)

    ctx.beginPath()
    ctx.moveTo(-halfW, BENCH)
    ctx.lineTo(halfW, BENCH)
    ctx.strokeStyle = 'rgba(255,255,255,0.92)'
    ctx.lineWidth = 2.2
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(-halfW, BENCH + 1.6)
    ctx.lineTo(halfW, BENCH + 1.6)
    ctx.strokeStyle = 'rgba(120,150,164,0.28)'
    ctx.lineWidth = 1
    ctx.stroke()
  }

  /* 左侧器材栏 */
  function drawPalette(ctx, s) {
    const x = -236
    const w = 96
    const y0 = -206
    const h = 66
    const gap = 12

    ctx.font = '700 10px "PingFang SC","Microsoft YaHei",system-ui'
    ctx.fillStyle = '#546E7A'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText('器材', x + w / 2, y0 - 12)

    CARDS.forEach((card, i) => {
      const y = y0 + i * (h + gap)
      const done = s.placed[card.key]
      ctx.beginPath()
      ctx.roundRect(x, y, w, h, 9)
      ctx.fillStyle = done ? 'rgba(244,250,246,0.98)' : 'rgba(255,255,255,0.97)'
      ctx.fill()
      ctx.strokeStyle = done ? 'rgba(76,150,110,0.65)' : 'rgba(176,190,199,0.95)'
      ctx.lineWidth = done ? 1.4 : 1.1
      ctx.stroke()

      /* 缩略图 */
      ctx.save()
      ctx.translate(x + 26, y + h / 2 + 2)
      if (card.key === 'hammer') {
        ctx.scale(0.42, 0.42)
        ctx.rotate(-0.2)
        ctx.translate(0, -14)
        drawIodineHammer(ctx, { vapor: 0.16, crystals: 0, solid: 1 })
      } else {
        ctx.scale(0.3, 0.3)
        ctx.translate(0, 4)
        drawBeakerReal(ctx, {
          beaker: BEK,
          hasWater: true,
          liquid: card.key === 'hot'
            ? { top: 'rgba(236,248,253,0.9)', bot: 'rgba(172,216,236,0.94)' }
            : { top: 'rgba(228,246,253,0.92)', bot: 'rgba(154,208,232,0.95)' },
          warm: card.key === 'hot' ? 0.35 : 0,
          marks: null,
        })
        if (card.key === 'cold') { ctx.save(); ctx.translate(0, 4); drawIceCubes(ctx, 0.85); ctx.restore() }
      }
      ctx.restore()

      ctx.font = '700 11px "PingFang SC","Microsoft YaHei",system-ui'
      ctx.fillStyle = done ? '#2E7D32' : '#37474F'
      ctx.textAlign = 'left'
      ctx.fillText(card.name, x + 48, y + 28)
      ctx.font = '600 9px "PingFang SC","Microsoft YaHei",system-ui'
      ctx.fillStyle = '#90A4AE'
      ctx.fillText(done ? '已放上台面 ✓' : card.sub, x + 48, y + 44)

      canvasRef.current._areas.push({
        x, y, w, h,
        onClick: () => {
          const st = S.current
          if (st.placed[card.key]) return
          st.placed = { ...st.placed, [card.key]: true }
          if (card.key === 'hammer') { st.hx = REST_X; st.hy = BENCH - 22 }
          bump()
        },
      })
    })
  }

  function drawIceCubes(ctx, alpha = 1) {
    ;[[-16, 10, 0.95], [11, 12, 0.8]].forEach(([ix, iy, sc]) => {
      ctx.save()
      ctx.translate(ix, iy)
      ctx.rotate(0.28 * sc)
      ctx.beginPath()
      ctx.roundRect(-11 * sc, -8 * sc, 22 * sc, 16 * sc, 3 * sc)
      const g = ctx.createLinearGradient(-11, -8, 11, 8)
      g.addColorStop(0, 'rgba(255,255,255,0.96)')
      g.addColorStop(1, 'rgba(178,222,242,0.92)')
      ctx.globalAlpha = alpha
      ctx.fillStyle = g
      ctx.fill()
      ctx.strokeStyle = 'rgba(130,180,208,0.8)'
      ctx.lineWidth = 0.9
      ctx.stroke()
      ctx.restore()
    })
  }

  /* 没放上台面的器材：画个虚线轮廓，告诉学生这里要放什么 */
  function drawGhost(ctx, cx, name, hint) {
    ctx.save()
    ctx.translate(cx, BEAKER_Y)
    ctx.beginPath()
    ctx.moveTo(-BEK.halfW, BEK.rimY)
    ctx.lineTo(-BEK.halfW, BEK.bottomY)
    ctx.quadraticCurveTo(-BEK.halfW, BEK.bottomY + BEK.ryBot * 2, -BEK.halfW * 0.5, BEK.bottomY + BEK.ryBot * 2)
    ctx.lineTo(BEK.halfW * 0.5, BEK.bottomY + BEK.ryBot * 2)
    ctx.quadraticCurveTo(BEK.halfW, BEK.bottomY + BEK.ryBot * 2, BEK.halfW, BEK.bottomY)
    ctx.lineTo(BEK.halfW, BEK.rimY)
    ctx.setLineDash([6, 5])
    ctx.strokeStyle = 'rgba(150,168,180,0.55)'
    ctx.lineWidth = 1.4
    ctx.stroke()
    /* 杯口椭圆 */
    ctx.beginPath()
    ctx.ellipse(0, BEK.rimY, BEK.halfW, BEK.ryRim, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.font = '700 10px "PingFang SC","Microsoft YaHei",system-ui'
    ctx.fillStyle = 'rgba(144,164,174,0.85)'
    ctx.textAlign = 'center'
    ctx.fillText(name, 0, (BEK.rimY + BEK.bottomY) / 2)
    ctx.restore()
    chip(ctx, cx, BENCH + 30, 104, 19, hint, {
      fs: 8.4, fill: 'rgba(255,255,255,0.9)', stroke: 'rgba(176,190,199,0.8)', color: '#90A4AE',
    })
  }

  function drawBenchItems(ctx, s) {
    const drawBath = (cx, hot) => {
      ctx.save()
      ctx.translate(cx, BEAKER_Y)
      /* 3-1 实物还原：250 mL 烧杯 Ø7×9.5 cm 的同比例画法，写实玻璃（倒嘴 + 白刻度 + 厚底） */
      drawBeakerReal(ctx, {
        beaker: BEK,
        hasWater: true,
        liquid: hot
          ? { top: 'rgba(238,249,253,0.95)', bot: 'rgba(148,204,229,0.97)' }
          : { top: 'rgba(230,247,253,0.96)', bot: 'rgba(126,193,225,0.98)' },
        warm: hot ? 0.45 : 0,
        marks: null,
      })
      if (!hot) drawIceCubes(ctx, 0.85)
      if (hot) {
        drawSteam(ctx, {
          x: 0, y: BEK.rimY - 4, intensity: 0.7, clock: s.clock, width: 72, count: 6, rise: 62,
        })
      }
      ctx.restore()
    }

    if (s.placed.hot) {
      drawBath(HOT_X, true)
      chip(ctx, HOT_X, BENCH + 30, 104, 19, `热水 ${HOT_T} ℃`, {
        fs: 8.6, fill: 'rgba(255,255,255,0.96)', stroke: 'rgba(230,145,40,0.55)', color: '#B26A00',
      })
    } else {
      drawGhost(ctx, HOT_X, '热水', '点左侧「热水」')
    }
    if (s.placed.cold) {
      drawBath(COLD_X, false)
      chip(ctx, COLD_X, BENCH + 30, 104, 19, `冷水 ${COLD_T} ℃`, {
        fs: 8.6, fill: 'rgba(255,255,255,0.96)', stroke: 'rgba(64,148,196,0.55)', color: '#1565C0',
      })
    } else {
      drawGhost(ctx, COLD_X, '冷水', '点左侧「冷水」')
    }

    /* 碘锤 */
    if (s.placed.hammer) {
      const solid = Math.max(0.32, 1 - s.vapor * 0.66)
      ctx.save()
      ctx.translate(s.hx, s.hy)
      /* 1:1：烧杯 Ø7 cm ≈ 92 px（13.1 px/cm），碘锤全长 8 cm ≈ 105 px → 局部 140 单位 × 0.75 */
      ctx.scale(0.75, 0.75)
      ctx.rotate(Math.PI - 0.16)
      drawIodineHammer(ctx, { vapor: s.vapor, crystals: s.crystals, solid, clock: s.clock })
      ctx.restore()

      /* 一句状态提示，跟着碘锤走，比放一根量槽更直观 */
      const note = s.vapor > 0.35
        ? '管内紫色碘蒸气变浓'
        : s.crystals > 0.35
          ? '内壁长出针状碘晶体'
          : (s.where === 'rest' ? '密封管内是固态碘颗粒' : '')
      if (note) {
        chip(ctx, s.hx + 96, s.hy - 34, 132, 18, note, {
          fs: 8.4, fill: 'rgba(255,255,255,0.96)', stroke: 'rgba(140,80,160,0.5)', color: '#6A1B9A',
        })
      }
    } else {
      /* 碘锤还没放：给个虚线占位 */
      ctx.save()
      ctx.translate(REST_X, BENCH - 52)
      ctx.beginPath()
      ctx.arc(0, 0, 28, 0, Math.PI * 2)
      ctx.setLineDash([5, 5])
      ctx.strokeStyle = 'rgba(150,168,180,0.55)'
      ctx.lineWidth = 1.3
      ctx.stroke()
      ctx.setLineDash([])
      ctx.font = '700 9.4px "PingFang SC","Microsoft YaHei",system-ui'
      ctx.fillStyle = 'rgba(144,164,174,0.85)'
      ctx.textAlign = 'center'
      ctx.fillText('碘锤', 0, 3)
      ctx.restore()
    }

    /* 提示：器材没放全 */
    if ((s.placed.hammer || s.placed.hot || s.placed.cold)
      && (!s.placed.hammer || !s.placed.hot || !s.placed.cold)) {
      const miss = []
      if (!s.placed.hammer) miss.push('碘锤')
      if (!s.placed.hot) miss.push('热水')
      if (!s.placed.cold) miss.push('冷水')
      chip(ctx, 60, -196, 300, 20, `还差：${miss.join('、')}`, {
        fs: 9, fill: 'rgba(255,255,255,0.96)', stroke: 'rgba(176,190,199,0.9)', color: '#78909C',
      })
    }
  }

  /* ---------------- 交互 ---------------- */
  function handleClick(e) {
    const canvas = canvasRef.current
    if (!canvas) return
    const { x, y } = eventToCanvas(canvas, e)
    const k = Math.min(canvas.clientWidth / DESIGN_W, canvas.clientHeight / DESIGN_H) || 1
    const dx = (x - canvas.clientWidth / 2) / k
    const dy = (y - canvas.clientHeight / 2) / k
    for (const a of canvas._areas || []) {
      if (dx >= a.x && dx <= a.x + a.w && dy >= a.y && dy <= a.y + a.h) {
        a.onClick()
        return
      }
    }
  }

  function run() {
    const s = S.current
    if (!s.placed.hammer || !s.placed.hot || !s.placed.cold) {
      s.hint = '先把碘锤、热水、冷水都放到台面上'
      bump()
      return
    }
    s.hint = ''
    if (s.phase === 'idle') {
      s.phase = 'hot'
      s.where = 'hot'
      s.t = 0
    } else if (s.phase === 'hot') {
      s.phase = 'cold'
      s.where = 'cold'
    } else {
      reset()
      return
    }
    bump()
  }

  function reset() {
    const s = S.current
    s.phase = 'idle'
    s.t = 0
    s.vapor = 0
    s.crystals = 0
    s.placed = { hammer: false, hot: false, cold: false }
    s.where = 'rest'
    s.hx = REST_X
    s.hy = BENCH - 22
    s.rows = []
    s.row1 = false
    s.row2 = false
    s.answers = { q1: null, q2: null }
    bump()
  }

  const s = S.current
  const ready = s.placed.hammer && s.placed.hot && s.placed.cold

  const primaryLabel = !ready
    ? '① 先把器材放上台面'
    : s.phase === 'idle'
      ? '🔥 ① 放入热水（升华）'
      : s.phase === 'hot'
        ? '🧊 ② 取出，放入冷水（凝华）'
        : s.phase === 'cold'
          ? '观察中…'
          : '↺ 再做一次'

  const done = s.phase === 'done' || (s.row1 && s.row2)

  return (
    <div className="scene-split nbpc" style={styles.wrap}>
      <div className="scene-canvas nbpc-canvas" style={styles.pane}>
        <div style={styles.canvasWrap}>
          <canvas
            ref={canvasRef}
            onClick={handleClick}
            style={styles.canvas}
          />
        </div>
      </div>

      <aside className="scene-side" style={{ ...styles.side, ...(compact ? styles.sideCompact : null) }}>
        <div style={styles.sideScroll}>
          <div style={styles.head}>
            <div>
              <div style={styles.title}>🧪 碘锤 · 自己动手</div>
              <div style={styles.sub}>热水浴升华 → 冷水浴凝华</div>
            </div>
            <span style={styles.badge}>八年级</span>
          </div>

          <div style={styles.readRow}>
            <div style={styles.readCard}>
              <span>计时</span>
              <b style={{ color: '#37474F' }}>{s.t.toFixed(0)} s</b>
            </div>
            <div style={styles.readCard}>
              <span>碘蒸气</span>
              <b style={{ color: '#7B1FA2' }}>{Math.round(s.vapor * 100)}%</b>
            </div>
            <div style={styles.readCard}>
              <span>内壁晶体</span>
              <b style={{ color: '#4A148C' }}>{Math.round(s.crystals * 100)}%</b>
            </div>
          </div>

          <div style={styles.btnCol}>
            <button
              type="button"
              style={{ ...styles.primary, ...(ready ? null : styles.primaryOff) }}
              onClick={run}
            >
              {primaryLabel}
            </button>
            <button type="button" style={styles.ghost} onClick={reset}>
              ↺ 全部重来
            </button>
          </div>
          {s.hint && <div style={styles.warn}>⚠ {s.hint}</div>}

          <div style={styles.tip}>
            碘锤是一只密封的玻璃管，底部装着暗紫色的固态碘颗粒。把它的头浸进热水，管里会充满紫色气体；
            再放进冷水，紫色慢慢变淡，内壁上长出一层针状晶体。
          </div>

          <Section title="观察要点" color="#2E7D32">
            <ul style={styles.ul}>
              <li>热水浴温度约 96 ℃，低于碘的熔点 113.7 ℃ —— 碘<strong>不可能先熔化</strong>。</li>
              <li>紫色气体是碘蒸气：固态碘<strong>直接</strong>变成气态，这是升华，要吸热。</li>
              <li>放进冷水后紫色变淡、内壁出现针状晶体：气态碘<strong>直接</strong>变回固态，这是凝华，要放热。</li>
              <li>整个过程管里始终没有出现液态碘 —— 升华和凝华都不经过液态。</li>
            </ul>
          </Section>

          <Section title="数据记录" color="#1565C0">
            {s.rows.length === 0 ? (
              <div style={styles.empty}>按顺序做完两步，现象会自动记到这张表里。</div>
            ) : (
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>操作</th>
                    <th style={styles.th}>现象</th>
                    <th style={styles.th}>物态变化</th>
                    <th style={styles.th}>吸/放热</th>
                  </tr>
                </thead>
                <tbody>
                  {s.rows.map((r, i) => (
                    <tr key={i}>
                      <td style={styles.td}>{r.op}</td>
                      <td style={styles.td}>{r.obs}</td>
                      <td style={{ ...styles.td, fontWeight: 700, color: r.heat === '吸热' ? '#C62828' : '#1565C0' }}>{r.change}</td>
                      <td style={{ ...styles.td, fontWeight: 700, color: r.heat === '吸热' ? '#C62828' : '#1565C0' }}>{r.heat}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Section>

          <Section title="想一想" color="#6A1B9A">
            <div style={styles.q}>
              <div style={styles.qText}>1. 紫色碘蒸气是哪来的？</div>
              <div style={styles.opts}>
                {[
                  { k: 'melt', t: '碘先熔化成液态，再汽化' },
                  { k: 'sub', t: '固态碘直接升华成气态' },
                ].map(o => (
                  <button
                    key={o.k}
                    type="button"
                    style={s.answers.q1 === o.k ? styles.optOn : styles.opt}
                    onClick={() => { S.current.answers = { ...S.current.answers, q1: o.k }; bump() }}
                  >
                    {o.t}
                  </button>
                ))}
              </div>
              {s.answers.q1 && (
                <div style={s.answers.q1 === 'sub' ? styles.ok : styles.bad}>
                  {s.answers.q1 === 'sub'
                    ? '✓ 对。热水只有 96 ℃，达不到碘的熔点 113.7 ℃，碘根本熔不了，只能直接升华。'
                    : '✗ 再想想：热水最高 100 ℃，比碘的熔点 113.7 ℃ 低，碘不会出现液态。'}
                </div>
              )}
            </div>

            <div style={styles.q}>
              <div style={styles.qText}>2. 内壁的针状晶体是哪来的？</div>
              <div style={styles.opts}>
                {[
                  { k: 'liq', t: '碘蒸气液化成液态碘' },
                  { k: 'dep', t: '碘蒸气直接凝华成固态碘' },
                ].map(o => (
                  <button
                    key={o.k}
                    type="button"
                    style={s.answers.q2 === o.k ? styles.optOn : styles.opt}
                    onClick={() => { S.current.answers = { ...S.current.answers, q2: o.k }; bump() }}
                  >
                    {o.t}
                  </button>
                ))}
              </div>
              {s.answers.q2 && (
                <div style={s.answers.q2 === 'dep' ? styles.ok : styles.bad}>
                  {s.answers.q2 === 'dep'
                    ? '✓ 对。碘蒸气遇冷直接变回固态碘，附着在玻璃内壁上，这是凝华，放热。'
                    : '✗ 管里始终没有液态碘出现，晶体是气态碘直接凝华来的。'}
                </div>
              )}
            </div>
          </Section>

          {done && (
            <Section title="实验结论" color="#E65100">
              <div>
                碘锤在热水里：固态碘<span style={{ color: '#C62828', fontWeight: 700 }}>升华</span>成紫色碘蒸气，吸热；
                在冷水里：碘蒸气<span style={{ color: '#1565C0', fontWeight: 700 }}>凝华</span>成针状碘晶体，放热。
                两个过程都不经过液态 —— 升华和凝华是固、气之间的直接变化。
              </div>
            </Section>
          )}
        </div>
      </aside>
    </div>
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
  wrap: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#F7FAFD' },
  wrapStack: { flexDirection: 'column' },
  pane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },
  paneStack: { flex: '0 0 auto', height: '44vh', minHeight: 260 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0, width: '100%', alignSelf: 'stretch' },
  canvas: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 12, background: '#F7FAFD', touchAction: 'none', cursor: 'pointer' },
  side: {
    width: 340,
    flex: '0 0 340px',
    minHeight: 0,
    background: '#fff',
    borderLeft: '1px solid #DDE5ED',
    display: 'flex',
    flexDirection: 'column',
  },
  sideCompact: { width: 274, flex: '0 0 274px' },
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
  btnCol: { display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 },
  primary: { width: '100%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8, padding: '10px 8px', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' },
  primaryOff: { border: '1px dashed #CFD8DC', background: '#FAFCFE', color: '#90A4AE', cursor: 'not-allowed' },
  ghost: { width: '100%', border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 8, padding: '8px', fontSize: 11.5, cursor: 'pointer' },
  warn: { marginTop: 6, fontSize: 11, color: '#B26A00' },
  tip: { marginTop: 10, fontSize: 11.5, lineHeight: 1.65, color: '#455A64', background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '8px 10px' },
  section: { borderTop: '1px solid #EEF2F6', padding: '8px 0 4px', marginTop: 6 },
  sectionTitle: { fontSize: 11, fontWeight: 800, letterSpacing: 0.4, marginBottom: 5 },
  sectionBody: { fontSize: 11.5, lineHeight: 1.65, color: '#455A64' },
  ul: { margin: 0, paddingLeft: 16 },
  empty: { fontSize: 11, color: '#90A4AE', border: '1px dashed #DCE5EC', borderRadius: 8, padding: '10px 10px', textAlign: 'center' },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: 10.2 },
  th: { borderBottom: '1px solid #E3EAF2', padding: '4px 3px', textAlign: 'left', color: '#78909C', fontWeight: 700 },
  td: { borderBottom: '1px solid #F1F5F9', padding: '5px 3px', color: '#37474F', verticalAlign: 'top' },
  q: { marginBottom: 10 },
  qText: { fontSize: 11.5, fontWeight: 700, color: '#37474F', marginBottom: 5 },
  opts: { display: 'flex', flexDirection: 'column', gap: 5 },
  opt: { textAlign: 'left', border: '1px solid #DCE5EC', background: '#FAFCFE', color: '#546E7A', borderRadius: 7, padding: '6px 8px', fontSize: 11, cursor: 'pointer' },
  optOn: { textAlign: 'left', border: '1px solid #8E24AA', background: '#F6EDF8', color: '#6A1B9A', borderRadius: 7, padding: '6px 8px', fontSize: 11, fontWeight: 700, cursor: 'pointer' },
  ok: { marginTop: 5, fontSize: 10.8, lineHeight: 1.6, color: '#2E7D32', background: '#F1F8F4', border: '1px solid #CDE9D6', borderRadius: 7, padding: '6px 8px' },
  bad: { marginTop: 5, fontSize: 10.8, lineHeight: 1.6, color: '#C62828', background: '#FDF3F3', border: '1px solid #F2D2D2', borderRadius: 7, padding: '6px 8px' },
}







