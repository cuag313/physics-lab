import { describe, it, expect } from 'vitest'
import {
  PLANS, SOLVED, TOL_PCT, TOL_DEG, MIN_PLANS, readingN, solvePlan, solvedFor,
  recordFor, hasPlanRecord, addRecord, concludePara, fmtF, fmtFp, fmtPct,
} from './parallelogramModel'

const near = (a, b, eps = 1e-6) => expect(Math.abs(a - b)).toBeLessThan(eps)

describe('parallelogramModel', () => {
  it('方案 A：3.0 N 与 4.0 N 互成 90° → 合力 5.00 N，竖直向下（3-4-5）', () => {
    const s = solvePlan('A')
    near(s.F, 5.0, 1e-9)
    near(s.Fc, 5.0, 1e-9)
    near(s.alpha1, 53.13010235, 1e-6) // F₁ 左偏竖直线 53.13°
    near(s.alpha2, 36.86989765, 1e-6) // F₂ 右偏竖直线 36.87°
    near(s.alpha1 + s.alpha2, 90, 1e-9)
    expect(s.Fp).toBe(5.0)
    expect(s.relPct).toBe(0)
    expect(s.ok).toBe(true)
  })

  it('水平分量恰好抵消、竖直分量等于合力（三方案通用）', () => {
    for (const s of SOLVED) {
      const x1 = s.F1 * s.d1.x
      const x2 = s.F2 * s.d2.x
      near(x1 + x2, 0, 1e-9)
      near(s.F1 * s.d1.y + s.F2 * s.d2.y, s.F, 1e-9)
      expect(s.d1.y).toBeGreaterThan(0) // 指向下方
      expect(s.d2.y).toBeGreaterThan(0)
      expect(s.d1.x).toBeLessThan(0) // F₁ 向左
      expect(s.d2.x).toBeGreaterThan(0) // F₂ 向右
      expect(s.dF.x).toBe(0)
      expect(s.dF.y).toBe(1)
    }
  })

  it('方案 B：2.5 N ×2 互成 60° → 合力 2.5√3 ≈ 4.330 N，实测读数 4.3 N（误差 0.69%）', () => {
    const s = solvePlan('B')
    near(s.F, 2.5 * Math.sqrt(3), 1e-9)
    near(s.alpha1, 30, 1e-9)
    near(s.alpha2, 30, 1e-9)
    expect(s.Fp).toBe(4.3)
    near(s.relPct, 0.6957, 1e-3)
    expect(s.relPct).toBeLessThanOrEqual(TOL_PCT)
    expect(s.ok).toBe(true)
  })

  it('方案 C：2.0 N 与 3.0 N 互成 90° → 合力 √13 ≈ 3.606 N，实测 3.6 N', () => {
    const s = solvePlan('C')
    near(s.F, Math.sqrt(13), 1e-9)
    near(s.alpha1, 56.30993247, 1e-6)
    near(s.alpha2, 33.69006753, 1e-6)
    expect(s.Fp).toBe(3.6)
    expect(s.relPct).toBeLessThan(1)
    expect(s.ok).toBe(true)
  })

  it('所有方案读数都在 0–5 N 量程内，读数按 0.1 N 取整', () => {
    for (const s of SOLVED) {
      expect(s.F1).toBeGreaterThan(0)
      expect(s.F1).toBeLessThanOrEqual(5)
      expect(s.F2).toBeLessThanOrEqual(5)
      expect(s.Fp).toBeLessThanOrEqual(5)
      expect(readingN(4.3301)).toBe(4.3)
      expect(readingN(3.6055)).toBe(3.6)
      expect(readingN(5.0)).toBe(5.0)
      expect(s.dTheta).toBeLessThanOrEqual(TOL_DEG)
    }
    expect(PLANS.map((p) => p.id)).toEqual(['A', 'B', 'C'])
  })

  it('记录按方案去重；结论闸门要求 ≥ 2 个不同方案', () => {
    expect(MIN_PLANS).toBe(2)
    expect(concludePara([]).done).toBe(false)
    let rec = []
    let r = addRecord(rec, recordFor('A'))
    rec = r.records
    expect(r.added).toBe(true)
    expect(hasPlanRecord(rec, 'A')).toBe(true)
    // 同方案重复记录不重复计数
    r = addRecord(rec, recordFor('A'))
    expect(r.added).toBe(false)
    expect(rec.length).toBe(1)
    expect(concludePara(rec).done).toBe(false)
    expect(concludePara(rec).hint).toContain('2 个不同方案')
    // 第二个方案
    r = addRecord(rec, recordFor('B'))
    rec = r.records
    expect(r.added).toBe(true)
    const c = concludePara(rec)
    expect(c.done).toBe(true)
    expect(c.enough).toBe(true)
    expect(c.count).toBe(2)
    expect(c.okText).toContain('验证了力的平行四边形定则')
    expect(c.okText).toContain('大小相等、方向相同')
    expect(c.lines.join(' ')).toContain('方案 A')
    expect(c.lines.join(' ')).toContain('方案 B')
  })

  it('不成功的记录不计入闸门', () => {
    const bad = { ...recordFor('A'), ok: false, relPct: 9.9 }
    expect(concludePara([bad, recordFor('B')]).count).toBe(1)
    expect(concludePara([bad, recordFor('B')]).done).toBe(false)
  })

  it('格式化与查找', () => {
    expect(solvedFor('Z').id).toBe('A')
    expect(fmtF(5)).toBe('5.00 N')
    expect(fmtFp(5)).toBe('5.0 N')
    expect(fmtPct(0.6957)).toBe('0.7%')
  })
})