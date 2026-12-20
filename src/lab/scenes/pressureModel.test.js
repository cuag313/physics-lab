import { describe, it, expect } from 'vitest'
import {
  G, TABLE, HOOK, WEIGHT_MAX, SPONGE, SPONGE_K_CM_PER_PA, INDENT_MAX_CM,
  ORIENTS, ORIENT_IDS, LEGS_AREA_CM2, TOP_AREA_CM2,
  clampWeights, orientOf, contactAreaCm2, contactAreaM2, forceN,
  pressurePa, indentCm, formatPa, formatArea, formatForce, formatIndent,
  recordKey, makeRecord, findRecord, compareArea, compareForce,
  concludeFromRecords, CONCL_AREA, CONCL_FORCE, CONCL_SUMMARY,
} from './pressureModel'

describe('pressureModel · 器材口径与几何', () => {
  it('小桌重 2.0 N（200 g）、钩码 0.5 N/只（50 g），g = 10 N/kg', () => {
    expect(G).toBe(10)
    expect(TABLE.massKg).toBe(0.2)
    expect(TABLE.weightN).toBe(2.0)
    expect(HOOK.massKg).toBe(0.05)
    expect(HOOK.weightN).toBe(0.5)
    expect(TABLE.weightN).toBeCloseTo(TABLE.massKg * G, 9)
    expect(HOOK.weightN).toBeCloseTo(HOOK.massKg * G, 9)
  })

  it('正放受力面积 = 4 条桌腿截面之和 4.0 cm²；倒放 = 桌面面积 64.0 cm²', () => {
    expect(LEGS_AREA_CM2).toBe(4.0)
    expect(TOP_AREA_CM2).toBe(64.0)
    expect(contactAreaCm2('legs')).toBe(4.0)
    expect(contactAreaCm2('top')).toBe(64.0)
    expect(contactAreaM2('legs')).toBeCloseTo(4.0e-4, 12)
    expect(contactAreaM2('top')).toBeCloseTo(64.0e-4, 12)
  })

  it('桌腿几何自洽：4 条腿在桌面四角之内，且倒放时腿间净宽容得下 2 只并排钩码', () => {
    const corner = TABLE.legInsetCm + TABLE.legCm
    expect(corner).toBeLessThan(TABLE.topCm / 2)
    const innerWidth = (TABLE.topCm - 2 * corner) * 9 // px @ PPC 9
    expect(innerWidth).toBeGreaterThanOrEqual(2 * HOOK.diaCm * 9 - 0.5) // 46.8 px
    // 桌面 8 cm 上也能并排放 2 只钩码
    expect(TABLE.topCm).toBeGreaterThan(2 * HOOK.diaCm)
  })

  it('海绵 24×16×6 cm；凹陷上限 3.00 cm 不超过桌腿长 4 cm（桌面不没入海绵）', () => {
    expect(SPONGE).toEqual({ lCm: 24, wCm: 16, hCm: 6 })
    expect(INDENT_MAX_CM).toBe(3.0)
    expect(INDENT_MAX_CM).toBeLessThanOrEqual(TABLE.legHCm * 0.75 + 1e-9)
    expect(INDENT_MAX_CM).toBeLessThan(SPONGE.hCm)
    expect(SPONGE_K_CM_PER_PA).toBeCloseTo(0.0004, 12)
  })

  it('ORIENTS 两条：正放 legs、倒放 top', () => {
    expect(ORIENT_IDS).toEqual(['legs', 'top'])
    expect(ORIENTS.map((o) => o.name)).toEqual(['正放', '倒放'])
    expect(orientOf('legs').pose).toBe('四腿朝下')
    expect(orientOf('top').pose).toBe('桌面朝下')
    expect(orientOf('xx')).toBeNull()
  })

  it('clampWeights 保护越界与非数字', () => {
    expect(clampWeights(-3)).toBe(0)
    expect(clampWeights(0)).toBe(0)
    expect(clampWeights(1)).toBe(1)
    expect(clampWeights(2)).toBe(2)
    expect(clampWeights(9)).toBe(WEIGHT_MAX)
    expect(clampWeights('abc')).toBe(0)
    expect(clampWeights(undefined)).toBe(0)
  })
})

describe('pressureModel · 压力 / 压强 / 凹陷深度', () => {
  it('压力 F = 2.0 / 2.5 / 3.0 N（0/1/2 只钩码），越界夹紧', () => {
    expect(forceN(0)).toBeCloseTo(2.0, 9)
    expect(forceN(1)).toBeCloseTo(2.5, 9)
    expect(forceN(2)).toBeCloseTo(3.0, 9)
    expect(forceN(-1)).toBeCloseTo(2.0, 9)
    expect(forceN(5)).toBeCloseTo(3.0, 9)
  })

  it('正放压强 5000 / 6250 / 7500 Pa（手算 p = F / 4e-4）', () => {
    expect(pressurePa('legs', 0)).toBeCloseTo(5000, 6)
    expect(pressurePa('legs', 1)).toBeCloseTo(6250, 6)
    expect(pressurePa('legs', 2)).toBeCloseTo(7500, 6)
  })

  it('倒放压强 312.5 / 390.625 / 468.75 Pa（手算 p = F / 64e-4）', () => {
    expect(pressurePa('top', 0)).toBeCloseTo(312.5, 6)
    expect(pressurePa('top', 1)).toBeCloseTo(390.625, 6)
    expect(pressurePa('top', 2)).toBeCloseTo(468.75, 6)
  })

  it('同一压力下正放压强恰好是倒放的 16 倍（面积 64/4）', () => {
    for (let w = 0; w <= WEIGHT_MAX; w++) {
      const ratio = pressurePa('legs', w) / pressurePa('top', w)
      expect(ratio).toBeCloseTo(16, 9)
    }
  })

  it('压强随压力单调增大、随受力面积增大而减小', () => {
    for (const id of ORIENT_IDS) {
      expect(pressurePa(id, 1)).toBeGreaterThan(pressurePa(id, 0))
      expect(pressurePa(id, 2)).toBeGreaterThan(pressurePa(id, 1))
    }
    for (let w = 0; w <= WEIGHT_MAX; w++) {
      expect(pressurePa('legs', w)).toBeGreaterThan(pressurePa('top', w))
    }
  })

  it('凹陷深度 = k·p：正放 2.00 / 2.50 / 3.00 cm（最大时四腿仍露 1 cm）', () => {
    expect(indentCm('legs', 0)).toBeCloseTo(2.0, 9)
    expect(indentCm('legs', 1)).toBeCloseTo(2.5, 9)
    expect(indentCm('legs', 2)).toBeCloseTo(3.0, 9)
    expect(TABLE.legHCm - indentCm('legs', 2)).toBeCloseTo(1.0, 9)
  })

  it('凹陷深度：倒放 0.125 / 0.15625 / 0.1875 cm（很浅，与真实观感一致）', () => {
    expect(indentCm('top', 0)).toBeCloseTo(0.125, 9)
    expect(indentCm('top', 1)).toBeCloseTo(0.15625, 9)
    expect(indentCm('top', 2)).toBeCloseTo(0.1875, 9)
  })

  it('凹陷深度随压力单调增、随面积增大而减小，且从不超过上限/海绵厚度', () => {
    for (const id of ORIENT_IDS) {
      const d = [0, 1, 2].map((w) => indentCm(id, w))
      expect(d[1]).toBeGreaterThan(d[0])
      expect(d[2]).toBeGreaterThan(d[1])
      for (const v of d) {
        expect(v).toBeGreaterThan(0)
        expect(v).toBeLessThanOrEqual(INDENT_MAX_CM)
        expect(v).toBeLessThan(SPONGE.hCm)
      }
    }
    for (let w = 0; w <= WEIGHT_MAX; w++) {
      expect(indentCm('legs', w)).toBeGreaterThan(indentCm('top', w))
    }
  })

  it('不存在的朝向：面积/压强/凹陷均返回 null', () => {
    expect(contactAreaCm2('side')).toBeNull()
    expect(contactAreaM2('side')).toBeNull()
    expect(pressurePa('side', 0)).toBeNull()
    expect(indentCm('side', 0)).toBeNull()
  })
})

describe('pressureModel · 格式化', () => {
  it('formatPa：<1000 Pa 用 Pa（1 位小数），≥1000 Pa 用 kPa（2 位小数）', () => {
    expect(formatPa(312.5)).toBe('312.5 Pa')
    expect(formatPa(468.75)).toBe('468.8 Pa')
    expect(formatPa(5000)).toBe('5.00 kPa')
    expect(formatPa(6250)).toBe('6.25 kPa')
    expect(formatPa(7500)).toBe('7.50 kPa')
    expect(formatPa(999.94)).toBe('999.9 Pa')
    expect(formatPa(1000)).toBe('1.00 kPa')
    expect(formatPa(null)).toBe('—')
  })

  it('formatArea / formatForce / formatIndent', () => {
    expect(formatArea(4)).toBe('4.0 cm²')
    expect(formatArea(64)).toBe('64.0 cm²')
    expect(formatArea(null)).toBe('—')
    expect(formatForce(2.5)).toBe('2.5 N')
    expect(formatIndent(3)).toBe('3.00 cm')
    expect(formatIndent(0.125)).toBe('0.13 cm')
    expect(formatIndent(0.15625)).toBe('0.16 cm')
    expect(formatIndent(0.1875)).toBe('0.19 cm')
    expect(formatIndent(null)).toBe('—')
  })
})

describe('pressureModel · 记录与结论判定', () => {
  it('recordKey / makeRecord 字段完整且口径一致', () => {
    expect(recordKey('legs', 1)).toBe('legs:1')
    expect(recordKey('top', 99)).toBe('top:2')
    const r = makeRecord('legs', 1)
    expect(r).toMatchObject({
      key: 'legs:1', orientId: 'legs', orientName: '正放', weightCount: 1,
    })
    expect(r.forceN).toBeCloseTo(2.5, 9)
    expect(r.areaCm2).toBe(4.0)
    expect(r.pressurePa).toBeCloseTo(6250, 6)
    expect(r.indentCm).toBeCloseTo(2.5, 9)
    expect(makeRecord('bad', 1)).toBeNull()
  })

  it('findRecord 按 key 查记录', () => {
    const list = [makeRecord('legs', 0), makeRecord('top', 0)]
    expect(findRecord(list, 'top', 0).orientId).toBe('top')
    expect(findRecord(list, 'top', 1)).toBeNull()
  })

  it('compareArea：必须同一砝码数且正放/倒放都有', () => {
    expect(compareArea([]).ok).toBe(false)
    expect(compareArea([makeRecord('legs', 0)]).ok).toBe(false)
    // 砝码数不同 → 压力不同，不能比较受力面积
    expect(compareArea([makeRecord('legs', 0), makeRecord('top', 1)]).ok).toBe(false)
    const ok = compareArea([makeRecord('top', 1), makeRecord('legs', 1)])
    expect(ok.ok).toBe(true)
    expect(ok.weightCount).toBe(1)
    expect(ok.legs.indentCm).toBeGreaterThan(ok.top.indentCm)
  })

  it('compareForce：同一朝向至少两个不同压力，且跨朝向的记录不算', () => {
    expect(compareForce([]).ok).toBe(false)
    expect(compareForce([makeRecord('legs', 0)]).ok).toBe(false)
    // 跨朝向（受力面积不同）不能用来探究压力
    expect(compareForce([makeRecord('legs', 0), makeRecord('top', 1)]).ok).toBe(false)
    const ok = compareForce([makeRecord('legs', 0), makeRecord('legs', 2)])
    expect(ok.ok).toBe(true)
    expect(ok.orientId).toBe('legs')
    expect(ok.rows.map((r) => r.weightCount)).toEqual([0, 2])
  })

  it('concludeFromRecords：空记录 → 两条都没有、给两组对比的引导', () => {
    const c = concludeFromRecords([])
    expect(c.areaOk).toBe(false)
    expect(c.forceOk).toBe(false)
    expect(c.done).toBe(false)
    expect(c.lines).toEqual([])
    expect(c.hint).toContain('受力面积')
    expect(c.hint).toContain('探究压力')
  })

  it('只有正放的 0/1/2 砝码 → 压力结论成立、缺受力面积，并提示缺哪组', () => {
    const c = concludeFromRecords([makeRecord('legs', 0), makeRecord('legs', 1), makeRecord('legs', 2)])
    expect(c.forceOk).toBe(true)
    expect(c.areaOk).toBe(false)
    expect(c.done).toBe(false)
    expect(c.lines).toEqual([`② ${CONCL_FORCE}`])
    expect(c.hint).toContain('受力面积')
  })

  it('只有 1 个砝码的正放+倒放 → 受力面积结论成立、缺压力', () => {
    const c = concludeFromRecords([makeRecord('legs', 1), makeRecord('top', 1)])
    expect(c.areaOk).toBe(true)
    expect(c.forceOk).toBe(false)
    expect(c.done).toBe(false)
    expect(c.lines).toEqual([`① ${CONCL_AREA}`])
    expect(c.hint).toContain('压力')
  })

  it('两条对比都齐（正放 0、正放 1、倒放 1）→ done，两条结论 + 总结论', () => {
    const c = concludeFromRecords([makeRecord('legs', 0), makeRecord('legs', 1), makeRecord('top', 1)])
    expect(c.areaOk).toBe(true)
    expect(c.forceOk).toBe(true)
    expect(c.done).toBe(true)
    expect(c.hint).toBe('')
    expect(c.lines).toEqual([`① ${CONCL_AREA}`, `② ${CONCL_FORCE}`])
    expect(c.summary).toBe(CONCL_SUMMARY)
  })

  it('只测倒放的 0/1 → 同样能得出压力结论（受力面积同为 64 cm²）', () => {
    const c = concludeFromRecords([makeRecord('top', 0), makeRecord('top', 1)])
    expect(c.forceOk).toBe(true)
    expect(c.areaOk).toBe(false)
  })

  it('记录顺序不影响判定（倒序输入仍成立）', () => {
    const c = concludeFromRecords([makeRecord('top', 2), makeRecord('legs', 2), makeRecord('legs', 0)])
    expect(c.areaOk).toBe(true)
    expect(c.forceOk).toBe(true)
    expect(c.done).toBe(true)
  })
})