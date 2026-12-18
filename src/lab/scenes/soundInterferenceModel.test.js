import { describe, it, expect } from 'vitest'
import {
  TOL, F_DEFAULT, D_DEFAULT, MIC_X_DEFAULT, MIC_Y_DEFAULT,
  lambdaOf, pathDiff, normAmp, ampFactor, phaseDeg, ratioTxtOf,
  classifyDr, fringeLines, scanCrossings, beatFreq, beatPeriod,
} from './soundInterferenceModel'

describe('声波干涉模型：基础量', () => {
  it('波长 λ = v/f：340 Hz → 1.000 m，680 Hz → 0.500 m', () => {
    expect(lambdaOf(340)).toBeCloseTo(1.0, 9)
    expect(lambdaOf(680)).toBeCloseTo(0.5, 9)
    expect(lambdaOf(F_DEFAULT)).toBeCloseTo(0.5, 9)
  })

  it('中垂线上 y = 0：到两波源等距，Δr = 0', () => {
    const p = pathDiff(D_DEFAULT, MIC_X_DEFAULT, 0)
    expect(p.dr).toBeCloseTo(0, 12)
    expect(p.r1).toBeCloseTo(Math.hypot(MIC_X_DEFAULT, D_DEFAULT / 2), 12)
    expect(p.r2).toBeCloseTo(p.r1, 12)
  })

  it('默认麦克风 M(1.00 m, 0.30 m)、d = 0.50 m：Δr ≈ 0.14002 m', () => {
    const p = pathDiff(D_DEFAULT, MIC_X_DEFAULT, MIC_Y_DEFAULT)
    expect(p.r1).toBeCloseTo(Math.hypot(1.0, 0.05), 9) // S₁ 在上 (+0.25)
    expect(p.r2).toBeCloseTo(Math.hypot(1.0, 0.55), 9) // S₂ 在下 (−0.25)
    expect(p.dr).toBeCloseTo(0.14002, 5)
  })

  it('上下对称：y 与 −y 的波程差相同', () => {
    const a = pathDiff(0.7, 1.3, 0.42).dr
    const b = pathDiff(0.7, 1.3, -0.42).dr
    expect(a).toBeCloseTo(b, 12)
    expect(pathDiff(0.7, 1.3, -0.42).r1).toBeCloseTo(pathDiff(0.7, 1.3, 0.42).r2, 12)
  })
})

describe('声波干涉模型：合振幅与判定', () => {
  it('normAmp：Δr = 0 → 1；Δr = λ/2 → 0；Δr = λ → 1；Δr = λ/3 → 0.5', () => {
    expect(normAmp(0, 1)).toBeCloseTo(1, 12)
    expect(normAmp(0.5, 1)).toBeCloseTo(0, 12)
    expect(normAmp(1.0, 1)).toBeCloseTo(1, 12)
    expect(normAmp(1 / 3, 1)).toBeCloseTo(0.5, 12)
    expect(ampFactor(0, 1)).toBeCloseTo(2, 12)
    expect(ampFactor(0.5, 1)).toBeCloseTo(0, 12)
  })

  it('phaseDeg：Δr = λ/4 → 90°；3λ/4 → 270°；λ → 0°（同相）；1.25λ → 90°', () => {
    expect(phaseDeg(0.25, 1)).toBeCloseTo(90, 9)
    expect(phaseDeg(0.75, 1)).toBeCloseTo(270, 9)
    expect(phaseDeg(1.0, 1)).toBeCloseTo(0, 9)
    expect(phaseDeg(1.25, 1)).toBeCloseTo(90, 9)
  })

  it('分类：整数倍（容差内）→ 加强；半整数倍 → 减弱；其余 → 中间', () => {
    expect(classifyDr(0, 1)).toMatchObject({ type: 'constructive', n: 0, ratioLabel: '0' })
    expect(classifyDr(1.01, 1)).toMatchObject({ type: 'constructive', n: 1, ratioLabel: 'λ' })
    expect(classifyDr(1.98, 1)).toMatchObject({ type: 'constructive', n: 2, ratioLabel: '2λ' })
    expect(classifyDr(0.5, 1)).toMatchObject({ type: 'destructive', n: 0, ratioLabel: 'λ/2' })
    expect(classifyDr(0.5 * 0.525, 0.5)).toMatchObject({ type: 'destructive', n: 0, ratioLabel: 'λ/2' })
    expect(classifyDr(1.5, 1)).toMatchObject({ type: 'destructive', n: 1, ratioLabel: '3λ/2' })
    expect(classifyDr(2.5, 1)).toMatchObject({ type: 'destructive', n: 2, ratioLabel: '5λ/2' })
    const mid = classifyDr(0.4 * 0.5, 0.5) // 0.4λ：A = 0.62 A₀ < A₀ → 部分相消
    expect(mid.type).toBe('partial')
    expect(mid.short).toBe('中间')
    expect(mid.label).toBe('中间（部分相消）')
    expect(classifyDr(0.28 * 0.5, 0.5).label).toBe('中间（部分相长）') // A = 1.27 A₀ > A₀
    expect(classifyDr(0.1 * 0.5, 0.5).label).toBe('中间（部分相长）')
    expect(TOL).toBeCloseTo(0.03, 12)
  })

  it('ratioTxtOf 简洁写法', () => {
    expect(ratioTxtOf(0, 1)).toBe('0')
    expect(ratioTxtOf(0.5, 1)).toBe('λ/2')
    expect(ratioTxtOf(1, 1)).toBe('λ')
    expect(ratioTxtOf(1.5, 1)).toBe('3λ/2')
    expect(ratioTxtOf(2, 1)).toBe('2λ')
  })
})

describe('声波干涉模型：双波源图样与扫描', () => {
  it('fringeLines(d=2λ)：加强线 n=0,1，减弱线 0.5、1.5；消失的 n=2 退化不返回', () => {
    const lines = fringeLines(2, 1, 8, 5)
    expect(lines.map(l => l.order)).toEqual([0, 0.5, 1, 1.5])
    expect(lines.map(l => l.constructive)).toEqual([true, false, true, false])
    /* 中垂线是 y = 0 的水平直线（两波源沿 y 轴分开） */
    expect(lines[0].pts.every(p => p[1] === 0)).toBe(true)
    expect(lines[0].pts[0][0]).toBe(0)
    expect(lines[0].pts[lines[0].pts.length - 1][0]).toBeCloseTo(8, 9)
    expect(lines[0].pts.length).toBeGreaterThan(5)
    /* 每一点（除 x ≤ 0 的退化端点外）满足 r₂ − r₁ = target */
    expect(pathDiff(2, 5, 0).dr).toBeCloseTo(0, 12)
    /* 每一点满足 r₂ − r₁ = target */
    for (const l of lines) {
      expect(l.pts.length).toBeGreaterThan(3)
      for (const [x, y] of l.pts) {
        expect(x).toBeGreaterThanOrEqual(-1e-9)
        expect(x).toBeLessThanOrEqual(8 + 1e-9)
        expect(y).toBeLessThanOrEqual(5 + 1e-9)
        if (l.target > 0) {
          const { r1, r2 } = pathDiff(2, x, y)
          expect(Math.abs(r2 - r1) - l.target).toBeCloseTo(0, 6)
        }
      }
    }
  })

  it('d < λ 时只剩中垂线与 1 条减弱线（不会出现 n = 1 加强线）', () => {
    const lines = fringeLines(0.6, 1.0, 5, 4)
    expect(lines.map(l => l.order)).toEqual([0, 0.5])
  })

  it('scanCrossings：沿 x = 1.0 m 从 y = 0 上扫，依次跨过 0、λ/2、λ', () => {
    const cr = scanCrossings(0.8, 0.5, 1.0, 1.0)
    /* y = 0.8 处 Δr ≈ 0.554 m，故 0.75 m 达不到 */
    expect(cr.map(c => c.ratio)).toEqual([0, 0.5, 1])
    expect(cr.map(c => c.constructive)).toEqual([true, false, true])
    expect(cr.map(c => c.n)).toEqual([0, 0, 1])
    expect(cr.map(c => c.ratioLabel)).toEqual(['0', 'λ/2', 'λ'])
    expect(cr[0].y).toBe(0)
    for (let i = 0; i < cr.length; i++) {
      const c = cr[i]
      expect(c.target).toBeCloseTo(c.ratio * 0.5, 12)
      const p = pathDiff(0.8, 1.0, c.y)
      expect(p.dr).toBeCloseTo(c.target, 6)
      if (i > 0) expect(c.y).toBeGreaterThan(cr[i - 1].y)
    }
  })

  it('scanCrossings(d = λ)：d 以内只有 0 与 λ/2 两个交叉点', () => {
    const cr = scanCrossings(0.5, 0.5, 1.0, 0.8)
    expect(cr.length).toBe(2)
    expect(cr.map(c => c.ratioLabel)).toEqual(['0', 'λ/2'])
    expect(cr[1].y).toBeGreaterThan(0)
    expect(cr[1].y).toBeLessThan(0.8)
    expect(pathDiff(0.5, 1.0, cr[1].y).dr).toBeCloseTo(0.25, 6)
  })
})

describe('声波干涉模型：拍现象', () => {
  it('拍频 f_拍 = |f₁ − f₂|，拍周期 T = 1/|f₁ − f₂|', () => {
    expect(beatFreq(340, 344)).toBe(4)
    expect(beatPeriod(340, 344)).toBeCloseTo(0.25, 12)
    expect(beatFreq(344, 340)).toBe(4)
    expect(beatFreq(440, 440)).toBe(0)
    expect(beatPeriod(440, 440)).toBe(Infinity)
  })
})