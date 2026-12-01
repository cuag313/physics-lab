import { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import { speedFromAccel, E_CHARGE, M_ELECTRON } from '../physics/chargedDeflection'
import { eventToCanvas } from '../utils/pointerPos'

/**
 * ElectricFieldDeflectionScene — 带电粒子在电场中的偏转（示波管演示装置）
 *
 * 教学结构（Tab2 是 Tab1 板书要在真实装置上复现的结果）：
 *  Tab1「符号板书」：黑板式符号图 + 目的 / 原理分步推导 / 结论 / 注意事项，不可调参。
 *  Tab2「实物装置」：一台接好线的示波管实物 1:1 器件——玻璃管壳、电子枪灯丝、
 *    ① 加速平行板（左右竖直）、② 偏转平行板（上下）、荧光屏；底部是仪器箱面板：
 *    总电源、加速电压 Uₐ、偏转电压 U、板长 L、板距 d、板—屏距 D、极性档、粒子切换。
 *    每个操作即时给出 F / v₀ / a / 轨迹 / 落点读数，断电 / 撞板有真实反馈。
 *
 * 物理口径：板内类平抛（水平匀速 v₀，竖直匀加速 a=eE/m），出板后沿出射方向匀速直线；
 * 忽略重力与阻力。引擎复用 chargedDeflection.js（单测已覆盖）。
 */

const FONT = '"PingFang SC","Microsoft YaHei",system-ui,-apple-system,sans-serif'
const C = {
  bg: '#EDF2F5', card: '#FFFFFF', line: '#DFE8EC', teal: '#12A69B', tealDark: '#0B7F77',
  pos: '#DE453F', neg: '#2C6FAF', gold: '#E2A33C', ink: '#22313A', sub: '#5D7079', faint: '#93A5AD',
  blue: '#2C6FAF', red: '#C62828', green: '#2E7D32',
}

const DEFAULTS = { Ua: 4.0, U: 240, L: 60, d: 14, D: 60, particle: 'electron' }
const PARTICLE = {
  electron: { label: '电子 e⁻', q: -1, m: 1 },
  proton: { label: '质子 p⁺', q: 1, m: 1836 },
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
function setFont(ctx, size, weight = '') { ctx.font = `${weight ? weight + ' ' : ''}${size}px ${FONT}` }
function fitFont(ctx, text, maxW, size, weight = '') {
  let fs = size
  setFont(ctx, fs, weight)
  while (ctx.measureText(text).width > maxW && fs > 6.5) { fs -= 0.5; setFont(ctx, fs, weight) }
  return fs
}
const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' }
function sup(n) { return String(n).split('').map((ch) => SUP[ch] || ch).join('') }
function sci(v, d = 2) {
  if (!Number.isFinite(v)) return '∞'
  if (Math.abs(v) < 1e-12) return '0'
  const sg = v < 0 ? '−' : ''
  const a = Math.abs(v)
  const e = Math.floor(Math.log10(a))
  const m = a / 10 ** e
  return `${sg}${m.toFixed(d)}×10${sup(e)}`
}
const mm1 = (v) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)} mm`

/** 矢量箭头：从 (x1,y1) 到 (x2,y2)，带箭头 */
function arrow(ctx, x1, y1, x2, y2, color, width = 1.6, head = 6) {
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke()
  const ang = Math.atan2(y2 - y1, x2 - x1)
  ctx.beginPath()
  ctx.moveTo(x2, y2)
  ctx.lineTo(x2 - head * Math.cos(ang - 0.45), y2 - head * Math.sin(ang - 0.45))
  ctx.lineTo(x2 - head * Math.cos(ang + 0.45), y2 - head * Math.sin(ang + 0.45))
  ctx.closePath(); ctx.fillStyle = color; ctx.fill()
}

export default function ElectricFieldDeflectionScene() {
  const canvasRef = useRef(null)
  const [, forceUpdate] = useState(0)
  const [, setTab] = useState(1)
  const [conclusionOpen, setConclusionOpen] = useState(false)

  const S = useRef({
    tab: 1,
    playing: true,
    phase: 0,
    // Tab1 GGB 式分步推演：0 入射直线 → 1 板内抛物线 → 2 出板直线到屏
    step: 0,
    // Tab1 分步播放：自动按步推进；boardParticle 板书上演示的粒子
    boardPlaying: false,
    boardTimer: 0,
    boardParticle: 'electron',
    toast: null,
    // Tab2 设备状态
    powered: false,
    Ua: DEFAULTS.Ua, U: DEFAULTS.U, L: DEFAULTS.L, d: DEFAULTS.d, D: DEFAULTS.D,
    pol: 1, // 1：上板为正（E 向下，电子受力向上）；-1：上板为负
    particle: DEFAULTS.particle,
    drag: null,
    dragSlider: null,
  })

  function say(text) { S.current.toast = { text, until: Date.now() + 2400 } }

  function reset() {
    Object.assign(S.current, { Ua: DEFAULTS.Ua, U: DEFAULTS.U, L: DEFAULTS.L, d: DEFAULTS.d, D: DEFAULTS.D, pol: 1, particle: DEFAULTS.particle, phase: 0, step: 0, boardPlaying: false, boardTimer: 0, boardParticle: DEFAULTS.particle, powered: false })
    say('参数已复位')
  }

  // ── 物理求解（Tab2 设备） ──────────────────────────────────
  function solve(dy) {
    const pt = PARTICLE[dy.particle] || PARTICLE.electron
    // 极性：上板为正（pol=1）时 E 向下（+y）；电子受力向上（−y）。受力方向按粒子电荷与板极性合成。
    const v0 = speedFromAccel(dy.Ua * 1000) / Math.sqrt(pt.m)
    const E = dy.U / Math.max(dy.d / 1000, 1e-6)
    // 板内加速度（沿 E 方向为正），荷质比折算到电子质量；pol 取反时 E 反向
    const eSign = dy.pol > 0 ? 1 : -1
    const aP = eSign * (E_CHARGE * E) / M_ELECTRON * (pt.q / pt.m)
    const L = dy.L / 1000, d = dy.d / 1000, D = dy.D / 1000
    const t1 = v0 > 0 ? L / v0 : 0
    const y1 = 0.5 * aP * t1 * t1
    const vy = aP * t1
    const hit = Math.abs(y1) >= d / 2 ? (y1 > 0 ? 'up' : 'down') : 'none'
    const t2 = hit === 'none' && v0 > 0 ? D / v0 : 0
    const y2 = hit === 'none' ? y1 + vy * t2 : y1
    const theta = Math.atan2(Math.abs(vy), v0)
    return { v0, E, a: aP, t1, y1, vy, theta, hit, y2, y2mm: y2 * 1000, y1mm: y1 * 1000, L, d, D, pt }
  }

  // ── 布局 ──────────────────────────────────────────────────
  function layout(W, H) {
    const PAD = 10
    const palW = clamp(W * 0.19, 200, 240)
    const top = 50
    const stage = { x: PAD, y: top, w: W - palW - PAD * 3, h: H - top - 14 }
    const pal = { x: W - palW - PAD, y: top, w: palW, h: H - top - 14 }
    return { W, H, stage, pal, palW }
  }

  // ══════════════════════════════════════════════════════════
  //  Tab1：符号板书
  // ══════════════════════════════════════════════════════════
  function boardLayout(A) {
    const x0 = A.stage.x + 18, y0 = A.stage.y + 16
    const w = A.stage.w - 36, h = A.stage.h - 32
    // 加速段 + 偏转段并排（同参考图构图），右侧留文字栏
    const figW = clamp(w * 0.665, 640, 950)
    const textX = x0 + figW + 24
    const textW = w - figW - 24
    return { x0, y0, w, h, figW, textX, textW }
  }

  /* 矢量标签：白描边，压在场线/轨迹上也清楚 */
  function drawVectorLabel(ctx, x, y, label, color, size = 10.5) {
    setFont(ctx, size, 'bold')
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.lineWidth = 3.4; ctx.strokeStyle = 'rgba(255,255,255,0.92)'
    ctx.strokeText(label, x, y)
    ctx.fillStyle = color
    ctx.fillText(label, x, y)
  }

  /* 两段模型的物理量（与 Tab2 默认参数一致：U₁ = 4 kV、U₂ = 240 V、L = 60 mm、d = 14 mm） */
  function boardPhys(particle) {
    const U1 = 4000, U2 = 240, Lm = 0.06, d = 0.014
    const ratio = particle === 'proton' ? 1836 : 1
    const v0 = Math.sqrt((2 * E_CHARGE * U1) / (M_ELECTRON * ratio))   // 动能定理 qU₁ = ½mv₀²
    const a = (E_CHARGE * U2) / (d * M_ELECTRON * ratio)               // a = qU₂/(md)
    const t1 = Lm / v0
    const y1 = 0.5 * a * t1 * t1
    const vy = a * t1
    const tanT = vy / v0
    return { U1, U2, Lm, d, v0, a, t1, y1, y1mm: y1 * 1000, vy, tanT, theta: Math.atan(tanT), ratio }
  }

  /* 板书图：① 加速段（A/B 竖板 + U₁ + E/F）→ ② 偏转段（横板 + U₂ + 类平抛）→ ③ 出板速度分解
   * 整幅按 900×460 设计坐标系绘制，再等比缩放居中，保证与参考图同一构图比例。 */
  function drawBoardFigure(ctx, B) {
    const { x0, y0, figW: fw, h: fh } = B
    const s = S.current
    const step = s.step
    const electron = s.boardParticle !== 'proton'
    const dir = electron ? 1 : -1          // 屏幕坐标 y 向下为正：电子向下偏，质子向上偏
    const ph = boardPhys(s.boardParticle)

    const DW = 900, DH = 545
    const k = Math.min(fw / DW, (fh - 16) / DH)
    ctx.save()
    ctx.translate(x0 + (fw - DW * k) / 2, y0 + (fh - DH * k) * 0.46)
    ctx.scale(k, k)

    const cy = 270
    // 加速段
    const axA = 62, axB = 152
    const accTop = 125, accBot = 415
    const accH = accBot - accTop
    const yBat = 495
    const bxMid = (axA + axB) / 2
    // 偏转段
    const px0 = 298, px1 = 608
    const dTop = 190, dBot = 350
    const bend = 52
    const ex = px1, ey = cy + dir * bend
    const slope = (2 * bend) / (px1 - px0)
    const len = 96
    const vyLen = len * slope

    const accOn = step === 0 ? 1 : 0.55
    const defOn = step === 0 ? 0.55 : 1

    const metalFill = (x, y, ww, hh, vertical) => {
      const g = vertical
        ? ctx.createLinearGradient(x, 0, x + ww, 0)
        : ctx.createLinearGradient(0, y, 0, y + hh)
      g.addColorStop(0, '#8FA0A9'); g.addColorStop(0.30, '#E7EEF1')
      g.addColorStop(0.62, '#BAC7CE'); g.addColorStop(1, '#7B8D96')
      ctx.beginPath(); ctx.roundRect(x, y, ww, hh, 2.5)
      ctx.fillStyle = g; ctx.fill()
      ctx.strokeStyle = 'rgba(58,78,88,0.45)'; ctx.lineWidth = 1; ctx.stroke()
    }
    const haloText = (txt, tx, ty, color, size = 11, weight = '', align = 'left') => {
      setFont(ctx, size, weight)
      ctx.textAlign = align; ctx.textBaseline = 'middle'
      ctx.lineWidth = 3.4; ctx.strokeStyle = 'rgba(255,255,255,0.92)'
      ctx.strokeText(txt, tx, ty)
      ctx.fillStyle = color
      ctx.fillText(txt, tx, ty)
    }

    // ══ ① 加速段 ══
    ctx.save()
    ctx.globalAlpha = accOn
    ctx.fillStyle = 'rgba(196,222,240,0.32)'
    ctx.fillRect(axA + 4, accTop, axB - axA - 8, accH)
    metalFill(axA - 4, accTop, 8, accH, true)
    metalFill(axB - 4, accTop, 8, accH, true)

    // E 场线：由高电位板指向低电位板
    const eFrom = electron ? axB - 8 : axA + 8
    const eTo = electron ? axA + 8 : axB - 8
    for (let i = 0; i < 3; i++) {
      const yy = cy - accH * 0.28 + i * accH * 0.28
      arrow(ctx, eFrom, yy, eTo, yy, 'rgba(44,111,175,0.85)', 1.5, 6)
    }
    drawVectorLabel(ctx, (axA + axB) / 2, accTop + 16, 'E', C.blue, 11)

    // 电池 U₁：两板底部分别引线到电池
    ctx.strokeStyle = '#22313A'; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(axA, accBot); ctx.lineTo(axA, yBat); ctx.lineTo(bxMid - 6, yBat)
    ctx.moveTo(bxMid + 6, yBat); ctx.lineTo(axB, yBat); ctx.lineTo(axB, accBot)
    ctx.stroke()
    const longX = electron ? bxMid + 7 : bxMid - 7
    const shortX = electron ? bxMid - 7 : bxMid + 7
    ctx.lineWidth = 2.8
    ctx.beginPath(); ctx.moveTo(longX, yBat - 16); ctx.lineTo(longX, yBat + 16); ctx.stroke()
    ctx.lineWidth = 1.6
    ctx.beginPath(); ctx.moveTo(shortX, yBat - 8); ctx.lineTo(shortX, yBat + 8); ctx.stroke()

    // 板名 / 极性 / 电压
    setFont(ctx, 12, 'bold'); ctx.fillStyle = C.ink
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'
    ctx.fillText('A', axA, accTop - 7)
    ctx.fillText('B', axB, accTop - 7)
    setFont(ctx, 15, 'bold'); ctx.textBaseline = 'middle'
    ctx.fillStyle = C.neg
    ctx.fillText(electron ? '−' : '+', axA - 18, cy)
    ctx.fillStyle = C.pos
    ctx.fillText(electron ? '+' : '−', axB + 18, cy)
    setFont(ctx, 12.5, 'bold'); ctx.fillStyle = C.blue
    ctx.textAlign = 'left'
    ctx.fillText('U₁', bxMid + 18, yBat + 1)

    // 分段标题 + 读数
    setFont(ctx, 12, 'bold'); ctx.fillStyle = C.tealDark
    ctx.textAlign = 'left'; ctx.textBaseline = 'top'
    ctx.fillText('① 加速：qU₁ = ½mv₀²（动能定理）', axA - 26, 44)
    setFont(ctx, 10.5); ctx.fillStyle = C.sub
    ctx.fillText(`v₀ = √(2qU₁/m) = ${sci(ph.v0, 1)} m/s`, axA - 26, 66)
    ctx.restore()

    // ══ ② 偏转段 ══
    ctx.save()
    ctx.globalAlpha = defOn
    ctx.fillStyle = 'rgba(196,222,240,0.24)'
    ctx.fillRect(px0, dTop, px1 - px0, dBot - dTop)
    // 上板背面（虚线，同参考图）
    ctx.save()
    ctx.setLineDash([7, 5]); ctx.strokeStyle = 'rgba(120,140,150,0.5)'; ctx.lineWidth = 1
    ctx.beginPath(); ctx.moveTo(px0, dTop - 16); ctx.lineTo(px1, dTop - 16); ctx.stroke()
    ctx.restore()
    metalFill(px0, dTop - 9, px1 - px0, 9, false)
    metalFill(px0, dBot, px1 - px0, 9, false)

    // 极板极性
    const upSign = electron ? '−' : '+'
    const dnSign = electron ? '+' : '−'
    haloText(upSign, px0 + 16, dTop + 20, upSign === '+' ? C.pos : C.neg, 14, 'bold', 'center')
    haloText(dnSign, px0 + 16, dBot - 20, dnSign === '+' ? C.pos : C.neg, 14, 'bold', 'center')

    // 板内 E 场线（竖直，正板 → 负板）
    const vFrom = electron ? dBot - 12 : dTop + 12
    const vTo = electron ? dTop + 12 : dBot - 12
    for (let i = 0; i < 4; i++) {
      const xx = px0 + (px1 - px0) * (0.14 + i * 0.225)
      arrow(ctx, xx, vFrom, xx, vTo, 'rgba(44,111,175,0.55)', 1.4, 6)
    }
    drawVectorLabel(ctx, px0 + (px1 - px0) * 0.36 - 14, cy - 20, 'E', C.blue, 11)

    // U₂ 电势差（上板右端上方小标注，避开出板速度三角）
    const ux = px1 - 52
    ctx.strokeStyle = C.blue; ctx.lineWidth = 1.5
    ctx.beginPath(); ctx.moveTo(ux, dTop - 12); ctx.lineTo(ux, dTop + 34); ctx.stroke()
    arrow(ctx, ux, dTop + 26, ux, dTop + 34, C.blue, 1.5, 7)
    arrow(ctx, ux, dTop - 5, ux, dTop - 12, C.blue, 1.5, 7)
    drawVectorLabel(ctx, ux + 15, dTop + 10, 'U₂', C.blue, 12)


    // 板长 L
    const lY = dBot + 34
    ctx.strokeStyle = C.faint; ctx.lineWidth = 1.2
    ctx.beginPath(); ctx.moveTo(px0, lY); ctx.lineTo(px1, lY); ctx.stroke()
    arrow(ctx, px0 + 10, lY, px0, lY, C.faint, 1.2, 6)
    arrow(ctx, px1 - 10, lY, px1, lY, C.faint, 1.2, 6)
    setFont(ctx, 11, 'bold'); ctx.fillStyle = C.faint
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText('L', (px0 + px1) / 2, lY + 13)

    // 分段标题 + 分解口径
    setFont(ctx, 12, 'bold'); ctx.fillStyle = C.tealDark
    ctx.textAlign = 'left'; ctx.textBaseline = 'top'
    ctx.fillText('② 偏转：类平抛分解', px0 - 34, 44)
    setFont(ctx, 10.5); ctx.fillStyle = C.sub
    ctx.fillText('沿板方向 x = v₀t（匀速）· 垂直板方向 y = ½at²（a = qU₂/md）', px0 - 34, 66)
    ctx.restore()

    // ══ 轨迹：光轴 + 板内抛物线 + 出板直线 ══
    ctx.save()
    ctx.setLineDash([7, 6]); ctx.strokeStyle = 'rgba(120,140,150,0.55)'; ctx.lineWidth = 1
    ctx.beginPath(); ctx.moveTo(axB, cy); ctx.lineTo(ex + 34, cy); ctx.stroke()
    ctx.restore()

    if (step >= 1) {
      ctx.save()
      ctx.strokeStyle = '#E8843C'; ctx.lineWidth = 2.8; ctx.lineCap = 'round'
      ctx.beginPath()
      for (let i = 0; i <= 48; i++) {
        const u = i / 48
        const xx = px0 + (px1 - px0) * u
        const yy = cy + dir * bend * u * u
        if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy)
      }
      ctx.stroke()
      ctx.restore()
      // 板内受力方向（与偏转同向）
      const fx = px0 + (px1 - px0) * 0.42
      const fEnd = dir > 0 ? dBot - 16 : dTop + 16
      arrow(ctx, fx, cy, fx, fEnd, C.red, 2.2, 8)
      drawVectorLabel(ctx, fx + 16, cy + dir * 22, 'F', C.red, 11)
    }

    // ══ ③ 出板：速度分解 ══
    if (step >= 2) {
      ctx.save()
      ctx.strokeStyle = '#E8843C'; ctx.lineWidth = 2.6; ctx.lineCap = 'round'
      ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex + len, ey + dir * vyLen); ctx.stroke()
      ctx.restore()
      ctx.beginPath(); ctx.arc(ex, ey, 4.6, 0, Math.PI * 2)
      ctx.fillStyle = '#E8843C'; ctx.fill()
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.stroke()

      // v = v₀ + v_y 三角
      arrow(ctx, ex, ey, ex + len, ey, C.blue, 1.8, 8)
      arrow(ctx, ex + len, ey, ex + len, ey + dir * vyLen, C.blue, 1.8, 8)
      arrow(ctx, ex, ey, ex + len, ey + dir * vyLen, C.red, 2.6, 9)
      drawVectorLabel(ctx, ex + len * 0.46, ey - dir * 15, 'v₀', C.blue, 11)
      drawVectorLabel(ctx, ex + len + 15, ey + dir * vyLen * 0.5, 'v_y', C.blue, 11)
      drawVectorLabel(ctx, ex + len * 0.55, ey + dir * vyLen * 0.55 + dir * 17, 'v', C.red, 12)

      // θ 角弧
      const th = Math.atan(slope)
      ctx.save()
      ctx.strokeStyle = C.red; ctx.lineWidth = 1.6
      ctx.beginPath()
      if (dir > 0) ctx.arc(ex, ey, 30, 0, th, false)
      else ctx.arc(ex, ey, 30, 0, -th, true)
      ctx.stroke()
      ctx.restore()
      drawVectorLabel(ctx, ex + 36, ey + dir * 11, 'θ', C.red, 11.5)

      // y 偏移（出板处竖直双箭头）
      const yx = ex - 16
      ctx.save()
      ctx.setLineDash([5, 5]); ctx.strokeStyle = 'rgba(198,40,40,0.5)'; ctx.lineWidth = 1.2
      ctx.beginPath(); ctx.moveTo(yx, cy); ctx.lineTo(yx + 10, cy); ctx.stroke()
      ctx.restore()
      const red = 'rgba(198,40,40,0.9)'
      ctx.strokeStyle = red; ctx.lineWidth = 1.4
      ctx.beginPath(); ctx.moveTo(yx, cy + dir * 20); ctx.lineTo(yx, ey - dir * 20); ctx.stroke()
      arrow(ctx, yx, cy + dir * 9, yx, cy, red, 1.4, 6)
      arrow(ctx, yx, ey - dir * 9, yx, ey, red, 1.4, 6)
      drawVectorLabel(ctx, yx - 14, (cy + ey) / 2, 'y', red, 12)

      // 出板口径
      setFont(ctx, 11.6, 'bold'); ctx.fillStyle = C.tealDark
      ctx.textAlign = 'left'; ctx.textBaseline = 'top'
      const tx0 = ex + len + 44
      ctx.fillText('③ 出板：tanθ = v_y/v₀', tx0, ey - 58)
      setFont(ctx, 10.2); ctx.fillStyle = C.sub
      ctx.fillText(`y = ${ph.y1mm.toFixed(2)} mm`, tx0, ey - 44)
      ctx.fillText(`tanθ = ${ph.tanT.toFixed(3)}`, tx0, ey - 26)
      ctx.fillText(`θ ≈ ${(ph.theta * 180 / Math.PI).toFixed(1)}°`, tx0, ey - 8)
      ctx.fillText('出板后无场：沿 v 匀速', tx0, ey + 10)

    }

    // ══ 粒子：加速段 → 板内抛物线 → 出板直线 ══
    let px = axA, py = cy
    if (step === 0) {
      const u = s.phase % 1
      px = axA + 6 + (axB - axA - 12) * u
      py = cy
    } else if (step === 1) {
      const u = s.phase % 1
      px = px0 + (px1 - px0) * u
      py = cy + dir * bend * u * u
    } else {
      const u = s.phase % 1
      if (u < 0.70) {
        const uu = u / 0.70
        px = px0 + (px1 - px0) * uu
        py = cy + dir * bend * uu * uu
      } else {
        const uu = (u - 0.70) / 0.30
        px = ex + len * 0.9 * uu
        py = ey + dir * vyLen * 0.9 * uu
      }
    }
    ctx.save()
    const pg = ctx.createRadialGradient(px - 2, py - 2, 1, px, py, 7)
    pg.addColorStop(0, electron ? '#CFE9FF' : '#FFD9CF')
    pg.addColorStop(1, electron ? '#2C6FAF' : '#C62828')
    ctx.beginPath(); ctx.arc(px, py, 7, 0, Math.PI * 2)
    ctx.fillStyle = pg; ctx.fill()
    ctx.strokeStyle = 'rgba(20,40,55,0.45)'; ctx.lineWidth = 1; ctx.stroke()
    ctx.restore()

    // 加速段受力（F 与运动同向）
    if (step === 0) {
      arrow(ctx, px + 10, py, px + 52, py, C.red, 2.2, 8)
      drawVectorLabel(ctx, px + 62, py - 14, 'F', C.red, 12)
    }

    // 入射速度 v₀（B 板右侧 → 偏转板左端）
    arrow(ctx, axB + 12, cy, px0 - 10, cy, C.teal, 2.2, 8)
    drawVectorLabel(ctx, (axB + px0) / 2, cy - 16, 'v₀', C.teal, 12)

    ctx.restore()
  }

  const BOARD_TEXT = {
    purpose: '电场综合题的两个基本模型：先加速、再偏转。加速段用动能定理求 v₀，偏转段用类平抛分解求偏移量 y 与偏转角 θ。',
    principle: [
      ['① 加速（动能定理）', 'qU₁ = ½mv₀² − 0，得 v₀ = √(2qU₁/m)；电场力做正功，粒子从静止被加速到 v₀。U₁ 越大、粒子越轻，v₀ 越大。'],
      ['② 偏转（类平抛分解）', '沿板方向：匀速，x = v₀t，穿出用时 t = L/v₀；垂直板方向：初速为零的匀加速，a = qU₂/(md)，y = ½at²。'],
      ['③ 出板（速度方向）', '竖直速度 v_y = at，偏转角 tanθ = v_y/v₀ = U₂L/(2U₁d)；板外无场，沿 v 做匀速直线。'],
    ],
    conclusion: [
      '把 t = L/v₀ 代入 y = ½at²，得 y = qU₂L²/(2mdv₀²) = U₂L²/(4U₁d)：偏转量与 q、m 无关，只由电压比和几何决定。',
      '同一装置里 U₂ 加倍 → y 与 tanθ 都加倍；U₁ 加倍 → 偏转量减半；粒子在板内是抛物线，出板后是直线。',
    ],
    notes: ['忽略重力与空气阻力；粒子须平行于板、从两板中央射入；偏转过大（y ≥ d/2）会打到极板上。'],
  }

  function drawBoardText(ctx, B) {
    const x = B.textX, w = B.textW
    let y = B.y0 + 6
    // 留给底部步骤条与对照卡的高度，避免正文压到对照卡
    const maxY = B.y0 + B.h - 192
    const secs = [
      { title: '🎯 实验目的', color: C.blue, lines: [BOARD_TEXT.purpose] },
      { title: '📐 实验原理', color: C.green, lines: BOARD_TEXT.principle },
      { title: '✅ 主要结论', color: C.gold, lines: BOARD_TEXT.conclusion },
      { title: '⚠ 注意事项', color: C.red, lines: BOARD_TEXT.notes },
    ]
    for (const sec of secs) {
      setFont(ctx, 12.2, 'bold'); ctx.fillStyle = sec.color
      ctx.textAlign = 'left'; ctx.textBaseline = 'top'
      ctx.fillText(sec.title, x, y); y += 21
      for (const ln of sec.lines) {
        const head = Array.isArray(ln) ? ln[0] : null
        const body = Array.isArray(ln) ? ln[1] : ln
        if (y > maxY) break
        if (head) {
          setFont(ctx, 10.8, 'bold'); ctx.fillStyle = C.ink
          ctx.fillText(head, x, y); y += 15.5
        }
        setFont(ctx, 10.5); ctx.fillStyle = '#37474F'
        const lines = wrap(ctx, body, w - 4)
        for (const l of lines) { if (y > maxY) break; ctx.fillText(l, x, y); y += 15.6 }
        y += 4
      }
      y += 8
    }
    // 对照小卡：紧跟正文，避免右上栏中段出现大片空白；高度不足时贴底部
    const cy = Math.min(y + 16, B.y0 + B.h - 186)
    ctx.fillStyle = '#F5F9F5'
    ctx.beginPath(); ctx.roundRect(x, cy, w, 92, 8); ctx.fill()
    ctx.strokeStyle = '#D7E4DA'; ctx.lineWidth = 1; ctx.stroke()
    setFont(ctx, 10.4, 'bold'); ctx.fillStyle = C.green
    ctx.fillText('🔗 电场力 ↔ 洛伦兹力（下一节）', x + 12, cy + 14)
    setFont(ctx, 9.4); ctx.fillStyle = '#37474F'
    const cmp = [
      '电场力 F=qE：可做功，改变速度大小；轨迹是抛物线。',
      '洛伦兹力 F=qv×B：永不做功，只改方向；轨迹是圆。',
      '本场景只研究电场力作用下的偏转。',
    ]
    cmp.forEach((t, i) => { ctx.fillText(t, x + 12, cy + 36 + i * 17) })
  }

  function wrap(ctx, text, maxW) {
    const lines = []; let cur = ''
    for (const ch of text) {
      if (ctx.measureText(cur + ch).width > maxW && cur) { lines.push(cur); cur = ch } else cur += ch
    }
    if (cur) lines.push(cur)
    return lines
  }

  // GGB 式分步按钮：阶段文案 + 画布点击/按钮翻步（粒子方向随板书粒子切换）
  const BOARD_STEPS = [
    { head: '① 加速段：qU₁ = ½mv₀²', body: '粒子从 A 板静止出发，被 U₁ 加速到 v₀ 从 B 板小孔射出——用动能定理，不追踪板内时间。' },
    { head: '② 偏转段：类平抛分解', body: '平行板方向匀速 x = v₀t；垂直板方向初速为零、匀加速 a = qU₂/(md)，y = ½at²，轨迹是抛物线。' },
    { head: '③ 出板：速度分解求 θ', body: 'v_y = at，tanθ = v_y/v₀ = U₂L/(2U₁d)；出板后无场，沿合速度方向匀速直线前进。' },
  ]

  function drawBoardStepBar(ctx, B) {
    const s = S.current
    const x = B.x0, y = B.y0 + B.h - 88
    const w = B.w
    const labels = ['加速段', '板内类平抛', '出板速度']

    // 左侧：Start 自动分步 / 重放；粒子切换：电子 / 质子
    const startW = 104, partW = 104, gap = 10
    // Start 按钮
    ctx.beginPath(); ctx.roundRect(x, y, startW, 26, 13)
    ctx.fillStyle = s.boardPlaying ? C.gold : C.teal
    ctx.fill(); ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke()
    setFont(ctx, 10, 'bold'); ctx.fillStyle = '#fff'
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText(s.boardPlaying ? '⏸ 暂停' : (s.step === 2 ? '▶ 重放' : '▶ Start'), x + startW / 2, y + 13)
    pushArea({ n: 'boardStart', x, y, w: startW, h: 26, onClick: () => {
      if (s.boardPlaying) { s.boardPlaying = false }
      else { if (s.step >= 2) s.step = 0; s.boardPlaying = true; s.boardTimer = 0 }
      forceUpdate((n) => n + 1)
    } })
    // 渲染阶段供探针读取
    s.boardDbg = { step: s.step, particle: s.boardParticle, playing: s.boardPlaying }

    // 粒子切换（电子 / 质子）
    const partX = x + startW + gap
    const parts = [['electron', '电子 e⁻'], ['proton', '质子 p⁺']]
    parts.forEach(([k, label], i) => {
      const px = partX + i * ((partW - 6) / 2)
      const pw = (partW - 6) / 2
      const on = s.boardParticle === k
      ctx.beginPath(); ctx.roundRect(px, y, pw, 26, 13)
      ctx.fillStyle = on ? C.teal : '#EEF3F5'
      ctx.fill(); ctx.strokeStyle = on ? C.teal : C.line; ctx.lineWidth = 1; ctx.stroke()
      setFont(ctx, 9.5, on ? 'bold' : '')
      ctx.fillStyle = on ? '#fff' : C.sub
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(label, px + pw / 2, y + 13)
      pushArea({ n: `boardParticle:${k}`, x: px, y, w: pw, h: 26, onClick: () => { s.boardParticle = k; forceUpdate((n) => n + 1) } })
    })

    // 步骤胶囊（右侧）
    const stepsX = partX + partW + gap
    const stepW = (x + w - stepsX - gap * 2) / 3
    for (let i = 0; i < 3; i++) {
      const bx = stepsX + i * (stepW + gap)
      const on = s.step === i
      ctx.beginPath(); ctx.roundRect(bx, y, stepW, 26, 13)
      ctx.fillStyle = on ? C.tealDark : '#EEF3F5'
      ctx.fill(); ctx.strokeStyle = on ? C.tealDark : C.line; ctx.lineWidth = 1; ctx.stroke()
      setFont(ctx, 9.5, on ? 'bold' : '')
      ctx.fillStyle = on ? '#fff' : C.sub
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(`${i + 1}·${labels[i]}`, bx + stepW / 2, y + 13)
      pushArea({ n: `boardStep:${i}`, x: bx, y, w: stepW, h: 26, onClick: () => { s.boardPlaying = false; s.step = i; forceUpdate((n) => n + 1) } })
    }
    // 当前阶段说明
    setFont(ctx, 9, 'bold'); ctx.fillStyle = C.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'top'
    ctx.fillText(BOARD_STEPS[s.step].head, x, y + 34)
    setFont(ctx, 8.6); ctx.fillStyle = '#37474F'
    const lines = wrap(ctx, BOARD_STEPS[s.step].body, w - 4)
    lines.forEach((l, i) => ctx.fillText(l, x, y + 34 + 13 + i * 12))
  }

  function drawBoard(ctx, A) {
    const B = boardLayout(A)
    // 舞台卡片
    ctx.beginPath(); ctx.roundRect(A.stage.x, A.stage.y, A.stage.w, A.stage.h, 10)
    ctx.fillStyle = C.card; ctx.fill(); ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke()
    drawBoardFigure(ctx, B)
    drawBoardText(ctx, B)
    drawBoardStepBar(ctx, B)
  }

  // ══════════════════════════════════════════════════════════
  //  Tab2：一台可操作的设备
  // ══════════════════════════════════════════════════════════
  function deviceGeom(A) {
    const org = { x: A.stage.x + 14, y: A.stage.y + 52 }
    const aw = A.stage.w - 28, ah = A.stage.h - 66
    const sc = clamp(Math.min(aw / 920, ah / 520), 1, 1.3)
    return { org, aw, ah, sc }
  }

  function drawDeviceStage(ctx, A, dy) {
    const G = deviceGeom(A)
    const dw = G.aw / G.sc, dh = G.ah / G.sc
    ctx.save(); ctx.translate(G.org.x, G.org.y); ctx.scale(G.sc, G.sc)
    // 仪器箱底（实物台面）
    ctx.beginPath(); ctx.roundRect(0, 0, dw, dh, 12)
    ctx.fillStyle = '#EEF2F4'; ctx.fill(); ctx.strokeStyle = '#D5DEE3'; ctx.lineWidth = 1; ctx.stroke()

    const sol = solve(dy)
    const live = dy.powered && sol.v0 > 0

    // 示波管玻管几何：枪 → 加速板（左右）→ 偏转板（上下）→ 荧光屏
    const tubeTop = dh * 0.16, tubeBot = dh * 0.72
    const gunX = 44, cy = (tubeTop + tubeBot) / 2
    const accX0 = dw * 0.20, accX1 = dw * 0.29
    const plateX0 = dw * 0.44, plateX1 = dw * 0.76
    const screenX = dw - 34
    const halfGap = (tubeBot - tubeTop) / 2 - 8

    // 玻管外壳（长条圆角管 + 两端鼓包）
    const tg = ctx.createLinearGradient(0, tubeTop, 0, tubeBot)
    tg.addColorStop(0, 'rgba(226,238,244,0.55)')
    tg.addColorStop(0.5, 'rgba(248,252,253,0.28)')
    tg.addColorStop(1, 'rgba(214,230,238,0.55)')
    ctx.fillStyle = tg
    ctx.beginPath(); ctx.roundRect(gunX - 16, tubeTop, screenX - gunX + 30, tubeBot - tubeTop, 22); ctx.fill()
    ctx.strokeStyle = 'rgba(150,180,192,0.7)'; ctx.lineWidth = 1.4
    ctx.beginPath(); ctx.roundRect(gunX - 16, tubeTop, screenX - gunX + 30, tubeBot - tubeTop, 22); ctx.stroke()
    // 玻璃高光
    ctx.fillStyle = 'rgba(255,255,255,0.30)'
    ctx.beginPath(); ctx.ellipse(gunX + 60, tubeTop + 14, 90, 8, -0.12, 0, Math.PI * 2); ctx.fill()

    // 电子枪（阴极罩 + 灯丝 + 阳极筒）
    ctx.fillStyle = '#7E8890'
    ctx.beginPath(); ctx.roundRect(gunX - 10, cy - 10, 16, 20, 3); ctx.fill()
    ctx.strokeStyle = dy.powered ? '#FF8A65' : '#B98277'; ctx.lineWidth = 1.4
    ctx.beginPath()
    for (let i = 0; i <= 5; i++) { const x = gunX - 7 + i * 1.7, y = cy + (i % 2 ? -2.5 : 2.5); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y) }
    ctx.stroke()
    ctx.fillStyle = '#AEB9BF'; ctx.beginPath(); ctx.roundRect(gunX + 8, cy - 6, 6, 12, 2); ctx.fill()
    // 灯丝点亮辉光
    if (dy.powered) {
      const fg = ctx.createRadialGradient(gunX, cy, 1, gunX, cy, 16)
      fg.addColorStop(0, 'rgba(255,150,90,0.55)'); fg.addColorStop(1, 'rgba(255,150,90,0)')
      ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(gunX, cy, 16, 0, Math.PI * 2); ctx.fill()
    }

    // ① 加速平行板（左右两片竖直陈列，金属极板质感）
    const accG = ctx.createLinearGradient(accX0, 0, accX1, 0)
    accG.addColorStop(0, '#9AA8B0'); accG.addColorStop(0.5, '#C6D0D6'); accG.addColorStop(1, '#8C9AA2')
    for (const side of [-1, 1]) {
      const ax = side < 0 ? accX0 : accX1
      ctx.fillStyle = accG
      ctx.beginPath(); ctx.roundRect(ax - 3.5, cy - halfGap, 7, halfGap * 2, 2); ctx.fill()
      ctx.strokeStyle = 'rgba(60,72,80,0.45)'; ctx.lineWidth = 0.8
      ctx.beginPath(); ctx.roundRect(ax - 3.5, cy - halfGap, 7, halfGap * 2, 2); ctx.stroke()
    }
    setFont(ctx, 10, 'bold'); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillStyle = C.neg; ctx.fillText('−', accX0, cy)
    ctx.fillStyle = C.pos; ctx.fillText('+', accX1, cy)
    setFont(ctx, 7.5); ctx.fillStyle = C.faint
    ctx.fillText('① 加速板 Uₐ', (accX0 + accX1) / 2, cy - halfGap - 12)

    // ② 偏转极板（上下两条，金属质感）
    const up = dy.pol > 0
    const defG = ctx.createLinearGradient(0, tubeTop, 0, tubeBot)
    defG.addColorStop(0, '#C6D0D6'); defG.addColorStop(1, '#93A1A9')
    for (const side of [-1, 1]) {
      ctx.fillStyle = defG
      ctx.beginPath(); ctx.roundRect(plateX0, cy + side * halfGap - 3.5, plateX1 - plateX0, 7, 2); ctx.fill()
      ctx.strokeStyle = 'rgba(60,72,80,0.45)'; ctx.lineWidth = 0.8
      ctx.beginPath(); ctx.roundRect(plateX0, cy + side * halfGap - 3.5, plateX1 - plateX0, 7, 2); ctx.stroke()
    }
    setFont(ctx, 11, 'bold')
    ctx.fillStyle = up ? C.pos : C.neg; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    ctx.fillText(up ? '+' : '−', plateX0 + 7, cy - halfGap)
    ctx.fillStyle = up ? C.neg : C.pos
    ctx.fillText(up ? '−' : '+', plateX0 + 7, cy + halfGap)
    setFont(ctx, 7.5); ctx.fillStyle = C.faint
    ctx.fillText('② 偏转板 U', (plateX0 + plateX1) / 2, cy + halfGap + 12)
    // 电场箭头（板内）
    for (let i = 0; i < 5; i++) {
      const x = plateX0 + ((i + 0.5) / 5) * (plateX1 - plateX0)
      arrow(ctx, x, cy - halfGap + 10, x, cy + halfGap - 10, 'rgba(37,110,190,0.5)', 1.3, 5)
    }

    // 荧光屏（右端，磨砂绿屏）
    ctx.fillStyle = '#BFE9CF'
    ctx.beginPath(); ctx.roundRect(screenX - 4, cy - halfGap, 6, halfGap * 2, 3); ctx.fill()
    ctx.strokeStyle = 'rgba(70,130,95,0.5)'; ctx.lineWidth = 0.9
    ctx.beginPath(); ctx.roundRect(screenX - 4, cy - halfGap, 6, halfGap * 2, 3); ctx.stroke()

    if (!live) {
      setFont(ctx, 13); ctx.fillStyle = C.faint; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(dy.powered ? '加速电压太低，束未打出' : '合上电源开关，预热后电子束射出', dw / 2, cy)
      ctx.restore()
      return { sol, live, G }
    }

    // 轨迹：板内类平抛（x=v₀t, y=½at²），出板沿出射直线；先穿过加速板
    const pts = []
    const t1 = sol.t1
    pts.push({ x: gunX + 12, y: cy })
    pts.push({ x: accX1 + 3, y: cy })
    for (let i = 0; i <= 24; i++) {
      const u = i / 24, t = t1 * u
      pts.push({ x: plateX0 + sol.v0 * t * 1000, y: cy - 0.5 * sol.a * t * t * 1000 })
    }
    if (sol.hit === 'none') pts.push({ x: screenX, y: cy - sol.y2mm })
    // 束迹柔光
    ctx.strokeStyle = 'rgba(240,138,36,0.28)'; ctx.lineWidth = 5.4
    ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke()
    ctx.strokeStyle = '#F08A24'; ctx.lineWidth = 2.4
    ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke()
    // 流动亮点
    const phase = S.current.phase
    const n = pts.length
    for (let d = 0; d < 4; d++) {
      const idx = Math.floor(((phase + d / 4) % 1) * (n - 1))
      const p = pts[idx]
      const gr = ctx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, 6)
      gr.addColorStop(0, 'rgba(235,255,240,0.95)'); gr.addColorStop(1, 'rgba(150,255,190,0)')
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, Math.PI * 2); ctx.fill()
    }

    // 板内受力矢量（方向随粒子/极性）
    const fx = plateX0 + (plateX1 - plateX0) * 0.5
    const fUp = sol.a < 0 // a 沿 E 为正，负电荷受力向上
    arrow(ctx, fx, cy, fx, fUp ? cy - halfGap + 12 : cy + halfGap - 12, C.red, 2, 7)
    drawVectorLabel(ctx, fx + 22, fUp ? cy - halfGap + 16 : cy + halfGap - 16, 'F', C.red)

    // 屏上落点 + 读数
    const spotY = pts[pts.length - 1].y
    ctx.beginPath(); ctx.arc(screenX - 1, spotY, 4, 0, Math.PI * 2); ctx.fillStyle = C.green; ctx.fill()
    const spotGlow = ctx.createRadialGradient(screenX - 1, spotY, 0.5, screenX - 1, spotY, 10)
    spotGlow.addColorStop(0, 'rgba(120,230,160,0.8)'); spotGlow.addColorStop(1, 'rgba(120,230,160,0)')
    ctx.fillStyle = spotGlow; ctx.beginPath(); ctx.arc(screenX - 1, spotY, 10, 0, Math.PI * 2); ctx.fill()
    setFont(ctx, 9); ctx.fillStyle = C.ink; ctx.textAlign = 'left'
    ctx.fillText(`Y = ${mm1(sol.y2mm)}`, screenX + 8, spotY - 4)
    ctx.restore()
    return { sol, live, G }
  }

  // ── 右侧器材/参数面板（Tab2） ─────────────────────────────
  function pushArea(a) { canvasRef.current._clickAreas.push(a) }

  function drawBtn(ctx, x, y, w, h, label, tone, onClick, name) {
    const t = {
      primary: { bg: C.teal, bd: C.tealDark, fg: '#fff' },
      plain: { bg: '#F3F8F9', bd: '#D2E1E6', fg: '#205863' },
      ghost: { bg: '#F6F7F8', bd: '#DDE3E6', fg: '#7A8A92' },
    }[tone] || { bg: '#fff', bd: '#ddd', fg: '#333' }
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 7)
    ctx.fillStyle = t.bg; ctx.fill(); ctx.strokeStyle = t.bd; ctx.lineWidth = 1; ctx.stroke()
    setFont(ctx, 9.5, 'bold'); ctx.fillStyle = t.fg
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    fitFont(ctx, label, w - 8, 9.5, 'bold')
    ctx.fillText(label, x + w / 2, y + h / 2 + 0.5)
    pushArea({ n: name || 'btn', x, y, w, h, onClick })
  }

  function drawSlider(ctx, { x, y, w, ratio, onChange, name }) {
    ctx.beginPath(); ctx.roundRect(x, y - 3, w, 6, 3); ctx.fillStyle = '#DCE4E8'; ctx.fill()
    ctx.beginPath(); ctx.roundRect(x, y - 3, Math.max(3, clamp(ratio, 0, 1) * w), 6, 3); ctx.fillStyle = C.teal; ctx.fill()
    const kx = x + clamp(ratio, 0, 1) * w
    ctx.beginPath(); ctx.arc(kx, y, 6.5, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill()
    ctx.strokeStyle = C.teal; ctx.lineWidth = 1.6; ctx.stroke()
    pushArea({ n: name, x: x - 10, y: y - 14, w: w + 20, h: 28, drag: 'slider', setX: (mx) => onChange(clamp((mx - x) / w, 0, 1)) })
  }

  function drawDevicePanel(ctx, A, dy) {
    const x = A.pal.x, w = A.pal.w, y = A.pal.y, h = A.pal.h
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 10)
    ctx.fillStyle = C.card; ctx.fill(); ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke()
    let ky = y + 14
    setFont(ctx, 11.5, 'bold'); ctx.fillStyle = C.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'top'
    ctx.fillText('设备面板', x + 12, ky); ky += 26

    // 电源开关
    drawBtn(ctx, x + 12, ky, w - 24, 30, dy.powered ? '⏻ 断开电源' : '⏻ 合上电源', dy.powered ? 'plain' : 'primary',
      () => { dy.powered = !dy.powered; S.current.phase = 0; say(dy.powered ? '电源接通，预热后电子束射出' : '电源断开，束熄灭') }, 'diyPower')
    ky += 40

    // 模型 / 粒子切换
    setFont(ctx, 9.5, 'bold'); ctx.fillStyle = C.sub
    ctx.fillText('粒子种类', x + 12, ky); ky += 16
    const parts = [['electron', '电子 e⁻'], ['proton', '质子 p⁺']]
    parts.forEach(([k, label], i) => {
      const px = x + 10 + i * ((w - 24) / 2)
      const on = dy.particle === k
      ctx.beginPath(); ctx.roundRect(px, ky, (w - 24) / 2 - 6, 26, 7)
      ctx.fillStyle = on ? C.teal : '#F3F8F9'; ctx.fill()
      ctx.strokeStyle = on ? C.tealDark : '#D2E1E6'; ctx.lineWidth = 1; ctx.stroke()
      setFont(ctx, 9, 'bold'); ctx.fillStyle = on ? '#fff' : C.sub
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(label, px + ((w - 24) / 2 - 6) / 2, ky + 13)
      pushArea({ n: `diyParticle:${k}`, x: px, y: ky, w: (w - 24) / 2 - 6, h: 26, onClick: () => { dy.particle = k; dy.t = 0; say(`已切换为${label}`) } })
    })
    ky += 34

    // 极性档
    setFont(ctx, 9.5, 'bold'); ctx.fillStyle = C.sub; ctx.fillText('偏转极性', x + 12, ky); ky += 16
    const pols = [[1, '上板 +'], [-1, '上板 −']]
    pols.forEach(([v, label], i) => {
      const px = x + 10 + i * ((w - 24) / 2)
      const on = dy.pol === v
      ctx.beginPath(); ctx.roundRect(px, ky, (w - 24) / 2 - 6, 26, 7)
      ctx.fillStyle = on ? C.teal : '#F3F8F9'; ctx.fill()
      ctx.strokeStyle = on ? C.tealDark : '#D2E1E6'; ctx.lineWidth = 1; ctx.stroke()
      setFont(ctx, 9, 'bold'); ctx.fillStyle = on ? '#fff' : C.sub
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(label, px + ((w - 24) / 2 - 6) / 2, ky + 13)
      pushArea({ n: `diyPol:${v}`, x: px, y: ky, w: (w - 24) / 2 - 6, h: 26, onClick: () => { dy.pol = v; S.current.phase = 0 } })
    })
    ky += 36

    // 参数滑块
    const rows = [
      { name: 'diyUa', label: '加速电压 Uₐ', val: dy.Ua, min: 1, max: 8, step: 0.1, fmt: (v) => `${v.toFixed(1)} kV`, set: (v) => { dy.Ua = v } },
      { name: 'diyU', label: '偏转电压 U', val: dy.U, min: -300, max: 300, step: 10, fmt: (v) => `${v > 0 ? '+' : ''}${Math.round(v)} V`, set: (v) => { dy.U = v } },
      { name: 'diyL', label: '板长 L', val: dy.L, min: 20, max: 70, step: 1, fmt: (v) => `${Math.round(v)} mm`, set: (v) => { dy.L = v } },
      { name: 'diyD', label: '板距 d', val: dy.d, min: 6, max: 24, step: 1, fmt: (v) => `${Math.round(v)} mm`, set: (v) => { dy.d = v } },
      { name: 'diyD2', label: '板—屏距 D', val: dy.D, min: 30, max: 90, step: 1, fmt: (v) => `${Math.round(v)} mm`, set: (v) => { dy.D = v } },
    ]
    rows.forEach((r) => {
      setFont(ctx, 9, 'bold'); ctx.fillStyle = C.ink; ctx.textAlign = 'left'
      ctx.fillText(r.label, x + 12, ky)
      setFont(ctx, 9, 'bold'); ctx.fillStyle = C.tealDark; ctx.textAlign = 'right'
      ctx.fillText(r.fmt(r.val), x + w - 12, ky); ctx.textAlign = 'left'
      ky += 12
      drawSlider(ctx, {
        x: x + 12, y: ky + 8, w: w - 24, ratio: (r.val - r.min) / (r.max - r.min), name: r.name,
        onChange: (ratio) => {
          const raw = r.min + ratio * (r.max - r.min)
          const v = Math.round(raw / r.step) * r.step
          r.set(clamp(+v.toFixed(4), r.min, r.max)); S.current.phase = 0
        },
      })
      ky += 30
    })

    // 读数卡
    const sol = solve(dy)
    const live = dy.powered && sol.v0 > 0
    const ry = y + h - 150
    ctx.fillStyle = 'rgba(246,251,249,0.97)'
    ctx.beginPath(); ctx.roundRect(x + 10, ry, w - 20, 138, 8); ctx.fill()
    ctx.strokeStyle = '#CFE5E0'; ctx.lineWidth = 1; ctx.stroke()
    setFont(ctx, 9, 'bold'); ctx.fillStyle = C.tealDark
    ctx.fillText(live ? '当前读数' : '未通电', x + 20, ry + 10)
    if (live) {
      setFont(ctx, 12, 'bold'); ctx.fillStyle = C.red
      ctx.fillText(sol.hit === 'none' ? `Y = ${mm1(sol.y2mm)}` : '打在极板', x + 20, ry + 28)
      setFont(ctx, 8.5); ctx.fillStyle = C.sub
      ctx.fillText(`v₀ = ${sci(sol.v0)} m/s`, x + 20, ry + 50)
      ctx.fillText(`a = ${sci(Math.abs(sol.a))} m/s²`, x + 20, ry + 66)
      ctx.fillText(`板内 t₁ = ${(sol.t1 * 1e9).toFixed(2)} ns　y₁ = ${mm1(sol.y1mm)}`, x + 20, ry + 82)
      ctx.fillText(`θ = ${(sol.theta * 180 / Math.PI).toFixed(1)}°　粒子：${sol.pt.label}`, x + 20, ry + 98)
      ctx.fillText('板内类平抛，出板后沿出射方向匀速直线', x + 20, ry + 116)
    } else {
      setFont(ctx, 8.5); ctx.fillStyle = C.sub
      ctx.fillText('合上电源、提高加速电压后，这里显示速度、加速度与落点。', x + 20, ry + 30)
    }
  }

  // ── 主渲染 ────────────────────────────────────────────────
  function render(R2) {
    const ctx = R2.ctx, W = R2.W, H = R2.H
    const s = S.current
    ctx.clearRect(0, 0, W, H)
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H)
    canvasRef.current._clickAreas = []
    const A = layout(W, H)

    if (s.tab === 1) {
      drawBoard(ctx, A)
    } else {
      const dy = S.current
      drawDeviceStage(ctx, A, dy)
      drawDevicePanel(ctx, A, dy)
    }

    // Toast
    if (s.toast && Date.now() < s.toast.until) {
      setFont(ctx, 10.5, 'bold')
      const tw = ctx.measureText(s.toast.text).width + 28
      const x = (W - tw) / 2, y = A.stage.y + A.stage.h - 34
      ctx.beginPath(); ctx.roundRect(x, y, tw, 24, 12)
      ctx.fillStyle = 'rgba(24,40,48,0.92)'; ctx.fill()
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(s.toast.text, x + tw / 2, y + 12)
    }

    canvasRef.current._dbg = (() => {
      const dbg = { tab: s.tab, phase: s.phase, areas: canvasRef.current._clickAreas.map((a) => ({ n: a.n || '', x: Math.round(a.x), y: Math.round(a.y), w: Math.round(a.w), h: Math.round(a.h) })) }
      if (s.tab === 1) dbg.board = { step: s.step, particle: s.boardParticle, playing: s.boardPlaying }
      if (s.tab === 2) {
        const dy = S.current
        const ds = solve(dy)
        dbg.diy = { powered: dy.powered, particle: dy.particle, pol: dy.pol, params: { Ua: dy.Ua, U: dy.U, L: dy.L, d: dy.d, D: dy.D }, result: { y2mm: ds.y2mm, hit: ds.hit, v0: ds.v0, a: ds.a } }
      }
      return dbg
    })()
  }

  // ── 动画循环 / 交互 ────────────────────────────────────────
  const renderRef = useRef(null)
  renderRef.current = render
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
    let last = performance.now()
    let raf = 0
    const loop = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05); last = now
      if (S.current.playing) S.current.phase = (S.current.phase + dt / 1.8) % 1
      // Tab1 分步自动播放：每步停留 1.6s，走完停在最后一步
      const s = S.current
      if (s.boardPlaying) {
        s.boardTimer += dt
        if (s.boardTimer >= 1.6) {
          s.boardTimer = 0
          if (s.step < 2) s.step += 1
          else s.boardPlaying = false
        }
      }
      renderRef.current(R2)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    const ro = new ResizeObserver(() => { resize(); renderRef.current(R2) })
    ro.observe(cvs)
    return () => { cancelAnimationFrame(raf); ro.disconnect() }
  }, [])

  function getPos(e) { return eventToCanvas(canvasRef.current, e) }
  const hitArea = (a, x, y) => x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h

  function handleDown(e) {
    if (e.button !== 0) return
    const s = S.current
    const { x, y } = getPos(e)
    for (const a of canvasRef.current._clickAreas || []) {
      if (!hitArea(a, x, y)) continue
      if (a.drag === 'slider') { s.dragSlider = a; a.setX(x); return }
      if (a.onClick) { a.onClick(); return }
    }
  }
  function handleMove(e) {
    const s = S.current
    const { x } = getPos(e)
    if (s.dragSlider) s.dragSlider.setX(x)
  }
  function handleUp() { S.current.dragSlider = null }

  const purposeText = S.current.tab === 1
    ? BOARD_TEXT.purpose
    : '把设备接好线：合上电源预热，调加速电压打出电子束，再加偏转电压，观察屏上落点随参数变化。'

  const desc = S.current.tab === 1
    ? '电子经加速电压 Uₐ 获得 v₀，垂直射入两块平行偏转板：板内类平抛，出板后沿出射方向匀速直线，打到荧光屏上。'
    : '操作示波管设备：合电源 → 加速出束 → 加偏转电压 → 读落点；调 Uₐ、U、L、d、D 与粒子种类，看轨迹与落点如何变化。'

  return (
    <SceneShell
      title="带电粒子在电场中的偏转"
      tab={S.current.tab}
      onTabChange={(t) => { S.current.tab = t; S.current.phase = 0; setTab(t); forceUpdate((n) => n + 1) }}
      tab1Label="📈 分步演示"
      tab2Label="🔧 设备操作"
      onReset={reset}
      purpose={purposeText}
      desc={desc}
      conclusionOpen={conclusionOpen}
      onConclusionToggle={() => setConclusionOpen((o) => !o)}
      conclusion={{
        phenomenon: 'U 越大、v₀ 越小，偏转越明显；出板后轨迹变成直线，不再弯曲。',
        formula: 'y₁ = qUL²/(2mdv₀²)，Y屏 = y₁ + (v_y/v₀)·D',
        summary: '示波管靠一对偏转板把电子束"写"到荧光屏上——板内类平抛，板外匀速直线。',
      }}
    >
      <canvas
        ref={canvasRef}
        style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none' }}
        onMouseDown={handleDown}
        onMouseMove={handleMove}
        onMouseUp={handleUp}
        onMouseLeave={handleUp}
      />
    </SceneShell>
  )
}
