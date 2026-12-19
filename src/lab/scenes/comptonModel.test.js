import { describe, it, expect } from 'vitest'
import {
  H_PLANCK, M_E, C, MEC2_KEV, HC_KEV_PM, LAMBDA0_MO_PM, SOURCES,
  lambdaC, clampTheta, energyFromLambda, lambdaFromEnergy, comptonShift,
  comptonScatter, recoilAngleDeg, kleinNishinaRatio, shiftTable,
  fitThroughOrigin, shiftPoints,
} from './comptonModel'

const LAM = LAMBDA0_MO_PM

describe('康普顿散射物理模型', () => {
  it('物理常数与单位换算', () => {
    expect(lambdaC()).toBeCloseTo(2.42631, 3) // pm
    expect((H_PLANCK / (M_E * C)) * 1e12).toBeCloseTo(lambdaC(), 12)
    expect(HC_KEV_PM).toBeCloseTo(1239.842, 2) // keV·pm
    expect(((H_PLANCK * C) / 1.602176634e-19) * 1e9).toBeCloseTo(HC_KEV_PM, 2)
    expect(MEC2_KEV).toBeCloseTo(511.0, 0)
  })

  it('光子能量与波长换算（E = hc/λ）', () => {
    expect(energyFromLambda(71.08)).toBeCloseTo(17.443, 2) // Mo Kα ≈ 17.44 keV
    expect(energyFromLambda(154.18)).toBeCloseTo(8.041, 2) // Cu Kα ≈ 8.04 keV
    expect(energyFromLambda(1.873)).toBeCloseTo(662.0, 0) // ¹³⁷Cs 662 keV
    expect(lambdaFromEnergy(17.443)).toBeCloseTo(71.08, 1)
    expect(lambdaFromEnergy(energyFromLambda(95.5))).toBeCloseTo(95.5, 10)
    expect(SOURCES.mo.lambdaPm).toBe(LAMBDA0_MO_PM)
  })

  it('clampTheta 边界与非法值', () => {
    expect(clampTheta(-20)).toBe(0)
    expect(clampTheta(200)).toBe(180)
    expect(clampTheta('45')).toBe(45)
    expect(clampTheta(NaN)).toBe(90)
    expect(clampTheta('abc')).toBe(90)
    expect(clampTheta(undefined)).toBe(90)
  })

  it('康普顿频移 Δλ = λc(1 − cosθ) 的典型角', () => {
    const lc = lambdaC()
    expect(comptonShift(0)).toBeCloseTo(0, 12)
    expect(comptonShift(60)).toBeCloseTo(0.5 * lc, 9)
    expect(comptonShift(90)).toBeCloseTo(lc, 9)
    expect(comptonShift(120)).toBeCloseTo(1.5 * lc, 9)
    expect(comptonShift(180)).toBeCloseTo(2 * lc, 9)
    expect(comptonShift(45)).toBeCloseTo(lc * (1 - Math.SQRT1_2), 9)
    expect(comptonShift(90)).toBeCloseTo(2.42631, 4)
    expect(comptonShift(180)).toBeCloseTo(4.85262, 4)
  })

  it('Δλ 随 θ 单调递增（0°→180°）', () => {
    let prev = -1
    for (let th = 0; th <= 180; th += 5) {
      const d = comptonShift(th)
      expect(d).toBeGreaterThan(prev)
      prev = d
    }
  })

  it('Δλ 只由 θ 决定，与入射波长无关', () => {
    for (const th of [30, 60, 90, 120, 180]) {
      const a = comptonScatter(th, SOURCES.mo.lambdaPm).dLambdaPm
      const b = comptonScatter(th, SOURCES.cu.lambdaPm).dLambdaPm
      const c = comptonScatter(th, SOURCES.cs.lambdaPm).dLambdaPm
      expect(a).toBeCloseTo(b, 12)
      expect(a).toBeCloseTo(c, 12)
    }
  })

  it('θ = 90° 时钼靶 X 射线的完整散射结果', () => {
    const r = comptonScatter(90)
    expect(r.dLambdaPm).toBeCloseTo(2.42631, 4)
    expect(r.lambdaPrimePm).toBeCloseTo(73.506, 2)
    expect(r.lambdaPrimePm).toBeCloseTo(r.lambdaPm + r.dLambdaPm, 12)
    expect(r.eInKeV).toBeCloseTo(17.443, 2)
    expect(r.eOutKeV).toBeCloseTo(16.867, 2)
    expect(r.keKeV).toBeCloseTo(0.576, 2)
    expect(r.energyCheck).toBeCloseTo(0, 9)
    expect(r.relativeShift).toBeCloseTo(0.03413, 4)
    expect(r.betaE).toBeCloseTo(0.0475, 3)
    expect(r.phiDeg).toBeCloseTo(44.03, 1)
  })

  it('θ = 180° 时波长偏移最大、电子沿入射方向反冲', () => {
    const r = comptonScatter(180)
    expect(r.dLambdaPm).toBeCloseTo(4.85262, 4)
    expect(r.lambdaPrimePm).toBeCloseTo(75.933, 2)
    expect(r.eOutKeV).toBeCloseTo(16.328, 2)
    expect(r.keKeV).toBeCloseTo(1.115, 2)
    expect(r.phiDeg).toBeCloseTo(0, 6)
    expect(r.energyCheck).toBeCloseTo(0, 9)
  })

  it('θ = 0° 无频移：光子能量不变、电子不动', () => {
    const r = comptonScatter(0)
    expect(r.dLambdaPm).toBeCloseTo(0, 12)
    expect(r.lambdaPrimePm).toBeCloseTo(LAM, 12)
    expect(r.eOutKeV).toBeCloseTo(r.eInKeV, 10)
    expect(r.keKeV).toBeCloseTo(0, 10)
    expect(r.peKeVc).toBeLessThan(1e-9)
    expect(r.phiDeg).toBe(0)
    expect(r.betaE).toBe(0)
  })

  it('能量守恒：E₀ = E′ + Eₖ，且 E′ 随 θ 单调减小、Eₖ 随 θ 单调增大', () => {
    let prevOut = Infinity
    let prevKe = -1
    for (let th = 0; th <= 180; th += 10) {
      const r = comptonScatter(th)
      expect(r.eInKeV).toBeCloseTo(17.443, 2)
      expect(r.eOutKeV + r.keKeV).toBeCloseTo(r.eInKeV, 10)
      expect(r.eOutKeV).toBeLessThan(prevOut + 1e-12)
      expect(r.keKeV).toBeGreaterThan(prevKe)
      expect(r.keKeV).toBeGreaterThanOrEqual(0)
      prevOut = r.eOutKeV
      prevKe = r.keKeV
    }
  })

  it('相对论动能与动量自洽：pₑc = √(T² + 2T·mₑc²)', () => {
    for (const th of [20, 45, 75, 90, 135, 180]) {
      const r = comptonScatter(th)
      expect(r.peKeVc).toBeCloseTo(r.peFromKinetic, 7)
    }
    // 动量三角形：p₀ = p′cosθ + pₑcosφ，0 = p′sinθ − pₑsinφ
    const r = comptonScatter(60)
    const rad = (60 * Math.PI) / 180
    const phi = (r.phiDeg * Math.PI) / 180
    expect(r.eOutKeV * Math.cos(rad) + r.peKeVc * Math.cos(phi)).toBeCloseTo(r.eInKeV, 9)
    expect(r.eOutKeV * Math.sin(rad) - r.peKeVc * Math.sin(phi)).toBeCloseTo(0, 9)
  })

  it('电子 γ、β 与动能一致，速度远小于光速', () => {
    for (const th of [30, 60, 90, 120, 180]) {
      const r = comptonScatter(th)
      expect(r.gammaE).toBeGreaterThan(1)
      expect((r.gammaE - 1) * MEC2_KEV).toBeCloseTo(r.keKeV, 9)
      expect(r.betaE).toBeGreaterThan(0)
      expect(r.betaE).toBeLessThan(0.1) // 17.4 keV 的 X 射线只能把电子加速到约 0.02c–0.07c
      expect(r.betaE).toBeCloseTo(Math.sqrt(1 - 1 / (r.gammaE * r.gammaE)), 12)
    }
    expect(comptonScatter(180).betaE).toBeGreaterThan(comptonScatter(90).betaE)
  })

  it('反冲角 tanφ = cot(θ/2)/(1 + E₀/mₑc²) 与动量分量法一致', () => {
    for (const th of [10, 30, 60, 90, 120, 150, 175]) {
      const r = comptonScatter(th)
      expect(recoilAngleDeg(th)).toBeCloseTo(r.phiDeg, 6)
    }
    expect(recoilAngleDeg(180)).toBe(0)
    expect(recoilAngleDeg(90)).toBeCloseTo(44.03, 1)
    expect(recoilAngleDeg(60)).toBeCloseTo(59.16, 1)
    expect(recoilAngleDeg(120)).toBeCloseTo(29.2, 1)
    expect(recoilAngleDeg(1e-5)).toBeGreaterThan(89.99)
    // φ 随 θ 增大单调减小
    let prev = 91
    for (const th of [1, 30, 60, 90, 120, 150, 179]) {
      const p = recoilAngleDeg(th)
      expect(p).toBeLessThan(prev)
      prev = p
    }
  })

  it('入射波长越短，相对频移 Δλ/λ 越大（γ 射线比 X 射线更显著）', () => {
    const mo = comptonScatter(180, SOURCES.mo.lambdaPm).relativeShift
    const cu = comptonScatter(180, SOURCES.cu.lambdaPm).relativeShift
    const cs = comptonScatter(180, SOURCES.cs.lambdaPm).relativeShift
    expect(mo).toBeGreaterThan(cu)
    expect(cs).toBeGreaterThan(1) // 662 keV γ 光子背散射波长增大 2.6 倍
    expect(cs).toBeCloseTo(4.85262 / 1.873, 3)
  })

  it('Klein–Nishina 角分布：前向归一化、90° 约为一半、后向略升', () => {
    expect(kleinNishinaRatio(0)).toBeCloseTo(1, 10)
    expect(kleinNishinaRatio(90)).toBeCloseTo(0.5355, 3)
    expect(kleinNishinaRatio(90)).toBeLessThan(1)
    expect(kleinNishinaRatio(180)).toBeCloseTo(1.1437, 3)
    for (const th of [0, 45, 90, 135, 180]) expect(kleinNishinaRatio(th)).toBeGreaterThan(0)
  })

  it('偏移表覆盖典型角，数值与公式一致', () => {
    const tab = shiftTable()
    expect(tab.length).toBe(8)
    expect(tab[0].dLambdaPm).toBeCloseTo(0, 12)
    expect(tab.find(r => r.thetaDeg === 90).dLambdaPm).toBeCloseTo(lambdaC(), 9)
    expect(tab.find(r => r.thetaDeg === 180).dLambdaPm).toBeCloseTo(2 * lambdaC(), 9)
    for (const row of tab) {
      expect(row.dLambdaPm).toBeCloseTo(lambdaC() * row.oneMinusCos, 9)
      expect(row.lambdaPrimePm).toBeCloseTo(LAM + row.dLambdaPm, 9)
    }
  })

  it('过原点线性拟合：斜率就是电子的康普顿波长 λc', () => {
    const pts = shiftPoints()
    expect(pts.length).toBe(5)
    expect(pts[pts.length - 1].x).toBeCloseTo(2, 10) // θ=180° → 1−cosθ = 2
    const fit = fitThroughOrigin(pts)
    expect(fit.slope).toBeCloseTo(lambdaC(), 6)
    expect(fit.maxResid).toBeLessThan(1e-9)
    expect(fit.n).toBe(5)
    // 数据点含斜率误差时，过原点拟合给出最小二乘解
    const f2 = fitThroughOrigin([{ x: 0.5, y: 1.1 }, { x: 1.0, y: 2.5 }, { x: 2.0, y: 4.9 }])
    expect(f2.slope).toBeCloseTo((0.55 + 2.5 + 9.8) / (0.25 + 1 + 4), 12)
    expect(fitThroughOrigin([]).slope).toBe(0)
  })

  it('数值自检汇总：四项典型角的 Δλ、λ′、E′、Eₖ、φ', () => {
    const rows = [0, 45, 90, 180].map(th => comptonScatter(th))
    expect(rows.map(r => +r.dLambdaPm.toFixed(3))).toEqual([0, 0.711, 2.426, 4.853])
    expect(rows.map(r => +r.lambdaPrimePm.toFixed(2))).toEqual([71.08, 71.79, 73.51, 75.93])
    expect(rows.map(r => +r.eOutKeV.toFixed(2))).toEqual([17.44, 17.27, 16.87, 16.33])
    expect(rows.map(r => +r.keKeV.toFixed(3))).toEqual([0, 0.173, 0.576, 1.115])
    expect(rows.map(r => +r.phiDeg.toFixed(1))).toEqual([0, 66.8, 44.0, 0])
  })
})