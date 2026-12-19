/**
 * relativityModel.js — 「狭义相对论初步：时间膨胀与长度收缩」物理模型（纯函数，可单测）
 *
 * 两条基本假设：① 相对性原理 ② 光速不变原理（真空光速 c 与光源/观察者的运动无关）
 * 洛伦兹因子：γ = 1 / √(1 − β²)，β = v/c
 * 时间膨胀：Δt = γ·Δτ（Δτ 为固有时：在事件同地发生的惯性系中测得）
 * 长度收缩：L = L₀ / γ（L₀ 为固有长度：在物体静止的惯性系中测得；只沿运动方向收缩）
 * 同时性的相对性：车厢中点闪光 → 地面系看后门先收到（Δt = γβL₀/c）
 * 质能关系：E₀ = m₀c²，E = γm₀c²，Eₖ = (γ − 1)m₀c²
 */

export const C = 299792458 // 真空光速 m/s
export const BETA_MIN = 0
export const BETA_MAX = 0.999
export const BETA_STEP = 0.001
export const BETA_DEFAULT = 0.6

/** 常用教学速度档（v/c） */
export const BETA_PRESETS = [0.1, 0.5, 0.6, 0.8, 0.9, 0.99]

/** 把 β 限制在 [BETA_MIN, BETA_MAX]；非法值回退到默认 */
export function clampBeta(b) {
  const x = Number(b)
  if (!Number.isFinite(x)) return BETA_DEFAULT
  return Math.max(BETA_MIN, Math.min(BETA_MAX, x))
}

/** 洛伦兹因子 γ = 1/√(1−β²) */
export function gammaOf(beta) {
  const b = clampBeta(beta)
  return 1 / Math.sqrt(1 - b * b)
}

/** 由速度 v（m/s）求 β 与 γ */
export function fromSpeed(v) {
  const beta = Math.min(BETA_MAX, Math.abs(Number(v) || 0) / C)
  return { beta, gamma: gammaOf(beta) }
}

/** 时间膨胀：固有时 Δτ(s) → 实验室测得 Δt = γ·Δτ */
export function timeDilation(dt0, beta) {
  const gamma = gammaOf(beta)
  return { beta: clampBeta(beta), gamma, dt: gamma * dt0 }
}

/** 长度收缩：固有长度 L0(m) → 实验室测得 L = L₀/γ */
export function lengthContraction(L0, beta) {
  const gamma = gammaOf(beta)
  return { beta: clampBeta(beta), gamma, L: L0 / gamma }
}

/** 低速近似：γ − 1 ≈ β²/2 */
export function gammaMinusOneApprox(beta) {
  const b = clampBeta(beta)
  return (b * b) / 2
}

/** 相对论能量（m0 为静质量 kg） */
export function restEnergy(m0) {
  return m0 * C * C
}
export function totalEnergy(m0, beta) {
  return gammaOf(beta) * m0 * C * C
}
export function kineticEnergy(m0, beta) {
  return (gammaOf(beta) - 1) * m0 * C * C
}

/**
 * 同时性的相对性 —— 车厢中点闪光（地面参考系，闪光发出瞬间车厢中点在原点 x=0, t=0）
 * 车厢固有长度 L0，以 v=βc 沿 +x 运动。车厢系中光同时到达两端（各用 L0/(2c)）。
 * 地面系中：车尾迎着光运动、车头背着光运动（光速仍为 c）：
 *   t后 = γ(1−β)·L0/(2c)，x后 = −c·t后
 *   t前 = γ(1+β)·L0/(2c)，x前 = +c·t前
 *   先后差 Δt = t前 − t后 = γβL0/c > 0（后门先收到）
 */
export function simultaneityFlash(beta, L0 = 100) {
  const b = clampBeta(beta)
  const gamma = gammaOf(b)
  const tau = L0 / (2 * C) // 车厢系中光到两端的用时
  const tRear = gamma * (1 - b) * tau
  const tFront = gamma * (1 + b) * tau
  return {
    beta: b,
    gamma,
    L: L0 / gamma, // 地面系测得的车厢长度
    tau, // 车厢系：同时到达的用时
    tRear,
    tFront,
    xRear: -C * tRear, // 地面系：后门接光位置
    xFront: C * tFront, // 地面系：前门接光位置
    dt: tFront - tRear, // 地面系：前门比后门晚到的时间 = γβL0/c
    rearFirst: tRear < tFront,
  }
}

/**
 * 光钟：两镜相距 h（沿运动垂直方向，固有长度不收缩）。
 * 车厢系：光上下往返一次用时 Δτ₀ = 2h/c（固有时）
 * 地面系：光走斜线（√(h²+(vΔt/2)²) 为半程），Δt = γΔτ₀ = 2h/(c√(1−β²))
 */
export function lightClock(h, beta) {
  const b = clampBeta(beta)
  const g = gammaOf(b)
  const tau0 = (2 * h) / C // 固有时（s）
  const dt = g * tau0 // 地面系周期（s）
  const halfX = (b * C * dt) / 2 // 半程水平位移 = γβh
  const halfPath = Math.hypot(h, halfX) // 半程斜线光程 = γh
  return { beta: b, gamma: g, h, tau0, dt, halfX, halfPath, ratio: halfPath / h }
}

/**
 * μ 子实验：宇宙射线 μ 子在高空 10 km 产生，以 0.998c 飞向地面。
 * 静止寿命 τ₀ = 2.2 μs。地面系：寿命膨胀 γτ₀，穿越 10 km 用时 H0/(βc)；
 * μ 子系：大气层厚度收缩为 H0/γ，穿越用时 H0/(γβc)（与地面系测得的 固有时 相同）。
 * 存活率（指数衰变律 P = e^(−t/τ)）两种算法结果一致；无相对论时 P0 = e^(−H0/(βcτ₀)) 几乎为 0。
 */
export const MUON = {
  tau0Us: 2.2,
  beta: 0.998,
  H0Km: 10,
}

export function muonExperiment(beta = MUON.beta, H0Km = MUON.H0Km, tau0Us = MUON.tau0Us) {
  const b = clampBeta(beta)
  const g = gammaOf(b)
  const H0 = H0Km * 1000 // m
  const tau0 = tau0Us * 1e-6 // s
  const labLifetime = g * tau0 // 地面系测得的 μ 子寿命
  const labTravel = H0 / (b * C) // 地面系：穿越 10 km 用时
  const shipThickness = H0 / g // μ 子系：大气层收缩后的厚度（m）
  const shipTravel = shipThickness / (b * C) // μ 子系：用时（= labTravel/γ）
  const probRel = Math.exp(-labTravel / labLifetime) // 相对论存活率
  const probClassical = Math.exp(-labTravel / tau0) // 经典（不膨胀）存活率
  return {
    beta: b,
    gamma: g,
    tau0Us,
    H0Km,
    labLifetimeUs: labLifetime * 1e6,
    labTravelUs: labTravel * 1e6,
    shipThicknessKm: shipThickness / 1000,
    shipThicknessM: shipThickness,
    shipTravelUs: shipTravel * 1e6,
    probRel,
    probClassical,
    // 两种算法应给出同一存活率（自检用）
    consistent: Math.abs(probRel - Math.exp(-shipTravel / tau0)) < 1e-12,
  }
}

/** γ 曲线采样（供绘图/教学表）：β 从 0 到 0.999 */
export function gammaTable() {
  return [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 0.95, 0.99, 0.999].map(b => ({
    beta: b,
    gamma: gammaOf(b),
  }))
}

/** 1 kg 物质在不同 β 下的总能量、静能、动能（J） */
export function energyTable(m0 = 1) {
  return [0, 0.1, 0.5, 0.6, 0.8, 0.9, 0.99, 0.999].map(b => {
    const g = gammaOf(b)
    return {
      beta: b,
      gamma: g,
      rest: m0 * C * C,
      total: g * m0 * C * C,
      kinetic: (g - 1) * m0 * C * C,
    }
  })
}

/**
 * 双生子佯谬/旅行者号简化：以 β 匀速往返距离 D（单程，光年）后返回。
 * 地球系用时 t地 = 2D/(βc)；飞船系固有时 τ船 = t地/γ（忽略加速段）。
 */
export function twinTrip(DLy = 4, beta = 0.8) {
  const b = clampBeta(beta)
  const g = gammaOf(b)
  // 光年 ÷ c = 年（用光年作长度单位时，光速 = 1 光年/年）
  const tEarth = (2 * DLy) / b // 年
  const tShip = tEarth / g
  return { beta: b, gamma: g, DLy, tEarthYr: tEarth, tShipYr: tShip, diffYr: tEarth - tShip }
}

/** μ 子数存活曲线（0..H0Km 高度）：P(h) = 到达 h 处存活比例 */
export function muonSurvivalAt(hKm, beta = MUON.beta, tau0Us = MUON.tau0Us) {
  const b = clampBeta(beta)
  const g = gammaOf(b)
  const tau0 = tau0Us * 1e-6
  const tLab = (hKm * 1000) / (b * C) // 地面系：从产生点飞行 h 距离用时
  return {
    rel: Math.exp(-tLab / (g * tau0)),
    classical: Math.exp(-tLab / tau0),
  }
}