/**
 * brownianRig — 布朗运动实验的器材与视野画法（Tab1 与 Tab2 共用）
 *
 * 器材：显微镜用真实 3D 渲染素材（透明底 PNG，单目斜筒、反光镜、粗准焦螺旋），
 * 与 NB 器材库同一类写法；素材没加载好时退回手绘墨线版。
 * 视野：圆形目镜窗，里面是悬浊液中的小颗粒 + 水分子 + 折线轨迹。
 */
import { inkStroke } from './thermalRig'
import microscopePng from '../../assets/rig/microscope.webp'
import rodPng from '../../assets/rig/rod.webp'
import dropPng from '../../assets/rig/drop.webp'

export const FONT = '"Microsoft YaHei", sans-serif'

/* ---------------- 大小件写实素材（透明底，未加载好时各自退回手绘） ---------------- */
const PHOTO_SRC = { rod: rodPng, drop: dropPng }
const photoBank = {}
function photoEntry(key) {
  let e = photoBank[key]
  if (!e) {
    const img = typeof Image !== 'undefined' ? new Image() : null
    e = photoBank[key] = { img, ready: false }
    if (img) {
      img.onload = () => { e.ready = true }
      img.src = PHOTO_SRC[key]
    }
  }
  return e
}

/**
 * 画一件写实器材：key = rod | drop
 * 以 (x, y) 为中心、按给定宽度等比缩放；rot 为弧度（顺时针），flip 水平镜像。
 * 返回是否已用素材（false 表示还没加载好，调用方自行画手绘版）。
 */
export function drawRigPhoto(ctx, key, { x = 0, y = 0, w = 100, rot = 0, flip = false, alpha = 1 } = {}) {
  const e = photoEntry(key)
  if (!e.ready) return false
  const h = w * e.img.naturalHeight / e.img.naturalWidth
  ctx.save()
  if (alpha !== 1) ctx.globalAlpha *= alpha
  ctx.translate(x, y)
  if (rot) ctx.rotate(rot)
  if (flip) ctx.scale(-1, 1)
  ctx.drawImage(e.img, -w / 2, -h / 2, w, h)
  ctx.restore()
  return true
}

/* 显微镜素材：987×1721（已裁掉透明边），按高度 300 本地单位摆放 */
const microImg = typeof Image !== 'undefined' ? new Image() : null
let microReady = false
if (microImg) {
  microImg.onload = () => { microReady = true }
  microImg.src = microscopePng
}
const MICRO_AR = 987 / 1721

/* ---------------- 通用小件 ---------------- */

export function chip(ctx, x, y, w, h, text, {
  fill = 'rgba(255,255,255,0.96)',
  stroke = 'rgba(120,144,156,0.5)',
  color = '#37474F',
  fs = 9,
  bold = true,
} = {}) {
  ctx.beginPath()
  ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2)
  ctx.fillStyle = fill
  ctx.fill()
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = 1.1
    ctx.stroke()
  }
  ctx.fillStyle = color
  ctx.font = `${bold ? '700' : '600'} ${fs}px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x, y + 0.5)
  ctx.textBaseline = 'alphabetic'
}

function metalRect(ctx, x, y, w, h, { r = 4, top = '#f2f5f7', mid = '#cdd5da', bot = '#939da4' } = {}) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  const g = ctx.createLinearGradient(x, y, x + w, y)
  g.addColorStop(0, top)
  g.addColorStop(0.42, mid)
  g.addColorStop(1, bot)
  ctx.fillStyle = g
  ctx.fill()
  inkStroke(ctx, 1.6)
  ctx.stroke()
}

/* ---------------- 显微镜 ---------------- */
/* 真实素材版：本地坐标底座中心在原点、y 向下，整体约 172×300（同手绘版占位一致） */
export function drawMicroscope(ctx, opts = {}) {
  const { x = 0, y = 0, scale = 1, slide = false, wet = false, dim = false } = opts
  if (!microReady) { drawMicroscopeVector(ctx, opts); return }
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(scale, scale)
  if (dim) ctx.globalAlpha = 0.9

  const h = 300
  const w = h * MICRO_AR
  const top = -186

  // 桌面接触阴影
  ctx.save()
  ctx.beginPath()
  ctx.ellipse(2, 112, w * 0.5, 8, 0, 0, Math.PI * 2)
  const sh = ctx.createRadialGradient(2, 112, 2, 2, 112, w * 0.5)
  sh.addColorStop(0, 'rgba(38,52,64,0.20)')
  sh.addColorStop(1, 'rgba(38,52,64,0)')
  ctx.fillStyle = sh
  ctx.fill()
  ctx.restore()

  ctx.drawImage(microImg, -w * 0.5, top, w, h)

  /* 载玻片放到载物台上时，把玻片画在通光孔位置（有盖玻片就换成“标本玻片”素材） */
  if (slide) {
    ctx.save()
    ctx.translate(-8, -16)
    ctx.transform(1, -0.07, 0.34, 1, 0, 0)
    ctx.beginPath()
    ctx.roundRect(-32, -7, 64, 14, 2)
    ctx.fillStyle = 'rgba(216,240,250,0.34)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.beginPath()
    ctx.roundRect(-15, -5, 30, 10, 1.5)
    ctx.fillStyle = 'rgba(238,251,255,0.45)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'
    ctx.stroke()
    if (wet) {
      /* 盖上盖玻片：中间再叠更小的一片 + 液滴 */
      ctx.beginPath()
      ctx.roundRect(-10, -4, 14, 8, 1.2)
      ctx.fillStyle = 'rgba(246,253,255,0.55)'
      ctx.fill()
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'
      ctx.lineWidth = 0.9
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(-3, -0.2, 2, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(150,176,190,0.72)'
      ctx.fill()
    }
    ctx.restore()
  }

  ctx.restore()
}

/* 手绘墨线版（素材未就绪时的兜底）：本地坐标：底座中心在原点，y 向下为正。整体约 250×300 */
function drawMicroscopeVector(ctx, { x = 0, y = 0, scale = 1, slide = false, wet = false, dim = false } = {}) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(scale, scale)
  if (dim) ctx.globalAlpha = 0.82

  // 底座
  ctx.beginPath()
  ctx.moveTo(-96, 92)
  ctx.quadraticCurveTo(-100, 112, -78, 114)
  ctx.lineTo(56, 114)
  ctx.quadraticCurveTo(78, 112, 74, 92)
  ctx.closePath()
  const bg = ctx.createLinearGradient(0, 88, 0, 116)
  bg.addColorStop(0, '#5b6267')
  bg.addColorStop(0.35, '#3d4348')
  bg.addColorStop(1, '#22262a')
  ctx.fillStyle = bg
  ctx.fill()
  inkStroke(ctx, 2)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(-88, 96)
  ctx.lineTo(66, 96)
  ctx.strokeStyle = 'rgba(255,255,255,0.16)'
  ctx.lineWidth = 2
  ctx.stroke()

  // 镜柱（在镜臂后面）
  metalRect(ctx, -92, -24, 24, 122, { r: 9, top: '#eef2f5', mid: '#c3ccd3', bot: '#8e979e' })

  // 镜臂：从镜柱上端弯到镜筒
  ctx.beginPath()
  ctx.moveTo(-70, -6)
  ctx.quadraticCurveTo(-82, -96, -18, -122)
  ctx.lineTo(8, -102)
  ctx.quadraticCurveTo(-48, -86, -46, -6)
  ctx.closePath()
  const ag = ctx.createLinearGradient(-70, 0, 10, 0)
  ag.addColorStop(0, '#b7c0c7')
  ag.addColorStop(0.42, '#eef3f6')
  ag.addColorStop(1, '#98a2a9')
  ctx.fillStyle = ag
  ctx.fill()
  inkStroke(ctx, 2)
  ctx.stroke()
  // 镜臂上的高光棱
  ctx.beginPath()
  ctx.moveTo(-64, -14)
  ctx.quadraticCurveTo(-70, -92, -12, -114)
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'
  ctx.lineWidth = 2.4
  ctx.stroke()

  // 粗准焦螺旋（大）与细准焦螺旋（小）
  ctx.beginPath()
  ctx.arc(-62, -46, 14, 0, Math.PI * 2)
  const kg = ctx.createRadialGradient(-66, -50, 2, -62, -46, 15)
  kg.addColorStop(0, '#6b7278')
  kg.addColorStop(1, '#282c30')
  ctx.fillStyle = kg
  ctx.fill()
  inkStroke(ctx, 1.8)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(-62, -46, 5.6, 0, Math.PI * 2)
  ctx.fillStyle = '#22262a'
  ctx.fill()
  ctx.beginPath()
  ctx.arc(-44, -70, 7, 0, Math.PI * 2)
  ctx.fillStyle = '#4c5359'
  ctx.fill()
  inkStroke(ctx, 1.4)
  ctx.stroke()

  // 镜筒
  metalRect(ctx, -19, -128, 38, 88, { r: 5, top: '#f4f7f9', mid: '#d7dee3', bot: '#a4aeb5' })
  metalRect(ctx, -30, -176, 60, 50, { r: 10, top: '#f2f5f7', mid: '#cfd7dc', bot: '#9aa4ab' })
  // 调焦手轮旁的暗缝
  ctx.beginPath()
  ctx.moveTo(-19, -128)
  ctx.lineTo(-19, -40)
  ctx.strokeStyle = 'rgba(60,70,78,0.45)'
  ctx.lineWidth = 1.2
  ctx.stroke()
  // 目镜口
  ctx.beginPath()
  ctx.ellipse(0, -173, 20, 5.6, 0, 0, Math.PI * 2)
  ctx.fillStyle = '#33393e'
  ctx.fill()
  inkStroke(ctx, 1.4)
  ctx.stroke()
  ctx.beginPath()
  ctx.ellipse(0, -173, 12, 2.8, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(150,205,235,0.55)'
  ctx.fill()

  // 物镜转换器 + 三个物镜
  ctx.beginPath()
  ctx.ellipse(0, -42, 31, 11, 0, 0, Math.PI * 2)
  ctx.fillStyle = '#c9d1d7'
  ctx.fill()
  inkStroke(ctx, 1.7)
  ctx.stroke()
  const objectives = [
    { a: -0.42, len: 20, w: 13 },
    { a: 0, len: 30, w: 14 },
    { a: 0.42, len: 25, w: 12 },
  ]
  objectives.forEach(o => {
    ctx.save()
    ctx.translate(0, -40)
    ctx.rotate(o.a)
    ctx.beginPath()
    ctx.roundRect(-o.w / 2, 2, o.w, o.len, 4)
    const og = ctx.createLinearGradient(-o.w / 2, 0, o.w / 2, 0)
    og.addColorStop(0, '#eef2f5')
    og.addColorStop(0.5, '#c2cad1')
    og.addColorStop(1, '#8d969d')
    ctx.fillStyle = og
    ctx.fill()
    inkStroke(ctx, 1.4)
    ctx.stroke()
    ctx.beginPath()
    ctx.roundRect(-o.w / 2 + 1.5, o.len * 0.45, o.w - 3, 3, 1.5)
    ctx.fillStyle = '#5d646b'
    ctx.fill()
    ctx.restore()
  })

  // 载物台
  ctx.beginPath()
  ctx.roundRect(-74, -22, 132, 12, 4)
  const sg = ctx.createLinearGradient(0, -22, 0, -10)
  sg.addColorStop(0, '#e6ebee')
  sg.addColorStop(0.5, '#c6ced4')
  sg.addColorStop(1, '#9fa8af')
  ctx.fillStyle = sg
  ctx.fill()
  inkStroke(ctx, 1.8)
  ctx.stroke()
  // 通光孔
  ctx.beginPath()
  ctx.ellipse(-6, -16, 14, 4.4, 0, 0, Math.PI * 2)
  ctx.fillStyle = '#1d2124'
  ctx.fill()
  // 台片夹
  ;[-30, 30].forEach(px => {
    ctx.beginPath()
    ctx.roundRect(px - 8, -30, 16, 8, 3)
    ctx.fillStyle = '#b7c0c7'
    ctx.fill()
    inkStroke(ctx, 1.3)
    ctx.stroke()
  })

  // 载玻片（装到载物台上时才有）
  if (slide) {
    ctx.beginPath()
    ctx.roundRect(-40, -31, 82, 8, 2)
    ctx.fillStyle = 'rgba(226,242,250,0.82)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(47,42,38,0.55)'
    ctx.lineWidth = 1.2
    ctx.stroke()
    // 盖玻片
    ctx.beginPath()
    ctx.roundRect(-22, -36, 34, 5, 1.5)
    ctx.fillStyle = 'rgba(240,252,255,0.9)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(47,42,38,0.45)'
    ctx.lineWidth = 1
    ctx.stroke()
    // 液滴
    ctx.beginPath()
    ctx.ellipse(-5, -33, 7, 2.6, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(120,170,196,0.55)'
    ctx.fill()
  }

  // 反光镜
  ctx.beginPath()
  ctx.moveTo(-6, -10)
  ctx.lineTo(-6, 30)
  ctx.strokeStyle = '#4b5158'
  ctx.lineWidth = 4
  ctx.stroke()
  ctx.save()
  ctx.translate(-6, 44)
  ctx.rotate(-0.3)
  ctx.beginPath()
  ctx.ellipse(0, 0, 36, 16, 0, 0, Math.PI * 2)
  const mg = ctx.createLinearGradient(-36, -16, 36, 16)
  mg.addColorStop(0, '#f6f9fb')
  mg.addColorStop(0.5, '#c8d3da')
  mg.addColorStop(1, '#7d878f')
  ctx.fillStyle = mg
  ctx.fill()
  inkStroke(ctx, 1.6)
  ctx.stroke()
  ctx.beginPath()
  ctx.ellipse(0, 0, 26, 10, 0, 0, Math.PI * 2)
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.restore()

  // 光路上行（反光镜 → 通光孔）
  ctx.save()
  ctx.setLineDash([4, 4])
  ctx.strokeStyle = 'rgba(240,190,90,0.45)'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(-14, 34)
  ctx.lineTo(-6, -14)
  ctx.moveTo(4, 30)
  ctx.lineTo(-4, -14)
  ctx.stroke()
  ctx.restore()

  ctx.restore()
}

/* ---------------- 视野 ---------------- */
/* 圆形目镜窗。particles: [{ x, y, r, path, marks }]，坐标相对窗口中心 */
export function drawView(ctx, cx, cy, r, {
  temp = 20,
  particles = [],
  molecules = [],
  mode = 'observe',
  tone = 'pollen',
  showPath = true,
  blur = 0,
  label = '',
  bare = false,
} = {}) {
  ctx.save()
  ctx.translate(cx, cy)

  // 金属镜筒口
  ctx.beginPath()
  ctx.arc(0, 0, r + 9, 0, Math.PI * 2)
  const rim = ctx.createLinearGradient(-r, -r, r, r)
  rim.addColorStop(0, '#eef2f5')
  rim.addColorStop(0.5, '#b6bfc6')
  rim.addColorStop(1, '#757e86')
  ctx.fillStyle = rim
  ctx.fill()
  ctx.beginPath()
  ctx.arc(0, 0, r + 9, 0, Math.PI * 2)
  inkStroke(ctx, 2)
  ctx.stroke()

  ctx.save()
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, Math.PI * 2)
  ctx.clip()

  // 视野底色（水中）：越靠中心越亮，模拟照明
  const bgd = ctx.createRadialGradient(-r * 0.15, -r * 0.2, r * 0.15, 0, 0, r * 1.05)
  bgd.addColorStop(0, '#f4fbfd')
  bgd.addColorStop(0.6, '#e2f2f9')
  bgd.addColorStop(1, '#c8e3ee')
  ctx.fillStyle = bgd
  ctx.fillRect(-r, -r, r * 2, r * 2)

  if (blur > 0.02) ctx.filter = `blur(${blur.toFixed(2)}px)`

  // 水分子
  molecules.forEach(m => {
    ctx.beginPath()
    ctx.arc(m.x, m.y, m.r || 2.1, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(70,150,205,0.34)'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(m.x - 0.6, m.y - 0.6, (m.r || 2.1) * 0.45, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255,255,255,0.75)'
    ctx.fill()
  })

  // 颗粒
  particles.forEach(p => {
    if (showPath && p.path && p.path.length > 1) {
      ctx.beginPath()
      ctx.moveTo(p.path[0].x, p.path[0].y)
      for (let i = 1; i < p.path.length; i++) ctx.lineTo(p.path[i].x, p.path[i].y)
      ctx.strokeStyle = 'rgba(198,40,40,0.15)'
      ctx.lineWidth = 0.85
      ctx.stroke()
    }
    if (p.marks && p.marks.length > 1) {
      ctx.beginPath()
      ctx.moveTo(p.marks[0].x, p.marks[0].y)
      for (let i = 1; i < p.marks.length; i++) ctx.lineTo(p.marks[i].x, p.marks[i].y)
      ctx.strokeStyle = '#C62828'
      ctx.lineWidth = 2.1
      ctx.lineJoin = 'round'
      ctx.stroke()
      p.marks.forEach((m, i) => {
        ctx.beginPath()
        ctx.arc(m.x, m.y, 2.4, 0, Math.PI * 2)
        ctx.fillStyle = '#C62828'
        ctx.fill()
        if (i === 0) {
          ctx.fillStyle = '#37474F'
          ctx.font = `700 8px ${FONT}`
          ctx.textAlign = 'left'
          ctx.fillText('A', m.x + 4, m.y - 4)
        } else if (i === p.marks.length - 1) {
          ctx.fillStyle = '#37474F'
          ctx.font = `700 8px ${FONT}`
          ctx.textAlign = 'left'
          ctx.fillText('B', m.x + 4, m.y - 4)
        }
      })
    }

    // 颗粒本体：不规则的小块（花粉/碳粒）
    const rr = p.r || 7
    ctx.beginPath()
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * Math.PI * 2
      const wob = 1 + 0.13 * Math.sin(a * 3 + (p.seed || 0)) + 0.08 * Math.cos(a * 5 + (p.seed || 0) * 2)
      const px = p.x + Math.cos(a) * rr * wob
      const py = p.y + Math.sin(a) * rr * wob
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.closePath()
    const pg = ctx.createRadialGradient(p.x - rr * 0.35, p.y - rr * 0.35, 1, p.x, p.y, rr * 1.2)
    if (tone === 'ink') {
      pg.addColorStop(0, '#5a5f63')
      pg.addColorStop(0.6, '#2f3336')
      pg.addColorStop(1, '#15181a')
    } else {
      pg.addColorStop(0, '#b06a2e')
      pg.addColorStop(0.6, '#8a4b1c')
      pg.addColorStop(1, '#5d2f10')
    }
    ctx.fillStyle = pg
    ctx.fill()
    ctx.strokeStyle = tone === 'ink' ? 'rgba(20,20,20,0.65)' : 'rgba(47,42,26,0.7)'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(p.x - rr * 0.35, p.y - rr * 0.35, rr * 0.28, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255,240,215,0.55)'
    ctx.fill()
  })

  // 撞击解释：数一数左右各几下
  let impactCnt = null
  if (mode === 'impact' && particles[0]) {
    const p = particles[0]
    let left = 0
    let right = 0
    const near = molecules
      .map(m => ({ m, d: Math.hypot(m.x - p.x, m.y - p.y) }))
      .filter(o => o.d < r * 0.82)
      .sort((a, b) => a.d - b.d)
      .slice(0, 9)
    near.forEach(({ m }) => {
      const dx = m.x - p.x
      const dy = m.y - p.y
      const d = Math.hypot(dx, dy) || 1
      const ux = dx / d
      const uy = dy / d
      const sx = p.x + ux * Math.min(d, p.r + 46)
      const sy = p.y + uy * Math.min(d, p.r + 46)
      const tx = p.x + ux * (p.r + 3)
      const ty = p.y + uy * (p.r + 3)
      ctx.beginPath()
      ctx.moveTo(sx, sy)
      ctx.lineTo(tx, ty)
      ctx.strokeStyle = 'rgba(30,110,160,0.65)'
      ctx.lineWidth = 1.4
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(tx, ty)
      ctx.lineTo(tx - ux * 5 + uy * 3.2, ty - uy * 5 - ux * 3.2)
      ctx.lineTo(tx - ux * 5 - uy * 3.2, ty - uy * 5 + ux * 3.2)
      ctx.closePath()
      ctx.fillStyle = 'rgba(30,110,160,0.8)'
      ctx.fill()
      if (dx < 0) left += 1
      else right += 1
    })
    // 合力箭头：撞得多的一侧顶着颗粒，合力指向撞得少的一侧
    const dir = left - right
    const sway = Math.sin(performance.now() / 380) * 0.5
    if (Math.abs(dir) > 0) {
      const sign = Math.sign(dir)
      const ax = p.x + sign * (p.r + 8)
      const ay = p.y + sway * 6
      const bx = ax + sign * 22
      const by = p.y + sway * 8
      ctx.beginPath()
      ctx.moveTo(ax, ay)
      ctx.lineTo(bx, by)
      ctx.strokeStyle = '#C62828'
      ctx.lineWidth = 2.6
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(bx, by)
      ctx.lineTo(bx - sign * 8, by - 4.5)
      ctx.moveTo(bx, by)
      ctx.lineTo(bx - sign * 8, by + 4.5)
      ctx.stroke()
      ctx.fillStyle = '#C62828'
      ctx.font = `800 10px ${FONT}`
      ctx.textAlign = sign > 0 ? 'left' : 'right'
      ctx.fillText('合力', bx + sign * 4, by - 6)
    }
    ctx.filter = 'none'
    ctx.textAlign = 'left'
    impactCnt = { left, right }
  }

  ctx.filter = 'none'

  // 视野边的暗角
  const vg = ctx.createRadialGradient(0, 0, r * 0.72, 0, 0, r)
  vg.addColorStop(0, 'rgba(30,60,80,0)')
  vg.addColorStop(1, 'rgba(30,60,80,0.16)')
  ctx.fillStyle = vg
  ctx.fillRect(-r, -r, r * 2, r * 2)

  ctx.restore()

  if (impactCnt) {
    chip(ctx, 0, -r + 16, 104, 18, `这一瞬：左 ${impactCnt.left} 下 · 右 ${impactCnt.right} 下`, {
      fill: 'rgba(255,255,255,0.94)', stroke: 'rgba(30,110,160,0.45)', color: '#1565C0', fs: 8.4,
    })
  }
  ctx.restore()

  // 温度 / 说明标签
  if (bare) return
  if (label) {
    chip(ctx, cx, cy - r - 8, Math.max(64, label.length * 9.6), 18, label, {
      fill: 'rgba(255,255,255,0.96)', stroke: 'rgba(120,144,156,0.5)', color: '#37474F', fs: 9.4,
    })
  }
  chip(ctx, cx, cy + r + 8, 78, 17, `${temp.toFixed(0)} ℃`, {
    fill: temp >= 55 ? 'rgba(255,235,238,0.96)' : 'rgba(227,242,253,0.96)',
    stroke: temp >= 55 ? 'rgba(198,40,40,0.42)' : 'rgba(21,101,192,0.35)',
    color: temp >= 55 ? '#C62828' : '#1565C0',
    fs: 9.2,
  })
}

/* ---------------- 运动模型 ---------------- */
/* 位移涨落：√T 决定分子运动的剧烈程度，水的黏度随温度升高明显下降（D ∝ T/η），
   两者合起来才符合“水越热、布朗运动越明显”。颗粒越大越钝（∝ 1/r^0.85） */
export function walkKick(tempC, radiusUm) {
  const T = (tempC + 273) / 293
  const eta = Math.exp(1600 * (1 / (tempC + 273) - 1 / 293))
  const R = Math.pow(Math.max(0.12, radiusUm), 0.85)
  // 返回颗粒的“抖动速度”量级（世界像素/秒）：D ∝ T/η，颗粒越小越快
  return 11 * Math.sqrt(T / eta) / R
}

export function makeParticle({ x = 0, y = 0, r = 7, seed = 0 } = {}) {
  return { x, y, r, seed, vx: 0, vy: 0, path: [{ x, y }], marks: [{ x, y }] }
}

const gauss = () => {
  let s = 0
  for (let i = 0; i < 4; i++) s += Math.random()
  return (s - 2) / Math.sqrt(1 / 3)
}

/* 朗之万过程：速度按时间常数衰减 + 随机冲量，位移按秒推进 */
export function stepWalk(p, dt, { tempC = 20, radiusUm = 0.5, bound = 0, seed = 0 } = {}) {
  const vRms = walkKick(tempC, radiusUm)
  const tau = 0.16
  const h = Math.min(Math.max(dt || 0.016, 0.001), 0.05)
  const a = Math.exp(-h / tau)
  const sig = vRms * Math.sqrt(1 - a * a)
  p.vx = p.vx * a + gauss() * sig
  p.vy = p.vy * a + gauss() * sig
  p.x += p.vx * h
  p.y += p.vy * h
  if (bound > 0) {
    const lim = bound - (p.r || 6)
    if (p.x < -lim) { p.x = -lim; p.vx = Math.abs(p.vx) * 0.7 }
    if (p.x > lim) { p.x = lim; p.vx = -Math.abs(p.vx) * 0.7 }
    if (p.y < -lim) { p.y = -lim; p.vy = Math.abs(p.vy) * 0.7 }
    if (p.y > lim) { p.y = lim; p.vy = -Math.abs(p.vy) * 0.7 }
  }
  p.path.push({ x: p.x, y: p.y })
  if (p.path.length > 700) p.path.shift()
  if (seed) p.seed = seed
  return p
}

export function makeMolecules(count, bound, r = 2.2) {
  return Array.from({ length: count }, () => {
    const a = Math.random() * Math.PI * 2
    const d = Math.random() * bound
    return {
      x: Math.cos(a) * d,
      y: Math.sin(a) * d,
      vx: (Math.random() - 0.5) * 22,
      vy: (Math.random() - 0.5) * 22,
      r: r + Math.random() * 0.9,
    }
  })
}

export function stepMolecules(ms, dt, bound, speed = 1) {
  ms.forEach(m => {
    m.x += m.vx * speed * dt
    m.y += m.vy * speed * dt
    if (m.x < -bound) m.x = bound
    if (m.x > bound) m.x = -bound
    if (m.y < -bound) m.y = bound
    if (m.y > bound) m.y = -bound
  })
  return ms
}
