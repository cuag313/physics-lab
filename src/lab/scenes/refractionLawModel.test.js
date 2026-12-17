import { describe, it, expect } from 'vitest'
import {
  N_GLASS, snapI, refract, rText, canRecord, recordRow, isDone,
  REFRACTION_CONCLUSION,
} from './refractionLawModel'

describe('refractionLawModel — 光的折射定律（空气 → 玻璃 n = 1.50）', () => {
  it('snapI：5° 档吸附，范围 0~80', () => {
    expect(snapI(33)).toBe(35)
    expect(snapI(32)).toBe(30)
    expect(snapI(-10)).toBe(0)
    expect(snapI(120)).toBe(80)
    expect(snapI(NaN)).toBe(0)
  })

  it('i = 0：r = 0，传播方向不变，比值无意义为 null', () => {
    const o = refract(0)
    expect(o.r).toBe(0)
    expect(o.ratio).toBe(null)
    expect(rText(0)).toBe('0.0')
  })

  it('i = 30°：r = 19.47°，sin i / sin r = 1.50', () => {
    const o = refract(30)
    expect(o.r).toBeCloseTo(19.471, 2)
    expect(o.ratio).toBeCloseTo(N_GLASS, 6)
    expect(rText(30)).toBe('19.5')
  })

  it('i = 45° / 60°：r 分别约 28.13° / 35.26°', () => {
    expect(refract(45).r).toBeCloseTo(28.126, 2)
    expect(refract(60).r).toBeCloseTo(35.264, 2)
    expect(refract(45).ratio).toBeCloseTo(1.5, 6)
    expect(refract(60).ratio).toBeCloseTo(1.5, 6)
  })

  it('光从空气斜射入玻璃：折射角小于入射角，且入射角增大折射角也增大', () => {
    let prev = -1
    for (let i = 5; i <= 80; i += 5) {
      const { r } = refract(i)
      expect(r).toBeLessThan(i)
      expect(r).toBeGreaterThan(prev)
      prev = r
    }
  })

  it('各入射角下 sin i / sin r 都等于折射率 n（定值）', () => {
    for (let i = 10; i <= 80; i += 10) {
      expect(refract(i).ratio).toBeCloseTo(1.5, 6)
    }
    expect(refract(40, 1.33).ratio).toBeCloseTo(1.33, 6)
    /* 折射率越小偏折越少：同样 40° 入射，水的折射角比玻璃大 */
    expect(refract(40, 1.33).r > refract(40, 1.5).r).toBe(true)
  })

  it('canRecord：必须先打开激光笔，且 i ≥ 5°', () => {
    expect(canRecord(30, [], false)).toBe(false)
    expect(canRecord(0, [], true)).toBe(false)
    expect(canRecord(5, [], true)).toBe(true)
  })

  it('canRecord：同一入射角不能重复记录，满 3 组后不能再记', () => {
    const rows = [recordRow(1, 30), recordRow(2, 45)]
    expect(canRecord(30, rows, true)).toBe(false)
    expect(canRecord(40, rows, true)).toBe(true)
    const full = [recordRow(1, 20), recordRow(2, 40), recordRow(3, 60)]
    expect(canRecord(70, full, true)).toBe(false)
  })

  it('recordRow：r 保留 1 位小数，ratio 保留 2 位小数 = 1.50', () => {
    expect(recordRow(1, 20)).toEqual({ no: 1, i: 20, r: 13.2, ratio: 1.5 })
    expect(recordRow(2, 45)).toEqual({ no: 2, i: 45, r: 28.1, ratio: 1.5 })
    expect(recordRow(3, 60)).toEqual({ no: 3, i: 60, r: 35.3, ratio: 1.5 })
  })

  it('isDone：3 组数据 + 看过垂直入射（i = 0°）', () => {
    const rows = [recordRow(1, 20), recordRow(2, 40), recordRow(3, 60)]
    expect(isDone(rows, false)).toBe(false)
    expect(isDone(rows.slice(0, 2), true)).toBe(false)
    expect(isDone(rows, true)).toBe(true)
    expect(REFRACTION_CONCLUSION).toContain('折射角小于入射角')
    expect(REFRACTION_CONCLUSION).toContain('光路可逆')
  })
})