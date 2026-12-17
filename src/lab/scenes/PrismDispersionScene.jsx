import OpticsStepDemo from './OpticsStepDemo'
import NbPrismDispersionLab from './NbPrismDispersionLab'
import { chip } from './brownianRig'
import {
  VIS_GAIN, SCENE, INCIDENT_DIR, INCIDENT_START, sceneVerts, spectrumScene, traceScene, nOf,
} from './prismDispersionModel'

/**
 * PrismDispersionScene — 三棱镜白光色散（高中物理 选择性必修第一册 · 拓展）
 * Tab1 四步演示（620×380）：等边三棱镜（顶角 60°，顶角朝上）重心在 (−50, −40)，
 * 白光从左下方沿 20° 仰角射到左斜面（i₁ = 50°，r₁ ≈ 30.5°），经右斜面再次折射后向右下方射出，
 * 打在 x = 214 的竖直光屏上（绿光在 y ≈ 52）。
 *   ① 白光斜射入三棱镜左斜面：发生折射，仍是一束白光
 *   ② 在棱镜内：紫光折射率最大、偏折最大；红光折射率最小、偏折最小（为便于观察，棱镜内外的色散张角放大 5.5×）
 *   ③ 光从右斜面射出再次折射 → 七色扇形光束射到光屏上，光屏出现上红下紫的彩色光带
 *   ④ 光屏光带 + 偏折角表（红 n = 1.510 δ = 38.1° … 紫 n = 1.531 δ = 39.9°，δ紫 − δ红 ≈ 1.8°）+ 彩虹 / 分光镜应用
 * Tab2 自己动手：NbPrismDispersionLab。
 */

const FONT = '"PingFang SC","Microsoft YaHei",system-ui'
const INK = '#2F2A26'
const RED = '#C62828'
const GREEN = '#1B7A2F'
const NAVY = '#39536B'
const BLUE = '#1565C0'

const DUR = [2.6, 3.2, 3.4, 3.0]
const STEPS = [
  { short: '① 白光射入', name: '① 白光斜射入三棱镜：在左斜面发生折射' },
  { short: '② 不同色光偏折不同', name: '② 紫光折射率最大、偏折最大；红光偏折最小' },
  { short: '③ 射出成七色光', name: '③ 从右斜面射出：白光分成七色光，光屏上出现光带' },
  { short: '④ 色散规律', name: '④ 偏折角：紫光最大、红光最小；彩虹与分光镜' },
]

const STEP_GUIDE = {
  0: [
    '让一束白光从左下方斜射到三棱镜的左侧斜面上（入射角 i₁ = 50°）。',
    '光从空气进入玻璃发生折射，向法线偏折，玻璃内的折射角 r₁ ≈ 30.5°。',
    '此时进入棱镜的光仍然是一束白光——色散还没出现，要在出射时才能看到分光。',
  ],
  1: [
    '白光是由红、橙、黄、绿、蓝、靛、紫等多种色光组成的复色光。',
    '同一介质对不同色光的折射率不同：紫光折射率最大（n = 1.531），红光折射率最小（n = 1.510）。',
    '折射率越大偏折越厉害：所以在棱镜里紫光偏折最大、红光偏折最小（图中把色散张角放大 5.5 倍，便于观察）。',
  ],
  2: [
    '各色光到达右侧斜面时再次发生折射：从玻璃射回空气，进一步远离法线。',
    '两次折射的偏折叠加：紫光偏折最大、红光偏折最小，白光被分成按红、橙、黄、绿、蓝、靛、紫排列的彩色光带。',
    '光屏上从上到下依次是红、橙、黄、绿、蓝、靛、紫——这就是光的色散。',
  ],
  3: [
    '偏向角 δ = i₁ + i₂ − A：红光 δ ≈ 38.1°，紫光 δ ≈ 39.9°，两者相差约 1.8°（这是真实数值，图中张角做了放大）。',
    '偏折角表里：从红到紫，折射率 n 越来越大，偏折角 δ 也越来越大。',
    '色散的应用：雨后彩虹（小水珠对阳光折射、色散）、分光镜、光谱分析。',
  ],
}

const STEP_NOTES = {
  0: ['入射角和折射角都从法线量起。', '光从空气射入玻璃：折射角小于入射角。', '玻璃内的光仍是一束白光。'],
  1: ['n 是折射率：n 越大，光偏折越厉害。', '紫光 n 最大、红光 n 最小。', '示意图中色散张角放大 5.5 倍，便于课堂观察。'],
  2: ['光屏上从上到下：红、橙、黄、绿、蓝、靛、紫。', '紫光偏折最大，落在光屏最下方；红光偏折最小，在最上方。', '两次折射都是光从一种介质斜射入另一种介质。'],
  3: ['同一种介质中：紫光 n 最大、红光 n 最小。', '偏折角 δ紫 − δ红 ≈ 1.8°（真实值），图中放大到便于看清。', '彩虹是阳光在小水珠中色散形成的。'],
}

const CONCLUSIONS = {
  0: '白光斜射入三棱镜的斜面时发生折射，向法线偏折，此时玻璃内仍是一束白光。',
  1: '同一介质对不同色光的折射率不同：紫光最大、红光最小，所以紫光偏折最大、红光偏折最小。',
  2: '七色光从右斜面射出时再次折射，偏折程度不同而被分开，光屏上形成上红下紫的彩色光带——光的色散。',
  3: '白光由多种色光组成；n 紫 > … > n 红，偏折角 δ 紫 > … > δ 红（38.1° ~ 39.9°）。应用：彩虹、分光镜、光谱分析。',
}

const LESSON = {
  purpose: '观察白光通过三棱镜后分成七色光的现象，认识光的色散，知道不同色光在同一介质中折射率不同。',
  principle: '白光由各种色光组成；同一介质对不同色光的折射率不同，紫光折射率最大、红光最小。白光经三棱镜两次折射后，偏折程度不同而分开，形成上红下紫的彩色光带（光的色散）。',
  apparatus: '三棱镜（等边玻璃三棱镜，顶角 60°，底面置于光具座/白纸上）、白光光源（带开关）、光屏、遮光板。',
}

const HANDS_ON = {
  task: '点右侧器材台，按顺序把白纸、三棱镜、白光光源、光屏放到左边场景 → 打开白光光源开关 → 按住三棱镜拖动使它绕重心转动，让白光斜射到棱镜左侧面上 → 在光屏上看到上红下紫的七色光带 → 换 3 个不同入射角各记录一组（记下入射角 i₁、绿光偏向角 δ、紫光与红光偏向角之差）→ 对比每组数据，归纳色散规律。',
  apparatus: '等边玻璃三棱镜（边长 5 cm，顶角 60°，n(红) = 1.510 ~ n(紫) = 1.531）、白光光源（带开关和光束缝）、白屏（光屏）、白纸（实验底纸）。',
  tips: '实验在较暗环境中观察；光源不要直射眼睛；入射光要斜射到三棱镜的一个侧面上；转动三棱镜用 36°~65° 之间三个不同入射角各测一组，每次光屏上都要能看到完整的七色光带；图中出射色散张角放大数倍便于观察，偏向角数值是真实值。',
}

const clamp01 = v => Math.max(0, Math.min(1, v))
const ease = t => {
  const u = clamp01(t)
  return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2
}
const lerp = (a, b, t) => a + (b - a) * t

function demoState(step, t, run) {
  const dur = DUR[step]
  const done = run && t >= dur
  const running = run && t < dur
  const tt = run ? t : dur
  const st = {
    done, running, step, prog: 1, progOut: 1, arcAlpha: 1,
    showColors: false, showBand: false, showCard: false, chipText: '', chip2: '',
  }
  if (step === 0) {
    st.prog = clamp01(tt / 1.3)
    st.progOut = 0
    st.arcAlpha = clamp01((tt - 0.9) / 0.5)
    st.chipText = tt >= 1.4 ? '白光斜射入三棱镜：在左侧斜面发生折射 —— 此时还是一束白光' : ''
  } else if (step === 1) {
    st.prog = 1
    st.progOut = 0
    st.showColors = true
    st.chipText = tt >= 1.0 ? '不同色光的折射率不同：紫光 n 最大、偏折最大；红光 n 最小、偏折最小' : ''
  } else if (step === 2) {
    st.prog = 1
    st.progOut = ease(clamp01((tt - 0.4) / 1.8))
    st.showColors = true
    st.showBand = st.progOut >= 0.985
    st.chipText = tt >= 2.2 ? '光从右斜面射出再次折射 → 白光分成七色光，光屏上出现上红下紫的光带' : ''
  } else {
    st.prog = 1
    st.progOut = 1
    st.showColors = true
    st.showBand = true
    st.showCard = true
    st.chipText = tt >= 0.5 ? '紫光偏折最大、红光偏折最小（图中色散张角放大 5.5× 便于观察）' : ''
    st.chip2 = tt >= 1.1 ? '应用：雨后彩虹 · 三棱镜分光（分光镜）· 光谱分析' : ''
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

/** 白光光束：灰色外晕 + 淡黄 + 亮白芯（浅色背景上也能看出是“白光”） */
function drawWhiteBeam(ctx, a, b, prog = 1, width = 1) {
  if (prog <= 0.01) return
  const x2 = lerp(a.x, b.x, prog)
  const y2 = lerp(a.y, b.y, prog)
  ctx.save()
  ctx.lineCap = 'round'
  const seg = (w, color, alpha) => {
    ctx.globalAlpha = alpha
    ctx.strokeStyle = color; ctx.lineWidth = w * width
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(x2, y2); ctx.stroke()
  }
  seg(7, '#8CA3B2', 0.45)
  seg(4.4, '#FFE082', 0.95)
  seg(2.2, '#FFFDE7', 1)
  ctx.restore()
}

/** 七色光细线（带柔和外晕） */
function drawColorRay(ctx, a, b, color, { prog = 1, width = 2.1, alpha = 1, arrow = false } = {}) {
  if (prog <= 0.01 || alpha <= 0.02) return
  const x2 = lerp(a.x, b.x, prog)
  const y2 = lerp(a.y, b.y, prog)
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.lineCap = 'round'
  ctx.strokeStyle = color; ctx.lineWidth = width
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(x2, y2); ctx.stroke()
  if (arrow && prog >= 0.55) {
    const ang = Math.atan2(b.y - a.y, b.x - a.x)
    const mx = lerp(a.x, x2, 0.62)
    const my = lerp(a.y, y2, 0.62)
    ctx.translate(mx, my); ctx.rotate(ang)
    ctx.beginPath()
    ctx.moveTo(7.5, 0); ctx.lineTo(-4.2, -4.2); ctx.lineTo(-1.8, 0); ctx.lineTo(-4.2, 4.2); ctx.closePath()
    ctx.fillStyle = color; ctx.fill()
  }
  ctx.restore()
}

function drawPrism(ctx) {
  const { A, B, C } = sceneVerts()
  ctx.save()
  const g = ctx.createLinearGradient(A.x, A.y, B.x, C.y)
  g.addColorStop(0, 'rgba(224,242,250,0.92)')
  g.addColorStop(0.5, 'rgba(190,226,242,0.78)')
  g.addColorStop(1, 'rgba(160,212,236,0.86)')
  ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(C.x, C.y); ctx.lineTo(B.x, B.y); ctx.closePath()
  ctx.fillStyle = g; ctx.fill()
  ctx.strokeStyle = '#1E6FA8'; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.stroke()
  /* 高光棱线 */
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.2
  ctx.beginPath(); ctx.moveTo(A.x + 6, A.y + 16); ctx.lineTo(A.x + 14, A.y + 30); ctx.stroke()
  ctx.restore()
}

/** 光屏 + 七色光带（只在 showBand 时画光带） */
function drawScreen(ctx, specs, showBand) {
  const { screenX, screenTop, screenH } = SCENE
  const fx = screenX - 8
  ctx.save()
  /* 支架小脚 */
  ctx.fillStyle = '#78909C'
  ctx.beginPath(); ctx.roundRect(screenX - 3, screenTop + screenH - 2, 6, 16, 2); ctx.fill()
  /* 外框 */
  const g = ctx.createLinearGradient(fx, screenTop, fx + 18, screenTop + screenH)
  g.addColorStop(0, '#ECEFF1'); g.addColorStop(1, '#B0BEC5')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.roundRect(fx, screenTop, 18, screenH, 4); ctx.fill()
  ctx.strokeStyle = '#607D8B'; ctx.lineWidth = 1.4; ctx.stroke()
  /* 白色屏面 */
  ctx.fillStyle = '#FFFFFF'
  ctx.beginPath(); ctx.roundRect(screenX - 6, screenTop + 3, 12, screenH - 6, 2); ctx.fill()
  ctx.restore()

  if (showBand) {
    const ys = specs.map(s => s.screenY)
    const bx = screenX - 6
    const bw = 12
    ctx.save()
    /* 光带外晕 */
    const halo = ctx.createLinearGradient(0, ys[0] - 6, 0, ys[ys.length - 1] + 6)
    halo.addColorStop(0, 'rgba(229,57,53,0.28)')
    halo.addColorStop(0.5, 'rgba(46,158,79,0.22)')
    halo.addColorStop(1, 'rgba(142,36,170,0.28)')
    ctx.fillStyle = halo
    ctx.beginPath(); ctx.roundRect(bx - 3, ys[0] - 7, bw + 6, ys[ys.length - 1] - ys[0] + 14, 4); ctx.fill()
    /* 七段色带：相邻色光中心取中点作为分界 */
    const top = ys[0] - 4.5
    const bot = ys[ys.length - 1] + 4.5
    for (let i = 0; i < specs.length; i++) {
      const y0 = i === 0 ? top : (ys[i - 1] + ys[i]) / 2
      const y1 = i === specs.length - 1 ? bot : (ys[i] + ys[i + 1]) / 2
      ctx.fillStyle = specs[i].color
      ctx.fillRect(bx, y0, bw, y1 - y0 + 0.4)
    }
    ctx.restore()
    outlined(ctx, '红', screenX + 26, ys[0], '#C62828', 9.8)
    outlined(ctx, '紫', screenX + 26, ys[ys.length - 1], '#6A1B9A', 9.8)
  }
}

/** 第④步左下角：七色光的折射率与偏折角表 */
function drawCard(ctx, specs) {
  const x = -302
  const y = 50
  const w = 148
  const rowH = 10.6
  const h = 22 + 11 + specs.length * rowH + 6
  ctx.save()
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 8)
  ctx.fillStyle = 'rgba(255,255,255,0.96)'; ctx.fill()
  ctx.strokeStyle = 'rgba(144,164,174,0.6)'; ctx.lineWidth = 1.1; ctx.stroke()
  ctx.fillStyle = '#455A64'; ctx.font = `800 9px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
  ctx.fillText('折射率与偏折角（真实值）', x + 8, y + 12)
  ctx.font = `700 7.4px ${FONT}`; ctx.fillStyle = '#78909C'; ctx.textAlign = 'center'
  ctx.fillText('色光', x + 28, y + 27); ctx.fillText('n', x + 78, y + 27); ctx.fillText('偏折角 δ', x + 118, y + 27)
  ctx.strokeStyle = 'rgba(144,164,174,0.45)'; ctx.lineWidth = 0.7
  ctx.beginPath(); ctx.moveTo(x + 6, y + 33); ctx.lineTo(x + w - 6, y + 33); ctx.stroke()
  specs.forEach((s, i) => {
    const ry = y + 40 + i * rowH
    ctx.font = `800 7.8px ${FONT}`
    ctx.fillStyle = s.color
    ctx.beginPath(); ctx.arc(x + 16, ry, 3.2, 0, Math.PI * 2); ctx.fill()
    ctx.textAlign = 'left'; ctx.fillText(`${s.name}光`, x + 22, ry)
    ctx.textAlign = 'center'; ctx.fillStyle = '#455A64'
    ctx.fillText(s.n.toFixed(3), x + 78, ry)
    ctx.fillStyle = i === 0 ? '#C62828' : i === specs.length - 1 ? '#6A1B9A' : '#455A64'
    ctx.fillText(`${s.dev.toFixed(1)}°`, x + 118, ry)
  })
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

  const specs = spectrumScene(VIS_GAIN)
  const entry = specs[3].entry /* 七色光在左斜面上同一点入射 */
  const exitC = specs[3].exit /* 绿光出射点，做放大扇形起点 */
  const START = INCIDENT_START

  /* 标题 + 步骤标签 */
  ctx.fillStyle = INK; ctx.font = `800 15px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
  ctx.fillText('三棱镜色散 · 实验演示', -300, -177)
  tag(ctx, -300, -166, STEPS[step].name)

  /* 光屏（先画，让光线落在屏面上） */
  drawScreen(ctx, specs, st.showBand)

  /* 法线（第①步入口处用） */
  const N1 = { x: -0.8660254, y: -0.5 } /* 左斜面 outward 法线（指向左上方） */

  /* 三棱镜玻璃体（画在光线下层，之后再把光线与标注覆盖其上） */
  if (step === 0) {
    drawPrism(ctx)
    drawWhiteBeam(ctx, START, entry, st.prog, 1)
    const inProg = clamp01((st.prog - 0.55) / 0.45)
    drawWhiteBeam(ctx, entry, exitC, inProg, 1)
    outlined(ctx, '白光', lerp(START.x, entry.x, 0.3) - 4, lerp(START.y, entry.y, 0.3) + 16, '#8A6A00', 9.8)
    outlined(ctx, '白光（还没分开）', (entry.x + exitC.x) / 2, entry.y - 14, '#6D4C00', 9.6)
    /* 法线与入射角 / 折射角（画在玻璃和光束之上，保证看得清） */
    if (st.arcAlpha > 0.02) {
      ctx.save()
      ctx.globalAlpha = st.arcAlpha
      ctx.strokeStyle = '#546E7A'; ctx.lineWidth = 1.3; ctx.setLineDash([5, 4])
      ctx.beginPath()
      ctx.moveTo(entry.x + N1.x * 44, entry.y + N1.y * 44)
      ctx.lineTo(entry.x - N1.x * 44, entry.y - N1.y * 44)
      ctx.stroke()
      ctx.setLineDash([])
      /* i₁：入射侧方向（−d，160°）→ 外法线（210°）；角度统一到同一圈内再画弧 */
      const aIn = Math.atan2(-INCIDENT_DIR.y, -INCIDENT_DIR.x)
      let aN = Math.atan2(N1.y, N1.x)
      while (aN < aIn) aN += Math.PI * 2
      ctx.strokeStyle = RED; ctx.lineWidth = 1.7
      ctx.beginPath(); ctx.arc(entry.x, entry.y, 26, aIn, aN, false); ctx.stroke()
      /* r₁：玻璃内方向（≈ −0.5°）→ 内法线（30°） */
      const g0 = specs[3]
      const aInN = Math.atan2(-N1.y, -N1.x)
      const aG = Math.atan2(g0.exit.y - g0.entry.y, g0.exit.x - g0.entry.x)
      ctx.strokeStyle = GREEN; ctx.lineWidth = 1.7
      ctx.beginPath(); ctx.arc(entry.x, entry.y, 21, aG, aInN, false); ctx.stroke()
      ctx.restore()
      const midI = (aIn + aN) / 2
      outlined(ctx, 'i₁ = 50°', entry.x + 46 * Math.cos(midI), entry.y + 46 * Math.sin(midI), '#C62828', 9.8)
      const midR = (aG + aInN) / 2
      outlined(ctx, 'r₁ ≈ 30.5°', entry.x + 42 * Math.cos(midR), entry.y + 42 * Math.sin(midR), GREEN, 9.6)
      outlined(ctx, '法线', entry.x + N1.x * 58, entry.y + N1.y * 58, '#455A64', 8.8)
    }
  }

  if (step >= 1) {
    drawPrism(ctx)
    /* 入射白光（整束） */
    drawWhiteBeam(ctx, START, entry, 1, 1)
    outlined(ctx, '白光', lerp(START.x, entry.x, 0.3) - 4, lerp(START.y, entry.y, 0.3) + 16, '#8A6A00', 9.8)

    if (step === 1) {
      /* 棱镜内：把出射点沿竖直方向 ×8 放大，直观显示“紫光偏折最大、红光偏折最小” */
      const midY = (specs[0].exit.y + specs[6].exit.y) / 2
      specs.forEach(s => {
        const ex = { x: s.exit.x, y: midY + (s.exit.y - midY) * 8 }
        drawColorRay(ctx, entry, ex, s.color, { width: 2.0 })
      })
      /* 出射面外侧小箭头示意继续偏折 */
      outlined(ctx, '紫', entry.x + 34, entry.y - 16, '#6A1B9A', 9.6)
      outlined(ctx, '红', entry.x + 34, entry.y + 16, '#C62828', 9.6)
    } else {
      /* 步骤③④：玻璃内真实光路（很细）+ 出射彩色光线（张角放大）；光线到光屏表面即被挡住 */
      const faceX = SCENE.screenX - 6
      specs.forEach(s => {
        drawColorRay(ctx, entry, s.exit, s.color, { width: 1.6, alpha: 0.9 })
        const kEnd = (faceX - s.exit.x) / Math.max(0.05, s.dir.x)
        const far = { x: faceX, y: s.exit.y + s.dir.y * kEnd }
        drawColorRay(ctx, s.exit, far, s.color, { prog: st.progOut, width: 2.2, arrow: true })
      })
    }
  }

  /* 出射点标注 */
  if (step >= 2) {
    outlined(ctx, '七色光', exitC.x + 44, exitC.y + 54, '#37474F', 9.6, 'left')
  }

  /* 第④步：偏折角表 + 两条结论 chip */
  if (st.showCard) drawCard(ctx, specs)
  if (st.chipText) {
    /* 第④步放右上（标题右侧），前 3 步放宽在下方空位，避免压住左上角步骤标签 */
    const cx = step === 3 ? 128 : -6
    const cy = step === 3 ? -128 : 140
    ctx.save(); ctx.font = `800 10px ${FONT}`
    const cw = Math.min(360, ctx.measureText(st.chipText).width + 28)
    ctx.restore()
    chip(ctx, cx, cy, cw, 23, st.chipText, {
      fill: step === 3 ? '#E8F5E9' : '#FFF8E7',
      stroke: step === 3 ? '#81C784' : '#FFCC80',
      color: step === 3 ? '#1B5E20' : '#8A5A00',
      fs: 10,
    })
  }
  if (st.chip2) {
    const t2 = st.chip2
    ctx.save(); ctx.font = `800 10px ${FONT}`
    const cw = ctx.measureText(t2).width + 28
    ctx.restore()
    chip(ctx, 128, -99, cw, 23, t2, { fill: '#E3F2FD', stroke: '#90CAF9', color: '#0D47A1', fs: 10 })
  }

  /* 底部结论条 */
  let sum = ''
  if (step === 0) sum = '白光斜射入三棱镜：折射光线向法线偏折，此时仍是一束白光'
  else if (step === 1) sum = '同一介质中：紫光折射率最大 → 偏折最大；红光折射率最小 → 偏折最小'
  else if (step === 2) sum = '两次折射后白光被分开：光屏上从上到下 红、橙、黄、绿、蓝、靛、紫'
  else sum = '光的色散：白光由多种色光组成，不同色光的折射率不同（紫最大、红最小）'
  ctx.save(); ctx.font = `800 10.5px ${FONT}`
  const sumW = Math.min(592, ctx.measureText(sum).width + 28)
  ctx.restore()
  chip(ctx, 0, 174, sumW, 26, sum, {
    fill: 'rgba(255,255,255,0.96)', stroke: 'rgba(120,144,156,0.45)', color: '#37474F', fs: 10.5,
  })
  ctx.restore()
}

const CFG = {
  title: '三棱镜色散',
  panelTitle: '🌈 三棱镜色散（白光 → 七色光）',
  panelSub: '等边三棱镜顶角 60° · 紫光折射率最大、偏折最大 · 红光偏折最小',
  badge: '高中选修',
  steps: STEPS,
  dur: DUR,
  demoState,
  drawScene,
  stateKey: st => `${Math.round(st.prog * 20)}|${Math.round(st.progOut * 20)}|${st.showColors ? 1 : 0}|${st.showBand ? 1 : 0}|${st.showCard ? 1 : 0}`,
  primaryIdle: [
    '▶ 让白光射入三棱镜（i₁ = 50°）',
    '▶ 看不同色光偏折程度不同',
    '▶ 让七色光从右斜面射出',
    '▶ 看偏折角表：紫光最大、红光最小',
  ],
  primaryRun: ['白光射入三棱镜中…', '比较各色光偏折中…', '七色光射出、射向光屏中…', '整理偏折角规律中…'],
  footNote: [
    '左斜面：发生折射，仍是白光',
    '紫光偏折最大、红光最小',
    '光屏：上红下紫七色光带',
    'δ紫 − δ红 ≈ 1.8°（真实值）',
  ],
  guides: STEP_GUIDE,
  notes: STEP_NOTES,
  conclusions: CONCLUSIONS,
  lesson: LESSON,
  handsOn: HANDS_ON,
  liveItems: (step, st) => {
    if (step === 0) {
      return [
        ['入射光', '白光', '#B8860B'],
        ['入射角 i₁', st.arcAlpha > 0.4 ? '50°' : '…', '#C62828'],
        ['折射角 r₁', st.arcAlpha > 0.4 ? '30.5°' : '…', GREEN],
      ]
    }
    if (step === 1) {
      return [
        ['红光 n', nOf(700).toFixed(3), '#D32F2F'],
        ['紫光 n', nOf(400).toFixed(3), '#7B1FA2'],
        ['偏折', '紫 > 红', BLUE],
      ]
    }
    if (step === 2) {
      return [
        ['出射光', '七色光带', NAVY],
        ['光屏（上→下）', '红 → 紫', '#C62828'],
        ['说明', '两次折射', BLUE],
      ]
    }
    return [
      ['δ 红', `${traceScene(700).dev.toFixed(1)}°`, '#D32F2F'],
      ['δ 紫', `${traceScene(400).dev.toFixed(1)}°`, '#7B1FA2'],
      ['δ紫 − δ红', `${(traceScene(400).dev - traceScene(700).dev).toFixed(1)}°`, NAVY],
    ]
  },
}

export default function PrismDispersionScene() {
  return <OpticsStepDemo cfg={CFG} Lab={NbPrismDispersionLab} />
}