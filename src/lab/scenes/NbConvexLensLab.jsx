import { useRef } from 'react'
import { useCompactUI } from '../utils/compactUI'
import { chip } from './brownianRig'
import {
  FOCAL_CM, imageOf, zoneOf, isSharp, canRecord,
  ZONE_LABEL, ZONE_SHORT, CONVEX_CONCLUSION, recordRow,
} from './convexLensModel'
import {
  FONT, BS, clamp, drawTag, drawOutlinedText,
  useNbCanvas, usePortrait, PartThumb,
} from './nbOpticsKit'
import {
  NB, drawNbBackdrop, drawBenchReal, drawRiderReal, drawCandleReal,
  drawLensReal, drawScreenReal,
} from './nbOpticsRealKit'

/**
 * NbConvexLensLab — 凸透镜成像规律 · Tab2「自己动手」（NB 模式：深色实验台 + 1:1 写实光具座）
 * 左边实验场景（720×480 设计坐标，1 cm = 6 px，光具座 0~100 cm）+ 右边器材台。
 *
 * 实物 1:1（1 cm = 6 px）：光具座 100 cm（黑色导轨 + 银刻度尺 + 滑块立柱）；
 * 红色蜡烛高约 5.8 cm、凸透镜 f = 10 cm、Ø5 cm；光屏 12×22 cm。
 * NB 物理逻辑：器材装好后（align / measure / special / done 任意阶段）都可以直接拖：
 *   拖蜡烛左右改物距、上下调三心同高；拖凸透镜沿光具座滑动（物距 u、像距 v 同时按透镜位置重算）；
 *   拖光屏左右找清晰的像。所有位置与光线/像实时联动。
 * 流程：build → align → measure → special → done。
 */

const CM = 6
const AMBER = '#FFC857'
const GREEN = '#7BE495'
const F = FOCAL_CM

const BENCH_Y = 92 /* 导轨上沿 */
const BENCH_H = 28
const CANDLE_W = 1.8 * CM /* 10.8 */
const CANDLE_H = 4.2 * CM /* 25.2：蜡身 */
const WICK = 1.8
const FLAME_H = 9.6 /* 1.6 cm */
const FLAME_HALF = 4.8
const FLAME_C_H = CANDLE_H + WICK + FLAME_HALF /* 烛焰中心距烛台底 31.8 */
const LIFT_TARGET = -8
const LENS_S = 50 /* 默认 50 cm 刻度（设计坐标 x=0） */
const LENS_HALF = 2.5 * CM /* 15：透镜半高 */
const AXIS_Y = BENCH_Y + LIFT_TARGET - FLAME_C_H /* 52.2 */
const H_TIP = AXIS_Y - (BENCH_Y + LIFT_TARGET - (CANDLE_H + WICK + FLAME_H)) /* 4.8 */
const LIFT_START = 0
const SCREEN_W = 12 * CM /* 72 */
const SCREEN_HALF = 11 * CM /* 66：半高，屏高 22 cm */

/* 位置范围（cm 刻度） */
const CANDLE_MIN_S = 0
const CANDLE_MAX_GAP = 45 /* u ≤ 45 */
const CANDLE_MIN_GAP = 6 /* u ≥ 6 */
const SCREEN_MIN_GAP = 2 /* v ≥ 2 */
const SCREEN_MAX_GAP = 47 /* v ≤ 47 */

const PART_ORDER = ['bench', 'candle', 'lens', 'screen']
const PARTS = [
  { key: 'bench', name: '光具座', tip: '长 100 cm，带 0~100 cm 刻度的导轨' },
  { key: 'candle', name: '蜡烛', tip: '点燃的红色蜡烛（约 5.8 cm），装在光具座的滑块上' },
  { key: 'lens', name: '凸透镜', tip: '焦距 f = 10 cm、直径 5 cm，可在光具座上左右滑动' },
  { key: 'screen', name: '光屏', tip: '12 cm × 22 cm 白色光屏，可在光具座上左右滑动承接实像' },
]
const PART_NAME = Object.fromEntries(PARTS.map(p => [p.key, p.name]))
const INIT_MSG = '先把器材按顺序装到左边光具座上（光具座 → 蜡烛 → 凸透镜 → 光屏）。'

const PHASE_TITLE = {
  build: '① 按顺序装配器材',
  align: '② 调节烛焰、透镜光心、光屏同高',
  measure: '③ 改变物距 u，找清晰的像并记录',
  special: '④ 观察 u = f 与 u < f',
  done: '✓ 凸透镜成像规律（仍可拖动器材继续探究）',
}

const sToX = cm => (cm - LENS_S) * CM
const snapHalf = v => Math.round(v * 2) / 2

const uOf = s => Math.round((s.lensS - s.candleS) * 10) / 10
const vOf = s => Math.round((s.screenS - s.lensS) * 10) / 10

function instCount(s) { return PART_ORDER.reduce((n, k) => n + (s.installed[k] ? 1 : 0), 0) }

/* ================= 场景绘制 ================= */

function lbl(ctx, text, x, y, color, fs = 10, extra = {}) {
  drawOutlinedText(ctx, text, x, y, color, { fs, stroke: 'rgba(6,10,14,0.88)', lw: 3, ...extra })
}

function drawAxis(ctx, lensX) {
  ctx.save()
  ctx.strokeStyle = 'rgba(150,192,218,0.52)'; ctx.lineWidth = 1.1; ctx.setLineDash([7, 5])
  ctx.beginPath(); ctx.moveTo(-324, AXIS_Y); ctx.lineTo(324, AXIS_Y); ctx.stroke()
  ctx.setLineDash([])
  const marks = [[-2 * F, '2F'], [-F, 'F'], [F, 'F′'], [2 * F, '2F′']]
  for (const [dm, label] of marks) {
    const x = lensX + dm * CM
    ctx.fillStyle = NB.cyan
    ctx.beginPath(); ctx.arc(x, AXIS_Y, 2.4, 0, Math.PI * 2); ctx.fill()
    lbl(ctx, label, x, AXIS_Y + 12, '#BFE0F2', 8.4)
  }
  ctx.restore()
}

function chipW(ctx, text, fs, minW) {
  ctx.save(); ctx.font = `700 ${fs}px ${FONT}`
  const w = ctx.measureText(text).width + 28
  ctx.restore()
  return Math.max(minW, w)
}

/** 写实蜡烛（红蜡）：x 中心；restY 为烛台底面 y；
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
  drawCandleReal(ctx, x, restY, {
    w: CANDLE_W, h: CANDLE_H, lit: true, clock, wax: 'red', flameH: FLAME_H, wick: WICK,
    holder: mode === 'obj', shadow: mode === 'obj',
  })
  if (ghost) {
    const wickTop = restY - CANDLE_H - WICK
    ctx.setLineDash([4.5, 3.2])
    ctx.strokeStyle = 'rgba(220,190,255,0.95)'; ctx.lineWidth = 1.4
    ctx.beginPath(); ctx.roundRect(x - hw - 3, wickTop - FLAME_H - 3, hw * 2 + 6, CANDLE_H + WICK + FLAME_H + 6, 5); ctx.stroke()
    ctx.setLineDash([])
  }
  ctx.restore()
}

/** 光线：平行主光轴的光线（经焦点 F′）、过光心的光线（方向不变）；透镜中心在 lx（px） */
function drawRays(ctx, s, u, lx) {
  const tipY = AXIS_Y - H_TIP
  const xo = lx - u * CM
  const im = imageOf(u)
  if (im.kind === 'real') {
    const xi = lx + im.v * CM
    const iy = AXIS_Y + im.m * H_TIP
    ctx.save()
    const seg = (pts, color, alpha = 1, width = 1.8) => {
      ctx.save(); ctx.globalAlpha *= alpha; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
      const path = () => { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke() }
      ctx.strokeStyle = color; ctx.lineWidth = width + 5; ctx.globalAlpha *= 0.16; path()
      ctx.globalAlpha /= 0.16
      ctx.lineWidth = width; path()
      ctx.strokeStyle = 'rgba(255,248,240,0.55)'; ctx.lineWidth = width * 0.4; path()
      ctx.restore()
    }
    seg([[xo, tipY], [lx, tipY]], '#FF9A4D')
    seg([[lx, tipY], [xi, iy]], '#FF9A4D')
    seg([[xo, tipY], [lx, AXIS_Y]], '#4FB3FF')
    seg([[lx, AXIS_Y], [xi, iy]], '#4FB3FF')
    ctx.restore()
    return { xi, iy }
  }
  if (im.kind === 'virtual') {
    const xi = lx + im.v * CM
    const iy = AXIS_Y - im.m * H_TIP
    const xe = lx + 320
    const k1 = (AXIS_Y - tipY) / (F * CM)
    const k2 = (tipY - AXIS_Y) / (lx - xo)
    ctx.save()
    const seg = (pts, color, { alpha = 1, dash = null, w = 1.8 } = {}) => {
      ctx.save(); ctx.globalAlpha *= alpha
      ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
      if (dash) ctx.setLineDash(dash)
      ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke()
      ctx.restore()
    }
    seg([[xo, tipY], [lx, tipY]], '#FF9A4D')
    seg([[xo, tipY], [lx, AXIS_Y]], '#4FB3FF')
    seg([[lx, tipY], [xe, tipY + k1 * (xe - lx)]], '#FF9A4D')
    seg([[lx, AXIS_Y], [xe, AXIS_Y + k2 * (xe - lx)]], '#4FB3FF')
    seg([[lx, tipY], [xi, iy]], '#FFB27A', { dash: [5, 4], w: 1.5, alpha: 0.9 })
    seg([[xo, tipY], [xi, iy]], '#7FC8FF', { dash: [5, 4], w: 1.5, alpha: 0.9 })
    ctx.restore()
    return { xi, iy }
  }
  const xe = lx + 320
  const k1 = (AXIS_Y - tipY) / (F * CM)
  const k2 = (tipY - AXIS_Y) / (lx - xo)
  ctx.save()
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  const seg = (pts, color) => {
    ctx.strokeStyle = color; ctx.lineWidth = 6.5; ctx.globalAlpha = 0.16
    ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke()
    ctx.globalAlpha = 1; ctx.lineWidth = 1.8
    ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke()
  }
  seg([[xo, tipY], [lx, tipY], [xe, tipY + k1 * (xe - lx)]], '#FF9A4D')
  seg([[xo, tipY], [lx, AXIS_Y], [xe, AXIS_Y + k2 * (xe - lx)]], '#4FB3FF')
  ctx.restore()
  return null
}

function drawGhost(ctx, key, clock) {
  if (!key) return
  const a = 0.55 + 0.25 * Math.abs(Math.sin(clock * 3.4))
  ctx.save()
  ctx.strokeStyle = `rgba(255,180,92,${a})`
  ctx.fillStyle = 'rgba(255,180,92,0.10)'
  ctx.lineWidth = 1.8
  ctx.setLineDash([6, 4])
  if (key === 'bench') {
    ctx.beginPath(); ctx.roundRect(-320, BENCH_Y - 4, 640, BENCH_H + 6, 5); ctx.fill(); ctx.stroke()
    lbl(ctx, '光具座放这里（0~100 cm）', 0, BENCH_Y - 24, '#FFC27A', 11)
  } else if (key === 'candle') {
    const x = sToX(20)
    ctx.beginPath(); ctx.roundRect(x - 16, AXIS_Y - 14, 32, BENCH_Y - AXIS_Y + 14, 4); ctx.fill(); ctx.stroke()
    lbl(ctx, '蜡烛装在 20 cm 刻度处', x, AXIS_Y - 32, '#FFC27A', 11)
  } else if (key === 'lens') {
    ctx.beginPath(); ctx.arc(0, AXIS_Y, LENS_HALF + 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
    lbl(ctx, '凸透镜装在 50 cm 刻度处', 0, AXIS_Y - LENS_HALF - 18, '#FFC27A', 11)
  } else if (key === 'screen') {
    const x = sToX(58)
    ctx.beginPath(); ctx.roundRect(x - SCREEN_W / 2, AXIS_Y - SCREEN_HALF, SCREEN_W, SCREEN_HALF * 2, 5); ctx.fill(); ctx.stroke()
    lbl(ctx, '光屏', x, AXIS_Y - SCREEN_HALF - 14, '#FFC27A', 11)
  }
  ctx.setLineDash([])
  ctx.restore()
}

function drawVarDim(ctx, x1, x2, y, color, label) {
  if (Math.abs(x2 - x1) < 14) return
  ctx.save()
  ctx.strokeStyle = color; ctx.lineWidth = 1.8
  ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke()
  const tick = x => { ctx.beginPath(); ctx.moveTo(x, y - 5); ctx.lineTo(x, y + 5); ctx.stroke() }
  tick(x1); tick(x2)
  ctx.fillStyle = color
  ctx.beginPath(); ctx.moveTo(x1 + 1, y); ctx.lineTo(x1 + 7, y - 3.2); ctx.lineTo(x1 + 7, y + 3.2); ctx.closePath(); ctx.fill()
  ctx.beginPath(); ctx.moveTo(x2 - 1, y); ctx.lineTo(x2 - 7, y - 3.2); ctx.lineTo(x2 - 7, y + 3.2); ctx.closePath(); ctx.fill()
  lbl(ctx, label, (x1 + x2) / 2, y - 9, color, 9.8)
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
    candleS: 20, /* 蜡烛所在刻度（cm） */
    lensS: LENS_S, /* 凸透镜所在刻度（cm） */
    screenS: 58, /* 光屏所在刻度（cm） */
    rows: [],
    atFSeen: false,
    insideSeen: false,
    drag: null,
    clock: 0,
  })

  const keyFn = s => `${s.phase}|${Math.round(s.candleS * 10)}|${Math.round(s.lensS * 10)}|${Math.round(s.screenS * 10)}|${Math.round(s.lift * 10)}|${s.rows.length}|${s.atFSeen ? 1 : 0}|${s.insideSeen ? 1 : 0}|${PART_ORDER.map(k => (s.installed[k] ? 1 : 0)).join('')}|${s.buildMsg}`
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
    if (key === 'bench') s.buildMsg = '光具座放好了（0~100 cm 刻度）。接着把点燃的蜡烛装到 20 cm 刻度处（u = 30 cm）。'
    else if (key === 'candle') s.buildMsg = '蜡烛装好了。接着把凸透镜（f = 10 cm）装在 50 cm 刻度处。'
    else if (key === 'lens') s.buildMsg = '凸透镜装好了。再把光屏装到导轨上。'
    else if (key === 'screen') s.buildMsg = '器材装齐了！现在烛焰偏低——按住蜡烛上下拖动，把烛焰中心调到与透镜光心同一高度（三心同高）。'
    if (PART_ORDER.every(k => s.installed[k])) {
      s.phase = 'align'
      s.lift = LIFT_START
      s.candleS = 20
      s.lensS = LENS_S
      s.screenS = 58
      s.buildMsg = '器材装齐了！现在烛焰偏低——按住蜡烛上下拖动，把烛焰中心调到与透镜光心同一高度（三心同高）。'
    }
    bump()
  }

  function observeUpdate(s) {
    const u = uOf(s)
    const z = zoneOf(u)
    if (z === 'atF' && !s.atFSeen) {
      s.atFSeen = true
      if (s.phase === 'measure' || s.phase === 'special') {
        s.buildMsg = 'u = f = 10.0 cm：折射后的光平行射出，不能会聚成像——光屏上找不到像，不成像！'
      }
    }
    if (z === 'inside' && !s.insideSeen) {
      s.insideSeen = true
      if (s.phase === 'measure' || s.phase === 'special') {
        const im = imageOf(u)
        s.buildMsg = `u < f（u = ${u.toFixed(1)} cm）：透过透镜看到正立、放大的虚像（放大 ${im.m.toFixed(1)} 倍），像与物同侧，光屏上承接不到——放大镜。`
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
    const u = uOf(s)
    const v = vOf(s)
    if (s.phase !== 'measure' || s.drag) return
    if (!canRecord(u, v, s.rows)) return
    const row = recordRow(s.rows.length + 1, u)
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
    s.candleS = 20
    s.lensS = LENS_S
    s.screenS = 58
    s.rows = []
    s.atFSeen = false
    s.insideSeen = false
    s.drag = null
    bump()
  }

  /* ---------- 交互（NB：装好后任意阶段可拖） ---------- */
  const candleXOf = s => (s.candleS - LENS_S) * CM
  const lensXOf = s => (s.lensS - LENS_S) * CM
  const screenXOf = s => (s.screenS - LENS_S) * CM

  function hitCandle(p, s) {
    return Math.abs(p.x - candleXOf(s)) < 24 && p.y > AXIS_Y - 28 && p.y < BENCH_Y + 22
  }
  function hitLens(p, s) {
    return Math.abs(p.x - lensXOf(s)) < LENS_HALF + 10 && p.y > AXIS_Y - LENS_HALF - 8 && p.y < BENCH_Y + 22
  }
  function hitScreen(p, s) {
    return Math.abs(p.x - screenXOf(s)) < SCREEN_W / 2 + 5 && p.y > AXIS_Y - SCREEN_HALF - 8 && p.y < AXIS_Y + SCREEN_HALF + 8
  }

  const canDrag = s => s.phase !== 'build'

  function onDown(ev) {
    const s = S_.current
    if (!canDrag(s)) return
    const p = toDesign(ev)
    if (hitCandle(p, s) && s.installed.candle) {
      s.drag = { type: s.phase === 'align' ? 'lift' : 'candle', gy: p.y - s.lift, gx: p.x - candleXOf(s) }
      ev.preventDefault()
    } else if (hitScreen(p, s) && s.installed.screen) {
      s.drag = { type: 'screen', gx: p.x - screenXOf(s) }
      ev.preventDefault()
    } else if (hitLens(p, s) && s.installed.lens) {
      s.drag = { type: 'lens', gx: p.x - lensXOf(s) }
      ev.preventDefault()
    }
  }

  function moveCandleTo(s, xPx) {
    const cm = LENS_S + xPx / CM
    const lo = Math.max(CANDLE_MIN_S, s.lensS - CANDLE_MAX_GAP)
    const hi = s.lensS - CANDLE_MIN_GAP
    s.candleS = clamp(snapHalf(cm), lo, hi)
  }
  function moveLensTo(s, xPx) {
    const cm = LENS_S + xPx / CM
    const lo = Math.max(s.candleS + CANDLE_MIN_GAP, s.screenS - SCREEN_MAX_GAP)
    const hi = Math.min(s.candleS + CANDLE_MAX_GAP, s.screenS - SCREEN_MIN_GAP)
    s.lensS = clamp(snapHalf(cm), lo, hi)
  }
  function moveScreenTo(s, xPx) {
    const cm = LENS_S + xPx / CM
    const lo = s.lensS + SCREEN_MIN_GAP
    const hi = Math.min(100, s.lensS + SCREEN_MAX_GAP)
    s.screenS = clamp(snapHalf(cm), lo, hi)
  }

  function onMove(ev) {
    const s = S_.current
    const p = toDesign(ev)
    if (!s.drag) {
      const c = canvasRef.current
      if (c) {
        let cur = 'default'
        if (canDrag(s)) {
          if (s.phase === 'align' && hitCandle(p, s)) cur = 'ns-resize'
          else if (hitCandle(p, s) && s.installed.candle) cur = 'ew-resize'
          else if (hitLens(p, s) && s.installed.lens) cur = 'ew-resize'
          else if (hitScreen(p, s) && s.installed.screen) cur = 'ew-resize'
        }
        c.style.cursor = cur
      }
      return
    }
    if (s.drag.type === 'lift') {
      s.lift = clamp(p.y - s.drag.gy, LIFT_TARGET - 14, LIFT_TARGET + 30)
      /* 同一次拖动里也允许左右微调蜡烛位置 */
      if (Math.abs(p.x - s.drag.gx - candleXOf(s)) > 3) moveCandleTo(s, p.x - s.drag.gx)
      ev.preventDefault()
    } else if (s.drag.type === 'candle') {
      moveCandleTo(s, p.x - (s.drag.gx || 0))
      observeUpdate(s)
      ev.preventDefault()
    } else if (s.drag.type === 'lens') {
      moveLensTo(s, p.x - (s.drag.gx || 0))
      observeUpdate(s)
      ev.preventDefault()
    } else if (s.drag.type === 'screen') {
      moveScreenTo(s, p.x - (s.drag.gx || 0))
      observeUpdate(s)
      ev.preventDefault()
    }
  }

  function onUp() {
    const s = S_.current
    if (!s.drag) return
    const type = s.drag.type
    s.drag = null
    const u = uOf(s)
    const v = vOf(s)
    const z = zoneOf(u)
    const sharp = isSharp(u, v)
    if (type === 'lift') {
      if (Math.abs(alignOff(s)) <= 2.6) {
        s.lift = LIFT_TARGET
        s.phase = 'measure'
        s.candleS = 20
        s.screenS = 58
        s.buildMsg = '三心同高 ✓ 烛焰中心、透镜光心、光屏中心在同一高度。拖动蜡烛改变物距 u，再拖动光屏找到最清晰的像。'
      } else {
        const off = alignOff(s)
        s.buildMsg = `还没同高：烛焰中心比透镜光心${off > 0 ? '低' : '高'} ${(Math.abs(off) / CM).toFixed(1)} cm。继续上下拖动蜡烛，让烛焰中心落在虚线（主光轴）上。`
      }
    } else if (type === 'candle' || type === 'lens' || type === 'screen') {
      observeUpdate(s)
      if (s.phase !== 'done') {
        if (z === 'atF') {
          s.buildMsg = 'u = f = 10.0 cm：折射后的光平行射出，不能会聚成像——光屏上找不到像（不成像）。再把蜡烛移到 u < f 处看看。'
        } else if (z === 'inside') {
          const im = imageOf(u)
          s.buildMsg = `u = ${u.toFixed(1)} cm < f：透过透镜看到正立、放大的虚像（放大 ${im.m.toFixed(1)} 倍，像与物同侧），光屏上承接不到——放大镜。`
        } else if (type === 'screen' && sharp) {
          s.buildMsg = `光屏上的像最清晰了！倒立、${ZONE_LABEL[z].replace('倒立、', '')}，v = ${v.toFixed(1)} cm。${s.rows.some(r => r.zone === z) ? `这一区域（${ZONE_SHORT[z]}）已经记过了——换个物距范围再找。` : '点「记录这一组数据」把它记下来。'}`
        } else if (type === 'screen' && !sharp) {
          s.buildMsg = '光屏上还是模糊的光斑——继续左右拖动光屏，直到屏上的像最清晰。'
        } else if (type === 'lens') {
          s.buildMsg = `凸透镜移到了 ${s.lensS.toFixed(1)} cm 刻度处：物距 u = ${u.toFixed(1)} cm，像的位置也变了——再拖光屏找到最清晰的像。`
        } else if (type === 'candle' && sharp) {
          s.buildMsg = '像还是清晰的——点「记录这一组数据」，或者换个物距范围再找像。'
        } else {
          s.buildMsg = `蜡烛移到了 u = ${u.toFixed(1)} cm。左右拖动光屏，直到光屏上出现最清晰的像。`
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
    drawNbBackdrop(ctx, W, H, { spotY: H * 0.42, floorY: H * 0.74 })
    ctx.save()
    ctx.translate(W / 2, H / 2)

    const inst = s.installed
    const cnt = instCount(s)
    const u = uOf(s)
    const vS = vOf(s)
    const xo = candleXOf(s)
    const lx = lensXOf(s)
    const xs = screenXOf(s)
    const im = imageOf(u)
    const z = zoneOf(u)
    const sharp = isSharp(u, vS)
    const explore = s.phase === 'measure' || s.phase === 'special' || s.phase === 'done'
    const restY = BENCH_Y + s.lift
    const candleRest = s.phase === 'build' || s.phase === 'align' ? restY : BENCH_Y + LIFT_TARGET

    if (s.phase === 'build' && cnt === 0) {
      ctx.save()
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.font = `800 16px ${FONT}`; ctx.fillStyle = '#C9DCE8'
      ctx.fillText('光具座上还没有器材', 0, -64)
      ctx.font = `600 11.5px ${FONT}`; ctx.fillStyle = '#8EA8B8'
      ctx.fillText('点右侧「器材台」的卡片，把器材一件件装到左边场景', 0, -38)
      ctx.restore()
    }

    if (inst.bench) {
      drawBenchReal(ctx, {
        x0: -300, x1: 300, topY: BENCH_Y, h: BENCH_H,
        zeroX: -300, pxPerCm: CM, cmFrom: 0, cmTo: 100, tag: '光具座',
      })
      drawAxis(ctx, lx)
    }

    /* 立柱 / 滑块（在器件后面） */
    if (inst.candle) {
      drawRiderReal(ctx, xo, { railTop: BENCH_Y, railH: BENCH_H, postTop: candleRest - 1, postW: 5, w: 28 })
    }
    if (inst.lens) {
      drawRiderReal(ctx, lx, { railTop: BENCH_Y, railH: BENCH_H, postTop: AXIS_Y + LENS_HALF - 1, postW: 5, w: 28 })
    }
    if (inst.screen) {
      drawRiderReal(ctx, xs, { railTop: BENCH_Y, railH: BENCH_H, postTop: AXIS_Y + SCREEN_HALF - 6, postW: 5, w: 28 })
    }

    /* 光屏 */
    if (inst.screen) {
      drawScreenReal(ctx, {
        x: xs, top: AXIS_Y - SCREEN_HALF, bottom: AXIS_Y + SCREEN_HALF,
        w: SCREEN_W, postBottom: BENCH_Y + 4,
      })
    }

    /* 光路与像（三心同高以后；先画虚像光线，再画蜡烛/透镜，避免压住透镜） */
    if (explore && inst.candle && inst.lens) {
      if (im.kind === 'virtual') {
        drawCandle(ctx, lx + im.v * CM, BENCH_Y + LIFT_TARGET, { mode: 'virtual', m: im.m, alpha: 0.62, clock: s.clock })
      }
      drawRays(ctx, s, u, lx)
      if (im.kind === 'real' && !sharp) {
        lbl(ctx, '光线会聚在这里', lx + im.v * CM, AXIS_Y + im.m * H_TIP + 18, '#8FD0FF', 9.5)
      }
      /* 光屏上的清晰像（按屏面位置画出倒立的像） */
      if (sharp && im.kind === 'real') {
        ctx.save()
        ctx.beginPath(); ctx.rect(xs - SCREEN_W / 2 + 3, AXIS_Y - SCREEN_HALF + 3, SCREEN_W - 6, SCREEN_HALF * 2 - 6); ctx.clip()
        drawCandle(ctx, xs, BENCH_Y + LIFT_TARGET, { mode: 'real', m: im.m, alpha: 0.95, clock: s.clock })
        ctx.restore()
        /* 屏面暖色亮光 */
        const ig = ctx.createRadialGradient(xs, AXIS_Y, 2, xs, AXIS_Y, 52)
        ig.addColorStop(0, 'rgba(255,214,140,0.22)'); ig.addColorStop(1, 'rgba(255,214,140,0)')
        ctx.fillStyle = ig
        ctx.beginPath(); ctx.arc(xs, AXIS_Y, 52, 0, Math.PI * 2); ctx.fill()
      }
    }

    /* 未对准时的模糊光斑 */
    if (explore && inst.screen && im.kind === 'real' && !sharp) {
      const gl = ctx.createRadialGradient(xs, AXIS_Y, 0, xs, AXIS_Y, 32)
      gl.addColorStop(0, 'rgba(255,180,104,0.34)'); gl.addColorStop(1, 'rgba(255,180,104,0)')
      ctx.fillStyle = gl
      ctx.beginPath(); ctx.arc(xs, AXIS_Y, 32, 0, Math.PI * 2); ctx.fill()
    }

    /* 蜡烛 */
    if (inst.candle) drawCandle(ctx, xo, candleRest, { clock: s.clock })
    /* 凸透镜 */
    if (inst.lens) {
      drawLensReal(ctx, { x: lx, axisY: AXIS_Y, halfH: LENS_HALF, kind: 'convex', postBottom: AXIS_Y + LENS_HALF - 2 })
    }

    /* 物距/像距标注（光具座下方） */
    if (explore && inst.candle && inst.lens) {
      const y = BENCH_Y + BENCH_H + 16
      drawVarDim(ctx, xo, lx, y, AMBER, `u = ${u.toFixed(1)} cm`)
      if (sharp && im.kind === 'real') drawVarDim(ctx, lx, xs, y, GREEN, `v = ${vS.toFixed(1)} cm`)
    }

    /* 标注文字 */
    if (inst.candle) lbl(ctx, 'A', xo - 17, candleRest - 16, '#FFD166', 11.5)
    if (inst.lens) lbl(ctx, '凸透镜 f = 10 cm', lx - LENS_HALF - 8, AXIS_Y - LENS_HALF - 10, '#CFE6F5', 10, { align: 'right' })
    if (inst.screen) lbl(ctx, '光屏', xs, AXIS_Y - SCREEN_HALF - 14, '#DCE8F0', 10)

    /* align 阶段：三心同高提示 */
    if (s.phase === 'align' && inst.candle && inst.lens) {
      const fcY = restY - FLAME_C_H
      ctx.save()
      ctx.strokeStyle = 'rgba(255,180,92,0.88)'; ctx.lineWidth = 1.4; ctx.setLineDash([4, 3])
      ctx.beginPath(); ctx.moveTo(xo - 30, fcY); ctx.lineTo(76, fcY); ctx.stroke()
      ctx.setLineDash([])
      ctx.fillStyle = '#FFB45C'
      ctx.beginPath(); ctx.arc(xo, fcY, 3, 0, Math.PI * 2); ctx.fill()
      ctx.beginPath(); ctx.arc(lx, AXIS_Y, 3, 0, Math.PI * 2); ctx.fill()
      ctx.restore()
      const off = alignOff(s)
      if (Math.abs(off) > 2.6) {
        const tipTxt = `烛焰${off > 0 ? '偏低' : '偏高'} ${(Math.abs(off) / CM).toFixed(1)} cm`
        chip(ctx, xo, fcY - 30, chipW(ctx, tipTxt, 9.4, 84), 21, tipTxt, {
          fill: 'rgba(20,16,8,0.88)', stroke: 'rgba(255,196,110,0.85)', color: '#FFD591', fs: 9.4,
        })
        const a = 0.55 + 0.4 * Math.abs(Math.sin(s.clock * 3.4))
        ctx.save()
        ctx.strokeStyle = `rgba(255,184,96,${a})`; ctx.fillStyle = `rgba(255,184,96,${a})`
        ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
        for (let i = 0; i < 2; i++) {
          const yy = fcY + 18 + i * 9 - (Math.sin(s.clock * 3.4) + 1) * 2
          ctx.beginPath(); ctx.moveTo(xo - 7, yy + 5); ctx.lineTo(xo, yy - 2); ctx.lineTo(xo + 7, yy + 5); ctx.stroke()
        }
        ctx.restore()
      } else {
        chip(ctx, xo, fcY - 30, 86, 21, '三心同高 ✓', {
          fill: 'rgba(10,26,16,0.88)', stroke: 'rgba(120,224,150,0.85)', color: '#9BEFB4', fs: 9.4,
        })
      }
      ctx.save()
      ctx.strokeStyle = '#7BE495'; ctx.lineWidth = 1.6
      ctx.beginPath(); ctx.moveTo(xs - 9, AXIS_Y); ctx.lineTo(xs + 9, AXIS_Y); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(xs, AXIS_Y - 9); ctx.lineTo(xs, AXIS_Y + 9); ctx.stroke()
      ctx.fillStyle = '#7BE495'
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
        chip(ctx, 0, AXIS_Y - 88, chipW(ctx, t1, 9.8, 190), 24, t1, {
          fill: 'rgba(34,10,10,0.88)', stroke: 'rgba(255,138,128,0.85)', color: '#FFA79E', fs: 9.8,
        })
      } else if (z === 'inside' && im.kind === 'virtual') {
        const label = `u < f：正立、放大的虚像（放大 ${im.m.toFixed(1)} 倍）`
        chip(ctx, 0, AXIS_Y - 88, chipW(ctx, label, 9.8, 190), 24, label, {
          fill: 'rgba(24,16,36,0.88)', stroke: 'rgba(198,168,255,0.85)', color: '#D9C6FF', fs: 9.8,
        })
        if (s.screenS - s.lensS > 25) {
          chip(ctx, xs, AXIS_Y - SCREEN_HALF - 30, 150, 22, '光屏上承接不到像', {
            fill: 'rgba(20,14,8,0.88)', stroke: 'rgba(255,190,110,0.8)', color: '#FFD591', fs: 9.6,
          })
        }
      } else if (sharp && (s.phase === 'measure' || s.phase === 'special')) {
        const t2 = `像清晰 ✓ ${ZONE_LABEL[z]}`
        chip(ctx, 0, AXIS_Y - 88, chipW(ctx, t2, 9.8, 154), 24, t2, {
          fill: 'rgba(10,26,16,0.88)', stroke: 'rgba(120,224,150,0.85)', color: '#9BEFB4', fs: 9.8,
        })
      } else if (im.kind === 'real' && (s.phase === 'measure' || s.phase === 'special')) {
        const t3 = '左右拖动光屏，直到屏上的像最清晰'
        chip(ctx, 0, AXIS_Y - 88, chipW(ctx, t3, 9.8, 186), 24, t3, {
          fill: 'rgba(22,16,8,0.88)', stroke: 'rgba(255,196,110,0.8)', color: '#FFD591', fs: 9.8,
        })
      }
      if (s.phase === 'special') {
        const t4 = `${s.atFSeen ? '✓' : '○'} u = f 不成像    ${s.insideSeen ? '✓' : '○'} u < f 正立放大虚像`
        chip(ctx, 0, AXIS_Y - 114, chipW(ctx, t4, 9.6, 240), 22, t4, {
          fill: 'rgba(12,18,23,0.88)', stroke: 'rgba(150,180,200,0.55)', color: '#DCE8F0', fs: 9.6,
        })
      }
    }

    /* 顶部标签（深色玻璃胶囊） */
    drawTag(ctx, -322, -222, PHASE_TITLE[s.phase], {
      bg: 'rgba(12,18,23,0.86)', stroke: 'rgba(140,175,198,0.5)', color: '#E9F2F7', fs: 10.5, h: 24, padX: 12,
    })
    let readText
    if (s.phase === 'build') readText = `器材 ${cnt}/4`
    else if (s.phase === 'align') {
      const off = alignOff(s)
      readText = Math.abs(off) <= 2.6 ? '三心同高 ✓' : `烛焰中心${off > 0 ? '偏低' : '偏高'} ${(Math.abs(off) / CM).toFixed(1)} cm`
    } else if (z === 'atF') readText = `u = ${u.toFixed(1)} cm = f   不成像`
    else if (z === 'inside') readText = `u = ${u.toFixed(1)} cm < f   正立放大虚像`
    else readText = `u = ${u.toFixed(1)} cm   v = ${sharp ? `${vS.toFixed(1)} cm ✓` : '—'}   f = 10 cm`
    ctx.save(); ctx.font = `800 10.5px ${FONT}`
    const rw = ctx.measureText(readText).width + 24
    ctx.restore()
    drawTag(ctx, 322 - rw, -222, readText, {
      bg: 'rgba(12,18,23,0.86)', stroke: 'rgba(140,175,198,0.5)', color: '#E9F2F7', fs: 10.5, h: 24, padX: 12,
    })

    /* 底部提示（深色玻璃胶囊） */
    const cText = chipShort(s)
    ctx.save(); ctx.font = `800 10.5px ${FONT}`
    const cw = Math.min(690, ctx.measureText(cText).width + 32)
    ctx.restore()
    chip(ctx, 0, 216, cw, 26, cText, {
      fill: 'rgba(12,18,23,0.88)',
      stroke: s.phase === 'done' ? 'rgba(120,224,150,0.75)' : 'rgba(140,175,198,0.5)',
      color: s.phase === 'done' ? '#9BEFB4' : '#E9F2F7',
      fs: 10.5,
    })

    ctx.restore()
  }

  function chipShort(s) {
    const u = uOf(s)
    const vS = vOf(s)
    if (s.phase === 'build') return s.buildMsg
    if (s.phase === 'align') {
      const off = alignOff(s)
      return Math.abs(off) <= 2.6 ? '三心同高了——松开手进入下一步' : '按住蜡烛上下拖动，直到烛焰中心落在虚线（主光轴）上'
    }
    const z = zoneOf(u)
    if (s.phase === 'done') return '仍可拖蜡烛 / 凸透镜 / 光屏继续探究：u > 2f 倒立缩小 · u = 2f 倒立等大 · f < u < 2f 倒立放大 · u = f 不成像 · u < f 正立放大虚像'
    if (z === 'atF') return 'u = f = 10.0 cm：折射光平行射出，不成像——再把蜡烛拖到 u < f 处看看'
    if (z === 'inside') return 'u < f：正立、放大的虚像（像与物同侧），光屏承接不到——放大镜'
    if (s.drag && s.drag.type === 'screen') return '左右拖动光屏，直到屏上的像最清晰（倒立的像）'
    if (s.drag && s.drag.type === 'candle') return '左右拖动蜡烛改变物距 u（6~45 cm），再拖光屏找清晰的像'
    if (s.drag && s.drag.type === 'lens') return '左右拖动凸透镜：物距 u 和像的位置一起变——再拖光屏重新找清晰的像'
    if (isSharp(u, vS)) {
      return s.rows.some(r => r.zone === z)
        ? `这一区域（${ZONE_SHORT[z]}）已记录——把蜡烛拖到别的物距范围再找清晰的像`
        : `像清晰了 ✓ 点右侧「记录这一组数据」记下 u = ${u.toFixed(1)} cm、v = ${vS.toFixed(1)} cm`
    }
    if (s.phase === 'special') {
      const left = []
      if (!s.atFSeen) left.push('u = f（10.0 cm）')
      if (!s.insideSeen) left.push('u < f（如 6.0 cm）')
      return `把蜡烛拖到 ${left.join(' 和 ')} 处，观察像的变化`
    }
    return '拖动蜡烛 / 凸透镜 / 光屏：改变物距 → 拖光屏找最清晰的像 → 记录数据'
  }

  /* ================= 右侧器材台 ================= */
  const s = S_.current
  const inst = s.installed
  const nextPart = PART_ORDER.find(k => !inst[k])
  const uNow = uOf(s)
  const vNow = vOf(s)
  const z = zoneOf(uNow)
  const sharp = isSharp(uNow, vNow)
  const recOk = s.phase === 'measure' && canRecord(uNow, vNow, s.rows) && !s.drag
  const recordedZone = s.rows.some(r => r.zone === z)

  const phaseColor = { build: '#FFB04A', align: '#FFD166', measure: '#6EC6FF', special: '#C6A8FF', done: '#7BE495' }[s.phase]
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
      ? `📌 记录这一组（${uNow.toFixed(1)} / ${vNow.toFixed(1)}）`
      : `📌 记录这一组数据（u = ${uNow.toFixed(1)}，v = ${vNow.toFixed(1)}）`
  }

  const explore = s.phase === 'measure' || s.phase === 'special' || s.phase === 'done'
  let propText = '—'
  let propColor = '#78909C'
  if (z === 'atF') { propText = '不成像'; propColor = '#EF5350' }
  else if (z === 'inside') { propText = '正立放大虚像'; propColor = '#9575CD' }
  else if (sharp) { propText = SHORT_PROP[z]; propColor = '#2E7D32' }

  const readCards = [
    { label: '物距 u', value: `${uNow.toFixed(1)} cm`, color: AMBER },
    { label: '像距 v', value: sharp ? `${vNow.toFixed(1)} cm` : imLabel(s), color: GREEN },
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
          <div style={{ fontSize: compact ? 9.5 : 10.2, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8, padding: '5px 8px', lineHeight: 1.5 }}>
            🖱 左边场景里<b>蜡烛、凸透镜、光屏都可以直接左右拖动</b>（完成后也能拖）；拖透镜时物距 u 与像的位置会一起变化。
          </div>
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
                    <td style={{ ...BS.td, color: '#2E7D32', fontWeight: 700 }}>{r.v.toFixed(1)}</td>
                    {!compact && <td style={{ ...BS.td, color: '#6A1B9A', fontWeight: 700, fontSize: 9.2, whiteSpace: 'normal', lineHeight: 1.25 }}>{r.label}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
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
            <b style={{ color: '#2E7D32' }}>结论：</b>{CONVEX_CONCLUSION}
          </div>
        )}

        <button type="button" className="clr-reset" style={BS.resetBtn} onClick={reset}>↺ 重新开始</button>
      </aside>
    </div>
  )
}

const SHORT_PROP = { far: '倒立缩小实像', twoF: '倒立等大实像', near: '倒立放大实像', atF: '不成像', inside: '正立放大虚像' }

function imLabel(s) {
  const u = uOf(s)
  if (zoneOf(u) === 'atF') return '—'
  if (zoneOf(u) === 'inside') {
    const im = imageOf(u)
    return `虚像 ${Math.abs(im.v).toFixed(1)}`
  }
  return '—'
}

/* ================= 器材台缩略图（96×44） ================= */
function drawThumb(ctx, kind) {
  ctx.save()
  if (kind === 'bench') {
    ctx.fillStyle = '#2D353C'
    ctx.beginPath(); ctx.roundRect(6, 24, 84, 14, 3); ctx.fill()
    ctx.strokeStyle = '#0B0F12'; ctx.lineWidth = 1; ctx.stroke()
    const g = ctx.createLinearGradient(0, 29, 0, 38)
    g.addColorStop(0, '#E9EEF2'); g.addColorStop(1, '#9AA7B1')
    ctx.fillStyle = g
    ctx.beginPath(); ctx.roundRect(9, 29, 78, 8.5, 1.5); ctx.fill()
    ctx.strokeStyle = 'rgba(30,40,48,0.8)'; ctx.lineWidth = 0.9
    for (let i = 0; i <= 20; i++) {
      const x = 11 + i * 3.7
      ctx.beginPath(); ctx.moveTo(x, 37.2); ctx.lineTo(x, 37.2 - (i % 5 === 0 ? 5 : 2.6)); ctx.stroke()
    }
    ctx.fillStyle = '#1A2127'
    ctx.beginPath(); ctx.roundRect(3, 21, 8, 19, 2); ctx.fill()
    ctx.beginPath(); ctx.roundRect(85, 21, 8, 19, 2); ctx.fill()
  } else if (kind === 'candle') {
    ctx.fillStyle = 'rgba(0,0,0,0.35)'
    ctx.beginPath(); ctx.ellipse(48, 38, 10, 2.4, 0, 0, Math.PI * 2); ctx.fill()
    const g = ctx.createLinearGradient(43, 0, 53, 0)
    g.addColorStop(0, '#8C180C'); g.addColorStop(0.45, '#E23A1E'); g.addColorStop(0.65, '#FF7A4F'); g.addColorStop(1, '#6E1208')
    ctx.fillStyle = g
    ctx.beginPath(); ctx.roundRect(43, 20, 10, 17, 2.4); ctx.fill()
    ctx.fillStyle = '#FF9674'
    ctx.beginPath(); ctx.ellipse(48, 20.6, 5, 1.6, 0, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = '#2A1D14'; ctx.lineWidth = 1.4
    ctx.beginPath(); ctx.moveTo(48, 20); ctx.lineTo(48, 16); ctx.stroke()
    const gg = ctx.createRadialGradient(48, 10, 0.5, 48, 9, 12)
    gg.addColorStop(0, 'rgba(255,180,70,0.6)'); gg.addColorStop(1, 'rgba(255,180,70,0)')
    ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(48, 9, 12, 0, Math.PI * 2); ctx.fill()
    const fg = ctx.createRadialGradient(48, 10, 0.5, 48, 9, 9)
    fg.addColorStop(0, '#FFF9D6'); fg.addColorStop(0.45, '#FFD54F'); fg.addColorStop(1, '#FF7043')
    ctx.fillStyle = fg
    ctx.beginPath(); ctx.moveTo(48, 16); ctx.bezierCurveTo(54, 13, 52, 5, 48, 3); ctx.bezierCurveTo(44, 5, 42, 13, 48, 16); ctx.closePath(); ctx.fill()
    ctx.fillStyle = '#1A2127'
    ctx.beginPath(); ctx.roundRect(40, 36, 16, 6, 2); ctx.fill()
  } else if (kind === 'lens') {
    ctx.fillStyle = '#1A2127'
    ctx.beginPath(); ctx.roundRect(40, 36, 16, 6, 2); ctx.fill()
    ctx.fillRect(46.2, 31, 3.6, 5)
    const rg = ctx.createLinearGradient(38, 4, 58, 36)
    rg.addColorStop(0, '#5B6771'); rg.addColorStop(0.5, '#0E1216'); rg.addColorStop(1, '#3A444D')
    ctx.fillStyle = rg
    ctx.beginPath(); ctx.arc(48, 18, 15, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#0D1216'; ctx.beginPath(); ctx.arc(48, 18, 11.5, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath()
    ctx.moveTo(48, 6); ctx.bezierCurveTo(58, 12, 58, 24, 48, 30)
    ctx.bezierCurveTo(38, 24, 38, 12, 48, 6); ctx.closePath()
    const g = ctx.createLinearGradient(39, 0, 57, 0)
    g.addColorStop(0, 'rgba(96,165,205,0.92)'); g.addColorStop(0.5, 'rgba(240,252,255,0.95)'); g.addColorStop(1, 'rgba(76,140,180,0.92)')
    ctx.fillStyle = g; ctx.fill()
    ctx.strokeStyle = 'rgba(225,248,255,0.95)'; ctx.lineWidth = 1.2; ctx.stroke()
  } else if (kind === 'screen') {
    ctx.fillStyle = '#1A2127'
    ctx.beginPath(); ctx.roundRect(43, 36, 10, 6, 2); ctx.fill()
    ctx.fillRect(46.3, 30, 3.4, 7)
    const fg = ctx.createLinearGradient(34, 0, 62, 0)
    fg.addColorStop(0, '#8D9AA5'); fg.addColorStop(0.15, '#E6ECF0'); fg.addColorStop(0.85, '#E6ECF0'); fg.addColorStop(1, '#7C8994')
    ctx.fillStyle = fg
    ctx.beginPath(); ctx.roundRect(33, 4, 30, 30, 2.5); ctx.fill()
    const g = ctx.createLinearGradient(0, 6, 0, 32)
    g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, '#DCE4EA')
    ctx.fillStyle = g
    ctx.beginPath(); ctx.roundRect(36, 7, 24, 24, 1.5); ctx.fill()
  }
  ctx.restore()
}