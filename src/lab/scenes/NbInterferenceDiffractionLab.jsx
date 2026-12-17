import { useRef } from 'react'
import { useCompactUI } from '../utils/compactUI'
import { chip } from './brownianRig'
import {
  LAB, D_DOUBLE, A_SINGLE, LAMBDA_RED, labSpacing, doubleIntensity, singleIntensity, isOnBright,
  canRecordInterf, recordInterfRow, interfDone, screenXOfL, snapL, snapCursor,
  singleFirstDarkMm, singleCentralWidthMm, isOnSingleDark, slitWidthFromCentralW,
  INTERF_CONCLUSION, INTERF_SHORT,
} from './interferenceDiffractionModel'
import {
  FONT, BS, drawTag, drawReadTag, drawOutlinedText, drawLaserReal, drawBeam,
  useNbCanvas, usePortrait, PartThumb,
} from './nbOpticsKit'
import { drawNbBackdrop } from './nbOpticsRealKit'

function lbl(ctx, text, x, y, color, fs = 10, extra = {}) {
  drawOutlinedText(ctx, text, x, y, color, { fs, stroke: 'rgba(6,10,14,0.88)', lw: 3, ...extra })
}

/**
 * NbInterferenceDiffractionLab — 光的干涉与衍射 · Tab2「自己动手」：用双缝干涉测光的波长
 * 左实验场景（720×480 俯视，1 cm = 20 px）+ 右器材台。
 *
 * 实物 1:1：光具座（带 cm 刻度，0 cm 在双缝片处，整条 63 cm 长）、红光半导体激光器（λ = 650 nm，长 15 cm，带按钮开关）、
 * 双缝片（d = 0.20 mm）、光屏（白屏 24×240 px 显示 ±12 mm，右侧附 1 mm 刻度尺 + 游标 A/B 读数）。
 * 光屏可沿光具座拖动改变屏距 L（0.40~0.90 m，每档 0.05 m）；屏上条纹按 I(y)=cos²(πy/Δy)、Δy=λL/d 逐行计算绘制。
 * 阶段 build → explore → done：build 按顺序装 4 件（光具座 → 激光器 → 双缝片 → 光屏，乱序拦截 + ghost 虚位）；
 *   explore 打开/关闭 `.idf-switch`（或画布上激光器红色开关）；拖光屏改 L；拖游标 A、B 对准亮纹中心（容差 0.15 mm）；
 *   `.idf-record` 在 3 个不同屏距各记录一组（L、n、Δy、λ = dΔy/L）→ done 出结论。
 */

const RED = '#C62828'
const NAVY = '#1565C0'
const PURPLE = '#6A1B9A'
const TEAL = '#00796B'
const AMBER = '#B45309'

const PART_ORDER = ['bench', 'laser', 'slits', 'screen']
const PARTS = [
  { key: 'bench', name: '光具座', tip: '光具座（长 63 cm，带厘米刻度尺）：所有器材都装在它上面，0 cm 处装双缝片，刻度尺直接读出屏距 L' },
  { key: 'laser', name: '激光器', tip: '红光半导体激光器（λ = 650 nm，长 15 cm，带按钮开关）：装在光具座左端，发出单一颜色的相干光' },
  { key: 'slits', name: '双缝片', tip: '双缝片（d = 0.20 mm）：插在光具座 0 cm 处，把一束激光分成两列频率相同、相位相同的相干光' },
  { key: 'screen', name: '光屏', tip: '光屏（屏面 ±12 mm，右侧 1 mm 刻度尺 + 游标 A/B）：可沿光具座拖动改变屏距 L，用游标读出亮纹位置' },
]
const PART_NAME = Object.fromEntries(PARTS.map(p => [p.key, p.name]))
const INIT_MSG = '先把器材按顺序放到左边实验台上（光具座 → 激光器 → 双缝片 → 光屏）；装好后可点「换成单缝片」观察单缝衍射。'

const instCount = s => PART_ORDER.reduce((n, k) => n + (s.installed[k] ? 1 : 0), 0)

/* 激光器几何（设计坐标） */
const TIP = { x: -100, y: LAB.axisY }
const LASER_L = 150
const LASER_W = 17
const KNOB = { x: -222, y: LAB.axisY }
const KNOB_R = 15

const mmToY = mm => LAB.axisY + mm * LAB.pxPerMm

function descAlign(a, b, L) {
  const sa = isOnBright(a, L) ? '✓ 对准亮纹中心' : '未对准亮纹中心'
  const sb = isOnBright(b, L) ? '✓ 对准亮纹中心' : '未对准亮纹中心'
  return `游标 A = ${a.toFixed(1)} mm（${sa}），游标 B = ${b.toFixed(1)} mm（${sb}）`
}

/* ================= 场景绘制 ================= */

function drawBench(ctx) {
  const { benchLeft, benchRight, benchTop, benchBottom, slitX } = LAB
  ctx.save()
  /* 投影 */
  ctx.fillStyle = 'rgba(0,0,0,0.5)'
  ctx.beginPath(); ctx.roundRect(benchLeft + 3, benchTop + 6, benchRight - benchLeft, benchBottom - benchTop, 6); ctx.fill()
  const g = ctx.createLinearGradient(0, benchTop, 0, benchBottom)
  g.addColorStop(0, '#E7EEF3'); g.addColorStop(0.3, '#BECBD4'); g.addColorStop(0.55, '#DDE7EC'); g.addColorStop(1, '#8695A1')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.roundRect(benchLeft, benchTop, benchRight - benchLeft, benchBottom - benchTop, 6); ctx.fill()
  ctx.strokeStyle = '#7A8B97'; ctx.lineWidth = 1.4; ctx.stroke()
  /* 顶部高光 */
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.6
  ctx.beginPath(); ctx.moveTo(benchLeft + 8, benchTop + 2.2); ctx.lineTo(benchRight - 8, benchTop + 2.2); ctx.stroke()
  /* 刻度：0 cm 在双缝片处，每 1 cm = 3 px */
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  for (let cm = -66; cm <= 110; cm += 1) {
    const x = slitX + cm * 3
    if (x < benchLeft + 4 || x > benchRight - 4) continue
    const major = cm % 10 === 0
    const mid = cm % 5 === 0
    if (!mid && cm < 0) continue
    ctx.strokeStyle = major ? 'rgba(38,50,56,0.9)' : 'rgba(84,110,122,0.75)'
    ctx.lineWidth = major ? 1.3 : 0.9
    ctx.beginPath(); ctx.moveTo(x, benchTop + 2); ctx.lineTo(x, benchTop + (major ? 11 : mid ? 8 : 5)); ctx.stroke()
    if (major && cm >= 0) {
      ctx.font = `700 7.4px ${FONT}`
      ctx.fillStyle = '#37474F'
      ctx.fillText(String(cm), x, benchTop + 21)
    }
  }
  ctx.font = `700 7px ${FONT}`; ctx.fillStyle = '#607D8B'
  ctx.fillText('cm', benchLeft + 16, benchTop + 21)
  ctx.restore()
}

function drawLaserMount(ctx, alpha = 1) {
  ctx.save()
  ctx.globalAlpha *= alpha
  /* 支撑立柱 + 底座 */
  const g = ctx.createLinearGradient(-186, 0, -162, 0)
  g.addColorStop(0, '#CFD8DC'); g.addColorStop(0.5, '#90A4AE'); g.addColorStop(1, '#607D8B')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.roundRect(-184, LAB.axisY + 9, 22, LAB.benchTop - LAB.axisY - 8, 3); ctx.fill()
  ctx.strokeStyle = '#455A64'; ctx.lineWidth = 1.1; ctx.stroke()
  ctx.fillStyle = '#78909C'
  ctx.beginPath(); ctx.roundRect(-194, LAB.benchTop - 8, 46, 10, 3); ctx.fill()
  ctx.strokeStyle = '#455A64'; ctx.lineWidth = 1; ctx.stroke()
  ctx.restore()
}

function drawLaser(ctx, on, clock) {
  /* 支撑与机身 */
  drawLaserMount(ctx)
  ctx.save()
  ctx.fillStyle = 'rgba(20,30,40,0.16)'
  ctx.beginPath(); ctx.roundRect(KNOB.x - 26, LAB.axisY - 6, 150, 22, 6); ctx.fill()
  ctx.restore()
  drawLaserReal(ctx, TIP, { x: LAB.slitX, y: LAB.axisY }, 1, on, LASER_L, LASER_W, 'LASER')
  /* 机身开关按钮 */
  ctx.save()
  if (on) {
    ctx.fillStyle = 'rgba(255,82,82,0.25)'
    ctx.beginPath(); ctx.arc(KNOB.x, KNOB.y, 13, 0, Math.PI * 2); ctx.fill()
  }
  ctx.beginPath(); ctx.arc(KNOB.x, KNOB.y, 8, 0, Math.PI * 2)
  ctx.fillStyle = on ? '#FF5252' : '#B0BEC5'; ctx.fill()
  ctx.strokeStyle = '#ECEFF1'; ctx.lineWidth = 1.5; ctx.stroke()
  ctx.beginPath(); ctx.arc(KNOB.x, KNOB.y, 8, 0, Math.PI * 2)
  ctx.strokeStyle = 'rgba(38,50,56,0.75)'; ctx.lineWidth = 1; ctx.stroke()
  ctx.strokeStyle = on ? '#FFFFFF' : '#546E7A'; ctx.lineWidth = 1.5; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.arc(KNOB.x, KNOB.y + 0.5, 3.2, -Math.PI * 0.72, Math.PI * 1.72, false); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(KNOB.x, KNOB.y - 4.2); ctx.lineTo(KNOB.x, KNOB.y - 0.6); ctx.stroke()
  if (on) {
    const a = 0.55 + 0.45 * Math.abs(Math.sin(clock * 4))
    ctx.globalAlpha = a
    const ag = ctx.createRadialGradient(TIP.x + 2, TIP.y, 0, TIP.x + 2, TIP.y, 16)
    ag.addColorStop(0, 'rgba(255,80,60,0.8)'); ag.addColorStop(1, 'rgba(255,80,60,0)')
    ctx.fillStyle = ag
    ctx.beginPath(); ctx.arc(TIP.x + 2, TIP.y, 16, 0, Math.PI * 2); ctx.fill()
  }
  ctx.restore()
  lbl(ctx, on ? '开关：开' : '点此开关', KNOB.x, KNOB.y + 25, on ? '#FF9A8A' : '#D8B676', 8.4)
  lbl(ctx, '激光器', -158, LAB.axisY + 40, '#CFE0EC', 9.4)
}

function drawSlitMountAndCard(ctx, on, clock, mode = 'double') {
  const { slitX, axisY, benchTop } = LAB
  const single = mode === 'single'
  ctx.save()
  /* 立柱 + 底座 */
  const g = ctx.createLinearGradient(slitX - 10, 0, slitX + 10, 0)
  g.addColorStop(0, '#CFD8DC'); g.addColorStop(0.5, '#90A4AE'); g.addColorStop(1, '#607D8B')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.roundRect(slitX - 4, axisY + 52, 8, benchTop - axisY - 52 + 2, 2); ctx.fill()
  ctx.strokeStyle = '#455A64'; ctx.lineWidth = 1; ctx.stroke()
  ctx.fillStyle = '#78909C'
  ctx.beginPath(); ctx.roundRect(slitX - 16, benchTop - 8, 32, 10, 3); ctx.fill()
  ctx.strokeStyle = '#455A64'; ctx.lineWidth = 1; ctx.stroke()
  /* 双缝片（黑卡） */
  const cg = ctx.createLinearGradient(slitX - 5, 0, slitX + 5, 0)
  cg.addColorStop(0, '#37474F'); cg.addColorStop(0.5, '#1F2933'); cg.addColorStop(1, '#10171E')
  ctx.fillStyle = cg
  ctx.beginPath(); ctx.roundRect(slitX - 5, axisY - 52, 10, 104, 3); ctx.fill()
  ctx.strokeStyle = '#0E151C'; ctx.lineWidth = 1.2; ctx.stroke()
  /* 缝（俯视图，示意放大）：双缝 = 卡片边上上下两个缺口；单缝 = 中间一个缺口 */
  const gaps = single ? [0] : [-5, 5]
  for (const dy of gaps) {
    const gw = single ? 4.4 : 4.4
    const gh = single ? 4 : 3
    ctx.fillStyle = '#FFF6D8'
    ctx.fillRect(slitX - gw / 2, axisY + dy - gh / 2, gw, gh)
    ctx.save()
    if (on) { ctx.shadowColor = '#FF5252'; ctx.shadowBlur = 7 + 3 * Math.abs(Math.sin(clock * 4)) }
    ctx.fillStyle = on ? '#FF5252' : '#8D6E63'
    ctx.fillRect(slitX - 1.4, axisY + dy - gh / 2 + 0.5, 2.8, gh - 1)
    ctx.restore()
  }
  ctx.restore()
  lbl(ctx, single ? `单缝 a = ${A_SINGLE.toFixed(2)} mm` : `双缝 d = ${D_DOUBLE.toFixed(2)} mm`, slitX, axisY - 66, '#DCE9F2', 10.2)
}

/**
 * 缝隙卡片正面小图（主视图）：黑色卡片上左右并排的竖直细缝（双缝两条、单缝一条），标 d / a。
 * 说明：主光路图是俯视图（光沿纸面向右传播），竖直细缝在俯视图里看成卡片边上的缺口（放大示意）。
 */
function drawFrontInset2(ctx, single) {
  const cx = -262
  lbl(ctx, single ? '单缝片正面（主视图）' : '双缝片正面（主视图）', cx, -172, '#DCE9F2', 9.4)
  ctx.save()
  ctx.fillStyle = '#1F2933'
  ctx.beginPath(); ctx.roundRect(cx - 24, -162, 48, 62, 4); ctx.fill()
  ctx.strokeStyle = '#8CA0AF'; ctx.lineWidth = 1.1; ctx.stroke()
  const xs = single ? [cx] : [cx - 7, cx + 7]
  xs.forEach(x => {
    ctx.save()
    ctx.shadowColor = '#FF5252'; ctx.shadowBlur = 5
    ctx.fillStyle = '#FFF6D8'
    ctx.fillRect(x - 2.4, -152, 4.8, 34)
    ctx.fillStyle = '#FF5252'
    ctx.fillRect(x - 1.4, -150, 2.8, 30)
    ctx.restore()
  })
  ctx.strokeStyle = '#FFD591'; ctx.lineWidth = 1
  const yb = -111
  const x1 = single ? cx - 2.4 : cx - 7
  const x2 = single ? cx + 2.4 : cx + 7
  ctx.beginPath(); ctx.moveTo(x1, yb); ctx.lineTo(x2, yb); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(x1, yb - 3); ctx.lineTo(x1, yb + 3); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(x2, yb - 3); ctx.lineTo(x2, yb + 3); ctx.stroke()
  ctx.fillStyle = '#FFD591'; ctx.font = `800 8px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.fillText(single ? 'a' : 'd', cx, yb + 9)
  ctx.restore()
  lbl(ctx, '光路图 = 俯视图（缝沿竖直方向）', cx, -90, '#9FB4C4', 8.6)
}

function drawScreenBox(ctx, screenX, showPattern, L, on, s) {
  const { axisY, screenH } = LAB
  const top = axisY - screenH / 2
  const faceX = screenX + 1
  const faceW = 22
  ctx.save()
  /* 投影 */
  ctx.fillStyle = 'rgba(24,48,68,0.13)'
  ctx.beginPath(); ctx.roundRect(screenX - 3, top - 2, 66, screenH + 10, 5); ctx.fill()
  /* 边框 */
  const fg = ctx.createLinearGradient(screenX - 5, 0, screenX + 60, 0)
  fg.addColorStop(0, '#B0BEC5'); fg.addColorStop(0.5, '#ECEFF1'); fg.addColorStop(1, '#90A4AE')
  ctx.fillStyle = fg
  ctx.beginPath(); ctx.roundRect(screenX - 5, top - 6, 65, screenH + 12, 5); ctx.fill()
  ctx.strokeStyle = '#607D8B'; ctx.lineWidth = 1.4; ctx.stroke()

  /* 屏面 */
  ctx.fillStyle = '#FFFCF7'
  ctx.fillRect(faceX, top, faceW, screenH)
  ctx.strokeStyle = 'rgba(120,144,156,0.55)'; ctx.lineWidth = 0.8
  ctx.strokeRect(faceX, top, faceW, screenH)

  if (showPattern) {
    const dy = labSpacing(L)
    const single = s.mode === 'single'
    for (let py = 0; py < screenH; py += 1) {
      const ym = (py - screenH / 2) / LAB.pxPerMm
      const I = single ? singleIntensity(ym, LAMBDA_RED, L, A_SINGLE) : doubleIntensity(ym, dy)
      const a = single ? 0.04 + 0.96 * I : 0.05 + 0.95 * I
      ctx.fillStyle = `rgba(214,32,32,${a.toFixed(3)})`
      ctx.fillRect(faceX + 1, top + py, faceW - 2, 1.3)
    }
  }

  /* 刻度尺（1 mm 一小格，5 mm 中格，10 mm 标数字） */
  const r0 = screenX + 34
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(r0 - 2, top, 26, screenH)
  ctx.strokeStyle = 'rgba(120,144,156,0.55)'; ctx.lineWidth = 0.8
  ctx.strokeRect(r0 - 2, top, 26, screenH)
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
  for (let mm = -12; mm <= 12; mm++) {
    const y = axisY + mm * LAB.pxPerMm
    const major = mm % 5 === 0
    ctx.strokeStyle = major ? 'rgba(38,50,56,0.9)' : 'rgba(96,125,139,0.8)'
    ctx.lineWidth = major ? 1.2 : 0.8
    ctx.beginPath(); ctx.moveTo(r0 - 1, y); ctx.lineTo(r0 + (major ? 9 : 5), y); ctx.stroke()
    if (major) {
      ctx.font = `700 7px ${FONT}`
      ctx.fillStyle = mm === 0 ? '#1565C0' : '#37474F'
      ctx.fillText(mm === 0 ? '0' : `${mm < 0 ? '−' : ''}${Math.abs(mm)}`, r0 + 10.5, y)
    }
  }
  ctx.font = `700 6px ${FONT}`; ctx.fillStyle = '#78909C'
  ctx.fillText('mm', r0 + 10.5, top + 8)

  /* 游标 A / B 与对准提示 */
  if (s.phase !== 'build') {
    const list = [
      { key: 'A', mm: s.cA, col: PURPLE },
      { key: 'B', mm: s.cB, col: TEAL },
    ]
    list.forEach(cu => {
      const y = axisY + cu.mm * LAB.pxPerMm
      const ok = s.mode === 'single' ? isOnSingleDark(cu.mm, L) : isOnBright(cu.mm, L)
      ctx.save()
      ctx.strokeStyle = cu.col; ctx.globalAlpha = 0.85; ctx.lineWidth = 1.1; ctx.setLineDash([4, 3])
      ctx.beginPath(); ctx.moveTo(faceX + 1, y); ctx.lineTo(r0 + 22, y); ctx.stroke()
      ctx.setLineDash([])
      ctx.globalAlpha = 1
      /* 手柄 */
      ctx.beginPath(); ctx.arc(screenX + 26, y, 7.2, 0, Math.PI * 2)
      ctx.fillStyle = cu.col; ctx.fill()
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.4; ctx.stroke()
      ctx.fillStyle = '#FFFFFF'; ctx.font = `800 8px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(cu.key, screenX + 26, y + 0.3)
      /* 对准徽标 */
      if (ok) {
        ctx.beginPath(); ctx.arc(screenX + 38, y - 8, 5.4, 0, Math.PI * 2)
        ctx.fillStyle = '#2E7D32'; ctx.fill()
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1; ctx.stroke()
        ctx.fillStyle = '#FFFFFF'; ctx.font = `800 6.6px ${FONT}`
        ctx.fillText('✓', screenX + 38, y - 7.6)
      }
      ctx.restore()
    })
  }
  ctx.restore()
  lbl(ctx, '光屏 · 刻度尺 1 mm/格', screenX + 27, top - 18, '#DCE9F2', 9.4)
}

function drawGhost(ctx, key, clock) {
  if (!key) return
  const a = 0.45 + 0.3 * Math.abs(Math.sin(clock * 3.4))
  const col = `rgba(255,208,130,${Math.min(1, a + 0.35)})`
  ctx.save()
  ctx.strokeStyle = `rgba(255,190,96,${a})`
  ctx.fillStyle = 'rgba(255,183,77,0.10)'
  ctx.lineWidth = 1.9
  ctx.setLineDash([7, 5])
  const { benchLeft, benchRight, benchTop, benchBottom, slitX, axisY } = LAB
  if (key === 'bench') {
    ctx.beginPath(); ctx.roundRect(benchLeft, benchTop, benchRight - benchLeft, benchBottom - benchTop, 6); ctx.fill(); ctx.stroke()
    lbl(ctx, '光具座放这里（带 cm 刻度尺，双缝片在 0 cm 处）', 0, benchBottom + 24, col, 11)
  } else if (key === 'laser') {
    ctx.beginPath(); ctx.roundRect(KNOB.x - 26, axisY - 9, 158, 18, 7); ctx.fill(); ctx.stroke()
    lbl(ctx, '激光器放这里（红光，出光口对准双缝）', -178, axisY - 28, col, 11)
  } else if (key === 'slits') {
    ctx.beginPath(); ctx.roundRect(slitX - 5, axisY - 52, 10, 104, 3); ctx.fill(); ctx.stroke()
    lbl(ctx, '双缝片插这里（0 cm 处，双缝竖直）', slitX + 10, axisY - 70, col, 11)
  } else if (key === 'screen') {
    const sx = screenXOfL(LAB.Ldefault)
    ctx.beginPath(); ctx.roundRect(sx - 5, axisY - 126, 65, 252, 5); ctx.fill(); ctx.stroke()
    lbl(ctx, '光屏放这里（可沿光具座左右拖动）', sx + 26, axisY - 144, col, 11)
  }
  ctx.setLineDash([])
  ctx.restore()
}

/** 屏距 L 双向箭头标注（光具座下方） */
function drawLDim(ctx, L) {
  const sx = screenXOfL(L)
  const y = LAB.benchBottom + 8
  ctx.save()
  ctx.strokeStyle = '#37474F'; ctx.lineWidth = 1.2
  ctx.beginPath(); ctx.moveTo(LAB.slitX, y); ctx.lineTo(sx, y); ctx.stroke()
  for (const [x, sgn] of [[LAB.slitX, 1], [sx, -1]]) {
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + sgn * 6, y - 3); ctx.lineTo(x + sgn * 6, y + 3); ctx.closePath()
    ctx.fillStyle = '#37474F'; ctx.fill()
  }
  ctx.restore()
  lbl(ctx, `L = ${L.toFixed(2)} m`, (LAB.slitX + sx) / 2, y + 14, '#DCE9F2', 10.2)
}

/* ================= 组件 ================= */

export default function NbInterferenceDiffractionLab() {
  const compact = useCompactUI()
  const portrait = usePortrait()
  const S_ = useRef({
    phase: 'build',
    installed: { bench: false, laser: false, slits: false, screen: false },
    msg: INIT_MSG,
    mode: 'double',
    laserOn: false,
    L: LAB.Ldefault,
    cA: -8.0,
    cB: 8.0,
    rows: [],
    dragScreen: false,
    dragCursor: '',
    screenOff: 0,
    clock: 0,
  })

  const keyFn = s => `${s.phase}|${s.mode}|${s.L.toFixed(2)}|${s.cA.toFixed(1)}|${s.cB.toFixed(1)}|${s.laserOn ? 1 : 0}|${s.rows.length}|${s.dragScreen ? 1 : 0}|${s.dragCursor}|${PART_ORDER.map(k => (s.installed[k] ? 1 : 0)).join('')}|${s.msg}`
  const { canvasRef, bump, toDesign } = useNbCanvas(S_, draw, keyFn)

  function install(key) {
    const s = S_.current
    if (s.phase !== 'build' || s.installed[key]) return
    const nextPart = PART_ORDER.find(k => !s.installed[k])
    if (key !== nextPart) {
      s.msg = `先放「${PART_NAME[nextPart]}」：器材要按顺序一件一件装到左边实验台上。`
      bump(); return
    }
    s.installed[key] = true
    if (key === 'bench') s.msg = '光具座放好了（带 cm 刻度尺，双缝片位置为 0 cm）。接着把激光器装在光具座左端。'
    else if (key === 'laser') s.msg = '激光器装好了（红光 λ = 650 nm，带按钮开关）。接着把双缝片竖直插在光具座的 0 cm 处。'
    else if (key === 'slits') s.msg = '双缝片装好了（d = 0.20 mm）。最后把光屏装到光具座上——光屏可以沿光具座拖动，改变屏距 L。'
    if (PART_ORDER.every(k => s.installed[k])) {
      s.phase = 'explore'
      s.laserOn = false
      s.L = LAB.Ldefault
      s.cA = -8.0
      s.cB = 8.0
      s.rows = []
      s.msg = '器材装好了。先打开激光器开关（右侧按钮，或点左边激光器上的红色开关），再看光屏上的红色干涉条纹。想观察单缝衍射，点右侧「换成单缝片」。'
    }
    bump()
  }

  /** 双缝片 ⇄ 单缝片 */
  function toggleMode() {
    const s = S_.current
    if (s.phase === 'build' || !s.installed.slits) return
    s.mode = s.mode === 'single' ? 'double' : 'single'
    s.phase = s.mode === 'single' ? 'explore' : (interfDone(s.rows) ? 'done' : 'explore')
    s.dragScreen = false
    s.dragCursor = ''
    if (s.mode === 'single') {
      s.cA = -6.0
      s.cB = 6.0
      const fd = singleFirstDarkMm(s.L)
      const w = singleCentralWidthMm(s.L)
      s.msg = s.laserOn
        ? `已换成单缝片（a = ${A_SINGLE.toFixed(2)} mm）：光屏上出现「中央亮纹又宽又亮、两侧窄亮纹迅速变暗」的单缝衍射图样。L = ${s.L.toFixed(2)} m 时第一暗纹在 ±${fd.toFixed(2)} mm，中央亮纹宽 W = 2λL/a = ${w.toFixed(2)} mm。把游标 A、B 分别对准中央亮纹两侧最暗处（第一暗纹）。`
        : `已换成单缝片（a = ${A_SINGLE.toFixed(2)} mm）。打开激光器开关，观察单缝衍射图样：中央亮纹又宽又亮。`
    } else {
      s.cA = -8.0
      s.cB = 8.0
      s.msg = s.laserOn
        ? `已换回双缝片（d = ${D_DOUBLE.toFixed(2)} mm）：光屏上是等间距的明暗相间干涉条纹。拖游标 A、B 对准亮纹中心（相隔 ≥ 3 个间距）测波长。`
        : `已换回双缝片（d = ${D_DOUBLE.toFixed(2)} mm）。打开激光器开关观察双缝干涉条纹。`
    }
    bump()
  }

  /** 单缝模式：两游标是否分别对准中央亮纹左、右两侧的第一暗纹 */
  function singleMeasured(cA, cB, L) {
    return cA < 0 && cB > 0 && isOnSingleDark(cA, L) && isOnSingleDark(cB, L)
  }

  function toggleLight() {
    const s = S_.current
    if (s.phase === 'build' || !s.installed.laser) return
    s.laserOn = !s.laserOn
    if (s.laserOn) {
      const dy = labSpacing(s.L)
      if (s.mode === 'single') {
        const fd = singleFirstDarkMm(s.L)
        const w = singleCentralWidthMm(s.L)
        s.msg = `激光器亮了！红光通过单缝在光屏上形成中间宽而亮、两侧窄而暗的衍射图样（L = ${s.L.toFixed(2)} m 时第一暗纹在 ±${fd.toFixed(2)} mm，中央亮纹宽 W = 2λL/a = ${w.toFixed(2)} mm）。拖动光屏改变 L，再把游标 A、B 分别对准中央亮纹两侧最暗处。`
      } else {
        s.msg = s.rows.length === 0
          ? `激光器亮了！红光通过双缝在光屏上形成等间距的明暗条纹（L = ${s.L.toFixed(2)} m 时相邻亮纹间距 Δy = ${dy.toFixed(2)} mm）。拖动光屏改变 L，再拖刻度尺边的游标 A、B 对准亮纹中心。`
          : `激光器重新打开：L = ${s.L.toFixed(2)} m，Δy = ${dy.toFixed(2)} mm。`
      }
    } else {
      s.msg = s.mode === 'single'
        ? '激光器关掉了：红色光束和光屏上的衍射条纹都消失，读数不显示。需要观察时再按一下开关打开。'
        : '激光器关掉了：红色光束和光屏上的干涉条纹都消失，读数不显示。需要观察时再按一下开关打开。'
    }
    bump()
  }

  function record() {
    const s = S_.current
    if (s.phase !== 'explore') return
    if (!canRecordInterf(s.L, s.cA, s.cB, s.rows, s.laserOn)) return
    const row = recordInterfRow(s.rows.length + 1, s.L, s.cA, s.cB)
    s.rows.push(row)
    if (interfDone(s.rows)) {
      s.phase = 'done'
      s.msg = '✓ 3 组都测完了！由 λ = d·Δy/L 算出的波长都在 650 nm 附近，在实验误差范围内相同 —— 这就是红光的波长，也证明光是一种波。'
    } else {
      s.msg = `✓ 已记录第 ${row.no} 组：L = ${row.L.toFixed(2)} m，n = ${row.n} 个间距，Δx = ${row.dx.toFixed(1)} mm → Δy = ${row.dy.toFixed(2)} mm，λ = ${row.lam.toFixed(1)} nm。拖动光屏换一个 L，再重新对准游标测量。`
    }
    bump()
  }

  function reset() {
    const s = S_.current
    s.phase = 'build'
    s.installed = { bench: false, laser: false, slits: false, screen: false }
    s.msg = INIT_MSG
    s.mode = 'double'
    s.laserOn = false
    s.L = LAB.Ldefault
    s.cA = -8.0
    s.cB = 8.0
    s.rows = []
    s.dragScreen = false
    s.dragCursor = ''
    bump()
  }

  const cursorX = s => screenXOfL(s.L) + 26

  function onDown(ev) {
    const s = S_.current
    if (s.phase === 'build') return
    const p = toDesign(ev)
    if (Math.hypot(p.x - KNOB.x, p.y - KNOB.y) < KNOB_R) {
      toggleLight()
      ev.preventDefault()
      return
    }
    if (!s.installed.screen) return
    const sx = screenXOfL(s.L)
    const cxh = cursorX(s)
    const yA = mmToY(s.cA)
    const yB = mmToY(s.cB)
    /* 游标手柄：屏幕右侧 24 ~ 62 区域 */
    if (p.x > sx + 16 && p.x < sx + 66 && p.y > LAB.axisY - 132 && p.y < LAB.benchTop + 2) {
      const dA = Math.hypot(p.x - cxh, p.y - yA)
      const dB = Math.hypot(p.x - cxh, p.y - yB)
      if (Math.min(dA, dB) < 24) {
        s.dragCursor = dA <= dB ? 'A' : 'B'
        ev.preventDefault()
        return
      }
    }
    /* 拖动光屏（屏面/边框区域） */
    if (p.x > sx - 10 && p.x < sx + 18 && p.y > LAB.axisY - 132 && p.y < LAB.benchTop + 6) {
      s.dragScreen = true
      s.screenOff = p.x - sx
      ev.preventDefault()
    }
  }

  function onMove(ev) {
    const s = S_.current
    const p = toDesign(ev)
    if (!s.dragScreen && !s.dragCursor) {
      const c = canvasRef.current
      if (c) {
        let cur = 'default'
        if (s.phase !== 'build') {
          if (Math.hypot(p.x - KNOB.x, p.y - KNOB.y) < KNOB_R) cur = 'pointer'
          else if (s.installed.screen) {
            const sx = screenXOfL(s.L)
            const cxh = cursorX(s)
            if (p.x > sx + 16 && p.x < sx + 66 && p.y > LAB.axisY - 132 && p.y < LAB.benchTop + 2
              && Math.min(Math.hypot(p.x - cxh, p.y - mmToY(s.cA)), Math.hypot(p.x - cxh, p.y - mmToY(s.cB))) < 24) cur = 'ns-resize'
            else if (p.x > sx - 10 && p.x < sx + 18 && p.y > LAB.axisY - 132 && p.y < LAB.benchTop + 6) cur = 'ew-resize'
          }
        }
        c.style.cursor = cur
      }
      return
    }
    if (s.dragCursor) {
      const v = snapCursor((p.y - LAB.axisY) / LAB.pxPerMm)
      if (s.dragCursor === 'A') s.cA = v
      else s.cB = v
      ev.preventDefault()
      return
    }
    if (s.dragScreen) {
      const nL = snapL((p.x - s.screenOff - LAB.slitX) / LAB.pxPerM)
      if (nL !== s.L) s.L = nL
      ev.preventDefault()
    }
  }

  function onUp() {
    const s = S_.current
    const wasScreen = s.dragScreen
    const wasCursor = s.dragCursor
    if (!wasScreen && !wasCursor) return
    s.dragScreen = false
    s.dragCursor = ''
    if (s.mode === 'single') {
      const fd = singleFirstDarkMm(s.L)
      const W = singleCentralWidthMm(s.L)
      if (wasScreen) {
        if (!s.laserOn) s.msg = `屏距 L = ${s.L.toFixed(2)} m（激光器还关着）。打开激光器开关观察单缝衍射图样。`
        else s.msg = `屏距 L = ${s.L.toFixed(2)} m：单缝衍射中央亮纹宽 W = 2λL/a = ${W.toFixed(2)} mm（L 越大中央亮纹越宽）。第一暗纹位置变了，把游标 A、B 重新对准中央亮纹两侧最暗处（±${fd.toFixed(2)} mm 附近）。`
      } else if (!s.laserOn) {
        s.msg = `游标读数：A = ${s.cA.toFixed(1)} mm，B = ${s.cB.toFixed(1)} mm（激光器还关着，读数不显示）。打开激光器开关观察单缝衍射图样。`
      } else if (singleMeasured(s.cA, s.cB, s.L)) {
        const w = s.cB - s.cA
        const a = slitWidthFromCentralW(s.L, w)
        s.msg = `✓ 两个游标分别对准了中央亮纹两侧的第一暗纹：中央亮纹宽 W = B − A = ${w.toFixed(2)} mm。由 W = 2λL/a（λ = 650 nm，L = ${s.L.toFixed(2)} m）算得缝宽 a = 2λL/W = ${a.toFixed(3)} mm，与单缝片标注的 ${A_SINGLE.toFixed(2)} mm 一致。`
      } else {
        s.msg = `游标位置 A = ${s.cA.toFixed(1)} mm，B = ${s.cB.toFixed(1)} mm。把 A 拖到中央亮纹左侧最暗处、B 拖到右侧最暗处（第一暗纹，L = ${s.L.toFixed(2)} m 时在 ±${fd.toFixed(2)} mm 附近，容差 0.15 mm）。`
      }
      bump()
      return
    }
    const dy = labSpacing(s.L)
    const okA = isOnBright(s.cA, s.L)
    const okB = isOnBright(s.cB, s.L)
    const n = Math.round(Math.abs(s.cB - s.cA) / dy)
    if (wasScreen) {
      if (!s.laserOn) s.msg = `屏距 L = ${s.L.toFixed(2)} m（激光器还关着）。打开激光器开关观察条纹变化，再对准游标。`
      else if (s.phase === 'done') s.msg = `屏距 L = ${s.L.toFixed(2)} m：条纹间距 Δy = ${dy.toFixed(2)} mm —— L 越大条纹越疏。`
      else if (s.rows.some(r => Math.abs(r.L - s.L) < 0.005)) s.msg = `屏距 L = ${s.L.toFixed(2)} m：这个屏距已经测过了，换一个 L 再测。`
      else s.msg = `屏距 L = ${s.L.toFixed(2)} m：条纹间距 Δy = ${dy.toFixed(2)} mm。${okA && okB && n >= 3 ? '游标仍对准亮纹，可以直接记录。' : '条纹位置变了，重新拖动游标 A、B 对准亮纹中心。'}`
    } else {
      if (!s.laserOn) s.msg = `${descAlign(s.cA, s.cB, s.L)}（激光器还关着，读数不显示）。打开激光器开关观察。`
      else if (okA && okB && n >= 3) {
        const row = recordInterfRow(s.rows.length + 1, s.L, s.cA, s.cB)
        s.msg = `✓ ${descAlign(s.cA, s.cB, s.L)}：相隔 n = ${row.n} 个间距，Δx = ${row.dx.toFixed(1)} mm → Δy = ${row.dy.toFixed(2)} mm，λ = d·Δy/L = ${row.lam.toFixed(1)} nm。${
          s.rows.some(r => Math.abs(r.L - s.L) < 0.005) ? '这个屏距已经记过了，换一个 L。' : '可以点「记录这一组」。'
        }`
      } else if (okA && okB) {
        s.msg = `${descAlign(s.cA, s.cB, s.L)}：只有 ${n} 个间距，A、B 至少要相隔 3 个亮纹间距。`
      } else {
        s.msg = `${descAlign(s.cA, s.cB, s.L)}。把游标手柄对着红色亮纹的中央（误差 ≤ 0.15 mm）。`
      }
    }
    bump()
  }

  function onLeave() {
    const c = canvasRef.current
    if (c) c.style.cursor = 'default'
  }

  /* ================= 绘制 ================= */
  function draw(ctx, R, s) {
    const W = R.W
    const H = R.H
    ctx.fillStyle = '#141A20'
    ctx.fillRect(0, 0, W, H)
    drawNbBackdrop(ctx, W, H, { spotY: H * 0.42, floorY: H * 0.72 })
    ctx.save()
    ctx.translate(W / 2, H / 2)

    const inst = s.installed
    const cnt = instCount(s)
    if (s.phase === 'build' && cnt === 0) {
      ctx.save()
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.font = `800 15px ${FONT}`; ctx.fillStyle = '#B9CBD8'
      ctx.fillText('实验台上还没有器材', 0, 30)
      ctx.font = `600 11px ${FONT}`; ctx.fillStyle = '#7E93A3'
      ctx.fillText('点右侧「器材台」的卡片，把器材一件件装到左边场景', 0, 54)
      ctx.restore()
    }

    const sx = screenXOfL(s.L)
    if (inst.laser) drawLaserMount(ctx)
    if (inst.bench) drawBench(ctx)

    /* 光路（在器材下层：光束、光扇、波面） */
    const lit = s.phase !== 'build' && s.laserOn && inst.laser && inst.slits
    if (lit) {
      drawBeam(ctx, { x: TIP.x + 2, y: TIP.y }, { x: LAB.slitX - 6, y: LAB.axisY }, 1, 0.95, {
        color: '#FF3B30', glow: '255,82,64', width: 2.3, arrow: true,
      })
      /* 双缝 → 屏：红色光扇 + 两列相干波面 */
      ctx.save()
      const fan = ctx.createLinearGradient(LAB.slitX, 0, sx, 0)
      fan.addColorStop(0, 'rgba(255,70,70,0.16)')
      fan.addColorStop(0.6, 'rgba(255,70,70,0.08)')
      fan.addColorStop(1, 'rgba(255,70,70,0.05)')
      ctx.fillStyle = fan
      ctx.beginPath()
      ctx.moveTo(LAB.slitX + 5, LAB.axisY - 6)
      ctx.lineTo(sx, LAB.axisY - 118)
      ctx.lineTo(sx, LAB.axisY + 118)
      ctx.lineTo(LAB.slitX + 5, LAB.axisY + 6)
      ctx.closePath(); ctx.fill()
      ctx.strokeStyle = 'rgba(229,57,53,0.26)'; ctx.lineWidth = 1
      const maxR = sx - LAB.slitX - 3
      const waveOff = s.mode === 'single' ? [0] : [-5, 5]
      for (const dy of waveOff) {
        for (let r = 15; r <= maxR; r += 15) {
          const ang = Math.asin(Math.min(1, 112 / r))
          ctx.beginPath(); ctx.arc(LAB.slitX + 5, LAB.axisY + dy, r, -ang, ang, false); ctx.stroke()
        }
      }
      ctx.restore()
    }

    if (inst.screen) drawScreenBox(ctx, sx, lit && inst.screen, s.L, s.laserOn, s)
    if (inst.slits) {
      drawSlitMountAndCard(ctx, lit && s.laserOn, s.clock, s.mode)
      if (s.phase !== 'build') drawFrontInset2(ctx, s.mode === 'single')
    }
    if (inst.laser) drawLaser(ctx, s.laserOn && s.phase !== 'build', s.clock)

    if (inst.bench && inst.screen && s.phase !== 'build') drawLDim(ctx, s.L)

    if (s.phase === 'build') drawGhost(ctx, PART_ORDER.find(k => !inst[k]), s.clock)

    /* 顶部标签 */
    const PHASE_TITLE = {
      build: `① 按顺序装配器材（${cnt}/4）`,
      explore: s.mode === 'single' ? '② 单缝衍射：看中央亮纹宽，测缝宽' : '② 开激光器，拖光屏和游标测波长',
      done: '✓ 用双缝干涉测光的波长',
    }
    drawTag(ctx, -282, -226, PHASE_TITLE[s.phase], {
      bg: 'rgba(12,18,23,0.86)', stroke: 'rgba(140,175,198,0.5)', color: '#E9F2F7', fs: 10.5, h: 24,
    })
    const dy = labSpacing(s.L)
    let readText
    if (s.phase === 'build') readText = `器材 ${cnt}/4`
    else if (!s.laserOn) readText = `L = ${s.L.toFixed(2)} m   激光器：关`
    else if (s.mode === 'single') readText = `L = ${s.L.toFixed(2)} m   W = ${singleCentralWidthMm(s.L).toFixed(2)} mm`
    else readText = `L = ${s.L.toFixed(2)} m   Δy = ${dy.toFixed(2)} mm`
    drawReadTag(ctx, 342, -226, readText, {
      bg: 'rgba(12,18,23,0.86)', stroke: 'rgba(140,175,198,0.5)', color: s.laserOn && s.phase !== 'build' ? '#FFD166' : '#9FB4C4', fs: 10.5, h: 24,
    })

    /* 底部提示 */
    const cText = chipShort(s)
    ctx.save(); ctx.font = `800 10.5px ${FONT}`
    const cw = Math.min(694, ctx.measureText(cText).width + 30)
    ctx.restore()
    chip(ctx, 0, 219, cw, 25, cText, {
      fill: 'rgba(12,18,23,0.86)',
      stroke: s.phase === 'done' ? 'rgba(120,224,150,0.75)' : 'rgba(140,175,198,0.5)',
      color: s.phase === 'done' ? '#9BEFB4' : '#E9F2F7',
      fs: 10.5,
    })

    ctx.restore()
  }

  function chipShort(s) {
    if (s.phase === 'build') return s.msg
    if (s.phase === 'done' && s.mode === 'double') return INTERF_SHORT
    if (s.mode === 'single') {
      const fd = singleFirstDarkMm(s.L)
      const W = singleCentralWidthMm(s.L)
      if (!s.laserOn) return '激光器关着：点右侧「激光器开关」或左边激光器上的红色开关打开，才能看到单缝衍射图样'
      if (s.dragScreen) return `拖动光屏：L = ${s.L.toFixed(2)} m，中央亮纹宽 W = 2λL/a = ${W.toFixed(2)} mm（L 越大，中央亮纹越宽）`
      if (s.dragCursor) {
        const v = s.dragCursor === 'A' ? s.cA : s.cB
        const ok = isOnSingleDark(v, s.L)
        return `拖游标 ${s.dragCursor}：${v.toFixed(1)} mm — ${ok ? '✓ 已对准第一暗纹' : '未对准（对准中央亮纹两侧最暗处）'}`
      }
      if (singleMeasured(s.cA, s.cB, s.L)) {
        const w = s.cB - s.cA
        const a = slitWidthFromCentralW(s.L, w)
        return `✓ 已测出中央亮纹宽 W = ${w.toFixed(2)} mm → a = 2λL/W = ${a.toFixed(3)} mm ≈ ${A_SINGLE.toFixed(2)} mm（单缝越窄，衍射越明显）`
      }
      return `单缝衍射：拖游标 A（${s.cA.toFixed(1)} mm）、B（${s.cB.toFixed(1)} mm）到中央亮纹两侧最暗处（第一暗纹，±${fd.toFixed(2)} mm 附近）`
    }
    const dy = labSpacing(s.L)
    if (!s.laserOn) return '激光器关着：点右侧「激光器开关」或左边激光器上的红色开关打开，才能看到干涉条纹'
    if (s.dragScreen) return `拖动光屏：L = ${s.L.toFixed(2)} m，条纹间距 Δy = ${dy.toFixed(2)} mm（L 越大，条纹越疏）`
    if (s.dragCursor) {
      const v = s.dragCursor === 'A' ? s.cA : s.cB
      const ok = isOnBright(v, s.L)
      return `拖游标 ${s.dragCursor}：${v.toFixed(1)} mm — ${ok ? '✓ 已对准亮纹中心' : '未对准（把它对准红色亮纹的中央）'}`
    }
    const okA = isOnBright(s.cA, s.L)
    const okB = isOnBright(s.cB, s.L)
    const n = Math.round(Math.abs(s.cB - s.cA) / dy)
    if (okA && okB && n >= 3) {
      const row = recordInterfRow(s.rows.length + 1, s.L, s.cA, s.cB)
      if (s.rows.some(r => Math.abs(r.L - s.L) < 0.005)) return `这个屏距 L = ${s.L.toFixed(2)} m 已经记录过：拖光屏换一个 L 再测`
      return `游标已对准亮纹：n = ${n} 个间距 → Δy = ${row.dy.toFixed(2)} mm → λ = d·Δy/L = ${row.lam.toFixed(1)} nm → 可记录这一组`
    }
    return `L = ${s.L.toFixed(2)} m，Δy = ${dy.toFixed(2)} mm：拖动游标 A（${okA ? '✓' : '未对准'}）、B（${okB ? '✓' : '未对准'}）对准两条亮纹中心`
  }

  /* ================= 右侧器材台 ================= */
  const st = S_.current
  const inst = st.installed
  const nextPart = PART_ORDER.find(k => !inst[k])
  const dyNow = labSpacing(st.L)
  const single = st.mode === 'single'
  const okA = single ? isOnSingleDark(st.cA, st.L) : isOnBright(st.cA, st.L)
  const okB = single ? isOnSingleDark(st.cB, st.L) : isOnBright(st.cB, st.L)
  const nNow = Math.round(Math.abs(st.cB - st.cA) / dyNow)
  const singleOk = single && st.cA < 0 && st.cB > 0 && okA && okB
  const wNow = singleOk ? st.cB - st.cA : null
  const aNow = singleOk ? slitWidthFromCentralW(st.L, wNow) : null
  const fdNow = singleFirstDarkMm(st.L)
  const wTheo = singleCentralWidthMm(st.L)
  const measuredLam = (() => {
    if (!okA || !okB || nNow < 1) return null
    const row = recordInterfRow(st.rows.length + 1, st.L, st.cA, st.cB)
    return row.lam
  })()
  const recOk = st.phase === 'explore' && !single && !st.dragScreen && !st.dragCursor && canRecordInterf(st.L, st.cA, st.cB, st.rows, st.laserOn)
  const recordedL = st.rows.some(r => Math.abs(r.L - st.L) < 0.005)
  const phaseColor = { build: AMBER, explore: '#8A6D3B', done: '#2E7D32' }[st.phase]
  const statusHead = {
    build: `① 装配器材（${instCount(st)}/4）`,
    explore: single
      ? (st.laserOn ? '② 单缝衍射：测中央亮纹宽，验证 a = 2λL/W' : '② 打开激光器开关')
      : (st.laserOn ? '② 观察条纹并测量（3 组不同 L）' : '② 打开激光器开关'),
    done: single ? '✓ 单缝衍射观察' : '✓ 实验完成',
  }[st.phase]

  let recordLabel
  if (st.phase === 'explore' && !single) {
    if (!st.laserOn) recordLabel = '先打开激光器开关'
    else if (st.rows.length >= 3) recordLabel = '3 组已记满'
    else if (recordedL) recordLabel = compact ? '这个屏距已测过，换个 L' : '这个屏距 L 已测过，拖光屏换一个 L'
    else if (!okA || !okB) recordLabel = compact ? `先把 ${!okA ? 'A' : 'B'} 对准亮纹中心` : `先把游标 ${!okA ? 'A' : 'B'} 对准亮纹中心`
    else if (nNow < 3) recordLabel = compact ? 'A、B 至少隔 3 个间距' : '游标 A、B 至少相隔 3 个亮纹间距'
    else recordLabel = compact ? `📌 记录这一组（L=${st.L.toFixed(2)} m）` : `📌 记录这一组（L = ${st.L.toFixed(2)} m）`
  }

  const off = !st.laserOn
  const lamVal = off ? '—' : single ? (aNow == null ? '—' : `${aNow.toFixed(3)} mm`) : measuredLam == null ? '—' : `${measuredLam.toFixed(1)} nm`
  const lVal = `${st.L.toFixed(2)} m`
  const dyVal = off ? '—' : single ? (wNow == null ? '—' : `${wNow.toFixed(2)} mm`) : `${dyNow.toFixed(2)} mm`
  const readCards = single
    ? [
      { key: 'l', label: compact ? 'L' : '屏距 L', value: lVal, color: NAVY },
      { key: 'd', label: compact ? 'W 实测' : '中央亮纹宽 W（实测）', value: dyVal, color: RED },
      { key: 'w', label: compact ? 'a 算得' : '缝宽 a = 2λL/W', value: lamVal, color: '#2E7D32' },
    ]
    : [
      { key: 'l', label: compact ? 'L' : '屏距 L', value: lVal, color: NAVY },
      { key: 'd', label: compact ? 'Δy' : '条纹间距 Δy', value: dyVal, color: RED },
      { key: 'w', label: compact ? 'λ' : '测得波长 λ', value: lamVal, color: '#2E7D32' },
    ]

  return (
    <div className="idf" style={{ ...BS.wrap, ...(compact && portrait ? BS.wrapStack : null) }}>
      <div className="idf-canvas" style={{ ...BS.pane, ...(compact && portrait ? BS.paneStack : null) }}>
        <div style={BS.canvasWrap}>
          <canvas
            ref={canvasRef}
            style={BS.canvas}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            onPointerLeave={onLeave}
          />
        </div>
      </div>

      <aside
        className="idf-bench"
        style={{ ...BS.bench, ...(compact ? (portrait ? BS.benchStack : BS.benchCompact) : null) }}
      >
        <div style={BS.benchHead}>
          <span style={{ ...BS.benchTitle, ...(compact ? { fontSize: 12 } : null) }}>🧰 器材台</span>
          <span style={{ ...BS.benchSub, ...(compact ? { fontSize: 9 } : null) }}>
            {compact ? '点卡片装到左边' : '点卡片，装到左边场景'}
          </span>
        </div>

        <div style={{ ...BS.palGrid, ...(compact ? { gap: 4 } : null) }}>
          {PARTS.map(p => {
            const on = !!inst[p.key]
            const isNext = !on && p.key === nextPart && st.phase === 'build'
            const base = compact
              ? (on ? BS.palCardOnSmall : BS.palCardSmall)
              : (on ? BS.palCardOn : BS.palCard)
            return (
              <button
                key={p.key}
                type="button"
                data-part={p.key}
                className={`idf-part${on ? ' is-on' : ''}${isNext ? ' is-next' : ''}`}
                style={{ ...base, ...(isNext ? BS.palCardNext : null) }}
                onClick={() => install(p.key)}
                title={`${p.name}：${p.tip}`}
              >
                <PartThumb kind={p.key} small={compact && !portrait} draw={drawThumb} />
                <span style={BS.palName}>{p.name}{on ? ' ✓' : ''}</span>
              </button>
            )
          })}
        </div>

        <div
          style={{ ...BS.buildStatus, ...(compact ? { padding: '5px 7px', fontSize: 9.5, lineHeight: 1.5, gap: 1 } : null) }}
          data-role="status"
        >
          <b style={{ color: phaseColor, fontSize: compact ? 10.5 : 11 }}>{statusHead}</b>
          <span style={{ color: '#546E7A', lineHeight: 1.55 }}>{st.msg}</span>
        </div>

        {st.phase !== 'build' && inst.slits && (
          <button
            type="button"
            className="idf-mode"
            data-mode={st.mode}
            style={{
              width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
              border: single ? '1px solid #90CAF9' : '1px solid #B0BEC5',
              background: single ? '#E3F2FD' : '#F5F7F9',
              color: single ? '#0D47A1' : '#37474F',
              borderRadius: 9, padding: compact ? '5px 4px' : '7px 6px',
              fontSize: compact ? 10.5 : 11.5, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit',
            }}
            onClick={toggleMode}
          >
            {single ? '🔁 换回双缝片（观察双缝干涉）' : '🔁 换成单缝片（观察单缝衍射）'}
          </button>
        )}

        {st.phase === 'explore' && (
          <>
            <button
              type="button"
              className="idf-switch"
              data-on={st.laserOn ? '1' : '0'}
              style={{
                width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7,
                border: st.laserOn ? '1px solid #EF9A9A' : '1px solid #CFD8DC',
                background: st.laserOn ? '#FFEBEE' : '#ECEFF1',
                color: st.laserOn ? '#B71C1C' : '#546E7A',
                borderRadius: 9, padding: compact ? '5px 4px' : '7px 6px',
                fontSize: compact ? 10.5 : 11.5, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit',
              }}
              onClick={toggleLight}
            >
              <span
                style={{
                  width: 10, height: 10, borderRadius: '50%',
                  background: st.laserOn ? '#FF1744' : '#90A4AE',
                  boxShadow: st.laserOn ? '0 0 7px #FF1744' : 'none',
                  display: 'inline-block',
                }}
              />
              {st.laserOn ? (compact ? '激光器：已打开（点此关闭）' : '激光器开关：● 已打开（点此关闭）') : (compact ? '激光器：已关闭（点此打开）' : '激光器开关：○ 已关闭（点此打开）')}
            </button>

            <div style={{ fontSize: compact ? 9.5 : 10.2, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8, padding: '5px 8px', lineHeight: 1.5 }}>
              ✋ 光屏沿光具座<b>随时可拖</b>（完成后也能拖），刻度尺旁的游标 A、B 也可上下拖（红色开关控制激光）。左上是缝片<b>正面（主视图）</b>小图，光路图是它的<b>俯视图</b>。
            </div>
            {!st.laserOn && (
              <div style={{ fontSize: compact ? 9.5 : 10.5, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8, padding: '5px 8px', lineHeight: 1.5 }}>
                {single
                  ? <>💡 先打开激光器开关；再在左边<b>拖光屏</b>改变屏距 L，<b>拖游标 A、B</b>对准中央亮纹两侧最暗处（第一暗纹），读出 W = B − A。</>
                  : <>💡 先打开激光器开关；再在左边<b>拖光屏</b>改变屏距 L，<b>拖游标 A、B</b>对准两条亮纹中心（相隔 ≥ 3 个间距）。</>}
              </div>
            )}
            {st.laserOn && st.phase === 'explore' && (
              <div style={{ fontSize: compact ? 9.5 : 10.5, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8, padding: '5px 8px', lineHeight: 1.5 }}>
                {single
                  ? <>🎯 单缝衍射：看屏上<b>中央亮纹又宽又亮</b>。屏距 L = {st.L.toFixed(2)} m 时第一暗纹在 ±{fdNow.toFixed(2)} mm，中央亮纹宽 W ≈ {wTheo.toFixed(2)} mm。把 A、B 分别对准左右第一暗纹，验证 a = 2λL/W（标注 a = 0.10 mm）；再拖光屏看 L 变大时 W 的变化。</>
                  : <>🎯 换 3 个不同屏距 L（0.40~0.90 m）各测一组：λ = d·Δy/L（d = 0.20 mm，Δy = Δx / n）→ 看算出的 λ 是否相同。</>}
              </div>
            )}

            {!single && (
              <button
                type="button"
                className="idf-record"
                style={{ ...BS.primary, ...(recOk ? null : BS.primaryBusy), ...(compact ? { fontSize: 10.5, padding: '6px 3px' } : null) }}
                disabled={!recOk}
                onClick={record}
              >
                {recordLabel}
              </button>
            )}
          </>
        )}

        {st.phase !== 'build' && (
          <div style={BS.readRow}>
            {readCards.map(c => (
              <div key={c.key} style={{ ...BS.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8.5 } : null) }}>
                <span>{c.label}</span>
                <b style={{ color: c.color, fontSize: compact ? 10.5 : 11.5, lineHeight: 1.3 }}>{c.value}</b>
              </div>
            ))}
          </div>
        )}

        {st.phase !== 'build' && !single && (
          <div style={BS.tableBox}>
            <div style={BS.tableTitle}>{compact ? '📒 实验记录' : '📒 实验记录（3 组不同屏距 L）'}</div>
            <table style={{ ...BS.table, ...(compact ? { fontSize: 8.6 } : { fontSize: 9.8 }) }}>
              <colgroup>
                <col style={{ width: 17 }} />
                <col style={{ width: compact ? '19%' : '20%' }} />
                <col style={{ width: compact ? '13%' : '14%' }} />
                <col style={{ width: compact ? '23%' : '24%' }} />
                <col />
              </colgroup>
              <thead>
                <tr>
                  <th style={BS.th}>#</th>
                  <th style={BS.th}>L</th>
                  <th style={BS.th}>n</th>
                  <th style={BS.th}>Δy</th>
                  <th style={BS.th}>λ</th>
                </tr>
              </thead>
              <tbody>
                {st.rows.length === 0 && (
                  <tr>
                    <td colSpan={5} style={BS.tdEmpty}>
                      还没有记录：打开激光器开关，拖光屏改 L，拖游标 A、B 对准亮纹中心，3 个不同 L 各记一组
                    </td>
                  </tr>
                )}
                {st.rows.map(r => (
                  <tr key={r.no}>
                    <td style={BS.td}>{r.no}</td>
                    <td style={{ ...BS.td, color: NAVY, fontWeight: 700 }}>{r.L.toFixed(2)} m</td>
                    <td style={BS.td}>{r.n}</td>
                    <td style={{ ...BS.td, color: RED, fontWeight: 700 }}>{r.dy.toFixed(2)} mm</td>
                    <td style={{ ...BS.td, color: '#2E7D32', fontWeight: 700 }}>{r.lam.toFixed(1)} nm</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {st.phase !== 'build' && single && (
          <div style={BS.tableBox} data-role="single-notes">
            <div style={BS.tableTitle}>{compact ? '🔎 单缝衍射（观察 + 验证）' : '🔎 单缝衍射（观察 + 验证缝宽）'}</div>
            <div style={{ fontSize: compact ? 9 : 9.8, color: '#37474F', lineHeight: 1.6, padding: '4px 6px' }}>
              单缝片标注 a = {A_SINGLE.toFixed(2)} mm，红光 λ = 650 nm。屏上图案：<b>中央亮纹又宽又亮</b>，两侧亮纹约为中央的一半宽、亮度迅速变暗。
              <br />拖光屏改 L（0.40~0.90 m）：L = 0.40 m 时 W ≈ {singleCentralWidthMm(0.40).toFixed(2)} mm，L = 0.90 m 时 W ≈ {singleCentralWidthMm(0.90).toFixed(2)} mm —— <b>L 越大、缝越窄，衍射越明显</b>。
              <br />{!st.laserOn
                ? '打开激光器开关后，屏上出现红色单缝衍射图样。'
                : singleOk
                  ? `✓ 实测中央亮纹宽 W = B − A = ${wNow.toFixed(2)} mm，算得 a = 2λL/W = ${aNow.toFixed(3)} mm，与标注的 ${A_SINGLE.toFixed(2)} mm 一致。`
                  : `当前 L = ${st.L.toFixed(2)} m：把游标 A 拖到中央亮纹左侧最暗处、B 拖到右侧最暗处（第一暗纹在 ±${fdNow.toFixed(2)} mm 附近）。`}
            </div>
          </div>
        )}

        {st.phase === 'done' && (
          <div style={BS.conclusion} data-role="conclusion">
            <b style={{ color: '#2E7D32' }}>结论：</b>{INTERF_CONCLUSION}
          </div>
        )}

        <button type="button" className="idf-reset" style={BS.resetBtn} onClick={reset}>↺ 重新开始</button>
      </aside>
    </div>
  )
}

/* ================= 器材台缩略图（96×44） ================= */
function drawThumb(ctx, kind) {
  ctx.save()
  if (kind === 'bench') {
    const g = ctx.createLinearGradient(0, 16, 0, 30)
    g.addColorStop(0, '#F2F6F9'); g.addColorStop(1, '#B4C0C9')
    ctx.fillStyle = g
    ctx.beginPath(); ctx.roundRect(10, 16, 76, 14, 3); ctx.fill()
    ctx.strokeStyle = '#7A8B97'; ctx.lineWidth = 1.2; ctx.stroke()
    ctx.strokeStyle = '#37474F'; ctx.lineWidth = 1
    for (let x = 14; x <= 82; x += 7) {
      const major = (x - 14) % 28 === 0
      ctx.beginPath(); ctx.moveTo(x, 17); ctx.lineTo(x, 17 + (major ? 8 : 4)); ctx.stroke()
    }
  } else if (kind === 'laser') {
    const g = ctx.createLinearGradient(0, 15, 0, 29)
    g.addColorStop(0, '#5B6B7A'); g.addColorStop(0.4, '#34424F'); g.addColorStop(1, '#1A232C')
    ctx.fillStyle = g
    ctx.beginPath(); ctx.roundRect(14, 15, 54, 14, 4); ctx.fill()
    ctx.strokeStyle = '#141C24'; ctx.lineWidth = 1.1; ctx.stroke()
    const tg = ctx.createLinearGradient(0, 17, 0, 27)
    tg.addColorStop(0, '#EEF2F5'); tg.addColorStop(1, '#6E7B86')
    ctx.fillStyle = tg
    ctx.beginPath(); ctx.roundRect(68, 16.5, 12, 11, 2.5); ctx.fill()
    ctx.strokeStyle = '#2E3A44'; ctx.lineWidth = 0.9; ctx.stroke()
    ctx.beginPath(); ctx.arc(81, 22, 2, 0, Math.PI * 2); ctx.fillStyle = '#FF5252'; ctx.fill()
    ctx.fillStyle = '#E9C34B'
    ctx.beginPath(); ctx.roundRect(34, 19, 22, 6.5, 1.6); ctx.fill()
    ctx.beginPath(); ctx.arc(22, 22, 3.4, 0, Math.PI * 2); ctx.fillStyle = '#FF5252'; ctx.fill()
    ctx.strokeStyle = '#ECEFF1'; ctx.lineWidth = 1; ctx.stroke()
  } else if (kind === 'slits') {
    ctx.fillStyle = '#1F2933'
    ctx.beginPath(); ctx.roundRect(42, 6, 12, 32, 2.5); ctx.fill()
    ctx.strokeStyle = '#0E151C'; ctx.lineWidth = 1; ctx.stroke()
    for (const dy of [-4, 4]) {
      ctx.fillStyle = '#FFF6D8'
      ctx.fillRect(44.5, 22 + dy - 1.4, 7, 2.8)
      ctx.fillStyle = '#FF5252'
      ctx.fillRect(45.5, 22 + dy - 0.9, 5, 1.8)
    }
    ctx.save()
    ctx.shadowColor = '#FF5252'; ctx.shadowBlur = 6
    ctx.strokeStyle = '#FF8A80'; ctx.lineWidth = 1; ctx.setLineDash([3, 3])
    ctx.beginPath(); ctx.moveTo(55, 18); ctx.lineTo(82, 9); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(55, 26); ctx.lineTo(82, 35); ctx.stroke()
    ctx.restore()
  } else if (kind === 'screen') {
    ctx.fillStyle = '#B0BEC5'
    ctx.beginPath(); ctx.roundRect(30, 5, 26, 34, 3); ctx.fill()
    ctx.strokeStyle = '#607D8B'; ctx.lineWidth = 1.1; ctx.stroke()
    ctx.fillStyle = '#FFFCF7'
    ctx.fillRect(32, 7, 18, 30)
    for (let i = 0; i < 9; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(214,32,32,0.92)' : 'rgba(214,32,32,0.12)'
      ctx.fillRect(33, 9 + i * 3.1, 16, 3.1)
    }
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(58, 7, 10, 30)
    ctx.strokeStyle = '#90A4AE'; ctx.lineWidth = 0.7; ctx.strokeRect(58, 7, 10, 30)
    ctx.strokeStyle = '#37474F'; ctx.lineWidth = 0.8
    for (let y = 9; y <= 36; y += 3) {
      ctx.beginPath(); ctx.moveTo(58, y); ctx.lineTo(62, y); ctx.stroke()
    }
  }
  ctx.restore()
}