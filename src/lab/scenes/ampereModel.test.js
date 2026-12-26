import { describe, it, expect } from 'vitest'
import {
  CFG, WIRES, MODES, forceOf, massG, readAt, fitLine, pointsOf, ALPHA_TABLE, wireOf,
} from './ampereModel.js'

describe('ampereModel · 探究安培力影响因素', () => {
  it('口径：B = 1.0 T、g = 9.8、自重 12.34 g、I 0.2–1.2 A', () => {
    expect(CFG.B).toBe(1.0)
    expect(CFG.G).toBe(9.8)
    expect(CFG.BASE_MASS).toBe(12.34)
    expect(CFG.I_MIN).toBe(0.2)
    expect(CFG.I_MAX).toBe(1.2)
  })

  it('F = BIl sinα：I=1.0 A、l=3 cm、α=90° → 3.00×10⁻² N、m = 3.06 g', () => {
    const F = forceOf({ I: 1.0, Lcm: 3, theta: 90 })
    expect(F).toBeCloseTo(0.03, 10)
    expect(massG(F)).toBeCloseTo(3.0612, 3)
  })

  it('α = 0° 时导线与磁场平行 → 安培力为 0（不是「小」，是零）', () => {
    expect(forceOf({ I: 1.2, Lcm: 3, theta: 0 })).toBeCloseTo(0, 12)
    expect(massG(forceOf({ I: 1.2, Lcm: 3, theta: 0 }))).toBeCloseTo(0, 12)
  })

  it('F 与 I、l 成正比，与 sinα 成正比（三个控制变量的核心结论）', () => {
    const base = forceOf({ I: 0.6, Lcm: 2, theta: 90 })
    expect(forceOf({ I: 1.2, Lcm: 2, theta: 90 })).toBeCloseTo(base * 2, 12)
    expect(forceOf({ I: 0.6, Lcm: 1, theta: 90 })).toBeCloseTo(base / 2, 12)
    const f30 = forceOf({ I: 0.6, Lcm: 2, theta: 30 })
    expect(f30).toBeCloseTo(base * Math.sin(Math.PI / 6), 12)
  })

  it('断开开关 → F = 0，读数只剩自重（未置零）', () => {
    const r = readAt({ I: 1.2, Lcm: 3, theta: 90, closed: false, tare: false })
    expect(r.F).toBe(0)
    expect(r.m).toBe(0)
    expect(r.reading).toBeCloseTo(CFG.BASE_MASS, 10)
  })

  it('置零后读数就是安培力对应的质量', () => {
    const r = readAt({ I: 1.0, Lcm: 3, theta: 90, closed: true, tare: true })
    expect(r.reading).toBeCloseTo(3.0612, 3)
    const off = readAt({ I: 1.0, Lcm: 3, theta: 90, closed: true, tare: false })
    expect(off.reading).toBeCloseTo(CFG.BASE_MASS + 3.0612, 3)
  })

  it('量程内最大读数不超过 3.7 g（0.01 g 天平够用、不超载）', () => {
    const max = readAt({ I: CFG.I_MAX, Lcm: 3, theta: 90, closed: true, tare: true }).m
    expect(max).toBeCloseTo(3.6735, 3)
    expect(max).toBeLessThan(5)
  })

  it('三根导线 1/2/3 cm，读数比值为 1:2:3', () => {
    expect(WIRES.map((w) => w.cm)).toEqual([1, 2, 3])
    const m1 = readAt({ I: 1.0, Lcm: wireOf(0).cm, theta: 90, closed: true, tare: true }).m
    const m3 = readAt({ I: 1.0, Lcm: wireOf(2).cm, theta: 90, closed: true, tare: true }).m
    expect(m3 / m1).toBeCloseTo(3, 10)
  })

  it('α 表：0°/30°/60°/90° 的 m 单调增，最后一点 3.06 g', () => {
    const ms = ALPHA_TABLE.map((r) => r.m)
    expect(ALPHA_TABLE.map((r) => r.theta)).toEqual([0, 30, 60, 90])
    for (let i = 1; i < ms.length; i += 1) expect(ms[i]).toBeGreaterThan(ms[i - 1])
    expect(ms[0]).toBeCloseTo(0, 12)
    expect(ms[3]).toBeCloseTo(3.0612, 3)
  })

  it('tan 关系不用；横轴 sinα 才是直线（拟合过原点、斜率 = BIl/g×1000）', () => {
    const recs = [0, 30, 60, 90].map((theta) => ({
      mode: 'A', I: 1.0, Lcm: 3, theta, m: massG(forceOf({ I: 1.0, Lcm: 3, theta })),
    }))
    const pts = pointsOf(recs, 'A')
    const xs = pts.map((p) => p.x)
    expect(xs).toHaveLength(4)
    expect(xs[0]).toBeCloseTo(0, 10)
    expect(xs[1]).toBeCloseTo(0.5, 10)
    expect(xs[2]).toBeCloseTo(Math.sin(Math.PI / 3), 10)
    expect(xs[3]).toBeCloseTo(1, 10)
    const fit = fitLine(pts)
    expect(fit.a).toBeCloseTo(0, 10)
    expect(fit.b).toBeCloseTo(3.0612, 3)
  })

  it('三个探究的横轴互不串台：同一条记录只归自己的 mode', () => {
    const recs = [
      { mode: 'I', I: 0.6, Lcm: 3, theta: 90, m: 1.84 },
      { mode: 'L', I: 0.6, Lcm: 2, theta: 90, m: 1.22 },
      { mode: 'A', I: 0.6, Lcm: 3, theta: 30, m: 0.92 },
    ]
    expect(pointsOf(recs, 'I')).toHaveLength(1)
    expect(pointsOf(recs, 'L')[0].x).toBe(2)
    expect(pointsOf(recs, 'A')[0].x).toBeCloseTo(0.5, 10)
    expect(Object.keys(MODES)).toEqual(['I', 'L', 'A'])
  })
})