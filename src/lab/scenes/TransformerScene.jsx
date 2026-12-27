/**
 * TransformerScene — 变压器与远距离输电（人教版 选择性必修第二册 第 3 章 第 4 节）
 *
 * 设计参考（抖音·高中物理同类演示）：
 *  ·《探究变压器线圈两端的电压与匝数的关系》——可拆变压器 + 学生电源 + 交流电压表，
 *    结论 U₁/U₂ = n₁/n₂（误差范围内）；
 *  ·《模拟远距离送电》实验板——三只交流电压表 + 一只交流电流表 + 50Ω 线阻 + 升/降压变压器 + 灯泡，
 *    开关切换「直连」与「升压—降压」，对比用户电压与灯泡亮度；
 *  ·《为什么用高压输电》——P 不变时 U 升高 → I 减小 → ΔP = I²R 按平方骤降。
 *
 *   Tab1「🔌 变压器原理」：可拆变压器实物 + 学生电源 + 交流电压表，滑杆改 U₁ / n₁ / n₂，
 *        实时显示 U₂ 与匝数比，铁芯磁通动画；升压/降压自动判定。
 *   Tab2「🏭 远距离输电」：发电厂 → 升压变 → 输电线（含线阻）→ 降压变 → 用户灯泡，
 *        切换「直接输送 / 升压—降压」，四表读数 + ΔU、ΔP、效率，灯泡亮度随电压塌陷。
 *   Tab3「📉 损耗规律」：同一 P、R 下三个输电电压的损耗率对比 + ΔP–U 曲线 + 计算链。
 *
 * 物理口径（理想变压器）：
 *   U₁/U₂ = n₁/n₂，I₁/I₂ = n₂/n₁，P₁ = P₂；
 *   输电：I = P/U，ΔU = I·R线，ΔP = I²·R线，U用 = U − ΔU，P用 = P − ΔP。
 *   线阻、变压器均为理想模型，只讨论「电压升高、电流减小、损耗按平方下降」这一条主线。
 */
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import SceneShell from '../ui/SceneShell'
import { canvasLocal, eventToCanvas } from '../utils/pointerPos'
import { drawKnowledgeCard } from '../ui/knowledgeCard'
import { C, txt, setFont, poly, polyWalk, rrp, softCard, pill, readout, sceneLayout } from '../ui/canvasKit'

const TAU = Math.PI * 2

/** 损耗率统一格式化：全站柱标、结论、浮层都用这一套，避免 0.80% / 0.800% 打架 */
function fmtRate(rate) {
  if (!Number.isFinite(rate)) return '—'
  if (rate > 1) return '> 100%'
  const pct = rate * 100
  if (pct >= 10) return `${pct.toFixed(1)}%`
  if (pct >= 1) return `${pct.toFixed(2)}%`
  if (pct >= 0.01) return `${pct.toFixed(2)}%`
  return `${pct.toFixed(3)}%`
}

/** 损耗功率统一格式：不到 0.01 kW 改用 W，避免 25 kV 那档被写成「0.00 kW」 */
function fmtKw(kw) {
  if (!Number.isFinite(kw)) return '—'
  if (kw >= 0.01) return `${kw.toFixed(2)} kW`
  const w = kw * 1000
  return `${w >= 10 ? w.toFixed(0) : w.toFixed(1)} W`
}

/** 带白色描边的文字：压到导线/曲线上也能读清（与交流电场景同一做法） */
function txtH(ctx, s, x, y, color = C.ink, size = 11, weight = '', align = 'left') {
  ctx.save()
  setFont(ctx, size, weight)
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  ctx.lineWidth = Math.max(2.4, size * 0.44)
  ctx.strokeStyle = 'rgba(255,255,255,0.96)'
  ctx.strokeText(s, x, y)
  ctx.restore()
  txt(ctx, s, x, y, color, size, weight, align)
}

/** 额定 220 V 灯泡的亮度口径：<0.28 几乎不亮 / <0.85 偏暗 / ≤1.05 正常 / >1.05 超压偏亮 */
function lampState(U4) {
  const k = U4 / 220
  if (k < 0.28) return { k, t: '灯几乎不亮', short: '几乎不亮', c: C.red }
  if (k < 0.85) return { k, t: '灯偏暗', short: '偏暗', c: C.amber }
  if (k <= 1.05) return { k, t: '灯正常亮度', short: '', c: C.green }
  return { k, t: `灯偏亮·超压 ${Math.round((k - 1) * 100)}%`, short: `超压 ${Math.round((k - 1) * 100)}%`, c: C.redD }
}

/* ───────────── 共用：变压器（Tab1 实物 / Tab2 符号） ───────────── */

/** 可拆变压器（口字形叠片铁芯 + 两个绕组），s = 半高 */
function drawTransformer(ctx, cx, cy, s, o) {
  const { n1 = 400, n2 = 200, phase = 0, hot = 0, live = true } = o
  const limbX = 0.34 * s          // 左右柱中心
  const limbW = 0.24 * s          // 柱宽
  const hh = 0.86 * s             // 半高

  const corePath = () => {
    const x0 = cx - limbX - limbW / 2, x1 = cx + limbX + limbW / 2
    const y0 = cy - hh, y1 = cy + hh
    ctx.beginPath()
    ctx.roundRect(x0, y0, x1 - x0, y1 - y0, 6)
    ctx.roundRect(cx - 0.22 * s, cy - 0.60 * s, 0.44 * s, 1.20 * s, 4)
  }

  /* 绕组：一条连续螺旋绕在柱上，按“绕到正面 / 背面”拆成若干段。
     背面的段先画、随后被铁芯盖住 —— 所以线圈看起来是绕在铁芯上、而不是浮在表面上。 */
  const buildCoil = (sideX, turns, dir) => {
    const vis = Math.max(6, Math.min(11, Math.round(turns / 45)))
    const top = cy - 0.52 * s, bot = cy + 0.52 * s
    const H = bot - top
    const rx = limbW * 0.5 + 0.004 * s
    const ry = 0.042 * s
    const STEPS = vis * 40
    const runs = []
    let cur = null
    for (let i = 0; i <= STEPS; i++) {
      const t = i / STEPS
      const a = (dir < 0 ? Math.PI : 0) + t * vis * TAU
      const front = Math.sin(a) > 0
      if (!cur || cur.front !== front) { cur = { front, pts: [] }; runs.push(cur) }
      cur.pts.push([sideX + rx * Math.cos(a), top + H * t + ry * Math.sin(a)])
    }
    return { runs, sideX, top, bot, rx, ry }
  }

  const strokeRun = (pts, color, dark, x0, x1, back) => {
    if (pts.length < 2) return
    const path = () => {
      ctx.beginPath()
      pts.forEach((pt, i) => (i ? ctx.lineTo(pt[0], pt[1]) : ctx.moveTo(pt[0], pt[1])))
    }
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    path(); ctx.strokeStyle = dark; ctx.lineWidth = 5.2; ctx.stroke()
    const g = ctx.createLinearGradient(x0, 0, x1, 0)
    if (back) {
      g.addColorStop(0, hexA2(dark, 0.55)); g.addColorStop(1, hexA2(dark, 0.55))
    } else {
      g.addColorStop(0, hexA2(color, 0.45)); g.addColorStop(0.28, color)
      g.addColorStop(0.74, color); g.addColorStop(1, dark)
    }
    path(); ctx.strokeStyle = g; ctx.lineWidth = 3.4; ctx.stroke()
  }

  const L = buildCoil(cx - limbX, n1, -1)
  const R = buildCoil(cx + limbX, n2, 1)
  const coils = [[L, C.blue, C.blueD], [R, C.red, C.redD]]

  // ① 绕到铁芯背面的部分（会被铁芯盖住）
  coils.forEach(([c, col, dk]) => c.runs.filter((r) => !r.front)
    .forEach((r) => strokeRun(r.pts, col, dk, c.sideX - c.rx, c.sideX + c.rx, true)))

  // ② 铁芯（叠片填充 + 内部槽挖空）
  ctx.save()
  const g = ctx.createLinearGradient(cx - 0.6 * s, cy, cx + 0.6 * s, cy)
  g.addColorStop(0, '#6E7A82'); g.addColorStop(0.45, '#AEB9C0'); g.addColorStop(0.62, '#C9D2D8'); g.addColorStop(1, '#7C878F')
  corePath()
  ctx.fillStyle = g
  ctx.fill('evenodd')
  ctx.save()
  corePath(); ctx.clip('evenodd')
  ctx.strokeStyle = 'rgba(60,72,80,0.28)'; ctx.lineWidth = 1
  for (let yy = cy - hh; yy < cy + hh; yy += 0.055 * s) {
    ctx.beginPath(); ctx.moveTo(cx - 0.62 * s, yy); ctx.lineTo(cx + 0.62 * s, yy); ctx.stroke()
  }
  ctx.restore()
  corePath()
  ctx.strokeStyle = '#4E5A62'; ctx.lineWidth = 1.6; ctx.stroke()
  ctx.restore()

  // ③ 绕到正面的部分 + 引出线
  const leads = []
  coils.forEach(([c, col, dk]) => {
    c.runs.filter((r) => r.front)
      .forEach((r) => strokeRun(r.pts, col, dk, c.sideX - c.rx, c.sideX + c.rx, false))
    const dir = c.sideX < cx ? -1 : 1
    const lead = 0.17 * s
    const ex = c.sideX + dir * (c.rx + lead)
    poly(ctx, [[c.sideX + dir * c.rx, c.top], [ex, c.top]], col, 2.6)
    poly(ctx, [[c.sideX + dir * c.rx, c.bot], [ex, c.bot]], col, 2.6)
    leads.push({ topX: ex, topY: c.top, botX: ex, botY: c.bot })
  })

  // 铁芯磁通动画：沿铁芯中线走一圈，方向随交流电翻向
  const loop = []
  const mrx = 0.34 * s, mry = 0.72 * s
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * TAU - Math.PI / 2
    loop.push([cx + Math.cos(a) * mrx, cy + Math.sin(a) * mry])
  }
  const walk = polyWalk(loop)
  const dir = Math.cos(phase) >= 0 ? 1 : -1
  for (let i = 0; i < 9 && live; i++) {
    const p = walk(((i / 9) + phase / TAU * dir + 1) % 1)
    ctx.beginPath(); ctx.arc(p.x, p.y, 2.6, 0, TAU)
    ctx.fillStyle = `rgba(217,119,6,${0.45 + 0.35 * Math.abs(Math.cos(phase))})`; ctx.fill()
  }

  // 热点（铜损/发热示意）
  if (hot > 0.08) {
    ctx.save()
    ctx.globalAlpha = Math.min(0.5, hot * 0.5)
    ctx.fillStyle = 'rgba(255,120,60,1)'
    ctx.beginPath(); ctx.ellipse(cx, cy + 0.86 * s, 0.5 * s, 0.06 * s, 0, 0, TAU); ctx.fill()
    ctx.restore()
  }
  return { L: leads[0], R: leads[1], limbX, limbW, s }
}

/** 变压器电路符号（卧式）：两个绕组 + 双线铁芯，h = 半高 */
function transformerSymbol(ctx, cx, cy, h, o) {
  const { label1 = 'n₁', label2 = 'n₂', color1 = C.blue, color2 = C.red, hot = 0 } = o
  const coilW = 0.34 * h, gap = 0.10 * h
  // 铁芯两竖线
  ctx.strokeStyle = '#5F7079'; ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(cx - gap, cy - h * 0.86); ctx.lineTo(cx - gap, cy + h * 0.86)
  ctx.moveTo(cx + gap, cy - h * 0.86); ctx.lineTo(cx + gap, cy + h * 0.86)
  ctx.stroke()
  const span = h * 1.4
  const turns = 5
  const step = span / turns
  const r = step * 0.5
  const drawWinding = (x0, color, dir) => {
    ctx.strokeStyle = color; ctx.lineWidth = 2.8; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(x0, cy - span / 2)
    for (let i = 0; i < turns; i++) {
      const yc = cy - span / 2 + step * (i + 0.5)
      ctx.arc(x0, yc, r, -Math.PI / 2, Math.PI / 2, dir < 0)
    }
    ctx.lineTo(x0, cy + span / 2)
    ctx.stroke()
  }
  const axL = cx - gap - coilW * 0.6
  const axR = cx + gap + coilW * 0.6
  drawWinding(axL, color1, 1)
  drawWinding(axR, color2, -1)
  txt(ctx, label1, axL - h * 0.16, cy + h * 0.9, color1, 11.5, 'bold', 'center')
  txt(ctx, label2, axR + h * 0.16, cy + h * 0.9, color2, 11.5, 'bold', 'center')
  if (hot > 0.05) {
    ctx.save(); ctx.globalAlpha = Math.min(0.4, hot * 0.4)
    ctx.fillStyle = 'rgba(255,120,60,1)'
    ctx.beginPath(); ctx.ellipse(cx, cy, gap * 3.2, h * 0.95, 0, 0, TAU); ctx.fill()
    ctx.restore()
  }
  return { inX: axL, outX: axR, halfH: h, span }
}

/** 学生电源（低压交流） */
function drawPowerBox(ctx, x, y, w, h, o) {
  const { u = 12, _phase = 0 } = o
  ctx.save()
  ctx.shadowColor = 'rgba(30,50,60,0.18)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 4
  const g = ctx.createLinearGradient(x, y, x, y + h)
  g.addColorStop(0, '#F7FAFC'); g.addColorStop(1, '#DDE7EC')
  rrp(ctx, x, y, w, h, 10); ctx.fillStyle = g; ctx.fill()
  ctx.restore()
  rrp(ctx, x, y, w, h, 10); ctx.strokeStyle = '#B9C7CF'; ctx.lineWidth = 1.2; ctx.stroke()
  // 面板
  txt(ctx, '学生电源', x + 14, y + 20, C.ink, 13, 'bold')
  txt(ctx, '低压交流输出', x + 14, y + 38, C.faint, 10.5)
  // 显示屏
  const dv = u.toFixed(1)
  rrp(ctx, x + 14, y + 50, w - 76, 34, 6)
  ctx.fillStyle = '#20303A'; ctx.fill()
  txt(ctx, dv, x + 22, y + 67, '#7FE3A8', 17, 'bold')
  txt(ctx, 'V', x + 22 + dv.length * 9.6 + 5, y + 66, 'rgba(127,227,168,0.85)', 12.5, 'bold')
  // 旋钮
  ctx.beginPath(); ctx.arc(x + w - 26, y + 67, 13, 0, TAU)
  const kg = ctx.createRadialGradient(x + w - 30, y + 63, 2, x + w - 26, y + 67, 14)
  kg.addColorStop(0, '#ffffff'); kg.addColorStop(1, '#8FA0AA')
  ctx.fillStyle = kg; ctx.fill(); ctx.strokeStyle = '#7A8A94'; ctx.lineWidth = 1.2; ctx.stroke()
  ctx.beginPath(); ctx.moveTo(x + w - 26, y + 67); ctx.lineTo(x + w - 26, y + 58)
  ctx.strokeStyle = '#42525C'; ctx.lineWidth = 2; ctx.stroke()
  // 接线柱
  const posts = [[x + 24, y + h - 16, C.red], [x + w - 26, y + h - 16, '#222']]
  posts.forEach(([px, py, col]) => {
    ctx.beginPath(); ctx.arc(px, py, 7, 0, TAU)
    const pg = ctx.createRadialGradient(px - 2, py - 2, 1, px, py, 7)
    pg.addColorStop(0, '#FFFFFF'); pg.addColorStop(0.35, col); pg.addColorStop(1, 'rgba(0,0,0,0.55)')
    ctx.fillStyle = pg; ctx.fill()
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 1; ctx.stroke()
  })
  txt(ctx, '~', x + w / 2, y + h - 16, C.sub, 13, 'bold', 'center')
  return { topPost: { x: x + 24, y: y + h - 16 }, botPost: { x: x + w - 26, y: y + h - 16 } }
}

/** 交流数字电压表 */
function drawVoltmeter(ctx, x, y, w, h, o) {
  const { value = 0, label = '交流电压表', unit = 'V', postSide = 'bottom' } = o
  ctx.save()
  ctx.shadowColor = 'rgba(30,50,60,0.18)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 4
  rrp(ctx, x, y, w, h, 12); ctx.fillStyle = '#FFFFFF'; ctx.fill()
  ctx.restore()
  rrp(ctx, x, y, w, h, 12); ctx.strokeStyle = '#C9D5DC'; ctx.lineWidth = 1.2; ctx.stroke()
  rrp(ctx, x, y, w, 26, 12); ctx.fillStyle = '#EDF3F7'; ctx.fill()
  ctx.beginPath(); ctx.rect(x, y + 14, w, 12); ctx.fillStyle = '#EDF3F7'; ctx.fill()
  txt(ctx, label, x + 12, y + 13, C.sub, 11.5, 'bold')
  // 表盘
  rrp(ctx, x + 14, y + 38, w - 28, h - (postSide === 'left' ? 52 : 74), 8)
  const dg = ctx.createLinearGradient(x, y + 38, x, y + h - 36)
  dg.addColorStop(0, '#1B2A33'); dg.addColorStop(1, '#2B3F4A')
  ctx.fillStyle = dg; ctx.fill()
  const val = value >= 100 ? value.toFixed(0) : value.toFixed(1)
  const vcy = y + 38 + (h - (postSide === 'left' ? 52 : 74)) / 2 + 1
  txt(ctx, val, x + w - 56, vcy, '#8FF0BC', 27, 'bold', 'right')
  txt(ctx, unit, x + w - 50, vcy + 2, '#8FF0BC', 14, 'bold')
  // 接线柱
  const posts = postSide === 'left'
    ? [[x + 2, y + h * 0.34], [x + 2, y + h * 0.70]]
    : [[x + 26, y + h - 12], [x + w - 26, y + h - 12]]
  posts.forEach(([px, py], i) => {
    ctx.beginPath(); ctx.arc(px, py, 6.5, 0, TAU)
    const pg = ctx.createRadialGradient(px - 2, py - 2, 1, px, py, 6.5)
    pg.addColorStop(0, '#fff'); pg.addColorStop(0.35, i ? '#222' : C.red); pg.addColorStop(1, 'rgba(0,0,0,0.5)')
    ctx.fillStyle = pg; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1; ctx.stroke()
  })
  return postSide === 'left'
    ? { topPost: { x: x + 2, y: y + h * 0.34 }, botPost: { x: x + 2, y: y + h * 0.70 } }
    : { topPost: { x: x + 26, y: y + h - 12 }, botPost: { x: x + w - 26, y: y + h - 12 } }
}

/** 闸刀开关：底座 + 两个接线柱 + 刀片 */
function drawKnifeSwitch(ctx, x, y, len, closed) {
  rrp(ctx, x - 20, y - 4, len + 40, 26, 6)
  ctx.fillStyle = '#EFF4F7'; ctx.fill()
  ctx.strokeStyle = '#C6D3DA'; ctx.lineWidth = 1.2; ctx.stroke()
  // 刀片
  const ex = closed ? x + len : x + len * Math.cos(-0.78)
  const ey = closed ? y : y + len * Math.sin(-0.78)
  ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ex, ey)
  ctx.strokeStyle = '#9E6B2E'; ctx.lineWidth = 5.6; ctx.stroke()
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ex, ey)
  ctx.strokeStyle = '#D5A059'; ctx.lineWidth = 3.4; ctx.stroke()
  // 接线柱
  ;[x, x + len].forEach((px) => {
    ctx.beginPath(); ctx.arc(px, y, 6.4, 0, TAU)
    const g = ctx.createRadialGradient(px - 2, y - 2, 1, px, y, 6.6)
    g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.4, '#9AA9B2'); g.addColorStop(1, '#5C6A73')
    ctx.fillStyle = g; ctx.fill()
    ctx.strokeStyle = 'rgba(40,50,58,0.35)'; ctx.lineWidth = 1; ctx.stroke()
  })
}

/** 小灯泡（亮度 0..1） */
function drawBulb(ctx, cx, cy, r, bright = 0) {
  if (bright > 0.02) {
    const g = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 3.2)
    g.addColorStop(0, `rgba(255,214,102,${0.55 * bright})`)
    g.addColorStop(0.45, `rgba(255,196,64,${0.22 * bright})`)
    g.addColorStop(1, 'rgba(255,196,64,0)')
    ctx.fillStyle = g
    ctx.beginPath(); ctx.arc(cx, cy, r * 3.2, 0, TAU); ctx.fill()
  }
  ctx.beginPath(); ctx.arc(cx, cy - r * 0.15, r, 0, TAU)
  const gg = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.45, r * 0.1, cx, cy - r * 0.1, r)
  gg.addColorStop(0, bright > 0.5 ? '#FFF6CF' : '#FFFFFF')
  gg.addColorStop(0.55, bright > 0.5 ? `rgba(255,214,102,${0.65 + 0.3 * bright})` : 'rgba(236,244,248,0.95)')
  gg.addColorStop(1, 'rgba(200,216,224,0.95)')
  ctx.fillStyle = gg; ctx.fill()
  ctx.strokeStyle = '#9FB0BA'; ctx.lineWidth = 1.4; ctx.stroke()
  // 灯丝
  ctx.beginPath()
  ctx.moveTo(cx - r * 0.35, cy + r * 0.05)
  ctx.lineTo(cx - r * 0.16, cy - r * 0.55)
  ctx.lineTo(cx + r * 0.16, cy - r * 0.55)
  ctx.lineTo(cx + r * 0.35, cy + r * 0.05)
  ctx.strokeStyle = bright > 0.4 ? '#FF9F1C' : '#8A98A1'; ctx.lineWidth = 1.6; ctx.stroke()
  // 灯头
  rrp(ctx, cx - r * 0.34, cy + r * 0.52, r * 0.68, r * 0.5, 2)
  ctx.fillStyle = '#B9C7CF'; ctx.fill()
  ctx.strokeStyle = '#8A98A1'; ctx.lineWidth = 1; ctx.stroke()
}

/* ───────────── 主组件 ───────────── */

export default function TransformerScene() {
  const canvasRef = useRef(null)
  const [, forceUpdate] = useState(0)
  const [tab, setTab] = useState(() => {
    if (typeof window === 'undefined') return 1
    const q = new URLSearchParams(window.location.search)
    const t = +(q.get('tf') || 1)
    return t >= 1 && t <= 3 ? t : 1
  })
  const [conclusionOpen, setConclusionOpen] = useState(false)
  // 手机窄屏：桌面右栏知识卡在画布外抛一个「📖 知识」浮层
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && window.innerWidth < 1020)
  const [knowOpen, setKnowOpen] = useState(false)
  // 竖持时整页被旋转成横版，用 portal 正着提示一次「把手机横过来」
  const [portraitTip, setPortraitTip] = useState(false)
  const [_running, setRunningState] = useState(true)

  const S = useRef({
    tab: 1,
    t: 0,
    running: true,
    // Tab1
    U1: 12, n1: 400, n2: 200, Rload: 20, sw1: true,
    // Tab2 / Tab3
    P: 5,           // 输送功率 kW
    k: 10,          // 升压比 n2/n1
    Rline: 10,      // 线路总电阻 Ω
    mode: 'boost',  // boost | direct
    cardScroll: 0,
  })

  useEffect(() => { S.current.tab = tab }, [tab])

  const rerender = () => forceUpdate((n) => n + 1)
  function syncRun() { setRunningState(S.current.running) }

  /* ── 计算：Tab1 ── */
  function calc1(s) {
    if (!s.sw1) return { U2: 0, I2: 0, P2: 0 }   // 开关断开：原线圈无电流，铁芯无交变磁通
    const U2 = s.U1 * (s.n2 / s.n1)
    const I2 = U2 / s.Rload
    const P2 = U2 * I2
    return { U2, I2, P2 }
  }
  /* ── 计算：Tab2 / Tab3 ── */
  function calc2(s) {
    const P = s.P * 1000
    const Ug = 250                     // 发电机输出电压 V
    const U2 = s.mode === 'boost' ? Ug * s.k : Ug
    const I = P / U2
    const dU = I * s.Rline
    const dP = I * I * s.Rline
    const U3 = Math.max(0, U2 - dU)
    const U4 = s.mode === 'boost' ? U3 / s.k : U3
    const Pu = Math.max(0, P - dP)
    return { P, Ug, U2, I, dU, dP, U3, U4, Pu, eff: Pu / P }
  }

  /* ── 画布主循环 ── */
  const renderRef = useRef(() => {})
  function render(R2) {
    const cvs = canvasRef.current
    if (!cvs || !R2.W) return
    const ctx = R2.ctx, W = R2.W, H = R2.H
    advance()
    const s = S.current
    ctx.clearRect(0, 0, W, H)
    ctx.fillStyle = C.bg
    ctx.fillRect(0, 0, W, H)
    cvs._areas = []
    const A = sceneLayout(W, H)
    A.areas = cvs._areas
    if (s.tab === 1) (A.compact ? drawTab1C : drawTab1)(ctx, A, s)
    else if (s.tab === 2) (A.compact ? drawTab2C : drawTab2)(ctx, A, s)
    else (A.compact ? drawTab3C : drawTab3)(ctx, A, s)

    if (A.panel) {
      const know = s.tab === 1 ? KNOW1 : s.tab === 2 ? KNOW2 : KNOW3
      const out = drawKnowledgeCard(ctx, A.panel, know, {
        title: s.tab === 1 ? '📖 变压器知识' : s.tab === 2 ? '📖 输电知识' : '📖 损耗规律',
        scroll: s.cardScroll,
        tip: (c, lx, ly) => {
          if (s.tab === 1) {
            const { U2 } = calc1(s)
            txt(c, `U₁/U₂ = n₁/n₂ = ${(s.n1 / s.n2).toFixed(2)} · U₂ = ${U2.toFixed(1)} V`, lx, ly, '#8A6A46', 11)
          } else {
            const r = calc2(s)
            txt(c, `P = ${s.P} kW，I = ${r.I.toFixed(1)} A，ΔP = ${fmtKw(r.dP / 1000)}`, lx, ly, '#8A6A46', 11)
          }
        },
      })
      cvs._cardBox = {
        x: A.panel.x, y: A.panel.y + 2, w: A.panel.w, h: out.cardH,
        maxScroll: out.maxScroll, scroll: out.scroll,
      }
    } else cvs._cardBox = null
  }
  renderRef.current = render

  const lastT = useRef(0)
  function advance() {
    const s = S.current
    const now = performance.now()
    const dt = lastT.current ? Math.min(0.06, (now - lastT.current) / 1000) : 0
    lastT.current = now
    if (s.running) s.t += dt
  }

  useEffect(() => {
    const cvs = canvasRef.current
    if (!cvs) return
    const R2 = { canvas: cvs, ctx: cvs.getContext('2d'), W: 0, H: 0 }
    const resize = () => {
      cvs.width = cvs.clientWidth * devicePixelRatio
      cvs.height = cvs.clientHeight * devicePixelRatio
      R2.ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0)
      R2.W = cvs.clientWidth; R2.H = cvs.clientHeight
    }
    resize(); cvs._R = R2
    renderRef.current(R2)
    let raf = 0
    const loop = () => { renderRef.current(R2); raf = requestAnimationFrame(loop) }
    raf = requestAnimationFrame(loop)
    const ro = new ResizeObserver(() => { resize(); renderRef.current(R2) })
    ro.observe(cvs)
    let tipT = 0
    if (window.innerHeight > window.innerWidth) {
      tipT = setTimeout(() => {
        setPortraitTip(true)
        setTimeout(() => setPortraitTip(false), 3200)
      }, 700)
    }
    const onWinResize = () => {
      setNarrow(window.innerWidth < 1020)
      if (window.innerWidth >= 1020) setKnowOpen(false)
    }
    window.addEventListener('resize', onWinResize)
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); clearTimeout(tipT)
      window.removeEventListener('resize', onWinResize)
    }
  }, [])

  /* 调试钩子 */
  useEffect(() => {
    window.__tfScene = {
      getState: () => ({ tab: S.current.tab, t1: calc1(S.current), t2: calc2(S.current), mode: S.current.mode }),
    }
    return () => { delete window.__tfScene }
  }, [])

  /* 交互 */
  /** 统一的命中测试：point 是 canvas 本地坐标 */
  function hitAt(x, y) {
    const cvs = canvasRef.current
    if (!cvs) return
    const box = cvs._cardBox
    if (box && box.maxScroll > 0 && x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h) {
      S.current.cardDrag = { y0: y, s0: S.current.cardScroll }
      return
    }
    for (const a of cvs._areas || []) {
      if (x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h) {
        if (a.onClick) { a.onClick(x, y); rerender(); return }
      }
    }
  }

  function handleDown(e) {
    // 触摸统一走下面的 touch 通道：强制横屏（整页 rotate 90°）时 pointer 事件的
    // 本地坐标不可靠，而 touch 的 clientX/Y 可以用 canvasLocal 正确逆变换
    if (e.pointerType === 'touch') return
    if (e.button !== 0) return
    const { x, y } = eventToCanvas(canvasRef.current, e)
    hitAt(x, y)
  }

  function handleTouchStart(e) {
    if (!e.touches || e.touches.length !== 1) return
    const cvs = canvasRef.current
    if (!cvs) return
    const t = e.touches[0]
    const p = canvasLocal(cvs, t.clientX, t.clientY)
    hitAt(p.x, p.y)
  }

  function handleTouchMove(e) {
    const cvs = canvasRef.current
    if (!cvs || !S.current.cardDrag) return
    const t = e.touches && e.touches[0]
    if (!t) return
    const p = canvasLocal(cvs, t.clientX, t.clientY)
    S.current.cardScroll = Math.max(0, S.current.cardDrag.s0 - (p.y - S.current.cardDrag.y0))
  }

  function handleTouchEnd() { S.current.cardDrag = null }
  function handleMove(e) {
    const { y } = eventToCanvas(canvasRef.current, e)
    const s = S.current
    if (s.cardDrag) {
      s.cardScroll = Math.max(0, s.cardDrag.s0 - (y - s.cardDrag.y0))
    }
  }
  function handleUp() { S.current.cardDrag = null }
  function handleWheel(e) {
    const box = canvasRef.current._cardBox
    if (!box || box.maxScroll <= 0) return
    const { x } = eventToCanvas(canvasRef.current, e)
    if (x < box.x || x > box.x + box.w) return
    e.preventDefault()
    S.current.cardScroll = Math.max(0, Math.min(box.maxScroll, S.current.cardScroll + e.deltaY * 0.6))
  }

  function reset() {
    Object.assign(S.current, {
      U1: 12, n1: 400, n2: 200, Rload: 20,
      P: 5, k: 10, Rline: 10, mode: 'boost', t: 0, cardScroll: 0, running: true,
    })
    syncRun(); rerender()
  }

  /* ═══════════ 手机紧凑版：三个 Tab 各一套重排（桌面版完全不动） ═══════════ */

  /** Tab1 紧凑：公式条 + 电源 → 变压器 → 电压表 横排 */
  function drawTab1C(ctx, A, s) {
    const bx = A.stage.x + 4, by = A.stage.y + 28
    const bw = A.stage.w - 8, bh = A.stage.h - 32
    softCard(ctx, bx, by, bw, bh, { r: 12 })
    const { U2 } = calc1(s)
    const ratio = s.n1 / s.n2
    const up = s.n2 > s.n1

    /* 顶部公式条 */
    txt(ctx, 'U₁ / U₂ = n₁ / n₂', bx + 14, by + 18, C.ink, 13, 'bold')
    txt(ctx, s.sw1
      ? `${s.U1.toFixed(1)} V / ${U2.toFixed(1)} V = ${s.n1} / ${s.n2} = ${ratio.toFixed(2)}`
      : '开关断开 → 无交变磁通 → U₂ = 0',
    bx + 146, by + 18, s.sw1 ? C.sub : C.amber, 11.5)
    txt(ctx, up ? '↑ 升压变压器' : '↓ 降压变压器', bx + bw - 14, by + 18,
      up ? C.redD : C.blueD, 11.5, 'bold', 'right')

    /* 竖直分带：公式条 34 | 装置区（含绕组标签）| 底部说明 16 */
    const topY = by + 34
    const botY = by + bh - 26
    const availH = botY - topY
    const midY = (topY + botY) / 2
    // 变压器含上下绕组标签的总高约 1.72·ts，先按可用高度反算，避免标签压公式条/说明
    const ts = Math.max(46, Math.min(96, (availH - 46) / 1.72))

    /* 电源 */
    const pw = Math.min(150, bw * 0.19), ph = Math.min(availH, 118)
    const pb = drawPowerBox(ctx, bx + 14, midY - ph / 2, pw, ph, { u: s.U1, phase: s.t * TAU * 0.5 })
    /* 变压器 */
    const tc = bx + bw * 0.42
    const tr = drawTransformer(ctx, tc, midY, ts, { n1: s.n1, n2: s.n2, phase: s.t * TAU * 0.5, live: s.sw1 })
    /* 电压表 */
    const vmw = Math.min(190, bw * 0.23), vmh = Math.min(availH, 124)
    const vmx = bx + bw - vmw - 14, vmy = midY - vmh / 2
    const vm = drawVoltmeter(ctx, vmx, vmy, vmw, vmh, { value: U2, postSide: 'left' })

    /* 绕组标注：贴在铁芯左右外沿（装置中部高度），既不压上下走线，也不压两行文字；
       窄画布上 ts 变小、线圈边沿离字更近，所以再让 5 px 并加白晕，780 档也不压线圈 */
    txtH(ctx, `n₁ ${s.n1} 匝`, tc - ts * 0.46 - 13, midY + 4, C.blue, 11, 'bold', 'right')
    txtH(ctx, `n₂ ${s.n2} 匝`, tc + ts * 0.46 + 13, midY + 4, C.red, 11, 'bold', 'left')

    /* 导线：电源 → 开关 → 原线圈（从卡片左侧外沿绕过，不穿卡片内部文字） */
    const p1 = [pb.topPost.x, pb.topPost.y]
    const p2 = [pb.botPost.x, pb.botPost.y]
    const lTop = [tr.L.topX, tr.L.topY], lBot = [tr.L.botX, tr.L.botY]
    const outL = bx + 6
    const yTop = topY + 6
    const yBot = botY - 4
    const swLen = Math.min(44, (tr.L.topX - outL) * 0.28)
    // 开关落在「电源右侧、变压器左侧」的空白带，不再压在电源卡上
    const swX = bx + 14 + pw + 14
    poly(ctx, [p1, [outL, p1[1]], [outL, yTop], [swX, yTop]], C.blueD, 2.2)
    poly(ctx, [[swX + swLen, yTop], [lTop[0] - 12, yTop], [lTop[0] - 12, lTop[1]], lTop], C.blueD, 2.2)
    poly(ctx, [p2, [p2[0], yBot], [lBot[0] - 12, yBot], [lBot[0] - 12, lBot[1]], lBot], C.blueD, 2.2)
    drawKnifeSwitch(ctx, swX, yTop, swLen, s.sw1)
    A.areas.push({ x: swX - 18, y: yTop - 22, w: swLen + 36, h: 64, onClick: () => { s.sw1 = !s.sw1 } })
    // 开关状态写在开关正下方，位置在电源与变压器之间的空档
    txt(ctx, s.sw1 ? '开关：闭合' : '开关：断开·点我', swX + 2, yTop + 26,
      s.sw1 ? C.green : C.redD, 10.5, 'bold', 'left')

    /* 副线圈 → 电压表 */
    const rTop = [tr.R.topX, tr.R.topY]
    const rBot = [tr.R.botX, tr.R.botY]
    const vTop = [vm.topPost.x, vm.topPost.y], vBot = [vm.botPost.x, vm.botPost.y]
    const jx = vmx - 18
    poly(ctx, [rTop, [jx, rTop[1]], [jx, vTop[1]], vTop], C.redD, 2.2)
    poly(ctx, [rBot, [jx, rBot[1]], [jx, vBot[1]], vBot], C.redD, 2.2)

    /* 电流光点 */
    const dir = Math.cos(s.t * TAU * 0.5) >= 0 ? 1 : -1
    if (s.sw1) {
      const dots = (pts, n, color) => {
        const walk = polyWalk(pts)
        for (let i = 0; i < n; i++) {
          const p = walk(((i / n) + (s.t * 0.35 * dir + 1) % 1) % 1)
          ctx.beginPath(); ctx.arc(p.x, p.y, 2.8, 0, TAU)
          ctx.fillStyle = color; ctx.fill()
        }
      }
      dots([p1, [p1[0], yTop], [swX, yTop]], 2, C.amber)
      dots([[swX + swLen, yTop], [lTop[0] - 12, yTop], [lTop[0] - 12, lTop[1]], lTop], 2, C.amber)
      dots([p2, [p2[0], yBot], [lBot[0] - 12, yBot], [lBot[0] - 12, lBot[1]], lBot], 3, C.amber)
    }

    /* 底部一行：空载口径 */
    txt(ctx, s.sw1
      ? '副线圈只接电压表（理想表不分流）：I₂ = 0，U₂ 只由 U₁ 与匝数比决定'
      : '开关断开：原线圈无电流，铁芯无交变磁通，副线圈感应不出电压',
    bx + 14, by + bh - 10, s.sw1 ? C.sub : C.amber, 11)
  }

  /** Tab2 紧凑：4 读数 + 示意图 + 模式切换 + 读数条 */
  function drawTab2C(ctx, A, s) {
    const bx = A.stage.x + 4, by = A.stage.y + 28
    const bw = A.stage.w - 8, bh = A.stage.h - 32
    softCard(ctx, bx, by, bw, bh, { r: 12 })
    const r = calc2(s)
    const boost = s.mode === 'boost'

    // 顶部四读数（压扁）
    const gap = 8
    const rw = (bw - 20 - gap * 3) / 4, rh = 46, ry = by + 8
    const lampTop = lampState(r.U4)
    readout(ctx, bx + 10, ry, rw, rh, { title: '发电机输出 U₁', value: r.Ug.toFixed(0), unit: 'V', fs: 16 })
    readout(ctx, bx + 10 + (rw + gap), ry, rw, rh, {
      title: boost ? '升压后 U₂' : '直接输送 U₂', value: r.U2.toFixed(0), unit: 'V', fs: 16,
      color: boost ? C.blueD : C.amber, sub: boost ? `×${s.k}` : '未升压',
    })
    readout(ctx, bx + 10 + 2 * (rw + gap), ry, rw, rh, {
      title: '线路电流 I', value: r.I.toFixed(1), unit: 'A', fs: 16, color: r.I > 20 ? C.redD : C.green,
    })
    readout(ctx, bx + 10 + 3 * (rw + gap), ry, rw, rh, {
      title: '用户电压 U₄', value: r.U4.toFixed(0), unit: 'V', fs: 16,
      // 颜色跟灯泡状态走：248 V 是超压，不能标成绿色的「正常」
      color: lampTop.c,
      sub: lampTop.short,
    })

    /* 底部：模式切换 + 读数条 */
    const pillY = by + bh - 40
    const pillW = 128
    ;[
      { k: 'direct', label: '① 直接输送', x: bx + 12 },
      { k: 'boost', label: '② 升压—降压', x: bx + 12 + pillW + 10 },
    ].forEach((c) => {
      const b = pill(ctx, c.x, pillY, pillW, 30, c.label, { on: s.mode === c.k, color: C.blue, size: 11.5 })
      A.areas.push({ ...b, onClick: () => { s.mode = c.k } })
    })

    const mx = bx + 12 + 2 * (pillW + 10) + 6
    // 右侧让出「查看结论」浮钮的宽度（约 116 px），否则最后一格「效率」被钮压住
    const mw = bx + bw - 12 - mx - 116
    const mh = 56
    const my = by + bh - 56
    softCard(ctx, mx, my, mw, mh, { r: 10, fill: '#F7FBFD', shadow: false })
    const cells = [
      { t: 'ΔU 压降', v: `${r.dU.toFixed(0)} V`, c: r.dU > 100 ? C.redD : C.green },
      { t: 'ΔP 损耗', v: `${(r.dP / 1000).toFixed(2)} kW`, c: r.dP > 500 ? C.redD : C.green },
      { t: 'P用户', v: `${(r.Pu / 1000).toFixed(2)} kW`, c: C.ink },
      { t: '效率', v: `${(r.eff * 100).toFixed(1)}%`, c: r.eff > 0.95 ? C.green : r.eff > 0.7 ? C.amber : C.redD },
    ]
    const cw = mw / 4
    cells.forEach((c, i) => {
      const cxx = mx + cw * i + 12
      txt(ctx, c.t, cxx, my + 18, C.faint, 9.5, 'bold')
      txt(ctx, c.v, cxx, my + 40, c.c, 14, 'bold')
      if (i) {
        ctx.beginPath(); ctx.moveTo(mx + cw * i, my + 10); ctx.lineTo(mx + cw * i, my + mh - 10)
        ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke()
      }
    })

    /* 中部示意图：分带布局，所有文字都落在空白带里或有底色，不压图形
       带1 符号上方标签 · 带2 装置本体 · 带3 线间胶囊 */
    const top = ry + rh + 10, bot = pillY - 10
    const midY = top + (bot - top) * 0.54
    const spanH = Math.min(60, Math.max(28, (bot - top) * 0.30))
    const heat = Math.min(1, r.dP / 3000)

    // 发电厂：圆 + 上方名称 + 下方电压，三者各占一行，互不压叠
    const gcx = bx + 30
    const gr = Math.min(13, spanH * 0.36)
    ctx.beginPath(); ctx.arc(gcx, midY, gr, 0, TAU)
    ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.strokeStyle = C.ink; ctx.lineWidth = 1.8; ctx.stroke()
    txt(ctx, 'G', gcx, midY, C.ink, 11.5, 'bold', 'center')
    // 「发电厂」放在圆右侧同一行：放在圆上方会被输电线穿过（780 档尤其明显）
    txt(ctx, '发电厂', gcx + gr + 8, midY, C.faint, 10.5, '', 'left')
    txt(ctx, `${r.Ug.toFixed(0)} V`, gcx, midY + gr + 16, C.sub, 10.5, 'bold', 'center')

    // 两台变压器：只有升压—降压模式才接入；直接输送走旁路，不画变压器符号
    const t1x = gcx + gr + 52
    const t2x = bx + bw - 156
    const sym1 = boost ? transformerSymbol(ctx, t1x, midY, spanH, { label1: '', label2: '', hot: 0.04 }) : null
    const sym2 = boost ? transformerSymbol(ctx, t2x, midY, spanH, { label1: '', label2: '', hot: 0.05 }) : null
    const symLabY = midY - spanH * 1.16 - 6
    txt(ctx, boost ? `升压 n₁→n₂ ×${s.k}` : '升压·未接入', t1x, symLabY - 14, boost ? C.blueD : C.faint, 11.5, 'bold', 'center')
    txt(ctx, boost ? `降压 n₃→n₄ ×${s.k}` : '降压·未接入', t2x, symLabY - 14, boost ? C.redD : C.faint, 11.5, 'bold', 'center')
    if (boost) {
      txt(ctx, `250→${r.U2.toFixed(0)} V`, t1x, symLabY + 3, C.sub, 10, '', 'center')
      txt(ctx, `${r.U2.toFixed(0)}→${r.U4.toFixed(0)} V`, t2x, symLabY + 3, C.sub, 10, '', 'center')
    }

    // 用户：与桌面版一致画三只灯，电压、状态各占一行
    const ux = bx + bw - 42
    const lamp = lampTop
    const bri = Math.max(0, Math.min(1.2, lamp.k))
    const br = Math.min(9.5, spanH * 0.26)
    ;[-1, 0, 1].forEach((d, i) => {
      drawBulb(ctx, ux + d * (br * 2.3), midY - 6, br, bri * (0.6 + 0.15 * Math.abs(Math.sin(s.t * 3 + i))))
    })
    txt(ctx, `${r.U4.toFixed(0)} V`, ux, midY + br + 16, lamp.c, 11.5, 'bold', 'center')
    txt(ctx, '用户', ux, midY - br - 16, C.faint, 10.5, '', 'center')

    // 输电线：直接输送时从发电机直通用户（旁路）
    const lx0 = boost ? sym1.outX : gcx + gr
    const lx1 = boost ? sym2.inX : ux - br * 2.6
    const wireColor = heat > 0.15
      ? `rgb(${Math.round(110 + 130 * heat)},${Math.round(130 - 45 * heat)},${Math.round(140 - 70 * heat)})`
      : '#7C8B95'
    const yT = midY - spanH * 0.5, yB = midY + spanH * 0.5
    const sag = (yy) => {
      const arr = []
      for (let i = 0; i <= 12; i++) {
        const k = i / 12
        arr.push([lx0 + (lx1 - lx0) * k, yy + Math.sin(k * Math.PI) * Math.min(6, spanH * 0.14)])
      }
      return arr
    }
    if (boost) {
      poly(ctx, [[gcx + gr, yT], [lx0, yT]], '#7C8B95', 2)
      poly(ctx, [[gcx + gr, yB], [lx0, yB]], '#7C8B95', 2)
      poly(ctx, [[lx1, yT], [ux - br * 2.6, yT]], '#7C8B95', 2)
      poly(ctx, [[lx1, yB], [ux - br * 2.6, yB]], '#7C8B95', 2)
    }
    poly(ctx, sag(yT), wireColor, 2.2)
    poly(ctx, sag(yB), wireColor, 2.2)

    // 线阻胶囊先量宽度，铁塔摆在「胶囊两侧空档的中点」——这样塔和胶囊永不交叠
    const rcx = (lx0 + lx1) / 2
    const rTxt = `R线 ${s.Rline} Ω · ΔU ${r.dU.toFixed(0)} V`
    ctx.font = 'bold 11px system-ui, sans-serif'
    const rBoxW = ctx.measureText(rTxt).width + 20
    const towerGap = Math.max(0, (lx1 - lx0 - rBoxW) / 2)
    if (towerGap >= 34) {
      ;[rcx - rBoxW / 2 - towerGap / 2, rcx + rBoxW / 2 + towerGap / 2].forEach((tx) => {
        ctx.save(); ctx.strokeStyle = '#93A3AC'; ctx.lineWidth = 1.3
        ctx.beginPath()
        ctx.moveTo(tx - 7, midY + spanH * 0.62); ctx.lineTo(tx, midY - spanH * 1.02); ctx.lineTo(tx + 7, midY + spanH * 0.62)
        ctx.moveTo(tx - 11, yT); ctx.lineTo(tx + 11, yT)
        ctx.stroke(); ctx.restore()
      })
    }

    // 线阻：带底色的胶囊夹在两条线之间（有底色，线不会穿过文字）
    softCard(ctx, rcx - rBoxW / 2, midY - 10, rBoxW, 20, { r: 8, fill: '#FFF7EC', stroke: '#F0D9B8', shadow: false })
    txt(ctx, rTxt, rcx, midY + 4, heat > 0.5 ? C.redD : C.amber, 11, 'bold', 'center')
  }

  /** Tab3 紧凑：左柱状图 + 右六步链 */
  function drawTab3C(ctx, A, s) {
    const bx = A.stage.x + 4, by = A.stage.y + 28
    const bw = A.stage.w - 8, bh = A.stage.h - 32
    const r = calc2(s)
    const dc = calc2({ ...s, mode: 'direct' })
    const P = s.P * 1000

    /* 左：三档柱状图 */
    const lw = bw * 0.545
    softCard(ctx, bx, by, lw, bh, { r: 12 })
    txt(ctx, '同样送 P，电压越高损耗越小', bx + 14, by + 20, C.ink, 12, 'bold')
    txt(ctx, `P = ${s.P} kW，R线 = ${s.Rline} Ω 不变`, bx + 14, by + 37, C.faint, 10)

    const kU = [1, s.k, s.k * 10]
    const bars = kU.map((kk) => {
      const U = 250 * kk
      const I = P / U
      return { U, kk, I, rate: (I * I * s.Rline) / P }
    })
    /* 底部对照条：手机上没有桌面那两块右侧小卡，「50 V vs 248 V」这组数字必须留在屏上 */
    const cmpH = 52, cmpY = by + bh - cmpH - 8
    const chartX = bx + 42, chartTop = by + 60, chartBot = cmpY - 34
    for (let i = 0; i <= 4; i++) {
      const pct = i * 25
      const yy = chartBot - (chartBot - chartTop) * (pct / 100)
      ctx.beginPath(); ctx.moveTo(chartX - 8, yy); ctx.lineTo(bx + lw - 14, yy)
      if (i) ctx.setLineDash([4, 6])
      ctx.strokeStyle = i ? 'rgba(147,163,172,0.38)' : 'rgba(120,140,152,0.75)'
      ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([])
      txt(ctx, `${pct}%`, chartX - 12, yy, C.faint, 9.5, '', 'right')
    }
    const barW = 46
    const innerW = bx + lw - 20 - chartX
    const gap = (innerW - barW * 3) / 2
    bars.forEach((b, i) => {
      const x = chartX + 6 + i * (barW + gap)
      const hgt = Math.max(3, (chartBot - chartTop) * Math.min(1, b.rate))
      const col = b.rate > 0.2 ? C.red : b.rate > 0.02 ? C.amber : C.green
      const bg = ctx.createLinearGradient(0, chartBot - hgt, 0, chartBot)
      bg.addColorStop(0, col); bg.addColorStop(1, hexA2(col, 0.55))
      rrp(ctx, x, chartBot - hgt, barW, hgt, 5)
      ctx.fillStyle = bg; ctx.fill()
      const lab = fmtRate(b.rate)
      // 矮柱标签抬到轴上方固定高度，避免压住 0% 刻度线
      txt(ctx, lab, x + barW / 2, chartBot - Math.max(hgt, 16) - 8, col, 10.5, 'bold', 'center')
      txt(ctx, b.U >= 1000 ? `${(b.U / 1000).toFixed(b.U >= 10000 ? 0 : 1)}k V` : `${b.U.toFixed(0)} V`,
        x + barW / 2, chartBot + 13, C.sub, 10, 'bold', 'center')
      txt(ctx, `ΔP ${fmtKw(b.rate * P / 1000)}`, x + barW / 2, chartBot + 27, C.faint, 9.5, '', 'center')
    })

    // 对照条：同一 P、同一线阻，直送 vs 升压
    softCard(ctx, bx + 8, cmpY, lw - 16, cmpH, { r: 10, fill: '#F7FBFD', shadow: false })
    const cmpCols = [
      { t: '① 直送', u: `${dc.U4.toFixed(0)} V`, p: fmtKw(dc.dP / 1000), c: C.redD, ratio: dc.U4 / 220 },
      { t: `② 升压 ×${s.k}`, u: `${r.U4.toFixed(0)} V`, p: fmtKw(r.dP / 1000), c: C.green, ratio: r.U4 / 220 },
    ]
    const colW = (lw - 16 - 26) / 2
    cmpCols.forEach((c, i) => {
      const x = bx + 20 + i * (colW + 14)
      // 括号里给出「相对额定 220 V 的百分比」，条形长度才有参照系
      const pct = Math.round(c.ratio * 100)
      txt(ctx, `${c.t} 用户 ${c.u}（额定 ${pct}%）`, x, cmpY + 15, c.c, 10.5, 'bold')
      rrp(ctx, x, cmpY + 24, colW - 12, 5, 2.5); ctx.fillStyle = '#E7EDF1'; ctx.fill()
      rrp(ctx, x, cmpY + 24, Math.max(3, (colW - 12) * Math.min(1, c.ratio)), 5, 2.5)
      ctx.fillStyle = c.c; ctx.fill()
      if (c.ratio > 1) txt(ctx, '›', x + colW - 12, cmpY + 23, c.c, 13, 'bold')
      txt(ctx, `损耗 ${c.p}`, x, cmpY + 41, c.ratio > 1 || c.ratio < 0.6 ? c.c : C.faint, 10)
    })

    /* 右：算一遍六步 */
    const rx = bx + lw + 10
    const rw2 = bw - lw - 10
    softCard(ctx, rx, by, rw2, bh, { r: 12 })
    txt(ctx, '算一遍：电从电厂到你家', rx + 14, by + 20, C.ink, 12, 'bold')
    const steps = [
      ['输送功率', 'P = UI（不变）', `${s.P.toFixed(0)} kW`, C.ink],
      ['线路电流', 'I = P / U₂', `${r.I.toFixed(2)} A`, C.blueD],
      ['线路压降', 'ΔU = I·R线', `${r.dU.toFixed(0)} V`, C.amber],
      ['线路损耗', 'ΔP = I²·R线', `${(r.dP / 1000).toFixed(2)} kW`, r.dP > 1000 ? C.redD : C.green],
      ['用户得到', 'P用 = P − ΔP', `${(r.Pu / 1000).toFixed(2)} kW`, C.ink],
      ['输电效率', 'η = P用 / P', `${(r.eff * 100).toFixed(1)} %`, r.eff > 0.95 ? C.green : C.amber],
    ]
    const sy0 = by + 34
    // 每步并成一行（栏名 + 公式在左、数值在右），行高再小也不会两行互压；底部给「查看结论」留 40 px
    const rowH = Math.max(20, Math.min(34, (bh - 46 - 40) / steps.length))
    steps.forEach((st, i) => {
      const yy = sy0 + i * rowH + rowH * 0.62
      txt(ctx, `${i + 1}`, rx + 16, yy, st[3], 10, 'bold', 'center')
      txt(ctx, st[0], rx + 28, yy, C.sub, 11, 'bold')
      txt(ctx, st[1], rx + 104, yy, C.faint, 10)
      txt(ctx, st[2], rx + rw2 - 14, yy, st[3], 13.5, 'bold', 'right')
      if (i < steps.length - 1) {
        ctx.beginPath(); ctx.moveTo(rx + 16, yy + 6); ctx.lineTo(rx + 16, yy + rowH - 2)
        ctx.setLineDash([3, 3]); ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([])
      }
    })
  }

  /* ═══════════ Tab1：变压器原理 ═══════════ */
  function drawTab1(ctx, A, s) {
    const bx = A.stage.x + 8, by = A.stage.y + 8
    const bw = A.stage.w - 16, bh = A.stage.h - 16
    softCard(ctx, bx, by, bw, bh, { r: 14 })

    const { U2 } = calc1(s)
    const cy = by + bh * 0.435
    const tc = bx + bw * 0.43
    const ts = Math.min(bh * 0.375, 296)

    // 电源
    const pb = drawPowerBox(ctx, bx + 40, cy - 78, 206, 156, { u: s.U1, phase: s.t * TAU * 0.5 })
    // 变压器
    const tr = drawTransformer(ctx, tc, cy, ts, { n1: s.n1, n2: s.n2, phase: s.t * TAU * 0.5, live: s.sw1 })
    // 电压表（接线柱在左侧，避免导线穿表）
    const vmx = bx + bw - 268, vmy = cy - 96, vmw = 226, vmh = 192
    const vm = drawVoltmeter(ctx, vmx, vmy, vmw, vmh, { value: U2, postSide: 'left' })
    // 绕组标签
    txt(ctx, '原线圈 n₁', tc - tr.limbX, cy - ts * 0.96, C.blue, 12.5, 'bold', 'center')
    txt(ctx, '副线圈 n₂', tc + tr.limbX, cy - ts * 0.96, C.red, 12.5, 'bold', 'center')
    txt(ctx, `${s.n1} 匝`, tc - tr.limbX, cy + ts * 0.98, C.blue, 12, 'bold', 'center')
    txt(ctx, `${s.n2} 匝`, tc + tr.limbX, cy + ts * 0.98, C.red, 12, 'bold', 'center')

    // 表下提示
    if (s.sw1) {
      txt(ctx, 'U₂ 只由 U₁ 和匝数比决定', vmx + 2, vmy + vmh + 30, C.faint, 11)
      txt(ctx, '接上负载只改变电流 I₂', vmx + 2, vmy + vmh + 48, C.faint, 11)
    } else {
      txt(ctx, '开关断开：原线圈无电流 → 铁芯无交变磁通', vmx + 2, vmy + vmh + 30, C.amber, 11)
      txt(ctx, '所以副线圈感应不出电压，U₂ = 0', vmx + 2, vmy + vmh + 48, C.amber, 11)
    }

    // 导线：电源 → 原线圈
    const p1 = [pb.topPost.x, pb.topPost.y]
    const p2 = [pb.botPost.x, pb.botPost.y]
    const lTop = [tr.L.topX, tr.L.topY], lBot = [tr.L.botX, tr.L.botY]
    const yTopWire = Math.max(by + 74, cy - ts * 1.02)
    const yBotWire = Math.min(by + bh - 128, cy + ts * 1.06)
    const swX = p1[0] + 96, swLen = 74, swY = yTopWire
    const pathP1 = [p1, [p1[0] - 40, p1[1]], [p1[0] - 40, yTopWire], [swX, yTopWire]]
    const pathP2 = [[swX + swLen, yTopWire], [lTop[0] - 16, yTopWire], [lTop[0] - 16, lTop[1]], lTop]
    const pathN = [p2, [p2[0], yBotWire], [lBot[0] - 16, yBotWire], [lBot[0] - 16, lBot[1]], lBot]
    poly(ctx, pathP1, C.blueD, 2.6)
    poly(ctx, pathP2, C.blueD, 2.6)
    poly(ctx, pathN, C.blueD, 2.6)
    drawKnifeSwitch(ctx, swX, swY, swLen, s.sw1)
    A.areas.push({ x: swX - 22, y: swY - 26, w: swLen + 44, h: 72, onClick: () => { s.sw1 = !s.sw1 } })
    // 开关状态：正下方有一条从电源下接线柱下来的竖线，文字必须带白晕才不会被划断
    txtH(ctx, s.sw1 ? '电源开关：闭合' : '电源开关：断开·点我', swX + swLen / 2, swY + 44,
      s.sw1 ? C.green : C.redD, 11, 'bold', 'center')

    // 副线圈 → 电压表（沿表左侧走线）
    const rTop = [tr.R.topX, tr.R.topY]
    const rBot = [tr.R.botX, tr.R.botY]
    const vTop = [vm.topPost.x, vm.topPost.y], vBot = [vm.botPost.x, vm.botPost.y]
    const jx = vmx - 26
    const pathS1 = [rTop, [jx, rTop[1]], [jx, vTop[1]], vTop]
    const pathS2 = [rBot, [jx, rBot[1]], [jx, vBot[1]], vBot]
    poly(ctx, pathS1, C.redD, 2.6)
    poly(ctx, pathS2, C.redD, 2.6)

    // 电流光点
    const dir = Math.cos(s.t * TAU * 0.5) >= 0 ? 1 : -1
    const dotsOn = (pts, n, color, phase) => {
      const walk = polyWalk(pts)
      for (let i = 0; i < n; i++) {
        const p = walk(((i / n) + phase) % 1)
        ctx.beginPath(); ctx.arc(p.x, p.y, 3.1, 0, TAU)
        ctx.fillStyle = color; ctx.fill()
      }
    }
    if (s.sw1) {
      dotsOn(pathP1, 3, C.amber, (s.t * 0.35 * dir + 1) % 1)
      dotsOn(pathP2, 3, C.amber, (s.t * 0.35 * dir + 1) % 1)
      dotsOn(pathN, 5, C.amber, (s.t * 0.35 * dir + 1) % 1)
      dotsOn(pathS1, 4, C.red, (s.t * 0.35 * dir + 1) % 1)
      dotsOn(pathS2, 4, C.red, (s.t * 0.35 * dir + 1) % 1)
    }

    // 底部：关系式面板
    const fx = bx + 24, fy = by + bh - 112, fw = bw - 48, fh = 92
    softCard(ctx, fx, fy, fw, fh, { r: 12, fill: '#F7FBFD', shadow: false })
    const ratio = s.n1 / s.n2
    const up = s.n2 > s.n1
    // 左：公式
    txt(ctx, 'U₁ / U₂ = n₁ / n₂', fx + 22, fy + 30, C.ink, 17, 'bold')
    txt(ctx, s.sw1
      ? `${s.U1.toFixed(1)} V / ${U2.toFixed(1)} V = ${s.n1} / ${s.n2} = ${ratio.toFixed(2)}`
      : '开关断开：原线圈无电流，铁芯里没有交变磁通，U₂ = 0 V',
      fx + 22, fy + 58, s.sw1 ? C.sub : C.amber, 12.5)
    // 右：结论徽章
    const badgeW = 128
    const bxx = fx + fw - badgeW - 22
    rrp(ctx, bxx, fy + 20, badgeW, 44, 10)
    ctx.fillStyle = up ? C.redL : C.blueL; ctx.fill()
    txt(ctx, up ? '↑ 升压变压器' : '↓ 降压变压器', bxx + badgeW / 2, fy + 42, up ? C.redD : C.blueD, 14, 'bold', 'center')
    txt(ctx, `n₂ ${up ? '>' : '<'} n₁`, bxx + badgeW / 2, fy + 42, 'rgba(0,0,0,0)', 1, '', 'center')

    // 载荷口径（副线圈只接理想电压表，不分流 → I₂ = 0）
    txt(ctx, s.sw1
      ? '副线圈只接电压表（理想表不分流）：I₂ = 0，P₂ = 0'
      : '开关断开：原线圈无电流 → 铁芯无交变磁通 → U₂ = 0',
    fx + 22, fy + 78, C.faint, 11.5)
  }

  /* ═══════════ Tab2：远距离输电 ═══════════ */
  function drawTab2(ctx, A, s) {
    const bx = A.stage.x + 8, by = A.stage.y + 8
    const bw = A.stage.w - 16, bh = A.stage.h - 16
    softCard(ctx, bx, by, bw, bh, { r: 14 })
    const r = calc2(s)
    const boost = s.mode === 'boost'

    /* 顶部四表 */
    const rw = (bw - 48 - 36) / 4, rh = 62, ry = by + 14
    const lampTop = lampState(r.U4)
    readout(ctx, bx + 24, ry, rw, rh, { title: '发电机输出 U₁', value: r.Ug.toFixed(0), unit: 'V', color: C.ink })
    readout(ctx, bx + 24 + (rw + 12), ry, rw, rh, {
      title: boost ? '升压后 U₂' : '直接输送 U₂', value: r.U2.toFixed(0), unit: 'V',
      color: boost ? C.blueD : C.amber, sub: boost ? `×${s.k}` : '未升压',
    })
    readout(ctx, bx + 24 + 2 * (rw + 12), ry, rw, rh, {
      title: '线路电流 I', value: r.I.toFixed(1), unit: 'A', color: r.I > 20 ? C.redD : C.green,
    })
    readout(ctx, bx + 24 + 3 * (rw + 12), ry, rw, rh, {
      title: '用户电压 U₄', value: r.U4.toFixed(0), unit: 'V',
      color: lampTop.c,
    })

    /* 主图（上移，给底部「沿线电压变化」卡腾出不压叠的位置） */
    const midY = ry + rh + 118
    const symH = 72
    const yT = midY - symH * 0.70, yB = midY + symH * 0.70
    const heat = Math.min(1, r.dP / 3000)

    // 发电厂
    const fw = 118, fh = 112, fx = bx + 30, fy = midY - 58
    softCard(ctx, fx, fy, fw, fh, { r: 10, shadow: false, fill: '#FBFDFE' })
    const roof = [[fx + 16, fy + 52], [fx + 16, fy + 26], [fx + 38, fy + 38], [fx + 38, fy + 26], [fx + 60, fy + 38], [fx + 60, fy + 52]]
    ctx.beginPath()
    roof.forEach((pt, i) => (i ? ctx.lineTo(pt[0], pt[1]) : ctx.moveTo(pt[0], pt[1])))
    ctx.closePath()
    ctx.fillStyle = '#E3EBF0'; ctx.fill()
    ctx.strokeStyle = C.steel; ctx.lineWidth = 1.4; ctx.stroke()
    // 烟囱
    rrp(ctx, fx + 62, fy + 16, 10, 34, 2); ctx.fillStyle = '#E3EBF0'; ctx.fill(); ctx.strokeStyle = C.steel; ctx.stroke()
    // 发电机
    ctx.beginPath(); ctx.arc(fx + 38, fy + 74, 16, 0, TAU)
    ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.stroke()
    txt(ctx, 'G', fx + 38, fy + 74, C.ink, 15, 'bold', 'center')
    txt(ctx, '发电厂', fx + fw / 2, fy + fh + 14, C.sub, 11.5, 'bold', 'center')

    // 用户（先算位置：右边沿决定降压变摆在哪）
    const uw = 138, uh = 150, ux = bx + bw - uw - 34, uy = midY - 72
    softCard(ctx, ux, uy, uw, uh, { r: 12, shadow: false, fill: '#FBFDFE' })
    const lamp = lampTop
    const bri = Math.max(0, Math.min(1.2, lamp.k))
    for (let i = 0; i < 3; i++) {
      drawBulb(ctx, ux + 34 + i * 35, midY - 24, 13, bri * (0.6 + 0.15 * Math.abs(Math.sin(s.t * 3 + i))))
    }
    txt(ctx, '用户（额定 220 V）', ux + uw / 2, midY + 24, C.sub, 11, 'bold', 'center')
    txt(ctx, lamp.t, ux + uw / 2, midY + 48, lamp.c, 11.5, 'bold', 'center')

    // 两台变压器：只有「升压—降压」模式才接入电路。
    // 直接输送时电流走导线旁路，若仍画变压器、导线从铁芯里穿过去，学生一定会问「到底接没接」。
    // 位置按「发电厂右沿 + 用户卡左沿」实测排布：写死 bx+bw-372 会把两台压到一起，输电线只剩一百多像素
    const symHalf = symH * 0.30
    const t1x = fx + fw + 34 + symHalf
    const t2x = ux - 34 - symHalf
    const s1 = boost ? transformerSymbol(ctx, t1x, midY, symH, { label1: 'n₁', label2: 'n₂', hot: 0.04 }) : null
    const s2 = boost ? transformerSymbol(ctx, t2x, midY, symH, { label1: 'n₃', label2: 'n₄', hot: 0.05 }) : null
    // 绕组颜色沿用 Tab1 的「蓝=原线圈、红=副线圈」；电压直接标在符号上方，
    // 免得学生把「蓝＝低压、红＝高压」套到降压变上（降压变左侧恰恰是 2500 V）
    txt(ctx, boost ? `升压变 ×${s.k}` : '升压变·未接入', t1x, midY - symH - 34, boost ? C.blueD : C.faint, 11.5, 'bold', 'center')
    txt(ctx, boost ? `降压变 ×${s.k}` : '降压变·未接入', t2x, midY - symH - 34, boost ? C.redD : C.faint, 11.5, 'bold', 'center')
    if (boost) {
      txt(ctx, `250 V → ${r.U2.toFixed(0)} V`, t1x, midY - symH - 15, C.sub, 10.5, '', 'center')
      txt(ctx, `${r.U2.toFixed(0)} V → ${r.U4.toFixed(0)} V`, t2x, midY - symH - 15, C.sub, 10.5, '', 'center')
    }
    // 底部「升压」「降压」小字已由上方「升压变 / 降压变」标注承担，删去以免被底部曲线卡切到

    // 短接线：发电厂 → 升压变，降压变 → 用户（变压器接入时才有这段）
    if (boost) {
      poly(ctx, [[fx + fw, yT], [s1.inX, yT]], '#7C8B95', 2.4)
      poly(ctx, [[fx + fw, yB], [s1.inX, yB]], '#7C8B95', 2.4)
      poly(ctx, [[s2.outX, yT], [ux, yT]], '#7C8B95', 2.4)
      poly(ctx, [[s2.outX, yB], [ux, yB]], '#7C8B95', 2.4)
    }

    // 长输电线（带垂度）：直接输送时整段从发电厂直通用户 —— 这就是旁路，不经变压器
    const lx0 = boost ? s1.outX : fx + fw
    const lx1 = boost ? s2.inX : ux
    const wireColor = heat > 0.15 ? `rgb(${Math.round(110 + 130 * heat)},${Math.round(130 - 45 * heat)},${Math.round(140 - 70 * heat)})` : '#7C8B95'
    const sag = (yy) => {
      const arr = []
      for (let i = 0; i <= 16; i++) {
        const k = i / 16
        arr.push([lx0 + (lx1 - lx0) * k, yy + Math.sin(k * Math.PI) * 12])
      }
      return arr
    }
    const wireA = sag(yT), wireB = sag(yB)
    poly(ctx, wireA, wireColor, 2.6)
    poly(ctx, wireB, wireColor, 2.6)

    // 铁塔：塔位取「胶囊两侧空档的中点」，保证塔身、横担都不压中间的「R线」胶囊；空档太窄就不画塔
    const rcx = (lx0 + lx1) / 2
    const towerGap = Math.max(0, (lx1 - lx0 - 128) / 2)
    if (towerGap >= 56) {
      ;[rcx - 64 - towerGap / 2, rcx + 64 + towerGap / 2].forEach((tx) => {
        ctx.save()
        ctx.strokeStyle = '#93A3AC'; ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.moveTo(tx - 13, midY + 62); ctx.lineTo(tx, midY - 74); ctx.lineTo(tx + 13, midY + 62)
        ctx.moveTo(tx - 9, midY + 24); ctx.lineTo(tx + 9, midY + 24)
        ctx.moveTo(tx - 5, midY - 16); ctx.lineTo(tx + 5, midY - 16)
        ctx.moveTo(tx - 22, midY - 40); ctx.lineTo(tx + 22, midY - 40)
        ctx.moveTo(tx, midY - 74); ctx.lineTo(tx, midY - 40)
        ctx.stroke()
        ctx.restore()
      })
    }

    // 线阻标记
    const rcy = midY
    softCard(ctx, rcx - 64, rcy - 24, 128, 48, { r: 9, shadow: false, fill: '#FFF7EC', stroke: '#F0D9B8' })
    txt(ctx, `R线 = ${s.Rline} Ω`, rcx, rcy - 6, C.amber, 12, 'bold', 'center')
    txt(ctx, `ΔU = ${r.dU.toFixed(0)} V`, rcx, rcy + 13, `rgba(180,90,20,${0.5 + 0.5 * heat})`, 10.5, 'bold', 'center')

    // 电流光点
    const walk = polyWalk(wireA)
    const spd = Math.min(0.85, 0.08 + r.I / 60)
    for (let i = 0; i < 8; i++) {
      const pt = walk(((i / 8) + s.t * spd) % 1)
      ctx.beginPath(); ctx.arc(pt.x, pt.y, 3.4, 0, TAU)
      ctx.fillStyle = heat > 0.5 ? '#E05A2B' : '#2C6FAF'; ctx.fill()
    }

    /* 沿线电压变化 */
    // 卡顶由示意图下沿决定（铁塔底 midY+62、灯泡卡底 midY+78），卡底给模式条留 118 px
    const chY = Math.min(midY + 86, by + bh - 288)
    const chH = by + bh - 118 - chY
    softCard(ctx, bx + 24, chY, bw - 48, chH, { r: 12, fill: '#F7FBFD', shadow: false })
    txt(ctx, boost ? '沿线电压变化：升压 → 沿线微降 → 降压 → 到用户' : `沿线电压变化：没升压，电压沿线路一路塌到 ${r.U4.toFixed(0)} V`, bx + 42, chY + 22, C.ink, 13, 'bold')
    const px0 = bx + 74, px1 = bx + bw - 64
    const py0 = chY + 54, py1 = chY + chH - 42
    const Umax = Math.max(r.U2 * 1.12, 300)
    const yOf = (u) => py1 - (u / Umax) * (py1 - py0)
    // 坐标轴
    ctx.beginPath(); ctx.moveTo(px0, py0 - 6); ctx.lineTo(px0, py1); ctx.lineTo(px1, py1)
    ctx.strokeStyle = C.faint; ctx.lineWidth = 1.1; ctx.stroke()
    txt(ctx, 'U/V', px0 - 8, py0 - 10, C.faint, 10.5, 'bold', 'right')
    for (let k = 1; k <= 3; k++) {
      const yy = py1 - ((py1 - py0) / 4) * k
      ctx.beginPath(); ctx.moveTo(px0, yy); ctx.lineTo(px1, yy)
      ctx.setLineDash([5, 6]); ctx.strokeStyle = 'rgba(147,163,172,0.32)'; ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([])
    }
    // 折线：0 发电 | 升压 | 沿线下降 | 降压 | 用户
    const xs = [0, 0.17, 0.17, 0.70, 0.70, 1]
    const us = [r.Ug, r.Ug, r.U2, r.U3, r.U4, r.U4]
    const P = xs.map((k, i) => [px0 + (px1 - px0) * k, yOf(us[i])])
    ctx.beginPath()
    P.forEach((pt, i) => (i ? ctx.lineTo(pt[0], pt[1]) : ctx.moveTo(pt[0], pt[1])))
    ctx.strokeStyle = C.blue; ctx.lineWidth = 2.6; ctx.stroke()
    // 平台标注
    const tags = [
      { i: 0, t: `${r.Ug.toFixed(0)} V`, c: C.ink },
      { i: 2, t: `${r.U2.toFixed(0)} V`, c: C.blueD },
      { i: 3, t: `${r.U3.toFixed(0)} V`, c: C.amber },
      { i: 5, t: `${r.U4.toFixed(0)} V`, c: r.U4 > 180 ? C.green : C.redD },
    ]
    tags.forEach((g) => {
      const pt = P[g.i]
      ctx.beginPath(); ctx.arc(pt[0], pt[1], 3.6, 0, TAU); ctx.fillStyle = g.c; ctx.fill()
      txt(ctx, g.t, pt[0] + (g.i === 0 ? 8 : g.i === 5 ? -6 : 6), pt[1] - 12, g.c, 11, 'bold', g.i === 5 ? 'right' : 'left')
    })
    // 底部里程碑
    const marks = [
      [0.02, '发电厂'], [0.17, '升压'], [0.44, '输电线'], [0.70, '降压'], [0.92, '用户'],
    ]
    marks.forEach(([k, t]) => txt(ctx, t, px0 + (px1 - px0) * k, py1 + 20, C.faint, 11, '', k > 0.8 ? 'right' : 'center'))

    /* 底部：模式切换 + 读数条 */
    const sy = by + bh - 104
    ;[
      { k: 'direct', label: '① 直接输送', x: bx + 24 },
      { k: 'boost', label: '② 升压—降压', x: bx + 158 },
    ].forEach((c) => {
      const b = pill(ctx, c.x, sy + 8, 126, 32, c.label, { on: s.mode === c.k, color: C.blue })
      A.areas.push({ ...b, onClick: () => { s.mode = c.k } })
    })

    const mx = bx + 320, my = sy + 4, mw = bw - 344, mh = 72
    softCard(ctx, mx, my, mw, mh, { r: 12, fill: '#F7FBFD', shadow: false })
    const cells = [
      { t: 'ΔU 线路压降', v: `${r.dU.toFixed(0)} V`, c: r.dU > 100 ? C.redD : C.green },
      { t: 'ΔP 线路损耗', v: `${(r.dP / 1000).toFixed(2)} kW`, c: r.dP > 500 ? C.redD : C.green },
      { t: 'P用户', v: `${(r.Pu / 1000).toFixed(2)} kW`, c: C.ink },
      { t: '输电效率', v: `${(r.eff * 100).toFixed(1)}%`, c: r.eff > 0.95 ? C.green : r.eff > 0.7 ? C.amber : C.redD },
    ]
    const cw = mw / 4
    cells.forEach((c, i) => {
      const cxx = mx + cw * i + 16
      txt(ctx, c.t, cxx, my + 22, C.faint, 10.5, 'bold')
      txt(ctx, c.v, cxx, my + 48, c.c, 17, 'bold')
      if (i) {
        ctx.beginPath(); ctx.moveTo(mx + cw * i, my + 14); ctx.lineTo(mx + cw * i, my + mh - 14)
        ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke()
      }
    })
  }

  /* ═══════════ Tab3：损耗规律 ═══════════ */
  function drawTab3(ctx, A, s) {
    const bx = A.stage.x + 8, by = A.stage.y + 8
    const bw = A.stage.w - 16, bh = A.stage.h - 16
    const r = calc2(s)
    const dc = calc2({ ...s, mode: 'direct' })
    const P = s.P * 1000

    /* ── 左卡：三档输电电压的损耗率对比 ── */
    const lw = bw * 0.46
    softCard(ctx, bx, by, lw, bh, { r: 14 })
    txt(ctx, '同样输送 P，电压越高、损耗越小', bx + 24, by + 30, C.ink, 14.5, 'bold')
    txt(ctx, `P = ${s.P} kW，R线 = ${s.Rline} Ω 保持不变`, bx + 24, by + 52, C.faint, 11.5)

    const kU = [1, s.k, s.k * 10]
    const bars = kU.map((kk) => {
      const U = 250 * kk
      const I = P / U
      return { U, kk, I, rate: (I * I * s.Rline) / P }
    })

    const chartX = bx + 80, chartTop = by + 128, chartBot = by + bh - 232
    for (let i2 = 0; i2 <= 4; i2++) {
      const pct = i2 * 25
      const yy = chartBot - (chartBot - chartTop) * (pct / 100)
      ctx.beginPath(); ctx.moveTo(chartX - 10, yy); ctx.lineTo(chartX + lw - 96, yy)
      if (i2) ctx.setLineDash([4, 6])
      ctx.strokeStyle = i2 ? 'rgba(147,163,172,0.38)' : 'rgba(120,140,152,0.75)'
      ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([])
      txt(ctx, `${pct}%`, chartX - 18, yy, C.faint, 10.5, '', 'right')
    }
    txt(ctx, '线路损耗率 ΔP/P（柱高 = 损耗占比）', bx + 26, chartTop - 26, C.sub, 10.5, 'bold')

    const barW = 86
    const gap = (lw - 140 - barW * 3) / 2
    bars.forEach((b, i2) => {
      const x = chartX + i2 * (barW + gap)
      const hgt = Math.max(4, (chartBot - chartTop) * Math.min(1, b.rate))
      const col = b.rate > 0.2 ? C.red : b.rate > 0.02 ? C.amber : C.green
      const bg = ctx.createLinearGradient(0, chartBot - hgt, 0, chartBot)
      bg.addColorStop(0, col); bg.addColorStop(1, hexA2(col, 0.55))
      rrp(ctx, x, chartBot - hgt, barW, hgt, 6)
      ctx.fillStyle = bg; ctx.fill()
      const lab = fmtRate(b.rate)
      // 矮柱（0.80% / 0.008%）标签抬到轴上方固定高度，避免压住 0% 刻度线
      txt(ctx, lab, x + barW / 2, chartBot - Math.max(hgt, 18) - 12, col, 13, 'bold', 'center')
      txt(ctx, `U = ${b.U >= 1000 ? (b.U / 1000).toFixed(b.U >= 10000 ? 0 : 1) + ' kV' : b.U.toFixed(0) + ' V'}`,
        x + barW / 2, chartBot + 20, C.sub, 11.5, 'bold', 'center')
      txt(ctx, `I = ${b.I.toFixed(b.I < 1 ? 2 : 1)} A`, x + barW / 2, chartBot + 38, C.faint, 10.5, '', 'center')
      txt(ctx, `ΔP = ${fmtKw(b.rate * P / 1000)}`, x + barW / 2, chartBot + 56, C.faint, 10.5, '', 'center')
    })

    // 底部一句钩子
    const hy = by + bh - 148
    softCard(ctx, bx + 24, hy, lw - 48, 104, { r: 12, fill: '#F7FBFD', shadow: false })
    txt(ctx, `升压 ×${s.k}：电流 ${dc.I.toFixed(1)} A → ${r.I.toFixed(1)} A`, bx + 44, hy + 28, C.ink, 12.5, 'bold')
    txt(ctx, `损耗 ${(dc.dP / 1000).toFixed(2)} kW → ${(r.dP / 1000).toFixed(2)} kW（降到 1/${s.k * s.k}）`, bx + 44, hy + 56, C.green, 12.5, 'bold')
    txt(ctx, `同一根电线、同样的功率，只是把电压抬高 ${s.k} 倍`, bx + 44, hy + 82, C.faint, 10.5)

    /* ── 右卡：计算链 + 两种送法 + 曲线 ── */
    const rx = bx + lw + 14, rw2 = bw - lw - 14
    softCard(ctx, rx, by, rw2, bh, { r: 14 })
    txt(ctx, '算一遍：电从电厂到你家', rx + 22, by + 28, C.ink, 14.5, 'bold')
    const steps = [
      { k: '输送功率', f: 'P = UI（保持不变）', v: `${s.P.toFixed(0)} kW`, c: C.ink },
      { k: '线路电流', f: 'I = P / U₂', v: `${r.I.toFixed(2)} A`, c: C.blueD },
      { k: '线路压降', f: 'ΔU = I·R线', v: `${r.dU.toFixed(0)} V`, c: C.amber },
      { k: '线路损耗', f: 'ΔP = I²·R线', v: `${(r.dP / 1000).toFixed(2)} kW`, c: r.dP > 1000 ? C.redD : C.green },
      { k: '用户得到', f: 'P用 = P − ΔP', v: `${(r.Pu / 1000).toFixed(2)} kW`, c: C.ink },
      { k: '输电效率', f: 'η = P用 / P', v: `${(r.eff * 100).toFixed(1)} %`, c: r.eff > 0.95 ? C.green : C.amber },
    ]
    const sy0 = by + 52, rowH = 34
    steps.forEach((st, i2) => {
      const yy = sy0 + i2 * rowH
      ctx.beginPath(); ctx.arc(rx + 32, yy + 16, 11, 0, TAU)
      ctx.fillStyle = hexA2(st.c, 0.14); ctx.fill()
      txt(ctx, String(i2 + 1), rx + 32, yy + 16, st.c, 11, 'bold', 'center')
      txt(ctx, st.k, rx + 52, yy + 10, C.sub, 11, 'bold')
      txt(ctx, st.f, rx + 52, yy + 27, C.faint, 10.5)
      txt(ctx, st.v, rx + rw2 - 22, yy + 18, st.c, 15, 'bold', 'right')
      if (i2 < steps.length - 1) {
        ctx.beginPath(); ctx.moveTo(rx + 32, yy + 29); ctx.lineTo(rx + 32, yy + rowH)
        ctx.setLineDash([3, 3]); ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([])
      }
    })

    // 两种送法对比（同一 P、同一线阻）
    const cpY = sy0 + steps.length * rowH + 12
    const cpH = 152
    softCard(ctx, rx + 16, cpY, rw2 - 32, cpH, { r: 10, fill: '#F7FBFD', shadow: false })
    txt(ctx, '同一 P、同一 R线，两种送法', rx + 30, cpY + 18, C.sub, 11, 'bold')
    const cols = [
      { t: '① 直接 250 V 送', u: `${dc.U4.toFixed(0)} V`, p: fmtKw(dc.dP / 1000), c: C.redD, ratio: dc.U4 / 220 },
      { t: `② 升压 ×${s.k} 再降`, u: `${r.U4.toFixed(0)} V`, p: fmtKw(r.dP / 1000), c: C.green, ratio: r.U4 / 220 },
    ]
    const colW = (rw2 - 76) / 2
    cols.forEach((c, i2) => {
      const x = rx + 30 + i2 * (colW + 16)
      txt(ctx, c.t, x, cpY + 40, C.faint, 10.5, 'bold')
      txt(ctx, `用户 ${c.u}`, x, cpY + 64, c.c, 15, 'bold')
      rrp(ctx, x, cpY + 78, colW - 16, 8, 4); ctx.fillStyle = '#E7EDF1'; ctx.fill()
      rrp(ctx, x, cpY + 78, Math.max(4, (colW - 16) * Math.min(1, c.ratio)), 8, 4); ctx.fillStyle = c.c; ctx.fill()
      // 超过 220 V 满格时在条末端标出溢出方向（否则像「刚好满格」）
      if (c.ratio > 1) {
        const ex = x + colW - 16 - 9
        ctx.beginPath()
        ctx.moveTo(ex, cpY + 76); ctx.lineTo(ex + 5, cpY + 82); ctx.lineTo(ex, cpY + 88)
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.8; ctx.stroke()
        txt(ctx, '超出', ex + 2, cpY + 68, c.c, 9, 'bold', 'right')
      }
      txt(ctx, `损耗 ${c.p}`, x, cpY + 104, c.c, 11.5, 'bold')
    })
    txt(ctx, '横条 = 用户实际拿到的电压（满格 220 V，超出另标）', rx + 30, cpY + 130, C.faint, 10)

    // 曲线：损耗率随输电电压。双对数坐标——电压跨 100 倍、损耗跨 4 个数量级，
    // 用线性坐标只能得到一条贴顶的直线加三个挤在左端的刻度（旧版就是这个问题）
    const cc = { x: rx + 16, y: cpY + cpH + 12, w: rw2 - 32, h: by + bh - 16 - (cpY + cpH + 12) }
    softCard(ctx, cc.x, cc.y, cc.w, cc.h, { r: 10, fill: '#F7FBFD', shadow: false })
    txt(ctx, '损耗率随输电电压的变化（双对数）', cc.x + 16, cc.y + 18, C.ink, 11.5, 'bold')
    const px0 = cc.x + 64, px1 = cc.x + cc.w - 30
    const py0 = cc.y + 40, py1 = cc.y + cc.h - 54
    const Ulo = 250
    const Uhi = Math.max(250 * s.k * 10, 2500)
    const xOf = (U) => px0 + (Math.log10(Math.max(U, 1) / Ulo) / Math.log10(Uhi / Ulo)) * (px1 - px0)
    const Y_TOP = -0.25, Y_BOT = -5          // log10(损耗率)：56% ～ 0.001%
    const yOf = (rate) => {
      const v = Math.max(Y_BOT, Math.min(Y_TOP, Math.log10(Math.max(rate, 1e-9))))
      return py1 - ((v - Y_BOT) / (Y_TOP - Y_BOT)) * (py1 - py0)
    }
    // 纵轴刻度：100% / 10% / 1% / 0.1% / 0.01%
    ;[['100%', 1], ['10%', 0.1], ['1%', 0.01], ['0.1%', 0.001], ['0.01%', 0.0001]].forEach(([lab, rv], i2) => {
      const yy = yOf(rv)
      ctx.beginPath(); ctx.moveTo(px0, yy); ctx.lineTo(px1, yy)
      if (i2) ctx.setLineDash([4, 6])
      ctx.strokeStyle = i2 ? 'rgba(147,163,172,0.38)' : 'rgba(120,140,152,0.75)'
      ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([])
      txt(ctx, lab, px0 - 10, yy, C.faint, 9.5, '', 'right')
    })
    ctx.beginPath(); ctx.moveTo(px0, py0 - 6); ctx.lineTo(px0, py1); ctx.lineTo(px1, py1)
    ctx.strokeStyle = C.faint; ctx.lineWidth = 1.2; ctx.stroke()

    const rateAt = (U) => ((P / U) ** 2 * s.Rline) / P
    ctx.beginPath()
    for (let i2 = 0; i2 <= 80; i2++) {
      const U = Ulo + (Uhi - Ulo) * (i2 / 80)
      const xx = xOf(U), yy = yOf(rateAt(U))
      i2 ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy)
    }
    ctx.strokeStyle = C.blue; ctx.lineWidth = 2.4; ctx.stroke()

    // 三个档位刻度
    bars.forEach((b) => {
      const xx = xOf(b.U)
      ctx.beginPath(); ctx.moveTo(xx, py1); ctx.lineTo(xx, py1 + 5)
      ctx.strokeStyle = C.faint; ctx.lineWidth = 1; ctx.stroke()
      txt(ctx, b.U >= 1000 ? `${(b.U / 1000).toFixed(b.U >= 10000 ? 0 : 1)}k` : `${b.U}`,
        xx, py1 + 15, C.faint, 9.5, '', 'center')
    })
    // 当前工作点（读数与曲线上同一点同源）
    const curX = xOf(r.U2), curY = yOf(r.dP / r.P)
    ctx.beginPath(); ctx.arc(curX, curY, 5, 0, TAU); ctx.fillStyle = C.red; ctx.fill()
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.stroke()
    const curRight = curX < px1 - 110
    txtH(ctx, `当前 ${fmtRate(r.dP / r.P)}`, curX + (curRight ? 10 : -10),
      Math.max(py0 + 8, curY - 13), C.redD, 10.5, 'bold', curRight ? 'left' : 'right')
    txt(ctx, 'ΔP = (P/U)²·R线  ⇒  电压翻倍，损耗 1/4', cc.x + 16, cc.y + cc.h - 16, C.sub, 10.5)
  }

  /* ═══════════ 知识点 ═══════════ */
  const KNOW1 = [
    {
      t: '① 变压器的构造', c: '#B45309',
      items: [
        [['闭合', ''], ['铁芯', '#B45309', 1], ['（硅钢片叠成，导磁、减少涡流）'], [' + 两组', ''], ['线圈', '#B45309', 1]],
        [['接交流电源的称', ''], ['原线圈', '#1B4E80', 1], ['（初级），接负载的称', ''], ['副线圈', '#A32B26', 1]],
        [['两线圈彼此', ''], ['绝缘', '#B45309', 1], ['，靠铁芯中的交变磁通耦合能量']],
      ],
    },
    {
      t: '② 为什么能变压', c: '#1B4E80',
      items: [
        [['原线圈通交流 → 铁芯中产生', ''], ['交变磁通', '#1B4E80', 1], [' → 穿过副线圈']],
        [['由法拉第定律', ''], ['E = n·ΔΦ/Δt', '#1B4E80', 1], ['：每匝电动势相同，匝数越多电压越高']],
      ],
    },
    {
      t: '③ 三个基本关系', c: '#1E7A45',
      items: [
        [['电压比：', ''], ['U₁/U₂ = n₁/n₂', '#1E7A45', 1]],
        [['电流比：', ''], ['I₁/I₂ = n₂/n₁', '#1E7A45', 1], ['（只有一个副线圈时）']],
        [['功率：', ''], ['P₁ = P₂', '#1E7A45', 1], ['（理想变压器，不计损耗）']],
      ],
    },
    {
      t: '④ 升压 / 降压', c: '#A32B26',
      items: [
        [['n₂ > n₁ → ', ''], ['升压', '#A32B26', 1], ['；n₂ < n₁ → ', ''], ['降压', '#1B4E80', 1]],
        [['变压器只改变', ''], ['电压和电流', '#A32B26', 1], ['，不改变', ''], ['频率', '#A32B26', 1]],
      ],
    },
    {
      t: '⑤ 易错点', c: '#B45309',
      items: [
        [['变压器不能变直流：', ''], ['恒定电流', '#B45309', 1], ['在铁芯中不产生变化磁通']],
        [['副线圈电压由', ''], ['原线圈电压和匝数比', '#B45309', 1], ['决定，与负载无关；电流由负载决定']],
      ],
    },
  ]

  const KNOW2 = [
    {
      t: '① 为什么要高压输电', c: '#B45309',
      items: [
        [['输电线有电阻，电流通过就发热：', ''], ['ΔP = I²R线', '#A32B26', 1]],
        [['输送功率 P 一定时 ', ''], ['I = P/U', '#1B4E80', 1], ['，U 越大 I 越小']],
        [['所以 ', ''], ['升高电压 → 电流减小 → 损耗按平方骤降', '#1E7A45', 1]],
      ],
    },
    {
      t: '② 全过程', c: '#1B4E80',
      items: [
        [['发电厂（约 10 kV）→ ', ''], ['升压变压器', '#1B4E80', 1], [' → 高压输电线 → ', ''], ['降压变压器', '#A32B26', 1], [' → 用户 220 V']],
        [['我国常用输电电压：110 / 220 / 500 kV，特高压 1000 kV']],
      ],
    },
    {
      t: '③ 线路上的三个量', c: '#1E7A45',
      items: [
        [['线路电流 ', ''], ['I = P/U₂', '#1E7A45', 1]],
        [['线路压降 ', ''], ['ΔU = I·R线', '#1E7A45', 1], ['，用户得到 U₂ − ΔU']],
        [['线路损耗 ', ''], ['ΔP = I²R线 = ΔU²/R线', '#1E7A45', 1]],
      ],
    },
    {
      t: '④ 常见坑', c: '#A32B26',
      items: [
        [['公式里的 U 是', ''], ['输电线两端的电压', '#A32B26', 1], ['，不是发电机电压']],
        [['高压的好处是', ''], ['减小损耗', '#A32B26', 1], ['，代价是绝缘、架线要求更高']],
      ],
    },
  ]

  const KNOW3 = [
    {
      t: '① 一条主线', c: '#1B4E80',
      items: [
        [['P 不变 → ', ''], ['U↑ ⇒ I↓ ⇒ ΔP = I²R ↓', '#1E7A45', 1]],
        [['电压升高为原来的 n 倍，损耗变为 ', ''], ['1/n²', '#A32B26', 1]],
      ],
    },
    {
      t: '② 数量级感受', c: '#B45309',
      items: [
        [['U 升 10 倍 → 损耗降到 ', ''], ['1/100', '#B45309', 1]],
        [['U 升 100 倍 → 损耗降到 ', ''], ['1/10000', '#B45309', 1]],
      ],
    },
    {
      t: '③ 但也别无限升压', c: '#A32B26',
      items: [
        [['电压过高：绝缘要求、铁塔高度、电晕损耗都变大']],
        [['工程上按功率和距离选一个', ''], ['经济输电电压', '#A32B26', 1]],
      ],
    },
  ]

  const { U2 } = calc1(S.current)
  const r2 = calc2(S.current)
  /* 说明条的两种送法必须各用自己的数：升压路径的用户电压不能取当前模式的值，
     否则切到「直接输送」时会写成「先升压再降压，用户才拿到 50 V」 */
  const r2Direct = calc2({ ...S.current, mode: 'direct' })
  const r2Boost = calc2({ ...S.current, mode: 'boost' })

  return (
    <>
    <SceneShell
      tab={tab}
      onTabChange={(t) => { S.current.tab = t; setTab(t); setKnowOpen(false); rerender() }}
      tab1Label="🔌 变压器原理"
      tab2Label="🏭 远距离输电"
      tab3Label="📉 损耗规律"
      onReset={reset}
      toolbarExtra={tab === 1 ? (
        <>
          <label style={lab}>U₁
            <input type="range" min="2" max="24" step="0.5" value={S.current.U1}
              onChange={(e) => { S.current.U1 = +e.target.value; rerender() }} style={sl} />
            <span style={val}>{S.current.U1.toFixed(1)} V</span>
          </label>
          <label style={lab}>n₁
            <input type="range" min="100" max="800" step="50" value={S.current.n1}
              onChange={(e) => { S.current.n1 = +e.target.value; rerender() }} style={sl} />
            <span style={val}>{S.current.n1} 匝</span>
          </label>
          <label style={lab}>n₂
            <input type="range" min="100" max="800" step="50" value={S.current.n2}
              onChange={(e) => { S.current.n2 = +e.target.value; rerender() }} style={sl} />
            <span style={val}>{S.current.n2} 匝</span>
          </label>
          <span style={{ fontSize: 11.5, color: '#8A98A1' }}>
            {S.current.n2 > S.current.n1 ? 'n₂ > n₁：升压' : S.current.n2 < S.current.n1 ? 'n₂ < n₁：降压' : 'n₂ = n₁：等压'}
          </span>
        </>
      ) : tab === 2 ? (
        <>
          <label style={lab}>输送功率
            <input type="range" min="1" max="20" step="1" value={S.current.P}
              onChange={(e) => { S.current.P = +e.target.value; rerender() }} style={sl} />
            <span style={val}>{S.current.P} kW</span>
          </label>
          <label style={lab}>升压比
            <input type="range" min="1" max="20" step="1" value={S.current.k}
              onChange={(e) => { S.current.k = +e.target.value; rerender() }} style={sl} />
            <span style={val}>×{S.current.k}</span>
          </label>
          <label style={lab}>线阻
            <input type="range" min="5" max="40" step="1" value={S.current.Rline}
              onChange={(e) => { S.current.Rline = +e.target.value; rerender() }} style={sl} />
            <span style={val}>{S.current.Rline} Ω</span>
          </label>
        </>
      ) : (
        <>
          <label style={lab}>输送功率
            <input type="range" min="1" max="20" step="1" value={S.current.P}
              onChange={(e) => { S.current.P = +e.target.value; rerender() }} style={sl} />
            <span style={val}>{S.current.P} kW</span>
          </label>
          <label style={lab}>线阻
            <input type="range" min="5" max="40" step="1" value={S.current.Rline}
              onChange={(e) => { S.current.Rline = +e.target.value; rerender() }} style={sl} />
            <span style={val}>{S.current.Rline} Ω</span>
          </label>
        </>
      )}
      desc={<span>{tab === 1
        ? '原线圈接低压交流电，副线圈接电压表：改变匝数比，看副线圈电压怎么变。'
        : tab === 2
          ? `同样送 ${S.current.P} kW：直接送电线路上压降 ${r2Direct.dU.toFixed(0)} V、损耗占 ${fmtRate(r2Direct.dP / r2Direct.P)}，用户几乎没电压；先升压 ×${S.current.k} 再降压，用户才拿得到 ${r2Boost.U4.toFixed(0)} V。`
          : '电压升高 n 倍，线路电流降到 1/n，损耗降到 1/n²——这就是高压输电的全部秘密。'}</span>}
      conclusionOpen={conclusionOpen}
      onConclusionToggle={() => setConclusionOpen((o) => !o)}
      conclusion={tab === 1 ? {
        phenomenon: `n₂ 从 200 匝调到 800 匝，U₂ 由 ${U2.toFixed(1)} V 升到 ${(S.current.U1 * 800 / S.current.n1).toFixed(1)} V；把 n₁ 调大，U₂ 又降下来。`,
        formula: 'U₁ / U₂ = n₁ / n₂，  I₁ / I₂ = n₂ / n₁，  P₁ = P₂',
        summary: '变压器只按匝数比搬电压：n₂ 多就升压、n₂ 少就降压；它不改变频率，也不能变直流。',
      } : tab === 2 ? {
        phenomenon: `直接输送时线路电流 ${calc2({ ...S.current, mode: 'direct' }).I.toFixed(0)} A，用户端只剩 ${calc2({ ...S.current, mode: 'direct' }).U4.toFixed(0)} V，灯几乎不亮；升压后电流降到 ${r2.I.toFixed(1)} A，用户恢复到 ${r2.U4.toFixed(0)} V。`,
        formula: 'I = P/U₂，  ΔU = I·R线，  ΔP = I²·R线 = (P/U₂)²·R线',
        summary: '输电线电阻一定，送同样的功率，电压越高电流越小，线上损耗按电流的平方下降——所以要升压送、降压用。',
      } : {
        phenomenon: `同样是 ${S.current.P} kW，电压从 250 V 提到 ${(250 * S.current.k).toFixed(0)} V，损耗率从 ${fmtRate(((S.current.P * 1000 / 250) ** 2 * S.current.Rline) / (S.current.P * 1000))} 掉到 ${fmtRate(r2.dP / r2.P)}。`,
        formula: 'ΔP = I²R线 = (P/U)²·R线，  η = (P − ΔP)/P',
        summary: '高压输电的本质：把"电流"这条损耗通道掐细。电压升高 n 倍，损耗降到 1/n²。',
      }}
    >
      <div style={{ position: 'relative', width: '100%', height: '100%' }}>
        {/* 窄屏：内容已按画布重排、不需要缩放，「⤢ 全览」收起来，右下留给「查看结论」 */}
        {narrow && <style>{'.mz-tools{display:none!important}'}</style>}
        <canvas
          ref={canvasRef}
          style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none' }}
          onPointerDown={handleDown}
          onPointerMove={handleMove}
          onPointerUp={handleUp}
          onPointerLeave={handleUp}
          onWheel={handleWheel}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchEnd}
        />

        {/* 手机窄屏没有右栏知识卡：画布外挂一个「📖 知识」浮层 */}
        {narrow && (
          <button
            type="button"
            className="mz-btn"
            onClick={() => setKnowOpen((o) => !o)}
            style={{
              position: 'absolute', left: 6, top: 3, zIndex: 8,
              padding: '3px 9px', borderRadius: 999, border: '1px solid rgba(30,120,150,0.28)',
              background: knowOpen ? '#177C93' : 'rgba(255,255,255,0.94)',
              color: knowOpen ? '#fff' : '#177C93',
              fontSize: 11, fontWeight: 800, lineHeight: '16px', cursor: 'pointer',
              boxShadow: '0 2px 8px rgba(20,60,70,0.16)',
            }}
          >
            {knowOpen ? '✕ 收起知识' : '📖 知识'}
          </button>
        )}
        {narrow && knowOpen && (
          <div
            style={{
              position: 'absolute', left: 8, top: 40, right: 8, bottom: 8, zIndex: 7,
              background: '#FFFFFF', borderRadius: 12, padding: '12px 14px 16px',
              boxShadow: '0 10px 30px rgba(18,44,54,0.26)',
              overflowY: 'auto', overscrollBehavior: 'contain',
              WebkitOverflowScrolling: 'touch', touchAction: 'pan-y',
            }}
          >
            <div style={{ fontSize: 12.5, fontWeight: 800, color: '#12232C', marginBottom: 8 }}>
              {tab === 1 ? '📖 变压器知识' : tab === 2 ? '📖 输电知识' : '📖 损耗规律'}
            </div>
            {(tab === 1 ? KNOW1 : tab === 2 ? KNOW2 : KNOW3).map((sec, i) => (
              <div key={i} style={{ marginBottom: 10 }}>
                <div style={{ fontSize: 12, fontWeight: 800, color: sec.c, marginBottom: 3 }}>{sec.t}</div>
                {sec.items.map((row, j) => (
                  <div key={j} style={{ fontSize: 11.5, lineHeight: 1.75, color: '#3E4C56' }}>
                    {row.map((seg, k) => (
                      <span key={k} style={{ color: seg[1] || undefined, fontWeight: seg[2] ? 700 : undefined }}>
                        {seg[0]}
                      </span>
                    ))}
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
    </SceneShell>
    {portraitTip && createPortal(
      <div style={{
        position: 'fixed', inset: 0, zIndex: 9999, display: 'flex',
        alignItems: 'center', justifyContent: 'center', pointerEvents: 'none',
      }}>
        <div style={{
          background: 'rgba(13,22,28,0.94)', color: '#EAF6FA',
          border: '1px solid rgba(110,205,220,0.45)', borderRadius: 14,
          padding: '16px 20px', textAlign: 'center', lineHeight: 1.6,
          boxShadow: '0 12px 34px rgba(0,0,0,0.6)', fontSize: 15, fontWeight: 800,
        }}>
          📱 请把手机横过来
          <div style={{ fontSize: 12, fontWeight: 400, color: '#A9C2CD', marginTop: 4 }}>
            画面已转成横版：装置占满演示区，「📖 知识」在左上角
          </div>
        </div>
      </div>,
      document.body,
    )}
    </>
  )
}

const lab = { display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#5A6A74' }
const sl = { width: 96, accentColor: '#4A90D9' }
const val = { color: '#4A90D9', fontWeight: 700, minWidth: 52 }

function hexA2(hex, a) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}
