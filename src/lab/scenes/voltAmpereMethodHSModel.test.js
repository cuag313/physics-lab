import { describe, it, expect } from 'vitest'
import {
  E, R_IN, RA, RV, RX_LIST, RX_DEMO, RR_DEMO, CRIT_RX,
  outerReading, innerReading, read, errPctOf, chooseMethod, trial,
} from './voltAmpereMethodHSModel.js'

describe('voltAmpereMethodHSModel — 口径常量', () => {
  it('电源与滑变走引擎 CFG：E = 3.0 V、r = 0.1 Ω', () => {
    expect(E).toBeCloseTo(3.0, 12)
    expect(R_IN).toBeCloseTo(0.1, 12)
  })

  it('电表取真实教学表口径 R_A = 0.5 Ω、R_V = 3000 Ω', () => {
    expect(RA).toBe(0.5)
    expect(RV).toBe(3000)
  })

  it('临界电阻 Rx* = (R_A + √(R_A²+4R_A R_V))/2 ≈ 39.0 Ω', () => {
    expect(CRIT_RX).toBeCloseTo(38.98, 2)
  })
})

describe('外接法：I 偏大 → R测 偏小', () => {
  const o = outerReading(RX_DEMO, RR_DEMO)

  it('Rx = 100 Ω、R₁ = 1.0 Ω → I = 30.50 mA、U = 2.951 V', () => {
    expect(o.I * 1000).toBeCloseTo(30.496, 3)
    expect(o.U).toBeCloseTo(2.9512, 4)
  })

  it('R测 = Rx∥R_V = 96.774 Ω < 100 Ω，误差 −3.23%', () => {
    expect(o.Rmeas).toBeCloseTo(96.774, 3)
    expect(o.Rmeas).toBeLessThan(RX_DEMO)
    expect(o.errPct).toBeCloseTo(-3.2258, 4)
  })

  it('相对误差公式 ε = −Rx/(Rx+R_V)：Rx 越大偏小越多', () => {
    RX_LIST.forEach((Rx) => {
      expect(errPctOf('outer', Rx)).toBeCloseTo((-Rx / (Rx + RV)) * 100, 10)
    })
    const list = RX_LIST.map((Rx) => Math.abs(errPctOf('outer', Rx)))
    for (let i = 1; i < list.length; i++) expect(list[i]).toBeGreaterThan(list[i - 1])
  })
})

describe('内接法：U 偏大 → R测 偏大', () => {
  const i = innerReading(RX_DEMO, RR_DEMO)

  it('Rx = 100 Ω、R₁ = 1.0 Ω → I = 29.53 mA、U = 2.968 V', () => {
    expect(i.I * 1000).toBeCloseTo(29.5276, 3)
    expect(i.U).toBeCloseTo(2.9675, 4)
  })

  it('R测 = Rx + R_A = 100.5 Ω > 100 Ω，误差 +0.50%', () => {
    expect(i.Rmeas).toBeCloseTo(100.5, 10)
    expect(i.Rmeas).toBeGreaterThan(RX_DEMO)
    expect(i.errPct).toBeCloseTo(0.5, 10)
  })

  it('相对误差公式 ε = +R_A/Rx：Rx 越大偏大越小', () => {
    RX_LIST.forEach((Rx) => {
      expect(errPctOf('inner', Rx)).toBeCloseTo((RA / Rx) * 100, 10)
    })
    const list = RX_LIST.map((Rx) => errPctOf('inner', Rx))
    for (let i2 = 1; i2 < list.length; i2++) expect(list[i2]).toBeLessThan(list[i2 - 1])
  })

  it('read() 按接法分派，两种接法读数不相等', () => {
    expect(read('outer').Rmeas).toBeCloseTo(outerReading().Rmeas, 12)
    expect(read('inner').Rmeas).toBeCloseTo(innerReading().Rmeas, 12)
    expect(read('outer').Rmeas).not.toBeCloseTo(read('inner').Rmeas, 2)
  })
})

describe('接法判据：小电阻外接、大电阻内接、临界两者皆可', () => {
  it('5 / 20 Ω → 外接；50 / 100 / 200 Ω → 内接', () => {
    expect(chooseMethod(5)).toBe('outer')
    expect(chooseMethod(20)).toBe('outer')
    expect(chooseMethod(50)).toBe('inner')
    expect(chooseMethod(100)).toBe('inner')
    expect(chooseMethod(200)).toBe('inner')
  })

  it('临界点 39 Ω 附近两种接法误差几乎相等（±5% 内判 cross）', () => {
    expect(chooseMethod(CRIT_RX)).toBe('cross')
    const eo = Math.abs(errPctOf('outer', CRIT_RX))
    const ei = Math.abs(errPctOf('inner', CRIT_RX))
    expect(eo).toBeCloseTo(1.283, 2)
    expect(ei).toBeCloseTo(1.283, 2)
    expect(Math.abs(eo - ei)).toBeLessThan(0.01)
  })

  it('每个档位都选误差更小的那种接法', () => {
    RX_LIST.forEach((Rx) => {
      const pick = chooseMethod(Rx)
      if (pick === 'cross') return
      expect(Math.abs(errPctOf(pick, Rx))).toBeLessThanOrEqual(
        Math.min(Math.abs(errPctOf('outer', Rx)), Math.abs(errPctOf('inner', Rx)))
      )
    })
  })
})

describe('试触法：哪只表读数变化大，就避开它的影响', () => {
  it('Rx = 100 Ω：ΔI/I = 3.18% ≫ ΔU/U = 0.55% → 用内接', () => {
    const r = trial(100, 1.0)
    expect(r.dI * 100).toBeCloseTo(3.175, 2)
    expect(r.dU * 100).toBeCloseTo(0.550, 2)
    expect(r.pick).toBe('inner')
  })

  it('Rx = 5 Ω：ΔU/U 远大于 ΔI/I → 用外接', () => {
    const r = trial(5, 1.0)
    expect(r.dU * 100).toBeGreaterThan(9)
    expect(r.dI * 100).toBeLessThan(0.2)
    expect(r.pick).toBe('outer')
  })

  it('试触法结论与误差判据一致（逐档核对）', () => {
    RX_LIST.forEach((Rx) => {
      const r = trial(Rx, 1.0)
      const pick = chooseMethod(Rx)
      if (pick === 'cross') return
      expect(r.pick).toBe(pick)
    })
  })
})