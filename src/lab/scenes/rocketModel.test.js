import { describe, it, expect } from 'vitest'
import {
  G0, R_EARTH, GM_EARTH, V_ORBIT, VEX_LEVELS, VEX_DEFAULT, SCHEMES, SCHEME_IDS, MAX_RECORDS,
  airDensity, gravityAt, rocketDv, burstSpeed, burstThrust,
  stagePlan, simulateAscent,
  rocketRecordKey, makeRocketRecord, addRocketRecord, rocketStats, concludeRocket,
} from './rocketModel'

const near = (a, b, rel = 0.005) => expect(Math.abs(a - b) / Math.abs(b)).toBeLessThan(rel)

describe('rocketModel — 常量与预设', () => {
  it('地球与大气常量', () => {
    expect(G0).toBe(9.8)
    expect(R_EARTH).toBe(6.371e6)
    expect(GM_EARTH).toBe(3.986e14)
    expect(V_ORBIT).toBe(7900)
    expect(VEX_LEVELS).toEqual([2800, 3200, 3500])
    expect(VEX_DEFAULT).toBe(3200)
  })
  it('g(0) = GM/R² = 9.82 m/s²，随高度减小', () => {
    expect(gravityAt(0)).toBeCloseTo(9.8203, 3)
    expect(gravityAt(100e3)).toBeLessThan(gravityAt(0))
    expect(gravityAt(400e3)).toBeCloseTo(8.68, 1)
  })
  it('大气密度：地面 1.225，80 km 以上为 0', () => {
    expect(airDensity(0)).toBeCloseTo(1.225, 6)
    expect(airDensity(8500)).toBeCloseTo(1.225 * Math.exp(-1), 6)
    expect(airDensity(80001)).toBe(0)
  })
  it('三方案质量参数与旧版一致', () => {
    expect(SCHEME_IDS).toEqual(['single', 'two', 'three'])
    expect(SCHEMES.single.fuel).toEqual([15000])
    expect(SCHEMES.two.fuel).toEqual([12000, 6000])
    expect(SCHEMES.two.dry).toEqual([2500, 1200])
    expect(SCHEMES.three.fuel).toEqual([8000, 5000, 3000])
    expect(SCHEMES.three.dry).toEqual([2000, 1500, 800])
    expect(SCHEMES.two.burn).toEqual([50, 40])
  })
})

describe('rocketModel — 反冲 / 推力', () => {
  it('一次反冲：4.8 kg 火箭喷出 0.20 kg、u = 1000 m/s → v = 41.67 m/s', () => {
    expect(burstSpeed(4.8, 0.2, 1000)).toBeCloseTo(41.6667, 3)
    // 动量守恒校验：M·v = m·u
    expect(4.8 * burstSpeed(4.8, 0.2, 1000)).toBeCloseTo(0.2 * 1000, 9)
  })
  it('推力 F = q·u：单级 15 t / 80 s、u = 3.2 km/s → 600 kN', () => {
    const plan = stagePlan('single', 3200)
    expect(plan.stages[0].flow).toBeCloseTo(187.5, 6)
    expect(plan.stages[0].thrust).toBeCloseTo(600000, 3)
    expect(burstThrust(187.5, 3200)).toBeCloseTo(600000, 3)
  })
})

describe('rocketModel — 齐奥尔科夫斯基公式与多级累加', () => {
  it('rocketDv(3200, 18000, 3000) = 3200·ln6 = 5733.6 m/s', () => {
    expect(rocketDv(3200, 18000, 3000)).toBeCloseTo(3200 * Math.log(6), 6)
    near(rocketDv(3200, 18000, 3000), 5733.6, 1e-4)
    expect(rocketDv(3200, 3000, 3000)).toBe(0)
    expect(rocketDv(3200, 1000, 0)).toBe(0)
  })
  it('单级 3.2 km/s：Δv = 5.73 km/s（< 7.9，不能入轨）', () => {
    const p = stagePlan('single', 3200)
    expect(p.m0Total).toBe(18000)
    expect(p.stages).toHaveLength(1)
    near(p.dvTotal, 5733.6, 1e-4)
    expect(p.orbit).toBe(false)
  })
  it('两级 3.2 km/s：m₀₁ = 21.7 t → m₁₁ = 9.7 t → 抛 2.5 t → m₀₂ = 7.2 t → m₁₂ = 1.2 t', () => {
    const p = stagePlan('two', 3200)
    expect(p.stages[0].m0).toBe(21700)
    expect(p.stages[0].m1).toBe(9700)
    expect(p.stages[1].m0).toBe(7200)
    expect(p.stages[1].m1).toBe(1200)
    near(p.stages[0].dv, 2576.6, 1e-3)
    near(p.stages[1].dv, 5733.6, 1e-3)
    near(p.dvTotal, 8310.2, 1e-3)
    expect(p.orbit).toBe(true)
  })
  it('三级 3.2 km/s：Δv = 8.72 km/s', () => {
    const p = stagePlan('three', 3200)
    expect(p.stages[0].m0).toBe(20300)
    expect(p.stages[0].m1).toBe(12300)
    expect(p.stages[1].m0).toBe(10300)
    expect(p.stages[1].m1).toBe(5300)
    expect(p.stages[2].m0).toBe(3800)
    expect(p.stages[2].m1).toBe(800)
    near(p.dvTotal, 8714.6, 1e-3)
    expect(p.orbit).toBe(true)
  })
  it('Δv 与 u 成正比、与质量比成对数：u = 3.5 单级 6.27 < 7.9；三级逐级累加 = 总 Δv', () => {
    const s35 = stagePlan('single', 3500)
    near(s35.dvTotal, 6271.2, 1e-3)
    expect(s35.orbit).toBe(false)
    VEX_LEVELS.forEach((u) => {
      const p = stagePlan('three', u)
      expect(p.stages.reduce((a, st) => a + st.dv, 0)).toBeCloseTo(p.dvTotal, 6)
      expect(p.stages[2].dvAcc).toBeCloseTo(p.dvTotal, 6)
    })
  })
  it('所有档位：单级一律 < 7.9；两级 / 三级 2.8 不达标、3.2 与 3.5 达标', () => {
    VEX_LEVELS.forEach((u) => {
      expect(stagePlan('single', u).orbit).toBe(false)
    })
    expect(stagePlan('two', 2800).orbit).toBe(false)
    expect(stagePlan('two', 3200).orbit).toBe(true)
    expect(stagePlan('three', 2800).orbit).toBe(false)
    expect(stagePlan('three', 3200).orbit).toBe(true)
    near(stagePlan('two', 2800).dvTotal, 7271.7, 1e-3)
    near(stagePlan('three', 2800).dvTotal, 7625.3, 1e-3)
    near(stagePlan('two', 3500).dvTotal, 9089.3, 1e-3)
    near(stagePlan('three', 3500).dvTotal, 9531.6, 1e-3)
  })
})

describe('rocketModel — 1D 竖直上升数值积分', () => {
  const two = simulateAscent('two', 3200)
  it('两级 3.2：关机 t = 90 s、h = 195.9 km、v_burn = 7.35 km/s', () => {
    expect(two.stageEnds).toHaveLength(2)
    near(two.stageEnds[0].t, 50, 0.01)
    near(two.tBurn, 90, 0.01)
    near(two.hBurn, 195.9e3, 0.01)
    near(two.vBurn, 7347, 0.01)
    expect(two.vBurn).toBeLessThan(V_ORBIT)
  })
  it('能量/速度账：v_burn = Δv_ideal − 重力损失 − 阻力损失（0.01 s 步长误差 < 0.1%）', () => {
    const rhs = two.dvIdeal - two.gravityLoss - two.dragLoss
    expect(Math.abs(two.vBurn - rhs) / two.vBurn).toBeLessThan(0.001)
    near(two.gravityLoss, 870, 0.02)
    near(two.dragLoss, 96, 0.05)
    near(two.dvIdeal, 8310.2, 1e-3)
  })
  it('滑行到最高点 5455 km（t ≈ 1857 s），高度单调增加到顶点后停止', () => {
    near(two.hMax, 5455e3, 0.02)
    near(two.tPeak, 1857, 0.01)
    expect(two.vMax).toBeCloseTo(two.vBurn, 3)
    const hs = two.samples.map((s) => s.h)
    for (let i = 1; i < hs.length; i += 1) expect(hs[i]).toBeGreaterThanOrEqual(hs[i - 1] - 1e-6)
    expect(two.samples[two.samples.length - 1].v).toBe(0)
  })
  it('采样点密集程度合理（每 0.25 s 一点），并含每一级点火阶段', () => {
    expect(two.samples.length).toBeGreaterThan(7000)
    const t50 = two.samples.filter((s) => s.t > 50 && s.t < 90)
    expect(t50.every((s) => s.stage === 1 && s.thrust > 0)).toBe(true)
    const coast = two.samples.filter((s) => s.t > 91)
    expect(coast.every((s) => s.thrust === 0)).toBe(true)
  })
  it('9 档末速账都对得上；单级三档与 3.2 档两级 / 三级竖直末速 < 7.9；3.5 档两级 8.13、三级 8.56', () => {
    SCHEME_IDS.forEach((id) => {
      VEX_LEVELS.forEach((u) => {
        const sim = simulateAscent(id, u)
        const rhs = sim.dvIdeal - sim.gravityLoss - sim.dragLoss
        expect(Math.abs(sim.vBurn - rhs) / sim.vBurn).toBeLessThan(0.001)
        expect(sim.hMax).toBeGreaterThan(0)
        if (id === 'single' || u <= 3200) expect(sim.vBurn).toBeLessThan(V_ORBIT)
      })
    })
    near(simulateAscent('two', 3500).vBurn, 8127, 0.01)
    near(simulateAscent('three', 3500).vBurn, 8559, 0.01)
    const s32 = simulateAscent('single', 3200)
    const s3 = simulateAscent('three', 3200)
    near(s32.vBurn, 4849, 0.01)
    near(s3.vBurn, 7741, 0.01)
  })
  it('喷气速度越高末速越大、最高点越高（单调）', () => {
    SCHEME_IDS.forEach((id) => {
      const a = simulateAscent(id, 2800)
      const b = simulateAscent(id, 3200)
      const c = simulateAscent(id, 3500)
      expect(b.vBurn).toBeGreaterThan(a.vBurn)
      expect(c.vBurn).toBeGreaterThan(b.vBurn)
      expect(b.hMax).toBeGreaterThan(a.hMax)
      expect(c.hMax).toBeGreaterThan(b.hMax)
    })
  })
  it('无效方案返回 null', () => {
    expect(stagePlan('nope', 3200)).toBeNull()
    expect(simulateAscent('nope', 3200)).toBeNull()
  })
})

describe('rocketModel — 记录与闸门', () => {
  it('记录 key 与去重', () => {
    expect(rocketRecordKey('two', 3200)).toBe('two|3200')
    const r = makeRocketRecord('two', 3200)
    expect(r.orbit).toBe(true)
    near(r.dvTotal, 8310.2, 1e-3)
    near(r.vBurn, 7347, 0.01)
    near(r.hMax, 5455e3, 0.02)
    const a1 = addRocketRecord([], r)
    expect(a1.ok).toBe(true)
    const a2 = addRocketRecord(a1.records, makeRocketRecord('two', 3200))
    expect(a2.ok).toBe(false)
    expect(a2.reason).toContain('已经记录过')
  })
  it('记录满 12 组后拒绝', () => {
    const recs = Array.from({ length: MAX_RECORDS }, (_, i) => ({ key: `k${i}`, scheme: 'single', u: 2800, dvTotal: 5000, orbit: false }))
    const res = addRocketRecord(recs, makeRocketRecord('single', 2800))
    expect(res.ok).toBe(false)
  })
  it('闸门：缺项时 done=false 并列出还差什么', () => {
    const c0 = concludeRocket([])
    expect(c0.done).toBe(false)
    expect(c0.msg).toContain('还不能下结论')
    const r1 = addRocketRecord([], makeRocketRecord('single', 3200)).records
    expect(rocketStats(r1).done).toBe(false)
    const c1 = concludeRocket(r1)
    expect(c1.done).toBe(false)
    expect(c1.msg).toContain('两级')
    expect(c1.msg).toContain('三级')
  })
  it('闸门：单级 1 组 + 两级 3.2 + 三级 3.2 → 未达 3 组达标，还不能下结论', () => {
    let recs = []
    recs = addRocketRecord(recs, makeRocketRecord('single', 3200)).records
    recs = addRocketRecord(recs, makeRocketRecord('two', 3200)).records
    recs = addRocketRecord(recs, makeRocketRecord('three', 3200)).records
    expect(rocketStats(recs).okCount).toBe(2)
    expect(concludeRocket(recs).done).toBe(false)
  })
  it('闸门：再加两级 3.5 → 达标组 3 + 未达标 1 → done', () => {
    let recs = []
    ;[['single', 3200], ['two', 3200], ['three', 3200], ['two', 3500]].forEach(([s, u]) => {
      const res = addRocketRecord(recs, makeRocketRecord(s, u))
      expect(res.ok).toBe(true)
      recs = res.records
    })
    const st = rocketStats(recs)
    expect(st.done).toBe(true)
    expect(st.okCount).toBe(3)
    expect(st.failCount).toBe(1)
    expect(st.singleBest).toBeCloseTo(5733.6, 0)
    const c = concludeRocket(recs)
    expect(c.done).toBe(true)
    expect(c.msg.startsWith('✓')).toBe(true)
    expect(c.msg).toContain('5.73')
  })
})