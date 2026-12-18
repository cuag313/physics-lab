import { describe, it, expect } from 'vitest'
import {
  V_SOUND, PIPE_TYPES, MAX_MODES, ZETA,
  pipeTypeOf, harmonicsOf, baseFreq, harmonicFreq, wavelengthOf,
  modeResp, peakResp, normModeAmp, pipeAmpNorm, nearestHarmonic, stateString,
  snapFreq, sweepRange, sweepFreqAt, resonancesInRange, shapeAt,
  nodePositions, antinodePositions, modeShapeText,
  L_MIN, L_MAX, L_DEFAULT, DRIVE_MIN, DRIVE_MAX, RES_TOL,
} from './soundPipeModel'

describe('soundPipeModel — 管内驻波物理口径（开管 / 闭管）', () => {
  it('声速 340 m/s：开管 f₁ = v/(2L)，闭管 f₁ = v/(4L)，同长时开管是闭管的 2 倍', () => {
    expect(V_SOUND).toBe(340)
    const L = 0.85
    expect(baseFreq('open', L)).toBeCloseTo(200, 6) // 340/(2×0.85) = 200
    expect(baseFreq('closed', L)).toBeCloseTo(100, 6) // 340/(4×0.85) = 100
    expect(baseFreq('open', L) / baseFreq('closed', L)).toBeCloseTo(2, 6)
    expect(baseFreq('open', 0.6)).toBeCloseTo(283.333, 2)
    expect(baseFreq('closed', 0.6)).toBeCloseTo(141.667, 2)
  })

  it('开管含全部谐波（1,2,3,4,5），闭管只含奇次谐波（1,3,5,7,9）', () => {
    expect(harmonicsOf('open')).toEqual([1, 2, 3, 4, 5])
    expect(harmonicsOf('closed')).toEqual([1, 3, 5, 7, 9])
    expect(harmonicsOf('closed').every(h => h % 2 === 1)).toBe(true)
    expect(harmonicsOf('open').length).toBe(MAX_MODES)
    expect(MAX_MODES).toBe(5)
    expect(pipeTypeOf('nope').id).toBe('open')
    expect(PIPE_TYPES.length).toBe(2)
  })

  it('波长 λ = 2L/n（开管）、4L/n（闭管），且 f_n·λ_n = v 恒定', () => {
    expect(wavelengthOf('open', 0.85, 1)).toBeCloseTo(1.7, 6) // L = λ/2
    expect(wavelengthOf('open', 0.85, 2)).toBeCloseTo(0.85, 6)
    expect(wavelengthOf('closed', 0.85, 1)).toBeCloseTo(3.4, 6) // L = λ/4
    expect(wavelengthOf('closed', 0.85, 3)).toBeCloseTo(340 / 300, 6)
    for (const type of ['open', 'closed']) {
      const f1 = baseFreq(type, 0.6)
      for (const h of harmonicsOf(type)) {
        expect(harmonicFreq(h, f1) * wavelengthOf(type, 0.6, h)).toBeCloseTo(V_SOUND, 6)
      }
    }
  })

  it('模态响应：共振处归一化振幅 ≈ 1，远离共振时很小，峰值 ≈ 1/(2ζ)', () => {
    const f1 = 200
    expect(peakResp()).toBeCloseTo(1 / (2 * ZETA * Math.sqrt(1 - ZETA * ZETA)), 6)
    expect(peakResp()).toBeCloseTo(12.51, 1)
    expect(modeResp(f1, f1)).toBeCloseTo(12.5, 1)
    expect(normModeAmp(f1, f1)).toBeGreaterThan(0.98)
    expect(normModeAmp(2 * f1, f1)).toBeLessThan(0.2)
    expect(normModeAmp(1.5 * f1, f1)).toBeLessThan(0.15)
    // 开管：在 1、2、3 次谐波处总振幅都 ≈ 1
    expect(pipeAmpNorm(f1, 'open', f1)).toBeGreaterThan(0.95)
    expect(pipeAmpNorm(2 * f1, 'open', f1)).toBeGreaterThan(0.95)
    expect(pipeAmpNorm(3 * f1, 'open', f1)).toBeGreaterThan(0.95)
    expect(pipeAmpNorm(1.5 * f1, 'open', f1)).toBeLessThan(0.3)
    // 闭管：2·f₁ 不是共振（无偶次谐波），3·f₁ 才是
    expect(pipeAmpNorm(2 * f1, 'closed', f1)).toBeLessThan(0.3)
    expect(pipeAmpNorm(3 * f1, 'closed', f1)).toBeGreaterThan(0.95)
  })

  it('nearestHarmonic / stateString：开管 2·f₁ 驻波；闭管 2·f₁ 不是驻波、3·f₁ 是', () => {
    const f1 = 100
    expect(nearestHarmonic(200, 'open', f1).res).toBe(true)
    expect(nearestHarmonic(200, 'open', f1).h).toBe(2)
    expect(nearestHarmonic(200, 'closed', f1).res).toBe(false)
    expect(stateString(200, 'closed', f1)).toBe('无驻波（行波）') // 闭管无偶次谐波：200 Hz 不是共振频率
    expect(nearestHarmonic(200, 'closed', f1).h).toBe(3) // 最近的是 3·f₁ = 300 Hz（差 33%）
    expect(nearestHarmonic(300, 'closed', f1).res).toBe(true)
    expect(stateString(300, 'closed', f1)).toBe('驻波（第 3 次谐波）')
    expect(stateString(105, 'open', 100)).toBe('接近驻波') // 5% ≤ NEAR_TOL(6%)
    expect(stateString(60, 'open', 83.333)).toBe('无驻波（行波）')
    // 容差边界
    expect(nearestHarmonic(f1 * (1 + RES_TOL * 0.9), 'open', f1).res).toBe(true)
    expect(nearestHarmonic(f1 * (1 + RES_TOL * 1.5), 'open', f1).res).toBe(false)
  })

  it('snapFreq 夹紧量程并按 1 Hz 取整', () => {
    expect(snapFreq(5)).toBe(DRIVE_MIN)
    expect(snapFreq(9999)).toBe(DRIVE_MAX)
    expect(snapFreq(282.6)).toBe(283)
    expect(snapFreq(199.4)).toBe(199)
  })

  it('自动扫频范围与共振峰列表（开管 L=0.60 m 至少扫出 1~3 次，闭管 L=0.60 m 扫出 1、3、5 次）', () => {
    const f1o = baseFreq('open', 0.6) // 283.33
    const ro = sweepRange('open', f1o)
    expect(ro.from).toBeCloseTo(141.67, 1)
    expect(ro.to).toBeCloseTo(5 * f1o * 1.04, 3)
    const lo = resonancesInRange('open', f1o, ro.from, ro.to)
    expect(lo.map(x => x.h)).toEqual([1, 2, 3, 4, 5])
    const f1c = baseFreq('closed', 0.6) // 141.67
    const rc = sweepRange('closed', f1c)
    const lc = resonancesInRange('closed', f1c, rc.from, rc.to)
    expect(lc.map(x => x.h)).toEqual([1, 3, 5, 7, 9])
    expect(rc.to).toBeCloseTo(9 * f1c * 1.04, 3)
    // 极短管（开管 L=0.30 m，f₁=566.7 Hz）：上限夹到 2000 Hz，仍至少扫到 1、2、3 次
    const fShort = baseFreq('open', L_MIN)
    const rShort = sweepRange('open', fShort)
    expect(rShort.to).toBe(DRIVE_MAX)
    expect(resonancesInRange('open', fShort, rShort.from, rShort.to).map(x => x.h)).toEqual([1, 2, 3])
    // 最长闭管 L=1.00 m（f₁=85 Hz）：下限夹到 50 Hz，仍扫全 5 个奇次峰
    const fLong = baseFreq('closed', L_MAX)
    const rLong = sweepRange('closed', fLong)
    expect(rLong.from).toBe(DRIVE_MIN)
    expect(resonancesInRange('closed', fLong, rLong.from, rLong.to).length).toBe(5)
    expect(sweepFreqAt(0, 100, 500)).toBe(100)
    expect(sweepFreqAt(0.5, 100, 500)).toBe(300)
    expect(sweepFreqAt(1, 100, 500)).toBe(500)
    expect(L_MIN).toBeLessThan(L_MAX)
    expect(L_DEFAULT).toBeGreaterThanOrEqual(L_MIN)
    expect(L_DEFAULT).toBeLessThanOrEqual(L_MAX)
  })

  it('波节 / 波腹分布：开管两端为波腹，闭管封闭端为波节、开口端为波腹，相邻波节与波腹相距 λ/4', () => {
    // 开管 n 次：n+1 个波腹（含两端）、n 个波节
    for (const h of [1, 2, 3, 4, 5]) {
      const nodes = nodePositions('open', h)
      const anti = antinodePositions('open', h)
      expect(nodes.length).toBe(h)
      expect(anti.length).toBe(h + 1)
      expect(anti[0]).toBe(0)
      expect(anti[h]).toBe(1)
      expect(shapeAt('open', h, 0)).toBeCloseTo(1, 6) // 左端波腹
      expect(shapeAt('open', h, 1)).toBeCloseTo(h % 2 === 0 ? 1 : -1, 6) // 右端波腹
      for (const u of nodes) expect(shapeAt('open', h, u)).toBeCloseTo(0, 6)
      // 相邻波节间距 = 1/h = (λ/2)/L
      if (h >= 2) expect(nodes[1] - nodes[0]).toBeCloseTo(1 / h, 6)
    }
    // 闭管 n 次（奇）：(n+1)/2 个波节（含封闭端）、(n+1)/2 个波腹（含开口端）
    for (const h of [1, 3, 5, 7, 9]) {
      const nodes = nodePositions('closed', h)
      const anti = antinodePositions('closed', h)
      expect(nodes.length).toBe((h + 1) / 2)
      expect(anti.length).toBe((h + 1) / 2)
      expect(nodes[nodes.length - 1]).toBe(1) // 封闭端波节
      expect(anti[0]).toBe(0) // 开口端波腹
      expect(shapeAt('closed', h, 0)).toBeCloseTo(1, 6)
      expect(shapeAt('closed', h, 1)).toBeCloseTo(0, 6)
      for (const u of nodes) expect(shapeAt('closed', h, u)).toBeCloseTo(0, 6)
      // 开口端到第一个波节的距离 = 1/h = (λ/4)/L
      expect(nodes[0]).toBeCloseTo(1 / h, 6)
      // 相邻波节间距 = 2/h = (λ/2)/L
      if (h >= 3) expect(nodes[1] - nodes[0]).toBeCloseTo(2 / h, 6)
    }
    expect(modeShapeText('closed', 5)).toBe('3 个波腹、3 个波节')
    expect(modeShapeText('open', 3)).toBe('4 个波腹、3 个波节')
  })

  it('共鸣管测声速数据自洽：f = 500 Hz、v = 340 m/s → λ = 0.68 m，闭管共鸣 L = 0.17 / 0.51 / 0.85 m', () => {
    const f = 500
    const lam = V_SOUND / f
    expect(lam).toBeCloseTo(0.68, 6)
    for (const h of [1, 3, 5]) {
      const L = (h * lam) / 4 // 闭管共振：L = h·λ/4
      expect(L).toBeCloseTo([0.17, 0.51, 0.85][(h - 1) / 2], 6)
      expect(wavelengthOf('closed', L, h)).toBeCloseTo(lam, 6)
      expect(baseFreq('closed', L) * h).toBeCloseTo(f, 6)
    }
    expect((3 * lam) / 4 - lam / 4).toBeCloseTo(lam / 2, 6) // ΔL = λ/2 = 0.34 m
    expect(2 * ((3 * lam) / 4 - lam / 4) * f).toBeCloseTo(V_SOUND, 6)
  })

  it('默认状态：开管 L = 0.60 m → f₁ = 283.33 Hz、λ₁ = 1.20 m（L = λ/2）；200 Hz 远离共振', () => {
    const f1 = baseFreq('open', L_DEFAULT)
    expect(f1).toBeCloseTo(283.33, 2)
    expect(wavelengthOf('open', L_DEFAULT, 1)).toBeCloseTo(1.2, 6)
    const hh = nearestHarmonic(200, 'open', f1)
    expect(hh.res).toBe(false)
    expect(hh.near).toBe(false)
  })
})