/**
 * atmosphericModel.js — 大气压强物理模型 · 口径唯一来源（托里拆利 / 海拔与气压 / 马德堡半球）
 *
 * 三个小类：
 *   A 托里拆利实验：p₀ = ρ汞·g·h
 *       ρ汞 = 13.6×10³ kg/m³，g = 9.8 N/kg → 1 mm 水银柱 ≈ 133.28 Pa
 *       p外 = 101325 Pa → h₀ = 101325/(13600×9.8) = 760.24 mm（≈ 课本 760 mm）
 *       玻璃管内径 Ø8/16/24 mm 不影响 h；倾斜时竖直高度 h 不变，斜长 L = h/cosθ（θ ≤ 35°，管长 1000 mm）
 *       管内混入空气（示意 p气 = 20 kPa）：p外 = p气 + ρgh → h = (p外 − p气)/(ρg)
 *   B 海拔与气压：国际标准大气 ISA（对流层，海平面 15 ℃）
 *       p(h) = 101325·(1 − 2.25577×10⁻⁵·h)^5.25588   （0 ≤ h ≤ 11000 m）
 *       近地面近似：每升高约 12 m，气压降约 1 mmHg（仅作估算）
 *   C 马德堡半球：F = Δp·S = (p外 − p内)·πR²
 *       R = 10/20/30 cm；球内气压 0–100 kPa（步进 5 kPa）；p外 = 101.325 kPa
 *       历史：1654-05-08，格里克，Ø35.5 cm 铜半球，每边 8 匹共 16 匹马
 */

/* ==================== 常量 ==================== */
export const STD_ATM_PA = 101325
export const STD_HG_MM = 760
export const RHO_HG = 13600
export const G_ACC = 9.8
export const HG_PA_PER_MM = (RHO_HG * G_ACC) / 1000 // 133.28 Pa/mm
export const TUBE_LENGTH_MM = 1000

export const EXT_MIN_KPA = 80
export const EXT_MAX_KPA = 105
export const EXT_STEP_KPA = 0.5
export const EXT_DEFAULT_KPA = 101.325

export const TUBE_MM_OPTIONS = [8, 16, 24]
export const TUBE_MM_DEFAULT = 16
export const TILT_MIN_DEG = 0
export const TILT_MAX_DEG = 35
export const TILT_STEP_DEG = 5
export const TILT_DEFAULT_DEG = 0
export const AIR_LEAK_PA = 20000

export const ALT_MIN_M = 0
export const ALT_MAX_M = 9000
export const ALT_STEP_M = 100
export const ALT_DEFAULT_M = 0
export const ALT_PRESETS = [
  { id: 'sea', name: '海平面', altM: 0 },
  { id: 'huangshan', name: '黄山', altM: 1864 },
  { id: 'lhasa', name: '拉萨', altM: 3650 },
  { id: 'everest', name: '珠峰', altM: 8848 },
]
export const ALT_DEMO_STAGES = [0, 3000, 6000, 8848, 9000]

export const R_MIN_CM = 10
export const R_MAX_CM = 30
export const R_STEP_CM = 1
export const R_DEFAULT_CM = 20
export const R_OPTIONS = [10, 20, 30]
export const PIN_MIN_KPA = 0
export const PIN_MAX_KPA = 100
export const PIN_STEP_KPA = 5
export const PIN_DEFAULT_KPA = 0
export const PULL_MIN_KN = 0
export const PULL_MAX_KN = 30
export const PULL_STEP_KN = 0.5
export const PULL_DEFAULT_KN = 0
export const MAG_HIST_D_CM = 35.5 // 1654 年原铜半球直径
export const MAG_HIST_HORSES = 16

export const SUB_KEYS = ['torricelli', 'altitude', 'magdeburg']

/* ==================== 夹取 ==================== */
export function clampNum(v, lo, hi, fallback) {
  const n = Number(v)
  if (!Number.isFinite(n)) return fallback
  return Math.min(hi, Math.max(lo, n))
}
export function clampExtKpa(v) {
  return clampNum(v, EXT_MIN_KPA, EXT_MAX_KPA, EXT_DEFAULT_KPA)
}
export function clampTiltDeg(v) {
  const n = clampNum(v, TILT_MIN_DEG, TILT_MAX_DEG, TILT_DEFAULT_DEG)
  return Math.round(n / TILT_STEP_DEG) * TILT_STEP_DEG
}
export function clampTubeMm(v) {
  const n = clampNum(v, 8, 24, TUBE_MM_DEFAULT)
  return Math.round(n / 2) * 2
}
export function clampAltM(v) {
  // 不强制取整到 100 m：快捷点黄山 1864 / 拉萨 3650 / 珠峰 8848 保留真实海拔（滑块拖动的步进由 input step=100 控制）
  const n = clampNum(v, ALT_MIN_M, ALT_MAX_M, ALT_DEFAULT_M)
  return Math.round(n)
}
export function clampRCm(v) {
  const n = clampNum(v, R_MIN_CM, R_MAX_CM, R_DEFAULT_CM)
  return Math.round(n / R_STEP_CM) * R_STEP_CM
}
export function clampPInKpa(v) {
  const n = clampNum(v, PIN_MIN_KPA, PIN_MAX_KPA, PIN_DEFAULT_KPA)
  return Math.round(n / PIN_STEP_KPA) * PIN_STEP_KPA
}
export function clampPullKN(v) {
  const n = clampNum(v, PULL_MIN_KN, PULL_MAX_KN, PULL_DEFAULT_KN)
  return Math.round(n / PULL_STEP_KN) * PULL_STEP_KN
}

/* ==================== A 托里拆利 ==================== */
/** 水银柱高度（mm）：h = p/(ρg)，p 单位 Pa */
export function mercuryHeightMm(pPa) {
  const p = Number(pPa)
  if (!Number.isFinite(p) || p <= 0) return 0
  return p / (RHO_HG * G_ACC) * 1000
}
/** 水银柱产生的压强（Pa）：p = ρgh，h 单位 mm */
export function pressureFromHgMm(hMm) {
  const h = Number(hMm)
  if (!Number.isFinite(h) || h <= 0) return 0
  return h * HG_PA_PER_MM
}

/**
 * @param {{extKpa?:number, tubeMm?:number, tiltDeg?:number, leak?:boolean}} opts
 */
export function torricelli(opts = {}) {
  const extKpa = clampExtKpa(opts.extKpa ?? EXT_DEFAULT_KPA)
  const tubeMm = clampTubeMm(opts.tubeMm ?? TUBE_MM_DEFAULT)
  const tiltDeg = clampTiltDeg(opts.tiltDeg ?? TILT_DEFAULT_DEG)
  const leak = !!opts.leak
  const extPa = extKpa * 1000
  const gasPa = leak ? AIR_LEAK_PA : 0
  const h0Mm = mercuryHeightMm(extPa)
  const hMm = mercuryHeightMm(extPa - gasPa)
  const tiltRad = (tiltDeg * Math.PI) / 180
  const slantMm = hMm / Math.cos(tiltRad)
  return {
    extKpa, extPa, gasPa, leak,
    tubeMm, tiltDeg, tiltRad,
    h0Mm, hMm, slantMm,
    enough: slantMm <= TUBE_LENGTH_MM - 20,
  }
}

/* ==================== B 海拔与气压（ISA） ==================== */
/** 国际标准大气压（Pa）：h 单位 m，适用 0–11000 m */
export function altitudePressurePa(altM) {
  const h = clampNum(altM, 0, 11000, 0)
  return STD_ATM_PA * Math.pow(1 - 2.25577e-5 * h, 5.25588)
}
/** 等效水银柱高度（mm） */
export function altitudeHgMm(altM) {
  return altitudePressurePa(altM) / HG_PA_PER_MM
}
export function altitudeInfo(altM) {
  const m = clampAltM(altM ?? ALT_DEFAULT_M)
  const pa = altitudePressurePa(m)
  return { altM: m, pressurePa: pa, kpa: pa / 1000, hgMm: altitudeHgMm(m) }
}

/* ==================== C 马德堡半球 ==================== */
/** 半球圆截面受力面积 S = πR²（m²），R 单位 cm */
export function magAreaM2(rCm) {
  const r = Number(rCm)
  if (!Number.isFinite(r) || r <= 0) return 0
  return Math.PI * (r / 100) ** 2
}
export function magAreaCm2(rCm) {
  return magAreaM2(rCm) * 1e4
}
/** 拉开所需最小拉力 F = Δp·S（N） */
export function magForceN(rCm, pInKpa, extPa = STD_ATM_PA) {
  const pin = Math.max(0, Number(pInKpa) || 0) * 1000
  const dp = Math.max(0, extPa - pin)
  return dp * magAreaM2(rCm)
}
export function magdeburg(opts = {}) {
  const rCm = clampRCm(opts.rCm ?? R_DEFAULT_CM)
  const pInKpa = clampPInKpa(opts.pInKpa ?? PIN_DEFAULT_KPA)
  const extPa = Number.isFinite(Number(opts.extPa)) ? Number(opts.extPa) : STD_ATM_PA
  const pInPa = pInKpa * 1000
  const deltaPa = Math.max(0, extPa - pInPa)
  const areaM2 = magAreaM2(rCm)
  const areaCm2 = areaM2 * 1e4
  const forceN = deltaPa * areaM2
  return {
    rCm, rM: rCm / 100, extPa, pInKpa, pInPa, deltaPa,
    areaM2, areaCm2, forceN, forceKn: forceN / 1000,
    tons: forceN / 10000, // 按 g = 10 N/kg 折算的“可举起质量”（t）
  }
}

/* ==================== 格式化 ==================== */
export function formatKpa(pa, digits = 1) {
  if (pa == null || !Number.isFinite(pa)) return '—'
  return `${(pa / 1000).toFixed(digits)} kPa`
}
export function formatKpaVal(kpa, digits = 1) {
  if (kpa == null || !Number.isFinite(kpa)) return '—'
  return `${kpa.toFixed(digits)} kPa`
}
export function formatHgMm(mm, digits = 0) {
  if (mm == null || !Number.isFinite(mm)) return '—'
  return `${mm.toFixed(digits)} mmHg`
}
export function formatMmH(mm, digits = 1) {
  if (mm == null || !Number.isFinite(mm)) return '—'
  return `${mm.toFixed(digits)} mm`
}
export function formatForce(f) {
  if (f == null || !Number.isFinite(f)) return '—'
  if (Math.abs(f) >= 1000) return `${(f / 1000).toFixed(2)} kN`
  return `${f.toFixed(0)} N`
}
export function formatTon(f) {
  if (f == null || !Number.isFinite(f)) return '—'
  return `${(f / 10000).toFixed(2)} t`
}
export function formatAreaCm2(a) {
  if (a == null || !Number.isFinite(a)) return '—'
  return `${a.toFixed(2)} cm²`
}
export function formatM2(a) {
  if (a == null || !Number.isFinite(a)) return '—'
  return `${a.toFixed(4)} m²`
}
export function formatAlt(m) {
  if (m == null || !Number.isFinite(m)) return '—'
  return `${Math.round(m)} m`
}

/* ==================== 记录：A 托里拆利 ==================== */
export function torrKey(opts = {}) {
  const m = torricelli(opts)
  return `${m.extKpa}|${m.tubeMm}|${m.tiltDeg}|${m.leak ? 1 : 0}`
}
export function makeTorrRecord(opts = {}) {
  const m = torricelli(opts)
  return { key: torrKey(opts), ...m }
}
export function findTorrRecord(records, opts = {}) {
  const k = torrKey(opts)
  return (records || []).find((r) => r.key === k) || null
}

export const TORR_THICK_TEXT = '水银柱的竖直高度与玻璃管粗细无关（只由 p₀、ρ、g 决定）'
export const TORR_TILT_TEXT = '玻璃管倾斜时竖直高度 h 不变，斜长 L = h/cosθ 变长'
export const TORR_LEAK_TEXT = '管内混入空气：p₀ = p气 + ρgh → h 变小，测得的大气压偏小'
export const TORR_SUMMARY_TEXT = 'p₀ = ρgh = 1.013×10⁵ Pa（约 760 mm 水银柱）：管口不离开液面、管内为真空时，水银柱竖直高度只随外界气压变化。'

export function concludeTorr(records = []) {
  const list = (Array.isArray(records) ? records : []).map((r) => ({ ...r, ...torricelli(r) }))
  const eps = 0.02

  // ① 粗细：同气压、同倾角、同空气状态，≥2 种管径 → h 相同
  let thickOk = false
  const bySizeCtl = new Map()
  for (const r of list) {
    const g = `${r.extKpa}|${r.tiltDeg}|${r.leak ? 1 : 0}`
    if (!bySizeCtl.has(g)) bySizeCtl.set(g, [])
    bySizeCtl.get(g).push(r)
  }
  for (const arr of bySizeCtl.values()) {
    const u = [...new Map(arr.map((r) => [r.tubeMm, r])).values()]
    if (u.length >= 2 && u.every((r) => Math.abs(r.hMm - u[0].hMm) < eps)) { thickOk = true; break }
  }

  // ② 倾斜：同气压、同管径、同空气状态，≥2 个倾角 → h 相同，L 随倾角变大
  let tiltOk = false
  const byTiltCtl = new Map()
  for (const r of list) {
    const g = `${r.extKpa}|${r.tubeMm}|${r.leak ? 1 : 0}`
    if (!byTiltCtl.has(g)) byTiltCtl.set(g, [])
    byTiltCtl.get(g).push(r)
  }
  for (const arr of byTiltCtl.values()) {
    const u = [...new Map(arr.map((r) => [r.tiltDeg, r])).values()].sort((a, b) => a.tiltDeg - b.tiltDeg)
    if (u.length < 2) continue
    const hSame = u.every((r) => Math.abs(r.hMm - u[0].hMm) < eps)
    const lInc = u.every((r, i) => i === 0 || r.slantMm > u[i - 1].slantMm + 0.05)
    if (hSame && lInc) { tiltOk = true; break }
  }

  // ③ 混入空气：同气压、同管径、同倾角，一组无空气 + 一组混空气 → h 明显变小
  let leakOk = false
  for (const a of list) {
    if (a.leak) continue
    const b = list.find((r) => r.leak && r.extKpa === a.extKpa && r.tubeMm === a.tubeMm && r.tiltDeg === a.tiltDeg)
    if (b && b.hMm < a.hMm - 1 && Math.abs(b.hMm - mercuryHeightMm(b.extPa - AIR_LEAK_PA)) < eps) { leakOk = true; break }
  }

  let hint = ''
  if (!thickOk) hint = '还缺「管径粗细」对比：同一气压、同一倾角，换 2 种以上管径（Ø8 / Ø16 / Ø24 mm）各读一次并记录'
  else if (!tiltOk) hint = '还缺「倾斜」对比：管径不变，用 2 个以上倾角（如 0° 与 30°）各读一次并记录'
  else if (!leakOk) hint = '还缺「混入空气」对比：打开「混入空气」再读一次并记录（与无空气时同气压、同管径、同倾角）'

  return {
    thickOk, tiltOk, leakOk,
    done: thickOk && tiltOk && leakOk,
    thickText: TORR_THICK_TEXT,
    tiltText: TORR_TILT_TEXT,
    leakText: TORR_LEAK_TEXT,
    summary: TORR_SUMMARY_TEXT,
    hint,
  }
}

/* ==================== 记录：B 海拔与气压 ==================== */
export function makeAltRecord(altM) {
  const info = altitudeInfo(altM)
  return { key: `${info.altM}`, ...info }
}
export function findAltRecord(records, altM) {
  const k = `${clampAltM(altM)}`
  return (records || []).find((r) => r.key === k) || null
}
export const ALT_TEXT = '海拔越高，大气压越低（空气越稀薄）；越高空气密度越小，气压下降得越慢'
export const ALT_SUMMARY_TEXT = '同一只气压计测不同海拔：p 随 h 增大而减小（ISA 标准大气模型）；近地面约每升高 12 m 降 1 mmHg。'

export function concludeAlt(records = []) {
  const u = [...new Map((Array.isArray(records) ? records : []).map((r) => [r.altM, r])).values()].sort((a, b) => a.altM - b.altM)
  let altOk = false
  if (u.length >= 3) {
    altOk = u.every((r, i) => i === 0 || r.pressurePa < u[i - 1].pressurePa - 1e-6)
  }
  let hint = ''
  if (u.length < 3) hint = `还缺数据：至少记录 3 个不同海拔（现 ${u.length}/3），如 0 m、3000 m、8848 m`
  else if (!altOk) hint = '记录的海拔与气压没有严格“越高越低”，请换不同海拔重新读数记录'
  return { altOk, done: altOk, altText: ALT_TEXT, summary: ALT_SUMMARY_TEXT, hint }
}

/* ==================== 记录：C 马德堡半球 ==================== */
export function magKey(rCm, pInKpa, extPa = STD_ATM_PA) {
  const m = magdeburg({ rCm, pInKpa, extPa })
  return `${m.rCm}|${m.pInKpa}`
}
export function makeMagRecord(rCm, pInKpa, extPa = STD_ATM_PA) {
  const m = magdeburg({ rCm, pInKpa, extPa })
  return { key: magKey(rCm, pInKpa, extPa), ...m }
}
export function findMagRecord(records, rCm, pInKpa, extPa = STD_ATM_PA) {
  const k = magKey(rCm, pInKpa, extPa)
  return (records || []).find((r) => r.key === k) || null
}

export const MAG_VAC_TEXT = '球内气压越小（越接近真空），压强差 Δp 越大，拉开所需拉力 F = Δp·S 越大'
export const MAG_SIZE_TEXT = '半球半径 R 越大，受力面积 S = πR² 越大，所需拉力越大：R ×2 → S ×4 → F ×4'
export const MAG_SUMMARY_TEXT = 'F = Δp·S = (p外 − p内)·πR²：两半球不是被“吸住”，而是被外面的大气压压在一起；大气压向各个方向都有。'

export function concludeMag(records = []) {
  const list = (Array.isArray(records) ? records : []).map((r) => ({ ...r, ...magdeburg(r) }))
  const eps = 1e-3

  // ① 抽气程度：同一 R、≥2 种球内气压 → p内 越小 F 越大，且 F ∝ Δp（F/Δp = S 恒定）
  let vacOk = false
  const byR = new Map()
  for (const r of list) {
    if (!byR.has(r.rCm)) byR.set(r.rCm, [])
    byR.get(r.rCm).push(r)
  }
  for (const arr of byR.values()) {
    const u = [...new Map(arr.map((r) => [r.pInKpa, r])).values()].sort((a, b) => a.pInKpa - b.pInKpa)
    if (u.length < 2) continue
    const fDec = u.every((r, i) => i === 0 || r.forceN < u[i - 1].forceN - 1e-6)
    const prop = u.every((r) => Math.abs(r.forceN - r.deltaPa * r.areaM2) < eps)
    if (fDec && prop) { vacOk = true; break }
  }

  // ② 半径：同一球内气压、≥2 种 R → F 随 R 严格增大，且 F ∝ R²
  let sizeOk = false
  const byPin = new Map()
  for (const r of list) {
    if (!byPin.has(r.pInKpa)) byPin.set(r.pInKpa, [])
    byPin.get(r.pInKpa).push(r)
  }
  for (const arr of byPin.values()) {
    const u = [...new Map(arr.map((r) => [r.rCm, r])).values()].sort((a, b) => a.rCm - b.rCm)
    if (u.length < 2) continue
    const fInc = u.every((r, i) => i === 0 || r.forceN > u[i - 1].forceN + 1e-6)
    const sq = u.every((r) => Math.abs(r.forceN / u[0].forceN - (r.rCm / u[0].rCm) ** 2) < 1e-4)
    if (fInc && sq) { sizeOk = true; break }
  }

  let hint = ''
  if (!vacOk) hint = '还缺「抽气程度」对比：半球半径不变，换 2 个以上球内气压（如 0 kPa 与 50 kPa）各记录一次'
  else if (!sizeOk) hint = '还缺「半球大小」对比：球内气压不变（如都抽到 0 kPa），换 2 种以上半径（R = 10 / 20 / 30 cm）各记录一次'

  return {
    vacOk, sizeOk,
    done: vacOk && sizeOk,
    vacText: MAG_VAC_TEXT,
    sizeText: MAG_SIZE_TEXT,
    summary: MAG_SUMMARY_TEXT,
    hint,
  }
}