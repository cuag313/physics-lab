import React, { useRef, useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import SceneShell from '../ui/SceneShell'
import { useStageLayout } from '../utils/stageLayout'
import { useHideMobileFit } from '../ui/MobileZoom'
import RichText from '../ui/RichText'
import NbPendulumLab from './NbPendulumLab'
import {
  G_TRUE, LENGTH_STEPS, DEFAULTS,
  gFromPeriod,
  measureTrial, idealTrial, swingState, trialTimeline, linfit, deg2rad,
} from './pendulumModel'
import {
  PD_PANEL_W, pdLayout, pdGeom, pendPose, drawStand, drawString, drawBob, drawRuler, drawBench, drawStopwatch,
  drawGvDarkSpace, hexA, rr, txt, FONT, MONO, PD_COL as COL,
} from './pendulumRig'

const PW = PD_PANEL_W
const SC = 270 // Tab1：1 m = 270 设计 px（2.7 px/cm）

/* ================================================================== */
/* 模型数值（唯一来源 pendulumModel）                                    */
/* ================================================================== */
const R1 = measureTrial({ ...DEFAULTS }) // 默认组：l = 1.00 m，θ₀ = 5°，n = 30
const L1 = R1.L // 1.020 m
const LST = DEFAULTS.l // 1.00 m
const ONE = measureTrial({ l: 1.0, theta0: 5, n: 1 }) // 只测 1 个周期（对照）
const R10 = measureTrial({ l: 1.0, theta0: 5, n: 10 })
const R50 = measureTrial({ l: 1.0, theta0: 5, n: 50 })
const R20 = measureTrial({ l: 1.0, theta0: 20, n: 30 }) // 大摆角（误差对照）
const NO_R = gFromPeriod(LST, R1.Tmeas) // 忘加半径：把 l = 1.00 m 当成 L
const IDEAL = LENGTH_STEPS.map((l) => idealTrial(l))
const FIT = linfit(IDEAL.map((p) => p.L), IDEAL.map((p) => p.T2))
const KM = 0.8 // 斜率三角形的 ΔL
const DTT2 = FIT.slope * KM // ΔT² = k·ΔL

const signed = (v, d = 2) => `${v >= 0 ? '+' : ''}${v.toFixed(d)}`

/* ================================================================== */
/* 时间轴                                                              */
/* ================================================================== */
const T0 = { GO: 0.4, SW0: 0.9, SW1: 5.9, T1: 6.5, FORM: 7.1, CONC: 8.2 }
const DUR0 = 9.4
const T1 = { GO: 0.4, REL: 0.8, RUN0: 1.2, RUN1: 8.2, STOP: 8.4, CALC: 8.9, CONC: 9.5 }
const DUR1 = 10.6
const T2 = { GO: 0.5, P: [1.7, 3.1, 4.5, 5.9], FIT0: 6.7, FIT1: 8.3, SLOPE: 9.0, CONC: 9.9 }
const DUR2 = 11.6
const T3 = { GO: 0.4, SW0: 0.8, SW1: 7.6, C1: 3.4, C2: 5.0, LIST: 6.4, CONC: 8.8 }
const DUR3 = 11.0
const DUR = [DUR0, DUR1, DUR2, DUR3]
const T1_SCREEN = T1.RUN1 - T1.RUN0 // 7.0 s 画面
const TL1 = trialTimeline(R1) // tStop = 61.5 s，speed = 8.78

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

const clamp01 = (u) => Math.min(1, Math.max(0, u))

/* ================================================================== */
/* 文案（RichText：**加粗** 只给条件/数值/易错词）                       */
/* ================================================================== */
const LESSON = {
  purpose: '用单摆测重力加速度：摆长取 **L = l + r**，用**累积法**测周期 T，由 **g = 4π²L/T²** 求 g，并作 **T²–L 图线** 处理数据。',
  principle: '① **摆长**：L = 摆线长 l + 摆球半径 r（悬点 O → 摆球球心）。本实验 l = 1.00 m、d = 40 mm 钢球 → r = 0.020 m → **L = 1.020 m**。\n② **单摆做简谐运动的条件**：**摆角很小（θ₀ ≤ 5°）**。此时回复力 F = −mg·sinθ ≈ −mg·θ，与位移成正比、方向相反；θ–t 图线是**正弦曲线**，周期与振幅、摆球质量无关。\n③ **周期公式**：**T = 2π√(L/g)** → **g = 4π²L/T²**。摆角较大时周期偏大：T = T₀·(1 + ¼sin²(θ₀/2) + …)，20° 时 T 偏大 0.77%。\n④ **累积法测周期**：摆球经过**最低点**（速度最大、位置最准）时按表开始计时，数 n 次**全振动**（同方向两次经过最低点算 1 次）用时 t → **T = t/n**。人按停表约有 0.15 s 误差，摊到 30 个周期上仅 0.005 s。\n⑤ **数据处理**：改变摆长测 4–6 组，作 **T²–L 图线**：T² = (4π²/g)·L 是一条**过原点的直线**，斜率 **k = 4π²/g** → **g = 4π²/k**（比逐组求 g 再平均更能减小偶然误差）。',
  apparatus: '① 铁架台（底座 + 立杆 + 铁夹横杆）→ 悬点 O；细线（l = 0.50–1.20 m）；摆球（d = 40 mm 实心钢球，r = 0.020 m）\n② 米尺：竖立在摆的右侧，0 刻度与悬点 O 等高，1 cm 一小格（长 1.30 m）\n③ 停表：数字读数到 0.01 s，记录 n 次全振动的总时间 t\n④ 演示画面：左侧为 1:1 实物比例（2.7 px/cm）的暗场实验装置，右侧为读数 / 图像卡\n⑤ 数值口径：g = 9.80 m/s²；L = l + 0.020 m；T = 2π√(L/g)·(1 + ¼sin²(θ₀/2) + 9/64·sin⁴(θ₀/2) + 25/256·sin⁶(θ₀/2))；按表误差固定 +0.15 s（读到 0.01 s）',
}

const STEPS = [
  { short: '① 认识单摆' },
  { short: '② 测周期' },
  { short: '③ T²–L 求 g' },
  { short: '④ 误差分析' },
]
const TOP_TITLE = [
  '① 认识单摆：摆长 L = l + r，小角度摆动是简谐运动',
  '② 累积法测周期：数 30 次全振动，T = t / n',
  '③ 改变摆长作 T²–L 图线：斜率 k = 4π²/g',
  '④ 误差分析：摆角太大、忘加半径 → g 偏小',
]
const CHIPS = [
  [`L = l + r = ${L1.toFixed(3)} m`, 'θ₀ = 5° 小角度', 'θ–t 是正弦曲线', `T = 2π√(L/g) = ${R1.T.toFixed(3)} s`],
  [`数 ${R1.n} 次全振动`, `t = ${R1.t.toFixed(2)} s`, `T = t/n = ${R1.Tmeas.toFixed(3)} s`, `g = ${R1.g.toFixed(2)} m/s²`],
  ['4 个摆长', 'T²–L 过原点直线', `k = ${FIT.slope.toFixed(3)} s²/m`, `g = 4π²/k = ${G_TRUE.toFixed(2)} m/s²`],
  ['θ₀ = 20° → T 偏大 0.7%', `g测 ${R20.g.toFixed(2)}（−2.0%）`, '忘加半径 → g 偏小 2.6%', '半周期当全振动 → g 偏大 4 倍'],
]
const RIGHT_TIP = '人教选择性必修一 · 实验：用单摆测量重力加速度'

const STEP_CANVAS = [
  [
    '摆长 L = 摆线长 l + 摆球半径 r = 1.00 m + 0.020 m = 1.020 m（悬点 O → 球心）',
    '把摆球拉离平衡位置 θ₀ = 5°（≤ 5°）后释放：单摆在竖直平面内往复摆动',
    '左侧 θ–t 图线是正弦曲线：回复力 F = −mg·sinθ ≈ −mg·θ → 简谐运动',
    `同方向两次经过最低点的时间间隔 = 1 个周期：T = 2π√(L/g) = ${R1.T.toFixed(3)} s`,
  ],
  [
    '从摆球经过最低点开始计时：每次同方向经过最低点计 1 次全振动，共数 30 次',
    `停表读数 t = 30T + 0.15 s = ${R1.t.toFixed(2)} s（按表反应偏慢 0.15 s，模型口径）`,
    `T = t/n = ${R1.t.toFixed(2)}/30 = ${R1.Tmeas.toFixed(3)} s`,
    `g = 4π²L/T² = 4π²×${L1.toFixed(3)}/${R1.Tmeas.toFixed(3)}² = ${R1.g.toFixed(2)} m/s²（与 9.80 差 ${signed(R1.errPct)}%）`,
  ],
  [
    '控制变量：同一摆球（d = 40 mm）、同一小摆角 θ₀ = 5°，只改变摆线长 l',
    `4 组数据：l = 0.50 / 0.80 / 1.00 / 1.20 m → L = 0.52 / 0.82 / 1.02 / 1.22 m`,
    `T = ${IDEAL.map((p) => p.T.toFixed(3)).join(' / ')} s → T² = ${IDEAL.map((p) => p.T2.toFixed(2)).join(' / ')} s²`,
    `T²–L 是过原点的直线：k = ΔT²/ΔL = ${DTT2.toFixed(2)}/0.80 = ${FIT.slope.toFixed(2)} s²/m → g = 4π²/k = ${G_TRUE.toFixed(2)} m/s²`,
  ],
  [
    '同样 L = 1.020 m 同时释放：θ₀ = 5°（绿）与 θ₀ = 20°（橙）',
    `大摆角周期偏大：T(20°) = ${R20.T.toFixed(4)} s、T(5°) = ${R1.T.toFixed(4)} s（+${((R20.T / R1.T - 1) * 100).toFixed(2)}%）`,
    `测得的 g：${R1.g.toFixed(2)} → ${R20.g.toFixed(2)} m/s²（偏小 ${Math.abs(R20.errPct).toFixed(1)}%）`,
    `摆长只量线长（L′ = ${LST.toFixed(2)} m）：g′ = ${NO_R.toFixed(2)} m/s²（偏小 ${((1 - NO_R / R1.g) * 100).toFixed(2)}%）`,
  ],
]

const STEP_GUIDE = [
  [
    '看左侧：**悬点 O** 在铁夹横杆端点，细线长 **l = 1.00 m**，摆球 d = 40 mm（r = 0.020 m），所以**摆长 L = l + r = 1.020 m**（米尺 0 刻度与 O 等高）。',
    '点「▶ 演示」：摆球被拉到 **θ₀ = 5°** 处静止释放，在竖直平面内左右摆动（米尺在摆的右侧，球心最低时读 L）。',
    '盯住右上方的 **θ–t 图像**：图线是**正弦曲线** —— 小角度时 F = −mg·sinθ ≈ −mg·θ（与位移反向、成正比）→ **简谐运动**。',
    '看黄色括号：从**同方向两次经过最低点**的时间间隔就是 1 个周期 → **T = 2π√(L/g) = 2.028 s**。',
  ],
  [
    '左侧摆长 L = 1.020 m、θ₀ = 5°。点「▶ 演示」：摆球从最大位移释放，**第一次经过最低点**时按表开始计时。',
    '之后摆球每**同方向经过最低点**计数 +1（下方 30 个小格逐格点亮），数满 **30 次全振动** 时按停表。',
    `读停表：**t = ${R1.t.toFixed(2)} s** → **T = t/n = ${R1.t.toFixed(2)}/30 = ${R1.Tmeas.toFixed(3)} s** → **g = 4π²L/T² = ${R1.g.toFixed(2)} m/s²**（与 9.80 差 ${signed(R1.errPct)}%）。`,
    `为什么要数 30 次？按表误差约 0.15 s：只测 1 个周期 t = ${ONE.t.toFixed(2)} s → g = ${ONE.g.toFixed(2)} m/s²（${signed(ONE.errPct, 1)}%）；数 30 次误差被摊薄到 0.005 s。`,
  ],
  [
    '左侧摆长逐次变长（l = 0.50 → 0.80 → 1.00 → 1.20 m），每次都保持**同一摆球、θ₀ = 5°**（控制变量）。',
    `每测完一个摆长，右侧 T²–L 图就多一个点：L = 0.52 / 0.82 / 1.02 / 1.22 m，T = ${IDEAL.map((p) => p.T.toFixed(3)).join(' / ')} s。`,
    '4 个点在同一条**过原点的直线**上 → **T² ∝ L**，即 **T ∝ √L**；在图线上取斜率三角形：ΔL = 0.80 m、ΔT² = 3.22 s²。',
    `**k = ΔT²/ΔL = ${FIT.slope.toFixed(2)} s²/m** → **g = 4π²/k = ${G_TRUE.toFixed(2)} m/s²**；这与 T = 2π√(L/g) 平方后 T² = (4π²/g)·L 完全一致。`,
  ],
  [
    '左侧两只摆摆长相同（L = 1.020 m）、同时从 θ₀ = 5°（绿）与 θ₀ = 20°（橙）由静止释放，看它们越摆越不同步。',
    `大摆角不再是简谐：**T(20°) = ${R20.T.toFixed(4)} s ＞ T(5°) = ${R1.T.toFixed(4)} s**（偏大 ${((R20.T / R1.T - 1) * 100).toFixed(2)}%）→ 测得 g 从 ${R1.g.toFixed(2)} 偏小到 **${R20.g.toFixed(2)} m/s²（${signed(R20.errPct, 1)}%）**。`,
    `摆长只量了线长（忘了加半径 r = 0.020 m，把 L′ = 1.000 m 代入）→ g′ = **${NO_R.toFixed(2)} m/s²（偏小 ${((1 - NO_R / R1.g) * 100).toFixed(2)}%）**。`,
    '把**半个周期**当成 1 次全振动 → T 只有一半 → g = 4π²L/T² **偏大 4 倍**；在最高点起表、数错次数 → t 不准 → g 偏差。',
  ],
]

const STEP_NOTES = [
  [
    '摆长 L 是**悬点 O 到摆球球心**的距离：L = l + r，别漏掉半径 r = d/2 = 0.020 m。',
    '“摆角很小”指 **θ₀ ≤ 5°**：此时 sinθ ≈ θ（弧度），回复力才与位移成正比，单摆才是简谐运动。',
    '周期 T 与**摆球质量无关**、与振幅无关（小角度）；由摆长 L 和当地 g 决定：T = 2π√(L/g)。',
  ],
  [
    '按表要在摆球**经过最低点**时进行：这里速度最大、位置判断最准；在最高点（v = 0）起表误差大。',
    '一次全振动 = 从最低点（向右）出发，再**同方向**回到最低点；过最低点一次只是半个周期。',
    '累积法：数 30 次全振动（t = 30T）再除以 n；按表误差 ~0.15 s 被摊薄到 0.005 s，只测 1 次则误差达 7%–13%。',
  ],
  [
    '必须控制变量：同一摆球、同一小摆角，**只改摆长 l**；每个摆长都重新测 T = t/n。',
    'T²–L 图线应**过原点**（T = 0 时 L = 0）；若横轴用 l 而不是 L，图线会在 L 轴上左移 r = 0.020 m。',
    '求 g 用图线斜率 k = 4π²/g 比逐组求 g 再平均更好：图线能平滑掉偶然误差，并检验 T² ∝ L 是否成立。',
  ],
  [
    '摆角过大 → 周期偏大 → g 偏小；摆角 20° 时 g 偏小约 1.5%（相对 5°）。',
    '摆长少算半径 r → L 偏小 2% → g 偏小 2%；摆长量错位置（如量到球顶端、量到摆线打结处）同样出错。',
    '半周期当全振动 → T 记成 T/2 → g 偏大 4 倍；起表 / 停表晚、漏数一次 → t 偏大 → g 偏小。',
    '摆球在摆动中不能碰米尺或立柱（摆角大时摆球会扫到旁边的米尺）—— 这是本实验摆角必须小的另一个原因。',
  ],
]

const CONCLUSION = [
  `摆长 **L = l + r = 1.020 m**（悬点 O 到球心）；**θ₀ = 5° ≤ 5°** 时单摆做简谐运动，θ–t 图线是正弦曲线，周期 **T = 2π√(L/g) = ${R1.T.toFixed(3)} s**，与摆球质量、振幅（小角度）无关。`,
  `累积法：摆球过最低点起表，数 **30 次全振动** 停表 **t = ${R1.t.toFixed(2)} s** → **T = t/n = ${R1.Tmeas.toFixed(3)} s** → **g = 4π²L/T² = ${R1.g.toFixed(2)} m/s²**（与 9.80 差 ${signed(R1.errPct)}%）。按表误差约 0.15 s，只测 1 次时 g 偏小 13.5%，所以要数 30 次。`,
  `4 个摆长的 T²–L 数据点在一条**过原点的直线**上：k = ΔT²/ΔL = **${FIT.slope.toFixed(2)} s²/m** → **g = 4π²/k = ${G_TRUE.toFixed(2)} m/s²**。图线说明 **T² ∝ L**，即 **T ∝ √L**，与 T = 2π√(L/g) 一致。`,
  `g 测偏小的常见原因：**摆角过大**（20° → T 偏大 0.7% → g 偏小 1.5%）、**摆长只量线长**（L′ = 1.000 m → g 偏小 2.6%）、**漏数 / 停表偏晚**；把半周期当 1 次全振动则 g 偏大 4 倍。`,
]

const HANDS_ON = {
  goal: `自己动手：① 按顺序装 5 件器材（铁架台 → 细线 → 摆球 → 米尺 → 停表）→ ② 调摆线长 l（0.50 / 0.80 / 1.00 / 1.20 m，摆长 L = l + 0.020 m）→ 摆角 θ₀（5° ★ 小角度 / 12° / 20°）→ 全振动次数 n（10 / 30 ★ / 50）→ ③ 「▶ 释放摆球并计时」→ ④ 读 4 张卡（L、t、T、g）→ 「📌 记录数据」（同参数只记 1 次）；测 ≥ 4 个不同摆长的**小角度（5°）**数据 → 「✓ 得出结论」。达标闸门：小角度且 ≥ 4 个不同摆长，T²–L 最小二乘拟合 r² ≥ 0.999 且 4π²/k 与 9.80 相对差 ≤ 2%；大摆角记录不计入拟合。`,
  apparatus: [
    '铁架台：底座 + 立杆 + 铁夹横杆 → 悬点 O（固定在台面上）',
    '细线：上端系 O、下端系摆球，l = 0.50–1.20 m',
    '摆球：d = 40 mm 实心钢球（r = 2.0 cm，摆长 L = l + r）',
    '米尺：竖立在摆的右侧，0 刻度与悬点 O 等高（1 cm 一小格）',
    '停表：记录 n 次全振动的总时间 t（读数到 0.01 s）',
    '口径：T = 2π√(L/g)·(1 + ¼sin²(θ₀/2) + 9/64·sin⁴(θ₀/2) + 25/256·sin⁶(θ₀/2))；t = round(nT + 0.15, 0.01 s)；T = t/n；g = 4π²L/T²；画面 5.4 s 加速播放（×3.9～×18.9）',
  ],
  steps: [
    '点「▶ 装下一件」按顺序装 5 件：铁架台 → 细线 → 摆球 → 米尺 → 停表（也可点左图橙色虚线框），装错会提示先装哪件。',
    '调参数：摆线长 l（0.50 / 0.80 / 1.00 ★ / 1.20 m）、摆角 θ₀（5° ★ / 12° / 20°）、全振动次数 n（10 / 30 ★ / 50）；改动参数后回到「待释放」。',
    '点「▶ 释放摆球并计时」（可 ⏸ 暂停 / ▶ 继续 / ↺ 重放）：摆球从最大位移释放，第一次过最低点开始计时，每同方向过一次最低点计数 +1，数满 n 次停表。',
    '读 4 张卡（L、t、T、g）→ 点「📌 记录数据」（同参数只记 1 次）；改摆长 l 再测，至少测 4 个不同摆长（摆角保持 5°）。',
    '达标闸门：小角度（5°）且 ≥ 4 个不同摆长 → T²–L 拟合 r² ≥ 0.999 且 4π²/k 与 9.80 相差 ≤ 2% → 点「✓ 得出结论」；大摆角（20°）记录不计入拟合。',
  ],
  note: `口径：摆长 L = 摆线长 l + 摆球半径 r（d = 40 mm → r = 0.020 m）；小角度周期 T = 2π√(L/g)，有限摆角 T = T₀·(1 + ¼sin²(θ₀/2) + 9/64·sin⁴(θ₀/2) + 25/256·sin⁶(θ₀/2))，g = 9.80 m/s²；累积法从最低点起表数 n 次全振动，模型含固定按表误差 +0.15 s：t = round(n·T + 0.15, 0.01 s)，T测 = t/n，g测 = 4π²L/T测²。默认（l = 1.00 m、θ₀ = 5°、n = 30）：T = ${R1.T.toFixed(4)} s、t = ${R1.t.toFixed(2)} s、T测 = ${R1.Tmeas.toFixed(3)} s、g测 = ${R1.g.toFixed(2)} m/s²（${signed(R1.errPct)}%）。四摆长：l 0.50/0.80/1.00/1.20 → L 0.520/0.820/1.020/1.220 m、t 43.59/54.70/60.99/66.69 s、T 1.453/1.823/2.033/2.223 s、g 9.72/9.74/9.74/9.75 m/s²；拟合 k = 4.044 s²/m、b = +0.009 s²、r² = 0.99999 → g拟合 = 9.76 m/s²（−0.37%）。大摆角 20°：T = ${R20.T.toFixed(4)} s、t = ${R20.t.toFixed(2)} s、g = ${R20.g.toFixed(2)} m/s²（${signed(R20.errPct)}%），不计入拟合。次数：n = 10 → g ${R10.g.toFixed(2)}（${signed(R10.errPct)}%）、n = 50 → ${R50.g.toFixed(2)}（${signed(R50.errPct)}%）；只测 1 次 → t = ${ONE.t.toFixed(2)} s、g = ${ONE.g.toFixed(2)}（${signed(ONE.errPct, 1)}%）；忘加半径 → g′ = ${NO_R.toFixed(2)} m/s²。画面 5.4 s 加速播放（真实 tStop = T/4 + nT + 0.15 s → ×3.9～×18.9，非真实时间）。`,
}

/* ================================================================== */
/* 画布辅助（暗场卡片，与 RocketScene 同一套）                           */
/* ================================================================== */
function darkPanel(ctx, x, y, w, h, r = 11) {
  rr(ctx, x, y, w, h, r)
  ctx.fillStyle = 'rgba(16,26,44,0.90)'; ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.13)'; ctx.lineWidth = 1.1; ctx.stroke()
}

function fitFs(ctx, text, fs, maxW, font = FONT) {
  ctx.save(); ctx.font = `800 ${fs}px ${font}`
  const tw = ctx.measureText(text).width
  ctx.restore()
  return tw > maxW ? Math.max(6.2, (fs * maxW) / tw) : fs
}

function drawTopBar(ctx, L, G, title, chips) {
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.55)'
  ctx.shadowBlur = 6
  txt(ctx, title, L.left + 16, L.top + 22, { color: '#FFFFFF', fs: 14.0, weight: 900 })
  ctx.restore()
  let cx = L.left + 16
  const cy = L.top + 44
  const maxX = G.panelX - 10
  ctx.save()
  chips.forEach((s) => {
    ctx.font = `800 9.4px ${FONT}`
    const tw = ctx.measureText(s).width + 18
    if (cx + tw > maxX) return
    rr(ctx, cx, cy - 10, tw, 20, 10)
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1; ctx.stroke()
    txt(ctx, s, cx + tw / 2, cy + 0.5, { color: '#ECEFF1', fs: 9.4, weight: 800, align: 'center' })
    cx += tw + 6
  })
  ctx.restore()
}

/** 带标题 + 若干行的暗场卡；lines 可含 { t, col, fs, mono, big } */
function linesCard(ctx, x, y, w, title, lines, { lh = 13.4, titleCol = '#FFD54F' } = {}) {
  const h = 22 + lines.length * lh + 5
  darkPanel(ctx, x, y, w, h)
  txt(ctx, title, x + 11, y + 14, { color: titleCol, fs: 9.6, weight: 900 })
  lines.forEach((ln, i) => {
    const o = typeof ln === 'string' ? { t: ln } : ln
    const fs0 = o.fs || 8.5
    const fs = fitFs(ctx, o.t, fs0, w - 22, o.mono ? MONO : FONT)
    txt(ctx, o.t, x + 11, y + 28.5 + i * lh, { color: o.col || '#CFD8DC', fs, weight: o.big ? 900 : 700, font: o.mono ? MONO : FONT })
  })
  return h
}

function resultBox(ctx, x, y, w, h, text, { col = '#FFD54F', on = true, fs = 10 } = {}) {
  rr(ctx, x, y, w, h, 9)
  ctx.fillStyle = on ? hexA(col, 0.16) : 'rgba(255,255,255,0.05)'; ctx.fill()
  ctx.strokeStyle = on ? hexA(col, 0.7) : 'rgba(255,255,255,0.12)'; ctx.lineWidth = on ? 1.4 : 1; ctx.stroke()
  txt(ctx, text, x + w / 2, y + h / 2 + 0.5, { color: on ? col : '#607D8B', fs: fitFs(ctx, text, fs, w - 14), weight: 900, align: 'center' })
}

function headCard(ctx, G, s) {
  const x = G.panelX
  const y = G.top + 10
  const w = PW
  darkPanel(ctx, x, y, w, 44)
  txt(ctx, '单摆测重力加速度', x + 11, y + 15, { color: '#ECEFF1', fs: 11.6, weight: 900 })
  txt(ctx, 'T = 2π√(L/g)   ·   g = 4π²L/T²', x + 11, y + 31, { color: '#90A4AE', fs: 8.2, weight: 700 })
  txt(ctx, String(s + 1).padStart(2, '0'), x + w - 12, y + 15, { color: 'rgba(255,255,255,0.18)', fs: 17, weight: 900, font: MONO, align: 'right' })
  return y + 44 + 6
}

/** 顶部标签条（画在舞台上方留白带里，不压住米尺/细线） */
function topPills(ctx, G, items, startX) {
  let x = startX
  const y = G.stageTop - 15
  items.forEach(([t, col]) => {
    ctx.save(); ctx.font = `800 8.2px ${FONT}`
    const w = ctx.measureText(t).width + 16
    ctx.restore()
    if (x + w > G.panelX - 8) return
    rr(ctx, x, y - 8, w, 16, 8)
    ctx.fillStyle = hexA(col, 0.15); ctx.fill()
    ctx.strokeStyle = hexA(col, 0.55); ctx.lineWidth = 0.9; ctx.stroke()
    txt(ctx, t, x + 8, y + 0.4, { color: col, fs: 8.2, weight: 800 })
    x += w + 6
  })
}

/** 竖直尺寸线（双端短横） */
function dimLine(ctx, x, y0, y1, label, col = '#90A4AE') {
  ctx.save()
  ctx.strokeStyle = col
  ctx.lineWidth = 0.9
  ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(x - 3, y0); ctx.lineTo(x + 3, y0); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(x - 3, y1); ctx.lineTo(x + 3, y1); ctx.stroke()
  ctx.restore()
  if (!label) return
  ctx.save()
  ctx.translate(x - 7, (y0 + y1) / 2)
  ctx.rotate(-Math.PI / 2)
  txt(ctx, label, 0, 0, { color: col, fs: 7.4, weight: 800, align: 'center' })
  ctx.restore()
}

/* ================================================================== */
/* 第 ① 步：认识单摆                                                    */
/* ================================================================== */
function drawThetaGraph(ctx, gx, gy, gw, gh, { tau, T, th0, win, showBracket, active, clean }) {
  darkPanel(ctx, gx, gy, gw, gh)
  if (!clean) txt(ctx, 'θ–t 图像（摆角很小 → 正弦曲线）', gx + 10, gy + 13, { color: '#ECEFF1', fs: 9.2, weight: 900 })
  const px = gx + 34
  const py = gy + (clean ? 16 : 32)
  const pw = gw - 34 - 12
  const ph = gh - (clean ? 16 : 32) - 20 - (clean ? 22 : 30)
  const yM = 6
  const X = (sv) => px + pw * (sv / win)
  const Y = (d) => py + ph * (1 - (d + yM) / (2 * yM))
  ctx.save()
  ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 0.7
  for (let sv = 1; sv < win; sv += 1) { ctx.beginPath(); ctx.moveTo(X(sv), py); ctx.lineTo(X(sv), py + ph); ctx.stroke() }
  ;[-5, 5].forEach((d) => { ctx.beginPath(); ctx.moveTo(px, Y(d)); ctx.lineTo(px + pw, Y(d)); ctx.stroke() })
  ctx.strokeStyle = 'rgba(255,255,255,0.38)'; ctx.lineWidth = 1; ctx.setLineDash([3, 3])
  ctx.beginPath(); ctx.moveTo(px, Y(0)); ctx.lineTo(px + pw, Y(0)); ctx.stroke(); ctx.setLineDash([])
  ctx.strokeStyle = 'rgba(255,255,255,0.32)'; ctx.lineWidth = 1
  ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py + ph); ctx.lineTo(px + pw, py + ph); ctx.stroke()
  ctx.restore()
  if (!clean) txt(ctx, 'θ/°', px - 8, py - 8, { color: '#90A4AE', fs: 6.8, weight: 700, align: 'right' })
  ;[5, 0, -5].forEach((d) => txt(ctx, d > 0 ? `+${d}` : `${d}`, px - 5, Y(d), { color: '#78909C', fs: 6.4, weight: 700, font: MONO, align: 'right' }))
  for (let sv = 0; sv < win; sv += 1) txt(ctx, `${sv}`, X(sv), py + ph + 9, { color: '#78909C', fs: 6.4, weight: 700, font: MONO, align: 'center' })
  if (!clean) txt(ctx, 't/s', px + pw + 4, py + ph + 9, { color: '#78909C', fs: 6.6, weight: 700, align: 'right' })
  // 曲线（按已播放时间描出）
  if (active && tau > 0) {
    ctx.save()
    ctx.strokeStyle = '#64B5F6'; ctx.lineWidth = 1.9; ctx.lineJoin = 'round'
    ctx.beginPath()
    const N = 160
    for (let i = 0; i <= N; i += 1) {
      const sv = (tau * i) / N
      const d = th0 * Math.cos((2 * Math.PI * sv) / T)
      if (i === 0) ctx.moveTo(X(sv), Y(d)); else ctx.lineTo(X(sv), Y(d))
    }
    ctx.stroke()
    ctx.restore()
    const dc = th0 * Math.cos((2 * Math.PI * tau) / T)
    ctx.fillStyle = '#FFD54F'
    ctx.beginPath(); ctx.arc(X(tau), Y(dc), 2.8, 0, Math.PI * 2); ctx.fill()
    // 平衡位置虚线（当前摆球所在竖线）
    ctx.save()
    ctx.strokeStyle = 'rgba(255,213,79,0.35)'; ctx.lineWidth = 0.8; ctx.setLineDash([2, 2])
    ctx.beginPath(); ctx.moveTo(X(tau), py); ctx.lineTo(X(tau), py + ph); ctx.stroke(); ctx.restore()
  }
  // 周期括号：同方向两次过最低点（t = T/4 → T/4 + T）
  if (showBracket) {
    const xa = X(T / 4)
    const xb = X(T / 4 + T)
    const yB = py + ph + 21
    ctx.save()
    ctx.strokeStyle = '#FFD54F'; ctx.lineWidth = 1.1
    ctx.beginPath()
    ctx.moveTo(xa, py + ph + 13); ctx.lineTo(xa, yB); ctx.lineTo(xb, yB); ctx.lineTo(xb, py + ph + 13)
    ctx.stroke()
    ctx.restore()
    const label = `1 个周期 T = ${T.toFixed(3)} s`
    ctx.save(); ctx.font = `900 7.2px ${FONT}`
    const tw = ctx.measureText(label).width + 10
    ctx.restore()
    rr(ctx, (xa + xb) / 2 - tw / 2, yB - 1, tw, 13, 6)
    ctx.fillStyle = 'rgba(10,18,32,0.95)'; ctx.fill()
    txt(ctx, label, (xa + xb) / 2, yB + 6, { color: '#FFD54F', fs: 7.2, weight: 900, align: 'center' })
  }
}

function drawStep0(ctx, L, G, t) {
  const x0 = G.x0
  const sx = x0 + 84
  const sy = G.stageTop + 6
  const ground = G.stageBot - 6
  drawBench(ctx, x0 - 4, G.stageRight + 4, ground, { dark: true, thick: 12 })
  drawRuler(ctx, sx + 40, sy, 1.3, SC, { dark: true })
  drawStand(ctx, { rodX: sx - 42, sx, sy, yGround: ground, dark: true })
  // 姿态
  const win = T0.SW1 - T0.SW0
  const tau = Math.max(0, Math.min(t - T0.SW0, win))
  const theta = t < T0.SW0 ? deg2rad(5) : deg2rad(5) * Math.cos(((2 * Math.PI) / R1.T) * tau)
  const pose = pendPose({ sx, sy, scale: SC, l: LST, theta })
  // 轨迹弧
  ctx.save()
  ctx.setLineDash([2.5, 3]); ctx.strokeStyle = 'rgba(100,181,246,0.45)'; ctx.lineWidth = 1.1
  const a = deg2rad(5)
  ctx.beginPath(); ctx.arc(sx, sy, pose.Lpx, Math.PI / 2 - a, Math.PI / 2 + a); ctx.stroke()
  ctx.restore()
  // 平衡位置
  ctx.save()
  ctx.setLineDash([3, 3]); ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 0.9
  ctx.beginPath(); ctx.moveTo(sx, sy + 6); ctx.lineTo(sx, sy + pose.Lpx + 16); ctx.stroke()
  ctx.restore()
  drawString(ctx, sx, sy, pose.bx, pose.by, pose.rpx, { dark: true })
  drawBob(ctx, pose.bx, pose.by, pose.rpx, { dark: true })
  // 标注
  ctx.fillStyle = '#FF8A80'
  ctx.beginPath(); ctx.arc(sx, sy, 1.9, 0, Math.PI * 2); ctx.fill()
  if (!L.clean) txt(ctx, 'O', sx - 7, sy + 1, { color: '#FF8A80', fs: 7.8, weight: 900, align: 'right' })
  dimLine(ctx, sx - 24, sy, sy + pose.lpx, L.clean ? '' : 'l = 1.00 m')
  // 摆角弧（标注移到舞台上方标签条，避免压住米尺）
  ctx.save()
  ctx.strokeStyle = '#FFB74D'; ctx.lineWidth = 1.1
  ctx.beginPath(); ctx.arc(sx, sy, 32, Math.PI / 2 - a, Math.PI / 2); ctx.stroke()
  ctx.restore()
  if (!L.clean) {
    topPills(ctx, G, [[`L = l + r = ${L1.toFixed(3)} m`, '#64B5F6'], ['θ₀ = 5°（≤ 5° 小角度）', '#FFB74D']], x0 + 2)
    // 摆球半径提示
    txt(ctx, 'd = 40 mm 钢球（r = 0.020 m）', sx - 34, ground - 22, { color: '#90A4AE', fs: 7.0, weight: 700 })
  }
  // 图线
  drawThetaGraph(ctx, x0 + 152, G.stageTop + 6, G.stageRight - (x0 + 152), 210, {
    tau, T: R1.T, th0: 5, win, showBracket: t >= T0.T1, active: t >= T0.SW0, clean: L.clean,
  })
  if (L.clean) return
  // 面板
  let y = headCard(ctx, G, 0)
  y += linesCard(ctx, G.panelX, y, PW, '① 摆长 L = 摆线 l + 摆球半径 r', [
    { t: `l = 1.00 m（悬点 O → 摆球顶端）`, col: '#CFD8DC', mono: true },
    { t: `r = d / 2 = 0.020 m（d = 40 mm 钢球）`, col: '#CFD8DC', mono: true },
    { t: `L = l + r = 1.020 m（悬点 O → 球心）`, col: '#64B5F6', mono: true, big: true },
  ]) + 6
  const L2 = [
    { t: 'θ₀ = 5° ≤ 5° ✓ 小角度', col: '#81C784' },
    { t: 'θ–t 图线是正弦曲线', col: '#64B5F6' },
    { t: 'F = −mg·sinθ ≈ −mg·θ → 简谐运动', col: '#CFD8DC' },
    { t: '同方向两次过最低点 = 1 个周期 T', col: '#FFD54F' },
  ].filter((_, i) => (i === 0 ? t >= T0.GO : i === 1 ? t >= T0.SW0 + 0.8 : i === 2 ? t >= T0.SW0 + 2.0 : t >= T0.T1))
  y += linesCard(ctx, G.panelX, y, PW, '② 小角度摆动 → 简谐运动', L2.length ? L2 : [{ t: '点「▶ 演示」观察摆球与 θ–t 图线…', col: '#607D8B' }]) + 6
  // 周期公式卡
  const ch = 72
  darkPanel(ctx, G.panelX, y, PW, ch)
  txt(ctx, '③ 周期公式', G.panelX + 11, y + 14, { color: '#FFD54F', fs: 9.6, weight: 900 })
  if (t >= T0.FORM) {
    txt(ctx, 'T = 2π√(L / g)', G.panelX + 11, y + 31, { color: '#FFE082', fs: 11.5, weight: 900, font: MONO })
    txt(ctx, `T = 2π√(${L1.toFixed(3)} / 9.80) = ${R1.T.toFixed(3)} s`, G.panelX + 11, y + 47, { color: '#A5D6A7', fs: 8.4, weight: 800, font: MONO })
    txt(ctx, '与摆球质量无关，与振幅无关（小角度）', G.panelX + 11, y + 61, { color: '#90A4AE', fs: 7.8, weight: 700 })
  } else {
    txt(ctx, '看左侧：量出 L → 数出一个周期 T → 找 T 与 L、g 的关系', G.panelX + 11, y + 40, { color: '#607D8B', fs: 7.8, weight: 700 })
  }
  y += ch + 6
  resultBox(ctx, G.panelX, y, PW, 30, t >= T0.CONC ? `T = 2π√(L/g) = ${R1.T.toFixed(3)} s（L = 1.020 m）` : 'T = ?（继续看演示）', { col: '#FFD54F', on: t >= T0.CONC, fs: 9.8 })
}

/* ================================================================== */
/* 第 ② 步：累积法测周期                                                */
/* ================================================================== */
function drawStep1(ctx, L, G, t) {
  const x0 = G.x0
  const sx = x0 + 82
  const sy = G.stageTop + 6
  const ground = G.stageBot - 6
  drawBench(ctx, x0 - 4, G.stageRight + 4, ground, { dark: true, thick: 12 })
  drawRuler(ctx, sx + 42, sy, 1.3, SC, { dark: true })
  drawStand(ctx, { rodX: sx - 42, sx, sy, yGround: ground, dark: true })
  // 时间轴：真实 τ
  const u = clamp01((t - T1.RUN0) / T1_SCREEN)
  const tau = t < T1.RUN0 ? 0 : u * TL1.tStop
  const sw = swingState(R1, tau)
  const theta = t < T1.RUN0 ? deg2rad(5) : sw.theta
  const pose = pendPose({ sx, sy, scale: SC, l: LST, theta })
  // 轨迹弧
  ctx.save()
  ctx.setLineDash([2.5, 3]); ctx.strokeStyle = 'rgba(100,181,246,0.35)'; ctx.lineWidth = 1.1
  const a = deg2rad(5)
  ctx.beginPath(); ctx.arc(sx, sy, pose.Lpx, Math.PI / 2 - a, Math.PI / 2 + a); ctx.stroke()
  ctx.restore()
  // 最低点竖线（计时线）
  const lowY = sy + pose.Lpx
  ctx.save()
  ctx.strokeStyle = sw.started ? 'rgba(129,199,132,0.75)' : 'rgba(255,255,255,0.25)'
  ctx.lineWidth = 1.1
  ctx.setLineDash([4, 3])
  ctx.beginPath(); ctx.moveTo(sx, lowY + 8); ctx.lineTo(sx, lowY + 46); ctx.stroke()
  ctx.restore()
  if (!L.clean) txt(ctx, '最低点（计时线）', sx, lowY + 58, { color: sw.started ? '#81C784' : '#90A4AE', fs: 7.4, weight: 800, align: 'center' })
  drawString(ctx, sx, sy, pose.bx, pose.by, pose.rpx, { dark: true })
  drawBob(ctx, pose.bx, pose.by, pose.rpx, { dark: true, glow: 0 })
  ctx.fillStyle = '#FF8A80'
  ctx.beginPath(); ctx.arc(sx, sy, 1.9, 0, Math.PI * 2); ctx.fill()
  if (!L.clean) txt(ctx, 'O', sx - 7, sy + 1, { color: '#FF8A80', fs: 7.8, weight: 900, align: 'right' })
  dimLine(ctx, sx - 24, sy, sy + pose.lpx, L.clean ? '' : 'l = 1.00 m')
  if (!L.clean) topPills(ctx, G, [[`L = l + r = ${L1.toFixed(3)} m`, '#64B5F6'], ['θ₀ = 5°', '#FFB74D'], [`数 ${R1.n} 次全振动`, '#81C784']], x0 + 2)

  // ---------------- 右侧舞台：停表 + 计数 ----------------
  const zx = x0 + 152
  const zw = G.stageRight - zx
  const zc = zx + zw / 2
  // 机械停表表盘
  const hand = -Math.PI / 2 + (2 * Math.PI * ((sw.stopwatch % 60) / 60))
  drawStopwatch(ctx, zc, G.stageTop + 58, 40, { dark: true, startAngle: hand })
  // 数字读数卡
  const dy = G.stageTop + 108
  darkPanel(ctx, zx, dy, zw, 68)
  if (!L.clean) txt(ctx, '停表读数 t（读数到 0.01 s）', zx + 10, dy + 13, { color: '#90A4AE', fs: 8.0, weight: 800 })
  const tShow = t < T1.RUN0 ? '0.00' : sw.stopwatch.toFixed(2)
  txt(ctx, `${tShow} s`, zx + 10, dy + 34, { color: sw.started ? '#FFD54F' : '#78909C', fs: 17.5, weight: 900, font: MONO })
  txt(ctx, `全振动 ${sw.count} / ${R1.n}`, zx + zw - 10, dy + 34, { color: '#ECEFF1', fs: 10.5, weight: 900, font: MONO, align: 'right' })
  // 进度条
  const pbw = zw - 20
  rr(ctx, zx + 10, dy + 52, pbw, 5, 2.5)
  ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fill()
  if (tau > 0) {
    rr(ctx, zx + 10, dy + 52, Math.max(1, pbw * clamp01(tau / TL1.tStop)), 5, 2.5)
    ctx.fillStyle = t >= T1.STOP ? '#81C784' : '#FFB74D'; ctx.fill()
  }
  // 30 个计数格（10 × 3）
  const gy0 = dy + 78
  const cw = 14
  const cg = 3
  const gridW = 10 * cw + 9 * cg
  const gx0 = zx + (zw - gridW) / 2
  for (let i = 0; i < R1.n; i += 1) {
    const col = i % 10
    const row = Math.floor(i / 10)
    const cx = gx0 + col * (cw + cg)
    const cy = gy0 + row * (9 + cg)
    rr(ctx, cx, cy, cw, 9, 2)
    const lit = i < sw.count
    ctx.fillStyle = lit ? (sw.count >= R1.n ? '#66BB6A' : '#FFB74D') : 'rgba(255,255,255,0.07)'
    ctx.fill()
    ctx.strokeStyle = lit ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.14)'
    ctx.lineWidth = 0.7
    ctx.stroke()
  }
  if (!L.clean) {
    txt(ctx, sw.started ? (sw.stopped ? '已停表 ✓ 数满 30 次全振动' : '计时中：同方向过一次最低点 +1') : '待释放：第一次过最低点才按表', zc, gy0 + 3 * 12 + 10, { color: sw.started ? (sw.stopped ? '#81C784' : '#FFB74D') : '#90A4AE', fs: 7.6, weight: 800, align: 'center' })
    txt(ctx, `画面加速 ×${TL1.speed.toFixed(1)}（真实 ${TL1.tStop.toFixed(1)} s → 画面 ${TL1.screen} s，非真实时间）`, zc, gy0 + 3 * 12 + 23, { color: '#78909C', fs: 6.8, weight: 700, align: 'center' })
  }

  // ---------------- 面板 ----------------
  if (L.clean) return
  let y = headCard(ctx, G, 1)
  const L1c = [
    { t: '从摆球过最低点（同方向）起表', col: t >= T1.GO ? '#CFD8DC' : '#455A64' },
    { t: `数满 ${R1.n} 次全振动 → 停表读数 t`, col: t >= T1.REL ? '#CFD8DC' : '#455A64' },
    { t: 'T = t / n', col: t >= T1.RUN0 ? '#FFE082' : '#455A64', big: true, mono: true },
  ]
  y += linesCard(ctx, G.panelX, y, PW, '② 累积法测周期：数 30 次全振动', L1c) + 6
  // 实时读数
  const lh = 66
  rr(ctx, G.panelX, y, PW, lh, 11)
  ctx.fillStyle = t >= T1.STOP ? 'rgba(27,94,32,0.42)' : 'rgba(255,255,255,0.05)'; ctx.fill()
  ctx.strokeStyle = t >= T1.STOP ? 'rgba(129,199,132,0.85)' : 'rgba(255,255,255,0.12)'; ctx.lineWidth = t >= T1.STOP ? 1.5 : 1; ctx.stroke()
  txt(ctx, '③ 停表与周期（实时）', G.panelX + 11, y + 14, { color: t >= T1.STOP ? '#C8E6C9' : '#90A4AE', fs: 9.6, weight: 900 })
  txt(ctx, `t = ${tShow} s`, G.panelX + 11, y + 34, { color: t >= T1.RUN0 ? '#FFD54F' : '#607D8B', fs: 13.5, weight: 900, font: MONO })
  txt(ctx, `n = ${sw.count} / ${R1.n}`, G.panelX + PW - 12, y + 34, { color: '#ECEFF1', fs: 10.5, weight: 900, font: MONO, align: 'right' })
  if (t >= T1.STOP) {
    txt(ctx, `T = t/n = ${R1.t.toFixed(2)}/${R1.n} = ${R1.Tmeas.toFixed(3)} s`, G.panelX + 11, y + 52, { color: '#A5D6A7', fs: 9.0, weight: 800, font: MONO })
  } else {
    txt(ctx, '停表读数 ÷ 全振动次数 = 周期 T', G.panelX + 11, y + 52, { color: '#607D8B', fs: 8.0, weight: 700 })
  }
  y += lh + 6
  if (t >= T1.CALC) {
    y += linesCard(ctx, G.panelX, y, PW, '④ 代入求 g', [
      { t: `g = 4π²L / T² = 4π²×${L1.toFixed(3)} / ${R1.Tmeas.toFixed(3)}²`, col: '#A5D6A7', mono: true },
      { t: `g = ${R1.g.toFixed(2)} m/s²（与 9.80 差 ${signed(R1.errPct)}%）`, col: '#FFE082', mono: true, big: true },
      { t: '误差来源：按表比真实时刻晚 0.15 s（读到 0.01 s）', col: '#90A4AE', fs: 7.8 },
    ]) + 6
  }
  if (t >= T1.CONC) {
    // 对比：测 1 次 vs 30 次
    const ch2 = 92
    darkPanel(ctx, G.panelX, y, PW, ch2)
    txt(ctx, '⑤ 为什么测 30 次，而不是 1 次？', G.panelX + 11, y + 14, { color: '#FFD54F', fs: 9.4, weight: 900 })
    const rows = [
      { name: '只测 1 次', err: Math.abs(ONE.errPct), gv: ONE.g, col: '#EF5350' },
      { name: '数 30 次', err: Math.abs(R1.errPct), gv: R1.g, col: '#66BB6A' },
    ]
    rows.forEach((r, i) => {
      const ry = y + 32 + i * 22
      txt(ctx, r.name, G.panelX + 11, ry, { color: r.col, fs: 8.4, weight: 900 })
      const bx = G.panelX + 62
      const bwMax = PW - 62 - 62
      rr(ctx, bx, ry - 5, bwMax, 10, 5)
      ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill()
      rr(ctx, bx, ry - 5, Math.max(3, bwMax * clamp01(r.err / 15)), 10, 5)
      ctx.fillStyle = r.col; ctx.fill()
      txt(ctx, `${r.err.toFixed(1)}%`, G.panelX + PW - 11, ry, { color: r.col, fs: 8.6, weight: 900, font: MONO, align: 'right' })
      txt(ctx, `t = ${i === 0 ? ONE.t.toFixed(2) : R1.t.toFixed(2)} s → g = ${r.gv.toFixed(2)}`, G.panelX + 11, ry + 11, { color: '#90A4AE', fs: 7.0, weight: 700, font: MONO })
    })
    y += ch2 + 6
  }
  resultBox(ctx, G.panelX, y, PW, 30, t >= T1.CONC ? `T = ${R1.Tmeas.toFixed(3)} s → g = ${R1.g.toFixed(2)} m/s²` : 'T = t / n → g = 4π²L/T²', { col: '#FFD54F', on: t >= T1.CONC, fs: 9.6 })
}

/* ================================================================== */
/* 第 ③ 步：T²–L 图线                                                   */
/* ================================================================== */
function drawStep2(ctx, L, G, t) {
  const x0 = G.x0
  const sx = x0 + 84
  const sy = G.stageTop + 6
  const ground = G.stageBot - 6
  const nPts = T2.P.filter((p) => t >= p).length
  const curI = nPts === 0 ? 0 : nPts - 1
  const li = LENGTH_STEPS[curI]
  const tI = IDEAL[curI]
  const tStart = curI === 0 ? T2.GO : T2.P[curI]
  const tauL = Math.max(0, t - tStart)
  const theta = deg2rad(5) * Math.cos(((2 * Math.PI) / tI.T) * tauL)
  drawBench(ctx, x0 - 4, G.stageRight + 4, ground, { dark: true, thick: 12 })
  drawStand(ctx, { rodX: sx - 42, sx, sy, yGround: ground, dark: true })
  const pose = pendPose({ sx, sy, scale: SC, l: li, theta })
  // 轨迹弧
  ctx.save()
  ctx.setLineDash([2.5, 3]); ctx.strokeStyle = 'rgba(100,181,246,0.35)'; ctx.lineWidth = 1.1
  const a = deg2rad(5)
  ctx.beginPath(); ctx.arc(sx, sy, pose.Lpx, Math.PI / 2 - a, Math.PI / 2 + a); ctx.stroke()
  ctx.restore()
  drawString(ctx, sx, sy, pose.bx, pose.by, pose.rpx, { dark: true })
  drawBob(ctx, pose.bx, pose.by, pose.rpx, { dark: true })
  ctx.fillStyle = '#FF8A80'
  ctx.beginPath(); ctx.arc(sx, sy, 1.9, 0, Math.PI * 2); ctx.fill()
  if (!L.clean) txt(ctx, 'O', sx - 7, sy + 1, { color: '#FF8A80', fs: 7.8, weight: 900, align: 'right' })
  dimLine(ctx, sx - 24, sy, sy + pose.lpx, L.clean ? '' : `l = ${li.toFixed(2)} m`)
  if (!L.clean) {
    topPills(ctx, G, [['θ₀ = 5°（同一摆球，只改摆长 l）', '#81C784']], x0 + 2)
    // 左下角：当前这组的读数
    darkPanel(ctx, x0 + 6, G.stageBot - 78, 142, 62)
    txt(ctx, `第 ${curI + 1} / 4 组（θ₀ = 5°）`, x0 + 16, G.stageBot - 66, { color: '#FFD54F', fs: 8.2, weight: 900 })
    txt(ctx, `L = ${tI.L.toFixed(2)} m`, x0 + 16, G.stageBot - 50, { color: '#64B5F6', fs: 9.4, weight: 900, font: MONO })
    txt(ctx, `T = ${tI.T.toFixed(3)} s → T² = ${tI.T2.toFixed(2)} s²`, x0 + 16, G.stageBot - 34, { color: '#ECEFF1', fs: 8.4, weight: 800, font: MONO })
  }

  // ---------------- 图线 ----------------
  const gx = x0 + 152
  const gy = G.stageTop + 6
  const gw = G.stageRight - gx
  const gh = G.stageBot - gy
  darkPanel(ctx, gx, gy, gw, gh)
  if (!L.clean) txt(ctx, 'T²–L 图线（同摆球、θ₀ = 5°）', gx + 10, gy + 14, { color: '#ECEFF1', fs: 9.2, weight: 900 })
  const px = gx + 32
  const py = gy + (L.clean ? 14 : 28)
  const pw = gw - 32 - 12
  const ph = gh - (L.clean ? 14 : 28) - 26 - (L.clean ? 18 : 26)
  const xMax = 1.3
  const yMax = 5.2
  const X = (v) => px + pw * (v / xMax)
  const Y = (v) => py + ph * (1 - v / yMax)
  ctx.save()
  ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.lineWidth = 0.7
  for (let v = 0.2; v < xMax; v += 0.2) { ctx.beginPath(); ctx.moveTo(X(v), py); ctx.lineTo(X(v), py + ph); ctx.stroke() }
  for (let v = 1; v < yMax; v += 1) { ctx.beginPath(); ctx.moveTo(px, Y(v)); ctx.lineTo(px + pw, Y(v)); ctx.stroke() }
  ctx.strokeStyle = 'rgba(255,255,255,0.40)'; ctx.lineWidth = 1
  ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py + ph); ctx.lineTo(px + pw, py + ph); ctx.stroke()
  ctx.restore()
  if (!L.clean) txt(ctx, 'T² / s²', px - 4, py - 10, { color: '#90A4AE', fs: 6.8, weight: 700, align: 'left' })
  // 横轴标注移入绘图区右下角：原先与「1.2」刻度叠字
  if (!L.clean) txt(ctx, 'L / m', px + pw - 3, py + ph - 5, { color: '#90A4AE', fs: 6.8, weight: 700, align: 'right' })
  ;[0, 1, 2, 3, 4, 5].forEach((v) => txt(ctx, `${v}`, px - 5, Y(v), { color: '#78909C', fs: 6.4, weight: 700, font: MONO, align: 'right' }))
  ;[0.4, 0.8, 1.2].forEach((v) => txt(ctx, v.toFixed(1), X(v), py + ph + 9, { color: '#78909C', fs: 6.4, weight: 700, font: MONO, align: 'center' }))
  // 拟合直线（过原点，逐渐画出）
  if (t >= T2.FIT0) {
    const uf = clamp01((t - T2.FIT0) / (T2.FIT1 - T2.FIT0))
    const xEnd = xMax * uf
    ctx.save()
    ctx.strokeStyle = '#81C784'; ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(X(0), Y(0))
    ctx.lineTo(X(xEnd), Y(FIT.slope * xEnd))
    ctx.stroke()
    ctx.restore()
    if (uf >= 1 && !L.clean) {
      txt(ctx, `T² = (4π²/g)·L　斜率 k = ${FIT.slope.toFixed(2)} s²/m`, gx + 12, py + ph - 34, { color: '#A5D6A7', fs: 7.6, weight: 800, font: MONO })
    }
  }
  // 数据点
  for (let i = 0; i < nPts; i += 1) {
    const p = IDEAL[i]
    const cx = X(p.L)
    const cy = Y(p.T2)
    const age = t - T2.P[i]
    if (age < 0.7) {
      ctx.save()
      ctx.strokeStyle = hexA('#FFD54F', Math.max(0, 0.9 - age * 1.2)); ctx.lineWidth = 1.5
      ctx.beginPath(); ctx.arc(cx, cy, 4 + age * 12, 0, Math.PI * 2); ctx.stroke()
      ctx.restore()
    }
    ctx.fillStyle = '#FFD54F'
    ctx.beginPath(); ctx.arc(cx, cy, 3.3, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 0.9; ctx.stroke()
    txt(ctx, `${i + 1}`, cx + 5, cy - 6, { color: '#FFE082', fs: 7.0, weight: 900, font: MONO })
  }
  // 斜率三角形
  if (t >= T2.SLOPE) {
    const xa = 0.4
    const xb = xa + KM
    const ya = FIT.slope * xa
    const yb = FIT.slope * xb
    ctx.save()
    ctx.strokeStyle = '#FF8A65'; ctx.lineWidth = 1.4
    ctx.setLineDash([4, 3])
    ctx.beginPath()
    ctx.moveTo(X(xa), Y(ya)); ctx.lineTo(X(xb), Y(ya)); ctx.lineTo(X(xb), Y(yb))
    ctx.stroke()
    ctx.restore()
    if (!L.clean) {
      txt(ctx, `ΔL = ${KM.toFixed(2)} m`, (X(xa) + X(xb)) / 2, Y(ya) + 10, { color: '#FF8A65', fs: 6.8, weight: 900, align: 'center', font: MONO })
      ctx.save()
      ctx.translate(X(xb) - 7, (Y(ya) + Y(yb)) / 2)
      ctx.rotate(-Math.PI / 2)
      txt(ctx, `ΔT² = ${DTT2.toFixed(2)} s²`, 0, 0, { color: '#FF8A65', fs: 6.8, weight: 900, align: 'center', font: MONO })
      ctx.restore()
    }
  }
  // 结果条
  if (!L.clean) resultBox(ctx, gx + 8, gy + gh - 24, gw - 16, 19, t >= T2.SLOPE ? `k = ${FIT.slope.toFixed(2)} s²/m → g = 4π²/k = ${G_TRUE.toFixed(2)} m/s²` : '4 个点 → 拟合过原点直线 → 求斜率 k', { col: '#FFD54F', on: t >= T2.SLOPE, fs: 8.4 })

  // ---------------- 面板 ----------------
  if (L.clean) return
  let y = headCard(ctx, G, 2)
  const rows = []
  for (let i = 0; i < nPts; i += 1) {
    const p = IDEAL[i]
    rows.push({ t: `l ${LENGTH_STEPS[i].toFixed(2)} → L ${p.L.toFixed(2)} m：T ${p.T.toFixed(3)} s，T² ${p.T2.toFixed(2)}`, col: '#CFD8DC', mono: true, fs: 8.0 })
  }
  if (rows.length === 0) rows.push({ t: '点「▶ 演示」：摆长逐次变长，图上依次描点…', col: '#607D8B', fs: 8.2 })
  y += linesCard(ctx, G.panelX, y, PW, '③ 改变摆长 l 测 4 组（控制变量）', rows, { lh: 13.4 }) + 6
  const rows2 = []
  if (t >= T2.FIT0) rows2.push({ t: '4 个点在一条过原点的直线上：T² ∝ L', col: '#81C784', fs: 8.4 })
  if (t >= T2.SLOPE) {
    rows2.push({ t: `k = ΔT²/ΔL = ${DTT2.toFixed(2)} / 0.80 = ${FIT.slope.toFixed(2)} s²/m`, col: '#FFE082', mono: true, big: true, fs: 9.2 })
    rows2.push({ t: `g = 4π²/k = 4π² / ${FIT.slope.toFixed(2)} = ${G_TRUE.toFixed(2)} m/s²`, col: '#FFE082', mono: true, big: true, fs: 9.2 })
    rows2.push({ t: 'T² = (4π²/g)·L  ⇔  T = 2π√(L/g)', col: '#A5D6A7', mono: true, fs: 8.0 })
  } else if (t >= T2.FIT0) {
    rows2.push({ t: '正在画拟合直线…', col: '#90A4AE', fs: 8.2 })
  } else {
    rows2.push({ t: '描点完成 → 连成光滑直线 → 求斜率', col: '#607D8B', fs: 8.2 })
  }
  y += linesCard(ctx, G.panelX, y, PW, '④ 图线 → 斜率 → 求 g', rows2, { lh: 13.8 }) + 6
  // 小对照卡
  const ch = 46
  darkPanel(ctx, G.panelX, y, PW, ch)
  txt(ctx, '⑤ 图线为什么过原点？', G.panelX + 11, y + 14, { color: '#FFD54F', fs: 9.2, weight: 900 })
  txt(ctx, 'T² = (4π²/g)·L：L = 0 → T = 0；横轴要用 L（含 r）', G.panelX + 11, y + 31, { color: '#CFD8DC', fs: 7.8, weight: 700 })
  y += ch + 6
  resultBox(ctx, G.panelX, y, PW, 30, t >= T2.CONC ? `g = 4π²/k = ${G_TRUE.toFixed(2)} m/s²（k = ${FIT.slope.toFixed(2)} s²/m）` : 'g = ?（继续看演示）', { col: '#FFD54F', on: t >= T2.CONC, fs: 9.4 })
}

/* ================================================================== */
/* 第 ④ 步：误差与易错                                                  */
/* ================================================================== */
function drawWaveMini(ctx, x, y, w, h, { tau, T5, T20, win, active, clean }) {
  darkPanel(ctx, x, y, w, h)
  if (!clean) txt(ctx, 'θ–t 对比：5°（绿）vs 20°（橙）', x + 10, y + 13, { color: '#ECEFF1', fs: 8.4, weight: 900 })
  const px = x + 10
  const py = y + (clean ? 10 : 24)
  const pw = w - 20
  const ph = h - (clean ? 10 : 24) - (clean ? 12 : 36)
  const yM = 22
  const X = (sv) => px + pw * (sv / win)
  const Y = (d) => py + ph * (1 - (d + yM) / (2 * yM))
  ctx.save()
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 0.8
  ctx.beginPath(); ctx.moveTo(px, Y(0)); ctx.lineTo(px + pw, Y(0)); ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'
  ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py + ph); ctx.stroke()
  ctx.restore()
  if (!clean) {
    txt(ctx, '+20°', px + 2, Y(20) + 7, { color: '#78909C', fs: 6.0, weight: 700, align: 'left' })
    txt(ctx, '0', px + 3, Y(0) - 6, { color: '#78909C', fs: 6.0, weight: 700 })
    txt(ctx, 't', px + pw, py + ph - 4, { color: '#78909C', fs: 6.4, weight: 700, align: 'right' })
  }
  if (active && tau > 0) {
    const drawOne = (color, T, amp) => {
      ctx.save()
      ctx.strokeStyle = color; ctx.lineWidth = 1.6; ctx.lineJoin = 'round'
      ctx.beginPath()
      const N = 150
      for (let i = 0; i <= N; i += 1) {
        const sv = (tau * i) / N
        const d = amp * Math.cos((2 * Math.PI * sv) / T)
        if (i === 0) ctx.moveTo(X(sv), Y(d)); else ctx.lineTo(X(sv), Y(d))
      }
      ctx.stroke()
      ctx.restore()
    }
    drawOne('#66BB6A', T5, 5)
    drawOne('#FFB74D', T20, 20)
  }
  // 说明拆两行并限制在卡片宽度内（原先一行居中超出卡片左右边界）
  if (!clean) {
    const w1 = `3 个周期：20° 用 ${(3 * T20).toFixed(2)} s，5° 用 ${(3 * T5).toFixed(2)} s`
    const w2 = `相差 ${(3 * (T20 - T5)).toFixed(3)} s → 大摆角周期更大`
    txt(ctx, w1, x + w / 2, y + h - 19, { color: '#FFB74D', fs: fitFs(ctx, w1, 6.6, w - 14, MONO), weight: 800, align: 'center', font: MONO })
    txt(ctx, w2, x + w / 2, y + h - 8, { color: '#90A4AE', fs: fitFs(ctx, w2, 6.4, w - 14, FONT), weight: 700, align: 'center' })
  }
}

function drawStep3(ctx, L, G, t) {
  const x0 = G.x0
  const sx = x0 + 100
  const sy = G.stageTop + 6
  const ground = G.stageBot - 6
  drawBench(ctx, x0 - 4, G.stageRight + 4, ground, { dark: true, thick: 12 })
  drawStand(ctx, { rodX: sx - 42, sx, sy, yGround: ground, dark: true })
  // 两只摆：θ₀ = 20°（主摆，橙）与 θ₀ = 5°（绿，贴着中线微摆）
  const win = T3.SW1 - T3.SW0
  const tau = Math.max(0, Math.min(t - T3.SW0, win))
  const th20 = t < T3.SW0 ? deg2rad(20) : deg2rad(20) * Math.cos(((2 * Math.PI) / R20.T) * tau)
  const th5 = t < T3.SW0 ? deg2rad(5) : deg2rad(5) * Math.cos(((2 * Math.PI) / R1.T) * tau)
  const p20 = pendPose({ sx, sy, scale: SC, l: LST, theta: th20 })
  const p5 = pendPose({ sx, sy, scale: SC, l: LST, theta: th5 })
  // 轨迹弧
  ctx.save()
  ctx.setLineDash([2.5, 3])
  ctx.strokeStyle = 'rgba(255,183,77,0.45)'; ctx.lineWidth = 1.1
  ctx.beginPath(); ctx.arc(sx, sy, p20.Lpx, Math.PI / 2 - deg2rad(20), Math.PI / 2 + deg2rad(20)); ctx.stroke()
  ctx.strokeStyle = 'rgba(102,187,106,0.55)'
  ctx.beginPath(); ctx.arc(sx, sy, p20.Lpx, Math.PI / 2 - deg2rad(5), Math.PI / 2 + deg2rad(5)); ctx.stroke()
  ctx.restore()
  // 平衡位置
  ctx.save()
  ctx.setLineDash([3, 3]); ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 0.9
  ctx.beginPath(); ctx.moveTo(sx, sy + 6); ctx.lineTo(sx, sy + p20.Lpx + 14); ctx.stroke()
  ctx.restore()
  drawString(ctx, sx, sy, p5.bx, p5.by, p5.rpx, { dark: true })
  drawString(ctx, sx, sy, p20.bx, p20.by, p20.rpx, { dark: true })
  drawBob(ctx, p5.bx, p5.by, p5.rpx, { dark: true })
  drawBob(ctx, p20.bx, p20.by, p20.rpx, { dark: true })
  ctx.fillStyle = '#FF8A80'
  ctx.beginPath(); ctx.arc(sx, sy, 1.9, 0, Math.PI * 2); ctx.fill()
  if (!L.clean) txt(ctx, 'O', sx - 7, sy + 1, { color: '#FF8A80', fs: 7.8, weight: 900, align: 'right' })
  if (!L.clean) topPills(ctx, G, [[`L = l + r = ${L1.toFixed(3)} m（两摆相同）`, '#64B5F6'], ['θ₀ = 20°（橙） vs 5°（绿）', '#FFB74D']], x0 + 2)
  // 摆角标记
  ctx.save()
  ctx.strokeStyle = '#FFB74D'; ctx.lineWidth = 1.1
  ctx.beginPath(); ctx.arc(sx, sy, 40, Math.PI / 2 - deg2rad(20), Math.PI / 2); ctx.stroke()
  ctx.restore()
  if (!L.clean) {
    txt(ctx, 'θ₀ = 20° ✗', sx + 30, sy + 34, { color: '#FFB74D', fs: 7.8, weight: 900 })
    txt(ctx, 'θ₀ = 5° ✓', sx - 4, sy + 64, { color: '#81C784', fs: 7.6, weight: 900, align: 'right' })
  }

  // ---------------- 右侧舞台：对比卡 + 波形 ----------------
  const zx = x0 + 206
  const zw = G.stageRight - zx
  if (!L.clean) {
    // 卡 A：5°
    darkPanel(ctx, zx, G.stageTop + 4, zw, 66)
    ctx.fillStyle = '#66BB6A'; rr(ctx, zx + 8, G.stageTop + 12, 3, 12, 1.5); ctx.fill()
    txt(ctx, '小角度 5° ✓', zx + 15, G.stageTop + 18, { color: '#81C784', fs: 8.4, weight: 900 })
    txt(ctx, `T = ${R1.T.toFixed(3)} s`, zx + 8, G.stageTop + 34, { color: '#ECEFF1', fs: 8.6, weight: 800, font: MONO })
    txt(ctx, `g测 = ${R1.g.toFixed(2)} m/s²`, zx + 8, G.stageTop + 47, { color: '#FFE082', fs: 8.6, weight: 900, font: MONO })
    txt(ctx, `${signed(R1.errPct)}%`, zx + 8, G.stageTop + 60, { color: '#81C784', fs: 7.6, weight: 800, font: MONO })
    // 卡 B：20°
    darkPanel(ctx, zx, G.stageTop + 76, zw, 66)
    ctx.fillStyle = '#EF5350'; rr(ctx, zx + 8, G.stageTop + 84, 3, 12, 1.5); ctx.fill()
    txt(ctx, '大摆角 20° ✗', zx + 15, G.stageTop + 90, { color: '#EF9A9A', fs: 8.4, weight: 900 })
    txt(ctx, `T = ${R20.T.toFixed(3)} s（+0.7%）`, zx + 8, G.stageTop + 106, { color: '#ECEFF1', fs: 8.2, weight: 800, font: MONO })
    txt(ctx, `g测 = ${R20.g.toFixed(2)} m/s²`, zx + 8, G.stageTop + 119, { color: '#FFE082', fs: 8.6, weight: 900, font: MONO })
    txt(ctx, `${signed(R20.errPct)}% ✗ 偏小`, zx + 8, G.stageTop + 132, { color: '#EF9A9A', fs: 7.6, weight: 800, font: MONO })
  }
  // 波形对比
  drawWaveMini(ctx, zx, G.stageTop + (L.clean ? 4 : 150), zw, 128, { tau, T5: R1.T, T20: R20.T, win, active: t >= T3.SW0, clean: L.clean })
  // 下方说明
  if (!L.clean) txt(ctx, '同时释放：大摆角周期更大 → 越摆越落后', zx + zw / 2, G.stageTop + 292, { color: '#90A4AE', fs: 7.0, weight: 700, align: 'center' })

  // ---------------- 面板 ----------------
  if (L.clean) return
  let y = headCard(ctx, G, 3)
  const errs = [
    { on: t >= T3.C1, a: '摆角 20° > 5°', b: 'T 偏大 0.7% → g 偏小约 1.5%', col: '#EF9A9A' },
    { on: t >= T3.C2, a: '摆长只量线长（忘加 r）', b: `L′ = 1.000 m → g 偏小 ${((1 - NO_R / R1.g) * 100).toFixed(1)}%`, col: '#EF9A9A' },
    { on: t >= T3.LIST, a: '半周期当 1 次全振动', b: 'T 只有一半 → g 偏大 4 倍', col: '#EF9A9A' },
    { on: t >= T3.LIST + 0.6, a: '最高点起表 / 数错次数', b: 't 偏大或偏小 → g 偏小或偏大', col: '#EF9A9A' },
  ]
  const eh = 24 + errs.length * 22 + 4
  darkPanel(ctx, G.panelX, y, PW, eh)
  txt(ctx, '④ 常见错误 → 对 g 的影响', G.panelX + 11, y + 14, { color: '#FFD54F', fs: 9.6, weight: 900 })
  errs.forEach((r, i) => {
    const ry = y + 22 + i * 22
    rr(ctx, G.panelX + 7, ry, PW - 14, 20, 6)
    ctx.fillStyle = r.on ? 'rgba(255,235,238,0.12)' : 'rgba(255,255,255,0.035)'; ctx.fill()
    ctx.strokeStyle = r.on ? 'rgba(239,154,154,0.5)' : 'rgba(255,255,255,0.07)'; ctx.lineWidth = 0.8; ctx.stroke()
    txt(ctx, r.a, G.panelX + 14, ry + 7.5, { color: r.on ? r.col : '#546E7A', fs: 8.0, weight: 900 })
    txt(ctx, r.b, G.panelX + 14, ry + 15.5, { color: r.on ? '#CFD8DC' : '#455A64', fs: 7.2, weight: 700 })
  })
  y += eh + 6
  // 数据对照表
  if (t >= T3.C2) {
    y += linesCard(ctx, G.panelX, y, PW, '⑤ 数值对照（同一 L = 1.020 m）', [
      { t: `θ₀ = 5°：T = ${R1.T.toFixed(3)} s → g = ${R1.g.toFixed(2)} m/s²`, col: '#A5D6A7', mono: true, fs: 8.0 },
      { t: `θ₀ = 20°：T = ${R20.T.toFixed(3)} s → g = ${R20.g.toFixed(2)} m/s²`, col: '#EF9A9A', mono: true, fs: 8.0 },
      { t: `忘加 r：L′ = 1.000 m → g′ = ${NO_R.toFixed(2)} m/s²`, col: '#EF9A9A', mono: true, fs: 8.0 },
    ]) + 6
  }
  if (t >= T3.CONC) {
    y += linesCard(ctx, G.panelX, y, PW, '✅ 正确操作（把 g 测准）', [
      { t: '① L = l + r：悬点 O → 摆球球心（+0.020 m）', col: '#CFD8DC', fs: 8.2 },
      { t: '② θ₀ ≤ 5°：小角度释放，摆球不碰米尺', col: '#CFD8DC', fs: 8.2 },
      { t: '③ 最低点起表，数 30 次全振动 → T = t/n', col: '#CFD8DC', fs: 8.2 },
      { t: '④ 改摆长测 4 组 → 作 T²–L 图 → g = 4π²/k', col: '#FFE082', fs: 8.2 },
    ]) + 6
  }
  resultBox(ctx, G.panelX, y, PW, 30, t >= T3.CONC ? 'θ₀ ≤ 5°、L = l + r → g 才测得准' : '继续看：误差会怎样影响 g？', { col: t >= T3.CONC ? '#81C784' : '#FFD54F', on: t >= T3.CONC, fs: 9.6 })
}

/* ================================================================== */
/* 主绘制                                                              */
/* ================================================================== */
function drawScene(ctx, L, step, t) {
  const G = pdGeom(L, L.clean ? { panel: false, panelW: 0 } : undefined)
  drawGvDarkSpace(ctx, L)
  if (!L.clean) {
    drawTopBar(ctx, L, G, TOP_TITLE[step], CHIPS[step])
    // 底部旁白字幕：按演示进度切换 STEP_CANVAS 的 4 句要点
    const ci = Math.min(STEP_CANVAS[step].length - 1, Math.floor((t / DUR[step]) * STEP_CANVAS[step].length))
    const cap = `▸ ${STEP_CANVAS[step][ci]}`
    const capFs = fitFs(ctx, cap, 9.0, L.right - L.left - 52 - PW - 16)
    txt(ctx, cap, L.left + 16, L.top + L.H - 16, { color: '#B0BEC5', fs: capFs, weight: 700 })
  }
  if (step === 0) drawStep0(ctx, L, G, t)
  else if (step === 1) drawStep1(ctx, L, G, t)
  else if (step === 2) drawStep2(ctx, L, G, t)
  else drawStep3(ctx, L, G, t)
}

/* ================================================================== */
/* 组件                                                                */
/* ================================================================== */
export default function PendulumScene() {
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
        const L0 = pdLayout(w, h)
        const L = cleanRef.current ? { ...L0, clean: true } : L0
        const sc = L.k * dpr
        ctx.save()
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        ctx.setTransform(sc, 0, 0, sc, canvas.width / 2, canvas.height / 2)
        try {
          drawScene(ctx, L, s.step, s.t)
        } catch (err) {
          ctx.fillStyle = '#FF8A80'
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
    '▶ 演示：L = 1.020 m 的单摆从 θ₀ = 5° 释放，描出 θ–t 图线',
    '▶ 演示：累积法测周期 —— 数 30 次全振动，停表读数 t',
    '▶ 演示：4 个摆长的点落到 T²–L 图上，拟合直线求 g',
    '▶ 演示：θ₀ = 5° 与 20° 同时释放，比周期与测得的 g',
  ]
  const PRIMARY_RUN = [
    '正在演示：单摆摆动，θ–t 正弦曲线正在描出…',
    '正在演示：从最低点起表，数 30 次全振动…',
    '正在演示：摆长逐次变长，T²–L 图线描点、拟合…',
    '正在演示：两只摆同时释放，大摆角越摆越落后…',
  ]
  const primaryLabel = !s.run ? PRIMARY_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]
  const CLEAN_IDLE = [
    '▶ 演示：单摆释放 → θ–t 正弦',
    '▶ 演示：数 30 次全振动测 T',
    '▶ 演示：4 组数据描点拟合求 g',
    '▶ 演示：5° vs 20° 误差对比',
  ]
  const cleanPrimaryLabel = !s.run ? CLEAN_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]

  // 侧栏 live 卡（3 项；不提前剧透）—— 第 4 项为手机横屏用的短标签
  const GOLD_D = '#B26A00' // 金色在白底上对比不足，侧栏用深金
  let liveItems
  if (step === 0) {
    const st = swingState(R1, Math.max(0, Math.min(t - T0.SW0, T0.SW1 - T0.SW0)))
    liveItems = [
      ['摆长 L = l + r', t >= T0.GO ? `${L1.toFixed(3)} m` : '—', t >= T0.GO ? COL.blue : COL.gray, '摆长 L'],
      ['摆角 θ₀', t >= T0.GO ? '5° 小角度 ✓' : '—', t >= T0.GO ? COL.green : COL.gray, '摆角 θ₀'],
      ['周期 T', t >= T0.T1 ? `${R1.T.toFixed(3)} s` : t >= T0.SW0 ? `θ = ${st.deg.toFixed(1)}°` : '—', t >= T0.T1 ? GOLD_D : COL.gray, '周期 T'],
    ]
  } else if (step === 1) {
    const u = clamp01((t - T1.RUN0) / T1_SCREEN)
    const sw = swingState(R1, t < T1.RUN0 ? 0 : u * TL1.tStop)
    liveItems = [
      ['停表 t', t >= T1.RUN0 ? `${sw.stopwatch.toFixed(2)} s` : '—', t >= T1.RUN0 ? GOLD_D : COL.gray, '停表 t'],
      ['全振动次数', t >= T1.RUN0 ? `${sw.count} / ${R1.n}` : '—', t >= T1.RUN0 ? COL.blue : COL.gray, '次数 n'],
      ['周期 T = t / n', t >= T1.STOP ? `${R1.Tmeas.toFixed(3)} s` : '—', t >= T1.STOP ? COL.green : COL.gray, '周期 T'],
    ]
  } else if (step === 2) {
    const nPts = T2.P.filter((p) => t >= p).length
    liveItems = [
      ['已测摆长', t >= T2.P[0] ? `${nPts} / 4` : '—', t >= T2.P[0] ? GOLD_D : COL.gray, '已测摆长'],
      ['斜率 k = ΔT²/ΔL', t >= T2.SLOPE ? `${FIT.slope.toFixed(2)} s²/m` : '—', t >= T2.SLOPE ? COL.orange : COL.gray, '斜率 k'],
      ['g = 4π² / k', t >= T2.SLOPE ? `${G_TRUE.toFixed(2)} m/s²` : '—', t >= T2.SLOPE ? COL.green : COL.gray, 'g = 4π²/k'],
    ]
  } else {
    liveItems = [
      ['周期 T（20°）', t >= T3.SW0 ? `${R20.T.toFixed(3)} s（+0.7%）` : '—', t >= T3.SW0 ? COL.orange : COL.gray, 'T（20°）'],
      ['g测（20°）', t >= T3.C2 ? `${R20.g.toFixed(2)} m/s²` : '—', t >= T3.C2 ? COL.red : COL.gray, 'g测（20°）'],
      ['偏差', t >= T3.C2 ? `${signed(R20.errPct)}% ✗` : '—', t >= T3.C2 ? COL.red : COL.gray, '偏差'],
    ]
  }

  const footNote = compact
    ? `口径：L = l + r（r = 0.020 m）；T = 2π√(L/g)·有限摆角修正（5° ×1.00048、20° ×1.00767）；累积法 t = round(nT + 0.15, 0.01 s)、T = t/n、g = 4π²L/T²；按表误差固定 +0.15 s；θ₀ ≤ 5° 才算简谐；画面单摆 1:1（2.7 px/cm）。`
    : `口径：摆长 L = 摆线长 l + 摆球半径 r（d = 40 mm 钢球 → r = 0.020 m），本演示 l = 1.00 m → L = 1.020 m。小角度周期 T = 2π√(L/g)；有限摆角 T = T₀·(1 + ¼sin²(θ₀/2) + 9/64·sin⁴(θ₀/2) + 25/256·sin⁶(θ₀/2))，g = 9.80 m/s²。累积法：从最低点起表、数 n 次全振动，模型含固定按表误差 +0.15 s（读到 0.01 s）：t = round(n·T + 0.15)，T测 = t/n，g测 = 4π²L/T测²；默认组 t = ${R1.t.toFixed(2)} s、T测 = ${R1.Tmeas.toFixed(3)} s、g测 = ${R1.g.toFixed(2)} m/s²；只测 1 次 t = ${ONE.t.toFixed(2)} s、g = ${ONE.g.toFixed(2)} m/s²；θ₀ = 20° 时 T = ${R20.T.toFixed(3)} s、g = ${R20.g.toFixed(2)} m/s²。T²–L 图线用理想值（无按表误差）：k = ${FIT.slope.toFixed(4)} s²/m → g = 4π²/k = 9.80 m/s²；Tab2 实测拟合会略低（−0.4%）。画面：单摆 1:1 实物比例（2.7 px/cm，摆球 d = 40 mm）；第 ② 步停表画面加速 ×${TL1.speed.toFixed(1)}（真实 ${TL1.tStop.toFixed(1)} s），已在画布标注，非真实时间。`
  const title = '单摆测重力加速度'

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
        <NbPendulumLab key={labKey} />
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
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 14.5, whiteSpace: 'nowrap' } : null), ...(cleanLandscape ? styles.panelTitleClean : null) }}>{compact ? '单摆测重力加速度' : '⏱ 单摆测重力加速度'}</div>
                {!cleanLandscape && <div style={{ ...styles.panelSub, ...(compact ? { fontSize: 10, whiteSpace: 'nowrap' } : null) }}>{compact ? 'T = 2π√(L/g) · 累积法测周期' : RIGHT_TIP}</div>}
              </div>
              {/* 手机横屏侧栏只有 ~250 px：徽标与标题并排会把标题裁掉 → compact 隐藏徽标 */}
              {!compact && <span style={styles.badge}>实验 · 模型定量</span>}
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
              {liveItems.map(([k, v, color, short]) => (
                <div key={k} style={{ ...styles.liveItem, ...(cleanLandscape ? styles.liveItemClean : null) }}>
                  <span style={compact ? { whiteSpace: 'nowrap', fontSize: cleanLandscape ? 10 : 10.8 } : null}>{compact && short ? short : k}</span>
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

/** 手机横屏 clean：画布内原本的标题/参数条/右侧说明卡全部移到侧栏，字号放大到可读 */
function CleanNotes({ step, t }) {
  const ci = Math.min(STEP_CANVAS[step].length - 1, Math.floor((t / DUR[step]) * STEP_CANVAS[step].length))
  let cards
  if (step === 0) {
    cards = (
      <>
        <NoteCard title="① 摆长：L = 摆线 l + 摆球半径 r" lines={[
          { t: 'l = 1.00 m（悬点 O → 摆球顶端）', mono: true, color: '#546E7A' },
          { t: 'r = d / 2 = 0.020 m（d = 40 mm 钢球）', mono: true, color: '#546E7A' },
          { t: `L = l + r = ${L1.toFixed(3)} m（悬点 O → 球心）`, mono: true, color: '#1565C0', bold: true },
        ]} />
        <NoteCard title="② 小角度摆动 → 简谐运动" color="#2E7D32" lines={[
          'θ₀ = 5° ≤ 5° ✓ 小角度',
          'θ–t 图线是正弦曲线',
          'F = −mg·sinθ ≈ −mg·θ → 简谐运动',
          '同方向两次过最低点 = 1 个周期 T',
        ]} />
        <NoteCard title="③ 周期公式" color="#B26A00" lines={[
          { t: 'T = 2π√(L / g)', mono: true, bold: true, color: '#B26A00' },
          { t: `T = 2π√(${L1.toFixed(3)} / 9.80) = ${R1.T.toFixed(3)} s`, mono: true, color: '#2E7D32' },
          '与摆球质量无关，与振幅无关（小角度）',
        ]} />
        <NoteCard title="✅ 结论" color="#2E7D32" lines={[
          { t: `T = 2π√(L/g) = ${R1.T.toFixed(3)} s（L = 1.020 m）`, bold: true, color: '#2E7D32' },
        ]} />
      </>
    )
  } else if (step === 1) {
    const u = clamp01((t - T1.RUN0) / T1_SCREEN)
    const sw = swingState(R1, t < T1.RUN0 ? 0 : u * TL1.tStop)
    const tShow = t < T1.RUN0 ? '0.00' : sw.stopwatch.toFixed(2)
    cards = (
      <>
        <NoteCard title={`② 累积法测周期：数 ${R1.n} 次全振动`} lines={[
          '从摆球过最低点（同方向）起表',
          `数满 ${R1.n} 次全振动 → 停表读数 t`,
          { t: 'T = t / n', mono: true, bold: true, color: '#B26A00' },
        ]} />
        <NoteCard title="③ 停表与周期（实时）" color="#B26A00" lines={[
          { t: `t = ${tShow} s`, mono: true, bold: true, color: t >= T1.RUN0 ? '#B26A00' : '#78909C' },
          { t: `n = ${sw.count} / ${R1.n}`, mono: true },
          t >= T1.STOP ? { t: `T = t/n = ${R1.t.toFixed(2)}/${R1.n} = ${R1.Tmeas.toFixed(3)} s`, mono: true, bold: true, color: '#2E7D32' } : '停表读数 ÷ 全振动次数 = 周期 T',
        ]} />
        <NoteCard title="④ 代入求 g" color="#2E7D32" lines={[
          { t: `g = 4π²L / T² = 4π²×${L1.toFixed(3)} / ${R1.Tmeas.toFixed(3)}²`, mono: true },
          { t: `g = ${R1.g.toFixed(2)} m/s²（与 9.80 差 ${signed(R1.errPct)}%）`, mono: true, bold: true, color: '#B26A00' },
          '误差来源：按表比真实时刻晚 0.15 s（读到 0.01 s）',
        ]} />
        <NoteCard title="⑤ 为什么测 30 次，而不是 1 次？" lines={[
          { t: `只测 1 次：t = ${ONE.t.toFixed(2)} s → g = ${ONE.g.toFixed(2)} m/s²（${Math.abs(ONE.errPct).toFixed(1)}%）`, mono: true, color: '#C62828' },
          { t: `数 30 次：t = ${R1.t.toFixed(2)} s → g = ${R1.g.toFixed(2)} m/s²（${Math.abs(R1.errPct).toFixed(1)}%）`, mono: true, color: '#2E7D32' },
        ]} />
        <NoteCard title="✅ 结论" color="#2E7D32" lines={[
          { t: `T = ${R1.Tmeas.toFixed(3)} s → g = ${R1.g.toFixed(2)} m/s²`, bold: true, color: '#2E7D32' },
        ]} />
      </>
    )
  } else if (step === 2) {
    cards = (
      <>
        <NoteCard title="③ 改变摆长 l 测 4 组（控制变量）" lines={LENGTH_STEPS.map((l, i) => {
          const p = IDEAL[i]
          return { t: `l ${l.toFixed(2)} → L ${p.L.toFixed(2)} m：T ${p.T.toFixed(3)} s，T² ${p.T2.toFixed(2)} s²`, mono: true, color: '#37474F' }
        })} />
        <NoteCard title="④ 图线 → 斜率 → 求 g" color="#2E7D32" lines={[
          '4 个点在一条过原点的直线上：T² ∝ L',
          { t: `k = ΔT²/ΔL = ${DTT2.toFixed(2)} / 0.80 = ${FIT.slope.toFixed(2)} s²/m`, mono: true, bold: true, color: '#B26A00' },
          { t: `g = 4π²/k = 4π² / ${FIT.slope.toFixed(2)} = ${G_TRUE.toFixed(2)} m/s²`, mono: true, bold: true, color: '#2E7D32' },
          { t: 'T² = (4π²/g)·L  ⇔  T = 2π√(L/g)', mono: true },
        ]} />
        <NoteCard title="⑤ 图线为什么过原点？" color="#B26A00" lines={[
          'T² = (4π²/g)·L：L = 0 → T = 0；横轴要用 L（含 r）',
        ]} />
        <NoteCard title="✅ 结论" color="#2E7D32" lines={[
          { t: `g = 4π²/k = ${G_TRUE.toFixed(2)} m/s²（k = ${FIT.slope.toFixed(2)} s²/m）`, bold: true, color: '#2E7D32' },
        ]} />
      </>
    )
  } else {
    cards = (
      <>
        <NoteCard title="④ 常见错误 → 对 g 的影响" color="#C62828" lines={[
          '摆角 20° > 5°：T 偏大 0.7% → g 偏小约 1.5%',
          { t: `摆长只量线长（忘加 r）：L′ = 1.000 m → g 偏小 ${((1 - NO_R / R1.g) * 100).toFixed(1)}%`, color: '#C62828' },
          '半周期当 1 次全振动：T 只有一半 → g 偏大 4 倍',
          '最高点起表 / 数错次数：t 偏大或偏小 → g 偏小或偏大',
        ]} />
        <NoteCard title="⑤ 数值对照（同一 L = 1.020 m）" lines={[
          { t: `θ₀ = 5°：T = ${R1.T.toFixed(3)} s → g = ${R1.g.toFixed(2)} m/s²`, mono: true, color: '#2E7D32' },
          { t: `θ₀ = 20°：T = ${R20.T.toFixed(3)} s → g = ${R20.g.toFixed(2)} m/s²`, mono: true, color: '#C62828' },
          { t: `忘加 r：L′ = 1.000 m → g′ = ${NO_R.toFixed(2)} m/s²`, mono: true, color: '#C62828' },
        ]} />
        <NoteCard title="✅ 正确操作（把 g 测准）" color="#2E7D32" lines={[
          '① L = l + r：悬点 O → 摆球球心（+0.020 m）',
          '② θ₀ ≤ 5°：小角度释放，摆球不碰米尺',
          '③ 最低点起表，数 30 次全振动 → T = t/n',
          { t: '④ 改摆长测 4 组 → 作 T²–L 图 → g = 4π²/k', color: '#B26A00' },
        ]} />
        <NoteCard title="✅ 结论" color="#2E7D32" lines={[
          { t: 'θ₀ ≤ 5°、L = l + r → g 才测得准', bold: true, color: '#2E7D32' },
        ]} />
      </>
    )
  }
  const capText = `▸ ${STEP_CANVAS[step][ci]}`
  return (
    <div style={styles.cleanNotes}>
      <div style={styles.cleanCaption}>{capText}</div>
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
/* 样式（全幅场景画布 + 加宽侧栏，与 RocketScene 同一套）                 */
/* ================================================================== */
const styles = {
  workspace: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#F8FAFC' },
  workspaceStack: { flexDirection: 'column' },
  demoPane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },
  demoPaneClean: { padding: 0 },
  demoPaneStack: { flex: '0 0 auto', height: '38vh', minHeight: 250 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvasAbs: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 14, background: '#070D1A', touchAction: 'none', boxShadow: '0 2px 12px rgba(30,60,90,0.10)' },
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
  /* 手机横屏 clean：步骤 & 主按钮全部进侧栏，文字卡字号放大 */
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