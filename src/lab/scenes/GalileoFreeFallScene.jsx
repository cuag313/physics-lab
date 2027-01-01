/**
 * GalileoFreeFallScene.jsx — 伽利略自由落体实验
 *
 * Tab1「📊 实验演示」对标抖音同知识点视频（四步）：
 *   ① 牛顿管（J2153：玻璃管 Ø48 × 950 mm，有效下落 h = 0.90 m，人教必修一 图 2.4-1）：
 *      有空气：金属片 0.429 s 先到底、羽毛片（示意 a = 2.2 m/s²）0.905 s 后到底，Δt = 0.476 s；
 *      抽成真空：压力表 101 → ≈0 kPa，两者并排同步 0.429 s 同时落地，Δt = 0.000 s（慢镜 ×0.4）。
 *   ② 伽利略斜面 θ = 20°、L = 1.20 m：节拍器每 0.10 s 落一个等时标记 → 相邻位移比 1 : 3 : 5 : 7，
 *      全程 s/t² = 1.676 m/s² 恒定 → s ∝ t²（s–t² 图过原点直线）。
 *   ③ 只改倾角 θ：10° → 20° → 30°，s/t² = 0.851 → 1.676 → 2.450 m/s²，s/t² – sinθ 过原点直线（斜率 g/2）→ a = g sinθ。
 *   ④ 外推到 90°：自由落体 a = g = 9.8 m/s²，t = 0.2 / 0.4 / 0.6 s 时 s = 0.196 / 0.784 / 1.764 m、v = 1.96 / 3.92 / 5.88 m/s → v = gt、s = ½gt²。
 * Tab2「🔧 自己动手」= NbGalileoLab（亮色画布：牛顿管 / 伽利略斜面 两方案 × 各 4 件错序装配 + 参数 + 演示 + 读数 + 记录闸门）。
 * 物理口径全部来自 galileoModel.js；画法来自 galileoRig.js；右侧六栏用 RichText（**加粗** 只给条件/数值/易错词）。
 */
import React, { useRef, useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import SceneShell from '../ui/SceneShell'
import { useStageLayout } from '../utils/stageLayout'
import RichText from '../ui/RichText'
import { useHideMobileFit } from '../ui/MobileZoom'
import NbGalileoLab from './NbGalileoLab'
import {
  TUBE_HOLD, MARK_DT, TAB1_ANGLES, FREE_T,
  tubeFall, stateAtTube, fmtDelta, inclineRun, stateAtIncline, inclinePoints, intervalDisp, freeFallAt, markS,
} from './galileoModel'
import {
  galileoLayout, galGeom, drawGALDarkRoom, drawGalileoTube, drawGalileoIncline, drawFallBars,
  rr, txt, FONT, MONO,
} from './galileoRig'
import { drawCMChart } from './circularMotionRig'
import { drawETag, drawEStatus } from './energyRig'

const COL = {
  blue: '#1565C0', red: '#C62828', orange: '#E65100', green: '#2E7D32', purple: '#6A1B9A',
  ink: '#263238', gray: '#78909C', gold: '#FFD54F', feather: '#FFE082',
}
const PW = 300 // 右侧读数栏宽
const PPM_T1 = 236 // Tab1 斜面镜头比例（px/m）：1.20 m 木板 = 283 px，给右侧读数卡留出空隙
const D2R = Math.PI / 180

/* ================================================================== */
/* 时间表（模块级，rAF 内只读）                                          */
/* ================================================================== */
// ① 牛顿管两段连发（有空气 → 抽成真空）
function layoutTubeClips(modes, pre, post) {
  const out = []
  let acc = 0.3
  modes.forEach((mode) => {
    const fall = tubeFall(mode)
    const startT = acc + pre
    const endT = startT + fall.clipDur
    out.push({ mode, fall, t0: acc, startT, endT, holdEnd: endT + post })
    acc = endT + post
  })
  return out
}
const C1 = layoutTubeClips(['air', 'vacuum'], 0.45, 0.75)
const T0 = { RESULT: C1[1].holdEnd + 0.2 }
T0.CONC = T0.RESULT + 2.0

// ② 斜面 θ = 20° 单段
const RUN2 = inclineRun(20)
const T1 = { GO: 0.5 }
T1.END = T1.GO + RUN2.tTotal
T1.RESULT = T1.END + 0.5
T1.CONC = T1.RESULT + 2.2

// ③ 只改倾角 θ（10° → 20° → 30°）
function layoutInclineClips(angles, pre, post) {
  const out = []
  let acc = 0.3
  angles.forEach((theta) => {
    const inc = inclineRun(theta)
    const startT = acc + pre
    const endT = startT + inc.tTotal
    out.push({ theta, inc, t0: acc, startT, endT, holdEnd: endT + post })
    acc = endT + post
  })
  return out
}
const C3 = layoutInclineClips(TAB1_ANGLES, 0.4, 0.45)
const T2 = { RESULT: C3[C3.length - 1].holdEnd + 0.2 }
T2.CONC = T2.RESULT + 2.2

// ④ 外推到 90° 自由落体
const FF = { A: 0.4, STEP: 0.6, DOTS: 2.8, GAP: 0.45, CHART: 4.35, CONC: 5.4 }
const FF_ANGLES = [20, 45, 65, 90]

const DUR = [T0.CONC + 1.6, T1.CONC + 1.3, T2.CONC + 1.3, FF.CONC + 1.8]

/** 手机横屏 clean：画布铺满时放大主体（逻辑高度 392，让器材占满纵向） */
function galileoCleanLayout(w, h) {
  const k = Math.min(h / 392, w / 700) || 1
  const W = w / k
  const H = h / k
  return { k, W, H, left: -W / 2, right: W / 2, top: -H / 2, bottom: H / 2, clean: true }
}

const PTS2 = inclinePoints() // 步骤③三点（λ, sinθ）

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
    const mk = (f, at, dur, g0) => {
      const o = audioCtx.createOscillator()
      const g = audioCtx.createGain()
      o.type = 'sine'
      o.frequency.value = f
      g.gain.setValueAtTime(0.0001, audioCtx.currentTime + at)
      g.gain.exponentialRampToValueAtTime(g0 * vol, audioCtx.currentTime + at + 0.015)
      g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + at + dur)
      o.connect(g); g.connect(audioCtx.destination)
      o.start(audioCtx.currentTime + at); o.stop(audioCtx.currentTime + at + dur + 0.02)
    }
    mk(1568, 0, 0.12, 0.06)
    mk(2093, 0.08, 0.16, 0.05)
  } catch { /* ignore */ }
}

/* ---------------- 侧栏文案（RichText：**加粗** 只给条件/数值/易错词） ---------------- */
const LESSON = {
  purpose: '用牛顿管和斜面证实：真空轻重物体同时落地，斜面 s ∝ t² → 自由落体 **a = g**。',
  principle: '自由落体：只受重力、初速度为 0，a = g，**v = gt**，**s = ½gt²**。\n牛顿管：有空气时羽毛受阻力落后；抽成真空后只受重力 → **同时落地**。\n伽利略斜面：冲淡重力 → s ∝ t²（a = g sinθ），外推到 **90°** 得 a = g。',
  apparatus: '①**牛顿管**（Ø48 × 950 mm）+ 磁吸释放端\n②**抽气筒** + 阀门 + 压力表（0–120 kPa）\n③**金属片** + **羽毛片**（各一件）\n④**斜面**（1.20 m 带槽木板 + 角度盘）\n⑤**青铜球** Ø40 mm + **节拍器**（0.10 s）',
}

const STEPS = [
  { short: '① 牛顿管' },
  { short: '② 斜面 s∝t²' },
  { short: '③ 只改 θ' },
  { short: '④ 外推 90°' },
]
const TOP_TITLE = [
  '① 牛顿管：有空气 vs 抽成真空，谁先落地？',
  '② 伽利略斜面：等时标记看 s 与 t² 的关系',
  '③ 只改倾角 θ：10° → 20° → 30°，s/t² 怎么变？',
  '④ 外推到 90°：自由落体 a = g，v = gt、s = ½gt²',
]
const RIGHT_TIP = [
  '力学 · 高中 · 伽利略自由落体实验（增强）',
  '伽利略斜面 · θ = 20° · 节拍器 0.10 s · L = 1.20 m',
  '同木板 · 同铜球 · 只改 θ：10° / 20° / 30°',
  'a = g sinθ → 90° 时 a = g = 9.8 m/s²',
]
const CHIPS = [
  ['h = 0.90 m · 慢镜 ×0.4', 't = √(2h/g) = 0.429 s', '人教必修一 图 2.4-1'],
  ['θ = 20° · L = 1.20 m', 'a = g sinθ = 3.352 m/s²', 's/t² = 1.676 m/s²'],
  ['θ：10° → 20° → 30°', 's/t² = ½g·sinθ', '同木板 · 同铜球'],
  ['g = 9.8 m/s²', 't = 0.2 / 0.4 / 0.6 s', 's = ½gt² · v = gt'],
]

const STEP_GUIDE = [
  [
    '牛顿管：玻璃管 Ø48 × 950 mm，有效下落高度 h = **0.90 m**，金属片与羽毛片并排由顶端磁吸端吸住。',
    '第一段「有空气」：同时释放 → 金属片 **0.429 s** 先到底，羽毛受空气阻力（示意 a = 2.2 m/s²）**0.905 s** 才到底。',
    '第二段「抽成真空」：压力表从 101 kPa 掉到 ≈0 kPa，再释放 → 两者并排**同步落地**，Δt = 0.000 s。',
    '真实下落只要 0.429 s，画面以 **慢镜 ×0.4**（放慢 ×2.5）播放：t = √(2h/g) = √(2×0.90/9.8) ≈ **0.429 s**。',
  ],
  [
    '斜面：带槽木板 L = **1.20 m**、倾角 θ = **20°**，青铜球从顶端静止释放，节拍器每 **0.10 s** 落一个等时标记点。',
    '读相邻两标记间的位移：第 1、2、3 段 = 1.68 / 5.03 / 8.38 cm → 比值 **1 : 3 : 5**（累计 1 : 4 : 9）。',
    '验证：每个标记的 s/t² 都等于 **1.676 m/s²**（恒定）→ 相等时间位移差相等 → **s ∝ t²**。',
    's–t² 图：8 个标记点全部落在过原点的直线上，斜率就是 s/t² = ½g·sinθ = **1.676 m/s²**。',
  ],
  [
    '控制变量：同一块木板（1.20 m）、同一青铜球、同一释放点，只把倾角调到 θ = **10° → 20° → 30°**。',
    'θ = 10°：t = **1.187 s**，a = g·sinθ = 1.702 m/s²，s/t² = **0.851 m/s²**；θ 越大，球滚得越快。',
    'θ = 20° → s/t² = 1.676；θ = 30° → **2.450 m/s²**（每个 θ 内部 s/t² 仍不变）。',
    '看 s/t² – sinθ 图：三点 (0.174, 0.851) (0.342, 1.676) (0.500, 2.450) 共线过原点，斜率 4.9 = g/2 → **a = g·sinθ**。',
  ],
  [
    '外推：斜面越来越陡（20° → 45° → 65° → 90°），等时位置点越拉越开；到 **90°** 就是竖直自由落体。',
    '自由落体 a = **g = 9.8 m/s²**：t = 0.2 / 0.4 / 0.6 s 时 s = 0.196 / 0.784 / 1.764 m（1 : 4 : 9）。',
    '同一时刻的速度 v = gt = 1.96 / 3.92 / 5.88 m/s，v–t 图是**过原点直线**，斜率 = g。',
    '结论：**v = gt**、**s = ½gt²** —— 自由落体是初速度为 0、加速度 a = g 的匀加速直线运动。',
  ],
]

const STEP_NOTES = [
  [
    '管内必须**抽成真空**，否则空气阻力让羽毛明显落后。',
    '画面是**慢镜 ×0.4**（放慢 ×2.5）：真实下落只有 0.429 s。',
    '有空气时羽毛 a = 2.2 m/s² 为**示意值**，真实羽毛受阻力非恒定。',
  ],
  [
    's ∝ t² 的前提：**初速度为 0**（从顶端静止释放）。',
    '相邻等时位移比 **1 : 3 : 5 : 7**，累计 1 : 4 : 9 : 16，不是 1 : 2 : 3。',
    '倾角小是为了**冲淡重力**、让时间可测，重力本身没有变。',
  ],
  [
    '**只改 θ**：木板长度、青铜球、释放点都必须不变（控制变量）。',
    '同一倾角内 s/t² 不变 → s ∝ t²；θ 越大 s/t² 越大 → **a = g·sinθ**。',
    '理想光滑斜面（不计摩擦）；若计滚动，a = (5/7)g·sinθ，s ∝ t² 仍成立。',
  ],
  [
    '自由落体加速度 g **与物体质量无关**，轻重物体下落一样快。',
    'g 随地点略变：赤道 9.780、北京 9.801 m/s²，计算取 **9.8 m/s²**。',
    'v = gt、s = ½gt² 只适用于**初速度为 0** 的自由落体（或 a = g 的匀加速）。',
  ],
]

const CONCLUSION = [
  '有空气：金属片 0.429 s、羽毛 0.905 s 落地（空气阻力）；抽成真空：**同时落地**，Δt = 0.000 s，a = g。',
  '斜面 θ = 20°：相邻等时位移比 **1 : 3 : 5**，全程 s/t² = **1.676 m/s²** 不变 → 小球做初速度为 0 的匀加速运动，s ∝ t²。',
  '只改 θ：s/t² = 0.851 → 1.676 → 2.450 m/s²，与 sinθ 成正比（斜率 g/2）→ **a = g·sinθ**（θ 越大 a 越大）。',
  '外推到 90°：a = g = **9.8 m/s²**，**v = gt**、**s = ½gt²** —— 自由落体是初速度为 0 的匀加速直线运动，与质量无关。',
]

const HANDS_ON = {
  goal: '自己动手：① 牛顿管——有空气 / 抽成真空各演示 1 次并记录；② 伽利略斜面——至少 3 个不同倾角（10° / 20° / 30° / 45°）各演示 1 次并记录；点「✓ 得出结论」。',
  apparatus: [
    '牛顿管（J2153：玻璃管 Ø48 × 950 mm，有效下落 h = 0.90 m）+ 磁吸释放端 + 铁架底座',
    '抽气系统：两通阀 + 压力表（0–120 kPa，表盘放大）+ 软管 + 手摇抽气筒',
    '金属片 + 羽毛片（各一件，放进管内顶端）',
    '伽利略斜面：铰链底座 + 角度盘（0°–90°）+ 带槽木板（1.20 m 缩尺）+ 升降支腿',
    '青铜球 Ø40 mm + 节拍器（每 0.10 s 落一个等时标记点）',
    '读数卡与画布同源（金属片 t、羽毛片 t、Δt、气压 / 时间 t、s/t²、a = 2λ、等时位移比）+ 记录表闸门',
  ],
  steps: [
    '选方案（① 牛顿管 / ② 伽利略斜面），按顺序把 4 件器材装上实验台（点错顺序会提示）。',
    '牛顿管：选「有空气 101 kPa」或「抽成真空 ≈0」，点「▶ 演示」（磁吸吸住 0.5 s → 释放，慢镜 ×0.4）→ 读 4 张读数卡 → 停稳后点「📌 记录数据」。',
    '斜面：选倾角 θ（10° / 20° / 30° / 45°），点「▶ 演示」→ 铜球滚下、节拍器每 0.10 s 落一个等时标记 → 读 s/t² 与 a → 点「📌 记录数据」。',
    '同参数不重复记录；牛顿管 2 档（有空气 + 真空）齐 → 再记满 ≥ 3 个不同 θ → 点「✓ 得出结论」。',
  ],
  note: '口径：牛顿管按人教版必修一 2.4 图 2.4-1 与 J2153 采购规格（玻璃管外径 48 mm、长 950 mm，有效下落 h = 0.90 m）；真空下落 t = √(2h/g) = 0.429 s（忽略残余空气），画面慢镜 ×0.4（放慢 ×2.5）；有空气时金属片阻力可忽略（a = g），羽毛取示意加速度 a = 2.2 m/s²（t = 0.905 s，示意非定量）；压力表量程 0–120 kPa（覆盖 101 kPa 与 ≈0 kPa 两个读数）。斜面为缩尺 1.20 m 带槽木板 + 青铜球 Ø40 mm，理想光滑斜面（不计摩擦）a = g·sinθ、s = ½at²、s/t² = ½g·sinθ；节拍器 Δt = 0.10 s 等时标记；θ 四档 10° / 20° / 30° / 45°（冲淡重力）。同参数去重：tube|air、tube|vacuum、incline|θ。',
}

/* ---------------- 画布辅助 ---------------- */
function drawTopBar(ctx, L, title, chips, tip) {
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.55)'
  ctx.shadowBlur = 6
  txt(ctx, title, L.left + 16, L.top + 22, { color: '#FFFFFF', fs: 14.6, weight: 900 })
  ctx.restore()
  let cx = L.left + 16
  const cy = L.top + 44
  ctx.save()
  ctx.font = `800 9.4px ${FONT}`
  chips.forEach((s) => {
    const tw = ctx.measureText(s).width + 18
    rr(ctx, cx, cy - 10, tw, 20, 10)
    ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.30)'; ctx.lineWidth = 1; ctx.stroke()
    txt(ctx, s, cx + tw / 2, cy + 0.5, { color: '#ECEFF1', fs: 9.4, weight: 800, align: 'center' })
    cx += tw + 6
  })
  ctx.font = `700 9.4px ${FONT}`
  const tw2 = ctx.measureText(tip).width
  ctx.restore()
  if (cx + 16 + tw2 <= L.right - 14 && cx + 10 < galGeom(L, { panelW: PW }).panelX) {
    txt(ctx, tip, L.right - 14, L.top + 22, { color: '#B0BEC5', fs: 9.4, weight: 700, align: 'right' })
  }
}

/** 文本按最大宽度截断（末尾加 …） */
function fitText(ctx, text, maxW, fs = 8.8, weight = 800) {
  ctx.save(); ctx.font = `${weight} ${fs}px ${FONT}`
  let t = text
  while (ctx.measureText(t).width > maxW && t.length > 6) t = `${t.slice(0, -2)}…`
  ctx.restore()
  return t
}

/** 底部字幕药丸（放在实验台台面前沿，避开竖直的牛顿管 / 斜面） */
function drawTag(ctx, G, L, text, opts = {}) {
  const fs = opts.fs || 8.8
  const maxW = G.stageRight - (G.x0 + 2) - 30
  const t = fitText(ctx, text, maxW, fs, 800)
  drawETag(ctx, G.x0 + 2, L.bottom - 76, t, { bg: 'rgba(255,248,231,0.95)', fs })
}

function drawStepsCard(ctx, x, y, w, title, lines, activeIdx) {
  const lh = 12.8
  const h = 16 + lines.length * lh + 6
  rr(ctx, x, y, w, h, 11)
  ctx.fillStyle = 'rgba(255,248,231,0.96)'; ctx.fill()
  ctx.strokeStyle = '#FFE0A3'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, title, x + 12, y + 15, { color: '#8A5A00', fs: 9.6, weight: 900 })
  lines.forEach((ln, i) => {
    const on = i === activeIdx
    txt(ctx, ln, x + 12, y + 15 + (i + 1) * lh - 0.4, { color: on ? '#E65100' : '#A1887F', fs: 8.4, weight: on ? 900 : 700 })
  })
  return h
}

function drawFormulaCard(ctx, x, y, w, { title, lines, on, hint }) {
  const lh = 13.2
  const h = 20 + lines.length * lh + 8
  rr(ctx, x, y, w, h, 11)
  ctx.fillStyle = on ? 'rgba(232,245,233,0.97)' : 'rgba(255,255,255,0.55)'; ctx.fill()
  ctx.strokeStyle = on ? '#66BB6A' : '#DDE5ED'; ctx.lineWidth = on ? 1.5 : 1; ctx.stroke()
  txt(ctx, title, x + 11, y + 14, { color: on ? '#1B5E20' : '#90A4AE', fs: 10, weight: 900 })
  if (!on) {
    txt(ctx, hint || '稍后揭晓…', x + w / 2, y + h / 2 + 9, { color: '#B0BEC5', fs: 9, weight: 700, align: 'center' })
    return h
  }
  lines.forEach((ln, i) => {
    txt(ctx, ln, x + 11, y + 27 + i * lh, { color: i === lines.length - 1 ? '#1B5E20' : '#2E7D32', fs: 8.4, weight: 800, font: MONO })
  })
  return h
}

function drawClipRows(ctx, x, y, w, { title, sub, rows }) {
  const rowH = 38
  const h = 20 + (sub ? 12 : 0) + rows.length * rowH + 4
  rr(ctx, x, y, w, h, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, title, x + 11, y + 14, { color: '#263238', fs: 9.8, weight: 900 })
  let ry = y + 26
  if (sub) { txt(ctx, sub, x + 11, ry, { color: '#78909C', fs: 7.9, weight: 700 }); ry += 12 }
  rows.forEach((r, i) => {
    const yy = ry + i * rowH
    rr(ctx, x + 7, yy, w - 14, rowH - 4, 7)
    ctx.fillStyle = r.done ? (r.tint || 'rgba(235,248,236,0.94)') : '#F4F6F8'; ctx.fill()
    ctx.strokeStyle = r.done ? (r.border || '#C8E6C9') : '#E0E7EE'; ctx.lineWidth = 0.9; ctx.stroke()
    ctx.fillStyle = r.done ? r.col : '#B0BEC5'
    rr(ctx, x + 11, yy + 5, 3, rowH - 14, 1.5); ctx.fill()
    txt(ctx, r.title, x + 19, yy + 10.5, { color: r.done ? '#263238' : '#90A4AE', fs: 8.8, weight: 900 })
    txt(ctx, r.done ? r.right : '待演示', x + w - 12, yy + 10.5, { color: r.done ? (r.rcol || '#1B5E20') : '#B0BEC5', fs: 8.2, weight: 900, align: 'right', font: r.rcol ? FONT : MONO })
    txt(ctx, r.done ? r.line : r.hint, x + 19, yy + 24.5, { color: r.done ? '#37474F' : '#B0BEC5', fs: 8.2, weight: r.done ? 800 : 700, font: r.done ? MONO : FONT })
  })
  return h
}

/* ================================================================== */
/* 第 ① 步：牛顿管（有空气 → 抽成真空）                                  */
/* ================================================================== */
function drawStep0(ctx, L, t) {
  const G = galGeom(L, L.clean ? { panel: false } : { panelW: PW })
  drawGALDarkRoom(ctx, L)
  let idx = 0
  for (let i = 0; i < C1.length; i += 1) if (t >= C1[i].t0) idx = i
  const c = C1[idx]
  const f = c.fall
  const releaseAt = c.startT + TUBE_HOLD
  const holding = t < releaseAt
  const released = !holding
  const tD = released ? Math.min(t - releaseAt, f.clipDur) : 0
  const st = released ? stateAtTube(f, tD) : { sM: 0, sF: 0, landedM: false, landedF: false, t: 0 }

  // 真空档：pre 段 2 次抽气把 101.3 → 0.1 kPa
  let pKpa = f.pKpa
  let stroke = 0
  if (f.vacuum && t < c.startT) {
    const u = Math.max(0, Math.min(1, (t - c.t0) / Math.max(0.01, c.startT - c.t0)))
    pKpa = 101.3 + (0.1 - 101.3) * u
    stroke = Math.abs(Math.sin(Math.PI * u * 2))
  }

  drawGalileoTube(ctx, G, {
    theme: 'dark', parts: null, pKpa, stroke, sM: st.sM, sF: st.sF,
    hold: holding, released, showLabels: !L.clean, showSpan: !L.clean,
  })

  const doneClip = t >= c.endT
  if (L.clean) return { idx, doneClip }
  let tag
  if (idx === 0) {
    if (t < c.startT) tag = '有空气：先预测——金属片和羽毛片谁先落到底？'
    else if (holding) tag = '有空气 · 磁吸吸住：松「吸」同时释放（慢镜 ×0.4）'
    else if (!doneClip) tag = '有空气：金属片先到底，羽毛受空气阻力慢慢追…'
    else tag = '有空气：金属片 0.429 s · 羽毛片 0.905 s（示意）→ 羽毛落后 Δt = 0.476 s'
  } else if (t < c.startT) tag = '抽气中：手摇抽气筒 2 次 → 压力表 101 → ≈0 kPa'
  else if (holding) tag = '已抽成真空（≈0 kPa）· 磁吸吸住：松「吸」同时释放（慢镜 ×0.4）'
  else if (!doneClip) tag = '真空：金属片与羽毛片并排同步下落…'
  else tag = '✓ 真空：并排同时落地 t = 0.429 s，Δt = 0.000 s'
  drawTag(ctx, G, L, tag)

  // 右侧栏
  let y = L.top + 62
  let act = 0
  if (t >= C1[0].startT) act = 1
  if (t >= C1[1].startT) act = 2
  if (t >= T0.RESULT) act = 3
  y += drawStepsCard(ctx, G.panelX, y, PW, '🎬 演示步骤', [
    '① 牛顿管：h = 0.90 m，金属片与羽毛片吸在顶端',
    '② 有空气：金属片 0.429 s 先到底，羽毛 0.905 s（示意）',
    '③ 抽成真空 ≈0 kPa：两者并排 0.429 s 同时落地',
    '④ 结论：真空里轻重物体下落一样快，a = g',
  ], act) + 8

  const rows = C1.map((x) => {
    const ff = x.fall
    return {
      col: ff.vacuum ? '#2E7D32' : '#E0483E',
      done: t >= x.endT,
      title: ff.vacuum ? '抽成真空（≈0 kPa）' : '有空气（101 kPa）',
      right: ff.vacuum ? '同时落地 ✓' : `Δt = ${ff.dt.toFixed(3)} s`,
      line: ff.vacuum
        ? `金属片 = 羽毛片 = ${ff.tMetal.toFixed(3)} s · Δt = 0.000 s`
        : `金属片 ${ff.tMetal.toFixed(3)} s · 羽毛 ${ff.tFeather.toFixed(3)} s（示意）`,
      hint: ff.vacuum ? '先预测：抽成真空后谁先落地？' : '先预测：有空气时谁先落地？',
      tint: ff.vacuum ? 'rgba(235,248,236,0.94)' : 'rgba(255,235,232,0.94)',
      border: ff.vacuum ? '#C8E6C9' : '#FFCDD2',
      rcol: ff.vacuum ? '#1B5E20' : '#B71C1C',
    }
  })
  y += drawClipRows(ctx, G.panelX, y, PW, {
    title: '🎬 牛顿管：有空气 vs 抽成真空（两段连发）',
    sub: 'h = 0.90 m · g = 9.8 m/s² · 慢镜 ×0.4（放慢 ×2.5）',
    rows,
  }) + 8

  y += drawFormulaCard(ctx, G.panelX, y, PW, {
    title: '🧮 t = √(2h/g)',
    lines: [
      `h = 0.90 m → t = √(2×0.90 / 9.8) = ${C1[0].fall.tMetal.toFixed(3)} s`,
      `真空：金属片 = 羽毛片 → Δt = ${fmtDelta(C1[1].fall.dt)} s`,
      '有空气：羽毛 a = 2.2 m/s²（示意）→ 0.905 s',
    ],
    on: t >= T0.RESULT,
    hint: '看完两段后揭晓…',
  }) + 8

  // 落地时间对比条（随当前段揭示）
  if (y + 84 <= L.bottom - 44) {
    drawFallBars(ctx, G.panelX, y, PW, 84, idx === 0 ? { ...f, vacuum: false, pKpa: 101.3 } : f, st.landedM, st.landedF)
  }

  // 状态条
  let msg
  let tone = 'info'
  if (idx === 0) {
    if (t < c.startT) msg = '牛顿管（有空气）：先预测——金属片与羽毛片同时释放，谁先落到底？'
    else if (holding) msg = '有空气 · 磁吸吸住：金属片（银）与羽毛片（黄）并排在管内顶端，松「吸」同时释放（慢镜 ×0.4）'
    else if (!doneClip) msg = `有空气：金属片先到底（${f.tMetal.toFixed(3)} s），羽毛受空气阻力慢慢追…（画面慢镜 ×0.4）`
    else { msg = `有空气：金属片 ${f.tMetal.toFixed(3)} s 先到底，羽毛片 ${f.tFeather.toFixed(3)} s（示意 a = 2.2 m/s²）才到底 → 羽毛落后 Δt = ${f.dt.toFixed(3)} s`; tone = 'ok' }
  } else if (t < c.startT) msg = `抽气中：手摇抽气筒 2 次，压力表指针从 101 kPa 转到 ≈0 kPa（量程 0–120 kPa）…`
  else if (holding) msg = '已抽成真空（≈0 kPa）· 磁吸吸住两物体：松「吸」同时释放（慢镜 ×0.4）'
  else if (!doneClip) msg = '真空：没有空气阻力，金属片与羽毛片并排、同步下落…'
  else { msg = `✓ 真空：金属片与羽毛片并排同时落地，t = ${f.tMetal.toFixed(3)} s，Δt = 0.000 s → 轻重物体只受重力时下落一样快（a = g）`; tone = 'ok' }
  if (t >= T0.CONC) { msg = '结论：有空气时羽毛受阻力落后；抽成真空后金属片与羽毛片同时落地 —— 自由落体与质量、材质无关，a = g ✓'; tone = 'ok' }
  drawEStatus(ctx, L, msg, tone)
  return { idx, doneClip }
}

/* ================================================================== */
/* 第 ② 步：伽利略斜面 θ = 20°（等时标记 → s ∝ t²）                      */
/* ================================================================== */
function drawStep1(ctx, L, t) {
  const G = galGeom(L, L.clean ? { panel: false } : { panelW: PW })
  drawGALDarkRoom(ctx, L)
  const r = RUN2
  const tT = Math.max(0, Math.min(t - T1.GO, r.tTotal))
  const started = t >= T1.GO
  const running = started && t < T1.END
  const done = t >= T1.END
  const st = stateAtIncline(r, tT)
  const kNow = started ? Math.floor(tT / MARK_DT + 1e-9) : 0
  const marks = r.marks.filter((m) => m.k >= 1 && m.k <= kNow).map((m) => ({ t: m.t, sPx: m.s * PPM_T1 }))

  drawGalileoIncline(ctx, G, {
    theme: 'dark', parts: null, theta: 20, s: started ? st.s : 0, t: started ? tT : 0,
    running, marks, showLabels: !L.clean, showAngle: !L.clean, ppm: PPM_T1,
  })

  if (L.clean) return { kNow, done }
  let tag
  if (!started) tag = '斜面 θ = 20°、L = 1.20 m：青铜球从顶端静止释放，节拍器每 0.10 s 落一个标记'
  else if (running) tag = `滚下中 t = ${tT.toFixed(2)} s · 已落 ${kNow} 个等时标记 · s = ${st.s.toFixed(3)} m`
  else tag = `✓ 到谷：t = ${r.tTotal.toFixed(3)} s · 全程 s/t² = ${r.lambda.toFixed(3)} m/s²（恒定）`
  drawTag(ctx, G, L, tag)

  let y = L.top + 62
  let act = 0
  if (kNow >= 1) act = 1
  if (done) act = 2
  if (t >= T1.RESULT) act = 3
  y += drawStepsCard(ctx, G.panelX, y, PW, '🎬 演示步骤', [
    '① θ = 20°、L = 1.20 m：青铜球从顶端静止释放',
    '② 节拍器每 0.10 s 落一个等时标记点',
    '③ 相邻间隔位移 1.68 / 5.03 / 8.38 cm → 1 : 3 : 5',
    '④ s–t² 图：过原点直线 → s ∝ t²（λ = 1.676）',
  ], act) + 8

  const rows = [1, 2, 3].map((k) => {
    const d = intervalDisp(r, k)
    const tk = k * MARK_DT
    const sk = markS(r, k)
    return {
      col: '#2E7D32',
      done: started && tT >= tk - 1e-9,
      title: `第 ${k} 段（${((k - 1) * MARK_DT).toFixed(1)}–${tk.toFixed(1)} s）`,
      right: `Δs = ${(d * 100).toFixed(2)} cm`,
      line: `s(${tk.toFixed(1)} s) = ${(sk * 100).toFixed(2)} cm · 间隔比 1 : ${2 * k - 1}`,
      hint: '先预测：相邻等时位移比是几比几？',
    }
  })
  y += drawClipRows(ctx, G.panelX, y, PW, {
    title: '🎚 等时标记（θ = 20°，每 0.10 s 一拍）',
    sub: `a = g·sinθ = ${r.a.toFixed(3)} m/s² · s/t² = λ = ${r.lambda.toFixed(3)} m/s²`,
    rows,
  }) + 8

  // s–t² 图（8 个标记点）
  drawCMChart(ctx, G.panelX, y, PW, 108, {
    title: '📈 s – t² 图（θ = 20°）',
    sub: t >= T1.RESULT ? '过原点直线 → s ∝ t²' : '',
    xLabel: 't² (s²)', yLabel: 's (m)',
    pts: r.marks.filter((m) => m.k >= 1).map((m) => ({
      x: m.t * m.t, y: m.s, shown: started && tT >= m.t - 1e-9,
      label: m.k === 4 ? m.s.toFixed(2) : (m.k === 8 ? m.s.toFixed(2) : ''),
      color: '#FF8A65',
    })),
    xMax: 0.7, yMax: 1.2,
    xTicks: [{ v: 0.2, t: '0.2' }, { v: 0.4, t: '0.4' }, { v: 0.6, t: '0.6' }],
    yTicks: [{ v: 0, t: '0' }, { v: 0.4, t: '0.4' }, { v: 0.8, t: '0.8' }, { v: 1.2, t: '1.2' }],
    dark: true,
  })

  let msg
  let tone = 'info'
  if (!started) msg = '伽利略斜面（θ = 20°）：青铜球从顶端静止释放，节拍器每 0.10 s 落一个等时标记（白点红边）'
  else if (running) msg = `滚下中 t = ${tT.toFixed(2)} s：球已滚 s = ${st.s.toFixed(3)} m，v = ${st.v.toFixed(2)} m/s，已落 ${kNow} 个等时标记（相邻位移越来越大：1 : 3 : 5 : 7）`
  else if (t < T1.RESULT) { msg = `到谷：t = ${r.tTotal.toFixed(3)} s，全程 s/t² = ${r.lambda.toFixed(3)} m/s² 恒定不变 → 小球做初速度为 0 的匀加速运动`; tone = 'ok' }
  else if (t < T1.CONC) { msg = `s–t² 图：8 个标记点 (0.01, 0.017) … (0.64, 1.07) 全部落在过原点直线上 → s ∝ t²，斜率 λ = ½g·sinθ = ${r.lambda.toFixed(3)} m/s²`; tone = 'ok' }
  else { msg = `结论：相邻等时位移比 1 : 3 : 5 : 7、全程 s/t² = ${r.lambda.toFixed(3)} m/s² 不变 → s ∝ t²（θ = 20°）；a = 2λ = g·sinθ = ${r.a.toFixed(3)} m/s² ✓`; tone = 'ok' }
  drawEStatus(ctx, L, msg, tone)
  return { kNow, done }
}

/* ================================================================== */
/* 第 ③ 步：只改倾角 θ（10° → 20° → 30°）                                */
/* ================================================================== */
function drawStep2(ctx, L, t) {
  const G = galGeom(L, L.clean ? { panel: false } : { panelW: PW })
  drawGALDarkRoom(ctx, L)
  let idx = 0
  for (let i = 0; i < C3.length; i += 1) if (t >= C3[i].t0) idx = i
  const c = C3[idx]
  const r = c.inc
  const tT = Math.max(0, Math.min(t - c.startT, r.tTotal))
  const started = t >= c.startT
  const running = started && t < c.endT
  const doneClip = t >= c.endT
  const st = stateAtIncline(r, tT)
  const kNow = started ? Math.floor(tT / MARK_DT + 1e-9) : 0
  const marks = r.marks.filter((m) => m.k >= 1 && m.k <= kNow).map((m) => ({ t: m.t, sPx: m.s * PPM_T1 }))

  drawGalileoIncline(ctx, G, {
    theme: 'dark', parts: null, theta: r.theta, s: started ? st.s : 0, t: started ? tT : 0,
    running, marks, showLabels: !L.clean, showAngle: !L.clean, ppm: PPM_T1,
  })

  if (L.clean) return { idx, doneClip }
  let tag
  if (t < c.startT) tag = `θ = ${r.theta}°（同一木板、同一铜球）：先预测——它比 20° 滚得快还是慢？`
  else if (!doneClip) tag = `θ = ${r.theta}°：青铜球滚下中 t = ${tT.toFixed(2)} s · s = ${st.s.toFixed(3)} m`
  else tag = `✓ θ = ${r.theta}°：t = ${r.tTotal.toFixed(3)} s · s/t² = ${r.lambda.toFixed(3)} m/s² · a = ${r.a.toFixed(3)} m/s²`
  drawTag(ctx, G, L, tag)

  const reveals = C3.map((x) => t >= x.endT)
  let y = L.top + 62
  let act = 0
  if (t >= C3[0].startT) act = 1
  if (t >= C3[C3.length - 1].endT) act = 2
  if (t >= T2.RESULT) act = 3
  y += drawStepsCard(ctx, G.panelX, y, PW, '🎬 演示步骤', [
    '① 同一木板 1.20 m、同一铜球、同一释放点',
    '② 只改倾角：θ = 10° → 20° → 30°（控制变量）',
    '③ 每个 θ 内部 s/t² 不变；θ 越大 s/t² 越大',
    '④ s/t² – sinθ 图：过原点直线，斜率 g/2 → a = g·sinθ',
  ], act) + 8

  const rowCols = ['#2F7FE0', '#E65100', '#E0483E']
  const rows = C3.map((x, i) => ({
    col: rowCols[i],
    done: reveals[i],
    title: `θ = ${x.theta}°（sinθ = ${x.inc.sinT.toFixed(3)}）`,
    right: `s/t² = ${x.inc.lambda.toFixed(3)} m/s²`,
    line: `t总 = ${x.inc.tTotal.toFixed(3)} s · a = g·sinθ = ${x.inc.a.toFixed(3)} m/s²`,
    hint: '先预测：θ 越大，s/t² 怎么变？',
  }))
  y += drawClipRows(ctx, G.panelX, y, PW, {
    title: '🎚 只改倾角 θ（三连发）',
    sub: `同一木板 L = 1.20 m · 同一青铜球 · 只改 θ（控制变量）`,
    rows,
  }) + 8

  drawCMChart(ctx, G.panelX, y, PW, 108, {
    title: '📈 s/t² – sinθ 图',
    sub: t >= T2.RESULT ? '过原点直线：斜率 = g/2 = 4.9' : '',
    xLabel: 'sinθ', yLabel: 's/t² (m/s²)',
    pts: PTS2.map((p, i) => ({ x: p.sin, y: p.lambda, shown: reveals[i], label: `${p.theta}°`, color: '#FF8A65' })),
    xMax: 0.6, yMax: 3,
    xTicks: [{ v: 0.2, t: '0.2' }, { v: 0.4, t: '0.4' }],
    yTicks: [{ v: 0, t: '0' }, { v: 1, t: '1' }, { v: 2, t: '2' }, { v: 3, t: '3' }],
    dark: true,
  })

  let msg
  let tone = 'info'
  if (t < c.startT) msg = `只改倾角 θ：现在是 θ = ${r.theta}°（同一块 1.20 m 木板、同一青铜球、同一释放点）—— 先预测它的 s/t²`
  else if (!doneClip) msg = `θ = ${r.theta}°：青铜球滚下中 t = ${tT.toFixed(2)} s（a = g·sinθ = ${r.a.toFixed(3)} m/s²）…`
  else if (t < T2.RESULT) { msg = `θ = ${r.theta}°：t = ${r.tTotal.toFixed(3)} s，全程 s/t² = ${r.lambda.toFixed(3)} m/s²（同一倾角内恒定不变）✓`; tone = 'ok' }
  else if (t < T2.CONC) { msg = '看 s/t² – sinθ 图：三点 (0.174, 0.851) (0.342, 1.676) (0.500, 2.450) 落在过原点直线上，斜率 4.9 = g/2 → s/t² = ½g·sinθ → a = g·sinθ'; tone = 'ok' }
  else { msg = '结论：只改 θ —— 同一倾角内 s/t² 不变（s ∝ t²）；θ 越大 s/t² 越大，与 sinθ 成正比 → a = g·sinθ ✓'; tone = 'ok' }
  drawEStatus(ctx, L, msg, tone)
  return { idx, doneClip }
}

/* ================================================================== */
/* 第 ④ 步：外推到 90° 自由落体 + 结论                                   */
/* ================================================================== */
function ffStage(t) {
  if (t < FF.A) return 0
  return Math.min(FF_ANGLES.length - 1, Math.floor((t - FF.A) / FF.STEP))
}
function ffDots(t) {
  // 90° 列 0.2 / 0.4 / 0.6 s 三个等时点已揭晓个数
  let n = 0
  FREE_T.forEach((_, k) => { if (t >= FF.DOTS + k * FF.GAP) n += 1 })
  return n
}

function drawFreeFallStage(ctx, G, L, t) {
  const sx0 = G.x0 + 4
  const sw = G.stageRight - G.x0 - 34 // 右侧留出 90° 列时间/位移标签的宽度
  const colW = sw / 4
  const GY = 94
  // clean 模式画布纵向空间更大：把 90° 自由落体画得更高，主体占满
  const H90 = L.clean ? 240 : 190 // 190 px ↔ s(0.6 s) = 1.764 m；clean 240 px 放大
  const stage = ffStage(t)
  const nDots = ffDots(t)
  const pxPerM = H90 / freeFallAt(FREE_T[2]).s

  // 地面线
  ctx.save()
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1.4
  ctx.beginPath(); ctx.moveTo(sx0, GY + 1); ctx.lineTo(G.stageRight - 4, GY + 1); ctx.stroke()
  ctx.restore()

  for (let i = 0; i < 4; i += 1) {
    const theta = FF_ANGLES[i]
    const cx = sx0 + colW * (i + 0.5)
    const bx = cx + 16
    const B = { x: bx, y: GY }
    let T
    if (theta === 90) T = { x: bx, y: GY - H90 }
    else { const dx = 52; T = { x: bx - dx, y: GY - dx * Math.tan(theta * D2R) } }
    const on = i === stage
    const passed = i < stage

    // 当前列高亮背景
    if (on) {
      rr(ctx, cx - colW / 2 + 3, T.y - 14, colW - 6, GY + 20 - (T.y - 14), 10)
      ctx.fillStyle = 'rgba(255,183,77,0.12)'; ctx.fill()
      ctx.strokeStyle = 'rgba(255,183,77,0.5)'; ctx.lineWidth = 1.1; ctx.stroke()
    }
    // 木板（斜槽）
    ctx.save()
    ctx.lineCap = 'round'
    ctx.strokeStyle = on ? '#E0BE82' : (passed ? '#B08A52' : 'rgba(176,138,82,0.55)')
    ctx.lineWidth = L.clean ? 6.4 : 4.6
    ctx.beginPath(); ctx.moveTo(T.x, T.y); ctx.lineTo(B.x, B.y); ctx.stroke()
    ctx.strokeStyle = on ? '#6D4C2F' : 'rgba(109,76,47,0.6)'; ctx.lineWidth = 1.2
    ctx.beginPath(); ctx.moveTo(T.x, T.y - 1.2); ctx.lineTo(B.x, B.y - 1.2); ctx.stroke()
    ctx.restore()
    // 起点（释放点）
    ctx.save()
    ctx.fillStyle = on ? '#66BB6A' : 'rgba(102,187,106,0.6)'
    ctx.beginPath(); ctx.arc(T.x, T.y, L.clean ? 3.6 : 2.6, 0, Math.PI * 2); ctx.fill()
    ctx.restore()

    // 等时位置点
    const isFF = theta === 90
    const dotsN = isFF ? nDots : 4
    for (let k = 1; k <= dotsN; k += 1) {
      let px; let py; let sVal = 0; let tVal = 0
      if (isFF) {
        tVal = FREE_T[k - 1]; sVal = freeFallAt(tVal).s
        px = B.x; py = T.y + sVal * pxPerM
      } else {
        const f = (k / 4) * (k / 4)
        px = T.x + (B.x - T.x) * f; py = T.y + (B.y - T.y) * f
      }
      ctx.save()
      const rr2 = isFF ? (L.clean ? 4.2 : 3.2) : (L.clean ? 2.9 : 2.2)
      ctx.beginPath(); ctx.arc(px, py, rr2, 0, Math.PI * 2)
      ctx.fillStyle = isFF ? '#FFD54F' : (on ? '#FFFFFF' : 'rgba(255,255,255,0.55)')
      ctx.fill()
      ctx.strokeStyle = isFF ? '#FFFFFF' : '#E53935'; ctx.lineWidth = 1.1; ctx.stroke()
      ctx.restore()
      if (isFF) {
        txt(ctx, `${tVal.toFixed(1)} s`, px - 9, py, { color: '#FFE082', fs: L.clean ? 10.2 : 7.4, weight: 800, align: 'right', font: MONO })
        txt(ctx, `${sVal.toFixed(3)} m`, px + 9, py, { color: '#FFE082', fs: L.clean ? 10.2 : 7.4, weight: 800, align: 'left', font: MONO })
      }
    }
    // 角度标签
    txt(ctx, theta === 90 ? '90° 自由落体' : `θ = ${theta}°`, cx, GY + 14, {
      color: on ? '#FFE082' : '#90A4AE', fs: (on ? 8.8 : 8.2) + (L.clean ? 2.8 : 0), weight: on ? 900 : 700, align: 'center',
    })
  }
  // 顶部提示（按舞台宽截断，不压到右侧读数卡）；clean 画布不放文字
  if (!L.clean) {
    const cap = stage < 3
      ? `斜面越来越陡：θ = ${FF_ANGLES[stage]}°（等时位置点越拉越开）`
      : '90° 自由落体：等时位置点 0.196 / 0.784 / 1.764 m（1 : 4 : 9）'
    txt(ctx, fitText(ctx, cap, sw - 6, 8.8, 800), sx0 + 6, L.top + 84, { color: '#ECEFF1', fs: 8.8, weight: 800 })
  }
  return { stage, nDots }
}

function drawStep3(ctx, L, t) {
  const G = galGeom(L, L.clean ? { panel: false } : { panelW: PW })
  drawGALDarkRoom(ctx, L)
  const { stage, nDots } = drawFreeFallStage(ctx, G, L, t)

  if (L.clean) return { stage, nDots }
  let tag
  if (stage < 3) tag = `外推：斜面从 20° 逐渐变陡（当前 ${FF_ANGLES[stage]}°）—— 等时位置点越拉越开，到 90° 会怎样？`
  else if (nDots < 3) tag = `90° 自由落体（a = g = 9.8 m/s²）：等时位置点逐个揭晓…（t = ${FREE_T[Math.max(0, nDots - 1)].toFixed(1)} s）`
  else if (t < FF.CHART) tag = '90° 自由落体：t = 0.2 / 0.4 / 0.6 s → s = 0.196 / 0.784 / 1.764 m（1 : 4 : 9），v = 1.96 / 3.92 / 5.88 m/s'
  else tag = '✓ 自由落体：v = gt，s = ½gt² —— 初速度为 0、a = g = 9.8 m/s² 的匀加速直线运动'
  drawTag(ctx, G, L, tag)

  let y = L.top + 62
  let act = 0
  if (stage >= 3) act = 1
  if (nDots >= 3) act = 2
  if (t >= FF.CHART) act = 3
  y += drawStepsCard(ctx, G.panelX, y, PW, '🎬 演示步骤', [
    '① 斜面越来越陡：20° → 45° → 65° → 90°（外推）',
    '② 90° = 自由落体：a = g = 9.8 m/s²，与质量无关',
    '③ t = 0.2 / 0.4 / 0.6 s → s = 0.196 / 0.784 / 1.764 m',
    '④ v = gt、s = ½gt²（v–t 图过原点，斜率 g）',
  ], act) + 8

  const rows = FREE_T.map((tk, k) => {
    const v = freeFallAt(tk)
    return {
      col: '#E65100',
      done: t >= FF.DOTS + k * FF.GAP,
      title: `t = ${tk.toFixed(1)} s`,
      right: `s = ${v.s.toFixed(3)} m`,
      line: `v = gt = ${v.v.toFixed(2)} m/s · s/t² = 4.9 m/s²`,
      hint: '等时位置点揭晓后读数…',
    }
  })
  y += drawClipRows(ctx, G.panelX, y, PW, {
    title: '🎚 90° 自由落体：等时位置与速度',
    sub: 'g = 9.8 m/s² · s = ½gt² · v = gt（t 从释放起算）',
    rows,
  }) + 8

  drawCMChart(ctx, G.panelX, y, PW, 108, {
    title: '📈 自由落体 v–t 图（a = g）',
    sub: t >= FF.CHART ? '过原点直线，斜率 k = g = 9.8 m/s²' : '',
    xLabel: 't (s)', yLabel: 'v (m/s)',
    pts: FREE_T.map((tk) => {
      const v = freeFallAt(tk)
      return { x: tk, y: v.v, shown: t >= FF.CHART, label: v.v.toFixed(2), color: '#FFB74D' }
    }),
    xMax: 0.7, yMax: 7,
    xTicks: [{ v: 0.2, t: '0.2' }, { v: 0.4, t: '0.4' }, { v: 0.6, t: '0.6' }],
    yTicks: [{ v: 0, t: '0' }, { v: 2, t: '2' }, { v: 4, t: '4' }, { v: 6, t: '6' }],
    dark: true,
  })

  let msg
  let tone = 'info'
  if (stage < 3) msg = `外推：斜面倾角越大，a = g·sinθ 越大（20° → 45° → 65°）；把等时位置点画在斜面上，越陡越稀疏 —— 想象 θ → 90°…`
  else if (nDots < 3) msg = `到 90°：斜面变成竖直，小球做自由落体（a = g = 9.8 m/s²）—— 等时位置点逐个揭晓中…`
  else if (t < FF.CHART) { msg = '自由落体 a = g = 9.8 m/s²：t = 0.2 / 0.4 / 0.6 s 时 s = 0.196 / 0.784 / 1.764 m（累计比 1 : 4 : 9），v = gt = 1.96 / 3.92 / 5.88 m/s'; tone = 'ok' }
  else if (t < FF.CONC) { msg = 'v–t 图：三点 (0.2, 1.96) (0.4, 3.92) (0.6, 5.88) 落在过原点直线上，斜率 = 9.8 = g → v = gt，v 与 t 成正比'; tone = 'ok' }
  else { msg = '结论：自由落体是初速度为 0、加速度 a = g 的匀加速直线运动：v = gt、s = ½gt²；a = g 与质量无关（g 赤道 9.780、北京 9.801 m/s²）✓'; tone = 'ok' }
  drawEStatus(ctx, L, msg, tone)
  return { stage, nDots }
}

/* ---------------- 总调度 ---------------- */
function drawScene(ctx, L, step, t) {
  if (step === 0) drawStep0(ctx, L, t)
  else if (step === 1) drawStep1(ctx, L, t)
  else if (step === 2) drawStep2(ctx, L, t)
  else drawStep3(ctx, L, t)
  if (!L.clean) drawTopBar(ctx, L, TOP_TITLE[step], CHIPS[step], RIGHT_TIP[step])
}

/* ================================================================== */
/* React 组件                                                          */
/* ================================================================== */
export default function GalileoFreeFallScene() {
  const { compact, portrait } = useStageLayout()
  const cleanLandscape = compact && !portrait
  useHideMobileFit(cleanLandscape)
  const cleanRef = useRef(cleanLandscape)
  cleanRef.current = cleanLandscape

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
    let last = performance.now()
    const loop = (now) => {
      const s = S.current
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      if (s.run) {
        s.t += dt
        const dur = DUR[s.step] || 0
        if (s.t >= dur) s.t = dur
      }
      const done = s.run && s.t >= DUR[s.step]
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (w && h) {
        const dpr = Math.min(devicePixelRatio || 1, 2)
        const cw = Math.round(w * dpr)
        const ch = Math.round(h * dpr)
        if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch }
        const L = cleanRef.current ? galileoCleanLayout(w, h) : galileoLayout(w, h)
        const sc = L.k * dpr
        ctx.save()
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        ctx.setTransform(sc, 0, 0, sc, canvas.width / 2, canvas.height / 2)
        try {
          drawScene(ctx, L, s.step, s.t)
        } catch (err) {
          ctx.fillStyle = '#B71C1C'
          ctx.font = '12px sans-serif'
          ctx.fillText(String(err && err.message ? err.message : err), -320, -200)
        }
        ctx.restore()
      }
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
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current)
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
  const t = s.t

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
    '▶ 演示：牛顿管 有空气 vs 抽成真空',
    '▶ 演示：斜面 θ = 20°，等时标记看 s ∝ t²',
    '▶ 演示：只改 θ（10° → 20° → 30°）',
    '▶ 演示：外推到 90° 自由落体 + 结论',
  ]
  const CLEAN_IDLE = [
    '▶ 演示：有空气 vs 抽成真空',
    '▶ 演示：斜面 θ = 20° 滚下',
    '▶ 演示：只改 θ 三连发',
    '▶ 演示：外推到 90° 自由落体',
  ]
  const PRIMARY_RUN = [
    '正在演示：有空气 → 抽真空 → 同时落地（慢镜 ×0.4）…',
    '正在演示：青铜球滚下，节拍器落等时标记（1× 真实时间）…',
    '正在演示：只改 θ 三连发（1× 真实时间）…',
    '正在演示：斜面变陡 → 90° 自由落体 → v–t 图…',
  ]
  const primaryLabel = !s.run ? PRIMARY_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]
  const cleanPrimaryLabel = !s.run ? CLEAN_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]

  // 侧栏 live 卡（3 项）
  let liveItems
  if (step === 0) {
    let idx = 0
    for (let i = 0; i < C1.length; i += 1) if (t >= C1[i].t0) idx = i
    const c = C1[idx]
    const f = c.fall
    const started = t >= c.startT
    const landed = t >= c.endT
    const vacDone = t >= C1[1].endT
    let state
    if (t < C1[0].t0) state = '待播放'
    else if (!started) state = f.vacuum ? '抽气中（101 → ≈0 kPa）' : '有空气：磁吸吸住'
    else if (!landed) state = f.vacuum ? '真空：同步下落中…' : '有空气：下落中…'
    else state = f.vacuum ? '真空：同时落地 ✓' : '有空气：羽毛落后'
    liveItems = [
      ['当前', state, vacDone ? COL.green : (f.vacuum ? COL.blue : COL.orange)],
      ['落地时间', landed ? (f.vacuum ? `金属片 = 羽毛 = ${f.tMetal.toFixed(3)} s` : `金属片 0.429 s · 羽毛 0.905 s（示意）`) : '—', landed ? (f.vacuum ? COL.green : COL.orange) : COL.gray],
      ['规律', vacDone ? '真空：同时落地，a = g' : '—', vacDone ? COL.purple : COL.gray],
    ]
  } else if (step === 1) {
    const started = t >= T1.GO
    const finished = t >= T1.END
    liveItems = [
      ['当前', !started ? '准备中…' : finished ? `到谷 ✓ t = ${RUN2.tTotal.toFixed(3)} s` : `滚下中 t = ${Math.min(t - T1.GO, RUN2.tTotal).toFixed(2)} s`, finished ? COL.green : COL.orange],
      ['s / t²', finished ? `${RUN2.lambda.toFixed(3)} m/s²（恒定）` : '—', finished ? COL.blue : COL.gray],
      ['规律', finished ? '相邻等时位移 1 : 3 : 5 → s ∝ t²' : '—', finished ? COL.purple : COL.gray],
    ]
  } else if (step === 2) {
    const rev = C3.filter((x) => t >= x.endT).length
    const cur = C3[Math.max(0, Math.min(rev, C3.length) - 1)]
    liveItems = [
      ['已演示', rev > 0 ? `已揭晓 ${rev} / ${C3.length} 档` : '准备中…', rev >= C3.length ? COL.green : COL.orange],
      ['s/t²（最近）', rev > 0 ? `${cur.inc.lambda.toFixed(3)} m/s²（θ = ${cur.theta}°）` : '—', rev > 0 ? COL.blue : COL.gray],
      ['规律', rev >= 3 ? 's/t² ∝ sinθ → a = g·sinθ' : '—', rev >= 3 ? COL.purple : COL.gray],
    ]
  } else {
    const stage = ffStage(t)
    const nDots = ffDots(t)
    liveItems = [
      ['当前', stage < 3 ? `斜面变陡：θ = ${FF_ANGLES[stage]}°` : '90°：自由落体（a = g）', stage < 3 ? COL.orange : COL.green],
      ['t = 0.6 s 时', nDots >= 3 ? 's = 1.764 m · v = 5.88 m/s' : (nDots > 0 ? `已揭晓 ${nDots} / 3 个等时点` : '—'), nDots >= 3 ? COL.blue : COL.gray],
      ['规律', t >= FF.CHART ? 'v = gt · s = ½gt²（a = g）' : '—', t >= FF.CHART ? COL.purple : COL.gray],
    ]
  }

  const footNote = compact
    ? `口径：牛顿管 h = 0.90 m（J2153：Ø48 × 950 mm）、慢镜 ×0.4 → 真空 t = √(2h/g) = 0.429 s 同时落地，有空气羽毛 0.905 s（示意 a = 2.2 m/s²）；斜面 L = 1.20 m、θ = 20° → s/t² = 1.676 m/s²；只改 θ：10°/20°/30° → s/t² = 0.851/1.676/2.450；90°：a = g = 9.8 m/s²，v = gt，s = ½gt²`
    : `口径：① 牛顿管（J2153：玻璃管外径 48 mm、长 950 mm，有效下落 h = 0.90 m；人教必修一 2.4 图 2.4-1）：真空下落 t = √(2h/g) = √(2×0.90/9.8) = 0.429 s（忽略残余空气），画面以慢镜 ×0.4（放慢 ×2.5）播放；有空气时金属片阻力可忽略（a = g → 0.429 s），羽毛取示意加速度 a = 2.2 m/s²（t = 0.905 s，示意非定量）→ Δt = 0.476 s；压力表量程 0–120 kPa（表盘放大），101 kPa 与 ≈0 kPa 均在量程内；② 伽利略斜面（缩尺 1.20 m 带槽木板 + 青铜球 Ø40 mm，理想光滑斜面不计摩擦）：a = g·sinθ、s = ½at²、s/t² = ½g·sinθ；θ = 20° → a = 3.352 m/s²、s/t² = 1.676 m/s²、t总 = 0.846 s；节拍器 Δt = 0.10 s 等时标记 → 相邻位移比 1 : 3 : 5 : 7、累计 1 : 4 : 9 : 16；③ 只改 θ：10° → 0.851、20° → 1.676、30° → 2.450 m/s²，s/t² – sinθ 过原点直线（斜率 g/2 = 4.9）→ a = g·sinθ；④ 外推到 90°：t = 0.2 / 0.4 / 0.6 s → s = 0.196 / 0.784 / 1.764 m，v = 1.96 / 3.92 / 5.88 m/s，v–t 图斜率 g；g 随纬度略变（赤道 9.780、北京 9.801 m/s²），计算取 9.8 m/s²。直通「自己动手」可选牛顿管 / 伽利略斜面两方案，牛顿管 2 档 + 斜面 ≥ 3 个不同倾角都达标才能得出结论。`
  const title = '伽利略自由落体实验'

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
        <NbGalileoLab key={labKey} />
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
        <div className="dm-demo" style={{ ...styles.demoPane, ...(cleanLandscape ? styles.demoPaneClean : null), ...(compact && portrait ? styles.demoPaneStack : null) }}>
          {compact && !cleanLandscape && (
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
            <canvas ref={canvasRef} style={{ ...styles.canvasAbs, ...(cleanLandscape ? styles.canvasAbsClean : null) }} />
          </div>
        </div>

        <aside className="scene-side" data-mp-keep="1" style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
          <div style={{ ...styles.sideScroll, ...(cleanLandscape ? styles.sideScrollClean : null) }}>
            <div style={{ ...styles.panelHead, ...(cleanLandscape ? styles.panelHeadClean : null) }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 15.5, whiteSpace: 'nowrap' } : null), ...(cleanLandscape ? styles.panelTitleClean : null) }}>{compact ? '伽利略自由落体实验' : '⚙️ 伽利略自由落体实验'}</div>
                {!cleanLandscape && <div style={{ ...styles.panelSub, ...(compact ? { fontSize: 11 } : null) }}>{compact ? '牛顿管 · 斜面 s∝t² · 外推 90°' : '人教必修一 图 2.4-1 牛顿管 · 伽利略斜面 · s ∝ t² → a = g'}</div>}
              </div>
              {!compact && <span style={styles.badge}>增强 · 历史实验</span>}
            </div>

            {cleanLandscape && (
              <>
                <div style={styles.cleanStepTitle}>{TOP_TITLE[step]}</div>
                <div style={styles.cleanChips}>
                  {CHIPS[step].map((c) => <span key={c} style={styles.cleanChip}>{c}</span>)}
                </div>
              </>
            )}

            {(!compact || cleanLandscape) && (
              <div style={cleanLandscape ? { ...styles.stepRow, ...styles.stepRowClean } : styles.stepRow}>
                {STEPS.map((item, i) => (
                  <button key={item.short} type="button" data-step={i} style={i === step ? { ...styles.stepOn, ...(cleanLandscape ? styles.stepOnClean : null) } : { ...styles.stepBtn, ...(cleanLandscape ? styles.stepBtnClean : null) }} onClick={() => chooseStep(i)}>
                    {item.short}
                  </button>
                ))}
              </div>
            )}

            <div style={{ ...styles.liveCard, ...(compact ? styles.liveCardCompact : null), ...(cleanLandscape ? styles.liveCardClean : null) }}>
              {liveItems.map(([k, v, color]) => (
                <div key={k} style={{ ...styles.liveItem, ...(cleanLandscape ? styles.liveItemClean : null) }}>
                  <span>{k}</span>
                  <b style={{ color, fontWeight: 800, fontSize: cleanLandscape ? 10.5 : compact ? 10.2 : 13.2, whiteSpace: 'normal', lineHeight: 1.3 }}>{v}</b>
                </div>
              ))}
            </div>

            {cleanLandscape && (
              <button
                type="button"
                style={{ ...styles.primary, ...styles.primaryClean, ...(running ? styles.busy : null) }}
                disabled={running}
                onClick={primaryFn}
              >
                {cleanPrimaryLabel}
              </button>
            )}

            {cleanLandscape && <CleanNotes step={step} t={t} />}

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

          {!cleanLandscape && (
          <div style={{ ...styles.sideFooter, ...(compact ? { padding: '6px 12px 8px' } : null) }}>
            <button
              type="button"
              style={{ ...styles.primary, ...(compact ? { fontSize: 12.5, padding: '7px 10px' } : null), ...(running ? styles.busy : null) }}
              disabled={running}
              onClick={primaryFn}
            >
              {primaryLabel}
            </button>
            <div style={{ ...styles.footNote, ...(compact ? { fontSize: 9.5 } : null) }}>{footNote}</div>
          </div>)}
        </aside>
      </div>
    </SceneShell>
  )
}

function NoteCard({ title, color = '#1565C0', lines }) {
  return (
    <div style={styles.noteCard}>
      <div style={{ ...styles.noteTitle, color }}>{title}</div>
      {lines.map((ln, i) => {
        const o = typeof ln === 'string' ? { t: ln } : ln
        return (
          <div key={i} style={{ ...styles.noteLine, color: o.color || '#37474F', fontWeight: o.bold ? 900 : 600, fontFamily: o.mono ? MONO : undefined }}>
            {o.t}
          </div>
        )
      })}
    </div>
  )
}

/** 手机横屏 clean：原画布内的标题/参数/右侧说明卡移入侧栏并放大字号 */
function CleanNotes({ step, t }) {
  let cap
  let cards
  if (step === 0) {
    let idx = 0
    for (let i = 0; i < C1.length; i += 1) if (t >= C1[i].t0) idx = i
    const c = C1[idx]
    const releaseAt = c.startT + TUBE_HOLD
    const holding = t < releaseAt
    const doneClip = t >= c.endT
    if (idx === 0) {
      if (t < c.startT) cap = '先预测：有空气时金属片和羽毛片谁先落到底？'
      else if (holding) cap = '有空气 · 磁吸吸住：松「吸」同时释放（慢镜 ×0.4）'
      else if (!doneClip) cap = '有空气：金属片先到底，羽毛受空气阻力慢慢追…'
      else cap = '有空气：金属片 0.429 s · 羽毛片 0.905 s（示意）→ Δt = 0.476 s'
    } else if (t < c.startT) cap = '抽气中：手摇抽气筒 → 压力表 101 → ≈0 kPa'
    else if (holding) cap = '已抽成真空（≈0 kPa）· 松「吸」同时释放（慢镜 ×0.4）'
    else if (!doneClip) cap = '真空：金属片与羽毛片并排同步下落…'
    else cap = '✓ 真空：并排同时落地 t = 0.429 s，Δt = 0.000 s'
    cards = (
      <>
        <NoteCard title="① 牛顿管：有空气 vs 抽成真空（h = 0.90 m）" lines={[
          { t: `有空气（101 kPa）：金属片 ${C1[0].fall.tMetal.toFixed(3)} s · 羽毛 ${C1[0].fall.tFeather.toFixed(3)} s`, mono: true, color: '#C62828' },
          { t: `→ 羽毛落后 Δt = ${C1[0].fall.dt.toFixed(3)} s（示意 a羽 = 2.2 m/s²）`, color: '#C62828' },
          { t: `抽成真空（≈0 kPa）：金属片 = 羽毛 = ${C1[1].fall.tMetal.toFixed(3)} s`, mono: true, color: '#2E7D32' },
          { t: '→ 并排同时落地，Δt = 0.000 s', color: '#2E7D32', bold: true },
        ]} />
        <NoteCard title="② 理论下落时间" color="#B26A00" lines={[
          { t: 't = √(2h/g)', mono: true, bold: true, color: '#B26A00' },
          { t: '= √(2×0.90 / 9.8) = 0.429 s', mono: true },
          '画面慢镜 ×0.4（放慢 ×2.5）便于观察',
        ]} />
        <NoteCard title="✅ 结论" color="#2E7D32" lines={[
          { t: '真空里轻重物体下落一样快：a = g', bold: true, color: '#2E7D32' },
          '自由落体与质量、材质无关',
        ]} />
      </>
    )
  } else if (step === 1) {
    const r = RUN2
    const started = t >= T1.GO
    const tT = Math.max(0, Math.min(t - T1.GO, r.tTotal))
    const finished = t >= T1.END
    const kNow = started ? Math.floor(tT / MARK_DT + 1e-9) : 0
    const st = stateAtIncline(r, tT)
    if (!started) cap = '斜面 θ = 20°、L = 1.20 m：青铜球从顶端静止释放，节拍器每 0.10 s 落一个标记'
    else if (!finished) cap = `滚下中 t = ${tT.toFixed(2)} s · 已落 ${kNow} 个等时标记 · s = ${st.s.toFixed(3)} m`
    else cap = `✓ 到谷：t = ${r.tTotal.toFixed(3)} s · 全程 s/t² = ${r.lambda.toFixed(3)} m/s²（恒定）`
    cards = (
      <>
        <NoteCard title="② 等时标记（θ = 20°）" lines={[
          { t: `a = g·sinθ = ${r.a.toFixed(2)} m/s² · L = 1.20 m`, mono: true },
          { t: `全程 t总 = ${r.tTotal.toFixed(3)} s`, mono: true },
          { t: `全程 s/t² = λ = ${r.lambda.toFixed(3)} m/s²`, mono: true, bold: true, color: '#2E7D32' },
        ]} />
        <NoteCard title="③ 相邻等时位移比" color="#B26A00" lines={[1, 2, 3].map((k) => ({
          t: `第 ${k} 段：Δs = ${(intervalDisp(r, k) * 100).toFixed(2)} cm · s(${(k * MARK_DT).toFixed(1)} s)=${(markS(r, k) * 100).toFixed(2)} cm`,
          mono: true,
        })).concat([{ t: '相邻位移比 1 : 3 : 5 : 7（累计 1 : 4 : 9）', bold: true, color: '#B26A00' }])} />
        <NoteCard title="④ s–t² 图线" color="#2E7D32" lines={[
          '8 个标记点全部落在过原点的直线上',
          { t: 's ∝ t² → 初速度为 0 的匀加速运动', bold: true, color: '#2E7D32' },
          { t: `斜率 = s/t² = ½g·sinθ = ${r.lambda.toFixed(3)} m/s²`, mono: true },
        ]} />
      </>
    )
  } else if (step === 2) {
    let idx = 0
    for (let i = 0; i < C3.length; i += 1) if (t >= C3[i].t0) idx = i
    const c = C3[idx]
    const r = c.inc
    const reveals = C3.map((x) => t >= x.endT)
    const tT = Math.max(0, Math.min(t - c.startT, r.tTotal))
    if (t < c.startT) cap = `θ = ${r.theta}°（同一木板、同一铜球）：先预测它比 20° 滚得快还是慢？`
    else if (t < c.endT) cap = `θ = ${r.theta}°：青铜球滚下中 t = ${tT.toFixed(2)} s`
    else cap = `✓ θ = ${r.theta}°：t总 = ${r.tTotal.toFixed(3)} s · s/t² = ${r.lambda.toFixed(3)} m/s²`
    cards = (
      <>
        <NoteCard title="③ 只改倾角 θ（控制变量）" lines={C3.map((x, i) => ({
          t: `θ=${x.theta}°（sinθ=${x.inc.sinT.toFixed(3)}）→ s/t²=${x.inc.lambda.toFixed(3)} · a=${x.inc.a.toFixed(2)} m/s²`,
          mono: true,
          color: reveals[i] ? '#37474F' : '#90A4AE',
        })).concat([{ t: '同一木板 1.20 m · 同一青铜球 · 只改 θ', color: '#546E7A' }])} />
        <NoteCard title="④ s/t² – sinθ 图" color="#2E7D32" lines={[
          '三点共线且过原点：斜率 = g/2 = 4.9',
          { t: 's/t² = ½g·sinθ → a = g·sinθ', mono: true, bold: true, color: '#2E7D32' },
          { t: '10°: 0.851 → 20°: 1.676 → 30°: 2.450 m/s²', mono: true },
        ]} />
        <NoteCard title="✅ 结论" color="#2E7D32" lines={[
          { t: '同一倾角内 s/t² 不变（s ∝ t²）；θ 越大 s/t² 越大', bold: true, color: '#2E7D32' },
          'a = g·sinθ（θ 越大，加速度越大）',
        ]} />
      </>
    )
  } else {
    const stage = ffStage(t)
    const nDots = ffDots(t)
    if (stage < 3) cap = `外推：斜面越来越陡，当前 θ = ${FF_ANGLES[stage]}°（等时位置点越拉越开）`
    else if (nDots < 3) cap = `90° 自由落体（a = g = 9.8 m/s²）：等时位置点逐个揭晓…`
    else if (t < FF.CHART) cap = '90° 自由落体：t = 0.2 / 0.4 / 0.6 s → s = 0.196 / 0.784 / 1.764 m（1 : 4 : 9）'
    else cap = '✓ 自由落体：v = gt，s = ½gt² —— 初速度为 0、a = g = 9.8 m/s² 的匀加速直线运动'
    cards = (
      <>
        <NoteCard title="④ 外推到 90°：自由落体" lines={[
          '斜面越来越陡：20° → 45° → 65° → 90°',
          { t: '90° 时斜面竖直 → 小球做自由落体', bold: true, color: '#2E7D32' },
          { t: 'a = g = 9.8 m/s²，与质量无关', color: '#2E7D32' },
        ]} />
        <NoteCard title="⑤ 等时位置与速度（t 从释放起算）" color="#B26A00" lines={FREE_T.map((tk, k) => {
          const v = freeFallAt(tk)
          const on = t >= FF.DOTS + k * FF.GAP
          return {
            t: `t=${tk.toFixed(1)} s → s=${v.s.toFixed(3)} m · v=${v.v.toFixed(2)} m/s`,
            mono: true,
            color: on ? '#37474F' : '#90A4AE',
          }
        }).concat([{ t: 's 累计比 1 : 4 : 9，v 比 1 : 2 : 3', color: '#546E7A' }])} />
        <NoteCard title="⑥ v–t 图与公式" color="#2E7D32" lines={[
          'v–t 图是过原点直线，斜率 = g = 9.8 m/s²',
          { t: 'v = gt，s = ½gt²', mono: true, bold: true, color: '#2E7D32' },
        ]} />
      </>
    )
  }
  return (
    <div style={styles.cleanNotes}>
      <div style={styles.cleanCaption}>▸ {cap}</div>
      {cards}
    </div>
  )
}

function Section({ title, color, children }) {
  return (
    <section style={styles.section}>
      <div style={{ ...styles.sectionTitle, color }}>
        <span style={{ ...styles.sectionBar, background: color }} />
        {title}
      </div>
      <div style={styles.sectionBody}>{children}</div>
    </section>
  )
}

/* ================================================================== */
/* 样式（全幅场景画布 + 加宽侧栏，与 CircularMotionScene 同一套）         */
/* ================================================================== */
const styles = {
  workspace: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#F8FAFC' },
  workspaceStack: { flexDirection: 'column' },
  demoPane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },
  demoPaneClean: { padding: 0 },
  demoPaneStack: { flex: '0 0 auto', height: '38vh', minHeight: 250 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvasAbs: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 14, background: '#2B3136', touchAction: 'none', boxShadow: '0 2px 12px rgba(30,60,90,0.10)' },
  canvasAbsClean: { borderRadius: 0 },
  railRow: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 6, flex: '0 0 auto' },
  side: {
    width: 'clamp(400px, 34vw, 560px)', flex: '0 0 clamp(400px, 34vw, 560px)', minHeight: 0,
    background: 'linear-gradient(180deg, #FFFFFF 0%, #FAFCFE 100%)', borderLeft: '1px solid #DDE5ED',
    boxShadow: '-8px 0 24px rgba(38,50,56,0.06)', display: 'flex', flexDirection: 'column',
  },
  sideCompact: { width: 284, flex: '0 0 284px' },
  sideStack: { width: '100%', flex: '1 1 auto', maxHeight: 'none', minHeight: 0, borderLeft: 'none', borderTop: '1px solid #DDE5ED', boxShadow: '0 -6px 18px rgba(38,50,56,0.10)' },
  sideScroll: { flex: '1 1 auto', minHeight: 0, overflowY: 'auto', padding: '16px 20px 12px', boxSizing: 'border-box' },
  sideScrollClean: { padding: '9px 11px 8px' },
  sideFooter: { flex: '0 0 auto', padding: '10px 20px 14px', borderTop: '1px solid #ECF1F6', background: '#FFFFFF' },
  panelHead: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, marginBottom: 14 },
  panelHeadClean: { marginBottom: 5 },
  panelTitle: { fontSize: 18, fontWeight: 900, color: '#1E2A32', letterSpacing: 0.2, lineHeight: 1.35 },
  panelTitleClean: { fontSize: 15, lineHeight: 1.25 },
  panelSub: { fontSize: 12.5, color: '#78909C', marginTop: 4, lineHeight: 1.5 },
  badge: { fontSize: 11, fontWeight: 700, color: '#6A1B9A', background: '#F3E5F5', borderRadius: 999, padding: '4px 10px', whiteSpace: 'nowrap', flex: '0 0 auto' },
  stepRow: { display: 'flex', gap: 7, marginBottom: 14, flexWrap: 'wrap' },
  stepBtn: { flex: '1 1 21%', border: '1px solid #D5DEE6', background: '#F8FAFC', color: '#546E7A', borderRadius: 10, padding: '9px 4px', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' },
  stepOn: { flex: '1 1 21%', border: '1px solid #FB8C00', background: 'linear-gradient(180deg,#FFF8EF,#FFEFD6)', color: '#E65100', borderRadius: 10, padding: '9px 4px', fontSize: 12.5, fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 2px 8px rgba(251,140,0,0.18)' },
  /* 手机横屏 clean：步骤/主按钮入侧栏、画布内说明卡迁入侧栏并放大 */
  stepRowClean: { display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 5, marginBottom: 6 },
  stepBtnClean: { padding: '6px 3px', fontSize: 10.8, minHeight: 34, borderRadius: 9, flex: 'none', whiteSpace: 'normal', lineHeight: 1.25 },
  stepOnClean: { padding: '6px 3px', fontSize: 10.8, minHeight: 34, borderRadius: 9, flex: 'none', whiteSpace: 'normal', lineHeight: 1.25 },
  cleanStepTitle: { fontSize: 12.5, fontWeight: 800, color: '#E65100', lineHeight: 1.45, marginBottom: 3 },
  cleanChips: { display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 5 },
  cleanChip: { fontSize: 10.5, fontWeight: 700, color: '#546E7A', background: '#F1F5F9', border: '1px solid #DDE5ED', borderRadius: 999, padding: '1px 6px', whiteSpace: 'nowrap' },
  primaryClean: { marginTop: 6, padding: '8px 6px', fontSize: 11.5, lineHeight: 1.3, borderRadius: 10 },
  cleanNotes: { marginTop: 7, display: 'flex', flexDirection: 'column', gap: 6 },
  cleanCaption: { fontSize: 11.5, fontWeight: 700, color: '#C62828', lineHeight: 1.55, background: '#FFF8F6', border: '1px solid #FFE0D8', borderRadius: 8, padding: '5px 8px' },
  noteCard: { background: '#FFFFFF', border: '1px solid #E3EAF2', borderRadius: 9, padding: '6px 9px 7px', boxShadow: '0 1px 4px rgba(38,50,56,0.05)' },
  noteTitle: { fontSize: 11.8, fontWeight: 800, marginBottom: 3, lineHeight: 1.4 },
  noteLine: { fontSize: 12, lineHeight: 1.6, whiteSpace: 'normal', wordBreak: 'break-word' },
  section: { borderTop: '1px solid #EEF2F6', padding: '11px 0 7px' },
  sectionTitle: { display: 'flex', alignItems: 'center', gap: 7, fontSize: 13.8, fontWeight: 800, letterSpacing: 0.3, marginBottom: 6 },
  sectionBar: { width: 4, height: 14, borderRadius: 2, flex: '0 0 auto' },
  sectionBody: { fontSize: 13.5, lineHeight: 1.8, color: '#37474F', whiteSpace: 'pre-wrap' },
  ol: { margin: 0, paddingLeft: 20 },
  ul: { margin: 0, paddingLeft: 19 },
  liveCard: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, background: 'linear-gradient(180deg,#F8FBFF,#F1F6FB)', border: '1px solid #DFE9F3', borderRadius: 12, padding: '11px 13px', marginTop: 2, marginBottom: 4 },
  liveCardCompact: { gridTemplateColumns: 'repeat(3, 1fr)', padding: '7px 9px', gap: 6 },
  liveCardClean: { marginBottom: 0, padding: '6px 8px', gap: 5 },
  liveItemClean: { gap: 2, fontSize: 10 },
  liveItem: { display: 'flex', flexDirection: 'column', gap: 3, fontSize: 11.5, color: '#78909C', minWidth: 0 },
  railBtn: { border: '1px solid #CFD8DC', background: 'rgba(255,255,255,0.92)', color: '#546E7A', borderRadius: 999, padding: '5px 10px', fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 1px 4px rgba(38,50,56,0.08)' },
  railOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 700 },
  railGo: { border: '1px solid #FB8C00', background: 'rgba(255,243,224,0.95)', color: '#E65100', fontWeight: 700 },
  primary: { width: '100%', border: '1px solid #FB8C00', background: 'linear-gradient(180deg,#FFF8EC,#FFEFD6)', color: '#E65100', borderRadius: 11, padding: '12px 10px', fontSize: 14.5, fontWeight: 800, cursor: 'pointer', boxShadow: '0 2px 10px rgba(251,140,0,0.16)', lineHeight: 1.45 },
  busy: { opacity: 0.62, cursor: 'default' },
  footNote: { marginTop: 8, fontSize: 11, lineHeight: 1.6, color: '#90A4AE', textAlign: 'left' },
}