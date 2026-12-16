import { describe, expect, it } from 'vitest'
import {
  GAS, PROCESSES, ROWS, STOP_T, U0, CHART_UT, stateAt, utPoint,
  adiabaticV, adiabaticT, isothermalW, pOf, uOfT, kToC,
} from './thermoFirstModel'

describe('热力学第一定律物理模型', () => {
  it('初态：27 ℃（300 K）、600 mL、100 kPa、U = 90 J', () => {
    expect(GAS.T0).toBe(300)
    expect(kToC(GAS.T0)).toBe(27)
    const s0 = stateAt('adiabatic', 0)
    expect(s0).toMatchObject({ T: 300, t: 27, V: 600, p: 100, U: 90, Q: 0, W: 0, dU: 0 })
    expect(U0).toBe(90)
    for (const p of PROCESSES) expect(stateAt(p, 0).T).toBe(300)
  })

  it('四个过程各有 6 组数据，逐行严格满足 ΔU = Q + W，且读数都在传感器量程内', () => {
    for (const p of PROCESSES) {
      const rows = ROWS[p]
      expect(rows, p).toHaveLength(6)
      expect(rows[0]).toMatchObject({ no: 1, T: 300, t: 27, Q: 0, W: 0, dU: 0 })
      for (const r of rows) {
        expect(r.ok, `${p}#${r.no}`).toBe(true)
        expect(r.sum, `${p}#${r.no}`).toBe(r.Q + r.W)
        expect(r.sum, `${p}#${r.no}`).toBe(r.dU)
        expect(r.t).toBeGreaterThanOrEqual(GAS.tSensorMin)
        expect(r.t).toBeLessThanOrEqual(GAS.tSensorMax)
        expect(r.p).toBeGreaterThan(0)
        expect(r.p).toBeLessThanOrEqual(GAS.pSensorMax)
        expect(r.p).toBeCloseTo(pOf(r.T, stateAt(p, r.k).V), 0)
      }
    }
    expect(STOP_T).toEqual([300, 320, 340, 360, 380, 400])
  })

  it('① 绝热压缩：Q = 0，ΔU = W > 0，满足 T·V^(γ−1) = 恒量（γ = 5/3）', () => {
    const rows = ROWS.adiabatic
    for (const r of rows) {
      expect(r.Q).toBe(0)
      expect(r.W).toBe(r.dU)
      expect(r.W).toBeGreaterThanOrEqual(0)
    }
    expect(rows[5]).toMatchObject({ T: 400, t: 127, V: 390, Q: 0, W: 30, dU: 30 })
    // 绝热不变量（读数 V 取整到 1 mL，允许 < 0.1 % 的取整误差）
    const inv = 300 * Math.pow(0.6, 2 / 3)
    for (const r of rows) {
      expect(r.T * Math.pow(r.V / 1000, GAS.gamma - 1)).toBeCloseTo(inv, 0)
    }
    // 绝热可逆功 W = (p2V2 − p1V1)/(γ−1) 与 ΔU = 30 J 一致
    const s = stateAt('adiabatic', 5)
    expect((s.p * s.V / 1000 - 100 * 0.6) / (GAS.gamma - 1)).toBeCloseTo(30, 4)
    // 往返函数互逆
    expect(adiabaticT(adiabaticV(400))).toBeCloseTo(400, 6)
  })

  it('② 等容加热：W = 0，ΔU = Q，V 不变，p/T 恒量', () => {
    const rows = ROWS.isochoric
    for (const r of rows) {
      expect(r.W).toBe(0)
      expect(r.Q).toBe(r.dU)
      expect(r.V).toBe(600)
      expect(r.p / r.T).toBeCloseTo(100 / 300, 2)
    }
    expect(rows[5]).toMatchObject({ T: 400, t: 127, V: 600, Q: 30, W: 0, dU: 30 })
    expect(rows[5].p).toBe(133)          // 133.3 kPa
  })

  it('③ 等压膨胀：p = 100 kPa 不变，W = −pΔV = −20 J，Q = 50 J，ΔU = 30 J', () => {
    const rows = ROWS.isobaric
    for (const r of rows) {
      expect(r.p).toBe(100)
      expect(r.W).toBeLessThanOrEqual(0)
      expect(r.dU).toBe(r.Q + r.W)
      expect(r.V / r.T).toBeCloseTo(2.0, 4)          // V/T = 2.0 mL/K 恒量
    }
    expect(rows[5]).toMatchObject({ T: 400, V: 800, p: 100, Q: 50, W: -20, dU: 30 })
    // 气体对外做功 = pΔV
    const s = stateAt('isobaric', 5)
    expect(s.p * (s.V - GAS.V0) / 1000).toBeCloseTo(20, 6)
    expect(s.W).toBeCloseTo(-20, 6)
  })

  it('④ 等温压缩：T 不变、ΔU = 0、Q = −W < 0，W = nRT·ln(V0/V) 取整一致', () => {
    const rows = ROWS.isothermal
    for (const r of rows) {
      expect(r.T).toBe(300)
      expect(r.t).toBe(27)
      expect(r.dU).toBe(0)
      expect(r.Q + r.W).toBe(0)
      expect(r.Q).toBeLessThanOrEqual(0)
      expect(r.p * r.V / 1000).toBeCloseTo(0.2 * 300, 0)  // pV = nRT = 60 J 恒量（p 取整到 kPa 的误差内）
      const exact = isothermalW(r.V)
      expect(Math.abs(r.W - exact)).toBeLessThanOrEqual(0.5)
    }
    expect(rows.map(r => r.V)).toEqual([600, 540, 480, 420, 360, 300])
    expect(rows.map(r => r.W)).toEqual([0, 6, 13, 21, 31, 42])
    expect(rows[5]).toMatchObject({ V: 300, p: 200, Q: -42, W: 42, dU: 0 })
  })

  it('Tab1 三步与 Tab2 同一终点：①绝热 ②等容 ③等压 都从 27 ℃ 升到 127 ℃，内能都增加 30 J', () => {
    for (const p of ['adiabatic', 'isochoric', 'isobaric']) {
      const end = stateAt(p, 5)
      expect(end.T).toBe(400)
      expect(end.dU).toBeCloseTo(30, 6)
      expect(end.Q + end.W).toBeCloseTo(end.dU, 9)
    }
    // 做功与热传递改变内能是等效的：① W = 30 J、② Q = 30 J，ΔU 相同
    expect(stateAt('adiabatic', 5).W).toBeCloseTo(30, 6)
    expect(stateAt('isochoric', 5).Q).toBeCloseTo(30, 6)
  })

  it('连续 k 与停靠位一致：stateAt(p, k) 在整数 k 处与 ROWS 取整一致', () => {
    for (const p of PROCESSES) {
      for (let k = 0; k < 6; k++) {
        const st = stateAt(p, k)
        const r = ROWS[p][k]
        expect(Math.round(st.T)).toBe(r.T)
        expect(Math.round(st.V)).toBe(r.V)
        expect(Math.round(st.Q)).toBe(r.Q)
        expect(Math.round(st.W)).toBe(r.W)
        expect(Math.round(st.dU)).toBe(r.dU)
      }
    }
  })

  it('U–T 图像：U = 0.30T 过原点，6 组点都落在直线上', () => {
    expect(CHART_UT.curve(0)).toBe(0)
    expect(uOfT(300)).toBe(90)
    expect(uOfT(400)).toBe(120)
    for (const p of ['adiabatic', 'isochoric', 'isobaric']) {
      for (const r of ROWS[p]) {
        const pt = utPoint(r)
        expect(pt.y).toBeCloseTo(CHART_UT.curve(pt.x), 9)
        expect(pt.y).toBeCloseTo(0.3 * pt.x, 9)
      }
    }
  })
})