import { describe, it, expect } from 'vitest'
import {
  V_SOUND, F0_DEFAULT, XM_DEFAULT, TRACK_HALF, MIC_OFFSET,
  lambdaOf, sourceAt, geometry, receivedFreq, oneDimFreq, oneDimWavelength,
  phaseAt, freqCurve, freqRange,
} from './dopplerModel'

describe('多普勒模型：基础量', () => {
  it('波长 λ = v/f₀：500 Hz → 0.68 m，340 Hz → 1.00 m', () => {
    expect(lambdaOf(F0_DEFAULT)).toBeCloseTo(0.68, 10)
    expect(lambdaOf(340)).toBeCloseTo(1.0, 10)
    expect(V_SOUND).toBe(340)
  })

  it('一维多普勒公式：趋近 f₀v/(v − v_s)，远离 f₀v/(v + v_s)', () => {
    expect(oneDimFreq(500, 60, true)).toBeCloseTo(500 * 340 / 280, 8) // 607.14 Hz
    expect(oneDimFreq(500, 60, true)).toBeCloseTo(607.142857, 5)
    expect(oneDimFreq(500, 60, false)).toBeCloseTo(425, 8)
    expect(oneDimFreq(500, 0, true)).toBeCloseTo(500, 10)
    expect(oneDimFreq(500, 0, false)).toBeCloseTo(500, 10)
    expect(oneDimFreq(500, 120, true)).toBeCloseTo(772.727273, 5)
    expect(oneDimFreq(500, 120, false)).toBeCloseTo(369.565217, 5)
  })

  it('波长被压缩/拉长：λ′ = (v − v_s)/f₀ = 0.56 m，λ″ = (v + v_s)/f₀ = 0.80 m，λ′ + λ″ = 2v/f₀', () => {
    expect(oneDimWavelength(500, 60, true)).toBeCloseTo(0.56, 10)
    expect(oneDimWavelength(500, 60, false)).toBeCloseTo(0.8, 10)
    expect(oneDimWavelength(500, 60, true) + oneDimWavelength(500, 60, false)).toBeCloseTo(2 * 340 / 500, 10)
    expect(V_SOUND / oneDimWavelength(500, 60, true)).toBeCloseTo(oneDimFreq(500, 60, true), 8)
    expect(V_SOUND / oneDimWavelength(500, 60, false)).toBeCloseTo(oneDimFreq(500, 60, false), 8)
  })

  it('v_s 越大频移越大：趋近单调增大、远离单调减小', () => {
    const a60 = oneDimFreq(500, 60, true)
    const a120 = oneDimFreq(500, 120, true)
    const r60 = oneDimFreq(500, 60, false)
    const r120 = oneDimFreq(500, 120, false)
    expect(a120).toBeGreaterThan(a60)
    expect(a60).toBeGreaterThan(500)
    expect(r120).toBeLessThan(r60)
    expect(r60).toBeLessThan(500)
  })

  it('v_s 达到或超过声速时不返回负值/非有限值（分母下限保护）', () => {
    const f = receivedFreq(500, 400, -1, 1, 0)
    expect(Number.isFinite(f)).toBe(true)
    expect(f).toBeGreaterThan(0)
    expect(oneDimFreq(500, 400, true)).toBeNull()
  })
})

describe('多普勒模型：二维几何（麦克风在轨道前侧）', () => {
  it('y_M = 0 且观察者在运动前方时化为一维趋近公式；在后方时化为一维远离公式', () => {
    const lam = lambdaOf(500)
    expect(lam).toBeCloseTo(0.68, 10)
    expect(receivedFreq(500, 60, -1, 1, 0)).toBeCloseTo(500 * 340 / (340 - 60), 8)
    expect(receivedFreq(500, 60, 1, -1, 0)).toBeCloseTo(500 * 340 / (340 + 60), 8)
  })

  it('声源经过观察者最近点（x_s = x_M，θ = 90°）时 f′ = f₀', () => {
    expect(geometry(0.3, 0.3, MIC_OFFSET).cos).toBeCloseTo(0, 12)
    expect(receivedFreq(500, 60, 0.3, 0.3, MIC_OFFSET)).toBeCloseTo(500, 10)
    expect(receivedFreq(500, 120, -0.5, -0.5, MIC_OFFSET)).toBeCloseTo(500, 10)
  })

  it('front>f₀>back 且关于最近点两侧对称位置的一对频率分别大于、小于 f₀', () => {
    const xm = XM_DEFAULT
    const front = receivedFreq(500, 60, xm - 0.6, xm, MIC_OFFSET)
    const back = receivedFreq(500, 60, xm + 0.6, xm, MIC_OFFSET)
    expect(front).toBeGreaterThan(500)
    expect(back).toBeLessThan(500)
    // 对称位置：接近时偏离 f₀ 的幅度大于远离时（分母不对称）
    expect(front - 500).toBeGreaterThan(500 - back)
  })

  it('默认实验台参数（f₀=500，v_s=60，x_M=0，y=0.20 m）：轨道两端 f′ 约 605.4 Hz / 425.9 Hz', () => {
    const fL = receivedFreq(500, 60, -TRACK_HALF, 0, MIC_OFFSET)
    const fR = receivedFreq(500, 60, TRACK_HALF, 0, MIC_OFFSET)
    const cL = 1.2 / Math.hypot(1.2, 0.2)
    const cR = -1.2 / Math.hypot(1.2, 0.2)
    expect(fL).toBeCloseTo(500 * 340 / (340 - 60 * cL), 8)
    expect(fR).toBeCloseTo(500 * 340 / (340 - 60 * cR), 8)
    expect(fL).toBeGreaterThan(600)
    expect(fL).toBeLessThan(608)
    expect(fR).toBeGreaterThan(424)
    expect(fR).toBeLessThan(427)
  })

  it('phaseAt：到达前趋近、最近点侧向、过后远离', () => {
    expect(phaseAt(-0.5, 0)).toBe('approach')
    expect(phaseAt(0, 0)).toBe('side')
    expect(phaseAt(0.001, 0, 0.006)).toBe('side')
    expect(phaseAt(0.5, 0)).toBe('recede')
  })
})

describe('多普勒模型：全程曲线与运动', () => {
  it('sourceAt 从 −1.20 m 到 +1.20 m，中点 0', () => {
    expect(sourceAt(0)).toBeCloseTo(-1.2, 12)
    expect(sourceAt(0.5)).toBeCloseTo(0, 12)
    expect(sourceAt(1)).toBeCloseTo(1.2, 12)
    expect(sourceAt(-1)).toBeCloseTo(-1.2, 12)
    expect(sourceAt(2)).toBeCloseTo(1.2, 12)
  })

  it('freqCurve 单调递减（v_s > 0）、有限且为正；最小值 < f₀ < 最大值', () => {
    const c = freqCurve(500, 60, 0)
    expect(c.length).toBe(161)
    for (let i = 1; i < c.length; i++) {
      expect(c[i].f).toBeLessThan(c[i - 1].f)
      expect(Number.isFinite(c[i].f)).toBe(true)
      expect(c[i].f).toBeGreaterThan(0)
    }
    expect(c[0].f).toBeGreaterThan(500)
    expect(c[c.length - 1].f).toBeLessThan(500)
  })

  it('freqRange 随 v_s 增大而展宽：v_s=120 的 max 更大、min 更小', () => {
    const r60 = freqRange(500, 60, 0)
    const r120 = freqRange(500, 120, 0)
    expect(r120.max).toBeGreaterThan(r60.max)
    expect(r120.min).toBeLessThan(r60.min)
    expect(r60.min).toBeLessThan(500)
    expect(r60.max).toBeGreaterThan(500)
  })
})