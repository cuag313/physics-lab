/**
 * comptonModel.js — 「康普顿散射」物理模型（纯函数，可单测）
 *
 * 康普顿散射：X 射线光子与石墨（碳）中近似静止的“自由电子”发生弹性碰撞。
 *   Δλ = λ′ − λ₀ = λc (1 − cosθ)，  λc = h/(mₑc) = 2.42631 pm（电子的康普顿波长）
 *   θ = 0° → Δλ = 0；θ = 60° → Δλ = 0.5λc；θ = 90° → Δλ = λc；θ = 180° → Δλ = 2λc（最大）
 * 能量守恒：hν₀ = hν′ + Eₖ   （Eₖ 为反冲电子动能）
 *   E′ = hc/λ′，  E′ = E₀ / [1 + (E₀/mₑc²)(1 − cosθ)]
 * 动量守恒：p₀ = p′ + pₑ（矢量）→ 电子反冲动量 pₑ 与反冲角 φ
 *   tanφ = p′ sinθ / (p₀ − p′ cosθ)，  p₀ = E₀/c，p′ = E′/c（单位 keV/c 时数值等于 keV）
 *   pₑc = √(T² + 2T·mₑc²)
 * 康普顿公式只含 θ，与入射波长 λ₀ 无关 → Δλ 对 (1−cosθ) 作图是过原点的直线，斜率 = λc。
 * 非相干（康普顿）散射的角分布由 Klein–Nishina 公式描述：
 *   dσ/dΩ ∝ (λ′/λ)² (λ′/λ + λ/λ′ − sin²θ)，相对 θ=0 的比值见 kleinNishinaRatio。
 */
export const H_PLANCK = 6.62607015e-34 // J·s
export const M_E = 9.1093837015e-31 // kg
export const C = 299792458 // m/s
export const E_CHARGE = 1.602176634e-19 // C
export const MEC2_KEV = 510.99895 // mₑc² (keV)
export const HC_KEV_PM = 1239.841984 // hc (keV·pm)：λ[pm] = 1239.84 / E[keV]
export const THETA_MIN = 0
export const THETA_MAX = 180
export const THETA_DEFAULT = 90
export const THETA_PRESETS = [0, 30, 60, 90, 120, 180]

/** 常用 X/γ 射线源（波长 pm） */
export const SOURCES = {
  mo: { key: 'mo', name: '钼靶 X 射线（Mo Kα）', lambdaPm: 71.08, note: '17.44 keV' },
  cu: { key: 'cu', name: '铜靶 X 射线（Cu Kα）', lambdaPm: 154.18, note: '8.04 keV' },
  cs: { key: 'cs', name: '¹³⁷Cs γ 光子（662 keV）', lambdaPm: 1.873, note: '662 keV' },
}
/** 本实验台用钼靶 X 射线：λ₀ = 71.08 pm（17.44 keV），与康普顿 1923 年实验用的 Mo Kα 同一波段 */
export const LAMBDA0_MO_PM = SOURCES.mo.lambdaPm

/** 电子的康普顿波长 λc = h/(mₑc)（pm） */
export function lambdaC() {
  return (H_PLANCK / (M_E * C)) * 1e12
}

/** 把散射角限制在 [0, 180]°；非法值回退到默认 90° */
export function clampTheta(deg) {
  const x = Number(deg)
  if (!Number.isFinite(x)) return THETA_DEFAULT
  return Math.max(THETA_MIN, Math.min(THETA_MAX, x))
}

/** 光子能量 E = hc/λ（keV），λ 单位 pm */
export function energyFromLambda(lambdaPm) {
  return HC_KEV_PM / lambdaPm
}
/** 光子波长 λ = hc/E（pm），E 单位 keV */
export function lambdaFromEnergy(eKeV) {
  return HC_KEV_PM / eKeV
}

/** 康普顿频移 Δλ = λc (1 − cosθ)（pm） */
export function comptonShift(thetaDeg) {
  const th = clampTheta(thetaDeg)
  const rad = (th * Math.PI) / 180
  return lambdaC() * (1 - Math.cos(rad))
}

/**
 * 康普顿散射完整结果（θ 单位度，lambdaPm 入射波长 pm）
 * 返回：Δλ、λ′、E₀、E′、Eₖ、电子反冲动量 pₑc、反冲角 φ、电子 γ/β、相对频移、能量守恒自检差
 */
export function comptonScatter(thetaDeg, lambdaPm = LAMBDA0_MO_PM) {
  const th = clampTheta(thetaDeg)
  const rad = (th * Math.PI) / 180
  const lc = lambdaC()
  const dLambdaPm = lc * (1 - Math.cos(rad))
  const lambdaPrimePm = lambdaPm + dLambdaPm
  const eInKeV = energyFromLambda(lambdaPm)
  const eOutKeV = energyFromLambda(lambdaPrimePm)
  const keKeV = eInKeV - eOutKeV
  // 动量（keV/c）：p₀ = E₀，p′ = E′；电子动量 = |p₀ − p′|（矢量差）
  const px = eInKeV - eOutKeV * Math.cos(rad)
  const py = -eOutKeV * Math.sin(rad) // 散射光子向 +y 出射，电子向 −y 反冲
  const peKeVc = Math.hypot(px, py)
  const peFromKinetic = Math.sqrt(Math.max(0, keKeV * keKeV + 2 * keKeV * MEC2_KEV))
  const phiDeg = peKeVc > 1e-9 ? (Math.atan2(-py, px) * 180) / Math.PI : 0
  const gammaE = 1 + keKeV / MEC2_KEV
  const betaE = Math.sqrt(Math.max(0, 1 - 1 / (gammaE * gammaE)))
  return {
    thetaDeg: th,
    lambdaPm,
    dLambdaPm,
    lambdaPrimePm,
    eInKeV,
    eOutKeV,
    keKeV,
    peKeVc,
    peFromKinetic,
    phiDeg,
    gammaE,
    betaE,
    relativeShift: dLambdaPm / lambdaPm,
    energyCheck: eOutKeV + keKeV - eInKeV,
  }
}

/** 反冲角：tanφ = cot(θ/2) / (1 + E₀/(mₑc²))，θ→0 时 φ→90°，θ=180° 时 φ=0° */
export function recoilAngleDeg(thetaDeg, lambdaPm = LAMBDA0_MO_PM) {
  const th = clampTheta(thetaDeg)
  if (th <= 1e-9 || th >= 180 - 1e-9) return 0
  const e0 = energyFromLambda(lambdaPm)
  const eps = e0 / MEC2_KEV
  const rad = (th * Math.PI) / 180
  const tanPhi = 1 / Math.tan(rad / 2) / (1 + eps)
  return (Math.atan(tanPhi) * 180) / Math.PI
}

/** Klein–Nishina 微分散射截面角分布的相对值（相对 θ=0 归一化为 1） */
export function kleinNishinaRatio(thetaDeg, lambdaPm = LAMBDA0_MO_PM) {
  const th = clampTheta(thetaDeg)
  const rad = (th * Math.PI) / 180
  const r = comptonScatter(th, lambdaPm)
  const k = r.lambdaPrimePm / lambdaPm // λ′/λ
  const val = k * k * (k + 1 / k - Math.sin(rad) * Math.sin(rad))
  return val / 2
}

/** 在不同散射角下的偏移表（供绘图/教学表） */
export function shiftTable(lambdaPm = LAMBDA0_MO_PM) {
  return [0, 30, 45, 60, 90, 120, 150, 180].map(th => {
    const r = comptonScatter(th, lambdaPm)
    return {
      thetaDeg: th,
      oneMinusCos: 1 - Math.cos((th * Math.PI) / 180),
      dLambdaPm: r.dLambdaPm,
      lambdaPrimePm: r.lambdaPrimePm,
      eOutKeV: r.eOutKeV,
      keKeV: r.keKeV,
      phiDeg: r.phiDeg,
    }
  })
}

/**
 * 过原点最小二乘拟合：y = k·x（数据 (x, y) = (1−cosθ, Δλ)）
 * 返回斜率 k、最大残差 maxResid、数据点个数 n
 */
export function fitThroughOrigin(points) {
  let sxy = 0
  let sxx = 0
  for (const p of points) {
    sxy += p.x * p.y
    sxx += p.x * p.x
  }
  const slope = sxx > 0 ? sxy / sxx : 0
  let maxResid = 0
  for (const p of points) maxResid = Math.max(maxResid, Math.abs(p.y - slope * p.x))
  return { slope, maxResid, n: points.length }
}

/** 把散射角采样为 (1−cosθ, Δλ) 点列（Tab1 第④步线性拟合用） */
export function shiftPoints(lambdasPm = [30, 60, 90, 120, 180], lambdaPm = LAMBDA0_MO_PM) {
  return lambdasPm.map(th => {
    const rad = (th * Math.PI) / 180
    return { thetaDeg: th, x: 1 - Math.cos(rad), y: comptonScatter(th, lambdaPm).dLambdaPm }
  })
}