import { describe, it, expect } from 'vitest'
import { beamPhysics, beamPhysicsT, plateDeflect, integrateBeam, PLATE, E_OVER_M } from './lorentz'

describe('lorentz：磁场里的圆', () => {
  it('v = √(2e/m·U)、r = mv/(eB)、T = 2πm/(eB)', () => {
    const p = beamPhysics(200, 0.8)
    expect(p.v).toBeCloseTo(8387559, 0)
    expect(p.B).toBeCloseTo(1.2e-3, 12)
    expect(p.rCm).toBeCloseTo(3.974, 2)
    expect(p.T).toBeCloseTo(2.977e-8, 10)
  })

  it('r ∝ √U（I 固定）、r ∝ 1/I（U 固定）', () => {
    const a = beamPhysicsT(100, 0.8, 90).rCm
    const b = beamPhysicsT(400, 0.8, 90).rCm
    expect(b / a).toBeCloseTo(2, 2)
    expect(beamPhysicsT(200, 1.6, 90).rCm).toBeCloseTo(beamPhysicsT(200, 0.8, 90).rCm / 2, 2)
  })
})

describe('lorentz：偏转极板（电场偏转）', () => {
  it('板内类平抛：y₁ = ½at²，E = Ud/d，a = eE/m', () => {
    const s = plateDeflect(200, 120, 1)
    const E = 120 / PLATE.gap // V/cm
    expect(s.E).toBeCloseTo(E, 10)
    expect(s.a / ((E * 100) / E_OVER_M)).toBeCloseTo(1, 12)
    expect(s.t1).toBeCloseTo(PLATE.len / 100 / s.v0, 12)
    expect(s.y1Cm).toBeCloseTo((0.5 * s.a * s.t1 * s.t1) * 100, 8)
    expect(s.hit).toBe('none')
    expect(s.y1Cm).toBeGreaterThan(0.2)
    expect(s.y1Cm).toBeLessThan(2.5)
  })

  it('y₁ ∝ Ud，且 ∝ 1/U（v₀² ∝ U）', () => {
    const a = plateDeflect(200, 100, 1)
    const b = plateDeflect(200, 200, 1)
    expect(b.y1Cm / a.y1Cm).toBeCloseTo(2, 3)
    const slow = plateDeflect(100, 100, 1)
    expect(slow.y1Cm / a.y1Cm).toBeCloseTo(2, 2) // v₀ 减半 ⇒ t² 变 4 倍？按 y∝1/U 应 ×2
  })

  it('极性翻转：偏转方向反向，大小不变', () => {
    const up = plateDeflect(200, 200, 1)
    const down = plateDeflect(200, 200, -1)
    expect(down.y1Cm).toBeCloseTo(-up.y1Cm, 8)
    expect(down.hit).toBe('none')
    expect(plateDeflect(200, 200, 0).y1Cm).toBe(0)
  })

  it('电压过高 / 加速电压过低 → 打在偏转板上', () => {
    expect(plateDeflect(60, 300, 1).hit).toBe('up')
    expect(plateDeflect(60, 300, -1).hit).toBe('down')
    // 板距 d = 2.2 cm（板隙 1.1 cm）：常用档 U_d = 190 V 时不撞板，
    // 0.91 cm 占板隙 83%——肉眼能看出类平抛；U_d = 300 V 时 1.43 cm 会打板
    expect(plateDeflect(200, 190, 1).hit).toBe('none')
    expect(plateDeflect(200, 190, 1).y1Cm).toBeGreaterThan(0.85)
    expect(plateDeflect(200, 300, 1).hit).toBe('up')
  })

  it('数值积分与解析式一致（纯电场，出板位移差 < 3%）', () => {
    const s = plateDeflect(200, 150, 1)
    const { pts, hit } = integrateBeam({
      start: { x: 1.4, y: 43.4, z: 0 },
      v0: s.v0,
      B: 0,
      Edown: (s.E * 100),
      zone: { x0: PLATE.xLeft, x1: PLATE.xRight, halfGap: PLATE.halfGap },
      stop: (p) => Math.hypot(p.x, p.y - 46, p.z) > 11.4,
    })
    expect(hit).toBe('wall')
    // 出板点（x = xLeft）附近的 y 偏移
    const exit = pts.reduce((best, p) => (Math.abs(p.x - PLATE.xLeft) < Math.abs(best.x - PLATE.xLeft) ? p : best), pts[0])
    expect((exit.y - 43.4)).toBeCloseTo(s.y1Cm, 1)
  })

  it('数值积分（纯磁场）半径与 r=mv/(qB) 一致', () => {
    const p = beamPhysicsT(200, 0.8, 90)
    const { pts } = integrateBeam({
      start: { x: 1.4, y: 43.4, z: 0 },
      v0: p.v,
      B: p.B,
      dir: 'in',
      stop: (q) => Math.hypot(q.x, q.y - 46, q.z) > 11.4,
    })
    // 圆心应在 (1.4, 43.4 + r) 上：取轨迹上离枪口最远的点，其到圆心距离 ≈ r
    const cy = 43.4 + p.rCm
    const far = pts.filter((q) => Math.hypot(q.x, q.y - 46, q.z) < 11.4)
    const err = far.map((q) => Math.abs(Math.hypot(q.x - 1.4, q.y - cy) - p.rCm))
    expect(Math.max(...err)).toBeLessThan(0.08)
  })
})
