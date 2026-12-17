import OpticsStepDemo from './OpticsStepDemo'
import NbGlassRefractionLab from './NbGlassRefractionLab'
import { chip } from './brownianRig'
import { N_GLASS, refractAt } from './glassRefractionModel'

/**
 * GlassRefractionScene — 测定玻璃折射率（插针法，高中光学）
 * Tab1 四步演示（620×380 剖面示意，1 cm = 15 px，玻璃砖厚 d = 4 cm，n = 1.50）：
 *   ① 光从空气斜射入玻璃砖上表面 aa′：i = 45° → r = 28.1°（折射光靠近法线）
 *   ② 光从下表面 bb′ 射出：出射角 i′ = 45°，出射光与入射光平行（方向不变、发生侧移）
 *   ③ 插针法：P1、P2 定入射光，P3、P4 定出射光（挡住 P1、P2 的像），连针孔得 O、O′ 与折射光 OO′
 *   ④ 三组数据 sin i / sin r 都是 1.50：n = sin i / sin r（玻璃砖折射率）
 * Tab2 自己动手：NbGlassRefractionLab。
 */

const FONT = '"PingFang SC","Microsoft YaHei",system-ui'
const INK = '#2F2A26'
const RED = '#E53935'
const ORANGE = '#EF6C00'
const GREEN = '#1B7A2F'
const NAVY = '#39536B'
const BLUE = '#1565C0'

const CM = 15
const YA = -8
const YB = YA + 4 * CM /* 52：与 aa′ 相距 d = 4 cm */
const OX1 = -70
const GX_L = -184
const GX_R = 192

const DUR = [2.4, 3.2, 2.8, 2.6]
const STEPS = [
  { short: '① 斜射入玻璃', name: '① 光从空气斜射入玻璃砖：折射角小于入射角' },
  { short: '② 下表面射出', name: '② 从下表面射出：出射光与入射光平行（侧移）' },
  { short: '③ 插针法', name: '③ 插针法：四枚大头针确定入射光与出射光' },
  { short: '④ 求折射率', name: '④ n = sin i / sin r = 1.50' },
]

const STEP_GUIDE = {
  0: [
    '把玻璃砖放在白纸上，让上表面 aa′ 沿纸上的直线。一束光从空气斜射到 aa′ 上的 O 点，i = 45°。',
    '光进入玻璃砖后向法线偏折：折射角 r = 28.1°（r < i）。',
    '折射光线在玻璃砖内部，方向 O → O′，其中 O′ 在下表面 bb′ 上。',
  ],
  1: [
    '光到达下表面 bb′ 的 O′ 点后，从玻璃射回空气，出射角 i′ = 45°，与最开始空气中的入射角相等。',
    '出射光线与入射光线平行（方向没有改变），只是从旁边错开了——这就是侧移。',
    '平行玻璃砖不改变光的传播方向，只使光线发生侧移。',
  ],
  2: [
    '在入射光线上插两枚大头针 P1、P2（间距大一些，约 3 cm）。',
    '透过玻璃砖观察，在出射一侧插 P3，让它挡住 P1、P2 的像；再插 P4，让它挡住 P3 和 P1、P2 的像。',
    '移去玻璃砖和针，连 P1P2 得到入射光线，交 aa′ 于 O；连 P3P4 得到出射光线，交 bb′ 于 O′；连 OO′ 就是玻璃砖内的折射光线。',
  ],
  3: [
    '用量角器分别量出入射角 i 和折射角 r（都是从法线量起），算出 sin i / sin r。',
    '三组数据：30°/19.5° → 1.50；45°/28.1° → 1.50；60°/35.3° → 1.50。',
    'sin i / sin r 是一个定值，等于玻璃砖的折射率：n = sin i / sin r ≈ 1.50。',
  ],
}

const STEP_NOTES = {
  0: ['入射角 i、折射角 r 都是从法线量起的。', '光从空气进入玻璃，折射角小于入射角。', '法线垂直于界面，作图时用虚线。'],
  1: ['平行玻璃砖的出射光与入射光平行：i′ = i。', '方向不变但有侧移，砖越厚、i 越大侧移越大。', '若玻璃砖两界面不平行，出射光方向会改变。'],
  2: ['大头针要竖直插、间距适当大些，减小误差。', '插 P3、P4 时要透过玻璃砖观察，让后面的针挡住前面的针。', '玻璃砖不能平移，也不能用手触摸光学面。'],
  3: ['角度要用准确值算正弦，再求比值。', '多测几组求平均值，减小偶然误差。', '同种玻璃 n 是定值，与入射角无关。'],
}

const CONCLUSIONS = {
  0: '光从空气斜射入玻璃砖时，折射光线向法线偏折，折射角 r < 入射角 i（i = 45° 时 r = 28.1°）。',
  1: '光从平行玻璃砖的下表面射出时，出射角等于入射角（i′ = i = 45°），出射光与入射光平行，只有侧移。',
  2: '插针法用针孔把入射光线、出射光线“记”在白纸上：P1P2 与 P3P4 分别确定入射光和出射光，OO′ 是玻璃内的折射光线。',
  3: '三组数据：sin 30°/sin 19.5° ≈ sin 45°/sin 28.1° ≈ sin 60°/sin 35.3° ≈ 1.50，n = sin i / sin r 是定值，即玻璃砖的折射率 n ≈ 1.50。',
}

const LESSON = {
  purpose: '学会用插针法测定玻璃砖的折射率，会用大头针确定光路并计算 n = sin i / sin r。',
  principle: '光从空气斜射入平行玻璃砖时，折射角小于入射角，折射定律 n = sin i / sin r；光从下表面射出时出射角等于入射角、出射光与入射光平行。用插针法记下入射光线和出射光线，连接两界面上的入射点与出射点即得玻璃内的折射光线，量出 i、r 即可求 n。',
  apparatus: '长方形玻璃砖（宽 d = 4 cm，长 8 cm，n ≈ 1.50）、白纸（印 aa′ 与 bb′）、大头针 4 枚、量角器、直尺。',
}

const HANDS_ON = {
  task: '点右侧器材台，按顺序把白纸、玻璃砖、大头针、量角器装到左边实验台 → 透过玻璃砖把大头针 P3、P4 拖到出射光线上（P3 挡住 P1、P2 的像，P4 挡住 P3 和像）→ 点「移去玻璃砖」→ 连针孔得入射光线、折射光线、出射光线，用量角器读 i 和 r → 点「记录这一组」→ 点「再做一组」放回玻璃砖、拖动 P1 换一个入射角，共测三组 → 算出 n = sin i / sin r。',
  apparatus: '白纸（30 cm × 20 cm，印有平行界面线 aa′、bb′）；长方形玻璃砖（宽 4 cm、长 8 cm，n = 1.50，透过它能看到大头针的像）；大头针 4 枚（P1、P2 在入射侧，P3、P4 在出射侧）；量角器（0° 线沿法线，量 i 与 r）。',
  tips: '入射角、折射角都从法线量起；P3 要挡住 P1、P2 的像，P4 要挡住 P3 和像；移去玻璃砖后才能连线；n = sin i / sin r，多测几组取平均。',
}

const clamp01 = v => Math.max(0, Math.min(1, v))

function demoState(step, t, run) {
  const dur = DUR[step]
  const done = run && t >= dur
  const running = run && t < dur
  const tt = run ? t : dur
  const st = { done, running, step, i: 45, r: 0, prog: 1, arcAlpha: 1, rows: [], chipText: '', showPins: false, showRatio: false }
  if (step === 0) {
    st.i = 45
    st.prog = clamp01(tt / 1.3)
    st.arcAlpha = clamp01((tt - 1.0) / 0.6)
    st.rows = []
  } else if (step === 1) {
    st.i = 45
    st.prog = clamp01(tt / 2.0)
    st.arcAlpha = clamp01((tt - 1.6) / 0.5)
    st.rows = []
    st.chipText = tt >= 2.3 ? '出射光与入射光平行：方向不变，只发生侧移' : ''
  } else if (step === 2) {
    st.i = 45
    st.prog = 1
    st.arcAlpha = clamp01(tt / 0.8)
    st.showPins = tt >= 0.6
    st.rows = []
    st.chipText = tt >= 1.4 ? 'P3 挡住 P1、P2 的像；P4 挡住 P3 和像' : ''
  } else {
    st.i = 45
    st.prog = 1
    st.arcAlpha = 1
    st.showRatio = true
    st.rows = [
      ...(tt >= 0.5 ? [{ i: 30, r: 19.5, ratio: 1.5, hot: true }] : []),
      ...(tt >= 1.1 ? [{ i: 45, r: 28.1, ratio: 1.5, hot: true }] : []),
      ...(tt >= 1.7 ? [{ i: 60, r: 35.3, ratio: 1.5, hot: true }] : []),
    ]
    st.chipText = tt >= 1.8 ? 'sin i / sin r = 1.50（三组一样）→ 玻璃的折射率 n ≈ 1.50' : ''
  }
  const o = refractAt(st.i, N_GLASS)
  st.r = o.r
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

function drawRay(ctx, p1, p2, color, { prog = 1, width = 2.8, alpha = 1 } = {}) {
  if (prog <= 0.01 || alpha <= 0.02) return
  const x2 = lerp(p1.x, p2.x, prog)
  const y2 = lerp(p1.y, p2.y, prog)
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.lineCap = 'round'
  ctx.strokeStyle = color; ctx.lineWidth = width
  ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(x2, y2); ctx.stroke()
  if (prog >= 0.6) {
    const ang = Math.atan2(p2.y - p1.y, p2.x - p1.x)
    const ax = lerp(p1.x, x2, 0.62)
    const ay = lerp(p1.y, y2, 0.62)
    ctx.save()
    ctx.translate(ax, ay); ctx.rotate(ang)
    ctx.beginPath()
    ctx.moveTo(10, 0); ctx.lineTo(-5.5, -5.6); ctx.lineTo(-2.2, 0); ctx.lineTo(-5.5, 5.6); ctx.closePath()
    ctx.fillStyle = color; ctx.fill()
    ctx.restore()
  }
  ctx.restore()
}

function lerp(a, b, t) {
  return a + (b - a) * t
}

function drawPin(ctx, p, label, lx, ly, color = '#37474F') {
  ctx.save()
  ctx.beginPath(); ctx.arc(p.x + 1.2, p.y + 1.6, 5.4, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(30,45,60,0.22)'; ctx.fill()
  ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, Math.PI * 2)
  ctx.fillStyle = '#FFFFFF'; ctx.fill()
  ctx.strokeStyle = '#263238'; ctx.lineWidth = 1.8; ctx.stroke()
  ctx.beginPath(); ctx.arc(p.x, p.y, 1.8, 0, Math.PI * 2)
  ctx.fillStyle = '#263238'; ctx.fill()
  ctx.restore()
  outlined(ctx, label, lx, ly, color, 9.8)
}

function drawRecordCard(ctx, st) {
  const x = 132
  const y = -180
  const w = 172
  const rows = st.rows
  const h = 27 + Math.max(1, rows.length) * 13 + 8
  ctx.save()
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 9)
  ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.fill()
  ctx.strokeStyle = 'rgba(144,164,174,0.55)'; ctx.lineWidth = 1.1; ctx.stroke()
  ctx.fillStyle = '#455A64'; ctx.font = `800 9.3px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
  ctx.fillText('实验记录（n = sin i / sin r）', x + 10, y + 13.5)
  ctx.font = `700 7.6px ${FONT}`; ctx.fillStyle = '#78909C'; ctx.textAlign = 'center'
  ctx.fillText('i', x + 34, y + 27); ctx.fillText('r', x + 82, y + 27); ctx.fillText('n = sin i / sin r', x + 130, y + 27)
  if (rows.length === 0) {
    ctx.font = `700 9px ${FONT}`; ctx.fillStyle = '#B0BEC5'
    ctx.fillText('—', x + 34, y + 40); ctx.fillText('—', x + 82, y + 40); ctx.fillText('待测', x + 130, y + 40)
  }
  rows.forEach((r, idx) => {
    const ry = y + 40 + idx * 13
    ctx.font = `800 8.8px ${FONT}`
    ctx.fillStyle = r.hot ? ORANGE : '#455A64'; ctx.fillText(`${r.i}°`, x + 34, ry)
    ctx.fillStyle = r.hot ? GREEN : '#455A64'; ctx.fillText(`${r.r.toFixed(1)}°`, x + 82, ry)
    ctx.fillStyle = r.hot ? '#2E7D32' : '#607D8B'; ctx.fillText(r.ratio.toFixed(2), x + 130, ry)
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
  bg.addColorStop(0, '#FAFCFE'); bg.addColorStop(1, '#EDF3F8')
  ctx.fillStyle = bg; ctx.fillRect(lx, top, rx - lx, bot - top)
  /* 上下空气区的界面参考线 */
  ctx.fillStyle = '#E8F1F7'
  ctx.fillRect(GX_L, YA, GX_R - GX_L, YB - YA)
  ctx.strokeStyle = 'rgba(46,111,146,0.45)'; ctx.lineWidth = 1.2
  ctx.beginPath(); ctx.moveTo(lx + 6, YA); ctx.lineTo(rx - 6, YA); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(lx + 6, YB); ctx.lineTo(rx - 6, YB); ctx.stroke()

  /* 玻璃砖体 */
  const gg = ctx.createLinearGradient(0, YA, 0, YB)
  gg.addColorStop(0, 'rgba(176,222,242,0.62)'); gg.addColorStop(0.5, 'rgba(150,208,236,0.42)'); gg.addColorStop(1, 'rgba(120,190,224,0.58)')
  ctx.fillStyle = gg
  ctx.beginPath(); ctx.roundRect(GX_L, YA, GX_R - GX_L, YB - YA, 4); ctx.fill()
  ctx.strokeStyle = '#2B7CA6'; ctx.lineWidth = 2; ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.4
  ctx.beginPath(); ctx.moveTo(GX_L + 4, YA + 3.2); ctx.lineTo(GX_R - 4, YA + 3.2); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(GX_L + 4, YB - 3.2); ctx.lineTo(GX_R - 4, YB - 3.2); ctx.stroke()

  /* 界面线标注 & 介质标注 */
  outlined(ctx, 'aa′', GX_R + 4, YA, '#1565C0', 10, 'left')
  outlined(ctx, 'bb′', GX_R + 4, YB, '#1565C0', 10, 'left')
  outlined(ctx, '空气', -298, YA - 22, '#546E7A', 9.6, 'left')
  outlined(ctx, '玻璃砖 n = 1.50', -180, YA + 49, '#0D47A1', 9.4, 'left')
  outlined(ctx, '空气', -298, YB + 22, '#546E7A', 9.6, 'left')
  /* 厚度 d 标注（砖内右侧） */
  ctx.save()
  ctx.strokeStyle = NAVY; ctx.lineWidth = 1.4
  const dx = 168
  ctx.beginPath(); ctx.moveTo(dx, YA + 4); ctx.lineTo(dx, YB - 4); ctx.stroke()
  for (const yy of [YA + 4, YB - 4]) { ctx.beginPath(); ctx.moveTo(dx - 4, yy); ctx.lineTo(dx + 4, yy); ctx.stroke() }
  ctx.restore()
  outlined(ctx, 'd', dx - 8, (YA + YB) / 2, NAVY, 9.6, 'right')

  /* 标题 + 记录卡 */
  ctx.fillStyle = INK; ctx.font = `800 15px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
  ctx.fillText('测定玻璃折射率（插针法）· 实验演示', -300, -177)
  tag(ctx, -300, -166, STEPS[step].name)
  drawRecordCard(ctx, st)

  /* 光路几何 */
  const iRad = (st.i * Math.PI) / 180
  const rRad = (st.r * Math.PI) / 180
  const O = { x: OX1, y: YA }
  const O2 = { x: OX1 + (YB - YA) * Math.tan(rRad), y: YB }
  const A = { x: O.x - 128 * Math.sin(iRad), y: O.y - 128 * Math.cos(iRad) }
  const B = { x: O2.x + 118 * Math.sin(iRad), y: O2.y + 118 * Math.cos(iRad) }
  const E = { x: O.x + 152 * Math.sin(iRad), y: O.y + 152 * Math.cos(iRad) }

  /* 法线（虚线） */
  ctx.save()
  ctx.strokeStyle = '#546E7A'; ctx.lineWidth = 1.3; ctx.setLineDash([6, 5])
  ctx.beginPath(); ctx.moveTo(O.x, O.y - 92); ctx.lineTo(O.x, O.y + 78); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(O2.x, O2.y - 34); ctx.lineTo(O2.x, O2.y + 76); ctx.stroke()
  ctx.restore()
  outlined(ctx, '法线', O.x + 7, O.y - 84, '#455A64', 9.2, 'left')

  const prog = st.prog
  const pIn = clamp01(prog / 0.4)
  const pMid = clamp01((prog - 0.35) / 0.3)
  const pOut = clamp01((prog - 0.6) / 0.35)

  if (step === 1 || step === 3) {
    /* 原方向延长线（虚线），用来对比侧移 */
    ctx.save()
    ctx.strokeStyle = '#90A4AE'; ctx.lineWidth = 1.4; ctx.setLineDash([5, 4])
    ctx.beginPath(); ctx.moveTo(O.x, O.y); ctx.lineTo(E.x, E.y); ctx.stroke()
    ctx.restore()
  }
  if (step === 1 && st.arcAlpha > 0.4 && pOut > 0.9) {
    /* 侧移标注：比较虚线与出射光的横向错位 */
    const yy = YB + 30
    const xd = O.x + (yy - O.y) * Math.tan(iRad)
    const xe = O2.x + (yy - O2.y) * Math.tan(iRad)
    ctx.save()
    ctx.globalAlpha = clamp01((st.arcAlpha - 0.4) / 0.6)
    ctx.strokeStyle = '#6A1B9A'; ctx.lineWidth = 1.5
    ctx.beginPath(); ctx.moveTo(xd, yy); ctx.lineTo(xe, yy); ctx.stroke()
    for (const [x, s] of [[xd, -1], [xe, 1]]) {
      ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + s * 6, yy - 3.4); ctx.lineTo(x + s * 6, yy + 3.4); ctx.closePath(); ctx.fillStyle = '#6A1B9A'; ctx.fill()
    }
    ctx.restore()
    outlined(ctx, '侧移', (xd + xe) / 2, yy - 14, '#6A1B9A', 9.4)
  }

  /* 光线：入射（红）→ 玻璃内折射（橙）→ 出射（红） */
  drawRay(ctx, A, O, RED, { prog: pIn })
  drawRay(ctx, O, O2, ORANGE, { prog: pMid })
  if (step >= 1) drawRay(ctx, O2, B, RED, { prog: pOut })

  /* 入射点 O / O′ */
  ctx.fillStyle = '#1B2A36'
  ctx.beginPath(); ctx.arc(O.x, O.y, 3.1, 0, Math.PI * 2); ctx.fill()
  outlined(ctx, 'O', O.x - 11, O.y + 11, '#263238', 9.6, 'center')
  if (step >= 1 && pMid >= 1) {
    ctx.beginPath(); ctx.arc(O2.x, O2.y, 3.1, 0, Math.PI * 2); ctx.fill()
    outlined(ctx, 'O′', O2.x + 13, O2.y + 11, '#263238', 9.6, 'center')
  }

  /* 角度弧与标注 */
  const aa = st.arcAlpha
  if (aa > 0.02) {
    ctx.save()
    ctx.globalAlpha = aa
    ctx.strokeStyle = RED; ctx.lineWidth = 1.7
    ctx.beginPath(); ctx.arc(O.x, O.y, 42, -Math.PI / 2 - iRad, -Math.PI / 2, false); ctx.stroke()
    if (pMid > 0.3) {
      ctx.strokeStyle = GREEN; ctx.lineWidth = 1.7
      ctx.beginPath(); ctx.arc(O.x, O.y, 42, Math.PI / 2 - rRad, Math.PI / 2, false); ctx.stroke()
    }
    if (step >= 1 && pOut > 0.3) {
      ctx.strokeStyle = RED; ctx.lineWidth = 1.7
      ctx.beginPath(); ctx.arc(O2.x, O2.y, 38, Math.PI / 2 - iRad, Math.PI / 2, false); ctx.stroke()
    }
    ctx.restore()
    const im = iRad / 2
    outlined(ctx, `i = ${st.i.toFixed(0)}°`, O.x - 58 * Math.sin(im), O.y - 58 * Math.cos(im), '#C62828', 10.2)
    if (pMid > 0.3) {
      /* r 标注放在法线左侧、玻璃砖内部，避免压住 bb′ 和 O′ */
      outlined(ctx, `r = ${st.r.toFixed(1)}°`, O.x - 12, O.y + 22, GREEN, 10.2, 'right')
    }
    if (step >= 1 && pOut > 0.3) {
      /* i′ 标注放在法线左侧、bb′ 下方，避开 P4 大头针 */
      outlined(ctx, `i′ = ${st.i.toFixed(0)}°`, O2.x - 10, O2.y + 30, '#C62828', 10.2, 'right')
    }
  }

  /* 大头针 */
  if (st.showPins) {
    const p1 = { x: O.x - 92 * Math.sin(iRad), y: O.y - 92 * Math.cos(iRad) }
    const p2 = { x: O.x - 54 * Math.sin(iRad), y: O.y - 54 * Math.cos(iRad) }
    const p3 = { x: O2.x + 34 * Math.sin(iRad), y: O2.y + 34 * Math.cos(iRad) }
    const p4 = { x: O2.x + 78 * Math.sin(iRad), y: O2.y + 78 * Math.cos(iRad) }
    drawPin(ctx, p1, 'P1', p1.x - 14, p1.y - 4, '#B71C1C')
    drawPin(ctx, p2, 'P2', p2.x - 14, p2.y - 4, '#B71C1C')
    drawPin(ctx, p3, 'P3', p3.x + 15, p3.y + 2, '#0D47A1')
    drawPin(ctx, p4, 'P4', p4.x + 15, p4.y + 2, '#0D47A1')
  }

  /* chips */
  if (st.chipText) {
    const green = step >= 1
    ctx.save(); ctx.font = `800 10px ${FONT}`
    const cw = Math.min(340, ctx.measureText(st.chipText).width + 30)
    ctx.restore()
    chip(ctx, 100, -76, cw, 24, st.chipText, {
      fill: green ? '#E8F5E9' : '#FFF8E7',
      stroke: green ? '#81C784' : '#FFCC80',
      color: green ? '#1B5E20' : '#8A5A00',
      fs: 10,
    })
  }
  if (step === 3 && st.rows.length >= 3) {
    const t3 = 'n = sin i / sin r = 1.50（玻璃砖的折射率）'
    ctx.save(); ctx.font = `800 10px ${FONT}`
    const cw = ctx.measureText(t3).width + 30
    ctx.restore()
    chip(ctx, 100, -46, cw, 24, t3, { fill: '#E3F2FD', stroke: '#90CAF9', color: '#0D47A1', fs: 10 })
  }

  /* 底部结论条 */
  let sum = ''
  if (step === 0) sum = '光从空气斜射入玻璃砖：折射光线靠近法线，r < i（45° → 28.1°）'
  else if (step === 1) sum = '平行玻璃砖：出射角 i′ = 入射角 i，出射光与入射光平行，只发生侧移'
  else if (step === 2) sum = '插针法：P1P2 定入射光，P3P4 定出射光，OO′ 就是玻璃内的折射光线'
  else sum = 'n = sin i / sin r = 1.50 是定值 —— 玻璃砖的折射率'
  ctx.save(); ctx.font = `800 10.5px ${FONT}`
  const sumW = Math.min(592, ctx.measureText(sum).width + 28)
  ctx.restore()
  chip(ctx, 0, 174, sumW, 26, sum, {
    fill: 'rgba(255,255,255,0.96)', stroke: 'rgba(120,144,156,0.45)', color: '#37474F', fs: 10.5,
  })
  ctx.restore()
}

const CFG = {
  title: '测定玻璃折射率',
  panelTitle: '🔍 测定玻璃折射率（插针法）',
  panelSub: '四枚大头针定光路 · n = sin i / sin r ≈ 1.50',
  badge: '高中物理',
  steps: STEPS,
  dur: DUR,
  demoState,
  drawScene,
  stateKey: st => `${Math.round(st.i * 10)}|${Math.round(st.prog * 10)}|${Math.round(st.arcAlpha * 10)}|${st.showPins ? 1 : 0}|${st.rows.length}`,
  primaryIdle: [
    '▶ 让光斜射入玻璃砖（i = 45°）',
    '▶ 看光从下表面射出（i′ = 45°）',
    '▶ 用插针法确定入射光和出射光',
    '▶ 算三组 sin i / sin r',
  ],
  primaryRun: ['光斜射入玻璃砖中…', '光从下表面射出中…', '插针确定光路中…', '计算 sin i / sin r 中…'],
  footNote: [
    '折射角 r = 28.1° < i = 45°',
    '出射光与入射光平行（侧移）',
    '四枚大头针确定光路',
    'n = sin i / sin r ≈ 1.50',
  ],
  guides: STEP_GUIDE,
  notes: STEP_NOTES,
  conclusions: CONCLUSIONS,
  lesson: LESSON,
  handsOn: HANDS_ON,
  liveItems: (step, st) => {
    if (step === 0) {
      return [
        ['入射角 i', '45°', '#C62828'],
        ['折射角 r', `${st.arcAlpha > 0.3 ? st.r.toFixed(1) : '…'}°`, GREEN],
        ['关系', 'r < i', BLUE],
      ]
    }
    if (step === 1) {
      return [
        ['出射角 i′', '45°', '#C62828'],
        ['与入射光', '平行', GREEN],
        ['现象', '侧移', '#6A1B9A'],
      ]
    }
    if (step === 2) {
      return [
        ['入射侧', 'P1 P2', '#C62828'],
        ['出射侧', 'P3 P4', '#1565C0'],
        ['折射光', 'O → O′', ORANGE],
      ]
    }
    return [
      ['sin i / sin r', '1.50', '#2E7D32'],
      ['折射率 n', '1.50', NAVY],
      ['规律', '比值是定值', BLUE],
    ]
  },
}

export default function GlassRefractionScene() {
  return <OpticsStepDemo cfg={CFG} Lab={NbGlassRefractionLab} />
}