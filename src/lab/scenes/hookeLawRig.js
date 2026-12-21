/**
 * hookeLawRig.js — 探究胡克定律（增强版）Tab1 步骤③ 与 Tab2 graph 阶段共用的 F-x 坐标纸
 *
 * 与 springForceRig.drawSfGraph 同一套坐标纸外观（白纸、12 cm × 3.0 N、34 px/cm、72 px/N），
 * 增强点：
 *   · 支持多条图线（单弹簧 vs 双弹簧并联）同图对比，各自配色 + 左上图例
 *   · 拟合直线带截距（F = slope·x + intercept），斜率三角形按 slope 自适应取整厘米底边
 *   · 右侧结果卡可自定义（拟合斜率 k̂ / 截距 / R² / 结论），纸面较窄时自动省略
 */
import { txt, rr, card, MONO } from './densityRig'

export const HL_XCM = 12
export const HL_YMAX = 3.0

/** 坐标系映射（frame 自适应：XU = min(34, (w − 104) / 12) px/cm；FU = 72·XU/34 px/N） */
export function hlScale(frame, showCards) {
  const ox = frame.x + 88
  const bottomPad = showCards === false ? 44 : 78
  const oy = frame.y + frame.h - bottomPad
  const XU = Math.min(34, (frame.w - 104) / HL_XCM)
  const FU = 72 * (XU / 34)
  return { ox, oy, XU, FU, px: (cm) => ox + cm * XU, py: (F) => oy - F * FU }
}

/** 斜率三角形的底边（单位 cm）：保证竖直边 ΔF = slope·dx/100 ≤ 2.0 N、且整体落在坐标纸内 */
export function triBase(k) {
  if (k <= 30) return { dx: 4, x1: 4 }
  if (k <= 60) return { dx: 2, x1: 2 }
  return { dx: 2, x1: 0.5 }
}

/**
 * o = {
 *   frame: {x,y,w,h}（默认全幅 688×392）,
 *   p: 0..1 总进度（默认 1）；ns 条图线均分进度，每条：0..0.5 描点 → 0.5..0.82 连线 → 0.82..1 斜率三角形,
 *   series: [{ rows:[{x(cm),F}], slope(N/m), intercept(N), color, name }],
 *   showCards: true 时在右侧画 cards（frame 足够宽才画）,
 *   cards: [{ fill, stroke, title, titleColor, big, bigColor, sub, lines: [{ text, color, mono }] }],
 *   valueLabels: 单图线时在点旁标数值（默认 true）
 * }
 */
export function drawHlGraph(ctx, o = {}) {
  const frame = o.frame || { x: -344, y: -184, w: 688, h: 392 }
  const p = o.p != null ? Math.max(0, Math.min(1, o.p)) : 1
  const series = (o.series || []).filter((s) => s && s.rows && s.rows.length)
  const showCards = o.showCards !== false
  card(ctx, frame.x, frame.y, frame.w, frame.h, { r: 12, fill: 'rgba(255,255,255,0.97)', stroke: '#CFD8DC', lw: 1.3 })
  const { px, py, XU } = hlScale(frame, showCards)

  // 网格（1 cm × 0.5 N）
  ctx.save()
  ctx.strokeStyle = '#E3EBF2'
  ctx.lineWidth = 1
  for (let c = 1; c <= HL_XCM; c += 1) {
    ctx.beginPath(); ctx.moveTo(px(c), py(0)); ctx.lineTo(px(c), py(HL_YMAX)); ctx.stroke()
  }
  for (let f = 0; f <= HL_YMAX + 1e-9; f += 0.5) {
    ctx.beginPath(); ctx.moveTo(px(0), py(f)); ctx.lineTo(px(HL_XCM), py(f)); ctx.stroke()
  }
  ctx.restore()

  // 坐标轴 + 箭头
  ctx.save()
  ctx.strokeStyle = '#37474F'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(px(0), py(0)); ctx.lineTo(px(HL_XCM) + 16, py(0))
  ctx.moveTo(px(0), py(0)); ctx.lineTo(px(0), py(HL_YMAX) - 18)
  ctx.stroke()
  ctx.fillStyle = '#37474F'
  ctx.beginPath()
  ctx.moveTo(px(HL_XCM) + 20, py(0)); ctx.lineTo(px(HL_XCM) + 12, py(0) - 4); ctx.lineTo(px(HL_XCM) + 12, py(0) + 4); ctx.closePath(); ctx.fill()
  ctx.beginPath()
  ctx.moveTo(px(0), py(HL_YMAX) - 22); ctx.lineTo(px(0) - 4, py(HL_YMAX) - 14); ctx.lineTo(px(0) + 4, py(HL_YMAX) - 14); ctx.closePath(); ctx.fill()
  ctx.restore()

  // 刻度文字
  for (let c = 2; c <= HL_XCM; c += 2) {
    txt(ctx, String(c), px(c), py(0) + 11, { color: '#455A64', fs: 9, weight: 700, align: 'center', font: MONO })
    ctx.beginPath(); ctx.moveTo(px(c), py(0)); ctx.lineTo(px(c), py(0) + 4); ctx.strokeStyle = '#37474F'; ctx.lineWidth = 1.2; ctx.stroke()
  }
  for (let f = 0.5; f <= HL_YMAX + 1e-9; f += 0.5) {
    txt(ctx, f.toFixed(1), px(0) - 7, py(f), { color: '#455A64', fs: 9, weight: 700, align: 'right', font: MONO })
    ctx.beginPath(); ctx.moveTo(px(0) - 4, py(f)); ctx.lineTo(px(0), py(f)); ctx.strokeStyle = '#37474F'; ctx.lineWidth = 1.2; ctx.stroke()
  }
  txt(ctx, '0', px(0) - 7, py(0) + 11, { color: '#455A64', fs: 9, weight: 700, align: 'right', font: MONO })
  txt(ctx, 'x / cm', px(HL_XCM) + 8, py(0) + 24, { color: '#1565C0', fs: 10.2, weight: 800, align: 'right' })
  txt(ctx, 'F / N', px(0) - 30, py(HL_YMAX) - 26, { color: '#1565C0', fs: 10.2, weight: 800 })

  // 图例（多条图线时画在坐标区左上空白处）
  if (series.length > 1) {
    const lx = px(0) + 10
    let ly = frame.y + 16
    series.forEach((s) => {
      ctx.save()
      ctx.strokeStyle = s.color || '#E65100'
      ctx.lineWidth = 2.6
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(lx, ly + 6)
      ctx.lineTo(lx + 16, ly + 6)
      ctx.stroke()
      ctx.restore()
      txt(ctx, s.name || '', lx + 22, ly + 6, { color: s.color || '#E65100', fs: 8.8, weight: 800 })
      ly += 15
    })
  }

  const ns = Math.max(1, series.length)
  const span = 1 / ns
  series.forEach((s, si) => {
    const u = Math.max(0, Math.min(1, (p - si * span) / span))
    if (u <= 0) return
    const color = s.color || '#E65100'
    const rows = [...s.rows].sort((a, b) => a.x - b.x)
    const n = rows.length
    // ① 描点（u 0..0.5）
    const up = Math.min(1, u / 0.5)
    rows.forEach((r, i) => {
      const th = n <= 1 ? 0 : (i / n) * 0.5
      if (up <= th) return
      const x = px(r.x)
      const y = py(r.F)
      ctx.beginPath()
      ctx.arc(x, y, 4.6, 0, Math.PI * 2)
      ctx.fillStyle = '#1565C0'
      ctx.fill()
      ctx.strokeStyle = '#fff'
      ctx.lineWidth = 1.2
      ctx.stroke()
      if (o.valueLabels !== false && ns === 1) {
        txt(ctx, `${r.x.toFixed(1)}, ${r.F.toFixed(1)}`, x + 7, y + 10, { color: '#1565C0', fs: 7.8, weight: 700, font: MONO })
      }
    })
    // ② 连线（带截距）：u 0.5..0.82
    const slope = s.slope
    const ic = s.intercept || 0
    if (u > 0.5 && slope != null && slope > 0) {
      const frac = Math.min(1, (u - 0.5) / 0.32)
      const xMaxF = Math.max(0, (HL_YMAX - ic) / slope * 100)
      const xEnd = Math.min(HL_XCM, xMaxF)
      const xe = xEnd * frac
      ctx.save()
      ctx.strokeStyle = color
      ctx.lineWidth = 2.4
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(px(0), py(ic))
      ctx.lineTo(px(xe), py(ic + slope * xe / 100))
      ctx.stroke()
      ctx.restore()
    }
    // ③ 斜率三角形（u 0.82..1）
    if (u > 0.82 && slope != null && slope > 0) {
      const tb = triBase(slope)
      const x1 = tb.x1
      const x2 = x1 + tb.dx
      const F1 = ic + slope * x1 / 100
      const F2 = ic + slope * x2 / 100
      if (F2 <= HL_YMAX + 1e-9) {
        ctx.save()
        ctx.setLineDash([5, 3])
        ctx.strokeStyle = color
        ctx.lineWidth = 1.8
        ctx.beginPath()
        ctx.moveTo(px(x1), py(F1)); ctx.lineTo(px(x2), py(F1)); ctx.lineTo(px(x2), py(F2))
        ctx.stroke()
        ctx.setLineDash([])
        ctx.restore()
        // 多条图线时后一条的 Δx 标注再下移 12 px，避免两条 Δx 文字相碰
        const below0 = py(F1) + 25 <= py(0) + 14 ? py(F1) + 25 : py(F1) - 8
        const below = ns > 1 ? below0 + si * 12 : below0
        const fsL = ns > 1 ? 8 : 9
        txt(ctx, `Δx = ${tb.dx.toFixed(2)} cm`, (px(x1) + px(x2)) / 2, below, { color, fs: fsL, weight: 800, align: 'center', font: MONO })
        txt(ctx, `ΔF = ${(F2 - F1).toFixed(1)} N`, px(x2) + 10, (py(F1) + py(F2)) / 2, { color, fs: fsL, weight: 800, font: MONO })
      }
    }
  })
  void XU

  // 右侧结果卡
  const cards = o.cards || []
  if (showCards && cards.length) {
    const cx0 = px(HL_XCM) + 22
    if (cx0 < frame.x + frame.w - 120) {
      const cx = cx0
      const cw = frame.x + frame.w - 14 - cx
      let cy = frame.y + 22
      cards.forEach((c) => {
        const lines = (c.lines || []).filter(Boolean)
        const h = 50 + (c.big ? 28 : 0) + lines.length * 15.5 + 8
        ctx.save()
        rr(ctx, cx, cy, cw, h, 10)
        ctx.fillStyle = c.fill || '#FFF3E0'
        ctx.fill()
        ctx.strokeStyle = c.stroke || '#FB8C00'
        ctx.lineWidth = 1.4
        ctx.stroke()
        ctx.restore()
        if (c.title) txt(ctx, c.title, cx + cw / 2, cy + 19, { color: c.titleColor || '#8A5A00', fs: 10.2, weight: 800, align: 'center' })
        let yy = cy + 19
        if (c.big) {
          yy += 24
          const base = 19
          ctx.save()
          ctx.font = `900 ${base}px ${MONO}`
          const tw = ctx.measureText(c.big).width
          ctx.restore()
          const fs = tw > cw - 16 ? Math.max(11, base * (cw - 16) / tw) : base
          txt(ctx, c.big, cx + cw / 2, yy, { color: c.bigColor || '#E65100', fs, weight: 900, align: 'center', font: MONO })
        }
        if (c.sub) {
          yy += 16
          txt(ctx, c.sub, cx + cw / 2, yy, { color: '#8A5A00', fs: 9.4, weight: 700, align: 'center', font: MONO })
        }
        yy += 8
        lines.forEach((ln) => {
          yy += 15.5
          const s = typeof ln === 'string' ? { text: ln } : ln
          const fs = s.fs || 9.6
          txt(ctx, s.text, cx + cw / 2, yy, { color: s.color || '#8A5A00', fs, weight: s.weight || 800, align: 'center', font: s.mono ? MONO : undefined })
        })
        cy += h + 8
      })
    }
  }
}