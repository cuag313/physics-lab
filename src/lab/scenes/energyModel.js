/**
 * energyModel.js — 验证机械能守恒定律（自由落体 + 打点计时器纸带）物理模型
 *
 * 口径（人教 2019 必修二 第八章第 5 节）：
 *   - 打点计时器 50 Hz（T = 0.02 s），重锤拖着纸带自由下落，第 1 点（点 0）为释放点。
 *   - 阻力合力 F_f = 0.054 N（纸带与限位孔摩擦 + 空气阻力），恒定 → a = g − F_f/m。
 *     重锤 100 / 200 / 300 g → a = 9.260 / 9.530 / 9.620 m/s²，ΔEk 比 ΔEp 分别小 5.51% / 2.76% / 1.84%。
 *   - 某点瞬时速度用「中间时刻速度」：v_n = (s_{n+1} − s_{n−1}) / (2T)，首末点不能用。
 *   - 验证：ΔEp/m = g·Δh 与 ΔEk/m = ½(v_B² − v_A²) 比较，|误差| ≤ 5% 记合格；
 *     质量 m 约去，无需测量质量。
 *   - 纸带读数到 0.1 mm（毫米刻度尺估读）。
 * 所有数字只在本文件产生，界面（Tab1 / Tab2）只调用这里的函数。
 */
export const G = 9.8 // m/s²
export const FREQ = 50 // Hz
export const T_DOT = 1 / FREQ // 0.02 s
export const TAPE_DOTS = 13 // 点 0..12（下落约 23–28 cm）
export const FRIC_FORCE = 0.054 // N
export const MASSES = [100, 200, 300] // g
export const MASS_DEFAULT = 300 // g
export const H_MIN_CM = 5 // 选点间距下限
export const TOL_PCT = 5 // 误差允许上限（%）
export const MIN_TRIALS = 3 // 至少 3 组不同区间
export const RULER_MM = 300 // 毫米刻度尺 0–30 cm

const round01mm = (m) => Math.round(m * 1e4) / 1e4

/** 重锤实际加速度：a = g − F_f / m */
export function accelOf({ massG = MASS_DEFAULT, fricN = FRIC_FORCE } = {}) {
  const m = massG / 1000
  return G - fricN / m
}

/** 生成一条纸带：dots[i] = { i, t, s }，s 为第 i 点相对点 0 的位移（m，0.1 mm 取整） */
export function makeTape({ massG = MASS_DEFAULT, fricN = FRIC_FORCE, n = TAPE_DOTS } = {}) {
  const a = accelOf({ massG, fricN })
  const dots = []
  for (let i = 0; i < n; i += 1) {
    const t = i * T_DOT
    dots.push({ i, t, s: round01mm(0.5 * a * t * t) })
  }
  return { massG, fricN, a, dots, n }
}

/** 中间时刻速度 v_i = (s_{i+1} − s_{i−1}) / (2T)；首末点不可用 */
export function velAt(tape, i) {
  const n = tape.dots.length
  if (!Number.isInteger(i) || i <= 0 || i >= n - 1) {
    return { ok: false, v: 0, reason: i === 0 ? '点 0 是释放点，不能用中间时刻法' : i >= n - 1 ? '最后一个点后面没有点，不能用中间时刻法' : '不能选这个点' }
  }
  const v = (tape.dots[i + 1].s - tape.dots[i - 1].s) / (2 * T_DOT)
  return { ok: true, v, reason: '' }
}

/** 易错：用前一段的平均速度 (s_i − s_{i−1})/T 当作 i 点瞬时速度（偏小） */
export function velFromPrev(tape, i) {
  if (!Number.isInteger(i) || i <= 0 || i >= tape.dots.length) return { ok: false, v: 0 }
  return { ok: true, v: (tape.dots[i].s - tape.dots[i - 1].s) / T_DOT }
}

/** 两点区间 [A, B] 验证：Δh = s_B − s_A；返回 null 表示该区间不可用 */
export function analyzePair(tape, A, B) {
  const n = tape.dots.length
  if (!Number.isInteger(A) || !Number.isInteger(B)) return null
  if (A >= B) return null
  if (A <= 0 || B >= n - 1) return null
  const dh = tape.dots[B].s - tape.dots[A].s
  if (dh < H_MIN_CM / 100 - 1e-9) return null
  const vA = velAt(tape, A).v
  const vB = velAt(tape, B).v
  const eA = 0.5 * vA * vA
  const eB = 0.5 * vB * vB
  const dEk = eB - eA
  const dEp = G * dh
  const ratio = dEk / dEp
  const errPct = ((dEp - dEk) / dEp) * 100
  return {
    A, B, dh, dhCm: dh * 100, vA, vB, eA, eB, dEk, dEp, ratio, errPct,
    pass: Math.abs(errPct) <= TOL_PCT,
  }
}

/** E–h 三线数据：ek、ep（以纸带最低点为重力势能零点）、etot = ek + ep（J/kg） */
export function energySeries(tape) {
  const dots = tape.dots
  const sMax = dots[dots.length - 1].s
  const out = []
  for (let i = 1; i < dots.length - 1; i += 1) {
    const v = velAt(tape, i).v
    const ek = 0.5 * v * v
    const ep = G * (sMax - dots[i].s)
    out.push({ i, s: dots[i].s, sCm: dots[i].s * 100, v, ek, ep, etot: ek + ep })
  }
  return out
}

/** 过原点最小二乘斜率 k = Σxy / Σx²（用于 ½v²–h 图像，斜率应≈g） */
export function slopeOf(xs, ys) {
  let sxy = 0
  let sxx = 0
  for (let i = 0; i < xs.length; i += 1) {
    sxy += xs[i] * ys[i]
    sxx += xs[i] * xs[i]
  }
  return sxx > 0 ? sxy / sxx : 0
}

export function trialKey(rec) {
  return `${rec.massG}|${rec.A}|${rec.B}`
}

/** 加入一条记录（同一重锤 + 同一区间不重复计数） */
export function addTrial(records, rec) {
  const key = trialKey(rec)
  if (records.some((r) => r.key === key)) return { records, added: false, key }
  return { records: [...records, { ...rec, key }], added: true, key }
}

/** 结论闸门：≥ 3 组合格记录（不同重锤/区间均可）→ done */
export function concludeEnergy(records) {
  const passN = records.filter((r) => r.pass).length
  const failN = records.length - passN
  const done = passN >= MIN_TRIALS
  let msg
  if (done) msg = `在误差允许范围内，重锤减少的重力势能等于增加的动能 → 机械能守恒 ✓`
  else if (failN > 0 && passN === 0) msg = `已有 ${failN} 组误差超过 ${TOL_PCT}%：阻力影响偏大，换用质量更大的重锤再测`
  else if (failN > 0) msg = `合格 ${passN}/${MIN_TRIALS} 组，另有 ${failN} 组超差（阻力偏大）：换用质量更大的重锤再测`
  else msg = `还需 ${MIN_TRIALS - passN} 组不同区间的合格记录`
  return { done, passN, failN, need: Math.max(0, MIN_TRIALS - passN), msg }
}

/** 纸带点是否可用（Tab2 点选）：首末点与间距不足给出原因 */
export function pickReason(tape, A, B) {
  const n = tape.dots.length
  if (A == null || B == null) return { ok: false, reason: '请在放大纸带上点选 A、B 两个计数点', pair: null }
  if (A === B) return { ok: false, reason: 'A、B 不能是同一点', pair: null }
  if (A === 0 || B === 0) return { ok: false, reason: '点 0 是释放点，不能用中间时刻法求速度', pair: null }
  if (A === n - 1 || B === n - 1) return { ok: false, reason: '最后一点后面没有点，不能用中间时刻法求速度', pair: null }
  if (Math.abs(tape.dots[B].s - tape.dots[A].s) < H_MIN_CM / 100 - 1e-9) {
    return { ok: false, reason: `A、B 间距太小（需 ≥ ${H_MIN_CM} cm），测量误差会被放大`, pair: null }
  }
  const pair = analyzePair(tape, Math.min(A, B), Math.max(A, B))
  return { ok: !!pair, reason: pair ? '' : '该区间不可用', pair }
}