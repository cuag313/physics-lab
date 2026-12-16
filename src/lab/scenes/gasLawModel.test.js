import { describe, expect, it } from 'vitest'
import {
  BOYLE, BOYLE_C, BOYLE_ROWS, CHARLES, CHARLES_ROWS, CHARLES_K, GAYLUSSAC, GAYLUSSAC_ROWS,
  boyleP, boylePV, cToK, charlesP, gayV, gayVT, CHARTS, boylePoint,
} from './gasLawModel'

describe('气体实验定律物理模型', () => {
  it('玻意耳（等温）：pV 恒为 4.00，且读数全部落在压力表 0~2.0 量程内', () => {
    expect(BOYLE_ROWS).toHaveLength(6)
    for (const r of BOYLE_ROWS) {
      expect(r.V).toBeCloseTo(r.L * BOYLE.S)
      expect(r.p).toBeGreaterThanOrEqual(1.0)
      expect(r.p).toBeLessThanOrEqual(BOYLE.pMax + 1e-9)
      expect(r.p * r.V).toBeCloseTo(BOYLE_C, 1)        // 读数 p 乘回去 3.99~4.01 以内
      expect(r.pV).toBe(4.0)                            // 两位小数下都是 4.00
    }
    expect(BOYLE_ROWS[0]).toMatchObject({ L: 4.0, V: 4.0, p: 1.0 })
    expect(BOYLE_ROWS[5]).toMatchObject({ L: 2.0, V: 2.0, p: 2.0 })
  })

  it('玻意耳：任意活塞位置 pV 都是模型恒量（不超量程）', () => {
    for (let L = BOYLE.LMin; L <= BOYLE.L0 + 1e-9; L += 0.05) {
      expect(boyleP(L) * L * BOYLE.S).toBeCloseTo(BOYLE_C, 1)
    }
    expect(boylePV(3.6)).toBe(4.0)
    expect(boylePV(2.5)).toBe(4.0)
    // p–1/V 图上 6 个点严格落在过原点的直线上、斜率 = pV 恒量
    for (const r of BOYLE_ROWS) {
      const pt = boylePoint(r, 'pInvV')
      expect(pt.y).toBeCloseTo(BOYLE_C * pt.x, 1) // 读数 p 两位小数，与直线偏差 ≤ 0.01
    }
  })

  it('查理（等容）：p/T 恒为 333 Pa/K，水浴温度在传感器量程内且不沸腾', () => {
    expect(CHARLES_ROWS).toHaveLength(6)
    for (const r of CHARLES_ROWS) {
      expect(r.T).toBe(cToK(r.t))
      expect(r.pT).toBe(333)
      expect(r.p * 1e5 / r.T).toBeCloseTo(CHARLES_K, 0)
      expect(r.t).toBeGreaterThanOrEqual(CHARLES.tSensorMin)
      expect(r.t).toBeLessThanOrEqual(Math.min(CHARLES.tSensorMax, 99)) // 水浴不沸腾
      expect(r.p * 1e5 / 1000).toBeLessThan(CHARLES.pSensorMaxKPa)
    }
    expect(CHARLES_ROWS[0]).toMatchObject({ t: 27, T: 300, p: 1.0 })
    expect(CHARLES_ROWS[5]).toMatchObject({ t: 87, T: 360, p: 1.2 })
    // p–T 理论线过原点
    expect(CHARTS.charlesPT.curve(0)).toBe(0)
    expect(charlesP(27)).toBe(1.0)
  })

  it('盖-吕萨克（等压）：V/T 恒为 0.0333 mL/K，V–T 线过原点', () => {
    expect(GAYLUSSAC_ROWS).toHaveLength(6)
    for (const r of GAYLUSSAC_ROWS) {
      expect(r.VT).toBe(0.0333)
      expect(r.V / r.T).toBeCloseTo(GAYLUSSAC.V0 / GAYLUSSAC.T0, 4)
      expect(r.V).toBeLessThanOrEqual(GAYLUSSAC.V0 * 1.2 + 1e-9)
      expect(r.t).toBeLessThan(100) // 水浴上限 87 ℃，不沸腾
    }
    expect(GAYLUSSAC_ROWS[0]).toMatchObject({ t: 27, T: 300, V: 10.0 })
    expect(GAYLUSSAC_ROWS[5]).toMatchObject({ t: 87, T: 360, V: 12.0 })
    expect(CHARTS.gayVT.curve(0)).toBe(0)
    expect(gayV(51)).toBe(10.8)
    expect(gayVT(63)).toBe(0.0333)
  })

  it('两条「过原点直线」对应 pV/T = 恒量：等容、等压都从同一初态 (T0, p0) 出发', () => {
    // 等容：V 不变，p/T 恒定
    const sample = 2.0e-6 // m³
    expect((1.2e5 * sample) / 360).toBeCloseTo((1.0e5 * sample) / 300, 10)
    // 等压：p 不变，V/T 恒定
    const sampleV = 10.0e-6
    expect((1.0e5 * 12.0e-6) / 360).toBeCloseTo((1.0e5 * sampleV) / 300, 10)
    // 三组读数都对应「室温 27 ℃ = 300 K」
    expect(BOYLE.T).toBe(300)
    expect(CHARLES.T0).toBe(300)
    expect(GAYLUSSAC.T0).toBe(300)
  })
})