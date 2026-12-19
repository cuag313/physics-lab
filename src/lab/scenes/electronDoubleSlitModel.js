/**
 * electronDoubleSlitModel.js — 「电子双缝干涉（波粒二象性）」物理模型（纯函数）
 *
 * 口径：
 *   电子经电压 U 加速（由静止）：动能 eU = p²/(2mₑ) → p = √(2 mₑ e U) → 德布罗意波长 λ = h / p = h / √(2 mₑ e U)
 *   双缝干涉（缝距 d、缝宽 a、缝到屏距离 L）的电子落点概率密度（|ψ|²，归一化到峰值 1）：
 *     I(y) = cos²(π d y / (λL)) · sinc²(π a y / (λL))      —— 干涉项 × 单缝衍射包络
 *   相邻明纹间距：Δy = λL / d
 *   相干 vs 路径探测（思想实验）：若每个电子都被“标记”了从哪条缝通过，干涉项消失，
 *     I_wp(y) = ½ [ sinc²(π a (y − d/2) / (λL)) + sinc²(π a (y + d/2) / (λL)) ]  —— 两单缝强度非相干叠加（无条纹）
 *   屏幕只显示局部放大视野 y ∈ [−VIEW_HALF_UM, +VIEW_HALF_UM] = ±100 μm（实际条纹间距 ~ 十几 μm，肉眼可见需放大）。
 *   非相对论近似（10 kV 时 v ≈ 0.2c，λ 误差 < 1%，课本口径）。
 *
 *   模型内所有量：U (V)、d (μm)、a (μm)、L (m)、y (μm)、λ (pm)、Δy (μm)。
 */
export const H_PLANCK = 6.626e-34 // J·s
export const M_ELECTRON = 9.109e-31 // kg
export const E_CHARGE = 1.602e-19 // C

export const U_MIN = 1000 // V
export const U_MAX = 10000 // V
export const U_DEFAULT = 5000 // V
export const U_STEP = 500 // V
export const D_OPTIONS = [0.5, 1.0, 2.0] // 双缝缝距（μm）
export const D_DEFAULT = 1.0 // μm
export const L_DEFAULT = 1.0 // 双缝到屏距离（m）
export const SLIT_WIDTH_UM = 0.2 // 单缝缝宽 a（μm）
export const VIEW_HALF_UM = 100 // 荧光屏显示视野半宽（μm）
export const N_TARGET = 3000 // 一次完整累积的电子数
export const RUN_DUR = 12 // 累积 3000 个电子的慢动演示时长（s）
export const SLOW_T = 2.0 // 开头慢速逐个发射的时长（s）
export const SLOW_RATE = 4 // 慢速阶段发射速率（个/s）

export const clampU = U => Math.max(U_MIN, Math.min(U_MAX, Math.round(U / U_STEP) * U_STEP))

/** 电子经 U 加速后的速度（m/s，非相对论） */
export function electronSpeed(U) {
  if (!(U > 0)) return 0
  return Math.sqrt((2 * E_CHARGE * U) / M_ELECTRON)
}

/** 电子动量 p = √(2 mₑ e U)（kg·m/s） */
export function electronMomentum(U) {
  if (!(U > 0)) return 0
  return Math.sqrt(2 * M_ELECTRON * E_CHARGE * U)
}

/** 德布罗意波长 λ = h/p，单位 pm（U ≤ 0 → 0） */
export function deBrogliePm(U) {
  if (!(U > 0)) return 0
  return (H_PLANCK / electronMomentum(U)) * 1e12
}

/** 相邻明纹间距 Δy = λL/d，单位 μm（d 用 μm，L 用 m） */
export function fringeSpacingUm(U, dUm = D_DEFAULT, L = L_DEFAULT) {
  if (!(U > 0) || !(dUm > 0) || !(L > 0)) return 0
  const lamM = H_PLANCK / electronMomentum(U)
  return (lamM * L) / (dUm * 1e-6) * 1e6
}

/** sinc(x) = sin x / x（x→0 时为 1） */
export function sinc(x) {
  if (Math.abs(x) < 1e-9) return 1
  return Math.sin(x) / x
}

/** λL 乘积，单位 μm² */
function lamLUm2(U, L) {
  if (!(U > 0) || !(L > 0)) return 0
  const lamUm = (H_PLANCK / electronMomentum(U)) * 1e6
  return lamUm * (L * 1e6)
}

/** 双缝同时开放（不观测路径）的概率密度 I(y) = cos²(πdy/λL)·sinc²(πay/λL)，峰值 1 */
export function interferenceIntensity(yUm, U, dUm = D_DEFAULT, aUm = SLIT_WIDTH_UM, L = L_DEFAULT) {
  const lamL = lamLUm2(U, L)
  if (!(lamL > 0) || !(dUm > 0)) return 0
  const c = Math.cos((Math.PI * dUm * yUm) / lamL)
  const s = sinc((Math.PI * aUm * yUm) / lamL)
  const v = c * c * s * s
  return v > 1 ? 1 : v
}

/** 观测了路径（或挡住一条缝）后的概率密度：两单缝强度非相干叠加，峰值 1，无干涉条纹 */
export function incoherentIntensity(yUm, U, dUm = D_DEFAULT, aUm = SLIT_WIDTH_UM, L = L_DEFAULT) {
  const lamL = lamLUm2(U, L)
  if (!(lamL > 0) || !(dUm > 0)) return 0
  const s1 = sinc((Math.PI * aUm * (yUm - dUm / 2)) / lamL)
  const s2 = sinc((Math.PI * aUm * (yUm + dUm / 2)) / lamL)
  const v = 0.5 * (s1 * s1 + s2 * s2)
  return v > 1 ? 1 : v
}

/** 统一入口：whichPath=false → 干涉图样；true → 路径已探测（无条纹） */
export function intensityAt(yUm, U, dUm = D_DEFAULT, whichPath = false, aUm = SLIT_WIDTH_UM, L = L_DEFAULT) {
  return whichPath ? incoherentIntensity(yUm, U, dUm, aUm, L) : interferenceIntensity(yUm, U, dUm, aUm, L)
}

/** 确定性 PRNG（mulberry32） */
export function mulberry32(seed) {
  let a = seed >>> 0
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** 由参数决定默认种子：同参数 → 同点云（保证可复现） */
export function cloudSeed(U, dUm = D_DEFAULT, whichPath = false) {
  return (Math.round(U) * 31 + Math.round(dUm * 10) * 7 + (whichPath ? 1009 : 17)) >>> 0
}

/**
 * 生成 n 个电子在荧光屏上的落点 y（μm，范围 ±VIEW_HALF_UM）。
 * 方法：拒绝采样 —— y ~ 均匀(−100, 100)，以概率 I(y)/Imax 接受（I 已归一化到峰值 1）。
 * 想定顺序即“逐个到达”的顺序：取前 k 个就是前 k 个电子的落点。
 */
export function makeElectronCloud({ U = U_DEFAULT, dUm = D_DEFAULT, whichPath = false, n = N_TARGET, seed, aUm = SLIT_WIDTH_UM, L = L_DEFAULT } = {}) {
  const rnd = mulberry32(seed == null ? cloudSeed(U, dUm, whichPath) : seed)
  const ys = new Float64Array(Math.max(0, n))
  let i = 0
  let guard = 0
  const maxGuard = n * 400 + 20000
  while (i < n && guard < maxGuard) {
    guard++
    const y = (rnd() * 2 - 1) * VIEW_HALF_UM
    const p = intensityAt(y, U, dUm, whichPath, aUm, L)
    if (rnd() < p) {
      ys[i] = y
      i++
    }
  }
  return ys.length === i ? ys : ys.slice(0, i)
}

/**
 * 累积发射曲线：t 秒时已经落到屏上的电子数（0..n）。
 * 慢动示意：前 SLOW_T 秒每秒 SLOW_RATE 个（可以看出“一个一个来”），之后加速到 dur 秒时达到 n。
 */
export function electronsAt(t, dur = RUN_DUR, n = N_TARGET) {
  if (!(t > 0)) return 0
  if (t >= dur) return n
  const tSlowEnd = Math.min(SLOW_T, dur)
  const nSlowEnd = Math.min(n, Math.floor(SLOW_RATE * tSlowEnd))
  if (t <= SLOW_T) return Math.min(n, Math.floor(SLOW_RATE * t))
  const frac = (t - tSlowEnd) / (dur - tSlowEnd)
  return Math.min(n, Math.round(nSlowEnd + (n - nSlowEnd) * Math.pow(frac, 1.8)))
}

/** 一个点时段的长度（s），用于检查累积进度 */
export function emitProgress(t, dur = RUN_DUR, n = N_TARGET) {
  return electronsAt(t, dur, n) / n
}

/**
 * 由落点 y 序列（μm）估计条纹间距（周期拟合 / 周期图法）：
 *  P(T) = |Σ exp(i·2π y_k / T)|²，在 [minDy, maxDy] 内找使 P 最大的 T（步长 step μm）。
 * 点数太少（< 50）返回 null。
 */
export function estimateFringeSpacingUm(ys, { minDy = 4, maxDy = 100, step = 0.25 } = {}) {
  if (!ys || ys.length < 50) return null
  const n = ys.length
  let bestT = null
  let bestP = -1
  for (let T = minDy; T <= maxDy + 1e-9; T += step) {
    let re = 0
    let im = 0
    const w = (2 * Math.PI) / T
    for (let k = 0; k < n; k++) {
      const a = w * ys[k]
      re += Math.cos(a)
      im += Math.sin(a)
    }
    const P = re * re + im * im
    if (P > bestP) {
      bestP = P
      bestT = T
    }
  }
  return bestT
}

/** 点云对比度（条纹可见度）：在 [−span, span] 内取直方图，V = (max − min) / (max + min) */
export function fringeVisibility(ys, { spanUm = 40, bins = 20 } = {}) {
  if (!ys || ys.length < 20) return 0
  const hist = new Array(bins).fill(0)
  for (let k = 0; k < ys.length; k++) {
    const y = ys[k]
    if (y < -spanUm || y >= spanUm) continue
    const b = Math.min(bins - 1, Math.floor(((y + spanUm) / (2 * spanUm)) * bins))
    hist[b]++
  }
  const max = Math.max(...hist)
  const min = Math.min(...hist)
  return max + min > 0 ? (max - min) / (max + min) : 0
}