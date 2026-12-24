/**
 * electricPotentialModel.js — 「电势与电势差」物理口径唯一来源
 *
 * 人教版必修三 第十章 第 2~4 节《电势能 电势》《电势差》《匀强电场中电势差与场强的关系》。
 * 本文件只放纯函数；界面与画法不得另写数值。常量与场强场景共用 electricFieldModel.js，
 * 保证「同一电场在两课里读数一致」。
 *
 * 口径（勿回退）：
 *   · k = 9.0×10⁹ N·m²/C²，Q 用 nC、r 用 cm ⇒ φ(V) = K_V · Q(nC) / r(cm) = 900 · Q / r
 *     （注意与场强系数不同：E 除 cm² 用 K_CM = 9.0×10⁴，φ 只除 cm 用 K_V = 900）
 *     样板：Q = 20 nC、r = 10 cm ⇒ φ = 1800 V；r = 5/20/40 cm ⇒ 3600/900/450 V
 *   · φ·r = kQ = 180 V·m 恒定（与场强课 E·r² = 180 V·m 同源）
 *   · 电势是标量：多点电荷直接代数相加（不影响方向）
 *   · 等量异号中点 φ = 0 而 E = 3.6×10⁴ V/m；等量同号中点 φ = 3600 V 而 E = 0
 *   · 平行板 U = 300 V、d = 3 cm ⇒ E = U/d = 1.0×10⁴ V/m，且 U = E·d
 *   · 功 W_AB = q(φA − φB) = qU_AB，只由始末位置决定，与路径无关
 *   · 导电纸（Tab2）是二维稳恒电流场模拟静电场：φ = (U/2)·ln(r₂/r₁)/ln(2a/r₀)，
 *     电极 ±a = ±5 cm、U = 6 V、电极半径 r₀ = 0.35 cm ⇒ 电极处 ±3 V、中垂线 φ = 0
 */

import {
  K_E, K_CM, Q_POINT, DIPOLE_D, R_SCAN, PLATE_U, PLATE_D, Q_TEST,
  plateE, pointE, fieldAt, seedLines, chargeRcm,
} from './electricFieldModel.js'

export {
  K_E, K_CM, Q_POINT, DIPOLE_D, R_SCAN, PLATE_U, PLATE_D, Q_TEST,
  plateE, pointE, fieldAt, seedLines, chargeRcm,
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

/** 电势模块系数：k × 1e-9 / 1e-2 = 900（V per nC/cm） */
export const K_V = 900

/** 点电荷电势 φ = kQ/r（V），Q 单位 nC、r 单位 cm；负电荷周围 φ < 0 */
export function pointV(Q, rCm) {
  const r = Math.max(0.5, Math.abs(rCm))
  return (K_V * Q) / r
}

/** 多点电荷电势标量叠加（V）：charges = [{ x, y, Q }] */
export function potAt(charges, xCm, yCm) {
  let v = 0
  for (const c of charges) {
    const r = Math.max(0.5, Math.hypot(xCm - c.x, yCm - c.y))
    v += (K_V * c.Q) / r
  }
  return v
}

/** 势能 Ep = qφ（J），q 用 nC */
export function energyOf(qNc, v) {
  return qNc * 1e-9 * v
}

/** 电场力做功 W_AB = q(φA − φB)（J），q 用 nC；与路径无关 */
export function workAB(qNc, vA, vB) {
  return qNc * 1e-9 * (vA - vB)
}

/** 给定电势反求等势面半径 r = kQ/φ（cm）；φ = 0 时无等势面（在无穷远） */
export function equipR(Q, v) {
  if (Math.abs(v) < 1e-6) return Infinity
  return (K_V * Q) / v
}

/** 等差等势面半径序列（V 递减，r 递增） */
export function equipRadii(Q, vs) {
  return vs.map((v) => equipR(Q, v))
}

/** 电压文本：整数量级给整数，小的给一位小数；负号用 −（U+2212） */
export function fmtV(v) {
  if (!isFinite(v)) return '—'
  const a = Math.abs(v)
  const s = a >= 10 ? String(Math.round(a)) : a.toFixed(1)
  return v < -1e-6 ? `−${s}` : s
}

/** 功文本（μJ，两位小数）；负号用 − */
export function fmtW(joule) {
  const uj = joule * 1e6
  const a = Math.abs(uj)
  const s = a >= 100 ? a.toFixed(0) : a.toFixed(2)
  return `${uj < -1e-9 ? '−' : ''}${s} μJ`
}

/* ==================== Tab2：导电纸（二维电流场模拟静电场） ==================== */
export const PAPER = {
  a: 5,        // cm 电极到中心的距离（电极间距 10 cm）
  U: 6,        // V 两电极间电压
  r0: 0.35,    // cm 电极半径
  w: 20,       // cm 导电纸宽
  h: 15,       // cm 导电纸高
}

/**
 * 导电纸上某点电势（V）。+ 电极在 (−a, 0)，− 电极在 (+a, 0)。
 * φ = (U/2)·ln(r₂/r₁)/ln(2a/r₀)
 */
export function paperV(xCm, yCm, { a = PAPER.a, U = PAPER.U, r0 = PAPER.r0 } = {}) {
  const r1 = Math.max(r0, Math.hypot(xCm + a, yCm))
  const r2 = Math.max(r0, Math.hypot(xCm - a, yCm))
  return ((U / 2) * Math.log(r2 / r1)) / Math.log((2 * a) / r0)
}

/** 等势线是一条圆（阿波罗尼斯圆）：返回 { cx, r }（cm），φ = 0 时为直线（返回 null） */
export function equipCircle(v, { a = PAPER.a, U = PAPER.U, r0 = PAPER.r0 } = {}) {
  if (Math.abs(v) < 1e-9) return null
  const k = Math.exp((2 * v * Math.log((2 * a) / r0)) / U)   // r₂/r₁
  if (Math.abs(k - 1) < 1e-9) return null
  const cx = -(a * (k * k + 1)) / (k * k - 1)
  const r = Math.abs((2 * a * k) / (k * k - 1))
  return { cx, r }
}

/** 灵敏电流计指针偏转比例（−1~1）：Δφ 满偏 2 V */
export function galvoFrac(dphi, range = 2) {
  return clamp(dphi / range, -1, 1)
}

/** 基准探针电势档位（Tab2 三档）：+2 / 0 / −2 V */
export const REF_V = [2, 0, -2]

/** 判断探针是否「指零」（可打点）：|Δφ| ≤ 0.08 V */
export function isNull(dphi) {
  return Math.abs(dphi) <= 0.08
}

/** 等势线两侧电势差口径：相邻记录档 ΔV = 2 V */
export const STEP_V = 2