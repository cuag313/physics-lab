/**
 * BohrScene.jsx — 「玻尔氢原子能级与光谱」Tab1 实验演示（四步墨线动画）
 *
 * 四步：
 *   ① 能级：玻尔模型 — 轨道量子化 r_n = n²r₁、能量量子化 E_n = −13.6/n² eV
 *   ② 跃迁：处于 n=2 的氢原子吸收 1.89 eV 光子（红光 656 nm）跃迁到 n=3，再自发辐射回 n=2，放出同样 1.89 eV / 656 nm 的光子（Hα）
 *   ③ 线系：终态 n=1 莱曼系（紫外 91.2–121.6 nm）、终态 n=2 巴尔末系（可见 364.7–656.4 nm）、终态 n=3 帕邢系（红外 820.6–1875 nm）
 *   ④ 光谱：氢原子可见光区只有 4 条分立亮线 Hα 656 / Hβ 486 / Hγ 434 / Hδ 410 nm，由巴尔末公式反算 R ≈ 1.097×10⁷ m⁻¹
 *
 * 画布设计坐标 620×380（原点居中），与 PhotoelectricScene / RutherfordScene 版式一致：
 *   标题 (−300,−177)，步骤胶囊 (−300,−166)，主内容 −138..70，底部三卡 y=76..116，总结胶囊 y=172。
 *   Tab2 由 <NbBohrLab /> 提供（左实验场景 + 右器材台）。
 */
import { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import { useCompactUI } from '../utils/compactUI'
import NbBohrLab from './NbBohrLab'
import { chip } from './brownianRig'
import {
  balmerVisibleLines,
  seriesLimitNm,
  seriesLines,
  transitionOf,
  wavelengthColor,
} from './bohrModel'

const DESIGN_W = 620
const DESIGN_H = 380
const FONT = '"Microsoft YaHei", "PingFang SC", sans-serif'

const INK = '#37474F'
const C_RED = '#C62828'
const C_BLUE = '#1565C0'
const C_TEAL = '#00838F'
const C_ORANGE = '#E65100'
const C_PURPLE = '#6A1B9A'

/* ---------------- 模型数据 ---------------- */
const BALMER = balmerVisibleLines() // Hα Hβ Hγ Hδ
const H_ALPHA = BALMER[0]
const T21 = transitionOf(2, 1) // 10.2 eV / 121.6 nm
const PASCHEN = seriesLines(3, 4) // 4→3 … 7→3
const LIM = [seriesLimitNm(1), seriesLimitNm(2), seriesLimitNm(3)]
const RY = BALMER.map(l => rydbergFromLineSafe(l))
const HM = { Hα: '#D32F2F', Hβ: '#00838F', Hγ: '#3949AB', Hδ: '#7B1FA2' }
const SER_COL = [C_PURPLE, '#00897B', '#D84315']

function rydbergFromLineSafe(l) {
  const inv = 1 / 4 - 1 / (l.nHi * l.nHi)
  return 1 / ((l.lambdaNm * 1e-9) * inv)
}

const DUR = [6.8, 7.2, 7.6, 7.6]
const clamp01 = v => Math.max(0, Math.min(1, v))

const STEPS = [
  { short: '① 能级', name: '① 玻尔模型：轨道量子化与能量量子化 E_n = −13.6/n² eV' },
  { short: '② 跃迁', name: '② 能级跃迁：hν = E高 − E低 → 放出 656 nm 红光（Hα）' },
  { short: '③ 线系', name: '③ 三个线系：莱曼（紫外）· 巴尔末（可见）· 帕邢（红外）' },
  { short: '④ 光谱', name: '④ 氢原子线状光谱：Hα 656 · Hβ 486 · Hγ 434 · Hδ 410 nm' },
]

const LESSON = {
  purpose: '观察氢原子的线状光谱，认识玻尔原子模型的基本假设（轨道量子化、能量量子化、跃迁假设），理解能级公式 E_n = −13.6/n² eV 与光子吸收/发射条件 hν = E_m − E_n，会用巴尔末公式 1/λ = R(1/2² − 1/n²) 计算可见光谱线的波长并反算里德伯常量 R。',
  principle: '玻尔模型：氢原子核外电子只能在一系列分立的轨道上运动，每条轨道对应确定的能量 E_n = −13.6/n² eV（n = 1, 2, 3…；n = 1 为基态，n → ∞ 时 E∞ = 0 为电离态）。电子从高能级 m 跃迁到低能级 n 时，以光子形式辐射能量 hν = E_m − E_n，光子波长 λ = hc/ΔE（hc ≈ 1240 eV·nm）；反之，吸收能量恰为 E_m − E_n 的光子可跃迁到高能级。因此氢原子光谱是分立的线状光谱：终态 n = 1 为莱曼系（紫外 91.2–121.6 nm），终态 n = 2 为巴尔末系（可见光区 4 条主要谱线：Hα 656 nm、Hβ 486 nm、Hγ 434 nm、Hδ 410 nm），终态 n = 3 为帕邢系（红外 820.6–1875 nm）。巴尔末公式 1/λ = R(1/2² − 1/n²) 中 R ≈ 1.097×10⁷ m⁻¹ 称为里德伯常量。',
  apparatus: '演示模型：氢原子轨道与能级图、光子波列、线状光谱谱带；实验用（见「自己动手」）：氢放电管（光谱管）、约 10 kV 高压电源、平行光管 + 600 条/mm 透射光栅分光计、读数望远镜。',
}

const HANDS_ON = {
  goal: '装配「氢原子光谱观测台」，用光栅分光计测出氢原子可见光谱线的波长，验证巴尔末公式并反算里德伯常量 R。',
  apparatus: '① 氢放电管（光谱管，管内封有稀薄氢气，中间细毛细管是发光区）；② 高压电源（约 10 kV，红、黑高压线接放电管两端电极）；③ 平行光管 + 透射光栅（600 条/mm，d ≈ 1666.7 nm）；④ 读数望远镜（可绕光栅转动，转角 θ 可调）。',
  steps: [
    '按顺序装配：氢放电管 → 高压电源 → 平行光管+光栅 → 读数望远镜（点橙色「▶」按钮，或直接点画布上亮着的虚线框）。',
    '装好后放电管点燃，毛细管发粉紫色光 —— 这是被高压放电激发的氢原子发出的光。点「▶ 自动扫描谱线」：读数望远镜从 θ = 10° 慢慢转到 27°，对准谱线时目镜视场里出现彩色亮线并自动记入「已测谱线」。',
    '也可以直接拖「望远镜转角 θ」滑块（约 14°–23° 之间）逐条对准：只有转到某条谱线的角度（±0.32°）目镜里才亮起彩色竖线，其他角度视场是暗的 —— 说明氢原子只发出分立的线状光谱。',
    '读出每条谱线的转角 θ，按光栅方程 λ = d·sinθ（k = 1，d = 1/600 mm ≈ 1666.7 nm）算出波长：Hα 656 nm（红）、Hβ 486 nm（蓝绿）、Hγ 434 nm（蓝紫）、Hδ 410 nm（紫）。',
    '4 条谱线全部记录后看结论：由 1/λ = R(1/2² − 1/n²) 反算 R ≈ 1.097×10⁷ m⁻¹，与公认值 1.097×10⁷ m⁻¹ 偏差 < 0.1%，验证了巴尔末公式（R = 4/R_H）。',
  ],
  note: '实验台为写实示意画法（氢放电管长约 26 cm、平行光管长 17.7 cm、光栅 600 条/mm、读数望远镜长约 22 cm）。光栅方程 d·sinθ = kλ 取第一级衍射 k = 1：θ = 14.25°→410 nm（Hδ）、15.09°→434 nm（Hγ）、16.97°→486 nm（Hβ）、23.20°→656 nm（Hα）。自动扫描 9 s 为慢动示意。真实实验要在暗室进行、远离高压电极；氢放电管由高压激发氢气放电发光，本身就是氢原子的发射光谱光源。',
}

const STEP_GUIDE = [
  [
    '点击「▶ 演示」：左边画出氢原子的 4 条玻尔轨道（r_n = n²r₁，示意图未按真实比例），电子在 n=1 基态轨道上运动。',
    '右边能量梯上的能级逐个亮起：E₁ = −13.6 eV、E₂ = −3.40 eV、E₃ = −1.51 eV、E₄ = −0.85 eV … E∞ = 0 eV（电子刚好摆脱原子核，即电离）。',
    '看能级间距：n 越大，相邻能级越靠近 —— 能量越高、能级越密；n = 1 的基态最稳定。',
    '记住公式 E_n = −13.6/n² eV（n = 1, 2, 3…）：氢原子的能量只能取这些分立的数值 —— 能量量子化。',
  ],
  [
    '点击「▶ 演示」：能量梯左侧的电子此时在 n = 2 能级上（处于激发态的氢原子）。',
    '一个能量 hν = 1.89 eV 的光子（对应红光 λ = 656 nm）从右侧射来并被吸收：电子吸收能量后从 n = 2 向上跃迁到 n = 3。',
    '电子在 n = 3 激发态停留约 10⁻⁸ s（不稳定），随后自发回到 n = 2，同时向右放出一个光子。',
    '看右侧能量账：吸收和放出的光子能量都等于两能级之差 ΔE = E₃ − E₂ = −1.51 − (−3.40) = 1.89 eV；λ = hc/ΔE = 1240 eV·nm ÷ 1.89 eV ≈ 656 nm（红光 Hα）。',
  ],
  [
    '点击「▶ 演示」：左边能级图上依次画出三个线系 —— 莱曼系（终态 n=1）、巴尔末系（终态 n=2）、帕邢系（终态 n=3）。',
    '莱曼系：n = 2, 3, 4… → 1，波长 91.2–121.6 nm，落在紫外区（人眼看不见）；例如 2→1 发出 121.6 nm 紫外光。',
    '巴尔末系：n = 3, 4, 5, 6… → 2，波长 364.7–656.4 nm，落在可见光区 —— 这是氢原子在可见光区唯一的线系：Hα 656、Hβ 486、Hγ 434、Hδ 410 nm。',
    '帕邢系：n = 4, 5, 6… → 3，波长 820.6–1875 nm，落在红外区（不可见）；终态 n 越大，线系波长越长（莱曼紫外 → 巴尔末可见 → 帕邢红外）。',
  ],
  [
    '点击「▶ 演示」：暗色谱带上依次亮起 4 条分立的彩色亮线 —— Hδ 410 nm（紫）、Hγ 434 nm（蓝紫）、Hβ 486 nm（蓝绿）、Hα 656 nm（红），中间大片区域是暗的。',
    '对照下方巴尔末公式 1/λ = R(1/2² − 1/n²)（n = 3, 4, 5, 6 …），每一条谱线对应电子从 n 跃迁到 n = 2 发出的光。',
    '右边表格逐条由 λ 反算 R = 1/[λ(1/4 − 1/n²)]：4 条谱线算出的 R 都是 1.097×10⁷ m⁻¹ 左右。',
    '4 条结果取平均 R ≈ 1.097×10⁷ m⁻¹，与公认值 1.097×10⁷ m⁻¹ 几乎完全相同（偏差 < 0.1%）—— 实验数据与玻尔理论高度吻合。',
  ],
]

const STEP_NOTES = [
  [
    '玻尔模型的三个假设：① 定态假设（电子只能在特定轨道上运动，不辐射能量）；② 跃迁假设（跨能级跃迁时才吸收/辐射光子，hν = E_m − E_n）；③ 轨道量子化（r_n = n²r₁，基态轨道半径 r₁ = 0.053 nm）。',
    '能级公式 E_n = −13.6/n² eV 只适用于氢原子（及类氢离子）；负号表示电子被原子核束缚，n 越大能量越高、越接近 0。',
    '基态氢原子的电离能是 13.6 eV：用能量 ≥ 13.6 eV 的光子照射，或加热、放电碰撞，都能使它电离。',
  ],
  [
    '光子能量必须“恰好”等于两能级差：hν = E₃ − E₂ = 1.89 eV（吸收要刚好够，多了少了都不能被吸收；电离后多余能量可成为自由电子动能）。',
    '吸收光子时电子向高能级跃迁（需满足 hν = E_m − E_n）；处于激发态的原子不稳定，会自发向低能级跃迁并放出对应能量的光子。',
    '同一对能级之间，吸收与发射的光子能量相等、波长相同：λ = hc/ΔE —— 所以发射光谱与吸收光谱的谱线位置相同。',
    '注意：656 nm 属于可见光的红光（Hα），它是巴尔末系第一条谱线（n=3 → n=2），不是基态跃迁产生的。',
  ],
  [
    '线系名称由“终态”能级决定：终态相同的一组谱线属于同一个线系；莱曼系（→ n=1）、巴尔末系（→ n=2）、帕邢系（→ n=3）……。',
    '莱曼系波长最短（紫外），巴尔末系位于可见光区，帕邢系位于红外区；每条线系中 n → ∞ 时波长最短，称为线系限（91.2 / 364.7 / 820.6 nm）。',
    '计算时长度单位用 nm、能量用 eV 时，直接用 hc ≈ 1240 eV·nm 最方便：λ(nm) = 1240 / ΔE(eV)。',
    '氢原子光谱是线状光谱而不是连续光谱 —— 这正说明原子的能量是一份一份、分立的（能量量子化）。',
  ],
  [
    '可见光谱带的读数：Hα 656 nm（红）、Hβ 486 nm（蓝绿）、Hγ 434 nm（蓝紫）、Hδ 410 nm（紫）—— 四条都是 n → 2 的跃迁。',
    '巴尔末公式中 R 叫里德伯常量，实验值 R ≈ 1.097×10⁷ m⁻¹；它可由玻尔理论推出：R = 2π²me⁴ / (h³c)（m 为电子质量，e 为元电荷）。',
    '由 1/λ = R(1/2² − 1/n²) 反算：R = 1/[λ(1/4 − 1/n²)]，λ 必须换算成 m；对 4 条谱线分别求 R 再取平均，可减小偶然误差。',
    '玻尔理论成功解释了氢原子光谱的规律，但无法解释谱线的强度、精细结构，也不能处理多电子原子 —— 需要后来的量子力学。',
  ],
]

const CONCLUSION = [
  '玻尔模型认为：氢原子核外电子只能在一系列分立的轨道上运动，对应的能量为 E_n = −13.6/n² eV（n = 1, 2, 3…）：E₁ = −13.6 eV（基态）、E₂ = −3.40 eV、E₃ = −1.51 eV、E₄ = −0.85 eV…；n → ∞ 时 E∞ = 0（电离）。能量只能取分立值 —— 能量量子化。',
  '电子在能级间跃迁时吸收或辐射光子，能量守恒：hν = E_m − E_n。n=2 → 3 吸收 1.89 eV 光子，n=3 → 2 放出 1.89 eV 光子：λ = hc/ΔE = 1240/1.89 ≈ 656 nm（红光，Hα）。光子能量必须恰好等于能级差，因此氢原子只能发出特定波长的光。',
  '氢原子光谱由多个线系组成：终态 n=1 的莱曼系在紫外区（91.2–121.6 nm），终态 n=2 的巴尔末系在可见光区（364.7–656.4 nm，主要 4 条线 Hα 656、Hβ 486、Hγ 434、Hδ 410 nm），终态 n=3 的帕邢系在红外区（820.6–1875 nm）。线系由终态能级决定。',
  `氢原子可见光谱只有 4 条分立亮线：Hδ 410 nm（6→2）、Hγ 434 nm（5→2）、Hβ 486 nm（4→2）、Hα 656 nm（3→2）。由巴尔末公式 1/λ = R(1/2² − 1/n²) 反算得 R ≈ ${(RY.reduce((a, b) => a + b, 0) / 4 / 1e7).toFixed(3)}×10⁷ m⁻¹，与公认值 1.097×10⁷ m⁻¹ 相差不到 0.1% —— 玻尔理论成功解释了氢原子光谱。`,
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
    st.levelsShown = tt >= 0.4 ? Math.min(5, Math.floor((tt - 0.4) / 0.8) + 1) : 0
    st.litE = st.levelsShown >= 1
  } else if (step === 1) {
    const T_IN0 = 0.6
    const T_ABS = 2.2 // 光子到达、被吸收
    const T_UP1 = 2.55 // 向上跃迁完成
    const T_DN0 = 3.5 // 开始向下跃迁
    const T_DN1 = 3.85 // 向下跃迁完成、光子出发
    st.jumpK = tt < T_ABS ? 0 : tt < T_UP1 ? clamp01((tt - T_ABS) / (T_UP1 - T_ABS)) : tt < T_DN0 ? 1 : tt < T_DN1 ? 1 - clamp01((tt - T_DN0) / (T_DN1 - T_DN0)) : 0
    st.photonIn = tt < T_IN0 ? 0 : clamp01((tt - T_IN0) / (T_ABS - T_IN0))
    st.photonOut = clamp01((tt - T_DN1) / 1.8)
    st.stage = tt < T_IN0 ? 'ready' : tt < T_ABS ? 'incoming' : tt < T_UP1 ? 'absorbing' : tt < T_DN0 ? 'excited' : tt < T_DN1 ? 'emitting' : 'emitted'
    st.arrows = tt >= T_ABS && tt < T_DN0 ? 'up' : tt >= T_DN0 ? 'down' : null
    st.nCur = st.jumpK > 0.5 ? 3 : 2
  } else if (step === 2) {
    const REVEAL = [0.5, 2.4, 4.6]
    st.arrowK = REVEAL.map(rt => clamp01((tt - rt) / 0.6))
    st.revealed = REVEAL.filter(rt => tt >= rt).length
    st.active = tt < REVEAL[1] ? 0 : tt < REVEAL[2] ? 1 : 2
  } else {
    const shown = tt >= 0.7 ? Math.min(4, Math.floor((tt - 0.7) / 1.0) + 1) : 0
    st.revealed = tt >= 4.7 ? 4 : shown
    st.formulaP = clamp01((tt - 4.7) / 0.6)
    st.rowsShown = tt >= 5.4 ? Math.max(0, Math.min(4, Math.floor((tt - 5.4) / 0.35) + 1)) : 0
    st.meanR = st.revealed ? RY.slice(0, st.revealed).reduce((a, b) => a + b, 0) / st.revealed : null
  }
  return st
}

function summaryText(step, st) {
  if (step === 0) {
    if (!st.running && !st.done) return '氢原子核外电子只能待在特定轨道上，对应分立的能量值。这些能级怎样分布？点「▶ 演示」'
    if (st.done) return '结论：氢原子能量量子化 —— E_n = −13.6/n² eV：E₁ = −13.6 eV（基态）、E₂ = −3.40 eV、E₃ = −1.51 eV…n→∞ 时 E∞ = 0（电离，电离能 13.6 eV）'
    if (st.levelsShown === 0) return '画出玻尔轨道：电子只能在特定轨道上运动…'
    return `能级逐个亮起（已显示 ${st.levelsShown}/5）：E_n = −13.6/n² eV —— n 越大能量越高、能级越密；n=1 基态最稳定`
  }
  if (step === 1) {
    if (!st.running && !st.done) return '处于 n=2 的氢原子吸收一个 1.89 eV 的光子跃迁到 n=3，随后又回到 n=2。它吸收和放出的光子波长是多少？点「▶ 演示」'
    if (st.stage === 'ready') return '处于 n=2 激发态的氢原子：一个能量 hν = 1.89 eV 的光子（红光，λ = 656 nm）即将射来…'
    if (st.stage === 'incoming') return '光子（hν = 1.89 eV ↔ 656 nm 红光）从右侧射向氢原子…'
    if (st.stage === 'absorbing') return '吸收光子：hν = 1.89 eV = E₃ − E₂ → 电子从 n=2 向上跃迁到 n=3（激发态）'
    if (st.stage === 'excited') return '电子在 n=3 激发态（不稳定，平均停留约 10⁻⁸ s）—— 即将自发跃迁回 n=2，并放出光子…'
    if (st.stage === 'emitting') return '自发辐射：电子从 n=3 跃迁回 n=2，放出能量 hν = E₃ − E₂ = 1.89 eV 的光子'
    return '结论：吸收与发射的光子能量都等于 ΔE = E₃ − E₂ = 1.89 eV，λ = hc/ΔE = 1240/1.89 ≈ 656 nm（红光 Hα）—— 波长由能级差唯一决定'
  }
  if (step === 2) {
    if (!st.running && !st.done && st.revealed === 0) return '氢原子从不同高能级跳回同一个低能级，发出的光属于同一个线系。氢原子光谱有几个线系？各在哪波段？点「▶ 演示」'
    if (st.revealed === 0) return '准备画出各线系的跃迁箭头…'
    if (st.revealed === 1) return '莱曼系（终态 n=1）：n = 2, 3, 4… → 1，波长 91.2–121.6 nm，在紫外区（不可见）；例：2→1 发出 121.6 nm 紫外光'
    if (st.revealed === 2) return '巴尔末系（终态 n=2）：n = 3, 4, 5, 6… → 2，波长 364.7–656.4 nm，落在可见光区：Hα 656（红）、Hβ 486（蓝绿）、Hγ 434（蓝紫）、Hδ 410 nm（紫）'
    return '结论：帕邢系（终态 n=3）在红外区 820.6–1875 nm（不可见）；终态能级决定线系，巴尔末系是氢原子在可见光区唯一的线系'
  }
  if (!st.running && !st.done && st.revealed === 0) return '氢原子放电管发出的光经分光后，可见光区只出现几条分立的亮线。它们是哪些波长？与能级差有什么关系？点「▶ 演示」'
  if (st.revealed === 0) return '分光观测中：暗背景上依次亮起氢原子的谱线…'
  if (st.revealed < 4) return `已出现 ${st.revealed}/4 条谱线：${BALMER.slice(0, st.revealed).map(l => `${l.name} ${l.lambdaNm.toFixed(0)} nm`).join('、')}…`
  const mean = st.meanR
  return `结论：氢原子可见光谱是分立的线状光谱 —— Hα 656（3→2）、Hβ 486（4→2）、Hγ 434（5→2）、Hδ 410 nm（6→2）；反算 R ≈ ${(mean / 1e7).toFixed(3)}×10⁷ m⁻¹，与公认值一致`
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
function hexA(hex, a) {
  const h = hex.replace('#', '')
  const r = parseInt(h.slice(0, 2), 16)
  const g = parseInt(h.slice(2, 4), 16)
  const b = parseInt(h.slice(4, 6), 16)
  return `rgba(${r},${g},${b},${a})`
}
/** 箭头（直线段 + 实心三角头） */
function arrowLine(ctx, x0, y0, x1, y1, color, lw = 2, head = 6) {
  const dx = x1 - x0
  const dy = y1 - y0
  const len = Math.hypot(dx, dy) || 1
  const ux = dx / len
  const uy = dy / len
  const bx = x1 - ux * head
  const by = y1 - uy * head
  ctx.save()
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = lw
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x0, y0)
  ctx.lineTo(bx, by)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(bx - uy * head * 0.5, by + ux * head * 0.5)
  ctx.lineTo(bx + uy * head * 0.5, by - ux * head * 0.5)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}
/** 电子小圆 */
function electronDot(ctx, x, y, { r = 5.2, color = '#1565C0', glow = true } = {}) {
  ctx.save()
  if (glow) {
    const g = ctx.createRadialGradient(x, y, 1, x, y, r * 2.6)
    g.addColorStop(0, 'rgba(21,101,192,0.4)')
    g.addColorStop(1, 'rgba(21,101,192,0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(x, y, r * 2.6, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = color
  ctx.fill()
  ctx.strokeStyle = '#FFFFFF'
  ctx.lineWidth = 1.3
  ctx.stroke()
  ctx.strokeStyle = '#FFFFFF'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(x - r * 0.45, y)
  ctx.lineTo(x + r * 0.45, y)
  ctx.stroke()
  ctx.restore()
}
/** 光子波列：xHead 为波头位置，dir=-1 向左传播（头在左端），dir=+1 向右传播（头在右端） */
function drawPhotonWave(ctx, xHead, dir, yCenter, { color = '#E53935', len = 108, amp = 6.2, lw = 2.2, clock = 0 } = {}) {
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = lw
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.shadowColor = color
  ctx.shadowBlur = 7
  ctx.beginPath()
  const N = 44
  for (let i = 0; i <= N; i++) {
    const u = i / N // 0 = 波头，1 = 波尾
    const x = dir < 0 ? xHead + u * len : xHead - u * len
    const tail = Math.pow(1 - u, 0.7)
    const y = yCenter + amp * Math.sin(u * Math.PI * 2 * 2.5 - clock * 11 * (dir < 0 ? 1 : 1)) * (0.25 + 0.75 * tail) * (0.35 + 0.65 * Math.min(1, u * 6 + 0.3))
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.stroke()
  // 波头小箭头
  ctx.shadowBlur = 0
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(xHead + dir * 7, yCenter)
  ctx.lineTo(xHead - dir * 2, yCenter - 4)
  ctx.lineTo(xHead - dir * 2, yCenter + 4)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

/* ============================================================
 * 步骤 ①：能级（轨道量子化 + 能量量子化）
 * ============================================================ */
const ORB_N = [1, 2, 3, 4]
const ORB_R = n => 14 * Math.pow(n, 1.2) // 14, 32.1, 52.2, 74.6（示意）

function drawStep0(ctx, st) {
  /* 左卡：玻尔轨道 */
  card(ctx, -300, -138, 250, 208)
  lbl(ctx, '玻尔模型：轨道量子化', -288, -124, { fs: 10.4, weight: 800, color: C_PURPLE })
  const cx = -180
  const cy = -26
  // 轨道
  ORB_N.forEach(n => {
    const r = ORB_R(n)
    ctx.save()
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.strokeStyle = n === 1 ? 'rgba(21,101,192,0.55)' : 'rgba(120,144,156,0.55)'
    ctx.lineWidth = n === 1 ? 1.6 : 1.2
    ctx.setLineDash(n === 1 ? [] : [4, 3])
    ctx.stroke()
    ctx.restore()
    // n 标签（右上 45°）
    const lx = cx + r * 0.707
    const ly = cy - r * 0.707
    chipTxt(ctx, `n=${n}`, lx, ly, { fs: 7.2, color: n === 1 ? C_BLUE : '#546E7A', padX: 4 })
  })
  // 原子核
  ctx.save()
  const ng = ctx.createRadialGradient(cx, cy, 1, cx, cy, 12)
  ng.addColorStop(0, 'rgba(198,40,40,0.45)')
  ng.addColorStop(1, 'rgba(198,40,40,0)')
  ctx.fillStyle = ng
  ctx.beginPath()
  ctx.arc(cx, cy, 12, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(cx, cy, 5.2, 0, Math.PI * 2)
  ctx.fillStyle = C_RED
  ctx.fill()
  ctx.strokeStyle = '#FFFFFF'
  ctx.lineWidth = 1.3
  ctx.stroke()
  ctx.strokeStyle = '#FFFFFF'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(cx - 2.4, cy)
  ctx.lineTo(cx + 2.4, cy)
  ctx.moveTo(cx, cy - 2.4)
  ctx.lineTo(cx, cy + 2.4)
  ctx.stroke()
  ctx.restore()
  // 图例（左上角空白处，避免压在轨道上）
  lbl(ctx, '● 原子核 (+e)', -294, -106, { fs: 7.2, color: C_RED, weight: 800 })
  lbl(ctx, '● 电子 e⁻', -294, -93, { fs: 7.2, color: C_BLUE, weight: 800 })
  // 电子（沿 n=1 轨道缓慢运动）
  const ea = -0.9 + st.time * 1.15
  const ex = cx + ORB_R(1) * Math.cos(ea)
  const ey = cy + ORB_R(1) * Math.sin(ea)
  electronDot(ctx, ex, ey, { r: 4.6 })
  lbl(ctx, 'r_n = n² r₁（示意，未按真实比例）', cx, 60, { fs: 7.2, color: '#78909C', align: 'center', weight: 600 })
  void ex
  void ey

  /* 右卡：能级梯 */
  card(ctx, -40, -138, 340, 208)
  lbl(ctx, '能量量子化：E_n = −13.6 / n² eV（示意，纵向间距非按比例）', -28, -124, { fs: 9.2, weight: 800, color: C_PURPLE })
  const rows = [
    { y: 44, n: 'n=1', e: 'E₁ = −13.6 eV（基态）', col: C_BLUE },
    { y: -12, n: 'n=2', e: 'E₂ = −3.40 eV', col: C_PURPLE },
    { y: -50, n: 'n=3', e: 'E₃ = −1.51 eV', col: C_PURPLE },
    { y: -74, n: 'n=4', e: 'E₄ = −0.85 eV', col: C_PURPLE },
    { y: -100, n: 'n=∞', e: 'E∞ = 0 eV（电离）', col: '#546E7A' },
  ]
  rows.forEach((r, i) => {
    if (st.levelsShown <= i) return
    ctx.save()
    ctx.strokeStyle = r.col
    ctx.lineWidth = i === 0 ? 2.6 : 1.9
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(2, r.y)
    ctx.lineTo(128, r.y)
    ctx.stroke()
    ctx.restore()
    lbl(ctx, r.n, -6, r.y, { fs: 9.2, color: r.col, weight: 800, align: 'right' })
    lbl(ctx, r.e, 136, r.y, { fs: 8.8, color: r.col, weight: 700 })
  })
  // 能量轴
  arrowLine(ctx, 284, 46, 284, -108, '#90A4AE', 1.5, 5)
  lbl(ctx, 'E', 284, -116, { fs: 9, color: '#90A4AE', align: 'center', weight: 800 })
  lbl(ctx, 'n 越大能量越高、能级越密；n=1 基态最稳定', -28, 60, { fs: 8.2, color: '#546E7A', weight: 600 })

  threeCards(ctx, [
    { title: '① 轨道量子化', t1: '电子只能在特定轨道上运动（r_n = n²r₁）', color: C_BLUE },
    { title: '② 能量量子化', t1: 'E_n = −13.6/n² eV（n = 1, 2, 3…）', color: C_PURPLE },
    { title: '③ 电离', t1: 'n = ∞ → E = 0；基态电离能 13.6 eV', color: C_ORANGE },
  ])
}

/* ============================================================
 * 步骤 ②：跃迁与光子（2 → 3 吸收 / 3 → 2 发射，Hα 656 nm）
 * ============================================================ */
const LV_Y1 = { inf: -103, 4: -80, 3: -52, 2: 6, 1: 38 }

function drawStep1(ctx, st) {
  /* 左卡：能级跃迁图 */
  card(ctx, -300, -138, 268, 208)
  lbl(ctx, '能级跃迁图（示意）', -288, -124, { fs: 10.2, weight: 800, color: C_PURPLE })
  const rows = [
    { key: 'inf', n: 'n=∞', v: 'E∞ = 0 eV（电离）', col: '#546E7A' },
    { key: 4, n: 'n=4', v: 'E₄ = −0.85 eV', col: C_PURPLE },
    { key: 3, n: 'n=3', v: 'E₃ = −1.51 eV', col: C_PURPLE },
    { key: 2, n: 'n=2', v: 'E₂ = −3.40 eV', col: C_BLUE },
    { key: 1, n: 'n=1', v: 'E₁ = −13.60 eV', col: C_BLUE },
  ]
  rows.forEach(r => {
    const y = LV_Y1[r.key]
    ctx.save()
    ctx.strokeStyle = r.col
    ctx.lineWidth = r.key === 1 ? 2.5 : 1.8
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(-264, y)
    ctx.lineTo(-206, y)
    ctx.stroke()
    ctx.restore()
    lbl(ctx, r.n, -298, y, { fs: 8.4, color: r.col, weight: 800 })
    lbl(ctx, r.v, -200, y, { fs: 8.3, color: r.col, weight: 700 })
  })
  // 跃迁竖直箭头（吸收向上 / 发射向下）
  const y2 = LV_Y1[2]
  const y3 = LV_Y1[3]
  if (st.arrows === 'up') {
    const k = st.stage === 'absorbing' ? clamp01((st.time - 2.2) / 0.35) : 1
    arrowLine(ctx, -222, y2 - 3, -222, y2 - 3 + (y3 + 8 - (y2 - 3)) * k, C_PURPLE, 2.2, 6)
    chipTxt(ctx, '吸收 hν', -222, y2 - 18, { fs: 7.4, color: C_PURPLE, bg: '#FFFFFF', padX: 3 })
  } else if (st.arrows === 'down') {
    const k = st.stage === 'emitting' ? clamp01((st.time - 3.5) / 0.35) : 1
    arrowLine(ctx, -222, y3 + 3, -222, y3 + 3 + (y2 - 8 - (y3 + 3)) * k, C_RED, 2.2, 6)
    chipTxt(ctx, '发射 hν', -222, y2 - 18, { fs: 7.4, color: C_RED, bg: '#FFFFFF', padX: 3 })
  }
  // 电子（n=2 ↔ n=3 之间平滑移动）
  const ey = y2 + (y3 - y2) * st.jumpK
  electronDot(ctx, -236, ey, { r: 5.4 })
  lbl(ctx, st.jumpK > 0.5 ? 'n=3 激发态' : 'n=2 激发态', -236, ey + 14, { fs: 7.4, color: st.jumpK > 0.5 ? C_PURPLE : C_BLUE, align: 'center', weight: 800 })
  lbl(ctx, '能量越高 → 能级越密；n=1 为基态（最稳定）', -288, 60, { fs: 7.8, color: '#546E7A', weight: 600 })

  /* 右上卡：光子 */
  card(ctx, 20, -138, 272, 86)
  lbl(ctx, '光子：hν = E₃ − E₂ = 1.89 eV', 32, -124, { fs: 9.6, weight: 800, color: C_PURPLE })
  ctx.save()
  rr(ctx, 26, -116, 260, 58, 6)
  ctx.clip()
  const wy = -88
  if (st.stage === 'ready') {
    drawPhotonWave(ctx, 132, -1, wy, { color: '#E53935', len: 108, clock: st.time })
    lbl(ctx, '红光 λ = 656 nm（Hα）', 172, -66, { fs: 7.8, color: '#C62828', align: 'center', weight: 700 })
  } else if (st.stage === 'incoming') {
    const xh = 282 - 152 * st.photonIn
    drawPhotonWave(ctx, xh, -1, wy, { color: '#E53935', len: 108, clock: st.time })
    chipTxt(ctx, '吸收 hν = 1.89 eV', 196, -66, { fs: 7.8, color: C_PURPLE, bg: 'rgba(243,229,245,0.96)' })
  } else if (st.stage === 'absorbing') {
    const g = ctx.createRadialGradient(128, wy, 1, 128, wy, 30)
    g.addColorStop(0, 'rgba(229,57,53,0.5)')
    g.addColorStop(1, 'rgba(229,57,53,0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(128, wy, 30, 0, Math.PI * 2)
    ctx.fill()
    lbl(ctx, '光子被吸收！', 150, wy, { fs: 9.6, color: C_PURPLE, weight: 800 })
    lbl(ctx, 'hν = 1.89 eV = E₃ − E₂', 150, -68, { fs: 7.8, color: '#6A1B9A', align: 'center', weight: 700 })
  } else if (st.stage === 'excited') {
    lbl(ctx, 'n=3 激发态（不稳定）', 156, wy - 2, { fs: 10, color: C_PURPLE, align: 'center', weight: 800 })
    lbl(ctx, '平均停留约 10⁻⁸ s → 即将自发跃迁', 156, -68, { fs: 7.8, color: '#546E7A', align: 'center', weight: 700 })
  } else if (st.stage === 'emitting') {
    lbl(ctx, '自发辐射：放出光子…', 156, wy, { fs: 9.6, color: C_RED, align: 'center', weight: 800 })
  } else {
    const xh = 128 + 164 * st.photonOut
    drawPhotonWave(ctx, xh, 1, wy, { color: '#E53935', len: 108, clock: st.time })
    chipTxt(ctx, '发射 hν = 1.89 eV（656 nm 红光）', 180, -66, { fs: 7.8, color: C_RED, bg: 'rgba(255,235,238,0.96)' })
  }
  ctx.restore()

  /* 右下卡：能量账 */
  card(ctx, 20, -42, 272, 112)
  lbl(ctx, '能量账：hν = E高 − E低', 32, -28, { fs: 9.6, weight: 800, color: C_TEAL })
  if (st.time >= 0.9) lbl(ctx, 'E₃ = −1.51 eV，E₂ = −3.40 eV', 32, -8, { fs: 8.6, color: INK, weight: 700 })
  if (st.time >= 2.2) lbl(ctx, 'ΔE = E₃ − E₂ = −1.51 − (−3.40) = 1.89 eV', 32, 12, { fs: 8.6, color: C_PURPLE, weight: 800 })
  if (st.time >= 3.4) lbl(ctx, 'λ = hc / ΔE = 1240 eV·nm ÷ 1.89 eV ≈ 656 nm', 32, 32, { fs: 8.6, color: C_RED, weight: 800 })
  if (st.time >= 4.6) lbl(ctx, '同一对能级：吸收与发射的光子波长相同（Hα 红光）', 32, 52, { fs: 8.2, color: C_BLUE, weight: 700 })

  threeCards(ctx, [
    { title: '① 吸收光子 → 向上跃迁', t1: 'hν 必须恰为 E₃ − E₂ = 1.89 eV', color: C_BLUE },
    { title: '② 自发辐射 → 向下跃迁', t1: 'hν = E₃ − E₂ → λ = hc/ΔE ≈ 656 nm', color: C_RED },
    { title: '③ 跃迁条件', t1: 'hν = E_m − E_n；波长由能级差唯一决定', color: C_PURPLE },
  ])
}

/* ============================================================
 * 步骤 ③：三个线系（莱曼 / 巴尔末 / 帕邢）
 * ============================================================ */
const LV_Y2 = { 1: 46, 2: -10, 3: -44, 4: -66, 5: -80, inf: -100 }
const SERIES_DEF = [
  { name: '莱曼系', nLo: 1, col: SER_COL[0], band: '紫外', range: `${LIM[0].toFixed(1)}–${T21.lambdaNm.toFixed(1)} nm（不可见）`, ex: '例 2→1：λ = 121.6 nm（莱曼α）', nHis: [2, 3, 4, 5, 'inf'], right: { title: '莱曼系（终态 n=1）', l2: 'n = 2, 3, 4 … → n = 1', l3: '紫外 91.2–121.6 nm · 例 2→1：121.6 nm' } },
  { name: '巴尔末系', nLo: 2, col: SER_COL[1], band: '可见', range: `${LIM[1].toFixed(1)}–${H_ALPHA.lambdaNm.toFixed(1)} nm（可见光区）`, ex: '4 条可见线：Hα 656 / Hβ 486 / Hγ 434 / Hδ 410 nm', nHis: [3, 4, 5, 'inf'], right: { title: '巴尔末系（终态 n=2）', l2: 'n = 3, 4, 5, 6 … → n = 2', l3: '可见 364.7–656.4 nm（Hα 656 ~ Hδ 410）' } },
  { name: '帕邢系', nLo: 3, col: SER_COL[2], band: '红外', range: `${LIM[2].toFixed(1)}–${PASCHEN[0]?.lambdaNm ? PASCHEN[0].lambdaNm.toFixed(0) : '1875'} nm（不可见）`, ex: '例 4→3：λ = 1875 nm', nHis: [4, 5, 'inf'], right: { title: '帕邢系（终态 n=3）', l2: 'n = 4, 5, 6 … → n = 3', l3: '红外 820.6–1875 nm · 例 4→3：1875 nm' } },
]

function drawStep2(ctx, st) {
  /* 左卡：能级跃迁图 + 图例 */
  card(ctx, -300, -138, 380, 208)
  lbl(ctx, '能级跃迁：终态决定线系', -288, -124, { fs: 10.2, weight: 800, color: C_PURPLE })
  // 能级线
  const rows = [
    { key: 1, n: 'n=1', v: '−13.60 eV' },
    { key: 2, n: 'n=2', v: '−3.40 eV' },
    { key: 3, n: 'n=3', v: '−1.51 eV' },
    { key: 4, n: 'n=4', v: '−0.85 eV' },
    { key: 5, n: 'n=5', v: '−0.54 eV' },
    { key: 'inf', n: 'n=∞', v: '0 eV' },
  ]
  rows.forEach(r => {
    const y = LV_Y2[r.key]
    ctx.save()
    ctx.strokeStyle = r.key === 1 ? C_BLUE : '#78909C'
    ctx.lineWidth = r.key === 1 ? 2.4 : 1.6
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(-294, y)
    ctx.lineTo(-210, y)
    ctx.stroke()
    ctx.restore()
    lbl(ctx, r.n, -206, y, { fs: 7.8, color: r.key === 1 ? C_BLUE : '#546E7A', weight: 800 })
    lbl(ctx, r.v, -184, y, { fs: 7.6, color: '#546E7A', weight: 700 })
  })
  // 三个线系的跃迁箭头
  const colX = [-280, -258, -236]
  SERIES_DEF.forEach((sd, si) => {
    const k = st.arrowK[si]
    if (k <= 0.01) return
    const yLo = LV_Y2[sd.nLo]
    const yEnd = yLo - 6
    const x = colX[si]
    sd.nHis.forEach(nh => {
      const yStart = LV_Y2[nh] + 2
      const yTip = yStart + (yEnd - yStart) * k
      if (yTip - yStart < 4) return
      arrowLine(ctx, x, yStart, x, yTip, sd.col, 1.9, 5)
    })
  })
  // 图例
  SERIES_DEF.forEach((sd, si) => {
    const y0 = -110 + si * 48
    const on = st.arrowK[si] > 0.2
    rr(ctx, -128, y0, 196, 42, 7)
    ctx.fillStyle = on ? hexA(sd.col, 0.09) : '#FBFCFE'
    ctx.fill()
    ctx.strokeStyle = on ? sd.col : '#E1E8EF'
    ctx.lineWidth = on ? 1.6 : 1.1
    ctx.stroke()
    // 色线样例
    ctx.save()
    ctx.strokeStyle = on ? sd.col : '#B0BEC5'
    ctx.lineWidth = 3
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(-120, y0 + 12)
    ctx.lineTo(-108, y0 + 12)
    ctx.stroke()
    ctx.restore()
    lbl(ctx, `${sd.name}（n → ${sd.nLo}）`, -103, y0 + 11, { fs: 8.6, color: on ? sd.col : '#90A4AE', weight: 800 })
    lbl(ctx, sd.band + ' · ' + sd.range, -120, y0 + 24, { fs: 7.2, color: on ? '#37474F' : '#90A4AE', weight: 700 })
    lbl(ctx, sd.ex, -120, y0 + 35, { fs: 7.1, color: on ? '#546E7A' : '#B0BEC5', weight: 600 })
  })
  lbl(ctx, '每条线系 n→∞ 时波长最短（线系限 91.2 / 364.7 / 820.6 nm）', -288, 60, { fs: 7.8, color: '#546E7A', weight: 600 })

  /* 右列：三个线系卡片 */
  SERIES_DEF.forEach((sd, si) => {
    const y = -138 + si * 70
    const on = st.arrowK[si] > 0.2
    card(ctx, 92, y, 208, 66, { fill: on ? hexA(sd.col, 0.07) : '#FBFCFE', stroke: on ? sd.col : '#DDE5ED', lw: on ? 1.8 : 1.2 })
    // 左侧色条
    rr(ctx, 92, y, 5, 66, 2.5)
    ctx.fillStyle = on ? sd.col : '#CFD8DC'
    ctx.fill()
    lbl(ctx, sd.right.title, 104, y + 14, { fs: 9.0, color: on ? sd.col : '#607D8B', weight: 800 })
    // 波段徽章
    const bg = sd.band === '紫外' ? '#F3E5F5' : sd.band === '可见' ? '#E8F5E9' : '#FBE9E7'
    const tc = sd.band === '紫外' ? '#6A1B9A' : sd.band === '可见' ? '#2E7D32' : '#BF360C'
    chipTxt(ctx, sd.band, 276, y + 14, { fs: 7.6, color: on ? tc : '#90A4AE', bg: on ? bg : '#F5F7F9', padX: 5 })
    lbl(ctx, sd.right.l2, 104, y + 32, { fs: 7.8, color: '#455A64', weight: 700 })
    lbl(ctx, sd.right.l3, 104, y + 49, { fs: 7.2, color: on ? '#263238' : '#90A4AE', weight: 700 })
  })

  threeCards(ctx, [
    { title: '① 终态决定线系', t1: '→n=1 莱曼系、→n=2 巴尔末系、→n=3 帕邢系', color: C_PURPLE, fs: 7.2 },
    { title: '② 巴尔末系在可见光区', t1: '4 条可见线：656 / 486 / 434 / 410 nm', color: C_TEAL, fs: 7.4 },
    { title: '③ 线系限（n → ∞）', t1: '最短波长：91.2 / 364.7 / 820.6 nm', color: C_ORANGE, fs: 7.4 },
  ])
}

/* ============================================================
 * 步骤 ④：氢原子线状光谱（Hα Hβ Hγ Hδ + 巴尔末公式反算 R）
 * ============================================================ */
function drawStep3(ctx, st) {
  /* 顶部暗色谱带卡 */
  card(ctx, -300, -138, 596, 130, { fill: '#0B1118', stroke: '#2A3B48', lw: 1.4 })
  lbl(ctx, '氢原子发射光谱（可见区 350–700 nm）', -286, -124, { fs: 10.6, weight: 800, color: '#E3F2FD' })
  chipTxt(ctx, '线状光谱 · 分立的亮线', 228, -124, { fs: 8, color: '#FFE082', bg: 'rgba(255,224,130,0.12)' })
  const sx = nm => -270 + ((nm - 350) / 350) * 540
  // 谱带底
  rr(ctx, -270, -96, 540, 38, 3)
  ctx.fillStyle = '#04070A'
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,150,175,0.55)'
  ctx.lineWidth = 1
  ctx.stroke()
  // 波长刻度
  for (let nm = 350; nm <= 700; nm += 50) {
    const x = sx(nm)
    ctx.strokeStyle = 'rgba(160,190,215,0.6)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(x, -58)
    ctx.lineTo(x, -53)
    ctx.stroke()
    lbl(ctx, `${nm}`, x, -41, { fs: 7.2, color: nm >= 380 && nm <= 700 ? wavelengthColor(nm) : '#90A4AE', align: 'center', weight: 700 })
  }
  lbl(ctx, 'nm', 278, -41, { fs: 6.6, color: '#90A4AE', weight: 700 })
  // 分立亮线
  BALMER.forEach((ln, i) => {
    if (st.revealed <= i) return
    const x = sx(ln.lambdaNm)
    const t0 = 0.7 + i * 1.0
    const grow = clamp01((st.time - t0) / 0.45)
    const hh = 19 * grow
    ctx.save()
    ctx.shadowColor = hexA(ln.color, 0.95)
    ctx.shadowBlur = 11
    rr(ctx, x - 2.4, -77 - hh, 4.8, Math.max(0.01, hh * 2), 2)
    ctx.fillStyle = ln.color
    ctx.fill()
    ctx.shadowBlur = 0
    rr(ctx, x - 0.9, -77 - hh + 2, 1.8, Math.max(0.01, hh * 2 - 4), 0.9)
    ctx.fillStyle = 'rgba(255,255,255,0.85)'
    ctx.fill()
    ctx.restore()
    chipTxt(ctx, `${ln.name} ${ln.lambdaNm.toFixed(0)}`, x, -105, { fs: 7.8, color: HM[ln.name], bg: 'rgba(12,22,32,0.92)', padX: 4 })
  })
  // 巴尔末公式行
  if (st.formulaP > 0) {
    ctx.save()
    ctx.globalAlpha = st.formulaP
    lbl(ctx, '巴尔末公式：1/λ = R (1/2² − 1/n²)　（n = 3, 4, 5, 6 …；R ≈ 1.097×10⁷ m⁻¹）', -286, -18, { fs: 9.6, weight: 800, color: '#FFE082' })
    ctx.restore()
  }

  /* 左下卡：反算 R 的方法 */
  card(ctx, -300, 0, 356, 68)
  lbl(ctx, '由谱线反算里德伯常量 R', -288, 13, { fs: 9.6, weight: 800, color: C_PURPLE })
  if (st.formulaP > 0) lbl(ctx, '1/λ = R(1/2² − 1/n²) → R = 1 / [λ (1/4 − 1/n²)]', -288, 29, { fs: 8.4, color: INK, weight: 700 })
  if (st.time >= 5.2) lbl(ctx, 'Hα 3→2：R = 1/[6.564×10⁻⁷ × (1/4 − 1/9)] ≈ 1.097×10⁷ m⁻¹', -288, 43, { fs: 8.0, color: C_RED, weight: 800 })
  if (st.time >= 6.4) lbl(ctx, '4 条谱线反算 R 的平均值与公认值 1.097×10⁷ m⁻¹ 一致（偏差 < 0.1%）', -288, 57, { fs: 7.6, color: '#2E7D32', weight: 700 })

  /* 右下卡：逐条反算表 */
  card(ctx, 64, 0, 236, 68)
  lbl(ctx, '反算结果（4 条谱线）', 76, 12, { fs: 9.2, weight: 800, color: C_TEAL })
  lbl(ctx, '谱线', 76, 24, { fs: 6.8, color: '#78909C', weight: 700 })
  lbl(ctx, 'λ / nm', 114, 24, { fs: 6.8, color: '#78909C', weight: 700 })
  lbl(ctx, 'n→2', 162, 24, { fs: 6.8, color: '#78909C', weight: 700 })
  lbl(ctx, 'R / 10⁷ m⁻¹', 196, 24, { fs: 6.8, color: '#78909C', weight: 700 })
  BALMER.forEach((ln, i) => {
    if (st.rowsShown <= i) return
    const y = 34.5 + i * 8.4
    lbl(ctx, ln.name, 76, y, { fs: 7.2, color: HM[ln.name], weight: 800 })
    lbl(ctx, ln.lambdaNm.toFixed(1), 114, y, { fs: 7.0, color: '#37474F', weight: 700 })
    lbl(ctx, `${ln.nHi}→2`, 164, y, { fs: 7.0, color: '#37474F', weight: 700 })
    lbl(ctx, (RY[i] / 1e7).toFixed(3), 200, y, { fs: 7.0, color: '#2E7D32', weight: 800 })
  })

  threeCards(ctx, [
    { title: '① 线状光谱（分立）', t1: '仅特定波长：656 / 486 / 434 / 410 nm', color: C_RED, fs: 7.4 },
    { title: '② 玻尔理论解释', t1: 'hν = E_m − E_n → λ = hc/ΔE（巴尔末系 n→2）', color: C_PURPLE, fs: 7.0 },
    { title: '③ 意义与局限', t1: '成功解释氢光谱；无法解释谱线强度、多电子原子', color: C_TEAL, fs: 7.0 },
  ])
}

/* ============================================================
 * 场景总装
 * ============================================================ */
function drawScene(ctx, R, st, step) {
  const W = R.W
  const H = R.H
  ctx.fillStyle = '#F8FAFC'
  ctx.fillRect(-W / 2, -H / 2, W, H)
  const sky = ctx.createLinearGradient(0, -190, 0, 120)
  sky.addColorStop(0, '#F3EEFB')
  sky.addColorStop(1, '#F9FCFE')
  ctx.fillStyle = sky
  ctx.fillRect(-310, -190, 620, 310)

  lbl(ctx, '玻尔氢原子能级与光谱 · 实验演示', -300, -177, { color: INK, fs: 15, weight: 800 })
  tag(ctx, -300, -166, STEPS[step].name, { bg: '#F3E5F5', stroke: '#CE93D8', color: '#6A1B9A', fs: 10.2, h: 21 })

  if (step === 0) drawStep0(ctx, st)
  else if (step === 1) drawStep1(ctx, st)
  else if (step === 2) drawStep2(ctx, st)
  else drawStep3(ctx, st)

  /* 底部总结胶囊（长句自动缩字号） */
  const sum = summaryText(step, st)
  ctx.save()
  ctx.font = `700 10.5px ${FONT}`
  const rawW = ctx.measureText(sum).width
  const sumFs = rawW + 30 > 586 ? Math.max(6.6, (10.5 * (586 - 30)) / rawW) : 10.5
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
export default function BohrScene() {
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

      const key = `${s.step}|${st.done ? 'd' : st.running ? 'r' : 'i'}|${st.levelsShown || 0}|${st.stage || ''}|${st.nCur || 0}|${st.revealed || 0}|${st.rowsShown || 0}|${st.formulaP || 0}`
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
    '▶ 演示：氢原子能级：E_n = −13.6/n² eV',
    '▶ 演示：吸收 1.89 eV 光子跃迁，再放出 656 nm 红光',
    '▶ 演示：三个线系：莱曼（紫外）· 巴尔末（可见）· 帕邢（红外）',
    '▶ 演示：氢原子线状光谱 → 巴尔末公式反算 R',
  ]
  const PRIMARY_RUN = [
    '正在演示：能级逐个亮起…',
    '正在演示：吸收光子 → 跃迁到 n=3 → 自发辐射…',
    '正在演示：莱曼系 → 巴尔末系 → 帕邢系…',
    '正在演示：谱线亮起 → 反算 R…',
  ]
  const primaryLabel = !s.run ? PRIMARY_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]

  const liveItems = step === 0
    ? [
      [compact ? '能级' : '能级公式', '−13.6/n² eV', C_PURPLE],
      ['基态', '−13.6 eV', C_BLUE],
      [compact ? '电离能' : '电离能（n→∞）', '13.6 eV', C_ORANGE],
    ]
    : step === 1
      ? [
        ['跃迁', st.nCur === 3 ? 'n=2 → 3' : st.stage === 'emitted' ? 'n=3 → 2' : 'n=2 ⇄ 3', C_BLUE],
        [compact ? '光子能量' : '光子能量 hν', '1.89 eV', C_PURPLE],
        [compact ? '波长' : '波长 λ = hc/ΔE', '656 nm 红', C_RED],
      ]
      : step === 2
        ? [
          ['活跃线系', st.revealed ? `${['莱曼', '巴尔末', '帕邢'][st.revealed - 1]}（${st.revealed}/3）` : '—', C_PURPLE],
          [compact ? '巴尔末' : '巴尔末系（可见）', '365–656 nm', C_TEAL],
          compact
            ? ['最短 λ', '91.2 nm', C_ORANGE]
            : ['莱曼紫外 / 帕邢红外', '91–122 / 821–1875', C_ORANGE],
        ]
        : [
          [compact ? '谱线' : '已现谱线', `${st.revealed}/4 条`, C_BLUE],
          [compact ? 'R 均值' : '反算 R 均值', st.meanR ? `${(st.meanR / 1e7).toFixed(3)}×10⁷` : '—', C_TEAL],
          [compact ? '公认 R' : '公认值 R', compact ? '1.097×10⁷' : '1.097×10⁷ m⁻¹', C_ORANGE],
        ]

  const footNote = compact
    ? `hc ≈ 1240 eV·nm · R ≈ 1.097×10⁷ m⁻¹（反算均值 ${(RY.reduce((a, b) => a + b, 0) / 4 / 1e7).toFixed(3)}×10⁷）`
    : 'hc ≈ 1240 eV·nm · E_n = −13.6/n² eV · R = 1.097×10⁷ m⁻¹（实测反算均值 ' + (RY.reduce((a, b) => a + b, 0) / 4 / 1e7).toFixed(3) + '×10⁷ m⁻¹）'
  const title = '玻尔氢原子能级与光谱'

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
        <NbBohrLab key={labKey} />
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
                <div style={styles.panelTitle}>⚛ 玻尔氢原子能级与光谱</div>
                <div style={styles.panelSub}>能级量子化 · 跃迁与光子 · 线状光谱 · 巴尔末公式</div>
              </div>
              <span style={styles.badge}>高二基础</span>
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
                  <b style={{ color, ...(compact ? { fontSize: v.length > 8 ? 9 : 10, whiteSpace: 'nowrap' } : null) }}>{v}</b>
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