/**
 * soundStringModel.js — 「弦振动与驻波」物理口径（纯函数）
 *
 * 口径（人教版高中物理 选择性必修第一册 · 机械波 / 驻波；弦音计实验）：
 *   - 弦上横波波速：v = √(T / μ)，T 为张力（N），μ 为线密度（kg/m）
 *   - 两端固定的弦形成稳定驻波的条件：L = n·λ/2（n = 1,2,3…），即 λ_n = 2L/n
 *   - 固有频率（n 次谐波）：f_n = n·v/(2L) = n/(2L)·√(T/μ)；基频 f₁ = v/(2L)
 *   - 相邻波节间距 = λ/2；波节振幅始终为 0，波腹振幅最大
 *   - 受迫弦振动：驱动频率 f 接近某阶固有频率 f_n 时该阶模态振幅最大（驻波），
 *     模态响应 A_n ∝ 1/√((1 − r_n²)² + (2ζ r_n)²)，r_n = f / f_n，阻尼比 ζ = 0.04（弦振动较尖锐）。
 *     归一化：normModeAmp = modeResp / peakResp ∈ [0,1]，驻波时 ≈ 1。
 *   - 弦音计（Tab2）张力由挂砝码提供：T = m·g，本实验取 g = 10 N/kg（题目中会注明）。
 *
 * Tab2 参数自检：
 *   弦三档 μ：细钢丝 0.50 g/m、钢丝 1.00 g/m、粗铜丝 2.00 g/m
 *   弦长 L ∈ [0.20, 0.80] m（步进 0.01 m，默认 0.60 m）
 *   砝码 m ∈ [0.5, 3.0] kg（步进 0.1 kg，默认 1.0 kg → T = 10 N）
 *   驱动频率 f ∈ [20, 650] Hz（步进 0.5 Hz，默认 60 Hz 远离共振）
 *   默认（钢丝 μ=1.00 g/m、m=1.0 kg、L=0.60 m）：v = 100 m/s，f₁ = 83.33 Hz，f₂ = 166.67 Hz…
 *   最大 f₁（细钢丝 μ=0.5 g/m、m=3.0 kg、L=0.20 m）：v = 244.9 m/s，f₁ = 612.4 Hz < 650 Hz（可达）；
 *   最小 f₁（粗铜丝 μ=2.0 g/m、m=0.5 kg、L=0.80 m）：v = 50 m/s，f₁ = 31.25 Hz。
 */

export const G = 10 // N/kg（本实验取 g = 10 N/kg）

export const STRING_OPTIONS = [
  { id: 'thin', name: '细钢丝', muG: 0.5, color: '#4FC3F7', line: '#B3E5FC', note: '细钢丝：线密度小（0.50 g/m）→ 波速大、频率高' },
  { id: 'mid', name: '钢丝', muG: 1.0, color: '#69F0AE', line: '#B9F6CA', note: '钢丝：μ = 1.00 g/m，常用规格' },
  { id: 'thick', name: '粗铜丝', muG: 2.0, color: '#FFB74D', line: '#FFE0B2', note: '粗铜丝：线密度大（2.00 g/m）→ 波速小、频率低' },
]
export const STRING_DEFAULT = 'mid'

export const L_MIN = 0.2 // m
export const L_MAX = 0.8 // m
export const L_STEP = 0.01
export const L_DEFAULT = 0.6

export const MASS_MIN = 0.5 // kg
export const MASS_MAX = 3.0 // kg
export const MASS_STEP = 0.1
export const MASS_DEFAULT = 1.0

export const DRIVE_MIN = 20 // Hz
export const DRIVE_MAX = 650 // Hz
export const DRIVE_STEP = 0.5
export const DRIVE_DEFAULT = 60 // Hz（默认远离共振，等学生来找）

export const MAX_HARMONIC = 5

export const ZETA = 0.04 // 弦振动的阻尼比（共振峰较尖锐）

export const AMP_PEAK_PX = 13 // 画面波腹最大振幅（px；4 px = 1 cm → 约 3.25 cm，已放大示意）
export const CHART_AMP_MAX = 1.15 // 振幅–频率曲线纵轴满量程（归一化相对振幅）

export const RES_TOL = 0.01 // |f − n·f₁| / (n·f₁) ≤ 1% 判为驻波（驱动步进 0.5 Hz，最小 f₁ = 31.25 Hz 时取最近挡误差 ≤ 0.8%，保证 f·λ 与 v 相差不超过 1%）
export const NEAR_TOL = 0.08 // ≤ 8% 判为接近驻波

export const SWEEP_DURATION = 8.0 // 自动扫频时长（s）

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

export function stringOf(id) {
  return STRING_OPTIONS.find(o => o.id === id) || STRING_OPTIONS[1]
}

/** 线密度 μ（kg/m） */
export function muKgOf(idOrMuG) {
  const muG = typeof idOrMuG === 'number' ? idOrMuG : stringOf(idOrMuG).muG
  return muG / 1000
}

/** 挂砝码产生的张力 T = m·g（N） */
export function tensionOf(massKg, g = G) {
  return massKg * g
}

/** 弦上横波波速 v = √(T/μ)（m/s） */
export function waveSpeed(T, muKg) {
  return Math.sqrt(T / muKg)
}

/** 基频 f₁ = v/(2L) = (1/(2L))·√(T/μ)（Hz） */
export function fundamental(T, muKg, L) {
  return waveSpeed(T, muKg) / (2 * L)
}

/** n 次谐波频率 f_n = n·f₁（Hz） */
export function harmonicFreq(n, f1) {
  return n * f1
}

/** n 阶驻波的波长 λ_n = 2L/n（m） */
export function wavelengthOf(L, n) {
  return (2 * L) / n
}

/** 单模态响应 A/A₀ = 1/√((1−r²)²+(2ζr)²)，r = f/f_n */
export function modeResp(f, fn, zeta = ZETA) {
  const r = f / fn
  return 1 / Math.sqrt((1 - r * r) ** 2 + (2 * zeta * r) ** 2)
}

/** 共振峰值响应（位移共振点 f_n√(1−2ζ²) 处） */
export function peakResp(zeta = ZETA) {
  return 1 / (2 * zeta * Math.sqrt(1 - zeta * zeta))
}

/** 归一化模态振幅 ∈ [0,1]（驻波时 ≈ 1） */
export function normModeAmp(f, fn, zeta = ZETA) {
  return modeResp(f, fn, zeta) / peakResp(zeta)
}

/** 第 1..maxN 阶模态的归一化振幅数组 */
export function modeAmpsNorm(f, f1, zeta = ZETA, maxN = MAX_HARMONIC) {
  const out = []
  for (let n = 1; n <= maxN; n++) out.push(normModeAmp(f, n * f1, zeta))
  return out
}

/** 弦的总相对振幅（各阶平方和开方，图表用），图表上限 CHART_AMP_MAX */
export function stringAmpNorm(f, f1, zeta = ZETA, maxN = MAX_HARMONIC) {
  let s = 0
  for (let n = 1; n <= maxN; n++) {
    const a = normModeAmp(f, n * f1, zeta)
    s += a * a
  }
  return Math.min(CHART_AMP_MAX, Math.sqrt(s))
}

/** 最接近的谐波阶数 n（夹在 1..maxN） */
export function nearestHarmonic(f, f1, maxN = MAX_HARMONIC) {
  const n = clamp(Math.round(f / f1), 1, maxN)
  const fn = n * f1
  const err = Math.abs(f - fn) / fn
  return {
    n, fn, err,
    res: err <= RES_TOL,
    near: err <= NEAR_TOL,
  }
}

/** 驻波状态词 */
export function stateString(f, f1, maxN = MAX_HARMONIC) {
  const h = nearestHarmonic(f, f1, maxN)
  if (h.res) return `驻波（第 ${h.n} 阶）`
  if (h.near) return '接近驻波'
  return '无驻波（行波）'
}

/** 驱动频率吸附到 0.5 Hz 步进并夹到 [DRIVE_MIN, DRIVE_MAX] */
export function snapFreq(f) {
  const v = Math.round(f / DRIVE_STEP) * DRIVE_STEP
  return +clamp(v, DRIVE_MIN, DRIVE_MAX).toFixed(2)
}

/** 自动扫频范围：从 0.5·f₁ 扫到 4.3·f₁（夹在驱动频率量程内） */
export function sweepRange(f1) {
  const from = clamp(0.5 * f1, DRIVE_MIN, DRIVE_MAX)
  const to = clamp(4.3 * f1, DRIVE_MIN, DRIVE_MAX)
  return { from: +from.toFixed(2), to: +to.toFixed(2) }
}

/** 自动扫频某一时刻（u ∈ [0,1]）的驱动频率 */
export function sweepFreqAt(u, f1) {
  const { from, to } = sweepRange(f1)
  return from + (to - from) * clamp(u, 0, 1)
}

/** 扫频范围内可达到的驻波阶数列表（n·f₁ ∈ [from, to]） */
export function resonancesInRange(f1, from, to, maxN = MAX_HARMONIC) {
  const out = []
  for (let n = 1; n <= maxN; n++) {
    const fn = n * f1
    if (fn >= from - 0.5 && fn <= to + 0.5) out.push({ n, f: fn })
  }
  return out
}

/** n 阶驻波的波腹/波节位置（把 0..1 的弦长分成 n 份） */
export function nodePositions(n) {
  const out = []
  for (let k = 0; k <= n; k++) out.push(k / n)
  return out
}
export function antinodePositions(n) {
  const out = []
  for (let k = 0; k < n; k++) out.push((k + 0.5) / n)
  return out
}