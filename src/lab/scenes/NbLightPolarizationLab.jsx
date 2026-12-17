import { useRef } from 'react'
import { useCompactUI } from '../utils/compactUI'
import { chip } from './brownianRig'
import {
  LAB, malusI, meterPct, snapTheta, transmitDir, thetaRecorded,
  canRecordPol, recordPolRow, polDone, POL_CONCLUSION, POL_SHORT,
} from './lightPolarizationModel'
import {
  FONT, BS, drawTag, drawReadTag, drawOutlinedText, drawBeam,
  useNbCanvas, usePortrait, PartThumb,
} from './nbOpticsKit'
import { drawNbBackdrop } from './nbOpticsRealKit'

/**
 * NbLightPolarizationLab — 光的偏振 · Tab2「自己动手」：用起偏器 + 检偏器验证马吕斯定律
 * 左实验场景（720×480 俯视，1 cm = 20 px）+ 右器材台。
 *
 * 器材（按序装配）：白光 LED 光源（长 14 cm，带按钮开关）→ 起偏器 P（透振方向竖直固定）→
 *   检偏器 A（绕光轴旋转，刻度盘 0°~90°，5° 一档）→ 光强计（相对光强读数，过 P 后的 I₁ 记为 100%）。
 * 阶段 build → explore → done：build 按序装 4 件（乱序拦截 + ghost 虚位）；
 *   explore `.pol-switch`（或画布上光源红色按钮）开关光源；拖检偏器 A 圆盘旋转 θ；光强计读数 I = 100·cos²θ %；
 *   `.pol-record` 在 3 个不同 θ 各记录一组 (θ, cos²θ, I/I₁) → done 出结论。
 */

const NAVY = '#1565C0'
const AMBER = '#B45309'
const GREEN = '#2E7D32'

const PART_ORDER = ['lamp', 'pol', 'ana', 'meter']
const PARTS = [
  { key: 'lamp', name: '白光光源', tip: '白光 LED 光源（长 14 cm，带按钮开关）：发出自然光，各方向光振动均匀分布' },
  { key: 'pol', name: '起偏器 P', tip: '起偏器 P：透振方向竖直固定，自然光通过后变成竖直振动的线偏振光（光强减半 I₁ = I₀/2）' },
  { key: 'ana', name: '检偏器 A', tip: '检偏器 A：透振方向可绕光轴旋转（0°~90°），只有沿透振方向的分量能通过，I = I₁cos²θ' },
  { key: 'meter', name: '光强计', tip: '光强计：显示相对光强 I/I₁（%），过起偏器后的光强记为 100%' },
]
const PART_NAME = Object.fromEntries(PARTS.map(p => [p.key, p.name]))
const INIT_MSG = '先把器材按顺序放到左边光具座上（白光光源 → 起偏器 P → 检偏器 A → 光强计）。'

const instCount = s => PART_ORDER.reduce((n, k) => n + (s.installed[k] ? 1 : 0), 0)

const AX = LAB.axisY
const KNOB = { x: LAB.lamp.knobX, y: LAB.lamp.knobY }
const KNOB_R = LAB.lamp.knobR
const AXIS_X = (LAB.polX + LAB.anaX) / 2 /* 两盘中间：光束上竖直振动符号位置 */

/* ================= 绘图小工具 ================= */

function outlined(ctx, text, x, y, color, fs = 9.6) {
  drawOutlinedText(ctx, text, x, y, color, { fs, lw: 3, stroke: 'rgba(6,10,14,0.88)' })
}

function doubleArrow(ctx, x, y, dx, dy, half, color, lw = 2.4, head = 5) {
  if (half < 2.4) return
  ctx.save()
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = lw; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(x - dx * half, y - dy * half); ctx.lineTo(x + dx * half, y + dy * half); ctx.stroke()
  const nx = -dy, ny = dx
  for (const s of [1, -1]) {
    const px = x + s * dx * half, py = y + s * dy * half
    ctx.beginPath()
    ctx.moveTo(px, py)
    ctx.lineTo(px - s * dx * (head + 0.5) + nx * head * 0.62, py - s * dy * (head + 0.5) + ny * head * 0.62)
    ctx.lineTo(px - s * dx * (head + 0.5) - nx * head * 0.62, py - s * dy * (head + 0.5) - ny * head * 0.62)
    ctx.closePath(); ctx.fill()
  }
  ctx.restore()
}

function drawRail(ctx) {
  const L = -318, R = 318, top = LAB.railTop, bot = LAB.railBottom
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.5)'
  ctx.beginPath(); ctx.roundRect(L + 3, top + 5, R - L, bot - top, 6); ctx.fill()
  const g = ctx.createLinearGradient(0, top, 0, bot)
  g.addColorStop(0, '#E7EEF3'); g.addColorStop(0.3, '#BECBD4'); g.addColorStop(0.55, '#DDE7EC'); g.addColorStop(1, '#8695A1')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.roundRect(L, top, R - L, bot - top, 6); ctx.fill()
  ctx.strokeStyle = '#7A8B97'; ctx.lineWidth = 1.4; ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.6
  ctx.beginPath(); ctx.moveTo(L + 8, top + 2.2); ctx.lineTo(R - 8, top + 2.2); ctx.stroke()
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  for (let k = -30; k <= 30; k++) {
    const x = LAB.polX + k * 10
    if (x < L + 6 || x > R - 6) continue
    const major = k % 5 === 0
    ctx.strokeStyle = major ? 'rgba(38,50,56,0.88)' : 'rgba(84,110,122,0.7)'
    ctx.lineWidth = major ? 1.3 : 0.9
    ctx.beginPath(); ctx.moveTo(x, top + 2); ctx.lineTo(x, top + (major ? 11 : 6)); ctx.stroke()
  }
  ctx.font = `700 7.4px ${FONT}`; ctx.fillStyle = '#607D8B'
  ctx.fillText('光具座', L + 26, top + 20)
  ctx.restore()
}

function drawPost(ctx, x, topY) {
  ctx.save()
  const g = ctx.createLinearGradient(x - 9, 0, x + 9, 0)
  g.addColorStop(0, '#CFD8DC'); g.addColorStop(0.5, '#90A4AE'); g.addColorStop(1, '#607D8B')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.roundRect(x - 8, topY, 16, LAB.railTop - topY + 2, 3); ctx.fill()
  ctx.strokeStyle = '#455A64'; ctx.lineWidth = 1.1; ctx.stroke()
  ctx.fillStyle = '#78909C'
  ctx.beginPath(); ctx.roundRect(x - 16, LAB.railTop - 7, 32, 9, 3); ctx.fill()
  ctx.strokeStyle = '#455A64'; ctx.lineWidth = 1; ctx.stroke()
  ctx.restore()
}

/** 偏振片圆盘（正面：透明玻璃 + 透振方向栅线 + 双箭头；A 带刻度盘） */
function drawDiscLab(ctx, cx, cy, R, thetaDeg, scheme) {
  const th = (thetaDeg * Math.PI) / 180
  const dx = Math.sin(th), dy = -Math.cos(th)
  const nx = Math.cos(th), ny = Math.sin(th)
  const pal = scheme === 'P'
    ? { rim: '#1565C0', tint0: 'rgba(144,202,249,0.50)', tint1: 'rgba(66,165,245,0.22)', line: 'rgba(13,71,161,0.44)', arrow: '#0D47A1' }
    : { rim: '#2E7D32', tint0: 'rgba(165,214,167,0.52)', tint1: 'rgba(67,160,71,0.22)', line: 'rgba(27,94,32,0.44)', arrow: '#1B5E20' }
  ctx.save()
  /* 检偏器刻度盘（外圈） */
  if (scheme === 'A') {
    ctx.strokeStyle = '#607D8B'; ctx.lineWidth = 1.4
    for (let a = 0; a <= 90; a += 15) {
      const r = (a * Math.PI) / 180
      const ux = Math.sin(r), uy = -Math.cos(r)
      const r0 = R + 6, r1 = R + (a % 45 === 0 ? 12 : 9)
      ctx.beginPath(); ctx.moveTo(cx + ux * r0, cy + uy * r0); ctx.lineTo(cx + ux * r1, cy + uy * r1); ctx.stroke()
    }
    ctx.fillStyle = '#C9D8E2'; ctx.font = `800 7.4px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText('0°', cx, cy - R - 13)
    ctx.fillText('90°', cx + R + 15, cy + 13)
  }
  /* 金属外框 */
  ctx.beginPath(); ctx.arc(cx, cy, R + 4, 0, Math.PI * 2)
  ctx.fillStyle = '#E7ECEF'; ctx.fill()
  ctx.strokeStyle = '#90A4AE'; ctx.lineWidth = 1.8; ctx.stroke()
  /* 玻璃面 */
  const g = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.3, 2, cx, cy, R)
  g.addColorStop(0, pal.tint0); g.addColorStop(1, pal.tint1)
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2)
  ctx.fillStyle = g; ctx.fill()
  /* 透振方向栅线 */
  ctx.save()
  ctx.beginPath(); ctx.arc(cx, cy, R - 1, 0, Math.PI * 2); ctx.clip()
  ctx.strokeStyle = pal.line; ctx.lineWidth = 1.7
  for (let k = -6; k <= 6; k++) {
    const off = k * 8.8
    ctx.beginPath()
    ctx.moveTo(cx + nx * off - dx * R, cy + ny * off - dy * R)
    ctx.lineTo(cx + nx * off + dx * R, cy + ny * off + dy * R)
    ctx.stroke()
  }
  ctx.restore()
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2)
  ctx.strokeStyle = pal.rim; ctx.lineWidth = 2.2; ctx.stroke()
  /* 透振方向双箭头 */
  doubleArrow(ctx, cx, cy, dx, dy, R - 16, pal.arrow, 3.2, 6.2)
  /* A 的夹角弧 */
  if (scheme === 'A' && thetaDeg > 0.5) {
    ctx.strokeStyle = 'rgba(27,94,32,0.85)'; ctx.lineWidth = 2
    ctx.beginPath(); ctx.arc(cx, cy, 23, -Math.PI / 2, -Math.PI / 2 + th, false); ctx.stroke()
  }
  ctx.restore()
}

function drawLampLab(ctx, on, clock) {
  const cy = AX
  ctx.save()
  /* 机身 */
  ctx.fillStyle = 'rgba(20,30,40,0.16)'
  ctx.beginPath(); ctx.roundRect(-272, cy - 5, 132, 24, 7); ctx.fill()
  const g = ctx.createLinearGradient(0, cy - 11, 0, cy + 11)
  g.addColorStop(0, '#6B7A88'); g.addColorStop(0.4, '#3A4752'); g.addColorStop(1, '#1B242C')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.roundRect(-274, cy - 11, 122, 22, 6); ctx.fill()
  ctx.strokeStyle = '#121A21'; ctx.lineWidth = 1.3; ctx.stroke()
  /* 高光条 */
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 2
  ctx.beginPath(); ctx.moveTo(-264, cy - 6.6); ctx.lineTo(-162, cy - 6.6); ctx.stroke()
  /* 铭牌 */
  ctx.fillStyle = '#E9C34B'
  ctx.beginPath(); ctx.roundRect(-208, cy - 5, 28, 10, 2); ctx.fill()
  ctx.fillStyle = '#3A2F12'; ctx.font = `800 6.2px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.fillText('WHITE', -194, cy + 0.3)
  /* 出光筒 */
  const hg = ctx.createLinearGradient(0, cy - 9, 0, cy + 9)
  hg.addColorStop(0, '#F2F5F8'); hg.addColorStop(0.45, '#B2BCC5'); hg.addColorStop(1, '#5E6A74')
  ctx.fillStyle = hg
  ctx.beginPath(); ctx.roundRect(-154, cy - 9, 18, 18, 3); ctx.fill()
  ctx.strokeStyle = '#2E3A44'; ctx.lineWidth = 1; ctx.stroke()
  /* 出光口镜片 */
  ctx.beginPath(); ctx.arc(-137, cy, 5, 0, Math.PI * 2)
  ctx.fillStyle = on ? '#FFF8E1' : '#8A959E'; ctx.fill()
  ctx.strokeStyle = '#455A64'; ctx.lineWidth = 1; ctx.stroke()
  /* 光晕 */
  if (on) {
    const pulse = 0.82 + 0.18 * Math.abs(Math.sin(clock * 3))
    const ag = ctx.createRadialGradient(-134, cy, 0, -134, cy, 24)
    ag.addColorStop(0, `rgba(255,214,110,${0.85 * pulse})`)
    ag.addColorStop(0.45, 'rgba(255,200,80,0.32)')
    ag.addColorStop(1, 'rgba(255,200,80,0)')
    ctx.fillStyle = ag
    ctx.beginPath(); ctx.arc(-134, cy, 24, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#FFFFFF'
    ctx.beginPath(); ctx.arc(-136, cy, 2.4, 0, Math.PI * 2); ctx.fill()
  }
  /* 红色按钮开关 */
  if (on) {
    ctx.fillStyle = 'rgba(255,82,82,0.28)'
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
  ctx.restore()
  outlined(ctx, on ? '开关：开' : '点此开关', KNOB.x, KNOB.y + 25, on ? '#FF9A8A' : '#D8B676', 8.4)
  outlined(ctx, '白光光源', -170, 36, '#CFE0EC', 9.4)
}

function drawMeterLab(ctx, on, I) {
  const m = LAB.meter
  const cy = AX
  ctx.save()
  /* 投影 */
  ctx.fillStyle = 'rgba(20,34,46,0.14)'
  ctx.beginPath(); ctx.roundRect(m.left + 2, m.top + 4, m.w, m.h, 9); ctx.fill()
  /* 机身 */
  const g = ctx.createLinearGradient(0, m.top, 0, m.top + m.h)
  g.addColorStop(0, '#EEF2F5'); g.addColorStop(0.5, '#D3DBE1'); g.addColorStop(1, '#AEB9C2')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.roundRect(m.left, m.top, m.w, m.h, 9); ctx.fill()
  ctx.strokeStyle = '#607D8B'; ctx.lineWidth = 1.5; ctx.stroke()
  /* 探头与连接颈 */
  ctx.fillStyle = '#90A4AE'
  ctx.beginPath(); ctx.roundRect(m.probeX - 1, cy - 5, 10, 10, 2); ctx.fill()
  ctx.strokeStyle = '#455A64'; ctx.lineWidth = 1; ctx.stroke()
  const pg = ctx.createLinearGradient(0, cy - 11, 0, cy + 11)
  pg.addColorStop(0, '#ECEFF1'); pg.addColorStop(0.5, '#B0BEC5'); pg.addColorStop(1, '#78909C')
  ctx.fillStyle = pg
  ctx.beginPath(); ctx.arc(m.probeX, cy, 11, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = '#455A64'; ctx.lineWidth = 1.2; ctx.stroke()
  /* 感光窗 */
  const lit = on ? Math.min(1, I) : 0
  ctx.beginPath(); ctx.arc(m.probeX, cy, 6.6, 0, Math.PI * 2)
  ctx.fillStyle = `rgb(${Math.round(46 + 209 * lit)},${Math.round(54 + 176 * lit)},${Math.round(62 + 62 * lit)})`
  ctx.fill()
  ctx.strokeStyle = '#263238'; ctx.lineWidth = 1; ctx.stroke()
  if (on && I > 0.02) {
    const ag = ctx.createRadialGradient(m.probeX, cy, 0, m.probeX, cy, 20)
    ag.addColorStop(0, `rgba(255,210,90,${0.5 * I})`); ag.addColorStop(1, 'rgba(255,210,90,0)')
    ctx.fillStyle = ag
    ctx.beginPath(); ctx.arc(m.probeX, cy, 20, 0, Math.PI * 2); ctx.fill()
  }
  /* LCD 屏 */
  const lx = m.left + 10, ly = m.top + 9, lw = m.w - 20, lh = 32
  ctx.fillStyle = '#0E2F1C'
  ctx.beginPath(); ctx.roundRect(lx, ly, lw, lh, 4); ctx.fill()
  ctx.strokeStyle = '#455A64'; ctx.lineWidth = 1.4; ctx.stroke()
  ctx.fillStyle = '#7CFFB2'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.font = `800 14px ${FONT}`
  const reading = on ? (100 * I).toFixed(1) : '--.-'
  ctx.fillText(reading, lx + lw / 2, ly + lh / 2 + 0.5)
  /* 面板文字 */
  ctx.fillStyle = '#37474F'; ctx.font = `800 9.4px ${FONT}`
  ctx.fillText('光强计', m.left + m.w / 2, m.top + 54)
  ctx.fillStyle = '#607D8B'; ctx.font = `700 7.8px ${FONT}`
  ctx.fillText('I / I₁  (%)', m.left + m.w / 2, m.top + 67)
  ctx.restore()
}

/* ================= 组件 ================= */

export default function NbLightPolarizationLab() {
  const compact = useCompactUI()
  const portrait = usePortrait()
  const S_ = useRef({
    phase: 'build',
    installed: { lamp: false, pol: false, ana: false, meter: false },
    msg: INIT_MSG,
    lightOn: false,
    theta: LAB.thetaDefault,
    rows: [],
    dragAna: false,
    clock: 0,
  })

  const keyFn = s => `${s.phase}|${s.installed.lamp ? 1 : 0}${s.installed.pol ? 1 : 0}${s.installed.ana ? 1 : 0}${s.installed.meter ? 1 : 0}|${s.lightOn ? 1 : 0}|${s.theta}|${s.rows.length}|${s.dragAna ? 1 : 0}|${s.msg}`
  const { canvasRef, bump, toDesign } = useNbCanvas(S_, draw, keyFn)

  function install(key) {
    const s = S_.current
    if (s.phase !== 'build' || s.installed[key]) return
    const nextPart = PART_ORDER.find(k => !s.installed[k])
    if (key !== nextPart) {
      s.msg = `先放「${PART_NAME[nextPart]}」：器材要按顺序一件一件装到左边光具座上。`
      bump(); return
    }
    s.installed[key] = true
    if (key === 'lamp') s.msg = '白光光源放好了（发出自然光，各方向振动均匀）。接着把起偏器 P 装在光源右侧，让透振方向竖直。'
    else if (key === 'pol') s.msg = '起偏器 P 装好了（透振方向竖直，用双箭头表示）：自然光通过它后只剩竖直方向振动。接着装检偏器 A。'
    else if (key === 'ana') s.msg = '检偏器 A 装好了（可绕光轴旋转，外圈有 0°~90° 刻度）：它的透振方向由盘内双箭头指示。最后把光强计放到最右端。'
    if (PART_ORDER.every(k => s.installed[k])) {
      s.phase = 'explore'
      s.lightOn = false
      s.theta = LAB.thetaDefault
      s.rows = []
      s.msg = `器材装好了（检偏器当前 θ = ${LAB.thetaDefault}°）。先打开光源开关（右侧按钮，或点左边光源上的红色按钮），再看光强计示数。`
    }
    bump()
  }

  function toggleLight() {
    const s = S_.current
    if (s.phase === 'build' || !s.installed.lamp) return
    s.lightOn = !s.lightOn
    if (s.lightOn) {
      const pct = meterPct(s.theta)
      s.msg = s.rows.length === 0
        ? `光源亮了！白光通过起偏器 P 后成为竖直振动的线偏振光（光强记为 I₁ = 100%）。当前检偏器 θ = ${s.theta}°，光强计读数 I = ${pct.toFixed(1)}% I₁。拖动检偏器 A 的圆盘改变夹角 θ。`
        : `光源重新打开：检偏器 θ = ${s.theta}°，光强计读数 I = ${pct.toFixed(1)}% I₁。`
    } else {
      s.msg = '光源关掉了：光束消失，光强计屏显示 --.-，没有读数。需要测量时再按一下开关打开。'
    }
    bump()
  }

  function applyAngle(p) {
    const s = S_.current
    const dx = p.x - LAB.anaX
    const dy = p.y - AX
    const deg = Math.abs((Math.atan2(dx, -dy) * 180) / Math.PI)
    const next = snapTheta(deg)
    if (next !== s.theta) s.theta = next
  }

  function record() {
    const s = S_.current
    if (s.phase !== 'explore' || !canRecordPol(s.theta, s.rows, s.lightOn)) return
    const row = recordPolRow(s.rows.length + 1, s.theta)
    s.rows.push(row)
    if (polDone(s.rows)) {
      s.phase = 'done'
      s.msg = '✓ 3 组都测完了！每组都满足 I / I₁ = cos²θ（马吕斯定律）：θ = 0° 最亮、θ = 90° 消光 → 光的振动方向与传播方向垂直，光是横波。'
    } else {
      s.msg = `✓ 已记录第 ${row.no} 组：θ = ${row.theta}°，cos²θ = ${row.cos2.toFixed(3)}，I/I₁ = ${row.I.toFixed(1)}%。拖动检偏器 A 换一个角度再测。`
    }
    bump()
  }

  function reset() {
    const s = S_.current
    s.phase = 'build'
    s.installed = { lamp: false, pol: false, ana: false, meter: false }
    s.msg = INIT_MSG
    s.lightOn = false
    s.theta = LAB.thetaDefault
    s.rows = []
    s.dragAna = false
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
    if (s.installed.ana) {
      const d = Math.hypot(p.x - LAB.anaX, p.y - AX)
      if (d <= LAB.ringR + 8) {
        s.dragAna = true
        applyAngle(p)
        ev.preventDefault()
      }
    }
  }

  function onMove(ev) {
    const s = S_.current
    const p = toDesign(ev)
    if (s.dragAna) {
      applyAngle(p)
      ev.preventDefault()
      return
    }
    const c = canvasRef.current
    if (!c) return
    let cur = 'default'
    if (s.phase !== 'build') {
      if (Math.hypot(p.x - KNOB.x, p.y - KNOB.y) < KNOB_R) cur = 'pointer'
      else if (s.installed.ana && Math.hypot(p.x - LAB.anaX, p.y - AX) <= LAB.ringR + 8) cur = 'grab'
    }
    c.style.cursor = cur
  }

  function onUp() {
    const s = S_.current
    if (!s.dragAna) return
    s.dragAna = false
    const c2 = malusI(s.theta)
    const pct = meterPct(s.theta)
    if (!s.lightOn) {
      s.msg = `检偏器转到 θ = ${s.theta}°（光源还关着，光强计没有读数）。打开光源开关再看示数。`
    } else {
      const tail = thetaRecorded(s.theta, s.rows)
        ? '这个角度已经记过了，再换一个 θ。'
        : s.rows.length >= 3
          ? '3 组已记满。'
          : '可以点「记录这一组」。'
      s.msg = `检偏器 θ = ${s.theta}°：cos²θ = ${c2.toFixed(3)}，光强计读数 I = ${pct.toFixed(1)}% I₁（${s.theta === 90 ? '透振方向垂直，完全消光' : s.theta === 0 ? '两透振方向平行，最亮' : 'I = I₁cos²θ ✓'}）。${tail}`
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
    const lit = s.phase !== 'build' && s.lightOn
    const I = malusI(s.theta)

    if (s.phase === 'build' && cnt === 0) {
      ctx.save()
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.font = `800 15px ${FONT}`; ctx.fillStyle = '#B9CBD8'
      ctx.fillText('光具座上还没有器材', 0, 16)
      ctx.font = `600 11px ${FONT}`; ctx.fillStyle = '#7E93A3'
      ctx.fillText('点右侧「器材台」的卡片，把器材一件件装到左边场景', 0, 40)
      ctx.restore()
    }

    drawRail(ctx)

    /* 立柱（在器件下层） */
    if (inst.lamp) drawPost(ctx, -204, AX + 11)
    if (inst.pol) drawPost(ctx, LAB.polX, AX + LAB.ringR + 2)
    if (inst.ana) drawPost(ctx, LAB.anaX, AX + LAB.ringR + 2)
    if (inst.meter) drawPost(ctx, 250, LAB.meter.top + LAB.meter.h - 2)

    /* 光路（在器件下层） */
    if (lit) {
      drawBeam(ctx, { x: LAB.lamp.tipX, y: AX }, { x: LAB.polX, y: AX }, 1, 0.95, {
        color: '#F6B93B', glow: '255,196,74', width: 3.4, arrow: true,
      })
      if (inst.pol && inst.ana) {
        drawBeam(ctx, { x: LAB.polX, y: AX }, { x: LAB.anaX, y: AX }, 1, 0.95, {
          color: '#F6B93B', glow: '255,196,74', width: 3.0, arrow: false,
        })
        /* P 与 A 之间：竖直振动的线偏振光 */
        doubleArrow(ctx, AXIS_X, AX, 0, -1, 15, '#B45309', 2.5, 5.2)
      }
      if (inst.ana && inst.meter) {
        if (I > 0.008) {
          drawBeam(ctx, { x: LAB.anaX, y: AX }, { x: LAB.meter.probeX, y: AX }, 1, Math.max(0.06, Math.min(1, I)), {
            color: '#F6B93B', glow: '255,196,74', width: 3.0, arrow: I > 0.2,
          })
        }
        /* A 之后：透射光沿 A 的透振方向振动，振幅 ∝ cosθ */
        const dir = transmitDir(s.theta)
        const amp = Math.abs(Math.cos((s.theta * Math.PI) / 180))
        if (amp > 0.07) doubleArrow(ctx, 160, AX, dir.x, dir.y, Math.max(3, 14 * amp), GREEN, 2.5, 5.2)
      }
    }

    /* 器件 */
    if (inst.meter) drawMeterLab(ctx, lit && inst.ana, I)
    if (inst.lamp) drawLampLab(ctx, lit, s.clock)
    if (inst.pol) {
      drawDiscLab(ctx, LAB.polX, AX, LAB.discR, 0, 'P')
      if (s.phase !== 'build') outlined(ctx, '起偏器 P · 透振竖直', LAB.polX, AX - LAB.ringR - 18, '#8FC2FF', 9.4)
    }
    if (inst.ana) {
      drawDiscLab(ctx, LAB.anaX, AX, LAB.discR, s.theta, 'A')
      if (s.phase !== 'build') outlined(ctx, `检偏器 A · θ = ${s.theta}°`, LAB.anaX, AX - LAB.ringR - 30, '#9BEFB4', 9.6)
    }

    /* 阶段 ghost 虚位 */
    if (s.phase === 'build') {
      const key = PART_ORDER.find(k => !inst[k])
      if (key) drawGhostLab(ctx, key, s.clock)
    }

    /* 顶部标签 */
    const PHASE_TITLE = {
      build: `① 按顺序装配器材（${cnt}/4）`,
      explore: '② 拖检偏器 A 测 3 组（θ、cos²θ、I）',
      done: '✓ 验证马吕斯定律：光是横波',
    }
    drawTag(ctx, -282, -226, PHASE_TITLE[s.phase], {
      bg: 'rgba(12,18,23,0.86)', stroke: 'rgba(140,175,198,0.5)', color: '#E9F2F7', fs: 10.5, h: 24,
    })
    const pct = meterPct(s.theta)
    const readText = s.phase === 'build'
      ? `器材 ${cnt}/4`
      : lit
        ? `θ = ${s.theta}°   I = ${pct.toFixed(1)}% I₁`
        : `θ = ${s.theta}°   光源：关`
    drawReadTag(ctx, 342, -226, readText, {
      bg: 'rgba(12,18,23,0.86)', stroke: 'rgba(140,175,198,0.5)', color: lit ? '#FFD166' : '#9FB4C4', fs: 10.5, h: 24,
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
    if (s.phase === 'done') return POL_SHORT
    if (!s.lightOn) return '光源关着：点右侧「光源开关」或左边光源上的红色按钮打开，光强计才会显示读数'
    const c2 = malusI(s.theta)
    const pct = meterPct(s.theta)
    if (s.dragAna) {
      const tag = s.theta === 90 ? '（透振方向垂直 → 消光，最暗）' : s.theta === 0 ? '（两透振方向平行 → 最亮）' : ''
      return `旋转检偏器 A：θ = ${s.theta}°，光强计读数 I = ${pct.toFixed(1)}% I₁ ${tag}`
    }
    if (s.phase === 'explore' && thetaRecorded(s.theta, s.rows)) {
      return `θ = ${s.theta}° 已经记录过：拖检偏器 A 换一个角度再测`
    }
    if (s.phase === 'explore' && canRecordPol(s.theta, s.rows, s.lightOn)) {
      return `θ = ${s.theta}°：I = ${pct.toFixed(1)}% I₁，cos²θ = ${c2.toFixed(3)} → I = I₁cos²θ ✓ 可记录这一组`
    }
    return `θ = ${s.theta}°：I = ${pct.toFixed(1)}% I₁（cos²θ = ${c2.toFixed(3)}）`
  }

  /* ================= 右侧器材台 ================= */
  const st = S_.current
  const inst = st.installed
  const nextPart = PART_ORDER.find(k => !inst[k])
  const pctNow = meterPct(st.theta)
  const cos2Now = malusI(st.theta)
  const recOk = st.phase === 'explore' && !st.dragAna && canRecordPol(st.theta, st.rows, st.lightOn)
  const phaseColor = { build: AMBER, explore: '#8A6D3B', done: '#2E7D32' }[st.phase]
  const statusHead = {
    build: `① 装配器材（${instCount(st)}/4）`,
    explore: st.lightOn ? '② 旋转检偏器，测 3 组不同夹角 θ' : '② 打开光源开关',
    done: '✓ 实验完成',
  }[st.phase]

  let recordLabel
  if (st.phase === 'explore') {
    if (!st.lightOn) recordLabel = '先打开光源开关'
    else if (st.rows.length >= 3) recordLabel = '3 组已记满'
    else if (thetaRecorded(st.theta, st.rows)) recordLabel = compact ? `θ=${st.theta}° 已测过，换个角度` : `θ = ${st.theta}° 已测过，拖检偏器换个角度`
    else recordLabel = compact ? `📌 记录这一组（θ=${st.theta}°）` : `📌 记录这一组（θ = ${st.theta}°）`
  }

  const off = !st.lightOn
  const cos2Val = off && st.phase !== 'build' ? '—' : `${cos2Now.toFixed(3)}`
  const iVal = off ? '—' : `${pctNow.toFixed(1)}%`

  return (
    <div className="pol" style={{ ...BS.wrap, ...(compact && portrait ? BS.wrapStack : null) }}>
      <div className="pol-canvas" style={{ ...BS.pane, ...(compact && portrait ? BS.paneStack : null) }}>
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
        className="pol-bench"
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
                className={`pol-part${on ? ' is-on' : ''}${isNext ? ' is-next' : ''}`}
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
              className="pol-switch"
              data-on={st.lightOn ? '1' : '0'}
              style={{
                width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7,
                border: st.lightOn ? '1px solid #F6C343' : '1px solid #CFD8DC',
                background: st.lightOn ? '#FFF8E1' : '#ECEFF1',
                color: st.lightOn ? '#8A5A00' : '#546E7A',
                borderRadius: 9, padding: compact ? '5px 4px' : '7px 6px',
                fontSize: compact ? 10.5 : 11.5, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit',
              }}
              onClick={toggleLight}
            >
              <span
                style={{
                  width: 10, height: 10, borderRadius: '50%',
                  background: st.lightOn ? '#FFB300' : '#90A4AE',
                  boxShadow: st.lightOn ? '0 0 7px #FFB300' : 'none',
                  display: 'inline-block',
                }}
              />
              {st.lightOn ? (compact ? '光源：已打开（点此关闭）' : '光源开关：● 已打开（点此关闭）') : (compact ? '光源：已关闭（点此打开）' : '光源开关：○ 已关闭（点此打开）')}
            </button>

            {st.phase === 'explore' && (
              <div style={{ fontSize: compact ? 9.5 : 10.2, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8, padding: '5px 8px', lineHeight: 1.5 }}>
                ✋ 装好后<b>检偏器 A 圆盘随时可以拖动旋转</b>（完成后也能转），光源红色按钮可开/关。
              </div>
            )}
            {!st.lightOn ? (
              <div style={{ fontSize: compact ? 9.5 : 10.5, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8, padding: '5px 8px', lineHeight: 1.5 }}>
                💡 先打开光源开关；再在左边<b>拖动检偏器 A 的圆盘</b>改变夹角 θ（0°~90°，每档 5°），看光强计读数。
              </div>
            ) : (
              <div style={{ fontSize: compact ? 9.5 : 10.5, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8, padding: '5px 8px', lineHeight: 1.5 }}>
                🎯 拖检偏器 A 转 3 个不同 θ（如 0°、45°、90°）各记录一组：比较 I/I₁ 与 cos²θ，验证 I = I₁cos²θ。
              </div>
            )}

            <button
              type="button"
              className="pol-record"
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
              { key: 't', label: compact ? '夹角 θ' : '夹角 θ', value: `${st.theta}°`, color: GREEN },
              { key: 'c', label: compact ? 'cos²θ' : 'cos²θ', value: off ? '—' : cos2Val, color: NAVY },
              { key: 'i', label: compact ? 'I/I₁' : '光强 I/I₁', value: off && st.phase !== 'build' ? '—' : iVal, color: AMBER },
            ].map(c => (
              <div key={c.key} style={{ ...BS.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8.5 } : null) }}>
                <span>{c.label}</span>
                <b style={{ color: c.color, fontSize: compact ? 10.5 : 11.5, lineHeight: 1.3 }}>{c.value}</b>
              </div>
            ))}
          </div>
        )}

        {st.phase !== 'build' && (
          <div style={BS.tableBox}>
            <div style={BS.tableTitle}>{compact ? '📒 实验记录' : '📒 实验记录（3 组不同夹角 θ）'}</div>
            <table style={{ ...BS.table, ...(compact ? { fontSize: 8.6 } : { fontSize: 9.8 }) }}>
              <colgroup>
                <col style={{ width: 17 }} />
                <col style={{ width: compact ? '20%' : '21%' }} />
                <col style={{ width: compact ? '25%' : '25%' }} />
                <col />
              </colgroup>
              <thead>
                <tr>
                  <th style={BS.th}>#</th>
                  <th style={BS.th}>θ</th>
                  <th style={BS.th}>cos²θ</th>
                  <th style={BS.th}>I/I₁</th>
                </tr>
              </thead>
              <tbody>
                {st.rows.length === 0 && (
                  <tr>
                    <td colSpan={4} style={BS.tdEmpty}>
                      还没有记录：打开光源开关，拖检偏器 A 转到不同 θ，读光强计示数，3 个不同 θ 各记一组
                    </td>
                  </tr>
                )}
                {st.rows.map(r => (
                  <tr key={r.no}>
                    <td style={BS.td}>{r.no}</td>
                    <td style={{ ...BS.td, color: GREEN, fontWeight: 700 }}>{r.theta}°</td>
                    <td style={{ ...BS.td, color: NAVY, fontWeight: 700 }}>{r.cos2.toFixed(3)}</td>
                    <td style={{ ...BS.td, color: AMBER, fontWeight: 700 }}>{r.I.toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {st.phase === 'done' && (
          <div style={BS.conclusion} data-role="conclusion">
            <b style={{ color: '#2E7D32' }}>结论：</b>{POL_CONCLUSION}
          </div>
        )}

        <button type="button" className="pol-reset" style={BS.resetBtn} onClick={reset}>↺ 重新开始</button>
      </aside>
    </div>
  )
}

/* ================= 装配虚位 ================= */
function drawGhostLab(ctx, key, clock) {
  const a = 0.45 + 0.3 * Math.abs(Math.sin(clock * 3.4))
  const col = `rgba(255,208,130,${Math.min(1, a + 0.35)})`
  ctx.save()
  ctx.strokeStyle = `rgba(255,190,96,${a})`
  ctx.fillStyle = 'rgba(255,183,77,0.10)'
  ctx.lineWidth = 1.9
  ctx.setLineDash([7, 5])
  if (key === 'lamp') {
    ctx.beginPath(); ctx.roundRect(-274, AX - 11, 140, 22, 6); ctx.fill(); ctx.stroke()
    outlined(ctx, '白光光源放这里（出光口朝右）', -204, AX - 30, col, 10.5)
  } else if (key === 'pol') {
    ctx.beginPath(); ctx.arc(LAB.polX, AX, LAB.ringR, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
    outlined(ctx, '起偏器 P 放这里（透振方向竖直）', LAB.polX, AX - LAB.ringR - 24, col, 10.5)
  } else if (key === 'ana') {
    ctx.beginPath(); ctx.arc(LAB.anaX, AX, LAB.ringR, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
    outlined(ctx, '检偏器 A 放这里（可拖动旋转）', LAB.anaX, AX - LAB.ringR - 24, col, 10.5)
  } else if (key === 'meter') {
    const m = LAB.meter
    ctx.beginPath(); ctx.roundRect(m.left, m.top, m.w, m.h, 9); ctx.fill(); ctx.stroke()
    ctx.beginPath(); ctx.arc(m.probeX, AX, 11, 0, Math.PI * 2); ctx.stroke()
    outlined(ctx, '光强计放这里（显示相对光强）', m.left + m.w / 2, m.top - 20, col, 10.5)
  }
  ctx.setLineDash([])
  ctx.restore()
}

/* ================= 器材台缩略图（96×44） ================= */
function drawThumb(ctx, kind) {
  ctx.save()
  if (kind === 'lamp') {
    const g = ctx.createLinearGradient(0, 14, 0, 30)
    g.addColorStop(0, '#6B7A88'); g.addColorStop(0.4, '#3A4752'); g.addColorStop(1, '#1B242C')
    ctx.fillStyle = g
    ctx.beginPath(); ctx.roundRect(8, 14, 62, 16, 5); ctx.fill()
    ctx.strokeStyle = '#121A21'; ctx.lineWidth = 1.1; ctx.stroke()
    const hg = ctx.createLinearGradient(0, 15, 0, 29)
    hg.addColorStop(0, '#F2F5F8'); hg.addColorStop(1, '#5E6A74')
    ctx.fillStyle = hg
    ctx.beginPath(); ctx.roundRect(70, 15, 10, 14, 3); ctx.fill()
    ctx.strokeStyle = '#2E3A44'; ctx.lineWidth = 0.9; ctx.stroke()
    const ag = ctx.createRadialGradient(82, 22, 0, 82, 22, 12)
    ag.addColorStop(0, 'rgba(255,214,110,0.95)'); ag.addColorStop(1, 'rgba(255,200,80,0)')
    ctx.fillStyle = ag
    ctx.beginPath(); ctx.arc(82, 22, 12, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#E9C34B'
    ctx.beginPath(); ctx.roundRect(28, 18.5, 22, 7, 1.6); ctx.fill()
    ctx.beginPath(); ctx.arc(20, 22, 4.2, 0, Math.PI * 2); ctx.fillStyle = '#FF5252'; ctx.fill()
    ctx.strokeStyle = '#ECEFF1'; ctx.lineWidth = 1; ctx.stroke()
  } else if (kind === 'pol' || kind === 'ana') {
    const isP = kind === 'pol'
    const cx = 48, cy = 22, R = 16
    ctx.beginPath(); ctx.arc(cx, cy, R + 2, 0, Math.PI * 2)
    ctx.fillStyle = isP ? 'rgba(144,202,249,0.6)' : 'rgba(165,214,167,0.62)'; ctx.fill()
    ctx.strokeStyle = isP ? '#1565C0' : '#2E7D32'; ctx.lineWidth = 1.6; ctx.stroke()
    /* 栅线（A 倾斜 45°） */
    const th = isP ? 0 : Math.PI / 4
    const dx = Math.sin(th), dy = -Math.cos(th)
    const nx = Math.cos(th), ny = Math.sin(th)
    ctx.save()
    ctx.beginPath(); ctx.arc(cx, cy, R - 0.5, 0, Math.PI * 2); ctx.clip()
    ctx.strokeStyle = isP ? 'rgba(13,71,161,0.5)' : 'rgba(27,94,32,0.5)'; ctx.lineWidth = 1.1
    for (let k = -2; k <= 2; k++) {
      const off = k * 5.6
      ctx.beginPath()
      ctx.moveTo(cx + nx * off - dx * R, cy + ny * off - dy * R)
      ctx.lineTo(cx + nx * off + dx * R, cy + ny * off + dy * R)
      ctx.stroke()
    }
    ctx.restore()
    ctx.strokeStyle = isP ? '#0D47A1' : '#1B5E20'; ctx.lineWidth = 1.8
    ctx.beginPath(); ctx.moveTo(cx - dx * 11, cy - dy * 11); ctx.lineTo(cx + dx * 11, cy + dy * 11); ctx.stroke()
    /* 小箭头 */
    for (const s of [1, -1]) {
      const px = cx + s * dx * 12, py = cy + s * dy * 12
      ctx.beginPath()
      ctx.arc(px, py, 1.7, 0, Math.PI * 2)
      ctx.fillStyle = isP ? '#0D47A1' : '#1B5E20'; ctx.fill()
    }
  } else if (kind === 'meter') {
    ctx.fillStyle = '#B0BEC5'
    ctx.beginPath(); ctx.roundRect(28, 7, 54, 30, 5); ctx.fill()
    ctx.strokeStyle = '#607D8B'; ctx.lineWidth = 1.1; ctx.stroke()
    ctx.fillStyle = '#90A4AE'
    ctx.beginPath(); ctx.arc(24, 22, 5.5, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = '#455A64'; ctx.lineWidth = 1; ctx.stroke()
    ctx.fillStyle = '#0E2F1C'
    ctx.beginPath(); ctx.roundRect(33, 11, 44, 14, 2.5); ctx.fill()
    ctx.fillStyle = '#7CFFB2'; ctx.font = '800 8px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText('100.0', 55, 18.4)
    ctx.fillStyle = '#455A64'; ctx.font = '700 5.6px sans-serif'
    ctx.fillText('I / I₁ (%)', 55, 31)
  }
  ctx.restore()
}