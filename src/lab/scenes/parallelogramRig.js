/* ==================================================================
 * parallelogramRig.js — 验证力的平行四边形定则 · 共享写实画法（Tab1 与 Tab2 共用）
 * ------------------------------------------------------------------
 * 俯视 / 正对板面（平面视图），坐标 = 设计坐标 720×480（原点居中，x 右 y 下）：
 *   方木板 PR_BOARD: x −236..32, y −170..138（橙木框 12 px）
 *   白纸   PR_PAPER: x −224..20, y −158..126（四角银色图钉）
 *   橡皮条：A 点图钉固定在 (−102, −138)，自然伸长到 O₀ = (−102, −104)，
 *           拉到 O = (−102, −58)（伸长 46 px）；橙色胶条 + 银色小圆环（结点）
 *   细绳套：长 PR_STRING = 168 px，从结点沿力的方向连到测力计挂钩
 *   弹簧测力计：NB 同款绿色外壳 28×80 px + 白刻度板 + 红指针 + 银色挂环/挂钩；
 *           0–5 N、分度 0.2 N；挂钩在近结点端、挂环在外端；外端旁深底药丸读数
 *   标度：1 N = PR_PPU = 32 px（力的图示 / 平行四边形）
 * 物理口径全部来自 parallelogramModel.js（SOLVED / solvedFor）。
 * ================================================================== */
import { FONT, MONO, rr, txt, card } from './densityRig'
import { solvedFor, TOL_PCT, TOL_DEG } from './parallelogramModel'

export const PR_PPU = 32
export const PR_MAX_N = 5
export const PR_STRING = 168

export const PR_BOARD = { x0: -236, y0: -170, x1: 32, y1: 138 }
export const PR_PAPER = { x0: -224, y0: -158, x1: 20, y1: 126 }
export const PR_A = { x: -102, y: -138 }
export const PR_L0 = 34
export const PR_LSTRETCH = 80
export const PR_O0 = { x: PR_A.x, y: PR_A.y + PR_L0 } // (-102, -104) 自然位置
export const PR_O = { x: PR_A.x, y: PR_A.y + PR_LSTRETCH } // (-102, -58) 实验位置 O

export const PR_COL = {
  F1: '#E65100',
  F2: '#00796B',
  F: '#6A1B9A',
  Fp: '#C62828',
  F1L: '#FFCC80',
  F2L: '#80CBC4',
  FpL: '#FFAB91',
  pencil: '#546E7A',
  good: '#2E7D32',
  info: '#1565C0',
  warn: '#E65100',
}

export const PR_PARTS = ['paper', 'band', 'strings', 'scales']

export const PR_PART_INFO = {
  paper: { name: '木板与白纸', tip: '方木板平放，白纸四角用图钉钉牢' },
  band: { name: '橡皮条', tip: '一端用图钉固定在 A 点，另一端系小圆环' },
  strings: { name: '两个细绳套', tip: '系在结点上，用来套住测力计挂钩' },
  scales: { name: '两只测力计', tip: '0–5 N、分度 0.2 N，拉前先校零' },
}

export const PR_GHOSTS = {
  paper: { x: -224, y: -158, w: 244, h: 284, txt: '铺白纸 · 四角钉图钉' },
  band: { x: -124, y: -148, w: 84, h: 74, txt: '固定橡皮条' },
  strings: { x: -152, y: -118, w: 140, h: 58, txt: '系两个细绳套' },
  scales: { x: -204, y: -22, w: 250, h: 168, txt: '挂两只弹簧测力计' },
}

export const PR_INSTALL_MSG = {
  paper: '把白纸铺在方木板上、四角用图钉钉牢：O 点、两绳方向和力的图示都画在这张纸上。接着装下一件。',
  band: '把橡皮条一端用图钉固定在 A 点，另一端的小圆环（结点）自然伸长到 O₀。接着系两个细绳套。',
  strings: '在结点上系两个细绳套，测力计的挂钩就钩在绳套上。接着挂两只弹簧测力计。',
  scales: '两只弹簧测力计（0–5 N，分度 0.2 N，读数到 0.1 N）钩在绳套上并校零。四件器材装好了，可以开始拉动！',
}

/* ---------------- 小工具 ---------------- */
export const clamp01 = (v) => Math.max(0, Math.min(1, v))
export const lerp = (a, b, t) => a + (b - a) * t
export const easeOut = (p) => 1 - Math.pow(1 - clamp01(p), 3)

/** 带白描边的文字（纸面／木框上都能看清） */
export function haloText(ctx, text, x, y, { color = '#263238', fs = 10, align = 'left', weight = 800, halo = 'rgba(255,255,255,0.94)', font = FONT } = {}) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${font}`
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = halo
  ctx.lineWidth = 3
  ctx.strokeText(text, x, y)
  ctx.fillStyle = color
  ctx.fillText(text, x, y)
  ctx.restore()
}

/** 药丸标签（白底或深底均可读）；align 指定 x 是左端 / 右端 / 中心 */
export function pillTag(ctx, text, x, y, { color = '#263238', fs = 10, align = 'left', bg = 'rgba(255,255,255,0.94)', stroke = null, weight = 800, padX = 7, h = null } = {}) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${FONT}`
  const tw = ctx.measureText(text).width
  const bw = tw + padX * 2
  const bh = h || fs + 8.5
  const left = align === 'center' ? x - bw / 2 : align === 'right' ? x - bw : x
  rr(ctx, left, y - bh / 2, bw, bh, bh / 2)
  ctx.fillStyle = bg
  ctx.fill()
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = 1.1
    ctx.stroke()
  }
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, left + bw / 2, y + 0.5)
  ctx.restore()
}

/* ================================================================== */
/* 木板 / 白纸 / 图钉                                                   */
/* ================================================================== */
export function drawPrPin(ctx, x, y, r = 5.2) {
  ctx.save()
  ctx.beginPath()
  ctx.ellipse(x + 1, y + 1.8, r, r * 0.9, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(0,0,0,0.28)'
  ctx.fill()
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, 0.5, x, y, r)
  g.addColorStop(0, '#FFFFFF')
  g.addColorStop(0.45, '#CFD8DC')
  g.addColorStop(1, '#78909C')
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#546E7A'
  ctx.lineWidth = 0.9
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(x - r * 0.3, y - r * 0.32, r * 0.26, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255,255,255,0.9)'
  ctx.fill()
  ctx.restore()
}

export function drawPrBoard(ctx, { pins = true, paper = true } = {}) {
  const B = PR_BOARD
  const P = PR_PAPER
  ctx.save()
  // 阴影
  rr(ctx, B.x0 + 4, B.y0 + 7, B.x1 - B.x0, B.y1 - B.y0, 10)
  ctx.fillStyle = 'rgba(0,0,0,0.4)'
  ctx.fill()
  // 木框
  const wg = ctx.createLinearGradient(B.x0, B.y0, B.x1, B.y1)
  wg.addColorStop(0, '#F7B65C')
  wg.addColorStop(0.45, '#E3912F')
  wg.addColorStop(1, '#C2701C')
  rr(ctx, B.x0, B.y0, B.x1 - B.x0, B.y1 - B.y0, 9)
  ctx.fillStyle = wg
  ctx.fill()
  ctx.strokeStyle = '#8A4C12'
  ctx.lineWidth = 2.2
  ctx.stroke()
  // 木纹（只在木框上）
  ctx.save()
  rr(ctx, B.x0 + 2, B.y0 + 2, B.x1 - B.x0 - 4, B.y1 - B.y0 - 4, 8)
  ctx.clip()
  for (let i = 0; i < 8; i += 1) {
    const gy = B.y0 + 10 + i * 44
    ctx.beginPath()
    for (let x = B.x0; x <= B.x1; x += 22) {
      const y = gy + Math.sin((x + i * 37) * 0.045) * 3.0
      if (x === B.x0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.strokeStyle = 'rgba(110,58,10,0.16)'
    ctx.lineWidth = 1.5
    ctx.stroke()
  }
  ctx.restore()
  // 木框内沿高光
  rr(ctx, B.x0 + 3.5, B.y0 + 3.5, B.x1 - B.x0 - 7, B.y1 - B.y0 - 7, 7)
  ctx.strokeStyle = 'rgba(255,236,200,0.35)'
  ctx.lineWidth = 1.6
  ctx.stroke()
  if (paper) {
    // 白纸（细暗边模拟木框投影）
    rr(ctx, P.x0 - 1.5, P.y0 - 1, P.x1 - P.x0 + 3, P.y1 - P.y0 + 3, 3)
    ctx.fillStyle = 'rgba(60,30,0,0.25)'
    ctx.fill()
    rr(ctx, P.x0, P.y0, P.x1 - P.x0, P.y1 - P.y0, 2.4)
    const pg = ctx.createLinearGradient(0, P.y0, 0, P.y1)
    pg.addColorStop(0, '#FFFEFB')
    pg.addColorStop(1, '#F7F4EA')
    ctx.fillStyle = pg
    ctx.fill()
    ctx.strokeStyle = '#D7CDB6'
    ctx.lineWidth = 1
    ctx.stroke()
    // 纸面内边淡阴影
    ctx.strokeStyle = 'rgba(0,0,0,0.07)'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(P.x0 + 1.5, P.y1 - 2)
    ctx.lineTo(P.x0 + 1.5, P.y0 + 1.5)
    ctx.lineTo(P.x1 - 2, P.y0 + 1.5)
    ctx.stroke()
    if (pins) {
      drawPrPin(ctx, P.x0 + 12, P.y0 + 12)
      drawPrPin(ctx, P.x1 - 12, P.y0 + 12)
      drawPrPin(ctx, P.x0 + 12, P.y1 - 12)
      drawPrPin(ctx, P.x1 - 12, P.y1 - 12)
    }
  }
  ctx.restore()
}

/* ================================================================== */
/* 橡皮条 + 结点小圆环                                                  */
/* ================================================================== */
export function drawPrBand(ctx, knot = PR_O, { pin = true } = {}) {
  if (pin) drawPrPin(ctx, PR_A.x, PR_A.y, 5.4)
  const dx = knot.x - PR_A.x
  const dy = knot.y - PR_A.y
  const len = Math.hypot(dx, dy)
  if (len < 1) return
  const ux = dx / len
  const uy = dy / len
  ctx.save()
  ctx.lineCap = 'round'
  // 暗描边
  ctx.beginPath()
  ctx.moveTo(PR_A.x, PR_A.y + 1.5)
  ctx.lineTo(knot.x, knot.y)
  ctx.strokeStyle = 'rgba(80,26,0,0.5)'
  ctx.lineWidth = 8.6
  ctx.stroke()
  // 橙色胶条
  const bg = ctx.createLinearGradient(knot.x - uy * 3.2, knot.y + ux * 3.2, knot.x + uy * 3.2, knot.y - ux * 3.2)
  bg.addColorStop(0, '#C63D00')
  bg.addColorStop(0.45, '#FF7A3B')
  bg.addColorStop(1, '#DE470A')
  ctx.beginPath()
  ctx.moveTo(PR_A.x, PR_A.y)
  ctx.lineTo(knot.x, knot.y)
  ctx.strokeStyle = bg
  ctx.lineWidth = 6.4
  ctx.stroke()
  // 高光
  ctx.beginPath()
  ctx.moveTo(PR_A.x + ux * 5, PR_A.y + uy * 5)
  ctx.lineTo(knot.x - ux * 6, knot.y - uy * 6)
  ctx.strokeStyle = 'rgba(255,205,170,0.55)'
  ctx.lineWidth = 1.4
  ctx.stroke()
  // 结点小圆环
  ctx.beginPath()
  ctx.arc(knot.x, knot.y, 6.2, 0, Math.PI * 2)
  ctx.strokeStyle = '#37474F'
  ctx.lineWidth = 4.4
  ctx.stroke()
  const rg = ctx.createLinearGradient(knot.x - 6, knot.y - 6, knot.x + 6, knot.y + 6)
  rg.addColorStop(0, '#F5F7F9')
  rg.addColorStop(0.5, '#B0BEC5')
  rg.addColorStop(1, '#78909C')
  ctx.beginPath()
  ctx.arc(knot.x, knot.y, 6.2, 0, Math.PI * 2)
  ctx.strokeStyle = rg
  ctx.lineWidth = 2.6
  ctx.stroke()
  ctx.restore()
}

/* ================================================================== */
/* 细绳套                                                              */
/* ================================================================== */
export function drawPrString(ctx, x0, y0, x1, y1, { loop = true, color = '#ECEFF1', width = 2.1 } = {}) {
  const dx = x1 - x0
  const dy = y1 - y0
  const len = Math.hypot(dx, dy)
  if (len < 2) return
  ctx.save()
  ctx.lineCap = 'round'
  // 深色描边（白纸上也看得见）
  ctx.beginPath()
  ctx.moveTo(x0, y0)
  ctx.lineTo(x1, y1)
  ctx.strokeStyle = 'rgba(38,50,56,0.5)'
  ctx.lineWidth = width + 1.7
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x0, y0)
  ctx.lineTo(x1, y1)
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.stroke()
  if (loop) {
    ctx.beginPath()
    ctx.arc(x1 + (dx / len) * 3.2, y1 + (dy / len) * 3.2, 3.3, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(38,50,56,0.55)'
    ctx.lineWidth = 3.4
    ctx.stroke()
    ctx.strokeStyle = '#ECEFF1'
    ctx.lineWidth = 1.7
    ctx.stroke()
  }
  ctx.restore()
}

/* ================================================================== */
/* 弹簧测力计（NB 同款：绿壳 + 白刻度板 + 红指针 + 银色挂环/挂钩）        */
/*   hookX/hookY：挂钩位置（靠结点一端）；towardX/towardY：结点方向       */
/*   外壳沿「远离结点」方向从挂钩向外延伸 96 px；挂环在最外端             */
/* ================================================================== */
export function drawPrDynamometer(ctx, o) {
  const {
    hookX, hookY, towardX, towardY, reading = 0,
    label = null, labelColor = '#E0F2F1', labelFs = 10.2, perpOff = 26,
  } = o
  const kx = towardX - hookX
  const ky = towardY - hookY
  const kl = Math.hypot(kx, ky) || 1
  const ux = kx / kl
  const uy = ky / kl
  // 局部 +y（挂钩 → 挂环的反向 = 指向结点）
  const phi = Math.atan2(-ux, uy)
  const fShow = Math.max(0, Math.min(PR_MAX_N, Number(reading) || 0))
  ctx.save()
  ctx.translate(hookX, hookY)
  ctx.rotate(phi)
  // ---- 挂钩（金属环）----
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(0, -11)
  ctx.lineTo(0, -5.5)
  ctx.strokeStyle = '#37474F'
  ctx.lineWidth = 4
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(0, -3, 3.5, Math.PI * 0.35, Math.PI * 1.85)
  ctx.strokeStyle = '#37474F'
  ctx.lineWidth = 4
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(0, -11)
  ctx.lineTo(0, -5.5)
  ctx.strokeStyle = '#CFD8DC'
  ctx.lineWidth = 2.3
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(0, -3, 3.5, Math.PI * 0.35, Math.PI * 1.85)
  ctx.strokeStyle = '#CFD8DC'
  ctx.lineWidth = 2.3
  ctx.stroke()
  // ---- 挂环（外端）----
  const mg = ctx.createLinearGradient(-6, 0, 6, 0)
  mg.addColorStop(0, '#7C8B96')
  mg.addColorStop(0.4, '#F5F7F9')
  mg.addColorStop(1, '#8A97A2')
  ctx.beginPath()
  ctx.moveTo(0, -92)
  ctx.lineTo(0, -88)
  ctx.strokeStyle = '#37474F'
  ctx.lineWidth = 4.2
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(0, -92)
  ctx.lineTo(0, -88)
  ctx.strokeStyle = '#B0BEC5'
  ctx.lineWidth = 2.5
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(0, -97, 5.4, 0, Math.PI * 2)
  ctx.strokeStyle = '#37474F'
  ctx.lineWidth = 4.4
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(0, -97, 5.4, 0, Math.PI * 2)
  ctx.strokeStyle = mg
  ctx.lineWidth = 2.8
  ctx.stroke()
  // ---- 绿色外壳 ----
  const g = ctx.createLinearGradient(-14, 0, 14, 0)
  g.addColorStop(0, '#4FC084')
  g.addColorStop(0.35, '#2E9B57')
  g.addColorStop(1, '#1A713F')
  rr(ctx, -14, -88, 28, 80, 9)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#12532E'
  ctx.lineWidth = 1.4
  ctx.stroke()
  rr(ctx, -11, -84, 3.4, 72, 1.7)
  ctx.fillStyle = 'rgba(255,255,255,0.2)'
  ctx.fill()
  // ---- 白刻度板 ----
  rr(ctx, -9, -83, 18, 68, 3.2)
  ctx.fillStyle = '#FCFEFC'
  ctx.fill()
  ctx.strokeStyle = '#C8D3CC'
  ctx.lineWidth = 0.8
  ctx.stroke()
  // 刻度：0 N 在靠挂环端（局部 y=−78），5 N 在靠挂钩端（y=−22）；分度 0.2 N
  const yOf = (f) => -78 + (f / PR_MAX_N) * 56
  for (let i = 0; i <= 25; i += 1) {
    const f = i * 0.2
    const y = yOf(f)
    const isInt = i % 5 === 0
    ctx.beginPath()
    ctx.moveTo(-8.2, y)
    ctx.lineTo(isInt ? -3.0 : -5.4, y)
    ctx.strokeStyle = isInt ? '#263238' : '#8A9BA5'
    ctx.lineWidth = isInt ? 1.15 : 0.8
    ctx.stroke()
    if (isInt) txt(ctx, String(Math.round(f)), 3.0, y, { color: '#1F2D36', fs: 5.6, weight: 800, align: 'center', font: MONO })
  }
  // 红指针
  const py = yOf(fShow)
  rr(ctx, -9.4, py - 1.6, 18.8, 3.2, 1.3)
  ctx.fillStyle = '#D32F2F'
  ctx.fill()
  rr(ctx, -8.4, py - 1.2, 3.2, 2.2, 1)
  ctx.fillStyle = 'rgba(255,255,255,0.45)'
  ctx.fill()
  ctx.restore()

  // ---- 读数标签（不随旋转；深底药丸放在外壳外侧）----
  if (label) {
    const awayX = -ux
    const awayY = -uy
    const perpX = awayY
    const perpY = -awayX
    const cx = hookX + awayX * 48 + perpX * perpOff
    const cy = hookY + awayY * 48 + perpY * perpOff
    ctx.save()
    ctx.font = `800 ${labelFs}px ${FONT}`
    const tw = ctx.measureText(label).width
    const bw = tw + 15
    const bh = labelFs + 9.5
    rr(ctx, cx - bw / 2, cy - bh / 2, bw, bh, bh / 2)
    ctx.fillStyle = 'rgba(30,42,48,0.9)'
    ctx.fill()
    ctx.strokeStyle = labelColor
    ctx.lineWidth = 1.1
    ctx.stroke()
    ctx.fillStyle = labelColor
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(label, cx, cy + 0.5)
    ctx.restore()
  }
}

/* ================================================================== */
/* 铅笔线 / 箭头 / O 点 / 目标 O / 夹角弧                               */
/* ================================================================== */
export function drawPrRay(ctx, dir, len, { color = '#5D6D7E', width = 1.3, alpha = 0.7 } = {}) {
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.setLineDash([5, 4])
  ctx.beginPath()
  ctx.moveTo(PR_O.x + dir.x * 3, PR_O.y + dir.y * 3)
  ctx.lineTo(PR_O.x + dir.x * len, PR_O.y + dir.y * len)
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.stroke()
  ctx.restore()
}

export function drawPrArrow(ctx, x0, y0, x1, y1, color, { width = 3, dashed = false, alpha = 1, head = 9, halo = true } = {}) {
  const dx = x1 - x0
  const dy = y1 - y0
  const len = Math.hypot(dx, dy)
  if (len < 0.6) return
  const ux = dx / len
  const uy = dy / len
  const hd = Math.min(head, len * 0.76)
  const hx = x1 - ux * hd * 0.82
  const hy = y1 - uy * hd * 0.82
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.lineCap = 'round'
  if (halo) {
    ctx.beginPath()
    ctx.moveTo(x0, y0)
    ctx.lineTo(hx, hy)
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'
    ctx.lineWidth = width + 2.8
    if (dashed) ctx.setLineDash([6, 4])
    ctx.stroke()
    ctx.setLineDash([])
  }
  ctx.beginPath()
  ctx.moveTo(x0, y0)
  ctx.lineTo(hx, hy)
  ctx.strokeStyle = color
  ctx.lineWidth = width
  if (dashed) ctx.setLineDash([7, 4.5])
  ctx.stroke()
  ctx.setLineDash([])
  const ang = Math.atan2(uy, ux)
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x1 - Math.cos(ang - 0.42) * hd, y1 - Math.sin(ang - 0.42) * hd)
  ctx.lineTo(x1 - Math.cos(ang) * hd * 0.55, y1 - Math.sin(ang) * hd * 0.55)
  ctx.lineTo(x1 - Math.cos(ang + 0.42) * hd, y1 - Math.sin(ang + 0.42) * hd)
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
  ctx.restore()
}

export function drawPrO(ctx) {
  ctx.save()
  ctx.beginPath()
  ctx.arc(PR_O.x, PR_O.y, 3.0, 0, Math.PI * 2)
  ctx.fillStyle = '#263238'
  ctx.fill()
  ctx.restore()
  haloText(ctx, 'O', PR_O.x - 9, PR_O.y - 12, { color: '#263238', fs: 11.5, align: 'right', weight: 900 })
}

export function drawPrTargetO(ctx) {
  ctx.save()
  ctx.setLineDash([4, 3.5])
  ctx.beginPath()
  ctx.arc(PR_O.x, PR_O.y, 11, 0, Math.PI * 2)
  ctx.strokeStyle = '#FFB300'
  ctx.lineWidth = 1.7
  ctx.stroke()
  ctx.setLineDash([])
  ctx.beginPath()
  ctx.moveTo(PR_O.x - 15, PR_O.y)
  ctx.lineTo(PR_O.x + 15, PR_O.y)
  ctx.moveTo(PR_O.x, PR_O.y - 15)
  ctx.lineTo(PR_O.x, PR_O.y + 15)
  ctx.strokeStyle = 'rgba(255,179,0,0.75)'
  ctx.lineWidth = 1.3
  ctx.stroke()
  ctx.restore()
  pillTag(ctx, '同一位置 O', PR_O.x + 19, PR_O.y - 1, { color: '#E65100', fs: 9.2, bg: 'rgba(255,246,225,0.95)', stroke: '#FFB300' })
}

export function drawPrAngle(ctx, s) {
  const a1 = Math.atan2(s.d1.y, s.d1.x)
  const a2 = Math.atan2(s.d2.y, s.d2.x)
  ctx.save()
  ctx.beginPath()
  ctx.arc(PR_O.x, PR_O.y, 24, a2, a1, false)
  ctx.strokeStyle = '#607D8B'
  ctx.lineWidth = 1.4
  ctx.stroke()
  ctx.restore()
  pillTag(ctx, `φ = ${s.phi}°`, PR_O.x + 44, PR_O.y + 6, { color: '#37474F', fs: 9.2, stroke: '#B0BEC5' })
}

/* ================================================================== */
/* 作图：F₁、F₂ 图示 → 虚线补全平行四边形 → 对角线 F                    */
/*   p ∈ [0, 1]：0–0.30 F₁ ｜ 0.30–0.55 F₂ ｜ 0.55–0.78 虚线 ｜ 0.78–1 对角线 */
/* ================================================================== */
export const PR_DIAG_SPLIT = [0.30, 0.55, 0.78, 1.0]

export function diagTips(s) {
  const O = PR_O
  return {
    E1: { x: O.x + s.F1 * PR_PPU * s.d1.x, y: O.y + s.F1 * PR_PPU * s.d1.y },
    E2: { x: O.x + s.F2 * PR_PPU * s.d2.x, y: O.y + s.F2 * PR_PPU * s.d2.y },
    FT: { x: O.x, y: O.y + s.F * PR_PPU },
  }
}

export function drawPrDiag(ctx, s, p, { labels = true } = {}) {
  const O = PR_O
  const { E1, E2, FT } = diagTips(s)
  const pp = clamp01(p)
  const pA = clamp01(pp / PR_DIAG_SPLIT[0])
  const pB = clamp01((pp - PR_DIAG_SPLIT[0]) / (PR_DIAG_SPLIT[1] - PR_DIAG_SPLIT[0]))
  const pD = clamp01((pp - PR_DIAG_SPLIT[1]) / (PR_DIAG_SPLIT[2] - PR_DIAG_SPLIT[1]))
  const pE = clamp01((pp - PR_DIAG_SPLIT[2]) / (PR_DIAG_SPLIT[3] - PR_DIAG_SPLIT[2]))
  // F₁、F₂ 图示
  if (pA > 0) drawPrArrow(ctx, O.x, O.y, lerp(O.x, E1.x, pA), lerp(O.y, E1.y, pA), PR_COL.F1, { width: 3.0, head: 8.5 })
  if (pB > 0) drawPrArrow(ctx, O.x, O.y, lerp(O.x, E2.x, pB), lerp(O.y, E2.y, pB), PR_COL.F2, { width: 3.0, head: 8.5 })
  // 平行四边形两条虚线边
  if (pD > 0) {
    ctx.save()
    ctx.setLineDash([6, 4])
    ctx.strokeStyle = 'rgba(106,27,154,0.78)'
    ctx.lineWidth = 1.8
    ctx.beginPath()
    ctx.moveTo(E1.x, E1.y)
    ctx.lineTo(lerp(E1.x, FT.x, pD), lerp(E1.y, FT.y, pD))
    ctx.moveTo(E2.x, E2.y)
    ctx.lineTo(lerp(E2.x, FT.x, pD), lerp(E2.y, FT.y, pD))
    ctx.stroke()
    ctx.restore()
  }
  // 对角线 F（作图合力，虚线紫）
  if (pE > 0) drawPrArrow(ctx, O.x, O.y, lerp(O.x, FT.x, pE), lerp(O.y, FT.y, pE), PR_COL.F, { width: 3.3, dashed: true, head: 10, halo: false })
  if (labels) {
    // 顶点标签放在分力箭头的「外侧」（F₁ 在左、F₂ 在右），避免压住箭头尖和平行四边形的虚线边
    if (pA >= 0.99) pillTag(ctx, `F₁ = ${s.F1.toFixed(1)} N`, E1.x - 7, E1.y, { color: '#BF360C', fs: 10.4, align: 'right', stroke: '#FFCC80' })
    if (pB >= 0.99) pillTag(ctx, `F₂ = ${s.F2.toFixed(1)} N`, E2.x + 7, E2.y, { color: '#00695C', fs: 10.4, align: 'left', stroke: '#80CBC4' })
    if (pE >= 0.99) pillTag(ctx, `F（作图）= ${s.F.toFixed(2)} N`, O.x + 9, FT.y + 13, { color: '#4A148C', fs: 10.4, stroke: '#CE93D8' })
  }
}

/* ================================================================== */
/* 组合绘制：一次拉动的整套画面（Tab1 / Tab2 共用）                       */
/* ================================================================== */
export function drawPrTrial(ctx, o = {}) {
  const {
    planId = 'A',
    knot = PR_O,
    read1 = 0,
    read2 = 0,
    readFp = 0,
    scales = 'both', // both | single | none
    rays = 0, // 0 无 ｜ 1 两绳方向 ｜ 2 两绳 + 竖直方向
    oMark = false,
    fpArrow = 0, // 0..1 红色 F′ 实测箭头
    diag = null, // { p }
    target = false,
    showBoard = true,
    showBand = true,
    showAngle = false,
    fps: _fps = 0,
  } = o
  void _fps
  const s = solvedFor(planId)
  if (showBoard) drawPrBoard(ctx)
  if (target) drawPrTargetO(ctx)
  if (rays >= 1) {
    drawPrRay(ctx, s.d1, PR_STRING - 6)
    drawPrRay(ctx, s.d2, PR_STRING - 6)
  }
  if (rays >= 2) drawPrRay(ctx, { x: 0, y: 1 }, PR_STRING)
  if (showBand) drawPrBand(ctx, knot)
  if (oMark) drawPrO(ctx)
  if (showAngle) drawPrAngle(ctx, s)
  // F′ 实测箭头（红实线）
  if (fpArrow > 0) {
    const L = s.Fp * PR_PPU * clamp01(fpArrow)
    drawPrArrow(ctx, PR_O.x, PR_O.y, PR_O.x, PR_O.y + L, PR_COL.Fp, { width: 3.2, head: 9.5 })
  }
  if (diag && diag.p > 0) drawPrDiag(ctx, s, diag.p, { labels: true })
  // F′ 标签（与 F 标签同高，左右分开）
  if (fpArrow >= 0.99) {
    const tipY = PR_O.y + Math.max(s.F, s.Fp) * PR_PPU
    pillTag(ctx, `F′（实测）= ${s.Fp.toFixed(1)} N`, PR_O.x - 9, tipY + 13, { color: '#B71C1C', fs: 10.4, align: 'right', stroke: '#EF9A9A' })
  }
  // 细绳与测力计
  if (scales === 'both') {
    const H1x = knot.x + PR_STRING * s.d1.x
    const H1y = knot.y + PR_STRING * s.d1.y
    const H2x = knot.x + PR_STRING * s.d2.x
    const H2y = knot.y + PR_STRING * s.d2.y
    drawPrString(ctx, knot.x, knot.y, H1x, H1y)
    drawPrString(ctx, knot.x, knot.y, H2x, H2y)
    drawPrDynamometer(ctx, {
      hookX: H1x, hookY: H1y, towardX: knot.x, towardY: knot.y, reading: read1,
      label: `F₁ = ${read1.toFixed(1)} N`, labelColor: PR_COL.F1L, perpOff: 26,
    })
    drawPrDynamometer(ctx, {
      hookX: H2x, hookY: H2y, towardX: knot.x, towardY: knot.y, reading: read2,
      label: `F₂ = ${read2.toFixed(1)} N`, labelColor: PR_COL.F2L, perpOff: 26,
    })
  } else if (scales === 'single') {
    const Hx = knot.x
    const Hy = knot.y + PR_STRING
    drawPrString(ctx, knot.x, knot.y, Hx, Hy)
    drawPrDynamometer(ctx, {
      hookX: Hx, hookY: Hy, towardX: knot.x, towardY: knot.y, reading: readFp,
      label: `F′ = ${readFp.toFixed(1)} N`, labelColor: PR_COL.FpL, perpOff: 58,
    })
  }
}

/* ================================================================== */
/* 右侧读数卡 / 比较条 / 图例（Tab2 画布右侧一列：x 152..342）            */
/* ================================================================== */
export function drawPrReadCards(ctx, cards, { x = 152, y = -152, cols = 2, cw = 92, ch = 46, gapX = 6, gapY = 8 } = {}) {
  cards.forEach((c, i) => {
    const cx = x + (i % cols) * (cw + gapX)
    const cy = y + Math.floor(i / cols) * (ch + gapY)
    card(ctx, cx, cy, cw, ch, { r: 9, fill: 'rgba(255,255,255,0.96)', stroke: c.stroke || '#DDE5ED', lw: 1.15 })
    rr(ctx, cx + 1, cy + 9, 3.2, ch - 18, 1.6)
    ctx.fillStyle = c.color || '#607D8B'
    ctx.fill()
    txt(ctx, c.label, cx + 10, cy + 12.5, { color: '#78909C', fs: 8.4, weight: 800 })
    txt(ctx, c.val, cx + cw - 8, cy + 23, { color: c.valColor || c.color || '#263238', fs: 15.5, weight: 900, align: 'right', font: MONO })
    if (c.sub) txt(ctx, c.sub, cx + 10, cy + 38, { color: '#607D8B', fs: 7.6, weight: 700 })
  })
}

export function drawPrCompareStrip(ctx, res, { x = 152, y = -44, w = 190, h = 38 } = {}) {
  card(ctx, x, y, w, h, {
    r: 9,
    fill: res ? 'rgba(232,245,233,0.96)' : 'rgba(255,255,255,0.9)',
    stroke: res ? '#66BB6A' : '#DDE5ED',
    lw: 1.2,
  })
  if (!res) {
    txt(ctx, '作图后显示：ΔF/F 与 Δθ', x + w / 2, y + h / 2 + 0.5, { color: '#90A4AE', fs: 8.8, weight: 700, align: 'center' })
    return
  }
  txt(ctx, `ΔF/F = ${res.relPct.toFixed(1)}% ≤ ${TOL_PCT}% ✓`, x + 10, y + 12.5, { color: '#1B5E20', fs: 9.4, weight: 800, font: MONO })
  txt(ctx, `Δθ = ${res.dTheta}° ≤ ${TOL_DEG}° ✓  与 F′ 重合`, x + 10, y + 27, { color: '#1B5E20', fs: 8.8, weight: 800 })
}

export function drawPrLegend(ctx, { x = 152, y = 2, w = 190, h = 90 } = {}) {
  card(ctx, x, y, w, h, { r: 9, fill: 'rgba(255,255,255,0.94)', stroke: '#DDE5ED', lw: 1.1 })
  txt(ctx, '图例', x + 11, y + 12.5, { color: '#78909C', fs: 8.4, weight: 900 })
  const rows = [
    { color: PR_COL.F1, dashed: false, label: 'F₁ 分力（左测力计）' },
    { color: PR_COL.F2, dashed: false, label: 'F₂ 分力（右测力计）' },
    { color: PR_COL.F, dashed: true, label: 'F 作图合力（对角线）' },
    { color: PR_COL.Fp, dashed: false, label: 'F′ 实测合力（一只测力计）' },
  ]
  rows.forEach((r, i) => {
    const ry = y + 27 + i * 16
    ctx.save()
    ctx.strokeStyle = r.color
    ctx.lineWidth = 2.6
    if (r.dashed) ctx.setLineDash([5, 3])
    ctx.beginPath()
    ctx.moveTo(x + 11, ry)
    ctx.lineTo(x + 33, ry)
    ctx.stroke()
    ctx.restore()
    txt(ctx, r.label, x + 40, ry + 0.5, { color: '#455A64', fs: 8.7, weight: 700 })
  })
}

export function drawPrBuildHelp(ctx, installed, { x = 152, y = -152, w = 190, h = 172 } = {}) {
  card(ctx, x, y, w, h, { r: 10, fill: 'rgba(255,255,255,0.96)', stroke: '#DDE5ED', lw: 1.2 })
  txt(ctx, '🧰 装配顺序（错序不行）', x + 12, y + 16, { color: '#263238', fs: 10.2, weight: 900 })
  PR_PARTS.forEach((k, i) => {
    const done = !!(installed && installed[k])
    const ry = y + 39 + i * 24
    ctx.save()
    ctx.beginPath()
    ctx.arc(x + 21, ry, 8, 0, Math.PI * 2)
    ctx.fillStyle = done ? '#2E7D32' : '#ECEFF1'
    ctx.fill()
    ctx.restore()
    txt(ctx, done ? '✓' : String(i + 1), x + 21, ry + 0.5, { color: done ? '#FFFFFF' : '#607D8B', fs: 8.6, weight: 900, align: 'center' })
    txt(ctx, PR_PART_INFO[k].name, x + 35, ry + 0.5, { color: done ? '#1B5E20' : '#37474F', fs: 9.4, weight: 800 })
  })
  txt(ctx, '提示：两只测力计先校零；', x + 12, y + h - 30, { color: '#90A4AE', fs: 7.8, weight: 700 })
  txt(ctx, '拉时测力计、细绳与木板平面平行', x + 12, y + h - 16, { color: '#90A4AE', fs: 7.8, weight: 700 })
}