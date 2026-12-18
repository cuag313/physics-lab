import { describe, it, expect } from 'vitest'
import {
  AIR_MIN, PUMP_SECONDS, INFLATE_SECONDS, SPEEDS, MEDIA,
  speedAtTemp, wavelength, bellLevel, bellLevelPct, bellDropDb,
  stepAir, isVacuumish, travelDist, forkAmpFree, forkAmpPressed,
} from './soundPropagationModel'

describe('soundPropagationModel 物理口径自检', () => {
  it('15℃ 空气中声速为 340 m/s，温度越低声速越小', () => {
    expect(speedAtTemp(15)).toBeCloseTo(340, 6)
    expect(speedAtTemp(0)).toBeCloseTo(331, 6)
    expect(speedAtTemp(25)).toBeGreaterThan(speedAtTemp(15))
  })

  it('声速表：一般规律 v铁 > v水 > v空气', () => {
    expect(SPEEDS.air).toBe(340)
    expect(SPEEDS.water).toBe(1500)
    expect(SPEEDS.iron).toBe(5200)
    const sorted = [...MEDIA].sort((a, b) => b.speed - a.speed).map(m => m.key)
    expect(sorted).toEqual(['iron', 'water', 'air'])
  })

  it('波长 λ = v / f：340 m/s、440 Hz → 约 0.77 m', () => {
    expect(wavelength(340, 440)).toBeCloseTo(0.7727, 3)
    expect(wavelength(340, 170)).toBeCloseTo(2, 6)
  })

  it('铃声强弱随空气占比单调变化，并限幅在 0~1', () => {
    expect(bellLevel(1)).toBe(1)
    expect(bellLevel(0.5)).toBeGreaterThan(bellLevel(0.1))
    expect(bellLevel(-3)).toBe(0)
    expect(bellLevel(9)).toBe(1)
    expect(bellLevelPct(AIR_MIN)).toBe(2)
    expect(bellDropDb(1)).toBe(0)
    expect(bellDropDb(AIR_MIN)).toBeLessThan(-10)
  })

  it('抽气：空气只减到 AIR_MIN（约 2%），永远抽不成绝对真空', () => {
    let air = 1
    let t = 0
    while (t < PUMP_SECONDS + 2) {
      air = stepAir(air, 0.05, 'pump')
      t += 0.05
    }
    expect(air).toBeCloseTo(AIR_MIN, 6)
    expect(air).toBeGreaterThan(0)
    expect(isVacuumish(air)).toBe(true)
    expect(isVacuumish(0.5)).toBe(false)
  })

  it('放气：空气从 AIR_MIN 回到 1，不会超过 1', () => {
    let air = AIR_MIN
    let t = 0
    while (t < INFLATE_SECONDS + 2) {
      air = stepAir(air, 0.05, 'inflate')
      t += 0.05
    }
    expect(air).toBe(1)
    expect(stepAir(0.6, 0.5, null)).toBe(0.6)
  })

  it('0.1 s 内传播距离：空气 34 m、水 150 m、铁 520 m', () => {
    expect(travelDist('air', 0.1)).toBeCloseTo(34, 6)
    expect(travelDist('water', 0.1)).toBeCloseTo(150, 6)
    expect(travelDist('iron', 0.1)).toBeCloseTo(520, 6)
    expect(travelDist('air', 0.1)).toBeLessThan(travelDist('water', 0.1))
  })

  it('音叉：敲击后振幅指数衰减；按住后衰减快得多（振动停止→发声停止）', () => {
    expect(forkAmpFree(0)).toBe(0)
    expect(forkAmpFree(0.5)).toBeGreaterThan(forkAmpFree(1.5))
    expect(forkAmpFree(8)).toBeLessThan(0.05)
    expect(forkAmpPressed(1, 0.5)).toBeLessThan(forkAmpFree(0.5))
    expect(forkAmpPressed(1, 3)).toBeLessThan(0.001)
    expect(forkAmpPressed(0.8, 0)).toBeCloseTo(0.8, 6)
  })
})