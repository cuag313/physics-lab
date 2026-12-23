import { describe, it, expect } from 'vitest'
import { CFG } from '../engine/electricLab.js'
import { MU0_2PI, B_EARTH_H, NEEDLE_R, wireB, needleAngleDeg, osterPoints } from './elecModel.js'

describe('elecModel · 通电直导线磁场与磁针偏角', () => {
  it('B = μ0 I /(2π r)：r = 9 mm、I = 1 A → 22.2 μT', () => {
    expect(wireB(1)).toBeCloseTo(MU0_2PI / NEEDLE_R, 12)
    expect(wireB(1) * 1e6).toBeCloseTo(22.2222, 3)
  })

  it('I = 0 → B = 0、磁针指回南北（θ = 0°）', () => {
    expect(wireB(0)).toBe(0)
    expect(needleAngleDeg(0)).toBe(0)
  })

  it('θ = arctan(B/B地)：B = B地 时 θ 正好 45°', () => {
    const I = (B_EARTH_H * NEEDLE_R) / MU0_2PI   // 令 B = B地
    expect(needleAngleDeg(I)).toBeCloseTo(45, 6)
  })

  it('θ 与电流方向无关（只看大小）：|I| 相同 → θ 相同', () => {
    expect(needleAngleDeg(-1.5)).toBeCloseTo(needleAngleDeg(1.5), 12)
  })

  it('tanθ ∝ I（同一点）：tanθ / I 是常量', () => {
    const k = (I) => Math.tan((needleAngleDeg(I) * Math.PI) / 180) / I
    expect(k(0.3)).toBeCloseTo(k(2.6), 10)
    expect(k(0.3)).toBeCloseTo(MU0_2PI / NEEDLE_R / B_EARTH_H, 10)
  })

  it('os terPoints 由 CFG 派生：小 0.296 A / 中 0.958 A / 大 2.655 A（3 A 档内）', () => {
    const p = osterPoints(CFG)
    expect(p.fixed).toBeCloseTo(CFG.OSTER_WIRE_R + CFG.AMM_R + CFG.VS.r, 12)
    expect(p.small.I).toBeCloseTo(0.29615, 5)
    expect(p.mid.I).toBeCloseTo(0.95847, 5)
    expect(p.big.I).toBeCloseTo(2.65487, 5)
    // 量程：最大电流必须落在电流表 3 A 档内（课本 0.6 A 档不够用）
    expect(p.big.I).toBeLessThan(3)
    expect(p.big.I).toBeGreaterThan(2)
  })

  it('三个工作点的偏角：小 12.4° / 中 35.4° / 大 63.0°，且随电流单调增大', () => {
    const p = osterPoints(CFG)
    expect(p.small.theta).toBeCloseTo(12.37, 1)
    expect(p.mid.theta).toBeCloseTo(35.37, 1)
    expect(p.big.theta).toBeCloseTo(63.05, 1)
    expect(p.small.theta).toBeLessThan(p.mid.theta)
    expect(p.mid.theta).toBeLessThan(p.big.theta)
  })

  it('「偏角不与电流成正比」：电流约 9 倍，偏角只有约 5 倍', () => {
    const p = osterPoints(CFG)
    const iRatio = p.big.I / p.small.I
    const tRatio = p.big.theta / p.small.theta
    expect(iRatio).toBeCloseTo(8.965, 2)
    expect(tRatio).toBeCloseTo(5.1, 1)
    expect(tRatio).toBeLessThan(iRatio)
  })

  it('滑变接入越小电流越大；rMin = 1 Ω 是 3 A 量程的安全下限', () => {
    const p = osterPoints(CFG)
    expect(p.big.I).toBeGreaterThan(p.small.I)
    const zero = CFG.VS.V / (0 + p.fixed)   // 滑片真到 0 Ω 会怎样
    expect(zero).toBeGreaterThan(3)         // 23 A：远超量程 ⇒ 必须留 1 Ω
  })
})