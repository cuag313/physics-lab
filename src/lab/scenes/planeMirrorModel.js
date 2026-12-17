/**
 * planeMirrorModel — 平面镜成像特点统一口径（Tab1 / Tab2 / 数据表 / 单测共用），人教版八年级上册 第四章第 3 节。
 *
 * 物理口径：
 *  - 用薄玻璃板代替平面镜：既能反射成像，又能透过它看到板后的蜡烛 B，便于确定像的位置；
 *  - 两支蜡烛完全相同（等大），B 不点燃；
 *  - 移动 B 直到与 A 的像完全重合 → 像与物大小相等；
 *  - 像到玻璃板的距离 v 等于物到玻璃板的距离 u；像与物的连线垂直于镜面（像与物关于镜面对称）；
 *  - 光屏放在像的位置承接不到像 → 平面镜成的是虚像（由反射光线的反向延长线会聚而成）。
 * 坐标约定：镜面（玻璃板）在 x = 0；物在左侧 x = -u，像在右侧 x = +u。
 */

export const CM = 12 /* 1 cm = 12 px（Tab2） */

export const U_MIN = 2 /* 物距范围 2~8 cm，每 0.5 cm 一档 */
export const U_MAX = 8
export const U_STEP = 0.5
export const MATCH_TOL = 0.3 /* B 与像重合的容差（cm） */
export const DOCK_U = [4, 6, 8]

/* 实物尺寸（cm） */
export const GLASS_W_CM = 10
export const GLASS_H_CM = 13
export const CANDLE_H_CM = 9.5
export const CANDLE_D_CM = 2.2
export const SCREEN_W_CM = 10
export const SCREEN_H_CM = 13
export const PAPER_W_CM = 45
export const PAPER_D_CM = 30

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

/** 像的位置：物在 x，像在 -x（关于镜面 x = 0 对称） */
export function mirrorImageOf(x) {
  return -x
}

/** 把物距限制在 [U_MIN, U_MAX] 并取整到 U_STEP */
export function snapU(cm) {
  return clamp(Math.round(cm / U_STEP) * U_STEP, U_MIN, U_MAX)
}

/** 蜡烛 B 与 A 的像是否重合（都在镜后 x = +u 处） */
export function isCoincident(xBcm, uCm, tol = MATCH_TOL) {
  return Math.abs(xBcm - uCm) <= tol
}

/** 记一组数据：像距 v 由对称关系给出，恒等于物距 u */
export function recordRow(no, uCm) {
  const u = Math.round(uCm * 10) / 10
  return { no, u, v: u, equal: true }
}

/** 下一组建议物距（4 / 6 / 8 cm 中还没测过的） */
export function nextDockU(rows) {
  return DOCK_U.find(u => !rows.some(r => Math.abs(r.u - u) < 0.3))
}

/** 像的性质（与 u 无关） */
export function imageProperties() {
  return { upright: true, sameSize: true, virtual: true, equalDistance: true, perpendicular: true }
}

export const PM_CONCLUSION =
  '平面镜成像特点：像与物大小相等；像到平面镜的距离等于物到平面镜的距离；像与物的连线与镜面垂直；平面镜所成的像是虚像。'