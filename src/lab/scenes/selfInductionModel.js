/**
 * selfInductionModel.js — 「自感与互感」物理口径唯一来源（电学第 18 项）
 *
 * 教材口径（人教版选择性必修二 · 第二章 第 4 节 互感和自感）：
 *   ① 通电自感：L 与灯串联，合闸后 I = (U/R)(1 − e^(−t/τ))，自感电动势 ε_L = −L·dI/dt = −U·e^(−t/τ)
 *      阻碍电流增大 → 灯「慢慢变亮」；τ = L/R。
 *   ② 断电自感：L 与灯并联，稳态时线圈里电流 I₀ = U/R_线（线圈直流电阻很小），
 *      断开电源后 I = I₀e^(−t/τ′)，τ′ = L/R_灯；灯「闪亮一下再熄灭」。
 *   ③ 自感系数 L：由匝数、截面积、长度、是否有铁芯决定（L = μN²S/l）；插铁芯 L 变大 → τ 变大。
 *   ④ 互感：ε₂ = M·dI₁/dt = M·(U/L₁)·e^(−t/τ₁)；变压器 U₁/U₂ = n₁/n₂；感抗 X_L = 2πfL。
 *
 * 全部数值由此文件派生，场景与 QA 脚本不许另写一套。
 */

export const SI = {
  U: 6.0,               // 6 V 蓄电池（三格 2 V）
  P_LAMP: 2.0,          // 小灯泡额定 6 V / 2 W
  R_LAMP: 18.0,         // 灯丝电阻 R = U²/P = 18 Ω
  R_COIL: 2.0,          // 自感线圈的直流电阻（很小 —— 断电自感能闪亮的前提）
  R_A: 2.0,             // 对比支路 A 的等值电阻（与线圈直流电阻相等，两灯稳态一样亮）
  L_AIR: 6.0,           // 无铁芯自感系数（H）
  L_IRON: 18.0,         // 插入铁芯后（H）
  L1: 0.8,              // 互感 · 原线圈自感系数（H）
  N1: 200,              // 原线圈匝数
  N2: 400,              // 副线圈匝数
  K: 0.9,               // 耦合系数（同铁芯，漏磁很小）
  R1: 6.0,              // 原回路总电阻（线圈 + 保护电阻）
  R_SEC: 22.0,          // 副回路总电阻（副线圈 4 Ω + 灯 18 Ω）
  F_LIST: [0, 50, 1000],// 直流 / 工频 / 高频（感抗对比用）
  TAU_1: 0.632,         // 1τ → 63.2%
  TAU_5: 0.993,         // 5τ → 99.3%
}

/** 通电自感支路总电阻：线圈 2 Ω + 灯 18 Ω */
export const R_B = SI.R_COIL + SI.R_LAMP
/** 通电自感稳态电流 U/R_B = 0.30 A */
export const I_ON = SI.U / R_B
/** 断电自感稳态线圈电流 U/R_线 = 3.0 A（灯稳态只有 0.33 A） */
export const I_L0 = SI.U / SI.R_COIL
/** 副线圈自感系数：L₂ = L₁(N₂/N₁)² */
export const L2 = SI.L1 * (SI.N2 / SI.N1) ** 2
/** 互感系数：M = k√(L₁L₂) */
export const M = SI.K * Math.sqrt(SI.L1 * L2)
/** 原回路时间常数 τ₁ = L₁/R₁ */
export const TAU1 = SI.L1 / SI.R1
/** 断电瞬间副边互感电动势峰值 ε₂ = M·U/L₁ = 10.8 V */
export const EM2_PEAK = (M * SI.U) / SI.L1

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

/** 自感系数：插铁芯 → 变大（μ 铁 ≫ μ 空气） */
export function Lof(iron) {
  return iron ? SI.L_IRON : SI.L_AIR
}

/** 通电自感时间常数 τ = L/R_B */
export function tauOn(L) {
  return L / R_B
}

/** 断电自感时间常数 τ′ = L/R_灯 */
export function tauOff(L) {
  return L / SI.R_LAMP
}

/** 通电自感电流：I = (U/R)(1 − e^(−t/τ)) */
export function onI(t, L, U = SI.U) {
  const tau = tauOn(L)
  if (!(tau > 0)) return 0
  return (U / R_B) * (1 - Math.exp(-Math.max(0, t) / tau))
}

/** 通电自感电动势：ε_L = −U·e^(−t/τ)（负号 = 与电流方向相反，阻碍增大） */
export function onEmf(t, L, U = SI.U) {
  const tau = tauOn(L)
  if (!(tau > 0)) return 0
  return -U * Math.exp(-Math.max(0, t) / tau)
}

/** 断电自感电流：I = I₀e^(−t/τ′) */
export function offI(t, L, I0 = I_L0) {
  const tau = tauOff(L)
  if (!(tau > 0)) return 0
  return I0 * Math.exp(-Math.max(0, t) / tau)
}

/** 断电自感时灯两端电压 U = I·R_灯 */
export function offU(t, L, I0 = I_L0) {
  return offI(t, L, I0) * SI.R_LAMP
}

/** 灯的功率 P = I²R */
export function lampP(i) {
  return i * i * SI.R_LAMP
}

/** 亮度（1 = 额定 2 W；可 >1 = 闪亮，上限 1.6 防止画成纯白） */
export function brightOf(P) {
  return clamp(P / SI.P_LAMP, 0, 1.6)
}

export function onBright(t, L, U = SI.U) {
  return brightOf(lampP(onI(t, L, U)))
}

export function offBright(t, L, I0 = I_L0) {
  return brightOf(lampP(offI(t, L, I0)))
}

/** 断电闪亮的瞬时倍数：P₀/P_额 = (I₀²R_灯)/P_额 */
export function flashRatio() {
  return lampP(I_L0) / SI.P_LAMP
}

/** 线圈储能 W = ½LI²（断电后全部在灯上转为内能） */
export function coilEnergy(L, I = I_L0) {
  return 0.5 * L * I * I
}

/* ---- 断电自感电路里，线圈与灯并联：合闸后线圈电流按 τ_L = L/R_线 建立 ---- */
/** 线圈电流建立时间常数 τ_L = L/R_线（无铁芯 3 s、插铁芯 9 s，所以要等几秒） */
export function tauCoil(L) {
  return L / SI.R_COIL
}

/** 合闸后线圈电流：I_L = (U/R_线)(1 − e^(−t/τ_L))，最终 3 A */
export function coilIL(t, L) {
  const tau = tauCoil(L)
  if (!(tau > 0)) return I_L0
  return I_L0 * (1 - Math.exp(-Math.max(0, t) / tau))
}

/* ---- 互感：副回路电流与灯亮度 ---- */
/** 副回路电流 I₂ = |ε₂|/R_副 */
export function secI(e2) {
  return Math.abs(e2) / SI.R_SEC
}

/** 副边灯的亮度（ε₂ 峰值 10.8 V ⇒ 约 0.49 A ⇒ 2.2 倍额定，一闪而过） */
export function secBright(e2) {
  return brightOf(lampP(secI(e2)))
}

/** 互感 · 合闸：ε₂ = M·(U/L₁)·e^(−t/τ₁)（t=0 时最大，与副边绕向有关，取正方向） */
export function mutualMake(t) {
  if (!(TAU1 > 0)) return 0
  return ((M * SI.U) / SI.L1) * Math.exp(-Math.max(0, t) / TAU1)
}

/** 互感 · 断电：I₁ 从 I₀ = U/R₁ 衰减，ε₂ 反向，峰值同为 M·U/L₁ */
export function mutualBreak(t) {
  if (!(TAU1 > 0)) return 0
  return -((M * SI.U) / SI.L1) * Math.exp(-Math.max(0, t) / TAU1)
}

/** 原线圈电流（合闸建立 / 断电衰减） */
export function primaryI(t, closed) {
  if (!(TAU1 > 0)) return 0
  const I0 = SI.U / SI.R1
  if (closed) return I0 * (1 - Math.exp(-Math.max(0, t) / TAU1))
  return I0 * Math.exp(-Math.max(0, t) / TAU1)
}

/** 感抗 X_L = 2πfL */
export function xl(f, L) {
  return 2 * Math.PI * f * L
}

/** 交流电流有效值 I = U/√(R² + X_L²) */
export function acI(f, L, U = SI.U, R = SI.R_COIL) {
  return U / Math.sqrt(R * R + xl(f, L) ** 2)
}

/** 变压器副边电压（理想）U₂ = U₁·n₂/n₁ */
export function secU(U1 = SI.U, n1 = SI.N1, n2 = SI.N2) {
  return (U1 * n2) / n1
}

/* ==================== 文案格式 ==================== */
export function fmtTau(s) {
  if (!isFinite(s)) return '—'
  return s >= 1 ? `${s.toFixed(2)} s` : `${Math.round(s * 1000)} ms`
}

export function fmtI(a) {
  const v = Math.abs(a)
  return v < 1 ? `${(a * 1000).toFixed(0)} mA` : `${a.toFixed(2)} A`
}

export function fmtV(v) {
  return `${v.toFixed(2)} V`
}

export function fmtH(L) {
  return `${L.toFixed(1)} H`
}

export function fmtP(w) {
  return w >= 10 ? `${w.toFixed(0)} W` : `${w.toFixed(1)} W`
}