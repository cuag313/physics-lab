import { describe, it, expect } from 'vitest'
import { CFG } from '../engine/electricLab.js'
import { JOULE, CV, HEAT_T, currentAt, runAt, riseRatio, iSquareRatio, measureRuns } from './jouleLawModel.js'

describe('jouleLawModel 回路口径（E = CFG.VS.V，r = CFG.VS.r，A/B = CFG.JOULE_SET_A/B）', () => {
  it('滑片最左端（Rr = 0）：I = E/(5 + 10 + 0 + r + R_A) ≈ 0.1985 A', () => {
    expect(CFG.JOULE_SET_A).toBe(5)
    expect(CFG.JOULE_SET_B).toBe(10)
    expect(currentAt(CFG, 0)).toBeCloseTo(3.0 / 15.11, 6)
    expect(currentAt(CFG, 0)).toBeCloseTo(0.19854, 5)
  })

  it('滑片最右端（Rr = RHEO_MAX = 10 Ω）：I ≈ 0.1195 A（保护位）', () => {
    expect(currentAt(CFG, 1)).toBeCloseTo(3.0 / 25.11, 6)
    expect(currentAt(CFG, 1)).toBeCloseTo(0.11947, 5)
  })

  it('滑片右移 → 接入阻值变大 → 电流变小（单调）', () => {
    let prev = Infinity
    for (let r = 0; r <= 1.0001; r += 0.1) {
      const I = currentAt(CFG, r)
      expect(I).toBeLessThan(prev)
      prev = I
    }
  })

  it('全程电流都落在电流表 0.6 A 量程内', () => {
    expect(currentAt(CFG, 0)).toBeLessThan(CFG.AMM_FS)
  })
})

describe('jouleLawModel 焦耳定律 Q = I²Rt 与转换法 ΔT = Q/CV', () => {
  const main = runAt(CFG, 0, HEAT_T)

  it('两瓶串联 ⇒ 同一电流、同一通电时间，只有 R 不同', () => {
    expect(main.I).toBeCloseTo(currentAt(CFG, 0), 9)
    expect(main.P1).toBeCloseTo(main.I * main.I * CFG.JOULE_SET_A, 9)
    expect(main.P2).toBeCloseTo(main.I * main.I * CFG.JOULE_SET_B, 9)
    expect(main.Q1).toBeCloseTo(main.P1 * HEAT_T, 9)
    expect(main.Q2).toBeCloseTo(main.P2 * HEAT_T, 9)
  })

  it('Q₂/Q₁ = R₂/R₁ = 2.00（同 I、同 t）', () => {
    expect(main.Q2 / main.Q1).toBeCloseTo(2, 6)
    expect(main.P2 / main.P1).toBeCloseTo(2, 6)
  })

  it('升温 ΔT = Q/CV，两瓶 ΔT 之比同样是 2.00', () => {
    expect(CV).toBeCloseTo(JOULE.C_SPEC * JOULE.MASS, 9)
    expect(CV).toBeCloseTo(21, 9)          // 10 g 煤油 × 2.1 J/(g·℃)
    expect(main.dT1).toBeCloseTo(main.Q1 / CV, 9)
    expect(main.dT2).toBeCloseTo(main.Q2 / CV, 9)
    expect(riseRatio(main)).toBeCloseTo(2, 6)
  })

  it('主测读数（300 s）：I ≈ 0.20 A、Q₁ ≈ 59.1 J→ΔT₁ ≈ 2.8 ℃、Q₂ ≈ 118.3 J→ΔT₂ ≈ 5.6 ℃', () => {
    expect(main.I.toFixed(2)).toBe('0.20')
    expect(main.Q1).toBeCloseTo(59.13, 1)
    expect(main.Q2).toBeCloseTo(118.26, 1)
    expect(main.T1).toBeCloseTo(22.82, 1)
    expect(main.T2).toBeCloseTo(25.63, 1)
  })

  it('热量随通电时间线性增长：t = 150 s 的热量正好是一半', () => {
    const half = runAt(CFG, 0, HEAT_T / 2)
    expect(half.Q1).toBeCloseTo(main.Q1 / 2, 9)
    expect(half.dT1).toBeCloseTo(main.dT1 / 2, 9)
  })

  it('煤油不会超过安全上限 60 ℃（300 s 内不触顶）', () => {
    expect(main.capped).toBe(false)
    expect(main.T1).toBeLessThan(JOULE.T_MAX)
    expect(main.T2).toBeLessThan(JOULE.T_MAX)
    const long = runAt(CFG, 0, 7200)
    expect(long.capped).toBe(true)
    expect(long.T2).toBeLessThanOrEqual(JOULE.T_MAX)
  })
})

describe('jouleLawModel 同 R 同 t、只改电流：Q ∝ I²', () => {
  const m = measureRuns(CFG)

  it('电流比 1.66 倍 → 热量比（瓶①）= 2.76 倍 ≈ (I₂/I₁)²', () => {
    expect(m.iRatio).toBeCloseTo(0.19854 / 0.11947, 3)
    expect(m.iSq).toBeCloseTo(m.iRatio * m.iRatio, 9)
    expect(m.iSq).toBeCloseTo(2.7616, 3)
    expect(m.high.Q1 / m.low.Q1).toBeCloseTo(m.iSq, 6)
  })

  it('同一个瓶①的升温：1.0 ℃ → 2.8 ℃（2.76 倍，不是 1.66 倍）', () => {
    expect(m.low.dT1.toFixed(1)).toBe('1.0')
    expect(m.high.dT1.toFixed(1)).toBe('2.8')
    expect(m.high.dT1 / m.low.dT1).toBeCloseTo(m.iSq, 6)
  })

  it('iSquareRatio 退化输入返回 null', () => {
    expect(iSquareRatio(0, 1)).toBeNull()
    expect(riseRatio({ dT1: 0, dT2: 0 })).toBeNull()
  })
})