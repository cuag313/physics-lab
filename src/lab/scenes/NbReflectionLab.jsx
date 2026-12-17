import { useEffect, useRef, useState } from 'react'
import { useCompactUI } from '../utils/compactUI'
import { chip } from './brownianRig'
import {
  ANGLE_MIN, ANGLE_MAX, ANGLE_STEP, FOLD_SEEN_MIN, FOLD_MAX, FOLD_HIDE_DEG, REFLECTION_LAW,
  clampAngle, outerPoint, foldProject, foldVisibility, nextDockAngle,
} from './reflectionLawModel'
import { drawNbBackdrop } from './nbOpticsRealKit'

/** 深色场景上的描边文字（先深色描边再填亮色，压在纸板/镜面/桌面上都清楚） */
function lbl(ctx, text, x, y, color, fs = 10.5, align = 'center') {
  ctx.save()
  ctx.font = `800 ${fs}px ${FONT}`
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.lineWidth = 3.2
  ctx.strokeStyle = 'rgba(6,10,14,0.9)'
  ctx.strokeText(text, x, y)
  ctx.fillStyle = color
  ctx.fillText(text, x, y)
  ctx.restore()
}

/**
 * NbReflectionLab — 「光的反射定律」Tab2 自己动手 · 写实器材实验台（720×480 设计画布）
 *
 * 布局：左边 = 实验场景（实验桌 + 装好的器材 + 光路），右边 = 器材台（点卡片把器材一件件装到左边）。
 *
 * 器材 1:1（1 cm = 12 px）：
 *  - 平面镜：放在纸板底边 O 点前的桌面上的银色镜片（镜面约 10 cm × 2 cm 透视）；
 *  - 可折转白色硬纸板 E/F：合起来 32 cm × 22 cm（每半 16 cm × 22 cm），F 绕中缝 ON 折转；
 *  - 量角器印在纸板上：半径 6.5 cm（0~180°，每 5° 一小格、每 30° 标数字，90° 在法线顶端）；
 *  - 红色激光笔：15 cm × 1.5 cm，带金属头、红色按键、黄色警示标、支架与旋钮；
 *  - 黑色塑料支脚一对，纸板立在桌面上。
 *
 * 学生动手流程（没有自动演示按钮，全部靠拖拽/点选完成）：
 *  ① 装器材：按顺序点右侧器材台的卡片——平面镜 → 纸板 E → 纸板 F → 激光笔；
 *  ② 测三组：拖动左边场景里的激光笔改变入射角（15°~65°，每 5° 一档），每次点「记录这一组数据」，
 *     记满 3 组不同角度（i 与 r 由同一状态量给出，r = i）；
 *  ③ 折转纸板 F：按住纸板 F 向左拖，绕 ON 向后折转 ≥ 40° → F 上看不到反射光线；
 *     再向右拖回原平面，反射光线重新出现 → 三线共面；
 *  ④ 光路可逆：把激光笔拖过法线到右侧 B 侧，沿原反射光线方向射入 O 点 → 反射光沿原入射方向射出；
 *  ⑤ 归纳光的反射定律。
 */

const DESIGN_W = 720
const DESIGN_H = 480
const FONT = '"PingFang SC","Microsoft YaHei",system-ui'
const CM = 12 /* 1 cm = 12 px */

const O = { x: 0, y: 132 }
const BOARD = { e: -16 * CM, f: 16 * CM, top: O.y - 22 * CM, bot: 132 } /* 32×22 cm：上沿在 O 点上方 22 cm */
const RAY_LEN = 17 * CM /* 17 cm = 204 px */
const PROTO_R = 6.5 * CM /* 量角器半径 78 px */
const LASER_LEN = 15 * CM /* 激光笔 180 px */
const LASER_W = 1.5 * CM /* 直径 18 px */
const ARC_R = 54

const AMBER = '#EF6C00'
const GREEN = '#2E7D32'

const PART_ORDER = ['mirror', 'boardE', 'boardF', 'laser']
const PART_NAME = { mirror: '平面镜', boardE: '纸板 E', boardF: '纸板 F', laser: '激光笔' }
const PARTS = [
  { key: 'mirror', name: '平面镜', tip: '放到实验桌中央，镜面朝上' },
  { key: 'boardE', name: '纸板 E', tip: '立在镜面上，在法线左侧（印有量角器刻度）' },
  { key: 'boardF', name: '纸板 F', tip: '沿 ON 中缝与 E 拼合，可绕 ON 折转' },
  { key: 'laser', name: '激光笔', tip: '红色激光贴着纸板射向 O 点' },
]

const INIT_MSG = '先点「平面镜」，把它放到左边实验桌的中央。'

const PHASE_TITLE = {
  build: '① 装器材：点右侧器材台的卡片',
  measure: '② 拖动激光笔，测三组数据',
  fold: '③ 拖动纸板 F 绕 ON 向后折',
  reverse: '④ 把激光笔移到 B 侧（光路可逆）',
  done: '⑤ 光的反射定律',
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const lerp = (a, b, t) => a + (b - a) * t

function distSeg(px, py, a, b) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const l2 = dx * dx + dy * dy
  const t = l2 > 1e-9 ? clamp(((px - a.x) * dx + (py - a.y) * dy) / l2, 0, 1) : 0
  const cx = a.x + dx * t
  const cy = a.y + dy * t
  return Math.hypot(px - cx, py - cy)
}

/* ================= 画布绘制（720×480 设计坐标） ================= */

function tag(ctx, x, y, text, {
  bg = 'rgba(255,255,255,0.95)',
  stroke = 'rgba(120,144,156,0.5)',
  color = '#37474F',
  fs = 10.5,
  h = 24,
  padX = 10,
} = {}) {
  ctx.save()
  ctx.font = `800 ${fs}px ${FONT}`
  const w = ctx.measureText(text).width + padX * 2
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, h / 2)
  ctx.fillStyle = bg
  ctx.fill()
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = 1.1
    ctx.stroke()
  }
  ctx.fillStyle = color
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x + padX, y + h / 2 + 0.4)
  ctx.restore()
  return w
}

function drawBeam(ctx, from, to, prog, alpha = 1) {
  if (prog <= 0.002 || alpha <= 0.02) return
  const x2 = lerp(from.x, to.x, prog)
  const y2 = lerp(from.y, to.y, prog)
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(x2, y2)
  ctx.strokeStyle = 'rgba(255, 82, 64, 0.14)'; ctx.lineWidth = 11; ctx.stroke()
  ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(x2, y2)
  ctx.strokeStyle = 'rgba(255, 82, 64, 0.30)'; ctx.lineWidth = 5.5; ctx.stroke()
  ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(x2, y2)
  ctx.strokeStyle = '#E53935'; ctx.lineWidth = 2.6; ctx.stroke()
  ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(x2, y2)
  ctx.strokeStyle = 'rgba(255, 240, 235, 0.92)'; ctx.lineWidth = 1.1; ctx.stroke()
  if (prog >= 0.62) {
    const ang = Math.atan2(to.y - from.y, to.x - from.x)
    const ax = lerp(from.x, to.x, 0.6)
    const ay = lerp(from.y, to.y, 0.6)
    ctx.save()
    ctx.translate(ax, ay)
    ctx.rotate(ang)
    ctx.beginPath()
    ctx.moveTo(10.5, 0)
    ctx.lineTo(-5.5, -5.8)
    ctx.lineTo(-2.2, 0)
    ctx.lineTo(-5.5, 5.8)
    ctx.closePath()
    ctx.fillStyle = '#E53935'
    ctx.fill()
    ctx.restore()
  }
  ctx.restore()
}

function drawSpot(ctx, p, alpha = 1) {
  if (alpha <= 0.02) return
  ctx.save()
  ctx.globalAlpha *= alpha
  const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 20)
  g.addColorStop(0, 'rgba(255,112,92,0.80)')
  g.addColorStop(0.35, 'rgba(255,82,64,0.34)')
  g.addColorStop(1, 'rgba(255,82,64,0)')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.arc(p.x, p.y, 20, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#FFF5F2'
  ctx.beginPath(); ctx.arc(p.x, p.y, 2.6, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
}

/** 写实激光笔：金属笔头 + 黑色笔身 + 红色开关按键 + 黄色警示标 + 支架旋钮（on 控制按键灯与出光口亮不亮） */
function drawLaserReal(ctx, tip, target, alpha = 1, on = true) {
  if (alpha <= 0.02) return
  const ang = Math.atan2(target.y - tip.y, target.x - tip.x)
  const L = LASER_LEN
  const W = LASER_W
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.translate(tip.x, tip.y)
  ctx.rotate(ang)

  /* 桌面投影 */
  ctx.save()
  ctx.translate(0, 5)
  ctx.fillStyle = 'rgba(30,48,64,0.14)'
  ctx.beginPath(); ctx.roundRect(-L, -W / 2, L, W, 6); ctx.fill()
  ctx.restore()

  /* 黑色笔身 */
  const g = ctx.createLinearGradient(0, -W / 2, 0, W / 2)
  g.addColorStop(0, '#727E89')
  g.addColorStop(0.32, '#3B454E')
  g.addColorStop(0.7, '#1E252B')
  g.addColorStop(1, '#0C1115')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.roundRect(-L, -W / 2, L - 15, W, 6); ctx.fill()
  ctx.strokeStyle = 'rgba(10,14,18,0.95)'; ctx.lineWidth = 1.3; ctx.stroke()
  /* 高光条 */
  ctx.strokeStyle = 'rgba(255,255,255,0.30)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(-L + 12, -W / 2 + 3.4); ctx.lineTo(-24, -W / 2 + 3.4); ctx.stroke()
  /* 笔尾银色尾盖 */
  const tg = ctx.createLinearGradient(0, -W / 2, 0, W / 2)
  tg.addColorStop(0, '#EFF3F5'); tg.addColorStop(0.5, '#A9B4BD'); tg.addColorStop(1, '#66717B')
  ctx.fillStyle = tg
  ctx.beginPath(); ctx.roundRect(-L, -W / 2 + 1, 12, W - 2, 4); ctx.fill()
  ctx.strokeStyle = 'rgba(40,50,58,0.85)'; ctx.lineWidth = 1; ctx.stroke()
  /* 红色装饰环 */
  ctx.fillStyle = '#D32F2F'
  ctx.fillRect(-L + 15, -W / 2 + 2, 4, W - 4)
  /* 红色开关按键：开着时亮红发光，关着时暗红哑光 */
  ctx.save()
  if (on) {
    ctx.shadowColor = 'rgba(255,70,50,0.95)'
    ctx.shadowBlur = 9
  }
  const bg = ctx.createLinearGradient(0, -W / 2 - 3.2, 0, -W / 2 + 1.6)
  if (on) {
    bg.addColorStop(0, '#FF8A7A'); bg.addColorStop(0.45, '#F44336'); bg.addColorStop(1, '#C62828')
  } else {
    bg.addColorStop(0, '#B3564E'); bg.addColorStop(0.45, '#8E2F28'); bg.addColorStop(1, '#5E1A15')
  }
  ctx.fillStyle = bg
  ctx.beginPath(); ctx.roundRect(-L + 58, -W / 2 - 3.2, 22, 4.8, 2.4); ctx.fill()
  ctx.strokeStyle = on ? 'rgba(255,205,195,0.9)' : 'rgba(70,16,16,0.85)'
  ctx.lineWidth = on ? 1.1 : 0.9
  ctx.stroke()
  ctx.restore()
  /* 按键表面防滑小纹 / 指示点 */
  ctx.fillStyle = on ? 'rgba(255,240,235,0.85)' : 'rgba(255,180,170,0.35)'
  for (let k = 0; k < 3; k++) {
    ctx.beginPath()
    ctx.arc(-L + 64 + k * 5, -W / 2 - 0.8, 0.9, 0, Math.PI * 2)
    ctx.fill()
  }
  /* 黄色警示标 */
  ctx.fillStyle = '#E9C34B'
  ctx.beginPath(); ctx.roundRect(-L + 28, -5.4, 25, 10.8, 1.8); ctx.fill()
  ctx.fillStyle = '#3A2F12'
  ctx.font = `800 5.4px ${FONT}`
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.fillText('LASER', -L + 40.5, 0.4)
  /* 银色笔头锥体 */
  const hg = ctx.createLinearGradient(0, -W / 2, 0, W / 2)
  hg.addColorStop(0, '#F2F5F8'); hg.addColorStop(0.45, '#B2BCC5'); hg.addColorStop(1, '#5E6A74')
  ctx.fillStyle = hg
  ctx.beginPath()
  ctx.moveTo(-15, -W / 2 + 1.2)
  ctx.lineTo(-4, -W / 2 + 4)
  ctx.lineTo(0, -W / 2 + 5.6)
  ctx.lineTo(0, W / 2 - 5.6)
  ctx.lineTo(-4, W / 2 - 4)
  ctx.lineTo(-15, W / 2 - 1.2)
  ctx.closePath(); ctx.fill()
  ctx.strokeStyle = 'rgba(30,38,46,0.88)'; ctx.lineWidth = 1.1; ctx.stroke()
  /* 出光口：只有开着时才发红光 */
  ctx.fillStyle = '#262C32'
  ctx.beginPath(); ctx.ellipse(0, 0, 2.2, 4.8, 0, 0, Math.PI * 2); ctx.fill()
  if (on) {
    const ag = ctx.createRadialGradient(3, 0, 0, 3, 0, 17)
    ag.addColorStop(0, 'rgba(255,92,72,0.92)')
    ag.addColorStop(0.42, 'rgba(255,74,58,0.42)')
    ag.addColorStop(1, 'rgba(255,74,58,0)')
    ctx.fillStyle = ag
    ctx.beginPath(); ctx.arc(3, 0, 17, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#FFF4F0'
    ctx.beginPath(); ctx.arc(1.2, 0, 2.5, 0, Math.PI * 2); ctx.fill()
  } else {
    ctx.fillStyle = 'rgba(90,100,110,0.9)'
    ctx.beginPath(); ctx.arc(1.2, 0, 1.5, 0, Math.PI * 2); ctx.fill()
  }
  /* 支架卡箍 + 滚花旋钮（卡在笔身靠后 1/3 处） */
  const bx = -L + 84
  ctx.fillStyle = '#1A2025'
  ctx.beginPath(); ctx.roundRect(bx - 10, -W / 2 - 5.5, 20, W + 11, 4.5); ctx.fill()
  ctx.strokeStyle = 'rgba(78,90,100,0.9)'; ctx.lineWidth = 1; ctx.stroke()
  const kg = ctx.createRadialGradient(bx - 1.6, -W / 2 - 6.6, 0.6, bx, -W / 2 - 5.4, 6)
  kg.addColorStop(0, '#F4F7F9'); kg.addColorStop(1, '#87939D')
  ctx.fillStyle = kg
  ctx.beginPath(); ctx.arc(bx, -W / 2 - 5.4, 5.4, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = '#5C6872'; ctx.lineWidth = 1; ctx.stroke()
  ctx.restore()
}

function drawAngleArc(ctx, side, angleDeg, color, label, alpha = 1) {
  if (alpha <= 0.03) return
  const a = (angleDeg * Math.PI) / 180
  const start = -Math.PI / 2
  const end = -Math.PI / 2 + side * a
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.strokeStyle = color
  ctx.lineWidth = 2.3
  ctx.beginPath()
  ctx.arc(O.x, O.y, ARC_R, start, end, side < 0)
  ctx.stroke()
  ctx.globalAlpha *= 0.30
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(O.x, O.y)
  ctx.arc(O.x, O.y, ARC_R, start, end, side < 0)
  ctx.closePath()
  ctx.fill()
  ctx.restore()

  /* 标签放在弧外侧、光线靠镜面一侧的空档里（偏离光线向外 24px），避免压住法线、光线和量角器刻度 */
  const ux = side * Math.sin(a)
  const uy = -Math.cos(a)
  const rad = ARC_R + 38
  const lx = O.x + ux * rad + side * Math.cos(a) * 24
  const ly = O.y + uy * rad + Math.sin(a) * 22
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.font = `800 12px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineWidth = 3.8
  ctx.strokeStyle = 'rgba(8,12,16,0.92)'
  ctx.strokeText(label, lx, ly)
  ctx.fillStyle = color
  ctx.fillText(label, lx, ly)
  ctx.restore()
}

function drawTextLabel(ctx, text, x, y, color, alpha = 1) {
  if (alpha <= 0.02) return
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.font = `800 10.5px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineWidth = 3.6
  ctx.strokeStyle = 'rgba(8,12,16,0.92)'
  ctx.strokeText(text, x, y)
  ctx.fillStyle = color
  ctx.fillText(text, x, y)
  ctx.restore()
}

/** 激光笔红色开关按键在设计坐标里的中心（与 drawLaserReal 的本地坐标 roundRect(-L+58, -W/2-3.2, 22, 4.8) 一致） */
function laserButtonPoint(angle, side) {
  const A = outerPoint(O, angle, side, RAY_LEN)
  const ang = Math.atan2(O.y - A.y, O.x - A.x)
  const lx = -LASER_LEN + 69
  const ly = -LASER_W / 2 - 0.8
  return {
    x: A.x + lx * Math.cos(ang) - ly * Math.sin(ang),
    y: A.y + lx * Math.sin(ang) + ly * Math.cos(ang),
  }
}

/**
 * 指针是否按在激光笔的红色开关按键上（不是整段笔身）：
 * 把指针换算到笔身局部坐标（笔尖为原点、指向 O 为 +x），按键热区 lx∈[-128,-94]、ly∈[-26,-0.8]；
 * 小画布（手机）上自动把热区放大到至少约 40 屏幕像素宽，方便手指点按。
 */
function hitLaserButton(px, py, angle, side, k = 1) {
  const A = outerPoint(O, angle, side, RAY_LEN)
  const ang = Math.atan2(O.y - A.y, O.x - A.x)
  const dx = px - A.x
  const dy = py - A.y
  const cs = Math.cos(ang)
  const sn = Math.sin(ang)
  const lx = dx * cs + dy * sn
  const ly = -dx * sn + dy * cs
  const cx = -LASER_LEN + 69
  const cy = -LASER_W / 2 - 0.8
  const grow = Math.max(0, 40 / (k || 1) - 34) / 2
  return lx > cx - 17 - grow && lx < cx + 17 + grow
    && ly > cy - 16 - grow * 0.6 && ly < cy + 9
}

/** 激光笔关着时：在红色开关按键外画呼吸圈 +「按下红色开关」提示 */
function drawSwitchHint(ctx, s) {
  const b = laserButtonPoint(s.angle, s.side)
  const A = outerPoint(O, s.angle, s.side, RAY_LEN)
  const ang = Math.atan2(O.y - A.y, O.x - A.x)
  const nx = Math.sin(ang)
  const ny = -Math.cos(ang)
  const a = 0.55 + 0.35 * Math.abs(Math.sin(s.clock * 3.4))
  ctx.save()
  ctx.strokeStyle = `rgba(230,126,20,${a})`
  ctx.lineWidth = 2.6
  ctx.setLineDash([4, 3])
  ctx.beginPath(); ctx.arc(b.x, b.y, 17, 0, Math.PI * 2); ctx.stroke()
  ctx.setLineDash([])
  const lx = b.x + nx * 36
  const ly = b.y + ny * 36
  ctx.beginPath(); ctx.moveTo(b.x + nx * 17, b.y + ny * 17); ctx.lineTo(b.x + nx * 27, b.y + ny * 27); ctx.stroke()
  ctx.font = `800 10.5px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineWidth = 3.8
  ctx.strokeStyle = 'rgba(8,12,16,0.92)'
  ctx.strokeText('按下红色开关', lx, ly)
  ctx.fillStyle = 'rgba(255,196,110,0.98)'
  ctx.fillText('按下红色开关', lx, ly)
  ctx.restore()
}

/** 印在纸板一半上的量角器（side = -1 左半 E 板 / +1 右半 F 板；F 板随折角投影） */
function drawProtoHalf(ctx, side, foldDeg) {
  const R = PROTO_R
  const map = (px, py) => (side < 0 ? { x: px, y: py } : foldProject(px, py, foldDeg))
  ctx.save()
  ctx.strokeStyle = 'rgba(124,108,88,0.80)'
  for (let k = 0; k <= 90; k += 5) {
    const a = (k * Math.PI) / 180
    const dx = side * Math.sin(a) * R
    const dy = -Math.cos(a) * R
    const len = k % 30 === 0 ? 9 : k % 10 === 0 ? 6 : 3.4
    const p1 = map(O.x + dx, O.y + dy)
    const p2 = map(O.x + dx * (1 - len / R), O.y + dy * (1 - len / R))
    ctx.lineWidth = k % 30 === 0 ? 1.35 : k % 10 === 0 ? 1.05 : 0.75
    ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke()
  }
  ctx.beginPath()
  for (let k = 0; k <= 90; k += 3) {
    const a = (k * Math.PI) / 180
    const p = map(O.x + side * Math.sin(a) * R, O.y - Math.cos(a) * R)
    if (k === 0) ctx.moveTo(p.x, p.y)
    else ctx.lineTo(p.x, p.y)
  }
  ctx.strokeStyle = 'rgba(124,108,88,0.62)'
  ctx.lineWidth = 1.25
  ctx.stroke()

  ctx.fillStyle = '#7C6E5A'
  ctx.font = `800 7.2px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const rr = R - 15
  for (const k of [30, 60]) {
    const a = (k * Math.PI) / 180
    const p = map(O.x + side * Math.sin(a) * rr, O.y - Math.cos(a) * rr)
    ctx.fillText(String(side < 0 ? 90 + k : 90 - k), p.x, p.y)
  }
  if (side < 0) {
    const p90 = map(O.x - 12, O.y - rr)
    ctx.fillText('90', p90.x, p90.y)
    const p180 = map(O.x - rr, O.y - 11)
    ctx.fillText('180', p180.x, p180.y)
  } else {
    const p0 = map(O.x + rr, O.y - 11)
    ctx.fillText('0', p0.x, p0.y)
  }
  ctx.restore()
}

function drawFoot(ctx, side) {
  ctx.save()
  ctx.beginPath()
  if (side < 0) {
    ctx.moveTo(-184, 130); ctx.lineTo(-150, 130); ctx.lineTo(-142, 158); ctx.lineTo(-180, 160)
  } else {
    ctx.moveTo(184, 130); ctx.lineTo(150, 130); ctx.lineTo(142, 158); ctx.lineTo(180, 160)
  }
  ctx.closePath()
  const g = ctx.createLinearGradient(0, 130, 0, 160)
  g.addColorStop(0, '#454D55'); g.addColorStop(0.4, '#262B30'); g.addColorStop(1, '#14181C')
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = 'rgba(8,10,12,0.9)'; ctx.lineWidth = 1.3; ctx.stroke()
  /* 顶面高光 */
  ctx.strokeStyle = 'rgba(255,255,255,0.20)'; ctx.lineWidth = 1.4
  ctx.beginPath(); ctx.moveTo(side * 150, 133); ctx.lineTo(side * 181, 133); ctx.stroke()
  /* 银色螺栓 */
  const kg = ctx.createRadialGradient(side * 164 - 1, 143, 0.5, side * 164, 144, 4)
  kg.addColorStop(0, '#F0F3F5'); kg.addColorStop(1, '#7E8A94')
  ctx.fillStyle = kg
  ctx.beginPath(); ctx.arc(side * 164, 144, 3.4, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = '#58646E'; ctx.lineWidth = 0.9; ctx.stroke()
  ctx.restore()
}

function drawBoardShadow(ctx, fold) {
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.34)'
  /* 左半（纸板 E）：固定不动 */
  ctx.beginPath(); ctx.roundRect(-188, -130, 188, 272, 6); ctx.fill()
  /* 右半（纸板 F）：随折角一起投影，fold = 0 时与左半无缝拼成整块；折转后不会在墙上留下一块“幽灵阴影” */
  const p0 = foldProject(0, -130, fold)
  const p1 = foldProject(194, -130, fold)
  const p2 = foldProject(194, 142, fold)
  const p3 = foldProject(0, 142, fold)
  ctx.beginPath()
  ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y)
  ctx.closePath(); ctx.fill()
  ctx.restore()
}

/* ---- 纸板 E（左半，固定） ---- */
function drawBoardE(ctx) {
  ctx.save()
  const ge = ctx.createLinearGradient(0, BOARD.top, 0, BOARD.bot)
  ge.addColorStop(0, '#FCF9F1')
  ge.addColorStop(0.5, '#F6F1E6')
  ge.addColorStop(1, '#EEE7D8')
  ctx.fillStyle = ge
  ctx.fillRect(BOARD.e, BOARD.top, -BOARD.e, BOARD.bot - BOARD.top)
  ctx.strokeStyle = '#B3A58C'
  ctx.lineWidth = 1.9
  ctx.strokeRect(BOARD.e, BOARD.top, -BOARD.e, BOARD.bot - BOARD.top)
  /* 纸面纤维（固定几条，不用随机） */
  ctx.strokeStyle = 'rgba(160,145,120,0.10)'
  ctx.lineWidth = 1
  for (const [gx, gy, gw] of [[-182, -98, 96], [-176, -58, 72], [-184, -18, 112], [-170, 34, 84], [-180, 74, 100]]) {
    ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + gw, gy + 1); ctx.stroke()
  }
  drawProtoHalf(ctx, -1, 0)
  /* 纸面英文/中文标识（纸面上用浅棕印刷色） */
  ctx.fillStyle = '#8B7C66'
  ctx.font = `800 10px ${FONT}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText('纸板 E', BOARD.e + 10, O.y - 20)
  ctx.restore()
}

/* ---- 纸板 F（右半，绕 ON 折转） ---- */
function drawBoardF(ctx, fold) {
  ctx.save()
  const shade = clamp(fold / 70, 0, 1)
  const p0 = foldProject(0, BOARD.top, fold)
  const p1 = foldProject(BOARD.f, BOARD.top, fold)
  const p2 = foldProject(BOARD.f, BOARD.bot, fold)
  const p3 = foldProject(0, BOARD.bot, fold)
  ctx.beginPath()
  ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y)
  ctx.closePath()
  const gf = ctx.createLinearGradient(0, BOARD.top, 0, BOARD.bot)
  gf.addColorStop(0, `rgb(${Math.round(lerp(252, 228, shade))},${Math.round(lerp(248, 222, shade))},${Math.round(lerp(240, 210, shade))})`)
  gf.addColorStop(0.5, `rgb(${Math.round(lerp(246, 220, shade))},${Math.round(lerp(241, 214, shade))},${Math.round(lerp(230, 202, shade))})`)
  gf.addColorStop(1, `rgb(${Math.round(lerp(238, 210, shade))},${Math.round(lerp(231, 202, shade))},${Math.round(lerp(216, 186, shade))})`)
  ctx.fillStyle = gf
  ctx.fill()
  ctx.strokeStyle = '#B3A58C'
  ctx.lineWidth = 1.9
  ctx.stroke()
  drawProtoHalf(ctx, 1, fold)
  const fLab = foldProject(140, O.y - 20, fold)
  ctx.fillStyle = '#8B7C66'
  ctx.font = `800 9.5px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('纸板 F', fLab.x, fLab.y)
  ctx.restore()
}

/* ---- 法线 ON（印在纸板上的中缝虚线） + 活页环 ---- */
function drawCrease(ctx) {
  ctx.save()
  ctx.strokeStyle = '#3B5468'
  ctx.lineWidth = 1.8
  ctx.setLineDash([7, 5])
  ctx.beginPath()
  ctx.moveTo(0, O.y)
  ctx.lineTo(0, BOARD.top)
  ctx.stroke()
  ctx.setLineDash([])
  for (const ry of [-92, -30, 34, 96]) {
    const rg = ctx.createLinearGradient(-5, 0, 5, 0)
    rg.addColorStop(0, '#F1F4F6'); rg.addColorStop(0.5, '#B4BEC6'); rg.addColorStop(1, '#76828C')
    ctx.fillStyle = rg
    ctx.beginPath(); ctx.roundRect(-5.4, ry - 5.2, 10.8, 10.4, 3)
    ctx.fill()
    ctx.strokeStyle = '#66727C'; ctx.lineWidth = 1.1; ctx.stroke()
  }
  /* N / O 标注（深色描边，压在纸板/镜面上也看得清） */
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `800 10.5px ${FONT}`
  ctx.lineWidth = 3.4
  ctx.strokeStyle = 'rgba(255,250,240,0.92)'
  ctx.strokeText('N（法线）', 0, BOARD.top - 14)
  ctx.fillStyle = '#1F3444'
  ctx.fillText('N（法线）', 0, BOARD.top - 14)
  ctx.font = `800 11.5px ${FONT}`
  ctx.textAlign = 'right'
  ctx.strokeText('O', -10, O.y - 11)
  ctx.fillStyle = '#101A22'
  ctx.fillText('O', -10, O.y - 11)
  ctx.restore()
}

function drawMirror(ctx) {
  ctx.save()
  /* 接触阴影 */
  ctx.beginPath()
  ctx.ellipse(0, 153, 86, 8, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(30,52,72,0.16)'
  ctx.fill()
  /* 镜面（略俯视的梯形银色镜片） */
  ctx.beginPath()
  ctx.moveTo(-60, 128); ctx.lineTo(60, 128); ctx.lineTo(73, 151); ctx.lineTo(-73, 151)
  ctx.closePath()
  const mg = ctx.createLinearGradient(0, 128, 0, 151)
  mg.addColorStop(0, '#F8FBFD')
  mg.addColorStop(0.28, '#C3D0DA')
  mg.addColorStop(0.55, '#E9F0F4')
  mg.addColorStop(0.82, '#A8B6C1')
  mg.addColorStop(1, '#77858F')
  ctx.fillStyle = mg
  ctx.fill()
  ctx.strokeStyle = '#69767F'
  ctx.lineWidth = 1.6
  ctx.stroke()
  /* 镜面高光斜条 */
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(-60, 128); ctx.lineTo(60, 128); ctx.lineTo(73, 151); ctx.lineTo(-73, 151)
  ctx.closePath()
  ctx.clip()
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'
  ctx.lineWidth = 2.2
  ctx.beginPath(); ctx.moveTo(-52, 131); ctx.lineTo(-22, 148); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(-30, 131); ctx.lineTo(-8, 145); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(36, 131); ctx.lineTo(52, 142); ctx.stroke()
  ctx.restore()
  /* 前缘厚度 */
  ctx.strokeStyle = 'rgba(64,76,86,0.85)'
  ctx.lineWidth = 2
  ctx.beginPath(); ctx.moveTo(-73, 151); ctx.lineTo(73, 151); ctx.stroke()
  /* 镜面两侧黑色压块 */
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#2A3036'
    ctx.beginPath(); ctx.roundRect(side * 62 - 8, 131, 16, 13, 3); ctx.fill()
    ctx.strokeStyle = 'rgba(10,12,14,0.9)'; ctx.lineWidth = 1; ctx.stroke()
  }
  /* 标注（深色桌面上的亮色字） */
  lbl(ctx, '平面镜', 0, 174, '#DCE8F0', 9.5)
  ctx.restore()
}

/* ---- 装配阶段：还没装的下一件器材的虚位 ---- */
function drawGhost(ctx, key, angle, clock) {
  const a = 0.48 + 0.32 * Math.abs(Math.sin(clock * 2.6))
  const stroke = `rgba(230,126,20,${a})`
  const fill = `rgba(255,183,77,${0.10 * a})`
  const label = (x, y, text) => {
    ctx.save()
    ctx.setLineDash([])
    ctx.font = `800 11px ${FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineWidth = 3.4
    ctx.strokeStyle = 'rgba(8,12,16,0.92)'
    ctx.strokeText(text, x, y)
    ctx.fillStyle = 'rgba(255,204,128,0.98)'
    ctx.fillText(text, x, y)
    ctx.restore()
  }
  ctx.save()
  ctx.setLineDash([7, 5])
  ctx.lineWidth = 2
  ctx.strokeStyle = stroke
  ctx.fillStyle = fill
  if (key === 'mirror') {
    ctx.beginPath()
    ctx.moveTo(-60, 128); ctx.lineTo(60, 128); ctx.lineTo(73, 151); ctx.lineTo(-73, 151)
    ctx.closePath(); ctx.fill(); ctx.stroke()
    label(0, 139, '平面镜')
  } else if (key === 'boardE') {
    ctx.beginPath()
    ctx.rect(BOARD.e, BOARD.top, -BOARD.e, BOARD.bot - BOARD.top)
    ctx.fill(); ctx.stroke()
    label(-96, -12, '纸板 E')
  } else if (key === 'boardF') {
    ctx.beginPath()
    ctx.rect(0, BOARD.top, BOARD.f, BOARD.bot - BOARD.top)
    ctx.fill(); ctx.stroke()
    label(96, -12, '纸板 F')
  } else if (key === 'laser') {
    const A = outerPoint(O, angle, -1, RAY_LEN)
    const dir = { x: (O.x - A.x) / RAY_LEN, y: (O.y - A.y) / RAY_LEN }
    const tail = { x: A.x - dir.x * LASER_LEN, y: A.y - dir.y * LASER_LEN }
    ctx.lineWidth = 13
    ctx.lineCap = 'round'
    ctx.setLineDash([2, 10])
    ctx.beginPath(); ctx.moveTo(tail.x, tail.y); ctx.lineTo(A.x, A.y); ctx.stroke()
    ctx.setLineDash([])
    ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(O.x, O.y); ctx.stroke()
    label((tail.x + A.x) / 2 + 4, (tail.y + A.y) / 2 + 26, '激光笔')
  }
  ctx.restore()
}

/* ---- 器材台缩略图（96×44 设计像素，透明底） ---- */
function drawPartThumb(ctx, kind) {
  ctx.clearRect(0, 0, 96, 44)
  if (kind === 'mirror') {
    ctx.fillStyle = 'rgba(30,52,72,0.14)'
    ctx.beginPath(); ctx.ellipse(48, 39.5, 33, 3, 0, 0, Math.PI * 2); ctx.fill()
    const mg = ctx.createLinearGradient(0, 15, 0, 38)
    mg.addColorStop(0, '#F8FBFD'); mg.addColorStop(0.28, '#C3D0DA'); mg.addColorStop(0.55, '#E9F0F4')
    mg.addColorStop(0.82, '#A8B6C1'); mg.addColorStop(1, '#77858F')
    ctx.beginPath()
    ctx.moveTo(26, 15); ctx.lineTo(70, 15); ctx.lineTo(82, 37); ctx.lineTo(14, 37)
    ctx.closePath()
    ctx.fillStyle = mg; ctx.fill()
    ctx.strokeStyle = '#69767F'; ctx.lineWidth = 1.3; ctx.stroke()
    ctx.save()
    ctx.clip()
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.8
    ctx.beginPath(); ctx.moveTo(33, 17); ctx.lineTo(45, 34); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(41, 17); ctx.lineTo(50, 28); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(60, 18); ctx.lineTo(69, 28); ctx.stroke()
    ctx.restore()
    ctx.strokeStyle = 'rgba(64,76,86,0.85)'; ctx.lineWidth = 1.6
    ctx.beginPath(); ctx.moveTo(14, 37); ctx.lineTo(82, 37); ctx.stroke()
    for (const bx of [30, 66]) {
      ctx.fillStyle = '#2A3036'
      ctx.beginPath(); ctx.roundRect(bx - 6, 18, 12, 10, 2.5); ctx.fill()
      ctx.strokeStyle = 'rgba(10,12,14,0.9)'; ctx.lineWidth = 0.8; ctx.stroke()
    }
    return
  }
  if (kind === 'boardE' || kind === 'boardF') {
    const isE = kind === 'boardE'
    const x0 = isE ? 25 : 35
    const hx = isE ? 61 : 35
    const cx = hx
    const cy = 38
    const R = 30
    const g = ctx.createLinearGradient(0, 3, 0, 38)
    g.addColorStop(0, '#FCF9F1'); g.addColorStop(0.55, '#F5F0E4'); g.addColorStop(1, '#EDE5D6')
    ctx.fillStyle = g
    ctx.fillRect(x0, 3, 36, 35)
    ctx.strokeStyle = '#B3A58C'; ctx.lineWidth = 1.4
    ctx.strokeRect(x0, 3, 36, 35)
    /* 半圆量角器刻度 */
    ctx.save()
    ctx.beginPath(); ctx.rect(x0, 3, 36, 35); ctx.clip()
    ctx.strokeStyle = 'rgba(124,108,88,0.72)'
    const a0 = isE ? Math.PI : 1.5 * Math.PI
    for (let j = 0; j <= 6; j++) {
      const a = a0 + (Math.PI / 2) * (j / 6)
      const len = j % 3 === 0 ? 7 : 4
      const ux = Math.cos(a)
      const uy = Math.sin(a)
      ctx.lineWidth = j % 3 === 0 ? 1.1 : 0.8
      ctx.beginPath()
      ctx.moveTo(cx + ux * R, cy + uy * R)
      ctx.lineTo(cx + ux * (R - len), cy + uy * (R - len))
      ctx.stroke()
    }
    ctx.lineWidth = 1.1
    ctx.beginPath(); ctx.arc(cx, cy, R, a0, a0 + Math.PI / 2); ctx.stroke()
    ctx.restore()
    /* 活页环 */
    for (const ry of [11, 21, 31]) {
      const rg = ctx.createLinearGradient(cx - 3, 0, cx + 3, 0)
      rg.addColorStop(0, '#F1F4F6'); rg.addColorStop(0.5, '#B4BEC6'); rg.addColorStop(1, '#76828C')
      ctx.fillStyle = rg
      ctx.beginPath(); ctx.roundRect(cx - 3, ry - 3, 6, 6, 2); ctx.fill()
      ctx.strokeStyle = '#66727C'; ctx.lineWidth = 0.7; ctx.stroke()
    }
    /* 黑色支脚 */
    ctx.fillStyle = '#262B30'
    ctx.beginPath()
    ctx.moveTo(x0 + 6, 38); ctx.lineTo(x0 + 30, 38); ctx.lineTo(x0 + 27, 42.5); ctx.lineTo(x0 + 9, 42.5)
    ctx.closePath(); ctx.fill()
    ctx.strokeStyle = 'rgba(8,10,12,0.9)'; ctx.lineWidth = 0.7; ctx.stroke()
    /* E / F 字母 */
    ctx.fillStyle = '#8B7C66'
    ctx.font = `800 11px ${FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(isE ? 'E' : 'F', x0 + 12, 15)
    return
  }
  if (kind === 'laser') {
    const ag = ctx.createRadialGradient(88, 23, 0, 88, 23, 12)
    ag.addColorStop(0, 'rgba(255,82,64,0.72)'); ag.addColorStop(1, 'rgba(255,82,64,0)')
    ctx.fillStyle = ag
    ctx.beginPath(); ctx.arc(88, 23, 12, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = 'rgba(30,48,64,0.14)'
    ctx.beginPath(); ctx.roundRect(10, 28, 70, 8, 4); ctx.fill()
    /* 银色笔尾 */
    const tg = ctx.createLinearGradient(0, 17, 0, 29)
    tg.addColorStop(0, '#EFF3F5'); tg.addColorStop(0.5, '#A9B4BD'); tg.addColorStop(1, '#66717B')
    ctx.fillStyle = tg
    ctx.beginPath(); ctx.roundRect(8, 17.8, 10, 10.4, 2.5); ctx.fill()
    ctx.strokeStyle = 'rgba(40,50,58,0.85)'; ctx.lineWidth = 0.8; ctx.stroke()
    /* 黑色笔身 */
    const g = ctx.createLinearGradient(0, 17, 0, 29)
    g.addColorStop(0, '#727E89'); g.addColorStop(0.32, '#3B454E'); g.addColorStop(0.7, '#1E252B'); g.addColorStop(1, '#0C1115')
    ctx.fillStyle = g
    ctx.beginPath(); ctx.roundRect(14, 17, 58, 12, 4); ctx.fill()
    ctx.strokeStyle = 'rgba(10,14,18,0.95)'; ctx.lineWidth = 1; ctx.stroke()
    ctx.strokeStyle = 'rgba(255,255,255,0.30)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(20, 19.6); ctx.lineTo(60, 19.6); ctx.stroke()
    /* 红色装饰环 */
    ctx.fillStyle = '#D32F2F'; ctx.fillRect(19, 18.4, 2.6, 9.2)
    /* 黄色警示标 */
    ctx.fillStyle = '#E9C34B'
    ctx.beginPath(); ctx.roundRect(25, 20, 18, 6.4, 1.2); ctx.fill()
    ctx.fillStyle = '#3A2F12'
    ctx.font = `800 4px ${FONT}`
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText('LASER', 34, 23.4)
    /* 红色按键 */
    ctx.fillStyle = '#C62828'
    ctx.beginPath(); ctx.roundRect(48, 13.6, 13, 3.6, 1.6); ctx.fill()
    ctx.strokeStyle = 'rgba(70,16,16,0.85)'; ctx.lineWidth = 0.7; ctx.stroke()
    /* 金属笔头 + 出光口 */
    const hg = ctx.createLinearGradient(0, 17, 0, 29)
    hg.addColorStop(0, '#F2F5F8'); hg.addColorStop(0.45, '#B2BCC5'); hg.addColorStop(1, '#5E6A74')
    ctx.fillStyle = hg
    ctx.beginPath()
    ctx.moveTo(72, 18.2); ctx.lineTo(83, 20); ctx.lineTo(88, 21)
    ctx.lineTo(88, 25); ctx.lineTo(83, 26); ctx.lineTo(72, 27.8)
    ctx.closePath(); ctx.fill()
    ctx.strokeStyle = 'rgba(30,38,46,0.88)'; ctx.lineWidth = 0.9; ctx.stroke()
    ctx.fillStyle = '#262C32'
    ctx.beginPath(); ctx.ellipse(88, 23, 1.6, 2.4, 0, 0, Math.PI * 2); ctx.fill()
  }
}

/* ================= 状态辅助（纯函数） ================= */

function isRecordedOf(s) {
  return s.rows.some(r => r.i === Math.round(s.angle))
}

function instCount(s) {
  return PART_ORDER.filter(k => s.installed[k]).length
}

function watchFold(s) {
  if (!s.laserOn) {
    if (s.fold >= FOLD_HIDE_DEG) {
      s.buildMsg = '纸板 F 已折转，但激光笔关着——先点一下红色开关按键打开激光，才能看清 F 上还有没有反射光线。'
    }
    return
  }
  if (s.fold >= FOLD_SEEN_MIN && !s.foldSeen) {
    s.foldSeen = true
    s.buildMsg = '纸板 F 上已经看不到反射光线了。把纸板 F 向右拖回原平面，看反射光线能不能回来。'
  }
  if (s.foldSeen && !s.unfoldSeen && s.fold <= 4) {
    s.unfoldSeen = true
    s.buildMsg = '反射光线又出现在纸板 F 上了！松开手指，下一步把激光笔拖到法线右侧（B 侧）。'
  }
}

function chipShort(s) {
  const cnt = instCount(s)
  if (s.phase === 'build') {
    if (cnt === 0) return '点右侧「器材台」的卡片，把器材一件件装到左边的实验场景'
    const next = PART_ORDER.find(k => !s.installed[k])
    return `已装 ${cnt}/4 件：继续点右侧「器材台」的卡片（${PART_NAME[next]}）`
  }
  if (s.phase === 'measure') {
    if (!s.laserOn) return '激光笔还没打开 → 点一下笔身上的红色开关按键，让红色激光贴着纸板射向 O 点'
    if (isRecordedOf(s)) {
      return `已记录 ${s.rows.length}/3 组（i = r = ${Math.round(s.angle)}°）→ 把激光笔拖到另一个角度，再点「记录这一组数据」`
    }
    return `拖动左边场景里的激光笔改变入射角，现在 i = ${Math.round(s.angle)}° → 点右侧「记录这一组数据」`
  }
  if (s.phase === 'fold') {
    if (!s.laserOn) return '激光笔关着：点一下红色开关按键把它打开，才能看清 F 上还有没有反射光线'
    if (!s.foldSeen) return `按住纸板 F 向左拖，绕 ON 向后折转（超过 ${FOLD_SEEN_MIN}°），看 F 上还能不能看到反射光线`
    if (!s.unfoldSeen) return 'F 上看不到反射光线 → 把纸板 F 向右拖回原平面，看反射光线能不能回来'
    return '折转看不到、折回又看到 → 三线共面 ✓'
  }
  if (s.phase === 'reverse') {
    if (!s.laserOn) return '激光笔关着：点一下红色开关按键打开，再把它拖过法线到右侧（B 侧）'
    return '把激光笔拖过法线到右侧（B 侧），沿原反射光线方向 BO 射向 O 点'
  }
  return '结论：三线共面 · 两线分居 · 反射角等于入射角（r = i）· 在反射现象中光路可逆'
}

function statusHeadOf(s) {
  if (s.phase === 'build') return `装配进度 ${instCount(s)}/4`
  if (s.phase === 'measure') return `已记录 ${s.rows.length}/3 组数据`
  if (s.phase === 'fold') {
    if (!s.foldSeen) return '把纸板 F 绕 ON 向后折'
    return s.unfoldSeen ? '已折回原平面 ✓ 三线共面' : 'F 上看不到反射光线'
  }
  if (s.phase === 'reverse') return '把激光笔移到 B 侧（光路可逆）'
  return '结论 ✓ 光的反射定律'
}

/* ================= 子组件：器材台缩略图 ================= */

function PartThumb({ kind, small }) {
  const ref = useRef(null)
  useEffect(() => {
    const cv = ref.current
    if (!cv) return
    const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2)
    cv.width = Math.round(96 * dpr)
    cv.height = Math.round(44 * dpr)
    const ctx = cv.getContext('2d')
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    drawPartThumb(ctx, kind)
  }, [kind])
  return <canvas ref={ref} aria-hidden="true" style={small ? styles.thumbCanvasSmall : styles.thumbCanvas} />
}

/* ================= React 组件 ================= */

export default function NbReflectionLab() {
  const canvasRef = useRef(null)
  const animRef = useRef(null)
  const compact = useCompactUI()
  const [portrait, setPortrait] = useState(() => typeof window !== 'undefined'
    && window.matchMedia('(orientation: portrait)').matches)
  const [, setUi] = useState(0)
  const bump = () => setUi(v => v + 1)
  const lastKey = useRef('')
  const R_ = useRef({ k: 1, W: DESIGN_W, H: DESIGN_H, resize: null })

  const S_ = useRef({
    phase: 'build',        // build | measure | fold | reverse | done
    installed: { mirror: false, boardE: false, boardF: false, laser: false },
    buildMsg: INIT_MSG,
    laserOn: false,        // 激光笔红色开关按键：装上后默认关着，按一下才发光
    angle: 30,             // 入射角（度），15~65，每 5° 一档
    side: -1,              // 激光笔所在侧：-1 法线左侧（E 板侧）/ +1 右侧（B 侧）
    fold: 0,               // 纸板 F 折角（度）
    foldSeen: false,       // 已折到 ≥40°（看到 F 上看不到光）
    unfoldSeen: false,     // 已折回原平面（反射光线重新出现）
    rows: [],              // { no, i, r }
    drag: null,            // { type: 'laser' } | { type: 'fold', startX, startFold }
    clock: 0,
  })

  useEffect(() => {
    const onResize = () => setPortrait(window.matchMedia('(orientation: portrait)').matches)
    window.addEventListener('resize', onResize)
    window.addEventListener('orientationchange', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      window.removeEventListener('orientationchange', onResize)
    }
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    const R = R_
    const resize = () => {
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      if (!width || !height) return
      const dpr = Math.min(devicePixelRatio || 1, 2)
      canvas.width = width * dpr
      canvas.height = height * dpr
      const k = Math.min(width / DESIGN_W, height / DESIGN_H) || 1
      R.current.k = k
      ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0)
      R.current.W = width / k
      R.current.H = height / k
    }
    resize()
    R.current.resize = resize
    window.addEventListener('resize', resize)

    const loop = (now) => {
      const s = S_.current
      s.clock = now / 1000
      draw(ctx, R.current)
      const iKey = PART_ORDER.map(k => (s.installed[k] ? 1 : 0)).join('')
      const key = `${s.phase}|${Math.round(s.angle)}|${Math.round(s.fold)}|${s.side}|${s.rows.length}|${s.foldSeen ? 1 : 0}|${s.unfoldSeen ? 1 : 0}|${iKey}|${s.laserOn ? 1 : 0}|${s.buildMsg}`
      if (key !== lastKey.current) {
        lastKey.current = key
        bump()
      }
      animRef.current = requestAnimationFrame(loop)
    }
    animRef.current = requestAnimationFrame(loop)
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null
    if (ro) ro.observe(canvas)
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current)
      window.removeEventListener('resize', resize)
      if (ro) ro.disconnect()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* ---------------- 器材装配 ---------------- */

  function install(key) {
    const s = S_.current
    if (s.phase !== 'build') return
    if (s.installed[key]) {
      s.buildMsg = `「${PART_NAME[key]}」已经装到左边场景了。`
      bump()
      return
    }
    const inst = s.installed
    if (key !== 'mirror' && !inst.mirror) {
      s.buildMsg = '先点「平面镜」，把它放到实验桌中央：纸板要立在镜面上，激光也要射到镜面的 O 点。'
      bump()
      return
    }
    if (key !== 'mirror' && key !== 'boardE' && !inst.boardE) {
      s.buildMsg = key === 'boardF'
        ? '先装「纸板 E」：纸板 F 要沿着 ON 中缝连在 E 的右边。'
        : '先装「纸板 E」和「纸板 F」：光贴着纸板才能显示光路。'
      bump()
      return
    }
    if (key === 'laser' && !inst.boardF) {
      s.buildMsg = '先把「纸板 F」沿 ON 中缝拼到纸板 E 的右边，光屏完整了才能看到反射光线。'
      bump()
      return
    }
    inst[key] = true
    if (key === 'mirror') {
      s.buildMsg = '✓ 平面镜放好了。再点「纸板 E」，把它立在镜面上（左边）。'
    } else if (key === 'boardE') {
      s.buildMsg = '✓ 纸板 E 立好了。再点「纸板 F」，沿 ON 中缝拼到 E 的右边。'
    } else if (key === 'boardF') {
      s.buildMsg = '✓ 纸板 E、F 拼好了，中缝 ON 就是法线。最后装上「激光笔」。'
    }
    if (PART_ORDER.every(k => inst[k])) {
      s.phase = 'measure'
      s.angle = 30
      s.side = -1
      s.laserOn = false
      s.buildMsg = '装备齐了！先点一下激光笔上的红色开关按键把它打开，再拖动激光笔改变入射角。'
    }
    bump()
  }

  /* ---------------- 激光笔开关按键 ---------------- */

  function toggleLaser() {
    const s = S_.current
    if (s.phase === 'build' || !s.installed.laser) return
    s.laserOn = !s.laserOn
    if (s.laserOn) {
      if (s.phase === 'measure') {
        s.buildMsg = '激光亮了！拖动激光笔改变入射角（15°~65°），再点下面「记录这一组数据」。'
      } else if (s.phase === 'fold') {
        s.buildMsg = '激光亮了：观察纸板 F 上还能不能看到反射光线。'
        watchFold(s)
        if (s.unfoldSeen) {
          s.phase = 'reverse'
          s.fold = 0
          s.buildMsg = '✓ 折转看不到、折回又看到 → 三线共面。下一步：把激光笔拖过法线到右侧（B 侧），沿原反射光线方向射向 O 点。'
        }
      } else if (s.phase === 'reverse') {
        if (s.side === 1) {
          s.phase = 'done'
          s.buildMsg = '沿 BO 射入的光，反射后沿 OA 射出——恰好沿原来入射光的反方向。在反射现象中，光路可逆。'
        } else {
          s.buildMsg = '激光亮了：把激光笔拖过法线到右侧（B 侧），沿原反射光线方向射向 O 点。'
        }
      } else {
        s.buildMsg = '激光笔打开了，光路重新出现；实验结论不变。'
      }
    } else if (s.phase === 'measure') {
      s.buildMsg = '激光笔关掉了，光路消失。再点一下红色开关按键可以重新打开。'
    } else if (s.phase === 'fold') {
      s.buildMsg = '激光笔关掉了——没有光就看不出 F 上有没有反射光线。再点一下红色开关按键打开。'
    } else if (s.phase === 'reverse') {
      s.buildMsg = '激光笔关掉了。再点一下红色开关按键打开，再继续拖到 B 侧。'
    } else {
      s.buildMsg = '激光笔关掉了，光路暂时不显示；实验结论不变。'
    }
    bump()
  }

  /* ---------------- 交互辅助 ---------------- */

  function toDesign(ev) {
    const canvas = canvasRef.current
    const rect = canvas.getBoundingClientRect()
    const k = R_.current.k || 1
    return {
      x: (ev.clientX - rect.left) / k - R_.current.W * 0.5,
      y: (ev.clientY - rect.top) / k - R_.current.H * 0.5,
    }
  }

  function record() {
    const s = S_.current
    if (s.phase !== 'measure' || s.drag || !s.laserOn) return
    if (isRecordedOf(s)) return
    const i = Math.round(s.angle)
    s.rows.push({ no: s.rows.length + 1, i, r: i })
    if (s.rows.length >= 3) {
      s.phase = 'fold'
      s.fold = 0
      s.foldSeen = false
      s.unfoldSeen = false
      s.buildMsg = '✓ 三组数据都满足 r = i。下一步：按住左边「纸板 F」向左拖，让它绕 ON 向后折转（超过 40°），看 F 上还能不能看到反射光线。'
    } else {
      const nx = nextDockAngle(s.rows)
      s.buildMsg = `✓ 已记录第 ${s.rows.length} 组：i = r = ${i}°。把激光笔拖到另一个角度${nx !== undefined ? `（建议 ${nx}°）` : ''}，再记录下一组（至少 3 组）。`
    }
    bump()
  }

  function reset() {
    const s = S_.current
    s.phase = 'build'
    s.installed = { mirror: false, boardE: false, boardF: false, laser: false }
    s.buildMsg = INIT_MSG
    s.laserOn = false
    s.angle = 30
    s.side = -1
    s.fold = 0
    s.foldSeen = false
    s.unfoldSeen = false
    s.rows = []
    s.drag = null
    bump()
  }

  /* ---------------- 指针事件 ---------------- */

  function onDown(ev) {
    const s = S_.current
    const p = toDesign(ev)
    /* 激光笔红色开关按键：装好以后任何时候点一下都能开 / 关激光（只认按键，不抢笔身的拖动） */
    if (s.installed.laser && s.phase !== 'build'
      && hitLaserButton(p.x, p.y, s.angle, s.side, R_.current.k)) {
      toggleLaser()
      ev.preventDefault()
      return
    }
    /* 折转阶段：先判纸板 F（右半板面），按住 F 向左拖；没按到 F 再判激光笔（只在左半区） */
    if (s.phase === 'fold' && s.installed.boardF) {
      if (p.x > 2 && p.x < 212 && p.y > BOARD.top - 8 && p.y < O.y + 6) {
        s.drag = { type: 'fold', startX: p.x, startFold: s.fold }
        try { canvasRef.current.setPointerCapture(ev.pointerId) } catch { /* 忽略 */ }
        ev.preventDefault()
        bump()
        return
      }
      if (p.x > 0) return
    }
    if (s.phase === 'measure' || s.phase === 'fold' || s.phase === 'reverse' || s.phase === 'done') {
      const A = outerPoint(O, s.angle, s.side, RAY_LEN)
      const dir = { x: (O.x - A.x) / RAY_LEN, y: (O.y - A.y) / RAY_LEN }
      const tail = { x: A.x - dir.x * LASER_LEN, y: A.y - dir.y * LASER_LEN }
      const hitLaser = distSeg(p.x, p.y, tail, A) < 24 || Math.hypot(p.x - A.x, p.y - A.y) < 44
      const hitBeam = distSeg(p.x, p.y, A, O) < 18
      if (hitLaser || hitBeam) {
        s.drag = { type: 'laser' }
        try { canvasRef.current.setPointerCapture(ev.pointerId) } catch { /* 忽略 */ }
        ev.preventDefault()
        bump()
      }
    }
  }

  function baseCursor(s) {
    return s.phase === 'measure' || s.phase === 'fold' || s.phase === 'reverse' || s.phase === 'done' ? 'grab' : 'default'
  }

  function onMove(ev) {
    const s = S_.current
    const p = toDesign(ev)
    if (!s.drag) {
      /* 悬停在激光笔红色按键上时变成手形指针 */
      const canvas = canvasRef.current
      if (canvas) {
        const overBtn = s.installed.laser && s.phase !== 'build'
          && hitLaserButton(p.x, p.y, s.angle, s.side, R_.current.k)
        canvas.style.cursor = overBtn ? 'pointer' : baseCursor(s)
      }
      return
    }
    if (s.drag.type === 'laser') {
      const dx = p.x - O.x
      const dy = O.y - p.y
      if (dy < 8) return
      const raw = (Math.atan2(Math.abs(dx), dy) * 180) / Math.PI
      s.angle = clamp(Math.round(raw), ANGLE_MIN, ANGLE_MAX)
      if (s.phase === 'reverse' && Math.abs(dx) > 4) {
        s.side = dx > 0 ? 1 : -1
      }
    } else if (s.drag.type === 'fold') {
      const f = clamp(s.drag.startFold + (s.drag.startX - p.x) * 0.55, 0, FOLD_MAX)
      s.fold = Math.round(f)
      watchFold(s)
    }
  }

  function onUp() {
    const s = S_.current
    if (!s.drag) return
    if (s.drag.type === 'laser') {
      s.angle = clampAngle(s.angle, ANGLE_STEP)
      if (s.phase === 'reverse' && s.side === 1 && s.laserOn) {
        s.phase = 'done'
        s.buildMsg = '沿 BO 射入的光，反射后沿 OA 射出——恰好沿原来入射光的反方向。在反射现象中，光路可逆。'
      }
    }
    s.drag = null
    if (s.phase === 'fold' && s.unfoldSeen) {
      s.phase = 'reverse'
      s.fold = 0
      s.buildMsg = '✓ 折转看不到、折回又看到 → 三线共面。下一步：把激光笔拖过法线到右侧（B 侧），沿原反射光线方向射向 O 点。'
    }
    bump()
  }

  /* ================= 画布渲染 ================= */

  function drawBackdrop(ctx, W, H) {
    const lx = -Math.max(360, W / 2 + 10)
    const rx = Math.max(360, W / 2 + 10)
    const top = -Math.max(240, H / 2 + 10)
    const bot = Math.max(240, H / 2 + 10)
    const wall = ctx.createLinearGradient(0, top, 0, O.y + 4)
    wall.addColorStop(0, '#2B343C')
    wall.addColorStop(1, '#1A2127')
    ctx.fillStyle = wall
    ctx.fillRect(lx, top, rx - lx, O.y + 4 - top)
    const desk = ctx.createLinearGradient(0, O.y + 4, 0, bot)
    desk.addColorStop(0, '#232C33')
    desk.addColorStop(1, '#10151A')
    ctx.fillStyle = desk
    ctx.fillRect(lx, O.y + 4, rx - lx, bot - O.y - 4)
    ctx.beginPath()
    ctx.moveTo(lx, O.y + 4); ctx.lineTo(rx, O.y + 4)
    ctx.strokeStyle = 'rgba(150,190,215,0.35)'
    ctx.lineWidth = 2
    ctx.stroke()
  }

  function drawOptics(ctx, s) {
    const side = s.side
    const A = outerPoint(O, s.angle, side, RAY_LEN)
    const B = outerPoint(O, s.angle, -side, RAY_LEN)
    const vis = side === -1 ? foldVisibility(s.fold) : 1

    drawBeam(ctx, A, O, 1, 1)
    drawBeam(ctx, O, B, 1, vis)
    drawLaserReal(ctx, A, O, 1, true)
    drawSpot(ctx, O, 1)
    drawAngleArc(ctx, side, s.angle, '#FFC857', `i = ${Math.round(s.angle)}°`, 1)
    drawAngleArc(ctx, -side, s.angle, '#7BE495', `r = ${Math.round(s.angle)}°`, vis)

    const IN = outerPoint(O, s.angle, side, RAY_LEN * 0.68)
    const OUT = outerPoint(O, s.angle, -side, RAY_LEN * 0.68)
    drawTextLabel(ctx, '入射光线', IN.x + side * 22, IN.y - 2, '#FF8A7A', 1)
    if (vis > 0.3) drawTextLabel(ctx, '反射光线', OUT.x - side * 22, OUT.y - 2, '#8CE99A', vis)
  }

  function draw(ctx, R) {
    const s = S_.current
    const W = R.W
    const H = R.H
    drawNbBackdrop(ctx, W, H, { spotY: H * 0.44, floorY: H * 0.79 })
    ctx.save()
    ctx.translate(W / 2, H / 2)

    drawBackdrop(ctx, W, H)

    const inst = s.installed
    const cnt = instCount(s)

    /* 空桌面引导 */
    if (s.phase === 'build' && cnt === 0) {
      ctx.save()
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = `800 15px ${FONT}`
      ctx.fillStyle = '#D6E4EE'
      ctx.fillText('实验桌上还没有器材', 0, -46)
      ctx.font = `600 11px ${FONT}`
      ctx.fillStyle = '#8EA8B8'
      ctx.fillText('点右侧「器材台」的卡片，把器材一件件装到左边场景', 0, -22)
      ctx.restore()
    }

    /* 逐件装上的器材 */
    if (inst.boardE) drawFoot(ctx, -1)
    if (inst.boardF && s.fold < 4) drawFoot(ctx, 1)
    if (inst.boardE && inst.boardF) drawBoardShadow(ctx, s.fold)
    if (inst.boardE) drawBoardE(ctx)
    if (inst.boardF) drawBoardF(ctx, s.fold)
    if (inst.boardE && inst.boardF) drawCrease(ctx)
    if (inst.mirror) drawMirror(ctx)

    /* 光路与激光笔：激光笔关着时只画笔身（按键暗红、出光口不发光） */
    if (inst.laser && s.phase !== 'build') {
      if (s.laserOn) {
        drawOptics(ctx, s)
      } else {
        const A = outerPoint(O, s.angle, s.side, RAY_LEN)
        drawLaserReal(ctx, A, O, 1, false)
        if (s.phase !== 'done') drawSwitchHint(ctx, s)
      }
    }

    /* 装配阶段：下一件器材的虚位 */
    if (s.phase === 'build') {
      const nextPart = PART_ORDER.find(k => !inst[k])
      if (nextPart) drawGhost(ctx, nextPart, s.angle, s.clock)
    }

    /* ---- 折转阶段的指示 ---- */
    if (s.phase === 'fold' && inst.boardF) {
      if (s.fold < 6 && !s.foldSeen) {
        /* 纸板 F 右外侧的「向左拖」提示箭头（呼吸闪烁），避开板面光路与标注 */
        const a = 0.55 + 0.35 * Math.abs(Math.sin(s.clock * 3.2))
        ctx.save()
        ctx.strokeStyle = `rgba(230,126,20,${a})`
        ctx.lineWidth = 3
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        for (let i = 0; i < 3; i++) {
          const x = 224 - i * 13
          ctx.beginPath()
          ctx.moveTo(x + 7, 58)
          ctx.lineTo(x - 3, 72)
          ctx.lineTo(x + 7, 86)
          ctx.stroke()
        }
        ctx.fillStyle = `rgba(255,196,110,${a})`
        ctx.font = `800 9.5px ${FONT}`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.strokeStyle = 'rgba(8,12,16,0.9)'
        ctx.lineWidth = 3.4
        ctx.strokeText('按住向左拖', 212, 102)
        ctx.fillText('按住向左拖', 212, 102)
        ctx.restore()
      }
      if (s.fold >= FOLD_HIDE_DEG && s.laserOn) {
        chip(ctx, 232, 22, 142, 24, 'F 上看不到反射光线', {
          fill: 'rgba(34,16,4,0.88)', stroke: 'rgba(255,178,92,0.85)', color: '#FFCF9A', fs: 9.8,
        })
      } else if (s.fold >= FOLD_HIDE_DEG && !s.laserOn) {
        chip(ctx, 232, 22, 172, 24, '激光笔关着，点开关打开', {
          fill: 'rgba(34,16,4,0.88)', stroke: 'rgba(255,178,92,0.85)', color: '#FFCF9A', fs: 9.8,
        })
      }
    }

    /* ---- 画布顶部标签与读数 ---- */
    tag(ctx, -282, -222, PHASE_TITLE[s.phase], {
      bg: 'rgba(12,18,23,0.86)', stroke: 'rgba(140,175,198,0.5)', color: '#E9F2F7', fs: 10.5, h: 24, padX: 12,
    })
    const readText = s.phase === 'build'
      ? `器材 ${cnt}/4`
      : `${s.laserOn ? '' : '激光关 · '}i = ${Math.round(s.angle)}°   r = ${Math.round(s.angle)}°   F 折角 ${Math.round(s.fold)}°`
    ctx.save()
    ctx.font = `800 10.5px ${FONT}`
    const rw = ctx.measureText(readText).width + 24
    ctx.restore()
    tag(ctx, 322 - rw, -222, readText, {
      bg: 'rgba(12,18,23,0.86)', stroke: 'rgba(140,175,198,0.5)', color: '#E9F2F7', fs: 10.5, h: 24, padX: 12,
    })

    /* ---- 画布底部提示 chip ---- */
    const cText = chipShort(s)
    ctx.save()
    ctx.font = `800 10.5px ${FONT}`
    const cw = Math.min(690, ctx.measureText(cText).width + 32)
    ctx.restore()
    chip(ctx, 0, 216, cw, 26, cText, {
      fill: 'rgba(12,18,23,0.88)',
      stroke: s.phase === 'done' ? 'rgba(120,224,150,0.75)' : 'rgba(140,175,198,0.5)',
      color: s.phase === 'done' ? '#9BEFB4' : '#E9F2F7',
      fs: 10.5,
    })

    ctx.restore()
  }

  /* ================= 右侧器材台与按钮文案 ================= */
  const s = S_.current
  const inst = s.installed
  const nextPart = PART_ORDER.find(k => !inst[k])
  const recorded = isRecordedOf(s)
  const recordDisabled = !!s.drag || recorded || !s.laserOn

  const phaseColor = {
    build: AMBER, measure: '#1565C0', fold: '#AD4E00', reverse: '#6A1B9A', done: GREEN,
  }[s.phase]
  const statusHead = statusHeadOf(s)
  const recordLabel = !s.laserOn
    ? '🔌 先打开激光笔开关'
    : recorded
      ? (compact ? `✓ ${Math.round(s.angle)}° 已记录` : `✓ 这一组（i = r = ${Math.round(s.angle)}°）已记录`)
      : (compact
        ? `📌 记录这一组数据（${Math.round(s.angle)}°）`
        : `📌 记录这一组数据（i = r = ${Math.round(s.angle)}°）`)

  const readCards = [
    { label: '入射角 i', value: `${Math.round(s.angle)}°`, color: AMBER },
    { label: '反射角 r', value: `${Math.round(s.angle)}°`, color: GREEN },
    { label: compact ? 'F 折角' : '纸板 F 折角', value: `${Math.round(s.fold)}°`, color: '#8A6D3B' },
  ]

  const dragCursor = s.phase === 'measure' || s.phase === 'fold' || s.phase === 'reverse' || s.phase === 'done' ? 'grab' : 'default'

  return (
    <div className="nbrl" style={{ ...styles.wrap, ...(compact && portrait ? styles.wrapStack : null) }}>
      <div className="nbrl-canvas" style={{ ...styles.pane, ...(compact && portrait ? styles.paneStack : null) }}>
        <div style={styles.canvasWrap}>
          <canvas
            ref={canvasRef}
            style={{ ...styles.canvas, cursor: dragCursor }}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            onPointerLeave={() => {
              const c = canvasRef.current
              if (c) c.style.cursor = baseCursor(S_.current)
            }}
          />
        </div>
      </div>

      <aside
        className="nbrl-bench"
        style={{
          ...styles.bench,
          ...(compact ? (portrait ? styles.benchStack : styles.benchCompact) : null),
        }}
      >
        <div style={styles.benchHead}>
          <span style={{ ...styles.benchTitle, ...(compact ? { fontSize: 12 } : null) }}>🧰 器材台</span>
          <span style={{ ...styles.benchSub, ...(compact ? { fontSize: 9 } : null) }}>
            {compact ? '点卡片装到左边' : '点卡片，装到左边场景'}
          </span>
        </div>

        <div style={{ ...styles.palGrid, ...(compact ? { gap: 4 } : null) }}>
          {PARTS.map(p => {
            const on = !!inst[p.key]
            const isNext = !on && p.key === nextPart && s.phase === 'build'
            const base = compact
              ? (on ? styles.palCardOnSmall : styles.palCardSmall)
              : (on ? styles.palCardOn : styles.palCard)
            return (
              <button
                key={p.key}
                type="button"
                data-part={p.key}
                className={`nbrl-part${on ? ' is-on' : ''}${isNext ? ' is-next' : ''}`}
                style={{ ...base, ...(isNext ? styles.palCardNext : null) }}
                onClick={() => install(p.key)}
                title={`${p.name}：${p.tip}`}
              >
                <PartThumb kind={p.key} small={compact && !portrait} />
                <span style={styles.palName}>{p.name}{on ? ' ✓' : ''}</span>
              </button>
            )
          })}
        </div>

        <div
          style={{
            ...styles.buildStatus,
            ...(compact ? { padding: '5px 7px', fontSize: 9.5, lineHeight: 1.5, gap: 1 } : null),
          }}
          data-role="status"
        >
          <b style={{ color: phaseColor, fontSize: compact ? 10.5 : 11 }}>{statusHead}</b>
          <span style={{ color: '#546E7A', lineHeight: 1.55 }}>{s.buildMsg}</span>
        </div>

        {s.phase === 'measure' && (
          <button
            type="button"
            className="nbrl-record"
            style={{ ...styles.primary, ...(recordDisabled ? styles.primaryBusy : null), ...(compact ? { fontSize: 10.5, padding: '6px 3px' } : null) }}
            disabled={recordDisabled}
            onClick={record}
          >
            {recordLabel}
          </button>
        )}

        {s.phase !== 'build' && !compact && (
          <div style={{ fontSize: 10.2, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8, padding: '5px 8px', lineHeight: 1.5 }}>
            🖱 装好后<b>激光笔随时可以拖动</b>改入射角（完成后也能拖），点笔身上的<b>红色开关</b>可以开 / 关激光。
          </div>
        )}

        {s.phase !== 'build' && (
          <div style={styles.readRow}>
            {readCards.map(c => (
              <div key={c.label} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8.5 } : null) }}>
                <span>{c.label}</span>
                <b style={{ color: c.color, fontSize: compact ? 10.5 : 13 }}>{c.value}</b>
              </div>
            ))}
          </div>
        )}

        {s.phase !== 'build' && (
          <div style={styles.tableBox}>
            <div style={styles.tableTitle}>📒 数据记录（至少 3 组）</div>
            <table style={{ ...styles.table, ...(compact ? { fontSize: 9.5 } : null) }}>
              <thead>
                <tr>
                  <th style={styles.th}>#</th>
                  <th style={styles.th}>入射角 i</th>
                  <th style={styles.th}>反射角 r</th>
                  {!compact && <th style={styles.th}>比较</th>}
                </tr>
              </thead>
              <tbody>
                {s.rows.length === 0 && (
                  <tr>
                    <td colSpan={compact ? 3 : 4} style={styles.tdEmpty}>
                      还没有数据：拖激光笔换角度 → 点「记录这一组数据」
                    </td>
                  </tr>
                )}
                {s.rows.map(r => (
                  <tr key={r.no}>
                    <td style={styles.td}>{r.no}</td>
                    <td style={{ ...styles.td, color: AMBER, fontWeight: 700 }}>{r.i}°</td>
                    <td style={{ ...styles.td, color: GREEN, fontWeight: 700 }}>{r.r}°</td>
                    {!compact && <td style={{ ...styles.td, color: GREEN, fontWeight: 700 }}>r = i ✓</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {s.phase === 'done' && (
          <div style={styles.conclusion} data-role="conclusion">
            <b style={{ color: GREEN }}>结论：</b>{REFLECTION_LAW}
          </div>
        )}

        <button type="button" className="nbrl-reset" style={styles.resetBtn} onClick={reset}>↺ 重新开始</button>
      </aside>
    </div>
  )
}

const styles = {
  wrap: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#10151A' },
  wrapStack: { flexDirection: 'column' },
  pane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },
  paneStack: { flex: '0 0 auto', height: '42vh', minHeight: 240 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvas: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 12, background: '#141A20', touchAction: 'none' },
  /* 右侧器材台（对齐 BoilingWater 器材台样式） */
  bench: {
    width: 236,
    flex: '0 0 236px',
    minHeight: 0,
    background: '#fff',
    borderLeft: '1px solid #DDE5ED',
    boxShadow: '-6px 0 18px rgba(38,50,56,0.04)',
    display: 'flex',
    flexDirection: 'column',
    padding: '10px 10px 8px',
    boxSizing: 'border-box',
    gap: 8,
    overflowY: 'auto',
  },
  benchCompact: {
    width: 180,
    flex: '0 0 180px',
    padding: '6px 7px 42px',
    gap: 5,
  },
  benchStack: {
    width: '100%',
    flex: '1 1 auto',
    minHeight: 0,
    borderLeft: 'none',
    borderTop: '1px solid #DDE5ED',
    boxShadow: '0 -6px 18px rgba(38,50,56,0.06)',
  },
  benchHead: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 6 },
  benchTitle: { fontSize: 13.5, fontWeight: 800, color: '#263238' },
  benchSub: { fontSize: 10, color: '#90A4AE' },
  palGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 },
  palCard: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 1,
    border: '1px solid #DDE5ED',
    background: '#FAFCFE',
    color: '#37474F',
    borderRadius: 8,
    padding: '5px 6px 4px',
    fontSize: 11.5,
    fontWeight: 700,
    cursor: 'pointer',
    position: 'relative',
    fontFamily: 'inherit',
  },
  palCardOn: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 1,
    border: '1px solid #A5D6A7',
    background: '#F1F8E9',
    color: '#2E7D32',
    borderRadius: 8,
    padding: '5px 6px 4px',
    fontSize: 11.5,
    fontWeight: 700,
    cursor: 'pointer',
    position: 'relative',
    fontFamily: 'inherit',
  },
  palCardSmall: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 0,
    border: '1px solid #DDE5ED',
    background: '#FAFCFE',
    color: '#37474F',
    borderRadius: 7,
    padding: '2px 3px 1px',
    fontSize: 9.5,
    lineHeight: 1.15,
    fontWeight: 700,
    cursor: 'pointer',
    position: 'relative',
    fontFamily: 'inherit',
  },
  palCardOnSmall: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 0,
    border: '1px solid #A5D6A7',
    background: '#F1F8E9',
    color: '#2E7D32',
    borderRadius: 7,
    padding: '2px 3px 1px',
    fontSize: 9.5,
    lineHeight: 1.15,
    fontWeight: 700,
    cursor: 'pointer',
    position: 'relative',
    fontFamily: 'inherit',
  },
  palCardNext: {
    border: '1px solid #FFB74D',
    background: '#FFF8EF',
    boxShadow: '0 0 0 2px rgba(255,152,0,0.16)',
  },
  palName: { textAlign: 'center', whiteSpace: 'nowrap' },
  thumbCanvas: { width: '100%', height: 'auto', aspectRatio: '96 / 44', display: 'block', pointerEvents: 'none' },
  thumbCanvasSmall: { width: 'auto', height: 24, aspectRatio: '96 / 44', display: 'block', margin: '0 auto', pointerEvents: 'none' },
  buildStatus: {
    background: '#F8FAFC',
    border: '1px solid #E3EAF2',
    borderRadius: 8,
    padding: '7px 9px',
    fontSize: 10.5,
    lineHeight: 1.6,
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
  },
  primary: {
    width: '100%',
    border: '1px solid #FB8C00',
    background: '#FFF3E0',
    color: '#E65100',
    borderRadius: 8,
    padding: '8px 6px',
    fontSize: 12,
    fontWeight: 800,
    cursor: 'pointer',
    fontFamily: 'inherit',
  },
  primaryBusy: { opacity: 0.55, cursor: 'not-allowed' },
  readRow: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 },
  readCard: { display: 'flex', flexDirection: 'column', gap: 2, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '5px 7px', fontSize: 10, color: '#78909C', minWidth: 0 },
  tableBox: { display: 'flex', flexDirection: 'column', gap: 4 },
  tableTitle: { fontSize: 11, fontWeight: 800, color: '#1565C0' },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: 10.5, tableLayout: 'fixed' },
  th: {
    background: '#EAF2FC',
    color: '#1565C0',
    fontWeight: 800,
    padding: '4px 2px',
    border: '1px solid #C9DAF0',
    textAlign: 'center',
    whiteSpace: 'nowrap',
  },
  td: { padding: '3px 2px', border: '1px solid #DDE6F0', textAlign: 'center', whiteSpace: 'nowrap' },
  tdEmpty: { padding: '7px 6px', border: '1px solid #DDE6F0', textAlign: 'center', color: '#90A4AE', fontSize: 10, lineHeight: 1.5, whiteSpace: 'normal' },
  conclusion: {
    background: '#F1F8E9',
    border: '1px solid #C5E1A5',
    borderRadius: 8,
    padding: '7px 9px',
    fontSize: 10.5,
    lineHeight: 1.6,
    color: '#2E4A1A',
  },
  resetBtn: {
    width: '100%',
    marginTop: 'auto',
    border: '1px solid #CFD8DC',
    background: '#FAFCFE',
    color: '#455A64',
    borderRadius: 8,
    padding: '7px 6px',
    fontSize: 11.5,
    fontWeight: 700,
    cursor: 'pointer',
    fontFamily: 'inherit',
    flexShrink: 0,
  },
}