import React, { useRef, useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import SceneShell from '../ui/SceneShell'
import { useStageLayout } from '../utils/stageLayout'
import RichText from '../ui/RichText'
import NbShmLab from './NbShmLab'
import {
  A_STEPS, M_STEPS, DEFAULTS, FIT_K, FIT_A,
  shmTrial, idealPoint, shmState, energyAt, linfit, fmt, signed,
} from './shmModel'
import {
  SH_PANEL_W, SH_BLOCK_H, SH_BLOCK_W, SH_COL as COL, shLayout, shGeom,
  drawWall, drawSpring, drawBlock, drawRulerH, drawTrack,
  drawGvDarkSpace, drawGvArrow, hexA, rr, txt, FONT, MONO,
} from './shmRig'

const PW = SH_PANEL_W
const SC = 520 // Tab1：1 m = 520 设计 px（5.2 px/cm）

/* ================================================================== */
/* 模型数值（唯一来源 shmModel）                                        */
/* ================================================================== */
const TR = shmTrial({ ...DEFAULTS }) // 默认组：k = 20 N/m，m = 0.50 kg，A = 0.10 m，n = 10
const TDEF = TR.T // 0.99346 s
const W0 = TR.omega // 6.3246 rad/s
const VMAX = TR.vMax // 0.6325 m/s
const AMAX = TR.aMax // 4.000 m/s²
const FMAX = TR.FMax // 2.000 N
const E0 = TR.E // 0.100 J
const IDEAL = M_STEPS.map((m) => idealPoint(m)) // k = 20 N/m 下的 4 个理想 T²–m 点
const FIT = linfit(M_STEPS, IDEAL.map((p) => p.T2)) // 斜率 = 4π²/20 = 1.9739 s²/kg
const DM = 0.4 // 斜率三角形 Δm（0.2 → 0.6 kg）
const DT2 = FIT.slope * DM
const EA = A_STEPS.map((A) => shmTrial({ ...DEFAULTS, A })) // A = 0.05 / 0.10 / 0.15 m 的能量对照
const K10 = shmTrial({ ...DEFAULTS, k: 10 })
const K40 = shmTrial({ ...DEFAULTS, k: 40 })
const M_LO = shmTrial({ ...DEFAULTS, m: 0.2 })
const M_HI = shmTrial({ ...DEFAULTS, m: 1.0 })

/* ================================================================== */
/* 时间轴与慢放倍率                                                     */
/* ================================================================== */
const TL0 = { GO: 0.4, SW0: 0.9, SW1: 8.4, BRK: 6.6, FORM: 7.4, CONC: 8.6 }
const DUR0 = 9.8
const TL1 = { GO: 0.4, REL: 0.8, RUN0: 1.2, RUN1: 8.4, CALC: 8.8, CONC: 9.4 }
const DUR1 = 10.6
const TL2 = { GO: 0.5, P: [1.7, 3.1, 4.5, 5.9], FIT0: 6.6, FIT1: 8.4, SLOPE: 9.0, CONC: 9.9 }
const DUR2 = 11.6
const TL3 = { GO: 0.4, SW0: 0.8, SW1: 7.6, C1: 1.3, C2: 2.2, LIST: 5.6, CONC: 8.4 }
const DUR3 = 10.8
const DUR = [DUR0, DUR1, DUR2, DUR3]
const WIN0 = 2 * TDEF // Tab1 ①②④ 图线显示 2 个周期
const SLOW0 = (TL0.SW1 - TL0.SW0) / WIN0 // 第 ① 步画面慢放倍率（≈ ×3.77）
const SLOW1 = (TL1.RUN1 - TL1.RUN0) / TDEF // 第 ② 步画面慢放倍率（≈ ×7.25）
const SLOW3 = (TL3.SW1 - TL3.SW0) / WIN0 // 第 ④ 步画面慢放倍率（≈ ×3.42）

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
  purpose: '认识简谐运动：以水平弹簧振子为模型，理解回复力 **F = −kx**、位移规律 **x = A·cos(ωt + φ)**，掌握周期 **T = 2π√(m/k)**、能量 **E = ½kA²** 与 x–t 图线的物理意义。',
  principle: '① **弹簧振子模型**：光滑水平面上的弹簧振子（弹簧劲度系数 k，振子质量 m，振幅 A）。以平衡位置 O 为原点，把振子拉离到 x = +A 后静止释放。\n② **简谐运动的判据**：回复力 **F = −kx**（与位移大小成正比、方向相反）→ 加速度 **a = −(k/m)·x**，是变加速运动。\n③ **运动规律**（计时起点 τ = 0 在最大位移处）：**x = A·cos(ωτ)**，v = −Aω·sin(ωτ)，a = −Aω²·cos(ωτ)，其中 **ω = √(k/m)**。x–t 图线是**余弦曲线**；a 与 x 反相，v 比 x 超前 T/4。\n④ **周期与频率**：**T = 2π√(m/k)**，f = 1/T；周期只由 m、k 决定，**与振幅 A 无关**（等时性）。\n⑤ **能量**：理想无阻尼时机械能守恒，**E = ½kA² = ½mv_max²**；Ek 与 Ep 相互转化：x = ±A 时 Ep 最大、x = 0 时 Ek 最大。\n⑥ **累积法测周期**：从最大位移释放、第一次经过平衡位置时起表，之后每同方向经过平衡位置计 1 次全振动，数 n 次停表：t ≈ nT → **T测 = t/n**。固定 k = 20 N/m、A = 0.10 m，只改 m，作 **T²–m 图线**：T² = (4π²/k)·m 是过原点直线，斜率 = 4π²/k → **k = 4π²/斜率**。',
  apparatus: '① 固定支架（墙/固定端）→ 弹簧（k = 10 / 20 / 40 N/m）→ 振子（滑块，m = 0.20 / 0.30 / 0.50 / 1.00 kg）→ 刻度尺（0 刻度正对平衡位置）→ 停表\n② 光滑水平轨道：忽略阻力，理想无阻尼 → 机械能守恒、振幅不变\n③ 演示画面：左侧为 1:1 折算比例（1 m = 520 设计 px，即 5.2 px/cm）的暗场弹簧振子，右侧为读数 / 图线卡\n④ 数值口径：x(τ) = A·cos(ωτ)，ω = √(k/m)，T = 2π√(m/k)；模型含固定按表误差 +0.10 s（读到 0.01 s）：t = round(nT + 0.10, 0.01 s)',
}

const STEPS = [
  { short: '① 认识简谐运动' },
  { short: '② x、v、a 的规律' },
  { short: '③ 周期与 k、m' },
  { short: '④ 能量与易错' },
]
const TOP_TITLE = [
  '① 认识简谐运动：水平弹簧振子，x–t 图线是余弦曲线',
  '② 一个周期里 x、v、a 怎样变化：a = −(k/m)·x',
  '③ 探究周期：T = 2π√(m/k)，作 T²–m 图线求 k',
  '④ 能量转化：E = ½kA² 守恒，T 与振幅 A 无关',
]
const CHIPS = [
  [`A = ${DEFAULTS.A.toFixed(2)} m`, `k = ${DEFAULTS.k} N/m`, `m = ${DEFAULTS.m.toFixed(2)} kg`, `ω = ${W0.toFixed(2)} rad/s`, `T = 2π√(m/k) = ${TDEF.toFixed(3)} s`],
  [`a_max = ω²A = ${AMAX.toFixed(2)} m/s²`, `v_max = ωA = ${VMAX.toFixed(3)} m/s`, `F_max = kA = ${FMAX.toFixed(2)} N`, `T = ${TDEF.toFixed(3)} s`],
  [`k = ${FIT_K} N/m、A = ${FIT_A.toFixed(2)} m 不变，只改 m`, 'T²–m 过原点直线', `斜率 = ${FIT.slope.toFixed(3)} s²/kg`, `k = 4π²/斜率 = ${(4 * Math.PI * Math.PI / FIT.slope).toFixed(1)} N/m`],
  [`E = ½kA² = ${E0.toFixed(2)} J`, `A 0.05→0.15 m：E ${EA[0].E.toFixed(3)}→${EA[2].E.toFixed(3)} J`, 'T 与 A 无关（等时性）', '一个周期路程 = 4A = 0.40 m'],
]
const RIGHT_TIP = '人教选择性必修一 · 第二章 机械振动 · 简谐运动'

const STEP_CANVAS = [
  [
    `把振子从平衡位置 O 拉到 x = +A = ${DEFAULTS.A.toFixed(2)} m 处静止释放：弹簧振子在光滑水平轨道上往复运动`,
    `回复力 F = −kx：始终指向平衡位置，与位移大小成正比 → 简谐运动`,
    `F 最大 = kA = ${FMAX.toFixed(2)} N（在 x = ±A 处），x = 0 时 F = 0`,
    `下方 x–t 图线是余弦曲线：x = A·cos(ωτ)，完成一次全振动用时 T = 2π√(m/k) = ${TDEF.toFixed(3)} s`,
  ],
  [
    '慢放一个周期：看下方 x（蓝）、v（绿）、a（红）三条曲线怎样随时间变化',
    `x = +A：v = 0，a 最大 = −${AMAX.toFixed(2)} m/s²（指向平衡位置）`,
    `x = 0（平衡位置）：a = 0，|v| 最大 = ${VMAX.toFixed(3)} m/s`,
    `x = −A：v = 0，a = +${AMAX.toFixed(2)} m/s² —— a 与 x 反相，v 比 x 超前 T/4`,
  ],
  [
    `控制变量：同一弹簧 k = ${FIT_K} N/m、同一振幅 A = ${FIT_A.toFixed(2)} m，只换振子质量 m`,
    `m = ${M_STEPS.map((v) => v.toFixed(2)).join(' / ')} kg → T = ${IDEAL.map((p) => p.T.toFixed(3)).join(' / ')} s`,
    `T² = ${IDEAL.map((p) => p.T2.toFixed(2)).join(' / ')} s²：T²–m 是过原点的直线 → T² ∝ m，T ∝ √m`,
    `斜率 = ${FIT.slope.toFixed(3)} s²/kg = 4π²/k → k = 4π²/斜率 = ${FIT_K.toFixed(1)} N/m；振幅改变 T 不变（等时性）`,
  ],
  [
    `理想无阻尼：动能 Ek（绿）+ 势能 Ep（橙）= 机械能 E = ½kA² = ${E0.toFixed(2)} J 守恒`,
    `x = ±A：Ep 最大 = E、Ek = 0；x = 0：Ek 最大 = E、Ep = 0`,
    `A 由 0.05 → 0.15 m：E 由 ${EA[0].E.toFixed(3)} → ${EA[2].E.toFixed(3)} J（E ∝ A²），但 T 都是 ${TDEF.toFixed(3)} s`,
    '易错：T 与 A 无关；x 最大时 v = 0；平衡位置 a = 0；一个周期路程 = 4A = 0.40 m',
  ],
]

const STEP_GUIDE = [
  [
    '看左侧：**固定端**在左，弹簧水平放置，右端钩住振子；刻度尺的 **0 刻度正对平衡位置 O**（弹簧原长）。',
    `点「▶ 演示」：振子被拉到 **x = +A = ${DEFAULTS.A.toFixed(2)} m** 处静止释放，在光滑轨道上往复运动（画面慢放 ×${SLOW0.toFixed(1)}，非真实时间）。`,
    `盯住红色箭头 **F = −kx**：振子在 O 点右侧时 F 向左、在左侧时 F 向右，始终指向平衡位置；x 最大时箭头最长（F_max = kA = ${FMAX.toFixed(2)} N）。`,
    `看下方 **x–t 图像**：图线是**余弦曲线**，x = A·cos(ωτ)；黄色括号标出从 x = +A 到下一次回到 x = +A 的时间 —— **1 个周期 T = 2π√(m/k) = ${TDEF.toFixed(3)} s**。`,
  ],
  [
    '左侧振子仍按 k = 20 N/m、m = 0.50 kg、A = 0.10 m 往复运动（画面慢放，非真实时间）。',
    '下方把 **x（蓝）、v（绿）、a（红）** 都除以各自的最大值画在一起：直接看三条曲线的“步调”。',
    '在 x = +A 处：v 曲线过 0，a 曲线在最低（最负）；到 x = 0 处：v 曲线最负（|v| 最大），a 正好过 0。',
    `结论：**a 与 x 始终反相**（a = −(k/m)x，a_max = ${AMAX.toFixed(2)} m/s²），**v 比 x 超前 T/4**（v_max = ${VMAX.toFixed(3)} m/s）；三者周期相同，都是 T = ${TDEF.toFixed(3)} s。`,
  ],
  [
    '左侧要探究周期跟什么有关：**同一弹簧（k = 20 N/m）、同一振幅（A = 0.10 m）**，只换振子质量 m（控制变量）。',
    `每换一次质量，下方 T²–m 图就多描一个点：m = ${M_STEPS.map((v) => v.toFixed(2)).join(' / ')} kg，T = ${IDEAL.map((p) => p.T.toFixed(3)).join(' / ')} s。`,
    '4 个点落在同一条**过原点的直线**上 → **T² ∝ m**，即 **T ∝ √m**；在图线上取斜率三角形：Δm = 0.40 kg、ΔT² = 0.79 s²。',
    `**斜率 = ΔT²/Δm = 4π²/k = ${FIT.slope.toFixed(3)} s²/kg** → **k = 4π²/斜率 = ${FIT_K.toFixed(1)} N/m**。另外 A 由 0.05 变到 0.15 m，T 不变 —— 周期与振幅无关（等时性）。`,
  ],
  [
    `左侧振子（k = 20 N/m、m = 0.50 kg、A = 0.10 m）往复运动，下方条形图实时显示 **Ek（绿）+ Ep（橙）**，两者之和始终是 E = ½kA² = ${E0.toFixed(2)} J。`,
    `在 x = ±A：振子速度为零 → Ek = 0、Ep = E；经过平衡位置 x = 0：弹簧形变为零 → Ep = 0、Ek = E（v 最大 = ${VMAX.toFixed(3)} m/s）。`,
    `把振幅改成 0.05 m 或 0.15 m：能量 E 变成 ${EA[0].E.toFixed(3)} J 或 ${EA[2].E.toFixed(3)} J（**E ∝ A²**），但周期 T 仍是 ${TDEF.toFixed(3)} s。`,
    '四个易错点：① T 与 A 无关；② x 最大时 v = 0、a、F 最大；③ 一个周期路程是 4A = 0.40 m（不是 2A）；④ 平衡位置 x = 0 时 a = 0、v 最大（不是 a 最大）。',
  ],
]

const STEP_NOTES = [
  [
    '简谐运动的判据是回复力 **F = −kx**（与位移成正比、反向），不是“看图像像不像正弦”。',
    'x 是从**平衡位置**指向振子当前位置的有向线段，最大值为振幅 A；振子的路程与位移不同。',
    'x–t 图线用余弦还是正弦，取决于计时起点：τ = 0 在最大位移处 → 余弦；从平衡位置开始 → 正弦。',
  ],
  [
    'a、F 的方向**始终指向平衡位置**；v 的方向就是运动方向，两者不一定同向（振子减速时反向）。',
    'x 最大时 v = 0、a 与 F 最大；x = 0 时 a 与 F 为 0、|v| 最大 —— 别把 x 和 v 的峰值时刻记混。',
    'x 与 a 反相、v 比 x 超前 T/4（π/2）；三个量的周期、频率相同，只是相位不同。',
  ],
  [
    '探究周期与 m、k 的关系必须用**控制变量法**：研究 T–m 时固定 k 和 A；研究 T–k 时固定 m 和 A。',
    'T = 2π√(m/k) 中**没有 A**：周期与振幅无关（等时性），这是简谐运动的重要特征。',
    'T²–m 图线过原点，斜率 = 4π²/k；若用 T–m 图（不是直线）不能直接求 k。k 越大越“硬”，T 越小；m 越大越“懒”，T 越大。',
  ],
  [
    '理想弹簧振子无阻尼 → 机械能守恒、振幅不变；实际振动有阻力，振幅逐渐减小（阻尼振动）。',
    'E = ½kA² = ½mv_max²：A 变为 2 倍，E 变为 4 倍，但周期不变、v_max 变为 2 倍。',
    '一个周期内的路程是 4A；半个周期是 2A；T/4 内路程是 A（仅当从平衡位置或最大位移处开始计时才成立）。',
    '弹簧振子在平衡位置时弹簧处于原长（水平弹簧振子），Ep = 0；竖直弹簧振子的平衡位置在弹力 = 重力的位置，不要混淆。',
  ],
]

const CONCLUSION = [
  `**简谐运动**：回复力 **F = −kx**；弹簧振子从 x = +A 释放后 **x = A·cos(ωτ)**，x–t 图线是余弦曲线，**ω = √(k/m) = ${W0.toFixed(2)} rad/s**，**T = 2π√(m/k) = ${TDEF.toFixed(3)} s**（A = 0.10 m、k = 20 N/m、m = 0.50 kg）。`,
  `一个周期内：x 最大时 v = 0、a 与 F 最大（a_max = ω²A = **${AMAX.toFixed(2)} m/s²**、F_max = kA = ${FMAX.toFixed(2)} N）；x = 0 时 a = F = 0、|v| 最大（v_max = ωA = **${VMAX.toFixed(3)} m/s**）。**a 与 x 反相，v 比 x 超前 T/4**。`,
  `固定 k = 20 N/m、A = 0.10 m，只改 m：T²–m 图线是**过原点的直线**，斜率 = ΔT²/Δm = **${FIT.slope.toFixed(3)} s²/kg** → **k = 4π²/斜率 = ${FIT_K.toFixed(1)} N/m**。T² ∝ m 即 **T ∝ √m**，与 T = 2π√(m/k) 一致；A 改变时 T 不变 → **周期与振幅无关**。`,
  `理想无阻尼弹簧振子**机械能守恒**：**E = Ek + Ep = ½kA² = ${E0.toFixed(2)} J**；x = ±A 时 Ep = E、Ek = 0，x = 0 时 Ek = E、Ep = 0。A 由 0.05 → 0.15 m，E 由 ${EA[0].E.toFixed(3)} → ${EA[2].E.toFixed(3)} J（E ∝ A²），T 不变（${TDEF.toFixed(3)} s）；一个周期路程 = 4A = 0.40 m。`,
]

const HANDS_ON = {
  goal: `自己动手：① 按顺序装 5 件器材（固定支架 → 弹簧 → 振子 → 刻度尺 → 停表）→ ② 选劲度系数 k（10 / 20 ★ / 40 N/m）、振子质量 m（0.20 / 0.30 / 0.50 ★ / 1.00 kg）、振幅 A（0.05 / 0.10 ★ / 0.15 m）、次数 n（5 / 10 ★ / 20）→ ③ 「▶ 释放振子并计时」→ ④ 读 4 张卡（理论周期 T、停表 t、测得周期 T测、偏差）→ 「📌 记录数据」（同参数只记 1 次）；在 k = 20 N/m、A = 0.10 m 下测 ≥ 4 个不同质量 m 的数据 → 「✓ 得出结论」。达标闸门：≥ 4 个不同 m，T²–m 最小二乘拟合 r² ≥ 0.999 且 4π²/斜率 与 20 N/m 相对差 ≤ 2%；改过 k 或 A 的记录只作对照、不计入拟合。`,
  apparatus: [
    '固定支架：固定在台面左端，提供弹簧的固定端（墙）',
    '弹簧：左端挂在固定支架上，右端钩住振子，k = 10 / 20 / 40 N/m',
    '振子：放在光滑水平轨道上的滑块，m = 0.20 / 0.30 / 0.50 / 1.00 kg，底部指针正对刻度尺',
    '刻度尺：放在轨道下方，0 刻度正对平衡位置，−30 cm ~ +30 cm，1 cm 一小格',
    '停表：放在台面右上，记录 n 次全振动的总时间 t（读数到 0.01 s）',
    `口径：x(τ) = A·cos(ωτ)，ω = √(k/m)，T = 2π√(m/k)；t = round(nT + 0.10, 0.01 s)，T测 = t/n；画面固定 ${4.8} s 变速播放（慢放/快放倍率随参数变化，非真实时间）`,
  ],
  steps: [
    '点「▶ 装下一件」按顺序装 5 件：固定支架 → 弹簧 → 振子 → 刻度尺 → 停表（也可点左图橙色虚线框），装错会提示先装哪件。',
    '调参数：劲度系数 k（10 / 20 ★ / 40 N/m）、质量 m（0.20 / 0.30 / 0.50 ★ / 1.00 kg）、振幅 A（0.05 / 0.10 ★ / 0.15 m）、次数 n（5 / 10 ★ / 20）；改动参数后回到「待释放」。',
    '点「▶ 释放振子并计时」（可 ⏸ 暂停 / ▶ 继续 / ↺ 重放）：振子从 x = +A 静止释放，第一次经过平衡位置起表，每同方向过平衡位置计数 +1，数满 n 次停表。',
    '读 4 张卡（T、t、T测、偏差）→ 点「📌 记录数据」（同参数只记 1 次）；保持 k = 20 N/m、A = 0.10 m，换质量 m 再测，至少测 4 个不同质量。',
    '达标闸门：k = 20 N/m、A = 0.10 m 且 ≥ 4 个不同 m → T²–m 拟合 r² ≥ 0.999 且 4π²/斜率 与 20 N/m 相差 ≤ 2% → 点「✓ 得出结论」；改过 k 或 A 的记录只作对照。',
  ],
  note: `口径：ω = √(k/m)，T = 2π√(m/k)，x(τ) = A·cos(ωτ)，v = −Aω·sin(ωτ)，a = −(k/m)x，E = ½kA²；累积法从第一次经过平衡位置起表、同方向过平衡位置计 1 次，模型含固定按表误差 +0.10 s：t = round(nT + 0.10, 0.01 s)，T测 = t/n。默认（k = 20 N/m、m = 0.50 kg、A = 0.10 m、n = 10）：T = ${TDEF.toFixed(4)} s、t = ${TR.t.toFixed(2)} s、T测 = ${TR.Tmeas.toFixed(3)} s（${signed(TR.errPct, 2)}%）、E = ${E0.toFixed(3)} J、v_max = ${VMAX.toFixed(3)} m/s、a_max = ${AMAX.toFixed(2)} m/s²。四质量（n = 10）：m 0.20/0.30/0.50/1.00 → t ${M_STEPS.map((m) => shmTrial({ k: 20, m, A: 0.1, n: 10 }).t.toFixed(2)).join('/')} s、T测 ${M_STEPS.map((m) => shmTrial({ k: 20, m, A: 0.1, n: 10 }).Tmeas.toFixed(3)).join('/')} s；最小二乘斜率 ≈ 1.993 s²/kg、r² ≈ 0.999999 → k拟合 = ${fmt(4 * Math.PI * Math.PI / linfit(M_STEPS, M_STEPS.map((m) => shmTrial({ k: 20, m, A: 0.1, n: 10 }).Tmeas2)).slope, 2)} N/m（${signed((4 * Math.PI * Math.PI / linfit(M_STEPS, M_STEPS.map((m) => shmTrial({ k: 20, m, A: 0.1, n: 10 }).Tmeas2)).slope - 20) / 20 * 100, 2)}%）。对照：k = 10 / 40 N/m → T = ${K10.T.toFixed(3)} / ${K40.T.toFixed(3)} s；m = 0.20 / 1.00 kg → T = ${M_LO.T.toFixed(3)} / ${M_HI.T.toFixed(3)} s；A 0.05/0.10/0.15 m 的 t 都是 ${EA[1].t.toFixed(2)} s（周期与振幅无关）。Tab1 图线用理想值（无按表误差）：斜率 ${FIT.slope.toFixed(4)} s²/kg → k = 20.00 N/m；Tab2 实测拟合会略低（−0.96%）。画面固定 4.8 s，慢放/快放倍率见画布标注（非真实时间）。`,
}

/* ================================================================== */
/* 画布辅助（暗场卡片，与 PendulumScene / RocketScene 同一套）            */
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
  txt(ctx, '简谐运动 · 弹簧振子', x + 11, y + 15, { color: '#ECEFF1', fs: 11.6, weight: 900 })
  txt(ctx, 'x = A·cos(ωt)   ·   T = 2π√(m/k)', x + 11, y + 31, { color: '#90A4AE', fs: 8.2, weight: 700 })
  txt(ctx, String(s + 1).padStart(2, '0'), x + w - 12, y + 15, { color: 'rgba(255,255,255,0.18)', fs: 17, weight: 900, font: MONO, align: 'right' })
  return y + 44 + 6
}

/** 顶部标签条（画在舞台上方留白带里，不压住器材） */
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

/* ================================================================== */
/* 舞台几何（Tab1 全步统一）：上方弹簧振子 + 下方图线卡                    */
/* ================================================================== */
function oscGeom(G, { rulerLen = 0.5 } = {}) {
  const wallX = G.x0 + 24
  const eqX = wallX + 0.34 * SC + 10
  const trackY = G.stageTop + 78
  const rulerY = G.stageTop + 108
  const gy = G.stageTop + 150
  const gh = G.stageBot - gy
  return { wallX, eqX, trackY, rulerY, rulerLen, gy, gh }
}

/**
 * 画弹簧振子（墙 + 弹簧 + 振子 + 轨道 + 刻度尺 + 振幅虚线 + 可选 F 箭头）
 * xNow：当前位移（m，右为正）；showForce：是否画 F 箭头
 */
function drawOscillator(ctx, G, O, { xNow, A, m, showForce = false, unitLabel = '' }) {
  const { wallX, eqX, trackY, rulerY } = O
  const scale = SC
  // 轨道
  drawTrack(ctx, wallX, G.stageRight - 4, trackY + SH_BLOCK_H / 2, { dark: true })
  // 振幅虚线
  const ax = A * scale
  ctx.save()
  ctx.setLineDash([2.6, 2.8])
  ctx.strokeStyle = 'rgba(179,136,255,0.5)'
  ctx.lineWidth = 0.9
  ctx.beginPath()
  ctx.moveTo(eqX - ax, trackY - 36); ctx.lineTo(eqX - ax, rulerY + 11)
  ctx.moveTo(eqX + ax, trackY - 36); ctx.lineTo(eqX + ax, rulerY + 11)
  ctx.stroke()
  ctx.restore()
  txt(ctx, '−A', eqX - ax, trackY - 40, { color: '#B388FF', fs: 6.8, weight: 900, font: MONO, align: 'center' })
  txt(ctx, '+A', eqX + ax, trackY - 40, { color: '#B388FF', fs: 6.8, weight: 900, font: MONO, align: 'center' })
  // 刻度尺
  drawRulerH(ctx, eqX, rulerY, O.rulerLen, scale, { dark: true })
  // 固定端（墙）
  drawWall(ctx, wallX, trackY - 36, trackY + 17, { dark: true })
  // 平衡位置竖虚线
  ctx.save()
  ctx.setLineDash([2.4, 2.6])
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'
  ctx.lineWidth = 0.8
  ctx.beginPath(); ctx.moveTo(eqX, trackY - 34); ctx.lineTo(eqX, rulerY - 1); ctx.stroke()
  ctx.restore()
  // 弹簧 + 振子
  const bx = eqX + xNow * scale
  drawSpring(ctx, wallX, bx - SH_BLOCK_W / 2, trackY, { dark: true, coils: 13, amp: 9.5, lw: 1.9 })
  drawBlock(ctx, bx, trackY, { dark: true, label: `${m.toFixed(2)} kg` })
  // 回复力 F = −kx 箭头（从振子上方向平衡位置一侧）
  if (showForce && Math.abs(xNow) > 0.004) {
    const F = -DEFAULTS.k * xNow
    const len = Math.min(64, (Math.abs(F) / FMAX) * 62)
    const dir = Math.sign(F)
    const yA = trackY - SH_BLOCK_H / 2 - 12
    const x2 = bx + dir * len
    ctx.save()
    ctx.globalAlpha = 0.95
    drawGvArrow(ctx, bx, yA, x2, yA, '#FF5252', 2.2, 7)
    ctx.restore()
    txt(ctx, `F = ${Math.abs(F).toFixed(2)} N`, (bx + x2) / 2, yA - 9, { color: '#FF8A80', fs: 7.4, weight: 900, font: MONO, align: 'center' })
  } else if (unitLabel) {
    txt(ctx, unitLabel, eqX, trackY - 46, { color: '#90A4AE', fs: 7.2, weight: 800, align: 'center' })
  }
}

/* ================================================================== */
/* 图线辅助                                                            */
/* ================================================================== */
/** x–t 图（余弦曲线）+ 1 个周期括号 */
function drawXtGraph(ctx, gx, gy, gw, gh, { tau, T, A, win, showBracket, active }) {
  darkPanel(ctx, gx, gy, gw, gh)
  txt(ctx, 'x–t 图像（x = A·cos(ωτ) → 余弦曲线）', gx + 10, gy + 13, { color: '#ECEFF1', fs: 9.2, weight: 900 })
  txt(ctx, `T = ${T.toFixed(3)} s`, gx + gw - 10, gy + 13, { color: '#FFD54F', fs: 8.2, weight: 900, font: MONO, align: 'right' })
  const px = gx + 34
  const py = gy + 33
  const pw = gw - 34 - 14
  const ph = gh - 33 - 20 - 32
  const X = (sv) => px + pw * (sv / win)
  const Y = (x) => py + ph * (1 - (x + A) / (2 * A))
  ctx.save()
  // 纵向网格（每 T/2 一条）
  ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 0.7
  for (let i = 1; i * (T / 2) < win - 1e-6; i += 1) {
    const sv = i * (T / 2)
    if (sv > win * 0.92) continue
    ctx.beginPath(); ctx.moveTo(X(sv), py); ctx.lineTo(X(sv), py + ph); ctx.stroke()
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.32)'; ctx.lineWidth = 1
  ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py + ph); ctx.lineTo(px + pw, py + ph); ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.38)'; ctx.lineWidth = 1; ctx.setLineDash([3, 3])
  ctx.beginPath(); ctx.moveTo(px, Y(0)); ctx.lineTo(px + pw, Y(0)); ctx.stroke(); ctx.setLineDash([])
  ctx.restore()
  txt(ctx, 'x/cm', px - 6, py - 10, { color: '#90A4AE', fs: 6.8, weight: 700, align: 'right' })
  const aCm = Math.round(A * 100)
  ;[aCm, 0, -aCm].forEach((v) => txt(ctx, v > 0 ? `+${v}` : `${v}`, px - 5, Y(v / 100), { color: '#78909C', fs: 6.4, weight: 700, font: MONO, align: 'right' }))
  // 时间刻度：0、0.5、1.0 …（按 0.5 s 步进且落在窗内）
  for (let sv = 0; sv <= win + 1e-6; sv += 0.5) {
    if (X(sv) > px + pw + 1) break
    txt(ctx, sv.toFixed(1), X(sv), py + ph + 9, { color: '#78909C', fs: 6.4, weight: 700, font: MONO, align: 'center' })
  }
  txt(ctx, 't/s', px + pw - 3, py + ph - 5, { color: '#90A4AE', fs: 6.8, weight: 700, align: 'right' })
  if (active && tau > 0) {
    ctx.save()
    ctx.strokeStyle = '#64B5F6'; ctx.lineWidth = 1.9; ctx.lineJoin = 'round'
    ctx.beginPath()
    const N = 160
    for (let i = 0; i <= N; i += 1) {
      const sv = (tau * i) / N
      const x = A * Math.cos((2 * Math.PI * sv) / T)
      if (i === 0) ctx.moveTo(X(sv), Y(x)); else ctx.lineTo(X(sv), Y(x))
    }
    ctx.stroke()
    ctx.restore()
    const xc = A * Math.cos((2 * Math.PI * tau) / T)
    ctx.save()
    ctx.strokeStyle = 'rgba(255,213,79,0.35)'; ctx.lineWidth = 0.8; ctx.setLineDash([2, 2])
    ctx.beginPath(); ctx.moveTo(X(tau), py); ctx.lineTo(X(tau), py + ph); ctx.stroke()
    ctx.restore()
    ctx.fillStyle = '#FFD54F'
    ctx.beginPath(); ctx.arc(X(tau), Y(xc), 2.8, 0, Math.PI * 2); ctx.fill()
  }
  // 1 个周期括号：0 → T（x = +A → 下一次 x = +A）
  if (showBracket) {
    const xa = X(0)
    const xb = X(T)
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

/** 第 ② 步：x、v、a 归一化三条曲线（一个周期） */
function drawTriGraph(ctx, gx, gy, gw, gh, { tau, T, win, active, st }) {
  darkPanel(ctx, gx, gy, gw, gh)
  txt(ctx, 'x、v、a 随时间变化（各除以自己的最大值）', gx + 10, gy + 13, { color: '#ECEFF1', fs: 9.0, weight: 900 })
  // 图例
  const lg = [['x', '#64B5F6'], ['v', '#66BB6A'], ['a', '#EF5350']]
  let lx = gx + gw - 10
  for (let i = lg.length - 1; i >= 0; i -= 1) {
    const [name, col] = lg[i]
    ctx.fillStyle = col
    rr(ctx, lx - 16, gy + 9.5, 8, 2.6, 1.3); ctx.fill()
    txt(ctx, name, lx - 20, gy + 13, { color: col, fs: 8.2, weight: 900, font: MONO, align: 'right' })
    lx -= 34
  }
  const px = gx + 32
  const py = gy + 26
  const pw = gw - 32 - 14
  const ph = 104
  const X = (sv) => px + pw * (sv / win)
  const Y = (n) => py + ph * (1 - (n + 1) / 2)
  ctx.save()
  ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 0.7
  for (let k = 1; k <= 3; k += 1) { ctx.beginPath(); ctx.moveTo(X((T * k) / 4), py); ctx.lineTo(X((T * k) / 4), py + ph); ctx.stroke() }
  ;[1, -1].forEach((n) => { ctx.beginPath(); ctx.moveTo(px, Y(n)); ctx.lineTo(px + pw, Y(n)); ctx.stroke() })
  ctx.strokeStyle = 'rgba(255,255,255,0.30)'; ctx.lineWidth = 1
  ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py + ph); ctx.lineTo(px + pw, py + ph); ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.38)'; ctx.setLineDash([3, 3])
  ctx.beginPath(); ctx.moveTo(px, Y(0)); ctx.lineTo(px + pw, Y(0)); ctx.stroke(); ctx.setLineDash([])
  ctx.restore()
  ;[1, 0, -1].forEach((n) => txt(ctx, n > 0 ? '+1' : `${n}`, px - 5, Y(n), { color: '#78909C', fs: 6.4, weight: 700, font: MONO, align: 'right' }))
  ctx.save(); ctx.translate(px - 18, py + ph / 2); ctx.rotate(-Math.PI / 2)
  txt(ctx, '归一化', 0, 0, { color: '#90A4AE', fs: 6.6, weight: 700, align: 'center' })
  ctx.restore()
  ;[['T/4', 0.25], ['T/2', 0.5], ['3T/4', 0.75], ['T', 1]].forEach(([lab, f]) => {
    txt(ctx, lab, X(T * f), py + ph + 9, { color: '#78909C', fs: 6.6, weight: 700, font: MONO, align: 'center' })
  })
  txt(ctx, '0', px, py + ph + 9, { color: '#78909C', fs: 6.4, weight: 700, font: MONO, align: 'center' })
  const drawCurve = (fn, color) => {
    ctx.save()
    ctx.strokeStyle = color; ctx.lineWidth = 1.8; ctx.lineJoin = 'round'
    ctx.beginPath()
    const N = 140
    for (let i = 0; i <= N; i += 1) {
      const sv = (tau * i) / N
      const n = fn((2 * Math.PI * sv) / T)
      if (i === 0) ctx.moveTo(X(sv), Y(n)); else ctx.lineTo(X(sv), Y(n))
    }
    ctx.stroke()
    ctx.restore()
  }
  if (active && tau > 0) {
    drawCurve((ph) => Math.cos(ph), '#64B5F6')
    drawCurve((ph) => -Math.sin(ph), '#66BB6A')
    drawCurve((ph) => -Math.cos(ph), '#EF5350')
    ctx.save()
    ctx.strokeStyle = 'rgba(255,213,79,0.4)'; ctx.lineWidth = 0.8; ctx.setLineDash([2, 2])
    ctx.beginPath(); ctx.moveTo(X(tau), py); ctx.lineTo(X(tau), py + ph); ctx.stroke()
    ctx.restore()
    // 当前三个点
    const phc = (2 * Math.PI * tau) / T
    ;[[Math.cos(phc), '#64B5F6'], [-Math.sin(phc), '#66BB6A'], [-Math.cos(phc), '#EF5350']].forEach(([n, col]) => {
      ctx.fillStyle = col
      ctx.beginPath(); ctx.arc(X(tau), Y(n), 2.4, 0, Math.PI * 2); ctx.fill()
    })
  }
  // 实时读数 4 格：x、v、a、F
  const vy = gy + 146
  const vw = (gw - 24 - 3 * 6) / 4
  const vals = [
    ['位移 x', `${st.x >= 0 ? '+' : ''}${st.x.toFixed(3)} m`, '#64B5F6'],
    ['速度 v', `${st.v >= 0 ? '+' : ''}${st.v.toFixed(3)} m/s`, '#66BB6A'],
    ['加速度 a', `${st.a >= 0 ? '+' : ''}${st.a.toFixed(2)} m/s²`, '#EF5350'],
    ['回复力 F = −kx', `${st.F >= 0 ? '+' : ''}${st.F.toFixed(2)} N`, '#FFB74D'],
  ]
  vals.forEach(([lab, val, col], i) => {
    const bx = gx + 12 + i * (vw + 6)
    rr(ctx, bx, vy, vw, 44, 7)
    ctx.fillStyle = hexA(col, 0.10); ctx.fill()
    ctx.strokeStyle = hexA(col, 0.4); ctx.lineWidth = 0.9; ctx.stroke()
    txt(ctx, lab, bx + 6, vy + 11, { color: col, fs: 6.8, weight: 800 })
    txt(ctx, val, bx + 6, vy + 29, { color: col, fs: fitFs(ctx, val, 9.0, vw - 10, MONO), weight: 900, font: MONO })
  })
  // 底部提示
  const note = 'a 与 x 反相（曲线上下相反）；v 比 x 超前 T/4：x 最大时 v = 0，x = 0 时 |v| 最大'
  txt(ctx, note, gx + gw / 2, gy + gh - 9, { color: '#90A4AE', fs: fitFs(ctx, note, 6.8, gw - 16), weight: 700, align: 'center' })
}

/** 第 ③ 步：T²–m 图线（4 个理想点 + 过原点拟合 + 斜率三角形） */
function drawT2MGraph(ctx, gx, gy, gw, gh, { t, nPts, T2P }) {
  darkPanel(ctx, gx, gy, gw, gh)
  txt(ctx, 'T²–m 图线（k = 20 N/m、A = 0.10 m，只改 m）', gx + 10, gy + 13, { color: '#ECEFF1', fs: 9.0, weight: 900 })
  const px = gx + 38
  const py = gy + 26
  const pw = gw - 38 - 14
  const ph = gh - 26 - 26 - 42
  const xMax = 1.1
  const yMax = 2.2
  const X = (v) => px + pw * (v / xMax)
  const Y = (v) => py + ph * (1 - v / yMax)
  ctx.save()
  ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.lineWidth = 0.7
  for (let v = 0.2; v < xMax; v += 0.2) { ctx.beginPath(); ctx.moveTo(X(v), py); ctx.lineTo(X(v), py + ph); ctx.stroke() }
  for (let v = 0.5; v < yMax; v += 0.5) { ctx.beginPath(); ctx.moveTo(px, Y(v)); ctx.lineTo(px + pw, Y(v)); ctx.stroke() }
  ctx.strokeStyle = 'rgba(255,255,255,0.40)'; ctx.lineWidth = 1
  ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py + ph); ctx.lineTo(px + pw, py + ph); ctx.stroke()
  ctx.restore()
  txt(ctx, 'T² / s²', px - 4, py - 9, { color: '#90A4AE', fs: 6.8, weight: 700, align: 'left' })
  txt(ctx, 'm / kg', px + pw - 3, py + ph - 5, { color: '#90A4AE', fs: 6.8, weight: 700, align: 'right' })
  ;[0, 1, 2].forEach((v) => txt(ctx, `${v}`, px - 5, Y(v), { color: '#78909C', fs: 6.4, weight: 700, font: MONO, align: 'right' }))
  ;[0.2, 0.6, 1.0].forEach((v) => txt(ctx, v.toFixed(1), X(v), py + ph + 9, { color: '#78909C', fs: 6.4, weight: 700, font: MONO, align: 'center' }))
  // 过原点拟合直线（逐渐画出）
  if (t >= TL2.FIT0) {
    const uf = clamp01((t - TL2.FIT0) / (TL2.FIT1 - TL2.FIT0))
    const xEnd = xMax * uf
    ctx.save()
    ctx.strokeStyle = '#81C784'; ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(X(0), Y(0))
    ctx.lineTo(X(xEnd), Y(FIT.slope * xEnd))
    ctx.stroke()
    ctx.restore()
    if (uf >= 1) {
      txt(ctx, `T² = (4π²/k)·m　斜率 = ${FIT.slope.toFixed(3)} s²/kg`, px + 8, py + 12, { color: '#A5D6A7', fs: 7.2, weight: 800, font: MONO })
    }
  }
  // 数据点
  for (let i = 0; i < nPts; i += 1) {
    const p = IDEAL[i]
    const cx = X(p.m)
    const cy = Y(T2P[i])
    const age = t - TL2.P[i]
    if (age < 0.7) {
      ctx.save()
      ctx.strokeStyle = hexA('#FFD54F', Math.max(0, 0.9 - age * 1.2)); ctx.lineWidth = 1.5
      ctx.beginPath(); ctx.arc(cx, cy, 4 + age * 12, 0, Math.PI * 2); ctx.stroke()
      ctx.restore()
    }
    ctx.fillStyle = '#FFD54F'
    ctx.beginPath(); ctx.arc(cx, cy, 3.3, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 0.9; ctx.stroke()
    txt(ctx, `${i + 1}`, i === IDEAL.length - 1 ? cx - 6 : cx + 5, cy - 6, { color: '#FFE082', fs: 7.0, weight: 900, font: MONO, align: i === IDEAL.length - 1 ? 'right' : 'left' })
  }
  // 斜率三角形
  if (t >= TL2.SLOPE) {
    const xa = 0.2
    const xb = xa + DM
    const ya = FIT.slope * xa
    const yb = FIT.slope * xb
    ctx.save()
    ctx.strokeStyle = '#FF8A65'; ctx.lineWidth = 1.4
    ctx.setLineDash([4, 3])
    ctx.beginPath()
    ctx.moveTo(X(xa), Y(ya)); ctx.lineTo(X(xb), Y(ya)); ctx.lineTo(X(xb), Y(yb))
    ctx.stroke()
    ctx.restore()
    txt(ctx, `Δm = ${DM.toFixed(2)} kg`, (X(xa) + X(xb)) / 2, Y(ya) + 10, { color: '#FF8A65', fs: 6.8, weight: 900, align: 'center', font: MONO })
    ctx.save()
    ctx.translate(X(xb) - 7, (Y(ya) + Y(yb)) / 2)
    ctx.rotate(-Math.PI / 2)
    txt(ctx, `ΔT² = ${DT2.toFixed(2)} s²`, 0, 0, { color: '#FF8A65', fs: 6.8, weight: 900, align: 'center', font: MONO })
    ctx.restore()
  }
  resultBox(ctx, gx + 8, gy + gh - 26, gw - 16, 20, t >= TL2.SLOPE ? `斜率 = ${FIT.slope.toFixed(3)} s²/kg → k = 4π²/斜率 = ${(4 * Math.PI * Math.PI / FIT.slope).toFixed(1)} N/m` : '4 个点 → 连成过原点的直线 → 求斜率 = 4π²/k', { col: '#FFD54F', on: t >= TL2.SLOPE, fs: 8.4 })
}

/* ================================================================== */
/* 第 ① 步：认识简谐运动                                                */
/* ================================================================== */
function drawStep0(ctx, G, t) {
  const O = oscGeom(G)
  const on = t >= TL0.SW0
  const tau = on ? Math.min(WIN0, Math.max(0, t - TL0.SW0) * SLOW0) : 0 // 物理时间 τ：画面慢放 SLOW0 倍
  const xNow = on ? DEFAULTS.A * Math.cos(W0 * tau) : DEFAULTS.A
  topPills(ctx, G, [['从 x = +A 静止释放', '#FFB74D'], ['回复力 F = −kx（指向平衡位置）', '#EF9A9A'], [`慢放 ×${SLOW0.toFixed(1)}（非真实时间）`, '#90A4AE']], G.x0 + 2)
  drawOscillator(ctx, G, O, { xNow, A: DEFAULTS.A, m: DEFAULTS.m, showForce: on })
  drawXtGraph(ctx, G.x0, O.gy, G.stageW, O.gh, { tau, T: TDEF, A: DEFAULTS.A, win: WIN0, showBracket: t >= TL0.BRK, active: on })

  // ---------------- 面板 ----------------
  let y = headCard(ctx, G, 0)
  y += linesCard(ctx, G.panelX, y, PW, '① 弹簧振子模型（水平光滑轨道）', [
    { t: `k = ${DEFAULTS.k} N/m　m = ${DEFAULTS.m.toFixed(2)} kg　A = ${DEFAULTS.A.toFixed(2)} m`, col: '#CFD8DC', mono: true },
    { t: '以平衡位置 O 为原点，x = +A 处静止释放', col: '#CFD8DC' },
    { t: '回复力 F = −kx：与位移成正比、方向相反', col: '#64B5F6', mono: true, big: true },
  ]) + 6
  const r2 = [
    { t: 'x–t 图线是余弦曲线 → 简谐运动', col: '#81C784' },
    { t: `x = ±A 时 F 最大：F_max = kA = ${FMAX.toFixed(2)} N`, col: '#FFB74D' },
    { t: 'x = 0（平衡位置）时 F = 0、a = 0', col: '#CFD8DC' },
    { t: 'a 与 x 反相、v 比 x 超前 T/4（第 ② 步细看）', col: '#CFD8DC' },
  ].filter((_, i) => (i === 0 ? t >= TL0.SW0 + 0.8 : i === 1 ? t >= TL0.SW0 + 2.0 : i === 2 ? t >= TL0.SW0 + 3.4 : t >= TL0.BRK))
  y += linesCard(ctx, G.panelX, y, PW, '② 为什么是简谐运动？', r2.length ? r2 : [{ t: '点「▶ 演示」观察振子与 x–t 图线…', col: '#607D8B' }]) + 6
  // 公式卡
  const ch = 72
  darkPanel(ctx, G.panelX, y, PW, ch)
  txt(ctx, '③ 运动规律与周期', G.panelX + 11, y + 14, { color: '#FFD54F', fs: 9.6, weight: 900 })
  if (t >= TL0.FORM) {
    txt(ctx, 'x = A·cos(ωτ)　ω = √(k/m)', G.panelX + 11, y + 31, { color: '#FFE082', fs: 10.6, weight: 900, font: MONO })
    txt(ctx, `ω = √(20/0.50) = ${W0.toFixed(2)} rad/s　T = 2π/ω = ${TDEF.toFixed(3)} s`, G.panelX + 11, y + 47, { color: '#A5D6A7', fs: fitFs(ctx, `ω = √(20/0.50) = ${W0.toFixed(2)} rad/s　T = 2π/ω = ${TDEF.toFixed(3)} s`, 8.0, PW - 22, MONO), weight: 800, font: MONO })
    txt(ctx, `T = 2π√(m/k) = 2π√(0.50/20) = ${TDEF.toFixed(3)} s`, G.panelX + 11, y + 61, { color: '#90A4AE', fs: 7.8, weight: 700, font: MONO })
  } else {
    txt(ctx, '看左侧：A、k、m → 找 x 随时间变化的规律与周期 T', G.panelX + 11, y + 40, { color: '#607D8B', fs: 7.8, weight: 700 })
  }
  y += ch + 6
  resultBox(ctx, G.panelX, y, PW, 30, t >= TL0.CONC ? `简谐运动：F = −kx，T = 2π√(m/k) = ${TDEF.toFixed(3)} s` : 'T = ?（继续看演示）', { col: '#FFD54F', on: t >= TL0.CONC, fs: 9.6 })
}

/* ================================================================== */
/* 第 ② 步：x、v、a（F）的变化规律                                       */
/* ================================================================== */
function drawStep1(ctx, G, t) {
  const O = oscGeom(G)
  const on = t >= TL1.RUN0
  const u = clamp01((t - TL1.RUN0) / (TL1.RUN1 - TL1.RUN0))
  const tau = (on ? u : 0) * TDEF
  const st = shmState(TR, tau)
  const xNow = on ? st.x : DEFAULTS.A
  topPills(ctx, G, [[`x = +A 静止释放`, '#FFB74D'], [`a = −(k/m)·x = −ω²x`, '#EF9A9A'], [`慢放 ×${SLOW1.toFixed(1)}（非真实时间）`, '#90A4AE']], G.x0 + 2)
  drawOscillator(ctx, G, O, { xNow, A: DEFAULTS.A, m: DEFAULTS.m, showForce: false })
  drawTriGraph(ctx, G.x0, O.gy, G.stageW, O.gh, { tau, T: TDEF, win: TDEF, active: on, st })

  // ---------------- 面板 ----------------
  let y = headCard(ctx, G, 1)
  const r1 = [
    { t: `τ = 0（x = +A）：v = 0，a = −ω²A = −${AMAX.toFixed(2)} m/s²`, col: t >= TL1.GO ? '#EF9A9A' : '#455A64', mono: true, fs: 8.0 },
    { t: 'x → 0：|v| 变大，|a|、|F| 变小（振子加速）', col: t >= TL1.RUN0 + TDEF / 6 ? '#CFD8DC' : '#455A64', fs: 8.0 },
    { t: `τ = T/4（x = 0）：v = −${VMAX.toFixed(3)} m/s（最大），a = 0`, col: t >= TL1.RUN0 + (TDEF / 4) * (TL1.RUN1 - TL1.RUN0) / TDEF ? '#A5D6A7' : '#455A64', mono: true, fs: 8.0 },
    { t: `τ = T/2（x = −A）：v = 0，a = +${AMAX.toFixed(2)} m/s²`, col: t >= TL1.RUN0 + (TL1.RUN1 - TL1.RUN0) / 2 ? '#FFB74D' : '#455A64', mono: true, fs: 8.0 },
  ]
  // 用 tau 判断前两行的出现时刻
  r1[1].col = tau >= TDEF / 8 ? '#CFD8DC' : '#455A64'
  r1[2].col = tau >= TDEF / 4 ? '#A5D6A7' : '#455A64'
  r1[3].col = tau >= TDEF / 2 ? '#FFB74D' : '#455A64'
  y += linesCard(ctx, G.panelX, y, PW, '② 一个周期里：x、v、a 怎样变化', r1, { lh: 14.0 }) + 6
  if (t >= TL1.RUN1 - 1.4) {
    y += linesCard(ctx, G.panelX, y, PW, '③ 相位关系（谁快谁慢）', [
      { t: 'a 与 x 反相：x 最大时 |a| 最大、方向相反', col: '#EF9A9A', fs: 8.2 },
      { t: 'v 比 x 超前 T/4：x 最大时 v = 0；x = 0 时 |v| 最大', col: '#A5D6A7', fs: 8.2 },
      { t: 'x、v、a 的周期相同，都是 T', col: '#CFD8DC', fs: 8.2 },
    ]) + 6
  }
  // 峰值卡
  const ch = 72
  darkPanel(ctx, G.panelX, y, PW, ch)
  txt(ctx, '④ 三个最大值（代入 k = 20、m = 0.50、A = 0.10）', G.panelX + 11, y + 14, { color: '#FFD54F', fs: 9.2, weight: 900 })
  txt(ctx, `a_max = ω²A = (k/m)A = ${AMAX.toFixed(2)} m/s²`, G.panelX + 11, y + 31, { color: '#EF9A9A', fs: 8.6, weight: 900, font: MONO })
  txt(ctx, `v_max = ωA = A√(k/m) = ${VMAX.toFixed(3)} m/s`, G.panelX + 11, y + 46, { color: '#A5D6A7', fs: 8.6, weight: 900, font: MONO })
  txt(ctx, `F_max = kA = ${FMAX.toFixed(2)} N　→　a = −(k/m)x`, G.panelX + 11, y + 61, { color: '#FFE082', fs: 8.4, weight: 800, font: MONO })
  y += ch + 6
  resultBox(ctx, G.panelX, y, PW, 30, t >= TL1.CONC ? `x 最大 → v = 0，a、F 最大；x = 0 → v 最大，a = F = 0` : '继续看：x、v、a 在何处取最值？', { col: '#FFD54F', on: t >= TL1.CONC, fs: 8.8 })
}

/* ================================================================== */
/* 第 ③ 步：探究周期 T 与 m、k 的关系（T²–m 图线）                         */
/* ================================================================== */
function drawStep2(ctx, G, t) {
  const O = oscGeom(G)
  const nPts = TL2.P.filter((p) => t >= p).length
  const curI = t < TL2.GO ? 0 : Math.max(0, nPts - 1)
  const mCur = M_STEPS[curI]
  const tI = IDEAL[curI]
  const tStart = curI === 0 ? TL2.GO : TL2.P[curI]
  const tauL = Math.max(0, t - tStart)
  const omegaCur = Math.sqrt(DEFAULTS.k / mCur)
  const xNow = DEFAULTS.A * Math.cos(omegaCur * tauL) // 振幅固定 A = 0.10 m，质量改变 → ω 改变
  const T2P = IDEAL.map((p) => p.T2)
  topPills(ctx, G, [[`k = ${FIT_K} N/m（不变）`, '#64B5F6'], [`A = ${FIT_A.toFixed(2)} m（不变）`, '#FFB74D'], [`第 ${Math.min(4, Math.max(1, curI + 1))} / 4 组 · m = ${mCur.toFixed(2)} kg`, '#81C784']], G.x0 + 2)
  drawOscillator(ctx, G, O, { xNow, A: DEFAULTS.A, m: mCur, showForce: false })
  // 当前组小读数（画在舞台右上，刻度尺上方）
  const rx = G.stageRight - 110
  const ry = G.stageTop + 50
  darkPanel(ctx, rx, ry, 108, 44)
  txt(ctx, `m = ${mCur.toFixed(2)} kg`, rx + 8, ry + 12.5, { color: '#81C784', fs: 8.0, weight: 900, font: MONO })
  txt(ctx, `T = ${tI.T.toFixed(3)} s`, rx + 8, ry + 26.5, { color: '#FFE082', fs: 8.4, weight: 900, font: MONO })
  txt(ctx, `T² = ${tI.T2.toFixed(2)} s²`, rx + 8, ry + 38.5, { color: '#CFD8DC', fs: 7.4, weight: 800, font: MONO })
  drawT2MGraph(ctx, G.x0, O.gy, G.stageW, O.gh, { t, nPts, T2P })

  // ---------------- 面板 ----------------
  let y = headCard(ctx, G, 2)
  const rows = []
  for (let i = 0; i < nPts; i += 1) {
    const p = IDEAL[i]
    rows.push({ t: `m ${M_STEPS[i].toFixed(2)} kg：T ${p.T.toFixed(3)} s，T² ${p.T2.toFixed(2)} s²`, col: '#CFD8DC', mono: true, fs: 8.2 })
  }
  if (rows.length === 0) rows.push({ t: '点「▶ 演示」：质量 m 逐次改变，图上依次描点…', col: '#607D8B', fs: 8.2 })
  y += linesCard(ctx, G.panelX, y, PW, '③ 换质量 m 测 4 组（k = 20 N/m、A = 0.10 m 不变）', rows, { lh: 13.6 }) + 6
  const rows2 = []
  if (t >= TL2.FIT0) rows2.push({ t: '4 个点在过原点的直线上：T² ∝ m', col: '#81C784', fs: 8.4 })
  if (t >= TL2.SLOPE) {
    rows2.push({ t: `斜率 = ΔT²/Δm = ${DT2.toFixed(2)} / ${DM.toFixed(2)} = ${FIT.slope.toFixed(3)} s²/kg`, col: '#FFE082', mono: true, big: true, fs: 9.0 })
    rows2.push({ t: `k = 4π²/斜率 = 4π² / ${FIT.slope.toFixed(3)} = ${(4 * Math.PI * Math.PI / FIT.slope).toFixed(1)} N/m`, col: '#FFE082', mono: true, big: true, fs: 9.0 })
    rows2.push({ t: 'T² = (4π²/k)·m  ⇔  T = 2π√(m/k)', col: '#A5D6A7', mono: true, fs: 8.0 })
  } else if (t >= TL2.FIT0) {
    rows2.push({ t: '正在画拟合直线…', col: '#90A4AE', fs: 8.2 })
  } else {
    rows2.push({ t: '描点完成 → 连成过原点的光滑直线 → 求斜率', col: '#607D8B', fs: 8.2 })
  }
  y += linesCard(ctx, G.panelX, y, PW, '④ 图线 → 斜率 → 求 k', rows2, { lh: 13.8 }) + 6
  if (t >= TL2.FIT0 - 0.4) {
    y += linesCard(ctx, G.panelX, y, PW, '⑤ 等时性：周期与振幅 A 无关', [
      { t: `A = 0.05 → 0.10 → 0.15 m：T 都是 ${TDEF.toFixed(3)} s`, col: '#CFD8DC', mono: true, fs: 8.0 },
      { t: `周期只由 m、k 决定：m→2m 则 T→${(TDEF * Math.SQRT2).toFixed(3)} s；k→4k 则 T→${(TDEF / 2).toFixed(3)} s`, col: '#90A4AE', fs: 7.6 },
    ], { lh: 13.6 }) + 6
  }
  resultBox(ctx, G.panelX, y, PW, 30, t >= TL2.CONC ? `k = 4π²/斜率 = ${FIT_K.toFixed(1)} N/m（斜率 ${FIT.slope.toFixed(3)} s²/kg）` : 'k = ?（继续看演示）', { col: '#FFD54F', on: t >= TL2.CONC, fs: 9.2 })
}

/* ================================================================== */
/* 第 ④ 步：能量转化与易错辨析                                            */
/* ================================================================== */
function drawEnergyCard(ctx, gx, gy, gw, gh, { tau, T, win, active }) {
  darkPanel(ctx, gx, gy, gw, gh)
  txt(ctx, `能量转化：Ek（绿）+ Ep（橙）= E = ½kA² = ${E0.toFixed(2)} J（守恒）`, gx + 10, gy + 13, { color: '#ECEFF1', fs: fitFs(ctx, `能量转化：Ek（绿）+ Ep（橙）= E = ½kA² = ${E0.toFixed(2)} J（守恒）`, 9.0, gw - 20), weight: 900 })
  const e = energyAt(TR, tau)
  // 堆叠条
  const bx = gx + 14
  const by = gy + 28
  const bw = gw - 28
  const bh = 18
  rr(ctx, bx, by, bw, bh, 4)
  ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fill()
  const wEk = bw * (e.E > 0 ? e.Ek / e.E : 0)
  const wEp = bw - wEk
  ctx.save()
  rr(ctx, bx, by, bw, bh, 4); ctx.clip()
  ctx.fillStyle = '#66BB6A'
  ctx.fillRect(bx, by, wEk, bh)
  ctx.fillStyle = '#FFB74D'
  ctx.fillRect(bx + wEk, by, wEp, bh)
  ctx.restore()
  rr(ctx, bx, by, bw, bh, 4)
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 0.9; ctx.stroke()
  txt(ctx, `Ek = ${e.Ek.toFixed(3)} J`, bx, by + bh + 11, { color: '#81C784', fs: 8.2, weight: 900, font: MONO })
  txt(ctx, `Ep = ${e.Ep.toFixed(3)} J`, bx + bw / 2, by + bh + 11, { color: '#FFB74D', fs: 8.2, weight: 900, font: MONO, align: 'center' })
  txt(ctx, `E = ${e.E.toFixed(3)} J`, bx + bw, by + bh + 11, { color: '#FFD54F', fs: 8.2, weight: 900, font: MONO, align: 'right' })
  // Ek/E、Ep/E 曲线
  const px = gx + 30
  const py = gy + 68
  const pw = gw - 30 - 14
  const ph = gh - 68 - 26
  const X = (sv) => px + pw * (sv / win)
  const Y = (n) => py + ph * (1 - n)
  ctx.save()
  ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.lineWidth = 0.7
  for (let k = 1; k <= 3; k += 1) { ctx.beginPath(); ctx.moveTo(X((T * k) / 2), py); ctx.lineTo(X((T * k) / 2), py + ph); ctx.stroke() }
  ctx.strokeStyle = 'rgba(255,255,255,0.30)'; ctx.lineWidth = 1
  ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py + ph); ctx.lineTo(px + pw, py + ph); ctx.stroke()
  ctx.restore()
  txt(ctx, '1', px - 5, Y(1), { color: '#78909C', fs: 6.4, weight: 700, font: MONO, align: 'right' })
  txt(ctx, '0', px - 5, Y(0), { color: '#78909C', fs: 6.4, weight: 700, font: MONO, align: 'right' })
  ;[['T/2', 0.5], ['T', 1], ['3T/2', 1.5], ['2T', 2]].forEach(([lab, f]) => {
    if (X(T * f) <= px + pw + 0.5) txt(ctx, lab, X(T * f), py + ph + 9, { color: '#78909C', fs: 6.6, weight: 700, font: MONO, align: 'center' })
  })
  if (active && tau > 0) {
    const drawCurve = (fn, color, dash) => {
      ctx.save()
      ctx.strokeStyle = color; ctx.lineWidth = 1.9; ctx.lineJoin = 'round'
      if (dash) ctx.setLineDash([4, 3])
      ctx.beginPath()
      const N = 160
      for (let i = 0; i <= N; i += 1) {
        const sv = (tau * i) / N
        if (i === 0) ctx.moveTo(X(sv), Y(fn(sv))); else ctx.lineTo(X(sv), Y(fn(sv)))
      }
      ctx.stroke()
      ctx.restore()
    }
    drawCurve((sv) => Math.sin((2 * Math.PI * sv) / T) ** 2, '#66BB6A', false)
    drawCurve((sv) => Math.cos((2 * Math.PI * sv) / T) ** 2, '#FFB74D', true)
    ctx.save()
    ctx.strokeStyle = 'rgba(255,213,79,0.4)'; ctx.lineWidth = 0.8; ctx.setLineDash([2, 2])
    ctx.beginPath(); ctx.moveTo(X(tau), py); ctx.lineTo(X(tau), py + ph); ctx.stroke()
    ctx.restore()
    ctx.fillStyle = '#FFD54F'
    ctx.beginPath(); ctx.arc(X(tau), Y(e.Ek / e.E), 2.6, 0, Math.PI * 2); ctx.fill()
  }
  const note = 'Ek 实线（绿）、Ep 虚线（橙）： 每过 T/2 互换一次； x = ±A 时 Ep 最大、Ek = 0；x = 0 时 Ek 最大、Ep = 0'
  txt(ctx, note, gx + gw / 2, gy + gh - 9, { color: '#90A4AE', fs: fitFs(ctx, note, 6.8, gw - 16), weight: 700, align: 'center' })
}

function drawStep3(ctx, G, t) {
  const O = oscGeom(G)
  const on = t >= TL3.SW0
  const tau = on ? Math.min(WIN0, Math.max(0, t - TL3.SW0) * SLOW3) : 0 // 物理时间 τ（慢放 SLOW3 倍）
  const xNow = on ? DEFAULTS.A * Math.cos(W0 * tau) : DEFAULTS.A
  topPills(ctx, G, [[`E = ½kA² = ${E0.toFixed(3)} J`, '#FFD54F'], ['Ep（橙）⇌ Ek（绿），总和守恒', '#81C784'], [`慢放 ×${SLOW3.toFixed(1)}（非真实时间）`, '#90A4AE']], G.x0 + 2)
  drawOscillator(ctx, G, O, { xNow, A: DEFAULTS.A, m: DEFAULTS.m, showForce: false })
  drawEnergyCard(ctx, G.x0, O.gy, G.stageW, O.gh, { tau, T: TDEF, win: WIN0, active: on })

  // ---------------- 面板 ----------------
  let y = headCard(ctx, G, 3)
  const r1 = [
    { t: `E = ½kA² = ½×${DEFAULTS.k}×${DEFAULTS.A.toFixed(2)}² = ${E0.toFixed(2)} J（守恒）`, col: t >= TL3.GO ? '#FFE082' : '#455A64', mono: true, big: true, fs: 8.8 },
    { t: 'x = ±A：Ep 最大 = E，Ek = 0（v = 0）', col: t >= TL3.SW0 ? '#FFB74D' : '#455A64', fs: 8.4 },
    { t: `x = 0：Ek 最大 = E，Ep = 0（v_max = ${VMAX.toFixed(3)} m/s）`, col: t >= TL3.C1 ? '#A5D6A7' : '#455A64', fs: 8.2 },
    { t: 'Ek、Ep 每过 T/2 互换一次 → 变化周期是 T/2', col: t >= TL3.C2 ? '#CFD8DC' : '#455A64', fs: 8.2 },
  ]
  y += linesCard(ctx, G.panelX, y, PW, '④ 能量转化（理想无阻尼 → 机械能守恒）', r1, { lh: 13.6 }) + 6
  if (t >= TL3.C1) {
    y += linesCard(ctx, G.panelX, y, PW, '⑤ 振幅 A 变化：E 变、T 不变（k = 20、m = 0.50）', [
      { t: `A = 0.05 m：E = ${EA[0].E.toFixed(3)} J，T = ${EA[0].T.toFixed(3)} s`, col: '#CFD8DC', mono: true, fs: 8.0 },
      { t: `A = 0.10 m：E = ${EA[1].E.toFixed(3)} J，T = ${EA[1].T.toFixed(3)} s`, col: '#FFE082', mono: true, fs: 8.0 },
      { t: `A = 0.15 m：E = ${EA[2].E.toFixed(3)} J，T = ${EA[2].T.toFixed(3)} s`, col: '#CFD8DC', mono: true, fs: 8.0 },
      { t: 'E ∝ A²，而周期 T 与振幅无关（等时性）', col: '#A5D6A7', fs: 8.2 },
    ], { lh: 13.4 }) + 6
  }
  if (t >= TL3.LIST) {
    const errs = [
      { a: '认为“振幅 A 越大，周期 T 越大”', b: '错：T = 2π√(m/k) 与 A 无关（等时性）' },
      { a: '认为“x 最大时速度 v 最大”', b: '错：x 最大时 v = 0，a、F 最大' },
      { a: '认为“一个周期路程 = 2A”', b: '错：一个周期路程 = 4A = 0.40 m' },
      { a: '认为“平衡位置 a 最大”', b: '错：x = 0 → a = 0、v 最大；a 最大在 x = ±A' },
    ]
    const eh = 24 + errs.length * 22 + 4
    darkPanel(ctx, G.panelX, y, PW, eh)
    txt(ctx, '⑥ 常见错误 → 辨析', G.panelX + 11, y + 14, { color: '#FFD54F', fs: 9.6, weight: 900 })
    errs.forEach((r, i) => {
      const ry = y + 22 + i * 22
      rr(ctx, G.panelX + 7, ry, PW - 14, 20, 6)
      ctx.fillStyle = 'rgba(255,235,238,0.10)'; ctx.fill()
      ctx.strokeStyle = 'rgba(239,154,154,0.42)'; ctx.lineWidth = 0.8; ctx.stroke()
      txt(ctx, r.a, G.panelX + 14, ry + 7.5, { color: '#EF9A9A', fs: 8.0, weight: 900 })
      txt(ctx, r.b, G.panelX + 14, ry + 15.5, { color: '#CFD8DC', fs: 7.2, weight: 700 })
    })
    y += eh + 6
  }
  resultBox(ctx, G.panelX, y, PW, 30, t >= TL3.CONC ? `E = ½kA² = ${E0.toFixed(2)} J 守恒；T = 2π√(m/k) 与 A 无关` : '继续看：能量怎样转化？哪些说法是错的？', { col: t >= TL3.CONC ? '#81C784' : '#FFD54F', on: t >= TL3.CONC, fs: 9.2 })
}

/* ================================================================== */
/* 主绘制                                                              */
/* ================================================================== */
function drawScene(ctx, L, step, t) {
  const G = shGeom(L)
  drawGvDarkSpace(ctx, L)
  drawTopBar(ctx, L, G, TOP_TITLE[step], CHIPS[step])
  // 底部旁白字幕：按演示进度切换 STEP_CANVAS 的 4 句要点
  const ci = Math.min(STEP_CANVAS[step].length - 1, Math.floor((t / DUR[step]) * STEP_CANVAS[step].length))
  const cap = `▸ ${STEP_CANVAS[step][ci]}`
  const capFs = fitFs(ctx, cap, 9.0, L.right - L.left - 52 - PW - 16)
  txt(ctx, cap, L.left + 16, L.top + L.H - 16, { color: '#B0C4D0', fs: capFs, weight: 700 })
  if (step === 0) drawStep0(ctx, G, t)
  else if (step === 1) drawStep1(ctx, G, t)
  else if (step === 2) drawStep2(ctx, G, t)
  else drawStep3(ctx, G, t)
}

/* ================================================================== */
/* 组件                                                                */
/* ================================================================== */
export default function SimpleHarmonicMotionScene() {
  const { compact, portrait } = useStageLayout()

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
        const L = shLayout(w, h)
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
    '▶ 演示：k = 20 N/m、m = 0.50 kg 的弹簧振子从 x = +A 释放，描出 x–t 图线',
    '▶ 演示：慢放一个周期，看 x、v、a（F）怎样随时间变化',
    '▶ 演示：只换质量 m 测 4 组，描点作出 T²–m 图线求 k',
    '▶ 演示：看动能、势能如何转化，辨析 4 个常见错误',
  ]
  const PRIMARY_RUN = [
    '正在演示：弹簧振子往复运动，x–t 余弦曲线正在描出…',
    '正在演示：慢放一个周期，x、v、a 三条曲线正在描出…',
    '正在演示：质量 m 逐次改变，T²–m 图线描点、拟合…',
    '正在演示：能量在动能与势能之间转化，总和不变…',
  ]
  const primaryLabel = !s.run ? PRIMARY_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]

  // 侧栏 live 卡（3 项；不提前剧透）—— 第 4 项为手机横屏用的短标签
  const GOLD_D = '#B26A00' // 金色在白底上对比不足，侧栏用深金
  let liveItems
  if (step === 0) {
    const tau = t < TL0.SW0 ? 0 : Math.min(WIN0, (t - TL0.SW0) * SLOW0)
    const st = shmState(TR, tau)
    liveItems = [
      ['振幅 A', t >= TL0.GO ? `${DEFAULTS.A.toFixed(2)} m` : '—', t >= TL0.GO ? COL.blue : COL.gray, '振幅 A'],
      ['位移 x', t >= TL0.SW0 ? `${st.x >= 0 ? '+' : ''}${st.x.toFixed(3)} m` : '—', t >= TL0.SW0 ? COL.orange : COL.gray, '位移 x'],
      ['周期 T', t >= TL0.BRK ? `${TDEF.toFixed(3)} s` : '—', t >= TL0.BRK ? GOLD_D : COL.gray, '周期 T'],
    ]
  } else if (step === 1) {
    const u = clamp01((t - TL1.RUN0) / (TL1.RUN1 - TL1.RUN0))
    const st = shmState(TR, (t < TL1.RUN0 ? 0 : u) * TDEF)
    liveItems = [
      ['位移 x', t >= TL1.RUN0 ? `${st.x >= 0 ? '+' : ''}${st.x.toFixed(3)} m` : '—', t >= TL1.RUN0 ? COL.blue : COL.gray, '位移 x'],
      ['速度 v', t >= TL1.RUN0 ? `${st.v >= 0 ? '+' : ''}${st.v.toFixed(3)} m/s` : '—', t >= TL1.RUN0 ? COL.green : COL.gray, '速度 v'],
      ['加速度 a', t >= TL1.RUN0 ? `${st.a >= 0 ? '+' : ''}${st.a.toFixed(2)} m/s²` : '—', t >= TL1.RUN0 ? COL.red : COL.gray, '加速度 a'],
    ]
  } else if (step === 2) {
    const nPts = TL2.P.filter((p) => t >= p).length
    liveItems = [
      ['已测质量 m', t >= TL2.P[0] ? `${nPts} / 4` : '—', t >= TL2.P[0] ? GOLD_D : COL.gray, '已测 m'],
      ['斜率 ΔT²/Δm', t >= TL2.SLOPE ? `${FIT.slope.toFixed(3)} s²/kg` : '—', t >= TL2.SLOPE ? COL.orange : COL.gray, '斜率'],
      ['k = 4π² / 斜率', t >= TL2.SLOPE ? `${FIT_K.toFixed(1)} N/m` : '—', t >= TL2.SLOPE ? COL.green : COL.gray, 'k = 4π²/斜率'],
    ]
  } else {
    const tau = t < TL3.SW0 ? 0 : Math.min(WIN0, (t - TL3.SW0) * SLOW3)
    const e = energyAt(TR, tau)
    liveItems = [
      ['动能 Ek', t >= TL3.SW0 ? `${e.Ek.toFixed(3)} J` : '—', t >= TL3.SW0 ? COL.green : COL.gray, '动能 Ek'],
      ['势能 Ep', t >= TL3.SW0 ? `${e.Ep.toFixed(3)} J` : '—', t >= TL3.SW0 ? COL.orange : COL.gray, '势能 Ep'],
      ['总能 E', t >= TL3.GO ? `${e.E.toFixed(3)} J` : '—', t >= TL3.GO ? GOLD_D : COL.gray, '总能 E'],
    ]
  }

  const footNote = compact
    ? `口径：ω = √(k/m)，T = 2π√(m/k)；x = A·cos(ωτ)、v = −Aω·sin(ωτ)、a = −(k/m)x；E = ½kA² 守恒；累积法 t = round(nT + 0.10, 0.01 s)、T测 = t/n；k = 20 N/m、A = 0.10 m 下 T²–m 拟合求 k；画面 1 m = 520 px，慢放倍率见画布（非真实时间）。`
    : `口径：水平弹簧振子（光滑轨道、理想无阻尼）：ω = √(k/m)，T = 2π√(m/k)，f = 1/T；从 x = +A 最大位移处静止释放（τ = 0）：x = A·cos(ωτ)，v = −Aω·sin(ωτ)，a = −(k/m)x = −ω²x，F = −kx；a_max = ω²A = ${AMAX.toFixed(2)} m/s²，v_max = ωA = ${VMAX.toFixed(3)} m/s，F_max = kA = ${FMAX.toFixed(2)} N；理想无阻尼机械能守恒 E = Ek + Ep = ½kA² = ½mv_max² = ${E0.toFixed(2)} J。累积法（实验口径）：从最大位移释放、第一次经过平衡位置时按表起表，同方向过平衡位置计 1 次全振动，数 n 次停表，模型含固定按表误差 +0.10 s：t = round(n·T + 0.10, 0.01 s)，T测 = t/n，偏差 = (T测 − T)/T。Tab1 图线用理想值（无按表误差）：T²–m 斜率 = 4π²/k = ${FIT.slope.toFixed(4)} s²/kg → k = 20.00 N/m；Tab2 实测拟合会略低（约 −0.96%）。四质量实测（n = 10）：m 0.20/0.30/0.50/1.00 kg → t ${M_STEPS.map((m) => shmTrial({ k: 20, m, A: 0.1, n: 10 }).t.toFixed(2)).join(' / ')} s、T测 ${M_STEPS.map((m) => shmTrial({ k: 20, m, A: 0.1, n: 10 }).Tmeas.toFixed(3)).join(' / ')} s。画面：弹簧振子按 1 m = 520 设计 px（5.2 px/cm）折算，振幅 A = 0.10 m 对应 52 px；第 ① 步慢放 ×${SLOW0.toFixed(1)}、第 ② 步慢放 ×${SLOW1.toFixed(1)}、第 ④ 步慢放 ×${SLOW3.toFixed(1)}（均已在画布标注，非真实时间）。`
  const title = '简谐运动'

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
        <NbShmLab key={labKey} />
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
                {running ? '演示中…' : done ? '↺ 再演示' : '▶ 演示'}
              </button>
            </div>
          )}
          <div style={styles.canvasWrap}>
            <canvas ref={canvasRef} style={styles.canvasAbs} />
          </div>
        </div>

        <aside className="scene-side" data-mp-keep="1" style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
          <div style={styles.sideScroll}>
            <div style={styles.panelHead}>
              <div style={{ minWidth: 0 }}>
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 14.5, whiteSpace: 'nowrap' } : null) }}>{compact ? '简谐运动' : '⏱ 简谐运动 · 弹簧振子'}</div>
                <div style={{ ...styles.panelSub, ...(compact ? { fontSize: 10, whiteSpace: 'nowrap' } : null) }}>{compact ? 'T = 2π√(m/k) · 弹簧振子' : RIGHT_TIP}</div>
              </div>
              {/* 手机横屏侧栏只有 ~240 px：徽标与标题并排会把标题裁掉 → compact 隐藏徽标 */}
              {!compact && <span style={styles.badge}>实验 · 模型定量</span>}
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
              {liveItems.map(([k, v, color, short]) => (
                <div key={k} style={styles.liveItem}>
                  <span style={compact ? { whiteSpace: 'nowrap', fontSize: 10.8 } : null}>{compact && short ? short : k}</span>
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
/* 样式（全幅场景画布 + 加宽侧栏，与 PendulumScene 同一套）               */
/* ================================================================== */
const styles = {
  workspace: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#F8FAFC' },
  workspaceStack: { flexDirection: 'column' },
  demoPane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },
  demoPaneStack: { flex: '0 0 auto', height: '38vh', minHeight: 250 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvasAbs: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 14, background: '#070D1A', touchAction: 'none', boxShadow: '0 2px 12px rgba(30,60,90,0.10)' },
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