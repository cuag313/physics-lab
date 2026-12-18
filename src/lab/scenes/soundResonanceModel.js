/**
 * soundResonanceModel.js — 「共振实验」物理口径（纯函数）
 *
 * 口径（人教版高中物理 选择性必修第一册 第二章 机械振动 · 受迫振动与共振）：
 *   - 固有振动：系统只在自身弹力（或重力）作用下的振动；固有频率 f₀ 由系统本身决定（弹簧振子 f₀ = (1/2π)·√(k/m)）。
 *   - 受迫振动：系统在周期性驱动力作用下的振动；达到稳定后，受迫振动的频率等于驱动力的频率，与固有频率无关。
 *   - 共振：驱动力频率 f_d 接近（等于）固有频率 f₀ 时，受迫振动的振幅最大。
 *   - 共振曲线（教科书口径：驱动力幅值 F₀ 一定，只改变驱动力频率 f_d）：
 *       相对响应  A/A₀ = 1 / √( (1 - r²)² + (2ζr)² )，其中 r = f_d / f₀，ζ 为阻尼比；
 *       静振幅 A₀ = F₀/k = 0.3 cm（f_d → 0 时的振幅）。
 *       振幅最大时的频率（位移共振频率）f_m = f₀·√(1 - 2ζ²)（ζ 很小时 ≈ f₀）；
 *       峰值振幅 A_max = A₀ / (2ζ·√(1 - ζ²))。
 *       半功率带宽 Δf = 2ζ·f₀（阻尼越小，峰越高越窄）。
 *   - 阻尼越大，共振峰越低、越宽；阻尼越小，峰越高、越尖。
 *
 * 实验台（Tab2）参数自检：
 *   弹簧三档：软 f₀=1.4 Hz、中 f₀=2.0 Hz、硬 f₀=2.8 Hz（振子质量 m = 0.20 kg → k = m(2πf₀)² = 15.5 / 31.6 / 61.9 N/m）
 *   阻尼三档：小 ζ=0.05（峰值 3.00 cm）、中 ζ=0.10（1.51 cm）、大 ζ=0.20（0.77 cm）
 *   驱动频率 f_d ∈ [0.4, 4.4] Hz（电机转速 24 ~ 264 r/min），步进 0.05 Hz。
 *   画布 1 cm = 8 px：峰值位移 ±3.0 cm = ±24 px，振子不会碰到铁架台底座或刻度尺。
 */

export const NATURAL_OPTIONS = [
  { id: 'soft', name: '软弹簧', wave: '软', f0: 1.4, color: '#4FC3F7', coil: '#64B5F6', note: '软弹簧：劲度系数小 → f₀ 低（1.4 Hz）' },
  { id: 'mid', name: '中弹簧', wave: '中', f0: 2.0, color: '#69F0AE', coil: '#66BB6A', note: '中弹簧：f₀ = 2.0 Hz（T₀ = 0.50 s）' },
  { id: 'hard', name: '硬弹簧', wave: '硬', f0: 2.8, color: '#FF8A80', coil: '#EF5350', note: '硬弹簧：劲度系数大 → f₀ 高（2.8 Hz）' },
]
export const NATURAL_DEFAULT = 'mid'

export const DAMPING_OPTIONS = [
  { id: 'low', name: '小阻尼', short: '小', zeta: 0.05, note: '阻尼小：峰又高又尖（峰值 3.00 cm）' },
  { id: 'mid', name: '中阻尼', short: '中', zeta: 0.10, note: '阻尼中：峰较高、较尖（峰值 1.51 cm）' },
  { id: 'high', name: '大阻尼', short: '大', zeta: 0.20, note: '阻尼大：峰又低又宽（峰值 0.77 cm）' },
]
export const DAMPING_DEFAULT = 'mid'

export const MASS_KG = 0.2 // 振子质量 0.20 kg

export const DRIVE_MIN = 0.4 // Hz
export const DRIVE_MAX = 4.4 // Hz
export const DRIVE_STEP = 0.05 // Hz
export const DRIVE_DEFAULT = 1.0 // 起始远离共振（f₀=2.0 时 r=0.5）

export const AMP0_CM = 0.3 // 静振幅 A₀ = F₀/k（cm）
export const CHART_F_MIN = 0.4
export const CHART_F_MAX = 4.4
export const CHART_A_MAX = 3.5 // 纵轴满量程（cm）；小阻尼峰值 3.00 cm 在量程内

export const RES_TOL = 0.03 // |r − 1| ≤ 3% 判为共振
export const NEAR_TOL = 0.15 // |r − 1| ≤ 15% 判为接近共振

export const SWEEP_FROM = 0.4
export const SWEEP_TO = 4.4
export const SWEEP_STEP = 0.2 // 自动扫频记录间隔（Hz）
export const SWEEP_DURATION = 8.0 // 自动扫频时长（s）

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

export function naturalOf(id) {
  return NATURAL_OPTIONS.find(o => o.id === id) || NATURAL_OPTIONS[1]
}
export function dampingOf(id) {
  return DAMPING_OPTIONS.find(o => o.id === id) || DAMPING_OPTIONS[1]
}

/** 固有频率对应的劲度系数 k = m·(2πf₀)²（N/m） */
export function stiffnessOf(f0, m = MASS_KG) {
  return m * (2 * Math.PI * f0) ** 2
}

/** 频率比 r = f_d / f₀ */
export function ratioOf(f, f0) {
  return f / f0
}

/** 相对响应 A/A₀ = 1 / √((1 − r²)² + (2ζr)²) */
export function relResponse(f, f0, zeta) {
  const r = f / f0
  return 1 / Math.sqrt((1 - r * r) ** 2 + (2 * zeta * r) ** 2)
}

/** 稳态振幅 A（cm） */
export function ampCm(f, f0, zeta) {
  return AMP0_CM * relResponse(f, f0, zeta)
}

/** 振幅最大的频率（位移共振频率）f_m = f₀·√(1 − 2ζ²) */
export function peakFreq(f0, zeta) {
  const v = 1 - 2 * zeta * zeta
  return v > 0 ? f0 * Math.sqrt(v) : 0
}

/** 峰值振幅 A_max = A₀ / (2ζ√(1 − ζ²)) */
export function peakAmpCm(f0, zeta) {
  return AMP0_CM / (2 * zeta * Math.sqrt(1 - zeta * zeta))
}

/** 位移落后驱动力的相位差 φ = arctan( 2ζr / (1 − r²) )，单位：度（0°~180°） */
export function phaseDeg(f, f0, zeta) {
  const r = f / f0
  return (Math.atan2(2 * zeta * r, 1 - r * r) * 180) / Math.PI
}

/** 周期 T = 1/f（s）与电机转速（r/min） */
export function periodOf(f) {
  return 1 / f
}
export function rpmOf(f) {
  return Math.round(f * 60)
}

/** 半功率带宽 Δf = 2ζ·f₀（Hz） */
export function bandwidthOf(f0, zeta) {
  return 2 * zeta * f0
}

/** 共振判定 */
export function inResonance(f, f0) {
  return Math.abs(f / f0 - 1) <= RES_TOL
}
export function nearResonance(f, f0) {
  return Math.abs(f / f0 - 1) <= NEAR_TOL
}
export function stateWord(f, f0) {
  if (inResonance(f, f0)) return '共振'
  if (nearResonance(f, f0)) return '接近共振'
  return '远离共振'
}
export function ampWord(aCm) {
  if (aCm >= 2.0) return '很大'
  if (aCm >= 1.0) return '较大'
  if (aCm >= 0.5) return '中等'
  if (aCm >= 0.33) return '较小'
  return '很小'
}

/** 把频率吸附到 0.05 Hz 步进并夹在范围内 */
export function snapFreq(f) {
  const v = Math.round(f / DRIVE_STEP) * DRIVE_STEP
  return +clamp(v, DRIVE_MIN, DRIVE_MAX).toFixed(2)
}

/** 共振曲线采样：返回 [{f, a}]，共 n+1 个点，f ∈ [min, max] */
export function curvePoints(f0, zeta, n = 120, min = CHART_F_MIN, max = CHART_F_MAX) {
  const pts = []
  for (let i = 0; i <= n; i++) {
    const f = min + ((max - min) * i) / n
    pts.push({ f, a: ampCm(f, f0, zeta) })
  }
  return pts
}

/** 自动扫频某一时刻（u ∈ [0,1]）对应的驱动频率 */
export function sweepFreqAt(u) {
  return snapFreq(SWEEP_FROM + (SWEEP_TO - SWEEP_FROM) * clamp(u, 0, 1))
}