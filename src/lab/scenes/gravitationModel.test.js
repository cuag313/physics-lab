import { describe, it, expect } from 'vitest'
import * as M from './gravitationModel.js'

describe('一、万有引力公式 F = G·m₁·m₂ / r²', () => {
  it('两个 1 kg 球相距 1 m：F = 6.674×10⁻¹¹ N', () => {
    expect(M.gravForce(1, 1, 1)).toBeCloseTo(6.674e-11, 20)
  })

  it('两个 100 kg 球相距 1 m：F = 6.674×10⁻⁷ N', () => {
    expect(M.gravForce(100, 100, 1)).toBeCloseTo(6.674e-7, 15)
  })

  it('距离加倍力变 1/4，距离 ×3 力变 1/9（平方反比）', () => {
    const f1 = M.gravForce(100, 100, 1)
    expect(M.gravForce(100, 100, 2)).toBeCloseTo(f1 / 4, 15)
    expect(M.gravForce(100, 100, 3)).toBeCloseTo(f1 / 9, 15)
  })

  it('质量交换对称：F(50,100) = F(100,50)', () => {
    expect(M.gravForce(50, 100, 1.3)).toBeCloseTo(M.gravForce(100, 50, 1.3), 20)
  })

  it('质量乘积加倍力加倍、×4 力 ×4（正比）', () => {
    const f0 = M.gravForce(50, 100, 1)
    const f1 = M.gravForce(100, 100, 1)
    const f2 = M.gravForce(100, 200, 1)
    expect(f1).toBeCloseTo(2 * f0, 15)
    expect(f2).toBeCloseTo(4 * f0, 15)
  })

  it('r → 0 有下限保护，不返回 Infinity / NaN', () => {
    const f = M.gravForce(1, 1, 0)
    expect(Number.isFinite(f)).toBe(true)
    expect(f).toBeGreaterThan(0)
    expect(Number.isFinite(M.gravForce(1, 1, -3))).toBe(true)
  })

  it('铅球半径 1:1：100 kg → 12.8 cm，200 kg → 16.1 cm', () => {
    expect(M.sphereRadius(100)).toBeCloseTo(0.1282, 3)
    expect(M.sphereRadius(200)).toBeCloseTo(0.1615, 3)
    expect(M.sphereRadius(0.02) * 1000).toBeCloseTo(7.5, 1) // 20 g 铅球半径 7.5 mm（直径 15.0 mm）
    expect(M.sphereRadius(6) * 2000).toBeCloseTo(100.4, 0) // 直径 100.4 mm
  })

  it('Tab1 ① 默认参数：m₁ = m₂ = 100 kg、r = 1 m → 6.674×10⁻⁷ N', () => {
    expect(M.DEMO_M).toBe(100)
    expect(M.R_STEPS).toEqual([1.0, 2.0, 3.0])
    expect(M.gravForce(M.DEMO_M, M.DEMO_M, M.R_STEPS[0])).toBeCloseTo(6.674e-7, 15)
  })

  it('Tab1 ③ 三组质量：F 比值 1 : 2 : 4', () => {
    const fs = M.MASS_PAIRS.map(([a, b]) => M.gravForce(a, b, 1))
    expect(fs[1] / fs[0]).toBeCloseTo(2, 10)
    expect(fs[2] / fs[0]).toBeCloseTo(4, 10)
    expect(fs[2]).toBeCloseTo(1.3348e-6, 15)
  })
})

describe('二、卡文迪什扭秤（1:1 教学型）', () => {
  it('几何：大球半径 = (3M/4πρ)^(1/3)，球心距 r = r_M + r_m + 0.5 mm', () => {
    expect(M.torsionBigRadius(6) * 1000).toBeCloseTo(50.2, 1)
    expect(M.torsionSep(3) * 1000).toBeCloseTo(47.82, 1)
    expect(M.torsionSep(6) * 1000).toBeCloseTo(58.17, 1)
    expect(M.torsionSep(9) * 1000).toBeCloseTo(65.44, 1)
  })

  it('转动惯量 I = 4.390×10⁻⁴ kg·m²，κ = 4π²I/T² = 4.815×10⁻⁸ N·m/rad', () => {
    expect(M.torsionI()).toBeCloseTo(4.3903e-4, 7)
    expect(M.torsionKappa()).toBeCloseTo(4.8145e-8, 10)
    expect(M.torsionKappa()).toBeCloseTo((4 * Math.PI ** 2 * M.torsionI()) / (600 * 600), 15)
  })

  it('M = 6 kg：F = 2.366 nN、θ = 0.563°、s = 29.5 mm', () => {
    const st = M.torsionState(6, 'A')
    expect(st.r * 1000).toBeCloseTo(58.17, 1)
    expect(st.FnN).toBeCloseTo(2.366, 2)
    expect(st.thetaDegMag).toBeCloseTo(0.563, 2)
    expect(st.s).toBeCloseTo(29.49, 1)
  })

  it('平衡式 κθ = F·L 成立（两个小球各受 F、力臂 L/2）', () => {
    const st = M.torsionState(6, 'A')
    expect(M.torsionKappa() * st.thetaMag).toBeCloseTo(st.F * M.TORSION.arm, 15)
  })

  it('光杠杆 s = 2D·tanθ，D = 1.50 m', () => {
    const st = M.torsionState(6, 'A')
    expect(st.s).toBeCloseTo(2 * 1.5 * Math.tan(st.thetaMag) * 1000, 10)
  })

  it('反推 G = κθr²/(L·M·m) 与公式常数一致（方案自洽）', () => {
    M.TORSION.mBigLevels.forEach((Mbig) => {
      const st = M.torsionState(Mbig, 'A')
      expect(st.Gmeas).toBeCloseTo(M.G, 20)
      expect(st.Gmeas).toBeCloseTo((M.torsionKappa() * st.thetaMag * st.r ** 2) / (M.TORSION.arm * Mbig * M.TORSION.mSmall), 20)
    })
  })

  it('大球越重 θ、s 越大；半周法 B 使 θ、s 反号且大小相等', () => {
    const a3 = M.torsionState(3, 'A')
    const a6 = M.torsionState(6, 'A')
    const a9 = M.torsionState(9, 'A')
    expect(a3.thetaMag).toBeLessThan(a6.thetaMag)
    expect(a6.thetaMag).toBeLessThan(a9.thetaMag)
    expect(a3.s).toBeLessThan(a6.s)
    expect(a6.s).toBeLessThan(a9.s)
    const b6 = M.torsionState(6, 'B')
    expect(b6.theta).toBeCloseTo(-a6.theta, 15)
    expect(b6.s).toBeCloseTo(-a6.s, 12)
    expect(b6.Gmeas).toBeCloseTo(a6.Gmeas, 20)
  })

  it('光点位移在刻度尺量程 ±45 mm 内（三档全覆盖）', () => {
    M.TORSION.mBigLevels.forEach((Mbig) => {
      expect(Math.abs(M.torsionState(Mbig, 'A').s)).toBeLessThanOrEqual(M.TORSION.scaleHalf)
    })
    // 9 kg 档 35.0 mm 距 45 mm 端点留白 ≥ 20%
    expect(M.torsionState(9, 'A').s).toBeLessThan(M.TORSION.scaleHalf * 0.85)
  })

  it('动画：0~approach 不转、阻尼收敛、settle 后精确 = 1', () => {
    expect(M.torsionThetaRel(0)).toBe(0)
    expect(M.torsionThetaRel(M.TORSION_ANIM.approach)).toBe(0)
    const tEnd = M.TORSION_ANIM.approach + M.TORSION_ANIM.settle
    expect(M.torsionThetaRel(tEnd)).toBe(1)
    expect(M.torsionThetaRel(tEnd + 1)).toBe(1)
    // 中途非负且不超过小幅超调
    let mx = 0
    for (let t = 0.8; t <= 2.2; t += 0.02) {
      const v = M.torsionThetaRel(t)
      expect(v).toBeGreaterThanOrEqual(0)
      mx = Math.max(mx, v)
    }
    expect(mx).toBeGreaterThan(0.99)
    expect(mx).toBeLessThan(1.2)
    expect(M.torsionApproachRel(0)).toBe(0)
    expect(M.torsionApproachRel(M.TORSION_ANIM.approach)).toBe(1)
  })
})

describe('三、称量地球与月–地检验', () => {
  it('称量地球 M = gR²/G = 5.96×10²⁴ kg（与真实 5.97×10²⁴ 差 0.2%）', () => {
    const m = M.earthMass()
    expect(m / 1e24).toBeCloseTo(5.96, 2)
    expect(Math.abs(m - M.M_EARTH_REAL) / M.M_EARTH_REAL).toBeLessThan(0.005)
  })

  it('月–地检验：a观 = 4π²r/T² = 2.724×10⁻³、a理 = g(R/r)² = 2.692×10⁻³，比值 1.012（差 1.2%）', () => {
    const t = M.moonTest()
    expect(t.aObs).toBeCloseTo(2.7237e-3, 6)
    expect(t.aTh).toBeCloseTo(2.6920e-3, 6)
    expect(t.ratio).toBeCloseTo(1.0118, 3)
    expect(Math.abs(t.diffPct)).toBeLessThan(1.5)
    expect(t.gOverA).toBeCloseTo(3598, -1) // ≈ 3600 = 60²
    expect(t.rOverR).toBeCloseTo(60.34, 1)
  })

  it('三档天体：r/R = 1.00 / 6.62 / 60.34，a观/a理 都在 1.5% 内', () => {
    const [near, geo, moon] = M.ORBIT_BODIES
    expect(near.rOverR).toBeCloseTo(1, 6)
    expect(geo.rOverR).toBeCloseTo(6.62, 2)
    expect(moon.rOverR).toBeCloseTo(60.34, 1)
    M.ORBIT_BODIES.forEach((b) => {
      expect(Math.abs(b.ratio - 1)).toBeLessThan(0.015)
      expect(b.aObs).toBeCloseTo((4 * Math.PI ** 2 * b.r) / (b.T * b.T), 12)
      expect(b.aTh).toBeCloseTo(9.8 / b.rOverR ** 2, 12)
    })
    expect(near.aObs).toBeCloseTo(9.8, 6)
    expect(geo.aObs).toBeCloseTo(0.2242, 3)
    expect(near.Ttxt).toBe('84.4 min')
    expect(geo.Ttxt).toBe('23.93 h')
    expect(moon.Ttxt).toBe('27.32 天')
  })

  it('轨道半径越大，向心加速度越小（单调，平方反比）', () => {
    const [near, geo, moon] = M.ORBIT_BODIES
    expect(near.aObs).toBeGreaterThan(geo.aObs)
    expect(geo.aObs).toBeGreaterThan(moon.aObs)
    expect(near.rOverR).toBeLessThan(geo.rOverR)
    expect(geo.rOverR).toBeLessThan(moon.rOverR)
  })

  it('orbitState 未知 id 回退近地卫星', () => {
    expect(M.orbitState('nope').id).toBe('near')
    expect(M.orbitState('moon').id).toBe('moon')
  })
})

describe('四、Tab2 记录 / 统计 / 结论闸门', () => {
  it('PhET 默认参数 100 kg / 400 kg / 4 m → 0.167 μN，最大力 400/400/1 → 10.678 μN', () => {
    const r = M.makeForceRecord(100, 400, 4)
    expect(r.FuN).toBeCloseTo(0.16685, 4)
    expect(r.mprod).toBe(40000)
    expect(M.FORCE_REF * 1e6).toBeCloseTo(10.678, 2)
  })

  it('两球引力：同一组参数重复记录被拒', () => {
    const r1 = M.makeForceRecord(100, 400, 4)
    const a = M.addGravityRecord([], r1)
    expect(a.ok).toBe(true)
    const b = M.addGravityRecord(a.records, M.makeForceRecord(100, 400, 4))
    expect(b.ok).toBe(false)
    expect(b.reason).toContain('已经记录过')
    expect(b.records.length).toBe(1)
  })

  it('两球引力闸门：只有质量组或只有距离组都不算达标', () => {
    // 只换质量（r 固定 4）：质量组 2 档、距离组 1 档 → 不达标
    let recs = []
    recs = M.addGravityRecord(recs, M.makeForceRecord(100, 400, 4)).records
    recs = M.addGravityRecord(recs, M.makeForceRecord(400, 400, 4)).records
    let st = M.gravityStats(recs)
    expect(st.massGroup).toBe(2)
    expect(st.distGroup).toBe(1)
    expect(st.forceMassOk).toBe(true)
    expect(st.forceDistOk).toBe(false)
    expect(st.forceOk).toBe(false)
    // 再换距离（同 100,400 测 r = 2）→ 达标
    recs = M.addGravityRecord(recs, M.makeForceRecord(100, 400, 2)).records
    st = M.gravityStats(recs)
    expect(st.distGroup).toBe(2)
    expect(st.forceOk).toBe(true)
  })

  it('扭秤闸门：要 ≥2 档大球且 A/B 半周法都测过', () => {
    let recs = []
    recs = M.addGravityRecord(recs, M.makeTorsionRecord(6, 'A')).records
    recs = M.addGravityRecord(recs, M.makeTorsionRecord(6, 'B')).records
    let st = M.gravityStats(recs)
    expect(st.torsionOk).toBe(false) // 只有一档大球
    recs = M.addGravityRecord(recs, M.makeTorsionRecord(3, 'A')).records
    st = M.gravityStats(recs)
    expect(st.torsionOk).toBe(true)
    // 重复记录被拒
    expect(M.addGravityRecord(recs, M.makeTorsionRecord(3, 'A')).ok).toBe(false)
  })

  it('月–地检验闸门：三档天体都测才算达标', () => {
    let recs = []
    recs = M.addGravityRecord(recs, M.makeOrbitRecord('near')).records
    recs = M.addGravityRecord(recs, M.makeOrbitRecord('geo')).records
    expect(M.gravityStats(recs).orbitOk).toBe(false)
    recs = M.addGravityRecord(recs, M.makeOrbitRecord('moon')).records
    expect(M.gravityStats(recs).orbitOk).toBe(true)
    expect(recs[2].Ttxt).toBe('27.32 天')
    expect(recs[2].aObs).toBeCloseTo(2.7237e-3, 6)
  })

  it('结论闸门：缺组时给出还差清单、done=false；三组齐全才 done=true', () => {
    let recs = []
    recs = M.addGravityRecord(recs, M.makeForceRecord(100, 400, 4)).records
    recs = M.addGravityRecord(recs, M.makeForceRecord(400, 400, 4)).records
    recs = M.addGravityRecord(recs, M.makeForceRecord(100, 400, 2)).records
    let c = M.concludeGravityLab(recs)
    expect(c.done).toBe(false)
    expect(c.msg.startsWith('还不能下结论：')).toBe(true)
    expect(c.msg).toContain('② 扭秤测 G')
    expect(c.msg).toContain('③ 月–地检验')

    recs = M.addGravityRecord(recs, M.makeTorsionRecord(6, 'A')).records
    recs = M.addGravityRecord(recs, M.makeTorsionRecord(6, 'B')).records
    recs = M.addGravityRecord(recs, M.makeTorsionRecord(3, 'A')).records
    c = M.concludeGravityLab(recs)
    expect(c.done).toBe(false)
    expect(c.msg).toContain('③ 月–地检验：还差 3 档天体')
    expect(c.msg).not.toContain('② 扭秤')

    recs = M.addGravityRecord(recs, M.makeOrbitRecord('near')).records
    recs = M.addGravityRecord(recs, M.makeOrbitRecord('geo')).records
    recs = M.addGravityRecord(recs, M.makeOrbitRecord('moon')).records
    c = M.concludeGravityLab(recs)
    expect(c.done).toBe(true)
    expect(c.msg.startsWith('✓ 达标：')).toBe(true)
    expect(c.stat.total).toBe(9)
  })

  it('记录对象字段一次列全（渲染用到的字段都存在，防 undefined.toFixed）', () => {
    const recs = [M.makeForceRecord(100, 400, 4), M.makeTorsionRecord(6, 'A'), M.makeOrbitRecord('moon')]
    recs.forEach((r) => {
      expect(() => M.recText(r)).not.toThrow()
      expect(typeof r.key).toBe('string')
    })
    const tr = recs[1]
    ;['M', 'side', 'r', 'F', 'FnN', 'theta', 'thetaDeg', 'thetaDegMag', 's', 'Gmeas'].forEach((k) => {
      expect(tr[k]).toBeDefined()
    })
    const or = recs[2]
    ;['body', 'name', 'r', 'rOverR', 'T', 'Ttxt', 'aObs', 'aTh', 'ratio'].forEach((k) => {
      expect(or[k]).toBeDefined()
    })
  })
})