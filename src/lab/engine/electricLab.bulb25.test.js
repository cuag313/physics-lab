/**
 * electricLab.bulb25.test.js — gated 非线性 2.5 V 灯泡（bulbModel:'2v5'）回归
 *
 * 只给 BulbPowerScene 的 Tab2 用（<BuilderSVG bulbPreset="2v5" />）：灯丝电阻 R(U) = max(1.9, 4.20·U^0.748)，
 * 走 solveCircuit 的 R(U) 不动点迭代；不写 bulbModel 的普通灯泡仍是 5 Ω 恒定电阻（3 V 口径）。
 * 要求与 scenes/bulbPowerModel.js 的 solveSeries 一致（误差 < 0.5%）。
 */
import { describe, expect, it } from 'vitest'
import { solveCircuit, CFG, bulbR25 } from './electricLab'
import { solveSeries, r1ForVoltage, BULB_RATED, bulbR } from '../scenes/bulbPowerModel'

const series25 = (f) =>
  solveCircuit(
    [{ id: 1, type: 'battery' }, { id: 2, type: 'rheostat', f }, { id: 3, type: 'bulb', bulbModel: '2v5', ratedP: CFG.BULB25_RATED }],
    [
      { id: 1, a: '1:p', b: '2:bl' },
      { id: 2, a: '2:tr', b: '3:a' },
      { id: 3, a: '3:b', b: '1:n' },
    ])

describe('bulbR25 与 bulbPowerModel.bulbR 同源', () => {
  it('关键电压点一致（0 V / 1 V / 2.5 V / 3 V）', () => {
    for (const u of [0, 0.5, 1, 2, 2.5, 2.8, 3]) {
      expect(bulbR25(u)).toBeCloseTo(bulbR(u), 10)
    }
  })
  it('额定点 2.5 V → R ≈ 8.335 Ω', () => {
    expect(bulbR25(2.5)).toBeCloseTo(8.335, 2)
    expect(BULB_RATED.P).toBeCloseTo(0.7498, 3)
  })
})

describe('2.5 V 灯泡在引擎里的工作点（R1 = 0 / 2 / 4 / 10 Ω）', () => {
  for (const R1 of [0.2, 2, 4, 10]) {
    it(`R1 = ${R1} Ω 与 solveSeries 一致（误差 < 0.5%）`, () => {
      const ref = solveSeries(CFG, R1)
      const out = series25(R1 / CFG.RHEO_MAX)[3]
      const I = Math.abs(out._I)
      const U = I * out._R
      const P = out._P
      expect(Number.isFinite(U)).toBe(true)
      expect(U).toBeGreaterThan(0)
      expect(Math.abs(U - ref.U) / ref.U).toBeLessThan(0.005)
      expect(Math.abs(I - ref.I) / ref.I).toBeLessThan(0.005)
      expect(Math.abs(P - ref.P) / ref.P).toBeLessThan(0.005)
      // 输出电阻就是收敛后的 R(U)，不是常量
      expect(out._R).toBeCloseTo(bulbR25(U), 2)
      expect(out._rated).toBeCloseTo(CFG.BULB25_RATED, 6)
    })
  }

  it('额定点：滑变调 r1ForVoltage(2.5) 时 U ≈ 2.50 V、I ≈ 0.300 A、P ≈ 0.75 W', () => {
    const R1 = r1ForVoltage(CFG, 2.5)
    expect(R1).toBeGreaterThan(0)
    const out = series25(R1 / CFG.RHEO_MAX)[3]
    const U = Math.abs(out._I) * out._R
    expect(U).toBeCloseTo(2.5, 1)
    expect(Math.abs(out._I)).toBeCloseTo(0.3, 2)
    expect(out._P).toBeCloseTo(0.7498, 2)
  })

  it('灯丝电阻随电压升高而变大（2.0 V 点比 2.5 V 点电阻小）', () => {
    const R1 = r1ForVoltage(CFG, 2.0)
    const out = series25(R1 / CFG.RHEO_MAX)[3]
    const U = Math.abs(out._I) * out._R
    expect(U).toBeCloseTo(2.0, 1)
    expect(out._R).toBeLessThan(BULB_RATED.R - 0.5)
  })
})

describe('未指定 bulbModel 的灯泡不受影响（传统 5 Ω / 3 V 口径）', () => {
  it('电池组 + 5 Ω 灯泡：I = 3/(5+0.1)、_rated = 1.8 W', () => {
    const out = solveCircuit(
      [{ id: 1, type: 'battery' }, { id: 2, type: 'bulb' }],
      [{ id: 1, a: '1:p', b: '2:a' }, { id: 2, a: '2:b', b: '1:n' }])
    expect(out[2]._I).toBeCloseTo(3 / (CFG.BULB_R + CFG.VS.r), 6)
    expect(out[2]._R).toBe(CFG.BULB_R)
    expect(out[2]._rated).toBeCloseTo(CFG.BULB_RATED, 6)
  })
})