import { describe, it, expect } from 'vitest'
import {
  G, BLOCK, WEIGHT_N, WEIGHT_MAX, SPRING, ACCEL_EXTRA_N, PULL_SPEED_CM_S,
  SURFACES, SURFACE_IDS,
  roundToDiv, surfaceOf, clampWeights, normalForceN, frictionN, fitsScale,
  meterReadingN, isBalancedReading, measuredFrictionN, readingFraction,
  frictionWithArea, frictionAtSpeed, recordKey, makeRecord, concludeFromRecords,
} from './frictionModel'

describe('器材规格（实物口径）', () => {
  it('木块 200 g → 2.0 N（g 取 10 N/kg）；砝码每个 1.0 N，最多 2 个', () => {
    expect(G).toBe(10)
    expect(BLOCK.massKg).toBe(0.2)
    expect(BLOCK.massKg * G).toBe(BLOCK.weightN)
    expect(BLOCK.weightN).toBe(2.0)
    expect(WEIGHT_N).toBe(1.0)
    expect(WEIGHT_MAX).toBe(2)
  })

  it('条形盒测力计 5 N 量程、0.2 N 分度，初始未调零偏差 0.2 N', () => {
    expect(SPRING.rangeN).toBe(5)
    expect(SPRING.divisionN).toBe(0.2)
    expect(SPRING.zeroErrN).toBe(0.2)
    expect(SPRING.zeroErrN / SPRING.divisionN).toBe(1)
  })

  it('木块三边 10 × 4 × 6 cm 折合 6 px/cm 为整数 px', () => {
    expect(BLOCK.lengthCm * 6).toBe(60)
    expect(BLOCK.heightCm * 6).toBe(24)
    expect(BLOCK.depthCm * 6).toBe(36)
  })

  it('三种接触面 μ 依次增大：0.40 / 0.60 / 0.80', () => {
    expect(SURFACES.map((s) => s.id)).toEqual(['wood', 'cotton', 'towel'])
    expect(SURFACES.map((s) => s.mu)).toEqual([0.4, 0.6, 0.8])
    expect(SURFACES.map((s) => s.name)).toEqual(['木板', '棉布', '毛巾'])
  })
})

describe('压力 N 与滑动摩擦力 f = μN', () => {
  it('压力：0 / 1 / 2 个砝码 → 2.0 / 3.0 / 4.0 N', () => {
    expect(normalForceN(0)).toBe(2.0)
    expect(normalForceN(1)).toBe(3.0)
    expect(normalForceN(2)).toBe(4.0)
  })

  it('砝码个数非法（负数、超上限、小数、非数字）一律返回 null', () => {
    expect(clampWeights(-1)).toBeNull()
    expect(clampWeights(3)).toBeNull()
    expect(clampWeights(1.5)).toBeNull()
    expect(clampWeights(NaN)).toBeNull()
    expect(clampWeights('1')).toBeNull()
    expect(normalForceN(3)).toBeNull()
    expect(frictionN('wood', 3)).toBeNull()
  })

  it('未知接触面返回 null', () => {
    expect(surfaceOf('ice')).toBeNull()
    expect(frictionN('ice', 0)).toBeNull()
  })

  it('9 组读数：木板 0.8/1.2/1.6，棉布 1.2/1.8/2.4，毛巾 1.6/2.4/3.2 N', () => {
    expect([0, 1, 2].map((w) => frictionN('wood', w))).toEqual([0.8, 1.2, 1.6])
    expect([0, 1, 2].map((w) => frictionN('cotton', w))).toEqual([1.2, 1.8, 2.4])
    expect([0, 1, 2].map((w) => frictionN('towel', w))).toEqual([1.6, 2.4, 3.2])
  })

  it('所有读数都落在 0.2 N 分度上，且在 5 N 量程内', () => {
    for (const id of SURFACE_IDS) {
      for (let w = 0; w <= WEIGHT_MAX; w++) {
        const f = frictionN(id, w)
        expect(f / SPRING.divisionN).toBeCloseTo(Math.round(f / SPRING.divisionN), 9)
        expect(fitsScale(f)).toBe(true)
        expect(f).toBeGreaterThan(0)
      }
    }
  })

  it('粗糙程度一定：压力越大，滑动摩擦力越大（且成正比）', () => {
    for (const id of SURFACE_IDS) {
      const mu = surfaceOf(id).mu
      const f0 = frictionN(id, 0)
      const f1 = frictionN(id, 1)
      const f2 = frictionN(id, 2)
      expect(f1).toBeGreaterThan(f0)
      expect(f2).toBeGreaterThan(f1)
      expect(f1 / f0).toBeCloseTo(3 / 2, 6)
      expect(f2 / f0).toBeCloseTo(4 / 2, 6)
      expect(f0 / 2).toBeCloseTo(mu, 6)
    }
  })

  it('压力一定：接触面越粗糙，滑动摩擦力越大', () => {
    for (let w = 0; w <= WEIGHT_MAX; w++) {
      const fw = frictionN('wood', w)
      const fc = frictionN('cotton', w)
      const ft = frictionN('towel', w)
      expect(fc).toBeGreaterThan(fw)
      expect(ft).toBeGreaterThan(fc)
    }
  })

  it('roundToDiv：0.3 / 0.2 的浮点尾数被消掉', () => {
    expect(roundToDiv(0.3, 0.2)).toBe(0.4) // 0.3/0.2 = 1.4999…→ toFixed(6) 后按 1.5 进位
    expect(roundToDiv(0.6, 0.2)).toBe(0.6)
    expect(roundToDiv(1.2000000000000002, 0.2)).toBe(1.2)
    expect(roundToDiv(NaN, 0.2)).toBeNull()
    expect(roundToDiv(1, 0)).toBeNull()
  })
})

describe('弹簧测力计示数（调零 / 匀速 / 加速 / 分度取整）', () => {
  it('未拉动时示数为 0（已调零）或 0.2 N（未调零）', () => {
    expect(meterReadingN({ surfaceId: 'wood', weightCount: 0, mode: 'idle', zeroed: true })).toBe(0)
    expect(meterReadingN({ surfaceId: 'wood', weightCount: 0, mode: 'idle', zeroed: false })).toBe(0.2)
  })

  it('匀速直线 + 已调零：示数 = 滑动摩擦力', () => {
    for (const id of SURFACE_IDS) {
      for (let w = 0; w <= WEIGHT_MAX; w++) {
        const f = frictionN(id, w)
        expect(meterReadingN({ surfaceId: id, weightCount: w, mode: 'steady', zeroed: true })).toBe(f)
        expect(measuredFrictionN({ surfaceId: id, weightCount: w, mode: 'steady', zeroed: true })).toBe(f)
        expect(isBalancedReading({ mode: 'steady', zeroed: true })).toBe(true)
      }
    }
  })

  it('未调零就拉动：示数比真实摩擦力大 0.2 N，不能当测量结果', () => {
    const r = meterReadingN({ surfaceId: 'wood', weightCount: 0, mode: 'steady', zeroed: false })
    expect(r).toBe(1.0)
    expect(r).not.toBe(frictionN('wood', 0))
    expect(isBalancedReading({ mode: 'steady', zeroed: false })).toBe(false)
    expect(measuredFrictionN({ surfaceId: 'wood', weightCount: 0, mode: 'steady', zeroed: false })).toBeNull()
  })

  it('加速猛拉：示数 = 摩擦力 + 0.6 N，仍按 0.2 N 分度取整；不可当作摩擦力', () => {
    for (const id of SURFACE_IDS) {
      for (let w = 0; w <= WEIGHT_MAX; w++) {
        const f = frictionN(id, w)
        const r = meterReadingN({ surfaceId: id, weightCount: w, mode: 'accel', zeroed: true })
        expect(r).toBe(roundToDiv(f + ACCEL_EXTRA_N))
        expect(r).toBeGreaterThan(f)
        expect(measuredFrictionN({ surfaceId: id, weightCount: w, mode: 'accel', zeroed: true })).toBeNull()
      }
    }
    expect(meterReadingN({ surfaceId: 'wood', weightCount: 0, mode: 'accel', zeroed: true })).toBe(1.4)
  })

  it('静止（未拉）读数不能当摩擦力：measuredFrictionN 为 null', () => {
    expect(measuredFrictionN({ surfaceId: 'wood', weightCount: 0, mode: 'idle', zeroed: true })).toBeNull()
    expect(isBalancedReading({ mode: 'idle', zeroed: true })).toBe(false)
  })

  it('示数不会超过 5 N 量程', () => {
    for (const id of SURFACE_IDS) {
      for (let w = 0; w <= WEIGHT_MAX; w++) {
        const r = meterReadingN({ surfaceId: id, weightCount: w, mode: 'accel', zeroed: true })
        expect(r).toBeLessThanOrEqual(SPRING.rangeN)
      }
    }
    expect(meterReadingN({ surfaceId: 'towel', weightCount: 2, mode: 'accel', zeroed: true })).toBe(3.8)
  })

  it('readingFraction 落在 [0,1]，与量程成正比', () => {
    expect(readingFraction(0)).toBe(0)
    expect(readingFraction(5)).toBe(1)
    expect(readingFraction(2.5)).toBe(0.5)
    expect(readingFraction(-1)).toBe(0)
    expect(readingFraction(9)).toBe(1)
    expect(readingFraction(NaN)).toBe(0)
  })
})

describe('与接触面积、拉动速度无关', () => {
  it('横放（面积 1）与侧放（面积 0.5）滑动摩擦力相同', () => {
    for (const id of SURFACE_IDS) {
      for (let w = 0; w <= WEIGHT_MAX; w++) {
        expect(frictionWithArea(id, w, 0.5)).toBe(frictionN(id, w))
        expect(frictionWithArea(id, w, 1)).toBe(frictionN(id, w))
      }
    }
    expect(frictionWithArea('wood', 0, 0)).toBeNull()
  })

  it('匀速拉动快慢不同，滑动摩擦力相同；速度为 0 或负数返回 null', () => {
    for (const sp of [5, PULL_SPEED_CM_S, 30, 60]) {
      expect(frictionAtSpeed('cotton', 1, sp)).toBe(frictionN('cotton', 1))
    }
    expect(frictionAtSpeed('cotton', 1, 0)).toBeNull()
    expect(frictionAtSpeed('cotton', 1, -3)).toBeNull()
  })
})

describe('记录与结论推断', () => {
  const rec = (id, w) => makeRecord(id, w)

  it('recordKey 区分接触面与砝码数；makeRecord 带出压力与摩擦力', () => {
    expect(recordKey('wood', 0)).toBe('wood:0')
    expect(recordKey('towel', 2)).not.toBe(recordKey('cotton', 2))
    expect(rec('cotton', 1)).toEqual({
      surfaceId: 'cotton', surfaceName: '棉布', weightCount: 1, pressureN: 3, frictionN: 1.8,
    })
    expect(makeRecord('nope', 0)).toBeNull()
    expect(makeRecord('wood', 9)).toBeNull()
  })

  it('只有 1 组记录：两个结论都没有，给出引导提示', () => {
    const c = concludeFromRecords([rec('wood', 0)])
    expect(c.pressure).toBeNull()
    expect(c.roughness).toBeNull()
    expect(c.done).toBe(false)
    expect(c.summary).toBe('')
    expect(c.hint).toContain('2 组')
  })

  it('同一木板 2 组不同压力：只得出「压力」结论，提示缺粗糙程度对比', () => {
    const c = concludeFromRecords([rec('wood', 0), rec('wood', 1)])
    expect(c.pressure).not.toBeNull()
    expect(c.pressure.surfaceId).toBe('wood')
    expect(c.pressure.text).toContain('压力越大')
    expect(c.pressure.text).toContain('木板')
    expect(c.pressure.text).toMatch(/粗糙程度一定/)
    expect(c.roughness).toBeNull()
    expect(c.done).toBe(false)
    expect(c.hint).toContain('粗糙程度')
  })

  it('同一压力换 2 种接触面：只得出「粗糙程度」结论，提示缺压力对比', () => {
    const c = concludeFromRecords([rec('wood', 1), rec('cotton', 1)])
    expect(c.pressure).toBeNull()
    expect(c.roughness).not.toBeNull()
    expect(c.roughness.weightCount).toBe(1)
    expect(c.roughness.text).toContain('压力一定（3.0 N）')
    expect(c.roughness.text).toContain('越粗糙')
    expect(c.done).toBe(false)
    expect(c.hint).toContain('压力')
  })

  it('两条斜线记录（木板 0 → 棉布 1）：不满足控制变量，两个结论都不成立', () => {
    const c = concludeFromRecords([rec('wood', 0), rec('cotton', 1)])
    expect(c.pressure).toBeNull()
    expect(c.roughness).toBeNull()
    expect(c.done).toBe(false)
  })

  it('完整数据（3 压力 + 3 粗糙）：两条结论 + 总结论', () => {
    const c = concludeFromRecords([
      rec('wood', 0), rec('wood', 1), rec('wood', 2),
      rec('cotton', 1), rec('towel', 1),
    ])
    expect(c.done).toBe(true)
    expect(c.pressure.rows.map((r) => r.frictionN)).toEqual([0.8, 1.2, 1.6])
    expect(c.roughness.rows.map((r) => r.surfaceId)).toEqual(['wood', 'cotton', 'towel'])
    expect(c.roughness.rows.map((r) => r.frictionN)).toEqual([1.2, 1.8, 2.4])
    expect(c.summary).toContain('压力越大')
    expect(c.summary).toContain('越粗糙')
    expect(c.hint).toBe('')
  })

  it('乱序 / 重复记录不影响结论；空输入与脏数据不抛错', () => {
    const c = concludeFromRecords([
      rec('towel', 1), rec('wood', 1), rec('wood', 1), rec('cotton', 1), rec('wood', 2), null, { surfaceId: 'x' },
    ])
    expect(c.done).toBe(true)
    expect(c.pressure.rows.map((r) => r.frictionN)).toEqual([1.2, 1.6])
    expect(c.roughness.rows.map((r) => r.surfaceId)).toEqual(['wood', 'cotton', 'towel'])
    const e = concludeFromRecords()
    expect(e.done).toBe(false)
    expect(e.hint.length).toBeGreaterThan(0)
  })
})