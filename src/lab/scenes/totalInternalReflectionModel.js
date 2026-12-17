/**
 * totalInternalReflectionModel — 光的全反射（高中物理 选择性必修第一册）
 *
 * 物理口径：光从光密介质（折射率 n）射向光疏介质（空气 n ≈ 1）界面，
 *   - 折射定律 n·sin i = sin r；i 增大时 r 也增大且 r > i（折射光远离法线、靠近界面）；
 *   - 临界角 C：sin C = 1 / n（玻璃 n = 1.50 → C ≈ 41.8°；水 1.33 → 48.8°；金刚石 2.42 → 24.4°）；
 *   - i < C：既有折射光又有反射光；i = C：折射角 r = 90°，折射光沿界面掠过；
 *   - i > C：折射光消失，只剩反射光 —— 全反射（反射角 = 入射角）。
 * Tab2 半圆形玻璃砖实验：光沿半径从弧面垂直射入（不偏折）到达平直面 O，在玻璃 → 空气界面观察。
 * 入射角拖动用 1° 整数档（0°~85°），但距临界角 ≤ 0.5° 时自动吸附到 C 本身（如 42° → C = 41.81°），
 * 以呈现「恰在临界角」的状态：r = 90°，折射光沿界面掠过（grazing）。|i − C| ≤ 0.005° 都按恰在临界角处理
 * （Tab1 演示把角度四舍五入到两位小数）。记录分三类：refract（i < C）、critical（i = C）、tir（i > C）。
 */

export const N_GLASS = 1.5
export const N_WATER = 1.33
export const N_DIAMOND = 2.42
export const I_MIN = 0
export const I_MAX = 85
export const I_MIN_RECORD = 5
export const CRIT_SNAP_BAND = 0.5 /* 拖动时距临界角 ≤ 0.5° 磁吸到 C */
export const CRIT_TOL = 0.005 /* |i − C| ≤ 0.005° 视为恰在临界角 */

export const RECORD_KINDS = ['refract', 'critical', 'tir']
export const KIND_SHORT = { refract: '折射+反射', critical: '临界角', tir: '全反射' }
export const KIND_TEXT = {
  refract: '既有折射光，又有反射光（r > i，折射光靠近界面）',
  critical: '临界角：折射角 r = 90°，折射光沿界面掠过（刚要全反射）',
  tir: '全反射：折射光完全消失，只有反射光（反射角 = 入射角）',
}

export const rad = d => (d * Math.PI) / 180
export const deg = r => (r * 180) / Math.PI
export const fmt1 = v => Math.round(v * 10) / 10

/** 临界角 C（度）：sin C = 1 / n */
export function criticalAngle(n) {
  if (!(n > 1)) return 90
  return deg(Math.asin(1 / n))
}

/** 是否恰在临界角（含四舍五入误差） */
export function isAtCritical(iDeg, n = N_GLASS) {
  return Math.abs(iDeg - criticalAngle(n)) <= CRIT_TOL
}

/** 1° 整数档，范围 0°~85°；距临界角 ≤ 0.5° 时磁吸到 C 本身（精确的临界角状态） */
export function snapI(v, n = N_GLASS) {
  const x = Math.round(Number.isFinite(v) ? v : I_MIN)
  const k = Math.max(I_MIN, Math.min(I_MAX, x))
  const C = criticalAngle(n)
  return Math.abs(k - C) <= CRIT_SNAP_BAND ? C : k
}

/** 入射角显示文本（不含 °）：恰在临界角显示一位小数（41.8），其余为整数 */
export function fmtIDeg(iDeg, n = N_GLASS) {
  return isAtCritical(iDeg, n) ? fmt1(criticalAngle(n)).toFixed(1) : String(Math.round(iDeg))
}

/**
 * 给定入射角 iDeg 与介质折射率 n，返回界面处的情况：
 * { i, C, r（折射角，度；全反射时为 null）, tir, grazing（r 恰为 90°，折射光沿界面）, kind }
 * 恰在临界角（|i − C| ≤ CRIT_TOL）：grazing = true、tir = false、r = 90、kind = 'critical'；
 * i 略大于 C：tir = true（折射光消失）、kind = 'tir'。
 */
export function refractOut(iDeg, n = N_GLASS) {
  const i = Math.max(0, Math.min(89, iDeg))
  const C = criticalAngle(n)
  if (Math.abs(i - C) <= CRIT_TOL) {
    return { i, C, r: 90, tir: false, grazing: true, kind: 'critical' }
  }
  const sinR = n * Math.sin(rad(i))
  let r = null
  let tir = false
  let grazing = false
  if (sinR < 1 - 1e-12) {
    r = deg(Math.asin(Math.min(1, sinR)))
  } else if (sinR <= 1 + 1e-12) {
    r = 90
    grazing = true
  } else {
    tir = true
  }
  const kind = grazing ? 'critical' : tir ? 'tir' : 'refract'
  return { i, C, r, tir, grazing, kind }
}

/** 能否记录当前这一组：激光笔必须打开、i ≥ 5°、同一类现象没记过、未满 3 组 */
export function canRecord(iDeg, rows = [], laserOn = false, n = N_GLASS) {
  if (!laserOn) return false
  if (iDeg < I_MIN_RECORD) return false
  if (rows.length >= RECORD_KINDS.length) return false
  const kind = refractOut(iDeg, n).kind
  return !rows.some(x => x.kind === kind)
}

/** 生成一行记录（入射角取 1° 整数档；恰在临界角一行记为 41.8°） */
export function recordRow(no, iDeg, n = N_GLASS) {
  const o = refractOut(iDeg, n)
  const atC = isAtCritical(o.i, n)
  let rText
  if (o.kind === 'critical') rText = '→ 90°'
  else if (o.r == null) rText = '—'
  else rText = `${o.r.toFixed(1)}°`
  return {
    no,
    i: atC ? fmt1(o.C) : Math.round(o.i),
    kind: o.kind,
    r: o.r == null ? null : fmt1(o.r),
    rText,
    C: fmt1(o.C),
    phenomenon: KIND_SHORT[o.kind],
  }
}

/** 三类现象（i < C、临界角、全反射）都记录到即完成 */
export function isDone(rows = []) {
  return RECORD_KINDS.every(k => rows.some(r => r.kind === k))
}

export const TIR_CONCLUSION =
  '光从玻璃射向空气：入射角小于临界角 C 时，界面同时有折射光和反射光，折射角 r > i，折射光靠近界面；' +
  '入射角增大到临界角 C（玻璃 n = 1.50 → C ≈ 41.8°）时折射角 r = 90°、折射光沿界面掠过（临界状态）；' +
  '入射角大于 C 后折射光消失，只剩反射光——发生全反射。全反射条件：① 光从光密介质射向光疏介质；② 入射角 ≥ 临界角 C。' +
  '临界角 sin C = 1/n：n 越大，临界角越小（水 1.33 → 48.8°，金刚石 2.42 → 24.4°）。光导纤维、全反射棱镜都利用全反射。'

export const TIR_SHORT = '全反射条件：光密 → 光疏，i ≥ C；sin C = 1/n（玻璃 1.50 → C ≈ 41.8°）'