/**
 * elecModel.js — 电学通用派生小工具（纯函数、无副作用、不含求解器）
 *
 * 求解电路永远走 `src/lab/engine/electricLab.js`（`CFG` / `solveCircuit`）；
 * 这里只放「按 CFG 反推几个标准工作点 + 把物理量换成课本口径的读数」这类小工具，
 * 方便场景与 QA 脚本共用同一份公式（不各写一遍）。
 *
 * 第一个使用者：ostersExperiment「电流的磁效应（奥斯特实验）」
 *   · 直导线周围磁感应强度 B = μ0·I / (2π·r)
 *   · 小磁针 N 极沿 B 的总方向（B线 + 地磁水平分量 B地）⇒ 偏离南北的角 θ = arctan(B线 / B地)
 */

/** μ0/(2π) = 2×10⁻⁷ T·m/A */
export const MU0_2PI = 2e-7
/** 地磁水平分量（武汉一带约 30 μT；教材取「地磁场」量级） */
export const B_EARTH_H = 3.0e-5
/** 小磁针中心到通电直导线轴线的距离：9 mm（真实装置里磁针就紧贴在导线下方几毫米） */
export const NEEDLE_R = 0.009

/** 通电直导线在距离 r（m）处产生的磁感应强度（T） */
export function wireB(I, r = NEEDLE_R) {
  return (MU0_2PI * Math.abs(I)) / Math.max(1e-4, r)
}

/**
 * 小磁针偏离「南北」的角度（°）
 * θ = arctan(B线 / B地)；I = 0 → 0°（指回南北）
 */
export function needleAngleDeg(I, opt = {}) {
  const r = opt.r ?? NEEDLE_R
  const bh = opt.bEarth ?? B_EARTH_H
  return (Math.atan2(wireB(I, r), bh) * 180) / Math.PI
}

/**
 * 奥斯特实验的三个标准工作点（全部由 CFG 派生，不写死电流）
 * 回路：电池组 → 开关 → 电流表（3 A 档）→ 滑动变阻器 → 直导线（奥斯特板）→ 回电源
 *   I = E / (Rr + R导线 + R表 + r)
 * 滑变下限取 rMin = 1 Ω：再小电流就超 3 A 量程（3 V / 1.13 Ω ≈ 2.65 A 已是上限附近）
 */
export function osterPoints(cfg, opt = {}) {
  const rMin = opt.rMin ?? 1
  const rMax = cfg.RHEO_MAX
  const midR = opt.midR ?? 3
  const fixed = cfg.OSTER_WIRE_R + cfg.AMM_R + cfg.VS.r
  const at = (Rr) => cfg.VS.V / (Rr + fixed)
  const pack = (Rr) => {
    const I = at(Rr)
    return { Rr, I, B: wireB(I), theta: needleAngleDeg(I) }
  }
  return {
    fixed, rMax, rMin,
    small: pack(rMax),   // 滑片最右：保护位、磁场弱
    mid: pack(midR),     // 中间位置
    big: pack(rMin),     // 滑片最左：电流最大（仍在 3 A 档内）
  }
}