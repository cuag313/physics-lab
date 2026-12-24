import { describe, it, expect } from 'vitest'
import {
  EI, loopR, emfAt, currentAt, needleAt, pointAt, POINTS, vFromDrag, unitsFromV, dirCase,
} from './electromagneticInductionModel.js'

describe('electromagneticInduction · 口径', () => {
  it('回路总电阻 = 电流计 50 Ω + 导体棒 0.2 Ω', () => {
    expect(EI.R_GALV).toBe(50)
    expect(loopR()).toBeCloseTo(50.2, 6)
  })

  it('ε = B·L·v：0.25 / 0.5 / 1.0 m/s → 10 / 20 / 40 mV', () => {
    expect(emfAt(0.25)).toBeCloseTo(0.010, 6)
    expect(emfAt(0.5)).toBeCloseTo(0.020, 6)
    expect(emfAt(1.0)).toBeCloseTo(0.040, 6)
  })

  it('i = ε/R：0.199 / 0.398 / 0.797 mA（全部不打表）', () => {
    expect(currentAt(0.25) * 1000).toBeCloseTo(0.1992, 3)
    expect(currentAt(0.5) * 1000).toBeCloseTo(0.3984, 3)
    expect(currentAt(1.0) * 1000).toBeCloseTo(0.7968, 3)
    for (const v of EI.SPEEDS) expect(Math.abs(needleAt(v))).toBeLessThan(0.82)
  })

  it('v 加倍 → ε 与 i 都加倍', () => {
    expect(emfAt(0.5) / emfAt(0.25)).toBeCloseTo(2, 6)
    expect(currentAt(0.5) / currentAt(0.25)).toBeCloseTo(2, 6)
  })

  it('静止（v = 0）与沿磁感线上下移动（不切割）→ ε = 0、i = 0', () => {
    expect(emfAt(0)).toBe(0)
    expect(currentAt(0)).toBe(0)
    expect(needleAt(0)).toBe(0)
  })

  it('只改运动方向 → 电流反向', () => {
    expect(emfAt(-0.5)).toBeCloseTo(-0.020, 6)
    expect(currentAt(-0.5)).toBeCloseTo(-currentAt(0.5), 9)
    expect(Math.sign(needleAt(-0.5))).toBe(-1)
  })

  it('只对调磁极（pole = −1）→ 电流反向', () => {
    expect(currentAt(0.5, -1)).toBeCloseTo(-currentAt(0.5, 1), 9)
  })

  it('运动方向与磁极同时改 → 电流方向不变', () => {
    expect(currentAt(-0.5, -1)).toBeCloseTo(currentAt(0.5, 1), 9)
    expect(emfAt(-0.5, -1)).toBeCloseTo(emfAt(0.5, 1), 9)
  })

  it('开关断开：ε 仍在，但 i = 0', () => {
    expect(emfAt(0.5)).toBeCloseTo(0.020, 6)
    expect(currentAt(0.5, 1, false)).toBe(0)
    expect(needleAt(0.5, 1, false)).toBe(0)
  })

  it('pointAt 给出画布/侧栏同源读数', () => {
    const p = pointAt(0.5)
    expect(p.v).toBe(0.5)
    expect(p.emfMv).toBeCloseTo(20, 6)
    expect(p.iMa).toBeCloseTo(0.3984, 3)
    expect(p.pct).toBeCloseTo(39.84, 1)
    expect(p.over).toBe(false)
    expect(p.dir).toBe(1)
  })

  it('三档工作点与 POINTS 一致：19.9% / 39.8% / 79.7% 满偏', () => {
    expect(POINTS.map((p) => Number(p.pct.toFixed(1)))).toEqual([19.9, 39.8, 79.7])
    expect(POINTS.map((p) => Number(p.emfMv.toFixed(0)))).toEqual([10, 20, 40])
  })

  it('画面 1:50 慢放的换算：28 单位/秒 ↔ 1.0 m/s，且有上下限', () => {
    expect(vFromDrag(28)).toBeCloseTo(1.0, 6)
    expect(vFromDrag(14)).toBeCloseTo(0.5, 6)
    expect(vFromDrag(7)).toBeCloseTo(0.25, 6)
    expect(vFromDrag(9999)).toBeCloseTo(EI.V_MAX, 6)
    expect(vFromDrag(-9999)).toBeCloseTo(-EI.V_MAX, 6)
    expect(vFromDrag(0)).toBe(0)
    expect(unitsFromV(0.5)).toBeCloseTo(14, 6)
  })

  it('dirCase 三种组合', () => {
    expect(dirCase(1, 1)).toMatchObject({ sign: 1, why: '都没改', reversed: false })
    expect(dirCase(-1, 1)).toMatchObject({ sign: -1, why: '只改运动方向', reversed: true })
    expect(dirCase(1, -1)).toMatchObject({ sign: -1, why: '只对调磁极', reversed: true })
    expect(dirCase(-1, -1)).toMatchObject({ sign: 1, why: '两者同时改', reversed: false })
  })
})