import { describe, it, expect } from 'vitest'
import {
  GM_E, R_E, T_SIDEREAL, V1, V2, V3, V_ESC_SUN, V_EARTH_ORBIT, V3_INF_NEED,
  ORBIT_V_LEVELS, SYNC_T_LEVELS, V3_V_LEVELS,
  orbitFromSpeed, orbitPosAt, orbitTimeAtRadius, orbitCurve, fallArc, fallArcPos,
  syncOrbit, v3State,
  cosmicRecordKey, addCosmicRecord, cosmicStats, concludeCosmic, MAX_RECORDS,
} from './cosmicVelocityModel'

const near = (a, b, rel = 0.01) => expect(Math.abs(a - b) / Math.abs(b)).toBeLessThan(rel)

describe('cosmicVelocityModel — 三大宇宙速度常量', () => {
  it('v₁ = √(GM/R) ≈ 7910 m/s', () => {
    near(V1, 7910.4, 0.002)
    expect(V1).toBeCloseTo(Math.sqrt(GM_E / R_E), 6)
  })
  it('v₂ = √2·v₁ ≈ 11187 m/s', () => {
    near(V2, 11187, 0.002)
    near(V2 / V1, Math.SQRT2, 1e-9)
  })
  it('第三宇宙速度 v₃ ≈ 16.65 km/s（教材 16.7）', () => {
    near(V3, 16652.3, 0.002)
    expect(V3).toBeGreaterThan(V2)
    near(V3_INF_NEED, 12336, 0.002)
    near(V_ESC_SUN, 42115.2, 0.002)
  })
  it('层级档位覆盖闸门要求', () => {
    expect(ORBIT_V_LEVELS).toEqual([4.0, 7.9, 9.0, 11.2, 13.0])
    expect(SYNC_T_LEVELS).toEqual([12, 24, 48])
    expect(V3_V_LEVELS).toEqual([11.2, 14.0, 16.7, 18.0])
  })
})

describe('orbitFromSpeed — 切向发射轨道分类', () => {
  it('7.9 km/s（教材取整）判为圆轨道，T ≈ 84.5 min', () => {
    const o = orbitFromSpeed(7.9)
    expect(o.kind).toBe('circle')
    expect(o.e).toBe(0)
    near(o.T / 60, 84.5, 0.005)
    expect(o.raKm).toBeCloseTo(6371, 0)
    expect(o.altKm).toBe(0)
  })
  it('11.2 km/s（教材取整）判为抛物线，v∞ = 0', () => {
    const o = orbitFromSpeed(11.2)
    expect(o.kind).toBe('parabola')
    expect(o.e).toBe(1)
    expect(o.vInf).toBe(0)
    expect(o.ra).toBe(Infinity)
  })
  it('4.0 km/s 落回地面：近地点在地面以下', () => {
    const o = orbitFromSpeed(4.0)
    expect(o.kind).toBe('fall')
    expect(o.e).toBeCloseTo(0.7443, 2)
    expect(o.rp).toBeLessThan(R_E)
    expect(o.ra).toBeCloseTo(R_E, -3)
    expect(o.T).toBeNull()
  })
  it('9.0 km/s 椭圆：e ≈ 0.295，远地点 1.17×10⁴ km，T ≈ 142.4 min', () => {
    const o = orbitFromSpeed(9.0)
    expect(o.kind).toBe('ellipse')
    expect(o.e).toBeCloseTo(0.2947, 3)
    near(o.raKm, 11694, 0.005)
    near(o.altKm, 5323, 0.01)
    near(o.T / 60, 142.4, 0.005)
    // 能量校验：r_a = R v²/(2v₁² − v²)
    near(o.ra, (R_E * (9000 ** 2)) / (2 * V1 * V1 - 9000 ** 2), 1e-9)
  })
  it('13.0 km/s 双曲线：e ≈ 1.701（= v²/v₁² − 1），v∞ ≈ 6.62 km/s', () => {
    const o = orbitFromSpeed(13.0)
    expect(o.kind).toBe('hyperbola')
    expect(o.e).toBeCloseTo(1.7012, 3)
    near(o.vInfKm, 6.62, 0.01)
    near(o.a, 9.09e6, 0.01)
    expect(o.T).toBeNull()
  })
  it('分类单调：v₁ 以上速度越大远地点越高', () => {
    expect(orbitFromSpeed(8.2).ra).toBeLessThan(orbitFromSpeed(9.0).ra)
    expect(orbitFromSpeed(9.0).ra).toBeLessThan(orbitFromSpeed(10.5).ra)
  })
})

describe('orbitPosAt — 真实开普勒运动', () => {
  it('圆轨道：t = T/4 转 90°', () => {
    const o = orbitFromSpeed(7.9)
    const p0 = orbitPosAt(o, 0)
    expect(p0.x).toBeCloseTo(R_E, -1)
    expect(p0.y).toBeCloseTo(0, -3)
    const p1 = orbitPosAt(o, o.T / 4)
    expect(Math.abs(p1.x)).toBeLessThan(R_E * 1e-6)
    near(p1.y, R_E, 1e-6)
    const p2 = orbitPosAt(o, o.T)
    near(p2.x, R_E, 1e-6)
  })
  it('椭圆：t = 0 在近地点 R，t = T/2 在远地点 −r_a', () => {
    const o = orbitFromSpeed(9.0)
    const p0 = orbitPosAt(o, 0)
    near(p0.x, R_E, 1e-6)
    const ph = orbitPosAt(o, o.T / 2)
    near(ph.x, -o.ra, 1e-6)
    expect(Math.abs(ph.y)).toBeLessThan(R_E * 1e-4)
  })
  it('椭圆：周期 T 后回到出发点', () => {
    const o = orbitFromSpeed(9.0)
    const p = orbitPosAt(o, o.T)
    near(p.x, R_E, 1e-6)
    expect(Math.abs(p.y)).toBeLessThan(R_E * 1e-4)
  })
  it('抛物线：orbitTimeAtRadius(2R) 时位置半径 ≈ 2R', () => {
    const o = orbitFromSpeed(11.2)
    const t = orbitTimeAtRadius(o, 2 * R_E)
    const p = orbitPosAt(o, t)
    near(Math.hypot(p.x, p.y), 2 * R_E, 1e-4)
  })
  it('双曲线：orbitTimeAtRadius(5R) 时位置半径 ≈ 5R 且在 r_a 之外', () => {
    const o = orbitFromSpeed(13.0)
    const t = orbitTimeAtRadius(o, 5 * R_E)
    const p = orbitPosAt(o, t)
    near(Math.hypot(p.x, p.y), 5 * R_E, 1e-4)
    expect(t).toBeGreaterThan(0)
  })
  it('orbitCurve：圆 / 椭圆闭合、抛物线双曲线按 rMaxR 截断', () => {
    const c = orbitCurve(orbitFromSpeed(7.9))
    expect(c.length).toBeGreaterThan(50)
    near(c[0].x, 1, 1e-6)
    const el = orbitCurve(orbitFromSpeed(9.0))
    near(Math.max(...el.map((p) => Math.abs(p.x))), orbitFromSpeed(9.0).ra / R_E, 1e-6)
    const pa = orbitCurve(orbitFromSpeed(11.2), { rMaxR: 6 })
    expect(Math.max(...pa.map((p) => Math.hypot(p.x, p.y)))).toBeLessThanOrEqual(6.001)
    const hy = orbitCurve(orbitFromSpeed(13.0), { rMaxR: 6 })
    expect(hy.length).toBeGreaterThan(10)
    expect(Math.max(...hy.map((p) => Math.hypot(p.x, p.y)))).toBeLessThanOrEqual(6.001)
  })
it('fallArc：4.0 km/s 从 0.16 R 高处示意抛出，弧末端正好落在地面 r = 1', () => {
    const arc = fallArc(4.0)
    const p0 = arc.pts[0]
    near(p0.x, 1.16, 1e-6)
    expect(Math.abs(p0.y)).toBeLessThan(1e-9)
    const pe = arc.pts[arc.pts.length - 1]
    near(Math.hypot(pe.x, pe.y), 1, 1e-3)
    expect(pe.y).toBeLessThan(0)
    expect(arc.sweepDeg).toBeGreaterThan(15)
    expect(arc.sweepDeg).toBeLessThan(60)
    const mid = fallArcPos(arc, 0.5)
    expect(Math.hypot(mid.x, mid.y)).toBeGreaterThan(1)
  })
})

describe('syncOrbit — 同步卫星', () => {
  it('24 h 档（恒星日 86164 s）：r = 4.2164×10⁷ m，h = 3.5793×10⁷ m，v = 3075 m/s', () => {
    const s = syncOrbit(24)
    expect(s.isSync).toBe(true)
    expect(s.T).toBe(T_SIDEREAL)
    near(s.r, 4.2164e7, 0.002)
    near(s.h, 3.5793e7, 0.002)
    near(s.v, 3075, 0.003)
    near(s.rOverR, 6.62, 0.005)
    near(s.hKm / 1e4, 3.58, 0.005)
    near(s.vKm, 3.075, 0.003)
  })
  it('v = 2πr/T = √(GM/r) 两式一致', () => {
    ;[12, 24, 48].forEach((T) => {
      const s = syncOrbit(T)
      near((2 * Math.PI * s.r) / s.T, s.v, 1e-9)
      near(Math.sqrt(GM_E / s.r), s.v, 1e-9)
    })
  })
  it('12 h 与 48 h 档：r 与 v 按 T^(2/3) / T^(−1/3) 变化', () => {
    const a = syncOrbit(12)
    const b = syncOrbit(48)
    near(a.r, 2.6610e7, 0.003)
    near(a.vKm, 3.870, 0.003)
    near(b.r, 6.7054e7, 0.003)
    near(b.vKm, 2.438, 0.003)
    expect(a.isSync).toBe(false)
    near(b.r / a.r, Math.pow(4, 2 / 3), 1e-9)
    near(a.v / b.v, Math.pow(4, 1 / 3), 1e-9)
  })
  it('周期越长轨道越高、线速度越小（卫星越低越快）', () => {
    const t = SYNC_T_LEVELS.map(syncOrbit)
    expect(t[0].r).toBeLessThan(t[1].r)
    expect(t[1].r).toBeLessThan(t[2].r)
    expect(t[0].v).toBeGreaterThan(t[1].v)
    expect(t[1].v).toBeGreaterThan(t[2].v)
    expect(t[0].v).toBeLessThan(V1)
  })
})

describe('v3State — 第三宇宙速度', () => {
  it('顺行 16.7 km/s 逃出太阳系（vH = 42.18 km/s ≥ √2·v公）', () => {
    const s = v3State(16.7, 'pro')
    expect(s.escape).toBe(true)
    expect(s.isV3Level).toBe(true)
    near(s.vInfKm, 12.40, 0.01)
    near(s.vHKm, 42.18, 0.01)
    expect(s.vH).toBeGreaterThanOrEqual(V_ESC_SUN)
  })
  it('逆行 16.7 km/s 未逃出（vH = v公 − v∞）', () => {
    const s = v3State(16.7, 'retro')
    expect(s.escape).toBe(false)
    expect(s.isV3Level).toBe(false)
    near(s.vHKm, 17.38, 0.01)
  })
  it('14.0 顺行未逃出；18.0 顺行逃出；11.2 顺行 v∞ = 0', () => {
    const a = v3State(14.0, 'pro')
    expect(a.escape).toBe(false)
    near(a.vInfKm, 8.42, 0.01)
    near(a.vHKm, 38.20, 0.01)
    const b = v3State(18.0, 'pro')
    expect(b.escape).toBe(true)
    near(b.vInfKm, 14.10, 0.01)
    const c = v3State(11.2, 'pro')
    expect(c.vInf).toBe(0)
    near(c.vHKm, V_EARTH_ORBIT / 1000, 0.001)
    expect(c.escape).toBe(false)
  })
  it('顺行与逆行的日心速度之差 = 2 v∞', () => {
    const p = v3State(14.0, 'pro')
    const r = v3State(14.0, 'retro')
    near(p.vH - r.vH, 2 * p.vInf, 1e-9)
  })
})

describe('记录、去重与闸门', () => {
  const orbitRec = (v) => {
    const o = orbitFromSpeed(v)
    return { scheme: 'orbit', v, kind: o.kind, kindName: o.kindName, e: o.e, raKm: o.raKm, altKm: o.altKm, T: o.T, vInfKm: o.vInf / 1000, a: o.a }
  }
  const syncRec = (T) => {
    const s = syncOrbit(T)
    return { scheme: 'sync', T, rKm: s.rKm, hKm: s.hKm, vKm: s.vKm, isSync: s.isSync }
  }
  const v3Rec = (v, dir) => {
    const s = v3State(v, dir)
    return { scheme: 'v3', v, dir, vInfKm: s.vInfKm, vHKm: s.vHKm, escape: s.escape, isV3Level: s.isV3Level }
  }

  it('记录 key 唯一，同参数拒绝', () => {
    const r1 = orbitRec(7.9)
    let st = addCosmicRecord([], r1)
    expect(st.ok).toBe(true)
    expect(st.records[0].key).toBe('orbit|7.9')
    const again = addCosmicRecord(st.records, orbitRec(7.9))
    expect(again.ok).toBe(false)
    expect(again.reason).toContain('已经记录')
    const syncSt = addCosmicRecord([], syncRec(24))
    expect(syncSt.records[0].key).toBe('sync|24')
    const v3St = addCosmicRecord([], v3Rec(16.7, 'pro'))
    expect(v3St.records[0].key).toBe('v3|16.7|pro')
    expect(cosmicRecordKey(v3Rec(16.7, 'retro'))).toBe('v3|16.7|retro')
  })
  it('记录表上限 12 组', () => {
    let recs = []
    for (let i = 0; i < MAX_RECORDS; i += 1) recs = addCosmicRecord(recs, { scheme: 'orbit', v: 5 + i * 0.25, kind: 'ellipse' }).records
    expect(recs.length).toBe(MAX_RECORDS)
    const over = addCosmicRecord(recs, orbitRec(7.9))
    expect(over.ok).toBe(false)
    expect(over.reason).toContain('已满')
  })
  it('零记录：不能下结论并给出三方案缺口', () => {
    const c = concludeCosmic([])
    expect(c.done).toBe(false)
    expect(c.msg).toContain('① 环绕发射')
    expect(c.msg).toContain('② 同步卫星')
    expect(c.msg).toContain('③ 第三宇宙速度')
  })
  it('① 缺点：只有圆轨道不达标；补椭圆 + 逃逸后达标', () => {
    let recs = [orbitRec(7.9)]
    expect(cosmicStats(recs).orbitDone).toBe(false)
    recs = [...recs, orbitRec(9.0)]
    expect(cosmicStats(recs).hasEllipse).toBe(true)
    expect(cosmicStats(recs).orbitDone).toBe(false)
    recs = [...recs, orbitRec(11.2)]
    const st = cosmicStats(recs)
    expect(st.hasEscape).toBe(true)
    expect(st.orbitDone).toBe(true)
  })
  it('② 缺点：3 档但缺 24 h 同步档不达标', () => {
    const recs = [syncRec(12), syncRec(48), { ...syncRec(6), T: 6 }]
    expect(cosmicStats(recs).syncN).toBe(3)
    expect(cosmicStats(recs).hasSync24).toBe(false)
    expect(cosmicStats(recs).syncDone).toBe(false)
    const ok = [syncRec(12), syncRec(24), syncRec(48)]
    expect(cosmicStats(ok).syncDone).toBe(true)
  })
  it('③ 缺点：缺未逃出对照 / 缺顺行 16.7 都不达标', () => {
    const onlyEsc = [v3Rec(16.7, 'pro'), v3Rec(18.0, 'pro')]
    const s1 = cosmicStats(onlyEsc)
    expect(s1.hasV3Pro).toBe(true)
    expect(s1.hasV3Bound).toBe(false)
    expect(s1.v3Done).toBe(false)
    const onlyRetro = [v3Rec(16.7, 'pro'), v3Rec(16.7, 'retro')]
    expect(cosmicStats(onlyRetro).v3Done).toBe(true)
    const noPro = [v3Rec(16.7, 'retro'), v3Rec(14.0, 'pro')]
    expect(cosmicStats(noPro).v3Done).toBe(false)
  })
  it('三方案齐备 → done，文案含 v₁ / v₂ / v₃ 与同步轨道半径', () => {
    const recs = [
      orbitRec(7.9), orbitRec(9.0), orbitRec(13.0),
      syncRec(12), syncRec(24), syncRec(48),
      v3Rec(16.7, 'pro'), v3Rec(16.7, 'retro'),
    ]
    const c = concludeCosmic(recs)
    expect(c.done).toBe(true)
    expect(c.msg).toContain('达标')
    expect(c.msg).toContain('7.9')
    expect(c.msg).toContain('11.2')
    expect(c.msg).toContain('16.7')
    expect(c.msg).toContain('4.22×10⁷')
    expect(c.stats.total).toBe(8)
  })
})