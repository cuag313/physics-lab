/**
 * jouleLawModel.js — 「探究焦耳定律」Tab1 的物理口径（纯函数，可单测）
 *
 * 口径（电学第 8 项，2026-12-23）：
 *  - 电源 / 电表 / 滑变 / 两组发热电阻全部取引擎 `CFG`：
 *        E = CFG.VS.V = 3.0 V、r = CFG.VS.r = 0.1 Ω、RHEO_MAX = 10 Ω、AMM_R = 0.01 Ω
 *        A 组电阻丝 CFG.JOULE_SET_A = 5 Ω（瓶①）、B 组 CFG.JOULE_SET_B = 10 Ω（瓶②）
 *    —— 与 Tab2 器材栏里的「焦耳定律演示器（A/B）」同一支教具、同一阻值，不另立常量。
 *  - 电路：电池组、开关、电流表、滑动变阻器（接入 Rr）、A 组与 B 组电阻丝**串联**。
 *        两瓶通过同一电流 I、通电时间 t 相同，只有 R 不同 ⇒ Q ∝ R（控制变量法）。
 *        I = E / (R_A + R_B + Rr + r + R_A表)
 *  - 热量：Q = I²Rt（焦耳定律），A 组 Q₁ = I²R_A·t、B 组 Q₂ = I²R_B·t。
 *  - 转换法：热量看不见，用两支温度计读煤油升温 ΔT 反映 Q。
 *        演示器每支玻璃泡内约 10 g 煤油（约 13 mL），c = 2.1 J/(g·℃) ⇒ 热容 CV = 21 J/℃（ΔT = Q / CV）。
 *        ⚠ 旧版 Tab1 / Tab2 都写 CV = 0.15 J/℃（相当于 0.07 g 煤油），十几秒就把温度计顶到 95 ℃ 上限
 *        —— 本次统一订正为 21 J/℃，两处同标度（见 docs/references/jouleLaw/tab2.md）。
 *  - 通电时长：60 s 内升温只有 0.6 ℃ 左右，课上通常通电 5 min；本演示取 t = 300 s（画面快放 1:75）。
 *  - 安全：煤油温度上限 T_MAX = 60 ℃（ΔT ≤ 40 ℃），到顶就停止加热，不让演示器"开锅"。
 */

export const JOULE = Object.freeze({
  R1: 5,        // 瓶① A 组电阻丝 Ω（= CFG.JOULE_SET_A）
  R2: 10,       // 瓶② B 组电阻丝 Ω（= CFG.JOULE_SET_B）
  T0: 20,       // 初温 ℃
  C_SPEC: 2.1,  // 煤油比热容 J/(g·℃)
  MASS: 10,     // 每瓶煤油质量 g（玻璃泡约 13 mL）
  T_MAX: 60,    // 安全上限 ℃
})

/** 每瓶煤油的热容 J/℃（Q = CV·ΔT） */
export const CV = JOULE.C_SPEC * JOULE.MASS

/** 演示通电时长（画面快放 1:75：300 s 通电 ↔ 4 s 画面） */
export const HEAT_T = 300

const clamp01 = (v) => Math.max(0, Math.min(1, v))

/**
 * 给定滑片位置 r（0 = 最左 A 端、接入阻值 0；1 = 最右 B 端、接入阻值最大）解回路电流。
 * 电流表按 CFG.AMM_R 串入（0.01 Ω，影响 < 0.1%）。
 */
export function currentAt(cfg, r) {
  const Rr = clamp01(r) * cfg.RHEO_MAX
  const Rtot = cfg.JOULE_SET_A + cfg.JOULE_SET_B + Rr + cfg.VS.r + cfg.AMM_R
  return cfg.VS.V / Rtot
}

/**
 * 一次通电（滑片 r 处、通电 t 秒）的完整工作点。
 * 返回两瓶的电流、热量、升温与温度；`capped` 表示是否撞到 T_MAX 安全上限。
 */
export function runAt(cfg, r, t = HEAT_T) {
  const Rr = clamp01(r) * cfg.RHEO_MAX
  const I = currentAt(cfg, r)
  const P1 = I * I * cfg.JOULE_SET_A
  const P2 = I * I * cfg.JOULE_SET_B
  const dT1Raw = (P1 * t) / CV
  const dT2Raw = (P2 * t) / CV
  const lim = JOULE.T_MAX - JOULE.T0
  const dT1 = Math.min(lim, dT1Raw)
  const dT2 = Math.min(lim, dT2Raw)
  return {
    r: clamp01(r), Rr, t, I, P1, P2,
    Q1: P1 * t, Q2: P2 * t,          // J（理论热量，不受温度上限截断）
    dT1, dT2,                        // ℃
    T1: JOULE.T0 + dT1,
    T2: JOULE.T0 + dT2,
    capped: dT1Raw > lim || dT2Raw > lim,
  }
}

/** 两瓶升温之比（同 I、同 t ⇒ 理论值 = R₂/R₁ = 2.00） */
export function riseRatio(run) {
  return run.dT1 > 0.01 ? run.dT2 / run.dT1 : null
}

/** 同一瓶（瓶①）在两个电流下的热量之比（同 R、同 t ⇒ 理论值 = (I₂/I₁)²） */
export function iSquareRatio(iLow, iHigh) {
  return iLow > 0 ? (iHigh / iLow) * (iHigh / iLow) : null
}

/* ---------- 本场景用到的四个通电点（全部由 cfg 派生，画面不写死数字） ---------- */

/**
 * 四个通电点：
 *  - guard：滑片最右端（Rr = 10 Ω，保护位，闭合开关的初态）
 *  - main ：滑片最左端（Rr = 0，电流最大）—— 步② 同 I 同 t 比 R 的主测
 *  - low / high：步③ 同 R（瓶①）同 t、只改电流的两次通电（Rr = 10 Ω / 0 Ω）
 */
export function measureRuns(cfg) {
  const guard = runAt(cfg, 1, HEAT_T)
  const main = runAt(cfg, 0, HEAT_T)
  return {
    guard,
    main,
    low: guard,
    high: main,
    iRatio: guard.I > 0 ? main.I / guard.I : 1,
    iSq: iSquareRatio(guard.I, main.I),
    rRatio: riseRatio(main),
    cMax: CV,
  }
}