import { describe, it, expect } from 'vitest'
import {
  G, T_DOT, TAPE_DOTS, FRIC_FORCE, MASS_DEFAULT, TOL_PCT, H_MIN_CM, MIN_TRIALS,
  accelOf, makeTape, velAt, velFromPrev, analyzePair, energySeries, slopeOf,
  addTrial, concludeEnergy, pickReason,
} from './energyModel'

const near = (a, b, eps = 1e-6) => expect(Math.abs(a - b)).toBeLessThan(eps)

describe('energyModel', () => {
  it('加速度：300 g 重锤 a = 9.8 − 0.054/0.3 = 9.62 m/s²；质量越大阻力影响越小', () => {
    near(accelOf({ massG: 300 }), 9.62, 1e-9)
    near(accelOf({ massG: 200 }), 9.53, 1e-9)
    near(accelOf({ massG: 100 }), 9.26, 1e-9)
    near(accelOf({ massG: 300, fricN: 0 }), G, 1e-12)
    expect(accelOf({ massG: 300 })).toBeGreaterThan(accelOf({ massG: 100 }))
  })

  it('纸带：13 个点、t 间隔 0.02 s、点距越来越疏、读数 0.1 mm', () => {
    const t = makeTape()
    expect(t.dots.length).toBe(TAPE_DOTS)
    near(t.dots[1].t, T_DOT, 1e-12)
    expect(t.dots[0].s).toBe(0)
    // 点 1：½·9.62·0.02² = 1.924 mm → 1.9 mm
    near(t.dots[1].s, 0.0019, 1e-9)
    for (let i = 1; i < t.dots.length; i += 1) {
      expect(t.dots[i].s).toBeGreaterThan(t.dots[i - 1].s)
      if (i >= 2) expect(t.dots[i].s - t.dots[i - 1].s).toBeGreaterThan(t.dots[i - 1].s - t.dots[i - 2].s)
      near(t.dots[i].s * 1e4, Math.round(t.dots[i].s * 1e4), 1e-6)
    }
    near(t.dots[TAPE_DOTS - 1].s, 0.2771, 1e-9)
  })

  it('中间时刻速度：v_i = (s_{i+1} − s_{i−1})/(2T)；首末点不可用', () => {
    const t = makeTape()
    const v11 = velAt(t, 11)
    expect(v11.ok).toBe(true)
    // 理论 a·t11 = 9.62 × 0.22 = 2.1164 m/s（读数 0.1 mm 取整后 2.1175）
    near(v11.v, 2.1175, 0.002)
    expect(velAt(t, 0).ok).toBe(false)
    expect(velAt(t, TAPE_DOTS - 1).ok).toBe(false)
    expect(velAt(t, 0).reason).toContain('释放点')
  })

  it('易错：用前一段平均速度代替瞬时速度会偏小（v_prev < v_true）', () => {
    const t = makeTape()
    const vTrue = velAt(t, 8).v
    const vWrong = velFromPrev(t, 8).v
    expect(vWrong).toBeLessThan(vTrue)
    // 理论偏小 ½·a·T = 0.0962 m/s
    near(vTrue - vWrong, 0.0962, 0.002)
  })

  it('区间 [2,10]（300 g）：Δh = 18.47 cm，ΔEp = 1.810 J/kg，ΔEk = 1.779 J/kg，误差 1.73% 合格', () => {
    const t = makeTape()
    const r = analyzePair(t, 2, 10)
    near(r.dh, 0.1847, 1e-9)
    near(r.dhCm, 18.47, 1e-9)
    near(r.vA, 0.385, 1e-9)
    near(r.vB, 1.925, 1e-9)
    near(r.dEp, 1.81006, 1e-5)
    near(r.dEk, 1.7787, 1e-4)
    near(r.errPct, 1.73, 0.05)
    expect(r.pass).toBe(true)
    // ΔEk 略小于 ΔEp（阻力做负功）
    expect(r.dEk).toBeLessThan(r.dEp)
    expect(r.ratio).toBeLessThan(1)
  })

  it('阻力不改变质量无关性：ΔEk/ΔEp = a/g，100 g 超差、200 g 合格、理想 0 阻力≈0', () => {
    const r100 = analyzePair(makeTape({ massG: 100 }), 2, 10)
    const r200 = analyzePair(makeTape({ massG: 200 }), 2, 10)
    const r0 = analyzePair(makeTape({ massG: 100, fricN: 0 }), 2, 10)
    near(r100.errPct, (0.54 / 9.8) * 100, 0.15)
    near(r200.errPct, (0.27 / 9.8) * 100, 0.15)
    expect(r100.pass).toBe(false)
    expect(r200.pass).toBe(true)
    expect(Math.abs(r0.errPct)).toBeLessThan(0.1)
    expect(r0.pass).toBe(true)
    expect(FRIC_FORCE).toBeCloseTo(0.054, 6)
    expect(MASS_DEFAULT).toBe(300)
    expect(TOL_PCT).toBe(5)
  })

  it('不同区间同一纸带误差一致（都≈1.7%）；Δh 越大，ΔEk、ΔEp 越大', () => {
    const t = makeTape()
    const p1 = analyzePair(t, 2, 10)
    const p2 = analyzePair(t, 1, 11)
    near(p1.errPct, p2.errPct, 0.1)
    expect(p2.dh).toBeGreaterThan(p1.dh)
    expect(p2.dEk).toBeGreaterThan(p1.dEk)
    expect(analyzePair(t, 1, 4)).toBeNull() // Δh = 1.54 cm < 5 cm
  })

  it('非法区间返回 null：端点、倒序、同点、间距不足', () => {
    const t = makeTape()
    expect(analyzePair(t, 0, 8)).toBeNull()
    expect(analyzePair(t, 2, TAPE_DOTS - 1)).toBeNull()
    expect(analyzePair(t, 8, 2)).toBeNull()
    expect(analyzePair(t, 5, 5)).toBeNull()
    expect(analyzePair(t, 1, 1 + Math.floor((H_MIN_CM / 100) / 0.001924))).toBeNull()
  })

  it('E–h 三线数据：Ek 单调增、Ep 单调减、E总 近似守恒（略降）', () => {
    const s = energySeries(makeTape())
    expect(s.length).toBe(TAPE_DOTS - 2)
    for (let i = 1; i < s.length; i += 1) {
      expect(s[i].ek).toBeGreaterThan(s[i - 1].ek)
      expect(s[i].ep).toBeLessThan(s[i - 1].ep)
      expect(s[i].etot).toBeLessThanOrEqual(s[i - 1].etot + 1e-9)
    }
    const drop = s[0].etot - s[s.length - 1].etot
    expect(drop).toBeGreaterThan(0.02)
    expect(drop).toBeLessThan(0.06) // 总能量只掉 ~0.04 J/kg（<2%）
    near(s[0].etot, G * makeTape().dots[TAPE_DOTS - 1].s, 0.005)
  })

  it('½v²–h 图像过原点斜率 = 实测加速度 a ≈ 9.62（比 g 小 1.8%）', () => {
    const t = makeTape()
    const pts = energySeries(t)
    const k = slopeOf(pts.map((p) => p.s), pts.map((p) => p.ek))
    near(k, 9.62, 0.03)
    expect(k).toBeLessThan(G)
    expect(Math.abs(k - G) / G).toBeLessThan(0.025)
    expect(slopeOf([], [])).toBe(0)
  })

  it('pickReason：端点拦错、A=B 拦错、间距不足拦错、合法区间给 pair', () => {
    const t = makeTape()
    expect(pickReason(t, null, 5).ok).toBe(false)
    expect(pickReason(t, 0, 6).reason).toContain('释放点')
    expect(pickReason(t, 4, 12).reason).toContain('最后一点')
    expect(pickReason(t, 5, 5).reason).toContain('同一点')
    expect(pickReason(t, 1, 3).reason).toContain('间距太小')
    const ok = pickReason(t, 10, 2)
    expect(ok.ok).toBe(true)
    expect(ok.pair.A).toBe(2)
    expect(ok.pair.B).toBe(10)
    expect(ok.pair.pass).toBe(true)
  })

  it('记录去重 + 结论闸门：≥3 组合格才 done；超差记录给阻力提示', () => {
    const t = makeTape()
    const r1 = { massG: 300, ...analyzePair(t, 2, 10) }
    const r2 = { massG: 300, ...analyzePair(t, 1, 11) }
    const r3 = { massG: 300, ...analyzePair(t, 3, 10) }
    const bad = { massG: 100, ...analyzePair(makeTape({ massG: 100 }), 2, 10) }
    let recs = []
    let res = addTrial(recs, r1)
    expect(res.added).toBe(true)
    recs = res.records
    expect(addTrial(recs, r1).added).toBe(false)
    expect(concludeEnergy(recs).done).toBe(false)
    recs = addTrial(recs, bad).records
    expect(concludeEnergy(recs).done).toBe(false)
    expect(concludeEnergy(recs).msg).toContain('质量更大')
    expect(concludeEnergy(recs).failN).toBe(1)
    recs = addTrial(recs, r2).records
    expect(concludeEnergy(recs).done).toBe(false)
    expect(concludeEnergy(recs).need).toBe(1)
    recs = addTrial(recs, r3).records
    const c = concludeEnergy(recs)
    expect(c.done).toBe(true)
    expect(c.passN).toBe(MIN_TRIALS)
    expect(c.msg).toContain('机械能守恒')
    expect(recs.length).toBe(4)
  })
})