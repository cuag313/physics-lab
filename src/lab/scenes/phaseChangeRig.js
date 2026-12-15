/* 物态变化综合 —— 器材画法共享模块
 *
 * 熔化 / 汽化两步的装置（铁架台、石棉网、烧杯、温度计、酒精灯）一律走 thermalRig.js，
 * 这里只补 thermalRig 里没有的四样：碎冰、沸腾气泡与水汽、液化的玻璃片与水滴、碘锤（升华 / 凝华），
 * 以及「温度—时间图像」这张图表的画法。
 *
 * 单位：局部坐标，调用方先 translate / scale 好再调用。
 */

export const INK = '#2f2a26'

/* 确定性伪随机：同一个 seed 每帧取值一致，冰粒和水汽不会抖 */
export function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

/* ---------------- 碎冰 ---------------- */
/* melt 0→1：冰粒从上层开始消失，水面随之略升，杯里只剩水 */
export function drawIceChunks(ctx, { levelY, bottomY, halfW, melt = 0, iceTint = 0, chip = 1, count = 40 } = {}) {
  const N = count
  const top = levelY - 8 + melt * 8
  const span = Math.max(6, bottomY - top)
  for (let i = 0; i < N; i++) {
    const order = hash(i * 2.7 + 0.4)
    if (melt > 0.02 && order < melt * 1.1) continue
    const rx = hash(i * 5.3 + 1.1)
    const ry = hash(i * 8.9 + 2.6)
    const rr = hash(i * 3.3 + 4.2)
    const s = (3.6 + hash(i * 6.1 + 7.7) * 4.2) * chip
    /* 冰粒往中间堆，杯壁两侧留一点水，像真的碎冰 */
    const margin = Math.min(10, halfW * 0.3)
    const x = (-halfW + margin) + rx * (halfW - margin) * 2
    const y = top + ry * span
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate((rr - 0.5) * 0.9)
    ctx.beginPath()
    ctx.roundRect(-s, -s * 0.72, s * 2, s * 1.44, s * 0.34)
    const g = ctx.createLinearGradient(-s, -s, s * 0.6, s)
    g.addColorStop(0, 'rgba(255,255,255,0.98)')
    g.addColorStop(0.5, `rgba(238,250,255,${0.96 - iceTint * 0.06})`)
    g.addColorStop(1, 'rgba(196,230,246,0.95)')
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = 'rgba(146,192,216,0.55)'
    ctx.lineWidth = 0.6
    ctx.stroke()
    /* 冰面反光：一道斜亮边 */
    ctx.beginPath()
    ctx.moveTo(-s * 0.5, -s * 0.4)
    ctx.lineTo(s * 0.1, -s * 0.56)
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'
    ctx.lineWidth = 1.1
    ctx.stroke()
    ctx.restore()
  }
}

/* ---------------- 沸腾气泡 ---------------- */
/* 杯内：气泡从杯底升到水面，上升途中变大；水面：气泡破裂的水花 */
export function drawBoilingBubbles(ctx, { levelY, bottomY, halfW, intensity = 0, clock = 0, phase = 'boil', bubbleSeed = 0 } = {}) {
  if (intensity <= 0.02) return
  const N = 26
  const clip = { x0: -halfW + 4, x1: halfW - 4 }
  for (let i = 0; i < N; i++) {
    const seed = i + bubbleSeed * 31
    const period = 1.1 + hash(seed * 1.7) * 1.1
    let p = ((clock / period) + hash(seed * 4.3)) % 1
    if (hash(seed * 9.1) > intensity) continue
    const x = clip.x0 + hash(seed * 2.2) * (clip.x1 - clip.x0) * 0.94 + (clip.x1 - clip.x0) * 0.03
    const y = bottomY - 2 - p * (bottomY - levelY - 3)
    const wob = Math.sin(clock * 5 + seed) * (1.2 + p * 2.2)
    /* 沸腾前气泡上升途中变小、到不了水面；沸腾时越来越大 */
    const grow = phase === 'pre' ? 1 - p * 0.55 : 1 + p * 1.9
    const r = (0.9 + hash(seed * 6.4) * 1.5) * grow
    ctx.beginPath()
    ctx.arc(x + wob, y, r, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255,255,255,0.62)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(110,170,200,0.85)'
    ctx.lineWidth = 0.8
    ctx.stroke()
    if (r > 2.2) {
      ctx.beginPath()
      ctx.arc(x + wob - r * 0.3, y - r * 0.34, r * 0.34, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(255,255,255,0.85)'
      ctx.fill()
    }
  }
  /* 水面翻腾：几处破裂的白色小弧 */
  if (phase !== 'pre') {
    for (let i = 0; i < 5; i++) {
      const p = ((clock * 0.9 + hash(i * 3.7)) % 1)
      const x = -halfW * 0.7 + hash(i * 5.1) * halfW * 1.4
      const r = 2.5 + p * 5
      ctx.beginPath()
      ctx.ellipse(x, levelY - 1, r, r * 0.34, 0, Math.PI, Math.PI * 2)
      ctx.strokeStyle = `rgba(255,255,255,${(0.85 * (1 - p)).toFixed(3)})`
      ctx.lineWidth = 1.3
      ctx.stroke()
    }
  }
}

/* ---------------- 水汽 ---------------- */
/* 上升的细波浪线：汽化时从水面升起 */
export function drawSteam(ctx, { x = 0, y = 0, intensity = 0, clock = 0, width = 70, count = 6, rise = 62, tint = '150,186,204' } = {}) {
  if (intensity <= 0.02) return
  /* 白气=小水珠团，用柔边气团堆出来，不是线条 */
  for (let i = 0; i < count; i++) {
    const h1 = hash(i * 4.9 + 2.2)
    const h2 = hash(i * 8.3 + 5.5)
    const sp = 0.2 + h1 * 0.12
    const ph = (clock * sp + h2) % 1
    const spread = 6 + ph * width * 0.42
    const x0 = x - width / 2 + h1 * width + Math.sin(clock * 1.3 + i * 1.7) * spread * 0.4
    const y0 = y - ph * rise
    const a = intensity * 0.55 * Math.sin(Math.PI * Math.pow(ph, 0.62)) * (0.55 + h1 * 0.45)
    if (a <= 0.015) continue
    const rr = 7 + ph * 17 + h1 * 5
    const g = ctx.createRadialGradient(x0, y0, 0, x0, y0, rr)
    g.addColorStop(0, `rgba(255,255,255,${(a * 1.1).toFixed(3)})`)
    g.addColorStop(0.5, `rgba(${tint},${a.toFixed(3)})`)
    g.addColorStop(1, `rgba(${tint},0)`)
    ctx.beginPath()
    ctx.arc(x0, y0, rr, 0, Math.PI * 2)
    ctx.fillStyle = g
    ctx.fill()
  }
}

/* ---------------- 玻璃片（液化） ---------------- */
/* 略俯视偏右的玻璃片，悬在烧杯口上方；drops 0→1 表示下表面凝结的水珠多少 */
export function drawGlassPlate(ctx, { x = 0, y = 0, w = 116, h = 26, rot = -0.15, drops = 0, clock = 0 } = {}) {
  /* 以玻璃片下边中点为原点：板面向上抬起 h，整体绕原点转 rot（负数=右端抬高，斜搭在杯口上） */
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)

  const half = w / 2
  const r = 4

  /* 水珠向下滴落（先画，落在板下） */
  for (let i = 0; i < 4; i++) {
    if (drops < 0.35 + i * 0.12) continue
    const h1 = hash(i * 6.2 + 1.9)
    const pr = (clock * 0.5 + h1) % 1
    const px = -half * 0.55 + h1 * w * 0.55
    const py = pr * 36
    ctx.beginPath()
    ctx.ellipse(px, py, 1.6, 2.4, 0, 0, Math.PI * 2)
    ctx.fillStyle = `rgba(126,190,224,${(0.85 * (1 - pr)).toFixed(3)})`
    ctx.fill()
  }

  /* 板身 */
  ctx.beginPath()
  ctx.moveTo(-half + r, -h)
  ctx.lineTo(half - r, -h)
  ctx.quadraticCurveTo(half, -h, half, -h + r)
  ctx.lineTo(half, -r)
  ctx.quadraticCurveTo(half, 0, half - r, 0)
  ctx.lineTo(-half + r, 0)
  ctx.quadraticCurveTo(-half, 0, -half, -r)
  ctx.lineTo(-half, -h + r)
  ctx.quadraticCurveTo(-half, -h, -half + r, -h)
  ctx.closePath()
  const g = ctx.createLinearGradient(0, -h, 0, 0)
  g.addColorStop(0, 'rgba(240,250,255,0.94)')
  g.addColorStop(0.55, 'rgba(219,240,250,0.9)')
  g.addColorStop(1, 'rgba(198,228,242,0.92)')
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = 'rgba(104,142,162,0.9)'
  ctx.lineWidth = 1.3
  ctx.stroke()

  /* 板内两条斜反光，去掉"一张纸"的感觉 */
  ctx.save()
  ctx.clip()
  ctx.beginPath()
  ctx.moveTo(-half + w * 0.18, 2)
  ctx.lineTo(-half + w * 0.36, -h - 2)
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'
  ctx.lineWidth = 3
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(-half + w * 0.42, 2)
  ctx.lineTo(-half + w * 0.52, -h - 2)
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'
  ctx.lineWidth = 1.6
  ctx.stroke()

  /* 下表面凝结的水珠：铺在板面上，越往下越密 */
  const n = Math.round(drops * 24)
  for (let i = 0; i < n; i++) {
    const u = hash(i * 3.1 + 0.6)
    const v = hash(i * 7.3 + 2.4)
    const px = -half + 4 + u * (w - 8)
    const py = -h + 3.5 + Math.pow(v, 0.7) * (h - 6)
    const rr = 1.2 + hash(i * 5.7) * 1.7
    ctx.beginPath()
    ctx.ellipse(px, py, rr, rr * 0.86, 0, 0, Math.PI * 2)
    const dg = ctx.createRadialGradient(px - rr * 0.3, py - rr * 0.35, 0.2, px, py, rr)
    dg.addColorStop(0, 'rgba(255,255,255,0.98)')
    dg.addColorStop(0.55, 'rgba(168,220,242,0.92)')
    dg.addColorStop(1, 'rgba(108,176,212,0.9)')
    ctx.fillStyle = dg
    ctx.fill()
  }
  ctx.restore()

  /* 上沿高光 + 断面厚度 */
  ctx.beginPath()
  ctx.moveTo(-half + r + 1, -h + 1.2)
  ctx.lineTo(half - r - 1, -h + 1.2)
  ctx.strokeStyle = 'rgba(255,255,255,0.95)'
  ctx.lineWidth = 1.6
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(-half, 0)
  ctx.lineTo(half, 0)
  ctx.strokeStyle = 'rgba(96,138,160,0.95)'
  ctx.lineWidth = 2.2
  ctx.stroke()

  ctx.restore()
}
/* ---------------- 碘锤 ---------------- */
/* 锤形密封玻璃管：横着的圆柱头 + 中段向下的细管。
   vapor 0→1：紫色碘蒸气浓度；crystals 0→1：内壁凝华出的针状碘晶体；soild 0→1：底部剩下的固态碘 */
/* 局部单位 ≈ 0.57 mm：锤头 Ø2.0 cm × 3.2 cm、柄 Ø0.7 cm × 5.5 cm，全长约 8 cm（照实物） */
export function drawIodineHammer(ctx, { vapor = 0, crystals = 0, solid = 1, clock = 0, stemUp = false } = {}) {
  /* 1:1 实物：碘锤总长 80 mm —— 玻璃球头 Ø20×32 mm，玻璃柄 Ø7×48 mm。
     局部单位：1 mm = 1.6 单位，所以整支从 y=-25.6 到 y=102.4（共 128 单位 = 80 mm）。
     stemUp：柄朝上（球头朝下泡在水浴里用）。只镜像"柄"，管内的固态碘堆/晶体/蒸气
     始终贴着球头的 +y 侧（重力向下），不能靠整体旋转 180° 实现，否则碘堆会翻到头顶。 */
  const HEAD = { x0: -16, x1: 16, ry: 25.6 }
  const STEM = { w: 11.2, y0: 18, y1: 102.4 }
  const stemA = stemUp ? -STEM.y1 : STEM.y0
  const stemB = stemUp ? -STEM.y0 : STEM.y1

  const headPath = () => {
    ctx.beginPath()
    ctx.roundRect(HEAD.x0, -HEAD.ry, HEAD.x1 - HEAD.x0, HEAD.ry * 2, HEAD.ry)
  }
  const stemPath = () => {
    ctx.beginPath()
    ctx.roundRect(-STEM.w / 2, stemA, STEM.w, stemB - stemA, STEM.w / 2)
  }

  /* 玻璃背底 */
  ctx.save()
  headPath()
  ctx.fillStyle = 'rgba(238,247,252,0.38)'
  ctx.fill()
  stemPath()
  ctx.fillStyle = 'rgba(240,248,252,0.35)'
  ctx.fill()
  ctx.restore()

  /* 紫色碘蒸气：沿管腔铺一层，越靠下越浓 */
  if (vapor > 0.015) {
    ctx.save()
    headPath()
    ctx.clip()
    const g = ctx.createLinearGradient(0, HEAD.ry, 0, -HEAD.ry)
    g.addColorStop(0, `rgba(88,26,104,${(0.62 * vapor).toFixed(3)})`)
    g.addColorStop(0.55, `rgba(126,44,138,${(0.48 * vapor).toFixed(3)})`)
    g.addColorStop(1, `rgba(170,104,182,${(0.26 * vapor).toFixed(3)})`)
    ctx.fillStyle = g
    ctx.fill()
    /* 轻轻翻滚的浓度差 */
    for (let i = 0; i < 3; i++) {
      const ph = (clock * 0.22 + i * 0.33) % 1
      ctx.beginPath()
      ctx.ellipse(-18 + i * 18, 8 - ph * 20, 9 + ph * 5, 4, 0.2, 0, Math.PI * 2)
      ctx.fillStyle = `rgba(196,140,206,${(0.10 * vapor * Math.sin(Math.PI * ph)).toFixed(3)})`
      ctx.fill()
    }
    ctx.restore()

    ctx.save()
    stemPath()
    ctx.clip()
    const sg = ctx.createLinearGradient(0, stemUp ? -STEM.y0 : STEM.y1, 0, stemUp ? -STEM.y1 : STEM.y0)
    sg.addColorStop(0, `rgba(96,30,110,${(0.6 * vapor).toFixed(3)})`)
    sg.addColorStop(1, `rgba(150,72,160,${(0.34 * vapor).toFixed(3)})`)
    ctx.fillStyle = sg
    ctx.fill()
    ctx.restore()
  }

  /* 底部的固态碘颗粒：先铺一层暗紫色小堆，再撒颗粒做出颗粒感 */
  if (solid > 0.02) {
    ctx.save()
    headPath()
    ctx.clip()
    ctx.beginPath()
    ctx.moveTo(HEAD.x0 + 2.5, HEAD.ry - 0.5)
    ctx.quadraticCurveTo(-2, HEAD.ry - 22 - 6 * solid, HEAD.x1 - 2.5, HEAD.ry - 0.5)
    ctx.closePath()
    ctx.fillStyle = `rgba(48,16,56,${(0.6 + 0.35 * solid).toFixed(3)})`
    ctx.fill()
    ctx.restore()

    const n = Math.round(solid * 26)
    for (let i = 0; i < n; i++) {
      const h1 = hash(i * 3.7 + 0.9)
      ctx.beginPath()
      ctx.arc(
        HEAD.x0 + 4 + h1 * (HEAD.x1 - HEAD.x0 - 8),
        HEAD.ry - 2.5 - hash(i * 8.1) * 9,
        1.3 + hash(i * 5.3) * 1.5,
        0, Math.PI * 2,
      )
      ctx.fillStyle = 'rgba(34,10,42,0.95)'
      ctx.fill()
    }
  }

  /* 凝华出的针状晶体：贴着内壁长，底部多、上部少 */
  if (crystals > 0.02) {
    const n = Math.round(crystals * 14)
    ctx.save()
    headPath()
    ctx.clip()
    for (let i = 0; i < n; i++) {
      const side = hash(i * 2.3) > 0.2 ? 1 : -1
      const u = hash(i * 6.1 + 1.4)
      const px = HEAD.x0 + 6 + u * (HEAD.x1 - HEAD.x0 - 12)
      const py = side > 0
        ? HEAD.ry - 1.4 - hash(i * 4.4) * 2.4
        : -HEAD.ry + 1.4 + hash(i * 4.4) * 2.4
      const len = 4.6 + hash(i * 9.2) * 5.6
      const lean = (hash(i * 7.1) - 0.5) * 0.62
      const tipX = px + Math.sin(lean) * len
      const tipY = py - side * Math.cos(lean) * len
      /* 针：底部粗、尖端细 */
      ctx.beginPath()
      ctx.moveTo(px - 1.1, py)
      ctx.lineTo(tipX, tipY)
      ctx.lineTo(px + 1.1, py)
      ctx.closePath()
      ctx.fillStyle = `rgba(58,20,68,${(0.55 + 0.4 * crystals).toFixed(3)})`
      ctx.fill()
      /* 针尖的一点反光，晶体才有“亮”的感觉 */
      ctx.beginPath()
      ctx.moveTo(tipX, tipY)
      ctx.lineTo(px + 0.2, py - side * len * 0.45)
      ctx.strokeStyle = `rgba(214,176,226,${(0.35 * crystals).toFixed(3)})`
      ctx.lineWidth = 0.7
      ctx.stroke()
    }
    ctx.restore()

    ctx.save()
    stemPath()
    ctx.clip()
    for (let i = 0; i < Math.round(crystals * 14); i++) {
      const py = stemA + hash(i * 5.9) * (stemB - stemA)
      const px = (hash(i * 3.3) > 0.5 ? 1 : -1) * (STEM.w / 2 - 1)
      ctx.beginPath()
      ctx.moveTo(px, py)
      ctx.lineTo(px * 0.3, py + 2.4)
      ctx.strokeStyle = `rgba(70,28,78,${(0.5 * crystals).toFixed(3)})`
      ctx.lineWidth = 0.8
      ctx.stroke()
    }
    ctx.restore()
  }

  /* 圆柱感：左亮右暗，玻璃管才有体积（小尺寸下就靠这一层撑着） */
  ctx.save()
  headPath()
  ctx.clip()
  const cyl = ctx.createLinearGradient(HEAD.x0, 0, HEAD.x1, 0)
  cyl.addColorStop(0, 'rgba(255,255,255,0.34)')
  cyl.addColorStop(0.26, 'rgba(255,255,255,0.12)')
  cyl.addColorStop(0.62, 'rgba(60,20,70,0.04)')
  cyl.addColorStop(1, 'rgba(52,16,62,0.30)')
  ctx.fillStyle = cyl
  ctx.fillRect(HEAD.x0, -HEAD.ry, HEAD.x1 - HEAD.x0, HEAD.ry * 2)
  ctx.restore()

  ctx.save()
  stemPath()
  ctx.clip()
  const cys = ctx.createLinearGradient(-STEM.w / 2, 0, STEM.w / 2, 0)
  cys.addColorStop(0, 'rgba(255,255,255,0.34)')
  cys.addColorStop(0.4, 'rgba(255,255,255,0.06)')
  cys.addColorStop(1, 'rgba(52,16,62,0.28)')
  ctx.fillStyle = cys
  ctx.fillRect(-STEM.w / 2, Math.min(stemA, stemB), STEM.w, Math.abs(stemB - stemA))
  ctx.restore()

  /* 玻璃：轮廓 + 高光 */
  headPath()
  ctx.strokeStyle = INK
  ctx.lineWidth = 2.1
  ctx.stroke()
  stemPath()
  ctx.strokeStyle = INK
  ctx.lineWidth = 1.9
  ctx.stroke()

  /* 头部两端的弧面高光 */
  ctx.beginPath()
  ctx.moveTo(HEAD.x0 + 6, -HEAD.ry + 5)
  ctx.quadraticCurveTo(HEAD.x0 + 2.5, 0, HEAD.x0 + 6, HEAD.ry - 5)
  ctx.strokeStyle = 'rgba(255,255,255,0.98)'
  ctx.lineWidth = 4.2
  ctx.stroke()

  ctx.beginPath()
  ctx.moveTo(HEAD.x0 + 14, -HEAD.ry + 3.4)
  ctx.lineTo(HEAD.x1 - 12, -HEAD.ry + 3.4)
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'
  ctx.lineWidth = 2.2
  ctx.stroke()

  /* 细管口（密封端）的小封头 */
  ctx.beginPath()
  ctx.arc(0, stemB, STEM.w / 2, stemUp ? Math.PI : 0, stemUp ? Math.PI * 2 : Math.PI)
  ctx.strokeStyle = INK
  ctx.lineWidth = 1.6
  ctx.stroke()
}

/* ---------------- 温度—时间图像 ---------------- */
/* data: [{ t, temp }]；plateaus: [{ temp, label, color }] 画成一条虚线平台 */
export function drawTTCurve(ctx, {
  x, y, w, h,
  data = [],
  minT = -20,
  maxT = 110,
  maxS = 60,
  plateaus = [],
  accent = '#1565C0',
  unit = '℃',
  title = '温度—时间图像',
  emptyHint = '',
} = {}) {
  /* 卡片 */
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, 10)
  ctx.fillStyle = 'rgba(255,255,255,0.96)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(207,216,220,0.95)'
  ctx.lineWidth = 1
  ctx.stroke()

  const m = { l: 34, r: 12, t: 26, b: 26 }
  const px = x + m.l
  const py = y + m.t
  const pw = w - m.l - m.r
  const ph = h - m.t - m.b

  ctx.font = '700 9px "PingFang SC","Microsoft YaHei",system-ui'
  ctx.fillStyle = '#37474F'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(title, x + 10, y + 15)

  const tMax = Math.max(maxS, data.length ? data[data.length - 1].t : 0)
  const toX = t => px + Math.min(t / tMax, 1) * pw
  const toY = v => py + ph - ((v - minT) / (maxT - minT)) * ph

  /* 网格 */
  ctx.font = '600 7.6px "PingFang SC","Microsoft YaHei",system-ui'
  for (let v = Math.ceil(minT / 20) * 20; v <= maxT; v += 20) {
    const yy = toY(v)
    ctx.beginPath()
    ctx.moveTo(px, yy)
    ctx.lineTo(px + pw, yy)
    ctx.strokeStyle = v === 0 ? 'rgba(120,144,156,0.38)' : 'rgba(224,232,238,0.95)'
    ctx.lineWidth = v === 0 ? 1.1 : 0.8
    ctx.stroke()
    ctx.fillStyle = '#90A4AE'
    ctx.textAlign = 'right'
    ctx.fillText(String(v), px - 5, yy + 2.6)
  }
  const dt = tMax <= 40 ? 10 : tMax <= 80 ? 20 : 30
  for (let t = 0; t <= tMax + 0.01; t += dt) {
    const xx = toX(t)
    ctx.beginPath()
    ctx.moveTo(xx, py)
    ctx.lineTo(xx, py + ph)
    ctx.strokeStyle = 'rgba(232,238,243,0.95)'
    ctx.lineWidth = 0.8
    ctx.stroke()
    ctx.fillStyle = '#90A4AE'
    ctx.textAlign = 'center'
    ctx.fillText(String(Math.round(t)), xx, py + ph + 12)
  }

  /* 坐标轴 */
  ctx.beginPath()
  ctx.moveTo(px, py)
  ctx.lineTo(px, py + ph)
  ctx.lineTo(px + pw, py + ph)
  ctx.strokeStyle = 'rgba(120,144,156,0.7)'
  ctx.lineWidth = 1.1
  ctx.stroke()

  ctx.font = '600 7.6px "PingFang SC","Microsoft YaHei",system-ui'
  ctx.fillStyle = '#78909C'
  ctx.textAlign = 'left'
  ctx.fillText(`T / ${unit}`, px - 26, py - 8)
  ctx.textAlign = 'right'
  ctx.fillText('t / s', px + pw, py + ph + 21)

  /* 平台线（熔点 / 沸点） */
  for (const p of plateaus) {
    const yy = toY(p.temp)
    ctx.save()
    ctx.setLineDash([5, 4])
    ctx.beginPath()
    ctx.moveTo(px, yy)
    ctx.lineTo(px + pw, yy)
    ctx.strokeStyle = p.color || 'rgba(230,145,40,0.85)'
    ctx.lineWidth = 1.3
    ctx.stroke()
    ctx.restore()
    ctx.font = '700 7.8px "PingFang SC","Microsoft YaHei",system-ui'
    ctx.fillStyle = p.color || '#B26A00'
    ctx.textAlign = 'left'
    ctx.fillText(p.label, px + 4, yy - 4)
  }

  /* 曲线 */
  if (data.length > 1) {
    ctx.save()
    ctx.beginPath()
    ctx.rect(px, py - 2, pw, ph + 3)
    ctx.clip()
    ctx.beginPath()
    data.forEach((d, i) => {
      const xx = toX(d.t)
      const yy = toY(d.temp)
      if (i === 0) ctx.moveTo(xx, yy)
      else ctx.lineTo(xx, yy)
    })
    ctx.strokeStyle = accent
    ctx.lineWidth = 2.1
    ctx.lineJoin = 'round'
    ctx.stroke()

    const last = data[data.length - 1]
    ctx.beginPath()
    ctx.arc(toX(last.t), toY(last.temp), 3.4, 0, Math.PI * 2)
    ctx.fillStyle = accent
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'
    ctx.lineWidth = 1.4
    ctx.stroke()
    ctx.restore()
  } else if (emptyHint) {
    ctx.font = '600 9px "PingFang SC","Microsoft YaHei",system-ui'
    ctx.fillStyle = '#B0BEC5'
    ctx.textAlign = 'center'
    ctx.fillText(emptyHint, px + pw / 2, py + ph / 2 + 4)
  }
}




