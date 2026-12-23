import { describe, it, expect } from 'vitest'
import { CFG } from '../engine/electricLab.js'
import { BULB, BULB_RATED, bulbR, bulbAt, solveSeries, r1ForVoltage, litGrade, measurePoints } from './bulbPowerModel.js'

describe('bulbPowerModel 灯丝模型（2.5 V 0.3 A 小灯泡）', () => {
  it('额定点：2.5 V → R = 8.335 Ω → I ≈ 0.300 A → P ≈ 0.75 W', () => {
    expect(BULB.UN).toBe(2.5)
    expect(bulbR(2.5)).toBeCloseTo(8.3351, 3)
    expect(BULB_RATED.I).toBeCloseTo(0.2999, 4)
    expect(BULB_RATED.P).toBeCloseTo(0.7498, 4)
    expect(BULB_RATED.P.toFixed(2)).toBe('0.75')
  })

  it('灯丝电阻随电压（温度）升高而变大，单调递增', () => {
    expect(bulbR(0)).toBe(BULB.R_MIN)
    expect(bulbR(1.0)).toBeCloseTo(4.20, 2)
    expect(bulbR(2.0)).toBeCloseTo(7.0537, 3)
    expect(bulbR(2.5)).toBeCloseTo(8.3351, 3)
    expect(bulbR(2.8)).toBeCloseTo(9.0724, 3)
    expect(bulbR(0.5)).toBeLessThan(bulbR(1.5))
    expect(bulbR(1.5)).toBeLessThan(bulbR(2.5))
    expect(bulbR(2.5)).toBeLessThan(bulbR(3.0))
  })

  it('bulbAt：U = 2.0 V → I ≈ 0.2835 A、P ≈ 0.567 W；U = 2.8 V → I ≈ 0.309 A、P ≈ 0.864 W', () => {
    const a = bulbAt(2.0)
    const b = bulbAt(2.8)
    expect(a.I).toBeCloseTo(0.2835, 4)
    expect(a.P).toBeCloseTo(0.5671, 4)
    expect(b.I).toBeCloseTo(0.3086, 4)
    expect(b.P).toBeCloseTo(0.8642, 4)
    expect(a.P).toBeLessThan(BULB_RATED.P)
    expect(BULB_RATED.P).toBeLessThan(b.P)
  })
})

describe('bulbPowerModel 串联回路（E = CFG.VS.V，r = CFG.VS.r，R_A = CFG.AMM_R，R₁ ≤ CFG.RHEO_MAX）', () => {
  it('起点（滑片最右，R₁ = RHEO_MAX 保护位）：U ≈ 0.756 V、I ≈ 0.222 A、P ≈ 0.168 W', () => {
    const s = solveSeries(CFG, CFG.RHEO_MAX)
    expect(s.U).toBeCloseTo(0.7564, 3)
    expect(s.I).toBeCloseTo(0.2219, 3)
    expect(s.P).toBeCloseTo(0.1679, 3)
  })

  it('KVL 自洽：E = U + I·(R₁ + r + R_A)（R₁ = 0 / 1.557 / 3.417 / 10）', () => {
    for (const R1 of [0, 1.557, 3.417, 10]) {
      const s = solveSeries(CFG, R1)
      expect(s.U + s.I * (R1 + CFG.VS.r + CFG.AMM_R)).toBeCloseTo(CFG.VS.V, 6)
      expect(s.I).toBeCloseTo(s.U / bulbR(s.U), 9)
      expect(s.P).toBeCloseTo(s.U * s.I, 9)
    }
  })

  it('r1ForVoltage 反解并回代：2.5 V → R₁ ≈ 1.557 Ω；2.0 V → 3.417 Ω；2.8 V → 0.538 Ω；≥ E 不可达', () => {
    expect(r1ForVoltage(CFG, 2.5)).toBeCloseTo(1.557, 2)
    expect(r1ForVoltage(CFG, 2.0)).toBeCloseTo(3.417, 2)
    expect(r1ForVoltage(CFG, 2.8)).toBeCloseTo(0.538, 2)
    expect(r1ForVoltage(CFG, 3.0)).toBeNull()
    expect(r1ForVoltage(CFG, 3.1)).toBeNull()
    expect(r1ForVoltage(CFG, 0)).toBeNull()
  })

  it('三个测量点（2.5 → 2.0 → 2.8 V）：U/I/P/R 全部自洽，且 R₁ 在滑变 0 ~ RHEO_MAX 内', () => {
    const P = measurePoints(CFG)
    expect(P.length).toBe(3)
    expect(P[0].U).toBeCloseTo(2.5, 3)
    expect(P[1].U).toBeCloseTo(2.0, 3)
    expect(P[2].U).toBeCloseTo(2.8, 3)
    expect(P[0].I).toBeCloseTo(0.2999, 3)
    expect(P[1].I).toBeCloseTo(0.2835, 3)
    expect(P[2].I).toBeCloseTo(0.3086, 3)
    expect(P[0].P).toBeCloseTo(0.7498, 3)
    expect(P[1].P).toBeCloseTo(0.5671, 3)
    expect(P[2].P).toBeCloseTo(0.8642, 3)
    // 灯丝电阻：越亮（U 越大）越大，三次各不相同 → 不能求平均
    expect(P[1].R).toBeCloseTo(7.0537, 2)
    expect(P[0].R).toBeCloseTo(8.3351, 2)
    expect(P[2].R).toBeCloseTo(9.0724, 2)
    expect(P[1].R).toBeLessThan(P[0].R)
    expect(P[0].R).toBeLessThan(P[2].R)
    // 滑片位置 0 ~ 1（0 = 最左 R₁ = 0；1 = 最右 R₁ = RHEO_MAX）
    for (const p of P) {
      expect(p.reachable).toBe(true)
      expect(p.R1).toBeGreaterThan(0)
      expect(p.R1).toBeLessThan(CFG.RHEO_MAX)
      expect(p.r).toBeGreaterThan(0)
      expect(p.r).toBeLessThan(1)
      // 回代自洽：KVL
      expect(p.U + p.I * (p.R1 + CFG.VS.r + CFG.AMM_R)).toBeCloseTo(CFG.VS.V, 3)
    }
    expect(P[1].r).toBeGreaterThan(P[0].r)   // 2.0 V 比 2.5 V 接入电阻大（滑片更靠右）
    expect(P[2].r).toBeLessThan(P[0].r)   // 2.8 V 比 2.5 V 接入电阻小（滑片更靠左）
  })

  it('全程量程自检：U ≤ U(R₁=0) ≈ 2.966 V < VOLT_FS 3.0 V；I ≤ 0.313 A < AMM_FS 0.6 A', () => {
    const maxS = solveSeries(CFG, 0)
    expect(maxS.U).toBeCloseTo(2.9656, 3)
    expect(maxS.I).toBeCloseTo(0.3131, 3)
    expect(maxS.P).toBeCloseTo(0.9286, 3)
    expect(maxS.U).toBeLessThan(CFG.VOLT_FS)
    expect(maxS.I).toBeLessThan(CFG.AMM_FS)
    // 额定 2.5 V 在 3 V 电池 + ≤10 Ω 滑变的可达范围内（R₁ = 1.557 Ω ∈ [0, 10]）
    expect(r1ForVoltage(CFG, 2.5)).toBeGreaterThan(0)
    expect(r1ForVoltage(CFG, 2.5)).toBeLessThan(CFG.RHEO_MAX)
  })

  it('亮度分级：不发光 / 很暗 / 较暗 / 正常发光 / 偏亮', () => {
    expect(litGrade(0)).toBe('不发光')
    expect(litGrade(0.168)).toBe('很暗')
    expect(litGrade(0.567)).toBe('较暗')
    expect(litGrade(0.75)).toBe('正常发光')
    expect(litGrade(0.864)).toBe('偏亮')
  })

  it('不能求平均：三次功率的平均 0.727 W 既不是额定功率，也不对应任何一个状态', () => {
    const P = measurePoints(CFG)
    const avg = (P[0].P + P[1].P + P[2].P) / 3
    expect(avg).toBeCloseTo(0.727, 3)
    expect(avg).not.toBeCloseTo(BULB_RATED.P, 2)
    expect(P[0].P).toBeCloseTo(BULB_RATED.P, 3)
    expect(Math.abs(P[0].Ut - BULB.UN)).toBeLessThan(1e-9)
  })
})