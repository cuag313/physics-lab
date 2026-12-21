import { describe, it, expect } from 'vitest'
import {
  LIQUIDS, BLOCKS, G_ACC, BUCKET_WEIGHT_N, SCALE_MAX_N, DEFICIT_CM3,
  liquidOf, blockOf, blockWeightN, buoyancyN, immersionForDisplaced, archState,
  trialKey, makeTrialRecord, findTrialRecord, concludeVerify,
  formatN, formatCm3, formatGPerCm3,
} from './archimedesModel'

describe('archimedesModel 常数与器材', () => {
  it('三种液体密度 水 1000 / 酒精 800 / 盐水 1100', () => {
    expect(liquidOf('water').rho).toBe(1000)
    expect(liquidOf('alcohol').rho).toBe(800)
    expect(liquidOf('brine').rho).toBe(1100)
    expect(liquidOf('unknown').id).toBe('water')
  })
  it('三种物块体积/密度：铝 100、大铝 150、铁 50 cm³', () => {
    expect(blockOf('alu100').volumeCm3).toBe(100)
    expect(blockOf('alu150').volumeCm3).toBe(150)
    expect(blockOf('iron50').volumeCm3).toBe(50)
    expect(blockOf('nope').id).toBe('alu100')
  })
  it('物块重力 G = ρVg：铝 2.70 N、大铝 4.05 N、铁 3.95 N（g = 10）', () => {
    expect(G_ACC).toBe(10)
    expect(blockWeightN('alu100')).toBe(2.7)
    expect(blockWeightN('alu150')).toBe(4.05)
    expect(blockWeightN('iron50')).toBe(3.95)
    // 所有物块都装进 5 N 量程，留有余量
    for (const b of BLOCKS) expect(blockWeightN(b.id)).toBeLessThan(SCALE_MAX_N - 0.5)
  })
  it('画面尺寸折算的体积与标称体积误差 ≤ 2%', () => {
    for (const b of BLOCKS) {
      const v = Math.PI * (b.diameterCm / 2) ** 2 * b.heightCm
      expect(Math.abs(v - b.volumeCm3) / b.volumeCm3).toBeLessThan(0.02)
    }
  })
})

describe('浮力 F浮 = ρ液 g V排', () => {
  it('铝块 100 cm³ 浸没：水 1.00 N、酒精 0.80 N、盐水 1.10 N', () => {
    expect(buoyancyN({ blockId: 'alu100', liquidId: 'water' })).toBe(1)
    expect(buoyancyN({ blockId: 'alu100', liquidId: 'alcohol' })).toBe(0.8)
    expect(buoyancyN({ blockId: 'alu100', liquidId: 'brine' })).toBe(1.1)
  })
  it('排开体积决定浮力：50 cm³ 水 0.50 N（铝部分浸入 0.5 与铁块浸没 50 cm³ 相同）', () => {
    expect(buoyancyN({ blockId: 'alu100', liquidId: 'water', immersion: 0.5 })).toBe(0.5)
    expect(buoyancyN({ blockId: 'iron50', liquidId: 'water' })).toBe(0.5)
    expect(buoyancyN({ blockId: 'alu150', liquidId: 'water' })).toBe(1.5)
  })
  it('immersion 夹在 [0,1]，未浸入浮力为 0', () => {
    expect(buoyancyN({ blockId: 'alu100', liquidId: 'water', immersion: -2 })).toBe(0)
    expect(buoyancyN({ blockId: 'alu100', liquidId: 'water', immersion: 3 })).toBe(1)
  })
  it('immersionForDisplaced 与 buoyancyN 互逆', () => {
    expect(immersionForDisplaced('alu100', 50)).toBe(0.5)
    expect(immersionForDisplaced('alu100', 999)).toBe(1)
    expect(immersionForDisplaced('alu100', -5)).toBe(0)
  })
})

describe('archState：称重法 + 溢水杯接水的一次完整测量', () => {
  it('铝块 100 cm³ 水（装满）：G 2.70、F示 1.70、F浮 1.00、G桶 0.30、G总 1.30、G排 1.00 → 相等', () => {
    const s = archState({ blockId: 'alu100', liquidId: 'water', full: true })
    expect(s.weightN).toBe(2.7)
    expect(s.springN).toBe(1.7)
    expect(s.buoyN).toBe(1)
    expect(s.bucketN).toBe(BUCKET_WEIGHT_N)
    expect(s.bucketN).toBe(0.3)
    expect(s.bucketFullN).toBe(1.3)
    expect(s.displacedWeightN).toBe(1)
    expect(s.diffN).toBe(0)
    expect(s.ok).toBe(true)
  })
  it('全部 3×3 组合装满水都满足 F浮 = G排 且示数在 0–5 N 内', () => {
    for (const l of LIQUIDS) {
      for (const b of BLOCKS) {
        const s = archState({ blockId: b.id, liquidId: l.id, full: true })
        expect(s.ok).toBe(true)
        expect(s.diffN).toBeLessThan(0.001)
        expect(s.springN).toBeGreaterThan(0.5)
        expect(s.springN).toBeLessThan(SCALE_MAX_N)
        expect(s.bucketFullN).toBeLessThan(SCALE_MAX_N)
        expect(s.springN + s.buoyN).toBeCloseTo(s.weightN, 6) // 称重法 F浮 = G − F示
        expect(s.bucketFullN - s.bucketN).toBeCloseTo(s.buoyN, 6) // G排 = G总 − G桶
      }
    }
  })
  it('酒精 铝 100：F浮 0.80、F示 1.90、G总 1.10；盐水：F浮 1.10、F示 1.60、G总 1.40', () => {
    const a = archState({ blockId: 'alu100', liquidId: 'alcohol' })
    expect(a.buoyN).toBe(0.8)
    expect(a.springN).toBe(1.9)
    expect(a.bucketFullN).toBe(1.1)
    const b = archState({ blockId: 'alu100', liquidId: 'brine' })
    expect(b.buoyN).toBe(1.1)
    expect(b.springN).toBe(1.6)
    expect(b.bucketFullN).toBe(1.4)
  })
  it('大铝块 150 cm³ 水：F浮 1.50、G总 1.80；铁块 50 cm³ 水：F浮 0.50、G总 0.80', () => {
    const a = archState({ blockId: 'alu150', liquidId: 'water' })
    expect(a.buoyN).toBe(1.5)
    expect(a.springN).toBe(2.55)
    expect(a.bucketFullN).toBe(1.8)
    const b = archState({ blockId: 'iron50', liquidId: 'water' })
    expect(b.buoyN).toBe(0.5)
    expect(b.springN).toBe(3.45)
    expect(b.bucketFullN).toBe(0.8)
  })
  it('部分浸入 0.5：F浮 0.50、F示 2.20、G总 0.80，仍满足 F浮 = G排', () => {
    const s = archState({ blockId: 'alu100', liquidId: 'water', immersion: 0.5 })
    expect(s.displacedCm3).toBe(50)
    expect(s.buoyN).toBe(0.5)
    expect(s.springN).toBe(2.2)
    expect(s.bucketFullN).toBe(0.8)
    expect(s.ok).toBe(true)
  })
  it('浸没后继续下沉（immersion 仍为 1）：浮力不变，与深度无关', () => {
    const a = archState({ blockId: 'alu100', liquidId: 'water', immersion: 1 })
    const b = archState({ blockId: 'alu100', liquidId: 'water', immersion: 1.6 })
    expect(b.immersion).toBe(1)
    expect(b.buoyN).toBe(a.buoyN)
    expect(b.springN).toBe(a.springN)
  })
  it('溢水杯没装满：少收集 DEFICIT_CM3 = 40 cm³，G排 偏小 → ok = false', () => {
    const s = archState({ blockId: 'alu100', liquidId: 'water', full: false })
    expect(DEFICIT_CM3).toBe(40)
    expect(s.buoyN).toBe(1)
    expect(s.collectedCm3).toBe(60)
    expect(s.displacedWeightN).toBe(0.6)
    expect(s.bucketFullN).toBe(0.9)
    expect(s.diffN).toBe(0.4)
    expect(s.ok).toBe(false)
    // 小铁块 50 cm³ 少 40 cm³ 只剩 10 cm³ 水
    const t = archState({ blockId: 'iron50', liquidId: 'alcohol', full: false })
    expect(t.collectedCm3).toBe(10)
    expect(t.displacedWeightN).toBe(0.08)
    expect(t.ok).toBe(false)
  })
  it('未装满时，V排 ≤ 40 cm³ 收集不到水：G总 = G桶', () => {
    const s = archState({ blockId: 'iron50', liquidId: 'water', full: false, immersion: 0.5 })
    expect(s.displacedCm3).toBe(25)
    expect(s.collectedCm3).toBe(0)
    expect(s.bucketFullN).toBe(0.3)
    expect(s.displacedWeightN).toBe(0)
    expect(s.ok).toBe(false)
  })
})

describe('记录表与结论闸门', () => {
  const rec = (blockId, liquidId, full = true) => makeTrialRecord(archState({ blockId, liquidId, full }))
  it('trialKey 区分 物块 / 液体 / 是否装满；同 key 去重', () => {
    expect(trialKey('alu100', 'water', true)).toBe('alu100|water|full')
    expect(trialKey('alu100', 'water', false)).toBe('alu100|water|less')
    const rs = [rec('alu100', 'water')]
    expect(findTrialRecord(rs, 'alu100', 'water', true)).toBeTruthy()
    expect(findTrialRecord(rs, 'alu100', 'water', false)).toBeNull()
  })
  it('空记录：不能下结论，提示先测', () => {
    const c = concludeVerify([])
    expect(c.done).toBe(false)
    expect(c.okCount).toBe(0)
    expect(c.hint).toContain('3 组')
  })
  it('只有同一种物块、同一种液体（即便 3 组也不可能全同 key）：不满足换液体 / 换物块', () => {
    const c = concludeVerify([rec('alu100', 'water')])
    expect(c.done).toBe(false)
    expect(c.liquidOk).toBe(false)
    expect(c.blockOk).toBe(false)
    expect(c.hint).toContain('液体')
    expect(c.hint).toContain('物块')
  })
  it('3 组但只换液体没换物块 → 差物块对照', () => {
    const c = concludeVerify([rec('alu100', 'water'), rec('alu100', 'alcohol'), rec('alu100', 'brine')])
    expect(c.okCount).toBe(3)
    expect(c.liquidOk).toBe(true)
    expect(c.blockOk).toBe(false)
    expect(c.done).toBe(false)
    expect(c.liquidLine).toContain('水 1.00 N')
    expect(c.liquidLine).toContain('酒精 0.80 N')
    expect(c.liquidLine).toContain('盐水 1.10 N')
  })
  it('2 组（1 种液体 2 种物块）→ 还差 1 组', () => {
    const c = concludeVerify([rec('alu100', 'water'), rec('alu150', 'water')])
    expect(c.okCount).toBe(2)
    expect(c.blockOk).toBe(true)
    expect(c.liquidOk).toBe(false)
    expect(c.done).toBe(false)
    expect(c.hint).toContain('还要 1 组')
  })
  it('3 组：水·铝块 + 酒精·铝块 + 水·铁块 → done，三条文案齐全', () => {
    const c = concludeVerify([rec('alu100', 'water'), rec('alu100', 'alcohol'), rec('iron50', 'water')])
    expect(c.done).toBe(true)
    expect(c.badCount).toBe(0)
    expect(c.okText).toContain('3 组')
    expect(c.blockLine).toContain('铝块(100 cm³) 1.00 N')
    expect(c.blockLine).toContain('铁块(50 cm³) 0.50 N')
    expect(c.summary).toContain('F浮 = G排')
  })
  it('⚠ 未装满记录不计入 okCount，并在 badNote 里点明', () => {
    const c0 = concludeVerify([rec('alu100', 'water', false)])
    expect(c0.okCount).toBe(0)
    expect(c0.badCount).toBe(1)
    expect(c0.done).toBe(false)
    expect(c0.hint).toContain('未装满')
    const c1 = concludeVerify([
      rec('alu100', 'water', false),
      rec('alu100', 'water'), rec('alu100', 'alcohol'), rec('iron50', 'water'),
    ])
    expect(c1.done).toBe(true)
    expect(c1.badCount).toBe(1)
    expect(c1.badNote).toContain('1 组')
    expect(c1.badNote).toContain('偏小')
  })
})

describe('文案格式', () => {
  it('formatN 两位小数、空值 —', () => {
    expect(formatN(2.7)).toBe('2.70 N')
    expect(formatN(1)).toBe('1.00 N')
    expect(formatN(null)).toBe('—')
  })
  it('formatCm3 整数不带小数、非整数 1 位', () => {
    expect(formatCm3(100)).toBe('100 cm³')
    expect(formatCm3(60)).toBe('60 cm³')
    expect(formatCm3(37.5)).toBe('37.5 cm³')
  })
  it('formatGPerCm3：1000→1.0、800→0.8、1100→1.1', () => {
    expect(formatGPerCm3(1000)).toBe('1.0 g/cm³')
    expect(formatGPerCm3(800)).toBe('0.8 g/cm³')
    expect(formatGPerCm3(1100)).toBe('1.1 g/cm³')
  })
})