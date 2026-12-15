/* 热学器材共享绘制模块 —— 四个热学实验（熔化 / 沸腾 / 温度计 / 吸热能力）唯一的器材画法
 *
 * 所有函数都接受可选的几何参数（默认值 = RIG，即「沸腾」那一套坐标），
 * 各实验只在几何确有差别时传自己的数字，画法代码只有这一份。
 *
 * 单位：局部坐标，烧杯中轴 x = 0，底座底边 y 向下为正。
 */

export const INK = '#2f2a26'
export const DEP = { x: 10, y: 6.5 }

/* 标准几何（沸腾 / 吸热能力 / 熔化 共用） */
export const RIG = {
  base: { x0: -152, x1: 56, y: 124, h: 15 },
  rod: { x: -140, w: 16, top: -158 },
  topBar: { x0: -132, x1: 4, y: -156, h: 7 },
  midBar: { x0: -132, x1: -60, y: 36, h: 7 },
  gauze: { w: 70, front: 40, back: 16, dx: 32, th: 6 },
  beaker: { halfW: 56, rimY: -58, ryRim: 13, bottomY: 30, ryBot: 7.5, waterY: -22, ryWater: 11.5 },
  tube: { x: 10, top: -174, scaleTop: -130, bot: 2, bulbY: 9 },
  burner: { base: 124, mouth: 87 },
}

export function inkStroke(ctx, w = 2.2) {
  ctx.strokeStyle = INK
  ctx.lineWidth = w
}

/* 水平横杆：上表面平行四边形 + 前立面 + 右端面 */
export function drawBar(ctx, x0, x1, y, h, top = '#dfe4e8', front = '#b3bbc1') {
  ctx.beginPath()
  ctx.moveTo(x0, y)
  ctx.lineTo(x1, y)
  ctx.lineTo(x1 + DEP.x, y - DEP.y)
  ctx.lineTo(x0 + DEP.x, y - DEP.y)
  ctx.closePath()
  ctx.fillStyle = top
  ctx.fill()
  inkStroke(ctx, 1.9)
  ctx.stroke()

  ctx.beginPath()
  ctx.rect(x0, y, x1 - x0, h)
  ctx.fillStyle = front
  ctx.fill()
  inkStroke(ctx, 2.2)
  ctx.stroke()

  ctx.beginPath()
  ctx.moveTo(x1, y)
  ctx.lineTo(x1 + DEP.x, y - DEP.y)
  ctx.lineTo(x1 + DEP.x, y - DEP.y + h)
  ctx.lineTo(x1, y + h)
  ctx.closePath()
  ctx.fillStyle = '#8d949b'
  ctx.fill()
  inkStroke(ctx, 1.6)
  ctx.stroke()
}

/* 十字形夹头：一整条闭合轮廓，横杆插进来就像从夹头里长出来，不留断口 */
export function plusPath(ctx, cx, cy, a, b, r) {
  const P = [
    [-a, -b], [a, -b], [a, -a], [b, -a], [b, a], [a, a], [a, b], [-a, b], [-a, a], [-b, a], [-b, -a], [-a, -a],
  ]
  ctx.beginPath()
  ctx.moveTo(cx + P[0][0], cy + P[0][1])
  for (let i = 1; i < P.length; i++) {
    const prev = P[i - 1]
    const cur = P[i]
    const next = P[(i + 1) % P.length]
    const cross = (cur[0] - prev[0]) * (next[1] - cur[1]) - (cur[1] - prev[1]) * (next[0] - cur[0])
    if (cross < 0) ctx.arcTo(cx + cur[0], cy + cur[1], cx + next[0], cy + next[1], r)
    else ctx.lineTo(cx + cur[0], cy + cur[1])
  }
  ctx.closePath()
}

export function drawClampBlock(ctx, cx, cy) {
  plusPath(ctx, cx, cy, 6.5, 11, 4.5)
  const g = ctx.createLinearGradient(cx - 11, 0, cx + 11, 0)
  g.addColorStop(0, '#c2c8ce')
  g.addColorStop(0.45, '#e9eef2')
  g.addColorStop(1, '#a6aeb5')
  ctx.fillStyle = g
  ctx.fill()
  inkStroke(ctx, 2.4)
  ctx.stroke()
  ctx.beginPath()
  ctx.roundRect(cx - 4.5, cy - 4.5, 9, 9, 2.5)
  ctx.fillStyle = '#7f868d'
  ctx.fill()
  inkStroke(ctx, 1.4)
  ctx.stroke()
}

/* 十字夹咬住温度计的「环」：管身从环里穿过 */
export function drawTubeJaw(ctx, { x = RIG.tube.x, y = -152, rx = 12, ry = 5.5 } = {}) {
  ctx.beginPath()
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(214,220,226,0.5)'
  ctx.fill()
  inkStroke(ctx, 3.2)
  ctx.stroke()
}

/* 铁架台：铸铁底座三面 + 镀铬立杆 + 横杆十字夹
   bars: 'both'（顶杆+中杆，默认）| 'top'（只有顶杆，如温度计实验）
   extraBars: [{ x0, x1, y, h }] 追加横杆（如熔化实验夹试管的那根） */
export function drawIronStand(ctx, { rig = RIG, bars = 'both', extraBars = [], jaw = null, rodCap = false, baseHighlight = false } = {}) {
  const { base, rod, topBar, midBar } = rig

  // 底座上表面
  ctx.beginPath()
  ctx.moveTo(base.x0, base.y)
  ctx.lineTo(base.x1, base.y)
  ctx.lineTo(base.x1 + DEP.x, base.y - DEP.y)
  ctx.lineTo(base.x0 + DEP.x, base.y - DEP.y)
  ctx.closePath()
  ctx.fillStyle = '#a39a8d'
  ctx.fill()
  inkStroke(ctx, 2.2)
  ctx.stroke()

  // 前立面
  const front = ctx.createLinearGradient(0, base.y, 0, base.y + base.h)
  front.addColorStop(0, '#5f574f')
  front.addColorStop(1, '#463f39')
  ctx.beginPath()
  ctx.rect(base.x0, base.y, base.x1 - base.x0, base.h)
  ctx.fillStyle = baseHighlight ? front : '#5f574f'
  ctx.fill()
  inkStroke(ctx, 2.4)
  ctx.stroke()

  // 右侧面
  ctx.beginPath()
  ctx.moveTo(base.x1, base.y)
  ctx.lineTo(base.x1 + DEP.x, base.y - DEP.y)
  ctx.lineTo(base.x1 + DEP.x, base.y - DEP.y + base.h)
  ctx.lineTo(base.x1, base.y + base.h)
  ctx.closePath()
  ctx.fillStyle = '#4a433c'
  ctx.fill()
  inkStroke(ctx, 2)
  ctx.stroke()

  if (baseHighlight) {
    ctx.beginPath()
    ctx.moveTo(base.x0 + 8, base.y - 2.4)
    ctx.lineTo(base.x1 - 8, base.y - 2.4)
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'
    ctx.lineWidth = 1.4
    ctx.stroke()
  }

  // 立杆：左暗、中亮、右灰
  const rodEnd = rig.rod.end == null ? base.y - 3 : rig.rod.end
  const rg = ctx.createLinearGradient(rod.x, 0, rod.x + rod.w, 0)
  rg.addColorStop(0, '#9ba2a9')
  rg.addColorStop(0.35, '#f3f6f8')
  rg.addColorStop(1, '#868d94')
  ctx.beginPath()
  ctx.roundRect(rod.x, rod.top, rod.w, rodEnd - rod.top, 3)
  ctx.fillStyle = rg
  ctx.fill()
  inkStroke(ctx, 2.2)
  ctx.stroke()

  if (rodCap) {
    ctx.beginPath()
    ctx.roundRect(rod.x - 1, rod.top - 2, rod.w + 2, 5, 2)
    ctx.fillStyle = '#aab2b9'
    ctx.fill()
    inkStroke(ctx, 1.6)
    ctx.stroke()
  }

  // ① 顶部横杆（夹温度计）：横杆先画，夹块后画盖住接缝
  drawBar(ctx, topBar.x0, topBar.x1, topBar.y, topBar.h)
  drawClampBlock(ctx, topBar.x0, topBar.y + topBar.h / 2)
  if (jaw) drawTubeJaw(ctx, jaw)

  // ② 中部横杆（托石棉网）
  if (bars === 'both') {
    drawBar(ctx, midBar.x0, midBar.x1, midBar.y, midBar.h)
    drawClampBlock(ctx, midBar.x0, midBar.y + midBar.h / 2)
  }

  // ③ 追加横杆
  extraBars.forEach(b => {
    drawBar(ctx, b.x0, b.x1, b.y, b.h)
    drawClampBlock(ctx, b.x0, b.y + b.h / 2)
  })
}

/* 十字夹夹住温度计：夹头带通孔，两片夹爪咬住管身，右侧紧固旋钮。
   夹头先画，管身后画压在通孔上 —— 读起来是「管身从夹头里穿过去」。 */
export function drawThermoClamp(ctx, { x = RIG.tube.x, cy = RIG.topBar.y + RIG.topBar.h / 2, w = 26, h = 19 } = {}) {
  const x0 = x - w / 2
  const x1 = x + w / 2
  const y0 = cy - h / 2
  const y1 = cy + h / 2
  const holeW = 13.2

  ctx.beginPath()
  ctx.roundRect(x0, y0, w, h, 4)
  const g = ctx.createLinearGradient(x0, 0, x1, 0)
  g.addColorStop(0, '#b8bfc6')
  g.addColorStop(0.4, '#eef3f6')
  g.addColorStop(1, '#9fa7ae')
  ctx.fillStyle = g
  ctx.fill()
  inkStroke(ctx, 2.3)
  ctx.stroke()

  // 通孔阴影（管身从这里穿过）
  ctx.beginPath()
  ctx.roundRect(x - holeW / 2, y0 + 3, holeW, h - 6, 3)
  ctx.fillStyle = 'rgba(70,78,86,0.26)'
  ctx.fill()

  // 夹爪咬口：上下各一段，中间断开咬住管身
  ctx.strokeStyle = 'rgba(52,46,40,0.82)'
  ctx.lineWidth = 1.4
  ;[-1, 1].forEach(sgn => {
    const bx = x + sgn * (holeW / 2)
    ctx.beginPath()
    ctx.moveTo(bx, y0 + 2.4)
    ctx.lineTo(bx, cy - 4)
    ctx.moveTo(bx, cy + 4)
    ctx.lineTo(bx, y1 - 2.4)
    ctx.stroke()
  })

  // 紧固旋钮
  ctx.beginPath()
  ctx.roundRect(x1, cy - 5, 8, 10, 2.5)
  const kg = ctx.createLinearGradient(x1, 0, x1 + 8, 0)
  kg.addColorStop(0, '#8e969d')
  kg.addColorStop(0.5, '#cfd6dc')
  kg.addColorStop(1, '#79818a')
  ctx.fillStyle = kg
  ctx.fill()
  inkStroke(ctx, 1.6)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x1 + 1.6, cy)
  ctx.lineTo(x1 + 6.4, cy)
  ctx.strokeStyle = 'rgba(47,42,38,0.7)'
  ctx.lineWidth = 1.2
  ctx.stroke()
}

/* 石棉网：与铁架台同一套透视的斜置网板，分两遍画（上表面 / 前沿厚度） */
export function drawGauze(ctx, phase = 'back', rig = RIG) {
  const { w, front, back, dx, th } = rig.gauze
  const depth = front - back

  if (phase === 'back') {
    ctx.beginPath()
    ctx.moveTo(-w, front)
    ctx.lineTo(w, front)
    ctx.lineTo(w + dx, back)
    ctx.lineTo(-w + dx, back)
    ctx.closePath()
    ctx.fillStyle = '#d3d8dd'
    ctx.fill()

    ctx.save()
    ctx.clip()
    ctx.strokeStyle = 'rgba(56,50,44,0.36)'
    ctx.lineWidth = 0.8
    for (let x = -w; x <= w; x += 7) {
      ctx.beginPath()
      ctx.moveTo(x, front + 1)
      ctx.lineTo(x + dx, back - 1)
      ctx.stroke()
    }
    for (let t = 0; t <= 1.0001; t += 0.2) {
      const yy = front - depth * t
      ctx.beginPath()
      ctx.moveTo(-w + dx * t, yy)
      ctx.lineTo(w + dx * t, yy)
      ctx.stroke()
    }
    ctx.restore()

    inkStroke(ctx, 2.2)
    ctx.stroke()
    return
  }

  ctx.beginPath()
  ctx.rect(-w, front, w * 2, th)
  ctx.fillStyle = '#b4bbc1'
  ctx.fill()
  inkStroke(ctx, 1.9)
  ctx.stroke()

  ctx.beginPath()
  ctx.moveTo(w, front)
  ctx.lineTo(w + dx, back)
  ctx.lineTo(w + dx, back + th)
  ctx.lineTo(w, front + th)
  ctx.closePath()
  ctx.fillStyle = '#9aa1a7'
  ctx.fill()
  inkStroke(ctx, 1.5)
  ctx.stroke()
}

/* 酒精灯；capOff = true 时灯帽取下来立在底座右边 */
export function drawBurner(ctx, { capOff = true, rig = RIG } = {}) {
  const { base } = rig.burner
  const bodyPath = () => {
    ctx.beginPath()
    ctx.moveTo(-36, base)
    ctx.lineTo(-36, 108)
    ctx.quadraticCurveTo(-36, 96, -18, 92)
    ctx.lineTo(-12, 90)
    ctx.lineTo(-12, 87)
    ctx.lineTo(12, 87)
    ctx.lineTo(12, 90)
    ctx.lineTo(18, 92)
    ctx.quadraticCurveTo(36, 96, 36, 108)
    ctx.lineTo(36, base)
    ctx.quadraticCurveTo(0, base + 8, -36, base)
    ctx.closePath()
  }

  const body = ctx.createLinearGradient(-36, 0, 36, 0)
  body.addColorStop(0, 'rgba(196,214,222,0.95)')
  body.addColorStop(0.38, 'rgba(255,255,255,0.95)')
  body.addColorStop(1, 'rgba(176,196,206,0.95)')
  bodyPath()
  ctx.fillStyle = body
  ctx.fill()

  ctx.save()
  bodyPath()
  ctx.clip()
  ctx.fillStyle = 'rgba(124,212,202,0.55)'
  ctx.fillRect(-40, 106, 80, 28)
  ctx.restore()
  ctx.beginPath()
  ctx.ellipse(0, 106, 30, 6.5, 0, 0, Math.PI * 2)
  ctx.strokeStyle = 'rgba(46,110,104,0.65)'
  ctx.lineWidth = 1.4
  ctx.stroke()

  bodyPath()
  inkStroke(ctx, 2.4)
  ctx.stroke()

  // 灯口：金属圈 + 灯芯管
  ctx.beginPath()
  ctx.ellipse(0, 87, 13, 4.6, 0, 0, Math.PI * 2)
  ctx.fillStyle = '#c9bda0'
  ctx.fill()
  inkStroke(ctx, 1.8)
  ctx.stroke()
  ctx.beginPath()
  ctx.roundRect(-13, 85, 26, 3.6, 1.6)
  ctx.fillStyle = '#b0a284'
  ctx.fill()
  inkStroke(ctx, 1.4)
  ctx.stroke()

  if (capOff) {
    // 灯芯座 + 灯芯（露出灯口，等火焰画上去）
    ctx.beginPath()
    ctx.roundRect(-5, 79, 10, 7, 2)
    ctx.fillStyle = '#cfc8b6'
    ctx.fill()
    inkStroke(ctx, 1.5)
    ctx.stroke()
    ctx.beginPath()
    ctx.roundRect(-3.4, 73, 6.8, 7, 2)
    ctx.fillStyle = '#eae0c6'
    ctx.fill()
    inkStroke(ctx, 1.3)
    ctx.stroke()
    // 取下的灯帽：立在底座右边
    ctx.beginPath()
    ctx.moveTo(45, base - 2)
    ctx.lineTo(45, base - 12)
    ctx.quadraticCurveTo(54, base - 6, 63, base - 12)
    ctx.lineTo(63, base - 2)
    ctx.quadraticCurveTo(54, base + 4, 45, base - 2)
    ctx.closePath()
    ctx.fillStyle = 'rgba(214,222,228,0.95)'
    ctx.fill()
    inkStroke(ctx, 1.8)
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(54, base - 12, 9, 3.6, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(236,241,244,0.95)'
    ctx.fill()
    inkStroke(ctx, 1.6)
    ctx.stroke()
  } else {
    // 灯帽盖在灯口上：圆顶 + 顶钮
    ctx.beginPath()
    ctx.roundRect(-3.2, 66, 6.4, 8, 2.6)
    ctx.fillStyle = 'rgba(228,234,239,0.97)'
    ctx.fill()
    inkStroke(ctx, 1.5)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(-13, 88)
    ctx.quadraticCurveTo(-13, 73, 0, 73)
    ctx.quadraticCurveTo(13, 73, 13, 88)
    ctx.quadraticCurveTo(0, 94, -13, 88)
    ctx.closePath()
    ctx.fillStyle = 'rgba(220,227,233,0.97)'
    ctx.fill()
    inkStroke(ctx, 1.8)
    ctx.stroke()
  }
}

export function drawFlame(ctx, { on = true, t = 0, seed = 0 } = {}) {
  if (!on) return
  const flick = 1 + 0.05 * Math.sin(t * 11 + seed)
  ctx.save()
  ctx.translate(0, 74)
  ctx.scale(1, flick)
  const g = ctx.createLinearGradient(0, -33, 0, 4)
  g.addColorStop(0, '#ffd76a')
  g.addColorStop(0.55, '#ff9f3c')
  g.addColorStop(1, 'rgba(255,140,50,0.75)')
  ctx.beginPath()
  ctx.moveTo(-12, 1)
  ctx.quadraticCurveTo(-12, -20, 0, -33)
  ctx.quadraticCurveTo(12, -20, 12, 1)
  ctx.quadraticCurveTo(0, 7, -12, 1)
  ctx.fillStyle = g
  ctx.fill()
  inkStroke(ctx, 1.5)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(-5.4, 1)
  ctx.quadraticCurveTo(-5.4, -12, 0, -19)
  ctx.quadraticCurveTo(5.4, -12, 5.4, 1)
  ctx.quadraticCurveTo(0, 4, -5.4, 1)
  ctx.fillStyle = 'rgba(255,252,232,0.95)'
  ctx.fill()
  ctx.restore()
}

/* 烧杯：液体 →（裁在液体内画气泡）→ 液面 →（水面破裂气泡）→ 温度计 → 杯体玻璃 → 杯口 → 刻度 → 高光
   hasWater=false 时只画空杯；decorate/overlay 用于气泡等场景化内容；
   tube() 在杯体玻璃之前调用，管身被玻璃压住 = 插在液体里 */
export function drawBeaker(ctx, {
  beaker = RIG.beaker,
  hasWater = true,
  liquid = { top: '#cdeefb', bot: '#8bd0e9' },
  levelY = beaker.waterY,
  ryLevel = beaker.ryWater,
  bottomY = beaker.bottomY,
  decorate = null,
  overlay = null,
  tube = null,
  glass = 'ink',
} = {}) {
  const { halfW, rimY, ryRim, ryBot } = beaker

  if (glass === 'photo') {
    drawBeakerGlass(ctx, { beaker, hasWater, liquid, levelY, ryLevel, bottomY, decorate, overlay, tube })
    return
  }

  if (hasWater) {
    ctx.beginPath()
    ctx.moveTo(-halfW, levelY)
    ctx.lineTo(-halfW, bottomY)
    ctx.quadraticCurveTo(0, bottomY + ryBot * 2, halfW, bottomY)
    ctx.lineTo(halfW, levelY)
    ctx.ellipse(0, levelY, halfW, ryLevel, 0, 0, Math.PI, true)
    ctx.closePath()
    const lg = ctx.createLinearGradient(0, levelY, 0, bottomY + ryBot * 2)
    lg.addColorStop(0, liquid.top)
    lg.addColorStop(1, liquid.bot)
    ctx.fillStyle = lg
    ctx.fill()

    if (decorate) {
      ctx.save()
      ctx.clip()
      decorate(ctx)
      ctx.restore()
    }

    // 液面
    ctx.beginPath()
    ctx.ellipse(0, levelY, halfW - 1, ryLevel, 0, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(47,42,38,0.5)'
    ctx.lineWidth = 1.5
    ctx.stroke()

    if (overlay) overlay(ctx)
  }

  // 温度计：先画管子，再把杯壁玻璃盖上去
  if (tube) tube()

  // 杯体玻璃
  ctx.beginPath()
  ctx.moveTo(-halfW, rimY)
  ctx.lineTo(-halfW, bottomY)
  ctx.quadraticCurveTo(0, bottomY + ryBot * 2, halfW, bottomY)
  ctx.lineTo(halfW, rimY)
  ctx.ellipse(0, rimY, halfW, ryRim, 0, 0, Math.PI, true)
  ctx.closePath()
  ctx.fillStyle = 'rgba(255,255,255,0.16)'
  ctx.fill()
  inkStroke(ctx, 2.4)
  ctx.stroke()

  // 杯口
  ctx.beginPath()
  ctx.ellipse(0, rimY, halfW, ryRim, 0, 0, Math.PI * 2)
  inkStroke(ctx, 2.4)
  ctx.stroke()

  // 杯壁刻度（100 / 200 / 300 mL 三条短刻线）
  ctx.strokeStyle = 'rgba(47,42,38,0.55)'
  ctx.lineWidth = 1
  ;[12, 22, 32].forEach((yy, i) => {
    ctx.beginPath()
    ctx.moveTo(-halfW + 2, yy)
    ctx.lineTo(-halfW + 2 + (i === 1 ? 12 : 9), yy)
    ctx.stroke()
  })

  // 高光
  ctx.beginPath()
  ctx.moveTo(-halfW + 7, rimY + 8)
  ctx.quadraticCurveTo(-halfW + 4, 0, -halfW + 8, bottomY - 14)
  ctx.lineWidth = 4.5
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'
  ctx.stroke()
}

/* 同几何、写实玻璃风格的烧杯：不描墨线，用透明玻璃的亮边/暗边 + 高光 + 接触阴影
   给已经换成写实器材的实验（布朗运动）用，与照片版显微镜、玻璃棒、滴管同一套质感 */
function drawBeakerGlass(ctx, { beaker, hasWater, liquid, levelY, ryLevel, bottomY, decorate, overlay, tube }) {
  const { halfW, rimY, ryRim, ryBot } = beaker

  /* 桌面接触阴影 */
  ctx.beginPath()
  ctx.ellipse(0, bottomY + ryBot * 2 + 3, halfW * 0.98, ryBot * 1.9, 0, 0, Math.PI * 2)
  const shg = ctx.createRadialGradient(0, bottomY + ryBot * 2 + 3, 2, 0, bottomY + ryBot * 2 + 3, halfW)
  shg.addColorStop(0, 'rgba(44,58,70,0.20)')
  shg.addColorStop(1, 'rgba(44,58,70,0)')
  ctx.fillStyle = shg
  ctx.fill()

  /* 液体 */
  if (hasWater) {
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(-halfW + 2, levelY)
    ctx.lineTo(-halfW + 2, bottomY - 2)
    ctx.quadraticCurveTo(0, bottomY + ryBot * 1.6, halfW - 2, bottomY - 2)
    ctx.lineTo(halfW - 2, levelY)
    ctx.ellipse(0, levelY, halfW - 2, ryLevel, 0, 0, Math.PI, true)
    ctx.closePath()
    const lg = ctx.createLinearGradient(0, levelY, 0, bottomY + ryBot * 2)
    lg.addColorStop(0, liquid.top)
    lg.addColorStop(1, liquid.bot)
    ctx.fillStyle = lg
    ctx.fill()

    if (decorate) {
      ctx.save()
      ctx.clip()
      decorate(ctx)
      ctx.restore()
    }
    ctx.restore()

    /* 液面：亮椭圆 + 内圈暗线 */
    ctx.beginPath()
    ctx.ellipse(0, levelY, halfW - 3, ryLevel, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255,255,255,0.22)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(214,232,242,0.95)'
    ctx.lineWidth = 1.3
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(0, levelY, halfW - 5, ryLevel - 1.6, 0, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(120,144,156,0.35)'
    ctx.lineWidth = 0.9
    ctx.stroke()

    if (overlay) overlay(ctx)
  }

  if (tube) tube()

  /* 杯体玻璃：上淡下浓的竖向渐变 */
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(-halfW, rimY)
  ctx.lineTo(-halfW, bottomY)
  ctx.quadraticCurveTo(0, bottomY + ryBot * 2, halfW, bottomY)
  ctx.lineTo(halfW, rimY)
  ctx.ellipse(0, rimY, halfW, ryRim, 0, 0, Math.PI, true)
  ctx.closePath()
  const gg = ctx.createLinearGradient(-halfW, 0, halfW, 0)
  gg.addColorStop(0, 'rgba(226,240,248,0.42)')
  gg.addColorStop(0.18, 'rgba(255,255,255,0.20)')
  gg.addColorStop(0.72, 'rgba(255,255,255,0.12)')
  gg.addColorStop(1, 'rgba(206,226,236,0.44)')
  ctx.fillStyle = gg
  ctx.fill()
  /* 外轮廓：暖白亮边 + 外侧灰边 */
  ctx.strokeStyle = 'rgba(255,255,255,0.92)'
  ctx.lineWidth = 1.8
  ctx.stroke()
  ctx.strokeStyle = 'rgba(150,170,182,0.45)'
  ctx.lineWidth = 3.2
  ctx.stroke()
  ctx.restore()

  /* 杯口：内外两道椭圆（玻璃口沿） */
  ctx.beginPath()
  ctx.ellipse(0, rimY, halfW + 1, ryRim + 0.8, 0, 0, Math.PI * 2)
  ctx.strokeStyle = 'rgba(255,255,255,0.95)'
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.beginPath()
  ctx.ellipse(0, rimY, halfW - 2.4, ryRim - 1.4, 0, 0, Math.PI * 2)
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  ctx.beginPath()
  ctx.ellipse(0, rimY, halfW - 3.4, ryRim - 2.2, 0, Math.PI, Math.PI * 2, true)
  ctx.strokeStyle = 'rgba(120,144,156,0.35)'
  ctx.lineWidth = 0.9
  ctx.stroke()

  /* 杯底厚玻璃 */
  ctx.beginPath()
  ctx.ellipse(0, bottomY - 1, halfW - 6, ryBot * 0.9, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(226,240,248,0.32)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'
  ctx.lineWidth = 1.2
  ctx.stroke()

  /* 刻度线（浅灰，细） */
  ctx.strokeStyle = 'rgba(110,134,148,0.42)'
  ctx.lineWidth = 0.9
  ;[18, 6, -6].forEach((yy, i) => {
    ctx.beginPath()
    ctx.moveTo(-halfW + 4, yy)
    ctx.lineTo(-halfW + 4 + (i === 1 ? 10 : 7), yy)
    ctx.stroke()
  })

  /* 竖向高光：左强右弱 */
  ctx.beginPath()
  ctx.moveTo(-halfW + 9, rimY + 10)
  ctx.quadraticCurveTo(-halfW + 5, (rimY + bottomY) / 2, -halfW + 10, bottomY - 12)
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'
  ctx.lineWidth = 5
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(halfW - 8, rimY + 14)
  ctx.lineTo(halfW - 6, bottomY - 16)
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'
  ctx.lineWidth = 2.4
  ctx.stroke()
}

/* 温度计：管身 + 玻璃泡 + 液柱
   ticks: 'coarse' 每 10 ℃ 一格（沸腾/熔化）| 'fine' 每 1 ℃ 一格 + 数字（温度计/吸热能力）
   zeroY = 0 ℃ 的位置；colEnd = 液柱下端（插进玻璃泡里的长度） */
export function drawThermometer(ctx, {
  x = RIG.tube.x,
  temp = 20,
  top = RIG.tube.top,
  scaleTop = RIG.tube.scaleTop,
  zeroY = null,
  bulbY = RIG.tube.bulbY,
  colEnd = null,
  labels = false,
  ticks = 'fine',
  tMin = 0,
  tMax = 100,
} = {}) {
  const y0 = zeroY == null ? bulbY - 7 : zeroY
  const stop = colEnd == null ? bulbY + 4 : colEnd
  const span = y0 - scaleTop

  ctx.beginPath()
  ctx.roundRect(x - 4, top, 8, bulbY - top + 4, 3.6)
  ctx.fillStyle = 'rgba(255,255,255,0.96)'
  ctx.fill()
  inkStroke(ctx, 1.8)
  ctx.stroke()

  ctx.beginPath()
  ctx.ellipse(x, top, 4, 1.6, 0, 0, Math.PI * 2)
  ctx.fillStyle = '#f2f5f7'
  ctx.fill()
  inkStroke(ctx, 1.4)
  ctx.stroke()

  const yOf = v => y0 - ((v - tMin) / (tMax - tMin)) * span

  // 玻璃泡（先画泡、再画刻度和液柱，液柱压住泡的上沿）
  ctx.beginPath()
  ctx.arc(x, bulbY, 6, 0, Math.PI * 2)
  ctx.fillStyle = '#e23b34'
  ctx.fill()
  ctx.strokeStyle = ticks === 'coarse' ? INK : '#b3241f'
  ctx.lineWidth = ticks === 'coarse' ? 1.6 : 1.2
  ctx.stroke()

  if (ticks === 'coarse') {
    ctx.strokeStyle = 'rgba(60,54,48,0.8)'
    ctx.lineWidth = 0.8
    for (let v = tMin; v <= tMax; v += 10) {
      const y = yOf(v)
      const long = v % 20 === 0
      ctx.beginPath()
      ctx.moveTo(x - 4, y)
      ctx.lineTo(x - 4 - (long ? 7 : 3.6), y)
      ctx.stroke()
    }
  } else {
    ctx.strokeStyle = 'rgba(52,46,40,0.75)'
    for (let v = tMin; v <= tMax; v += 1) {
      const yy = yOf(v)
      const len = v % 10 === 0 ? 7 : v % 5 === 0 ? 4.6 : 2.8
      ctx.lineWidth = v % 10 === 0 ? 1.15 : 0.62
      ctx.beginPath()
      ctx.moveTo(x + 4, yy)
      ctx.lineTo(x + 4 + len, yy)
      ctx.stroke()
    }
    if (labels) {
      ctx.fillStyle = 'rgba(47,42,38,0.9)'
      ctx.font = '700 7px "Microsoft YaHei", sans-serif'
      ctx.textAlign = 'right'
      for (let v = tMin; v <= tMax; v += 20) ctx.fillText(String(v), x - 5.4, yOf(v) + 2.4)
    }
  }

  // 红色液柱（从玻璃泡往上长）
  const value = Math.max(tMin, Math.min(tMax, temp))
  const h = Math.max(2, ((value - tMin) / (tMax - tMin)) * span)
  ctx.beginPath()
  ctx.roundRect(x - 1.8, y0 - h, 3.6, Math.max(2, stop - (y0 - h)), 1.8)
  ctx.fillStyle = '#e23b34'
  ctx.fill()
}

/* ===================== 写实器材（照实物照片画，不描墨线） =====================
 * 1:1 照着实验室实物画：透明玻璃烧杯（倾倒嘴 + 白刻度 + 厚底）、红液玻璃温度计、
 * 白色台式电子天平。都只依赖上面的 RIG 几何，不改变任何实验的布局。
 */

/* 写实烧杯：同 RIG.beaker 几何，透明玻璃 + 水的折射 + 白刻度和倾倒嘴 */
export function drawBeakerReal(ctx, {
  beaker = RIG.beaker,
  hasWater = true,
  liquid = { top: 'rgba(228,244,251,0.82)', bot: 'rgba(150,206,229,0.90)' },
  levelY = beaker.waterY,
  ryLevel = beaker.ryWater,
  bottomY = beaker.bottomY,
  tube = null,
  marks = null,
  warm = 0,
} = {}) {
  const { halfW, rimY, ryRim, ryBot } = beaker
  const botY = bottomY + ryBot * 2
  const innerW = halfW - 2.5

  /* 桌面接触阴影（左右各一片，靠杯底） */
  const shY = botY + 2
  ctx.beginPath()
  ctx.ellipse(2, shY, halfW * 1.02, ryBot * 1.75, 0, 0, Math.PI * 2)
  const shg = ctx.createRadialGradient(2, shY, 1, 2, shY, halfW * 1.02)
  shg.addColorStop(0, 'rgba(38,52,64,0.26)')
  shg.addColorStop(0.62, 'rgba(38,52,64,0.12)')
  shg.addColorStop(1, 'rgba(38,52,64,0)')
  ctx.fillStyle = shg
  ctx.fill()

  /* 后壁（透过玻璃能看到的背面）：极淡，制造圆柱感 */
  ctx.beginPath()
  ctx.ellipse(0, rimY, halfW - 1.5, ryRim, 0, Math.PI, Math.PI * 2)
  ctx.strokeStyle = 'rgba(196,214,226,0.55)'
  ctx.lineWidth = 1.1
  ctx.stroke()

  /* 水 */
  if (hasWater) {
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(-innerW, levelY)
    ctx.lineTo(-innerW, bottomY - 1)
    ctx.quadraticCurveTo(0, bottomY + ryBot * 1.45, innerW, bottomY - 1)
    ctx.lineTo(innerW, levelY)
    ctx.ellipse(0, levelY, innerW, ryLevel, 0, 0, Math.PI, true)
    ctx.closePath()
    const lg = ctx.createLinearGradient(0, levelY, 0, botY)
    lg.addColorStop(0, liquid.top)
    lg.addColorStop(0.55, liquid.bot)
    lg.addColorStop(1, warm > 0.02 ? 'rgba(206,232,244,0.88)' : 'rgba(163,214,234,0.94)')
    ctx.fillStyle = lg
    ctx.fill()

    /* 水里的暗部：左右贴壁一圈深一点，中间透亮 */
    const rg = ctx.createLinearGradient(-innerW, 0, innerW, 0)
    rg.addColorStop(0, 'rgba(96,150,178,0.34)')
    rg.addColorStop(0.14, 'rgba(96,150,178,0.05)')
    rg.addColorStop(0.52, 'rgba(255,255,255,0.05)')
    rg.addColorStop(0.88, 'rgba(96,150,178,0.10)')
    rg.addColorStop(1, 'rgba(96,150,178,0.38)')
    ctx.fillStyle = rg
    ctx.fill()

    /* 热水：底部一点暖光 */
    if (warm > 0.02) {
      const wg = ctx.createRadialGradient(0, bottomY - 4, 2, 0, bottomY - 4, halfW)
      wg.addColorStop(0, `rgba(255,196,150,${(0.24 * warm).toFixed(3)})`)
      wg.addColorStop(1, 'rgba(255,196,150,0)')
      ctx.fillStyle = wg
      ctx.fill()
    }

    /* 水面下沿的一条亮带（折射） */
    ctx.beginPath()
    ctx.ellipse(0, levelY + 2.4, innerW - 1.4, ryLevel - 1.6, 0, Math.PI * 1.02, Math.PI * 1.95)
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'
    ctx.lineWidth = 2.1
    ctx.stroke()
    ctx.restore()

    /* 液面：亮椭圆 + 细边 + 弯月面 */
    ctx.beginPath()
    ctx.ellipse(0, levelY, innerW, ryLevel, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(246,252,255,0.20)'
    ctx.fill()
    ctx.beginPath()
    ctx.ellipse(0, levelY, innerW, ryLevel, 0, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(255,255,255,0.72)'
    ctx.lineWidth = 1.1
    ctx.stroke()
    /* 后半圈更亮（水面反光），前半圈偏灰（水面下沿） */
    ctx.beginPath()
    ctx.ellipse(0, levelY, innerW - 0.6, ryLevel - 0.4, 0, Math.PI * 1.04, Math.PI * 1.96)
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'
    ctx.lineWidth = 1.5
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(0, levelY + 0.6, innerW - 2.2, ryLevel - 1.8, 0, 0, Math.PI)
    ctx.strokeStyle = 'rgba(126,158,176,0.30)'
    ctx.lineWidth = 0.8
    ctx.stroke()
  }

  /* 温度计（玻璃压上来之前先画） */
  if (tube) tube()

  /* 杯身玻璃：中段几乎全透，左右两侧玻璃加厚变暗 */
  ctx.beginPath()
  ctx.moveTo(-halfW, rimY)
  ctx.lineTo(-halfW, bottomY)
  ctx.quadraticCurveTo(0, botY, halfW, bottomY)
  ctx.lineTo(halfW, rimY)
  ctx.ellipse(0, rimY, halfW, ryRim, 0, 0, Math.PI, true)
  ctx.closePath()
  const gg = ctx.createLinearGradient(-halfW, 0, halfW, 0)
  gg.addColorStop(0, 'rgba(190,216,230,0.50)')
  gg.addColorStop(0.06, 'rgba(255,255,255,0.16)')
  gg.addColorStop(0.30, 'rgba(255,255,255,0.05)')
  gg.addColorStop(0.70, 'rgba(255,255,255,0.04)')
  gg.addColorStop(0.94, 'rgba(255,255,255,0.14)')
  gg.addColorStop(1, 'rgba(178,206,222,0.52)')
  ctx.fillStyle = gg
  ctx.fill()
  ctx.strokeStyle = 'rgba(238,248,252,0.95)'
  ctx.lineWidth = 1.4
  ctx.stroke()
  /* 玻璃边缘：外侧一道浅灰，内侧一道亮白，玻璃壁的厚度就出来了 */
  ctx.strokeStyle = 'rgba(116,146,164,0.62)'
  ctx.lineWidth = 2.1
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(-halfW + 1.6, rimY)
  ctx.lineTo(-halfW + 1.6, bottomY)
  ctx.moveTo(halfW - 1.6, rimY)
  ctx.lineTo(halfW - 1.6, bottomY)
  ctx.strokeStyle = 'rgba(255,255,255,0.92)'
  ctx.lineWidth = 1.2
  ctx.stroke()

  /* 厚底玻璃 */
  ctx.beginPath()
  ctx.moveTo(-halfW + 1, bottomY - 0.5)
  ctx.quadraticCurveTo(0, bottomY + ryBot * 1.9, halfW - 1, bottomY - 0.5)
  ctx.lineTo(halfW - 1, bottomY + ryBot * 0.5)
  ctx.quadraticCurveTo(0, botY + 0.6, -halfW + 1, bottomY + ryBot * 0.5)
  ctx.closePath()
  ctx.fillStyle = 'rgba(224,240,248,0.55)'
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(-halfW + 3, bottomY + 1.2)
  ctx.quadraticCurveTo(0, bottomY + ryBot * 1.8, halfW - 3, bottomY + 1.2)
  ctx.strokeStyle = 'rgba(255,255,255,0.72)'
  ctx.lineWidth = 1.3
  ctx.stroke()

  /* 白刻度（印在玻璃上，从左侧内壁伸出来） */
  const ys = marks || [bottomY - 4, bottomY - 19, bottomY - 34, bottomY - 48]
  const names = ['400', '300', '200', '100']
  for (let i = 0; i < ys.length; i++) {
    const yy = ys[i]
    const long = i % 2 === 1
    ctx.strokeStyle = 'rgba(255,255,255,0.94)'
    ctx.lineWidth = long ? 1.5 : 1.1
    ctx.beginPath()
    ctx.moveTo(-innerW + 1.5, yy)
    ctx.lineTo(-innerW + 1.5 + (long ? 15 : 9), yy)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(120,146,162,0.30)'
    ctx.lineWidth = 0.6
    ctx.beginPath()
    ctx.moveTo(-innerW + 1.5, yy + 0.9)
    ctx.lineTo(-innerW + 1.5 + (long ? 15 : 9), yy + 0.9)
    ctx.stroke()
    if (long && halfW >= 46) {
      ctx.save()
      ctx.font = '600 5.6px "Helvetica Neue",Arial,sans-serif'
      ctx.fillStyle = 'rgba(255,255,255,0.95)'
      ctx.textAlign = 'right'
      ctx.textBaseline = 'middle'
      ctx.fillText(names[i] || '', -innerW + 0.6, yy + 0.2)
      ctx.restore()
    }
  }

  /* 竖向高光：左强右弱 */
  ctx.beginPath()
  ctx.moveTo(-halfW + 9, rimY + 11)
  ctx.quadraticCurveTo(-halfW + 5.5, (rimY + bottomY) / 2, -halfW + 10, bottomY - 11)
  ctx.strokeStyle = 'rgba(255,255,255,0.72)'
  ctx.lineWidth = 5.2
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(halfW - 8.5, rimY + 15)
  ctx.lineTo(halfW - 6.5, bottomY - 14)
  ctx.strokeStyle = 'rgba(255,255,255,0.30)'
  ctx.lineWidth = 2.6
  ctx.stroke()

  /* 杯口外翻唇边 */
  ctx.beginPath()
  ctx.ellipse(0, rimY - 0.6, halfW + 1.6, ryRim + 1.1, 0, 0, Math.PI * 2)
  ctx.strokeStyle = 'rgba(255,255,255,0.95)'
  ctx.lineWidth = 2.2
  ctx.stroke()
  ctx.beginPath()
  ctx.ellipse(0, rimY + 1.2, halfW - 1.2, ryRim - 0.6, 0, 0, Math.PI * 2)
  ctx.strokeStyle = 'rgba(150,176,190,0.55)'
  ctx.lineWidth = 1
  ctx.stroke()
  /* 唇边内侧的厚度（后半圈略暗） */
  ctx.beginPath()
  ctx.ellipse(0, rimY, halfW - 2.6, ryRim - 2, 0, Math.PI * 1.02, Math.PI * 1.98)
  ctx.strokeStyle = 'rgba(168,192,204,0.42)'
  ctx.lineWidth = 1.1
  ctx.stroke()

  /* 倾倒嘴（右侧杯口外翻一个小尖） */
  ctx.beginPath()
  ctx.moveTo(halfW - 6, rimY - ryRim * 0.62)
  ctx.quadraticCurveTo(halfW + 9, rimY - ryRim * 0.42, halfW + 7.5, rimY + 1.2)
  ctx.quadraticCurveTo(halfW + 3, rimY + 3.4, halfW - 2, rimY + 2.2)
  ctx.fillStyle = 'rgba(247,252,255,0.88)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(150,176,190,0.62)'
  ctx.lineWidth = 1.1
  ctx.stroke()
}

/* 写实玻璃温度计：白刻度管 + 红液柱（photo 版，给写实器材的实验用） */
export function drawThermometerReal(ctx, {
  x = 0,
  temp = 20,
  top = -104,
  scaleTop = -92,
  zeroY = 12,
  bulbY = 22,
  stop = null,
  labels = true,
} = {}) {
  const colBot = stop == null ? bulbY + 3 : stop
  const span = zeroY - scaleTop
  const yOf = v => zeroY - (v / 100) * span
  const w = 4.6 // 半宽

  /* 玻璃泡 */
  ctx.beginPath()
  ctx.ellipse(x, bulbY, w + 1.6, w + 2, 0, 0, Math.PI * 2)
  const bg = ctx.createRadialGradient(x - 1.6, bulbY - 1.6, 0.6, x, bulbY, w + 2.4)
  bg.addColorStop(0, '#f0716a')
  bg.addColorStop(0.55, '#d8322b')
  bg.addColorStop(1, '#a8201c')
  ctx.fillStyle = bg
  ctx.fill()

  /* 管身：外玻璃 + 里面白刻度条 */
  ctx.beginPath()
  ctx.roundRect(x - w, top, w * 2, bulbY - top + 1, w)
  const tg = ctx.createLinearGradient(x - w, 0, x + w, 0)
  tg.addColorStop(0, 'rgba(226,238,246,0.95)')
  tg.addColorStop(0.28, 'rgba(255,255,255,0.98)')
  tg.addColorStop(0.78, 'rgba(246,251,254,0.96)')
  tg.addColorStop(1, 'rgba(206,222,232,0.95)')
  ctx.fillStyle = tg
  ctx.fill()
  ctx.strokeStyle = 'rgba(150,172,186,0.72)'
  ctx.lineWidth = 0.9
  ctx.stroke()

  /* 顶端圆帽 */
  ctx.beginPath()
  ctx.ellipse(x, top + 1.2, w, 1.9, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(252,254,255,0.98)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(158,178,192,0.6)'
  ctx.lineWidth = 0.7
  ctx.stroke()

  /* 刻度：每 10 ℃ 一条，数字标在左侧 */
  ctx.save()
  for (let v = 0; v <= 100; v += 5) {
    const yy = yOf(v)
    if (yy < scaleTop - 0.5 || yy > zeroY + 0.5) continue
    const major = v % 10 === 0
    ctx.strokeStyle = major ? 'rgba(96,112,124,0.9)' : 'rgba(120,138,150,0.6)'
    ctx.lineWidth = major ? 0.85 : 0.55
    ctx.beginPath()
    ctx.moveTo(x + w - 0.6, yy)
    ctx.lineTo(x + w - 0.6 - (major ? 2.9 : 1.5), yy)
    ctx.stroke()
  }
  if (labels) {
    ctx.font = '600 3.9px "Helvetica Neue",Arial,sans-serif'
    ctx.fillStyle = 'rgba(84,100,112,0.92)'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    for (let v = 0; v <= 100; v += 20) {
      const yy = yOf(v)
      if (yy < scaleTop - 0.5 || yy > zeroY + 0.5) continue
      ctx.fillText(String(v), x - w + 0.5, yy + 0.2)
    }
  }
  ctx.restore()

  /* 红液柱 */
  const v = Math.max(0, Math.min(100, temp))
  const hTop = yOf(v)
  ctx.beginPath()
  ctx.roundRect(x - 1.25, hTop, 2.5, Math.max(2, colBot - hTop), 1.2)
  const cg = ctx.createLinearGradient(x - 1.25, 0, x + 1.25, 0)
  cg.addColorStop(0, '#d3302a')
  cg.addColorStop(0.4, '#f26a60')
  cg.addColorStop(1, '#b5241f')
  ctx.fillStyle = cg
  ctx.fill()

  /* 玻璃竖向高光 */
  ctx.beginPath()
  ctx.moveTo(x - w + 1.1, top + 4)
  ctx.lineTo(x - w + 1.1, bulbY - 4)
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'
  ctx.lineWidth = 1
  ctx.stroke()
}

/* 写实电子天平：白色台式，浅灰称盘 + 绿背光液晶（照视频里的那台） */
export function drawPlatformScale(ctx, {
  x = 0,
  y = 0,          // 称盘上表面（前沿）所在的 y
  w = 148,
  depth = 15,     // 称盘纵深（俯视厚度）
  h = 34,         // 机身高度
  mass = 0,
  unit = 'g',
  decimals = 1,
  hot = false,
  tone = '#f7f7f4',
} = {}) {
  const half = w / 2
  const dTop = y - depth
  const dx = depth * 0.42

  /* 机身投影 */
  ctx.beginPath()
  ctx.ellipse(x + 3, y + h + 2, half * 0.94, 6, 0, 0, Math.PI * 2)
  const sg = ctx.createRadialGradient(x + 3, y + h + 2, 1, x + 3, y + h + 2, half * 0.94)
  sg.addColorStop(0, 'rgba(40,54,66,0.22)')
  sg.addColorStop(1, 'rgba(40,54,66,0)')
  ctx.fillStyle = sg
  ctx.fill()

  /* 称盘：上表面平行四边形 */
  ctx.beginPath()
  ctx.moveTo(x - half, y)
  ctx.lineTo(x + half, y)
  ctx.lineTo(x + half - dx, dTop)
  ctx.lineTo(x - half - dx, dTop)
  ctx.closePath()
  const pg = ctx.createLinearGradient(0, dTop, 0, y)
  pg.addColorStop(0, '#ffffff')
  pg.addColorStop(0.55, '#f3f5f5')
  pg.addColorStop(1, '#dfe4e5')
  ctx.fillStyle = pg
  ctx.fill()
  ctx.strokeStyle = 'rgba(146,162,172,0.55)'
  ctx.lineWidth = 1
  ctx.stroke()

  /* 称盘边缘不锈钢亮线 */
  ctx.beginPath()
  ctx.moveTo(x - half, y)
  ctx.lineTo(x + half, y)
  ctx.strokeStyle = 'rgba(255,255,255,0.95)'
  ctx.lineWidth = 1.6
  ctx.stroke()

  /* 机身正面 */
  ctx.beginPath()
  ctx.roundRect(x - half, y, w, h, 4)
  const bg = ctx.createLinearGradient(0, y, 0, y + h)
  bg.addColorStop(0, tone)
  bg.addColorStop(0.42, '#fbfbf8')
  bg.addColorStop(1, '#e2e4e1')
  ctx.fillStyle = bg
  ctx.fill()
  ctx.strokeStyle = 'rgba(150,164,172,0.6)'
  ctx.lineWidth = 1.1
  ctx.stroke()

  /* 面板分区：左边留白，右边液晶 */
  ctx.beginPath()
  ctx.roundRect(x - half + 10, y + h * 0.30, w * 0.40, h * 0.42, 3)
  ctx.fillStyle = 'rgba(232,236,236,0.9)'
  ctx.fill()

  /* 液晶屏 */
  const lw = w * 0.40
  const lh = h * 0.46
  const lx = x + half - 12 - lw
  const ly = y + h * 0.26
  ctx.beginPath()
  ctx.roundRect(lx, ly, lw, lh, 2.4)
  const lg = ctx.createLinearGradient(lx, ly, lx, ly + lh)
  lg.addColorStop(0, '#22322b')
  lg.addColorStop(1, '#16241f')
  ctx.fillStyle = lg
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,136,146,0.5)'
  ctx.lineWidth = 0.8
  ctx.stroke()

  ctx.save()
  ctx.font = `700 ${Math.round(lh * 0.74)}px "Consolas","Courier New",monospace`
  ctx.fillStyle = '#79f0a6'
  ctx.textAlign = 'right'
  ctx.textBaseline = 'middle'
  ctx.fillText(mass.toFixed(decimals), lx + lw - 7, ly + lh / 2 + 0.4)
  ctx.font = `700 ${Math.round(lh * 0.5)}px "PingFang SC","Microsoft YaHei",system-ui`
  ctx.fillStyle = 'rgba(121,240,166,0.78)'
  ctx.textAlign = 'left'
  ctx.fillText(unit, lx + lw - 6.2, ly + lh / 2 + 0.6)
  ctx.restore()

  /* 两支小脚 */
  ctx.fillStyle = 'rgba(120,132,140,0.75)'
  ctx.beginPath()
  ctx.roundRect(x - half + 12, y + h - 2.4, 10, 3, 1.4)
  ctx.fill()
  ctx.beginPath()
  ctx.roundRect(x + half - 22, y + h - 2.4, 10, 3, 1.4)
  ctx.fill()

  /* 加热指示灯 */
  if (hot) {
    ctx.beginPath()
    ctx.arc(x - half + 24, y + h * 0.52, 2.4, 0, Math.PI * 2)
    ctx.fillStyle = '#ff7a4d'
    ctx.fill()
  }
}

/* 石棉网（写实）：方形铁丝网 + 中间石棉圆片，带一点厚度 */
export function drawGauzeReal(ctx, { x = 0, y = 0, w = 92, depth = 11, th = 4.5, alpha = 1 } = {}) {
  if (alpha <= 0.02) return
  ctx.save()
  ctx.globalAlpha = alpha
  const half = w / 2
  const dx = depth * 0.5

  /* 正面厚度 */
  ctx.beginPath()
  ctx.moveTo(x - half, y)
  ctx.lineTo(x + half, y)
  ctx.lineTo(x + half, y + th)
  ctx.lineTo(x - half, y + th)
  ctx.closePath()
  ctx.fillStyle = 'rgba(150,150,146,0.95)'
  ctx.fill()

  /* 顶面 */
  ctx.beginPath()
  ctx.moveTo(x - half, y)
  ctx.lineTo(x + half, y)
  ctx.lineTo(x + half - dx, y - depth)
  ctx.lineTo(x - half - dx, y - depth)
  ctx.closePath()
  ctx.fillStyle = 'rgba(226,222,212,0.98)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(126,124,116,0.85)'
  ctx.lineWidth = 1
  ctx.stroke()

  /* 铁丝网纹 */
  ctx.save()
  ctx.clip()
  ctx.strokeStyle = 'rgba(118,116,108,0.45)'
  ctx.lineWidth = 0.7
  for (let i = -half; i <= half; i += 6) {
    ctx.beginPath()
    ctx.moveTo(x + i, y)
    ctx.lineTo(x + i - dx, y - depth)
    ctx.stroke()
  }
  for (let j = 0; j <= depth; j += 4) {
    ctx.beginPath()
    ctx.moveTo(x - half, y - j)
    ctx.lineTo(x + half, y - j)
    ctx.stroke()
  }
  ctx.restore()

  /* 中间石棉圆片 */
  ctx.beginPath()
  ctx.ellipse(x - dx * 0.4, y - depth * 0.5, half * 0.62, depth * 0.42, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(238,234,224,0.98)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(158,154,142,0.7)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  ctx.restore()
}

/* 三脚架（写实）：三条细钢腿，前腿略外撇，下脚有小垫 */
export function drawTripodReal(ctx, { x = 0, y = 0, baseY = 74, half = 44, alpha = 1 } = {}) {
  if (alpha <= 0.02) return
  ctx.save()
  ctx.globalAlpha = alpha

  /* 桌面上的一圈影子 */
  ctx.beginPath()
  ctx.ellipse(x - 4, baseY + 1, half * 1.08, 5.4, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(40,54,66,0.14)'
  ctx.fill()

  const leg = (x0, y0, x1, y1, wdt) => {
    const g = ctx.createLinearGradient(x0, 0, x0 + wdt, 0)
    g.addColorStop(0, '#8f9aa2')
    g.addColorStop(0.35, '#e9eef1')
    g.addColorStop(1, '#6d7880')
    ctx.beginPath()
    ctx.moveTo(x0, y0)
    ctx.lineTo(x1, y1)
    ctx.strokeStyle = '#6e7a83'
    ctx.lineWidth = 4.4
    ctx.lineCap = 'round'
    ctx.stroke()
    ctx.strokeStyle = '#c7d2d9'
    ctx.lineWidth = 1.8
    ctx.stroke()
  }

  /* 后腿 */
  leg(x + 6, y + 2, x + half * 0.42, baseY - 1, 2)
  /* 前两腿 */
  leg(x - half * 0.86, y + 2, x - half * 0.98, baseY - 1, 2)
  leg(x + half * 0.5, y + 2, x + half * 0.72, baseY - 1, 2)

  /* 腿脚小垫 */
  ctx.fillStyle = 'rgba(96,104,110,0.9)'
  ;[[x - half * 0.98, baseY - 1], [x + half * 0.72, baseY - 1], [x + half * 0.42, baseY - 1]].forEach(([px, py]) => {
    ctx.beginPath()
    ctx.ellipse(px, py, 3.4, 1.8, 0, 0, Math.PI * 2)
    ctx.fill()
  })
  ctx.restore()
}

/* 酒精灯（写实）：玻璃灯体 + 灯酒 + 金属灯口 + 灯芯 + 火焰 */
export function drawAlcoholLampReal(ctx, {
  x = 0,
  baseY = 74,
  w = 34,
  h = 30,
  lit = false,
  clock = 0,
  alpha = 1,
} = {}) {
  if (alpha <= 0.02) return
  ctx.save()
  ctx.globalAlpha = alpha
  const half = w / 2
  const bodyTop = baseY - h

  /* 桌面影子 */
  ctx.beginPath()
  ctx.ellipse(x + 2, baseY + 1.5, half * 1.1, 3.6, 0, 0, Math.PI * 2)
  const sg = ctx.createRadialGradient(x + 2, baseY + 1.5, 1, x + 2, baseY + 1.5, half * 1.1)
  sg.addColorStop(0, 'rgba(40,54,66,0.25)')
  sg.addColorStop(1, 'rgba(40,54,66,0)')
  ctx.fillStyle = sg
  ctx.fill()

  /* 火焰（画在灯体后面） */
  if (lit) {
    const fl = 1 + Math.sin(clock * 9) * 0.06 + Math.sin(clock * 15.3) * 0.04
    const fy = bodyTop - 3
    const fh = 30 * fl
    const fg = ctx.createLinearGradient(x, fy - fh, x, fy + 6)
    fg.addColorStop(0, 'rgba(255,196,92,0.15)')
    fg.addColorStop(0.35, 'rgba(255,186,72,0.85)')
    fg.addColorStop(0.75, 'rgba(255,146,44,0.95)')
    fg.addColorStop(1, 'rgba(120,180,255,0.85)')
    ctx.beginPath()
    ctx.moveTo(x, fy - fh)
    ctx.bezierCurveTo(x + 8.5 * fl, fy - fh * 0.45, x + 7, fy - 2, x, fy + 4)
    ctx.bezierCurveTo(x - 7, fy - 2, x - 8.5 * fl, fy - fh * 0.45, x, fy - fh)
    ctx.closePath()
    ctx.fillStyle = fg
    ctx.fill()
    /* 内焰 */
    ctx.beginPath()
    ctx.moveTo(x, fy - fh * 0.52)
    ctx.bezierCurveTo(x + 3.4, fy - fh * 0.24, x + 2.6, fy - 1, x, fy + 1.5)
    ctx.bezierCurveTo(x - 2.6, fy - 1, x - 3.4, fy - fh * 0.24, x, fy - fh * 0.52)
    ctx.closePath()
    ctx.fillStyle = 'rgba(255,246,206,0.92)'
    ctx.fill()
  }

  /* 灯体：玻璃罐 */
  ctx.beginPath()
  ctx.moveTo(x - half, bodyTop + 4)
  ctx.lineTo(x - half + 1.5, baseY - 3)
  ctx.quadraticCurveTo(x, baseY + 3.4, x + half - 1.5, baseY - 3)
  ctx.lineTo(x + half, bodyTop + 4)
  ctx.closePath()
  const bg = ctx.createLinearGradient(x - half, 0, x + half, 0)
  bg.addColorStop(0, 'rgba(206,226,236,0.92)')
  bg.addColorStop(0.3, 'rgba(255,255,255,0.72)')
  bg.addColorStop(0.75, 'rgba(238,247,251,0.66)')
  bg.addColorStop(1, 'rgba(196,218,230,0.92)')
  ctx.fillStyle = bg
  ctx.fill()

  /* 灯酒（淡黄） */
  ctx.beginPath()
  ctx.moveTo(x - half + 2, bodyTop + 10)
  ctx.lineTo(x - half + 3, baseY - 4)
  ctx.quadraticCurveTo(x, baseY + 2, x + half - 3, baseY - 4)
  ctx.lineTo(x + half - 2, bodyTop + 10)
  ctx.closePath()
  ctx.fillStyle = 'rgba(246,238,206,0.72)'
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(x - half + 2, bodyTop + 10)
  ctx.lineTo(x + half - 2, bodyTop + 10)
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'
  ctx.lineWidth = 1.2
  ctx.stroke()

  /* 灯体轮廓与高光 */
  ctx.beginPath()
  ctx.moveTo(x - half, bodyTop + 4)
  ctx.lineTo(x - half + 1.5, baseY - 3)
  ctx.quadraticCurveTo(x, baseY + 3.4, x + half - 1.5, baseY - 3)
  ctx.lineTo(x + half, bodyTop + 4)
  ctx.strokeStyle = 'rgba(126,152,168,0.66)'
  ctx.lineWidth = 1.4
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x - half + 5.5, bodyTop + 9)
  ctx.lineTo(x - half + 6.5, baseY - 6)
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'
  ctx.lineWidth = 2.6
  ctx.stroke()

  /* 金属灯口 + 灯芯 */
  ctx.beginPath()
  ctx.roundRect(x - 8.5, bodyTop - 2, 17, 7, 2)
  const mg = ctx.createLinearGradient(x - 8.5, 0, x + 8.5, 0)
  mg.addColorStop(0, '#9aa4ab')
  mg.addColorStop(0.35, '#eceff1')
  mg.addColorStop(1, '#8b959c')
  ctx.fillStyle = mg
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,130,138,0.7)'
  ctx.lineWidth = 0.9
  ctx.stroke()

  ctx.beginPath()
  ctx.roundRect(x - 3.2, bodyTop - 7.5, 6.4, 6, 1.6)
  ctx.fillStyle = lit ? '#8d7a5c' : '#c9c2b2'
  ctx.fill()
  /* 灯芯顶端（点着时发红） */
  if (lit) {
    ctx.beginPath()
    ctx.ellipse(x, bodyTop - 7.4, 3.2, 1.3, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255,138,80,0.9)'
    ctx.fill()
  }
  ctx.restore()
}

/* ===================== 试管与纸盖（熔化实验的水浴装置） ===================== */

/* 写实试管：直筒 + 半球底 + 卷边口。
   实物 Ø15×100 mm，本场景 16 单位/cm → 宽 24、通高 160（top 到 bot）。
   content(ctx, geom) 会在管内被裁剪后调用，用来画管里的碎冰、水、温度计。 */
export function drawTestTubeReal(ctx, {
  x = 0, halfW = 12, top = -124, bot = 36, wall = 1.4, content = null,
} = {}) {
  const r = halfW
  const shoulder = bot - r
  const path = () => {
    ctx.beginPath()
    ctx.moveTo(x - r, top)
    ctx.lineTo(x - r, shoulder)
    ctx.arc(x, shoulder, r, Math.PI, 0, true)
    ctx.lineTo(x + r, top)
    ctx.closePath()
  }

  /* 玻璃背底 */
  path()
  const bg = ctx.createLinearGradient(x - r, 0, x + r, 0)
  bg.addColorStop(0, 'rgba(222,238,248,0.62)')
  bg.addColorStop(0.34, 'rgba(250,254,255,0.28)')
  bg.addColorStop(1, 'rgba(210,230,244,0.62)')
  ctx.fillStyle = bg
  ctx.fill()

  if (content) {
    ctx.save()
    path()
    ctx.clip()
    content(ctx, { x, halfW: r - wall, top, bot: bot - wall })
    ctx.restore()
  }

  /* 轮廓 */
  path()
  ctx.strokeStyle = 'rgba(52,60,66,0.92)'
  ctx.lineWidth = 1.9
  ctx.stroke()

  /* 左壁高光 + 底部反光 */
  ctx.beginPath()
  ctx.moveTo(x - r + 3.2, top + 9)
  ctx.lineTo(x - r + 3.2, shoulder - 5)
  ctx.strokeStyle = 'rgba(255,255,255,0.95)'
  ctx.lineWidth = 2.6
  ctx.stroke()

  ctx.beginPath()
  ctx.arc(x, shoulder, r - 2.8, Math.PI * 0.70, Math.PI * 0.94)
  ctx.strokeStyle = 'rgba(255,255,255,0.78)'
  ctx.lineWidth = 2
  ctx.stroke()

  /* 卷边管口 */
  ctx.beginPath()
  ctx.ellipse(x, top, r + 1.5, 3.2, 0, 0, Math.PI * 2)
  ctx.strokeStyle = 'rgba(52,60,66,0.92)'
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.beginPath()
  ctx.ellipse(x, top, r + 1.5, 3.2, 0, Math.PI, Math.PI * 2)
  ctx.fillStyle = 'rgba(255,255,255,0.72)'
  ctx.fill()
}

/* 带孔纸盖：硬纸板盖住杯口，中间留孔让温度计穿过。
   孔用 evenodd 真正挖空 —— 温度计是先画的，挖空后才透得出来。 */
export function drawPaperLid(ctx, {
  x = 0, y = 0, rx = 61, ry = 16, holeX = 0, hole = 7,
} = {}) {
  ctx.save()
  ctx.beginPath()
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
  ctx.ellipse(holeX, y, hole, hole * 0.42, 0, 0, Math.PI * 2)
  const g = ctx.createLinearGradient(x - rx, y - ry, x + rx, y + ry)
  g.addColorStop(0, 'rgba(253,248,235,0.99)')
  g.addColorStop(0.55, 'rgba(241,232,210,0.99)')
  g.addColorStop(1, 'rgba(225,213,186,0.99)')
  ctx.fillStyle = g
  ctx.fill('evenodd')
  ctx.strokeStyle = 'rgba(148,144,130,0.8)'
  ctx.lineWidth = 1.3
  ctx.stroke()

  /* 纸板厚度：外沿压一道暗边 */
  ctx.beginPath()
  ctx.ellipse(x, y, rx, ry, 0, 0.10 * Math.PI, 0.90 * Math.PI)
  ctx.strokeStyle = 'rgba(168,163,148,0.55)'
  ctx.lineWidth = 2.6
  ctx.stroke()
  ctx.restore()
}
