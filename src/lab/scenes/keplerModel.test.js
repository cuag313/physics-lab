import { describe, it, expect } from 'vitest'
import * as K from './keplerModel.js'

describe('椭圆几何（轨道定律）', () => {
  it('a = 1.00 AU、e = 0.60：b = 0.80、c = 0.60、r近 = 0.40、r远 = 1.60', () => {
    const g = K.ellipseGeom(1.0, 0.6)
    expect(g.b).toBeCloseTo(0.8, 10)
    expect(g.c).toBeCloseTo(0.6, 10)
    expect(g.rPeri).toBeCloseTo(0.4, 10)
    expect(g.rAph).toBeCloseTo(1.6, 10)
    expect(g.b ** 2 + g.c ** 2).toBeCloseTo(g.a ** 2, 10)
    expect(g.rPeri + g.rAph).toBeCloseTo(2 * g.a, 10)
  })

  it('e = 0 退化为圆：b = a、c = 0、r近 = r远 = a', () => {
    const g = K.ellipseGeom(1.0, 0)
    expect(g.b).toBeCloseTo(1.0, 12)
    expect(g.c).toBe(0)
    expect(g.rPeri).toBeCloseTo(1.0, 12)
    expect(g.rAph).toBeCloseTo(1.0, 12)
  })

  it('e 越界钳制在 [0, 0.95]', () => {
    expect(K.ellipseGeom(1, 1.5).e).toBe(0.95)
    expect(K.ellipseGeom(1, -0.3).e).toBe(0)
  })

  it('真实行星偏心率：水星最大 0.2056、金星最小 0.0068，都远小于教学放大 e = 0.60', () => {
    const es = K.PLANETS.map((p) => p.e)
    expect(Math.max(...es)).toBeCloseTo(K.REAL_MAX_E, 6)
    expect(Math.min(...es)).toBeCloseTo(K.REAL_MIN_E, 6)
    expect(K.DEMO_E).toBeGreaterThan(Math.max(...es))
  })
})

describe('开普勒方程与位置', () => {
  it('solveKeplerE 满足 M = E − e·sinE', () => {
    for (const e of [0, 0.3, 0.6, 0.85]) {
      for (const M of [0, 0.4, 1.2, Math.PI / 2, Math.PI, 4.1, 5.6]) {
        const E = K.solveKeplerE(M, e)
        expect(E - e * Math.sin(E)).toBeCloseTo(M, 9)
      }
    }
  })

  it('轨道上任一点到两焦点距离之和恒为 2a（r₁ + r₂ = 2a）', () => {
    for (const e of [0, 0.3, 0.6, 0.85]) {
      const c = e
      for (let i = 0; i < 36; i += 1) {
        const p = K.orbitPos(1, e, (i * K.TWO_PI) / 36)
        const r1 = Math.hypot(p.x, p.y)
        const r2 = Math.hypot(p.x + 2 * c, p.y)
        expect(r1).toBeCloseTo(p.r, 10)
        expect(r1 + r2).toBeCloseTo(2, 10)
      }
    }
  })

  it('M = 0 在近日点 (a(1−e), 0)，M = π 在远日点 (−a(1+e), 0)', () => {
    const peri = K.orbitPos(1, 0.6, 0)
    expect(peri.x).toBeCloseTo(0.4, 10)
    expect(peri.y).toBeCloseTo(0, 10)
    const aph = K.orbitPos(1, 0.6, Math.PI)
    expect(aph.x).toBeCloseTo(-1.6, 10)
    expect(aph.y).toBeCloseTo(0, 10)
  })

  it('角动量守恒（面积速度恒定）：½|r × v| 在各位置相等且等于 areaRate', () => {
    const a = 1
    const e = 0.6
    const dM = 1e-5
    const dt = dM / K.TWO_PI // T = 1 年
    const target = K.areaRate(a, e)
    for (const M of [0, 0.5, 1.2, Math.PI, 4.0, 5.9]) {
      const p0 = K.orbitPos(a, e, M - dM)
      const p1 = K.orbitPos(a, e, M + dM)
      const pm = K.orbitPos(a, e, M)
      const vx = (p1.x - p0.x) / (2 * dt)
      const vy = (p1.y - p0.y) / (2 * dt)
      const dAdt = 0.5 * Math.abs(pm.x * vy - pm.y * vx)
      expect(dAdt / target).toBeCloseTo(1, 3)
    }
  })
})

describe('近日点 / 远日点速度（面积定律）', () => {
  it('e = 0.60、a = 1 AU：近日点 59.57 km/s、远日点 14.89 km/s、比值 4.00 = r远/r近', () => {
    const vp = K.kmS(K.periSpeed(1, 0.6))
    const va = K.kmS(K.aphSpeed(1, 0.6))
    expect(vp).toBeCloseTo(59.57, 1)
    expect(va).toBeCloseTo(14.89, 1)
    expect(vp / va).toBeCloseTo(4.0, 6)
    expect(vp / va).toBeCloseTo(K.ellipseGeom(1, 0.6).rAph / K.ellipseGeom(1, 0.6).rPeri, 6)
  })

  it('近快远慢：e 越大，近日点越快、远日点越慢', () => {
    const eList = [0, 0.3, 0.6, 0.85]
    const vps = eList.map((e) => K.periSpeed(1, e))
    const vas = eList.map((e) => K.aphSpeed(1, e))
    for (let i = 1; i < eList.length; i += 1) {
      expect(vps[i]).toBeGreaterThan(vps[i - 1])
      expect(vas[i]).toBeLessThan(vas[i - 1])
    }
  })

  it('v_p·r_p = v_a·r_a = 2·dA/dt（AU²/年）', () => {
    for (const e of [0.3, 0.6, 0.85]) {
      const g = K.ellipseGeom(1, e)
      const h = 2 * K.areaRate(1, e)
      expect(K.periSpeed(1, e) * g.rPeri).toBeCloseTo(h, 8)
      expect(K.aphSpeed(1, e) * g.rAph).toBeCloseTo(h, 8)
    }
  })

  it('orbitSpeed 与近日点/远日点速度一致；a = 1 AU 圆轨道 v = 2π AU/年 ≈ 29.8 km/s', () => {
    expect(K.orbitSpeed(1, 0.6, 0)).toBeCloseTo(K.periSpeed(1, 0.6), 8)
    expect(K.orbitSpeed(1, 0.6, Math.PI)).toBeCloseTo(K.aphSpeed(1, 0.6), 8)
    expect(K.kmS(K.orbitSpeed(1, 0, 0))).toBeCloseTo(29.78, 1)
  })
})

describe('面积定律：8 个等时扇区的实测面积', () => {
  it('e = 0.60：8 个扇区面积都等于 πab/8 = 0.31416 AU²（误差 < 0.1%）', () => {
    const areas = K.measureSectors(1, 0.6, 8)
    expect(areas).toHaveLength(8)
    const exact = (Math.PI * 1 * 0.8) / 8
    for (const s of areas) expect(Math.abs(s - exact) / exact).toBeLessThan(0.001)
    const mean = areas.reduce((s, v) => s + v, 0) / 8
    expect((Math.max(...areas) - Math.min(...areas)) / mean).toBeLessThan(0.001)
  })

  it('Tab2 ② 的三档 e（0.30 / 0.60 / 0.85）实测极差都 ≤ 0.5%（允许记录）', () => {
    for (const e of K.E2_LEVELS) {
      const rec = K.makeSecondRecord(K.simSecond(e))
      expect(rec.ok).toBe(true)
      expect(rec.spread).toBeLessThan(0.005)
    }
  })

  it('近日点扇形"宽而短"（张角大）、远日点扇形"窄而长"（张角小）', () => {
    const span = (k) => {
      const a = K.orbitPos(1, 0.6, (k * K.TWO_PI) / 8)
      const b = K.orbitPos(1, 0.6, ((k + 1) * K.TWO_PI) / 8)
      return Math.abs(b.nu - a.nu) * (180 / Math.PI)
    }
    const s0 = span(0) // 近日点一侧
    const s3 = span(3) // 远日点一侧
    expect(s0).toBeGreaterThan(100)
    expect(s3).toBeLessThan(20)
    // 但面积相等
    const areas = K.measureSectors(1, 0.6, 8)
    expect(areas[0]).toBeCloseTo(areas[3], 3)
  })

  it('stateSecond：t = 0 未扫出扇区；t = 0.75 s 完成 1 块；t = 6 s 完成 8 块且 dA/dt = π√(1−e²)', () => {
    const sim = K.simSecond(0.6)
    const s0 = K.stateSecond(sim, 0)
    expect(s0.done).toBe(0)
    expect(s0.area).toBe(0)
    expect(s0.dAdt).toBe(0)
    const s1 = K.stateSecond(sim, 0.75)
    expect(s1.done).toBe(1)
    expect(s1.area).toBeCloseTo(0.31416, 3)
    expect(s1.dAdt).toBeCloseTo(0.31416 / 0.125, 2)
    const sEnd = K.stateSecond(sim, 6.0)
    expect(sEnd.done).toBe(8)
    expect(sEnd.doneAll).toBe(true)
    // 末块（近日点侧，折线离散误差略大）0.31407 / 0.125 = 2.5126，与精确值 2.5133 差 0.03%
    expect(sEnd.dAdt).toBeCloseTo(Math.PI * Math.sqrt(1 - 0.36), 2)
    expect(sEnd.v).toBeCloseTo(K.kmS(K.periSpeed(1, 0.6)), 1)
  })
})

describe('周期定律 a³/T² = k', () => {
  it('六大行星 a³/T² 都在 1.000 ± 0.2% 以内（NASA 数据）', () => {
    for (const p of K.PLANETS) {
      const { k, devPct } = K.planetK(p)
      expect(Math.abs(devPct)).toBeLessThan(0.2)
      expect(k).toBeGreaterThan(0.998)
      expect(k).toBeLessThan(1.002)
    }
  })

  it('逐颗锁定 k：水 0.99998 / 金 0.99983 / 地 0.99997 / 火 0.99998 / 木 1.00097 / 土 0.99957', () => {
    const ks = K.PLANETS.map((p) => K.planetK(p).k.toFixed(5))
    expect(ks).toEqual(['0.99998', '0.99983', '0.99997', '0.99998', '1.00097', '0.99957'])
  })

  it('轨道越大周期越长、角速度越小：T 与 a 同序递增，a³ 与 T² 成比例（k 恒为 1）', () => {
    const ps = K.PLANETS
    for (let i = 1; i < ps.length; i += 1) {
      expect(ps[i].a).toBeGreaterThan(ps[i - 1].a)
      expect(ps[i].T).toBeGreaterThan(ps[i - 1].T)
      expect(ps[i].T / ps[i - 1].T).toBeCloseTo((ps[i].a / ps[i - 1].a) ** 1.5, 2)
    }
    const a3 = K.PLANETS.map((p) => K.planetK(p).a3)
    const t2 = K.PLANETS.map((p) => K.planetK(p).t2)
    for (let i = 0; i < ps.length; i += 1) expect(a3[i] / t2[i]).toBeCloseTo(1, 2)
  })

  it('地月系：月球 a³/T² = 3.03×10⁻⁶ AU³/年²，k☉/k地 ≈ 33 万（k 只由中心天体决定）', () => {
    const k = K.MOON.k
    expect(k).toBeGreaterThan(3.0e-6)
    expect(k).toBeLessThan(3.06e-6)
    expect(K.MOON.a3 / K.MOON.t2).toBeCloseTo(k, 15)
    expect(K.MOON.ratio).toBeGreaterThan(3.1e5)
    expect(K.MOON.ratio).toBeLessThan(3.5e5)
  })

  it('stateThird：半程计时 t = T/2 不给结论；满 1 圈 done 且 kNow = a³/T²', () => {
    const sim = K.simThird('mars')
    const half = K.stateThird(sim, sim.dur / 2)
    expect(half.done).toBe(false)
    expect(half.kNow).toBeNull()
    expect(half.tYears).toBeCloseTo(sim.T / 2, 10)
    const end = K.stateThird(sim, sim.dur)
    expect(end.done).toBe(true)
    expect(end.tYears).toBeCloseTo(sim.T, 10)
    expect(end.kNow).toBeCloseTo(sim.k, 12)
    expect(sim.k).toBeCloseTo(1.0, 3)
  })

  it('stateFirst：全程 r₁ + r₂ = 2a（含中途、半程、终点），且 v 在近日点最大', () => {
    const sim = K.simFirst(0.6)
    const vAt = (t) => K.stateFirst(sim, t).v
    for (const t of [0, 0.7, 1.3, 2.5, 3.9, 5.0]) {
      const st = K.stateFirst(sim, t)
      expect(st.sum).toBeCloseTo(2.0, 9)
      expect(st.r1).toBeGreaterThanOrEqual(0.4 - 1e-9)
      expect(st.r1).toBeLessThanOrEqual(1.6 + 1e-9)
      expect(st.r2).toBeGreaterThanOrEqual(0.4 - 1e-9)
      expect(st.r2).toBeLessThanOrEqual(1.6 + 1e-9)
    }
    expect(vAt(0)).toBeCloseTo(59.57, 1)
    expect(vAt(2.5)).toBeCloseTo(14.89, 1)
    expect(vAt(1.25)).toBeGreaterThan(vAt(2.5))
    expect(vAt(5.0)).toBeCloseTo(vAt(0), 6)
  })
})

describe('记录、去重与结论闸门', () => {
  it('makeFirstRecord / addKeplerRecord：记录成功、同键拒绝、失败记录拒绝', () => {
    const r1 = K.makeFirstRecord(K.simFirst(0.3))
    expect(r1.ok).toBe(true)
    expect(r1.key).toBe('first|e=0.30')
    const a = K.addKeplerRecord([], r1)
    expect(a.ok).toBe(true)
    expect(a.records).toHaveLength(1)
    const dup = K.addKeplerRecord(a.records, r1)
    expect(dup.ok).toBe(false)
    expect(dup.reason).toContain('已经记录过')
    const bad = K.addKeplerRecord(a.records, { ...K.makeFirstRecord(K.simFirst(0.6)), ok: false })
    expect(bad.ok).toBe(false)
  })

  it('makeSecondRecord：dA/dt = 2.5133 AU²/年（e = 0.60），v·r = 2·dA/dt = 5.027 AU²/年', () => {
    const rec = K.makeSecondRecord(K.simSecond(0.6))
    expect(rec.dAdt).toBeCloseTo(2.5133, 3)
    expect(rec.vr).toBeCloseTo(5.0265, 3)
    expect(rec.n).toBe(8)
    expect(rec.areas).toHaveLength(8)
  })

  it('五组记录（① 2 个 e + ② 2 个 e）仍不够：缺 ③ 的 3 颗行星', () => {
    let recs = []
    recs = K.addKeplerRecord(recs, K.makeFirstRecord(K.simFirst(0.3))).records
    recs = K.addKeplerRecord(recs, K.makeFirstRecord(K.simFirst(0.6))).records
    recs = K.addKeplerRecord(recs, K.makeSecondRecord(K.simSecond(0.3))).records
    recs = K.addKeplerRecord(recs, K.makeSecondRecord(K.simSecond(0.6))).records
    const c = K.concludeKepler(recs)
    expect(c.done).toBe(false)
    expect(c.msg).toContain('③ 周期定律 还差 3 颗')
    expect(c.msg).toContain('还不能下结论')
  })

  it('还差清单逐条正确：空表 → 还差 2 个 e / 2 个 e / 3 颗行星', () => {
    const st = K.keplerStats([])
    expect(st.firstNeed).toBe(2)
    expect(st.secondNeed).toBe(2)
    expect(st.thirdNeed).toBe(3)
    expect(st.done).toBe(false)
    const c = K.concludeKepler([])
    expect(c.msg).toContain('① 轨道定律 还差 2 个不同 e')
    expect(c.msg).toContain('② 面积定律 还差 2 个不同 e')
    expect(c.msg).toContain('③ 周期定律 还差 3 颗不同行星')
  })

  it('同一个 e 重复只算 1 个（① 需 2 个不同 e）', () => {
    let recs = []
    recs = K.addKeplerRecord(recs, K.makeFirstRecord(K.simFirst(0.6))).records
    recs = K.addKeplerRecord(recs, K.makeFirstRecord(K.simFirst(0.6))).records
    expect(recs).toHaveLength(1)
    expect(K.keplerStats(recs).firstNeed).toBe(1)
  })

  it('7 组记录齐（① 2 个 e + ② 2 个 e + ③ 3 颗行星）→ 达标，结论含三定律与 k = 1.000', () => {
    let recs = []
    for (const e of [0.3, 0.6]) recs = K.addKeplerRecord(recs, K.makeFirstRecord(K.simFirst(e))).records
    for (const e of [0.3, 0.6]) recs = K.addKeplerRecord(recs, K.makeSecondRecord(K.simSecond(e))).records
    for (const pid of ['mercury', 'venus', 'earth']) recs = K.addKeplerRecord(recs, K.makeThirdRecord(pid)).records
    expect(recs).toHaveLength(7)
    const c = K.concludeKepler(recs)
    expect(c.done).toBe(true)
    expect(c.msg).toContain('✓ 达标')
    expect(c.msg).toContain('r₁+r₂ 恒 = 2.000 AU')
    expect(c.msg).toContain('a³/T² = 1.000')
    expect(c.msg).toContain('共 7 组记录')
  })

  it('记录表最多 9 组', () => {
    let recs = []
    const es = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8]
    for (const e of es) recs = K.addKeplerRecord(recs, K.makeFirstRecord(K.simFirst(e))).records
    expect(recs).toHaveLength(9)
    const over = K.addKeplerRecord(recs, K.makeFirstRecord(K.simFirst(0.85)))
    expect(over.ok).toBe(false)
    expect(over.reason).toContain('已满')
  })
})