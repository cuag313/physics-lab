/**
 * densityModel.js — 「测量物质密度」物理模型（Tab1 实验演示 / Tab2 自己动手 共用）
 *
 * 口径（人教版八年级上册 第六章 第 3 节）：
 *   ρ = m / V；1 mL = 1 cm³；1 g/cm³ = 1000 kg/m³。
 *   托盘天平（200 g，感量 0.2 g）：砝码 100 / 50 / 20 / 20 / 10 / 5 g（共 205 g），游码标尺 0–5 g（分度 0.2 g）。
 *   量筒 100 mL，分度 1 mL；读数平视凹液面最低处。
 *   石块（不吸水、不溶于水）：m = 52.0 g，V = 20.0 cm³ → ρ = 2.60 g/cm³。
 *   盐水：烧杯 30.0 g + 盐水 60.0 g，m₁ = 90.0 g；剩余法倒出 40 mL → 剩余 m₂ = 46.0 g → ρ = 1.10 g/cm³。
 */

export const WEIGHT_SET = [100, 50, 20, 20, 10, 5]
export const BALANCE_MAX_G = 200
export const RIDER_MAX_G = 5
export const RIDER_DIV_G = 0.2
export const BALANCE_EPS_G = 0.05
export const CYL_MAX_ML = 100
export const CYL_DIV_ML = 1
export const CYL_MIN_WATER_ML = 20 // 能浸没石块的最小水量（石块高约 3 cm）
export const CYL_MAX_START_ML = 80 // 加石块后不超过 100 mL 量程
export const LIQUID_POUR_MIN_ML = 10
export const LIQUID_POUR_MAX_ML = 50 // 盐水共 60.0 g / 1.10 g·cm⁻³ ≈ 54.5 mL，留余量取 50
export const LIQUID_POUR_DEFAULT_ML = 40

/** 待测样品（教学取整，与密度表一致） */
export const STONE = {
  key: 'stone',
  name: '石块',
  massG: 52.0,
  volumeMl: 20.0,
  density: 2.6, // g/cm³（密度表约 2.6 g/cm³）
  waterAdhereMl: 2.0, // 先测体积后测质量时表面沾水（示意 2.0 mL 水）
}
export const BRINE = {
  key: 'brine',
  name: '盐水',
  density: 1.1, // g/cm³
  cupMassG: 30.0,
  liquidMassG: 60.0,
  totalMassG: 90.0,
}

/** 四舍五入到分度值 div 的整数倍（消除 0.30000000000000004 之类的浮点尾数） */
export function roundToDiv(value, div = RIDER_DIV_G) {
  if (!Number.isFinite(value) || !(div > 0)) return null
  // 先消掉 0.3 / 0.2 = 1.4999999999999998 这类浮点尾数，再四舍五入（53.7 → 53.8）
  const n = Math.round(Number((value / div).toFixed(6)))
  return Number((n * div).toFixed(4))
}

/** ρ = m / V（g/cm³）；任一参数非正返回 null */
export function density(mG, vMl) {
  if (!(mG > 0) || !(vMl > 0)) return null
  return mG / vMl
}

/** g/cm³ → kg/m³ */
export function toKgM3(rhoGcm3) {
  if (!(rhoGcm3 > 0)) return null
  return rhoGcm3 * 1000
}

/** 固体体积（排水法）：V = V₂ − V₁（mL = cm³）；越界返回 null */
export function solidVolumeMl(v1Ml, v2Ml) {
  if (!(v1Ml >= 0) || !(v2Ml >= 0)) return null
  if (v1Ml > CYL_MAX_ML || v2Ml > CYL_MAX_ML) return null
  const v = v2Ml - v1Ml
  if (!(v > 0)) return null
  return Number(v.toFixed(4))
}

/** 固体密度（排水法）：ρ = m / (V₂ − V₁) */
export function solidDensity(mG, v1Ml, v2Ml) {
  const v = solidVolumeMl(v1Ml, v2Ml)
  if (v == null) return null
  return density(mG, v)
}

/** 倒入量筒的适量水是否合规：能浸没石块（≥ 20 mL）且加石块后不超量程（≤ 80 mL） */
export function isValidStartWater(v1Ml, stoneVolumeMl = STONE.volumeMl) {
  if (!Number.isFinite(v1Ml)) return false
  return v1Ml >= CYL_MIN_WATER_ML && v1Ml + stoneVolumeMl <= CYL_MAX_ML && v1Ml <= CYL_MAX_START_ML
}

/** 液体质量（剩余法）：m液 = m₁ − m₂ */
export function liquidMassG(m1G, m2G) {
  if (!(m1G > 0) || !(m2G >= 0)) return null
  const dm = m1G - m2G
  if (!(dm > 0)) return null
  return Number(dm.toFixed(4))
}

/** 液体密度（剩余法）：ρ = (m₁ − m₂) / V */
export function liquidDensity(m1G, m2G, vMl) {
  const dm = liquidMassG(m1G, m2G)
  if (dm == null || !(vMl > 0)) return null
  return dm / vMl
}

/** 相对误差（%）：|测得 − 参考| / 参考 × 100 */
export function relativeErrorPct(measured, reference) {
  if (!(reference > 0) || !Number.isFinite(measured) || measured <= 0) return null
  return (Math.abs(measured - reference) / reference) * 100
}

/* ------------------------------------------------------------------ */
/* 托盘天平：砝码组合、平衡判定                                          */
/* ------------------------------------------------------------------ */

/** 砝码盒（带唯一 id；20 g 两只，其余各一只，共 205 g，与实物一致） */
export const WEIGHTS = [
  { id: 'w100', value: 100 },
  { id: 'w50', value: 50 },
  { id: 'w20a', value: 20 },
  { id: 'w20b', value: 20 },
  { id: 'w10', value: 10 },
  { id: 'w5', value: 5 },
]

export function weightValue(id) {
  const w = WEIGHTS.find((x) => x.id === id)
  return w ? w.value : 0
}

/**
 * 「从大到小试加」求一组砝码 + 游码读数，使读数最接近 targetG（感量 0.2 g）。
 * 返回 { weightIds, weights, rider, total }；targetG 超过天平量程 + 游码 → null。
 */
export function weighSolution(targetG) {
  if (!(targetG > 0) || targetG > BALANCE_MAX_G + RIDER_MAX_G + 1e-9) return null
  const weightIds = []
  let rem = targetG
  for (const w of WEIGHTS) {
    if (rem >= w.value - 1e-9) {
      weightIds.push(w.id)
      rem -= w.value
    }
  }
  const rider = Math.max(0, Math.min(RIDER_MAX_G, roundToDiv(rem)))
  const weights = weightIds.map(weightValue)
  const total = weights.reduce((a, b) => a + b, 0) + rider
  return { weightIds, weights, rider, total: Number(total.toFixed(4)) }
}

/**
 * 天平状态：leftG 左盘总质量，rightG = 砝码总质量 + 游码示数。
 * diff = leftG − rightG；pointerLean = rightG − leftG（>0 指针偏右，说明右盘重）。
 * side: 'even' 平衡 | 'left' 左盘重（指针偏左）| 'right' 右盘重（指针偏右）。
 */
export function balanceState({ leftG = 0, weightIds = [], rider = 0 }) {
  const wSum = weightIds.reduce((a, id) => a + weightValue(id), 0)
  const rightG = Number((wSum + rider).toFixed(4))
  const left = Number(leftG.toFixed(4))
  const diff = Number((left - rightG).toFixed(4))
  const even = Math.abs(diff) <= BALANCE_EPS_G
  return {
    leftG: left,
    rightG,
    wSum,
    diff,
    even,
    pointerLean: Number((-diff).toFixed(4)),
    side: even ? 'even' : diff > 0 ? 'left' : 'right',
  }
}

/** 横梁倾斜角（rad）：右盘重 → 右端下沉（顺时针为正，画布坐标 y 向下） */
export function beamAngleRad(pointerLean, maxRad = 0.11) {
  if (!Number.isFinite(pointerLean)) return 0
  const k = 0.018
  return Math.max(-maxRad, Math.min(maxRad, pointerLean * k))
}

/* ------------------------------------------------------------------ */
/* 固体：先测质量、后测体积（正确顺序）与「先体积后质量」沾水误差          */
/* ------------------------------------------------------------------ */

/**
 * 先测体积后测质量：石块表面沾水（ρ水 = 1.0 g/cm³），天平读数偏大。
 * @returns {number} 沾水后测得的质量读数（g）
 */
export function wetStoneMassG(stone = STONE, waterAdhereMl = stone.waterAdhereMl) {
  return Number((stone.massG + 1.0 * waterAdhereMl).toFixed(4))
}

/** 先测体积后测质量得到的密度（偏大） */
export function wetStoneDensity(stone = STONE, waterAdhereMl = stone.waterAdhereMl) {
  return density(wetStoneMassG(stone, waterAdhereMl), stone.volumeMl)
}

/* ------------------------------------------------------------------ */
/* 液体：剩余法（先总质量 m₁ → 倒一部分进量筒读 V → 剩余质量 m₂）           */
/* ------------------------------------------------------------------ */

/** 倒出 pourMl 盐水后，烧杯 + 剩余盐水的真实质量（g，未取整） */
export function liquidRemainderTrueG(brine = BRINE, pourMl = LIQUID_POUR_DEFAULT_ML) {
  if (!(pourMl >= 0)) return null
  const t = brine.totalMassG - brine.density * pourMl
  if (t < brine.cupMassG - 1e-9) return null // 不能倒出超过盐水量
  return Number(t.toFixed(4))
}

/** 天平只能读到感量 0.2 g：剩余质量的天平读数 */
export function liquidRemainderReadingG(brine = BRINE, pourMl = LIQUID_POUR_DEFAULT_ML) {
  const t = liquidRemainderTrueG(brine, pourMl)
  if (t == null) return null
  return roundToDiv(t)
}

/** 剩余法测得密度：ρ = (m₁ − m₂) / V（m₂ 为天平读数，已按 0.2 g 量化） */
export function measuredLiquidDensity(brine = BRINE, pourMl = LIQUID_POUR_DEFAULT_ML) {
  const m2 = liquidRemainderReadingG(brine, pourMl)
  if (m2 == null) return null
  return liquidDensity(brine.totalMassG, m2, pourMl)
}

/** 给界面用的「盐水剩余法」默认结果 */
export const BRINE_DEFAULT = (() => {
  const m2 = liquidRemainderReadingG(BRINE, LIQUID_POUR_DEFAULT_ML)
  return {
    m1: BRINE.totalMassG,
    vMl: LIQUID_POUR_DEFAULT_ML,
    m2,
    massOutG: liquidMassG(BRINE.totalMassG, m2),
    rho: measuredLiquidDensity(BRINE, LIQUID_POUR_DEFAULT_ML),
  }
})()

/** 石块正确顺序默认结果 */
export const STONE_DEFAULT = (() => {
  const rho = solidDensity(STONE.massG, 40, 60)
  const wetRho = wetStoneDensity(STONE)
  return {
    m: STONE.massG,
    v1: 40,
    v2: 60,
    volumeMl: 20,
    rho,
    wetMass: wetStoneMassG(STONE),
    wetRho,
    wetErrPct: relativeErrorPct(wetRho, STONE.density),
  }
})()