import OpticsStepDemo from './OpticsStepDemo'
import NbRefractionLawLab from './NbRefractionLawLab'
import { chip } from './brownianRig'
import { N_GLASS, refract } from './refractionLawModel'

/**
 * RefractionLawScene — 光的折射定律（人教版八年级上册 第四章第 4 节）
 * Tab1 四步演示（620×380，1 cm 不在图上标尺；空气在上、玻璃 n = 1.50 在下）：
 *   ① i = 45° 斜射入玻璃：折射光线靠近法线（r = 28.1° < i），入射光、折射光分居法线两侧
 *   ② 增大入射角 20° → 40° → 60°：折射角 13.2° → 25.4° → 35.3° 也增大
 *   ③ 垂直入射 i = 0°：r = 0°，光沿原方向传播，方向不改变
 *   ④ sin i / sin r 三组都是 1.50：n = sin i / sin r 是定值（玻璃折射率）
 * Tab2 自己动手：NbRefractionLawLab。
 */

const FONT = '"PingFang SC","Microsoft YaHei",system-ui'
const INK = '#2F2A26'
const RED = '#E53935'
const ORANGE = '#EF6C00'
const GREEN = '#1B7A2F'
const NAVY = '#39536B'
const BLUE = '#1565C0'

const OX = 0
const OY = 26
const RAY_IN = 132
const RAY_OUT = 120
const ARC_R = 46
const LBL_R = 68

const DUR = [2.6, 3.8, 2.6, 3.2]
const STEPS = [
  { short: '① 斜射入玻璃', name: '① 光从空气斜射入玻璃：折射光线靠近法线' },
  { short: '② 入射角增大', name: '② 入射角增大，折射角也增大' },
  { short: '③ 垂直入射', name: '③ 垂直入射：传播方向不改变' },
  { short: '④ 比值不变', name: '④ sin i / sin r 是定值 = 玻璃的折射率' },
]

const STEP_GUIDE = {
  0: [
    '让激光从空气斜射到空气与玻璃的分界面上（入射点 O），入射角 i = 45°。',
    '观察折射光线：它进入玻璃后向法线偏折（靠近法线），且与入射光线分居法线两侧。',
    '读出折射角 r = 28.1°：r < i，空气中的角大；入射光线、折射光线和法线在同一平面内。',
  ],
  1: [
    '把入射角调到 20°，读出折射角 r = 13.2°。',
    '增大入射角到 40°，折射角 r = 25.4°；再到 60°，折射角 r = 35.3°。',
    '结论：光从空气斜射入玻璃，入射角增大时，折射角也增大，但折射角始终小于入射角。',
  ],
  2: [
    '让激光沿法线方向垂直射到界面（i = 0°）。',
    '光进入玻璃后仍沿法线方向传播，r = 0°：传播方向不改变。',
    '注意：垂直入射时速度变慢、进入玻璃后偏折为零，不是“不发生折射”。',
  ],
  3: [
    '对三组数据分别计算 sin i / sin r：sin 20°/sin 13.2° ≈ 1.50，sin 40°/sin 25.4° ≈ 1.50，sin 60°/sin 35.3° ≈ 1.50。',
    '比值是一个定值，与入射角大小无关，等于玻璃的折射率 n = 1.50。',
    '光从玻璃斜射入空气时，折射角大于入射角（空气中的角大），且光路可逆。',
  ],
}

const STEP_NOTES = {
  0: ['激光不要直射眼睛。', '入射角、折射角都是从法线量起的角，不是与界面的夹角。', '光从空气斜射入玻璃，折射角小于入射角。'],
  1: ['入射角增大时，折射角也增大，但始终 r < i。', '光从空气进入玻璃：折射光线靠近法线。', '读出角度时视线正对刻度。'],
  2: ['垂直入射 i = 0° 时 r = 0°，传播方向不变。', '此时 sin i / sin r 为 0/0，没有意义，不能用这一组算折射率。', '光垂直穿过玻璃砖后仍沿原方向射出。'],
  3: ['sin i / sin r = n 是玻璃的折射率（约 1.50），与入射角无关。', '入射角、折射角都取正弦后再求比值。', '在折射现象中光路可逆。'],
}

const CONCLUSIONS = {
  0: '光从空气斜射入玻璃时，折射光线向法线偏折，折射角小于入射角（空气中的角大），入射光线和折射光线分居法线两侧。',
  1: '入射角增大，折射角也增大，且折射角始终小于入射角。',
  2: '光垂直射到界面时（i = 0°），传播方向不改变（r = 0°）。',
  3: 'sin i / sin r = 1.50 是定值，与入射角无关，即玻璃的折射率 n = sin i / sin r ≈ 1.50；折射现象中光路可逆。',
}

const LESSON = {
  purpose: '探究光从空气斜射入玻璃（水）时，入射角与折射角的关系，归纳光的折射规律。',
  principle: '光从空气斜射入玻璃时，折射光线向法线偏折，折射角小于入射角；入射角增大，折射角也增大；光垂直射到界面时传播方向不改变。入射角的正弦与折射角的正弦之比等于玻璃的折射率：n = sin i / sin r。',
  apparatus: '光的折射演示器（光具盘 Ø30 cm，0° 在法线方向）、半圆形玻璃砖（半径 10 cm，n = 1.50）、激光笔（带开关）。',
}

const HANDS_ON = {
  task: '点右侧器材台，按顺序把底座支架、光具盘、半圆形玻璃砖、激光笔装到左边场景 → 打开激光笔开关 → 沿光具盘边沿拖动激光笔，改变入射角 i，观察折射角 r 怎样变化 → 拖到 0° 看垂直入射 → 记录三组不同入射角（i、r、sin i / sin r）→ 归纳光的折射规律。',
  apparatus: '光的折射演示器：底座支架、光具盘（直径 30 cm，刻度以法线为 0°、界面为 90°）、半圆形玻璃砖（半径 10 cm，平直面水平放在盘心 O，n = 1.50）、激光笔（长约 10 cm，带按钮开关）。',
  tips: '激光不要直射眼睛；入射角和折射角都从法线量起；光从空气斜射入玻璃时折射角小于入射角；垂直入射时传播方向不变（这一组不能用来算 sin i / sin r）。',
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
  const st = { done, running, step, i: 45, r: 0, ratio: null, rayProg: 1, arcAlpha: 1, rows: [], chipText: '', showRatio: false }
  if (step === 0) {
    st.i = 45
    st.rayProg = clamp01(tt / 1.3)
    st.arcAlpha = clamp01((tt - 0.9) / 0.6)
    st.rows = []
  } else if (step === 1) {
    let i = 20
    if (tt >= 2.2) i = lerp(40, 60, ease((tt - 2.2) / 1.0))
    else if (tt >= 1.6) i = 40
    else if (tt >= 0.6) i = lerp(20, 40, ease((tt - 0.6) / 1.0))
    st.i = Math.round(i * 10) / 10
    st.rayProg = clamp01(tt / 0.5)
    st.arcAlpha = 1
    st.rows = [
      ...(tt >= 1.0 ? [{ i: 20, r: 13.2, ratio: 1.5, hot: false }] : []),
      ...(tt >= 2.4 ? [{ i: 40, r: 25.4, ratio: 1.5, hot: true }] : []),
      ...(tt >= 3.4 ? [{ i: 60, r: 35.3, ratio: 1.5, hot: true }] : []),
    ]
    st.chipText = tt >= 3.4 ? '入射角增大 → 折射角也增大（始终 r < i）' : ''
  } else if (step === 2) {
    st.i = 0
    st.rayProg = clamp01(tt / 1.1)
    st.arcAlpha = clamp01((tt - 0.7) / 0.5)
    st.rows = tt >= 1.2 ? [{ i: 0, r: 0, ratio: null }] : []
    st.chipText = tt >= 1.3 ? '垂直入射：i = 0°，r = 0°，传播方向不改变' : ''
  } else {
    let i = 20
    if (tt >= 1.6) i = lerp(40, 60, ease((tt - 1.6) / 1.2))
    else if (tt >= 0.9) i = 40
    else if (tt >= 0.2) i = lerp(20, 40, ease((tt - 0.2) / 0.7))
    st.i = Math.round(i * 10) / 10
    st.rayProg = 1
    st.arcAlpha = 1
    st.showRatio = true
    st.rows = [
      ...(tt >= 0.4 ? [{ i: 20, r: 13.2, ratio: 1.5, hot: true }] : []),
      ...(tt >= 1.5 ? [{ i: 40, r: 25.4, ratio: 1.5, hot: true }] : []),
      ...(tt >= 2.5 ? [{ i: 60, r: 35.3, ratio: 1.5, hot: true }] : []),
    ]
    st.chipText = tt >= 2.6 ? 'sin i / sin r = 1.50（三组一样）' : ''
  }
  const o = refract(st.i, N_GLASS)
  st.r = o.r
  st.ratio = o.ratio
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

/** 光线：带箭头；prog 控制从 p1 画到 p2 的进度 */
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

function drawRecordCard(ctx, st) {
  const x = 158
  const y = -180
  const w = 152
  const rows = st.rows
  const h = 27 + Math.max(1, rows.length) * 13 + 8
  ctx.save()
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 9)
  ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.fill()
  ctx.strokeStyle = 'rgba(144,164,174,0.55)'; ctx.lineWidth = 1.1; ctx.stroke()
  ctx.fillStyle = '#455A64'; ctx.font = `800 9.3px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
  ctx.fillText('实验记录（空气 → 玻璃）', x + 10, y + 13.5)
  ctx.font = `700 8px ${FONT}`; ctx.fillStyle = '#78909C'; ctx.textAlign = 'center'
  ctx.fillText('i', x + 24, y + 27); ctx.fillText('r', x + 62, y + 27); ctx.fillText('sin i / sin r', x + 112, y + 27)
  if (rows.length === 0) {
    ctx.font = `700 9px ${FONT}`; ctx.fillStyle = '#B0BEC5'
    ctx.fillText('—', x + 24, y + 40); ctx.fillText('—', x + 62, y + 40); ctx.fillText('待算', x + 112, y + 40)
  }
  rows.forEach((r, idx) => {
    const ry = y + 40 + idx * 13
    ctx.font = `800 8.8px ${FONT}`
    ctx.fillStyle = r.hot ? ORANGE : '#455A64'; ctx.fillText(`${r.i}°`, x + 24, ry)
    ctx.fillStyle = r.hot ? GREEN : '#455A64'; ctx.fillText(`${r.r.toFixed(1)}°`, x + 62, ry)
    ctx.font = `800 ${r.ratio == null ? 8.4 : 9}px ${FONT}`
    ctx.fillStyle = r.ratio == null ? '#90A4AE' : (r.hot ? '#2E7D32' : '#607D8B')
    ctx.fillText(r.ratio == null ? '—' : r.ratio.toFixed(2), x + 112, ry)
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
  /* 空气（上） */
  const wall = ctx.createLinearGradient(0, top, 0, OY)
  wall.addColorStop(0, '#FAFCFE'); wall.addColorStop(1, '#EEF4F8')
  ctx.fillStyle = wall; ctx.fillRect(lx, top, rx - lx, OY - top)
  /* 玻璃（下） */
  const glass = ctx.createLinearGradient(0, OY, 0, bot)
  glass.addColorStop(0, '#D6EAF4'); glass.addColorStop(1, '#B9D9EA')
  ctx.fillStyle = glass; ctx.fillRect(lx, OY, rx - lx, bot - OY)
  /* 界面 */
  ctx.strokeStyle = '#1E6FA8'; ctx.lineWidth = 2.2
  ctx.beginPath(); ctx.moveTo(lx + 6, OY); ctx.lineTo(rx - 6, OY); ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1
  ctx.beginPath(); ctx.moveTo(lx + 8, OY + 2.2); ctx.lineTo(rx - 8, OY + 2.2); ctx.stroke()

  /* 介质标注 */
  outlined(ctx, '空气 n₁ = 1.00', -298, -108, '#546E7A', 9.6, 'left')
  outlined(ctx, '玻璃 n₂ = 1.50', -298, OY + 20, '#1565C0', 9.8, 'left')

  /* 标题 + 记录卡 */
  ctx.fillStyle = INK; ctx.font = `800 15px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
  ctx.fillText('光的折射定律 · 实验演示', -300, -177)
  tag(ctx, -300, -166, STEPS[step].name)
  drawRecordCard(ctx, st)

  /* 法线 */
  const N_TOP = -112
  const N_BOT = OY + 128
  ctx.save()
  ctx.strokeStyle = '#546E7A'; ctx.lineWidth = 1.4; ctx.setLineDash([6, 5])
  ctx.beginPath(); ctx.moveTo(OX, N_TOP); ctx.lineTo(OX, N_BOT); ctx.stroke()
  ctx.restore()
  outlined(ctx, '法线', OX + 8, N_TOP + 6, '#455A64', 9.6, 'left')

  const iRad = (st.i * Math.PI) / 180
  const rRad = (st.r * Math.PI) / 180
  const A = { x: OX - RAY_IN * Math.sin(iRad), y: OY - RAY_IN * Math.cos(iRad) }
  const B = { x: OX + RAY_OUT * Math.sin(rRad), y: OY + RAY_OUT * Math.cos(rRad) }
  const O = { x: OX, y: OY }
  const pIn = st.rayProg
  const pOut = clamp01((st.rayProg - 0.42) / 0.58)
  /* 入射光（实线）+ 折射光（实线） */
  drawRay(ctx, A, O, RED, { prog: pIn })
  if (step === 0) {
    /* 第①步：从入射光反向延长一小段虚线，突出“偏向法线” */
    if (pOut > 0.35) {
      const ext = 92
      ctx.save()
      ctx.globalAlpha = clamp01((pOut - 0.35) / 0.4) * 0.85
      ctx.strokeStyle = 'rgba(229,57,53,0.55)'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 5])
      ctx.beginPath(); ctx.moveTo(OX, OY); ctx.lineTo(OX + ext * Math.sin(iRad), OY + ext * Math.cos(iRad)); ctx.stroke()
      ctx.restore()
    }
  }
  drawRay(ctx, O, B, ORANGE, { prog: pOut })

  /* 入射点 O */
  ctx.save()
  ctx.fillStyle = '#1B2A36'
  ctx.beginPath(); ctx.arc(OX, OY, 3.2, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
  outlined(ctx, 'O', OX - 10, OY + 11, '#263238', 9.6, 'center')

  /* 角度弧 + 标注（i = 0° 时不画弧） */
  const aa = st.arcAlpha
  if (aa > 0.02 && st.i > 0.5) {
    ctx.save()
    ctx.globalAlpha = aa
    ctx.strokeStyle = RED; ctx.lineWidth = 1.7
    ctx.beginPath(); ctx.arc(OX, OY, ARC_R, -Math.PI / 2 - iRad, -Math.PI / 2, false); ctx.stroke()
    ctx.strokeStyle = GREEN; ctx.lineWidth = 1.7
    ctx.beginPath(); ctx.arc(OX, OY, ARC_R, Math.PI / 2 - rRad, Math.PI / 2, false); ctx.stroke()
    ctx.restore()
    const imid = iRad / 2
    const rmid = rRad / 2
    outlined(ctx, `i = ${st.i.toFixed(0)}°`, OX - LBL_R * Math.sin(imid), OY - LBL_R * Math.cos(imid), '#C62828', 10.5)
    outlined(ctx, `r = ${st.r.toFixed(1)}°`, OX + LBL_R * Math.sin(rmid), OY + LBL_R * Math.cos(rmid), GREEN, 10.5)
  }
  if (step === 0 && st.arcAlpha > 0.6) {
    const t2 = 'r < i：折射光线靠近法线'
    ctx.save(); ctx.font = `700 9.6px ${FONT}`
    const cw = ctx.measureText(t2).width + 28
    ctx.restore()
    chip(ctx, 112, OY - 86, cw, 23, t2, { fill: '#FFF3E0', stroke: '#FFCC80', color: '#AD4E00', fs: 9.6 })
  }
  if (step > 0 && st.i <= 0.5 && st.arcAlpha > 0.3) {
    outlined(ctx, 'i = 0°', OX - 14, OY - 24, '#C62828', 10.5, 'right')
    outlined(ctx, 'r = 0°', OX - 14, OY + 72, GREEN, 10.5, 'right')
  }
  if (st.chipText) {
    ctx.save(); ctx.font = `800 10px ${FONT}`
    const cw = Math.min(290, ctx.measureText(st.chipText).width + 30)
    ctx.restore()
    const cy = step === 3 ? -70 : -66
    chip(ctx, 150, cy, cw, 24, st.chipText, {
      fill: step === 3 ? '#E8F5E9' : '#FFF8E7',
      stroke: step === 3 ? '#81C784' : '#FFCC80',
      color: step === 3 ? '#1B5E20' : '#8A5A00',
      fs: 10,
    })
  }
  if (step === 3 && st.showRatio) {
    const t3 = 'n = sin i / sin r = 1.50（定值）'
    ctx.save(); ctx.font = `800 10px ${FONT}`
    const cw = ctx.measureText(t3).width + 30
    ctx.restore()
    chip(ctx, 150, -42, cw, 24, t3, { fill: '#E3F2FD', stroke: '#90CAF9', color: '#0D47A1', fs: 10 })
  }

  /* 底部结论条 */
  let sum = ''
  if (step === 0) sum = '光从空气斜射入玻璃：折射光线靠近法线，折射角 r < 入射角 i'
  else if (step === 1) sum = '入射角增大 → 折射角也增大；空气中的角总是较大的角'
  else if (step === 2) sum = '垂直入射 i = 0°：r = 0°，光沿原方向传播，方向不改变'
  else sum = 'sin i / sin r = 1.50 不随入射角改变 —— 这就是玻璃的折射率 n'
  ctx.save(); ctx.font = `800 10.5px ${FONT}`
  const sumW = Math.min(592, ctx.measureText(sum).width + 28)
  ctx.restore()
  chip(ctx, 0, 174, sumW, 26, sum, {
    fill: 'rgba(255,255,255,0.96)', stroke: 'rgba(120,144,156,0.45)', color: '#37474F', fs: 10.5,
  })
  ctx.restore()
}

const CFG = {
  title: '光的折射定律',
  panelTitle: '🔍 光的折射定律',
  panelSub: '空气 → 玻璃：折射角小于入射角 · n = sin i / sin r',
  badge: '八年级上册',
  steps: STEPS,
  dur: DUR,
  demoState,
  drawScene,
  stateKey: st => `${Math.round(st.i * 10)}|${Math.round(st.r * 10)}|${Math.round(st.rayProg * 10)}|${Math.round(st.arcAlpha * 10)}|${st.rows.length}`,
  primaryIdle: [
    '▶ 让激光斜射入玻璃（i = 45°）',
    '▶ 增大入射角：20° → 40° → 60°',
    '▶ 让光垂直射到界面（i = 0°）',
    '▶ 算一算 sin i / sin r 比值',
  ],
  primaryRun: ['激光斜射入玻璃中…', '增大入射角中…', '光垂直射入玻璃中…', '计算 sin i / sin r 中…'],
  footNote: [
    '折射角小于入射角（空气中的角大）',
    '入射角增大，折射角也增大',
    '垂直入射：传播方向不改变',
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
        ['规律', '空气中的角大', BLUE],
      ]
    }
    if (step === 1) {
      return [
        ['入射角 i', `${st.i.toFixed(0)}°`, '#C62828'],
        ['折射角 r', `${st.r.toFixed(1)}°`, GREEN],
        ['变化', '同增同减', BLUE],
      ]
    }
    if (step === 2) {
      return [
        ['入射角 i', '0°', '#C62828'],
        ['折射角 r', '0°', GREEN],
        ['传播方向', '不改变', BLUE],
      ]
    }
    return [
      ['sin i / sin r', '1.50', '#2E7D32'],
      ['玻璃折射率 n', '1.50', NAVY],
      ['规律', '比值是定值', BLUE],
    ]
  },
}

export default function RefractionLawScene() {
  return <OpticsStepDemo cfg={CFG} Lab={NbRefractionLawLab} />
}