/**
 * handGeneratorModel.js — 演示手摇发电机（电学第 12 项）的物理口径
 *
 * 唯一数值来源：src/lab/engine/electricLab.js 的 CFG（与 Tab2「自己动手」引擎同一套常量）。
 * Tab1 暗场四步的所有读数都由本文件的纯函数派生，场景里不写死任何读数。
 *
 * 模型：
 *   飞轮转速 n（r/s）→ 皮带增速 2 倍 → 线圈转速 2n（r/s）
 *   峰值电动势 Em = n × CFG.HANDGEN_V_PER_RS（6 r/s ↔ 6 V，与 NB HandGenerator 一致）
 *   线圈法线与磁场夹角 α = 2θ（θ = 飞轮转角）：
 *     交流款  e = Em·sin α            （每转半圈电流反向一次）
 *     直流款  e = Em·|sin α|          （换向器整流：方向恒定，仍是脉动直流）
 *   电流周期 f = 2n（Hz）：飞轮 6 r/s → 12 Hz，每秒过零 24 次（即换向 24 次）
 *
 * 两个必须说清楚的口径（docs/references/handGenerator/tab2.md）：
 *   ① 交流下灯泡亮度按**平均功率**看：p = i²R 的瞬时值在 0 ~ 峰值之间脉动，
 *      一个周期的平均值正好是峰值的一半 ⇒ 6 r/s 峰值 6 V 时瞬时功率峰值 0.75 W（额定），
 *      但平均只有约 0.37 W，肉眼看是「半亮」。不是「正好额定亮度」。
 *   ② 换向器只改变电流**方向**，不产生能量：整流后平均功率与交流相同（全波整流 i² 的平均不变）。
 *      所以 Tab1 第④步只用「两只反接的 LED」演示方向（正向那只占空比由 50% 变 100% ⇒ 亮一倍），
 *      不去宣称「换直流后灯泡更亮」。
 */
import { CFG } from '../engine/electricLab.js'

export const HG = {
  R_GEN: CFG.HANDGEN_R,             // 0.1 Ω 发电机内阻
  V_PER_RS: CFG.HANDGEN_V_PER_RS,   // 1.0 V / (r/s) 峰值电动势系数
  R_BULB: CFG.BULB6_R,              // 48 Ω 6 V 小灯泡灯丝
  P_BULB: CFG.BULB6_RATED,          // 0.75 W 额定功率
  R_GALV: CFG.GALV_R,               // 50 Ω 灵敏电流计表头内阻
  GALV_FS: CFG.GALV_FS,             // 0.15 A 满偏
  VF: CFG.DIODE_VF,                 // 2.0 V LED 正向压降
  RF: CFG.DIODE_RF,                 // 4 Ω LED 正向动态电阻（Tab2 理想二极管口径）
}

/**
 * Tab1 演示用的「两只反接 LED」板：真实 LED 必须串限流电阻，本板载 220 Ω。
 * 6 V 峰值时 i = (6 − 2) / 220 = 18 mA，与真实 LED 板一致。
 * Tab2 引擎按理想二极管（RF = 4 Ω）算，不经这个电阻 —— 两处口径差已在文档留档。
 */
export const LED_BOARD_R = 220

export const LOADS = {
  open: { key: 'open', label: '未接用电器', R: Infinity },
  galv: { key: 'galv', label: `灵敏电流计（${HG.GALV_FS * 1000} mA）`, R: HG.R_GALV },
  bulb: { key: 'bulb', label: `小灯泡 ${6} V / ${HG.P_BULB} W`, R: HG.R_BULB },
  led: { key: 'led', label: '两只反接的 LED（板载 220 Ω）', R: LED_BOARD_R },
}

/** 本课三个转速工作点（r/s） */
export const SPEEDS = [2, 4, 6]

/** 线圈转速 = 飞轮 2 倍（皮带增速） */
export function coilRev(n) {
  return 2 * Math.max(0, n)
}

/** 峰值电动势 Em = n × 1.0 V */
export function emfPeak(n) {
  return Math.max(0, n) * HG.V_PER_RS
}

/** 线圈法线与磁场夹角 α = 2θ（θ 为飞轮转角，rad） */
export function coilPhase(thFly) {
  return 2 * thFly
}

/** 瞬时电动势：交流 = Em·sin α；直流（换向器整流）= Em·|sin α| */
export function emfAt(kind, n, thFly) {
  const Em = emfPeak(n)
  if (!(Em > 0)) return 0
  const sin = Math.sin(coilPhase(thFly))
  return kind === 'dc' ? Em * Math.abs(sin) : Em * sin
}

/** 电流频率（Hz）= 2n：飞轮转 1 圈 = 2 个电流周期 */
export function acFreq(n) {
  return 2 * Math.max(0, n)
}

/** 每秒电流反向次数 = 2f = 4n（飞轮 6 r/s → 24 次） */
export function reversalsPerSec(n) {
  return 4 * Math.max(0, n)
}

/** 回路总电阻（含发电机内阻） */
export function loopR(loadKey, extra = 0) {
  const L = LOADS[loadKey] || LOADS.open
  return Number.isFinite(L.R) ? L.R + HG.R_GEN + extra : Infinity
}

/** 瞬时电流 i = e / R */
export function currentOf(emf, loadKey) {
  const R = loopR(loadKey)
  return Number.isFinite(R) ? emf / R : 0
}

/**
 * 只接小灯泡：峰值电流、瞬时功率峰值、交流平均功率（= 峰值一半）、相对额定比例
 */
export function bulbPoint(n) {
  const Em = emfPeak(n)
  const R = loopR('bulb')
  const Ipk = Em / R
  const Ppk = Ipk * Ipk * HG.R_BULB
  const Pavg = Ppk / 2
  return { n, Em, R, Ipk, Ppk, Pavg, ratio: Pavg / HG.P_BULB, brightPk: Ppk / HG.P_BULB }
}

/** 灯泡亮度（0~1 相对额定） */
export function bulbBrightness(p) {
  return Math.max(0, Math.min(1.6, p / HG.P_BULB))
}

/** 灵敏电流计指针偏转比例（−1 ~ +1 满偏） */
export function galvNeedle(i) {
  return Math.max(-1, Math.min(1, i / HG.GALV_FS))
}

/**
 * 动圈式表头读的是**平均电流**：交流一个周期平均为 0（指针停在 0，靠惯性左右摆）；
 * 脉动直流平均 = (2/π)·Ipk（指针只朝一侧偏）。
 */
export function galvAverage(kind, n) {
  const Em = emfPeak(n)
  if (!(Em > 0)) return 0
  const Ipk = Em / loopR('galv')
  return kind === 'dc' ? (2 / Math.PI) * Ipk : 0
}

/** 单只 LED 的正向电流（板载限流电阻）：|e| ≤ VF 截止 */
export function ledCurrent(emf) {
  const over = Math.abs(emf) - HG.VF
  return over > 0 ? over / LED_BOARD_R : 0
}

/** LED 单只导通占空比：交流 50%，整流后 100% */
export function ledDuty(kind) {
  return kind === 'dc' ? 1 : 0.5
}