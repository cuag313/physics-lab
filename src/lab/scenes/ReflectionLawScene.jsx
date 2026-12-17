import { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import { useCompactUI } from '../utils/compactUI'
import NbReflectionLab from './NbReflectionLab'
import { chip } from './brownianRig'
import {
  ANGLE_ROWS, foldProject, foldVisibility, outerPoint,
} from './reflectionLawModel'

/**
 * ReflectionLawScene — 探究光的反射定律（人教版八年级上册 第四章第 2 节）
 *
 * Tab1 实验演示（墨线手绘，620×380，四步）：
 *   ① 测入射角与反射角：激光笔沿纸板 E 斜射到 O 点（i = 30°），反射光线在 F 上（r = 30°）→ 反射角等于入射角
 *   ② 改变入射角测三组：30°→45°→60°，数据表逐个落行 → 反射角总等于入射角，两线分居法线两侧
 *   ③ 折转纸板 F：F 绕 ON 向后折转 → F 上看不到反射光线 → 三线共面
 *   ④ 光路可逆：激光笔移到 B 侧沿原反射方向射入 O 点 → 反射光沿原入射方向射出 → 光路可逆
 *
 * Tab2 自己动手：NbReflectionLab（1:1 写实器材：可折转纸板 E/F + 印在板上的量角器 + 平面镜 + 激光笔）。
 * 角度/折转/可见度口径统一在 reflectionLawModel.js。
 */

const DESIGN_W = 620
const DESIGN_H = 380
const FONT = '"PingFang SC","Microsoft YaHei",system-ui'
const INK = '#2F2A26'
const RED = '#E53935'
const AMBER = '#EF6C00'
const GREEN = '#2E7D32'
const NAVY = '#39536B'

const DUR = [2.0, 4.4, 2.6, 2.9]

const STEPS = [
  { short: '① 测两角', name: '① 测入射角与反射角' },
  { short: '② 改角度', name: '② 改变入射角，测三组' },
  { short: '③ 折纸板', name: '③ 折转纸板 F，验证共面' },
  { short: '④ 光路可逆', name: '④ 光路可逆' },
]

const STEP_GUIDE = {
  0: [
    '把平面镜放在水平桌面上，白色硬纸板竖直立在平面镜上，纸板上的直线 ON 垂直于镜面。',
    '让激光笔贴着纸板 E 射向镜面上的 O 点：入射光线沿 AO 射入，入射角 i 是 AO 与法线 ON 的夹角。',
    '反射光线沿 OB 射出，反射角 r 是 OB 与法线 ON 的夹角。',
    '读出 i = 30°、r = 30°：反射角等于入射角，反射光线与入射光线分居法线两侧。',
  ],
  1: [
    '保持纸板与镜面垂直，改变激光笔的倾角，使入射角依次变为 30°、45°、60°。',
    '每次都在纸板上读出反射角，把数据记入表格。',
    '比较三组数据：30°/30°、45°/45°、60°/60° —— 反射角总等于入射角。',
    '多次改变入射角是为了避免偶然性，寻找普遍规律。',
  ],
  2: [
    '保持入射光线沿纸板 E 射向 O 点（入射角 45°），此时纸板 F 上能看到反射光线。',
    '把纸板 F 沿 ON 向后折转，使 E、F 不在同一平面内。',
    '观察到纸板 F 上看不到反射光线 —— 反射光线仍在 E 板所在的平面内。',
    '把 F 折回原平面，反射光线重新出现：反射光线、入射光线和法线在同一平面内（三线共面）。',
  ],
  3: [
    '仍把 E、F 放在同一平面内，先让光沿 AO 射入，反射光沿 OB 射出。',
    '把激光笔移到 B 一侧，让光沿着原来反射光线的方向（BO）射向 O 点。',
    '观察到反射光线沿着原来入射光线的反方向（OA）射出。',
    '两束光交换了路径：在反射现象中，光路是可逆的。',
  ],
}

const STEP_NOTES = {
  0: [
    '入射角、反射角都是光线与法线 ON 的夹角，不是与镜面的夹角。',
    '纸板必须与镜面垂直，激光紧贴纸板射出，才能在纸板上看清光路。',
    '激光束不要对着人眼；纸板表面粗糙，光在纸板上发生漫反射，从各方向都能看到径迹。',
  ],
  1: [
    '只测一组数据不能得出普遍规律，必须改变入射角多测几组。',
    '反射角随入射角改变而改变，但每次都相等；入射角增大，反射角也增大。',
    '先有入射、后有反射，所以表述为“反射角等于入射角”，不能说“入射角等于反射角”。',
  ],
  2: [
    '折转前后镜面、入射光线和入射点 O 都不能改变，只改变纸板 F 所在平面。',
    'F 上“看不到”不等于“没有反射光线”：反射光线仍在 E 板所在平面内传播。',
    '纸板 F 绕法线 ON 折转，ON 就是法线，所以 E、F 两个平面都经过法线。',
  ],
  3: [
    '验证光路可逆时，要沿原来反射光线的反方向射向 O 点。',
    '此时原来的反射光线变成了入射光线，原来的入射光线变成了反射光线。',
    '任何反射现象中光路都可逆，不只对平面镜成立。',
  ],
}

const CONCLUSION = {
  0: '入射角与反射角都是光线与法线的夹角；本步 i = r = 30°，反射光线和入射光线分别位于法线两侧。',
  1: '改变入射角测三组：30°/30°、45°/45°、60°/60° → 反射角等于入射角。',
  2: '纸板 F 向后折转后看不到反射光线，折回又看到 → 反射光线、入射光线和法线在同一平面内（三线共面）。',
  3: '光沿原反射光线方向射入，反射光线沿原入射方向射出 → 在反射现象中光路是可逆的。',
}

const LESSON = {
  purpose: '探究光反射时的规律：反射光线、入射光线和法线有怎样的位置关系？反射角与入射角大小有什么关系？在反射现象中光路是否可逆？',
  principle: '光射到平面镜上会发生反射。粗糙白色硬纸板能显示光的传播路径（光在纸板上发生漫反射）；激光笔紧贴纸板射向镜面上的 O 点，纸板上垂直于镜面的直线 ON 是法线。入射角 i 是入射光线与法线的夹角，反射角 r 是反射光线与法线的夹角。改变入射角多次测量找普遍规律；把纸板 F 沿 ON 向后折转判断三线是否共面；让光沿原反射光线反向射入，验证光路是否可逆。',
  apparatus: '平面镜、可沿 ON 折转的白色粗糙硬纸板（E、F 两半）、红色激光笔、量角器、铅笔、直尺。',
}

const HANDS_ON = {
  task: '右边器材台点卡片，按顺序把平面镜、纸板 E、纸板 F、激光笔装到左边实验桌 → 拖激光笔测三组入射角与反射角 → 按住纸板 F 向后折转再折回，验证三线共面 → 把激光笔拖到 B 侧，验证光路可逆，归纳光的反射定律。',
  apparatus: '平面镜（约 10 cm）、可沿 ON 折转的白色硬纸板 E/F（各 16 cm × 22 cm）、红色激光笔（15 cm）、印在纸板上的量角器（半径 6.5 cm，0~180°）。',
  tips: '装上激光笔后先按一下笔身上的红色开关按键它才发光，再按一下关闭（关着时不显示光路、不能记录数据）；入射角和反射角都是光线与法线 ON 的夹角，不是与镜面的夹角；每次只改变入射角一个量；折转 F 时镜面和入射光线不动。',
}

/* ---------- Tab1 几何（设计坐标 620×380；1 cm = 10 px） ---------- */
const O = { x: 0, y: 128 }
const BOARD = { left: -150, right: 150, top: -104, bottom: 128 }
const RAY_LEN = 164
const ARC_R = 46
const PROTO_R = 60

const clamp01 = v => Math.max(0, Math.min(1, v))
const ease = t => {
  const u = clamp01(t)
  return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2
}
const lerp = (a, b, t) => a + (b - a) * t

/** 时间 t → 当前步骤状态（画布与侧栏共用同一份） */
function demoState(step, t, run) {
  const dur = DUR[step]
  const u = clamp01(t / dur)
  const done = run && t >= dur
  const running = run && t < dur
  let angle = 30
  let fold = 0
  let reversed = false
  let beamIn = 1
  let beamOut = 1
  let rowsShown = 1
  let revProg = 0

  if (step === 0) {
    angle = 30
    beamIn = clamp01(t / 0.8)
    beamOut = clamp01((t - 0.8) / 0.8)
    rowsShown = 1
  } else if (step === 1) {
    rowsShown = 1
    if (u < 0.42) angle = 30 + 15 * ease(u / 0.42)
    else if (u < 0.5) angle = 45
    else if (u < 0.9) angle = 45 + 15 * ease((u - 0.5) / 0.4)
    else angle = 60
    if (u >= 0.46) rowsShown = 2
    if (u >= 0.92) rowsShown = 3
  } else if (step === 2) {
    angle = 45
    fold = 55 * ease(clamp01((t - 0.5) / 1.4))
    rowsShown = 3
  } else {
    angle = 45
    rowsShown = 3
    reversed = t >= 0.35
    revProg = clamp01((t - 0.35) / 0.9)
    if (reversed) {
      beamIn = revProg
      beamOut = revProg
    }
  }
  /* 不自动播放时：显示本步的静态初态（光路完整，但不折转/不换向） */
  if (!run) {
    beamIn = 1
    beamOut = 1
  }
  return { angle, fold, reversed, beamIn, beamOut, rowsShown, revProg, done, running, u }
}

/* ================= 画布绘制 ================= */

function tag(ctx, x, y, text, {
  bg = 'rgba(255,255,255,0.95)',
  stroke = 'rgba(120,144,156,0.5)',
  color = '#37474F',
  fs = 10,
  h = 22,
  padX = 9,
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
    ctx.lineWidth = 1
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
  ctx.strokeStyle = 'rgba(255, 82, 64, 0.14)'; ctx.lineWidth = 10; ctx.stroke()
  ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(x2, y2)
  ctx.strokeStyle = 'rgba(255, 82, 64, 0.30)'; ctx.lineWidth = 5; ctx.stroke()
  ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(x2, y2)
  ctx.strokeStyle = RED; ctx.lineWidth = 2.4; ctx.stroke()
  ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(x2, y2)
  ctx.strokeStyle = 'rgba(255, 240, 235, 0.9)'; ctx.lineWidth = 1; ctx.stroke()

  if (prog >= 0.62) {
    const ang = Math.atan2(to.y - from.y, to.x - from.x)
    const ax = lerp(from.x, to.x, 0.58)
    const ay = lerp(from.y, to.y, 0.58)
    ctx.save()
    ctx.translate(ax, ay)
    ctx.rotate(ang)
    ctx.beginPath()
    ctx.moveTo(9.5, 0)
    ctx.lineTo(-5, -5.2)
    ctx.lineTo(-2, 0)
    ctx.lineTo(-5, 5.2)
    ctx.closePath()
    ctx.fillStyle = RED
    ctx.fill()
    ctx.restore()
  }
  ctx.restore()
}

function drawSpot(ctx, p, alpha = 1) {
  if (alpha <= 0.02) return
  ctx.save()
  ctx.globalAlpha *= alpha
  const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 15)
  g.addColorStop(0, 'rgba(255,110,90,0.75)')
  g.addColorStop(0.4, 'rgba(255,90,70,0.32)')
  g.addColorStop(1, 'rgba(255,90,70,0)')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.arc(p.x, p.y, 15, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#FFF4F0'
  ctx.beginPath(); ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
}

function drawLaser(ctx, tip, target, alpha = 1) {
  if (alpha <= 0.02) return
  const ang = Math.atan2(target.y - tip.y, target.x - tip.x)
  const L = 76
  const W = 13
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.translate(tip.x, tip.y)
  ctx.rotate(ang)
  const g = ctx.createLinearGradient(0, -W / 2, 0, W / 2)
  g.addColorStop(0, '#6B7782')
  g.addColorStop(0.45, '#2F3840')
  g.addColorStop(1, '#11171C')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.roundRect(-L, -W / 2, L - 12, W, 5); ctx.fill()
  ctx.strokeStyle = 'rgba(18,24,30,0.92)'; ctx.lineWidth = 1.1; ctx.stroke()
  ctx.fillStyle = '#C9D2DA'
  ctx.beginPath(); ctx.roundRect(-L, -W / 2 + 1, 8, W - 2, 3); ctx.fill()
  const hg = ctx.createLinearGradient(0, -W / 2, 0, W / 2)
  hg.addColorStop(0, '#E8EEF2')
  hg.addColorStop(0.5, '#9CA7B0')
  hg.addColorStop(1, '#5B6771')
  ctx.fillStyle = hg
  ctx.beginPath()
  ctx.moveTo(-12, -W / 2 + 1.5)
  ctx.lineTo(0, -W / 2 + 4)
  ctx.lineTo(0, W / 2 - 4)
  ctx.lineTo(-12, W / 2 - 1.5)
  ctx.closePath(); ctx.fill()
  ctx.strokeStyle = 'rgba(28,36,44,0.85)'; ctx.lineWidth = 1; ctx.stroke()
  ctx.fillStyle = '#D32F2F'
  ctx.fillRect(-L + 9, -W / 2, 3.5, W)
  ctx.beginPath(); ctx.roundRect(-L + 30, -W / 2 - 2.6, 13, 3.4, 1.7); ctx.fill()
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
  ctx.lineWidth = 2.2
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

  /* 标签放在弧外侧、光线靠镜面一侧的空档里（偏离光线向外 24px），避免压住法线和光线 */
  const ux = side * Math.sin(a)
  const uy = -Math.cos(a)
  const rad = ARC_R + 38
  const lx = O.x + ux * rad + side * Math.cos(a) * 24
  const ly = O.y + uy * rad + Math.sin(a) * 22
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.font = `800 11.5px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineWidth = 3.4
  ctx.strokeStyle = 'rgba(255,250,242,0.88)'
  ctx.strokeText(label, lx, ly)
  ctx.fillStyle = color
  ctx.fillText(label, lx, ly)
  ctx.restore()
}

function drawBoard(ctx, fold) {
  /* ---- 纸板 E（左半，固定） ---- */
  ctx.save()
  const gE = ctx.createLinearGradient(0, BOARD.top, 0, BOARD.bottom)
  gE.addColorStop(0, '#FDFAF3')
  gE.addColorStop(1, '#EFE9DA')
  ctx.beginPath()
  ctx.rect(BOARD.left, BOARD.top, -BOARD.left, BOARD.bottom - BOARD.top)
  ctx.fillStyle = gE
  ctx.fill()
  ctx.strokeStyle = '#A89A84'
  ctx.lineWidth = 1.6
  ctx.stroke()
  /* E 板上的量角器刻线（左半边：法线方向为 0° 起点，每 10° 一短线、每 30° 一长线） */
  ctx.strokeStyle = 'rgba(122,106,86,0.72)'
  for (let k = 0; k <= 90; k += 10) {
    const a = (k * Math.PI) / 180
    const ux = -Math.sin(a)
    const uy = -Math.cos(a)
    const len = k % 30 === 0 ? 7.5 : 4.5
    ctx.lineWidth = k % 30 === 0 ? 1.2 : 0.8
    ctx.beginPath()
    ctx.moveTo(O.x + ux * PROTO_R, O.y + uy * PROTO_R)
    ctx.lineTo(O.x + ux * (PROTO_R - len), O.y + uy * (PROTO_R - len))
    ctx.stroke()
  }
  ctx.beginPath()
  ctx.arc(O.x, O.y, PROTO_R, Math.PI, Math.PI * 1.5)
  ctx.strokeStyle = 'rgba(122,106,86,0.55)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  ctx.restore()

  /* ---- 纸板 F（右半，可绕 ON 折转） ---- */
  ctx.save()
  const shade = clamp01(fold / 65)
  const p0 = { x: 0, y: BOARD.top }
  const p1 = foldProject(BOARD.right, BOARD.top, fold)
  const p2 = foldProject(BOARD.right, BOARD.bottom, fold)
  const p3 = { x: 0, y: BOARD.bottom }
  ctx.beginPath()
  ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y)
  ctx.closePath()
  const gF = ctx.createLinearGradient(0, BOARD.top, 0, BOARD.bottom)
  gF.addColorStop(0, `rgb(${Math.round(lerp(251, 226, shade))},${Math.round(lerp(247, 220, shade))},${Math.round(lerp(238, 208, shade))})`)
  gF.addColorStop(1, `rgb(${Math.round(lerp(238, 210, shade))},${Math.round(lerp(232, 202, shade))},${Math.round(lerp(218, 188, shade))})`)
  ctx.fillStyle = gF
  ctx.fill()
  ctx.strokeStyle = '#A89A84'
  ctx.lineWidth = 1.6
  ctx.stroke()
  /* F 板上的量角器刻线（随 F 板一起折转） */
  ctx.strokeStyle = 'rgba(122,106,86,0.72)'
  for (let k = 0; k <= 90; k += 10) {
    const a = (k * Math.PI) / 180
    const dx = Math.sin(a)
    const dy = -Math.cos(a)
    const len = k % 30 === 0 ? 7.5 : 4.5
    const q1 = foldProject(O.x + dx * PROTO_R, O.y + dy * PROTO_R, fold)
    const q2 = foldProject(O.x + dx * (PROTO_R - len), O.y + dy * (PROTO_R - len), fold)
    ctx.lineWidth = k % 30 === 0 ? 1.2 : 0.8
    ctx.beginPath()
    ctx.moveTo(q1.x, q1.y); ctx.lineTo(q2.x, q2.y)
    ctx.stroke()
  }
  const arc1 = foldProject(O.x + PROTO_R, O.y, fold)
  ctx.beginPath()
  ctx.moveTo(arc1.x, arc1.y)
  for (let k = 5; k <= 90; k += 5) {
    const a = (k * Math.PI) / 180
    const p = foldProject(O.x + Math.sin(a) * PROTO_R, O.y - Math.cos(a) * PROTO_R, fold)
    ctx.lineTo(p.x, p.y)
  }
  ctx.strokeStyle = 'rgba(122,106,86,0.5)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  ctx.restore()

  /* ---- 转轴 ON：折缝 + 3 枚活页环 ---- */
  ctx.save()
  ctx.strokeStyle = 'rgba(150,134,112,0.85)'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(0, BOARD.top)
  ctx.lineTo(0, BOARD.bottom)
  ctx.stroke()
  for (const ry of [-72, -2, 68]) {
    ctx.beginPath()
    ctx.roundRect(-3.2, ry - 4.8, 6.4, 9.6, 2.4)
    ctx.fillStyle = '#CDD4DA'
    ctx.fill()
    ctx.strokeStyle = '#75818B'
    ctx.lineWidth = 1
    ctx.stroke()
  }
  ctx.restore()

  /* ---- 法线 ON（蓝色虚线，竖直向上，垂直于镜面） ---- */
  ctx.save()
  ctx.strokeStyle = NAVY
  ctx.lineWidth = 1.7
  ctx.setLineDash([6, 4])
  ctx.beginPath()
  ctx.moveTo(O.x, O.y)
  ctx.lineTo(0, BOARD.top - 8)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.restore()

  /* 板面标注：E / F / N / 法线 */
  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#7C6E5A'
  ctx.font = `800 12px ${FONT}`
  ctx.fillText('E', BOARD.left + 22, BOARD.top + 20)
  const fLab = foldProject(BOARD.right - 22, BOARD.top + 20, fold)
  ctx.fillText('F', fLab.x, fLab.y)
  ctx.fillStyle = NAVY
  ctx.font = `800 11px ${FONT}`
  ctx.fillText('N（法线）', 0, BOARD.top - 20)
  ctx.restore()

  /* ---- 平面镜（横放在纸板底边 O 点下方，银色镜面） ---- */
  ctx.save()
  const mg = ctx.createLinearGradient(0, O.y, 0, O.y + 10)
  mg.addColorStop(0, '#FAFCFE')
  mg.addColorStop(0.32, '#C9D5DE')
  mg.addColorStop(0.58, '#EEF3F6')
  mg.addColorStop(1, '#8B99A4')
  ctx.beginPath()
  ctx.roundRect(-190, O.y, 380, 10, 3)
  ctx.fillStyle = mg
  ctx.fill()
  ctx.strokeStyle = '#77848F'
  ctx.lineWidth = 1.4
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(-180, O.y + 2.4); ctx.lineTo(-118, O.y + 2.4)
  ctx.moveTo(96, O.y + 3); ctx.lineTo(132, O.y + 3)
  ctx.stroke()
  ctx.restore()
}

function drawDataCard(ctx, rowsShown) {
  const x = 154
  const y = -178
  const w = 148
  const h = 96
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, 9)
  ctx.fillStyle = 'rgba(255,255,255,0.94)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(144,164,174,0.55)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  ctx.fillStyle = '#455A64'
  ctx.font = `800 9.5px ${FONT}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText('实验数据（反射角与入射角）', x + 10, y + 13)

  const c1 = x + 24
  const c2 = x + 76
  const c3 = x + 122
  ctx.font = `700 8.8px ${FONT}`
  ctx.fillStyle = '#78909C'
  ctx.textAlign = 'center'
  ctx.fillText('次数', c1, y + 31)
  ctx.fillText('入射角 i', c2, y + 31)
  ctx.fillText('反射角 r', c3, y + 31)

  for (let k = 0; k < ANGLE_ROWS.length; k++) {
    const cy = y + 49 + k * 16
    const visible = k < rowsShown
    if (visible && k === rowsShown - 1) {
      ctx.beginPath()
      ctx.roundRect(x + 6, cy - 7.5, w - 12, 15, 4)
      ctx.fillStyle = 'rgba(255,193,7,0.20)'
      ctx.fill()
    }
    ctx.font = `${visible ? '800' : '600'} 10px ${FONT}`
    ctx.fillStyle = visible ? '#37474F' : '#B0BEC5'
    ctx.textAlign = 'center'
    ctx.fillText(String(k + 1), c1, cy)
    ctx.fillStyle = visible ? AMBER : '#B0BEC5'
    ctx.fillText(visible ? `${ANGLE_ROWS[k].i}°` : '—', c2, cy)
    ctx.fillStyle = visible ? GREEN : '#B0BEC5'
    ctx.fillText(visible ? `${ANGLE_ROWS[k].r}°` : '—', c3, cy)
  }
  ctx.restore()
}

function summaryText(step, st) {
  if (step === 0) return '入射角 i = 30°，反射角 r = 30° → 反射角等于入射角，两线分居法线两侧'
  if (step === 1) {
    if (st.rowsShown === 1) return '保持纸板竖直，开始改变入射角…'
    if (st.rowsShown === 2) return '已测 2 组：30°/30°、45°/45° → 反射角等于入射角'
    return '已测 3 组：30°/30°、45°/45°、60°/60° → 反射角等于入射角'
  }
  if (step === 2) {
    return st.fold > 18
      ? '纸板 F 向后折转后看不到反射光线 → 反射光线、入射光线、法线在同一平面内'
      : '把纸板 F 沿 ON 向后折转，观察 F 上还能不能看到反射光线…'
  }
  return st.reversed
    ? '光沿原反射光线射入，反射光线沿原入射方向射出 → 在反射现象中光路可逆'
    : '把激光笔移到 B 侧，沿原反射光线的方向（BO）射向 O 点…'
}

function drawScene(ctx, R, st, step) {
  const W = R.W
  const H = R.H
  ctx.fillStyle = '#F7FAFD'
  ctx.fillRect(0, 0, W, H)

  ctx.save()
  ctx.translate(W / 2, H / 2)

  /* 背景：墙面 + 桌面（略高于纸板下沿，纸板立在桌面上） */
  const lx = -Math.max(310, W / 2 + 10)
  const rx = Math.max(310, W / 2 + 10)
  const top = -Math.max(190, H / 2 + 10)
  const bot = Math.max(190, H / 2 + 10)
  const wall = ctx.createLinearGradient(0, top, 0, O.y + 10)
  wall.addColorStop(0, '#FAFCFE')
  wall.addColorStop(1, '#EDF4F8')
  ctx.fillStyle = wall
  ctx.fillRect(lx, top, rx - lx, O.y + 10 - top)
  const desk = ctx.createLinearGradient(0, O.y + 10, 0, bot)
  desk.addColorStop(0, '#DCEAF1')
  desk.addColorStop(1, '#C9DFEA')
  ctx.fillStyle = desk
  ctx.fillRect(lx, O.y + 10, rx - lx, bot - O.y - 10)
  ctx.beginPath()
  ctx.moveTo(lx, O.y + 10)
  ctx.lineTo(rx, O.y + 10)
  ctx.strokeStyle = 'rgba(255,255,255,0.92)'
  ctx.lineWidth = 2
  ctx.stroke()

  /* 标题与步骤标签 */
  ctx.fillStyle = INK
  ctx.font = `800 15px ${FONT}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText('光的反射定律 · 实验演示', -300, -177)
  tag(ctx, -300, -166, STEPS[step].name, {
    bg: '#FFF8E7', stroke: '#E6C37A', color: '#8A5A00', fs: 10.5, h: 21,
  })

  /* 数据卡 */
  drawDataCard(ctx, st.rowsShown)

  /* 纸板 + 法线 + 镜面 */
  drawBoard(ctx, st.fold)

  /* 光线、激光笔、角度弧 */
  const A = outerPoint(O, st.angle, -1, RAY_LEN)
  const B = outerPoint(O, st.angle, 1, RAY_LEN)
  const vis = foldVisibility(st.fold)

  if (!st.reversed) {
    drawBeam(ctx, A, O, st.beamIn, 1)
    drawBeam(ctx, O, B, st.beamOut, vis)
    drawLaser(ctx, A, O, clamp01(st.beamIn * 3))
    drawSpot(ctx, O, clamp01(st.beamIn * 2))
    drawAngleArc(ctx, -1, st.angle, AMBER, `i = ${Math.round(st.angle)}°`, 1)
    drawAngleArc(ctx, 1, st.angle, GREEN, `r = ${Math.round(st.angle)}°`, vis)
  } else {
    drawBeam(ctx, B, O, st.beamIn, 1)
    drawBeam(ctx, O, A, st.beamOut, 1)
    drawLaser(ctx, B, O, clamp01(st.revProg * 2.2))
    drawSpot(ctx, O, clamp01(st.revProg * 2))
    drawAngleArc(ctx, 1, st.angle, AMBER, `i = ${Math.round(st.angle)}°`, 1)
    drawAngleArc(ctx, -1, st.angle, GREEN, `r = ${Math.round(st.angle)}°`, 1)
  }

  /* 光线文字标注 */
  ctx.save()
  ctx.font = `800 11px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const uIn = outerPoint(O, st.angle, st.reversed ? 1 : -1, RAY_LEN * 0.68)
  const uOut = outerPoint(O, st.angle, st.reversed ? -1 : 1, RAY_LEN * 0.68)
  ctx.fillStyle = '#B71C1C'
  ctx.fillText('入射光线', uIn.x + (st.reversed ? 24 : -24), uIn.y - 4)
  if (vis > 0.5) {
    ctx.fillStyle = '#1B5E20'
    ctx.fillText('反射光线', uOut.x + (st.reversed ? -24 : 24), uOut.y - 4)
  }
  ctx.restore()

  /* 折转提示 */
  if (step === 2 && st.fold > 2) {
    ctx.save()
    ctx.fillStyle = '#8A6D3B'
    ctx.font = `800 10px ${FONT}`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText('F 绕 ON 向后折转', 176, -18)
    ctx.restore()
  }
  if (step === 2 && st.fold > 18) {
    chip(ctx, 214, 22, 126, 22, 'F 上看不到反射光线', {
      fill: '#FFF3E0', stroke: '#F0A75A', color: '#AD4E00', fs: 9.6,
    })
  }

  /* 底部结论 chip */
  const sum = summaryText(step, st)
  ctx.save()
  ctx.font = `800 10.5px ${FONT}`
  const sumW = Math.min(580, ctx.measureText(sum).width + 28)
  ctx.restore()
  chip(ctx, 0, 172, sumW, 24, sum, {
    fill: 'rgba(255,255,255,0.95)',
    stroke: 'rgba(120,144,156,0.45)',
    color: '#37474F',
    fs: 10.5,
  })

  /* O 点与平面镜标注 */
  ctx.save()
  ctx.fillStyle = INK
  ctx.font = `800 11.5px ${FONT}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText('O', 10, 146)
  ctx.fillStyle = '#60707C'
  ctx.font = `700 10px ${FONT}`
  ctx.textAlign = 'right'
  ctx.fillText('平面镜', 188, 151)
  ctx.restore()

  ctx.restore()
}

/* ================= React 组件 ================= */

export default function ReflectionLawScene() {
  const canvasRef = useRef(null)
  const animRef = useRef(null)
  const S = useRef({ tab: 1, step: 0, t: 0, run: false })

  const [tab, setTab] = useState(1)
  const compact = useCompactUI()
  const [portrait, setPortrait] = useState(() => typeof window !== 'undefined'
    && window.matchMedia('(orientation: portrait)').matches)
  const [, setUi] = useState(0)
  const bump = () => setUi(v => v + 1)
  const [labKey, setLabKey] = useState(0)
  const lastKey = useRef('')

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
    if (tab !== 1) return undefined
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    const R = { W: 0, H: 0, k: 1 }
    const resize = () => {
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      if (!width || !height) return
      const dpr = Math.min(devicePixelRatio || 1, 2)
      canvas.width = width * dpr
      canvas.height = height * dpr
      const k = Math.min(width / DESIGN_W, height / DESIGN_H) || 1
      R.k = k
      ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0)
      R.W = width / k
      R.H = height / k
    }
    resize()
    window.addEventListener('resize', resize)

    let last = performance.now()
    const loop = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      const s = S.current
      if (s.run) {
        s.t += dt
        const dur = DUR[s.step] || 0
        if (s.t >= dur) s.t = dur
      }
      const st = demoState(s.step, s.t, s.run)
      drawScene(ctx, R, st, s.step)
      const phase = st.done ? 'd' : st.running ? 'r' : 'i'
      const key = `${s.step}|${Math.round(st.angle)}|${Math.round(st.fold)}|${st.reversed ? 1 : 0}|${st.rowsShown}|${phase}`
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
  }, [tab])

  function chooseStep(i) {
    const s = S.current
    s.step = i
    s.t = 0
    s.run = false
    bump()
  }

  function changeTab(next) {
    S.current.tab = next
    setTab(next)
    if (next === 1) chooseStep(0)
    bump()
  }

  function resetAll() {
    if (S.current.tab === 2) {
      setLabKey(k => k + 1)
      bump()
      return
    }
    chooseStep(0)
  }

  const s = S.current
  const step = s.step
  const st = demoState(step, s.t, s.run)
  const { done, running } = st

  function primaryFn() {
    const cur = S.current
    const d = DUR[cur.step]
    if (!cur.run || cur.t >= d) {
      cur.t = 0
      cur.run = true
    }
    bump()
  }

  const PRIMARY_IDLE = [
    '▶ 让光斜射到 O 点（i = 30°）',
    '▶ 改变入射角，测三组数据',
    '▶ 把纸板 F 绕 ON 向后折转',
    '▶ 让光沿原反射方向射入 O 点',
  ]
  const PRIMARY_RUN = [
    '光路演示中…',
    '改变入射角，记录数据中…',
    '纸板 F 折转中…',
    '光路换向中…',
  ]
  const primaryLabel = !s.run
    ? PRIMARY_IDLE[step]
    : done
      ? '↺ 再演示一次'
      : PRIMARY_RUN[step]

  const liveItems = step === 0
    ? [['入射角 i', '30°', AMBER], ['反射角 r', '30°', GREEN], ['结论', 'i = r', '#1565C0']]
    : step === 1
      ? [
        ['入射角 i', `${Math.round(st.angle)}°`, AMBER],
        ['反射角 r', `${Math.round(st.angle)}°`, GREEN],
        ['已测组数', `${st.rowsShown} / 3`, '#1565C0'],
      ]
      : step === 2
        ? [
          ['纸板 F 折角', `${Math.round(st.fold)}°`, '#8A6D3B'],
          ['反射光线', st.fold > 18 ? '看不到' : '看得到', st.fold > 18 ? '#C62828' : GREEN],
          ['结论', st.fold > 18 ? '三线共面' : '待验证', '#1565C0'],
        ]
        : [
          ['入射方向', st.reversed ? '沿 BO' : '沿 AO', AMBER],
          ['反射方向', st.reversed ? '沿 OA' : '沿 OB', GREEN],
          ['结论', st.reversed ? '光路可逆' : '待验证', '#1565C0'],
        ]

  const footNote = step === 0
    ? '入射角、反射角都是光线与法线 ON 的夹角'
    : step === 1
      ? '多次改变入射角，是为了寻找普遍规律'
      : step === 2
        ? '折转纸板 F 时，镜面、入射光线、入射点都不变'
        : '沿原反射光线的反方向射入，验证光路是否可逆'

  if (tab === 2) {
    return (
      <SceneShell
        title="光的反射定律"
        tab={tab}
        onTabChange={changeTab}
        onReset={resetAll}
        tab1Label="📊 实验演示"
        tab2Label="🔧 自己动手"
        handsOn={HANDS_ON}
      >
        <NbReflectionLab key={labKey} />
      </SceneShell>
    )
  }

  return (
    <SceneShell
      title="光的反射定律"
      tab={tab}
      onTabChange={changeTab}
      onReset={resetAll}
      tab1Label="📊 实验演示"
      tab2Label="🔧 自己动手"
    >
      <div className="mp-diff" style={{ ...styles.workspace, ...(compact && portrait ? styles.workspaceStack : null) }}>
        <div className="mp-demo" style={{ ...styles.demoPane, ...(compact && portrait ? styles.demoPaneStack : null) }}>
          {compact && (
            <div className="sh-step-rail" style={styles.railRow}>
              {STEPS.map((item, i) => (
                <button
                  key={item.short}
                  type="button"
                  style={{ ...styles.railBtn, ...(i === step ? styles.railOn : null) }}
                  onClick={() => chooseStep(i)}
                >
                  {item.short}
                </button>
              ))}
              <button
                type="button"
                style={{ ...styles.railBtn, ...styles.railGo, ...(running ? styles.busy : null) }}
                disabled={running}
                onClick={primaryFn}
              >
                {primaryLabel}
              </button>
            </div>
          )}
          <div style={styles.canvasWrap}>
            <canvas ref={canvasRef} style={styles.canvasAbs} />
          </div>
        </div>

        <aside className="scene-side" style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
          <div style={styles.sideScroll}>
            <div style={styles.panelHead}>
              <div>
                <div style={styles.panelTitle}>🔬 光的反射定律</div>
                <div style={styles.panelSub}>反射角等于入射角 · 三线共面 · 光路可逆</div>
              </div>
              <span style={styles.badge}>八年级上册</span>
            </div>

            {!compact && (
              <div style={styles.stepRow}>
                {STEPS.map((item, i) => (
                  <button key={item.short} type="button" style={i === step ? styles.stepOn : styles.stepBtn} onClick={() => chooseStep(i)}>
                    {item.short}
                  </button>
                ))}
              </div>
            )}

            <div style={{ ...styles.liveCard, ...(compact ? styles.liveCardCompact : null) }}>
              {liveItems.map(([k, v, color]) => (
                <div key={k} style={styles.liveItem}>
                  <span>{k}</span>
                  <b style={{ color }}>{v}</b>
                </div>
              ))}
            </div>

            {!compact && (
              <>
                <Section title="实验目的" color="#1565C0">{LESSON.purpose}</Section>
                <Section title="实验原理" color="#6A1B9A">{LESSON.principle}</Section>
                <Section title="实验器材" color="#0277BD">{LESSON.apparatus}</Section>
              </>
            )}
            <Section title="操作步骤" color="#2E7D32">
              <ol style={styles.ol}>
                {STEP_GUIDE[step].map((line, i) => <li key={i}>{line}</li>)}
              </ol>
            </Section>
            <Section title="注意事项" color="#C62828">
              <ul style={styles.ul}>
                {STEP_NOTES[step].map((line, i) => <li key={i}>{line}</li>)}
              </ul>
            </Section>
            <Section title="实验结论" color="#E65100"><div>{CONCLUSION[step]}</div></Section>
          </div>

          <div style={styles.sideFooter}>
            <button
              type="button"
              style={{ ...styles.primary, ...(running ? styles.busy : null) }}
              disabled={running}
              onClick={primaryFn}
            >
              {primaryLabel}
            </button>
            <div style={styles.footNote}>{footNote}</div>
          </div>
        </aside>
      </div>
    </SceneShell>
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
  workspace: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#F7FAFD' },
  workspaceStack: { flexDirection: 'column' },
  demoPane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },
  demoPaneStack: { flex: '0 0 auto', height: '38vh', minHeight: 250 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvasAbs: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 12, background: '#F7FAFD', touchAction: 'none' },
  railRow: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 6, flex: '0 0 auto' },
  side: {
    width: 350,
    flex: '0 0 350px',
    minHeight: 0,
    background: '#fff',
    borderLeft: '1px solid #DDE5ED',
    boxShadow: '-6px 0 18px rgba(38,50,56,0.04)',
    display: 'flex',
    flexDirection: 'column',
  },
  sideCompact: { width: 284, flex: '0 0 284px' },
  sideStack: {
    width: '100%',
    flex: '1 1 auto',
    maxHeight: 'none',
    minHeight: 0,
    borderLeft: 'none',
    borderTop: '1px solid #DDE5ED',
    boxShadow: '0 -6px 18px rgba(38,50,56,0.10)',
  },
  sideScroll: { flex: '1 1 auto', minHeight: 0, overflowY: 'auto', padding: '12px 14px 10px', boxSizing: 'border-box' },
  sideFooter: { flex: '0 0 auto', padding: '8px 14px 12px', borderTop: '1px solid #EEF2F6', background: '#fff' },
  panelHead: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 10 },
  panelTitle: { fontSize: 15, fontWeight: 800, color: '#263238' },
  panelSub: { fontSize: 11, color: '#78909C', marginTop: 3 },
  badge: { fontSize: 10, color: '#1565C0', background: '#E3F2FD', borderRadius: 999, padding: '3px 8px', whiteSpace: 'nowrap' },
  stepRow: { display: 'flex', gap: 5, marginBottom: 10, flexWrap: 'wrap' },
  stepBtn: { flex: '1 1 21%', border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 7, padding: '7px 2px', fontSize: 10.5, cursor: 'pointer', whiteSpace: 'nowrap' },
  stepOn: { flex: '1 1 21%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 7, padding: '7px 2px', fontSize: 10.5, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' },
  section: { borderTop: '1px solid #EEF2F6', padding: '6px 0 5px' },
  sectionTitle: { fontSize: 11, fontWeight: 800, letterSpacing: 0.4, marginBottom: 4 },
  sectionBody: { fontSize: 11.5, lineHeight: 1.65, color: '#455A64' },
  ol: { margin: 0, paddingLeft: 17 },
  ul: { margin: 0, paddingLeft: 16 },
  liveCard: { display: 'grid', gridTemplateColumns: '1fr 1fr 1.1fr', gap: 6, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '7px 9px', marginTop: 4 },
  liveCardCompact: { gridTemplateColumns: '1fr 1fr 1.05fr' },
  liveItem: { display: 'flex', flexDirection: 'column', gap: 2, fontSize: 10, color: '#78909C', minWidth: 0 },
  railBtn: { border: '1px solid #CFD8DC', background: 'rgba(255,255,255,0.92)', color: '#546E7A', borderRadius: 999, padding: '5px 10px', fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 1px 4px rgba(38,50,56,0.08)' },
  railOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 700 },
  railGo: { border: '1px solid #FB8C00', background: 'rgba(255,243,224,0.95)', color: '#E65100', fontWeight: 700 },
  primary: { width: '100%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8, padding: '10px 8px', fontSize: 13, fontWeight: 700, cursor: 'pointer' },
  busy: { opacity: 0.62, cursor: 'default' },
  footNote: { marginTop: 6, fontSize: 10, color: '#90A4AE', textAlign: 'center' },
}