import { describe, it, expect } from 'vitest'
import {
  collide, simulate, stateAt, centerOfMass, ballRadius, typeOfE, recordKey,
  addRecord, concludeCollision, clamp,
  TRACK_LEN, X1_START, X2_START, C_PPC, POST_MAX, TOL_PCT, DEFAULT_PARAMS, PRESETS, TYPES, M_STEP, V_STEP, E_STEP,
} from './collisionModel.js'

describe('collisionModel · 等质量弹性对撞（默认 1 kg ↔ 1 kg，+2 / −1 m/s，e = 1）', () => {
  const r = collide(DEFAULT_PARAMS)
  it('速度互换：v₁′ = −1、v₂′ = +2 m/s', () => {
    expect(r.v1p).toBeCloseTo(-1, 12)
    expect(r.v2p).toBeCloseTo(2, 12)
  })
  it('动量守恒：p前 = p后 = 1.00 kg·m/s', () => {
    expect(r.pBefore).toBeCloseTo(1.0, 12)
    expect(r.pAfter).toBeCloseTo(1.0, 12)
    expect(r.pErrPct).toBeLessThan(TOL_PCT)
    expect(r.pOk).toBe(true)
  })
  it('动能守恒：Ek前 = Ek后 = 2.5 J，损失 0%', () => {
    expect(r.ekBefore).toBeCloseTo(2.5, 12)
    expect(r.ekAfter).toBeCloseTo(2.5, 12)
    expect(r.ekLossPct).toBeCloseTo(0, 10)
  })
  it('恢复系数实测 e = (v₂′ − v₁′)/(v₁ − v₂) = 1', () => {
    expect(r.eCheck).toBeCloseTo(1, 12)
    expect(r.type).toBe('elastic')
  })
})

describe('collisionModel · 恢复系数 e 扫描（同 m、同 v，只改 e）', () => {
  const base = { m1: 1, m2: 1, v1: 2, v2: -1 }
  it('e = 0.5（50%）：v₁′ = −0.25、v₂′ = +1.25，动能损失 67.5%', () => {
    const r = collide({ ...base, e: 0.5 })
    expect(r.v1p).toBeCloseTo(-0.25, 12)
    expect(r.v2p).toBeCloseTo(1.25, 12)
    expect(r.ekBefore).toBeCloseTo(2.5, 12)
    expect(r.ekAfter).toBeCloseTo(0.8125, 12)
    expect(r.ekLossPct).toBeCloseTo(67.5, 10)
    expect(r.eCheck).toBeCloseTo(0.5, 12)
    expect(r.type).toBe('partial')
    expect(r.pAfter).toBeCloseTo(1.0, 12)
  })
  it('e = 0（完全非弹性）：粘合共同速度 +0.5 m/s，动能损失 90%', () => {
    const r = collide({ ...base, e: 0 })
    expect(r.v1p).toBeCloseTo(0.5, 12)
    expect(r.v2p).toBeCloseTo(0.5, 12)
    expect(r.stuck).toBe(true)
    expect(r.vCommon).toBeCloseTo(0.5, 12)
    expect(r.ekAfter).toBeCloseTo(0.25, 12)
    expect(r.ekLossPct).toBeCloseTo(90, 10)
    expect(r.type).toBe('inelastic')
    expect(r.pAfter).toBeCloseTo(1.0, 12)
  })
  it('任意 e：动量恒守恒，分离/接近速度比 = e，ΔEk = ½μ(1−e²)(v₁−v₂)²', () => {
    const m1 = 0.5; const m2 = 3.0; const v1 = 1.2; const v2 = -0.4
    for (const e of [0, 0.25, 0.5, 0.75, 1]) {
      const r = collide({ m1, m2, v1, v2, e })
      expect(r.pErrPct).toBeLessThan(1e-9)
      expect(r.eCheck).toBeCloseTo(e, 12)
      const mu = (m1 * m2) / (m1 + m2)
      const loss = 0.5 * mu * (1 - e * e) * (v1 - v2) ** 2
      expect(r.ekBefore - r.ekAfter).toBeCloseTo(loss, 12)
    }
  })
  it('e 越大，碰后动能越大（单调不减）；e 越大接近速度越大', () => {
    const es = [0, 0.2, 0.4, 0.6, 0.8, 1]
    const eks = es.map((e) => collide({ m1: 1, m2: 2, v1: 2.4, v2: -0.6, e }).ekAfter)
    for (let i = 1; i < eks.length; i += 1) expect(eks[i]).toBeGreaterThanOrEqual(eks[i - 1] - 1e-12)
    expect(eks[5]).toBeGreaterThan(eks[0])
  })
  it('e 超界夹到 [0, 1]', () => {
    expect(collide({ m1: 1, m2: 1, v1: 2, v2: 0, e: 1.7 }).eCheck).toBeCloseTo(1, 12)
    expect(collide({ m1: 1, m2: 1, v1: 2, v2: 0, e: -0.3 }).eCheck).toBeCloseTo(0, 12)
    expect(clamp(5, 0, 1)).toBe(1)
  })
})

describe('collisionModel · 质量比（弹性 e = 1，v₁ = +2 m/s、v₂ = 0）', () => {
  it('等质量 1→1：A 停住、B 以 +2 m/s 前进（原速传递）', () => {
    const r = collide({ m1: 1, m2: 1, v1: 2, v2: 0, e: 1 })
    expect(r.v1p).toBeCloseTo(0, 12)
    expect(r.v2p).toBeCloseTo(2, 12)
    expect(r.ekLossPct).toBeCloseTo(0, 10)
  })
  it('重撞轻 3→1：v₁′ = +1.0、v₂′ = +3.0 m/s；p = 6 kg·m/s；Ek = 6 J', () => {
    const r = collide({ m1: 3, m2: 1, v1: 2, v2: 0, e: 1 })
    expect(r.v1p).toBeCloseTo(1.0, 12)
    expect(r.v2p).toBeCloseTo(3.0, 12)
    expect(r.pBefore).toBeCloseTo(6, 12)
    expect(r.pAfter).toBeCloseTo(6, 12)
    expect(r.ekAfter).toBeCloseTo(6, 12)
  })
  it('轻撞重 1→3：A 反弹 v₁′ = −1.0 m/s、B v₂′ = +1.0 m/s；p = 2 kg·m/s', () => {
    const r = collide({ m1: 1, m2: 3, v1: 2, v2: 0, e: 1 })
    expect(r.v1p).toBeCloseTo(-1.0, 12)
    expect(r.v2p).toBeCloseTo(1.0, 12)
    expect(r.pAfter).toBeCloseTo(2, 12)
    expect(r.pBefore).toBeCloseTo(2, 12)
    expect(r.v1p).toBeLessThan(0)
  })
  it('完全非弹性 1→1（一静一动）：粘合共同速度 +1.0 m/s，动能损失 50%', () => {
    const r = collide({ m1: 1, m2: 1, v1: 2, v2: 0, e: 0 })
    expect(r.v1p).toBeCloseTo(1.0, 12)
    expect(r.v2p).toBeCloseTo(1.0, 12)
    expect(r.ekBefore).toBeCloseTo(2.0, 12)
    expect(r.ekAfter).toBeCloseTo(1.0, 12)
    expect(r.ekLossPct).toBeCloseTo(50, 10)
  })
})

describe('collisionModel · 时间线（simulate / stateAt / centerOfMass）', () => {
  it('球半径 r(m) = 0.18 + 0.16∛m：r(1) = 0.34 m，随质量增大', () => {
    expect(ballRadius(1)).toBeCloseTo(0.34, 12)
    expect(ballRadius(3)).toBeCloseTo(0.18 + 0.16 * Math.cbrt(3), 12)
    expect(ballRadius(3)).toBeGreaterThan(ballRadius(1))
    expect(ballRadius(0.5)).toBeLessThan(ballRadius(1))
    expect(C_PPC).toBe(60)
  })

  it('默认弹性：tCol = 1.1067 s、xCol = 4.7133 m；B 先到右端 → tEnd = 3.24 s', () => {
    const run = simulate(DEFAULT_PARAMS)
    expect(run.collided).toBe(true)
    expect(run.r1).toBeCloseTo(0.34, 12)
    expect(run.touch).toBeCloseTo(0.68, 12)
    expect(run.tCol).toBeCloseTo(3.32 / 3, 10)
    expect(run.xCol).toBeCloseTo(2.5 + 2 * (3.32 / 3), 10)
    expect(run.tCol).toBeCloseTo(1.1067, 3)
    expect(run.xCol).toBeCloseTo(4.7133, 3)
    // B: 5.3933 → 9.66 @ 2 m/s = 2.1333 s（< POST_MAX 2.4）
    expect(run.postEnd).toBeCloseTo((10 - 0.34 - (6.5 - (3.32 / 3))) / 2, 10)
    expect(run.postEnd).toBeCloseTo(2.1333, 3)
    expect(run.tEnd).toBeCloseTo(3.24, 2)
    const s0 = stateAt(run, 0)
    expect(s0.x1).toBeCloseTo(X1_START, 12)
    expect(s0.x2).toBeCloseTo(X2_START, 12)
    expect(s0.collided).toBe(false)
    const sMid = stateAt(run, 0.5)
    expect(sMid.x1).toBeCloseTo(3.5, 10)
    expect(sMid.x2).toBeCloseTo(6.0, 10)
    expect(sMid.v1).toBeCloseTo(2, 12)
    const s1 = stateAt(run, run.tCol + 1)
    expect(s1.collided).toBe(true)
    expect(s1.v1).toBeCloseTo(-1, 12)
    expect(s1.v2).toBeCloseTo(2, 12)
    expect(s1.x1).toBeCloseTo(2.5 + 2 * (3.32 / 3) - 1, 10)
    expect(s1.x2).toBeCloseTo(6.5 - (3.32 / 3) + 2, 10)
    const sEnd = stateAt(run, 99)
    expect(sEnd.x2 + run.r2).toBeCloseTo(TRACK_LEN, 9)
    expect(sEnd.x1 - run.r1).toBeGreaterThan(0)
  })

  it('碰撞瞬间两球相切：x₂ − x₁ = r₁ + r₂，且都在轨道内', () => {
    const run = simulate(DEFAULT_PARAMS)
    const at = {
      x1: run.xCol, x2: run.xCol + run.touch,
    }
    expect(at.x2 - at.x1).toBeCloseTo(run.touch, 12)
    expect(at.x1 - run.r1).toBeGreaterThan(0)
    expect(at.x2 + run.r2).toBeLessThan(TRACK_LEN)
  })

  it('全程质心匀速：x_cm(t) = x_cm(0) + v_cm·t（碰撞前后不变）', () => {
    const run = simulate(DEFAULT_PARAMS)
    const vcm = run.pBefore / (run.m1 + run.m2)
    const cm0 = centerOfMass(run, stateAt(run, 0))
    for (const t of [0.3, 0.9, 1.14, 1.6, 2.4, run.tEnd]) {
      expect(centerOfMass(run, stateAt(run, t))).toBeCloseTo(cm0 + vcm * t, 10)
    }
  })

  it('e = 0 等质量一静一动：粘合后同速 1.0 m/s 一起前进（不是停下）', () => {
    const run = simulate({ m1: 1, m2: 1, v1: 2, v2: 0, e: 0 })
    expect(run.stuck).toBe(true)
    expect(run.tCol).toBeCloseTo(3.32 / 2, 10)
    expect(run.postEnd).toBeCloseTo(POST_MAX, 10)
    const a = stateAt(run, run.tCol + 0.5)
    const b = stateAt(run, run.tCol + 2.0)
    expect(a.stuck).toBe(true)
    expect(a.x2 - a.x1).toBeCloseTo(run.touch, 10)
    expect(b.x2 - b.x1).toBeCloseTo(run.touch, 10)
    expect(b.x1 - a.x1).toBeCloseTo(1.5, 10)
    expect(a.v1).toBeCloseTo(1, 12)
    expect(a.v2).toBeCloseTo(1, 12)
    // 不越轨
    expect(b.x2 + run.r2).toBeLessThanOrEqual(TRACK_LEN + 1e-9)
  })

  it('三组质量弹性（3:1 / 1:1 / 1:3，v₂ = 0）碰后都在轨道内、末位置不越界', () => {
    for (const [m1, m2] of [[3, 1], [1, 1], [1, 3]]) {
      const run = simulate({ m1, m2, v1: 2, v2: 0, e: 1 })
      const sEnd = stateAt(run, run.tEnd)
      expect(sEnd.x1 - run.r1).toBeGreaterThanOrEqual(-1e-9)
      expect(sEnd.x2 + run.r2).toBeLessThanOrEqual(TRACK_LEN + 1e-9)
      expect(sEnd.x2 - sEnd.x1).toBeGreaterThanOrEqual(run.touch - 1e-9)
      expect(run.tEnd).toBeLessThanOrEqual(run.tCol + POST_MAX + 1e-9)
    }
  })

  it('不会相遇（v₁ ≤ v₂）：collided = false、tCol = null，运行到先碰壁的球为止', () => {
    const run = simulate({ m1: 1, m2: 1, v1: -1, v2: 2, e: 1 })
    expect(run.collided).toBe(false)
    expect(run.approaching).toBe(false)
    expect(run.tCol).toBeNull()
    // A: (2.5 − 0.34)/1 = 2.16 s；B: (10 − 0.34 − 6.5)/2 = 1.58 s → 取 1.58
    expect(run.tEnd).toBeCloseTo(1.58, 10)
    const sEnd = stateAt(run, 99)
    expect(sEnd.x2 + run.r2).toBeCloseTo(TRACK_LEN, 9)
    expect(sEnd.collided).toBe(false)
  })

  it('两球都静止：不发生碰撞，1.2 s 后结束', () => {
    const run = simulate({ m1: 1, m2: 1, v1: 0, v2: 0, e: 1 })
    expect(run.collided).toBe(false)
    expect(run.tEnd).toBeCloseTo(1.2, 10)
  })
})

describe('collisionModel · 类型 / 记录 / 结论闸门', () => {
  it('typeOfE 分界：1 → 弹性，0.5 → 部分弹性，0 → 完全非弹性', () => {
    expect(typeOfE(1).id).toBe('elastic')
    expect(typeOfE(0.55).id).toBe('partial')
    expect(typeOfE(0).id).toBe('inelastic')
    expect(TYPES).toHaveLength(3)
  })

  it('addRecord：同参数去重；未碰撞拒绝记录', () => {
    const info = collide({ m1: 1, m2: 1, v1: 2, v2: -1, e: 1 })
    const r1 = addRecord([], info)
    expect(r1.ok).toBe(true)
    expect(r1.records).toHaveLength(1)
    expect(r1.records[0].key).toBe(recordKey(info))
    const r2 = addRecord(r1.records, info)
    expect(r2.ok).toBe(false)
    expect(r2.records).toHaveLength(1)
    expect(r2.reason).toContain('已经记录过')
    const bad = addRecord([], collide({ m1: 1, m2: 1, v1: -1, v2: 2, e: 1 }))
    expect(bad.ok).toBe(false)
    expect(bad.reason).toContain('没有发生碰撞')
  })

  it('concludeCollision：缺类别不给结论，三类齐全才 done', () => {
    const mk = (o) => collide(o)
    const rec = (o, rs) => addRecord(rs, mk(o)).records
    let rs = []
    rs = rec({ m1: 1, m2: 1, v1: 2, v2: -1, e: 1 }, rs)
    let c = concludeCollision(rs)
    expect(c.done).toBe(false)
    expect(c.have.elastic).toBe(1)
    expect(c.missing).toEqual(['非弹性碰撞', '完全非弹性'])
    rs = rec({ m1: 1, m2: 1, v1: 2, v2: -1, e: 0.5 }, rs)
    c = concludeCollision(rs)
    expect(c.done).toBe(false)
    expect(c.missing).toEqual(['完全非弹性'])
    rs = rec({ m1: 1, m2: 1, v1: 2, v2: 0, e: 0 }, rs)
    c = concludeCollision(rs)
    expect(c.done).toBe(true)
    expect(c.passN).toBe(3)
    expect(c.msg).toContain('动量总是守恒')
  })

  it('PRESETS / 默认参数与步进自洽（在范围内且按步进对齐）', () => {
    expect(DEFAULT_PARAMS).toEqual({ m1: 1.0, m2: 1.0, v1: 2.0, v2: -1.0, e: 1.0 })
    expect(PRESETS).toHaveLength(4)
    const aligned = (x, step) => Math.abs(x / step - Math.round(x / step)) < 1e-9
    const all = [DEFAULT_PARAMS, ...PRESETS]
    all.forEach((p) => {
      expect(aligned(p.m1, M_STEP)).toBe(true)
      expect(aligned(p.m2, M_STEP)).toBe(true)
      expect(aligned(p.v1, V_STEP)).toBe(true)
      expect(aligned(p.v2, V_STEP)).toBe(true)
      expect(aligned(p.e, E_STEP)).toBe(true)
      expect(p.e).toBeGreaterThanOrEqual(0)
      expect(p.e).toBeLessThanOrEqual(1)
    })
    expect(PRESETS.map((p) => p.id)).toEqual(['equal-elastic', 'heavy-light', 'light-heavy', 'perfect-inelastic'])
  })
})