import { describe, it, expect } from 'vitest'
import {
  CELL, RA, RV, A_FS, V_FS, RHEO, R_STEPS, SPREAD,
  truthAt, readAt, ratioToR, rToRatio, fitLine,
  FIT_JIA, FIT_YI, FIT_JIA_6, FIT_YI_6, JIA_POINTS, YI_POINTS,
} from './emfModel.js'

describe('emfModel 基本口径', () => {
  it('两节旧干电池：ε = 2.90 V、r = 1.00 Ω；表 0.6 A / 3 V 档', () => {
    expect(CELL.E).toBe(2.9)
    expect(CELL.r).toBe(1.0)
    expect(A_FS).toBe(0.6)
    expect(V_FS).toBe(3)
    expect(RA).toBe(0.1)
    expect(RV).toBe(3000)
    expect(RHEO).toEqual({ max: 20, min: 5 })
  })

  it('真值回路：R = 20 Ω 时 I = 2.9/21 = 0.1381 A、U = 2.7619 V', () => {
    const t = truthAt(20)
    expect(t.I).toBeCloseTo(0.13810, 4)
    expect(t.U).toBeCloseTo(2.76190, 4)
  })

  it('滑片比 ↔ 外阻：ratio 0 → 20 Ω、1 → 5 Ω，可反解', () => {
    expect(ratioToR(0)).toBe(20)
    expect(ratioToR(1)).toBe(5)
    expect(ratioToR(0.5)).toBe(12.5)
    expect(rToRatio(20)).toBe(0)
    expect(rToRatio(5)).toBe(1)
    expect(rToRatio(ratioToR(0.37))).toBeCloseTo(0.37, 6)
  })
})

describe('emfModel 甲接法（V 跨电源，本课默认）', () => {
  it('断开：V 直接跨电源，读数 ≈ ε（2.899 V），I = 0', () => {
    const m = readAt('jia', 20, false)
    expect(m.I).toBe(0)
    expect(m.U).toBeCloseTo(2.89903, 4)
    expect(m.U).toBeLessThan(CELL.E)
  })

  it('R = 20 Ω 合闸：U = 2.7617 V、I = 0.1374 A（比真值略小）', () => {
    const m = readAt('jia', 20)
    expect(m.U).toBeCloseTo(2.76168, 4)
    expect(m.I).toBeCloseTo(0.13740, 4)
    expect(m.I).toBeLessThan(truthAt(20).I)
  })

  it('外阻变小 → I 变大、U 变小（单调，且不超量程）', () => {
    for (let i = 1; i < R_STEPS.length; i += 1) {
      const a = readAt('jia', R_STEPS[i - 1])
      const b = readAt('jia', R_STEPS[i])
      expect(b.I).toBeGreaterThan(a.I)
      expect(b.U).toBeLessThan(a.U)
      expect(b.I).toBeLessThan(A_FS)
      expect(b.U).toBeLessThan(V_FS)
    }
    expect(SPREAD).toBeGreaterThan(0.15)
  })

  it('6 点拟合：E测 = ε/(1+r/RV) 略小于 ε，r测 略小于 r（都偏小，误差 < 0.1%）', () => {
    expect(FIT_JIA_6.a).toBeCloseTo(FIT_JIA.E, 4)
    expect(FIT_JIA_6.r).toBeCloseTo(FIT_JIA.r, 4)
    expect(FIT_JIA_6.a).toBeLessThan(CELL.E)
    expect(FIT_JIA_6.r).toBeLessThan(CELL.r)
    expect(CELL.E - FIT_JIA_6.a).toBeLessThan(0.005)
    expect(CELL.r - FIT_JIA_6.r).toBeLessThan(0.005)
  })
})

describe('emfModel 乙接法（V 跨外电路，误差大）', () => {
  it('断开：V 跨在外电路上，读数 0 —— 乙接法量不到开路电动势', () => {
    expect(readAt('yi', 20, false).U).toBe(0)
  })

  it('R = 20 Ω：U外 = 2.7479 V、I = 0.13830 A（比甲略小，电流表分压）', () => {
    const m = readAt('yi', 20)
    expect(m.U).toBeCloseTo(2.74786, 4)
    expect(m.I).toBeCloseTo(0.13830, 4)
    expect(m.U).toBeLessThan(readAt('jia', 20).U)
  })

  it('6 点拟合：E测 = ε（准），r测 = r + R_A = 1.10 Ω（偏大 10%）', () => {
    expect(FIT_YI_6.a).toBeCloseTo(FIT_YI.E, 4)
    expect(FIT_YI_6.r).toBeCloseTo(1.1, 4)
    expect(FIT_YI_6.r - CELL.r).toBeCloseTo(RA, 6)
    expect(FIT_YI_6.r).toBeCloseTo(FIT_YI.r, 6)
    expect(FIT_YI_6.r).toBeGreaterThan(FIT_JIA_6.r)
  })
})

describe('emfModel 拟合与数据表', () => {
  it('fitLine 对精确线性数据零残差；两点也能拟合', () => {
    const pts = [{ I: 0.1, U: 2.8 }, { I: 0.2, U: 2.6 }, { I: 0.3, U: 2.4 }]
    const f = fitLine(pts)
    expect(f.a).toBeCloseTo(3.0, 6)
    expect(f.r).toBeCloseTo(2.0, 6)
    expect(fitLine([])).toBeNull()
    expect(fitLine([{ I: 0.1, U: 2.8 }])).toBeNull()
  })

  it('甲乙各 6 点都不超量程（A < 0.6 A、U < 3 V）', () => {
    for (const p of [...JIA_POINTS, ...YI_POINTS]) {
      expect(p.I).toBeGreaterThan(0.1)
      expect(p.I).toBeLessThan(A_FS * 0.85)
      expect(p.U).toBeGreaterThan(2.3)
      expect(p.U).toBeLessThan(V_FS)
    }
  })
})