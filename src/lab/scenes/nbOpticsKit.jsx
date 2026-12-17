/**
 * nbOpticsKit — 光学 Tab2「自己动手」实验台共享工具（左实验场景 + 右器材台，720×480 设计画布）。
 * 统一：画布缩放 / rAF 循环 / 指针换算 / 写实激光笔 / 红色激光束 / 标签 / 器材台样式 / 缩略图组件。
 */
import { useEffect, useRef, useState } from 'react'

export const FONT = '"PingFang SC","Microsoft YaHei",system-ui'
export const DESIGN_W = 720
export const DESIGN_H = 480

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
export const lerp = (a, b, t) => a + (b - a) * t
export const ease = t => {
  const u = clamp(t, 0, 1)
  return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2
}

export function distSeg(px, py, a, b) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const l2 = dx * dx + dy * dy
  const t = l2 > 1e-9 ? clamp(((px - a.x) * dx + (py - a.y) * dy) / l2, 0, 1) : 0
  return Math.hypot(px - (a.x + dx * t), py - (a.y + dy * t))
}

/** 画布左上角圆角步骤标签（x、y 为左上角） */
export function drawTag(ctx, x, y, text, {
  bg = 'rgba(255,255,255,0.96)',
  stroke = 'rgba(120,144,156,0.5)',
  color = '#37474F',
  fs = 10.5,
  h = 24,
  padX = 10,
} = {}) {
  ctx.save()
  ctx.font = `800 ${fs}px ${FONT}`
  const w = ctx.measureText(text).width + padX * 2
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, h / 2)
  ctx.fillStyle = bg
  ctx.fill()
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = 1.1
    ctx.stroke()
  }
  ctx.fillStyle = color
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x + padX, y + h / 2 + 0.4)
  ctx.restore()
  return w
}

/** 右上角读数标签：右边缘对齐到 rightX */
export function drawReadTag(ctx, rightX, y, text, opts = {}) {
  ctx.save()
  ctx.font = `800 ${opts.fs || 10.5}px ${FONT}`
  const w = ctx.measureText(text).width + 22
  ctx.restore()
  drawTag(ctx, rightX - w, y, text, opts)
  return w
}

/** 带浅色描边的文字标注 */
export function drawOutlinedText(ctx, text, x, y, color, { fs = 10.5, stroke = 'rgba(255,255,255,0.88)', lw = 3.2, alpha = 1, align = 'center', weight = 800 } = {}) {
  if (alpha <= 0.02) return
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.font = `${weight} ${fs}px ${FONT}`
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.lineWidth = lw
  ctx.strokeStyle = stroke
  ctx.strokeText(text, x, y)
  ctx.fillStyle = color
  ctx.fillText(text, x, y)
  ctx.restore()
}

/**
 * 彩色光束（外晕 + 中层 + 亮芯 + 方向箭头）；prog<0.62 不画箭头
 * opts: { color, glow (rgb 字符串 '255,82,64'), width, arrow, alpha }
 */
export function drawBeam(ctx, from, to, prog = 1, alpha = 1, {
  color = '#E53935', glow = '255,82,64', width = 2.6, arrow = true,
} = {}) {
  if (prog <= 0.002 || alpha <= 0.02) return
  const x2 = lerp(from.x, to.x, prog)
  const y2 = lerp(from.y, to.y, prog)
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.lineCap = 'round'
  const seg = (lw, style) => {
    ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(x2, y2)
    ctx.lineWidth = lw; ctx.strokeStyle = style; ctx.stroke()
  }
  seg(width * 4.2, `rgba(${glow},0.14)`)
  seg(width * 2.1, `rgba(${glow},0.30)`)
  seg(width, color)
  seg(width * 0.42, 'rgba(255,244,238,0.9)')
  if (arrow && prog >= 0.62) {
    const ang = Math.atan2(to.y - from.y, to.x - from.x)
    const ax = lerp(from.x, to.x, 0.6)
    const ay = lerp(from.y, to.y, 0.6)
    ctx.save()
    ctx.translate(ax, ay)
    ctx.rotate(ang)
    ctx.beginPath()
    ctx.moveTo(10.5, 0)
    ctx.lineTo(-5.5, -5.8)
    ctx.lineTo(-2.2, 0)
    ctx.lineTo(-5.5, 5.8)
    ctx.closePath()
    ctx.fillStyle = color
    ctx.fill()
    ctx.restore()
  }
  ctx.restore()
}

/** 光斑（镜面 / 界面上的亮斑） */
export function drawSpot(ctx, p, alpha = 1, rgb = '255,112,92', r = 20) {
  if (alpha <= 0.02) return
  ctx.save()
  ctx.globalAlpha *= alpha
  const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r)
  g.addColorStop(0, `rgba(${rgb},0.80)`)
  g.addColorStop(0.35, `rgba(${rgb},0.34)`)
  g.addColorStop(1, `rgba(${rgb},0)`)
  ctx.fillStyle = g
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#FFF5F2'
  ctx.beginPath(); ctx.arc(p.x, p.y, 2.4, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
}

/**
 * 写实激光笔（与光的反射定律同款）：tip 为出光口，指向 target；on 控制按键灯与出光口亮不亮。
 * 本地坐标：笔尖为原点，指向 target 为 +x；长 L=180、直径 W=18。
 */
export function drawLaserReal(ctx, tip, target, alpha = 1, on = true, L = 180, W = 18, label = 'LASER') {
  if (alpha <= 0.02) return
  const ang = Math.atan2(target.y - tip.y, target.x - tip.x)
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.translate(tip.x, tip.y)
  ctx.rotate(ang)
  ctx.save()
  ctx.translate(0, 5)
  ctx.fillStyle = 'rgba(30,48,64,0.14)'
  ctx.beginPath(); ctx.roundRect(-L, -W / 2, L, W, 6); ctx.fill()
  ctx.restore()
  const g = ctx.createLinearGradient(0, -W / 2, 0, W / 2)
  g.addColorStop(0, '#727E89'); g.addColorStop(0.32, '#3B454E'); g.addColorStop(0.7, '#1E252B'); g.addColorStop(1, '#0C1115')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.roundRect(-L, -W / 2, L - 15, W, 6); ctx.fill()
  ctx.strokeStyle = 'rgba(10,14,18,0.95)'; ctx.lineWidth = 1.3; ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.30)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(-L + 12, -W / 2 + 3.4); ctx.lineTo(-24, -W / 2 + 3.4); ctx.stroke()
  const tg = ctx.createLinearGradient(0, -W / 2, 0, W / 2)
  tg.addColorStop(0, '#EFF3F5'); tg.addColorStop(0.5, '#A9B4BD'); tg.addColorStop(1, '#66717B')
  ctx.fillStyle = tg
  ctx.beginPath(); ctx.roundRect(-L, -W / 2 + 1, 12, W - 2, 4); ctx.fill()
  ctx.strokeStyle = 'rgba(40,50,58,0.85)'; ctx.lineWidth = 1; ctx.stroke()
  ctx.fillStyle = '#D32F2F'
  ctx.fillRect(-L + 15, -W / 2 + 2, 4, W - 4)
  if (L >= 120) {
    ctx.fillStyle = '#E9C34B'
    ctx.beginPath(); ctx.roundRect(-L + 28, -5.4, 25, 10.8, 1.8); ctx.fill()
    ctx.fillStyle = '#3A2F12'
    ctx.font = `800 5.4px ${FONT}`
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText(label, -L + 40.5, 0.4)
  }
  const hg = ctx.createLinearGradient(0, -W / 2, 0, W / 2)
  hg.addColorStop(0, '#F2F5F8'); hg.addColorStop(0.45, '#B2BCC5'); hg.addColorStop(1, '#5E6A74')
  ctx.fillStyle = hg
  ctx.beginPath()
  ctx.moveTo(-15, -W / 2 + 1.2); ctx.lineTo(-4, -W / 2 + 4); ctx.lineTo(0, -W / 2 + 5.6)
  ctx.lineTo(0, W / 2 - 5.6); ctx.lineTo(-4, W / 2 - 4); ctx.lineTo(-15, W / 2 - 1.2)
  ctx.closePath(); ctx.fill()
  ctx.strokeStyle = 'rgba(30,38,46,0.88)'; ctx.lineWidth = 1.1; ctx.stroke()
  ctx.fillStyle = '#262C32'
  ctx.beginPath(); ctx.ellipse(0, 0, 2.2, 4.8, 0, 0, Math.PI * 2); ctx.fill()
  if (on) {
    const ag = ctx.createRadialGradient(3, 0, 0, 3, 0, 17)
    ag.addColorStop(0, 'rgba(255,92,72,0.92)'); ag.addColorStop(0.42, 'rgba(255,74,58,0.42)'); ag.addColorStop(1, 'rgba(255,74,58,0)')
    ctx.fillStyle = ag
    ctx.beginPath(); ctx.arc(3, 0, 17, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#FFF4F0'
    ctx.beginPath(); ctx.arc(1.2, 0, 2.5, 0, Math.PI * 2); ctx.fill()
  } else {
    ctx.fillStyle = 'rgba(90,100,110,0.9)'
    ctx.beginPath(); ctx.arc(1.2, 0, 1.5, 0, Math.PI * 2); ctx.fill()
  }
  ctx.restore()
}

/**
 * useNbCanvas — Tab2 实验台画布 hook：
 *   resize（DPR≤2、等比适配 720×480 设计画布，多余空间露出桌面底色）、rAF 循环、状态 key 变化时触发 React 重渲染（同步右侧器材台读数）。
 * 返回 { canvasRef, R_, bump, toDesign }。
 */
export function useNbCanvas(S_, drawFn, keyFn, designW = DESIGN_W, designH = DESIGN_H) {
  const canvasRef = useRef(null)
  const R_ = useRef({ k: 1, W: designW, H: designH })
  const animRef = useRef(null)
  const lastKey = useRef('')
  const [, setUi] = useState(0)
  const bump = () => setUi(v => v + 1)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    const resize = () => {
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      if (!width || !height) return
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      const k = Math.min(width / designW, height / designH) || 1
      R_.current.k = k
      ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0)
      R_.current.W = width / k
      R_.current.H = height / k
    }
    resize()
    window.addEventListener('resize', resize)
    const loop = (now) => {
      const s = S_.current
      s.clock = now / 1000
      drawFn(ctx, R_.current, s)
      const k = keyFn(s)
      if (k !== lastKey.current) {
        lastKey.current = k
        bump()
      }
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

  const toDesign = (ev) => {
    const canvas = canvasRef.current
    const rect = canvas.getBoundingClientRect()
    const k = R_.current.k || 1
    return {
      x: (ev.clientX - rect.left) / k - R_.current.W * 0.5,
      y: (ev.clientY - rect.top) / k - R_.current.H * 0.5,
    }
  }
  return { canvasRef, R_, bump, toDesign }
}

/** 竖屏判定（手机竖持会被全局旋转成横屏显示，此时改为上下布局） */
export function usePortrait() {
  const [portrait, setPortrait] = useState(() => typeof window !== 'undefined'
    && window.matchMedia('(orientation: portrait)').matches)
  useEffect(() => {
    const on = () => setPortrait(window.matchMedia('(orientation: portrait)').matches)
    window.addEventListener('resize', on)
    window.addEventListener('orientationchange', on)
    return () => {
      window.removeEventListener('resize', on)
      window.removeEventListener('orientationchange', on)
    }
  }, [])
  return portrait
}

/** 器材台缩略图（96×44 设计像素，透明底）；draw(ctx, kind) 由各实验提供 */
export function PartThumb({ kind, small, draw }) {
  const ref = useRef(null)
  useEffect(() => {
    const cv = ref.current
    if (!cv) return
    const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2)
    cv.width = Math.round(96 * dpr)
    cv.height = Math.round(44 * dpr)
    const ctx = cv.getContext('2d')
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, 96, 44)
    draw(ctx, kind)
  }, [kind, draw])
  return <canvas ref={ref} aria-hidden="true" style={small ? BS.thumbCanvasSmall : BS.thumbCanvas} />
}

/** 桌面背景（墙面 + 实验桌），y=deskY 为桌面线 */
export function drawDeskBackdrop(ctx, W, H, deskY, { wallTop = '#FAFCFE', wallBot = '#EDF3F7', deskTop = '#DCEAF1', deskBot = '#C6DCE8' } = {}) {
  const lx = -Math.max(360, W / 2 + 10)
  const rx = Math.max(360, W / 2 + 10)
  const top = -Math.max(240, H / 2 + 10)
  const bot = Math.max(240, H / 2 + 10)
  const wall = ctx.createLinearGradient(0, top, 0, deskY)
  wall.addColorStop(0, wallTop); wall.addColorStop(1, wallBot)
  ctx.fillStyle = wall
  ctx.fillRect(lx, top, rx - lx, deskY - top)
  const desk = ctx.createLinearGradient(0, deskY, 0, bot)
  desk.addColorStop(0, deskTop); desk.addColorStop(1, deskBot)
  ctx.fillStyle = desk
  ctx.fillRect(lx, deskY, rx - lx, bot - deskY)
  ctx.beginPath()
  ctx.moveTo(lx, deskY); ctx.lineTo(rx, deskY)
  ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = 2; ctx.stroke()
}

/** 右侧器材台样式（与光的反射定律 Tab2 一致） */
export const BS = {
  wrap: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#F6FAFC' },
  wrapStack: { flexDirection: 'column' },
  pane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },
  paneStack: { flex: '0 0 auto', height: '42vh', minHeight: 240 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvas: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 12, background: '#F5F9FC', touchAction: 'none' },
  bench: {
    width: 236, flex: '0 0 236px', minHeight: 0, background: '#fff', borderLeft: '1px solid #DDE5ED',
    boxShadow: '-6px 0 18px rgba(38,50,56,0.04)', display: 'flex', flexDirection: 'column',
    padding: '10px 10px 8px', boxSizing: 'border-box', gap: 8, overflowY: 'auto',
  },
  benchCompact: { width: 180, flex: '0 0 180px', padding: '6px 7px 42px', gap: 5 },
  benchStack: { width: '100%', flex: '1 1 auto', minHeight: 0, borderLeft: 'none', borderTop: '1px solid #DDE5ED', boxShadow: '0 -6px 18px rgba(38,50,56,0.06)' },
  benchHead: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 6 },
  benchTitle: { fontSize: 13.5, fontWeight: 800, color: '#263238' },
  benchSub: { fontSize: 10, color: '#90A4AE' },
  palGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 },
  palCard: { display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 1, border: '1px solid #DDE5ED', background: '#FAFCFE', color: '#37474F', borderRadius: 8, padding: '5px 6px 4px', fontSize: 11.5, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit' },
  palCardOn: { display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 1, border: '1px solid #A5D6A7', background: '#F1F8E9', color: '#2E7D32', borderRadius: 8, padding: '5px 6px 4px', fontSize: 11.5, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit' },
  palCardSmall: { display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 0, border: '1px solid #DDE5ED', background: '#FAFCFE', color: '#37474F', borderRadius: 7, padding: '2px 3px 1px', fontSize: 9.5, lineHeight: 1.15, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit' },
  palCardOnSmall: { display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 0, border: '1px solid #A5D6A7', background: '#F1F8E9', color: '#2E7D32', borderRadius: 7, padding: '2px 3px 1px', fontSize: 9.5, lineHeight: 1.15, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit' },
  palCardNext: { border: '1px solid #FFB74D', background: '#FFF8EF', boxShadow: '0 0 0 2px rgba(255,152,0,0.16)' },
  palName: { textAlign: 'center', whiteSpace: 'nowrap' },
  thumbCanvas: { width: '100%', height: 'auto', aspectRatio: '96 / 44', display: 'block', pointerEvents: 'none' },
  thumbCanvasSmall: { width: 'auto', height: 24, aspectRatio: '96 / 44', display: 'block', margin: '0 auto', pointerEvents: 'none' },
  buildStatus: { background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '7px 9px', fontSize: 10.5, lineHeight: 1.6, display: 'flex', flexDirection: 'column', gap: 2 },
  primary: { width: '100%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8, padding: '8px 6px', fontSize: 12, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit' },
  primaryBusy: { opacity: 0.55, cursor: 'not-allowed' },
  readRow: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 },
  readCard: { display: 'flex', flexDirection: 'column', gap: 2, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '5px 7px', fontSize: 10, color: '#78909C', minWidth: 0 },
  tableBox: { display: 'flex', flexDirection: 'column', gap: 4 },
  tableTitle: { fontSize: 11, fontWeight: 800, color: '#1565C0' },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: 10.5, tableLayout: 'fixed' },
  th: { background: '#EAF2FC', color: '#1565C0', fontWeight: 800, padding: '4px 2px', border: '1px solid #C9DAF0', textAlign: 'center', whiteSpace: 'nowrap' },
  td: { padding: '3px 2px', border: '1px solid #DDE6F0', textAlign: 'center', whiteSpace: 'nowrap' },
  tdEmpty: { padding: '7px 6px', border: '1px solid #DDE6F0', textAlign: 'center', color: '#90A4AE', fontSize: 10, lineHeight: 1.5, whiteSpace: 'normal' },
  conclusion: { background: '#F1F8E9', border: '1px solid #C5E1A5', borderRadius: 8, padding: '7px 9px', fontSize: 10.5, lineHeight: 1.6, color: '#2E4A1A' },
  resetBtn: { width: '100%', marginTop: 'auto', border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#455A64', borderRadius: 8, padding: '7px 6px', fontSize: 11.5, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0 },
}

/** 通用自绘小控件（右侧器材台里的滑杆 / 切换按钮 / 动作按钮） */
export const BTN = {
  row: { display: 'flex', flexWrap: 'wrap', gap: 5 },
  chip: { border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#455A64', borderRadius: 999, padding: '4px 9px', fontSize: 10.5, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' },
  chipOn: { border: '1px solid #42A5F5', background: '#E3F2FD', color: '#1565C0' },
  chipOff: { border: '1px solid #B0BEC5', background: '#ECEFF1', color: '#546E7A' },
  slider: { width: '100%', accentColor: '#FB8C00', margin: 0 },
  sliderRow: { display: 'flex', alignItems: 'center', gap: 6, fontSize: 10.5, color: '#546E7A', fontWeight: 700 },
  sliderVal: { minWidth: 46, textAlign: 'right', color: '#E65100', fontWeight: 800 },
}