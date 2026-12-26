import { useCallback, useEffect, useRef, useState } from 'react'
import InfoDock from '../ui/InfoDock'
import { eventToCanvas } from '../utils/pointerPos'
import { rr, line, hexA, T, clamp, ease, chip, drawButton, softCard } from './labArtKit'
import { drawKnowledgeCard } from '../ui/knowledgeCard'
import { drawPhotoBench, loadBenchPhotos } from './bulbBenchPhoto'
import { BULB, RHEO_MAX as RHEO, A_FS, V_FS, MAX_POINTS, TARGETS, solveDivider, ratioForU, DIV_MAX } from './bulbIVCurveModel.js'

/**
 * BulbIVCurveTab2 — 「自己动手」分压接法实验台（1:1 实拍器材）
 *
 * 台面：学生电源 3 V 跨在滑动变阻器 A（下左）—B（下右）两端 → 分压输出取 上柱 D（杆右端，随滑片）
 *       与 A 柱：D → 电流表 0.6 A → 小灯泡 2.5 V 0.3 A → 回 A；电压表只并在灯两端（外接）。
 * 交互：点开关、拖滑片、📋 记录一点 / ⚡ 一键描八点 / 🧹 清空，右侧数据表 + I–U / R–U 图。
 * 口径（分压）：滑片在 A 端 U = 0.00 V 严格 0；推到 B 端 2.925 V。0 V 起调，与第①页口径一致。
 */

export function defaultTab2State() {
  return {
    rat2: 0,            // 滑片位置：0 = A 端（输出 0 V，合闸前就放这儿）
    closed: false,
    points: [],
    chart: 'iv',        // 'iv' | 'ru'
    cardScroll: 0,
    cardDrag: null,
    dragArea: null,
    needle: { v: 0, a: 0 },
  }
}

function fmtOhm(R) {
  if (!Number.isFinite(R)) return '∞'
  if (R >= 1000) return `${(R / 1000).toFixed(2)} kΩ`
  if (R >= 10) return `${R.toFixed(1)} Ω`
  return `${R.toFixed(2)} Ω`
}

/** 坐标框：返回引脚映射，附带网格与刻度 */
function plotFrame(ctx, r, k, o) {
  const padL = (o.padL || 40) * k
  const padB = (o.padB || 30) * k
  const padT = 16 * k
  const padR = 12 * k
  const x0 = r.x + padL
  const x1 = r.x + r.w - padR
  const y0 = r.y + r.h - padB
  const y1 = r.y + padT
  const X = (u) => x0 + (u / o.xMax) * (x1 - x0)
  const Y = (v) => y0 - (v / o.yMax) * (y0 - y1)

  ctx.save()
  ctx.fillStyle = 'rgba(255,255,255,0.72)'
  rr(ctx, x0, y1, x1 - x0, y0 - y1, 6)
  ctx.fill()
  for (let i = 0; i <= o.xN; i += 1) {
    const u = (o.xMax / o.xN) * i
    line(ctx, X(u), y1, X(u), y0, 'rgba(96,132,104,0.22)', 1)
  }
  for (let i = 0; i <= o.yN; i += 1) {
    const v = (o.yMax / o.yN) * i
    line(ctx, x0, Y(v), x1, Y(v), 'rgba(96,132,104,0.22)', 1)
  }
  line(ctx, x0, y0, x1, y0, '#7C8F98', 1.4)
  line(ctx, x0, y1, x0, y0, '#7C8F98', 1.4)
  for (let i = 0; i <= o.xN; i += 1) {
    const u = (o.xMax / o.xN) * i
    T(ctx, u.toFixed(o.xDec == null ? 1 : o.xDec), X(u), y0 + 12 * k, {
      size: Math.round(8.5 * k), color: '#6B7A83', align: 'center',
    })
  }
  for (let i = 0; i <= o.yN; i += 1) {
    const v = (o.yMax / o.yN) * i
    T(ctx, o.yFmt ? o.yFmt(v) : v.toFixed(1), x0 - 6 * k, Y(v), {
      size: Math.round(8.5 * k), color: '#6B7A83', align: 'right',
    })
  }
  T(ctx, o.xTitle || 'U / V', x1, y0 + 24 * k, {
    size: Math.round(9.5 * k), color: '#4B5A66', align: 'right', bold: true,
  })
  T(ctx, o.yTitle || 'I / A', x0, y1 - 9 * k, {
    size: Math.round(9.5 * k), color: '#4B5A66', align: 'left', bold: true,
  })
  ctx.restore()
  return { X, Y, x0, x1, y0, y1 }
}

function smoothPath(ctx, pts, X, Y, color, lw, alpha = 1) {
  if (pts.length < 2) return
  const p = pts.map((d) => ({ x: X(d.x), y: Y(d.y) }))
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.strokeStyle = color
  ctx.lineWidth = lw
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(p[0].x, p[0].y)
  for (let i = 0; i < p.length - 1; i += 1) {
    const a = p[i]
    const b = p[i + 1]
    ctx.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2)
    if (i === p.length - 2) ctx.quadraticCurveTo(b.x, b.y, b.x, b.y)
  }
  ctx.stroke()
  ctx.restore()
}

export default function BulbIVCurveTab2({ state, compact }) {
  const S = useRef(state)
  const canvasRef = useRef(null)
  const animRef = useRef(null)
  const [, forceUpdate] = useState(0)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const R = {
      canvas,
      ctx: canvas.getContext('2d'),
      W: 0,
      H: 0,
      resize() {
        const w = canvas.clientWidth || 1
        const h = canvas.clientHeight || 1
        canvas.width = Math.round(w * devicePixelRatio)
        canvas.height = Math.round(h * devicePixelRatio)
        this.ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0)
        this.W = w
        this.H = h
      },
    }
    R.resize()
    canvas._R = R
    loadBenchPhotos()
    const loop = () => {
      const cw = canvas.clientWidth || 1
      const chh = canvas.clientHeight || 1
      if (cw !== R.W || chh !== R.H) R.resize()
      animRef.current = requestAnimationFrame(loop)
      render(R)
    }
    animRef.current = requestAnimationFrame(loop)
    const onResize = () => R.resize()
    window.addEventListener('resize', onResize)
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current)
      window.removeEventListener('resize', onResize)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function render(R) {
    const ctx = R.ctx
    const W = R.W
    const H = R.H
    ctx.clearRect(0, 0, W, H)
    const bg = ctx.createLinearGradient(0, 0, W * 0.4, H)
    bg.addColorStop(0, '#FFFCF5')
    bg.addColorStop(0.5, '#FDF5E8')
    bg.addColorStop(1, '#FAECDA')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, W, H)
    canvasRef.current._clickAreas = []
    canvasRef.current._cardBox = null
    renderLab(ctx, W, H)
  }

  function area(a) {
    canvasRef.current._clickAreas.push(a)
  }

  function layout(W, H) {
    const cm = W < 980 || H < 540
    const RAIL = 46
    const panelW = cm ? 0 : Math.max(318, Math.min(W * 0.30, 460))
    const panel = cm ? null : { x: W - 12 - RAIL - panelW, y: 12, w: panelW, h: H - 24 }
    const stage = { x: 12, y: 10, w: cm ? W - 24 : panel.x - 24, h: H - 20 }
    const k = Math.max(0.62, Math.min(1.28, Math.min(stage.w / 1040, stage.h / 760)))
    return { compact: cm, panel, board: stage, k }
  }

  function renderLab(ctx, W, H) {
    const s = S.current
    const lay = layout(W, H)
    const b = lay.board
    const k = lay.k
    ctx.save()
    ctx.shadowColor = 'rgba(86,108,90,0.16)'
    ctx.shadowBlur = 18
    ctx.shadowOffsetY = 6
    ctx.fillStyle = '#EDF3EC'
    rr(ctx, b.x, b.y, b.w, b.h, 18)
    ctx.fill()
    ctx.restore()
    ctx.strokeStyle = '#D7E2D6'
    ctx.lineWidth = 1
    rr(ctx, b.x, b.y, b.w, b.h, 18)
    ctx.stroke()

    const pad = 14
    T(ctx, '分压接法 · 电流表外接', b.x + pad, b.y + 16 * k, {
      size: Math.round(12 * k), bold: true, color: '#25313A',
    })
    T(ctx, `滑变 ${RHEO} Ω 三端：A·B 两下柱接电源，输出取上柱 D + A 柱；滑片往右 → 取出电压变大 → 灯变亮`,
      b.x + pad + 150 * k, b.y + 16 * k, { size: Math.round(10 * k), color: '#6B7A83' })

    const dpw = lay.compact ? 0 : Math.min(330, b.w * 0.31)
    const dp = dpw
      ? { x: b.x + b.w - pad - dpw, y: b.y + 30 * k, w: dpw, h: b.h - 42 * k }
      : null
    const circ = {
      x: b.x + pad,
      y: b.y + 30 * k,
      w: b.w - pad * 2 - (dp ? dpw + 16 : 0),
      h: b.h - 42 * k,
    }

    const calc = solveDivider(s.rat2, s.closed)
    drawBench(ctx, circ, s, calc, k)

    if (dp) drawDataPanel(ctx, dp, s, calc, k)
    else {
      T(ctx, s.closed
        ? `U = ${calc.U.toFixed(2)} V · I = ${calc.I.toFixed(3)} A · R = ${fmtOhm(calc.R)} · 已记 ${s.points.length} 点`
        : '开关断开：先闭合开关，再拖滑片测 U、I',
      circ.x, circ.y + circ.h - 4 * k, {
        size: Math.round(10.5 * k), bold: true,
        color: s.closed ? '#25313A' : '#8A9AA4',
      })
    }

    /* 右侧知识卡（Tab2 冻结：原样保留 8 栏） */
    if (lay.panel) {
      const out = drawKnowledgeCard(ctx, lay.panel, buildLabSections(s, calc), {
        title: '🧪 测量怎么做',
        scroll: s.cardScroll,
        tip: (c2, tx, ty) => {
          c2.fillStyle = '#B08954'
          c2.font = '11.5px "Microsoft YaHei", sans-serif'
          c2.textAlign = 'left'
          c2.textBaseline = 'middle'
          c2.fillText(s.closed
            ? `U = ${calc.U.toFixed(2)} V · I = ${calc.I.toFixed(3)} A · R = ${fmtOhm(calc.R)}`
            : '开关断开：先点开关闭合回路',
          tx, ty + 10)
        },
      })
      canvasRef.current._cardBox = out
        ? { x: lay.panel.x, y: lay.panel.y + 2, w: lay.panel.w, h: out.cardH, maxScroll: out.maxScroll, scroll: out.scroll }
        : null
    } else if (canvasRef.current) {
      canvasRef.current._cardBox = null
    }
  }

  function drawBench(ctx, c, s, calc, k) {
    const L = drawPhotoBench(ctx, c, s, calc, k, {
      ratio: s.rat2,
      vFrac: ease(s, 'v', s.closed ? calc.U / V_FS : 0),
      aFrac: ease(s, 'a', s.closed ? calc.I / A_FS : 0),
    })

    // 控件区压在电流表正下方（滑变上方那条空档），宽度固定，别顶到右边的开关
    const fxw = Math.min(300 * k, c.w * 0.36)
    const fx0 = clamp(L.a.x + L.a.w / 2 - fxw / 2, L.v.x + L.v.w + 22 * k, c.x + c.w - fxw - 24 * k)
    const fx1 = fx0 + fxw
    // 手机横屏时电流表到开关之间只有一条窄缝：控件区缩成「标题 + 一行状态 + 步骤」，
    // 不再画区间条和两行提示，免得压到开关、滑变上
    const yTop = L.a.y + L.a.h
    const compactBlk = L.sw.y - yTop < 150 * k
    // 紧凑档标题只下移 16k 时，电流表下沿那条走线（③④ 走 yAm）会压到标题字上，
    // 这里按「电流表下沿 → 闸刀上沿」的余量把标题再往下让一截（最多 26k，仍留 8k 以上空隙）
    const gapBlk = (L.sw.y - yTop) / k
    const y0 = yTop + (compactBlk ? clamp(gapBlk * 0.26, 15, 26) * k : 40 * k)
    const barY = y0 + 22 * k
    const barH = 15 * k
    T(ctx, `滑变 ${RHEO} Ω · 分压输出（A→P 越长，取出的 U 越大）`, fx0, y0, {
      size: Math.round(10.5 * k), bold: true, color: '#25313A',
    })
    if (!compactBlk) {
      ctx.fillStyle = '#E9EFF2'
      rr(ctx, fx0, barY, fx1 - fx0, barH, 7)
      ctx.fill()
      const xi = fx0 + clamp(s.rat2, 0, 1) * (fx1 - fx0)
      ctx.fillStyle = hexA('#15803D', 0.3)
      rr(ctx, fx0, barY, Math.max(8 * k, xi - fx0), barH, 7)
      ctx.fill()
      ctx.fillStyle = '#1565C0'
      ctx.beginPath()
      ctx.moveTo(xi, barY - 3 * k)
      ctx.lineTo(xi - 5 * k, barY - 10 * k)
      ctx.lineTo(xi + 5 * k, barY - 10 * k)
      ctx.closePath()
      ctx.fill()
      line(ctx, xi, barY - 2 * k, xi, barY + barH + 2 * k, '#1565C0', 2 * k)
      T(ctx, 'A 端　U = 0 V', fx0, barY + barH + 12 * k, { size: Math.round(8.5 * k), color: '#6B7A83' })
      T(ctx, `B 端　U = ${DIV_MAX.U.toFixed(2)} V`, fx1, barY + barH + 12 * k, {
        size: Math.round(8.5 * k), color: '#6B7A83', align: 'right',
      })
    }
    const coldRisk = s.closed && s.points.length === 0 && calc.U > 1.6
    const yLine = compactBlk ? y0 + 14 * k : barY + barH + 30 * k
    const yLine2 = compactBlk ? 0 : barY + barH + 44 * k
    if (s.closed && s.rat2 < 0.02) {
      T(ctx, compactBlk ? '滑片在 A 端：灯端 0.00 V，拖滑片 0 V 起调' : '滑片在 A 端：灯端 0.00 V（合闸前就该放这儿，最安全）', fx0, yLine, {
        size: Math.round(9 * k), color: '#1565C0', bold: true,
      })
      if (!compactBlk) {
        T(ctx, '慢慢往右拖：A→P 段变长，取出的电压一点点升高', fx0, yLine2, {
          size: Math.round(9 * k), color: '#4B5A66',
        })
      }
    } else if (s.closed && calc.U > BULB.Ur * 1.1) {
      T(ctx, `⚠ 灯端 ${calc.U.toFixed(2)} V：已超额定 ${BULB.Ur} V`, fx0, yLine,
        { size: Math.round(9 * k), color: '#C62828', bold: true })
      if (!compactBlk) {
        T(ctx, '往左退一点（A→P 变短），别把灯丝烧了', fx0, yLine2,
          { size: Math.round(9 * k), color: '#C62828' })
      }
    } else {
      T(ctx, `A→P 段 ${(clamp(s.rat2, 0, 1) * 100).toFixed(0)}% → 灯端 ${calc.U.toFixed(2)} V`,
        fx0, yLine, { size: Math.round(9 * k), color: '#4B5A66', bold: s.closed })
      if (!compactBlk) {
        T(ctx, s.closed ? '灯丝一热电阻就变大，电压以表读数为准' : '开关断开：先接线，再闭合',
          fx0, yLine2, { size: Math.round(9 * k), color: '#6B7A83' })
      }
    }
    const pills = ['① 合开关', '② 拖滑片', '③ 记录一点']
    const pillW = (fx1 - fx0 - 12 * k) / 3
    const pillY = compactBlk ? yLine + 8 * k : barY + barH + 58 * k
    pills.forEach((t, i) => {
      chip(ctx, fx0 + i * (pillW + 6 * k), pillY, pillW, 22 * k, t, '#1565C0', k)
    })

    const stY = c.y + c.h - 56 * k
    const stW = Math.min(124 * k, c.w * 0.20)
    const stText = calc.U > BULB.Ur * 1.1
      ? '已超额定 2.5 V'
      : coldRisk ? '⚠ 冷态上高压'
        : s.closed ? (s.rat2 < 0.02 ? '0 V 起点' : '正在测量') : '开关断开'
    const sts = [
      { t: `U ${calc.U.toFixed(2)} V`, c: '#4B5A66' },
      { t: `I ${calc.I.toFixed(3)} A`, c: '#B3261E' },
      { t: `R ${fmtOhm(calc.R)}`, c: '#15803D' },
      { t: stText, c: calc.U > BULB.Ur * 1.1 || coldRisk ? '#C62828' : s.closed && calc.U < 0.02 ? '#1565C0' : '#8A9AA4' },
    ]
    sts.forEach((it, i) => {
      chip(ctx, c.x + i * (stW + 6 * k), stY, stW, 26 * k, it.t, it.c, k)
    })

    const btnY = c.y + c.h - 34 * k
    const btnH = 28 * k
    const defs = [
      { t: '📋 记录一点', w: 100 * k, color: '#15803D', fn: recordPoint },
      { t: '⚡ 一键描八点', w: 118 * k, color: '#1565C0', fn: autoEight },
      { t: '🧹 清空', w: 74 * k, color: '#8A9AA4', fn: () => { S.current.points = []; forceUpdate((n) => n + 1) } },
    ]
    let tot = 0
    defs.forEach((d) => { tot += d.w + 8 * k })
    let bx = c.x + c.w - tot + 8 * k
    defs.forEach((d) => {
      drawButton(ctx, bx, btnY, d.w, btnH, d.t, d.color, true, k)
      area({ x: bx, y: btnY, w: d.w, h: btnH, onClick: d.fn })
      bx += d.w + 8 * k
    })

    benchHits(L, k, false)
  }

  function recordPoint() {
    const s = S.current
    if (!s.closed) return
    const c = solveDivider(s.rat2, true)
    if (c.U < 0.03) return
    const keep = s.points.filter((p) => Math.abs(p.U - c.U) > 0.02)
    s.points = [...keep, { U: c.U, I: c.I, R: c.R }].sort((p, q) => p.U - q.U).slice(-MAX_POINTS)
    forceUpdate((n) => n + 1)
  }

  function autoEight() {
    const s = S.current
    s.closed = true
    const pts = []
    let lastPos = s.rat2
    for (const target of TARGETS) {
      const r = ratioForU(target)
      const c = solveDivider(r, true)
      if (c.U > 0.03) pts.push({ U: c.U, I: c.I, R: c.R })
      lastPos = r
    }
    s.points = pts.sort((p, q) => p.U - q.U).slice(-MAX_POINTS)
    s.rat2 = lastPos
    forceUpdate((n) => n + 1)
  }

  function benchHits(L, k, demo) {
    const sw = L.sw
    area({
      x: sw.x - 3 * k, y: sw.y - 3 * k, w: sw.w + 6 * k, h: sw.h + 8 * k,
      onClick: () => { S.current.closed = !S.current.closed; forceUpdate((n) => n + 1) },
    })
    const x0 = L.rh.x + (34 / 190) * L.rh.w
    const x1 = L.rh.x + (158 / 190) * L.rh.w
    area({
      x: x0 - 9 * k, y: L.rh.y + L.rh.h * 0.02, w: x1 - x0 + 18 * k, h: L.rh.h * 0.80,
      onDrag: (mx) => {
        if (demo) S.current.demo = -1
        S.current.rat2 = clamp((mx - x0) / (x1 - x0), 0, 1)
        forceUpdate((n) => n + 1)
      },
    })
  }

  function drawDataPanel(ctx, r, s, calc, k) {
    ctx.save()
    ctx.shadowColor = 'rgba(74,94,84,0.12)'
    ctx.shadowBlur = 14
    ctx.shadowOffsetY = 4
    ctx.fillStyle = '#FFFFFF'
    rr(ctx, r.x, r.y, r.w, r.h, 12)
    ctx.fill()
    ctx.restore()
    ctx.strokeStyle = '#DFE7EC'
    ctx.lineWidth = 1
    rr(ctx, r.x, r.y, r.w, r.h, 12)
    ctx.stroke()

    const px = r.x + 14
    const pw = r.w - 28
    let y = r.y + 22
    T(ctx, '📋 数据记录', px, y, { size: Math.round(12.5 * k), bold: true, color: '#25313A' })
    T(ctx, `${s.points.length} 点 · 目标 ${TARGETS.length} 点`, px + pw, y, {
      size: Math.round(10 * k), color: '#7A8790', align: 'right',
    })
    y += 20
    T(ctx, `小灯泡 ${BULB.Ur} V ${BULB.Ir} A · 分压接法 · 电流表外接`, px, y, {
      size: Math.round(9.5 * k), color: '#6B7A83',
    })
    y += 22

    const col = [px, px + pw * 0.40, px + pw * 0.72, px + pw]
    ctx.fillStyle = '#F4F8FA'
    rr(ctx, px - 4, y - 10, pw + 8, 22, 6)
    ctx.fill()
    T(ctx, 'U / V', col[0] + 4, y + 1, { size: Math.round(9.5 * k), color: '#7A8790', bold: true })
    T(ctx, 'I / A', col[1], y + 1, { size: Math.round(9.5 * k), color: '#7A8790', bold: true, align: 'right' })
    T(ctx, 'R / Ω', col[2], y + 1, { size: Math.round(9.5 * k), color: '#7A8790', bold: true, align: 'right' })
    y += 24

    const shown = s.points.slice(-9)
    if (!shown.length) {
      T(ctx, s.closed ? '拖滑片到某一电压 → 点「记录一点」' : '先闭合开关，再拖滑片取读数', px + 4, y + 8, {
        size: Math.round(10 * k), color: '#9AA7AF',
      })
      y += 30
    } else {
      shown.forEach((p) => {
        T(ctx, p.U.toFixed(2), col[0] + 4, y, { size: Math.round(10 * k), color: '#4B5A66', mono: true })
        T(ctx, p.I.toFixed(3), col[1], y, { size: Math.round(10 * k), color: '#25313A', mono: true, align: 'right' })
        T(ctx, p.R.toFixed(1), col[2], y, { size: Math.round(10 * k), color: '#15803D', mono: true, align: 'right' })
        y += 20
      })
      y += 4
    }

    const pillW = 66 * k
    const pillH = 24 * k
    const modes = [
      { id: 'iv', t: 'I–U 图', c: '#1565C0' },
      { id: 'ru', t: 'R–U 图', c: '#15803D' },
    ]
    modes.forEach((m, i) => {
      const on = s.chart === m.id
      const mx = px + i * (pillW + 6 * k)
      ctx.save()
      ctx.fillStyle = on ? m.c : 'rgba(255,255,255,0.92)'
      rr(ctx, mx, y, pillW, pillH, pillH / 2)
      ctx.fill()
      ctx.strokeStyle = on ? m.c : '#D2DDE4'
      ctx.lineWidth = 1
      rr(ctx, mx, y, pillW, pillH, pillH / 2)
      ctx.stroke()
      T(ctx, m.t, mx + pillW / 2, y + pillH / 2 + 1, {
        size: Math.round(10 * k), bold: true, align: 'center', color: on ? '#fff' : '#556876',
      })
      ctx.restore()
      area({ x: mx, y, w: pillW, h: pillH, onClick: () => { S.current.chart = m.id; forceUpdate((n) => n + 1) } })
    })
    T(ctx, s.chart === 'iv' ? '看 I 涨得越来越慢' : '看 R 一路变大', px + 2 * (pillW + 6 * k) + 4 * k, y + pillH / 2, {
      size: Math.round(9 * k), color: '#8A9AA4',
    })
    y += pillH + 12 * k

    const noteH = 96 * k
    const chartH = Math.max(130 * k, r.y + r.h - 16 - noteH - y)
    const chart = { x: px, y, w: pw, h: chartH }
    if (s.chart === 'iv') {
      const base = plotFrame(ctx, chart, k, { xMax: 3, yMax: 0.4, xN: 6, yN: 4 })
      const pts = s.points.map((p) => ({ x: p.U, y: p.I }))
      if (pts.length >= 2) {
        const last = pts[pts.length - 1]
        ctx.save()
        ctx.setLineDash([4 * k, 4 * k])
        ctx.beginPath()
        ctx.moveTo(base.X(0), base.Y(0))
        ctx.lineTo(base.X(last.x), base.Y(last.y))
        ctx.strokeStyle = 'rgba(21,101,192,0.55)'
        ctx.lineWidth = 1.3 * k
        ctx.stroke()
        ctx.restore()
        T(ctx, `斜率 = 1/R = ${(last.y / last.x).toFixed(2)}`, base.X(last.x * 0.60), base.Y(last.y * 0.60) - 7 * k, {
          size: Math.round(8 * k), color: '#1565C0', align: 'right',
        })
      }
      if (pts.length >= 2) smoothPath(ctx, pts, base.X, base.Y, '#1E6FD0', 2 * k)
      pts.forEach((p) => {
        ctx.fillStyle = '#C62828'
        ctx.beginPath()
        ctx.arc(base.X(p.x), base.Y(p.y), 3.2 * k, 0, Math.PI * 2)
        ctx.fill()
      })
      if (s.closed && calc.U > 0.03) {
        ctx.strokeStyle = '#EF6C00'
        ctx.lineWidth = 1.6 * k
        ctx.beginPath()
        ctx.arc(base.X(calc.U), base.Y(calc.I), 5.2 * k, 0, Math.PI * 2)
        ctx.stroke()
      }
      if (!pts.length) {
        T(ctx, '还没有记录点', chart.x + chart.w / 2, chart.y + chart.h / 2 - 8 * k, {
          size: Math.round(10.5 * k), color: '#B6C2CA', align: 'center', bold: true,
        })
        T(ctx, '闭合开关 → 拖滑片 → 记录', chart.x + chart.w / 2, chart.y + chart.h / 2 + 10 * k, {
          size: Math.round(9.5 * k), color: '#C3CDD3', align: 'center',
        })
      } else {
        T(ctx, '红点＝已记录 · 橙圈＝当前读数', chart.x + 6 * k, chart.y + chart.h - 8 * k, {
          size: Math.round(8.5 * k), color: '#8A9AA4',
        })
      }
    } else {
      const base = plotFrame(ctx, chart, k, {
        xMax: 3, yMax: 9, xN: 6, yN: 9, yTitle: 'R / Ω', yFmt: (v) => v.toFixed(0),
      })
      const pts = s.points.map((p) => ({ x: p.U, y: p.R }))
      if (pts.length >= 2) smoothPath(ctx, pts, base.X, base.Y, '#15803D', 2 * k)
      pts.forEach((p) => {
        ctx.fillStyle = '#15803D'
        ctx.beginPath()
        ctx.arc(base.X(p.x), base.Y(p.y), 3.2 * k, 0, Math.PI * 2)
        ctx.fill()
        T(ctx, p.y.toFixed(1), base.X(p.x), base.Y(p.y) - 10 * k, {
          size: Math.round(8 * k), color: '#15803D', align: 'center',
        })
      })
      if (!pts.length) {
        T(ctx, '切到 I–U 先记几个点，再回来看 R', chart.x + chart.w / 2, chart.y + chart.h / 2, {
          size: Math.round(10 * k), color: '#B6C2CA', align: 'center',
        })
      }
    }
    y += chartH + 10 * k

    const hintH = Math.min(noteH, r.y + r.h - 14 - y)
    if (hintH > 40) {
      softCard(ctx, px, y, pw, hintH, '#FBF8F2', '#EADFC8')
      const lines = s.points.length >= 4
        ? [
          `最低 ${s.points[0].U.toFixed(2)} V 时 R = ${fmtOhm(s.points[0].R)}`,
          `最高 ${s.points[s.points.length - 1].U.toFixed(2)} V 时 R = ${fmtOhm(s.points[s.points.length - 1].R)}`,
          'R 一路上扬 → 灯丝温度升高 → 曲线向下弯',
        ]
        : [
          '取 8 点左右，从 0.2 V 铺到 2.3 V',
          '每点记 (U, I)，R = U/I 顺手算出来',
          '曲线上每点的斜率就是该处的 1/R',
        ]
      const useN = Math.min(3, Math.floor((hintH - 24) / 16))
      lines.slice(0, useN).forEach((t, i) => {
        T(ctx, `· ${t}`, px + 12, y + 24 + i * 16, { size: Math.round(9.5 * k), color: '#5B6B5F' })
      })
    }
  }

  /* ==================== 知识卡（Tab2 冻结：原文照搬） ==================== */
  function buildLabSections(s, calc) {
    return [
      {
        t: '当前读数', c: '#1565C0',
        items: [
          [['电压表 U = '], [`${calc.U.toFixed(2)} V`, '#C2410C', 1], ['（并在灯两端），电流表 I = '], [`${calc.I.toFixed(3)} A`, '#C2410C', 1], ['。']],
          [['灯泡功率 P = UI = '], [`${calc.P.toFixed(2)} W`, '#15803D', 1], ['，实测 '], [`R = ${fmtOhm(calc.R)}`, '#15803D', 1], ['。']],
          [['滑片在 '], [`${(clamp(s.rat2, 0, 1) * 100).toFixed(0)}%`, '#4B5A66', 1], [' 处：A→P 段取出 '], [`${calc.U.toFixed(2)} V`, '#4B5A66', 1], ['，越往右取出的电压越高、灯越亮。']],
        ],
      },
      {
        t: '接线（分压 + 外接）', c: '#15803D',
        items: [
          [['电源跨在滑变的'], ['两个下柱 A、B', '#15803D', 1], ['上（A 下左、B 下右，串开关），整根电阻丝通流。']],
          [['输出取'], ['上柱 D + A 柱', '#15803D', 1], ['：D 经滑片接到电流表 0.6 A 柱，灯串好后回 A 柱。']],
          [['灯泡串电流表后回到 A 柱；电压表'], ['直接并在灯泡两端', '#15803D', 1], ['。']],
          [['滑片先拧到'], ['A 端（输出 0 V）', '#DC2626', 1], ['再闭合开关——分压接法合闸瞬间最安全。']],
        ],
      },
      {
        t: '怎么测、怎么记', c: '#C98A12',
        items: [
          [['滑片放 A 端（0 V）合闸，然后'], ['往右慢慢拖：取出电压从 0 往上加', '#C2410C', 1], ['。']],
          [['课本做法：电压每升 '], ['0.5 V', '#DC2626', 1], [' 读一次（0.5 / 1.0 / … / 2.5 V），低压段再补 0.2、0.3 V 两点。']],
          [['本台子取 8 点：0.2 / 0.5 / … / 2.3 V（分压能从 0 V 起调，0.2 V 以下是灯几乎不亮，不必记）。']],
          [['电压读 0.01 V、电流读 0.001 A，R = U/I 一并写下；接近额定时动作要快。']],
        ],
      },
      {
        t: '图怎么读', c: '#C2410C',
        items: [
          [['I–U 图：曲线'], ['向下弯', '#DC2626', 1], ['，斜率 = 1/R 逐点变小 → 说明 R 在变大。']],
          [['R–U 图：一条'], ['明显上扬', '#15803D', 1], ['的曲线，从 1 点几欧一直涨到 8 欧以上。']],
          [['同一组数据换纵轴就能互相印证：不是仪器坏了，是灯丝真的变了。']],
        ],
      },
      {
        t: '保护灯泡', c: '#DC2626',
        items: [
          [['电压别超额定太多：短时可超 '], ['10%~20%', '#DC2626', 1], ['（2.5 V 的灯最多约 2.75~3 V），长时间超压灯丝会烧断。']],
          [['必须从低压往上加：冷态 R 只有 1.2 Ω，直接上 2.5 V 瞬间电流可达 2 A。']],
        ],
      },
      {
        t: '误差从哪来', c: '#B3261E',
        items: [
          [['电压表分流：I 读数 = I灯 + I_V，比真实灯丝电流略大 → '], ['R 算偏小', '#DC2626', 1], ['。']],
          [['按内阻算，外接时 I 偏大约 0.3%，属于'], ['系统误差', '#B3261E', 1], ['。']],
          [['仪器精度、读数估位、作图不准 → '], ['偶然误差', '#B3261E', 1], ['，多测几点取平滑曲线。']],
          [['灯座接触电阻、导线电阻在低电压段占比大，曲线起点可能不过原点。']],
        ],
      },
      {
        t: '合格数据长什么样', c: '#7C3AED',
        items: [
          [['8 个点大致落在一条光滑下弯的曲线上，不出现折点或回勾。']],
          [['0.2 V 附近 I 约 0.13 A，2.3 V 附近 I 约 0.30 A。']],
          [['R 单调递增，没有忽大忽小 —— 有跳变多半是接触不良。']],
        ],
      },
    ]
  }

  /* ==================== 交互（点开关 / 拖滑片 / 知识卡滚动） ==================== */
  const getPos = (e) => eventToCanvas(canvasRef.current, e)

  const handleMouseDown = useCallback((e) => {
    if (e.button !== 0) return
    const { x, y } = getPos(e)
    const box = canvasRef.current._cardBox
    if (box && box.maxScroll > 0 && x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h) {
      S.current.cardDrag = { y0: y, s0: S.current.cardScroll }
      return
    }
    for (const a of canvasRef.current._clickAreas) {
      if (x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h) {
        S.current.dragArea = a.onDrag ? a : null
        a.onClick?.(x, y)
        return
      }
    }
  }, [])

  const handleMouseMove = useCallback((e) => {
    const { x, y } = getPos(e)
    const s = S.current
    if (s.cardDrag) {
      const box = canvasRef.current._cardBox
      const b = s.cardDrag
      s.cardScroll = Math.max(0, Math.min(box?.maxScroll || 0, b.s0 - (y - b.y0)))
      forceUpdate((n) => n + 1)
      return
    }
    if (s.dragArea) {
      s.dragArea.onDrag(x)
      return
    }
    const areas = canvasRef.current._clickAreas
    let hit = null
    for (const a of areas) {
      if (x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h) { hit = a; break }
    }
    const cv = canvasRef.current
    if (cv) cv.style.cursor = hit ? (hit.onDrag ? 'ew-resize' : 'pointer') : 'default'
  }, [])

  const handleMouseUp = useCallback(() => {
    S.current.dragArea = null
    S.current.cardDrag = null
  }, [])

  const handleWheel = useCallback((e) => {
    const box = canvasRef.current?._cardBox
    if (!box || !box.maxScroll) return
    const { x, y } = getPos(e)
    if (x < box.x || x > box.x + box.w || y < box.y || y > box.y + box.h) return
    S.current.cardScroll = Math.max(0, Math.min(box.maxScroll, S.current.cardScroll + e.deltaY))
    forceUpdate((n) => n + 1)
  }, [])

  return (
    <div style={{ display: 'flex', flexDirection: 'row', flex: 1, minHeight: 0, width: '100%' }}>
      <canvas
        ref={canvasRef}
        className="canvas-fill"
        style={{ width: '100%', flex: 1, minHeight: 0, display: 'block', touchAction: 'none' }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
      />
      <InfoDock
        purpose="按分压接法（滑变 A·B 两下柱接电源，输出取上柱 D 与 A）接好台子，从 0 V 起拖动滑片逐点读出 (U, I)，记录 8 组数据，描出小灯泡的 I–U 曲线并解释它为什么向下弯。"
        steps={[
          '合开关前把滑片放到 A 端（输出 0 V），再往右拖滑片逐步加压',
          '读电压表、电流表，点「记录一点」；或点「一键描八点」',
          '在右侧看 I–U 曲线与 R–U 曲线，说明 R 为什么越来越大',
        ]}
        hint={`分压台：滑片从 A 端 0.00 V 拖到 B 端 ${DIV_MAX.U.toFixed(2)} V；${compact ? '电流表外接误差约 0.3%' : '电流表外接误差约 0.3%（内接要 1.2%），所以选外接。'}`}
      />
    </div>
  )
}