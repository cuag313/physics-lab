import { describe, it, expect } from 'vitest'
import {
  CC, tauMs, chargeU, chargeI, disU, disI, capQ, capE, galvoFrac, isSettled,
  stateAt, sampleU, sampleDisU,
  fmtTau, fmtI, fmtQ, fmtE, fmtU, fmtR, fmtC,
} from './capacitorChargeModel.js'

describe('capacitorChargeModel · τ = RC', () => {
  it('单位换算：1 kΩ × 1 μF = 1 ms（kΩ·μF 与 ms 1:1）', () => {
    expect(tauMs(1000, 1)).toBeCloseTo(1, 9)
    expect(tauMs(1000, 1000)).toBeCloseTo(1000, 9)
  })

  it('三档电阻 × 三档电容的 τ 表（默认 500 Ω / 1000 μF ⇒ 0.50 s）', () => {
    expect(tauMs(200, 470)).toBeCloseTo(94, 9)
    expect(tauMs(500, 1000)).toBeCloseTo(500, 9)
    expect(tauMs(1000, 2200)).toBeCloseTo(2200, 9)
    expect(CC.R_LIST[CC.R_DEF]).toBe(500)
    expect(CC.C_LIST[CC.C_DEF]).toBe(1000)
  })

  it('τ 与 R、C 都成正比：R 翻倍 τ 翻倍，C 翻倍 τ 翻倍', () => {
    expect(tauMs(1000, 470)).toBeCloseTo(2 * tauMs(500, 470), 9)
    expect(tauMs(500, 940)).toBeCloseTo(2 * tauMs(500, 470), 9)
  })
})

describe('capacitorChargeModel · 充电过程', () => {
  const tau = tauMs(500, 1000)   // 500 ms

  it('U_C(0) = 0；U_C(τ) = 63.2% U；U_C(5τ) ≈ 99.3% U；U_C(∞) → U', () => {
    expect(chargeU(0, tau)).toBeCloseTo(0, 12)
    expect(chargeU(tau, tau) / CC.U).toBeCloseTo(0.632, 3)
    expect(chargeU(5 * tau, tau) / CC.U).toBeCloseTo(0.993, 3)
    expect(chargeU(1e6, tau)).toBeCloseTo(CC.U, 6)
  })

  it('I(0) = U/R = 12 mA（默认档），I(τ) 降到 36.8%，I(5τ) 几乎为 0', () => {
    expect(chargeI(0, tau, 500)).toBeCloseTo(0.012, 9)
    expect(chargeI(tau, tau, 500) / 0.012).toBeCloseTo(0.368, 3)
    expect(Math.abs(chargeI(5 * tau, tau, 500))).toBeLessThan(0.012 * 0.008)
  })

  it('Q = CU：1000 μF × 6 V = 6.00 mC；储能 ½CU² = 18.0 mJ', () => {
    expect(capQ(1000, 6)).toBeCloseTo(6000, 9)
    expect(capE(1000, 6)).toBeCloseTo(0.018, 12)
    expect(capQ(2200, 6)).toBeCloseTo(13200, 9)
  })

  it('充电电流单调减小、U_C 单调增大、且始终满足 i = (U − U_C)/R（KVL）', () => {
    let prevI = Infinity
    let prevU = -1
    for (const t of [0, 100, 250, 500, 1000, 2000, 2500]) {
      const i = chargeI(t, tau, 500)
      const u = chargeU(t, tau)
      expect(i).toBeLessThanOrEqual(prevI)
      expect(u).toBeGreaterThanOrEqual(prevU)
      expect(i * 500 + u).toBeCloseTo(CC.U, 9)
      prevI = i
      prevU = u
    }
  })
})

describe('capacitorChargeModel · 放电过程', () => {
  const tau = tauMs(500, 1000)

  it('U_C(0) = U₀；U_C(τ) = 36.8%；U_C(5τ) ≈ 0.7%', () => {
    expect(disU(0, tau, 6)).toBeCloseTo(6, 12)
    expect(disU(tau, tau, 6) / 6).toBeCloseTo(0.368, 3)
    expect(disU(5 * tau, tau, 6) / 6).toBeCloseTo(0.0067, 3)
  })

  it('放电电流与充电电流等大反向（t = 0 时都是 U/R = 12 mA）', () => {
    expect(disI(0, tau, 500, 6)).toBeCloseTo(-0.012, 9)
    expect(disI(0, tau, 500, 6)).toBeCloseTo(-chargeI(0, tau, 500, 6), 12)
    expect(disI(tau, tau, 500, 6)).toBeLessThan(0)
  })

  it('放电全程 U_C 单调减小，且 i = −U_C/R', () => {
    let prev = Infinity
    for (const t of [0, 100, 250, 500, 1000, 2000]) {
      const u = disU(t, tau, 6)
      const i = disI(t, tau, 500, 6)
      expect(u).toBeLessThanOrEqual(prev)
      expect(i * 500).toBeCloseTo(-u, 9)
      prev = u
    }
  })

  it('充电储存的能量全部在电阻上转为内能：W = ½CU² 与放电放出的一致', () => {
    const w = capE(1000, 6)
    // 放电能量 = ∫i²R dt = ½CU₀²
    let sum = 0
    const n = 4000
    const span = 8 * tau
    for (let k = 0; k < n; k += 1) {
      const t = (span * (k + 0.5)) / n
      const i = disI(t, tau, 500, 6)
      sum += i * i * 500 * ((span / n) / 1000)
    }
    expect(sum).toBeCloseTo(w, 4)
  })
})

describe('capacitorChargeModel · 电流计与稳态判据', () => {
  it('±50 mA 量程：12 mA → 24% 偏转；30 mA → 60%；超量程按 ±1 截断', () => {
    expect(galvoFrac(0.012)).toBeCloseTo(0.24, 6)
    expect(galvoFrac(0.030)).toBeCloseTo(0.6, 6)
    expect(galvoFrac(-0.030)).toBeCloseTo(-0.6, 6)
    expect(galvoFrac(0.2)).toBe(1)
    expect(galvoFrac(-0.2)).toBe(-1)
    expect(galvoFrac(0)).toBe(0)
  })

  it('5τ 判据：4.9τ 未稳、5τ 已稳', () => {
    const tau = tauMs(500, 1000)
    expect(isSettled(4.9 * tau, tau)).toBe(false)
    expect(isSettled(5 * tau, tau)).toBe(true)
  })

  it('stateAt 一次给全四个量，且与单项函数一致', () => {
    const tau = tauMs(500, 1000)
    const s = stateAt({ phase: 'charge', tms: 500, tau, R: 500, C: 1000 })
    expect(s.u).toBeCloseTo(chargeU(500, tau), 9)
    expect(s.i).toBeCloseTo(chargeI(500, tau, 500), 9)
    expect(s.q).toBeCloseTo(1000 * s.u, 9)
    expect(s.e).toBeCloseTo(capE(1000, s.u), 12)
    expect(s.frac).toBeCloseTo(galvoFrac(s.i), 9)
  })

  it('采样曲线：首点 0、末点 ≈ U、点数 = n+1，且严格单调', () => {
    const tau = tauMs(500, 1000)
    const pts = sampleU(tau, 6, { n: 20 })
    expect(pts.length).toBe(21)
    expect(pts[0][0]).toBe(0)
    expect(pts[0][1]).toBeCloseTo(0, 9)
    expect(pts[20][0]).toBeCloseTo(5 * tau, 9)
    expect(pts[20][1] / 6).toBeCloseTo(0.993, 3)
    for (let k = 1; k < pts.length; k += 1) expect(pts[k][1]).toBeGreaterThanOrEqual(pts[k - 1][1])
  })

  it('放电采样从 U₀ 落到 ≈ 0', () => {
    const tau = tauMs(1000, 2200)
    const pts = sampleDisU(tau, 6, { n: 10 })
    expect(pts[0][1]).toBeCloseTo(6, 9)
    expect(pts[10][1] / 6).toBeLessThan(0.01)
  })
})

describe('capacitorChargeModel · 格式化', () => {
  it('τ 在 1 s 上下切换单位', () => {
    expect(fmtTau(500)).toBe('500 ms')
    expect(fmtTau(1000)).toBe('1.00 s')
    expect(fmtTau(94)).toBe('94 ms')
  })

  it('电流带正负号与单位，Q、W 按量级换单位', () => {
    expect(fmtI(0.012)).toBe('12.0 mA')
    expect(fmtI(-0.012)).toBe('−12.0 mA')
    expect(fmtQ(6000)).toBe('6.00 mC')
    expect(fmtQ(470)).toBe('470 μC')
    expect(fmtE(0.018)).toBe('18.0 mJ')
    expect(fmtU(6)).toBe('6.00 V')
    expect(fmtR(1000)).toBe('1 kΩ')
    expect(fmtR(500)).toBe('500 Ω')
    expect(fmtC(2200)).toBe('2200 μF')
  })
})