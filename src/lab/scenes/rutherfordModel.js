/**
 * rutherfordModel.js — 「卢瑟福 α 粒子散射实验」物理模型（纯函数，单位统一在注释中写明）
 *
 * 物理口径：
 *   α 粒子：电荷 +2e，质量约 4 u；金原子核：Z = 79，金原子半径 1.44×10⁻¹⁰ m
 *   金：ρ = 19.3 g/cm³，M = 197 g/mol → 原子数密度 n = ρN_A/M = 5.90×10²⁸ m⁻³；厚度 t = 1 μm 时面密度 n·t = 5.90×10²² m⁻²
 *   库仑散射（卢瑟福散射）：
 *     对心最近距离  D = k·(2e)(Ze)/E_k = 2kZe²/E_k
 *     散射角        tan(θ/2) = D/(2b)        （b 为瞄准距离/碰撞参数）
 *     微分截面      dσ/dΩ = (D/4)² / sin⁴(θ/2)
 *     偏转角 > θ 的比例（单次散射近似）  f(θ) = n·t·π·b(θ)² = n·t·π·(D/2)²·cot²(θ/2)
 *   测量计数率：固定探测屏面积与立体角时，N(θ) ∝ dσ/dΩ ∝ 1/sin⁴(θ/2)（与能量无关的形状）；以 10° 处 120000 次/分 归一化
 *   计数服从泊松统计（poissonSample），UI 按 60 s 计数窗口折算
 */
export const E_CHARGE = 1.602e-19 // C
export const K_E = 8.99e9 // N·m²/C²
export const MEV_J = 1.602e-13 // 1 MeV → J
export const ALPHA_Z = 2
export const GOLD_Z = 79
export const GOLD_A = 197
export const GOLD_RHO_G_CM3 = 19.3
export const N_A = 6.022e23
export const GOLD_N = 5.90e28 // atoms / m³（ρN_A/M ≈ 5.90×10²⁸）
export const ATOMIC_RADIUS_AU = 1.44e-10 // m（金原子半径 0.144 nm）
export const FOIL_THICKNESS_UM = 1.0
export const FOIL_NT = GOLD_N * FOIL_THICKNESS_UM * 1e-6 // atoms / m²（1 μm 金箔）
export const ALPHA_ENERGY_MEV = 5.0 // 默认 α 粒子动能（放射源 ~5 MeV）
export const ALPHA_MASS_KG = 6.64e-27 // 4.0015 u

export const THETA_MIN = 10
export const THETA_MAX = 150
export const THETA_STEP = 1
export const THETA_DEFAULT = 45
export const COUNT_WINDOW_S = 60 // 每次计数的真实时长（秒）
export const RUN_DURATION = 5.0 // 动画压缩时长（秒，代表 60 s 计数窗口）
export const RATE_REF_THETA = 10
export const RATE_REF = 120000 // 10° 处计数率（次/分，相对标度）
export const SCREEN_HALF_ANGLE = 4 // 探测屏对金箔张角的一半（°），仅用于画布示意

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))

/** 对心最近距离 D = 2kZe²/E_k，返回 m */
export function closestApproach(Z = GOLD_Z, E_MeV = ALPHA_ENERGY_MEV) {
  const E = Math.max(1e-6, E_MeV) * MEV_J
  return (2 * K_E * Z * E_CHARGE * E_CHARGE) / E
}
/** 对心最近距离，单位 fm（1 fm = 10⁻¹⁵ m） */
export function closestApproachFm(Z = GOLD_Z, E_MeV = ALPHA_ENERGY_MEV) {
  return closestApproach(Z, E_MeV) * 1e15
}

/** 散射角 θ（度）：tan(θ/2) = D/(2b)；b ≤ 0 视为对心碰撞 → 180°；b → ∞ → 0° */
export function scatterAngle(Z, E_MeV, b_m) {
  if (!(b_m > 0)) return 180
  const D = closestApproach(Z, E_MeV)
  return (2 * Math.atan(D / (2 * b_m)) * 180) / Math.PI
}

/** 给定散射角 θ（度，0<θ≤180）反求瞄准距离 b（m）：b = (D/2)·cot(θ/2) */
export function impactParameter(Z, E_MeV, thetaDeg) {
  const t = clamp(thetaDeg, 1e-6, 180)
  const half = ((t / 2) * Math.PI) / 180
  return (closestApproach(Z, E_MeV) / 2) / Math.tan(half)
}

/** 卢瑟福微分截面 dσ/dΩ = (D/4)²/sin⁴(θ/2)，单位 m²/sr；θ ∈ (0, 180] */
export function dsigmaDomega(Z, E_MeV, thetaDeg) {
  const t = clamp(thetaDeg, 1e-3, 180)
  const s = Math.sin(((t / 2) * Math.PI) / 180)
  return Math.pow(closestApproach(Z, E_MeV) / 4, 2) / Math.pow(s, 4)
}

/** 偏转角 > θ 的 α 粒子占入射粒子的比例（单次散射近似，n·t 取 FOIL_NT） */
export function fractionBeyond(Z, E_MeV, thetaDeg, thicknessUm = FOIL_THICKNESS_UM) {
  const b = impactParameter(Z, E_MeV, clamp(thetaDeg, 1e-3, 180))
  const nt = GOLD_N * thicknessUm * 1e-6
  return clamp(nt * Math.PI * b * b, 0, 1)
}

/** 相对计数率 N(θ)/N(θ_ref) = [sin(θ_ref/2)/sin(θ/2)]⁴ */
export function relativeRate(thetaDeg, refDeg = RATE_REF_THETA) {
  const t = clamp(thetaDeg, 1, 180)
  const s = Math.sin(((t / 2) * Math.PI) / 180)
  const s0 = Math.sin(((refDeg / 2) * Math.PI) / 180)
  return Math.pow(s0 / s, 4)
}

/** 计数率期望（次 / 60 s 窗口）：以 θ=10° 处 RATE_REF 归一化，N(θ) ∝ 1/sin⁴(θ/2) */
export function countRate(thetaDeg) {
  return RATE_REF * relativeRate(thetaDeg, RATE_REF_THETA)
}

/** 检验 1/sin⁴(θ/2) 的“常数”：N(θ)·sin⁴(θ/2)；理论上与 θ 无关，应为常数 RATE_REF·sin⁴(5°) ≈ 6.9 */
export const SIN4_CONST = RATE_REF * Math.pow(Math.sin((RATE_REF_THETA / 2 * Math.PI) / 180), 4)
export function sin4Const(thetaDeg, count) {
  const s = Math.sin(((clamp(thetaDeg, 1, 180) / 2) * Math.PI) / 180)
  return count * Math.pow(s, 4)
}

/** 泊松抽样：λ<30 用 Knuth 连乘；λ≥30 用正态近似（含连续性修正）。rng 可注入（测试用） */
export function poissonSample(lambda, rng = Math.random) {
  if (!(lambda > 0)) return 0
  if (lambda < 30) {
    const L = Math.exp(-lambda)
    let k = 0
    let p = 1
    do {
      k++
      p *= rng()
    } while (p > L)
    return k - 1
  }
  const u1 = Math.max(rng(), 1e-12)
  const u2 = rng()
  const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2)
  return Math.max(0, Math.round(lambda + Math.sqrt(lambda) * z))
}

/** 筛选出可参与 1/sin⁴ 检验的记录（计数 > 0 且 ≥3 组）：返回 { n, mean, maxDev, ok } */
export function sin4Check(records) {
  const pts = records.filter(r => r.count > 0)
  if (pts.length < 3) return null
  const cs = pts.map(r => sin4Const(r.theta, r.count))
  const mean = cs.reduce((a, b) => a + b, 0) / cs.length
  const maxDev = Math.max(...cs.map(c => Math.abs(c - mean) / mean))
  return { n: pts.length, mean, maxDev, ok: true }
}