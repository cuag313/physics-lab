import OpticsStepDemo from './OpticsStepDemo'
import NbConvexLensLab from './NbConvexLensLab'
import { chip } from './brownianRig'
import { FOCAL_CM, imageOf, zoneOf, ZONE_LABEL } from './convexLensModel'

/**
 * ConvexLensImaging — 凸透镜成像规律（人教版八年级上册 第五章第 3 节）
 * Tab1 四步演示（620×380，1 cm = 6 px，f = 10 cm）：
 *   ① 平行光会聚于焦点，测焦距 f = 10 cm
 *   ② u > 2f（u=30）：倒立、缩小的实像，v=15（照相机）
 *   ③ u = 2f（u=20）→ 倒立等大实像；f < u < 2f（u=15）→ 倒立放大实像（投影仪）
 *   ④ u = f（u=10）不成像；u < f（u=8）正立放大虚像，光屏承接不到（放大镜）
 * Tab2 自己动手：NbConvexLensLab。
 */

const FONT = '"PingFang SC","Microsoft YaHei",system-ui'
const INK = '#2F2A26'
const AMBER = '#EF6C00'
const GREEN = '#2E7D32'
const NAVY = '#39536B'

const CM = 6
const F = FOCAL_CM
const FPX = F * CM /* 60 */
const AXIS_Y = 52
const BENCH_Y = 84 /* 烛焰中心在光轴上：烛台底 y */
const LENS_H = 2.5 * CM /* 半高 15 */
const SCREEN_H = 130 /* 光屏上沿要接住倒立放大的像（u=15、m=2 时像顶在光轴上方 64 px） */
const SCREEN_W = 11 * CM /* 66 */
const CANDLE_W = 1.8 * CM
const CANDLE_H = 4.2 * CM
const FLAME_H = 1.6 * CM
const H_TIP = AXIS_Y - (BENCH_Y - CANDLE_H - 0.3 * CM - FLAME_H) /* 火焰尖端到光轴的距离（px，约 4.6） */

const DUR = [2.2, 3.4, 4.2, 4.4]
const STEPS = [
  { short: '① 测焦距', name: '① 平行光会聚于焦点，测焦距 f' },
  { short: '② u > 2f', name: '② 物距 u > 2f：倒立、缩小的实像' },
  { short: '③ u = 2f 与 f < u < 2f', name: '③ u = 2f 与 f < u < 2f' },
  { short: '④ u = f 与 u < f', name: '④ u = f 不成像；u < f 成正立放大虚像' },
]

const STEP_GUIDE = {
  0: [
    '把凸透镜正对着太阳光（或平行光），在透镜另一侧移动光屏，直到光屏上出现一个最小、最亮的光斑。',
    '光斑到凸透镜光心的距离就是焦距：本实验 f = 10 cm。',
    '在光轴上标出焦点 F（距光心 10 cm）和二倍焦距点 2F（距光心 20 cm）。',
  ],
  1: [
    '把蜡烛、凸透镜、光屏依次放在光具座上，调节烛焰中心、透镜光心、光屏中心大致在同一高度（同一直线上）。',
    '把蜡烛放在 u > 2f 处（如 u = 30 cm），前后移动光屏，直到屏上的像最清晰。',
    '观察：光屏上的像是倒立、缩小的实像，像距 v 在 f 与 2f 之间（v = 15 cm）。应用：照相机。',
  ],
  2: [
    '把蜡烛移到 u = 2f（u = 20 cm）处，移动光屏找到清晰的像：倒立、等大的实像，v = 2f = 20 cm。',
    '再把蜡烛移到 f < u < 2f 处（u = 15 cm），像距 v = 30 cm > 2f：倒立、放大的实像。应用：投影仪、幻灯机。',
    '规律：物距减小，像距增大，实像变大——「物近像远像变大」。',
  ],
  3: [
    '把蜡烛移到 u = f（u = 10 cm）：折射后的光平行射出，不能会聚成像，光屏上找不到像。',
    '把蜡烛移到 u < f（u = 6 cm，放大 2.5 倍）：透过透镜能看到正立、放大的虚像，像与物同侧；光屏上承接不到。应用：放大镜。',
    '实像都是倒立的（且 u > f 时成在透镜另一侧）；虚像都是正立的，光屏承接不到。',
  ],
}

const STEP_NOTES = {
  0: ['平行光要正对透镜、光屏与透镜平行。', '最小最亮的光斑就是焦点；不要用眼睛直视太阳。', '测出焦距后，记下焦点 F 与 2F 的位置，便于后面判断物距范围。'],
  1: ['调节三心同高（烛焰、透镜光心、光屏中心同一高度），像才能成在光屏中央。', 'u > 2f、u = 2f、f < u < 2f 三种情况都要移动光屏找清晰的像。', '光屏上承接到的像才是实像。'],
  2: ['u = 2f 时 v = 2f，成倒立、等大的实像。', 'f < u < 2f 时 v > 2f，成倒立、放大的实像。', '不要用手指去摸点燃的蜡烛。'],
  3: ['u = f 时折射光平行射出，不成像。', 'u < f 时像与物同侧，是正立、放大的虚像，光屏承接不到。', '虚像不是实际光线会聚而成的。'],
}

const CONCLUSIONS = {
  0: '平行光经凸透镜折射后会聚于焦点 F，焦点到光心的距离叫焦距，f = 10 cm。',
  1: 'u > 2f 时，成倒立、缩小的实像，像距 f < v < 2f（照相机）。',
  2: 'u = 2f 时成倒立、等大的实像（v = 20 cm）；f < u < 2f 时成倒立、放大的实像（v > 2f，投影仪）。规律：物近像远像变大。',
  3: 'u = f 时不成像；u < f 时成正立、放大的虚像，光屏承接不到（放大镜）。',
}

const LESSON = {
  purpose: '探究凸透镜成像的大小、正倒、虚实、像距与物距的关系，总结凸透镜成像规律。',
  principle: '凸透镜对光有会聚作用。蜡烛发出的光经凸透镜折射后会聚成像：u > f 时成实像（倒立，光屏可承接）；u < f 时成正立、放大的虚像（光屏承接不到）；u = f 时折射光平行射出，不成像。',
  apparatus: '光具座、凸透镜（f = 10 cm）、蜡烛、光屏、火柴。',
}

const HANDS_ON = {
  task: '点右侧器材台，按顺序把光具座、蜡烛、凸透镜、光屏装到左边场景 → 把烛焰高度调到透镜光心同一高度（三心同高）→ 拖动蜡烛改变物距 u，再拖光屏找到最清晰的像，记录三组（u > 2f、u = 2f、f < u < 2f）→ 再把蜡烛拖到 u = f 和 u < f 处观察现象，归纳凸透镜成像规律。',
  apparatus: '光具座（带 cm 刻度，长 100 cm）、凸透镜（f = 10 cm，直径 5 cm）、蜡烛（约 6 cm）、光屏（12 cm × 20 cm）。',
  tips: '先调三心同高，像才能成在光屏中央；只有光屏上出现清晰的像时才能记录数据；u > f 成实像、光屏能承接，u < f 成虚像、光屏承接不到。',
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
  const st = { done, running, step, u: 30, v: 15, sharp: true, rows: [], mode: 'real', rayProg: 1, focusProg: 1, dimProg: 1, screenX: 90, caseLabel: '' }
  if (step === 0) {
    st.mode = 'focus'
    st.rayProg = clamp01(tt / 1.2)
    st.focusProg = clamp01((tt - 0.6) / 1.0)
    st.dimProg = clamp01((tt - 1.4) / 0.7)
    st.rows = []
  } else if (step === 1) {
    st.u = 30
    st.v = 15
    st.rayProg = clamp01(tt / 1.0)
    st.screenX = lerp(200, 15 * CM, ease((tt - 0.8) / 1.0))
    st.sharp = tt >= 1.75
    if (tt >= 1.75) st.screenX = 15 * CM
    st.rows = tt >= 2.2 ? [{ u: 30, v: 15, text: '倒立缩小实像' }] : []
  } else if (step === 2) {
    if (tt < 1.6) {
      st.u = 20
      st.screenX = 20 * CM
      st.caseLabel = 'u = 2f'
    } else {
      const u = lerp(20, 15, ease((tt - 1.6) / 0.8))
      st.u = Math.round(u * 10) / 10
      st.v = Math.round(imageOf(st.u).v * 10) / 10
      st.screenX = tt < 1.9 ? lerp(20 * CM, 30 * CM, ease((tt - 1.6) / 0.3)) : lerp(20 * CM, 30 * CM, ease((tt - 1.9) / 1.0))
      st.caseLabel = u <= 15.01 && tt >= 2.4 ? 'f < u < 2f' : ''
    }
    st.v = Math.round(imageOf(st.u).v * 10) / 10
    st.rayProg = 1
    st.sharp = tt >= 1.2 && Math.abs(st.screenX - st.v * CM) < 4
    st.rows = [
      { u: 30, v: 15, text: '倒立缩小实像' },
      ...(tt >= 1.2 ? [{ u: 20, v: 20, text: '倒立等大实像', hot: true }] : []),
      ...(tt >= 3.5 ? [{ u: 15, v: 30, text: '倒立放大实像', hot: true }] : []),
    ]
  } else {
    if (tt < 1.7) {
      st.mode = 'none'
      st.u = 10
      st.screenX = 165
      st.sharp = false
      st.caseLabel = 'u = f'
      st.rayProg = 1
    } else {
      /* u = f 时 1/v = 0 不成像（不能对着 u = f 算像）；跨过焦点后直接取 u = 6 cm 的虚像 */
      st.u = 6
      st.mode = 'virtual'
      st.v = Math.round(imageOf(6).v * 10) / 10
      st.screenX = lerp(165, 220, ease((tt - 2.6) / 1.0))
      st.sharp = false
      st.caseLabel = 'u < f'
      st.rayProg = clamp01((tt - 1.9) / 1.0)
    }
    st.rows = [
      { u: 30, v: 15, text: '倒立缩小实像' },
      { u: 20, v: 20, text: '倒立等大实像' },
      { u: 15, v: 30, text: '倒立放大实像' },
      { u: 10, v: 0, text: '不成像', hot: true },
      ...(tt >= 2.9 ? [{ u: 6, v: 0, text: '正立放大虚像', hot: true }] : []),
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

function drawBench(ctx) {
  ctx.save()
  /* 光具座导轨 */
  const g = ctx.createLinearGradient(0, BENCH_Y, 0, BENCH_Y + 18)
  g.addColorStop(0, '#DCE3E8'); g.addColorStop(0.4, '#AEBAC3'); g.addColorStop(1, '#7E8C97')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.roundRect(-280, BENCH_Y, 560, 16, 4); ctx.fill()
  ctx.strokeStyle = 'rgba(70,84,96,0.8)'; ctx.lineWidth = 1.2; ctx.stroke()
  /* 刻度（cm，从 -50 到 +50） */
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
  /* 主光轴（虚线） */
  ctx.strokeStyle = 'rgba(90,110,128,0.55)'; ctx.lineWidth = 1.2; ctx.setLineDash([7, 5])
  ctx.beginPath(); ctx.moveTo(-296, AXIS_Y); ctx.lineTo(296, AXIS_Y); ctx.stroke()
  ctx.setLineDash([])
  /* F、2F 刻度 */
  const marks = [[-2 * FPX, '2F', '#78909C'], [-FPX, 'F', '#78909C'], [FPX, 'F′', '#78909C'], [2 * FPX, '2F′', '#78909C']]
  for (const [mx, label, color] of marks) {
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 1.4
    ctx.beginPath(); ctx.moveTo(mx, AXIS_Y - 5); ctx.lineTo(mx, AXIS_Y + 5); ctx.stroke()
    ctx.beginPath(); ctx.arc(mx, AXIS_Y, 2.6, 0, Math.PI * 2); ctx.fill()
    ctx.font = `800 9px ${FONT}`
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText(label, mx, AXIS_Y + (label.includes('F') ? 14 : 14))
  }
  ctx.restore()
}

function drawLens(ctx) {
  ctx.save()
  /* 支架 */
  ctx.fillStyle = '#3B4650'
  ctx.beginPath(); ctx.roundRect(-9, BENCH_Y - 4, 18, 6, 2); ctx.fill()
  ctx.fillRect(-1.8, AXIS_Y + LENS_H, 3.6, BENCH_Y - (AXIS_Y + LENS_H) - 4)
  /* 双凸透镜 */
  ctx.beginPath()
  ctx.moveTo(0, AXIS_Y - LENS_H)
  ctx.quadraticCurveTo(LENS_H * 0.62, AXIS_Y, 0, AXIS_Y + LENS_H)
  ctx.quadraticCurveTo(-LENS_H * 0.62, AXIS_Y, 0, AXIS_Y - LENS_H)
  ctx.closePath()
  const g = ctx.createLinearGradient(-LENS_H * 0.4, 0, LENS_H * 0.4, 0)
  g.addColorStop(0, 'rgba(186,226,244,0.85)')
  g.addColorStop(0.42, 'rgba(240,250,255,0.86)')
  g.addColorStop(0.7, 'rgba(200,232,247,0.80)')
  g.addColorStop(1, 'rgba(150,204,230,0.85)')
  ctx.fillStyle = g; ctx.fill()
  ctx.strokeStyle = 'rgba(70,124,152,0.95)'; ctx.lineWidth = 1.6; ctx.stroke()
  /* 反光 */
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(-4, AXIS_Y - 8); ctx.lineTo(-4, AXIS_Y - 1); ctx.stroke()
  ctx.restore()
}

function flameShape(ctx, x, yTipBase, fh, w) {
  ctx.beginPath()
  ctx.moveTo(x, yTipBase)
  ctx.bezierCurveTo(x + w, yTipBase - fh * 0.38, x + w * 0.72, yTipBase - fh * 0.82, x, yTipBase - fh)
  ctx.bezierCurveTo(x - w * 0.72, yTipBase - fh * 0.82, x - w, yTipBase - fh * 0.38, x, yTipBase)
  ctx.closePath()
}

/** 画蜡烛：x 为烛身中心；mode='obj' 实物；'real' 倒立实像（绕主光轴上下翻转并放大 m 倍）；'virtual' 正立虚像（放大 m 倍、虚线轮廓） */
function drawCandle(ctx, x, { alpha = 1, mode = 'obj', m = 1 } = {}) {
  if (alpha <= 0.02) return
  const hw = CANDLE_W / 2
  const ghost = mode === 'virtual'
  ctx.save()
  ctx.globalAlpha *= alpha
  if (mode === 'real') {
    ctx.translate(x, AXIS_Y)
    ctx.scale(m, -m)
    ctx.translate(-x, -AXIS_Y)
  } else if (mode === 'virtual') {
    ctx.translate(x, AXIS_Y)
    ctx.scale(m, m)
    ctx.translate(-x, -AXIS_Y)
  }
  /* 烛台 */
  ctx.fillStyle = '#5C6771'
  ctx.beginPath(); ctx.ellipse(x, BENCH_Y + 1, hw + 4, 4, 0, Math.PI, Math.PI * 2); ctx.fill()
  /* 蜡身 */
  const g = ctx.createLinearGradient(x - hw, 0, x + hw, 0)
  g.addColorStop(0, '#DCC79F'); g.addColorStop(0.32, '#FFF7E4'); g.addColorStop(0.68, '#F4E6C8'); g.addColorStop(1, '#C8B086')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.roundRect(x - hw, BENCH_Y - CANDLE_H, hw * 2, CANDLE_H, 3.5); ctx.fill()
  ctx.strokeStyle = 'rgba(146,122,84,0.65)'; ctx.lineWidth = 1.1; ctx.stroke()
  ctx.fillStyle = '#FFFBF0'
  ctx.beginPath(); ctx.ellipse(x, BENCH_Y - CANDLE_H + 1, hw, 2.8, 0, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = 'rgba(150,126,88,0.6)'; ctx.lineWidth = 1; ctx.stroke()
  /* 烛芯 */
  const wickTop = BENCH_Y - CANDLE_H - 0.3 * CM
  ctx.strokeStyle = '#3A2F26'; ctx.lineWidth = 1.7; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(x, BENCH_Y - CANDLE_H); ctx.lineTo(x, wickTop); ctx.stroke()
  /* 火焰 */
  const gl = ctx.createRadialGradient(x, wickTop - FLAME_H * 0.45, 0, x, wickTop - FLAME_H * 0.45, FLAME_H * 1.7)
  gl.addColorStop(0, 'rgba(255,178,66,0.34)'); gl.addColorStop(1, 'rgba(255,178,66,0)')
  ctx.fillStyle = gl
  ctx.beginPath(); ctx.arc(x, wickTop - FLAME_H * 0.45, FLAME_H * 1.7, 0, Math.PI * 2); ctx.fill()
  flameShape(ctx, x, wickTop + 1.5, FLAME_H, CANDLE_W * 0.36)
  const fg = ctx.createRadialGradient(x, wickTop - FLAME_H * 0.3, 1, x, wickTop - FLAME_H * 0.45, FLAME_H)
  fg.addColorStop(0, '#FFF9D6'); fg.addColorStop(0.36, '#FFD54F'); fg.addColorStop(0.72, '#FF9800'); fg.addColorStop(1, '#FF6F3C')
  ctx.fillStyle = fg; ctx.fill()
  flameShape(ctx, x, wickTop, FLAME_H * 0.52, CANDLE_W * 0.2)
  ctx.fillStyle = 'rgba(255,252,230,0.92)'; ctx.fill()
  if (ghost) {
    ctx.setLineDash([4, 3])
    ctx.strokeStyle = 'rgba(84,116,138,0.85)'
    ctx.lineWidth = 1.3
    ctx.beginPath(); ctx.roundRect(x - hw - 3, wickTop - FLAME_H - 4, hw * 2 + 6, CANDLE_H + (0.3 * CM) + FLAME_H + 8, 5); ctx.stroke()
    ctx.setLineDash([])
  }
  ctx.restore()
}

function drawScreen(ctx, x, { alpha = 1, mark } = {}) {
  if (alpha <= 0.02) return
  ctx.save()
  ctx.globalAlpha *= alpha
  /* 底座（屏板下沿可见时） */
  ctx.fillStyle = '#3B4650'
  ctx.beginPath(); ctx.roundRect(x - 10, AXIS_Y + SCREEN_H / 2 + 1, 20, 6, 2); ctx.fill()
  /* 屏板 */
  const g = ctx.createLinearGradient(0, AXIS_Y - SCREEN_H / 2, 0, AXIS_Y + SCREEN_H / 2)
  g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.55, '#F5F8FA'); g.addColorStop(1, '#E1E8EE')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.roundRect(x - SCREEN_W / 2, AXIS_Y - SCREEN_H / 2, SCREEN_W, SCREEN_H, 3.5); ctx.fill()
  ctx.strokeStyle = '#93A2AD'; ctx.lineWidth = 1.6; ctx.stroke()
  if (mark === 'blur') {
    /* 没有对准时的模糊光斑 */
    const gl = ctx.createRadialGradient(x, AXIS_Y, 0, x, AXIS_Y, 20)
    gl.addColorStop(0, 'rgba(255,170,90,0.42)'); gl.addColorStop(1, 'rgba(255,170,90,0)')
    ctx.fillStyle = gl
    ctx.beginPath(); ctx.arc(x, AXIS_Y, 20, 0, Math.PI * 2); ctx.fill()
  }
  ctx.restore()
}

function rayLine(ctx, pts, { color = '#E65100', width = 1.8, alpha = 1, dash = null } = {}) {
  if (alpha <= 0.02) return
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  if (dash) ctx.setLineDash(dash)
  ctx.beginPath()
  pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])))
  ctx.stroke()
  ctx.restore()
}

/** 画两条特殊光线：平行于主光轴的光线（经焦点）、过光心的光线（方向不变） */
function drawRays(ctx, st, u) {
  const prog = st.rayProg
  const xo = -u * CM
  const tipY = AXIS_Y - H_TIP
  const hi = 1 - prog
  const seg = (a, b) => [[lerp(a[0], b[0], hi), lerp(a[1], b[1], hi)], b]
  if (st.mode === 'real') {
    const im = imageOf(u)
    const xi = im.v * CM
    const iy = AXIS_Y + im.m * H_TIP
    if (prog < 0.5) {
      /* 入射段先画到透镜 */
      const p = prog / 0.5
      rayLine(ctx, [[xo, tipY], [lerp(xo, 0, p), tipY]], { color: '#E65100' })
      rayLine(ctx, [[xo, tipY], [lerp(xo, 0, p), lerp(tipY, AXIS_Y, p)]], { color: '#1565C0' })
      return
    }
    const p2 = (prog - 0.5) / 0.5
    /* 第一条：平行主光轴 → 过焦点 F′ */
    rayLine(ctx, [[xo, tipY], [0, tipY]], { color: '#E65100' })
    rayLine(ctx, seg([0, tipY], [xi, iy]), { color: '#E65100' })
    /* 第二条：过光心 */
    rayLine(ctx, [[xo, tipY], [0, AXIS_Y]], { color: '#1565C0' })
    rayLine(ctx, seg([0, AXIS_Y], [xi, iy]), { color: '#1565C0' })
    if (p2 > 0.02) {
      ctx.save(); ctx.globalAlpha *= 0.85
      ctx.fillStyle = '#E65100'
      ctx.beginPath(); ctx.arc(xi, iy, 2.8, 0, Math.PI * 2); ctx.fill()
      ctx.restore()
    }
  } else if (st.mode === 'virtual') {
    const im = imageOf(u)
    const xi = im.v * CM /* 负 */
    const iy = AXIS_Y - im.m * H_TIP /* 正立虚像：像尖在光轴上方 */
    const xe = 150
    /* 入射段 */
    rayLine(ctx, [[xo, tipY], [0, tipY]], { color: '#E65100', alpha: Math.min(1, prog * 1.5) })
    rayLine(ctx, [[xo, tipY], [0, AXIS_Y]], { color: '#1565C0', alpha: Math.min(1, prog * 1.5) })
    /* 折射光发散 */
    const k1 = (AXIS_Y - tipY) / FPX
    rayLine(ctx, [[0, tipY], [xe, tipY + k1 * xe]], { color: '#E65100', alpha: clamp01((prog - 0.2) / 0.5) })
    const k2 = (tipY - AXIS_Y) / xo /* 过光心直线 */
    rayLine(ctx, [[0, AXIS_Y], [xe, AXIS_Y + k2 * xe]], { color: '#1565C0', alpha: clamp01((prog - 0.2) / 0.5) })
    /* 反向延长线（虚线）汇聚于虚像 */
    const vp = clamp01((prog - 0.5) / 0.5)
    if (vp > 0.02) {
      ctx.save(); ctx.globalAlpha *= vp
      rayLine(ctx, [[0, tipY], [xi, iy]], { color: '#E65100', width: 1.4, dash: [5, 4] })
      rayLine(ctx, [[xo, tipY], [xi, iy]], { color: '#1565C0', width: 1.4, dash: [5, 4] })
      ctx.restore()
    }
  } else if (st.mode === 'none') {
    /* u = f：折射光平行射出 */
    const xe = 150
    const k1 = (AXIS_Y - tipY) / FPX
    const k2 = (tipY - AXIS_Y) / xo
    rayLine(ctx, [[xo, tipY], [0, tipY]], { color: '#E65100', alpha: Math.min(1, prog * 1.5) })
    rayLine(ctx, [[xo, tipY], [0, AXIS_Y]], { color: '#1565C0', alpha: Math.min(1, prog * 1.5) })
    rayLine(ctx, [[0, tipY], [xe, tipY + k1 * xe]], { color: '#E65100', alpha: clamp01((prog - 0.2) / 0.4) })
    rayLine(ctx, [[0, AXIS_Y], [xe, AXIS_Y + k2 * xe]], { color: '#1565C0', alpha: clamp01((prog - 0.2) / 0.4) })
  }
}

function drawFocusStep(ctx, st) {
  const p = st.rayProg
  const fp = st.focusProg
  ctx.save()
  /* 三条平行光（关于主光轴对称） */
  const ys = [AXIS_Y - 17, AXIS_Y, AXIS_Y + 17]
  ys.forEach((y, i) => {
    if (i === 1) return
    rayLine(ctx, [[-250, y], [0, y]], { color: '#FF8F00', width: 2, alpha: clamp01(p * 1.6) })
    /* 会聚到 F′ 后再发散 */
    if (fp > 0.02) {
      const ex = lerp(0, 150, fp)
      const t = (AXIS_Y - y) / FPX
      ctx.save()
      const g = ctx.createLinearGradient(0, y, ex, y + t * ex)
      g.addColorStop(0, 'rgba(255,143,0,0.95)'); g.addColorStop(1, 'rgba(255,143,0,0)')
      rayLine(ctx, [[0, y], [ex, y + t * ex]], { color: '#FF8F00', width: 2, alpha: 0.9 })
      rayLine(ctx, [[0, y], [ex, y - t * ex * 0.15]], { color: '#FF8F00', width: 2, alpha: 0.9 })
      ctx.restore()
    }
  })
  /* 中心光线（过光心不偏折） */
  rayLine(ctx, [[-250, AXIS_Y], [150, AXIS_Y]], { color: '#FF8F00', width: 2, alpha: clamp01(p * 1.4) })
  /* 焦点亮斑 */
  if (fp > 0.3) {
    ctx.save()
    ctx.globalAlpha = clamp01((fp - 0.3) / 0.5)
    const gl = ctx.createRadialGradient(FPX, AXIS_Y, 0, FPX, AXIS_Y, 22)
    gl.addColorStop(0, 'rgba(255,235,150,0.95)'); gl.addColorStop(0.4, 'rgba(255,170,60,0.55)'); gl.addColorStop(1, 'rgba(255,170,60,0)')
    ctx.fillStyle = gl
    ctx.beginPath(); ctx.arc(FPX, AXIS_Y, 22, 0, Math.PI * 2); ctx.fill()
    ctx.restore()
  }
  ctx.restore()
  /* 焦距标注 */
  if (st.dimProg > 0.02) {
    ctx.save()
    ctx.globalAlpha = st.dimProg
    ctx.strokeStyle = NAVY; ctx.lineWidth = 1.8
    const y = AXIS_Y - 40
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(FPX * st.dimProg, y); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(0, y - 5); ctx.lineTo(0, y + 5); ctx.stroke()
    if (st.dimProg > 0.9) { ctx.beginPath(); ctx.moveTo(FPX, y - 5); ctx.lineTo(FPX, y + 5); ctx.stroke() }
    ctx.strokeStyle = 'rgba(57,83,107,0.5)'; ctx.setLineDash([3, 3]); ctx.lineWidth = 1
    ctx.beginPath(); ctx.moveTo(0, AXIS_Y); ctx.lineTo(0, y + 5); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(FPX, AXIS_Y); ctx.lineTo(FPX, y + 5); ctx.stroke()
    ctx.setLineDash([])
    ctx.font = `800 10.5px ${FONT}`
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,0.9)'
    const tx = FPX / 2
    ctx.strokeText('f = 10 cm', tx, y - 12); ctx.fillStyle = NAVY; ctx.fillText('f = 10 cm', tx, y - 12)
    ctx.restore()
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
  ctx.fillText('实验记录（f = 10 cm）', x + 9, y + 13)
  ctx.font = `700 8px ${FONT}`; ctx.fillStyle = '#78909C'; ctx.textAlign = 'center'
  ctx.fillText('u/cm', x + 24, y + 26); ctx.fillText('v/cm', x + 56, y + 26); ctx.fillText('像的性质', x + 106, y + 26)
  if (rows.length === 0) {
    ctx.font = `700 9px ${FONT}`; ctx.fillStyle = '#B0BEC5'
    ctx.fillText('—', x + 24, y + 38); ctx.fillText('—', x + 56, y + 38); ctx.fillText('待测', x + 106, y + 38)
  }
  rows.forEach((r, i) => {
    const ry = y + 38 + i * 12.5
    ctx.font = `800 8.6px ${FONT}`
    ctx.fillStyle = r.hot ? AMBER : '#455A64'; ctx.fillText(String(r.u), x + 24, ry)
    ctx.fillStyle = r.hot ? GREEN : '#455A64'; ctx.fillText(r.v ? String(r.v) : '—', x + 56, ry)
    ctx.fillStyle = r.hot ? '#6A1B9A' : '#37474F'; ctx.font = `800 8px ${FONT}`; ctx.fillText(r.text, x + 106, ry)
  })
  ctx.restore()
}

function summaryText(step, st) {
  if (step === 0) return '平行光经凸透镜会聚于焦点 F，焦点到光心的距离就是焦距 f = 10 cm'
  if (step === 1) return st.sharp
    ? 'u = 30 cm > 2f：光屏上出现倒立、缩小的实像，v = 15 cm（f < v < 2f）→ 照相机'
    : '移动光屏，直到光屏上出现最清晰的像…'
  if (step === 2) return st.sharp
    ? `${st.caseLabel === 'u = 2f' || st.u === 20 ? 'u = 2f：倒立、等大的实像，v = 20 cm' : 'f < u < 2f：倒立、放大的实像，v = 30 cm → 投影仪'}`
    : '移动光屏，直到光屏上出现最清晰的像…'
  return st.mode === 'none'
    ? 'u = f = 10 cm：折射光平行射出，不能会聚成像 → 光屏上没有像'
    : 'u < f：成正立、放大的虚像，像与物同侧，光屏承接不到 → 放大镜'
}

function drawScene(ctx, R, st, step) {
  const W = R.W
  const H = R.H
  ctx.fillStyle = '#F7FAFD'
  ctx.fillRect(0, 0, W, H)
  ctx.save()
  ctx.translate(W / 2, H / 2)

  /* 背景墙与桌面 */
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

  /* 标题与步骤标签 */
  ctx.fillStyle = INK; ctx.font = `800 15px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
  ctx.fillText('凸透镜成像规律 · 实验演示', -300, -177)
  tag(ctx, -300, -166, STEPS[step].name)

  drawRecordCard(ctx, st)
  drawBench(ctx)

  if (step === 0) {
    drawLens(ctx)
    drawFocusStep(ctx, st)
    ctx.save()
    ctx.font = `800 10px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillStyle = '#1565C0'
    ctx.fillText('平行光', 120, AXIS_Y - 42 - 4)
    ctx.restore()
    /* 小箭头指示平行光方向 */
    ctx.save(); ctx.strokeStyle = '#FF8F00'; ctx.fillStyle = '#FF8F00'
    for (const x of [-190, -120]) {
      ctx.beginPath(); ctx.moveTo(x - 12, AXIS_Y - 24); ctx.lineTo(x + 10, AXIS_Y - 24); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(x + 12, AXIS_Y - 24); ctx.lineTo(x + 4, AXIS_Y - 28); ctx.lineTo(x + 4, AXIS_Y - 20); ctx.closePath(); ctx.fill()
    }
    ctx.restore()
  } else if (step === 1) {
    const xo = -30 * CM
    const im = imageOf(30)
    drawCandle(ctx, xo)
    drawLens(ctx)
    drawRays(ctx, st, 30)
    drawScreen(ctx, st.screenX, { mark: st.sharp ? null : 'blur' })
    if (st.sharp) drawCandle(ctx, im.v * CM, { mode: 'real', m: im.m, alpha: 0.95 })
    ctx.save()
    ctx.font = `800 10px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,0.9)'
    ctx.strokeText('u = 30 cm', xo, AXIS_Y - 40); ctx.fillStyle = AMBER; ctx.fillText('u = 30 cm', xo, AXIS_Y - 40)
    if (st.sharp) {
      ctx.strokeText('v = 15 cm', 15 * CM, AXIS_Y - SCREEN_H / 2 - 9); ctx.fillStyle = GREEN; ctx.fillText('v = 15 cm', 15 * CM, AXIS_Y - SCREEN_H / 2 - 9)
    }
    ctx.restore()
  } else if (step === 2) {
    const u = st.u
    const im = imageOf(u)
    const xo = -u * CM
    drawCandle(ctx, xo)
    drawLens(ctx)
    drawRays(ctx, st, u)
    drawScreen(ctx, st.screenX, { mark: st.sharp ? null : 'blur' })
    if (st.sharp) drawCandle(ctx, im.v * CM, { mode: 'real', m: im.m, alpha: 0.95 })
    ctx.save()
    ctx.font = `800 10px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,0.9)'
    const ut = `u = ${u.toFixed(0)} cm`
    ctx.strokeText(ut, xo, AXIS_Y - 40); ctx.fillStyle = AMBER; ctx.fillText(ut, xo, AXIS_Y - 40)
    if (st.sharp) {
      const vt = `v = ${st.v.toFixed(0)} cm`
      ctx.strokeText(vt, im.v * CM, AXIS_Y - SCREEN_H / 2 - 9); ctx.fillStyle = GREEN; ctx.fillText(vt, im.v * CM, AXIS_Y - SCREEN_H / 2 - 9)
    }
    ctx.restore()
    if (st.caseLabel) {
      const ct = st.caseLabel === 'u = 2f' ? 'u = 2f：倒立、等大的实像' : 'f < u < 2f：倒立、放大的实像'
      ctx.save(); ctx.font = `700 9.4px ${FONT}`
      const cw2 = ctx.measureText(ct).width + 26
      ctx.restore()
      chip(ctx, 100, 132, cw2, 22, ct, {
        fill: '#E8F5E9', stroke: '#81C784', color: '#1B5E20', fs: 9.4,
      })
    }
  } else {
    const u = st.u
    const xo = -u * CM
    drawScreen(ctx, st.screenX, { mark: st.mode === 'virtual' || st.mode === 'none' ? null : 'blur' })
    if (st.mode === 'virtual') {
      const im = imageOf(u)
      if (Number.isFinite(im.v) && Number.isFinite(im.m)) drawCandle(ctx, im.v * CM, { mode: 'virtual', m: im.m, alpha: 0.55 })
    }
    drawCandle(ctx, xo)
    drawLens(ctx)
    drawRays(ctx, st, u)
    /* 标注 */
    drawCandleLabel(ctx, xo, `u = ${u.toFixed(0)} cm`, AMBER)
    const topY = AXIS_Y - SCREEN_H / 2 - 9
    if (st.mode === 'virtual') {
      const im = imageOf(u)
      drawOutlinedText(ctx, '虚像（正立、放大）', im.v * CM + 6, AXIS_Y - 6 - im.m * H_TIP - 10, '#6A1B9A', { fs: 10 })
      drawOutlinedText(ctx, '光屏上承接不到', st.screenX, topY, '#C62828', { fs: 9.6 })
    } else if (st.mode === 'none') {
      drawOutlinedText(ctx, '折射光平行射出 · 不成像', 120, topY, '#C62828', { fs: 9.6 })
    }
  }

  /* 底部结论 chip */
  const sum = summaryText(step, st)
  ctx.save(); ctx.font = `800 10.5px ${FONT}`
  const sumW = Math.min(580, ctx.measureText(sum).width + 28)
  ctx.restore()
  chip(ctx, 0, 172, sumW, 24, sum, {
    fill: 'rgba(255,255,255,0.95)', stroke: 'rgba(120,144,156,0.45)', color: '#37474F', fs: 10.5,
  })
  ctx.restore()
}

function drawCandleLabel(ctx, x, text, color) {
  ctx.save()
  ctx.font = `800 10px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,0.9)'
  ctx.strokeText(text, x, AXIS_Y - 42); ctx.fillStyle = color; ctx.fillText(text, x, AXIS_Y - 42)
  ctx.restore()
}

function drawOutlinedText(ctx, text, x, y, color, { fs = 10 } = {}) {
  ctx.save()
  ctx.font = `800 ${fs}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.lineWidth = 3.2; ctx.strokeStyle = 'rgba(255,255,255,0.9)'
  ctx.strokeText(text, x, y); ctx.fillStyle = color; ctx.fillText(text, x, y)
  ctx.restore()
}

const CFG = {
  title: '凸透镜成像规律',
  panelTitle: '🔍 凸透镜成像规律',
  panelSub: '物近像远像变大 · 实像倒立 · 虚像正立',
  badge: '八年级上册',
  steps: STEPS,
  dur: DUR,
  demoState,
  drawScene,
  stateKey: st => `${st.mode}|${Math.round(st.u * 10)}|${st.sharp ? 1 : 0}|${st.rows.length}|${Math.round(st.screenX)}|${Math.round(st.rayProg * 10)}|${Math.round(st.focusProg * 10)}|${Math.round(st.dimProg * 10)}`,
  primaryIdle: [
    '▶ 让平行光经凸透镜会聚',
    '▶ 把蜡烛放在 u > 2f 处，移动光屏找像',
    '▶ 移到 u = 2f，再移到 f < u < 2f',
    '▶ 移到 u = f，再移到 u < f',
  ],
  primaryRun: ['平行光会聚中…', '移动光屏找像中…', '改变物距找像中…', '观察 u = f 与 u < f 中…'],
  footNote: [
    '焦点到光心的距离叫焦距，f = 10 cm',
    'u > 2f：倒立、缩小、实像（f < v < 2f），照相机',
    '物近像远像变大：u 减小，v 增大，实像变大',
    'u = f 不成像；u < f 成正立放大虚像，光屏承接不到',
  ],
  guides: STEP_GUIDE,
  notes: STEP_NOTES,
  conclusions: CONCLUSIONS,
  lesson: LESSON,
  handsOn: HANDS_ON,
  liveItems: (step, st) => {
    if (step === 0) {
      return [
        ['会聚点', '焦点 F', '#1565C0'],
        ['焦距 f', '10 cm', AMBER],
        ['光路', '平行光会聚', '#6A1B9A'],
      ]
    }
    if (step === 1) {
      return [
        ['物距 u', '30 cm (> 2f)', AMBER],
        ['像距 v', st.sharp ? '15 cm' : '调光屏…', GREEN],
        ['像的性质', st.sharp ? '倒立缩小实像' : '—', '#1565C0'],
      ]
    }
    if (step === 2) {
      return [
        ['物距 u', `${st.u.toFixed(0)} cm`, AMBER],
        ['像距 v', `${st.v.toFixed(0)} cm`, GREEN],
        ['像的性质', st.sharp ? ZONE_LABEL[zoneOf(st.u)] : '调光屏…', '#1565C0'],
      ]
    }
    return [
      ['u = f', '不成像', '#C62828'],
      ['u < f', '正立放大虚像', '#6A1B9A'],
      ['应用', '放大镜', GREEN],
    ]
  },
}

export default function ConvexLensImaging() {
  return <OpticsStepDemo cfg={CFG} Lab={NbConvexLensLab} />
}