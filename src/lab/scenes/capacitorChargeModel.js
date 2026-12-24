/**
 * capacitorChargeModel.js — 「电容器的电容」唯一物理来源（电学第 17 项 / 高中电磁学第 4 项）
 *
 * 实验口径（人教版必修三 · 第十章第 4 节 + 学生实验「观察电容器的充、放电现象」）：
 *   电源：6 V 铅蓄电池（三格 2 V），U = 6.0 V
 *   电阻箱：200 Ω / 500 Ω / 1 kΩ（默认 500 Ω）
 *   电解电容器：470 μF / 1000 μF / 2200 μF（默认 1000 μF，25 V 耐压）
 *   灵敏电流计：中央零点 ±50 mA（放电时指针反向）
 *   数字万用表：直流 20 V 档读 U_C
 *
 * 公式（单位约定：R 用 Ω、C 用 μF、t 用 ms、I 用 A、Q 用 μC、W 用 J）：
 *   τ = RC → τ(ms) = (R/1000) × C(μF)          （因为 1 kΩ × 1 μF = 1 ms）
 *   I₀ = U/R，U_C(t) = U(1 − e^(−t/τ))，I(t) = (U/R)e^(−t/τ)     —— 充电
 *   U_C(t) = U₀e^(−t/τ)，      I(t) = −(U₀/R)e^(−t/τ)            —— 放电
 *   Q = CU，W = ½CU²；1τ → 63.2%，5τ → 99.3%
 *
 * 默认档（500 Ω / 1000 μF / 6 V）：τ = 0.5 s，I₀ = 12 mA，Q = 6.00 mC，W = 18.0 mJ。
 */

export const CC = {
  U: 6.0,
  R_LIST: [200, 500, 1000],        // Ω
  C_LIST: [470, 1000, 2200],       // μF
  R_DEF: 1,
  C_DEF: 1,
  GALVO_MAX: 0.05,                 // 灵敏电流计满量程 ±50 mA
  TAU_1: 0.632,
  TAU_5: 0.993,
}

/** 时间常数 τ(ms) = (R/1000)·C(μF)；1 kΩ×1 μF 恰好 1 ms */
export function tauMs(R, C) {
  return (R / 1000) * C
}

/** 充电：极板电压 U_C(t) = U(1 − e^(−t/τ)) */
export function chargeU(tms, tau, U = CC.U) {
  if (!(tau > 0)) return U
  return U * (1 - Math.exp(-Math.max(0, tms) / tau))
}

/** 充电：回路电流 I(t) = (U/R)e^(−t/τ)，正方向为「电源 + → C 正极板」 */
export function chargeI(tms, tau, R, U = CC.U) {
  if (!(R > 0)) return 0
  if (!(tau > 0)) return 0
  return (U / R) * Math.exp(-Math.max(0, tms) / tau)
}

/** 放电：极板电压 U_C(t) = U₀e^(−t/τ) */
export function disU(tms, tau, U0 = CC.U) {
  if (!(tau > 0)) return 0
  return U0 * Math.exp(-Math.max(0, tms) / tau)
}

/** 放电：回路电流为负（与充电方向相反） */
export function disI(tms, tau, R, U0 = CC.U) {
  if (!(R > 0) || !(tau > 0)) return 0
  return -(U0 / R) * Math.exp(-Math.max(0, tms) / tau)
}

/** 电荷量 Q(μC) = C(μF) × U(V) */
export function capQ(C, U) {
  return C * U
}

/** 储能 W(J) = ½CU²（C 用 μF → 乘 1e−6） */
export function capE(C, U) {
  return 0.5 * C * 1e-6 * U * U
}

/** 灵敏电流计的偏转比例（−1~1，正为向右）；量程外按 1 截断 */
export function galvoFrac(i, iMax = CC.GALVO_MAX) {
  if (!(iMax > 0)) return 0
  const f = i / iMax
  return Math.max(-1, Math.min(1, f))
}

/** 判定「充满 / 放完」：5τ 之后（5τ → 99.3%） */
export function isSettled(tms, tau) {
  if (!(tau > 0)) return true
  return tms >= 5 * tau - 1e-9
}

/**
 * 一个时刻的全部状态量（Tab1、Tab2 共用）
 * phase: 'charge' | 'discharge'
 * 返回 { u(V), i(A), q(μC), e(J), frac(指针), settled }
 */
export function stateAt({ phase, tms, tau, R, C, U = CC.U }) {
  const u = phase === 'charge' ? chargeU(tms, tau, U) : disU(tms, tau, U)
  const i = phase === 'charge' ? chargeI(tms, tau, R, U) : disI(tms, tau, R, U)
  return {
    u,
    i,
    q: capQ(C, u),
    e: capE(C, u),
    frac: galvoFrac(i),
    settled: isSettled(tms, tau),
  }
}

/** 采样一条 U–t 曲线：n 段覆盖 0…span·τ，返回 [[t_ms, U_V], …] */
export function sampleU(tau, U = CC.U, { n = 40, span = 5 } = {}) {
  const out = []
  for (let k = 0; k <= n; k += 1) {
    const tms = (span * tau * k) / n
    out.push([tms, chargeU(tms, tau, U)])
  }
  return out
}

/** 采样放电曲线 */
export function sampleDisU(tau, U0 = CC.U, { n = 40, span = 5 } = {}) {
  const out = []
  for (let k = 0; k <= n; k += 1) {
    const tms = (span * tau * k) / n
    out.push([tms, disU(tms, tau, U0)])
  }
  return out
}

/* ==================== 格式化 ==================== */
export function fmtTau(ms) {
  if (!(ms > 0)) return '0 s'
  return ms >= 1000 ? `${(ms / 1000).toFixed(2)} s` : `${Math.round(ms)} ms`
}

export function fmtI(i) {
  const a = Math.abs(i)
  if (a < 1e-6) return '0 mA'
  const mA = a * 1000
  const sign = i < 0 ? '−' : ''
  return mA >= 10 ? `${sign}${mA.toFixed(1)} mA` : `${sign}${mA.toFixed(2)} mA`
}

export function fmtQ(uc) {
  const a = Math.abs(uc)
  const sign = uc < 0 ? '−' : ''
  if (a >= 1000) return `${sign}${(a / 1000).toFixed(2)} mC`
  return `${sign}${a.toFixed(0)} μC`
}

export function fmtE(j) {
  const mj = j * 1000
  if (Math.abs(mj) >= 100) return `${mj.toFixed(0)} mJ`
  if (Math.abs(mj) >= 10) return `${mj.toFixed(1)} mJ`
  return `${mj.toFixed(2)} mJ`
}

export function fmtU(v) {
  return `${Math.abs(v) < 0.005 ? 0 : v.toFixed(2)} V`
}

export function fmtR(ohm) {
  return ohm >= 1000 ? `${(ohm / 1000).toFixed(ohm % 1000 ? 1 : 0)} kΩ` : `${ohm} Ω`
}

export function fmtC(mu) {
  return `${mu} μF`
}