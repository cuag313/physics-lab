import OpticsStepDemo from './OpticsStepDemo'
import NbTotalInternalReflectionLab from './NbTotalInternalReflectionLab'
import { chip } from './brownianRig'
import { N_GLASS, refractOut, criticalAngle, rad, fmt1 } from './totalInternalReflectionModel'

/**
 * TotalInternalReflectionScene — 光的全反射 / 临界角（人教版高中物理 选择性必修第一册）
 * Tab1 四步演示（620×380）：界面水平 y = OY，玻璃（光密介质）在下、空气（光疏介质）在上，
 * 光从玻璃内部斜射到界面上的 O 点。
 *   ① i = 30° < C：r = 48.6° > i（远离法线、靠近界面），同时还有反射光
 *   ② 增大入射角 30° → 35° → 40°：r = 48.6° → 59.4° → 74.6°，折射光越来越靠近界面、反射光变亮
 *   ③ i 增大到临界角 C ≈ 41.8°：r = 90° 折射光沿界面掠过；再增大到 48° > C：折射光消失，只剩反射光 → 全反射
 *   ④ sin C = 1/n：玻璃 1.50 → 41.8°、水 1.33 → 48.8°、金刚石 2.42 → 24.4°；全反射两个条件
 * Tab2 自己动手：NbTotalInternalReflectionLab（半圆形玻璃砖 + 光具盘 + 激光笔）。
 */

const FONT = '"PingFang SC","Microsoft YaHei",system-ui'
const INK = '#2F2A26'
const RED = '#E53935'
const ORANGE = '#EF6C00'
const GREEN = '#1B7A2F'
const NAVY = '#39536B'
const BLUE = '#1565C0'

const OX = 0
const OY = 10
const RAY_L = 128
const ARC_R = 46
const LBL_R = 68

const DUR = [2.8, 3.6, 3.4, 3.0]
const STEPS = [
  { short: '① 玻璃→空气', name: '① 光从玻璃射入空气：r > i，同时还有反射光' },
  { short: '② 增大入射角', name: '② 增大入射角：折射角越来越大，折射光靠近界面' },
  { short: '③ 临界角与全反射', name: '③ 增大到临界角：折射光消失，发生全反射' },
  { short: '④ sin C = 1/n', name: '④ 临界角 sin C = 1/n 与全反射的条件' },
]

const STEP_GUIDE = {
  0: [
    '让激光从玻璃砖内部斜射到玻璃与空气的分界面上（入射点 O），入射角 i = 30°。',
    '折射光进入空气后远离法线（r > i），折射角 r = 48.6°，折射光更靠近界面；同时界面上还有一束反射光回到玻璃中。',
    '对比光的折射定律：光从玻璃（光密）射入空气（光疏），空气中的角大，所以 r > i。',
  ],
  1: [
    '把入射角从 30° 增大到 35°：折射角从 48.6° 增大到 59.4°。',
    '继续增大到 40°：折射角变成 74.6°，折射光几乎贴着界面走，同时反射光越来越亮。',
    '结论：入射角增大，折射角也增大，但折射光始终在空气中、比入射角大。',
  ],
  2: [
    '继续增大入射角：当 i 增大到 C ≈ 41.8° 时，折射角 r = 90°，折射光沿界面掠过。',
    '再增大到 48°（大于 C）：折射光完全消失，只剩下反射光，而且反射光很亮——这就是全反射。',
    '发生全反射时，反射角等于入射角（反射定律仍然成立）。',
  ],
  3: [
    '临界角 C 满足 sin C = 1/n：玻璃 n = 1.50 → C = 41.8°；水 n = 1.33 → C = 48.8°；金刚石 n = 2.42 → C = 24.4°。',
    '折射率 n 越大，临界角 C 越小，越容易发生全反射。',
    '全反射条件：① 光从光密介质射向光疏介质；② 入射角 ≥ 临界角 C。光导纤维、全反射棱镜、海市蜃楼都与全反射有关。',
  ],
}

const STEP_NOTES = {
  0: ['入射角和折射角都从法线量起。', '光从玻璃射入空气：r > i，折射光靠近界面。', '界面处同时发生折射和反射，只是反射光较弱。'],
  1: ['注意折射光与界面的夹角越来越小。', '反射光随入射角增大而变亮。', '折射光始终不会进入界面以下（不会跑到法线另一侧）。'],
  2: ['折射角 r 不能超过 90°：sin r 要 ≤ 1。', 'i > C 后折射定律算出的 sin r > 1，没有折射光。', '全反射时反射角 = 入射角。'],
  3: ['sin C = 1/n 只适用于光从该介质射向空气（真空）。', '光从空气射入玻璃不会发生全反射。', '钻石的临界角只有 24.4°，所以看起来很闪亮。'],
}

const CONCLUSIONS = {
  0: '光从玻璃射向空气时，折射角大于入射角（r > i），折射光靠近界面；同时界面上还有反射光。',
  1: '入射角增大，折射角也增大，折射光越来越靠近界面，反射光越来越亮。',
  2: '入射角增大到临界角 C 时折射角为 90°；入射角大于 C 时折射光消失，只剩反射光——发生全反射（反射角 = 入射角）。',
  3: '临界角 sin C = 1/n，n 越大 C 越小；全反射条件：光从光密介质射向光疏介质，且入射角 ≥ 临界角 C。',
}

const LESSON = {
  purpose: '观察光从玻璃射向空气时的折射与反射现象，找出临界角，认识全反射的条件和临界角公式。',
  principle: '光从光密介质射向光疏介质时，折射角大于入射角。入射角增大到某一角度 C（临界角）时折射角达到 90°；入射角再增大，折射光消失，光全部反射回原介质，即全反射。临界角 sin C = 1/n。',
  apparatus: '光的全反射演示器（光具盘 Ø30 cm）、半圆形玻璃砖（半径 10 cm，n = 1.50）、激光笔（带开关）。',
}

const HANDS_ON = {
  task: '点右侧器材台，按顺序把底座支架、光具盘、半圆形玻璃砖、激光笔装到左边场景 → 打开激光笔开关 → 沿盘边拖动激光笔改变入射角 i，观察折射光、反射光的强弱变化 → 找到折射光消失时的临界角 → 分别记录「小入射角」「临界角」「全反射」三种情况 → 归纳全反射的条件和临界角 sin C = 1/n。',
  apparatus: '光的全反射演示器：底座支架、光具盘（直径 30 cm，刻度从法线 0° 起）、半圆形玻璃砖（半径 10 cm，n = 1.50，平直面竖直放在盘心 O 左侧、弧面朝右）、激光笔（长约 10 cm，带按钮开关）。',
  tips: '激光不要直射眼睛；实验时光要从玻璃（光密）射向空气（光疏），且从弧面沿半径射入才不会在弧面处偏折；临界角 C ≈ 41.8°（不是整数），拖动激光笔经过 42° 附近会自动吸附到临界角，也可点「调到临界角」按钮直接看 r = 90° 折射光沿界面掠过的临界状态。',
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
    done, running, step, i: 30, r: 48.6, C: criticalAngle(N_GLASS), tir: false, grazing: false,
    rayProg: 1, arcAlpha: 1, chipText: '', showCond: false, card: false,
  }
  if (step === 0) {
    st.i = 30
    st.rayProg = clamp01(tt / 1.3)
    st.arcAlpha = clamp01((tt - 0.9) / 0.6)
    st.chipText = tt >= 1.6 ? 'r > i：折射光远离法线、靠近界面；同时还有反射光' : ''
  } else if (step === 1) {
    let i = 30
    if (tt >= 2.5) i = 40
    else if (tt >= 1.8) i = lerp(35, 40, ease((tt - 1.8) / 0.7))
    else if (tt >= 1.3) i = 35
    else if (tt >= 0.6) i = lerp(30, 35, ease((tt - 0.6) / 0.7))
    st.i = Math.round(i * 100) / 100
    st.rayProg = clamp01(tt / 0.5)
    st.arcAlpha = 1
    st.chipText = tt >= 2.5 ? '入射角增大 → 折射角也增大（越来越靠近界面），反射光变亮' : ''
  } else if (step === 2) {
    const C = criticalAngle(N_GLASS)
    let i
    if (tt < 0.5) i = 38
    else if (tt < 1.3) i = lerp(38, C, ease((tt - 0.5) / 0.8))
    else if (tt < 2.1) i = C
    else if (tt < 2.7) i = lerp(C, 48, ease((tt - 2.1) / 0.6))
    else i = 48
    st.i = Math.round(i * 100) / 100
    st.chipText = tt >= 2.7
      ? 'i > C（48°）：折射光消失，只剩反射光 —— 全反射！'
      : tt >= 1.25
        ? 'i = C ≈ 41.8°：折射角 r = 90°，折射光沿界面掠过'
        : ''
  } else {
    st.i = 45
    st.arcAlpha = 1
    st.card = true
    st.showCond = true
    st.chipText = 'sin C = 1 / n：n 越大，临界角 C 越小'
  }
  const o = refractOut(st.i, N_GLASS)
  st.C = o.C
  st.tir = o.tir
  st.grazing = o.grazing
  st.r = o.r == null ? 90 : o.r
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
function drawRay(ctx, p1, p2, color, { prog = 1, width = 2.8, alpha = 1, arrowAt = 0.62 } = {}) {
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
    const ax = lerp(p1.x, x2, arrowAt)
    const ay = lerp(p1.y, y2, arrowAt)
    ctx.save()
    ctx.translate(ax, ay); ctx.rotate(ang)
    ctx.beginPath()
    ctx.moveTo(10, 0); ctx.lineTo(-5.5, -5.6); ctx.lineTo(-2.2, 0); ctx.lineTo(-5.5, 5.6); ctx.closePath()
    ctx.fillStyle = color; ctx.fill()
    ctx.restore()
  }
  ctx.restore()
}

/** 临界角表（第④步右上角）：介质 / n / 临界角 C */
function drawCard(ctx) {
  const x = 138
  const y = -180
  const w = 168
  const rows = [
    { name: '玻璃', nv: 1.5, C: fmt1(criticalAngle(1.5)) },
    { name: '水', nv: 1.33, C: fmt1(criticalAngle(1.33)) },
    { name: '金刚石', nv: 2.42, C: fmt1(criticalAngle(2.42)) },
  ]
  const h = 27 + 12 + rows.length * 14 + 7
  ctx.save()
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 9)
  ctx.fillStyle = 'rgba(255,255,255,0.96)'; ctx.fill()
  ctx.strokeStyle = 'rgba(144,164,174,0.55)'; ctx.lineWidth = 1.1; ctx.stroke()
  ctx.fillStyle = '#455A64'; ctx.font = `800 9.3px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
  ctx.fillText('临界角  sin C = 1 / n', x + 10, y + 13.5)
  ctx.font = `700 8px ${FONT}`; ctx.fillStyle = '#78909C'; ctx.textAlign = 'center'
  ctx.fillText('介质', x + 30, y + 30); ctx.fillText('n', x + 82, y + 30); ctx.fillText('临界角 C', x + 130, y + 30)
  ctx.strokeStyle = 'rgba(144,164,174,0.4)'; ctx.lineWidth = 0.8
  ctx.beginPath(); ctx.moveTo(x + 8, y + 37); ctx.lineTo(x + w - 8, y + 37); ctx.stroke()
  rows.forEach((r, idx) => {
    const ry = y + 47 + idx * 14
    ctx.font = `800 8.8px ${FONT}`
    ctx.fillStyle = '#455A64'; ctx.fillText(r.name, x + 30, ry)
    ctx.fillStyle = '#546E7A'; ctx.fillText(r.nv.toFixed(2), x + 82, ry)
    ctx.fillStyle = '#2E7D32'; ctx.fillText(`${r.C.toFixed(1)}°`, x + 130, ry)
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
  /* 空气（上，光疏介质） */
  const wall = ctx.createLinearGradient(0, top, 0, OY)
  wall.addColorStop(0, '#FAFCFE'); wall.addColorStop(1, '#EEF4F8')
  ctx.fillStyle = wall; ctx.fillRect(lx, top, rx - lx, OY - top)
  /* 玻璃（下，光密介质） */
  const glass = ctx.createLinearGradient(0, OY, 0, bot)
  glass.addColorStop(0, '#D6EAF4'); glass.addColorStop(1, '#B9D9EA')
  ctx.fillStyle = glass; ctx.fillRect(lx, OY, rx - lx, bot - OY)
  /* 界面 */
  ctx.strokeStyle = '#1E6FA8'; ctx.lineWidth = 2.2
  ctx.beginPath(); ctx.moveTo(lx + 6, OY); ctx.lineTo(rx - 6, OY); ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1
  ctx.beginPath(); ctx.moveTo(lx + 8, OY + 2.2); ctx.lineTo(rx - 8, OY + 2.2); ctx.stroke()

  /* 介质标注 */
  outlined(ctx, '空气 n = 1.00（光疏介质）', lx + 14, OY - 17, '#546E7A', 9.6, 'left')
  outlined(ctx, '玻璃 n = 1.50（光密介质）', lx + 14, OY + 22, '#1565C0', 9.8, 'left')

  /* 标题 + 步骤标签 */
  ctx.fillStyle = INK; ctx.font = `800 15px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
  ctx.fillText('光的全反射 · 实验演示', -300, -177)
  tag(ctx, -300, -166, STEPS[step].name)
  if (st.card) drawCard(ctx)

  /* 法线 */
  const N_TOP = OY - 118
  const N_BOT = OY + 136
  ctx.save()
  ctx.strokeStyle = '#546E7A'; ctx.lineWidth = 1.4; ctx.setLineDash([6, 5])
  ctx.beginPath(); ctx.moveTo(OX, N_TOP); ctx.lineTo(OX, N_BOT); ctx.stroke()
  ctx.restore()
  outlined(ctx, '法线', OX + 8, N_TOP + 14, '#455A64', 9.6, 'left')

  const O = { x: OX, y: OY }
  const iRad = rad(st.i)
  const rRad = rad(st.r)
  const A = { x: OX - RAY_L * Math.sin(iRad), y: OY + RAY_L * Math.cos(iRad) }
  const Bref = { x: OX + RAY_L * Math.sin(iRad), y: OY + RAY_L * Math.cos(iRad) }
  const pIn = st.rayProg
  const pOut = clamp01((st.rayProg - 0.42) / 0.58)

  /* 入射光（红，从玻璃内部射向 O） */
  drawRay(ctx, A, O, RED, { prog: pIn, width: 3 })

  /* 反射光（橙，回到玻璃中；i ≥ C 全反射 / 恰在临界角时反射光接近最强） */
  if (pIn > 0.55) {
    const strong = (st.tir || st.grazing) && step >= 2
    drawRay(ctx, O, Bref, strong ? '#E65100' : ORANGE, {
      prog: clamp01((pIn - 0.55) / 0.45),
      width: strong ? 3.2 : 2.2,
      alpha: st.tir || st.grazing ? 1 : 0.62,
    })
  }

  /* 折射光（绿，进入空气） */
  if (!st.tir) {
    if (st.grazing) {
      const G = { x: OX + RAY_L, y: OY }
      drawRay(ctx, O, G, '#2E7D32', { prog: pOut, width: 3, alpha: 0.95 })
      outlined(ctx, 'r = 90°（沿界面）', OX + 78, OY - 15, GREEN, 10, 'center')
    } else {
      const B = { x: OX + RAY_L * Math.sin(rRad), y: OY - RAY_L * Math.cos(rRad) }
      drawRay(ctx, O, B, '#2E7D32', { prog: pOut, width: 3 })
    }
  }

  /* 入射点 O */
  ctx.save()
  ctx.fillStyle = '#1B2A36'
  ctx.beginPath(); ctx.arc(OX, OY, 3.2, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
  outlined(ctx, 'O', OX - 11, OY - 10, '#263238', 9.6, 'center')

  /* 角度弧与标注 */
  const aa = st.arcAlpha
  if (aa > 0.02 && st.i > 0.5) {
    ctx.save()
    ctx.globalAlpha = aa
    /* 入射角 i：从向下法线到入射光（玻璃内） */
    ctx.strokeStyle = RED; ctx.lineWidth = 1.7
    ctx.beginPath(); ctx.arc(OX, OY, ARC_R, Math.PI / 2, Math.PI / 2 + iRad, false); ctx.stroke()
    /* 反射角 i′：从向下法线到反射光（玻璃内） */
    ctx.strokeStyle = ORANGE; ctx.lineWidth = 1.5
    ctx.beginPath(); ctx.arc(OX, OY, ARC_R - 12, Math.PI / 2 - iRad, Math.PI / 2, false); ctx.stroke()
    /* 折射角 r：从向上法线到折射光（空气中） */
    if (!st.tir && !st.grazing) {
      ctx.strokeStyle = GREEN; ctx.lineWidth = 1.7
      ctx.beginPath(); ctx.arc(OX, OY, ARC_R, -Math.PI / 2, -Math.PI / 2 + rRad, false); ctx.stroke()
    }
    ctx.restore()
    const imid = iRad / 2
    outlined(ctx, `i = ${st.i.toFixed(1)}°`, OX - LBL_R * Math.sin(imid), OY + LBL_R * Math.cos(imid), '#C62828', 10.4)
    outlined(ctx, 'i′', OX + 44 * Math.sin(imid), OY + 44 * Math.cos(imid), '#D84315', 9.6)
    if (!st.tir && !st.grazing) {
      const rmid = rRad / 2
      outlined(ctx, `r = ${st.r.toFixed(1)}°`, OX + LBL_R * Math.sin(rmid), OY - LBL_R * Math.cos(rmid), GREEN, 10.4)
    }
  }

  /* 提示 chip */
  if (st.chipText) {
    const cx = step === 3 ? -158 : 30
    const cy = step === 3 ? -124 : -116
    ctx.save(); ctx.font = `800 10px ${FONT}`
    const cw = Math.min(300, ctx.measureText(st.chipText).width + 30)
    ctx.restore()
    chip(ctx, cx, cy, cw, 24, st.chipText, {
      fill: step === 3 ? '#E8F5E9' : '#FFF8E7',
      stroke: step === 3 ? '#81C784' : '#FFCC80',
      color: step === 3 ? '#1B5E20' : '#8A5A00',
      fs: 10,
    })
  }
  if (st.showCond) {
    const t2 = '全反射条件：① 光密 → 光疏  ② 入射角 ≥ 临界角 C'
    ctx.save(); ctx.font = `800 10px ${FONT}`
    const cw = ctx.measureText(t2).width + 30
    ctx.restore()
    chip(ctx, -158, -94, cw, 24, t2, { fill: '#E3F2FD', stroke: '#90CAF9', color: '#0D47A1', fs: 10 })
  }

  /* 底部结论条 */
  let sum = ''
  if (step === 0) sum = '光从玻璃射入空气：折射角大于入射角（r > i），折射光靠近界面'
  else if (step === 1) sum = '入射角增大 → 折射角也增大，折射光越来越贴近界面，反射光变亮'
  else if (step === 2) sum = '入射角 ≥ 临界角 C：折射光消失，只剩反射光 —— 全反射'
  else sum = '全反射：sin C = 1/n；光导纤维、全反射棱镜都利用全反射'
  ctx.save(); ctx.font = `800 10.5px ${FONT}`
  const sumW = Math.min(592, ctx.measureText(sum).width + 28)
  ctx.restore()
  chip(ctx, 0, 174, sumW, 26, sum, {
    fill: 'rgba(255,255,255,0.96)', stroke: 'rgba(120,144,156,0.45)', color: '#37474F', fs: 10.5,
  })
  ctx.restore()
}

const CFG = {
  title: '光的全反射',
  panelTitle: '🔍 光的全反射（临界角）',
  panelSub: '玻璃 → 空气：r > i · 临界角 sin C = 1/n ≈ 41.8°',
  badge: '高中物理',
  steps: STEPS,
  dur: DUR,
  demoState,
  drawScene,
  stateKey: st => `${Math.round(st.i * 10)}|${Math.round(st.r * 10)}|${Math.round(st.rayProg * 10)}|${Math.round(st.arcAlpha * 10)}|${st.tir ? 1 : 0}|${st.grazing ? 1 : 0}`,
  primaryIdle: [
    '▶ 让光从玻璃射向空气（i = 30°）',
    '▶ 增大入射角：30° → 40°',
    '▶ 继续增大到临界角和全反射',
    '▶ 看 sin C = 1/n 与全反射条件',
  ],
  primaryRun: ['光从玻璃射向空气中…', '增大入射角中…', '逼近临界角中…', '计算临界角中…'],
  footNote: [
    'r > i：折射光靠近界面',
    '入射角增大，折射角也增大',
    'i ≥ C：发生全反射',
    'sin C = 1/n ≈ 0.67',
  ],
  guides: STEP_GUIDE,
  notes: STEP_NOTES,
  conclusions: CONCLUSIONS,
  lesson: LESSON,
  handsOn: HANDS_ON,
  liveItems: (step, st) => {
    if (step === 0) {
      return [
        ['入射角 i', '30°', '#C62828'],
        ['折射角 r', `${st.arcAlpha > 0.3 ? st.r.toFixed(1) : '…'}°`, GREEN],
        ['反射光', '同时存在', ORANGE],
      ]
    }
    if (step === 1) {
      return [
        ['入射角 i', `${st.i.toFixed(1)}°`, '#C62828'],
        ['折射角 r', st.tir ? '90°' : `${st.r.toFixed(1)}°`, GREEN],
        ['变化', 'r 随 i 增大', BLUE],
      ]
    }
    if (step === 2) {
      return [
        ['入射角 i', `${st.i.toFixed(1)}°`, '#C62828'],
        ['折射角 r', st.tir ? '无折射光' : `${st.r.toFixed(1)}°`, GREEN],
        ['现象', st.tir ? '全反射' : (st.grazing ? '折射光沿界面' : '折射 + 反射'), st.tir ? ORANGE : BLUE],
      ]
    }
    return [
      ['sin C', '1 / n', NAVY],
      ['玻璃 C', '41.8°', '#2E7D32'],
      ['条件', '光密→光疏，i ≥ C', BLUE],
    ]
  },
}

export default function TotalInternalReflectionScene() {
  return <OpticsStepDemo cfg={CFG} Lab={NbTotalInternalReflectionLab} />
}