/**
 * bulbIVCurveModel.js — 测绘小灯泡伏安特性曲线（高中 · 选修 3-1）物理口径唯一来源
 *
 * 口径（本项，勿回退）：
 *   · 灯丝：R = R0(1 + b·U·I)，R0 = 1.2 Ω（冷态），b 由额定 2.5 V / 0.3 A 反解 ⇒ 2.5 V 时 I = 0.300 A、R = 8.33 Ω
 *   · 电源：学生电源 E = 3.0 V、内阻 r = 0.1 Ω（与 Tab2 台上同一台电源）
 *   · 滑动变阻器 20 Ω 2 A：Tab1 与 Tab2 都按**分压接法**（下左 A + 下右 B 接电源两端，上柱 D 取输出），
 *     两处都能把灯两端电压从 **0.00 V** 连续调到额定 2.50 V（同一个 solveDivider 口径）；
 *     限流接法（只用两端，最低只有 LIMIT_MIN ≈ 0.20 V）只作 Tab1 ② 的红虚线对照
 *     （见 docs/references/bulbIVCurve/tab2.md）
 *   · 电表：电流表 0.6 A 档、内阻 0.1 Ω（外接，串在灯支路）；电压表 3 V 档、内阻 3 kΩ（只并在灯两端）
 *
 * 数值一律由本文件导出，场景 / rig / 文档不得另写常量。
 */

export const BULB = { Ur: 2.5, Ir: 0.3, R0: 1.2, b: 7.925, Rr: 2.5 / 0.3 }
export const E = 3.0            // 电源电动势（学生电源 3 V 档）
export const R_INT = 0.1        // 电源内阻
export const RHEO_MAX = 20      // 滑动变阻器总阻（20 Ω 2 A）
export const R_A = 0.1          // 电流表内阻（0.6 A 档）
export const R_V = 3000         // 电压表内阻（3 V 档）
export const A_FS = 0.6         // 电流表量程
export const V_FS = 3           // 电压表量程
export const MAX_POINTS = 10    // 记录上限
/** 教材 8 个测量点（V）：0.2 起，2.3 止（2.5 V 额定点另外单列，不混进 8 点） */
export const TARGETS = [0.2, 0.5, 0.8, 1.1, 1.4, 1.7, 2.0, 2.3]

/** 灯丝伏安特性：二分法解 I = U / R(U, I) */
export function bulbAt(U) {
  if (U <= 1e-6) return { U: 0, I: 0, R: BULB.R0, P: 0 }
  let lo = 1e-6
  let hi = U / BULB.R0
  for (let i = 0; i < 46; i += 1) {
    const mid = (lo + hi) / 2
    const R = BULB.R0 * (1 + BULB.b * U * mid)
    if (mid - U / R < 0) lo = mid
    else hi = mid
  }
  const I = (lo + hi) / 2
  return { U, I, R: U / I, P: U * I }
}

/**
 * 分压回路求解：滑片比 ratio（0 = A 端、1 = B 端）
 * 节点方程：U = E / (1 + Rth·G)，Rth = r + R(1−ratio)（滑片以上那段），
 * G = 1/(Rb+R_A) + 1/R_V + 1/Rlow，Rlow = max(0.25, R·ratio)（滑片以下那段，与负载并联）
 */
export function solveDivider(ratio, closed = true) {
  if (!closed) return { U: 0, I: 0, R: BULB.R0, P: 0, node: 0, iTot: 0, ratio: 0 }
  const r = Math.max(0, Math.min(1, ratio))
  // 滑片压在最左端：灯支路被短接到电源负极，灯两端严格为 0 V
  if (r < 0.004) {
    return { U: 0, I: 0, R: BULB.R0, P: 0, node: 0, iTot: E / (R_INT + RHEO_MAX), ratio: 0 }
  }
  const Rth = R_INT + RHEO_MAX * (1 - r)
  const Rlow = Math.max(0.25, RHEO_MAX * r)
  let node = E * 0.5
  for (let i = 0; i < 30; i += 1) {
    const b = bulbAt(node)
    const Rb = Math.max(b.R, BULB.R0)
    const G = 1 / (Rb + R_A) + 1 / R_V + 1 / Rlow
    node = E / (1 + Rth * G)
  }
  const b = bulbAt(node)
  const Ib = node / (Math.max(b.R, BULB.R0) + R_A)
  const Ub = Ib * b.R
  const Rb = Ub / Math.max(Ib, 1e-9)
  return {
    U: Ub, I: Ib, R: Rb, P: Ub * Ib, node, ratio: r,
    iTot: node * (1 / (Rb + R_A) + 1 / R_V + 1 / Rlow),
  }
}

/** 反解：要让灯两端到 target 伏，滑片该放哪（分压：U 随 ratio 单调升） */
export function ratioForU(target) {
  let lo = 0
  let hi = 1
  for (let i = 0; i < 34; i += 1) {
    const mid = (lo + hi) / 2
    if (solveDivider(mid, true).U < target) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

/**
 * 限流回路求解（对照口径：滑变只用两端 —— 下左 A + 滑片柱；Tab1 ② 的红虚线用它，
 * 不是台面口径 —— Tab2 台面也是分压三端）
 * pos = 0 在最左（串入 0 Ω，灯最亮）→ 1 在最右（串入 20 Ω，灯最暗）
 */
export function solveLimit(pos, closed = true) {
  if (!closed) return { U: 0, I: 0, R: BULB.R0, P: 0, node: 0, iTot: 0, pos: 0 }
  const Rr = RHEO_MAX * Math.max(0, Math.min(1, pos))
  let U = E * 0.45
  for (let i = 0; i < 40; i += 1) {
    const b = bulbAt(U)
    const Rb = Math.max(b.R, BULB.R0)
    U = (U + (E * Rb) / (Rb + Rr + R_A + R_INT)) / 2
  }
  const b = bulbAt(U)
  return { U, I: b.I, R: b.R, P: b.P, node: U, iTot: b.I, Rr, pos }
}

/** 反解（限流）：U 随滑片位置单调降，二分求「要到 target 该放哪」 */
export function ratioForULimit(target) {
  let lo = 0
  let hi = 1
  for (let i = 0; i < 40; i += 1) {
    const mid = (lo + hi) / 2
    if (solveLimit(mid, true).U > target) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

/* ==================== 派生口径（文案与画布都从这里取） ==================== */
/** 额定点：2.50 V / 0.300 A */
export const RATED = bulbAt(BULB.Ur)
/** 冷态电阻（0 V 时灯丝电阻） */
export const COLD_R = BULB.R0
/** 分压接法能到的最高灯压（滑片到 B 端） */
export const DIV_MAX = solveDivider(1, true)
/** 限流接法的最低灯压（滑片到最右、串入 20 Ω）—— 这就是「限流到不了 0」的证据 */
export const LIMIT_MIN = solveLimit(1, true)
/** 限流接法的最高灯压（滑片到最左、串入 0 Ω） */
export const LIMIT_MAX = solveLimit(0, true)
/** 8 个测量点的真值（U 由分压反解得到，I、R 由灯丝模型解出） */
export const POINTS = TARGETS.map((u) => {
  const ratio = ratioForU(u)
  const s = solveDivider(ratio, true)
  return { target: u, U: s.U, I: s.I, R: s.R, ratio }
})
/** 用于第④步对比的定值电阻（8 Ω，与灯额定电阻 8.33 Ω 接近，但它是直线） */
export const FIXED_R = 8

/** 分压接法的电压覆盖率（0 V → 额定，用于文案「从 0 起调」） */
export function dividerU(ratio, closed = true) {
  return solveDivider(ratio, closed).U
}
/** 8 Ω 定值电阻在 U 下的电流（第④步直线对照） */
export function fixedI(U) {
  return U / FIXED_R
}