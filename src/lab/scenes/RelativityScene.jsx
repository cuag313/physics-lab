/**
 * RelativityScene.jsx — 「狭义相对论初步：时间膨胀与长度收缩」Tab1 实验演示（四步墨线动画）+ Tab2 壳（NbRelativityLab）
 *
 * 步骤① 光速不变与同时性的相对性：车厢中点闪光，地面系看车尾先接光、车头后接光；车厢系看两端同时接光
 * 步骤② 时间膨胀：高速光钟舱（v = 0.8c，γ = 1.667）—— 地面系光走斜线 T = γT₀，舱内系光直上直下 T₀ = 2h/c
 * 步骤③ 长度收缩：μ 子（v = 0.998c，γ = 15.82）穿越 10 km 大气层 —— 地面系寿命膨胀 34.8 μs；μ 子系大气层收缩为 632 m
 * 步骤④ 洛伦兹因子 γ–β 曲线与质能方程：γ = 1/√(1−β²)，E = γm₀c²，E₀ = m₀c²，Eₖ = (γ−1)m₀c²
 *
 * 物理模型见 relativityModel.js（γ、时间膨胀、长度收缩、同时性、μ 子实验、质能关系，单测已覆盖）。
 */
import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import SceneShell from '../ui/SceneShell'
import { useCompactUI } from '../utils/compactUI'
import NbRelativityLab from './NbRelativityLab'
import { chip } from './brownianRig'
import { BETA_MAX, gammaOf, muonExperiment } from './relativityModel'

const DESIGN_W = 620
const DESIGN_H = 380
const FONT = '"Microsoft YaHei", "PingFang SC", sans-serif'

const INK = '#37474F'
const C_RED = '#C62828'
const C_BLUE = '#1565C0'
const C_TEAL = '#00838F'
const C_ORANGE = '#E65100'
const C_PURPLE = '#6A1B9A'

const clamp01 = v => Math.max(0, Math.min(1, v))

/* ---- 步骤①：车厢中点闪光（β = 0.6，γ = 1.25） ---- */
const S0 = (() => {
  const beta = 0.6
  const gamma = gammaOf(beta)
  const L0 = 200 // 车厢固有长度（设计像素）
  const cpx = 50 // 光的画布速度 px/s（慢动示意）
  const tauHalf = L0 / (2 * cpx) // 车厢系：光到达两端用时 = 2.0 s
  return {
    beta, gamma, L0, cpx, vpx: beta * cpx, XC0: -170, L: L0 / gamma,
    tauHalf, tRear: gamma * (1 - beta) * tauHalf, tFront: gamma * (1 + beta) * tauHalf, DUR: 5.6,
  }
})()

/* ---- 步骤②：光钟舱（β = 0.8，γ = 5/3） ---- */
const S1 = (() => {
  const beta = 0.8
  const gamma = gammaOf(beta)
  const sep = 28 // 两镜间距（设计像素，垂直运动方向不收缩）
  const cpx = 60 // 光在舱内竖直往返的画布速度 px/s（慢动示意）
  const half = sep / cpx // 半程用时 0.4667 s
  return {
    beta, gamma, sep, amp: sep / 2, cpx, vpx: beta * cpx, XC0: -228, half,
    tauTick: 2 * half, // 舱内一个完整周期（慢动）
    tTick: gamma * 2 * half, // 地面一个完整周期 = γT₀
    DUR: 9.6,
    cw: 104, ch: 68,
  }
})()

/* ---- 步骤③：μ 子实验 ---- */
const MU = muonExperiment()
const T_MU = 7.6 // μ 子飞越动画时长（s）
const DUR2 = 10.0

/* ---- 步骤④：γ–β 曲线扫描 ---- */
const T_SWEEP = 7.0
const DUR3 = 9.2
const GMAX = 24
const PLOT = { x0: -280, x1: 38, y0: -108, y1: 36 }
const E_REST_1KG = 8.987551787e16 // 1 kg × c²（J）

const DUR = [S0.DUR, S1.DUR, DUR2, DUR3]

const STEPS = [
  { short: '① 光速不变', name: '① 光速不变与同时性的相对性：车厢中点闪光 —— 地面系看“车尾先、车头后”' },
  { short: '② 时间膨胀', name: '② 时间膨胀：高速光钟舱走慢了 —— Δt = γ·Δτ（v = 0.8c，γ = 1.667）' },
  { short: '③ 长度收缩', name: '③ 长度收缩：运动方向上的尺变短 —— L = L₀/γ（μ 子穿越 10 km 大气层）' },
  { short: '④ γ 与质能', name: '④ 洛伦兹因子与质能方程：γ = 1/√(1−β²)，E = γm₀c² —— v→c 时 γ→∞' },
]

const LESSON = {
  purpose: '了解狭义相对论的两条基本假设（相对性原理、光速不变原理）；理解洛伦兹因子 γ = 1/√(1−v²/c²) 的物理意义；掌握时间膨胀 Δt = γΔτ 与长度收缩 L = L₀/γ 的公式、适用条件以及“固有时 / 固有长度”的判定；能用 μ 子穿越大气层的实例，分别从地面参考系（钟慢）和 μ 子参考系（尺缩）解释同一物理过程，体会“同时性的相对性”；知道质能关系 E = γm₀c²（E₀ = m₀c²，Eₖ = (γ−1)m₀c²），理解光速是自然界速度的上限。',
  principle: '① 两条基本假设：相对性原理——一切物理规律在所有惯性参考系中形式相同；光速不变原理——真空中的光速 c = 3.00×10⁸ m/s 对一切惯性系、沿一切方向的观察者都相同，与光源的运动无关（迈克耳孙–莫雷实验是其重要实验依据）。② 洛伦兹因子：γ = 1/√(1−β²)，β = v/c。v = 0.6c → γ = 1.25；0.8c → 1.667；0.9c → 2.294；0.99c → 7.089；0.999c → 22.37。v ≪ c 时 γ ≈ 1 + β²/2 ≈ 1，相对论效应可忽略（牛顿力学是低速近似）。③ 同时性的相对性：车厢固有长度 L₀，中点闪光。车厢系中光向左右都以 c 传播，同时到达两端（t′ = L₀/(2c)）；地面系中光速仍为 c，但车尾迎着光、车头背着光运动，所以车尾先接光、车头后接光：t后 = γ(1−β)L₀/(2c)，t前 = γ(1+β)L₀/(2c)，Δt = t前 − t后 = γβL₀/c —— “同时”是相对的。④ 时间膨胀：光钟两镜相距 h，在光钟静止的参考系中光直上直下，周期 Δτ = 2h/c（固有时）；在地面系中光走斜线，半程斜线长 √(h² + (γβh)²) = γh，周期 Δt = γΔτ = 2h/(c√(1−β²))。运动时钟变慢：Δt = γΔτ（Δτ 为与事件同地发生的钟测得的固有时，最短）。⑤ 长度收缩：沿运动方向的长度 L = L₀/γ（L₀ 为物体静止系中的固有长度，最长），垂直于运动方向的长度不变。⑥ 质能关系：E = γm₀c²，静止能量 E₀ = m₀c²，动能 Eₖ = (γ−1)m₀c²；v→c 时 γ→∞，把有静质量的物体加速到光速需要无限能量，所以光速是速度上限。⑦ μ 子实例：μ 子静止寿命 τ₀ = 2.2 μs，以 v = 0.998c 运动时 γ = 15.82。地面系：寿命膨胀为 γτ₀ = 34.8 μs，飞越 10 km 只需 t = 10 km/(0.998c) = 33.4 μs < 34.8 μs；μ 子系：大气层收缩为 L₀/γ = 0.632 km，飞越只需 t′ = 2.11 μs < 2.2 μs。两套算法给出相同的存活率 e^(−0.960) ≈ 38%；不考虑相对论时 33.4 μs ≈ 15.2 个寿命，存活率仅 e^(−15.2) ≈ 2.5×10⁻⁷，无法解释地面观测到的大量 μ 子。',
  apparatus: '演示动画（墨线示意）：① 车厢中点闪光模型（地面系 vs 车厢系）；② 高速光钟舱（地面系看光走斜线、舱内系看光直上直下）；③ μ 子穿越大气层（地面系 10 km vs μ 子系 632 m）；④ γ–β 曲线与质能关系读数。实验台（见「自己动手」）：① 超短脉冲激光源（He–Ne 632.8 nm）；② 光钟舱（真空腔 + 上下两面高反镜，镜距 h 可换）；③ 高速电磁导轨（速度 v 可调）；④ 双通道光电计时仪（分别记录舱内钟 Δτ₀ 与地面钟 Δt）。',
}

const HANDS_ON = {
  goal: '装配「高速光钟实验台」：按顺序把脉冲激光源、光钟舱、高速电磁导轨、双通道光电计时仪装好；让光钟舱以不同速度 v 运动，分别在「地面参考系」和「舱内参考系」观察同一只光钟，记录舱内钟周期 Δτ₀ 与地面钟周期 Δt，验证 Δt = γΔτ₀（即 Δt/Δτ₀ = γ = 1/√(1−v²/c²)）；再换光钟的镜距 h，检验 Δτ₀ = 2h/c 与 Δt = γ·2h/c。最后对比 v = 0.6c、0.8c、0.9c、0.99c 几组数据，发现 v→c 时 γ 急剧增大。',
  apparatus: '① 脉冲激光源（He–Ne 激光器 λ = 632.8 nm，输出超短光脉冲，经舱底光纤注入光钟下反射镜中心）；② 光钟舱（真空密封舱，上、下两面高反射率介质膜镜，镜距 h = 0.5 / 1.0 / 2.0 m 可换；顶部有光脉冲计数器）；③ 高速电磁导轨（直线加速光钟舱，速度 v = 0–0.99c 可调，带车载原子钟）；④ 双通道光电计时仪（A 通道记录舱内钟 τ，B 通道记录地面钟 t，显示 γ 并自动记录每组数据）。',
  steps: [
    '按顺序装配 4 件器材：① 脉冲激光源 → ② 光钟舱 → ③ 高速电磁导轨 → ④ 双通道光电计时仪（点右侧橙色「▶」按钮，或直接点画布上亮着的虚线框）。',
    '装好后默认 v = 0.60c、镜距 h = 1.0 m：计时仪与读数卡显示 γ = 1/√(1−v²/c²) = 1.250；舱内钟（固有时）周期 Δτ₀ = 2h/c = 6.67 ns，地面钟周期 Δt = γΔτ₀ = 8.34 ns。',
    '点「▶ 启动光钟」：光钟舱沿导轨高速运动（慢动示意），舱内光脉冲在两面镜之间上下反射 —— 地面视角看到光走“之”字形斜线（斜程更长 → 周期更长 T = γT₀）；点「🚀 舱内参考系」切到随舱视角：光钟静止，光直上直下（周期 T₀ = 2h/c）。中途可点「■ 暂停」定格观察；「↺ 清空重来」回到起点（测量记录保留）。',
    '一次运行（1–4 个完整周期）结束后自动写入一行测量记录（h、v/c、γ、Δτ₀、Δt）。先拖「速度 v/c」滑块（或点预设档 0.6c / 0.8c / 0.9c / 0.99c）各测一组，看 Δt/Δτ₀ 是否等于 γ；再换镜距 h = 0.5 m / 2.0 m 测一组，检验 Δτ₀ = 2h/c 与 Δt = γΔτ₀（周期随 h 成正比，比值 Δt/Δτ₀ 只由 v 决定）。',
    '汇总记录：v（β）越大，γ 越大 —— β = 0.6 时 γ = 1.25，0.8 时 1.67，0.9 时 2.29，0.99 时 7.09；Δt/Δτ₀ 始终等于 γ，且与镜距 h 无关。舱内钟测得的是固有时（最短），地面测得的是膨胀后的时间 —— 运动的钟走慢了。',
  ],
  note: '实验台为思想实验的写实示意画法：光钟舱沿导轨运动，镜距 52 px ∝ h（0.5 m → 26 px、1.0 m → 52 px、2.0 m → 104 px）；真实光钟周期只有几纳秒（h = 1.0 m 时 Δτ₀ = 6.67 ns），画面把“1 个光钟周期”放慢为 0.8 s（慢动示意），计时仪读出的纳秒数仍按 Δτ₀ = 2h/c、Δt = γΔτ₀ 精确给出。舱内光速画成 c px/s（同一参考系内光速恒定），“之”字形斜线的水平位移严格等于 v·Δt = γβ·2h。真实实验舱不可能达到相对论速度（0.6c ≈ 1.8×10⁸ m/s），本实验台为理想思想实验演示；实验中真正验证钟慢的是 μ 子寿命、原子钟环球飞行、GPS 卫星时钟修正等。狭义相对论的钟慢效应是相互的：地面看舱内钟慢，舱内看地面钟也同样慢（双方都认为对方的钟慢、对方的尺短）—— 差别在于谁改变了运动状态（双生子佯谬）。',
}

const STEP_GUIDE = [
  [
    '点击「▶ 演示」：车厢以 v = 0.6c 向右匀速行驶，车厢中点（闪光灯）同时向前、向后发出两束光。',
    '盯住两束光：在地面参考系中，向前（右）的光、向后（左）的光速度都是 c（慢动示意），不是 c + v 或 c − v —— 光速与光源的运动无关。',
    '看结果：车尾迎着光运动，t后 = 1.0 s 先接到光；车头背着光运动，t前 = 4.0 s 才接到光 —— 地面系看“两端不是同时接光”。',
    '对照下面「车厢参考系」面板：车厢静止时，光向左右都是 c、走相同距离，t′ = 2.0 s 同时到达两端。同一个过程，两个参考系结论不同 —— 这就是同时性的相对性。',
  ],
  [
    '点击「▶ 演示」：高速光钟舱以 v = 0.8c 沿导轨向右运动，舱内上、下两面高反镜相距 h，光脉冲在镜间上下反射。',
    '看上面的「地面参考系」：光脉冲在运动，所以地面看光的路径是“之”字形斜线 —— 每一段斜线都比 h 长；而光速仍是 c，所以走完一个周期用时更长。',
    '对比下面的「舱内参考系」：光钟静止，光竖直上下往返，光程 = 2h，周期 T₀ = 2h/c（固有时，最短）。',
    '读数比较：地面钟 t = 9.60 s 时，舱内钟 τ = 5.76 s（t/τ = 1.667 = γ）；一个周期 T₀ = 0.933 s → T = γT₀ = 1.556 s —— 运动的钟走慢了：Δt = γΔτ。',
  ],
  [
    '点击「▶ 演示」：宇宙射线 μ 子在 10 km 高空产生，以 v = 0.998c 飞向地面，静止寿命只有 τ₀ = 2.2 μs。',
    '看上面的「地面参考系」：μ 子寿命被拉长了 γ = 15.82 倍，γτ₀ = 34.8 μs；飞越 10 km 只需 t = 33.4 μs < 34.8 μs —— 所以能到达地面（存活率约 38%）。',
    '看下面的「μ 子参考系」：μ 子静止，整个大气层迎面冲来，厚度收缩为 L = L₀/γ = 10 km ÷ 15.82 = 632 m；以 0.998c 穿过它只需 t′ = 2.11 μs < τ₀ = 2.2 μs —— 同样到达地面！',
    '对比：不考虑相对论时 33.4 μs ≈ 15 个寿命，存活率只有 2.5×10⁻⁷，地面上几乎检测不到 μ 子。两个参考系用「钟慢」与「尺缩」两种算法，算出同一存活率 38% —— 这是狭义相对论正确性的经典证据。',
  ],
  [
    '点击「▶ 演示」：β = v/c 从 0 连续增大到 0.999，紫红色曲线逐点画出洛伦兹因子 γ = 1/√(1−β²)。',
    '读数变化：β = 0.6 → γ = 1.25；0.8 → 1.67；0.9 → 2.29；0.99 → 7.09；0.999 → 22.37 —— 低速时 γ ≈ 1（牛顿力学），β→1 时曲线几乎竖直，γ→∞（“光速墙”）。',
    '看右侧「质能方程」卡：E = γm₀c²（总能量）= E₀ + Eₖ，其中静止能量 E₀ = m₀c²，动能 Eₖ = (γ−1)m₀c²。β 越大，Eₖ 在总能量中占比越大。',
    '结论：v→c 时 γ→∞，动能 →∞ —— 需要无限能量才能把有静止质量的物体加速到光速，所以 c 是自然界的速度上限。1 kg 物质静止时就蕴含 E₀ = 9.0×10¹⁶ J 的能量。',
  ],
]

const STEP_NOTES = [
  [
    '光速不变原理：真空中的光速对任何惯性系、沿任何方向都相同（c = 299 792 458 m/s ≈ 3.00×10⁸ m/s），不随光源或观察者的运动而改变 —— 不能把地面速度与光速像经典速度那样相加。',
    '时间数值（1.0 s / 4.0 s / 2.0 s）都是演示用慢动单位：按 L₀/(2c) = 2.0、γ = 1.25、β = 0.6 代入 t后 = γ(1−β)·L₀/(2c)、t前 = γ(1+β)·L₀/(2c) 得到，严格满足 Δt = γβL₀/c ≈ 3.0 个慢动单位。',
    '两个面板按同一段世界线同步：地面钟走 t，车厢中点钟走 τ = t/γ —— 车厢系里“两端同时接光（t′ = 2.0 s）”在画面上出现得早于地面系的“车头接光（t = 4.0 s）”，这正是同时性的相对性（不同参考系对“同时”的判断不同）。',
    '“同时性的相对性”不是视觉错觉（不是光传到眼睛需要时间造成的）：地面系每个位置都有预先对好钟的静止观察者，彼此修正了光信号延迟后，仍得出“车尾先接光、车头后接光”。',
  ],
  [
    '固有时 Δτ：在与事件同地发生的钟上测得的时间（本参考系中钟静止），是一切参考系中最短的；其他参考系测得的时间 Δt = γΔτ ≥ Δτ。本演示中舱内钟记录的就是固有时。',
    '光钟原理：光在舱内沿垂直于运动方向的两镜间往返，光速对两个参考系都是 c，差别只在“光程”：舱内 2h，地面 2γh（斜线），所以 T = γT₀。',
    '数值自检：h 用 0.933 s 对应 2h/c（慢动单位，h = 28 px、c = 60 px/s），γ = 1.667 → T = 1.556 s；地面看半个周期内光前进的水平距离 = v·T/2 = γβh，斜程 = √(h² + (γβh)²) = γh，自洽。',
    '低速极限：v = 100 m/s（高铁）时 β ≈ 3.3×10⁻⁷，γ − 1 ≈ 5.6×10⁻¹⁴ —— 即使把钟装满一列高铁跑 100 年，累积的时间差也不到微秒，所以日常生活中察觉不到时间膨胀。',
  ],
  [
    'μ 子的静止寿命 τ₀ = 2.2 μs 是它在自身静止参考系中的平均寿命（弱衰变，指数衰变律）；这里用经典指数衰变律 P = e^(−t/τ) 作简化估算，用于比较相对论与经典的差别。',
    '两个参考系算法一致：地面系 t/τ = 33.42/34.80 = 0.960；μ 子系 t′/τ₀ = 2.113/2.2 = 0.960 → P = e^(−0.960) ≈ 38%。γ = 1/√(1−0.998²) = 15.82。',
    '只沿运动方向收缩：运动方向上的大气层厚度收缩为 632 m；垂直于运动方向的云层厚度、μ 子自身大小都不收缩。同样，地面看 μ 子变成了“薄饼”，μ 子看地面也变成了薄饼 —— 尺缩效应是相互的。',
    '注意：经典直觉里 μ 子只能飞 0.998c × 2.2 μs ≈ 659 m（不到 1 km），根本到不了地面；而地面探测确实测到大量宇宙射线 μ 子。这是时间膨胀（钟慢）与长度收缩（尺缩）最直接的实验证据之一。',
  ],
  [
    'γ = 1/√(1−β²) 要求 |β| < 1（有静质量的物体 v < c）；β = 1 时分母为 0，γ 无穷大。画图中 γ 轴截断到 24（β = 0.999 时 γ = 22.37；β = 0.999999c 时 γ ≈ 707）。',
    '质能关系：E = γm₀c² 是总能量；E₀ = m₀c² 是静止能量（物体静止也有的能量）；Eₖ = E − E₀ = (γ−1)m₀c² 是相对论动能。低速时 γ − 1 ≈ β²/2，Eₖ ≈ ½m₀v²，回到牛顿力学动能公式。',
    '数值自检：1 kg 物质 E₀ = 1×c² = 8.99×10¹⁶ J；v = 0.6c 时 Eₖ = 0.25m₀c² ≈ 2.25×10¹⁶ J；v = 0.99c 时 Eₖ = 6.09m₀c² ≈ 5.47×10¹⁷ J。',
    '常见错误：① 把“质量增大”当作说物体本身变“重”了（教材口径 m = γm₀ 指相对论质量，现代物理更常用 E = γm₀c² 表述能量，核心是能量与动质量守恒）；② 认为运动的钟慢是“钟坏了”—— 是时间本身在不同参考系中的测量结果不同；③ 认为“尺缩”是物体被压扁 —— 是同时测量两端位置的结果不同。',
  ],
]

const CONCLUSION = [
  '无论光源怎样运动，任何惯性系测得的光速都是 c（光速不变）→ 地面系看车尾先接光、车头后接光，车厢系看两端同时接光：“同时”是相对的。',
  '同一只光钟，舱内测得周期 T₀ = 2h/c（固有时），地面测得周期 T = γT₀：v = 0.8c 时 γ = 1.667，Δt = γΔτ —— 运动的钟走慢了（时间膨胀）。',
  'μ 子穿越 10 km 大气层：地面系寿命膨胀为 34.8 μs（用 33.4 μs）；μ 子系大气层收缩为 632 m（用 2.11 μs）。两套算法存活率同为 38% —— 钟慢与尺缩是同一枚硬币的两面。',
  'γ = 1/√(1−β²)，E = γm₀c² = E₀ + Eₖ；β→1 时 γ→∞、E→∞ —— 光速是速度上限，静止物体也蕴含 E₀ = m₀c² 的能量。',
]

/* ============================================================
 * 演示状态（纯函数）
 * ============================================================ */
function demoState(step, t, run) {
  const dur = DUR[step] || 0
  const tt = Math.min(t, dur)
  const done = dur > 0 && t >= dur
  const st = { step, time: tt, running: run && !done, done }
  if (step === 0) {
    st.gamma = S0.gamma
    st.tau = tt / S0.gamma
    st.rearHit = tt >= S0.tRear
    st.frontHit = tt >= S0.tFront
  } else if (step === 1) {
    st.gamma = S1.gamma
    st.tLab = tt
    st.tau = tt / S1.gamma
  } else if (step === 2) {
    st.p = clamp01(tt / T_MU)
    st.gamma = MU.gamma
    st.tUs = st.p * MU.labTravelUs
    st.tauUs = st.p * MU.shipTravelUs
    st.arrived = st.p >= 1
  } else {
    st.betaVis = BETA_MAX * clamp01(tt / T_SWEEP)
    st.gammaVis = gammaOf(st.betaVis)
  }
  return st
}

function summaryText(step, st) {
  if (step === 0) {
    if (!st.running && !st.done && st.time === 0) return '车厢中点闪光：地面看，向前和向后的光谁先到车头 / 车尾？点「▶ 演示」'
    if (st.running) {
      const tag = st.frontHit ? '车头 t前 = 4.0 s 接光 —— 两端不同时！' : st.rearHit ? '车尾 t后 = 1.0 s 先接光，车头还在等……' : '光向前的速度 c、向后的速度也 c（不是 c±v）……'
      return `地面系 t = ${st.time.toFixed(2)} s：${tag}`
    }
    return '结论：光速对谁都是 c → 地面系看车尾先、车头后（不同时），车厢系看两端同时（t′ = 2.0 s）—— 同时性是相对的'
  }
  if (step === 1) {
    if (!st.running && !st.done && st.time === 0) return '光钟在高速运动的光钟舱里上下反射 —— 舱内和地面测得的周期一样吗？点「▶ 演示」'
    if (st.running) return `地面钟 t = ${st.tLab.toFixed(2)} s｜舱内钟 τ = ${st.tau.toFixed(2)} s —— 地面看光走斜线（周期 T = γT₀），舱内看光直上直下（T₀）`
    return '结论：舱内测得周期 T₀ = 0.933 s，地面测得 T = γT₀ = 1.556 s（γ = 1.667）—— 运动的钟走慢了：Δt = γ·Δτ'
  }
  if (step === 2) {
    if (!st.running && !st.done && st.time === 0) return 'μ 子静止寿命只有 2.2 μs，凭什么能穿越 10 km 大气层到达地面？点「▶ 演示」'
    if (st.running) return `地面系：飞行用时 t = ${st.tUs.toFixed(1)} μs（寿命膨胀到 34.8 μs）｜μ 子系：大气层收缩为 632 m，用时 t′ = ${st.tauUs.toFixed(2)} μs`
    return '结论：地面系看时间膨胀（34.8 μs）、μ 子系看长度收缩（10 km → 632 m）→ 两套算法存活率同为 38%：都到达地面 ✓'
  }
  if (!st.running && !st.done && st.time === 0) return 'v 越来越接近 c，洛伦兹因子 γ 会怎样？质能方程 E = γm₀c² 说明了什么？点「▶ 演示」'
  if (st.running) return `β = ${st.betaVis.toFixed(3)} → γ = ${st.gammaVis.toFixed(2)}，E = γm₀c² = ${st.gammaVis.toFixed(2)} m₀c²（Eₖ = ${(st.gammaVis - 1).toFixed(2)} m₀c²）`
  return '结论：v→c 时 γ→∞（光速是极限）；E = γm₀c² = E₀ + Eₖ —— 静止物体也蕴含能量 E₀ = m₀c²'
}

/* ============================================================
 * 墨线工具
 * ============================================================ */
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}
function lbl(ctx, text, x, y, { color = INK, fs = 11, weight = 700, align = 'left', font = FONT } = {}) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${font}`
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.fillStyle = color
  ctx.fillText(text, x, y)
  ctx.restore()
}
function tag(ctx, x, y, text, { bg = '#FFF8E7', stroke = '#E6C37A', color = '#8A5A00', fs = 10.5, h = 21, padX = 9 } = {}) {
  ctx.save()
  ctx.font = `800 ${fs}px ${FONT}`
  const w = ctx.measureText(text).width + padX * 2
  rr(ctx, x, y, w, h, h / 2)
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
  ctx.fillText(text, x + padX, y + h / 2 + 0.5)
  ctx.restore()
  return w
}
function card(ctx, x, y, w, h, { fill = '#FFFFFF', stroke = '#CFD8DC', lw = 1.3 } = {}) {
  rr(ctx, x, y, w, h, 10)
  ctx.fillStyle = fill
  ctx.fill()
  ctx.strokeStyle = stroke
  ctx.lineWidth = lw
  ctx.stroke()
}
function fitFs(ctx, s, maxW, fs, weight = 700) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${FONT}`
  const w = ctx.measureText(s).width
  ctx.restore()
  return w > maxW ? Math.max(6.2, (fs * maxW) / w) : fs
}
function threeCards(ctx, list, by = 96) {
  const bh = 42
  list.forEach((b, i) => {
    const x = -300 + i * 202
    rr(ctx, x, by, 196, bh, 8)
    ctx.fillStyle = '#FFFFFF'
    ctx.fill()
    ctx.strokeStyle = '#CFD8DC'
    ctx.lineWidth = 1.2
    ctx.stroke()
    lbl(ctx, b.title, x + 10, by + 13, { fs: fitFs(ctx, b.title, 176, 8.8, 800), weight: 800, color: b.color })
    lbl(ctx, b.t1, x + 10, by + 29, { fs: fitFs(ctx, b.t1, 176, 7.4, 600), weight: 600, color: '#546E7A' })
  })
}
function chipTxt(ctx, text, x, y, { fs = 7.2, color = INK, bg = 'rgba(255,255,255,0.94)', stroke = null, weight = 800, padX = 6 } = {}) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${FONT}`
  const w = ctx.measureText(text).width + padX * 2
  rr(ctx, x - w / 2, y - fs * 0.72, w, fs * 1.5, fs * 0.72)
  ctx.fillStyle = bg
  ctx.fill()
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = 1
    ctx.stroke()
  }
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x, y + 0.4)
  ctx.restore()
}
function arrowLine(ctx, x0, y0, x1, y1, { color = INK, lw = 1.1, head = 3.6, both = false } = {}) {
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = lw
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x0, y0)
  ctx.lineTo(x1, y1)
  ctx.stroke()
  const a = Math.atan2(y1 - y0, x1 - x0)
  const ends = both ? [[x0, y0, 1], [x1, y1, -1]] : [[x1, y1, -1]]
  for (const [x, y, sign] of ends) {
    ctx.beginPath()
    ctx.moveTo(x + Math.cos(a + 0.45) * head * sign, y + Math.sin(a + 0.45) * head * sign)
    ctx.lineTo(x, y)
    ctx.lineTo(x + Math.cos(a - 0.45) * head * sign, y + Math.sin(a - 0.45) * head * sign)
    ctx.stroke()
  }
  ctx.restore()
}
function modPos(v, m) {
  return ((v % m) + m) % m
}
const SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '-': '⁻' }
function sup(n) {
  return String(n).split('').map(c => SUP[c] ?? c).join('')
}
function fmtSci(v, d = 2) {
  if (!Number.isFinite(v) || Math.abs(v) < 1e-12) return '0'
  const e = Math.floor(Math.log10(Math.abs(v)))
  const m = v / Math.pow(10, e)
  return `${m.toFixed(d)}×10${sup(e)}`
}

/* 墨线车厢（侧面）：车身 + 车窗带 + 两只车轮 */
function drawCarriage(ctx, xc, cy, w, h, color) {
  rr(ctx, xc - w / 2, cy - h / 2, w, h, 9)
  ctx.fillStyle = '#F7FAFC'
  ctx.fill()
  ctx.strokeStyle = color
  ctx.lineWidth = 1.6
  ctx.stroke()
  // 车窗带
  rr(ctx, xc - w / 2 + 9, cy - h / 2 + 8, w - 18, 20, 5)
  ctx.fillStyle = '#E1F5FE'
  ctx.fill()
  ctx.strokeStyle = '#90CAF9'
  ctx.lineWidth = 0.9
  ctx.stroke()
  // 车轮
  const wr = 6
  for (const sgn of [-1, 1]) {
    ctx.beginPath()
    ctx.arc(xc + sgn * w * 0.26, cy + h / 2 + 5, wr, 0, Math.PI * 2)
    ctx.fillStyle = '#546E7A'
    ctx.fill()
    ctx.strokeStyle = '#37474F'
    ctx.lineWidth = 1.2
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(xc + sgn * w * 0.26, cy + h / 2 + 5, 2.2, 0, Math.PI * 2)
    ctx.fillStyle = '#ECEFF1'
    ctx.fill()
  }
}

/* 光束（水平）：柔和光晕 + 亮线 + 头部亮点 + 速度标签 chip */
function drawBeamH(ctx, x0, x1, y, color, headSide, chipBg, label = 'c') {
  if (Math.abs(x1 - x0) < 0.6) return
  ctx.save()
  ctx.lineCap = 'round'
  ctx.strokeStyle = color
  ctx.globalAlpha = 0.22
  ctx.lineWidth = 6
  ctx.beginPath()
  ctx.moveTo(x0, y)
  ctx.lineTo(x1, y)
  ctx.stroke()
  ctx.globalAlpha = 1
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.moveTo(x0, y)
  ctx.lineTo(x1, y)
  ctx.stroke()
  ctx.restore()
  const hx = headSide === 'right' ? x1 : x0
  ctx.beginPath()
  ctx.arc(hx, y, 7, 0, Math.PI * 2)
  ctx.fillStyle = color
  ctx.globalAlpha = 0.25
  ctx.fill()
  ctx.globalAlpha = 1
  ctx.beginPath()
  ctx.arc(hx, y, 3.4, 0, Math.PI * 2)
  ctx.fillStyle = color
  ctx.fill()
  ctx.beginPath()
  ctx.arc(hx, y, 1.3, 0, Math.PI * 2)
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  if (label) chipTxt(ctx, label, hx + (headSide === 'right' ? 12 : -12), y - 11, { fs: 7.2, color, bg: chipBg, stroke: color, padX: 4.5 })
}

/* 接收灯：未亮灰色，亮时黄色发光 */
function drawLamp(ctx, x, y, lit, color) {
  if (lit) {
    ctx.beginPath()
    ctx.arc(x, y, 9.5, 0, Math.PI * 2)
    ctx.fillStyle = color
    ctx.globalAlpha = 0.22
    ctx.fill()
    ctx.globalAlpha = 1
  }
  ctx.beginPath()
  ctx.arc(x, y, 4.4, 0, Math.PI * 2)
  ctx.fillStyle = lit ? '#FFD54F' : '#ECEFF1'
  ctx.fill()
  ctx.strokeStyle = lit ? color : '#90A4AE'
  ctx.lineWidth = 1.3
  ctx.stroke()
}

/* 光钟舱（垂直两面镜 + 光脉冲），供步骤②两面板共用 */
function drawClockCab(ctx, xc, cy, w, h, color, opt = {}) {
  const { amp = 14, pulseYOff = 0, trail = null, showPulse = true, label = '' } = opt
  // 车身
  rr(ctx, xc - w / 2, cy - h / 2, w, h, 9)
  ctx.fillStyle = 'rgba(247,250,252,0.96)'
  ctx.fill()
  ctx.strokeStyle = color
  ctx.lineWidth = 1.6
  ctx.stroke()
  // 车顶小窗带
  rr(ctx, xc - w / 2 + 8, cy - h / 2 + 5, w - 16, 11, 4)
  ctx.fillStyle = '#E1F5FE'
  ctx.fill()
  ctx.strokeStyle = '#90CAF9'
  ctx.lineWidth = 0.8
  ctx.stroke()
  // 车轮
  for (const sgn of [-1, 1]) {
    ctx.beginPath()
    ctx.arc(xc + sgn * w * 0.26, cy + h / 2 + 5, 5.5, 0, Math.PI * 2)
    ctx.fillStyle = '#546E7A'
    ctx.fill()
    ctx.strokeStyle = '#37474F'
    ctx.lineWidth = 1.1
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(xc + sgn * w * 0.26, cy + h / 2 + 5, 2, 0, Math.PI * 2)
    ctx.fillStyle = '#ECEFF1'
    ctx.fill()
  }
  // 高反镜（上、下）
  const mw = 40
  for (const [my, hi] of [[cy - amp, false], [cy + amp, true]]) {
    rr(ctx, xc - mw / 2, my - (hi ? 0 : 3), mw, 4, 1.6)
    ctx.fillStyle = '#455A64'
    ctx.fill()
    ctx.strokeStyle = '#263238'
    ctx.lineWidth = 0.8
    ctx.stroke()
    ctx.fillStyle = 'rgba(144,202,249,0.75)'
    ctx.fillRect(xc - mw / 2 + 4, hi ? my + 0.5 : my - 2.5, mw - 8, 1.2)
  }
  // 镜间虚线（光路的几何位置）
  ctx.save()
  ctx.strokeStyle = 'rgba(198,40,40,0.28)'
  ctx.lineWidth = 1
  ctx.setLineDash([2, 3])
  ctx.beginPath()
  ctx.moveTo(xc, cy - amp + 2)
  ctx.lineTo(xc, cy + amp - 2)
  ctx.stroke()
  ctx.restore()
  // 轨迹
  if (trail && trail.length > 1) {
    ctx.save()
    ctx.strokeStyle = 'rgba(229,57,53,0.5)'
    ctx.lineWidth = 1.7
    ctx.lineJoin = 'round'
    ctx.beginPath()
    trail.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])))
    ctx.stroke()
    ctx.restore()
  }
  // 光脉冲
  if (showPulse) {
    const px = xc
    const py = cy + pulseYOff
    ctx.beginPath()
    ctx.arc(px, py, 9, 0, Math.PI * 2)
    ctx.fillStyle = '#E53935'
    ctx.globalAlpha = 0.22
    ctx.fill()
    ctx.globalAlpha = 1
    ctx.beginPath()
    ctx.arc(px, py, 4.2, 0, Math.PI * 2)
    ctx.fillStyle = '#E53935'
    ctx.fill()
    ctx.strokeStyle = '#FFFFFF'
    ctx.lineWidth = 1.1
    ctx.stroke()
  }
  if (label) lbl(ctx, label, xc - w / 2 + 8, cy + h / 2 - 11, { fs: 6.4, color: '#607D8B' })
}

/* ============================================================
 * 步骤① 光速不变与同时性的相对性
 * ============================================================ */
function drawStep0(ctx, st) {
  const tt = st.time
  const { beta, cpx, vpx, XC0, L, tRear, tFront } = S0
  const xc = XC0 + vpx * tt

  /* ---------- 面板 A：地面参考系 ---------- */
  card(ctx, -300, -138, 600, 156)
  lbl(ctx, '地面参考系（站台上静止的人看）', -290, -127, { fs: 8.4, weight: 800, color: C_BLUE })
  lbl(ctx, `地面钟 t = ${tt.toFixed(2)} s`, 290, -127, { fs: 8.4, weight: 800, color: C_RED, align: 'right' })

  const railY = -16
  ctx.strokeStyle = '#90A4AE'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(-294, railY)
  ctx.lineTo(86, railY)
  ctx.stroke()
  ctx.strokeStyle = '#B0BEC5'
  ctx.lineWidth = 1
  for (let x = -290; x <= 82; x += 24) {
    ctx.beginPath()
    ctx.moveTo(x, railY)
    ctx.lineTo(x - 3, railY + 6)
    ctx.stroke()
  }
  lbl(ctx, '站台（地面）', -294, 8, { fs: 6.6, color: '#78909C', align: 'left' })

  const cyA = -64
  const lightY = cyA + 14
  // 车厢
  drawCarriage(ctx, xc, cyA, L, 66, C_BLUE)
  // 速度箭头
  arrowLine(ctx, xc - 20, cyA - 44, xc + 22, cyA - 44, { color: C_BLUE, lw: 1.6, head: 4 })
  lbl(ctx, `v = ${beta}c`, xc + 26, cyA - 44, { fs: 7.6, weight: 800, color: C_BLUE })
  // 闪光灯（车厢中点）
  ctx.beginPath()
  ctx.arc(xc, lightY, 4.6, 0, Math.PI * 2)
  ctx.fillStyle = tt < 0.2 ? '#FFD54F' : '#FFE082'
  ctx.fill()
  ctx.strokeStyle = '#F9A825'
  ctx.lineWidth = 1.2
  ctx.stroke()

  const xRearLamp = xc - L / 2 + 4
  const xFrontLamp = xc + L / 2 - 4
  // 后向光束（向左，橙色）
  if (tt < tRear) {
    const xh = Math.max(XC0 - cpx * tt, xRearLamp)
    drawBeamH(ctx, xh, XC0, lightY, C_ORANGE, 'left', '#FFF3E0')
  }
  // 前向光束（向右，红色）
  if (tt < tFront) {
    const xh = Math.min(XC0 + cpx * tt, xFrontLamp)
    drawBeamH(ctx, XC0, xh, lightY, C_RED, 'right', '#FFEBEE')
  }
  drawLamp(ctx, xRearLamp, lightY, st.rearHit, C_ORANGE)
  drawLamp(ctx, xFrontLamp, lightY, st.frontHit, C_RED)

  // 底部状态 chip
  chipTxt(ctx, st.rearHit ? `车尾：t后 = ${tRear.toFixed(1)} s 接光 ✓` : '车尾：尚未接光', -196, 7, { fs: 7.2, color: st.rearHit ? C_ORANGE : '#78909C', bg: st.rearHit ? '#FFF3E0' : '#FFFFFF', stroke: st.rearHit ? '#FFB74D' : '#CFD8DC' })
  chipTxt(ctx, st.frontHit ? `车头：t前 = ${tFront.toFixed(1)} s 接光 ✓` : '车头：尚未接光', 8, 7, { fs: 7.2, color: st.frontHit ? C_RED : '#78909C', bg: st.frontHit ? '#FFEBEE' : '#FFFFFF', stroke: st.frontHit ? '#EF9A9A' : '#CFD8DC' })

  // 右侧要点卡
  card(ctx, 94, -116, 198, 116, { fill: '#FFFDF8', stroke: '#E6C37A' })
  lbl(ctx, '光速不变：c 对谁都是 c', 104, -103, { fs: 8.6, weight: 800, color: C_PURPLE })
  const lines0 = [
    '• 向前：光速 = c（不是 c + v）',
    '• 向后：光速 = c（不是 c − v）',
    '• 光速与光源的运动无关',
    '• 车厢系：两端同时接光 t′ = 2.0 s',
    '• 地面系：车尾 t后 = 1.0 s 先接光，',
    '    车头 t前 = 4.0 s 后接光',
  ]
  lines0.forEach((l, i) => lbl(ctx, l, 104, -86 + i * 13.6, { fs: fitFs(ctx, l, 180, 7.2, 600), weight: 600, color: '#455A64' }))
  lbl(ctx, '→ 同时性是相对的！', 104, -7, { fs: 8.0, weight: 800, color: C_RED })

  /* ---------- 面板 B：车厢参考系 ---------- */
  card(ctx, -300, 24, 600, 122)
  lbl(ctx, '车厢参考系（随车厢一起运动的人看）', -290, 36, { fs: 8.4, weight: 800, color: C_TEAL })
  lbl(ctx, `车厢钟 t′ = τ = ${st.tau.toFixed(2)} s`, 290, 36, { fs: 8.4, weight: 800, color: C_TEAL, align: 'right' })
  lbl(ctx, '车厢静止，地面以 0.6c 向左掠过；光向左右的速度都是 c，走相同距离', -290, 50, { fs: 7.0, weight: 600, color: '#546E7A' })

  const xcB = -70
  const cyB = 88
  const lightYB = cyB + 14
  const gY = 133
  ctx.strokeStyle = '#90A4AE'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(-294, gY)
  ctx.lineTo(70, gY)
  ctx.stroke()
  // 地面刻度向左滑动
  ctx.strokeStyle = '#90A4AE'
  ctx.lineWidth = 1.4
  for (let k = 0; k < 6; k++) {
    const x = -286 + modPos(k * 58 - vpx * tt, 348)
    ctx.beginPath()
    ctx.moveTo(x, gY + 1)
    ctx.lineTo(x, gY + 7)
    ctx.stroke()
  }
  lbl(ctx, '地面 ← 0.6c', -290, 140, { fs: 6.8, color: '#78909C' })

  drawCarriage(ctx, xcB, cyB, S0.L0, 62, C_TEAL)
  // 车厢内闪光灯与两端接收灯
  ctx.beginPath()
  ctx.arc(xcB, lightYB, 4.6, 0, Math.PI * 2)
  ctx.fillStyle = '#FFE082'
  ctx.fill()
  ctx.strokeStyle = '#F9A825'
  ctx.lineWidth = 1.2
  ctx.stroke()
  const xRL = xcB - S0.L0 / 2 + 4
  const xFL = xcB + S0.L0 / 2 - 4
  const tauH = S0.tauHalf
  if (st.tau < tauH) {
    const d = cpx * st.tau
    drawBeamH(ctx, Math.max(xcB - d, xRL), xcB, lightYB, C_ORANGE, 'left', '#FFF3E0')
    drawBeamH(ctx, xcB, Math.min(xcB + d, xFL), lightYB, C_RED, 'right', '#FFEBEE')
  }
  const both = st.tau >= tauH
  drawLamp(ctx, xRL, lightYB, both, C_ORANGE)
  drawLamp(ctx, xFL, lightYB, both, C_RED)
  chipTxt(ctx, both ? `两端同时接光 ✓ t′ = ${tauH.toFixed(1)} s` : `光程相同 → 同时到达（t′ = ${tauH.toFixed(1)} s）`, xcB, 140, { fs: 7.2, color: both ? C_TEAL : '#546E7A', bg: both ? '#E0F7FA' : '#FFFFFF', stroke: both ? '#4DD0E1' : '#CFD8DC' })

  // 右侧要点卡
  card(ctx, 46, 56, 246, 76, { fill: '#F6FCFD', stroke: '#80DEEA' })
  lbl(ctx, '车厢系看到的现象', 56, 67, { fs: 8.2, weight: 800, color: C_TEAL })
  const linesB = [
    '• 光向左、向右的速度都是 c',
    '• 两端同时接光：t′ = L₀/(2c) = 2.0 s ✓',
    '• 地面系却看到：车尾先、车头后',
  ]
  linesB.forEach((l, i) => lbl(ctx, l, 56, 83 + i * 15.5, { fs: fitFs(ctx, l, 228, 7.2, 600), weight: 600, color: '#455A64' }))
}

/* ============================================================
 * 步骤② 时间膨胀（光钟）
 * ============================================================ */
function clockYOff(tau) {
  // 三角波：τ=0 → +amp（下镜）；τ=half → −amp（上镜）；τ=2·half → 回到下镜
  const u = (tau / S1.half) % 2
  const v = u < 1 ? 1 - 2 * u : -1 + 2 * (u - 1)
  return S1.amp * v
}

function drawStep1(ctx, st) {
  const tt = st.time
  const { gamma, vpx, XC0, tauTick, tTick, half } = S1

  /* ---------- 面板 A：地面参考系 ---------- */
  card(ctx, -300, -138, 600, 148)
  lbl(ctx, '地面参考系（实验室）：光钟随舱以 v = 0.8c 向右运动', -290, -127, { fs: 8.2, weight: 800, color: C_BLUE })
  lbl(ctx, `地面钟 t = ${st.tLab.toFixed(2)} s`, 290, -127, { fs: 8.4, weight: 800, color: C_RED, align: 'right' })
  lbl(ctx, '光在舱内上下反射；地面上看光走斜线（路径更长）——光速仍为 c，所以周期更长：T = γT₀', -290, -112, { fs: 7.0, weight: 600, color: '#546E7A' })

  const railY = -8
  ctx.strokeStyle = '#90A4AE'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(-294, railY)
  ctx.lineTo(294, railY)
  ctx.stroke()
  ctx.strokeStyle = '#B0BEC5'
  ctx.lineWidth = 1
  for (let x = -290; x <= 290; x += 26) {
    ctx.beginPath()
    ctx.moveTo(x, railY)
    ctx.lineTo(x - 3, railY + 5)
    ctx.stroke()
  }
  const cyA = -55
  const xc = XC0 + vpx * tt
  const tau = tt / gamma
  // 轨迹：地面系看光走之字形斜线
  const trail = []
  const n = Math.max(2, Math.min(480, Math.ceil(tt / 0.035)))
  for (let i = 0; i <= n; i++) {
    const tp = (tt * i) / n
    trail.push([XC0 + vpx * tp, cyA + clockYOff(tp / gamma)])
  }
  drawClockCab(ctx, xc, cyA, S1.cw, S1.ch, C_BLUE, { amp: S1.amp, pulseYOff: clockYOff(tau), trail, label: '光钟舱' })
  arrowLine(ctx, xc - 18, cyA - 46, xc + 22, cyA - 46, { color: C_BLUE, lw: 1.6, head: 4 })
  lbl(ctx, 'v = 0.8c', xc - 23, cyA - 46, { fs: 7.6, weight: 800, color: C_BLUE, align: 'right' })

  /* ---------- 面板 B：舱内参考系 ---------- */
  card(ctx, -300, 16, 600, 130)
  lbl(ctx, '舱内参考系（随舱运动）：光钟静止，光竖直上下反射', -290, 28, { fs: 8.2, weight: 800, color: C_TEAL })
  lbl(ctx, `舱内钟 τ = ${st.tau.toFixed(2)} s`, 290, 28, { fs: 8.4, weight: 800, color: C_TEAL, align: 'right' })
  lbl(ctx, `光直上直下，光程 = 2h → 周期 T₀ = 2h/c = ${tauTick.toFixed(3)} s（固有时，最短）`, -290, 41, { fs: 7.0, weight: 600, color: '#546E7A' })

  const xcB = -104
  const cyB = 86
  const railB = 129
  ctx.strokeStyle = '#90A4AE'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(-294, railB)
  ctx.lineTo(40, railB)
  ctx.stroke()
  // 地面刻度向左掠过
  ctx.strokeStyle = '#90A4AE'
  ctx.lineWidth = 1.4
  for (let k = 0; k < 6; k++) {
    const x = -290 + modPos(k * 56 - vpx * tt, 336)
    ctx.beginPath()
    ctx.moveTo(x, railB + 1)
    ctx.lineTo(x, railB + 7)
    ctx.stroke()
  }
  lbl(ctx, '地面 ← 0.8c', -290, 140, { fs: 6.8, color: '#78909C' })
  drawClockCab(ctx, xcB, cyB, S1.cw, S1.ch, C_TEAL, { amp: S1.amp, pulseYOff: clockYOff(st.tau), label: '光钟舱（静止）' })

  // 右侧对比卡
  card(ctx, -36, 48, 328, 84, { fill: '#F6FCFD', stroke: '#80DEEA' })
  lbl(ctx, '同一只光钟，两个参考系', -26, 60, { fs: 8.6, weight: 800, color: C_PURPLE })
  lbl(ctx, `舱内（固有时）：光直上直下，T₀ = 2h/c = ${tauTick.toFixed(3)} s`, -26, 77, { fs: fitFs(ctx, `舱内（固有时）：光直上直下，T₀ = 2h/c = ${tauTick.toFixed(3)} s`, 306, 7.4, 600), weight: 600, color: '#455A64' })
  lbl(ctx, `地面：光走斜线，斜程 = γ·2h → T = γT₀ = ${tTick.toFixed(3)} s`, -26, 93, { fs: fitFs(ctx, `地面：光走斜线，斜程 = γ·2h → T = γT₀ = ${tTick.toFixed(3)} s`, 306, 7.4, 600), weight: 600, color: '#455A64' })
  lbl(ctx, `T / T₀ = γ = ${gamma.toFixed(3)} —— 运动的钟走慢了：Δt = γ·Δτ`, -26, 115, { fs: 8.4, weight: 800, color: C_RED })
  // 半周期提示（慢动单位）
  lbl(ctx, `（慢动示意：半周期 h/c = ${half.toFixed(2)} s）`, 290, 62, { fs: 6.4, weight: 600, color: '#90A4AE', align: 'right' })
}

/* ============================================================
 * 步骤③ 长度收缩（μ 子穿越大气层）
 * ============================================================ */
function drawMuon(ctx, x, y) {
  ctx.beginPath()
  ctx.arc(x, y, 10, 0, Math.PI * 2)
  ctx.fillStyle = '#6A1B9A'
  ctx.globalAlpha = 0.22
  ctx.fill()
  ctx.globalAlpha = 1
  ctx.beginPath()
  ctx.arc(x, y, 5.4, 0, Math.PI * 2)
  ctx.fillStyle = '#6A1B9A'
  ctx.fill()
  ctx.strokeStyle = '#FFFFFF'
  ctx.lineWidth = 1.1
  ctx.stroke()
  lbl(ctx, 'μ', x, y + 0.4, { fs: 6.6, weight: 800, color: '#FFFFFF', align: 'center' })
}

function drawStep2(ctx, st) {
  const p = st.p
  const gm = MU.gamma

  /* ---------- 面板 A：地面参考系 ---------- */
  card(ctx, -300, -138, 600, 156)
  lbl(ctx, '地面参考系：大气层厚 L₀ = 10 km，μ 子以 v = 0.998c 飞向地面', -290, -127, { fs: 8.2, weight: 800, color: C_BLUE })
  lbl(ctx, `地面钟 t = ${st.tUs.toFixed(1)} μs`, 290, -127, { fs: 8.4, weight: 800, color: C_RED, align: 'right' })
  lbl(ctx, 'μ 子静止寿命只有 τ₀ = 2.2 μs —— 按经典计算它飞不到 1 km，可是地面确实测到了 μ 子！', -290, -112, { fs: 7.0, weight: 600, color: '#546E7A' })

  const yTop = -100
  const yG = 0
  const ax = -278
  // 高度坐标轴
  ctx.strokeStyle = '#90A4AE'
  ctx.lineWidth = 1.1
  ctx.beginPath()
  ctx.moveTo(ax, yTop - 2)
  ctx.lineTo(ax, yG + 2)
  ctx.stroke()
  for (const km of [0, 2, 4, 6, 8, 10]) {
    const y = yG - (km / 10) * (yG - yTop)
    ctx.strokeStyle = '#90A4AE'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(ax - 4, y)
    ctx.lineTo(ax, y)
    ctx.stroke()
    lbl(ctx, km === 10 ? '10 km' : String(km), ax - 6, y, { fs: 6.4, weight: 600, color: '#78909C', align: 'right' })
    if (km > 0) {
      ctx.save()
      ctx.strokeStyle = 'rgba(144,164,174,0.3)'
      ctx.setLineDash([2, 3])
      ctx.beginPath()
      ctx.moveTo(ax, y)
      ctx.lineTo(36, y)
      ctx.stroke()
      ctx.restore()
    }
  }

  // 地面带
  ctx.fillStyle = '#D7CCC8'
  ctx.fillRect(-270, yG, 306, 8)
  ctx.strokeStyle = '#8D6E63'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(-270, yG)
  ctx.lineTo(36, yG)
  ctx.stroke()
  lbl(ctx, '地面', 28, yG + 4, { fs: 6.4, weight: 700, color: '#5D4037', align: 'right' })

  // μ 子下落轨迹
  const mx = -70
  const my = yTop + p * (yG - yTop)
  ctx.strokeStyle = 'rgba(106,27,154,0.28)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(mx, yTop)
  ctx.lineTo(mx, my)
  ctx.stroke()
  if (p > 0.005 && p < 0.995) {
    // 下落方向小箭头
    arrowLine(ctx, mx + 12, my - 10, mx + 12, my + 2, { color: '#6A1B9A', lw: 1.3, head: 3.2 })
  }
  drawMuon(ctx, mx, my)
  lbl(ctx, 'μ 子 v = 0.998c', mx + 10, yTop + 8, { fs: 7.0, weight: 700, color: C_PURPLE })
  if (st.arrived) {
    chipTxt(ctx, '到达地面 ✓ 33.4 μs < 34.8 μs', -140, 13, { fs: 7.4, color: '#2E7D32', bg: '#E8F5E9', stroke: '#A5D6A7' })
  } else if (p > 0.02) {
    chipTxt(ctx, `下落中…… 已用 t = ${st.tUs.toFixed(1)} μs`, -140, 13, { fs: 7.2, color: C_PURPLE, bg: '#FFFFFF', stroke: '#CE93D8' })
  }

  // 右侧数据卡
  card(ctx, 46, -112, 246, 110, { fill: '#F8FBFF', stroke: '#BBDEFB' })
  lbl(ctx, '地面系：μ 子寿命被拉长了', 56, -101, { fs: 8.6, weight: 800, color: C_BLUE })
  const la = [
    '• 静止寿命 τ₀ = 2.2 μs',
    `• γ = 1/√(1−0.998²) = ${gm.toFixed(2)}`,
    `• 地面测得寿命 γτ₀ = ${MU.labLifetimeUs.toFixed(1)} μs`,
    `• 穿越 10 km 用时 t = ${MU.labTravelUs.toFixed(1)} μs < ${MU.labLifetimeUs.toFixed(1)} μs ✓`,
    `• 存活率 e^(−0.960) ≈ ${(MU.probRel * 100).toFixed(0)}%`,
    `• 经典预期仅 ${fmtSci(MU.probClassical, 1)}（几乎全衰变）`,
  ]
  la.forEach((l, i) => lbl(ctx, l, 56, -85 + i * 14.6, { fs: fitFs(ctx, l, 228, 7.3, 600), weight: 600, color: i >= 4 ? C_PURPLE : '#455A64' }))

  /* ---------- 面板 B：μ 子参考系 ---------- */
  card(ctx, -300, 24, 600, 122)
  lbl(ctx, 'μ 子参考系（μ 子静止）：整个大气层迎面冲来', -290, 35, { fs: 8.2, weight: 800, color: C_TEAL })
  lbl(ctx, `μ 子钟 t′ = ${st.tauUs.toFixed(2)} μs`, 290, 35, { fs: 8.4, weight: 800, color: C_TEAL, align: 'right' })
  lbl(ctx, `大气层收缩为 L = L₀/γ = 10 km ÷ ${gm.toFixed(2)} = ${Math.round(MU.shipThicknessM)} m（只沿运动方向收缩）`, -290, 48, { fs: 7.0, weight: 600, color: '#546E7A' })

  const ymu = 96
  const thick = 45
  const yg0 = ymu + thick // 141
  const yg = yg0 - p * thick // 地面向上（朝 μ 子）移动
  const sx0 = -248
  const sx1 = 36
  // 大气层（收缩后的薄层）
  rr(ctx, sx0, yg - thick, sx1 - sx0, thick, 4)
  ctx.fillStyle = 'rgba(129,212,250,0.36)'
  ctx.fill()
  ctx.strokeStyle = '#29B6F6'
  ctx.lineWidth = 1.2
  ctx.stroke()
  // 云朵（随层移动）
  ctx.fillStyle = 'rgba(255,255,255,0.85)'
  for (const [cxo, cyo, r] of [[-210, 14, 10], [-206, 20, 8], [-120, 26, 12], [-114, 33, 9], [-30, 16, 9]]) {
    ctx.beginPath()
    ctx.arc(cxo, yg - thick + cyo, r * 0.55, 0, Math.PI * 2)
    ctx.fill()
  }
  lbl(ctx, '大气层（收缩后）', sx0 + 4, yg - thick + 10, { fs: 6.4, weight: 700, color: '#01579B' })
  // 地面
  ctx.strokeStyle = '#6D4C41'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(sx0 - 4, yg)
  ctx.lineTo(sx1 + 4, yg)
  ctx.stroke()
  lbl(ctx, '地面', sx1 - 2, yg - 6, { fs: 6.4, weight: 700, color: '#5D4037', align: 'right' })
  // 距离标尺（632 m）
  ctx.strokeStyle = '#00838F'
  ctx.lineWidth = 1.1
  arrowLine(ctx, -262, ymu, -262, yg0, { color: '#00838F', lw: 1.1, head: 3, both: true })
  ctx.save()
  ctx.translate(-268, (ymu + yg0) / 2)
  ctx.rotate(-Math.PI / 2)
  lbl(ctx, '收缩后 632 m', 0, 0, { fs: 6.6, weight: 700, color: C_TEAL, align: 'center' })
  ctx.restore()

  drawMuon(ctx, -100, ymu)
  lbl(ctx, 'μ 子（静止）τ₀ = 2.2 μs', -56, ymu - 12, { fs: 7.0, weight: 700, color: C_PURPLE })

  // 右侧数据卡
  card(ctx, 52, 58, 240, 82, { fill: '#F6FCFD', stroke: '#80DEEA' })
  lbl(ctx, 'μ 子系：大气层缩短了', 62, 69, { fs: 8.6, weight: 800, color: C_TEAL })
  const lb = [
    `• 收缩后厚度 L = ${Math.round(MU.shipThicknessM)} m（= 10 km ÷ γ）`,
    `• 用时 t′ = L/(0.998c) = ${MU.shipTravelUs.toFixed(2)} μs < 2.2 μs ✓`,
    `• 存活率 e^(−0.960) ≈ ${(MU.probRel * 100).toFixed(0)}%（与地面系一致）`,
  ]
  lb.forEach((l, i) => lbl(ctx, l, 62, 84 + i * 15, { fs: fitFs(ctx, l, 222, 7.3, 600), weight: 600, color: i === 2 ? C_RED : '#455A64' }))

  if (st.arrived) {
    chipTxt(ctx, '地面撞上 μ 子 ✓ t′ = 2.11 μs', -120, 131, { fs: 7.4, color: '#2E7D32', bg: '#E8F5E9', stroke: '#A5D6A7' })
  } else if (p > 0.02) {
    chipTxt(ctx, `大气层迎面冲来…… t′ = ${st.tauUs.toFixed(2)} μs`, -120, 131, { fs: 7.2, color: C_TEAL, bg: '#FFFFFF', stroke: '#80DEEA' })
  }
}

/* ============================================================
 * 步骤④ 洛伦兹因子 γ–β 曲线与质能方程
 * ============================================================ */
const xOfBeta = b => PLOT.x0 + b * (PLOT.x1 - PLOT.x0)
const yOfGamma = g => PLOT.y1 - ((Math.min(g, GMAX) - 1) / (GMAX - 1)) * (PLOT.y1 - PLOT.y0)

function drawStep3(ctx, st) {
  const bv = st.betaVis
  const gv = st.gammaVis

  /* ---------- 左：γ–β 曲线 ---------- */
  card(ctx, -300, -138, 360, 214)
  lbl(ctx, '洛伦兹因子 γ = 1/√(1 − β²)', -290, -127, { fs: 9.0, weight: 800, color: C_PURPLE })

  // 网格 & 纵轴刻度
  for (const g of [1, 5, 10, 15, 20]) {
    const y = yOfGamma(g)
    ctx.save()
    ctx.strokeStyle = 'rgba(144,164,174,0.32)'
    ctx.lineWidth = 0.9
    if (g > 1) ctx.setLineDash([2, 3])
    ctx.beginPath()
    ctx.moveTo(PLOT.x0, y)
    ctx.lineTo(PLOT.x1, y)
    ctx.stroke()
    ctx.restore()
  }
  // 坐标轴
  ctx.strokeStyle = '#90A4AE'
  ctx.lineWidth = 1.3
  ctx.beginPath()
  ctx.moveTo(PLOT.x0, PLOT.y0 - 3)
  ctx.lineTo(PLOT.x0, PLOT.y1)
  ctx.lineTo(PLOT.x1, PLOT.y1)
  ctx.stroke()
  for (const g of [1, 5, 10, 15, 20]) {
    lbl(ctx, String(g), PLOT.x0 - 5, yOfGamma(g), { fs: 6.2, weight: 600, color: '#78909C', align: 'right' })
  }
  for (let b = 0; b <= 1.0001; b += 0.2) {
    const x = xOfBeta(b)
    ctx.strokeStyle = '#90A4AE'
    ctx.lineWidth = 1.1
    ctx.beginPath()
    ctx.moveTo(x, PLOT.y1)
    ctx.lineTo(x, PLOT.y1 + 2.5)
    ctx.stroke()
    lbl(ctx, b.toFixed(1), x, PLOT.y1 + 9, { fs: 6.2, weight: 600, color: '#78909C', align: 'center' })
  }
  lbl(ctx, 'γ', PLOT.x0 - 5, PLOT.y0 - 11, { fs: 8.0, weight: 800, color: '#78909C' })
  lbl(ctx, 'β = v/c →', PLOT.x1, PLOT.y1 + 21, { fs: 7.2, weight: 700, color: '#78909C', align: 'right' })

  // 渐近线 β = 1
  ctx.save()
  ctx.strokeStyle = '#EF9A9A'
  ctx.lineWidth = 1.3
  ctx.setLineDash([3, 2.5])
  ctx.beginPath()
  ctx.moveTo(xOfBeta(1), PLOT.y0 - 2)
  ctx.lineTo(xOfBeta(1), PLOT.y1)
  ctx.stroke()
  ctx.restore()
  lbl(ctx, 'β = 1（光速极限）', xOfBeta(1) - 10, PLOT.y0 + 7, { fs: 6.9, weight: 800, color: C_RED, align: 'right' })

  // 曲线（逐点画出：β 从 0 扫到 bv）
  ctx.save()
  ctx.strokeStyle = C_PURPLE
  ctx.lineWidth = 2.4
  ctx.lineJoin = 'round'
  ctx.beginPath()
  let started = false
  const stepsN = 520
  for (let i = 0; i <= stepsN; i++) {
    const b = (bv * i) / stepsN
    const g = gammaOf(b)
    if (g > GMAX + 0.3) break
    const x = xOfBeta(b)
    const y = yOfGamma(g)
    if (!started) {
      ctx.moveTo(x, y)
      started = true
    } else ctx.lineTo(x, y)
  }
  ctx.stroke()
  ctx.restore()

  // 常用档位圆点
  for (const p of [0.6, 0.8, 0.9, 0.99, 0.999]) {
    if (bv < p - 0.0005) continue
    const g = gammaOf(p)
    if (g > GMAX) continue
    ctx.beginPath()
    ctx.arc(xOfBeta(p), yOfGamma(g), 2.8, 0, Math.PI * 2)
    ctx.fillStyle = '#FFFFFF'
    ctx.fill()
    ctx.strokeStyle = C_PURPLE
    ctx.lineWidth = 1.3
    ctx.stroke()
  }

  // 当前点标记
  const mx = xOfBeta(bv)
  const my = yOfGamma(gv)
  const pulse = 0.5 + 0.5 * Math.sin(st.time * 7)
  ctx.beginPath()
  ctx.arc(mx, my, 8 + 2.5 * pulse, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(198,40,40,0.18)'
  ctx.fill()
  ctx.beginPath()
  ctx.arc(mx, my, 4.3, 0, Math.PI * 2)
  ctx.fillStyle = C_RED
  ctx.fill()
  ctx.strokeStyle = '#FFFFFF'
  ctx.lineWidth = 1.4
  ctx.stroke()
  const chipTxtCur = `β = ${bv.toFixed(3)} → γ = ${gv.toFixed(2)}`
  ctx.save()
  ctx.font = `800 7.3px ${FONT}`
  const cw = ctx.measureText(chipTxtCur).width + 14
  ctx.restore()
  // 标记爬到陡升段顶部（β→1）时：标签放到标记正下方并留在“速查表”右侧；否则放在标记上方（优先右侧，贴边则改左侧）
  let cxc
  let cyc
  if (my - 17 < PLOT.y0 + 13) {
    cyc = my + 18
    cxc = Math.min(Math.max(mx - cw / 2 - 12, -76 + cw / 2), PLOT.x1 - cw / 2 - 8)
  } else {
    cyc = my - 15.5
    cxc = mx + cw / 2 + 10
    if (cxc + cw / 2 > PLOT.x1 + 14) cxc = mx - cw / 2 - 10
    cxc = Math.max(cxc, PLOT.x0 + cw / 2 + 2)
  }
  cyc = Math.max(PLOT.y0 + 12, Math.min(PLOT.y1 - 12, cyc))
  chipTxt(ctx, chipTxtCur, cxc, cyc, { fs: 7.3, color: '#FFFFFF', bg: C_RED, weight: 800, padX: 7 })

  // 曲线左上方空区：β→γ 速查表
  card(ctx, -266, -100, 186, 78, { fill: 'rgba(255,255,255,0.95)', stroke: '#D1C4E9', lw: 1.1 })
  lbl(ctx, 'β → γ 速查（★ 本课常考）', -258, -89, { fs: 7.8, weight: 800, color: C_PURPLE })
  const rows = [
    '0.6c → γ = 1.25　｜　0.8c → 1.67',
    '0.9c → γ = 2.29　｜　0.99c → 7.09',
    '0.999c → γ = 22.37　｜　β→1：γ→∞',
  ]
  rows.forEach((l, i) => lbl(ctx, l, -258, -72 + i * 15, { fs: 7.15, weight: 600, color: '#455A64' }))

  /* ---------- 右：质能方程卡 ---------- */
  card(ctx, 70, -138, 230, 214, { fill: '#FFFDF8', stroke: '#E6C37A' })
  lbl(ctx, '质能方程', 84, -125, { fs: 10.0, weight: 800, color: C_PURPLE })
  lbl(ctx, 'E = γm₀c²', 84, -101, { fs: 17.0, weight: 800, color: C_RED })
  lbl(ctx, 'E₀ = m₀c²（静止能量）', 84, -80, { fs: 7.9, weight: 600, color: '#455A64' })
  lbl(ctx, 'Eₖ = (γ − 1)m₀c²（动能）', 84, -67, { fs: 7.9, weight: 600, color: '#455A64' })
  ctx.strokeStyle = '#EFE0B8'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(84, -57)
  ctx.lineTo(286, -57)
  ctx.stroke()
  lbl(ctx, `当前 β = ${bv.toFixed(3)} → γ = ${gv.toFixed(2)}`, 84, -44, { fs: 8.4, weight: 800, color: C_PURPLE })
  lbl(ctx, `E = ${gv.toFixed(2)} m₀c²`, 84, -27, { fs: 9.2, weight: 800, color: C_RED })
  lbl(ctx, `Eₖ = ${(gv - 1).toFixed(2)} m₀c²（占 ${((1 - 1 / gv) * 100).toFixed(0)}%）`, 84, -12, { fs: 8.0, weight: 700, color: C_ORANGE })
  ctx.strokeStyle = '#EFE0B8'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(84, -2)
  ctx.lineTo(286, -2)
  ctx.stroke()
  lbl(ctx, '以 1 kg 物质为例：', 84, 11, { fs: 7.7, weight: 700, color: '#546E7A' })
  lbl(ctx, `E₀ = ${fmtSci(E_REST_1KG, 2)} J`, 84, 26, { fs: 8.0, weight: 700, color: '#455A64' })
  lbl(ctx, `Eₖ = ${fmtSci((gv - 1) * E_REST_1KG, 2)} J`, 84, 40, { fs: 8.0, weight: 800, color: C_RED })
  lbl(ctx, 'v→c 时 γ→∞、E→∞：有静质量的', 84, 55, { fs: 7.2, weight: 600, color: '#546E7A' })
  lbl(ctx, '物体永远达不到光速（光速是极限）', 84, 67, { fs: 7.2, weight: 600, color: '#546E7A' })

  /* ---------- 底部三张卡 ---------- */
  threeCards(ctx, [
    { title: 'γ = 1/√(1 − β²)', t1: '0.6c→1.25；0.8c→1.67；0.9c→2.29；0.99c→7.09', color: C_PURPLE },
    { title: 'Δt = γ·Δτ（钟慢）', t1: '运动的钟走慢：固有时 Δτ 最短', color: C_ORANGE },
    { title: 'L = L₀ / γ（尺缩）', t1: '只沿运动方向收缩：固有长度 L₀ 最长', color: C_TEAL },
  ], 96)
}

/* ============================================================
 * 整帧绘制
 * ============================================================ */
function drawScene(ctx, R, st, step) {
  const W = R.W
  const H = R.H
  ctx.fillStyle = '#F8FAFC'
  ctx.fillRect(-W / 2, -H / 2, W, H)
  const sky = ctx.createLinearGradient(0, -190, 0, 120)
  sky.addColorStop(0, '#F1F7FB')
  sky.addColorStop(1, '#F9FCFE')
  ctx.fillStyle = sky
  ctx.fillRect(-310, -190, 620, 310)

  lbl(ctx, '狭义相对论 · 实验演示', -300, -177, { color: INK, fs: 15, weight: 800 })
  tag(ctx, -300, -166, STEPS[step].name, { bg: '#E1F5FE', stroke: '#81D4FA', color: '#01579B', fs: 9.4, h: 21 })

  if (step === 0) drawStep0(ctx, st)
  else if (step === 1) drawStep1(ctx, st)
  else if (step === 2) drawStep2(ctx, st)
  else drawStep3(ctx, st)

  /* 底部总结胶囊（长句自动缩字号） */
  const sum = summaryText(step, st)
  ctx.save()
  ctx.font = `700 10.5px ${FONT}`
  const rawW = ctx.measureText(sum).width
  const sumFs = rawW + 30 > 586 ? Math.max(6.4, (10.5 * (586 - 30)) / rawW) : 10.5
  ctx.font = `700 ${sumFs}px ${FONT}`
  const sumW = Math.min(586, ctx.measureText(sum).width + 30)
  ctx.restore()
  chip(ctx, 0, 172, sumW, 24, sum, {
    fill: 'rgba(255,255,255,0.95)',
    stroke: 'rgba(120,144,156,0.45)',
    color: '#37474F',
    fs: sumFs,
  })
}

/* ============================================================
 * 主组件
 * ============================================================ */
export default function RelativityScene() {
  const compact = useCompactUI()
  const [portrait, setPortrait] = useState(() => typeof window !== 'undefined' && window.innerHeight > window.innerWidth)
  useEffect(() => {
    const onResize = () => setPortrait(window.innerHeight > window.innerWidth)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const initialTab = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === '2' ? 2 : 1
  const [tab, setTab] = useState(initialTab)
  const [labKey, setLabKey] = useState(0)
  const S = useRef({ tab: initialTab, step: 0, t: 0, run: false })
  const canvasRef = useRef(null)
  const animRef = useRef(0)
  const lastKey = useRef('')
  const [, setTick] = useState(0)
  const bump = () => setTick(x => x + 1)

  useEffect(() => {
    if (tab !== 1) return undefined
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    const R = { W: DESIGN_W, H: DESIGN_H, k: 1 }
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
    const loop = now => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      const s = S.current
      if (s.run) {
        s.t += dt
        const dur = DUR[s.step] || 0
        if (s.t >= dur) s.t = dur
      }
      const st = demoState(s.step, s.t, s.run)
      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.restore()
      ctx.save()
      ctx.translate(R.W / 2, R.H / 2)
      drawScene(ctx, R, st, s.step)
      ctx.restore()

      // 侧栏刷新键（运行态随状态变化刷新）
      let key
      const mode = st.done ? 'd' : st.running ? 'r' : 'i'
      if (s.step === 0) key = `0|${mode}|${st.rearHit ? 1 : 0}${st.frontHit ? 1 : 0}`
      else if (s.step === 1) key = `1|${mode}|${Math.floor(st.tLab * 10)}`
      else if (s.step === 2) key = `2|${mode}|${Math.round(st.p * 40)}`
      else key = `3|${mode}|${st.betaVis.toFixed(3)}`
      if (key !== lastKey.current) {
        lastKey.current = key
        // 同步提交本帧快照：侧栏读数与画布画出的数值永远取自同一时刻，不差一帧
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
    '▶ 演示：车厢中点闪光（光速不变）',
    '▶ 演示：光钟舱以 0.8c 运动（钟慢）',
    '▶ 演示：μ 子穿越 10 km 大气层（尺缩）',
    '▶ 演示：β 从 0 扫到 0.999（γ 曲线）',
  ]
  const PRIMARY_RUN = [
    '正在演示：光向车尾、车头传播…',
    '正在演示：地面看斜线、舱内看直线…',
    '正在演示：μ 子下落，两个参考系对照…',
    '正在演示：β↑ → γ↑ → E↑…',
  ]
  const primaryLabel = !s.run ? PRIMARY_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]

  const liveItems = step === 0
    ? [
      [compact ? '地面钟 t' : '地面钟 t', `${st.time.toFixed(2)} s`, C_RED],
      ['车尾接光', st.rearHit ? '✓ 已接光' : '等待…', C_ORANGE],
      ['车头接光', st.frontHit ? '✓ 已接光' : '等待…', C_BLUE],
    ]
    : step === 1
      ? [
        ['地面钟 t', `${st.tLab.toFixed(2)} s`, C_RED],
        ['舱内钟 τ', `${st.tau.toFixed(2)} s`, C_TEAL],
        ['γ', st.gamma.toFixed(3), C_PURPLE],
      ]
      : step === 2
        ? [
          ['地面系用时', `${st.tUs.toFixed(1)} μs`, C_RED],
          ['μ 子系用时', `${st.tauUs.toFixed(2)} μs`, C_TEAL],
          ['存活率', '38%', C_PURPLE],
        ]
        : [
          ['β = v/c', st.betaVis.toFixed(3), C_BLUE],
          ['γ', st.gammaVis.toFixed(2), C_PURPLE],
          ['Eₖ / m₀c²', (st.gammaVis - 1).toFixed(2), C_RED],
        ]

  const footNote = compact
    ? 'γ = 1/√(1−β²) · Δt = γΔτ · L = L₀/γ · E = γm₀c²'
    : 'γ = 1/√(1−β²) · Δt = γΔτ（钟慢）· L = L₀/γ（尺缩）· E = γm₀c² · 数值为慢动示意，公式严格'
  const title = '狭义相对论初步 — 时间膨胀与长度收缩'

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
        <NbRelativityLab key={labKey} />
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
                <div style={styles.panelTitle}>⏱ 狭义相对论 · 时间膨胀与长度收缩</div>
                <div style={styles.panelSub}>光速不变 · 洛伦兹因子 γ · 钟慢 · 尺缩 · 质能方程</div>
              </div>
              <span style={styles.badge}>高二挑战</span>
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
                  <span style={compact ? { fontSize: 9 } : null}>{k}</span>
                  <b style={{ color, ...(compact ? { fontSize: v.length > 8 ? 8.6 : 10, whiteSpace: 'nowrap' } : null) }}>{v}</b>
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
  workspace: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#F8FAFC' },
  workspaceStack: { flexDirection: 'column' },
  demoPane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },
  demoPaneStack: { flex: '0 0 auto', height: '38vh', minHeight: 250 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvasAbs: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 12, background: '#F8FAFC', touchAction: 'none' },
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
  panelTitle: { fontSize: 13.8, fontWeight: 800, color: '#263238', whiteSpace: 'nowrap' },
  panelSub: { fontSize: 11, color: '#78909C', marginTop: 3 },
  badge: { fontSize: 10, color: '#6A1B9A', background: '#F3E5F5', borderRadius: 999, padding: '3px 8px', whiteSpace: 'nowrap' },
  stepRow: { display: 'flex', gap: 5, marginBottom: 10, flexWrap: 'wrap' },
  stepBtn: { flex: '1 1 21%', border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 7, padding: '7px 2px', fontSize: 10.2, cursor: 'pointer', whiteSpace: 'nowrap' },
  stepOn: { flex: '1 1 21%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 7, padding: '7px 2px', fontSize: 10.2, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' },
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