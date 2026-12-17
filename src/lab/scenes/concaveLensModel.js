/**
 * concaveLensModel — 凹透镜成像规律统一口径（Tab1 / Tab2 / 数据表 / 单测共用），人教版八年级上册 第五章第 3 节。
 *
 * 物理口径（薄透镜成像公式 1/u + 1/v = −1/f，凹透镜焦距取大小 f = 10 cm）：
 *  - 对任意物距 u > 0，都成正立、缩小的虚像：v = −u·f / (u + f) < 0（像与物同侧）
 *  - 放大率 m = f / (u + f) < 1；像总在透镜与焦点之间（|v| < f），也在物与透镜之间（|v| < u）
 *  - u 减小 → |v| 减小、m 增大（仍 < 1）：物近像近像变大（但始终比物体小）；u 增大 → |v| 增大（趋向 f）、m 减小：物远像远像变小
 *  - 凹透镜对光有发散作用，焦点是虚焦点（折射光反向延长线会聚），光屏承接不到虚像；应用：近视眼镜
 */

export const FOCAL_CM = 10
export const U_MIN = 6
export const U_MAX = 45
export const U_STEP = 0.5
export const V_SCREEN_MIN = 2
export const V_SCREEN_MAX = 47

export const CONCAVE_IMAGE_LABEL = '正立、缩小的虚像'
export const CONCAVE_CONCLUSION =
  '凹透镜对光有发散作用（焦点是虚焦点）。无论物距多大，凹透镜都成正立、缩小的虚像：像与物同侧，像在透镜与焦点之间（f 以内），光屏承接不到。物距减小，像距减小，像变大（物近像近像变大），但始终比物体小；物远像远像变小。应用：近视眼镜。'

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

export function snapU(cm) {
  return clamp(Math.round(cm / U_STEP) * U_STEP, U_MIN, U_MAX)
}
export function snapVS(cm) {
  return clamp(Math.round(cm / U_STEP) * U_STEP, V_SCREEN_MIN, V_SCREEN_MAX)
}

/** 凹透镜成像：v < 0 虚像（像与物同侧），m = f / (u + f) */
export function imageOf(u, f = FOCAL_CM) {
  if (!(u > 0)) return { kind: 'virtual', v: 0, m: 0 }
  const v = -(u * f) / (u + f)
  const m = f / (u + f)
  return { kind: 'virtual', v, m, inverted: false }
}

/** 圆弧近似虚拟像距读数（cm，取 0.1） */
export function imageDistance(u, f = FOCAL_CM) {
  return Math.round(Math.abs(imageOf(u, f).v) * 10) / 10
}

/** 能否记录：光屏已试过（承接不到像）、物距与已有记录不同（差 ≥ 0.5 cm）、最多 3 组 */
export function canRecord(u, rows = [], screenTried = false) {
  if (!screenTried) return false
  if (rows.length >= 3) return false
  return !rows.some(r => Math.abs(r.u - u) < 0.5)
}

export function recordRow(no, u) {
  const im = imageOf(u)
  return {
    no,
    u: Math.round(u * 10) / 10,
    v: Math.round(Math.abs(im.v) * 10) / 10,
    m: Math.round(im.m * 100) / 100,
    label: CONCAVE_IMAGE_LABEL,
  }
}