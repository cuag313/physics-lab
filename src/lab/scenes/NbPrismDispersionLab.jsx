import { useRef } from 'react'
import { useCompactUI } from '../utils/compactUI'
import { chip } from './brownianRig'
import {
  LAB, LAB_SRC_DIR, labSpectrum, canRecordPrism, recordPrismRow, prismDone,
  prismVertsRot, PRISM_CONCLUSION, PRISM_SHORT,
} from './prismDispersionModel'
import {
  FONT, BS, clamp, drawTag, drawReadTag, drawOutlinedText, drawDeskBackdrop,
  useNbCanvas, usePortrait, PartThumb,
} from './nbOpticsKit'

/**
 * NbPrismDispersionLab — 三棱镜色散 · Tab2「自己动手」
 * 左实验场景（720×480 俯视，1 cm = 20 px）+ 右器材台。
 *
 * 实物 1:1：白纸（实验底纸 30.6×16.3 cm）、等边玻璃三棱镜（边长 5 cm = 100 px，顶角 60°，
 * n(红) = 1.510 ~ n(紫) = 1.531）、白光光源（带出光缝和按钮开关，沿 20° 仰角射出白光）、
 * 白屏（光屏 18×15 cm，立在右侧承接光带）。
 *
 * 光路：白光射入棱镜左斜面（入射点、入射角 i₁ 实时计算）→ 玻璃内七色光按各自折射率 n(λ) 折射 →
 *   从右斜面射出（出射后色散张角放大 3.5× 便于观察，角度数值为真实值）→ 落在光屏上形成上红下紫的七色光带。
 * 阶段 build → explore → done：build 按顺序装 4 件（白纸 → 三棱镜 → 白光光源 → 光屏，乱序拦截 + ghost 虚位）；
 *   explore 打开/关闭 `.pds-switch`（也可点画布上光源开关；关掉光束和光带消失、读数 —、记录禁用），
 *   按住三棱镜拖动使其绕重心转动（1° 档，−14°~15°，对应 i₁ ≈ 36°~65°），
 *   `.pds-record` 在不同入射角各记录一组（共 3 组），记满 → done 出结论。
 */

const DESK_Y = 204
const RED = '#C62828'
const NAVY = '#1565C0'
const PURPLE = '#6A1B9A'
const AMBER = '#B45309'

const PART_ORDER = ['paper', 'prism', 'source', 'screen']
const PARTS = [
  { key: 'paper', name: '白纸', tip: '白纸（实验底纸）：铺在实验桌上，给三棱镜、光源和光屏定位，也便于看清光斑' },
  { key: 'prism', name: '三棱镜', tip: '等边玻璃三棱镜：边长 5 cm，顶角 60°，n(红) = 1.510 ~ n(紫) = 1.531' },
  { key: 'source', name: '白光光源', tip: '白光光源（带开关和光束缝）：沿 20° 仰角射出一束白光，射向棱镜左斜面' },
  { key: 'screen', name: '光屏', tip: '白屏（光屏）：立在右侧，用来承接从棱镜射出的七色光带' },
]
const PART_NAME = Object.fromEntries(PARTS.map(p => [p.key, p.name]))
const INIT_MSG = '先把器材按顺序放到左边实验台上（白纸 → 三棱镜 → 白光光源 → 光屏）。'

const instCount = s => PART_ORDER.reduce((n, k) => n + (s.installed[k] ? 1 : 0), 0)
const d = LAB_SRC_DIR
const DEG = 180 / Math.PI

/* 光源开关（画布上按钮）中心：光源本地坐标 (−50, 0) → 设计坐标 */
const KNOB = { x: LAB.srcX + d.x * -50, y: LAB.srcY + d.y * -50 }
const KNOB_R = 15

function hexRgb(hex) {
  const h = hex.replace('#', '')
  return `${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)}`
}

/** 三棱镜三角形三个顶点（设计坐标） */
function prismPoints(rot) {
  const V = prismVertsRot(LAB.sidePx, rot)
  return {
    A: { x: V.A.x + LAB.cx, y: V.A.y + LAB.cy },
    B: { x: V.B.x + LAB.cx, y: V.B.y + LAB.cy },
    C: { x: V.C.x + LAB.cx, y: V.C.y + LAB.cy },
  }
}

function pointInPrism(p, rot) {
  const { A, B, C } = prismPoints(rot)
  const sign = (a, b, c) => (a.x - c.x) * (b.y - c.y) - (b.x - c.x) * (a.y - c.y)
  const d1 = sign(p, A, B)
  const d2 = sign(p, B, C)
  const d3 = sign(p, C, A)
  const neg = d1 < 0 || d2 < 0 || d3 < 0
  const pos = d1 > 0 || d2 > 0 || d3 > 0
  return !(neg && pos)
}

/* ================= 场景绘制 ================= */

function drawPaper(ctx) {
  ctx.save()
  ctx.fillStyle = 'rgba(30,50,70,0.10)'
  ctx.beginPath(); ctx.roundRect(-304, -126, 612, 322, 10); ctx.fill()
  const g = ctx.createLinearGradient(0, -132, 0, 194)
  g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, '#F4F7F9')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.roundRect(-308, -132, 612, 326, 10); ctx.fill()
  ctx.strokeStyle = 'rgba(144,164,174,0.65)'; ctx.lineWidth = 1.3; ctx.stroke()
  /* 1 cm 淡网格（20 px） */
  ctx.strokeStyle = 'rgba(176,190,197,0.22)'; ctx.lineWidth = 0.7
  for (let x = -300; x <= 300; x += 20) {
    ctx.beginPath(); ctx.moveTo(x, -128); ctx.lineTo(x, 190); ctx.stroke()
  }
  for (let y = -120; y <= 190; y += 20) {
    ctx.beginPath(); ctx.moveTo(-304, y); ctx.lineTo(300, y); ctx.stroke()
  }
  drawOutlinedText(ctx, '白纸（实验底纸）', -298, 182, '#78909C', { fs: 9.2, align: 'left', weight: 700 })
  ctx.restore()
}

function drawPrismBody(ctx, rot, alpha = 1) {
  const { A, B, C } = prismPoints(rot)
  ctx.save()
  ctx.globalAlpha *= alpha
  /* 桌面投影 */
  ctx.save()
  ctx.translate(5, 7)
  ctx.fillStyle = 'rgba(24,48,68,0.16)'
  ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.lineTo(C.x, C.y); ctx.closePath(); ctx.fill()
  ctx.restore()
  /* 玻璃体：左上亮、右下青 */
  const g = ctx.createLinearGradient(A.x, A.y, C.x, C.y)
  g.addColorStop(0, 'rgba(232,247,253,0.95)')
  g.addColorStop(0.45, 'rgba(176,222,242,0.72)')
  g.addColorStop(1, 'rgba(126,194,228,0.90)')
  ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.lineTo(C.x, C.y); ctx.closePath()
  ctx.fillStyle = g; ctx.fill()
  ctx.lineJoin = 'round'
  ctx.strokeStyle = 'rgba(18,96,134,0.95)'; ctx.lineWidth = 2.2; ctx.stroke()
  /* 内侧棱边高光（玻璃厚度感） */
  const k = 0.90
  const A2 = { x: LAB.cx + (A.x - LAB.cx) * k, y: LAB.cy + (A.y - LAB.cy) * k }
  const B2 = { x: LAB.cx + (B.x - LAB.cx) * k, y: LAB.cy + (B.y - LAB.cy) * k }
  const C2 = { x: LAB.cx + (C.x - LAB.cx) * k, y: LAB.cy + (C.y - LAB.cy) * k }
  ctx.beginPath(); ctx.moveTo(A2.x, A2.y); ctx.lineTo(B2.x, B2.y); ctx.lineTo(C2.x, C2.y); ctx.closePath()
  ctx.strokeStyle = 'rgba(255,255,255,0.72)'; ctx.lineWidth = 1.3; ctx.stroke()
  /* 左斜面反光条 */
  const mx = (A.x + B.x) / 2
  const my = (A.y + B.y) / 2
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.6; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(mx + 7, my - 10); ctx.lineTo(mx + 12, my + 2); ctx.stroke()
  /* 顶点 A 处小角标 60° */
  drawOutlinedText(ctx, '60°', LAB.cx + (A.x - LAB.cx) * 0.80 + 1, LAB.cy + (A.y - LAB.cy) * 0.80 + 10, 'rgba(13,71,101,0.85)', { fs: 7.4, lw: 2.2 })
  ctx.restore()
}

function drawSource(ctx, on, clock) {
  const ang = Math.atan2(d.y, d.x)
  ctx.save()
  ctx.translate(LAB.srcX, LAB.srcY)
  ctx.rotate(ang)
  /* 投影 */
  ctx.fillStyle = 'rgba(20,32,44,0.18)'
  ctx.beginPath(); ctx.roundRect(-71, -11, 66, 30, 7); ctx.fill()
  /* 机身 */
  const g = ctx.createLinearGradient(0, -16, 0, 16)
  g.addColorStop(0, '#5B6B7A'); g.addColorStop(0.35, '#34424F'); g.addColorStop(1, '#1A232C')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.roundRect(-72, -15, 60, 30, 6); ctx.fill()
  ctx.strokeStyle = '#141C24'; ctx.lineWidth = 1.2; ctx.stroke()
  /* 散热槽 */
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.4
  for (let i = 0; i < 4; i++) {
    ctx.beginPath(); ctx.moveTo(-62 + i * 6, -11); ctx.lineTo(-62 + i * 6, 11); ctx.stroke()
  }
  /* 金属出光筒 */
  const tg = ctx.createLinearGradient(0, -9, 0, 9)
  tg.addColorStop(0, '#EEF2F5'); tg.addColorStop(0.5, '#A8B4BE'); tg.addColorStop(1, '#5E6A75')
  ctx.fillStyle = tg
  ctx.beginPath(); ctx.roundRect(-16, -9, 18, 18, 3); ctx.fill()
  ctx.strokeStyle = '#2E3A44'; ctx.lineWidth = 1; ctx.stroke()
  /* 出光缝 */
  ctx.beginPath(); ctx.ellipse(2, 0, 3.2, 7.2, 0, 0, Math.PI * 2)
  ctx.fillStyle = on ? '#FFFDE7' : '#39454F'; ctx.fill()
  ctx.strokeStyle = '#26303A'; ctx.lineWidth = 1; ctx.stroke()
  if (on) {
    const pulse = 0.7 + 0.3 * Math.abs(Math.sin(clock * 4.2))
    ctx.save()
    ctx.globalAlpha *= pulse
    const ag = ctx.createRadialGradient(3, 0, 0, 3, 0, 22)
    ag.addColorStop(0, 'rgba(255,250,205,0.95)'); ag.addColorStop(0.4, 'rgba(255,241,158,0.42)'); ag.addColorStop(1, 'rgba(255,236,150,0)')
    ctx.fillStyle = ag
    ctx.beginPath(); ctx.arc(3, 0, 22, 0, Math.PI * 2); ctx.fill()
    ctx.restore()
  }
  /* 机身铭牌 */
  ctx.fillStyle = 'rgba(233,195,75,0.9)'
  ctx.beginPath(); ctx.roundRect(-44, -6.5, 22, 13, 2); ctx.fill()
  ctx.fillStyle = '#2A2208'; ctx.font = `800 6.4px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.fillText('白光', -33, 0.4)
  ctx.restore()

  /* 开关按钮（固定方向，画在设计坐标里方便点按） */
  ctx.save()
  ctx.beginPath(); ctx.arc(KNOB.x, KNOB.y, KNOB_R, -0.35, Math.PI + 0.35, false)
  ctx.strokeStyle = 'rgba(20,30,40,0.35)'; ctx.lineWidth = 1; ctx.stroke()
  ctx.restore()
  drawOutlinedText(ctx, '白光光源', -236, 78, '#37474F', { fs: 9.4 })
  drawOutlinedText(ctx, on ? '开关：开' : '点此开关', KNOB.x, KNOB.y + 25, on ? '#C62828' : '#607D8B', { fs: 8.2, lw: 2.4 })
}

/** 光源开关按钮（画在光源上层，方便看清颜色变化） */
function drawKnob(ctx, on) {
  ctx.save()
  ctx.fillStyle = on ? 'rgba(255,82,82,0.22)' : 'rgba(0,0,0,0.08)'
  ctx.beginPath(); ctx.arc(KNOB.x, KNOB.y, 12.5, 0, Math.PI * 2); ctx.fill()
  ctx.beginPath(); ctx.arc(KNOB.x, KNOB.y, 8.2, 0, Math.PI * 2)
  ctx.fillStyle = on ? '#FF5252' : '#B0BEC5'; ctx.fill()
  ctx.strokeStyle = '#ECEFF1'; ctx.lineWidth = 1.6; ctx.stroke()
  ctx.beginPath(); ctx.arc(KNOB.x, KNOB.y, 8.2, 0, Math.PI * 2)
  ctx.strokeStyle = 'rgba(38,50,56,0.75)'; ctx.lineWidth = 1; ctx.stroke()
  /* 电源符号 */
  ctx.strokeStyle = on ? '#FFFFFF' : '#546E7A'; ctx.lineWidth = 1.5; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.arc(KNOB.x, KNOB.y + 0.6, 3.4, -Math.PI * 0.72, Math.PI * 1.72, false); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(KNOB.x, KNOB.y - 4.4); ctx.lineTo(KNOB.x, KNOB.y - 0.6); ctx.stroke()
  ctx.restore()
}

const SCR = { x: LAB.screenX, top: LAB.screenTop, bot: LAB.screenBottom, w: LAB.screenW }

function drawScreen(ctx) {
  const { top, bot, w } = SCR
  ctx.save()
  /* 投影 */
  ctx.fillStyle = 'rgba(24,48,68,0.14)'
  ctx.beginPath(); ctx.roundRect(SCR.x - 1, top - 2, w + 22, bot - top + 14, 5); ctx.fill()
  /* 外框 */
  const fg = ctx.createLinearGradient(SCR.x - 6, 0, SCR.x + w + 6, 0)
  fg.addColorStop(0, '#B0BEC5'); fg.addColorStop(0.5, '#ECEFF1'); fg.addColorStop(1, '#90A4AE')
  ctx.fillStyle = fg
  ctx.beginPath(); ctx.roundRect(SCR.x - 4, top - 6, w + 8, bot - top + 12, 5); ctx.fill()
  ctx.strokeStyle = '#607D8B'; ctx.lineWidth = 1.4; ctx.stroke()
  /* 白色屏面（朝左，承接光线） */
  const pg = ctx.createLinearGradient(SCR.x, 0, SCR.x + w, 0)
  pg.addColorStop(0, '#FFFFFF'); pg.addColorStop(1, '#E6ECF0')
  ctx.fillStyle = pg
  ctx.fillRect(SCR.x + 1, top, w - 2, bot - top)
  ctx.strokeStyle = 'rgba(120,144,156,0.5)'; ctx.lineWidth = 0.8
  ctx.strokeRect(SCR.x + 1, top, w - 2, bot - top)
  /* 底部支脚 */
  ctx.fillStyle = '#78909C'
  ctx.beginPath(); ctx.roundRect(SCR.x - 8, bot + 5, 14, 7, 2.5); ctx.fill()
  ctx.beginPath(); ctx.roundRect(SCR.x + w - 6, bot + 5, 14, 7, 2.5); ctx.fill()
  ctx.strokeStyle = '#455A64'; ctx.lineWidth = 1; ctx.stroke()
  ctx.restore()
}

function drawGhost(ctx, key, clock) {
  if (!key) return
  const a = 0.45 + 0.3 * Math.abs(Math.sin(clock * 3.4))
  const col = `rgba(196,112,24,${Math.min(1, a + 0.35)})`
  ctx.save()
  ctx.strokeStyle = `rgba(230,126,20,${a})`
  ctx.fillStyle = 'rgba(255,183,77,0.10)'
  ctx.lineWidth = 1.9
  ctx.setLineDash([7, 5])
  if (key === 'paper') {
    ctx.beginPath(); ctx.roundRect(-308, -132, 612, 326, 10); ctx.fill(); ctx.stroke()
    drawOutlinedText(ctx, '白纸铺这里（实验底纸 30.6 × 16.3 cm）', 0, -148, col, { fs: 11 })
  } else if (key === 'prism') {
    const { A, B, C } = prismPoints(0)
    ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.lineTo(C.x, C.y); ctx.closePath()
    ctx.fill(); ctx.stroke()
    drawOutlinedText(ctx, '三棱镜放这里（边长 5 cm，顶角 60°）', LAB.cx, 24, col, { fs: 11 })
  } else if (key === 'source') {
    ctx.save()
    ctx.translate(LAB.srcX, LAB.srcY); ctx.rotate(Math.atan2(d.y, d.x))
    ctx.beginPath(); ctx.roundRect(-72, -15, 74, 30, 6); ctx.fill(); ctx.stroke()
    ctx.restore()
    drawOutlinedText(ctx, '白光光源放这里（出光缝对准棱镜左斜面）', -206, 70, col, { fs: 11 })
  } else if (key === 'screen') {
    ctx.beginPath(); ctx.roundRect(SCR.x - 4, SCR.top - 6, SCR.w + 8, SCR.bot - SCR.top + 12, 5); ctx.fill(); ctx.stroke()
    drawOutlinedText(ctx, '光屏立这里', SCR.x + 10, SCR.top - 22, col, { fs: 11 })
  }
  ctx.setLineDash([])
  ctx.restore()
}

/** 白色入射光束（外晕 + 淡黄 + 亮白芯） */
function drawWhiteBeam(ctx, a, b) {
  ctx.save()
  ctx.lineCap = 'round'
  const seg = (lw, style) => {
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y)
    ctx.lineWidth = lw; ctx.strokeStyle = style; ctx.stroke()
  }
  seg(9, 'rgba(255,240,180,0.22)')
  seg(4.8, 'rgba(255,247,205,0.75)')
  seg(2.3, '#FFFFFF')
  /* 箭头 */
  const ang = Math.atan2(b.y - a.y, b.x - a.x)
  const mx = a.x + (b.x - a.x) * 0.56
  const my = a.y + (b.y - a.y) * 0.56
  ctx.translate(mx, my); ctx.rotate(ang)
  ctx.beginPath()
  ctx.moveTo(8, 0); ctx.lineTo(-4.4, -4.6); ctx.lineTo(-1.8, 0); ctx.lineTo(-4.4, 4.6); ctx.closePath()
  ctx.fillStyle = 'rgba(255,255,255,0.96)'; ctx.fill()
  ctx.restore()
}

function drawColorRay(ctx, a, b, color, w = 2.0, arrow = true) {
  const rgb = hexRgb(color)
  ctx.save()
  ctx.lineCap = 'round'
  ctx.strokeStyle = `rgba(${rgb},0.16)`; ctx.lineWidth = w * 3.2
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke()
  ctx.strokeStyle = color; ctx.lineWidth = w
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke()
  if (arrow) {
    const ang = Math.atan2(b.y - a.y, b.x - a.x)
    const mx = a.x + (b.x - a.x) * 0.52
    const my = a.y + (b.y - a.y) * 0.52
    ctx.translate(mx, my); ctx.rotate(ang)
    ctx.beginPath()
    ctx.moveTo(8.4, 0); ctx.lineTo(-4.2, -4.3); ctx.lineTo(-1.6, 0); ctx.lineTo(-4.2, 4.3); ctx.closePath()
    ctx.fillStyle = color; ctx.fill()
  }
  ctx.restore()
}

/** 光路：白光入射 + 棱镜内七色折射 + 出射七色扇形 + 法线与入射角 i₁ */
function drawOptics(ctx, s) {
  const sp = labSpectrum(s.rot)
  const g = sp[3]
  const entry = g.entry
  const exitG = g.exit

  /* 入射点处法线与 i₁ 弧 */
  const { A, B } = prismPoints(s.rot)
  let ex = B.x - A.x
  let ey = B.y - A.y
  const el = Math.hypot(ex, ey) || 1
  let N = { x: ey / el, y: -ex / el }
  if ((LAB.cx - A.x) * N.x + (LAB.cy - A.y) * N.y > 0) N = { x: -N.x, y: -N.y }
  ctx.save()
  ctx.strokeStyle = 'rgba(55,71,79,0.78)'; ctx.lineWidth = 1.2; ctx.setLineDash([5, 4])
  ctx.beginPath()
  ctx.moveTo(entry.x + N.x * 40, entry.y + N.y * 40)
  ctx.lineTo(entry.x - N.x * 22, entry.y - N.y * 22)
  ctx.stroke()
  ctx.setLineDash([])
  const aIn = Math.atan2(-d.y, -d.x)
  let aN = Math.atan2(N.y, N.x)
  while (aN < aIn) aN += Math.PI * 2
  ctx.strokeStyle = RED; ctx.lineWidth = 1.7
  ctx.beginPath(); ctx.arc(entry.x, entry.y, 25, aIn, aN, false); ctx.stroke()
  ctx.restore()
  const mid = (aIn + aN) / 2
  drawOutlinedText(ctx, `i₁ = ${g.i1.toFixed(0)}°`, entry.x + 46 * Math.cos(mid), entry.y + 46 * Math.sin(mid), '#C62828', { fs: 9.8 })
  drawOutlinedText(ctx, '法线', entry.x + N.x * 54, entry.y + N.y * 54, '#455A64', { fs: 8.6 })

  /* 白光入射（出光缝 → 入射点） */
  const P0 = { x: LAB.srcX + d.x * 5, y: LAB.srcY + d.y * 5 }
  drawWhiteBeam(ctx, P0, entry)
  drawOutlinedText(ctx, '白光', P0.x + 52, P0.y - 15, '#8A6A00', { fs: 9.4 })

  /* 棱镜内：七色细线（真实出口位置） */
  sp.forEach(c => {
    if (!c.exit) return
    ctx.save()
    ctx.strokeStyle = c.color; ctx.lineWidth = 1.9; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(entry.x, entry.y); ctx.lineTo(c.exit.x, c.exit.y); ctx.stroke()
    ctx.restore()
  })

  /* 出射：七色光线射向光屏 */
  sp.forEach(c => {
    if (!c.exit || !c.dirDraw) return
    let end
    const k = (LAB.screenX - c.exit.x) / c.dirDraw.x
    if (k > 0) end = { x: LAB.screenX, y: c.exit.y + c.dirDraw.y * k }
    else end = { x: c.exit.x + c.dirDraw.x * 180, y: c.exit.y + c.dirDraw.y * 180 }
    drawColorRay(ctx, c.exit, end, c.color, 2.0, true)
    /* 出口处小亮点 */
    ctx.save()
    ctx.fillStyle = c.color
    ctx.beginPath(); ctx.arc(c.exit.x, c.exit.y, 1.8, 0, Math.PI * 2); ctx.fill()
    ctx.restore()
  })

  /* 标签：放在最下方紫光光线的下侧，避免压住七色光线 */
  const v = sp[6]
  let labelY = exitG.y + 70
  if (v.exit && v.dirDraw && v.dirDraw.x > 0.05) {
    const kx = (108 - v.exit.x) / v.dirDraw.x
    labelY = v.exit.y + v.dirDraw.y * kx + 14
  }
  drawOutlinedText(ctx, '七色光（上红下紫）', 108, labelY, '#37474F', { fs: 9.6 })
  drawOutlinedText(ctx, '三棱镜', LAB.cx, 22, '#0D47A1', { fs: 9.4 })
}

/** 光屏上的七色光带 + 红/紫标注 */
function drawBand(ctx, s) {
  const sp = labSpectrum(s.rot)
  const x0 = SCR.x + 2
  const bw = SCR.w - 4
  ctx.save()
  sp.forEach((c, i) => {
    if (c.screenY == null || !c.onScreen) return
    const top = i === 0 ? c.screenY - 1.4 : (sp[i - 1].screenY + c.screenY) / 2
    const bot = i === sp.length - 1 ? c.screenY + 1.4 : (c.screenY + sp[i + 1].screenY) / 2
    ctx.fillStyle = c.color
    ctx.fillRect(x0, top, bw, Math.max(1, bot - top))
  })
  /* 光带外晕 */
  if (sp[0].screenY != null && sp[6].screenY != null) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2
    ctx.strokeRect(x0 + 1, sp[0].screenY - 2, bw - 2, sp[6].screenY - sp[0].screenY + 4)
  }
  ctx.restore()
  if (sp[0].screenY != null) drawOutlinedText(ctx, '红', SCR.x + SCR.w + 12, sp[0].screenY, RED, { fs: 9.6, align: 'left' })
  if (sp[6].screenY != null) drawOutlinedText(ctx, '紫', SCR.x + SCR.w + 12, sp[6].screenY, PURPLE, { fs: 9.6, align: 'left' })
}

/* ================= 组件 ================= */

export default function NbPrismDispersionLab() {
  const compact = useCompactUI()
  const portrait = usePortrait()
  const S_ = useRef({
    phase: 'build',
    installed: { paper: false, prism: false, source: false, screen: false },
    msg: INIT_MSG,
    lightOn: false,
    rot: LAB.rotDefault,
    rows: [],
    drag: false,
    dragA0: 0,
    dragRot0: 0,
    clock: 0,
  })

  const keyFn = s => `${s.phase}|${s.rot}|${s.lightOn ? 1 : 0}|${s.rows.length}|${s.drag ? 1 : 0}|${PART_ORDER.map(k => (s.installed[k] ? 1 : 0)).join('')}|${s.msg}`
  const { canvasRef, bump, toDesign } = useNbCanvas(S_, draw, keyFn)

  function install(key) {
    const s = S_.current
    if (s.phase !== 'build' || s.installed[key]) return
    const nextPart = PART_ORDER.find(k => !s.installed[k])
    if (key !== nextPart) {
      s.msg = `先放「${PART_NAME[nextPart]}」：器材要按顺序一件一件放到左边实验台上。`
      bump(); return
    }
    s.installed[key] = true
    if (key === 'paper') s.msg = '白纸铺好了（实验底纸 30.6 × 16.3 cm）。接着把等边三棱镜放到白纸中间偏左。'
    else if (key === 'prism') s.msg = '三棱镜放好了（边长 5 cm，顶角 60°）。接着放白光光源：让出光缝正对棱镜左侧斜面。'
    else if (key === 'source') s.msg = '白光光源放好了（出光口带开关）。最后把光屏立在白纸右侧，用来承接七色光带。'
    if (PART_ORDER.every(k => s.installed[k])) {
      s.phase = 'explore'
      s.lightOn = false
      s.rot = LAB.rotDefault
      s.rows = []
      s.msg = '器材装好了。先打开白光光源开关（右侧按钮，或点左边光源上的红色开关），再按住三棱镜拖动，改变入射角。'
    }
    bump()
  }

  function toggleLight() {
    const s = S_.current
    if (s.phase === 'build' || !s.installed.source) return
    s.lightOn = !s.lightOn
    if (s.lightOn) {
      const g = labSpectrum(s.rot)[3]
      s.msg = s.rows.length === 0
        ? `白光光源亮了！一束白光射到三棱镜左侧斜面上（i₁ = ${g.i1.toFixed(0)}°），光屏上出现上红下紫的七色光带。按住三棱镜拖动，改变入射角看看光带怎样变化。`
        : `白光光源重新打开：i₁ = ${g.i1.toFixed(0)}°，绿光偏向角 δ = ${g.dev.toFixed(1)}°。`
    } else {
      s.msg = '白光光源关掉了：光束和光屏上的彩色光带都消失，读数不显示。需要观察时再按一下开关打开。'
    }
    bump()
  }

  function record() {
    const s = S_.current
    if (s.phase !== 'explore') return
    if (!canRecordPrism(s.rot, s.rows, s.lightOn)) return
    const row = recordPrismRow(s.rows.length + 1, s.rot)
    s.rows.push(row)
    if (prismDone(s.rows)) {
      s.phase = 'done'
      s.msg = '✓ 三组都记录好了！每一组都是：紫光偏向角最大、红光偏向角最小，光屏上始终是上红下紫。'
    } else {
      s.msg = `✓ 已记录第 ${row.no} 组：i₁ = ${row.i1}°，绿光 δ = ${row.dev}°，紫光 δ = ${row.devViolet}°、红光 δ = ${row.devRed}°（紫 − 红 = ${row.spread}°）。拖动三棱镜换一个入射角，再记录一组。`
    }
    bump()
  }

  function reset() {
    const s = S_.current
    s.phase = 'build'
    s.installed = { paper: false, prism: false, source: false, screen: false }
    s.msg = INIT_MSG
    s.lightOn = false
    s.rot = LAB.rotDefault
    s.rows = []
    s.drag = false
    bump()
  }

  function onDown(ev) {
    const s = S_.current
    if (s.phase === 'build') return
    const p = toDesign(ev)
    if (Math.hypot(p.x - KNOB.x, p.y - KNOB.y) < KNOB_R) {
      toggleLight()
      ev.preventDefault()
      return
    }
    if (s.installed.prism && pointInPrism(p, s.rot)) {
      s.drag = true
      s.dragA0 = Math.atan2(p.y - LAB.cy, p.x - LAB.cx)
      s.dragRot0 = s.rot
      ev.preventDefault()
    }
  }

  function onMove(ev) {
    const s = S_.current
    const p = toDesign(ev)
    if (!s.drag) {
      const c = canvasRef.current
      if (c) {
        const hitSw = s.phase !== 'build' && Math.hypot(p.x - KNOB.x, p.y - KNOB.y) < KNOB_R
        const hitPr = s.phase !== 'build' && s.installed.prism && pointInPrism(p, s.rot)
        c.style.cursor = hitSw ? 'pointer' : hitPr ? 'grab' : 'default'
      }
      return
    }
    if (Math.hypot(p.x - LAB.cx, p.y - LAB.cy) < 10) return
    const a = Math.atan2(p.y - LAB.cy, p.x - LAB.cx)
    let da = (a - s.dragA0) * DEG
    while (da > 180) da -= 360
    while (da < -180) da += 360
    const nr = clamp(Math.round(s.dragRot0 + da), LAB.rotMin, LAB.rotMax)
    if (nr !== s.rot) s.rot = nr
    ev.preventDefault()
  }

  function onUp() {
    const s = S_.current
    if (!s.drag) return
    s.drag = false
    const sp = labSpectrum(s.rot)
    const g = sp[3]
    const r = sp[0]
    const v = sp[6]
    const spread = (v.dev - r.dev).toFixed(1)
    const ok = canRecordPrism(s.rot, s.rows, s.lightOn)
    const recorded = s.rows.some(x => Math.abs(x.rot - s.rot) < 0.5)
    if (!s.lightOn) {
      s.msg = `三棱镜转到 i₁ = ${g.i1.toFixed(0)}°（光源还关着，读数不显示）。打开白光光源开关观察光带。`
    } else if (s.phase === 'done') {
      s.msg = `三棱镜转到 i₁ = ${g.i1.toFixed(0)}°：紫光 δ = ${v.dev.toFixed(1)}° > 红光 δ = ${r.dev.toFixed(1)}°，顺序仍然是上红下紫。`
    } else {
      s.msg = `三棱镜转到 i₁ = ${g.i1.toFixed(0)}°：绿光 δ = ${g.dev.toFixed(1)}°，紫光 δ = ${v.dev.toFixed(1)}°、红光 δ = ${r.dev.toFixed(1)}°（紫 − 红 = ${spread}°）。${
        ok ? '可以点「记录这一组」。' : recorded ? '这个入射角已经记录过，换个角度。' : '把入射角调到 36°~65° 之间再记录。'
      }`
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
    ctx.fillStyle = '#F5F9FC'
    ctx.fillRect(0, 0, W, H)
    ctx.save()
    ctx.translate(W / 2, H / 2)
    drawDeskBackdrop(ctx, W, H, DESK_Y)

    const inst = s.installed
    const cnt = instCount(s)
    if (s.phase === 'build' && cnt === 0) {
      ctx.save()
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.font = `800 15px ${FONT}`; ctx.fillStyle = '#607D8B'
      ctx.fillText('实验台上还没有器材', 0, -74)
      ctx.font = `600 11px ${FONT}`; ctx.fillStyle = '#90A4AE'
      ctx.fillText('点右侧「器材台」的卡片，把器材一件件装到左边场景', 0, -50)
      ctx.restore()
    }

    if (inst.paper) drawPaper(ctx)
    if (inst.screen) drawScreen(ctx)
    if (inst.source) drawSource(ctx, s.lightOn && s.phase !== 'build', s.clock)

    const lit = s.phase !== 'build' && s.lightOn && inst.source && inst.prism
    if (inst.prism) {
      drawPrismBody(ctx, s.rot)
    }
    if (lit) {
      drawOptics(ctx, s)
      if (inst.screen) drawBand(ctx, s)
    }
    if (inst.prism && !lit) drawOutlinedText(ctx, '三棱镜', LAB.cx, 22, '#0D47A1', { fs: 9.4 })
    if (inst.source) drawKnob(ctx, s.lightOn && s.phase !== 'build')
    if (inst.screen) drawOutlinedText(ctx, '光屏', SCR.x + SCR.w / 2, SCR.top - 22, '#455A64', { fs: 9.4 })

    /* 操作提示（完成 0 组且光源亮时，在棱镜上方轻闪） */
    if (s.phase === 'explore' && lit && s.rows.length === 0 && !s.drag) {
      const a = 0.62 + 0.38 * Math.abs(Math.sin(s.clock * 3))
      drawOutlinedText(ctx, '↻ 按住三棱镜拖动，改变入射角', LAB.cx, LAB.cy - 76, `rgba(180,83,9,${a})`, { fs: 10.2 })
    }

    if (s.phase === 'build') drawGhost(ctx, PART_ORDER.find(k => !inst[k]), s.clock)

    /* 顶部标签 */
    const PHASE_TITLE = {
      build: `① 按顺序装配器材（${cnt}/4）`,
      explore: '② 打开开关，拖三棱镜调入射角',
      done: '✓ 三棱镜色散 · 实验完成',
    }
    drawTag(ctx, -282, -226, PHASE_TITLE[s.phase], {
      bg: 'rgba(255,255,255,0.95)', stroke: 'rgba(120,144,156,0.5)', color: '#37474F', fs: 10.5, h: 24,
    })
    const g = labSpectrum(s.rot)[3]
    let readText
    if (s.phase === 'build') readText = `器材 ${cnt}/4`
    else if (!s.lightOn) readText = '白光光源：关'
    else readText = `i₁ = ${g.i1.toFixed(0)}°   δ绿 = ${g.dev.toFixed(1)}°`
    drawReadTag(ctx, 342, -226, readText, {
      bg: 'rgba(255,255,255,0.95)', stroke: 'rgba(120,144,156,0.5)', color: s.lightOn ? '#37474F' : '#607D8B', fs: 10.5, h: 24,
    })

    /* 底部提示 */
    const cText = chipShort(s)
    ctx.save(); ctx.font = `800 10.5px ${FONT}`
    const cw = Math.min(694, ctx.measureText(cText).width + 30)
    ctx.restore()
    chip(ctx, 0, 219, cw, 25, cText, {
      fill: 'rgba(255,255,255,0.95)',
      stroke: s.phase === 'done' ? 'rgba(46,125,50,0.6)' : 'rgba(120,144,156,0.45)',
      color: s.phase === 'done' ? '#1B5E20' : '#37474F',
      fs: 10.5,
    })

    ctx.restore()
  }

  function chipShort(s) {
    if (s.phase === 'build') return s.msg
    if (s.phase === 'done') return PRISM_SHORT
    const sp = labSpectrum(s.rot)
    const g = sp[3]
    const r = sp[0]
    const v = sp[6]
    if (!s.lightOn) return '白光光源关着：点右侧「白光光源开关」或左边光源上的开关打开，才能看到光束和光带'
    if (s.drag) return `转动三棱镜：i₁ = ${g.i1.toFixed(0)}°，光屏光带随入射角移动，但始终上红下紫`
    const ok = canRecordPrism(s.rot, s.rows, s.lightOn)
    if (ok) return `i₁ = ${g.i1.toFixed(0)}°：光屏上七色光带（上红下紫），紫光 δ = ${v.dev.toFixed(1)}° > 红光 ${r.dev.toFixed(1)}° → 可记录这一组`
    if (s.rows.some(x => Math.abs(x.rot - s.rot) < 0.5)) return `i₁ = ${g.i1.toFixed(0)}° 已经记录过：拖动三棱镜换一个入射角再记录`
    return `i₁ = ${g.i1.toFixed(0)}°：七色光带完整落在光屏上，紫光偏折最大、红光最小`
  }

  /* ================= 右侧器材台 ================= */
  const st = S_.current
  const inst = st.installed
  const nextPart = PART_ORDER.find(k => !inst[k])
  const spNow = labSpectrum(st.rot)
  const gNow = spNow[3]
  const rNow = spNow[0]
  const vNow = spNow[6]
  const recOk = st.phase === 'explore' && !st.drag && canRecordPrism(st.rot, st.rows, st.lightOn)
  const recordedRot = st.rows.some(x => Math.abs(x.rot - st.rot) < 0.5)
  const phaseColor = { build: AMBER, explore: '#8A6D3B', done: '#2E7D32' }[st.phase]
  const statusHead = {
    build: `① 装配器材（${instCount(st)}/4）`,
    explore: st.lightOn ? '② 观察并记录（3 组不同入射角）' : '② 打开白光光源开关',
    done: '✓ 实验完成',
  }[st.phase]

  let recordLabel
  if (st.phase === 'explore') {
    if (!st.lightOn) recordLabel = '先打开白光光源开关'
    else if (st.rows.length >= 3) recordLabel = '3 组已记满'
    else if (recordedRot) recordLabel = compact ? '这个入射角已记录，换个角度' : '这个入射角已记录，拖三棱镜换个角度'
    else recordLabel = compact
      ? `📌 记录这一组（i₁=${gNow.i1.toFixed(0)}°）`
      : `📌 记录这一组（i₁ = ${gNow.i1.toFixed(0)}°，绿光 δ = ${gNow.dev.toFixed(1)}°）`
  }

  const off = !st.lightOn
  const devVal = off ? '—' : `${gNow.dev.toFixed(1)}°`
  const spreadVal = off ? '—' : `${(vNow.dev - rNow.dev).toFixed(1)}°`
  const iVal = off ? '—' : `${gNow.i1.toFixed(0)}°`

  return (
    <div className="pds" style={{ ...BS.wrap, ...(compact && portrait ? BS.wrapStack : null) }}>
      <div className="pds-canvas" style={{ ...BS.pane, ...(compact && portrait ? BS.paneStack : null) }}>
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
        className="pds-bench"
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
                className={`pds-part${on ? ' is-on' : ''}${isNext ? ' is-next' : ''}`}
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

        {st.phase === 'explore' && (
          <>
            <button
              type="button"
              className="pds-switch"
              data-on={st.lightOn ? '1' : '0'}
              style={{
                width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7,
                border: st.lightOn ? '1px solid #EF9A9A' : '1px solid #CFD8DC',
                background: st.lightOn ? '#FFEBEE' : '#ECEFF1',
                color: st.lightOn ? '#B71C1C' : '#546E7A',
                borderRadius: 9, padding: compact ? '5px 4px' : '7px 6px',
                fontSize: compact ? 10.5 : 11.5, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit',
              }}
              onClick={toggleLight}
            >
              <span
                style={{
                  width: 10, height: 10, borderRadius: '50%',
                  background: st.lightOn ? '#FF1744' : '#90A4AE',
                  boxShadow: st.lightOn ? '0 0 7px #FF1744' : 'none',
                  display: 'inline-block',
                }}
              />
              {st.lightOn ? (compact ? '白光光源：已打开（点此关闭）' : '白光光源开关：● 已打开（点此关闭）') : (compact ? '白光光源：已关闭（点此打开）' : '白光光源开关：○ 已关闭（点此打开）')}
            </button>

            {!st.lightOn && (
              <div style={{ fontSize: compact ? 9.5 : 10.5, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8, padding: '5px 8px', lineHeight: 1.5 }}>
                💡 先打开白光光源开关；再在左边<b>按住三棱镜拖动</b>，让它绕重心转动，改变入射角 i₁。
              </div>
            )}
            {st.lightOn && st.phase === 'explore' && (
              <div style={{ fontSize: compact ? 9.5 : 10.5, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8, padding: '5px 8px', lineHeight: 1.5 }}>
                🎯 换 3 个不同入射角（约 36°~65°）各记录一组：看光屏上七色光带的顺序，比较紫光与红光的偏向角 δ。
              </div>
            )}

            <button
              type="button"
              className="pds-record"
              style={{ ...BS.primary, ...(recOk ? null : BS.primaryBusy), ...(compact ? { fontSize: 10.5, padding: '6px 3px' } : null) }}
              disabled={!recOk}
              onClick={record}
            >
              {recordLabel}
            </button>
          </>
        )}

        {st.phase !== 'build' && (
          <div style={BS.readRow}>
            {[
              { key: 'i', label: compact ? 'i₁' : '入射角 i₁', value: iVal, color: RED },
              { key: 'd', label: compact ? 'δ绿' : '绿光偏向角 δ', value: devVal, color: NAVY },
              { key: 's', label: compact ? '紫−红' : 'δ紫 − δ红', value: spreadVal, color: PURPLE },
            ].map(c => (
              <div key={c.key} style={{ ...BS.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8.5 } : null) }}>
                <span>{c.label}</span>
                <b style={{ color: st.lightOn ? c.color : '#90A4AE', fontSize: compact ? 10.5 : 11.5, lineHeight: 1.3 }}>{c.value}</b>
              </div>
            ))}
          </div>
        )}

        {st.phase !== 'build' && (
          <div style={BS.tableBox}>
            <div style={BS.tableTitle}>{compact ? '📒 实验记录' : '📒 实验记录（3 组不同入射角）'}</div>
            <table style={{ ...BS.table, ...(compact ? { fontSize: 8.8 } : null) }}>
              <colgroup>
                <col style={{ width: 18 }} />
                <col style={{ width: compact ? '24%' : '20%' }} />
                <col style={{ width: compact ? '28%' : '24%' }} />
                <col />
              </colgroup>
              <thead>
                <tr>
                  <th style={BS.th}>#</th>
                  <th style={BS.th}>i₁</th>
                  <th style={BS.th}>δ绿</th>
                  <th style={BS.th}>δ紫−δ红</th>
                </tr>
              </thead>
              <tbody>
                {st.rows.length === 0 && (
                  <tr>
                    <td colSpan={4} style={BS.tdEmpty}>
                      还没有记录：打开白光光源开关，拖动三棱镜换 3 个不同入射角各记录一组
                    </td>
                  </tr>
                )}
                {st.rows.map(r => (
                  <tr key={r.no}>
                    <td style={BS.td}>{r.no}</td>
                    <td style={{ ...BS.td, color: RED, fontWeight: 700 }}>{r.i1}°</td>
                    <td style={{ ...BS.td, color: NAVY, fontWeight: 700 }}>{r.dev}°</td>
                    <td style={{ ...BS.td, color: PURPLE, fontWeight: 700 }}>{r.spread}°</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {st.phase === 'done' && (
          <div style={BS.conclusion} data-role="conclusion">
            <b style={{ color: '#2E7D32' }}>结论：</b>{PRISM_CONCLUSION}
          </div>
        )}

        <button type="button" className="pds-reset" style={BS.resetBtn} onClick={reset}>↺ 重新开始</button>
      </aside>
    </div>
  )
}

/* ================= 器材台缩略图（96×44） ================= */
function drawThumb(ctx, kind) {
  ctx.save()
  if (kind === 'paper') {
    ctx.fillStyle = '#FFFFFF'
    ctx.strokeStyle = '#90A4AE'; ctx.lineWidth = 1.4
    ctx.beginPath(); ctx.roundRect(16, 8, 64, 30, 4); ctx.fill(); ctx.stroke()
    ctx.strokeStyle = 'rgba(176,190,197,0.7)'; ctx.lineWidth = 0.7
    for (let x = 24; x < 80; x += 8) { ctx.beginPath(); ctx.moveTo(x, 9); ctx.lineTo(x, 37); ctx.stroke() }
    for (let y = 15; y < 38; y += 8) { ctx.beginPath(); ctx.moveTo(17, y); ctx.lineTo(79, y); ctx.stroke() }
  } else if (kind === 'prism') {
    const g = ctx.createLinearGradient(36, 8, 60, 36)
    g.addColorStop(0, 'rgba(232,247,253,0.98)'); g.addColorStop(1, 'rgba(126,194,228,0.95)')
    ctx.beginPath(); ctx.moveTo(48, 7); ctx.lineTo(33, 35); ctx.lineTo(63, 35); ctx.closePath()
    ctx.fillStyle = g; ctx.fill()
    ctx.strokeStyle = 'rgba(18,96,134,0.95)'; ctx.lineWidth = 1.6; ctx.lineJoin = 'round'; ctx.stroke()
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.2
    ctx.beginPath(); ctx.moveTo(40, 28); ctx.lineTo(45, 18); ctx.stroke()
  } else if (kind === 'source') {
    const g = ctx.createLinearGradient(0, 14, 0, 30)
    g.addColorStop(0, '#5B6B7A'); g.addColorStop(1, '#1A232C')
    ctx.fillStyle = g
    ctx.beginPath(); ctx.roundRect(16, 15, 46, 15, 4); ctx.fill()
    ctx.strokeStyle = '#141C24'; ctx.lineWidth = 1.1; ctx.stroke()
    const tg = ctx.createLinearGradient(0, 16, 0, 29)
    tg.addColorStop(0, '#EEF2F5'); tg.addColorStop(1, '#7A8791')
    ctx.fillStyle = tg
    ctx.beginPath(); ctx.roundRect(60, 16, 12, 13, 2.5); ctx.fill()
    ctx.strokeStyle = '#2E3A44'; ctx.lineWidth = 0.9; ctx.stroke()
    ctx.fillStyle = '#FFFDE7'
    ctx.beginPath(); ctx.ellipse(72.5, 22.5, 2, 5.4, 0, 0, Math.PI * 2); ctx.fill()
    const ag = ctx.createRadialGradient(74, 22.5, 0, 74, 22.5, 12)
    ag.addColorStop(0, 'rgba(255,250,205,0.9)'); ag.addColorStop(1, 'rgba(255,236,150,0)')
    ctx.fillStyle = ag
    ctx.beginPath(); ctx.arc(74, 22.5, 12, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.arc(23, 22.5, 3.4, 0, Math.PI * 2); ctx.fillStyle = '#FF5252'; ctx.fill()
    ctx.strokeStyle = '#ECEFF1'; ctx.lineWidth = 1; ctx.stroke()
  } else if (kind === 'screen') {
    ctx.fillStyle = '#B0BEC5'
    ctx.beginPath(); ctx.roundRect(38, 6, 20, 32, 3); ctx.fill()
    ctx.strokeStyle = '#607D8B'; ctx.lineWidth = 1.2; ctx.stroke()
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(40.5, 8, 15, 28)
    const cols = ['#E53935', '#FB8C00', '#F9A825', '#2E9E4F', '#1E88E5', '#3949AB', '#8E24AA']
    cols.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(42, 11 + i * 3.3, 12, 3.3) })
  }
  ctx.restore()
}