/**
 * photoelectricModel.js — 「光电效应与普朗克常量测定」物理模型（纯函数，界面只调用这里）
 *
 * 口径：
 *   h = 6.626×10⁻³⁴ J·s，e = 1.602×10⁻¹⁹ C，c = 2.998×10⁸ m/s → hc ≈ 1240 eV·nm
 *   光子能量        hν = hc/λ
 *   爱因斯坦方程    E_km = hν − W₀   （只有 hν > W₀ 才有光电子逸出；hν ≤ W₀ 时 E_km = 0、无光电子）
 *   遏止电压        eU_c = E_km  →  U_c = (hν − W₀)/e = (h/e)·ν − W₀/e
 *                   U_c–ν 图像：斜率 k = h/e（与阴极材料无关）→ h = e·k；纵轴截距 −W₀/e，横轴截距 ν₀ = W₀/h
 *   光电流 I(U)     反向电压 U < 0 阻碍光电子；U ≤ −U_c 时 I = 0；正向/较大电压趋于饱和 I_sat
 *                   I_sat ∝ 光强（光子数），与频率无关（只要 hν > W₀）；U_c 与光强无关
 *   曲线形状（教学等效）I(U) = I_sat·[1 − e^{−(U + U_c)/U0}]（U > −U_c），否则 0
 */
export const H = 6.626e-34 // J·s
export const E_CHARGE = 1.602e-19 // C
export const C0 = 2.998e8 // m/s
export const HC_EV_NM = (H * C0 / E_CHARGE) * 1e9 // 1240.0 eV·nm
export const H_OVER_E = H / E_CHARGE // 4.136e-15 V·s

/** 阴极材料（逸出功 W₀ / eV） */
export const MATERIALS = {
  zinc: { key: 'zinc', name: '锌', W0: 3.34 },
  sodium: { key: 'sodium', name: '钠', W0: 2.29 },
  cesium: { key: 'cesium', name: '铯', W0: 1.90 },
}
export const MAT_KEYS = ['zinc', 'sodium', 'cesium']
export const MAT_DEFAULT = 'zinc'

/* 可调参数范围（Tab2 实验台） */
export const LAM_MIN = 245 // nm（全局下限；各材料另有自己的量程）
export const LAM_MAX = 700 // nm
export const LAM_STEP = 5
export const LAM_DEFAULT = 300
/** 每种阴极材料的波长量程：下限保证遏止电压 ≤ 1.8 V（在 U ∈ [−2.0, +1.2] V 内），上限到 700 nm */
export const LAM_RANGES = {
  zinc: { min: 245, max: 700 }, // λ₀ = 371.3 nm；245 nm 时 Uc ≈ 1.72 V
  sodium: { min: 305, max: 700 }, // λ₀ = 541.5 nm；305 nm 时 Uc ≈ 1.78 V
  cesium: { min: 460, max: 700 }, // λ₀ = 652.7 nm；460 nm 时 Uc ≈ 0.80 V
}
export const INT_MIN = 10 // %
export const INT_MAX = 100
export const INT_STEP = 5
export const INT_DEFAULT = 60
export const U_MIN = -2.0 // V（反向电压极限）
export const U_MAX = 1.2 // V（正向电压极限）
export const U_STEP = 0.02
export const U_DEFAULT = 0.6
export const U_SCAN_START = 1.2 // 自动扫描起点（正向电压）
export const I_SAT_FULL = 2.4 // 光强 100% 时的饱和光电流 / μA
export const U_SOFT = 0.30 // I–U 曲线拐点软度 / V
export const RUN_DURATION = 6.0 // 自动扫描时长 / s（画面慢动）

export function materialOf(key) {
  return MATERIALS[key] || MATERIALS[MAT_DEFAULT]
}

/** 该材料在实验台滑杆上的波长量程 { min, max } / nm */
export function lamRangeOf(materialKey) {
  return LAM_RANGES[materialKey] || LAM_RANGES[MAT_DEFAULT]
}

/** 把波长夹到该材料的量程内，并对齐到 LAM_STEP */
export function clampLambda(materialKey, lambdaNm) {
  const r = lamRangeOf(materialKey)
  const v = Math.max(r.min, Math.min(r.max, lambdaNm))
  return Math.round(v / LAM_STEP) * LAM_STEP
}

/** 入射光频率 / Hz（λ 单位 nm） */
export function freqOf(lambdaNm) {
  return C0 / (lambdaNm * 1e-9)
}

/** 波长 / nm（ν 单位 Hz） */
export function wavelengthOf(nuHz) {
  return (C0 / nuHz) * 1e9
}

/** 光子能量 hν / eV */
export function photonEnergyEV(lambdaNm) {
  return HC_EV_NM / lambdaNm
}

/** 截止波长 λ₀ = hc/W₀ / nm（超过它（波长更长）不逸出光电子） */
export function cutoffWavelength(materialKey) {
  return HC_EV_NM / materialOf(materialKey).W0
}

/** 截止频率 ν₀ = W₀/h / Hz */
export function cutoffFreq(materialKey) {
  return (materialOf(materialKey).W0 * E_CHARGE) / H
}

/** 光电子最大初动能 E_km / eV（无光电子时返回 0） */
export function maxKineticEV(materialKey, lambdaNm) {
  const ek = photonEnergyEV(lambdaNm) - materialOf(materialKey).W0
  return ek > 0 ? ek : 0
}

/** 是否发生光电效应（hν > W₀） */
export function isEmitting(materialKey, lambdaNm) {
  return photonEnergyEV(lambdaNm) - materialOf(materialKey).W0 > 1e-9
}

/** 遏止电压 U_c / V（无光电子时返回 0；用 isEmitting 区分“无逸出”） */
export function stoppingVoltage(materialKey, lambdaNm) {
  return isEmitting(materialKey, lambdaNm) ? maxKineticEV(materialKey, lambdaNm) : 0
}

/** 饱和光电流 I_sat / μA（正比于光强） */
export function satCurrent(intensityPct) {
  const p = Math.max(INT_MIN, Math.min(INT_MAX, intensityPct))
  return (I_SAT_FULL * p) / 100
}

/**
 * 光电流 I / μA
 * @param {string} materialKey 阴极材料
 * @param {number} lambdaNm 入射光波长 / nm
 * @param {number} intensityPct 光强 / %
 * @param {number} U 电压 / V（U > 0 为正向加速电压，U < 0 为反向阻碍电压）
 */
export function photocurrent(materialKey, lambdaNm, intensityPct, U) {
  if (!isEmitting(materialKey, lambdaNm)) return 0
  const uc = stoppingVoltage(materialKey, lambdaNm)
  if (U <= -uc) return 0
  const sat = satCurrent(intensityPct)
  return sat * (1 - Math.exp(-(U + uc) / U_SOFT))
}

/** I–U 曲线（n 段） */
export function uiCurve(materialKey, lambdaNm, intensityPct, uMin = U_MIN, uMax = U_MAX, n = 160) {
  const pts = []
  for (let i = 0; i <= n; i++) {
    const u = uMin + ((uMax - uMin) * i) / n
    pts.push({ u, i: photocurrent(materialKey, lambdaNm, intensityPct, u) })
  }
  return pts
}

/** 自动扫描终点电压：从正向 U_SCAN_START 扫到“刚好越过 −U_c 一点点” */
export function scanEndU(materialKey, lambdaNm) {
  if (!isEmitting(materialKey, lambdaNm)) return null
  return -(stoppingVoltage(materialKey, lambdaNm) + 0.05)
}

/**
 * 最小二乘拟合 U_c–ν 直线：返回 { slope(V·s), intercept(V), h(J·s), n }
 * points: [{ nu: Hz, uc: V }]，至少 2 个不同 ν，否则返回 null
 */
export function planckFit(points) {
  const pts = (points || []).filter(p => p && Number.isFinite(p.nu) && Number.isFinite(p.uc))
  if (pts.length < 2) return null
  const n = pts.length
  const mx = pts.reduce((s, p) => s + p.nu, 0) / n
  const my = pts.reduce((s, p) => s + p.uc, 0) / n
  let sxx = 0
  let sxy = 0
  for (const p of pts) {
    sxx += (p.nu - mx) ** 2
    sxy += (p.nu - mx) * (p.uc - my)
  }
  if (sxx < 1e-12) return null
  const slope = sxy / sxx
  const intercept = my - slope * mx
  return { slope, intercept, h: slope * E_CHARGE, n }
}

/** 入射光在屏幕上的示意颜色（紫外用深紫并标“紫外”） */
export function wavelengthColor(lambdaNm) {
  if (lambdaNm < 380) return '#AB47BC' // 紫外（示意色，比真实紫偏亮）
  if (lambdaNm < 440) return '#5C6BC0'
  if (lambdaNm < 490) return '#29B6F6'
  if (lambdaNm < 510) return '#26A69A'
  if (lambdaNm < 580) return '#66BB6A'
  if (lambdaNm < 600) return '#FDD835'
  if (lambdaNm < 650) return '#FFA726'
  return '#EF5350'
}