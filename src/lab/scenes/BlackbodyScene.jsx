/**
 * BlackbodyScene.jsx — 「黑体辐射光谱」Tab1 实验演示（四步墨线动画）+ Tab2 壳（NbBlackbodyLab）
 *
 * 四步：
 *   ① 光谱随温度变化：T 从 1000 K 升到 8000 K，峰值归一曲线整体变尖，峰值 λ_m 从 2898 nm 左移到 362 nm，颜色暗红→橙黄→白→蓝白；
 *   ② 维恩位移定律：3000 / 4500 / 6000 / 7500 K 四条峰值归一曲线（各峰等高），λ_m = 966 / 644 / 483 / 386 nm，λ_m·T 恒为 2.898×10⁶ nm·K；
 *   ③ 斯特藩–玻尔兹曼定律：M = σT⁴，2000 / 4000 / 5800 / 8000 K 的相对总功率 0.014 / 0.226 / 1.00 / 3.62，温度翻倍功率 ×16；
 *   ④ 紫外灾难与普朗克量子：T = 5000 K 下 普朗克公式（全波段 ✓）vs 维恩公式（短波 ✓ 长波偏低）vs 瑞利–金斯公式（长波 ✓ 短波 → ∞ 紫外灾难）。
 *
 * 画布设计坐标 620×380（原点居中），与 BohrScene / RadioactiveDecayScene 版式一致：
 *   标题 (−300,−177)，步骤胶囊 (−300,−166)，主内容 −132..64，底部三卡 y=76..116，总结胶囊 y=172。
 *   本场景没有“听”的维度，故无音效模块。
 */
import { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import { useCompactUI } from '../utils/compactUI'
import NbBlackbodyLab from './NbBlackbodyLab'
import { chip } from './brownianRig'
import {
  T_MIN,
  T_MAX,
  VIS_MIN,
  VIS_MAX,
  blackbodyRGB,
  rgbStr,
  spectralRGB,
  colorLabel,
  wienPeakNm,
  planckRel,
  rayleighJeansRel,
  wienDistributionRel,
  relativePower,
  fmtPower,
} from './blackbodyModel'

const DESIGN_W = 620
const DESIGN_H = 380
const FONT = '"Microsoft YaHei", "PingFang SC", sans-serif'

const INK = '#37474F'
const C_RED = '#C62828'
const C_BLUE = '#1565C0'
const C_TEAL = '#00838F'
const C_ORANGE = '#E65100'
const C_PURPLE = '#6A1B9A'

const DUR = [8.0, 7.4, 7.4, 8.4]
const clamp01 = v => Math.max(0, Math.min(1, v))

const STEPS = [
  { short: '① 光谱', name: '① 黑体辐射光谱：温度越高，整条曲线越高、峰值向短波移动' },
  { short: '② 维恩', name: '② 维恩位移定律：λ_m·T = 2.898×10⁶ nm·K，温度越高峰值波长越短' },
  { short: '③ T⁴', name: '③ 斯特藩–玻尔兹曼定律：M = σT⁴，温度翻倍总辐射功率变为 16 倍' },
  { short: '④ 普朗克', name: '④ 紫外灾难与普朗克量子：经典公式短波发散，普朗克公式全波段符合实验' },
]

const LESSON = {
  purpose: '通过观察理想黑体在不同温度下的辐射光谱，认识黑体辐射的两条基本规律 —— 维恩位移定律（温度越高峰值波长越短）和斯特藩–玻尔兹曼定律（总辐射功率与热力学温度的四次方成正比）；了解经典物理在解释短波辐射时的“紫外灾难”，知道普朗克能量量子化假设 E = hν 如何使理论与实验在全波段吻合。',
  principle: '黑体是能完全吸收射到它上面的各种波长电磁辐射的理想物体，带小孔的空腔可近似看作黑体。它辐射的电磁波谱只由温度 T 决定：单色辐出度按普朗克公式 M_λ(λ,T) = 2πhc² / [λ⁵(e^{hc/(λkT)} − 1)] 分布（h = 6.626×10⁻³⁴ J·s，k = 1.381×10⁻²³ J/K）。由此得到：① 维恩位移定律 —— 光谱峰值波长与热力学温度成反比：λ_m·T = b = 2.898×10⁻³ m·K = 2.898×10⁶ nm·K；温度升高，峰值向短波方向移动（左移），辐射颜色由暗红、橙黄渐变为白、蓝白。② 斯特藩–玻尔兹曼定律 —— 单位面积的总辐射功率（总辐出度）M = σT⁴（σ = 5.670×10⁻⁸ W/(m²·K⁴)），温度变为 2 倍时总辐射功率变为 2⁴ = 16 倍。19 世纪末，经典电磁理论给出的瑞利–金斯公式 M_λ = 2πckT/λ⁴ 只在长波（红外）与实验符合，短波（紫外）端趋于无穷大（“紫外灾难”）；维恩公式在短波符合、长波偏低。1900 年普朗克提出能量量子化假设（谐振子能量只能取 E = nhν 的整数倍，h = 6.626×10⁻³⁴ J·s），得到普朗克公式，与实验在全波段一致，成为量子论的起点。',
  apparatus: '演示动画：黑体发光体（颜色随温度变化）、M_λ–λ 光谱曲线（峰值归一、可见光色带 380–780 nm）、维恩位移对比表、M/M☉–T 对比条、普朗克/维恩/瑞利–金斯公式对比图。实验用（见「自己动手」）：黑体辐射源（电加热小孔空腔炉）、分光三棱镜、光谱屏（带光强传感器）、数据采集仪（温控电源）。',
}

const HANDS_ON = {
  goal: '装配「黑体辐射实验台」：把黑体辐射源、分光三棱镜、光谱屏、数据采集仪依次连好，先拖温度滑块观察光谱曲线、峰值波长、辐射颜色随温度的变化；再点「▶ 开始升温测量」让黑体从 1000 K 升到 8000 K，记录 2000 / 4000 / 6000 / 8000 K 四组数据，验证维恩位移定律 λ_m·T = 2.898×10⁶ nm·K 和 M = σT⁴。',
  apparatus: '① 黑体辐射源（电加热小孔空腔炉：炉体 + 准直出射管 + 小孔，小孔颜色随温度变化）；② 分光三棱镜（玻璃三棱镜 + 立柱，把复色光按波长展开）；③ 光谱屏（带光强传感器：竖直白屏上的彩色光谱带，亮度表示该波长光的相对强度）；④ 数据采集仪（温控电源：显示 T、λ_m、M/M☉，旋钮随温度转动，色块显示辐射颜色）。',
  steps: [
    '按顺序装配 4 件器材：① 黑体辐射源 → ② 分光三棱镜 → ③ 光谱屏 → ④ 数据采集仪（点右侧橙色「▶」按钮，或直接点画布上亮着的虚线框）。',
    '装好后默认 T = 5800 K（太阳表面温度）：看画布上方光谱曲线 —— 峰值 λ_m ≈ 500 nm 落在可见光（绿黄）附近，小孔发暖白光；右侧读数给出 T、λ_m、相对总功率 M/M☉（相对 5800 K）以及恒定的 λ_m·T = 2.898×10⁶ nm·K。',
    '拖「温度 T」滑块或点预设温度（1000 / 3000 / 5800 / 8000 K）：看曲线怎样变化 —— 温度越高峰越尖、越向左移；看小孔颜色由暗红 → 橙黄 → 白 → 蓝白；看光谱屏上彩带哪端更亮（低温时红光端只有暗红、高温时蓝紫端变亮）。',
    '点「▶ 开始升温测量」：黑体从 1000 K 连续升到 8000 K（慢动示意 10.5 s），每升到 2000 / 4000 / 6000 / 8000 K 自动记录一组 λ_m、λ_m·T、M/M☉。中途可点「■ 暂停升温」停住观察，再点「▶ 继续升温」；「↺ 回到起点」回到 1000 K 重来。',
    '对比实测记录表：λ_m 从 1449 nm 减到 362 nm，λ_m·T 始终是 2.898（×10⁶ nm·K）→ 维恩位移定律；相对总功率 0.014 → 0.226 → 1.15 → 3.62，温度每翻一倍功率变 16 倍 → M = σT⁴。',
  ],
  note: '实验台为写实示意画法（侧视，按 1 px ≈ 1.8 mm：黑体炉约 19×17 cm、光谱屏高约 26 cm；三棱镜为了看清色散画大了一些）。温度 1000–8000 K 是理想黑体模型设定（太阳表面约 5800 K；真实固体难达到 5800 K 以上，钨丝熔点约 3695 K），升温 10.5 s 为慢动示意。光谱屏彩带亮度 ∝ 该波长相对谱强度 M_λ/M_λm（低温时可见光几乎不发光，屏上基本是白的；高温时蓝紫端明显变亮）；三棱镜色散角度为示意（紫偏折最大、红最小）。横轴 0–3000 nm、纵轴“峰值归一 = 1”是相对强度；总辐射功率由 M = σT⁴ 单独给出，二者不要混淆。',
}

const STEP_GUIDE = [
  [
    '点击「▶ 演示」：左卡的黑体（小孔空腔）从 1000 K 逐渐升温到 8000 K；下方色条上的指针向右移动，球形发光体颜色由暗红 → 橙黄 → 白 → 蓝白。',
    '盯住右卡光谱曲线（纵轴为相对强度，当前温度峰值归一为 1）：温度升高时曲线越来越尖、越来越窄，峰值 λ_m 从 2898 nm（红外）一路向左滑到 362 nm（紫外）。',
    '看峰值虚线旁的标签：λ_m = 2898 nm（1000 K 红外）→ 966 nm（3000 K 红外）→ 500 nm（5800 K 可见）→ 362 nm（8000 K 紫外）。',
    '注意：这张图每条曲线自己归一为 1，显示的是“形状”；温度升高时真实辐射强度是整体抬高的（见三步③ M = σT⁴）。',
  ],
  [
    '点击「▶ 演示」：右卡依次画出 3000 K（红）、4500 K（橙）、6000 K（琥珀）、7500 K（蓝）四条光谱，每条都把自己峰值归一为 1，所以四个峰一样高 —— 方便对比峰的位置。',
    '左卡表格同步出现每一条曲线的数据：3000 K → 966 nm；4500 K → 644 nm；6000 K → 483 nm；7500 K → 386 nm。',
    '对比温度与峰值波长：3000 K → 6000 K 温度变为 2 倍，λ_m 由 966 nm 减为 483 nm（变为一半）—— 任意温度都满足 λ_m ∝ 1/T。',
    '算一算最后一列：四组 λ_m·T 都等于 2.898 —— λ_m·T = 2.898×10⁶ nm·K（维恩位移定律），常数 b = 2.898×10⁻³ m·K。',
  ],
  [
    '点击「▶ 演示」：左卡依次出现 2000 / 4000 / 5800（太阳）/ 8000 K 四根条，条长表示相对总辐射功率 M/M☉（以 5800 K 为 1）。',
    '读数：2000 K → 0.014；4000 K → 0.226；5800 K → 1.00；8000 K → 3.62。2000 K 与 4000 K 的条看起来都很短，但数值正好差 16 倍。',
    '右卡两对对比：2000 K → 4000 K（T 变 2 倍）M 由 0.014 → 0.226（×16）；4000 K → 8000 K（T 再变 2 倍）M 由 0.226 → 3.62（又 ×16）—— 共 ×256 = 2⁸。',
    '公式 M = σT⁴：σ = 5.67×10⁻⁸ W/(m²·K⁴)。5800 K 时 M = σT⁴ ≈ 6.42×10⁷ W/m²，即太阳表面每平方米每秒辐射 6.42×10⁷ J 能量。',
  ],
  [
    '点击「▶ 演示」：在 T = 5000 K 下，大卡里依次画出三条曲线 —— 紫色实线普朗克公式、青色虚线维恩公式、红色点划线瑞利–金斯公式（经典）。纵轴是以普朗克峰值为 1 的相对强度。',
    '普朗克曲线（紫）与实验完全一致，峰值在 λ_m ≈ 580 nm。维恩公式（青虚线）在短波（左侧蓝紫端）与普朗克几乎重合，但长波（右侧红端）明显偏低。',
    '瑞利–金斯公式（红点划线）在长波（右侧）与普朗克吻合，可越往短波越大，冲出图顶、趋于无穷大 —— 这就是“紫外灾难”：经典理论预言短波强度 → ∞ 总能量也 → ∞，与实验矛盾！',
    '普朗克 1900 年提出能量量子化：谐振子只能一份一份地吸收或辐射能量 E = hν（h = 6.626×10⁻³⁴ J·s），短波高频“这一份”太大、极难激发，公式自然在高频端下降 —— 全波段符合实验，量子论由此诞生。',
  ],
]

const STEP_NOTES = [
  [
    '黑体是理想模型：能完全吸收各种波长的入射电磁波；带小孔的空腔可近似看作黑体（光射入小孔后在腔内多次反射几乎全被吸收，小孔射出的热辐射近似空腔壁的热辐射）。',
    '演示中 T = 1000–8000 K 为理想黑体模型设定：太阳表面约 5800 K；钨丝熔点约 3695 K，火焰约 1000–2000 K，所以日常物体达不到 5800 K 以上。',
    '纵轴是“相对强度（峰值归一为 1）”，只用来比较曲线形状和峰值位置；真实强度随温度整体升高，总功率要用 M = σT⁴ 算（5800 K 时约 6.42×10⁷ W/m²）。',
    '“温度越高，峰值越靠短波”不是指辐射颜色全部变成蓝紫 —— 太阳（5800 K）发出的是包括红橙黄绿青蓝紫的白光，峰值在绿黄附近。',
  ],
  [
    '维恩位移定律：λ_m·T = b = 2.898×10⁻³ m·K = 2.898×10⁶ nm·K；这里 λ_m 是单色辐出度最大值对应的波长，T 必须用热力学温度（K），不能带 ℃ 直接代。',
    '常见数值：3000 K → 966 nm（红外）；5800 K → 500 nm（可见光）；8000 K → 362 nm（紫外）；人眼只对 380–780 nm 的可见光敏感，所以 1000 K 左右的黑体只在暗红处有一点点可见光。',
    '“峰值向短波（左）移动”叫蓝移效应；反过来红外测温、红外热像仪正是利用“温度越低 λ_m 越长、越偏红外”。',
    '读图注意：每条曲线各自归一（峰都等高），图上不能直接读出“高温曲线整体更高”—— 总功率增长看三条（M = σT⁴）或真实未归一的光谱。',
  ],
  [
    '斯特藩–玻尔兹曼定律：M = σT⁴，M 是单位面积总辐出度（W/m²），σ = 5.670×10⁻⁸ W/(m²·K⁴)，T 为热力学温度。',
    '“TM 翻倍 → 功率 16 倍”来自 2⁴ = 16：2000→4000 K 是 16 倍，4000→8000 K 又是 16 倍（合计 256 倍）；温度变 3 倍是 81 倍。',
    '演示中的 M/M☉ 是“相对 5800 K 的总辐出度”，不是相对太阳整个球面的总功率 —— 比较的是每平方米表面的辐射功率。',
    '不要把“λ_m 左移”和“M 按 T⁴ 增长”混为一谈：前者是峰值位置（维恩位移定律），后者是曲线下方面积/整体高度（M = σT⁴），两者描述同一组光谱的两个不同特征。',
  ],
  [
    '瑞利–金斯公式 M_λ = 2πckT/λ⁴ 来自经典电磁理论 + 能量均分定理，只与 T 有关、不依赖 h。长波（λ 大）与实验符合，短波（λ → 0）时 M_λ → ∞，属于经典物理的理论困难，不是实验误差。',
    '维恩公式 M_λ = 2πhc²/λ⁵ · e^{−hc/(λkT)} 在短波一端与实验符合，但长波端偏低，只是在实验基础上半经验凑出的公式，并不是从基本原理导出的。',
    '普朗克能量量子化假设：微观谐振子的能量只能取 E = nhν（n = 1,2,3,…），最小能量份 hν 叫能量子；h = 6.626×10⁻³⁴ J·s 是普朗克常量，ν 是电磁波频率。',
    '普朗克公式 M_λ = 2πhc² / [λ⁵(e^{hc/(λkT)} − 1)] 在长波极限下退化为瑞利–金斯公式、短波极限下接近维恩公式，全波段与实验一致；1900 年常被称为量子物理的诞生年。',
  ],
]

const CONCLUSION = [
  '黑体辐射光谱只由温度决定：温度从 1000 K 升到 8000 K，光谱曲线越来越尖（相对形状变窄），峰值波长 λ_m 由 2898 nm 一路移到 362 nm —— 峰值不断向短波（左）方向移动；同时黑体发光由暗红、橙黄变为白、蓝白。',
  '维恩位移定律：黑体辐射峰值波长 λ_m 与热力学温度 T 成反比，λ_m·T = 2.898×10⁻³ m·K = 2.898×10⁶ nm·K（常数 b = 2.898×10⁻³ m·K）。3000/4500/6000/7500 K 对应 966/644/483/386 nm，温度越高峰值波长越短（越偏蓝紫、紫外）；红外热像、红外测温就利用这一点。',
  '斯特藩–玻尔兹曼定律：黑体单位面积的总辐射功率 M = σT⁴（σ = 5.670×10⁻⁸ W/(m²·K⁴)）。温度变为 2 倍，总辐射功率变为 2⁴ = 16 倍：2000→4000 K 相对功率 0.014→0.226（×16），4000→8000 K 0.226→3.62（×16），共 256 倍；5800 K（太阳表面）M ≈ 6.42×10⁷ W/m²。',
  '经典物理的“紫外灾难”：瑞利–金斯公式在长波符合实验，但短波（λ→0）强度趋于无穷大、总能量无穷大，与实验矛盾；维恩公式短波符合、长波偏低。普朗克提出能量量子化假设 E = nhν（h = 6.626×10⁻³⁴ J·s），用普朗克公式取代经典能量连续观念，全波段与实验一致，成为量子论的起点。',
]

/* ============================================================
 * 演示状态（纯函数）
 * ============================================================ */
const STEP1_TH = [0.3, 1.5, 2.7, 3.9] // 步骤②四条曲线出现时刻
const STEP1_REVEAL = 1.0 // 每条曲线画出的用时
const T_LIST1 = [3000, 4500, 6000, 7500]
const COL1 = ['#C62828', '#EF6C00', '#D99700', '#1565C0']
const STEP2_TH = [0.3, 1.5, 2.9, 4.5] // 步骤③四根条出现时刻
const STEP2_GROW = 0.9
const T_LIST2 = [2000, 4000, 5800, 8000]
const COL2 = ['#78909C', '#FB8C00', '#E53935', '#1E88E5']

const T3 = 5000 // 步骤④对比温度
const Y_MAX3 = 1.6 // 步骤④纵轴上限（相对普朗克峰值）
const LAM_X1 = 1600 // 步骤④横轴上限 nm
const RJ_EXIT = (() => {
  for (let lam = LAM_X1; lam >= 100; lam -= 2) {
    if (rayleighJeansRel(lam, T3) >= Y_MAX3) return lam
  }
  return 100
})()
const LM3 = wienPeakNm(T3)

function demoState(step, t, run) {
  const dur = DUR[step] || 0
  const tt = Math.min(t, dur)
  const done = dur > 0 && t >= dur
  const st = { step, time: tt, running: run && !done, done }
  if (step === 0) {
    st.T = T_MIN + ((T_MAX - T_MIN) * tt) / DUR[0]
  } else if (step === 1) {
    st.shown = STEP1_TH.map(th => clamp01((tt - th) / STEP1_REVEAL))
    st.count = st.shown.filter(v => v > 0).length
    st.all = st.shown.every(v => v >= 1)
  } else if (step === 2) {
    st.bars = STEP2_TH.map(th => clamp01((tt - th) / STEP2_GROW))
    st.count = st.bars.filter(v => v > 0).length
    st.all = st.bars.every(v => v >= 1)
  } else {
    st.pPlanck = clamp01((tt - 0.3) / 1.4)
    st.pWien = clamp01((tt - 1.9) / 1.1)
    st.pRJ = clamp01((tt - 3.4) / 1.8)
    st.stage = tt >= 6.6 ? 3 : tt >= 5.4 ? 2 : tt >= 3.4 ? 1 : 0
  }
  return st
}

function summaryText(step, st) {
  if (step === 0) {
    const T = st.T
    const lm = Math.round(wienPeakNm(T))
    if (!st.running && !st.done && st.time === 0) return '黑体（小孔空腔）的温度升高时，它辐射的光谱怎样变化？颜色为什么会变？点「▶ 演示」'
    if (st.running) return `T = ${Math.round(T)} K（${colorLabel(T)}）：曲线越来越尖，峰值 λ_m = ${lm} nm 向左移 —— 形状在变、颜色在变`
    return '结论：T 从 1000 K 升到 8000 K，光谱峰值 λ_m 由 2898 nm（红外）左移到 362 nm（紫外），发光由暗红→橙黄→白→蓝白 —— 峰值随温度升高向短波移动'
  }
  if (step === 1) {
    if (!st.running && !st.done && st.time === 0) return '3000、4500、6000、7500 K 四个温度的黑体光谱，峰值波长各在哪里？它们有什么共同规律？点「▶ 演示」'
    if (st.all) return '结论：4 组 λ_m·T 都等于 2.898×10⁶ nm·K —— 维恩位移定律 λ_m·T = b：温度越高峰值波长越短，T 变 2 倍 λ_m 减半'
    if (!st.running && !st.done) return `已画出 ${st.count}/4 条曲线：峰值 λ_m 随温度升高不断向左移 —— 接着看它们的 λ_m·T 有什么关系`
    return `正在演示：${st.count}/4 条曲线 —— 温度越高，峰值位置越靠左（短波）；看表格里 λ_m·T 是不是同一个数…`
  }
  if (step === 2) {
    if (!st.running && !st.done && st.time === 0) return '温度升高时，黑体每平方米面积辐射的总功率怎样增长？只是翻倍吗？点「▶ 演示」'
    if (st.all) return '结论：M = σT⁴ —— 总辐射功率与热力学温度的四次方成正比；温度变为 2 倍，总辐射功率变为 2⁴ = 16 倍（2000→4000→8000 K 连续两次 ×16）'
    if (!st.running && !st.done) return `已出现 ${st.count}/4 根条：条长表示相对 5800 K 的总辐射功率 M/M☉ —— 注意 4000 K 与 8000 K 的对比`
    return `正在演示：${st.count}/4 根条 —— 看条长随 T 增长得多快；再对比 2000→4000 K 与 4000→8000 K 的倍数…`
  }
  if (!st.running && !st.done && st.stage === 0) return 'T = 5000 K 时，普朗克公式、维恩公式、瑞利–金斯（经典）公式各与实验符合到什么程度？点「▶ 演示」'
  if (st.stage === 0) return '正在画曲线：紫色实线 = 普朗克公式（与实验完全一致），峰值在 λ_m ≈ 580 nm…'
  if (st.stage === 1) return '注意红色点划线（瑞利–金斯公式）：在长波（右侧）与普朗克吻合，可越往短波（左）越大，正冲出图顶 —— 它要奔向无穷大！'
  if (st.stage === 2) return '紫外灾难！经典瑞利–金斯公式预言短波（紫外）强度 → ∞、总辐射能量 → ∞，与实验事实完全矛盾；维恩公式短波符合但长波偏低'
  return '结论：普朗克提出能量量子化 E = nhν（h = 6.626×10⁻³⁴ J·s），普朗克公式在全波段与实验一致，解决了紫外灾难 —— 量子论的起点'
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
const rgbA = (rgb, a) => `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`

/* 可见光色带：沿横轴 λ∈[lo,hi] 区间画淡彩竖条 + 轴上彩条 */
function drawVisibleBand(ctx, B, X, lo, hi) {
  ctx.save()
  for (let lam = VIS_MIN; lam < VIS_MAX; lam += 10) {
    const x0 = X(lam)
    const x1 = X(lam + 10)
    if (x0 < B.x0 || x1 > B.x1) continue
    const [r, g, b] = spectralRGB(lam + 5)
    ctx.fillStyle = `rgba(${r},${g},${b},0.10)`
    ctx.fillRect(x0, B.y0, Math.max(1, x1 - x0 + 0.5), B.y1 - B.y0)
    ctx.fillStyle = `rgb(${r},${g},${b})`
    ctx.fillRect(x0, B.y1 - 1, Math.max(1, x1 - x0 + 0.5), 2.6)
  }
  ctx.restore()
  const vx = (Math.max(lo, VIS_MIN) + Math.min(hi, VIS_MAX)) / 2
  if (hi > VIS_MIN && lo < VIS_MAX) lbl(ctx, '可见光', X(vx), B.y1 - 7, { fs: 6.0, color: 'rgba(84,110,122,0.9)', align: 'center', weight: 700 })
}

/* ============================================================
 * 步骤 ①：光谱随温度变化（1000 → 8000 K）
 * ============================================================ */
function drawStep0(ctx, st) {
  const T = st.T
  const rgb = blackbodyRGB(T)
  const lm = wienPeakNm(T)
  const heat = clamp01((T - T_MIN) / (T_MAX - T_MIN))

  /* 左卡：黑体发光球 + 温度色条 */
  card(ctx, -300, -132, 196, 196)
  lbl(ctx, '黑体（小孔空腔模型）', -288, -120, { fs: 9, weight: 800, color: '#37474F' })
  const cx = -202
  const cy = -68
  const r = 30
  ctx.save()
  const glow = ctx.createRadialGradient(cx, cy, r * 0.3, cx, cy, r * 2.1)
  glow.addColorStop(0, rgbA(rgb, 0.38 + 0.3 * heat))
  glow.addColorStop(0.5, rgbA(rgb, 0.16 + 0.14 * heat))
  glow.addColorStop(1, rgbA(rgb, 0))
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.arc(cx, cy, r * 2.1, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  const ball = ctx.createRadialGradient(cx - 9, cy - 10, 2, cx, cy, r)
  ball.addColorStop(0, rgbStr(rgb, 0.55))
  ball.addColorStop(0.55, rgbStr(rgb, 0.12))
  ball.addColorStop(1, rgbStr(rgb))
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fillStyle = ball
  ctx.fill()
  ctx.strokeStyle = 'rgba(55,71,79,0.35)'
  ctx.lineWidth = 1.2
  ctx.stroke()
  // 高光
  ctx.beginPath()
  ctx.ellipse(cx - 10, cy - 12, 8, 5, -0.5, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255,255,255,0.35)'
  ctx.fill()

  lbl(ctx, `${Math.round(T)} K`, cx, -15, { fs: 19, weight: 800, color: '#263238', align: 'center' })
  lbl(ctx, `辐射颜色：${colorLabel(T)}`, cx, 7, { fs: 9, weight: 700, color: '#546E7A', align: 'center' })

  // 温度色条
  const bx = -285
  const bw = 166
  const by = 29
  const grad = ctx.createLinearGradient(bx, 0, bx + bw, 0)
  const stops = [1000, 2500, 3800, 5000, 5800, 6800, 8000]
  stops.forEach(t => grad.addColorStop((t - T_MIN) / (T_MAX - T_MIN), rgbStr(blackbodyRGB(t))))
  rr(ctx, bx, by, bw, 9, 4.5)
  ctx.fillStyle = grad
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,144,156,0.55)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  const mx = bx + (((T - T_MIN) / (T_MAX - T_MIN)) * bw)
  ctx.beginPath()
  ctx.moveTo(mx, by - 5)
  ctx.lineTo(mx - 4.5, by - 12)
  ctx.lineTo(mx + 4.5, by - 12)
  ctx.closePath()
  ctx.fillStyle = '#263238'
  ctx.fill()
  lbl(ctx, '1000 K', bx, by + 19, { fs: 6.6, color: '#78909C', weight: 700 })
  lbl(ctx, '8000 K', bx + bw, by + 19, { fs: 6.6, color: '#78909C', weight: 700, align: 'right' })
  lbl(ctx, '温度升高 →', bx + bw / 2, by + 19, { fs: 6.6, color: '#90A4AE', weight: 700, align: 'center' })
  lbl(ctx, '（1000–8000 K 为理想黑体模型设定）', cx, 60, { fs: 6.4, color: '#90A4AE', weight: 600, align: 'center' })

  /* 右卡：峰值归一光谱曲线 */
  card(ctx, -96, -132, 396, 196)
  lbl(ctx, '黑体辐射光谱 M_λ–λ（纵轴：相对强度，峰值归一 = 1）', -86, -120, { fs: 8.6, weight: 800, color: '#37474F' })
  const B = { x0: -66, x1: 284, y0: -94, y1: 26 }
  const X = lam => B.x0 + (Math.max(0, Math.min(3000, lam)) / 3000) * (B.x1 - B.x0)
  const Y = v => B.y1 - clamp01(v) * (B.y1 - B.y0)
  drawVisibleBand(ctx, B, X, 0, 3000)
  // 网格与坐标轴
  ctx.strokeStyle = 'rgba(150,170,185,0.4)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(B.x0, B.y0 - 6)
  ctx.lineTo(B.x0, B.y1)
  ctx.lineTo(B.x1, B.y1)
  ctx.stroke()
  for (const [v, s2] of [[0, '0'], [0.5, '0.5'], [1, '1']]) {
    const y = Y(v)
    if (v > 0) {
      ctx.save()
      ctx.setLineDash([2, 3])
      ctx.strokeStyle = 'rgba(150,170,185,0.35)'
      ctx.beginPath()
      ctx.moveTo(B.x0, y)
      ctx.lineTo(B.x1, y)
      ctx.stroke()
      ctx.restore()
    }
    lbl(ctx, s2, B.x0 - 5, y, { fs: 6.6, color: '#78909C', align: 'right', weight: 700 })
  }
  for (let lam = 0; lam <= 3000; lam += 500) {
    const x = X(lam)
    ctx.strokeStyle = 'rgba(150,170,185,0.55)'
    ctx.beginPath()
    ctx.moveTo(x, B.y1)
    ctx.lineTo(x, B.y1 + 3)
    ctx.stroke()
    lbl(ctx, String(lam), x, B.y1 + 10, { fs: 6.6, color: '#78909C', align: lam === 0 ? 'left' : lam === 3000 ? 'right' : 'center', weight: 700 })
  }
  lbl(ctx, 'λ / nm', B.x1, B.y1 + 21, { fs: 6.6, color: '#78909C', align: 'right', weight: 700 })

  // 曲线：采样（窄峰处用细分） + 曲线下方面积
  const lams = []
  for (let lam = 30; lam <= 1200; lam += 6) lams.push(lam)
  for (let lam = 1230; lam <= 3000; lam += 20) lams.push(lam)
  const trace = () => {
    ctx.beginPath()
    lams.forEach((lam, i) => {
      const x = X(lam)
      const y = Y(planckRel(lam, T))
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    })
  }
  trace()
  ctx.lineTo(X(3000), B.y1)
  ctx.lineTo(X(30), B.y1)
  ctx.closePath()
  const fill = ctx.createLinearGradient(0, B.y0, 0, B.y1)
  fill.addColorStop(0, rgbA(rgb, 0.38))
  fill.addColorStop(1, rgbA(rgb, 0.03))
  ctx.fillStyle = fill
  ctx.fill()
  trace()
  ctx.lineJoin = 'round'
  ctx.strokeStyle = rgbStr(blackbodyRGB(Math.max(T, 1800)), 0.05)
  ctx.lineWidth = 2.0
  ctx.stroke()

  // 峰值标记
  const px = X(lm)
  const py = Y(1)
  ctx.save()
  ctx.setLineDash([3, 2.5])
  ctx.strokeStyle = 'rgba(230,81,0,0.65)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(px, py + 3)
  ctx.lineTo(px, B.y1)
  ctx.stroke()
  ctx.restore()
  ctx.beginPath()
  ctx.arc(px, py, 2.8, 0, Math.PI * 2)
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  ctx.strokeStyle = '#E65100'
  ctx.lineWidth = 1.5
  ctx.stroke()
  const chipX = px < (B.x0 + B.x1) / 2 ? px + 62 : px - 62
  chipTxt(ctx, `λ_m = ${Math.round(lm)} nm`, Math.max(B.x0 + 46, Math.min(B.x1 - 46, chipX)), B.y0 + 12, { fs: 7.2, color: '#E65100', bg: 'rgba(255,243,224,0.95)', padX: 5 })

  threeCards(ctx, [
    { title: '① 温度越高，曲线越尖（相对形状）', t1: '峰值 2898 nm（1000 K）→ 362 nm（8000 K）', color: C_BLUE },
    { title: '② 峰值向短波（左）移动', t1: '红外 → 可见光 → 紫外：λ_m 与 T 的关系见第②步', color: C_ORANGE },
    { title: '③ 发光颜色跟着变', t1: '暗红→橙黄→白→蓝白；真实总强度由 M = σT⁴ 给出', color: C_PURPLE },
  ])
}

/* ============================================================
 * 步骤 ②：维恩位移定律（四条峰等高的曲线）
 * ============================================================ */
function drawStep1(ctx, st) {
  /* 左卡：数据表 */
  card(ctx, -300, -132, 196, 196)
  lbl(ctx, '维恩位移定律：λ_m·T = b', -288, -120, { fs: 9, weight: 800, color: '#37474F' })
  lbl(ctx, '温度 T', -288, -99, { fs: 6.8, color: '#78909C', weight: 700 })
  lbl(ctx, 'λ_m / nm', -226, -99, { fs: 6.8, color: '#78909C', weight: 700 })
  lbl(ctx, 'λ_m·T', -158, -99, { fs: 6.8, color: '#78909C', weight: 700 })
  lbl(ctx, '(×10⁶ nm·K)', -158, -90, { fs: 6.0, color: '#90A4AE', weight: 600 })
  T_LIST1.forEach((T, i) => {
    const a = st.shown[i]
    const y = -70 + i * 22
    if (a <= 0) {
      lbl(ctx, '— 待演示 —', -288, y, { fs: 7, color: '#B0BEC5', weight: 600 })
      return
    }
    ctx.save()
    ctx.globalAlpha = clamp01(a * 1.6)
    if (a >= 1) {
      rr(ctx, -290, y - 9, 176, 18, 4)
      ctx.fillStyle = i % 2 === 0 ? 'rgba(241,245,248,0.9)' : 'rgba(255,255,255,0)'
      ctx.fill()
    }
    ctx.beginPath()
    ctx.arc(-288, y, 3, 0, Math.PI * 2)
    ctx.fillStyle = COL1[i]
    ctx.fill()
    lbl(ctx, `${T} K`, -281, y, { fs: 8.2, weight: 800, color: COL1[i] })
    lbl(ctx, `${Math.round(wienPeakNm(T))}`, -226, y, { fs: 8.2, weight: 800, color: '#263238' })
    lbl(ctx, (wienPeakNm(T) * T / 1e6).toFixed(3), -158, y, { fs: 8.2, weight: 800, color: '#263238' })
    ctx.restore()
  })
  if (st.all) {
    ctx.save()
    rr(ctx, -290, 12, 176, 21, 6)
    ctx.fillStyle = '#EDE7F6'
    ctx.fill()
    ctx.strokeStyle = '#B39DDB'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.restore()
    lbl(ctx, '4 组 λ_m·T 都是 2.898', -202, 22.5, { fs: 7.8, weight: 800, color: '#4527A0', align: 'center' })
    lbl(ctx, '→ λ_m 与 T 成反比：T 变 2 倍，λ_m 减半', -202, 44, { fs: 7.0, weight: 700, color: '#546E7A', align: 'center' })
  } else {
    lbl(ctx, '每出现一条曲线，记录它的峰值波长 λ_m', -202, 34, { fs: 7.0, weight: 600, color: '#90A4AE', align: 'center' })
  }

  /* 右卡：四条峰值归一曲线 */
  card(ctx, -96, -132, 396, 196)
  lbl(ctx, '不同温度的黑体光谱（各曲线峰值归一为 1）', -86, -120, { fs: 8.6, weight: 800, color: '#37474F' })
  const B = { x0: -66, x1: 284, y0: -96, y1: 24 }
  const XR = 1200
  const X = lam => B.x0 + (Math.max(0, Math.min(XR, lam)) / XR) * (B.x1 - B.x0)
  const Y = v => B.y1 - clamp01(v) * (B.y1 - B.y0)
  drawVisibleBand(ctx, B, X, 0, XR)
  ctx.strokeStyle = 'rgba(150,170,185,0.4)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(B.x0, B.y0 - 6)
  ctx.lineTo(B.x0, B.y1)
  ctx.lineTo(B.x1, B.y1)
  ctx.stroke()
  for (const [v, s2] of [[0, '0'], [0.5, '0.5'], [1, '1']]) {
    const y = Y(v)
    if (v > 0) {
      ctx.save()
      ctx.setLineDash([2, 3])
      ctx.strokeStyle = 'rgba(150,170,185,0.35)'
      ctx.beginPath()
      ctx.moveTo(B.x0, y)
      ctx.lineTo(B.x1, y)
      ctx.stroke()
      ctx.restore()
    }
    lbl(ctx, s2, B.x0 - 5, y, { fs: 6.6, color: '#78909C', align: 'right', weight: 700 })
  }
  for (let lam = 0; lam <= XR; lam += 200) {
    const x = X(lam)
    ctx.strokeStyle = 'rgba(150,170,185,0.55)'
    ctx.beginPath()
    ctx.moveTo(x, B.y1)
    ctx.lineTo(x, B.y1 + 3)
    ctx.stroke()
    lbl(ctx, String(lam), x, B.y1 + 10, { fs: 6.6, color: '#78909C', align: lam === 0 ? 'left' : lam === XR ? 'right' : 'center', weight: 700 })
  }
  lbl(ctx, 'λ / nm', B.x1, B.y1 + 21, { fs: 6.6, color: '#78909C', align: 'right', weight: 700 })

  // 四条曲线（按温度从低到高依次揭示）
  T_LIST1.forEach((T, i) => {
    const a = st.shown[i]
    if (a <= 0) return
    const lamEnd = 30 + a * (XR - 30)
    ctx.beginPath()
    let first = true
    for (let lam = 30; lam <= lamEnd; lam += 4) {
      const x = X(lam)
      const y = Y(planckRel(lam, T))
      if (first) {
        ctx.moveTo(x, y)
        first = false
      } else ctx.lineTo(x, y)
    }
    ctx.strokeStyle = COL1[i]
    ctx.lineWidth = 1.7
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.stroke()
  })

  // 峰值标记 + 标签（曲线画完后出现）
  T_LIST1.forEach((T, i) => {
    if (st.shown[i] < 1) return
    const lam = wienPeakNm(T)
    const px = X(lam)
    const py = Y(1)
    ctx.save()
    ctx.setLineDash([2.5, 2.5])
    ctx.strokeStyle = COL1[i]
    ctx.globalAlpha = 0.45
    ctx.lineWidth = 0.9
    ctx.beginPath()
    ctx.moveTo(px, py + 3)
    ctx.lineTo(px, B.y1)
    ctx.stroke()
    ctx.restore()
    ctx.beginPath()
    ctx.arc(px, py, 2.8, 0, Math.PI * 2)
    ctx.fillStyle = '#FFFFFF'
    ctx.fill()
    ctx.strokeStyle = COL1[i]
    ctx.lineWidth = 1.6
    ctx.stroke()
    const cx = i === 3 ? px - 19 : px + 19
    chipTxt(ctx, `${T} K`, cx, B.y0 + 13, { fs: 6.9, color: COL1[i], bg: 'rgba(255,255,255,0.9)', padX: 4 })
  })

  threeCards(ctx, [
    { title: '① 温度越高，峰值越靠左', t1: '3000 K→966 nm；7500 K→386 nm（近紫外）', color: C_BLUE },
    { title: '② 峰值波长与温度成反比', t1: '3000→6000 K：λ_m 966→483 nm（减半）', color: C_ORANGE },
    { title: '③ λ_m·T = 2.898×10⁶ nm·K', t1: 'b = 2.898×10⁻³ m·K —— 4 组数据都相同', color: C_PURPLE },
  ])
}

/* ============================================================
 * 步骤 ③：斯特藩–玻尔兹曼定律 M = σT⁴
 * ============================================================ */
function drawStep2(ctx, st) {
  /* 左卡：四根相对总功率条 */
  card(ctx, -300, -132, 196, 196)
  lbl(ctx, '总辐出度 M（相对 5800 K）', -288, -120, { fs: 9, weight: 800, color: '#37474F' })
  const barX = -246
  const barMaxW = 84
  const MAX_REL = relativePower(8000)
  T_LIST2.forEach((T, i) => {
    const y = -84 + i * 32
    const k = st.bars[i]
    lbl(ctx, `${T} K${T === 5800 ? ' ☀' : ''}`, -290, y, { fs: 8.0, weight: 800, color: '#263238' })
    rr(ctx, barX, y - 6, barMaxW, 12, 3)
    ctx.fillStyle = '#ECEFF1'
    ctx.fill()
    if (k > 0) {
      const rel = relativePower(T)
      const w = Math.max(1.5, (rel / MAX_REL) * barMaxW * k)
      rr(ctx, barX, y - 6, Math.min(barMaxW, w), 12, 3)
      ctx.fillStyle = COL2[i]
      ctx.fill()
      ctx.save()
      ctx.globalAlpha = clamp01(k * 1.4)
      lbl(ctx, fmtPower(rel), barX + barMaxW + 8, y, { fs: 8.2, weight: 800, color: COL2[i] })
      ctx.restore()
    } else {
      lbl(ctx, '—', barX + barMaxW + 8, y, { fs: 8, color: '#B0BEC5' })
    }
  })
  lbl(ctx, '条长 ∝ 相对总辐射功率；T 越高增长越快', -202, 38, { fs: 6.8, weight: 600, color: '#78909C', align: 'center' })
  lbl(ctx, '（2000 K 的条只有约 0.3 像素，看数值）', -202, 51, { fs: 6.6, weight: 600, color: '#90A4AE', align: 'center' })

  /* 右卡：M = σT⁴ + 两对“×16”对比 */
  card(ctx, -96, -132, 396, 196)
  lbl(ctx, '温度翻倍，总辐射功率变为 16 倍', -86, -120, { fs: 8.6, weight: 800, color: '#37474F' })
  // 公式条
  rr(ctx, -84, -110, 372, 28, 8)
  ctx.fillStyle = '#F3E5F5'
  ctx.fill()
  ctx.strokeStyle = '#CE93D8'
  ctx.lineWidth = 1.1
  ctx.stroke()
  lbl(ctx, 'M = σT⁴      σ = 5.67×10⁻⁸ W/(m²·K⁴)', 102, -96, { fs: 11, weight: 800, color: '#4A148C', align: 'center' })

  const pairBox = (x, y, T, rel, col) => {
    rr(ctx, x, y, 128, 32, 7)
    ctx.fillStyle = '#FFFFFF'
    ctx.fill()
    ctx.strokeStyle = col
    ctx.lineWidth = 1.4
    ctx.stroke()
    lbl(ctx, `T = ${T} K`, x + 64, y + 10.5, { fs: 8.6, weight: 800, color: col, align: 'center' })
    lbl(ctx, `M/M☉ = ${fmtPower(rel)}`, x + 64, y + 23, { fs: 8.2, weight: 800, color: '#263238', align: 'center' })
  }
  // 第一对：2000 → 4000 K（4000 K 条长出来后出现）
  if (st.bars[1] >= 1) {
    const y = -72
    pairBox(-84, y, 2000, relativePower(2000), '#78909C')
    pairBox(114, y, 4000, relativePower(4000), '#FB8C00')
    lbl(ctx, 'T × 2', 79, y + 8, { fs: 6.8, weight: 700, color: '#78909C', align: 'center' })
    lbl(ctx, 'M × 16', 79, y + 22, { fs: 11, weight: 800, color: C_RED, align: 'center' })
  }
  // 第二对：4000 → 8000 K（8000 K 条长出来后出现）
  if (st.bars[3] >= 1) {
    const y = -32
    pairBox(-84, y, 4000, relativePower(4000), '#FB8C00')
    pairBox(114, y, 8000, relativePower(8000), '#1E88E5')
    lbl(ctx, 'T × 2', 79, y + 8, { fs: 6.8, weight: 700, color: '#78909C', align: 'center' })
    lbl(ctx, 'M × 16', 79, y + 22, { fs: 11, weight: 800, color: C_RED, align: 'center' })
  }
  if (st.bars[3] >= 1) {
    rr(ctx, -84, 8, 372, 22, 6)
    ctx.fillStyle = '#FFF3E0'
    ctx.fill()
    lbl(ctx, `2000 K → 8000 K：T 变 4 倍，M 变为 16 × 16 = 256 倍（4⁴ = 256）`, 102, 19.5, { fs: 8.2, weight: 800, color: '#BF360C', align: 'center' })
  }
  lbl(ctx, `例：5800 K（太阳表面）M = σT⁴ ≈ 6.42×10⁷ W/m²，即每平方米每秒辐射 6.42×10⁷ J`, 102, 40, { fs: 7.4, weight: 600, color: '#546E7A', align: 'center' })
  lbl(ctx, '温度变 3 倍 → M 变 3⁴ = 81 倍：总辐射功率对温度极其敏感', 102, 54, { fs: 7.4, weight: 600, color: '#546E7A', align: 'center' })

  threeCards(ctx, [
    { title: '① M = σT⁴：总辐射功率 ∝ T⁴', t1: 'σ = 5.67×10⁻⁸ W/(m²·K⁴)，T 用热力学温度 K', color: C_BLUE },
    { title: '② 温度翻倍 → 功率 ×16', t1: '2000→4000、4000→8000 K 各 ×16，共 ×256', color: C_ORANGE },
    { title: '③ 5800 K（太阳表面）', t1: 'M = σT⁴ ≈ 6.42×10⁷ W/m²（每平方米每秒）', color: C_PURPLE },
  ])
}

/* ============================================================
 * 步骤 ④：紫外灾难与普朗克公式（T = 5000 K）
 * ============================================================ */
function drawStep3(ctx, st) {
  card(ctx, -300, -132, 600, 200)
  const t3Title = 'T = 5000 K：普朗克公式 vs 维恩公式 vs 经典瑞利–金斯公式（纵轴相对强度，普朗克峰值 = 1）'
  lbl(ctx, t3Title, -288, -120, { fs: fitFs(ctx, t3Title, 576, 9.2, 800), weight: 800, color: '#37474F' })

  const B = { x0: -276, x1: 92, y0: -98, y1: 26 }
  const X = lam => B.x0 + (Math.max(0, Math.min(LAM_X1, lam)) / LAM_X1) * (B.x1 - B.x0)
  const Y = v => B.y1 - (Math.max(0, Math.min(Y_MAX3, v)) / Y_MAX3) * (B.y1 - B.y0)
  drawVisibleBand(ctx, B, X, 0, LAM_X1)
  // 坐标轴
  ctx.strokeStyle = 'rgba(150,170,185,0.55)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(B.x0, B.y0 - 4)
  ctx.lineTo(B.x0, B.y1)
  ctx.lineTo(B.x1, B.y1)
  ctx.stroke()
  for (const v of [0, 0.5, 1, 1.5]) {
    const y = Y(v)
    if (v > 0) {
      ctx.save()
      ctx.setLineDash([2, 3])
      ctx.strokeStyle = 'rgba(150,170,185,0.35)'
      ctx.beginPath()
      ctx.moveTo(B.x0, y)
      ctx.lineTo(B.x1, y)
      ctx.stroke()
      ctx.restore()
    }
    lbl(ctx, v === 0 ? '0' : String(v), B.x0 - 5, y, { fs: 6.6, color: '#78909C', align: 'right', weight: 700 })
  }
  for (let lam = 0; lam <= LAM_X1; lam += 200) {
    const x = X(lam)
    ctx.strokeStyle = 'rgba(150,170,185,0.55)'
    ctx.beginPath()
    ctx.moveTo(x, B.y1)
    ctx.lineTo(x, B.y1 + 3)
    ctx.stroke()
    lbl(ctx, String(lam), x, B.y1 + 10, { fs: 6.6, color: '#78909C', align: lam === 0 ? 'left' : lam === LAM_X1 ? 'right' : 'center', weight: 700 })
  }
  lbl(ctx, 'λ / nm', B.x1, B.y1 + 22, { fs: 6.6, color: '#78909C', align: 'right', weight: 700 })

  const PLOT_STEP = 4
  const drawCurve = (fn, lamFrom, lamTo, color, width, dash) => {
    ctx.save()
    if (dash) ctx.setLineDash(dash)
    ctx.beginPath()
    let first = true
    for (let lam = lamFrom; lam <= lamTo; lam += PLOT_STEP) {
      const v = fn(lam, T3)
      if (v > Y_MAX3) break
      const x = X(lam)
      const y = Y(v)
      if (first) {
        ctx.moveTo(x, y)
        first = false
      } else ctx.lineTo(x, y)
    }
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.stroke()
    ctx.restore()
  }

  // ① 普朗克公式（紫实线）：从短波画到长波
  if (st.pPlanck > 0) {
    drawCurve(planckRel, 30, 30 + st.pPlanck * (LAM_X1 - 30), C_PURPLE, 2.2, null)
  }
  // ② 维恩公式（青虚线）
  if (st.pWien > 0) {
    drawCurve(wienDistributionRel, 30, 30 + st.pWien * (LAM_X1 - 30), '#00897B', 1.6, [5, 3])
  }
  // ③ 瑞利–金斯（经典，红点划线）：从长波（右）向短波（左）画出，超出纵轴处截断并画箭头
  if (st.pRJ > 0) {
    const lamTo = LAM_X1 - st.pRJ * (LAM_X1 - RJ_EXIT)
    ctx.save()
    ctx.beginPath()
    let first = true
    for (let lam = LAM_X1; lam >= lamTo; lam -= PLOT_STEP) {
      const v = rayleighJeansRel(lam, T3)
      if (v > Y_MAX3) break
      const x = X(lam)
      const y = Y(v)
      if (first) {
        ctx.moveTo(x, y)
        first = false
      } else ctx.lineTo(x, y)
    }
    ctx.setLineDash([7, 3, 2, 3])
    ctx.strokeStyle = C_RED
    ctx.lineWidth = 1.7
    ctx.lineJoin = 'round'
    ctx.stroke()
    ctx.restore()
    if (st.pRJ >= 1) {
      // 冲出图顶：向上的箭头 + “紫外灾难”标签
      const ex = X(RJ_EXIT)
      ctx.beginPath()
      ctx.moveTo(ex, B.y0 + 3)
      ctx.lineTo(ex, B.y0 - 11)
      ctx.strokeStyle = C_RED
      ctx.lineWidth = 1.8
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(ex, B.y0 - 14)
      ctx.lineTo(ex - 4, B.y0 - 7)
      ctx.lineTo(ex + 4, B.y0 - 7)
      ctx.closePath()
      ctx.fillStyle = C_RED
      ctx.fill()
      chipTxt(ctx, '→ ∞  紫外灾难', ex - 68, B.y0 - 9, { fs: 8, color: '#B71C1C', bg: '#FFEBEE', padX: 6 })
    }
  }
  // 普朗克峰值标记
  if (st.pPlanck >= 0.98) {
    const px = X(LM3)
    const py = Y(1)
    ctx.save()
    ctx.setLineDash([3, 2.5])
    ctx.strokeStyle = 'rgba(106,27,154,0.55)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(px, py + 3)
    ctx.lineTo(px, B.y1)
    ctx.stroke()
    ctx.restore()
    ctx.beginPath()
    ctx.arc(px, py, 2.8, 0, Math.PI * 2)
    ctx.fillStyle = '#FFFFFF'
    ctx.fill()
    ctx.strokeStyle = C_PURPLE
    ctx.lineWidth = 1.6
    ctx.stroke()
    chipTxt(ctx, `λ_m = ${Math.round(LM3)} nm`, px, py - 12, { fs: 6.9, color: C_PURPLE, bg: 'rgba(243,229,245,0.95)', padX: 4 })
  }

  /* 右侧三张说明盒 */
  const boxX = 106
  const boxW = 182
  const h1 = { y: -118, h: 52 }
  const h2 = { y: -61, h: 52 }
  const h3 = { y: -4, h: 56 }
  const drawBox = (p, { bg, stroke, title, swatch, swatchCol, swatchDash, lines, active }) => {
    ctx.save()
    if (!active) ctx.globalAlpha = 0.52
    rr(ctx, boxX, p.y, boxW, p.h, 8)
    ctx.fillStyle = bg
    ctx.fill()
    ctx.strokeStyle = stroke
    ctx.lineWidth = active ? 1.4 : 1.0
    ctx.stroke()
    // 线型样例
    ctx.save()
    if (swatchDash) ctx.setLineDash(swatchDash)
    ctx.strokeStyle = swatchCol
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(boxX + 8, p.y + 11)
    ctx.lineTo(boxX + 26, p.y + 11)
    ctx.stroke()
    ctx.restore()
    lbl(ctx, swatch, boxX + 30, p.y + 11, { fs: 7.8, weight: 800, color: swatchCol })
    lbl(ctx, title, boxX + 8, p.y + 25, { fs: 7.2, weight: 700, color: '#37474F' })
    lines.forEach((ln, i) => lbl(ctx, ln.t, boxX + 8, p.y + 38 + i * 11, { fs: 7.0, weight: ln.b ? 800 : 600, color: ln.c || '#546E7A' }))
    ctx.restore()
  }
  // ① 瑞利–金斯
  drawBox(h1, {
    bg: st.stage >= 2 ? '#FFEBEE' : '#FAFCFE',
    stroke: st.stage >= 2 ? '#E57373' : '#CFD8DC',
    title: '瑞利–金斯公式（经典电磁理论）',
    swatch: '经典',
    swatchCol: C_RED,
    swatchDash: [6, 2.5, 1.5, 2.5],
    lines: st.stage >= 2
      ? [{ t: '长波（红端）与实验符合 ✓', c: '#37474F' }, { t: '短波 λ→0：强度 → ∞  ✗ 紫外灾难！', c: '#B71C1C', b: true }]
      : [{ t: 'M_λ = 2πckT / λ⁴（经典电磁理论）', c: '#546E7A' }, { t: '长波与实验符合 ✓；短波 → ∞ ✗', c: '#37474F' }],
    active: st.pRJ > 0,
  })
  // ② 维恩公式
  drawBox(h2, {
    bg: '#FAFCFE',
    stroke: '#CFD8DC',
    title: '维恩公式（半经典，1896）',
    swatch: '维恩',
    swatchCol: '#00897B',
    swatchDash: [5, 3],
    lines: [{ t: '短波（蓝紫端）与实验符合 ✓', c: '#37474F' }, { t: '长波（红端）偏低 ✗ 只是半经验公式', c: '#546E7A' }],
    active: st.pWien > 0,
  })
  // ③ 普朗克公式
  drawBox(h3, {
    bg: st.stage >= 3 ? '#F3E5F5' : '#FAFCFE',
    stroke: st.stage >= 3 ? '#AB47BC' : '#CFD8DC',
    title: '普朗克公式（1900）：E = nhν 能量量子化',
    swatch: '普朗克',
    swatchCol: C_PURPLE,
    swatchDash: null,
    lines: st.stage >= 3
      ? [{ t: 'h = 6.626×10⁻³⁴ J·s，ν 为频率', c: '#4A148C' }, { t: '全波段与实验一致 ✓ 解决紫外灾难', c: '#4A148C', b: true }]
      : [{ t: '能量只能一份一份：E = hν', c: '#546E7A' }, { t: '全波段与实验一致 ✓ 解决紫外灾难', c: '#4A148C' }],
    active: st.pPlanck > 0,
  })

  threeCards(ctx, [
    { title: '① 经典物理的困境：紫外灾难', t1: '短波 → ∞、总能量 → ∞，与实验事实矛盾', color: C_RED },
    { title: '② 维恩公式只是半经验公式', t1: '短波符合 ✓；长波偏低 ✗ —— 不能全波段解释', color: C_TEAL },
    { title: '③ 普朗克：能量量子化 E = hν', t1: 'h = 6.626×10⁻³⁴ J·s；全波段符合 → 量子论诞生', color: C_PURPLE },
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

  lbl(ctx, '黑体辐射光谱 · 实验演示', -300, -177, { color: INK, fs: 15, weight: 800 })
  tag(ctx, -300, -166, STEPS[step].name, { bg: '#E1F5FE', stroke: '#81D4FA', color: '#01579B', fs: 9.8, h: 21 })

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
export default function BlackbodyScene() {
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
      if (s.step === 0) key = `0|${st.done ? 'd' : st.running ? 'r' : 'i'}|${Math.round(st.T / 25)}`
      else if (s.step === 1) key = `1|${st.done ? 'd' : st.running ? 'r' : 'i'}|${st.count}|${st.all ? 1 : 0}`
      else if (s.step === 2) key = `2|${st.done ? 'd' : st.running ? 'r' : 'i'}|${st.count}|${st.all ? 1 : 0}`
      else key = `3|${st.done ? 'd' : st.running ? 'r' : 'i'}|${st.stage}`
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
    '▶ 演示：黑体升温 1000→8000 K 的光谱变化',
    '▶ 演示：3000/4500/6000/7500 K 的峰值波长',
    '▶ 演示：M = σT⁴，温度翻倍功率 ×16',
    '▶ 演示：5000 K 下三种公式的对比',
  ]
  const PRIMARY_RUN = [
    '正在演示：升温、曲线变尖、峰值左移…',
    '正在演示：四条光谱曲线依次画出…',
    '正在演示：四根相对功率条依次出现…',
    '正在演示：普朗克 / 维恩 / 瑞利–金斯…',
  ]
  const primaryLabel = !s.run ? PRIMARY_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]

  const liveItems = step === 0
    ? [
      [compact ? '温度 T' : '温度 T', `${Math.round(st.T)} K`, C_ORANGE],
      [compact ? '峰值 λ_m' : '峰值波长 λ_m', `${Math.round(wienPeakNm(st.T))} nm`, '#B26A00'],
      ['颜色', colorLabel(st.T), C_BLUE],
    ]
    : step === 1
      ? [
        [compact ? '曲线' : '已画曲线', `${st.count} / 4 条`, C_BLUE],
        [compact ? 'λ_m 范围' : '峰值范围', `${Math.round(wienPeakNm(7500))}–${Math.round(wienPeakNm(3000))} nm`, '#B26A00'],
        [compact ? 'λ_m·T' : 'λ_m·T（×10⁶）', '2.898', C_TEAL],
      ]
      : step === 2
        ? [
          [compact ? '温度' : '演示温度', '2000–8000 K', C_BLUE],
          [compact ? '大 M/M☉' : '最大 M/M☉', st.bars[3] >= 1 ? '3.62' : st.bars[2] >= 1 ? '1.00' : '—', C_ORANGE],
          [compact ? 'T 翻倍' : 'T 翻倍时 M', '× 16', C_PURPLE],
        ]
        : [
          ['普朗克公式', st.pPlanck > 0 ? '全波段 ✓' : '—', C_PURPLE],
          ['维恩公式', st.pWien > 0 ? '短波 ✓ 长波 ✗' : '—', C_TEAL],
          ['瑞利–金斯', st.stage >= 2 ? '短波 → ∞ ✗' : st.pRJ > 0 ? '长波 ✓…' : '—', C_RED],
        ]

  const footNote = compact
    ? 'T = 1000–8000 K 为理想黑体模型设定 · λ_m·T = 2.898×10⁶ nm·K · M = σT⁴'
    : 'T = 1000–8000 K 为理想黑体模型设定（太阳表面约 5800 K）· 维恩位移定律 λ_m·T = 2.898×10⁶ nm·K · 斯特藩–玻尔兹曼定律 M = σT⁴（σ = 5.67×10⁻⁸ W/(m²·K⁴)）'
  const title = '黑体辐射光谱'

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
        <NbBlackbodyLab key={labKey} />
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
                <div style={styles.panelTitle}>☀ 黑体辐射光谱</div>
                <div style={styles.panelSub}>普朗克公式 · 维恩位移 · M = σT⁴ · 紫外灾难</div>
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