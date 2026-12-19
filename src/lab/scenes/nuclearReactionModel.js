/**
 * nuclearReactionModel.js — 「核裂变与核聚变模拟」物理模型（纯函数，无 React 依赖，可单测）
 *
 * 一、两个核反应（质量取原子质量，单位 u；1 u 对应能量 u·c² = 931.494 MeV，取 931.494）
 *   裂变：²³⁵U + ¹n → ¹⁴¹Ba + ⁹²Kr + 3 ¹n
 *     反应物 235.04393 + 1.008665 = 236.052595 u；生成物 140.91441 + 91.92616 + 3×1.008665 = 235.866565 u
 *     Δm = 0.186030 u → ΔE = Δm·c² = 173.29 MeV（本裂变道；不同裂变产物通道约 170–210 MeV，教材常取平均约 200 MeV）
 *     质量数守恒 235+1 = 141+92+3 = 236；电荷数守恒 92 = 56+36 = 92
 *   聚变：²H + ³H → ⁴He + ¹n
 *     2.014102 + 3.016049 = 5.030151 u；4.002603 + 1.008665 = 5.011268 u
 *     Δm = 0.018883 u → ΔE = 17.59 MeV（其中 ⁴He 带走约 3.5 MeV，中子带走约 14.1 MeV）
 *     质量数守恒 2+3 = 4+1 = 5；电荷数守恒 1+1 = 2
 *
 * 二、比结合能曲线（典型核素，MeV/核子，核素数据标准值）
 *     轻核 ²H 1.11、⁴He 7.07；中等核 ⁵⁶Fe 8.79、⁶²Ni 8.795（最大）；重核 ²³⁵U 7.59、²³⁸U 7.57。
 *     裂变产物 ¹⁴¹Ba 8.33、⁹²Kr 8.51 均比重核 ²³⁵U 更稳定 → 裂变放能；轻核聚变成 ⁴He 也向更稳定方向 → 放能。
 *
 * 三、链式反应（教学简化模型，Tab2 实验台与 Tab1 步骤②共用）
 *     每次裂变放出 3 个中子；每个中子引起下一代裂变的概率 p = k_eff / 3。
 *     k_eff = (m / m_c)·(1 − 0.9·r)    m_c = 52 kg（裸球高浓 ²³⁵U 的临界质量约 52 kg）；r ∈ [0,1] 控制棒插入深度。
 *       m < m_c、r = 0：k < 1 次临界（中子泄漏多，链式反应不能自持 → 熄灭）
 *       m = m_c、r = 0：k = 1 临界（恰好自持）
 *       m > m_c、r = 0：k > 1 超临界（裂变数逐代剧增）
 *       插入控制棒（碳化硼 B₄C 吸收中子）→ k 减小；插到底吸收 90%，任何质量都变为次临界。
 *     代数演化（含恒定中子源 S = 6 个中子/代）：
 *       F(0) = 二项抽样(source, p)；F(g+1) = 二项抽样(3·F(g) + source, p)
 *     期望：E[F(g)] = 2k·(1 − k^(g+1)) / (1 − k)（k ≠ 1）；k = 1 时 E[F(g)] = 2(g+1)（随中子源线性缓增）。
 *       k < 1：F(g) → 2k/(1−k) 稳态有限值（次临界装置放入中子源：计数率稳定在有限值）；
 *       k = 1：去掉中子源后 F 恒定（自持）；有中子源时每代 +2（线性）；
 *       k > 1：F(g) ∝ k^g 指数增长。
 *     随机抽样由固定种子 mulberry32 驱动：同参数同种子结果完全可复现。
 */
export const U_MEV = 931.494
export const MEV_TO_J = 1.602176634e-13
export const KG_PER_U = 1.6605390666e-27
export const AVOGADRO = 6.02214076e23
export const COAL_J_PER_KG = 2.93e7 // 标准煤热值 ≈ 29.3 MJ/kg

/* ---------------- 核反应与质量亏损 ---------------- */
export const FISSION = {
  key: 'fission',
  name: '铀-235 裂变',
  equation: '²³⁵U + ¹n → ¹⁴¹Ba + ⁹²Kr + 3¹n',
  reactants: [
    { sym: '²³⁵U', a: 235, z: 92, m: 235.04393 },
    { sym: '¹n', a: 1, z: 0, m: 1.008665 },
  ],
  products: [
    { sym: '¹⁴¹Ba', a: 141, z: 56, m: 140.91441 },
    { sym: '⁹²Kr', a: 92, z: 36, m: 91.92616 },
    { sym: '¹n', a: 1, z: 0, m: 1.008665, count: 3 },
  ],
}

export const FUSION = {
  key: 'fusion',
  name: '氘氚聚变',
  equation: '²H + ³H → ⁴He + ¹n',
  reactants: [
    { sym: '²H', a: 2, z: 1, m: 2.014102 },
    { sym: '³H', a: 3, z: 1, m: 3.016049 },
  ],
  products: [
    { sym: '⁴He', a: 4, z: 2, m: 4.002603 },
    { sym: '¹n', a: 1, z: 0, m: 1.008665 },
  ],
}

export function countOf(p) {
  return p.count || 1
}

/** 质量亏损、释放能量与守恒校验 */
export function analyzeReaction(r) {
  const sum = list => list.reduce((s, p) => s + p.m * countOf(p), 0)
  const aSum = list => list.reduce((s, p) => s + p.a * countOf(p), 0)
  const zSum = list => list.reduce((s, p) => s + p.z * countOf(p), 0)
  const mReact = sum(r.reactants)
  const mProd = sum(r.products)
  const dmU = mReact - mProd
  const eMeV = dmU * U_MEV
  const eJ = eMeV * MEV_TO_J
  // 每千克“燃料”（按反应物总质量计）完全反应释放的能量
  const kgPerReaction = mReact * KG_PER_U
  const reactionsPerKg = 1 / kgPerReaction
  const ePerKgJ = reactionsPerKg * eJ
  const ePerKgMeV = reactionsPerKg * eMeV
  return {
    key: r.key,
    name: r.name,
    equation: r.equation,
    mReact,
    mProd,
    dmU,
    dmKg: dmU * KG_PER_U,
    eMeV,
    eJ,
    aLeft: aSum(r.reactants),
    aRight: aSum(r.products),
    zLeft: zSum(r.reactants),
    zRight: zSum(r.products),
    aOk: aSum(r.reactants) === aSum(r.products),
    zOk: zSum(r.reactants) === zSum(r.products),
    kgPerReaction,
    reactionsPerKg,
    ePerKgJ,
    ePerKgMeV,
    coalKgEq: ePerKgJ / COAL_J_PER_KG,
  }
}

export const FISSION_ANALYSIS = analyzeReaction(FISSION)
export const FUSION_ANALYSIS = analyzeReaction(FUSION)

/** 裂变（本演示道）每次释放的能量（MeV），Tab2 累计能量使用 */
export const FISSION_E_MEV = FISSION_ANALYSIS.eMeV

/* ---------------- 比结合能曲线 ---------------- */
export const BE_DATA = [
  { a: 2, sym: '²H', be: 1.112 },
  { a: 3, sym: '³H', be: 2.827 },
  { a: 4, sym: '⁴He', be: 7.074 },
  { a: 6, sym: '⁶Li', be: 5.332 },
  { a: 9, sym: '⁹Be', be: 6.463 },
  { a: 12, sym: '¹²C', be: 7.68 },
  { a: 14, sym: '¹⁴N', be: 7.476 },
  { a: 16, sym: '¹⁶O', be: 7.976 },
  { a: 20, sym: '²⁰Ne', be: 8.032 },
  { a: 24, sym: '²⁴Mg', be: 8.26 },
  { a: 28, sym: '²⁸Si', be: 8.448 },
  { a: 32, sym: '³²S', be: 8.493 },
  { a: 40, sym: '⁴⁰Ca', be: 8.551 },
  { a: 48, sym: '⁴⁸Ti', be: 8.723 },
  { a: 56, sym: '⁵⁶Fe', be: 8.79 },
  { a: 62, sym: '⁶²Ni', be: 8.795 },
  { a: 70, sym: '⁷⁰Zn', be: 8.735 },
  { a: 84, sym: '⁸⁴Kr', be: 8.717 },
  { a: 92, sym: '⁹²Kr', be: 8.513 },
  { a: 100, sym: '¹⁰⁰Mo', be: 8.604 },
  { a: 120, sym: '¹²⁰Sn', be: 8.505 },
  { a: 132, sym: '¹³²Xe', be: 8.426 },
  { a: 141, sym: '¹⁴¹Ba', be: 8.326 },
  { a: 144, sym: '¹⁴⁴Nd', be: 8.32 },
  { a: 197, sym: '¹⁹⁷Au', be: 7.916 },
  { a: 208, sym: '²⁰⁸Pb', be: 7.867 },
  { a: 232, sym: '²³²Th', be: 7.615 },
  { a: 235, sym: '²³⁵U', be: 7.591 },
  { a: 238, sym: '²³⁸U', be: 7.57 },
]
export const BE_A_MAX = 240
export const BE_V_MAX = 9.5
// 比结合能最大的是 ⁶²Ni（8.795 MeV/核子），⁵⁶Fe 紧随其后（8.79）；中学教材曲线常标“铁附近最高”
export const BE_PEAK = BE_DATA.reduce((m, d) => (d.be > m.be ? d : m), BE_DATA[0])
export const BE_FE56 = BE_DATA.find(d => d.sym === '⁵⁶Fe')
export function beOf(sym) {
  const d = BE_DATA.find(x => x.sym === sym)
  return d ? d.be : null
}

/* ---------------- 链式反应（教学简化模型） ---------------- */
export const CRITICAL_MASS_KG = 52 // 裸球高浓 ²³⁵U 临界质量约 52 kg
export const MASS_OPTIONS = [26, 52, 78] // 0.5 m_c / m_c / 1.5 m_c
export const NEUTRONS_PER_FISSION = 3
export const ROD_ABSORPTION = 0.9 // 控制棒插到底吸收 90% 的中子
export const SOURCE_S = 6 // 中子源每代注入的中子数（教学设定）
export const MAX_GEN = 12 // 演示代数 0..12
export const GEN_DUR = 1.2 // 屏显每代时长（慢动示意，秒）

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

/** 有效增殖系数 k_eff：massKg 铀块质量、rod 控制棒插入深度 0..1 */
export function kEff(massKg, rod = 0) {
  const q = Math.max(0, massKg) / CRITICAL_MASS_KG
  const r = clamp(rod, 0, 1)
  return q * (1 - ROD_ABSORPTION * r)
}

/** 按 k_eff 判定状态：次临界（熄灭）/ 临界（自持）/ 超临界（激增） */
export function regimeOf(k) {
  if (k < 1 - 1e-9) return { key: 'sub', short: '次临界', label: '次临界 → 熄灭', desc: 'k < 1：中子不断被吸收、泄漏，链式反应不能自持，几代后熄灭' }
  if (k <= 1 + 1e-9) return { key: 'crit', short: '临界', label: '临界 → 自持', desc: 'k = 1：每代裂变产生的 3 个中子平均恰好有 1 个引起下一代裂变，链式反应恰好自持' }
  return { key: 'super', short: '超临界', label: '超临界 → 激增', desc: 'k > 1：裂变数逐代成倍增长，链式反应急剧进行（核弹或失控堆芯）' }
}

/** 中止时对超临界功率的判定上限（防止 UI 数值爆炸；g ≤ 12、k ≤ 1.5 时理论期望 < 1200 次，不会触发） */
export function mulberry32(a) {
  let t = a >>> 0
  return function rng() {
    t += 0x6d2b79f5
    let r = Math.imul(t ^ (t >>> 15), t | 1)
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61)
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

function binomial(n, p, rng) {
  if (p <= 0 || n <= 0) return 0
  if (p >= 1) return n
  let c = 0
  for (let i = 0; i < n; i++) if (rng() < p) c++
  return c
}

/** 第 g 代裂变数的理论期望（含源 S） */
export function expectedFissions(k, g, source = SOURCE_S) {
  const a = (source * k) / NEUTRONS_PER_FISSION // E[F(0)] = source·p
  if (Math.abs(k - 1) < 1e-9) return a * (g + 1)
  return (a * (1 - Math.pow(k, g + 1))) / (1 - k)
}

/**
 * 模拟 0..maxGen 代的链式反应（随机二项抽样，固定种子可复现）。
 * 返回 { k, p, regime, gens:[{ g, fissions, emitted, cumFissions, cumEnergyMeV, cumEnergyJ }], totalFissions, totalEnergyMeV, totalEnergyJ, peak }
 */
export function simulateChain({ massKg, rod = 0, seed = 1, maxGen = MAX_GEN, source = SOURCE_S }) {
  const k = kEff(massKg, rod)
  const p = clamp(k / NEUTRONS_PER_FISSION, 0, 1)
  const rng = mulberry32((seed >>> 0) || 1)
  const gens = []
  let F = binomial(source, p, rng)
  let cum = 0
  for (let g = 0; g <= maxGen; g++) {
    cum += F
    gens.push({
      g,
      fissions: F,
      emitted: F * NEUTRONS_PER_FISSION,
      cumFissions: cum,
      cumEnergyMeV: cum * FISSION_E_MEV,
      cumEnergyJ: cum * FISSION_E_MEV * MEV_TO_J,
    })
    if (g < maxGen) {
      const avail = F * NEUTRONS_PER_FISSION + source
      F = binomial(avail, p, rng)
    }
  }
  const last = gens[gens.length - 1]
  const peak = gens.reduce((m, x) => Math.max(m, x.fissions), 0)
  return {
    k,
    p,
    regime: regimeOf(k),
    gens,
    maxGen,
    totalFissions: cum,
    totalEnergyMeV: last.cumEnergyMeV,
    totalEnergyJ: last.cumEnergyJ,
    peak,
  }
}

/** 常用质量（kg）对应的相对临界质量倍数 q = m / m_c */
export function massFactor(massKg) {
  return massKg / CRITICAL_MASS_KG
}