/**
 * convexLensModel — 凸透镜成像规律统一口径（Tab1 / Tab2 / 数据表 / 单测共用），人教版八年级上册 第五章第 3 节。
 *
 * 物理口径（薄透镜成像公式 1/u + 1/v = 1/f，焦距 f = 10 cm）：
 *  - u > 2f：倒立、缩小的实像，f < v < 2f（照相机）
 *  - u = 2f：倒立、等大的实像，v = 2f
 *  - f < u < 2f：倒立、放大的实像，v > 2f（投影仪 / 幻灯机）
 *  - u = f：不成像（折射光平行射出）
 *  - u < f：正立、放大的虚像，像与物同侧，光屏承接不到（放大镜）
 * 实像 v > 0（透镜另一侧），虚像 v < 0；放大率 m = |v| / u。
 */

export const FOCAL_CM = 10
export const U_MIN = 6
export const U_MAX = 45
export const U_STEP = 0.5
export const V_SCREEN_MIN = 2 /* 光屏能移到的最靠近透镜的位置（透镜右侧 cm） */
export const V_SCREEN_MAX = 47
export const SHARP_TOL = 0.5 /* 光屏距像位置 ±0.5 cm 内算「清晰的像」 */
export const ZONE_TOL = 0.25 /* 判 u = 2f / u = f 的容差（cm） */

export const ZONE_LABEL = {
  far: '倒立、缩小、实像',
  twoF: '倒立、等大、实像',
  near: '倒立、放大、实像',
  atF: '不成像',
  inside: '正立、放大、虚像',
}
export const ZONE_APP = {
  far: '照相机',
  twoF: '测焦距（u = v = 2f）',
  near: '投影仪',
  atF: '折射光平行射出',
  inside: '放大镜',
}
export const ZONE_SHORT = {
  far: 'u > 2f',
  twoF: 'u = 2f',
  near: 'f < u < 2f',
  atF: 'u = f',
  inside: 'u < f',
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

export function snapU(cm) {
  return clamp(Math.round(cm / U_STEP) * U_STEP, U_MIN, U_MAX)
}

export function snapVS(cm) {
  return clamp(Math.round(cm / U_STEP) * U_STEP, V_SCREEN_MIN, V_SCREEN_MAX)
}

/** 薄透镜成像：返回 { kind: 'real'|'virtual'|'none', v, m, inverted } */
export function imageOf(u, f = FOCAL_CM) {
  if (!(u > 0) || Math.abs(u - f) < 1e-6) {
    return { kind: 'none', v: Infinity, m: Infinity, inverted: false }
  }
  const v = (u * f) / (u - f)
  const m = Math.abs(v) / u
  return v > 0
    ? { kind: 'real', v, m, inverted: true }
    : { kind: 'virtual', v, m, inverted: false }
}

/** 区域判定 */
export function zoneOf(u, f = FOCAL_CM) {
  if (u > 2 * f + ZONE_TOL) return 'far'
  if (Math.abs(u - 2 * f) <= ZONE_TOL) return 'twoF'
  if (u > f + ZONE_TOL) return 'near'
  if (Math.abs(u - f) <= ZONE_TOL) return 'atF'
  return 'inside'
}

/** 光屏移到 vScreen（透镜右侧 cm）时能否在屏上得到清晰的像 */
export function isSharp(u, vScreen, f = FOCAL_CM, tol = SHARP_TOL) {
  const im = imageOf(u, f)
  return im.kind === 'real' && Math.abs(vScreen - im.v) <= tol
}

/** 能否录入数据表：只有三种实像区域（far / twoF / near）且光屏上有清晰的像 */
export function canRecord(u, vScreen, rows = [], f = FOCAL_CM) {
  const zone = zoneOf(u, f)
  if (zone !== 'far' && zone !== 'twoF' && zone !== 'near') return false
  if (!isSharp(u, vScreen, f)) return false
  return !rows.some(r => r.zone === zone)
}

/** 记一组数据（像距取公式理论值，四位小数内取整到 0.1 cm） */
export function recordRow(no, u, f = FOCAL_CM) {
  const im = imageOf(u, f)
  const zone = zoneOf(u, f)
  const v = Math.round(im.v * 10) / 10
  return {
    no, u: Math.round(u * 10) / 10, v, zone,
    label: ZONE_LABEL[zone], m: Math.round(im.m * 100) / 100,
  }
}

export const CONVEX_CONCLUSION =
  '凸透镜成像规律（f = 10 cm）：u > 2f 时成倒立、缩小的实像，f < v < 2f（照相机）；u = 2f 时成倒立、等大的实像，v = 2f；f < u < 2f 时成倒立、放大的实像，v > 2f（投影仪）；u = f 时不成像；u < f 时成正立、放大的虚像，光屏承接不到（放大镜）。'