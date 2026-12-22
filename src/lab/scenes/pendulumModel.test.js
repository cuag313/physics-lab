import { describe, it, expect } from 'vitest'
import {
  G_TRUE, BOB_D, TIMER_ERR, LENGTH_STEPS, ANGLE_STEPS, COUNT_STEPS, SMALL_ANGLE, DEFAULTS,
  effectiveLength, smallPeriod, periodAt, periodFactor, gFromPeriod,
  measureTrial, idealTrial, swingState, trialTimeline, linfit,
  analyzeRecords, concludePendulum, addPendulumRecord, trialKey,
} from './pendulumModel.js'

describe('pendulumModel 基础公式', () => {
  it('摆长 L = 线长 l + 球半径 r（d = 40 mm → r = 0.020 m）', () => {
    expect(BOB_D).toBeCloseTo(0.04, 10)
    expect(effectiveLength(1.0)).toBeCloseTo(1.02, 10)
    expect(effectiveLength(0.5)).toBeCloseTo(0.52, 10)
    expect(effectiveLength(1.2)).toBeCloseTo(1.22, 10)
  })

  it('小角度周期 T = 2π√(L/g)：L = 1.02 m → 2.027 s；L = 0.248 m → 1 s 摆', () => {
    expect(smallPeriod(1.02)).toBeCloseTo(2.02705, 4)
    expect(smallPeriod(G_TRUE / (4 * Math.PI * Math.PI))).toBeCloseTo(1.0, 9)
    // T 与 g 的平方根成反比
    expect(smallPeriod(1.02, 4 * G_TRUE)).toBeCloseTo(smallPeriod(1.02) / 2, 9)
  })

  it('有限摆角修正：5° < 0.05%？不 —— 5° 约 +0.048%，12° 约 +0.27%，20° 约 +0.77%', () => {
    expect(periodFactor(0)).toBe(1)
    expect(periodFactor(5) - 1).toBeCloseTo(0.000476, 5)
    expect(periodFactor(12) - 1).toBeCloseTo(0.002748, 4)
    expect(periodFactor(20) - 1).toBeCloseTo(0.007667, 4)
    // 单调递增
    expect(periodFactor(5)).toBeLessThan(periodFactor(12))
    expect(periodFactor(12)).toBeLessThan(periodFactor(20))
    // θ = 0 时退化为小角度公式
    expect(periodAt(1.02, G_TRUE, 0)).toBeCloseTo(smallPeriod(1.02), 10)
  })

  it('gFromPeriod 与 smallPeriod 互逆', () => {
    const L = 1.02
    expect(gFromPeriod(L, smallPeriod(L, G_TRUE))).toBeCloseTo(G_TRUE, 9)
  })
})

describe('measureTrial：累积法 + 固定按表误差 +0.15 s', () => {
  it('默认一组（l = 1.00 m，θ₀ = 5°，n = 30）', () => {
    const r = measureTrial({ ...DEFAULTS })
    expect(r.L).toBeCloseTo(1.02, 10)
    expect(r.T).toBeCloseTo(smallPeriod(1.02) * periodFactor(5), 9)
    expect(r.tExact).toBeCloseTo(30 * r.T, 9)
    expect(r.t).toBeCloseTo(30 * r.T + TIMER_ERR, 1) // 读到 0.01 s
    expect(r.Tmeas).toBeCloseTo(r.t / 30, 10)
    expect(r.T2).toBeCloseTo(r.Tmeas * r.Tmeas, 10)
    expect(r.g).toBeCloseTo(gFromPeriod(r.L, r.Tmeas), 9)
    expect(r.g).toBeGreaterThan(9.70)
    expect(r.g).toBeLessThan(9.80)
    expect(r.errPct).toBeCloseTo(-0.583, 1)
    expect(r.small).toBe(true)
  })

  it('次数 n 越多，按表误差被摊薄，g 越接近 9.80', () => {
    const g10 = measureTrial({ l: 1.0, theta0: 5, n: 10 })
    const g30 = measureTrial({ l: 1.0, theta0: 5, n: 30 })
    const g50 = measureTrial({ l: 1.0, theta0: 5, n: 50 })
    const e = (x) => Math.abs(x.errPct)
    expect(e(g10)).toBeGreaterThan(e(g30))
    expect(e(g30)).toBeGreaterThan(e(g50))
    expect(e(g10)).toBeLessThan(2)
    expect(e(g50)).toBeLessThan(0.4)
    // 停表读数 = n·T + 0.15
    expect(g10.t - 10 * g10.T).toBeCloseTo(0.15, 1)
    expect(g50.t - 50 * g50.T).toBeCloseTo(0.15, 1)
  })

  it('摆角 20°：周期偏大 → 测得的 g 偏小约 1.5%（相对 5°）', () => {
    const a = measureTrial({ l: 1.0, theta0: 5, n: 30 })
    const b = measureTrial({ l: 1.0, theta0: 20, n: 30 })
    expect(b.T).toBeGreaterThan(a.T)
    expect(b.T / a.T).toBeCloseTo(periodFactor(20) / periodFactor(5), 9)
    const ratio = b.g / a.g
    expect(ratio).toBeLessThan(1)
    expect(1 - ratio).toBeGreaterThan(0.012)
    expect(1 - ratio).toBeLessThan(0.017)
    expect(b.small).toBe(false)
    const c = measureTrial({ l: 1.0, theta0: 12, n: 30 })
    expect(c.g).toBeLessThan(a.g)
    expect(c.g).toBeGreaterThan(b.g)
  })

  it('g 越大周期越短（同一摆长）', () => {
    const a = measureTrial({ l: 1.0, theta0: 5, n: 30, g: 9.8 })
    const b = measureTrial({ l: 1.0, theta0: 5, n: 30, g: 9.78 })
    expect(b.T).toBeGreaterThan(a.T)
  })

  it('档位与 key', () => {
    expect(LENGTH_STEPS).toEqual([0.5, 0.8, 1.0, 1.2])
    expect(ANGLE_STEPS).toContain(SMALL_ANGLE)
    expect(COUNT_STEPS).toContain(30)
    expect(trialKey(1.0, 5, 30)).toBe('1|5|30')
    expect(measureTrial({ l: 1.0, theta0: 5, n: 30 }).key).toBe('1|5|30')
  })
})

describe('linfit 与 T²–L 数据处理', () => {
  it('理想数据 T² = (4π²/g)·L：过原点、斜率 4π²/9.8', () => {
    const pts = LENGTH_STEPS.map((l) => idealTrial(l))
    const fit = linfit(pts.map((p) => p.L), pts.map((p) => p.T2))
    expect(fit.slope).toBeCloseTo((4 * Math.PI * Math.PI) / G_TRUE, 9)
    expect(Math.abs(fit.intercept)).toBeLessThan(1e-9)
    expect(fit.r2).toBeCloseTo(1, 12)
    expect((4 * Math.PI * Math.PI) / fit.slope).toBeCloseTo(G_TRUE, 9)
  })

  it('数据点数不足 → NaN 不抛错', () => {
    const f = linfit([1], [2])
    expect(f.n).toBe(1)
    expect(Number.isNaN(f.slope)).toBe(true)
    const f0 = linfit([], [])
    expect(Number.isNaN(f0.slope)).toBe(true)
  })

  it('4 个摆长的小角度测量记录 → 达标，g 拟合 ≈ 9.77', () => {
    const recs = LENGTH_STEPS.map((l) => measureTrial({ l, theta0: 5, n: 30 }))
    const a = analyzeRecords(recs)
    expect(a.lengths).toEqual([0.5, 0.8, 1.0, 1.2])
    expect(a.fit.r2).toBeGreaterThan(0.9999)
    expect(a.gFit).toBeGreaterThan(9.7)
    expect(a.gFit).toBeLessThan(9.8)
    expect(Math.abs(a.fit.intercept)).toBeLessThan(0.02) // 图线几乎过原点
    expect(a.ok).toBe(true)
    const c = concludePendulum(recs)
    expect(c.done).toBe(true)
    expect(c.msg).toContain('达标')
    expect(c.msg).toContain('T²')
  })

  it('摆长少于 4 个 → 不达标，提示还差几个', () => {
    const recs = LENGTH_STEPS.slice(0, 3).map((l) => measureTrial({ l, theta0: 5, n: 30 }))
    const a = analyzeRecords(recs)
    expect(a.ok).toBe(false)
    expect(a.needLengths).toBe(1)
    const c = concludePendulum(recs)
    expect(c.done).toBe(false)
    expect(c.msg).toContain('还差 1 个')
  })

  it('只有大摆角（20°）记录 → 不算达标，并说明原因', () => {
    const recs = LENGTH_STEPS.map((l) => measureTrial({ l, theta0: 20, n: 30 }))
    const a = analyzeRecords(recs)
    expect(a.smallCount).toBe(0)
    expect(a.bigCount).toBe(4)
    expect(a.ok).toBe(false)
    const c = concludePendulum(recs)
    expect(c.done).toBe(false)
    expect(c.msg).toContain('大摆角')
  })

  it('空记录 → 不达标，给出操作提示', () => {
    const c = concludePendulum([])
    expect(c.done).toBe(false)
    expect(c.msg).toContain('记录数据')
  })

  it('同参数只记 1 次', () => {
    const r = measureTrial({ l: 1.0, theta0: 5, n: 30 })
    const a = addPendulumRecord([], r)
    expect(a.ok).toBe(true)
    expect(a.records).toHaveLength(1)
    const b = addPendulumRecord(a.records, r)
    expect(b.ok).toBe(false)
    expect(b.records).toHaveLength(1)
    const c = addPendulumRecord(a.records, measureTrial({ l: 1.0, theta0: 5, n: 50 }))
    expect(c.ok).toBe(true)
    expect(c.records).toHaveLength(2)
  })
})

describe('摆动动画时间轴 swingState / trialTimeline', () => {
  const tr = measureTrial({ l: 1.0, theta0: 5, n: 30 })

  it('τ = 0 在最大位移处；τ = T/4 第一次过最低点并开始计时', () => {
    const s0 = swingState(tr, 0)
    expect(s0.deg).toBeCloseTo(5, 9)
    expect(s0.started).toBe(false)
    expect(s0.stopwatch).toBe(0)
    expect(s0.count).toBe(0)
    const s1 = swingState(tr, tr.T / 4)
    expect(Math.abs(s1.deg)).toBeLessThan(1e-9)
    expect(s1.started).toBe(true)
    expect(s1.stopwatch).toBeCloseTo(0, 9)
    expect(s1.count).toBe(0)
  })

  it('第 k 次回到最低点（同方向）→ count = k，停表 = k·T', () => {
    for (const k of [1, 5, 17, 30]) {
      const st = swingState(tr, tr.T / 4 + k * tr.T)
      expect(st.count).toBe(k)
      expect(st.stopwatch).toBeCloseTo(Math.min(k * tr.T, tr.t), 6)
    }
  })

  it('计时窗口内停表读数 = n·T + 0.15 = t_测，到点后停止', () => {
    const tl = trialTimeline(tr)
    expect(tl.tStop).toBeCloseTo(tr.T / 4 + 30 * tr.T + TIMER_ERR, 9)
    const sEnd = swingState(tr, tl.tStop + 0.01)
    expect(sEnd.stopped).toBe(true)
    expect(sEnd.count).toBe(30)
    expect(sEnd.stopwatch).toBeCloseTo(tr.t, 10)
    expect(sEnd.stopwatch - 30 * tr.T).toBeCloseTo(TIMER_ERR, 1)
    // 画面倍率
    expect(tl.speed).toBeCloseTo(tl.tStop / tl.screen, 9)
    expect(tl.speed).toBeGreaterThan(10)
  })

  it('摆动方向与振幅：过最低点后 1/4 周期到达反向最大位移', () => {
    const s = swingState(tr, tr.T / 2)
    expect(s.deg).toBeCloseTo(-5, 9)
  })
})