import { describe, it, expect } from 'vitest'
import {
  WEIGHT_SET, WEIGHTS, BALANCE_MAX_G, RIDER_MAX_G, RIDER_DIV_G, CYL_MAX_ML, CYL_DIV_ML,
  LIQUID_POUR_DEFAULT_ML, LIQUID_POUR_MIN_ML, LIQUID_POUR_MAX_ML,
  STONE, BRINE, STONE_DEFAULT, BRINE_DEFAULT,
  roundToDiv, density, toKgM3, solidVolumeMl, solidDensity, isValidStartWater,
  liquidMassG, liquidDensity, relativeErrorPct, weightValue, weighSolution, balanceState,
  beamAngleRad, wetStoneMassG, wetStoneDensity, liquidRemainderTrueG,
  liquidRemainderReadingG, measuredLiquidDensity,
} from './densityModel'

describe('器材规格（实物口径）', () => {
  it('200 g 托盘天平：砝码 100/50/20/20/10/5 共 205 g，游码 0–5 g 分度 0.2 g', () => {
    expect(WEIGHT_SET).toEqual([100, 50, 20, 20, 10, 5])
    expect(WEIGHTS.reduce((a, w) => a + w.value, 0)).toBe(205)
    expect(BALANCE_MAX_G).toBe(200)
    expect(RIDER_MAX_G).toBe(5)
    expect(RIDER_DIV_G).toBe(0.2)
    expect(BALANCE_MAX_G + RIDER_MAX_G).toBe(205)
  })
  it('量筒 100 mL 分度 1 mL', () => {
    expect(CYL_MAX_ML).toBe(100)
    expect(CYL_DIV_ML).toBe(1)
  })
  it('样品取整：石块 52.0 g / 20.0 cm³，盐水烧杯 30 g + 盐水 60 g', () => {
    expect(STONE.massG).toBe(52)
    expect(STONE.volumeMl).toBe(20)
    expect(STONE.density).toBe(2.6)
    expect(BRINE.cupMassG + BRINE.liquidMassG).toBe(BRINE.totalMassG)
    expect(BRINE.totalMassG).toBe(90)
  })
  it('所有质量读数都是感量 0.2 g 的整数倍（可被天平读出）', () => {
    for (const m of [STONE.massG, STONE_DEFAULT.wetMass, BRINE.totalMassG, BRINE_DEFAULT.m2]) {
      expect(Math.abs(m / RIDER_DIV_G - Math.round(m / RIDER_DIV_G))).toBeLessThan(1e-9)
    }
  })
})

describe('roundToDiv 读数取整', () => {
  it('取到 0.2 g 的整数倍', () => {
    expect(roundToDiv(52.0)).toBe(52)
    expect(roundToDiv(46.0)).toBe(46)
    expect(roundToDiv(53.7)).toBe(53.8)
    expect(roundToDiv(53.6)).toBe(53.6)
    expect(roundToDiv(0.3)).toBe(0.4)
  })
  it('非法输入返回 null', () => {
    expect(roundToDiv(NaN)).toBeNull()
    expect(roundToDiv(1, 0)).toBeNull()
  })
})

describe('ρ = m / V', () => {
  it('基本换算', () => {
    expect(density(52, 20)).toBeCloseTo(2.6, 10)
    expect(density(44, 40)).toBeCloseTo(1.1, 10)
    expect(toKgM3(2.6)).toBe(2600)
    expect(toKgM3(1.1)).toBeCloseTo(1100, 6)
  })
  it('非法参数返回 null', () => {
    expect(density(0, 20)).toBeNull()
    expect(density(52, 0)).toBeNull()
    expect(density(-1, 20)).toBeNull()
    expect(toKgM3(0)).toBeNull()
  })
})

describe('固体：排水法', () => {
  it('V = V₂ − V₁；ρ = m / (V₂ − V₁)', () => {
    expect(solidVolumeMl(40, 60)).toBe(20)
    expect(solidDensity(52, 40, 60)).toBeCloseTo(2.6, 10)
    expect(STONE_DEFAULT.rho).toBeCloseTo(2.6, 10)
    expect(STONE_DEFAULT.volumeMl).toBe(20)
  })
  it('V₂ ≤ V₁（水面没上升）或超量程 → null', () => {
    expect(solidVolumeMl(60, 40)).toBeNull()
    expect(solidVolumeMl(60, 60)).toBeNull()
    expect(solidVolumeMl(90, 120)).toBeNull()
    expect(solidDensity(52, 60, 60)).toBeNull()
  })
  it('适量水：≥ 20 mL 能浸没石块，且加石块后 ≤ 100 mL', () => {
    expect(isValidStartWater(20)).toBe(true)
    expect(isValidStartWater(40)).toBe(true)
    expect(isValidStartWater(80)).toBe(true)
    expect(isValidStartWater(19)).toBe(false) // 浸不没
    expect(isValidStartWater(81)).toBe(false) // 加石块后 101 mL 超量程
  })
  it('先测体积后测质量（沾水 2.0 mL）：m 读 54.0 g → ρ = 2.70 g/cm³，偏大 3.8%', () => {
    expect(wetStoneMassG()).toBe(54)
    expect(wetStoneDensity()).toBeCloseTo(2.7, 10)
    expect(wetStoneDensity()).toBeGreaterThan(STONE.density)
    expect(STONE_DEFAULT.wetErrPct).toBeCloseTo((2.7 - 2.6) / 2.6 * 100, 6)
    expect(STONE_DEFAULT.wetErrPct).toBeCloseTo(3.846, 3)
  })
  it('相对误差：相等为 0，偏小同样计绝对值', () => {
    expect(relativeErrorPct(2.6, 2.6)).toBe(0)
    expect(relativeErrorPct(2.7, 2.6)).toBeCloseTo(3.846, 3)
    expect(relativeErrorPct(2.5, 2.6)).toBeCloseTo(3.846, 3)
    expect(relativeErrorPct(2.6, 0)).toBeNull()
  })
})

describe('液体：剩余法', () => {
  it('m液 = m₁ − m₂', () => {
    expect(liquidMassG(90, 46)).toBe(44)
    expect(liquidMassG(46, 90)).toBeNull()
    expect(liquidMassG(90, 90)).toBeNull()
  })
  it('ρ = (m₁ − m₂) / V：默认倒出 40 mL → m₂ = 46.0 g，ρ = 1.10 g/cm³', () => {
    expect(liquidDensity(90, 46, 40)).toBeCloseTo(1.1, 10)
    expect(liquidRemainderTrueG(BRINE, 40)).toBe(46)
    expect(liquidRemainderReadingG(BRINE, 40)).toBe(46)
    expect(measuredLiquidDensity(BRINE, 40)).toBeCloseTo(1.1, 10)
    expect(BRINE_DEFAULT).toMatchObject({ m1: 90, vMl: 40, m2: 46, massOutG: 44 })
    expect(BRINE_DEFAULT.rho).toBeCloseTo(1.1, 10)
  })
  it('倒出 30 mL：剩余 57.0 g → ρ = 1.10 g/cm³', () => {
    expect(liquidRemainderReadingG(BRINE, 30)).toBe(57)
    expect(measuredLiquidDensity(BRINE, 30)).toBeCloseTo(1.1, 10)
  })
  it('倒出 33 mL：真实剩余 53.7 g，天平只能读到 53.8 g → ρ ≈ 1.097 g/cm³（小于 1.10）', () => {
    expect(liquidRemainderTrueG(BRINE, 33)).toBeCloseTo(53.7, 6)
    expect(liquidRemainderReadingG(BRINE, 33)).toBe(53.8)
    const rho = measuredLiquidDensity(BRINE, 33)
    expect(rho).toBeCloseTo(36.2 / 33, 10)
    expect(rho).toBeLessThan(BRINE.density)
    expect(Math.abs(rho - 1.1)).toBeLessThan(0.005)
  })
  it('剩余读数永远在感量 0.2 g 上，且 10–50 mL 全范围内 ρ 与 1.10 相差 < 0.01 g/cm³（相对 < 1%）', () => {
    let worst = 0
    for (let v = LIQUID_POUR_MIN_ML; v <= LIQUID_POUR_MAX_ML; v += 1) {
      const m2 = liquidRemainderReadingG(BRINE, v)
      expect(m2).not.toBeNull()
      expect(Math.abs(m2 / RIDER_DIV_G - Math.round(m2 / RIDER_DIV_G))).toBeLessThan(1e-9)
      const rho = measuredLiquidDensity(BRINE, v)
      worst = Math.max(worst, Math.abs(rho - 1.1))
      expect(Math.abs(rho - 1.1)).toBeLessThan(0.01)
      expect(relativeErrorPct(rho, BRINE.density)).toBeLessThan(1)
    }
    // 最坏情况出现在小体积（11 mL）：0.1 g 的读数误差摊到 11 mL 上 ≈ 0.0091 g/cm³
    expect(worst).toBeCloseTo(0.00909, 4)
  })
  it('倒出量超过盐水量或为负 → null', () => {
    expect(liquidRemainderTrueG(BRINE, 0)).toBe(90) // 一点没倒
    expect(liquidRemainderTrueG(BRINE, 54)).toBeCloseTo(30.6, 6) // 还能剩一点盐水
    expect(liquidRemainderTrueG(BRINE, 55)).toBeNull() // 55 mL × 1.1 = 60.5 g > 60 g 盐水，倒不出
    expect(liquidRemainderTrueG(BRINE, -1)).toBeNull()
    expect(liquidDensity(90, 46, 0)).toBeNull()
  })
  it('默认倒出体积常量自洽', () => {
    expect(LIQUID_POUR_DEFAULT_ML).toBe(40)
    expect(LIQUID_POUR_MIN_ML).toBeLessThan(LIQUID_POUR_DEFAULT_ML)
    expect(LIQUID_POUR_MAX_ML).toBeLessThanOrEqual(BRINE.liquidMassG / BRINE.density)
  })
})

describe('托盘天平：砝码组合与平衡', () => {
  it('从大到小试加：52.0 g → 50 g + 游码 2.0 g', () => {
    const s = weighSolution(STONE.massG)
    expect(s.weights).toEqual([50])
    expect(s.rider).toBe(2)
    expect(s.total).toBe(52)
  })
  it('90.0 g → 50 + 20 + 20 = 90，游码 0', () => {
    const s = weighSolution(BRINE.totalMassG)
    expect(s.weights).toEqual([50, 20, 20])
    expect(s.rider).toBe(0)
    expect(s.total).toBe(90)
  })
  it('46.0 g → 20 + 20 + 5 + 游码 1.0 g', () => {
    const s = weighSolution(46)
    expect(s.weights).toEqual([20, 20, 5])
    expect(s.rider).toBe(1)
    expect(s.total).toBe(46)
  })
  it('小质量只用游码：0.6 g → 无砝码，游码 0.6 g；跳过放不下的 5 g（204.8 g 用全部砝码 + 游码 4.8 g）', () => {
    expect(weighSolution(0.6)).toMatchObject({ weights: [], rider: 0.6, total: 0.6 })
    const s = weighSolution(204.8)
    expect(s.weights.reduce((a, b) => a + b, 0)).toBe(205 - 5) // 100+50+20+20+10 = 200? 实为 200，见下
    expect(s.rider).toBeGreaterThanOrEqual(0)
    expect(s.rider).toBeLessThanOrEqual(RIDER_MAX_G)
    expect(s.total).toBeCloseTo(204.8, 6)
  })
  it('超量程 / 非法 → null', () => {
    expect(weighSolution(206)).toBeNull()
    expect(weighSolution(0)).toBeNull()
    expect(weighSolution(-5)).toBeNull()
    expect(weightValue('nope')).toBe(0)
    expect(weightValue('w20b')).toBe(20)
  })
  it('balanceState：52 g 石块 + 50 g 砝码 + 游码 2.0 g → 平衡，指针居中', () => {
    const b = balanceState({ leftG: 52, weightIds: ['w50'], rider: 2.0 })
    expect(b.rightG).toBe(52)
    expect(b.diff).toBe(0)
    expect(b.even).toBe(true)
    expect(b.side).toBe('even')
    expect(b.pointerLean).toBe(0)
  })
  it('左盘重（指针偏左）→ 需加砝码或调大游码；右盘重（指针偏右）→ 需减砝码', () => {
    const leftHeavy = balanceState({ leftG: 52, weightIds: ['w50'], rider: 0 })
    expect(leftHeavy.even).toBe(false)
    expect(leftHeavy.side).toBe('left')
    expect(leftHeavy.pointerLean).toBeLessThan(0)
    expect(leftHeavy.diff).toBe(2)

    const rightHeavy = balanceState({ leftG: 52, weightIds: ['w50', 'w5'], rider: 0 })
    expect(rightHeavy.side).toBe('right')
    expect(rightHeavy.pointerLean).toBeGreaterThan(0)
    expect(rightHeavy.diff).toBe(-3)
  })
  it('差 0 游码刻度内（|diff| ≤ 0.05 g）视为平衡', () => {
    expect(balanceState({ leftG: 52, weightIds: ['w50'], rider: 2.0 }).even).toBe(true)
    expect(balanceState({ leftG: 52, weightIds: ['w50'], rider: 1.8 }).even).toBe(false)
    expect(balanceState({ leftG: 0, weightIds: [], rider: 0 }).even).toBe(true)
  })
  it('beamAngleRad：指针偏右 → 正角（右端下沉），并限幅 ±0.11 rad', () => {
    expect(beamAngleRad(0)).toBe(0)
    expect(beamAngleRad(2)).toBeGreaterThan(0)
    expect(beamAngleRad(-2)).toBeLessThan(0)
    expect(beamAngleRad(999)).toBe(0.11)
    expect(beamAngleRad(-999)).toBe(-0.11)
    expect(beamAngleRad(NaN)).toBe(0)
  })
})