import { describe, it, expect } from 'vitest'
import {
  G, DEFAULTS, PROJ_ORDER, PROJECTILES, dragK, idealInfo, idealState, makeTrajectory, stateAt,
  equalTimeDots, shotKey, shotFromTraj, addRecord, checkAngleLaw, checkSpeedLaw, concludeProjectile,
} from './projectileModel'

const near = (a, b, eps = 1e-6) => expect(Math.abs(a - b)).toBeLessThan(eps)
const shot = (theta, v0, air = false, projId = 'cannonball') => shotFromTraj(makeTrajectory({ v0, deg: theta, air, projId }))

describe('projectileModel', () => {
  it('理想斜抛特征量（v₀ = 20 m/s，θ = 45°）：T = 2.886 s，R = 40.82 m，H = 10.20 m', () => {
    const i = idealInfo(20, 45)
    near(i.T, (2 * 20 * Math.sin(Math.PI / 4)) / G, 1e-9)
    near(i.T, 2.886, 1e-3)
    near(i.R, 40.8163, 1e-3)
    near(i.H, 10.2041, 1e-3)
    near(i.tApex, i.T / 2, 1e-12)
    near(i.vx0, 14.142, 1e-3)
  })

  it('互余角射程相等（30° = 60° = 35.35 m），45° 射程最大且随角度对称', () => {
    const r30 = idealInfo(20, 30)
    const r60 = idealInfo(20, 60)
    near(r30.R, 35.3478, 1e-3)
    near(r60.R, r30.R, 1e-9)
    expect(r60.H).toBeGreaterThan(r30.H) // 60° 飞得更高但射程相同
    near(r30.h || idealInfo(20, 30).T, 2.0408, 1e-3)
    let best = 0
    for (let d = 5; d <= 85; d += 1) {
      const R = idealInfo(20, d).R
      if (R > best) best = R
      near(R, idealInfo(20, 90 - d).R, 1e-9)
      expect(idealInfo(20, d).R).toBeLessThanOrEqual(idealInfo(20, 45).R + 1e-9)
    }
    near(best, idealInfo(20, 45).R, 1e-12)
  })

  it('① 最高点：vy = 0 而 vx = v₀cosθ ≠ 0；加速度全程为 g', () => {
    const tA = idealInfo(20, 45).tApex
    const at = idealState(20, 45, tA)
    near(at.vy, 0, 1e-9)
    near(at.vx, 20 * Math.SQRT1_2, 1e-9)
    near(at.v, at.vx, 1e-9)
    near(at.y, idealInfo(20, 45).H, 1e-9)
    near(at.x, idealInfo(20, 45).R / 2, 1e-9)
    const before = idealState(20, 45, tA - 0.1)
    const after = idealState(20, 45, tA + 0.1)
    near((after.vy - before.vy) / 0.2, -G, 1e-9)
    near(before.vx, after.vx, 1e-12)
  })

  it('同一 θ 下 R ∝ v₀²（θ = 45°：v₀ = 10/15/20/30 → R = 10.20/22.96/40.82/91.84 m）', () => {
    const rows = [10, 15, 20, 30].map((v) => ({ v, R: idealInfo(v, 45).R }))
    near(rows[0].R, 10.2041, 1e-3)
    near(rows[1].R, 22.9592, 1e-3)
    near(rows[2].R, 40.8163, 1e-3)
    near(rows[3].R, 91.8367, 1e-3)
    const ratios = rows.map((r) => r.R / (r.v * r.v))
    ratios.forEach((x) => near(x, 1 / G, 1e-9))
    near(rows[2].R / rows[0].R, 4, 1e-9) // v₀ 翻倍 → R 变 4 倍
  })

  it('makeTrajectory（无阻力）与解析解一致，末点为落地点，stateAt 插值正确', () => {
    const tr = makeTrajectory({ v0: 20, deg: 45, air: false })
    expect(tr.ideal).toBe(true)
    near(tr.R, 40.8163, 1e-4)
    near(tr.T, 2.8862, 1e-4)
    const n = tr.samples.length - 1
    near(tr.samples[n].t, tr.T, 1e-12)
    near(tr.samples[n].y, 0, 1e-12)
    near(tr.samples[n].x, tr.R, 1e-12)
    near(tr.samples[n].vy, -20 * Math.SQRT1_2, 1e-2)
    for (const t of [0.3, 0.77, 1.44, 2.1, 2.8]) {
      const a = stateAt(tr, t)
      const b = idealState(20, 45, t)
      near(a.x, b.x, 1e-4)
      near(a.y, b.y, 1e-4)
      near(a.vx, b.vx, 1e-4)
      near(a.vy, b.vy, 1e-4)
    }
    const land = stateAt(tr, 99)
    near(land.x, tr.R, 1e-9)
    near(land.y, 0, 1e-12)
    near(land.v, 20, 1e-6) // 等高落地速度大小 = v₀
  })

  it('等时间点：0.2 s 间隔，相邻点水平间距相等（匀速）、竖直间距先小后大再小', () => {
    const tr = makeTrajectory({ v0: 20, deg: 45, air: false })
    const ts = equalTimeDots(tr.T)
    expect(ts[0]).toBe(0)
    near(ts[ts.length - 1], tr.T, 1e-12)
    for (let i = 2; i < ts.length - 1; i += 1) near(ts[i] - ts[i - 1], 0.2, 1e-9)
    expect(ts[ts.length - 1] - ts[ts.length - 2]).toBeLessThanOrEqual(0.2 + 1e-9) // 末段补落地点，≤ 0.2 s
    const xs = ts.slice(0, 5).map((t) => stateAt(tr, t).x)
    for (let i = 2; i < xs.length; i += 1) near(xs[i] - xs[i - 1], xs[1] - xs[0], 1e-3)
    const ys = ts.slice(0, 5).map((t) => stateAt(tr, t).y)
    const d1 = ys[1] - ys[0]
    const d2 = ys[2] - ys[1]
    expect(d2).toBeLessThan(d1) // 上升减速
  })

  it('空气阻力（篮球 20 m/s、45°）：射程 25.49 m 比理想 40.82 m 少 37.5%，轨迹前后不对称、下落更陡', () => {
    const ideal = makeTrajectory({ v0: 20, deg: 45, air: false })
    const drag = makeTrajectory({ v0: 20, deg: 45, air: true, projId: 'basketball' })
    expect(drag.ideal).toBe(false)
    near(drag.R, 25.49, 0.05)
    near(drag.H, 7.74, 0.03)
    near(drag.T, 2.507, 0.005)
    expect(drag.R / ideal.R).toBeLessThan(0.65)
    expect(drag.H).toBeLessThan(ideal.H)
    expect(drag.landDeg).toBeGreaterThan(45 + 8) // 落地比 45° 更陡
    expect(drag.vLand).toBeLessThan(20)
    // 前后不对称：最高点水平位置偏离落点中点（理想时恰在中点）
    expect(Math.abs(drag.xApex - drag.R / 2)).toBeGreaterThan(0.8)
    near(drag.xApex, 13.95, 0.05)
    // 落地采样点在 y = 0，且 R 与末点 x 一致
    const last = drag.samples[drag.samples.length - 1]
    near(last.y, 0, 1e-12)
    near(last.x, drag.R, 1e-9)
  })

  it('阻力系数 k/m 排序：篮球 > 棒球 > 高尔夫球 > 橄榄球 ≈ 保龄球 > 炮弹；炮弹阻力几乎可忽略（−1.3%）', () => {
    const k = Object.fromEntries(PROJ_ORDER.map((id) => [id, dragK(id)]))
    expect(k.basketball).toBeGreaterThan(k.baseball)
    expect(k.baseball).toBeGreaterThan(k.golfball)
    expect(k.golfball).toBeGreaterThan(k.football)
    near(k.football, k.bowling, 1e-5)
    expect(k.bowling).toBeGreaterThan(k.cannonball * 3)
    near(k.cannonball, 4.163e-4, 1e-6)
    near(k.basketball, 0.020835, 1e-5)
    expect(PROJECTILES.basketball.mass).toBe(0.625)
    const ball = makeTrajectory({ v0: 20, deg: 45, air: true, projId: 'cannonball' })
    const ideal = makeTrajectory({ v0: 20, deg: 45, air: false })
    const loss = (1 - ball.R / ideal.R) * 100
    expect(loss).toBeGreaterThan(0.5)
    expect(loss).toBeLessThan(2)
    near(ball.R, 40.28, 0.05)
  })

  it('记录去重：不计阻力与弹丸种类无关（记一次即可）；含阻力按弹丸区分', () => {
    let recs = []
    let r = addRecord(recs, shot(45, 20, false, 'cannonball'))
    expect(r.added).toBe(true)
    recs = r.records
    r = addRecord(recs, shot(45, 20, false, 'basketball'))
    expect(r.added).toBe(false)
    expect(r.records.length).toBe(1)
    r = addRecord(recs, shot(45, 20, true, 'basketball'))
    expect(r.added).toBe(true)
    recs = r.records
    r = addRecord(recs, shot(45, 20, true, 'basketball'))
    expect(r.added).toBe(false)
    r = addRecord(recs, shot(45, 20, true, 'baseball'))
    expect(r.added).toBe(true)
    expect(shotKey({ theta: 30, v0: 10, air: false, projId: 'baseball' })).toBe('30|10|0')
    expect(shotKey({ theta: 30, v0: 10, air: true, projId: 'baseball' })).toBe('30|10|1|baseball')
  })

  it('闸门 ①（角度）与 ②（速度）：逐步记录直到 done；阻力记录不计入', () => {
    // 空记录
    let c = concludeProjectile([])
    expect(c.done).toBe(false)
    expect(c.count).toBe(0)

    // 只有阻力记录 → 不推进
    c = concludeProjectile([shot(45, 20, true, 'basketball'), shot(30, 20, true, 'basketball'), shot(60, 20, true, 'basketball')])
    expect(c.done).toBe(false)
    expect(c.count).toBe(0)

    // 30° + 60°（缺 45°）→ 角度规律未通过
    let recs = [shot(30, 20), shot(60, 20)]
    c = concludeProjectile(recs)
    expect(c.angle.pass).toBe(false)
    expect(c.angle.hint).toMatch('45')

    // 补 45° → 角度规律通过
    recs = [...recs, shot(45, 20)]
    c = concludeProjectile(recs)
    expect(c.angle.pass).toBe(true)
    expect(c.angle.v0).toBe(20)
    near(c.angle.comp[0].R, c.angle.comp[1].R, 1e-9)
    near(c.angle.comp[0].R, 35.3478, 1e-3)
    expect(c.speed.pass).toBe(false)
    expect(c.count).toBe(1)
    expect(c.done).toBe(false)
    expect(c.hint).toMatch('速度规律')

    // 45° 下补 v₀ = 10、15 → 速度规律通过，done
    recs = [...recs, shot(45, 10), shot(45, 15)]
    c = concludeProjectile(recs)
    expect(c.speed.pass).toBe(true)
    expect(c.speed.theta).toBe(45)
    expect(c.speed.rows.map((r) => r.v0)).toEqual([10, 15, 20])
    near(c.speed.mean, 1 / G, 1e-6)
    expect(c.speed.maxDev).toBeLessThan(1e-6)
    expect(c.count).toBe(2)
    expect(c.done).toBe(true)
    expect(c.lines.length).toBe(4)
    expect(c.lines[1]).toMatch('45°')
    expect(c.lines[1]).toMatch('30° 与 60°')
  })

  it('闸门 ②：同一角度只有 2 个不同 v₀ 不算通过；同一 v₀ 重复记录不凑数', () => {
    const recs = [shot(45, 10), shot(45, 10), shot(45, 20)]
    const s = checkSpeedLaw(recs)
    expect(s.pass).toBe(false)
    expect(s.theta).toBe(45)
    expect(s.distinct).toBe(2) // 返回值带 distinct（规律卡「已有 2/3 个不同 v₀」直接读它）
    expect(s.rows.length).toBe(2)
    expect(s.hint).toMatch('2/3')
  })

  it('默认参数合理：v₀ = 20 m/s、θ = 45°、不计阻力、炮弹', () => {
    expect(DEFAULTS).toEqual({ v0: 20, angle: 45, air: false, projId: 'cannonball' })
    const tr = makeTrajectory({ v0: DEFAULTS.v0, deg: DEFAULTS.angle, air: DEFAULTS.air, projId: DEFAULTS.projId })
    near(tr.R, 40.8163, 1e-4)
  })
})