import { describe, it, expect } from 'vitest'
import {
  BULB, E, RHEO_MAX, R_A, R_V, RATED, COLD_R, DIV_MAX, LIMIT_MIN, LIMIT_MAX,
  POINTS, FIXED_R, TARGETS, bulbAt, solveDivider, ratioForU, solveLimit, ratioForULimit,
  dividerU, fixedI,
} from './bulbIVCurveModel.js'

/* 测绘小灯泡伏安特性曲线 · 物理口径单测
 * 口径：E = 3.00 V、r = 0.1 Ω；滑变 20 Ω 2 A；灯 2.5 V 0.3 A（R0 = 1.20 Ω）；
 *      A 表 0.6 A 档（0.1 Ω，外接串在灯支路）；V 表 3 V 档（3 kΩ，只并灯两端）
 */
describe('bulbIVCurveModel 灯丝模型', () => {
  it('额定点 2.5 V：I ≈ 0.300 A、R ≈ 8.33 Ω、P ≈ 0.75 W', () => {
    expect(RATED.U).toBe(BULB.Ur)
    expect(RATED.I).toBeCloseTo(0.3, 3)
    expect(RATED.R).toBeCloseTo(8.33, 2)
    expect(RATED.P).toBeCloseTo(0.75, 2)
    expect(COLD_R).toBe(1.2)
  })

  it('U = 0 时 I = 0、R = 冷态电阻（不出负值）', () => {
    const z = bulbAt(0)
    expect(z.I).toBe(0)
    expect(z.R).toBe(COLD_R)
    expect(z.P).toBe(0)
  })

  it('灯丝电阻随电压单调递增（温度效应）', () => {
    const us = [0.2, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0]
    const rs = us.map((u) => bulbAt(u).R)
    for (let i = 1; i < rs.length; i += 1) expect(rs[i]).toBeGreaterThan(rs[i - 1])
  })
})

describe('bulbIVCurveModel 分压回路（滑变三端）', () => {
  it('滑片在 A 端：灯压严格 0 V（这就是「分压能从 0 起调」的物理根据）', () => {
    expect(solveDivider(0, true).U).toBe(0)
    expect(solveDivider(0.002, true).U).toBe(0)
  })

  it('滑片推到 B 端：灯压 ≈ 2.93 V（超额定 17%），电流 ≈ 0.30 A', () => {
    expect(DIV_MAX.U).toBeCloseTo(2.925, 2)
    expect(DIV_MAX.I).toBeCloseTo(0.3005, 3)
    expect(DIV_MAX.U).toBeGreaterThan(BULB.Ur)
    expect(DIV_MAX.U / BULB.Ur).toBeCloseTo(1.17, 2)
  })

  it('灯压随滑片比单调递增，且断开开关时为 0', () => {
    let prev = -1
    for (let r = 0; r <= 1.0001; r += 0.05) {
      const u = solveDivider(r, true).U
      expect(u).toBeGreaterThanOrEqual(prev)
      prev = u
    }
    expect(solveDivider(0.9, false).U).toBe(0)
  })

  it('ratioForU 反解：给 2.5 V 得到滑片比 ≈ 0.95，再正解回去误差 < 2 mV', () => {
    const ratio = ratioForU(BULB.Ur)
    expect(ratio).toBeCloseTo(0.9504, 3)
    expect(dividerU(ratio)).toBeCloseTo(BULB.Ur, 3)
    expect(ratioForU(1.0)).toBeLessThan(ratioForU(2.0))
  })
})

describe('bulbIVCurveModel 限流回路（对照口径：Tab1 ② 红虚线用，台面不用）', () => {
  it('串满 20 Ω 时灯压仍 ≈ 0.203 V —— 限流测不到 0 V 附近', () => {
    expect(LIMIT_MIN.U).toBeCloseTo(0.2032, 3)
    expect(LIMIT_MIN.U).toBeGreaterThan(0.1)
    expect(LIMIT_MIN.R).toBeCloseTo(1.468, 2)
  })

  it('串 0 Ω 时灯压 ≈ 2.94 V（比电池电动势略低，内阻 + 电流表分压）', () => {
    expect(LIMIT_MAX.U).toBeCloseTo(2.9393, 2)
    expect(LIMIT_MAX.U).toBeLessThan(E)
  })

  it('限流下限 0.203 V 明显高于分压可到的 0 V（教学对照的关键数字）', () => {
    expect(LIMIT_MIN.U).toBeGreaterThan(solveDivider(0.05, true).U)
    expect(ratioForULimit(0.5)).toBeGreaterThan(0)
  })
})

describe('bulbIVCurveModel 8 个测量点（U 目标 / 反解滑片比 / I / R）', () => {
  it('点数与目标电压一致：0.2 → 2.3 V，每 0.3 V 一点', () => {
    expect(POINTS.length).toBe(8)
    expect(TARGETS).toEqual([0.2, 0.5, 0.8, 1.1, 1.4, 1.7, 2.0, 2.3])
    POINTS.forEach((p, i) => {
      expect(p.U).toBeCloseTo(TARGETS[i], 2)
      expect(p.ratio).toBeGreaterThan(0)
      expect(p.ratio).toBeLessThan(1)
    })
  })

  it('首点 0.20 V / 0.134 A / 1.49 Ω，末点 2.30 V / 0.295 A / 7.81 Ω', () => {
    expect(POINTS[0].I).toBeCloseTo(0.1342, 3)
    expect(POINTS[0].R).toBeCloseTo(1.491, 2)
    expect(POINTS[7].I).toBeCloseTo(0.2945, 3)
    expect(POINTS[7].R).toBeCloseTo(7.809, 2)
  })

  it('I 与 R 都随电压单调增（曲线向下弯、R–U 上扬）', () => {
    for (let i = 1; i < POINTS.length; i += 1) {
      expect(POINTS[i].I).toBeGreaterThan(POINTS[i - 1].I)
      expect(POINTS[i].R).toBeGreaterThan(POINTS[i - 1].R)
      /* 斜率递减：ΔI 逐段变小 = 曲线下弯 */
      if (i >= 2) {
        const d1 = POINTS[i - 1].I - POINTS[i - 2].I
        const d2 = POINTS[i].I - POINTS[i - 1].I
        expect(d2).toBeLessThan(d1)
      }
    }
  })

  it('8 Ω 定值电阻对照：I = U/8 是严格直线（过原点、斜率恒定）', () => {
    expect(FIXED_R).toBe(8)
    expect(fixedI(0)).toBe(0)
    expect(fixedI(2.4)).toBeCloseTo(0.3, 6)
    const k1 = fixedI(0.8) - fixedI(0.4)
    const k2 = fixedI(2.4) - fixedI(2.0)
    expect(k2).toBeCloseTo(k1, 9)
    /* 同一电压下灯的电流小于 8 Ω（2.5 V 时 8.33 Ω > 8 Ω） */
    expect(bulbAt(2.5).I).toBeLessThan(fixedI(2.5))
  })

  it('电表量程覆盖全部读数（0.6 A / 3 V 档留一半以上余量）', () => {
    const iMax = Math.max(...POINTS.map((p) => p.I), DIV_MAX.I)
    expect(iMax).toBeLessThan(0.6 * 0.75)
    expect(DIV_MAX.U).toBeLessThan(3 * 0.99)
    expect(R_A).toBeLessThan(0.2)
    /* 电压表内阻是灯丝电阻的百倍以上 ⇒ 外接分流误差 < 1% */
    expect(R_V).toBeGreaterThan(100 * Math.max(...POINTS.map((p) => p.R)))
    expect(RHEO_MAX).toBe(20)
  })

  it('限流接法（对照口径）最低也有 0.20 V ⇒ 这就是「必须分压」的量化依据', () => {
    const lo = solveLimit(1, true)
    expect(lo.U).toBeGreaterThan(0.2)
    expect(lo.U).toBeCloseTo(0.2032, 4)
    expect(lo).toMatchObject({ U: expect.any(Number), I: expect.any(Number), R: expect.any(Number) })
    /* 限流两头都不合教材：下限 0.203 V（到不了 0）、上限 2.939 V（只比电源略低） */
    expect(LIMIT_MIN.U).toBeCloseTo(0.2032, 4)
    expect(solveLimit(0, true).U).toBeCloseTo(2.9393, 4)
    /* 分压才有 0 V 起点（滑片在 A 端），限流永远做不到 */
    expect(solveDivider(0, true).U).toBe(0)
  })
})