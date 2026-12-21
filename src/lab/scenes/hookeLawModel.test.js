import { describe, it, expect } from 'vitest'
import {
  K_OPTIONS, MODES, kEff, stretchPerHookCm, stretchCmFor, readingCmFor, forceFor, rowFor,
  rowsFor, hasRec, recKey, fitLine, concludeHooke, csvFor, trialShort, trialKey, normMode, normK,
} from './hookeLawModel'
import { L0_CM, MIN_RECORDS } from './springForceModel'

describe('hookeLawModel 口径（增强版：单/并联 × k 两档）', () => {
  it('等效劲度系数：单弹簧 k_eff = k；双弹簧并联 k_eff = k₁ + k₂ = 2k', () => {
    expect(K_OPTIONS).toEqual([25, 50])
    expect(kEff(25, 'single')).toBe(25)
    expect(kEff(25, 'parallel')).toBe(50)
    expect(kEff(50, 'single')).toBe(50)
    expect(kEff(50, 'parallel')).toBe(100)
    expect(MODES.parallel.springs).toBe(2)
    expect(trialShort(25, 'parallel')).toBe('并·25')
    expect(trialShort(50, 'single')).toBe('单·50')
    expect(trialKey(25, 'parallel')).toBe('parallel:25')
    expect(normMode('x')).toBe('single')
    expect(normK(99)).toBe(25)
  })

  it('每只钩码的伸长量：单·25 → 2.00 cm；并·25 → 1.00 cm；单·50 → 1.00 cm；并·50 → 0.50 cm', () => {
    expect(stretchPerHookCm(25, 'single')).toBeCloseTo(2.0, 10)
    expect(stretchPerHookCm(25, 'parallel')).toBeCloseTo(1.0, 10)
    expect(stretchPerHookCm(50, 'single')).toBeCloseTo(1.0, 10)
    expect(stretchPerHookCm(50, 'parallel')).toBeCloseTo(0.5, 10)
    expect(L0_CM).toBe(7.0)
    expect(forceFor(0)).toBe(0)
    expect(forceFor(3)).toBeCloseTo(1.5, 10)
  })

  it('1..5 只钩码的读数 / 伸长量 / 弹力（单·25 与 并·25）', () => {
    const single = [
      [1, 9.0, 2.0, 0.5],
      [2, 11.0, 4.0, 1.0],
      [3, 13.0, 6.0, 1.5],
      [4, 15.0, 8.0, 2.0],
      [5, 17.0, 10.0, 2.5],
    ]
    single.forEach(([n, l, x, F]) => {
      expect(readingCmFor(25, 'single', n)).toBeCloseTo(l, 10)
      expect(stretchCmFor(25, 'single', n)).toBeCloseTo(x, 10)
      expect(forceFor(n)).toBeCloseTo(F, 10)
    })
    const par = [[1, 8.0, 1.0], [2, 9.0, 2.0], [3, 10.0, 3.0], [4, 11.0, 4.0], [5, 12.0, 5.0]]
    par.forEach(([n, l, x]) => {
      expect(readingCmFor(25, 'parallel', n)).toBeCloseTo(l, 10)
      expect(stretchCmFor(25, 'parallel', n)).toBeCloseTo(x, 10)
    })
  })

  it('rowFor：弹力恒为 0.5n N（与 k、串并联无关），x = F / k_eff，最大伸长 10.00 cm < 12 cm 弹性限度', () => {
    const r = rowFor(25, 'parallel', 4)
    expect(r.n).toBe(4)
    expect(r.F).toBeCloseTo(2.0, 10)
    expect(r.x).toBeCloseTo(4.0, 10)
    expect(r.xm).toBeCloseTo(0.04, 10)
    expect(r.l).toBeCloseTo(11.0, 10)
    expect(r.k).toBe(50)
    expect(r.kPer).toBe(25)
    expect(r.mode).toBe('parallel')
    expect(Math.max(...[[25, 'single'], [25, 'parallel'], [50, 'single'], [50, 'parallel']].map(([k, m]) => stretchCmFor(k, m, 5)))).toBeLessThanOrEqual(12)
  })

  it('rowsFor 按组合过滤、按 n 去重升序；hasRec 区分组合', () => {
    const recs = [
      { k: 25, mode: 'single', n: 3 }, { k: 25, mode: 'single', n: 1 }, { k: 25, mode: 'single', n: 3 },
      { k: 25, mode: 'parallel', n: 1 }, { k: 25, mode: 'single', n: 0 },
    ]
    expect(rowsFor(recs, 25, 'single').map((r) => r.n)).toEqual([1, 3])
    expect(rowsFor(recs, 25, 'parallel').map((r) => r.n)).toEqual([1])
    expect(rowsFor(recs, 50, 'single')).toEqual([])
    expect(hasRec(recs, 25, 'single', 3)).toBe(true)
    expect(hasRec(recs, 25, 'parallel', 3)).toBe(false)
    expect(recKey({ k: 50, mode: 'parallel', n: 2 })).toBe('parallel:50:2')
  })

  it('fitLine：过原点理想数据的拟合 slope = k_eff、截距 0、R² = 1（四种组合）', () => {
    const combos = [[25, 'single', 25], [25, 'parallel', 50], [50, 'single', 50], [50, 'parallel', 100]]
    combos.forEach(([k, mode, ke]) => {
      const rows = [1, 2, 3, 4].map((n) => rowFor(k, mode, n))
      const f = fitLine(rows)
      expect(f.n).toBe(4)
      expect(f.slope).toBeCloseTo(ke, 6)
      expect(f.intercept).toBeCloseTo(0, 10)
      expect(f.r2).toBeCloseTo(1, 10)
    })
    // 带系统误差（每个 F 多 0.1 N）时截距被识别，斜率不变
    const shifted = [1, 2, 3, 4].map((n) => { const r = rowFor(25, 'single', n); return { ...r, F: r.F + 0.1 } })
    const fs = fitLine(shifted)
    expect(fs.slope).toBeCloseTo(25, 6)
    expect(fs.intercept).toBeCloseTo(0.1, 8)
    expect(fitLine([rowFor(25, 'single', 1)]).slope).toBeNull()
    expect(fitLine([]).slope).toBeNull()
  })

  it('结论闸门：不足 4 组 → 提示；≥4 组未作图 → 提示作图；≥4 组且作图 → done', () => {
    const few = [1, 2, 3].map((n) => ({ k: 25, mode: 'single', n }))
    const c1 = concludeHooke(few, 25, 'single', false)
    expect(c1.done).toBe(false)
    expect(c1.hint).toContain(`至少测 ${MIN_RECORDS} 组`)
    const four = [1, 2, 3, 4].map((n) => ({ k: 25, mode: 'single', n }))
    const c2 = concludeHooke(four, 25, 'single', false)
    expect(c2.enough).toBe(true)
    expect(c2.done).toBe(false)
    expect(c2.hint).toContain('作 F-x 图像')
    // 并联的 4 组记录不能让单弹簧组合通过闸门
    const parRecs = [1, 2, 3, 4].map((n) => ({ k: 25, mode: 'parallel', n }))
    expect(concludeHooke(parRecs, 25, 'single', true).done).toBe(false)
    const c3 = concludeHooke(parRecs, 25, 'parallel', true)
    expect(c3.done).toBe(true)
    expect(c3.valid).toBe(4)
    expect(c3.fit.slope).toBeCloseTo(50, 6)
    expect(c3.okText).toContain('k₁ + k₂')
    expect(c3.lines[1]).toContain('k_eff = k₁ + k₂ = 50 N/m')
    const c4 = concludeHooke(four, 25, 'single', true)
    expect(c4.okText).toContain('成正比')
    expect(c4.lines[3]).toContain('R² = 1.0000')
  })

  it('csvFor：表头含模式 / 等效 k / x(m) / F/x，行数与数值正确', () => {
    const recs = [{ k: 25, mode: 'single', n: 1 }, { k: 25, mode: 'parallel', n: 2 }]
    const lines = csvFor(recs).trim().split('\n')
    expect(lines.length).toBe(3)
    expect(lines[0]).toContain('模式')
    expect(lines[0]).toContain('等效劲度系数k_eff(N/m)')
    expect(lines[1]).toBe('1,单弹簧,25,25,1,0.50,9.00,2.00,0.0200,25.0')
    expect(lines[2]).toBe('2,双弹簧并联,25,50,2,1.00,9.00,2.00,0.0200,50.0')
  })
})