import { describe, it, expect } from 'vitest'
import {
  G_ACC, HOOK_N, GRID_CM, GRID_MAX, HOOK_MAX, SCALE_MAX_N, ANGLE_MAX, TILT_MAX_DEG,
  clampInt, clampAngle, gridCm, hooksN, leverState, scaleState, trialKey, makeRecord, findRecord, concludeLever,
  formatN, formatL, formatM,
} from './leverModel'

const M = (n1, k1, n2, k2) => makeRecord({ mode: 'hook', n1, k1, n2, k2 })
const S = (n1, k1, k2, angleDeg) => makeRecord({ mode: 'scale', n1, k1, k2, angleDeg })

describe('leverModel 配件与常数', () => {
  it('g=10、每个钩码 0.5 N、每格 5 cm、每侧 5 格、最多 6 个、测力计量程 5 N', () => {
    expect(G_ACC).toBe(10)
    expect(HOOK_N).toBeCloseTo(0.5, 12)
    expect(GRID_CM).toBe(5)
    expect(GRID_MAX).toBe(5)
    expect(HOOK_MAX).toBe(6)
    expect(SCALE_MAX_N).toBe(5)
    expect(gridCm(3)).toBe(15)
    expect(gridCm(99)).toBe(25)
    expect(hooksN(3)).toBeCloseTo(1.5, 12)
    expect(hooksN(99)).toBeCloseTo(3.0, 12)
  })

  it('clampInt / clampAngle', () => {
    expect(clampInt(2.6, 0, 6)).toBe(3)
    expect(clampInt('x', 1, 5)).toBe(1)
    expect(clampInt(9, 1, 5)).toBe(5)
    expect(clampAngle(-5)).toBe(0)
    expect(clampAngle(75)).toBe(ANGLE_MAX)
    expect(clampAngle(undefined)).toBe(0)
  })
})

describe('leverModel 钩码平衡', () => {
  it('基本平衡组：左 1 个@4 格(0.5×20=10) = 右 2 个@2 格(1.0×10=10)', () => {
    const s = leverState({ n1: 1, k1: 4, n2: 2, k2: 2 })
    expect(s.F1).toBeCloseTo(0.5, 12)
    expect(s.l1).toBe(20)
    expect(s.M1).toBeCloseTo(10, 12)
    expect(s.F2).toBeCloseTo(1.0, 12)
    expect(s.l2).toBe(10)
    expect(s.M2).toBeCloseTo(10, 12)
    expect(s.balanced).toBe(true)
    expect(s.side).toBe('level')
    expect(s.tiltDeg).toBe(0)
    expect(s.ratio).toBeCloseTo(1, 12)
  })

  it('四组经典数据都满足 F1l1 = F2l2', () => {
    for (const [a, b, c, d] of [[1, 4, 2, 2], [2, 3, 3, 2], [1, 3, 3, 1], [2, 4, 4, 2]]) {
      const s = leverState({ n1: a, k1: b, n2: c, k2: d })
      expect(s.balanced).toBe(true)
      expect(s.M1).toBeCloseTo(s.M2, 12)
    }
  })

  it('不平衡：左 2 个@3 格 = 15 > 右 3 个@1 格 = 7.5 → 左端下沉(tilt>0)', () => {
    const s = leverState({ n1: 2, k1: 3, n2: 3, k2: 1 })
    expect(s.balanced).toBe(false)
    expect(s.dM).toBeCloseTo(7.5, 12)
    expect(s.side).toBe('left')
    expect(s.tiltDeg).toBeGreaterThan(0)
    expect(s.tiltDeg).toBeLessThanOrEqual(TILT_MAX_DEG)
  })

  it('不平衡：右重 → 右端下沉(tilt<0)', () => {
    const s = leverState({ n1: 1, k1: 2, n2: 3, k2: 2 })
    expect(s.dM).toBeCloseTo(-10, 12)
    expect(s.side).toBe('right')
    expect(s.tiltDeg).toBeLessThan(0)
    expect(s.tiltDeg).toBeGreaterThanOrEqual(-TILT_MAX_DEG)
  })

  it('单侧不挂 → 不平衡且该侧力臂记 0', () => {
    const a = leverState({ n1: 2, k1: 3, n2: 0, k2: 2 })
    expect(a.balanced).toBe(false)
    expect(a.side).toBe('left')
    expect(a.F2).toBe(0)
    expect(a.l2).toBe(0)
    const b = leverState({ n1: 0, k1: 3, n2: 1, k2: 1 })
    expect(b.side).toBe('right')
    expect(b.l1).toBe(0)
    const c = leverState({ n1: 0, k1: 3, n2: 0, k2: 1 })
    expect(c.balanced).toBe(false)
    expect(c.side).toBe('level')
    expect(c.tiltDeg).toBe(0)
  })

  it('易错点：平衡组 (左 2@3 格, 右 3@2 格) 两侧各加挂 1 个 → 左端下沉', () => {
    const before = leverState({ n1: 2, k1: 3, n2: 3, k2: 2 })
    expect(before.balanced).toBe(true)
    const after = leverState({ n1: 3, k1: 3, n2: 4, k2: 2 })
    expect(after.M1).toBeCloseTo(22.5, 12)
    expect(after.M2).toBeCloseTo(20, 12)
    expect(after.side).toBe('left')
    expect(after.tiltDeg).toBeGreaterThan(0)
  })

  it('易错点：平衡组两侧钩码同时向支点移动 1 格 → 不再平衡', () => {
    const before = leverState({ n1: 2, k1: 4, n2: 4, k2: 2 })
    expect(before.balanced).toBe(true)
    const after = leverState({ n1: 2, k1: 3, n2: 4, k2: 1 })
    expect(after.M1).toBeCloseTo(15, 12)
    expect(after.M2).toBeCloseTo(10, 12)
    expect(after.side).toBe('left')
  })

  it('越界输入被夹取', () => {
    const s = leverState({ n1: 99, k1: 99, n2: -5, k2: 0 })
    expect(s.n1).toBe(HOOK_MAX)
    expect(s.k1).toBe(GRID_MAX)
    expect(s.n2).toBe(0)
    expect(s.k2).toBe(1)
  })
})

describe('leverModel 弹簧测力计斜拉', () => {
  it('竖直拉(0°)：左 4 个@3 格 = 2.0×15 = 30 → 右 3 格需 2.00 N', () => {
    const s = scaleState({ n1: 4, k1: 3, k2: 3, angleDeg: 0 })
    expect(s.M1).toBeCloseTo(30, 12)
    expect(s.l2).toBe(15)
    expect(s.l2Eff).toBeCloseTo(15, 12)
    expect(s.F2).toBeCloseTo(2.0, 12)
    expect(s.inRange).toBe(true)
    expect(s.tiltDeg).toBe(0)
  })

  it('30° / 45° / 60°：力臂 l·cosα 变短，示数按 1/cosα 变大，F·l′ 恒等于 30', () => {
    const exp = { 30: 30 / (15 * Math.cos(Math.PI / 6)), 45: Math.sqrt(2) * 2, 60: 4.0 }
    for (const ang of [30, 45, 60]) {
      const s = scaleState({ n1: 4, k1: 3, k2: 3, angleDeg: ang })
      const c = Math.cos((ang * Math.PI) / 180)
      expect(s.l2Eff).toBeCloseTo(15 * c, 10)
      expect(s.l2LossCm).toBeCloseTo(15 * (1 - c), 10)
      expect(s.F2).toBeCloseTo(exp[ang], 10)
      expect(s.F2 * s.l2Eff).toBeCloseTo(30, 10)
      expect(s.inRange).toBe(true)
    }
    const a0 = scaleState({ n1: 4, k1: 3, k2: 3, angleDeg: 0 })
    const a30 = scaleState({ n1: 4, k1: 3, k2: 3, angleDeg: 30 })
    const a45 = scaleState({ n1: 4, k1: 3, k2: 3, angleDeg: 45 })
    const a60 = scaleState({ n1: 4, k1: 3, k2: 3, angleDeg: 60 })
    expect(a0.F2).toBeLessThan(a30.F2)
    expect(a30.F2).toBeLessThan(a45.F2)
    expect(a45.F2).toBeLessThan(a60.F2)
    expect(a60.l2Eff).toBeLessThan(a45.l2Eff)
  })

  it('超出量程：左 6 个@5 格(15 N·cm... 3.0×25=75) 右 1 格 60° → 需 30 N > 5 N → inRange=false，左端下沉', () => {
    const s = scaleState({ n1: 6, k1: 5, k2: 1, angleDeg: 60 })
    expect(s.F2).toBeGreaterThan(SCALE_MAX_N)
    expect(s.inRange).toBe(false)
    expect(s.balanced).toBe(false)
    expect(s.overN).toBeCloseTo(s.F2 - SCALE_MAX_N, 10)
    expect(s.side).toBe('left')
    expect(s.tiltDeg).toBeGreaterThan(0)
    expect(makeRecord({ mode: 'scale', n1: 6, k1: 5, k2: 1, angleDeg: 60 })).toBe(null)
  })

  it('量程边界：左 5 个@5 格(2.5×25=62.5) 右 5 格 60°：l′=25×0.5=12.5 cm → F=5.00 N 恰在量程上限内', () => {
    const s = scaleState({ n1: 5, k1: 5, k2: 5, angleDeg: 60 })
    expect(s.M1).toBeCloseTo(62.5, 12)
    expect(s.l2Eff).toBeCloseTo(12.5, 10)
    expect(s.F2).toBeCloseTo(5.0, 10)
    expect(s.inRange).toBe(true)
    expect(s.tiltDeg).toBe(0)
  })

  it('角度输入被夹到 [0, 60]', () => {
    expect(scaleState({ n1: 1, k1: 2, k2: 2, angleDeg: 90 }).angleDeg).toBe(60)
    expect(scaleState({ n1: 1, k1: 2, k2: 2, angleDeg: -10 }).angleDeg).toBe(0)
  })
})

describe('leverModel 记录与结论闸门', () => {
  it('trialKey 区分模式、条件与角度', () => {
    expect(trialKey({ mode: 'hook', n1: 1, k1: 4, n2: 2, k2: 2 })).toBe('hook|1|4|2|2')
    expect(trialKey({ mode: 'scale', n1: 4, k1: 3, k2: 3, angleDeg: 30 })).toBe('scale|4|3|3|30')
    expect(trialKey({ mode: 'hook', n1: 1, k1: 4, n2: 2, k2: 2 })).not.toBe(trialKey({ mode: 'hook', n1: 1, k1: 4, n2: 3, k2: 2 }))
  })

  it('makeRecord：平衡钩码组 ok=true；不平衡组 ok=false；读数字段正确', () => {
    const r = M(1, 4, 2, 2)
    expect(r.ok).toBe(true)
    expect(r.F1).toBeCloseTo(0.5, 12)
    expect(r.l1).toBe(20)
    expect(r.M1).toBeCloseTo(10, 12)
    expect(r.text).toContain('F₁ 0.5 N×20 cm')
    const bad = M(1, 4, 1, 2)
    expect(bad.ok).toBe(false)
    const sc = S(4, 3, 3, 60)
    expect(sc.ok).toBe(true)
    expect(sc.F2).toBeCloseTo(4, 10)
    expect(sc.l2Eff).toBeCloseTo(7.5, 10)
    expect(sc.text).toContain('60°')
  })

  it('findRecord 只认 ok 记录且按 key 命中', () => {
    const recs = [M(1, 4, 1, 2), M(1, 4, 2, 2)]
    const key = trialKey({ mode: 'hook', n1: 1, k1: 4, n2: 2, k2: 2 })
    expect(findRecord(recs, key)).not.toBe(null)
    expect(findRecord(recs, trialKey({ mode: 'hook', n1: 1, k1: 4, n2: 1, k2: 2 }))).toBe(null)
  })

  it('concludeLever：不足 3 组不 done 并提示还差几组', () => {
    const c = concludeLever([M(1, 4, 2, 2), M(2, 3, 3, 2)])
    expect(c.done).toBe(false)
    expect(c.valid).toBe(2)
    expect(c.hint).toContain('还差 1 组')
    expect(c.lines.length).toBe(0)
  })

  it('concludeLever：≥3 组且条件有变化 → done，三条结论齐全', () => {
    const c = concludeLever([M(1, 4, 2, 2), M(2, 3, 3, 2), M(1, 3, 3, 1)])
    expect(c.done).toBe(true)
    expect(c.valid).toBe(3)
    expect(c.variety).toBe(3)
    expect(c.hint).toBe('')
    expect(c.okText).toContain('3 组')
    expect(c.lines.length).toBe(3)
    expect(c.lines[0]).toContain('F₁l₁ = F₂l₂')
    expect(c.lines[1]).toContain('力臂')
    expect(c.lines[2]).toContain('偶然性')
  })

  it('不平衡记录（ok=false）不计入；四量全相同的 3 组虽平衡但 variety=1 → 不 done', () => {
    const bad = [M(1, 4, 1, 2), M(2, 3, 3, 2), M(2, 3, 3, 2)]
    const c1 = concludeLever(bad)
    expect(c1.valid).toBe(2)
    expect(c1.done).toBe(false)
    const same = [M(2, 4, 4, 2), M(2, 4, 4, 2), M(2, 4, 4, 2)]
    const c2 = concludeLever(same)
    expect(c2.valid).toBe(3)
    expect(c2.variety).toBe(1)
    expect(c2.done).toBe(false)
    expect(c2.hint).toContain('条件太单一')
    const mixed = concludeLever([M(2, 4, 4, 2), M(2, 4, 4, 2), M(1, 4, 2, 2)])
    expect(mixed.done).toBe(true)
    expect(mixed.variety).toBe(2)
  })

  it('钩码 + 测力计混合记录也可集齐结论', () => {
    const c = concludeLever([M(1, 4, 2, 2), M(2, 3, 3, 2), S(4, 3, 3, 0), S(4, 3, 3, 60)])
    expect(c.done).toBe(true)
    expect(c.valid).toBe(4)
    expect(c.variety).toBe(4)
  })
})

describe('leverModel 格式化', () => {
  it('formatN / formatL / formatM', () => {
    expect(formatN(0.5)).toBe('0.5 N')
    expect(formatN(2.309, 2)).toBe('2.31 N')
    expect(formatN(undefined, 2)).toBe('0.00 N')
    expect(formatL(15)).toBe('15.0 cm')
    expect(formatM(22.5)).toBe('22.5 N·cm')
  })
})