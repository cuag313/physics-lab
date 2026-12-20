/**
 * RutherfordScene.jsx — 「卢瑟福 α 粒子散射实验」近代物理场景（Tab1 四步墨线演示 + Tab2 自己动手）
 *
 * 物理口径统一由 rutherfordModel.js 提供：
 *   α 粒子：+2e，约 5 MeV；金核 Z = 79；原子半径 1.44×10⁻¹⁰ m；金箔厚 1 μm（n·t = 5.90×10²² m⁻²）
 *   对心最近距离 D = 2kZe²/E_k ≈ 45.5 fm；tan(θ/2) = D/(2b)；dσ/dΩ ∝ 1/sin⁴(θ/2) → N(θ) ∝ 1/sin⁴(θ/2)（10° 处 120000 次/60 s 归一化）
 *   偏转比例（1 μm 金箔，5 MeV）：>10° 约 1.25%；>30° 约 0.13%；>45° 约 5.6×10⁻⁴；>90° 约 9.6×10⁻⁵（≈1/10000）；>135° 约 1.6×10⁻⁵
 * Tab1 四步（620×380，卡片 600×200 + 底部三卡 + 说明行 + 汇总胶囊）：
 *   ① 装置与散射现象（α 源 → 铅盒准直 → 金箔（真空容器）→ 荧光屏+显微镜；绝大多数直穿、少数大角度、极少数反弹）
 *   ② 否定枣糕模型（正电荷均匀分布 → 预言几乎全部直穿 → 与实验矛盾）
 *   ③ 核式结构模型（轨迹为真库仑斥力双曲线：b 越大偏转越小，正对核被弹回）
 *   ④ 定量检验与核大小估算（N·sin⁴(θ/2) ≈ 6.92 常数；D ≈ 45.5 fm ≪ 原子半径）
 * 音效：本实验无声，不加载音频模块。
 */
import { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import RichText from '../ui/RichText'
import { useCompactUI } from '../utils/compactUI'
import NbRutherfordLab from './NbRutherfordLab'
import { chip } from './brownianRig'
import {
  countRate, sin4Const, SIN4_CONST, fractionBeyond, closestApproachFm,
  GOLD_Z, ALPHA_ENERGY_MEV, ATOMIC_RADIUS_AU,
} from './rutherfordModel'

const DESIGN_W = 620
const DESIGN_H = 380
const FONT = '"Microsoft YaHei", "PingFang SC", sans-serif'
const MONO = 'Consolas, "Courier New", monospace'

const INK = '#37474F'
const C_RED = '#C62828'
const C_BLUE = '#1565C0'
const C_TEAL = '#00838F'
const C_ORANGE = '#E65100'
const C_PURPLE = '#6A1B9A'

const D_FM = closestApproachFm(GOLD_Z, ALPHA_ENERGY_MEV)
const F10 = fractionBeyond(GOLD_Z, ALPHA_ENERGY_MEV, 10)
const F30 = fractionBeyond(GOLD_Z, ALPHA_ENERGY_MEV, 30)
const F90 = fractionBeyond(GOLD_Z, ALPHA_ENERGY_MEV, 90)
const ATOM_RATIO = Math.round(ATOMIC_RADIUS_AU / (D_FM * 1e-15) / 100) * 100 // ≈ 3200

const DUR = [6.8, 6.0, 6.4, 7.2]
const clamp01 = v => Math.max(0, Math.min(1, v))

const STEPS = [
  { short: '① 现象', name: '① 装置与现象：绝大多数直穿，少数大角度偏转，极少数反弹' },
  { short: '② 否定枣糕', name: '② 否定枣糕模型：正电荷均匀分布无法造成大角度散射' },
  { short: '③ 核式模型', name: '③ 核式结构模型：正电荷和几乎全部质量集中在极小的原子核内' },
  { short: '④ 定量估算', name: '④ 定量检验与核大小估算：N ∝ 1/sin⁴(θ/2)，D ≈ 45.5 fm' },
]

const LESSON = {
  purpose: '通过模拟卢瑟福 α 粒子散射实验，观察 α 粒子穿过金箔后的散射现象（绝大多数沿原方向前进、少数发生较大偏转、极少数偏转超过 90° 甚至被弹回），否定汤姆孙的枣糕模型，理解原子的核式结构模型；会用 α 粒子散射数据检验 N ∝ 1/sin⁴(θ/2)，并估算原子核的大小。',
  principle: 'α 粒子是氦原子核（带 +2e、质量约 4 u）。放射源射出的 α 粒子经铅盒准直后轰击金箔（金 Z = 79）。按卢瑟福散射理论，α 粒子只受金原子核的库仑斥力：瞄准距离 b 与散射角 θ 满足 tan(θ/2) = D/(2b)，其中 D = 2kZe²/E_k 为对心最近距离。只有离核极近（b 很小）的 α 粒子才会大角度偏转，绝大多数远离原子核几乎沿原方向前进；固定探测屏时计数率 N(θ) ∝ dσ/dΩ ∝ 1/sin⁴(θ/2)。5 MeV 的 α 粒子打金核对心最近距离 D = k·(2e)(79e)/E_k = 2kZe²/E_k ≈ 4.55×10⁻¹⁴ m，比金原子半径 1.44×10⁻¹⁰ m 小三千多倍，由此估算原子核半径约 10⁻¹⁴–10⁻¹⁵ m，原子内部几乎是空的。',
  apparatus: 'α 放射源（铅屏蔽盒 + 黄铜准直管）、金箔（厚约 1 μm，夹在真空容器中央支架上）、真空容器（圆形玻璃视窗，内有 0°–180° 角度刻度）、荧光屏 + 显微镜（可绕金箔转动，α 粒子打上就闪一下）、定标计数器（记录 60 s 内的闪光次数）。',
}

const HANDS_ON = {
  goal: '装配「α 粒子散射实验台」：α 粒子源 → 金箔 → 真空容器 → 荧光屏 + 显微镜。拖动「探测角 θ」，在不同角度点「▶ 开始计数」测出 60 s 内的闪光次数 N；测 ≥3 个不同角度后，比较 N·sin⁴(θ/2) 是否为常数，验证 N ∝ 1/sin⁴(θ/2)，体会大角度散射与核式结构的关系。',
  apparatus: '① α 粒子源（铅屏蔽盒 + 黄铜准直管，α 粒子 +2e、约 5 MeV）；② 金箔（厚约 1 μm，Z = 79）；③ 真空容器（圆形，内有 0°–180° 角度刻度）；④ 荧光屏 + 显微镜（可绕金箔转动，θ ∈ [10°, 150°]）；右侧为定标计数器。',
  steps: [
    '按顺序装配：α 粒子源 → 金箔 → 真空容器 → 荧光屏 + 显微镜（点橙色按钮，或直接点画布上亮着的虚线框）。',
    '装好后拖「探测角 θ」选一个角度（默认 45°），点「▶ 开始计数」：荧光屏每闪一下记 1 次，5 s 慢放代表 60 s 计数窗口，读数记入「已测记录」。',
    '铅盒准直管上有可开合的「铅挡板」，**初始是合着的**（点画布上的铅挡板或侧栏「铅挡板」按钮开/合）：合上时放射源照常发射 α 粒子，但粒子射到铅板上就被吸收（板面有微光）、到不了金箔，荧光屏不闪光、正在进行的计数自动暂停（已计数保留）；打开后粒子束穿过准直管，点「▶ 开始计数 / 继续计数」即可。它是遮挡件而不是电源开关 —— α 衰变是自发的，放射源不能“关机”。',
    '换 θ = 30°、60°、90°、120°、150° 等不同角度分别计数，看每个角度的闪光次数 N 如何随 θ 增大而急剧减少。',
    '测满 3 组后侧栏与画布底部给出结论：比较 N·sin⁴(θ/2) 是否近似为常数（理论 6.92）—— 这就是 N ∝ 1/sin⁴(θ/2) 的实验检验。',
    '观察画布上的 α 粒子束：绝大多数几乎沿原方向直穿到容器壁，只有极少数发生大角度偏转 —— 想想要多大的力才能让高速 α 粒子拐弯？',
    '点「↺ 回到起点」把 θ 与本次计数清零（已测记录保留）；换角度重测；点「↺ 重新开始」整套器材重装。',
  ],
  note: '计数以 θ = 10° 处 120000 次 / 60 s 为归一化的相对标度（实际计数率还与放射源强度、金箔厚度、探测屏大小有关，本台只保留 N ∝ 1/sin⁴(θ/2) 的角分布规律）；计数服从泊松统计，同一角度重复测量会有涨落。对心最近距离 D = 2kZe²/E_k = 45.5 fm（E_k = 5 MeV，Z = 79），远小于金原子半径 1.44×10⁻¹⁰ m。铅挡板不是电源开关：α 衰变自发放射，挡板只是用铅吸收 α 粒子挡住束流（α 粒子在空气中射程只有几厘米）。画布上的粒子束为示意，5 s 计数动画是慢放，非真实时间。',
}

const STEP_GUIDE = [
  [
    '点击「▶ 演示」：α 放射源（铅屏蔽盒）经准直管射出一束 α 粒子，穿过真空容器打到中央的金箔上。',
    '盯住金箔：绝大多数 α 粒子几乎沿原方向直穿过去，打到容器右壁；只有少数中途拐弯（偏转 10° 以上），极少数被弹向侧面甚至后方。',
    '看荧光屏（图中放在 30° 方向，可绕金箔转动）：只有偏转到这个方向的 α 粒子打上去，屏幕才闪一下，计数器就记 1 次。',
    '思考：α 粒子带正电、速度约 1.6×10⁷ m/s，是什么把它“撞”偏的？原子内部一定有一个极强、极集中的电场区域。',
  ],
  [
    '点击「▶ 演示」：按汤姆孙的枣糕模型，原子的正电荷像“面团”一样均匀分布在整个原子内，电子像“枣子”一样嵌在里面，α 粒子从这种原子中穿过时受到的电场很弱。',
    '观察动画中三条不同距离的 α 粒子轨迹：不管从哪儿穿过，都几乎沿直线前进，偏转极小 —— 这就是枣糕模型的预言，不可能出现被弹回的情况。',
    '约 2.8 s 后弹出红框：实验上却观察到少数 α 粒子大角度偏转、极少数（约万分之一）偏转超过 90°，这与枣糕模型的预言直接矛盾。',
    '结论：枣糕模型被否定。要产生足够大的库仑斥力，正电荷必须集中在比原子小得多的区域里 —— 引向核式结构模型。',
  ],
  [
    '点击「▶ 演示」：α 粒子带 +2e 从左侧射来，按“原子的核式结构模型”—— 正电荷（+Ze）和几乎全部质量集中在中心极小的原子核内 —— 受库仑斥力沿双曲线偏转。',
    '依次观察 7 条不同瞄准距离的轨迹：远离核的 α 粒子（上方、下方）几乎直穿；离核越近，偏转越大；正对核的那一条（b≈0）被原路弹回（偏转接近 180°）。',
    '虚线大圆表示原子（半径约 10⁻¹⁰ m），中心的红点才是原子核 —— 相差约上万倍，所以大多数 α 粒子根本没机会靠近原子核。',
    '结论：少数 α 粒子的大角度散射正是它们穿过原子时离核极近、受到很强的库仑斥力的结果；原子内部几乎是空的。',
  ],
  [
    '点击「▶ 演示」：依次测出 θ = 15°、30°、45°、60°、90°、135° 六个角度处的计数率 N，数据点逐个出现在对数坐标图上，橙色理论曲线 N ∝ 1/sin⁴(θ/2) 随之画出。',
    '看 6 个数据点恰好落在理论曲线上：每个角度的 N·sin⁴(θ/2) 都是 6.92 —— 是常数！说明 **N(θ) ∝ 1/sin⁴(θ/2)**，与卢瑟福散射公式的预言一致。',
    '右侧给出原子核大小的估算：对心最近距离 D = k·(2e)(79e)/E_k = 2kZe²/E_k，代入 E_k = 5 MeV 得 D ≈ 4.55×10⁻¹⁴ m = 45.5 fm。',
    '与金原子半径 1.44×10⁻¹⁰ m 相比：r/D ≈ 3200，即原子核半径上限只在 10⁻¹⁴–10⁻¹⁵ m 量级 —— 原子内部几乎是空的。',
  ],
]

const STEP_NOTES = [
  [
    '实验中**必须在真空容器里做**：常压下 α 粒子（射程只有几厘米）会被空气分子挡住，到不了金箔；真空也让散射后的 α 粒子不再与空气分子碰撞。',
    '金箔要极薄（约 1 μm，仍相当于约 3500 层金原子）：保证 α 粒子只与一个金原子核发生一次大角度散射，否则多次小散射会混在一起。',
    '每个 α 粒子从放射源到荧光屏只打出一个微小闪光，人眼一次只能数一个角位置、几秒时间内的闪光 —— 所以要统计“单位时间内的闪光次数 N”随角度 θ 的变化。',
    '动画为便于观察，放大了偏转较大的 α 粒子所占的比例；真实金箔中偏转 > 10° 的 α 粒子只占约 1.25%，偏转 > 90° 的只有约万分之一（9.6×10⁻⁵）。',
  ],
  [
    '汤姆孙枣糕模型（1897—1904）能解释电子的存在与原子中性，但认为正电荷连续均匀分布在整颗原子内，没有集中成核。',
    '在均匀分布的电荷里，α 粒子在原子内部各处受到的电场相互抵消，最强处的电场也远远不够让高速、重质量的 α 粒子发生大角度偏转 —— 更不可能被弹回。',
    '实验事实是“极少数 α 粒子偏转超过 90°”，这个“少数”虽少，却与枣糕模型的预言矛盾，因此模型必须被否定，而不是靠引入微小修正能挽救的。',
  ],
  [
    '核式结构模型（1911 年，卢瑟福提出）：原子中心有一个极小的原子核，集中了全部正电荷（+Ze）和几乎全部质量；核外是广阔的“空旷区”，电子在核外绕核运动。',
    'α 粒子偏转的根本原因是受到金原子核的库仑斥力（同为正电荷），而不是与电子碰撞 —— 金原子核的质量约为 α 粒子的 50 倍，电子质量不到 α 粒子的 1/7300。',
    '图中轨迹是按库仑斥力双曲线计算的：瞄准距离 b 越大，离核越远，偏转越小；正对核（b = 0）时最近距离就是 D，然后被原路弹回（偏转 180°）。',
    '图中原子半径（10⁻¹⁰ m）与核（10⁻¹⁴–10⁻¹⁵ m）的相对大小是夸张示意，真实比例约为 1 : 10000，无法在屏幕上同时画出来。',
  ],
  [
    '理论规律：固定探测屏时，计数率 N(θ) ∝ dσ/dΩ ∝ 1/sin⁴(θ/2)（卢瑟福散射公式）；反之，若 dσ/dΩ 偏离 1/sin⁴(θ/2)，则说明库仑定律在极短距离上失效。',
    '对心最近距离 D = k·(2e)(79e)/E_k = 2kZe²/E_k：E_k 越大 D 越小（10 MeV 时 D 减半，为 22.7 fm），它给出原子核半径的数量级上限。',
    '5 MeV α 粒子打金核：D ≈ 4.55×10⁻¹⁴ m 与金原子半径 1.44×10⁻¹⁰ m 相差约 3200 倍 —— 所以估算原子核半径约为 10⁻¹⁴–10⁻¹⁵ m（实际金原子核半径约 7 fm）。',
    '计算中 k = 9.0×10⁹ N·m²/C²，e = 1.6×10⁻¹⁹ C，1 MeV = 1.6×10⁻¹³ J；α 粒子是氦原子核（+2e），金原子核电荷数 Z = 79。',
  ],
]

const CONCLUSION = [
  `α 粒子散射实验现象：绝大多数 α 粒子几乎沿原方向前进（偏转 > 10° 的仅约 ${(F10 * 100).toFixed(2)}%），少数发生较大偏转（> 30° 的约 ${(F30 * 100).toFixed(2)}%），极少数偏转超过 90° 甚至被弹回（约 ${(F90 * 1e5).toFixed(1)}×10⁻⁵，即约万分之一）。`,
  '枣糕模型预言正电荷均匀分布，α 粒子穿过时受到的电场很弱，应几乎全部直线穿过、偏转极小 —— 与观察到的**大角度散射**相矛盾，因此**枣糕模型被否定**。',
  '卢瑟福提出核式结构模型：原子的正电荷（+Ze）和几乎全部质量集中在**极小的原子核**内，核外是广阔的“空旷区”，电子在核外绕核运动；α 粒子离核近时受**强库仑斥力**而大角度偏转，正对核时被原路弹回。',
  `由卢瑟福散射公式 **N(θ) ∝ 1/sin⁴(θ/2)**：6 个角度实测 N·sin⁴(θ/2) ≈ ${SIN4_CONST.toFixed(2)} 为常数，与理论一致。对心最近距离 D = 2kZe²/E_k ≈ ${D_FM.toFixed(1)} fm = 4.55×10⁻¹⁴ m，比金原子半径 1.44×10⁻¹⁰ m 小约 **${ATOM_RATIO} 倍**，估算原子核半径约 10⁻¹⁴–10⁻¹⁵ m —— 原子内部几乎是空的。`,
]

/* ============================================================
 * 演示状态（纯函数）
 * ============================================================ */
function demoState(step, t, run) {
  const dur = DUR[step] || 0
  const tt = Math.min(t, dur)
  const done = dur > 0 && t >= dur
  const st = { step, time: tt, running: run && !done, done }
  if (step === 1) {
    st.contraP = clamp01((tt - 2.8) / 0.5)
  } else if (step === 2) {
    st.grow = tt < 0.4 ? 0 : Math.min(S3_B.length, (tt - 0.4) / 0.72)
  } else if (step === 3) {
    st.revealed = S4_PTS.filter((_, i) => tt >= 0.5 + i * 0.42).length
    st.curveP = clamp01((tt - 3.05) / 0.9)
    st.bP = clamp01((tt - 4.0) / 1.7)
  }
  return st
}

function summaryText(step, st) {
  if (step === 0) {
    if (!st.running && !st.done) return 'α 粒子束穿过真空打到金箔上，会往哪些方向飞？点「▶ 演示」看荧光屏在 30° 处的闪光'
    if (st.done) return `结论：绝大多数 α 粒子几乎沿原方向直穿（偏转 >10° 的仅约 ${(F10 * 100).toFixed(2)}%），少数大角度偏转，极少数 >90° 被弹回（约万分之一）`
    return 'α 粒子束正轰击金箔：绝大多数直穿到容器右壁；少数拐弯；打到 30° 荧光屏的 α 粒子让屏幕闪光…'
  }
  if (step === 1) {
    if (!st.running && !st.done) return '如果原子的正电荷像“枣糕”一样均匀分布，α 粒子穿过时应该怎样？点「▶ 演示」看枣糕模型的预言'
    if (st.done) return '结论：枣糕模型预言 α 粒子几乎全部直线穿过、偏转极小，与“少数大角度偏转、极少数反弹”的实验事实矛盾 → 枣糕模型被否定'
    return '枣糕模型：正电荷均匀分布 + 电子镶嵌其中 → 内部电场很弱 → 预言 α 粒子几乎全部直线穿过，偏转极小、不可能被弹回…'
  }
  if (step === 2) {
    if (!st.running && !st.done) return '原子核很小，集中了全部正电荷 +Ze：α 粒子离核远近不同，轨迹会怎样？点「▶ 演示」'
    if (st.done) return '结论：远离原子核的 α 粒子几乎直穿（绝大多数）；离核越近偏转越大（少数）；正对核被原路弹回（极少数）→ 原子内部几乎是空的'
    return '按核式结构模型画出 7 条不同瞄准距离的库仑散射轨迹：b 越大偏转越小；正对核（b ≈ 0）被弹回…'
  }
  if (!st.running && !st.done) return '测出 6 个角度的计数率 N 并检验 N ∝ 1/sin⁴(θ/2)，再由 D = 2kZe²/E_k 估算原子核的大小 —— 点「▶ 演示」'
  if (st.done) return `结论：N·sin⁴(θ/2) ≈ ${SIN4_CONST.toFixed(2)} 为常数 → N ∝ 1/sin⁴(θ/2)；D = 2kZe²/E_k ≈ ${D_FM.toFixed(1)} fm ≪ 原子半径 1.44×10⁻¹⁰ m（约 1/${ATOM_RATIO}）→ 核 ~10⁻¹⁴–10⁻¹⁵ m`
  if (st.revealed < S4_PTS.length) {
    const p = S4_PTS[st.revealed - 1]
    if (!p) return '逐点测出不同角度的计数率 N(θ)…'
    return `θ = ${p.th}° 处测出计数率 N ≈ ${p.n >= 100 ? Math.round(p.n) : p.n.toFixed(1)}：N·sin⁴(θ/2) = ${sin4Const(p.th, p.n).toFixed(2)}`
  }
  if (st.curveP < 1) return '6 个点都落在同一条 1/sin⁴(θ/2) 曲线上：每个角度的 N·sin⁴(θ/2) 都等于 6.92 —— 是常数！'
  return `理论曲线与数据吻合；再估算原子核大小：D = 2kZe²/E_k ≈ ${D_FM.toFixed(1)} fm，而金原子半径约 1.44×10⁻¹⁰ m —— 相差约 ${ATOM_RATIO} 倍`
}

/* ============================================================
 * 画布小工具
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
function panelBox(ctx, x, y, w, h, { fill = '#F8FAFC', stroke = '#E1E8EF', r = 8 } = {}) {
  rr(ctx, x, y, w, h, r)
  ctx.fillStyle = fill
  ctx.fill()
  ctx.strokeStyle = stroke
  ctx.lineWidth = 1.1
  ctx.stroke()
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
    lbl(ctx, b.title, x + 10, by + 13, { fs: 8.8, weight: 800, color: b.color })
    lbl(ctx, b.t1, x + 10, by + 28, { fs: b.fs || 7.6, weight: 600, color: '#546E7A' })
  })
}
/** 带白色小底的居中标签 */
function chipTxt(ctx, text, x, y, { fs = 7.2, color = INK, bg = 'rgba(255,255,255,0.94)', weight = 800, padX = 6 } = {}) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${FONT}`
  const w = ctx.measureText(text).width + padX * 2
  rr(ctx, x - w / 2, y - fs * 0.72, w, fs * 1.5, fs * 0.72)
  ctx.fillStyle = bg
  ctx.fill()
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x, y + 0.4)
  ctx.restore()
}
function arrowHead(ctx, x, y, ang, size = 5, color = INK) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(ang)
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(-size, -size * 0.45)
  ctx.lineTo(-size, size * 0.45)
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
  ctx.restore()
}

/* ============================================================
 * 步骤 ① 装置与散射现象
 * ============================================================ */
const S0 = { y: -30, srcX0: -282, srcX1: -246, collX: -222, foilX: -90, R: 56, detA: 30 }

/** 示意分布：绝大多数几乎直穿；少数大角度；极少数 > 90° 反弹（真实比例见注意事项：已放大） */
function sampleDemoAngle() {
  const u = Math.random()
  const d = Math.PI / 180
  if (u < 0.93) return (Math.random() * 6 - 3) * d
  if (u < 0.985) return (12 + Math.random() * 24) * d
  if (u < 0.997) return (45 + Math.random() * 45) * d
  return (95 + Math.random() * 75) * d
}

function stepStep0Vis(st, s, dt, clock) {
  const { y, collX, foilX, R } = S0
  const parts = s.parts
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]
    if (p.st === 0) {
      p.x += 175 * dt
      if (p.x >= foilX) {
        p.x = foilX
        p.a = sampleDemoAngle()
        p.st = 1
      }
    } else {
      p.x += Math.cos(p.a) * 185 * dt
      p.y -= Math.sin(p.a) * 185 * dt
      const dx = p.x - foilX
      const dy = p.y - y
      if (dx * dx + dy * dy >= (R - 4) * (R - 4)) {
        if (Math.abs(p.a - (S0.detA * Math.PI) / 180) <= (2.6 * Math.PI) / 180) {
          s.hits += 1
          s.flashT = clock
        }
        parts.splice(i, 1)
      }
    }
  }
  s.spawnAcc = (s.spawnAcc || 0) + dt * 56
  while (s.spawnAcc >= 1) {
    s.spawnAcc -= 1
    if (parts.length < 110) parts.push({ x: collX, y, st: 0, a: 0 })
  }
}

function drawStep0(ctx, st, s, clock) {
  const TOP = -132
  card(ctx, -300, TOP, 600, 200)
  lbl(ctx, 'α 放射源 → 铅盒准直 → 金箔（真空容器内）→ 荧光屏 + 显微镜：α 粒子穿过金箔后去哪了？', -289, TOP + 15, { fs: 8.6, weight: 800, color: '#37474F' })
  panelBox(ctx, -290, -104, 372, 152, { fill: '#F7FBFD', stroke: '#D7E3EC' })

  const { y: fy, foilX: fx, R, detA } = S0
  /* 真空容器 */
  ctx.beginPath()
  ctx.arc(fx, fy, R, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(207,232,247,0.5)'
  ctx.fill()
  ctx.strokeStyle = '#90A4AE'
  ctx.lineWidth = 1.5
  ctx.stroke()
  lbl(ctx, '真空容器（抽真空）', fx, 38, { color: '#607D8B', fs: 6.8, weight: 700, align: 'center' })

  /* 入射束（源 → 金箔） */
  ctx.save()
  ctx.setLineDash([4, 3])
  ctx.strokeStyle = 'rgba(230,81,0,0.45)'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(S0.collX, fy)
  ctx.lineTo(fx, fy)
  ctx.stroke()
  ctx.restore()

  /* α 放射源（铅盒 + 准直管） */
  rr(ctx, S0.srcX0, fy - 18, 36, 36, 4)
  ctx.fillStyle = '#ECEFF1'
  ctx.fill()
  ctx.strokeStyle = INK
  ctx.lineWidth = 1.4
  ctx.stroke()
  rr(ctx, S0.srcX0 + 4, fy - 11, 28, 22, 2.5)
  ctx.fillStyle = '#FFE082'
  ctx.fill()
  ctx.strokeStyle = '#A07A00'
  ctx.lineWidth = 0.9
  ctx.stroke()
  lbl(ctx, 'α 源', S0.srcX0 + 18, fy + 0.5, { color: '#5D4037', fs: 7.6, weight: 800, align: 'center' })
  rr(ctx, S0.srcX1, fy - 8, S0.collX - S0.srcX1, 16, 2)
  ctx.fillStyle = '#E8C877'
  ctx.fill()
  ctx.strokeStyle = INK
  ctx.lineWidth = 1.2
  ctx.stroke()
  rr(ctx, S0.srcX1 + 1, fy - 2.4, S0.collX - S0.srcX1 - 2, 4.8, 1.2)
  ctx.fillStyle = '#4E342E'
  ctx.fill()
  lbl(ctx, 'α 放射源', S0.srcX0 + 18, fy + 27, { color: INK, fs: 7, weight: 700, align: 'center' })
  lbl(ctx, '铅盒准直', S0.srcX0 + 18, fy + 36, { color: '#78909C', fs: 6.4, weight: 600, align: 'center' })

  /* 金箔（中央支架） */
  rr(ctx, fx - 2.5, fy - 24, 5, 48, 1.5)
  const fg = ctx.createLinearGradient(fx - 2.5, 0, fx + 2.5, 0)
  fg.addColorStop(0, '#FFE082')
  fg.addColorStop(0.5, '#FFC94D')
  fg.addColorStop(1, '#B8860B')
  ctx.fillStyle = fg
  ctx.fill()
  ctx.strokeStyle = '#8D6E00'
  ctx.lineWidth = 0.8
  ctx.stroke()
  for (const yy of [fy - 28, fy + 24]) {
    rr(ctx, fx - 5, yy, 10, 4, 1)
    ctx.fillStyle = '#AEB9C2'
    ctx.fill()
    ctx.strokeStyle = INK
    ctx.lineWidth = 0.7
    ctx.stroke()
  }
  chipTxt(ctx, '金箔', fx, fy + 35, { fs: 7, color: '#8D6E00' })

  /* θ 圆弧（0° → 30°）与指向荧光屏的虚线 */
  const dRad = (detA * Math.PI) / 180
  ctx.save()
  ctx.beginPath()
  ctx.arc(fx, fy, 22, 0, -dRad, true)
  ctx.strokeStyle = 'rgba(230,81,0,0.75)'
  ctx.lineWidth = 1.4
  ctx.stroke()
  ctx.setLineDash([3, 2.5])
  ctx.beginPath()
  ctx.moveTo(fx + 26 * Math.cos(dRad), fy - 26 * Math.sin(dRad))
  ctx.lineTo(fx + 52 * Math.cos(dRad), fy - 52 * Math.sin(dRad))
  ctx.strokeStyle = 'rgba(230,81,0,0.5)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  ctx.restore()
  chipTxt(ctx, 'θ=30°', fx + 40 * Math.cos(dRad / 2), fy - 40 * Math.sin(dRad / 2), { fs: 6.4, color: C_ORANGE, padX: 4 })

  /* 荧光屏 + 显微镜（绕金箔转动） */
  let fl = 0
  if (s.flashT > -8) fl = clamp01(1 - (clock - s.flashT) / 0.22)
  ctx.save()
  ctx.translate(fx, fy)
  ctx.rotate(-dRad)
  ctx.beginPath()
  ctx.arc(0, 0, 53, -0.09, 0.09)
  ctx.strokeStyle = fl > 0 ? `rgba(105,240,174,${0.55 + 0.45 * fl})` : '#A5D6A7'
  ctx.lineWidth = 4.2
  ctx.lineCap = 'round'
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(0, 0, 53, -0.09, 0.09)
  ctx.strokeStyle = 'rgba(46,125,50,0.6)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  rr(ctx, 56, -4, 20, 8, 2)
  ctx.fillStyle = '#78909C'
  ctx.fill()
  ctx.strokeStyle = INK
  ctx.lineWidth = 1.1
  ctx.stroke()
  rr(ctx, 76, -2.6, 5.5, 5.2, 1)
  ctx.fillStyle = '#455A64'
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(66, 0, 2.8, 0, Math.PI * 2)
  ctx.fillStyle = '#263238'
  ctx.fill()
  if (fl > 0) {
    const gr = ctx.createRadialGradient(53, 0, 0.5, 53, 0, 16)
    gr.addColorStop(0, `rgba(105,240,174,${(0.9 * fl).toFixed(3)})`)
    gr.addColorStop(1, 'rgba(105,240,174,0)')
    ctx.beginPath()
    ctx.arc(53, 0, 16, 0, Math.PI * 2)
    ctx.fillStyle = gr
    ctx.fill()
  }
  ctx.restore()
  lbl(ctx, '荧光屏 + 显微镜（可绕金箔转动）', -22, -92, { color: INK, fs: 6.8, weight: 700 })
  /* 引线 */
  ctx.beginPath()
  ctx.moveTo(-26, -86)
  ctx.lineTo(fx + 66 * Math.cos(dRad), fy - 66 * Math.sin(dRad) - 4)
  ctx.strokeStyle = 'rgba(120,144,156,0.6)'
  ctx.lineWidth = 0.8
  ctx.stroke()

  /* α 粒子（动态） */
  ctx.save()
  for (const p of s.parts) {
    const dx = p.st === 0 ? 1 : Math.cos(p.a)
    const dy = p.st === 0 ? 0 : -Math.sin(p.a)
    ctx.beginPath()
    ctx.moveTo(p.x - dx * 8, p.y - dy * 8)
    ctx.lineTo(p.x, p.y)
    ctx.strokeStyle = 'rgba(21,101,192,0.45)'
    ctx.lineWidth = 1.6
    ctx.lineCap = 'round'
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(p.x, p.y, 2.1, 0, Math.PI * 2)
    ctx.fillStyle = '#1565C0'
    ctx.fill()
  }
  ctx.restore()

  /* 计数提示 / 闪光计数 */
  if (st.time > 0) {
    lbl(ctx, `荧光屏闪光计数 N = ${s.hits} 次`, 78, 40, { color: s.hits > 0 ? '#2E7D32' : '#90A4AE', fs: 7.4, weight: 800, align: 'right' })
  } else {
    lbl(ctx, '荧光屏：α 粒子打上就闪一下', 78, 40, { color: '#90A4AE', fs: 6.8, weight: 600, align: 'right' })
  }

  /* 右侧：实验现象统计 */
  panelBox(ctx, 94, -104, 196, 152, { fill: '#FFFDF7', stroke: '#E6D9B8' })
  lbl(ctx, '实验现象（金箔 1 μm，E_k = 5 MeV）', 104, -95, { color: C_PURPLE, fs: 7.4, weight: 800 })
  const rows = [
    { h: '① 绝大多数：沿原方向直穿', c: C_BLUE, d: `偏转 > 10° 的仅约 ${(F10 * 100).toFixed(2)}%（约 1/${Math.round(1 / F10)}）` },
    { h: '② 少数：发生明显偏转', c: C_PURPLE, d: `> 30° 约 ${(F30 * 100).toFixed(2)}%；> 45° 约 5.6×10⁻⁴` },
    { h: '③ 极少数：> 90° 大角度散射', c: C_RED, d: `约 ${(F90 * 1e5).toFixed(1)}×10⁻⁵（≈ 1/10000），个别被弹回` },
    { h: '④ 装置：真空室内放金箔', c: C_TEAL, d: '荧光屏 + 显微镜绕金箔转动，数各 θ 的闪光' },
  ]
  rows.forEach((r, i) => {
    const yy = -82 + i * 25
    lbl(ctx, r.h, 104, yy, { color: r.c, fs: 7.4, weight: 800 })
    lbl(ctx, r.d, 104, yy + 8.5, { color: '#546E7A', fs: 6.6, weight: 600 })
  })
  lbl(ctx, '→ 这些事实否定了枣糕模型（见下一步）', 104, 20, { color: C_RED, fs: 7.1, weight: 800 })
  lbl(ctx, `α 粒子：氦原子核 +2e，5 MeV；偏转 > 135° 的约 1.6×10⁻⁵`, 104, 31, { color: '#78909C', fs: 6.3, weight: 600 })

  threeCards(ctx, [
    { title: '① 绝大多数：直穿', color: C_BLUE, t1: `偏转 > 10° 的仅约 ${(F10 * 100).toFixed(2)}%（约 1/${Math.round(1 / F10)}）`, fs: 7.2 },
    { title: '② 少数：大角度偏转', color: C_PURPLE, t1: `> 30° 的约 ${(F30 * 100).toFixed(2)}%；> 90° 的约 ${(F90 * 1e5).toFixed(1)}×10⁻⁵`, fs: 7.0 },
    { title: '③ 荧光屏上的闪光', color: C_ORANGE, t1: '屏与显微镜绕金箔转动：不同 θ 处闪光次数 N 不同', fs: 6.9 },
  ])
  lbl(ctx, 'α 粒子是氦原子核（+2e），质量约为电子的 7300 倍；1 μm 金箔仍相当于约 3500 层金原子紧密排列', 0, 131, { fs: 7.4, weight: 600, color: '#607D8B', align: 'center' })
}

/* ============================================================
 * 步骤 ② 否定枣糕模型
 * ============================================================ */
function drawStep1(ctx, st) {
  const TOP = -132
  card(ctx, -300, TOP, 600, 200)
  lbl(ctx, '若正电荷像“枣糕”一样均匀分布在整个原子内，α 粒子穿过时应该怎样？', -289, TOP + 15, { fs: 8.8, weight: 800, color: '#37474F' })
  panelBox(ctx, -290, -104, 372, 152, { fill: '#FFF7FA', stroke: '#F3D5E0' })

  lbl(ctx, '正电荷均匀分布 → 内部电场很弱 → 预言：几乎全部直线穿过', 78, -94, { color: '#AD1457', fs: 6.9, weight: 700, align: 'right' })

  const ac = { x: -200, y: -28 }
  const ar = 46
  /* 枣糕原子 */
  const bg = ctx.createRadialGradient(ac.x - 14, ac.y - 16, 4, ac.x, ac.y, ar)
  bg.addColorStop(0, '#FDE7EF')
  bg.addColorStop(1, '#F6BBD2')
  ctx.beginPath()
  ctx.arc(ac.x, ac.y, ar, 0, Math.PI * 2)
  ctx.fillStyle = bg
  ctx.fill()
  ctx.strokeStyle = '#AD1457'
  ctx.lineWidth = 1.6
  ctx.stroke()
  /* 均匀分布的正电荷 + */
  for (const dx of [-27, -9, 9, 27]) {
    for (const dy of [-24, -8, 8, 24]) {
      const rr2 = Math.hypot(dx, dy)
      if (rr2 > ar - 9) continue
      lbl(ctx, '+', ac.x + dx, ac.y + dy, { color: 'rgba(194,24,91,0.72)', fs: 10.5, weight: 800, align: 'center', font: MONO })
    }
  }
  /* 镶嵌的电子 − */
  for (const [ex, ey] of [[-19, -15], [17, -19], [0, 1], [-21, 13], [19, 15]]) {
    ctx.beginPath()
    ctx.arc(ac.x + ex, ac.y + ey, 5.4, 0, Math.PI * 2)
    ctx.fillStyle = '#1565C0'
    ctx.fill()
    ctx.strokeStyle = '#FFFFFF'
    ctx.lineWidth = 1
    ctx.stroke()
    lbl(ctx, '−', ac.x + ex, ac.y + ey + 0.5, { color: '#FFFFFF', fs: 8, weight: 800, align: 'center', font: MONO })
  }
  lbl(ctx, '枣糕模型（汤姆孙）', ac.x, 29, { color: '#AD1457', fs: 7.3, weight: 800, align: 'center' })
  lbl(ctx, '正电荷均匀分布 · 电子镶嵌其中', ac.x, 39.5, { color: '#78909C', fs: 6.5, weight: 600, align: 'center' })

  /* 三条“预言”轨迹：几乎直线穿过 */
  const tracks = [-70, -28, 14]
  tracks.forEach((ty, k) => {
    ctx.beginPath()
    ctx.moveTo(-286, ty)
    ctx.lineTo(70, ty)
    ctx.strokeStyle = 'rgba(100,181,246,0.9)'
    ctx.lineWidth = 1.8
    ctx.stroke()
    arrowHead(ctx, 76, ty, 0, 6, '#1565C0')
    /* α 粒子沿轨迹运动（time 驱动；未运行时静止在固定相位） */
    const ph = (st.time * 95 + k * 120) % 356
    const ax = -286 + ph
    ctx.beginPath()
    ctx.arc(ax, ty, 6.5, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(21,101,192,0.18)'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(ax, ty, 3.4, 0, Math.PI * 2)
    ctx.fillStyle = '#1565C0'
    ctx.fill()
    ctx.strokeStyle = '#FFFFFF'
    ctx.lineWidth = 0.9
    ctx.stroke()
    lbl(ctx, '+', ax, ty + 0.3, { color: '#FFFFFF', fs: 5.2, weight: 800, align: 'center', font: MONO })
  })
  lbl(ctx, 'α 粒子（+2e）', -282, -94, { color: C_BLUE, fs: 6.8, weight: 700 })
  lbl(ctx, '偏转 ≈ 0（预测）', 76, 22, { color: C_BLUE, fs: 6.8, weight: 700, align: 'right' })

  /* 矛盾红框 */
  if (st.contraP > 0) {
    ctx.save()
    ctx.globalAlpha = st.contraP
    rr(ctx, -148, 5, 222, 29, 7)
    ctx.fillStyle = 'rgba(255,235,238,0.96)'
    ctx.fill()
    ctx.strokeStyle = C_RED
    ctx.lineWidth = 1.6
    ctx.setLineDash([5, 3])
    ctx.stroke()
    ctx.setLineDash([])
    lbl(ctx, '✗ 与实验事实矛盾：无法解释大角度散射', -37, 15.5, { color: C_RED, fs: 8.0, weight: 800, align: 'center' })
    lbl(ctx, '实验上少数 α 偏转 > 10°，极少数 > 90° 甚至被弹回', -37, 26.5, { color: '#8E2A2A', fs: 6.6, weight: 600, align: 'center' })
    ctx.restore()
  }

  /* 右侧：对比说明 */
  panelBox(ctx, 94, -104, 196, 152, { fill: '#FFFDF7', stroke: '#E6D9B8' })
  lbl(ctx, '枣糕模型预言 vs 实验事实', 104, -95, { color: C_PURPLE, fs: 7.6, weight: 800 })
  lbl(ctx, '实验事实', 104, -82, { color: C_BLUE, fs: 7.4, weight: 800 })
  lbl(ctx, '· 绝大多数 α 沿原方向直穿', 104, -73, { color: '#455A64', fs: 6.8, weight: 600 })
  lbl(ctx, '· 少数大角度偏转；极少数 > 90° 反弹', 104, -64.5, { color: '#455A64', fs: 6.8, weight: 600 })
  lbl(ctx, '枣糕模型预言', 104, -50, { color: C_ORANGE, fs: 7.4, weight: 800 })
  lbl(ctx, '· 正电荷均匀分布 → 内部电场很弱', 104, -41, { color: '#455A64', fs: 6.8, weight: 600 })
  lbl(ctx, '· α 质量大、能量高 → 应全部近似直穿，', 104, -32.5, { color: '#455A64', fs: 6.8, weight: 600 })
  lbl(ctx, '  偏转极小，不可能被弹回', 104, -24, { color: '#455A64', fs: 6.8, weight: 600 })
  /* 分隔线 */
  ctx.beginPath()
  ctx.moveTo(104, -15)
  ctx.lineTo(280, -15)
  ctx.strokeStyle = '#E6D9B8'
  ctx.lineWidth = 1
  ctx.stroke()
  lbl(ctx, '矛盾 ✗', 104, -4, { color: C_RED, fs: 7.6, weight: 800 })
  lbl(ctx, '大角度散射（约万分之一）无法用', 104, 6.5, { color: C_RED, fs: 6.8, weight: 700 })
  lbl(ctx, '枣糕模型解释 → 模型被否定', 104, 15, { color: C_RED, fs: 6.8, weight: 700 })
  lbl(ctx, '→ 正电荷必须集中在很小的区域', 104, 29, { color: C_PURPLE, fs: 6.8, weight: 800 })
  lbl(ctx, '  （引出核式结构模型）', 104, 38, { color: '#78909C', fs: 6.6, weight: 600 })

  threeCards(ctx, [
    { title: '实验事实', color: C_BLUE, t1: '绝大多数直穿；少数大角度偏转；极少数 > 90° 甚至被弹回', fs: 6.8 },
    { title: '枣糕模型预言', color: C_PURPLE, t1: '正电荷均匀分布 → 电场很弱 → 应几乎全部直线穿过、偏转极小', fs: 6.8 },
    { title: '结论：枣糕模型被否定 ✗', color: C_RED, t1: '无法解释少数 α 粒子的大角度散射 → 需要新的原子模型', fs: 6.8 },
  ])
  lbl(ctx, '汤姆孙枣糕模型：正电荷像“面团”一样均匀分布在整个原子内，电子像“枣子”一样镶嵌其中', 0, 131, { fs: 7.4, weight: 600, color: '#607D8B', align: 'center' })
}

/* ============================================================
 * 步骤 ③ 核式结构模型（库仑斥力双曲线轨迹）
 * ============================================================ */
const S3_NUC = { x: -104, y: -26 }
const S3_DV = 8 // 对心最近距离（示意像素）
const S3_B = [34, -20, 11, -6, 3, -1.2, 0.4] // 带符号的瞄准距离（px；正 = 核下方通过）

/** 斥力库仑散射双曲线：入射沿 +x、瞄准距离 |b|；返回相对原子核的 canvas 坐标点列（y 向下） */
function hyperbolaRel(b, Dv) {
  const ab = Math.abs(b)
  const sign = b >= 0 ? 1 : -1
  const e = Math.sqrt(1 + (2 * ab / Dv) ** 2)
  const phi0 = Math.acos(1 / e)
  const beta = Math.asin(1 / e)
  const rmin = (Dv / 2) * (1 + e)
  const p = rmin * (e - 1)
  const rot = -(Math.PI / 2 + beta)
  const cr = Math.cos(rot)
  const sr = Math.sin(rot)
  const pts = []
  const N = 70
  for (let i = 0; i <= N; i++) {
    const ph = -phi0 * 0.996 + (2 * phi0 * 0.996 * i) / N
    const r = p / (e * Math.cos(ph) - 1)
    if (!(r > 0)) continue
    const X = r * Math.cos(ph)
    const Y = r * Math.sin(ph)
    const x = X * cr - Y * sr
    const y = -(X * sr + Y * cr) * sign
    if (x >= -128 && x <= 114 && Math.abs(y) <= 62) pts.push([x, y])
  }
  return pts
}
const S3_PATHS = S3_B.map(b => {
  const rel = hyperbolaRel(b, S3_DV)
  return { b, rel, th: (2 * Math.atan(S3_DV / (2 * Math.abs(b))) * 180) / Math.PI }
})
function pathColor(th) {
  if (th >= 85) return C_ORANGE
  if (th >= 23) return '#1565C0'
  return '#64B5F6'
}

function drawStep2(ctx, st) {
  const TOP = -132
  card(ctx, -300, TOP, 600, 200)
  lbl(ctx, '正电荷与几乎全部质量集中在极小的原子核内：α 粒子离核远近不同，偏转差别极大', -289, TOP + 15, { fs: 8.8, weight: 800, color: '#37474F' })
  panelBox(ctx, -290, -104, 372, 152, { fill: '#F8FAFD', stroke: '#D7DEEA' })

  const nc = S3_NUC
  /* 原子（虚线大圆） */
  ctx.save()
  ctx.setLineDash([5, 4])
  ctx.beginPath()
  ctx.arc(nc.x, nc.y, 44, 0, Math.PI * 2)
  ctx.strokeStyle = 'rgba(120,144,156,0.8)'
  ctx.lineWidth = 1.3
  ctx.stroke()
  ctx.restore()
  lbl(ctx, '原子：半径约 10⁻¹⁰ m —— 内部几乎是空的', -284, -95, { color: '#607D8B', fs: 7.0, weight: 700 })

  /* 轨迹（随时间依次出现） */
  S3_PATHS.forEach((pa, i) => {
    const g = clamp01(st.grow - i)
    if (g <= 0) return
    const col = pathColor(pa.th)
    const n = Math.max(2, Math.ceil(pa.rel.length * g))
    ctx.save()
    ctx.beginPath()
    for (let k = 0; k < n; k++) {
      const px = nc.x + pa.rel[k][0]
      const py = nc.y + pa.rel[k][1]
      if (k === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.strokeStyle = col
    ctx.lineWidth = pa.th >= 85 ? 2.0 : 1.6
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.stroke()
    if (n >= 2) {
      const a = pa.rel[n - 2]
      const b2 = pa.rel[n - 1]
      const ang = Math.atan2(b2[1] - a[1], b2[0] - a[0])
      arrowHead(ctx, nc.x + b2[0], nc.y + b2[1], ang, 5.4, col)
    } else {
      ctx.beginPath()
      ctx.arc(nc.x + pa.rel[0][0], nc.y + pa.rel[0][1], 2.4, 0, Math.PI * 2)
      ctx.fillStyle = col
      ctx.fill()
    }
    ctx.restore()
  })

  /* α 粒子（随轨迹依次出现的小点，提示入射方向） */
  lbl(ctx, 'α 粒子束 →', -284, nc.y - 47 + 2, { color: C_BLUE, fs: 6.8, weight: 800 })

  /* 原子核 */
  const pulse = st.running ? 0.75 + 0.25 * Math.abs(Math.sin(st.time * 6)) : 1
  const ng = ctx.createRadialGradient(nc.x, nc.y, 0.5, nc.x, nc.y, 14)
  ng.addColorStop(0, `rgba(229,57,53,${(0.55 * pulse).toFixed(3)})`)
  ng.addColorStop(1, 'rgba(229,57,53,0)')
  ctx.beginPath()
  ctx.arc(nc.x, nc.y, 14, 0, Math.PI * 2)
  ctx.fillStyle = ng
  ctx.fill()
  ctx.beginPath()
  ctx.arc(nc.x, nc.y, 4.6, 0, Math.PI * 2)
  ctx.fillStyle = '#D32F2F'
  ctx.fill()
  ctx.strokeStyle = '#FFFFFF'
  ctx.lineWidth = 1
  ctx.stroke()
  chipTxt(ctx, '原子核（+Ze，几乎全部质量）', nc.x, 31, { fs: 7.2, color: C_RED, padX: 5 })

  /* 右侧说明 */
  panelBox(ctx, 94, -104, 196, 152, { fill: '#FFFDF7', stroke: '#E6D9B8' })
  lbl(ctx, '核式结构模型（卢瑟福，1911）', 104, -95, { color: C_PURPLE, fs: 7.6, weight: 800 })
  lbl(ctx, '· 原子核极小，集中全部正电荷 +Ze', 104, -82, { color: '#455A64', fs: 6.8, weight: 600 })
  lbl(ctx, '  和几乎全部质量（核 ~10⁻¹⁴–10⁻¹⁵ m）', 104, -73.5, { color: '#455A64', fs: 6.6, weight: 600 })
  lbl(ctx, '· 核外空间广阔，电子在核外运动', 104, -61, { color: '#455A64', fs: 6.8, weight: 600 })
  lbl(ctx, '· 绝大多数 α 离核很远：', 104, -46, { color: C_BLUE, fs: 6.9, weight: 800 })
  lbl(ctx, '  库仑斥力极弱 → 几乎沿原方向直穿', 104, -37.5, { color: '#455A64', fs: 6.7, weight: 600 })
  lbl(ctx, '· 少数 α 靠近原子核：', 104, -25, { color: '#0D47A1', fs: 6.9, weight: 800 })
  lbl(ctx, '  斥力很强 → 大角度偏转', 104, -16.5, { color: '#455A64', fs: 6.7, weight: 600 })
  lbl(ctx, '· 极少数 α 正对原子核：', 104, -4, { color: C_RED, fs: 6.9, weight: 800 })
  lbl(ctx, '  被原路弹回（偏转接近 180°）', 104, 4.5, { color: '#455A64', fs: 6.7, weight: 600 })
  /* 图例 */
  const leg = [
    ['#64B5F6', '远离核：小角度直穿（绝大多数）'],
    ['#1565C0', '靠近核：大角度偏转（少数）'],
    [C_ORANGE, '正对核：被原路弹回（极少数）'],
  ]
  leg.forEach(([col, txt2], i) => {
    const yy = 19 + i * 9.5
    ctx.beginPath()
    ctx.moveTo(104, yy)
    ctx.lineTo(120, yy)
    ctx.strokeStyle = col
    ctx.lineWidth = 2
    ctx.stroke()
    lbl(ctx, txt2, 124, yy, { color: '#546E7A', fs: 6.4, weight: 600 })
  })

  threeCards(ctx, [
    { title: '原子核很小，集中几乎全部质量', color: C_RED, t1: '全部正电荷 +Ze 和几乎全部质量在核内（~10⁻¹⁴–10⁻¹⁵ m）', fs: 6.6 },
    { title: '原子内部几乎是空的', color: C_BLUE, t1: '原子半径 ~10⁻¹⁰ m，比核半径大约 1 万倍', fs: 6.8 },
    { title: '大角度散射 = 近核强库仑斥力', color: C_ORANGE, t1: 'α 越靠近核，偏转越大；正对核则被原路弹回', fs: 6.8 },
  ])
  lbl(ctx, '轨迹按 α 粒子受金原子核库仑斥力的双曲线计算：瞄准距离 b 越大偏转越小；b ≈ 0（正对核）时被弹回', 0, 131, { fs: 7.4, weight: 600, color: '#607D8B', align: 'center' })
}

/* ============================================================
 * 步骤 ④ 定量检验 N ∝ 1/sin⁴(θ/2) 与核大小估算
 * ============================================================ */
const S4_PTS = [15, 30, 45, 60, 90, 135].map(th => ({ th, n: countRate(th) }))

const S4_RIGHT = [
  { t: '定量检验：N·sin⁴(θ/2) ≈ 常数？', c: C_PURPLE, fs: 7.6, w: 800, dy: 0 },
  { t: '· 6 个角度：N·sin⁴(θ/2) 恒为 6.92', c: '#455A64', fs: 6.8, w: 600, dy: 13 },
  { t: '  → N ∝ 1/sin⁴(θ/2)，与散射公式一致', c: C_BLUE, fs: 6.8, w: 700, dy: 22 },
  { t: '估算原子核大小（E_k = 5 MeV）', c: C_ORANGE, fs: 7.6, w: 800, dy: 37 },
  { t: '· 对心最近距离：', c: '#455A64', fs: 6.8, w: 600, dy: 50 },
  { t: '  D = 2kZe²/E_k ≈ 45.5 fm', c: '#455A64', fs: 6.8, w: 600, dy: 59 },
  { t: '  = 4.55×10⁻¹⁴ m', c: '#455A64', fs: 6.8, w: 600, dy: 68 },
  { t: '· 金原子半径 r ≈ 1.44×10⁻¹⁰ m', c: '#455A64', fs: 6.8, w: 600, dy: 81 },
  { t: `  r / D ≈ ${ATOM_RATIO}（相差三千多倍）`, c: C_TEAL, fs: 6.7, w: 700, dy: 90 },
  { t: '· 原子核半径 ~10⁻¹⁴–10⁻¹⁵ m：', c: C_RED, fs: 6.8, w: 800, dy: 103 },
  { t: '  原子内部几乎全是“空”的', c: C_RED, fs: 6.8, w: 800, dy: 112 },
]

function drawStep3(ctx, st) {
  const TOP = -132
  card(ctx, -300, TOP, 600, 200)
  lbl(ctx, '用 N ∝ 1/sin⁴(θ/2) 检验理论与实验；由对心最近距离 D 估算原子核的大小', -289, TOP + 15, { fs: 8.8, weight: 800, color: '#37474F' })
  panelBox(ctx, -290, -104, 372, 152, { fill: '#F7FBFD', stroke: '#D7E3EC' })
  lbl(ctx, '实测 N–θ 数据（纵轴对数）与理论曲线', -282, -95, { color: C_BLUE, fs: 7.4, weight: 800 })

  const px0 = -252
  const px1 = 74
  const py0 = -84
  const py1 = 30
  const X = th => px0 + ((th - 10) / 140) * (px1 - px0)
  const Y = n => py1 - (Math.log10(Math.max(1e-3, n)) / 5.3) * (py1 - py0)
  const sup = ['', '', '²', '³', '⁴', '⁵']
  /* 网格 + 纵轴刻度 */
  for (let k = 1; k <= 5; k++) {
    const yy = Y(Math.pow(10, k))
    ctx.beginPath()
    ctx.moveTo(px0, yy)
    ctx.lineTo(px1, yy)
    ctx.strokeStyle = 'rgba(144,164,174,0.22)'
    ctx.lineWidth = 1
    ctx.stroke()
    lbl(ctx, `10${sup[k]}`, px0 - 4, yy, { color: '#78909C', fs: 5.8, weight: 700, align: 'right', font: MONO })
  }
  /* 坐标轴 */
  ctx.beginPath()
  ctx.moveTo(px0, py0 - 2)
  ctx.lineTo(px0, py1)
  ctx.lineTo(px1 + 2, py1)
  ctx.strokeStyle = '#78909C'
  ctx.lineWidth = 1.3
  ctx.stroke()
  lbl(ctx, 'N / 次', px0 - 4, py0 - 4, { color: '#546E7A', fs: 6.2, weight: 800, align: 'right' })
  for (const th of [15, 30, 60, 90, 120, 150]) {
    const xx = X(th)
    ctx.beginPath()
    ctx.moveTo(xx, py1)
    ctx.lineTo(xx, py1 + 3.5)
    ctx.strokeStyle = '#78909C'
    ctx.lineWidth = 1.1
    ctx.stroke()
    lbl(ctx, `${th}°`, xx, py1 + 10, { color: '#78909C', fs: 6.2, weight: 700, align: 'center', font: MONO })
  }
  lbl(ctx, 'θ / (°)', px1 + 2, py1 + 20, { color: '#90A4AE', fs: 6.4, weight: 600, align: 'right' })

  /* 理论曲线（部分绘出） */
  if (st.curveP > 0) {
    ctx.save()
    ctx.beginPath()
    const thEnd = 10 + 140 * st.curveP
    let first = true
    for (let th = 10; th <= thEnd; th += 1.5) {
      const xx = X(th)
      const yy = Y(countRate(th))
      if (first) {
        ctx.moveTo(xx, yy)
        first = false
      } else ctx.lineTo(xx, yy)
    }
    ctx.strokeStyle = C_ORANGE
    ctx.lineWidth = 2.2
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.stroke()
    ctx.restore()
  }
  /* 实测点 */
  S4_PTS.forEach((p, i) => {
    if (i >= st.revealed) return
    if (i === st.revealed - 1 && st.running && st.curveP === 0 && st.time > 0.5 + i * 0.42 + 0.15) {
      ctx.beginPath()
      ctx.arc(X(p.th), Y(p.n), 7, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(251,140,0,0.2)'
      ctx.fill()
    }
    ctx.beginPath()
    ctx.arc(X(p.th), Y(p.n), 3.5, 0, Math.PI * 2)
    ctx.fillStyle = C_BLUE
    ctx.fill()
    ctx.strokeStyle = '#FFFFFF'
    ctx.lineWidth = 1.2
    ctx.stroke()
  })
  /* 图例 */
  ctx.beginPath()
  ctx.moveTo(px0 + 8, py1 - 19)
  ctx.lineTo(px0 + 24, py1 - 19)
  ctx.strokeStyle = C_ORANGE
  ctx.lineWidth = 2.2
  ctx.lineCap = 'round'
  ctx.stroke()
  lbl(ctx, '理论 N ∝ 1/sin⁴(θ/2)', px0 + 28, py1 - 19, { color: '#8A5A00', fs: 6.4, weight: 700 })
  ctx.beginPath()
  ctx.arc(px0 + 11, py1 - 8, 3.2, 0, Math.PI * 2)
  ctx.fillStyle = C_BLUE
  ctx.fill()
  lbl(ctx, '实测 N（6 个角度）', px0 + 28, py1 - 8, { color: '#1565C0', fs: 6.4, weight: 700 })

  /* 右侧：检验与估算 */
  panelBox(ctx, 94, -104, 196, 152, { fill: '#FFFDF7', stroke: '#E6D9B8' })
  if (st.bP <= 0) {
    lbl(ctx, '逐点测出 N(θ) → 检验 N·sin⁴(θ/2)', 104, -95, { color: C_PURPLE, fs: 7.2, weight: 800 })
    lbl(ctx, '· 若 N ∝ 1/sin⁴(θ/2)，则 N·sin⁴(θ/2) 应为常数；', 104, -78, { color: '#546E7A', fs: 6.8, weight: 600 })
    lbl(ctx, '  理论常数 = 120000×sin⁴5° ≈ 6.92', 104, -69, { color: '#546E7A', fs: 6.8, weight: 600 })
    lbl(ctx, '· 再由 D = 2kZe²/E_k 估算原子核大小', 104, -54, { color: '#546E7A', fs: 6.8, weight: 600 })
    if (st.revealed > 0) {
      const p = S4_PTS[st.revealed - 1]
      chipTxt(ctx, `θ = ${p.th}°  N ≈ ${p.n >= 100 ? Math.round(p.n) : p.n.toFixed(1)}`, 192, -20, { fs: 7.4, color: C_BLUE })
      chipTxt(ctx, `N·sin⁴(θ/2) = ${sin4Const(p.th, p.n).toFixed(2)}`, 192, -4, { fs: 7.4, color: C_ORANGE })
    }
  } else {
    const k = Math.min(S4_RIGHT.length, Math.max(1, Math.ceil(st.bP * S4_RIGHT.length)))
    for (let i = 0; i < k; i++) {
      const r = S4_RIGHT[i]
      lbl(ctx, r.t, 104, -96 + r.dy, { color: r.c, fs: r.fs, weight: r.w })
    }
  }

  threeCards(ctx, [
    { title: 'N(θ) ∝ 1/sin⁴(θ/2)', color: C_BLUE, t1: '6 组实测 N·sin⁴(θ/2) = 6.92 为常数，验证卢瑟福公式', fs: 7.0 },
    { title: 'dσ/dΩ ∝ 1/sin⁴(θ/2)', color: C_PURPLE, t1: '散射角越小计数率越大：角分布强烈依赖 θ', fs: 7.0 },
    { title: `D = 2kZe²/E_k ≈ ${D_FM.toFixed(1)} fm`, color: C_ORANGE, t1: '≪ 金原子半径 1.44×10⁻¹⁰ m（差 ~3200 倍）→ 核 ~10⁻¹⁴ m', fs: 6.5 },
  ])
  lbl(ctx, '由散射数据 → 1/sin⁴(θ/2) 规律 → 库仑散射公式 → 估算原子核大小：只有原子半径的万分之一左右，原子内部几乎是空的', 0, 131, { fs: 7.4, weight: 600, color: '#607D8B', align: 'center' })
}

/* ============================================================
 * 场景总绘制
 * ============================================================ */
function drawScene(ctx, R, st, step, s, clock) {
  const W = R.W
  const H = R.H
  ctx.fillStyle = '#F8FAFC'
  ctx.fillRect(-W / 2, -H / 2, W, H)
  const sky = ctx.createLinearGradient(0, -190, 0, 120)
  sky.addColorStop(0, '#F1ECFB')
  sky.addColorStop(1, '#F9FCFE')
  ctx.fillStyle = sky
  ctx.fillRect(-310, -190, 620, 310)

  lbl(ctx, '卢瑟福 α 粒子散射实验 · 实验演示', -300, -177, { color: INK, fs: 15, weight: 800 })
  tag(ctx, -300, -166, STEPS[step].name, { bg: '#F3E5F5', stroke: '#CE93D8', color: '#6A1B9A', fs: 10.5, h: 21 })

  if (step === 0) drawStep0(ctx, st, s, clock)
  else if (step === 1) drawStep1(ctx, st)
  else if (step === 2) drawStep2(ctx, st)
  else drawStep3(ctx, st)

  /* 底部总结胶囊（长句自动缩字号） */
  const sum = summaryText(step, st)
  ctx.save()
  ctx.font = `700 10.5px ${FONT}`
  const rawW = ctx.measureText(sum).width
  const sumFs = rawW + 30 > 586 ? Math.max(6.8, (10.5 * (586 - 30)) / rawW) : 10.5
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
export default function RutherfordScene() {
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
  const S = useRef({ tab: initialTab, step: 0, t: 0, run: false, parts: [], hits: 0, flashT: -9, spawnAcc: 0, clock: 0 })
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
    const loop = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      const s = S.current
      s.clock = (s.clock || 0) + dt
      if (s.run) {
        s.t += dt
        const dur = DUR[s.step] || 0
        if (s.t >= dur) s.t = dur
      }
      const st = demoState(s.step, s.t, s.run)
      if (s.step === 0 && st.running) stepStep0Vis(st, s, dt, s.clock)
      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.restore()
      ctx.save()
      ctx.translate(R.W / 2, R.H / 2)
      drawScene(ctx, R, st, s.step, s, s.clock)
      ctx.restore()

      const phase = st.done ? 'd' : st.running ? 'r' : 'i'
      const key = `${s.step}|${phase}|${st.revealed || 0}|${Math.round((st.grow || 0) * 10)}|${Math.round((st.curveP || 0) * 10)}|${Math.round((st.bP || 0) * 10)}|${Math.round((st.contraP || 0) * 10)}`
      if (key !== lastKey.current) {
        lastKey.current = key
        bump()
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
    s.parts = []
    s.hits = 0
    s.flashT = -9
    s.spawnAcc = 0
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
      if (cur.step === 0) {
        cur.parts = []
        cur.hits = 0
        cur.flashT = -9
        cur.spawnAcc = 0
      }
    }
    bump()
  }

  const PRIMARY_IDLE = [
    '▶ 演示：α 粒子束轰击金箔 → 看 30° 荧光屏的闪光',
    '▶ 演示：枣糕模型的预言（几乎全部直穿）',
    '▶ 演示：不同瞄准距离的 7 条散射轨迹',
    '▶ 演示：测 6 个角度 N → 验证 1/sin⁴(θ/2) → 估算核大小',
  ]
  const PRIMARY_RUN = [
    '正在演示：α 粒子束 → 金箔 → 直穿 / 偏转 / 闪光…',
    '正在演示：枣糕模型预言几乎全部直穿…',
    '正在演示：按库仑斥力双曲线画出 7 条轨迹…',
    '正在演示：逐点测 N → 画出 1/sin⁴ 曲线 → 估算 D…',
  ]
  const primaryLabel = !s.run ? PRIMARY_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]

  const liveItems = step === 0
    ? [
      ['α 粒子', compact ? '+2e·5MeV' : '氦核 +2e，5 MeV', C_BLUE],
      [compact ? '偏转 >10°' : '偏转 > 10° 比例', compact ? (F10 * 100).toFixed(2) + '%' : `仅约 ${(F10 * 100).toFixed(2)}%`, C_ORANGE],
      [compact ? '>90°' : '偏转 > 90° 比例', compact ? (F90 * 1e5).toFixed(1) + 'e-5' : `${(F90 * 1e5).toFixed(1)}×10⁻⁵（≈1/10000）`, C_RED],
    ]
    : step === 1
      ? [
        ['枣糕模型', '正电荷均匀分布', C_PURPLE],
        ['预言偏转', compact ? '≈ 0（直穿）' : '≈ 0（几乎全部直穿）', C_BLUE],
        ['实验事实', compact ? '大角度 ✗' : '大角度散射 → 矛盾 ✗', C_RED],
      ]
      : step === 2
        ? [
          [compact ? '核半径' : '原子核半径', compact ? '~10⁻¹⁴ m' : '~10⁻¹⁴–10⁻¹⁵ m', C_RED],
          [compact ? '原子半径' : '原子半径', compact ? '1.4×10⁻¹⁰ m' : '≈ 1.44×10⁻¹⁰ m', C_BLUE],
          [compact ? '核内' : '原子核内容', compact ? '正电荷+质量' : '全部正电荷 +Ze 与几乎全部质量', C_ORANGE],
        ]
        : [
          ['N·sin⁴(θ/2)', compact ? '≈ 6.92' : `≈ ${SIN4_CONST.toFixed(2)}（常数）`, C_BLUE],
          [compact ? '最近距离 D' : '对心最近距离 D', `≈ ${D_FM.toFixed(1)} fm`, C_ORANGE],
          [compact ? 'r / D' : '原子半径 / D', `≈ ${ATOM_RATIO}`, C_TEAL],
        ]

  const footNote = 'k = 9.0×10⁹ N·m²/C² · e = 1.6×10⁻¹⁹ C · 1 MeV = 1.6×10⁻¹³ J · α：+2e，金核：Z = 79'
  const title = '卢瑟福α粒子散射实验'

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
        <NbRutherfordLab key={labKey} />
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
                <div style={styles.panelTitle}>⚛️ 卢瑟福α粒子散射实验</div>
                <div style={styles.panelSub}>枣糕模型 · 核式结构 · 1/sin⁴(θ/2) · 核大小估算</div>
              </div>
              <span style={styles.badge}>高二提高</span>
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
                  <b style={{ color, ...(compact ? { fontSize: 10, whiteSpace: 'nowrap' } : null) }}>{v}</b>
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