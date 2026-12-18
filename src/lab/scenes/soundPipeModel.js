/**
 * soundPipeModel.js — 「管内驻波」统一物理口径（开管 / 闭管）
 *
 * 声速 v = 340 m/s（约 15 ℃ 空气中的近似值，全页注明）。
 * 开管（两端开口，两端均为位移波腹）：
 *   L = n·λ/2（n = 1, 2, 3 …）→ λ_n = 2L/n，f_n = n·v/(2L) = n·f₁，f₁ = v/(2L) —— 含全部谐波
 * 闭管（左端开口、右端封闭：开口端波腹、封闭端波节）：
 *   L = n·λ/4（n = 1, 3, 5 …）→ λ_n = 4L/n，f_n = n·v/(4L) = n·f₁，f₁ = v/(4L) —— 只含奇次谐波
 * 同长时：开管 f₁ = 2 × 闭管 f₁。
 * 共振线型：A/A₀ = 1/√((1−r²)²+(2ζr)²)，r = f/f₀，ζ = ZETA；归一化后峰值 = 1。
 * 总振幅按各允许谐波线型平方和开根（能量叠加的简化示意）。
 * 判定：|f − n·f₁|/(n·f₁) ≤ RES_TOL(1%) 为驻波（共振）；≤ NEAR_TOL(6%) 为接近；
 * 驱动步进 1 Hz，最小 f₁ = 340/(4×1.00) = 85 Hz，取最近整频误差 ≤ 0.5/85 ≈ 0.59% < 1%。
 */

export const V_SOUND = 340 // m/s（约 15 ℃ 空气中声速的近似值）

export const PIPE_TYPES = [
  { id: 'open', name: '开管', sub: '两端开口', harmonics: [1, 2, 3, 4, 5], factor: 2, factorTxt: '2L' },
  { id: 'closed', name: '闭管', sub: '左端开口 · 右端封闭', harmonics: [1, 3, 5, 7, 9], factor: 4, factorTxt: '4L' },
]
export const PIPE_DEFAULT = 'open'

export const L_MIN = 0.30 // m
export const L_MAX = 1.00
export const L_STEP = 0.01
export const L_DEFAULT = 0.60

export const DRIVE_MIN = 50 // Hz
export const DRIVE_MAX = 2000
export const DRIVE_STEP = 1
export const DRIVE_DEFAULT = 200 // Hz（L = 0.60 m 开管 f₁ = 283.3 Hz，200 Hz 远离共振）

export const MAX_MODES = 5 // 每种管型考虑 5 个允许的共振峰（开管 1~5，闭管 1,3,5,7,9）

export const ZETA = 0.04 // 空气柱共振的等效阻尼比（共振峰较尖锐）

export const AMP_PEAK_PX = 9 // 画面最大振幅（示意，px；管半径 10 px = 2.5 cm，曲线画在管内）
export const CHART_AMP_MAX = 1.15 // 振幅–频率曲线纵轴满量程（归一化相对振幅）

export const RES_TOL = 0.01 // 驻波（共振）相对容差
export const NEAR_TOL = 0.06 // 接近驻波相对容差

export const SWEEP_DURATION = 8.0 // 自动扫频时长（s）

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

export function pipeTypeOf(id) {
  return PIPE_TYPES.find(t => t.id === id) || PIPE_TYPES[0]
}

/** 该管型允许的谐波次数（开管 1..5；闭管 1,3,5,7,9） */
export function harmonicsOf(id) {
  return pipeTypeOf(id).harmonics
}

/** 基频 f₁：开管 v/(2L)，闭管 v/(4L) */
export function baseFreq(id, L) {
  return V_SOUND / (pipeTypeOf(id).factor * L)
}

/** 第 h 次谐波频率 f_h = h·f₁ */
export function harmonicFreq(h, f1) {
  return h * f1
}

/** 第 h 次谐波波长：开管 2L/h，闭管 4L/h */
export function wavelengthOf(id, L, h) {
  return (pipeTypeOf(id).factor * L) / h
}

/** 归一化（f0 = 该阶固有频率），返回线型响应 1/√((1−r²)²+(2ζr)²) */
export function modeResp(f, f0) {
  const r = f / f0
  return 1 / Math.sqrt((1 - r * r) * (1 - r * r) + (2 * ZETA * r) * (2 * ZETA * r))
}

/** 共振峰值响应（出现在 r = √(1−2ζ²) 处，约 12.51） */
export function peakResp() {
  const r = Math.sqrt(1 - 2 * ZETA * ZETA)
  return modeResp(r, 1)
}

/** 以共振峰值 A₀ 归一化：A(f) / A₀ ∈ [0, 1]，峰值正好是 1 */
export function normModeAmp(f, f0) {
  return modeResp(f, f0) / peakResp()
}

/** 各允许谐波处的归一化振幅数组（与 harmonicsOf(type) 一一对应） */
export function modeAmpsNorm(f, type, f1) {
  return harmonicsOf(type).map(h => normModeAmp(f, h * f1))
}

/** 总相对振幅（各允许谐波线型平方和开根） */
export function pipeAmpNorm(f, type, f1) {
  let s = 0
  for (const h of harmonicsOf(type)) {
    const a = normModeAmp(f, h * f1)
    s += a * a
  }
  return Math.sqrt(s)
}

/** 离 f 最近的允许谐波：{ h, fn, err, index, res, near } */
export function nearestHarmonic(f, type, f1) {
  let best = null
  harmonicsOf(type).forEach((h, index) => {
    const fn = h * f1
    const err = Math.abs(f - fn) / fn
    if (!best || err < best.err) best = { h, fn, err, index }
  })
  best.res = best.err <= RES_TOL
  best.near = best.err <= NEAR_TOL
  return best
}

export function stateString(f, type, f1) {
  const hh = nearestHarmonic(f, type, f1)
  if (hh.res) return `驻波（第 ${hh.h} 次谐波）`
  if (hh.near) return '接近驻波'
  return '无驻波（行波）'
}

/** 驱动频率夹紧到量程并按步进取整 */
export function snapFreq(f) {
  const r = Math.round(f / DRIVE_STEP) * DRIVE_STEP
  return clamp(r, DRIVE_MIN, DRIVE_MAX)
}

/** 自动扫频范围：0.5·f₁（不低于量程下限）→ 最高允许谐波 × 1.04（不超过量程上限） */
export function sweepRange(type, f1) {
  const hs = harmonicsOf(type)
  const from = Math.max(DRIVE_MIN, 0.5 * f1)
  const to = Math.min(DRIVE_MAX, hs[hs.length - 1] * f1 * 1.04)
  return { from, to }
}

export function sweepFreqAt(u, from, to) {
  return from + (to - from) * clamp(u, 0, 1)
}

/** [from, to] 内够得着的共振频率：{ h, f, index }[] */
export function resonancesInRange(type, f1, from, to) {
  const out = []
  harmonicsOf(type).forEach((h, index) => {
    const f = h * f1
    if (f >= from - 1e-6 && f <= to + 1e-6) out.push({ h, f, index })
  })
  return out
}

/** 驻波振幅分布形状（u ∈ [0,1] 自左开口端到右端）：开管 cos(hπu)，闭管 cos(hπu/2) */
export function shapeAt(type, h, u) {
  return type === 'closed' ? Math.cos((h * Math.PI * u) / 2) : Math.cos(h * Math.PI * u)
}

/** 波节位置（u ∈ [0,1]，自左开口端向右） */
export function nodePositions(type, h) {
  const out = []
  if (type === 'closed') {
    const n = (h + 1) / 2
    for (let j = 1; j <= n; j++) out.push((2 * j - 1) / h)
  } else {
    for (let j = 1; j <= h; j++) out.push((2 * j - 1) / (2 * h))
  }
  return out
}

/** 波腹位置（u ∈ [0,1]）：开管含两端，闭管含开口端、不含封闭端 */
export function antinodePositions(type, h) {
  const out = []
  if (type === 'closed') {
    const n = (h + 1) / 2
    for (let j = 1; j <= n; j++) out.push((2 * (j - 1)) / h)
  } else {
    for (let j = 0; j <= h; j++) out.push(j / h)
  }
  return out
}

/** 由 n 阶驻波在管内的波节/波腹数量描述 */
export function modeShapeText(type, h) {
  const nodes = nodePositions(type, h).length
  const anti = antinodePositions(type, h).length
  return `${anti} 个波腹、${nodes} 个波节`
}