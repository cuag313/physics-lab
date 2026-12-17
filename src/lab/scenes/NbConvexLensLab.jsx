import { useRef } from 'react'
import { useCompactUI } from '../utils/compactUI'
import { chip } from './brownianRig'
import {
  FOCAL_CM, imageOf, zoneOf, isSharp, canRecord, snapU, snapVS,
  ZONE_LABEL, ZONE_SHORT, CONVEX_CONCLUSION, recordRow,
} from './convexLensModel'
import {
  FONT, BS, clamp, drawTag, drawOutlinedText, drawDeskBackdrop,
  useNbCanvas, usePortrait, PartThumb,
} from './nbOpticsKit'

/**
 * NbConvexLensLab — 凸透镜成像规律 · Tab2「自己动手」
 * 左边实验场景（720×480 设计坐标，1 cm = 6 px，光具座 0~100 cm）+ 右边器材台。
 *
 * 实物 1:1（1 cm = 6 px）：光具座 100 cm 带刻度；凸透镜 f = 10 cm、直径 5 cm（光心在 50 cm 刻度）；
 * 蜡烛高约 5.8 cm；光屏 12×20 cm。流程：
 *   build（装 4 件：光具座→蜡烛→凸透镜→光屏）
 *   → align（上下拖蜡烛，把烛焰中心调到透镜光心同一高度「三心同高」）
 *   → measure（左右拖蜡烛改变物距 u、左右拖光屏找清晰的像，记录 u > 2f、u = 2f、f < u < 2f 三组）
 *   → special（把蜡烛拖到 u = f 观察「不成像」，再拖到 u < f 观察正立放大虚像）
 *   → done（归纳凸透镜成像规律）。
 */

const CM = 6
const AMBER = '#EF6C00'
const GREEN = '#2E7D32'
const F = FOCAL_CM

const BENCH_Y = 92 /* 导轨上沿 */
/* 烛焰中心距烛台底：蜡身 + 烛芯 + 火焰一半。烛焰中心落在主光轴上时蜡烛底座应抬升 LIFT_TARGET（-8 px，约 1.3 cm） */
const CANDLE_W = 1.8 * CM /* 10.8 */
const CANDLE_H = 4.2 * CM /* 25.2：蜡身 */
const WICK = 1.8
const FLAME_H = 9.6 /* 1.6 cm */
const FLAME_HALF = 4.8
const FLAME_C_H = CANDLE_H + WICK + FLAME_HALF /* 烛焰中心距烛台底 31.8 */
const LIFT_TARGET = -8
const LENS_S = 50
const LENS_HALF = 2.5 * CM /* 15：透镜半高 */
const AXIS_Y = BENCH_Y + LIFT_TARGET - FLAME_C_H /* 52.2：主光轴（透镜光心 / 光屏中心） */
const H_TIP = AXIS_Y - (BENCH_Y + LIFT_TARGET - (CANDLE_H + WICK + FLAME_H)) /* 火焰尖端到光轴距离：4.8 px */
const LIFT_START = 0 /* 开始时蜡烛直接坐在光具座上（烛焰偏低 8 px） */
const SCREEN_W = 12 * CM /* 72 */
const SCREEN_HALF = 11 * CM /* 66：半高，屏高 22 cm */

const PART_ORDER = ['bench', 'candle', 'lens', 'screen']
const PARTS = [
  { key: 'bench', name: '光具座', tip: '长 100 cm，带 0~100 cm 刻度的导轨' },
  { key: 'candle', name: '蜡烛', tip: '点燃的蜡烛（约 5.8 cm），装在光具座的滑块上' },
  { key: 'lens', name: '凸透镜', tip: '焦距 f = 10 cm、直径 5 cm，固定在 50 cm 刻度处' },
  { key: 'screen', name: '光屏', tip: '12 cm × 20 cm 白色光屏，用来承接实像' },
]
const PART_NAME = Object.fromEntries(PARTS.map(p => [p.key, p.name]))
const INIT_MSG = '先把器材按顺序装到左边光具座上（光具座 → 蜡烛 → 凸透镜 → 光屏）。'

const PHASE_TITLE = {
  build: '① 按顺序装配器材',
  align: '② 调节烛焰、透镜光心、光屏同高',
  measure: '③ 改变物距 u，找清晰的像并记录',
  special: '④ 观察 u = f 与 u < f',
  done: '✓ 凸透镜成像规律',
}

const sToX = s => (s - LENS_S) * CM

function instCount(s) { return PART_ORDER.reduce((n, k) => n + (s.installed[k] ? 1 : 0), 0) }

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
  /* 刻度 0~100 cm */
  ctx.strokeStyle = 'rgba(40,54,66,0.82)'
  for (let cm = 0; cm <= 100; cm++) {
    const x = sToX(cm)
    const big = cm % 10 === 0
    const mid = cm % 5 === 0
    ctx.lineWidth = big ? 1.3 : 1
    ctx.beginPath(); ctx.moveTo(x, BENCH_Y + 17); ctx.lineTo(x, BENCH_Y + 17 - (big ? 8 : mid ? 5.5 : 3.2)); ctx.stroke()
    if (big && cm % 10 === 0) {
      ctx.fillStyle = 'rgba(34,46,58,0.88)'
      ctx.font = `700 7px ${FONT}`
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(String(cm), x, BENCH_Y + 4.6)
    }
  }
  /* 主光轴虚线 */
  ctx.strokeStyle = 'rgba(90,110,128,0.5)'; ctx.lineWidth = 1.1; ctx.setLineDash([7, 5])
  ctx.beginPath(); ctx.moveTo(-304, AXIS_Y); ctx.lineTo(304, AXIS_Y); ctx.stroke()
  ctx.setLineDash([])
  /* F 与 2F 标记 */
  const marks = [[LENS_S - 2 * F, '2F'], [LENS_S - F, 'F'], [LENS_S + F, 'F′'], [LENS_S + 2 * F, '2F′']]
  for (const [ms, label] of marks) {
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

/** 写实蜡烛：x 中心；restY 为烛台底面 y；
 * mode='obj' 实物；'real' 倒立实像（绕主光轴上下翻转并放大 m 倍）；'virtual' 正立虚像（放大 m 倍、同侧、虚线轮廓） */
function drawCandle(ctx, x, restY, { mode = 'obj', m = 1, alpha = 1, clock = 0 } = {}) {
  if (alpha <= 0.02) return
  const hw = CANDLE_W / 2
  const ghost = mode === 'virtual'
  ctx.save()
  ctx.globalAlpha *= alpha
  if (mode === 'real') {
    ctx.translate(x, AXIS_Y)
    ctx.scale(m, -m)
    ctx.translate(-x, -AXIS_Y)
  } else if (mode === 'virtual') {
    ctx.translate(x, AXIS_Y)
    ctx.scale(m, m)
    ctx.translate(-x, -AXIS_Y)
  }
  /* 滑块底座（夹在导轨上）——只有实物带底座 */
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
  /* 蜡身 */
  const g = ctx.createLinearGradient(x - hw, 0, x + hw, 0)
  g.addColorStop(0, '#DCC79F'); g.addColorStop(0.3, '#FFF7E4'); g.addColorStop(0.64, '#F5E7CA'); g.addColorStop(1, '#C7AF84')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.roundRect(x - hw, restY - CANDLE_H, hw * 2, CANDLE_H, 3); ctx.fill()
  ctx.strokeStyle = 'rgba(146,122,84,0.65)'; ctx.lineWidth = 1.1; ctx.stroke()
  ctx.fillStyle = 'rgba(255,255,255,0.5)'
  ctx.beginPath(); ctx.roundRect(x - hw + 3.6, restY - CANDLE_H + 5, 2.6, CANDLE_H - 12, 1.3); ctx.fill()
  /* 顶面 */
  ctx.fillStyle = '#FFFBF0'
  ctx.beginPath(); ctx.ellipse(x, restY - CANDLE_H + 1, hw, 2.6, 0, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = 'rgba(150,126,88,0.62)'; ctx.lineWidth = 1; ctx.stroke()
  /* 蜡泪 */
  ctx.strokeStyle = 'rgba(255,250,235,0.9)'; ctx.lineWidth = 2
  ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(x - 3.2, restY - CANDLE_H + 3); ctx.lineTo(x - 3.2, restY - CANDLE_H + 10); ctx.stroke()
  /* 烛芯 */
  const wickTop = restY - CANDLE_H - WICK
  ctx.strokeStyle = '#3A2F26'; ctx.lineWidth = 1.6
  ctx.beginPath(); ctx.moveTo(x, restY - CANDLE_H); ctx.lineTo(x, wickTop); ctx.stroke()
  /* 火焰（虚像也画火焰，只是整体半透明并带虚线轮廓） */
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
    ctx.strokeStyle = 'rgba(84,116,138,0.9)'; ctx.lineWidth = 1.3
    ctx.beginPath(); ctx.roundRect(x - hw - 3, wickTop - FLAME_H - 3, hw * 2 + 6, CANDLE_H + WICK + FLAME_H + 6, 5); ctx.stroke()
    ctx.setLineDash([])
  }
  ctx.restore()
}

function drawLens(ctx) {
  ctx.save()
  /* 支架与滑块 */
  const bg = ctx.createLinearGradient(0, BENCH_Y, 0, BENCH_Y + 14)
  bg.addColorStop(0, '#5A636C'); bg.addColorStop(0.5, '#2D3339'); bg.addColorStop(1, '#161A1E')
  ctx.fillStyle = bg
  ctx.beginPath(); ctx.roundRect(-14, BENCH_Y, 28, 13, 3); ctx.fill()
  ctx.strokeStyle = 'rgba(8,10,12,0.9)'; ctx.lineWidth = 1; ctx.stroke()
  ctx.fillStyle = '#48525B'
  ctx.fillRect(-2, AXIS_Y + LENS_HALF + 4, 4, BENCH_Y - (AXIS_Y + LENS_HALF + 4))
  /* 透镜框（黑色细环） */
  ctx.beginPath()
  ctx.moveTo(0, AXIS_Y - LENS_HALF - 1.5)
  ctx.quadraticCurveTo(LENS_HALF * 0.66 + 2.5, AXIS_Y, 0, AXIS_Y + LENS_HALF + 1.5)
  ctx.quadraticCurveTo(-LENS_HALF * 0.66 - 2.5, AXIS_Y, 0, AXIS_Y - LENS_HALF - 1.5)
  ctx.closePath()
  ctx.strokeStyle = '#2C353C'; ctx.lineWidth = 3; ctx.stroke()
  /* 镜片 */
  ctx.beginPath()
  ctx.moveTo(0, AXIS_Y - LENS_HALF + 1)
  ctx.quadraticCurveTo(LENS_HALF * 0.66 - 0.5, AXIS_Y, 0, AXIS_Y + LENS_HALF - 1)
  ctx.quadraticCurveTo(-LENS_HALF * 0.66 + 0.5, AXIS_Y, 0, AXIS_Y - LENS_HALF + 1)
  ctx.closePath()
  const g = ctx.createLinearGradient(-LENS_HALF * 0.4, 0, LENS_HALF * 0.4, 0)
  g.addColorStop(0, 'rgba(176,220,242,0.85)'); g.addColorStop(0.42, 'rgba(242,251,255,0.86)')
  g.addColorStop(0.7, 'rgba(198,230,246,0.80)'); g.addColorStop(1, 'rgba(142,198,226,0.86)')
  ctx.fillStyle = g; ctx.fill()
  ctx.strokeStyle = 'rgba(62,116,146,0.95)'; ctx.lineWidth = 1.4; ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.4
  ctx.beginPath(); ctx.moveTo(-3.2, AXIS_Y - 8); ctx.lineTo(-3.2, AXIS_Y - 1); ctx.stroke()
  ctx.restore()
}

/** 光屏：x 为屏中心，屏面 12×22 cm，中心在主光轴上；blur 时屏上只有一片没对准的模糊光斑 */
function drawScreen(ctx, x, { alpha = 1, sharp = false, blur = false } = {}) {
  if (alpha <= 0.02) return
  const hw = SCREEN_W / 2
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.fillStyle = '#48525B'
  ctx.fillRect(x - 2, AXIS_Y + SCREEN_HALF - 1, 4, Math.max(0, BENCH_Y - (AXIS_Y + SCREEN_HALF)))
  /* 屏面 */
  const g = ctx.createLinearGradient(0, AXIS_Y - SCREEN_HALF, 0, AXIS_Y + SCREEN_HALF)
  g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.55, '#F5F8FA'); g.addColorStop(1, '#DEE6EC')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.roundRect(x - hw, AXIS_Y - SCREEN_HALF, SCREEN_W, SCREEN_HALF * 2, 3.5); ctx.fill()
  ctx.strokeStyle = '#8E9DA9'; ctx.lineWidth = 1.7; ctx.stroke()
  ctx.strokeStyle = 'rgba(148,162,174,0.45)'; ctx.lineWidth = 1
  ctx.beginPath(); ctx.roundRect(x - hw + 4, AXIS_Y - SCREEN_HALF + 4, SCREEN_W - 8, SCREEN_HALF * 2 - 8, 2); ctx.stroke()
  /* 底脚（屏面下方可见的黑色夹座） */
  const by = Math.max(AXIS_Y + SCREEN_HALF, BENCH_Y) + 1
  if (by < BENCH_Y + 14) {
    const bg = ctx.createLinearGradient(0, by, 0, by + 12)
    bg.addColorStop(0, '#5A636C'); bg.addColorStop(0.5, '#2D3339'); bg.addColorStop(1, '#161A1E')
    ctx.fillStyle = bg
    ctx.beginPath(); ctx.roundRect(x - 14, by, 28, 12, 3); ctx.fill()
  }
  if (blur && !sharp) {
    /* 没有对准：屏上只有一片模糊光斑 */
    const gl = ctx.createRadialGradient(x, AXIS_Y, 0, x, AXIS_Y, 30)
    gl.addColorStop(0, 'rgba(255,176,96,0.30)'); gl.addColorStop(1, 'rgba(255,176,96,0)')
    ctx.fillStyle = gl
    ctx.beginPath(); ctx.arc(x, AXIS_Y, 30, 0, Math.PI * 2); ctx.fill()
  }
  ctx.restore()
}

function chipW(ctx, text, fs, minW) {
  ctx.save(); ctx.font = `700 ${fs}px ${FONT}`
  const w = ctx.measureText(text).width + 28
  ctx.restore()
  return Math.max(minW, w)
}

/** 光线：平行主光轴的光线（经焦點 F′）、过光心的光线（方向不变） */
function drawRays(ctx, s, u) {
  const tipY = AXIS_Y - H_TIP
  const xo = -u * CM
  const im = imageOf(u)
  if (im.kind === 'real') {
    const xi = im.v * CM
    const iy = AXIS_Y + im.m * H_TIP
    ctx.save()
    const seg = (pts, color, alpha = 1) => {
      ctx.save(); ctx.globalAlpha *= alpha
      ctx.strokeStyle = color; ctx.lineWidth = 1.7; ctx.lineCap = 'round'
      ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke()
      /* 外晕 */
      ctx.lineWidth = 5; ctx.globalAlpha *= 0.14
      ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke()
      ctx.restore()
    }
    seg([[xo, tipY], [0, tipY]], '#FF7A1A')
    seg([[0, tipY], [xi, iy]], '#FF7A1A')
    seg([[xo, tipY], [0, AXIS_Y]], '#1E88E5')
    seg([[0, AXIS_Y], [xi, iy]], '#1E88E5')
    ctx.restore()
    /* xi 与 vS 位置可能不同：光线仍汇聚到理论像点 xi（学生拖光屏对准它） */
    return { xi, iy }
  }
  if (im.kind === 'virtual') {
    const xi = im.v * CM /* 负：左侧 */
    const iy = AXIS_Y - im.m * H_TIP /* 正立虚像：像尖在光轴上方 */
    const xe = 320
    const k1 = (AXIS_Y - tipY) / (F * CM)
    const k2 = (tipY - AXIS_Y) / xo
    ctx.save()
    const seg = (pts, color, { alpha = 1, dash = null, w = 1.7 } = {}) => {
      ctx.save(); ctx.globalAlpha *= alpha
      ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'
      if (dash) ctx.setLineDash(dash)
      ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke()
      ctx.restore()
    }
    seg([[xo, tipY], [0, tipY]], '#FF7A1A')
    seg([[xo, tipY], [0, AXIS_Y]], '#1E88E5')
    seg([[0, tipY], [xe, tipY + k1 * xe]], '#FF7A1A')
    seg([[0, AXIS_Y], [xe, AXIS_Y + k2 * xe]], '#1E88E5')
    seg([[0, tipY], [xi, iy]], '#FF7A1A', { dash: [5, 4], w: 1.4, alpha: 0.85 })
    seg([[xo, tipY], [xi, iy]], '#1E88E5', { dash: [5, 4], w: 1.4, alpha: 0.85 })
    ctx.restore()
    return { xi, iy }
  }
  /* u = f：折射光平行射出 */
  const xe = 320
  const k1 = (AXIS_Y - tipY) / (F * CM)
  const k2 = (tipY - AXIS_Y) / xo
  ctx.save()
  ctx.strokeStyle = '#FF7A1A'; ctx.lineWidth = 1.7; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(xo, tipY); ctx.lineTo(0, tipY); ctx.lineTo(xe, tipY + k1 * xe); ctx.stroke()
  ctx.strokeStyle = '#1E88E5'
  ctx.beginPath(); ctx.moveTo(xo, tipY); ctx.lineTo(0, AXIS_Y); ctx.lineTo(xe, AXIS_Y + k2 * xe); ctx.stroke()
  ctx.restore()
  return null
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
    drawOutlinedText(ctx, '凸透镜装在 50 cm 刻度处', 0, AXIS_Y - LENS_HALF - 16, `rgba(180,96,10,${Math.min(1, a + 0.3)})`, { fs: 11 })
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

/* ================= 组件 ================= */

export default function NbConvexLensLab() {
  const compact = useCompactUI()
  const portrait = usePortrait()
  const S_ = useRef({
    phase: 'build',
    installed: { bench: false, candle: false, lens: false, screen: false },
    buildMsg: INIT_MSG,
    lift: LIFT_START, /* 蜡烛底座相对导轨的抬升量（px） */
    u: 30, /* 物距 cm */
    vS: 8, /* 光屏位置（透镜右侧 cm） */
    rows: [],
    atFSeen: false,
    insideSeen: false,
    drag: null,
    clock: 0,
  })

  const keyFn = s => `${s.phase}|${Math.round(s.u * 10)}|${Math.round(s.vS * 10)}|${Math.round(s.lift * 10)}|${s.rows.length}|${s.atFSeen ? 1 : 0}|${s.insideSeen ? 1 : 0}|${PART_ORDER.map(k => (s.installed[k] ? 1 : 0)).join('')}|${s.buildMsg}`
  const { canvasRef, bump, toDesign } = useNbCanvas(S_, draw, keyFn)

  const zoneOfU = s => zoneOf(s.u)
  const sharpOf = s => isSharp(s.u, s.vS)
  const alignOff = s => (BENCH_Y + s.lift - FLAME_C_H) - AXIS_Y /* 烛焰中心相对光轴：正=偏低（在光轴下方） */

  function install(key) {
    const s = S_.current
    if (s.phase !== 'build' || s.installed[key]) return
    const nextPart = PART_ORDER.find(k => !s.installed[k])
    if (key !== nextPart) {
      s.buildMsg = `先装「${PART_NAME[nextPart]}」：器材要按顺序一件一件装到左边光具座上。`
      bump(); return
    }
    s.installed[key] = true
    if (key === 'bench') s.buildMsg = '光具座放好了（0~100 cm 刻度）。接着把点燃的蜡烛装到 20 cm 刻度处（u = 30 cm）。'
    else if (key === 'candle') s.buildMsg = '蜡烛装好了。接着把凸透镜（f = 10 cm）固定在 50 cm 刻度处。'
    else if (key === 'lens') s.buildMsg = '凸透镜装好了。再把光屏装到导轨上。'
    else if (key === 'screen') s.buildMsg = '器材装齐了！现在烛焰偏低——按住蜡烛上下拖动，把烛焰中心调到与透镜光心同一高度（三心同高）。'
    if (PART_ORDER.every(k => s.installed[k])) {
      s.phase = 'align'
      s.lift = LIFT_START
      s.u = 30
      s.vS = 8
      s.buildMsg = '器材装齐了！现在烛焰偏低——按住蜡烛上下拖动，把烛焰中心调到与透镜光心同一高度（三心同高）。'
    }
    bump()
  }

  function observeUpdate(s) {
    const z = zoneOf(s.u)
    if (z === 'atF' && !s.atFSeen) {
      s.atFSeen = true
      if (s.phase === 'measure' || s.phase === 'special') {
        s.buildMsg = 'u = f = 10.0 cm：折射后的光平行射出，不能会聚成像——光屏上找不到像，不成像！'
      }
    }
    if (z === 'inside' && !s.insideSeen) {
      s.insideSeen = true
      if (s.phase === 'measure' || s.phase === 'special') {
        const im = imageOf(s.u)
        s.buildMsg = `u < f（u = ${s.u.toFixed(1)} cm）：透过透镜看到正立、放大的虚像（放大 ${im.m.toFixed(1)} 倍），像与物同侧，光屏上承接不到——放大镜。`
      }
    }
    if (s.phase === 'measure' && s.rows.length >= 3) {
      if (s.atFSeen && s.insideSeen) s.phase = 'done'
      else s.phase = 'special'
    }
    if (s.phase === 'special' && s.atFSeen && s.insideSeen) {
      s.phase = 'done'
      s.buildMsg = '✓ u = f 不成像；u < f 成正立、放大的虚像。凸透镜成像规律全部找到了！'
    }
  }

  function record() {
    const s = S_.current
    if (s.phase !== 'measure' || s.drag) return
    if (!canRecord(s.u, s.vS, s.rows)) return
    const row = recordRow(s.rows.length + 1, s.u)
    s.rows.push(row)
    if (s.rows.length >= 3) {
      if (s.atFSeen && s.insideSeen) {
        s.phase = 'done'
        s.buildMsg = '✓ 三种实像都记录完了，u = f 与 u < f 也观察过了——凸透镜成像规律全部找到了！'
      } else {
        s.phase = 'special'
        const left = []
        if (!s.atFSeen) left.push('u = f（10.0 cm）')
        if (!s.insideSeen) left.push('u < f（如 6.0 cm）')
        s.buildMsg = `✓ 三组实像数据记满了！最后把蜡烛拖到 ${left.join(' 和 ')} 处观察，看看还成不成像。`
      }
    } else {
      const doneZones = s.rows.map(r => ZONE_SHORT[r.zone]).join('、')
      const left = ['far', 'twoF', 'near'].filter(z => !s.rows.some(r => r.zone === z)).map(z => ZONE_SHORT[z]).join('、')
      s.buildMsg = `✓ 已记录第 ${row.no} 组（${ZONE_SHORT[row.zone]}）：u = ${row.u.toFixed(1)} cm，v = ${row.v.toFixed(1)} cm。已测：${doneZones}；还要测：${left}。`
    }
    observeUpdate(s)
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
    s.atFSeen = false
    s.insideSeen = false
    s.drag = null
    bump()
  }

  /* ---------- 交互 ---------- */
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
    } else if (s.phase === 'measure' || s.phase === 'special') {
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
        if ((s.phase === 'measure' || s.phase === 'special') && (hitCandle(p, s) || hitScreen(p, s))) cur = 'grab'
        c.style.cursor = cur
      }
      return
    }
    if (s.drag.type === 'lift') {
      s.lift = clamp(p.y - s.drag.gy, LIFT_TARGET - 14, LIFT_TARGET + 30)
      ev.preventDefault()
    } else if (s.drag.type === 'u') {
      s.u = snapU(Math.abs(p.x) / CM)
      observeUpdate(s)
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
        s.buildMsg = '三心同高 ✓ 烛焰中心、透镜光心、光屏中心在同一高度。拖动蜡烛改变物距 u，再拖动光屏找到最清晰的像。'
      } else {
        const off = alignOff(s)
        s.buildMsg = `还没同高：烛焰中心比透镜光心${off > 0 ? '低' : '高'} ${(Math.abs(off) / CM).toFixed(1)} cm。继续上下拖动蜡烛，让烛焰中心落在虚线（主光轴）上。`
      }
    } else if (type === 'u' || type === 'vS') {
      observeUpdate(s)
      if (s.phase !== 'done') {
        const z = zoneOf(s.u)
        if (z === 'atF') {
          s.buildMsg = 'u = f = 10.0 cm：折射后的光平行射出，不能会聚成像——光屏上找不到像（不成像）。再把蜡烛移到 u < f 处看看。'
        } else if (z === 'inside') {
          const im = imageOf(s.u)
          s.buildMsg = `u = ${s.u.toFixed(1)} cm < f：透过透镜看到正立、放大的虚像（放大 ${im.m.toFixed(1)} 倍，像与物同侧），光屏上承接不到——放大镜。`
        } else if (type === 'vS' && sharpOf(s)) {
          s.buildMsg = `光屏上的像最清晰了！倒立、${ZONE_LABEL[z].replace('倒立、', '')}，v = ${s.vS.toFixed(1)} cm。${s.rows.some(r => r.zone === z) ? `这一区域（${ZONE_SHORT[z]}）已经记过了——换个物距范围再找。` : '点「记录这一组数据」把它记下来。'}`
        } else if (type === 'vS' && !sharpOf(s)) {
          s.buildMsg = '光屏上还是模糊的光斑——继续左右拖动光屏，直到屏上的像最清晰。'
        } else if (type === 'u' && sharpOf(s)) {
          s.buildMsg = '像还是清晰的——点「记录这一组数据」，或者换个物距范围再找像。'
        } else {
          s.buildMsg = `蜡烛移到了 u = ${s.u.toFixed(1)} cm。左右拖动光屏，直到光屏上出现最清晰的像。`
        }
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
    const z = zoneOf(s.u)
    const sharp = isSharp(s.u, s.vS)
    const explore = s.phase === 'measure' || s.phase === 'special' || s.phase === 'done'
    const restY = BENCH_Y + s.lift

    /* 光屏：只有 u > f 的实像、且还没对准时，屏上才是一片模糊光斑；u = f / u < f 屏上没有像 */
    if (inst.screen) drawScreen(ctx, xs, { sharp: explore && sharp, blur: explore && im.kind === 'real' && !sharp })

    /* 蜡烛（align 阶段用 lift，其它阶段固定在 LIFT_TARGET） */
    const candleRest = s.phase === 'build' || s.phase === 'align' ? restY : BENCH_Y + LIFT_TARGET
    if (inst.candle) drawCandle(ctx, xo, candleRest, { clock: s.clock })
    /* 透镜 */
    if (inst.lens) drawLens(ctx)

    /* 光路与像（三心同高以后） */
    if (explore && inst.candle && inst.lens) {
      /* 先画光屏上的清晰像（若有） */
      if (sharp && im.kind === 'real') {
        drawCandle(ctx, xs, BENCH_Y + LIFT_TARGET, { mode: 'real', m: im.m, alpha: 0.96, clock: s.clock })
      }
      if (im.kind === 'virtual') {
        drawCandle(ctx, im.v * CM, BENCH_Y + LIFT_TARGET, { mode: 'virtual', m: im.m, alpha: 0.6, clock: s.clock })
      }
      drawRays(ctx, s, s.u)
      if (im.kind === 'real' && !sharp) {
        /* 光线汇聚点（还没有屏对准时的亮点） */
        drawOutlinedText(ctx, '光线会聚在这里', im.v * CM, AXIS_Y + im.m * H_TIP + 16, '#1E88E5', { fs: 9.5 })
      }
    }

    /* 物距/像距标注 */
    if (explore && inst.candle && inst.lens) {
      const y = BENCH_Y + 42
      drawVarDim(ctx, xo, 0, y, AMBER, `u = ${s.u.toFixed(1)} cm`)
      if (sharp && im.kind === 'real') drawVarDim(ctx, 0, xs, y, GREEN, `v = ${s.vS.toFixed(1)} cm`)
    }

    /* 标注文字 */
    if (inst.candle) drawOutlinedText(ctx, 'A', xo - 15, (s.phase === 'build' || s.phase === 'align' ? restY : BENCH_Y + LIFT_TARGET) - 14, '#37474F', { fs: 11 })
    if (inst.lens) drawOutlinedText(ctx, '凸透镜 f = 10 cm', -12, AXIS_Y - LENS_HALF - 12, '#3B5468', { fs: 10, align: 'right' })
    if (inst.screen) drawOutlinedText(ctx, '光屏', xs, AXIS_Y - SCREEN_HALF - 12, '#3B5468', { fs: 10 })

    /* align 阶段：主光轴对齐提示（烛焰中心与屏中心） */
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
        const offTip = alignOff(s)
        const tipTxt = `烛焰${offTip > 0 ? '偏低' : '偏高'} ${(Math.abs(offTip) / CM).toFixed(1)} cm`
        chip(ctx, xo, fcY - 28, chipW(ctx, tipTxt, 9.4, 80), 20, tipTxt, {
          fill: '#FFF3E0', stroke: '#F0A75A', color: '#AD4E00', fs: 9.4,
        })
        /* 向上拖动箭头 */
        const a = 0.5 + 0.4 * Math.abs(Math.sin(s.clock * 3.4))
        ctx.save()
        ctx.strokeStyle = `rgba(230,126,20,${a})`; ctx.fillStyle = `rgba(230,126,20,${a})`
        ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
        for (let i = 0; i < 2; i++) {
          const yy = fcY + 18 + i * 9 - (Math.sin(s.clock * 3.4) + 1) * 2
          ctx.beginPath(); ctx.moveTo(xo - 7, yy + 5); ctx.lineTo(xo, yy - 2); ctx.lineTo(xo + 7, yy + 5); ctx.stroke()
        }
        ctx.restore()
      } else {
        chip(ctx, xo, fcY - 28, 82, 20, '三心同高 ✓', {
          fill: '#E8F5E9', stroke: '#81C784', color: '#1B5E20', fs: 9.4,
        })
      }
      /* 光屏中心标记 */
      ctx.save()
      ctx.strokeStyle = '#2E7D32'; ctx.lineWidth = 1.6
      ctx.beginPath(); ctx.moveTo(xs - 9, AXIS_Y); ctx.lineTo(xs + 9, AXIS_Y); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(xs, AXIS_Y - 9); ctx.lineTo(xs, AXIS_Y + 9); ctx.stroke()
      ctx.fillStyle = '#2E7D32'
      ctx.beginPath(); ctx.arc(xs, AXIS_Y, 3, 0, Math.PI * 2); ctx.fill()
      ctx.restore()
    }

    /* build 阶段虚位 */
    if (s.phase === 'build') {
      const nextPart = PART_ORDER.find(k => !inst[k])
      drawGhost(ctx, nextPart, s.clock)
    }

    /* explore 阶段画布提示 */
    if (explore) {
      if (z === 'atF') {
        const t1 = 'u = f：折射光平行射出，不成像'
        chip(ctx, 0, AXIS_Y - 78, chipW(ctx, t1, 9.8, 190), 24, t1, {
          fill: '#FFEBEE', stroke: '#EF9A9A', color: '#B71C1C', fs: 9.8,
        })
      } else if (z === 'inside' && im.kind === 'virtual') {
        const label = `u < f：正立、放大的虚像（放大 ${im.m.toFixed(1)} 倍）`
        chip(ctx, 0, AXIS_Y - 78, chipW(ctx, label, 9.8, 190), 24, label, {
          fill: '#EDE7F6', stroke: '#B39DDB', color: '#4527A0', fs: 9.8,
        })
        if (s.vS > 25) {
          chip(ctx, xs, AXIS_Y - SCREEN_HALF - 30, 150, 22, '光屏上承接不到像', {
            fill: '#FFF3E0', stroke: '#F0A75A', color: '#AD4E00', fs: 9.6,
          })
        }
      } else if (sharp && (s.phase === 'measure' || s.phase === 'special')) {
        const t2 = `像清晰 ✓ ${ZONE_LABEL[z]}`
        chip(ctx, 0, AXIS_Y - 78, chipW(ctx, t2, 9.8, 154), 24, t2, {
          fill: '#E8F5E9', stroke: '#81C784', color: '#1B5E20', fs: 9.8,
        })
      } else if (im.kind === 'real' && (s.phase === 'measure' || s.phase === 'special')) {
        const t3 = '左右拖动光屏，直到屏上的像最清晰'
        chip(ctx, 0, AXIS_Y - 78, chipW(ctx, t3, 9.8, 186), 24, t3, {
          fill: '#FFF3E0', stroke: '#F0A75A', color: '#AD4E00', fs: 9.8,
        })
      }
      /* special 阶段检查清单 */
      if (s.phase === 'special') {
        const t4 = `${s.atFSeen ? '✓' : '○'} u = f 不成像    ${s.insideSeen ? '✓' : '○'} u < f 正立放大虚像`
        chip(ctx, 0, AXIS_Y - 104, chipW(ctx, t4, 9.6, 240), 22, t4, {
          fill: 'rgba(255,255,255,0.94)', stroke: 'rgba(120,144,156,0.5)', color: '#37474F', fs: 9.6,
        })
      }
    }

    /* 顶部标签 */
    drawTag(ctx, -282, -226, PHASE_TITLE[s.phase], {
      bg: 'rgba(255,255,255,0.95)', stroke: 'rgba(120,144,156,0.5)', color: '#37474F', fs: 10.5, h: 24,
    })
    let readText
    if (s.phase === 'build') readText = `器材 ${cnt}/4`
    else if (s.phase === 'align') {
      const off = alignOff(s)
      readText = Math.abs(off) <= 2.6 ? '三心同高 ✓' : `烛焰中心${off > 0 ? '偏低' : '偏高'} ${(Math.abs(off) / CM).toFixed(1)} cm`
    } else if (z === 'atF') readText = `u = ${s.u.toFixed(1)} cm = f   不成像`
    else if (z === 'inside') readText = `u = ${s.u.toFixed(1)} cm < f   正立放大虚像`
    else readText = `u = ${s.u.toFixed(1)} cm   v = ${sharp ? `${s.vS.toFixed(1)} cm ✓` : '—'}   f = 10 cm`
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
    const z = zoneOf(s.u)
    if (s.phase === 'done') return 'u > 2f 倒立缩小实像 · u = 2f 倒立等大实像 · f < u < 2f 倒立放大实像 · u = f 不成像 · u < f 正立放大虚像'
    if (z === 'atF') return 'u = f = 10.0 cm：折射光平行射出，不成像——再把蜡烛拖到 u < f 处看看'
    if (z === 'inside') return 'u < f：正立、放大的虚像（像与物同侧），光屏承接不到——放大镜'
    if (s.drag && s.drag.type === 'vS') return '左右拖动光屏，直到屏上的像最清晰（倒立的像）'
    if (s.drag && s.drag.type === 'u') return '左右拖动蜡烛改变物距 u（6~45 cm），再拖光屏找清晰的像'
    if (isSharp(s.u, s.vS)) {
      return s.rows.some(r => r.zone === z)
        ? `这一区域（${ZONE_SHORT[z]}）已记录——把蜡烛拖到别的物距范围再找清晰的像`
        : `像清晰了 ✓ 点右侧「记录这一组数据」记下 u = ${s.u.toFixed(1)} cm、v = ${s.vS.toFixed(1)} cm`
    }
    if (s.phase === 'special') {
      const left = []
      if (!s.atFSeen) left.push('u = f（10.0 cm）')
      if (!s.insideSeen) left.push('u < f（如 6.0 cm）')
      return `把蜡烛拖到 ${left.join(' 和 ')} 处，观察像的变化`
    }
    return '拖动蜡烛改变物距 → 拖动光屏找最清晰的像 → 记录数据'
  }

  /* ================= 右侧器材台 ================= */
  const s = S_.current
  const inst = s.installed
  const nextPart = PART_ORDER.find(k => !inst[k])
  const z = zoneOfU(s)
  const sharp = sharpOf(s)
  const recOk = s.phase === 'measure' && canRecord(s.u, s.vS, s.rows) && !s.drag
  const recordedZone = s.rows.some(r => r.zone === z)

  const phaseColor = { build: AMBER, align: '#8A6D3B', measure: '#1565C0', special: '#6A1B9A', done: GREEN }[s.phase]
  const statusHead = {
    build: `① 装配器材（${instCount(s)}/4）`,
    align: '② 调节三心同高',
    measure: `③ 找像并记录（${s.rows.length}/3）`,
    special: '④ 观察 u = f 与 u < f',
    done: '✓ 实验完成',
  }[s.phase]

  let recordLabel
  if (s.phase === 'measure') {
    if (z === 'atF' || z === 'inside') recordLabel = '这一区域不成实像，不能记录'
    else if (!sharp) recordLabel = compact ? '先拖光屏找到清晰的像' : '先左右拖光屏，找到最清晰的像'
    else if (recordedZone) recordLabel = compact ? `✓ ${ZONE_SHORT[z]} 已记录` : `✓ ${ZONE_SHORT[z]} 这一区域已记录`
    else recordLabel = compact
      ? `📌 记录这一组（${s.u.toFixed(1)} / ${s.vS.toFixed(1)}）`
      : `📌 记录这一组数据（u = ${s.u.toFixed(1)}，v = ${s.vS.toFixed(1)}）`
  }

  const explore = s.phase === 'measure' || s.phase === 'special' || s.phase === 'done'
  let propText = '—'
  let propColor = '#78909C'
  if (z === 'atF') { propText = '不成像'; propColor = '#C62828' }
  else if (z === 'inside') { propText = '正立放大虚像'; propColor = '#6A1B9A' }
  else if (sharp) { propText = SHORT_PROP[z]; propColor = GREEN }

  const readCards = [
    { label: '物距 u', value: `${s.u.toFixed(1)} cm`, color: AMBER },
    { label: '像距 v', value: sharp ? `${s.vS.toFixed(1)} cm` : imLabel(s), color: GREEN },
    { label: compact ? '像' : '像的性质', value: propText, color: propColor },
  ]

  const zonesCheck = [
    ['far', s.rows.some(r => r.zone === 'far')],
    ['twoF', s.rows.some(r => r.zone === 'twoF')],
    ['near', s.rows.some(r => r.zone === 'near')],
    ['atF', s.atFSeen],
    ['inside', s.insideSeen],
  ]

  return (
    <div className="clr" style={{ ...BS.wrap, ...(compact && portrait ? BS.wrapStack : null) }}>
      <div className="clr-canvas" style={{ ...BS.pane, ...(compact && portrait ? BS.paneStack : null) }}>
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
        className="clr-bench"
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
                className={`clr-part${on ? ' is-on' : ''}${isNext ? ' is-next' : ''}`}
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
          style={{
            ...BS.buildStatus,
            ...(compact ? { padding: '5px 7px', fontSize: 9.5, lineHeight: 1.5, gap: 1 } : null),
          }}
          data-role="status"
        >
          <b style={{ color: phaseColor, fontSize: compact ? 10.5 : 11 }}>{statusHead}</b>
          <span style={{ color: '#546E7A', lineHeight: 1.55 }}>{s.buildMsg}</span>
        </div>

        {s.phase === 'align' && (
          <div style={{ fontSize: compact ? 9.5 : 10.5, color: '#8A6D3B', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8, padding: '5px 8px', lineHeight: 1.5 }}>
            🎯 在左边场景按住<b>蜡烛</b>上下拖，让烛焰中心对齐主光轴虚线（与透镜光心、光屏中心同高）。
          </div>
        )}

        {s.phase === 'measure' && (
          <button
            type="button"
            className="clr-record"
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
                <b style={{ color: c.color, fontSize: compact ? 10 : (c.label === (compact ? '像' : '像的性质') ? 10.5 : 11.5), lineHeight: 1.3 }}>{c.value}</b>
              </div>
            ))}
          </div>
        )}

        {explore && (
          <div style={BS.tableBox}>
            <div style={BS.tableTitle}>📒 数据记录（三种实像各一组）</div>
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
                  <th style={BS.th}>像距 v</th>
                  {!compact && <th style={BS.th}>像的性质</th>}
                </tr>
              </thead>
              <tbody>
                {s.rows.length === 0 && (
                  <tr>
                    <td colSpan={compact ? 3 : 4} style={BS.tdEmpty}>
                      还没有数据：拖蜡烛选物距 → 拖光屏找清晰的像 → 点「记录这一组数据」
                    </td>
                  </tr>
                )}
                {s.rows.map(r => (
                  <tr key={r.no}>
                    <td style={BS.td}>{r.no}</td>
                    <td style={{ ...BS.td, color: AMBER, fontWeight: 700 }}>{r.u.toFixed(1)}</td>
                    <td style={{ ...BS.td, color: GREEN, fontWeight: 700 }}>{r.v.toFixed(1)}</td>
                    {!compact && <td style={{ ...BS.td, color: '#6A1B9A', fontWeight: 700, fontSize: 9.2, whiteSpace: 'normal', lineHeight: 1.25 }}>{r.label}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
            {/* 五个区域的观察清单 */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
              {zonesCheck.map(([zz, ok]) => (
                <span
                  key={zz}
                  data-zone={zz}
                  style={{
                    fontSize: compact ? 8.5 : 9.5, fontWeight: 700, borderRadius: 999, padding: '2px 7px',
                    border: `1px solid ${ok ? '#81C784' : '#CFD8DC'}`,
                    background: ok ? '#E8F5E9' : '#FAFCFE',
                    color: ok ? '#1B5E20' : '#78909C',
                  }}
                >
                  {ok ? '✓' : '○'} {ZONE_SHORT[zz]}
                </span>
              ))}
            </div>
          </div>
        )}

        {s.phase === 'done' && (
          <div style={BS.conclusion} data-role="conclusion">
            <b style={{ color: GREEN }}>结论：</b>{CONVEX_CONCLUSION}
          </div>
        )}

        <button type="button" className="clr-reset" style={BS.resetBtn} onClick={reset}>↺ 重新开始</button>
      </aside>
    </div>
  )
}

const SHORT_PROP = { far: '倒立缩小实像', twoF: '倒立等大实像', near: '倒立放大实像', atF: '不成像', inside: '正立放大虚像' }

function imLabel(s) {
  if (zoneOf(s.u) === 'atF') return '—'
  if (zoneOf(s.u) === 'inside') {
    const im = imageOf(s.u)
    return `虚像 ${Math.abs(im.v).toFixed(1)}`
  }
  return '—'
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
    ctx.fillStyle = '#2D3339'
    ctx.beginPath(); ctx.roundRect(40, 36, 16, 5, 1.5); ctx.fill()
    ctx.fillRect(46.5, 32, 3, 4)
    ctx.beginPath()
    ctx.moveTo(48, 4); ctx.quadraticCurveTo(58, 20, 48, 34); ctx.quadraticCurveTo(38, 20, 48, 4); ctx.closePath()
    ctx.fillStyle = 'rgba(190,228,246,0.9)'; ctx.fill()
    ctx.strokeStyle = 'rgba(62,116,146,0.95)'; ctx.lineWidth = 1.6; ctx.stroke()
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.4
    ctx.beginPath(); ctx.moveTo(45, 12); ctx.lineTo(45, 18); ctx.stroke()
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