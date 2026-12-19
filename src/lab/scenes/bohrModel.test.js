import { describe, it, expect } from 'vitest'
import {
  HC_EV_NM, R_MODEL, R_ACCEPTED, GRATING_D_NM, THETA_MIN, THETA_MAX, THETA_SCAN_MAX, MATCH_TOL_DEG,
  levelEnergyEV, energyLevels, energyGapEV, seriesNameOf, seriesMeta,
  photonFreqHz, photonWavelengthNm, photonEnergyEV, regionOf, wavelengthColor, colorNameOf,
  transitionOf, seriesLines, seriesLimitNm, balmerVisibleLines, rydbergFromLine,
  diffractionAngleDeg, wavelengthFromAngleDeg, matchBalmer, balmerRydbergCheck,
} from './bohrModel'

const near = (a, b, eps) => expect(Math.abs(a - b)).toBeLessThanOrEqual(eps)

describe('能级 E_n = −13.6/n² eV', () => {
  it('基态 E₁ = −13.6 eV，E₂ = −3.40 eV，E∞ = 0', () => {
    expect(levelEnergyEV(1)).toBeCloseTo(-13.6, 10)
    expect(levelEnergyEV(2)).toBeCloseTo(-3.4, 10)
    expect(levelEnergyEV(3)).toBeCloseTo(-13.6 / 9, 10)
    expect(levelEnergyEV(Infinity)).toBe(0)
  })
  it('非法能级返回 null', () => {
    expect(levelEnergyEV(0)).toBeNull()
    expect(levelEnergyEV(-2)).toBeNull()
    expect(levelEnergyEV(1.5)).toBeNull()
    expect(levelEnergyEV(NaN)).toBeNull()
  })
  it('能级随 n 增大而升高（趋近 0）', () => {
    const ls = energyLevels(6)
    expect(ls.map(l => l.n)).toEqual([1, 2, 3, 4, 5, 6])
    for (let i = 1; i < ls.length; i++) expect(ls[i].E).toBeGreaterThan(ls[i - 1].E)
    expect(ls[ls.length - 1].E).toBeLessThan(0)
  })
  it('E₂ − E₁ = 10.2 eV（课本典型值）', () => {
    near(energyGapEV(2, 1), 10.2, 1e-9)
    near(energyGapEV(3, 2), 1.889, 1e-3)
    near(energyGapEV(4, 2), 2.55, 1e-9)
  })
  it('同能级能量差为 0，非法输入为 0', () => {
    expect(energyGapEV(2, 2)).toBe(0)
    expect(energyGapEV(0, 1)).toBe(0)
  })
})

describe('跃迁 photon: hν = ΔE，λ = hc/ΔE', () => {
  it('hc ≈ 1240 eV·nm（h=6.626×10⁻³⁴、c=2.998×10⁸、e=1.602×10⁻¹⁹ 算得 1240.0）', () => near(HC_EV_NM, 1240.0, 0.2))
  it('2 → 1：ΔE = 10.2 eV，λ ≈ 121.6 nm（莱曼 α，紫外）', () => {
    const t = transitionOf(2, 1)
    near(t.dE, 10.2, 1e-9)
    near(t.lambdaNm, 121.55, 0.1)
    expect(t.region).toBe('紫外')
    expect(t.visible).toBe(false)
    expect(t.seriesName).toBe('莱曼系')
    expect(t.colorName).toContain('紫外')
  })
  it('3 → 2：ΔE = 1.889 eV，λ ≈ 656.4 nm（Hα，红光）', () => {
    const t = transitionOf(3, 2)
    near(t.dE, 1.8888889, 1e-5)
    near(t.lambdaNm, 656.4, 0.3)
    expect(t.balmerName).toBe('Hα')
    expect(t.colorName).toBe('红')
    expect(t.visible).toBe(true)
    expect(t.seriesName).toBe('巴尔末系')
  })
  it('4 → 2：λ ≈ 486 nm（Hβ 蓝绿）；5 → 2：≈ 434 nm（Hγ）；6 → 2：≈ 410 nm（Hδ）', () => {
    const b = balmerVisibleLines()
    expect(b.map(l => l.name)).toEqual(['Hα', 'Hβ', 'Hγ', 'Hδ'])
    near(b[1].lambdaNm, 486.2, 0.4)
    near(b[2].lambdaNm, 434.1, 0.4)
    near(b[3].lambdaNm, 410.2, 0.4)
    expect(b[1].colorName).toBe('蓝绿')
    expect(b[2].colorName).toBe('蓝紫')
    expect(b[3].colorName).toBe('紫')
    // 四条谱线波长单调递减、颜色互不相同
    for (let i = 1; i < b.length; i++) expect(b[i].lambdaNm).toBeLessThan(b[i - 1].lambdaNm)
    expect(new Set(b.map(l => l.color)).size).toBe(4)
  })
  it('光子频率与能量满足 hν = ΔE（2→1：ν ≈ 2.47×10¹⁵ Hz）', () => {
    const t = transitionOf(2, 1)
    near(t.freqHz, 2.466e15, 0.01e15)
  })
  it('photonFreqHz / photonWavelengthNm / photonEnergyEV 互逆', () => {
    const dE = 1.889
    const lam = photonWavelengthNm(dE)
    near(photonEnergyEV(lam), dE, 1e-9)
    near(photonFreqHz(dE) * 1e-12, 456.6, 0.5) // THz
    expect(photonWavelengthNm(0)).toBe(Infinity)
  })
  it('跃迁方向：nHi ≤ nLo 或非整数返回 null；2→3 与 3→2 能量相同（吸收 = 发射的逆过程）', () => {
    expect(transitionOf(2, 2)).toBeNull()
    expect(transitionOf(3, 2)).not.toBeNull()
    expect(() => transitionOf(2, 3)).not.toThrow()
    expect(transitionOf(2, 3)).toBeNull()
    expect(transitionOf(2.5, 1)).toBeNull()
    expect(energyGapEV(3, 2)).toBeCloseTo(energyGapEV(2, 3), 12)
  })
  it('氢原子可见谱线全部来自巴尔末系（n→2）：3→1 莱曼系在紫外', () => {
    expect(transitionOf(3, 1).region).toBe('紫外')
    near(transitionOf(3, 1).lambdaNm, 102.6, 0.2)
    expect(transitionOf(4, 3).region).toBe('红外')
    near(transitionOf(4, 3).lambdaNm, 1875.5, 1.0)
  })
})

describe('线系、线系限与里德伯常量', () => {
  it('线系名：n=1 莱曼系，n=2 巴尔末系，n=3 帕邢系', () => {
    expect(seriesNameOf(1)).toBe('莱曼系')
    expect(seriesNameOf(2)).toBe('巴尔末系')
    expect(seriesNameOf(3)).toBe('帕邢系')
    expect(seriesMeta(2).band).toBe('可见区')
    expect(seriesMeta(3).band).toBe('红外')
  })
  it('线系内谱线随 nHi 增大波长变短并趋近线系限', () => {
    const lyman = seriesLines(1, 4)
    expect(lyman).toHaveLength(4)
    for (let i = 1; i < lyman.length; i++) expect(lyman[i].lambdaNm).toBeLessThan(lyman[i - 1].lambdaNm)
    const lim = seriesLimitNm(1)
    near(lim, 91.16, 0.1)
    expect(lim).toBeLessThan(lyman[3].lambdaNm)
    expect(seriesLines(2, 3)[2].lambdaNm).toBeGreaterThan(seriesLimitNm(2))
    near(seriesLimitNm(2), 364.7, 0.3)
    near(seriesLimitNm(3), 820.5, 0.5)
  })
  it('由 E_n = −13.6/n² eV 推出的 R ≈ 1.097×10⁷ m⁻¹，与公认值偏差 < 0.1%', () => {
    near(R_MODEL / 1e7, 1.0969, 0.001)
    expect(Math.abs(R_MODEL - R_ACCEPTED) / R_ACCEPTED).toBeLessThan(0.001)
  })
  it('巴尔末 4 条谱线反算 R 一致，且等于 R_MODEL', () => {
    for (const l of balmerVisibleLines()) {
      near(rydbergFromLine(l.lambdaNm, l.nHi, 2), R_MODEL, 1)
    }
    const chk = balmerRydbergCheck(balmerVisibleLines())
    expect(chk.n).toBe(4)
    expect(chk.ok).toBe(true)
    near(chk.meanR, R_MODEL, 1)
    expect(chk.dev).toBeLessThan(0.001)
    expect(rydbergFromLine(0, 3)).toBeNull()
    expect(rydbergFromLine(656, 2, 2)).toBeNull()
  })
  it('balmerRydbergCheck 不足 3 条返回 null', () => {
    expect(balmerRydbergCheck([])).toBeNull()
    expect(balmerRydbergCheck(balmerVisibleLines().slice(0, 2))).toBeNull()
  })
})

describe('波段与颜色', () => {
  it('波段边界：379.9 紫外 / 380 可见 / 750 可见 / 750.1 红外', () => {
    expect(regionOf(379.9)).toBe('紫外')
    expect(regionOf(380)).toBe('可见')
    expect(regionOf(750)).toBe('可见')
    expect(regionOf(750.1)).toBe('红外')
    expect(colorNameOf(121.6)).toContain('紫外')
    expect(colorNameOf(1875)).toContain('红外')
  })
  it('同一波段内 656 红、486 蓝绿、410 紫互不相同', () => {
    expect(wavelengthColor(656.4)).not.toBe(wavelengthColor(486.2))
    expect(wavelengthColor(486.2)).not.toBe(wavelengthColor(410.2))
  })
})

describe('光栅分光计（Tab2） d·sinθ = kλ', () => {
  it('光栅常量 d = 1/600 mm = 1666.67 nm', () => near(GRATING_D_NM, 1666.67, 0.01))
  it('λ → θ → λ 往返一致（四条巴尔末线）', () => {
    for (const l of balmerVisibleLines()) {
      const lam2 = wavelengthFromAngleDeg(l.thetaDeg)
      near(lam2, l.lambdaNm, 1e-6)
      expect(l.thetaDeg).toBeGreaterThan(THETA_MIN)
      expect(l.thetaDeg).toBeLessThan(THETA_SCAN_MAX)
      expect(l.thetaDeg).toBeLessThan(THETA_MAX)
    }
  })
  it('四条谱线衍射角排序：Hδ 14.2° < Hγ 15.1° < Hβ 17.0° < Hα 23.2°（波长越长衍射角越大）', () => {
    const b = balmerVisibleLines()
    near(b[3].thetaDeg, 14.25, 0.05)
    near(b[2].thetaDeg, 15.09, 0.05)
    near(b[1].thetaDeg, 16.97, 0.05)
    near(b[0].thetaDeg, 23.20, 0.05)
    for (let i = 1; i < b.length; i++) expect(b[i].thetaDeg).toBeLessThan(b[i - 1].thetaDeg)
  })
  it('衍射角单调：λ 增大 θ 增大；kλ > d 返回 null', () => {
    expect(diffractionAngleDeg(400)).toBeLessThan(diffractionAngleDeg(600))
    expect(diffractionAngleDeg(2000, 1)).toBeNull()
    expect(diffractionAngleDeg(0)).toBeNull()
  })
  it('matchBalmer：对准容差内命中最近谱线，容差不重叠、容差外返回 null', () => {
    const b = balmerVisibleLines()
    expect(matchBalmer(b[0].thetaDeg).name).toBe('Hα')
    expect(matchBalmer(b[0].thetaDeg + 0.2).name).toBe('Hα')
    expect(matchBalmer(b[0].thetaDeg - 0.2).name).toBe('Hα')
    expect(matchBalmer(11.0)).toBeNull()
    // 相邻谱线最小间距 > 2 × 容差，避免一次误判两条
    const angles = b.map(l => l.thetaDeg).sort((x, y) => x - y)
    for (let i = 1; i < angles.length; i++) expect(angles[i] - angles[i - 1]).toBeGreaterThan(2 * MATCH_TOL_DEG)
  })
  it('自动扫描范围覆盖全部 4 条谱线，且有余量', () => {
    const b = balmerVisibleLines()
    const minA = Math.min(...b.map(l => l.thetaDeg))
    const maxA = Math.max(...b.map(l => l.thetaDeg))
    expect(minA - THETA_MIN).toBeGreaterThan(2)
    expect(THETA_SCAN_MAX - maxA).toBeGreaterThan(2)
  })
})