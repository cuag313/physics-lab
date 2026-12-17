/**
 * glassRefractionModel — 测定玻璃折射率（插针法，平行玻璃砖，n = 1.50，砖宽 d = 4 cm、长 8 cm）
 * 坐标约定（俯视，单位 cm）：入射点 O 为原点，x 向右、y 向下（光从空气斜射入上表面 aa′ 后向下方传播）。
 *   i：空气侧入射角（与法线夹角）；r：玻璃内折射角；sin i / sin r = n；
 *   折射点 O′ = O + d·(tan r, 1)；出射光线从 O′ 出发、与入射光线平行（方向 (sin i, cos i)），侧移 Δ = d·sin(i−r)/cos r。
 * 插针法：入射侧 P1、P2 在入射光线上；出射侧 P3、P4 在出射光线上（P4 在 P3 外侧）。
 */

export const N_GLASS = 1.5
export const SLAB_D = 4
export const SLAB_L = 8
export const I_MIN = 15
export const I_MAX = 75
export const I_ANGLE_STEP = 5
export const MAX_ROWS = 3
export const PIN_SNAP = 0.55 /* cm：针插到出射光线 ±0.55 cm 内算“挡住” */
export const PIN_MIN_T = 1.0
export const PIN_MAX_T = 7.6
export const PIN_FAR_GAP = 0.8
export const DEFAULT_ANGLES = [30, 45, 60]

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const rad = d => (d * Math.PI) / 180
const deg = r => (r * 180) / Math.PI
const round1 = v => Math.round(v * 10) / 10
const round2 = v => Math.round(v * 100) / 100

/** 入射角吸附到 5° 档，范围 15°~75° */
export function snapI(d) {
  const n = Number(d)
  const v = Math.round(clamp(Number.isFinite(n) ? n : 30, I_MIN, I_MAX) / I_ANGLE_STEP) * I_ANGLE_STEP
  return clamp(v, I_MIN, I_MAX)
}

/** 平行玻璃砖的折射：refractAt(iDeg, n) → { i, r（度）, shift（侧移 cm）, ratio } */
export function refractAt(iDeg, n = N_GLASS) {
  const i = clamp(Number(iDeg) || 0, 0, 85)
  const iRad = rad(i)
  const rRad = Math.asin(Math.min(1, Math.sin(iRad) / n))
  const r = deg(rRad)
  const shift = (SLAB_D * Math.sin(iRad - rRad)) / Math.cos(rRad)
  const ratio = i === 0 ? null : Math.sin(iRad) / Math.sin(rRad)
  return { i, r, shift, ratio }
}

/** 光路几何（cm，O 为原点、y 向下）：O2 为下表面出射点，dirIn 指向入射侧（左上），dirOut 指向出射侧（右下，与入射光平行） */
export function slabPath(iDeg, n = N_GLASS) {
  const { i, r, shift } = refractAt(iDeg, n)
  const iRad = rad(i)
  const rRad = rad(r)
  const O2 = { x: SLAB_D * Math.tan(rRad), y: SLAB_D }
  return {
    i,
    r,
    shift,
    O2,
    dirIn: { x: -Math.sin(iRad), y: -Math.cos(iRad) },
    dirOut: { x: Math.sin(iRad), y: Math.cos(iRad) },
  }
}

/** 入射侧两枚大头针 P1、P2 的位置（cm）：距 O 分别 6.8 cm、3.8 cm（针距 3 cm） */
export function entryPins(iDeg, n = N_GLASS) {
  const { dirIn } = slabPath(iDeg, n)
  return {
    P1: { x: 6.8 * dirIn.x, y: 6.8 * dirIn.y },
    P2: { x: 3.8 * dirIn.x, y: 3.8 * dirIn.y },
  }
}

/**
 * 出射侧插针吸附：p（cm）、which 'P3' | 'P4'、p3t（P3 已吸附的 t，可为 null）。
 * 返回 { on, dist, t, point }：on 为真表示针落在出射光线上且距离范围合适（P4 要在 P3 外侧 0.8 cm 以上）。
 */
export function snapPin(p, which, iDeg, p3t = null, n = N_GLASS) {
  const { O2, dirOut } = slabPath(iDeg, n)
  const dx = p.x - O2.x
  const dy = p.y - O2.y
  const tRaw = dx * dirOut.x + dy * dirOut.y
  const dist = Math.abs(dx * dirOut.y - dy * dirOut.x)
  const tMin = which === 'P4' && p3t != null ? p3t + PIN_FAR_GAP : PIN_MIN_T
  const t = clamp(tRaw, tMin, PIN_MAX_T)
  const on = dist <= PIN_SNAP && tRaw >= tMin - 1e-6 && tRaw <= PIN_MAX_T
  return { on, dist, t, tRaw, point: { x: O2.x + t * dirOut.x, y: O2.y + t * dirOut.y } }
}

/** 出射侧针的目标位置（cm），t3 / t4 为距 O′ 的距离 */
export function exitPinPoint(iDeg, t, n = N_GLASS) {
  const { O2, dirOut } = slabPath(iDeg, n)
  return { x: O2.x + t * dirOut.x, y: O2.y + t * dirOut.y }
}

/** 下一组的默认入射角：从 DEFAULT_ANGLES 里取第一个没记过的 */
export function nextAngle(rows) {
  const used = new Set(rows.map(r => Math.round(r.i)))
  return DEFAULT_ANGLES.find(a => !used.has(a)) ?? 45
}

/** 能否记录：必须已移去玻璃砖、P3 P4 都插准、i ≥ 15°、未记满 3 组、入射角不重复 */
export function canRecord(iDeg, rows, removed, pinsOn) {
  if (!removed || !pinsOn) return false
  if (iDeg < I_MIN) return false
  if (rows.length >= MAX_ROWS) return false
  return !rows.some(r => Math.abs(r.i - iDeg) < I_ANGLE_STEP / 2 - 0.01)
}

/** 记录一行：r 保留 1 位小数，n = sin i / sin r 保留 2 位小数（1.50） */
export function recordRow(no, iDeg, n = N_GLASS) {
  const o = refractAt(iDeg, n)
  return { no, i: o.i, r: round1(o.r), ratio: round2(o.ratio) }
}

/** 3 组不同入射角都记录完 */
export function isDone(rows) {
  return rows.length >= MAX_ROWS
}

export const GLASS_CONCLUSION = '用插针法确定光路：入射光线、玻璃内的折射光线和出射光线可以用大头针的针孔定位；光从空气斜射入玻璃砖，折射角小于入射角；从平行玻璃砖射出的光线与入射光线平行（方向不变、只有侧移）；对三组数据都有 sin i / sin r ≈ 1.50，这个定值就是玻璃砖的折射率 n。'
export const GLASS_SHORT = '出射光与入射光平行；n = sin i / sin r = 1.50'