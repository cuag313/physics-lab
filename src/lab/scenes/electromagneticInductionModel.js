/**
 * electromagneticInductionModel — 电磁感应（法拉第实验）· 电学第 13 项 Tab1 数据层
 *
 * 物理口径（**禁止回退**，见《改造工作流-电学篇》§10 第 37–38 条）：
 *  · 动生电动势 ε = B·L·v（B、L、v 两两垂直），复算走 `src/lab/physics/faraday.js` 的 `emfFromRod`；
 *  · 只有**切割磁感线**才有电动势：棒静止（v = 0）或沿磁感线方向上下移动（不切割）→ ε = 0；
 *  · 回路电流 i = ε / R总，R总 = 电流计内阻 50 Ω（CFG.GALV_R）+ 导体棒 0.2 Ω；
 *  · 电路断开（开关未闭合）时 ε 仍然存在（导体棒两端有电动势），但 i = 0 —— 闭合才有电流；
 *  · 方向：只改**运动方向**或只调换**磁极**，电流反向；两者同时改 → 电流方向不变（右手定则的定性版）。
 *
 * 量级说明（本项的关键，勿当 bug）：
 *  · 初中真实验：B ≈ 0.4 T、棒在两极间的有效长度 L = 10 cm、手拖速度 0.25~1.0 m/s
 *    ⇒ ε = 0.010 / 0.020 / 0.040 V，i = 0.20 / 0.40 / 0.80 mA；
 *  · 因此 Tab1 的灵敏电流计按**教学 G 表的真实量级**取满偏 1.0 mA（±1 mA 是 J0409 一类
 *    灵敏电流计的常见量程），内阻仍用 CFG.GALV_R = 50 Ω；
 *  · Tab2 共用的 `galvanometer`（`electricSvgInstruments.js`）表盘印的是 **±150 mA**，且
 *    `BuilderSVG` 里导体棒按 Δ教学标定 `CFG.ROD_K` 把拖动速度放大成几伏，这是「为了让学生
 *    看清指针」的教学放大，不是真实量级 —— 两处口径差已写进
 *    `docs/references/electromagneticInduction/tab2.md`，共享件与 CFG 一律不动。
 */

import { CFG } from '../engine/electricLab.js'
import { emfFromRod } from '../physics/faraday.js'

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

export const EI = {
  B: 0.4,                       // 蹄形磁铁两极缝间的磁感应强度（T）
  L: 0.10,                      // 导体棒在两极间的有效长度（m）
  R_GALV: CFG.GALV_R,           // 灵敏电流计内阻 50 Ω（与共享引擎同源）
  R_ROD: 0.2,                   // 导体棒电阻 0.2 Ω（与 electricSvgInstruments 的说明一致）
  FS: 1.0e-3,                   // 本页灵敏电流计满偏 1.0 mA（中央零点）
  SPEEDS: [0.25, 0.5, 1.0],     // 三个工作速度档（m/s）
  V_MAX: 1.2,                   // 拖动上限（超过按 1.2 m/s 计，防止指针离谱）
}

/** 回路总电阻（Ω） */
export const loopR = () => EI.R_GALV + EI.R_ROD

/**
 * 感应电动势（V，带符号：v > 0 = 向右切割）
 * pole = +1：N 上 S 下（磁感线向下）；pole = -1：磁极对调
 */
export function emfAt(v, pole = 1) {
  return pole * emfFromRod({ B: EI.B, L: EI.L, v, R: loopR() }).emf
}

/** 回路电流（A，带符号）；closed = false（开关断开）时恒为 0 */
export function currentAt(v, pole = 1, closed = true) {
  if (!closed) return 0
  return emfAt(v, pole) / loopR()
}

/** 指针偏转比例（−1~1，1 = 满偏 1.0 mA） */
export function needleAt(v, pole = 1, closed = true) {
  return clamp(currentAt(v, pole, closed) / EI.FS, -1.4, 1.4)
}

/** 一个工作点：v(m/s) → { v, emf, emfMv, i, iMa, frac, pct, over } */
export function pointAt(v, pole = 1, closed = true) {
  const emf = emfAt(v, pole)
  const i = currentAt(v, pole, closed)
  const frac = clamp(i / EI.FS, -1.4, 1.4)
  return {
    v,
    emf,
    emfMv: Math.abs(emf) * 1000,
    i,
    iMa: Math.abs(i) * 1000,
    frac,
    pct: Math.abs(frac) * 100,
    over: Math.abs(frac) > 1.0,
    dir: Math.sign(i),
  }
}

/** 三个速度档的工作点（侧栏记录表用，全部由模型算，不写死） */
export const POINTS = EI.SPEEDS.map((v) => pointAt(v, 1, true))

/**
 * 画布 ↔ 物理的换算（**本项唯一口径，勿另写一套**）：
 *  · 棒在两极间的有效长度 0.10 m 画成 140 个设计单位 ⇒ 1 m ≈ 1400 单位；
 *  · 真实手拖 0.25~1.0 m/s 在画面上 0.02~0.03 s 就扫过去了，肉眼看不见 ⇒ 画面统一 **1:50 慢放**；
 *  · 于是「画面上每秒走 28 单位」= 真实 1.0 m/s，手拖速度换算就用这一条；
 *  · 侧栏/画布上的 v、ε、i 一律是**真实值**，慢放只影响运动看起来的快慢。
 */
export const UNITS_PER_M = 1400
export const SLOW = 50
export const V_PER_UNIT = SLOW / UNITS_PER_M   // = 1/28：画面 28 单位/秒 ↔ 真实 1.0 m/s
/** 画面里的拖动速度（设计单位/秒）→ 真实速度（m/s） */
export function vFromDrag(unitsPerSec) {
  const v = unitsPerSec * V_PER_UNIT
  return clamp(v, -EI.V_MAX, EI.V_MAX)
}
/** 真实速度（m/s）→ 画面里棒每秒移动的设计单位数（慢放 50 倍） */
export const unitsFromV = (v) => v * (UNITS_PER_M / SLOW)

/**
 * 方向判定（第 ④ 步）：
 * 只改运动方向 → 反向；只换磁极 → 反向；两者同改 → 不变。
 * 返回 { sign: ±1, why: '只改运动方向' | '只对调磁极' | '两者同时改' | '都没改' }
 */
export function dirCase(dv, dpole) {
  const s = (dv < 0 ? -1 : 1) * (dpole < 0 ? -1 : 1)
  let why = '都没改'
  if (dv < 0 && dpole < 0) why = '两者同时改'
  else if (dv < 0) why = '只改运动方向'
  else if (dpole < 0) why = '只对调磁极'
  return { sign: s, why, reversed: s < 0 }
}