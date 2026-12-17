import OpticsStepDemo from './OpticsStepDemo'
import NbInterferenceDiffractionLab from './NbInterferenceDiffractionLab'
import { chip } from './brownianRig'
import {
  DEMO, LAMBDA_RED, D_DOUBLE, A_SINGLE, L_DEMO,
  fringeSpacingMm, doubleIntensity, singleIntensity, centralWidthMm, wlColor,
} from './interferenceDiffractionModel'

/**
 * InterferenceDiffractionScene — 光的干涉与衍射（人教版选择性必修一 第四章）
 *
 * Tab1 四步演示（620×380）：
 *   ① 双缝干涉：相干光叠加 → 等间距明暗条纹，Δy = λL/d
 *   ② 只改变波长：λ 越大（红→绿→紫 反向）条纹越疏
 *   ③ 改变屏距 L 与双缝间距 d：Δy ∝ L、Δy ∝ 1/d
 *   ④ 单缝衍射：中央亮纹又宽又亮（≈ 2λL/a），两侧亮纹宽度减半、亮度减弱；缝越窄衍射越明显
 * Tab2 自己动手：NbInterferenceDiffractionLab（用双缝干涉测红光波长 λ = dΔy/L）。
 * 光屏 / 光带均为按强度公式逐行绘制的真实计算值（无夸张放大）；Tab2 屏上 1 mm = 10 px。
 */

const FONT = '"PingFang SC","Microsoft YaHei",system-ui'
const INK = '#2F2A26'
const RED = '#C62828'
const NAVY = '#39536B'
const BLUE = '#1565C0'

const DUR = [2.6, 3.4, 3.4, 3.4]
const STEPS = [
  { short: '① 双缝干涉', name: '① 双缝干涉：相干光叠加，屏上出现等间距明暗条纹' },
  { short: '② 改变波长 λ', name: '② 只改变波长：λ 越大，相邻亮纹间距 Δy 越大' },
  { short: '③ 改变 L 和 d', name: '③ 改变屏距 L 和双缝间距 d：Δy = λL/d' },
  { short: '④ 单缝衍射', name: '④ 单缝衍射：中央亮纹又宽又亮，缝越窄越明显' },
]

const STEP_GUIDE = {
  0: [
    '激光器发出单一频率的光，照到双缝上，两缝成为频率相同、相位相同的相干光源。',
    '两列光在屏上叠加：光程差等于波长整数倍处加强成亮纹，等于半波长奇数倍处减弱成暗纹。',
    '屏上出现等间距、明暗相间的红色条纹，相邻亮纹间距 Δy = λL/d。',
  ],
  1: [
    '只改变光的波长 λ：红 650 nm → 绿 532 nm → 蓝紫 405 nm，其余条件（L = 0.60 m、d = 0.20 mm）不变。',
    'λ 越大，相邻亮纹间距 Δy 越大（1.95 mm → 1.60 mm → 1.22 mm）；λ 越小条纹越密。',
    '公式 Δy = λL/d：Δy 与波长 λ 成正比。',
  ],
  2: [
    '增大屏距 L（0.40 m → 0.80 m）：条纹间距 Δy 变大（1.30 mm → 2.60 mm），Δy 与 L 成正比。',
    '增大双缝间距 d（0.20 mm → 0.36 mm）：Δy 变小（2.60 mm → 1.44 mm），Δy 与 d 成反比。',
    '所以 Δy = λL/d：λ 越大、L 越大、d 越小，条纹越疏。',
  ],
  3: [
    '把双缝换成单缝（缝宽 a = 0.12 mm）：屏上不再是等宽条纹，而是中央一条又宽又亮的亮纹。',
    '中央亮纹宽度 ≈ 2λL/a（此处约 6.5 mm），两侧亮纹宽度约为中央的一半、亮度迅速减弱。',
    '缝宽 a 越小（0.12 mm → 0.07 mm），中央亮纹越宽（6.5 mm → 11.1 mm），衍射越明显——光的衍射也证明光是一种波。',
  ],
}

const STEP_NOTES = {
  0: ['双缝必须是相干光源：频率相同、相位差恒定。', '条纹等间距、明暗相间，说明两列光波叠加。', 'Δy = λL/d 只适用于双缝干涉。'],
  1: ['波长决定光的颜色，也决定条纹间距。', '红光波长最长 → 同一装置中红光的条纹最疏。', '图中 λ 连续变化，光屏条纹随之变疏/变密。'],
  2: ['L：双缝到光屏的距离（0.40~0.80 m）。', 'd：双缝间距（0.20~0.36 mm）。', 'Δy ∝ L、Δy ∝ 1/d。'],
  3: ['单缝衍射条纹不等间距、不等宽。', '中央亮纹最宽最亮，两侧对称、逐渐变暗。', 'a 越小或 λ 越大，衍射现象越明显。'],
}

const CONCLUSIONS = {
  0: '两列相干光叠加，屏上出现等间距、明暗相间的条纹——这就是双缝干涉，相邻亮纹间距 Δy = λL/d。',
  1: '同一装置中只改变波长：λ 越大条纹间距越大（Δy ∝ λ），红光 1.95 mm > 绿光 1.60 mm > 紫光 1.22 mm。',
  2: '改变屏距与双缝间距：L 越大 Δy 越大，d 越大 Δy 越小，即 Δy = λL/d。',
  3: '单缝衍射：中央亮纹又宽又亮（宽度 ≈ 2λL/a），两侧亮纹宽约为其一半、亮度递减；缝越窄、波长越大，衍射越明显。光的干涉和衍射证明光是一种波。',
}

const LESSON = {
  purpose: '观察双缝干涉与单缝衍射图样，理解双缝干涉条纹间距的决定因素，认识光的波动性。',
  principle: '相干光叠加产生干涉：光程差为波长整数倍处加强、半波长奇数倍处减弱，相邻亮纹间距 Δy = λL/d；光绕过障碍物偏离直线传播为衍射，单缝衍射中央亮纹最宽最亮，宽度 ≈ 2λL/a。',
  apparatus: '红光半导体激光器（带开关，λ = 650 nm）、双缝片（d = 0.20 mm）、单缝片（a = 0.10 mm）、光屏、光具座（带刻度）、测量游标。',
}

const HANDS_ON = {
  task: '点右侧器材台，按顺序把光具座、激光器、双缝片、光屏放到左边场景 → 打开激光器开关 → 光屏上出现等间距的红色干涉条纹（屏右侧刻度尺每小格 1 mm）→ 拖动光屏改变屏距 L，再拖刻度尺边的游标 A、B 分别对准两条亮纹中心（相隔 ≥ 3 个间距）→ 点「记录这一组」→ 换 3 个不同的屏距 L 各测一组 → 由 λ = d·Δy/L 算出波长，归纳结论。',
  apparatus: '光具座（带厘米刻度）、红光半导体激光器（λ = 650 nm，带按钮开关）、双缝片（d = 0.20 mm）、光屏（屏上叠加 1 mm 刻度尺与 A/B 读数游标）。',
  tips: '激光不要直射眼睛；双缝片要竖直放在光路中；屏距 L 以光具座刻度读数为准（0.40~0.90 m，每档 0.05 m）；两游标要对准亮纹中心（误差 ≤ 0.15 mm）；换不同 L 重复测量，3 组算出的 λ 在误差范围内相同。',
}

const clamp01 = v => Math.max(0, Math.min(1, v))
const lerp = (a, b, t) => a + (b - a) * t

function demoState(step, t, run) {
  const dur = DUR[step]
  const done = run && t >= dur
  const running = run && t < dur
  const tt = run ? t : dur
  const st = {
    done, running, step, tt,
    lam: LAMBDA_RED, d: D_DOUBLE, L: L_DEMO, a: A_SINGLE, mode: 'double',
    color: wlColor(LAMBDA_RED), chipText: '', chip2: '',
  }
  if (step === 0) {
    if (tt >= 1.2) st.chipText = '两列相干光叠加 → 屏上出现等间距、明暗相间的条纹'
    if (tt >= 1.8) st.chip2 = 'Δy = λL/d = 650 nm × 0.60 m ÷ 0.20 mm = 1.95 mm'
  } else if (step === 1) {
    if (tt < 0.7) st.lam = 650
    else if (tt < 1.6) st.lam = lerp(650, 532, (tt - 0.7) / 0.9)
    else st.lam = lerp(532, 405, clamp01((tt - 1.6) / 1.2))
    st.color = wlColor(st.lam)
    if (tt >= 1.0) st.chipText = '只改变波长：λ 越大条纹间距越大，λ 越小条纹间距越小'
    if (tt >= 2.2) st.chip2 = '红光 650 nm → Δy = 1.95 mm    紫光 405 nm → Δy = 1.22 mm'
  } else if (step === 2) {
    st.lam = 650
    if (tt < 0.8) { st.L = 0.6; st.d = 0.2 }
    else if (tt < 1.8) { st.L = lerp(0.4, 0.8, (tt - 0.8) / 1.0); st.d = 0.2 }
    else { st.L = 0.8; st.d = lerp(0.2, 0.36, clamp01((tt - 1.8) / 1.0)) }
    if (tt >= 1.0) st.chipText = '屏距 L 越大 → 条纹间距 Δy 越大（Δy ∝ L）'
    if (tt >= 2.2) st.chip2 = '双缝间距 d 越大 → 条纹越密（Δy ∝ 1/d）'
  } else {
    st.mode = 'single'
    st.lam = 650
    st.L = 0.6
    st.a = tt < 1.8 ? 0.12 : lerp(0.12, 0.07, clamp01((tt - 1.8) / 1.1))
    if (tt >= 1.0) st.chipText = '单缝衍射：中央亮纹又宽又亮 ≈ 2λL/a，两侧亮纹宽度减半、变暗'
    if (tt >= 2.0) st.chip2 = '缝越窄（a 越小）→ 衍射越明显 —— 光的衍射也证明光是一种波'
  }
  return st
}

/* ================= 画布绘制 ================= */

function tag(ctx, x, y, text) {
  ctx.save()
  ctx.font = `800 10.5px ${FONT}`
  const w = ctx.measureText(text).width + 18
  ctx.beginPath(); ctx.roundRect(x, y, w, 21, 10.5)
  ctx.fillStyle = '#FFF8E7'; ctx.fill()
  ctx.strokeStyle = '#E6C37A'; ctx.lineWidth = 1; ctx.stroke()
  ctx.fillStyle = '#8A5A00'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
  ctx.fillText(text, x + 9, y + 11)
  ctx.restore()
}

function outlined(ctx, text, x, y, color, fs = 10, align = 'center') {
  ctx.save()
  ctx.font = `800 ${fs}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle'
  ctx.lineWidth = 3.2; ctx.strokeStyle = 'rgba(255,255,255,0.92)'
  ctx.strokeText(text, x, y); ctx.fillStyle = color; ctx.fillText(text, x, y)
  ctx.restore()
}

function hexRgb(hex) {
  const h = hex.replace('#', '')
  return `${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)}`
}

function drawLaserBox(ctx, cx, cy, w, h, color) {
  ctx.save()
  const g = ctx.createLinearGradient(0, cy - h / 2, 0, cy + h / 2)
  g.addColorStop(0, '#5B6B7A'); g.addColorStop(0.4, '#34424F'); g.addColorStop(1, '#1A232C')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.roundRect(cx - w / 2, cy - h / 2, w, h, 6); ctx.fill()
  ctx.strokeStyle = '#141C24'; ctx.lineWidth = 1.2; ctx.stroke()
  /* 出光筒 */
  const tg = ctx.createLinearGradient(0, cy - 9, 0, cy + 9)
  tg.addColorStop(0, '#EEF2F5'); tg.addColorStop(0.5, '#A8B4BE'); tg.addColorStop(1, '#5E6A75')
  ctx.fillStyle = tg
  ctx.beginPath(); ctx.roundRect(cx + w / 2 - 16, cy - 9, 18, 18, 3); ctx.fill()
  ctx.strokeStyle = '#2E3A44'; ctx.lineWidth = 1; ctx.stroke()
  /* 出光孔亮斑 */
  ctx.beginPath(); ctx.arc(cx + w / 2 + 1, cy, 3.4, 0, Math.PI * 2)
  ctx.fillStyle = color; ctx.fill()
  const ag = ctx.createRadialGradient(cx + w / 2 + 2, cy, 0, cx + w / 2 + 2, cy, 14)
  ag.addColorStop(0, `rgba(${hexRgb(color)},0.7)`); ag.addColorStop(1, `rgba(${hexRgb(color)},0)`)
  ctx.fillStyle = ag
  ctx.beginPath(); ctx.arc(cx + w / 2 + 2, cy, 14, 0, Math.PI * 2); ctx.fill()
  /* 面板文字 */
  ctx.fillStyle = '#E9C34B'
  ctx.beginPath(); ctx.roundRect(cx - w / 2 + 10, cy - 6.5, 40, 13, 2); ctx.fill()
  ctx.fillStyle = '#2A2208'; ctx.font = `800 7px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.fillText('LASER', cx - w / 2 + 30, cy + 0.3)
  ctx.restore()
}

function drawScene(ctx, R, st, step) {
  const W = R.W
  const H = R.H
  ctx.fillStyle = '#F7FAFD'
  ctx.fillRect(0, 0, W, H)
  ctx.save()
  ctx.translate(W / 2, H / 2)
  const lx = -Math.max(310, W / 2 + 10)
  const rx = Math.max(310, W / 2 + 10)
  const top = -Math.max(190, H / 2 + 10)
  const bot = Math.max(190, H / 2 + 10)
  const bg = ctx.createLinearGradient(0, top, 0, bot)
  bg.addColorStop(0, '#FAFCFE'); bg.addColorStop(1, '#EEF4F8')
  ctx.fillStyle = bg; ctx.fillRect(lx, top, rx - lx, bot - top)

  const { laserX, laserY, laserW, laserH, slitX, screenX, screenTop, screenH, pxPerMm } = DEMO
  const color = st.color
  const rgb = hexRgb(color)
  const single = st.mode === 'single'
  const dy = fringeSpacingMm(st.lam, st.L, st.d)
  const faceX = screenX + 1
  const faceW = 24
  const yMin = -screenH / 2 + 1
  const yMax = screenH / 2 - 1

  /* 标题 + 步骤标签 */
  ctx.fillStyle = INK; ctx.font = `800 15px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
  ctx.fillText('光的干涉与衍射 · 实验演示', -300, -177)
  tag(ctx, -300, -166, STEPS[step].short)

  /* 光束：激光器 → 双缝 */
  ctx.save()
  ctx.strokeStyle = color; ctx.lineWidth = 2.4; ctx.lineCap = 'round'
  ctx.shadowColor = color; ctx.shadowBlur = 8
  ctx.beginPath(); ctx.moveTo(laserX + laserW / 2 + 2, laserY); ctx.lineTo(slitX - 5, 0); ctx.stroke()
  ctx.restore()

  /* 双缝 / 单缝 → 屏 之间的光扇 */
  const sList = single ? [0] : [-6, 6]
  const fan = ctx.createLinearGradient(slitX, 0, screenX, 0)
  fan.addColorStop(0, `rgba(${rgb},0.26)`)
  fan.addColorStop(0.5, `rgba(${rgb},0.11)`)
  fan.addColorStop(1, `rgba(${rgb},0.07)`)
  ctx.save()
  ctx.fillStyle = fan
  ctx.beginPath()
  const halfSlit = single ? 2 : 8
  ctx.moveTo(slitX + 5, -halfSlit); ctx.lineTo(faceX, yMin); ctx.lineTo(faceX, yMax); ctx.lineTo(slitX + 5, halfSlit)
  ctx.closePath(); ctx.fill()
  ctx.restore()

  /* 波面（同心圆弧）：双缝两列相干波 / 单缝一列波 */
  ctx.save()
  ctx.strokeStyle = `rgba(${rgb},0.30)`; ctx.lineWidth = 1.1
  sList.forEach((sy, idx) => {
    for (let r = 16; r <= 190; r += 17) {
      const a = Math.asin(Math.min(1, 112 / r))
      const base = idx === 1 ? a * 0.85 : 0
      ctx.beginPath(); ctx.arc(slitX + 5, sy, r, -base, base, false); ctx.stroke()
    }
  })
  ctx.restore()

  /* 光屏（深色屏面，条纹更清楚） */
  ctx.save()
  ctx.fillStyle = '#242E3A'
  ctx.beginPath(); ctx.roundRect(screenX - 5, screenTop - 5, faceW + 10, screenH + 10, 6); ctx.fill()
  ctx.strokeStyle = '#111A22'; ctx.lineWidth = 1.4; ctx.stroke()
  ctx.fillStyle = '#0B0F14'
  ctx.fillRect(faceX, screenTop, faceW, screenH)
  /* 屏面：逐行按强度公式画条纹（真实值） */
  for (let py = yMin; py <= yMax; py += 1) {
    const ym = py / pxPerMm
    const I = single ? singleIntensity(ym, st.lam, st.L, st.a) : doubleIntensity(ym, dy)
    const a = 0.05 + 0.95 * I
    ctx.fillStyle = `rgba(${rgb},${a.toFixed(3)})`
    ctx.fillRect(faceX, screenTop + screenH / 2 + py, faceW, 1.3)
  }
  /* 支架小脚 */
  ctx.fillStyle = '#78909C'
  ctx.beginPath(); ctx.roundRect(screenX + 4, screenTop + screenH + 4, 12, 12, 2.5); ctx.fill()
  ctx.restore()

  /* 双缝片 / 单缝片 */
  ctx.save()
  const plateX = slitX
  ctx.fillStyle = '#1F2933'
  ctx.beginPath(); ctx.roundRect(plateX - 5, -74, 10, 148, 3); ctx.fill()
  ctx.strokeStyle = '#0E151C'; ctx.lineWidth = 1.2; ctx.stroke()
  const gaps = single ? [0] : [-6, 6]
  gaps.forEach(gy => {
    ctx.fillStyle = '#FFF6D8'
    ctx.fillRect(plateX - 3.5, gy - (single ? 2.4 : 1.4), 7, single ? 4.8 : 2.8)
    ctx.save()
    ctx.shadowColor = color; ctx.shadowBlur = 6
    ctx.fillStyle = color
    ctx.fillRect(plateX - 2, gy - (single ? 1.6 : 1), 4, single ? 3.2 : 2)
    ctx.restore()
  })
  ctx.restore()

  /* 激光器 */
  drawLaserBox(ctx, laserX, laserY, laserW, laserH, color)

  /* 标注：器件名 */
  outlined(ctx, single ? `单缝  a = ${st.a.toFixed(2)} mm` : `双缝  d = ${st.d.toFixed(2)} mm`, slitX, -88, '#37474F', 9.6)
  outlined(ctx, '激光器', laserX, laserY + 34, '#37474F', 9.2)
  outlined(ctx, '光屏', screenX + 12, screenTop - 16, '#37474F', 9.4)
  const lamTxt = st.lam >= 600 ? '红光' : st.lam >= 560 ? '黄绿光' : st.lam >= 490 ? '绿光' : st.lam >= 450 ? '蓝光' : '紫光'
  outlined(ctx, `${lamTxt} λ = ${Math.round(st.lam)} nm`, laserX, laserY - 30, color, 9.4)

  /* 屏右侧：Δy 或 中央亮纹宽度 标注 */
  const bx0 = screenX + faceW + 6
  if (!single) {
    const k1 = 2
    const y1 = k1 * dy * pxPerMm
    const y2 = (k1 + 1) * dy * pxPerMm
    ctx.save()
    ctx.strokeStyle = '#37474F'; ctx.lineWidth = 1.2
    ctx.beginPath(); ctx.moveTo(faceX + faceW, y1); ctx.lineTo(bx0 + 8, y1); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(faceX + faceW, y2); ctx.lineTo(bx0 + 8, y2); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(bx0 + 4, y1); ctx.lineTo(bx0 + 4, y2); ctx.stroke()
    const ah = 3.2
    for (const [ay, sgn] of [[y1, 1], [y2, -1]]) {
      ctx.beginPath(); ctx.moveTo(bx0 + 4, ay); ctx.lineTo(bx0 + 4 - ah, ay + sgn * ah); ctx.lineTo(bx0 + 4 + ah, ay + sgn * ah); ctx.closePath()
      ctx.fillStyle = '#37474F'; ctx.fill()
    }
    ctx.restore()
    outlined(ctx, `Δy = ${(Math.round(dy * 100 + 1e-6) / 100).toFixed(2)} mm`, bx0 + 10, (y1 + y2) / 2, '#C62828', 9.6, 'left')
    outlined(ctx, `L = ${st.L.toFixed(2)} m`, bx0 + 10, y2 + 15, '#546E7A', 8.8, 'left')
  } else {
    const yh = (centralWidthMm(st.lam, st.L, st.a) / 2) * pxPerMm
    ctx.save()
    ctx.strokeStyle = '#37474F'; ctx.lineWidth = 1.2
    ctx.beginPath(); ctx.moveTo(faceX + faceW, -yh); ctx.lineTo(bx0 + 8, -yh); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(faceX + faceW, yh); ctx.lineTo(bx0 + 8, yh); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(bx0 + 4, -yh); ctx.lineTo(bx0 + 4, yh); ctx.stroke()
    for (const [ay, sgn] of [[-yh, 1], [yh, -1]]) {
      ctx.beginPath(); ctx.moveTo(bx0 + 4, ay); ctx.lineTo(bx0 + 4 - 3.2, ay + sgn * 3.2); ctx.lineTo(bx0 + 4 + 3.2, ay + sgn * 3.2); ctx.closePath()
      ctx.fillStyle = '#37474F'; ctx.fill()
    }
    ctx.restore()
    outlined(ctx, `中央宽 ${(2 * yh / pxPerMm).toFixed(1)} mm`, bx0 + 10, -yh - 13, '#C62828', 9.2, 'left')
    outlined(ctx, '≈ 2λL/a', bx0 + 10, -yh + 2, '#C62828', 8.8, 'left')
    outlined(ctx, `L = ${st.L.toFixed(2)} m`, bx0 + 10, yh + 14, '#546E7A', 8.8, 'left')
  }

  /* 说明 chip（下方空位）+ 底部结论条 */
  if (st.chipText) {
    ctx.save(); ctx.font = `800 10px ${FONT}`
    const cw = Math.min(560, ctx.measureText(st.chipText).width + 28)
    ctx.restore()
    chip(ctx, -6, 104, cw, 23, st.chipText, {
      fill: '#E8F5E9', stroke: '#81C784', color: '#1B5E20', fs: 10,
    })
  }
  if (st.chip2) {
    ctx.save(); ctx.font = `800 10px ${FONT}`
    const cw = Math.min(560, ctx.measureText(st.chip2).width + 28)
    ctx.restore()
    chip(ctx, -6, 133, cw, 23, st.chip2, { fill: '#E3F2FD', stroke: '#90CAF9', color: '#0D47A1', fs: 10 })
  }
  let sum = ''
  if (step === 0) sum = '双缝干涉：两列相干光叠加 → 等间距明暗条纹，相邻亮纹间距 Δy = λL/d'
  else if (step === 1) sum = '只改变波长：λ 越大 → Δy 越大（Δy ∝ λ）'
  else if (step === 2) sum = 'Δy = λL/d：L 越大、d 越小，条纹间距越大'
  else sum = '单缝衍射：中央亮纹又宽又亮，缝越窄衍射越明显 —— 光是一种波'
  ctx.save(); ctx.font = `800 10.5px ${FONT}`
  const sumW = Math.min(592, ctx.measureText(sum).width + 28)
  ctx.restore()
  chip(ctx, 0, 174, sumW, 26, sum, {
    fill: 'rgba(255,255,255,0.96)', stroke: 'rgba(120,144,156,0.45)', color: '#37474F', fs: 10.5,
  })
  ctx.restore()
}

const CFG = {
  title: '光的干涉与衍射',
  panelTitle: '🌈 光的干涉与衍射（双缝干涉 · 单缝衍射）',
  panelSub: '双缝干涉：等间距明暗条纹 Δy = λL/d · 单缝衍射：中央亮纹又宽又亮 ≈ 2λL/a',
  badge: '高中选修',
  steps: STEPS,
  dur: DUR,
  demoState,
  drawScene,
  stateKey: st => `${Math.round(st.lam)}|${Math.round(st.d * 100)}|${Math.round(st.L * 100)}|${Math.round(st.a * 100)}|${st.mode}|${st.chipText ? 1 : 0}|${st.chip2 ? 1 : 0}`,
  primaryIdle: [
    '▶ 打开激光器，让光通过双缝射到屏上',
    '▶ 改变波长：红 650 → 绿 532 → 紫 405 nm',
    '▶ 改变屏距 L 和双缝间距 d',
    '▶ 换成单缝：看单缝衍射图样',
  ],
  primaryRun: ['双缝干涉中…', '改变波长观察条纹…', '改变 L 和 d 观察条纹…', '单缝衍射观察中…'],
  footNote: [
    '双缝干涉：等间距、明暗相间',
    'λ 越大 → Δy 越大',
    'Δy = λL/d',
    '单缝衍射：中央亮纹 ≈ 2λL/a',
  ],
  guides: STEP_GUIDE,
  notes: STEP_NOTES,
  conclusions: CONCLUSIONS,
  lesson: LESSON,
  handsOn: HANDS_ON,
  liveItems: (step, st) => {
    if (step === 3) {
      return [
        ['单缝 a', `${st.a.toFixed(2)} mm`, NAVY],
        ['中央亮纹宽', `${centralWidthMm(st.lam, st.L, st.a).toFixed(1)} mm`, RED],
        ['说明', '≈ 2λL/a', BLUE],
      ]
    }
    return [
      ['波长 λ', `${Math.round(st.lam)} nm`, st.color],
      ['条纹间距 Δy', `${(Math.round(fringeSpacingMm(st.lam, st.L, st.d) * 100 + 1e-6) / 100).toFixed(2)} mm`, RED],
      ['L / d', `${st.L.toFixed(2)} m / ${st.d.toFixed(2)} mm`, BLUE],
    ]
  },
}

export default function InterferenceDiffractionScene() {
  return <OpticsStepDemo cfg={CFG} Lab={NbInterferenceDiffractionLab} />
}