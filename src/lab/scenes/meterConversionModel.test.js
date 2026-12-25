import { describe, it, expect } from 'vitest'
import {
  IG, RG, UG, E_AMP, E_VOLT, RHEO_MAX, R_STD,
  RsFor, RfFor, RconvAmp, RconvVolt,
  ampCircuit, voltCircuit, ampRange, ampPoints, voltPoints, rpForVolt,
  rrOfRatio, isPass, PASS_PCT, A_SET, V_SET,
} from './meterConversionModel.js'

describe('表头与改装电阻', () => {
  it('表头 Ug = Ig·Rg = 0.100 V', () => {
    expect(UG).toBeCloseTo(0.1, 6)
  })

  it('分流电阻 Rs = Rg/(n−1)：0.6 A 档 0.1669 Ω、3 A 档 0.03334 Ω', () => {
    expect(RsFor(0.6)).toBeCloseTo(100 / 599, 6)
    expect(RsFor(3)).toBeCloseTo(100 / 2999, 6)
  })

  it('改装电流表内阻 = Rs∥Rg = Rg/n', () => {
    expect(RconvAmp(0.6)).toBeCloseTo(100 / 600, 6)
    expect(RconvAmp(3)).toBeCloseTo(100 / 3000, 6)
  })

  it('分压电阻 Rf = U/Ig − Rg：1 V 档 900 Ω、3 V 档 2900 Ω、15 V 档 14.9 kΩ', () => {
    expect(RfFor(1)).toBeCloseTo(900, 6)
    expect(RfFor(3)).toBeCloseTo(2900, 6)
    expect(RfFor(15)).toBeCloseTo(14900, 6)
    expect(RconvVolt(3)).toBeCloseTo(3000, 6)
  })
})

describe('电流表校准回路（限流串联，真解算）', () => {
  it('0.6 A 档滑变全程 0.148 ~ 9.47 A，说明拧到 0 Ω 会打表', () => {
    const r = ampRange(0.6)
    expect(r.Imin).toBeCloseTo(3 / (0.1 + 0.05 + 100 / 600 + RHEO_MAX), 4)
    expect(r.Imax).toBeCloseTo(3 / (0.1 + 0.05 + 100 / 600), 4)
    expect(r.Imin).toBeGreaterThan(0.14)
    expect(r.Imax).toBeGreaterThan(9)
    expect(r.overAtZero).toBe(true)
  })

  it('四个校准点都能在 20 Ω 滑变内调到，且读数与真值一致（ε = 0）', () => {
    const pts = ampPoints(0.6)
    expect(pts).toHaveLength(4)
    for (const p of pts) {
      expect(p.rr).toBeGreaterThanOrEqual(0)
      expect(p.rr).toBeLessThanOrEqual(RHEO_MAX + 1e-9)
      const c = ampCircuit({ Ifs: 0.6, rr: p.rr })
      expect(c.I).toBeCloseTo(p.I, 2)
      expect(c.frac).toBeCloseTo(p.I / 0.6, 2)   // 指针位置 = I/量程
      expect(Math.abs(c.errPct)).toBeLessThan(0.5)
    }
    // 25% 点：0.15 A，滑片要停在接近全阻的一端
    expect(pts[0].I).toBeCloseTo(0.15, 6)
    expect(pts[0].rr).toBeGreaterThan(19)
    // 满偏点：0.60 A 需要总阻 5 Ω，滑变只剩 4.68 Ω
    expect(pts[3].rr).toBeCloseTo(E_AMP / 0.6 - 0.1 - R_STD - RconvAmp(0.6), 6)
  })

  it('3 A 档同样可达：满偏只需 0.82 Ω 滑变', () => {
    const pts = ampPoints(3)
    expect(pts[3].rr).toBeLessThan(1)
    const c = ampCircuit({ Ifs: 3, rr: pts[3].rr })
    expect(c.I).toBeCloseTo(3, 2)
    expect(c.over).toBe(false)
  })

  it('Rs 偏 +10% → 改装表读数偏大约 10%（分流变弱）', () => {
    const c = ampCircuit({ Ifs: 0.6, rr: ampPoints(0.6)[3].rr, epsPct: 10 })
    expect(c.errPct).toBeGreaterThan(9)
    expect(c.errPct).toBeLessThan(11)
  })

  it('Rs 偏 −10% → 读数偏小约 9%（分流变强）', () => {
    const c = ampCircuit({ Ifs: 0.6, rr: ampPoints(0.6)[3].rr, epsPct: -10 })
    expect(c.errPct).toBeLessThan(-8)
    expect(c.errPct).toBeGreaterThan(-11)
  })

  it('滑片拧到 0 Ω：指针打表（frac > 1.05 → over），不再假装读数是 0.6 A', () => {
    const c = ampCircuit({ Ifs: 0.6, rr: 0 })
    expect(c.I).toBeGreaterThan(9)
    expect(c.frac).toBeGreaterThan(15)
    expect(c.over).toBe(true)
  })

  it('开关断开时电流为零、无误差', () => {
    const c = ampCircuit({ Ifs: 0.6, rr: 5, closed: false })
    expect(c.I).toBe(0)
    expect(c.read).toBe(0)
    expect(c.errPct).toBe(0)
  })
})

describe('电压表校准回路（分压器，真解算）', () => {
  it('3 V 档五个校准点：0.6/1.2/1.8/2.4/3.0 V 都在分压范围内', () => {
    const pts = voltPoints(3)
    expect(pts).toHaveLength(5)
    for (const p of pts) {
      expect(p.rr).toBeGreaterThanOrEqual(0)
      expect(p.rr).toBeLessThanOrEqual(RHEO_MAX + 1e-9)
      const c = voltCircuit({ Ufs: 3, rr: p.rr })
      expect(c.U).toBeCloseTo(p.U, 2)
      expect(Math.abs(c.errPct)).toBeLessThan(0.5)
    }
    expect(pts[4].U).toBeCloseTo(3, 6)
    expect(pts[4].rr).toBeGreaterThan(9)      // 3 V 出现在分压器中段
  })

  it('1 V 档也能校满偏（电源 6 V，分压到 1 V）', () => {
    const pts = voltPoints(1)
    const c = voltCircuit({ Ufs: 1, rr: pts[4].rr })
    expect(c.U).toBeCloseTo(1, 2)
    expect(c.over).toBe(false)
  })

  it('Rf 偏 +10% → 表头分到的电压变小 → 读数偏小（与文案一致）', () => {
    const pts = voltPoints(3)
    const c = voltCircuit({ Ufs: 3, rr: pts[2].rr, epsPct: 10 })
    expect(c.errPct).toBeLessThan(-2)
  })

  it('15 V 档本台校不到：6 V 电源永远到不了 15 V', () => {
    expect(E_VOLT).toBeLessThan(15)
    const c = voltCircuit({ Ufs: 15, rr: RHEO_MAX })
    expect(c.U).toBeLessThan(6.1)
    expect(c.U / 15).toBeLessThan(0.41)
  })

  it('滑片到 0 Ω 时电压为零（分压器最左端）', () => {
    const c = voltCircuit({ Ufs: 3, rr: 0 })
    expect(c.U).toBeCloseTo(0, 9)
  })
})

describe('工具函数', () => {
  it('rrOfRatio 线性映射 0~20 Ω 并夹紧', () => {
    expect(rrOfRatio(0)).toBe(0)
    expect(rrOfRatio(0.5)).toBeCloseTo(10, 6)
    expect(rrOfRatio(1)).toBeCloseTo(20, 6)
    expect(rrOfRatio(1.4)).toBeCloseTo(20, 6)
    expect(rrOfRatio(-1)).toBe(0)
  })

  it('rpForVolt 单调：目标电压越大，接入段越长', () => {
    expect(rpForVolt(0.6, 1500)).toBeLessThan(rpForVolt(2.4, 1500))
  })

  it('合格判定 |δ| ≤ 2.5%', () => {
    expect(PASS_PCT).toBe(2.5)
    expect(isPass(2.4)).toBe(true)
    expect(isPass(-2.5)).toBe(true)
    expect(isPass(2.6)).toBe(false)
  })

  it('量程档位不含本台校不到的 15 V', () => {
    expect(A_SET).toEqual([0.6, 3])
    expect(V_SET).toEqual([1, 3])
    expect(V_SET).not.toContain(15)
  })

  it('表头参数自洽：Ig 1 mA、Rg 100 Ω', () => {
    expect(IG).toBeCloseTo(1e-3, 9)
    expect(RG).toBe(100)
  })
})