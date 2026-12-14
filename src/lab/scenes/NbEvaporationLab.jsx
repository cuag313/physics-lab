import { useEffect, useRef, useState } from 'react'
import { useCompactUI } from '../utils/compactUI'
import { chip } from './brownianRig'
import { drawBeakerReal, drawThermometerReal, drawPlatformScale, drawGauzeReal, drawTripodReal, drawAlcoholLampReal } from './thermalRig'

/**
 * NbEvaporationLab — 蒸发「自己动手」（教科版「探究水蒸发快慢与温度的关系」）
 *
 * 两个相同烧杯里各装 280 g 水，用电子秤称量、温度计测温；
 * 把其中一杯加热到高温后，两杯并排静置 3 分钟，再用电子秤比较质量减少。
 * 质量减少 = 变成水蒸气跑掉的水，减少越多说明蒸发越快。
 */

const DESIGN_W = 620
const DESIGN_H = 430

const AMB = 18          // 室温 ℃
const M0 = 280          // 每杯水的初始质量 g
const DUR = 180         // 静置 3 分钟
const TS = 12           // 时间加速：3 min → 15 s
const C = 0.00147       // 蒸发系数 g/(s·kPa)，标定到 80 ℃ 静置 3 min 约减少 8 g
const COOL = 0.0021     // 牛顿冷却系数 1/s，80 ℃ 静置 3 min 降到约 60 ℃

/* 实物几何：400 mL 烧杯（高约为宽的 1.3 倍，带倾倒嘴），杯底外沿 y = 34 落在秤盘中间 */
const CUP = { halfW: 48, rimY: -88, ryRim: 12, bottomY: 20, ryBot: 7, waterY: -52, ryWater: 11 }
const CUP_FOOT = CUP.bottomY + CUP.ryBot * 2   // 34
const TABLE_Y = 74
const SCALE_H = 34
const SCALE_TOP = TABLE_Y - SCALE_H            // 40 = 秤盘前沿
const LIFT = 22                                // 加热时把 A 杯抬上石棉网的高度

/* 饱和水蒸气压（kPa，Magnus 公式，0~100 ℃） */
function pSat(T) {
  return 0.61094 * Math.exp((17.625 * T) / (T + 243.04))
}
const PAIR = 0.5 * pSat(AMB)

function mmss(t) {
  const s = Math.max(0, Math.round(t))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

export default function NbEvaporationLab() {
  const canvasRef = useRef(null)
  const animRef = useRef(null)
  const S = useRef({
    phase: 'idle',      // idle | heating | stand | done
    heatT: 0,
    liftA: 0,           // A 杯被抬上石棉网的程度 0..1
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
      S.current.clock = now / 1000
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
    const s = S.current

    /* A 杯是否在加热架上（抬起 / 落回天平） */
    const wantLift = s.phase === 'heating' ? 1 : 0
    s.liftA += (wantLift - s.liftA) * Math.min(1, dt * 7)

    if (s.phase === 'heating') {
      s.heatT += dt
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
    const s = S.current
    ctx.fillStyle = '#F7FAFD'
    ctx.fillRect(0, 0, W, H)
    ctx.save()
    ctx.translate(W * 0.5, H * 0.5)

    /* 背景墙 + 浅蓝实验台（照视频里的蓝布台面） */
    const wg = ctx.createLinearGradient(0, -215, 0, TABLE_Y)
    wg.addColorStop(0, 'rgba(246,249,251,0.98)')
    wg.addColorStop(1, 'rgba(233,240,244,0.98)')
    ctx.fillStyle = wg
    ctx.fillRect(-330, -220, 660, TABLE_Y + 220)

    ctx.beginPath()
    ctx.rect(-330, TABLE_Y, 660, 220 - TABLE_Y)
    const dg = ctx.createLinearGradient(0, TABLE_Y, 0, 220)
    dg.addColorStop(0, 'rgba(191,220,231,0.98)')
    dg.addColorStop(0.35, 'rgba(203,228,237,0.92)')
    dg.addColorStop(1, 'rgba(214,234,241,0.55)')
    ctx.fillStyle = dg
    ctx.fill()

    /* 台面前沿的亮线 + 墙脚阴影 */
    ctx.beginPath()
    ctx.moveTo(-330, TABLE_Y)
    ctx.lineTo(330, TABLE_Y)
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(-330, TABLE_Y + 3)
    ctx.lineTo(330, TABLE_Y + 3)
    ctx.strokeStyle = 'rgba(120,150,164,0.35)'
    ctx.lineWidth = 1
    ctx.stroke()

    const cupA = -160
    const cupB = 40

    drawCup(ctx, cupA, s.A, s.phase === 'heating' || s.phase === 'stand', s.liftA)
    drawCup(ctx, cupB, s.B, false, 0)

    /* 顶部标注 */
    chip(ctx, cupA, -170, 156, 20, 'A 杯：加热到高温', {
      fs: 9, fill: 'rgba(253,236,234,0.97)', stroke: 'rgba(198,40,40,0.42)', color: '#B23A16',
    })
    chip(ctx, cupB, -170, 142, 20, 'B 杯：不加热', {
      fs: 9, fill: 'rgba(227,242,253,0.97)', stroke: 'rgba(21,101,192,0.4)', color: '#1565C0',
    })

    /* 右侧读数 */
    chip(ctx, 214, -150, 172, 22, `⏱ ${mmss(s.t)} / 03:00`, {
      fs: 9.4, fill: 'rgba(255,255,255,0.96)', stroke: 'rgba(207,216,220,0.9)', color: '#37474F',
    })
    chip(ctx, 214, -122, 172, 19, `A 杯 ${s.A.T.toFixed(1)} ℃ · ${s.A.m.toFixed(1)} g`, {
      fs: 8.8, fill: 'rgba(255,248,240,0.97)', stroke: 'rgba(230,120,90,0.4)', color: '#B23A16',
    })
    chip(ctx, 214, -99, 172, 19, `B 杯 ${s.B.T.toFixed(1)} ℃ · ${s.B.m.toFixed(1)} g`, {
      fs: 8.8, fill: 'rgba(240,248,255,0.97)', stroke: 'rgba(21,101,192,0.3)', color: '#1565C0',
    })

    /* 质量—时间曲线 */
    drawChart(ctx, { x: -290, y: 96, w: 384, h: 104, s })

    /* 结论 */
    const lostA = M0 - s.A.m
    const lostB = M0 - s.B.m
    drawNote(ctx, 108, 96, 196, 104, s, lostA, lostB)

    /* 顶部状态条 */
    const status = s.phase === 'idle'
      ? '把 A 杯加热，然后两杯并排静置 3 分钟'
      : s.phase === 'heating'
        ? '正在加热 A 杯…'
        : s.phase === 'done'
          ? '3 分钟到：A 杯质量减少更多 → 温度越高蒸发越快'
          : (s.paused ? '已暂停' : '两杯并排静置，水在不断蒸发')
    chip(ctx, 0, -204, 420, 19, status, {
      fs: 9, fill: s.phase === 'done' ? 'rgba(255,248,225,0.98)' : 'rgba(255,255,255,0.96)',
      stroke: s.phase === 'done' ? 'rgba(255,182,60,0.65)' : 'rgba(207,216,220,0.9)',
      color: s.phase === 'done' ? '#B26A00' : '#455A64',
    })

    ctx.restore()
  }

  function drawCup(ctx, cx, cup, hot, lift = 0) {
    const rise = lift * LIFT
    const foot = CUP_FOOT - rise      // 杯底外沿

    /* 水汽：水越热，蒸发越明显（从杯口往上飘） */
    const over = Math.max(0, (cup.T - AMB) / 62)
    if (over > 0.02) {
      for (let i = 0; i < 5; i++) {
        const ph = (S.current.clock * (0.34 + over * 0.3) + i * 0.2) % 1
        const x = cx - 30 + i * 15 + Math.sin(S.current.clock * 2 + i) * 3
        const y = CUP.rimY - rise - 6 - ph * 44
        const a = over * 0.5 * Math.sin(Math.PI * ph)
        if (a <= 0.01) continue
        ctx.beginPath()
        ctx.moveTo(x, y + 8)
        ctx.quadraticCurveTo(x + 5, y, x, y - 8)
        ctx.strokeStyle = `rgba(255,255,255,${(a * 0.9).toFixed(3)})`
        ctx.lineWidth = 2.2
        ctx.stroke()
        ctx.strokeStyle = `rgba(168,198,212,${(a * 0.5).toFixed(3)})`
        ctx.lineWidth = 0.9
        ctx.stroke()
      }
    }

    ctx.save()
    ctx.translate(cx, 0)

    /* 电子天平（杯在架上时收起来） */
    if (lift < 0.99) {
      ctx.save()
      ctx.globalAlpha = 1 - lift
      drawPlatformScale(ctx, {
        x: 0,
        y: SCALE_TOP,
        w: 132,
        h: SCALE_H,
        mass: lift > 0.06 ? 0 : cup.m,
        hot,
      })
      ctx.restore()
    }

    /* 加热架上：石棉网 + 三脚架 + 酒精灯 */
    if (lift > 0.02) {
      const gFront = foot + 6
      drawTripodReal(ctx, { x: 0, y: gFront + 4.5, baseY: TABLE_Y, half: 46, alpha: lift })
      drawAlcoholLampReal(ctx, {
        x: 0, baseY: TABLE_Y, lit: S.current.phase === 'heating', clock: S.current.clock, alpha: lift,
      })
      drawGauzeReal(ctx, { x: 0, y: gFront, w: 92, depth: 11, alpha: lift })
    }

    ctx.translate(0, -rise)
    drawBeakerReal(ctx, {
      beaker: CUP,
      levelY: CUP.waterY,
      ryLevel: CUP.ryWater,
      warm: Math.max(0, (cup.T - AMB) / 62),
      tube: () => drawThermometerReal(ctx, {
        x: 16, temp: cup.T, top: -126, scaleTop: -110, zeroY: 10, bulbY: 18, stop: 21,
      }),
    })
    ctx.restore()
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
    ctx.fillText('水的质量减少量 — 时间', 10, 14)

    const px = 34
    const py = 24
    const pw = w - 50
    const ph = h - 44
    const yMax = 10

    ctx.strokeStyle = 'rgba(176,190,197,0.85)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(px, py)
    ctx.lineTo(px, py + ph)
    ctx.lineTo(px + pw, py + ph)
    ctx.stroke()

    const mapX = t => px + (Math.min(t, DUR) / DUR) * pw
    const mapY = d => py + ph - Math.min(d, yMax) / yMax * ph

    ctx.strokeStyle = 'rgba(176,190,197,0.35)'
    ctx.setLineDash([3, 3])
    ctx.font = '600 7.6px "PingFang SC","Microsoft YaHei",system-ui'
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

    ctx.font = '600 7.8px "PingFang SC","Microsoft YaHei",system-ui'
    ctx.fillStyle = '#90A4AE'
    ctx.textAlign = 'center'
    ctx.fillText('0', px, py + ph + 12)
    ctx.fillText('90 s', px + pw * 0.5, py + ph + 12)
    ctx.fillText('180 s', px + pw, py + ph + 12)

    ctx.textAlign = 'left'
    ctx.fillStyle = '#D84315'
    ctx.fillText('A 杯（加热）', px + 6, py + 12)
    ctx.fillStyle = '#2E7D9A'
    ctx.fillText('B 杯（室温）', px + 76, py + 12)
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
    ctx.fillText('温度越高，蒸发越快', x + 10, y + 88)
    ctx.restore()
  }

  /* ---------------- 交互 ---------------- */
  function resetKeepPrev(keepPrev) {
    const s = S.current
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
    const s = S.current
    if (s.phase === 'idle') {
      s.phase = 'heating'
      s.heatT = 0
      s.paused = false
    } else if (s.phase === 'stand') {
      s.paused = !s.paused
    } else if (s.phase === 'done') {
      const target = s.target
      resetKeepPrev(true)
      S.current.target = target
      S.current.phase = 'heating'
      S.current.heatT = 0
    }
    bump()
  }

  const s = S.current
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
          <canvas ref={canvasRef} style={styles.canvas} />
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
                S.current.target = +e.target.value
                if (S.current.phase === 'idle') S.current.A.T = AMB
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
            两杯水都是 280 g、都放在同一张桌上，只有温度不同。静置 3 分钟后质量减少得多的那杯，蒸发了更多的水。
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
