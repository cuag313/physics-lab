/**
 * decayModel.js — 「放射性衰变与半衰期模拟」物理模型（纯函数，界面不写公式）
 *
 * 物理口径：
 *   1) 单个原子核何时衰变完全随机、不可预测；大量原子核的衰变服从统计规律：
 *        N(t) = N₀ · (1/2)^(t / T½)
 *      每个核的寿命 τ 服从指数分布 P(τ > t) = (1/2)^(t / T½)，平均寿命 τ̄ = T½ / ln2。
 *      抽样方法：u ∈ (0,1) 均匀随机 → τ = −ln(u) / λ，λ = ln2 / T½（反变换法，严格服从该分布）。
 *   2) 剩一半（N₀/2）用时 T½，剩 1/4（N₀/4）用时 2T½ —— 与初始核数 N₀ 无关。
 *   3) 半衰期由原子核自身结构决定，是统计规律：不随温度、压强、化学状态改变；不同核素 T½ 不同。
 *   4) 三种射线：α（氦核流，⁴₂He，+2e，电离最强、穿透最弱，一张纸可挡）；
 *                β（高速电子流，⁰₋₁e，−e，中等，几毫米铝板可挡）；
 *                γ（高能光子流，不带电，电离最弱、穿透最强，需几厘米铅板明显减弱）。
 *      吸收片透过率 TRANSMIT 为「相对计数率示意值」，用于课堂对比，不是精密实验数据。
 *
 * 说明：真实放射性核素半衰期从秒到百亿年不等；课堂仿真把 T½ 压缩到 5–20 s（慢动示意），
 *      屏幕时间与真实时间按比例缩放，N(t) 的指数规律与空间/计数关系严格按模型计算。
 */

export const LN2 = Math.LN2

/* ---------------- 可调参数 ---------------- */
export const N0_OPTIONS = [100, 200, 400]
export const N0_DEFAULT = 200
export const T_HALF_MIN = 5
export const T_HALF_MAX = 20
export const T_HALF_STEP = 1
export const T_HALF_DEFAULT = 10 // s（慢动示意）
export const DECAY_TARGET_FRACTION = 0.75 // 衰变掉 3/4（剩余 1/4）时停止自动计时
export const DEMO_SEED = 20261219

/* ---------------- 基础公式 ---------------- */
/** 衰变常量 λ = ln2 / T½（T½ ≤ 0 返回 NaN） */
export function decayConstant(T) {
  return T > 0 ? LN2 / T : NaN
}

/** 理论剩余核数 N(t) = N₀·(1/2)^(t/T½) */
export function remainingExpected(N0, t, T) {
  if (!(T > 0) || !(N0 >= 0)) return NaN
  if (t <= 0) return N0
  return N0 * Math.pow(0.5, t / T)
}

/** 理论已衰变核数 N₀ − N(t) */
export function decayedExpected(N0, t, T) {
  const r = remainingExpected(N0, t, T)
  return Number.isNaN(r) ? NaN : N0 - r
}

/** 一个核在 dt 时间内仍不衰变的概率 P = (1/2)^(dt/T½) */
export function survivalProb(T, dt) {
  if (!(T > 0)) return NaN
  if (dt <= 0) return 1
  return Math.pow(0.5, dt / T)
}

/* ---------------- 随机数（固定种子，结果可复现） ---------------- */
export function mulberry32(seed) {
  let a = seed >>> 0
  return function next() {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * 为 N₀ 个原子核抽取各自的衰变时刻（升序）
 * 每个核寿命 τ = −ln(u)/λ，u ∈ (0,1] 均匀分布 → P(τ > t) = (1/2)^(t/T½)
 */
export function sampleDecayTimes(N0, T, rng = Math.random) {
  if (!(T > 0) || !(N0 > 0)) return []
  const lambda = LN2 / T
  const times = []
  for (let i = 0; i < N0; i++) {
    let u = rng()
    if (u <= 1e-12) u = 1e-12
    times.push(-Math.log(u) / lambda)
  }
  times.sort((a, b) => a - b)
  return times
}

/** 与衰变时刻一一对应的均匀随机数序列 us[i]：判定第 i 个衰变放出的粒子能否穿过吸收片（us[i] < 透过率） */
export function sampleUniforms(N0, rng = Math.random) {
  const us = new Array(N0)
  for (let i = 0; i < N0; i++) us[i] = rng()
  return us
}

/* ---------------- 由衰变时刻表读数 ---------------- */
/** t 时刻剩余未衰变的核数（τ > t 的个数；二分查找） */
export function countRemaining(times, t) {
  let lo = 0
  let hi = times.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (times[mid] <= t) lo = mid + 1
    else hi = mid
  }
  return times.length - lo
}

/** (t0, t1] 时间段内衰变的核数 = N(t0) − N(t1) */
export function countInWindow(times, t0, t1) {
  if (!(t1 > t0)) return 0
  return countRemaining(times, t0) - countRemaining(times, t1)
}

/** 剩一半用时 t₁（第 N₀/2 个核衰变的时刻）与剩 1/4 用时 t₂（第 3N₀/4 个核衰变的时刻） */
export function estimateHalfLife(times, N0) {
  if (!times || N0 < 4 || times.length < N0) return null
  const kHalf = Math.floor(N0 / 2)
  const kQuarter = Math.floor((3 * N0) / 4)
  const tHalf = times[kHalf - 1]
  const tQuarter = times[kQuarter - 1]
  return {
    tHalf,
    tQuarter,
    ratio: tHalf > 0 ? tQuarter / tHalf : NaN,
    halfFromN: N0 - kHalf, // N₀/2（整数核数向下取整）
    quarterFromN: N0 - kQuarter,
  }
}

/** 由 N–t 实测曲线最小二乘拟合 ln N = ln N₀ − λt → T½ = ln2/λ（点不足或斜率非负返回 null） */
export function fitHalfLifeFromCurve(points) {
  const pts = (points || []).filter(p => p && p.N > 0)
  const n = pts.length
  if (n < 2) return null
  let sx = 0
  let sy = 0
  let sxx = 0
  let sxy = 0
  for (const p of pts) {
    const y = Math.log(p.N)
    sx += p.t
    sy += y
    sxx += p.t * p.t
    sxy += p.t * y
  }
  const den = n * sxx - sx * sx
  if (Math.abs(den) < 1e-12) return null
  const slope = (n * sxy - sx * sy) / den
  if (!(slope < 0)) return null
  const lambda = -slope
  return { lambda, T: LN2 / lambda }
}

/** 理论曲线采样点（t = 0 … tMax，共 n+1 个） */
export function theoryCurve(N0, T, tMax, n = 60) {
  if (!(T > 0) || !(N0 >= 0) || !(tMax > 0)) return []
  const pts = []
  for (let i = 0; i <= n; i++) {
    const t = (tMax * i) / n
    pts.push({ t, N: remainingExpected(N0, t, T) })
  }
  return pts
}

/* ---------------- 三种射线 ---------------- */
export const RAY_ORDER = ['alpha', 'beta', 'gamma']
export const RAY_TYPES = {
  alpha: {
    key: 'alpha', symbol: 'α', name: 'α 射线', nuclide: '钋-210（²¹⁰Po）', sourceLabel: 'α 源 ²¹⁰Po',
    radiation: '氦核 ⁴₂He', charge: '+2e', speed: '约 0.1c', mass: '4 u',
    ionization: '最强', penetration: '最弱', airRange: '空气中几厘米（约 3–5 cm）', blockText: '一张纸就能挡住',
    color: '#E53935', colorName: '红', particleText: '⁴₂He 原子核流', speedPx: 86,
  },
  beta: {
    key: 'beta', symbol: 'β', name: 'β 射线', nuclide: '锶-90 / 钇-90（⁹⁰Sr/⁹⁰Y）', sourceLabel: 'β 源 ⁹⁰Sr',
    radiation: '高速电子 ⁰₋₁e', charge: '−e', speed: '约 0.99c', mass: '≈ mₑ',
    ionization: '较强', penetration: '中等', airRange: '空气中可达几米', blockText: '几毫米铝板可挡住',
    color: '#1E88E5', colorName: '蓝', particleText: '高速电子流', speedPx: 250,
  },
  gamma: {
    key: 'gamma', symbol: 'γ', name: 'γ 射线', nuclide: '钴-60（⁶⁰Co）', sourceLabel: 'γ 源 ⁶⁰Co',
    radiation: '高能光子（电磁波）', charge: '0', speed: 'c（光速）', mass: '0（静质量）',
    ionization: '最弱', penetration: '最强', airRange: '空气中可传很远', blockText: '几厘米厚铅板才能明显减弱',
    color: '#8E24AA', colorName: '紫', particleText: '高能光子流', speedPx: 520,
  },
}

/* ---------------- 吸收片与透过率（示意值） ---------------- */
export const ABSORBER_ORDER = ['none', 'paper', 'al', 'lead']
export const ABSORBERS = {
  none: { key: 'none', name: '不放吸收片', short: '无', thickText: '', color: '#90A4AE' },
  paper: { key: 'paper', name: '一张纸', short: '纸', thickText: '≈ 0.1 mm', color: '#F9A825' },
  al: { key: 'al', name: '3 mm 铝板', short: '铝板', thickText: '3 mm', color: '#78909C' },
  lead: { key: 'lead', name: '5 cm 铅板', short: '铅板', thickText: '50 mm', color: '#455A64' },
}

/**
 * 相对透过率（射线穿过吸收片后到达计数管的份额，示意值）：
 *   α：纸即完全挡住（空气中射程也只有几厘米）
 *   β：纸后剩 ~80%，3 mm 铝板几乎全挡（2%），5 cm 铅完全挡住
 *   γ：纸/铝只少量减弱，5 cm 铅明显减弱但仍有一部分透过（~18%）
 */
export const TRANSMIT = {
  alpha: { none: 1, paper: 0, al: 0, lead: 0 },
  beta: { none: 1, paper: 0.8, al: 0.02, lead: 0 },
  gamma: { none: 1, paper: 0.95, al: 0.88, lead: 0.18 },
}

export function transmission(ray, absorber) {
  const row = TRANSMIT[ray]
  if (!row) return NaN
  const v = row[absorber]
  return v == null ? NaN : v
}

/** 文字判定（供状态栏/结论用） */
export function absorberVerdict(ray, absorber) {
  const f = transmission(ray, absorber)
  if (!(f >= 0)) return ''
  if (absorber === 'none') return '没有吸收片，射线直接射向计数管'
  if (f === 0) return '完全挡住（计数为 0）'
  if (f < 0.1) return `几乎全挡住（约 ${(f * 100).toFixed(0)}% 透过）`
  if (f < 0.5) return `明显减弱（约 ${(f * 100).toFixed(0)}% 透过）`
  if (f < 0.99) return `少量减弱（约 ${(f * 100).toFixed(0)}% 透过）`
  return '几乎不减弱（约 100% 透过）'
}

/**
 * 穿过吸收片到达计数管的粒子数：第 i 个衰变放出的粒子在 us[i] < 透过率 时被计数。
 * 同一组 us 对不同吸收片是「同一批粒子」，透过率越小计数越少（单调），符合对比实验口径。
 */
export function transmittedCount(decayCount, uniforms, frac) {
  if (!(frac > 0) || !uniforms) return 0
  if (frac >= 1) return Math.max(0, Math.min(decayCount, uniforms.length))
  let c = 0
  const n = Math.min(decayCount, uniforms.length)
  for (let i = 0; i < n; i++) if (uniforms[i] < frac) c++
  return c
}