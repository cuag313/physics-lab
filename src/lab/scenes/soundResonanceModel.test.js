import { describe, it, expect } from 'vitest'
import {
  NATURAL_OPTIONS, DAMPING_OPTIONS, MASS_KG, AMP0_CM, CHART_A_MAX, DRIVE_MIN, DRIVE_MAX, DRIVE_STEP,
  naturalOf, dampingOf, stiffnessOf, ratioOf, ampCm, peakFreq, peakAmpCm, phaseDeg,
  periodOf, rpmOf, bandwidthOf, inResonance, nearResonance, stateWord, ampWord, snapFreq, curvePoints, sweepFreqAt,
} from './soundResonanceModel'

describe('soundResonanceModel 基本口径', () => {
  it('三档弹簧 f₀ = 1.4 / 2.0 / 2.8 Hz，默认中弹簧；三档阻尼 ζ = 0.05 / 0.10 / 0.20', () => {
    expect(NATURAL_OPTIONS.map(o => o.f0)).toEqual([1.4, 2.0, 2.8])
    expect(NATURAL_OPTIONS.map(o => o.id)).toEqual(['soft', 'mid', 'hard'])
    expect(naturalOf('nope').id).toBe('mid')
    expect(DAMPING_OPTIONS.map(o => o.zeta)).toEqual([0.05, 0.10, 0.20])
    expect(dampingOf('nope').id).toBe('mid')
    for (const o of NATURAL_OPTIONS) expect(o.name.length).toBeGreaterThan(0)
    for (const o of DAMPING_OPTIONS) expect(o.note.length).toBeGreaterThan(0)
  })

  it('劲度系数 k = m(2πf₀)²：软 < 中 < 硬，数值合理（15.5 / 31.6 / 61.9 N/m）', () => {
    const ks = NATURAL_OPTIONS.map(o => stiffnessOf(o.f0))
    expect(ks[0]).toBeLessThan(ks[1])
    expect(ks[1]).toBeLessThan(ks[2])
    expect(ks[0]).toBeCloseTo(15.51, 1)
    expect(ks[1]).toBeCloseTo(31.58, 1)
    expect(ks[2]).toBeCloseTo(61.90, 1)
    expect(MASS_KG).toBe(0.2)
  })

  it('f → 0 时 A → A₀ = 0.3 cm；f = f₀ 时 A = A₀/(2ζ)；r = f/f₀ 正确', () => {
    expect(AMP0_CM).toBe(0.3)
    expect(ampCm(0, 2.0, 0.1)).toBeCloseTo(AMP0_CM, 6)
    expect(ampCm(2.0, 2.0, 0.1)).toBeCloseTo(AMP0_CM / 0.2, 6) // 1.5 cm
    expect(ampCm(2.0, 2.0, 0.05)).toBeCloseTo(3.0, 6)
    expect(ampCm(2.0, 2.0, 0.2)).toBeCloseTo(0.75, 6)
    expect(ampCm(1.0, 2.0, 0.1)).toBeCloseTo(ampCm(0.7, 1.4, 0.1), 6) // 只看比值 r = 0.5
    expect(ratioOf(3.0, 2.0)).toBeCloseTo(1.5, 9)
  })

  it('峰值频率 f_m = f₀√(1−2ζ²) 处响应最大，且等于峰值公式 A₀/(2ζ√(1−ζ²))', () => {
    for (const f0 of [1.4, 2.0, 2.8]) {
      for (const z of [0.05, 0.1, 0.2]) {
        const fm = peakFreq(f0, z)
        expect(fm).toBeLessThanOrEqual(f0)
        expect(fm).toBeCloseTo(f0 * Math.sqrt(1 - 2 * z * z), 9)
        const peak = ampCm(fm, f0, z)
        expect(peak).toBeCloseTo(peakAmpCm(f0, z), 9)
        for (const d of [-0.05, 0.05, -0.1, 0.1]) {
          expect(ampCm(fm + d, f0, z)).toBeLessThan(peak)
        }
      }
    }
    // 小阻尼峰值在 f₀ 附近（差 < 1%），峰值 3.0 cm 不超过纵轴量程 3.5 cm
    expect(Math.abs(peakFreq(2.0, 0.05) / 2.0 - 1)).toBeLessThan(0.01)
    expect(peakAmpCm(2.0, 0.05)).toBeLessThan(CHART_A_MAX)
    expect(peakAmpCm(2.0, 0.05)).toBeGreaterThan(peakAmpCm(2.0, 0.1))
  })

  it('阻尼越大：峰值越低、带宽 Δf = 2ζf₀ 越宽', () => {
    const peaks = DAMPING_OPTIONS.map(o => peakAmpCm(2.0, o.zeta))
    expect(peaks[0]).toBeGreaterThan(peaks[1])
    expect(peaks[1]).toBeGreaterThan(peaks[2])
    const bws = DAMPING_OPTIONS.map(o => bandwidthOf(2.0, o.zeta))
    expect(bws[0]).toBeLessThan(bws[1])
    expect(bws[1]).toBeLessThan(bws[2])
    expect(bws[1]).toBeCloseTo(0.4, 9)
    // 半功率点（相对峰值的 1/√2）在 f₀(1 ± ζ) 附近（小阻尼近似）
    const f0 = 2.0, z = 0.05
    const half = peakAmpCm(f0, z) / Math.SQRT2
    for (const s of [-1, 1]) {
      const f = f0 * (1 + s * z)
      expect(ampCm(f, f0, z) / half).toBeGreaterThan(0.93)
      expect(ampCm(f, f0, z) / half).toBeLessThan(1.07)
    }
  })

  it('单峰：低于峰值频率时单调上升、高于时单调下降；远离共振振幅小', () => {
    const f0 = 2.0, z = 0.1
    for (let f = 0.4; f < 1.9; f += 0.1) expect(ampCm(f + 0.05, f0, z)).toBeGreaterThan(ampCm(f, f0, z))
    for (let f = 2.1; f < 4.3; f += 0.1) expect(ampCm(f + 0.05, f0, z)).toBeLessThan(ampCm(f, f0, z))
    expect(ampCm(1.0, f0, z)).toBeLessThan(0.5) // 远离共振：0.40 cm
    expect(ampCm(3.5, f0, z)).toBeLessThan(0.5)
    const pts = curvePoints(f0, z, 60)
    expect(pts.length).toBe(61)
    expect(pts[0].f).toBeCloseTo(0.4, 9)
    expect(pts[60].f).toBeCloseTo(4.4, 9)
    for (const p of pts) expect(p.a).toBeLessThan(CHART_A_MAX)
  })

  it('相位差：低频 0°、f = f₀ 为 90°、高频趋近 180°', () => {
    expect(phaseDeg(0.001, 2.0, 0.1)).toBeLessThan(1)
    expect(phaseDeg(2.0, 2.0, 0.1)).toBeCloseTo(90, 6)
    expect(phaseDeg(1000, 2.0, 0.1)).toBeGreaterThan(178)
    expect(phaseDeg(1.5, 2.0, 0.1)).toBeGreaterThan(0)
    expect(phaseDeg(1.5, 2.0, 0.1)).toBeLessThan(90)
    expect(phaseDeg(2.5, 2.0, 0.1)).toBeGreaterThan(90)
  })

  it('周期/转速/共振判定/参考值自洽', () => {
    expect(periodOf(2.0)).toBeCloseTo(0.5, 9)
    expect(rpmOf(2.0)).toBe(120)
    expect(rpmOf(4.4)).toBe(264)
    expect(DRIVE_MIN).toBe(0.4)
    expect(DRIVE_MAX).toBe(4.4)
    expect(inResonance(2.0, 2.0)).toBe(true)
    expect(inResonance(2.05, 2.0)).toBe(true) // 2.5% ≤ 3%
    expect(inResonance(1.9, 2.0)).toBe(false) // 5%
    expect(nearResonance(1.8, 2.0)).toBe(true) // 10%
    expect(nearResonance(1.5, 2.0)).toBe(false) // 25%
    expect(stateWord(2.0, 2.0)).toBe('共振')
    expect(stateWord(1.8, 2.0)).toBe('接近共振')
    expect(stateWord(1.0, 2.0)).toBe('远离共振')
    expect(ampWord(3.0)).toBe('很大')
    expect(ampWord(1.5)).toBe('较大')
    expect(ampWord(0.75)).toBe('中等')
    expect(ampWord(0.4)).toBe('较小')
    expect(ampWord(0.31)).toBe('很小')
  })

  it('频率吸附到 0.05 Hz 且夹在 [0.4, 4.4]；扫频端点正确', () => {
    expect(DRIVE_STEP).toBe(0.05)
    expect(snapFreq(2.03)).toBe(2.05)
    expect(snapFreq(0.1)).toBe(0.4)
    expect(snapFreq(9)).toBe(4.4)
    expect(sweepFreqAt(0)).toBe(0.4)
    expect(sweepFreqAt(1)).toBe(4.4)
    expect(sweepFreqAt(0.5)).toBe(2.4)
  })
})