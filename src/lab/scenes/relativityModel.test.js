import { describe, it, expect } from 'vitest'
import {
  C,
  BETA_MIN,
  BETA_MAX,
  BETA_DEFAULT,
  BETA_PRESETS,
  MUON,
  clampBeta,
  gammaOf,
  fromSpeed,
  timeDilation,
  lengthContraction,
  gammaMinusOneApprox,
  restEnergy,
  totalEnergy,
  kineticEnergy,
  simultaneityFlash,
  lightClock,
  muonExperiment,
  gammaTable,
  energyTable,
  twinTrip,
  muonSurvivalAt,
} from './relativityModel'

describe('clampBeta / gammaOf', () => {
  it('β 越界/非法值被夹紧', () => {
    expect(clampBeta(-1)).toBe(BETA_MIN)
    expect(clampBeta(5)).toBe(BETA_MAX)
    expect(clampBeta(NaN)).toBe(BETA_DEFAULT)
    expect(clampBeta(undefined)).toBe(BETA_DEFAULT)
    expect(clampBeta(0.6)).toBe(0.6)
  })

  it('洛伦兹因子：常见教学档位', () => {
    expect(gammaOf(0)).toBe(1)
    expect(gammaOf(0.6)).toBeCloseTo(1.25, 12)
    expect(gammaOf(0.8)).toBeCloseTo(5 / 3, 12)
    expect(gammaOf(0.9)).toBeCloseTo(2.294157, 5)
    expect(gammaOf(0.99)).toBeCloseTo(7.088812, 5)
    expect(gammaOf(0.999)).toBeCloseTo(22.36627, 4)
  })

  it('γ 单调递增且 γ > 1（0<β≤0.999）', () => {
    let prev = 1
    for (let b = 0.05; b <= BETA_MAX + 1e-9; b += 0.05) {
      const g = gammaOf(b)
      expect(g).toBeGreaterThanOrEqual(prev)
      expect(g).toBeGreaterThan(1)
      prev = g
    }
  })

  it('低速极限：γ−1 ≈ β²/2', () => {
    expect(gammaOf(0.1) - 1).toBeCloseTo(gammaMinusOneApprox(0.1), 4)
    expect(gammaMinusOneApprox(0.1)).toBeCloseTo(0.005, 12)
    // 300 m/s：β = 1.0007×10⁻⁶ → γ−1 ≈ β²/2 ≈ 5.0069×10⁻¹³（宏观不可察觉）
    const r = fromSpeed(300)
    expect(r.beta).toBeCloseTo(1.0006923e-6, 12)
    expect((r.gamma - 1) / 5.0069e-13).toBeCloseTo(1, 3)
  })

  it('fromSpeed：v = 0.6c → β=0.6, γ=1.25；超过 c 被夹紧', () => {
    const r = fromSpeed(0.6 * C)
    expect(r.beta).toBeCloseTo(0.6, 12)
    expect(r.gamma).toBeCloseTo(1.25, 12)
    expect(fromSpeed(2 * C).beta).toBe(BETA_MAX)
  })

  it('预设档位升序，默认值在合理范围', () => {
    const s = [...BETA_PRESETS].sort((a, b) => a - b)
    expect(BETA_PRESETS).toEqual(s)
    expect(BETA_DEFAULT).toBe(0.6)
  })
})

describe('时间膨胀 Δt = γ·Δτ', () => {
  it('v = 0.6c：固有时 1 s → 地面 1.25 s', () => {
    const r = timeDilation(1, 0.6)
    expect(r.gamma).toBeCloseTo(1.25, 12)
    expect(r.dt).toBeCloseTo(1.25, 12)
  })
  it('v = 0.8c：固有时 3 s → 地面 5 s', () => {
    expect(timeDilation(3, 0.8).dt).toBeCloseTo(5, 12)
  })
  it('v = 0：Δt = Δτ', () => {
    expect(timeDilation(2.5, 0).dt).toBeCloseTo(2.5, 12)
  })
  it('v = 0.99c：Δt ≈ 7.0888 Δτ', () => {
    expect(timeDilation(1, 0.99).dt).toBeCloseTo(7.088812, 5)
  })
})

describe('长度收缩 L = L₀/γ', () => {
  it('v = 0.8c：固有长度 100 m → 60 m', () => {
    const r = lengthContraction(100, 0.8)
    expect(r.L).toBeCloseTo(60, 10)
  })
  it('v = 0.6c：10 m → 8 m；v = 0 不变', () => {
    expect(lengthContraction(10, 0.6).L).toBeCloseTo(8, 12)
    expect(lengthContraction(10, 0).L).toBeCloseTo(10, 12)
  })
  it('收缩后长度 × γ = 固有长度', () => {
    for (const b of [0.2, 0.5, 0.8, 0.95]) {
      const r = lengthContraction(42, b)
      expect(r.L * r.gamma).toBeCloseTo(42, 10)
    }
  })
  it('v = 0.99c：1 m → 0.1411 m', () => {
    expect(lengthContraction(1, 0.99).L).toBeCloseTo(1 / 7.088812, 5)
  })
})

describe('同时性的相对性（车厢中点闪光）', () => {
  it('β = 0：两门同时（Δt = 0），位置 ±L₀/2', () => {
    const r = simultaneityFlash(0, 100)
    expect(r.dt).toBeCloseTo(0, 15)
    expect(r.xRear).toBeCloseTo(-50, 9)
    expect(r.xFront).toBeCloseTo(50, 9)
  })
  it('β = 0.8，L₀ = 100 m：后门先收到，Δt = γβL₀/c', () => {
    const r = simultaneityFlash(0.8, 100)
    expect(r.gamma).toBeCloseTo(5 / 3, 12)
    expect(r.rearFirst).toBe(true)
    expect(r.tRear).toBeCloseTo((5 / 3) * 0.2 * (100 / (2 * C)), 15)
    expect(r.tFront).toBeCloseTo((5 / 3) * 1.8 * (100 / (2 * C)), 15)
    expect(r.dt).toBeCloseTo((r.gamma * 0.8 * 100) / C, 15)
    expect(r.dt).toBeGreaterThan(0)
  })
  it('地面系接光位置在光锥上：|x| = c·t', () => {
    const r = simultaneityFlash(0.8, 100)
    expect(Math.abs(r.xRear)).toBeCloseTo(C * r.tRear, 9)
    expect(r.xFront).toBeCloseTo(C * r.tFront, 9)
  })
  it('几何自检：x前 − x后 = L + v·Δt', () => {
    const r = simultaneityFlash(0.6, 80)
    expect(r.xFront - r.xRear).toBeCloseTo(r.L + 0.6 * C * r.dt, 9)
  })
  it('车厢系用时与相对论变换自洽：t = γ(t′ + vx′/c²)', () => {
    const r = simultaneityFlash(0.8, 100)
    const xp = 50
    expect(r.tFront).toBeCloseTo(r.gamma * (r.tau + (0.8 * xp) / C), 15)
    expect(r.tRear).toBeCloseTo(r.gamma * (r.tau - (0.8 * xp) / C), 15)
  })
})

describe('光钟', () => {
  it('h = 1.5 m, β = 0：周期 2h/c ≈ 10.007 ns', () => {
    const r = lightClock(1.5, 0)
    expect(r.tau0).toBeCloseTo(3 / C, 18)
    expect(r.dt).toBeCloseTo(3 / C, 18)
    expect(r.tau0 * 1e9).toBeCloseTo(10.0069, 1)
  })
  it('β = 0.8：Δt = γΔτ₀，半程斜线光程 = γh，半程水平位移 = γβh', () => {
    const r = lightClock(1.5, 0.8)
    expect(r.dt / r.tau0).toBeCloseTo(5 / 3, 12)
    expect(r.halfPath).toBeCloseTo((5 / 3) * 1.5, 12)
    expect(r.halfX).toBeCloseTo((5 / 3) * 0.8 * 1.5, 12)
    expect(r.halfPath / r.h).toBeCloseTo(r.gamma, 12)
  })
  it('斜线光程 × 2 = c·Δt（光速不变）', () => {
    for (const b of [0.3, 0.6, 0.9]) {
      const r = lightClock(2, b)
      expect(2 * r.halfPath).toBeCloseTo(C * r.dt, 9)
    }
  })
})

describe('μ 子实验', () => {
  const m = muonExperiment()
  it('默认参数与模型常量一致', () => {
    expect(MUON.beta).toBe(0.998)
    expect(MUON.tau0Us).toBe(2.2)
    expect(MUON.H0Km).toBe(10)
    expect(m.beta).toBe(0.998)
  })
  it('γ ≈ 15.82', () => {
    expect(m.gamma).toBeCloseTo(15.8193, 3)
  })
  it('地面系：寿命膨胀为 34.80 μs，飞行 10 km 用时 33.42 μs → 到达', () => {
    expect(m.labLifetimeUs).toBeCloseTo(34.8025, 2)
    expect(m.labTravelUs).toBeCloseTo(33.423, 2)
    expect(m.labTravelUs).toBeLessThan(m.labLifetimeUs)
  })
  it('μ 子系：大气层收缩为 0.632 km，用时 2.113 μs < 2.2 μs', () => {
    expect(m.shipThicknessKm).toBeCloseTo(0.6321, 3)
    expect(m.shipTravelUs).toBeCloseTo(2.1128, 3)
    expect(m.shipTravelUs).toBeLessThan(MUON.tau0Us)
  })
  it('地面系与 μ 子系算出的存活率一致（≈38.3%）', () => {
    expect(m.consistent).toBe(true)
    expect(m.probRel).toBeCloseTo(0.3828, 3)
    expect(m.shipTravelUs).toBeCloseTo(m.labTravelUs / m.gamma, 10)
  })
  it('若不考虑相对论，经典存活率几乎为 0（< 10⁻⁶）', () => {
    expect(m.probClassical).toBeLessThan(1e-6)
    expect(m.probClassical).toBeCloseTo(Math.exp(-m.labTravelUs / MUON.tau0Us), 12)
  })
  it('低速时经典与相对论趋同；μ 子存活率随高度单调下降', () => {
    const slow = muonExperiment(0.001)
    expect(slow.gamma).toBeCloseTo(1, 5)
    expect(slow.probRel).toBeCloseTo(slow.probClassical, 6)
    const p0 = muonSurvivalAt(0)
    const p5 = muonSurvivalAt(5)
    const p10 = muonSurvivalAt(10)
    expect(p0.rel).toBeCloseTo(1, 12)
    expect(p5.rel).toBeGreaterThan(p10.rel)
    expect(p10.rel).toBeCloseTo(m.probRel, 12)
    expect(p10.classical).toBeLessThan(1e-6)
  })
})

describe('质能关系', () => {
  it('E₀ = m₀c²：1 kg → 8.98755×10¹⁶ J', () => {
    expect(restEnergy(1) / 1e16).toBeCloseTo(8.987551787, 6)
    expect(restEnergy(0)).toBe(0)
  })
  it('v = 0：E = E₀，Eₖ = 0', () => {
    expect(totalEnergy(1, 0)).toBe(restEnergy(1))
    expect(kineticEnergy(1, 0)).toBe(0)
  })
  it('v = 0.6c：E = 1.25 m₀c²，Eₖ = 0.25 m₀c²', () => {
    const e0 = restEnergy(1)
    expect(totalEnergy(1, 0.6) / e0).toBeCloseTo(1.25, 12)
    expect(kineticEnergy(1, 0.6) / e0).toBeCloseTo(0.25, 12)
  })
  it('E = E₀ + Eₖ', () => {
    for (const b of [0.3, 0.8, 0.99]) {
      const diff = Math.abs(totalEnergy(2, b) - (restEnergy(2) + kineticEnergy(2, b)))
      expect(diff / restEnergy(2)).toBeLessThan(1e-12)
    }
  })
  it('v = 0.999c：1 kg 动能 ≈ 21.37 m₀c²', () => {
    expect(kineticEnergy(1, 0.999) / restEnergy(1)).toBeCloseTo(gammaOf(0.999) - 1, 10)
    expect(gammaOf(0.999) - 1).toBeCloseTo(21.366, 2)
  })
})

describe('表格与双生子', () => {
  it('gammaTable：13 行，β 升序，γ 升序', () => {
    const t = gammaTable()
    expect(t).toHaveLength(13)
    for (let i = 1; i < t.length; i++) {
      expect(t[i].beta).toBeGreaterThan(t[i - 1].beta)
      expect(t[i].gamma).toBeGreaterThan(t[i - 1].gamma)
    }
    expect(t[t.length - 1].beta).toBe(0.999)
  })
  it('energyTable：8 行，total = rest + kinetic', () => {
    const t = energyTable(1)
    expect(t).toHaveLength(8)
    for (const r of t) expect(Math.abs(r.total - (r.rest + r.kinetic)) / r.rest).toBeLessThan(1e-12)
  })
  it('双生子：4 光年单程、β=0.8 → 地球 10 年，飞船 6 年', () => {
    const r = twinTrip(4, 0.8)
    expect(r.tEarthYr).toBeCloseTo(10, 2)
    expect(r.tShipYr).toBeCloseTo(6, 2)
    expect(r.diffYr).toBeCloseTo(4, 2)
  })
})