import { describe, it, expect } from 'vitest'
import {
  readingCm, stretchCm, forceN, rowFor, fitK, uniqueRows, hasRecord, concludeSpring,
  L0_CM, SPRING_K, CM_PER_HOOK, fmtL, fmtX, fmtF, clampHooks,
} from './springForceModel'

describe('springForceModel 口径', () => {
  it('原长 l₀ = 7.00 cm，每只钩码 0.5 N，伸长 2.00 cm', () => {
    expect(L0_CM).toBe(7.0)
    expect(SPRING_K).toBe(25)
    expect(CM_PER_HOOK).toBeCloseTo(2.0, 10)
    expect(readingCm(0)).toBeCloseTo(7.0, 10)
    expect(stretchCm(0)).toBe(0)
    expect(forceN(0)).toBe(0)
  })

  it('1..5 只钩码的读数 / 伸长量 / 弹力', () => {
    const exp = [
      [1, 9.0, 2.0, 0.5],
      [2, 11.0, 4.0, 1.0],
      [3, 13.0, 6.0, 1.5],
      [4, 15.0,8.0, 2.0],
      [5, 17.0, 10.0, 2.5],
    ]
    exp.forEach(([n, l, x, F]) => {
      expect(readingCm(n)).toBeCloseTo(l, 10)
      expect(stretchCm(n)).toBeCloseTo(x, 10)
      expect(forceN(n)).toBeCloseTo(F, 10)
    })
  })

  it('rowFor / 文案格式', () => {
    expect(rowFor(2)).toEqual({ n: 2, F: 1, l: 11, x: 4 })
    expect(fmtL(11)).toBe('11.00 cm')
    expect(fmtX(4)).toBe('4.00 cm')
    expect(fmtF(1)).toBe('1.0 N')
  })

  it('clampHooks 限定 0..5', () => {
    expect(clampHooks(-2)).toBe(0)
    expect(clampHooks(9)).toBe(5)
    expect(clampHooks(2.4)).toBe(2)
  })

  it('fitK 由数据求劲度系数 k = 25.0 N/m（横轴用 cm 为 0.25 N/cm）', () => {
    const recs = [1, 2, 3, 4, 5].map((n) => ({ n }))
    const f = fitK(recs)
    expect(f.k).toBeCloseTo(25, 6)
    expect(f.kCm).toBeCloseTo(0.25, 6)
    expect(f.r2).toBeCloseTo(1, 10)
    expect(f.n).toBe(5)
    // 少于 4 组同样精确（过原点单参数）
    expect(fitK([{ n: 2 }, { n: 4 }]).k).toBeCloseTo(25, 6)
    expect(fitK([]).k).toBeNull()
  })

  it('uniqueRows 去重并按钩码数升序，忽略 0 只和重复', () => {
    const rows = uniqueRows([{ n: 3 }, { n: 1 }, { n: 3 }, { n: 0 }])
    expect(rows.map((r) => r.n)).toEqual([1, 3])
    expect(hasRecord([{ n: 2 }], 2)).toBe(true)
    expect(hasRecord([{ n: 2 }], 3)).toBe(false)
  })

  it('结论闸门：不足 4 组 → 提示；≥4 组未作图 → 提示作图；≥4 组且作图 → done', () => {
    const few = concludeSpring([{ n: 1 }, { n: 2 }, { n: 3 }], false)
    expect(few.done).toBe(false)
    expect(few.hint).toContain('至少测 4 组')
    const noGraph = concludeSpring([{ n: 1 }, { n: 2 }, { n: 3 }, { n: 4 }], false)
    expect(noGraph.enough).toBe(true)
    expect(noGraph.done).toBe(false)
    expect(noGraph.hint).toContain('作 F-x 图像')
    const ok = concludeSpring([{ n: 1 }, { n: 2 }, { n: 3 }, { n: 4 }], true)
    expect(ok.done).toBe(true)
    expect(ok.okText).toContain('成正比')
    expect(ok.fit.k).toBeCloseTo(25, 6)
  })
})