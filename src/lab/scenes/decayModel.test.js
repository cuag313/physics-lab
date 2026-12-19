import { describe, it, expect } from 'vitest'
import {
  LN2, N0_DEFAULT, N0_OPTIONS, T_HALF_DEFAULT, T_HALF_MAX, T_HALF_MIN, DEMO_SEED,
  ABSORBER_ORDER, ABSORBERS, RAY_ORDER, RAY_TYPES,
  decayConstant, remainingExpected, decayedExpected, survivalProb,
  mulberry32, sampleDecayTimes, sampleUniforms, countRemaining, countInWindow,
  estimateHalfLife, fitHalfLifeFromCurve, theoryCurve, transmission, absorberVerdict, transmittedCount,
} from './decayModel'

describe('衰变基本公式 N = N₀(1/2)^(t/T)', () => {
  it('默认参数与界面一致', () => {
    expect(N0_DEFAULT).toBe(200)
    expect(N0_OPTIONS).toEqual([100, 200, 400])
    expect(T_HALF_DEFAULT).toBe(10)
    expect(T_HALF_MIN).toBe(5)
    expect(T_HALF_MAX).toBe(20)
  })

  it('典型值：N₀=200, T½=10 s → t=T 剩 100，2T 剩 50，3T 剩 25', () => {
    expect(remainingExpected(200, 0, 10)).toBe(200)
    expect(remainingExpected(200, 10, 10)).toBeCloseTo(100, 9)
    expect(remainingExpected(200, 20, 10)).toBeCloseTo(50, 9)
    expect(remainingExpected(200, 30, 10)).toBeCloseTo(25, 9)
  })

  it('已衰变数 = N₀ − N(t)；t=0 为 0', () => {
    expect(decayedExpected(200, 0, 10)).toBe(0)
    expect(decayedExpected(200, 10, 10)).toBeCloseTo(100, 9)
    expect(decayedExpected(100, 5, 5)).toBeCloseTo(50, 9)
  })

  it('衰变常量 λ = ln2/T½', () => {
    expect(decayConstant(10)).toBeCloseTo(LN2 / 10, 12)
    expect(decayConstant(0)).toBeNaN()
    expect(decayConstant(-3)).toBeNaN()
  })

  it('边界与越界保护', () => {
    expect(remainingExpected(200, -5, 10)).toBe(200) // t<0 视作未开始
    expect(remainingExpected(200, 10, 0)).toBeNaN()
    expect(remainingExpected(0, 10, 10)).toBe(0)
    expect(Number.isNaN(decayedExpected(200, 1, -1))).toBe(true)
  })

  it('时间越久剩余越少，且任意等长时间段内剩余比例相同（无记忆性）', () => {
    let prev = Infinity
    for (let t = 0; t <= 30; t += 2.5) {
      const v = remainingExpected(200, t, 10)
      expect(v).toBeLessThanOrEqual(prev)
      prev = v
    }
    // 无记忆性：从 t=7 起再过 T½ 剩余的份额，等于从 0 起过一个 T½ 剩余的份额
    const r1 = remainingExpected(200, 10, 10) / 200
    const r2 = remainingExpected(200, 17, 10) / remainingExpected(200, 7, 10)
    expect(r2).toBeCloseTo(r1, 12)
  })

  it('存活概率：dt=T 时恰为 1/2；dt=0 为 1', () => {
    expect(survivalProb(10, 10)).toBeCloseTo(0.5, 12)
    expect(survivalProb(10, 20)).toBeCloseTo(0.25, 12)
    expect(survivalProb(10, 0)).toBe(1)
    expect(survivalProb(0, 1)).toBeNaN()
  })

  it('理论曲线：首点 N₀、点数正确、单调不增', () => {
    const c = theoryCurve(200, 10, 30, 30)
    expect(c.length).toBe(31)
    expect(c[0]).toEqual({ t: 0, N: 200 })
    expect(c[30].N).toBeCloseTo(25, 9)
    for (let i = 1; i < c.length; i++) expect(c[i].N).toBeLessThanOrEqual(c[i - 1].N)
    expect(theoryCurve(200, 0, 30)).toEqual([])
    expect(theoryCurve(200, 10, 0)).toEqual([])
  })
})

describe('随机抽样：单个核随机、大量核服从统计规律', () => {
  it('mulberry32 同种子可复现、值域 [0,1)', () => {
    const a = mulberry32(42)
    const b = mulberry32(42)
    for (let i = 0; i < 20; i++) {
      const v = a()
      expect(v).toBe(b())
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(1)
    }
  })

  it('sampleDecayTimes：长度 N₀、升序、非负', () => {
    const rng = mulberry32(7)
    const times = sampleDecayTimes(200, 10, rng)
    expect(times.length).toBe(200)
    for (let i = 0; i < times.length; i++) {
      expect(times[i]).toBeGreaterThan(0)
      if (i) expect(times[i]).toBeGreaterThanOrEqual(times[i - 1])
    }
    expect(sampleDecayTimes(200, 0, rng)).toEqual([])
    expect(sampleDecayTimes(0, 10, rng)).toEqual([])
  })

  it('统计分布：大样本下 t=T 时剩约 50%、t=2T 时约 25%（±2%）', () => {
    const rng = mulberry32(DEMO_SEED)
    const times = sampleDecayTimes(20000, 10, rng)
    const r1 = countRemaining(times, 10) / 20000
    const r2 = countRemaining(times, 20) / 20000
    expect(Math.abs(r1 - 0.5)).toBeLessThan(0.02)
    expect(Math.abs(r2 - 0.25)).toBeLessThan(0.02)
  })

  it('样本平均寿命 τ̄ ≈ T½/ln2', () => {
    const rng = mulberry32(99)
    const times = sampleDecayTimes(20000, 10, rng)
    const mean = times.reduce((a, b) => a + b, 0) / times.length
    expect(mean).toBeGreaterThan(14.43 * 0.97)
    expect(mean).toBeLessThan(14.43 * 1.03)
  })

  it('countRemaining / countInWindow 与整点衰变时刻一致', () => {
    const times = [1, 2, 4, 8]
    expect(countRemaining(times, 0)).toBe(4)
    expect(countRemaining(times, 1)).toBe(3) // τ ≤ t 已衰变
    expect(countRemaining(times, 8)).toBe(0)
    expect(countRemaining(times, 100)).toBe(0)
    expect(countInWindow(times, 0, 4)).toBe(3) // 衰变时刻 1、2、4 落在 (0,4]
    expect(countInWindow(times, 4, 4)).toBe(0)
    expect(countInWindow(times, 5, 2)).toBe(0)
  })

  it('estimateHalfLife：t₁ 对应第 N₀/2 个衰变、t₂ 对应第 3N₀/4 个衰变；单样品允许统计涨落', () => {
    const rng = mulberry32(DEMO_SEED)
    const times = sampleDecayTimes(200, 10, rng)
    const est = estimateHalfLife(times, 200)
    expect(est.tHalf).toBe(times[99])
    expect(est.tQuarter).toBe(times[149])
    // 单个样品有统计涨落：不要求严格等于 10 s，但应在合理范围（±25%）
    expect(est.tHalf).toBeGreaterThan(7.5)
    expect(est.tHalf).toBeLessThan(12.5)
    expect(est.ratio).toBeGreaterThan(1.5)
    expect(est.ratio).toBeLessThan(2.6)
    expect(estimateHalfLife(times, 2)).toBeNull()
    expect(estimateHalfLife(times.slice(0, 10), 200)).toBeNull()
  })

  it('初始核数越大，t₁ 越接近理论半衰期（统计涨落越小）', () => {
    const errs = N0_OPTIONS.map(n0 => {
      let sum = 0
      for (let s = 1; s <= 40; s++) {
        const times = sampleDecayTimes(n0, 10, mulberry32(s * 1000 + n0))
        sum += Math.abs(estimateHalfLife(times, n0).tHalf - 10)
      }
      return sum / 40
    })
    expect(errs[2]).toBeLessThan(errs[1])
    expect(errs[1]).toBeLessThan(errs[0])
  })

  it('fitHalfLifeFromCurve：对理论曲线点精确还原 T½', () => {
    const pts = theoryCurve(200, 12, 30, 30)
    const fit = fitHalfLifeFromCurve(pts)
    expect(fit.T).toBeCloseTo(12, 6)
    expect(fit.lambda).toBeCloseTo(LN2 / 12, 8)
    expect(fitHalfLifeFromCurve([])).toBeNull()
    expect(fitHalfLifeFromCurve([{ t: 0, N: 10 }, { t: 1, N: 10 }])).toBeNull()
    expect(fitHalfLifeFromCurve([{ t: 0, N: 10 }, { t: 1, N: 0 }])).toBeNull()
  })
})

describe('三种射线与吸收片透过率', () => {
  it('三种射线元数据齐全（电荷、电离、穿透）', () => {
    expect(RAY_ORDER).toEqual(['alpha', 'beta', 'gamma'])
    expect(RAY_TYPES.alpha.charge).toContain('+2')
    expect(RAY_TYPES.beta.charge).toContain('−')
    expect(RAY_TYPES.gamma.charge).toBe('0')
    expect(RAY_TYPES.alpha.penetration).toBe('最弱')
    expect(RAY_TYPES.gamma.penetration).toBe('最强')
    expect(RAY_TYPES.alpha.ionization).toBe('最强')
    expect(RAY_TYPES.gamma.ionization).toBe('最弱')
  })

  it('透过率表完整且合法（0–1，无吸收片恒为 1）', () => {
    for (const r of RAY_ORDER) {
      for (const a of ABSORBER_ORDER) {
        const f = transmission(r, a)
        expect(f).toBeGreaterThanOrEqual(0)
        expect(f).toBeLessThanOrEqual(1)
      }
      expect(transmission(r, 'none')).toBe(1)
    }
    expect(Number.isNaN(transmission('x', 'paper'))).toBe(true)
    expect(Number.isNaN(transmission('alpha', 'wood'))).toBe(true)
    expect(ABSORBERS.paper.thickText).toContain('0.1')
    expect(ABSORBERS.al.thickText).toBe('3 mm')
    expect(ABSORBERS.lead.thickText).toBe('50 mm')
  })

  it('物理结论：α 被纸挡住；β 穿过纸但被铝挡住；γ 穿过纸/铝，被铅明显减弱', () => {
    expect(transmission('alpha', 'paper')).toBe(0)
    expect(transmission('beta', 'paper')).toBeGreaterThan(0.5)
    expect(transmission('beta', 'al')).toBeLessThan(0.05)
    expect(transmission('gamma', 'paper')).toBeGreaterThan(0.9)
    expect(transmission('gamma', 'al')).toBeGreaterThan(0.8)
    expect(transmission('gamma', 'lead')).toBeGreaterThan(0)
    expect(transmission('gamma', 'lead')).toBeLessThan(0.3)
    expect(transmission('beta', 'lead')).toBe(0)
  })

  it('穿透力排序 α < β < γ（同一吸收片下透过率单调不减）', () => {
    for (const a of ABSORBER_ORDER) {
      const fa = transmission('alpha', a)
      const fb = transmission('beta', a)
      const fg = transmission('gamma', a)
      expect(fa).toBeLessThanOrEqual(fb)
      expect(fb).toBeLessThanOrEqual(fg)
    }
  })

  it('文字判定与数值一致', () => {
    expect(absorberVerdict('alpha', 'paper')).toContain('完全挡住')
    expect(absorberVerdict('alpha', 'none')).toContain('没有吸收片')
    expect(absorberVerdict('beta', 'al')).toContain('几乎全挡住')
    expect(absorberVerdict('gamma', 'paper')).toContain('少量减弱')
    expect(absorberVerdict('gamma', 'lead')).toContain('明显减弱')
    expect(absorberVerdict('x', 'paper')).toBe('')
  })

  it('transmittedCount：同一批随机数下计数随透过率单调、边界正确', () => {
    const us = sampleUniforms(400, mulberry32(5))
    expect(us.length).toBe(400)
    expect(transmittedCount(200, us, 1)).toBe(200)
    expect(transmittedCount(200, us, 0)).toBe(0)
    const c80 = transmittedCount(200, us, 0.8)
    const c18 = transmittedCount(200, us, 0.18)
    const c2 = transmittedCount(200, us, 0.02)
    expect(c80).toBeGreaterThan(c18)
    expect(c18).toBeGreaterThan(c2)
    expect(c80).toBeGreaterThan(130) // 期望 160
    expect(c80).toBeLessThan(190)
    expect(transmittedCount(200, us, 0.8)).toBe(c80) // 可复现
  })

  it('射线鉴别：每组（射线，吸收片）计数判定与课本结论一致', () => {
    const us = sampleUniforms(400, mulberry32(11))
    const decayed = 300
    expect(transmittedCount(decayed, us, transmission('alpha', 'paper'))).toBe(0)
    expect(transmittedCount(decayed, us, transmission('alpha', 'none'))).toBe(decayed)
    expect(transmittedCount(decayed, us, transmission('beta', 'al'))).toBeLessThan(12)
    expect(transmittedCount(decayed, us, transmission('gamma', 'al'))).toBeGreaterThan(240)
    expect(transmittedCount(decayed, us, transmission('gamma', 'lead'))).toBeGreaterThan(30)
    expect(transmittedCount(decayed, us, transmission('gamma', 'lead'))).toBeLessThan(80)
  })
})

describe('半衰期是统计规律：与 N₀、温度、压强无关（模型不含这些参数）', () => {
  it('不同初始核数：归一化理论曲线重合', () => {
    for (const t of [0, 3, 7, 10, 15, 20]) {
      const f100 = remainingExpected(100, t, 10) / 100
      const f400 = remainingExpected(400, t, 10) / 400
      expect(f100).toBeCloseTo(f400, 12)
    }
  })

  it('T½ 与 N₀ 的选项无关：同一核素不同 N₀ 的估计值在统计误差内一致', () => {
    const ests = N0_OPTIONS.map(n0 => estimateHalfLife(sampleDecayTimes(n0, 10, mulberry32(DEMO_SEED + n0)), n0).ratio)
    for (const r of ests) expect(r).toBeGreaterThan(1.2)
    for (const r of ests) expect(r).toBeLessThan(2.8)
  })
})