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

/* 需要圆角接头的地方（曲线、夹头）单独开一下 */
function roundJoin(ctx) {
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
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

  const yOf = v => y0 - (v / 100) * span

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
    for (let v = 0; v <= 100; v += 10) {
      const y = yOf(v)
      const long = v % 20 === 0
      ctx.beginPath()
      ctx.moveTo(x - 4, y)
      ctx.lineTo(x - 4 - (long ? 7 : 3.6), y)
      ctx.stroke()
    }
  } else {
    ctx.strokeStyle = 'rgba(52,46,40,0.75)'
    for (let v = 0; v <= 100; v += 1) {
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
      for (let v = 0; v <= 100; v += 20) ctx.fillText(String(v), x - 5.4, yOf(v) + 2.4)
    }
  }

  // 红色液柱（从玻璃泡往上长）
  const value = Math.max(0, Math.min(100, temp))
  const h = Math.max(2, (value / 100) * span)
  ctx.beginPath()
  ctx.roundRect(x - 1.8, y0 - h, 3.6, Math.max(2, stop - (y0 - h)), 1.8)
  ctx.fillStyle = '#e23b34'
  ctx.fill()
}
