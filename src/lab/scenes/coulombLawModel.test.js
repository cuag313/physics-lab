import { describe, it, expect } from 'vitest'
import {
  K, MG, GAIN, THETA_DRAW_MAX, force, thetaDeg, thetaDrawDeg, uN,
  Q_POINTS, R_POINTS, ratioOf, verdict, signedForce, routeErr,
} from './coulombLawModel.js'

describe('coulombLawModel · 库仑力', () => {
  it('k = 9.0e9，mg = 4.9e-3 N（0.5 g 小球）', () => {
    expect(K).toBe(9.0e9)
    expect(MG).toBeCloseTo(4.9e-3, 9)
  })

  it('F = kQq/r²：60 nC × 6 nC @ 10 cm = 324 μN', () => {
    expect(uN(force(60, 6, 10))).toBe(324)
  })

  it('力与两电量都成正比：q 加倍 ⇒ F 加倍', () => {
    expect(force(60, 4, 10) / force(60, 2, 10)).toBeCloseTo(2, 10)
    expect(force(80, 6, 10) / force(40, 6, 10)).toBeCloseTo(2, 10)
  })

  it('力与 r² 成反比：r 减半 ⇒ F 变 4 倍', () => {
    expect(force(60, 6, 10) / force(60, 6, 20)).toBeCloseTo(4, 10)
    expect(force(60, 6, 5) / force(60, 6, 10)).toBeCloseTo(4, 10)
  })

  it('距离越大力越小（单调）', () => {
    let prev = Infinity
    for (const r of [5, 10, 15, 20, 25, 30]) {
      const f = force(60, 6, r)
      expect(f).toBeLessThan(prev)
      prev = f
    }
  })
})

describe('coulombLawModel · 悬线偏角', () => {
  it('tanθ = F/mg：60/6/10 ⇒ 3.78°（真实偏角很小）', () => {
    expect(thetaDeg(60, 6, 10)).toBeCloseTo(3.78, 2)
    expect(thetaDeg(60, 6, 10)).toBeLessThan(5)
  })

  it('小角度下偏角与力同向变化：q 加倍 ⇒ θ 近似加倍', () => {
    const r = thetaDeg(60, 4, 10) / thetaDeg(60, 2, 10)
    expect(r).toBeGreaterThan(1.98)
    expect(r).toBeLessThan(2.02)
  })

  it('图示偏角 = 4 倍真实偏角（线性放大）', () => {
    expect(GAIN).toBe(4)
    expect(thetaDrawDeg(60, 2, 10)).toBeCloseTo(4 * thetaDeg(60, 2, 10), 10)
  })

  it('图示偏角封顶 40°：贴得很近也不会画到 90°', () => {
    expect(thetaDrawDeg(100, 6, 5)).toBe(THETA_DRAW_MAX)
    expect(thetaDrawDeg(100, 6, 5)).toBeLessThanOrEqual(THETA_DRAW_MAX)
  })
})

describe('coulombLawModel · 互验与符号', () => {
  it('signedForce：异种电荷取负（相吸），同种取正（相斥），大小相同', () => {
    expect(signedForce(60, 6, 10)).toBeCloseTo(force(60, 6, 10), 12)
    expect(signedForce(60, -6, 10)).toBeCloseTo(-force(60, 6, 10), 12)
    expect(Math.abs(signedForce(60, -6, 10))).toBeCloseTo(Math.abs(signedForce(60, 6, 10)), 12)
  })

  it('routeErr：两条路线（kQq/r² 与 mg·tanθ）误差 < 1%', () => {
    expect(routeErr(60, 2, 10)).toBeLessThan(1)
    expect(routeErr(60, 6, 30)).toBeLessThan(1)
    expect(routeErr(100, 8, 5)).toBeLessThan(1)
  })
})

describe('coulombLawModel · 记录点', () => {
  it('② 电荷量四行：q = 2/4/6/8 nC ⇒ F = 108/216/324/432 μN', () => {
    expect(Q_POINTS.map((p) => p.q)).toEqual([2, 4, 6, 8])
    expect(Q_POINTS.map((p) => uN(p.F))).toEqual([108, 216, 324, 432])
  })

  it('② 四行 θ 依次增大且成比例（r、Q 固定）', () => {
    const th = Q_POINTS.map((p) => p.theta)
    for (let i = 1; i < th.length; i++) expect(th[i]).toBeGreaterThan(th[i - 1])
    expect(th[3] / th[0]).toBeCloseTo(4, 1)
  })

  it('③ 距离四行：r = 30/20/15/10 cm ⇒ F = 36/81/144/324 μN', () => {
    expect(R_POINTS.map((p) => p.rCm)).toEqual([30, 20, 15, 10])
    expect(R_POINTS.map((p) => uN(p.F))).toEqual([36, 81, 144, 324])
  })

  it('③ 30→15 cm 与 20→10 cm 都是 r 减半、F 变 4 倍', () => {
    expect(ratioOf(60, 6, 30, 15)).toBeCloseTo(4, 10)
    expect(ratioOf(60, 6, 20, 10)).toBeCloseTo(4, 10)
  })

  it('电性判定：正电 B 与正电 A 相斥', () => {
    expect(verdict(4)).toBe('同种电荷相斥')
    expect(verdict(-4)).toBe('异种电荷相吸')
  })
})