/**
 * KeplerLawsScene.jsx — 开普勒三大定律（力学 · 高一 人教 2019 必修第二册 7.1《行星的运动》）
 *
 * Tab1「📊 实验演示」对标抖音同知识点视频（四步）：
 *   ① 轨道定律：演示椭圆 a = 1.00 AU、e = 0.60（教学放大），太阳在焦点 F₁、空焦点 F₂；
 *      行星绕行 1 圈（5.0 s），r₁（到太阳 F₁）、r₂（到空焦点 F₂）实时变化，r₁ + r₂ 恒 = 2.000 AU = 2a；
 *      随后依次揭晓 a、b、c、e，近日点 r近 = 0.40 AU，远日点 r远 = 1.60 AU。
 *   ② 面积定律：同一椭圆，周期 T 8 等分（每份 Δt = 0.125 年），行星 1 圈 6.0 s，8 块扇形依次亮起
 *      → 每块面积都 = 0.314 AU²（dA/dt = 2.513 AU²/年 恒定）；近日点 59.6 km/s、远日点 14.9 km/s。
 *   ③ 周期定律：水金地火四颗内行星按真实 a、e 同比例同屏（1 AU = 100 px），1 年 = 2.4 s，跑 1.88 年（火星整 1 圈）
 *      → 越远越慢；每颗绕满 1 圈亮出 a³、T²、a³/T² = 1.000；a³–T² 图 4 点过原点直线 → T² ∝ a³。
 *   ④ 结论：地月系示意（月球轨道半径放大画成 120 px，1 圈 4.0 s）→ k地 = 3.03×10⁻⁶ AU³/年² vs k☉ = 1.000
 *      → k 只由中心天体决定；三定律回顾 + 易错辨析 4 格。
 * Tab2「🔧 自己动手」= NbKeplerLab（PhET Kepler's Laws 三方案：轨道 / 面积 / 周期，逐件装配 + 记录闸门）。
 * 物理口径全部来自 keplerModel.js；画法来自 keplerRig.js；右侧六栏用 RichText（**加粗** 只给条件/数值/易错词）。
 */
import React, { useRef, useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import SceneShell from '../ui/SceneShell'
import RichText from '../ui/RichText'
import NbKeplerLab from './NbKeplerLab'
import {
  TWO_PI, RUN_FIRST, RUN_SECOND, RUN_MOON, DEMO_E, PLANET_BY_ID, INNER_IDS, MOON, K_SUN,
  simFirst, stateFirst, simSecond, stateSecond, simThird, orbitPos, kmS, planetK,
} from './keplerModel'
import {
  KP_PP_DEMO, KP_PP_INNER, KP_SECTORS, KP_COL,
  keplerLayout, kpGeom, drawKpDarkSpace, drawSun, drawKpPlanet, kpScreen, drawOrbit, drawSector, drawKpArrow,
  drawKpGraph, hexA, rr, txt, FONT, MONO,
} from './keplerRig'

const COL = {
  blue: '#1565C0', red: '#C62828', orange: '#E65100', green: '#2E7D32', purple: '#6A1B9A',
  ink: '#263238', gray: '#78909C', teal: '#00897B', gold: '#FFD54F',
}
const PW = 300 // 右侧读数栏宽（与 keplerRig 默认一致）

/* ================================================================== */
/* 模型数据（模块级，rAF 内只读）                                       */
/* ================================================================== */
const S0 = simFirst(DEMO_E) // ① 轨道定律：a = 1.00 AU、e = 0.60
const S1 = simSecond(DEMO_E) // ② 面积定律：同一椭圆 8 等分
const VR2 = kmS(2 * S1.dAdt) // v·r = 2·dA/dt（km·AU/s）
const YR_S3 = 2.4 // ③ 时间倍速：1 年 = 2.4 s
const P3 = INNER_IDS.map((id) => {
  const sim = simThird(id)
  return { sim, pl: sim.planet, k: planetK(sim.planet) }
})
const T_MARS = PLANET_BY_ID.mars.T // 1.88085 年（火星 1 圈）

const T0 = { GO: 0.5 }
T0.ORBIT = T0.GO + RUN_FIRST // 5.5
T0.FORM = T0.ORBIT + 0.3 // 5.8
T0.STEP = 0.35
T0.CONC = T0.FORM + 4 * T0.STEP + 1.35 // 8.55

const T1 = { GO: 0.5 }
T1.ORBIT = T1.GO + RUN_SECOND // 6.5
T1.FORM = T1.ORBIT + 0.25 // 6.75
T1.STEP = 0.35
T1.CONC = T1.FORM + 3 * T1.STEP + 1.3 // 8.8

const T2 = { GO: 0.5 }
T2.ORBIT = T2.GO + T_MARS * YR_S3 // 5.014
T2.FORM = T2.ORBIT + 0.3 // 5.314
T2.STEP = 0.3
T2.CONC = T2.FORM + 1.2 + 1.2 // 7.714

const T3 = { GO: 0.5 }
T3.ORBIT = T3.GO + RUN_MOON // 4.5
T3.FORM = T3.ORBIT + 0.3 // 4.8
T3.STEP = 0.35
T3.CONC = T3.FORM + 3 * T3.STEP + 1.4 // 7.25

const DUR = [10.4, 10.6, 8.8, 9.0]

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
function sci(v) {
  const [m, ex] = Number(v).toExponential(2).split('e')
  return `${m}×10${String(Number(ex)).split('').map((c) => SUP[c] || c).join('')}`
}
const K_MOON_TXT = sci(MOON.k) // 3.03×10⁻⁶
const RATIO_TXT = `${(MOON.ratio / 10000).toFixed(0)} 万` // 33 万
const MOR = T_MARS * YR_S3 // 火星 1 圈用时 s（4.51）

/* ================================================================== */
/* 侧栏文案（RichText：**加粗** 只给条件/数值/易错词） ---------------- */
/* ================================================================== */
const LESSON = {
  purpose: '用**开普勒三大定律**认识行星的运动：① 轨道定律（椭圆、太阳在焦点）② 面积定律（等时等面积）③ 周期定律（**a³/T² = k**），并理解 k 只由**中心天体**决定。',
  principle: '① 轨道定律：所有行星绕太阳的轨道都是**椭圆**，太阳处在椭圆的**一个焦点**上 → r₁ + r₂ = **2a** 恒成立；r近 = a(1−e)、r远 = a(1+e)，e = c/a。\n② 面积定律：行星与太阳的连线在**相等时间**内扫过**相等面积** → dA/dt = πab/T = ½·r·v·sinθ 恒定；近日点快、远日点慢，v近·r近 = v远·r远。\n③ 周期定律：所有行星的 a³/T² 都相等 → **a³/T² = k**（k = GM/4π²，只与中心天体有关；绕太阳 k☉ ≈ 1.000 AU³/年²，绕地球 k地 ≈ 3.03×10⁻⁶ AU³/年²）。\n高中近似：行星轨道很接近圆（真实 e ≤ 0.206），可当**匀速圆周**处理：r³/T² = k。',
  apparatus: '本实验无实体器材，研究对象是**行星轨道**（原型：太阳系）：\n① **太阳**（位于椭圆焦点 F₁）+ **行星**（演示行星，a = 1.00 AU、e = 0.60 教学放大椭圆）\n② **椭圆轨道**及几何量 a、b、c、e、r近、r远\n③ **等时计时器**：把周期 T 8 等分，每 1/8 周期连一条线 → 扇形面积\n④ **六颗行星的真实数据**（水、金、地、火、木、土：a、e、T 取 NASA Planetary Fact Sheet）+ 地月系（月球绕地球）对照',
}

const STEPS = [
  { short: '① 轨道定律' },
  { short: '② 面积定律' },
  { short: '③ 周期定律' },
  { short: '④ 结论' },
]
const TOP_TITLE = [
  '① 轨道定律：行星的轨道是椭圆，太阳在一个焦点上',
  '② 面积定律：相等时间内扫过的面积相等',
  '③ 周期定律：半长轴越大，公转周期越长',
  '④ 结论：k 只由中心天体决定 + 易错辨析',
]
const CHIPS = [
  ['a = 1.00 AU', 'e = 0.60（教学放大）', '太阳在焦点 F₁', 'r₁ + r₂ = 2a'],
  ['a = 1.00 AU · e = 0.60', '8 等分：Δt = T/8', 'dA/dt = 2.513 AU²/年'],
  ['1 AU = 100 px', '1 年 = 2.4 s', 'a³/T² = k'],
  ['k 只跟中心天体有关', `k☉ = ${K_SUN.toFixed(3)} AU³/年²`, `k地 = ${K_MOON_TXT} AU³/年²`],
]
const RIGHT_TIP = '人教必修二 7.1 · 模型倍速'

const STEP_CANVAS = [
  [
    '行星沿椭圆轨道绕太阳 1 圈（5.0 s）',
    '盯住两条连线：r₁（到太阳）、r₂（到空焦点）',
    'r₁ + r₂ 始终 = 2.000 AU = 2a',
    '揭晓 a、b、c、e 与近日点 / 远日点',
  ],
  [
    '行星从近日点绕 1 圈（6.0 s = 1 年）',
    '周期 T 8 等分：每份 T/8 = 0.125 年 连一条线',
    '8 块扇形依次亮起：近日宽短、远日窄长',
    '8 块面积都 = 0.314 AU² → 等时等面积',
  ],
  [
    '水、金、地、火按真实 a、e 同屏（1 AU = 100 px）',
    '1 年 = 2.4 s：水星 7.8 圈、火星 1.0 圈',
    '每颗绕满 1 圈：读出 a³、T²、a³/T²',
    'a³–T² 图：4 点共线 → T² ∝ a³',
  ],
  [
    '月球绕地球 1 圈：T = 27.32 天 = 0.0748 年',
    '算 k地 = a³/T² = 3.03×10⁻⁶ AU³/年²',
    '对比 k☉ = 1.000 → 相差约 33 万倍',
    '结论：k 只由中心天体决定 + 易错辨析',
  ],
]

const STEP_GUIDE = [
  [
    '演示椭圆：半长轴 **a = 1.00 AU**、偏心率 **e = 0.60**（教学放大，真实行星 e ≤ 0.206）；太阳在焦点 **F₁**，另一个焦点 F₂ 是空的。',
    '行星从近日点出发绕行 1 圈（5.0 s）：r₁ 是行星到太阳的距离，r₂ 是行星到空焦点 F₂ 的距离，两条连线随行星转动。',
    '读一读：不管行星跑到哪儿，**r₁ + r₂ 始终 = 2.000 AU = 2a** —— 这就是椭圆的定义。',
    '几何量：c = ae = 0.600 AU、b = a√(1−e²) = 0.800 AU；近日点 r近 = a − c = **0.40 AU**，远日点 r远 = a + c = **1.60 AU**。',
  ],
  [
    '同一椭圆（a = 1.00 AU、e = 0.60），行星从近日点出发绕 1 圈（6.0 s = 1 年）；把周期 T 8 等分，每份 Δt = T/8 = **0.125 年**。',
    '每走完一份，太阳–行星连线就扫出一块扇形：近日点附近扇形**宽而短**、远日点附近**窄而长**。',
    '8 块扇形依次亮起，面积都 = **0.314 AU²**（极差 < 0.01%）：等时间扫过等面积 → dA/dt = πab/T = **2.513 AU²/年** 恒定。',
    '近快远慢：近日点 v = **59.6 km/s**、远日点 v = **14.9 km/s**；v近·r近 = v远·r远 = 23.8 km/s·AU（面积速度的 2 倍）。',
  ],
  [
    '水、金、地、火四颗内行星**按真实 a、e 同比例画**（1 AU = 100 px）：a = 0.387 / 0.723 / 1.000 / 1.524 AU。',
    '时间倍速：1 年 = 2.4 s；跑 1.88 年（火星整 1 圈）—— 水星 7.8 圈、金星 3.1 圈、地球 1.9 圈、火星 1.0 圈：**轨道越大越慢**。',
    '每颗行星绕满 1 圈读出：水星 a³ = 0.058、T² = 0.058；地球 1.000、1.000；火星 3.538、3.538 → **a³/T² = 1.000**。',
    '看 a³–T² 图：4 个点都落在**过原点的直线**上 → **T² ∝ a³**（周期定律）。',
  ],
  [
    '换一个中心天体试试：月球绕地球 1 圈 T = 27.32 天 = **0.0748 年**，a = 3.844×10⁵ km = **0.00257 AU**（示意放大：轨道半径画到 120 px）。',
    '算一算：k地 = a³/T² = **3.03×10⁻⁶ AU³/年²**，而绕太阳 k☉ = **1.000 AU³/年²**，两者相差约 **33 万倍**。',
    '结论：k 不是普适常数，**只由中心天体决定**（k = GM/4π²；M日 / M地 ≈ 33.3 万）。',
    '回顾：轨道定律（r₁ + r₂ = 2a）+ 面积定律（等时等面积）+ 周期定律（a³/T² = k）→ 开普勒三大定律。',
  ],
]

const STEP_NOTES = [
  [
    '**太阳不在椭圆中心**：在焦点 F₁ 上（另一个焦点 F₂ 是空的）；e = 0.60 是教学放大，真实行星轨道很接近圆。',
    'r₁ 是行星到**太阳**的距离（焦点 F₁），r₂ 是行星到**空焦点**的距离 —— 别把 r₂ 当成到中心的距离。',
    '近日点 r近 = a(1−e)、远日点 r远 = a(1+e)；a 是半长轴，等于 (r近 + r远)/2，不是近日点距离。',
  ],
  [
    '**面积定律只对同一颗行星（同一轨道）成立**：不同行星在相等时间内扫过的面积一般不相等。',
    '任意位置是 ½·v·r·sinθ 恒定；只有近日点、远日点才是 v ⊥ r，此时才严格 v近·r近 = v远·r远。',
    '扇形近日点处「宽而短」、远日点处「窄而长」，但面积一分不差 —— 原因是太阳引力是有心力（角动量守恒）。',
  ],
  [
    '**a³/T² = k 对同一中心天体的所有行星都相同**；四颗内行星 a³/T² 都 = 1.000（误差 < 0.1%）。',
    'a 是半长轴（椭圆时取长轴的一半），不是近日点距离，也不是「随便取的平均距离」。',
    '高中近似：轨道很接近圆 → 可写成 r³/T² = k；但本质是椭圆，近日点快、远日点慢。',
  ],
  [
    '**k 不是普适常数**：k = GM/4π²，只由中心天体质量决定 —— 绕太阳 k☉ = 1.000，绕地球 k地 = 3.03×10⁻⁶ AU³/年²。',
    'k☉ / k地 ≈ 33 万 ≈ 太阳质量 / 地球质量（33.3 万）—— 中心天体越重，k 越大。',
    '用 a³/T² = k 时 a、T 的单位要配套：AU 配「年」时绕太阳 k☉ ≈ 1；若用 km 配 s，要按 GM/4π² 做单位换算。',
  ],
]

const CONCLUSION = [
  '开普勒第一定律（轨道定律）：行星轨道是**椭圆**，太阳在椭圆的**一个焦点**上；r₁ + r₂ = **2a** 恒成立 → 近日点 r近 = 0.40 AU、远日点 r远 = 1.60 AU。',
  '开普勒第二定律（面积定律）：行星与太阳连线在**相等时间**内扫过**相等面积**（8 块都 = 0.314 AU²，dA/dt = 2.513 AU²/年 恒定）→ 近日点快（59.6 km/s）、远日点慢（14.9 km/s）。',
  '开普勒第三定律（周期定律）：**a³/T² = k**（四颗内行星都 = 1.000）→ **T² ∝ a³**，a³–T² 图是过原点的直线；轨道越大周期越长。',
  'k 只由**中心天体**决定：绕太阳 k☉ = 1.000 AU³/年²，绕地球（月球）k地 = 3.03×10⁻⁶ AU³/年²，比值 ≈ 33 万 = M日 / M地；开普勒三定律是万有引力定律的实验基础。',
]

const HANDS_ON = {
  goal: '自己动手：三大定律各做一个方案 ① 轨道定律（换 e 看 r₁ + r₂ 恒 = 2a）② 面积定律（8 等分扇区看等时等面积）③ 周期定律（测 6 颗行星的 a³/T²）。每方案按顺序装 4 件 → 调参数 → 「▶ 演示」→ 读 4 张卡 → 「📌 记录数据」；达标：① 2 个 e + ② 2 个 e + ③ 3 颗行星 → 「✓ 得出结论」。',
  apparatus: [
    '方案 ① 轨道定律：椭圆轨道（a = 1.00 AU）→ 太阳（焦点 F₁）→ 行星（近日点）→ 第二焦点 F₂ + 连线 r₁ / r₂',
    '方案 ② 面积定律：椭圆轨道 → 太阳 → 行星 → 等时计时器（周期 8 等分，每份 T/8）',
    '方案 ③ 周期定律：中心太阳 → 行星轨道（真实 a、e）→ 行星 → 周期计时表（1 圈 = T 年）',
    '读数卡（与画布同源）：① r₁ / r₂ / r₁+r₂ / e；② 扇区面积 / dA/dt / v近 / v远；③ a / 计时 t / a³ / a³/T²',
    '六颗行星 a、e、T 取 NASA Planetary Fact Sheet；教学椭圆 e 可调 0 / 0.30 / 0.60 / 0.85（真实 e ≤ 0.206，已放大）',
  ],
  steps: [
    '选方案（① 轨道定律 / ② 面积定律 / ③ 周期定律）→ 按顺序点装 4 件（点错会提示「先装…」），也可以点橙色按钮一件一件装。',
    '调参数：①② 换偏心率 e；③ 换行星（水 / 金 / 地 / 火 / 木 / 土）。',
    '点「▶ 演示」（可 ⏸ 暂停 / ▶ 继续 / ↺ 回起点）：① 行星绕 1 圈（5.0 s）；② 8 块扇形依次扫出（6.0 s）；③ 行星公转 1 圈并计时（3.2 s）。',
    '读 4 张读数卡（与画布同源）→ 演示结束后点「📌 记录数据」（同参数只记 1 次；② 扇区极差 > 0.5% 会拒绝记录）。',
    '达标闸门：① 2 个不同 e + ② 2 个不同 e + ③ 3 颗不同行星 → 点「✓ 得出结论」（缺哪组会提示还差多少）。',
  ],
  note: '口径：人教版必修二 7.1《行星的运动》。① 轨道定律：a = 1.00 AU、e = 0.60 教学放大椭圆，b = 0.800 AU、c = 0.600 AU、r近 = 0.40 AU、r远 = 1.60 AU，r₁ + r₂ = 2a 恒 = 2.000 AU；② 面积定律：T 8 等分，每份 Δt = 0.125 年，dA/dt = πab/T = 2.513 AU²/年，v近 = 59.6 km/s、v远 = 14.9 km/s，v近·r近 = v远·r远 = 23.8 km/s·AU；③ 周期定律：水、金、地、火同比例 1 AU = 100 px，1 年 = 2.4 s（火星 1 圈 1.88 年 = 4.51 s），a³/T² = 1.000；④ 地月系：a = 3.844×10⁵ km = 0.00257 AU、T = 27.32 天 = 0.0748 年 → k地 = 3.03×10⁻⁶ AU³/年²，k☉ / k地 ≈ 33 万。真实行星 a、e、T 取 NASA Planetary Fact Sheet；演示为模型时间倍速，读数按真实轨道几何与周期计算。',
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
    if (cx + tw > maxX) return // 放不下就不画（避免压到右侧读数栏）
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

function dotGold(ctx, x, y) {
  ctx.save()
  ctx.beginPath(); ctx.arc(x, y, 4.2, 0, Math.PI * 2)
  ctx.fillStyle = '#FFD54F'; ctx.fill()
  ctx.strokeStyle = '#FFF8E1'; ctx.lineWidth = 1.2; ctx.stroke()
  ctx.restore()
}

function drawStepsDark(ctx, x, y, w, title, lines, activeIdx) {
  const lh = 12.8
  const h = 16 + lines.length * lh + 6
  darkPanel(ctx, x, y, w, h)
  txt(ctx, title, x + 12, y + 15, { color: '#FFD54F', fs: 9.6, weight: 900 })
  lines.forEach((ln, i) => {
    const on = i === activeIdx
    txt(ctx, ln, x + 12, y + 15 + (i + 1) * lh - 0.4, { color: on ? '#FFE082' : '#90A4AE', fs: 8.4, weight: on ? 900 : 700 })
  })
  return h
}

function drawFormulaDark(ctx, x, y, w, { title, lines, on, hint }) {
  const lh = 13
  const h = 20 + lines.length * lh + 8
  rr(ctx, x, y, w, h, 11)
  ctx.fillStyle = on ? 'rgba(27,94,32,0.42)' : 'rgba(255,255,255,0.05)'; ctx.fill()
  ctx.strokeStyle = on ? 'rgba(129,199,132,0.85)' : 'rgba(255,255,255,0.12)'; ctx.lineWidth = on ? 1.5 : 1; ctx.stroke()
  txt(ctx, title, x + 11, y + 14, { color: on ? '#C8E6C9' : '#90A4AE', fs: 10, weight: 900 })
  if (!on) {
    txt(ctx, hint || '稍后揭晓…', x + w / 2, y + h / 2 + 9, { color: '#607D8B', fs: 9, weight: 700, align: 'center' })
    return h
  }
  lines.forEach((ln, i) => {
    txt(ctx, ln, x + 11, y + 26 + i * lh, { color: i === lines.length - 1 ? '#C8E6C9' : '#A5D6A7', fs: 8.8, weight: 800, font: MONO })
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
    txt(ctx, hint, x + w / 2, y + h / 2 + 9, { color: '#607D8B', fs: 8.8, weight: 700, align: 'center' })
    return h
  }
  lines.forEach((ln, i) => {
    txt(ctx, ln, x + 11, y + 26 + i * lh, { color: i === lines.length - 1 ? '#C8E6C9' : '#A5D6A7', fs: 8.8, weight: 800, font: MONO })
  })
  return h
}

function drawClipRowsDark(ctx, x, y, w, { title, sub, rows }) {
  const rowH = 38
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
    txt(ctx, r.title, x + 19, yy + 10.5, { color: r.done ? '#ECEFF1' : '#78909C', fs: 8.8, weight: 900 })
    txt(ctx, r.done ? r.right : '待揭晓', x + w - 12, yy + 10.5, { color: r.done ? (r.rcol || '#FFE082') : '#607D8B', fs: 8.2, weight: 900, align: 'right', font: r.rcol ? FONT : MONO })
    txt(ctx, r.done ? r.line : r.hint, x + 19, yy + 24.5, { color: r.done ? '#CFD8DC' : '#607D8B', fs: 8.2, weight: r.done ? 800 : 700, font: r.done ? MONO : FONT })
  })
  return h
}

function drawAreaBarsDark(ctx, x, y, w, areas, done, exact) {
  const h = 88
  darkPanel(ctx, x, y, w, h)
  txt(ctx, '📊 等时扇区面积（AU²）', x + 12, y + 14, { color: '#ECEFF1', fs: 9.8, weight: 900 })
  txt(ctx, `理论 πab/8 = ${exact.toFixed(3)}`, x + w - 10, y + 14, { color: '#FFB74D', fs: 7.8, weight: 800, align: 'right', font: MONO })
  const left = x + 26
  const right = x + w - 12
  const baseY = y + h - 18
  const plotH = 46
  const yMax = exact * 1.28
  const slotW = (right - left) / 8
  ctx.save()
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1
  ctx.beginPath(); ctx.moveTo(left, baseY); ctx.lineTo(right, baseY); ctx.stroke()
  ctx.restore()
  const yExact = baseY - (exact / yMax) * plotH
  ctx.save()
  ctx.strokeStyle = 'rgba(255,183,77,0.85)'; ctx.lineWidth = 1; ctx.setLineDash([4, 3])
  ctx.beginPath(); ctx.moveTo(left, yExact); ctx.lineTo(right, yExact); ctx.stroke()
  ctx.restore()
  for (let k = 0; k < 8; k += 1) {
    const cx = left + slotW * (k + 0.5)
    const bw = Math.min(18, slotW * 0.6)
    if (k < done) {
      const v = areas[k]
      const bh = Math.max(2, (v / yMax) * plotH)
      rr(ctx, cx - bw / 2, baseY - bh, bw, bh, 3)
      ctx.fillStyle = hexA(KP_SECTORS[k], 0.95); ctx.fill()
      txt(ctx, v.toFixed(3), cx, baseY - bh - 3.5, { color: '#ECEFF1', fs: 6.4, weight: 800, align: 'center', font: MONO })
    } else {
      rr(ctx, cx - bw / 2, baseY - 2.5, bw, 2.5, 1.2)
      ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fill()
    }
    txt(ctx, String(k + 1), cx, baseY + 9.5, { color: '#90A4AE', fs: 6.8, weight: 800, align: 'center', font: MONO })
  }
  return h
}

const MISTAKE = [
  ['太阳在中心', '✗ 在焦点 F₁'],
  ['等时等面积', '✗ 只对同一行星'],
  ['k 是普适常数', '✗ 由中心天体定'],
  ['v 与 r 成反比', '✗ 仅 v ⊥ r 时'],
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
    txt(ctx, s[0], px2 + 8, py + (rowH - 4) / 2, { color: lit ? '#FFCDD2' : '#607D8B', fs: 8.4, weight: 900 })
    txt(ctx, s[1], px2 + pw2 - 6, py + (rowH - 4) / 2, { color: lit ? '#EF9A9A' : '#607D8B', fs: 7.6, weight: 800, align: 'right' })
  })
  return h
}

/* ================================================================== */
/* 第 ① 步：轨道定律                                                    */
/* ================================================================== */
function drawStep0(ctx, L, t) {
  const G = kpGeom(L, { panelW: PW })
  drawKpDarkSpace(ctx, L)
  const sim = S0
  const pp = KP_PP_DEMO
  const a = sim.a
  const e = sim.e
  const cx = G.cx
  const cy = G.cy
  const sunX = cx + pp * a * e
  const rightX = cx + pp * a
  const leftX = cx - pp * a
  const fx2 = sunX - 2 * a * e * pp
  const started = t >= T0.GO
  const tSim = started ? Math.min(t - T0.GO, RUN_FIRST) : 0
  const st = stateFirst(sim, tSim)
  const pos = kpScreen(sunX, cy, pp, st)
  const nShow = t < T0.FORM ? 0 : Math.min(4, Math.floor((t - T0.FORM) / T0.STEP) + 1)

  drawOrbit(ctx, sunX, cy, pp, a, e, { dark: true, lw: 1.6, alpha: 0.9 })
  // 已扫过的轨迹（亮橙）
  if (started && st.u > 0) {
    const steps = Math.max(2, Math.ceil(st.u * 96))
    ctx.save()
    ctx.strokeStyle = '#FFB74D'; ctx.lineWidth = 2.6; ctx.lineCap = 'round'
    ctx.beginPath()
    for (let i = 0; i <= steps; i += 1) {
      const p = kpScreen(sunX, cy, pp, orbitPos(a, e, (st.M * i) / steps))
      if (i === 0) ctx.moveTo(p.x, p.y)
      else ctx.lineTo(p.x, p.y)
    }
    ctx.stroke()
    ctx.restore()
  }
  // 空焦点 F₂（空心）
  ctx.save()
  ctx.beginPath(); ctx.arc(fx2, cy, 4.6, 0, Math.PI * 2)
  ctx.fillStyle = '#0E1A2E'; ctx.fill()
  ctx.strokeStyle = '#4DD0E1'; ctx.lineWidth = 1.8; ctx.setLineDash([3, 2.2]); ctx.stroke()
  ctx.restore()
  txt(ctx, 'F₂', fx2, cy - 13, { color: '#80DEEA', fs: 8.6, weight: 900, align: 'center', font: MONO })
  // 太阳
  drawSun(ctx, sunX, cy, 13, { dark: true })
  txt(ctx, '太阳 F₁', sunX, cy - 24, { color: '#FFE082', fs: 8.6, weight: 900, align: 'center' })
  // 连线 r₁（到太阳）/ r₂（到空焦点）
  ctx.save()
  ctx.lineCap = 'round'
  ctx.strokeStyle = KP_COL.r1; ctx.lineWidth = 2.1
  ctx.beginPath(); ctx.moveTo(sunX, cy); ctx.lineTo(pos.x, pos.y); ctx.stroke()
  ctx.strokeStyle = KP_COL.r2
  ctx.beginPath(); ctx.moveTo(fx2, cy); ctx.lineTo(pos.x, pos.y); ctx.stroke()
  ctx.restore()
  drawKpPlanet(ctx, pos.x, pos.y, 8, KP_COL.planet, KP_COL.planetHi, { dark: true })
  const m1x = (sunX + pos.x) / 2
  const m1y = (cy + pos.y) / 2
  const m2x = (fx2 + pos.x) / 2
  const m2y = (cy + pos.y) / 2
  darkTag(ctx, 'r₁', m1x + 9, m1y - 8, KP_COL.r1)
  darkTag(ctx, 'r₂', m2x - 9, m2y - 8, KP_COL.r2)

  // 揭晓 ①：长轴 + 中心 O + 半长轴 a
  if (nShow >= 1) {
    ctx.save()
    ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1; ctx.setLineDash([5, 4])
    ctx.beginPath(); ctx.moveTo(leftX, cy); ctx.lineTo(rightX, cy); ctx.stroke()
    ctx.restore()
    ctx.save()
    ctx.strokeStyle = '#FFD54F'; ctx.lineWidth = 2.6; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(rightX, cy); ctx.stroke()
    ctx.restore()
    ctx.beginPath(); ctx.arc(cx, cy, 2.4, 0, Math.PI * 2); ctx.fillStyle = '#ECEFF1'; ctx.fill()
    txt(ctx, 'O', cx - 4, cy - 7, { color: '#B0BEC5', fs: 7.8, weight: 800, align: 'right' })
    txt(ctx, `a = ${a.toFixed(2)} AU`, cx + pp * a * 0.36, cy + 11, { color: '#FFD54F', fs: 8.4, weight: 900, align: 'center', font: MONO })
  }
  // 揭晓 ②：b / c / e
  if (nShow >= 2) {
    pillDark(ctx, cx, G.stageTop + 14, `b = ${sim.b.toFixed(3)} AU · c = ${sim.c.toFixed(3)} AU · e = c/a = ${e.toFixed(2)}`, '#FFCC80')
  }
  // 揭晓 ③：近日点
  if (nShow >= 3) {
    dotGold(ctx, rightX, cy)
    darkTag(ctx, `近日点 r近 = ${sim.rPeri.toFixed(2)} AU`, rightX - 36, cy + 22, '#FFB74D')
  }
  // 揭晓 ④：远日点
  if (nShow >= 4) {
    dotGold(ctx, leftX, cy)
    darkTag(ctx, `远日点 r远 = ${sim.rAph.toFixed(2)} AU`, leftX + 36, cy + 22, '#FFB74D')
  }

  /* ----- 右侧读数栏 ----- */
  const px = G.panelX
  const pw = G.panelW
  let y = L.top + 16
  const active = t < T0.GO ? 0 : t < T0.ORBIT ? 1 : t < T0.CONC ? 2 : 3
  y += drawStepsDark(ctx, px, y, pw, '🧭 本步演示', STEP_CANVAS[0], active) + 8
  y += drawLiveFormulaDark(ctx, px, y, pw, 'r₁ + r₂ = 2a（实时）', started, [
    `r₁（到太阳 F₁）= ${st.r1.toFixed(3)} AU`,
    `r₂（到空焦点 F₂）= ${st.r2.toFixed(3)} AU`,
    `r₁ + r₂ = ${st.sum.toFixed(3)} AU = 2a ✓`,
  ], '点「▶ 演示」后实时显示 r₁、r₂ 与 r₁ + r₂') + 8
  y += drawClipRowsDark(ctx, px, y, pw, {
    title: '📐 轨道数据（a = 1.00 AU）',
    rows: [
      { title: '半长轴 a / 半短轴 b', right: `b = ${sim.b.toFixed(3)} AU`, line: `a = ${a.toFixed(2)} AU · c = ${sim.c.toFixed(3)} AU · e = c/a = ${e.toFixed(2)}`, done: nShow >= 2, col: '#FFB74D', hint: '演示后揭晓 b、c、e' },
      { title: '近日点 r近 = a − c', right: `${sim.rPeri.toFixed(2)} AU`, line: `r近 = a(1 − e) = ${a.toFixed(2)} × (1 − ${e.toFixed(2)})`, done: nShow >= 3, col: '#FF8A65', hint: '演示后揭晓近日点距离' },
      { title: '远日点 r远 = a + c', right: `${sim.rAph.toFixed(2)} AU`, line: `r远 = a(1 + e) = ${a.toFixed(2)} × (1 + ${e.toFixed(2)})`, done: nShow >= 4, col: '#4DD0E1', hint: '演示后揭晓远日点距离' },
    ],
  })
}

/* ================================================================== */
/* 第 ② 步：面积定律                                                    */
/* ================================================================== */
function drawStep1(ctx, L, t) {
  const G = kpGeom(L, { panelW: PW })
  drawKpDarkSpace(ctx, L)
  const sim = S1
  const pp = KP_PP_DEMO
  const a = sim.a
  const e = sim.e
  const n = sim.n
  const cx = G.cx
  const cy = G.cy
  const sunX = cx + pp * a * e
  const started = t >= T1.GO
  const tSim = started ? Math.min(t - T1.GO, RUN_SECOND) : 0
  const st = stateSecond(sim, tSim)
  const pos = kpScreen(sunX, cy, pp, st)
  const dM = TWO_PI / n

  // 已扫过的扇区 + 正在扫的这一块
  for (let k = 0; k < st.done; k += 1) {
    drawSector(ctx, sunX, cy, pp, a, e, k * dM, (k + 1) * dM, hexA(KP_SECTORS[k], 0.30), { stroke: hexA(KP_SECTORS[k], 0.95), dark: true })
  }
  if (st.done < n && st.u > 0 && st.u < 1) {
    const col = KP_SECTORS[st.done]
    drawSector(ctx, sunX, cy, pp, a, e, st.done * dM, st.M, hexA(col, 0.14), { stroke: hexA(col, 0.7), dark: true })
  }
  drawOrbit(ctx, sunX, cy, pp, a, e, { dark: true, lw: 1.5, alpha: 0.85 })
  // 等时点 + 编号 1..8
  for (let k = 0; k < n; k += 1) {
    const p = kpScreen(sunX, cy, pp, orbitPos(a, e, k * dM))
    ctx.save()
    ctx.beginPath(); ctx.arc(p.x, p.y, 2.8, 0, Math.PI * 2)
    ctx.fillStyle = '#FFFFFF'; ctx.fill()
    ctx.strokeStyle = '#0E1A2E'; ctx.lineWidth = 1; ctx.stroke()
    ctx.restore()
    txt(ctx, String(k + 1), p.x, p.y - 7, { color: '#ECEFF1', fs: 6.8, weight: 800, align: 'center', font: MONO })
  }
  drawSun(ctx, sunX, cy, 13, { dark: true })
  drawKpPlanet(ctx, pos.x, pos.y, 8, KP_COL.planet, KP_COL.planetHi, { dark: true })
  // 速度矢量（长度 ∝ 速率）
  if (started && st.u > 0) {
    const q = kpScreen(sunX, cy, pp, orbitPos(a, e, st.M + 0.02))
    let dx = q.x - pos.x
    let dy = q.y - pos.y
    const dl = Math.hypot(dx, dy) || 1
    dx /= dl; dy /= dl
    const Lv = Math.max(14, (st.v / kmS(sim.vPeri)) * 46)
    const x1 = pos.x + dx * 9
    const y1 = pos.y + dy * 9
    const x2 = pos.x + dx * (9 + Lv)
    const y2 = pos.y + dy * (9 + Lv)
    drawKpArrow(ctx, x1, y1, x2, y2, '#66BB6A', 2.4, 7)
    const al = Math.abs(dx) < 0.35 ? 'center' : dx < 0 ? 'right' : 'left'
    const vTxt = `v = ${st.v.toFixed(1)} km/s`
    const vW = vTxt.length * 4.9
    let lx = x2 + dx * 8
    if (al === 'right') lx = Math.max(lx, G.x0 + 8 + vW)
    else if (al === 'left') lx = Math.min(lx, G.stageRight - 8 - vW)
    else lx = Math.min(Math.max(lx, G.x0 + 8 + vW / 2), G.stageRight - 8 - vW / 2)
    txt(ctx, vTxt, lx, y2 + dy * 8 + (dy < -0.5 ? -5 : dy > 0.5 ? 9 : 3), { color: '#A5D6A7', fs: 7.8, weight: 800, align: al, font: MONO })
  }
  txt(ctx, t >= T1.ORBIT ? `Δt = T/${n} = ${(sim.T / n).toFixed(3)} 年 · 8 块面积都 = ${sim.dAExact.toFixed(3)} AU²` : `Δt = T/${n} = ${(sim.T / n).toFixed(3)} 年（每份时间相等）`, cx, G.stageTop + 14, { color: '#90A4AE', fs: 8.2, weight: 800, align: 'center' })

  /* ----- 右侧读数栏 ----- */
  const px = G.panelX
  const pw = G.panelW
  let y = L.top + 16
  const active = t < T1.GO ? 0 : t < T1.ORBIT ? 1 : t < T1.CONC ? 2 : 3
  y += drawStepsDark(ctx, px, y, pw, '🧭 本步演示', STEP_CANVAS[1], active) + 8
  y += drawAreaBarsDark(ctx, px, y, pw, sim.areas, st.done, sim.dAExact) + 8
  const onF = t >= T1.FORM
  y += drawFormulaDark(ctx, px, y, pw, {
    title: 'dA/dt = πab / T = ½·r·v·sinθ',
    on: onF,
    hint: '演示结束后揭晓面积速度…',
    lines: [
      `πab/T = π×${a.toFixed(2)}×${sim.b.toFixed(3)} / ${sim.T.toFixed(3)}`,
      `= ${sim.dAdt.toFixed(3)} AU²/年（8 块都相等）`,
      '= ½·v·r（近、远日点 v ⊥ r）',
    ],
  }) + 8
  const nF = t < T1.FORM ? 0 : Math.min(3, Math.floor((t - T1.FORM) / T1.STEP) + 1)
  y += drawClipRowsDark(ctx, px, y, pw, {
    title: '🏃 近快远慢（同一颗行星）',
    rows: [
      { title: '近日点速度 v近', right: `${kmS(sim.vPeri).toFixed(1)} km/s`, line: `r近 = ${sim.rPeri.toFixed(2)} AU · v近 = (2πa/T)·√((1+e)/(1−e))`, done: nF >= 1, col: '#FF8A65', hint: '演示后揭晓' },
      { title: '远日点速度 v远', right: `${kmS(sim.vAph).toFixed(1)} km/s`, line: `r远 = ${sim.rAph.toFixed(2)} AU · v远 = (2πa/T)·√((1−e)/(1+e))`, done: nF >= 2, col: '#4DD0E1', hint: '演示后揭晓' },
      { title: 'v · r（近、远日点）', right: `${VR2.toFixed(1)} km·AU/s`, line: 'v近·r近 = v远·r远 = 2·dA/dt（定值）', done: nF >= 3, col: '#AED581', hint: '演示后揭晓' },
    ],
  })
}

/* ================================================================== */
/* 第 ③ 步：周期定律                                                    */
/* ================================================================== */
function yr3(t) {
  return t >= T2.GO ? Math.min(Math.max(0, (t - T2.GO) / YR_S3), T_MARS) : 0
}
function drawStep2(ctx, L, t) {
  const G = kpGeom(L, { panelW: PW })
  drawKpDarkSpace(ctx, L)
  const pp = KP_PP_INNER
  const cx = G.cx
  const cy = G.cy
  const started = t >= T2.GO
  const tYr = yr3(t)
  txt(ctx, `同一比例尺：1 AU = ${pp} px · 1 年 = ${YR_S3.toFixed(1)} s`, cx, G.stageTop + 2, { color: '#90A4AE', fs: 8.0, weight: 700, align: 'center' })
  P3.forEach(({ sim }) => {
    drawOrbit(ctx, cx, cy, pp, sim.a, sim.e, { dark: true, lw: 1.4, alpha: 0.75 })
  })
  drawSun(ctx, cx, cy, 10, { dark: true })
  P3.forEach(({ sim, pl }) => {
    const M = started ? TWO_PI * (tYr / pl.T) : 0
    const s = kpScreen(cx, cy, pp, orbitPos(sim.a, sim.e, M))
    drawKpPlanet(ctx, s.x, s.y, 6.2, pl.color, pl.lite, { dark: true })
    txt(ctx, pl.name, s.x, s.y - 12, { color: '#ECEFF1', fs: 7.6, weight: 900, align: 'center' })
  })
  // 右下角：已跑圈数
  if (started) {
    const laps = P3.map(({ pl }) => `${pl.short} ${(tYr / pl.T).toFixed(1)} 圈`).join(' · ')
    txt(ctx, laps, cx, G.stageBot - 8, { color: '#B0BEC5', fs: 8.2, weight: 800, align: 'center' })
  }

  /* ----- 右侧读数栏 ----- */
  const px = G.panelX
  const pw = G.panelW
  let y = L.top + 16
  const active = t < T2.GO ? 0 : t < T2.ORBIT ? 1 : t < T2.CONC ? 2 : 3
  y += drawStepsDark(ctx, px, y, pw, '🧭 本步演示', STEP_CANVAS[2], active) + 8
  const rows = P3.map(({ sim, pl, k }) => {
    const done = started && tYr >= pl.T - 1e-9
    return {
      title: `${pl.name}  a = ${sim.a.toFixed(3)} AU`,
      right: `T = ${pl.T.toFixed(3)} 年`,
      line: `a³ = ${k.a3.toFixed(3)} · T² = ${k.t2.toFixed(3)} · a³/T² = ${k.k.toFixed(3)} ✓`,
      done,
      col: pl.color,
      hint: started ? `已绕行 ${((Math.min(tYr, pl.T) / pl.T) * 100).toFixed(0)}%（满 1 圈亮出）` : '待演示（满 1 圈亮出）',
    }
  })
  y += drawClipRowsDark(ctx, px, y, pw, { title: '🪐 四颗内行星（真实 a、e、T）', rows }) + 8
  const gPts = P3.map(({ pl, k }) => ({
    x: k.a3,
    y: k.t2,
    shown: started && tYr >= pl.T - 1e-9,
    color: pl.color,
    label: pl.name,
    labelDx: pl.id === 'mars' ? -6 : 6,
    labelDy: pl.id === 'mercury' ? -6 : pl.id === 'venus' ? 10 : -5,
    labelAlign: pl.id === 'mars' ? 'right' : 'left',
  }))
  drawKpGraph(ctx, px, y, pw, 104, {
    title: '📈 a³–T² 图', sub: '横轴 a³ · 纵轴 T²', xLabel: 'a³ / AU³', yLabel: 'T² / 年²',
    pts: gPts, xMax: 4, yMax: 4,
    xTicks: [{ v: 1, t: '1' }, { v: 2, t: '2' }, { v: 3, t: '3' }],
    yTicks: [{ v: 1, t: '1' }, { v: 2, t: '2' }, { v: 3, t: '3' }],
    dark: true,
  })
}

/* ================================================================== */
/* 第 ④ 步：结论 · k 只由中心天体决定                                   */
/* ================================================================== */
function drawEarth(ctx, x, y, r) {
  ctx.save()
  const gg = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 2.2)
  gg.addColorStop(0, 'rgba(100,181,246,0.32)'); gg.addColorStop(1, 'rgba(100,181,246,0)')
  ctx.fillStyle = gg
  ctx.beginPath(); ctx.arc(x, y, r * 2.2, 0, Math.PI * 2); ctx.fill()
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.38, r * 0.1, x, y, r)
  g.addColorStop(0, '#E3F2FD'); g.addColorStop(0.3, '#64B5F6'); g.addColorStop(0.75, '#1E88E5'); g.addColorStop(1, '#0D47A1')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
  // 简易陆地色块
  ctx.fillStyle = 'rgba(129,199,132,0.75)'
  ctx.beginPath(); ctx.ellipse(x - r * 0.28, y - r * 0.18, r * 0.34, r * 0.24, 0.5, 0, Math.PI * 2); ctx.fill()
  ctx.beginPath(); ctx.ellipse(x + r * 0.3, y + r * 0.3, r * 0.26, r * 0.18, -0.4, 0, Math.PI * 2); ctx.fill()
  ctx.beginPath(); ctx.ellipse(x + r * 0.25, y - r * 0.4, r * 0.18, r * 0.12, 0.2, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1; ctx.stroke()
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke()
  ctx.restore()
}

function drawStep3(ctx, L, t) {
  const G = kpGeom(L, { panelW: PW })
  drawKpDarkSpace(ctx, L)
  const cx = G.cx
  const cy = G.cy
  const R_ORB = 120
  const started = t >= T3.GO
  const tSim = started ? Math.min(t - T3.GO, RUN_MOON) : 0
  const u = tSim / RUN_MOON
  const M = TWO_PI * u
  // 月球轨道（示意放大到 120 px）
  ctx.save()
  ctx.setLineDash([5, 5]); ctx.strokeStyle = 'rgba(140,190,255,0.5)'; ctx.lineWidth = 1.4
  ctx.beginPath(); ctx.arc(cx, cy, R_ORB, 0, Math.PI * 2); ctx.stroke()
  ctx.restore()
  if (started && u > 0) {
    ctx.save()
    ctx.strokeStyle = '#FFB74D'; ctx.lineWidth = 2.6; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.arc(cx, cy, R_ORB, 0, -Math.max(0.001, M), true); ctx.stroke()
    ctx.restore()
  }
  drawEarth(ctx, cx, cy, 16)
  txt(ctx, '地球', cx, cy + 29, { color: '#90CAF9', fs: 8.6, weight: 900, align: 'center' })
  const mx = cx + Math.cos(M) * R_ORB
  const my = cy - Math.sin(M) * R_ORB
  // 半径连线
  ctx.save()
  ctx.strokeStyle = 'rgba(144,202,249,0.65)'; ctx.lineWidth = 1.3; ctx.setLineDash([4, 3])
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(mx, my); ctx.stroke()
  ctx.restore()
  drawKpPlanet(ctx, mx, my, 6.2, '#B0BEC5', '#ECEFF1', { dark: true })
  txt(ctx, '月球', mx, my - 13, { color: '#ECEFF1', fs: 8.2, weight: 900, align: 'center' })
  // 揭晓：k 对比标签
  const nF = t < T3.FORM ? 0 : Math.min(3, Math.floor((t - T3.FORM) / T3.STEP) + 1)
  if (nF >= 1) darkTag(ctx, `k☉ = ${K_SUN.toFixed(3)} AU³/年²`, cx + 52, cy - R_ORB - 12, '#FFD54F', 8.0)
  if (nF >= 2) darkTag(ctx, `k地 = ${K_MOON_TXT} AU³/年²`, cx - 46, cy + R_ORB + 12, '#90CAF9', 8.0)
  if (nF >= 3) pillDark(ctx, cx, G.stageTop + 14, `k☉ / k地 ≈ ${RATIO_TXT} 倍 → k 只由中心天体决定（k = GM/4π²）`, '#AED581', 8.4)
  txt(ctx, '地月系示意：月球轨道半径放大画成 120 px', cx, G.stageBot - 22, { color: '#78909C', fs: 7.8, weight: 700, align: 'center' })
  txt(ctx, '真实：a = 3.844×10⁵ km = 0.002570 AU · T = 27.32 天 = 0.0748 年', cx, G.stageBot - 8, { color: '#78909C', fs: 7.8, weight: 700, align: 'center' })

  /* ----- 右侧读数栏 ----- */
  const px = G.panelX
  const pw = G.panelW
  let y = L.top + 16
  const active = t < T3.GO ? 0 : t < T3.ORBIT ? 1 : t < T3.CONC ? 2 : 3
  y += drawStepsDark(ctx, px, y, pw, '🧭 本步演示', STEP_CANVAS[3], active) + 8
  y += drawClipRowsDark(ctx, px, y, pw, {
    title: '📜 三大定律回顾',
    rows: [
      { title: '① 轨道定律', right: 'r₁ + r₂ = 2a', line: '椭圆轨道，太阳在一个焦点上', done: true, col: '#FFB74D', rcol: '#FFE082' },
      { title: '② 面积定律', right: 'dA/dt = πab/T', line: '等时间扫过相等面积（近快远慢）', done: true, col: '#4DD0E1', rcol: '#B2EBF2' },
      { title: '③ 周期定律', right: 'a³/T² = k', line: 'k 只跟中心天体有关（本步重点）', done: true, col: '#AED581', rcol: '#DCEDC8' },
    ],
  }) + 8
  y += drawClipRowsDark(ctx, px, y, pw, {
    title: '⚖ k 对比（绕谁转，k 就不同）',
    rows: [
      { title: '绕太阳（行星）', right: `k☉ = ${K_SUN.toFixed(3)}`, line: '单位 AU³/年²（水金地火 ≈ 1.000）', done: nF >= 1, col: '#FFD54F', hint: '演示后揭晓' },
      { title: '绕地球（月球）', right: `k地 = ${K_MOON_TXT}`, line: `k☉ / k地 ≈ ${RATIO_TXT} ≈ M日 / M地（33.3 万）`, done: nF >= 2, col: '#90CAF9', hint: '演示后揭晓' },
    ],
  }) + 8
  drawMistakeDark(ctx, px, y, pw, nF >= 3)
}

/* ---------------- 总调度 ---------------- */
function drawScene(ctx, L, step, t) {
  const G = kpGeom(L, { panelW: PW })
  if (step === 0) drawStep0(ctx, L, t)
  else if (step === 1) drawStep1(ctx, L, t)
  else if (step === 2) drawStep2(ctx, L, t)
  else drawStep3(ctx, L, t)
  drawTopBar(ctx, L, G, TOP_TITLE[step], CHIPS[step], RIGHT_TIP)
}

/* ================================================================== */
/* React 组件                                                          */
/* ================================================================== */
export default function KeplerLawsScene() {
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
        const L = keplerLayout(w, h)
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
    '▶ 演示：行星绕椭圆 1 圈，看 r₁ + r₂',
    '▶ 演示：周期 8 等分 → 扫过的 8 块面积',
    '▶ 演示：水金地火同屏，谁跑得快？',
    '▶ 演示：月球绕地球 1 圈 → k 对比',
  ]
  const PRIMARY_RUN = [
    '正在演示：行星绕行中，盯住 r₁ + r₂…',
    '正在演示：8 个等时扇区依次扫出…',
    '正在演示：四颗内行星同比例公转…',
    '正在演示：月球绕地球 1 圈并计时…',
  ]
  const primaryLabel = !s.run ? PRIMARY_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]

  // 侧栏 live 卡（3 项；不提前剧透）
  let liveItems
  if (step === 0) {
    const started = t >= T0.GO
    const st = stateFirst(S0, started ? Math.min(t - T0.GO, RUN_FIRST) : 0)
    liveItems = [
      ['状态', !started ? '待播放' : t < T0.ORBIT ? '行星绕行中…' : '1 圈完成', t >= T0.ORBIT ? COL.green : COL.orange],
      ['r₁ / r₂', started ? `${st.r1.toFixed(3)} / ${st.r2.toFixed(3)} AU` : '—', started ? COL.blue : COL.gray],
      ['r₁ + r₂', started ? `${st.sum.toFixed(3)} AU（= 2a）` : '—', started ? COL.purple : COL.gray],
    ]
  } else if (step === 1) {
    const started = t >= T1.GO
    const st = stateSecond(S1, started ? Math.min(t - T1.GO, RUN_SECOND) : 0)
    liveItems = [
      ['已扫扇区', started ? `${st.done} / ${S1.n} 块` : '待播放', st.done >= S1.n ? COL.green : COL.orange],
      ['刚扫过的面积', st.done > 0 ? `${st.area.toFixed(3)} AU²` : '—', st.done > 0 ? COL.blue : COL.gray],
      ['规律', t >= T1.CONC ? `8 块等面积：${S1.dAdt.toFixed(3)} AU²/年 恒定` : '—', t >= T1.CONC ? COL.purple : COL.gray],
    ]
  } else if (step === 2) {
    const started = t >= T2.GO
    const tYr = yr3(t)
    const nDone = started ? P3.filter(({ pl }) => tYr >= pl.T - 1e-9).length : 0
    liveItems = [
      ['模拟时间', started ? `${tYr.toFixed(2)} 年` : '待播放', started ? COL.blue : COL.gray],
      ['已满 1 圈', `${nDone} / ${P3.length} 颗`, nDone >= P3.length ? COL.green : COL.orange],
      ['规律', t >= T2.CONC ? 'a³/T² = 1.000 恒定：T² ∝ a³' : '—', t >= T2.CONC ? COL.purple : COL.gray],
    ]
  } else {
    const started = t >= T3.GO
    const u = started ? Math.min(t - T3.GO, RUN_MOON) / RUN_MOON : 0
    const nF = t < T3.FORM ? 0 : Math.min(3, Math.floor((t - T3.FORM) / T3.STEP) + 1)
    liveItems = [
      ['已绕行', started ? `${(u * 100).toFixed(0)}%（1 圈 = 27.32 天）` : '待播放', u >= 1 ? COL.green : COL.orange],
      ['k地（月球 a³/T²）', nF >= 2 ? `${K_MOON_TXT} AU³/年²` : '—', nF >= 2 ? COL.blue : COL.gray],
      ['结论', nF >= 3 ? 'k 只由中心天体决定' : '—', nF >= 3 ? COL.purple : COL.gray],
    ]
  }

  const footNote = compact
    ? '口径：① 演示椭圆 a = 1.00 AU、e = 0.60 → r近 0.40 / r远 1.60 AU，r₁ + r₂ = 2.000 AU ② T 8 等分，dA/dt = πab/T = 2.513 AU²/年，v近 59.6 / v远 14.9 km/s ③ 水金地火同比例（1 AU = 100 px），a³/T² = 1.000 ④ 月球 k地 = 3.03×10⁻⁶ vs k☉ = 1.000 AU³/年²'
    : `口径：人教版必修二 7.1《行星的运动》。① 轨道定律：a = 1.00 AU、e = 0.60 教学放大椭圆，b = a√(1−e²) = ${S0.b.toFixed(3)} AU、c = ae = ${S0.c.toFixed(3)} AU、r近 = a(1−e) = ${S0.rPeri.toFixed(2)} AU、r远 = a(1+e) = ${S0.rAph.toFixed(2)} AU，r₁ + r₂ = 2a 恒 = 2.000 AU；② 面积定律：T 8 等分，每份 Δt = 0.125 年，dA/dt = πab/T = ${S1.dAdt.toFixed(3)} AU²/年，v近 = 2πa/T·√((1+e)/(1−e)) = ${kmS(S1.vPeri).toFixed(1)} km/s、v远 = ${kmS(S1.vAph).toFixed(1)} km/s，v近·r近 = v远·r远 = ${VR2.toFixed(1)} km·AU/s；③ 周期定律：水、金、地、火同比例 1 AU = 100 px，1 年 = 2.4 s（火星 1 圈 1.88 年 = ${MOR.toFixed(2)} s），a³/T² = 1.000；④ 地月系：a = 3.844×10⁵ km = 0.00257 AU、T = 27.32 天 = 0.0748 年 → k地 = 3.03×10⁻⁶ AU³/年²，k☉ / k地 ≈ 33 万。真实行星 a、e、T 取 NASA Planetary Fact Sheet；演示为模型时间倍速，读数按真实轨道几何与周期计算。`
  const title = '开普勒三大定律'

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
        <NbKeplerLab key={labKey} />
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
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 15.5 } : null) }}>{compact ? '开普勒三大定律' : '⚙️ 开普勒三大定律（行星运动）'}</div>
                <div style={{ ...styles.panelSub, ...(compact ? { fontSize: 11 } : null) }}>{compact ? '椭圆 · 等时等面积 · a³/T² = k' : '人教版必修二 7.1 行星的运动 · 演示椭圆 a = 1.00 AU · 六行星真实数据'}</div>
              </div>
              <span style={styles.badge}>增强 · 模型定量</span>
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
/* 样式（全幅场景画布 + 加宽侧栏，与 CircularMotionScene 同一套）        */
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