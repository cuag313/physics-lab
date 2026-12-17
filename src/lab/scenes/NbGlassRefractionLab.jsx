import { useRef } from 'react'
import { useCompactUI } from '../utils/compactUI'
import { chip } from './brownianRig'
import {
  N_GLASS, SLAB_D, SLAB_L, snapI, refractAt, slabPath,
  entryPins, snapPin, canRecord, recordRow, isDone, nextAngle,
  PIN_SNAP, PIN_MIN_T, PIN_MAX_T, PIN_FAR_GAP,
  GLASS_CONCLUSION, GLASS_SHORT,
} from './glassRefractionModel'
import {
  FONT, BS, drawTag, drawReadTag, drawOutlinedText,
  useNbCanvas, usePortrait, PartThumb,
} from './nbOpticsKit'
import { drawNbBackdrop, drawGlassSlabReal } from './nbOpticsRealKit'

function lbl(ctx, text, x, y, color, fs = 10, extra = {}) {
  drawOutlinedText(ctx, text, x, y, color, { fs, stroke: 'rgba(6,10,14,0.88)', lw: 3, ...extra })
}

/**
 * NbGlassRefractionLab — 测定玻璃折射率（插针法）· Tab2「自己动手」
 * 左实验场景（720×480 俯视，1 cm = 20 px）+ 右器材台。
 *
 * 实物 1:1：白纸 29.7 cm × 20 cm（印有 aa′、bb′ 两条平行线，间距 4 cm）；长方形玻璃砖 8 cm × 4 cm；
 * 大头针 4 枚（P1、P2 在入射侧光线上，P3、P4 由学生透过玻璃砖插到出射光线上）；量角器（0° 线沿法线）。
 * 流程：build（白纸 → 玻璃砖 → 大头针 → 量角器）→ sight（可拖 P1 改入射角；把 P3、P4 拖到出射光线上，
 *   偏差 > 0.55 cm 不吸附、P4 必须在 P3 外侧 0.8 cm 以上）→ measure（点「移去玻璃砖」→ 连针孔画出光路、
 *   量角器读数 → 「记录这一组」；「再做一组」放回玻璃砖、换下一个入射角）→ done。
 */

const CM = 20
const YA = -40
const YB = YA + SLAB_D * CM /* 40 */
const OX2 = -40 /* 入射点 O 的设计坐标 */
const BRICK_HALF = (SLAB_L / 2) * CM /* 80 */
const HOME3 = { x: -190, y: 160 }
const HOME4 = { x: -120, y: 160 }
const PARK = { x: 228, y: -132 } /* 插针阶段量角器先搁在纸右上角备用 */
const PAPER = { x: -297, y: -200, w: 594, h: 400 }

const AMBER = '#EF6C00'
const GREEN = '#1B7A2F'
const RED = '#C62828'
const NAVY = '#1565C0'

const PART_ORDER = ['paper', 'slab', 'pins', 'protractor']
const PARTS = [
  { key: 'paper', name: '白纸', tip: '29.7 cm × 20 cm 白纸，印有 aa′、bb′ 两条平行线（相距 4 cm）' },
  { key: 'slab', name: '玻璃砖', tip: '长方形玻璃砖 8 cm × 4 cm（n = 1.50），上表面沿 aa′ 放置' },
  { key: 'pins', name: '大头针', tip: '4 枚大头针：P1、P2 插在入射光线上；P3、P4 透过玻璃砖插在出射光线上' },
  { key: 'protractor', name: '量角器', tip: '量角器：圆心放在入射点 O，0° 线沿法线，量入射角 i 和折射角 r' },
]
const PART_NAME = Object.fromEntries(PARTS.map(p => [p.key, p.name]))
const INIT_MSG = '先把器材按顺序放到左边实验台上（白纸 → 玻璃砖 → 大头针 → 量角器）。'

const instCount = s => PART_ORDER.reduce((n, k) => n + (s.installed[k] ? 1 : 0), 0)
const cmToDesign = p => ({ x: OX2 + p.x * CM, y: YA + p.y * CM })
const designToCm = p => ({ x: (p.x - OX2) / CM, y: (p.y - YA) / CM })

function pinPos(s, which) {
  if (which === 'P3') return s.p3
  return s.p4
}

/**
 * 拖针时的实时对位状态：ok 松手即吸附；dist 为针到出射光线的垂直距离（cm）；
 * text 给针旁胶囊用（含“往哪边拖”的方位词）；footD 为垂足（设计坐标，引导箭头指向它）。
 */
function pinCheck(s, which) {
  const q = which === 'P3' ? s.p3 : s.p4
  const pcm = designToCm({ x: q.x, y: q.y })
  const p3t = which === 'P4' && s.p3.placed ? s.p3.t : null
  const res = snapPin(pcm, which, s.i, p3t, N_GLASS)
  const sp = slabPath(s.i, N_GLASS)
  const foot = { x: sp.O2.x + res.tRaw * sp.dirOut.x, y: sp.O2.y + res.tRaw * sp.dirOut.y }
  const rx = pcm.x - foot.x /* 针相对出射光线的偏差；挪回光线要移动 (-rx, -ry) */
  const ry = pcm.y - foot.y
  const hx = Math.abs(rx) > 0.12 ? (rx > 0 ? '左' : '右') : ''
  const vy = Math.abs(ry) > 0.12 ? (ry > 0 ? '上' : '下') : ''
  const move = `${hx}${vy}` || '挪一下'
  const tMin = which === 'P4' && p3t != null ? p3t + PIN_FAR_GAP : PIN_MIN_T
  let text
  if (res.on) text = which === 'P3' ? '✓ 正好挡住 P1、P2 的像——松手' : '✓ 正好挡住 P3 和像——松手'
  else if (res.dist > PIN_SNAP) text = `离出射光线 ${res.dist.toFixed(1)} cm，往${move}拖`
  else if (res.tRaw < tMin - 1e-6) {
    text = which === 'P4' && p3t != null ? '在光线上，但离 P3 太近，往 P3 外侧（右下）挪' : '在光线上，但离 O′ 太近，往右下挪'
  } else if (res.tRaw > PIN_MAX_T) text = '在光线上，但离 O′ 太远了，往左上挪回一点'
  else text = `离出射光线 ${res.dist.toFixed(1)} cm，往${move}拖`
  return { ok: res.on, dist: res.dist, text, footD: cmToDesign(foot) }
}

/**
 * 纸上画好的参考线 + 完整光路：入射光线 P1→P2→O（红）→ 玻璃内折射光线 O→O′（橙，第一次折射，向法线偏折）
 * → 出射光线 O′→纸边（红，第二次折射，与入射光线平行、侧移）；过 O / O′ 两次法线、入射角弧 i、折射角弧 r、O 与 O′ 点。
 * labels=false 时只画线不写字（build 装好针后，避免文字和 ghost 文案打架）。
 */
function drawSightSetup(ctx, s, labels = true) {
  const ep = entryPins(s.i, N_GLASS)
  const d1 = cmToDesign(ep.P1)
  const d2 = cmToDesign(ep.P2)
  const O = { x: OX2, y: YA }
  const sp = slabPath(s.i, N_GLASS)
  const o2 = cmToDesign(sp.O2)
  const iRad = (s.i * Math.PI) / 180
  const rRad = Math.asin(Math.sin(iRad) / N_GLASS)
  const tEnd = Math.min(
    (PAPER.x + PAPER.w - 8 - o2.x) / sp.dirOut.x,
    (PAPER.y + PAPER.h - 8 - o2.y) / sp.dirOut.y,
  )
  const pe = { x: o2.x + tEnd * sp.dirOut.x, y: o2.y + tEnd * sp.dirOut.y }
  const arrowAt = (x, y, ang, color, sc = 1) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(sc, sc)
    ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-4.5, -4.6); ctx.lineTo(-1.8, 0); ctx.lineTo(-4.5, 4.6); ctx.closePath()
    ctx.fillStyle = color; ctx.fill(); ctx.restore()
  }
  const halo = { stroke: 'rgba(252,248,238,0.92)', lw: 2.6 }
  ctx.save()
  /* 法线（虚线）：过 O 的入射面法线；过 O′ 的下表面法线（短） */
  ctx.strokeStyle = 'rgba(84,110,130,0.8)'; ctx.lineWidth = 1.4; ctx.setLineDash([6, 5])
  ctx.beginPath(); ctx.moveTo(O.x, O.y - 88); ctx.lineTo(O.x, O.y + 78); ctx.stroke()
  ctx.strokeStyle = 'rgba(84,110,130,0.55)'
  ctx.beginPath(); ctx.moveTo(o2.x, o2.y - 46); ctx.lineTo(o2.x, o2.y + 50); ctx.stroke()
  ctx.setLineDash([])
  /* ① 入射光线 P1→P2→O（红） */
  ctx.strokeStyle = '#E53935'; ctx.lineWidth = 2; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(d1.x, d1.y); ctx.lineTo(d2.x, d2.y); ctx.lineTo(O.x, O.y); ctx.stroke()
  arrowAt((d2.x * 0.55 + O.x * 0.45), (d2.y * 0.55 + O.y * 0.45), Math.atan2(O.y - d2.y, O.x - d2.x), '#E53935')
  /* ② 玻璃内折射光线 O→O′（橙，第一次折射：向法线偏折）；带米白衬边以便在深色玻璃砖上看得清 */
  ctx.strokeStyle = 'rgba(255,243,224,0.6)'; ctx.lineWidth = 4.6
  ctx.beginPath(); ctx.moveTo(O.x, O.y); ctx.lineTo(o2.x, o2.y); ctx.stroke()
  ctx.strokeStyle = '#EF6C00'; ctx.lineWidth = 2
  ctx.beginPath(); ctx.moveTo(O.x, O.y); ctx.lineTo(o2.x, o2.y); ctx.stroke()
  arrowAt((O.x + o2.x) / 2, (O.y + o2.y) / 2, Math.atan2(o2.y - O.y, o2.x - O.x), '#EF6C00', 0.9)
  /* ③ 出射光线 O′→纸边（红，第二次折射：与入射光线平行、侧移） */
  ctx.strokeStyle = 'rgba(255,243,224,0.55)'; ctx.lineWidth = 4.4
  ctx.beginPath(); ctx.moveTo(o2.x, o2.y); ctx.lineTo(pe.x, pe.y); ctx.stroke()
  ctx.strokeStyle = '#E53935'; ctx.lineWidth = 2
  ctx.beginPath(); ctx.moveTo(o2.x, o2.y); ctx.lineTo(pe.x, pe.y); ctx.stroke()
  arrowAt(o2.x + tEnd * 0.58 * sp.dirOut.x, o2.y + tEnd * 0.58 * sp.dirOut.y, Math.atan2(sp.dirOut.y, sp.dirOut.x), '#E53935')
  /* 入射角弧 / 折射角弧 */
  ctx.strokeStyle = '#C62828'; ctx.lineWidth = 1.8
  ctx.beginPath(); ctx.arc(O.x, O.y, 30, -Math.PI / 2 - iRad, -Math.PI / 2, false); ctx.stroke()
  ctx.strokeStyle = '#B45309'; ctx.lineWidth = 1.6
  ctx.beginPath(); ctx.arc(O.x, O.y, 20, Math.PI / 2 - rRad, Math.PI / 2, false); ctx.stroke()
  ctx.fillStyle = '#1B2A36'
  ctx.beginPath(); ctx.arc(O.x, O.y, 3, 0, Math.PI * 2); ctx.fill()
  ctx.beginPath(); ctx.arc(o2.x, o2.y, 3, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
  if (!labels) return
  drawOutlinedText(ctx, '法线', O.x + 7, O.y - 82, '#455A64', { fs: 9.2, align: 'left', ...halo })
  drawOutlinedText(ctx, `i = ${s.i.toFixed(0)}°`, O.x + 9, O.y - 42, '#C62828', { fs: 9.8, align: 'left', ...halo })
  drawOutlinedText(ctx, 'r', O.x - 7, O.y + 27, '#B45309', { fs: 9.4, align: 'right', ...halo })
  drawOutlinedText(ctx, '入射光线', (d1.x + d2.x) / 2 - 14, (d1.y + d2.y) / 2, '#C62828', { fs: 9.2, align: 'right', ...halo })
  drawOutlinedText(ctx, 'O', O.x - 11, O.y + 12, '#263238', { fs: 9.6, ...halo })
  drawOutlinedText(ctx, 'O′', o2.x - 13, o2.y + 12, '#263238', { fs: 9.6, ...halo })
  /* 出射光线标注：沿出射方向 2.2 cm 处、向右上侧（垂直于光线）偏开 */
  drawOutlinedText(ctx, '出射光线', o2.x + 44 * sp.dirOut.x + 16 * Math.cos(iRad), o2.y + 44 * sp.dirOut.y - 16 * Math.sin(iRad), '#C62828', { fs: 9.2, align: 'left', ...halo })
}

function drawEyeIcon(ctx, x, y) {
  ctx.save()
  ctx.translate(x, y)
  ctx.beginPath()
  ctx.moveTo(-13, 0); ctx.quadraticCurveTo(0, -10.5, 13, 0); ctx.quadraticCurveTo(0, 10.5, -13, 0); ctx.closePath()
  ctx.fillStyle = 'rgba(252,248,238,0.96)'; ctx.fill()
  ctx.strokeStyle = '#2F4B5C'; ctx.lineWidth = 1.5; ctx.stroke()
  ctx.beginPath(); ctx.arc(0, 0, 4.6, 0, Math.PI * 2); ctx.fillStyle = '#2F5F80'; ctx.fill()
  ctx.beginPath(); ctx.arc(-1.6, -1.4, 1.5, 0, Math.PI * 2); ctx.fillStyle = '#FFFFFF'; ctx.fill()
  ctx.restore()
}

/** 拖 P3/P4 时：指向出射光线的引导箭头 + 针旁实时对位胶囊 */
function drawPinDragHint(ctx, s, which) {
  const ck = pinCheck(s, which)
  const q = which === 'P3' ? s.p3 : s.p4
  if (!ck.ok && ck.dist > PIN_SNAP) {
    const dx = ck.footD.x - q.x
    const dy = ck.footD.y - q.y
    const len = Math.hypot(dx, dy)
    if (len > 16) {
      const L = Math.min(36, len - 8)
      const ux = dx / len
      const uy = dy / len
      ctx.save()
      ctx.strokeStyle = 'rgba(255,200,90,0.95)'; ctx.fillStyle = 'rgba(255,200,90,0.95)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'
      ctx.beginPath(); ctx.moveTo(q.x + ux * 11, q.y + uy * 11); ctx.lineTo(q.x + ux * L, q.y + uy * L); ctx.stroke()
      ctx.translate(q.x + ux * L, q.y + uy * L); ctx.rotate(Math.atan2(uy, ux))
      ctx.beginPath(); ctx.moveTo(7.5, 0); ctx.lineTo(-4, -4.6); ctx.lineTo(-4, 4.6); ctx.closePath(); ctx.fill()
      ctx.restore()
    }
  }
  const tx = Math.max(-190, Math.min(196, q.x))
  const ty = Math.max(-188, q.y - 32)
  chip(ctx, tx, ty, chipW(ctx, ck.text, 9.4, 120), 22, ck.text, ck.ok
    ? { fill: 'rgba(10,26,16,0.9)', stroke: 'rgba(120,224,150,0.85)', color: '#9BEFB4', fs: 9.4 }
    : { fill: 'rgba(20,16,8,0.9)', stroke: 'rgba(255,196,110,0.85)', color: '#FFD591', fs: 9.4 })
}

function chipW(ctx, text, fs, minW) {
  ctx.save(); ctx.font = `700 ${fs}px ${FONT}`
  const w = ctx.measureText(text).width + 28
  ctx.restore()
  return Math.max(minW, w)
}

/* ================= 场景绘制 ================= */

function drawPaper(ctx) {
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.5)'
  ctx.beginPath(); ctx.roundRect(PAPER.x + 4, PAPER.y + 6, PAPER.w, PAPER.h, 6); ctx.fill()
  const g = ctx.createLinearGradient(0, PAPER.y, 0, PAPER.y + PAPER.h)
  g.addColorStop(0, '#FDFBF4'); g.addColorStop(0.5, '#F6F1E4'); g.addColorStop(1, '#EAE2D0')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.roundRect(PAPER.x, PAPER.y, PAPER.w, PAPER.h, 5); ctx.fill()
  ctx.strokeStyle = 'rgba(150,138,116,0.85)'; ctx.lineWidth = 1.3; ctx.stroke()
  /* 纸张上沿高光 */
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.2
  ctx.beginPath(); ctx.moveTo(PAPER.x + 8, PAPER.y + 2); ctx.lineTo(PAPER.x + PAPER.w - 8, PAPER.y + 2); ctx.stroke()
  /* 纸上印的 aa′、bb′ 两条平行线（相距 4 cm） */
  ctx.strokeStyle = 'rgba(52,96,128,0.7)'; ctx.lineWidth = 1.4; ctx.setLineDash([8, 5])
  ctx.beginPath(); ctx.moveTo(-252, YA); ctx.lineTo(252, YA); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(-252, YB); ctx.lineTo(252, YB); ctx.stroke()
  ctx.restore()
  drawOutlinedText(ctx, 'aa′', 260, YA, '#2F5F80', { fs: 10, align: 'left', stroke: 'rgba(252,248,238,0.92)', lw: 2.8 })
  drawOutlinedText(ctx, 'bb′', 260, YB, '#2F5F80', { fs: 10, align: 'left', stroke: 'rgba(252,248,238,0.92)', lw: 2.8 })
}

function drawGlassBrick(ctx, alpha = 1) {
  ctx.save()
  ctx.globalAlpha *= alpha
  const x = OX2 - BRICK_HALF
  const top = YA
  const w = BRICK_HALF * 2
  const h = YB - YA
  /* 写实玻璃砖：投影 + 玻璃体 + 斜边高光 + 反光带 */
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.30)'
  ctx.beginPath(); ctx.roundRect(x + 5, top - 2, w, h + 3, 6); ctx.fill()
  ctx.restore()
  drawGlassSlabReal(ctx, { x, y: top, w, h, rx: 5 })
  /* 在纸上略微加深玻璃边缘（让玻璃砖边界清晰） */
  ctx.strokeStyle = 'rgba(34,104,142,0.92)'; ctx.lineWidth = 1.8
  ctx.beginPath(); ctx.roundRect(x, top, w, h, 5); ctx.stroke()
  /* 上表面亮边（光从这条边入射） */
  ctx.strokeStyle = 'rgba(246,253,255,0.98)'; ctx.lineWidth = 2.6
  ctx.beginPath(); ctx.moveTo(x + 6, top + 1.8); ctx.lineTo(x + w - 6, top + 1.8); ctx.stroke()
  ctx.restore()
  drawOutlinedText(ctx, '玻璃砖 n = 1.50', OX2 - BRICK_HALF + 8, YB - 12, '#0D47A1', { fs: 9, align: 'left', lw: 2.6, stroke: 'rgba(244,252,255,0.85)' })
}

function drawPinTop(ctx, p, label, { color = '#263238', ok = false, lx = 0, ly = 16 } = {}) {
  ctx.save()
  /* 针孔阴影 */
  ctx.beginPath(); ctx.arc(p.x + 1.2, p.y + 1.8, 6.4, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(20,35,50,0.22)'; ctx.fill()
  /* 针帽（俯视：圆环 + 中心针孔） */
  const g = ctx.createRadialGradient(p.x - 1.6, p.y - 1.8, 0.6, p.x, p.y, 7)
  g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.55, '#E6EBEF'); g.addColorStop(1, '#9AA7B2')
  ctx.beginPath(); ctx.arc(p.x, p.y, 6.2, 0, Math.PI * 2)
  ctx.fillStyle = g; ctx.fill()
  ctx.strokeStyle = color; ctx.lineWidth = 1.8; ctx.stroke()
  ctx.beginPath(); ctx.arc(p.x, p.y, 1.9, 0, Math.PI * 2)
  ctx.fillStyle = '#1B2A36'; ctx.fill()
  if (ok) {
    ctx.beginPath(); ctx.arc(p.x, p.y, 11.5, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(46,125,50,0.75)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 3]); ctx.stroke()
    ctx.setLineDash([])
  }
  ctx.restore()
  drawOutlinedText(ctx, label, p.x + lx, p.y + ly, color === '#263238' ? '#37474F' : color, { fs: 9.6 })
}

function drawProtractor(ctx, c) {
  ctx.save()
  ctx.strokeStyle = 'rgba(60,100,130,0.55)'; ctx.fillStyle = 'rgba(50,90,120,0.9)'
  ctx.lineWidth = 1.3
  ctx.beginPath(); ctx.arc(c.x, c.y, 64, 0, Math.PI * 2); ctx.stroke()
  ctx.lineWidth = 0.8
  ctx.beginPath(); ctx.arc(c.x, c.y, 57, 0, Math.PI * 2); ctx.stroke()
  for (let d = 5; d < 360; d += 5) {
    const a = (d * Math.PI) / 180
    const dx = Math.sin(a)
    const dy = -Math.cos(a)
    const big = d % 30 === 0
    const mid = d % 10 === 0
    const r1 = 64
    const r2 = big ? 52 : mid ? 56.5 : 60.5
    ctx.lineWidth = big ? 1.1 : 0.75
    ctx.beginPath(); ctx.moveTo(c.x + dx * r1, c.y + dy * r1); ctx.lineTo(c.x + dx * r2, c.y + dy * r2); ctx.stroke()
    if (big) {
      const num = d <= 180 ? d : 360 - d
      ctx.save()
      ctx.font = `700 6.4px ${FONT}`
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillStyle = 'rgba(255,255,255,0.8)'
      ctx.fillText(String(num), c.x + dx * 45, c.y + dy * 45)
      ctx.fillStyle = 'rgba(40,72,96,0.92)'
      ctx.fillText(String(num), c.x + dx * 45, c.y + dy * 45)
      ctx.restore()
    }
  }
  ctx.restore()
}

/** 已确定的光路：P1→O（红）、O→O′（橙）、O′→P4（红）；法线、角度弧和标注 */
function drawLightPath(ctx, s) {
  const o = refractAt(s.i, N_GLASS)
  const { O2, dirOut } = slabPath(s.i, N_GLASS)
  const O = { x: OX2, y: YA }
  const O2d = cmToDesign(O2)
  const p1 = cmToDesign(entryPins(s.i, N_GLASS).P1)
  const p4 = cmToDesign({ x: O2.x + s.p4.t * dirOut.x, y: O2.y + s.p4.t * dirOut.y })
  const iRad = (s.i * Math.PI) / 180
  const rRad = (o.r * Math.PI) / 180

  /* 法线（虚线） */
  ctx.save()
  ctx.strokeStyle = '#546E7A'; ctx.lineWidth = 1.4; ctx.setLineDash([6, 5])
  ctx.beginPath(); ctx.moveTo(O.x, O.y - 92); ctx.lineTo(O.x, O.y + 86); ctx.stroke()
  ctx.restore()
  drawOutlinedText(ctx, '法线', O.x + 7, O.y - 86, '#455A64', { fs: 9.4, align: 'left' })

  /* 光线 */
  const seg = (a, b, color, w = 2.4) => {
    ctx.save()
    ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke()
    ctx.restore()
  }
  const arrow = (a, b, color, t = 0.62) => {
    const ang = Math.atan2(b.y - a.y, b.x - a.x)
    ctx.save()
    ctx.translate(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t); ctx.rotate(ang)
    ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-5, -5.2); ctx.lineTo(-2, 0); ctx.lineTo(-5, 5.2); ctx.closePath()
    ctx.fillStyle = color; ctx.fill()
    ctx.restore()
  }
  ctx.save()
  ctx.globalAlpha = s.removed ? 1 : 0
  seg(p1, O, '#E53935')
  seg(O, O2d, '#EF6C00')
  seg(O2d, p4, '#E53935')
  arrow(p1, O, '#E53935', 0.7)
  arrow(O, O2d, '#EF6C00', 0.62)
  arrow(O2d, p4, '#E53935', 0.78)
  ctx.restore()

  /* 角度弧与标注（移去玻璃砖后才显示） */
  if (s.removed) {
    ctx.save()
    ctx.strokeStyle = '#C62828'; ctx.lineWidth = 1.8
    ctx.beginPath(); ctx.arc(O.x, O.y, 34, -Math.PI / 2 - iRad, -Math.PI / 2, false); ctx.stroke()
    ctx.strokeStyle = '#1B7A2F'; ctx.lineWidth = 1.8
    ctx.beginPath(); ctx.arc(O.x, O.y, 34, Math.PI / 2 - rRad, Math.PI / 2, false); ctx.stroke()
    ctx.restore()
    const im = iRad / 2
    const rm = rRad / 2
    drawOutlinedText(ctx, `i = ${s.i.toFixed(0)}°`, O.x - 96 * Math.sin(im), O.y - 96 * Math.cos(im), '#C62828', { fs: 10.4 })
    /* r 标注放在 OO′ 左侧的纸面上，避开量角器刻度数字和 O′ */
    drawOutlinedText(ctx, `r = ${o.r.toFixed(1)}°`, O.x + 100 * Math.sin(rm) - 4, O.y + 100 * Math.cos(rm), '#1B7A2F', { fs: 10.4 })
    /* O / O′ */
    ctx.fillStyle = '#1B2A36'
    ctx.beginPath(); ctx.arc(O.x, O.y, 3, 0, Math.PI * 2); ctx.fill()
    drawOutlinedText(ctx, 'O', O.x - 11, O.y + 11, '#263238', { fs: 9.6 })
    ctx.beginPath(); ctx.arc(O2d.x, O2d.y, 3, 0, Math.PI * 2); ctx.fill()
    drawOutlinedText(ctx, 'O′', O2d.x + 13, O2d.y + 11, '#263238', { fs: 9.6 })
  }
}

function drawGhost(ctx, key, clock) {
  if (!key) return
  const a = 0.46 + 0.28 * Math.abs(Math.sin(clock * 3.4))
  const col = `rgba(255,208,130,${Math.min(1, a + 0.35)})`
  /* 除「白纸」外，ghost 文案都叠在米色纸面上：改用深琥珀字 + 米白描边，避免暗底描边糊成一团 */
  const onPaper = key !== 'paper'
  const gCol = onPaper ? 'rgba(158,82,6,0.96)' : col
  const gEx = onPaper ? { stroke: 'rgba(252,248,238,0.95)', lw: 3 } : {}
  ctx.save()
  ctx.strokeStyle = onPaper ? `rgba(214,120,24,${Math.min(1, a + 0.3)})` : `rgba(255,190,96,${a})`
  ctx.fillStyle = 'rgba(255,183,77,0.10)'
  ctx.lineWidth = 1.8
  ctx.setLineDash([6, 4])
  if (key === 'paper') {
    ctx.beginPath(); ctx.roundRect(PAPER.x, PAPER.y, PAPER.w, PAPER.h, 5); ctx.fill(); ctx.stroke()
    lbl(ctx, '白纸放这里（印有 aa′、bb′ 两条平行线）', 0, 0, gCol, 11, gEx)
  } else if (key === 'slab') {
    ctx.beginPath(); ctx.roundRect(OX2 - BRICK_HALF, YA, BRICK_HALF * 2, YB - YA, 5); ctx.fill(); ctx.stroke()
    lbl(ctx, '玻璃砖放这里（长 8 cm、宽 4 cm，上表面沿 aa′）', 30, 70, gCol, 11, gEx)
  } else if (key === 'pins') {
    const { P1, P2 } = entryPins(30, N_GLASS)
    const sp = slabPath(30, N_GLASS)
    const pts = [
      { p: cmToDesign(P1), l: 'P1' }, { p: cmToDesign(P2), l: 'P2' },
      { p: cmToDesign({ x: sp.O2.x + 2.2 * sp.dirOut.x, y: sp.O2.y + 2.2 * sp.dirOut.y }), l: 'P3' },
      { p: cmToDesign({ x: sp.O2.x + 5.2 * sp.dirOut.x, y: sp.O2.y + 5.2 * sp.dirOut.y }), l: 'P4' },
    ]
    for (const it of pts) { ctx.beginPath(); ctx.arc(it.p.x, it.p.y, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke() }
    lbl(ctx, '大头针 4 枚（P1、P2 插入射光线，P3、P4 插出射光线）', 60, 170, gCol, 11, gEx)
  } else if (key === 'protractor') {
    ctx.beginPath(); ctx.arc(OX2, YA, 64, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
    lbl(ctx, '量角器放这里（圆心对 O，0° 线沿法线）', OX2 + 84, YA - 84, gCol, 11, { ...gEx, align: 'left' })
  }
  ctx.setLineDash([])
  ctx.restore()
}

/* ================= 组件 ================= */

export default function NbGlassRefractionLab() {
  const compact = useCompactUI()
  const portrait = usePortrait()
  const S_ = useRef({
    phase: 'build',
    installed: { paper: false, slab: false, pins: false, protractor: false },
    msg: INIT_MSG,
    i: 30,
    removed: false,
    p3: { placed: false, t: null, x: HOME3.x, y: HOME3.y },
    p4: { placed: false, t: null, x: HOME4.x, y: HOME4.y },
    rows: [],
    drag: null,
    clock: 0,
  })

  const keyFn = s => `${s.phase}|${s.i}|${s.removed ? 1 : 0}|${s.rows.length}|${s.p3.placed ? Math.round(s.p3.t * 10) : 'x'}|${s.p4.placed ? Math.round(s.p4.t * 10) : 'x'}|${PART_ORDER.map(k => (s.installed[k] ? 1 : 0)).join('')}|${s.msg}`
  const { canvasRef, bump, toDesign } = useNbCanvas(S_, draw, keyFn)

  const pinsOn = s => s.p3.placed && s.p4.placed

  function resetPins(s) {
    s.p3 = { placed: false, t: null, x: HOME3.x, y: HOME3.y }
    s.p4 = { placed: false, t: null, x: HOME4.x, y: HOME4.y }
  }

  function sightMsg(s) {
    if (s.p3.placed) return 'P3 插准了：它正好挡住 P1、P2 的像 ✓ 再把 P4 拖到红色出射光线上、P3 的外侧（右下方），让它挡住 P3 和像。'
    return `i = ${s.i}°：红线 P1→P2→O 从 O 点射入玻璃，折射成橙线（偏折向法线），再从 O′ 射出——红色出射光线与入射光线平行、向侧边错开。眼睛在右下方透过玻璃看，P1、P2 的像就落在出射光线上：按住 P3 拖到出射光线上挡住像，再把 P4 拖到 P3 外侧的同一条线上。`
  }

  function install(key) {
    const s = S_.current
    if (s.phase !== 'build' || s.installed[key]) return
    const nextPart = PART_ORDER.find(k => !s.installed[k])
    if (key !== nextPart) {
      s.msg = `先放「${PART_NAME[nextPart]}」：器材要按顺序一件一件放到左边实验台上。`
      bump(); return
    }
    s.installed[key] = true
    if (key === 'paper') s.msg = '白纸放好了（印有 aa′、bb′ 两条平行线，相距 4 cm）。接着把玻璃砖放在纸上，上表面沿 aa′。'
    else if (key === 'slab') s.msg = '玻璃砖放好了（8 cm × 4 cm，n = 1.50）。把入射光线上的两枚大头针 P1、P2 插上。'
    else if (key === 'pins') s.msg = '大头针插好了：P1、P2 已插在入射光线（红线）上，P3、P4 先放在纸的左下角备用。接着把量角器放到纸上。'
    if (PART_ORDER.every(k => s.installed[k])) {
      s.phase = 'sight'
      s.i = 30
      s.removed = false
      resetPins(s)
      s.msg = sightMsg(s)
    }
    bump()
  }

  function record() {
    const s = S_.current
    if (s.phase !== 'measure' || s.drag) return
    if (!canRecord(s.i, s.rows, s.removed, pinsOn(s))) return
    const row = recordRow(s.rows.length + 1, s.i)
    s.rows.push(row)
    if (isDone(s.rows)) {
      s.phase = 'done'
      s.msg = '✓ 三组都测完了！对每一组都有 sin i / sin r ≈ 1.50 —— 这就是玻璃砖的折射率 n。'
    } else {
      s.msg = `✓ 已记录第 ${row.no} 组：i = ${row.i}°，r = ${row.r.toFixed(1)}°，n = sin i / sin r = ${row.ratio.toFixed(2)}。点「再做一组」，把玻璃砖放回原处、换个入射角再测。`
    }
    bump()
  }

  function removeGlass() {
    const s = S_.current
    if (s.phase !== 'measure' || s.removed) return
    s.removed = true
    s.msg = '玻璃砖移走了：连 P1P2 交 aa′ 于 O，连 P3P4 交 bb′ 于 O′，OO′ 就是玻璃内的折射光线。用量角器量出 i 和 r，点「记录这一组数据」。'
    bump()
  }

  function again() {
    const s = S_.current
    if (s.phase !== 'measure' || !s.removed || isDone(s.rows)) return
    s.phase = 'sight'
    s.removed = false
    s.i = nextAngle(s.rows)
    resetPins(s)
    s.msg = `玻璃砖放回原处（上表面与 aa′ 重合），入射角换成 i = ${s.i}°（也可以拖动 P1 改成别的小角度）。${sightMsg(s)}`
    bump()
  }

  function reset() {
    const s = S_.current
    s.phase = 'build'
    s.installed = { paper: false, slab: false, pins: false, protractor: false }
    s.msg = INIT_MSG
    s.i = 30
    s.removed = false
    s.p3 = { placed: false, t: null, x: HOME3.x, y: HOME3.y }
    s.p4 = { placed: false, t: null, x: HOME4.x, y: HOME4.y }
    s.rows = []
    s.drag = null
    bump()
  }

  function p1Point(s) {
    return cmToDesign(entryPins(s.i, N_GLASS).P1)
  }

  function hitPin(p, which, s) {
    const q = pinPos(s, which)
    return Math.hypot(p.x - q.x, p.y - q.y) < 16
  }

  function onDown(ev) {
    const s = S_.current
    const p = toDesign(ev)
    if (s.phase === 'sight') {
      if (hitPin(p, 'P3', s)) { s.drag = { type: 'P3' }; ev.preventDefault() }
      else if (hitPin(p, 'P4', s)) { s.drag = { type: 'P4' }; ev.preventDefault() }
      else if (Math.hypot(p.x - p1Point(s).x, p.y - p1Point(s).y) < 16) {
        s.drag = { type: 'i' }
        if (s.p3.placed || s.p4.placed || s.p3.x !== HOME3.x || s.p4.x !== HOME4.x) resetPins(s)
        ev.preventDefault()
      }
    }
  }

  function onMove(ev) {
    const s = S_.current
    const p = toDesign(ev)
    if (!s.drag) {
      const c = canvasRef.current
      if (c) {
        const hit = s.phase === 'sight' && (hitPin(p, 'P3', s) || hitPin(p, 'P4', s) || Math.hypot(p.x - p1Point(s).x, p.y - p1Point(s).y) < 16)
        c.style.cursor = hit ? 'grab' : 'default'
      }
      return
    }
    if (s.drag.type === 'i') {
      const O = { x: OX2, y: YA }
      const dx = O.x - p.x
      const dy = O.y - p.y
      if (dy > 10) s.i = snapI((Math.atan2(Math.max(2, dx), dy) * 180) / Math.PI)
      ev.preventDefault()
    } else if (s.drag.type === 'P3' || s.drag.type === 'P4') {
      const q = s.drag.type === 'P3' ? s.p3 : s.p4
      q.x = Math.max(-282, Math.min(288, p.x))
      q.y = Math.max(-192, Math.min(194, p.y))
      ev.preventDefault()
    }
  }

  function onUp() {
    const s = S_.current
    if (!s.drag) return
    const type = s.drag.type
    s.drag = null
    if (type === 'i') {
      s.msg = `入射角 i = ${s.i}°。红线 P1→P2→O 已转到新的入射方向，玻璃内橙线和从 O′ 射出的红色出射光线跟着变；按住 P3 拖到出射光线上挡住 P1、P2 的像。`
    } else if (type === 'P3' || type === 'P4') {
      const q = type === 'P3' ? s.p3 : s.p4
      const ck = pinCheck(s, type)
      const pcm = designToCm({ x: q.x, y: q.y })
      const res = snapPin(pcm, type, s.i, type === 'P4' ? s.p3.t : null, N_GLASS)
      if (res.on) {
        const d = cmToDesign(res.point)
        q.placed = true; q.t = res.t; q.x = d.x; q.y = d.y
        if (type === 'P3') {
          s.msg = 'P3 插准了：它正好挡住 P1、P2 的像 ✓ 再把 P4 拖到红色出射光线上、P3 的外侧（右下方），让它挡住 P3 和像。'
          if (s.p4.placed) finishSight(s)
        } else {
          if (s.p3.placed) finishSight(s)
          else s.msg = 'P4 插在出射光线上了 ✓ 但还要先插 P3（挡住 P1、P2 的像）——把 P3 拖到出射光线上。'
        }
      } else {
        q.placed = false; q.t = null
        if (type === 'P3') {
          q.x = HOME3.x; q.y = HOME3.y
          s.msg = `P3 没对准：${ck.text}。按住 P3 再拖一次，让它正好挡住 P1、P2 的像。`
        } else {
          q.x = HOME4.x; q.y = HOME4.y
          s.msg = `P4 没对准：${ck.text}。按住 P4 再拖一次，把它放到 P3 外侧的同一直线上。`
        }
      }
    }
    bump()
  }

  function finishSight(s) {
    s.phase = 'measure'
    s.removed = false
    s.msg = '✓ P3、P4 都插准了！它们确定了出射光线。点「移去玻璃砖」，把针孔用直线连起来，找出玻璃砖内的折射光线。'
  }

  function onLeave() {
    const c = canvasRef.current
    if (c) c.style.cursor = 'default'
  }

  /* ================= 绘制 ================= */
  function draw(ctx, R, s) {
    const W = R.W
    const H = R.H
    drawNbBackdrop(ctx, W, H, { spotY: H * 0.44, floorY: H * 0.92 })
    ctx.save()
    ctx.translate(W / 2, H / 2)

    const inst = s.installed
    const cnt = instCount(s)
    if (s.phase === 'build' && cnt === 0) {
      ctx.save()
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.font = `800 15px ${FONT}`; ctx.fillStyle = '#D6E4EE'
      ctx.fillText('实验台上还没有器材', 0, -70)
      ctx.font = `600 11px ${FONT}`; ctx.fillStyle = '#8EA8B8'
      ctx.fillText('点右侧「器材台」的卡片，把器材一件件放到左边场景', 0, -46)
      ctx.restore()
    }

    if (inst.paper) drawPaper(ctx)
    if (inst.slab && !s.removed) drawGlassBrick(ctx)
    if (inst.protractor) {
      if (s.removed) drawProtractor(ctx, { x: OX2, y: YA })
      else if (s.phase === 'sight') {
        /* 插针阶段量角器先搁在纸右上角备用（移去玻璃砖后再移到 O 点读数） */
        drawProtractor(ctx, { x: PARK.x, y: PARK.y })
        drawOutlinedText(ctx, '量角器（移去玻璃砖后量 i、r）', PARK.x, PARK.y + 78, '#2F5F80', { fs: 9.2, stroke: 'rgba(252,248,238,0.92)', lw: 2.8 })
      }
    }
    if (s.removed) drawLightPath(ctx, s)

    /* 插针阶段纸上的参考线：入射光线 P1→P2→O、法线、入射角 i、O 点 */
    if (inst.pins && !s.removed) drawSightSetup(ctx, s, s.phase !== 'build')

    /* 大头针（装好就画出来，build 阶段也可见） */
    if (inst.pins) {
      const ep = entryPins(s.i, N_GLASS)
      const d1 = cmToDesign(ep.P1)
      const d2 = cmToDesign(ep.P2)
      drawPinTop(ctx, d1, 'P1', { color: '#B71C1C', lx: -15, ly: 4 })
      drawPinTop(ctx, d2, 'P2', { color: '#B71C1C', lx: -15, ly: 4 })
      const q3 = s.p3
      const q4 = s.p4
      drawPinTop(ctx, q3, 'P3', { color: q3.placed ? '#2E7D32' : '#0D47A1', ok: q3.placed })
      drawPinTop(ctx, q4, 'P4', { color: q4.placed ? '#2E7D32' : '#0D47A1', ok: q4.placed })
      if (s.phase === 'sight') {
        /* 观察方位：眼睛在出射侧（带米白底牌，避免被出射光线穿过时看不清） */
        const eyeText = '眼睛在出射侧（右下方）透过玻璃砖看'
        ctx.save(); ctx.font = `700 9.2px ${FONT}`
        const eyeW = ctx.measureText(eyeText).width
        ctx.restore()
        ctx.save()
        ctx.beginPath(); ctx.roundRect(266 - eyeW - 9, 180 - 11, eyeW + 9 + 14 + 14 + 4, 22, 11)
        ctx.fillStyle = 'rgba(251,248,240,0.93)'; ctx.fill()
        ctx.strokeStyle = 'rgba(47,75,92,0.35)'; ctx.lineWidth = 1; ctx.stroke()
        ctx.restore()
        drawEyeIcon(ctx, 282, 180)
        drawOutlinedText(ctx, eyeText, 266, 180, '#2F4B5C', { fs: 9.2, align: 'right' })
        /* 未插的针：呼吸提示圈，提示可以按住拖动 */
        const pulse = 12 + 2.4 * Math.abs(Math.sin(s.clock * 3.2))
        for (const q of [q3, q4]) {
          if (!q.placed) {
            ctx.save(); ctx.strokeStyle = 'rgba(30,110,180,0.7)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 3])
            ctx.beginPath(); ctx.arc(q.x, q.y, pulse, 0, Math.PI * 2); ctx.stroke(); ctx.restore()
          }
        }
        /* 拖动引导 */
        if (s.drag && (s.drag.type === 'P3' || s.drag.type === 'P4')) {
          drawPinDragHint(ctx, s, s.drag.type)
        } else {
          const hint = !s.p3.placed ? '✋ 按住 P3 拖到红色出射光线上（挡住像）' : '✋ 按住 P4 拖到红色出射光线上（P3 外侧）'
          chip(ctx, 210, 110, chipW(ctx, hint, 9.4, 150), 21, hint, { fill: 'rgba(12,18,23,0.86)', stroke: 'rgba(255,206,120,0.75)', color: '#FFD591', fs: 9.4 })
        }
      }
    }

    /* 玻璃砖标签（未移走时） */
    if (inst.slab && !s.removed && inst.paper) {
      drawOutlinedText(ctx, 'aa′（玻璃砖上表面）', OX2 - BRICK_HALF, YA - 12, '#1F4E6C', { fs: 9.2, align: 'left', stroke: 'rgba(252,248,238,0.92)', lw: 2.8 })
    }

    if (s.phase === 'build') drawGhost(ctx, PART_ORDER.find(k => !inst[k]), s.clock)

    /* 顶部标签 */
    const PHASE_TITLE = {
      build: `① 按顺序装配器材（${cnt}/4）`,
      sight: '② 插针：把 P3、P4 插到出射光线上',
      measure: s.removed ? `③ 量角并记录（${s.rows.length}/3）` : '③ 移去玻璃砖，连针孔定光路',
      done: '✓ 测定玻璃砖的折射率',
    }
    drawTag(ctx, -282, -222, PHASE_TITLE[s.phase], {
      bg: 'rgba(12,18,23,0.86)', stroke: 'rgba(140,175,198,0.5)', color: '#E9F2F7', fs: 10.5, h: 24, padX: 12,
    })
    let readText
    const o = refractAt(s.i, N_GLASS)
    if (s.phase === 'build') readText = `器材 ${cnt}/4`
    else if (s.phase === 'sight') readText = `i = ${s.i}°   P3 ${s.p3.placed ? '✓' : '待插'}   P4 ${s.p4.placed ? '✓' : '待插'}`
    else if (!s.removed) readText = `i = ${s.i}°   插针完成`
    else readText = `i = ${s.i}°   r = ${o.r.toFixed(1)}°   n = ${o.ratio.toFixed(2)}`
    drawReadTag(ctx, 342, -222, readText, {
      bg: 'rgba(12,18,23,0.86)', stroke: 'rgba(140,175,198,0.5)', color: '#E9F2F7', fs: 10.5, h: 24, padX: 12,
    })

    /* 底部提示 */
    const cText = chipShort(s)
    ctx.save(); ctx.font = `800 10.5px ${FONT}`
    const cw = Math.min(690, ctx.measureText(cText).width + 32)
    ctx.restore()
    chip(ctx, 0, 217, cw, 26, cText, {
      fill: 'rgba(12,18,23,0.88)',
      stroke: s.phase === 'done' ? 'rgba(120,224,150,0.75)' : 'rgba(140,175,198,0.5)',
      color: s.phase === 'done' ? '#9BEFB4' : '#E9F2F7',
      fs: 10.5,
    })

    ctx.restore()
  }

  function chipShort(s) {
    if (s.phase === 'build') return s.msg
    if (s.phase === 'done') return GLASS_SHORT
    const o = refractAt(s.i, N_GLASS)
    if (s.phase === 'sight') {
      if (s.drag && s.drag.type === 'i') return `拖动 P1 改变入射角（15°~75°，当前 i = ${s.i}°），红线 P1→P2→O 跟着转`
      if (s.drag && (s.drag.type === 'P3' || s.drag.type === 'P4')) return `正在拖 ${s.drag.type}：看针旁胶囊提示，往提示方向挪到出射光线上`
      if (s.p3.placed && !s.p4.placed) return 'P3 挡住 P1、P2 的像了 ✓ 再把 P4 拖到红色出射光线上、P3 的外侧'
      if (s.p4.placed && !s.p3.placed) return 'P4 已在出射光线上 ✓ 还要先插 P3：拖 P3 挡住 P1、P2 的像'
      return '按住左下角的 P3 拖到红色出射光线上（挡住 P1、P2 的像），再拖 P4 到 P3 外侧的同一直线上'
    }
    if (!s.removed) return 'P3、P4 已对准出射光线 → 点右侧「移去玻璃砖」，把针孔连起来找折射光线'
    if (s.rows.length >= 3) return '三组数据已记满'
    return `已量出 i = ${s.i}°、r = ${o.r.toFixed(1)}° → 点右侧「记录这一组数据」（n = ${o.ratio.toFixed(2)}）`
  }

  /* ================= 右侧器材台 ================= */
  const s = S_.current
  const inst = s.installed
  const nextPart = PART_ORDER.find(k => !inst[k])
  const o = refractAt(s.i, N_GLASS)
  const recOk = s.phase === 'measure' && canRecord(s.i, s.rows, s.removed, pinsOn(s)) && !s.drag
  const sameI = s.rows.some(r => Math.abs(r.i - s.i) < 2.5)

  const phaseColor = { build: AMBER, sight: '#8A6D3B', measure: NAVY, done: '#2E7D32' }[s.phase]
  const statusHead = {
    build: `① 装配器材（${instCount(s)}/4）`,
    sight: '② 插针确定光路',
    measure: s.removed ? `③ 量角并记录（${s.rows.length}/3）` : '③ 移去玻璃砖',
    done: '✓ 实验完成',
  }[s.phase]

  let recordLabel
  if (s.phase === 'measure') {
    if (!s.removed) recordLabel = '先移去玻璃砖并连针孔'
    else if (sameI) recordLabel = compact ? '这个入射角已记过，换一个' : '这个入射角已经记过了——点「再做一组」换个入射角'
    else if (s.rows.length >= 3) recordLabel = '三组数据已记满'
    else recordLabel = compact
      ? `📌 记录这一组（i=${s.i}°）`
      : `📌 记录这一组数据（i = ${s.i}°，r = ${o.r.toFixed(1)}°）`
  }

  const showData = s.phase === 'measure' || s.phase === 'done'

  return (
    <div className="glr" style={{ ...BS.wrap, ...(compact && portrait ? BS.wrapStack : null) }}>
      <div className="glr-canvas" style={{ ...BS.pane, ...(compact && portrait ? BS.paneStack : null) }}>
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
        className="glr-bench"
        style={{ ...BS.bench, ...(compact ? (portrait ? BS.benchStack : BS.benchCompact) : null) }}
      >
        <div style={BS.benchHead}>
          <span style={{ ...BS.benchTitle, ...(compact ? { fontSize: 12 } : null) }}>🧰 器材台</span>
          <span style={{ ...BS.benchSub, ...(compact ? { fontSize: 9 } : null) }}>
            {compact ? '点卡片放到左边' : '点卡片，放到左边场景'}
          </span>
        </div>

        <div style={{ ...BS.palGrid, ...(compact ? { gap: 4 } : null) }}>
          {PARTS.map(p => {
            const on = !!inst[p.key]
            const isNext = !on && p.key === nextPart && s.phase === 'build'
            const base = compact
              ? (on ? BS.palCardOnSmall : BS.palCardSmall)
              : (on ? BS.palCardOn : BS.palCard)
            return (
              <button
                key={p.key}
                type="button"
                data-part={p.key}
                className={`glr-part${on ? ' is-on' : ''}${isNext ? ' is-next' : ''}`}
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
          <span style={{ color: '#546E7A', lineHeight: 1.55 }}>{s.msg}</span>
        </div>

        {s.phase === 'sight' && (
          <div style={{ fontSize: compact ? 9.5 : 10.5, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8, padding: '5px 8px', lineHeight: 1.55 }}>
            <b>光路先看清：</b>红线 <b>P1→P2→O</b> 射入玻璃 → 橙线 <b>O→O′</b>（第一次折射，折向法线）→ 红色<b>出射光线</b>从 O′ 射出（第二次折射，与入射光平行、侧移）。<br />
            ① 眼睛在右下方透过玻璃看，按住左下角 <b>P3</b> 拖到<b>出射光线（红线）</b>上挡住 P1、P2 的像，针旁变绿「✓」即对准；<br />
            ② 再按住 <b>P4</b> 拖到同一条出射光线上、P3 的外侧；<br />
            ③ 想换入射角：按住 <b>P1</b> 拖动，整条光路跟着转。
          </div>
        )}

        {s.phase === 'measure' && !s.removed && (
          <button
            type="button"
            className="glr-remove"
            style={{ ...BS.primary, ...(compact ? { fontSize: 11, padding: '6px 4px' } : null) }}
            onClick={removeGlass}
          >
            🔨 移去玻璃砖（连线找折射光线）
          </button>
        )}

        {s.phase === 'measure' && s.removed && (
          <button
            type="button"
            className="glr-record"
            style={{ ...BS.primary, ...(recOk ? null : BS.primaryBusy), ...(compact ? { fontSize: 10.5, padding: '6px 3px' } : null) }}
            disabled={!recOk}
            onClick={record}
          >
            {recordLabel}
          </button>
        )}

        {s.phase === 'measure' && s.removed && s.rows.length >= 1 && (
          <button
            type="button"
            className="glr-again"
            style={{
              width: '100%', border: '1px solid #90CAF9', background: '#E3F2FD', color: '#0D47A1',
              borderRadius: 8, padding: compact ? '6px 4px' : '7px 6px', fontSize: compact ? 10.5 : 11.5,
              fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit',
            }}
            onClick={again}
          >
            🔁 再做一组（放回玻璃砖，换入射角）
          </button>
        )}

        {showData && (
          <div style={BS.readRow}>
            {[
              { label: '入射角 i', value: `${s.i.toFixed(0)}°`, color: RED },
              { label: '折射角 r', value: `${o.r.toFixed(1)}°`, color: GREEN },
              { label: compact ? 'n' : 'n = sin i/sin r', value: o.ratio.toFixed(2), color: NAVY },
            ].map(c => (
              <div key={c.label} style={{ ...BS.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8.5 } : null) }}>
                <span>{c.label}</span>
                <b style={{ color: c.color, fontSize: compact ? 10.5 : 11.5, lineHeight: 1.3 }}>{c.value}</b>
              </div>
            ))}
          </div>
        )}

        {showData && (
          <div style={BS.tableBox}>
            <div style={BS.tableTitle}>{compact ? '📒 数据记录' : '📒 数据记录（三个不同的入射角）'}</div>
            <table style={{ ...BS.table, ...(compact ? { fontSize: 9.2 } : null) }}>
              <colgroup>
                <col style={{ width: 20 }} />
                <col style={{ width: compact ? '24%' : '23%' }} />
                <col style={{ width: compact ? '24%' : '23%' }} />
                <col />
              </colgroup>
              <thead>
                <tr>
                  <th style={BS.th}>#</th>
                  <th style={BS.th}>i</th>
                  <th style={BS.th}>r</th>
                  <th style={{ ...BS.th, whiteSpace: 'nowrap' }}>{compact ? 'n' : 'n = sin i/sin r'}</th>
                </tr>
              </thead>
              <tbody>
                {s.rows.length === 0 && (
                  <tr>
                    <td colSpan={4} style={BS.tdEmpty}>
                      还没有数据：插好 P3、P4 → 移去玻璃砖 → 量角并点「记录这一组数据」
                    </td>
                  </tr>
                )}
                {s.rows.map(r => (
                  <tr key={r.no}>
                    <td style={BS.td}>{r.no}</td>
                    <td style={{ ...BS.td, color: RED, fontWeight: 700 }}>{r.i}°</td>
                    <td style={{ ...BS.td, color: GREEN, fontWeight: 700 }}>{r.r.toFixed(1)}°</td>
                    <td style={{ ...BS.td, color: NAVY, fontWeight: 700 }}>{r.ratio.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {s.phase === 'done' && (
          <div style={BS.conclusion} data-role="conclusion">
            <b style={{ color: '#2E7D32' }}>结论：</b>{GLASS_CONCLUSION}
          </div>
        )}

        <button type="button" className="glr-reset" style={BS.resetBtn} onClick={reset}>↺ 重新开始</button>
      </aside>
    </div>
  )
}

/* ================= 器材台缩略图（96×44） ================= */
function drawThumb(ctx, kind) {
  ctx.save()
  if (kind === 'paper') {
    ctx.fillStyle = '#FFFFFF'
    ctx.beginPath(); ctx.roundRect(14, 5, 68, 34, 2.5); ctx.fill()
    ctx.strokeStyle = '#B9C6D0'; ctx.lineWidth = 1.2; ctx.stroke()
    ctx.strokeStyle = 'rgba(66,110,140,0.75)'; ctx.lineWidth = 1.2; ctx.setLineDash([5, 3])
    ctx.beginPath(); ctx.moveTo(20, 15); ctx.lineTo(76, 15); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(20, 30); ctx.lineTo(76, 30); ctx.stroke()
  } else if (kind === 'slab') {
    const g = ctx.createLinearGradient(0, 10, 0, 32)
    g.addColorStop(0, 'rgba(196,234,249,0.95)'); g.addColorStop(1, 'rgba(120,190,224,0.95)')
    ctx.fillStyle = g
    ctx.beginPath(); ctx.roundRect(16, 11, 64, 22, 3); ctx.fill()
    ctx.strokeStyle = 'rgba(40,116,152,0.95)'; ctx.lineWidth = 1.5; ctx.stroke()
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(20, 13); ctx.lineTo(76, 13); ctx.stroke()
  } else if (kind === 'pins') {
    for (const [x, y] of [[26, 14], [42, 28], [58, 16], [74, 28]]) {
      ctx.beginPath(); ctx.arc(x + 0.8, y + 1.2, 5, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(20,35,50,0.2)'; ctx.fill()
      const g = ctx.createRadialGradient(x - 1.2, y - 1.4, 0.4, x, y, 5.4)
      g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, '#9AA7B2')
      ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2)
      ctx.fillStyle = g; ctx.fill()
      ctx.strokeStyle = '#37474F'; ctx.lineWidth = 1.4; ctx.stroke()
      ctx.beginPath(); ctx.arc(x, y, 1.4, 0, Math.PI * 2); ctx.fillStyle = '#1B2A36'; ctx.fill()
    }
  } else if (kind === 'protractor') {
    ctx.beginPath(); ctx.arc(48, 30, 18, Math.PI, 0, false); ctx.closePath()
    ctx.fillStyle = 'rgba(210,236,248,0.85)'; ctx.fill()
    ctx.strokeStyle = 'rgba(50,100,130,0.95)'; ctx.lineWidth = 1.5; ctx.stroke()
    ctx.strokeStyle = 'rgba(40,80,110,0.85)'; ctx.lineWidth = 1
    for (let a = 0; a <= 180; a += 30) {
      const rr = (a * Math.PI) / 180
      ctx.beginPath(); ctx.moveTo(48 + Math.cos(rr) * 18, 30 - Math.sin(rr) * 18)
      ctx.lineTo(48 + Math.cos(rr) * 13, 30 - Math.sin(rr) * 13); ctx.stroke()
    }
  }
  ctx.restore()
}
