import { useEffect, useRef, useState } from 'react'
import { useCompactUI } from '../utils/compactUI'
import { chip } from './brownianRig'
import {
  ANGLE_MIN, ANGLE_MAX, ANGLE_STEP, FOLD_SEEN_MIN, FOLD_MAX, REFLECTION_LAW,
  clampAngle, outerPoint, foldProject, foldVisibility, nextDockAngle,
} from './reflectionLawModel'

/**
 * NbReflectionLab — 「光的反射定律」Tab2 自己动手 · 写实器材实验台（720×480 设计画布）
 *
 * 器材 1:1（1 cm = 12 px）：
 *  - 可折转白色硬纸板 E/F：合起来 32 cm × 22 cm（每半 16 cm × 22 cm），绕中缝 ON 折转；
 *  - 量角器印在纸板上：半径 6.5 cm（0~180°，每 5° 一小格、每 30° 标数字，90° 在法线顶端）；
 *  - 平面镜：放在纸板底边 O 点前的桌面上的银色镜片（约 10 cm × 2 cm 透视）；
 *  - 红色激光笔：15 cm × 1.5 cm，带金属头、红色按键、黄色警示标、支架与旋钮；
 *  - 黑色塑料支脚一对，纸板立在桌面上。
 *
 * 学生动手流程：
 *  ① 测三组：拖动激光笔（或点「转一档」）改变入射角（15°~65°，每 5° 一档，停靠 30°/45°/60°），
 *     点「记录数据」至少记 3 组（i 与 r 由同一状态量给出，r = i）；
 *  ② 折转纸板 F：按住纸板 F 向左拖动（或点主按钮），绕 ON 向后折转 ≥ 40° → F 上看不到反射光线；
 *     折回原平面，反射光线重新出现 → 三线共面；
 *  ③ 光路可逆：点主按钮把激光笔移到 B 侧沿原反射光线射入 → 反射光沿原入射光线射出；
 *  ④ 归纳结论，展示光的反射定律。
 */

const DESIGN_W = 720
const DESIGN_H = 480
const FONT = '"PingFang SC","Microsoft YaHei",system-ui'
const CM = 12 /* 1 cm = 12 px */

const O = { x: 0, y: 132 }
const BOARD = { e: -16 * CM, f: 16 * CM, top: -22 * CM, bot: 132 } /* 32×22 cm */
const RAY_LEN = 17 * CM /* 17 cm = 204 px */
const PROTO_R = 6.5 * CM /* 量角器半径 78 px */
const LASER_LEN = 15 * CM /* 激光笔 180 px */
const LASER_W = 1.5 * CM /* 直径 18 px */
const ARC_R = 54

const AMBER = '#EF6C00'
const GREEN = '#2E7D32'

const PHASE_TITLE = {
  measure: '① 拖动激光笔，测三组数据',
  fold: '② 拖动纸板 F 绕 ON 向后折',
  reverse: '③ 让光沿原反射方向射入（光路可逆）',
  done: '④ 归纳光的反射定律',
}

const OBSERVE = {
  measure: [
    '入射角 i、反射角 r 都是光线与法线 ON 的夹角，不是与镜面的夹角。',
    '激光紧贴粗糙纸板射出，光在纸板上发生漫反射，才能在板上看到红色光路。',
    '改变入射角多测几组（至少 3 组），寻找普遍规律；只测一组有偶然性。',
    '反射角随入射角增大而增大，且每次 r = i；两束光分居法线两侧。',
  ],
  fold: [
    '纸板必须与镜面垂直放置，ON 垂直于镜面，折转轴 ON 就是法线。',
    '只把纸板 F 沿 ON 向后折转；镜面、入射光线、入射点 O 都保持不动。',
    '折转后 F 上看不到反射光线，但反射并没有消失——反射光线仍在 E 板所在平面内。',
    '折回原平面，反射光线重新出现在 F 上 → 三线共面。',
  ],
  reverse: [
    '先让光沿 AO 射入、沿 OB 射出；再把激光移到 B 侧，沿 BO 射向 O 点。',
    '第二次的入射光线是第一次的反射光线，第二次的反射光线是第一次的入射光线。',
    '两次反射都满足 r = i；光路可逆对所有反射现象都成立。',
  ],
  done: [],
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const lerp = (a, b, t) => a + (b - a) * t
const ease = t => {
  const u = clamp(t, 0, 1)
  return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2
}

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

/** 写实激光笔：金属笔头 + 黑色笔身 + 红色按键 + 黄色警示标 + 支架旋钮 */
function drawLaserReal(ctx, tip, target, alpha = 1) {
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
  /* 红色按键 */
  ctx.fillStyle = '#C62828'
  ctx.beginPath(); ctx.roundRect(-L + 58, -W / 2 - 3.2, 22, 4.8, 2.4); ctx.fill()
  ctx.strokeStyle = 'rgba(70,16,16,0.85)'; ctx.lineWidth = 0.9; ctx.stroke()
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
  /* 出光口 */
  ctx.fillStyle = '#262C32'
  ctx.beginPath(); ctx.ellipse(0, 0, 2.2, 4.8, 0, 0, Math.PI * 2); ctx.fill()
  const ag = ctx.createRadialGradient(3, 0, 0, 3, 0, 17)
  ag.addColorStop(0, 'rgba(255,92,72,0.92)')
  ag.addColorStop(0.42, 'rgba(255,74,58,0.42)')
  ag.addColorStop(1, 'rgba(255,74,58,0)')
  ctx.fillStyle = ag
  ctx.beginPath(); ctx.arc(3, 0, 17, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#FFF4F0'
  ctx.beginPath(); ctx.arc(1.2, 0, 2.5, 0, Math.PI * 2); ctx.fill()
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
  ctx.lineWidth = 3.4
  ctx.strokeStyle = 'rgba(255,250,242,0.9)'
  ctx.strokeText(label, lx, ly)
  ctx.fillStyle = color
  ctx.fillText(label, lx, ly)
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

function drawFeet(ctx) {
  ctx.save()
  for (const side of [-1, 1]) {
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
  }
  ctx.restore()
}

function drawBoardReal(ctx, fold) {
  /* 落在墙面上的浅影 */
  ctx.save()
  ctx.fillStyle = 'rgba(40,60,80,0.08)'
  ctx.beginPath(); ctx.roundRect(-186, -122, 380, 262, 6); ctx.fill()
  ctx.restore()

  /* ---- 纸板 E（左半，固定） ---- */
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
  ctx.fillStyle = '#8B7C66'
  ctx.font = `800 9.5px ${FONT}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText('纸板 E', BOARD.e + 10, O.y - 20)
  ctx.restore()

  /* ---- 纸板 F（右半，绕 ON 折转） ---- */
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

  /* ---- 法线 ON（印在纸板上的中缝虚线） + 活页环 ---- */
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
  /* N / O 标注（白描边保证压在线/镜面上也看得清） */
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `800 10.5px ${FONT}`
  ctx.lineWidth = 3.4
  ctx.strokeStyle = 'rgba(255,255,255,0.88)'
  ctx.strokeText('N（法线）', 0, BOARD.top - 14)
  ctx.fillStyle = '#3B5468'
  ctx.fillText('N（法线）', 0, BOARD.top - 14)
  ctx.font = `800 11.5px ${FONT}`
  ctx.textAlign = 'right'
  ctx.strokeText('O', -10, O.y - 11)
  ctx.fillStyle = '#2F3A42'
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
  /* 标注 */
  ctx.font = `700 9px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'
  ctx.lineWidth = 3
  ctx.strokeText('平面镜', 0, 172)
  ctx.fillStyle = '#54646F'
  ctx.fillText('平面镜', 0, 172)
  ctx.restore()
}

/* ================= 状态辅助（纯函数） ================= */

function isRecordedOf(s) {
  return s.rows.some(r => r.i === Math.round(s.angle))
}

function watchFold(s) {
  if (s.fold >= FOLD_SEEN_MIN) s.foldSeen = true
  if (s.foldSeen && s.fold <= 4) s.unfoldSeen = true
}

function chipShort(s) {
  if (s.phase === 'measure') {
    if (isRecordedOf(s)) {
      if (s.rows.length >= 3) return '三组数据都满足 r = i → 下一步：折转纸板 F，验证三线共面'
      return `已记录第 ${s.rows.length} 组（i = r = ${Math.round(s.angle)}°）→ 再换一个入射角，测满 3 组`
    }
    return `拖动激光笔（或点「转一档」）改变入射角，现在 ${Math.round(s.angle)}° → 点「记录数据」`
  }
  if (s.phase === 'fold') {
    if (!s.foldSeen) return '按住纸板 F 向左拖动，绕 ON 向后折转（折角超过 40°）'
    if (!s.unfoldSeen) return 'F 上看不到反射光线 → 折回纸板 F，反射光线重新出现'
    return '折转看不到、折回又看到：只有 E、F 在同一平面，F 上才看得到反射光线 → 三线共面'
  }
  if (s.phase === 'reverse') {
    return s.revOn
      ? '入射光沿 BO、反射光沿 OA → 两束光交换路径：在反射现象中光路可逆'
      : '点「沿原反射方向射入」：激光笔移到 B 侧，沿 BO 射向 O 点'
  }
  return '结论：三线共面 · 两线分居 · 反射角等于入射角（r = i）· 在反射现象中光路可逆'
}

function tipOf(s) {
  if (s.phase === 'measure') {
    if (!isRecordedOf(s)) {
      return s.rows.length === 0
        ? `拖动激光笔（或沿光线拖动）改变入射角：现在 i = ${Math.round(s.angle)}°。光贴着纸板 E 射到 O 点，点「记录第 1 组数据」。`
        : `现在 i = ${Math.round(s.angle)}°。换一个还没测过的角度，记录第 ${s.rows.length + 1} 组（至少 3 组）。`
    }
    if (s.rows.length >= 3) return '3 组数据都满足 r = i，且两线分居法线两侧。下一步：把纸板 F 沿 ON 向后折转，验证三线是否共面。'
    const nx = nextDockAngle(s.rows)
    return `已记录第 ${s.rows.length} 组：i = r = ${Math.round(s.angle)}°。点「换个角度」转到 ${nx}°（也可直接拖激光笔），再记录下一组。`
  }
  if (s.phase === 'fold') {
    if (!s.foldSeen) return `按住纸板 F 向左拖（或点主按钮），使它绕 ON 向后折转超过 ${FOLD_SEEN_MIN}°：观察纸板 F 上还能不能看到反射光线。`
    if (!s.unfoldSeen) return 'F 上看不到反射光线，说明反射光线并没有随 F 折走，它仍在 E 板所在平面内。把 F 折回原平面，反射光线又出现了。'
    return '折转看不到、折回又看到 → 反射光线、入射光线和法线在同一平面内（三线共面）。继续验证光路是否可逆。'
  }
  if (s.phase === 'reverse') {
    if (!s.revOn) return '点主按钮：激光笔移到 B 侧，沿原来反射光线的方向（BO）射向 O 点，看反射光沿什么方向射出。'
    return '沿 BO 射入的光，反射后沿 OA 射出——恰好沿原来入射光的反方向。两束光交换路径：在反射现象中光路可逆。'
  }
  return REFLECTION_LAW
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
    phase: 'measure',      // measure | fold | reverse | done
    angle: 30,             // 入射角（度），15~70，每 5° 一档
    fold: 0,               // 纸板 F 折角（度）
    foldSeen: false,       // 已折到 ≥40°（看到 F 上看不到光）
    unfoldSeen: false,     // 已折回原平面（反射光线重新出现）
    rows: [],              // { no, i, r }
    anim: null,            // { type: 'angle'|'fold'|'rev', from?, to?, t, dur }
    revOn: false,
    revProg: 0,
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

    let last = performance.now()
    const loop = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      const s = S_.current
      s.clock = now / 1000
      stepAnim(dt)
      draw(ctx, R.current)
      const key = `${s.phase}|${Math.round(s.angle)}|${Math.round(s.fold)}|${s.rows.length}|${s.foldSeen ? 1 : 0}|${s.unfoldSeen ? 1 : 0}|${s.revOn ? 1 : 0}|${s.anim ? s.anim.type : ''}|${s.revProg.toFixed(2)}`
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

  /* ---------------- 时间线 ---------------- */
  function stepAnim(dt) {
    const s = S_.current
    const a = s.anim
    if (!a) return
    a.t += dt
    const u = Math.min(1, a.t / a.dur)
    const v = ease(u)
    if (a.type === 'angle') {
      s.angle = a.from + (a.to - a.from) * v
    } else if (a.type === 'fold') {
      s.fold = a.from + (a.to - a.from) * v
      watchFold(s)
    } else if (a.type === 'rev') {
      s.revProg = v
    }
    if (u >= 1) {
      if (a.type === 'angle') s.angle = a.to
      if (a.type === 'fold') { s.fold = a.to; watchFold(s) }
      if (a.type === 'rev') { s.revProg = 1; s.revOn = true }
      s.anim = null
    }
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

  const recorded = isRecordedOf(S_.current)
  const nextAngle = nextDockAngle(S_.current.rows)

  function animateAngleTo(to) {
    const s = S_.current
    if (to === undefined || s.anim) return
    if (Math.abs(to - s.angle) < 0.01) return
    s.anim = { type: 'angle', from: s.angle, to, t: 0, dur: 0.55 }
    bump()
  }

  function animateFoldTo(to) {
    const s = S_.current
    if (s.anim) return
    if (Math.abs(to - s.fold) < 0.01) return
    s.anim = { type: 'fold', from: s.fold, to, t: 0, dur: 0.95 }
    bump()
  }

  function record() {
    const s = S_.current
    if (s.phase !== 'measure' || s.anim || s.drag) return
    if (isRecordedOf(s)) return
    const i = Math.round(s.angle)
    s.rows.push({ no: s.rows.length + 1, i, r: i })
    bump()
  }

  function goFold() {
    const s = S_.current
    s.phase = 'fold'
    s.fold = 0
    s.foldSeen = false
    s.unfoldSeen = false
    s.anim = null
    s.drag = null
    bump()
  }

  function goReverse() {
    const s = S_.current
    s.phase = 'reverse'
    s.fold = 0
    s.anim = null
    s.drag = null
    s.revOn = false
    s.revProg = 0
    bump()
  }

  function goDone() {
    const s = S_.current
    s.phase = 'done'
    bump()
  }

  function reset() {
    const s = S_.current
    s.phase = 'measure'
    s.angle = 30
    s.fold = 0
    s.foldSeen = false
    s.unfoldSeen = false
    s.rows = []
    s.anim = null
    s.revOn = false
    s.revProg = 0
    s.drag = null
    bump()
  }

  /* 主按钮：记录 → 换角度 → 折转 → 折回 → 换向 → 归纳 → 重新做一次 */
  function primary() {
    const s = S_.current
    if (s.anim) return
    if (s.phase === 'measure') {
      if (!isRecordedOf(s)) { record(); return }
      if (s.rows.length < 3) {
        const nx = nextDockAngle(s.rows)
        if (nx !== undefined) animateAngleTo(nx)
        return
      }
      goFold()
      return
    }
    if (s.phase === 'fold') {
      if (!s.foldSeen) { animateFoldTo(FOLD_MAX); return }
      if (!s.unfoldSeen) { animateFoldTo(0); return }
      goReverse()
      return
    }
    if (s.phase === 'reverse') {
      if (!s.revOn) {
        s.revProg = 0
        s.anim = { type: 'rev', t: 0, dur: 0.95 }
        bump()
        return
      }
      goDone()
      return
    }
    reset()
  }

  /* ---------------- 指针事件 ---------------- */
  function onDown(ev) {
    const s = S_.current
    if (s.anim) return
    const p = toDesign(ev)
    if (s.phase === 'measure') {
      const A = outerPoint(O, s.angle, -1, RAY_LEN)
      const dir = { x: (O.x - A.x) / RAY_LEN, y: (O.y - A.y) / RAY_LEN }
      const tail = { x: A.x - dir.x * LASER_LEN, y: A.y - dir.y * LASER_LEN }
      const hitLaser = distSeg(p.x, p.y, tail, A) < 22 || Math.hypot(p.x - A.x, p.y - A.y) < 42
      const hitBeam = distSeg(p.x, p.y, A, O) < 18
      if (hitLaser || hitBeam) {
        s.drag = { type: 'laser' }
        try { canvasRef.current.setPointerCapture(ev.pointerId) } catch { /* 忽略 */ }
        ev.preventDefault()
        bump()
      }
      return
    }
    if (s.phase === 'fold') {
      if (p.x > 2 && p.x < 212 && p.y > BOARD.top - 8 && p.y < O.y + 6) {
        s.drag = { type: 'fold', startX: p.x, startFold: s.fold }
        try { canvasRef.current.setPointerCapture(ev.pointerId) } catch { /* 忽略 */ }
        ev.preventDefault()
        bump()
      }
    }
  }

  function onMove(ev) {
    const s = S_.current
    if (!s.drag) return
    const p = toDesign(ev)
    if (s.drag.type === 'laser') {
      const dx = O.x - p.x
      const dy = O.y - p.y
      if (dy < 8) return
      const raw = (Math.atan2(dx, dy) * 180) / Math.PI
      s.angle = clamp(Math.round(raw), ANGLE_MIN, ANGLE_MAX)
    } else if (s.drag.type === 'fold') {
      const f = clamp(s.drag.startFold + (s.drag.startX - p.x) * 0.55, 0, 70)
      s.fold = Math.round(f)
      watchFold(s)
    }
  }

  function onUp() {
    const s = S_.current
    if (!s.drag) return
    if (s.drag.type === 'laser') s.angle = clampAngle(s.angle, ANGLE_STEP)
    s.drag = null
    bump()
  }

  /* ================= 画布渲染 ================= */
  function drawBackdrop(ctx, W, H) {
    const lx = -Math.max(360, W / 2 + 10)
    const rx = Math.max(360, W / 2 + 10)
    const top = -Math.max(240, H / 2 + 10)
    const bot = Math.max(240, H / 2 + 10)
    const wall = ctx.createLinearGradient(0, top, 0, O.y + 4)
    wall.addColorStop(0, '#FAFCFE')
    wall.addColorStop(1, '#EDF3F7')
    ctx.fillStyle = wall
    ctx.fillRect(lx, top, rx - lx, O.y + 4 - top)
    const desk = ctx.createLinearGradient(0, O.y + 4, 0, bot)
    desk.addColorStop(0, '#DCEAF1')
    desk.addColorStop(1, '#C6DCE8')
    ctx.fillStyle = desk
    ctx.fillRect(lx, O.y + 4, rx - lx, bot - O.y - 4)
    ctx.beginPath()
    ctx.moveTo(lx, O.y + 4); ctx.lineTo(rx, O.y + 4)
    ctx.strokeStyle = 'rgba(255,255,255,0.92)'
    ctx.lineWidth = 2
    ctx.stroke()
  }

  function draw(ctx, R) {
    const s = S_.current
    const W = R.W
    const H = R.H
    ctx.fillStyle = '#F5F9FC'
    ctx.fillRect(0, 0, W, H)
    ctx.save()
    ctx.translate(W / 2, H / 2)

    drawBackdrop(ctx, W, H)
    drawFeet(ctx)
    drawBoardReal(ctx, s.fold)
    drawMirror(ctx)

    /* ---- 光路与激光笔：正常态 / 换向态 ---- */
    const A = outerPoint(O, s.angle, -1, RAY_LEN)
    const B = outerPoint(O, s.angle, 1, RAY_LEN)
    const vis = foldVisibility(s.fold)
    let reversed = false
    let alphaOld = 1
    let prog = 1
    let revAlpha = 1
    if (s.phase === 'reverse') {
      if (s.revOn) {
        reversed = true
      } else if (s.anim && s.anim.type === 'rev') {
        if (s.revProg < 0.4) alphaOld = 1 - s.revProg / 0.4
        else {
          reversed = true
          revAlpha = clamp((s.revProg - 0.4) / 0.6, 0, 1)
          prog = revAlpha
        }
      }
    }

    if (!reversed) {
      if (alphaOld > 0.01) {
        drawBeam(ctx, A, O, 1, alphaOld)
        drawBeam(ctx, O, B, 1, vis * alphaOld)
        drawLaserReal(ctx, A, O, alphaOld)
        drawSpot(ctx, O, alphaOld)
        drawAngleArc(ctx, -1, s.angle, AMBER, `i = ${Math.round(s.angle)}°`, alphaOld)
        drawAngleArc(ctx, 1, s.angle, GREEN, `r = ${Math.round(s.angle)}°`, vis * alphaOld)
      }
    } else {
      drawBeam(ctx, B, O, prog, revAlpha)
      drawBeam(ctx, O, A, prog, revAlpha)
      drawLaserReal(ctx, B, O, revAlpha)
      drawSpot(ctx, O, clamp(prog * 2, 0, 1) * revAlpha)
      drawAngleArc(ctx, 1, s.angle, AMBER, `i = ${Math.round(s.angle)}°`, revAlpha)
      drawAngleArc(ctx, -1, s.angle, GREEN, `r = ${Math.round(s.angle)}°`, revAlpha)
    }

    /* 光线文字标注 */
    if (alphaOld > 0.3 && !reversed) {
      const IN = outerPoint(O, s.angle, -1, RAY_LEN * 0.68)
      ctx.save()
      ctx.font = `800 10.5px ${FONT}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.lineWidth = 3.2
      ctx.strokeStyle = 'rgba(255,255,255,0.88)'
      ctx.globalAlpha = alphaOld
      ctx.strokeText('入射光线', IN.x - 22, IN.y - 2)
      ctx.fillStyle = '#B71C1C'
      ctx.fillText('入射光线', IN.x - 22, IN.y - 2)
      if (vis > 0.3) {
        const OUT = outerPoint(O, s.angle, 1, RAY_LEN * 0.68)
        ctx.globalAlpha = vis * alphaOld
        ctx.strokeText('反射光线', OUT.x + 22, OUT.y - 2)
        ctx.fillStyle = '#1B5E20'
        ctx.fillText('反射光线', OUT.x + 22, OUT.y - 2)
      }
      ctx.restore()
    } else if (reversed && revAlpha > 0.3) {
      const IN = outerPoint(O, s.angle, 1, RAY_LEN * 0.68)
      const OUT = outerPoint(O, s.angle, -1, RAY_LEN * 0.68)
      ctx.save()
      ctx.font = `800 10.5px ${FONT}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.lineWidth = 3.2
      ctx.strokeStyle = 'rgba(255,255,255,0.88)'
      ctx.globalAlpha = revAlpha
      ctx.strokeText('入射光线', IN.x + 22, IN.y - 2)
      ctx.fillStyle = '#B71C1C'
      ctx.fillText('入射光线', IN.x + 22, IN.y - 2)
      ctx.strokeText('反射光线', OUT.x - 22, OUT.y - 2)
      ctx.fillStyle = '#1B5E20'
      ctx.fillText('反射光线', OUT.x - 22, OUT.y - 2)
      ctx.restore()
    }

    /* ---- 折转阶段的指示 ---- */
    if (s.phase === 'fold') {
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
        ctx.fillStyle = `rgba(190,100,10,${a})`
        ctx.font = `800 9.5px ${FONT}`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText('按住向左拖', 212, 102)
        ctx.restore()
      }
      if (s.fold > 18) {
        chip(ctx, 232, 22, 142, 24, 'F 上看不到反射光线', {
          fill: '#FFF3E0', stroke: '#F0A75A', color: '#AD4E00', fs: 9.8,
        })
      }
    }

    /* ---- 画布顶部标签与读数 ---- */
    tag(ctx, -282, -226, PHASE_TITLE[s.phase], {
      bg: 'rgba(255,255,255,0.95)', stroke: 'rgba(120,144,156,0.5)', color: '#37474F', fs: 10.5, h: 24,
    })
    const readText = `i = ${Math.round(s.angle)}°   r = ${Math.round(s.angle)}°   F 折角 ${Math.round(s.fold)}°`
    ctx.save()
    ctx.font = `800 10.5px ${FONT}`
    const rw = ctx.measureText(readText).width + 22
    ctx.restore()
    tag(ctx, 348 - rw, -226, readText, {
      bg: 'rgba(255,255,255,0.95)', stroke: 'rgba(120,144,156,0.5)', color: '#37474F', fs: 10.5, h: 24,
    })

    /* ---- 画布底部提示 chip ---- */
    const cText = chipShort(s)
    ctx.save()
    ctx.font = `800 10.5px ${FONT}`
    const cw = Math.min(688, ctx.measureText(cText).width + 30)
    ctx.restore()
    chip(ctx, 0, 214, cw, 25, cText, {
      fill: 'rgba(255,255,255,0.95)',
      stroke: s.phase === 'done' ? 'rgba(46,125,50,0.6)' : 'rgba(120,144,156,0.45)',
      color: s.phase === 'done' ? '#1B5E20' : '#37474F',
      fs: 10.5,
    })

    ctx.restore()
  }

  /* ================= 侧栏与按钮文案 ================= */
  const s = S_.current
  const idleBusy = !!s.anim

  let primaryLabel
  if (s.phase === 'measure') {
    if (!recorded) primaryLabel = `📌 记录第 ${s.rows.length + 1} 组数据（i = r = ${Math.round(s.angle)}°）`
    else if (s.rows.length < 3) primaryLabel = `➡ 换个角度（→ ${nextAngle}°）`
    else primaryLabel = '➡ 折转纸板 F，验证三线共面'
  } else if (s.phase === 'fold') {
    if (idleBusy) primaryLabel = '纸板 F 折转中…'
    else if (!s.foldSeen) primaryLabel = `📐 向后折转纸板 F（→ ${FOLD_MAX}°）`
    else if (!s.unfoldSeen) primaryLabel = '↩ 折回纸板 F，看反射光线回来'
    else primaryLabel = '➡ 继续：探究光路可逆'
  } else if (s.phase === 'reverse') {
    if (idleBusy) primaryLabel = '激光笔移到 B 侧…'
    else if (!s.revOn) primaryLabel = '🔁 让光沿原反射方向射入 O 点'
    else primaryLabel = '🏁 归纳光的反射定律'
  } else {
    primaryLabel = '↺ 重新做一次'
  }

  const ghostDisabled = idleBusy || nextAngle === undefined || nextAngle === Math.round(s.angle)
  const ghostMeasure = `🔦 转一档${nextAngle !== undefined ? `（→ ${nextAngle}°）` : ''}`
  const ghostFold = !s.foldSeen ? `📐 自动折转 F 板（→ ${FOLD_MAX}°）` : '↩ 折回纸板 F'

  const readCards = [
    { label: '入射角 i', value: `${Math.round(s.angle)}°`, color: AMBER },
    { label: '反射角 r', value: `${Math.round(s.angle)}°`, color: GREEN },
    { label: '纸板 F 折角', value: `${Math.round(s.fold)}°`, color: '#8A6D3B' },
  ]

  const obs = OBSERVE[s.phase] || []

  return (
    <div className="nbrl" style={{ ...styles.wrap, ...(compact && portrait ? styles.wrapStack : null) }}>
      <div className="nbrl-canvas" style={{ ...styles.pane, ...(compact && portrait ? styles.paneStack : null) }}>
        <div style={styles.canvasWrap}>
          <canvas
            ref={canvasRef}
            style={{
              ...styles.canvas,
              cursor: (s.phase === 'measure' || s.phase === 'fold') && !s.anim ? 'grab' : 'default',
            }}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
          />
        </div>
      </div>

      <aside style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
        <div style={styles.sideScroll}>
          <div style={styles.head}>
            <div>
              <div style={{ ...styles.title, ...(compact ? { fontSize: 13.5 } : null) }}>
                {compact ? '🔦 光的反射定律' : '🔦 光的反射定律 · 自己动手'}
              </div>
              <div style={{ ...styles.sub, ...(compact ? { fontSize: 10.5 } : null) }}>{PHASE_TITLE[s.phase]}</div>
            </div>
            <span style={styles.badge}>八年级上册</span>
          </div>

          <div style={styles.readRow}>
            {readCards.map(c => (
              <div key={c.label} style={styles.readCard}>
                <span>{c.label}</span>
                <b style={{ color: c.color, fontSize: 13 }}>{c.value}</b>
              </div>
            ))}
          </div>

          <div style={styles.btnCol}>
            <button
              type="button"
              style={{ ...styles.primary, ...(idleBusy ? styles.primaryBusy : null) }}
              disabled={idleBusy}
              onClick={primary}
            >
              {primaryLabel}
            </button>
            <div style={styles.btnRow}>
              {(s.phase === 'measure' || s.phase === 'fold') && (
                <button
                  type="button"
                  style={{
                    ...styles.ghost,
                    ...(s.phase === 'measure' && ghostDisabled ? styles.primaryBusy : null),
                  }}
                  disabled={s.phase === 'measure' ? ghostDisabled : idleBusy || (s.phase === 'fold' && s.unfoldSeen)}
                  onClick={() => {
                    if (s.phase === 'measure') animateAngleTo(nextAngle)
                    else if (s.phase === 'fold') animateFoldTo(s.foldSeen ? 0 : FOLD_MAX)
                  }}
                >
                  {s.phase === 'measure' ? ghostMeasure : ghostFold}
                </button>
              )}
              <button type="button" style={{ ...styles.ghost, flex: '0 0 88px' }} onClick={reset}>
                ↺ 重新开始
              </button>
            </div>
          </div>

          <div style={{
            ...styles.tip,
            ...(s.phase === 'done' ? styles.tipDone : null),
          }}>
            {s.phase === 'done' ? <b style={{ color: '#2E7D32' }}>结论：</b> : <b>当前：</b>}
            {tipOf(s)}
          </div>

          {obs.length > 0 && (
            <Section title="观察要点" color="#2E7D32">
              <ul style={styles.ul}>
                {obs.map((line, i) => <li key={i}>{line}</li>)}
              </ul>
            </Section>
          )}

          <Section title="数据记录（入射角与反射角）" color="#1565C0">
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={{ ...styles.th, width: '15%' }}>序号</th>
                  <th style={{ ...styles.th, width: '22%' }}>入射角 i</th>
                  <th style={{ ...styles.th, width: '22%' }}>反射角 r</th>
                  <th style={{ ...styles.th, width: '41%' }}>比较</th>
                </tr>
              </thead>
              <tbody>
                {s.rows.length === 0 && (
                  <tr>
                    <td colSpan={4} style={{ ...styles.td, whiteSpace: 'normal', lineHeight: 1.55, padding: '10px 8px', color: '#90A4AE', textAlign: 'center', fontSize: 10.5 }}>
                      还没有数据：拖激光笔换入射角 → 点「记录第 1 组数据」（至少记 3 组）
                    </td>
                  </tr>
                )}
                {s.rows.map(r => (
                  <tr key={r.no}>
                    <td style={styles.td}>{r.no}</td>
                    <td style={{ ...styles.td, color: AMBER, fontWeight: 700 }}>{r.i}°</td>
                    <td style={{ ...styles.td, color: GREEN, fontWeight: 700 }}>{r.r}°</td>
                    <td style={{ ...styles.td, color: '#2E7D32', fontWeight: 700 }}>
                      {r.r === r.i ? 'r = i ✓' : 'r ≠ i ✗'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div style={{ marginTop: 6, fontSize: 10.5, color: '#78909C' }}>
              入射角 i、反射角 r 都是光线与法线 ON 的夹角，不是与镜面的夹角；逐行比较 r 与 i。
            </div>
          </Section>
        </div>
      </aside>
    </div>
  )
}

function Section({ title, color, children }) {
  return (
    <section style={styles.section}>
      <div style={{ ...styles.sectionTitle, color }}>{title}</div>
      <div style={styles.sectionBody}>{children}</div>
    </section>
  )
}

const styles = {
  wrap: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#F6FAFC' },
  wrapStack: { flexDirection: 'column' },
  pane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },
  paneStack: { flex: '0 0 auto', height: '42vh', minHeight: 240 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvas: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 12, background: '#F5F9FC', touchAction: 'none' },
  side: {
    width: 330,
    flex: '0 0 330px',
    minHeight: 0,
    background: '#fff',
    borderLeft: '1px solid #DDE5ED',
    display: 'flex',
    flexDirection: 'column',
  },
  sideCompact: { width: 268, flex: '0 0 268px' },
  sideStack: {
    width: '100%',
    flex: '1 1 auto',
    maxHeight: 'none',
    minHeight: 0,
    borderLeft: 'none',
    borderTop: '1px solid #DDE5ED',
    boxShadow: '0 -6px 18px rgba(38,50,56,0.10)',
  },
  sideScroll: { flex: '1 1 auto', minHeight: 0, overflowY: 'auto', padding: '12px 14px 12px', boxSizing: 'border-box' },
  head: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 10 },
  title: { fontSize: 15, fontWeight: 800, color: '#263238' },
  sub: { fontSize: 11, color: '#78909C', marginTop: 3 },
  badge: { fontSize: 10, color: '#1565C0', background: '#E3F2FD', borderRadius: 999, padding: '3px 8px', whiteSpace: 'nowrap' },
  readRow: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5, marginBottom: 8 },
  readCard: { display: 'flex', flexDirection: 'column', gap: 2, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '5px 8px', fontSize: 10, color: '#78909C', minWidth: 0 },
  btnCol: { display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 },
  primary: {
    width: '100%',
    border: '1px solid #FB8C00',
    background: '#FFF3E0',
    color: '#E65100',
    borderRadius: 8,
    padding: '9px 8px',
    fontSize: 12.5,
    fontWeight: 800,
    cursor: 'pointer',
  },
  primaryBusy: { opacity: 0.55, cursor: 'default' },
  btnRow: { display: 'flex', gap: 6 },
  ghost: {
    flex: '1 1 auto',
    border: '1px solid #CFD8DC',
    background: '#FAFCFE',
    color: '#455A64',
    borderRadius: 8,
    padding: '7px 6px',
    fontSize: 11,
    fontWeight: 700,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  tip: {
    marginTop: 8,
    background: '#FFFBF2',
    border: '1px solid #F3E2BE',
    borderRadius: 8,
    padding: '7px 9px',
    fontSize: 11,
    lineHeight: 1.6,
    color: '#5D4037',
  },
  tipDone: { background: '#F1F8E9', border: '1px solid #C5E1A5', color: '#2E4A1A' },
  section: { borderTop: '1px solid #EEF2F6', padding: '6px 0 5px', marginTop: 8 },
  sectionTitle: { fontSize: 11, fontWeight: 800, letterSpacing: 0.4, marginBottom: 4 },
  sectionBody: { fontSize: 11.5, lineHeight: 1.65, color: '#455A64' },
  ul: { margin: 0, paddingLeft: 16 },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: 11, marginTop: 2, tableLayout: 'fixed' },
  th: {
    background: '#EAF2FC',
    color: '#1565C0',
    fontWeight: 800,
    padding: '5px 4px',
    border: '1px solid #C9DAF0',
    textAlign: 'center',
    whiteSpace: 'nowrap',
  },
  td: { padding: '4px', border: '1px solid #DDE6F0', textAlign: 'center', whiteSpace: 'nowrap' },
}