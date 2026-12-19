/**
 * ComptonScene.jsx — 「康普顿散射」Tab1 实验演示（四步墨线动画）+ Tab2 壳（NbComptonLab）
 *
 * 步骤① 散射现象：钼靶 X 射线（Mo Kα，λ₀ = 71.08 pm，E₀ = 17.44 keV）射向石墨靶中的近自由电子，
 *         θ = 90° 方向测到散射光子 λ′ = 73.51 pm（+Δλ = 2.43 pm）、E′ = 16.87 keV；反冲电子 φ = 44.0°、Eₖ = 0.58 keV
 * 步骤② Δλ–θ 曲线：Δλ = λc(1 − cosθ)，θ: 0°→180° 扫描；90° → Δλ = λc = 2.43 pm；180° → 2λc = 4.85 pm（最大）
 * 步骤③ 能量与动量守恒：取 θ = 60° —— E₀ = 17.44 = E′(17.15) + Eₖ(0.29) keV；
 *         p₀(17.44) = p′(17.15) + pₑ(17.30) keV/c（矢量三角形闭合，电子沿 φ = 59.2° 反冲）
 * 步骤④ 线性拟合：7 个角度点 (1 − cosθ, Δλ) 落在过原点直线上，斜率 k = λc = h/(mₑc) = 2.426 pm；
 *         对比经典波动说预测 Δλ = 0，康普顿散射 + 光电效应证明光具有粒子性（E = hν，p = h/λ）
 *
 * 物理口径见 comptonModel.js（单测已覆盖）。Tab2 见 NbComptonLab.jsx。
 */
import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import SceneShell from '../ui/SceneShell'
import { useCompactUI } from '../utils/compactUI'
import NbComptonLab from './NbComptonLab'
import { chip } from './brownianRig'
import {
  LAMBDA0_MO_PM, comptonScatter, lambdaC, shiftTable, fitThroughOrigin,
} from './comptonModel'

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
const fmt2 = v => (Math.abs(v) < 0.005 ? 0 : v).toFixed(2)

/* ---- 物理数值（模块级，只算一次） ---- */
const R0 = comptonScatter(90) // 步骤①：θ = 90°
const R2 = comptonScatter(60) // 步骤③：θ = 60°
const LAMC = lambdaC()
const TABLE = shiftTable(LAMBDA0_MO_PM) // [0,30,45,60,90,120,150,180] 度
const FIT_PTS = TABLE.filter(p => p.thetaDeg > 0).map(p => ({ x: p.oneMinusCos, y: p.dLambdaPm }))
const FIT = fitThroughOrigin(FIT_PTS) // { slope, maxResid, n }

/* ---- 演示时长与扫描参数 ---- */
const DUR = [8.0, 7.6, 7.6, 8.0]
const T_SWEEP = 7.0 // 步骤② θ 扫描用时
const T_HIT = 1.3 // 步骤① 光子到达石墨靶
const T_PH = 2.04 // 步骤① 散射光子到达探测器用时（在 T_HIT 之后）
const T_EL = 2.11 // 步骤① 电子到达最远处用时（在 T_HIT 之后）
const PT_TIMES = [0.4, 1.0, 1.6, 2.2, 2.8, 3.4, 4.0] // 步骤④ 7 个数据点出现时刻

const STEPS = [
  { short: '① 散射现象', name: '① 散射现象：X 射线被石墨散射后波长变长 —— λ′ > λ₀（θ = 90°）' },
  { short: '② Δλ–θ 曲线', name: '② 波长偏移与散射角：Δλ = λc(1 − cosθ)，90° → λc，180° → 2λc（最大）' },
  { short: '③ 能量·动量守恒', name: '③ 能量守恒与动量守恒：光子把能量和动量交给电子 —— E₀ = E′ + Eₖ，p₀ = p′ + pₑ' },
  { short: '④ 线性拟合', name: '④ 线性拟合：Δλ 与 (1 − cosθ) 成正比，斜率 = λc = h/(mₑc) —— 光具有粒子性' },
]

const LESSON = {
  purpose: '知道康普顿散射现象：X 射线被石墨等轻物质散射后，散射谱中除了与入射波长相同的成分（λ₀）外，还出现波长变长的成分（λ′ = λ₀ + Δλ）；理解 Δλ 只与散射角 θ 有关，满足 Δλ = λc(1 − cosθ)，其中 λc = h/(mₑc) = 2.43×10⁻¹² m 叫电子的康普顿波长；能用电荷–能量–动量守恒（光子能量 E = hν、动量 p = h/λ，静止电子质量 mₑ、能量 mₑc²）建立康普顿散射方程；会用 Δλ–(1−cosθ) 图像的斜率测 λc；了解康普顿散射与光电效应一样，是光具有粒子性（能量与动量都量子化）的关键实验证据，而与经典电磁波理论（散射不改变频率）矛盾。',
  principle: '① 实验事实（康普顿 1923，钼靶 Kα 线 λ₀ = 71.1 pm，石墨散射靶，电离室/晶体谱仪测谱）：散射 X 射线中出现两种波长 —— 与入射相同的 λ₀（与整个原子碰撞的相干散射，原子质量远大于电子，频移可忽略）和比 λ₀ 长的康普顿偏移成分 λ′；散射角 θ 越大，λ′ − λ₀ 越大，θ = 90° 时 Δλ = 2.43 pm，θ = 180° 时最大 4.85 pm。② 光子模型：频率 ν 的光子能量 E = hν = hc/λ，动量大小 p = h/λ = E/c（相对论能量–动量关系 E = pc）。③ 碰撞模型：能量为 E₀ = hc/λ₀、动量为 p₀ = h/λ₀ 的光子与静止自由电子（静能 mₑc² = 511 keV）发生弹性碰撞。设散射光子能量 E′ = hc/λ′、动量 p′ = h/λ′，与入射方向成 θ 角；反冲电子获得动能 Eₖ、动量 pₑ，与入射方向成 φ 角。④ 守恒方程：能量 E₀ + mₑc² = E′ + Eₖ + mₑc²，即 E₀ = E′ + Eₖ；动量沿入射方向：p₀ = p′cosθ + pₑcosφ；垂直方向：0 = p′sinθ − pₑsinφ。相对论能量–动量关系：pₑ²c² = Eₖ² + 2Eₖmₑc²。⑤ 联立解得康普顿频移公式：Δλ = λ′ − λ₀ = (h/(mₑc))(1 − cosθ) = λc(1 − cosθ)，λc = h/(mₑc) = 6.626×10⁻³⁴/(9.109×10⁻³¹ × 2.998×10⁸) = 2.426×10⁻¹² m = 2.426 pm。Δλ 只由散射角 θ 决定，与入射波长 λ₀ 和靶材料无关（同一角度下电子都可近似看作静止自由电子）。⑥ 数值（Mo Kα，λ₀ = 71.08 pm，E₀ = 17.443 keV）：θ = 30° → Δλ = 0.33 pm（Eₖ = 0.079 keV）；60° → 1.21 pm（0.293 keV，φ = 59.2°）；90° → 2.43 pm（0.576 keV，φ = 44.0°）；120° → 3.64 pm（0.850 keV，φ = 29.2°）；180° → 4.85 pm（1.115 keV，φ = 0°，E′ 最小）。⑦ 经典波动理论的困难：在汤姆孙散射模型中，电子在入射 X 射线的交变电场中受迫振动，以入射频率向外辐射 → 散射波波长应等于入射波长（Δλ = 0），只能解释 λ₀ 峰，完全无法解释偏移峰 λ′，也得不到 2.426 pm 这个由 h、mₑ、c 组成的特征波长。⑧ 意义：康普顿散射不仅证实光子具有动量 p = h/λ（光的粒子性），还验证了相对论能量–动量关系和动量守恒在微观粒子碰撞中同样成立；康普顿获 1927 年诺贝尔物理学奖。',
  apparatus: '演示动画（墨线示意）：① 钼靶 X 射线管 + 石墨靶 + 90° 方向 NaI 探测器 + 能谱卡（λ₀ 峰与 λ′ 峰、能量分配条形图）；② Δλ–θ 曲线与速查表；③ 动量矢量三角形与能量守恒条形图；④ Δλ–(1−cosθ) 散点与过原点拟合直线。实验台（见「自己动手」）：① 钼靶 X 射线管（Mo Kα，λ₀ = 71.08 pm，17.44 keV，带准直器）；② 石墨散射靶（高纯碳，近似自由电子）；③ 可旋转探测器臂（NaI(Tl) 闪烁探测器 + 测角仪，θ = 0°–180°）；④ 多道能谱仪 MCA（按波长分道计数，显示 I–λ 能谱）。',
}

const HANDS_ON = {
  goal: '装配「康普顿散射谱仪」：按顺序把钼靶 X 射线管、石墨散射靶、可旋转探测器臂、多道能谱仪装好；转动探测器臂到不同散射角 θ（0°–180°），每次采集一条 I–λ 能谱，观察未偏移峰 λ₀ = 71.08 pm 保持不变，而康普顿偏移峰 λ′ 随 θ 增大向右（长波方向）移动；记录每组 θ、Δλ、λ′、Eₖ，验证 Δλ = λ′ − λ₀ = λc(1 − cosθ)（λc = 2.426 pm）：θ = 90° 时 Δλ = λc，θ = 180° 时 Δλ = 2λc 最大；同时从读数卡读出光子能量 E′ = hc/λ′ 变小、反冲电子 Eₖ 变大、反冲角 φ 变小，体会能量与动量守恒。',
  apparatus: '① 钼靶 X 射线管（钼阳极，Mo Kα 特征线 λ₀ = 71.08 pm，E₀ = hc/λ₀ = 17.44 keV；带铅准直器，出射细平行束）；② 石墨散射靶（高纯石墨，碳原子最外层电子结合能仅几十 eV ≪ 17.4 keV，可近似为静止自由电子）；③ 可旋转探测器臂（NaI(Tl) 闪烁晶体 + 光电倍增管，装在测角仪转臂上，绕靶心转动，θ = 0°–180° 可调）；④ 多道能谱仪 MCA（记录脉冲幅度谱并按 λ = hc/E 换算为强–波长能谱 I–λ：λ₀ 峰为与整体碳原子碰撞的相干散射，λ′ 峰为与近自由电子碰撞的康普顿散射）。',
  steps: [
    '按顺序装配 4 件器材：① 钼靶 X 射线管 → ② 石墨散射靶 → ③ 可旋转探测器臂 → ④ 多道能谱仪（点右侧橙色「▶」按钮，或直接点画布上亮着的虚线框）。',
    '装好后默认散射角 θ = 90°：顶部读数卡显示 Δλ = λc(1−cos90°) = 2.43 pm，λ′ = λ₀ + Δλ = 73.51 pm，E′ = 16.87 keV，Eₖ = 0.58 keV，反冲角 φ = 44.0°。',
    '点「▶ 采集能谱」（约 2.4 s 示意）：能谱卡画出 λ₀ = 71.08 pm 处不动的未偏移峰（蓝）和右侧 λ′ = 73.51 pm 处的康普顿偏移峰（橙）；采集完成自动写入一行测量记录（θ、Δλ、λ′、Eₖ）。中途换角度或点「↺ 清空重来」可重新采集（记录保留）。',
    '换角度再测：拖动「散射角 θ」滑块（或点预设档 0° / 30° / 60° / 90° / 120° / 180°）并再次「▶ 采集能谱」。先测 θ = 0°：Δλ = 0，两峰重合；再依次测 30°、60°、90°、120°、180°，看偏移峰 λ′ 逐次右移、峰高变化，记录表里 Δλ 从 0.33 → 1.21 → 2.43 → 3.64 → 4.85 pm。',
    '比较记录：Δλ/pm 与 1 − cosθ（0.134、0.5、1、1.5、2）成正比，比值 Δλ/(1−cosθ) ≈ 2.43 pm = λc；θ = 180° 时 Δλ = 2λc 最大（光子把最多能量传给电子，Eₖ 最大、E′ 最小，电子沿入射方向反冲 φ = 0°）。',
  ],
  note: '实验台为写实示意：能谱卡的波长轴范围 66–80 pm（线性），峰形用高斯示意（未偏移峰 σ = 0.55 pm、偏移峰 σ = 0.62 pm，峰高按 Klein–Nishina 角分布随 θ 变化并归一化）；真实谱仪中 λ₀ 峰（相干散射）与 λ′ 峰（康普顿峰）的强度比还与靶材料、准直立体角等有关，本示意只反映“两峰位置 + 偏移峰随 θ 右移”的主特征。所有读数（Δλ、λ′、E′、Eₖ、φ、pₑ）均由 comptonModel.js 按 Δλ = λc(1−cosθ)、E = hc/λ、E₀ = E′ + Eₖ、p₀ = p′ + pₑ（相对论 pₑ²c² = Eₖ² + 2Eₖmₑc²）精确给出。注意易错点：① Δλ 是波长“增加量”，它与 λ₀ 无关，但相对偏移 Δλ/λ₀ 随 λ₀ 变小而变大 —— 对 Mo Kα 只有 3.4%，所以历史上测偏移峰用的是 X 射线晶体谱仪，而现在医院 CT 里的“康普顿散射”对图像只起噪声/衰减背景作用；② 光电效应中光子被完全吸收，康普顿散射中光子“减能偏转”，两者共同证明光的粒子性；③ 公式中的电子要按相对论处理（Eₖ 达 keV 量级、可与 511 keV 静能相比），不能用经典 Eₖ = p²/2m。',
}

const STEP_GUIDE = [
  [
    '点击「▶ 演示」：左侧钼靶 X 射线管发出 Mo Kα X 射线（λ₀ = 71.08 pm，E₀ = hc/λ₀ = 17.44 keV），一束单色光子射向石墨靶中的近自由电子（蓝色 e⁻）。',
    '看碰撞：t = 1.3 s 时光子与电子碰撞 —— 散射光子在 θ = 90° 方向（正上方）飞入 NaI 探测器，它的波列间距变大、能量 E′ = 16.87 keV；电子沿 φ = 44.0°（右下方）反冲，带走 Eₖ = 0.58 keV。',
    '看右侧「能量守恒」条：E₀ = 17.44 keV = E′(16.87 keV) + Eₖ(0.58 keV)—— 光子能量减少了约 3.3%，对应波长变长 Δλ = 2.43 pm：λ′ = 73.51 pm。',
    '对比波列：上面的入射波 λ₀ 与下面的散射波 λ′，散射后波长变长（图中波列间距示意放大；实际 λ′/λ₀ = 1.034，+3.41%）—— 散射光“红移”了，这就是康普顿散射。',
  ],
  [
    '点击「▶ 演示」：散射角 θ 从 0° 连续扫到 180°，红点沿曲线逐点画出 Δλ = λc(1 − cosθ)。',
    '看读数与曲线：θ 增大 → 1 − cosθ 增大 → Δλ 单调增大，但快慢不均：θ 小时（小角散射）Δλ ∝ θ² 很平缓，θ 接近 180° 时变得平缓（最大值 2λc）。',
    '两个关键点：θ = 90° 时 1 − cos90° = 1 → Δλ = λc = 2.43 pm（λ′ = 73.51 pm）；θ = 180° 时 1 − cos180° = 2 → Δλ = 2λc = 4.85 pm（λ′ = 75.93 pm，最大）。',
    '对照右侧速查表：每一个角度的 Δλ 都是 λc 的数倍，且 1 − cosθ 与 Δλ/pm 的比值恒为 2.43 pm —— Δλ 只由散射角 θ 决定，与入射波长 λ₀ 无关。',
  ],
  [
    '点击「▶ 演示」：取 θ = 60°，左侧先画出三条动量矢量：入射光子 p₀（蓝，向右，17.44 keV/c），散射光子 p′（橙，斜向上 60°，17.15 keV/c），反冲电子 pₑ（青，斜向下 φ = 59.2°，17.30 keV/c）。',
    '看虚线平行四边形：p′ 与 pₑ 矢量相加恰好等于 p₀（大小和方向都闭合）—— 动量守恒：p₀ = p′ + pₑ。分量式：x 方向 17.44 = 8.58 + 8.86 ✓，y 方向 14.85 = 14.85 ✓。',
    '看右侧能量条：E₀ = 17.44 keV = E′(17.15 keV) + Eₖ(0.29 keV) ✓，入射光子把 1.7% 的能量交给电子；波长偏移 Δλ = λc(1 − cos60°) = 2.426 × 0.5 = 1.21 pm → λ′ = 72.29 pm。',
    '体会“为什么波长变长”：光子能量交给电子 → E′ = hc/λ′ 减小 → λ′ 变长；同时光子动量 p = h/λ 也减小，方向偏转 θ；电子沿 φ 反冲（θ 与 φ 一个向上一个向下，保证垂直方向动量和为零）。',
  ],
  [
    '点击「▶ 演示」：把 7 个散射角（30°、45°、60°、90°、120°、150°、180°）测得的 Δλ 依次标在 Δλ–(1−cosθ) 图上，7 个点逐次出现。',
    '看点与直线：点几乎严格落在一条过原点的直线上，红色拟合直线（最小二乘过原点 y = kx）逐段画出，斜率 k = Δy/Δx = 2.426 pm。',
    '看读数：斜率 k = 2.426 pm 与理论 λc = h/(mₑc) = 6.626×10⁻³⁴/(9.109×10⁻³¹ × 2.998×10⁸) = 2.426×10⁻¹² m 完全一致（相对偏差 0.0%，最大残差 < 0.001 pm）。',
    '对比两种理论：经典波动说预言 X 射线（电磁波）被电子散射后频率不变、Δλ = 0（与散点不符 ✗）；光子说用 E = hν、p = h/λ 的光子与电子弹性碰撞，得到 Δλ = λc(1−cosθ)，与散点直线吻合 ✓ —— 康普顿散射 + 光电效应共同证明光具有粒子性。',
  ],
]

const STEP_NOTES = [
  [
    '康普顿散射的“自由电子”是近似：石墨中碳原子最外层电子结合能约几十 eV，远小于 17.4 keV 的 X 射线光子，碰撞中可视为静止的自由电子；与整个原子（质量 ≫ mₑ）碰撞的相干散射几乎不改变波长，因此能谱中仍有 λ₀ 未偏移峰。',
    '公式 Δλ = λc(1 − cosθ) 只给出“波长改变量”，与入射波长 λ₀ 无关；但相对变化 Δλ/λ₀ 对短波（高能光子）更大：Mo Kα 在 90° 时 Δλ/λ₀ = 2.43/71.08 ≈ 3.4%，而 ¹³⁷Cs γ 光子 662 keV（λ₀ = 1.87 pm）90° 时 Δλ/λ₀ ≈ 1.3 倍（λ′ ≈ 4.3 pm，能量降到约 288 keV）。',
    '本页步骤①中散射波的波列间距为“示意放大”（为了让肉眼看出 λ′ 变长），但能量条、波长读数严格按 λ₀ = 71.08 pm、λ′ = 73.51 pm、E₀ = 17.443 keV、E′ = 16.867 keV、Eₖ = 0.576 keV 给出，满足 E′ + Eₖ = E₀（17.443 = 17.443 ✓）。',
    '散射光子的角分布（Klein–Nishina 公式）决定不同 θ 方向的光子数；这与 λ′ 的位置无关 —— λ′ 只由 θ 确定。',
  ],
  [
    'Δλ = λc(1 − cosθ)：θ = 0° 时 Δλ = 0（原方向只有 λ₀ 峰）；θ = 90° 时 Δλ = λc = 2.426 pm；θ = 180° 时 Δλ = 2λc = 4.853 pm，是所有方向中的最大值（后向散射）。',
    'graph 的刻度自检：λ′ = λ₀ + Δλ，Mo Kα 各角度 λ′：30° → 71.41 pm，45° → 71.79 pm，60° → 72.29 pm，90° → 73.51 pm，120° → 74.72 pm，150° → 75.56 pm，180° → 75.93 pm；偏移量从 0 增到 4.85 pm。',
    'θ 较小时 1 − cosθ ≈ θ²/2（弧度），所以小角散射 Δλ ∝ θ²，变化很慢；θ = 90° 附近曲线最陡；接近 180° 又趋于平缓 —— 这解释了为什么早期实验先在小角度谱中看到“肩”，在 90° 附近才清晰分出偏移峰。',
    '易错：不要把 θ（光子偏转角）与 φ（电子反冲角）混淆；θ 增大时 φ 减小：θ = 0° → φ = 0°，θ → 180° → φ → 0°（中间有极大值）。',
  ],
  [
    '本步取 θ = 60°（1 − cosθ = 0.5 便于口算）：p₀ = E₀/c = 17.443 keV/c，p′ = E′/c = 17.150 keV/c，pₑ = √(Eₖ² + 2Eₖmₑc²)/c = √(0.2927² + 2×0.2927×511.0) = 17.296 keV/c；反冲角 φ = 59.16°。',
    '分量校验：x 方向 p′cos60° + pₑcosφ = 8.575 + 8.866 = 17.441 ≈ p₀ ✓；y 方向 p′sin60° − pₑsinφ = 14.852 − 14.850 ≈ 0 ✓（矢量三角形闭合）。',
    '电子必须用相对论能量–动量关系 pₑ²c² = Eₖ² + 2Eₖmₑc²（因为电子静能 mₑc² = 511 keV 与 Eₖ 同一量纲；若用经典 pₑ² = 2mₑEₖ 会多出 Eₖ² 项误差，Eₖ 越小误差越小）。',
    '能量守恒注意：光子没有静质量，“光子的动能”就是它的全部能量 E = hν；电子碰撞前后总能量为 mₑc² + Eₖ 与 mₑc²；所以 E₀ = E′ + Eₖ 正是总能量守恒 mₑc² + E₀ = (mₑc² + Eₖ) + E′ 消去静能的结果。',
  ],
  [
    '过原点拟合（y = kx，k = Σxy/Σx²）：7 个点 (1−cosθ 从 0.134 到 2.0) 给出 k = 2.4263 pm，与 λc = h/(mₑc) = 2.42631 pm 一致；若用 δ = Δλ 对 (1−cosθ) 作图，截距应为 0（θ = 0° 时无频移）。',
    '为什么斜率就是 λc：由 Δλ = λc(1 − cosθ) 可知 Δλ 与 x = 1 − cosθ 是正比关系，比例系数（图线斜率）就是 h/(mₑc)；所以这个实验既“验证公式”又能“测量普朗克常量 h（若 c、mₑ、e 已知）”或“测电子的比荷/静能”。',
    '两种散射峰的区别：未偏移峰 λ₀ 来自光子与整个碳原子（质量 12×1836×mₑ ≈ 2.2×10⁴ mₑ）的弹性碰撞，λc 换成原子的 h/(Mc) ≈ 2.426 pm/(2.2×10⁴) ≈ 1.1×10⁻⁴ pm，远小于仪器分辨 → 测不出偏移；偏移峰 λ′ 来自与单个近自由电子的碰撞。',
    '易错：① 康普顿散射不是光电效应（光电效应中光子被完全吸收，只打出电子，没有散射光子）；② 也不是电子“吸收再发射”光子（那会保持频率不变，属于经典波动模型）；③ 结论“光有粒子性”并不否定波动性 —— 光同时具有波粒二象性，能量 E = hν、动量 p = h/λ 把波（ν、λ）与粒子（E、p）联系起来。',
  ],
]

const CONCLUSION = [
  'X 射线被石墨散射后，散射谱中出现比入射波长更长的康普顿偏移峰 λ′ = λ₀ + Δλ；Δλ = λc(1 − cosθ) 只由散射角 θ 决定（90° → λc = 2.43 pm，180° → 2λc = 4.85 pm 最大），与 λ₀ 无关。',
  'Δλ = λc(1 − cosθ) 随 θ 单调增大：θ = 0° 无偏移；θ = 90° 时 Δλ = λc；θ = 180° 时 Δλ = 2λc 最大 —— 偏移峰随散射角增大而向右（长波方向）移动。',
  '光子与电子碰撞遵守能量守恒 E₀ = E′ + Eₖ 与动量守恒 p₀ = p′ + pₑ（矢量三角形闭合）；光子把部分能量和动量交给电子 → 散射光子频率降低、波长变长、方向偏转。',
  'Δλ 与 (1 − cosθ) 成正比，图线是过原点的直线，斜率 k = 2.426 pm = λc = h/(mₑc)；经典波动说预言 Δλ = 0 与实验矛盾，康普顿散射与光电效应一起证明光具有粒子性（E = hν，p = h/λ）。',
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
    st.hit = tt >= T_HIT
    st.arrived = tt >= T_HIT + T_PH
    st.electronArrived = tt >= T_HIT + T_EL
    st.waveA = clamp01(tt / T_HIT)
    st.sA = clamp01((tt - T_HIT) / T_PH)
    st.eA = clamp01((tt - T_HIT) / T_EL)
    st.barP = clamp01((tt - 2.4) / 2.0)
  } else if (step === 1) {
    const th = 180 * clamp01(tt / T_SWEEP)
    st.thetaVis = th
    st.rVis = comptonScatter(th)
    st.oneMinusCos = 1 - Math.cos((th * Math.PI) / 180)
    st.passIdx = TABLE.reduce((acc, row, i) => (row.thetaDeg <= th + 0.01 ? i : acc), 0)
  } else if (step === 2) {
    st.p0 = clamp01(tt / 0.8)
    st.p1 = clamp01((tt - 0.8) / 1.2)
    st.par = clamp01((tt - 2.0) / 0.6)
    st.barP = clamp01((tt - 2.6) / 2.0)
    st.checkP = clamp01((tt - 4.6) / 0.8)
  } else {
    st.nShown = PT_TIMES.filter(t0 => tt >= t0).length
    st.fitP = clamp01((tt - 4.4) / 1.2)
    st.slopeShown = tt >= 5.6
  }
  return st
}

function summaryText(step, st) {
  if (step === 0) {
    if (!st.running && !st.done && st.time === 0) return 'X 射线（Mo Kα，λ₀ = 71.08 pm）射向石墨靶中的电子，散射后波长会变吗？点「▶ 演示」'
    if (st.running) {
      if (!st.hit) return '入射光子 E₀ = 17.44 keV（λ₀ = 71.08 pm）射向石墨靶中的近自由电子……'
      return '碰撞！散射光子沿 θ = 90° 飞出：λ′ = 73.51 pm（变长 +2.43 pm）、E′ = 16.87 keV；电子沿 φ = 44.0° 反冲，Eₖ = 0.58 keV'
    }
    return '结论：θ = 90° 散射后光子波长变长（71.08 → 73.51 pm）、能量减小（17.44 → 16.87 keV），电子得 Eₖ = 0.58 keV —— 光子与电子弹性碰撞'
  }
  if (step === 1) {
    if (!st.running && !st.done && st.time === 0) return '散射角 θ 从 0° 增大到 180°，波长偏移 Δλ 怎样变化？点「▶ 演示」'
    if (st.running) return `θ = ${st.thetaVis.toFixed(0)}°：1 − cosθ = ${st.oneMinusCos.toFixed(3)} → Δλ = ${st.rVis.dLambdaPm.toFixed(2)} pm（λ′ = ${st.rVis.lambdaPrimePm.toFixed(2)} pm）`
    return `结论：Δλ = λc(1 − cosθ) 随 θ 单调增大：90° → λc = ${LAMC.toFixed(2)} pm，180° → 2λc = ${(2 * LAMC).toFixed(2)} pm（最大），与 λ₀ 无关`
  }
  if (step === 2) {
    if (!st.running && !st.done && st.time === 0) return '取 θ = 60°：光子的能量与动量是怎样分给电子的？点「▶ 演示」'
    if (st.running) return `θ = 60°：能量 17.44 → 17.15（光子 E′）+ 0.29 keV（电子 Eₖ）；动量 17.44 ← 17.15 与 17.30 keV/c 矢量合成（φ = 59.2°）守恒`
    return '结论：E₀ = E′ + Eₖ 且 p₀ = p′ + pₑ（矢量三角形闭合）—— 光子交出能量与动量，散射后波长变长、方向偏转，电子反冲'
  }
  if (!st.running && !st.done && st.time === 0) return '把各散射角测得的 Δλ 对 (1 − cosθ) 作图，会得到什么关系？点「▶ 演示」'
  if (st.running) return `逐点作图：Δλ 对 (1 − cosθ) 近似一条过原点的直线（已取 ${st.nShown}/${FIT.n} 个点）${st.fitP >= 1 ? `，斜率 k = ${FIT.slope.toFixed(3)} pm` : ''}`
  return `结论：${FIT.n} 个点落在过原点直线上，斜率 k = ${FIT.slope.toFixed(3)} pm = λc = h/(mₑc) —— 经典波动说预言 Δλ = 0，被实验否定；光具有粒子性`
}

/* ============================================================
 * 墨线工具
 * ============================================================ */
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}
function lbl(ctx, text, x, y, { color = INK, fs = 11, weight = 700, align = 'left', font = FONT, alpha = 1 } = {}) {
  ctx.save()
  ctx.globalAlpha = alpha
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
function chipTxt(ctx, text, x, y, { fs = 7.2, color = INK, bg = 'rgba(255,255,255,0.94)', stroke = null, weight = 800, padX = 6, alpha = 1, align = 'center' } = {}) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.font = `${weight} ${fs}px ${FONT}`
  const w = ctx.measureText(text).width + padX * 2
  const x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x
  rr(ctx, x0, y - fs * 0.72, w, fs * 1.5, fs * 0.72)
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
  ctx.fillText(text, x0 + w / 2, y + 0.4)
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
function arrowFrac(ctx, x0, y0, x1, y1, frac, color, lw = 2.2, head = 6) {
  if (frac <= 0.01) return
  const f = Math.min(1, frac)
  arrowLine(ctx, x0, y0, x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, { color, lw, head })
}
function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}
function waveH(ctx, x0, x1, y, { period = 9, amp = 4, phase = 0, color, lw = 1.8, alpha = 1, env = 0 } = {}) {
  const L = x1 - x0
  if (L < 1) return
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.strokeStyle = color
  ctx.lineWidth = lw
  ctx.lineCap = 'round'
  ctx.beginPath()
  const N = Math.max(10, Math.ceil(L / 1.2))
  for (let i = 0; i <= N; i++) {
    const d = (L * i) / N
    const a = env > 0 ? Math.min(1, d / env, (L - d) / env) : 1
    const px = x0 + d
    const py = y + Math.sin((d / period) * Math.PI * 2 - phase) * amp * Math.max(0, a)
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.stroke()
  ctx.restore()
}
function waveV(ctx, x, y0, y1, { period = 9, amp = 4, phase = 0, color, lw = 1.8, alpha = 1, env = 0 } = {}) {
  const L = y1 - y0
  if (Math.abs(L) < 1) return
  const sgn = Math.sign(L)
  const AL = Math.abs(L)
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.strokeStyle = color
  ctx.lineWidth = lw
  ctx.lineCap = 'round'
  ctx.beginPath()
  const N = Math.max(10, Math.ceil(AL / 1.2))
  for (let i = 0; i <= N; i++) {
    const d = (AL * i) / N
    const a = env > 0 ? Math.min(1, d / env, (AL - d) / env) : 1
    const py = y0 + sgn * d
    const px = x + Math.sin((d / period) * Math.PI * 2 - phase) * amp * Math.max(0, a)
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.stroke()
  ctx.restore()
}
function glowDot(ctx, x, y, r, color, a = 1) {
  ctx.save()
  ctx.globalAlpha = a
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.6)
  g.addColorStop(0, hexA(color, 0.55))
  g.addColorStop(1, hexA(color, 0))
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(x, y, r * 2.6, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = color
  ctx.fill()
  ctx.beginPath()
  ctx.arc(x - r * 0.25, y - r * 0.25, r * 0.35, 0, Math.PI * 2)
  ctx.fillStyle = '#fff'
  ctx.fill()
  ctx.restore()
}
function hDivider(ctx, x0, x1, y) {
  ctx.save()
  ctx.strokeStyle = '#E3EAF2'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(x0, y)
  ctx.lineTo(x1, y)
  ctx.stroke()
  ctx.restore()
}
function electronDot(ctx, x, y, r = 6, label = 'e⁻') {
  ctx.save()
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = '#1E88E5'
  ctx.fill()
  ctx.strokeStyle = '#FFFFFF'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.restore()
  if (label) lbl(ctx, label, x, y + 0.3, { fs: r * 0.82, color: '#FFFFFF', weight: 800, align: 'center' })
}

/* ============================================================
 * 步骤① 散射现象（θ = 90°）
 * ============================================================ */
function drawStep0(ctx, st) {
  const tt = st.time
  /* ---------- 左卡：散射示意 ---------- */
  card(ctx, -300, -136, 340, 286)
  lbl(ctx, '石墨散射靶 · θ = 90° 方向探测', -290, -124, { fs: 8.6, weight: 800, color: C_BLUE })
  lbl(ctx, `t = ${tt.toFixed(1)} s（慢动示意）`, 30, -124, { fs: 7.4, weight: 700, color: '#78909C', align: 'right' })

  const GX = -170
  const GY = 44
  const DET_Y = -66
  const NOZ_X = -226
  const TGT_L = GX - 11
  const PH_START = GY - 14 // 散射光子起点（靶上方）
  const PH_END = DET_Y + 15 // 探测器下表面

  // 细参考线（入射方向 + 90° 参考）
  ctx.save()
  ctx.setLineDash([2, 3])
  ctx.strokeStyle = 'rgba(120,144,156,0.4)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(NOZ_X, GY)
  ctx.lineTo(TGT_L, GY)
  ctx.moveTo(GX, PH_START)
  ctx.lineTo(GX, PH_END)
  ctx.stroke()
  ctx.restore()

  // X 射线管
  rr(ctx, -292, 27, 50, 34, 8)
  const tg = ctx.createLinearGradient(0, 27, 0, 61)
  tg.addColorStop(0, '#ECEFF1')
  tg.addColorStop(0.5, '#B0BEC5')
  tg.addColorStop(1, '#607D8B')
  ctx.fillStyle = tg
  ctx.fill()
  ctx.strokeStyle = '#455A64'
  ctx.lineWidth = 1.3
  ctx.stroke()
  rr(ctx, -252, 37, 18, 14, 3)
  ctx.fillStyle = '#455A64'
  ctx.fill()
  ctx.strokeStyle = '#263238'
  ctx.lineWidth = 0.9
  ctx.stroke()
  // 警示色块 + 阳极窗口
  ctx.fillStyle = '#FFE082'
  ctx.fillRect(-284, 37, 9, 14)
  ctx.strokeStyle = '#FB8C00'
  ctx.lineWidth = 0.8
  ctx.strokeRect(-284, 37, 9, 14)
  // 出射口在第 1 阶段点亮
  if (st.running && st.waveA < 1) {
    glowDot(ctx, NOZ_X - 2, GY, 2.6, '#64B5F6', 0.9)
  }
  chipTxt(ctx, '钼靶 X 射线管 Mo Kα', -244, 12, { fs: 7.0, color: C_BLUE, bg: '#E3F2FD', stroke: '#90CAF9' })
  chipTxt(ctx, `λ₀ = ${LAMBDA0_MO_PM.toFixed(2)} pm · E₀ = ${R0.eInKeV.toFixed(2)} keV`, -230, 24, { fs: 6.4, color: '#1565C0', bg: '#FFFFFF', stroke: '#BBDEFB' })

  // 石墨靶
  rr(ctx, TGT_L, GY - 10, 22, 20, 3)
  const gg = ctx.createLinearGradient(TGT_L, GY - 10, TGT_L + 22, GY + 10)
  gg.addColorStop(0, '#78909C')
  gg.addColorStop(0.5, '#455A64')
  gg.addColorStop(1, '#263238')
  ctx.fillStyle = gg
  ctx.fill()
  ctx.strokeStyle = '#546E7A'
  ctx.lineWidth = 1.2
  ctx.stroke()
  // 靶架
  ctx.strokeStyle = '#90A4AE'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(GX, GY + 10)
  ctx.lineTo(GX, GY + 26)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(GX - 14, GY + 26)
  ctx.lineTo(GX + 14, GY + 26)
  ctx.stroke()
  electronDot(ctx, GX, GY, 6.2)
  chipTxt(ctx, '石墨靶（C，电子近似静止）', -214, 96, { fs: 6.8, color: '#37474F', bg: '#FFFFFF', stroke: '#CFD8DC' })

  // 入射光子波包（向左 → 右）
  {
    const head = NOZ_X + (TGT_L - NOZ_X) * st.waveA
    const x0 = Math.max(NOZ_X, head - 26)
    if (st.waveA < 1) {
      waveH(ctx, x0, head, GY, { period: 7, amp: 2.8, phase: tt * 10, color: '#1E88E5', lw: 2.0, env: 5 })
      glowDot(ctx, head, GY, 3.2, '#1E88E5')
    } else {
      // 已完成路径留淡影
      waveH(ctx, NOZ_X, TGT_L, GY, { period: 7, amp: 2.8, phase: 0, color: '#1E88E5', lw: 1.4, alpha: 0.28 })
    }
  }

  // 散射光子波（向上 → 探测器，波长变长：周期 10.5 vs 7）
  if (st.hit) {
    const head = PH_START + (PH_END - PH_START) * st.sA
    const y0 = Math.max(PH_END, head - 34)
    const still = st.sA >= 1
    waveV(ctx, GX, y0, head, {
      period: 7 * 1.5, amp: 3.0, phase: still ? 0 : tt * 9, color: '#FB8C00', lw: 2.0,
      env: still ? 0 : 5, alpha: still ? 0.55 : 1,
    })
    if (!still) glowDot(ctx, GX, head, 3.4, '#FB8C00')
  }
  // 碰撞闪光
  if (tt >= T_HIT - 0.04 && tt <= T_HIT + 0.55) {
    const k = clamp01((tt - (T_HIT - 0.04)) / 0.59)
    ctx.save()
    ctx.globalAlpha = (1 - k) * 0.9
    ctx.strokeStyle = '#FFB300'
    ctx.lineWidth = 1.8
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + 0.3
      const r0 = 7 + k * 9
      const r1 = r0 + 7
      ctx.beginPath()
      ctx.moveTo(GX + Math.cos(a) * r0, GY + Math.sin(a) * r0)
      ctx.lineTo(GX + Math.cos(a) * r1, GY + Math.sin(a) * r1)
      ctx.stroke()
    }
    ctx.restore()
  }

  // 反冲电子
  if (st.hit) {
    const phi = (R0.phiDeg * Math.PI) / 180
    const LEN = 88
    const frac = st.eA
    const ex = GX + Math.cos(phi) * LEN * frac
    const ey = GY + Math.sin(phi) * LEN * frac
    if (frac > 0.03) {
      arrowLine(ctx, GX + Math.cos(phi) * 8, GY + Math.sin(phi) * 8, ex, ey, { color: C_TEAL, lw: 2.2, head: 5.5 })
      if (frac >= 1) glowDot(ctx, ex, ey, 4.2, '#00838F')
    }
    const chipX = Math.max(-236, Math.min(-72, ex + 6))
    chipTxt(ctx, 'e⁻ 反冲：φ = 44.0°，Eₖ = 0.58 keV', chipX, 126, { fs: 6.8, color: C_TEAL, bg: '#E0F7FA', stroke: '#4DD0E1', alpha: clamp01((st.eA - 0.15) * 3) })
  }

  // NaI 探测器（在靶正上方，90° 方向）
  const dx0 = GX - 23
  const dy0 = DET_Y - 15
  rr(ctx, dx0, dy0, 46, 30, 5)
  const dg = ctx.createLinearGradient(0, dy0, 0, dy0 + 30)
  dg.addColorStop(0, '#ECEFF1')
  dg.addColorStop(0.55, '#B0BEC5')
  dg.addColorStop(1, '#607D8B')
  ctx.fillStyle = dg
  ctx.fill()
  ctx.strokeStyle = '#455A64'
  ctx.lineWidth = 1.3
  ctx.stroke()
  // 前窗（朝下，对着靶）
  ctx.fillStyle = st.arrived ? (tt >= T_HIT + T_PH && tt < T_HIT + T_PH + 0.5 ? Math.sin(((tt - (T_HIT + T_PH)) / 0.5) * Math.PI) > 0 ? '#FFF176' : '#FFD54F' : '#FFD54F') : '#FFD54F'
  ctx.fillRect(dx0 + 8, dy0 + 27.5, 30, 2.4)
  lbl(ctx, 'NaI', GX, DET_Y + 2.4, { fs: 6.8, color: '#37474F', weight: 800, align: 'center' })
  if (st.arrived) {
    const k2 = clamp01((tt - (T_HIT + T_PH)) / 0.6)
    ctx.save()
    ctx.globalAlpha = 0.35 + 0.4 * (1 - k2 * 0.6)
    const rg = ctx.createRadialGradient(GX, DET_Y, 2, GX, DET_Y, 34)
    rg.addColorStop(0, 'rgba(255,213,79,0.6)')
    rg.addColorStop(1, 'rgba(255,213,79,0)')
    ctx.fillStyle = rg
    ctx.beginPath()
    ctx.arc(GX, DET_Y, 34, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
  lbl(ctx, 'NaI 探测器（90° 方向）', GX, DET_Y - 25, { fs: 7.2, weight: 800, color: C_ORANGE, align: 'center' })

  // 散射光子标注 + θ 角弧
  if (st.hit && st.sA > 0.12) {
    const a = clamp01((st.sA - 0.12) * 3)
    chipTxt(ctx, 'λ′ = 73.51 pm（E′ = 16.87 keV）', -76, -32, { fs: 7.0, color: C_ORANGE, bg: '#FFF3E0', stroke: '#FFB74D', alpha: a })
    ctx.save()
    ctx.globalAlpha = a
    ctx.setLineDash([3, 2.5])
    ctx.strokeStyle = '#FB8C00'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.arc(GX, GY, 24, -Math.PI / 2, 0)
    ctx.stroke()
    ctx.restore()
    chipTxt(ctx, 'θ = 90°', -141, 15, { fs: 7.0, color: '#E65100', bg: '#FFFFFF', stroke: '#FFB74D', alpha: a })
  }

  /* ---------- 右卡：波列对比 + 能量守恒 ---------- */
  card(ctx, 52, -136, 248, 286)
  const RX = 64
  const RW = 224
  lbl(ctx, '散射前后对比', RX, -124, { fs: 8.8, weight: 800, color: C_PURPLE })

  // 波列对比
  lbl(ctx, `入射 X 射线 λ₀ = ${LAMBDA0_MO_PM.toFixed(2)} pm`, RX, -108, { fs: 7.4, weight: 800, color: C_BLUE })
  waveH(ctx, RX, RX + RW, -95, { period: 9, amp: 4, phase: tt * 3, color: '#1E88E5', lw: 1.9 })
  lbl(ctx, '散射 X 射线 λ′ = 73.51 pm（波长变长 ↑）', RX, -76, { fs: 7.4, weight: 800, color: C_ORANGE })
  if (st.hit) {
    waveH(ctx, RX, RX + RW, -63, { period: 13.5, amp: 4, phase: tt * 3, color: '#FB8C00', lw: 1.9 })
  } else {
    ctx.save()
    ctx.setLineDash([4, 3])
    ctx.strokeStyle = 'rgba(120,144,156,0.5)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(RX, -63)
    ctx.lineTo(RX + RW, -63)
    ctx.stroke()
    ctx.restore()
  }
  lbl(ctx, '波列间距示意放大（实际 λ′/λ₀ = 1.034，+3.41%）', RX, -47, { fs: fitFs(ctx, '波列间距示意放大（实际 λ′/λ₀ = 1.034，+3.41%）', RW, 6.4, 600), weight: 600, color: '#78909C' })
  hDivider(ctx, RX, RX + RW, -38)

  // 能量守恒堆叠条
  lbl(ctx, '能量守恒：E₀ = E′ + Eₖ', RX, -27, { fs: 8.2, weight: 800, color: INK })
  {
    const BAR_Y = -15
    const BAR_H = 15
    const bp = st.barP
    const wTotal = RW * bp
    const wE2 = wTotal * (R0.eOutKeV / R0.eInKeV)
    const wK = wTotal - wE2
    if (wTotal > 1) {
      ctx.save()
      rr(ctx, RX, BAR_Y, Math.max(2, wE2), BAR_H, 4)
      ctx.fillStyle = '#FB8C00'
      ctx.fill()
      if (wK > 0.5) {
        rr(ctx, RX + wE2, BAR_Y, Math.max(1.2, wK), BAR_H, 2)
        ctx.fillStyle = '#00838F'
        ctx.fill()
      }
      ctx.restore()
    }
    if (bp > 0.55) {
      lbl(ctx, 'E′ = 16.87 keV（96.7%）', RX + wE2 / 2 - 4, BAR_Y + BAR_H / 2 + 0.3, { fs: 7.4, weight: 800, color: '#FFFFFF', align: 'center', alpha: clamp01((bp - 0.55) * 4) })
      // 电子能量引线标注（条很窄，放右下）
      ctx.save()
      ctx.globalAlpha = clamp01((bp - 0.7) * 4)
      ctx.strokeStyle = '#00838F'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(RX + wE2 + 1, BAR_Y + BAR_H)
      ctx.lineTo(RX + RW - 22, 6)
      ctx.stroke()
      ctx.restore()
      lbl(ctx, 'Eₖ = 0.58 keV', RX + RW, 10, { fs: 7.0, weight: 800, color: C_TEAL, align: 'right', alpha: clamp01((bp - 0.7) * 4) })
    }
    if (bp < 0.1) {
      lbl(ctx, '碰撞后拆分显示各份能量……', RX + RW / 2, BAR_Y + BAR_H / 2, { fs: 6.8, weight: 600, color: '#90A4AE', align: 'center' })
    }
  }

  const numA = clamp01((tt - 3.4) / 0.8)
  lbl(ctx, 'E₀ = 17.44 = 16.87 + 0.58 = E′ + Eₖ ✓', RX, 26, { fs: fitFs(ctx, 'E₀ = 17.44 = 16.87 + 0.58 = E′ + Eₖ ✓', RW, 7.8, 800), weight: 800, color: '#2E7D32', alpha: numA })
  lbl(ctx, '散射角 θ = 90°：Δλ = λc(1 − cos90°) = 2.43 pm', RX, 39, { fs: fitFs(ctx, '散射角 θ = 90°：Δλ = λc(1 − cos90°) = 2.43 pm', RW, 7.4, 700), weight: 700, color: C_ORANGE, alpha: numA })
  lbl(ctx, 'λ′ = λ₀ + Δλ = 71.08 + 2.43 = 73.51 pm', RX, 52, { fs: fitFs(ctx, 'λ′ = λ₀ + Δλ = 71.08 + 2.43 = 73.51 pm', RW, 7.4, 700), weight: 700, color: '#455A64', alpha: numA })
  hDivider(ctx, RX, RX + RW, 62)

  lbl(ctx, '为什么波长会变长？', RX, 74, { fs: 7.8, weight: 800, color: C_PURPLE })
  const lines = [
    '光子（能量 hν、动量 h/λ）与静止电子弹性碰撞，',
    '把一部分能量 Eₖ 和动量交给电子 → 光子能量减小',
    'E′ < E₀ → 频率 ν′ 减小 → 波长 λ′ 变长。',
    '（不是电子“吸收再发射”：那样频率不变！）',
  ]
  lines.forEach((l, i) => lbl(ctx, l, RX, 89 + i * 12, { fs: fitFs(ctx, l, RW, 6.9, 600), weight: 600, color: '#455A64' }))
  lbl(ctx, '反冲电子：φ = 44.0°，Eₖ = 0.58 keV，pₑ = 24.27 keV/c', RX, 139, { fs: fitFs(ctx, '反冲电子：φ = 44.0°，Eₖ = 0.58 keV，pₑ = 24.27 keV/c', RW, 6.9, 800), weight: 800, color: C_TEAL })
}

/* ============================================================
 * 步骤② Δλ–θ 曲线扫描
 * ============================================================ */
const P1 = { x0: -272, x1: 58, y0: -100, y1: 92 }
const x1Of = th => P1.x0 + (th / 180) * (P1.x1 - P1.x0)
const y1Of = v => P1.y1 - (v / 5) * (P1.y1 - P1.y0)

function drawStep1(ctx, st) {
  card(ctx, -300, -136, 600, 286)
  lbl(ctx, '② 波长偏移 Δλ 与散射角 θ：Δλ = λc(1 − cosθ)', -288, -124, { fs: 8.6, weight: 800, color: C_PURPLE })
  const thVis = st.thetaVis
  const dVis = st.rVis.dLambdaPm

  // 网格
  ctx.save()
  ctx.strokeStyle = 'rgba(120,144,156,0.16)'
  ctx.lineWidth = 0.9
  for (let a = 0; a <= 180; a += 30) {
    const x = x1Of(a)
    ctx.beginPath()
    ctx.moveTo(x, P1.y0)
    ctx.lineTo(x, P1.y1)
    ctx.stroke()
  }
  for (let v = 1; v <= 5; v++) {
    const y = y1Of(v)
    ctx.beginPath()
    ctx.moveTo(P1.x0, y)
    ctx.lineTo(P1.x1, y)
    ctx.stroke()
  }
  ctx.restore()
  // 坐标轴
  ctx.save()
  ctx.strokeStyle = '#90A4AE'
  ctx.lineWidth = 1.3
  ctx.beginPath()
  ctx.moveTo(P1.x0, P1.y0 - 4)
  ctx.lineTo(P1.x0, P1.y1)
  ctx.lineTo(P1.x1 + 6, P1.y1)
  ctx.stroke()
  ctx.restore()
  for (let a = 0; a <= 180; a += 30) {
    lbl(ctx, `${a}°`, x1Of(a), P1.y1 + 11, { fs: 6.8, weight: 700, color: '#78909C', align: 'center' })
  }
  for (let v = 0; v <= 5; v++) {
    lbl(ctx, String(v), P1.x0 - 7, y1Of(v), { fs: 6.8, weight: 700, color: '#78909C', align: 'right' })
  }
  lbl(ctx, 'Δλ / pm', P1.x0 - 14, P1.y0 - 12, { fs: 7.6, weight: 800, color: '#546E7A' })
  lbl(ctx, '散射角 θ', P1.x1 + 4, P1.y1 + 25, { fs: 7.6, weight: 800, color: '#546E7A', align: 'right' })

  // 完整曲线虚影（未扫过部分）
  ctx.save()
  ctx.setLineDash([3, 3.2])
  ctx.strokeStyle = 'rgba(198,40,40,0.28)'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  let first = true
  for (let a = Math.min(180, thVis); a <= 180.001; a += 2) {
    const x = x1Of(a)
    const y = y1Of(LAMC * (1 - Math.cos((a * Math.PI) / 180)))
    if (first) { ctx.moveTo(x, y); first = false } else ctx.lineTo(x, y)
  }
  ctx.stroke()
  ctx.restore()
  // 已扫过曲线（实线）
  ctx.save()
  ctx.strokeStyle = C_RED
  ctx.lineWidth = 2.3
  ctx.lineJoin = 'round'
  ctx.beginPath()
  first = true
  for (let a = 0; a <= thVis + 0.001; a += 1.5) {
    const x = x1Of(a)
    const y = y1Of(LAMC * (1 - Math.cos((a * Math.PI) / 180)))
    if (first) { ctx.moveTo(x, y); first = false } else ctx.lineTo(x, y)
  }
  ctx.stroke()
  ctx.restore()

  // 关键点标注
  if (thVis >= 90) {
    const x = x1Of(90)
    const y = y1Of(LAMC)
    electronDot(ctx, x, y, 3.6, '')
    lbl(ctx, '90°：Δλ = λc = 2.43 pm', x + 10, y - 12, { fs: 7.0, weight: 800, color: C_PURPLE })
  }
  if (thVis >= 180) {
    const x = x1Of(180)
    const y = y1Of(2 * LAMC)
    // 180° 是扫描终点：亮红扫描点 + 读数胶囊（θ = 180° → Δλ = 4.85 pm）已直接标出，这里只保留端点圆点，不再叠一行紫色文字
    electronDot(ctx, x, y, 3.6, '')
  }

  // 扫描点 + 引导虚线 + 读数胶囊
  {
    const px = x1Of(thVis)
    const py = y1Of(dVis)
    ctx.save()
    ctx.setLineDash([2.5, 2.5])
    ctx.strokeStyle = 'rgba(198,40,40,0.5)'
    ctx.lineWidth = 1.1
    ctx.beginPath()
    ctx.moveTo(px, py)
    ctx.lineTo(px, P1.y1)
    ctx.moveTo(px, py)
    ctx.lineTo(P1.x0, py)
    ctx.stroke()
    ctx.restore()
    glowDot(ctx, px, py, 4.6, C_RED)
    const cy = Math.max(P1.y0 + 12, py - 18)
    const chipOpt = { fs: 7.2, color: C_RED, bg: '#FFFFFF', stroke: '#EF9A9A' }
    const chipLabel = `θ = ${thVis.toFixed(0)}° → Δλ = ${dVis.toFixed(2)} pm`
    // 大角度时扫描点贴近图右缘：胶囊改为右对齐、整体落在扫描点左侧，避免伸进右侧读数卡被遮挡
    if (thVis > 100) chipTxt(ctx, chipLabel, px - 10, cy, { ...chipOpt, align: 'right' })
    else chipTxt(ctx, chipLabel, Math.min(P1.x1 - 8, px + 10), cy, { ...chipOpt, align: 'left' })
  }

  // 右侧读数与速查表
  card(ctx, 72, -136, 226, 286)
  lbl(ctx, '读数与速查表', 82, -124, { fs: 8.4, weight: 800, color: C_BLUE })
  lbl(ctx, `θ = ${thVis.toFixed(0)}°`, 82, -106, { fs: 12.5, weight: 800, color: C_BLUE })
  lbl(ctx, `1 − cosθ = ${st.oneMinusCos.toFixed(3)}`, 190, -106, { fs: 8.4, weight: 700, color: C_TEAL })
  lbl(ctx, `Δλ = λc(1−cosθ) = ${dVis.toFixed(2)} pm`, 82, -88, { fs: fitFs(ctx, `Δλ = λc(1−cosθ) = ${dVis.toFixed(2)} pm`, 206, 9.8, 800), weight: 800, color: C_ORANGE })

  // 表格
  const COLX = [82, 128, 186, 250]
  lbl(ctx, 'θ', COLX[0], -70, { fs: 7.2, weight: 800, color: '#78909C' })
  lbl(ctx, '1−cosθ', COLX[1], -70, { fs: 7.2, weight: 800, color: '#78909C' })
  lbl(ctx, 'Δλ/pm', COLX[2], -70, { fs: 7.2, weight: 800, color: '#78909C' })
  lbl(ctx, 'λ′/pm', COLX[3], -70, { fs: 7.2, weight: 800, color: '#78909C' })
  hDivider(ctx, 82, 288, -61)
  TABLE.forEach((row, i) => {
    const y = -51 + i * 12.4
    const passed = row.thetaDeg <= thVis + 0.01
    const isCur = i === st.passIdx && thVis < 179.5
    if (isCur) {
      rr(ctx, 78, y - 5.6, 212, 11.8, 4)
      ctx.fillStyle = '#FFF3E0'
      ctx.fill()
    }
    const a = passed ? 1 : 0.38
    const col = isCur ? C_ORANGE : '#455A64'
    lbl(ctx, `${row.thetaDeg}°`, COLX[0], y, { fs: 7.0, weight: isCur ? 800 : 600, color: col, alpha: a })
    lbl(ctx, row.oneMinusCos.toFixed(3), COLX[1], y, { fs: 7.0, weight: 600, color: col, alpha: a })
    lbl(ctx, fmt2(row.dLambdaPm), COLX[2], y, { fs: 7.0, weight: isCur ? 800 : 600, color: col, alpha: a })
    lbl(ctx, row.lambdaPrimePm.toFixed(2), COLX[3], y, { fs: 7.0, weight: 600, color: col, alpha: a })
  })
  hDivider(ctx, 82, 288, 44)
  const q1 = '速查：θ = 90° → Δλ = λc = 2.43 pm'
  const q2 = 'θ = 180° → Δλ = 2λc = 4.85 pm（最大）'
  lbl(ctx, q1, 82, 56, { fs: fitFs(ctx, q1, 206, 7.4, 800), weight: 800, color: C_PURPLE })
  lbl(ctx, q2, 82, 69, { fs: fitFs(ctx, q2, 206, 7.4, 800), weight: 800, color: C_PURPLE })
  lbl(ctx, 'Δλ 只由散射角 θ 决定，与入射波长 λ₀ 无关', 82, 84, { fs: fitFs(ctx, 'Δλ 只由散射角 θ 决定，与入射波长 λ₀ 无关', 206, 7.2, 700), weight: 700, color: '#455A64' })
  lbl(ctx, 'θ↗ → 光子交出更多能量，Eₖ↗、E′↘', 82, 97, { fs: fitFs(ctx, 'θ↗ → 光子交出更多能量，Eₖ↗、E′↘', 206, 7.0, 600), weight: 600, color: '#546E7A' })
  // 应用小框
  rr(ctx, 81, 106, 208, 40, 7)
  ctx.fillStyle = '#FFF8E1'
  ctx.fill()
  ctx.strokeStyle = '#FFE082'
  ctx.lineWidth = 1
  ctx.stroke()
  const a1 = 'Mo Kα：λ₀ = 71.08 pm（17.44 keV）'
  const a2 = '90° 散射：Δλ/λ₀ = 2.43/71.08 = 3.41%'
  const a3 = '只有 X 射线 / γ 射线（λ₀ ~ pm）偏移才明显'
  lbl(ctx, a1, 88, 116, { fs: fitFs(ctx, a1, 194, 6.6, 700), weight: 700, color: '#6A4A12' })
  lbl(ctx, a2, 88, 127, { fs: fitFs(ctx, a2, 194, 6.6, 700), weight: 700, color: '#6A4A12' })
  lbl(ctx, a3, 88, 138, { fs: fitFs(ctx, a3, 194, 6.6, 700), weight: 700, color: '#6A4A12' })
}

/* ============================================================
 * 步骤③ 能量与动量守恒（θ = 60°）
 * ============================================================ */
function drawStep2(ctx, st) {
  /* ---------- 左卡：动量矢量图 ---------- */
  card(ctx, -300, -136, 336, 286)
  lbl(ctx, '动量守恒：p₀ = p′ + pₑ（矢量图）', -288, -124, { fs: 8.6, weight: 800, color: C_PURPLE })
  lbl(ctx, '取散射角 θ = 60°：光子偏转 60°，电子沿 φ 反冲', -288, -109, { fs: 7.2, weight: 600, color: '#546E7A' })

  const OX = -196
  const OY = 36
  const L0 = 82
  const sf = L0 / R2.eInKeV // px per (keV/c)
  const L1 = sf * R2.eOutKeV
  const LP = sf * R2.peKeVc
  const rad60 = Math.PI / 3
  const phiRad = (R2.phiDeg * Math.PI) / 180
  const T0 = [OX + L0, OY]
  const T1 = [OX + L1 * Math.cos(rad60), OY - L1 * Math.sin(rad60)]
  const TP = [OX + LP * Math.cos(phiRad), OY + LP * Math.sin(phiRad)]

  // 参考水平虚线
  ctx.save()
  ctx.setLineDash([2, 3])
  ctx.strokeStyle = 'rgba(120,144,156,0.4)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(OX, OY)
  ctx.lineTo(OX + L0 + 6, OY)
  ctx.stroke()
  ctx.restore()

  // 平行四边形虚线（p′ 末端 → p₀ 末端；pₑ 末端 → p₀ 末端）
  const par = st.par
  if (par > 0.01) {
    ctx.save()
    ctx.setLineDash([3.5, 3])
    ctx.strokeStyle = 'rgba(69,90,100,0.55)'
    ctx.lineWidth = 1.3
    // 从 p′ 末端出发向 p₀ 末端
    {
      const f = Math.min(1, par * 2)
      ctx.beginPath()
      ctx.moveTo(T1[0], T1[1])
      ctx.lineTo(T1[0] + (T0[0] - T1[0]) * f, T1[1] + (T0[1] - T1[1]) * f)
      ctx.stroke()
    }
    if (par > 0.5) {
      const f = Math.min(1, (par - 0.5) * 2)
      ctx.beginPath()
      ctx.moveTo(TP[0], TP[1])
      ctx.lineTo(TP[0] + (T0[0] - TP[0]) * f, TP[1] + (T0[1] - TP[1]) * f)
      ctx.stroke()
    }
    ctx.restore()
  }

  // 三个动量矢量
  arrowFrac(ctx, OX, OY, T0[0], T0[1], st.p0, C_BLUE, 2.6, 6.5)
  arrowFrac(ctx, OX, OY, T1[0], T1[1], st.p1, '#FB8C00', 2.4, 6.0)
  arrowFrac(ctx, OX, OY, TP[0], TP[1], st.p1, C_TEAL, 2.4, 6.0)

  // 原点
  electronDot(ctx, OX, OY, 6.2)

  // 角弧 θ（0 → −60°）与 φ（0 → +59.2°）
  if (st.p1 > 0.25) {
    const a = clamp01((st.p1 - 0.25) * 4)
    ctx.save()
    ctx.globalAlpha = a
    ctx.strokeStyle = '#FB8C00'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.arc(OX, OY, 26, -rad60, 0)
    ctx.stroke()
    ctx.strokeStyle = C_TEAL
    ctx.beginPath()
    ctx.arc(OX, OY, 27, 0, phiRad)
    ctx.stroke()
    ctx.restore()
    chipTxt(ctx, 'θ = 60°', OX + 40 * Math.cos(rad60 / 2), OY - 40 * Math.sin(rad60 / 2) - 2, { fs: 6.8, color: '#E65100', bg: '#FFFFFF', stroke: '#FFB74D', alpha: a })
    chipTxt(ctx, 'φ = 59.2°', OX + 46, OY + 27, { fs: 6.8, color: C_TEAL, bg: '#FFFFFF', stroke: '#4DD0E1', alpha: a })
  }

  // 矢量名标注
  if (st.p0 > 0.5) {
    chipTxt(ctx, 'p₀ 17.44', OX + L0 * 0.58, OY + 13, { fs: 6.8, color: C_BLUE, bg: '#FFFFFF', stroke: '#90CAF9', alpha: clamp01((st.p0 - 0.5) * 4) })
  }
  if (st.p1 > 0.5) {
    const a = clamp01((st.p1 - 0.5) * 4)
    chipTxt(ctx, 'p′ 17.15', OX + L1 * 0.56 + 30, OY - L1 * 0.56 * Math.sin(rad60) - 6, { fs: 6.8, color: '#E65100', bg: '#FFFFFF', stroke: '#FFB74D', alpha: a })
    chipTxt(ctx, 'pₑ 17.30', OX + LP * 0.55 * Math.cos(phiRad) + 40, OY + LP * 0.55 * Math.sin(phiRad) + 2, { fs: 6.8, color: C_TEAL, bg: '#FFFFFF', stroke: '#4DD0E1', alpha: a })
  }
  if (st.par >= 1) {
    chipTxt(ctx, 'p′ + pₑ = p₀ ✓', -80, -62, { fs: 7.2, color: '#2E7D32', bg: '#E8F5E9', stroke: '#A5D6A7' })
  }

  const lg1 = `p₀ = h/λ₀ = ${R2.eInKeV.toFixed(2)} keV/c；p′ = h/λ′ = ${R2.eOutKeV.toFixed(2)} keV/c`
  const lg2 = `pₑ = ${R2.peKeVc.toFixed(2)} keV/c（pₑc = √(Eₖ² + 2Eₖmₑc²)），φ = ${R2.phiDeg.toFixed(1)}°`
  lbl(ctx, lg1, -288, 124, { fs: fitFs(ctx, lg1, 312, 7.0, 700), weight: 700, color: '#455A64' })
  lbl(ctx, lg2, -288, 137, { fs: fitFs(ctx, lg2, 312, 7.0, 700), weight: 700, color: '#455A64' })

  /* ---------- 右卡：能量守恒 ---------- */
  card(ctx, 46, -136, 254, 286)
  const RX = 58
  const RW = 230
  lbl(ctx, '能量守恒：E₀ = E′ + Eₖ', RX, -124, { fs: 8.8, weight: 800, color: C_PURPLE })
  lbl(ctx, '光子 + 静止电子 → 散射光子 + 反冲电子', RX, -108, { fs: fitFs(ctx, '光子 + 静止电子 → 散射光子 + 反冲电子', RW, 7.0, 600), weight: 600, color: '#546E7A' })

  const bp = st.barP
  // 三条能量条
  const rows = [
    { label: `入射光子 E₀ = hc/λ₀ = ${R2.eInKeV.toFixed(2)} keV`, ratio: 1, col: '#42A5F5', ly: -90, by: -81 },
    { label: `散射光子 E′ = hc/λ′ = ${R2.eOutKeV.toFixed(2)} keV`, ratio: R2.eOutKeV / R2.eInKeV, col: '#FB8C00', ly: -60, by: -51 },
    { label: `反冲电子 Eₖ = (γ−1)mₑc² = ${R2.keKeV.toFixed(2)} keV`, ratio: R2.keKeV / R2.eInKeV, col: '#00838F', ly: -30, by: -21 },
  ]
  rows.forEach(r => {
    lbl(ctx, r.label, RX, r.ly, { fs: fitFs(ctx, r.label, RW, 7.4, 800), weight: 800, color: r.col === '#42A5F5' ? C_BLUE : r.col === '#FB8C00' ? C_ORANGE : C_TEAL })
    // 底槽
    rr(ctx, RX, r.by, RW, 12, 4)
    ctx.fillStyle = '#F1F4F7'
    ctx.fill()
    if (bp > 0.01) {
      const w = Math.max(r.ratio < 0.05 ? 7 : 3, RW * r.ratio * bp)
      rr(ctx, RX, r.by, Math.min(RW, w), 12, 4)
      ctx.fillStyle = r.col
      ctx.fill()
    }
  })
  if (bp > 0.4) lbl(ctx, '仅占 1.7%（条长示意）', RX + 16, -15, { fs: 6.4, weight: 600, color: '#78909C', alpha: clamp01((bp - 0.4) * 4) })

  const eq = `E₀ = E′ + Eₖ：${R2.eInKeV.toFixed(2)} = ${R2.eOutKeV.toFixed(2)} + ${R2.keKeV.toFixed(2)} ✓`
  lbl(ctx, eq, RX, -1, { fs: fitFs(ctx, eq, RW, 8.2, 800), weight: 800, color: '#2E7D32', alpha: clamp01((bp - 0.85) * 8) })
  hDivider(ctx, RX, RX + RW, 10)

  lbl(ctx, '由能量 + 动量守恒求波长偏移', RX, 22, { fs: 7.8, weight: 800, color: INK })
  const L = [
    [`Δλ = λc(1 − cos60°) = 2.426 × 0.5 = ${R2.dLambdaPm.toFixed(2)} pm`, 36, C_ORANGE, 700],
    [`λ′ = λ₀ + Δλ = 71.08 + ${R2.dLambdaPm.toFixed(2)} = ${R2.lambdaPrimePm.toFixed(2)} pm`, 49, '#455A64', 700],
    [`x 方向：p₀ = p′cosθ + pₑcosφ → ${R2.eInKeV.toFixed(2)} = ${(R2.eOutKeV * 0.5).toFixed(2)} + ${(R2.peKeVc * Math.cos(phiRad)).toFixed(2)} ✓`, 63, '#455A64', 600],
    [`y 方向：0 = p′sinθ − pₑsinφ → ${(R2.eOutKeV * Math.sin(rad60)).toFixed(2)} = ${(R2.peKeVc * Math.sin(phiRad)).toFixed(2)} ✓`, 76, '#455A64', 600],
    [`光子动量 p = h/λ：λ′ 变大 → p′ 变小（${R2.eInKeV.toFixed(2)} → ${R2.eOutKeV.toFixed(2)} keV/c）`, 90, '#546E7A', 600],
  ]
  L.forEach(([text, y, col, w]) => lbl(ctx, text, RX, y, { fs: fitFs(ctx, text, RW, 7.2, w), weight: w, color: col }))
  hDivider(ctx, RX, RX + RW, 100)
  rr(ctx, RX - 2, 108, RW + 4, 32, 7)
  ctx.fillStyle = '#E0F7FA'
  ctx.fill()
  ctx.strokeStyle = '#80DEEA'
  ctx.lineWidth = 1
  ctx.stroke()
  const f1 = `反冲电子：Eₖ = ${R2.keKeV.toFixed(2)} keV，φ = ${R2.phiDeg.toFixed(1)}°`
  const f2 = `pₑ = ${R2.peKeVc.toFixed(2)} keV/c（相对论关系 pₑ²c² = Eₖ² + 2Eₖmₑc²）`
  lbl(ctx, f1, RX + RW / 2, 119, { fs: fitFs(ctx, f1, RW - 10, 7.6, 800), weight: 800, color: C_TEAL, align: 'center' })
  lbl(ctx, f2, RX + RW / 2, 132, { fs: fitFs(ctx, f2, RW - 10, 6.8, 700), weight: 700, color: '#00838F', align: 'center' })
}

/* ============================================================
 * 步骤④ 线性拟合 Δλ – (1 − cosθ)
 * ============================================================ */
const P3 = { x0: -250, x1: 34, y0: -100, y1: 92 }
const x3Of = v => P3.x0 + (v / 2.1) * (P3.x1 - P3.x0)
const y3Of = v => P3.y1 - (v / 5.2) * (P3.y1 - P3.y0)

function drawStep3(ctx, st) {
  card(ctx, -300, -136, 600, 286)
  lbl(ctx, '④ 线性拟合：Δλ 对 (1 − cosθ) 作图 —— 过原点的直线', -288, -124, { fs: 8.6, weight: 800, color: C_PURPLE })

  // 网格
  ctx.save()
  ctx.strokeStyle = 'rgba(120,144,156,0.16)'
  ctx.lineWidth = 0.9
  for (const xv of [0.5, 1, 1.5, 2]) {
    const x = x3Of(xv)
    ctx.beginPath()
    ctx.moveTo(x, P3.y0)
    ctx.lineTo(x, P3.y1)
    ctx.stroke()
  }
  for (let v = 1; v <= 5; v++) {
    const y = y3Of(v)
    ctx.beginPath()
    ctx.moveTo(P3.x0, y)
    ctx.lineTo(P3.x1, y)
    ctx.stroke()
  }
  ctx.restore()
  // 轴
  ctx.save()
  ctx.strokeStyle = '#90A4AE'
  ctx.lineWidth = 1.3
  ctx.beginPath()
  ctx.moveTo(P3.x0, P3.y0 - 4)
  ctx.lineTo(P3.x0, P3.y1)
  ctx.lineTo(P3.x1 + 6, P3.y1)
  ctx.stroke()
  ctx.restore()
  for (const xv of [0, 0.5, 1, 1.5, 2]) {
    lbl(ctx, xv === 0 ? '0' : xv.toFixed(1), x3Of(xv), P3.y1 + 11, { fs: 6.8, weight: 700, color: '#78909C', align: 'center' })
  }
  for (let v = 0; v <= 5; v++) {
    lbl(ctx, String(v), P3.x0 - 7, y3Of(v), { fs: 6.8, weight: 700, color: '#78909C', align: 'right' })
  }
  lbl(ctx, 'Δλ / pm', P3.x0, P3.y0 - 12, { fs: 7.6, weight: 800, color: '#546E7A' })
  lbl(ctx, '1 − cosθ', P3.x1 + 4, P3.y1 + 25, { fs: 7.6, weight: 800, color: '#546E7A', align: 'right' })

  // 拟合直线（逐段画出）
  if (st.fitP > 0.01) {
    const xEnd = 2.0 * Math.min(1, st.fitP)
    ctx.save()
    ctx.strokeStyle = C_RED
    ctx.lineWidth = 2.4
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(x3Of(0), y3Of(0))
    ctx.lineTo(x3Of(xEnd), y3Of(FIT.slope * xEnd))
    ctx.stroke()
    ctx.restore()
  } else {
    // 理论线虚影
    ctx.save()
    ctx.setLineDash([3, 3])
    ctx.strokeStyle = 'rgba(198,40,40,0.25)'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(x3Of(0), y3Of(0))
    ctx.lineTo(x3Of(2.0), y3Of(FIT.slope * 2.0))
    ctx.stroke()
    ctx.restore()
  }

  // 斜率三角形
  if (st.fitP >= 1) {
    const xA = 0.5
    const xB = 1.5
    const yA = FIT.slope * xA
    const yB = FIT.slope * xB
    ctx.save()
    ctx.setLineDash([3.2, 2.6])
    ctx.strokeStyle = 'rgba(21,101,192,0.7)'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(x3Of(xA), y3Of(yA))
    ctx.lineTo(x3Of(xB), y3Of(yA))
    ctx.lineTo(x3Of(xB), y3Of(yB))
    ctx.stroke()
    ctx.restore()
    lbl(ctx, 'Δx = 1.0', (x3Of(xA) + x3Of(xB)) / 2, y3Of(yA) + 10, { fs: 6.8, weight: 800, color: C_BLUE, align: 'center' })
    lbl(ctx, `Δy = ${FIT.slope.toFixed(3)} pm`, x3Of(xB) - 5, (y3Of(yA) + y3Of(yB)) / 2, { fs: 6.8, weight: 800, color: C_BLUE, align: 'right' })
    chipTxt(ctx, `斜率 k = Δy/Δx = ${FIT.slope.toFixed(3)} pm = λc`, -62, 68, { fs: 7.6, color: C_ORANGE, bg: '#FFF3E0', stroke: '#FFB74D' })
  }

  // 数据点
  FIT_PTS.forEach((p, i) => {
    if (i >= st.nShown) return
    const px = x3Of(p.x)
    const py = y3Of(p.y)
    glowDot(ctx, px, py, 4.0, C_PURPLE)
    const th = TABLE[i + 1].thetaDeg
    lbl(ctx, `${th}°`, px + 6, py + 8, { fs: 6.4, weight: 700, color: '#6A1B9A' })
  })
  // 特殊标注
  if (st.nShown >= 4) {
    lbl(ctx, 'θ=90°：(1, 2.426 pm)', x3Of(1) - 8, y3Of(FIT.slope) - 14, { fs: 6.6, weight: 800, color: C_PURPLE, align: 'right' })
  }
  lbl(ctx, `已取数据点 ${st.nShown} / ${FIT.n}`, P3.x1, -112, { fs: 7.2, weight: 700, color: '#546E7A', align: 'right' })

  /* ---------- 右卡 ---------- */
  card(ctx, 52, -136, 248, 286)
  const RX = 62
  const RW = 228
  lbl(ctx, '线性拟合结果与结论', RX, -124, { fs: 8.6, weight: 800, color: C_BLUE })
  lbl(ctx, '过原点最小二乘拟合：y = k·x（x = 1 − cosθ，y = Δλ）', RX, -110, { fs: fitFs(ctx, '过原点最小二乘拟合：y = k·x（x = 1 − cosθ，y = Δλ）', RW, 6.9, 600), weight: 600, color: '#546E7A' })

  const show = st.slopeShown
  lbl(ctx, show ? `斜率 k = ${FIT.slope.toFixed(3)} pm` : '斜率 k = …（拟合中）', RX, -92, { fs: 11.5, weight: 800, color: show ? C_RED : '#90A4AE' })
  lbl(ctx, `理论 λc = h/(mₑc) = ${LAMC.toFixed(3)} pm`, RX, -74, { fs: 8.0, weight: 800, color: C_TEAL, alpha: show ? 1 : 0.45 })
  const dvTxt = show ? `相对偏差 0.0%（${FIT.n} 点，最大残差 < 0.001 pm）` : `${FIT.n} 个数据点，等待拟合…`
  lbl(ctx, dvTxt, RX, -59, { fs: fitFs(ctx, dvTxt, RW, 7.0, 600), weight: 600, color: '#546E7A', alpha: show ? 1 : 0.45 })

  // 5 个代表点表
  const fiveIdx = [1, 3, 4, 5, 7] // 30°,60°,90°,120°,180°
  const COLX = [RX, RX + 40, RX + 104, RX + 166]
  lbl(ctx, 'θ', COLX[0], -42, { fs: 7.0, weight: 800, color: '#78909C' })
  lbl(ctx, '1−cosθ', COLX[1], -42, { fs: 7.0, weight: 800, color: '#78909C' })
  lbl(ctx, 'Δλ/pm', COLX[2], -42, { fs: 7.0, weight: 800, color: '#78909C' })
  lbl(ctx, 'Δλ/(1−cosθ)', COLX[3], -42, { fs: 7.0, weight: 800, color: '#78909C' })
  hDivider(ctx, RX, RX + RW, -34)
  fiveIdx.forEach((ti, i) => {
    const row = TABLE[ti]
    const y = -25 + i * 11
    const shown = st.nShown >= ti // 对应第 ti 个点（1-based 顺序点）
    const a = shown ? 1 : 0.32
    lbl(ctx, `${row.thetaDeg}°`, COLX[0], y, { fs: 6.9, weight: 600, color: '#455A64', alpha: a })
    lbl(ctx, row.oneMinusCos.toFixed(3), COLX[1], y, { fs: 6.9, weight: 600, color: '#455A64', alpha: a })
    lbl(ctx, fmt2(row.dLambdaPm), COLX[2], y, { fs: 6.9, weight: 600, color: '#455A64', alpha: a })
    lbl(ctx, (row.dLambdaPm / row.oneMinusCos).toFixed(3), COLX[3], y, { fs: 6.9, weight: 700, color: C_ORANGE, alpha: a })
  })
  hDivider(ctx, RX, RX + RW, 30)

  lbl(ctx, '对比：经典波动说 vs 光子说', RX, 42, { fs: 8.0, weight: 800, color: INK })
  const c1 = '✗ 经典波动说（汤姆孙）：X 射线是电磁波，电子'
  const c2 = '   在交变电场中受迫振动，辐射频率应不变 → Δλ = 0'
  const c3 = '✓ 光子说（康普顿）：光子 E = hν、p = h/λ 与电子'
  const c4 = '   弹性碰撞，交出能量 → ν 减小、λ 变长'
  lbl(ctx, c1, RX, 55, { fs: fitFs(ctx, c1, RW, 6.9, 700), weight: 700, color: '#C62828' })
  lbl(ctx, c2, RX, 66, { fs: fitFs(ctx, c2, RW, 6.9, 700), weight: 700, color: '#C62828' })
  lbl(ctx, c3, RX, 79, { fs: fitFs(ctx, c3, RW, 6.9, 800), weight: 800, color: '#2E7D32' })
  lbl(ctx, c4, RX, 90, { fs: fitFs(ctx, c4, RW, 6.9, 800), weight: 800, color: '#2E7D32' })

  const z1 = 'Δλ = λc(1 − cosθ)：7 个点落在过原点的一条直线上，'
  const z2 = '斜率 = λc = h/(mₑc) = 2.426 pm（与理论值一致）'
  lbl(ctx, z1, RX, 104, { fs: fitFs(ctx, z1, RW, 7.2, 700), weight: 700, color: '#455A64' })
  lbl(ctx, z2, RX, 116, { fs: fitFs(ctx, z2, RW, 7.2, 700), weight: 700, color: '#455A64' })
  rr(ctx, RX - 2, 124, RW + 4, 22, 6)
  ctx.fillStyle = '#FFF3E0'
  ctx.fill()
  ctx.strokeStyle = '#FFB74D'
  ctx.lineWidth = 1
  ctx.stroke()
  const z3 = '康普顿散射 + 光电效应 → 光具有粒子性 ✓'
  lbl(ctx, z3, RX + RW / 2, 135.5, { fs: fitFs(ctx, z3, RW - 10, 8.0, 800), weight: 800, color: C_ORANGE, align: 'center' })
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

  lbl(ctx, '康普顿散射 · 实验演示', -300, -177, { color: INK, fs: 15, weight: 800 })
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
export default function ComptonScene() {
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
      if (s.step === 0) key = `0|${mode}|${st.hit ? 1 : 0}${st.arrived ? 1 : 0}|${Math.round(st.barP * 20)}`
      else if (s.step === 1) key = `1|${mode}|${Math.round(st.thetaVis)}`
      else if (s.step === 2) key = `2|${mode}|${Math.round(st.p0 * 10)}|${Math.round(st.p1 * 10)}|${Math.round(st.barP * 10)}|${st.checkP >= 1 ? 1 : 0}`
      else key = `3|${mode}|${st.nShown}|${Math.round(st.fitP * 10)}`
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
    '▶ 演示：X 射线被石墨散射（θ = 90°）',
    '▶ 演示：θ 从 0° 扫到 180°（Δλ–θ 曲线）',
    '▶ 演示：θ = 60° 的能量与动量守恒',
    '▶ 演示：逐点测量并过原点拟合（斜率 = λc）',
  ]
  const PRIMARY_RUN = [
    '正在演示：光子撞电子 → 散射光子 λ′ 变长…',
    '正在演示：θ↑ → Δλ↑（扫描曲线）…',
    '正在演示：画出动量三角形、能量条…',
    '正在演示：取点 → 过原点拟合直线…',
  ]
  const primaryLabel = !s.run ? PRIMARY_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]

  const liveItems = step === 0
    ? [
      ['散射角 θ', '90°', C_BLUE],
      ['波长偏移 Δλ', '2.43 pm', C_ORANGE],
      ['电子动能 Eₖ', '0.58 keV', C_TEAL],
    ]
    : step === 1
      ? [
        ['散射角 θ', `${st.thetaVis.toFixed(0)}°`, C_BLUE],
        ['1 − cosθ', st.oneMinusCos.toFixed(3), C_TEAL],
        ['波长偏移 Δλ', `${st.rVis.dLambdaPm.toFixed(2)} pm`, C_ORANGE],
      ]
      : step === 2
        ? [
          ['散射角 θ', '60°', C_BLUE],
          ['光子能量 E′', `${R2.eOutKeV.toFixed(2)} keV`, C_ORANGE],
          ['电子动能 Eₖ', `${R2.keKeV.toFixed(2)} keV`, C_TEAL],
        ]
        : [
          ['斜率 k', st.slopeShown ? `${FIT.slope.toFixed(3)} pm` : '…', C_RED],
          ['理论 λc', `${LAMC.toFixed(3)} pm`, C_TEAL],
          ['数据点', `${st.nShown}/${FIT.n}`, C_PURPLE],
        ]

  const footNote = compact
    ? 'Δλ = λc(1−cosθ) · λc = h/(mₑc) = 2.426 pm · E₀ = E′ + Eₖ'
    : 'Δλ = λ′ − λ₀ = λc(1−cosθ) · λc = h/(mₑc) = 2.426 pm · E = hc/λ，p = h/λ · 数值由 comptonModel.js 精确给出'
  const title = '康普顿散射 — 光子的粒子性'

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
        <NbComptonLab key={labKey} />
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
                <div style={styles.panelTitle}>🔬 康普顿散射 · 光子的粒子性</div>
                <div style={styles.panelSub}>λ′ 比 λ₀ 长 · Δλ = λc(1−cosθ) · 能量与动量守恒 · 线性拟合测 λc</div>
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