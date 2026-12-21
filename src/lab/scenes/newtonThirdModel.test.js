import { describe, it, expect } from 'vitest'
import {
  DYN_DIV, PULL_MIN, PULL_MAX, CART_BODY, BUMPER_L, CART_L, T_CONTACT, CART_M_DEFAULT, V_DEFAULT,
  MAG_GAP_MIN, MAG_REPEL_MAX, MAG_D0_DEFAULT, MAG_K,
  roundDiv, simulateSpring, stateAtSpring, simulateCarts, stateAtCarts,
  simulateMagnets, stateAtMagnets, addThirdRecord, thirdStats, concludeThird, thirdRecordKey,
} from './newtonThirdModel.js'

const near = (a, b, eps = 1e-6) => expect(Math.abs(a - b)).toBeLessThan(eps)

describe('roundDiv — 弹簧测力计 0.2 N 分度读数', () => {
  it('分度值为 0.2 N，读数落在 0.2 的整数倍上', () => {
    expect(DYN_DIV).toBe(0.2)
    for (const f of [0, 0.4, 0.8, 1.6, 2.4, 3.2, 4.0]) expect(roundDiv(f)).toBeCloseTo(f, 9)
    expect(roundDiv(1.63)).toBe(1.6)
    expect(roundDiv(1.58)).toBe(1.6)
    expect(roundDiv(3.31)).toBe(3.4)
    for (let f = 0; f <= 4.2; f += 0.07) {
      const r = roundDiv(f)
      expect(Math.abs(r / DYN_DIV - Math.round(r / DYN_DIV))).toBeLessThan(1e-9)
    }
  })
})

describe('方案① 弹簧测力计对拉', () => {
  it('两表示数恒相等（等大），拉力限制在量程对应的安全区间', () => {
    for (const F of [0.4, 0.8, 1.2, 1.6, 2.4, 3.2, 4.0]) {
      const r = simulateSpring({ F })
      expect(r.fA).toBe(r.fB)
      expect(r.fA).toBeCloseTo(F, 9)
    }
    expect(simulateSpring({ F: 9.9 }).F).toBe(PULL_MAX)
    expect(simulateSpring({ F: 0.05 }).F).toBe(PULL_MIN)
  })

  it('A 端固定（只拉 B）时两表示数仍然相等，不变成一端为 0', () => {
    const a = simulateSpring({ F: 2.4, fixedA: false })
    const b = simulateSpring({ F: 2.4, fixedA: true })
    expect(b.fixedA).toBe(true)
    expect(b.fA).toBe(2.4)
    expect(b.fB).toBe(2.4)
    expect(b.fA).toBe(a.fA)
  })

  it('加载过程 0 → F 单调平滑，读数同步；结束时等于设定拉力', () => {
    const r = simulateSpring({ F: 3.2 })
    let prev = -1
    for (let t = 0; t <= r.tFinish + 1e-9; t += 0.05) {
      const s = stateAtSpring(r, t)
      expect(s.fA).toBe(s.fB)
      expect(s.F + 1e-9).toBeGreaterThanOrEqual(prev)
      prev = s.F
    }
    const end = stateAtSpring(r, r.tFinish)
    expect(end.phase).toBe('done')
    near(end.F, 3.2)
    expect(end.fA).toBe(3.2)
    expect(stateAtSpring(r, 0).F).toBe(0)
  })
})

describe('方案② 小车碰撞（缓冲弹簧片，半正弦撞击力）', () => {
  it('等质量弹性碰撞：速度交换，动量与动能都守恒', () => {
    const r = simulateCarts({ mA: 0.2, mB: 0.2, v0: 0.6 })
    near(r.vA1, 0)
    near(r.vB1, 0.6)
    near(r.p1, r.p0)
    near(0.5 * r.mA * r.vA1 ** 2 + 0.5 * r.mB * r.vB1 ** 2, 0.5 * r.mA * r.v0 ** 2)
  })

  it('m_B = 2 m_A：碰后 A 反弹、B 以 2v/3 前进；冲量等大反向', () => {
    const r = simulateCarts({ mA: 0.2, mB: 0.4, v0: 0.6 })
    near(r.vA1, -0.2)
    near(r.vB1, 0.4)
    near(r.dpA + r.dpB, 0)
    near(r.p1, r.p0)
  })

  it('峰值力 F_peak = πJ/(2Δt)，接触力为半正弦、始末为零', () => {
    const r = simulateCarts({ mA: CART_M_DEFAULT, mB: CART_M_DEFAULT, v0: V_DEFAULT })
    near(r.Fpeak, (Math.PI * r.J) / (2 * T_CONTACT))
    const s0 = stateAtCarts(r, r.tCol)
    const sm = stateAtCarts(r, r.tCol + T_CONTACT / 2)
    const se = stateAtCarts(r, r.tCol + T_CONTACT)
    expect(s0.F).toBeLessThan(1e-9)
    expect(se.F).toBeLessThan(1e-9)
    near(sm.F, r.Fpeak)
    // 任意时刻 A、B 所受撞击力等大反向
    for (let k = 1; k < 8; k++) {
      const s = stateAtCarts(r, r.tCol + (T_CONTACT * k) / 8)
      near(s.fA + s.fB, 0)
      expect(s.fA).toBeLessThanOrEqual(0)
      expect(s.fB).toBeGreaterThanOrEqual(0)
    }
  })

  it('碰前匀速、碰后匀速；接触时缓冲弹簧片被压缩但不压穿（车体不重叠）', () => {
    const r = simulateCarts({ mA: 0.2, mB: 0.4, v0: 0.8 })
    expect(stateAtCarts(r, 0).phase).toBe('before')
    expect(stateAtCarts(r, 0.2).vA).toBeCloseTo(0.8, 9)
    expect(stateAtCarts(r, 0.2).F).toBe(0)
    const atCol = stateAtCarts(r, r.tCol - 1e-9)
    near(atCol.xB - atCol.xA, CART_L, 1e-6)
    const atEnd = stateAtCarts(r, r.tCol + T_CONTACT)
    near(atEnd.vA, r.vA1, 1e-6)
    near(atEnd.vB, r.vB1, 1e-6)
    near(atEnd.xB - atEnd.xA, CART_L, 1e-6) // 弹簧片恢复原长
    let minBumper = Infinity
    for (let t = r.tCol - 0.05; t <= r.tFinish; t += 0.005) {
      const s = stateAtCarts(r, t)
      const bumper = s.xB - s.xA - CART_BODY // 车体前端间距（接触时等于弹簧片长度）
      expect(bumper).toBeGreaterThan(0) // 车体不重叠
      if (t >= r.tCol && t <= r.tCol + T_CONTACT) expect(bumper).toBeLessThanOrEqual(BUMPER_L + 1e-6)
      else expect(bumper).toBeGreaterThanOrEqual(BUMPER_L - 1e-6)
      minBumper = Math.min(minBumper, bumper)
      expect(s.xA - CART_BODY / 2).toBeGreaterThan(0)
      expect(s.xB + CART_L / 2).toBeLessThan(1.2)
    }
    expect(minBumper).toBeLessThan(BUMPER_L * 0.6) // 确实发生了明显压缩
    const sAfter = stateAtCarts(r, r.tFinish - 0.1)
    near(sAfter.vA, r.vA1)
    near(sAfter.vB, r.vB1)
  })

  it('接触时间很短：t_contact < 0.1 s，且整个过程 ≤ 1.2 s', () => {
    const r = simulateCarts({ mA: 0.2, mB: 0.2, v0: 0.8 })
    expect(r.tCol + T_CONTACT).toBeLessThan(0.6)
    expect(r.tFinish).toBeLessThanOrEqual(1.2)
  })
})

describe('方案③ 磁铁互吸 / 互斥（非接触）', () => {
  it('异名磁极相吸：间距单调减小到接触，磁力单调增大，峰值 k/d_min²', () => {
    const r = simulateMagnets({ mA: 0.2, mB: 0.2, d0: MAG_D0_DEFAULT, polarity: 'attract' })
    near(r.d[0], 0.12)
    near(r.d[r.d.length - 1], MAG_GAP_MIN)
    for (let i = 1; i < r.d.length; i++) expect(r.d[i]).toBeLessThanOrEqual(r.d[i - 1] + 1e-12)
    near(r.Fpeak, MAG_K / (MAG_GAP_MIN * MAG_GAP_MIN))
    near(r.F0, MAG_K / (MAG_D0_DEFAULT * MAG_D0_DEFAULT))
    expect(r.tFinish).toBeGreaterThan(0.2)
    expect(r.tFinish).toBeLessThan(1.5)
  })

  it('等质量相吸：位移相等、同时到达；任意时刻两车受力等大反向', () => {
    const r = simulateMagnets({ mA: 0.2, mB: 0.2, d0: 0.12, polarity: 'attract' })
    near(r.sA, r.sB)
    const mid = stateAtMagnets(r, r.tFinish * 0.5)
    expect(mid.fA).toBeGreaterThan(0)
    near(mid.fA + mid.fB, 0)
    near(mid.xA + mid.xB, 2 * 0.58, 1e-9)
    expect(stateAtMagnets(r, r.tFinish).phase).toBe('contact')
  })

  it('m_B = 2 m_A 相吸：轻车位移是重车的 2 倍，质心不动（m_A·s_A = m_B·s_B）', () => {
    const r = simulateMagnets({ mA: 0.2, mB: 0.4, d0: 0.12, polarity: 'attract' })
    near(r.sA, 2 * r.sB, 1e-4)
    near(r.sA * r.mA, r.sB * r.mB, 1e-4)
    near(r.sA + r.sB, 0.12 - MAG_GAP_MIN, 1e-4)
    // 轻车速度始终是重车 2 倍（方向相反）
    const mid = stateAtMagnets(r, r.tFinish * 0.5)
    near(mid.vA, -2 * mid.vB, 1e-3)
  })

  it('同名磁极相斥：间距增大到设定上限，两车反向分开，A 受力向左', () => {
    const r = simulateMagnets({ mA: 0.2, mB: 0.4, polarity: 'repel' })
    near(r.d0, 0.04)
    near(r.d[r.d.length - 1], MAG_REPEL_MAX)
    const mid = stateAtMagnets(r, r.tFinish * 0.5)
    expect(mid.fA).toBeLessThan(0)
    expect(mid.fB).toBeGreaterThan(0)
    near(mid.fA + mid.fB, 0)
    near(r.sA, 2 * r.sB, 1e-4)
    near(r.xA[r.xA.length - 1] + r.xB[r.xB.length - 1], 2 * 0.58, 1e-9)
    expect(r.xA[r.xA.length - 1] - CART_L / 2).toBeGreaterThan(0)
    expect(r.xB[r.xB.length - 1] + CART_L / 2).toBeLessThan(1.2)
  })
})

describe('记录表与结论闸门', () => {
  const sp = simulateSpring({ F: 1.6 })
  const ca = simulateCarts({ mA: 0.2, mB: 0.2, v0: 0.6 })
  const at = simulateMagnets({ mA: 0.2, mB: 0.4, d0: 0.12, polarity: 'attract' })
  const rp = simulateMagnets({ mA: 0.2, mB: 0.2, polarity: 'repel' })

  it('三种方案都记录后闸门才通过；缺方案时提示缺哪一项', () => {
    let recs = []
    let res = addThirdRecord(recs, sp); expect(res.ok).toBe(true); recs = res.records
    expect(concludeThird(recs).done).toBe(false)
    expect(concludeThird(recs).msg).toContain('小车碰撞')
    res = addThirdRecord(recs, ca); expect(res.ok).toBe(true); recs = res.records
    expect(concludeThird(recs).done).toBe(false)
    expect(concludeThird(recs).msg).toContain('磁铁')
    res = addThirdRecord(recs, at); expect(res.ok).toBe(true); recs = res.records
    const c = concludeThird(recs)
    expect(c.done).toBe(true)
    expect(c.spring).toBe(1)
    expect(c.carts).toBe(1)
    expect(c.magnet).toBe(1)
    expect(c.equalOk).toBe(true)
    expect(c.msg).toContain('达标')
  })

  it('同一组参数不重复记录；不同参数可追加', () => {
    let r1 = addThirdRecord([], sp)
    const dup = addThirdRecord(r1.records, sp)
    expect(dup.ok).toBe(false)
    expect(dup.reason).toContain('已经记录')
    const r2 = addThirdRecord(r1.records, simulateSpring({ F: 2.4 }))
    expect(r2.ok).toBe(true)
    expect(thirdStats(r2.records).spring).toBe(2)
    expect(r2.records[1].key).toBe('spring|2.4|0')
    expect(thirdRecordKey(simulateSpring({ F: 2.4, fixedA: true }))).toBe('spring|2.4|1')
  })

  it('排斥与吸引的记录都判定为等大反向（equalOk）', () => {
    let recs = []
    recs = addThirdRecord(recs, at).records
    recs = addThirdRecord(recs, rp).records
    expect(recs.length).toBe(2)
    expect(recs.every((r) => r.equalOk)).toBe(true)
    expect(thirdStats(recs).magnet).toBe(2)
    const ca2 = addThirdRecord(recs, ca).records
    const sp2 = addThirdRecord(ca2, sp).records
    expect(concludeThird(sp2).done).toBe(true)
  })
})