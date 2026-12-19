import { describe, it, expect } from 'vitest'
import {
  H, E_CHARGE, HC_EV_NM, H_OVER_E, MATERIALS, MAT_KEYS,
  freqOf, wavelengthOf, photonEnergyEV, cutoffWavelength, cutoffFreq,
  maxKineticEV, isEmitting, stoppingVoltage, satCurrent, photocurrent,
  uiCurve, scanEndU, planckFit, wavelengthColor, U_MIN, U_MAX, lamRangeOf, clampLambda,
} from './photoelectricModel'

describe('光电效应模型 · 常量与单位', () => {
  it('hc ≈ 1240 eV·nm，h/e ≈ 4.136e-15 V·s', () => {
    expect(HC_EV_NM).toBeGreaterThan(1239.5)
    expect(HC_EV_NM).toBeLessThan(1240.5)
    expect(H_OVER_E).toBeCloseTo(4.136e-15, 3)
  })
  it('λ ↔ ν 互逆', () => {
    for (const lam of [220, 300, 400, 550, 700]) {
      expect(wavelengthOf(freqOf(lam))).toBeCloseTo(lam, 6)
    }
    expect(freqOf(300) / 1e14).toBeCloseTo(9.9933, 3)
  })
  it('三种材料逸出功符合中学教材表', () => {
    expect(MAT_KEYS).toEqual(['zinc', 'sodium', 'cesium'])
    expect(MATERIALS.zinc.W0).toBe(3.34)
    expect(MATERIALS.sodium.W0).toBe(2.29)
    expect(MATERIALS.cesium.W0).toBe(1.9)
  })
})

describe('光子能量 · 截止频率 · 截止波长', () => {
  it('300 nm 紫外光子 4.13 eV；400 nm 紫光 3.10 eV', () => {
    expect(photonEnergyEV(300)).toBeCloseTo(4.133, 2)
    expect(photonEnergyEV(400)).toBeCloseTo(3.1, 2)
  })
  it('锌：λ₀ ≈ 371 nm，ν₀ ≈ 8.07×10¹⁴ Hz；且 hν₀ = W₀', () => {
    const l0 = cutoffWavelength('zinc')
    expect(l0).toBeGreaterThan(370)
    expect(l0).toBeLessThan(373)
    expect(cutoffFreq('zinc') / 1e14).toBeCloseTo(8.075, 2)
    expect(freqOf(l0) / 1e14).toBeCloseTo(8.075, 3)
    expect(photonEnergyEV(l0)).toBeCloseTo(3.34, 3)
  })
  it('钠 λ₀ ≈ 541 nm；铯 λ₀ ≈ 653 nm', () => {
    expect(cutoffWavelength('sodium')).toBeGreaterThan(540)
    expect(cutoffWavelength('sodium')).toBeLessThan(543)
    expect(cutoffWavelength('cesium')).toBeGreaterThan(651)
    expect(cutoffWavelength('cesium')).toBeLessThan(654)
  })
})

describe('截止频率：频率不够，光再强也不逸出', () => {
  it('锌 + 400 nm 紫光（ν = 7.50×10¹⁴ Hz < ν₀）→ 不逸出，E_km = 0，Uc = 0', () => {
    expect(freqOf(400)).toBeLessThan(cutoffFreq('zinc'))
    expect(isEmitting('zinc', 400)).toBe(false)
    expect(maxKineticEV('zinc', 400)).toBe(0)
    expect(stoppingVoltage('zinc', 400)).toBe(0)
    // 光强拉满也没有光电流
    expect(photocurrent('zinc', 400, 100, 1.2)).toBe(0)
    expect(photocurrent('zinc', 400, 100, 0)).toBe(0)
    expect(photocurrent('zinc', 400, 100, -1.5)).toBe(0)
  })
  it('锌 + 300 nm 紫外（ν = 9.99×10¹⁴ Hz > ν₀）→ 逸出，E_km = 0.793 eV', () => {
    expect(isEmitting('zinc', 300)).toBe(true)
    expect(maxKineticEV('zinc', 300)).toBeCloseTo(0.793, 3)
    expect(stoppingVoltage('zinc', 300)).toBeCloseTo(0.793, 3)
  })
  it('恰在截止波长处不逸出（边界）', () => {
    const l0 = cutoffWavelength('zinc')
    expect(isEmitting('zinc', l0)).toBe(false)
    expect(isEmitting('zinc', l0 - 0.5)).toBe(true)
  })
  it('钠、铯可被可见光激发，锌不行', () => {
    expect(isEmitting('sodium', 450)).toBe(true)
    expect(isEmitting('cesium', 550)).toBe(true)
    expect(isEmitting('zinc', 550)).toBe(false)
    expect(isEmitting('cesium', 700)).toBe(false)
  })
})

describe('遏止电压 Uc = (hν − W₀)/e', () => {
  it('E_km = eUc（数值相等：eV ↔ V）', () => {
    for (const [m, lam] of [['zinc', 300], ['zinc', 240], ['sodium', 450], ['cesium', 550]]) {
      expect(stoppingVoltage(m, lam)).toBeCloseTo(maxKineticEV(m, lam), 9)
    }
    expect(stoppingVoltage('zinc', 240)).toBeCloseTo(1.827, 3)
    expect(stoppingVoltage('sodium', 450)).toBeCloseTo(0.466, 3)
    expect(stoppingVoltage('cesium', 550)).toBeCloseTo(0.355, 3)
  })
  it('Uc 与光强无关（只随 λ、材料变）', () => {
    const uc = stoppingVoltage('zinc', 300)
    for (let k = 0; k < 4; k++) {
      expect(stoppingVoltage('zinc', 300)).toBe(uc)
      expect(scanEndU('zinc', 300)).toBeCloseTo(-(uc + 0.05), 9)
    }
  })
  it('Uc–ν 为直线：斜率 k = h/e（与材料无关），纵截距 −W₀/e，横截距 ν₀', () => {
    for (const m of MAT_KEYS) {
      const l0 = cutoffWavelength(m)
      const lams = [l0 * 0.55, l0 * 0.65, l0 * 0.75, l0 * 0.85, l0 * 0.95]
      const pts = lams.map(lam => ({ nu: freqOf(lam), uc: stoppingVoltage(m, lam) }))
      const fit = planckFit(pts)
      expect(fit.slope).toBeCloseTo(H_OVER_E, 21) // 相对误差 < 1e-6
      expect(Math.abs(fit.h - H) / H).toBeLessThan(1e-9)
      expect(fit.intercept).toBeCloseTo(-MATERIALS[m].W0, 6)
      // 横轴截距：ν₀ = −intercept/slope
      expect(-fit.intercept / fit.slope / 1e14).toBeCloseTo(cutoffFreq(m) / 1e14, 3)
    }
  })
  it('锌的 5 组测量点（300/285/270/255/240 nm）拟合 h ≈ 6.626e-34', () => {
    const pts = [300, 285, 270, 255, 240].map(lam => ({ nu: freqOf(lam), uc: stoppingVoltage('zinc', lam) }))
    const fit = planckFit(pts)
    expect(Math.abs(fit.h - 6.626e-34) / 6.626e-34).toBeLessThan(1e-9)
    expect(fit.n).toBe(5)
  })
  it('拟合需要至少 2 个不同频率点', () => {
    expect(planckFit([])).toBeNull()
    expect(planckFit([{ nu: 1e15, uc: 0.5 }])).toBeNull()
    expect(planckFit([{ nu: 1e15, uc: 0.5 }, { nu: 1e15, uc: 0.6 }])).toBeNull()
  })
})

describe('光电流 I(U)：饱和、截止、光强', () => {
  it('无逸出时 I ≡ 0', () => {
    for (const U of [U_MIN, -0.5, 0, 0.6, U_MAX]) expect(photocurrent('zinc', 400, 100, U)).toBe(0)
    expect(scanEndU('zinc', 400)).toBeNull()
  })
  it('反向电压达到 Uc 时 I = 0；略大于 −Uc 时 I > 0', () => {
    const uc = stoppingVoltage('zinc', 300)
    expect(photocurrent('zinc', 300, 60, -uc)).toBe(0)
    expect(photocurrent('zinc', 300, 60, -uc - 0.05)).toBe(0)
    expect(photocurrent('zinc', 300, 60, -uc + 0.01)).toBeGreaterThan(0)
    expect(photocurrent('zinc', 300, 60, -uc + 0.2)).toBeGreaterThan(photocurrent('zinc', 300, 60, -uc + 0.01))
  })
  it('I(U) 单调不减，正向电压下趋于饱和 I_sat，不超过 I_sat', () => {
    const pts = uiCurve('zinc', 300, 60, U_MIN, U_MAX, 200)
    const sat = satCurrent(60)
    expect(sat).toBeCloseTo(1.44, 9)
    for (let k = 1; k < pts.length; k++) expect(pts[k].i).toBeGreaterThanOrEqual(pts[k - 1].i - 1e-12)
    for (const p of pts) expect(p.i).toBeLessThanOrEqual(sat + 1e-12)
    expect(photocurrent('zinc', 300, 60, U_MAX)).toBeCloseTo(sat, 2)
    expect(photocurrent('zinc', 300, 60, U_MAX)).toBeLessThan(sat)
  })
  it('光强加倍 → 同一电压下光电流加倍（I_sat ∝ 光强）；Uc 不变', () => {
    for (const U of [-0.5, 0, 0.6]) {
      const i1 = photocurrent('zinc', 300, 30, U)
      const i2 = photocurrent('zinc', 300, 60, U)
      expect(i2).toBeCloseTo(2 * i1, 9)
    }
    expect(satCurrent(100)).toBeCloseTo(2.4, 9)
    expect(satCurrent(10)).toBeCloseTo(0.24, 9)
    // 光强被夹在 [10,100]
    expect(satCurrent(0)).toBe(satCurrent(10))
    expect(satCurrent(300)).toBe(satCurrent(100))
  })
  it('自动扫描终点 U_end < −Uc，电流为 0', () => {
    const end = scanEndU('zinc', 300)
    expect(end).toBeLessThan(-stoppingVoltage('zinc', 300))
    expect(photocurrent('zinc', 300, 60, end)).toBe(0)
  })
  it('波长越短（ν 越大）→ E_km、Uc 越大；同一光强下 I_sat 不变但 Uc 右移', () => {
    expect(stoppingVoltage('zinc', 240)).toBeGreaterThan(stoppingVoltage('zinc', 300))
    // 同一材料、同一光强，正向饱和区电流与 λ 无关
    expect(photocurrent('zinc', 300, 60, 1.2)).toBeCloseTo(photocurrent('zinc', 240, 60, 1.2), 2)
  })
})

describe('示意颜色', () => {
  it('紫外/可见/红各有颜色', () => {
    expect(wavelengthColor(300)).toBe('#AB47BC')
    expect(typeof wavelengthColor(450)).toBe('string')
    expect(wavelengthColor(680)).not.toBe(wavelengthColor(300))
  })
  it('每种材料的波长量程内 Uc 都落在电压表量程 [−2.0, +1.2] V 内', () => {
    for (const m of MAT_KEYS) {
      const r = lamRangeOf(m)
      expect(r.max).toBe(700)
      expect((r.min) % 5).toBe(0)
      expect(stoppingVoltage(m, r.min)).toBeGreaterThan(0.3)
      expect(stoppingVoltage(m, r.min)).toBeLessThan(1.9)
      expect(isEmitting(m, r.min)).toBe(true)
      expect(isEmitting(m, r.max)).toBe(false)
      // 量程内 245..700 的任意 λ（即使非该材料专属量程）Uc 也不超过 1.9 V
      expect(clampLambda(m, 100)).toBe(r.min)
      expect(clampLambda(m, 9999)).toBe(r.max)
    }
    expect(stoppingVoltage('zinc', 245)).toBeCloseTo(1.721, 2)
    expect(stoppingVoltage('cesium', 460)).toBeCloseTo(0.796, 2)
  })
  it('常量自洽：H / E_CHARGE = H_OVER_E', () => {
    expect(H / E_CHARGE).toBe(H_OVER_E)
  })
})