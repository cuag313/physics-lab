import { describe, it, expect } from 'vitest'
import {
  NATURAL_AFTER_POLARIZER, malusI, transmitDir, snapTheta, meterPct, T1, LAB,
  thetaRecorded, canRecordPol, recordPolRow, polDone, POL_CONCLUSION, POL_SHORT,
} from './lightPolarizationModel'

describe('lightPolarizationModel — 光的偏振', () => {
  it('自然光过单个偏振片：光强减半 I₁ = I₀/2；平行时马吕斯定律 I(0°)/I₁ = 1', () => {
    expect(NATURAL_AFTER_POLARIZER).toBe(0.5)
    expect(malusI(0)).toBeCloseTo(1, 12)
    expect(malusI(0) * NATURAL_AFTER_POLARIZER).toBeCloseTo(0.5, 12)
  })

  it('马吕斯定律 I = I₁cos²θ：0°→1、30°→0.75、45°→0.50、60°→0.25、90°→0', () => {
    expect(malusI(30)).toBeCloseTo(0.75, 10)
    expect(malusI(45)).toBeCloseTo(0.5, 10)
    expect(malusI(60)).toBeCloseTo(0.25, 10)
    expect(malusI(90)).toBeCloseTo(0, 10)
    expect(malusI(90)).toBeLessThan(1e-12)
  })

  it('马吕斯定律对称性与范围：I(θ)=I(180°−θ)，0 ≤ I ≤ 1', () => {
    for (let t = 0; t <= 90; t += 5) {
      expect(malusI(t)).toBeCloseTo(malusI(180 - t), 10)
      expect(malusI(t)).toBeGreaterThanOrEqual(0)
      expect(malusI(t)).toBeLessThanOrEqual(1)
      expect(malusI(t)).toBeCloseTo(1 - malusI(90 - t), 10)
    }
  })

  it('透振方向单位向量：θ 从竖直(0,−1) 顺时针转到水平(1,0)，长度恒为 1', () => {
    const d0 = transmitDir(0)
    expect(d0.x).toBeCloseTo(0, 12); expect(d0.y).toBeCloseTo(-1, 12)
    const d90 = transmitDir(90)
    expect(d90.x).toBeCloseTo(1, 12); expect(d90.y).toBeCloseTo(0, 12)
    const d45 = transmitDir(45)
    expect(d45.x).toBeCloseTo(Math.SQRT1_2, 10); expect(d45.y).toBeCloseTo(-Math.SQRT1_2, 10)
    for (let t = 0; t <= 90; t += 5) {
      const d = transmitDir(t)
      expect(Math.hypot(d.x, d.y)).toBeCloseTo(1, 12)
    }
  })

  it('检偏器转角吸附 5° 一档并限幅 0°~90°；光强计读数（%）', () => {
    expect(snapTheta(33)).toBe(35)
    expect(snapTheta(37.4)).toBe(35)
    expect(snapTheta(37.6)).toBe(40)
    expect(snapTheta(-12)).toBe(0)
    expect(snapTheta(120)).toBe(90)
    expect(meterPct(0)).toBe(100)
    expect(meterPct(30)).toBe(75)
    expect(meterPct(45)).toBe(50)
    expect(meterPct(60)).toBe(25)
    expect(meterPct(90)).toBe(0)
    expect(meterPct(35)).toBe(67.1)
  })

  it('recordPolRow：每个 5° 档的 cos²θ 与 I/I₁ 都与 100·cos²θ 一致（误差 ≤ 0.06）', () => {
    for (let t = 0; t <= 90; t += 5) {
      const r = recordPolRow(1, t)
      const exact = malusI(t)
      expect(r.theta).toBe(t)
      expect(Math.abs(r.cos2 - exact)).toBeLessThanOrEqual(5e-4)
      expect(Math.abs(r.I - 100 * exact)).toBeLessThanOrEqual(0.06)
    }
    expect(recordPolRow(1, 0)).toMatchObject({ theta: 0, cos2: 1, I: 100 })
    expect(recordPolRow(2, 45)).toMatchObject({ theta: 45, cos2: 0.5, I: 50 })
    expect(recordPolRow(3, 90)).toMatchObject({ theta: 90, cos2: 0, I: 0 })
    expect(recordPolRow(4, 60)).toMatchObject({ cos2: 0.25, I: 25 })
  })

  it('canRecordPol：开灯、θ 在范围内、该 θ 未记过、未满 3 组', () => {
    expect(canRecordPol(35, [], false)).toBe(false)
    expect(canRecordPol(35, [], true)).toBe(true)
    expect(canRecordPol(0, [], true)).toBe(true)
    expect(canRecordPol(90, [], true)).toBe(true)
    expect(canRecordPol(-5, [], true)).toBe(false)
    expect(canRecordPol(95, [], true)).toBe(false)
    const r1 = recordPolRow(1, 35)
    expect(canRecordPol(35, [r1], true)).toBe(false)
    expect(canRecordPol(30, [r1], true)).toBe(true)
    const rows = [recordPolRow(1, 0), recordPolRow(2, 45), recordPolRow(3, 90)]
    expect(canRecordPol(30, rows, true)).toBe(false)
  })

  it('thetaRecorded（容差 2.5°）与 polDone（记满 3 组）', () => {
    const rows = [recordPolRow(1, 35)]
    expect(thetaRecorded(35, rows)).toBe(true)
    expect(thetaRecorded(30, rows)).toBe(false)
    expect(thetaRecorded(40, rows)).toBe(false)
    expect(thetaRecorded(37.5, rows)).toBe(false)
    expect(thetaRecorded(37.4, rows)).toBe(true)
    expect(polDone([recordPolRow(1, 0), recordPolRow(2, 45)])).toBe(false)
    expect(polDone([recordPolRow(1, 0), recordPolRow(2, 45), recordPolRow(3, 90)])).toBe(true)
    expect(polDone([])).toBe(false)
  })

  it('Tab1 / Tab2 布局不越界（设计画布 ±310 × ±190 与 ±360 × ±240）', () => {
    expect(T1.srcX - 34).toBeGreaterThan(-310)
    expect(T1.meterX + T1.meterR + 4).toBeLessThan(310)
    expect(T1.polX - T1.discR - 5).toBeGreaterThan(T1.srcX + 22)
    expect(T1.anaX - T1.discR - 5).toBeGreaterThan(T1.polX + T1.discR + 5)
    expect(T1.meterX - T1.meterR - 4).toBeGreaterThan(T1.anaX + T1.discR + 5)
    expect(T1.waveL).toBeGreaterThanOrEqual(-310)
    expect(T1.waveR).toBeLessThanOrEqual(310)
    expect(T1.wy + T1.slitR + 22).toBeLessThan(104)
    expect(LAB.polX - LAB.ringR).toBeGreaterThan(LAB.lamp.tipX)
    expect(LAB.anaX - LAB.discR - 5).toBeGreaterThan(LAB.polX + LAB.ringR + 2)
    expect(LAB.meter.right).toBeLessThan(318)
    expect(LAB.meter.left).toBeGreaterThan(LAB.anaX + LAB.ringR + 20)
    expect(LAB.meter.left).toBeGreaterThan(LAB.meter.probeX)
    expect(LAB.railTop).toBeGreaterThan(LAB.axisY + LAB.ringR + 10)
  })

  it('结论与摘要包含马吕斯定律、消光、横波', () => {
    expect(POL_CONCLUSION).toContain('I₁cos²θ')
    expect(POL_CONCLUSION).toContain('消光')
    expect(POL_CONCLUSION).toContain('横波')
    expect(POL_SHORT).toContain('cos²θ')
    expect(POL_SHORT).toContain('横波')
  })
})