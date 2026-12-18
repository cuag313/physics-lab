/**
 * dopplerModel.js — 「多普勒效应」物理口径模型（Tab1/Tab2 共用）
 *
 * 统一口径：声速 v = 340 m/s（约 15 ℃ 空气）。声源发出固定频率 f₀，
 * 沿 x 轴直线轨道以速度 v_s 运动（v_s > 0 表示向 +x 方向，即向右）。
 * 观察者（探测麦克风 M）静止在 (x_M, y_M)：本实验台把 M 放在轨道前侧，y_M = MIC_OFFSET = 0.20 m。
 *
 * 1) 连线（声源 → 观察者）与速度方向的夹角 θ：
 *      cosθ = (x_M − x_s) / r，r = √[(x_M − x_s)² + y_M²]
 *    一般公式（静止观察者）：  f′ = f₀ · v / (v − v_s·cosθ)
 *      - 声源正对观察者驶来（θ = 0，cosθ = 1）：f′ = f₀·v/(v − v_s) > f₀（趋近，音调变高）
 *      - 声源经过观察者最近点（θ = 90°，cosθ = 0）：f′ = f₀
 *      - 声源背离观察者（θ = 180°，cosθ = −1）：f′ = f₀·v/(v + v_s) < f₀（远离，音调变低）
 *    约束：v_s 必须小于声速 v（v_s → v 时趋近频率 → ∞，公式失去意义）；本实验台 v_s ∈ [20, 120] m/s。
 *
 * 2) 一维（观察者在轨道延长线上）情形：
 *      前方波长 λ′ = (v − v_s)/f₀（波前被追密）， 后方波长 λ″ = (v + v_s)/f₀（波前被甩疏），
 *      且 λ′ + λ″ = 2v/f₀；f′ = v/λ。
 *
 * 3) Tab2 动画为慢动示意（非真实时间）：小车用 RUN_DURATION = 9 s 走完 2.40 m 轨道，
 *    屏幕上波前间距与 f′ 均按真实公式计算；时间缩放的只是播放速度，不改变频率关系。
 */

export const V_SOUND = 340 // m/s（约 15 ℃ 空气）

/* Tab2 多普勒实验台参数 */
export const F0_MIN = 300 // Hz（声源频率）
export const F0_MAX = 800
export const F0_STEP = 10
export const F0_DEFAULT = 500 // Hz → λ₀ = 340/500 = 0.68 m
export const VS_MIN = 20 // m/s（声源速度）
export const VS_MAX = 120
export const VS_STEP = 5
export const VS_DEFAULT = 60 // m/s
export const XM_MIN = -1.6 // m（麦克风位置 x_M）
export const XM_MAX = 1.6
export const XM_STEP = 0.05
export const XM_DEFAULT = 0.0 // m（轨道中点前侧，正对 siren 驶过处）
export const TRACK_HALF = 1.2 // m（轨道：x ∈ [−1.20, +1.20]，全长 2.40 m）
export const MIC_OFFSET = 0.2 // m（麦克风到轨道线的垂直距离，置于轨道前侧）
export const RUN_DURATION = 9.0 // s（慢动：小车走完全程 2.40 m 的画面时长）

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))

/** 波长 λ = v/f（m） */
export function lambdaOf(f0) {
  return V_SOUND / f0
}

/** 小车位置 x_s（m）：progress ∈ [0,1] 从轨道左端 −1.20 m 到右端 +1.20 m */
export function sourceAt(progress) {
  const u = clamp(progress, 0, 1)
  return -TRACK_HALF + 2 * TRACK_HALF * u
}

/** 声源 (xS, 0) 到观察者 (xM, yOff) 的几何：返回 { dx, r, cos }，dx = xM − xS（> 0 表示观察者在声源运动前方） */
export function geometry(xS, xM, yOff = MIC_OFFSET) {
  const dx = xM - xS
  const r = Math.hypot(dx, yOff)
  return { dx, r, cos: r > 1e-12 ? dx / r : 0 }
}

/**
 * 一般公式（静止观察者、运动声源）：
 *   f′ = f₀ · v / (v − v_s·cosθ)，cosθ = (xM − xS)/r
 * 分母做下限保护（≥ 0.05v），保证 v_s 输入越界时仍返回有限正值。
 */
export function receivedFreq(f0, vs, xS, xM, yOff = MIC_OFFSET) {
  const { cos } = geometry(xS, xM, yOff)
  const denom = Math.max(V_SOUND * 0.05, V_SOUND - vs * cos)
  return (f0 * V_SOUND) / denom
}

/** 一维情形：观察者在轨道延长线上。approaching = true → 声源趋近（前方）；false → 远离（后方） */
export function oneDimFreq(f0, vs, approaching = true) {
  const denom = approaching ? V_SOUND - vs : V_SOUND + vs
  return denom > V_SOUND * 0.05 ? (f0 * V_SOUND) / denom : null
}

/** 一维情形波长：前方 λ′ = (v − v_s)/f₀；后方 λ″ = (v + v_s)/f₀（m） */
export function oneDimWavelength(f0, vs, approaching = true) {
  return (approaching ? V_SOUND - vs : V_SOUND + vs) / f0
}

/** 声源相对观察者的运动状态（按位置判定）：'approach' 趋近 | 'recede' 远离 | 'side' 侧向（最近点） */
export function phaseAt(xS, xM, eps = 0.006) {
  const dx = xM - xS
  if (Math.abs(dx) <= eps) return 'side'
  return dx > 0 ? 'approach' : 'recede'
}

/**
 * 小车沿全程 x_s ∈ [−TRACK_HALF, +TRACK_HALF] 运动时，接收频率 f′ 随位置的曲线。
 * 返回 [{ x, f }]，x 升序（n + 1 个点）。
 */
export function freqCurve(f0, vs, xM, yOff = MIC_OFFSET, n = 160) {
  const out = []
  for (let i = 0; i <= n; i++) {
    const x = -TRACK_HALF + (2 * TRACK_HALF * i) / n
    out.push({ x, f: receivedFreq(f0, vs, x, xM, yOff) })
  }
  return out
}

/** 全程 f′ 的最小值、最大值（用于曲线图纵轴范围） */
export function freqRange(f0, vs, xM, yOff = MIC_OFFSET) {
  let min = Infinity
  let max = -Infinity
  const N = 120
  for (let i = 0; i <= N; i++) {
    const x = -TRACK_HALF + (2 * TRACK_HALF * i) / N
    const f = receivedFreq(f0, vs, x, xM, yOff)
    if (f < min) min = f
    if (f > max) max = f
  }
  return { min, max }
}