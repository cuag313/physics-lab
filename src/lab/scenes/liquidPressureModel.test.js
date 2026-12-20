import { describe, it, expect } from 'vitest'
import {
  G, RHO_MANOMETER, LIQUID_LEVEL_CM, DEPTH_MAX_CM, DEPTH_MIN_CM, LIQUIDS, LIQUID_IDS,
  liquidOf, DIRS, DIR_IDS, dirOf, clampDepth, pressurePa, manometerDiffCm, manometerDevCm,
  formatPa, formatCm, formatRho, recordKey, makeRecord, findRecord, concludeFromRecords,
  DEPTH_TEXT, DIR_TEXT, DENSITY_TEXT, SUMMARY_TEXT,
} from './liquidPressureModel.js'

describe('liquidPressureModel — 常量与器材口径', () => {
  it('g = 10 N/kg，U形管内是染红的水（1.0×10³ kg/m³）', () => {
    expect(G).toBe(10)
    expect(RHO_MANOMETER).toBe(1000)
  })

  it('烧杯 500 mL（Ø8.5 × 高 11.0 cm）：液深 8.5 cm，探头最深 6.0 cm（水平圆盒下缘 7.7 cm，距杯底 0.8 cm 不触底）', () => {
    expect(LIQUID_LEVEL_CM).toBe(8.5)
    expect(DEPTH_MAX_CM).toBe(6.0)
    expect(DEPTH_MAX_CM + 1.7).toBeCloseTo(7.7, 9)
    expect(LIQUID_LEVEL_CM - (DEPTH_MAX_CM + 1.7)).toBeCloseTo(0.8, 9)
    const vol = Math.PI * 4.25 * 4.25 * LIQUID_LEVEL_CM
    expect(vol).toBeGreaterThan(450)
    expect(vol).toBeLessThan(500)
  })

  it('三种液体：水 1000 / 盐水 1100 / 酒精 800 kg/m³', () => {
    expect(LIQUIDS.map((l) => l.id)).toEqual(['water', 'saltwater', 'alcohol'])
    expect(liquidOf('water')).toEqual({ id: 'water', name: '水', rho: 1000 })
    expect(liquidOf('saltwater')).toEqual({ id: 'saltwater', name: '盐水', rho: 1100 })
    expect(liquidOf('alcohol')).toEqual({ id: 'alcohol', name: '酒精', rho: 800 })
    expect(liquidOf('mercury')).toBeNull()
    expect(LIQUID_IDS).toEqual(['water', 'saltwater', 'alcohol'])
  })

  it('四个朝向：朝下 / 朝上 / 朝左 / 朝右', () => {
    expect(DIRS.map((d) => d.id)).toEqual(['down', 'up', 'left', 'right'])
    expect(DIRS.map((d) => d.name)).toEqual(['朝下', '朝上', '朝左', '朝右'])
    expect(dirOf('left').name).toBe('朝左')
    expect(dirOf('xx')).toBeNull()
    expect(DIR_IDS).toHaveLength(4)
  })
})

describe('liquidPressureModel — p = ρgh', () => {
  it('水：h = 2.0 / 4.0 / 6.0 cm → 200 / 400 / 600 Pa', () => {
    expect(pressurePa('water', 2.0)).toBeCloseTo(200, 9)
    expect(pressurePa('water', 4.0)).toBeCloseTo(400, 9)
    expect(pressurePa('water', 6.0)).toBeCloseTo(600, 9)
  })

  it('盐水：220 / 440 / 660 Pa；酒精：160 / 320 / 480 Pa', () => {
    expect(pressurePa('saltwater', 2.0)).toBeCloseTo(220, 9)
    expect(pressurePa('saltwater', 4.0)).toBeCloseTo(440, 9)
    expect(pressurePa('saltwater', 6.0)).toBeCloseTo(660, 9)
    expect(pressurePa('alcohol', 2.0)).toBeCloseTo(160, 9)
    expect(pressurePa('alcohol', 4.0)).toBeCloseTo(320, 9)
    expect(pressurePa('alcohol', 6.0)).toBeCloseTo(480, 9)
  })

  it('最大深度 6.0 cm：水 600 Pa、盐水 660 Pa、酒精 480 Pa', () => {
    expect(pressurePa('water', 6.0)).toBeCloseTo(600, 9)
    expect(pressurePa('saltwater', 6.0)).toBeCloseTo(660, 9)
    expect(pressurePa('alcohol', 6.0)).toBeCloseTo(480, 9)
  })

  it('与深度成正比（4.0 cm 是 2.0 cm 的 2 倍）；与液体密度成正比（同深度 盐水/水 = 1.1）', () => {
    expect(pressurePa('water', 4.0)).toBeCloseTo(2 * pressurePa('water', 2.0), 9)
    expect(pressurePa('saltwater', 4.0) / pressurePa('water', 4.0)).toBeCloseTo(1.1, 9)
    expect(pressurePa('alcohol', 4.0) / pressurePa('water', 4.0)).toBeCloseTo(0.8, 9)
  })

  it('非法输入：未知液体 / 非数字深度 → null', () => {
    expect(pressurePa('mercury', 4)).toBeNull()
    expect(pressurePa('water', 'abc')).toBeNull()
    expect(pressurePa('water', NaN)).toBeNull()
    expect(pressurePa('water', 0)).toBeCloseTo(0, 9)
  })

  it('深度夹紧到 [0, 6.0] cm：负值 → 0，超深 → 6.0，保留 0.1 cm', () => {
    expect(DEPTH_MIN_CM).toBe(0)
    expect(clampDepth(-3)).toBe(0)
    expect(clampDepth(9)).toBe(6.0)
    expect(clampDepth(6.06)).toBe(6.0)
    expect(clampDepth(2.04)).toBe(2.0)
    expect(clampDepth(2.06)).toBe(2.1)
    expect(clampDepth('abc')).toBe(0)
    expect(pressurePa('water', 99)).toBeCloseTo(600, 9)
  })
})

describe('liquidPressureModel — U形管高度差 Δh', () => {
  it('Δh = (ρ液/ρ水)·h：水 = h、盐水 = 1.1h、酒精 = 0.8h', () => {
    expect(manometerDiffCm('water', 2.0)).toBeCloseTo(2.0, 9)
    expect(manometerDiffCm('water', 4.0)).toBeCloseTo(4.0, 9)
    expect(manometerDiffCm('saltwater', 4.0)).toBeCloseTo(4.4, 9)
    expect(manometerDiffCm('alcohol', 4.0)).toBeCloseTo(3.2, 9)
    expect(manometerDiffCm('saltwater', 6.0)).toBeCloseTo(6.6, 9)
    expect(manometerDiffCm('alcohol', 6.0)).toBeCloseTo(4.8, 9)
  })

  it('最大 Δh = 盐水 6.0 cm → 6.6 cm（刻度板 ±15 cm 量程内）', () => {
    expect(manometerDiffCm('saltwater', 6.0)).toBeCloseTo(6.6, 9)
    expect(manometerDiffCm('water', 6.0)).toBeCloseTo(6.0, 9)
    expect(manometerDiffCm('alcohol', 6.0)).toBeCloseTo(4.8, 9)
    expect(manometerDiffCm('water', 6.0)).toBeLessThan(15)
  })

  it('Δh 与 p 同比例：p = 400 Pa → Δh = 4.0 cm（同一支压强计）', () => {
    expect(manometerDiffCm('water', 4.0)).toBeCloseTo(
      (pressurePa('water', 4.0) / (RHO_MANOMETER * G)) * 100, 12,
    )
  })

  it('左管下降 = 右管上升 = Δh/2；两侧之和 = Δh', () => {
    const d = manometerDevCm('saltwater', 4.0)
    expect(d.diffCm).toBeCloseTo(4.4, 9)
    expect(d.dropCm).toBeCloseTo(2.2, 9)
    expect(d.riseCm).toBeCloseTo(2.2, 9)
    expect(d.dropCm + d.riseCm).toBeCloseTo(d.diffCm, 12)
  })

  it('未浸入（h = 0）：Δh = 0，两管相平；非法液体 → null', () => {
    expect(manometerDiffCm('water', 0)).toBeCloseTo(0, 9)
    expect(manometerDevCm('water', 0)).toEqual({ diffCm: 0, dropCm: 0, riseCm: 0 })
    expect(manometerDiffCm('oil', 4)).toBeNull()
    expect(manometerDevCm('oil', 4)).toBeNull()
  })
})

describe('liquidPressureModel — 格式化', () => {
  it('formatPa：整数不带小数，null → —', () => {
    expect(formatPa(200)).toBe('200 Pa')
    expect(formatPa(715)).toBe('715 Pa')
    expect(formatPa(12.5)).toBe('12.5 Pa')
    expect(formatPa(null)).toBe('—')
  })

  it('formatCm：1 位小数', () => {
    expect(formatCm(4)).toBe('4.0 cm')
    expect(formatCm(7.15)).toBe('7.2 cm')
    expect(formatCm(0)).toBe('0.0 cm')
    expect(formatCm(null)).toBe('—')
  })

  it('formatRho：1.0×10³ kg/m³ 形式', () => {
    expect(formatRho(1000)).toBe('1.0×10³ kg/m³')
    expect(formatRho(1100)).toBe('1.1×10³ kg/m³')
    expect(formatRho(800)).toBe('0.8×10³ kg/m³')
    expect(formatRho(null)).toBe('—')
  })
})

describe('liquidPressureModel — 记录', () => {
  it('makeRecord：液体/朝向非法或未浸入（h = 0）→ null', () => {
    expect(makeRecord('mercury', 4, 'down')).toBeNull()
    expect(makeRecord('water', 4, 'diag')).toBeNull()
    expect(makeRecord('water', 0, 'down')).toBeNull()
    expect(makeRecord('water', -1, 'down')).toBeNull()
  })

  it('makeRecord：字段齐全，key = 液体:深度:朝向', () => {
    const r = makeRecord('saltwater', 4.0, 'left')
    expect(r).toMatchObject({
      key: 'saltwater:4.0:left',
      liquidId: 'saltwater',
      liquidName: '盐水',
      rhoKgM3: 1100,
      depthCm: 4.0,
      dirId: 'left',
      dirName: '朝左',
    })
    expect(r.pressurePa).toBeCloseTo(440, 9)
    expect(r.diffCm).toBeCloseTo(4.4, 9)
    expect(recordKey('water', 2, 'up')).toBe('water:2.0:up')
  })

  it('朝向不影响压强与 Δh：同一液体同一深度，四个朝向读数完全相同', () => {
    const rs = DIR_IDS.map((d) => makeRecord('water', 4.0, d))
    expect(new Set(rs.map((r) => r.pressurePa)).size).toBe(1)
    expect(new Set(rs.map((r) => r.diffCm)).size).toBe(1)
    expect(rs[0].pressurePa).toBeCloseTo(400, 9)
    expect(rs[0].diffCm).toBeCloseTo(4.0, 9)
    expect(new Set(rs.map((r) => r.key)).size).toBe(4)
  })

  it('findRecord 按去重键查找', () => {
    const rs = [makeRecord('water', 2.0, 'down'), makeRecord('water', 4.0, 'down')]
    expect(findRecord(rs, 'water', 4.0, 'down').depthCm).toBe(4.0)
    expect(findRecord(rs, 'water', 4.0, 'up')).toBeNull()
    expect(findRecord(rs, 'saltwater', 4.0, 'down')).toBeNull()
  })
})

describe('liquidPressureModel — 引导式结论', () => {
  it('无记录：一条结论都没有，hint 指向深度', () => {
    const c = concludeFromRecords([])
    expect(c.depthOk).toBe(false)
    expect(c.dirOk).toBe(false)
    expect(c.densityOk).toBe(false)
    expect(c.done).toBe(false)
    expect(c.hint).toContain('深度')
  })

  it('只测了深度（水、朝下、2.0/4.0/6.0 cm）：仅 depthOk', () => {
    const c = concludeFromRecords([
      makeRecord('water', 2.0, 'down'), makeRecord('water', 4.0, 'down'), makeRecord('water', 6.0, 'down'),
    ])
    expect(c.depthOk).toBe(true)
    expect(c.dirOk).toBe(false)
    expect(c.densityOk).toBe(false)
    expect(c.done).toBe(false)
    expect(c.hint).toContain('方向')
  })

  it('只测了方向（水、4.0 cm、朝下/朝上/朝左/朝右）：仅 dirOk', () => {
    const c = concludeFromRecords(DIR_IDS.map((d) => makeRecord('water', 4.0, d)))
    expect(c.depthOk).toBe(false)
    expect(c.dirOk).toBe(true)
    expect(c.densityOk).toBe(false)
    expect(c.hint).toContain('深度')
  })

  it('只测了密度（4.0 cm 朝下，酒精/水/盐水）：仅 densityOk', () => {
    const c = concludeFromRecords([
      makeRecord('alcohol', 4.0, 'down'), makeRecord('water', 4.0, 'down'), makeRecord('saltwater', 4.0, 'down'),
    ])
    expect(c.depthOk).toBe(false)
    expect(c.dirOk).toBe(false)
    expect(c.densityOk).toBe(true)
    expect(c.done).toBe(false)
    expect(c.hint).toContain('深度')
  })

  it('深度对比必须同种液体 + 同一朝向（水朝下 2.0 与水朝上 4.0 不算）', () => {
    const c = concludeFromRecords([makeRecord('water', 2.0, 'down'), makeRecord('water', 4.0, 'up')])
    expect(c.depthOk).toBe(false)
    expect(c.dirOk).toBe(false)
  })

  it('方向对比必须同一液体 + 同一深度（水 4.0 朝下 与 水 6.0 朝上 不算）', () => {
    const c = concludeFromRecords([makeRecord('water', 4.0, 'down'), makeRecord('water', 6.0, 'up')])
    expect(c.dirOk).toBe(false)
  })

  it('密度对比必须同一深度 + 同一朝向（酒精 2.0 与水 4.0 不算）', () => {
    const c = concludeFromRecords([makeRecord('alcohol', 2.0, 'down'), makeRecord('water', 4.0, 'down')])
    expect(c.densityOk).toBe(false)
  })

  it('三类对比齐全 → done，hint 为空，三条结论文案齐全', () => {
    const c = concludeFromRecords([
      makeRecord('water', 2.0, 'down'), makeRecord('water', 4.0, 'down'), makeRecord('water', 6.0, 'down'),
      makeRecord('water', 4.0, 'up'), makeRecord('water', 4.0, 'left'), makeRecord('water', 4.0, 'right'),
      makeRecord('alcohol', 4.0, 'down'), makeRecord('saltwater', 4.0, 'down'),
    ])
    expect(c.depthOk).toBe(true)
    expect(c.dirOk).toBe(true)
    expect(c.densityOk).toBe(true)
    expect(c.done).toBe(true)
    expect(c.hint).toBe('')
    expect(c.depthText).toBe(DEPTH_TEXT)
    expect(c.dirText).toBe(DIR_TEXT)
    expect(c.densityText).toBe(DENSITY_TEXT)
    expect(c.summary).toBe(SUMMARY_TEXT)
  })

  it('密度对比里密度大的 Δh 必然大（盐水 > 水 > 酒精）', () => {
    const c = concludeFromRecords([
      makeRecord('saltwater', 4.0, 'down'), makeRecord('water', 4.0, 'down'), makeRecord('alcohol', 4.0, 'down'),
    ])
    expect(c.densityOk).toBe(true)
  })

  it('两条齐全（深度 + 方向）→ hint 指向液体密度', () => {
    const c = concludeFromRecords([
      makeRecord('water', 2.0, 'down'), makeRecord('water', 4.0, 'down'),
      makeRecord('water', 4.0, 'up'), makeRecord('water', 4.0, 'left'), makeRecord('water', 4.0, 'right'),
    ])
    expect(c.depthOk).toBe(true)
    expect(c.dirOk).toBe(true)
    expect(c.densityOk).toBe(false)
    expect(c.done).toBe(false)
    expect(c.hint).toContain('液体密度')
  })
})