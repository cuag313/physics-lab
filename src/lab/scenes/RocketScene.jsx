import React, { useRef, useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import SceneShell from '../ui/SceneShell'
import RichText from '../ui/RichText'
import NbRocketLab from './NbRocketLab'
import {
  V_ORBIT, VEX_DEFAULT, SCHEMES,
  stagePlan, simulateAscent, idealAt, sampleAt, burstSpeed, burstThrust,
} from './rocketModel'
import {
  RK_PANEL_W, rkLayout, rkGeom, rkRocketGeom,
  drawRocket, drawPad, drawGvDarkSpace, drawGvArrow, drawGvTag, hexA,
  rr, txt, FONT, MONO,
} from './rocketRig'

const COL = {
  blue: '#1565C0', red: '#C62828', orange: '#E65100', green: '#2E7D32', purple: '#6A1B9A',
  ink: '#263238', gray: '#78909C', teal: '#00897B', gold: '#FFD54F',
}
const PW = RK_PANEL_W

/* ================================================================== */
/* 模型数值（唯一来源 rocketModel）                                      */
/* ================================================================== */
const U = VEX_DEFAULT // 3200 m/s
const PLANS = { single: stagePlan('single', U), two: stagePlan('two', U), three: stagePlan('three', U) }
const SINGLE = PLANS.single
const SDV = SINGLE.dvTotal
const BURST_M = 0.2 // 燃气质量 kg
const BURST_U = 1000 // 燃气对地速度 m/s
const BURST_MR = 4.8 // 火箭剩余质量 kg
const BURST_V = burstSpeed(BURST_MR, BURST_M, BURST_U) // 41.67 m/s
const BURST_P = BURST_M * BURST_U // 200 kg·m/s
const THRUST = burstThrust(SINGLE.stages[0].flow, U) // 600 kN
const SIM_TWO = simulateAscent('two', U)

const km2 = (v) => (v / 1000).toFixed(2)

/* ================================================================== */
/* 时间轴                                                              */
/* ================================================================== */
const T0 = { GO: 0.5, BURST: 1.3, MOVE: 2.0, FORMULA: 3.2, VAC: 4.2, CONC: 6.0 }
const DUR0 = 8.4
const T1 = { GO: 0.5, BURN0: 1.0, BURN1: 7.2, RES: 7.4, CONC: 8.0 }
const DUR1 = 9.4
const T2 = { GO: 0.6, S1: 2.4, S2: 4.6, S3: 6.8, U35: 8.4, CONC: 9.0 }
const DUR2 = 10.6
const T3 = { GO: 0.5, RUN0: 1.0, RUN1: 6.4, RES: 7.0, CONC: 8.4 }
const DUR3 = 10.0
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

const clamp01 = (u) => Math.min(1, Math.max(0, u))

/* ================================================================== */
/* 文案（RichText：**加粗** 只给条件/数值/易错词）                       */
/* ================================================================== */
const LESSON = {
  purpose: '知道**反冲**：火箭喷出气体，气体对火箭的反作用使火箭前进（**牛顿第三定律 + 动量守恒**），会写一次反冲的 **0 = Mv − mu**；了解推力 **F = q·u** 与齐奥尔科夫斯基公式 **Δv = u·ln(m₀/m₁)**（拓展）；知道**多级火箭**能提高最终速度的原因（抛掉空壳）；了解理想 Δv 与真实竖直发射的差别（**重力损失、阻力损失**），知道 7.9 km/s 是**水平环绕**速度。',
  principle: '① **反冲**：原来静止的火箭（喷气后剩余质量 M）向下喷出质量 m、对地速度 u 的燃气，由动量守恒（取向上为正）**0 = M·v − m·u** → **v = m·u/M**，方向与喷气方向相反；施力物体是燃气，**真空中照样能飞**。\n② **推力**：设每秒喷出燃气 q（kg/s）、喷气速度 u（m/s，相对火箭），则 **F = q·u**。单级：q = 15000 kg / 80 s = 187.5 kg/s，u = 3.2 km/s → F = **600 kN**。\n③ **齐奥尔科夫斯基公式**（自由空间、无外力、u 恒定）：把燃烧分成无数小份累加，质量从 m₀ 降到 m₁ 时 **Δv = u·ln(m₀/m₁)**。质量比 6 → ln6 = 1.792，只得到 **1.792 倍**的 u（不是 6 倍）。\n④ **多级火箭**：**Δv = Σ uᵢ·ln(m₀ᵢ/m₁ᵢ)**；每一级烧完把空壳抛掉（干重不再参与后面的加速），下一级要加速的质量变小 → 同样 u 下总 Δv 更大。\n⑤ **真实竖直发射**：dv/dt = F/m − g(h) − ½ρ(h)·C_D·A·v²/m，g(h) = GM/(R+h)²；**v_burn = Δv_ideal − 重力损失 − 阻力损失**。理想 Δv ≥ 7.9 km/s 只是入轨的**必要条件**，7.9 km/s 是**水平**环绕速度。',
  apparatus: '① 真空反冲：火箭（剩余 4.8 kg）+ 一次喷出燃气（0.20 kg，u = 1000 m/s）+ F / F′ 箭头 + 真空标记\n② 单级火箭燃烧：箭体（燃料 15.0 t、干重 3.0 t）+ 火焰 + 质量条 + v–t 曲线（v = u·ln(m₀/m(t))）\n③ 多级对比：单级 / 两级 / 三级 × 同一 **u = 3.2 km/s** 的 Δv 条 + **7.9 km/s** 入轨虚线\n④ 真实竖直发射：两级火箭（12.0/2.5 t + 6.0/1.2 t）+ v–t 曲线（理想 vs 实际）+ 损失阴影 + 7.9 参考线\n⑤ 数值口径：GM = 3.986×10¹⁴ m³/s²，R = 6.371×10⁶ m，ρ₀ = 1.225 kg/m³，H = 8500 m，C_D = 0.35，A = 1.13 m²；1D 竖直积分 dt = 0.01 s；画面为示意并已在画布标注。',
}

const STEPS = [
  { short: '① 反冲' },
  { short: '② 火箭公式' },
  { short: '③ 多级火箭' },
  { short: '④ 真实发射' },
]
const TOP_TITLE = [
  '① 反冲：静止火箭向下喷气，箭体向上飞（真空中也能飞）',
  '② 齐奥尔科夫斯基公式：Δv = u·ln(m₀/m₁)',
  '③ 多级火箭：抛掉空壳，同样的 u 飞得更快',
  '④ 真实竖直发射：重力损失 + 阻力损失',
]
const CHIPS = [
  ['动量守恒 0 = Mv − mu', `v = mu/M = ${BURST_V.toFixed(1)} m/s`, '真空也能飞', 'F = F′'],
  ['F = q·u = 600 kN', 'Δv = u·ln(m₀/m₁)', '18.0 t → 3.0 t', `${km2(SDV)} km/s < 7.9`],
  ['同为 u = 3.2 km/s', `单级 ${km2(PLANS.single.dvTotal)} ✗`, `两级 ${km2(PLANS.two.dvTotal)} ✓`, `三级 ${km2(PLANS.three.dvTotal)} ✓`],
  [`理想 Δv ${km2(SIM_TWO.dvIdeal)} km/s`, `竖直末速 ${km2(SIM_TWO.vBurn)} km/s`, `重力损失 ${km2(SIM_TWO.gravityLoss)}`, '7.9 是环绕速度'],
]
const RIGHT_TIP = '人教必修二 · 反冲与火箭（含拓展）'

const STEP_CANVAS = [
  [
    '静止：火箭（含燃料）总质量 5.0 kg = 箭体 4.8 kg + 燃气 0.20 kg',
    '喷气：燃气以 u = 1000 m/s 向下喷出（动量 m·u = 200 kg·m/s）',
    '动量守恒 0 = M·v − m·u → v = m·u/M',
    `v = 0.20×1000/4.8 = ${BURST_V.toFixed(1)} m/s ↑；真空也能飞`,
  ],
  [
    `单级：u = 3.2 km/s，燃料 15.0 t、干重 3.0 t（烧 80 s）`,
    `推力 F = q·u = 187.5 kg/s × 3200 m/s = ${(THRUST / 1000).toFixed(0)} kN`,
    '质量 m(t) 从 18.0 t 线性降到 3.0 t，v(t) 按对数上翘',
    `Δv = u·ln(m₀/m₁) = 3.2×ln6 = ${km2(SDV)} km/s（< 7.9）`,
  ],
  [
    '控制变量：三种方案都用同一喷气速度 u = 3.2 km/s',
    `单级：Δv = ${km2(PLANS.single.dvTotal)} km/s < 7.9 → 入不了轨 ✗`,
    `多级：逐级抛掉空壳，ln 比值累加 → ${km2(PLANS.two.dvTotal)} / ${km2(PLANS.three.dvTotal)} ✓`,
    '单级把 u 提到 3.5 km/s：Δv = 3.5×ln6 = 6.27 km/s 仍 < 7.9 ✗',
  ],
  [
    '两级火箭 u = 3.2 km/s 竖直发射（含重力 g(h) 与空气阻力）',
    `理想 Δv = ${km2(SIM_TWO.dvIdeal)} km/s（无外力，齐奥尔科夫斯基）`,
    `重力损失 ${km2(SIM_TWO.gravityLoss)} + 阻力损失 ${km2(SIM_TWO.dragLoss)} → 竖直末速 ${km2(SIM_TWO.vBurn)}`,
    `${km2(SIM_TWO.vBurn)} < 7.9：7.9 是水平环绕速度 → 实际须斜向入轨`,
  ],
]

const STEP_GUIDE = [
  [
    '看左侧：**真空中的静止火箭**（含燃料 5.0 kg = 箭体 4.8 kg + 燃气 0.20 kg），没有空气。',
    '点「▶ 演示」：火箭向下喷出 **0.20 kg 燃气**（对地速度 **u = 1000 m/s**），同时箭体向上反冲。',
    '抓住受力：燃气对火箭的力 F 向上、火箭对燃气的力 F′ 向下 —— **等大、反向、同时**（牛顿第三定律）。',
    '用动量守恒：**0 = M·v − m·u** → v = m·u/M = 0.20×1000/4.8 = **41.7 m/s**。',
  ],
  [
    '左侧是单级火箭（燃料 15.0 t、干重 3.0 t）在理想无外力环境中燃烧（80 s 压缩到约 6 s 演示）。',
    `推力 F = q·u = (15000 kg / 80 s)×3200 m/s = **${(THRUST / 1000).toFixed(0)} kN**，燃料烧完前恒定。`,
    '看右侧 v–t 曲线：质量比 m₀/m₁ = 18.0/3.0 = 6，速度却不是 6 倍 —— 是 **ln6 = 1.792 倍**。',
    `得齐奥尔科夫斯基公式：**Δv = u·ln(m₀/m₁) = 3.2×1.792 = ${km2(SDV)} km/s**。`,
  ],
  [
    '三种方案都用 **u = 3.2 km/s**（只改级数与质量分配，控制变量）。',
    `看三条 Δv 条依次涨到 7.9 km/s 入轨线：单级 **${km2(PLANS.single.dvTotal)} ✗** → 两级 **${km2(PLANS.two.dvTotal)} ✓** → 三级 **${km2(PLANS.three.dvTotal)} ✓**。`,
    '原因：多级把烧完的**空壳抛掉**，上面级不必再加速这些“死重”，每级的 ln 比值逐级累加。',
    '想靠单级硬闯：把 u 提到 3.5 km/s 也只有 **6.27 km/s < 7.9** —— 单级火箭入不了轨。',
  ],
  [
    `两级火箭 u = 3.2 km/s 从地面竖直发射：公式给理想 **Δv = ${km2(SIM_TWO.dvIdeal)} km/s**（无重力、无阻力）。`,
    `加上真实的重力 g(h) 和空气阻力后积分：末级关机 t = ${SIM_TWO.tBurn.toFixed(0)} s，竖直末速只有 **${km2(SIM_TWO.vBurn)} km/s**。`,
    `差值去哪了？**重力损失 ${km2(SIM_TWO.gravityLoss)} + 阻力损失 ${km2(SIM_TWO.dragLoss)} = ${km2(SIM_TWO.gravityLoss + SIM_TWO.dragLoss)} km/s**（${km2(SIM_TWO.dvIdeal)} − ${km2(SIM_TWO.gravityLoss + SIM_TWO.dragLoss)} = ${km2(SIM_TWO.vBurn)} ✓）。`,
    '7.9 km/s 是第一宇宙速度 = **水平**环绕速度：竖直末速再大也不是轨道 → 真实发射要程序转弯、斜向入轨。',
  ],
]

const STEP_NOTES = [
  [
    '反冲的施力物体是**喷出的燃气**，不是空气；真空中（无空气）照样有推力，推力大小只由 q 和 u 决定。',
    '列动量守恒前先定正方向（取向上为正）：燃气动量 −m·u、火箭动量 +M·v，总动量为 0。',
    '这里 M 是**喷气后火箭的剩余质量** 4.8 kg，不是喷气前的总质量 5.0 kg（0.20 + 4.8 = 5.0）。',
  ],
  [
    '齐奥尔科夫斯基公式的适用条件：**无外力**（自由空间或忽略重力、阻力）、喷气速度 u 相对火箭恒定。',
    'Δv 与 u 成**正比**，与质量比 m₀/m₁ 成**对数**关系：质量比从 6 增大到 36，Δv 也只从 1.79u 变为 3.58u。',
    'm₁ 是烧完后的质量（含干重 3.0 t），不是 0 —— 燃料烧完，贮箱和发动机还在。',
  ],
  [
    '多级火箭的 Δv 逐级累加：Δv = Σ uᵢ·ln(m₀ᵢ/m₁ᵢ)；上一级干重抛掉后，下一级的 m₀ 立刻变小。',
    '同为 u = 3.2 km/s：两级 8.31 比单级 5.73 多出 2.58 km/s，靠的是抛掉 2.5 t 空壳后再烧 6.0 t 燃料。',
    '“级数越多越好”不对：每多一级就多一套发动机与贮箱（干重），级数要与质量分配一起优化。',
  ],
  [
    '理想 Δv ≥ 7.9 km/s 只是入轨的**必要条件**：还要扣除重力损失、阻力损失，并把速度方向转到水平。',
    `竖直上升时重力损失 ≈ g·t_burn（${SIM_TWO.tBurn.toFixed(0)} s × ≈9.7 m/s² ≈ ${km2(SIM_TWO.gravityLoss)} km/s）—— 所以要**大推力、短时间**烧完。`,
    '真实火箭在几十 km 高开始程序转弯，在大气层外加速到 7.9 km/s 的水平速度；本演示只做 1D 竖直，画面已标注。',
    '7.9 km/s（第一宇宙速度）是**贴着地面**的环绕速度；同步轨道约 3.07 km/s（轨道越高越慢）—— 别把“入轨线”当成任意高度的环绕速度。',
  ],
]

const CONCLUSION = [
  `反冲：火箭喷出燃气，**燃气同时给火箭一个反方向的力**（牛顿第三定律）。真空中没有空气也能飞 —— 靠的是喷出的燃气。取向上为正：**0 = M·v − m·u** → **v = m·u/M = 0.20×1000/4.8 = ${BURST_V.toFixed(1)} m/s**。`,
  `推力 **F = q·u**（质量流量 × 喷气速度）；单级 m₀ = 18.0 t、m₁ = 3.0 t、u = 3.2 km/s：**Δv = u·ln(m₀/m₁) = 3.2×ln6 = ${km2(SDV)} km/s < 7.9 km/s**。质量比 6 倍只换来 ln6 ≈ 1.79 倍的速度增长。`,
  `同样的 u = 3.2 km/s：**单级 ${km2(PLANS.single.dvTotal)} ✗ / 两级 ${km2(PLANS.two.dvTotal)} ✓ / 三级 ${km2(PLANS.three.dvTotal)} ✓** km/s —— 多级火箭把烧完的空壳抛掉，上面级不必再加速“死重”，所以能达到第一宇宙速度。单级即使 u = 3.5 km/s 也只有 6.27 km/s。`,
  `真实竖直发射（两级、u = 3.2 km/s）：**理想 Δv ${km2(SIM_TWO.dvIdeal)} km/s → 重力损失 ${km2(SIM_TWO.gravityLoss)} + 阻力损失 ${km2(SIM_TWO.dragLoss)} → 关机竖直末速 ${km2(SIM_TWO.vBurn)} km/s**（t = ${SIM_TWO.tBurn.toFixed(0)} s、h = ${(SIM_TWO.hBurn / 1000).toFixed(0)} km），滑行最高 ${Math.round(SIM_TWO.hMax / 1000)} km。理想 Δv ≥ 7.9 km/s 只是必要条件；实际发射要斜向入轨，把速度变成**水平的 7.9 km/s 环绕速度**。`,
]

const HANDS_ON = {
  goal: '自己动手：三个方案 ① 单级火箭 ② 两级火箭 ③ 三级火箭，每个方案按顺序点装 4 件（发动机 → 贮箱 → 箭体 → 卫星）→ 调喷气速度 u（2.8 / 3.2 / 3.5 km/s，全级统一）→ 「▶ 点火升空」→ 读 4 张卡 → 「📌 记录数据」（同参数只记 1 次）；达标：① 单级 ≥ 1 组（都达不到 7.9）② 两级 ≥ 1 组 Δv ≥ 7.9 ③ 三级 ≥ 1 组 Δv ≥ 7.9 ④ 达标 ≥ 3 组且未达标 ≥ 1 组 → 「✓ 得出结论」。',
  apparatus: [
    '方案 ① 单级：发动机 → 推进剂贮箱（15.0 t）→ 箭体外壳（3.0 t）→ 卫星载荷（燃烧 80 s）',
    '方案 ② 两级：一级发动机 → 一级贮箱（12.0 t）→ 二级箭体（6.0 t + 1.2 t）→ 卫星载荷',
    '方案 ③ 三级：一级发动机 → 一级贮箱（8.0 t）→ 二三级箭体（5.0+1.5 / 3.0+0.8 t）→ 卫星载荷',
    '读数卡（与画布同源）：理想 Δv / 竖直末速 / 最大高度 / 重力+阻力损失',
    '口径：Δv = u·Σln(m₀ᵢ/m₁ᵢ)；1D 竖直上升（g(h) = GM/(R+h)²、ρ = ρ₀e^(−h/H)、C_D = 0.35、A = 1.13 m²、dt = 0.01 s）；画面加速 ×10，滑行段时间压缩',
  ],
  steps: [
    '选方案（① 单级 / ② 两级 / ③ 三级）→ 按顺序点装 4 件（点错会提示「先装…」），也可以点橙色按钮一件一件装。',
    '调喷气速度 u：2.8 / 3.2 / 3.5 km/s（全级统一，默认 3.2）。',
    '点「▶ 点火升空」（可 ⏸ 暂停 / ▶ 继续 / ↺ 回起点）：观察火焰、级间分离与高度标尺，看顶部 Δv 阶梯逐级累加、7.9 km/s 入轨线。',
    '读 4 张读数卡 → 末级关机后点「📌 记录数据」（同参数只记 1 次）；把三方案都测一遍，并留至少 1 组未达标对照。',
    '达标闸门：单级 ≥1 组 + 两级 ≥1 组 Δv ≥ 7.9 + 三级 ≥1 组 Δv ≥ 7.9 + 达标 ≥3 组且未达标 ≥1 组 → 点「✓ 得出结论」。',
  ],
  note: `口径：反冲 v = m·u/M；推力 F = q·u；齐奥尔科夫斯基 Δv = u·ln(m₀/m₁)，多级 Δv = Σuᵢ·ln(m₀ᵢ/m₁ᵢ)（第 i 级 m₀ᵢ 含所有上面级 + 本级燃料与干重，m₁ᵢ = m₀ᵢ − 本级燃料，抛壳后 m₀ᵢ₊₁ = m₁ᵢ − 本级干重）。三方案质量（燃料 t / 干重 t / 燃烧 s）：单级 15.0/3.0/80；两级 12.0+6.0 / 2.5+1.2 / 50+40；三级 8.0+5.0+3.0 / 2.0+1.5+0.8 / 35+30+25。统一 u = 3.2 km/s 时理想 Δv = 单级 ${km2(PLANS.single.dvTotal)}、两级 ${km2(PLANS.two.dvTotal)}、三级 ${km2(PLANS.three.dvTotal)} km/s；u = 2.8 时单级 5.02 / 两级 7.27 / 三级 7.63；u = 3.5 时单级 6.27 / 两级 9.09 / 三级 9.53 km/s。1D 竖直上升：GM = 3.986×10¹⁴ m³/s²、R = 6.371×10⁶ m、ρ₀ = 1.225 kg/m³、H = 8500 m、C_D = 0.35、A = 1.13 m²、dt = 0.01 s，末级关机后不抛壳、滑行到 v = 0；两级 3.2 → 末速 ${km2(SIM_TWO.vBurn)} km/s（重力损失 ${km2(SIM_TWO.gravityLoss)} + 阻力损失 ${km2(SIM_TWO.dragLoss)} = ${km2(SIM_TWO.gravityLoss + SIM_TWO.dragLoss)}，${km2(SIM_TWO.dvIdeal)} − ${km2(SIM_TWO.gravityLoss + SIM_TWO.dragLoss)} = ${km2(SIM_TWO.vBurn)} ✓），最高 ${Math.round(SIM_TWO.hMax / 1000)} km。7.9 km/s 为第一宇宙速度（水平环绕速度），作为理想入轨门槛参考线；画面为示意、已标注。`,
}

/* ================================================================== */
/* 画布辅助（暗场卡片，与 CosmicVelocityScene 同一套）                    */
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

function pillDark(ctx, x, y, text, color, fs = 8.6, maxW = 0) {
  ctx.save(); ctx.font = `800 ${fs}px ${FONT}`
  let tw = ctx.measureText(text).width + 20
  let f = fs
  if (maxW && tw > maxW) {
    f = Math.max(6.6, (fs * (maxW - 20)) / (tw - 20))
    ctx.font = `800 ${f}px ${FONT}`
    tw = ctx.measureText(text).width + 20
  }
  ctx.restore()
  rr(ctx, x - tw / 2, y - 11, tw, 22, 11)
  ctx.fillStyle = 'rgba(10,18,32,0.88)'; ctx.fill()
  ctx.strokeStyle = hexA(color, 0.55); ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, text, x, y + 0.5, { color, fs: f, weight: 800, align: 'center' })
}

function fitFs(ctx, text, fs, maxW, font = FONT) {
  ctx.save(); ctx.font = `800 ${fs}px ${font}`
  const tw = ctx.measureText(text).width
  ctx.restore()
  return tw > maxW ? Math.max(6.2, (fs * maxW) / tw) : fs
}

function drawStepsDark(ctx, x, y, w, title, lines, activeIdx) {
  const lh = 12.8
  const h = 16 + lines.length * lh + 6
  darkPanel(ctx, x, y, w, h)
  txt(ctx, title, x + 12, y + 15, { color: '#FFD54F', fs: 9.6, weight: 900 })
  const maxW = w - 24
  lines.forEach((ln, i) => {
    const on = i === activeIdx
    const fs = fitFs(ctx, ln, 8.4, maxW)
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
  txt(ctx, title, x + 11, y + 14, { color: live ? '#C8E6C9' : '#90A4AE', fs: 9.8, weight: 900 })
  if (!live) {
    txt(ctx, hint, x + w / 2, y + h / 2 + 9, { color: '#607D8B', fs: 8.4, weight: 700, align: 'center' })
    return h
  }
  const maxW = w - 22
  lines.forEach((ln, i) => {
    const fs = fitFs(ctx, ln, 8.6, maxW, MONO)
    txt(ctx, ln, x + 11, y + 26 + i * lh, { color: i === lines.length - 1 ? '#C8E6C9' : '#A5D6A7', fs, weight: 800, font: MONO })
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
    if (r.done) {
      const fs = fitFs(ctx, r.right, 8.0, w * 0.52, FONT)
      txt(ctx, r.right, x + w - 12, yy + 9.5, { color: r.rcol || '#FFE082', fs, weight: 900, align: 'right', font: FONT })
    } else {
      txt(ctx, '待揭晓', x + w - 12, yy + 9.5, { color: '#607D8B', fs: 8.0, weight: 900, align: 'right', font: MONO })
    }
    const line = r.done ? r.line : r.hint
    const lfs = fitFs(ctx, line, r.done ? 7.8 : 7.8, w - 30, r.done ? MONO : FONT)
    txt(ctx, line, x + 19, yy + (rowH > 32 ? 22.5 : 21), { color: r.done ? '#CFD8DC' : '#607D8B', fs: lfs, weight: r.done ? 800 : 700, font: r.done ? MONO : FONT })
  })
  return h
}

function drawNoteDark(ctx, x, y, w, title, lines) {
  const lh = 12.6
  const h = 20 + lines.length * lh + 8
  darkPanel(ctx, x, y, w, h)
  txt(ctx, title, x + 11, y + 14, { color: '#FFD54F', fs: 9.6, weight: 900 })
  lines.forEach((ln, i) => {
    const fs = fitFs(ctx, ln, 8.3, w - 22)
    txt(ctx, ln, x + 11, y + 27 + i * lh, { color: '#CFD8DC', fs, weight: 700 })
  })
  return h
}

function drawMistakeDark(ctx, x, y, w, lit, rows, title = '⚠️ 易错辨析（划掉的是错误说法）') {
  const rowH = 24
  const h = 20 + 2 * rowH + 4
  darkPanel(ctx, x, y, w, h)
  txt(ctx, title, x + 11, y + 14, { color: '#ECEFF1', fs: 9.6, weight: 900 })
  rows.forEach((s, i) => {
    const col = i % 2
    const row = Math.floor(i / 2)
    const pw2 = (w - 14) / 2 - 3
    const px2 = x + 7 + col * ((w - 14) / 2)
    const py = y + 21 + row * rowH
    rr(ctx, px2, py, pw2, rowH - 4, 7)
    ctx.fillStyle = lit ? 'rgba(255,235,238,0.14)' : 'rgba(255,255,255,0.04)'; ctx.fill()
    ctx.strokeStyle = lit ? 'rgba(239,154,154,0.55)' : 'rgba(255,255,255,0.08)'; ctx.lineWidth = 0.9; ctx.stroke()
    txt(ctx, s[0], px2 + 6, py + (rowH - 4) / 2, { color: lit ? '#FFCDD2' : '#607D8B', fs: 7.8, weight: 900 })
    txt(ctx, s[1], px2 + pw2 - 5, py + (rowH - 4) / 2, { color: lit ? '#EF9A9A' : '#607D8B', fs: 7.0, weight: 800, align: 'right' })
  })
  return h
}

/** 单个 v–t 坐标框（暗场）：返回 px/py/pw/ph（绘图区像素） */
function vtFrame(ctx, x, y, w, h, { tMax, vMax, title, tTicks, vTicks, target = 0, targetLabel = '7.9', yUnit = 'v / km/s' }) {
  darkPanel(ctx, x, y, w, h)
  txt(ctx, title, x + 10, y + 12, { color: '#ECEFF1', fs: 8.6, weight: 900 })
  const px = x + 30
  const py = y + 22
  const pw = w - 42
  const ph = h - 42
  txt(ctx, yUnit, x + 6, y + 26, { color: '#90A4AE', fs: 6.8, weight: 700 })
  txt(ctx, 't / s', px + pw, py + ph + 13, { color: '#90A4AE', fs: 6.8, weight: 700, align: 'right' })
  // 网格 + 刻度
  ctx.save()
  ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 0.7
  vTicks.forEach((v) => {
    const yy = py + ph * (1 - v / vMax)
    ctx.beginPath(); ctx.moveTo(px, yy); ctx.lineTo(px + pw, yy); ctx.stroke()
    txt(ctx, (v / 1000).toFixed(0), px - 5, yy, { color: '#78909C', fs: 6.6, weight: 700, font: MONO, align: 'right' })
  })
  tTicks.forEach((tv) => {
    const xx = px + pw * (tv / tMax)
    ctx.beginPath(); ctx.moveTo(xx, py); ctx.lineTo(xx, py + ph); ctx.stroke()
    txt(ctx, `${tv}`, xx, py + ph + 13, { color: '#78909C', fs: 6.6, weight: 700, font: MONO, align: 'center' })
  })
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1
  ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py + ph); ctx.lineTo(px + pw, py + ph); ctx.stroke()
  if (target > 0) {
    const ty = py + ph * (1 - target / vMax)
    ctx.strokeStyle = '#FF8A80'; ctx.lineWidth = 1.3; ctx.setLineDash([4, 3])
    ctx.beginPath(); ctx.moveTo(px, ty); ctx.lineTo(px + pw, ty); ctx.stroke()
    ctx.setLineDash([])
    txt(ctx, targetLabel, px + 3, ty - 6, { color: '#FF8A80', fs: 6.8, weight: 900, align: 'left' })
  }
  ctx.restore()
  return {
    px, py, pw, ph,
    X: (tv) => px + pw * (tv / tMax),
    Y: (v) => py + ph * (1 - v / vMax),
  }
}

/* ================================================================== */
/* 第 ① 步：反冲                                                        */
/* ================================================================== */
function drawStep0(ctx, L, t) {
  const G = rkGeom(L, { panelW: PW })
  drawGvDarkSpace(ctx, L)
  const cx = G.cx
  const n = t < T0.GO ? 0 : t < T0.BURST ? 1 : t < T0.MOVE ? 2 : t < T0.FORMULA ? 3 : t < T0.VAC ? 4 : t < T0.CONC ? 5 : 6
  const rcx = cx - 26
  const scale = 1.22
  const rg = rkRocketGeom('single')
  const rH = rg.totalH * scale
  const baseY0 = G.stageBot - 40
  // 火箭上升：喷气后从 baseY0 缓缓上升 96 px
  const riseU = clamp01((t - T0.BURST) / (DUR0 - T0.BURST - 0.3))
  const baseY = baseY0 - 96 * riseU

  if (n >= 1 && t >= T0.BURST) {
    // 喷气口导流槽辉光
    ctx.save()
    const glow = ctx.createRadialGradient(rcx, baseY0 + 4, 2, rcx, baseY0 + 4, 46)
    glow.addColorStop(0, 'rgba(255,183,77,0.55)'); glow.addColorStop(1, 'rgba(255,110,64,0)')
    ctx.fillStyle = glow
    ctx.beginPath(); ctx.arc(rcx, baseY0 + 4, 46, 0, Math.PI * 2); ctx.fill()
    ctx.restore()
  }

  drawRocket(ctx, rcx, baseY, { scheme: 'single', flame: 0, scale, clock: t, stageLabels: false })

  // 一次喷出的燃气团（向下）
  const gasAge = t - T0.BURST
  let gy = baseY0 + 8
  if (gasAge >= 0 && gasAge < 1.9) {
    const a = Math.max(0, 1 - gasAge / 1.9)
    gy = baseY0 + 8 + 120 * Math.pow(gasAge, 0.82)
    const gr = 10 + 28 * gasAge
    ctx.save()
    ctx.globalAlpha = a
    const gg = ctx.createRadialGradient(rcx, gy, 2, rcx, gy, gr)
    gg.addColorStop(0, 'rgba(255,213,79,0.80)'); gg.addColorStop(0.55, 'rgba(255,138,61,0.45)'); gg.addColorStop(1, 'rgba(255,87,34,0)')
    ctx.fillStyle = gg
    ctx.beginPath(); ctx.ellipse(rcx, gy + gr * 0.15, gr, gr * 1.12, 0, 0, Math.PI * 2); ctx.fill()
    for (let k = 0; k < 14; k += 1) {
      const ang = (k % 2 ? 1 : -1) * (0.08 + 0.42 * (((k * 37) % 11) / 11))
      const sp = 110 + 80 * (((k * 13) % 7) / 7)
      const px2 = rcx + Math.sin(ang) * sp * gasAge
      const py2 = baseY0 + 6 + Math.cos(ang) * sp * gasAge * (1 - 0.2 * gasAge)
      ctx.fillStyle = 'rgba(255,204,102,0.9)'
      ctx.beginPath(); ctx.arc(px2, py2, 1.6 + ((k * 5) % 3) * 0.5, 0, Math.PI * 2); ctx.fill()
    }
    ctx.restore()
  }

  // 受力箭头：F（燃气对火箭，向上）与 F′（火箭对燃气，向下）
  if (n >= 1) {
    const midY = baseY - rH * 0.52
    drawGvArrow(ctx, rcx - 36, midY + 16, rcx - 36, midY - 34, '#81C784', 2.6, 9)
    drawGvTag(ctx, 'F：燃气对火箭', rcx - 36, midY - 48, '#81C784', { fs: 7.4, dark: true })
    if (gasAge >= 0 && gasAge < 1.9) {
      drawGvArrow(ctx, rcx + 34, gy - 8, rcx + 34, gy + 34, '#FFB74D', 2.6, 9)
      drawGvTag(ctx, 'F′：火箭对燃气', rcx + 78, gy + 30, '#FFB74D', { fs: 7.4, dark: true })
    }
  }
  // 速度标注
  if (n >= 3) {
    const midY = baseY - rH * 0.74
    drawGvArrow(ctx, rcx, midY + 22, rcx, midY - 16, '#4DD0E1', 2.2, 7)
    drawGvTag(ctx, `v = ${BURST_V.toFixed(1)} m/s`, rcx + 46, midY, '#4DD0E1', { fs: 7.6, dark: true })
  }

  /* ----- 顶部药丸 ----- */
  const maxW = G.stageW - 6
  if (n >= 1) pillDark(ctx, cx, G.stageTop + 22, `静止（总质量 5.0 kg）→ 向下喷出 m = 0.20 kg 燃气，u = 1000 m/s`, '#4DD0E1', 8.6, maxW)
  if (n >= 3) pillDark(ctx, cx, G.stageTop + 46, `动量守恒（取向上为正）：0 = M·v − m·u → v = m·u/M = ${BURST_V.toFixed(1)} m/s`, '#FFD54F', 8.6, maxW)
  if (n >= 4) pillDark(ctx, cx, G.stageTop + 70, '真空 · 没有空气：推力来自喷出的燃气（不是“推空气”）→ 照样能飞 ✓', '#81C784', 8.6, maxW)
  if (n >= 5) pillDark(ctx, cx, G.stageTop + 94, `F 与 F′ 等大反向（牛顿第三定律）；燃气动量 m·u = 火箭动量 M·v = ${BURST_P.toFixed(0)} kg·m/s`, '#CE93D8', 8.6, maxW)
  // 底部标签
  txt(ctx, n === 0 ? '静止：火箭（含燃料）5.0 kg，无空气、无地面 —— 点「▶ 演示」' : n < 3 ? '喷气 → 反冲：燃气向下，箭体向上' : `箭体 4.8 kg 获得 v = ${BURST_V.toFixed(1)} m/s（向上）`, cx, G.stageBot - 12, { color: '#90A4AE', fs: 8.2, weight: 800, align: 'center' })

  /* ----- 右侧读数栏 ----- */
  const px = G.panelX
  const pw = G.panelW
  let y = L.top + 16
  y += drawStepsDark(ctx, px, y, pw, '🧭 本步演示', STEP_CANVAS[0], n >= 4 ? 3 : n >= 3 ? 2 : n >= 1 ? 1 : 0) + 8
  y += drawLiveFormulaDark(ctx, px, y, pw, '0 = M·v − m·u（动量守恒）', n >= 3, [
    'M·v = m·u',
    'v = m·u / M',
    `= 0.20×1000 / 4.8 = ${BURST_V.toFixed(1)} m/s`,
  ], '点「▶ 演示」：静止火箭向下喷气') + 8
  y += drawClipRowsDark(ctx, px, y, pw, {
    title: '📐 反冲读数（一次喷气）',
    rows: [
      { title: '燃气质量 m', right: '0.20 kg', line: '向下喷出：对地速度 u = 1000 m/s', done: n >= 2, col: '#FFB74D', hint: '演示后揭晓 m' },
      { title: '燃气动量 m·u', right: `${BURST_P.toFixed(0)} kg·m/s`, line: '方向向下（取向上为正则为负）', done: n >= 2, col: '#4DD0E1', hint: '演示后揭晓 m·u' },
      { title: '火箭速度 v', right: `${BURST_V.toFixed(1)} m/s`, line: `v = m·u/M = 200 / 4.8 = ${BURST_V.toFixed(2)} m/s，方向向上`, done: n >= 3, col: '#81C784', hint: '演示后揭晓 v' },
    ],
  }) + 8
  drawNoteDark(ctx, px, y, pw, '💡 想一想：真空中没有空气，火箭推什么？', [
    '火箭向下喷出燃气，燃气同时给火箭一个向上的反作用力；',
    '施力物体是“燃气”，不是空气 —— 所以真空里照样能飞。',
    '喷气前总动量为 0；喷气后 0 = M·v − m·u（取向上为正），',
    'v 与 u 方向相反，大小与喷出质量 m 成正比、与 M 成反比。',
  ])
}

/* ================================================================== */
/* 第 ② 步：齐奥尔科夫斯基公式                                          */
/* ================================================================== */
function drawStep1(ctx, L, t) {
  const G = rkGeom(L, { panelW: PW })
  drawGvDarkSpace(ctx, L)
  const cx = G.cx
  const n = t < T1.GO ? 0 : t < T1.BURN0 ? 1 : t < T1.BURN1 ? 2 : t < T1.RES ? 3 : t < T1.CONC ? 4 : 5
  const burnU = clamp01((t - T1.BURN0) / (T1.BURN1 - T1.BURN0))
  const st = SINGLE.stages[0]
  const M0 = st.m0
  const M1 = st.m1
  const mNow = burnU >= 1 ? M1 : M0 - st.fuel * burnU
  const tSim = 80 * burnU
  const vNow = burnU > 0 ? U * Math.log(M0 / mNow) : 0

  const scale = 1.12
  const rcx = G.x0 + 58
  const baseY = G.stageBot - 40
  const rg = rkRocketGeom('single')
  const rH = rg.totalH * scale
  // 发射台基座
  drawPad(ctx, rcx, baseY + 2, { dark: true, width: 300, groundH: 20 })

  // 尾部晃动（点火时微振）
  const shake = n >= 1 && burnU < 1 ? Math.sin(t * 46) * 0.6 : 0
  drawRocket(ctx, rcx + shake, baseY, { scheme: 'single', flame: n >= 1 && burnU < 1 ? 1 : 0, scale, clock: t, stageLabels: false })

  // 推力箭头
  if (n >= 1) {
    const ay = baseY - rH * 0.55
    drawGvArrow(ctx, rcx - 34, ay + 20, rcx - 34, ay - 32, '#81C784', 2.4, 8)
    drawGvTag(ctx, `F = ${(THRUST / 1000).toFixed(0)} kN（q·u）`, rcx - 34, ay - 46, '#81C784', { fs: 7.2, dark: true })
  }

  // 质量条（竖直油量表）
  const gx = G.x0 + 92
  const gh = Math.min(140, rH * 0.72)
  const gy0 = baseY - rH * 0.55 - gh * 0.5
  ctx.save()
  rr(ctx, gx, gy0, 16, gh, 5)
  ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1; ctx.stroke()
  const frac = mNow / M0
  const fillH = Math.max(1, (gh - 4) * frac)
  const fg = ctx.createLinearGradient(0, gy0 + gh - 2 - fillH, 0, gy0 + gh - 2)
  fg.addColorStop(0, '#FFB74D'); fg.addColorStop(1, '#E65100')
  ctx.fillStyle = fg
  rr(ctx, gx + 2, gy0 + gh - 2 - fillH, 12, fillH, 4); ctx.fill()
  ctx.restore()
  txt(ctx, 'm', gx + 8, gy0 - 9, { color: '#FFB74D', fs: 7.6, weight: 900, align: 'center', font: MONO })
  txt(ctx, `${(mNow / 1000).toFixed(1)} t`, gx + 8, gy0 + gh + 13, { color: '#FFE082', fs: 7.8, weight: 800, align: 'center', font: MONO })

  // v–t 曲线
  const fx = G.x0 + 120
  const fw = G.stageRight - fx - 2
  const fy = G.stageTop + 118
  const fh = G.stageBot - 44 - fy
  const plot = vtFrame(ctx, fx, fy, fw, fh, {
    tMax: 80, vMax: 9000, title: '单级火箭 v–t（理想：无重力、无阻力）',
    tTicks: [0, 20, 40, 60, 80], vTicks: [0, 2000, 4000, 6000, 8000], target: V_ORBIT, targetLabel: '7.9 入轨线',
  })
  if (burnU > 0.002) {
    ctx.save()
    ctx.strokeStyle = '#FFD54F'; ctx.lineWidth = 2.4; ctx.lineJoin = 'round'; ctx.lineCap = 'round'
    ctx.beginPath()
    const NP = 64
    for (let i = 0; i <= NP; i += 1) {
      const tv = (tSim * i) / NP
      const mm = Math.max(M1, M0 - st.flow * tv)
      const vv = U * Math.log(M0 / mm)
      const xx = plot.X(tv)
      const yy = plot.Y(vv)
      if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy)
    }
    ctx.stroke()
    ctx.restore()
    const mx = plot.X(tSim)
    const my = plot.Y(vNow)
    ctx.fillStyle = '#FFE082'
    ctx.beginPath(); ctx.arc(mx, my, 3.2, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = 'rgba(255,224,130,0.55)'; ctx.lineWidth = 1; ctx.setLineDash([2, 2])
    ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(plot.px, my); ctx.stroke(); ctx.setLineDash([])
    drawGvTag(ctx, `v = ${(vNow / 1000).toFixed(2)}`, Math.min(plot.px + plot.pw - 30, mx + 6), my - 12, '#FFE082', { fs: 7.2, dark: true })
  }
  if (n >= 4) {
    // 结果标注
    drawGvTag(ctx, `${(SDV / 1000).toFixed(2)} km/s`, plot.X(80) - 26, plot.Y(SDV) - 14, '#FFD54F', { fs: 7.6, dark: true })
    drawGvTag(ctx, '还差 2.17 → 入不了轨 ✗', plot.px + plot.pw / 2, plot.Y(V_ORBIT) + 14, '#FF8A65', { fs: 7.6, dark: true })
  }

  /* ----- 顶部药丸 ----- */
  const maxW = G.stageW - 6
  if (n >= 1) pillDark(ctx, cx, G.stageTop + 22, `单级火箭（理想，无重力/阻力）：u = 3.2 km/s，燃料 15.0 t，干重 3.0 t`, '#4DD0E1', 8.6, maxW)
  if (n >= 1) pillDark(ctx, cx, G.stageTop + 46, `推力 F = q·u = 187.5 kg/s × 3200 m/s = ${(THRUST / 1000).toFixed(0)} kN；质量 m(t) 线性下降`, '#81C784', 8.6, maxW)
  if (n >= 3) pillDark(ctx, cx, G.stageTop + 70, `t = ${tSim.toFixed(0)} s：m = ${(mNow / 1000).toFixed(1)} t，m₀/m = ${(M0 / mNow).toFixed(2)} → v = 3.2×ln(${(M0 / mNow).toFixed(2)}) = ${(vNow / 1000).toFixed(2)} km/s`, '#FFD54F', 8.6, maxW)
  if (n >= 4) pillDark(ctx, cx, G.stageTop + 94, `燃料烧完：Δv = u·ln(m₀/m₁) = 3.2×ln(18.0/3.0) = 3.2×1.792 = ${km2(SDV)} km/s < 7.9 ✗`, '#FF8A65', 8.6, maxW)

  /* ----- 右侧读数栏 ----- */
  const px = G.panelX
  const pw = G.panelW
  let y = L.top + 16
  y += drawStepsDark(ctx, px, y, pw, '🧭 本步演示', STEP_CANVAS[1], n >= 4 ? 3 : n >= 2 ? 2 : n >= 1 ? 1 : 0) + 8
  y += drawLiveFormulaDark(ctx, px, y, pw, 'v(t) = u·ln(m₀/m(t))（实时）', n >= 2, [
    `m(t) = 18.0 − 187.5·t  (t = ${tSim.toFixed(0)} s)`,
    `m₀/m(t) = ${(M0 / mNow).toFixed(3)}`,
    `v = 3.2×ln(${(M0 / mNow).toFixed(3)}) = ${(vNow / 1000).toFixed(2)} km/s`,
  ], '点「▶ 演示」：单级火箭燃烧 80 s') + 8
  y += drawClipRowsDark(ctx, px, y, pw, {
    title: '📐 齐奥尔科夫斯基公式读数',
    rows: [
      { title: '质量比 m₀/m₁', right: '6.000', line: 'm₀ = 18.0 t（燃料 + 干重），m₁ = 3.0 t（干重）', done: n >= 3, col: '#FFB74D', hint: '演示后揭晓质量比' },
      { title: 'ln(m₀/m₁)', right: '1.792', line: '质量比 6 倍 → 速度只乘 ln6 = 1.792 倍', done: n >= 3, col: '#4DD0E1', hint: '演示后揭晓 ln 值' },
      { title: '最终 Δv', right: `${km2(SDV)} km/s`, line: 'Δv = u·ln(m₀/m₁) = 3.2×1.792 = 5.73 km/s', done: n >= 4, col: '#81C784', hint: '演示后揭晓 Δv' },
    ],
  }) + 8
  drawNoteDark(ctx, px, y, pw, '💡 想一想：为什么质量比 6 倍，速度只乘 1.79？', [
    '火箭一边烧一边变轻：每喷出一点燃气，剩下的质量越来越小，',
    '所以同样多的燃气对越来越轻的箭体“更有效”—— 累加得到对数。',
    'Δv 与 u 成正比（u 翻倍 Δv 也翻倍）；与质量比是对数关系：',
    '质量比从 6 → 36，ln 只从 1.792 → 3.584（2 倍）。',
  ])
}

/* ================================================================== */
/* 第 ③ 步：多级火箭                                                    */
/* ================================================================== */
const COMP3 = [
  { id: 'single', nm: '① 单级', t0: T2.GO, t1: T2.S1, col: '#EF5350' },
  { id: 'two', nm: '② 两级', t0: T2.S1, t1: T2.S2, col: '#FFB300' },
  { id: 'three', nm: '③ 三级', t0: T2.S2, t1: T2.S3, col: '#29B6F6' },
]
const MISTAKE2 = [
  ['喷气快速度翻倍', '✗ 对数关系'],
  ['单级多装燃料', '✗ 也要拖着自己'],
  ['级数越多越好', '✗ 干重也越多'],
  ['多级 = 多装燃料', '✗ 为抛掉空壳'],
]
function drawStep2(ctx, L, t) {
  const G = rkGeom(L, { panelW: PW })
  drawGvDarkSpace(ctx, L)
  const cx = G.cx
  const n = t < T2.GO ? 0 : t < T2.S1 ? 1 : t < T2.S2 ? 2 : t < T2.S3 ? 3 : t < T2.U35 ? 4 : t < T2.CONC ? 5 : 6
  const maxV = 10000
  const bx = G.x0 + 68
  const bw = G.stageW - 78
  const y0 = G.stageTop + 132
  // 三行按可用高度均分（避免下半屏大片留空）
  const rowGap = Math.max(62, Math.min(104, (G.stageBot - 62 - y0) / 3))
  // 目标线
  const xT = bx + (V_ORBIT / maxV) * bw
  ctx.save()
  ctx.strokeStyle = '#FF8A80'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4])
  ctx.beginPath(); ctx.moveTo(xT, y0 - 22); ctx.lineTo(xT, y0 + rowGap * 2 + 30); ctx.stroke()
  ctx.setLineDash([])
  ctx.restore()
  drawGvTag(ctx, '7.9 km/s 入轨线', xT, y0 - 32, '#FF8A80', { fs: 7.8, dark: true })

  COMP3.forEach((row, i) => {
    const plan = PLANS[row.id]
    const u = clamp01((t - row.t0) / (row.t1 - row.t0))
    const yy = y0 + i * rowGap
    const dvNow = plan.dvTotal * u
    const ok = plan.orbit
    // 行标签
    txt(ctx, row.nm, G.x0 + 2, yy + 4, { color: u > 0 ? '#ECEFF1' : '#78909C', fs: 10.6, weight: 900 })
    txt(ctx, `${plan.stages.length} 级`, G.x0 + 2, yy + 19, { color: '#90A4AE', fs: 7.8, weight: 700 })
    txt(ctx, u > 0 ? `${(dvNow / 1000).toFixed(2)}` : '—', G.x0 + 2, yy + 36, { color: u >= 1 ? row.col : '#90A4AE', fs: 10.4, weight: 900, font: MONO })
    txt(ctx, 'km/s', G.x0 + 38, yy + 36, { color: '#78909C', fs: 6.8, weight: 700 })
    // 轨道底
    rr(ctx, bx, yy + 2, bw, 16, 8)
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 0.9; ctx.stroke()
    // 进度条（多级分色段）
    if (u > 0) {
      let acc = 0
      plan.stages.forEach((stg, k) => {
        const segA = acc
        const segB = acc + stg.dv
        const gotB = Math.min(segB, dvNow)
        if (gotB > segA) {
          const gx0 = bx + (segA / maxV) * bw
          const gx1 = bx + (gotB / maxV) * bw
          rr(ctx, gx0, yy + 2, Math.max(2, gx1 - gx0 - (gotB >= segB ? 1.5 : 0)), 16, 6)
          ctx.fillStyle = ['#EF5350', '#FFB300', '#29B6F6'][k % 3]; ctx.fill()
        }
        acc = segB
      })
    }
    // 结果徽标
    if (u >= 1) {
      const ex = bx + (plan.dvTotal / maxV) * bw
      const lbl = ok ? '✓ 达 7.9' : `✗ 差 ${((V_ORBIT - plan.dvTotal) / 1000).toFixed(2)}`
      const tw = ok ? 50 : 62
      const txx = Math.min(bx + bw - tw, ex + 6)
      rr(ctx, txx, yy - 4, tw, 20, 10)
      ctx.fillStyle = ok ? 'rgba(46,125,50,0.28)' : 'rgba(198,40,40,0.28)'; ctx.fill()
      ctx.strokeStyle = ok ? '#81C784' : '#EF9A9A'; ctx.lineWidth = 1; ctx.stroke()
      txt(ctx, lbl, txx + tw / 2, yy + 6, { color: ok ? '#A5D6A7' : '#FFCDD2', fs: 7.6, weight: 900, align: 'center' })
      // 干重信息
      txt(ctx, `燃料 ${SCHEMES[row.id].fuel.map((f) => (f / 1000).toFixed(0)).join('+')} t · 壳 ${SCHEMES[row.id].dry.map((f) => (f / 1000).toFixed(1)).join('+')} t`, bx, yy + 26, { color: '#78909C', fs: 6.8, weight: 700 })
    } else if (u > 0) {
      txt(ctx, '燃烧中… 逐级累加 Δv', bx, yy + 26, { color: '#90A4AE', fs: 6.8, weight: 700 })
    }
  })

  /* ----- 顶部药丸 ----- */
  const maxW = G.stageW - 6
  if (n >= 1) pillDark(ctx, cx, G.stageTop + 22, '控制变量：三种方案都取同一喷气速度 u = 3.2 km/s（只改级数与质量分配）', '#4DD0E1', 8.6, maxW)
  if (n >= 2) pillDark(ctx, cx, G.stageTop + 46, `单级：Δv = 3.2×ln(18.0/3.0) = ${km2(PLANS.single.dvTotal)} km/s < 7.9 → 入不了轨 ✗`, '#FF8A65', 8.6, maxW)
  if (n >= 4) pillDark(ctx, cx, G.stageTop + 70, `两级 ${km2(PLANS.two.dvTotal)} ✓ / 三级 ${km2(PLANS.three.dvTotal)} ✓ km/s：逐级抛掉空壳，ln 比值累加`, '#81C784', 8.6, maxW)
  if (n >= 5) pillDark(ctx, cx, G.stageTop + 94, '单级把 u 提到 3.5 km/s：Δv = 3.5×ln6 = 6.27 km/s 仍 < 7.9 —— 单级火箭入不了轨', '#FFD54F', 8.6, maxW)

  /* ----- 底部小结条 ----- */
  if (n >= 3) {
    const sw = G.stageW - 6
    const sx = cx - sw / 2
    const sy = G.stageBot - 58
    rr(ctx, sx, sy, sw, 52, 10)
    ctx.fillStyle = 'rgba(77,208,225,0.08)'; ctx.fill()
    ctx.strokeStyle = 'rgba(77,208,225,0.30)'; ctx.lineWidth = 1; ctx.stroke()
    ctx.fillStyle = '#4DD0E1'
    rr(ctx, sx, sy + 8, 3, 36, 1.5); ctx.fill()
    const f1 = fitFs(ctx, '关键：逐级抛掉已空贮箱与壳体 → 后一级推的只是上面的「轻箭」，同样的 u 换更大的 Δv。', 8.6, sw - 24, FONT)
    txt(ctx, '关键：逐级抛掉已空贮箱与壳体 → 后一级推的只是上面的「轻箭」，同样的 u 换更大的 Δv。', sx + 12, sy + 19, { color: '#B2EBF2', fs: f1, weight: 800 })
    if (n >= 6) {
      const s2 = fitFs(ctx, '结论：单级 u 提到 3.5 km/s 仍只有 6.27 km/s ✗；两级 8.31 ✓、三级 8.72 ✓ 均超过 7.9 km/s 入轨线。', 8.6, sw - 24, FONT)
      txt(ctx, '结论：单级 u 提到 3.5 km/s 仍只有 6.27 km/s ✗；两级 8.31 ✓、三级 8.72 ✓ 均超过 7.9 km/s 入轨线。', sx + 12, sy + 39, { color: '#FFE082', fs: s2, weight: 900 })
    } else {
      txt(ctx, '继续看：三级、再把单级 u 提到 3.5 km/s 试试……', sx + 12, sy + 39, { color: '#90A4AE', fs: 8.2, weight: 700 })
    }
  }

  /* ----- 右侧读数栏 ----- */
  const px = G.panelX
  const pw = G.panelW
  let y = L.top + 16
  y += drawStepsDark(ctx, px, y, pw, '🧭 本步演示', STEP_CANVAS[2], n >= 5 ? 3 : n >= 3 ? 2 : n >= 1 ? 1 : 0) + 8
  y += drawClipRowsDark(ctx, px, y, pw, {
    title: '📐 多级对比（u = 3.2 km/s，目标 7.9 km/s）',
    sub: 'Δv = Σ u·ln(m₀ᵢ/m₁ᵢ)：每级烧完抛掉空壳，下一级 m₀ 立刻变小',
    rows: [
      { title: '① 单级 Δv', right: `${km2(PLANS.single.dvTotal)} ✗`, line: '3.2×ln(18.0/3.0) = 3.2×1.792（差 2.17）', done: n >= 2, col: '#FF8A65', hint: '演示后揭晓单级结果' },
      { title: '② 两级 Δv', right: `${km2(PLANS.two.dvTotal)} ✓`, line: '3.2×[ln(21.7/9.7)+ln(7.2/1.2)] = 3.2×2.597', done: n >= 3, col: '#FFD54F', hint: '演示后揭晓两级结果' },
      { title: '③ 三级 Δv', right: `${km2(PLANS.three.dvTotal)} ✓`, line: '3.2×[ln(20.3/12.3)+ln(10.3/5.3)+ln(3.8/0.8)] = 8.71', done: n >= 4, col: '#4DD0E1', hint: '演示后揭晓三级结果' },
      { title: '单级 u = 3.5 km/s', right: '6.27 ✗', line: '3.5×ln6 = 6.27 < 7.9：喷气再快，单级也入不了轨', done: n >= 5, col: '#CE93D8', hint: '演示后揭晓 3.5 km/s 对比' },
    ],
  }) + 8
  drawMistakeDark(ctx, px, y, pw, n >= 6, MISTAKE2)
}

/* ================================================================== */
/* 第 ④ 步：真实竖直发射                                                */
/* ================================================================== */
const MISTAKE4 = [
  ['竖直 7.9 就入轨', '✗ 要水平环绕'],
  ['Δv 够就入轨', '✗ 还扣损失'],
  ['多级 = 多装燃料', '✗ 为抛掉空壳'],
  ['单级堆燃料', '✗ 3.5 km/s 才 6.27'],
]
function drawStep3(ctx, L, t) {
  const G = rkGeom(L, { panelW: PW })
  drawGvDarkSpace(ctx, L)
  const cx = G.cx
  const n = t < T3.GO ? 0 : t < T3.RUN0 ? 1 : t < T3.RUN1 ? 2 : t < T3.RES ? 3 : t < T3.CONC ? 4 : 5
  const sim = SIM_TWO
  const tBurn = sim.tBurn
  const tMax = 110
  const runU = clamp01((t - T3.RUN0) / (T3.RUN1 - T3.RUN0))
  const tNow = tMax * runU
  const vCur = sampleAt(sim, tNow).v
  const idealNow = idealAt('two', U, tNow)

  const fx = G.x0 + 4
  const fw = G.stageW - 8
  const fy = G.stageTop + 122
  const fh = G.stageBot - 84 - fy
  const plot = vtFrame(ctx, fx, fy, fw, fh, {
    tMax, vMax: 9500, title: '两级火箭竖直发射 v–t：理想（金虚线） vs 实际（橙线）',
    tTicks: [0, 20, 40, 60, 80, 100], vTicks: [0, 2000, 4000, 6000, 8000], target: V_ORBIT, targetLabel: '7.9 环绕速度',
  })

  // 损失阴影（理想与实际的差）
  if (tNow > 0.5) {
    ctx.save()
    ctx.beginPath()
    const NP = 56
    for (let i = 0; i <= NP; i += 1) {
      const tv = (tNow * i) / NP
      const x1 = plot.X(tv)
      const y1 = plot.Y(idealAt('two', U, tv))
      if (i === 0) ctx.moveTo(x1, y1); else ctx.lineTo(x1, y1)
    }
    for (let i = NP; i >= 0; i -= 1) {
      const tv = (tNow * i) / NP
      const x1 = plot.X(tv)
      const y1 = plot.Y(sampleAt(sim, tv).v)
      ctx.lineTo(x1, y1)
    }
    ctx.closePath()
    ctx.fillStyle = 'rgba(255,138,101,0.20)'; ctx.fill()
    ctx.restore()

    // 理想曲线（金虚线）
    ctx.save()
    ctx.strokeStyle = '#FFD54F'; ctx.lineWidth = 2.0; ctx.setLineDash([5, 3]); ctx.lineJoin = 'round'
    ctx.beginPath()
    for (let i = 0; i <= NP; i += 1) {
      const tv = (tNow * i) / NP
      const vv = idealAt('two', U, tv)
      const xx = plot.X(tv)
      const yy = plot.Y(vv)
      if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy)
    }
    ctx.stroke()
    ctx.restore()
    // 实际曲线（橙实线）
    ctx.save()
    ctx.strokeStyle = '#FF8A65'; ctx.lineWidth = 2.6; ctx.lineJoin = 'round'; ctx.lineCap = 'round'
    ctx.beginPath()
    for (let i = 0; i <= NP; i += 1) {
      const tv = (tNow * i) / NP
      const xx = plot.X(tv)
      const yy = plot.Y(sampleAt(sim, tv).v)
      if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy)
    }
    ctx.stroke()
    ctx.restore()
    // 当前点
    const mx = plot.X(tNow)
    const my = plot.Y(vCur)
    ctx.fillStyle = '#FFFFFF'
    ctx.beginPath(); ctx.arc(mx, my, 3.0, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = '#FF8A65'; ctx.lineWidth = 1.4; ctx.stroke()
  }
  // 关机点 + 图例
  if (tNow >= tBurn) {
    const bx = plot.X(tBurn)
    const by = plot.Y(sim.vBurn)
    ctx.fillStyle = '#FF5252'
    ctx.beginPath(); ctx.arc(bx, by, 3.4, 0, Math.PI * 2); ctx.fill()
    drawGvTag(ctx, `关机 ${km2(sim.vBurn)}`, bx - 30, by + 15, '#FF8A65', { fs: 7.4, dark: true })
    drawGvTag(ctx, `理想 ${km2(sim.dvIdeal)}`, plot.X(tBurn) + 8, plot.Y(sim.dvIdeal) - 13, '#FFD54F', { fs: 7.4, dark: true })
    const gx = plot.X(62)
    const gy1 = plot.Y(idealAt('two', U, 62))
    const gy2 = plot.Y(sampleAt(sim, 62).v)
    if (gy2 - gy1 > 12) drawGvTag(ctx, `损失 ${km2(sim.dvIdeal - sim.vBurn)}`, gx + 24, (gy1 + gy2) / 2, '#FFAB91', { fs: 7.0, dark: true })
  }
  // 图例（坐标框内左上）
  txt(ctx, '— 理想 Δv（无外力）  -- 实际 v(t)', plot.px + 6, plot.py + 10, { color: '#90A4AE', fs: 6.8, weight: 700 })

  // 底部三块读数
  const bY = G.stageBot - 40
  const bw3 = (G.stageW - 12) / 3
  const items = [
    ['理想 Δv', `${km2(sim.dvIdeal)} km/s`, '#FFD54F', n >= 2],
    ['重力损失', `${km2(sim.gravityLoss)} km/s`, '#FF8A65', n >= 4],
    ['阻力损失', `${km2(sim.dragLoss)} km/s`, '#4DD0E1', n >= 4],
  ]
  items.forEach((it, i) => {
    const bx = G.x0 + i * (bw3 + 6)
    darkPanel(ctx, bx, bY, bw3, 32, 8)
    txt(ctx, it[0], bx + 8, bY + 10, { color: '#90A4AE', fs: 7.2, weight: 700 })
    txt(ctx, it[3] ? it[1] : '—', bx + 8, bY + 22.5, { color: it[3] ? it[2] : '#546E7A', fs: 10.4, weight: 900, font: MONO })
  })

  /* ----- 顶部药丸 ----- */
  const maxW = G.stageW - 6
  if (n >= 1) pillDark(ctx, cx, G.stageTop + 22, '两级火箭 · u = 3.2 km/s · 从地面竖直发射（含重力 g(h) 与空气阻力）· 1D 示意', '#4DD0E1', 8.6, maxW)
  if (n >= 2) pillDark(ctx, cx, G.stageTop + 46, `理想 Δv = 3.2×[ln(21.7/9.7)+ln(7.2/1.2)] = ${km2(sim.dvIdeal)} km/s（无外力，齐奥尔科夫斯基）`, '#FFD54F', 8.6, maxW)
  if (n >= 4) pillDark(ctx, cx, G.stageTop + 70, `竖直末速 ${km2(sim.vBurn)} = ${km2(sim.dvIdeal)} − 重力损失 ${km2(sim.gravityLoss)} − 阻力损失 ${km2(sim.dragLoss)}（t = ${tBurn.toFixed(0)} s，h = ${(sim.hBurn / 1000).toFixed(0)} km）`, '#FF8A65', 8.6, maxW)
  if (n >= 5) pillDark(ctx, cx, G.stageTop + 94, `${km2(sim.vBurn)} < 7.9：7.9 km/s 是水平环绕速度 → 竖直飞不到轨道；真实发射要程序转弯、斜向入轨`, '#81C784', 8.6, maxW)

  /* ----- 右侧读数栏 ----- */
  const px = G.panelX
  const pw = G.panelW
  let y = L.top + 16
  y += drawStepsDark(ctx, px, y, pw, '🧭 本步演示', STEP_CANVAS[3], n >= 4 ? 3 : n >= 2 ? 2 : n >= 1 ? 1 : 0) + 8
  y += drawLiveFormulaDark(ctx, px, y, pw, 'v_burn = Δv − 重力损失 − 阻力损失（实时）', n >= 1, [
    `t = ${tNow.toFixed(0)} s：理想 v = ${(idealNow / 1000).toFixed(2)} km/s`,
    `实际 v = ${(vCur / 1000).toFixed(2)} km/s，差 ${((idealNow - vCur) / 1000).toFixed(2)}`,
    `关机：${km2(sim.dvIdeal)} − ${km2(sim.gravityLoss)} − ${km2(sim.dragLoss)} = ${km2(sim.vBurn)} km/s`,
  ], '点「▶ 演示」：两级火箭竖直发射') + 8
  y += drawClipRowsDark(ctx, px, y, pw, {
    title: '📐 真实竖直发射读数（1D 积分，dt = 0.01 s）',
    rowH: 33,
    rows: [
      { title: '理想 Δv（两级）', right: `${km2(sim.dvIdeal)} km/s`, line: '3.2×[ln(21.7/9.7)+ln(7.2/1.2)] = 3.2×2.597', done: n >= 1, col: '#FFD54F', hint: '演示后揭晓理想 Δv' },
      { title: '重力损失 ∫g dt', right: `${km2(sim.gravityLoss)} km/s`, line: '≈ 9.8 m/s² × 90 s（越高 g 略小）', done: n >= 4, col: '#FF8A65', hint: '演示后揭晓重力损失' },
      { title: '阻力损失 ∫(D/m)dt', right: `${km2(sim.dragLoss)} km/s`, line: '只在低空稠密大气层（h < 40 km）明显', done: n >= 4, col: '#4DD0E1', hint: '演示后揭晓阻力损失' },
      { title: '关机竖直末速', right: `${km2(sim.vBurn)} km/s`, line: `t = ${tBurn.toFixed(0)} s、h = ${(sim.hBurn / 1000).toFixed(0)} km；${km2(sim.dvIdeal)}−${km2(sim.gravityLoss)}−${km2(sim.dragLoss)} = ${km2(sim.vBurn)} ✓`, done: n >= 4, col: '#81C784', hint: '演示后揭晓竖直末速' },
      { title: '滑行最高点', right: `${Math.round(sim.hMax / 1000)} km`, line: '末级关机后惯性上升（v → 0）；不是圆轨道！', done: n >= 5, col: '#CE93D8', hint: '演示后揭晓最高点' },
    ],
  }) + 8
  drawMistakeDark(ctx, px, y, pw, n >= 5, MISTAKE4)
}

function drawScene(ctx, L, step, t) {
  const G = rkGeom(L, { panelW: PW })
  if (step === 0) drawStep0(ctx, L, t)
  else if (step === 1) drawStep1(ctx, L, t)
  else if (step === 2) drawStep2(ctx, L, t)
  else drawStep3(ctx, L, t)
  drawTopBar(ctx, L, G, TOP_TITLE[step], CHIPS[step], RIGHT_TIP)
}

/* ================================================================== */
/* React 组件                                                          */
/* ================================================================== */
export default function RocketScene() {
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
        const L = rkLayout(w, h)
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
    '▶ 演示：火箭向下喷气，箭体向上反冲（真空）',
    '▶ 演示：单级火箭燃烧 80 s，v(t) 按对数上翘',
    '▶ 演示：单级 / 两级 / 三级 Δv 对比（u = 3.2 km/s）',
    '▶ 演示：两级火箭竖直发射 —— 重力与阻力损失',
  ]
  const PRIMARY_RUN = [
    '正在演示：燃气向下喷出，箭体向上反冲…',
    '正在演示：燃烧中，质量减小、速度按 ln 上翘…',
    '正在演示：三条 Δv 条依次涨到 7.9 km/s 线…',
    '正在演示：真实重力 + 阻力积分，末级关机…',
  ]
  const primaryLabel = !s.run ? PRIMARY_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]

  // 侧栏 live 卡（3 项；不提前剧透）
  let liveItems
  if (step === 0) {
    const n = t < T0.GO ? 0 : t < T0.BURST ? 1 : t < T0.MOVE ? 2 : t < T0.FORMULA ? 3 : t < T0.VAC ? 4 : t < T0.CONC ? 5 : 6
    liveItems = [
      ['状态', n === 0 ? '待播放' : n < 2 ? '点火喷气…' : n < 6 ? '箭体反冲上升…' : '反冲完成', n >= 3 ? COL.green : COL.orange],
      ['燃气动量 m·u', n >= 2 ? `${BURST_P.toFixed(0)} kg·m/s ↓` : '—', n >= 2 ? COL.orange : COL.gray],
      ['火箭速度 v', n >= 3 ? `${BURST_V.toFixed(1)} m/s ↑` : '—', n >= 3 ? COL.blue : COL.gray],
    ]
  } else if (step === 1) {
    const burnU = clamp01((t - T1.BURN0) / (T1.BURN1 - T1.BURN0))
    const st = SINGLE.stages[0]
    const mNow = burnU >= 1 ? st.m1 : st.m0 - st.fuel * burnU
    const vNow = burnU > 0 ? U * Math.log(st.m0 / mNow) : 0
    liveItems = [
      ['推力 F = q·u', t >= T1.GO ? `${(THRUST / 1000).toFixed(0)} kN` : '—', t >= T1.GO ? COL.green : COL.gray],
      ['质量比 m₀/m', burnU > 0 ? (st.m0 / mNow).toFixed(2) : '—', burnU > 0 ? COL.orange : COL.gray],
      ['当前 Δv', burnU > 0 ? `${(vNow / 1000).toFixed(2)} km/s` : '—', t >= T1.RES ? COL.gold : COL.blue],
    ]
  } else if (step === 2) {
    const n = t < T2.GO ? 0 : t < T2.S1 ? 1 : t < T2.S2 ? 2 : t < T2.S3 ? 3 : t < T2.U35 ? 4 : t < T2.CONC ? 5 : 6
    liveItems = [
      ['单级 Δv', n >= 2 ? `${km2(PLANS.single.dvTotal)} ✗` : '—', n >= 2 ? COL.red : COL.gray],
      ['两级 Δv', n >= 3 ? `${km2(PLANS.two.dvTotal)} ✓` : '—', n >= 3 ? COL.green : COL.gray],
      ['三级 Δv', n >= 4 ? `${km2(PLANS.three.dvTotal)} ✓` : '—', n >= 4 ? COL.green : COL.gray],
    ]
  } else {
    const tMax = 110
    const runU = clamp01((t - T3.RUN0) / (T3.RUN1 - T3.RUN0))
    const tNow = tMax * runU
    liveItems = [
      ['理想 Δv（两级）', t >= T3.RUN0 ? `${km2(SIM_TWO.dvIdeal)} km/s` : '—', t >= T3.RUN0 ? COL.gold : COL.gray],
      ['损失（重力+阻力）', t >= T3.RES ? `${km2(SIM_TWO.gravityLoss + SIM_TWO.dragLoss)} km/s` : '—', t >= T3.RES ? COL.orange : COL.gray],
      ['关机竖直末速', t >= T3.RES ? `${km2(SIM_TWO.vBurn)} km/s` : tNow > 0 ? `${(sampleAt(SIM_TWO, tNow).v / 1000).toFixed(2)} km/s` : '—', t >= T3.RES ? COL.red : COL.gray],
    ]
  }

  const footNote = compact
    ? '口径：反冲 v = m·u/M；F = q·u；Δv = u·ln(m₀/m₁)、多级 Δv = Σu·ln(m₀ᵢ/m₁ᵢ)；1D 竖直上升含 g(h) = GM/(R+h)² 与空气阻力（dt = 0.01 s），末级关机后滑行到顶；7.9 km/s 为水平环绕速度（参考线）；画面为示意已在画布标注。'
    : `口径：反冲 v = m·u/M（0 = M·v − m·u）；推力 F = q·u；齐奥尔科夫斯基 Δv = u·ln(m₀/m₁)，多级 Δv = Σuᵢ·ln(m₀ᵢ/m₁ᵢ)（m₀ᵢ 含所有上面级 + 本级燃料与干重，m₁ᵢ = m₀ᵢ − 本级燃料，抛壳后 m₀ᵢ₊₁ = m₁ᵢ − 本级干重）。三方案统一 u 时理想 Δv：单级 ${km2(PLANS.single.dvTotal)}（u = 3.5 时 6.27）、两级 ${km2(PLANS.two.dvTotal)}、三级 ${km2(PLANS.three.dvTotal)} km/s（u = 3.2 km/s；u = 2.8 时 5.02 / 7.27 / 7.63）。1D 竖直上升：GM = 3.986×10¹⁴ m³/s²、R = 6.371×10⁶ m、ρ₀ = 1.225 kg/m³、H = 8500 m、C_D = 0.35、A = 1.13 m²、dt = 0.01 s；两级 u = 3.2：末级关机 t = ${SIM_TWO.tBurn.toFixed(0)} s、h = ${(SIM_TWO.hBurn / 1000).toFixed(0)} km、竖直末速 ${km2(SIM_TWO.vBurn)} km/s（重力损失 ${km2(SIM_TWO.gravityLoss)} + 阻力损失 ${km2(SIM_TWO.dragLoss)}），滑行最高 ${Math.round(SIM_TWO.hMax / 1000)} km（t = ${Math.round(SIM_TWO.tPeak)} s）。7.9 km/s 为第一宇宙速度（水平环绕速度），作为理想入轨门槛参考线；竖直上升为 1D 示意（真实发射需程序转弯、斜向入轨）。`
  const title = '运载火箭工作原理'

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
        <NbRocketLab key={labKey} />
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
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 14.5, whiteSpace: 'nowrap' } : null) }}>{compact ? '运载火箭工作原理' : '🚀 运载火箭工作原理'}</div>
                <div style={{ ...styles.panelSub, ...(compact ? { fontSize: 10, whiteSpace: 'nowrap' } : null) }}>{compact ? '反冲 · Δv = u·ln(m₀/m₁)' : '反冲 · 齐奥尔科夫斯基公式 · 多级火箭 · 真实竖直发射（拓展）'}</div>
              </div>
              {/* 手机横屏侧栏只有 ~250 px：徽标与标题并排会把标题裁掉 → compact 隐藏徽标 */}
              {!compact && <span style={styles.badge}>增强 · 模型定量</span>}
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
/* 样式（全幅场景画布 + 加宽侧栏，与 CosmicVelocityScene 同一套）         */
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