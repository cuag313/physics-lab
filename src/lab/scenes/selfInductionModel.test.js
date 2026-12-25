import { describe, it, expect } from 'vitest'
import {
  SI, R_B, I_ON, I_L0, L2, M, TAU1, EM2_PEAK,
  Lof, tauOn, tauOff, onI, onEmf, offI, offU, lampP, brightOf,
  onBright, offBright, flashRatio, coilEnergy,
  mutualMake, mutualBreak, primaryI, xl, acI, secU,
  tauCoil, coilIL, secI, secBright,
  fmtTau, fmtI, fmtV, fmtH,
} from './selfInductionModel.js'

describe('selfInductionModel · 口径常量', () => {
  it('电池 6 V、灯 2 W/18 Ω、线圈直流电阻 2 Ω', () => {
    expect(SI.U).toBe(6)
    expect(SI.R_LAMP).toBe(18)
    expect(SI.P_LAMP).toBe(2)
    expect(SI.R_COIL).toBe(2)
  })

  it('通电支路总电阻 R_B = 20 Ω，稳态 I = U/R_B = 0.30 A', () => {
    expect(R_B).toBe(20)
    expect(I_ON).toBeCloseTo(0.3, 9)
  })

  it('断电前线圈稳态电流 I₀ = U/R_线 = 3 A（远大于灯的 0.33 A —— 这是能闪亮的原因）', () => {
    expect(I_L0).toBeCloseTo(3, 9)
    expect(I_L0 / (SI.U / SI.R_LAMP)).toBeCloseTo(9, 6)
  })
})

describe('selfInductionModel · 自感系数 L', () => {
  it('插铁芯后 L 明显变大', () => {
    expect(Lof(false)).toBe(6)
    expect(Lof(true)).toBe(18)
    expect(Lof(true) / Lof(false)).toBeGreaterThanOrEqual(3)
  })

  it('τ = L/R 与 L 成正比：L 三倍 ⇒ τ 三倍', () => {
    expect(tauOn(6)).toBeCloseTo(0.3, 9)
    expect(tauOn(18)).toBeCloseTo(0.9, 9)
    expect(tauOn(18) / tauOn(6)).toBeCloseTo(3, 9)
    expect(tauOff(6)).toBeCloseTo(6 / 18, 9)
    expect(tauOff(18)).toBeCloseTo(1.0, 9)
  })
})

describe('selfInductionModel · ① 通电自感', () => {
  it('I(0)=0，I(τ)=63.2% I∞，I(5τ)≈99.3%，I(∞)=U/R', () => {
    const L = 6
    const tau = tauOn(L)
    expect(onI(0, L)).toBeCloseTo(0, 12)
    expect(onI(tau, L) / I_ON).toBeCloseTo(SI.TAU_1, 3)
    expect(onI(5 * tau, L) / I_ON).toBeCloseTo(SI.TAU_5, 3)
    expect(onI(1e6, L)).toBeCloseTo(I_ON, 9)
  })

  it('自感电动势 ε_L(0) = −U（与电流反向，阻碍增大），随后按 e^(−t/τ) 衰减到 0', () => {
    const L = 6
    const tau = tauOn(L)
    expect(onEmf(0, L)).toBeCloseTo(-SI.U, 9)
    expect(onEmf(tau, L)).toBeCloseTo(-SI.U * 0.368, 2)
    expect(Math.abs(onEmf(5 * tau, L))).toBeLessThan(SI.U * 0.008)
    // 单调回升（越来越接近 0）
    let prev = -Infinity
    for (const t of [0, 0.1, 0.3, 0.6, 1.5]) {
      const e = onEmf(t, L)
      expect(e).toBeGreaterThan(prev)
      prev = e
    }
  })

  it('灯由暗到亮：亮度从 0 升到 81%（线圈占 2 Ω，灯略暗于额定），插铁芯后同样时刻更暗', () => {
    expect(onBright(0, 6)).toBeCloseTo(0, 9)
    expect(onBright(1e6, 6)).toBeCloseTo(0.81, 3)
    const t = 0.3
    expect(onBright(t, 18)).toBeLessThan(onBright(t, 6))
  })

  it('KVL 成立：U = I·R_B + L·dI/dt（用数值微分校核）', () => {
    const L = 6
    const h = 1e-5
    for (const t of [0.05, 0.2, 0.5, 1.0]) {
      const didt = (onI(t + h, L) - onI(t - h, L)) / (2 * h)
      const back = onI(t, L) * R_B + L * didt
      expect(back).toBeCloseTo(SI.U, 6)
    }
  })
})

describe('selfInductionModel · ② 断电自感', () => {
  it('电流从 I₀=3 A 指数衰减，τ′ = L/R_灯', () => {
    const L = 6
    const tau = tauOff(L)
    expect(offI(0, L)).toBeCloseTo(I_L0, 9)
    expect(offI(tau, L) / I_L0).toBeCloseTo(0.368, 3)
    expect(offI(5 * tau, L) / I_L0).toBeCloseTo(0.0067, 3)
  })

  it('断开瞬间灯两端电压 = I₀·R = 54 V，远高于稳态 6 V', () => {
    expect(offU(0, 6)).toBeCloseTo(54, 9)
    expect(offU(0, 6) / SI.U).toBeCloseTo(9, 6)
  })

  it('闪亮倍数 = I₀²R/P_额 = 81 倍，亮度上限 1.6 防画成纯白', () => {
    expect(flashRatio()).toBeCloseTo(81, 6)
    expect(brightOf(lampP(I_L0))).toBe(1.6)
    expect(brightOf(lampP(I_ON))).toBeCloseTo(0.81, 6)
  })

  it('线圈储能 ½LI²：无铁芯 27 J、插铁芯 81 J', () => {
    expect(coilEnergy(6)).toBeCloseTo(27, 9)
    expect(coilEnergy(18)).toBeCloseTo(81, 9)
  })

  it('插铁芯后闪亮持续更久（1.2 s 时仍有明显电流）', () => {
    expect(offI(1.2, 18)).toBeGreaterThan(offI(1.2, 6))
    expect(offBright(1.2, 18)).toBeGreaterThan(offBright(1.2, 6))
  })
})

describe('selfInductionModel · ③ 互感（可拆变压器）', () => {
  it('L₂ = L₁(n₂/n₁)² = 3.2 H，M = k√(L₁L₂) = 1.44 H，τ₁ = 0.133 s', () => {
    expect(L2).toBeCloseTo(3.2, 9)
    expect(M).toBeCloseTo(1.44, 9)
    expect(TAU1).toBeCloseTo(0.8 / 6, 9)
  })

  it('ε₂ = M·dI₁/dt：合闸峰值 10.8 V，断电反向同峰值，5τ 后基本为 0', () => {
    expect(EM2_PEAK).toBeCloseTo(10.8, 9)
    expect(mutualMake(0)).toBeCloseTo(10.8, 9)
    expect(mutualBreak(0)).toBeCloseTo(-10.8, 9)
    expect(Math.abs(mutualMake(5 * TAU1))).toBeLessThan(0.1)
  })

  it('原线圈电流：合闸升到 U/R₁ = 1 A，断电从 1 A 衰减', () => {
    expect(primaryI(1e6, true)).toBeCloseTo(1, 6)
    expect(primaryI(0, false)).toBeCloseTo(1, 9)
  })

  it('变压器 U₂ = U₁·n₂/n₁ = 12 V', () => {
    expect(secU()).toBeCloseTo(12, 9)
    expect(secU(6, 200, 200)).toBeCloseTo(6, 9)
  })

  it('感抗 X_L = 2πfL：直流为 0（全通），1 kHz 时把电感「堵住」', () => {
    expect(xl(0, 0.8)).toBe(0)
    expect(xl(50, 0.8)).toBeCloseTo(251.33, 2)
    expect(acI(0, 0.8)).toBeCloseTo(3, 6)          // 直流：只剩线圈电阻
    expect(acI(50, 0.8)).toBeLessThan(0.03)        // 工频：几乎不通
    expect(acI(50, 0.8)).toBeLessThan(acI(0, 0.8))
  })
})

describe('selfInductionModel · 断电自感电路里的线圈电流建立与副回路', () => {
  it('τ_L = L/R_线：无铁芯 3 s、插铁芯 9 s；I_L(τ)=63.2%×3 A，∞ → 3 A', () => {
    expect(tauCoil(6)).toBeCloseTo(3, 9)
    expect(tauCoil(18)).toBeCloseTo(9, 9)
    expect(coilIL(0, 6)).toBeCloseTo(0, 9)
    expect(coilIL(3, 6) / I_L0).toBeCloseTo(0.632, 3)
    expect(coilIL(1e6, 6)).toBeCloseTo(I_L0, 6)
  })

  it('副回路：ε₂ = 10.8 V ⇒ I₂ = 0.49 A、灯 2.2 倍额定；衰减后熄灭', () => {
    expect(secI(EM2_PEAK)).toBeCloseTo(0.491, 3)
    expect(lampP(secI(EM2_PEAK)) / SI.P_LAMP).toBeCloseTo(2.17, 1)   // 2.17 倍额定
    expect(secBright(EM2_PEAK)).toBe(1.6)                            // 画的时候钳到 1.6
    expect(secBright(0)).toBe(0)
  })
})

describe('selfInductionModel · 格式', () => {
  it('τ、电流、电压、电感的显示格式', () => {
    expect(fmtTau(0.3)).toBe('300 ms')
    expect(fmtTau(1)).toBe('1.00 s')
    expect(fmtI(0.06)).toBe('60 mA')
    expect(fmtI(3)).toBe('3.00 A')
    expect(fmtV(10.8)).toBe('10.80 V')
    expect(fmtH(18)).toBe('18.0 H')
  })
})