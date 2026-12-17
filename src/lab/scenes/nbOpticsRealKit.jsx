/**
 * nbOpticsRealKit — 光学 Tab2「NB 模式」写实器件绘制套件（720×480 设计画布，居中坐标 x∈[-360,360] y∈[-240,240]）。
 * 目标：像 NOBOOK 一样，在深色实验台上放 1:1 写实的立体质感器件（金属高光、玻璃通透、接触阴影），
 * 器件的位移/旋转/开关全部由各 Lab 的状态量实时驱动。
 */
import { FONT, clamp } from './nbOpticsKit'

export const NB = {
  bg0: '#28323A',
  bg1: '#141A20',
  text: '#EAF2F7',
  sub: '#A8BCC9',
  amber: '#FFC857',
  orange: '#FF9E5C',
  green: '#7BE495',
  cyan: '#7FDBFF',
  red: '#FF7B6B',
  violet: '#C6A8FF',
  white: '#FFFFFF',
}

/** 深色 NB 实验台背景（在 ctx.translate 之前、以画布左上角为原点调用） */
export function drawNbBackdrop(ctx, W, H, { spotY = H * 0.42, floorY = null } = {}) {
  ctx.save()
  const g = ctx.createLinearGradient(0, 0, 0, H)
  g.addColorStop(0, NB.bg0)
  g.addColorStop(0.55, NB.bg1)
  g.addColorStop(1, '#0E1317')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  const sp = ctx.createRadialGradient(W / 2, spotY, 20, W / 2, spotY, 400)
  sp.addColorStop(0, 'rgba(150,195,225,0.20)')
  sp.addColorStop(0.55, 'rgba(110,150,180,0.06)')
  sp.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = sp
  ctx.fillRect(0, 0, W, H)
  if (floorY != null) {
    const fg = ctx.createLinearGradient(0, floorY, 0, H)
    fg.addColorStop(0, 'rgba(70,92,110,0.35)')
    fg.addColorStop(0.08, 'rgba(40,54,66,0.25)')
    fg.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = fg
    ctx.fillRect(0, floorY, W, H - floorY)
    ctx.strokeStyle = 'rgba(160,195,220,0.18)'
    ctx.lineWidth = 1
    ctx.beginPath(); ctx.moveTo(0, floorY + 0.5); ctx.lineTo(W, floorY + 0.5); ctx.stroke()
  }
  const vg = ctx.createRadialGradient(W / 2, H * 0.46, 210, W / 2, H * 0.46, 470)
  vg.addColorStop(0, 'rgba(0,0,0,0)')
  vg.addColorStop(1, 'rgba(0,0,0,0.46)')
  ctx.fillStyle = vg
  ctx.fillRect(0, 0, W, H)
  ctx.restore()
}

/* ================= 小工具 ================= */

function steelH(ctx, x, y0, y1, w) {
  const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0)
  g.addColorStop(0, '#4E5A64')
  g.addColorStop(0.28, '#C3CED6')
  g.addColorStop(0.46, '#EEF3F6')
  g.addColorStop(0.62, '#8E9CA7')
  g.addColorStop(0.85, '#3D4852')
  g.addColorStop(1, '#232B32')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.roundRect(x - w / 2, y0, w, y1 - y0, w / 2); ctx.fill()
  ctx.strokeStyle = 'rgba(8,12,16,0.55)'
  ctx.lineWidth = 0.8
  ctx.stroke()
}

function screw(ctx, x, y, r, gold = false) {
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 0.3, x, y, r)
  if (gold) { g.addColorStop(0, '#FFE9B0'); g.addColorStop(0.55, '#D3A548'); g.addColorStop(1, '#6D4E17') }
  else { g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.5, '#9BA9B4'); g.addColorStop(1, '#3F4A54') }
  ctx.fillStyle = g
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = 'rgba(10,14,18,0.75)'; ctx.lineWidth = 0.8; ctx.stroke()
  ctx.strokeStyle = 'rgba(20,26,32,0.65)'; ctx.lineWidth = 1
  ctx.beginPath(); ctx.moveTo(x - r * 0.55, y); ctx.lineTo(x + r * 0.55, y); ctx.stroke()
}

/* ================= 光具座（NB 黑色导轨 + 银色刻度尺 + 端头支架） ================= */

export function drawBenchReal(ctx, {
  x0 = -300, x1 = 300, topY = 92, h = 28,
  zeroX = -300, pxPerCm = 6, cmFrom = 0, cmTo = 100, tag = '光具座',
} = {}) {
  ctx.save()
  const w = x1 - x0
  const bot = topY + h
  /* 桌面接触阴影 */
  const sh = ctx.createLinearGradient(0, bot + 2, 0, bot + 16)
  sh.addColorStop(0, 'rgba(0,0,0,0.50)'); sh.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = sh
  ctx.beginPath(); ctx.roundRect(x0 - 26, bot + 2, w + 52, 14, 7); ctx.fill()

  /* 端头支架（左右黑色铸造脚） */
  for (const side of [-1, 1]) {
    const ex = side < 0 ? x0 - 2 : x1 + 2
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(ex - side * 4, topY - 11)
    ctx.lineTo(ex + side * 26, topY - 3)
    ctx.lineTo(ex + side * 30, bot + 9)
    ctx.lineTo(ex - side * 2, bot + 3)
    ctx.closePath()
    const eg = ctx.createLinearGradient(0, topY - 11, 0, bot + 9)
    eg.addColorStop(0, '#5A656F'); eg.addColorStop(0.32, '#2C343B'); eg.addColorStop(1, '#080B0E')
    ctx.fillStyle = eg; ctx.fill()
    ctx.strokeStyle = 'rgba(5,8,10,0.95)'; ctx.lineWidth = 1.2; ctx.stroke()
    ctx.strokeStyle = 'rgba(210,225,235,0.35)'; ctx.lineWidth = 1.3
    ctx.beginPath(); ctx.moveTo(ex - side * 1, topY - 9.5); ctx.lineTo(ex + side * 24, topY - 2); ctx.stroke()
    screw(ctx, ex + side * 13, topY + 6, 2.2)
    screw(ctx, ex + side * 15, bot - 2, 2.2)
    ctx.restore()
  }

  /* 导轨顶面（黑色阳极氧化铝，带高光棱） */
  const tg = ctx.createLinearGradient(0, topY - 2, 0, topY + 8)
  tg.addColorStop(0, '#66757F'); tg.addColorStop(0.25, '#37424A'); tg.addColorStop(1, '#171D22')
  ctx.fillStyle = tg
  ctx.beginPath(); ctx.roundRect(x0, topY - 2, w, 10, 2); ctx.fill()
  ctx.strokeStyle = 'rgba(4,7,9,0.9)'; ctx.lineWidth = 1; ctx.stroke()
  ctx.strokeStyle = 'rgba(225,240,250,0.35)'; ctx.lineWidth = 1
  ctx.beginPath(); ctx.moveTo(x0 + 4, topY - 0.6); ctx.lineTo(x1 - 4, topY - 0.6); ctx.stroke()

  /* 刻度面板（银色拉丝铝底） */
  const sy = topY + 8
  const sh2 = bot - sy
  const sg = ctx.createLinearGradient(0, sy, 0, bot)
  sg.addColorStop(0, '#F4F7F9'); sg.addColorStop(0.18, '#DDE4E9'); sg.addColorStop(0.62, '#C3CDD4'); sg.addColorStop(1, '#8D9AA4')
  ctx.fillStyle = sg
  ctx.beginPath(); ctx.roundRect(x0 + 2, sy, w - 4, sh2, 2); ctx.fill()
  ctx.strokeStyle = 'rgba(10,14,18,0.85)'; ctx.lineWidth = 1; ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 0.8
  ctx.beginPath(); ctx.moveTo(x0 + 6, sy + 1.2); ctx.lineTo(x1 - 6, sy + 1.2); ctx.stroke()

  /* 刻度线与数字 */
  ctx.save()
  ctx.beginPath(); ctx.rect(x0 + 3, sy + 1, w - 6, sh2 - 2); ctx.clip()
  ctx.strokeStyle = 'rgba(22,30,36,0.88)'
  ctx.fillStyle = 'rgba(22,30,36,0.92)'
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  const minorStep = pxPerCm >= 12 ? 0.5 : 1
  for (let c = cmFrom; c <= cmTo + 1e-6; c += minorStep) {
    const x = zeroX + c * pxPerCm
    if (x < x0 + 4 || x > x1 - 4) continue
    const whole = Math.abs(c - Math.round(c)) < 1e-6
    const big = whole && Math.round(c) % 10 === 0
    const mid = whole && Math.round(c) % 5 === 0
    ctx.lineWidth = big ? 1.4 : mid ? 1.1 : 0.7
    ctx.beginPath()
    ctx.moveTo(x, bot - 1.2)
    ctx.lineTo(x, bot - 1.2 - (big ? sh2 - 9 : mid ? 9 : 5.2))
    ctx.stroke()
    if (big) {
      ctx.font = `800 8px ${FONT}`
      ctx.fillText(String(Math.round(c)), x, sy + 6.6)
    }
  }
  ctx.restore()
  if (tag) {
    ctx.save()
    ctx.font = `800 6.8px ${FONT}`
    ctx.fillStyle = 'rgba(220,232,240,0.62)'
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    ctx.fillText(tag.toUpperCase(), x0 + 10, topY - 4.5)
    ctx.restore()
  }
  ctx.restore()
}

/** 滑块小车 + 立柱（画在导轨之上、器材之下） */
export function drawRiderReal(ctx, x, {
  railTop = 92, railH = 28, postTop = 60, postW = 5, w = 28, clampTop = true, alpha = 1,
} = {}) {
  if (alpha <= 0.02) return
  ctx.save()
  ctx.globalAlpha *= alpha
  steelH(ctx, x, postTop, railTop + 4, postW)
  /* 滑块主体（骑在导轨上，遮住一段刻度） */
  const y = railTop - 2
  const bh = railH + 2
  const g = ctx.createLinearGradient(0, y, 0, y + bh)
  g.addColorStop(0, '#7B8894'); g.addColorStop(0.18, '#414C55'); g.addColorStop(0.6, '#232B31'); g.addColorStop(1, '#0A0D10')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.roundRect(x - w / 2, y, w, bh, 4); ctx.fill()
  ctx.strokeStyle = 'rgba(4,6,8,0.95)'; ctx.lineWidth = 1; ctx.stroke()
  ctx.strokeStyle = 'rgba(225,240,250,0.32)'; ctx.lineWidth = 1
  ctx.beginPath(); ctx.moveTo(x - w / 2 + 3, y + 1.6); ctx.lineTo(x + w / 2 - 3, y + 1.6); ctx.stroke()
  screw(ctx, x - w / 2 + 5.5, y + bh * 0.55, 2)
  screw(ctx, x + w / 2 - 5.5, y + bh * 0.55, 2)
  /* 铜色旋紧旋钮 */
  screw(ctx, x + w / 2 + 2.5, y + bh * 0.30, 3.2, true)
  if (clampTop) {
    ctx.fillStyle = '#1A2127'
    ctx.beginPath(); ctx.roundRect(x - 7, postTop - 5, 14, 9, 2.5); ctx.fill()
    ctx.strokeStyle = 'rgba(160,180,195,0.35)'; ctx.lineWidth = 0.8; ctx.stroke()
  }
  ctx.restore()
}

/* ================= 写实蜡烛（红蜡 / 米白蜡） ================= */

function flameShape(ctx, x, yBase, fh, hw, lean = 0) {
  ctx.beginPath()
  ctx.moveTo(x, yBase)
  ctx.bezierCurveTo(x + hw * 1.05, yBase - fh * 0.30, x + hw * 0.95 + lean, yBase - fh * 0.72, x + lean, yBase - fh)
  ctx.bezierCurveTo(x - hw * 0.95 + lean, yBase - fh * 0.72, x - hw * 1.05, yBase - fh * 0.30, x, yBase)
  ctx.closePath()
}

export function drawCandleReal(ctx, x, baseY, {
  w = 10.8, h = 25.2, lit = true, clock = 0, alpha = 1, wax = 'red',
  flameH = 9.6, wick = 1.8, holder = false, shadow = true, glow = true,
} = {}) {
  if (alpha <= 0.02) return
  const hw = w / 2
  const top = baseY - h
  ctx.save()
  ctx.globalAlpha *= alpha

  if (shadow) {
    /* 底座接触阴影 */
    const sg = ctx.createRadialGradient(x, baseY + 3, 1, x, baseY + 3, hw * 2.4)
    sg.addColorStop(0, 'rgba(0,0,0,0.55)'); sg.addColorStop(0.55, 'rgba(0,0,0,0.25)'); sg.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = sg
    ctx.beginPath(); ctx.ellipse(x, baseY + 3, hw * 2.4, 4.5, 0, 0, Math.PI * 2); ctx.fill()
  }
  if (holder) {
    const hg = ctx.createLinearGradient(0, baseY - 3, 0, baseY + 6)
    hg.addColorStop(0, '#DCE4EA'); hg.addColorStop(0.5, '#8B98A3'); hg.addColorStop(1, '#3C464F')
    ctx.fillStyle = hg
    ctx.beginPath(); ctx.roundRect(x - hw - 4.5, baseY - 2.5, w + 9, 7, 3); ctx.fill()
    ctx.strokeStyle = 'rgba(8,12,16,0.8)'; ctx.lineWidth = 1; ctx.stroke()
  }

  /* 蜡身圆柱渐变 */
  const g = ctx.createLinearGradient(x - hw, 0, x + hw, 0)
  if (wax === 'red') {
    g.addColorStop(0, '#561007'); g.addColorStop(0.16, '#A31D0F'); g.addColorStop(0.38, '#E23A1E')
    g.addColorStop(0.55, '#FF7A4F'); g.addColorStop(0.72, '#D6331B'); g.addColorStop(0.9, '#8C180C'); g.addColorStop(1, '#4A0C05')
  } else {
    g.addColorStop(0, '#7B6949'); g.addColorStop(0.18, '#C6B086'); g.addColorStop(0.4, '#FFF3D9')
    g.addColorStop(0.58, '#FFFBF0'); g.addColorStop(0.8, '#D7C298'); g.addColorStop(1, '#7E6C4C')
  }
  ctx.fillStyle = g
  ctx.beginPath(); ctx.roundRect(x - hw, top, w, h, [hw * 0.5, hw * 0.5, 2.5, 2.5]); ctx.fill()
  ctx.strokeStyle = wax === 'red' ? 'rgba(46,8,4,0.7)' : 'rgba(92,78,54,0.6)'
  ctx.lineWidth = 0.9; ctx.stroke()
  /* 柱面高光条 */
  const yy = ctx.createLinearGradient(x - hw, 0, x + hw, 0)
  yy.addColorStop(0.42, 'rgba(255,255,255,0)'); yy.addColorStop(0.52, 'rgba(255,255,255,0.55)'); yy.addColorStop(0.62, 'rgba(255,255,255,0)')
  ctx.fillStyle = yy
  ctx.beginPath(); ctx.roundRect(x - hw + 1.5, top + 2.5, w - 3, h - 4, 2); ctx.fill()
  /* 底部暗部 */
  const bg2 = ctx.createLinearGradient(0, baseY - h * 0.35, 0, baseY)
  bg2.addColorStop(0, 'rgba(0,0,0,0)'); bg2.addColorStop(1, 'rgba(0,0,0,0.35)')
  ctx.fillStyle = bg2
  ctx.beginPath(); ctx.roundRect(x - hw, top, w, h, [hw * 0.5, hw * 0.5, 2.5, 2.5]); ctx.fill()
  /* 顶部熔蜡面 */
  ctx.fillStyle = wax === 'red' ? '#FF9674' : '#FFF9EA'
  ctx.beginPath(); ctx.ellipse(x, top + 1.4, hw, hw * 0.34, 0, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = wax === 'red' ? 'rgba(110,26,12,0.55)' : 'rgba(150,128,88,0.55)'
  ctx.lineWidth = 0.9; ctx.stroke()
  ctx.fillStyle = wax === 'red' ? 'rgba(255,220,190,0.65)' : 'rgba(255,255,255,0.75)'
  ctx.beginPath(); ctx.ellipse(x, top + 2.2, hw * 0.62, hw * 0.2, 0, 0, Math.PI * 2); ctx.fill()
  /* 蜡泪 */
  ctx.strokeStyle = wax === 'red' ? 'rgba(255,186,150,0.85)' : 'rgba(255,252,240,0.92)'
  ctx.lineCap = 'round'
  ctx.lineWidth = Math.max(1.4, w * 0.16)
  ctx.beginPath(); ctx.moveTo(x - hw * 0.42, top + 3); ctx.lineTo(x - hw * 0.42, top + h * 0.22); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(x + hw * 0.3, top + 2.6); ctx.lineTo(x + hw * 0.3, top + h * 0.14); ctx.stroke()

  /* 烛芯 + 火焰 */
  const wickTop = top - wick
  ctx.strokeStyle = '#2A1D14'; ctx.lineWidth = Math.max(1.2, w * 0.12); ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(x, top + 0.4); ctx.lineTo(x + 0.3, wickTop); ctx.stroke()
  if (lit) {
    const fl = 1 + 0.04 * Math.sin(clock * 8 + x * 0.05)
    const fh = flameH * fl
    const fw = flameH * 0.52
    const lean = Math.sin(clock * 5.2 + x * 0.03) * fh * 0.08
    const fcy = wickTop - fh * 0.42
    if (glow) {
      const gg = ctx.createRadialGradient(x, fcy, 1, x, fcy, fh * 2.8)
      gg.addColorStop(0, 'rgba(255,170,70,0.55)'); gg.addColorStop(0.35, 'rgba(255,140,50,0.20)'); gg.addColorStop(1, 'rgba(255,140,50,0)')
      ctx.fillStyle = gg
      ctx.beginPath(); ctx.arc(x, fcy, fh * 2.8, 0, Math.PI * 2); ctx.fill()
    }
    flameShape(ctx, x, wickTop + 1.2, fh, fw, lean)
    const fg = ctx.createRadialGradient(x + lean * 0.4, wickTop - fh * 0.28, 0.5, x, wickTop - fh * 0.42, fh * 1.05)
    fg.addColorStop(0, '#FFFDEB'); fg.addColorStop(0.28, '#FFF2A6'); fg.addColorStop(0.55, '#FFD24A')
    fg.addColorStop(0.8, '#FF9420'); fg.addColorStop(1, 'rgba(255,96,26,0.75)')
    ctx.fillStyle = fg; ctx.fill()
    ctx.strokeStyle = 'rgba(255,210,120,0.55)'; ctx.lineWidth = 0.8; ctx.stroke()
    flameShape(ctx, x + lean * 0.25, wickTop - 0.4, fh * 0.46, fw * 0.42, lean * 0.4)
    ctx.fillStyle = 'rgba(255,253,232,0.95)'; ctx.fill()
  }
  ctx.restore()
}

/* 烛焰中心距烛台底的高度（供三心同高计算引用） */
export function candleFlameCenterOffset(h, wick = 1.8, flameH = 9.6) {
  return h + wick + flameH / 2
}

/* ================= 写实凸/凹透镜（黑色镜圈 + 玻璃 + 立柱） ================= */

export function drawLensReal(ctx, {
  x, axisY, halfH = 15, kind = 'convex', postBottom = 92, alpha = 1, ring = true,
} = {}) {
  if (alpha <= 0.02) return
  const R = halfH + (ring ? 3.2 : 0)
  ctx.save()
  ctx.globalAlpha *= alpha
  /* 立柱（在镜圈后面） */
  steelH(ctx, x, axisY + halfH - 1, postBottom + 2, 5)
  if (ring) {
    /* 黑色镜框（带金属斜边高光） */
    const rg = ctx.createLinearGradient(x - R, axisY - R, x + R, axisY + R)
    rg.addColorStop(0, '#5B6771'); rg.addColorStop(0.3, '#232A30'); rg.addColorStop(0.65, '#0E1216'); rg.addColorStop(1, '#3A444D')
    ctx.fillStyle = rg
    ctx.beginPath(); ctx.arc(x, axisY, R, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = 'rgba(4,6,8,0.95)'; ctx.lineWidth = 1.2; ctx.stroke()
    ctx.strokeStyle = 'rgba(235,245,252,0.38)'; ctx.lineWidth = 1.2
    ctx.beginPath(); ctx.arc(x, axisY, R - 1, Math.PI * 1.08, Math.PI * 1.55); ctx.stroke()
    /* 镜圈固定螺丝 */
    screw(ctx, x, axisY + R - 0.5, 2)
  }
  /* 镜片玻璃（裁剪到内圆） */
  const gR = halfH - 0.6
  ctx.save()
  ctx.beginPath(); ctx.arc(x, axisY, gR, 0, Math.PI * 2); ctx.clip()
  /* 玻璃底色 */
  const base = ctx.createLinearGradient(x - gR, axisY - gR, x + gR, axisY + gR)
  base.addColorStop(0, 'rgba(64,110,140,0.55)'); base.addColorStop(0.45, 'rgba(150,205,235,0.42)'); base.addColorStop(1, 'rgba(50,96,128,0.55)')
  ctx.fillStyle = base
  ctx.fillRect(x - gR, axisY - gR, gR * 2, gR * 2)

  ctx.beginPath()
  if (kind === 'convex') {
    ctx.moveTo(x, axisY - gR)
    ctx.bezierCurveTo(x + gR * 0.62, axisY - gR * 0.62, x + gR * 0.62, axisY + gR * 0.62, x, axisY + gR)
    ctx.bezierCurveTo(x - gR * 0.62, axisY + gR * 0.62, x - gR * 0.62, axisY - gR * 0.62, x, axisY - gR)
  } else {
    const wTop = gR * 0.60
    const ctrl = gR * 0.24
    ctx.moveTo(x - wTop, axisY - gR)
    ctx.lineTo(x + wTop, axisY - gR)
    ctx.quadraticCurveTo(x - ctrl, axisY, x + wTop, axisY + gR)
    ctx.lineTo(x - wTop, axisY + gR)
    ctx.quadraticCurveTo(x + ctrl, axisY, x - wTop, axisY - gR)
  }
  ctx.closePath()
  const gg = ctx.createLinearGradient(x - gR * 0.8, 0, x + gR * 0.8, 0)
  gg.addColorStop(0, 'rgba(96,165,205,0.88)'); gg.addColorStop(0.28, 'rgba(210,240,255,0.90)')
  gg.addColorStop(0.52, 'rgba(246,253,255,0.94)'); gg.addColorStop(0.78, 'rgba(150,208,236,0.86)'); gg.addColorStop(1, 'rgba(76,140,180,0.9)')
  ctx.fillStyle = gg; ctx.fill()
  ctx.strokeStyle = 'rgba(225,248,255,0.95)'; ctx.lineWidth = 1.4; ctx.stroke()
  /* 镜片内部折射暗边 & 高光弧 */
  ctx.strokeStyle = 'rgba(40,90,120,0.55)'; ctx.lineWidth = 1.2
  ctx.beginPath(); ctx.ellipse(x + gR * 0.1, axisY + gR * 0.12, gR * 0.24, gR * 0.5, 0.18, 0.3, Math.PI * 1.25); ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(x - gR * 0.28, axisY - gR * 0.5); ctx.quadraticCurveTo(x - gR * 0.12, axisY - gR * 0.66, x + gR * 0.12, axisY - gR * 0.62); ctx.stroke()
  ctx.restore()
  /* 镜片边缘环 */
  ctx.strokeStyle = 'rgba(15,22,28,0.9)'; ctx.lineWidth = 1.4
  ctx.beginPath(); ctx.arc(x, axisY, gR + 0.6, 0, Math.PI * 2); ctx.stroke()
  ctx.restore()
}

/* ================= 写实光屏（白屏 + 铝框 + 立柱） ================= */

export function drawScreenReal(ctx, {
  x, top, bottom, w = 72, postBottom = 92, alpha = 1, grain = true,
} = {}) {
  if (alpha <= 0.02) return
  const h = bottom - top
  ctx.save()
  ctx.globalAlpha *= alpha
  /* 立柱（屏后） */
  steelH(ctx, x, bottom - 6, postBottom + 2, 5)
  /* 底部夹座 */
  ctx.fillStyle = '#1A2127'
  ctx.beginPath(); ctx.roundRect(x - 9, bottom - 8, 18, 9, 2.5); ctx.fill()
  ctx.strokeStyle = 'rgba(160,185,200,0.4)'; ctx.lineWidth = 0.8; ctx.stroke()
  screw(ctx, x + 8, bottom - 4, 2.4, true)
  /* 铝合金外框 */
  const fg = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0)
  fg.addColorStop(0, '#8D9AA5'); fg.addColorStop(0.12, '#DEE5EA'); fg.addColorStop(0.5, '#AAB6C0'); fg.addColorStop(0.88, '#E7EDF1'); fg.addColorStop(1, '#7C8994')
  ctx.fillStyle = fg
  ctx.beginPath(); ctx.roundRect(x - w / 2, top, w, h, 3); ctx.fill()
  ctx.strokeStyle = 'rgba(10,14,18,0.85)'; ctx.lineWidth = 1.2; ctx.stroke()
  /* 白色屏面 */
  const inset = 3.2
  const sg = ctx.createLinearGradient(0, top + inset, 0, bottom - inset)
  sg.addColorStop(0, '#FFFFFF'); sg.addColorStop(0.5, '#F4F7FA'); sg.addColorStop(1, '#DCE4EA')
  ctx.fillStyle = sg
  ctx.beginPath(); ctx.roundRect(x - w / 2 + inset, top + inset, w - inset * 2, h - inset * 2, 1.8); ctx.fill()
  ctx.strokeStyle = 'rgba(110,126,140,0.7)'; ctx.lineWidth = 0.9; ctx.stroke()
  if (grain) {
    ctx.strokeStyle = 'rgba(150,165,178,0.22)'; ctx.lineWidth = 0.6
    for (let k = 1; k <= 6; k++) {
      const yy = top + inset + (h - inset * 2) * (k / 7)
      ctx.beginPath(); ctx.moveTo(x - w / 2 + inset + 4, yy); ctx.lineTo(x + w / 2 - inset - 4, yy); ctx.stroke()
    }
  }
  /* 四角螺丝 */
  const ix = w / 2 - 1.6
  screw(ctx, x - ix, top + 1.6, 1.4)
  screw(ctx, x + ix, top + 1.6, 1.4)
  screw(ctx, x - ix, bottom - 1.6, 1.4)
  screw(ctx, x + ix, bottom - 1.6, 1.4)
  /* 屏面高光边 */
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1
  ctx.beginPath(); ctx.moveTo(x - w / 2 + inset + 1, top + inset + 1); ctx.lineTo(x + w / 2 - inset - 1, top + inset + 1); ctx.stroke()
  ctx.restore()
}

/* ================= 写实激光笔（以中心点 + 指向角定位） ================= */

export function drawLaserPenReal(ctx, {
  x, y, angle = 0, len = 110, w = 14, on = true, clock = 0, label = 'LASER', alpha = 1, shadow = true,
} = {}) {
  if (alpha <= 0.02) return
  const bh = len / 2
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.translate(x, y)
  ctx.rotate(angle)
  if (shadow) {
    ctx.fillStyle = 'rgba(0,0,0,0.42)'
    ctx.beginPath(); ctx.roundRect(-bh + 4, -w / 2 + w * 0.5, len - 4, w * 0.95, w * 0.35); ctx.fill()
  }
  const bodyEnd = bh - Math.max(8, len * 0.13) /* 金属头起始 */
  /* 机身 */
  const g = ctx.createLinearGradient(0, -w / 2, 0, w / 2)
  g.addColorStop(0, '#0A0E12'); g.addColorStop(0.16, '#1E262D'); g.addColorStop(0.40, '#4B5862')
  g.addColorStop(0.55, '#2B343C'); g.addColorStop(0.82, '#12171C'); g.addColorStop(1, '#070A0D')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.roundRect(-bh, -w / 2, len - (bh - bodyEnd), w, Math.min(5, w * 0.34)); ctx.fill()
  ctx.strokeStyle = 'rgba(2,4,6,0.95)'; ctx.lineWidth = 1; ctx.stroke()
  /* 顶部反光棱线 */
  ctx.strokeStyle = 'rgba(230,244,255,0.32)'; ctx.lineWidth = Math.max(1, w * 0.1); ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(-bh + w * 0.7, -w * 0.30); ctx.lineTo(bodyEnd - w * 0.6, -w * 0.30); ctx.stroke()
  /* 尾部滚花环 & 红圈 */
  for (let i = 0; i < 4; i++) {
    const xx = -bh + w * 0.55 + i * w * 0.34
    ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 1
    ctx.beginPath(); ctx.moveTo(xx, -w / 2 + 1.2); ctx.lineTo(xx, w / 2 - 1.2); ctx.stroke()
    ctx.strokeStyle = 'rgba(220,235,245,0.22)'; ctx.lineWidth = 0.8
    ctx.beginPath(); ctx.moveTo(xx + 1, -w / 2 + 1.2); ctx.lineTo(xx + 1, w / 2 - 1.2); ctx.stroke()
  }
  ctx.fillStyle = '#C62828'
  ctx.fillRect(-bh + w * 2.05, -w / 2 + 1, Math.max(2, w * 0.22), w - 2)
  /* 黄色警示铭牌 */
  if (len >= 70) {
    const lw = Math.min(len * 0.30, w * 2.6)
    const lh = Math.min(w * 0.72, 10)
    const lx = -bh + w * 2.5
    ctx.fillStyle = '#E9C34B'
    ctx.beginPath(); ctx.roundRect(lx, -lh / 2, lw, lh, 1.6); ctx.fill()
    ctx.strokeStyle = 'rgba(60,44,10,0.65)'; ctx.lineWidth = 0.6; ctx.stroke()
    ctx.fillStyle = '#2E2408'
    ctx.font = `800 ${Math.max(5, lh * 0.62)}px ${FONT}`
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText(label, lx + lw / 2, 0.4)
  }
  /* 红色圆形开关按钮（带电源符号） */
  const bx = bh * 0.18
  const br = w * 0.33
  ctx.beginPath(); ctx.arc(bx, 0, br, 0, Math.PI * 2)
  const bg = ctx.createRadialGradient(bx - br * 0.35, -br * 0.35, 0.4, bx, 0, br)
  bg.addColorStop(0, on ? '#FF8A75' : '#8A97A1'); bg.addColorStop(0.6, on ? '#D32F2F' : '#55616B'); bg.addColorStop(1, '#2A0A08')
  ctx.fillStyle = bg; ctx.fill()
  ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineWidth = 0.9; ctx.stroke()
  ctx.strokeStyle = on ? '#FFE9E4' : '#CBD5DC'; ctx.lineWidth = Math.max(1, w * 0.08); ctx.lineCap = 'round'
  ctx.beginPath(); ctx.arc(bx, 0.4, br * 0.48, -Math.PI * 0.72, Math.PI * 0.72); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(bx, -br * 0.62); ctx.lineTo(bx, -br * 0.06); ctx.stroke()
  /* 金属出光锥头 */
  const tg = ctx.createLinearGradient(0, -w / 2, 0, w / 2)
  tg.addColorStop(0, '#7E8B96'); tg.addColorStop(0.28, '#EEF3F7'); tg.addColorStop(0.55, '#B5C0C9'); tg.addColorStop(0.82, '#6B7883'); tg.addColorStop(1, '#2F3941')
  ctx.fillStyle = tg
  ctx.beginPath()
  ctx.moveTo(bodyEnd, -w / 2 + 0.6)
  ctx.lineTo(bh - w * 0.2, -w * 0.30)
  ctx.lineTo(bh, -w * 0.20)
  ctx.lineTo(bh, w * 0.20)
  ctx.lineTo(bh - w * 0.2, w * 0.30)
  ctx.lineTo(bodyEnd, w / 2 - 0.6)
  ctx.closePath(); ctx.fill()
  ctx.strokeStyle = 'rgba(8,12,16,0.9)'; ctx.lineWidth = 1; ctx.stroke()
  /* 出光口镜片 + 激光光斑 */
  ctx.fillStyle = '#14191E'
  ctx.beginPath(); ctx.ellipse(bh - 0.6, 0, 1.5, w * 0.18, 0, 0, Math.PI * 2); ctx.fill()
  if (on) {
    const pulse = 0.85 + 0.15 * Math.sin(clock * 9)
    const ag = ctx.createRadialGradient(bh, 0, 0, bh, 0, w * 1.5)
    ag.addColorStop(0, `rgba(255,96,70,${0.95 * pulse})`)
    ag.addColorStop(0.35, `rgba(255,72,52,${0.42 * pulse})`)
    ag.addColorStop(1, 'rgba(255,70,50,0)')
    ctx.fillStyle = ag
    ctx.beginPath(); ctx.arc(bh, 0, w * 1.5, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#FFF6F2'
    ctx.beginPath(); ctx.arc(bh, 0, Math.max(1.6, w * 0.14), 0, Math.PI * 2); ctx.fill()
  }
  ctx.restore()
}

/** 激光笔出光口位置（中心 + 指向角 → 尖端坐标） */
export function laserTipAt(x, y, angle, len) {
  return { x: x + Math.cos(angle) * len / 2, y: y + Math.sin(angle) * len / 2 }
}

/* ================= 光学演示盘（白色盘面 + 镀铬外圈 + 底座） ================= */

export function drawOpticalDiscBase(ctx, { cx = 0, cy = 0, R = 150, standBottom = null, stand = true, alpha = 1 } = {}) {
  ctx.save()
  ctx.globalAlpha *= alpha
  if (stand && standBottom != null) {
    const top = cy + R + 8
    /* 底座（黑色铸铁 + 银色立柱） */
    ctx.fillStyle = 'rgba(0,0,0,0.45)'
    ctx.beginPath(); ctx.ellipse(cx, standBottom + 2, 58, 9, 0, 0, Math.PI * 2); ctx.fill()
    const sg = ctx.createLinearGradient(0, standBottom - 26, 0, standBottom + 4)
    sg.addColorStop(0, '#6B7883'); sg.addColorStop(0.35, '#333D45'); sg.addColorStop(1, '#0B0F12')
    ctx.fillStyle = sg
    ctx.beginPath()
    ctx.moveTo(cx - 48, standBottom + 3); ctx.lineTo(cx - 36, standBottom - 22); ctx.lineTo(cx + 36, standBottom - 22); ctx.lineTo(cx + 48, standBottom + 3)
    ctx.closePath(); ctx.fill()
    ctx.strokeStyle = 'rgba(2,4,6,0.9)'; ctx.lineWidth = 1.2; ctx.stroke()
    ctx.strokeStyle = 'rgba(230,242,252,0.35)'; ctx.lineWidth = 1.3
    ctx.beginPath(); ctx.moveTo(cx - 34, standBottom - 20.5); ctx.lineTo(cx + 34, standBottom - 20.5); ctx.stroke()
    screw(ctx, cx - 32, standBottom - 5, 2.6)
    screw(ctx, cx + 32, standBottom - 5, 2.6)
    steelH(ctx, cx, Math.min(top, standBottom - 22), standBottom - 20, 12)
  }
  /* 外圈镀铬金属环 */
  ctx.fillStyle = 'rgba(0,0,0,0.45)'
  ctx.beginPath(); ctx.ellipse(cx, cy + R * 0.07, R + 10, R * 0.96, 0, 0, Math.PI * 2); ctx.fill()
  const cg = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R)
  cg.addColorStop(0, '#F4F8FB'); cg.addColorStop(0.25, '#B8C4CE'); cg.addColorStop(0.5, '#F7FAFC')
  cg.addColorStop(0.75, '#8C99A4'); cg.addColorStop(1, '#DDE5EB')
  ctx.fillStyle = cg
  ctx.beginPath(); ctx.arc(cx, cy, R + 9, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = 'rgba(8,12,16,0.85)'; ctx.lineWidth = 1.4; ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.2
  ctx.beginPath(); ctx.arc(cx, cy, R + 6.8, 0, Math.PI * 2); ctx.stroke()
  /* 白色盘面 */
  const dg = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.35, R * 0.1, cx, cy, R)
  dg.addColorStop(0, '#FFFFFF'); dg.addColorStop(0.5, '#F1F5F8'); dg.addColorStop(0.88, '#DDE5EB'); dg.addColorStop(1, '#BCC8D1')
  ctx.fillStyle = dg
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = 'rgba(50,66,80,0.55)'; ctx.lineWidth = 1.6; ctx.stroke()
  /* 盘面中心轴钉 */
  screw(ctx, cx, cy, 4.2)
  ctx.restore()
}

/* ================= 写实三棱镜 ================= */

export function prismVertices(cx, cy, side = 100, rotDeg = 0) {
  const R = side / Math.sqrt(3)
  const rot = (rotDeg * Math.PI) / 180
  return [-90, 30, 150].map(a => {
    const r = (a * Math.PI) / 180 + rot
    return { x: cx + Math.cos(r) * R, y: cy + Math.sin(r) * R }
  })
}

export function drawPrismReal(ctx, { cx, cy, side = 100, rotDeg = 0, alpha = 1 } = {}) {
  if (alpha <= 0.02) return
  const pts = prismVertices(cx, cy, side, rotDeg)
  ctx.save()
  ctx.globalAlpha *= alpha
  /* 玻璃投影 */
  ctx.save()
  ctx.translate(4, 6)
  ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath()
  ctx.fillStyle = 'rgba(0,0,0,0.38)'; ctx.fill()
  ctx.restore()
  /* 玻璃体 */
  ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath()
  const g = ctx.createLinearGradient(pts[0].x, pts[0].y, (pts[1].x + pts[2].x) / 2, (pts[1].y + pts[2].y) / 2)
  g.addColorStop(0, 'rgba(225,246,255,0.72)'); g.addColorStop(0.35, 'rgba(150,208,236,0.42)')
  g.addColorStop(0.7, 'rgba(205,236,250,0.34)'); g.addColorStop(1, 'rgba(96,160,198,0.62)')
  ctx.fillStyle = g; ctx.fill()
  ctx.strokeStyle = 'rgba(220,245,255,0.95)'; ctx.lineWidth = 1.8; ctx.lineJoin = 'round'; ctx.stroke()
  /* 内侧棱边高光 & 反光 */
  ctx.save()
  ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); ctx.clip()
  const c = { x: (pts[0].x + pts[1].x + pts[2].x) / 3, y: (pts[0].y + pts[1].y + pts[2].y) / 3 }
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.2
  ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y + 4); ctx.lineTo(c.x + (pts[2].x - c.x) * 0.55, c.y + (pts[2].y - c.y) * 0.55); ctx.lineTo(pts[2].x + 3, pts[2].y - 3); ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 3.2; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(pts[0].x + (pts[1].x - pts[0].x) * 0.12, pts[0].y + (pts[1].y - pts[0].y) * 0.12 + 6)
  ctx.lineTo(pts[1].x - 7, pts[1].y - 4); ctx.stroke()
  ctx.restore()
  ctx.restore()
}

/* ================= 写实量角器（半圆，透明亚克力） ================= */

export function drawProtractorSemiReal(ctx, cx, cy, R, { rotDeg = 0, alpha = 1, numbers = true } = {}) {
  if (alpha <= 0.02) return
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.translate(cx, cy)
  ctx.rotate((rotDeg * Math.PI) / 180)
  /* 透明盘体 */
  ctx.beginPath()
  ctx.moveTo(-R, 0); ctx.arc(0, 0, R, Math.PI, 0, false); ctx.closePath()
  const g = ctx.createLinearGradient(-R, -R, R, 0)
  g.addColorStop(0, 'rgba(220,240,252,0.22)'); g.addColorStop(0.5, 'rgba(180,214,236,0.10)'); g.addColorStop(1, 'rgba(225,244,255,0.22)')
  ctx.fillStyle = g; ctx.fill()
  ctx.strokeStyle = 'rgba(205,232,248,0.85)'; ctx.lineWidth = 1.2; ctx.stroke()
  /* 刻度 */
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  for (let a = 0; a <= 180; a += 5) {
    const rad = (a * Math.PI) / 180
    const ux = Math.cos(rad), uy = -Math.sin(rad)
    const big = a % 10 === 0
    ctx.strokeStyle = big ? 'rgba(235,247,255,0.92)' : 'rgba(205,228,244,0.62)'
    ctx.lineWidth = big ? 1.2 : 0.8
    ctx.beginPath(); ctx.moveTo(ux * (R - 1), uy * (R - 1)); ctx.lineTo(ux * (R - (big ? 9 : 5)), uy * (R - (big ? 9 : 5))); ctx.stroke()
    if (numbers && a % 10 === 0 && a > 0 && a < 180) {
      ctx.fillStyle = 'rgba(225,242,252,0.85)'
      ctx.font = `700 ${Math.max(5.6, R * 0.085)}px ${FONT}`
      ctx.fillText(String(a), ux * (R - 15), uy * (R - 15))
    }
  }
  /* 内圈 & 中心十字 */
  ctx.strokeStyle = 'rgba(200,228,245,0.5)'; ctx.lineWidth = 1
  ctx.beginPath(); ctx.arc(0, 0, R * 0.62, Math.PI, 0, false); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(7, 0); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -9); ctx.stroke()
  ctx.beginPath(); ctx.arc(0, 0, 2, 0, Math.PI * 2); ctx.fillStyle = 'rgba(235,247,255,0.9)'; ctx.fill()
  ctx.restore()
}

/* ================= 写实偏振片（金属滚花镜圈 + 着色偏振膜 + 透振方向） ================= */

export function drawPolarizerReal(ctx, cx, cy, R, thetaDeg, { scheme = 'P', alpha = 1, thetaArc = true, bezel = true } = {}) {
  if (alpha <= 0.02) return
  const th = (thetaDeg * Math.PI) / 180
  const dx = Math.sin(th), dy = -Math.cos(th)
  const nx = Math.cos(th), ny = Math.sin(th)
  const pal = scheme === 'P'
    ? { tint0: 'rgba(150,208,252,0.82)', tint1: 'rgba(66,140,214,0.68)', line: 'rgba(13,66,140,0.42)', arrow: '#0B3D91', rim: '#8FB6DC' }
    : { tint0: 'rgba(166,232,184,0.80)', tint1: 'rgba(58,154,88,0.66)', line: 'rgba(16,84,36,0.40)', arrow: '#0E4D24', rim: '#8FCBA4' }
  ctx.save()
  ctx.globalAlpha *= alpha

  if (scheme === 'A' && bezel) {
    /* 刻度盘（0°~90°） */
    ctx.strokeStyle = 'rgba(200,222,236,0.55)'; ctx.lineWidth = 1.2
    for (let a = 0; a <= 90; a += 15) {
      const r = (a * Math.PI) / 180
      const ux = Math.sin(r), uy = -Math.cos(r)
      const r0 = R + 9, r1 = R + (a % 45 === 0 ? 15 : 12)
      ctx.beginPath(); ctx.moveTo(cx + ux * r0, cy + uy * r0); ctx.lineTo(cx + ux * r1, cy + uy * r1); ctx.stroke()
    }
    ctx.fillStyle = 'rgba(230,242,250,0.9)'; ctx.font = `800 8.6px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText('0°', cx, cy - R - 20)
    ctx.fillText('90°', cx + R + 21, cy + 20)
  }

  /* 金属滚花镜圈 */
  const ringR = R + 5.5
  const rr = ctx.createLinearGradient(cx - ringR, cy - ringR, cx + ringR, cy + ringR)
  rr.addColorStop(0, '#F0F4F7'); rr.addColorStop(0.28, '#7E8B96'); rr.addColorStop(0.5, '#DCE4EA')
  rr.addColorStop(0.72, '#4D5862'); rr.addColorStop(1, '#AAB6C0')
  ctx.fillStyle = rr
  ctx.beginPath(); ctx.arc(cx, cy, ringR, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = 'rgba(6,10,14,0.9)'; ctx.lineWidth = 1.2; ctx.stroke()
  ctx.fillStyle = '#0D1216'
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill()
  /* 滚花细纹 */
  ctx.strokeStyle = 'rgba(20,28,36,0.5)'; ctx.lineWidth = 0.8
  for (let a = 0; a < 360; a += 7) {
    const r = (a * Math.PI) / 180
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(r) * (R + 1.2), cy + Math.sin(r) * (R + 1.2))
    ctx.lineTo(cx + Math.cos(r) * (R + 4.6), cy + Math.sin(r) * (R + 4.6))
    ctx.stroke()
  }

  /* 偏振膜玻璃面 */
  const g = ctx.createRadialGradient(cx - R * 0.34, cy - R * 0.36, 2, cx, cy, R)
  g.addColorStop(0, pal.tint0); g.addColorStop(1, pal.tint1)
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2)
  ctx.fillStyle = g; ctx.fill()
  /* 透振方向栅线 */
  ctx.save()
  ctx.beginPath(); ctx.arc(cx, cy, R - 0.8, 0, Math.PI * 2); ctx.clip()
  ctx.strokeStyle = pal.line; ctx.lineWidth = 1.7
  const step = Math.max(7.5, R / 3.4)
  for (let k = -8; k <= 8; k++) {
    const off = k * step
    if (Math.abs(off) > R) continue
    const half = Math.sqrt(Math.max(0, R * R - off * off))
    ctx.beginPath()
    ctx.moveTo(cx + nx * off - dx * half, cy + ny * off - dy * half)
    ctx.lineTo(cx + nx * off + dx * half, cy + ny * off + dy * half)
    ctx.stroke()
  }
  ctx.restore()
  /* 玻璃内边缘阴影 + 高光弧 */
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2
  ctx.beginPath(); ctx.arc(cx, cy, R - 0.8, 0, Math.PI * 2); ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2.6; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.arc(cx, cy, R - 3.6, Math.PI * 1.08, Math.PI * 1.42); ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1.6
  ctx.beginPath(); ctx.arc(cx, cy, R - 5.2, Math.PI * 1.52, Math.PI * 1.70); ctx.stroke()
  /* 透振方向双箭头 */
  const halfA = R - Math.max(13, R * 0.3)
  ctx.strokeStyle = pal.arrow; ctx.fillStyle = pal.arrow; ctx.lineWidth = 3.2; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(cx - dx * halfA, cy - dy * halfA); ctx.lineTo(cx + dx * halfA, cy + dy * halfA); ctx.stroke()
  const head = 6.4
  for (const s of [1, -1]) {
    const px = cx + s * dx * halfA, py = cy + s * dy * halfA
    ctx.beginPath()
    ctx.moveTo(px, py)
    ctx.lineTo(px - s * dx * (head + 0.5) + nx * head * 0.62, py - s * dy * (head + 0.5) + ny * head * 0.62)
    ctx.lineTo(px - s * dx * (head + 0.5) - nx * head * 0.62, py - s * dy * (head + 0.5) - ny * head * 0.62)
    ctx.closePath(); ctx.fill()
  }
  /* 中心轴点 */
  ctx.fillStyle = 'rgba(10,16,22,0.62)'
  ctx.beginPath(); ctx.arc(cx, cy, 3.2, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.8)'
  ctx.beginPath(); ctx.arc(cx - 0.8, cy - 0.8, 1.2, 0, Math.PI * 2); ctx.fill()
  /* A 的夹角弧 */
  if (scheme === 'A' && thetaArc && thetaDeg > 0.5) {
    ctx.strokeStyle = 'rgba(230,255,236,0.9)'; ctx.lineWidth = 2
    ctx.beginPath(); ctx.arc(cx, cy, Math.max(20, R * 0.42), -Math.PI / 2, -Math.PI / 2 + th, false); ctx.stroke()
  }
  ctx.restore()
}

/* ================= 写实数字光强计 ================= */

export function drawMeterReal(ctx, {
  left, top, w, h, probeX, axisY, postBottom = 112, on = false, I = 0, alpha = 1,
} = {}) {
  if (alpha <= 0.02) return
  const cx = left + w / 2
  ctx.save()
  ctx.globalAlpha *= alpha
  /* 立柱（机身下方到光具座） */
  steelH(ctx, cx, top + h - 6, postBottom + 2, 5)
  /* 机身投影 */
  ctx.fillStyle = 'rgba(0,0,0,0.42)'
  ctx.beginPath(); ctx.roundRect(left + 3, top + 5, w, h, 10); ctx.fill()
  /* 探头（左侧，对准光轴） */
  const pg = ctx.createLinearGradient(0, axisY - 11, 0, axisY + 11)
  pg.addColorStop(0, '#EDF2F6'); pg.addColorStop(0.35, '#A9B6C0'); pg.addColorStop(0.7, '#5F6B75'); pg.addColorStop(1, '#2A333B')
  ctx.fillStyle = pg
  ctx.beginPath(); ctx.arc(probeX, axisY, 11.5, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = 'rgba(6,10,14,0.9)'; ctx.lineWidth = 1.2; ctx.stroke()
  ctx.fillStyle = '#1B2228'
  ctx.beginPath(); ctx.arc(probeX, axisY, 7.2, 0, Math.PI * 2); ctx.fill()
  const lit = on ? clamp(I, 0, 1) : 0
  ctx.beginPath(); ctx.arc(probeX, axisY, 5.6, 0, Math.PI * 2)
  ctx.fillStyle = `rgb(${Math.round(28 + 225 * lit)},${Math.round(34 + 190 * lit)},${Math.round(40 + 70 * lit)})`; ctx.fill()
  ctx.strokeStyle = 'rgba(210,230,240,0.35)'; ctx.lineWidth = 0.9; ctx.stroke()
  if (on && lit > 0.02) {
    const ag = ctx.createRadialGradient(probeX, axisY, 0, probeX, axisY, 22)
    ag.addColorStop(0, `rgba(255,214,96,${0.55 * lit})`); ag.addColorStop(1, 'rgba(255,214,96,0)')
    ctx.fillStyle = ag
    ctx.beginPath(); ctx.arc(probeX, axisY, 22, 0, Math.PI * 2); ctx.fill()
  }
  /* 探头连接颈 */
  ctx.fillStyle = '#59656F'
  ctx.beginPath(); ctx.roundRect(probeX + 7, axisY - 4.5, Math.max(2, left - probeX - 7 + 2), 9, 2); ctx.fill()
  ctx.strokeStyle = 'rgba(6,10,14,0.85)'; ctx.lineWidth = 0.9; ctx.stroke()

  /* 机身：深色石墨 + 斜边高光 */
  const g = ctx.createLinearGradient(0, top, 0, top + h)
  g.addColorStop(0, '#5E6B76'); g.addColorStop(0.18, '#3A444D'); g.addColorStop(0.6, '#20282F'); g.addColorStop(1, '#0C1014')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.roundRect(left, top, w, h, 10); ctx.fill()
  ctx.strokeStyle = 'rgba(2,4,6,0.95)'; ctx.lineWidth = 1.3; ctx.stroke()
  ctx.strokeStyle = 'rgba(215,232,244,0.38)'; ctx.lineWidth = 1.2
  ctx.beginPath(); ctx.roundRect(left + 2.2, top + 2.2, w - 4.4, h - 4.4, 8); ctx.stroke()
  ctx.fillStyle = '#E9C34B'
  ctx.beginPath(); ctx.roundRect(left + 8, top - 3, 34, 7, 2); ctx.fill()
  ctx.fillStyle = '#2E2408'; ctx.font = `800 5.4px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.fillText('LUX METER', left + 25, top + 0.6)

  /* LCD 屏 */
  const lx = left + 9, ly = top + 10, lw = w - 18, lh = 32
  ctx.fillStyle = '#04150C'
  ctx.beginPath(); ctx.roundRect(lx, ly, lw, lh, 3.5); ctx.fill()
  ctx.strokeStyle = 'rgba(0,0,0,0.9)'; ctx.lineWidth = 1.6; ctx.stroke()
  ctx.strokeStyle = 'rgba(140,165,150,0.25)'; ctx.lineWidth = 1
  ctx.beginPath(); ctx.roundRect(lx + 1.2, ly + 1.2, lw - 2.4, lh - 2.4, 2.6); ctx.stroke()
  if (on) {
    const lg = ctx.createRadialGradient(lx + lw / 2, ly + lh / 2, 1, lx + lw / 2, ly + lh / 2, lw * 0.6)
    lg.addColorStop(0, 'rgba(110,255,170,0.22)'); lg.addColorStop(1, 'rgba(110,255,170,0)')
    ctx.fillStyle = lg; ctx.beginPath(); ctx.roundRect(lx, ly, lw, lh, 3.5); ctx.fill()
  }
  ctx.fillStyle = on ? '#8CFFB8' : '#2D4A3A'
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.font = `800 14.5px ${FONT}`
  ctx.fillText(on ? (100 * I).toFixed(1) : '--.-', lx + lw / 2, ly + lh / 2 + 0.5)
  /* 面板文字与两枚按钮 */
  ctx.fillStyle = '#DDE9F1'; ctx.font = `800 9.2px ${FONT}`
  ctx.fillText('光强计', cx, top + 54)
  ctx.fillStyle = 'rgba(170,192,206,0.85)'; ctx.font = `700 7.4px ${FONT}`
  ctx.fillText('I / I₁  (%)', cx, top + 66)
  ctx.fillStyle = 'rgba(90,104,116,0.9)'
  ctx.beginPath(); ctx.roundRect(left + 16, top + h - 14, 22, 7, 2.4); ctx.fill()
  ctx.beginPath(); ctx.roundRect(left + w - 38, top + h - 14, 22, 7, 2.4); ctx.fill()
  ctx.strokeStyle = 'rgba(220,235,245,0.25)'; ctx.lineWidth = 0.7
  ctx.beginPath(); ctx.roundRect(left + 16, top + h - 14, 22, 7, 2.4); ctx.stroke()
  ctx.beginPath(); ctx.roundRect(left + w - 38, top + h - 14, 22, 7, 2.4); ctx.stroke()
  ctx.restore()
}

/* ================= 写实大头针（插针法：俯视针帽 + 阴影） ================= */

export function drawPinReal(ctx, x, y, { alpha = 1, ring = false } = {}) {
  if (alpha <= 0.02) return
  ctx.save()
  ctx.globalAlpha *= alpha
  /* 针帽投影（偏右下，体现立体） */
  const sg = ctx.createRadialGradient(x + 2.2, y + 2.8, 0.5, x + 2.2, y + 2.8, 9)
  sg.addColorStop(0, 'rgba(0,0,0,0.55)'); sg.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = sg
  ctx.beginPath(); ctx.ellipse(x + 2.2, y + 2.8, 9, 6, 0, 0, Math.PI * 2); ctx.fill()
  /* 针杆微露 */
  ctx.strokeStyle = 'rgba(200,214,224,0.75)'; ctx.lineWidth = 1.1; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(x + 3, y + 3.5); ctx.lineTo(x + 7.5, y + 8.5); ctx.stroke()
  /* 圆球形针帽 */
  const g = ctx.createRadialGradient(x - 2.2, y - 2.6, 0.3, x, y, 6.4)
  g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.32, '#D7E1E8'); g.addColorStop(0.72, '#8C9BA7'); g.addColorStop(1, '#3A454F')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.arc(x, y, 6.2, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = 'rgba(6,10,14,0.9)'; ctx.lineWidth = 1.1; ctx.stroke()
  ctx.fillStyle = 'rgba(255,255,255,0.9)'
  ctx.beginPath(); ctx.arc(x - 2, y - 2.4, 1.5, 0, Math.PI * 2); ctx.fill()
  if (ring) {
    ctx.strokeStyle = 'rgba(255,190,90,0.95)'; ctx.lineWidth = 1.6
    ctx.setLineDash([3, 2.4])
    ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI * 2); ctx.stroke()
    ctx.setLineDash([])
  }
  ctx.restore()
}

/* ================= 写实玻璃砖（俯视玻璃块） ================= */

export function drawGlassSlabReal(ctx, { x, y, w, h, rx = 3, alpha = 1 } = {}) {
  if (alpha <= 0.02) return
  ctx.save()
  ctx.globalAlpha *= alpha
  /* 投影 */
  ctx.fillStyle = 'rgba(0,0,0,0.42)'
  ctx.beginPath(); ctx.roundRect(x + 3.5, y + 4.5, w, h, rx); ctx.fill()
  /* 玻璃体 */
  const g = ctx.createLinearGradient(x, y, x + w, y + h)
  g.addColorStop(0, 'rgba(196,232,250,0.62)'); g.addColorStop(0.35, 'rgba(120,180,216,0.30)')
  g.addColorStop(0.6, 'rgba(215,242,255,0.40)'); g.addColorStop(1, 'rgba(96,155,192,0.56)')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.roundRect(x, y, w, h, rx); ctx.fill()
  ctx.strokeStyle = 'rgba(205,238,255,0.95)'; ctx.lineWidth = 1.4; ctx.stroke()
  /* 内斜边高光 */
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1
  ctx.beginPath(); ctx.roundRect(x + 2.4, y + 2.4, w - 4.8, h - 4.8, Math.max(1, rx - 1)); ctx.stroke()
  /* 斜向反光带 */
  ctx.save()
  ctx.beginPath(); ctx.roundRect(x, y, w, h, rx); ctx.clip()
  ctx.fillStyle = 'rgba(255,255,255,0.20)'
  ctx.beginPath(); ctx.moveTo(x + w * 0.12, y + h); ctx.lineTo(x + w * 0.30, y); ctx.lineTo(x + w * 0.40, y); ctx.lineTo(x + w * 0.22, y + h); ctx.closePath(); ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.12)'
  ctx.beginPath(); ctx.moveTo(x + w * 0.34, y + h); ctx.lineTo(x + w * 0.52, y); ctx.lineTo(x + w * 0.56, y); ctx.lineTo(x + w * 0.38, y + h); ctx.closePath(); ctx.fill()
  ctx.restore()
  /* 顶边与左边高光棱 */
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.5; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(x + 4, y + 1.2); ctx.lineTo(x + w - 5, y + 1.2); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(x + 1.2, y + 4); ctx.lineTo(x + 1.2, y + h - 5); ctx.stroke()
  ctx.restore()
}

/** 深色背景上的文字（带深色底衬，避免压住亮器件） */
export function drawNbChip(ctx, cx, cy, w, h, txt, { accent = '#7FDBFF', fs = 9.6, fill = 'rgba(12,18,23,0.86)', color = '#F0F7FB' } = {}) {
  ctx.save()
  const x = cx - w / 2, y = cy - h / 2
  ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2)
  ctx.fillStyle = fill; ctx.fill()
  ctx.strokeStyle = accent; ctx.lineWidth = 1; ctx.stroke()
  ctx.fillStyle = color
  ctx.font = `800 ${fs}px ${FONT}`
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.fillText(txt, cx, cy + 0.6)
  ctx.restore()
  return w
}