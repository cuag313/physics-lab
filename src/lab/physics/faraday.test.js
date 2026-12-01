import { describe, it, expect } from 'vitest'
import { emfSolve, sweepSeries, areaToM2, emfFromMotion, emfFromCurrent, emfFromRod } from './faraday'

describe('faraday：法拉第电磁感应定律 ε=N·ΔΦ/Δt', () => {
  it('单位换算：cm² 正确折成 m²', () => {
    expect(areaToM2(200)).toBeCloseTo(0.02, 12)
    expect(areaToM2(50)).toBeCloseTo(0.005, 12)
  })

  it('ε = N·A·ΔB/Δt，SI 口径可复算', () => {
    const s = emfSolve({ N: 100, A: 200, dBdt: 2.0 })
    // A=0.02 m², dΦ/dt=0.04 Wb/s, ε=100×0.04=4 V
    expect(s.dPhiDt).toBeCloseTo(0.04, 12)
    expect(s.emf).toBeCloseTo(4, 12)
    expect(s.emfMv).toBeCloseTo(4000, 12)
  })

  it('控制变量：速度/面积固定，ε 与匝数 N 成正比', () => {
    const base = { A: 200, dBdt: 2.0 }
    const half = emfSolve({ N: 100, ...base })
    const twice = emfSolve({ N: 200, ...base })
    expect(twice.emf).toBeCloseTo(2 * half.emf, 12)
    const series = sweepSeries('N', base, [100, 200, 300])
    expect(series[2].emf).toBeCloseTo(3 * series[0].emf, 12)
  })

  it('控制变量：匝数/面积固定，ε 与变化率 ΔB/Δt 成正比', () => {
    const base = { N: 300, A: 200 }
    const slow = emfSolve({ ...base, dBdt: 2.0 })
    const fast = emfSolve({ ...base, dBdt: 4.0 })
    expect(fast.emf).toBeCloseTo(2 * slow.emf, 12)
    const series = sweepSeries('rate', base, [2, 4, 6, 8])
    expect(series[3].emf).toBeCloseTo(4 * series[0].emf, 12)
  })

  it('磁铁静止（ΔB/Δt=0）：磁通量不变，电动势为 0', () => {
    const s = emfSolve({ N: 500, A: 300, dBdt: 0 })
    expect(s.dPhiDt).toBe(0)
    expect(s.emf).toBe(0)
  })

  it('ε 只看变化率，不随 Φ 静态大小变化：A 固定时 dBdt=0 仍为零', () => {
    const big = emfSolve({ N: 500, A: 500, dBdt: 0 })
    expect(big.emf).toBe(0)
  })

  describe('emfFromMotion：磁铁位置—速度瞬时模型', () => {
    it('静止（v=0）无论插多深，ε 都为 0', () => {
      const deep = emfFromMotion({ N: 300, A: 200, Bmag: 1, depth: 0.8, v: 0 })
      expect(deep.emf).toBe(0)
      expect(deep.emfMv).toBe(0)
      expect(deep.dPhiDt).toBe(0)
    })

    it('靠近（v>0）ε 为正，远离（v<0）ε 为负，大小对称', () => {
      const near = emfFromMotion({ N: 300, A: 200, Bmag: 1, depth: 0.2, v: 1 })
      const far = emfFromMotion({ N: 300, A: 200, Bmag: 1, depth: 0.2, v: -1 })
      expect(near.sign).toBe(1)
      expect(far.sign).toBe(-1)
      expect(Math.abs(far.emf)).toBeCloseTo(near.emf, 12)
    })

    it('速度越快 ε 越大；匝数/强度越大 ε 越大（正比）', () => {
      const slow = emfFromMotion({ N: 300, A: 200, Bmag: 1, depth: 0.2, v: 0.5 })
      const fast = emfFromMotion({ N: 300, A: 200, Bmag: 1, depth: 0.2, v: 1 })
      expect(fast.emf).toBeCloseTo(2 * slow.emf, 12)
      const weak = emfFromMotion({ N: 300, A: 200, Bmag: 0.5, depth: 0.2, v: 1 })
      expect(weak.emf).toBeCloseTo(0.5 * fast.emf, 12)
    })

    it('位置梯度：线圈口附近比深入内部感应更强', () => {
      const mouth = emfFromMotion({ N: 300, A: 200, Bmag: 1, depth: 0.05, v: 1 })
      const inside = emfFromMotion({ N: 300, A: 200, Bmag: 1, depth: 0.9, v: 1 })
      expect(Math.abs(mouth.emf)).toBeGreaterThan(Math.abs(inside.emf))
    })
  })

  describe('emfFromCurrent：小线圈套大线圈的互感模型', () => {
    it('滑片不动（ΔI/Δt=0）：磁通量不变，ε 为 0', () => {
      const s = emfFromCurrent({ N: 400, A: 12, dIdt: 0 })
      expect(s.emf).toBe(0)
      expect(s.dPhiDt).toBe(0)
      expect(s.sign).toBe(0)
    })

    it('ε = N·A·k·ΔI/Δt，可复算', () => {
      // N=400, A=12cm²=0.0012m², k=0.06 T/A, dI/dt=1 A/s → ε=0.0288 V
      const s = emfFromCurrent({ N: 400, A: 12, dIdt: 1, k: 0.06 })
      expect(s.dBdt).toBeCloseTo(0.06, 12)
      expect(s.emf).toBeCloseTo(400 * 0.0012 * 0.06, 12)
    })

    it('滑片移动越快 ε 越大（正比于变化率）', () => {
      const slow = emfFromCurrent({ N: 400, A: 12, dIdt: 1 })
      const fast = emfFromCurrent({ N: 400, A: 12, dIdt: 3 })
      expect(fast.emf).toBeCloseTo(3 * slow.emf, 12)
    })

    it('电流增大与减小感应方向相反', () => {
      const up = emfFromCurrent({ N: 400, A: 12, dIdt: 2 })
      const down = emfFromCurrent({ N: 400, A: 12, dIdt: -2 })
      expect(up.sign).toBe(1)
      expect(down.sign).toBe(-1)
      expect(down.emf).toBeCloseTo(-up.emf, 12)
    })
  })

  describe('导轨—金属棒切割磁感线 ε=BLv', () => {
    it('ε = B·L·v，可复算', () => {
      // B=0.8T, L=0.5m, v=1.2m/s → ε=0.48V, R=2Ω → I=0.24A
      const s = emfFromRod({ B: 0.8, L: 0.5, v: 1.2, R: 2 })
      expect(s.emf).toBeCloseTo(0.48, 12)
      expect(s.current).toBeCloseTo(0.24, 12)
      expect(s.dPhiDt).toBeCloseTo(0.48, 12)
    })

    it('棒静止（v=0）：不切割磁感线，ε=0', () => {
      const s = emfFromRod({ B: 0.8, L: 0.5, v: 0, R: 2 })
      expect(s.emf).toBe(0)
      expect(s.currentAbs).toBe(0)
      expect(s.sign).toBe(0)
    })

    it('速度越快 ε 越大（正比于 v）', () => {
      const slow = emfFromRod({ B: 0.8, L: 0.5, v: 0.5, R: 2 })
      const fast = emfFromRod({ B: 0.8, L: 0.5, v: 2.0, R: 2 })
      expect(fast.emfAbs).toBeCloseTo(4 * slow.emfAbs, 12)
    })

    it('速度越大电流越大；左右移动电流反向', () => {
      const right = emfFromRod({ B: 0.8, L: 0.5, v: 1, R: 2 })
      const left = emfFromRod({ B: 0.8, L: 0.5, v: -1, R: 2 })
      expect(right.currentAbs).toBeGreaterThan(0)
      expect(right.sign).toBe(1)
      expect(left.sign).toBe(-1)
      expect(left.current).toBeCloseTo(-right.current, 12)
    })

    it('导轨越宽（L 越大）ε 越大', () => {
      const narrow = emfFromRod({ B: 0.8, L: 0.25, v: 1, R: 2 })
      const wide = emfFromRod({ B: 0.8, L: 0.5, v: 1, R: 2 })
      expect(wide.emfAbs).toBeCloseTo(2 * narrow.emfAbs, 12)
    })
  })
})
