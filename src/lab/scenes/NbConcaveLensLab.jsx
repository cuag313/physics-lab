import { useRef } from 'react'
import { useCompactUI } from '../utils/compactUI'
import { chip } from './brownianRig'
import {
  FOCAL_CM, imageOf, canRecord, recordRow,
  CONCAVE_IMAGE_LABEL, CONCAVE_CONCLUSION,
} from './concaveLensModel'
import {
  FONT, BS, clamp, drawTag, drawOutlinedText,
  useNbCanvas, usePortrait, PartThumb,
} from './nbOpticsKit'
import {
  NB, drawNbBackdrop, drawBenchReal, drawRiderReal, drawCandleReal,
  drawLensReal, drawScreenReal,
} from './nbOpticsRealKit'

/**
 * NbConcaveLensLab — 凹透镜成像规律 · Tab2「自己动手」（NB 模式：深色实验台 + 1:1 写实光具座）
 * 左实验场景（720×480，1 cm = 6 px，光具座 0~100 cm）+ 右器材台。
 *
 * 实物 1:1：光具座 100 cm；凹透镜（焦距 10 cm、直径 5 cm）；红色蜡烛约 5.8 cm；光屏 12×22 cm。
 * NB 物理逻辑：器材装好后（align / measure / done 任意阶段）都可以直接拖动：
 *   拖蜡烛左右改物距、上下调三心同高；拖凹透镜沿光具座滑动（u 与虚像位置同时重算）；拖光屏试承接（始终没有像）。
 * 流程：build → align → measure（先试光屏承接 → 记录 3 组）→ done。
 */

const CM = 6
const AMBER = '#FFC857'
const GREEN = '#7BE495'
const PURPLE = '#C6A8FF'
const F = FOCAL_CM

const BENCH_Y = 92
const BENCH_H = 28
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

const CANDLE_MIN_S = 0
const CANDLE_MAX_GAP = 45
const CANDLE_MIN_GAP = 6
const SCREEN_MIN_GAP = 2
const SCREEN_MAX_GAP = 47

const PART_ORDER = ['bench', 'candle', 'lens', 'screen']
const PARTS = [
  { key: 'bench', name: '光具座', tip: '长 100 cm，带 0~100 cm 刻度的导轨' },
  { key: 'candle', name: '蜡烛', tip: '点燃的红色蜡烛（约 5.8 cm），装在光具座的滑块上' },
  { key: 'lens', name: '凹透镜', tip: '焦距 10 cm、直径 5 cm 的凹透镜（中间薄、两边厚），可在光具座上左右滑动' },
  { key: 'screen', name: '光屏', tip: '12 cm × 22 cm 白色光屏，可在光具座上左右滑动试着承接像' },
]
const PART_NAME = Object.fromEntries(PARTS.map(p => [p.key, p.name]))
const INIT_MSG = '先把器材按顺序装到左边光具座上（光具座 → 蜡烛 → 凹透镜 → 光屏）。'

const sToX = s => (s - LENS_S) * CM
const snapHalf = v => Math.round(v * 2) / 2
const instCount = s => PART_ORDER.reduce((n, k) => n + (s.installed[k] ? 1 : 0), 0)
const uOf = s => Math.round((s.lensS - s.candleS) * 10) / 10
const vOf = s => Math.round((s.screenS - s.lensS) * 10) / 10

function lbl(ctx, text, x, y, color, fs = 10, extra = {}) {
  drawOutlinedText(ctx, text, x, y, color, { fs, stroke: 'rgba(6,10,14,0.88)', lw: 3, ...extra })
}

/* ================= 场景绘制 ================= */

function drawAxis(ctx, lensX) {
  ctx.save()
  ctx.strokeStyle = 'rgba(150,192,218,0.52)'; ctx.lineWidth = 1.1; ctx.setLineDash([7, 5])
  ctx.beginPath(); ctx.moveTo(-324, AXIS_Y); ctx.lineTo(324, AXIS_Y); ctx.stroke()
  ctx.setLineDash([])
  /* 凹透镜的虚焦点在物侧（左），标 F；右侧标 F′ */
  for (const [dm, label] of [[-F, 'F'], [F, 'F′']]) {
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

/** 写实蜡烛（红蜡）：x 中心，restY 烛台底面；mode='obj' 实物；'virtual' 正立缩小虚像（按 m 缩放、虚线轮廓） */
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
  drawCandleReal(ctx, x, restY, {
    w: CANDLE_W, h: CANDLE_H, lit: true, clock, wax: 'red', flameH: FLAME_H, wick: WICK,
    holder: mode === 'obj', shadow: mode === 'obj',
  })
  if (ghost) {
    const wickTop = restY - CANDLE_H - WICK
    ctx.setLineDash([4.5, 3.2])
    ctx.strokeStyle = 'rgba(214,186,255,0.95)'; ctx.lineWidth = 1.3
    ctx.beginPath(); ctx.roundRect(x - hw - 3, wickTop - FLAME_H - 3, hw * 2 + 6, CANDLE_H + WICK + FLAME_H + 6, 5); ctx.stroke()
    ctx.setLineDash([])
  }
  ctx.restore()
}

/** 凹透镜成像光路：平行主光轴的光线（反向延长过 F）、过光心的光线（方向不变），反向延长线交于虚像顶；透镜中心在 lx（px） */
function drawRays(ctx, u, lx, xEnd) {
  const tipY = AXIS_Y - H_TIP
  const xo = lx - u * CM
  const im = imageOf(u)
  const xi = lx + im.v * CM
  const iy = AXIS_Y - im.m * H_TIP
  const s1 = (tipY - AXIS_Y) / FPX
  const s2 = (AXIS_Y - tipY) / (lx - xo)
  const xe = xEnd
  ctx.save()
  const seg = (pts, color, { alpha = 1, dash = null, w = 1.8 } = {}) => {
    ctx.save(); ctx.globalAlpha *= alpha
    ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    if (dash) ctx.setLineDash(dash)
    ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke()
    ctx.restore()
  }
  /* 入射 */
  seg([[xo, tipY], [lx, tipY]], '#FF9A4D')
  seg([[xo, tipY], [lx, AXIS_Y]], '#4FB3FF')
  /* 折射光发散 */
  seg([[lx, tipY], [xe, tipY + s1 * (xe - lx)]], '#FF9A4D')
  seg([[lx, AXIS_Y], [xe, AXIS_Y + s2 * (xe - lx)]], '#4FB3FF')
  /* 反向延长线（虚线）→ 虚像顶 */
  seg([[lx, tipY], [xi, iy]], '#FFB27A', { dash: [5, 4], w: 1.5, alpha: 0.92 })
  seg([[lx, AXIS_Y], [xi, iy]], '#7FC8FF', { dash: [5, 4], w: 1.5, alpha: 0.92 })
  ctx.restore()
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
    lbl(ctx, '凹透镜装在 50 cm 刻度处', 0, AXIS_Y - LENS_HALF - 18, '#FFC27A', 11)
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

export default function NbConcaveLensLab() {
  const compact = useCompactUI()
  const portrait = usePortrait()
  const S_ = useRef({
    phase: 'build',
    installed: { bench: false, candle: false, lens: false, screen: false },
    buildMsg: INIT_MSG,
    lift: LIFT_START,
    candleS: 20,
    lensS: LENS_S,
    screenS: 58,
    rows: [],
    screenTried: false,
    drag: null,
    clock: 0,
  })

  const keyFn = s => `${s.phase}|${Math.round(s.candleS * 10)}|${Math.round(s.lensS * 10)}|${Math.round(s.screenS * 10)}|${Math.round(s.lift * 10)}|${s.rows.length}|${s.screenTried ? 1 : 0}|${PART_ORDER.map(k => (s.installed[k] ? 1 : 0)).join('')}|${s.buildMsg}`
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
    else if (key === 'candle') s.buildMsg = '蜡烛装好了。接着把凹透镜（焦距 10 cm）装在 50 cm 刻度处。'
    else if (key === 'lens') s.buildMsg = '凹透镜装好了。再把光屏装到导轨上。'
    if (PART_ORDER.every(k => s.installed[k])) {
      s.phase = 'align'
      s.lift = LIFT_START
      s.candleS = 20
      s.lensS = LENS_S
      s.screenS = 58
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
    const u = uOf(s)
    if (s.phase !== 'measure' || s.drag) return
    if (!canRecord(u, s.rows, s.screenTried)) return
    const row = recordRow(s.rows.length + 1, u)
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
    s.candleS = 20
    s.lensS = LENS_S
    s.screenS = 58
    s.rows = []
    s.screenTried = false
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
      if (Math.abs(p.x - s.drag.gx - candleXOf(s)) > 3) moveCandleTo(s, p.x - s.drag.gx)
      ev.preventDefault()
    } else if (s.drag.type === 'candle') {
      moveCandleTo(s, p.x - (s.drag.gx || 0))
      ev.preventDefault()
    } else if (s.drag.type === 'lens') {
      moveLensTo(s, p.x - (s.drag.gx || 0))
      ev.preventDefault()
    } else if (s.drag.type === 'screen') {
      moveScreenTo(s, p.x - (s.drag.gx || 0))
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
    if (type === 'lift') {
      if (Math.abs(alignOff(s)) <= 2.6) {
        s.lift = LIFT_TARGET
        s.phase = 'measure'
        s.candleS = 20
        s.screenS = 58
        s.buildMsg = '三心同高 ✓ 烛焰中心、凹透镜光心、光屏中心在同一高度。先拖动光屏到凹透镜另一侧移一移，看看屏上有没有像。'
      } else {
        const off = alignOff(s)
        s.buildMsg = `还没同高：烛焰中心比凹透镜光心${off > 0 ? '低' : '高'} ${(Math.abs(off) / CM).toFixed(1)} cm。继续上下拖动蜡烛，让烛焰中心落在虚线（主光轴）上。`
      }
    } else if (s.phase === 'done') {
      bump(); return
    } else if (type === 'screen') {
      if (!s.screenTried) {
        s.screenTried = true
        s.buildMsg = `光屏移到了 ${v.toFixed(1)} cm 处——屏上接不到像！凹透镜所成的像是虚像（与物同侧、正立、缩小），不能用光屏承接。继续移动光屏看看，再拖蜡烛改变物距 u，记录三组数据。`
      } else {
        s.buildMsg = `光屏在 ${v.toFixed(1)} cm 处，屏上仍然没有像——虚像不能用光屏承接。拖动蜡烛改变物距 u，再点「记录这一组数据」。`
      }
    } else if (type === 'lens') {
      const im = imageOf(u)
      s.buildMsg = `凹透镜移到了 ${s.lensS.toFixed(1)} cm 刻度处：u = ${u.toFixed(1)} cm，虚像跟着移到透镜左侧 |v| = ${Math.abs(im.v).toFixed(1)} cm 处（正立、缩小）。${s.screenTried ? '' : '再拖光屏到另一侧试一试有没有像。'}`
    } else if (type === 'candle') {
      const im = imageOf(u)
      if (!s.screenTried) {
        s.buildMsg = `蜡烛在 u = ${u.toFixed(1)} cm。左边虚线里是它的虚像：正立、缩小（放大 ${im.m.toFixed(2)} 倍），在透镜与焦点之间。先把光屏放到凹透镜另一侧拖一拖，看看屏上有没有像。`
      } else {
        s.buildMsg = `u = ${u.toFixed(1)} cm：虚像与物同侧、正立、缩小（|v| = ${Math.abs(im.v).toFixed(1)} cm，放大 ${im.m.toFixed(2)} 倍），像在透镜与焦点之间。`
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
    const xo = candleXOf(s)
    const lx = lensXOf(s)
    const xs = screenXOf(s)
    const im = imageOf(u)
    const explore = s.phase === 'measure' || s.phase === 'done'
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

    if (inst.candle) drawRiderReal(ctx, xo, { railTop: BENCH_Y, railH: BENCH_H, postTop: candleRest - 1, postW: 5, w: 28 })
    if (inst.lens) drawRiderReal(ctx, lx, { railTop: BENCH_Y, railH: BENCH_H, postTop: AXIS_Y + LENS_HALF - 1, postW: 5, w: 28 })
    if (inst.screen) drawRiderReal(ctx, xs, { railTop: BENCH_Y, railH: BENCH_H, postTop: AXIS_Y + SCREEN_HALF - 6, postW: 5, w: 28 })

    if (inst.screen) {
      drawScreenReal(ctx, {
        x: xs, top: AXIS_Y - SCREEN_HALF, bottom: AXIS_Y + SCREEN_HALF,
        w: SCREEN_W, postBottom: BENCH_Y + 4,
      })
    }

    /* 虚像 + 光路（折射光被光屏挡住：只画到光屏左边缘） */
    if (explore && inst.candle && inst.lens) {
      const xi = lx + im.v * CM
      const rayEnd = inst.screen ? Math.max(lx + 3, xs - SCREEN_W / 2) : lx + 300
      drawCandle(ctx, xi, BENCH_Y + LIFT_TARGET, { mode: 'virtual', m: im.m, alpha: 0.85, clock: s.clock })
      drawRays(ctx, u, lx, rayEnd)
      /* 虚像很小（0.25~0.62 倍），加紫色虚线圈 + 引线指明位置 */
      const iyTop = AXIS_Y - im.m * H_TIP
      const iyBot = AXIS_Y + im.m * (BENCH_Y + LIFT_TARGET - AXIS_Y)
      const ecy = (iyTop + iyBot) / 2
      const erx = Math.max(11, (CANDLE_W * im.m) / 2 + 7)
      const ery = Math.max(9, (iyBot - iyTop) / 2 + 7)
      const chipY = AXIS_Y - 84
      ctx.save()
      ctx.strokeStyle = 'rgba(214,186,255,0.92)'; ctx.lineWidth = 1.3; ctx.setLineDash([4, 3])
      ctx.fillStyle = 'rgba(198,168,255,0.10)'
      ctx.beginPath(); ctx.ellipse(xi, ecy, erx, ery, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
      ctx.setLineDash([3, 3]); ctx.strokeStyle = 'rgba(214,186,255,0.6)'; ctx.lineWidth = 1
      ctx.beginPath(); ctx.moveTo(xi, chipY + 12); ctx.lineTo(xi, ecy - ery); ctx.stroke()
      ctx.restore()
      const ilab = `虚像 A′：正立、缩小（放大 ${im.m.toFixed(2)} 倍）`
      const iw = chipW(ctx, ilab, 9.4, 150)
      chip(ctx, xi, chipY, iw, 22, ilab, { fill: 'rgba(24,16,36,0.88)', stroke: 'rgba(198,168,255,0.85)', color: '#D9C6FF', fs: 9.4 })
      if (s.screenTried) {
        const st2 = '光屏上没有像（虚像承接不到）'
        chip(ctx, xs, AXIS_Y - SCREEN_HALF - 42, chipW(ctx, st2, 9.4, 150), 22, st2, {
          fill: 'rgba(34,10,10,0.88)', stroke: 'rgba(255,138,128,0.85)', color: '#FFA79E', fs: 9.4,
        })
      }
    }

    /* 蜡烛 + 凹透镜 */
    if (inst.candle) drawCandle(ctx, xo, candleRest, { clock: s.clock })
    if (inst.lens) {
      drawLensReal(ctx, { x: lx, axisY: AXIS_Y, halfH: LENS_HALF, kind: 'concave', postBottom: AXIS_Y + LENS_HALF - 2 })
    }

    /* 尺寸标注：u（烛→镜）、|v|（像→镜） */
    if (explore && inst.candle && inst.lens) {
      const y1 = BENCH_Y + BENCH_H + 16
      drawVarDim(ctx, xo, lx, y1, AMBER, `u = ${u.toFixed(1)} cm`)
      drawVarDim(ctx, lx + im.v * CM, lx, y1 + 18, GREEN, `|v| = ${Math.abs(im.v).toFixed(1)} cm`)
    }

    /* 标注文字 */
    if (inst.candle) lbl(ctx, 'A', xo - 17, candleRest - 16, '#FFD166', 11.5)
    if (inst.lens) {
      /* 标注右边缘避开虚像圈与引线（引线在 xi 处竖直向下），避免虚线穿过文字 */
      let lr = lx - LENS_HALF - 8
      if (explore && inst.candle) {
        const xiL = lx + im.v * CM
        lr = Math.min(lr, xiL - Math.max(11, (CANDLE_W * im.m) / 2 + 7) - 8)
      }
      lbl(ctx, '凹透镜 f = 10 cm', lr, AXIS_Y - LENS_HALF - 10, '#CFE6F5', 10, { align: 'right' })
    }
    if (inst.screen) lbl(ctx, '光屏', xs + SCREEN_W / 2 + 2, AXIS_Y - SCREEN_HALF - 12, '#DCE8F0', 10, { align: 'right' })

    /* align 阶段：主光轴对齐提示 */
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

    if (s.phase === 'build') drawGhost(ctx, PART_ORDER.find(k => !inst[k]), s.clock)

    /* 顶部标签 */
    const PHASE_TITLE = {
      build: `① 按顺序装配器材（${cnt}/4）`,
      align: '② 调节烛焰、凹透镜光心、光屏同高',
      measure: `③ 拖光屏试承接 · 记录数据（${s.rows.length}/3）`,
      done: '✓ 凹透镜成像规律（仍可拖动器材继续探究）',
    }
    drawTag(ctx, -322, -222, PHASE_TITLE[s.phase], {
      bg: 'rgba(12,18,23,0.86)', stroke: 'rgba(140,175,198,0.5)', color: '#E9F2F7', fs: 10.5, h: 24, padX: 12,
    })
    let readText
    if (s.phase === 'build') readText = `器材 ${cnt}/4`
    else if (s.phase === 'align') {
      const off = alignOff(s)
      readText = Math.abs(off) <= 2.6 ? '三心同高 ✓' : `烛焰中心${off > 0 ? '偏低' : '偏高'} ${(Math.abs(off) / CM).toFixed(1)} cm`
    } else {
      readText = `u = ${u.toFixed(1)} cm   |v| = ${Math.abs(im.v).toFixed(1)} cm   m = ${im.m.toFixed(2)}`
    }
    ctx.save(); ctx.font = `800 10.5px ${FONT}`
    const rw = ctx.measureText(readText).width + 24
    ctx.restore()
    drawTag(ctx, 322 - rw, -222, readText, {
      bg: 'rgba(12,18,23,0.86)', stroke: 'rgba(140,175,198,0.5)', color: '#E9F2F7', fs: 10.5, h: 24, padX: 12,
    })

    /* 底部提示 */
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
    if (s.phase === 'build') return s.buildMsg
    if (s.phase === 'align') {
      const off = alignOff(s)
      return Math.abs(off) <= 2.6 ? '三心同高了——松开手进入下一步' : '按住蜡烛上下拖动，直到烛焰中心落在虚线（主光轴）上'
    }
    const im = imageOf(u)
    if (s.phase === 'done') return '仍可拖蜡烛 / 凹透镜 / 光屏继续探究：凹透镜对任何物体都成正立、缩小的虚像（像在焦距以内、物与透镜之间），光屏承接不到'
    if (s.drag && s.drag.type === 'screen') return '左右拖动光屏：屏上始终没有像——虚像不能用光屏承接'
    if (s.drag && s.drag.type === 'lens') return '左右拖动凹透镜：物距 u 与虚像位置一起变化，虚像始终正立、缩小'
    if (s.drag && s.drag.type === 'candle') return `左右拖动蜡烛改变物距 u（6~45 cm）：虚像始终正立、缩小（放大 ${im.m.toFixed(2)} 倍）`
    if (!s.screenTried) return '先把光屏放到凹透镜另一侧（右边）拖一拖，看看光屏上有没有像'
    if (canRecord(u, s.rows, s.screenTried)) {
      return `点「记录这一组数据」记下 u = ${u.toFixed(1)} cm、|v| = ${Math.abs(im.v).toFixed(1)} cm（${CONCAVE_IMAGE_LABEL}）`
    }
    if (s.rows.length >= 3) return '三组数据已记满'
    return '这个物距已经记过了——拖动蜡烛换一个不同的物距 u 再记录'
  }

  /* ================= 右侧器材台 ================= */
  const s = S_.current
  const inst = s.installed
  const nextPart = PART_ORDER.find(k => !inst[k])
  const uNow = uOf(s)
  const im = imageOf(uNow)
  const recOk = s.phase === 'measure' && canRecord(uNow, s.rows, s.screenTried) && !s.drag
  const sameU = s.rows.some(r => Math.abs(r.u - uNow) < 0.5)

  const phaseColor = { build: '#FFB04A', align: '#FFD166', measure: '#6EC6FF', done: '#7BE495' }[s.phase]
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
      ? `📌 记录这一组（u=${uNow.toFixed(1)}）`
      : `📌 记录这一组数据（u = ${uNow.toFixed(1)} cm）`
  }

  const explore = s.phase === 'measure' || s.phase === 'done'
  const readCards = [
    { label: '物距 u', value: `${uNow.toFixed(1)} cm`, color: AMBER },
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
          <div style={{ fontSize: compact ? 9.5 : 10.2, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8, padding: '5px 8px', lineHeight: 1.5 }}>
            🖱 左边场景里<b>蜡烛、凹透镜、光屏都可以直接左右拖动</b>（完成后也能拖）；拖凹透镜时物距 u 与虚像位置一起变化。
          </div>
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
                    <td style={{ ...BS.td, color: '#2E7D32', fontWeight: 700 }}>{r.v.toFixed(1)}</td>
                    {!compact && <td style={{ ...BS.td, color: '#6A1B9A', fontWeight: 700, fontSize: 9.2, whiteSpace: 'normal', lineHeight: 1.25 }}>{r.label}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {s.phase === 'done' && (
          <div style={BS.conclusion} data-role="conclusion">
            <b style={{ color: '#2E7D32' }}>结论：</b>{CONCAVE_CONCLUSION}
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
    /* 凹透镜缩略图：黑色镜圈 + 中间薄两边厚的玻璃 */
    ctx.fillStyle = '#1A2127'
    ctx.beginPath(); ctx.roundRect(40, 36, 16, 6, 2); ctx.fill()
    ctx.fillRect(46.2, 31, 3.6, 5)
    const rg = ctx.createLinearGradient(38, 4, 58, 36)
    rg.addColorStop(0, '#5B6771'); rg.addColorStop(0.5, '#0E1216'); rg.addColorStop(1, '#3A444D')
    ctx.fillStyle = rg
    ctx.beginPath(); ctx.arc(48, 18, 15, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath()
    ctx.moveTo(41, 6); ctx.lineTo(55, 6)
    ctx.quadraticCurveTo(45, 18, 55, 30); ctx.lineTo(41, 30)
    ctx.quadraticCurveTo(51, 18, 41, 6); ctx.closePath()
    const g = ctx.createLinearGradient(40, 0, 56, 0)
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