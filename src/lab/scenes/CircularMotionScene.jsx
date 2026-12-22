/**
 * CircularMotionScene.jsx — 圆周运动与向心力
 *
 * Tab1「📊 实验演示」对标抖音同知识点视频（四步）：
 *   ① 剪断细绳，小球往哪儿飞？光滑水平桌面俯视：小球做匀速圆周运动（m = 0.05 kg、r = 0.12 m、ω = 6 rad/s），
 *      v（绿，切线）⊥ F（红，指向圆心）；t = 1.4 s 剪断细绳 → 向心力消失，小球沿切线匀速直线飞出；
 *      揭晓 F = mω²r = mv²/r 与四条矢量关系。
 *   ② 只改角速度 ω：向心力演示器（人教版必修二 图 6.2-4），两球都是钢球 0.05 kg、都在 r = 0.06 m，
 *      皮带三档 ω_B = 3 → 6 → 12 rad/s → B 球 1 → 4 → 16 格（A 恒 4 格）→ F–ω² 图为过原点直线：F ∝ ω²。
 *   ③ 只改半径 r：同径 1:1（ω = 6 rad/s）、同质量钢球，左球在长槽换孔 0.06 → 0.12 → 0.18 m
 *      → A 球 4 → 8 → 12 格（B 恒 4 格）→ F–r 图为过原点直线：F ∝ r。
 *   ④ 只改质量 m：同径 1:1、r = 0.06 m，钢–钢 4 : 4 → 钢–铝 4 : 2 → 铝–钢 2 : 4 格 → F ∝ m；
 *      综合三组得 F = mω²r = mv²/r。
 * Tab2「🔧 自己动手」= NbCircularMotionLab（PhET/NB 亮色画布：4 件错序装配 + 参数 + 播放暂停回起点 + 三组记录闸门）。
 * 物理口径全部来自 circularMotionModel.js；画法来自 circularMotionRig.js；右侧六栏用 RichText（**加粗** 只给条件/数值/易错词）。
 */
import React, { useRef, useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import SceneShell from '../ui/SceneShell'
import RichText from '../ui/RichText'
import NbCircularMotionLab from './NbCircularMotionLab'
import {
  BALL_SHORT, R_LONG_LEVELS, R_SHORT,
  simulateCut, stateAtCut, simulateDemo, stateAtDemo, fmtCells, cellsRatio,
} from './circularMotionModel'
import {
  circularLayout, cmGeom, drawCMDarkRoom, drawCMApparatus, drawCMChart, drawCMArrow,
  rr, txt, FONT, MONO,
} from './circularMotionRig'
import { drawETag, drawEStatus } from './energyRig'

const COL = {
  blue: '#1565C0', red: '#C62828', orange: '#E65100', green: '#2E7D32', purple: '#6A1B9A',
  ink: '#263238', gray: '#78909C', teal: '#00897B', gold: '#FFD54F',
}
const PW = 300 // 右侧读数栏宽（与 circularMotionRig 默认一致）

/* ================================================================== */
/* 模型数据（模块级，rAF 内只读）                                       */
/* ================================================================== */
// ① 剪断细绳
const RUN1 = simulateCut()
const T0 = { GO: 0.5 }
T0.CUT = T0.GO + RUN1.tCut // 1.9
T0.FLY = T0.GO + RUN1.tFinish // 2.8
T0.FORM = T0.FLY + 0.35 // 3.15
T0.STEP = 0.35
T0.CONC = T0.FORM + 4 * T0.STEP + 1.35

/** 等时长片段排程：每段 = 前摇 pre + 演示 tFinish + 后停 post */
function layoutClips(defs, pre, post) {
  const out = []
  let acc = 0.3
  defs.forEach((c) => {
    const startT = acc + pre
    const endT = startT + c.run.tFinish
    out.push({ ...c, t0: acc, startT, endT, holdEnd: endT + post })
    acc = endT + post
  })
  return out
}

// ② 只改 ω（皮带三档：慢 3 → 同径 6 → 快 12 rad/s）
const C2 = layoutClips(
  ['right2', 'same', 'left2'].map((gear) => ({ gear, run: simulateDemo({ gear, mAKey: 'steel', mBKey: 'steel', rA: R_SHORT }) })),
  0.35, 0.4,
)
const T1 = { RESULT: C2[C2.length - 1].holdEnd + 0.25 }
T1.CONC = T1.RESULT + 1.9

// ③ 只改 r（长槽三孔 0.06 → 0.12 → 0.18 m）
const C3 = layoutClips(
  R_LONG_LEVELS.map((rA) => ({ rA, run: simulateDemo({ gear: 'same', mAKey: 'steel', mBKey: 'steel', rA }) })),
  0.35, 0.4,
)
const T2 = { RESULT: C3[C3.length - 1].holdEnd + 0.25 }
T2.CONC = T2.RESULT + 1.9

// ④ 只改 m（钢–钢 → 钢–铝 → 铝–钢）
const C4 = layoutClips(
  [['steel', 'steel'], ['steel', 'alu'], ['alu', 'steel']].map(([mAKey, mBKey]) => ({ mAKey, mBKey, run: simulateDemo({ gear: 'same', mAKey, mBKey, rA: R_SHORT }) })),
  0.35, 0.4,
)
const T3 = { RESULT: C4[C4.length - 1].holdEnd + 0.25 }
T3.CONC = T3.RESULT + 1.9

const DUR = [T0.CONC + 1.2, T1.CONC + 1.3, T2.CONC + 1.3, T3.CONC + 1.3]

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
  purpose: '用向心力演示器**控制变量**探究：向心力 F 与**角速度 ω、半径 r、质量 m** 的关系，得出 **F = mω²r = mv²/r**。',
  principle: '做匀速圆周运动的物体需要指向圆心的合力 —— **向心力**：F = mω²r = mv²/r（v = ωr）。\n读数链：挡板压力 F → 横臂杠杆 → 弹簧测力套筒下降 → 露出**红白等分格（0–16 格）**，格数多少反映 F 的大小。\n**皮带传动**：两塔轮边缘线速度相等 → ω 与塔轮半径成反比（左 2 : 右 1 → ω_B = 2ω_A）。\n控制变量：同质量同半径换档位（ω）→ 同质量同档位换长槽孔（r）→ 同半径同档位换球（m）。',
  apparatus: '①**向心力演示器**（天蓝铸铁底座 + 手摇柄 + 左右变速塔轮 2:1 / 1:1 / 1:2 + 皮带）\n②**长槽**（左，三孔 r = 0.06 / 0.12 / 0.18 m）+ **短槽**（右，r = 0.06 m）+ 横臂挡板\n③**弹簧测力套筒 + 标尺**（0–16 格红白等分格）\n④**钢球 50 g / 铝球 25 g**（同径，质量比 2 : 1）',
}

const STEPS = [
  { short: '① 剪断细绳' },
  { short: '② 只改 ω' },
  { short: '③ 只改 r' },
  { short: '④ 只改 m' },
]
const TOP_TITLE = [
  '① 剪断细绳，小球往哪儿飞？',
  '② 只改角速度 ω：ω_B = 3 → 6 → 12 rad/s，向心力怎么变？',
  '③ 只改半径 r：长槽 0.06 → 0.12 → 0.18 m，F_A 怎么变？',
  '④ 只改质量 m：钢球 50 g ↔ 铝球 25 g，格数怎么变？',
]
const RIGHT_TIP = [
  '力学 · 高中 · 圆周运动与向心力（增强）',
  '向心力演示器 · 皮带三档 · 钢球 · r = 0.06 m',
  '同径 1:1 · 同质量钢球 · 长槽三孔',
  '同径 1:1 · r = 0.06 m · 钢 / 铝互换',
]
const CHIPS = [
  ['m = 0.05 kg', 'r = 0.12 m', 'ω = 6 rad/s', 'v = 0.72 m/s'],
  ['ω_B：3 → 6 → 12 rad/s', '钢球 0.05 kg · r = 0.06 m', '皮带 1:2 / 1:1 / 2:1'],
  ['r_A：0.06 → 0.12 → 0.18 m', 'ω = 6 rad/s · 钢球 0.05 kg', '同径 1:1'],
  ['钢 0.05 kg / 铝 0.025 kg', 'ω = 6 rad/s · r = 0.06 m', '同径 1:1'],
]

const STEP_GUIDE = [
  [
    '光滑水平桌面：细绳拴住小球（m = **0.05 kg**、绳长 r = **0.12 m**），让它在桌面上做匀速圆周运动（ω = 6 rad/s）。',
    '看两个箭头：速度 v（绿）**沿切线**，向心力 F（红）**指向圆心** —— 两者始终垂直（v ⊥ F）。',
    't = 1.4 s **剪断细绳**：向心力消失，小球**沿切线方向匀速直线飞出**（不是沿半径飞、也不绕圈）。',
    '算一算：v = ωr = **0.72 m/s**，F = mω²r = mv²/r = **0.216 N**，a = ω²r = 4.32 m/s²。',
  ],
  [
    '控制变量：两球都是**钢球 50 g**、都在 **r = 0.06 m**（左长槽第一孔 = 右短槽），只改皮带档位。',
    '左（长槽）球 A 由手柄直接驱动，恒 ω_A = 6 rad/s → **A 始终 4 格**；右（短槽）球 B 由皮带带动：ω_B = 3 → 6 → 12 rad/s。',
    '转稳后读右标尺：B 球 **1 格 → 4 格 → 16 格**（F_B = 0.027 → 0.108 → 0.432 N）。',
    '看 F–ω² 图：三点落在**过原点的直线**上 → **F ∝ ω²**（ω 加倍，F 变 4 倍，不是 2 倍）。',
  ],
  [
    '控制变量：同径皮带 1:1（ω_A = ω_B = 6 rad/s）、两球都是**钢球 50 g**，只改左球在长槽上的孔位。',
    '右球（短槽）恒 r_B = 0.06 m → **B 始终 4 格**（作对照）；左球孔位 r_A = 0.06 → 0.12 → 0.18 m。',
    '转稳后读左标尺：A 球 **4 格 → 8 格 → 12 格**（F_A = 0.108 → 0.216 → 0.324 N）。',
    '看 F–r 图：三点落在**过原点的直线**上 → **F ∝ r**（同 ω 时 r 加倍，F 加倍）。',
  ],
  [
    '控制变量：同径皮带 1:1（ω = 6 rad/s）、r_A = r_B = **0.06 m**，只改两球质量。',
    '钢–钢：**4 : 4 格**（等质量 → 格数相等，说明实验可靠）；钢–铝：**4 : 2 格**；铝–钢：**2 : 4 格**。',
    '钢球 50 g 是铝球 25 g 的 2 倍 → 格数也是 2 倍：**F ∝ m**（0.108 N ↔ 0.054 N）。',
    '综合三组：F ∝ m、F ∝ r、F ∝ ω² → **F = mω²r = mv²/r**。',
  ],
]

const STEP_NOTES = [
  [
    '**向心力指向圆心、垂直于速度**：只改变速度方向，不改变速度大小（匀速圆周运动）。',
    '剪断细绳后向心力为 0 → 小球沿**切线方向**做匀速直线运动；不是沿半径飞出，也不是沿圆周继续转。',
    '向心力是按**效果**命名的合力，受力分析时不能凭空多画一个「向心力」；本实验中由绳的拉力（或挡板压力）提供。',
  ],
  [
    '**皮带传动**：两塔轮边缘线速度相等 → ω 与塔轮半径**成反比**；左塔轮（手柄）恒 ω_A = 6 rad/s，右塔轮 ω_B 由皮带档位决定。',
    '**ω 加倍，F 变 4 倍**（F ∝ ω²）—— 不能凭感觉说“转得快一点力就大一点”。',
    '读数只在**转稳（匀速）**时读；标尺 0–16 格，按整格读（半格记 0.5）；1 格 = 0.027 N 为模型示意标定。',
  ],
  [
    '**只改 r**：其余条件（质量、ω、皮带档位）必须完全不变，否则不能把格数变化归因于 r。',
    '右球是**对照**（r_B = 0.06 m 不变，恒 4 格）：可排除“转速不稳 / 读数误差”的干扰。',
    '同 ω 时 r 大 → 线速度 v = ωr 也大：由 F = mv²/r 看是“v 大 2 倍（平方 4 倍）、r 大 2 倍”，结果 F ∝ r。',
  ],
  [
    '**只改 m**：同径 1:1、r 相同，钢 / 铝互换后 A : B 格数比由 1 : 1 → 2 : 1 → 1 : 2。',
    '“钢–铝”与“铝–钢”都要测：位置对调后比值正好反过来（4 : 2 ↔ 2 : 4），说明不是仪器偏袒某一侧。',
    '向心力是**效果力**：受力分析只画重力、支持力、绳拉力 / 挡板压力等实际力，不额外多画一个向心力。',
  ],
]

const CONCLUSION = [
  '向心力**指向圆心、垂直于速度**：只改变速度方向；剪断细绳向心力消失，小球**沿切线匀速直线飞出**。',
  '只改 ω：ω 加倍，F 变 **4 倍**（B 球 1 : 4 : 16 格）→ **F ∝ ω²**。',
  '只改 r：r 加倍，F 加倍（A 球 1 : 2 : 3 格）→ **F ∝ r**。',
  '只改 m：质量加倍，F 加倍（2 : 1 格）→ **F ∝ m**；综合得 **F = mω²r = mv²/r**（v = ωr），即向心力公式。',
]

const HANDS_ON = {
  goal: '自己动手：用向心力演示器做三组控制变量 —— ① 只改 ω（三档皮带）② 只改 r（长槽三孔）③ 只改 m（钢 / 铝球）；先按顺序装 4 件器材 → 调参数 → 「▶ 演示」→ 读 4 张读数卡 → 「📌 记录数据」；三组都达标 → 「✓ 得出结论」。',
  apparatus: [
    '向心力演示器：天蓝铸铁底座 + 手摇柄 + 左右三层变速塔轮（皮带 2:1 / 1:1 / 1:2）',
    '长槽（左，三孔 0.06 / 0.12 / 0.18 m）+ 短槽（右，0.06 m）+ 横臂挡板 + 弹簧测力套筒',
    '标尺：红白等分格 0–16 格（模型标定 1 格 = 0.027 N）',
    '小球：钢球 50 g / 铝球 25 g（同径，质量比 2 : 1）',
    '读数卡（与画布同源）：F_A、F_B、标尺格数 A : B、向心力之比；记录表与结论闸门',
  ],
  steps: [
    '按顺序装 4 件：① 向心力演示器主机 → ② 变速塔轮 + 皮带 → ③ 长槽/短槽 + 标尺套筒 → ④ 小球（点错顺序会提示）。',
    '调参数：皮带档位（左塔轮 : 右塔轮 = 2:1 / 1:1 / 1:2 → ω_B = 12 / 6 / 3 rad/s）、左球孔位 r_A（0.06 / 0.12 / 0.18 m）、左球 / 右球质量（钢 50 g / 铝 25 g）。',
    '点「▶ 演示」（可 ⏸ 暂停 / ▶ 继续 / ↺ 回起点）：手柄起转 0.6 s → 转稳 1.0 s，看两侧标尺红白格露出、两球沿轨道环绕。',
    '读 4 张读数卡（与画布同源：F_A、F_B、格数 A : B、F_A : F_B）→ 停稳后点「📌 记录数据」（同参数去重）。',
    '三组都达标后点「✓ 得出结论」：ω 组 3 档 + r 组 3 孔 + m 组 2 组（钢–铝、铝–钢）；缺哪组会提示。',
  ],
  note: '口径：人教版必修二 图 6.2-4 向心力演示器。左（长槽）球 A 由手柄直接驱动，ω_A 恒 6 rad/s；右（短槽）球 B 与左塔轮皮带相连（线速度相等 → ω_B = ω_A × 左塔轮半径 / 右塔轮半径），皮带档位 2:1 / 1:1 / 1:2 → ω_B = 12 / 6 / 3 rad/s。短槽固定 r_B = 0.06 m，长槽三孔 r_A ∈ {0.06, 0.12, 0.18} m；钢球 0.05 kg / 铝球 0.025 kg。F = mω²r = mv²/r，v = ωr。标尺 0–16 格（模型标定 1 格 = 0.027 N），默认 4 格 = 0.108 N。演示 1.6 s = 起转 0.6 s + 稳定 1.0 s（1× 真实时间）。三组控制变量（ω 组 3 档 / r 组 3 孔 / m 组 2 组）全部达标才能得出结论；同参数不重复记录。',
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
  if (cx + 16 + tw2 <= L.right - 14 && cx + 10 < cmGeom(L, { panelW: PW }).panelX) {
    txt(ctx, tip, L.right - 14, L.top + 22, { color: '#B0BEC5', fs: 9.4, weight: 700, align: 'right' })
  }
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
  const lh = 13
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
    txt(ctx, ln, x + 11, y + 26 + i * lh, { color: i === lines.length - 1 ? '#1B5E20' : '#2E7D32', fs: 8.8, weight: 800, font: MONO })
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

const VEC_ELEMS = [
  ['v（绿）', '沿切线'],
  ['F（红）', '指向圆心'],
  ['v ⊥ F', '只改方向'],
  ['剪断细绳', '沿切线飞出'],
]
function drawVecCard(ctx, x, y, w, nShow) {
  const rowH = 25
  const h = 20 + 2 * rowH + 4
  rr(ctx, x, y, w, h, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, '📌 矢量关系（速度 vs 向心力）', x + 11, y + 14, { color: '#263238', fs: 9.8, weight: 900 })
  VEC_ELEMS.forEach((s, i) => {
    const col = i % 2
    const row = Math.floor(i / 2)
    const on = i < nShow
    const pw = (w - 14) / 2 - 3
    const px = x + 7 + col * ((w - 14) / 2)
    const py = y + 21 + row * rowH
    rr(ctx, px, py, pw, rowH - 4, 7)
    ctx.fillStyle = on ? 'rgba(237,231,246,0.95)' : '#F4F6F8'; ctx.fill()
    ctx.strokeStyle = on ? '#B39DDB' : '#E0E7EE'; ctx.lineWidth = 0.9; ctx.stroke()
    txt(ctx, s[0], px + 8, py + (rowH - 4) / 2, { color: on ? '#4A148C' : '#B0BEC5', fs: 8.8, weight: 900 })
    txt(ctx, s[1], px + pw - 7, py + (rowH - 4) / 2, { color: on ? '#4A148C' : '#B0BEC5', fs: 8.0, weight: 800, align: 'right' })
  })
  return h
}

/** 俯视小球（暗场） */
function drawTopBall(ctx, x, y, glow = false) {
  const r = 7.4
  if (glow) {
    ctx.save()
    const gg = ctx.createRadialGradient(x, y, 2, x, y, 18)
    gg.addColorStop(0, 'rgba(255,213,79,0.5)'); gg.addColorStop(1, 'rgba(255,213,79,0)')
    ctx.fillStyle = gg
    ctx.beginPath(); ctx.arc(x, y, 18, 0, Math.PI * 2); ctx.fill()
    ctx.restore()
  }
  ctx.save()
  ctx.beginPath(); ctx.arc(x, y, r + 2, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255,255,255,0.88)'; ctx.fill()
  ctx.strokeStyle = '#2F7FE0'; ctx.lineWidth = 1.5; ctx.stroke()
  const g = ctx.createRadialGradient(x - 2.4, y - 2.6, 0.6, x, y, r)
  g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.35, '#CFD8DC'); g.addColorStop(0.8, '#78909C'); g.addColorStop(1, '#37474F')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
}

/* ================================================================== */
/* 第 ① 步：剪断细绳，小球往哪儿飞？                                    */
/* ================================================================== */
const PPM1 = 360 // px / m（俯视图）
function drawStep0(ctx, L, t) {
  const G = cmGeom(L, { panelW: PW })
  drawCMDarkRoom(ctx, L)
  const started = t >= T0.GO
  const tSim = started ? Math.min(t - T0.GO, RUN1.tFinish) : 0
  const st = stateAtCut(RUN1, tSim)
  const cut = started && t >= T0.CUT
  const flying = cut && tSim >= RUN1.tCut

  // 桌面（俯视图板）
  const tx = G.x0 + 2
  const tw = G.stageRight - G.x0 - 4
  const ty = L.top + 84
  const th = L.bottom - 52 - ty
  rr(ctx, tx, ty, tw, th, 12)
  ctx.fillStyle = 'rgba(60,70,80,0.92)'; ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1; ctx.stroke()
  txt(ctx, '俯视 · 光滑水平桌面', tx + 12, ty + 17, { color: '#90A4AE', fs: 8.6, weight: 800 })

  const ox = (tx + tx + tw) / 2 - 16
  const oy = ty + th - 56
  const R = RUN1.r * PPM1 // 43.2
  const bx = ox + st.x * PPM1
  const by = oy - st.y * PPM1

  // 圆周轨道（虚线）
  ctx.save()
  ctx.setLineDash([4, 4])
  ctx.strokeStyle = 'rgba(255,255,255,0.24)'; ctx.lineWidth = 1.2
  ctx.beginPath(); ctx.arc(ox, oy, R, 0, Math.PI * 2); ctx.stroke()
  ctx.restore()

  // 飞出轨迹（虚线）
  if (flying) {
    ctx.save()
    ctx.setLineDash([6, 4])
    ctx.strokeStyle = 'rgba(102,187,106,0.85)'; ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(ox + R, oy); ctx.lineTo(bx, by); ctx.stroke()
    ctx.restore()
  }

  // 细绳（剪断前）
  if (!flying) {
    ctx.save()
    ctx.strokeStyle = '#E6CFA8'; ctx.lineWidth = 1.8; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(bx, by); ctx.stroke()
    // 圆心
    ctx.fillStyle = '#ECEFF1'
    ctx.beginPath(); ctx.arc(ox, oy, 3.2, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = '#263238'; ctx.lineWidth = 1; ctx.stroke()
    ctx.restore()
    txt(ctx, 'O', ox - 9, oy - 8, { color: '#ECEFF1', fs: 9, weight: 900, align: 'center' })
    // 半径标注（绳中点）
    txt(ctx, `r = ${RUN1.r.toFixed(2)} m`, (ox + bx) / 2, (oy + by) / 2 - 10, { color: '#FFCC80', fs: 8.2, weight: 800, align: 'center', font: MONO })
  }

  // 小球
  drawTopBall(ctx, bx, by, cut && t - T0.CUT < 0.3)

  if (started) {
    // 速度 v（绿，沿切线）
    const vx = st.vx
    const vy = st.vy
    const vm = Math.hypot(vx, vy) || 1
    const vLen = 30
    const ex = bx + (vx / vm) * vLen
    const ey = by - (vy / vm) * vLen
    drawCMArrow(ctx, bx, by, ex, ey, '#66BB6A', 2.6, 8)
    txt(ctx, 'v', ex + 7, ey - 8, { color: '#A5D6A7', fs: 10, weight: 900, align: 'center', font: MONO })
    // 向心力 F（红，指向圆心）
    if (st.F > 1e-6) {
      const dx = ox - bx
      const dy = oy - by
      const dm = Math.hypot(dx, dy) || 1
      const fLen = 26
      const fx = bx + (dx / dm) * fLen
      const fy = by + (dy / dm) * fLen
      drawCMArrow(ctx, bx, by, fx, fy, '#FF5252', 2.6, 8)
      txt(ctx, 'F', bx - (dx / dm) * 15 + (dy / dm) * 10, by - (dy / dm) * 15 - 10 + 12, { color: '#FF8A80', fs: 10, weight: 900, align: 'center', font: MONO })
    }
  }

  // 剪断提示
  if (cut && t - T0.CUT < 0.42) {
    txt(ctx, '✂ 剪断细绳！', ox + R + 12, oy + 22, { color: COL.gold, fs: 11.2, weight: 900 })
  }
  if (flying) {
    txt(ctx, 'F = 0 → 沿切线匀速直线飞出', tx + 12, ty + 36, { color: '#A5D6A7', fs: 9.2, weight: 800 })
  }

  // 顶部标签
  let tag
  if (!started) tag = '细绳拴住小球做匀速圆周运动：剪断细绳，小球会往哪儿飞？'
  else if (!cut) tag = '匀速圆周运动：v（绿）沿切线、F（红）指向圆心 —— v ⊥ F'
  else if (t < T0.FLY) tag = '✂ 向心力消失（F = 0）→ 小球沿切线方向匀速直线飞出'
  else if (t < T0.FORM) tag = '✓ 沿切线飞出（不是沿半径飞、也不绕圈）'
  else tag = `✓ v = ωr = ${RUN1.v.toFixed(2)} m/s · F = mω²r = ${RUN1.F.toFixed(3)} N`
  drawETag(ctx, G.x0 + 2, L.top + 62, tag, { bg: 'rgba(255,248,231,0.95)', fs: 8.8 })

  // 右侧栏
  let y = L.top + 62
  let act = 0
  if (started) act = 1
  if (cut) act = 2
  if (t >= T0.FORM) act = 3
  y += drawStepsCard(ctx, G.panelX, y, PW, '🎬 演示步骤', [
    '① 光滑桌面：绳拴小球做匀速圆周运动（r = 0.12 m）',
    '② 看箭头：v（绿）沿切线、F（红）指向圆心（v ⊥ F）',
    '③ t = 1.4 s 剪断细绳：向心力消失',
    '④ 小球沿切线匀速直线飞出 → F = mω²r',
  ], act) + 8
  y += drawFormulaCard(ctx, G.panelX, y, PW, {
    title: '🧮 F = mω²r = mv²/r',
    lines: [
      `v = ωr = ${RUN1.v.toFixed(2)} m/s`,
      `F = mω²r = ${RUN1.F.toFixed(3)} N`,
      `a = ω²r = ${RUN1.a.toFixed(2)} m/s²（v ⊥ F）`,
    ],
    on: t >= T0.FORM,
    hint: '剪断细绳、小球飞出后揭晓…',
  }) + 8
  const nShow = t < T0.FORM ? 0 : Math.min(4, Math.floor((t - T0.FORM) / T0.STEP) + 1)
  drawVecCard(ctx, G.panelX, y, PW, nShow)

  // 状态条
  let msg
  let tone = 'info'
  if (!started) msg = '细绳拴住的小球在光滑水平桌面上做匀速圆周运动：剪断细绳，它会往哪儿飞？'
  else if (!cut) msg = '匀速圆周运动：速度 v（绿）沿切线、向心力 F（红）指向圆心 —— 二者始终垂直（只改变方向，不改变大小）'
  else if (t < T0.FLY) msg = '✂ 剪断细绳：向心力消失（F = 0）→ 小球沿切线方向做匀速直线运动飞出！（不是沿半径飞，也不绕圈）'
  else if (t < T0.FORM) msg = '小球沿切线飞出：F = 0 时物体保持原来的速度做匀速直线运动 ✓'
  else if (t < T0.CONC) msg = `算一算：v = ωr = ${RUN1.v.toFixed(2)} m/s；F = mω²r = mv²/r = ${RUN1.F.toFixed(3)} N；a = ω²r = ${RUN1.a.toFixed(2)} m/s²`
  else msg = '结论：向心力指向圆心、垂直于速度 → 只改变速度方向，不改变速度大小 ✓'
  if (cut) tone = 'ok'
  if (t >= T0.FORM) tone = 'ok'
  drawEStatus(ctx, L, msg, tone)
}

/* ================================================================== */
/* 第 ② 步：只改角速度 ω（向心力演示器 · 皮带三档：3 → 6 → 12 rad/s）     */
/* ================================================================== */
function drawStep1(ctx, L, t) {
  const G = cmGeom(L, { panelW: PW })
  let idx = 0
  for (let i = 0; i < C2.length; i += 1) if (t >= C2[i].t0) idx = i
  const c = C2[idx]
  const tSim = Math.max(0, Math.min(t - c.startT, c.run.tFinish))
  const st = stateAtDemo(c.run, tSim)
  const doneClip = t >= c.endT
  drawCMDarkRoom(ctx, L)
  drawCMApparatus(ctx, G, {
    theme: 'dark', gear: c.run.gear, mAKey: c.run.mAKey, mBKey: c.run.mBKey, rA: c.run.rA,
    angA: st.angA, angB: st.angB, cellsA: st.cellsA, cellsB: st.cellsB, showForce: true,
  })

  let tag
  if (t < c.startT) tag = `皮带 ${c.run.gearShort}（ω_B = ${c.run.omegaB} rad/s）：先预测 B 球露几格？`
  else if (!doneClip) tag = `皮带 ${c.run.gearShort}（ω_B = ${c.run.omegaB} rad/s）：手柄起转 → 转稳…`
  else tag = `✓ 皮带 ${c.run.gearShort}（ω_B = ${c.run.omegaB} rad/s）：A 4 格 : B ${fmtCells(c.run.cellsB)} 格`
  drawETag(ctx, G.x0 + 2, L.top + 62, tag, { bg: 'rgba(255,248,231,0.95)', fs: 8.8 })

  const reveals = C2.map((x) => t >= x.endT)
  let y = L.top + 62
  let act = 0
  if (t >= C2[0].startT) act = 1
  if (t >= C2[C2.length - 1].endT) act = 2
  if (t >= T1.RESULT) act = 3
  y += drawStepsCard(ctx, G.panelX, y, PW, '🎬 演示步骤', [
    '① 同质量同半径：钢球 0.05 kg、r_A = r_B = 0.06 m',
    '② 换皮带档位：ω_B = 3 → 6 → 12 rad/s（只看右侧 B 球）',
    '③ 转稳读右标尺：B 球 1 → 4 → 16 格（A 恒 4 格）',
    '④ F–ω² 图：过原点直线 → F ∝ ω²',
  ], act) + 8

  const rowCols = ['#2F7FE0', '#E65100', '#E0483E']
  const rows = C2.map((x, i) => ({
    col: rowCols[i],
    done: reveals[i],
    title: `皮带 ${x.run.gearShort} → ω_B = ${x.run.omegaB} rad/s`,
    right: `B：${fmtCells(x.run.cellsB)} 格`,
    line: `A 4 格 : B ${fmtCells(x.run.cellsB)} 格 · F_B = ${x.run.FB.toFixed(3)} N`,
    hint: '先预测：ω_B 翻倍，F_B 变几倍？',
  }))
  y += drawClipRows(ctx, G.panelX, y, PW, {
    title: '🎚 只改角速度 ω（皮带三档）',
    sub: '钢球 0.05 kg · r_A = r_B = 0.06 m · 只改皮带档位（控制变量）',
    rows,
  }) + 8

  const showSub = t >= T1.RESULT
  drawCMChart(ctx, G.panelX, y, PW, 108, {
    title: '📈 F_B – ω_B² 图',
    sub: showSub ? '过原点的直线 → F ∝ ω²' : '',
    xLabel: 'ω_B² (rad/s)²', yLabel: 'F_B（格）',
    pts: C2.map((x, i) => ({ x: x.run.omegaB * x.run.omegaB, y: x.run.cellsB, shown: reveals[i], label: `${fmtCells(x.run.cellsB)} 格`, color: '#FF8A65' })),
    xMax: 160, yMax: 20,
    xTicks: [{ v: 0, t: '0' }, { v: 80, t: '80' }],
    yTicks: [{ v: 0, t: '0' }, { v: 10, t: '10' }, { v: 20, t: '20' }],
    dark: true,
  })

  let msg
  let tone = 'info'
  if (t >= T1.CONC) { msg = '结论：只改角速度 ω，ω 加倍 F 变 4 倍（B 球 1 : 4 : 16 格）→ F ∝ ω² ✓'; tone = 'ok' }
  else if (t >= T1.RESULT) { msg = '看 F–ω² 图：三点 (9, 1)、(36, 4)、(144, 16) 落在过原点的直线上 → ω 加倍，F 变 4 倍（F ∝ ω²）'; tone = 'ok' }
  else if (t >= C2[0].t0) {
    if (t < c.startT) { msg = `只改皮带档位：皮带 ${c.run.gearShort} → ω_B = ${c.run.omegaB} rad/s（质量、半径都不变，控制变量）`; tone = 'info' }
    else if (!doneClip) { msg = `ω_B = ${c.run.omegaB} rad/s：手柄起转 → 转稳，右侧标尺红白格逐渐露出…`; tone = 'info' }
    else { msg = `皮带 ${c.run.gearShort}（ω_B = ${c.run.omegaB} rad/s）：A 4 格 : B ${fmtCells(c.run.cellsB)} 格（F_B = ${c.run.FB.toFixed(3)} N）✓`; tone = 'ok' }
  } else { msg = '只改一个量：右（短槽）球 B 的角速度 ω_B（皮带档位 1:2 → 1:1 → 2:1）；两球都是钢球、都在 r = 0.06 m'; tone = 'info' }
  drawEStatus(ctx, L, msg, tone)
}

/* ================================================================== */
/* 第 ③ 步：只改半径 r（长槽三孔 0.06 → 0.12 → 0.18 m）                  */
/* ================================================================== */
function drawStep2(ctx, L, t) {
  const G = cmGeom(L, { panelW: PW })
  let idx = 0
  for (let i = 0; i < C3.length; i += 1) if (t >= C3[i].t0) idx = i
  const c = C3[idx]
  const tSim = Math.max(0, Math.min(t - c.startT, c.run.tFinish))
  const st = stateAtDemo(c.run, tSim)
  const doneClip = t >= c.endT
  drawCMDarkRoom(ctx, L)
  drawCMApparatus(ctx, G, {
    theme: 'dark', gear: c.run.gear, mAKey: c.run.mAKey, mBKey: c.run.mBKey, rA: c.run.rA,
    angA: st.angA, angB: st.angB, cellsA: st.cellsA, cellsB: st.cellsB, showForce: true,
  })

  let tag
  if (t < c.startT) tag = `长槽孔位 r_A = ${c.run.rA.toFixed(2)} m：A 球会露几格？`
  else if (!doneClip) tag = `r_A = ${c.run.rA.toFixed(2)} m：起转 → 转稳，左侧标尺露出…`
  else tag = `✓ r_A = ${c.run.rA.toFixed(2)} m：A ${fmtCells(c.run.cellsA)} 格 : B 4 格`
  drawETag(ctx, G.x0 + 2, L.top + 62, tag, { bg: 'rgba(255,248,231,0.95)', fs: 8.8 })

  const reveals = C3.map((x) => t >= x.endT)
  let y = L.top + 62
  let act = 0
  if (t >= C3[0].startT) act = 1
  if (t >= C3[C3.length - 1].endT) act = 2
  if (t >= T2.RESULT) act = 3
  y += drawStepsCard(ctx, G.panelX, y, PW, '🎬 演示步骤', [
    '① 同径 1:1、同质量钢球：ω = 6 rad/s（两球角速度相同）',
    '② 左球换孔：r_A = 0.06 → 0.12 → 0.18 m（右球固定 0.06 m）',
    '③ 转稳读左标尺：A 球 4 → 8 → 12 格（B 恒 4 格）',
    '④ F–r 图：过原点直线 → F ∝ r',
  ], act) + 8

  const rowCols = ['#2F7FE0', '#E65100', '#E0483E']
  const rows = C3.map((x, i) => ({
    col: rowCols[i],
    done: reveals[i],
    title: `长槽孔位 r_A = ${x.run.rA.toFixed(2)} m`,
    right: `A：${fmtCells(x.run.cellsA)} 格`,
    line: `A ${fmtCells(x.run.cellsA)} 格 : B 4 格 · F_A = ${x.run.FA.toFixed(3)} N`,
    hint: '先预测：r 加倍，F_A 变几倍？',
  }))
  y += drawClipRows(ctx, G.panelX, y, PW, {
    title: '🎚 只改半径 r（长槽三孔）',
    sub: '同径 1:1（ω = 6 rad/s）· 钢球 0.05 kg · 只改左球孔位（控制变量）',
    rows,
  }) + 8

  const showSub = t >= T2.RESULT
  drawCMChart(ctx, G.panelX, y, PW, 108, {
    title: '📈 F_A – r 图',
    sub: showSub ? '过原点的直线 → F ∝ r' : '',
    xLabel: 'r (m)', yLabel: 'F_A（格）',
    pts: C3.map((x, i) => ({ x: x.run.rA, y: x.run.cellsA, shown: reveals[i], label: `${fmtCells(x.run.cellsA)} 格`, color: '#FF8A65' })),
    xMax: 0.2, yMax: 16,
    xTicks: [{ v: 0.06, t: '0.06' }, { v: 0.12, t: '0.12' }],
    yTicks: [{ v: 0, t: '0' }, { v: 8, t: '8' }, { v: 16, t: '16' }],
    dark: true,
  })

  let msg
  let tone = 'info'
  if (t >= T2.CONC) { msg = '结论：只改半径 r，r 加倍 F 也加倍（A 球 1 : 2 : 3 格）→ F ∝ r ✓'; tone = 'ok' }
  else if (t >= T2.RESULT) { msg = '看 F–r 图：三点 (0.06, 4)、(0.12, 8)、(0.18, 12) 落在过原点的直线上 → F ∝ r（B 球恒 4 格作对照）'; tone = 'ok' }
  else if (t >= C3[0].t0) {
    if (t < c.startT) { msg = `只改左球孔位：r_A = ${c.run.rA.toFixed(2)} m（同径 1:1、同质量钢球，控制变量）`; tone = 'info' }
    else if (!doneClip) { msg = `r_A = ${c.run.rA.toFixed(2)} m：起转 → 转稳，左侧标尺红白格逐渐露出…`; tone = 'info' }
    else { msg = `r_A = ${c.run.rA.toFixed(2)} m：A ${fmtCells(c.run.cellsA)} 格 : B 4 格（F_A = ${c.run.FA.toFixed(3)} N）✓`; tone = 'ok' }
  } else { msg = '只改一个量：左球在长槽上的孔位 r_A（0.06 → 0.12 → 0.18 m）；同径 1:1、两球都是钢球'; tone = 'info' }
  drawEStatus(ctx, L, msg, tone)
}

/* ================================================================== */
/* 第 ④ 步：只改质量 m（钢–钢 → 钢–铝 → 铝–钢）+ 综合结论                */
/* ================================================================== */
function drawFinalCard(ctx, x, y, w, on) {
  const lines = [
    'F ∝ ω²（1:4:16 格）· F ∝ r（1:2:3 格）· F ∝ m（2:1 格）',
    'F = mω²r = mv²/r（v = ωr）',
    '向心力 ⊥ 速度：只改方向 · 效果力，受力分析不多画',
  ]
  const lh = 13.4
  const h = 20 + lines.length * lh + 10
  rr(ctx, x, y, w, h, 11)
  ctx.fillStyle = on ? 'rgba(232,245,233,0.97)' : 'rgba(255,255,255,0.55)'; ctx.fill()
  ctx.strokeStyle = on ? '#66BB6A' : '#DDE5ED'; ctx.lineWidth = on ? 1.5 : 1; ctx.stroke()
  txt(ctx, '✓ 综合三组控制变量 → F = mω²r = mv²/r', x + 11, y + 14, { color: on ? '#1B5E20' : '#90A4AE', fs: 9.8, weight: 900 })
  if (!on) {
    txt(ctx, '把三组数据合起来，看看 F 由什么决定…', x + w / 2, y + h / 2 + 9, { color: '#B0BEC5', fs: 9, weight: 700, align: 'center' })
    return h
  }
  lines.forEach((ln, i) => {
    txt(ctx, ln, x + 11, y + 27 + i * lh, { color: i < 2 ? '#1B5E20' : '#2E7D32', fs: i === 0 ? 8.0 : 8.7, weight: 800, font: i === 0 ? FONT : MONO })
  })
  return h
}

function drawStep3(ctx, L, t) {
  const G = cmGeom(L, { panelW: PW })
  let idx = 0
  for (let i = 0; i < C4.length; i += 1) if (t >= C4[i].t0) idx = i
  const c = C4[idx]
  const tSim = Math.max(0, Math.min(t - c.startT, c.run.tFinish))
  const st = stateAtDemo(c.run, tSim)
  const doneClip = t >= c.endT
  drawCMDarkRoom(ctx, L)
  drawCMApparatus(ctx, G, {
    theme: 'dark', gear: c.run.gear, mAKey: c.run.mAKey, mBKey: c.run.mBKey, rA: c.run.rA,
    angA: st.angA, angB: st.angB, cellsA: st.cellsA, cellsB: st.cellsB, showForce: true,
  })

  const nm = (k) => `${BALL_SHORT[k]}球`
  let tag
  if (t < c.startT) tag = `左 ${nm(c.run.mAKey)} · 右 ${nm(c.run.mBKey)}：格数比是多少？`
  else if (!doneClip) tag = `左 ${nm(c.run.mAKey)} · 右 ${nm(c.run.mBKey)}：起转 → 转稳，看两侧标尺…`
  else tag = `✓ 左 ${nm(c.run.mAKey)} · 右 ${nm(c.run.mBKey)}：A ${fmtCells(c.run.cellsA)} 格 : B ${fmtCells(c.run.cellsB)} 格`
  drawETag(ctx, G.x0 + 2, L.top + 62, tag, { bg: 'rgba(255,248,231,0.95)', fs: 8.8 })

  const reveals = C4.map((x) => t >= x.endT)
  let y = L.top + 62
  let act = 0
  if (t >= C4[0].startT) act = 1
  if (t >= C4[C4.length - 1].endT) act = 2
  if (t >= T3.RESULT) act = 3
  y += drawStepsCard(ctx, G.panelX, y, PW, '🎬 演示步骤', [
    '① 同径 1:1、r_A = r_B = 0.06 m（ω = 6 rad/s）',
    '② 只换小球：钢–钢 → 钢–铝 → 铝–钢',
    '③ 读格数：4 : 4 → 4 : 2 → 2 : 4（即 2 : 1）',
    '④ 综合三组：F = mω²r = mv²/r',
  ], act) + 8

  const rowCols = ['#2F7FE0', '#6A1B9A', '#00897B']
  const rows = C4.map((x, i) => ({
    col: rowCols[i],
    done: reveals[i],
    title: `左 ${nm(x.run.mAKey)} · 右 ${nm(x.run.mBKey)}`,
    right: `${fmtCells(x.run.cellsA)} : ${fmtCells(x.run.cellsB)} 格`,
    line: `F_A = ${x.run.FA.toFixed(3)} N · F_B = ${x.run.FB.toFixed(3)} N`,
    hint: '先预测：质量翻倍，格数怎么变？',
  }))
  y += drawClipRows(ctx, G.panelX, y, PW, {
    title: '🎚 只改质量 m（钢球 50 g / 铝球 25 g）',
    sub: '同径 1:1（ω = 6 rad/s）· r_A = r_B = 0.06 m · 只改小球（控制变量）',
    rows,
  }) + 8

  drawFinalCard(ctx, G.panelX, y, PW, t >= T3.RESULT)

  let msg
  let tone = 'info'
  if (t >= T3.CONC) { msg = '结论：三组控制变量合起来 —— F ∝ m、F ∝ r、F ∝ ω² → F = mω²r = mv²/r（v = ωr）✓'; tone = 'ok' }
  else if (t >= T3.RESULT) { msg = '质量加倍，格数加倍（4 : 2 ↔ 2 : 4）；综合三组：F ∝ m、F ∝ r、F ∝ ω² → F = mω²r = mv²/r'; tone = 'ok' }
  else if (t >= C4[0].t0) {
    if (t < c.startT) { msg = `只改小球：左 ${nm(c.run.mAKey)} · 右 ${nm(c.run.mBKey)}（同径 1:1、r 都是 0.06 m，控制变量）`; tone = 'info' }
    else if (!doneClip) { msg = `左 ${nm(c.run.mAKey)} · 右 ${nm(c.run.mBKey)}：起转 → 转稳，看两侧标尺露出的格数…`; tone = 'info' }
    else { msg = `左 ${nm(c.run.mAKey)} · 右 ${nm(c.run.mBKey)}：A ${fmtCells(c.run.cellsA)} 格 : B ${fmtCells(c.run.cellsB)} 格（F_A = ${c.run.FA.toFixed(3)} N、F_B = ${c.run.FB.toFixed(3)} N）✓`; tone = 'ok' }
  } else { msg = '只改一个量：两球的质量 m（钢球 50 g / 铝球 25 g）；同径 1:1、r_A = r_B = 0.06 m'; tone = 'info' }
  drawEStatus(ctx, L, msg, tone)
}

/* ---------------- 总调度 ---------------- */
function drawScene(ctx, L, step, t) {
  if (step === 0) drawStep0(ctx, L, t)
  else if (step === 1) drawStep1(ctx, L, t)
  else if (step === 2) drawStep2(ctx, L, t)
  else drawStep3(ctx, L, t)
  drawTopBar(ctx, L, TOP_TITLE[step], CHIPS[step], RIGHT_TIP[step])
}

/* ================================================================== */
/* React 组件                                                          */
/* ================================================================== */
export default function CircularMotionScene() {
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
        const L = circularLayout(w, h)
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
    '▶ 演示：剪断细绳，小球往哪儿飞？',
    '▶ 演示：只改 ω（皮带三档 3 → 6 → 12 rad/s）',
    '▶ 演示：只改 r（长槽三孔 0.06 → 0.18 m）',
    '▶ 演示：只改 m（钢 / 铝球互换）→ 得出公式',
  ]
  const PRIMARY_RUN = [
    '正在演示：匀速圆周运动 → 剪断细绳 → 沿切线飞出…',
    '正在演示：只改 ω 三连发（1× 真实时间）…',
    '正在演示：只改 r 三连发（1× 真实时间）…',
    '正在演示：只改 m 三连发（1× 真实时间）…',
  ]
  const primaryLabel = !s.run ? PRIMARY_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]

  // 侧栏 live 卡（3 项；多段连发步骤取已揭晓的最后一个，不提前剧透）
  let liveItems
  if (step === 0) {
    const started = t >= T0.GO
    const cut = t >= T0.CUT
    const nShow = t < T0.FORM ? 0 : Math.min(4, Math.floor((t - T0.FORM) / T0.STEP) + 1)
    liveItems = [
      ['状态', !started ? '待播放' : !cut ? '匀速圆周运动（v ⊥ F）' : '✂ 沿切线飞出', cut ? COL.orange : COL.gray],
      ['v / F', started ? (cut ? 'v 0.72 m/s · F 0' : 'v 0.72 m/s · F 0.216 N') : '—', started ? COL.blue : COL.gray],
      ['公式', nShow > 0 ? 'F = mω²r = mv²/r' : '—', nShow > 0 ? COL.purple : COL.gray],
    ]
  } else if (step === 1) {
    const rev = C2.filter((x) => t >= x.endT).length
    const cur = C2[Math.max(0, Math.min(rev, C2.length) - 1)]
    liveItems = [
      ['已演示', rev > 0 ? `已揭晓 ${rev} / ${C2.length} 档` : '准备中…', rev >= C2.length ? COL.green : COL.orange],
      ['B 球格数', rev > 0 ? `${fmtCells(cur.run.cellsB)} 格（ω_B = ${cur.run.omegaB} rad/s）` : '—', rev > 0 ? COL.blue : COL.gray],
      ['规律', rev >= 3 ? 'ω 加倍 → F 变 4 倍：F ∝ ω²' : '—', rev >= 3 ? COL.purple : COL.gray],
    ]
  } else if (step === 2) {
    const rev = C3.filter((x) => t >= x.endT).length
    const cur = C3[Math.max(0, Math.min(rev, C3.length) - 1)]
    liveItems = [
      ['已演示', rev > 0 ? `已揭晓 ${rev} / ${C3.length} 孔` : '准备中…', rev >= C3.length ? COL.green : COL.orange],
      ['A 球格数', rev > 0 ? `${fmtCells(cur.run.cellsA)} 格（r_A = ${cur.run.rA.toFixed(2)} m）` : '—', rev > 0 ? COL.blue : COL.gray],
      ['规律', rev >= 3 ? 'r 加倍 → F 加倍：F ∝ r' : '—', rev >= 3 ? COL.purple : COL.gray],
    ]
  } else {
    const rev = C4.filter((x) => t >= x.endT).length
    const cur = C4[Math.max(0, Math.min(rev, C4.length) - 1)]
    liveItems = [
      ['已演示', rev > 0 ? `已揭晓 ${rev} / ${C4.length} 组` : '准备中…', rev >= C4.length ? COL.green : COL.orange],
      ['A / B 格数', rev > 0 ? `${fmtCells(cur.run.cellsA)} : ${fmtCells(cur.run.cellsB)} 格（${cellsRatio(cur.run.cellsA, cur.run.cellsB)}）` : '—', rev > 0 ? COL.blue : COL.gray],
      ['规律', rev >= 3 ? 'F ∝ m → F = mω²r = mv²/r' : '—', rev >= 3 ? COL.purple : COL.gray],
    ]
  }

  const footNote = compact
    ? '口径：① 剪绳 v = ωr = 0.72 m/s、F = mω²r = 0.216 N ② 向心力演示器：左塔轮 ω_A = 6 rad/s、右塔轮皮带 2:1 / 1:1 / 1:2 → ω_B = 12 / 6 / 3 rad/s ③ 标尺 0–16 格，1 格 = 0.027 N（示意标定）'
    : '口径：① 光滑水平桌面俯视：m = 0.05 kg、r = 0.12 m、ω = 6 rad/s → v = ωr = 0.72 m/s、F = mω²r = mv²/r = 0.216 N、a = ω²r = 4.32 m/s²，t = 1.4 s 剪断细绳后沿切线匀速直线飞出（T = 0.9 s）；② 向心力演示器（人教版必修二 图 6.2-4）：左（长槽）球 A 由手柄直接驱动，ω_A 恒 6 rad/s；右（短槽）球 B 与左塔轮皮带相连，线速度相等 → ω_B = ω_A × 左塔轮半径 / 右塔轮半径，三档皮带 2:1 / 1:1 / 1:2 → ω_B = 12 / 6 / 3 rad/s，r_B = 0.06 m，左球 4 格恒不变；③ 长槽三孔 r_A ∈ {0.06, 0.12, 0.18} m（同径 1:1、钢球），右球 4 格作对照；④ 钢球 0.05 kg / 铝球 0.025 kg（同径、2 : 1）；标尺 0–16 格红白等分格，模型标定 1 格 = 0.027 N（默认 4 格 = 0.108 N，示意标定非仪器实测）；每个片段演示 1.6 s = 起转 0.6 s + 稳定 1.0 s（1× 真实时间）；直通「自己动手」可自由组合皮带档位 / 孔位 / 小球，三组控制变量都达标才能得出结论。'
  const title = '圆周运动与向心力'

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
        <NbCircularMotionLab key={labKey} />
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
              <div>
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 15.5 } : null) }}>{compact ? '圆周运动与向心力' : '⚙️ 圆周运动与向心力（演示器）'}</div>
                <div style={{ ...styles.panelSub, ...(compact ? { fontSize: 11 } : null) }}>{compact ? '剪绳飞出 · 只改 ω / r / m' : '人教版必修二 图 6.2-4 · 皮带三档 · 长槽三孔 · 钢 / 铝球'}</div>
              </div>
              <span style={styles.badge}>增强 · 控制变量</span>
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
                <div key={k} style={styles.liveItem}>
                  <span>{k}</span>
                  <b style={{ color, fontWeight: 800, fontSize: compact ? 10.2 : 13.2, whiteSpace: 'normal', lineHeight: 1.35 }}>{v}</b>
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
        {title}
      </div>
      <div style={styles.sectionBody}>{children}</div>
    </section>
  )
}

/* ================================================================== */
/* 样式（全幅场景画布 + 加宽侧栏，与 NewtonThirdLawScene 同一套）        */
/* ================================================================== */
const styles = {
  workspace: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#F8FAFC' },
  workspaceStack: { flexDirection: 'column' },
  demoPane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },
  demoPaneStack: { flex: '0 0 auto', height: '38vh', minHeight: 250 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvasAbs: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 14, background: '#2B3136', touchAction: 'none', boxShadow: '0 2px 12px rgba(30,60,90,0.10)' },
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
  badge: { fontSize: 11, fontWeight: 700, color: '#6A1B9A', background: '#F3E5F5', borderRadius: 999, padding: '4px 10px', whiteSpace: 'nowrap', flex: '0 0 auto' },
  stepRow: { display: 'flex', gap: 7, marginBottom: 14, flexWrap: 'wrap' },
  stepBtn: { flex: '1 1 21%', border: '1px solid #D5DEE6', background: '#F8FAFC', color: '#546E7A', borderRadius: 10, padding: '9px 4px', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' },
  stepOn: { flex: '1 1 21%', border: '1px solid #FB8C00', background: 'linear-gradient(180deg,#FFF8EF,#FFEFD6)', color: '#E65100', borderRadius: 10, padding: '9px 4px', fontSize: 12.5, fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 2px 8px rgba(251,140,0,0.18)' },
  section: { borderTop: '1px solid #EEF2F6', padding: '11px 0 7px' },
  sectionTitle: { display: 'flex', alignItems: 'center', gap: 7, fontSize: 13.8, fontWeight: 800, letterSpacing: 0.3, marginBottom: 6 },
  sectionBar: { width: 4, height: 14, borderRadius: 2, flex: '0 0 auto' },
  sectionBody: { fontSize: 13.5, lineHeight: 1.8, color: '#37474F', whiteSpace: 'pre-wrap' },
  ol: { margin: 0, paddingLeft: 20 },
  ul: { margin: 0, paddingLeft: 19 },
  liveCard: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, background: 'linear-gradient(180deg,#F8FBFF,#F1F6FB)', border: '1px solid #DFE9F3', borderRadius: 12, padding: '11px 13px', marginTop: 2, marginBottom: 4 },
  liveCardCompact: { gridTemplateColumns: 'repeat(3, 1fr)', padding: '7px 9px', gap: 6 },
  liveItem: { display: 'flex', flexDirection: 'column', gap: 3, fontSize: 11.5, color: '#78909C', minWidth: 0 },
  railBtn: { border: '1px solid #CFD8DC', background: 'rgba(255,255,255,0.92)', color: '#546E7A', borderRadius: 999, padding: '5px 10px', fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 1px 4px rgba(38,50,56,0.08)' },
  railOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 700 },
  railGo: { border: '1px solid #FB8C00', background: 'rgba(255,243,224,0.95)', color: '#E65100', fontWeight: 700 },
  primary: { width: '100%', border: '1px solid #FB8C00', background: 'linear-gradient(180deg,#FFF8EC,#FFEFD6)', color: '#E65100', borderRadius: 11, padding: '12px 10px', fontSize: 14.5, fontWeight: 800, cursor: 'pointer', boxShadow: '0 2px 10px rgba(251,140,0,0.16)', lineHeight: 1.45 },
  busy: { opacity: 0.62, cursor: 'default' },
  footNote: { marginTop: 8, fontSize: 11, lineHeight: 1.6, color: '#90A4AE', textAlign: 'left' },
}