/**
 * NuclearReactionScene.jsx — 「核裂变与核聚变模拟」Tab1 实验演示（四步墨线动画）+ Tab2 壳（NbNuclearReactionLab）
 *
 * 四步（画布设计坐标 620×380，原点居中，与 ElectronDoubleSlitScene 版式一致）：
 *   ① 核裂变与质量亏损（8.6 s）：慢中子入 → ²³⁵U 俘获 → ²³⁶U* 剧烈振荡拉长 → 分裂为 ¹⁴¹Ba + ⁹²Kr + 3n + γ；
 *      右侧卡：方程、A/Z 守恒、m前 = 236.052595 u、m后 = 235.866565 u、Δm = 0.186030 u → ΔE = 173.3 MeV。
 *   ② 链式反应与临界（8.8 s）：三列对比 26 kg（0.5 m_c, k=0.50 次临界 → 熄灭）/ 52 kg（m_c, k=1.00 临界 → 自持）/
 *      78 kg（1.5 m_c, k=1.50 超临界 → 激增）；每代 0.62 s，共 13 代（g = 0..12），逐代柱状图 F(g)（simulateChain 固定种子 seed=7），
 *      13 代累计：19 / 103 / 1976 次（末代 0 / 15 / 680 次）。
 *   ③ 核聚变（8.6 s）：温度从 10⁴ K 指数升到 10⁸ K：低温时库仑斥力把 ²H、³H 撞回 → 升到 ~10⁸ K 后越过势垒熔合闪光，
 *      ⁴He（3.5 MeV）与 ¹n（14.1 MeV）反向飞出（动量守恒）；右侧卡 Δm = 0.018883 u → 17.59 MeV。
 *   ④ 比结合能曲线与质能方程（7.6 s）：BE_DATA 绘制（²H 1.11 → ⁴He 7.07 → ⁵⁶Fe 8.79 / ⁶²Ni 8.795 峰 → ²³⁵U 7.59），
 *      依次标出聚变箭头（轻核 → ⁴He）、裂变箭头（²³⁵U → ¹⁴¹Ba、⁹²Kr），右侧卡 ΔE = Δm·c²、1 u ↔ 931.5 MeV。
 *
 * 物理模型见 nuclearReactionModel.js（FISSION_ANALYSIS / FUSION_ANALYSIS / BE_DATA / simulateChain）。
 * 口径说明：裂变按 ¹⁴¹Ba + ⁹²Kr 这一具体通道的精确质量计算 ΔE = 173.3 MeV（不同通道 170–210 MeV，教材常取平均约 200 MeV），
 * Tab1 步骤①注意事项与 Tab2 提示均注明。
 */
import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import SceneShell from '../ui/SceneShell'
import { useCompactUI } from '../utils/compactUI'
import NbNuclearReactionLab from './NbNuclearReactionLab'
import { chip } from './brownianRig'
import {
  FISSION_ANALYSIS,
  BE_DATA,
  BE_A_MAX,
  BE_V_MAX,
  BE_PEAK,
  simulateChain,
  MAX_GEN,
  MASS_OPTIONS,
  CRITICAL_MASS_KG,
  SOURCE_S,
} from './nuclearReactionModel'

const DESIGN_W = 620
const DESIGN_H = 380
const FONT = '"Microsoft YaHei", "PingFang SC", sans-serif'

const INK = '#37474F'
const C_RED = '#C62828'
const C_BLUE = '#1565C0'
const C_TEAL = '#00838F'
const C_ORANGE = '#E65100'
const C_PURPLE = '#6A1B9A'
const C_GREEN = '#2E7D32'

const clamp01 = v => Math.max(0, Math.min(1, v))
const ease = p => p * p * (3 - 2 * p)
const easeOut = p => 1 - Math.pow(1 - p, 3)
const lerp = (a, b, p) => a + (b - a) * p

/* ---------------- 时间表 ---------------- */
/* 步骤① 裂变 */
const S0_N0 = 0.3
const S0_HIT = 1.55
const S0_OSC0 = 1.8
const S0_SPLIT = 4.15
const S0_FLY_END = 5.15
/* 步骤② 链式反应：13 代 × 0.62 s */
const S1_GEN_T = 0.62
const S1_END = S1_GEN_T * (MAX_GEN + 1) // 8.06 s
/* 步骤③ 聚变 */
const S2_HEAT = 3.0
const S2_FUSE = 4.2
const S2_FLY_END = 5.4
/* 步骤④ 比结合能：阶段切换时刻 */
const S3_T1 = 2.0
const S3_T2 = 3.8
const S3_T3 = 5.5

const DUR = [8.6, S1_END + 0.74, 8.6, 7.6]

/* ---------------- 固定种子链式反应（26 / 52 / 78 kg，r = 0，seed = 7） ---------------- */
const CHAINS = MASS_OPTIONS.map(m => ({ massKg: m, ...simulateChain({ massKg: m, rod: 0, seed: 7 }) }))
const CHAIN_VIEW = [
  { ch: CHAINS[0], color: C_ORANGE, ymax: 4, remark: '中子泄漏多 → 不能自持，熄灭' },
  { ch: CHAINS[1], color: C_GREEN, ymax: 16, remark: '每个裂变恰好维持 1 个 → 自持缓增' },
  { ch: CHAINS[2], color: C_RED, ymax: 800, remark: 'F(g) 按 k^g 指数剧增' },
]

const STEPS = [
  { short: '① 裂变·Δm', name: '① 核裂变与质量亏损：²³⁵U + ¹n → ¹⁴¹Ba + ⁹²Kr + 3¹n，Δm = 0.1860 u → 173.3 MeV' },
  { short: '② 链式反应', name: '② 链式反应与临界：26 / 52 / 78 kg 对比 —— 次临界熄灭、临界自持、超临界激增' },
  { short: '③ 核聚变', name: '③ 核聚变：升温到 ~10⁸ K 克服库仑斥力，²H + ³H → ⁴He + ¹n + 17.59 MeV' },
  { short: '④ 比结合能', name: '④ 比结合能曲线与质能方程：向比结合能增大的方向反应，ΔE = Δm·c²' },
]

const LESSON = {
  purpose: '知道核裂变、核聚变和链式反应，知道质量亏损与质能方程 ΔE = Δm·c² 并能用它计算核反应释放的能量；了解比结合能曲线，知道轻核聚变、重核裂变都向比结合能增大的方向进行并放出核能；了解核反应堆控制链式反应的基本原理（临界质量、控制棒）以及聚变需要极高温度的原因。',
  principle: '① 质能方程与质量亏损：爱因斯坦质能方程 ΔE = Δm·c²。核反应中反应前后总质量（静止质量）减少 Δm（质量亏损），减少的质量对应的能量 ΔE 就是释放的核能。1 u（原子质量单位，1 u = 1.6605×10⁻²⁷ kg）对应的能量 ΔE = 1 u·c² = 931.494 MeV ≈ 931.5 MeV（c = 3.00×10⁸ m/s，1 MeV = 1.60×10⁻¹³ J）。② 核裂变与链式反应：重核 ²³⁵U 俘获一个慢中子后分裂为两个中等质量核，如 ²³⁵₉₂U + ¹₀n → ¹⁴¹₅₆Ba + ⁹²₃₆Kr + 3¹₀n（质量数 235 + 1 = 141 + 92 + 3×1 = 236，电荷数 92 = 56 + 36 = 92 守恒）。该裂变道反应物质量 235.04393 + 1.008665 = 236.052595 u，生成物质量 140.91441 + 91.92616 + 3×1.008665 = 235.866565 u，质量亏损 Δm = 0.186030 u，释放核能 ΔE = 0.186030 × 931.494 MeV ≈ 173.3 MeV（不同裂变产物通道放能约 170–210 MeV，教材常取平均约 200 MeV）。裂变放出的中子再引起其他 ²³⁵U 核裂变，一代代延续下去叫链式反应。用有效增殖系数 k_eff 描述：k_eff < 1 次临界（不能自持，熄灭）、k_eff = 1 临界（恰好自持）、k_eff > 1 超临界（裂变数逐代剧增）。能维持链式反应的最小铀块质量叫临界质量（裸球高浓 ²³⁵U 约 52 kg）；控制棒（碳化硼 B₄C、镉等吸收中子的材料）插入越深，k_eff 越小。③ 核聚变与比结合能：比结合能 = 原子核的结合能 / 核子数，中等质量核比结合能最大（⁵⁶Fe 8.79、⁶²Ni 8.795 MeV/核子附近最高），轻核（²H 1.11）和重核（²³⁵U 7.59）较小。轻核结合成中等核（聚变）或重核分裂成中等核（裂变）都比结合能增大、发生质量亏损并放出核能。氘氚聚变 ²H + ³H → ⁴He + ¹n：2.014102 + 3.016049 − (4.002603 + 1.008665) = 0.018883 u → ΔE ≈ 17.59 MeV（⁴He 约 3.5 MeV，中子约 14.1 MeV）。原子核都带正电，常温下库仑斥力使它们相互排斥，必须把温度升到约 10⁸ K（热核反应），核的热运动动能才足以让它们接近到核力作用范围（约 10⁻¹⁵ m）发生聚变。',
  apparatus: '演示动画（四步墨线）：慢中子、²³⁵U 核（红球质子、灰蓝球中子示意）、裂变碎片 ¹⁴¹Ba / ⁹²Kr、中子与 γ 光子；三组链式反应逐代柱状图（26 / 52 / 78 kg）；聚变温度计与 ²H、³H、⁴He、中子；比结合能曲线与质能方程卡。实验台（见「自己动手」）：① 中子源（Am–Be 中子源 + 铅屏蔽罐）；② ²³⁵U 燃料块（石墨慢化体堆芯，26 / 52 / 78 kg 可选）；③ 控制棒（B₄C，插入深度 0–100% 可调）；④ 中子计数器（BF₃ 计数管 + 定标器，LED 显示每代裂变数 F 与累计裂变次数）。',
}

const HANDS_ON = {
  goal: '装配「链式反应堆芯实验台」：按顺序把中子源、²³⁵U 燃料块（石墨慢化体堆芯）、控制棒、中子计数器装好，启动链式反应，观察不同铀块质量（26 / 52 / 78 kg，对应 0.5 m_c / m_c / 1.5 m_c）下裂变数 F(g) 随代数 g 的演化 —— 次临界熄灭、临界自持、超临界激增；再拖动「控制棒插入深度」滑块吸收中子，把超临界压回次临界，体会反应堆控制棒的作用；每次演示完 13 代自动记入实验记录表并给出结论。',
  apparatus: '① 中子源：Am–Be（镅–铍）中子源封在铅屏蔽罐中，出束口对准堆芯，每代向堆芯注入 6 个中子（教学设定，用于点燃链式反应）；② ²³⁵U 燃料块 + 石墨慢化体堆芯：高浓铀-235 块（每块 26 kg，可装 1 / 2 / 3 块 = 26 / 52 / 78 kg）嵌在石墨砖中，石墨把裂变放出的快中子慢化为更易被 ²³⁵U 俘获的慢中子；③ 控制棒：2 根碳化硼（B₄C）吸收中子棒 + 顶部驱动机构，插入深度 r = 0–100% 可调（滑块，5% 一档），插到底吸收 90% 的中子；④ 中子计数器：BF₃ 正比计数管 + 定标器，LED 显示每代裂变数 F（计数/代）与累计裂变次数 Σ，计数率指示条为对数刻度（1 → 10 → 100 → 1000 次）。实验台顶部左卡画各代裂变数 F(g) 柱状图与理论期望曲线 E[F(g)]（虚线），右卡显示 k_eff、当前代数 g、本代裂变数 F 与累计释放能量。',
  steps: [
    '按顺序装配 4 件器材：① 中子源 → ② ²³⁵U 燃料块 → ③ 控制棒 → ④ 中子计数器（点右侧橙色「▶」按钮，或直接点画布上亮着的虚线框）。装好后默认铀块 m = 52 kg（= 临界质量 m_c）、控制棒插入 0%：k_eff = (m/m_c)(1 − 0.9r) = 1.00（临界）。',
    '点「▶ 启动链式反应」：中子源每代放出 6 个中子点火，画面逐代演示 13 代（g = 0…12；慢动示意：1 代 1.2 s，全程 15.6 s）；堆芯铀块上闪光表示本代裂变、浅蓝小球表示放出的 3 个中子，定标器逐代刷新 F(g) 与累计次数，上方柱状图逐代长出柱子并画出理论期望虚线。中途可点「■ 暂停」/「▶ 继续」。',
    '默认 52 kg、控制棒 0%：k_eff = 1.00 临界 —— 13 代累计 103 次裂变（末代 15 次），裂变数随中子源持续注入线性缓增，链式反应恰好自持。记录表自动写入一行，结论卡给出“临界（k_eff = 1.00）”。',
    '换铀块质量再测两组：点「26 kg」（0.5 m_c）→ k_eff = 0.50 次临界：13 代累计仅 19 次裂变（平均每代约 1.5 次，全靠中子源维持零星裂变）→ 熄灭；点「78 kg」（1.5 m_c）→ k_eff = 1.50 超临界：第 0 代 3 次 → 第 12 代 680 次，累计 1976 次、释放约 3.4×10⁵ MeV ≈ 5.5×10⁻⁸ J → 激增。每测一次自动追加一行记录。',
    '控制棒实验：在 78 kg 超临界状态下往右拖「控制棒插入深度 r」滑块（0 → 100%，每档 5%）：k_eff = 1.50 × (1 − 0.9r) 逐渐减小 —— 拖到 40% 时 k_eff = 1.50×0.64 = 0.96 < 1 已是次临界，再启动一次会看到裂变数被压下去（不会激增）；拖到 100% 时 k_eff = 0.15，几乎全部中子被吸收。点「↺ 清空重来」可清空本次演示（记录保留）；「↺ 重新开始」复位全部。',
  ],
  note: '实验台为写实示意画法（正面视角，从左到右：中子源 → 堆芯 → 计数管 → 定标器；器材外形、块数与尺寸为示意，非真实比例）。链式反应为教学简化模型：k_eff = (m/m_c)(1 − 0.9r)，每个中子引起下一代裂变的概率 p = k_eff/3；F(0) 为 6 个源中子里引起裂变的个数，F(g+1) 为 3F(g) + 6 个中子里引起裂变的个数（二项抽样，固定种子可复现）；理论期望 E[F(g)] = 2k(1 − k^(g+1))/(1 − k)（k = 1 时为 2(g+1)）。不带中子源时次临界装置的裂变数会衰减到 0，带恒定中子源时稳定在有限小值 2k/(1−k)（如 k = 0.5 → 2 次/代）—— 这就是“次临界熄灭、全靠源维持”的图景。屏显 1 代 = 1.2 s 为慢动示意：真实链式反应每个中子代时间约 10⁻⁴ s 量级（缓发中子 0.1 s 量级），微秒到毫秒内完成。累计释放能量按本道裂变 173.3 MeV/次 估算（不同裂变产物通道放能 170–210 MeV，教材常取平均约 200 MeV）；真实反应堆 k_eff 需精确控制在 1 附近（缓发中子 + 控制棒），绝非本简化模型的恒定参数。数据参考：裸球高浓 ²³⁵U 临界质量约 52 kg（实际随浓缩度、反射层、慢化条件变化）。',
}

const STEP_GUIDE = [
  [
    '点击「▶ 演示」：一个慢中子（¹n）从左侧缓缓飞来，被 ²³⁵U 核俘获，形成高度激发的复合核 ²³⁶U*。',
    '盯住复合核：²³⁶U* 剧烈振荡、被拉长（像水滴被拉成哑铃）—— 激发能转化为形变能，核变得极不稳定。',
    '约 1 秒后（4.15 s 处）复合核分裂：大碎片 ¹⁴¹Ba 向右上方、小碎片 ⁹²Kr 向右下方飞开，同时放出 3 个快中子和 γ 光子（闪光）。',
    '看右侧卡逐行出现的数据：²³⁵₉₂U + ¹₀n → ¹⁴¹₅₆Ba + ⁹²₃₆Kr + 3¹₀n（A 与 Z 守恒）；m前 = 236.052595 u、m后 = 235.866585 u → Δm = 0.186030 u → ΔE = Δm·c² = 0.186030 × 931.494 MeV ≈ 173.3 MeV。',
  ],
  [
    '点击「▶ 演示」：三列同时逐代演化（每代 0.62 s，共 13 代 g = 0…12）—— 26 kg（0.5 m_c，k = 0.50）、52 kg（m_c，k = 1.00）、78 kg（1.5 m_c，k = 1.50），都含每代 6 个中子的点火源。',
    '左列 26 kg（次临界）：柱高始终很低（≤ 3 次），累计仅 19 次 —— 中子泄漏多，平均 3 个中子里只有约 0.5 个能引起下一次裂变，链式反应不能自持，全靠中子源维持零星裂变。',
    '中列 52 kg（临界）：柱高缓慢增大到 15 次，累计 103 次 —— 恰好达到临界质量，每个裂变放出的 3 个中子平均恰好有 1 个引起下一代裂变，链式反应恰好自持（中子源使它随代数线性缓增）。',
    '右列 78 kg（超临界）：柱子逐代猛长 —— 3 → 9 → 18 → 29 → 59 → 125 → 286 → 680 次，累计 1976 次，链式反应按 k^g 指数激增！思考：怎样把它压下来？插入吸收中子的控制棒（见「自己动手」）。',
  ],
  [
    '点击「▶ 演示」：左侧温度计读数从 10⁴ K 指数升高到 10⁸ K；²H（氘）与 ³H（氚）一次次迎面相撞、又被库仑斥力（红色斥力弧）推回去 —— 温度不够高时它们根本靠不到一起。',
    '当温度达到 ~10⁸ K（上亿度）：两核的热运动动能足以克服库仑斥力，靠近到核力作用范围（约 10⁻¹⁵ m）—— 4.2 s 处熔合闪光，发生聚变！',
    '聚变产物 ⁴He（氦核）和中子 ¹n 沿相反方向飞出（动量守恒）：质量小得多的中子带走了大部分能量（14.1 MeV），⁴He 只带约 3.5 MeV。',
    '看右侧卡：²H + ³H → ⁴He + ¹n；m前 = 5.030151 u、m后 = 5.011268 u → Δm = 0.018883 u → ΔE = Δm·c² = 0.018883 × 931.494 ≈ 17.59 MeV。这就是氢弹与“人造太阳”的核反应。',
  ],
  [
    '点击「▶ 演示」：左图逐点画出比结合能曲线 BE/A–A（29 个核素数据点）—— 先陡升（轻核）、在中等质量处达到最高（⁵⁶Fe 8.79、⁶²Ni 8.795 MeV/核子附近）、然后缓慢下降（重核 ²³⁵U 7.59）。',
    '阶段 1（轻核聚变）：箭头从 ²H（1.11）→ ⁴He（7.07）向上跳 —— 轻核聚变成比结合能更大的核，质量亏损、放出能量（17.59 MeV）。',
    '阶段 2（重核裂变）：箭头从 ²³⁵U（7.59）指向 ¹⁴¹Ba（8.33）与 ⁹²Kr（8.51）—— 重核裂变成比结合能更大的中等核，同样质量亏损、放出能量（173.3 MeV）。',
    '阶段 3（质能方程）：看右侧卡特写——ΔE = Δm·c²，1 u ↔ 931.494 MeV ≈ 931.5 MeV；裂变 Δm = 0.1860 u ↔ 173.3 MeV、聚变 Δm = 0.01888 u ↔ 17.59 MeV。结论：比结合能小 → 大的方向就是释放核能的方向。',
  ],
]

const STEP_NOTES = [
  [
    '守恒校验：质量数 A：235 + 1 = 141 + 92 + 3×1 = 236 ✓；电荷数 Z：92 + 0 = 56 + 36 = 92 ✓。方程两边的电子数相同（都用原子质量计算时电子质量抵消），所以直接用原子质量算质量亏损。',
    '计算口径（本演示）：用现代精确原子质量（单位 u）：m前 = 235.04393 + 1.008665 = 236.052595 u；m后 = 140.91441 + 91.92616 + 3×1.008665 = 235.866565 u；Δm = 0.186030 u；ΔE = Δm × 931.494 MeV/u ≈ 173.29 MeV。不同裂变产物通道放能约 170–210 MeV，教材常取平均约 200 MeV（对应 Δm ≈ 0.2153 u）—— 口径不同，不要混用。',
    '为什么必须用慢中子：²³⁵U 更容易俘获动能约 0.025 eV 的热中子（慢中子），而对快中子裂变概率较小；天然铀中 ²³⁵U 仅约 0.72%，需浓缩提高丰度，或用石墨、重水等慢化剂把裂变放出的快中子慢化。',
    '图形说明：²³⁵U 核含 92 个质子 + 143 个中子，图中红蓝小球只是十余个的示意画法，不代表真实核子数；碎片、中子的飞开方向与速率均为示意（满足动量守恒：总动量为零）。',
    '一次裂变约释放 173.3 MeV ≈ 2.78×10⁻¹¹ J，宏观上极小；但 1 kg ²³⁵U 全部裂变约释放 7.1×10¹³ J ≈ 2.4×10⁶ kg 标准煤燃烧的能量（≈ 240 万倍）。',
  ],
  [
    '链式反应模型（与「自己动手」实验台一致）：k_eff = (m/m_c)(1 − 0.9r)，m_c = 52 kg，r 为控制棒插入深度；每个中子引起下一代裂变的概率 p = k_eff/3（每次裂变放 3 个中子）；F(0) 为 6 个源中子里引起裂变的个数，F(g+1) 为 3F(g) + 6 个中子里引起的裂变个数。',
    '理论期望：E[F(g)] = 2k(1 − k^(g+1))/(1 − k)（k ≠ 1）；k = 1 时 E[F(g)] = 2(g+1)。k < 1：带恒定源时 F 稳定在有限小值 2k/(1−k)（k = 0.5 → 2 次/代，全靠源维持），去掉源则衰减到 0；k > 1：F ∝ k^g 指数增长。动画中三列数值为固定种子 seed = 7 的模拟结果（26 / 52 / 78 kg 累计 19 / 103 / 1976 次），会有统计涨落，不能把某一代的 0 次当作“熄灭”。',
    '临界质量：裸球高浓 ²³⁵U 约 52 kg（实际与浓缩度、几何形状、有无中子反射层和慢化剂有关，例如加铍反射层会显著减小临界质量）；临界质量还与纯度、密度相关。',
    '控制棒材料（碳化硼 B₄C、镉、铪等）吸收中子的能力很强：插得越深受控吸收越多，k_eff 越小 —— 插到底吸收 90% 中子，任何质量都变为次临界，这就是反应堆停堆的原理；反之提升控制棒可使 k_eff > 1 启动。',
    '时间尺度：屏显每代 0.62 s 是慢动示意；真实 ²³⁵U 快中子代时间约 10⁻⁴ s，链式反应若无缓发中子会瞬间完成（核弹）。反应堆依靠缓发中子（约占 0.65%，延迟时间约 0.1 s 量级）才使 k_eff 接近 1 的调节成为可能。另外 ²³⁵U 裂变放出的快中子（~2 MeV）需经石墨慢化剂慢化成慢中子更易引起下一次裂变。',
  ],
  [
    '电荷与质量数守恒：Z：1 + 1 = 2 ✓；A：2 + 3 = 4 + 1 = 5 ✓。²H：1 质子 + 1 中子；³H：1 质子 + 2 中子；⁴He：2 质子 + 2 中子；自由中子：0 质子 + 1 中子。',
    '计算口径：m前 = 2.014102 + 3.016049 = 5.030151 u；m后 = 4.002603 + 1.008665 = 5.011268 u；Δm = 0.018883 u；ΔE = 0.018883 × 931.494 ≈ 17.59 MeV（⁴He 约 3.5 MeV，¹n 约 14.1 MeV）。分配由动量守恒决定：p(⁴He) = p(n)，动能 E_k = p²/(2m) 与质量成反比，所以小质量的中子带走约 4/5 能量。',
    '为什么需要 ~10⁸ K：两个核都带正电，库仑斥力使它们相互排斥；只有在约 10⁸ K（上亿度，约 10 keV；换算 1 keV ≈ 1.16×10⁷ K）的高温下，核的热运动动能才足以让它们靠近到核力作用范围（约 10⁻¹⁵ m）。量子隧穿使略低温度也有一定反应概率 —— 太阳核心约 1.5×10⁷ K 靠的是量子隧穿与极长的时间尺度。这类靠高温进行的聚变叫热核反应。',
    '人工实现：氢弹（用原子弹引爆提供超高温高压，不可控）；可控磁约束聚变（托卡马克“人造太阳”：我国 EAST、HL-3，国际 ITER）；惯性约束聚变（激光点火）。氘可从海水中提取，氚半衰期约 12.3 年，需由锂增殖。',
    '教材常见说法：1 L 海水中约含 30 mg 氘，若全部发生聚变，释放能量相当于 300 L 汽油燃烧放出的能量（D–D 聚变口径；本演示为 D–T 反应）。动画中两个原子核画得很大（实际半径约 10⁻¹⁵ m），整个过程为放大示意。',
  ],
  [
    '比结合能 = 结合能 / 核子数（MeV/核子）：它衡量原子核的结合牢固程度。比结合能越大，核子结合得越紧、原子核越稳定。⁵⁶Fe 约 8.79、⁶²Ni 约 8.795 MeV/核子（最大），中学教材常说“铁附近比结合能最大”。',
    '曲线形状：从 ²H（1.11）起迅速上升（⁴He 7.07 是局部尖峰，³He 等也偏高），到铁–镍附近达到峰值，此后随质量数增大缓慢下降至 ²³⁵U 7.59、²³⁸U 7.57。因此轻核聚变成 ⁴He 等比结合能更大的核、重核裂变成 ¹⁴¹Ba（8.33）、⁹²Kr（8.51）等中等核，都比结合能增大 → 质量亏损、放出核能。',
    '质能方程：ΔE = Δm·c²（c = 3.00×10⁸ m/s 是真空中光速）。1 u = 1.6605×10⁻²⁷ kg 对应 ΔE = 1 u·c² = 931.494 MeV ≈ 931.5 MeV；1 MeV = 1.60×10⁻¹³ J。裂变 Δm = 0.1860 u → 173.3 MeV；聚变 Δm = 0.01888 u → 17.59 MeV。',
    '易错辨析：① “比结合能”不是“结合能”；② 曲线不是单调的；③ 核子平均质量最大的是轻核（²H），最小的是铁–镍附近（比结合能最大、质量亏损最深），所以比结合能曲线与核子平均质量曲线的走向相反；④ 放能多少看的是 Δm c²，不能只凭“轻核”或“重核”判断。',
    '量级自检：核反应能量用 10⁻¹³ J 量级（MeV 级）衡量，而化学反应（燃烧）每个分子只有几 eV（10⁻¹⁹ J）量级 —— 核能比化学能大百万倍以上。1 kg ²³⁵U 完全裂变 ≈ 7.1×10¹³ J ≈ 2.4×10⁶ kg 标准煤；1 kg 氘氚聚变燃料 ≈ 3.4×10¹⁴ J（≈ 4.8 倍裂变）。',
  ],
]

const CONCLUSION = [
  '²³⁵U 俘获慢中子后分裂为 ¹⁴¹Ba 和 ⁹²Kr，并放出 3 个中子和 γ 光子（A：236 = 141 + 92 + 3，Z：92 = 56 + 36 守恒）。质量亏损 Δm = 0.186030 u，一次裂变释放 ΔE = Δm·c² ≈ 173.3 MeV（本裂变道；教材平均约 200 MeV）。',
  '链式反应取决于有效增殖系数 k_eff：k_eff < 1 次临界（26 kg，不能自持、熄灭）；k_eff = 1 临界（52 kg = m_c，恰好自持）；k_eff > 1 超临界（78 kg，逐代剧增）。插入控制棒吸收中子使 k_eff < 1，可停堆。',
  '²H + ³H → ⁴He + ¹n 需要约 10⁸ K 高温才能跨越库仑斥力：Δm = 0.018883 u，释放 17.59 MeV（⁴He 约 3.5 MeV、中子约 14.1 MeV，动量守恒，动能与质量成反比）。',
  '比结合能曲线在铁–镍附近最高（⁵⁶Fe 8.79、⁶²Ni 8.795 MeV/核子）：轻核聚变、重核裂变都向比结合能增大的方向进行，伴随质量亏损并放出核能。ΔE = Δm·c²，1 u ↔ 931.494 MeV ≈ 931.5 MeV。',
]

/* ============================================================
 * 演示状态（纯函数）
 * ============================================================ */
function fmtSci(v, d = 1) {
  if (!(v > 0) || !isFinite(v)) return '0'
  const e = Math.floor(Math.log10(v))
  const m = v / Math.pow(10, e)
  return `${m.toFixed(d)}×10${String(e).split('').map(c => ({ '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' })[c] || c).join('')}`
}

function demoState(step, t, run) {
  const dur = DUR[step] || 0
  const tt = Math.min(t, dur)
  const done = dur > 0 && t >= dur
  const st = { step, time: tt, running: run && !done, done }
  if (step === 0) {
    st.phase = tt < S0_HIT ? 0 : tt < S0_SPLIT ? 1 : 2
  } else if (step === 1) {
    st.g = done ? MAX_GEN : Math.min(MAX_GEN, Math.floor((tt + 1e-9) / S1_GEN_T))
    st.cum = CHAINS.map(c => c.gens.slice(0, st.g + 1).reduce((s, x) => s + x.fissions, 0))
  } else if (step === 2) {
    const T = 1e4 * Math.pow(1e4, clamp01(tt / S2_HEAT)) // 10⁴ K → 10⁸ K
    st.T = T
    st.tHot = T >= 1e8
    st.fused = tt >= S2_FUSE
    st.fly = clamp01((tt - S2_FUSE) / (S2_FLY_END - S2_FUSE))
  } else {
    st.stage = tt < S3_T1 ? 0 : tt < S3_T2 ? 1 : tt < S3_T3 ? 2 : 3
    st.curveP = clamp01(tt / (S3_T1 - 0.1))
  }
  return st
}

function summaryText(step, st) {
  if (step === 0) {
    if (st.phase === 0) return '慢中子 ¹n 飞向 ²³⁵U 核：被 ²³⁵U 俘获 → 形成高度激发的复合核 ²³⁶U*'
    if (st.phase === 1) return '复合核 ²³⁶U* 剧烈振荡、被拉长变形（极不稳定）→ 即将分裂'
    return '²³⁵U + ¹n → ¹⁴¹Ba + ⁹²Kr + 3¹n（+γ）：Δm = 0.186030 u → ΔE = Δm·c² ≈ 173.3 MeV'
  }
  if (step === 1) {
    if (!st.running && !st.done && st.time === 0) return '26 / 52 / 78 kg 三组链式反应逐代演化：k_eff = 0.50 / 1.00 / 1.50，点「▶ 演示」看 13 代 F(g) 曲线'
    return `第 ${st.g} 代累计：26 kg ${st.cum[0]} 次（熄灭）｜ 52 kg ${st.cum[1]} 次（自持）｜ 78 kg ${st.cum[2]} 次（激增）—— k_eff < 1 熄灭 · = 1 自持 · > 1 激增`
  }
  if (step === 2) {
    if (st.fused) return '²H + ³H → ⁴He（3.5 MeV）+ ¹n（14.1 MeV）：Δm = 0.018883 u → 释放 17.59 MeV'
    if (!st.tHot) return `等离子体温度 T = ${fmtSci(st.T)} K：核动能不足，库仑斥力把两核推回 → 不能聚变`
    return '温度达到 ~10⁸ K：核动能足以克服库仑斥力 → 两核靠近到核力范围（~10⁻¹⁵ m）→ 发生聚变！'
  }
  if (st.stage === 0) return '比结合能 = 结合能/核子数：曲线在铁–镍附近最高（⁵⁶Fe 8.79、⁶²Ni 8.795 MeV/核子）—— 比结合能越大，原子核越稳定'
  if (st.stage === 1) return '轻核聚变：²H（1.11）+ ³H（2.83）→ ⁴He（7.07）：比结合能增大 → 质量亏损 → 放出 17.59 MeV'
  if (st.stage === 2) return '重核裂变：²³⁵U（7.59）→ ¹⁴¹Ba（8.33）+ ⁹²Kr（8.51）：比结合能增大 → 质量亏损 → 放出 173.3 MeV'
  return 'ΔE = Δm·c²（1 u ↔ 931.494 MeV）：凡向比结合能增大的方向进行的核反应，都会质量亏损并放出核能'
}

/* ============================================================
 * 墨线画具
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
function threeCards(ctx, list) {
  const by = 76
  const bh = 40
  list.forEach((b, i) => {
    const x = -300 + i * 202
    rr(ctx, x, by, 196, bh, 8)
    ctx.fillStyle = '#FFFFFF'
    ctx.fill()
    ctx.strokeStyle = '#CFD8DC'
    ctx.lineWidth = 1.2
    ctx.stroke()
    lbl(ctx, b.title, x + 10, by + 13, { fs: fitFs(ctx, b.title, 176, 8.8, 800), weight: 800, color: b.color })
    lbl(ctx, b.t1, x + 10, by + 28, { fs: fitFs(ctx, b.t1, 176, b.fs || 7.6, 600), weight: 600, color: '#546E7A' })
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
function hash01(a, b) {
  let x = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0
  x = Math.imul(x ^ (x >>> 13), 1274126177)
  x ^= x >>> 16
  return (x >>> 0) / 4294967296
}

/* 核子小球团：质子（红）/ 中子（灰蓝）示意，不追求真实核子数 */
const PROTON = { fill: '#EF9A9A', stroke: '#B71C1C' }
const NEUTRON = { fill: '#B0BEC5', stroke: '#45564F' }
function drawCluster(ctx, cx, cy, R, nSph, seed, sx = 1, sy = 1, rot = 0, alpha = 1) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.translate(cx, cy)
  ctx.rotate(rot)
  ctx.scale(sx, sy)
  const pos = [[0, 0]]
  const n = Math.max(1, nSph)
  if (n > 1) {
    const r1 = Math.min(6, n - 1)
    for (let i = 0; i < r1; i++) {
      const a = (i / r1) * Math.PI * 2 + seed * 0.37
      pos.push([Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5])
    }
    const rest = n - 1 - r1
    for (let i = 0; i < rest; i++) {
      const a = (i / rest) * Math.PI * 2 + seed * 0.73
      pos.push([Math.cos(a) * R * 0.84, Math.sin(a) * R * 0.84])
    }
  }
  const sr = Math.max(3.0, Math.min(6.2, R * 0.31))
  for (let i = 0; i < pos.length; i++) {
    const isP = hash01(seed * 13 + 1, i) < 0.46
    const stl = isP ? PROTON : NEUTRON
    ctx.beginPath()
    ctx.arc(pos[i][0], pos[i][1], sr, 0, Math.PI * 2)
    ctx.fillStyle = stl.fill
    ctx.fill()
    ctx.strokeStyle = stl.stroke
    ctx.lineWidth = 0.85
    ctx.stroke()
    if (sr >= 5.2) {
      ctx.beginPath()
      ctx.arc(pos[i][0] - sr * 0.3, pos[i][1] - sr * 0.32, sr * 0.26, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(255,255,255,0.45)'
      ctx.fill()
    }
  }
  ctx.restore()
}
function drawNeutronBall(ctx, x, y, r = 5.2, label = 'n', alpha = 1) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = '#B0BEC5'
  ctx.fill()
  ctx.strokeStyle = '#37474F'
  ctx.lineWidth = 1.1
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(x - r * 0.3, y - r * 0.32, r * 0.28, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255,255,255,0.5)'
  ctx.fill()
  if (label) {
    ctx.fillStyle = '#263238'
    ctx.font = `800 ${Math.max(6.5, r * 1.25)}px ${FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(label, x, y + 0.4)
  }
  ctx.restore()
}

/* ============================================================
 * 步骤① 核裂变与质量亏损
 * ============================================================ */
function drawStep0(ctx, st) {
  const t = st.time
  const uX = -150
  const uY = -32

  /* 向右卡（x 24..300） */
  const cx0 = 24
  const cw = 276
  card(ctx, cx0, -132, cw, 196, { fill: '#FFFFFF', stroke: '#B0BEC5', lw: 1.3 })
  lbl(ctx, '核反应方程（质量数 A、电荷数 Z 守恒）', cx0 + 12, -116, { fs: 8.2, weight: 800, color: C_BLUE })
  if (st.phase === 0) {
    lbl(ctx, '²³⁵₉₂U + ¹₀n → ？', cx0 + 12, -98, { fs: 9.6, weight: 800, color: '#90A4AE' })
    lbl(ctx, '…… 等待慢中子被 ²³⁵U 俘获', cx0 + 12, -82, { fs: 7.6, color: '#90A4AE' })
  } else if (st.phase === 1) {
    lbl(ctx, '²³⁵₉₂U + ¹₀n → ²³⁶₉₂U*（复合核）', cx0 + 12, -98, { fs: 9.4, weight: 800, color: C_PURPLE })
    lbl(ctx, '复合核处于高度激发态，剧烈振荡、拉长变形……', cx0 + 12, -82, { fs: 7.4, color: '#6A1B9A' })
  } else {
    lbl(ctx, '²³⁵₉₂U + ¹₀n → ¹⁴¹₅₆Ba + ⁹²₃₆Kr + 3 ¹₀n', cx0 + 12, -100, { fs: 9.2, weight: 800, color: INK })
    if (t >= S0_SPLIT + 0.15) {
      lbl(ctx, 'A：235 + 1 = 141 + 92 + 3×1 = 236 ✓', cx0 + 12, -89, { fs: 7.1, weight: 700, color: C_GREEN })
      lbl(ctx, 'Z：92 + 0 = 56 + 36 = 92 ✓（+ γ 光子）', cx0 + 12, -80, { fs: 7.1, weight: 700, color: C_GREEN })
    }
  }
  /* 分隔线 */
  ctx.save()
  ctx.strokeStyle = '#E0E6EB'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(cx0 + 12, -73)
  ctx.lineTo(cx0 + cw - 12, -73)
  ctx.stroke()
  ctx.restore()

  const rev = (t0) => t >= t0
  lbl(ctx, '质量亏损 Δm 与释放的核能 ΔE = Δm·c²：', cx0 + 12, -65, { fs: 8.0, weight: 800, color: C_PURPLE })
  const tx = cx0 + 12
  if (rev(S0_SPLIT + 0.2)) lbl(ctx, 'm前 = 235.04393 + 1.008665 = 236.052595 u', tx, -51, { fs: 7.4, weight: 700, color: INK })
  if (rev(S0_SPLIT + 0.55)) lbl(ctx, 'm后 = 140.91441 + 91.92616 + 3×1.008665', tx, -39, { fs: 7.4, weight: 700, color: INK })
  if (rev(S0_SPLIT + 0.7)) lbl(ctx, '     = 235.866565 u', tx, -28, { fs: 7.4, weight: 700, color: INK })
  if (rev(S0_SPLIT + 1.0)) {
    const pulse = 0.5 + 0.5 * Math.sin((t - S0_SPLIT - 1.0) * 8)
    rr(ctx, tx - 4, -20, cw - 20, 16, 4)
    ctx.fillStyle = `rgba(243,229,245,${0.55 + 0.25 * pulse})`
    ctx.fill()
    lbl(ctx, 'Δm = m前 − m后 = 0.186030 u', tx + 1, -12, { fs: 8.6, weight: 800, color: C_PURPLE })
  }
  if (rev(S0_SPLIT + 1.35)) {
    lbl(ctx, 'ΔE = 0.186030 × 931.494 ≈ 173.3 MeV', tx, 3, { fs: 9.0, weight: 800, color: C_RED })
  }
  if (rev(S0_SPLIT + 1.5)) lbl(ctx, '→ 一次裂变约释放 2.78×10⁻¹¹ J 的能量', tx, 15, { fs: 7.0, color: '#78909C' })
  if (rev(S0_SPLIT + 1.7)) lbl(ctx, '（不同裂变通道放能 170–210 MeV，教材常取约 200 MeV）', tx, 25, { fs: 6.6, color: '#78909C' })
  if (rev(S0_SPLIT + 2.0)) {
    lbl(ctx, `→ 1 kg ²³⁵U 全部裂变 ≈ ${fmtSci(FISSION_ANALYSIS.ePerKgJ, 1)} J`, tx, 38, { fs: 8.0, weight: 800, color: C_ORANGE })
    lbl(ctx, `   ≈ ${fmtSci(FISSION_ANALYSIS.coalKgEq, 1)} kg 标准煤燃烧的能量（约 240 万倍）`, tx, 49, { fs: 7.2, weight: 700, color: '#6D4C41' })
  }

  /* 反应区（左） */
  if (st.phase === 0) {
    /* 入射中子 */
    const p = clamp01((t - S0_N0) / (S0_HIT - S0_N0))
    const pe = ease(p)
    const nx = lerp(-284, -182, pe)
    /* 尾迹 */
    ctx.save()
    ctx.strokeStyle = 'rgba(120,144,156,0.45)'
    ctx.lineWidth = 1.2
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath()
      ctx.globalAlpha = 0.5 - i * 0.12
      ctx.moveTo(nx - 8 - i * 7, uY - 2 + i)
      ctx.lineTo(nx - 4 - i * 7, uY - 2 + i)
      ctx.stroke()
    }
    ctx.restore()
    drawNeutronBall(ctx, nx, uY, 5.4, 'n')
    lbl(ctx, '慢中子 ¹n', Math.max(nx - 6, -290), uY - 22, { fs: 8.4, weight: 800, color: '#37474F', align: 'left' })
    if (p > 0.15) arrowLine(ctx, nx + 12, uY, nx + 34, uY, { color: '#78909C', lw: 1.2, head: 3.4 })
    drawCluster(ctx, uX, uY, 23, 15, 3)
    lbl(ctx, '²³⁵U', uX, uY + 42, { fs: 9.6, weight: 800, color: INK, align: 'center' })
    lbl(ctx, '（92 质子 + 143 中子，示意）', uX, uY + 53, { fs: 6.8, weight: 600, color: '#78909C', align: 'center' })
  } else if (st.phase === 1) {
    /* 复合核 ²³⁶U*：振荡拉长 */
    const e = ease(clamp01((t - S0_OSC0) / (S0_SPLIT - S0_OSC0 - 0.3)))
    const wob = Math.sin((t - S0_OSC0) * 17) * 0.11 * e
    const sx = 1 + 0.50 * e
    const sy = 1 - 0.15 * e
    drawCluster(ctx, uX, uY, 23, 16, 3, sx, sy, wob)
    lbl(ctx, '²³⁶U*', uX, uY + 44, { fs: 10, weight: 800, color: C_PURPLE, align: 'center' })
    lbl(ctx, '高度激发 → 剧烈振荡、被拉长', uX, uY + 55, { fs: 7.0, weight: 700, color: C_PURPLE, align: 'center' })
    if (e > 0.25) {
      /* 两端拉伸方向小箭头 + 振荡弧线 */
      const half = 26 * sx + 8
      arrowLine(ctx, uX - half - 2, uY, uX - half - 20, uY, { color: '#9575CD', lw: 1.2, head: 3.2 })
      arrowLine(ctx, uX + half + 2, uY, uX + half + 20, uY, { color: '#9575CD', lw: 1.2, head: 3.2 })
      const vib = Math.abs(Math.sin((t - S0_OSC0) * 16))
      for (let i = 0; i < 3; i++) {
        ctx.save()
        ctx.strokeStyle = `rgba(149,117,205,${0.25 + 0.45 * vib})`
        ctx.lineWidth = 1.1
        ctx.beginPath()
        ctx.moveTo(uX - 16 + i * 14, uY - 42 - 5 - i * 2)
        ctx.quadraticCurveTo(uX - 10 + i * 14, uY - 48 - 5 - i * 2, uX - 4 + i * 14, uY - 42 - 5 - i * 2)
        ctx.stroke()
        ctx.restore()
      }
    }
  } else {
    /* 已分裂 */
    const p = easeOut(clamp01((t - S0_SPLIT) / (S0_FLY_END - S0_SPLIT)))
    const baX = lerp(uX, -102, p)
    const baY = lerp(uY, -72, p)
    const krX = lerp(uX, -112, p)
    const krY = lerp(uY, 14, p)
    /* 3 个中子飞向不同方向 */
    const nEnds = [[-214, -78], [-66, -38], [-180, 26]]
    const trailA = clamp01(1 - p * 0.5)
    drawCluster(ctx, baX, baY, 18.5, 12, 5)
    drawCluster(ctx, krX, krY, 15.5, 10, 9)
    for (let i = 0; i < 3; i++) {
      const nx = lerp(uX, nEnds[i][0], p)
      const ny = lerp(uY, nEnds[i][1], p)
      ctx.save()
      ctx.globalAlpha = 0.35 * trailA
      ctx.strokeStyle = '#90A4AE'
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.moveTo(lerp(uX, nEnds[i][0], p * 0.82), lerp(uY, nEnds[i][1], p * 0.82))
      ctx.lineTo(nx, ny)
      ctx.stroke()
      ctx.restore()
      drawNeutronBall(ctx, nx, ny, 5.0, 'n')
    }
    /* γ 闪光 */
    if (t < S0_SPLIT + 0.8) {
      const q = clamp01((t - S0_SPLIT) / 0.8)
      const fade = 1 - q
      ctx.save()
      ctx.globalAlpha = fade
      const r = 14 + 58 * q
      ctx.beginPath()
      ctx.arc(uX, uY, r, 0, Math.PI * 2)
      ctx.strokeStyle = '#FFB300'
      ctx.lineWidth = 2.2
      ctx.stroke()
      ctx.strokeStyle = '#FFE082'
      ctx.lineWidth = 1.6
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.3
        ctx.beginPath()
        ctx.moveTo(uX + Math.cos(a) * 6, uY + Math.sin(a) * 6)
        ctx.lineTo(uX + Math.cos(a) * (16 + 18 * fade), uY + Math.sin(a) * (16 + 18 * fade))
        ctx.stroke()
      }
      ctx.restore()
    }
    /* 标签 */
    lbl(ctx, '¹⁴¹Ba', baX, baY - 27, { fs: 9.0, weight: 800, color: INK, align: 'center' })
    lbl(ctx, '⁹²Kr', krX, krY + 27, { fs: 9.0, weight: 800, color: INK, align: 'center' })
    if (t >= S0_SPLIT + 0.3) chipTxt(ctx, '3 个快中子 ¹n', -50, -2, { fs: 7.4, color: '#37474F', stroke: '#90A4AE' })
    if (t >= S0_SPLIT + 0.15 && t < S0_SPLIT + 1.6) chipTxt(ctx, 'γ 光子', -262, -16, { fs: 7.4, color: '#B26A00', stroke: '#FFB300', bg: '#FFFDE7' })
    lbl(ctx, '碎片与中子反向飞开（动量守恒）', -296, 56, { fs: 7.2, weight: 700, color: '#607D8B' })
  }
  threeCards(ctx, [
    { title: '反应物：²³⁵U + 慢中子 ¹n', t1: '²³⁵U 俘获中子 → 激发态复合核 ²³⁶U*', color: C_BLUE },
    { title: '生成物：¹⁴¹Ba + ⁹²Kr + 3¹n', t1: 'A：236 = 141 + 92 + 3 ｜ Z：92 = 56 + 36 ✓', color: C_GREEN },
    { title: '质量亏损 → 释放核能', t1: 'Δm = 0.18603 u → ΔE = Δm·c² ≈ 173.3 MeV', color: C_RED },
  ])
}

/* ============================================================
 * 步骤② 链式反应与临界
 * ============================================================ */
function drawStep1(ctx, st) {
  const gShow = st.g
  CHAIN_VIEW.forEach((p, pi) => {
    const x = -300 + pi * 206
    const w = 188
    const ch = p.ch
    card(ctx, x, -132, w, 196, { fill: '#FFFFFF', stroke: p.color, lw: 1.5 })
    /* 顶色条 */
    ctx.save()
    rr(ctx, x + 1, -131, w - 2, 4, 2)
    ctx.fillStyle = p.color
    ctx.fill()
    ctx.restore()
    lbl(ctx, `${ch.massKg} kg（${(ch.massKg / CRITICAL_MASS_KG).toFixed(1)} m_c）`, x + 10, -120, { fs: 9.4, weight: 800, color: INK })
    lbl(ctx, `k = ${ch.k.toFixed(2)}`, x + w - 10, -120, { fs: 9.4, weight: 800, color: p.color, align: 'right' })
    lbl(ctx, ch.regime.label, x + 10, -109, { fs: fitFs(ctx, ch.regime.label, w - 20, 8.2, 800), weight: 800, color: p.color })

    /* 柱状图区 */
    const gx0 = x + 14
    const gx1 = x + w - 12
    const gy0 = -98
    const gy1 = 16
    /* 网格线 */
    ctx.save()
    ctx.strokeStyle = '#ECEFF1'
    ctx.lineWidth = 1
    for (const fr of [0.25, 0.5, 0.75, 1]) {
      const yy = gy1 - fr * (gy1 - gy0)
      ctx.beginPath()
      ctx.moveTo(gx0, yy)
      ctx.lineTo(gx1, yy)
      ctx.stroke()
    }
    ctx.restore()
    /* 轴 */
    ctx.save()
    ctx.strokeStyle = '#90A4AE'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(gx0 - 2, gy0 - 2)
    ctx.lineTo(gx0 - 2, gy1)
    ctx.lineTo(gx1, gy1)
    ctx.stroke()
    ctx.restore()
    lbl(ctx, `${p.ymax}`, gx1, gy0 - 5, { fs: 6.6, weight: 700, color: '#90A4AE', align: 'right' })
    const slot = (gx1 - gx0) / (MAX_GEN + 1)
    const bw = slot * 0.64
    for (let g = 0; g <= gShow; g++) {
      const f = ch.gens[g].fissions
      const h = Math.max(f > 0 ? 1.5 : 0, (f / p.ymax) * (gy1 - gy0))
      const bx = gx0 + g * slot + slot * 0.18
      const cur = g === gShow && !st.done
      ctx.fillStyle = cur ? p.color : `${p.color}B0`
      if (h > 0) ctx.fillRect(bx, gy1 - h, bw, h)
      if (cur) {
        ctx.strokeStyle = '#FFFFFF'
        ctx.lineWidth = 1
        ctx.strokeRect(bx - 0.5, gy1 - h - 0.5, bw + 1, h + 1)
        ctx.strokeStyle = p.color
        ctx.strokeRect(bx - 1, gy1 - h - 1, bw + 2, h + 2)
      }
    }
    /* 当前代数值 chip */
    if (gShow >= 0) {
      const f = ch.gens[gShow].fissions
      const h = Math.max(f > 0 ? 1.5 : 0, (f / p.ymax) * (gy1 - gy0))
      const tx = gx0 + gShow * slot + slot / 2
      const ty = gy1 - h - 8
      const fx = Math.max(gx0 + 16, Math.min(gx1 - 16, tx))
      const fy = Math.max(gy0 + 2, ty)
      chipTxt(ctx, `${f} 次`, fx, fy, { fs: 6.6, color: p.color, stroke: p.color, bg: 'rgba(255,255,255,0.95)', padX: 4 })
    }
    /* 横轴刻度 */
    for (const g of [0, 6, 12]) {
      const tx = gx0 + g * slot + slot / 2
      lbl(ctx, String(g), tx, gy1 + 8, { fs: 6.4, weight: 600, color: '#90A4AE', align: 'center' })
    }
    lbl(ctx, '代数 g（0 → 12）', gx1, gy1 + 17, { fs: 6.4, weight: 600, color: '#90A4AE', align: 'right' })
    lbl(ctx, 'F(g)/次', gx0 - 4, gy1 + 17, { fs: 6.4, weight: 600, color: '#90A4AE', align: 'left' })

    /* 累计与说明 */
    const cum = st.cum[pi]
    lbl(ctx, `累计 ${cum} 次裂变`, x + 10, 41, { fs: 8.8, weight: 800, color: p.color })
    lbl(ctx, p.remark, x + 10, 53, { fs: fitFs(ctx, p.remark, w - 20, 7.4, 600), weight: 600, color: '#546E7A' })
  })
  /* 顶部注释 */
  chipTxt(ctx, `每代都注入 ${SOURCE_S} 个中子（中子源点火）；每代屏显 ${S1_GEN_T} s 为慢动示意，共 13 代 g = 0…12`, 0, 65, { fs: 6.8, color: '#455A64', stroke: '#CFD8DC', bg: 'rgba(255,255,255,0.95)', weight: 700 })
  threeCards(ctx, [
    { title: 'k_eff < 1 · 次临界（26 kg）', t1: '中子泄漏多 → 裂变数稳定在低位，不能自持（熄灭）', color: C_ORANGE },
    { title: 'k_eff = 1 · 临界（52 kg = m_c）', t1: '每个裂变恰好维持 1 个下一代中子 → 恰好自持', color: C_GREEN },
    { title: 'k_eff > 1 · 超临界（78 kg）', t1: 'F(g) 按 k^g 指数剧增 → 第 12 代达 680 次', color: C_RED },
  ])
}

/* ============================================================
 * 步骤③ 核聚变（D–T）
 * ============================================================ */
function drawStep2(ctx, st) {
  const t = st.time
  const midX = -96
  const midY = -32

  /* 右卡 */
  const cx0 = 92
  const cw = 208
  card(ctx, cx0, -132, cw, 196, { fill: '#FFFFFF', stroke: '#B0BEC5', lw: 1.3 })
  lbl(ctx, '氘–氚聚变（D–T 热核反应）', cx0 + 10, -117, { fs: 8.6, weight: 800, color: C_TEAL })
  lbl(ctx, '²H + ³H → ⁴He + ¹n + 17.59 MeV', cx0 + 10, -101, { fs: 8.8, weight: 800, color: INK })
  if (t >= S2_FUSE + 0.15) {
    lbl(ctx, 'm前 = 2.014102 + 3.016049', cx0 + 10, -85, { fs: 7.2, weight: 700, color: INK })
    lbl(ctx, '     = 5.030151 u', cx0 + 10, -75, { fs: 7.2, weight: 700, color: INK })
    lbl(ctx, 'm后 = 4.002603 + 1.008665', cx0 + 10, -63, { fs: 7.2, weight: 700, color: INK })
    lbl(ctx, '     = 5.011268 u', cx0 + 10, -53, { fs: 7.2, weight: 700, color: INK })
    lbl(ctx, 'Δm = 0.018883 u', cx0 + 10, -39, { fs: 8.6, weight: 800, color: C_TEAL })
    lbl(ctx, 'ΔE = 0.018883 × 931.494', cx0 + 10, -25, { fs: 7.8, weight: 700, color: INK })
    lbl(ctx, '   ≈ 17.59 MeV', cx0 + 10, -13, { fs: 10.6, weight: 800, color: C_RED })
    lbl(ctx, '⁴He ≈ 3.5 MeV ＋ ¹n ≈ 14.1 MeV', cx0 + 10, 1, { fs: 7.2, weight: 700, color: '#6D4C41' })
  } else {
    lbl(ctx, '…… 温度不足：两核被库仑斥力推回，还未聚变', cx0 + 10, -84, { fs: 7.4, color: '#90A4AE' })
    lbl(ctx, '反应物质量 5.030151 u，产物质量 5.011268 u', cx0 + 10, -68, { fs: 7.0, color: '#B0BEC5' })
  }
  ctx.save()
  ctx.strokeStyle = '#E0E6EB'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(cx0 + 10, 11)
  ctx.lineTo(cx0 + cw - 10, 11)
  ctx.stroke()
  ctx.restore()
  lbl(ctx, '条件：温度须达到 ~10⁸ K（上亿度）', cx0 + 10, 21, { fs: 8.2, weight: 800, color: C_ORANGE })
  lbl(ctx, '① 两核都带正电 → 库仑斥力巨大', cx0 + 10, 34, { fs: 7.2, weight: 600, color: '#455A64' })
  lbl(ctx, '② 只有热运动动能足够大才能靠近到', cx0 + 10, 45, { fs: 7.2, weight: 600, color: '#455A64' })
  lbl(ctx, '   核力范围（~10⁻¹⁵ m）→ 发生聚变', cx0 + 10, 56, { fs: 7.2, weight: 600, color: '#455A64' })

  /* 温度显示：左上 */
  const hot = clamp01(Math.log10(st.T / 1e4) / 4)
  const tCol = st.tHot ? C_RED : hot > 0.55 ? C_ORANGE : '#1565C0'
  chipTxt(ctx, `等离子体温度 T = ${fmtSci(st.T)} K`, -214, -116, { fs: 8.4, color: '#FFFFFF', bg: tCol, stroke: null, weight: 800, padX: 9 })
  /* 温度条 */
  const tb = { x: -292, y: -110, w: 156, h: 7 }
  ctx.save()
  rr(ctx, tb.x, tb.y, tb.w, tb.h, 3.5)
  ctx.fillStyle = '#ECEFF1'
  ctx.fill()
  ctx.strokeStyle = '#B0BEC5'
  ctx.lineWidth = 0.9
  ctx.stroke()
  const tg = ctx.createLinearGradient(tb.x, 0, tb.x + tb.w, 0)
  tg.addColorStop(0, '#4FC3F7')
  tg.addColorStop(0.5, '#FFD54F')
  tg.addColorStop(1, '#E53935')
  rr(ctx, tb.x + 1, tb.y + 1, Math.max(2, (tb.w - 2) * hot), tb.h - 2, 3)
  ctx.fillStyle = tg
  ctx.fill()
  ctx.restore()
  lbl(ctx, '10⁴ K', tb.x, tb.y + 15, { fs: 6.2, color: '#90A4AE' })
  lbl(ctx, '10⁸ K（聚变阈值）', tb.x + tb.w, tb.y + 15, { fs: 6.2, color: '#90A4AE', align: 'right' })

  /* 两核位置 */
  let dHalf
  if (!st.fused) {
    if (t < S2_HEAT - 0.75) {
      /* 反复撞回：每 0.75 s 一次 */
      const ph = (t % 0.75) / 0.75
      dHalf = 46 - 22 * Math.sin(Math.PI * ph)
    } else if (t < S2_HEAT) {
      dHalf = 24
    } else {
      /* 最后冲顶：从 24 逼近到接触 13 */
      const q = clamp01((t - S2_HEAT) / (S2_FUSE - S2_HEAT))
      dHalf = lerp(24, 13, ease(q))
    }
  }

  if (!st.fused) {
    const dx = midX - dHalf
    const tx = midX + dHalf
    drawCluster(ctx, dx, midY, 11.5, 2, 2, 1, 1, 0, 0.97)
    drawCluster(ctx, tx, midY, 12.5, 3, 7, 1, 1, 0, 0.97)
    lbl(ctx, '²H（氘）', dx, midY + 26, { fs: 8.4, weight: 800, color: C_BLUE, align: 'center' })
    lbl(ctx, '³H（氚）', tx, midY + 26, { fs: 8.4, weight: 800, color: C_TEAL, align: 'center' })
    lbl(ctx, '1 质子 + 1 中子', dx, midY + 37, { fs: 6.4, weight: 600, color: '#78909C', align: 'center' })
    lbl(ctx, '1 质子 + 2 中子', tx, midY + 37, { fs: 6.4, weight: 600, color: '#78909C', align: 'center' })
    /* 运动方向小箭头 */
    if (t < S2_HEAT - 0.75) {
      const ph = (t % 0.75) / 0.75
      const closing = Math.cos(Math.PI * ph) > 0
      if (closing) {
        arrowLine(ctx, dx + 16, midY, dx + 30, midY, { color: '#78909C', lw: 1.1, head: 3.2 })
        arrowLine(ctx, tx - 16, midY, tx - 30, midY, { color: '#78909C', lw: 1.1, head: 3.2 })
      } else {
        arrowLine(ctx, dx + 30, midY - 16, dx + 17, midY - 16, { color: C_RED, lw: 1.1, head: 3.2 })
        arrowLine(ctx, tx - 30, midY - 16, tx - 17, midY - 16, { color: C_RED, lw: 1.1, head: 3.2 })
      }
    }
    /* 库仑斥力弧（未达到阈值时显示） */
    if (t < S2_FUSE && (st.tHot === false || t > S2_HEAT)) {
      // 两核之间的斥力"波浪"弧
      const a = st.tHot ? 0.35 : 0.8
      ctx.save()
      ctx.globalAlpha = a
      ctx.strokeStyle = C_RED
      ctx.lineWidth = 1.3
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath()
        ctx.arc(midX, midY + k * 12, Math.max(6, dHalf * 0.55), Math.PI * 0.25, Math.PI * 0.75)
        ctx.stroke()
        ctx.beginPath()
        ctx.arc(midX, midY + k * 12, Math.max(6, dHalf * 0.55), -Math.PI * 0.75, -Math.PI * 0.25)
        ctx.stroke()
      }
      ctx.restore()
      if (!st.tHot && t > 0.35) {
        chipTxt(ctx, '库仑斥力 → 撞回', midX, midY - 58, { fs: 7.6, color: C_RED, stroke: '#EF9A9A', bg: '#FFEBEE' })
      } else if (t > S2_HEAT) {
        chipTxt(ctx, '温度够高！两核冲入核力范围', midX, midY - 58, { fs: 7.6, color: C_ORANGE, stroke: '#FFCC80', bg: '#FFF3E0' })
      }
    }
  } else {
    /* 已经聚变 */
    const p = easeOut(st.fly)
    const heX = lerp(midX, -186, p)
    const heY = lerp(midY, -60, p)
    const nX = lerp(midX, 60, p)
    const nY = lerp(midY, -6, p)
    /* 闪光 */
    if (t < S2_FUSE + 0.85) {
      const q = clamp01((t - S2_FUSE) / 0.85)
      const fade = 1 - q
      ctx.save()
      ctx.globalAlpha = fade
      const r = 12 + 52 * q
      ctx.strokeStyle = '#FF8F00'
      ctx.lineWidth = 2.4
      ctx.beginPath()
      ctx.arc(midX, midY, r, 0, Math.PI * 2)
      ctx.stroke()
      ctx.strokeStyle = '#FFE082'
      ctx.lineWidth = 1.8
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + 0.2
        ctx.beginPath()
        ctx.moveTo(midX + Math.cos(a) * 5, midY + Math.sin(a) * 5)
        ctx.lineTo(midX + Math.cos(a) * (14 + 22 * fade), midY + Math.sin(a) * (14 + 22 * fade))
        ctx.stroke()
      }
      ctx.restore()
      chipTxt(ctx, '聚变！释放 17.59 MeV', midX - 10, midY - 56, { fs: 8.4, color: '#FFFFFF', bg: C_RED, stroke: null, weight: 800, padX: 9 })
    }
    /* 产物：⁴He 与 中子反向 */
    drawCluster(ctx, heX, heY, 13.5, 4, 11)
    drawNeutronBall(ctx, nX, nY, 5.4, 'n')
    /* 速度方向箭头 */
    if (p < 0.98) {
      arrowLine(ctx, heX - 18, heY, heX - 34, heY, { color: C_BLUE, lw: 1.3, head: 3.4 })
      arrowLine(ctx, nX + 10, nY, nX + 28, nY, { color: '#37474F', lw: 1.3, head: 3.4 })
    }
    lbl(ctx, '⁴He', heX, heY - 24, { fs: 9.4, weight: 800, color: C_BLUE, align: 'center' })
    lbl(ctx, '带 3.5 MeV', heX, heY + 24, { fs: 7.4, weight: 800, color: C_BLUE, align: 'center' })
    lbl(ctx, '¹n 不带电', nX, nY - 16, { fs: 8.4, weight: 800, color: '#37474F', align: 'center' })
    lbl(ctx, '带走 14.1 MeV', nX, nY + 17, { fs: 7.4, weight: 800, color: C_RED, align: 'center' })
    lbl(ctx, '动量守恒：p(⁴He) = p(n) → E_k = p²/2m，质量小的中子带走大部分能量', -296, 56, { fs: 7.0, weight: 700, color: '#607D8B' })
  }
  threeCards(ctx, [
    { title: '条件：温度达到 ~10⁸ K', t1: '核动能克服库仑斥力 → 接近到 ~10⁻¹⁵ m 核力范围', color: C_ORANGE },
    { title: '反应：²H + ³H → ⁴He + ¹n', t1: '电荷 1 + 1 = 2 ✓ ｜ 质量数 2 + 3 = 4 + 1 ✓', color: C_TEAL },
    { title: '放能：ΔE = Δm·c² ≈ 17.59 MeV', t1: '⁴He 约 3.5 MeV ｜ 中子约 14.1 MeV（动量守恒）', color: C_RED },
  ])
}

/* ============================================================
 * 步骤④ 比结合能曲线与质能方程
 * ============================================================ */
function drawStep3(ctx, st) {
  const AX = { x0: -262, x1: 44, y0: -104, y1: 42 }
  const xOf = a => AX.x0 + (a / BE_A_MAX) * (AX.x1 - AX.x0)
  const yOf = be => AX.y1 - (be / BE_V_MAX) * (AX.y1 - AX.y0)

  /* 右卡 */
  const cx0 = 92
  const cw = 208
  card(ctx, cx0, -132, cw, 196, { fill: '#FFFFFF', stroke: '#B0BEC5', lw: 1.3 })
  lbl(ctx, '质能方程与比结合能', cx0 + 10, -118, { fs: 8.6, weight: 800, color: C_PURPLE })
  lbl(ctx, 'ΔE = Δm·c²', cx0 + 10, -99, { fs: 14.5, weight: 800, color: C_RED })
  lbl(ctx, 'Δm：质量亏损（kg 或 u）', cx0 + 10, -81, { fs: 7.4, weight: 600, color: '#455A64' })
  lbl(ctx, 'c = 3.00×10⁸ m/s（真空中光速）', cx0 + 10, -70, { fs: 7.4, weight: 600, color: '#455A64' })
  lbl(ctx, '1 u = 1.6605×10⁻²⁷ kg → 对应能量', cx0 + 10, -59, { fs: 7.4, weight: 600, color: '#455A64' })
  lbl(ctx, 'ΔE = 1 u·c² = 931.494 MeV ≈ 931.5 MeV', cx0 + 10, -48, { fs: 7.8, weight: 800, color: C_BLUE })
  lbl(ctx, '（1 MeV = 1.60×10⁻¹³ J）', cx0 + 10, -37, { fs: 7.0, weight: 600, color: '#78909C' })
  ctx.save()
  ctx.strokeStyle = '#E0E6EB'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(cx0 + 10, -30)
  ctx.lineTo(cx0 + cw - 10, -30)
  ctx.stroke()
  ctx.restore()
  lbl(ctx, '本课两例：', cx0 + 10, -22, { fs: 7.8, weight: 800, color: INK })
  lbl(ctx, '裂变：Δm = 0.1860 u → 173.3 MeV', cx0 + 10, -10, { fs: 7.8, weight: 800, color: C_ORANGE })
  lbl(ctx, '聚变：Δm = 0.01888 u → 17.59 MeV', cx0 + 10, 1, { fs: 7.8, weight: 800, color: C_TEAL })
  lbl(ctx, '每核子放能：裂变 173.3/236 ≈ 0.73 MeV', cx0 + 10, 14, { fs: 7.0, weight: 600, color: '#455A64' })
  lbl(ctx, '　　　　　　聚变 17.59/5 ≈ 3.52 MeV', cx0 + 10, 24, { fs: 7.0, weight: 600, color: '#455A64' })
  lbl(ctx, '→ 相同质量的燃料，聚变放能更多', cx0 + 10, 36, { fs: 7.8, weight: 800, color: C_TEAL })
  lbl(ctx, '1 kg ²³⁵U 裂变 ≈ 7.1×10¹³ J', cx0 + 10, 48, { fs: 7.0, weight: 700, color: '#6D4C41' })
  lbl(ctx, '1 kg 氘氚聚变 ≈ 3.4×10¹⁴ J（4.8 倍）', cx0 + 10, 57.5, { fs: 6.9, weight: 700, color: '#6D4C41' })

  /* 坐标轴 */
  ctx.save()
  ctx.strokeStyle = '#78909C'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(AX.x0, AX.y0 - 2)
  ctx.lineTo(AX.x0, AX.y1)
  ctx.lineTo(AX.x1, AX.y1)
  ctx.stroke()
  ctx.restore()
  /* 网格与 y 刻度 */
  for (const v of [0, 2, 4, 6, 8]) {
    const yy = yOf(v)
    if (v > 0) {
      ctx.save()
      ctx.strokeStyle = '#ECEFF1'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(AX.x0, yy)
      ctx.lineTo(AX.x1, yy)
      ctx.stroke()
      ctx.restore()
    }
    lbl(ctx, String(v), AX.x0 - 5, yy, { fs: 6.6, weight: 600, color: '#90A4AE', align: 'right' })
  }
  for (const a of [0, 50, 100, 150, 200, 240]) {
    const xx = xOf(a)
    ctx.save()
    ctx.strokeStyle = '#78909C'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(xx, AX.y1)
    ctx.lineTo(xx, AX.y1 + 3)
    ctx.stroke()
    ctx.restore()
    lbl(ctx, String(a), xx, AX.y1 + 10, { fs: 6.4, weight: 600, color: '#90A4AE', align: 'center' })
  }
  lbl(ctx, '比结合能 BE/A（MeV/核子）↑', AX.x0 - 6, AX.y0 - 21, { fs: 7.6, weight: 800, color: C_BLUE })
  lbl(ctx, '质量数 A →', AX.x1, AX.y1 + 19, { fs: 6.8, weight: 700, color: '#78909C', align: 'right' })

  /* 曲线（按 curveP 逐点揭示） */
  const n = BE_DATA.length
  const shown = Math.max(2, Math.ceil(st.curveP * n))
  ctx.save()
  ctx.strokeStyle = C_BLUE
  ctx.lineWidth = 2.1
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.beginPath()
  for (let i = 0; i < shown; i++) {
    const x = xOf(BE_DATA[i].a)
    const y = yOf(BE_DATA[i].be)
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.stroke()
  ctx.restore()
  ctx.save()
  ctx.fillStyle = C_BLUE
  for (let i = 0; i < shown; i++) {
    ctx.beginPath()
    ctx.arc(xOf(BE_DATA[i].a), yOf(BE_DATA[i].be), 2.1, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()

  /* 关键点标注（随曲线揭示） */
  if (st.curveP > 0.08) lbl(ctx, '²H 1.11', xOf(2) + 6, yOf(1.112) - 9, { fs: 7.0, weight: 800, color: C_ORANGE })
  if (st.curveP > 0.14) lbl(ctx, '⁴He 7.07', xOf(4) + 6, yOf(7.074) + 1, { fs: 7.0, weight: 800, color: C_TEAL })
  if (st.curveP > 0.25) {
    /* 峰值点（⁵⁶Fe / ⁶²Ni） */
    const pk = BE_PEAK
    ctx.beginPath()
    ctx.arc(xOf(pk.a), yOf(pk.be), 3.4, 0, Math.PI * 2)
    ctx.fillStyle = C_RED
    ctx.fill()
    ctx.strokeStyle = '#FFFFFF'
    ctx.lineWidth = 1
    ctx.stroke()
    lbl(ctx, '峰：⁵⁶Fe 8.79 / ⁶²Ni 8.795', -150, -111, { fs: 7.2, weight: 800, color: C_RED })
  }
  if (st.curveP > 0.55) lbl(ctx, '⁹²Kr 8.51', xOf(92), yOf(8.513) + 10, { fs: 6.8, weight: 800, color: C_GREEN, align: 'center' })
  if (st.curveP > 0.6) lbl(ctx, '¹⁴¹Ba 8.33', xOf(141), yOf(8.326) + 10, { fs: 6.8, weight: 800, color: C_GREEN, align: 'center' })
  if (st.curveP > 0.92) {
    ctx.beginPath()
    ctx.arc(xOf(235), yOf(7.591), 3.2, 0, Math.PI * 2)
    ctx.fillStyle = C_ORANGE
    ctx.fill()
    ctx.strokeStyle = '#FFFFFF'
    ctx.lineWidth = 1
    ctx.stroke()
    lbl(ctx, '²³⁵U 7.59', xOf(235) + 2, yOf(7.591) - 12, { fs: 7.0, weight: 800, color: C_ORANGE, align: 'right' })
  }

  /* 聚变箭头（阶段 ≥ 1） */
  if (st.stage >= 1) {
    const a = 0.55 + 0.45 * Math.sin(st.time * 6)
    ctx.save()
    ctx.globalAlpha = st.stage === 1 ? 0.65 + 0.35 * a : 0.55
    arrowLine(ctx, xOf(2) + 2, yOf(1.112) - 8, xOf(4) + 2, yOf(7.074) + 12, { color: C_ORANGE, lw: 2.0, head: 4.4 })
    ctx.restore()
    chipTxt(ctx, '聚变 +17.59 MeV', xOf(4) + 88, yOf(5.2), { fs: 7.6, color: st.stage === 1 ? '#FFFFFF' : C_ORANGE, bg: st.stage === 1 ? C_ORANGE : '#FFF8E7', stroke: '#FFCC80', weight: 800, padX: 7 })
  }
  /* 裂变箭头（阶段 ≥ 2） */
  if (st.stage >= 2) {
    const a = 0.55 + 0.45 * Math.sin(st.time * 6)
    ctx.save()
    ctx.globalAlpha = st.stage === 2 ? 0.65 + 0.35 * a : 0.6
    arrowLine(ctx, xOf(235) - 6, yOf(7.591) - 3, xOf(141) + 30, yOf(8.326) + 2, { color: C_RED, lw: 2.0, head: 4.4 })
    ctx.restore()
    chipTxt(ctx, '裂变 +173.3 MeV', 6, -102, { fs: 7.6, color: st.stage === 2 ? '#FFFFFF' : C_RED, bg: st.stage === 2 ? C_RED : '#FFEBEE', stroke: '#EF9A9A', weight: 800, padX: 7 })
  }
  /* 阶段提示条（图表内部空白区，避免遮挡坐标轴刻度） */
  const hints = ['比结合能越大 → 核子结合越紧、原子核越稳定', '轻核聚变：比结合能小的轻核 → 更大的 ⁴He，放能', '重核裂变：比结合能较小的 ²³⁵U → 更大的中等核，放能', 'ΔE = Δm·c²：1 u ↔ 931.5 MeV —— 向比结合能增大的方向反应就放能']
  chipTxt(ctx, hints[st.stage], -100, 29, { fs: 7.6, color: '#37474F', bg: 'rgba(255,255,255,0.95)', stroke: '#B0BEC5', weight: 700, padX: 8 })

  threeCards(ctx, [
    { title: '比结合能 = 结合能 / 核子数', t1: '越大越稳定：峰值在铁–镍附近（⁵⁶Fe 8.79）', color: C_BLUE },
    { title: '轻核聚变 → 比结合能增大', t1: '²H 1.11 + ³H 2.83 → ⁴He 7.07（+17.59 MeV）', color: C_ORANGE },
    { title: '重核裂变 → 比结合能增大', t1: '²³⁵U 7.59 → ¹⁴¹Ba 8.33 + ⁹²Kr 8.51（+173.3 MeV）', color: C_GREEN },
  ])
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

  lbl(ctx, '核裂变与核聚变 · 实验演示', -300, -177, { color: INK, fs: 15, weight: 800 })
  const nm = STEPS[step].name
  tag(ctx, -300, -166, nm, { bg: '#E1F5FE', stroke: '#81D4FA', color: '#01579B', fs: fitFs(ctx, nm, 586, 9.8, 800), h: 21 })

  if (step === 0) drawStep0(ctx, st)
  else if (step === 1) drawStep1(ctx, st)
  else if (step === 2) drawStep2(ctx, st)
  else drawStep3(ctx, st)

  /* 底部总结胶囊 */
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
export default function NuclearReactionScene() {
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

      /* 侧栏刷新键（运行态随状态变化；flushSync 保证侧栏与画布同帧同值） */
      let key
      const mode = st.done ? 'd' : st.running ? 'r' : 'i'
      if (s.step === 0) key = `0|${mode}|${st.phase}`
      else if (s.step === 1) key = `1|${mode}|${st.g}`
      else if (s.step === 2) {
        const band = st.fused ? 'f' : st.tHot ? 'hot' : Math.floor(Math.log10(st.T) * 3)
        key = `2|${mode}|${band}`
      } else key = `3|${mode}|${st.stage}`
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
    '▶ 演示：慢中子轰击 ²³⁵U → 核裂变',
    '▶ 演示：26 / 52 / 78 kg 链式反应对比',
    '▶ 演示：加热到 ~10⁸ K → 氘氚聚变',
    '▶ 演示：比结合能曲线 → 聚变 / 裂变放能',
  ]
  const PRIMARY_RUN = [
    '正在演示：²³⁵U 俘获中子 → 复合核振荡 → 分裂…',
    '正在演示：13 代链式反应逐代演化（每代 0.62 s）…',
    '正在演示：升温 → 越过库仑斥力 → 聚变…',
    '正在演示：比结合能曲线与质能方程…',
  ]
  const primaryLabel = !s.run ? PRIMARY_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]

  const liveItems = step === 0
    ? [
      ['当前阶段', st.phase === 0 ? '慢中子入射' : st.phase === 1 ? '²³⁶U* 振荡' : '裂变完成 ✓', st.phase === 2 ? C_GREEN : C_BLUE],
      [compact ? '质量亏损' : '质量亏损 Δm', st.phase === 2 ? '0.1860 u' : '—', C_ORANGE],
      [compact ? '释放能量' : '释放能量 ΔE', st.phase === 2 ? '173.3 MeV' : '—', C_RED],
    ]
    : step === 1
      ? [
        ['当前代数', `${st.g} / ${MAX_GEN}`, C_ORANGE],
        [compact ? '52kg 累计' : '52 kg 累计', `${st.cum[1]} 次`, C_GREEN],
        [compact ? '78kg 累计' : '78 kg 累计', `${st.cum[2]} 次`, C_RED],
      ]
      : step === 2
        ? [
          ['温度 T', `${fmtSci(st.T)} K`, st.tHot ? C_RED : C_ORANGE],
          [compact ? '⁴He 带能' : '⁴He 带走', st.fused ? '3.5 MeV' : '—', C_BLUE],
          [compact ? '中子带能' : '中子 ¹n 带走', st.fused ? '14.1 MeV' : '—', C_TEAL],
        ]
        : [
          ['当前阶段', ['比结合能曲线', '轻核聚变 ↑', '重核裂变 ↑', '质能方程 ✓'][st.stage], st.stage === 3 ? C_RED : C_BLUE],
          [compact ? '1 u ↔' : '1 u 对应能量', '931.5 MeV', C_PURPLE],
          ['比结合能峰值', '⁶²Ni 8.795', C_TEAL],
        ]

  const footNote = compact
    ? 'ΔE = Δm·c² · 1 u ↔ 931.5 MeV · 裂变 173.3 MeV（本道）'
    : 'ΔE = Δm·c²（1 u ↔ 931.494 MeV）· 裂变 173.3 MeV 为本裂变道值（教材平均约 200 MeV）· 链式反应 1 代 0.62 s 为慢动示意'
  const title = '核裂变与核聚变 — 链式反应与质能方程'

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
        <NbNuclearReactionLab key={labKey} />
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
                <div style={styles.panelTitle}>⚛ 核裂变与核聚变 — 链式反应与质能方程</div>
                <div style={styles.panelSub}>质量亏损 Δm·c² · 链式反应与临界 · 氘氚聚变 · 比结合能曲线</div>
              </div>
              <span style={styles.badge}>高三物理</span>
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
                  <b style={{ color, ...(compact ? { fontSize: v.length > 8 ? 8.4 : 10, whiteSpace: 'nowrap' } : null) }}>{v}</b>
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
  panelTitle: { fontSize: 15, fontWeight: 800, color: '#263238' },
  panelSub: { fontSize: 11, color: '#78909C', marginTop: 3 },
  badge: { fontSize: 10, color: '#1565C0', background: '#E3F2FD', borderRadius: 999, padding: '3px 8px', whiteSpace: 'nowrap' },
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