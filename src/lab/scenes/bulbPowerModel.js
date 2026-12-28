/**
 * bulbPowerModel.js — 「伏安法测小灯泡电功率」Tab1 的物理口径（纯函数，可单测）
 *
 * 口径（电学第 7 项，2026-12-23）：
 *  - 电源 / 电表 / 滑变全部取引擎 `CFG`（E = CFG.VS.V、r = CFG.VS.r、RHEO_MAX、AMM_R、AMM_FS、VOLT_FS），不另立常量；
 *  - 小灯泡：**2.5 V 0.3 A（0.75 W）** 额定小灯泡，灯丝电阻随电压（温度）升高而变大：
 *        R(U) = max(1.9, 4.20 · U^0.748) Ω
 *    U = 2.5 V → R = 8.335 Ω → I ≈ 0.300 A → P ≈ 0.750 W；与《测绘小灯泡的伏安特性曲线》(BulbIVCurveScene)
 *    及旧版 BulbPowerScene 是同一只灯泡口径。
 *  - 电路：电池组、开关、电流表、滑动变阻器（接入 R₁）、小灯泡串联；电压表并联在灯泡两端（理想电表）。
 *        U = E·R(U) / (R(U) + R₁ + r + R_A)  —— 二分法自洽求解。
 *  - 说明：Tab2 自由搭建台的「小灯泡」默认走引擎恒定电阻模型（CFG.BULB_R = 5 Ω、BULB_RATED = 1.8 W，3 V 口径）；
 *    本场景 Tab2 通过 `<BuilderSVG bulbPreset="2v5" />` 启用引擎的 gated 非线性分支（CFG.BULB25_* + bulbR25），
 *    与 Tab1 这条 R(U) = 4.20·U^0.748 同源（共享引擎的常量本身保持传统口径不动）。
 */

export const BULB = Object.freeze({
  UN: 2.5,       // 额定电压 V
  R0: 4.20,      // 灯丝电阻模型系数 Ω
  POW: 0.748,    // 灯丝电阻模型指数
  R_MIN: 1.9,    // 冷态 / 极低压下限 Ω
})

const clamp0 = (v) => (v > 0 ? v : 0)

/** 灯丝电阻 R(U)（Ω）：随电压（温度）升高而变大 */
export function bulbR(u) {
  return Math.max(BULB.R_MIN, BULB.R0 * Math.pow(clamp0(u), BULB.POW))
}

/** 给定灯泡两端电压 U 的工作点 */
export function bulbAt(u) {
  const U = clamp0(u)
  const R = bulbR(U)
  const I = R > 0 ? U / R : 0
  return { U, R, I, P: U * I }
}

/** 额定工作点：2.5 V → 8.335 Ω → 0.2999 A → 0.7498 W */
export const BULB_RATED = Object.freeze(bulbAt(BULB.UN))

/**
 * 给定接入的滑动变阻器阻值 R1（Ω），解串联回路的工作点（二分 U）。
 * 方程：U − E·R(U) / (R(U) + R1 + r + R_A) = 0，左端随 U 单调递增。
 */
export function solveSeries(cfg, R1) {
  const E = cfg.VS.V
  const r1 = clamp0(R1)
  const extra = r1 + cfg.VS.r + cfg.AMM_R
  let lo = 0
  let hi = E
  for (let i = 0; i < 64; i += 1) {
    const mid = (lo + hi) / 2
    const R = bulbR(mid)
    if (mid * (R + extra) - E * R > 0) hi = mid
    else lo = mid
  }
  const U = (lo + hi) / 2
  const R = bulbR(U)
  const I = R > 0 ? U / R : 0
  return { U, R, I, P: U * I, R1: r1 }
}

/** 给定目标电压 Ut（V），反解需要的接入阻值 R₁ = (E − Ut)/I − r − R_A（I = Ut / R(Ut)）；不可达返回 null */
export function r1ForVoltage(cfg, Ut) {
  if (!(Ut > 0) || Ut >= cfg.VS.V) return null
  const R = bulbR(Ut)
  const I = Ut / R
  const R1 = (cfg.VS.V - Ut) / I - cfg.VS.r - cfg.AMM_R
  return R1 >= 0 ? R1 : null
}

/** 亮度评价（按 P / P额） */
export function litGrade(p, pn = BULB_RATED.P) {
  const b = pn > 0 ? p / pn : 0
  if (b < 0.001) return '不发光'
  if (b < 0.35) return '很暗'
  if (b < 0.9) return '较暗'
  if (b <= 1.1) return '正常发光'
  return '偏亮'
}

/**
 * 三个测量点（默认：额定 2.5 V → 低于额定 2.0 V → 高于额定 2.8 V）。
 * 每个点都用 r1ForVoltage 反解 R₁、再 solveSeries 回代自洽——保证画面读数 = 电路方程解。
 */
export function measurePoints(cfg, targets = [2.5, 2.0, 2.8]) {
  return targets.map((Ut) => {
    const R1 = r1ForVoltage(cfg, Ut)
    const s = R1 === null ? { U: 0, R: bulbR(0), I: 0, P: 0 } : solveSeries(cfg, R1)
    return {
      Ut,
      R1: R1 === null ? 0 : R1,
      r: R1 === null ? 1 : R1 / cfg.RHEO_MAX,
      reachable: R1 !== null,
      U: s.U, R: s.R, I: s.I, P: s.P,
      lit: litGrade(s.P),
    }
  })
}