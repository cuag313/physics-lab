/**
 * ui/canvasKit.js — 场景画布公共基元（配色 / 字体 / 图形 / 布局 / 卡片）
 *
 * 抽自 AlternatingCurrentScene 的本地工具函数，供高中电磁学各场景复用，
 * 避免每个场景再抄一遍 txt / arrow / poly / layout。
 */

export const FONT = '"PingFang SC","Microsoft YaHei",system-ui,-apple-system,sans-serif'

/** 浅色教学风配色（与交流电场景一致） */
export const C = {
  bg: '#EDF2F5', card: '#FFFFFF', line: '#DFE8EC',
  ink: '#22313A', sub: '#5F7079', faint: '#93A3AC',
  red: '#D0453E', redD: '#A32B26', redL: '#F6D9D6',
  blue: '#2C6FAF', blueD: '#1B4E80', blueL: '#D6E6F4',
  green: '#1E7A45', greenL: '#DDF0E4',
  amber: '#D97706', amberL: '#FDF0D5',
  copper: '#B2653B', steel: '#8A98A1', steelL: '#DCE5EA',
}

export function setFont(ctx, size, weight = '') {
  ctx.font = `${weight ? weight + ' ' : ''}${size}px ${FONT}`
}

export function txt(ctx, s, x, y, color = C.ink, size = 12, weight = '', align = 'left', base = 'middle') {
  setFont(ctx, size, weight)
  ctx.fillStyle = color
  ctx.textAlign = align
  ctx.textBaseline = base
  ctx.fillText(s, x, y)
}

export function arrow(ctx, x1, y1, x2, y2, color, lw = 2, head = 7) {
  const a = Math.atan2(y2 - y1, x2 - x1)
  ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x2, y2)
  ctx.lineTo(x2 - head * Math.cos(a - 0.42), y2 - head * Math.sin(a - 0.42))
  ctx.lineTo(x2 - head * Math.cos(a + 0.42), y2 - head * Math.sin(a + 0.42))
  ctx.closePath(); ctx.fillStyle = color; ctx.fill()
}

export function poly(ctx, pts, color, lw = 2, close = false, dash = null) {
  ctx.save()
  ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.lineCap = 'round'
  if (dash) ctx.setLineDash(dash)
  ctx.beginPath()
  ctx.moveTo(pts[0][0], pts[0][1])
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1])
  if (close) ctx.closePath()
  ctx.stroke()
  ctx.restore()
}

/** 沿折线按归一化弧长取点 + 方向 */
export function polyWalk(pts) {
  const seg = []
  let total = 0
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
    seg.push(d); total += d
  }
  return (t01) => {
    let s = ((t01 % 1) + 1) % 1 * total
    for (let i = 0; i < seg.length; i++) {
      if (s <= seg[i] || i === seg.length - 1) {
        const k = seg[i] > 0 ? s / seg[i] : 0
        const p0 = pts[i], p1 = pts[i + 1]
        return {
          x: p0[0] + (p1[0] - p0[0]) * k,
          y: p0[1] + (p1[1] - p0[1]) * k,
          a: Math.atan2(p1[1] - p0[1], p1[0] - p0[0]),
        }
      }
      s -= seg[i]
    }
    return { x: pts[0][0], y: pts[0][1], a: 0 }
  }
}

export function rrp(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

/** 白卡片（带柔和投影），返回同一 rect */
export function softCard(ctx, x, y, w, h, o = {}) {
  const { r = 12, fill = '#FFFFFF', stroke = C.line, shadow = true, dash = null } = o
  ctx.save()
  if (shadow) { ctx.shadowColor = 'rgba(35,60,72,0.10)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 4 }
  ctx.fillStyle = fill
  rrp(ctx, x, y, w, h, r); ctx.fill()
  ctx.restore()
  if (stroke) {
    ctx.save()
    ctx.strokeStyle = stroke; ctx.lineWidth = 1
    if (dash) ctx.setLineDash(dash)
    rrp(ctx, x, y, w, h, r); ctx.stroke()
    ctx.restore()
  }
  return { x, y, w, h }
}

/** 药丸按钮 / 标签，返回 rect 供命中测试 */
export function pill(ctx, x, y, w, h, label, o = {}) {
  const {
    on = false, color = C.blue, size = 12, weight = 'bold', fillOn = null, textOn = '#fff',
  } = o
  rrp(ctx, x, y, w, h, h / 2)
  ctx.fillStyle = on ? (fillOn || color) : '#FFFFFF'
  ctx.fill()
  ctx.strokeStyle = on ? (fillOn || color) : C.line
  ctx.lineWidth = on ? 1 : 1.2
  ctx.stroke()
  txt(ctx, label, x + w / 2, y + h / 2 + 0.5, on ? textOn : C.sub, size, weight, 'center')
  return { x, y, w, h }
}

/** 读数小卡：标题 + 大数字 + 单位 */
export function readout(ctx, x, y, w, h, o) {
  const { title, value, unit = '', color = C.ink, sub = null, fs = 22 } = o
  softCard(ctx, x, y, w, h, { r: 10, shadow: false })
  txt(ctx, title, x + 12, y + 14, C.faint, 11, 'bold')
  setFont(ctx, fs, 'bold')
  const vw = ctx.measureText(value).width
  txt(ctx, value, x + 12, y + h - 18, color, fs, 'bold')
  if (unit) txt(ctx, unit, x + 12 + vw + 4, y + h - 16, C.sub, 11, 'bold')
  if (sub) txt(ctx, sub, x + w - 10, y + 14, C.faint, 10.5, '', 'right')
  return { x, y, w, h }
}

/**
 * 场景布局：左舞台 + 右知识卡（与交流电场景同一套比例）
 */
export function sceneLayout(W, H, pad = 10) {
  const compact = W < 1020 || H < 560
  const panelW = compact ? 0 : Math.max(310, Math.min(W * 0.335, 436))
  const panel = compact ? null : { x: W - pad - panelW, y: 10, w: panelW, h: H - 20 }
  const stage = { x: pad, y: 10, w: compact ? W - pad * 2 : panel.x - pad - 12, h: H - 20 }
  return { W, H, stage, panel, compact }
}

/** 分压/分压点小标签：彩色圆点 + 文字 */
export function dotLabel(ctx, x, y, color, label, o = {}) {
  const { size = 11.5, weight = 'bold', textColor = C.ink, align = 'left' } = o
  ctx.beginPath(); ctx.arc(x, y, 3.6, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill()
  txt(ctx, label, x + 9, y + 0.5, textColor, size, weight, align)
}
