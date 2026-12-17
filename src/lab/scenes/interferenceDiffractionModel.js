/**
 * interferenceDiffractionModel — 光的干涉与衍射（人教版选择性必修一 第四章）
 *
 * 物理口径：
 *   - 双缝干涉：相干光（同频率、同相位）叠加，屏上等间距明暗相间条纹；
 *     相邻亮纹间距 Δy = λL / d（y 方向近似 sinθ ≈ y/L，d 为双缝间距、L 为缝到屏距离）。
 *     屏上光强 I(y) = cos²(π d y / (λL)) = cos²(π y / Δy)。
 *   - 单缝衍射：I(y) = (sin β / β)²，β = π a y / (λL)（a 为缝宽）；
 *     中央亮纹半宽 y1 = λL / a（中央亮纹宽度 ≈ 2λL/a），两侧亮纹宽度约为中央的一半、亮度迅速减弱；
 *     a 与 λ 可比时衍射明显，a 越小衍射越明显。
 *   - 光的干涉、衍射证明光是一种波。
 *   - 用双缝干涉测光波长（Tab2 自己动手）：λ = d·Δy / L，d 已知（双缝间距 0.20 mm），
 *     在屏上测出 n 个亮纹间距的 Δx → Δy = Δx / n，改变 L 多次测量取 λ 一致。
 */

export const LAMBDA_RED = 650 /* nm，Tab2 所用红光半导体激光器 */
export const LAMBDA_GREEN = 532
export const LAMBDA_VIOLET = 405
export const D_DOUBLE = 0.20 /* mm，双缝间距（Tab1 演示 & Tab2 双缝片规格） */
export const A_SINGLE = 0.10 /* mm，Tab1 第④步单缝宽度 */
export const L_DEMO = 0.60 /* m，Tab1 演示缝到屏距离 */

/** 双缝干涉相邻亮纹间距（mm）：Δy = λL/d（λ nm、L m、d mm） */
export function fringeSpacingMm(wlNm, L, dMm = D_DOUBLE) {
  return (wlNm * 1e-9 * L) / (dMm * 1e-3) * 1000
}

/** 双缝干涉光强（0~1）：y、Δy 同单位（mm） */
export function doubleIntensity(y, spacingMm) {
  if (!spacingMm) return 0
  const c = Math.cos((Math.PI * y) / spacingMm)
  return c * c
}

/** 单缝衍射光强（0~1）：y、λL/a 同单位；y=0 为中央最亮 */
export function singleIntensity(y, wlNm, L, aMm = A_SINGLE) {
  const half = (wlNm * 1e-9 * L) / (aMm * 1e-3) * 1000 /* mm，中央亮纹半宽 λL/a */
  const beta = (Math.PI * y) / half
  if (Math.abs(beta) < 1e-9) return 1
  const s = Math.sin(beta) / beta
  return s * s
}

/** 单缝衍射中央亮纹宽度（mm） */
export function centralWidthMm(wlNm, L, aMm = A_SINGLE) {
  return 2 * (wlNm * 1e-9 * L) / (aMm * 1e-3) * 1000
}

/** 由波长（nm）给出展示颜色 */
export function wlColor(wlNm) {
  if (wlNm >= 620) return '#E53935'
  if (wlNm >= 590) return '#FB8C00'
  if (wlNm >= 560) return '#F9A825'
  if (wlNm >= 490) return '#2E9E4F'
  if (wlNm >= 460) return '#1E88E5'
  if (wlNm >= 420) return '#3949AB'
  return '#8E24AA'
}

/* ---------- Tab1 演示（620×380，原点在画布中心） ----------
 * 光屏随屏距 L 真实移动：screenX = slitX + L·pxPerM（L=0.60 m → 102，L 0.40→0.80 时 18→186） */
export const DEMO = {
  laserX: -254, laserY: 0, laserW: 104, laserH: 34,
  slitX: -150, pxPerM: 420, screenX: -150 + L_DEMO * 420, screenW: 26, screenTop: -105, screenH: 220,
  axisY: 0, pxPerMm: 10, /* 光屏：10 px = 1 mm，与 Tab2 一致 */
}
export const demoScreenX = L => DEMO.slitX + L * DEMO.pxPerM

/* ---------- Tab2 自己动手实验台（720×480，1 cm = 20 px，原点在画布中心） ---------- */
export const LAB = {
  axisY: 20, /* 光轴 y（设计坐标） */
  slitX: -40, /* 双缝片位置（L 的 0 点） */
  laserX: -296, /* 激光器机身中心 */
  benchLeft: -320, benchRight: 318, benchTop: 140, benchBottom: 176,
  Lmin: 0.40, Lmax: 0.90, Lstep: 0.05, Ldefault: 0.60,
  pxPerM: 300, /* L → 光屏 x = slitX + L·300 px（0.40→80，0.90→230） */
  pxPerMm: 10, /* 屏上条纹与刻度：1 mm = 10 px */
  screenH: 240, /* 屏面显示范围 ±12 mm（y = axisY − 120 .. axisY + 120） */
  toleranceMm: 0.15, /* 游标对准亮纹中心的容差 */
  cursorMin: -11.2, cursorMax: 11.2, cursorStep: 0.1,
  MAX_ROWS: 3,
}

export const screenXOfL = L => LAB.slitX + L * LAB.pxPerM
export const snapL = L => {
  const v = Math.round(L / LAB.Lstep) * LAB.Lstep
  return Math.max(LAB.Lmin, Math.min(LAB.Lmax, Math.round(v * 100) / 100))
}
export const snapCursor = y => Math.max(LAB.cursorMin, Math.min(LAB.cursorMax, Math.round(y / LAB.cursorStep) * LAB.cursorStep))

/** Tab2：给定屏距 L 的条纹间距（mm） */
export function labSpacing(L) {
  return fringeSpacingMm(LAMBDA_RED, L, D_DOUBLE)
}
/** 屏上亮纹中心（mm）：k·Δy，k∈Z */
export function brightCenters(L) {
  const dy = labSpacing(L)
  const out = []
  for (let k = -9; k <= 9; k++) {
    const y = k * dy
    if (Math.abs(y) <= 11.9) out.push({ k, y })
  }
  return out
}
/** 离 y 最近的亮纹中心：返回 { y, k, err }（err = |y − 中心| mm） */
export function nearestBright(y, L) {
  const dy = labSpacing(L)
  const k = Math.round(y / dy)
  const cy = k * dy
  return { y: cy, k, err: Math.abs(y - cy) }
}
/** 游标是否对准亮纹中心 */
export function isOnBright(y, L) {
  return nearestBright(y, L).err <= LAB.toleranceMm + 1e-9
}

/** Tab2：能否记录当前测量——开激光、两游标都对准亮纹中心、相隔 ≥ 3 个间距、该 L 未记过、未满 3 组 */
export function canRecordInterf(L, cA, cB, rows = [], laserOn = false) {
  if (!laserOn) return false
  if (rows.length >= LAB.MAX_ROWS) return false
  if (L < LAB.Lmin - 1e-9 || L > LAB.Lmax + 1e-9) return false
  if (!isOnBright(cA, L) || !isOnBright(cB, L)) return false
  const n = Math.round(Math.abs(cB - cA) / labSpacing(L))
  if (n < 3) return false
  return !rows.some(r => Math.abs(r.L - L) < 0.005)
}

/** Tab2：生成一组测量记录：L(m)、n（间距数）、Δx(mm，两游标读数之差)、Δy(mm)、λ(nm) = d·Δy/L */
export function recordInterfRow(no, L, cA, cB) {
  const dx = Math.abs(cB - cA)
  const dy = dx / Math.max(1, Math.round(dx / labSpacing(L)))
  const lam = (D_DOUBLE * 1e-3 * (dy * 1e-3) / L) * 1e9 /* nm */
  return {
    no,
    L: Math.round(L * 100) / 100,
    n: Math.round(dx / labSpacing(L)),
    dx: Math.round(dx * 10) / 10,
    dy: Math.round(dy * 100) / 100,
    lam: Math.round(lam * 10) / 10,
  }
}

export function interfDone(rows = []) {
  return rows.length >= LAB.MAX_ROWS
}

/* ---------- Tab2 单缝衍射观察（单缝片 a = 0.10 mm，λ = 650 nm） ---------- */
/** 单缝衍射第一暗纹位置（mm）：|y₁| = λL/a（也是中央亮纹的半宽） */
export function singleFirstDarkMm(L, aMm = A_SINGLE) {
  return (LAMBDA_RED * 1e-9 * L) / (aMm * 1e-3) * 1000
}
/** 单缝衍射中央亮纹宽度（mm）：W = 2λL/a */
export function singleCentralWidthMm(L, aMm = A_SINGLE) {
  return 2 * singleFirstDarkMm(L, aMm)
}
/** 游标是否对准第一暗纹（中央亮纹边缘） */
export function isOnSingleDark(yMm, L, aMm = A_SINGLE) {
  return Math.abs(Math.abs(yMm) - singleFirstDarkMm(L, aMm)) <= LAB.toleranceMm + 1e-9
}
/** 由测得的中央亮纹宽 W 反推缝宽 a（mm）：a = 2λL/W */
export function slitWidthFromCentralW(L, wMm) {
  if (!(wMm > 0)) return NaN
  return (2 * LAMBDA_RED * 1e-9 * L / (wMm * 1e-3)) * 1000
}

export const INTERF_CONCLUSION =
  '双缝干涉：两列相干光叠加，光屏上出现等间距、明暗相间的红色条纹，相邻亮纹间距 Δy = λL/d；' +
  '改变屏距 L 多次测量，由 λ = d·Δy/L 算出的波长都在 650 nm 左右（红光），在实验误差范围内相同。' +
  '干涉条纹证明光是一种波。'

export const INTERF_SHORT = '双缝干涉：等间距明暗条纹 Δy = λL/d → 测出红光 λ ≈ 650 nm，光是一种波'