import { describe, it, expect } from 'vitest'
import {
  SMALL_D_CM, SMALL_AREA_CM2, STROKE_CM, F1_MIN, F1_MAX, F1_DEFAULT, F1_STEP,
  BIG_CYLS, BIG_IDS, BIG_DEFAULT, bigOf, clampF1, ratioOf, pressurePa, outputForceN,
  strokeUpCm, strokeUpMm, workInJ, workOutJ,
  formatPressure, formatN, formatCm, formatMm, formatArea, formatRatio, formatJ,
  recordKey, makeRecord, findRecord, concludeFromRecords,
  FORCE_TEXT, AREA_TEXT, DIST_TEXT, SUMMARY_TEXT,
} from './pascalModel'

describe('pascalModel 常量与面积', () => {
  it('小活塞 Ø3.0 cm，S₁ = π·1.5² ≈ 7.07 cm²', () => {
    expect(SMALL_D_CM).toBe(3)
    expect(SMALL_AREA_CM2).toBeCloseTo(7.068583, 5)
  })

  it('大活塞 Ø6/9/12 cm 面积 28.27 / 63.62 / 113.10 cm²，面积比 4/9/16', () => {
    expect(BIG_CYLS.map((b) => b.id)).toEqual(['d6', 'd9', 'd12'])
    expect(BIG_CYLS[0].areaCm2).toBeCloseTo(28.274334, 5)
    expect(BIG_CYLS[1].areaCm2).toBeCloseTo(63.617251, 5)
    expect(BIG_CYLS[2].areaCm2).toBeCloseTo(113.097336, 5)
    expect(BIG_CYLS.map((b) => b.ratio)).toEqual([4, 9, 16])
    BIG_CYLS.forEach((b) => expect(b.areaCm2 / SMALL_AREA_CM2).toBeCloseTo(b.ratio, 9))
  })

  it('直径 ×2 → 面积 ×4（Ø6→Ø12）', () => {
    expect(ratioOf('d12') / ratioOf('d6')).toBeCloseTo(4, 9)
  })

  it('bigOf 缺省回退 Ø9；BIG_DEFAULT=d9', () => {
    expect(BIG_DEFAULT).toBe('d9')
    expect(bigOf('nope').id).toBe('d9')
    expect(BIG_IDS).toEqual(['d6', 'd9', 'd12'])
  })
})

describe('pascalModel 公式', () => {
  it('压强 p = F₁/S₁（Pa）：F₁=20 N → 28.29 kPa；5 N → 7.07 kPa；40 N → 56.59 kPa', () => {
    expect(pressurePa(20)).toBeCloseTo(20 / (SMALL_AREA_CM2 * 1e-4), 3)
    expect(formatPressure(pressurePa(20))).toBe('28.29 kPa')
    expect(formatPressure(pressurePa(5))).toBe('7.07 kPa')
    expect(formatPressure(pressurePa(40))).toBe('56.59 kPa')
  })

  it('F₂ = F₁·S₂/S₁：F₁=20 → Ø6 80 N / Ø9 180 N / Ø12 320 N', () => {
    expect(outputForceN(20, 'd6')).toBe(80)
    expect(outputForceN(20, 'd9')).toBe(180)
    expect(outputForceN(20, 'd12')).toBe(320)
    expect(outputForceN(5, 'd6')).toBe(20)
    expect(outputForceN(40, 'd12')).toBe(640)
  })

  it('p₁ = p₂ = F₂/S₂（单位换算一致）', () => {
    const f1 = 15
    const p1 = pressurePa(f1)
    for (const id of BIG_IDS) {
      const b = bigOf(id)
      const p2 = outputForceN(f1, id) / (b.areaCm2 * 1e-4)
      expect(p2).toBeCloseTo(p1, 6)
    }
  })

  it('行程 Δh₂ = Δh₁·S₁/S₂：Ø6 10.0 mm、Ø9 4.4 mm、Ø12 2.5 mm', () => {
    expect(STROKE_CM).toBe(4)
    expect(strokeUpCm('d6')).toBeCloseTo(1.0, 9)
    expect(strokeUpCm('d9')).toBeCloseTo(4 / 9, 9)
    expect(strokeUpCm('d12')).toBeCloseTo(0.25, 9)
    expect(formatMm(strokeUpMm('d6'))).toBe('10.0 mm')
    expect(formatMm(strokeUpMm('d9'))).toBe('4.4 mm')
    expect(formatMm(strokeUpMm('d12'))).toBe('2.5 mm')
  })

  it('体积守恒 S₁Δh₁ = S₂Δh₂ 且与 F₁ 无关', () => {
    for (const id of BIG_IDS) {
      const b = bigOf(id)
      expect(SMALL_AREA_CM2 * STROKE_CM).toBeCloseTo(b.areaCm2 * strokeUpCm(id), 6)
      expect(strokeUpCm(id)).toBe(strokeUpCm(id))
    }
  })

  it('功：W₁ = F₁Δh₁ = 0.2–1.6 J，W₁ = W₂（省力不省功）', () => {
    expect(workInJ(20)).toBeCloseTo(0.8, 9)
    expect(formatJ(workInJ(20))).toBe('0.80 J')
    expect(formatJ(workInJ(5))).toBe('0.20 J')
    expect(formatJ(workInJ(40))).toBe('1.60 J')
    for (const f of [5, 10, 20, 40]) {
      for (const id of BIG_IDS) {
        expect(workOutJ(f, id)).toBeCloseTo(workInJ(f), 9)
      }
    }
  })

  it('单调性：同一装置 F₁ 越大 F₂ 越大；同一 F₁ 面积比越大 F₂ 越大、Δh₂ 越小', () => {
    expect(outputForceN(30, 'd9')).toBeGreaterThan(outputForceN(10, 'd9'))
    const fs = BIG_IDS.map((id) => outputForceN(20, id))
    expect(fs[0]).toBeLessThan(fs[1])
    expect(fs[1]).toBeLessThan(fs[2])
    const ds = BIG_IDS.map((id) => strokeUpMm(id))
    expect(ds[0]).toBeGreaterThan(ds[1])
    expect(ds[1]).toBeGreaterThan(ds[2])
  })
})

describe('pascalModel clampF1 与格式化', () => {
  it('clampF1：越界夹紧、按步进 5 取整、非数字回退默认 20', () => {
    expect(F1_MIN).toBe(5)
    expect(F1_MAX).toBe(40)
    expect(F1_STEP).toBe(5)
    expect(F1_DEFAULT).toBe(20)
    expect(clampF1(0)).toBe(5)
    expect(clampF1(-10)).toBe(5)
    expect(clampF1(100)).toBe(40)
    expect(clampF1(17)).toBe(15)
    expect(clampF1(18)).toBe(20)
    expect(clampF1('abc')).toBe(20)
    expect(clampF1(NaN)).toBe(20)
  })

  it('格式化函数', () => {
    expect(formatN(180)).toBe('180 N')
    expect(formatN(22.5)).toBe('22.5 N')
    expect(formatPressure(500)).toBe('500.0 Pa')
    expect(formatPressure(28294.2)).toBe('28.29 kPa')
    expect(formatCm(4)).toBe('4.0 cm')
    expect(formatMm(4.4444)).toBe('4.4 mm')
    expect(formatArea(7.068583)).toBe('7.07 cm²')
    expect(formatRatio(9)).toBe('9')
    expect(formatJ(0.8)).toBe('0.80 J')
    expect(formatPressure(null)).toBe('—')
    expect(formatN(undefined)).toBe('—')
    expect(formatCm(NaN)).toBe('—')
  })
})

describe('pascalModel 记录与结论', () => {
  it('recordKey / makeRecord / findRecord', () => {
    const r = makeRecord('d9', 20)
    expect(r.key).toBe('d9|20')
    expect(r.f2).toBe(180)
    expect(r.dh1Cm).toBe(4)
    expect(r.dh2Mm).toBeCloseTo(4.444444, 5)
    expect(r.w1).toBeCloseTo(0.8, 9)
    expect(r.w2).toBeCloseTo(0.8, 9)
    expect(recordKey('d9', 17)).toBe('d9|15')
    expect(makeRecord('bad', 20).dId).toBe('d9')
    expect(r.bigShort).toBe('Ø9')
    expect(findRecord([r], 'd9', 20)).toBe(r)
    expect(findRecord([r], 'd9', 25)).toBe(null)
  })

  it('空记录：全部未达成，hint 指向压力放大', () => {
    const c = concludeFromRecords([])
    expect(c.done).toBe(false)
    expect(c.forceOk || c.areaOk || c.distOk).toBe(false)
    expect(c.hint).toContain('压力放大')
  })

  it('同一大活塞 2 个不同 F₁ → 压力放大 + 距离/功达成；还缺面积比', () => {
    const recs = [makeRecord('d9', 10), makeRecord('d9', 20)]
    const c = concludeFromRecords(recs)
    expect(c.forceOk).toBe(true)
    expect(c.distOk).toBe(true)
    expect(c.areaOk).toBe(false)
    expect(c.done).toBe(false)
    expect(c.hint).toContain('面积比')
  })

  it('同一 F₁ 两种大活塞 → 面积比达成', () => {
    const recs = [makeRecord('d6', 20), makeRecord('d12', 20)]
    const c = concludeFromRecords(recs)
    expect(c.areaOk).toBe(true)
    expect(c.forceOk).toBe(false)
    expect(c.done).toBe(false)
    expect(c.hint).toContain('压力放大')
  })

  it('同一大活塞但只有 1 个 F₁ → 不满足压力放大；不同 F₁ 不能拼面积比', () => {
    expect(concludeFromRecords([makeRecord('d9', 20)]).forceOk).toBe(false)
    const recs = [makeRecord('d6', 10), makeRecord('d12', 20)]
    const c = concludeFromRecords(recs)
    expect(c.areaOk).toBe(false) // F₁ 不同，不是只改面积
    expect(c.forceOk).toBe(false) // 大活塞不同，不是只改 F₁
    expect(c.done).toBe(false)
  })

  it('三类齐全 → done 与文案', () => {
    const recs = [makeRecord('d9', 10), makeRecord('d9', 20), makeRecord('d6', 20), makeRecord('d12', 20)]
    const c = concludeFromRecords(recs)
    expect(c.forceOk).toBe(true)
    expect(c.areaOk).toBe(true)
    expect(c.distOk).toBe(true)
    expect(c.done).toBe(true)
    expect(c.forceText).toBe(FORCE_TEXT)
    expect(c.areaText).toBe(AREA_TEXT)
    expect(c.distText).toBe(DIST_TEXT)
    expect(c.summary).toBe(SUMMARY_TEXT)
  })

  it('多次按压同组合不产生新记录（同 key 查重）', () => {
    const recs = [makeRecord('d9', 20)]
    expect(findRecord(recs, 'd9', 20)).not.toBe(null)
    const recs2 = Array.from(new Map([...recs, makeRecord('d9', 20)].map((r) => [r.key, r])).values())
    expect(recs2.length).toBe(1)
  })
})