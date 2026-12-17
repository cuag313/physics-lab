import { useRef } from 'react'
import { useCompactUI } from '../utils/compactUI'
import { chip } from './brownianRig'
import {
  FOCAL_CM, imageOf, canRecord, snapU, snapVS, recordRow,
  CONCAVE_IMAGE_LABEL, CONCAVE_CONCLUSION,
} from './concaveLensModel'
import {
  FONT, BS, clamp, drawTag, drawOutlinedText, drawDeskBackdrop,
  useNbCanvas, usePortrait, PartThumb,
} from './nbOpticsKit'

/**
 * NbConcaveLensLab — 凹透镜成像规律 · Tab2「自己动手」
 * 左实验场景（720×480，1 cm = 6 px，光具座 0~100 cm）+ 右器材台。
 *
 * 实物 1:1：光具座 100 cm 带刻度；凹透镜（焦距 10 cm、直径 5 cm，固定在 50 cm 刻度）；
 * 蜡烛约 5.8 cm；光屏 12×22 cm。流程：
 *   build（装 4 件）→ align（拖蜡烛上下，三心同高）
 *   → measure（先把光屏放到凹透镜另一侧拖一拖：屏上始终没有像 → 虚像；再拖蜡烛改变物距 u，记录三组）
 *   → done（归纳凹透镜成像规律）。
 * 凹透镜对任何物体都成正立、缩小的虚像：像与物同侧、在透镜与焦点之间（|v| < 10 cm），光屏承接不到。
 */

const CM = 6
const AMBER = '#EF6C00'
const GREEN = '#2E7D32'
const PURPLE = '#6A1B9A'
const F = FOCAL_CM

const BENCH_Y = 92
const CANDLE_W = 1.8 * CM
const CANDLE_H = 4.2 * CM
const WICK = 1.8
const FLAME_H = 9.6
const FLAME_HALF = 4.8
const FLAME_C_H = CANDLE_H + WICK + FLAME_HALF
const LIFT_TARGET = -8
const LENS_S = 50
const LENS_HALF = 2.5 * CM
const AXIS_Y = BENCH_Y + LIFT_TARGET - FLAME_C_H
const H_TIP = AXIS_Y - (BENCH_Y + LIFT_TARGET - (CANDLE_H + WICK + FLAME_H))
const LIFT_START = 0
const SCREEN_W = 12 * CM
const SCREEN_HALF = 11 * CM
const FPX = F * CM

const PART_ORDER = ['bench', 'candle', 'lens', 'screen']
const PARTS = [
  { key: 'bench', name: '光具座', tip: '长 100 cm，带 0~100 cm 刻度的导轨' },
  { key: 'candle', name: '蜡烛', tip: '点燃的蜡烛（约 5.8 cm），装在光具座的滑块上' },
  { key: 'lens', name: '凹透镜', tip: '焦距 10 cm、直径 5 cm 的凹透镜（中间薄、两边厚），固定在 50 cm 刻度处' },
  { key: 'screen', name: '光屏', tip: '12 cm × 22 cm 白色光屏，用来试着承接像' },
]
const PART_NAME = Object.fromEntries(PARTS.map(p => [p.key, p.name]))
const INIT_MSG = '先把器材按顺序装到左边光具座上（光具座 → 蜡烛 → 凹透镜 → 光屏）。'

const sToX = s => (s - LENS_S) * CM
const instCount = s => PART_ORDER.reduce((n, k) => n + (s.installed[k] ? 1 : 0), 0)

/* ================= 场景绘制 ================= */

function drawRail(ctx) {
  ctx.save()
  ctx.fillStyle = 'rgba(40,60,80,0.14)'
  ctx.beginPath(); ctx.roundRect(-304, BENCH_Y + 18, 608, 4, 2); ctx.fill()
  const g = ctx.createLinearGradient(0, BENCH_Y, 0, BENCH_Y + 18)
  g.addColorStop(0, '#DDE4E9'); g.addColorStop(0.42, '#B0BCC5'); g.addColorStop(1, '#7E8B96')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.roundRect(-300, BENCH_Y, 600, 18, 4); ctx.fill()
  ctx.strokeStyle = 'rgba(62,76,88,0.85)'; ctx.lineWidth = 1.2; ctx.stroke()
  ctx.strokeStyle = 'rgba(40,54,66,0.82)'
  for (let cm = 0; cm <= 100; cm++) {
    const x = sToX(cm)
    const big = cm % 10 === 0
    const mid = cm % 5 === 0
    ctx.lineWidth = big ? 1.3 : 1
    ctx.beginPath(); ctx.moveTo(x, BENCH_Y + 17); ctx.lineTo(x, BENCH_Y + 17 - (big ? 8 : mid ? 5.5 : 3.2)); ctx.stroke()
    if (big) {
      ctx.fillStyle = 'rgba(34,46,58,0.88)'
      ctx.font = `700 7px ${FONT}`
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(String(cm), x, BENCH_Y + 4.6)
    }
  }
  ctx.strokeStyle = 'rgba(90,110,128,0.5)'; ctx.lineWidth = 1.1; ctx.setLineDash([7, 5])
  ctx.beginPath(); ctx.moveTo(-304, AXIS_Y); ctx.lineTo(304, AXIS_Y); ctx.stroke()
  ctx.setLineDash([])
  /* 焦点：凹透镜的虚焦点在物侧（左），标 F；右侧标 F′ */
  for (const [ms, label] of [[LENS_S - F, 'F'], [LENS_S + F, 'F′']]) {
    const x = sToX(ms)
    ctx.fillStyle = 'rgba(84,110,130,0.9)'
    ctx.beginPath(); ctx.arc(x, AXIS_Y, 2.2, 0, Math.PI * 2); ctx.fill()
    ctx.font = `800 8px ${FONT}`
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText(label, x, AXIS_Y + 11)
  }
  ctx.restore()
}

function flameShape(ctx, x, yBase, fh, hw) {
  ctx.beginPath()
  ctx.moveTo(x, yBase)
  ctx.bezierCurveTo(x + hw, yBase - fh * 0.36, x + hw * 0.7, yBase - fh * 0.82, x, yBase - fh)
  ctx.bezierCurveTo(x - hw * 0.7, yBase - fh * 0.82, x - hw, yBase - fh * 0.36, x, yBase)
  ctx.closePath()
}

/** 写实蜡烛：x 中心，restY 烛台底面；mode='obj' 实物；'virtual' 正立放大/缩小虚像（按 m 缩放、虚线轮廓） */
function drawCandle(ctx, x, restY, { mode = 'obj', m = 1, alpha = 1, clock = 0 } = {}) {
  if (alpha <= 0.02) return
  const hw = CANDLE_W / 2
  const ghost = mode === 'virtual'
  ctx.save()
  ctx.globalAlpha *= alpha
  if (mode === 'virtual') {
    ctx.translate(x, AXIS_Y)
    ctx.scale(m, m)
    ctx.translate(-x, -AXIS_Y)
  }
  if (mode === 'obj') {
    const bg = ctx.createLinearGradient(0, restY, 0, restY + 14)
    bg.addColorStop(0, '#5A636C'); bg.addColorStop(0.5, '#2D3339'); bg.addColorStop(1, '#161A1E')
    ctx.fillStyle = bg
    ctx.beginPath(); ctx.roundRect(x - 14, restY, 28, 13, 3); ctx.fill()
    ctx.strokeStyle = 'rgba(8,10,12,0.9)'; ctx.lineWidth = 1; ctx.stroke()
    ctx.fillStyle = '#9AA5AE'
    ctx.beginPath(); ctx.arc(x - 8, restY + 6.5, 1.6, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.arc(x + 8, restY + 6.5, 1.6, 0, Math.PI * 2); ctx.fill()
  }
  const g = ctx.createLinearGradient(x - hw, 0, x + hw, 0)
  g.addColorStop(0, '#DCC79F'); g.addColorStop(0.3, '#FFF7E4'); g.addColorStop(0.64, '#F5E7CA'); g.addColorStop(1, '#C7AF84')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.roundRect(x - hw, restY - CANDLE_H, hw * 2, CANDLE_H, 3); ctx.fill()
  ctx.strokeStyle = 'rgba(146,122,84,0.65)'; ctx.lineWidth = 1.1; ctx.stroke()
  ctx.fillStyle = 'rgba(255,255,255,0.5)'
  ctx.beginPath(); ctx.roundRect(x - hw + 3.6, restY - CANDLE_H + 5, 2.6, CANDLE_H - 12, 1.3); ctx.fill()
  ctx.fillStyle = '#FFFBF0'
  ctx.beginPath(); ctx.ellipse(x, restY - CANDLE_H + 1, hw, 2.6, 0, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = 'rgba(150,126,88,0.62)'; ctx.lineWidth = 1; ctx.stroke()
  ctx.strokeStyle = 'rgba(255,250,235,0.9)'; ctx.lineWidth = 2; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(x - 3.2, restY - CANDLE_H + 3); ctx.lineTo(x - 3.2, restY - CANDLE_H + 10); ctx.stroke()
  const wickTop = restY - CANDLE_H - WICK
  ctx.strokeStyle = '#3A2F26'; ctx.lineWidth = 1.6
  ctx.beginPath(); ctx.moveTo(x, restY - CANDLE_H); ctx.lineTo(x, wickTop); ctx.stroke()
  {
    const cx = x + Math.sin(clock * 6 + x * 0.07) * 0.6
    const gl = ctx.createRadialGradient(cx, wickTop - FLAME_HALF, 0, cx, wickTop - FLAME_HALF, 26)
    gl.addColorStop(0, 'rgba(255,178,66,0.34)'); gl.addColorStop(1, 'rgba(255,178,66,0)')
    ctx.fillStyle = gl
    ctx.beginPath(); ctx.arc(cx, wickTop - FLAME_HALF, 26, 0, Math.PI * 2); ctx.fill()
    flameShape(ctx, cx, wickTop + 1.4, FLAME_H, FLAME_HALF * 0.98)
    const fg = ctx.createRadialGradient(cx, wickTop - FLAME_HALF * 0.6, 1, cx, wickTop - FLAME_HALF, FLAME_H)
    fg.addColorStop(0, '#FFF9D6'); fg.addColorStop(0.34, '#FFD54F'); fg.addColorStop(0.72, '#FF9800'); fg.addColorStop(1, '#FF6F3C')
    ctx.fillStyle = fg; ctx.fill()
    flameShape(ctx, cx, wickTop, FLAME_H * 0.5, FLAME_HALF * 0.5)
    ctx.fillStyle = 'rgba(255,252,230,0.92)'; ctx.fill()
  }
  if (ghost) {
    ctx.setLineDash([4.5, 3.2])
    ctx.strokeStyle = 'rgba(106,27,154,0.9)'; ctx.lineWidth = 1.3
    ctx.beginPath(); ctx.roundRect(x - hw - 3, wickTop - FLAME_H - 3, hw * 2 + 6, CANDLE_H + WICK + FLAME_H + 6, 5); ctx.stroke()
    ctx.setLineDash([])
  }
  ctx.restore()
}

/** 凹透镜：中间薄、两边厚（半高 15 px = 2.5 cm，直径 5 cm） */
function drawConcaveLens(ctx) {
  ctx.save()
  const bg = ctx.createLinearGradient(0, BENCH_Y, 0, BENCH_Y + 14)
  bg.addColorStop(0, '#5A636C'); bg.addColorStop(0.5, '#2D3339'); bg.addColorStop(1, '#161A1E')
  ctx.fillStyle = bg
  ctx.beginPath(); ctx.roundRect(-14, BENCH_Y, 28, 13, 3); ctx.fill()
  ctx.strokeStyle = 'rgba(8,10,12,0.9)'; ctx.lineWidth = 1; ctx.stroke()
  ctx.fillStyle = '#48525B'
  ctx.fillRect(-2, AXIS_Y + LENS_HALF, 4, BENCH_Y - (AXIS_Y + LENS_HALF))
  const w = 9
  ctx.beginPath()
  ctx.moveTo(-w, AXIS_Y - LENS_HALF)
  ctx.quadraticCurveTo(-2.2, AXIS_Y, -w, AXIS_Y + LENS_HALF)
  ctx.lineTo(w, AXIS_Y + LENS_HALF)
  ctx.quadraticCurveTo(2.2, AXIS_Y, w, AXIS_Y - LENS_HALF)
  ctx.closePath()
  const g = ctx.createLinearGradient(-w, 0, w, 0)
  g.addColorStop(0, 'rgba(150,204,230,0.9)'); g.addColorStop(0.35, 'rgba(234,248,255,0.88)')
  g.addColorStop(0.65, 'rgba(198,230,246,0.82)'); g.addColorStop(1, 'rgba(142,198,226,0.9)')
  ctx.fillStyle = g; ctx.fill()
  ctx.strokeStyle = 'rgba(62,116,146,0.95)'; ctx.lineWidth = 1.6; ctx.stroke()
  /* 凹透镜符号：两端向内的箭头 */
  ctx.strokeStyle = '#2E5F7A'; ctx.fillStyle = '#2E5F7A'; ctx.lineWidth = 1.3
  for (const s of [1, -1]) {
    const yy = AXIS_Y + s * (LENS_HALF - 2)
    ctx.beginPath(); ctx.moveTo(-10, yy); ctx.lineTo(10, yy); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(0, yy + s * 2.6); ctx.lineTo(-4.4, yy); ctx.lineTo(4.4, yy); ctx.closePath(); ctx.fill()
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(-4.8, AXIS_Y - 8); ctx.lineTo(-5.6, AXIS_Y - 1); ctx.stroke()
  ctx.restore()
}

/** 光屏：屏面 12×22 cm，中心在主光轴上。凹透镜成虚像，屏上永远没有像（也不画模糊光斑） */
function drawScreen(ctx, x, { alpha = 1 } = {}) {
  if (alpha <= 0.02) return
  const hw = SCREEN_W / 2
  ctx.save()
  ctx.globalAlpha *= alpha
  const g = ctx.createLinearGradient(0, AXIS_Y - SCREEN_HALF, 0, AXIS_Y + SCREEN_HALF)
  g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.55, '#F5F8FA'); g.addColorStop(1, '#DEE6EC')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.roundRect(x - hw, AXIS_Y - SCREEN_HALF, SCREEN_W, SCREEN_HALF * 2, 3.5); ctx.fill()
  ctx.strokeStyle = '#8E9DA9'; ctx.lineWidth = 1.7; ctx.stroke()
  ctx.strokeStyle = 'rgba(148,162,174,0.45)'; ctx.lineWidth = 1
  ctx.beginPath(); ctx.roundRect(x - hw + 4, AXIS_Y - SCREEN_HALF + 4, SCREEN_W - 8, SCREEN_HALF * 2 - 8, 2); ctx.stroke()
  ctx.restore()
}

/** 凹透镜成像光路：平行主光轴的光线（反向延长过 F）、过光心的光线（方向不变），反向延长线交于虚像顶 */
function drawRays(ctx, u) {
  const tipY = AXIS_Y - H_TIP
  const xo = -u * CM
  const im = imageOf(u)
  const xi = im.v * CM
  const iy = AXIS_Y - im.m * H_TIP
  const s1 = (tipY - AXIS_Y) / FPX
  const s2 = (AXIS_Y - tipY) / (0 - xo)
  const xe = 290
  ctx.save()
  const seg = (pts, color, { alpha = 1, dash = null, w = 1.7 } = {}) => {
    ctx.save(); ctx.globalAlpha *= alpha
    ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    if (dash) ctx.setLineDash(dash)
    ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke()
    ctx.restore()
  }
  /* 入射 */
  seg([[xo, tipY], [0, tipY]], '#FF7A1A')
  seg([[xo, tipY], [0, AXIS_Y]], '#1E88E5')
  /* 折射光发散 */
  seg([[0, tipY], [xe, tipY + s1 * xe]], '#FF7A1A')
  seg([[0, AXIS_Y], [xe, AXIS_Y + s2 * xe]], '#1E88E5')
  /* 反向延长线（虚线）→ 虚像顶 */
  seg([[0, tipY], [xi, iy]], '#FF7A1A', { dash: [5, 4], w: 1.4, alpha: 0.9 })
  seg([[0, AXIS_Y], [xi, iy]], '#1E88E5', { dash: [5, 4], w: 1.4, alpha: 0.9 })
  ctx.restore()
}

function drawGhost(ctx, key, clock) {
  if (!key) return
  const a = 0.44 + 0.28 * Math.abs(Math.sin(clock * 3.4))
  ctx.save()
  ctx.strokeStyle = `rgba(230,126,20,${a})`
  ctx.fillStyle = 'rgba(255,183,77,0.10)'
  ctx.lineWidth = 1.8
  ctx.setLineDash([6, 4])
  if (key === 'bench') {
    ctx.beginPath(); ctx.roundRect(-300, BENCH_Y, 600, 18, 4); ctx.fill(); ctx.stroke()
    drawOutlinedText(ctx, '光具座放这里（0~100 cm）', 0, BENCH_Y - 20, `rgba(180,96,10,${Math.min(1, a + 0.3)})`, { fs: 11 })
  } else if (key === 'candle') {
    ctx.beginPath(); ctx.roundRect(-30 * CM - 12, AXIS_Y - 10, 24, BENCH_Y - AXIS_Y + 10, 4); ctx.fill(); ctx.stroke()
    drawOutlinedText(ctx, '蜡烛装在 20 cm 刻度处', -30 * CM, AXIS_Y - 30, `rgba(180,96,10,${Math.min(1, a + 0.3)})`, { fs: 11 })
  } else if (key === 'lens') {
    ctx.beginPath(); ctx.roundRect(-LENS_HALF, AXIS_Y - LENS_HALF, LENS_HALF * 2, LENS_HALF * 2, 6); ctx.fill(); ctx.stroke()
    drawOutlinedText(ctx, '凹透镜装在 50 cm 刻度处', 0, AXIS_Y - LENS_HALF - 16, `rgba(180,96,10,${Math.min(1, a + 0.3)})`, { fs: 11 })
  } else if (key === 'screen') {
    const x = sToX(58)
    ctx.beginPath(); ctx.roundRect(x - SCREEN_W / 2, AXIS_Y - SCREEN_HALF, SCREEN_W, SCREEN_HALF * 2, 5); ctx.fill(); ctx.stroke()
    drawOutlinedText(ctx, '光屏', x, AXIS_Y - SCREEN_HALF - 14, `rgba(180,96,10,${Math.min(1, a + 0.3)})`, { fs: 11 })
  }
  ctx.setLineDash([])
  ctx.restore()
}

function drawVarDim(ctx, x1, x2, y, color, label) {
  if (Math.abs(x2 - x1) < 14) return
  ctx.save()
  ctx.strokeStyle = color; ctx.lineWidth = 1.7
  ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke()
  const tick = x => { ctx.beginPath(); ctx.moveTo(x, y - 4.5); ctx.lineTo(x, y + 4.5); ctx.stroke() }
  tick(x1); tick(x2)
  ctx.beginPath(); ctx.moveTo(x1 + 1, y); ctx.lineTo(x1 + 6.5, y - 3); ctx.lineTo(x1 + 6.5, y + 3); ctx.closePath(); ctx.fillStyle = color; ctx.fill()
  ctx.beginPath(); ctx.moveTo(x2 - 1, y); ctx.lineTo(x2 - 6.5, y - 3); ctx.lineTo(x2 - 6.5, y + 3); ctx.closePath(); ctx.fill()
  drawOutlinedText(ctx, label, (x1 + x2) / 2, y - 8, color, { fs: 9.6 })
  ctx.restore()
}

function chipW(ctx, text, fs, minW) {
  ctx.save(); ctx.font = `700 ${fs}px ${FONT}`
  const w = ctx.measureText(text).width + 28
  ctx.restore()
  return Math.max(minW, w)
}

/* ================= 组件 ================= */

export default function NbConcaveLensLab() {
  const compact = useCompactUI()
  const portrait = usePortrait()
  const S_ = useRef({
    phase: 'build',
    installed: { bench: false, candle: false, lens: false, screen: false },
    buildMsg: INIT_MSG,
    lift: LIFT_START,
    u: 30,
    vS: 8,
    rows: [],
    screenTried: false,
    drag: null,
    clock: 0,
  })

  const keyFn = s => `${s.phase}|${Math.round(s.u * 10)}|${Math.round(s.vS * 10)}|${Math.round(s.lift * 10)}|${s.rows.length}|${s.screenTried ? 1 : 0}|${PART_ORDER.map(k => (s.installed[k] ? 1 : 0)).join('')}|${s.buildMsg}`
  const { canvasRef, bump, toDesign } = useNbCanvas(S_, draw, keyFn)

  const alignOff = s => (BENCH_Y + s.lift - FLAME_C_H) - AXIS_Y

  function install(key) {
    const s = S_.current
    if (s.phase !== 'build' || s.installed[key]) return
    const nextPart = PART_ORDER.find(k => !s.installed[k])
    if (key !== nextPart) {
      s.buildMsg = `先装「${PART_NAME[nextPart]}」：器材要按顺序一件一件装到左边光具座上。`
      bump(); return
    }
    s.installed[key] = true
    if (key === 'bench') s.buildMsg = '光具座放好了（0~100 cm 刻度）。接着把点燃的蜡烛装到 20 cm 刻度处。'
    else if (key === 'candle') s.buildMsg = '蜡烛装好了。接着把凹透镜（焦距 10 cm）固定在 50 cm 刻度处。'
    else if (key === 'lens') s.buildMsg = '凹透镜装好了。再把光屏装到导轨上。'
    if (PART_ORDER.every(k => s.installed[k])) {
      s.phase = 'align'
      s.lift = LIFT_START
      s.u = 30
      s.vS = 8
      s.buildMsg = '器材装齐了！现在烛焰偏低——按住蜡烛上下拖动，把烛焰中心调到与凹透镜光心同一高度（三心同高）。'
    }
    bump()
  }

  function finishCheck(s) {
    if (s.phase === 'measure' && s.rows.length >= 3) {
      s.phase = 'done'
      s.buildMsg = '✓ 三组数据记满了：凹透镜对任何物体都成正立、缩小的虚像，光屏承接不到。'
    }
  }

  function record() {
    const s = S_.current
    if (s.phase !== 'measure' || s.drag) return
    if (!canRecord(s.u, s.rows, s.screenTried)) return
    const row = recordRow(s.rows.length + 1, s.u)
    s.rows.push(row)
    const im = imageOf(row.u)
    if (s.rows.length >= 3) {
      finishCheck(s)
      s.buildMsg = '✓ 三组数据记满了：凹透镜对任何物体都成正立、缩小的虚像（像在焦距以内、物与透镜之间），光屏承接不到。'
    } else {
      s.buildMsg = `✓ 已记录第 ${row.no} 组：u = ${row.u.toFixed(1)} cm，|v| = ${row.v.toFixed(1)} cm，放大 ${im.m.toFixed(2)} 倍——正立、缩小的虚像。再换个不同的物距，记录下一组。`
      finishCheck(s)
    }
    bump()
  }

  function reset() {
    const s = S_.current
    s.phase = 'build'
    s.installed = { bench: false, candle: false, lens: false, screen: false }
    s.buildMsg = INIT_MSG
    s.lift = LIFT_START
    s.u = 30
    s.vS = 8
    s.rows = []
    s.screenTried = false
    s.drag = null
    bump()
  }

  const candleXOf = s => -s.u * CM
  const screenXOf = s => s.vS * CM

  function hitCandle(p, s) {
    return Math.abs(p.x - candleXOf(s)) < 22 && p.y > AXIS_Y - 26 && p.y < BENCH_Y + 8
  }
  function hitScreen(p, s) {
    return Math.abs(p.x - screenXOf(s)) < SCREEN_W / 2 + 4 && p.y > AXIS_Y - SCREEN_HALF - 6 && p.y < BENCH_Y + 8
  }

  function onDown(ev) {
    const s = S_.current
    const p = toDesign(ev)
    if (s.phase === 'align' && hitCandle(p, s)) {
      s.drag = { type: 'lift', gy: p.y - s.lift }
      ev.preventDefault()
    } else if (s.phase === 'measure') {
      if (hitCandle(p, s)) { s.drag = { type: 'u' }; ev.preventDefault() }
      else if (hitScreen(p, s)) { s.drag = { type: 'vS' }; ev.preventDefault() }
    }
  }

  function onMove(ev) {
    const s = S_.current
    const p = toDesign(ev)
    if (!s.drag) {
      const c = canvasRef.current
      if (c) {
        let cur = 'default'
        if (s.phase === 'align' && hitCandle(p, s)) cur = 'ns-resize'
        if (s.phase === 'measure' && (hitCandle(p, s) || hitScreen(p, s))) cur = 'grab'
        c.style.cursor = cur
      }
      return
    }
    if (s.drag.type === 'lift') {
      s.lift = clamp(p.y - s.drag.gy, LIFT_TARGET - 14, LIFT_TARGET + 30)
      ev.preventDefault()
    } else if (s.drag.type === 'u') {
      s.u = snapU(Math.abs(p.x) / CM)
      ev.preventDefault()
    } else if (s.drag.type === 'vS') {
      s.vS = snapVS(p.x / CM)
      ev.preventDefault()
    }
  }

  function onUp() {
    const s = S_.current
    if (!s.drag) return
    const type = s.drag.type
    s.drag = null
    if (type === 'lift') {
      if (Math.abs(alignOff(s)) <= 2.6) {
        s.lift = LIFT_TARGET
        s.phase = 'measure'
        s.u = 30
        s.vS = 8
        s.buildMsg = '三心同高 ✓ 烛焰中心、凹透镜光心、光屏中心在同一高度。先拖动光屏到凹透镜另一侧移一移，看看屏上有没有像。'
      } else {
        const off = alignOff(s)
        s.buildMsg = `还没同高：烛焰中心比凹透镜光心${off > 0 ? '低' : '高'} ${(Math.abs(off) / CM).toFixed(1)} cm。继续上下拖动蜡烛，让烛焰中心落在虚线（主光轴）上。`
      }
    } else if (type === 'vS') {
      if (!s.screenTried) {
        s.screenTried = true
        s.buildMsg = `光屏移到了 ${s.vS.toFixed(1)} cm 处——屏上什么也没有！凹透镜所成的像不能用光屏承接，是虚像（与物同侧、正立、缩小）。继续移动光屏看看，再拖蜡烛改变物距 u，记录三组数据。`
      } else {
        s.buildMsg = `光屏在 ${s.vS.toFixed(1)} cm 处，屏上仍然没有像——虚像不能用光屏承接。拖动蜡烛改变物距 u，再点「记录这一组数据」。`
      }
    } else if (type === 'u') {
      const im = imageOf(s.u)
      if (!s.screenTried) {
        s.buildMsg = `蜡烛在 u = ${s.u.toFixed(1)} cm。左边虚线里是它的虚像：正立、缩小（放大 ${im.m.toFixed(2)} 倍），在透镜与焦点之间。先把光屏放到凹透镜另一侧拖一拖，看看屏上有没有像。`
      } else {
        s.buildMsg = `u = ${s.u.toFixed(1)} cm：虚像与物同侧、正立、缩小（|v| = ${Math.abs(im.v).toFixed(1)} cm，放大 ${im.m.toFixed(2)} 倍），像在透镜与焦点之间。`
      }
    }
    bump()
  }

  function onLeave() {
    const c = canvasRef.current
    if (c) c.style.cursor = 'default'
  }

  /* ================= 绘制 ================= */
  function draw(ctx, R, s) {
    const W = R.W
    const H = R.H
    ctx.fillStyle = '#F5F9FC'
    ctx.fillRect(0, 0, W, H)
    ctx.save()
    ctx.translate(W / 2, H / 2)

    drawDeskBackdrop(ctx, W, H, BENCH_Y + 18)

    const inst = s.installed
    const cnt = instCount(s)
    if (s.phase === 'build' && cnt === 0) {
      ctx.save()
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.font = `800 15px ${FONT}`; ctx.fillStyle = '#607D8B'
      ctx.fillText('光具座上还没有器材', 0, -56)
      ctx.font = `600 11px ${FONT}`; ctx.fillStyle = '#90A4AE'
      ctx.fillText('点右侧「器材台」的卡片，把器材一件件装到左边场景', 0, -32)
      ctx.restore()
    }

    if (inst.bench) drawRail(ctx)

    const xo = -s.u * CM
    const xs = s.vS * CM
    const im = imageOf(s.u)
    const explore = s.phase === 'measure' || s.phase === 'done'
    const restY = BENCH_Y + s.lift
    const candleRest = s.phase === 'build' || s.phase === 'align' ? restY : BENCH_Y + LIFT_TARGET

    if (inst.screen) drawScreen(ctx, xs)
    if (inst.candle) drawCandle(ctx, xo, candleRest, { clock: s.clock })
    if (inst.lens) drawConcaveLens(ctx)

    /* 虚像 + 光路 */
    if (explore && inst.candle && inst.lens) {
      const xi = im.v * CM
      drawCandle(ctx, xi, BENCH_Y + LIFT_TARGET, { mode: 'virtual', m: im.m, alpha: 0.85, clock: s.clock })
      drawRays(ctx, s.u)
      /* 虚像标注 */
      const ilab = `虚像：正立、缩小（放大 ${im.m.toFixed(2)} 倍）`
      const iw = chipW(ctx, ilab, 9.4, 150)
      chip(ctx, xi, AXIS_Y - 62, iw, 21, ilab, { fill: '#EDE7F6', stroke: '#B39DDB', color: '#4527A0', fs: 9.4 })
      if (s.screenTried) {
        const st2 = '光屏上没有像（虚像承接不到）'
        chip(ctx, xs, AXIS_Y - SCREEN_HALF - 26, chipW(ctx, st2, 9.4, 150), 21, st2, {
          fill: '#FFEBEE', stroke: '#EF9A9A', color: '#B71C1C', fs: 9.4,
        })
      }
      /* 尺寸标注：u（烛→镜）、|v|（像→镜） */
      const y1 = BENCH_Y + 42
      drawVarDim(ctx, xo, 0, y1, AMBER, `u = ${s.u.toFixed(1)} cm`)
      drawVarDim(ctx, xi, 0, y1 + 16, GREEN, `|v| = ${Math.abs(im.v).toFixed(1)} cm`)
    }

    /* 标注文字 */
    if (inst.candle) drawOutlinedText(ctx, 'A', xo - 15, candleRest - 14, '#37474F', { fs: 11 })
    if (inst.lens) drawOutlinedText(ctx, '凹透镜 f = 10 cm', -12, AXIS_Y - LENS_HALF - 12, '#3B5468', { fs: 10, align: 'right' })
    if (inst.screen) drawOutlinedText(ctx, '光屏', xs, AXIS_Y - SCREEN_HALF - 12, '#3B5468', { fs: 10 })

    /* align 阶段：主光轴对齐提示 */
    if (s.phase === 'align' && inst.candle && inst.lens) {
      const fcY = restY - FLAME_C_H
      ctx.save()
      ctx.strokeStyle = 'rgba(230,126,20,0.85)'; ctx.lineWidth = 1.4; ctx.setLineDash([4, 3])
      ctx.beginPath(); ctx.moveTo(xo - 30, fcY); ctx.lineTo(60, fcY); ctx.stroke()
      ctx.setLineDash([])
      ctx.fillStyle = '#E65100'
      ctx.beginPath(); ctx.arc(xo, fcY, 3, 0, Math.PI * 2); ctx.fill()
      ctx.beginPath(); ctx.arc(0, AXIS_Y, 3, 0, Math.PI * 2); ctx.fill()
      ctx.restore()
      const off = alignOff(s)
      if (Math.abs(off) > 2.6) {
        const tipTxt = `烛焰${off > 0 ? '偏低' : '偏高'} ${(Math.abs(off) / CM).toFixed(1)} cm`
        chip(ctx, xo, fcY - 28, chipW(ctx, tipTxt, 9.4, 80), 20, tipTxt, {
          fill: '#FFF3E0', stroke: '#F0A75A', color: '#AD4E00', fs: 9.4,
        })
        const a = 0.5 + 0.4 * Math.abs(Math.sin(s.clock * 3.4))
        ctx.save()
        ctx.strokeStyle = `rgba(230,126,20,${a})`; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
        for (let i = 0; i < 2; i++) {
          const yy = fcY + 18 + i * 9 - (Math.sin(s.clock * 3.4) + 1) * 2
          ctx.beginPath(); ctx.moveTo(xo - 7, yy + 5); ctx.lineTo(xo, yy - 2); ctx.lineTo(xo + 7, yy + 5); ctx.stroke()
        }
        ctx.restore()
      } else {
        chip(ctx, xo, fcY - 28, 82, 20, '三心同高 ✓', { fill: '#E8F5E9', stroke: '#81C784', color: '#1B5E20', fs: 9.4 })
      }
      ctx.save()
      ctx.strokeStyle = '#2E7D32'; ctx.lineWidth = 1.6
      ctx.beginPath(); ctx.moveTo(xs - 9, AXIS_Y); ctx.lineTo(xs + 9, AXIS_Y); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(xs, AXIS_Y - 9); ctx.lineTo(xs, AXIS_Y + 9); ctx.stroke()
      ctx.fillStyle = '#2E7D32'
      ctx.beginPath(); ctx.arc(xs, AXIS_Y, 3, 0, Math.PI * 2); ctx.fill()
      ctx.restore()
    }

    if (s.phase === 'build') drawGhost(ctx, PART_ORDER.find(k => !inst[k]), s.clock)

    /* 顶部标签 */
    const PHASE_TITLE = {
      build: `① 按顺序装配器材（${cnt}/4）`,
      align: '② 调节烛焰、凹透镜光心、光屏同高',
      measure: `③ 拖光屏试承接 · 记录数据（${s.rows.length}/3）`,
      done: '✓ 凹透镜成像规律',
    }
    drawTag(ctx, -282, -226, PHASE_TITLE[s.phase], {
      bg: 'rgba(255,255,255,0.95)', stroke: 'rgba(120,144,156,0.5)', color: '#37474F', fs: 10.5, h: 24,
    })
    let readText
    if (s.phase === 'build') readText = `器材 ${cnt}/4`
    else if (s.phase === 'align') {
      const off = alignOff(s)
      readText = Math.abs(off) <= 2.6 ? '三心同高 ✓' : `烛焰中心${off > 0 ? '偏低' : '偏高'} ${(Math.abs(off) / CM).toFixed(1)} cm`
    } else {
      readText = `u = ${s.u.toFixed(1)} cm   |v| = ${Math.abs(im.v).toFixed(1)} cm   m = ${im.m.toFixed(2)}`
    }
    ctx.save(); ctx.font = `800 10.5px ${FONT}`
    const rw = ctx.measureText(readText).width + 22
    ctx.restore()
    drawTag(ctx, 348 - rw, -226, readText, {
      bg: 'rgba(255,255,255,0.95)', stroke: 'rgba(120,144,156,0.5)', color: '#37474F', fs: 10.5, h: 24,
    })

    /* 底部提示 */
    const cText = chipShort(s)
    ctx.save(); ctx.font = `800 10.5px ${FONT}`
    const cw = Math.min(688, ctx.measureText(cText).width + 30)
    ctx.restore()
    chip(ctx, 0, 214, cw, 25, cText, {
      fill: 'rgba(255,255,255,0.95)',
      stroke: s.phase === 'done' ? 'rgba(46,125,50,0.6)' : 'rgba(120,144,156,0.45)',
      color: s.phase === 'done' ? '#1B5E20' : '#37474F',
      fs: 10.5,
    })

    ctx.restore()
  }

  function chipShort(s) {
    if (s.phase === 'build') return s.buildMsg
    if (s.phase === 'align') {
      const off = alignOff(s)
      return Math.abs(off) <= 2.6 ? '三心同高了——松开手进入下一步' : '按住蜡烛上下拖动，直到烛焰中心落在虚线（主光轴）上'
    }
    if (s.phase === 'done') return '凹透镜对任何物体都成正立、缩小的虚像（在焦距以内、物与透镜之间）；物近像近像变小；光屏承接不到'
    const im = imageOf(s.u)
    if (s.drag && s.drag.type === 'vS') return '左右拖动光屏：屏上始终没有像——虚像不能用光屏承接'
    if (s.drag && s.drag.type === 'u') return `左右拖动蜡烛改变物距 u（6~45 cm）：虚像始终正立、缩小（放大 ${im.m.toFixed(2)} 倍）`
    if (!s.screenTried) return '先把光屏放到凹透镜另一侧（右边）拖一拖，看看光屏上有没有像'
    if (canRecord(s.u, s.rows, s.screenTried)) {
      return `点「记录这一组数据」记下 u = ${s.u.toFixed(1)} cm、|v| = ${Math.abs(im.v).toFixed(1)} cm（${CONCAVE_IMAGE_LABEL}）`
    }
    if (s.rows.length >= 3) return '三组数据已记满'
    return '这个物距已经记过了——拖动蜡烛换一个不同的物距 u 再记录'
  }

  /* ================= 右侧器材台 ================= */
  const s = S_.current
  const inst = s.installed
  const nextPart = PART_ORDER.find(k => !inst[k])
  const im = imageOf(s.u)
  const recOk = s.phase === 'measure' && canRecord(s.u, s.rows, s.screenTried) && !s.drag
  const sameU = s.rows.some(r => Math.abs(r.u - s.u) < 0.5)

  const phaseColor = { build: AMBER, align: '#8A6D3B', measure: '#1565C0', done: GREEN }[s.phase]
  const statusHead = {
    build: `① 装配器材（${instCount(s)}/4）`,
    align: '② 调节三心同高',
    measure: `③ 试承接并记录（${s.rows.length}/3）`,
    done: '✓ 实验完成',
  }[s.phase]

  let recordLabel
  if (s.phase === 'measure') {
    if (!s.screenTried) recordLabel = compact ? '先把光屏放到另一侧拖一拖' : '先把光屏放到凹透镜另一侧拖一拖，看看有没有像'
    else if (sameU) recordLabel = compact ? '这个物距已记过，换个 u' : '这个物距已经记过了——换个不同的 u 再记录'
    else if (s.rows.length >= 3) recordLabel = '三组数据已记满'
    else recordLabel = compact
      ? `📌 记录这一组（u=${s.u.toFixed(1)}）`
      : `📌 记录这一组数据（u = ${s.u.toFixed(1)} cm）`
  }

  const explore = s.phase === 'measure' || s.phase === 'done'
  const readCards = [
    { label: '物距 u', value: `${s.u.toFixed(1)} cm`, color: AMBER },
    { label: '像距 |v|', value: `${Math.abs(im.v).toFixed(1)} cm`, color: GREEN },
    { label: compact ? '像' : '像的性质', value: '正立缩小虚像', color: PURPLE },
  ]

  return (
    <div className="cnl" style={{ ...BS.wrap, ...(compact && portrait ? BS.wrapStack : null) }}>
      <div className="cnl-canvas" style={{ ...BS.pane, ...(compact && portrait ? BS.paneStack : null) }}>
        <div style={BS.canvasWrap}>
          <canvas
            ref={canvasRef}
            style={BS.canvas}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            onPointerLeave={onLeave}
          />
        </div>
      </div>

      <aside
        className="cnl-bench"
        style={{ ...BS.bench, ...(compact ? (portrait ? BS.benchStack : BS.benchCompact) : null) }}
      >
        <div style={BS.benchHead}>
          <span style={{ ...BS.benchTitle, ...(compact ? { fontSize: 12 } : null) }}>🧰 器材台</span>
          <span style={{ ...BS.benchSub, ...(compact ? { fontSize: 9 } : null) }}>
            {compact ? '点卡片装到左边' : '点卡片，装到左边场景'}
          </span>
        </div>

        <div style={{ ...BS.palGrid, ...(compact ? { gap: 4 } : null) }}>
          {PARTS.map(p => {
            const on = !!inst[p.key]
            const isNext = !on && p.key === nextPart && s.phase === 'build'
            const base = compact
              ? (on ? BS.palCardOnSmall : BS.palCardSmall)
              : (on ? BS.palCardOn : BS.palCard)
            return (
              <button
                key={p.key}
                type="button"
                data-part={p.key}
                className={`cnl-part${on ? ' is-on' : ''}${isNext ? ' is-next' : ''}`}
                style={{ ...base, ...(isNext ? BS.palCardNext : null) }}
                onClick={() => install(p.key)}
                title={`${p.name}：${p.tip}`}
              >
                <PartThumb kind={p.key} small={compact && !portrait} draw={drawThumb} />
                <span style={BS.palName}>{p.name}{on ? ' ✓' : ''}</span>
              </button>
            )
          })}
        </div>

        <div
          style={{ ...BS.buildStatus, ...(compact ? { padding: '5px 7px', fontSize: 9.5, lineHeight: 1.5, gap: 1 } : null) }}
          data-role="status"
        >
          <b style={{ color: phaseColor, fontSize: compact ? 10.5 : 11 }}>{statusHead}</b>
          <span style={{ color: '#546E7A', lineHeight: 1.55 }}>{s.buildMsg}</span>
        </div>

        {s.phase === 'align' && (
          <div style={{ fontSize: compact ? 9.5 : 10.5, color: '#8A6D3B', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8, padding: '5px 8px', lineHeight: 1.5 }}>
            🎯 在左边场景按住<b>蜡烛</b>上下拖，让烛焰中心对齐主光轴虚线（与凹透镜光心、光屏中心同高）。
          </div>
        )}

        {s.phase === 'measure' && (
          <button
            type="button"
            className="cnl-record"
            style={{ ...BS.primary, ...(recOk ? null : BS.primaryBusy), ...(compact ? { fontSize: 10.5, padding: '6px 3px' } : null) }}
            disabled={!recOk}
            onClick={record}
          >
            {recordLabel}
          </button>
        )}

        {explore && (
          <div style={BS.readRow}>
            {readCards.map(c => (
              <div key={c.label} style={{ ...BS.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8.5 } : null) }}>
                <span>{c.label}</span>
                <b style={{ color: c.color, fontSize: compact ? 10 : (c.label === (compact ? '像' : '像的性质') ? 10 : 11.5), lineHeight: 1.3 }}>{c.value}</b>
              </div>
            ))}
          </div>
        )}

        {explore && (
          <div style={BS.tableBox}>
            <div style={BS.tableTitle}>📒 数据记录（三个不同的物距）</div>
            <table style={{ ...BS.table, ...(compact ? { fontSize: 9.2 } : null) }}>
              <colgroup>
                <col style={{ width: 18 }} />
                <col style={{ width: compact ? '40%' : '22%' }} />
                <col style={{ width: compact ? '40%' : '22%' }} />
                {!compact && <col />}
              </colgroup>
              <thead>
                <tr>
                  <th style={BS.th}>#</th>
                  <th style={BS.th}>物距 u</th>
                  <th style={BS.th}>|v|</th>
                  {!compact && <th style={BS.th}>像的性质</th>}
                </tr>
              </thead>
              <tbody>
                {s.rows.length === 0 && (
                  <tr>
                    <td colSpan={compact ? 3 : 4} style={BS.tdEmpty}>
                      还没有数据：先把光屏放到另一侧拖一拖（承接不到像）→ 拖蜡烛换物距 → 点「记录这一组数据」
                    </td>
                  </tr>
                )}
                {s.rows.map(r => (
                  <tr key={r.no}>
                    <td style={BS.td}>{r.no}</td>
                    <td style={{ ...BS.td, color: AMBER, fontWeight: 700 }}>{r.u.toFixed(1)}</td>
                    <td style={{ ...BS.td, color: GREEN, fontWeight: 700 }}>{r.v.toFixed(1)}</td>
                    {!compact && <td style={{ ...BS.td, color: PURPLE, fontWeight: 700, fontSize: 9.2, whiteSpace: 'normal', lineHeight: 1.25 }}>{r.label}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {s.phase === 'done' && (
          <div style={BS.conclusion} data-role="conclusion">
            <b style={{ color: GREEN }}>结论：</b>{CONCAVE_CONCLUSION}
          </div>
        )}

        <button type="button" className="cnl-reset" style={BS.resetBtn} onClick={reset}>↺ 重新开始</button>
      </aside>
    </div>
  )
}

/* ================= 器材台缩略图（96×44） ================= */
function drawThumb(ctx, kind) {
  ctx.save()
  if (kind === 'bench') {
    const g = ctx.createLinearGradient(0, 26, 0, 38)
    g.addColorStop(0, '#DDE4E9'); g.addColorStop(1, '#7E8B96')
    ctx.fillStyle = g
    ctx.beginPath(); ctx.roundRect(6, 26, 84, 12, 2.5); ctx.fill()
    ctx.strokeStyle = 'rgba(62,76,88,0.85)'; ctx.lineWidth = 1.1; ctx.stroke()
    ctx.strokeStyle = 'rgba(40,54,66,0.8)'; ctx.lineWidth = 1
    for (let i = 0; i <= 20; i++) {
      const x = 8 + i * 4
      ctx.beginPath(); ctx.moveTo(x, 37); ctx.lineTo(x, 37 - (i % 5 === 0 ? 5 : 2.5)); ctx.stroke()
    }
  } else if (kind === 'candle') {
    const g = ctx.createLinearGradient(43, 0, 53, 0)
    g.addColorStop(0, '#DCC79F'); g.addColorStop(0.35, '#FFF7E4'); g.addColorStop(1, '#C7AF84')
    ctx.fillStyle = g
    ctx.beginPath(); ctx.roundRect(43, 20, 10, 17, 2); ctx.fill()
    ctx.strokeStyle = 'rgba(146,122,84,0.7)'; ctx.lineWidth = 1; ctx.stroke()
    ctx.strokeStyle = '#3A2F26'; ctx.lineWidth = 1.4
    ctx.beginPath(); ctx.moveTo(48, 20); ctx.lineTo(48, 16); ctx.stroke()
    const fg = ctx.createRadialGradient(48, 10, 0.5, 48, 9, 9)
    fg.addColorStop(0, '#FFF9D6'); fg.addColorStop(0.45, '#FFD54F'); fg.addColorStop(1, '#FF7043')
    ctx.fillStyle = fg
    ctx.beginPath(); ctx.moveTo(48, 16); ctx.bezierCurveTo(54, 13, 52, 5, 48, 3); ctx.bezierCurveTo(44, 5, 42, 13, 48, 16); ctx.closePath(); ctx.fill()
    ctx.fillStyle = '#2D3339'
    ctx.beginPath(); ctx.roundRect(41, 36, 14, 5, 1.5); ctx.fill()
  } else if (kind === 'lens') {
    /* 凹透镜缩略图：中间薄、两边厚 */
    ctx.fillStyle = '#2D3339'
    ctx.beginPath(); ctx.roundRect(40, 36, 16, 5, 1.5); ctx.fill()
    ctx.fillRect(46.5, 32, 3, 4)
    ctx.beginPath()
    ctx.moveTo(40, 4); ctx.quadraticCurveTo(44.5, 20, 40, 34); ctx.lineTo(56, 34); ctx.quadraticCurveTo(51.5, 20, 56, 4); ctx.closePath()
    ctx.fillStyle = 'rgba(190,228,246,0.9)'; ctx.fill()
    ctx.strokeStyle = 'rgba(62,116,146,0.95)'; ctx.lineWidth = 1.6; ctx.stroke()
    ctx.strokeStyle = '#2E5F7A'; ctx.fillStyle = '#2E5F7A'; ctx.lineWidth = 1.2
    for (const s of [1, -1]) {
      const yy = 20 + s * 12
      ctx.beginPath(); ctx.moveTo(37, yy); ctx.lineTo(59, yy); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(48, yy + s * 2.4); ctx.lineTo(44, yy); ctx.lineTo(52, yy); ctx.closePath(); ctx.fill()
    }
  } else if (kind === 'screen') {
    ctx.fillStyle = '#2D3339'
    ctx.beginPath(); ctx.roundRect(42, 36, 12, 5, 1.5); ctx.fill()
    const g = ctx.createLinearGradient(0, 6, 0, 36)
    g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, '#DEE6EC')
    ctx.fillStyle = g
    ctx.beginPath(); ctx.roundRect(34, 5, 28, 32, 2.5); ctx.fill()
    ctx.strokeStyle = '#8E9DA9'; ctx.lineWidth = 1.3; ctx.stroke()
  }
  ctx.restore()
}