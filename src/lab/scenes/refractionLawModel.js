/**
 * refractionLawModel — 光的折射定律（空气 → 玻璃，玻璃折射率 n = 1.50）物理模型
 * 折射定律：n = sin i / sin r（i 为空气侧入射角，r 为玻璃侧折射角）。
 * 约定：光从空气斜射入玻璃，折射光线向法线偏折（r < i）；i = 0 时 r = 0，传播方向不变，比值无意义（null）。
 */

export const N_GLASS = 1.5
export const I_MIN = 0
export const I_MAX = 80
export const I_STEP = 5
export const MAX_ROWS = 3
export const N_WATER = 1.33

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

/** 入射角吸附到 5° 档，范围 0°~80° */
export function snapI(deg) {
  const n = Number(deg)
  const v = Math.round(clamp(Number.isFinite(n) ? n : 0, I_MIN, I_MAX) / I_STEP) * I_STEP
  return clamp(v, I_MIN, I_MAX)
}

/** 折射定律：refract(iDeg, n) → { i, r（度）, ratio = sin i / sin r（i = 0 时为 null） } */
export function refract(iDeg, n = N_GLASS) {
  const i = clamp(Number(iDeg) || 0, 0, 89)
  const iRad = (i * Math.PI) / 180
  const si = Math.sin(iRad)
  const rRad = Math.asin(Math.min(1, si / n))
  const r = (rRad * 180) / Math.PI
  const ratio = i === 0 ? null : si / Math.sin(rRad)
  return { i, r, ratio }
}

/** 折射角文字（保留 1 位小数） */
export function rText(iDeg, n = N_GLASS) {
  return refract(iDeg, n).r.toFixed(1)
}

/**
 * 能否记录一组数据：激光笔必须打开、i ≥ 5°（0° 只作垂直入射观察，不参与 sin 比值）、
 * 未记满 3 组、且与已记录的各组入射角不同。
 */
export function canRecord(iDeg, rows, laserOn) {
  if (!laserOn) return false
  if (!(iDeg >= I_STEP)) return false
  if (rows.length >= MAX_ROWS) return false
  return !rows.some(r => Math.abs(r.i - iDeg) < I_STEP / 2 - 0.01)
}

/** 生成一行记录：{ no, i, r（1 位小数）, ratio（2 位小数 ≈ 1.50） } */
export function recordRow(no, iDeg, n = N_GLASS) {
  const { i, r, ratio } = refract(iDeg, n)
  return { no, i, r: Math.round(r * 10) / 10, ratio: Math.round(ratio * 100) / 100 }
}

/** 3 组不同入射角 + 看过垂直入射（i = 0°）才算完成 */
export function isDone(rows, verticalSeen) {
  return rows.length >= MAX_ROWS && !!verticalSeen
}

export const REFRACTION_RULE = '光从空气斜射入玻璃时，折射角小于入射角（空气中的角大）'
export const REFRACTION_CONCLUSION = '光从空气斜射入玻璃时，折射光线向法线偏折：折射角小于入射角（空气中的角总是较大的角）；入射角增大，折射角也增大；光垂直射到界面时传播方向不改变；sin i / sin r 是定值，等于玻璃的折射率 n ≈ 1.50；在折射现象中光路可逆。'
export const REFRACTION_SHORT = '折射角小于入射角；入射角增大，折射角也增大；垂直入射方向不变；sin i / sin r ≈ 1.50'