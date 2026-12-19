import { describe, it, expect } from 'vitest'
import {
  closestApproach, closestApproachFm, scatterAngle, impactParameter, dsigmaDomega,
  fractionBeyond, relativeRate, countRate, sin4Const, SIN4_CONST, poissonSample, sin4Check,
  ATOMIC_RADIUS_AU, GOLD_Z, ALPHA_Z, FOIL_NT, THETA_MIN, THETA_MAX,
} from './rutherfordModel'

/* 线性同余伪随机数，保证抽样类测试可重复 */
function lcg(seed = 12345) {
  let s = seed >>> 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
}

describe('rutherfordModel · 最近距离与散射角', () => {
  it('5 MeV α 打金核对心最近距离 D ≈ 45.5 fm', () => {
    const D = closestApproach(GOLD_Z, 5.0)
    expect(D * 1e14).toBeCloseTo(4.551, 2)
    expect(closestApproachFm(GOLD_Z, 5.0)).toBeCloseTo(45.51, 1)
  })

  it('D ∝ 1/E：能量越大越靠近核，能量减半 D 翻倍', () => {
    expect(closestApproach(GOLD_Z, 10)).toBeCloseTo(closestApproach(GOLD_Z, 5) / 2, 15)
    expect(closestApproach(GOLD_Z, 2.5)).toBeCloseTo(closestApproach(GOLD_Z, 5) * 2, 15)
  })

  it('散射角：b = 0 → 180°；b = D/2 → 90°；b = (D/2)cot(θ/2) → θ', () => {
    const D = closestApproach(GOLD_Z, 5)
    expect(scatterAngle(GOLD_Z, 5, 0)).toBe(180)
    expect(scatterAngle(GOLD_Z, 5, D / 2)).toBeCloseTo(90, 6)
    for (const th of [10, 30, 60, 120, 150]) {
      const b = impactParameter(GOLD_Z, 5, th)
      expect(scatterAngle(GOLD_Z, 5, b)).toBeCloseTo(th, 5)
    }
  })

  it('b → ∞ 时散射角 → 0；b 越大偏转越小（单调）', () => {
    const D = closestApproach(GOLD_Z, 5)
    expect(scatterAngle(GOLD_Z, 5, D * 1e6)).toBeLessThan(1e-3)
    let prev = 181
    for (const k of [0.1, 0.3, 1, 3, 10, 30]) {
      const a = scatterAngle(GOLD_Z, 5, D * k)
      expect(a).toBeLessThan(prev)
      prev = a
    }
  })

  it('原子半径比 5 MeV 的对心最近距离大约 3000 倍（核远小于原子）', () => {
    const ratio = ATOMIC_RADIUS_AU / closestApproach(GOLD_Z, 5)
    expect(ratio).toBeGreaterThan(2500)
    expect(ratio).toBeLessThan(4000)
  })
})

describe('rutherfordModel · 微分截面与 1/sin⁴(θ/2)', () => {
  it('dσ/dΩ = (D/4)²/sin⁴(θ/2)：90° 处 ≈ 5.18×10⁻²⁸ m²/sr', () => {
    const D = closestApproach(GOLD_Z, 5)
    const v90 = dsigmaDomega(GOLD_Z, 5, 90)
    expect(v90).toBeCloseTo((D / 4) ** 2 / 0.25, 30)
    expect(v90 * 1e28).toBeCloseTo(5.18, 1)
  })

  it('dσ/dΩ(30°) / dσ/dΩ(90°) = (sin45°/sin15°)⁴ ≈ 55.7', () => {
    const r = dsigmaDomega(GOLD_Z, 5, 30) / dsigmaDomega(GOLD_Z, 5, 90)
    expect(r).toBeCloseTo(Math.pow(Math.sin(Math.PI / 4) / Math.sin(Math.PI / 12), 4), 8)
    expect(r).toBeCloseTo(55.7, 0)
  })

  it('相对计数率 N(θ)/N(10°)：10°=1，30°≈0.01287，90°≈2.31×10⁻⁴', () => {
    expect(relativeRate(10)).toBeCloseTo(1, 12)
    expect(relativeRate(30)).toBeCloseTo(0.012859, 5)
    expect(relativeRate(90)).toBeCloseTo(2.3076e-4, 7)
    expect(relativeRate(90)).toBeLessThan(relativeRate(30))
  })

  it('计数率：10° 归一化 120000 次/分；90° ≈ 27.7；150° ≈ 7.95；量程内单调递减', () => {
    expect(countRate(10)).toBeCloseTo(120000, 6)
    expect(countRate(90)).toBeCloseTo(27.69, 1)
    expect(countRate(150)).toBeCloseTo(7.95, 1)
    let prev = Infinity
    for (let t = THETA_MIN; t <= THETA_MAX; t += 10) {
      const r = countRate(t)
      expect(r).toBeLessThan(prev)
      prev = r
    }
  })

  it('N(θ)·sin⁴(θ/2) 与 θ 无关（理论常数 ≈ 6.92）', () => {
    expect(SIN4_CONST).toBeCloseTo(6.924, 2)
    for (const th of [10, 20, 45, 90, 120, 150]) {
      const c = sin4Const(th, countRate(th))
      expect(c / SIN4_CONST).toBeCloseTo(1, 10)
    }
  })

  it('任意两角度的计数率之比等于 1/sin⁴ 之比', () => {
    for (const [a, b] of [[15, 60], [30, 120], [45, 135]]) {
      const lhs = countRate(a) / countRate(b)
      const rhs = Math.pow(Math.sin((b * Math.PI) / 360) / Math.sin((a * Math.PI) / 360), 4)
      expect(lhs).toBeCloseTo(rhs, 8)
    }
  })
})

describe('rutherfordModel · 偏转比例（箔厚 1 μm）', () => {
  it('面密度 n·t = 5.90×10²² m⁻²', () => {
    expect(FOIL_NT).toBeCloseTo(5.90e22, -18)
  })

  it('偏转 > 90° 的比例 ≈ 9.6×10⁻⁵（约万分之一量级，与课本“约 1/8000”同量级）', () => {
    const f = fractionBeyond(GOLD_Z, 5, 90)
    expect(f).toBeCloseTo(9.597e-5, 7)
    expect(1 / f).toBeGreaterThan(8000)
    expect(1 / f).toBeLessThan(15000)
  })

  it('偏转 > 10° 约 1.25%，> 30° 约 0.134%，> 135° 约 1.65×10⁻⁵：绝大多数穿过', () => {
    expect(fractionBeyond(GOLD_Z, 5, 10)).toBeCloseTo(0.012538, 5)
    expect(fractionBeyond(GOLD_Z, 5, 30)).toBeCloseTo(1.337e-3, 5)
    expect(fractionBeyond(GOLD_Z, 5, 135)).toBeCloseTo(1.647e-5, 7)
    expect(fractionBeyond(GOLD_Z, 5, 10)).toBeLessThan(0.05)
  })

  it('角度阈值越大，比例越小（单调）；厚度加倍比例加倍', () => {
    let prev = 1
    for (const th of [10, 30, 60, 90, 120, 150]) {
      const f = fractionBeyond(GOLD_Z, 5, th)
      expect(f).toBeLessThan(prev)
      prev = f
    }
    expect(fractionBeyond(GOLD_Z, 5, 90, 2)).toBeCloseTo(2 * fractionBeyond(GOLD_Z, 5, 90, 1), 12)
  })

  it('α 电荷数是 2、金核电荷数是 79（公式里已含 z·Z）', () => {
    expect(ALPHA_Z).toBe(2)
    expect(GOLD_Z).toBe(79)
  })
})

describe('rutherfordModel · 泊松抽样与 1/sin⁴ 检验', () => {
  it('小 λ 抽样均值 ≈ λ（λ=5，n=6000，误差 < 5%）', () => {
    const rng = lcg(7)
    let sum = 0
    const n = 6000
    for (let i = 0; i < n; i++) sum += poissonSample(5, rng)
    expect(Math.abs(sum / n - 5) / 5).toBeLessThan(0.05)
  })

  it('大 λ 抽样均值 ≈ λ（λ=400，n=3000，误差 < 3%），且恒为非负整数', () => {
    const rng = lcg(99)
    let sum = 0
    const n = 3000
    for (let i = 0; i < n; i++) {
      const v = poissonSample(400, rng)
      expect(Number.isInteger(v)).toBe(true)
      expect(v).toBeGreaterThanOrEqual(0)
      sum += v
    }
    expect(Math.abs(sum / n - 400) / 400).toBeLessThan(0.03)
  })

  it('λ ≤ 0 返回 0', () => {
    expect(poissonSample(0)).toBe(0)
    expect(poissonSample(-3)).toBe(0)
  })

  it('sin4Check：< 3 组或无计数返回 null；理论计数下相对偏差为 0', () => {
    expect(sin4Check([{ theta: 30, count: 100 }])).toBeNull()
    const recs = [10, 30, 60, 90, 135, 150].map(th => ({ theta: th, count: countRate(th) }))
    const ck = sin4Check(recs)
    expect(ck).not.toBeNull()
    expect(ck.n).toBe(6)
    expect(ck.mean).toBeCloseTo(SIN4_CONST, 6)
    expect(ck.maxDev).toBeLessThan(1e-9)
  })
})