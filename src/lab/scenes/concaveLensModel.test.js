import { describe, it, expect } from 'vitest'
import {
  FOCAL_CM, imageOf, imageDistance, snapU, snapVS, canRecord, recordRow, CONCAVE_IMAGE_LABEL, CONCAVE_CONCLUSION,
} from './concaveLensModel'

describe('concaveLensModel 凹透镜成像规律', () => {
  it('焦距 f = 10 cm，物距范围 6~45 cm 按 0.5 吸附', () => {
    expect(FOCAL_CM).toBe(10)
    expect(snapU(5)).toBe(6)
    expect(snapU(60)).toBe(45)
    expect(snapU(19.8)).toBe(20)
    expect(snapVS(0)).toBe(2)
  })

  it('任意物距都成正立、缩小的虚像（v < 0，m < 1）', () => {
    for (const u of [6, 10, 15, 20, 30, 45]) {
      const im = imageOf(u)
      expect(im.kind).toBe('virtual')
      expect(im.v).toBeLessThan(0)
      expect(im.inverted).toBe(false)
      expect(im.m).toBeGreaterThan(0)
      expect(im.m).toBeLessThan(1)
    }
  })

  it('薄透镜公式 1/u + 1/v = −1/f：u=30 → v=−7.5 cm，m=0.25', () => {
    const im = imageOf(30)
    expect(im.v).toBeCloseTo(-7.5, 6)
    expect(im.m).toBeCloseTo(0.25, 6)
    expect(1 / 30 + 1 / im.v).toBeCloseTo(-1 / 10, 6)
  })

  it('像总在焦距以内（|v| < f）且在物与透镜之间（|v| < u）', () => {
    for (const u of [6, 9, 14.5, 20, 33, 45]) {
      const im = imageOf(u)
      expect(Math.abs(im.v)).toBeLessThan(FOCAL_CM)
      expect(Math.abs(im.v)).toBeLessThan(u)
    }
  })

  it('物距减小 → 像距减小、像变大但仍比物小（物近像近像变大）', () => {
    const a = imageOf(30)
    const b = imageOf(15)
    const c = imageOf(6)
    expect(Math.abs(a.v)).toBeGreaterThan(Math.abs(b.v))
    expect(Math.abs(b.v)).toBeGreaterThan(Math.abs(c.v))
    expect(a.m).toBeLessThan(b.m)
    expect(b.m).toBeLessThan(c.m)
    expect(c.m).toBeLessThan(1)
  })

  it('结论句写的是「物距减小，像距减小，像变大」而不是「像变小」', () => {
    expect(CONCAVE_CONCLUSION).toContain('像变大')
    expect(CONCAVE_CONCLUSION).not.toContain('像变小（物近')
  })

  it('u=15 → |v|=6.0 cm、m=0.40；u=6 → |v|=3.75 cm（读数 3.8）', () => {
    expect(imageDistance(15)).toBe(6)
    expect(imageOf(15).m).toBeCloseTo(0.4, 6)
    expect(imageOf(6).v).toBeCloseTo(-3.75, 6)
    expect(imageDistance(6)).toBe(3.8)
  })

  it('光屏没试过不能记录；同物距不能重复记录；最多 3 组', () => {
    expect(canRecord(30, [], false)).toBe(false)
    expect(canRecord(30, [], true)).toBe(true)
    expect(canRecord(30, [{ u: 30 }], true)).toBe(false)
    expect(canRecord(20, [{ u: 30 }], true)).toBe(true)
    expect(canRecord(12, [{ u: 30 }, { u: 20 }, { u: 12.5 }], true)).toBe(false)
  })

  it('recordRow 记录 u、|v|、m 与固定性质「正立、缩小的虚像」', () => {
    const r = recordRow(1, 30)
    expect(r).toMatchObject({ no: 1, u: 30, v: 7.5, m: 0.25, label: CONCAVE_IMAGE_LABEL })
  })

  it('结论句同时包含「发散」「虚焦点」「正立、缩小的虚像」「光屏承接不到」「近视眼镜」', () => {
    for (const k of ['发散', '虚焦点', '正立、缩小的虚像', '光屏承接不到', '近视眼镜']) {
      expect(CONCAVE_CONCLUSION).toContain(k)
    }
  })
})