import { useEffect, useMemo, useRef, useState } from 'react'
import { useCompactUI } from '../utils/compactUI'
import { chip } from './brownianRig'

/**
 * NbDiffusionLab — 扩散「自己动手」（PhET Diffusion / Gas Properties 思路）
 *
 * 一个玻璃箱，中间用隔板分开：左边红棕色二氧化氮（重），右边空气（轻）。
 * 抽去隔板 → 两种气体互相窜入对方区域，左右浓度逐渐一致。
 * 调温度会改变分子平均速率 → 温度越高扩散越快，可用"对照曲线"比较。
 */

const DESIGN_W = 620
const DESIGN_H = 430
const BOX = { x0: -268, x1: 268, y0: -118, y1: 92 }
const WALL_X = 4
const BOX_H = BOX.y1 - BOX.y0

const RED = { name: 'NO₂', color: '154,44,18', m: 46 }
const BLUE = { name: '空气', color: '28,92,168', m: 29 }

function makeParticles(kind, n, side) {
  const arr = []
  for (let i = 0; i < n; i++) {
    const x = side === 'L'
      ? -(14 + Math.random() * (Math.abs(BOX.x0) - 30))
      : 14 + Math.random() * (BOX.x1 - 30)
    const y = (Math.random() - 0.5) * (BOX_H - 22)
    const a = Math.random() * Math.PI * 2
    arr.push({
      x, y, vx: Math.cos(a), vy: Math.sin(a), r: kind === 'red' ? 3.4 : 2.8, kind,
    })
  }
  return arr
}

export default function NbDiffusionLab() {
  const canvasRef = useRef(null)
  const animRef = useRef(null)
  const S = useRef({
    temp: 20,
    nRed: 22,
    nBlue: 26,
    wallOn: true,
    wallPos: 1,
    t: 0,
    mix: 0,
    t50: null,
    pts: [],
    prev: null,
    parts: [],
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

  const speedOf = (kind) => {
    const s = S.current
    const m = kind === 'red' ? RED.m : BLUE.m
    return 46 * Math.sqrt((s.temp + 273) / 293) * Math.sqrt(29 / m)
  }

  function respawn() {
    const s = S.current
    s.parts = [...makeParticles('red', s.nRed, 'L'), ...makeParticles('blue', s.nBlue, 'R')]
    s.mix = 0
  }

  useEffect(() => {
    if (!S.current.parts.length) respawn()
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
    const vRed = speedOf('red')
    const vBlue = speedOf('blue')

    /* 隔板滑动 */
    const target = s.wallOn ? 1 : 0
    if (Math.abs(s.wallPos - target) > 1e-4) {
      const dir = target > s.wallPos ? 1 : -1
      s.wallPos = Math.max(0, Math.min(1, s.wallPos + dir * dt * 2.6))
    }

    for (const p of s.parts) {
      const v = p.kind === 'red' ? vRed : vBlue
      const cur = Math.hypot(p.vx, p.vy) || 1
      const nx = p.vx / cur
      const ny = p.vy / cur
      p.vx = nx * v + (Math.random() - 0.5) * v * 0.22
      p.vy = ny * v + (Math.random() - 0.5) * v * 0.22
      p.x += p.vx * dt
      p.y += p.vy * dt

      if (p.x < BOX.x0 + p.r) { p.x = BOX.x0 + p.r; p.vx = Math.abs(p.vx) }
      if (p.x > BOX.x1 - p.r) { p.x = BOX.x1 - p.r; p.vx = -Math.abs(p.vx) }
      if (p.y < BOX.y0 + p.r) { p.y = BOX.y0 + p.r; p.vy = Math.abs(p.vy) }
      if (p.y > BOX.y1 - p.r) { p.y = BOX.y1 - p.r; p.vy = -Math.abs(p.vy) }

      if (s.wallPos > 0.9) {
        const w = WALL_X + p.r
        if (p.x > -w && p.x < w) {
          if (p.x < 0) { p.x = -w; p.vx = -Math.abs(p.vx) } else { p.x = w; p.vx = Math.abs(p.vx) }
        }
      }
    }

    if (s.wallPos < 0.12) {
      s.t += dt
      let rl = 0; let bl = 0; let nr = 0; let nb = 0
      for (const p of s.parts) {
        if (p.kind === 'red') { nr++; if (p.x < 0) rl++ } else { nb++; if (p.x < 0) bl++ }
      }
      const fR = nr ? rl / nr : 0.5
      const fB = nb ? bl / nb : 0.5
      s.mix = Math.max(0, Math.min(1, 1 - (Math.abs(fR - 0.5) + Math.abs(fB - 0.5))))
      if (s.pts.length === 0 || s.t - s.pts[s.pts.length - 1].t > 0.25) {
        s.pts.push({ t: s.t, mix: s.mix })
        if (s.pts.length > 500) s.pts.shift()
      }
      if (s.t50 == null && s.mix >= 0.5) s.t50 = s.t
    }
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

    /* 玻璃箱 */
    ctx.beginPath()
    ctx.roundRect(BOX.x0, BOX.y0, BOX.x1 - BOX.x0, BOX_H, 14)
    const bg = ctx.createLinearGradient(0, BOX.y0, 0, BOX.y1)
    bg.addColorStop(0, 'rgba(255,255,255,0.96)')
    bg.addColorStop(1, 'rgba(226,240,248,0.92)')
    ctx.fillStyle = bg
    ctx.fill()
    ctx.strokeStyle = 'rgba(120,148,162,0.45)'
    ctx.lineWidth = 2.6
    ctx.stroke()

    /* 粒子 */
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(BOX.x0 + 2, BOX.y0 + 2, BOX.x1 - BOX.x0 - 4, BOX_H - 4, 12)
    ctx.clip()
    for (const p of s.parts) {
      const base = p.kind === 'red' ? RED : BLUE
      const g = ctx.createRadialGradient(p.x - p.r * 0.45, p.y - p.r * 0.45, 0.4, p.x, p.y, p.r * 1.4)
      g.addColorStop(0, `rgba(${base.color},0.95)`)
      g.addColorStop(1, `rgba(${base.color},0.55)`)
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.r * 1.15, 0, Math.PI * 2)
      ctx.fillStyle = g
      ctx.fill()
    }
    ctx.restore()

    /* 隔板 */
    if (s.wallPos > 0.02) {
      ctx.save()
      ctx.beginPath()
      ctx.roundRect(BOX.x0 + 2, BOX.y0 + 2, BOX.x1 - BOX.x0 - 4, BOX_H - 4, 12)
      ctx.clip()
      const yy = BOX.y0 - (1 - s.wallPos) * (BOX_H + 30)
      ctx.translate(0, yy)
      ctx.beginPath()
      ctx.roundRect(-WALL_X, 0, WALL_X * 2, BOX_H, 3)
      const wg = ctx.createLinearGradient(-WALL_X, 0, WALL_X, 0)
      wg.addColorStop(0, '#B7C2C9')
      wg.addColorStop(0.45, '#E4EAEE')
      wg.addColorStop(1, '#9DA9B1')
      ctx.fillStyle = wg
      ctx.fill()
      ctx.strokeStyle = 'rgba(90,106,116,0.5)'
      ctx.lineWidth = 1.2
      ctx.stroke()
      ctx.restore()
    }

    /* 顶部标注 */
    chip(ctx, -168, BOX.y0 - 30, 196, 19, '左：二氧化氮（重）', {
      fs: 9, fill: 'rgba(253,236,234,0.96)', stroke: 'rgba(198,40,40,0.4)', color: '#8D3A12',
    })
    chip(ctx, 158, BOX.y0 - 30, 168, 19, '右：空气（轻）', {
      fs: 9, fill: 'rgba(227,242,253,0.96)', stroke: 'rgba(21,101,192,0.4)', color: '#1565C0',
    })

    /* 底部读数 */
    chip(ctx, -180, 108, 146, 19, `混合度 ${Math.round(s.mix * 100)}%`, {
      fs: 9, fill: 'rgba(255,255,255,0.95)', stroke: 'rgba(207,216,220,0.9)', color: '#C62828',
    })
    chip(ctx, 0, 108, 130, 19, `计时 ${s.t.toFixed(1)} s`, {
      fs: 9, fill: 'rgba(255,255,255,0.95)', stroke: 'rgba(207,216,220,0.9)', color: '#37474F',
    })
    chip(ctx, 178, 108, 168, 19, s.t50 == null ? '混合到 50%：—' : `混合到 50% 用了 ${s.t50.toFixed(1)} s`, {
      fs: 9, fill: 'rgba(255,248,225,0.97)', stroke: 'rgba(255,182,60,0.6)', color: '#B26A00',
    })

    /* 曲线 */
    drawChart(ctx, {
      x: -268, y: 124, w: 236, h: 86, s,
    })

    /* 结论 */
    chip(ctx, 92, 158, 200, 34, '温度越高 → 曲线越陡 → 扩散越快', {
      fs: 9, fill: 'rgba(255,255,255,0.95)', stroke: 'rgba(207,216,220,0.9)', color: '#455A64',
    })
    ctx.restore()
  }

  function drawChart(ctx, { x, y, w, h, s }) {
    ctx.save()
    ctx.translate(x, y)
    ctx.beginPath()
    ctx.roundRect(0, 0, w, h, 9)
    ctx.fillStyle = 'rgba(255,255,255,0.94)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(207,216,220,0.9)'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.font = '700 9px "PingFang SC","Microsoft YaHei",system-ui'
    ctx.fillStyle = '#546E7A'
    ctx.fillText('混合度 — 时间', 9, 14)

    const px = 26
    const py = 22
    const pw = w - 38
    const ph = h - 40
    ctx.strokeStyle = 'rgba(176,190,197,0.8)'
    ctx.beginPath()
    ctx.moveTo(px, py)
    ctx.lineTo(px, py + ph)
    ctx.lineTo(px + pw, py + ph)
    ctx.stroke()

    const tMax = Math.max(12, s.t, s.prev && s.prev.length ? s.prev[s.prev.length - 1].t : 0)
    const mapX = t => px + (t / tMax) * pw
    const mapY = m => py + ph - m * ph

    ctx.strokeStyle = 'rgba(176,190,197,0.45)'
    ctx.setLineDash([3, 3])
    ctx.beginPath()
    ctx.moveTo(px, mapY(0.5))
    ctx.lineTo(px + pw, mapY(0.5))
    ctx.stroke()
    ctx.setLineDash([])

    const line = (pts, color, wd) => {
      if (!pts || pts.length < 2) return
      ctx.beginPath()
      pts.forEach((p, i) => {
        const X = mapX(p.t)
        const Y = mapY(p.mix)
        if (i === 0) ctx.moveTo(X, Y)
        else ctx.lineTo(X, Y)
      })
      ctx.strokeStyle = color
      ctx.lineWidth = wd
      ctx.lineJoin = 'round'
      ctx.stroke()
    }
    line(s.prev, 'rgba(120,144,156,0.6)', 1.6)
    line(s.pts, '#C62828', 2.2)

    ctx.font = '600 8px "PingFang SC","Microsoft YaHei",system-ui'
    ctx.fillStyle = '#90A4AE'
    ctx.textAlign = 'left'
    ctx.fillText('0', px - 4, py + ph + 10)
    ctx.fillText(`${Math.round(tMax)}s`, px + pw - 12, py + ph + 10)
    ctx.fillText('100%', 2, py + 4)
    ctx.fillText('50%', 6, mapY(0.5) + 3)
    if (!s.pts.length) {
      ctx.fillStyle = 'rgba(120,144,156,0.85)'
      ctx.font = '600 9px "PingFang SC","Microsoft YaHei",system-ui'
      ctx.fillText('抽去隔板后开始记录', px + 10, py + ph * 0.55)
    }
    ctx.restore()
  }

  /* ---------------- 交互 ---------------- */
  function toggleWall() {
    const s = S.current
    s.wallOn = !s.wallOn
    if (!s.wallOn) {
      s.t = 0
      s.mix = 0
      s.t50 = null
      s.pts = []
    } else {
      s.parts.forEach((p) => {
        if (Math.abs(p.x) < WALL_X + p.r + 3) {
          p.x = p.x < 0 ? -(WALL_X + p.r + 4) : WALL_X + p.r + 4
        }
      })
    }
    bump()
  }

  function resetRun() {
    const s = S.current
    if (s.pts.length > 5) s.prev = s.pts.slice()
    s.pts = []
    s.t = 0
    s.mix = 0
    s.t50 = null
    s.wallOn = true
    s.wallPos = 1
    respawn()
    bump()
  }

  const s = S.current
  const counts = useMemo(() => {
    let rl = 0; let nr = 0; let bl = 0; let nb = 0
    for (const p of s.parts) {
      if (p.kind === 'red') { nr++; if (p.x < 0) rl++ } else { nb++; if (p.x < 0) bl++ }
    }
    return { rl, nr, bl, nb }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.parts, s.wallOn, s.mix, s.t])

  return (
    <div className="nbdf" style={{ ...styles.wrap, ...(compact && portrait ? styles.wrapStack : null) }}>
      <div className="nbdf-canvas" style={{ ...styles.pane, ...(compact && portrait ? styles.paneStack : null) }}>
        <div style={styles.canvasWrap}>
          <canvas ref={canvasRef} style={styles.canvas} />
        </div>
      </div>

      <aside style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
        <div style={styles.sideScroll}>
          <div style={styles.head}>
            <div>
              <div style={styles.title}>💨 扩散 · 自己动手</div>
              <div style={styles.sub}>抽隔板 + 调温度，看两种气体怎么混匀</div>
            </div>
            <span style={styles.badge}>九年级</span>
          </div>

          <div style={styles.readRow}>
            <div style={styles.readCard}>
              <span>混合度</span>
              <b style={{ color: '#C62828' }}>{Math.round(s.mix * 100)}%</b>
            </div>
            <div style={styles.readCard}>
              <span>计时</span>
              <b style={{ color: '#37474F' }}>{s.t.toFixed(1)} s</b>
            </div>
            <div style={styles.readCard}>
              <span>50% 用时</span>
              <b style={{ color: '#B26A00' }}>{s.t50 == null ? '—' : `${s.t50.toFixed(1)} s`}</b>
            </div>
          </div>

          <div style={styles.ctrlRow}>
            <span style={styles.ctrlName}>温度</span>
            <input type="range" min="0" max="100" step="5" value={s.temp}
              onChange={(e) => { S.current.temp = +e.target.value; bump() }} style={styles.slider} />
            <span style={styles.ctrlVal}>{s.temp} ℃</span>
          </div>
          <div style={styles.ctrlRow}>
            <span style={styles.ctrlName}>每种分子</span>
            <input type="range" min="8" max="40" step="2" value={s.nRed}
              onChange={(e) => {
                S.current.nRed = +e.target.value
                S.current.nBlue = +e.target.value + 4
                resetRun()
              }} style={styles.slider} />
            <span style={styles.ctrlVal}>{s.nRed} / {s.nBlue}</span>
          </div>

          <div style={styles.btnCol}>
            <button type="button" style={styles.primary} onClick={toggleWall}>
              {s.wallOn ? '🧩 抽去隔板' : '🧩 装回隔板'}
            </button>
            <button type="button" style={styles.ghost} onClick={resetRun}>
              ↺ 重新开始（上次曲线留作对照）
            </button>
          </div>

          <div style={styles.tip}>
            左边红棕色二氧化氮、右边浅蓝空气。抽去隔板后，两种分子互相窜进对方区域，混合度从 0 升到 100%。
          </div>

          <Section title="观察要点" color="#2E7D32">
            <ul style={styles.ul}>
              <li>隔板在位时，两侧浓度各自不变——只是被隔开了，不是不运动。</li>
              <li>抽去隔板后，红色分子往右跑、蓝色分子往左跑，两侧浓度逐渐相同。</li>
              <li>把温度调高再抽板，混合到 50% 的时间更短：温度越高，分子运动越快，扩散越快。</li>
              <li>混合均匀后分子仍在乱窜，只是两侧数目趋于相等。</li>
            </ul>
          </Section>

          <Section title="数据记录" color="#1565C0">
            <table style={styles.table}>
              <thead>
                <tr><th style={styles.th}>温度</th><th style={styles.th}>NO₂ 左/右</th><th style={styles.th}>空气 左/右</th><th style={styles.th}>50% 用时</th></tr>
              </thead>
              <tbody>
                <tr>
                  <td style={styles.td}>{s.temp} ℃</td>
                  <td style={styles.td}>{counts.rl} / {counts.nr - counts.rl}</td>
                  <td style={styles.td}>{counts.bl} / {counts.nb - counts.bl}</td>
                  <td style={styles.td}>{s.t50 == null ? '—' : `${s.t50.toFixed(1)} s`}</td>
                </tr>
                {s.prev && (
                  <tr>
                    <td style={{ ...styles.td, color: '#90A4AE' }}>对照</td>
                    <td style={{ ...styles.td, color: '#90A4AE' }}>—</td>
                    <td style={{ ...styles.td, color: '#90A4AE' }}>—</td>
                    <td style={{ ...styles.td, color: '#90A4AE' }}>灰线（上一次）</td>
                  </tr>
                )}
              </tbody>
            </table>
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
  wrapStack: { flexDirection: 'column' },
  pane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },
  paneStack: { flex: '0 0 auto', height: '40vh', minHeight: 250 },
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
  sideCompact: {
    width: 268,
    flex: '0 0 268px',
  },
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
  slider: { flex: '1 1 auto', minWidth: 0, accentColor: '#C62828' },
  ctrlVal: { fontSize: 10.5, color: '#37474F', width: 52, textAlign: 'right' },
  btnCol: { display: 'flex', flexDirection: 'column', gap: 6, marginTop: 10 },
  primary: { width: '100%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8, padding: '10px 8px', fontSize: 13, fontWeight: 700, cursor: 'pointer' },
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
