import React, { useRef, useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import SceneShell from '../ui/SceneShell'
import RichText from '../ui/RichText'
import NbUniversalGravitationLab from './NbUniversalGravitationLab'
import {
  G_SURFACE, M_EARTH_REAL, DEMO_M, R_STEPS, MASS_PAIRS,
  gravForce, sphereRadius, torsionState, torsionKappa, torsionI,
  torsionThetaRel, torsionApproachRel, earthMass, moonTest,
} from './gravitationModel'
import {
  GP_PANEL_W, TAB1_PPM, TORSION_MAG,
  gravLayout, gvGeom, drawGvDarkSpace, drawLeadSphere, drawGvArrow, drawGvDim,
  drawTorsionRig, hexA, rr, txt, FONT, MONO,
} from './gravitationRig'
import { drawKpGraph } from './keplerRig'

const COL = {
  blue: '#1565C0', red: '#C62828', orange: '#E65100', green: '#2E7D32', purple: '#6A1B9A',
  ink: '#263238', gray: '#78909C', teal: '#00897B', gold: '#FFD54F',
}
const PW = GP_PANEL_W

/* ================================================================== */
/* 模型数据（模块级，rAF 内只读）                                       */
/* ================================================================== */
const F0 = gravForce(DEMO_M, DEMO_M, 1.0) // ① 6.674×10⁻⁷ N
const F1S = R_STEPS.map((r) => gravForce(DEMO_M, DEMO_M, r)) // ② r = 1/2/3 m
const F3S = MASS_PAIRS.map(([a, b]) => gravForce(a, b, 1.0)) // ③ (50,100)/(100,100)/(100,200)
const TOR = torsionState(6, 'A') // ④ 大球 6 kg 正放
const TORS_PPM = 560 // ④ 扭秤比例尺（避免与顶部胶囊重叠：1 m = 560 px）
const I_TOR = torsionI()
const KAPPA = torsionKappa()
const EARTH_M = earthMass()
const MOON_T = moonTest()

/* ---------------- 时间轴 ---------------- */
const T0 = { GO: 0.5, F: 1.9, TINY: 3.3, G: 4.7, CONC: 5.9 }
const DUR0 = 8.6
const T1 = { GO: 0.5, R1: 2.5, M1: 3.5, R2: 5.3, M2: 6.3, R3: 8.1, CONC: 8.2 }
const REV1 = [1.6, 3.8, 6.6]
const DUR1 = 9.6
const T2 = { GO: 0.5, P0: 2.5, M0: 3.4, P1: 5.2, M1: 6.1, P2: 7.9, CONC: 8.0 }
const REV2 = [1.6, 4.2, 6.9]
const DUR2 = 9.4
const T3 = { GO: 0.7, F: 1.6, TH: 3.2, GM: 4.4, EARTH: 5.4, MOON: 6.4, CONC: 7.2 }
const DUR3 = 10.4

const DUR = [DUR0, DUR1, DUR2, DUR3]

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

/* ---------------- 小工具 ---------------- */
const SUP = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' }
function sci(v, d = 3) {
  const [m, ex] = Number(v).toExponential(d).split('e')
  return `${m}×10${String(Number(ex)).split('').map((c) => SUP[c] || c).join('')}`
}
function easeIO(u) { const v = Math.min(1, Math.max(0, u)); return v * v * (3 - 2 * v) }
function easeOut(u) { return 1 - (1 - Math.min(1, Math.max(0, u))) ** 3 }

/* ② r(t)：1.00 → 2.00 → 3.00 m */
function rAt(t) {
  if (t < T1.GO) return R_STEPS[0]
  if (t < T1.R1) return R_STEPS[0]
  if (t < T1.M1) return R_STEPS[0] + easeIO((t - T1.R1) / (T1.M1 - T1.R1)) * (R_STEPS[1] - R_STEPS[0])
  if (t < T1.R2) return R_STEPS[1]
  if (t < T1.M2) return R_STEPS[1] + easeIO((t - T1.R2) / (T1.M2 - T1.R2)) * (R_STEPS[2] - R_STEPS[1])
  return R_STEPS[2]
}
/* ③ (m₁, m₂)(t)：(50,100) → (100,100) → (100,200) kg */
function massPairAt(t) {
  if (t < T2.P0) return [MASS_PAIRS[0][0], MASS_PAIRS[0][1]]
  if (t < T2.M0) {
    const u = easeIO((t - T2.P0) / (T2.M0 - T2.P0))
    return [50 + 50 * u, 100]
  }
  if (t < T2.P1) return [100, 100]
  if (t < T2.M1) {
    const u = easeIO((t - T2.P1) / (T2.M1 - T2.P1))
    return [100, 100 + 100 * u]
  }
  return [100, 200]
}

/* ================================================================== */
/* 侧栏文案（RichText：**加粗** 只给条件/数值/易错词） ---------------- */
/* ================================================================== */
const LESSON = {
  purpose: '知道**万有引力定律**的内容与表达式 **F = G·m₁m₂/r²**；理解引力常量 G 的物理意义（**6.674×10⁻¹¹ N·m²/kg²**）；会用**控制变量法**分析 F 与 m₁m₂、r² 的关系；了解**卡文迪什扭秤**测 G、"称量地球"与**月–地检验**。',
  principle: '① 内容：自然界中任何两个物体都相互吸引，引力方向沿两物体的连线，大小与两物体**质量的乘积成正比**、与它们**距离的二次方成反比**：**F = G·m₁m₂/r²**（r：质点间距；**均匀球体取两球心距**）。\n② 引力常量 G = **6.674×10⁻¹¹ N·m²/kg²**（CODATA 2018：6.674 30×10⁻¹¹；教材常取 6.67×10⁻¹¹）—— 很小：两个 1 kg 的球相距 1 m，引力只有 6.674×10⁻¹¹ N。\n③ 卡文迪什扭秤（1798）：引力使 T 形架扭转 θ，扭转力矩 **κθ = F·L**（两个小球各受 F、力臂 L/2）；平面镜把扭角放大，光点位移 **s = 2D·tanθ**；联立 F = GMm/r² 得 **G = κθr²/(L·M·m)**。\n④ 称量地球：地面 mg ≈ GMm/R² → g = GM/R² → **M = gR²/G = 5.96×10²⁴ kg**；月–地检验：月球轨道半径约 60R → a月 = g/60² ≈ 2.7×10⁻³ m/s²，与观测 a = 4π²r/T² 吻合。',
  apparatus: '① 两个铅球（演示 100 kg，Ø25.6 cm；按 1:1 铅球 ρ = 11 340 kg/m³ 绘制，1 m = 112 px）+ 球心距标注\n② **卡文迪什扭秤**（按人教 2019 必修二 图 7.2-3 做成 1:1 教学型）：横杆 L = 200 mm、两端铅球 m = 20 g（Ø15 mm）、大球 M = 6 kg（Ø100.4 mm，球心距 r = 58.17 mm）、石英悬丝 N（T = 600 s 标定 κ）、平面镜 M、光源 + 刻度尺（±45 mm）\n③ F–1/r² 图、F–m₁m₂ 图（模型数据实时描点）\n④ 地月数据：r = 3.844×10⁸ m、T = 27.32 天、R = 6 371 km、g = 9.80 m/s²（人教必修二 7.2）',
}

const STEPS = [
  { short: '① 引力的存在' },
  { short: '② F ∝ 1/r²' },
  { short: '③ F ∝ m₁m₂' },
  { short: '④ 扭秤测 G' },
]
const TOP_TITLE = [
  '① 引力的存在：任何两个物体都相互吸引',
  '② 距离关系：质量不变，F 与 r² 成反比',
  '③ 质量关系：距离不变，F 与 m₁m₂ 成正比',
  '④ 卡文迪什扭秤：测出 G，称量地球',
]
const CHIPS = [
  ['m₁ = m₂ = 100 kg', 'r = 1.00 m', 'F = 6.674×10⁻⁷ N', 'G = 6.674×10⁻¹¹'],
  ['m₁ = m₂ = 100 kg', 'r: 1 → 2 → 3 m', 'F: 1 → 1/4 → 1/9', 'F–1/r² 过原点'],
  ['r = 1.00 m 不变', 'm₁m₂: 5→10→20 千', 'F: ×1 → ×2 → ×4', 'F–m₁m₂ 过原点'],
  ['扭秤 1:1 实物', 'M 6 kg · r 58.2 mm', 'θ 0.563° → s 29.5 mm', 'G 6.674×10⁻¹¹'],
]
const RIGHT_TIP = '人教必修二 7.2 · 模型定量'

const STEP_CANVAS = [
  [
    '两球 m₁ = m₂ = 100 kg 铅球（Ø25.6 cm），r = 1.00 m',
    '一对引力箭头沿连线指向对方：F₁₂ = F₂₁（作用力与反作用力）',
    '读出 F = Gm₁m₂/r² = 6.674×10⁻⁷ N（m₁m₂ = 10 000 kg²）',
    '记住 G：1 kg 相距 1 m 时 F 仅 6.674×10⁻¹¹ N，几乎察觉不到',
  ],
  [
    '控制变量：m₁ = m₂ = 100 kg 不变，只改 r：1.00 → 2.00 → 3.00 m',
    '箭头随 F 同步缩短：1 → 1/4 → 1/9（r 变 2 倍、3 倍）',
    '读出 F：6.674×10⁻⁷ → 1.669×10⁻⁷ → 7.416×10⁻⁸ N',
    'F–1/r² 图：3 点落在过原点直线上 → F ∝ 1/r²',
  ],
  [
    '控制变量：r = 1.00 m 不变，只改 (m₁, m₂)：',
    '(50,100) → (100,100) → (100,200) kg，m₁m₂ 变 1 : 2 : 4',
    '读出 F：3.337×10⁻⁷ → 6.674×10⁻⁷ → 1.335×10⁻⁶ N',
    'F–m₁m₂ 图：3 点落在过原点直线上 → F ∝ m₁m₂',
  ],
  [
    '1:1 扭秤：L = 200 mm、m = 20 g（Ø15 mm）、M = 6 kg',
    'r = 58.17 mm；大球移近 → T 形架扭转 θ = 0.563°（放大 12×）',
    '光点 s = 2D·tanθ = 29.5 mm → G = κθr²/(LMm) = 6.674×10⁻¹¹',
    '称量地球 M = gR²/G = 5.96×10²⁴ kg；月–地检验 a ∝ 1/r² ✓',
  ],
]

const STEP_GUIDE = [
  [
    '演示对象：两个 **100 kg 铅球**（Ø25.6 cm，按 1:1 铅球半径画，1 m = 112 px），球心距 **r = 1.00 m**。',
    '点「▶ 演示」：一对引力箭头从两球球心同时出发、指向对方 —— **F₁₂ 与 F₂₁ 等大反向**，是一对作用力与反作用力。',
    '读一读：F = Gm₁m₂/r² = 6.674×10⁻¹¹ × 100 × 100 / 1.00² = **6.674×10⁻⁷ N**。',
    '想一想：若 m₁ = m₂ = 1 kg、r = 1 m，F 只有 **6.674×10⁻¹¹ N** —— 小到几乎察觉不到，所以平时只感到地球的引力。',
  ],
  [
    '控制变量：**m₁ = m₂ = 100 kg 不变**，只改球心距 r：1.00 → 2.00 → 3.00 m（每档停 1.6 s）。',
    '盯住箭头长度：r 变 2 倍、3 倍，箭头变成原来的 **1/4、1/9** —— F 与 r² 成反比。',
    '读出三组：6.674×10⁻⁷ N、1.669×10⁻⁷ N、7.416×10⁻⁸ N（1 : 1/4 : 1/9）。',
    '看 F–1/r² 图：三个点落在**过原点的直线**上 → **F ∝ 1/r²**（若画 F–r 图是曲线，不是反比）。',
  ],
  [
    '控制变量：**r = 1.00 m 不变**，只改质量：依次 (50, 100) → (100, 100) → (100, 200) kg，m₁m₂ = 5 000 → 10 000 → 20 000 kg²。',
    '球半径随质量按 1:1 铅球变化（50 kg → 11.4 px、200 kg → 18.1 px）；箭头随 F 同步变长。',
    '读出三组：3.337×10⁻⁷ N、6.674×10⁻⁷ N、1.335×10⁻⁶ N（**1 : 2 : 4**）→ F 与 m₁m₂ 成正比。',
    '看 F–m₁m₂ 图：三个点落在**过原点的直线**上 → **F ∝ m₁m₂**。综合 ②③：**F = G·m₁m₂/r²**。',
  ],
  [
    '1:1 教学型扭秤（人教 2019 必修二 图 7.2-3）：横杆 L = 200 mm、两端铅球 m = 20 g（Ø15 mm）、大球 M = 6 kg（Ø100.4 mm）、球心距 r = 58.17 mm；石英悬丝扭摆周期 T = 600 s → κ = 4π²I/T² = 4.815×10⁻⁸ N·m/rad。',
    '点「▶ 演示」：大球移近 → 引力使 T 形架扭转，平衡时 **κθ = F·L** → F = 2.366 nN、**θ = 0.563°**（画面放大 12× 显示）。',
    '平面镜把扭角放大 2 倍并投到刻度尺上：**s = 2D·tanθ = 29.5 mm**（D = 1.50 m；光点位移按真实值 1 mm = 1 px 绘制，光路横向距离为示意）。',
    '联立 F = GMm/r² → **G = κθr²/(L·M·m) = 6.674×10⁻¹¹ N·m²/kg²**；再称量地球：M = gR²/G = **5.96×10²⁴ kg**；月–地检验：a月 = g/60.3² = 2.69×10⁻³ m/s² ↔ 4π²r/T² = 2.72×10⁻³ m/s²（差 1.2%）✓。',
  ],
]

const STEP_NOTES = [
  [
    '**r 是两球球心间的距离**（均匀球体），不是两球表面的间距，也不是球半径。',
    'm₁ 对 m₂ 的引力与 m₂ 对 m₁ 的引力是**一对作用力与反作用力**：大小相等、方向相反，跟两球质量是否相等无关。',
    '**G 不是 g**：G = 6.674×10⁻¹¹ N·m²/kg² 是普适常量；g ≈ 9.8 m/s² 是地球表面的重力加速度，随地点、高度变化。',
  ],
  [
    '**F 与 r² 成反比，不是与 r 成反比**：r 加倍，F 变成 1/4（不是 1/2）。',
    '本演示 r 从**球心**量起：两球球心距从 1 m 变到 3 m，球半径不变。',
    '画图检验时要用 F–1/r² 图（过原点直线）或 F–r⁻² 图；F–r 图是曲线，不能直接说"成反比"。',
  ],
  [
    '控制变量：研究质量关系时 **r 必须保持不变**（本演示固定 r = 1.00 m）。',
    '是 m₁ 与 m₂ 的**乘积** m₁m₂ 与 F 成正比 —— 只有一个质量加倍，F 也只加倍。',
    '两个球的质量同时加倍（如 100×100 → 200×200 kg），F 才会变成 4 倍。',
  ],
  [
    '扭秤测的是**引力常量 G**；卡文迪什 1798 年最初测的是地球密度，后人才用他的数据反推 G —— "第一个称量地球质量的人"指 M = gR²/G。',
    '**θ 与 s 都是很小的量**：θ ≈ 0.56°、s ≈ 29 mm —— 所以画面把扭角放大 12× 显示，光路横向距离也画成示意；但 θ、s、G 的**读数都是按模型算出的真实值**。',
    '公式只适用于**质点**或**质量分布均匀的球体**：r 是两球心距；r → 0 时 F → ∞ 的结论对真实物体不成立（球心不能穿过球体内部）。',
  ],
]

const CONCLUSION = [
  '万有引力定律：任何两个物体都相互吸引，方向沿两物体连线，**F = G·m₁m₂/r²**（与 m₁m₂ 成正比、与 r² 成反比）；两个 100 kg 铅球相距 1 m 时 **F = 6.674×10⁻⁷ N**；G = 6.674×10⁻¹¹ N·m²/kg² 很小，1 kg 相距 1 m 只有 6.674×10⁻¹¹ N。',
  '控制质量不变：r = 1.00 / 2.00 / 3.00 m → F = 6.674×10⁻⁷ / 1.669×10⁻⁷ / 7.416×10⁻⁸ N（1 : 1/4 : 1/9）；F–1/r² 图是**过原点的直线** → **F ∝ 1/r²**。',
  '控制距离不变（r = 1.00 m）：(50,100) / (100,100) / (100,200) kg → F = 3.337×10⁻⁷ / 6.674×10⁻⁷ / 1.335×10⁻⁶ N（1 : 2 : 4）；F–m₁m₂ 图是**过原点的直线** → **F ∝ m₁m₂**；合起来 **F = G·m₁m₂/r²**。',
  '卡文迪什扭秤：κθ = F·L、s = 2D·tanθ → **G = κθr²/(L·M·m) = 6.674×10⁻¹¹ N·m²/kg²**（θ = 0.563°、s = 29.5 mm）；称量地球 **M = gR²/G = 5.96×10²⁴ kg**；月–地检验：a月 = g/60.3² = 2.69×10⁻³ m/s² ↔ 4π²r/T² = 2.72×10⁻³ m/s²（差 1.2%）→ 平方反比成立。',
]

const HANDS_ON = {
  goal: '自己动手：三个方案 ① 两球引力（对标 PhET Gravity Force Lab：固定 r 改 m₁m₂、固定 m₁m₂ 改 r）② 卡文迪什扭秤 1:1 测 G（大球 3 / 6 / 9 kg × 正放 / 半周法）③ 月–地检验（近地卫星 / 同步卫星 / 月球）。每方案按顺序装 4 件 → 调参数 → 「▶ 演示」→ 读 4 张卡 → 「📌 记录数据」；达标：① 质量组 2 档 + 距离组 2 档、② 大球 2 档且正放/半周法都测、③ 3 档天体 → 「✓ 得出结论」。',
  apparatus: [
    '方案 ① 两球引力：水平距离标尺轨道（0 居中，m）→ 蓝球 m₁（100 / 200 / 400 kg 铅球，1:1）→ 红球 m₂ → 一对引力箭头 F₁₂ = F₂₁',
    '方案 ② 扭秤测 G：支架 + 悬丝 N → T 形架（横杆 L = 200 mm + 两小球 m = 20 g + 平面镜 M）→ 两个大球 M′（3 / 6 / 9 kg 铅球）→ 光源 + 刻度尺（±45 mm 光杠杆）',
    '方案 ③ 月–地检验：地球 → 3 条圆形轨道（示意放大）→ 绕行天体（近地卫星 / 同步卫星 / 月球）→ 向心加速度箭头 a',
    '读数卡（与画布同源）：① F₁₂ / F₂₁ / r / m₁m₂；② F / θ / s / G；③ r / T / a观 / a理',
    '口径：人教 2019 必修二 7.2；扭秤按图 7.2-3 1:1 教学型实物（1 m = 620 px）；G = 6.674×10⁻¹¹ N·m²/kg²；g = 9.80 m/s²、R = 6 371 km',
  ],
  steps: [
    '选方案（① 两球引力 / ② 扭秤测 G / ③ 月–地检验）→ 按顺序点装 4 件（点错会提示「先装…」），也可以点橙色按钮一件一件装。',
    '调参数：① m₁ / m₂ / r；② 大球 M（3 / 6 / 9 kg）与方位（正放 A / 半周法 B）；③ 天体（近地 / 同步 / 月球）。',
    '点「▶ 演示」（可 ⏸ 暂停 / ▶ 继续 / ↺ 回起点）：① 标尺扫出 r + 箭头展开（1.6 s）；② 大球移近 → 阻尼扭转 → 光点稳定（3.2 s）；③ 天体绕 1 圈（示意 2.8 s）。',
    '读 4 张读数卡（与画布同源）→ 演示结束后点「📌 记录数据」（同参数只记 1 次）。',
    '达标闸门：① 质量组（同 r 换 m₁m₂）2 档 + 距离组（同 m₁m₂ 换 r）2 档；② 大球 2 档且正放/半周法都测；③ 3 档天体 → 点「✓ 得出结论」（缺哪组会提示还差多少）。',
  ],
  note: '口径：人教版必修二 7.2《万有引力定律》F = G·m₁m₂/r²，r 为两球球心距。① 两球引力对标 PhET Gravity Force Lab 默认 m₁ = 100 kg、m₂ = 400 kg、r = 4 m → 0.167 μN；铅球半径 r = (3m/4πρ)^(1/3)（ρ = 11 340 kg/m³）1:1 绘制，1 m = 80 px；箭头长度 ∝ √F，统一标度 Fmax = 10.68 μN。② 扭秤：L = 200 mm、m = 20 g（Ø15 mm）、M = 3/6/9 kg 铅球、r = r_M + r_m + 0.5 mm、T = 600 s → κ = 4π²I/T² = 4.815×10⁻⁸ N·m/rad，κθ = F·L、s = 2D·tanθ（D = 1.50 m，光路横向距离为示意），G = κθr²/(L·M·m) = 6.674×10⁻¹¹。③ 月–地检验：近地卫星 T = 84.4 min、同步卫星 6.62 R / 23.93 h、月球 60.34 R / 27.32 天，a观 = 4π²r/T² 与 a理 = g(R/r)² 比值 1.000 / 1.002 / 1.012；称量地球 M = gR²/G = 5.96×10²⁴ kg。演示为示意动画，读数按模型实时计算。',
}

/* ================================================================== */
/* 画布辅助（暗场卡片）                                                */
/* ================================================================== */
function darkPanel(ctx, x, y, w, h, r = 11) {
  rr(ctx, x, y, w, h, r)
  ctx.fillStyle = 'rgba(16,26,44,0.90)'; ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.13)'; ctx.lineWidth = 1.1; ctx.stroke()
}

function drawTopBar(ctx, L, G, title, chips, tip) {
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.55)'
  ctx.shadowBlur = 6
  txt(ctx, title, L.left + 16, L.top + 22, { color: '#FFFFFF', fs: 14.2, weight: 900 })
  ctx.restore()
  let cx = L.left + 16
  const cy = L.top + 44
  const maxX = G.panelX - 10
  ctx.save()
  ctx.font = `800 9.4px ${FONT}`
  chips.forEach((s) => {
    const tw = ctx.measureText(s).width + 18
    if (cx + tw > maxX) return
    rr(ctx, cx, cy - 10, tw, 20, 10)
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1; ctx.stroke()
    txt(ctx, s, cx + tw / 2, cy + 0.5, { color: '#ECEFF1', fs: 9.4, weight: 800, align: 'center' })
    cx += tw + 6
  })
  ctx.restore()
  ctx.save()
  ctx.font = `700 8.2px ${FONT}`
  const tW = ctx.measureText(tip).width
  ctx.restore()
  if (cx + 10 + tW < maxX) {
    txt(ctx, tip, G.panelX - 12, L.top + 44, { color: '#78909C', fs: 8.2, weight: 700, align: 'right' })
  }
}

function darkTag(ctx, text, x, y, color, fs = 8.2) {
  ctx.save(); ctx.font = `900 ${fs}px ${FONT}`
  const tw = ctx.measureText(text).width + 12
  rr(ctx, x - tw / 2, y - 8.5, tw, 17, 8.5)
  ctx.fillStyle = 'rgba(10,18,32,0.88)'; ctx.fill()
  ctx.strokeStyle = hexA(color, 0.6); ctx.lineWidth = 1; ctx.stroke()
  ctx.restore()
  txt(ctx, text, x, y + 0.5, { color, fs, weight: 900, align: 'center' })
}

function pillDark(ctx, x, y, text, color, fs = 8.6) {
  ctx.save(); ctx.font = `800 ${fs}px ${FONT}`
  const tw = ctx.measureText(text).width + 20
  rr(ctx, x - tw / 2, y - 11, tw, 22, 11)
  ctx.fillStyle = 'rgba(10,18,32,0.88)'; ctx.fill()
  ctx.strokeStyle = hexA(color, 0.55); ctx.lineWidth = 1.1; ctx.stroke()
  ctx.restore()
  txt(ctx, text, x, y + 0.5, { color, fs, weight: 800, align: 'center' })
}

function drawStepsDark(ctx, x, y, w, title, lines, activeIdx) {
  const lh = 12.8
  const h = 16 + lines.length * lh + 6
  darkPanel(ctx, x, y, w, h)
  txt(ctx, title, x + 12, y + 15, { color: '#FFD54F', fs: 9.6, weight: 900 })
  const maxW = w - 24
  lines.forEach((ln, i) => {
    const on = i === activeIdx
    // 自动缩字：保证每行落在卡片内（不溢出到面板外）
    ctx.save(); ctx.font = `800 8.4px ${FONT}`
    const tw = ctx.measureText(ln).width
    ctx.restore()
    const fs = tw > maxW ? Math.max(6.4, (8.4 * maxW) / tw) : 8.4
    txt(ctx, ln, x + 12, y + 15 + (i + 1) * lh - 0.4, { color: on ? '#FFE082' : '#90A4AE', fs, weight: on ? 900 : 700 })
  })
  return h
}

function drawLiveFormulaDark(ctx, x, y, w, title, live, lines, hint) {
  const lh = 13
  const h = 20 + lines.length * lh + 8
  rr(ctx, x, y, w, h, 11)
  ctx.fillStyle = live ? 'rgba(27,94,32,0.42)' : 'rgba(255,255,255,0.05)'; ctx.fill()
  ctx.strokeStyle = live ? 'rgba(129,199,132,0.85)' : 'rgba(255,255,255,0.12)'; ctx.lineWidth = live ? 1.5 : 1; ctx.stroke()
  txt(ctx, title, x + 11, y + 14, { color: live ? '#C8E6C9' : '#90A4AE', fs: 10, weight: 900 })
  if (!live) {
    txt(ctx, hint, x + w / 2, y + h / 2 + 9, { color: '#607D8B', fs: 8.6, weight: 700, align: 'center' })
    return h
  }
  lines.forEach((ln, i) => {
    txt(ctx, ln, x + 11, y + 26 + i * lh, { color: i === lines.length - 1 ? '#C8E6C9' : '#A5D6A7', fs: 8.6, weight: 800, font: MONO })
  })
  return h
}

function drawClipRowsDark(ctx, x, y, w, { title, sub, rows, rowH = 36 }) {
  const h = 20 + (sub ? 12 : 0) + rows.length * rowH + 4
  darkPanel(ctx, x, y, w, h)
  txt(ctx, title, x + 11, y + 14, { color: '#ECEFF1', fs: 9.8, weight: 900 })
  let ry = y + 26
  if (sub) { txt(ctx, sub, x + 11, ry, { color: '#90A4AE', fs: 7.9, weight: 700 }); ry += 12 }
  rows.forEach((r, i) => {
    const yy = ry + i * rowH
    rr(ctx, x + 7, yy, w - 14, rowH - 4, 7)
    ctx.fillStyle = r.done ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.035)'; ctx.fill()
    ctx.strokeStyle = r.done ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.08)'; ctx.lineWidth = 0.9; ctx.stroke()
    ctx.fillStyle = r.done ? r.col : '#455A64'
    rr(ctx, x + 11, yy + 5, 3, rowH - 14, 1.5); ctx.fill()
    txt(ctx, r.title, x + 19, yy + 9.5, { color: r.done ? '#ECEFF1' : '#78909C', fs: 8.6, weight: 900 })
    txt(ctx, r.done ? r.right : '待揭晓', x + w - 12, yy + 9.5, { color: r.done ? (r.rcol || '#FFE082') : '#607D8B', fs: 8.0, weight: 900, align: 'right', font: r.rcol ? FONT : MONO })
    txt(ctx, r.done ? r.line : r.hint, x + 19, yy + 22.5, { color: r.done ? '#CFD8DC' : '#607D8B', fs: 7.8, weight: r.done ? 800 : 700, font: r.done ? MONO : FONT })
  })
  return h
}

function drawNoteDark(ctx, x, y, w, title, lines) {
  const lh = 12.6
  const h = 20 + lines.length * lh + 8
  darkPanel(ctx, x, y, w, h)
  txt(ctx, title, x + 11, y + 14, { color: '#FFD54F', fs: 9.6, weight: 900 })
  lines.forEach((ln, i) => txt(ctx, ln, x + 11, y + 27 + i * lh, { color: '#CFD8DC', fs: 8.3, weight: 700 }))
  return h
}

const MISTAKE = [
  ['r 取球面间距', '✗ r 是球心距'],
  ['G 就是 g', '✗ G ≠ g'],
  ['F 与 r 成反比', '✗ F ∝ 1/r²'],
  ['m₁ 的引力更大', '✗ 等大反向'],
]
function drawMistakeDark(ctx, x, y, w, lit) {
  const rowH = 24
  const h = 20 + 2 * rowH + 4
  darkPanel(ctx, x, y, w, h)
  txt(ctx, '⚠️ 易错辨析（划掉的是错误说法）', x + 11, y + 14, { color: '#ECEFF1', fs: 9.6, weight: 900 })
  MISTAKE.forEach((s, i) => {
    const col = i % 2
    const row = Math.floor(i / 2)
    const pw2 = (w - 14) / 2 - 3
    const px2 = x + 7 + col * ((w - 14) / 2)
    const py = y + 21 + row * rowH
    rr(ctx, px2, py, pw2, rowH - 4, 7)
    ctx.fillStyle = lit ? 'rgba(255,235,238,0.14)' : 'rgba(255,255,255,0.04)'; ctx.fill()
    ctx.strokeStyle = lit ? 'rgba(239,154,154,0.55)' : 'rgba(255,255,255,0.08)'; ctx.lineWidth = 0.9; ctx.stroke()
    txt(ctx, s[0], px2 + 8, py + (rowH - 4) / 2, { color: lit ? '#FFCDD2' : '#607D8B', fs: 8.2, weight: 900 })
    txt(ctx, s[1], px2 + pw2 - 6, py + (rowH - 4) / 2, { color: lit ? '#EF9A9A' : '#607D8B', fs: 7.5, weight: 800, align: 'right' })
  })
  return h
}

/** 两球 + 一对引力箭头（暗场）：Tab1 ①②③ 共用 */
function drawPairDark(ctx, { xL, xR, yL, yR, rL, rR, m1t, m2t, F, LArrow, grow = 1, tagF = true, tagM1 = true, tagM2 = true, clamp = null }) {
  const dx = xR - xL
  const dy = yR - yL
  const dist = Math.hypot(dx, dy) || 1
  const ux = dx / dist
  const uy = dy / dist
  // 标签横向钳制在舞台内（避免被画布边缘/右侧面板裁掉）
  const tagAt = (text, x, y, color, fs) => {
    if (!clamp) { darkTag(ctx, text, x, y, color, fs); return }
    ctx.save(); ctx.font = `900 ${fs}px ${FONT}`
    const tw = ctx.measureText(text).width + 12
    ctx.restore()
    const lim = clamp
    const cx = Math.min(Math.max(x, lim.x0 + tw / 2 + 2), lim.x1 - tw / 2 - 2)
    darkTag(ctx, text, cx, y, color, fs)
  }
  // 球体
  drawLeadSphere(ctx, xL, yL, rL, { tone: 'blue', dark: true })
  drawLeadSphere(ctx, xR, yR, rR, { tone: 'red', dark: true })
  // 箭头（白色描边打底 + 橙色）
  const L = LArrow * grow
  if (L > 3) {
    const lx1 = xL + ux * L
    const ly1 = yL + uy * L
    const rx1 = xR - ux * L
    const ry1 = yR - uy * L
    ctx.save(); ctx.lineCap = 'round'
    ctx.strokeStyle = 'rgba(10,18,32,0.85)'; ctx.lineWidth = 5.6
    ctx.beginPath(); ctx.moveTo(xL, yL); ctx.lineTo(lx1, ly1); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(xR, yR); ctx.lineTo(rx1, ry1); ctx.stroke()
    ctx.restore()
    drawGvArrow(ctx, xL, yL, lx1, ly1, '#FF9800', 2.6, 9)
    drawGvArrow(ctx, xR, yR, rx1, ry1, '#FF9800', 2.6, 9)
    ctx.beginPath(); ctx.arc(xL, yL, 2.3, 0, Math.PI * 2); ctx.fillStyle = '#FFE082'; ctx.fill()
    ctx.beginPath(); ctx.arc(xR, yR, 2.3, 0, Math.PI * 2); ctx.fillStyle = '#FFE082'; ctx.fill()
  }
  if (tagM1) tagAt(m1t, xL, yL - rL - 20, '#64B5F6', 8.4)
  if (tagM2) tagAt(m2t, xR, yR - rR - 20, '#FF8A65', 8.4)
  if (tagF && L > 12) {
    const nx = -uy
    const ny = ux
    tagAt(`F₁₂ = ${sci(F)} N`, xL + ux * (L * 0.62) + nx * 17, yL + uy * (L * 0.62) + ny * 17, '#FFB74D', 8.0)
    tagAt('F₂₁（等大反向）', xR - ux * (L * 0.62) - nx * 17, yR - uy * (L * 0.62) - ny * 17, '#FFB74D', 8.0)
  }
}

/* ================================================================== */
/* 第 ① 步：引力的存在                                                 */
/* ================================================================== */
function drawStep0(ctx, L, t) {
  const G = gvGeom(L, { panelW: PW })
  drawGvDarkSpace(ctx, L)
  const ppm = TAB1_PPM
  const cx = G.cx
  const cy = G.cy + 6
  const rPx = sphereRadius(DEMO_M) * ppm
  const half = (1.0 * ppm) / 2
  const xL = cx - half
  const xR = cx + half
  const grow = easeOut((t - T0.GO) / 1.0)
  const n = t < T0.GO ? 0 : t < T0.F ? 1 : t < T0.TINY ? 2 : t < T0.G ? 3 : t < T0.CONC ? 4 : 5

  // 球心距（虚线 + 标注）
  drawGvDim(ctx, xL, xR, cy + rPx + 30, 'r = 1.00 m（球心距）', { dark: true, color: '#FFB74D' })
  // 两球 + 引力箭头
  drawPairDark(ctx, {
    xL, xR, yL: cy, yR: cy, rL: rPx, rR: rPx,
    m1t: 'm₁ = 100 kg 铅球', m2t: 'm₂ = 100 kg 铅球',
    F: F0, LArrow: 50, grow, tagF: n >= 2,
    clamp: { x0: G.x0 + 4, x1: G.stageRight - 4 },
  })

  // 揭晓药丸（自上而下，依次出现）
  if (n >= 2) pillDark(ctx, cx, G.stageTop + 24, `F = G·m₁m₂ / r² = ${sci(F0)} N（m₁m₂ = 10 000 kg²）`, '#FFD54F', 8.8)
  if (n >= 3) pillDark(ctx, cx, G.stageTop + 50, '若 m₁ = m₂ = 1 kg、r = 1 m：F = 6.674×10⁻¹¹ N —— 几乎察觉不到！', '#FF8A65', 8.6)
  if (n >= 4) pillDark(ctx, cx, G.stageTop + 76, 'G = 6.674×10⁻¹¹ N·m²/kg² —— 引力常量（很小，却决定了一切）', '#80DEEA', 8.6)
  if (n >= 5) pillDark(ctx, cx, cy + rPx + 62, '沿两球球心连线、相互吸引：F₁₂ 与 F₂₁ 是一对作用力与反作用力 ✓', '#81C784', 8.6)

  /* ----- 右侧读数栏 ----- */
  const px = G.panelX
  const pw = G.panelW
  let y = L.top + 16
  y += drawStepsDark(ctx, px, y, pw, '🧭 本步演示', STEP_CANVAS[0], n >= 4 ? 3 : n >= 2 ? 2 : n >= 1 ? 1 : 0) + 8
  y += drawLiveFormulaDark(ctx, px, y, pw, 'F = G·m₁m₂ / r²（实时）', n >= 2, [
    'F = 6.674×10⁻¹¹ × 100 × 100 / 1.00²',
    `  = ${sci(F0)} N（m₁m₂ = 10 000 kg²）`,
    'F₁₂ = F₂₁，方向沿球心连线',
  ], '点「▶ 演示」：两球亮起一对引力箭头') + 8
  y += drawClipRowsDark(ctx, px, y, pw, {
    title: '📐 万有引力定律',
    rows: [
      { title: '定律内容', right: 'F = Gm₁m₂/r²', line: 'F ∝ m₁m₂、F ∝ 1/r²（沿连线相互吸引）', done: n >= 2, col: '#FFD54F', hint: '演示后揭晓公式' },
      { title: '引力常量 G', right: '6.674×10⁻¹¹', line: 'N·m²/kg²（CODATA 2018；教材常取 6.67×10⁻¹¹）', done: n >= 4, col: '#4DD0E1', hint: '演示后揭晓 G 的数值与单位' },
      { title: '适用条件', right: '质点 / 均匀球体', line: 'r 取两球球心距；方向沿两球球心连线', done: n >= 5, col: '#81C784', hint: '演示后揭晓适用条件' },
    ],
  }) + 8
  drawNoteDark(ctx, px, y, pw, '💡 想一想：为什么平时只感到地球的引力？', [
    '两个 100 kg 铅球相距 1 m，引力只有 6.674×10⁻⁷ N，',
    '相当于 0.07 mg（7×10⁻⁸ kg）物体受到的重力 —— 太小了。',
    '所以桌面上物体间的引力根本察觉不到；我们感到的',
    '"重力"，其实是地球对物体的万有引力（r 取到地心）。',
  ])
}

/* ================================================================== */
/* 第 ② 步：F ∝ 1/r²                                                   */
/* ================================================================== */
function drawStep1(ctx, L, t) {
  const G = gvGeom(L, { panelW: PW })
  drawGvDarkSpace(ctx, L)
  const ppm = TAB1_PPM
  const cx = G.cx
  const cy = G.cy - 2
  const r = rAt(t)
  const rPx = sphereRadius(DEMO_M) * ppm
  const half = (r * ppm) / 2
  const xL = cx - half
  const xR = cx + half
  const F = gravForce(DEMO_M, DEMO_M, r)
  const LArr = Math.max(7, 64 * (F / F1S[0]))
  const grow = t < T1.GO ? 0 : 1

  // 球心距（虚线 + 标注）
  drawGvDim(ctx, xL, xR, cy + rPx + 30, `r = ${r.toFixed(2)} m`, { dark: true, color: '#FFB74D', below: true })
  drawPairDark(ctx, {
    xL, xR, yL: cy, yR: cy, rL: rPx, rR: rPx,
    m1t: 'm₁ = 100 kg（不变）', m2t: 'm₂ = 100 kg（不变）',
    F, LArrow: LArr, grow, tagF: false,
    clamp: { x0: G.x0 + 4, x1: G.stageRight - 4 },
  })

  // 顶部药丸：F 数值 + 1/r² 关系
  if (t >= T1.GO) {
    pillDark(ctx, cx, G.stageTop + 24, `F = ${sci(F)} N　·　r = ${r.toFixed(2)} m → 1/r² = ${(1 / (r * r)).toFixed(3)} m⁻²`, '#FFD54F', 8.8)
    pillDark(ctx, cx, G.stageTop + 50, `F / F₀ = ${(F / F1S[0]).toFixed(3)}（F₀ = ${sci(F1S[0])} N，r = 1.00 m 时为基准）`, '#80DEEA', 8.4)
  }
  if (t >= T1.CONC) pillDark(ctx, cx, cy + rPx + 62, 'F–1/r² 图：3 点共线、过原点 → F ∝ 1/r² ✓', '#81C784', 8.8)

  /* ----- 右侧读数栏 ----- */
  const px = G.panelX
  const pw = G.panelW
  let y = L.top + 16
  const act = t < T1.GO ? 0 : t < T1.M1 ? 1 : t < T1.M2 ? 2 : 3
  y += drawStepsDark(ctx, px, y, pw, '🧭 本步演示', STEP_CANVAS[1], act) + 8
  y += drawLiveFormulaDark(ctx, px, y, pw, 'F = G·m₁m₂ / r²（实时）', t >= T1.GO, [
    `r = ${r.toFixed(2)} m → 1/r² = ${(1 / (r * r)).toFixed(3)} m⁻²`,
    `F = ${sci(F)} N`,
    `F / F₀ = ${(F / F1S[0]).toFixed(3)}（F₀ = 6.674×10⁻⁷ N）`,
  ], '点「▶ 演示」：r 由 1 m 依次变到 2 m、3 m') + 8
  // F–1/r² 图
  const pts = R_STEPS.map((rv, i) => ({
    x: 1 / (rv * rv), y: F1S[i] * 1e6,
    color: ['#FFD54F', '#4DD0E1', '#FF8A65'][i],
    shown: t >= REV1[i],
    label: `r=${rv.toFixed(0)}`,
    labelDx: i === 0 ? -6 : i === 1 ? 2 : 2,
    labelDy: i === 0 ? -8 : i === 1 ? -8 : 12,
    labelAlign: i === 0 ? 'right' : 'left',
  }))
  const nShow = t >= REV1[2] ? 3 : t >= REV1[1] ? 2 : t >= REV1[0] ? 1 : 0
  drawKpGraph(ctx, px, y, pw, 120, {
    title: '📈 F–1/r² 图（纵轴 F / μN）', sub: t >= T1.CONC ? '过原点直线 → F ∝ 1/r²' : `${nShow}/3 点`,
    xLabel: '1/r²（m⁻²）', yLabel: 'F / μN', pts, xMax: 1.1, yMax: 0.8,
    xTicks: [{ v: 0.25, t: '0.25' }, { v: 0.5, t: '0.5' }, { v: 0.75, t: '0.75' }],
    yTicks: [{ v: 0.2, t: '0.2' }, { v: 0.4, t: '0.4' }, { v: 0.6, t: '0.6' }],
    dark: true,
  })
  y += 120 + 8
  drawClipRowsDark(ctx, px, y, pw, {
    title: '📐 距离与引力（m₁ = m₂ = 100 kg）',
    sub: `F₀ = ${sci(F1S[0])} N（r = 1.00 m）`,
    rows: [
      { title: 'r = 1.00 m（基准）', right: `${sci(F1S[0])} N`, line: '1/r² = 1.000 → F = F₀', done: t >= REV1[0], col: '#FFD54F', hint: '演示后读出 F' },
      { title: 'r = 2.00 m', right: `${sci(F1S[1])} N`, line: 'r ×2 → F₀/4（1/r² = 0.250）', done: t >= REV1[1], col: '#4DD0E1', hint: 'r 变到 2 m 后揭晓' },
      { title: 'r = 3.00 m', right: `${sci(F1S[2])} N`, line: 'r ×3 → F₀/9（1/r² = 0.111）', done: t >= REV1[2], col: '#FF8A65', hint: 'r 变到 3 m 后揭晓' },
    ],
  })
}

/* ================================================================== */
/* 第 ③ 步：F ∝ m₁m₂                                                   */
/* ================================================================== */
function drawStep2(ctx, L, t) {
  const G = gvGeom(L, { panelW: PW })
  drawGvDarkSpace(ctx, L)
  const ppm = TAB1_PPM
  const cx = G.cx
  const cy = G.cy - 2
  const [m1, m2] = massPairAt(t)
  const rL = sphereRadius(m1) * ppm
  const rR = sphereRadius(m2) * ppm
  const half = (1.0 * ppm) / 2
  const xL = cx - half
  const xR = cx + half
  const yL = cy + (18.1 - rL)
  const yR = cy + (18.1 - rR)
  const F = gravForce(m1, m2, 1.0)
  const LArr = Math.max(7, 64 * (F / F3S[2]))
  const grow = t < T2.GO ? 0 : 1

  drawGvDim(ctx, xL, xR, cy + 18.1 + 30, 'r = 1.00 m（不变）', { dark: true, color: '#FFB74D' })
  drawPairDark(ctx, {
    xL, xR, yL, yR, rL, rR,
    m1t: `m₁ = ${Math.round(m1)} kg`, m2t: `m₂ = ${Math.round(m2)} kg`,
    F, LArrow: LArr, grow, tagF: false,
  })

  if (t >= T2.GO) {
    pillDark(ctx, cx, G.stageTop + 24, `F = ${sci(F)} N　·　m₁·m₂ = ${Math.round(m1 * m2)} kg²`, '#FFD54F', 8.8)
    pillDark(ctx, cx, G.stageTop + 50, `F / F₀ = ${(F / F3S[1]).toFixed(2)}（F₀ = ${sci(F3S[1])} N，100 kg × 100 kg 为基准）`, '#80DEEA', 8.4)
  }
  if (t >= T2.CONC) pillDark(ctx, cx, cy + 18.1 + 62, 'F–m₁m₂ 图：3 点共线、过原点 → F ∝ m₁m₂ ✓', '#81C784', 8.8)

  /* ----- 右侧读数栏 ----- */
  const px = G.panelX
  const pw = G.panelW
  let y = L.top + 16
  const act = t < T2.GO ? 0 : t < T2.M0 ? 1 : t < T2.M1 ? 2 : 3
  y += drawStepsDark(ctx, px, y, pw, '🧭 本步演示', STEP_CANVAS[2], act) + 8
  y += drawLiveFormulaDark(ctx, px, y, pw, 'F = G·m₁m₂ / r²（实时）', t >= T2.GO, [
    `m₁·m₂ = ${Math.round(m1 * m2)} kg²（${Math.round(m1)} × ${Math.round(m2)}）`,
    `F = ${sci(F)} N`,
    `F / F₀ = ${(F / F3S[1]).toFixed(2)}（F₀ = 6.674×10⁻⁷ N）`,
  ], '点「▶ 演示」：(50,100) → (100,100) → (100,200) kg') + 8
  const pts = MASS_PAIRS.map(([a, b], i) => ({
    x: a * b, y: F3S[i] * 1e6,
    color: ['#FFD54F', '#4DD0E1', '#FF8A65'][i],
    shown: t >= REV2[i],
    label: `(${a},${b})`,
    labelDx: i === 0 ? 4 : i === 1 ? 2 : -4,
    labelDy: i === 0 ? -8 : i === 1 ? 12 : -8,
    labelAlign: i === 2 ? 'right' : 'left',
  }))
  const nShow = t >= REV2[2] ? 3 : t >= REV2[1] ? 2 : t >= REV2[0] ? 1 : 0
  drawKpGraph(ctx, px, y, pw, 120, {
    title: '📈 F–m₁m₂ 图（纵轴 F / μN）', sub: t >= T2.CONC ? '过原点直线 → F ∝ m₁m₂' : `${nShow}/3 点`,
    xLabel: 'm₁m₂ / kg²', yLabel: 'F / μN', pts, xMax: 24000, yMax: 1.8,
    xTicks: [{ v: 5000, t: '5k' }, { v: 10000, t: '10k' }, { v: 15000, t: '15k' }],
    yTicks: [{ v: 0.5, t: '0.5' }, { v: 1.0, t: '1.0' }, { v: 1.5, t: '1.5' }],
    dark: true,
  })
  y += 120 + 8
  drawClipRowsDark(ctx, px, y, pw, {
    title: '📐 质量与引力（r = 1.00 m）',
    sub: `F₀ = ${sci(F3S[1])} N（100 kg × 100 kg）`,
    rows: [
      { title: '(50, 100) kg', right: `${sci(F3S[0])} N`, line: 'm₁m₂ = 5 000 kg² → F₀ × 1/2', done: t >= REV2[0], col: '#FFD54F', hint: '演示后读出 F' },
      { title: '(100, 100) kg（基准）', right: `${sci(F3S[1])} N`, line: 'm₁m₂ = 10 000 kg² → F = F₀', done: t >= REV2[1], col: '#4DD0E1', hint: '换到第二组后揭晓' },
      { title: '(100, 200) kg', right: `${sci(F3S[2])} N`, line: 'm₁m₂ = 20 000 kg² → F₀ × 2', done: t >= REV2[2], col: '#FF8A65', hint: '换到第三组后揭晓' },
    ],
  })
}

/* ================================================================== */
/* 第 ④ 步：卡文迪什扭秤测 G + 称量地球 + 月–地检验                     */
/* ================================================================== */
function drawStep3(ctx, L, t) {
  const G = gvGeom(L, { panelW: PW })
  drawGvDarkSpace(ctx, L)
  const ax = G.x0 + 138
  const ay = G.cy + 30
  const trun = Math.max(0, t - T3.GO)
  const approach = torsionApproachRel(trun)
  const rel = torsionThetaRel(trun)
  const phi = TOR.theta * TORSION_MAG * rel
  const spotMm = TOR.s * rel
  const n4 = t < T3.GO ? 0 : t < T3.TH ? 1 : t < T3.GM ? 2 : t < T3.EARTH ? 3 : t < T3.MOON ? 4 : 5

  drawTorsionRig(ctx, {
    ax, ay, ppm: TORS_PPM, M: 6, side: 'A', phi, approach, spotMm, dark: true,
    labels: { wire: true, mirror: true, small: true, big: true, r: n4 >= 1 },
  })
  // 底部“剧情”药丸：按揭晓顺序依次替换
  const storyY = G.stageBot - 12
  if (n4 === 1) pillDark(ctx, G.cx, storyY, `大球移近 → 引力 F = GMm/r² = ${TOR.FnN.toFixed(3)} nN（r = ${(TOR.r * 1000).toFixed(2)} mm）`, '#FFB74D', 8.4)
  else if (n4 === 2) pillDark(ctx, G.cx, storyY, `T 形架扭转 θ = ${TOR.thetaDegMag.toFixed(3)}°（画面放大 12×）→ 光点 s = 2D·tanθ = ${TOR.s.toFixed(1)} mm（真实值）`, '#80DEEA', 8.2)
  else if (n4 === 3) pillDark(ctx, G.cx, storyY, `G = κθr² / (L·M·m) = ${sci(TOR.Gmeas)} N·m²/kg² ✓（与 G 真值一致）`, '#81C784', 8.6)
  else if (n4 === 4) pillDark(ctx, G.cx, storyY, `称量地球：M = gR²/G = ${G_SURFACE.toFixed(2)} × (6.371×10⁶)² / G = ${(EARTH_M / 1e24).toFixed(2)}×10²⁴ kg ✓`, '#FFD54F', 8.6)
  else if (n4 >= 5) pillDark(ctx, G.cx, storyY, `月–地检验：g/60.3² = ${sci(MOON_T.aTh)} ↔ 4π²r/T² = ${sci(MOON_T.aObs)} m/s²（差 ${MOON_T.diffPct.toFixed(1)}%）✓`, '#81C784', 8.4)

  /* ----- 右侧读数栏 ----- */
  const px = G.panelX
  const pw = G.panelW
  let y = L.top + 16
  y += drawStepsDark(ctx, px, y, pw, '🧭 本步演示', STEP_CANVAS[3], n4 >= 4 ? 3 : n4 >= 2 ? 2 : n4 >= 1 ? 1 : 0) + 8
  y += drawLiveFormulaDark(ctx, px, y, pw, 'G = κθr² / (L·M·m)（实时）', n4 >= 2, [
    `κ = 4π²I/T² = ${KAPPA.toExponential(3).replace('e-8', '×10⁻⁸')} N·m/rad`,
    `θ = ${(TOR.thetaMag * rel * 180 / Math.PI).toFixed(3)}° → s = ${spotMm.toFixed(1)} mm`,
    n4 >= 3 ? `G = ${sci(TOR.Gmeas)} N·m²/kg² ✓` : 'G = κθr²/(L·M·m) = …',
  ], '点「▶ 演示」：大球移近 → 扭秤转动 → 读 θ、s 与 G') + 8
  y += drawClipRowsDark(ctx, px, y, pw, {
    title: '📐 扭秤读数与称量地球',
    rows: [
      { title: '引力 F = GMm/r²', right: `${TOR.FnN.toFixed(3)} nN`, line: `M = 6 kg · m = 20 g · r = ${(TOR.r * 1000).toFixed(2)} mm`, done: n4 >= 1, col: '#FFB74D', hint: '演示后揭晓引力 F' },
      { title: '扭角 θ → 光点 s', right: `θ ${TOR.thetaDegMag.toFixed(3)}° → ${TOR.s.toFixed(1)} mm`, line: 'κθ = F·L（L = 200 mm）· s = 2D·tanθ（D = 1.50 m）', done: n4 >= 2, col: '#4DD0E1', hint: '演示后揭晓 θ 与 s' },
      { title: 'G → 称量地球', right: `M地 = ${(EARTH_M / 1e24).toFixed(2)}×10²⁴ kg`, line: `G = κθr²/(LMm) = ${sci(TOR.Gmeas)} · M = gR²/G`, done: n4 >= 3, col: '#81C784', hint: '演示后揭晓 G 与 M地' },
    ],
  }) + 8
  drawMistakeDark(ctx, px, y, pw, n4 >= 5)
}

function drawScene(ctx, L, step, t) {
  const G = gvGeom(L, { panelW: PW })
  if (step === 0) drawStep0(ctx, L, t)
  else if (step === 1) drawStep1(ctx, L, t)
  else if (step === 2) drawStep2(ctx, L, t)
  else drawStep3(ctx, L, t)
  drawTopBar(ctx, L, G, TOP_TITLE[step], CHIPS[step], RIGHT_TIP)
}

/* ================================================================== */
/* React 组件                                                          */
/* ================================================================== */
export default function UniversalGravitationScene() {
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
        const L = gravLayout(w, h)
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
    '▶ 演示：两个 100 kg 铅球怎样相互吸引',
    '▶ 演示：r 由 1 m 变到 2 m、3 m',
    '▶ 演示：质量 (50,100) → (100,100) → (100,200) kg',
    '▶ 演示：扭秤测 G（大球 6 kg，正放 A）',
  ]
  const PRIMARY_RUN = [
    '正在演示：一对引力箭头同时亮起…',
    '正在演示：r 变大，引力箭头同步变短…',
    '正在演示：质量变大，引力箭头同步变长…',
    '正在演示：大球移近 → 扭秤转动 → 光点偏移…',
  ]
  const primaryLabel = !s.run ? PRIMARY_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]

  // 侧栏 live 卡（3 项；不提前剧透）
  let liveItems
  if (step === 0) {
    const n = t < T0.GO ? 0 : t < T0.F ? 1 : t < T0.TINY ? 2 : t < T0.G ? 3 : t < T0.CONC ? 4 : 5
    liveItems = [
      ['状态', n === 0 ? '待播放' : t < T0.F ? '引力箭头亮起…' : '读数完成', n >= 2 ? COL.green : COL.orange],
      ['F = Gm₁m₂/r²', n >= 2 ? `${sci(F0)} N` : '—', n >= 2 ? COL.blue : COL.gray],
      ['1 kg 相距 1 m', n >= 3 ? `${sci(6.674e-11)} N` : '—', n >= 3 ? COL.purple : COL.gray],
    ]
  } else if (step === 1) {
    const started = t >= T1.GO
    const r = rAt(t)
    const F = gravForce(DEMO_M, DEMO_M, r)
    const nr = t >= REV1[2] ? 3 : t >= REV1[1] ? 2 : t >= REV1[0] ? 1 : 0
    liveItems = [
      ['当前球心距 r', started ? `${r.toFixed(2)} m` : '待播放', started ? COL.blue : COL.gray],
      ['当前引力 F', started ? `${sci(F)} N` : '—', started ? COL.orange : COL.gray],
      ['规律', t >= T1.CONC ? `已读 ${nr}/3 点：F ∝ 1/r²` : '—', t >= T1.CONC ? COL.purple : COL.gray],
    ]
  } else if (step === 2) {
    const started = t >= T2.GO
    const [m1, m2] = massPairAt(t)
    const F = gravForce(m1, m2, 1.0)
    const nq = t >= REV2[2] ? 3 : t >= REV2[1] ? 2 : t >= REV2[0] ? 1 : 0
    liveItems = [
      ['质量 (m₁, m₂)', started ? `(${Math.round(m1)}, ${Math.round(m2)}) kg` : '待播放', started ? COL.blue : COL.gray],
      ['当前引力 F', started ? `${sci(F)} N` : '—', started ? COL.orange : COL.gray],
      ['规律', t >= T2.CONC ? `已读 ${nq}/3 点：F ∝ m₁m₂` : '—', t >= T2.CONC ? COL.purple : COL.gray],
    ]
  } else {
    const trun = Math.max(0, t - T3.GO)
    const rel = torsionThetaRel(trun)
    const n4 = t < T3.GO ? 0 : t < T3.TH ? 1 : t < T3.GM ? 2 : t < T3.EARTH ? 3 : t < T3.MOON ? 4 : 5
    liveItems = [
      ['扭转角 θ', n4 >= 1 ? `${(TOR.thetaMag * rel * 180 / Math.PI).toFixed(3)}°` : '—', n4 >= 1 ? COL.blue : COL.gray],
      ['光点偏移 s', n4 >= 1 ? `${(TOR.s * rel).toFixed(1)} mm` : '—', n4 >= 1 ? COL.orange : COL.gray],
      ['测得 G', n4 >= 3 ? `${sci(TOR.Gmeas)} N·m²/kg²` : '—', n4 >= 3 ? COL.purple : COL.gray],
    ]
  }

  const footNote = compact
    ? '口径：① m₁ = m₂ = 100 kg、r = 1 m → F = 6.674×10⁻⁷ N ② r = 1/2/3 m → F = 6.674×10⁻⁷ / 1.669×10⁻⁷ / 7.416×10⁻⁸ N ③ (50,100)/(100,100)/(100,200) kg → 3.337×10⁻⁷ / 6.674×10⁻⁷ / 1.335×10⁻⁶ N ④ 扭秤 1:1：M = 6 kg、r = 58.17 mm → θ = 0.563°、s = 29.5 mm → G = 6.674×10⁻¹¹'
    : `口径：人教版必修二 7.2《万有引力定律》F = G·m₁m₂/r²（r 为两球球心距；G = 6.674×10⁻¹¹ N·m²/kg²，CODATA 2018）。① 两个 100 kg 铅球（Ø25.6 cm，1 m = 112 px）r = 1.00 m → F = 6.674×10⁻⁷ N；② 质量不变，r = 1.00 / 2.00 / 3.00 m → F = 6.674×10⁻⁷ / 1.669×10⁻⁷ / 7.416×10⁻⁸ N（1 : 1/4 : 1/9），F–1/r² 图过原点；③ r = 1.00 m 不变，m₁m₂ = 5 000 / 10 000 / 20 000 kg² → F = 3.337×10⁻⁷ / 6.674×10⁻⁷ / 1.335×10⁻⁶ N，F–m₁m₂ 图过原点；④ 1:1 教学型扭秤（人教图 7.2-3）：L = 200 mm、m = 20 g、M = 6 kg、r = 58.17 mm、κ = 4π²I/T² = ${KAPPA.toExponential(3).replace('e-8', '×10⁻⁸')} N·m/rad（I = ${I_TOR.toExponential(3).replace('e-4', '×10⁻⁴')} kg·m²、T = 600 s）→ F = ${TOR.FnN.toFixed(3)} nN、θ = ${TOR.thetaDegMag.toFixed(3)}°、s = 2D·tanθ = ${TOR.s.toFixed(1)} mm（D = 1.50 m）→ G = κθr²/(L·M·m) = ${sci(TOR.Gmeas)} N·m²/kg²；称量地球 M = gR²/G = ${(EARTH_M / 1e24).toFixed(2)}×10²⁴ kg（真实 ${(M_EARTH_REAL / 1e24).toFixed(2)}×10²⁴ kg）；月–地检验 a观 = 4π²r/T² = ${sci(MOON_T.aObs)} m/s² vs a理 = g(R/r)² = ${sci(MOON_T.aTh)} m/s²（差 ${MOON_T.diffPct.toFixed(1)}%，r = 3.844×10⁸ m、T = 27.32 天）。扭角画面放大 12× 显示、光路为示意，读数按模型计算。`
  const title = '万有引力定律'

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
        <NbUniversalGravitationLab key={labKey} />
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
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 14.5, whiteSpace: 'nowrap' } : null) }}>{compact ? '万有引力定律' : '⚙️ 万有引力定律'}</div>
                <div style={{ ...styles.panelSub, ...(compact ? { fontSize: 10, whiteSpace: 'nowrap' } : null) }}>{compact ? 'F = Gm₁m₂/r² · 扭秤测 G' : '人教版必修二 7.2 · F = Gm₁m₂/r² · 卡文迪什扭秤 1:1 · 月–地检验'}</div>
              </div>
              <span style={{ ...styles.badge, ...(compact ? { fontSize: 9.2, padding: '3px 7px' } : null) }}>增强 · 模型定量</span>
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
/* 样式（全幅场景画布 + 加宽侧栏，与 KeplerLawsScene 同一套）            */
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