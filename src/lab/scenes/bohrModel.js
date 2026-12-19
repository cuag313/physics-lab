/**
 * bohrModel.js — 「玻尔氢原子能级与光谱」物理模型（纯函数，界面只调用这里）
 *
 * 口径（人教版高中物理 · 选择性必修三）：
 *   能级            E_n = −13.6 / n²  eV   （n = 1, 2, 3, …；n = 1 基态 E₁ = −13.6 eV；n → ∞ 时 E∞ = 0，电离）
 *   跃迁条件        hν = |E_高 − E_低|：吸收光子 hν = E_高 − E_低（电子由低能级跳到高能级）；
 *                   发射光子 hν = E_高 − E_低（电子由高能级跳到低能级）
 *   光子频率、波长  ν = ΔE / h，λ = c / ν = hc / ΔE，hc ≈ 1240 eV·nm（h = 6.626×10⁻³⁴ J·s，e = 1.602×10⁻¹⁹ C，c = 2.998×10⁸ m/s）
 *   线系（按终态 n_lo 命名，n_hi = n_lo+1, n_lo+2, …）：
 *     n_lo = 1 莱曼系（紫外）  n_lo = 2 巴尔末系（可见区为主，n = 3..6 即 Hα、Hβ、Hγ、Hδ）
 *     n_lo = 3 帕邢系（红外）  n_lo = 4 布拉开系（红外）  n_lo = 5 普丰德系（红外）
 *   巴尔末公式      1/λ = R(1/2² − 1/n²)；由 E_n = −13.6/n² eV 得 R = 13.6 eV / hc ≈ 1.097×10⁷ m⁻¹
 *   可见光范围      380 nm – 750 nm（教学口径）；< 380 nm 紫外、> 750 nm 红外，人眼不可见
 *   光栅分光计      d·sinθ = k·λ（k = 1，第一级衍射）；d = 1/600 mm = 1666.67 nm（600 条/mm 透射光栅）
 *                   → 测得谱线衍射角 θ 即可算 λ = d·sinθ / k
 */
export const H_PLANCK = 6.626e-34 // J·s
export const E_CHARGE = 1.602e-19 // C
export const C0 = 2.998e8 // m/s
export const HC_EV_NM = (H_PLANCK * C0 / E_CHARGE) * 1e9 // 1240.0 eV·nm
export const E_ION = 13.6 // eV（氢原子基态电离能，课本取值）
export const R_MODEL = (E_ION / HC_EV_NM) * 1e9 // 由 E_n = −13.6/n² eV 推出的里德伯常量 ≈ 1.0969×10⁷ m⁻¹
export const R_ACCEPTED = 1.097e7 // 公认值（m⁻¹，教学取 1.097×10⁷）
export const VISIBLE_MIN = 380 // nm
export const VISIBLE_MAX = 750 // nm

/* ---------------- 实验台（Tab2）可调参数 ---------------- */
export const GRATING_LINES_PER_MM = 600 // 光栅刻痕密度：600 条/mm
export const GRATING_D_NM = 1e6 / GRATING_LINES_PER_MM // 光栅常量 d = 1666.67 nm
export const DIFF_ORDER = 1 // 第一级衍射
export const THETA_MIN = 10 // 望远镜转角下限（°）
export const THETA_MAX = 30 // 望远镜转向上限（°）
export const THETA_STEP = 0.1
export const THETA_SCAN_MAX = 27 // 自动扫描终点（覆盖全部可见巴尔末线）
export const MATCH_TOL_DEG = 0.32 // 望远镜对准谱线的容差（°）
export const SCAN_DURATION = 9.0 // 自动扫描慢动时长（s）

/* ---------------- 线系与谱线名 ---------------- */
const SERIES_META = {
  1: { key: 'lyman', name: '莱曼系', band: '紫外' },
  2: { key: 'balmer', name: '巴尔末系', band: '可见区' },
  3: { key: 'paschen', name: '帕邢系', band: '红外' },
  4: { key: 'brackett', name: '布拉开系', band: '红外' },
  5: { key: 'pfund', name: '普丰德系', band: '红外' },
}
export const BALMER_NAMES = { 3: 'Hα', 4: 'Hβ', 5: 'Hγ', 6: 'Hδ' }

function isLevel(n) {
  return Number.isFinite(n) && Number.isInteger(n) && n >= 1
}

/** 第 n 能级的能量 / eV（E_n = −13.6/n² eV；n = Infinity 时返回 0；非法输入返回 null） */
export function levelEnergyEV(n) {
  if (n === Infinity) return 0
  if (!isLevel(n)) return null
  return -E_ION / (n * n)
}

/** 前 nMax 个能级列表 [{ n, E }] */
export function energyLevels(nMax = 6) {
  const m = Math.max(1, Math.floor(nMax))
  const out = []
  for (let n = 1; n <= m; n++) out.push({ n, E: levelEnergyEV(n) })
  return out
}

/** 两能级间的能量差 |E_a − E_b| / eV；同能级或非法输入返回 0 */
export function energyGapEV(a, b) {
  const ea = levelEnergyEV(a)
  const eb = levelEnergyEV(b)
  if (ea === null || eb === null) return 0
  return Math.abs(ea - eb)
}

/** 第 nLo 个线系的名称 */
export function seriesNameOf(nLo) {
  return SERIES_META[nLo]?.name || `n=${nLo} 系`
}

/** 线系标识 { key, name, band } */
export function seriesMeta(nLo) {
  return SERIES_META[nLo] || { key: `n${nLo}`, name: `n=${nLo} 系`, band: '—' }
}

/** 光子频率 / Hz（ΔE 单位 eV） */
export function photonFreqHz(dE) {
  return (dE * E_CHARGE) / H_PLANCK
}

/** 光子波长 / nm（ΔE 单位 eV；ΔE ≤ 0 返回 Infinity） */
export function photonWavelengthNm(dE) {
  return dE > 0 ? HC_EV_NM / dE : Infinity
}

/** 光子能量 / eV（λ 单位 nm） */
export function photonEnergyEV(lambdaNm) {
  return lambdaNm > 0 ? HC_EV_NM / lambdaNm : 0
}

/** 谱线所在波段：'紫外' | '可见' | '红外' */
export function regionOf(lambdaNm) {
  if (lambdaNm < VISIBLE_MIN) return '紫外'
  if (lambdaNm <= VISIBLE_MAX) return '可见'
  return '红外'
}

/** 可见光波长 → 显示颜色（示意色）；不可见光返回“示意色”，界面需另标“不可见” */
export function wavelengthColor(lambdaNm) {
  if (lambdaNm < VISIBLE_MIN) return '#7B1FA2' // 紫外（示意紫）
  if (lambdaNm < 425) return '#7B1FA2' // 紫
  if (lambdaNm < 475) return '#3949AB' // 蓝紫
  if (lambdaNm < 495) return '#00ACC1' // 蓝绿
  if (lambdaNm < 570) return '#43A047' // 绿
  if (lambdaNm < 590) return '#FDD835' // 黄
  if (lambdaNm < 620) return '#FB8C00' // 橙
  if (lambdaNm <= VISIBLE_MAX) return '#E53935' // 红
  return '#B71C1C' // 红外（示意暗红）
}

/** 波长 → 中文颜色名 */
export function colorNameOf(lambdaNm) {
  if (lambdaNm < VISIBLE_MIN) return '紫外（不可见）'
  if (lambdaNm < 425) return '紫'
  if (lambdaNm < 475) return '蓝紫'
  if (lambdaNm < 495) return '蓝绿'
  if (lambdaNm < 570) return '绿'
  if (lambdaNm < 590) return '黄'
  if (lambdaNm < 620) return '橙'
  if (lambdaNm <= VISIBLE_MAX) return '红'
  return '红外（不可见）'
}

/**
 * 一次能级跃迁（nHi → nLo，nHi > nLo 为发射；反向即吸收，能量相同）
 * 返回 null（非法：不是整数能级、nHi ≤ nLo）
 * 返回 { nHi, nLo, eHi, eLo, dE, freqHz, lambdaNm, seriesKey, seriesName, band, region, visible, color, colorName, balmerName }
 */
export function transitionOf(nHi, nLo) {
  if (!isLevel(nHi) || !isLevel(nLo) || nHi <= nLo) return null
  const eHi = levelEnergyEV(nHi)
  const eLo = levelEnergyEV(nLo)
  const dE = eHi - eLo
  const lambdaNm = photonWavelengthNm(dE)
  const meta = seriesMeta(nLo)
  const region = regionOf(lambdaNm)
  return {
    nHi,
    nLo,
    eHi,
    eLo,
    dE,
    freqHz: photonFreqHz(dE),
    lambdaNm,
    seriesKey: meta.key,
    seriesName: meta.name,
    band: meta.band,
    region,
    visible: region === '可见',
    color: wavelengthColor(lambdaNm),
    colorName: colorNameOf(lambdaNm),
    balmerName: nLo === 2 ? (BALMER_NAMES[nHi] || `n=${nHi}→2`) : '',
  }
}

/**
 * 某一线系的前 count 条谱线（nHi = nLo + 1 … nLo + count）
 * 按 nHi 升序（波长由长到短）
 */
export function seriesLines(nLo, count = 8) {
  if (!isLevel(nLo)) return []
  const out = []
  for (let i = 1; i <= count; i++) {
    const t = transitionOf(nLo + i, nLo)
    if (t) out.push(t)
  }
  return out
}

/** 线系限波长（n → ∞ → nLo）/ nm：λ∞ = hc / (13.6/nLo²) */
export function seriesLimitNm(nLo) {
  if (!isLevel(nLo)) return Infinity
  return HC_EV_NM / (E_ION / (nLo * nLo))
}

/** 巴尔末系的 4 条主要可见谱线：Hα(3→2) Hβ(4→2) Hγ(5→2) Hδ(6→2) */
export function balmerVisibleLines() {
  return [3, 4, 5, 6].map(n => {
    const t = transitionOf(n, 2)
    return {
      ...t,
      name: BALMER_NAMES[n],
      thetaDeg: diffractionAngleDeg(t.lambdaNm),
    }
  })
}

/** 由谱线波长反算里德伯常量 R = 1/[λ(1/nLo² − 1/nHi²)] / m⁻¹（λ 单位 nm） */
export function rydbergFromLine(lambdaNm, nHi, nLo = 2) {
  if (!(lambdaNm > 0) || !isLevel(nHi) || !isLevel(nLo) || nHi <= nLo) return null
  const term = 1 / (nLo * nLo) - 1 / (nHi * nHi)
  return 1e9 / (lambdaNm * term)
}

/* ---------------- 光栅分光计（Tab2） ---------------- */

/** 光栅方程 d·sinθ = kλ → 衍射角 θ / °（kλ/d > 1 时返回 null） */
export function diffractionAngleDeg(lambdaNm, k = DIFF_ORDER, dNm = GRATING_D_NM) {
  const s = (k * lambdaNm) / dNm
  if (!(s > 0) || s > 1) return null
  return (Math.asin(s) * 180) / Math.PI
}

/** 由望远镜转角 θ / ° 反算波长 λ = d·sinθ / k / nm */
export function wavelengthFromAngleDeg(thetaDeg, k = DIFF_ORDER, dNm = GRATING_D_NM) {
  return (dNm * Math.sin((thetaDeg * Math.PI) / 180)) / k
}

/** 在转角 θ 处对准的巴尔末谱线（容差 ±tol°），未对准返回 null */
export function matchBalmer(thetaDeg, tol = MATCH_TOL_DEG) {
  let best = null
  let bestD = Infinity
  for (const line of balmerVisibleLines()) {
    const d = Math.abs(thetaDeg - line.thetaDeg)
    if (d <= tol && d < bestD) {
      best = line
      bestD = d
    }
  }
  return best
}

/** 用测得的巴尔末谱线反算里德伯常量均值与相对偏差 → { n, meanR, dev, ok }；不足 3 条返回 null */
export function balmerRydbergCheck(records) {
  const pts = (records || []).filter(r => r && Number.isFinite(r.lambdaNm) && Number.isFinite(r.nHi) && r.nHi > 2 && (r.nLo === undefined || r.nLo === 2))
  if (pts.length < 3) return null
  const vals = pts.map(r => rydbergFromLine(r.lambdaNm, r.nHi, 2)).filter(v => Number.isFinite(v) && v > 0)
  if (vals.length < 3) return null
  const meanR = vals.reduce((s, v) => s + v, 0) / vals.length
  return { n: vals.length, meanR, dev: Math.abs(meanR - R_ACCEPTED) / R_ACCEPTED, ok: true }
}