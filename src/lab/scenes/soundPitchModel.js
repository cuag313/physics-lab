/**
 * soundPitchModel.js — 「音调与频率」物理口径（纯函数，单位：Hz、s、cm）
 *
 * 统一口径（人教版八年级上册 第二章 第2节 声音的特性）：
 *   - 音调：声音的高低，由发声体振动的频率决定。频率越高，音调越高。
 *   - 频率 f：物体每秒振动的次数，单位赫兹（Hz）；周期 T = 1/f（完成一次全振动的时间）。
 *   - 人耳听觉范围：20 Hz ~ 20000 Hz；低于 20 Hz 叫次声波，高于 20000 Hz 叫超声波，人耳都听不到。
 *   - 拨动钢尺：伸出桌边越短 → 振动越快 → 频率越高 → 音调越高。
 *     悬臂钢尺一阶弯曲振动：f = (1.8751² / 2π) · t / L² · √(E / 12ρ)
 *     取不锈钢尺：E = 200 GPa，ρ = 7850 kg/m³，厚 t = 0.8 mm，宽 2.5 cm，长 30 cm。
 *     在伸出长度 3~15 cm 范围内，f ≈ 725 Hz ~ 29 Hz（全部落在人耳可听范围内）。
 */

export const AUDIBLE_MIN = 20 // Hz
export const AUDIBLE_MAX = 20000 // Hz
export const V_AIR = 340 // m/s（15 ℃ 空气，用于波长参考）

/** 周期 T = 1/f（s） */
export function periodOf(f) {
  return 1 / f
}

/** 频率 f = 1/T（Hz） */
export function freqOf(T) {
  return 1 / T
}

/** 波长 λ = v/f（m） */
export function wavelengthOf(f, v = V_AIR) {
  return v / f
}

/** 频率分类：'infrasonic' 次声波（<20 Hz）、'audible' 可听声、'ultrasonic' 超声波（>20000 Hz） */
export function classifyFreq(f) {
  if (f < AUDIBLE_MIN) return 'infrasonic'
  if (f > AUDIBLE_MAX) return 'ultrasonic'
  return 'audible'
}

export function isAudible(f) {
  return f >= AUDIBLE_MIN && f <= AUDIBLE_MAX
}

/** 频率的通俗音调描述（只用于界面提示，不替代频率数值） */
export function pitchWord(f) {
  if (f < AUDIBLE_MIN) return '次声波（听不到）'
  if (f < 60) return '很低沉'
  if (f < 150) return '低沉'
  if (f < 320) return '中等'
  if (f < 700) return '较高'
  if (f <= AUDIBLE_MAX) return '高'
  return '超声波（听不到）'
}

/** 钢尺参数（不锈钢直尺 30 cm） */
export const RULER = {
  lengthCm: 30,
  widthCm: 2.5,
  thickMm: 0.8,
  eGPa: 200,
  rho: 7850,
}

/** 桌面实验可调的伸出长度范围（cm） */
export const RULER_RANGE = { minCm: 3, maxCm: 15, defaultCm: 8, stepCm: 0.5 }

const MODE1 = (1.8751 * 1.8751) / (2 * Math.PI)

/** 悬臂钢尺一阶振动频率（Hz，未取整）：f = (1.8751²/2π) · t/L² · √(E/12ρ) */
export function rulerFreq(Lcm) {
  const L = Lcm / 100
  const t = RULER.thickMm / 1000
  return (MODE1 * t / (L * L)) * Math.sqrt((RULER.eGPa * 1e9) / (12 * RULER.rho))
}

/** 界面显示用的频率（取整到 1 Hz） */
export function rulerFreqInt(Lcm) {
  return Math.round(rulerFreq(Lcm))
}

/** 把 cm 格式化为 "8.0 cm"（一位小数） */
export const fmtCm = cm => `${Number(cm).toFixed(1)} cm`

/** 把毫秒格式化为 "9.8 ms"（一位小数） */
export const fmtPeriodMs = f => `${(periodOf(f) * 1000).toFixed(1)} ms`