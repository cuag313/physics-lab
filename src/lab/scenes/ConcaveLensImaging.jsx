import OpticsStepDemo from './OpticsStepDemo'
import NbConcaveLensLab from './NbConcaveLensLab'
import { chip } from './brownianRig'
import { FOCAL_CM, imageOf } from './concaveLensModel'

/**
 * ConcaveLensImaging — 凹透镜成像规律（人教版八年级上册 第五章第 3 节）
 * Tab1 四步演示（620×380，1 cm = 6 px，f = 10 cm）：
 *   ① 平行光经凹透镜发散，反向延长线会聚于虚焦点 F，f = 10 cm
 *   ② u = 30 cm：正立、缩小的虚像（v = −7.5 cm，m = 0.25），像在物与透镜之间、焦点以内
 *   ③ 改变物距（15 → 12）：像始终正立、缩小、在焦距内；物距减小，像距减小，像变大（仍比物小）
 *   ④ 光屏在透镜另一侧承接不到像 → 虚像（眼睛透过凹透镜看到）→ 近视眼镜
 * Tab2 自己动手：NbConcaveLensLab。
 */

const FONT = '"PingFang SC","Microsoft YaHei",system-ui'
const INK = '#2F2A26'
const AMBER = '#EF6C00'
const GREEN = '#2E7D32'
const NAVY = '#39536B'
const PURPLE = '#6A1B9A'

const CM = 6
const FPX = FOCAL_CM * CM /* 60 */
const AXIS_Y = 46
const BENCH_Y = 86
const LENS_HALF = 2.5 * CM /* 15 */
const OBJ_H = 5 * CM /* 30：物体箭头高 5 cm（底在主光轴上） */
const SCREEN_W = 11 * CM /* 66 */
const SCREEN_H = 130

const DUR = [2.4, 3.4, 4.6, 3.4]
const STEPS = [
  { short: '① 虚焦点 F', name: '① 凹透镜使平行光发散，反向延长线交于虚焦点 F' },
  { short: '② u = 30 cm', name: '② 凹透镜成正立、缩小的虚像' },
  { short: '③ 改变物距', name: '③ 改变物距：物近像近，像变大（仍比物小）' },
  { short: '④ 光屏检验', name: '④ 光屏承接不到 → 虚像（近视眼镜）' },
]

const STEP_GUIDE = {
  0: [
    '让平行光正对凹透镜射入：光通过凹透镜后向外发散，不能会聚于一点。',
    '把折射光线反向延长，它们会相交于一点 F——这就是凹透镜的焦点（虚焦点，不是实际光线会聚成的）。',
    '量出焦点到光心的距离：焦距 f = 10 cm。凹透镜对光有发散作用。',
  ],
  1: [
    '把物体（高 5 cm 的箭头）放在凹透镜前 u = 30 cm 处。',
    '从物体顶端 A 作两条特殊光线：① 平行于主光轴的光线，经凹透镜折射后反向延长线过焦点 F；② 过光心 O 的光线，方向不变。',
    '两条折射光线的反向延长线相交于 A′，A′B′ 就是物体的像：正立、缩小的虚像，与物同侧，在物与透镜之间、焦点以内。',
  ],
  2: [
    '把物体移到 u = 15 cm，像距 |v| = 6.0 cm、放大率 0.40：仍是正立、缩小的虚像。',
    '再把物体移到 u = 12 cm，像距 |v| = 5.5 cm、放大率 0.45：像变大了一点，但仍然是正立、缩小的虚像。',
    '规律：凹透镜成的像总是在焦距以内、在物与透镜之间；物距减小，像距减小，像变大（物近像近像变大），但总比物体小。',
  ],
  3: [
    '把光屏放到凹透镜的另一侧（右侧），前后移动光屏：光屏上始终看不到像——虚像不能成在光屏上。',
    '只有眼睛透过凹透镜才能看到这个正立、缩小的虚像（像与物同侧）。',
    '应用：近视眼镜片就是凹透镜，它使进入眼睛的光线先发散一些，让像正好落在视网膜上。',
  ],
}

const STEP_NOTES = {
  0: ['凹透镜的焦点是虚焦点（折射光反向延长线的交点）。', '不要用眼睛直视强光。', '平行光要正对透镜射入。'],
  1: ['两条特殊光线：平行主光轴的光线（反向延长线过 F）、过光心的光线（方向不变）。', '虚像用虚线画出。', '像与物同侧，像比物小。'],
  2: ['物距改变时，像始终是正立、缩小的虚像。', '像总在透镜与焦点之间（|v| < f）。', '物近像近像变大（仍比物小）；物远像远像变小。'],
  3: ['光屏承接不到虚像。', '虚像不是实际光线会聚而成的。', '近视眼镜是凹透镜，使光线发散。'],
}

const CONCLUSIONS = {
  0: '凹透镜对光有发散作用，平行光折射后的反向延长线交于虚焦点 F，焦距 f = 10 cm。',
  1: 'u = 30 cm：成正立、缩小的虚像，像距 7.5 cm（像在透镜与焦点之间、物与透镜之间），放大 0.25 倍。',
  2: '改变物距：凹透镜始终成正立、缩小的虚像，像在焦距以内；物距减小，像距减小，像变大（仍比物小）。',
  3: '虚像不能用光屏承接；凹透镜使光发散，可做近视眼镜片。',
}

const LESSON = {
  purpose: '探究凹透镜成像的特点（正倒、大小、虚实、像的位置）与物距的关系。',
  principle: '凹透镜对光有发散作用。物体发出的光经凹透镜折射后发散，折射光线的反向延长线会聚成虚像：总是正立、缩小的，像与物同侧、在焦点以内，光屏承接不到。',
  apparatus: '光具座、凹透镜（f = 10 cm）、蜡烛（或物体）、光屏、火柴。',
}

const HANDS_ON = {
  task: '点右侧器材台，按顺序把光具座、蜡烛、凹透镜、光屏装到左边场景 → 把烛焰高度调到与凹透镜光心同一高度（三心同高）→ 把光屏放到凹透镜另一侧移一移，看看屏上有没有像 → 拖动蜡烛到三个不同的物距（如 30 cm、20 cm、12 cm），记录三组数据 → 归纳凹透镜成像规律。',
  apparatus: '光具座（带 cm 刻度，长 100 cm）、凹透镜（焦距 10 cm，直径 5 cm，固定在 50 cm 刻度处）、蜡烛（约 6 cm）、光屏（12 cm × 22 cm）。',
  tips: '三心同高；光屏上始终承接不到像（虚像是折射光反向延长线会聚成的）；像与物同侧、正立、缩小，像总在透镜与焦点之间。',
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
  const st = { done, running, step, u: 30, v: 7.5, mode: 'virtual', rayProg: 1, imgAlpha: 1, screenX: 110, screenProg: 1, rows: [], chipText: '' }
  if (step === 0) {
    st.mode = 'focus'
    st.rayProg = clamp01(tt / 1.1)
    st.imgAlpha = clamp01((tt - 0.9) / 0.7)
    st.screenProg = 1
    st.rows = []
  } else if (step === 1) {
    st.u = 30
    st.v = 7.5
    st.rayProg = clamp01(tt / 1.4)
    st.imgAlpha = clamp01((tt - 1.35) / 0.5)
    st.rows = tt >= 1.9 ? [{ u: 30, v: 7.5, text: '正立缩小虚像' }] : []
  } else if (step === 2) {
    let u = 30
    if (tt >= 2.6) u = lerp(15, 12, ease((tt - 2.6) / 0.8))
    else if (tt >= 1.2) u = lerp(30, 15, ease((tt - 1.2) / 0.8))
    st.u = Math.round(u * 10) / 10
    st.v = Math.round(Math.abs(imageOf(st.u).v) * 10) / 10
    st.rayProg = 1
    st.rows = [
      { u: 30, v: 7.5, text: '正立缩小虚像' },
      ...(tt >= 1.3 ? [{ u: 15, v: 6, text: '正立缩小虚像', hot: true }] : []),
      ...(tt >= 3.3 ? [{ u: 12, v: 5.5, text: '正立缩小虚像', hot: true }] : []),
    ]
    st.chipText = tt >= 3.4 ? '物近像近像变大：u 减小 → |v| 减小 → 像变大（仍比物小）' : ''
  } else {
    st.u = 12
    st.v = 5.5
    st.screenX = lerp(110, 205, ease((tt - 0.3) / 1.2))
    st.screenProg = clamp01((tt - 0.3) / 1.2)
    st.chipText = tt >= 1.5 ? '光屏上承接不到像 → 正立、缩小的虚像（眼睛透过凹透镜才能看到）' : ''
    st.rows = [
      { u: 30, v: 7.5, text: '正立缩小虚像' },
      { u: 15, v: 6, text: '正立缩小虚像' },
      { u: 12, v: 5.5, text: '正立缩小虚像', hot: true },
    ]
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
  ctx.lineWidth = 3.2; ctx.strokeStyle = 'rgba(255,255,255,0.9)'
  ctx.strokeText(text, x, y); ctx.fillStyle = color; ctx.fillText(text, x, y)
  ctx.restore()
}

function drawBench(ctx) {
  ctx.save()
  const g = ctx.createLinearGradient(0, BENCH_Y, 0, BENCH_Y + 16)
  g.addColorStop(0, '#DCE3E8'); g.addColorStop(0.4, '#AEBAC3'); g.addColorStop(1, '#7E8C97')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.roundRect(-280, BENCH_Y, 560, 16, 4); ctx.fill()
  ctx.strokeStyle = 'rgba(70,84,96,0.8)'; ctx.lineWidth = 1.2; ctx.stroke()
  ctx.strokeStyle = 'rgba(45,58,70,0.8)'; ctx.lineWidth = 1
  for (let cm = -50; cm <= 50; cm++) {
    const x = cm * CM
    const big = cm % 10 === 0
    const mid = cm % 5 === 0
    ctx.beginPath(); ctx.moveTo(x, BENCH_Y + 15); ctx.lineTo(x, BENCH_Y + 15 - (big ? 7 : mid ? 5 : 3)); ctx.stroke()
    if (big) {
      ctx.fillStyle = 'rgba(40,54,66,0.85)'
      ctx.font = `700 7px ${FONT}`
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(String(cm), x, BENCH_Y + 4.2)
    }
  }
  /* 主光轴 */
  ctx.strokeStyle = 'rgba(90,110,128,0.55)'; ctx.lineWidth = 1.2; ctx.setLineDash([7, 5])
  ctx.beginPath(); ctx.moveTo(-296, AXIS_Y); ctx.lineTo(296, AXIS_Y); ctx.stroke()
  ctx.setLineDash([])
  /* 焦点标记：凹透镜左侧虚焦点 F（物侧），右侧 F′ 也标出 */
  for (const [mx, label, color] of [[-FPX, 'F', '#78909C'], [FPX, 'F′', '#B0BEC5'], [2 * FPX, '2F′', '#B0BEC5']]) {
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 1.4
    ctx.beginPath(); ctx.moveTo(mx, AXIS_Y - 5); ctx.lineTo(mx, AXIS_Y + 5); ctx.stroke()
    ctx.beginPath(); ctx.arc(mx, AXIS_Y, 2.6, 0, Math.PI * 2); ctx.fill()
    ctx.font = `800 9px ${FONT}`
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText(label, mx, AXIS_Y + 14)
  }
  ctx.restore()
}

/** 凹透镜：中间薄、两边厚；支架立在光具座上 */
function drawConcaveLens(ctx) {
  ctx.save()
  ctx.fillStyle = '#3B4650'
  ctx.beginPath(); ctx.roundRect(-9, BENCH_Y - 4, 18, 6, 2); ctx.fill()
  ctx.fillRect(-1.8, AXIS_Y + LENS_HALF, 3.6, BENCH_Y - (AXIS_Y + LENS_HALF) - 4)
  const w = 8.5
  ctx.beginPath()
  ctx.moveTo(-w, AXIS_Y - LENS_HALF)
  ctx.quadraticCurveTo(-2.0, AXIS_Y, -w, AXIS_Y + LENS_HALF)
  ctx.lineTo(w, AXIS_Y + LENS_HALF)
  ctx.quadraticCurveTo(2.0, AXIS_Y, w, AXIS_Y - LENS_HALF)
  ctx.closePath()
  const g = ctx.createLinearGradient(-w, 0, w, 0)
  g.addColorStop(0, 'rgba(150,204,230,0.9)'); g.addColorStop(0.35, 'rgba(232,247,255,0.88)')
  g.addColorStop(0.65, 'rgba(198,230,246,0.82)'); g.addColorStop(1, 'rgba(142,198,226,0.9)')
  ctx.fillStyle = g; ctx.fill()
  ctx.strokeStyle = 'rgba(62,116,146,0.95)'; ctx.lineWidth = 1.6; ctx.stroke()
  /* 凹透镜符号：两端向内的箭头 */
  ctx.strokeStyle = '#2E5F7A'; ctx.fillStyle = '#2E5F7A'; ctx.lineWidth = 1.3
  for (const s of [1, -1]) {
    const yy = AXIS_Y + s * (LENS_HALF - 1.5)
    ctx.beginPath(); ctx.moveTo(-9, yy); ctx.lineTo(9, yy); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(0, yy + s * 2.4); ctx.lineTo(-4.2, yy); ctx.lineTo(4.2, yy); ctx.closePath(); ctx.fill()
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(-4.6, AXIS_Y - 8); ctx.lineTo(-5.4, AXIS_Y - 1); ctx.stroke()
  ctx.restore()
}

/** 物体（箭头）：底在光轴上，顶点 A 在 (x, AXIS_Y − h) */
function drawArrow(ctx, x, h, { color = '#D84315', dash = null, alpha = 1, lw = 2.6, ghost = false } = {}) {
  if (alpha <= 0.02 || h <= 0.5) return
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = lw; ctx.lineCap = 'round'
  if (dash) ctx.setLineDash(dash)
  const yBase = AXIS_Y
  const yTip = AXIS_Y - h
  ctx.beginPath(); ctx.moveTo(x, yBase); ctx.lineTo(x, yTip + Math.min(7, h * 0.4)); ctx.stroke()
  ctx.setLineDash([])
  const hd = Math.min(7.5, Math.max(3.2, h * 0.42))
  ctx.beginPath()
  ctx.moveTo(x, yTip); ctx.lineTo(x - hd * 0.62, yTip + hd); ctx.lineTo(x + hd * 0.62, yTip + hd); ctx.closePath()
  ctx.fill()
  if (ghost) {
    ctx.setLineDash([3, 2.5]); ctx.lineWidth = 1.2; ctx.globalAlpha *= 0.8
    ctx.beginPath(); ctx.roundRect(x - 9, yTip - 5, 18, h + 10, 4); ctx.stroke()
    ctx.setLineDash([])
  }
  ctx.restore()
}

function rayLine(ctx, pts, { color = '#E65100', width = 1.8, alpha = 1, dash = null } = {}) {
  if (alpha <= 0.02) return
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  if (dash) ctx.setLineDash(dash)
  ctx.beginPath()
  pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])))
  ctx.stroke()
  ctx.restore()
}

function drawScreen(ctx, x, { alpha = 1 } = {}) {
  if (alpha <= 0.02) return
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.fillStyle = '#3B4650'
  ctx.beginPath(); ctx.roundRect(x - 10, AXIS_Y + SCREEN_H / 2 + 1, 20, 6, 2); ctx.fill()
  const g = ctx.createLinearGradient(0, AXIS_Y - SCREEN_H / 2, 0, AXIS_Y + SCREEN_H / 2)
  g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.55, '#F5F8FA'); g.addColorStop(1, '#E1E8EE')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.roundRect(x - SCREEN_W / 2, AXIS_Y - SCREEN_H / 2, SCREEN_W, SCREEN_H, 3.5); ctx.fill()
  ctx.strokeStyle = '#93A2AD'; ctx.lineWidth = 1.6; ctx.stroke()
  ctx.restore()
}

/** 平行光经凹透镜发散，反向延长过 F（步骤①） */
function drawFocusStep(ctx, st) {
  const p = st.rayProg
  const hs = [-14, 0, 14]
  for (const h of hs) {
    const y = AXIS_Y + h
    if (h !== 0) {
      rayLine(ctx, [[-250, y], [0, y]], { color: '#FF8F00', width: 2, alpha: clamp01(p * 1.6) })
      /* 折射后发散：看起来来自 F(−FPX, AXIS_Y) */
      const xe = 210
      if (p > 0.45) {
        const g2 = clamp01((p - 0.45) / 0.55)
        rayLine(ctx, [[0, y], [xe * g2, AXIS_Y + (h * (FPX + xe * g2)) / FPX]], { color: '#FF8F00', width: 2 })
      }
    }
  }
  rayLine(ctx, [[-250, AXIS_Y], [210, AXIS_Y]], { color: '#FF8F00', width: 2, alpha: clamp01(p * 1.4) })
  /* 反向延长线（虚线）汇聚到 F */
  if (st.imgAlpha > 0.02) {
    for (const h of [-14, 14]) {
      rayLine(ctx, [[0, AXIS_Y + h], [-FPX, AXIS_Y]], { color: '#FB8C00', width: 1.4, dash: [5, 4], alpha: st.imgAlpha })
    }
    ctx.save()
    ctx.globalAlpha = st.imgAlpha
    const gl = ctx.createRadialGradient(-FPX, AXIS_Y, 0, -FPX, AXIS_Y, 22)
    gl.addColorStop(0, 'rgba(255,235,150,0.95)'); gl.addColorStop(0.4, 'rgba(255,170,60,0.55)'); gl.addColorStop(1, 'rgba(255,170,60,0)')
    ctx.fillStyle = gl
    ctx.beginPath(); ctx.arc(-FPX, AXIS_Y, 22, 0, Math.PI * 2); ctx.fill()
    ctx.restore()
    /* 虚焦点标签 + 焦距标注 */
    outlined(ctx, '虚焦点 F', -FPX, AXIS_Y - 30, '#C62828', 10)
    ctx.save()
    ctx.globalAlpha = st.imgAlpha
    ctx.strokeStyle = NAVY; ctx.lineWidth = 1.8
    const y = AXIS_Y - 40
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(-FPX, y); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(0, y - 5); ctx.lineTo(0, y + 5); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(-FPX, y - 5); ctx.lineTo(-FPX, y + 5); ctx.stroke()
    ctx.strokeStyle = 'rgba(57,83,107,0.5)'; ctx.setLineDash([3, 3]); ctx.lineWidth = 1
    ctx.beginPath(); ctx.moveTo(0, AXIS_Y); ctx.lineTo(0, y - 4); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(-FPX, AXIS_Y); ctx.lineTo(-FPX, y - 4); ctx.stroke()
    ctx.setLineDash([])
    ctx.font = `800 10.5px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,0.9)'
    ctx.strokeText('f = 10 cm', -FPX / 2, y - 12); ctx.fillStyle = NAVY; ctx.fillText('f = 10 cm', -FPX / 2, y - 12)
    ctx.restore()
  }
}

/** 凹透镜成像光路（步骤②③④）：平行光反向延长过 F、过光心方向不变 */
function drawRays(ctx, st, u, stopX = null) {
  const prog = st.rayProg
  const xo = -u * CM
  const tipY = AXIS_Y - OBJ_H
  const im = imageOf(u)
  const xi = im.v * CM
  const iy = AXIS_Y - im.m * OBJ_H
  const xe = stopX != null ? stopX : 210
  /* 入射段（到透镜） */
  if (prog < 0.5) {
    const p = prog / 0.5
    rayLine(ctx, [[xo, tipY], [lerp(xo, 0, p), tipY]], { color: '#E65100' })
    rayLine(ctx, [[xo, tipY], [lerp(xo, 0, p), lerp(tipY, AXIS_Y, p)]], { color: '#1565C0' })
    return
  }
  const p2 = (prog - 0.5) / 0.5
  rayLine(ctx, [[xo, tipY], [0, tipY]], { color: '#E65100' })
  rayLine(ctx, [[xo, tipY], [0, AXIS_Y]], { color: '#1565C0' })
  /* 折射光发散（实线）：① 从 (0,tipY) 看起来来自 F；② 过光心直线 */
  const s1 = (tipY - AXIS_Y) / FPX /* < 0：向右上发散 */
  const s2 = (AXIS_Y - tipY) / (0 - xo) /* > 0：向右下 */
  const xe2 = Math.min(xe, (176 - AXIS_Y) / s2)
  rayLine(ctx, [[0, tipY], [lerp(0, xe, p2), tipY + s1 * lerp(0, xe, p2)]], { color: '#E65100' })
  rayLine(ctx, [[0, AXIS_Y], [lerp(0, xe2, p2), AXIS_Y + s2 * lerp(0, xe2, p2)]], { color: '#1565C0' })
  /* 反向延长线（虚线）交于虚像顶 A′ */
  if (p2 > 0.5) {
    const a = (p2 - 0.5) / 0.5
    rayLine(ctx, [[0, tipY], [lerp(0, xi, a), lerp(tipY, iy, a)]], { color: '#E65100', width: 1.4, dash: [5, 4], alpha: 0.9 })
    rayLine(ctx, [[0, AXIS_Y], [lerp(0, xi, a), lerp(AXIS_Y, iy, a)]], { color: '#1565C0', width: 1.4, dash: [5, 4], alpha: 0.9 })
  }
}

function drawRecordCard(ctx, st) {
  const x = 162
  const y = -180
  const w = 144
  const rows = st.rows
  const h = 26 + Math.max(1, rows.length) * 12.5 + 8
  ctx.save()
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 9)
  ctx.fillStyle = 'rgba(255,255,255,0.94)'; ctx.fill()
  ctx.strokeStyle = 'rgba(144,164,174,0.55)'; ctx.lineWidth = 1.1; ctx.stroke()
  ctx.fillStyle = '#455A64'; ctx.font = `800 9.3px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
  ctx.fillText('实验记录（凹透镜 f = 10 cm）', x + 9, y + 13)
  ctx.font = `700 8px ${FONT}`; ctx.fillStyle = '#78909C'; ctx.textAlign = 'center'
  ctx.fillText('u/cm', x + 24, y + 26); ctx.fillText('|v|/cm', x + 56, y + 26); ctx.fillText('像的性质', x + 106, y + 26)
  if (rows.length === 0) {
    ctx.font = `700 9px ${FONT}`; ctx.fillStyle = '#B0BEC5'
    ctx.fillText('—', x + 24, y + 38); ctx.fillText('—', x + 56, y + 38); ctx.fillText('待测', x + 106, y + 38)
  }
  rows.forEach((r, i) => {
    const ry = y + 38 + i * 12.5
    ctx.font = `800 8.6px ${FONT}`
    ctx.fillStyle = r.hot ? AMBER : '#455A64'; ctx.fillText(String(r.u), x + 24, ry)
    ctx.fillStyle = r.hot ? GREEN : '#455A64'; ctx.fillText(String(r.v), x + 56, ry)
    ctx.fillStyle = r.hot ? PURPLE : '#37474F'; ctx.font = `800 8px ${FONT}`; ctx.fillText(r.text, x + 106, ry)
  })
  ctx.restore()
}

function summaryText(step, st) {
  if (step === 0) return '平行光经凹透镜折射后发散，反向延长线交于虚焦点 F，焦距 f = 10 cm'
  if (step === 1) return 'u = 30 cm：正立、缩小的虚像，|v| = 7.5 cm（在焦距以内、物与透镜之间），放大 0.25 倍'
  if (step === 2) return `u = ${st.u.toFixed(0)} cm：仍是正立、缩小的虚像，|v| = ${st.v.toFixed(1)} cm —— 物近像近像变大（仍比物小）`
  return st.chipText || '光屏上承接不到像 → 凹透镜成的是虚像（眼睛透过凹透镜才能看到）→ 近视眼镜'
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
  const wall = ctx.createLinearGradient(0, top, 0, BENCH_Y + 22)
  wall.addColorStop(0, '#FAFCFE'); wall.addColorStop(1, '#EDF4F8')
  ctx.fillStyle = wall; ctx.fillRect(lx, top, rx - lx, BENCH_Y + 22 - top)
  const desk = ctx.createLinearGradient(0, BENCH_Y + 22, 0, bot)
  desk.addColorStop(0, '#DCEAF1'); desk.addColorStop(1, '#C9DFEA')
  ctx.fillStyle = desk; ctx.fillRect(lx, BENCH_Y + 22, rx - lx, bot - (BENCH_Y + 22))

  ctx.fillStyle = INK; ctx.font = `800 15px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
  ctx.fillText('凹透镜成像规律 · 实验演示', -300, -177)
  tag(ctx, -300, -166, STEPS[step].name)
  drawRecordCard(ctx, st)
  drawBench(ctx)

  if (step === 0) {
    drawConcaveLens(ctx)
    drawFocusStep(ctx, st)
  } else {
    const u = step === 3 ? 12 : st.u
    const xo = -u * CM
    const im = imageOf(u)
    const xi = im.v * CM
    const ih = im.m * OBJ_H
    if (step === 3) drawScreen(ctx, st.screenX)
    /* 步骤④：光屏挡住光，折射光只画到光屏左边缘 */
    drawRays(ctx, st, u, step === 3 ? st.screenX - SCREEN_W / 2 : null)
    /* 物体箭头 */
    drawArrow(ctx, xo, OBJ_H, { color: '#D84315' })
    outlined(ctx, 'A', xo - 11, AXIS_Y - OBJ_H - 2, '#BF360C', 10.5)
    outlined(ctx, '物体', xo - 12, AXIS_Y - OBJ_H * 0.5, '#BF360C', 9.6, 'right')
    /* 虚像（正立、缩小、同侧） */
    if (st.imgAlpha > 0.02) {
      drawArrow(ctx, xi, ih, { color: PURPLE, dash: [4, 3], alpha: st.imgAlpha, lw: 2.2, ghost: true })
      outlined(ctx, 'A′', xi - 11, AXIS_Y - ih - 2, PURPLE, 10.5)
      const ly = AXIS_Y - 62
      /* 引线：标注 → 虚像顶端 */
      ctx.save()
      ctx.globalAlpha = st.imgAlpha
      ctx.strokeStyle = 'rgba(106,27,154,0.55)'; ctx.lineWidth = 1; ctx.setLineDash([3, 3])
      ctx.beginPath(); ctx.moveTo(xi, ly + 8); ctx.lineTo(xi, AXIS_Y - ih - 4); ctx.stroke()
      ctx.restore()
      outlined(ctx, `虚像 A′B′（正立、缩小，放大 ${im.m.toFixed(2)} 倍）`, xi, ly, PURPLE, 9.6)
    }
    /* 距离标注 */
    if (step !== 3) {
      outlined(ctx, `u = ${u.toFixed(0)} cm`, xo, AXIS_Y + 30, AMBER, 10)
      outlined(ctx, `|v| = ${Math.abs(im.v).toFixed(1)} cm`, xi + 8, AXIS_Y + 30, GREEN, 9.6, 'left')
      /* 像距尺寸线（光轴下方） */
      ctx.save()
      ctx.strokeStyle = GREEN; ctx.lineWidth = 1.6
      ctx.beginPath(); ctx.moveTo(xi, AXIS_Y + 8); ctx.lineTo(xi, AXIS_Y + 36); ctx.stroke()
      ctx.strokeStyle = 'rgba(46,125,50,0.5)'; ctx.setLineDash([3, 3]); ctx.lineWidth = 1
      ctx.beginPath(); ctx.moveTo(xi, AXIS_Y); ctx.lineTo(xi, AXIS_Y + 8); ctx.stroke()
      ctx.setLineDash([])
      ctx.restore()
    }
    if (step === 3) {
      outlined(ctx, '光屏上没有像', st.screenX, AXIS_Y - SCREEN_H / 2 - 9, '#C62828', 9.8)
      outlined(ctx, `u = ${u.toFixed(0)} cm`, xo, AXIS_Y + 30, AMBER, 10)
      outlined(ctx, `|v| = 5.5 cm`, xi + 8, AXIS_Y + 30, GREEN, 9.6, 'left')
    }
    if (st.chipText && step === 2) {
      ctx.save(); ctx.font = `700 9.6px ${FONT}`
      const cw = ctx.measureText(st.chipText).width + 28
      ctx.restore()
      chip(ctx, -70, AXIS_Y - 100, cw, 23, st.chipText, { fill: '#EDE7F6', stroke: '#B39DDB', color: '#4527A0', fs: 9.6 })
    }
  }

  const sum = summaryText(step, st)
  ctx.save(); ctx.font = `800 10.5px ${FONT}`
  const sumW = Math.min(580, ctx.measureText(sum).width + 28)
  ctx.restore()
  chip(ctx, 0, 172, sumW, 24, sum, {
    fill: 'rgba(255,255,255,0.95)', stroke: 'rgba(120,144,156,0.45)', color: '#37474F', fs: 10.5,
  })
  ctx.restore()
}

const CFG = {
  title: '凹透镜成像规律',
  panelTitle: '🔍 凹透镜成像规律',
  panelSub: '正立 · 缩小 · 虚像（物近像近像变大）',
  badge: '八年级上册',
  steps: STEPS,
  dur: DUR,
  demoState,
  drawScene,
  stateKey: st => `${st.mode}|${Math.round(st.u * 10)}|${Math.round(st.rayProg * 10)}|${Math.round(st.imgAlpha * 10)}|${Math.round(st.screenX)}|${st.rows.length}`,
  primaryIdle: [
    '▶ 让平行光经凹透镜发散，找虚焦点',
    '▶ 把物体放在 u = 30 cm 处，画光路找像',
    '▶ 把物体移到 15 cm，再移到 12 cm',
    '▶ 把光屏移到凹透镜另一侧，试着承接像',
  ],
  primaryRun: ['平行光经凹透镜发散中…', '作特殊光线找像中…', '改变物距找像中…', '移动光屏试承接中…'],
  footNote: [
    '凹透镜对光有发散作用，焦点是虚焦点，f = 10 cm',
    '凹透镜成正立、缩小的虚像，像与物同侧、在焦距以内',
    '物距减小 → 像距减小 → 像变大（仍比物体小）',
    '虚像不能用光屏承接；应用：近视眼镜',
  ],
  guides: STEP_GUIDE,
  notes: STEP_NOTES,
  conclusions: CONCLUSIONS,
  lesson: LESSON,
  handsOn: HANDS_ON,
  liveItems: (step, st) => {
    if (step === 0) {
      return [
        ['透镜作用', '发散', '#1565C0'],
        ['焦点', '虚焦点 F', '#C62828'],
        ['焦距 f', '10 cm', AMBER],
      ]
    }
    if (step === 1) {
      return [
        ['物距 u', '30 cm', AMBER],
        ['像距 |v|', '7.5 cm', GREEN],
        ['像的性质', '正立缩小虚像', PURPLE],
      ]
    }
    if (step === 2) {
      return [
        ['物距 u', `${st.u.toFixed(0)} cm`, AMBER],
        ['像距 |v|', `${st.v.toFixed(1)} cm`, GREEN],
        ['像的性质', '正立缩小虚像', PURPLE],
      ]
    }
    return [
      ['光屏承接', '承接不到像', '#C62828'],
      ['虚像', '与物同侧、正立缩小', PURPLE],
      ['应用', '近视眼镜', GREEN],
    ]
  },
}

export default function ConcaveLensImaging() {
  return <OpticsStepDemo cfg={CFG} Lab={NbConcaveLensLab} />
}