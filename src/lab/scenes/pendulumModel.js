/**
 * pendulumModel.js — 「单摆测重力加速度」物理模型（纯函数，无 DOM）
 *
 * 口径（与 docs/references/pendulum/*.md 一致）：
 *  · 摆长 L = 摆线长 l + 摆球半径 r；摆球 d = 40 mm 实心钢球 → r = 0.020 m
 *  · 小角度周期 T = 2π√(L/g)；有限摆角用级数修正
 *      T = T₀·(1 + ¼sin²(θ₀/2) + 9/64·sin⁴(θ₀/2) + 25/256·sin⁶(θ₀/2))
 *  · 累积法：从摆球经过最低点（同方向）开始计时，数 n 次全振动 → t = n·T
 *  · 模型含固定按表误差 +0.15 s（人按停表反应偏慢，系统误差口径）：
 *      t_测 = round(n·T + 0.15, 0.01 s)，T_测 = t_测 / n，g_测 = 4π²L / T_测²
 *  · 数据处理：T²–L 图线（最小二乘）斜率 k → g = 4π² / k
 */

export const G_TRUE = 9.8 // m/s²：本模型设定的“当地重力加速度”
export const BOB_D = 0.04 // 摆球直径 40 mm（实心钢球）
export const BOB_R = BOB_D / 2 // 20 mm
export const BOB_MASS = 0.262 // kg（ρ钢 7.8 g/cm³ × V）
export const TIMER_ERR = 0.15 // s：停表按表误差（固定 +0.15 s）
export const LENGTH_STEPS = [0.5, 0.8, 1.0, 1.2] // 摆线长 l 档位（m）
export const ANGLE_STEPS = [5, 12, 20] // 摆角 θ₀ 档位（°）；5° 为小角度
export const COUNT_STEPS = [10, 30, 50] // 全振动次数 n 档位
export const SMALL_ANGLE = 5 // °：摆角 ≤ 5° 视为小角度（简谐）
export const DEFAULTS = { l: 1.0, theta0: 5, n: 30 }
export const RUN_SCREEN = 5.4 // s：Tab2「释放摆球并计时」的画面时长（倍率加速）

export const deg2rad = (d) => (d * Math.PI) / 180
export const rad2deg = (r) => (r * 180) / Math.PI
export const fmt = (v, d = 2) => (Number.isFinite(v) ? v.toFixed(d) : '—')

/** 摆长 L = 摆线长 l + 摆球半径 r（默认 20 mm） */
export function effectiveLength(l, d = BOB_D) {
  return l + d / 2
}

/** 小角度周期 T₀ = 2π√(L/g) */
export function smallPeriod(L, g = G_TRUE) {
  return 2 * Math.PI * Math.sqrt(L / g)
}

/** 有限摆角周期（级数到 sin⁶，20° 内误差 < 1e-4） */
export function periodAt(L, g = G_TRUE, thetaDeg = SMALL_ANGLE) {
  const s = Math.sin(deg2rad(Math.abs(thetaDeg)) / 2)
  const s2 = s * s
  const k = 1 + 0.25 * s2 + (9 / 64) * s2 * s2 + (25 / 256) * s2 * s2 * s2
  return smallPeriod(L, g) * k
}

/** 周期偏大系数（相对小角度） */
export function periodFactor(thetaDeg) {
  const s = Math.sin(deg2rad(Math.abs(thetaDeg)) / 2)
  const s2 = s * s
  return 1 + 0.25 * s2 + (9 / 64) * s2 * s2 + (25 / 256) * s2 * s2 * s2
}

/** 由周期求 g：g = 4π²L / T² */
export function gFromPeriod(L, T) {
  return (4 * Math.PI * Math.PI * L) / (T * T)
}

export function trialKey(l, theta0, n) {
  return `${l}|${theta0}|${n}`
}

/**
 * 一组测量：给定摆线长 l、摆角 θ₀、全振动次数 n → 停表读数 t 与测得 g。
 * 返回的 T（精确周期）用于动画节奏；Tmeas / g 为“测得值”（含 +0.15 s 按表误差）。
 */
export function measureTrial({ l = DEFAULTS.l, theta0 = DEFAULTS.theta0, n = DEFAULTS.n, g = G_TRUE, d = BOB_D, timerErr = TIMER_ERR } = {}) {
  const L = effectiveLength(l, d)
  const T = periodAt(L, g, theta0)
  const tExact = n * T
  const t = Math.round((tExact + timerErr) * 100) / 100
  const Tmeas = t / n
  const gMeas = gFromPeriod(L, Tmeas)
  const errPct = ((gMeas - g) / g) * 100
  return {
    key: trialKey(l, theta0, n), l, theta0, n, d,
    L, T, tExact, timerErr, t, Tmeas, T2: Tmeas * Tmeas, g: gMeas, errPct,
    small: theta0 <= SMALL_ANGLE,
  }
}

/** 无按表误差的理想一组（Tab1 画 T²–L 图线用） */
export function idealTrial(l, g = G_TRUE, d = BOB_D) {
  const L = effectiveLength(l, d)
  const T = smallPeriod(L, g)
  return { l, L, T, T2: T * T }
}

/** 释放后经过 τ（真实秒）的摆动状态：θ(τ) = θ₀·cos(2πτ/T)（τ = 0 在最大位移处） */
export function swingState(trial, tau) {
  const T = trial.T
  const w = (2 * Math.PI) / T
  const theta = deg2rad(trial.theta0) * Math.cos(w * tau)
  const tStart = T / 4 // 第一次经过最低点（开始计时）
  const tStop = tStart + trial.n * T + trial.timerErr
  const started = tau >= tStart
  const raw = started ? (tau - tStart) / T : 0
  const count = started ? Math.max(0, Math.min(trial.n, Math.floor(raw + 1e-9))) : 0
  const stopwatch = started ? Math.min(trial.t, Math.max(0, tau - tStart)) : 0
  const stopped = tau >= tStop
  return { theta, deg: rad2deg(theta), started, count, stopwatch, stopped, tStart, tStop }
}

/** 整组释放动画的时间轴：真实总时长 tStop 与画面倍率 speed */
export function trialTimeline(trial) {
  const T = trial.T
  const tStart = T / 4
  const tStop = tStart + trial.n * T + trial.timerErr
  const speed = tStop / RUN_SCREEN
  return { tStart, tStop, speed, screen: RUN_SCREEN }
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
  minPoints: 4, // 至少 4 个不同摆长（小角度）
  r2Min: 0.999, // T²–L 线性相关系数
  gTolPct: 2.0, // |g拟合 − 9.80| / 9.80 ≤ 2%
  maxAngleDeg: SMALL_ANGLE,
}

/** 数据处理：只用小角度（θ₀ ≤ 5°）记录拟合 T²–L */
export function analyzeRecords(records = []) {
  const small = records.filter((r) => r.theta0 <= GATE.maxAngleDeg)
  const lengths = [...new Set(small.map((r) => r.l))].sort((a, b) => a - b)
  const xs = small.map((r) => r.L)
  const ys = small.map((r) => r.T2)
  const fit = linfit(xs, ys)
  const gFit = fit.slope > 0 ? (4 * Math.PI * Math.PI) / fit.slope : NaN
  const errPct = ((gFit - G_TRUE) / G_TRUE) * 100
  const r2Ok = Number.isFinite(fit.r2) && fit.r2 >= GATE.r2Min
  const gOk = Number.isFinite(errPct) && Math.abs(errPct) <= GATE.gTolPct
  const needLengths = Math.max(0, GATE.minPoints - lengths.length)
  const ok = needLengths === 0 && r2Ok && gOk
  return { small, smallCount: small.length, lengths, fit, gFit, errPct, r2Ok, gOk, needLengths, ok, bigCount: records.length - small.length }
}

/** 结论闸门文案 */
export function concludePendulum(records = []) {
  const a = analyzeRecords(records)
  if (records.length === 0) {
    return { ...a, done: false, msg: '先按「选摆长 → 释放摆球并计时 → 读卡 → 📌 记录数据」测几组；至少 4 个不同摆长（小角度 5°）后再点「✓ 得出结论」。' }
  }
  if (!a.ok) {
    const miss = []
    if (a.needLengths > 0) miss.push(`还差 ${a.needLengths} 个不同摆长的小角度（5°）数据`)
    if (a.needLengths === 0 && !a.r2Ok) miss.push(`T²–L 线性不佳（r² = ${fmt(a.fit.r2, 4)} < ${GATE.r2Min}）`)
    if (a.needLengths === 0 && !a.gOk) miss.push(`4π²/k = ${fmt(a.gFit)} m/s²，与 9.80 相差 ${fmt(Math.abs(a.errPct), 1)}% > 2%`)
    if (a.smallCount < GATE.minPoints && a.bigCount > 0) miss.push(`大摆角记录（${a.bigCount} 组）不能用于求 g`)
    return { ...a, done: false, msg: `未达标：${miss.join('；') || '数据不足'}。` }
  }
  return {
    ...a,
    done: true,
    msg: `✓ 达标：T²–L 图线是一条过原点的直线（r² = ${fmt(a.fit.r2, 4)}），斜率 k = ${fmt(a.fit.slope, 3)} s²/m → g = 4π²/k = ${fmt(a.gFit)} m/s²（与 9.80 相差 ${a.errPct >= 0 ? '+' : ''}${fmt(a.errPct, 2)}%）。T² 与 L 成正比、T 与 √L 成正比。`,
  }
}

/** 追加一条记录（同参数只记 1 次） */
export function addPendulumRecord(records, rec) {
  if (records.some((r) => r.key === rec.key)) {
    return { ok: false, records, reason: '这组参数已经记录过了 —— 换一个摆长 l、摆角或次数再测。' }
  }
  return { ok: true, records: [...records, rec], reason: '' }
}