/**
 * shmModel.js — 「简谐运动 · 弹簧振子」物理模型（纯函数，无 DOM）
 *
 * 口径（人教 2019 选择性必修一 第二章 2.1 简谐运动 / 2.2 简谐运动的描述）：
 *  · 水平弹簧振子（光滑水平面）：弹簧劲度系数 k（N/m），振子质量 m（kg），振幅 A（m）
 *  · 回复力 F = −kx，加速度 a = −(k/m)·x，角频率 ω = √(k/m)，周期 T = 2π√(m/k)，f = 1/T
 *  · 从最大位移 x = +A 处静止释放（τ = 0）：
 *      x(τ) = A·cos(ωτ)，v(τ) = −Aω·sin(ωτ)，a(τ) = −Aω²·cos(ωτ) = −(k/m)x
 *  · 能量（理想无阻尼，机械能守恒）：Ep = ½kx²，Ek = ½mv² = ½k(A² − x²)，E = Ek + Ep = ½kA² = ½mv_max²
 *  · 累积法测周期（实验口径）：从最大位移释放，第一次经过平衡位置（x = 0）时按表起表，
 *    之后每同方向经过平衡位置计 1 次全振动；数满 n 次停表。模型含固定按表误差 +0.10 s：
 *      t = round(n·T + 0.10, 0.01 s)，T测 = t/n
 *  · 数据处理：固定 k = 20 N/m、A = 0.10 m，只改 m（0.20 / 0.30 / 0.50 / 1.00 kg），
 *    作 T²–m 图线（最小二乘，含截距）：T² = (4π²/k)·m → k拟合 = 4π²/斜率；A 或 k 变化过的记录仅作对照（等时性），不计入拟合。
 *  · 周期与振幅无关（等时性）：A = 0.05 / 0.10 / 0.15 m → T 相同。
 */

export const K_STEPS = [10, 20, 40] // N/m
export const M_STEPS = [0.2, 0.3, 0.5, 1.0] // kg
export const A_STEPS = [0.05, 0.1, 0.15] // m
export const N_STEPS = [5, 10, 20] // 全振动次数 n
export const DEFAULTS = { k: 20, m: 0.5, A: 0.1, n: 10 }
export const FIT_K = 20 // N/m：T²–m 拟合的固定劲度系数
export const FIT_A = 0.1 // m：T²–m 拟合的固定振幅
export const TIMER_ERR = 0.1 // s：停表按表误差（固定 +0.10 s）
export const RUN_SCREEN = 4.8 // s：Tab2「释放振子并计时」的画面时长（慢放/加速倍率见 trialTimeline）

export const fmt = (v, d = 2) => (Number.isFinite(v) ? v.toFixed(d) : '—')
export const signed = (v, d = 2) => `${v >= 0 ? '+' : ''}${Number.isFinite(v) ? v.toFixed(d) : '—'}`

/** 角频率 ω = √(k/m)（rad/s） */
export function omega(k, m) {
  return Math.sqrt(k / m)
}

/** 周期 T = 2π√(m/k)（s） */
export function period(k, m) {
  return 2 * Math.PI * Math.sqrt(m / k)
}

/** 频率 f = 1/T（Hz） */
export function freq(k, m) {
  return 1 / period(k, m)
}

export function shmKey(k, m, A, n) {
  return `${k}|${m}|${A}|${n}`
}

/** 理想 T²–m 数据点（Tab1 图线用，无按表误差） */
export function idealPoint(m, k = FIT_K) {
  const T = period(k, m)
  return { m, T, T2: T * T }
}

/** 释放后经过 τ（真实秒）的振子状态（τ = 0 在 x = +A 最大位移处，v = 0） */
export function shmState(trial, tau) {
  const w = omega(trial.k, trial.m)
  const phi = w * tau
  const x = trial.A * Math.cos(phi)
  const v = -trial.A * w * Math.sin(phi)
  const a = -(trial.k / trial.m) * x
  const F = -trial.k * x
  return { tau, phi, x, v, a, F, w, vMax: trial.A * w, aMax: (trial.k / trial.m) * trial.A, FMax: trial.k * trial.A }
}

/** 能量（理想无阻尼）：E = ½kA² 守恒，Ek 与 Ep 相互转化 */
export function energyAt(trial, tau) {
  const st = shmState(trial, tau)
  const E = 0.5 * trial.k * trial.A * trial.A
  const Ep = 0.5 * trial.k * st.x * st.x
  const Ek = 0.5 * trial.m * st.v * st.v
  return { E, Ek, Ep, x: st.x, v: st.v, EkFrac: E > 0 ? Ek / E : 0, EpFrac: E > 0 ? Ep / E : 0 }
}

/**
 * 一组“实验”：k、m、A、n → 真实周期 T、停表读数 t（含固定按表误差 +0.10 s）、测得周期 T测 = t/n。
 */
export function shmTrial({ k = DEFAULTS.k, m = DEFAULTS.m, A = DEFAULTS.A, n = DEFAULTS.n, timerErr = TIMER_ERR } = {}) {
  const T = period(k, m)
  const w = omega(k, m)
  const tExact = n * T
  const t = Math.round((tExact + timerErr) * 100) / 100
  const Tmeas = t / n
  const errPct = ((Tmeas - T) / T) * 100
  const E = 0.5 * k * A * A
  return {
    key: shmKey(k, m, A, n), k, m, A, n,
    T, T2: T * T, omega: w, freq: 1 / T,
    vMax: w * A, aMax: (k / m) * A, FMax: k * A, E,
    tExact, timerErr, t, Tmeas, Tmeas2: Tmeas * Tmeas, errPct,
    inFit: k === FIT_K && A === FIT_A,
  }
}

/** 整组释放动画的时间轴：真实总时长 tStop 与画面倍率（画面 4.8 s；speed > 1 表示慢放） */
export function trialTimeline(trial) {
  const T = trial.T
  const tStart = T / 4
  const tStop = tStart + trial.n * T + trial.timerErr
  return { tStart, tStop, speed: tStop / RUN_SCREEN, screen: RUN_SCREEN }
}

/** 释放后经过 τ（真实秒）的计时状态：过平衡位置起表、同方向过平衡位置计 1 次、数满 n 次停表 */
export function runState(trial, tau) {
  const T = trial.T
  const tStart = T / 4
  const tStop = tStart + trial.n * T + trial.timerErr
  const st = shmState(trial, tau)
  const started = tau >= tStart
  const raw = started ? (tau - tStart) / T : 0
  const count = started ? Math.max(0, Math.min(trial.n, Math.floor(raw + 1e-9))) : 0
  const stopwatch = started ? Math.min(trial.t, Math.max(0, tau - tStart)) : 0
  const stopped = tau >= tStop
  return { ...st, started, count, stopwatch, stopped, tStart, tStop }
}

/** 线性最小二乘：y = slope·x + intercept，r² */
export function linfit(xs, ys) {
  const n = Math.min(xs.length, ys.length)
  if (n < 2) return { n, slope: NaN, intercept: NaN, r2: NaN }
  let sx = 0
  let sy = 0
  let sxx = 0
  let sxy = 0
  let syy = 0
  for (let i = 0; i < n; i += 1) {
    const x = xs[i]
    const y = ys[i]
    sx += x; sy += y; sxx += x * x; sxy += x * y; syy += y * y
  }
  const mx = sx / n
  const my = sy / n
  const vxx = sxx - n * mx * mx
  const vxy = sxy - n * mx * my
  const vyy = syy - n * my * my
  if (!(vxx > 0)) return { n, slope: NaN, intercept: NaN, r2: NaN }
  const slope = vxy / vxx
  const intercept = my - slope * mx
  const r2 = vyy > 0 ? (vxy * vxy) / (vxx * vyy) : 0
  return { n, slope, intercept, r2, mx, my }
}

export const GATE = {
  minPoints: 4, // 至少 4 个不同质量 m（k = 20 N/m、A = 0.10 m 的条件下）
  r2Min: 0.999, // T²–m 线性相关系数
  kTolPct: 2.0, // |k拟合 − 20| / 20 ≤ 2%
}

/** 数据处理：只用 k = 20 N/m 且 A = 0.10 m 的记录拟合 T²–m（其余为对照） */
export function analyzeRecords(records = []) {
  const fitRecs = records.filter((r) => r.inFit)
  const control = records.filter((r) => !r.inFit)
  const masses = [...new Set(fitRecs.map((r) => r.m))].sort((a, b) => a - b)
  const xs = fitRecs.map((r) => r.m)
  const ys = fitRecs.map((r) => r.Tmeas2)
  const fit = linfit(xs, ys)
  const kFit = fit.slope > 0 ? (4 * Math.PI * Math.PI) / fit.slope : NaN
  const errPct = ((kFit - FIT_K) / FIT_K) * 100
  const r2Ok = Number.isFinite(fit.r2) && fit.r2 >= GATE.r2Min
  const kOk = Number.isFinite(errPct) && Math.abs(errPct) <= GATE.kTolPct
  const needM = Math.max(0, GATE.minPoints - masses.length)
  const ok = needM === 0 && r2Ok && kOk
  return { fitRecs, control, fitCount: fitRecs.length, masses, fit, kFit, errPct, r2Ok, kOk, needM, ok, controlCount: control.length }
}

/** 结论闸门文案 */
export function concludeShm(records = []) {
  const a = analyzeRecords(records)
  if (records.length === 0) {
    return { ...a, done: false, msg: '先按「选 k、m、A、n → 释放振子并计时 → 读卡 → 📌 记录数据」测几组；在 k = 20 N/m、A = 0.10 m 下至少测 4 个不同质量 m 后再点「✓ 得出结论」。' }
  }
  if (!a.ok) {
    const miss = []
    if (a.needM > 0) miss.push(`还差 ${a.needM} 个不同质量 m 的数据（k = 20 N/m、A = 0.10 m）`)
    if (a.needM === 0 && !a.r2Ok) miss.push(`T²–m 线性不佳（r² = ${fmt(a.fit.r2, 4)} < ${GATE.r2Min}）`)
    if (a.needM === 0 && !a.kOk) miss.push(`4π²/斜率 = ${fmt(a.kFit)} N/m，与 20 N/m 相差 ${fmt(Math.abs(a.errPct), 1)}% > 2%`)
    if (a.controlCount > 0 && !a.ok) miss.push(`改了 k 或 A 的对照记录（${a.controlCount} 组）不能计入 T²–m 拟合`)
    return { ...a, done: false, msg: `未达标：${miss.join('；') || '数据不足'}。` }
  }
  return {
    ...a,
    done: true,
    msg: `✓ 达标：T²–m 图线是一条过原点的直线（r² = ${fmt(a.fit.r2, 4)}），斜率 = ${fmt(a.fit.slope, 3)} s²/kg → k = 4π²/斜率 = ${fmt(a.kFit)} N/m（与 20 N/m 相差 ${signed(a.errPct, 2)}%）。T² ∝ m，即 T ∝ √m，与 T = 2π√(m/k) 一致。`,
  }
}

/** 追加一条记录（同参数只记 1 次） */
export function addShmRecord(records, rec) {
  if (records.some((r) => r.key === rec.key)) {
    return { ok: false, records, reason: '这组参数已经记录过了 —— 换一个 k、m、A 或次数再测。' }
  }
  return { ok: true, records: [...records, rec], reason: '' }
}