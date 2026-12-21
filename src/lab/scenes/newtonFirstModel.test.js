import { describe, it, expect } from 'vitest'
import {
  G, THETA_L_DEG, H_LEVELS, THETA_R_LEVELS, MU_LEVELS, TRACK_LEN,
  DEFAULT_PARAMS, PRESETS, MIN_EQ_ANGLES, MIN_FLAT_MUS,
  snapH, snapThetaR, snapMu, leftRampLen, rightRailLen,
  simulate, stateAt, recordKey, addRecord, groupStats, concludeNewton,
} from './newtonFirstModel'

const near = (a, b, tol = 1e-3) => expect(Math.abs(a - b)).toBeLessThan(tol)

describe('牛顿第一定律模型 · 伽利略理想斜面', () => {
  it('默认参数（h=0.30, θ₂=30°, μ=0）：v底 = √(2gh) = 2.425 m/s，右斜面回到等高 0.30 m', () => {
    const r = simulate(DEFAULT_PARAMS)
    near(r.vBottom, Math.sqrt(2 * G * 0.30), 1e-6)
    near(r.vBottom, 2.42487, 1e-4)
    near(r.vBottom, r.aDown * r.tDown, 1e-9)
    near(r.tDown, 0.49487, 1e-4)
    near(r.sUp, 0.6, 1e-9)
    near(r.hReach, 0.30, 1e-9)
    near(r.heightRatio, 1, 1e-9)
    near(r.tUp, r.tDown, 1e-9)
    near(r.tFinish, 0.98974, 1e-4)
    expect(r.mode).toBe('ramp')
    expect(r.forever).toBe(false)
    expect(r.beyond).toBe(false)
  })

  it('μ = 0：到达高度与右侧倾角无关（10° / 15° / 20° / 30° / 45° 都等于 h），路程 s = h / sinθ 随倾角减小而变长', () => {
    const angles = [10, 15, 20, 30, 45]
    const runs = angles.map((thetaR) => simulate({ h: 0.30, thetaR, mu: 0 }))
    runs.forEach((r) => {
      near(r.hReach, 0.30, 1e-9)
      near(r.heightRatio, 1, 1e-9)
      near(r.sUp, 0.30 / Math.sin((r.thetaR * Math.PI) / 180), 1e-9)
      expect(r.xStop).toBe(null)
    })
    const s = runs.map((r) => r.sUp)
    for (let i = 1; i < s.length; i += 1) expect(s[i]).toBeLessThan(s[i - 1])
    near(runs[4].sUp, 0.42426, 1e-4) // 45°
    near(runs[3].sUp, 0.6, 1e-9) // 30°
    near(runs[1].sUp, 1.15911, 1e-4) // 15°
    near(runs[0].sUp, 1.72763, 1e-4) // 10°
    const t = runs.map((r) => r.tUp) // 倾角越小，上坡时间越长
    for (let i = 1; i < t.length; i += 1) expect(t[i]).toBeLessThan(t[i - 1])
  })

  it('同一 μ = 0，不同释放高度：h′ = h，v底 = √(2gh)', () => {
    for (const h of H_LEVELS) {
      const r = simulate({ h, thetaR: 30, mu: 0 })
      near(r.hReach, h, 1e-9)
      near(r.vBottom, Math.sqrt(2 * G * h), 1e-9)
      near(r.L1, 2 * h, 1e-9) // 左斜面 30° → L1 = 2h
    }
  })

  it('摩擦 μ > 0：到达高度 h′ = h(1 − μcot30°)/(1 + μcotθ₂) < h；μ 越大到达越低', () => {
    const hs = MU_LEVELS.map((mu) => simulate({ h: 0.30, thetaR: 30, mu }))
    hs.forEach((r) => {
      const cot30 = 1 / Math.tan(Math.PI / 6)
      const cotR = 1 / Math.tan((r.thetaR * Math.PI) / 180)
      near(r.hReach, (0.30 * (1 - r.mu * cot30)) / (1 + r.mu * cotR), 1e-9)
    })
    near(hs[0].hReach, 0.30, 1e-9)
    near(hs[1].hReach, 0.21142, 1e-4) // μ = 0.10
    near(hs[4].hReach, 0.11870, 1e-4) // μ = 0.25
    for (let i = 1; i < hs.length; i += 1) expect(hs[i].hReach).toBeLessThan(hs[i - 1].hReach)
    // 仍是“到达最高点”，不是停下：a上 = g(sinθ + μcosθ)
    near(hs[1].aUp, G * (0.5 + 0.10 * Math.cos(Math.PI / 6)), 1e-9)
  })

  it('放平（θ₂ = 0）且 μ > 0：x = h(1 − μcot30°)/μ，随 μ 减小严格增大，且都在 2.6 m 标尺内', () => {
    const mus = MU_LEVELS.filter((m) => m > 0)
    const runs = mus.map((mu) => simulate({ h: 0.30, thetaR: 0, mu }))
    runs.forEach((r) => {
      const cot30 = 1 / Math.tan(Math.PI / 6)
      near(r.xStop, (0.30 * (1 - r.mu * cot30)) / r.mu, 1e-9)
      near(r.travel, r.xStop, 1e-12)
      expect(r.mode).toBe('flat')
      expect(r.forever).toBe(false)
      expect(r.hReach).toBe(0)
      expect(r.beyond).toBe(false)
      expect(r.xStop).toBeLessThanOrEqual(TRACK_LEN)
      near(r.tUp, r.vBottom / (r.mu * G), 1e-9)
    })
    near(runs[3].xStop, 0.68038, 1e-4) // μ = 0.25
    near(runs[2].xStop, 0.98038, 1e-4) // μ = 0.20
    near(runs[1].xStop, 1.48038, 1e-4) // μ = 0.15
    near(runs[0].xStop, 2.48038, 1e-4) // μ = 0.10
    // mus 升序 → 距离严格递减（即 μ 越小滑得越远）
    for (let i = 1; i < runs.length; i += 1) expect(runs[i].xStop).toBeLessThan(runs[i - 1].xStop)
    // 任意允许的 h：最大滑行（h=0.30, μ=0.10）仍在 2.6 m 标尺内
    for (const h of H_LEVELS) {
      for (const mu of mus) expect(simulate({ h, thetaR: 0, mu }).beyond).toBe(false)
    }
  })

  it('放平且 μ = 0：匀速直线运动，永不停止（travel = Infinity），v 始终等于 v底', () => {
    const r = simulate({ h: 0.30, thetaR: 0, mu: 0 })
    expect(r.forever).toBe(true)
    expect(r.travel).toBe(Infinity)
    expect(r.xStop).toBe(Infinity)
    near(r.vBottom, 2.42487, 1e-4)
    near(r.tFinish, r.tDown + TRACK_LEN / r.vBottom, 1e-9)
    near(r.tFinish, 1.56708, 1e-4)
    const end = stateAt(r, r.tFinish + 5)
    expect(end.phase).toBe('cruise')
    expect(end.x).toBeCloseTo(TRACK_LEN, 9)
    near(end.v, r.vBottom, 1e-9) // 速度不变：不是停下
    expect(end.done).toBe(true)
  })

  it('档位内全部 μ ≤ 0.25 < tan30°：小球都能从斜面滑下（a下 > 0）', () => {
    for (const mu of MU_LEVELS) {
      expect(Math.tan((THETA_L_DEG * Math.PI) / 180)).toBeGreaterThan(mu)
      const r = simulate({ h: 0.30, thetaR: 30, mu })
      expect(r.aDown).toBeGreaterThan(0)
      expect(r.vBottom).toBeGreaterThan(0)
      expect(Number.isFinite(r.tFinish)).toBe(true)
    }
  })

  it('stateAt：0 时刻在释放点（左斜面顶端），tDown 时在底端，tFinish 时在右斜面最高点 v = 0', () => {
    const r = simulate({ h: 0.30, thetaR: 30, mu: 0 })
    const a = stateAt(r, 0)
    near(a.x, -0.30 / Math.tan(Math.PI / 6), 1e-9) // −0.5196 m
    near(a.y, 0.30, 1e-9)
    near(a.v, 0, 1e-9)
    expect(a.phase).toBe('down')

    const b = stateAt(r, r.tDown)
    near(b.x, 0, 1e-9)
    near(b.y, 0, 1e-9)
    near(b.v, r.vBottom, 1e-9)

    const mid = stateAt(r, r.tDown + r.tUp / 2)
    expect(mid.phase).toBe('up')
    expect(mid.y).toBeGreaterThan(0)
    expect(mid.y).toBeLessThan(r.hReach)
    expect(mid.v).toBeGreaterThan(0)

    const c = stateAt(r, r.tFinish)
    expect(c.phase).toBe('top')
    near(c.y, 0.30, 1e-9)
    near(c.x, 0.6 * Math.cos(Math.PI / 6), 1e-9)
    near(c.v, 0, 1e-9)

    const late = stateAt(r, r.tFinish + 3)
    expect(late.phase).toBe('top')
    near(late.y, 0.30, 1e-9)
  })

  it('stateAt（放平 μ>0）：滑行到 xStop 停下，v = 0；此前速度线性减小', () => {
    const r = simulate({ h: 0.30, thetaR: 0, mu: 0.10 })
    const s1 = stateAt(r, r.tDown + r.tUp * 0.5)
    expect(s1.phase).toBe('flat')
    near(s1.v, r.vBottom / 2, 1e-9)
    expect(s1.x).toBeLessThan(r.xStop)
    const s2 = stateAt(r, r.tFinish + 1)
    expect(s2.phase).toBe('stopped')
    near(s2.x, r.xStop, 1e-9)
    near(s2.v, 0, 1e-9)
  })

  it('档位吸附与派生几何长度', () => {
    expect(snapH(0.27)).toBe(0.25)
    expect(snapH(0.10)).toBe(0.15)
    expect(snapH(9)).toBe(0.30)
    expect(snapThetaR(28)).toBe(30)
    expect(snapThetaR(1)).toBe(0)
    expect(snapThetaR(-5)).toBe(0)
    expect(snapThetaR(50)).toBe(45)
    expect(snapMu(0.21)).toBe(0.20)
    expect(snapMu(0.04)).toBe(0)
    expect(snapMu(-1)).toBe(0)
    expect(snapMu(9)).toBe(0.25)
    expect(leftRampLen(0.30)).toBeCloseTo(0.60, 9)
    expect(rightRailLen(0.30, 0)).toBe(TRACK_LEN)
    for (const th of THETA_R_LEVELS.filter((x) => x > 0)) {
      const need = 0.30 / Math.sin((th * Math.PI) / 180)
      expect(rightRailLen(0.30, th)).toBeGreaterThan(need) // 轨道比等高点多出一截
    }
  })

  it('PRESETS 全部落在档位内且与 simulate 一致', () => {
    expect(PRESETS.length).toBeGreaterThanOrEqual(4)
    for (const p of PRESETS) {
      expect(H_LEVELS).toContain(p.h)
      expect(THETA_R_LEVELS).toContain(p.thetaR)
      expect(MU_LEVELS).toContain(p.mu)
      const r = simulate(p)
      expect(r.h).toBe(p.h)
      expect(r.thetaR).toBe(p.thetaR)
      expect(r.mu).toBe(p.mu)
    }
    const by = (id) => simulate(PRESETS.find((p) => p.id === id))
    near(by('ideal30').hReach, 0.30, 1e-9)
    near(by('ideal15').hReach, 0.30, 1e-9)
    expect(by('flatIdeal').forever).toBe(true)
    near(by('flat10').xStop, 2.48038, 1e-4)
    near(by('rough').xStop, 0.98038, 1e-4)
  })
})

describe('牛顿第一定律 · 记录与结论闸门', () => {
  const runOf = (p) => simulate(p)

  it('addRecord：同参数去重，不同参数可记录', () => {
    const a = runOf({ h: 0.30, thetaR: 30, mu: 0 })
    const r1 = addRecord([], a)
    expect(r1.ok).toBe(true)
    expect(r1.records.length).toBe(1)
    expect(r1.records[0].key).toBe(recordKey(a))
    const r2 = addRecord(r1.records, runOf({ h: 0.30, thetaR: 30, mu: 0 }))
    expect(r2.ok).toBe(false)
    expect(r2.records.length).toBe(1)
    const r3 = addRecord(r1.records, runOf({ h: 0.30, thetaR: 15, mu: 0 }))
    expect(r3.ok).toBe(true)
    expect(r3.records.length).toBe(2)
    expect(addRecord([], null).ok).toBe(false)
  })

  it('concludeNewton：空白 / 只有等高组 / 只有推理组 → 均未达标', () => {
    expect(concludeNewton([]).done).toBe(false)
    const eqOnly = [
      addRecord([], runOf({ h: 0.30, thetaR: 30, mu: 0 })).records[0],
      addRecord([], runOf({ h: 0.30, thetaR: 15, mu: 0 })).records[0],
    ]
    const c1 = concludeNewton(eqOnly)
    expect(c1.done).toBe(false)
    expect(c1.eqDone).toBe(true)
    expect(c1.flatDone).toBe(false)

    let recs = []
    for (const mu of [0.20, 0.10, 0]) recs = addRecord(recs, runOf({ h: 0.30, thetaR: 0, mu })).records
    const c2 = concludeNewton(recs)
    expect(c2.done).toBe(false)
    expect(c2.eqDone).toBe(false)
    expect(c2.flatDone).toBe(true)
    expect(c2.mus).toEqual([0.20, 0.10, 0])
    expect(c2.monotonic).toBe(true)
  })

  it('concludeNewton：等高组 2 倾角 + 推理组 3 个 μ（含 0）→ 达标', () => {
    let recs = []
    recs = addRecord(recs, runOf({ h: 0.30, thetaR: 30, mu: 0 })).records
    recs = addRecord(recs, runOf({ h: 0.30, thetaR: 15, mu: 0 })).records
    recs = addRecord(recs, runOf({ h: 0.30, thetaR: 0, mu: 0.20 })).records
    recs = addRecord(recs, runOf({ h: 0.30, thetaR: 0, mu: 0.10 })).records
    recs = addRecord(recs, runOf({ h: 0.30, thetaR: 0, mu: 0 })).records
    const c = concludeNewton(recs)
    expect(c.done).toBe(true)
    expect(c.angles).toEqual([15, 30])
    expect(c.angles.length).toBeGreaterThanOrEqual(MIN_EQ_ANGLES)
    expect(c.mus.length).toBeGreaterThanOrEqual(MIN_FLAT_MUS)
    expect(c.hasZero).toBe(true)
    expect(c.monotonic).toBe(true)
    expect(c.msg).toContain('达标')
  })

  it('concludeNewton：推理组缺 μ = 0 或只有 2 个 μ → 不达标', () => {
    let recs = []
    recs = addRecord(recs, runOf({ h: 0.30, thetaR: 30, mu: 0 })).records
    recs = addRecord(recs, runOf({ h: 0.30, thetaR: 15, mu: 0 })).records
    recs = addRecord(recs, runOf({ h: 0.30, thetaR: 0, mu: 0.20 })).records
    recs = addRecord(recs, runOf({ h: 0.30, thetaR: 0, mu: 0.10 })).records
    let c = concludeNewton(recs)
    expect(c.done).toBe(false)
    expect(c.hasZero).toBe(false)
    expect(c.msg).toContain('μ = 0')
    recs = addRecord(recs, runOf({ h: 0.30, thetaR: 0, mu: 0.15 })).records
    c = concludeNewton(recs)
    expect(c.done).toBe(false)
    expect(c.msg).toContain('μ = 0')
  })

  it('concludeNewton：推理组换释放高度导致距离不单调 → 拦住并提示用同一 h', () => {
    let recs = []
    recs = addRecord(recs, runOf({ h: 0.30, thetaR: 30, mu: 0 })).records
    recs = addRecord(recs, runOf({ h: 0.30, thetaR: 10, mu: 0 })).records
    // μ = 0.25 @ h=0.30 → x = 0.680；μ = 0.20 @ h=0.15 → x = 0.490（μ 小了，x 反而更小：不单调）
    recs = addRecord(recs, runOf({ h: 0.30, thetaR: 0, mu: 0.25 })).records
    recs = addRecord(recs, runOf({ h: 0.15, thetaR: 0, mu: 0.20 })).records
    recs = addRecord(recs, runOf({ h: 0.30, thetaR: 0, mu: 0 })).records
    const g = groupStats(recs)
    expect(g.mus).toEqual([0.25, 0.20, 0])
    expect(g.monotonic).toBe(false)
    const c = concludeNewton(recs)
    expect(c.done).toBe(false)
    expect(c.msg).toContain('同一释放高度')
  })
})