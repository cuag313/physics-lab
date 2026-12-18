import { describe, it, expect } from 'vitest'
import {
  STRING_OPTIONS, G, MAX_HARMONIC,
  stringOf, muKgOf, tensionOf, waveSpeed, fundamental, harmonicFreq, wavelengthOf,
  modeResp, peakResp, normModeAmp, stringAmpNorm, nearestHarmonic, stateString,
  snapFreq, sweepRange, resonancesInRange, nodePositions, antinodePositions,
  L_MIN, L_MAX, DRIVE_MIN, DRIVE_MAX, RES_TOL,
} from './soundStringModel'

describe('soundStringModel — 弦振动与驻波物理口径', () => {
  it('波速 v = √(T/μ) 与基频 f₁ = v/(2L)', () => {
    const mu = muKgOf('mid') // 1.0 g/m → 0.001 kg/m
    expect(mu).toBeCloseTo(0.001, 6)
    expect(tensionOf(1.0)).toBeCloseTo(10, 6) // m=1.0 kg, g=10 N/kg
    expect(waveSpeed(10, mu)).toBeCloseTo(100, 6)
    expect(fundamental(10, mu, 0.6)).toBeCloseTo(83.333, 2) // 100/(2×0.6)
    expect(fundamental(10, mu, 0.6)).toBeCloseTo(waveSpeed(10, mu) / 1.2, 6)
  })

  it('谐波频率 f_n = n·f₁，波长 λ_n = 2L/n', () => {
    const f1 = 100
    expect(harmonicFreq(1, f1)).toBe(100)
    expect(harmonicFreq(2, f1)).toBe(200)
    expect(harmonicFreq(3, f1)).toBe(300)
    expect(wavelengthOf(0.6, 1)).toBeCloseTo(1.2, 6)
    expect(wavelengthOf(0.6, 2)).toBeCloseTo(0.6, 6)
    expect(wavelengthOf(0.6, 3)).toBeCloseTo(0.4, 6)
    // f_n·λ_n = v 恒定
    for (const n of [1, 2, 3, 4, 5]) {
      expect(harmonicFreq(n, f1) * wavelengthOf(0.6, n)).toBeCloseTo(120, 6)
    }
  })

  it('控制变量：L 减半 f₁ 加倍；T 变 4 倍 f₁ 加倍；μ 变 4 倍 f₁ 减半', () => {
    const mu = muKgOf(1.0)
    const f1 = fundamental(10, mu, 0.6)
    expect(fundamental(10, mu, 0.3)).toBeCloseTo(f1 * 2, 6)
    expect(fundamental(40, mu, 0.6)).toBeCloseTo(f1 * 2, 6)
    expect(fundamental(10, mu * 4, 0.6)).toBeCloseTo(f1 / 2, 6)
    // 三档弦：μ 越大 f₁ 越低
    const fThin = fundamental(10, muKgOf('thin'), 0.6)
    const fMid = fundamental(10, muKgOf('mid'), 0.6)
    const fThick = fundamental(10, muKgOf('thick'), 0.6)
    expect(fThin).toBeGreaterThan(fMid)
    expect(fMid).toBeGreaterThan(fThick)
    expect(fThin / fThick).toBeCloseTo(2, 6)
    expect(STRING_OPTIONS.length).toBe(3)
    expect(stringOf('nope').id).toBe('mid')
  })

  it('模态响应：驻波时归一化振幅 ≈ 1，远离共振时很小', () => {
    const f1 = 100
    expect(normModeAmp(f1, f1)).toBeCloseTo(1, 2)
    expect(modeResp(f1, f1)).toBeCloseTo(1 / (2 * 0.04), 6)
    expect(peakResp()).toBeCloseTo(12.51, 1)
    expect(normModeAmp(f1, 2 * f1)).toBeLessThan(0.2)
    expect(normModeAmp(1.5 * f1, f1)).toBeLessThan(0.15)
    expect(normModeAmp(1.5 * f1, 2 * f1)).toBeLessThan(0.2)
    // 总振幅在谐波处出现峰
    expect(stringAmpNorm(f1, f1)).toBeGreaterThan(0.95)
    expect(stringAmpNorm(2 * f1, f1)).toBeGreaterThan(0.95)
    expect(stringAmpNorm(1.5 * f1, f1)).toBeLessThan(0.3)
    expect(stringAmpNorm(3 * f1, f1)).toBeGreaterThan(0.95)
  })

  it('nearestHarmonic / stateString：驻波、接近、无驻波', () => {
    const f1 = 83.333
    const h3 = nearestHarmonic(250, f1)
    expect(h3.n).toBe(3)
    expect(h3.res).toBe(true)
    expect(stateString(250, f1)).toBe('驻波（第 3 阶）')
    const h1 = nearestHarmonic(60, f1)
    expect(h1.n).toBe(1)
    expect(h1.res).toBe(false)
    expect(h1.near).toBe(false)
    expect(stateString(60, f1)).toBe('无驻波（行波）')
    const hNear = nearestHarmonic(1.05 * f1, f1)
    expect(hNear.res).toBe(false)
    expect(hNear.near).toBe(true)
    expect(stateString(1.05 * f1, f1)).toBe('接近驻波')
    // 容差边界
    expect(nearestHarmonic(f1 * (1 + RES_TOL * 0.9), f1).res).toBe(true)
    expect(nearestHarmonic(f1 * (1 + RES_TOL * 1.5), f1).res).toBe(false)
    expect(MAX_HARMONIC).toBe(5)
  })

  it('snapFreq 夹紧与步进', () => {
    expect(snapFreq(5)).toBe(DRIVE_MIN)
    expect(snapFreq(9999)).toBe(DRIVE_MAX)
    expect(snapFreq(83.37)).toBe(83.5)
    expect(snapFreq(100.2)).toBe(100)
  })

  it('自动扫频范围与驻波阶数列表', () => {
    const f1 = 83.333
    const r = sweepRange(f1)
    expect(r.from).toBeCloseTo(41.67, 1)
    expect(r.to).toBeCloseTo(358.33, 1)
    const list = resonancesInRange(f1, r.from, r.to)
    expect(list.map(x => x.n)).toEqual([1, 2, 3, 4])
    expect(list[0].f).toBeCloseTo(f1, 6)
    // 极端 f₁ 也要在驱动频率量程内
    expect(sweepRange(31.25).from).toBe(DRIVE_MIN)
    expect(sweepRange(612.4).to).toBe(DRIVE_MAX)
    const hi = resonancesInRange(612.4, ...Object.values(sweepRange(612.4)))
    expect(hi.length).toBeGreaterThanOrEqual(1)
    expect(L_MIN).toBeLessThan(L_MAX)
  })

  it('波节与波腹位置：n 阶驻波有 n+1 个波节、n 个波腹，首尾均为波节', () => {
    for (const n of [1, 2, 3, 4, 5]) {
      const nodes = nodePositions(n)
      const anti = antinodePositions(n)
      expect(nodes.length).toBe(n + 1)
      expect(anti.length).toBe(n)
      expect(nodes[0]).toBe(0)
      expect(nodes[n]).toBe(1)
      expect(anti[0]).toBeCloseTo(0.5 / n, 6)
      // 相邻波节间距 = 1/n（即 λ/2）
      expect(nodes[1] - nodes[0]).toBeCloseTo(1 / n, 6)
    }
  })

  it('18 号钢丝默认状态：v = 100 m/s，f₁ = 83.33 Hz，g = 10 N/kg', () => {
    expect(G).toBe(10)
    const mu = muKgOf('mid')
    const T = tensionOf(1.0)
    const v = waveSpeed(T, mu)
    expect(v).toBeCloseTo(100, 6)
    expect(fundamental(T, mu, 0.6)).toBeCloseTo(83.33, 2)
    expect(sweepRange(83.333).from).toBeLessThan(83.333)
  })
})