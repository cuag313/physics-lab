/**
 * 物态变化 · 知识总表（Tab1 第 ④ 步）
 *
 * 把「乐乐课堂 · 物态变化」那套复习要点并进来：
 *   三态模型 + 六种变化（吸/放热）+ 晶体/非晶体图像 + 汽化（沸腾/蒸发）+ 液化两法 + 常见现象辨析。
 * 全部画在 canvas 上，坐标以画布中心为原点，R.W / R.H 是设计坐标下的可视尺寸。
 */

import { chip } from './brownianRig'

const ABSORB = '#C62828'
const RELEASE = '#1565C0'
const INK = '#37474F'
const MUTED = '#78909C'
const F = (w, size) => `${w} ${size}px "PingFang SC","Microsoft YaHei",system-ui`

const ROWS = [
  ['熔化', '固 → 液', '吸热', ABSORB, '冰化成水、雪化成水'],
  ['凝固', '液 → 固', '放热', RELEASE, '水结成冰、铸件成型'],
  ['汽化', '液 → 气', '吸热', ABSORB, '湿衣服晾干、水烧开'],
  ['液化', '气 → 液', '放热', RELEASE, '雾、露、白气、镜片水雾'],
  ['升华', '固 → 气', '吸热', ABSORB, '干冰变小、樟脑丸变小'],
  ['凝华', '气 → 固', '放热', RELEASE, '霜、雪、雾凇、窗上冰花'],
]

function panel(ctx, x, y, w, h, title, accent, fs = 10) {
  const divY = y + 14 + fs * 1.1
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, 10)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(208,221,230,0.95)'
  ctx.lineWidth = 1
  ctx.stroke()

  ctx.beginPath()
  ctx.roundRect(x + 10, y + 9, 3, fs * 1.1, 1.5)
  ctx.fillStyle = accent
  ctx.fill()

  ctx.font = F('700', fs)
  ctx.fillStyle = accent
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(title, x + 18, y + 9 + fs * 0.95)
  ctx.beginPath()
  ctx.moveTo(x + 10, divY)
  ctx.lineTo(x + w - 10, divY)
  ctx.strokeStyle = 'rgba(208,221,230,0.8)'
  ctx.lineWidth = 0.8
  ctx.stroke()
}

function arrow(ctx, x1, y1, x2, y2, color, width = 1.8) {
  const a = Math.atan2(y2 - y1, x2 - x1)
  const head = 7
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2 - Math.cos(a) * head * 0.6, y2 - Math.sin(a) * head * 0.6)
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.lineCap = 'round'
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x2, y2)
  ctx.lineTo(x2 - Math.cos(a - 0.42) * head, y2 - Math.sin(a - 0.42) * head)
  ctx.lineTo(x2 - Math.cos(a + 0.42) * head, y2 - Math.sin(a + 0.42) * head)
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
  ctx.lineCap = 'butt'
}

/* 晶体 / 非晶体的温度—时间图像 */
function miniCurve(ctx, x, y, w, h, crystal, color) {
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, 6)
  ctx.fillStyle = '#FBFDFE'
  ctx.fill()
  ctx.strokeStyle = 'rgba(206,218,226,0.9)'
  ctx.lineWidth = 0.8
  ctx.stroke()

  const bx = x + 10
  const by = y + h - 10
  const ex = x + w - 6
  const ty = y + 8
  ctx.beginPath()
  ctx.moveTo(bx, y + 6)
  ctx.lineTo(bx, by)
  ctx.lineTo(ex, by)
  ctx.strokeStyle = 'rgba(144,164,174,0.85)'
  ctx.lineWidth = 0.9
  ctx.stroke()
  ctx.font = F('600', 6.4)
  ctx.fillStyle = MUTED
  ctx.textAlign = 'left'
  ctx.fillText('T', bx - 5, y + 9)
  ctx.fillText('t', ex - 4, by + 8)

  ctx.beginPath()
  if (crystal) {
    ctx.moveTo(bx, by)
    ctx.lineTo(bx + (ex - bx) * 0.34, by - (by - ty) * 0.34)
    ctx.lineTo(bx + (ex - bx) * 0.68, by - (by - ty) * 0.34)
    ctx.lineTo(bx + (ex - bx) * 0.92, by - (by - ty) * 0.86)
    ctx.strokeStyle = color
    ctx.lineWidth = 1.8
    ctx.stroke()
    /* 熔点虚线 */
    ctx.beginPath()
    ctx.setLineDash([3, 2])
    ctx.moveTo(bx, by - (by - ty) * 0.34)
    ctx.lineTo(bx + (ex - bx) * 0.68, by - (by - ty) * 0.34)
    ctx.strokeStyle = 'rgba(198,40,40,0.55)'
    ctx.lineWidth = 0.9
    ctx.stroke()
    ctx.setLineDash([])
  } else {
    ctx.moveTo(bx, by)
    ctx.bezierCurveTo(
      bx + (ex - bx) * 0.4, by - (by - ty) * 0.18,
      bx + (ex - bx) * 0.6, by - (by - ty) * 0.55,
      bx + (ex - bx) * 0.92, by - (by - ty) * 0.88,
    )
    ctx.strokeStyle = color
    ctx.lineWidth = 1.8
    ctx.stroke()
  }
  ctx.restore()
}

function bullets(ctx, x, y, w, items, opt = {}) {
  const { fs = 8.2, lh = 13.4, gapBefore = 3 } = opt
  let cy = y
  for (const it of items) {
    if (it.dot) {
      cy += gapBefore
      ctx.beginPath()
      ctx.arc(x + 3, cy - 2.6, 1.9, 0, Math.PI * 2)
      ctx.fillStyle = it.color || MUTED
      ctx.fill()
      ctx.font = F('700', fs)
      ctx.fillStyle = it.color || INK
      ctx.textAlign = 'left'
      ctx.fillText(it.dot, x + 9, cy)
      cy += lh
    } else {
      ctx.font = F('400', fs)
      ctx.fillStyle = it.color || '#455A64'
      ctx.textAlign = 'left'
      ctx.fillText(it.t, x + (it.indent ? 14 : 0), cy)
      cy += lh
    }
    if (it.after) cy += it.after
  }
  return cy
}

export function drawPhaseSummary(ctx, { W, H, k = 1 }) {
  /* 手机横屏：画布只有 ~270 CSS 高，k≈0.65 → 8 号字落到屏上只剩 5 px。
     这时换「大字号两栏版」：只留三态图 + 总表，字号 11.5~15。 */
  if (k < 0.85) {
    drawCompact(ctx, { W, H })
    return
  }

  const halfH = H / 2
  /* 手机横屏时画布很宽（可视 1500+），内容要收在中轴附近，别被拉成一条长条 */
  const cw = Math.min(W - 28, 820)
  const x0 = -cw / 2
  const halfW = cw / 2
  const y0 = -halfH + 46

  chip(ctx, 0, -halfH + 24, 320, 22, '六种物态变化 · 复习总表', {
    fs: 10.4, fill: 'rgba(255,255,255,0.98)', stroke: 'rgba(120,144,156,0.45)', color: '#00695C',
  })

  const leftW = Math.min(238, W * 0.36)
  const ax = x0
  const ay = y0
  const ah = Math.min(252, H * 0.46)
  const eY = ay + ah + 12
  const eH = Math.max(150, halfH - 14 - eY)

  const bx = ax + leftW + 12
  const bw = halfW - 14 - bx
  const bh = ah

  /* ---------- ① 三态与六种变化 ---------- */
  panel(ctx, ax, ay, leftW, ah, '三态 · 六种变化', '#00695C')
  const cx = ax + leftW / 2
  const gasY = ay + 56
  const baseY = ay + ah - 66
  const boxW = 52
  const boxH = 22

  const node = (nx, ny, text, color) => {
    ctx.beginPath()
    ctx.roundRect(nx - boxW / 2, ny - boxH / 2, boxW, boxH, 7)
    ctx.fillStyle = '#FFFFFF'
    ctx.fill()
    ctx.strokeStyle = color
    ctx.lineWidth = 1.6
    ctx.stroke()
    ctx.font = F('700', 10)
    ctx.fillStyle = color
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, nx, ny + 0.5)
    ctx.textBaseline = 'alphabetic'
  }

  const gx = cx
  const lx = cx + 54
  const sx = cx - 54
  node(gx, gasY, '气态', '#6A1B9A')
  node(sx, baseY, '固态', '#37474F')
  node(lx, baseY, '液态', '#1565C0')

  const label = (text, px, py, color, align = 'center') => {
    ctx.font = F('700', 7.6)
    ctx.fillStyle = color
    ctx.textAlign = align
    ctx.fillText(text, px, py)
    ctx.textAlign = 'left'
  }

  /* 固 → 液：熔化（上一条向右） */
  arrow(ctx, sx + boxW / 2 + 2, baseY - 4, lx - boxW / 2 - 2, baseY - 4, ABSORB, 1.7)
  label('熔化（吸热）', cx, baseY - 8, ABSORB)
  /* 液 → 固：凝固（下一条向左） */
  arrow(ctx, lx - boxW / 2 - 2, baseY + 8, sx + boxW / 2 + 2, baseY + 8, RELEASE, 1.7)
  label('凝固（放热）', cx, baseY + 22, RELEASE)

  /* 固 → 气：升华 / 气 → 固：凝华 */
  arrow(ctx, sx + 9, baseY - boxH / 2 - 3, gx - 13, gasY + boxH / 2 + 3, ABSORB, 1.7)
  arrow(ctx, gx - 17, gasY + boxH / 2 + 3, sx - 3, baseY - boxH / 2 - 3, RELEASE, 1.4)
  label('升华', sx - 32, (gasY + baseY) / 2 + 2, ABSORB, 'right')
  label('（吸热）', sx - 32, (gasY + baseY) / 2 + 12, ABSORB, 'right')
  label('凝华', sx - 46, (gasY + baseY) / 2 + 30, RELEASE, 'right')
  label('（放热）', sx - 46, (gasY + baseY) / 2 + 40, RELEASE, 'right')

  /* 液 → 气：汽化 / 气 → 液：液化 */
  arrow(ctx, lx - 9, baseY - boxH / 2 - 3, gx + 13, gasY + boxH / 2 + 3, ABSORB, 1.7)
  arrow(ctx, gx + 17, gasY + boxH / 2 + 3, lx + 3, baseY - boxH / 2 - 3, RELEASE, 1.4)
  label('汽化', lx + 30, (gasY + baseY) / 2 + 2, ABSORB, 'left')
  label('（吸热）', lx + 30, (gasY + baseY) / 2 + 12, ABSORB, 'left')
  label('液化', lx + 30, (gasY + baseY) / 2 + 30, RELEASE, 'left')
  label('（放热）', lx + 30, (gasY + baseY) / 2 + 40, RELEASE, 'left')

  /* ---------- ② 关键数据 + 晶体/非晶体 ---------- */
  panel(ctx, ax, eY, leftW, eH, '关键数据 · 两类固体', '#0277BD')
  const facts = [
    ['冰的熔点 / 凝固点', '0 ℃'],
    ['水的沸点（标准大气压）', '100 ℃'],
    ['碘的熔点 / 沸点', '113.7 ℃ / 184 ℃'],
  ]
  let fy = eY + 38
  facts.forEach(([k, v]) => {
    ctx.font = F('400', 8)
    ctx.fillStyle = '#546E7A'
    ctx.textAlign = 'left'
    ctx.fillText(k, ax + 10, fy)
    ctx.font = F('700', 8.6)
    ctx.fillStyle = '#0D47A1'
    ctx.textAlign = 'right'
    ctx.fillText(v, ax + leftW - 10, fy)
    ctx.textAlign = 'left'
    ctx.beginPath()
    ctx.moveTo(ax + 10, fy + 5)
    ctx.lineTo(ax + leftW - 10, fy + 5)
    ctx.strokeStyle = 'rgba(224,232,238,0.9)'
    ctx.lineWidth = 0.8
    ctx.stroke()
    fy += 19
  })

  const cy0 = fy + 4
  const curveW = (leftW - 34) / 2
  const curveH = Math.min(62, eH - (cy0 - eY) - 26)
  miniCurve(ctx, ax + 10, cy0, curveW, curveH, true, ABSORB)
  miniCurve(ctx, ax + 24 + curveW, cy0, curveW, curveH, false, '#00897B')
  ctx.font = F('700', 7.6)
  ctx.fillStyle = ABSORB
  ctx.textAlign = 'center'
  ctx.fillText('晶体：有熔点，有平台', ax + 10 + curveW / 2, cy0 + curveH + 11)
  ctx.fillStyle = '#00897B'
  ctx.fillText('非晶体：一直升高', ax + 24 + curveW * 1.5, cy0 + curveH + 11)
  ctx.textAlign = 'left'

  /* ---------- ③ 六种变化总表 ---------- */
  panel(ctx, bx, ay, bw, bh, '六种变化 · 方向与吸放热', '#37474F')
  const colX = [bx + 12, bx + 66, bx + 150, bx + 214]
  const rowH = Math.min(27, (bh - 52) / 6)
  let ry = ay + 40
  ctx.font = F('700', 7.8)
  ctx.fillStyle = MUTED
  ctx.textAlign = 'left'
  ;['变化', '方向', '吸 / 放热', '生活实例'].forEach((t, i) => ctx.fillText(t, colX[i], ry))
  ctx.beginPath()
  ctx.moveTo(bx + 10, ry + 5)
  ctx.lineTo(bx + bw - 10, ry + 5)
  ctx.strokeStyle = 'rgba(208,221,230,0.95)'
  ctx.lineWidth = 0.9
  ctx.stroke()
  ry += 9

  ROWS.forEach((r, i) => {
    const cy = ry + i * rowH + rowH * 0.62
    if (i % 2 === 0) {
      ctx.beginPath()
      ctx.roundRect(bx + 8, ry + i * rowH, bw - 16, rowH, 4)
      ctx.fillStyle = 'rgba(247,250,252,0.95)'
      ctx.fill()
    }
    ctx.font = F('700', 8.8)
    ctx.fillStyle = r[3]
    ctx.fillText(r[0], colX[0], cy)
    ctx.font = F('400', 8.4)
    ctx.fillStyle = INK
    ctx.fillText(r[1], colX[1], cy)
    ctx.font = F('700', 8.2)
    ctx.fillStyle = r[3]
    ctx.fillText(r[2], colX[2], cy)
    ctx.font = F('400', 8.2)
    ctx.fillStyle = '#546E7A'
    ctx.fillText(r[4], colX[3], cy)
  })

  /* ---------- ④ 汽化 ---------- */
  const cW = (bw - 10) / 2
  const cy1 = ay + bh + 10
  const cH = Math.max(170, halfH - 14 - cy1)
  panel(ctx, bx, cy1, cW, cH, '汽化 = 沸腾 + 蒸发', '#C62828')
  bullets(ctx, bx + 11, cy1 + 40, cW - 22, [
    { dot: '沸腾', color: ABSORB },
    { t: '达到沸点才发生，内部和表面同时进行', indent: true },
    { t: '水在 100 ℃ 沸腾：继续吸热，温度不变', indent: true },
    { dot: '蒸发', color: '#E65100', after: 1 },
    { t: '任何温度都能发生，只在液体表面，缓慢', indent: true },
    { t: '加快蒸发：升温 / 增大表面积 / 加快空气流动', indent: true },
    { t: '两种方式都吸热；沸腾必须继续吸热才持续', indent: true, color: ABSORB },
  ], { fs: 8, lh: 13.2, gapBefore: 4 })

  /* ---------- ⑤ 液化 ---------- */
  panel(ctx, bx + cW + 10, cy1, cW, cH, '液化与“白气”辨析', '#1565C0')
  bullets(ctx, bx + cW + 21, cy1 + 40, cW - 22, [
    { dot: '两种办法', color: RELEASE },
    { t: '降低温度；压缩体积', indent: true },
    { dot: '常见液化', color: RELEASE, after: 1 },
    { t: '雾、露、白气、镜片上的水雾', indent: true },
    { dot: '别搞混：凝华是气 → 固', color: '#6A1B9A', after: 1 },
    { t: '雪、霜、雾凇、窗上冰花都是凝华（放热）', indent: true },
    { t: '白气 ≠ 水蒸气：白气是小水珠', indent: true, color: '#6A1B9A' },
  ], { fs: 8, lh: 13.2, gapBefore: 4 })
}
/* ---------------- 手机横屏专用版 ----------------
   整幅只有 ~270 CSS 高（k≈0.65），8 号字落到屏上只剩 5 px。
   这里只留「三态图 + 六种变化总表」，字号 11.4~15，收屏后约 7.4~9.7 px。 */
function drawCompact(ctx, { W, H }) {
  const halfH = H / 2
  const cw = Math.min(W - 24, 1180)
  const x0 = -cw / 2
  const halfW = cw / 2
  const y0 = -halfH + 42
  const ph = H - 88

  chip(ctx, 0, -halfH + 22, 372, 25, '六种物态变化 · 复习总表', {
    fs: 13.6, fill: 'rgba(255,255,255,0.98)', stroke: 'rgba(120,144,156,0.45)', color: '#00695C',
  })

  const lw = Math.min(cw * 0.44, 540)
  const bx = x0 + lw + 12
  const bw = halfW - 12 - bx

  /* ① 三态 · 六种变化 */
  panel(ctx, x0, y0, lw, ph, '三态 · 六种变化', '#00695C', 13.6)
  const cx = x0 + lw / 2
  const boxW = 96
  const boxH = 40
  const gasY = y0 + 92
  const baseY = y0 + 214
  const gx = cx
  const lx = cx + 112
  const sx = cx - 112

  const node = (nx, ny, text, color) => {
    ctx.beginPath()
    ctx.roundRect(nx - boxW / 2, ny - boxH / 2, boxW, boxH, 9)
    ctx.fillStyle = '#FFFFFF'
    ctx.fill()
    ctx.strokeStyle = color
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.font = F('700', 15)
    ctx.fillStyle = color
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, nx, ny + 0.5)
    ctx.textBaseline = 'alphabetic'
    ctx.textAlign = 'left'
  }
  node(gx, gasY, '气态', '#6A1B9A')
  node(sx, baseY, '固态', '#37474F')
  node(lx, baseY, '液态', '#1565C0')

  const label = (text, px, py, color, align = 'center') => {
    ctx.font = F('700', 11.6)
    ctx.fillStyle = color
    ctx.textAlign = align
    ctx.fillText(text, px, py)
    ctx.textAlign = 'left'
  }

  const midY = (gasY + baseY) / 2

  /* 固 ⇄ 液 */
  arrow(ctx, sx + boxW / 2 + 3, baseY - 9, lx - boxW / 2 - 3, baseY - 9, ABSORB, 2.2)
  label('熔化（吸热）', cx, baseY - 15, ABSORB)
  arrow(ctx, lx - boxW / 2 - 3, baseY + 11, sx + boxW / 2 + 3, baseY + 11, RELEASE, 2.2)
  label('凝固（放热）', cx, baseY + 29, RELEASE)

  /* 固 ⇄ 气 */
  arrow(ctx, sx + 14, baseY - boxH / 2 - 4, gx - 22, gasY + boxH / 2 + 4, ABSORB, 2.2)
  arrow(ctx, gx - 30, gasY + boxH / 2 + 4, sx - 6, baseY - boxH / 2 - 4, RELEASE, 1.8)
  label('升华', sx - 16, midY - 2, ABSORB, 'right')
  label('（吸热）', sx - 16, midY + 14, ABSORB, 'right')
  label('凝华', sx - 52, midY + 38, RELEASE, 'right')
  label('（放热）', sx - 52, midY + 54, RELEASE, 'right')

  /* 液 ⇄ 气 */
  arrow(ctx, lx - 14, baseY - boxH / 2 - 4, gx + 22, gasY + boxH / 2 + 4, ABSORB, 2.2)
  arrow(ctx, gx + 30, gasY + boxH / 2 + 4, lx + 6, baseY - boxH / 2 - 4, RELEASE, 1.8)
  label('汽化', lx + 28, midY - 2, ABSORB, 'left')
  label('（吸热）', lx + 28, midY + 14, ABSORB, 'left')
  label('液化', lx + 64, midY + 38, RELEASE, 'left')
  label('（放热）', lx + 64, midY + 54, RELEASE, 'left')

  /* 关键数据：两行顶掉原来那张卡片 */
  ctx.font = F('700', 11.6)
  ctx.fillStyle = '#0D47A1'
  ctx.textAlign = 'left'
  ctx.fillText('冰 0 ℃ 熔化　水 100 ℃ 沸腾　碘 113.7 ℃ 升华', x0 + 14, y0 + 268)
  ctx.font = F('400', 11.2)
  ctx.fillStyle = '#546E7A'
  ctx.fillText('晶体有熔点、有平台；非晶体温度一直升高', x0 + 14, y0 + 294)

  /* ② 六种变化总表 */
  panel(ctx, bx, y0, bw, ph, '六种变化 · 方向与吸放热', '#37474F', 13.6)
  const colX = [bx + 16, bx + bw * 0.14, bx + bw * 0.375, bx + bw * 0.53]
  const rowH = Math.min(40, (ph - 80) / 6)
  let ry = y0 + 54
  ctx.font = F('700', 11.4)
  ctx.fillStyle = MUTED
  ctx.textAlign = 'left'
  ;['变化', '方向', '吸 / 放热', '生活实例'].forEach((t, i) => ctx.fillText(t, colX[i], ry))
  ctx.beginPath()
  ctx.moveTo(bx + 12, ry + 7)
  ctx.lineTo(bx + bw - 12, ry + 7)
  ctx.strokeStyle = 'rgba(208,221,230,0.95)'
  ctx.lineWidth = 1
  ctx.stroke()
  ry += 12

  ROWS.forEach((r, i) => {
    const cy = ry + i * rowH + rowH * 0.62
    if (i % 2 === 0) {
      ctx.beginPath()
      ctx.roundRect(bx + 10, ry + i * rowH, bw - 20, rowH, 5)
      ctx.fillStyle = 'rgba(247,250,252,0.95)'
      ctx.fill()
    }
    ctx.font = F('700', 13.4)
    ctx.fillStyle = r[3]
    ctx.fillText(r[0], colX[0], cy)
    ctx.font = F('400', 12.4)
    ctx.fillStyle = INK
    ctx.fillText(r[1], colX[1], cy)
    ctx.font = F('700', 12.4)
    ctx.fillStyle = r[3]
    ctx.fillText(r[2], colX[2], cy)
    ctx.font = F('400', 11.6)
    ctx.fillStyle = '#546E7A'
    ctx.fillText(r[4], colX[3], cy)
  })

  /* 一句话总结 */
  ctx.font = F('700', 12.4)
  ctx.fillStyle = '#00695C'
  ctx.textAlign = 'center'
  ctx.fillText('三个吸热：熔化 · 汽化 · 升华　　三个放热：凝固 · 液化 · 凝华', 0, y0 + ph + 26)
  ctx.textAlign = 'left'
}
