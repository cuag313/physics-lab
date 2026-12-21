import { describe, it, expect } from 'vitest'
import {
  simulateRun, stateAt, pulsesUntil, roundDtMs, velFromDt, pairById,
  addTrial, concludeMomentum, trialKey,
  PAIRS, TYPES, FLAG_W, GLIDER_LEN, X1_START, X2_START, X_GATE1, X_GATE2, X_CONTACT,
  V_GATE1, TOL_PCT, MIN_TRIALS,
} from './momentumModel.js'

describe('momentumModel · 读数与测速口径', () => {
  it('挡光片 d = 1.00 cm，过门 1 读数 20.0 ms → v = 0.500 m/s', () => {
    expect(FLAG_W).toBeCloseTo(0.01, 12)
    const r = simulateRun({ m1G: 300, m2G: 200, type: 'elastic' })
    expect(r.dt1Ms).toBe(20.0)
    expect(r.v1Pre).toBeCloseTo(V_GATE1, 12)
    expect(velFromDt(r.dt1Ms)).toBeCloseTo(0.5, 12)
  })

  it('v = d/Δt 与 Δt 取整自洽（0.1 ms 分辨率）', () => {
    const r = simulateRun({ m1G: 300, m2G: 200, type: 'elastic' })
    expect(r.dtPost2Ms).toBe(roundDtMs(r.v2Post))
    expect(Math.abs(r.v2Post - FLAG_W / (r.dtPost2Ms / 1000))).toBeLessThan(1e-12)
    expect(r.dtPost1Ms).toBe(roundDtMs(Math.abs(r.v1Post)))
    expect(Math.abs(Math.abs(r.v1Post) - FLAG_W / (r.dtPost1Ms / 1000))).toBeLessThan(1e-12)
    // 读数量化误差：默认组合碰后总动量误差主要来自 Δt 的 0.1 ms 取整与阻力
    expect(Math.abs(r.errPct)).toBeLessThan(TOL_PCT)
  })

  it('反弹速度取负：轻滑块 200 g 碰 300 g 后 A 向左过门 1', () => {
    const r = simulateRun({ m1G: 200, m2G: 300, type: 'elastic' })
    expect(r.gatePost1).toBe(1)
    expect(r.v1Post).toBeLessThan(0)
    expect(r.v2Post).toBeGreaterThan(0)
    expect(r.p1After).toBeLessThan(0)
    expect(r.pass).toBe(true)
  })
})

describe('momentumModel · 碰撞前后动量', () => {
  it('默认 300 g 撞静止 200 g（弹性）：p前 = 0.150，p后 ≈ 0.147 kg·m/s，误差 ≤5%', () => {
    const r = simulateRun({ m1G: 300, m2G: 200, type: 'elastic' })
    expect(r.pBefore).toBeCloseTo(0.15, 6)
    expect(r.pAfter).toBeCloseTo(0.1472, 3)
    expect(r.errPct).toBeLessThan(0)
    expect(r.errPct).toBeGreaterThan(-TOL_PCT)
    expect(r.pass).toBe(true)
    expect(r.gatePost1).toBe(2)
    expect(r.gatePost2).toBe(2)
    expect(r.v2Post).toBeGreaterThan(r.v1Post)
    expect(r.v1Post).toBeGreaterThan(0)
    // 弹性碰撞动能近似守恒（只剩阻力损耗）
    expect(r.ekLossPct).toBeLessThan(3)
  })

  it('等质量弹性碰撞：交换速度——A 停住（v₁′ = 0），B 以接近原速前进', () => {
    const r = simulateRun({ m1G: 300, m2G: 300, type: 'elastic' })
    expect(r.gatePost1).toBe(0)
    expect(r.v1Post).toBe(0)
    expect(r.dtPost1Ms).toBeNull()
    expect(r.v1p).toBeCloseTo(0, 12)
    expect(r.v2Post).toBeGreaterThan(0.49)
    expect(r.v2Post).toBeLessThan(0.50)
    expect(r.pass).toBe(true)
    expect(r.ekLossPct).toBeLessThan(3)
  })

  it('完全非弹性 300 g 撞 200 g：粘合共同速度 v = (3/5)v_c，动能大损但动量守恒', () => {
    const r = simulateRun({ m1G: 300, m2G: 200, type: 'inelastic' })
    expect(r.stuck).toBe(true)
    expect(r.v1Post).toBe(r.v2Post)
    expect(r.v1p).toBeCloseTo((3 / 5) * r.vc, 10)
    expect(r.dtPost1Ms).toBeNull()
    expect(r.gatePost1).toBe(2)
    expect(r.ekLossPct).toBeGreaterThan(35)
    expect(r.ekLossPct).toBeLessThan(45)
    expect(Math.abs(r.errPct)).toBeLessThan(TOL_PCT)
    expect(r.pass).toBe(true)
  })

  it('所有 4 组质量 × 2 种碰撞类型：|误差| ≤ 5% 全部合格，非弹性动能损失更大', () => {
    const el = []
    const inel = []
    for (const p of PAIRS) {
      const a = simulateRun({ m1G: p.m1G, m2G: p.m2G, type: 'elastic' })
      const b = simulateRun({ m1G: p.m1G, m2G: p.m2G, type: 'inelastic' })
      expect(a.pass).toBe(true)
      expect(b.pass).toBe(true)
      expect(Math.abs(a.errPct)).toBeLessThan(TOL_PCT)
      expect(Math.abs(b.errPct)).toBeLessThan(TOL_PCT)
      // 碰后总动量与碰前相差很小（阻力冲量使真值略小，Δt 取整可让读数偏大 1% 左右）
      expect(Math.abs(a.pAfter - a.pBefore) / a.pBefore).toBeLessThan(TOL_PCT / 100)
      expect(Math.abs(b.pAfter - b.pBefore) / b.pBefore).toBeLessThan(TOL_PCT / 100)
      el.push(a.ekLossPct)
      inel.push(b.ekLossPct)
      // 质量不等时非弹性动能必损；等质量时损 50% 左右
      expect(b.ekAfter).toBeLessThan(a.ekAfter + 1e-9)
    }
    el.forEach((x) => expect(x).toBeLessThan(3))
    inel.forEach((x) => expect(x).toBeGreaterThan(20))
  })

  it('无阻力极限 fricN = 0：只剩 Δt 取整误差（< 0.5%），非弹性动能损失 = m₂/(m₁+m₂)', () => {
    const a = simulateRun({ m1G: 300, m2G: 200, type: 'elastic', fricN: 0 })
    const b = simulateRun({ m1G: 300, m2G: 200, type: 'inelastic', fricN: 0 })
    expect(Math.abs(a.errPct)).toBeLessThan(0.5)
    expect(Math.abs(b.errPct)).toBeLessThan(0.5)
    // 无阻力时 p前 = p后（按未取整速度检验公式本身）
    expect(a.m1 * a.vc + 0).toBeGreaterThan(0)
    expect(a.m1 * a.v1p + a.m2 * a.v2p).toBeCloseTo(a.m1 * a.vc, 12)
    expect((a.m1 + a.m2) * b.v1p).toBeCloseTo(b.m1 * b.vc, 12)
    expect(b.ekLossPct).toBeCloseTo(40, 0)
  })

  it('非法参数返回 null', () => {
    expect(simulateRun({ m1G: 0, m2G: 200 })).toBeNull()
    expect(simulateRun({ m1G: 300, m2G: -1 })).toBeNull()
    expect(simulateRun({ m1G: 300, m2G: 200, type: 'bogus' })).toBeNull()
    expect(simulateRun({ m1G: 300, m2G: 200, fricN: -1 })).toBeNull()
    expect(pairById('300-200')).toEqual({ id: '300-200', m1G: 300, m2G: 200 })
    expect(TYPES.map((x) => x.id)).toEqual(['elastic', 'inelastic'])
  })
})

describe('momentumModel · 运动学与过门时序', () => {
  it('t = 0 起点：A 在 0.10 m，B 静止在 0.52 m', () => {
    const r = simulateRun({ m1G: 300, m2G: 200, type: 'elastic' })
    const s = stateAt(r, 0)
    expect(s.x1).toBeCloseTo(X1_START, 9)
    expect(s.x2).toBeCloseTo(X2_START, 9)
    expect(s.v2).toBe(0)
  })

  it('碰撞时刻 A 到达接触位置 X_CONTACT = 0.40 m（两滑块端面相碰）', () => {
    const r = simulateRun({ m1G: 300, m2G: 200, type: 'elastic' })
    const s = stateAt(r, r.tCol)
    expect(s.x1).toBeCloseTo(X_CONTACT, 4)
    expect(s.x2).toBeCloseTo(X2_START, 6)
    expect(X_GATE1 - X1_START).toBeGreaterThan(0)
    expect(X_GATE2 - X2_START).toBeGreaterThan(0)
  })

  it('时序：先过门 1（碰前）→ 碰撞 → 碰后（B 先过门 2，A 慢过门 2）', () => {
    const r = simulateRun({ m1G: 300, m2G: 200, type: 'elastic' })
    const gates = r.events.filter((e) => e.kind === 'gate')
    expect(gates.length).toBe(3)
    expect(gates[0]).toMatchObject({ gate: 1, glider: 1, phase: 'pre' })
    expect(gates[1]).toMatchObject({ gate: 2, glider: 2, phase: 'post' })
    expect(gates[2]).toMatchObject({ gate: 2, glider: 1, phase: 'post' })
    expect(gates[1].t).toBeGreaterThan(r.tCol)
    expect(gates[2].t).toBeGreaterThan(gates[1].t)
    // tEnd 在所有挡光事件之后，且结束速度都为 0（被接住）
    const lastGate = Math.max(...gates.map((g) => g.t))
    expect(r.tEnd).toBeGreaterThan(lastGate + 0.3)
    const e = stateAt(r, r.tEnd)
    expect(e.v1).toBe(0)
    expect(e.v2).toBe(0)
  })

  it('全程滑块留在导轨内（0.06 ≤ 中心 ≤ 1.14 m）且不相互穿透', () => {
    for (const p of PAIRS) {
      for (const ty of TYPES) {
        const r = simulateRun({ m1G: p.m1G, m2G: p.m2G, type: ty.id })
        for (let t = 0; t <= r.tEnd + 1e-9; t += 0.005) {
          const s = stateAt(r, t)
          expect(s.x1).toBeGreaterThanOrEqual(0.06 - 1e-6)
          expect(s.x2).toBeLessThanOrEqual(1.14 + 1e-6)
          expect(s.x2 - s.x1).toBeGreaterThanOrEqual(GLIDER_LEN - 2e-3)
        }
      }
    }
  })

  it('非弹性碰后两滑块保持粘合（间距恒为滑块长 0.12 m），速度相同', () => {
    const r = simulateRun({ m1G: 300, m2G: 200, type: 'inelastic' })
    for (const t of [r.tCol, r.tCol + 0.2, r.tCol + 0.6]) {
      const s = stateAt(r, t)
      expect(s.x2 - s.x1).toBeCloseTo(GLIDER_LEN, 6)
      expect(s.v1).toBe(s.v2)
    }
    const before = stateAt(r, r.tCol - 0.01)
    expect(before.v1).toBeGreaterThan(0)
    expect(before.v2).toBe(0)
  })

  it('等质量弹性碰后 A 停在碰撞点不动，B 单独过门 2', () => {
    const r = simulateRun({ m1G: 300, m2G: 300, type: 'elastic' })
    const s = stateAt(r, r.tCol + 0.4)
    expect(s.x1).toBeCloseTo(X_CONTACT, 6)
    expect(s.v1).toBe(0)
    expect(s.x2).toBeGreaterThan(X_GATE2)
    expect(r.events.filter((e) => e.kind === 'gate').length).toBe(2)
  })

  it('pulsesUntil：门 1 先出现碰前脉冲；碰后门 2 依次出现 B、A 两个脉冲', () => {
    const r = simulateRun({ m1G: 300, m2G: 200, type: 'elastic' })
    expect(pulsesUntil(r, r.tGate1 - 0.01)).toEqual({ g1: [], g2: [] })
    const pre = pulsesUntil(r, r.tGate1 + 0.01)
    expect(pre.g1.length).toBe(1)
    expect(pre.g1[0]).toMatchObject({ dtMs: 20.0, phase: 'pre', glider: 1 })
    expect(pre.g2.length).toBe(0)
    const post = pulsesUntil(r, r.tEnd - 0.1)
    expect(post.g2.length).toBe(2)
    expect(post.g2[0].glider).toBe(2)
    expect(post.g2[1].glider).toBe(1)
    expect(post.g2[1].dtMs).toBeGreaterThan(post.g2[0].dtMs)
    // 反弹情形：碰后门 1 再出现一个负速度脉冲
    const rb = simulateRun({ m1G: 200, m2G: 300, type: 'elastic' })
    const pb = pulsesUntil(rb, rb.tEnd - 0.1)
    expect(pb.g1.length).toBe(2)
    expect(pb.g1[1].v).toBeLessThan(0)
    expect(pb.g2.length).toBe(1)
  })

  it('非弹性只过门 2 一次（两滑块一起，B 的挡光片挡光）', () => {
    const r = simulateRun({ m1G: 300, m2G: 200, type: 'inelastic' })
    const gates = r.events.filter((e) => e.kind === 'gate')
    expect(gates.length).toBe(2)
    expect(gates[1]).toMatchObject({ gate: 2, glider: 0, phase: 'post' })
    expect(gates[1].v).toBeCloseTo(r.v1Post, 12)
  })
})

describe('momentumModel · 记录去重与结论闸门', () => {
  const mk = (pairId, type) => {
    const p = pairById(pairId)
    const r = simulateRun({ m1G: p.m1G, m2G: p.m2G, type })
    return { pairId, type, errPct: r.errPct, pass: r.pass, ...r }
  }

  it('同一「质量组合 + 碰撞类型」不重复计数', () => {
    let recs = []
    let r1 = addTrial(recs, mk('300-200', 'elastic'))
    expect(r1.added).toBe(true)
    recs = r1.records
    let r2 = addTrial(recs, mk('300-200', 'elastic'))
    expect(r2.added).toBe(false)
    expect(r2.records.length).toBe(1)
    r2 = addTrial(r2.records, mk('300-200', 'inelastic'))
    expect(r2.added).toBe(true)
    expect(r2.records.length).toBe(2)
    expect(trialKey(recs[0])).toBe('300-200|elastic')
  })

  it('结论闸门：< 3 组合格时不可下结论，≥ 3 组时 done', () => {
    let recs = []
    recs = addTrial(recs, mk('300-200', 'elastic')).records
    expect(concludeMomentum(recs)).toMatchObject({ done: false, passN: 1, need: MIN_TRIALS - 1 })
    recs = addTrial(recs, mk('300-300', 'elastic')).records
    expect(concludeMomentum(recs).done).toBe(false)
    recs = addTrial(recs, mk('300-200', 'inelastic')).records
    const c = concludeMomentum(recs)
    expect(c).toMatchObject({ done: true, passN: 3, failN: 0, need: 0 })
    expect(c.msg).toContain('动量守恒')
  })

  it('超差记录不计入合格数，并给出提示', () => {
    const recs = [{ key: 'x|elastic', pass: false, errPct: 12 }]
    const c = concludeMomentum(recs)
    expect(c).toMatchObject({ done: false, passN: 0, failN: 1 })
    expect(c.msg).toContain('调平')
  })

  it('三组 Tab1 演示记录（300-200 弹性 / 300-300 弹性 / 300-200 非弹性）全部合格', () => {
    let recs = []
    ;[['300-200', 'elastic'], ['300-300', 'elastic'], ['300-200', 'inelastic']].forEach(([pid, ty]) => {
      recs = addTrial(recs, mk(pid, ty)).records
    })
    const c = concludeMomentum(recs)
    expect(c.done).toBe(true)
    recs.forEach((r) => expect(r.pass).toBe(true))
  })
})