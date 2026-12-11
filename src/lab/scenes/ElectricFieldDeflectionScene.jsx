import { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import { E_CHARGE, M_ELECTRON } from '../physics/chargedDeflection'
import { eventToCanvas } from '../utils/pointerPos'
import { drawKnowledgeCard } from '../ui/knowledgeCard'

/**
 * ElectricFieldDeflectionScene — 带电粒子在电场中的偏转（示波管演示装置）
 *
 * 教学结构（Tab2 是 Tab1 板书要在真实仪器上复现的结果）：
 *  Tab1「符号板书」：黑板式符号图 + 目的 / 原理分步推导 / 结论 / 注意事项，不可调参。
 *  Tab2「示波器」：左侧示波器机箱（灰度、聚焦、垂直/水平位移、Y/X 增益、扫描微调、
 *    衰减 5 档、扫描范围 4 档、同步、电源），右侧放大的圆形荧光屏——机内 50 Hz 正弦
 *    经 Y 偏转板、锯齿扫描经 X 偏转板，屏上给出波形；扫描频率与信号成整数倍时稳定，
 *    否则滚动；Y 增益/衰减改幅度，位移只平移。每个操作即时可见于屏上。
 *
 * 物理口径：板内偏转 y ∝ U_Y·L²/(2mdv₀²) → 屏上位移正比于偏转电压；X 方向由锯齿
 * 扫描线性展开成时间轴，n = f信号/f扫描 为屏上周期数。
 */

const FONT = '"PingFang SC","Microsoft YaHei",system-ui,-apple-system,sans-serif'
const C = {
  bg: '#EDF2F5', card: '#FFFFFF', line: '#DFE8EC', teal: '#12A69B', tealDark: '#0B7F77',
  pos: '#DE453F', neg: '#2C6FAF', gold: '#E2A33C', ink: '#22313A', sub: '#5D7079', faint: '#93A5AD',
  blue: '#2C6FAF', red: '#C62828', green: '#2E7D32',
}

// Tab2 示波器面板初始状态（对齐视频里的开机前状态：灰度最低、位移居中、衰减最大）
const SCOPE_INIT = {
  power: false, warm: 0,
  bright: 0.55, focus: 0.35, aux: 0.4, yPos: 0.5, xPos: 0.5,
  yGain: 0.75, xGain: 1.0, fine: 0.5,
  atten: 3,   // 衰减档：0/1/2/3 = ×1/×10/×100/×1000，4 = ∿（机内 50 Hz 正弦）
  scan: 5,    // 扫描范围：0=10Hz 1=100Hz 2=1K 3=10K 4=100K 5=外X
  sync: 0,    // 0 = 正半周起扫，1 = 负半周起扫
  acdc: 'DC', // DC 直通 / AC 去直流分量
  guideOpen: 0, // 气泡指南：0 = 全部收起，n = 展开第 n 条
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
function setFont(ctx, size, weight = '') { ctx.font = `${weight ? weight + ' ' : ''}${size}px ${FONT}` }
function _fitFont(ctx, text, maxW, size, weight = '') {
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
    // Tab2 示波器状态
    ...SCOPE_INIT,
    // Tab3 示波器原理：动画相位 / 每屏周期数 / X 输入类型
    p3: 0,
    princN: 2,
    princX: 'saw',
    drag: null,
    dragSlider: null,
    dragKnob: null,
  })

  function say(text) { S.current.toast = { text, until: Date.now() + 2400 } }

  function reset() {
    Object.assign(S.current, SCOPE_INIT, { phase: 0, step: 0, boardPlaying: false, boardTimer: 0, boardParticle: 'electron', p3: 0, princN: 2, princX: 'saw' })
    say('面板已复位到开机前状态')
  }

  // ── 布局 ──────────────────────────────────────────────────
  function layout(W, H) {
    const PAD = 12
    // 两个 Tab 都是整页舞台：Tab1 板书，Tab2 示波器机箱 + 放大荧光屏
    const palW = 0
    const top = 50
    const stage = { x: PAD, y: top, w: W - palW - (palW ? PAD * 3 : PAD * 2), h: H - top - 14 }
    const pal = { x: W - palW - PAD, y: top, w: palW, h: H - top - 14 }
    return { W, H, stage, pal, palW }
  }

  // ══════════════════════════════════════════════════════════
  //  Tab1：符号板书
  // ══════════════════════════════════════════════════════════
  function boardLayout(A) {
    const x0 = A.stage.x + 18, y0 = A.stage.y + 16
    const w = A.stage.w - 36, h = A.stage.h - 32
    // 左侧图形区 + 右侧暖色知识卡（与法拉第/楞次 Tab1 同一版面）
    const cardW = clamp(w * 0.28, 360, 440)
    const figW = w - cardW - 22
    const card = { x: x0 + figW + 22, y: y0 + 4, w: cardW, h: h - 104 }
    return { x0, y0, w, h, figW, card, textX: card.x, textW: card.w }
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
    const k = Math.min(fw / DW, (fh - 110) / DH)   // 底部让出分步条
    ctx.save()
    ctx.translate(x0 + (fw - DW * k) / 2, y0 + (fh - DH * k) * 0.22)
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
    ctx.fillText('U₁', bxMid + 16, yBat + 18)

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
    drawVectorLabel(ctx, px0 + (px1 - px0) * 0.25, dTop + 20, 'E', C.blue, 11.5)

    // U₂ = 两偏转板之间的电势差（跨整段板距，与 U₁ 同一读法）
    const uxL = px0 - 34
    ctx.strokeStyle = C.blue; ctx.lineWidth = 1.5
    ctx.beginPath(); ctx.moveTo(uxL, dTop + 6); ctx.lineTo(uxL, dBot - 6); ctx.stroke()
    arrow(ctx, uxL, dTop + 16, uxL, dTop + 4, C.blue, 1.5, 7)
    arrow(ctx, uxL, dBot - 16, uxL, dBot - 4, C.blue, 1.5, 7)
    drawVectorLabel(ctx, uxL - 2, dTop - 18, 'U₂', C.blue, 12)
    setFont(ctx, 9.6); ctx.fillStyle = C.sub
    ctx.textAlign = 'center'; ctx.textBaseline = 'top'
    ctx.fillText('两板电压', uxL - 2, dTop - 8)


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
      drawVectorLabel(ctx, ex + len * 0.62, ey - dir * 15, 'v₀', C.blue, 11)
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
      drawVectorLabel(ctx, ex + 24, ey - dir * 15, 'θ', C.red, 11.5)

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
      const tx0 = ex + len + 40
      const ty0 = ey + 44
      ctx.fillText('③ 出板：tanθ = v_y/v₀', tx0, ty0)
      setFont(ctx, 10.2); ctx.fillStyle = C.sub
      ctx.fillText(`y = ${ph.y1mm.toFixed(2)} mm`, tx0, ty0 + 19)
      ctx.fillText(`tanθ = ${ph.tanT.toFixed(3)}`, tx0, ty0 + 35)
      ctx.fillText(`θ ≈ ${(ph.theta * 180 / Math.PI).toFixed(1)}°`, tx0, ty0 + 51)
      ctx.fillText('出板后沿 v 匀速', tx0, ty0 + 67)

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
      const u = Math.min(1, (s.phase % 1) * 1.3)
      px = px0 + (px1 - px0) * u
      py = cy + dir * bend * u * u
    }
    ctx.save()
    const pg = ctx.createRadialGradient(px - 2, py - 2, 1, px, py, 7)
    pg.addColorStop(0, electron ? '#CFE9FF' : '#FFD9CF')
    pg.addColorStop(1, electron ? '#2C6FAF' : '#C62828')
    ctx.beginPath(); ctx.arc(px, py, 7, 0, Math.PI * 2)
    ctx.fillStyle = pg; ctx.fill()
    ctx.strokeStyle = 'rgba(20,40,55,0.45)'; ctx.lineWidth = 1; ctx.stroke()
    ctx.restore()

    // 受力 F：始终从粒子出发（加速段与运动同向；板内沿场方向）
    if (step === 0) {
      arrow(ctx, px + 12, py, px + 58, py, C.red, 2.2, 8)
      drawVectorLabel(ctx, px + 44, py - 16, 'F', C.red, 12)
    } else if (px < px1 - 18) {
      arrow(ctx, px, py + dir * 11, px, py + dir * 62, C.red, 2.2, 8)
      drawVectorLabel(ctx, px + 16, py + dir * 40, 'F', C.red, 12)
    }

    // 入射速度 v₀（B 板右侧 → 偏转板左端）
    arrow(ctx, axB + 12, cy, px0 - 52, cy, C.teal, 2.2, 8)
    drawVectorLabel(ctx, (axB + px0) / 2, cy - 16, 'v₀', C.teal, 12)

    ctx.restore()
  }

  const BOARD_SECTIONS = [
    {
      t: '① 两个基本模型', c: '#2563EB',
      items: [
        [['电场综合题的套路：先', ''], ['加速', '#2563EB', 1], ['、再', ''], ['偏转', '#2563EB', 1], ['，一步一个模型。']],
      ],
    },
    {
      t: '② 加速段：动能定理', c: '#10B981',
      items: [
        [['qU₁ = ½mv₀² − 0，得 ', ''], ['v₀ = √(2qU₁/m)', '#10B981', 1], ['。']],
        [['电场力做正功，粒子由静止加速；U₁ 越大、粒子越轻 → v₀ 越大。']],
      ],
    },
    {
      t: '③ 偏转段：类平抛分解', c: '#EA580C',
      items: [
        [['沿板方向：匀速 ', ''], ['x = v₀t', '#EA580C', 1], ['，穿出用时 ', ''], ['t = L/v₀', '#EA580C', 1], ['。']],
        [['垂直板方向：初速为零、匀加速，', ''], ['a = qU₂/(md)', '#EA580C', 1], ['，', ''], ['y = ½at²', '#EA580C', 1], ['。']],
      ],
    },
    {
      t: '④ 出板：速度方向', c: '#B3261E',
      items: [
        [['v_y = at，', ''], ['tanθ = v_y/v₀ = U₂L/(2U₁d)', '#B3261E', 1], ['。']],
        [['板外无场，沿合速度 v 做匀速直线，不再偏转。']],
      ],
    },
    {
      t: '⑤ 主要结论', c: '#CA8A04',
      items: [
        [['代入 t 得 ', ''], ['y = U₂L²/(4U₁d)', '#CA8A04', 1], ['——与 q、m 无关，只由电压比和几何决定。']],
        [['U₂ 加倍 → y、tanθ 都加倍；U₁ 加倍 → 偏转量减半。']],
      ],
    },
    {
      t: '⑥ 读图与注意', c: '#0E7490',
      items: [
        [['电子带负电：受力与 E 反向；本图 A 板为负、B 板为正，电子被加速到 B 板。']],
        [['偏转板：上负下正 → 电子向下偏；换成质子极性翻转，轨迹向上。']],
        [['y ≥ d/2 会打到极板，公式失效；忽略重力，粒子从中线平行射入。']],
      ],
    },
    {
      t: '⑦ 电场力 ↔ 洛伦兹力', c: '#7C3AED',
      items: [
        [['电场力 F = qE：做功、改速度大小，轨迹是抛物线（本场景）。']],
        [['洛伦兹力 F = qvB：不做功、只改方向，轨迹是圆（下一节）。']],
      ],
    },
  ]

  function drawBoardCard(ctx, B) {
    const out = drawKnowledgeCard(ctx, B.card, BOARD_SECTIONS, { title: '📖 加速 + 偏转 知识卡' })
    canvasRef.current._cardScroll = { max: out.maxScroll }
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
    drawBoardCard(ctx, B)
    drawBoardStepBar(ctx, B)
  }

  // ══════════════════════════════════════════════════════════
  //  Tab2：示波器（实机面板 + 气泡操作指南）
  //  面板按教学型示波器实物排布：屏在左上、右侧竖排灰度/聚焦/辅助聚焦 + 电源灯，
  //  中部 ↑↓ / Y 增益 / X 增益 / ←→，下部 衰减（1·10·100·1000·∿）、扫描微调、
  //  扫描范围（10·100·1K·10K·100K·外X），底部 DC·AC·Y 输入 / X 输入·同步。
  // ══════════════════════════════════════════════════════════
  function pushArea(a) { canvasRef.current._clickAreas.push(a) }

  const ATTEN_LABELS = ['1', '10', '100', '1000', '∿']
  const ATTEN_RATIO = [1, 0.1, 0.01, 0.001, 1]      // ∿ = 机内 50 Hz 正弦（不衰减）
  const SCAN_LABELS = ['10', '100', '1K', '10K', '100K', '外X']
  const SCAN_HZ = [10, 100, 1000, 10000, 100000, 0]

  const KNOBS = {
    bright: { label: '灰度', min: 0, max: 1, fmt: (v) => `${Math.round(v * 100)}%` },
    focus: { label: '聚焦', min: 0, max: 1, fmt: (v) => `${Math.round(v * 100)}%` },
    aux: { label: '辅助聚焦', min: 0, max: 1, fmt: (v) => `${Math.round(v * 100)}%` },
    yPos: { label: '垂直位移', min: 0, max: 1, fmt: (v) => `${(v - 0.5).toFixed(2)}` },
    xPos: { label: '水平位移', min: 0, max: 1, fmt: (v) => `${(v - 0.5).toFixed(2)}` },
    yGain: { label: 'Y 增益', min: 0.15, max: 1.6, fmt: (v) => `×${v.toFixed(2)}` },
    xGain: { label: 'X 增益', min: 0.5, max: 1.8, fmt: (v) => `×${v.toFixed(2)}` },
    fine: { label: '扫描微调', min: 0.35, max: 1.7, fmt: (v) => `×${v.toFixed(2)}` },
  }

  /** 视频里的完整操作流程（气泡指南） */
  const STEP_GUIDE = [
    { n: 1, title: '开机前先归位', keys: ['bright', 'atten', 'scan'],
      text: '灰度逆时针到底，位移居中，衰减放 1000，扫描范围放「外X」' },
    { n: 2, title: '开电源预热', keys: ['power'],
      text: '合上电源，预热 1~2 分钟，屏中央先出现一个亮点' },
    { n: 3, title: '把亮斑调小调圆', keys: ['bright', 'focus', 'aux'],
      text: '调「灰度」看清亮点，再用「聚焦」把亮点收成小而圆' },
    { n: 4, title: '取机内 50 Hz 正弦', keys: ['atten'],
      text: '「衰减」转到 ∿ 档：接入机内 50 Hz 正弦，这档不是衰减' },
    { n: 5, title: '配扫描频率', keys: ['scan', 'fine'],
      text: '「扫描范围」放 10~100 Hz，慢转「扫描微调」配上信号频率' },
    { n: 6, title: '得到稳定波形', keys: [],
      text: '扫描频率是信号频率的整数倍，屏上是完整的稳定正弦' },
    { n: 7, title: '平移与增益', keys: ['yPos', 'xPos', 'yGain', 'xGain'],
      text: '「垂直/水平位移」只平移不改形状；「Y/X 增益」改幅度与宽窄' },
    { n: 8, title: '耦合与同步', keys: ['acdc', 'sync'],
      text: 'DC 直通、AC 去直流分量；「同步」选从正半周或负半周起扫' },
  ]

  /** 当前该看哪一条气泡 */
  function guideStep(dy, m) {
    if (!dy.power || dy.warm < 1) return 2
    if (dy.focus < 0.45 || dy.aux < 0.45) return 3
    if (!m.internal) return 4
    if (m.noSeq || !m.stable) return 5
    return 6
  }

  /** 扫描—信号模型：n = 一个扫描周期内的信号周期数；n 非整数时波形滚动 */
  function scopeModel(dy) {
    const internal = dy.atten === 4
    const fSig = 50
    const fScan = SCAN_HZ[dy.scan] * dy.fine
    const n = fScan > 0 ? fSig / fScan : 0
    const ampBase = internal ? 1 : ATTEN_RATIO[dy.atten]
    const amp = 0.36 * ampBase * dy.yGain
    const frac = n - Math.round(n)
    const stable = fScan > 0 && Math.abs(frac) < 0.04
    return { internal, fSig, fScan, n, amp, frac, stable, noSeq: dy.scan === 5 }
  }

  /** 中文按字宽折行 */
  function wrapText(ctx, text, maxW) {
    const lines = []
    let cur = ''
    for (const ch of text) {
      const t = cur + ch
      if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = ch } else cur = t
    }
    if (cur) lines.push(cur)
    return lines
  }

  /** 荧光屏：方形（面板小屏）与圆形（放大屏）共用同一套网格与波形 */
  function drawScreenFace(ctx, g, dy, model, tSec, opts = {}) {
    const square = opts.shape === 'square'
    const cx = g.cx, cy = g.cy
    const rx = square ? g.rx : g.r
    const ry = square ? g.ry : g.r
    const rMax = Math.max(rx, ry)
    const small = !!opts.small
    const on = dy.power && dy.warm >= 1
    const facePath = () => {
      ctx.beginPath()
      if (square) ctx.roundRect(cx - rx, cy - ry, rx * 2, ry * 2, Math.min(rx, ry) * 0.14)
      else ctx.arc(cx, cy, rx, 0, Math.PI * 2)
    }
    ctx.save()
    facePath()
    const gg = ctx.createRadialGradient(cx - rx * 0.3, cy - ry * 0.3, rMax * 0.05, cx, cy, rMax * 1.2)
    gg.addColorStop(0, on ? '#3A5A42' : '#2C3D31')
    gg.addColorStop(0.68, on ? '#1E3527' : '#1B241E')
    gg.addColorStop(1, '#101815')
    ctx.fillStyle = gg; ctx.fill()
    ctx.clip()

    // 网格 8×8 + 中心十字
    const gN = 8
    ctx.strokeStyle = `rgba(150,220,170,${on ? 0.16 : 0.10})`; ctx.lineWidth = 1
    for (let i = 1; i < gN; i++) {
      const t = -1 + (2 * i) / gN
      ctx.beginPath(); ctx.moveTo(cx + t * rx, cy - ry); ctx.lineTo(cx + t * rx, cy + ry); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(cx - rx, cy + t * ry); ctx.lineTo(cx + rx, cy + t * ry); ctx.stroke()
    }
    ctx.strokeStyle = `rgba(180,240,200,${on ? 0.40 : 0.16})`
    ctx.beginPath(); ctx.moveTo(cx - rx, cy); ctx.lineTo(cx + rx, cy); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(cx, cy - ry); ctx.lineTo(cx, cy + ry); ctx.stroke()
    if (!square) {
      ctx.fillStyle = `rgba(170,235,190,${on ? 0.22 : 0.10})`
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * Math.PI * 2
        const rr0 = rx * (i % 5 === 0 ? 0.905 : 0.935)
        ctx.beginPath(); ctx.arc(cx + Math.cos(a) * rr0, cy + Math.sin(a) * rr0, i % 5 === 0 ? 1.5 : 0.9, 0, Math.PI * 2); ctx.fill()
      }
    }

    if (!dy.power) {
      setFont(ctx, small ? 10 : 12); ctx.fillStyle = 'rgba(190,215,200,0.55)'
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText('电源关闭', cx, cy + ry * 0.62)
    } else if (dy.warm < 1) {
      setFont(ctx, small ? 10 : 12); ctx.fillStyle = 'rgba(214,240,220,0.72)'
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText('预热中…', cx, cy + ry * 0.62)
    }

    if (on) {
      const alpha = 0.28 + 0.72 * dy.bright
      const glow = 6 + 12 * dy.bright
      const ox = (dy.xPos - 0.5) * 1.15 * rx
      const oy = -(dy.yPos - 0.5) * 1.15 * ry
      const sharp = clamp(3.2 + 6 * (1 - dy.focus) + 3 * (1 - dy.aux), 1.4, 12)

      if (model.internal && !model.noSeq) {
        const phi = model.frac * Math.PI * 2 * (tSec * 0.55) + (dy.sync ? Math.PI : 0)
        const spanX = rx * 0.855 * dy.xGain
        const N = small ? 70 : 150
        ctx.beginPath()
        for (let i = 0; i <= N; i++) {
          const u = i / N
          const xx = cx + ox + (u - 0.5) * 2 * spanX
          const yy = cy + oy - model.amp * ry * Math.sin(2 * Math.PI * model.n * u + phi)
          if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy)
        }
        ctx.save()
        ctx.shadowColor = `rgba(220,255,120,${0.75 * alpha})`; ctx.shadowBlur = glow * (small ? 0.65 : 1)
        ctx.strokeStyle = `rgba(214,255,120,${alpha})`
        ctx.lineWidth = Math.max(1, (small ? 1.3 : 1.5) + 1.5 * (1 - dy.focus) + 0.8 * (1 - dy.aux))
        ctx.lineCap = 'round'; ctx.lineJoin = 'round'
        ctx.stroke()
        ctx.restore()
      } else {
        const sp = ctx.createRadialGradient(cx + ox, cy + oy, 0.5, cx + ox, cy + oy, sharp * 2.4)
        sp.addColorStop(0, `rgba(232,255,150,${alpha})`)
        sp.addColorStop(0.45, `rgba(206,255,120,${alpha * 0.55})`)
        sp.addColorStop(1, 'rgba(190,255,110,0)')
        ctx.fillStyle = sp
        ctx.beginPath(); ctx.arc(cx + ox, cy + oy, sharp * 2.4, 0, Math.PI * 2); ctx.fill()
        ctx.beginPath(); ctx.arc(cx + ox, cy + oy, sharp * 0.55, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(246,255,200,${alpha})`; ctx.fill()
      }
    }
    ctx.restore()

    facePath()
    ctx.strokeStyle = 'rgba(120,140,130,0.75)'; ctx.lineWidth = small ? 2 : 3; ctx.stroke()
    if (!square) {
      const bez = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry)
      bez.addColorStop(0, 'rgba(228,238,241,0.9)')
      bez.addColorStop(0.5, 'rgba(150,166,172,0.9)')
      bez.addColorStop(1, 'rgba(228,238,241,0.9)')
      ctx.strokeStyle = bez; ctx.lineWidth = 5
      ctx.beginPath(); ctx.arc(cx, cy, rx + 3.5, 0, Math.PI * 2); ctx.stroke()
    }
  }

  /** 面板旋钮：竖直拖动改值 */
  function drawKnob(ctx, x, y, rr, ratio, label, hl, onRatio, opts = {}) {
    if (hl) {
      ctx.beginPath(); ctx.arc(x, y, rr + 7, 0, Math.PI * 2)
      ctx.setLineDash([3, 3]); ctx.strokeStyle = 'rgba(226,163,60,0.95)'; ctx.lineWidth = 1.6
      ctx.stroke(); ctx.setLineDash([])
    }
    ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2)
    const kg = ctx.createRadialGradient(x - rr * 0.4, y - rr * 0.45, rr * 0.1, x, y, rr)
    kg.addColorStop(0, '#F7FAFB'); kg.addColorStop(0.7, '#D5DEE3'); kg.addColorStop(1, '#A6B4BB')
    ctx.fillStyle = kg; ctx.fill()
    ctx.strokeStyle = 'rgba(52,68,78,0.6)'; ctx.lineWidth = 1; ctx.stroke()
    const a = -Math.PI * 0.75 + clamp(ratio, 0, 1) * Math.PI * 1.5
    ctx.beginPath(); ctx.moveTo(x, y)
    ctx.lineTo(x + Math.cos(a) * rr * 0.78, y + Math.sin(a) * rr * 0.78)
    ctx.strokeStyle = '#2B3940'; ctx.lineWidth = Math.max(1.6, rr * 0.14); ctx.lineCap = 'round'; ctx.stroke()
    ctx.beginPath(); ctx.arc(x, y, rr * 0.24, 0, Math.PI * 2); ctx.fillStyle = '#93A2AA'; ctx.fill()

    if (label) {
      setFont(ctx, opts.small ? 7.4 : 8.6, 'bold'); ctx.fillStyle = '#2F4048'
      ctx.textAlign = 'center'
      if (opts.place === 'top') { ctx.textBaseline = 'bottom'; ctx.fillText(label, x, y - rr - 6) } else { ctx.textBaseline = 'top'; ctx.fillText(label, x, y + rr + (opts.small ? 3 : 4)) }
    }
    if (opts.value) {
      setFont(ctx, 8); ctx.fillStyle = C.tealDark
      ctx.textAlign = 'center'; ctx.textBaseline = 'top'
      ctx.fillText(opts.value, x, y + rr + 15)
    }
    pushArea({
      n: `knob:${label || opts.key}`, x: x - rr - 4, y: y - rr - 4, w: rr * 2 + 8, h: rr * 2 + 8,
      drag: 'knob', setY: (my) => onRatio(clamp(1 - (my - (y - rr)) / (rr * 2), 0, 1)),
    })
  }

  /** 多档旋钮（点击切档）：档位数字环绕，标题在钮上方 */
  function drawRotary(ctx, x, y, rr, idx, labels, title, hl, onNext) {
    setFont(ctx, 8.4, 'bold'); ctx.fillStyle = '#2F4048'
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'
    ctx.fillText(title, x, y - rr - 25)

    if (hl) {
      ctx.beginPath(); ctx.arc(x, y, rr + 6, 0, Math.PI * 2)
      ctx.setLineDash([3, 3]); ctx.strokeStyle = 'rgba(226,163,60,0.95)'; ctx.lineWidth = 1.6
      ctx.stroke(); ctx.setLineDash([])
    }
    ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2)
    const kg = ctx.createRadialGradient(x - rr * 0.4, y - rr * 0.45, rr * 0.1, x, y, rr)
    kg.addColorStop(0, '#F7FAFB'); kg.addColorStop(0.7, '#D5DEE3'); kg.addColorStop(1, '#A6B4BB')
    ctx.fillStyle = kg; ctx.fill()
    ctx.strokeStyle = 'rgba(52,68,78,0.6)'; ctx.lineWidth = 1; ctx.stroke()

    const a0 = -Math.PI * 0.80, a1 = Math.PI * 0.80
    for (let i = 0; i < labels.length; i++) {
      const a = a0 + (i / (labels.length - 1)) * (a1 - a0)
      setFont(ctx, 7.2, 'bold'); ctx.fillStyle = i === idx ? C.red : '#68787F'
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(labels[i], x + Math.cos(a) * (rr + 10), y + Math.sin(a) * (rr + 10))
    }
    const a = a0 + (idx / (labels.length - 1)) * (a1 - a0)
    ctx.beginPath(); ctx.moveTo(x, y)
    ctx.lineTo(x + Math.cos(a) * rr * 0.80, y + Math.sin(a) * rr * 0.80)
    ctx.strokeStyle = '#2B3940'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.stroke()
    pushArea({ n: `rot:${title}`, x: x - rr - 18, y: y - rr - 18, w: rr * 2 + 36, h: rr * 2 + 30, onClick: onNext })
  }

  /** 拨动开关（多档，点击右移） */
  function drawPlateSwitch(ctx, x, y, w, h, labels, idx, hl, onClick, showLabels = true) {
    if (hl) {
      ctx.beginPath(); ctx.roundRect(x - 5, y - 5, w + 10, h + 10, 6)
      ctx.setLineDash([3, 3]); ctx.strokeStyle = 'rgba(226,163,60,0.95)'; ctx.lineWidth = 1.6
      ctx.stroke(); ctx.setLineDash([])
    }
    ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2)
    ctx.fillStyle = '#C7D3D8'; ctx.fill()
    ctx.strokeStyle = 'rgba(90,105,112,0.6)'; ctx.lineWidth = 1; ctx.stroke()
    const stepW = (w - 10) / labels.length
    const hx = x + 5 + stepW * idx + stepW / 2
    ctx.beginPath(); ctx.roundRect(hx - 7, y + 2.5, 14, h - 5, 4)
    ctx.fillStyle = '#5B6C75'; ctx.fill()
    if (showLabels) {
      setFont(ctx, 7.4, 'bold'); ctx.fillStyle = '#3C4B53'
      ctx.textAlign = 'center'; ctx.textBaseline = 'top'
      labels.forEach((t, i) => ctx.fillText(t, x + 5 + stepW * i + stepW / 2, y + h + 2))
    }
    pushArea({ n: `sw:${labels.join('')}`, x: x - 4, y: y - 4, w: w + 8, h: h + 8, onClick })
  }

  /** BNC 接口 */
  function drawBNC(ctx, x, y, r, label) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fillStyle = '#8E9BA2'; ctx.fill()
    ctx.strokeStyle = 'rgba(60,74,82,0.65)'; ctx.lineWidth = 1.2; ctx.stroke()
    ctx.beginPath(); ctx.arc(x, y, r * 0.62, 0, Math.PI * 2)
    ctx.fillStyle = '#DDE6E9'; ctx.fill()
    ctx.beginPath(); ctx.arc(x, y, r * 0.2, 0, Math.PI * 2)
    ctx.fillStyle = '#5C6B73'; ctx.fill()
    if (label) {
      setFont(ctx, 6.8); ctx.fillStyle = '#5A6A72'; ctx.textAlign = 'center'; ctx.textBaseline = 'top'
      ctx.fillText(label, x, y + r + 2)
    }
  }

  /** 面板布局（按实物比例） */
  function panelGeom(A) {
    const ph = A.stage.h - 46
    const pw = ph * 0.78
    const px = A.stage.x + 16, py = A.stage.y + 12
    return { px, py, pw, ph }
  }

  /** 气泡操作指南列 */
  function drawBubbleGuide(ctx, box, dy, model, cur) {
    setFont(ctx, 10.6, 'bold'); ctx.fillStyle = C.ink
    ctx.textAlign = 'left'; ctx.textBaseline = 'top'
    ctx.fillText('操作指南（点气泡展开）', box.x, box.y)
    setFont(ctx, 8.2); ctx.fillStyle = C.sub
    ctx.fillText('橙色＝你现在该做的一步', box.x, box.y + 15)

    const top = box.y + 34
    setFont(ctx, 8.2)
    const items = STEP_GUIDE.map((s) => ({ ...s, lines: wrapText(ctx, s.text, box.w - 46).slice(0, 3) }))
    const openN = dy.guideOpen || 0
    const heights = items.map((s) => (s.n === openN ? 30 + s.lines.length * 12.5 + 4 : 32))
    const sumH = heights.reduce((a, b) => a + b, 0)
    const gap = clamp((box.h - 34 - sumH) / (items.length - 1), 3, 18)

    let by = top
    items.forEach((s, i) => {
      const per = heights[i]
      const y = by
      by += per + gap
      const on = s.n === cur
      const open = s.n === openN
      // 气泡本体
      ctx.beginPath(); ctx.roundRect(box.x + 22, y, box.w - 22, per, 10)
      ctx.fillStyle = on ? '#FFF3E0' : '#FFFFFF'; ctx.fill()
      ctx.strokeStyle = on ? '#E2A33C' : '#DCE6EA'; ctx.lineWidth = on ? 1.7 : 1; ctx.stroke()
      // 指向面板的小尾巴
      const my2 = y + 16
      ctx.beginPath()
      ctx.moveTo(box.x + 22, my2 - 6); ctx.lineTo(box.x + 11, my2); ctx.lineTo(box.x + 22, my2 + 6)
      ctx.closePath()
      ctx.fillStyle = on ? '#FFF3E0' : '#FFFFFF'; ctx.fill()
      ctx.strokeStyle = on ? '#E2A33C' : '#DCE6EA'; ctx.stroke()
      // 序号
      ctx.beginPath(); ctx.arc(box.x + 34, y + 16, 9.5, 0, Math.PI * 2)
      ctx.fillStyle = on ? '#E2A33C' : open ? '#9FB2BA' : '#CBD8DD'; ctx.fill()
      setFont(ctx, 9.6, 'bold'); ctx.fillStyle = on || open ? '#fff' : '#5A6A72'
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(String(s.n), box.x + 34, y + 16)
      // 标题
      setFont(ctx, 9.4, 'bold'); ctx.fillStyle = on ? '#B0741F' : '#33434B'
      ctx.textAlign = 'left'; ctx.textBaseline = 'top'
      ctx.fillText(s.title, box.x + 50, y + 9)
      // 展开/收起提示
      setFont(ctx, 9.5, 'bold'); ctx.fillStyle = on ? '#B0741F' : '#8FA2AB'
      ctx.textAlign = 'right'; ctx.textBaseline = 'top'
      ctx.fillText(open ? '−' : '＋', box.x + box.w - 12, y + 8)
      // 正文：点开才显示
      if (open) {
        setFont(ctx, 8.2); ctx.fillStyle = '#54666F'; ctx.textAlign = 'left'
        s.lines.forEach((ln, k) => ctx.fillText(ln, box.x + 34, y + 28 + k * 12.5))
      }
      pushArea({
        n: `bubble:${s.n}`, x: box.x + 22, y, w: box.w - 22, h: per,
        onClick: () => { dy.guideOpen = dy.guideOpen === s.n ? 0 : s.n },
      })
    })
  }

  /** Tab2 主体：实机面板 + 放大荧光屏 + 气泡指南 */
  function drawScope(ctx, A) {
    const dy = S.current
    const tSec = Date.now() / 1000
    const model = scopeModel(dy)
    const cur = guideStep(dy, model)
    const hlOf = (k) => {
      const s = STEP_GUIDE.find((g) => g.n === cur)
      return !!s && s.keys.includes(k)
    }

    const { px, py, pw, ph } = panelGeom(A)

    // ── 机身与面板 ──
    ctx.save()
    ctx.shadowColor = 'rgba(30,50,60,0.20)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6
    ctx.beginPath(); ctx.roundRect(px - 8, py - 8, pw + 16, ph + 16, 12)
    ctx.fillStyle = '#2C3238'; ctx.fill()
    ctx.restore()
    ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 7)
    const pg = ctx.createLinearGradient(px, py, px, py + ph)
    pg.addColorStop(0, '#E2EBEE'); pg.addColorStop(1, '#CBD8DD')
    ctx.fillStyle = pg; ctx.fill()
    ctx.strokeStyle = '#94A5AD'; ctx.lineWidth = 1; ctx.stroke()

    // ── 屏幕方框 ──
    const scR = { x: px + pw * 0.045, y: py + ph * 0.028, w: pw * 0.655, h: ph * 0.475 }
    ctx.beginPath(); ctx.roundRect(scR.x, scR.y, scR.w, scR.h, 6)
    ctx.fillStyle = '#3B434A'; ctx.fill()
    ctx.strokeStyle = '#262C31'; ctx.lineWidth = 1.2; ctx.stroke()
    for (const [cx2, cy2] of [[scR.x + 10, scR.y + 10], [scR.x + scR.w - 10, scR.y + 10], [scR.x + 10, scR.y + scR.h - 10], [scR.x + scR.w - 10, scR.y + scR.h - 10]]) {
      ctx.beginPath(); ctx.arc(cx2, cy2, 4, 0, Math.PI * 2); ctx.fillStyle = '#6E7A81'; ctx.fill()
      ctx.strokeStyle = 'rgba(230,238,241,0.5)'; ctx.lineWidth = 1; ctx.stroke()
      ctx.beginPath(); ctx.moveTo(cx2 - 2, cy2); ctx.lineTo(cx2 + 2, cy2); ctx.stroke()
    }
    const scr = {
      cx: scR.x + scR.w / 2, cy: scR.y + scR.h / 2,
      rx: scR.w / 2 - 8, ry: scR.h / 2 - 8,
    }
    drawScreenFace(ctx, scr, dy, model, tSec, { small: true, shape: 'square' })

    // ── 右侧竖排：灰度 / 聚焦 / 辅助聚焦 + 电源灯 ──
    const kx = px + pw * 0.845
    const kr = pw * 0.040
    const colKeys = [['bright', '灰度'], ['focus', '聚焦'], ['aux', '辅助']]
    colKeys.forEach(([k, lb], i) => {
      const ky = py + ph * (0.085 + i * 0.082)
      const cfg = KNOBS[k]
      drawKnob(ctx, kx, ky, kr, (dy[k] - cfg.min) / (cfg.max - cfg.min), lb, hlOf(k),
        (r) => { dy[k] = cfg.min + r * (cfg.max - cfg.min) }, { small: true, key: k })
    })
    // 电源指示灯 + 开关
    const py2 = py + ph * 0.325
    ctx.beginPath(); ctx.arc(kx - 12, py2, 4.6, 0, Math.PI * 2)
    ctx.fillStyle = dy.power ? '#E24A3B' : '#8B9AA2'; ctx.fill()
    ctx.beginPath(); ctx.arc(kx + 2, py2, 3.4, 0, Math.PI * 2)
    ctx.fillStyle = dy.power ? '#F5C544' : '#9FAEB6'; ctx.fill()
    setFont(ctx, 8, 'bold'); ctx.fillStyle = '#3F4F57'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    ctx.fillText('开', kx + 10, py2)

    // 电源按钮（屏右侧竖列下方，紧挨指示灯）
    const pwW = pw * 0.20, pwH = 24
    const pwX = kx - pwW / 2, pwY = py + ph * 0.395
    ctx.beginPath(); ctx.roundRect(pwX, pwY, pwW, pwH, 7)
    ctx.fillStyle = dy.power ? '#2E7D6B' : '#DCE6E9'; ctx.fill()
    ctx.strokeStyle = dy.power ? '#1F6053' : '#B5C4C9'; ctx.lineWidth = 1; ctx.stroke()
    setFont(ctx, 9, 'bold'); ctx.fillStyle = dy.power ? '#fff' : '#5D6E77'
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText(dy.power ? '电源 开' : '电源 关', pwX + pwW / 2, pwY + pwH / 2)
    pushArea({
      n: 'scopePower', x: pwX, y: pwY, w: pwW, h: pwH,
      onClick: () => {
        dy.power = !dy.power
        if (dy.power) { dy.warm = 0; say('电源接通，预热约 1 秒后屏上出现亮点') } else { dy.warm = 0; say('电源关闭') }
      },
    })

    // ── 中部：↑↓ / Y 增益 / X 增益 / ←→ ──
    const midY = py + ph * 0.595
    const mR = pw * 0.042
    const midKeys = [['yPos', '垂直位移'], ['yGain', 'Y 增益'], ['xGain', 'X 增益'], ['xPos', '水平位移']]
    midKeys.forEach(([k, lb], i) => {
      const cfg = KNOBS[k]
      const mx2 = px + pw * [0.13, 0.395, 0.585, 0.865][i]
      const text = k === 'yGain' || k === 'xGain' ? lb + ' ' + cfg.fmt(dy[k]) : lb
      drawKnob(ctx, mx2, midY, mR, (dy[k] - cfg.min) / (cfg.max - cfg.min), text, hlOf(k),
        (r) => { dy[k] = cfg.min + r * (cfg.max - cfg.min) }, { key: k, place: 'top' })
    })

    // ── 下部：衰减 / 扫描微调 / 扫描范围 ──
    const bigY = py + ph * 0.755
    const bigR = pw * 0.098
    drawRotary(ctx, px + pw * 0.235, bigY, bigR, dy.atten, ATTEN_LABELS, '衰减', hlOf('atten'),
      () => { dy.atten = (dy.atten + 1) % ATTEN_LABELS.length; say(dy.atten === 4 ? '衰减旋到 ∿：接入机内 50 Hz 正弦' : `衰减 ×${ATTEN_LABELS[dy.atten]}（外部 Y 输入）`) })

    const fR = pw * 0.040
    const fCfg = KNOBS.fine
    drawKnob(ctx, px + pw * 0.545, py + ph * 0.725, fR, (dy.fine - fCfg.min) / (fCfg.max - fCfg.min), '扫描微调', hlOf('fine'),
      (r) => { dy.fine = fCfg.min + r * (fCfg.max - fCfg.min) }, { small: true, key: 'fine' })

    drawRotary(ctx, px + pw * 0.815, bigY, bigR, dy.scan, SCAN_LABELS, '扫描范围', hlOf('scan'),
      () => { dy.scan = (dy.scan + 1) % SCAN_LABELS.length; say(`扫描范围 ${SCAN_LABELS[dy.scan]}${dy.scan === 5 ? '（外 X：X 用外部输入）' : ' Hz'}`) })

    // ── 底部：DC·AC·Y 输入 / X 输入·同步 ──
    const botY = py + ph * 0.885
    setFont(ctx, 8.6, 'bold'); ctx.fillStyle = '#3F4F57'
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'
    ctx.fillText('DC', px + pw * 0.098, botY - 8)
    ctx.fillText('AC', px + pw * 0.182, botY - 8)
    drawPlateSwitch(ctx, px + pw * 0.055, botY, pw * 0.17, 14, ['DC', 'AC'], dy.acdc === 'DC' ? 0 : 1, hlOf('acdc'),
      () => { dy.acdc = dy.acdc === 'DC' ? 'AC' : 'DC'; say(dy.acdc === 'AC' ? 'AC 耦合：去掉信号里的直流分量' : 'DC 耦合：直通，含直流分量') }, false)
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'
    ctx.fillText('Y 输入', px + pw * 0.35, botY - 8)
    drawBNC(ctx, px + pw * 0.35, botY + 9, pw * 0.027, '')

    setFont(ctx, 8.4, 'bold'); ctx.fillStyle = '#3F4F57'
    ctx.textAlign = 'left'; ctx.textBaseline = 'bottom'
    ctx.fillText('X 输入', px + pw * 0.675, botY - 8)
    drawBNC(ctx, px + pw * 0.675, botY + 9, pw * 0.027, 'X')
    drawPlateSwitch(ctx, px + pw * 0.755, botY, pw * 0.185, 14, ['+', '−'], dy.sync ? 1 : 0, hlOf('sync'),
      () => { dy.sync = dy.sync ? 0 : 1; say(dy.sync ? '同步：负半周起扫' : '同步：正半周起扫') })
    setFont(ctx, 7.6, 'bold'); ctx.fillStyle = '#3F4F57'
    ctx.textAlign = 'center'; ctx.textBaseline = 'top'
    ctx.fillText('同步', px + pw * 0.845, botY + 28)

    setFont(ctx, 8, 'bold'); ctx.fillStyle = 'rgba(70,90,100,0.65)'
    ctx.textAlign = 'right'; ctx.textBaseline = 'bottom'
    ctx.fillText('示波器', px + pw * 0.965, py + ph * 0.995)

    // ── 右侧放大屏 ──
    const gx0 = px + pw + 22
    const bxW = Math.min(300, A.stage.w * 0.20)
    const bx = A.stage.x + A.stage.w - bxW - 14
    const g = {
      cx: (gx0 + bx - 16) / 2,
      cy: A.stage.y + A.stage.h * 0.42,
      r: clamp(Math.min((bx - 16 - gx0) / 2 - 6, A.stage.h * 0.31), 90, 460),
    }
    ctx.beginPath(); ctx.arc(g.cx, g.cy, g.r + 15, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(232,238,240,0.6)'; ctx.fill()
    drawScreenFace(ctx, g, dy, model, tSec, {})

    const ry = g.cy + g.r + 20
    const stateText = !dy.power ? '未开机：先合电源，预热后屏上出现亮点'
      : model.noSeq ? '扫描范围在「外X」：X 无外部输入，屏上只见亮点'
        : !model.internal ? `衰减 ×${ATTEN_LABELS[dy.atten]}：没有 Y 信号，屏上只见亮点`
          : model.stable ? `波形稳定：扫描 ${model.fScan.toFixed(1)} Hz = 信号 50 Hz ÷ ${model.n.toFixed(0)}`
            : `波形在滚动：扫描 ${model.fScan.toFixed(1)} Hz 与 50 Hz 不成整数比`
    setFont(ctx, 10.4, 'bold')
    ctx.fillStyle = dy.power && model.internal && model.stable && !model.noSeq ? '#1F8A70' : C.sub
    ctx.textAlign = 'center'; ctx.textBaseline = 'top'
    ctx.fillText(stateText, g.cx, ry)
    setFont(ctx, 9); ctx.fillStyle = C.sub
    ctx.fillText('Y 轴＝电压（Y 偏转板）　X 轴＝时间（锯齿扫描）　一格同时是电压与时间刻度', g.cx, ry + 17)

    // ── 气泡操作指南 ──
    drawBubbleGuide(ctx, { x: bx, y: A.stage.y + 6, w: bxW, h: A.stage.h - 16 }, dy, model, cur)
  }









  // ══════════════════════════════════════════════════════════
  //  Tab3：示波器原理（偏转量 ∝ 电压 → 光点位置表示电压；X 锯齿 = 时间轴）
  // ══════════════════════════════════════════════════════════
  /** U_Y(t)：正弦；U_X(t)：锯齿（扫描）或正弦（利萨茹） */
  function princVolt(t, n, xMode) {
    const uy = Math.sin(2 * Math.PI * n * t)
    const ux = xMode === 'sin' ? Math.sin(2 * Math.PI * t) : 2 * t - 1
    return { uy, ux }
  }

  /** 小面板卡 */
  function drawPanelCard(ctx, x, y, w, h, title) {
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 10)
    ctx.fillStyle = '#FFFFFF'; ctx.fill()
    ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke()
    if (title) {
      setFont(ctx, 11.2, 'bold'); ctx.fillStyle = C.tealDark
      ctx.textAlign = 'left'; ctx.textBaseline = 'top'
      ctx.fillText(title, x + 12, y + 10)
    }
  }

  /** U–t 小图：画一条 u(t) 曲线 + 当前时刻竖线 */
  function drawVoltChart(ctx, box, kind, n, xMode, tCur, color) {
    const px0 = box.x + 40, px1 = box.x + box.w - 16
    const py0 = box.y + 30, py1 = box.y + box.h - 30
    const yMid = (py0 + py1) / 2
    const amp = (py1 - py0) / 2 - 6
    // 坐标轴
    ctx.strokeStyle = 'rgba(90,110,120,0.55)'; ctx.lineWidth = 1
    ctx.beginPath(); ctx.moveTo(px0 - 6, yMid); ctx.lineTo(px1, yMid); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(px0, py0 - 4); ctx.lineTo(px0, py1 + 4); ctx.stroke()
    setFont(ctx, 8.6, 'bold'); ctx.fillStyle = '#5D7079'
    ctx.textAlign = 'left'; ctx.textBaseline = 'bottom'
    ctx.fillText(kind === 'y' ? 'U_Y' : 'U_X', box.x + 10, py0 + 4)
    setFont(ctx, 8.4); ctx.fillStyle = '#93A5AD'
    ctx.textAlign = 'left'; ctx.textBaseline = 'top'
    ctx.fillText('O', px0 - 12, yMid + 2)
    ctx.textAlign = 'right'; ctx.textBaseline = 'top'
    ctx.fillText('t', px1, yMid + 3)
    // ±U 刻度
    ctx.save()
    ctx.strokeStyle = 'rgba(90,110,120,0.32)'; ctx.lineWidth = 1
    ctx.setLineDash([3, 4])
    ctx.beginPath(); ctx.moveTo(px0, yMid - amp); ctx.lineTo(px1, yMid - amp); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(px0, yMid + amp); ctx.lineTo(px1, yMid + amp); ctx.stroke()
    ctx.restore()
    setFont(ctx, 8, 'normal'); ctx.fillStyle = '#A6B6BE'
    ctx.textAlign = 'right'; ctx.textBaseline = 'bottom'
    ctx.fillText('+U', px1 - 2, yMid - amp + 2)
    ctx.textBaseline = 'top'
    ctx.fillText('−U', px1 - 2, yMid + amp - 2)

    // 曲线
    const val = (u) => {
      if (kind === 'y') return Math.sin(2 * Math.PI * n * u)
      return xMode === 'sin' ? Math.sin(2 * Math.PI * u) : 2 * u - 1
    }
    ctx.beginPath()
    for (let i = 0; i <= 160; i++) {
      const u = i / 160
      const xx = px0 + u * (px1 - px0)
      const yy = yMid - val(u) * amp
      if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy)
    }
    ctx.strokeStyle = color; ctx.lineWidth = 1.8; ctx.lineJoin = 'round'; ctx.stroke()

    // 当前时刻
    if (tCur != null) {
      const xx = px0 + tCur * (px1 - px0)
      ctx.save()
      ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(80,100,110,0.55)'; ctx.lineWidth = 1
      ctx.beginPath(); ctx.moveTo(xx, py0 - 6); ctx.lineTo(xx, py1 + 6); ctx.stroke()
      ctx.restore()
      const yy = yMid - val(tCur) * amp
      ctx.beginPath(); ctx.arc(xx, yy, 3.6, 0, Math.PI * 2)
      ctx.fillStyle = color; ctx.fill()
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.stroke()
    }
  }

  /** 正视荧光屏（带 +X/−X/+Y/−Y 电极标注） */
  function drawPrincScreen(ctx, g, n, xMode, tCur) {
    const { cx, cy, r } = g
    // 玻璃
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2)
    const gg = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.05, cx, cy, r)
    gg.addColorStop(0, '#3F6B4C'); gg.addColorStop(0.68, '#22402C'); gg.addColorStop(1, '#132018')
    ctx.fillStyle = gg; ctx.fill()
    ctx.save()
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip()
    // 网格
    ctx.strokeStyle = 'rgba(150,225,175,0.16)'; ctx.lineWidth = 1
    for (let i = 1; i < 8; i++) {
      const tt = -1 + (2 * i) / 8
      ctx.beginPath(); ctx.moveTo(cx + tt * r, cy - r); ctx.lineTo(cx + tt * r, cy + r); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(cx - r, cy + tt * r); ctx.lineTo(cx + r, cy + tt * r); ctx.stroke()
    }
    ctx.strokeStyle = 'rgba(180,240,200,0.4)'
    ctx.beginPath(); ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r); ctx.stroke()

    // 轨迹（0 → 当前）
    if (tCur > 0.002) {
      ctx.beginPath()
      const N = 160
      for (let i = 0; i <= N; i++) {
        const u = (i / N) * tCur
        const { uy, ux } = princVolt(u, n, xMode)
        const xx = cx + ux * r * 0.82
        const yy = cy - uy * r * 0.8
        if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy)
      }
      ctx.strokeStyle = 'rgba(224,255,130,0.95)'
      ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
      ctx.shadowColor = 'rgba(220,255,120,0.75)'; ctx.shadowBlur = 12
      ctx.stroke()
    }
    // 光点
    const cur = princVolt(tCur, n, xMode)
    const px2 = cx + cur.ux * r * 0.82
    const py2 = cy - cur.uy * r * 0.8
    const sp = ctx.createRadialGradient(px2, py2, 0.5, px2, py2, 14)
    sp.addColorStop(0, 'rgba(240,255,190,1)')
    sp.addColorStop(0.4, 'rgba(215,255,130,0.7)')
    sp.addColorStop(1, 'rgba(190,255,110,0)')
    ctx.fillStyle = sp
    ctx.beginPath(); ctx.arc(px2, py2, 14, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.arc(px2, py2, 2.6, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(250,255,220,1)'; ctx.fill()
    ctx.restore()

    // 玻璃边
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(120,145,132,0.8)'; ctx.lineWidth = 3; ctx.stroke()
    const bez = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r)
    bez.addColorStop(0, 'rgba(226,238,241,0.9)'); bez.addColorStop(0.5, 'rgba(146,164,171,0.9)'); bez.addColorStop(1, 'rgba(226,238,241,0.9)')
    ctx.strokeStyle = bez; ctx.lineWidth = 6
    ctx.beginPath(); ctx.arc(cx, cy, r + 4, 0, Math.PI * 2); ctx.stroke()

    // 电极标注
    setFont(ctx, 9.4, 'bold'); ctx.fillStyle = '#4A5A63'
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText('+X', cx + r + 25, cy)
    ctx.fillText('−X', cx - r - 25, cy)
    ctx.fillText('+Y', cx, cy - r - 22)
    ctx.fillText('−Y', cx, cy + r + 22)
    for (const [dx2, dy2] of [[1, 0], [-1, 0], [0, -1], [0, 1]]) {
      ctx.beginPath()
      ctx.arc(cx + dx2 * (r + 10), cy + dy2 * (r + 10), 4, 0, Math.PI * 2)
      ctx.fillStyle = '#9FB0B8'; ctx.fill()
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1; ctx.stroke()
    }
  }

  /** Tab3 主体 */
  /** Tab3 主体 */
  function drawPrinciple(ctx, A) {
    const s = S.current
    const t = s.p3
    const n = s.princN
    const xMode = s.princX
    const st = A.stage

    const ax = st.x + 16, ay = st.y + 12
    const aw = st.w * 0.30
    const ah = st.h * 0.925
    const bx = ax + aw + 16, bw = st.w * 0.275
    const bh = (st.h * 0.925 - 14) / 2
    const gx = bx + bw + 16
    const gw = st.x + st.w - 14 - gx

    // ── 区 A：示波管结构 ──
    drawPanelCard(ctx, ax, ay, aw, ah, '① 示波管里发生了什么')
    const tubeL = ax + 26, tubeR = ax + aw - 26
    const yMid = ay + ah * 0.285
    const plateH = ah * 0.075
    const gunW = 24
    const accA = tubeL + aw * 0.155, accB = tubeL + aw * 0.225
    const ypA = tubeL + aw * 0.335, ypB = ypA + aw * 0.175
    const xpA = tubeL + aw * 0.60, xpB = xpA + aw * 0.055
    const scrX = tubeR - 6

    // 轴线
    ctx.save()
    ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(120,140,150,0.45)'; ctx.lineWidth = 1
    ctx.beginPath(); ctx.moveTo(tubeL, yMid); ctx.lineTo(scrX, yMid); ctx.stroke()
    ctx.restore()

    // 电子枪
    ctx.beginPath(); ctx.roundRect(tubeL + 2, yMid - 10, gunW, 20, 4)
    ctx.fillStyle = '#B9C7CE'; ctx.fill(); ctx.strokeStyle = '#7C8C95'; ctx.lineWidth = 1; ctx.stroke()
    ctx.beginPath(); ctx.arc(tubeL + 7, yMid, 3, 0, Math.PI * 2)
    ctx.fillStyle = '#E8A33D'; ctx.fill()
    setFont(ctx, 9, 'bold'); ctx.fillStyle = '#4A5A63'
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'
    ctx.fillText('电子枪', tubeL + 13, yMid - 14)

    // 加速极板 A / B
    for (const [xx, lb] of [[accA, 'A'], [accB, 'B']]) {
      ctx.beginPath(); ctx.moveTo(xx, yMid - 28); ctx.lineTo(xx, yMid - 9); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(xx, yMid + 9); ctx.lineTo(xx, yMid + 28); ctx.stroke()
      ctx.strokeStyle = '#2C6FAF'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.stroke()
      setFont(ctx, 8.8, 'bold'); ctx.fillStyle = '#2C6FAF'; ctx.textAlign = 'center'; ctx.textBaseline = 'top'
      ctx.fillText(lb, xx, yMid + 31)
    }
    setFont(ctx, 8.6); ctx.fillStyle = '#5D7079'; ctx.textAlign = 'center'; ctx.textBaseline = 'top'
    ctx.fillText('加速极板 U₀', (accA + accB) / 2, yMid + 46)

    // Y 偏转板（上下两片）
    ctx.fillStyle = '#C9D5DA'; ctx.strokeStyle = '#7C8C95'; ctx.lineWidth = 1
    ctx.beginPath(); ctx.roundRect(ypA, yMid - plateH, ypB - ypA, 7, 3); ctx.fill(); ctx.stroke()
    ctx.beginPath(); ctx.roundRect(ypA, yMid + plateH - 7, ypB - ypA, 7, 3); ctx.fill(); ctx.stroke()
    setFont(ctx, 9, 'bold'); ctx.fillStyle = '#C62828'
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'
    ctx.fillText('+Y', (ypA + ypB) / 2, yMid - plateH - 4)
    ctx.textBaseline = 'top'
    ctx.fillText('−Y', (ypA + ypB) / 2, yMid + plateH + 4)
    setFont(ctx, 8.6); ctx.fillStyle = '#5D7079'
    ctx.fillText('Y 偏转板', (ypA + ypB) / 2, yMid + plateH + 20)

    // X 偏转板（垂直于纸面的左右两片，剖面画成上下两片短板）
    const xGap = plateH * 1.55
    for (const sg of [-1, 1]) {
      ctx.beginPath()
      ctx.roundRect(xpA, yMid + sg * xGap - 3.5, xpB - xpA + 14, 7, 3)
      ctx.fillStyle = '#C9D5DA'; ctx.fill()
      ctx.strokeStyle = '#7C8C95'; ctx.lineWidth = 1; ctx.stroke()
    }
    setFont(ctx, 8.4, 'bold'); ctx.fillStyle = '#1F8A70'
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'
    ctx.fillText('+X', (xpA + xpB) / 2 + 7, yMid - xGap - 6)
    ctx.textBaseline = 'top'
    ctx.fillText('−X', (xpA + xpB) / 2 + 7, yMid + xGap + 6)
    setFont(ctx, 8.6); ctx.fillStyle = '#5D7079'
    ctx.fillText('X 偏转板（⊥纸面）', (xpA + xpB) / 2 + 7, yMid + xGap + 22)

    // 荧光屏（侧视）
    const scrH = ah * 0.42
    ctx.beginPath(); ctx.roundRect(scrX - 5, yMid - scrH / 2, 10, scrH, 3)
    ctx.fillStyle = '#2E4A36'; ctx.fill(); ctx.strokeStyle = '#7C8C95'; ctx.lineWidth = 1; ctx.stroke()
    const hitY = yMid + Math.max(-plateH * 1.35, Math.min(plateH * 1.35, -princVolt(t, n, xMode).uy * plateH * 1.15))
    ctx.beginPath(); ctx.arc(scrX - 1, hitY, 4.4, 0, Math.PI * 2)
    ctx.fillStyle = '#DCFF7E'; ctx.fill()
    setFont(ctx, 8.8, 'bold'); ctx.fillStyle = '#2E7D6B'; ctx.textAlign = 'center'; ctx.textBaseline = 'top'
    ctx.fillText('荧光屏', scrX - 1, yMid + scrH / 2 + 6)

    // 电子轨迹
    const yAtY = hitY
    ctx.beginPath()
    ctx.moveTo(tubeL + 2 + gunW, yMid)
    ctx.lineTo(accA, yMid)
    ctx.lineTo(accB, yMid)
    ctx.lineTo(ypA, yMid)
    ctx.quadraticCurveTo((ypA + ypB) / 2, yMid + (yAtY - yMid) * 0.28, ypB, yAtY)
    ctx.lineTo(scrX - 5, yAtY)
    ctx.strokeStyle = 'rgba(31,138,112,0.85)'; ctx.lineWidth = 1.8; ctx.lineCap = 'round'
    ctx.stroke()

    // 公式区
    const fy = ay + ah * 0.625
    ctx.beginPath(); ctx.moveTo(ax + 18, fy - 14); ctx.lineTo(ax + aw - 18, fy - 14)
    ctx.strokeStyle = 'rgba(160,180,188,0.55)'; ctx.lineWidth = 1; ctx.stroke()
    setFont(ctx, 10.4, 'bold'); ctx.fillStyle = C.ink
    ctx.textAlign = 'left'; ctx.textBaseline = 'top'
    ctx.fillText('板内类平抛：y = ½at²', ax + 18, fy)
    ctx.fillStyle = C.sub
    setFont(ctx, 9.8, 'normal')
    ctx.fillText('水平匀速 t = L / v₀ 不变 → y ∝ a', ax + 18, fy + 21)
    setFont(ctx, 10, 'bold'); ctx.fillStyle = C.tealDark
    ctx.fillText('a = qU / (md)　→　y ∝ U', ax + 18, fy + 42)
    ctx.fillText('出板后匀速直线 → 屏上 Y ∝ y ∝ U', ax + 18, fy + 63)

    // 三条原理链
    const ly = ay + ah * 0.805
    ctx.beginPath(); ctx.moveTo(ax + 18, ly - 14); ctx.lineTo(ax + aw - 18, ly - 14)
    ctx.strokeStyle = 'rgba(160,180,188,0.55)'; ctx.lineWidth = 1; ctx.stroke()
    const lines = [
      ['Y 板加电压', '亮点上下移动：位置 = 电压大小'],
      ['X 板加锯齿', '亮点匀速横扫：横轴变成时间'],
      ['两者叠加', '屏上画出 U–t 曲线，即波形'],
    ]
    lines.forEach(([k, v], i) => {
      const yy = ly + i * 26
      ctx.beginPath(); ctx.arc(ax + 26, yy + 6, 3.2, 0, Math.PI * 2)
      ctx.fillStyle = C.teal; ctx.fill()
      setFont(ctx, 9.8, 'bold'); ctx.fillStyle = C.ink
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
      ctx.fillText(k, ax + 38, yy + 6)
      const kw = ctx.measureText(k).width
      setFont(ctx, 9.2, 'normal'); ctx.fillStyle = C.sub
      ctx.fillText(v, ax + 38 + kw + 8, yy + 6)
    })

    // ── 区 B：U_Y 与 U_X ──
    drawPanelCard(ctx, bx, ay, bw, bh, '② Y 板上加待测电压（正弦）')
    drawVoltChart(ctx, { x: bx + 4, y: ay + 24, w: bw - 8, h: bh - 34 }, 'y', n, xMode, t, '#C62828')
    setFont(ctx, 8.8); ctx.fillStyle = '#8A6A6A'; ctx.textAlign = 'right'; ctx.textBaseline = 'top'
    ctx.fillText('电压往复 → 光点上下往复', bx + bw - 12, ay + bh - 18)

    const by2 = ay + bh + 14
    drawPanelCard(ctx, bx, by2, bw, bh, xMode === 'sin' ? '③ X 板也加正弦（利萨茹）' : '③ X 板加锯齿扫描电压')
    drawVoltChart(ctx, { x: bx + 4, y: by2 + 24, w: bw - 8, h: bh - 34 }, 'x', n, xMode, t, '#1F8A70')
    setFont(ctx, 8.8); ctx.fillStyle = '#3F6B5E'; ctx.textAlign = 'right'; ctx.textBaseline = 'top'
    ctx.fillText(xMode === 'sin' ? '两个正弦合成 → 利萨茹图形' : '电压匀速上升 → 光点匀速右移', bx + bw - 12, by2 + bh - 18)

    // ── 区 C：荧光屏 ──
    const r = Math.min(gw * 0.395, st.h * 0.375)
    const g = { cx: gx + gw / 2, cy: ay + r + 30, r }
    drawPrincScreen(ctx, g, n, xMode, t)

    const capY = g.cy + r + 36
    setFont(ctx, 11.4, 'bold'); ctx.fillStyle = C.tealDark
    ctx.textAlign = 'center'; ctx.textBaseline = 'top'
    const cap = xMode === 'sin'
      ? `X 也加正弦：屏上出现利萨茹图形（Y:X = ${n}:1）`
      : `扫描周期 = 信号周期 × ${n}　→　屏上 ${n} 个完整正弦`
    ctx.fillText(cap, g.cx, capY)
    setFont(ctx, 9.6); ctx.fillStyle = C.sub
    ctx.fillText('横向位移代表时间，纵向位移代表电压', g.cx, capY + 20)

    // 控件：每屏周期数 + X 输入类型
    const btnY = capY + 46
    const bw1 = 36
    let bx2 = g.cx - (3 * (bw1 + 6) + 132) / 2
    setFont(ctx, 9.6, 'bold'); ctx.fillStyle = '#4A5A63'
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    ctx.fillText('每屏周期数', bx2, btnY + 13)
    bx2 += 68
    ;[1, 2, 3].forEach((k) => {
      const on = n === k
      ctx.beginPath(); ctx.roundRect(bx2, btnY, bw1, 26, 7)
      ctx.fillStyle = on ? C.teal : '#FFFFFF'; ctx.fill()
      ctx.strokeStyle = on ? C.tealDark : '#D6E0E4'; ctx.lineWidth = 1; ctx.stroke()
      setFont(ctx, 10.4, 'bold'); ctx.fillStyle = on ? '#fff' : '#5D7079'
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(String(k), bx2 + bw1 / 2, btnY + 13)
      pushArea({ n: `princN:${k}`, x: bx2, y: btnY, w: bw1, h: 26, onClick: () => { s.princN = k; say(`扫描周期 = 信号周期 × ${k}`) } })
      bx2 += bw1 + 6
    })
    bx2 += 10
    ;[['saw', 'X 锯齿'], ['sin', 'X 正弦']].forEach(([k, lb]) => {
      const on = xMode === k
      const w2 = 58
      ctx.beginPath(); ctx.roundRect(bx2, btnY, w2, 26, 13)
      ctx.fillStyle = on ? '#2C6FAF' : '#FFFFFF'; ctx.fill()
      ctx.strokeStyle = on ? '#1B4F80' : '#D6E0E4'; ctx.lineWidth = 1; ctx.stroke()
      setFont(ctx, 9.8, 'bold'); ctx.fillStyle = on ? '#fff' : '#5D7079'
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(lb, bx2 + w2 / 2, btnY + 13)
      pushArea({
        n: `princX:${k}`, x: bx2, y: btnY, w: w2, h: 26,
        onClick: () => { s.princX = k; say(k === 'sin' ? 'X 也加正弦：出现利萨茹图形' : 'X 加锯齿：光点匀速扫描，时间被拉开') },
      })
      bx2 += w2 + 8
    })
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
    } else if (s.tab === 3) {
      drawPrinciple(ctx, A)
    } else {
      drawScope(ctx, A)
    }

    // Toast
    if (s.toast && Date.now() < s.toast.until) {
      setFont(ctx, 10.5, 'bold')
      const tw = ctx.measureText(s.toast.text).width + 28
      const x = (W - tw) / 2, y = A.stage.y + A.stage.h - (s.tab === 2 ? 64 : 34)
      ctx.beginPath(); ctx.roundRect(x, y, tw, 24, 12)
      ctx.fillStyle = 'rgba(24,40,48,0.92)'; ctx.fill()
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(s.toast.text, x + tw / 2, y + 12)
    }

    canvasRef.current._dbg = (() => {
      const dbg = { tab: s.tab, phase: s.phase, areas: canvasRef.current._clickAreas.map((a) => ({ n: a.n || '', x: Math.round(a.x), y: Math.round(a.y), w: Math.round(a.w), h: Math.round(a.h) })) }
      if (s.tab === 1) dbg.board = { step: s.step, particle: s.boardParticle, playing: s.boardPlaying }
      if (s.tab === 3) dbg.princ = { p3: Number(s.p3.toFixed(3)), n: s.princN, xMode: s.princX }
      if (s.tab === 2) {
        const md = scopeModel(s)
        dbg.scope = {
          power: s.power, warm: Number(s.warm.toFixed(2)),
          bright: s.bright, focus: s.focus, yPos: s.yPos, xPos: s.xPos,
          yGain: s.yGain, xGain: s.xGain, fine: s.fine,
          atten: s.atten, scan: s.scan, sync: s.sync,
          fScan: Number(md.fScan.toFixed(2)), n: Number(md.n.toFixed(3)),
          stable: md.stable, internal: md.internal, noSeq: md.noSeq,
        }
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
      // Tab2 示波器预热：开机后约 1.2 s 出光点
      if (S.current.power && S.current.warm < 1) S.current.warm = Math.min(1, S.current.warm + dt / 1.2)
      // Tab3 原理动画：一次扫描 4.2 s，循环
      if (S.current.tab === 3) S.current.p3 = (S.current.p3 + dt / 4.2) % 1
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
      if (a.drag === 'knob') { s.dragKnob = a; a.setY(y); return }
      if (a.onClick) { a.onClick(); return }
    }
  }
  function handleMove(e) {
    const s = S.current
    const { x, y } = getPos(e)
    if (s.dragSlider) s.dragSlider.setX(x)
    if (s.dragKnob) s.dragKnob.setY(y)
  }
  function handleUp() { S.current.dragSlider = null; S.current.dragKnob = null }

  const purposeText = S.current.tab === 1
    ? '电场综合题的两个基本模型：先加速（动能定理）、再偏转（类平抛分解），一张图看清 v₀、y、θ 三件事。'
    : S.current.tab === 3
      ? '一层层拆开机箱：为什么"屏上那一点"就等于"此刻的电压"？偏转量正比于电压，再把时间摊平成横轴，波形就画出来了。'
      : '示波器就是"带电粒子在电场中偏转"的仪器化：Y 偏转板加待测电压，X 偏转板加锯齿扫描，电子束在荧光屏上写出电压随时间变化的波形。'

  const desc = S.current.tab === 1
    ? '电子经加速电压 Uₐ 获得 v₀，垂直射入两块平行偏转板：板内类平抛，出板后沿出射方向匀速直线，打到荧光屏上。'
    : S.current.tab === 3
      ? '电子枪发射 → 加速极板加速 → 两对偏转板 → 荧光屏亮斑；Y 板电压决定纵向位置（Y ∝ U），X 板锯齿波让光点匀速横扫、把时间拉开成横轴；扫描周期是信号周期的 n 倍，屏上就有 n 个正弦波。'
      : '开机预热 → 灰度/聚焦把光点调亮调小 → 衰减旋到 ∿ 用机内 50 Hz 正弦 → 扫描范围 100 Hz → 微调「扫描微调」，让扫描频率与信号频率成整数倍，波形就停住；再用位移与增益观察变化。'

  return (
    <SceneShell
      title="带电粒子在电场中的偏转"
      tab={S.current.tab}
      onTabChange={(t) => { S.current.tab = t; S.current.phase = 0; setTab(t); forceUpdate((n) => n + 1) }}
      tab1Label="📈 分步演示"
      tab2Label="📺 示波器"
      tab3Label="🔬 示波器原理"
      onReset={reset}
      purpose={purposeText}
      desc={desc}
      conclusionOpen={conclusionOpen}
      onConclusionToggle={() => setConclusionOpen((o) => !o)}
      conclusion={{
        phenomenon: S.current.tab === 3
          ? '不加电压时屏上只有一个亮点；Y 板加正弦、X 板加锯齿，亮点就"走"出一条正弦曲线——曲线的横坐标是时间，纵坐标是电压。'
          : '扫描频率是信号频率的整数倍时波形停住，不成整数倍就滚动；衰减档越大波形越矮，Y 增益越大波形越高。',
        formula: S.current.tab === 3
          ? 'y = ½at²，t = L/v₀ 不变 → y ∝ a ∝ U → 屏上 Y ∝ U　·　X ∝ U扫描 ∝ t　·　T扫描 = n·T信号 → 屏上 n 个波形'
          : 'n = f信号 / f扫描 ∈ ℤ → 稳定　·　屏上 Y ∝ U_Y·(Y增益)/衰减　·　X ∝ 1/f扫描',
        summary: S.current.tab === 3
          ? '示波器的本质：把电压换成光点的位移（Y ∝ U），再用锯齿扫描把时间翻译成横向位移（X ∝ t），于是"电压随时间的变化"被原样画在了屏上。'
          : '示波器把"电压随时间变化"画成波形：Y 轴是待测电压（Y 偏转板），X 轴是时间（锯齿扫描），屏上每格同时代表电压与时间。',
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













