/**
 * electricMotorModel.js — 「电动机原理」Tab1 的物理模型（纯函数、无副作用、不含求解器）
 *
 * 一台 4 Ω 小电动机（R_W = CFG.MOTOR_R）串在「电池组 → 开关 → 电流表 → 滑动变阻器 → 电动机」回路里：
 *   · 反电动势        e = K·ω
 *   · 稳态电枢电流    I = (E − e) / Rt，Rt = R_W + Rr + R_A + r（E、r、R_A、RHEO_MAX 全部取自 CFG）
 *   · 稳态转速        K·I = T0 + B·ω   ⇒  ω = (K·E/Rt − T0) / (K²/Rt + B)
 *   · 转矩            τ = K·I·|cosθ|（有换向器，每半圈换向一次，永远同向）
 *                     τ = K·I·cosθ （无换向器，过平衡位置 θ=90° 后反向 → 摆几下停在平衡位置）
 *
 * 电机自身的三个参数（K / T0 / B）与摆动参数（ωd / τd）只在本文件定义（MOTOR_TRIM），
 * 共享件 electricLab.js / CFG 不动 —— 与 Tab2 体检「只改名 + 加法」的约束一致。
 *
 * 第一个使用者：electricMotor「电动机原理」（电学第 11 项）
 */

import { CFG } from '../engine/electricLab'

/** 电机参数：1.5 V 级小电动机（4 Ω 绕组）的空载稳态落在 n ≈ 0.27 ~ 1.89 r/s、I ≈ 0.20 ~ 0.38 A */
export const MOTOR_TRIM = {
  K: 0.12,      // 反电动势常数（V·s/rad），数值上也等于转矩常数（N·m/A）
  T0: 0.02,     // 静摩擦转矩（N·m）
  B: 0.0022,    // 粘滞阻尼（N·m·s/rad）
  OSC_W: 3.0,   // 无换向器时线圈的摆动角频率（rad/s）
  OSC_TAU: 1.2, // 无换向器时摆动衰减时间常数（s）
}

/** 回路总电阻：Rt = R_W + Rr + R_A + r */
export function loopR(Rr, cfg = CFG) {
  return cfg.MOTOR_R + Rr + cfg.AMM_R + cfg.VS.r
}

/**
 * 有换向器时的稳态解（开关闭合、已达稳态）
 * @param {number} Rr  滑动变阻器接入电阻（Ω）
 * @returns {{Rr:number, Rt:number, w:number, n:number, e:number, I:number, stall:boolean}}
 *   w  —— 角速度（rad/s，>0 表示「默认转向」）
 *   n  —— 转速（r/s）
 *   e  —— 反电动势（V）
 *   I  —— 电流（A）
 *   stall —— 静摩擦兜住、转不起来（w = 0，I = E/Rt 堵转电流）
 */
export function steady(Rr, opt = {}) {
  const cfg = opt.cfg ?? CFG
  const T = opt.trim ?? MOTOR_TRIM
  const E = cfg.VS.V
  const Rt = loopR(Rr, cfg)
  const wRaw = (T.K * E / Rt - T.T0) / ((T.K * T.K) / Rt + T.B)
  if (!(wRaw > 0)) {
    return { Rr, Rt, w: 0, n: 0, e: 0, I: E / Rt, stall: true }
  }
  const e = T.K * wRaw
  const I = (E - e) / Rt
  return { Rr, Rt, w: wRaw, n: wRaw / (2 * Math.PI), e, I, stall: false }
}

/** 本课转速扫描的 4 个滑变接入电阻：10 Ω（保护位）→ 5 Ω → 2 Ω → 0 Ω */
export function scanPoints(cfg = CFG) {
  const rMax = cfg.RHEO_MAX
  return [rMax, rMax / 2, rMax / 5, 0]
}

/** 转向符号：对调电源两极（rev）或对调磁极（swapMag）任一改变 → 反转；同时改变 → 不反转 */
export function dirSign(rev, swapMag) {
  return (rev ? -1 : 1) * (swapMag ? -1 : 1)
}

/**
 * 无换向器（拆掉换向器）时线圈的转角（解析式、阻尼摆动，合闸瞬间 θ = 0 且 ω = 0）：
 *   θ(t) = (π/2)·[1 − e^(−t/τ)·(cos(ωd·t) + a·sin(ωd·t))]，a = 1/(τ·ωd)
 *   ω(t) = (π/2)·e^(−t/τ)·sin(ωd·t)·(ωd + 1/(τ²·ωd))
 * θ: 0 → π/2（平衡位置），摆过 90° 再摆回来，来回几下停住。
 * @returns {{th:number, om:number, done:boolean}}
 */
export function swingAt(t, opt = {}) {
  const T = opt.trim ?? MOTOR_TRIM
  const tt = Math.max(0, t)
  const tau = T.OSC_TAU
  const wd = T.OSC_W
  const a = 1 / (tau * wd)
  const env = Math.exp(-tt / tau)
  const c = Math.cos(wd * tt)
  const s = Math.sin(wd * tt)
  const th = (Math.PI / 2) * (1 - env * (c + a * s))
  const om = (Math.PI / 2) * env * s * (wd + 1 / (tau * tau * wd))
  return { th, om, done: env < 0.02 }
}

/**
 * 无换向器时 t 时刻的读数：e = K·ω·cosθ，I = max(0, (E − e)/Rt)
 * @param {number} t   合闸后经过的时间（s）
 * @param {number} Rr  滑动变阻器接入电阻（Ω）
 */
export function noCommAt(t, Rr, opt = {}) {
  const cfg = opt.cfg ?? CFG
  const T = opt.trim ?? MOTOR_TRIM
  const E = cfg.VS.V
  const Rt = loopR(Rr, cfg)
  const { th, om, done } = swingAt(t, opt)
  const e = T.K * om * Math.cos(th)
  const I = Math.max(0, (E - e) / Rt)
  return { th, om, e, I, Rt, done, n: om / (2 * Math.PI) }
}

/** 转矩（N·m）：有换向器 τ = K·I·|cosθ|；无换向器 τ = K·I·cosθ */
export function torque(K, I, th, hasComm) {
  return K * I * (hasComm ? Math.abs(Math.cos(th)) : Math.cos(th))
}