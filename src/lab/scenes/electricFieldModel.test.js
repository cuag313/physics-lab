import { describe, it, expect } from 'vitest'
import {
  K_CM, Q_POINT, R_SCAN, DIPOLE_D, PLATE_U, PLATE_D,
  pointE, fieldAt, traceLine, seedLines, plateE, dipoleMidE, sameMidE,
  lineCount, fmtE, forceOn, chargeRcm,
} from './electricFieldModel.js'

describe('electricFieldModel · 点电荷场强', () => {
  it('E = kQ/r²：Q = 20 nC、r = 10 cm ⇒ 1.8×10⁴ V/m', () => {
    expect(pointE(20, 10)).toBeCloseTo(18000, 6)
    expect(K_CM).toBe(9e4)
    expect(Q_POINT).toBe(20)
  })

  it('r 扫描四档：5 / 10 / 20 / 40 cm ⇒ 7.2×10⁴ / 1.8×10⁴ / 4500 / 1125 V/m', () => {
    const got = R_SCAN.map((r) => pointE(20, r))
    expect(got.map((v) => Math.round(v))).toEqual([72000, 18000, 4500, 1125])
  })

  it('E·r² 恒为 kQ = 180 V·m（平方反比的直接证据）', () => {
    for (const r of R_SCAN) expect(pointE(20, r) * (r / 100) ** 2).toBeCloseTo(180, 6)
  })

  it('r 减半 ⇒ E 变 4 倍', () => {
    expect(pointE(20, 10) / pointE(20, 20)).toBeCloseTo(4, 6)
  })
})

describe('electricFieldModel · 矢量叠加', () => {
  it('单电荷处 fieldAt 与 pointE 同值', () => {
    const f = fieldAt([{ id: 'a', x: 0, y: 0, Q: 20 }], 10, 0)
    expect(f.E).toBeCloseTo(pointE(20, 10), 6)
    expect(f.ex).toBeGreaterThan(0)
    expect(f.ey).toBeCloseTo(0, 9)
  })

  it('等量异号（±20 nC，间距 20 cm）中点 E = 3.6×10⁴ V/m，方向由 + 指向 −', () => {
    const ch = [
      { id: 'p', x: -10, y: 0, Q: 20 },
      { id: 'n', x: 10, y: 0, Q: -20 },
    ]
    const f = fieldAt(ch, 0, 0)
    expect(f.E).toBeCloseTo(36000, 4)
    expect(f.ex).toBeGreaterThan(0)
    expect(dipoleMidE()).toBeCloseTo(36000, 4)
  })

  it('等量同号中点两矢量抵消 ⇒ E = 0', () => {
    const ch = [
      { id: 'a', x: -10, y: 0, Q: 20 },
      { id: 'b', x: 10, y: 0, Q: 20 },
    ]
    expect(fieldAt(ch, 0, 0).E).toBeLessThan(1e-6)
    expect(sameMidE()).toBe(0)
  })

  it('异号电荷之间的力是吸引力：场线方向 +10 cm 处指向负电荷', () => {
    const ch = [
      { id: 'p', x: -10, y: 0, Q: 20 },
      { id: 'n', x: 10, y: 0, Q: -20 },
    ]
    expect(fieldAt(ch, 5, 0).ex).toBeGreaterThan(0)
    expect(fieldAt(ch, -5, 0).ex).toBeGreaterThan(0)
    expect(DIPOLE_D).toBe(20)
  })
})

describe('electricFieldModel · 电场线追踪', () => {
  const box = { x0: -20, y0: -13, x1: 20, y1: 13 }

  it('从正电荷出发的场线向外，终点落在画框外（不闭合）', () => {
    const ch = [{ id: 'q', x: 0, y: 0, Q: 20, r: chargeRcm(20) }]
    const tr = traceLine(ch, 0, chargeRcm(20) + 0.4, 1, box)
    const last = tr.pts[tr.pts.length - 1]
    expect(tr.endAt).toBeNull()
    expect(Math.hypot(last[0], last[1])).toBeGreaterThan(12)
  })

  it('异号两电荷：从正电荷出发的线终止于负电荷', () => {
    const ch = [
      { id: 'p', x: -5, y: 0, Q: 20, r: chargeRcm(20) },
      { id: 'n', x: 5, y: 0, Q: -20, r: chargeRcm(20) },
    ]
    const tr = traceLine(ch, -5 + chargeRcm(20) + 0.36, 0, 1, box)
    expect(tr.endAt).toBe('n')
  })

  it('seedLines 条数符合 lineCount：Q = 20 nC ⇒ 8 条', () => {
    const ch = [{ id: 'q', x: 0, y: 0, Q: 20, r: chargeRcm(20) }]
    expect(lineCount(20)).toBe(8)
    expect(seedLines(ch, box)).toHaveLength(8)
  })

  it('负电荷场源：从负电荷反向追踪，场线指向电荷（dir = −1）', () => {
    const ch = [{ id: 'n', x: 0, y: 0, Q: -20, r: chargeRcm(20) }]
    const lines = seedLines(ch, box)
    expect(lines.length).toBe(8)
    expect(lines[0].dir).toBe(-1)
  })
})

describe('electricFieldModel · 平行板匀强场', () => {
  it('U = 300 V、d = 3 cm ⇒ E = 1.0×10⁴ V/m；E·d = U 恒定', () => {
    expect(plateE(300, 3)).toBeCloseTo(10000, 6)
    expect(PLATE_U).toBe(300)
    expect(PLATE_D[0]).toBe(3)
  })

  it('四档板距 3 / 2 / 1.5 / 6 cm ⇒ 1.0×10⁴ / 1.5×10⁴ / 2.0×10⁴ / 5000 V/m', () => {
    const got = PLATE_D.map((d) => plateE(300, d))
    expect(got.map((v) => Math.round(v))).toEqual([10000, 15000, 20000, 5000])
    for (const d of PLATE_D) expect(plateE(300, d) * (d / 100)).toBeCloseTo(300, 6)
  })
})

describe('electricFieldModel · 派生量', () => {
  it('F = qE：q = 2 nC、E = 1.8×10⁴ V/m ⇒ 36 μN', () => {
    expect(forceOn(2, 18000)).toBeCloseTo(36, 6)
    expect(forceOn(-2, 18000)).toBeCloseTo(36, 6)
  })

  it('E 与试探电荷无关：q 翻倍 F 翻倍、E 不变', () => {
    const E = pointE(20, 10)
    expect(forceOn(4, E) / forceOn(2, E)).toBeCloseTo(2, 6)
    expect(E).toBeCloseTo(pointE(20, 10), 9)
  })

  it('电荷圆半径随电量缓慢变大', () => {
    expect(chargeRcm(20)).toBeLessThan(chargeRcm(50))
    expect(chargeRcm(20)).toBeGreaterThan(0.4)
  })

  it('fmtE 用科学计数写 1e4 以上', () => {
    expect(fmtE(18000)).toBe('1.80×10⁴')
    expect(fmtE(4500)).toBe('4500')
    expect(fmtE(1125)).toBe('1125')
    expect(fmtE(0)).toBe('0')
  })
})