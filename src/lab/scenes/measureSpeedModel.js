/**
 * measureSpeedModel.js — 「测量平均速度」物理模型
 *
 * 实验：斜面长木板 L = 100.00 cm，一端用木块垫高 h；小车从斜面顶端由静止下滑，
 *       车头起点刻度 START_CM = 10.00 cm，金属片放在 plateCm 处，小车撞片即停表。
 *
 * 口径：
 *   - 斜面倾角：sinθ = h / L
 *   - 加速度（教学简化模型）：a = g(sinθ − μcosθ)，μ = 0.05 为等效阻力系数（示意）
 *   - 匀加速直线运动：s = ½at² → t = √(2s/a)；平均速度 v = s/t（= ½·v末）
 *   - 全程 s₁、上半程 s₂、下半程 s₃ = s₁ − s₂ 且 t₃ = t₁ − t₂：
 *     下半程必须取同一运动过程的时间差，不能把小车放到斜面中点重新释放。
 *   - 刻度尺分度 1 mm，读数估读到 0.01 cm；电子停表分度 0.01 s。
 *   - 停表启停人为误差 ±0.05 s 用固定序列 reactionOffset 表示（示意，可复现）。
 */

export const G = 9.8 // m/s²
export const MU = 0.05 // 等效阻力系数（滚动摩擦 / 轮轴摩擦的教学示意值）
export const RAMP_LEN_CM = 100 // 斜面长木板 100.00 cm
export const RAMP_LEN_M = RAMP_LEN_CM / 100
export const START_CM = 10 // 小车车头起始刻度 10.00 cm（刻度尺 0 刻度在斜面顶端）
export const PLATE_MIN_CM = 30
export const PLATE_MAX_CM = 95
export const PLATE_DEFAULT_CM = 90 // 金属片在底端：全程 s₁ = 80.00 cm
export const PLATE_MID_CM = 50 // 斜面中点：上半程 s₂ = 40.00 cm
export const H_MIN_CM = 6 // 滑块下限 6.0 cm（h ≤ 5 cm 时几乎不启动，仅作结论说明）
export const H_MAX_CM = 20
export const H_DEFAULT_CM = 10 // 垫高 10.0 cm → sinθ = 0.10，θ ≈ 5.74°
export const RULER_DIV_CM = 0.1 // 刻度尺分度值 1 mm
export const STOPWATCH_RESOLUTION_S = 0.01 // 电子停表分度 0.01 s
export const REACTION_MAX_S = 0.05 // 停表启停人为误差上限（示意）
export const REACTION_MEAN_S = 0.1 // Tab1 误差示意取「按表反应误差约 0.1 s」

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))

/** 垫高 h（cm）对应的斜面倾角（°）：sinθ = h / L */
export function rampAngleDeg(hCm) {
  const sin = clamp(hCm / RAMP_LEN_CM, -1, 1)
  return (Math.asin(sin) * 180) / Math.PI
}

/** 小车沿斜面下滑的加速度 a = g(sinθ − μcosθ)（m/s²） */
export function slopeAccel(hCm, mu = MU) {
  const sin = clamp(hCm / RAMP_LEN_CM, -1, 1)
  const cos = Math.sqrt(Math.max(0, 1 - sin * sin))
  return G * (sin - mu * cos)
}

/** 小车恰能启动的最小垫高 h_min = L·μ / √(1+μ²)（cm） */
export function slideThresholdCm(mu = MU) {
  return (RAMP_LEN_CM * mu) / Math.sqrt(1 + mu * mu)
}

/** 从静止下滑路程 sM（m）所用时间（s）；坡度太小加速度 ≤ 0（小车不动）返回 null */
export function travelTime(hCm, sM, mu = MU) {
  if (!Number.isFinite(sM) || sM <= 0) return null
  const a = slopeAccel(hCm, mu)
  if (!(a > 1e-6)) return null
  return Math.sqrt((2 * sM) / a)
}

/** 平均速度 v = s/t；非法输入返回 null */
export function avgSpeed(sM, tS) {
  if (!Number.isFinite(sM) || !Number.isFinite(tS) || sM <= 0 || tS <= 0) return null
  return sM / tS
}

/** 车头从 startCm 到 plateCm 的路程（cm） */
export function distanceCm(plateCm, startCm = START_CM) {
  return plateCm - startCm
}

/** 全程 / 上半程 / 下半程（同一运动过程） */
export function splitRun(hCm, plateCm = PLATE_DEFAULT_CM, midCm = PLATE_MID_CM, startCm = START_CM, mu = MU) {
  const s1Cm = plateCm - startCm
  const s2Cm = midCm - startCm
  if (!(s1Cm > 0) || !(s2Cm > 0) || !(s2Cm < s1Cm)) return null
  const s1 = s1Cm / 100
  const s2 = s2Cm / 100
  const s3 = s1 - s2
  const t1 = travelTime(hCm, s1, mu)
  const t2 = travelTime(hCm, s2, mu)
  if (t1 == null || t2 == null) return null
  const t3 = t1 - t2
  if (!(t3 > 0)) return null
  return {
    s1Cm, s2Cm, s3Cm: s1Cm - s2Cm,
    s1, s2, s3,
    t1, t2, t3,
    v1: s1 / t1,
    v2: s2 / t2,
    v3: s3 / t3,
  }
}

/** 计时相对误差 δ = Δt / t（Δt 为按表反应误差，默认取 0.1 s 作示意） */
export function timeRelError(tS, dtS = REACTION_MEAN_S) {
  if (!Number.isFinite(tS) || tS <= 0) return null
  return dtS / tS
}

/** 固定序列的停表启停反应误差（±maxS 内，确定性可复现） */
export function reactionOffset(trialIndex = 0, maxS = REACTION_MAX_S) {
  const x = Math.sin((trialIndex + 1) * 12.9898 + 4.1414) * 43758.5453
  const f = x - Math.floor(x)
  return (f * 2 - 1) * maxS
}

/** 第 trialIndex 次测量的停表读数：真实时间 + 反应误差（下限 0.01 s） */
export function measuredTime(hCm, sM, trialIndex = 0, mu = MU) {
  const t = travelTime(hCm, sM, mu)
  if (t == null) return null
  return Math.max(STOPWATCH_RESOLUTION_S, t + reactionOffset(trialIndex))
}

/** 电子停表显示：mm:ss.cc（1.8025 s → "00:01.80"） */
export function formatStopwatch(tS) {
  if (!Number.isFinite(tS) || tS < 0) return '--:--.--'
  const totalCs = Math.round(tS * 100)
  const cs = totalCs % 100
  const totalS = Math.floor(totalCs / 100)
  const s = totalS % 60
  const min = Math.floor(totalS / 60)
  return `${String(min).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`
}

/** 算术平均；空数组返回 null */
export function mean(arr) {
  if (!Array.isArray(arr) || arr.length === 0) return null
  return arr.reduce((a, b) => a + b, 0) / arr.length
}

/** 按路程 sCm 分组统计：t̄ = 多次时间平均，v̄ = s / t̄（不是各次 v 的算术平均） */
export function groupByDistance(trials) {
  const map = new Map()
  for (const tr of trials || []) {
    const key = tr.sCm.toFixed(2)
    if (!map.has(key)) map.set(key, { sCm: tr.sCm, times: [], vs: [] })
    const g = map.get(key)
    g.times.push(tr.t)
    g.vs.push(tr.v)
  }
  return [...map.values()].map(g => {
    const tMean = mean(g.times)
    return { sCm: g.sCm, n: g.times.length, tMean, v: g.sCm / 100 / tMean, vNaiveMean: mean(g.vs) }
  })
}