import { CFG } from '../engine/electricLab.js'

/**
 * voltAmpereMethodHSModel — 高中「伏安法测电阻（电流表内接 / 外接）」的唯一物理口径
 *
 * 电源、滑变走引擎 CFG（E = 3.0 V、r = 0.1 Ω、RHEO_MAX = 10 Ω）；
 * 电表按**实验室真实教学表**取值（这是本课唯一的双口径，理由见下）：
 *   R_A = 0.5 Ω（J0407 型电流表 0.6 A 档量级）、R_V = 3000 Ω（J0408 型电压表 3 V 档量级）。
 *   引擎 CFG 的 AMM_R = 0.01 Ω、VOLT_R = 1e7 Ω 是「理想表」口径，系统误差只有 1e-4 量级，
 *   画面上根本看不出「外接偏小 / 内接偏大」——而这一节课的全部内容就是这两条误差，
 *   所以 Tab1 讲误差时必须用真实教学表；Tab2（BuilderSVG）仍走引擎理想表，
 *   两处各自自洽、不混写（与 handGenerator / electromagneticInduction 的双口径同一处理方式）。
 *
 * 电路（两种接法共用一条串联回路）：
 *   电池组 → 开关 → 待测电阻 Rx → 电流表 A → 滑动变阻器 → 电池组
 *   外接：电压表并在 Rx 两端          → I测 = Ix + Iv（偏大）→ R测 = Rx∥R_V < Rx
 *   内接：电压表并在 Rx + A 两端      → U测 = Ux + UA（偏大）→ R测 = Rx + R_A > Rx
 */

export const E = CFG.VS.V            // 3.0 V
export const R_IN = CFG.VS.r         // 0.1 Ω
export const RMAX = CFG.RHEO_MAX     // 10 Ω
export const AMM_FS = CFG.AMM_FS     // 0.6 A
export const VOLT_FS = CFG.VOLT_FS   // 3.0 V

export const RA = 0.5                // 电流表内阻 Ω（真实教学表口径）
export const RV = 3000               // 电压表内阻 Ω（真实教学表口径）

/** 待测电阻档位（点画布档位条或第④步扫描用） */
export const RX_LIST = [5, 20, 50, 100, 200]
/** 第②③步演示用的待测电阻与滑变接入电阻 */
export const RX_DEMO = 100
export const RR_DEMO = 1.0

/** 外接法读数：Rx ∥ R_V，再与滑变、电池内阻、电流表内阻串联 */
export function outerReading(Rx = RX_DEMO, Rr = RR_DEMO) {
  const Rpar = (Rx * RV) / (Rx + RV)
  const I = E / (Rr + R_IN + RA + Rpar)   // 电流表读数 = Ix + Iv（偏大）
  const U = I * Rpar                      // 电压表读数 = Ux（准）
  const Rmeas = U / I
  return { method: 'outer', Rx, Rr, Rpar, I, U, Rmeas, errPct: ((Rmeas - Rx) / Rx) * 100 }
}

/** 内接法读数：Rx 与 R_A 串联，再与滑变、电池内阻串联 */
export function innerReading(Rx = RX_DEMO, Rr = RR_DEMO) {
  const I = E / (Rr + R_IN + RA + Rx)     // 电流表读数 = Ix（准）
  const U = I * (Rx + RA)                 // 电压表读数 = Ux + UA（偏大）
  const Rmeas = U / I
  return { method: 'inner', Rx, Rr, Rpar: Rx + RA, I, U, Rmeas, errPct: ((Rmeas - Rx) / Rx) * 100 }
}

/** 按接法取读数 */
export function read(method, Rx = RX_DEMO, Rr = RR_DEMO) {
  return method === 'inner' ? innerReading(Rx, Rr) : outerReading(Rx, Rr)
}

/**
 * 相对系统误差（理论值，与滑变 / 电源内阻无关）：
 *   外接 ε = (Rx∥R_V − Rx)/Rx = −Rx/(Rx + R_V)   （负，偏小）
 *   内接 ε = (Rx + R_A − Rx)/Rx = +R_A/Rx        （正，偏大）
 */
export function errPctOf(method, Rx) {
  return method === 'inner' ? (RA / Rx) * 100 : (-Rx / (Rx + RV)) * 100
}

/**
 * 临界电阻：|外接误差| = |内接误差| ⇒ Rx² − R_A·Rx − R_A·R_V = 0
 * 取正根 Rx* = (R_A + √(R_A² + 4R_A·R_V)) / 2 ≈ 39.0 Ω（≈ √(R_A·R_V)）
 */
export const CRIT_RX = (RA + Math.sqrt(RA * RA + 4 * RA * RV)) / 2

/** 接法判据：Rx < 临界 → 外接；Rx > 临界 → 内接；临界 ±5% → 两种都行（试触法） */
export function chooseMethod(Rx) {
  if (Math.abs(Rx - CRIT_RX) / CRIT_RX <= 0.05) return 'cross'
  return Rx < CRIT_RX ? 'outer' : 'inner'
}

/**
 * 试触法：电压表一端接在 Rx 与 A 之间，另一端分别试触「Rx 外侧」（外接）与「A 外侧」（内接），
 * 看两表读数变化 —— 哪只表变化比例大，说明它的内阻影响大，就选**让那只表不影响测量**的接法。
 *   ΔI/I 大（电压表分流明显）→ 用内接
 *   ΔU/U 大（电流表分压明显）→ 用外接
 */
export function trial(Rx = RX_DEMO, Rr = RR_DEMO) {
  const o = outerReading(Rx, Rr)
  const i = innerReading(Rx, Rr)
  const dU = Math.abs(i.U - o.U) / i.U
  const dI = Math.abs(o.I - i.I) / o.I
  return { o, i, dU, dI, pick: dI > dU ? 'inner' : 'outer' }
}