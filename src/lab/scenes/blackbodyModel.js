/**
 * blackbodyModel.js — 「黑体辐射光谱」物理模型（纯函数，界面不写公式）
 *
 * 公式：
 *   普朗克公式（黑体单色辐出度，按波长）  M_λ(λ,T) = 2πhc² / (λ⁵ (e^{hc/(λkT)} − 1))   [W/m³]
 *   维恩位移定律                          λ_m · T = b = 2.898×10⁻³ m·K = 2.898×10⁶ nm·K
 *   斯特藩–玻尔兹曼定律                   M(T) = σT⁴，σ = 5.670×10⁻⁸ W/(m²·K⁴)
 *   瑞利–金斯公式（经典）                 M_λ = 2πckT / λ⁴  —— 长波符合，短波 λ→0 发散（紫外灾难）
 *   维恩公式（半经典）                    M_λ = 2πhc²/λ⁵ · e^{−hc/(λkT)} —— 短波符合，长波偏低
 *
 * 口径：温度 1000–8000 K 是理想黑体的模型设定（真实固体难以达到 5800 K 以上，太阳表面约 5800 K，
 * 钨丝熔点约 3695 K）；光谱曲线按「相对强度（峰值归一 = 1）」画，总辐射功率另由 M = σT⁴ 给出。
 */

export const H_PLANCK = 6.626e-34 // 普朗克常量 J·s
export const C_LIGHT = 2.998e8 // 真空光速 m/s
export const K_BOLTZ = 1.381e-23 // 玻尔兹曼常量 J/K
export const WIEN_B = 2.898e-3 // 维恩常量 m·K
export const SIGMA_SB = 5.670e-8 // 斯特藩–玻尔兹曼常量 W/(m²·K⁴)

export const T_MIN = 1000
export const T_MAX = 8000
export const T_DEFAULT = 5800 // 太阳表面温度约 5800 K
export const T_STEP = 100
export const T_REF = 5800 // 相对总辐射功率的参考温度
export const T_PRESETS = [1000, 3000, 5800, 8000]
export const SWEEP_DUR = 10.5 // 1000→8000 K 升温演示用时（慢动示意，s）：约 667 K/s，每 1000 K 用 1.5 s → 四个记录点间隔 3 s
export const RECORD_TS = [2000, 4000, 6000, 8000] // 升温过程中自动记录的温度点（K）

export const LAM_MAX = 3000 // 图表横轴 0–3000 nm
export const LAM_MIN = 20 // 曲线从 20 nm 画起（0 处无意义）
export const VIS_MIN = 380
export const VIS_MAX = 780

const HC = H_PLANCK * C_LIGHT
const TWO_PI_HC2 = 2 * Math.PI * H_PLANCK * C_LIGHT * C_LIGHT

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const clampByte = v => Math.round(clamp(v, 0, 255))

/** 普朗克单色辐出度 M_λ(λ,T)，λ 单位 nm，返回 W/m³（越界返回 0） */
export function planck(lamNm, T) {
  if (!(lamNm > 0) || !(T > 0)) return 0
  const lam = lamNm * 1e-9
  const x = HC / (lam * K_BOLTZ * T)
  if (x > 700) return 0
  return TWO_PI_HC2 / (Math.pow(lam, 5) * (Math.exp(x) - 1))
}

/** 维恩位移定律：峰值波长 λ_m（nm）；T ≤ 0 返回 NaN */
export function wienPeakNm(T) {
  if (!(T > 0)) return NaN
  return (WIEN_B / T) * 1e9
}

/** λ_m · T，单位 10⁶ nm·K（恒等于 2.898） */
export function wienProduct(T) {
  const lam = wienPeakNm(T)
  return Number.isNaN(lam) ? NaN : (lam * T) / 1e6
}

/** 峰值处的单色辐出度（作为归一化参考） */
export function planckPeak(T) {
  return planck(wienPeakNm(T), T)
}

/** 峰值归一谱：M_λ(λ,T) / M_λ(λ_m,T)，峰值处为 1，其余 < 1 */
export function planckRel(lamNm, T) {
  if (!(T > 0) || !(lamNm > 0)) return 0
  const pk = planckPeak(T)
  return pk > 0 ? planck(lamNm, T) / pk : 0
}

/** 斯特藩–玻尔兹曼定律：总辐出度 M = σT⁴（W/m²） */
export function totalExitance(T) {
  return T > 0 ? SIGMA_SB * Math.pow(T, 4) : 0
}

/** 相对总辐射功率 M(T)/M(T_ref) = (T/T_ref)⁴ */
export function relativePower(T, ref = T_REF) {
  if (!(T > 0) || !(ref > 0)) return 0
  return Math.pow(T / ref, 4)
}

/** 瑞利–金斯公式（经典）：2πckT/λ⁴，W/m³ */
export function rayleighJeans(lamNm, T) {
  if (!(lamNm > 0) || !(T > 0)) return 0
  const lam = lamNm * 1e-9
  return (2 * Math.PI * C_LIGHT * K_BOLTZ * T) / Math.pow(lam, 4)
}

/** 瑞利–金斯相对强度（与普朗克公式同归一化：除以峰值 M_λ(λ_m,T)） */
export function rayleighJeansRel(lamNm, T) {
  if (!(T > 0)) return 0
  const pk = planckPeak(T)
  return pk > 0 ? rayleighJeans(lamNm, T) / pk : 0
}

/** 维恩公式（半经典）：2πhc²/λ⁵ · e^{−hc/(λkT)}，W/m³ */
export function wienDistribution(lamNm, T) {
  if (!(lamNm > 0) || !(T > 0)) return 0
  const lam = lamNm * 1e-9
  const x = HC / (lam * K_BOLTZ * T)
  if (x > 700) return 0
  return (TWO_PI_HC2 / Math.pow(lam, 5)) * Math.exp(-x)
}

/** 维恩公式相对强度（同归一化） */
export function wienDistributionRel(lamNm, T) {
  if (!(T > 0)) return 0
  const pk = planckPeak(T)
  return pk > 0 ? wienDistribution(lamNm, T) / pk : 0
}

/* ---------------- 颜色 ---------------- */

/** 黑体辐射的近似颜色（Tanner Helland 拟合，1000–12000 K），返回 [r,g,b] */
export function blackbodyRGB(T) {
  const t = clamp(T, 1000, 12000) / 100
  let r
  let g
  let b
  if (t <= 66) {
    r = 255
    g = 99.4708025861 * Math.log(t) - 161.1195681661
    b = t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307
  } else {
    r = 329.698727446 * Math.pow(t - 60, -0.1332047592)
    g = 288.1221695283 * Math.pow(t - 60, -0.0755148492)
    b = 255
  }
  return [clampByte(r), clampByte(g), clampByte(b)]
}

/** 可见光单色光的近似屏幕颜色（380–780 nm），返回 [r,g,b]；不可见返回 [0,0,0] */
export function spectralRGB(nm) {
  if (!(nm >= VIS_MIN) || !(nm <= VIS_MAX)) return [0, 0, 0]
  let r = 0
  let g = 0
  let b = 0
  if (nm < 440) {
    r = -(nm - 440) / 60
    b = 1
  } else if (nm < 490) {
    g = (nm - 440) / 50
    b = 1
  } else if (nm < 510) {
    g = 1
    b = -(nm - 510) / 20
  } else if (nm < 580) {
    r = (nm - 510) / 70
    g = 1
  } else if (nm < 645) {
    r = 1
    g = -(nm - 645) / 65
  } else {
    r = 1
  }
  let f = 1
  if (nm < 420) f = 0.3 + (0.7 * (nm - 380)) / 40
  else if (nm > 700) f = 0.3 + (0.7 * (780 - nm)) / 80
  return [clampByte(255 * r * f), clampByte(255 * g * f), clampByte(255 * b * f)]
}

/** [r,g,b] → 'rgb(r,g,b)'；k 为向白色混合的比例（0..1） */
export function rgbStr(rgb, k = 0) {
  const [r, g, b] = rgb
  const f = v => Math.round(v + (255 - v) * k)
  return `rgb(${f(r)},${f(g)},${f(b)})`
}

/** 黑体颜色的文字描述（与 blackbodyRGB 的观感一致） */
export function colorLabel(T) {
  if (!(T > 0)) return '—'
  if (T < 1500) return '暗红'
  if (T < 2500) return '橙红'
  if (T < 3500) return '橙黄'
  if (T < 4800) return '暖白（黄白）'
  if (T < 6400) return '白（太阳色）'
  return '蓝白'
}

/* ---------------- 格式化 ---------------- */

const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' }

/** 把整数或字符串转成上标，如 4 → '⁴'，-4 → '⁻⁴' */
export function supStr(n) {
  return String(n)
    .split('')
    .map(c => SUP[c] || c)
    .join('')
}

/** 相对总辐射功率的显示：3.62 / 1.15 / 0.226 / 0.014 / 8.8×10⁻⁴ / 256 */
export function fmtPower(v) {
  if (!(v > 0)) return '0'
  if (v >= 100) return v.toFixed(0)
  if (v >= 10) return v.toFixed(1)
  if (v >= 1) return v.toFixed(2)
  if (v >= 0.01) return v.toFixed(3)
  const [m, e] = v.toExponential(1).split('e')
  return `${m}×10${supStr(Number(e))}`
}