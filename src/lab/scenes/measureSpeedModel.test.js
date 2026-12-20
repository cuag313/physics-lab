import { describe, it, expect } from 'vitest'
import {
  G, MU, RAMP_LEN_CM, START_CM, PLATE_DEFAULT_CM, PLATE_MID_CM, H_DEFAULT_CM, H_MIN_CM,
  RULER_DIV_CM, REACTION_MAX_S, REACTION_MEAN_S,
  rampAngleDeg, slopeAccel, slideThresholdCm, travelTime, avgSpeed, distanceCm,
  splitRun, timeRelError, reactionOffset, measuredTime, formatStopwatch, mean, groupByDistance,
} from './measureSpeedModel'

describe('measureSpeedModel · 常量与默认口径', () => {
  it('斜面 100 cm、车头起点 10.00 cm、金属片默认 90.00 cm → 全程 80.00 cm', () => {
    expect(RAMP_LEN_CM).toBe(100)
    expect(START_CM).toBe(10)
    expect(PLATE_DEFAULT_CM).toBe(90)
    expect(PLATE_MID_CM).toBe(50)
    expect(distanceCm(PLATE_DEFAULT_CM)).toBeCloseTo(80, 9)
    expect(distanceCm(PLATE_MID_CM)).toBeCloseTo(40, 9)
    expect(RULER_DIV_CM).toBe(0.1)
    expect(H_DEFAULT_CM).toBe(10)
  })
})

describe('斜面倾角与加速度', () => {
  it('h = 10 cm → sinθ = 0.10，θ ≈ 5.739°', () => {
    expect(rampAngleDeg(10)).toBeCloseTo(5.7392, 3)
  })
  it('h = 20 cm → θ ≈ 11.537°；h = 100 cm → 90°', () => {
    expect(rampAngleDeg(20)).toBeCloseTo(11.5369, 3)
    expect(rampAngleDeg(100)).toBeCloseTo(90, 6)
  })
  it('a = g(sinθ − μcosθ)：h = 10 cm、μ = 0.05 → 0.49246 m/s²', () => {
    const expected = G * (0.1 - MU * Math.sqrt(0.99))
    expect(slopeAccel(10)).toBeCloseTo(expected, 9)
    expect(slopeAccel(10)).toBeCloseTo(0.492456, 5)
  })
  it('h = 4 cm 时加速度为负：重力分力小于摩擦，小车不动', () => {
    expect(slopeAccel(4)).toBeLessThan(0)
    expect(travelTime(4, 0.8)).toBeNull()
  })
  it('临界垫高 h_min = Lμ/√(1+μ²) ≈ 4.994 cm；h = 5 cm 几乎不动（t > 40 s），6 cm 正常下滑', () => {
    expect(slideThresholdCm()).toBeCloseTo(4.9938, 3)
    expect(travelTime(5, 0.8)).toBeGreaterThan(40)
    expect(travelTime(6, 0.8)).toBeCloseTo(4.02, 2)
  })
  it('滑块下限 H_MIN_CM = 6 cm 时能正常启动', () => {
    expect(H_MIN_CM).toBe(6)
    expect(travelTime(H_MIN_CM, 0.8)).not.toBeNull()
    expect(travelTime(H_MIN_CM, 0.8)).toBeLessThan(5)
  })
})

describe('下滑时间与平均速度（典型值手算核对）', () => {
  it('h = 10 cm、s = 0.80 m → t ≈ 1.8025 s，v = s/t ≈ 0.4438 m/s', () => {
    const t = travelTime(10, 0.8)
    expect(t).toBeCloseTo(Math.sqrt(1.6 / (G * (0.1 - MU * Math.sqrt(0.99)))), 9)
    expect(t).toBeCloseTo(1.80251, 4)
    expect(avgSpeed(0.8, t)).toBeCloseTo(0.44382, 4)
  })
  it('匀加速从静止出发：s ∝ t²，s = 0.40 m 的时间是全程的 1/√2', () => {
    const t1 = travelTime(10, 0.8)
    const t2 = travelTime(10, 0.4)
    expect(t2 / t1).toBeCloseTo(Math.SQRT1_2, 9)
    // 也可以直接用 a：v̄ = ½·v末 = ½·a·t = s/t
    const a = slopeAccel(10)
    expect(avgSpeed(0.8, t1)).toBeCloseTo(0.5 * a * t1, 9)
  })
  it('垫高越大，下滑越快：t(6 cm) > t(10 cm) > t(20 cm)', () => {
    const t6 = travelTime(6, 0.8)
    const t10 = travelTime(10, 0.8)
    const t20 = travelTime(20, 0.8)
    expect(t6).toBeGreaterThan(t10)
    expect(t10).toBeGreaterThan(t20)
    expect(t20).toBeCloseTo(1.0398, 3)
  })
  it('非法输入保护：s ≤ 0、t ≤ 0、NaN 返回 null', () => {
    expect(avgSpeed(0, 1)).toBeNull()
    expect(avgSpeed(1, 0)).toBeNull()
    expect(avgSpeed(-1, 1)).toBeNull()
    expect(avgSpeed(1, NaN)).toBeNull()
    expect(travelTime(10, 0)).toBeNull()
    expect(travelTime(10, -1)).toBeNull()
  })
})

describe('全程 / 上半程 / 下半程（同一运动过程）', () => {
  it('默认 s₁ = 0.80 m、s₂ = 0.40 m：t₃ = t₁ − t₂，v₃ > v₁ > v₂', () => {
    const r = splitRun(10, 90, 50)
    expect(r).not.toBeNull()
    expect(r.s1).toBeCloseTo(0.8, 9)
    expect(r.s2).toBeCloseTo(0.4, 9)
    expect(r.s3).toBeCloseTo(0.4, 9)
    expect(r.t1).toBeCloseTo(1.80251, 4)
    expect(r.t2).toBeCloseTo(1.27457, 4)
    expect(r.t3).toBeCloseTo(r.t1 - r.t2, 9)
    expect(r.t3).toBeCloseTo(0.52794, 4)
    expect(r.v2).toBeCloseTo(0.3138, 3)
    expect(r.v1).toBeCloseTo(0.4438, 3)
    expect(r.v3).toBeCloseTo(0.7577, 3)
    expect(r.v3).toBeGreaterThan(r.v1)
    expect(r.v1).toBeGreaterThan(r.v2)
  })
  it('下半程速度是上半程的 1+√2 倍的关系：v₃/v₂ = 1+√2 ≈ 2.414', () => {
    const r = splitRun(10, 90, 50)
    expect(r.v3 / r.v2).toBeCloseTo(1 + Math.SQRT2, 6)
  })
  it('易错辨析：平均速度 v₁ = s₁/t₁ 不等于 (v₂ + v₃)/2', () => {
    const r = splitRun(10, 90, 50)
    const naive = (r.v2 + r.v3) / 2
    expect(naive).toBeGreaterThan(0.5)
    expect(Math.abs(naive - r.v1)).toBeGreaterThan(0.05)
  })
  it('边界：金属片与中点重合（plate = 50）→ null；坡度不足 → null', () => {
    expect(splitRun(10, 50, 50)).toBeNull()
    expect(splitRun(10, 90, 10)).toBeNull()
    expect(splitRun(4, 90, 50)).toBeNull()
  })
})

describe('计时相对误差 δ = Δt / t', () => {
  it('缓坡 h = 6 cm：t ≈ 4.02 s，δ(0.1 s) ≈ 2.49%；陡坡 h = 20 cm：t ≈ 1.04 s，δ ≈ 9.62%', () => {
    const t6 = travelTime(6, 0.8)
    const t20 = travelTime(20, 0.8)
    expect(timeRelError(t6, REACTION_MEAN_S)).toBeCloseTo(0.0249, 3)
    expect(timeRelError(t20, REACTION_MEAN_S)).toBeCloseTo(0.0962, 3)
    expect(timeRelError(t20)).toBeGreaterThan(timeRelError(t6))
  })
  it('非法时间返回 null', () => {
    expect(timeRelError(0)).toBeNull()
    expect(timeRelError(-1)).toBeNull()
  })
})

describe('停表反应误差与读数', () => {
  it('固定序列可复现、在 ±0.05 s 内、足够多次数均值趋近 0', () => {
    expect(reactionOffset(3)).toBe(reactionOffset(3))
    for (let i = 0; i < 200; i++) {
      expect(Math.abs(reactionOffset(i))).toBeLessThanOrEqual(REACTION_MAX_S + 1e-12)
    }
    const avg = mean(Array.from({ length: 1000 }, (_, i) => reactionOffset(i)))
    expect(Math.abs(avg)).toBeLessThan(0.005)
  })
  it('measuredTime = 真实时间 + 该次反应误差，且不小于停表分度', () => {
    const t = travelTime(10, 0.8)
    expect(measuredTime(10, 0.8, 0)).toBeCloseTo(t + reactionOffset(0), 9)
    expect(measuredTime(10, 0.8, 1)).not.toBe(measuredTime(10, 0.8, 0))
    expect(measuredTime(4, 0.8, 0)).toBeNull()
  })
  it('电子停表格式 mm:ss.cc', () => {
    expect(formatStopwatch(1.8025)).toBe('00:01.80')
    expect(formatStopwatch(0)).toBe('00:00.00')
    expect(formatStopwatch(61.236)).toBe('01:01.24')
    expect(formatStopwatch(-1)).toBe('--:--.--')
    expect(formatStopwatch(NaN)).toBe('--:--.--')
  })
})

describe('按路程分组统计', () => {
  it('s = 80.00 cm 三次：t̄ = 平均时间，v̄ = s/t̄，且 v̄ 略小于各次 v 的算术平均', () => {
    const trials = [
      { sCm: 80, t: 1.80, v: 0.8 / 1.80 },
      { sCm: 80, t: 1.84, v: 0.8 / 1.84 },
      { sCm: 80, t: 1.78, v: 0.8 / 1.78 },
      { sCm: 40, t: 1.27, v: 0.4 / 1.27 },
    ]
    const groups = groupByDistance(trials)
    expect(groups).toHaveLength(2)
    const g80 = groups.find(g => g.sCm === 80)
    expect(g80.n).toBe(3)
    expect(g80.tMean).toBeCloseTo((1.80 + 1.84 + 1.78) / 3, 9)
    expect(g80.v).toBeCloseTo(0.8 / g80.tMean, 9)
    expect(g80.v).toBeLessThan(g80.vNaiveMean)
  })
  it('空输入返回空数组', () => {
    expect(groupByDistance([])).toEqual([])
    expect(mean([])).toBeNull()
  })
})