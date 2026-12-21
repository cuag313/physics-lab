/**
 * ProjectileMotionScene.jsx — 斜抛运动仿真实验（力学 · 高中力学 · 必修二）Tab1 实验演示 + 双 Tab 外壳
 *
 * 【样板结构】SceneShell 双 Tab：
 *   Tab1「📊 实验演示」：对标抖音（docs/references/projectileMotion/douyin.md）
 *     · 左侧舞台四步演示（DUR [9.4, 10.4, 10.4, 9.6]）：
 *         ① 怎么分解？v₀ = 20 m/s、θ = 45° 一次飞行：等时间点 0.2 s、水平/竖直投影、最高点定格（vy = 0，vx = 14.1 m/s）
 *         ② 改变发射角 θ：30° / 45° / 60° 三发叠画（R = 35.3 / 40.8 / 35.3 m）→ 45° 最大、互余角相等
 *         ③ 改变初速度 v₀：45° 下 v₀ = 10 / 15 / 20 m/s（R = 10.2 / 23.0 / 40.8 m）＋ R–v₀² 过原点直线
 *         ④ 易错辨析 + 空气阻力：无阻力（橙）vs 篮球（紫）同屏对比；三条易错逐条亮出；给结论
 *     · 右侧栏六栏 RichText（**加粗** 关键数字/结论）：实验目的 / 原理 / 器材 / 操作步骤 / 注意事项 / 实验结论
 *   Tab2「🔧 自己动手」：对标 PhET Projectile Motion → NbProjectileLab.jsx（写实仿真实验台）
 * 口径全部来自 projectileModel.js；画法来自 projectileRig.js。
 */
import React, { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import SceneShell from '../ui/SceneShell'
import RichText from '../ui/RichText'
import NbProjectileLab from './NbProjectileLab'
import {
  DEFAULTS, idealInfo, makeTrajectory, stateAt, equalTimeDots,
} from './projectileModel'
import {
  PM, drawPmLauncher, drawPmBall, drawPmVectors,
} from './projectileRig'
import { card, txt, rr, tagC, FONT, MONO } from './densityRig'

const DESIGN_H = 480
const MIN_W = 520
/* 画布坐标（design units，原点在画布中心，x 向右、y 向下）：
 *   k = h / 480（高度定标，保证场景高度够用），设计宽 W = w / k 随容器自适应 →
 *   天空 / 草地 / 标尺满铺整个左侧区域；世界比例 s 由「落点须落在读数卡左侧」与「最高点须低于标题」共同决定。
 *   读数卡浮在右上、公式条浮在左下（草地带上），世界原点 O 在左下（发射器处）。 */
let L = makeLayout(720, 480, false)
function makeLayout(wd, hd, bare = false) {
  const hw = wd / 2
  const hh = hd / 2
  const ox = -hw + 76
  const rcW = 170
  const rcH = 150
  const rcX = bare ? hw + 400 : hw - 12 - rcW
  const groundY = hh - (bare ? 46 : 124)
  const sH = (Math.min(rcX, hw - 12) - 12 - ox) / 42.6
  const sV = (groundY - (-hh + 82)) / 15.4
  const s = Math.max(3.2, Math.min(sH, sV))
  const rc = bare ? { x: 1e5, y: 1e5, w: rcW, h: rcH } : { x: rcX, y: -hh + 68, w: rcW, h: rcH }
  /* bare（手机横屏 / 很窄的左栏）：画布内不画读数卡与公式条（读数看右侧 live 卡与步骤栏），把整块画布让给场景 */
  return { wd, hd, hw, hh, left: -hw, right: hw, top: -hh, bottom: hh, ox, groundY, s, rc, rcOn: !bare }
}
const wx = (x) => L.ox + x * L.s
const wy = (y) => L.groundY - y * L.s

const C_BLUE = '#1565C0'
const C_ORANGE = '#E65100'
const C_TEAL = '#00897B'
const C_PURPLE = '#7B1FA2'
const C_GREEN = '#2E7D32'
const C_RED = '#C62828'
const C_INK = '#263238'

/* ---------------- 模型数据（v₀ = 20 m/s、g = 9.8 m/s²） ---------------- */
const TR1 = makeTrajectory({ v0: DEFAULTS.v0, deg: DEFAULTS.angle, air: false })
const I1 = idealInfo(DEFAULTS.v0, DEFAULTS.angle)
const S2_COLORS = ['#1E88E5', '#E65100', '#8E24AA']
const S2_NAMES = ['蓝', '橙', '紫']
const S2_SHOTS = [30, 45, 60].map((deg, i) => ({ deg, color: S2_COLORS[i], t0: 0.35 + i * 3.1, tr: makeTrajectory({ v0: 20, deg, air: false }) }))
const S3_COLORS = ['#1E88E5', '#2E7D32', '#E65100']
const S3_SHOTS = [10, 15, 20].map((v0, i) => ({ v0, color: S3_COLORS[i], t0: 0.35 + i * 3.1, tr: makeTrajectory({ v0, deg: 45, air: false }) }))
const FLY = 2.6
const TRD = makeTrajectory({ v0: 20, deg: 45, air: true, projId: 'basketball' })

const DUR = [9.4, 10.4, 10.4, 9.6]

/* 步骤 ① 时间轴 */
const A1 = { launch: 0.55, asc: 2.45, hold: 3.45, land: 5.45 }
/* 步骤 ④ 时间轴 */
const A4 = { launch: 0.35, land: 0.35 + FLY, e1: 1.32, e2: 3.25, e3: 4.6, fin: 5.9 }

/* ---------------- 音效（失败静默） ---------------- */
let audioCtx = null
function ensureAudio() {
  try {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext
      if (AC) audioCtx = new AC()
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume()
  } catch { /* ignore */ }
}
function ding(vol = 1) {
  try {
    ensureAudio()
    if (!audioCtx) return
    const mk = (freq, t0, dur) => {
      const o = audioCtx.createOscillator()
      const g = audioCtx.createGain()
      o.type = 'sine'
      o.frequency.value = freq
      g.gain.setValueAtTime(0.07 * vol, audioCtx.currentTime + t0)
      g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + t0 + dur)
      g.connect(audioCtx.destination)
      o.start(audioCtx.currentTime + t0)
      o.stop(audioCtx.currentTime + t0 + dur)
    }
    mk(1568, 0, 0.16)
    mk(2093, 0.07, 0.22)
  } catch { /* ignore */ }
}

/* ---------------- 侧栏文案（RichText：**加粗**，简练、关键数字醒目） ---------------- */
const LESSON = {
  purpose: '用仿真探究**斜抛运动的分解**与**射程规律**：斜抛 = 水平匀速 + 竖直匀变速；等高时 **45° 射程最大**、互余角射程相等、**R = v₀²sin2θ/g**。',
  principle: '**分解**（θ 为仰角、v₀ 为初速度）：\n**水平**：x = v₀cosθ·t（匀速，vx = v₀cosθ 不变）\n**竖直**：y = v₀sinθ·t − ½gt²（匀变速，**a = g 竖直向下**）\n消去 t：**y = x·tanθ − g·x²/(2v₀²cos²θ)**（抛物线）。\n**等高（h = 0）、不计阻力**时：\nT = 2v₀sinθ/g，H = **v₀²sin²θ/(2g)**，R = **v₀²sin2θ/g**\n⇒ 同一 v₀：θ 与 90° − θ 射程相等、**θ = 45° 最大**；同一 θ：**R ∝ v₀²**。',
  apparatus: '**仿真发射器**（炮口 O 与落地点等高）、**角度盘**（5°/格）、**弹丸 6 种**（炮弹 / 棒球 / 高尔夫球 / 篮球 / 保龄球 / 橄榄球）、**地面标尺与卷尺**（0–90 m）、**空气阻力开关**、**速度矢量开关**。本台为**仿真实验**，无真实器材。',
}

const STEPS = [
  { short: '① 怎么分解', name: '怎么分解' },
  { short: '② 改发射角', name: '改变发射角 θ' },
  { short: '③ 改初速度', name: '改变初速度 v₀' },
  { short: '④ 易错+阻力', name: '易错与阻力' },
]

const TOP_TITLE = [
  '① 怎么分解？斜抛 = 水平匀速 + 竖直匀变速',
  '② 改变发射角 θ：30°、45°、60° 谁的射程最远？',
  '③ 改变初速度 v₀：射程 R 与 v₀² 成正比吗？',
  '④ 易错辨析 + 空气阻力：45° 永远最远吗？',
]
const RIGHT_TIP = ['等高 h = 0 · 不计阻力', '同一 v₀ = 20 m/s · 只改 θ', '同一 θ = 45° · 只改 v₀', '等高 + 不计阻力才 45° 最大']

const STEP_GUIDE = [
  [
    '本台 **v₀ = 20 m/s、θ = 45°、不计阻力**（发射点与落地点等高，h = 0）。',
    '分解：**水平**匀速直线运动，vx = v₀cosθ = **14.1 m/s** 不变；**竖直**匀变速直线运动，vy = v₀sinθ − gt。',
    '看等时间点（**每 0.2 s** 一个）：水平间距**处处相等**，竖直点距先大后小（上升减速、下落加速）。',
    '**最高点** vy = 0，但速度 **v = vx = 14.1 m/s ≠ 0**；全程 a = **g = 9.8 m/s²**，竖直向下。',
  ],
  [
    '保持 **v₀ = 20 m/s** 不变，只改发射角：依次试 **θ = 30°、45°、60°**。',
    '读数：30° → R = **35.3 m**；45° → R = **40.8 m**；60° → R = **35.3 m**。',
    '**θ = 45° 射程最大**：R = v₀²·sin2θ/g，2θ = 90° 时 sin2θ = 1 取最大。',
    '**30° 与 60° 射程相等**（互余角 θ + θ′ = 90°）；但 60° 飞得更高、更久：H = 15.3 m、T = 3.53 s。',
  ],
  [
    '保持 **θ = 45°** 不变，只改初速度：依次试 **v₀ = 10、15、20 m/s**。',
    '读数：R = **10.2 → 23.0 → 40.8 m**，R/v₀² = **0.102 恒定**（= 1/g）。',
    '作 R–v₀² 图像：**过原点的直线** ⇒ R ∝ v₀²。',
    'v₀ 从 10 到 20 m/s（**翻倍**），R 从 10.2 到 40.8 m（**变为 4 倍**）。',
  ],
  [
    '同屏对比 v₀ = 20 m/s、θ = 45°：**橙 = 不计阻力**，**紫 = 篮球（有空气阻力）**。',
    '易错①：最高点速度**不为零**，v = vx = 14.1 m/s；②：最高点加速度**仍是 g**，竖直向下。',
    '易错③：45° 射程最大有条件——**发射点与落地点等高、不计空气阻力**。',
    '有阻力（篮球）：轨迹**前后不对称**（落地角 56° > 45°），R 由 **40.8 m 降到 25.5 m**、H 由 10.2 m 降到 7.7 m。',
  ],
]

const STEP_NOTES = [
  [
    '⚠ 口径：**h = 0**（炮口与落地点等高）、g = 9.8 m/s²、不计阻力；有炮高时 45° 不再最大。',
    '⚠ 「等时间点」间隔 **0.2 s**：水平间距相等就是「匀速」的直接证据。',
    '⚠ 理想模型无误差：落地速度大小 = v₀ = 20 m/s，与水平成 45°（对称）。',
  ],
  [
    '⚠ 比较射程只能**同一 v₀**；30° 与 60° 只有 R 相同，H、T 都不同。',
    '⚠ 角度范围 **5°–85°**；θ = 90° 是竖直上抛（R = 0），不在本台范围。',
    '⚠ R = v₀²sin2θ/g 只适用于**等高、不计阻力**。',
  ],
  [
    '⚠ 只看**同一 θ** 下的数据；不同 θ 的 R/v₀² 不同（= sin2θ/g）。',
    '⚠ 正比看 **R–v₀²** 图像（过原点直线）；R–v₀ 图是抛物线，不是正比。',
    '⚠ 地面标尺铺到 **90 m**：v₀ = 30 m/s、45° 时 R = 91.8 m，刚好到达标尺尽头。',
  ],
  [
    '⚠ **最高点 v ≠ 0**：只是 vy = 0，水平分量 vx = v₀cosθ 始终不变。',
    '⚠ **全程 a = g**：最高点加速度也不为零、方向也不变。',
    '⚠ 阻力 F = ½ρCdAv²：篮球（轻而大）降 37.5%，炮弹（重而小）只降 1.3%；有阻力时最优角 < 45°。',
  ],
]

const CONCLUSION = [
  '斜抛 = **水平匀速直线运动**（x = v₀cosθ·t）+ **竖直匀变速直线运动**（y = v₀sinθ·t − ½gt²），轨迹是**抛物线**。最高点 **vy = 0** 但 **v = vx ≠ 0**；全程 **a = g** 竖直向下。',
  '同一 v₀（20 m/s）：**θ = 45° 射程最大（40.8 m）**；**互余角射程相等**（30° 与 60° 都是 35.3 m）。**R = v₀²sin2θ/g**。',
  '同一 θ（45°）：R 与 **v₀² 成正比**——10.2 / 23.0 / 40.8 m 对应 R/v₀² = 0.102 恒定；v₀ 翻倍，射程变 **4 倍**。',
  '45° 最大**有条件**：**等高 + 不计空气阻力**。有阻力时轨迹前后不对称（下落更陡）、R 与 H 都变小（篮球：40.8 → 25.5 m）。',
]

const HANDS_ON = {
  goal: '自己动手：装 4 件器材（发射座 → 角度盘 → 弹丸 → 地面卷尺）→ 调弹丸 / 发射角 θ / 初速度 v₀ / 空气阻力 → ▶ 发射 → 看读数 → ✓ 记录这次结果 → 验证两条规律（① 同一 v₀：45° 最大、互余角相等；② 同一 θ：R ∝ v₀²）→ ✓ 得出结论。',
  apparatus: ['仿真发射座（炮口 O，与落地点等高）', '半圆角度盘（0°–90°，5°/格）', '弹丸 6 种（炮弹/棒球/高尔夫球/篮球/保龄球/橄榄球）', '地面标尺与卷尺（0–90 m）', '空气阻力开关', '速度矢量开关'],
  steps: [
    '按 ①发射座 → ②角度盘 → ③弹丸 → ④地面卷尺 的顺序装配 4 件器材（错序会被提示）。',
    '调参数：选弹丸（默认炮弹）、拖 θ 滑块（或点 30°/45°/60°）、拖 v₀ 滑块（或点 10/15/20/30）、可开/关空气阻力与速度矢量。',
    '点「▶ 发射」，看炮弹飞行（等时间点 0.2 s）、读数卡与地面卷尺；落地后点「✓ 记录这次结果」。',
    '规律 ①：同一 v₀ 下测 30°、45°、60°（不计阻力）→ 45° 最大、30° 与 60° 射程相等。',
    '规律 ②：固定 θ = 45°，改 v₀ 测 10、15、20 m/s → R/v₀² 恒定（R ∝ v₀²）。两条都 ✓ 后点「✓ 得出结论」。',
  ],
  note: '口径：h = 0（发射点与落地点等高），g = 9.8 m/s²；不计阻力时 x = v₀cosθ·t、y = v₀sinθ·t − ½gt²；阻力 F = ½ρCdAv²（RK4，dt = 0.002 s），6 种弹丸质量/直径/Cd 取 PhET 值；记录按「θ|v₀|阻力」去重（不计阻力时射程与弹丸种类无关）；含阻力记录只作对比不计入闸门；规律 ② 要求 R/v₀² 波动 ≤ 1%。',
}

/* ================================================================== */
/* 通用小工具                                                          */
/* ================================================================== */
function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v }

function drawTopBar(ctx, title, chips, active, rightTip) {
  txt(ctx, title, L.left + 18, L.top + 28, { color: C_INK, fs: 15.6, weight: 900 })
  if (rightTip) {
    ctx.save()
    ctx.font = `900 15.6px ${FONT}`
    const tw = ctx.measureText(title).width
    ctx.font = `700 9.8px ${FONT}`
    const rw = ctx.measureText(rightTip).width
    ctx.restore()
    if (tw + rw + 28 <= L.wd - 36) txt(ctx, rightTip, L.right - 18, L.top + 28, { color: '#607D8B', fs: 9.8, weight: 700, align: 'right' })
  }
  let x = L.left + 18
  const y = L.top + 40
  chips.forEach((c, i) => {
    const on = i === active
    const done = i < active
    ctx.save()
    ctx.font = `800 10.2px ${FONT}`
    const tw = ctx.measureText(c).width + 20
    ctx.restore()
    rr(ctx, x, y, tw, 20, 10)
    ctx.fillStyle = on ? '#FFF3E0' : done ? '#E8F5E9' : 'rgba(255,255,255,0.72)'
    ctx.fill()
    ctx.strokeStyle = on ? '#FB8C00' : done ? '#A5D6A7' : '#C9D8E2'
    ctx.lineWidth = 1.1
    ctx.stroke()
    txt(ctx, c, x + tw / 2, y + 10.4, { color: on ? '#E65100' : done ? '#2E7D32' : '#607D8B', fs: 10.2, weight: 800, align: 'center' })
    x += tw + 6.5
  })
}

/* ---------- 舞台内画法 ---------- */
function cloudStage(ctx, cx, cy, s) {
  ctx.save()
  ctx.fillStyle = 'rgba(255,255,255,0.8)'
  ctx.beginPath()
  ctx.arc(cx - 14 * s, cy + 2 * s, 9 * s, 0, Math.PI * 2)
  ctx.arc(cx - 3 * s, cy - 5 * s, 12 * s, 0, Math.PI * 2)
  ctx.arc(cx + 10 * s, cy - 1 * s, 9.5 * s, 0, Math.PI * 2)
  ctx.fill()
  rr(ctx, cx - 22 * s, cy + 2 * s, 46 * s, 9 * s, 4.5 * s)
  ctx.fill()
  ctx.restore()
}

/** 满幅场景底图：天空、太阳、云、远山、草地、0–40 m 地面刻度（铺满整块画布） */
function drawField(ctx) {
  const { left, right, top, bottom, groundY } = L
  const g = ctx.createLinearGradient(0, top, 0, groundY)
  g.addColorStop(0, '#6FC0EF')
  g.addColorStop(0.58, '#BEE4FA')
  g.addColorStop(1, '#ECF7FE')
  ctx.fillStyle = g
  ctx.fillRect(left, top, right - left, groundY - top)
  // 太阳（左上角，避开弹道）
  ctx.save()
  const sx = left + 58
  const sy = top + 146
  const sg = ctx.createRadialGradient(sx, sy, 6, sx, sy, 34)
  sg.addColorStop(0, 'rgba(255,241,118,0.95)')
  sg.addColorStop(1, 'rgba(255,241,118,0)')
  ctx.fillStyle = sg
  ctx.beginPath()
  ctx.arc(sx, sy, 34, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(255,236,84,0.95)'
  ctx.beginPath()
  ctx.arc(sx, sy, 14, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  cloudStage(ctx, left + 158, top + 124, 0.86)
  cloudStage(ctx, left + 252, top + 152, 0.62)
  cloudStage(ctx, left + 330, top + 170, 0.5)
  // 远山（沿地平线铺开）
  ctx.fillStyle = '#BFE3CD'
  const span = right - left
  for (let i = 0; i < 6; i += 1) {
    ctx.beginPath()
    ctx.ellipse(left + 30 + i * (span / 5.4), groundY, 86 - (i % 3) * 12, 18 + (i % 2) * 8, 0, Math.PI, Math.PI * 2)
    ctx.fill()
  }
  // 草地
  const gg = ctx.createLinearGradient(0, groundY, 0, bottom)
  gg.addColorStop(0, '#A8D46A')
  gg.addColorStop(1, '#5E9931')
  ctx.fillStyle = gg
  ctx.fillRect(left, groundY, right - left, bottom - groundY)
  ctx.strokeStyle = '#4E7A27'
  ctx.lineWidth = 1.8
  ctx.beginPath()
  ctx.moveTo(left, groundY)
  ctx.lineTo(right, groundY)
  ctx.stroke()
  // 距离刻度（每 5 m 短刻、每 10 m 长刻 + 数字）
  for (let m = 5; m <= 40; m += 5) {
    const x = wx(m)
    const major = m % 10 === 0
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'
    ctx.lineWidth = major ? 1.3 : 1
    ctx.beginPath()
    ctx.moveTo(x, groundY + 1)
    ctx.lineTo(x, groundY + (major ? 6 : 3.6))
    ctx.stroke()
    if (major) txt(ctx, `${m}`, x, groundY + 12.2, { color: '#FFFFFF', fs: 8.2, align: 'center', weight: 800, font: MONO })
  }
  txt(ctx, 'm', wx(40) + 16, groundY + 12.2, { color: '#FFFFFF', fs: 8.2, align: 'left', weight: 800 })
}

/** 舞台里的发射器（O 点对齐世界原点；比例随世界放大约 1.2–1.3 倍并封顶，避免角度盘过大） */
function drawStageLauncher(ctx, { deg = 45, v0 = 20, showV0 = false, ball = true, projId = 'cannonball' } = {}) {
  ctx.save()
  ctx.translate(L.ox, L.groundY)
  const k = Math.max(0.8, Math.min(1.3, L.s / PM.PPC))
  ctx.scale(k, k)
  ctx.translate(-PM.OX, -PM.GROUND_Y)
  drawPmLauncher(ctx, { seat: true, dial: true, ball, deg, v0, projId, showV0 })
  ctx.restore()
}

/** 舞台弹道（upto = 只画到 t 时刻；dots = 等时间点） */
function drawStageTrail(ctx, tr, { color, width = 2.3, dots = false, upto = null, dash = null, alpha = 1 } = {}) {
  const S = tr.samples
  const tMax = upto == null ? tr.T : Math.min(upto, tr.T)
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  if (dash) ctx.setLineDash(dash)
  ctx.beginPath()
  ctx.moveTo(wx(0), wy(0))
  const stride = Math.max(1, Math.floor(S.length / 300))
  for (let i = stride; i < S.length && S[i].t < tMax; i += stride) ctx.lineTo(wx(S[i].x), wy(S[i].y))
  const cur = stateAt(tr, tMax)
  ctx.lineTo(wx(cur.x), wy(cur.y))
  ctx.stroke()
  ctx.setLineDash([])
  if (dots) {
    equalTimeDots(tr.T).forEach((t) => {
      if (t > tMax + 1e-9 || t < 1e-6) return
      const st = stateAt(tr, t)
      ctx.beginPath()
      ctx.arc(wx(st.x), wy(st.y), 2.15, 0, Math.PI * 2)
      ctx.fillStyle = color
      ctx.fill()
      ctx.strokeStyle = '#FFFFFF'
      ctx.lineWidth = 0.85
      ctx.stroke()
    })
  }
  ctx.restore()
}

function stageFlag(ctx, R, label, color, level = 0, dx = 2) {
  const x = wx(R)
  const h = 24 + level * 12
  const y0 = L.groundY - 1
  ctx.save()
  ctx.strokeStyle = '#37474F'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(x, y0)
  ctx.lineTo(x, y0 - h)
  ctx.stroke()
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(x, y0 - h)
  ctx.lineTo(x + 14, y0 - h + 4.6)
  ctx.lineTo(x, y0 - h + 9.2)
  ctx.closePath()
  ctx.fill()
  ctx.beginPath()
  ctx.arc(x, y0, 2.6, 0, Math.PI * 2)
  ctx.fill()
  if (label) txt(ctx, label, Math.min(L.right - 36, x + dx), y0 - h - 9, { color, fs: 9.6, align: 'center', weight: 800, font: MONO })
  ctx.restore()
}

function stageTag(ctx, text, { x = L.left + 18, y = L.top + 84, color = '#0D47A1', bg = 'rgba(255,255,255,0.9)', stroke = '#B3D9F2' } = {}) {
  ctx.save()
  ctx.font = `800 10.4px ${FONT}`
  const w = ctx.measureText(text).width + 20
  rr(ctx, x, y - 10.5, w, 21, 10.5)
  ctx.fillStyle = bg
  ctx.fill()
  ctx.strokeStyle = stroke
  ctx.lineWidth = 1
  ctx.stroke()
  txt(ctx, text, x + 10, y + 0.6, { color, fs: 10.4, weight: 800 })
  ctx.restore()
}

/* 满幅场景不再需要裁切框：保留同名入口，让四个步骤的舞台段落顺序不变 */
function drawStageFrame(ctx, fn) { fn() }

function plate(ctx, lines) {
  if (!L.rcOn) return
  const vis = lines.filter(Boolean)
  const w = Math.min(470, L.wd - 36)
  const h = 17 + vis.length * 21
  const x = L.left + 18
  const y = L.bottom - 9 - h
  card(ctx, x, y, w, h, { r: 13, stroke: '#DDE5ED', fill: 'rgba(255,255,255,0.93)' })
  vis.forEach((l, i) => {
    txt(ctx, l.text, x + 17, y + 16 + i * 21, { color: l.color || '#455A64', fs: (l.fs || 10) + 0.5, weight: l.weight || 800 })
  })
}

function readCardBase(ctx) {
  card(ctx, L.rc.x, L.rc.y, L.rc.w, L.rc.h, { r: 14, stroke: '#D7E3EE', fill: 'rgba(255,255,255,0.95)' })
}

function sepH(ctx, y) {
  ctx.save()
  ctx.strokeStyle = '#E9EFF5'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(L.rc.x + 11, y)
  ctx.lineTo(L.rc.x + L.rc.w - 11, y)
  ctx.stroke()
  ctx.restore()
}

function shotStates(t, shots) {
  return shots.map((s) => {
    const el = t - s.t0
    if (el < 0) return { started: false, flying: false, done: false, tSim: 0 }
    if (el < FLY) return { started: true, flying: true, done: false, tSim: (el / FLY) * s.tr.T }
    return { started: true, flying: false, done: true, tSim: s.tr.T }
  })
}

/* ================================================================== */
/* 步骤 ①：怎么分解？（v₀ = 20 m/s，θ = 45°）                            */
/* ================================================================== */
function step1Sim(t) {
  const tA = I1.tApex
  const T = TR1.T
  if (t < A1.launch) return { ts: 0, phase: 'idle' }
  if (t < A1.asc) return { ts: ((t - A1.launch) / (A1.asc - A1.launch)) * tA, phase: 'up' }
  if (t < A1.hold) return { ts: tA, phase: 'apex' }
  if (t < A1.land) return { ts: tA + ((t - A1.hold) / (A1.land - A1.hold)) * (T - tA), phase: 'down' }
  return { ts: T, phase: 'landed' }
}

function drawStep1(ctx, t) {
  const RC = L.rc
  const { ts, phase } = step1Sim(t)
  const flying = phase === 'up' || phase === 'apex' || phase === 'down'
  const st = stateAt(TR1, ts)
  const bx = wx(st.x)
  const by = wy(st.y)

  drawStageFrame(ctx, () => {
    // 影子（水平方向匀速的直观证据）
    if (phase !== 'idle') {
      ctx.save()
      ctx.fillStyle = 'rgba(38,50,56,0.28)'
      ctx.beginPath()
      ctx.ellipse(wx(Math.min(st.x, TR1.R)), L.groundY + 1.8, 7.2, 2.0, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
    // 弹道（带等时间点）
    if (phase !== 'idle') drawStageTrail(ctx, TR1, { color: C_ORANGE, width: 2.5, dots: true, upto: ts })
    // 落地后的等时间点「水平投影」：竖直虚线落到地面 + 地面点（间距处处相等）
    if (t >= A1.land) {
      const p = clamp01((t - A1.land) / 1.5)
      const tsArr = equalTimeDots(TR1.T).filter((x) => x > 0.01 && x < TR1.T - 1e-6)
      tsArr.forEach((tt, i) => {
        if ((i + 1) / tsArr.length > p + 1e-9) return
        const s2 = stateAt(TR1, tt)
        ctx.save()
        ctx.strokeStyle = 'rgba(230,81,0,0.34)'
        ctx.setLineDash([2.4, 2.4])
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(wx(s2.x), wy(s2.y))
        ctx.lineTo(wx(s2.x), L.groundY)
        ctx.stroke()
        ctx.setLineDash([])
        ctx.fillStyle = C_ORANGE
        ctx.beginPath()
        ctx.arc(wx(s2.x), L.groundY, 2.3, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      })
    }
    // 发射器
    drawStageLauncher(ctx, { deg: DEFAULTS.angle, v0: DEFAULTS.v0, showV0: phase === 'idle', ball: !flying })
    // 飞行小球 + 速度矢量
    if (flying) {
      drawPmBall(ctx, bx, by, 'cannonball', 6.2)
      drawPmVectors(ctx, st, bx, by, { scale: (1.45 * L.s) / 6.4 })
    }
    if (phase === 'landed') stageFlag(ctx, TR1.R, 'R = 40.8 m', C_ORANGE, 0)
    // 最高点定格药丸（出现于到达最高点，落地 2 s 后收起；锚在世界坐标 (13.44 m, 18.75 m)，位于弹道上方避开 rig 的 vy = 0 小药丸）
    if (t >= A1.asc - 0.04 && t < 7.45) {
      tagC(ctx, wx(13.44), wy(18.75), '最高点：vy = 0，vx = 14.1 m/s ≠ 0', { bg: 'rgba(255,243,224,0.97)', stroke: '#FFB74D', color: '#BF360C', fs: 9.4, h: 20, padX: 9 })
    }
    // 顶部题注
    let cap = '停住看：水平间距相等，竖直点距先大后小'
    if (phase === 'idle') cap = 'v₀ = 20 m/s，θ = 45°：准备发射'
    else if (phase === 'up' || phase === 'down') cap = `飞行中 t = ${ts.toFixed(2)} s · 等时间点间隔 0.2 s`
    else if (phase === 'apex') cap = '到达最高点：竖直速度减到 0！'
    else if (t >= A1.land) cap = '等时间点 0.2 s：水平间距处处相等 ✓'
    stageTag(ctx, cap, { color: phase === 'apex' ? '#BF360C' : '#0D47A1', stroke: phase === 'apex' ? '#FFB74D' : '#B3D9F2', bg: phase === 'apex' ? 'rgba(255,243,224,0.95)' : 'rgba(255,255,255,0.9)' })
  })

  // —— 右侧读数卡 ——
  readCardBase(ctx)
  txt(ctx, 'v₀ = 20 m/s，θ = 45°（不计阻力）', RC.x + 10, RC.y + 15, { color: '#37474F', fs: 9.0, weight: 800 })
  sepH(ctx, RC.y + 24)
  txt(ctx, '水平：匀速', RC.x + 10, RC.y + 36, { color: C_TEAL, fs: 9.0, weight: 800 })
  txt(ctx, 'vx = v₀cosθ = 14.1 m/s 不变', RC.x + 10, RC.y + 48.5, { color: '#37474F', fs: 8.3, weight: 700 })
  txt(ctx, '竖直：匀变速（a = g）', RC.x + 10, RC.y + 64, { color: C_RED, fs: 9.0, weight: 800 })
  txt(ctx, 'vy 先减小到 0，再反向增大', RC.x + 10, RC.y + 76.5, { color: '#37474F', fs: 8.3, weight: 700 })
  sepH(ctx, RC.y + 85)
  const apexOn = phase === 'apex' || phase === 'down' || phase === 'landed'
  txt(ctx, '最高点（t = 1.44 s）', RC.x + 10, RC.y + 96, { color: apexOn ? '#BF360C' : '#90A4AE', fs: 9.0, weight: 800 })
  txt(ctx, 'vy = 0，v = vx = 14.1 m/s ≠ 0', RC.x + 10, RC.y + 109, { color: apexOn ? C_ORANGE : '#B0BEC5', fs: 8.4, weight: 800 })
  sepH(ctx, RC.y + 117)
  if (phase === 'idle') {
    txt(ctx, '点「▶ 演示」看这次飞行', RC.x + 10, RC.y + 132, { color: '#90A4AE', fs: 8.4, weight: 700 })
  } else {
    txt(ctx, `t = ${ts.toFixed(2)} s  x = ${st.x.toFixed(1)}  y = ${st.y.toFixed(1)}`, RC.x + 10, RC.y + 129, { color: '#263238', fs: 8.0, weight: 700, font: MONO })
    txt(ctx, phase === 'landed' ? 'R = 40.8 m · H = 10.2 m' : '最高 H = 10.2 m · 射程 R = 40.8 m', RC.x + 10, RC.y + 141.5, { color: C_ORANGE, fs: 8.2, weight: 800, font: MONO })
  }

  plate(ctx, [
    { text: '把斜抛「拆」成两个直线运动：', color: '#37474F', fs: 9.6 },
    t >= A1.launch ? { text: '水平：x = v₀cosθ·t（匀速）→ vx 不变', color: C_TEAL, fs: 10 } : null,
    t >= A1.asc ? { text: '竖直：y = v₀sinθ·t − ½gt²（匀变速，a = g 向下）', color: C_RED, fs: 10 } : null,
    t >= A1.hold ? { text: '轨迹：y = x·tanθ − g·x²/(2v₀²cos²θ) → 抛物线', color: '#37474F', fs: 10 } : null,
  ])
}

/* ================================================================== */
/* 步骤 ②：改变发射角 θ（30° / 45° / 60°，v₀ = 20 m/s）                   */
/* ================================================================== */
function drawStep2(ctx, t) {
  const RC = L.rc
  const sts = shotStates(t, S2_SHOTS)
  const flyingIdx = sts.findIndex((q) => q.flying)
  const nextIdx = sts.findIndex((q) => !q.done)
  const doneCount = sts.filter((q) => q.done).length
  const flyShot = flyingIdx >= 0 ? S2_SHOTS[flyingIdx] : null

  drawStageFrame(ctx, () => {
    S2_SHOTS.forEach((s, i) => {
      if (!sts[i].started) return
      drawStageTrail(ctx, s.tr, { color: s.color, dots: sts[i].done, upto: sts[i].tSim })
    })
    S2_SHOTS.forEach((s, i) => {
      if (!sts[i].done) return
      if (s.deg === 30) stageFlag(ctx, s.tr.R, '30°', s.color, 0, -16)
      else if (s.deg === 60) stageFlag(ctx, s.tr.R, '60°', s.color, 1, 16)
      else stageFlag(ctx, s.tr.R, `${s.deg}°`, s.color, 0, 2)
    })
    // 当前/下一发的角度
    let launcherDeg = 60
    if (flyingIdx >= 0) launcherDeg = S2_SHOTS[flyingIdx].deg
    else if (nextIdx >= 0) launcherDeg = S2_SHOTS[nextIdx].deg
    drawStageLauncher(ctx, { deg: launcherDeg, v0: 20, showV0: !flyShot, ball: !flyShot })
    if (flyShot) {
      const st = stateAt(flyShot.tr, sts[flyingIdx].tSim)
      drawPmBall(ctx, wx(st.x), wy(st.y), 'cannonball', 6.2)
      ctx.save()
      ctx.fillStyle = 'rgba(38,50,56,0.26)'
      ctx.beginPath()
      ctx.ellipse(wx(st.x), L.groundY + 1.8, 6.6, 1.9, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
    let cap
    if (flyShot) cap = `第 ${flyingIdx + 1} 发：θ = ${flyShot.deg}°（${S2_NAMES[flyingIdx]}）飞行中…`
    else if (nextIdx > 0) cap = `下一发：θ = ${S2_SHOTS[nextIdx].deg}°（${S2_NAMES[nextIdx]}）`
    else if (nextIdx === 0) cap = 'v₀ = 20 m/s 不变，依次试 30°、45°、60°'
    else cap = '三发落地：谁最远？谁和谁一样远？'
    stageTag(ctx, cap, { color: doneCount === 3 && t >= 9.3 ? '#BF360C' : '#0D47A1', stroke: doneCount === 3 && t >= 9.3 ? '#FFB74D' : '#B3D9F2', bg: doneCount === 3 && t >= 9.3 ? 'rgba(255,243,224,0.95)' : 'rgba(255,255,255,0.9)' })
  })

  // —— 读数卡 ——
  readCardBase(ctx)
  txt(ctx, 'v₀ = 20 m/s 不变，只改 θ', RC.x + 10, RC.y + 15, { color: '#37474F', fs: 9.2, weight: 800 })
  sepH(ctx, RC.y + 24)
  S2_SHOTS.forEach((s, i) => {
    const q = sts[i]
    const y0 = RC.y + 35 + i * 33
    if (q.done) {
      ctx.save()
      ctx.fillStyle = s.color
      ctx.beginPath()
      ctx.arc(RC.x + 15, y0 - 3.2, 3.4, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
      txt(ctx, `θ = ${s.deg}°   R = ${s.tr.R.toFixed(1)} m`, RC.x + 23, y0, { color: s.color, fs: 9.4, weight: 800 })
      txt(ctx, `H = ${s.tr.H.toFixed(1)} m · T = ${s.tr.T.toFixed(2)} s`, RC.x + 23, y0 + 12.5, { color: '#607D8B', fs: 8.0, weight: 700, font: MONO })
    } else {
      ctx.save()
      ctx.strokeStyle = '#B0BEC5'
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.arc(RC.x + 15, y0 - 3.2, 3.2, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
      txt(ctx, `θ = ${s.deg}°   R = ${q.flying ? '飞行中…' : '—'}`, RC.x + 23, y0, { color: '#90A4AE', fs: 9.4, weight: 700 })
      txt(ctx, 'H = —   T = —', RC.x + 23, y0 + 12.5, { color: '#B0BEC5', fs: 8.0, weight: 700, font: MONO })
    }
  })
  sepH(ctx, RC.y + 130)
  if (t >= 9.25) {
    txt(ctx, '✓ 45° 最远；30° = 60°', RC.x + 10, RC.y + 141.5, { color: C_ORANGE, fs: 8.9, weight: 900 })
  } else {
    txt(ctx, '看 R：哪个最大？哪两个相等？', RC.x + 10, RC.y + 141.5, { color: '#90A4AE', fs: 8.3, weight: 700 })
  }

  plate(ctx, [
    { text: '同一 v₀：R = v₀²·sin2θ / g（等高、不计阻力）', color: '#37474F', fs: 10 },
    t >= S2_SHOTS[1].t0 + FLY ? { text: 'θ = 45° ⇒ 2θ = 90°，sin2θ = 1 ⇒ R 最大 = v₀²/g', color: C_ORANGE, fs: 10 } : null,
    t >= S2_SHOTS[1].t0 + FLY + 0.25 ? { text: '30° 与 60°：sin60° = sin120° ⇒ R 相同（互余角）', color: C_PURPLE, fs: 10 } : null,
  ])
}

/* ================================================================== */
/* 步骤 ③：改变初速度 v₀（θ = 45°，v₀ = 10 / 15 / 20 m/s）               */
/* ================================================================== */
function drawStep3(ctx, t) {
  const RC = L.rc
  const sts = shotStates(t, S3_SHOTS)
  const flyingIdx = sts.findIndex((q) => q.flying)
  const nextIdx = sts.findIndex((q) => !q.done)
  const flyShot = flyingIdx >= 0 ? S3_SHOTS[flyingIdx] : null

  drawStageFrame(ctx, () => {
    S3_SHOTS.forEach((s, i) => {
      if (!sts[i].started) return
      drawStageTrail(ctx, s.tr, { color: s.color, dots: sts[i].done, upto: sts[i].tSim })
    })
    S3_SHOTS.forEach((s, i) => {
      if (!sts[i].done) return
      stageFlag(ctx, s.tr.R, '', s.color, 0)
    })
    // 落点标签：数值写在旗杆右侧（贴着地面线，避开左侧 θ 药丸与上方弹道）
    S3_SHOTS.forEach((s, i) => {
      if (!sts[i].done) return
      txt(ctx, `${s.tr.R.toFixed(1)} m`, wx(s.tr.R) + 6, L.groundY - 12, { color: s.color, fs: 9.0, align: 'left', weight: 800, font: MONO })
    })
    let launcherV0 = 20
    if (flyShot) { launcherV0 = flyShot.v0 } else if (nextIdx >= 0) { launcherV0 = S3_SHOTS[nextIdx].v0 }
    drawStageLauncher(ctx, { deg: 45, v0: launcherV0, showV0: !flyShot, ball: !flyShot })
    if (flyShot) {
      const st = stateAt(flyShot.tr, sts[flyingIdx].tSim)
      drawPmBall(ctx, wx(st.x), wy(st.y), 'cannonball', 6.2)
    }
    let cap
    if (flyShot) cap = `第 ${flyingIdx + 1} 发：v₀ = ${flyShot.v0} m/s（${S2_NAMES[flyingIdx]}）飞行中…`
    else if (nextIdx > 0) cap = `下一发：v₀ = ${S3_SHOTS[nextIdx].v0} m/s（${S2_NAMES[nextIdx]}）`
    else if (nextIdx === 0) cap = 'θ = 45° 不变，只改初速度 v₀'
    else cap = 'v₀ 翻倍 → R 变为 4 倍！'
    stageTag(ctx, cap, { color: nextIdx < 0 ? '#BF360C' : '#0D47A1', stroke: nextIdx < 0 ? '#FFB74D' : '#B3D9F2', bg: nextIdx < 0 ? 'rgba(255,243,224,0.95)' : 'rgba(255,255,255,0.9)' })
  })

  // —— 读数卡：表 + R–v₀² 小图 ——
  readCardBase(ctx)
  txt(ctx, 'θ = 45° 不变，只改 v₀', RC.x + 10, RC.y + 15, { color: '#37474F', fs: 9.2, weight: 800 })
  sepH(ctx, RC.y + 24)
  txt(ctx, 'v₀ (m/s)', RC.x + 11, RC.y + 34, { color: '#78909C', fs: 8.2, weight: 700 })
  txt(ctx, 'R (m)', RC.x + 102, RC.y + 34, { color: '#78909C', fs: 8.2, weight: 700, align: 'right' })
  txt(ctx, 'R/v₀²', RC.x + 159, RC.y + 34, { color: '#78909C', fs: 8.2, weight: 700, align: 'right' })
  S3_SHOTS.forEach((s, i) => {
    const q = sts[i]
    const y0 = RC.y + 47 + i * 13.8
    if (q.done) {
      txt(ctx, `${s.v0}`, RC.x + 11, y0, { color: s.color, fs: 9.2, weight: 800, font: MONO })
      txt(ctx, s.tr.R.toFixed(1), RC.x + 102, y0, { color: s.color, fs: 9.2, weight: 800, font: MONO, align: 'right' })
      txt(ctx, (s.tr.R / (s.v0 * s.v0)).toFixed(3), RC.x + 159, y0, { color: C_ORANGE, fs: 9.2, weight: 800, font: MONO, align: 'right' })
    } else {
      txt(ctx, `${s.v0}`, RC.x + 11, y0, { color: '#90A4AE', fs: 9.2, weight: 700, font: MONO })
      txt(ctx, q.flying ? '…' : '—', RC.x + 102, y0, { color: '#B0BEC5', fs: 9.2, weight: 700, font: MONO, align: 'right' })
      txt(ctx, '—', RC.x + 159, y0, { color: '#B0BEC5', fs: 9.2, weight: 700, font: MONO, align: 'right' })
    }
  })
  sepH(ctx, RC.y + 86)
  // R–v₀² 小图（v₀²: 0–400；R: 0–42 m）
  const gx0 = RC.x + 27
  const gy0 = RC.y + 130
  const gw = 118
  const gh = 31
  txt(ctx, 'R–v₀² 图像', RC.x + 11, RC.y + 95, { color: '#546E7A', fs: 8.2, weight: 800 })
  ctx.save()
  ctx.strokeStyle = '#B0BEC5'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(gx0, gy0 - gh)
  ctx.lineTo(gx0, gy0)
  ctx.lineTo(gx0 + gw, gy0)
  ctx.stroke()
  ctx.restore()
  txt(ctx, 'v₀²', gx0 + gw + 5, gy0, { color: '#78909C', fs: 7.6, weight: 700, align: 'left' })
  const gx = (v2) => gx0 + (v2 / 400) * gw
  const gy = (R) => gy0 - (R / 42) * gh
  // 直线（三点全落地后生长）
  const nDone = sts.filter((q) => q.done).length
  if (nDone === 3) {
    const gp = clamp01((t - (S3_SHOTS[2].t0 + FLY)) / 0.7)
    ctx.save()
    ctx.strokeStyle = C_ORANGE
    ctx.lineWidth = 1.8
    ctx.beginPath()
    ctx.moveTo(gx(0), gy(0))
    ctx.lineTo(gx(400 * gp), gy(42 * 0.976 * gp))
    ctx.stroke()
    ctx.restore()
  }
  S3_SHOTS.forEach((s, i) => {
    if (!sts[i].done) return
    ctx.save()
    ctx.fillStyle = s.color
    ctx.beginPath()
    ctx.arc(gx(s.v0 * s.v0), gy(s.tr.R), 2.6, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  })
  if (t >= 9.5) {
    txt(ctx, 'R/v₀² = 0.102 恒定 ⇒ R ∝ v₀²', RC.x + 10, RC.y + 141.5, { color: C_ORANGE, fs: 8.6, weight: 900 })
  } else {
    txt(ctx, '看点：R/v₀² 是否恒定？', RC.x + 10, RC.y + 141.5, { color: '#90A4AE', fs: 8.3, weight: 700 })
  }

  plate(ctx, [
    { text: 'θ = 45°：R = v₀²/g ⇒ R 与 v₀² 成正比', color: '#37474F', fs: 10 },
    t >= S3_SHOTS[1].t0 + FLY ? { text: 'v₀ 10 → 15 m/s（1.5 倍）：R 10.2 → 23.0 m（2.25 倍）', color: C_TEAL, fs: 10 } : null,
    t >= S3_SHOTS[2].t0 + FLY + 0.1 ? { text: 'v₀ 10 → 20 m/s（翻倍）：R 10.2 → 40.8 m（4 倍）✓', color: C_ORANGE, fs: 10 } : null,
  ])
}

/* ================================================================== */
/* 步骤 ④：易错辨析 + 空气阻力（45°、20 m/s：无阻力 vs 篮球）              */
/* ================================================================== */
function step4Sim(t) {
  const el = t - A4.launch
  if (el < 0) return { ti: 0, td: 0 }
  if (el >= FLY) return { ti: TR1.T, td: TRD.T }
  return { ti: (el / FLY) * TR1.T, td: (el / FLY) * TRD.T }
}

function drawStep4(ctx, t) {
  const RC = L.rc
  const { ti, td } = step4Sim(t)
  const landed = t >= A4.land
  const si = stateAt(TR1, ti)
  const sd = stateAt(TRD, td)

  drawStageFrame(ctx, () => {
    drawStageTrail(ctx, TRD, { color: C_PURPLE, width: 2.4, dots: landed, upto: td, dash: [5.5, 3.6] })
    drawStageTrail(ctx, TR1, { color: C_ORANGE, width: 2.8, dots: landed, upto: ti })
    if (landed) {
      stageFlag(ctx, TRD.R, '25.5 m', C_PURPLE, 1)
      stageFlag(ctx, TR1.R, '40.8 m', C_ORANGE, 0)
    }
    drawStageLauncher(ctx, { deg: 45, v0: 20, showV0: t < A4.launch, ball: t < A4.launch, projId: 'basketball' })
    if (t >= A4.launch) {
      // 两球同屏（无阻力炮弹 / 有阻力篮球）
      drawPmBall(ctx, wx(si.x), wy(si.y), 'cannonball', 6.0)
      drawPmBall(ctx, wx(sd.x), wy(sd.y), 'basketball', 7.0)
    }
    stageTag(ctx, '橙 = 无阻力 ｜ 紫 = 有阻力（篮球）', { color: '#4A148C', stroke: '#CE93D8', bg: 'rgba(243,229,245,0.92)' })
    if (landed) {
      // 「无阻力：对称」贴橙线上方；紫色「下落更陡」放在紫线下方空档（避开 θ 药丸、落点旗标与曲线）
      tagC(ctx, wx(24.5), wy(11.9), '无阻力：对称', { bg: 'rgba(255,243,224,0.95)', stroke: '#FFB74D', color: '#BF360C', fs: 9.0, h: 18, padX: 8 })
      tagC(ctx, wx(18.0), wy(3.4), '下落更陡', { bg: 'rgba(243,229,245,0.96)', stroke: '#AB47BC', color: '#4A148C', fs: 9.0, h: 18, padX: 8 })
    }
  })

  // —— 读数卡：三条易错 ——
  readCardBase(ctx)
  txt(ctx, '⚠ 三个易错说法（45°，20 m/s）', RC.x + 11, RC.y + 15, { color: '#37474F', fs: 8.8, weight: 800 })
  sepH(ctx, RC.y + 24)
  const items = [
    [A4.e1, '✗ 最高点速度为零', '✓ v = vx = 14.1 m/s（仅 vy = 0）'],
    [A4.e2, '✗ 最高点加速度为零或反向', '✓ 全程 a = g，竖直向下'],
    [A4.e3, '✗ 45° 射程永远最大', '✓ 需等高 + 不计空气阻力'],
  ]
  items.forEach(([tt, bad, good], i) => {
    const y0 = RC.y + 39 + i * 33
    const on = t >= tt
    txt(ctx, bad, RC.x + 10, y0, { color: on ? C_RED : '#B0BEC5', fs: 8.8, weight: 800 })
    txt(ctx, good, RC.x + 10, y0 + 12.5, { color: on ? C_GREEN : '#CFD8DC', fs: 8.3, weight: 800 })
  })
  sepH(ctx, RC.y + 127)
  if (t >= A4.launch) {
    txt(ctx, `无阻力 R = 40.8 m ｜ 篮球 ${landed ? '25.5' : '…'} m`, RC.x + 10, RC.y + 139, { color: landed ? C_PURPLE : '#90A4AE', fs: 8.4, weight: 800, font: MONO })
  } else {
    txt(ctx, '先看两球同飞：谁先落地？', RC.x + 10, RC.y + 139, { color: '#90A4AE', fs: 8.3, weight: 700 })
  }

  plate(ctx, [
    t >= 0.2 ? { text: '无阻力（橙）：理想抛物线，上升段与下落段对称', color: C_ORANGE, fs: 10 } : null,
    landed ? { text: '有阻力（紫·篮球）：轨迹前后不对称（落地角 56° > 45°），R、H 都变小', color: C_PURPLE, fs: 10 } : null,
    t >= A4.fin ? { text: '结论：斜抛 = 水平匀速 + 竖直匀变速；R = v₀²sin2θ/g（等高、不计阻力）', color: C_ORANGE, fs: 10 } : null,
  ])
}

/* ================================================================== */
function drawScene(ctx, step, t) {
  drawField(ctx)
  drawTopBar(ctx, TOP_TITLE[step], STEPS.map((x) => x.short), step, RIGHT_TIP[step])
  if (step === 0) drawStep1(ctx, t)
  else if (step === 1) drawStep2(ctx, t)
  else if (step === 2) drawStep3(ctx, t)
  else drawStep4(ctx, t)
}

export default function ProjectileMotionScene() {
  const [compact, setCompact] = useState(() => typeof window !== 'undefined' && window.innerWidth <= 900)
  const [portrait, setPortrait] = useState(() => typeof window !== 'undefined' && window.innerWidth <= 900 && window.innerHeight > window.innerWidth)
  useEffect(() => {
    const onResize = () => {
      setCompact(window.innerWidth <= 900)
      setPortrait(window.innerWidth <= 900 && window.innerHeight > window.innerWidth)
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const initialTab = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === '2' ? 2 : 1
  const [tab, setTab] = useState(initialTab)
  const [labKey, setLabKey] = useState(0)
  const S = useRef({ tab: initialTab, step: 0, t: 0, run: false, dinged: false })
  const canvasRef = useRef(null)
  const animRef = useRef(0)
  const lastKey = useRef('')
  const [, setTick] = useState(0)
  const bump = () => setTick((x) => x + 1)
  const compactRef = useRef(compact)
  compactRef.current = compact

  useEffect(() => {
    if (tab !== 1) return undefined
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    const R = { W: 720, H: DESIGN_H, k: 1 }
    const resize = () => {
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      if (!width || !height) return
      const dpr = Math.min(devicePixelRatio || 1, 2)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      // 高度定标（k = h/480），设计宽随容器自适应；过窄时以最小宽 520 兜底
      const k = Math.min(height / DESIGN_H, width / MIN_W) || 1
      R.k = k
      R.W = width / k
      R.H = height / k
      L = makeLayout(R.W, R.H, width < 700)
      ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0)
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
      const done = s.run && s.t >= DUR[s.step]
      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.restore()
      ctx.save()
      ctx.translate(R.W / 2, R.H / 2)
      drawScene(ctx, s.step, s.t)
      ctx.restore()

      if (s.run && done && !s.dinged) {
        s.dinged = true
        ding(1)
      }
      const key = `${s.step}|${done ? 1 : 0}|${s.run ? 1 : 0}|${Math.floor(s.t * 10)}`
      if (key !== lastKey.current) {
        lastKey.current = key
        flushSync(bump)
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
    s.dinged = false
    lastKey.current = ''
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
      setLabKey((k) => k + 1)
      bump()
      return
    }
    chooseStep(0)
  }

  const s = S.current
  const step = s.step
  const done = s.run && s.t >= DUR[step]
  const running = s.run && !done

  function primaryFn() {
    ensureAudio()
    const cur = S.current
    const d = DUR[cur.step]
    if (!cur.run || cur.t >= d) {
      cur.t = 0
      cur.run = true
      cur.dinged = false
    } else {
      cur.t = d
      cur.run = true
    }
    bump()
  }

  const PRIMARY_IDLE = [
    '▶ 演示：v₀=20 m/s、θ=45° 斜抛：看等时间点如何「拆」成水平匀速 + 竖直匀变速',
    '▶ 演示：v₀ 不变依次射 30°、45°、60°：谁的射程最大？哪两个相等？',
    '▶ 演示：θ=45° 不变依次试 v₀ = 10、15、20 m/s：R 与 v₀² 成正比吗？',
    '▶ 演示：无阻力 vs 篮球（有阻力）→ 逐条辨析三易错 → 结论',
  ]
  const PRIMARY_RUN = [
    '正在演示：斜抛飞行 → 最高点定格 → 等时间点投影…',
    '正在演示：30° → 45° → 60° 三发试射…',
    '正在演示：10 → 15 → 20 m/s 三发试射 + R–v₀² 图像…',
    '正在演示：两球同飞对比、逐条亮出易错与结论…',
  ]
  const primaryLabel = !s.run ? PRIMARY_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]

  const t = s.t
  let liveItems
  if (step === 0) {
    const sim = step1Sim(t)
    const stCol = sim.phase === 'apex' ? C_ORANGE : sim.phase === 'landed' ? C_GREEN : C_BLUE
    const phaseTxt = sim.phase === 'idle' ? '待发射' : sim.phase === 'up' ? '上升' : sim.phase === 'apex' ? '最高点 vy = 0' : sim.phase === 'down' ? '下落' : '已落地（对称）'
    const phaseSm = sim.phase === 'idle' ? '待发射' : sim.phase === 'up' ? '上升' : sim.phase === 'apex' ? '最高点' : sim.phase === 'down' ? '下落' : '已落地'
    liveItems = compact ? [
      ['抛出', '20 m/s·45°', C_BLUE],
      ['时刻', sim.phase === 'idle' ? '—' : `t=${sim.ts.toFixed(2)} s`, C_PURPLE],
      ['状态', phaseSm, stCol],
    ] : [
      ['抛出', 'v₀ 20 m/s · θ 45°', C_BLUE],
      ['当前时刻', sim.phase === 'idle' ? '—' : `t = ${sim.ts.toFixed(2)} s`, C_PURPLE],
      ['状态', phaseTxt, stCol],
    ]
  } else if (step === 1) {
    const sts = shotStates(t, S2_SHOTS)
    const flyIdx = sts.findIndex((q) => q.flying)
    const lastDone = [...sts.keys()].reverse().find((i) => sts[i].done)
    const cur = flyIdx >= 0 ? S2_SHOTS[flyIdx] : lastDone != null ? S2_SHOTS[lastDone] : null
    const nDone = sts.filter((q) => q.done).length
    liveItems = compact ? [
      ['角度', cur ? `θ=${cur.deg}°${flyIdx >= 0 ? ' ✈' : ''}` : '—', C_BLUE],
      ['射程 R', cur && sts[flyIdx >= 0 ? flyIdx : lastDone].done ? `${cur.tr.R.toFixed(1)} m` : flyIdx >= 0 ? '飞行中…' : '—', C_ORANGE],
      ['对比', t >= 9.25 ? '45° 最大 ✓' : `${nDone}/3`, t >= 9.25 ? C_GREEN : C_BLUE],
    ] : [
      ['当前角度', cur ? `θ = ${cur.deg}°${flyIdx >= 0 ? '（飞行中）' : ''}` : '—', C_BLUE],
      ['射程 R', cur && sts[flyIdx >= 0 ? flyIdx : lastDone].done ? `${cur.tr.R.toFixed(1)} m` : flyIdx >= 0 ? '飞行中…' : '—', C_ORANGE],
      ['三发对比', t >= 9.25 ? '45° 最大 ✓' : `${nDone}/3 发落地`, t >= 9.25 ? C_GREEN : C_BLUE],
    ]
  } else if (step === 2) {
    const sts = shotStates(t, S3_SHOTS)
    const flyIdx = sts.findIndex((q) => q.flying)
    const lastDone = [...sts.keys()].reverse().find((i) => sts[i].done)
    const cur = flyIdx >= 0 ? S3_SHOTS[flyIdx] : lastDone != null ? S3_SHOTS[lastDone] : null
    const nDone = sts.filter((q) => q.done).length
    const vTxt = cur ? `${cur.v0} m/s${flyIdx >= 0 ? (compact ? ' ✈' : '（飞行中）') : ''}` : '—'
    const rTxt = cur && lastDone != null ? `${cur.tr.R.toFixed(1)} m` : '—'
    const ratioTxt = nDone >= 1 ? `0.102 恒定${t >= 9.5 ? ' ✓' : ''}` : '—'
    liveItems = compact ? [
      ['v₀', vTxt, C_TEAL],
      ['射程 R', rTxt, C_ORANGE],
      ['R/v₀²', ratioTxt, t >= 9.5 ? C_GREEN : C_BLUE],
    ] : [
      ['当前 v₀', vTxt, C_TEAL],
      ['射程 R', rTxt, C_ORANGE],
      ['R/v₀²', ratioTxt, t >= 9.5 ? C_GREEN : C_BLUE],
    ]
  } else {
    const nErr = [A4.e1, A4.e2, A4.e3].filter((x) => t >= x).length
    liveItems = compact ? [
      ['无阻力', t >= A4.fin ? '40.8 m ✓' : t >= A4.launch ? '飞行中…' : '待发射', C_ORANGE],
      ['有阻力·篮球', t >= A4.land ? '25.5 m' : t >= A4.launch ? '飞行中…' : '—', C_PURPLE],
      ['易错', t >= A4.fin ? '3/3 ✓ 结论' : `${nErr}/3`, t >= A4.fin ? C_GREEN : C_ORANGE],
    ] : [
      ['无阻力（炮弹）', t >= A4.fin ? 'R = 40.8 m ✓' : t >= A4.launch ? '飞行中…' : '待发射', C_ORANGE],
      ['有阻力（篮球）', t >= A4.land ? 'R = 25.5 m（−37.5%）' : t >= A4.launch ? '飞行中…' : '—', C_PURPLE],
      ['易错辨析', t >= A4.fin ? '3/3 ✓ 结论已出' : `${nErr}/3`, t >= A4.fin ? C_GREEN : C_ORANGE],
    ]
  }

  const footNote = compact
    ? '口径：h=0、g=9.8；45°：R=40.8 m、H=10.2 m、T=2.89 s；30°=60°：35.3 m；有阻力篮球：25.5 m（−37.5%）'
    : '口径：发射点与落地点等高（h = 0），g = 9.8 m/s²，不计阻力时 x = v₀cosθ·t、y = v₀sinθ·t − ½gt²，T = 2v₀sinθ/g、H = v₀²sin²θ/(2g)、R = v₀²sin2θ/g；v₀ = 20 m/s：30°/45°/60° → 35.3/40.8/35.3 m，H = 5.1/10.2/15.3 m，T = 2.04/2.89/3.53 s；θ = 45°：v₀ = 10/15/20 m/s → 10.2/23.0/40.8 m（R/v₀² = 0.102）；有阻力取篮球（m = 0.625 kg、Ø0.24 m、Cd = 0.47，F = ½ρCdAv²、RK4 dt = 0.002 s）→ R = 25.5 m、H = 7.74 m、T = 2.51 s、落地角 56.1°；等时间点间隔 0.2 s；R 保留 1 位小数。'
  const title = '斜抛运动仿真实验'

  if (tab === 2) {
    return (
      <SceneShell
        title={title}
        tab={tab}
        onTabChange={changeTab}
        onReset={resetAll}
        tab1Label="📊 实验演示"
        tab2Label="🔧 自己动手"
        handsOn={HANDS_ON}
      >
        <NbProjectileLab key={labKey} />
      </SceneShell>
    )
  }

  return (
    <SceneShell
      title={title}
      tab={tab}
      onTabChange={changeTab}
      onReset={resetAll}
      tab1Label="📊 实验演示"
      tab2Label="🔧 自己动手"
    >
      <div className="dm-diff" style={{ ...styles.workspace, ...(compact && portrait ? styles.workspaceStack : null) }}>
        <div className="dm-demo" style={{ ...styles.demoPane, ...(compact && portrait ? styles.demoPaneStack : null) }}>
          {compact && (
            <div className="sh-step-rail" style={styles.railRow}>
              {STEPS.map((item, i) => (
                <button
                  key={item.short}
                  type="button"
                  data-step={i}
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
                {PRIMARY_IDLE[step]}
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
              <div style={{ minWidth: 0 }}>
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 15.5 } : null) }}>{compact ? '斜抛运动仿真实验' : '⚙️ 斜抛运动仿真实验'}</div>
                <div style={{ ...styles.panelSub, ...(compact ? { fontSize: 11 } : null) }}>{compact ? '运动的分解 · 45° 最大射程 · 互余角 · 空气阻力' : '仿真发射器 + 角度盘 + 弹丸 + 地面卷尺 · 等高 h = 0 · 不计阻力'}</div>
              </div>
              <span style={styles.badge}>高一必修二</span>
            </div>

            {!compact && (
              <div style={styles.stepRow}>
                {STEPS.map((item, i) => (
                  <button key={item.short} type="button" data-step={i} style={i === step ? styles.stepOn : styles.stepBtn} onClick={() => chooseStep(i)}>
                    {item.short}
                  </button>
                ))}
              </div>
            )}

            <div style={{ ...styles.liveCard, ...(compact ? styles.liveCardCompact : null) }}>
              {liveItems.map(([k, v, color]) => (
                <div key={k} style={{ ...styles.liveItem, ...(compact ? { fontSize: 10 } : null) }}>
                  <span>{k}</span>
                  <b style={{ color, fontWeight: 800, fontSize: compact ? 10.2 : 15, whiteSpace: compact ? 'nowrap' : 'normal', overflow: 'hidden', textOverflow: 'ellipsis', lineHeight: 1.35 }}>{v}</b>
                </div>
              ))}
            </div>

            {!compact && (
              <>
                <Section title="实验目的" color="#1565C0"><RichText text={LESSON.purpose} /></Section>
                <Section title="实验原理" color="#6A1B9A"><RichText text={LESSON.principle} /></Section>
                <Section title="实验器材" color="#0277BD"><RichText text={LESSON.apparatus} /></Section>
              </>
            )}
            <Section title="操作步骤" color="#2E7D32">
              <ol style={styles.ol}>
                {STEP_GUIDE[step].map((line, i) => <li key={i}><RichText text={line} /></li>)}
              </ol>
            </Section>
            <Section title="注意事项" color="#C62828">
              <ul style={styles.ul}>
                {STEP_NOTES[step].map((line, i) => <li key={i}><RichText text={line} /></li>)}
              </ul>
            </Section>
            <Section title="实验结论" color="#E65100"><div><RichText text={CONCLUSION[step]} /></div></Section>
          </div>

          <div style={styles.sideFooter}>
            <button
              type="button"
              style={{ ...styles.primary, ...(compact ? { fontSize: 12.5, padding: '9px 8px' } : null), ...(running ? styles.busy : null) }}
              disabled={running}
              onClick={primaryFn}
            >
              {primaryLabel}
            </button>
            <div style={{ ...styles.footNote, ...(compact ? { fontSize: 9.5, marginTop: 5 } : null) }}>{footNote}</div>
          </div>
        </aside>
      </div>
    </SceneShell>
  )
}

function Section({ title, color, children }) {
  return (
    <section style={styles.section}>
      <div style={{ ...styles.sectionTitle, color }}>
        <span style={{ ...styles.sectionBar, background: color }} />
        <span>{title}</span>
      </div>
      <div style={styles.sectionBody}>{children}</div>
    </section>
  )
}

const styles = {
  workspace: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#F8FAFC' },
  workspaceStack: { flexDirection: 'column' },
  demoPane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },
  demoPaneStack: { flex: '0 0 auto', height: '38vh', minHeight: 250 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvasAbs: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 14, background: '#CFE9FA', touchAction: 'none', boxShadow: '0 2px 12px rgba(30,60,90,0.10)' },
  railRow: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 6, flex: '0 0 auto' },
  side: {
    width: 'clamp(400px, 34vw, 560px)', flex: '0 0 clamp(400px, 34vw, 560px)', minHeight: 0,
    background: 'linear-gradient(180deg, #FFFFFF 0%, #FAFCFE 100%)', borderLeft: '1px solid #DDE5ED',
    boxShadow: '-8px 0 24px rgba(38,50,56,0.06)', display: 'flex', flexDirection: 'column',
  },
  sideCompact: { width: 284, flex: '0 0 284px' },
  sideStack: { width: '100%', flex: '1 1 auto', maxHeight: 'none', minHeight: 0, borderLeft: 'none', borderTop: '1px solid #DDE5ED', boxShadow: '0 -6px 18px rgba(38,50,56,0.10)' },
  sideScroll: { flex: '1 1 auto', minHeight: 0, overflowY: 'auto', padding: '16px 20px 12px', boxSizing: 'border-box' },
  sideFooter: { flex: '0 0 auto', padding: '10px 20px 14px', borderTop: '1px solid #ECF1F6', background: '#FFFFFF' },
  panelHead: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, marginBottom: 14 },
  panelTitle: { fontSize: 18, fontWeight: 900, color: '#1E2A32', letterSpacing: 0.2, lineHeight: 1.35 },
  panelSub: { fontSize: 12.5, color: '#78909C', marginTop: 4, lineHeight: 1.5 },
  badge: { fontSize: 11, fontWeight: 700, color: '#1565C0', background: '#E3F2FD', borderRadius: 999, padding: '4px 10px', whiteSpace: 'nowrap', flex: '0 0 auto' },
  stepRow: { display: 'flex', gap: 7, marginBottom: 14, flexWrap: 'wrap' },
  stepBtn: { flex: '1 1 21%', border: '1px solid #D5DEE6', background: '#F8FAFC', color: '#546E7A', borderRadius: 10, padding: '9px 4px', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' },
  stepOn: { flex: '1 1 21%', border: '1px solid #FB8C00', background: 'linear-gradient(180deg,#FFF8EF,#FFEFD6)', color: '#E65100', borderRadius: 10, padding: '9px 4px', fontSize: 12.5, fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 2px 8px rgba(251,140,0,0.18)' },
  section: { borderTop: '1px solid #EEF2F6', padding: '11px 0 7px' },
  sectionTitle: { display: 'flex', alignItems: 'center', gap: 7, fontSize: 13.8, fontWeight: 800, letterSpacing: 0.3, marginBottom: 6 },
  sectionBar: { width: 4, height: 14, borderRadius: 2, flex: '0 0 auto' },
  sectionBody: { fontSize: 13.5, lineHeight: 1.8, color: '#37474F', whiteSpace: 'pre-wrap' },
  ol: { margin: 0, paddingLeft: 20 },
  ul: { margin: 0, paddingLeft: 19 },
  liveCard: { display: 'grid', gridTemplateColumns: '1fr 1fr 1.15fr', gap: 8, background: 'linear-gradient(180deg,#F8FBFF,#F1F6FB)', border: '1px solid #DFE9F3', borderRadius: 12, padding: '10px 12px', marginTop: 2, marginBottom: 4 },
  liveCardCompact: { gridTemplateColumns: '1fr 1fr 1.05fr', padding: '7px 9px', gap: 6 },
  liveItem: { display: 'flex', flexDirection: 'column', gap: 3, fontSize: 11.5, color: '#78909C', minWidth: 0 },
  railBtn: { border: '1px solid #CFD8DC', background: 'rgba(255,255,255,0.92)', color: '#546E7A', borderRadius: 999, padding: '5px 10px', fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 1px 4px rgba(38,50,56,0.08)' },
  railOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 700 },
  railGo: { border: '1px solid #FB8C00', background: 'rgba(255,243,224,0.95)', color: '#E65100', fontWeight: 700 },
  primary: { width: '100%', border: '1px solid #FB8C00', background: 'linear-gradient(180deg,#FFF8EC,#FFEFD6)', color: '#E65100', borderRadius: 11, padding: '12px 10px', fontSize: 14.5, fontWeight: 800, cursor: 'pointer', boxShadow: '0 2px 10px rgba(251,140,0,0.16)', lineHeight: 1.45 },
  busy: { opacity: 0.62, cursor: 'default' },
  footNote: { marginTop: 8, fontSize: 11, lineHeight: 1.6, color: '#90A4AE', textAlign: 'left' },
}