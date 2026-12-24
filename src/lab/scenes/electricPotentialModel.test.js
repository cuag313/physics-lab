import { describe, it, expect } from 'vitest'
import {
  K_CM, Q_POINT, R_SCAN, PLATE_U, PLATE_D,
  pointE, plateE, fieldAt,
  pointV, potAt, workAB, energyOf, equipR, equipRadii,
  fmtV, fmtW, paperV, equipCircle, galvoFrac, isNull, PAPER, REF_V, STEP_V,
} from './electricPotentialModel.js'

describe('electricPotentialModel · 点电荷电势 φ = kQ/r', () => {
  it('Q = 20 nC、r = 10 cm ⇒ φ = 1800 V（与场强课同源：K_CM = 9.0×10⁴）', () => {
    expect(pointV(Q_POINT, 10)).toBeCloseTo(1800, 6)
    expect(K_CM).toBe(9e4)
  })

  it('r 扫描四档：5 / 10 / 20 / 40 cm ⇒ 3600 / 1800 / 900 / 450 V', () => {
    expect(R_SCAN.map((r) => pointV(Q_POINT, r))).toEqual([3600, 1800, 900, 450])
  })

  it('φ·r 恒为 kQ = 180 V·m（和场强课 E·r² = 180 V·m 同源）', () => {
    for (const r of R_SCAN) expect(pointV(Q_POINT, r) * (r / 100)).toBeCloseTo(180, 6)
  })

  it('负电荷周围电势为负，且随 r 增大而趋近 0', () => {
    expect(pointV(-20, 10)).toBeCloseTo(-1800, 6)
    expect(Math.abs(pointV(-20, 40))).toBeLessThan(Math.abs(pointV(-20, 10)))
  })

  it('电势是标量：两点电荷直接代数相加，与方向无关', () => {
    const ch = [
      { id: 'p', x: -10, y: 0, Q: 20 },
      { id: 'n', x: 10, y: 0, Q: -20 },
    ]
    expect(potAt(ch, 0, 0)).toBeCloseTo(0, 6)
    expect(potAt(ch, -10 + 10, 0)).toBeCloseTo(0, 6)
    expect(potAt([{ x: 0, y: 0, Q: 20 }], 10, 0)).toBeCloseTo(1800, 6)
  })

  it('等量同号中点：φ = 3600 V 而 E = 0；等量异号中点：φ = 0 而 E = 3.6×10⁴ V/m', () => {
    const same = [
      { id: 'a', x: -10, y: 0, Q: 20 },
      { id: 'b', x: 10, y: 0, Q: 20 },
    ]
    expect(potAt(same, 0, 0)).toBeCloseTo(3600, 6)
    expect(fieldAt(same, 0, 0).E).toBeCloseTo(0, 9)

    const dip = [
      { id: 'p', x: -10, y: 0, Q: 20 },
      { id: 'n', x: 10, y: 0, Q: -20 },
    ]
    expect(Math.abs(potAt(dip, 0, 0))).toBeLessThan(1e-9)
    expect(fieldAt(dip, 0, 0).E).toBeCloseTo(36000, 4)
  })
})

describe('electricPotentialModel · 等势面半径', () => {
  it('φ = 1800 / 900 / 450 V ⇒ r = 10 / 20 / 40 cm', () => {
    expect(equipR(20, 1800)).toBeCloseTo(10, 9)
    expect(equipR(20, 900)).toBeCloseTo(20, 9)
    expect(equipR(20, 450)).toBeCloseTo(40, 9)
  })

  it('等差等势面（Δφ = 900 V）越往外越疏：5 → 10 → 20 → 40 cm', () => {
    const rs = equipRadii(20, [3600, 1800, 900, 450])
    expect(rs.map((r) => +r.toFixed(6))).toEqual([5, 10, 20, 40])
    expect(rs[1] - rs[0]).toBeLessThan(rs[3] - rs[2])
  })

  it('φ = 0 没有有限半径（参考点在无穷远）', () => {
    expect(equipR(20, 0)).toBe(Infinity)
  })
})

describe('electricPotentialModel · 电势差与功', () => {
  it('W_AB = q(φA − φB)：q = 2 nC、1800 → 450 V ⇒ 2.70 μJ', () => {
    const w = workAB(2, 1800, 450)
    expect(w).toBeCloseTo(2.7e-6, 12)
    expect(fmtW(w)).toBe('2.70 μJ')
  })

  it('负电荷同一条路径 ⇒ 功反号（−2.70 μJ）', () => {
    expect(fmtW(workAB(-2, 1800, 450))).toBe('−2.70 μJ')
  })

  it('沿等势面移动 ⇒ 做功为 0', () => {
    expect(workAB(2, 1800, 1800)).toBeCloseTo(0, 12)
  })

  it('U_AB 与路径无关：只看端点电势；Ep = qφ 的减少量等于电场力做的功', () => {
    const vA = 1800
    const vB = 450
    const epA = energyOf(2, vA)
    const epB = energyOf(2, vB)
    expect(epA - epB).toBeCloseTo(workAB(2, vA, vB), 12)
    expect(epA).toBeCloseTo(3.6e-6, 12)
    expect(epB).toBeCloseTo(0.9e-6, 12)
  })
})

describe('electricPotentialModel · 匀强场 U = E·d', () => {
  it('U = 300 V、d = 3 cm ⇒ E = 1.0×10⁴ V/m', () => {
    expect(plateE(PLATE_U, 3)).toBeCloseTo(1e4, 6)
  })

  it('四档板距：3 / 2 / 1.5 / 6 cm ⇒ 1.0 / 1.5 / 2.0 / 0.5 ×10⁴ V/m', () => {
    expect(PLATE_D.map((d) => Math.round(plateE(PLATE_U, d)))).toEqual([10000, 15000, 20000, 5000])
  })

  it('E·d 恒等于 U = 300 V（d 用 m）', () => {
    for (const d of PLATE_D) expect(plateE(PLATE_U, d) * (d / 100)).toBeCloseTo(300, 6)
  })

  it('匀强场里沿场线方向 Δφ = E·Δd：走 1 cm 掉 100 V', () => {
    const E = plateE(PLATE_U, 3)
    expect(E * 0.01).toBeCloseTo(100, 6)
    expect(pointE(20, 10)).toBeCloseTo(18000, 6)   // 同一份常量仍给场强课的读数
  })
})

describe('electricPotentialModel · 导电纸（Tab2 二维电流场）', () => {
  it('中垂线 φ = 0，两电极处趋于 ∓3 V', () => {
    expect(paperV(0, 0)).toBeCloseTo(0, 9)
    expect(paperV(0, 4)).toBeCloseTo(0, 9)
    expect(paperV(-PAPER.a + 0.02, 0)).toBeGreaterThan(2.9)
    expect(paperV(PAPER.a - 0.02, 0)).toBeLessThan(-2.9)
  })

  it('左右反对称：φ(−x, y) = −φ(x, y)', () => {
    for (const [x, y] of [[2, 1], [3.5, -2], [1, 4]]) {
      expect(paperV(-x, y)).toBeCloseTo(-paperV(x, y), 9)
    }
  })

  it('基准三档 +2 / 0 / −2 V 都落在纸面内，且 |φ| < 3 V', () => {
    for (const v of REF_V) expect(Math.abs(v)).toBeLessThan(3)
    expect(STEP_V).toBe(2)
  })

  it('等势线是圆：φ = 2 V 的圆过 x 轴上 paperV = 2 的点', () => {
    let hit = 0
    for (let x = -4.9; x < -0.1; x += 0.001) {
      if (paperV(x, 0) <= 2) { hit = x; break }
    }
    expect(paperV(hit, 0)).toBeCloseTo(2, 2)
    const c = equipCircle(2)
    expect(c).not.toBeNull()
    expect(Math.abs(c.cx)).toBeGreaterThan(PAPER.a)
    expect(Math.abs(Math.abs(hit - c.cx) - c.r)).toBeLessThan(0.01)
  })

  it('φ = 0 的等势线退化成中垂线（返回 null）', () => {
    expect(equipCircle(0)).toBeNull()
  })
})

describe('electricPotentialModel · 电流计与文本', () => {
  it('指针偏转：Δφ = 0 ⇒ 0；Δφ = ±2 V ⇒ 满偏；超出被夹住', () => {
    expect(galvoFrac(0)).toBe(0)
    expect(galvoFrac(2)).toBe(1)
    expect(galvoFrac(-2)).toBe(-1)
    expect(galvoFrac(5)).toBe(1)
  })

  it('指零判据：|Δφ| ≤ 0.08 V', () => {
    expect(isNull(0.05)).toBe(true)
    expect(isNull(-0.08)).toBe(true)
    expect(isNull(0.2)).toBe(false)
  })

  it('电压文本：整数给整数、负号用 −；功文本两位小数', () => {
    expect(fmtV(1800)).toBe('1800')
    expect(fmtV(450)).toBe('450')
    expect(fmtV(-1350)).toBe('−1350')
    expect(fmtW(2.7e-6)).toBe('2.70 μJ')
    expect(fmtW(0)).toBe('0.00 μJ')
  })
})