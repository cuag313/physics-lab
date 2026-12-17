/**
 * reflectionLawModel — 探究光的反射定律统一口径（Tab1 / Tab2 / 数据表 / 单测共用）
 *
 * 物理口径（人教版八年级上册 第四章第 2 节）：
 *  - 入射角 i、反射角 r 都是光线与法线 ON 的夹角（不是与镜面的夹角）；
 *  - 反射角等于入射角 r = i；
 *  - 反射光线、入射光线分居法线两侧；
 *  - 反射光线、入射光线、法线在同一平面内；
 *  - 在反射现象中，光路可逆。
 *
 * 坐标约定（设计画布）：O 为入射点，法线 ON 竖直向上 (0, -1)，
 * 纸板 E 在法线左侧（side = -1），纸板 F 在法线右侧（side = +1）。
 */

/** 三组停靠入射角（度）：30° / 45° / 60° */
export const DOCK_ANGLES = [30, 45, 60]

/** 拖动激光笔时入射角范围（度）：保证光线端点仍落在纸板 E 内 */
export const ANGLE_MIN = 15
export const ANGLE_MAX = 65
export const ANGLE_STEP = 5

/** 纸板 F 可绕 ON 向后折转的最大角度（度），以及「看不到反射光线」的判定角 */
export const FOLD_MAX = 65
export const FOLD_SEEN_MIN = 40
/** 折角超过该值后，F 板上看不到反射光线 */
export const FOLD_HIDE_DEG = 22

/** 三组标准测量数据：r = i */
export const ANGLE_ROWS = DOCK_ANGLES.map((i, k) => ({ no: k + 1, i, r: i }))

/** 反射角等于入射角 */
export function reflectAngle(incidentDeg) {
  return incidentDeg
}

/** 把任意角度限制在 [ANGLE_MIN, ANGLE_MAX]，并取整到 step 的整数倍 */
export function clampAngle(deg, step = ANGLE_STEP) {
  const raw = Number.isFinite(deg) ? deg : DOCK_ANGLES[0]
  const snapped = Math.round(raw / step) * step
  return Math.max(ANGLE_MIN, Math.min(ANGLE_MAX, snapped))
}

/**
 * 光线在纸板上的外端点（相对 O 的偏移）
 * @param {number} angleDeg 光线与法线的夹角（度）
 * @param {-1|1} side -1 法线左侧（E 板），+1 法线右侧（F 板）
 * @param {number} len 距 O 的长度（设计 px）
 */
export function rayOffset(angleDeg, side, len) {
  const a = (angleDeg * Math.PI) / 180
  return { x: side * len * Math.sin(a), y: -len * Math.cos(a) }
}

/** 以 O 为原点取外端点坐标 */
export function outerPoint(origin, angleDeg, side, len) {
  const d = rayOffset(angleDeg, side, len)
  return { x: origin.x + d.x, y: origin.y + d.y }
}

/** 单位向量形式的光线方向：指向 O 的入射方向（side 为入射光线所在侧） */
export function incidentDir(angleDeg, side) {
  const a = (angleDeg * Math.PI) / 180
  return { x: -side * Math.sin(a), y: Math.cos(a) }
}

/** 镜面法线（由镜面指向纸板一侧，即竖直向上） */
export const NORMAL = { x: 0, y: -1 }

/** 向量反射公式 d' = d - 2(d·n)n（d 为指向镜面的单位入射方向，n 为镜面法线） */
export function reflectVector(d, n = NORMAL) {
  const dot = d.x * n.x + d.y * n.y
  return { x: d.x - 2 * dot * n.x, y: d.y - 2 * dot * n.y }
}

/** 两向量夹角（度，0~180） */
export function angleBetween(a, b) {
  const la = Math.hypot(a.x, a.y)
  const lb = Math.hypot(b.x, b.y)
  if (la < 1e-9 || lb < 1e-9) return 0
  const c = Math.max(-1, Math.min(1, (a.x * b.x + a.y * b.y) / (la * lb)))
  return (Math.acos(c) * 180) / Math.PI
}

/** 光线与法线（直线）的夹角，0~90°：垂直入射时为 0° */
export function angleToNormal(d) {
  const l = Math.hypot(d.x, d.y)
  if (l < 1e-9) return 0
  const c = Math.abs((d.x * NORMAL.x + d.y * NORMAL.y) / l)
  return (Math.acos(Math.max(-1, Math.min(1, c))) * 180) / Math.PI
}

/**
 * 纸板 F 绕 ON 向后折转的投影（前视 + 略俯视的斜投影）：
 * 折角 θ 时，水平宽度缩为 x·cosθ，越远离转轴位置越往上抬（表现向后折）。
 * θ = 0 时与原平面完全重合。
 */
export function foldProject(x, y, foldDeg) {
  const th = (foldDeg * Math.PI) / 180
  return { x: x * Math.cos(th), y: y - x * Math.sin(th) * 0.3 }
}

/** 折转后反射光线在 F 板上的可见度（1 = 清晰可见，0 = 看不到） */
export function foldVisibility(foldDeg) {
  return Math.max(0, Math.min(1, 1 - foldDeg / FOLD_HIDE_DEG))
}

/** 是否已经看不到反射光线（折角达到 FOLD_HIDE_DEG） */
export function isFoldHidden(foldDeg) {
  return foldDeg >= FOLD_HIDE_DEG
}

/** 数据行是否满足 r = i */
export function rowHolds(row) {
  return Math.abs(row.r - row.i) < 1e-6
}

/** 下一组建议停靠角度：在 30/45/60 中取第一个还没测过的；全测过则返回 undefined */
export function nextDockAngle(rows) {
  const used = new Set(rows.map(r => Math.round(r.i)))
  return DOCK_ANGLES.find(a => !used.has(a))
}

/** 折转纸板阶段的进度：0 未折、1 已折（看到 F 上看不到光）、2 已折回（光路恢复） */
export function foldProgress(foldSeen, unfoldSeen) {
  if (!foldSeen) return 0
  return unfoldSeen ? 2 : 1
}

/** 光的反射定律总表述 */
export const REFLECTION_LAW =
  '在反射现象中，反射光线、入射光线和法线在同一平面内；反射光线、入射光线分别位于法线两侧；反射角等于入射角；光路可逆。'