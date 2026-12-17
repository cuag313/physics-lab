import { describe, it, expect } from 'vitest'
import {
  FOCAL_CM, imageOf, zoneOf, isSharp, canRecord, recordRow, snapU, snapVS, CONVEX_CONCLUSION,
} from './convexLensModel'

describe('convexLensModel 凸透镜成像规律', () => {
  it('u > 2f：u=30 → v=15，倒立缩小实像', () => {
    const im = imageOf(30)
    expect(im.kind).toBe('real')
    expect(im.v).toBeCloseTo(15, 6)
    expect(im.m).toBeCloseTo(0.5, 6)
    expect(im.inverted).toBe(true)
    expect(im.v).toBeLessThan(2 * FOCAL_CM)
    expect(im.v).toBeGreaterThan(FOCAL_CM)
  })

  it('u = 2f：u=20 → v=20，倒立等大实像', () => {
    const im = imageOf(20)
    expect(im.v).toBeCloseTo(20, 6)
    expect(im.m).toBeCloseTo(1, 6)
    expect(im.kind).toBe('real')
  })

  it('f < u < 2f：u=15 → v=30，倒立放大实像', () => {
    const im = imageOf(15)
    expect(im.v).toBeCloseTo(30, 6)
    expect(im.m).toBeCloseTo(2, 6)
    expect(im.v).toBeGreaterThan(2 * FOCAL_CM)
  })

  it('u = f：不成像', () => {
    const im = imageOf(10)
    expect(im.kind).toBe('none')
    expect(im.v).toBe(Infinity)
  })

  it('u < f：u=6 → 虚像 v = -15，正立放大', () => {
    const im = imageOf(6)
    expect(im.kind).toBe('virtual')
    expect(im.v).toBeCloseTo(-15, 6)
    expect(im.m).toBeCloseTo(2.5, 6)
    expect(im.inverted).toBe(false)
  })

  it('区域判定与边界容差', () => {
    expect(zoneOf(30)).toBe('far')
    expect(zoneOf(20)).toBe('twoF')
    expect(zoneOf(19.8)).toBe('twoF')
    expect(zoneOf(15)).toBe('near')
    expect(zoneOf(10)).toBe('atF')
    expect(zoneOf(9.8)).toBe('atF')
    expect(zoneOf(6)).toBe('inside')
  })

  it('光屏清晰与可记录条件', () => {
    expect(isSharp(30, 15)).toBe(true)
    expect(isSharp(30, 15.5)).toBe(true)
    expect(isSharp(30, 16)).toBe(false)
    expect(isSharp(6, 10)).toBe(false)
    expect(isSharp(10, 20)).toBe(false)
    expect(canRecord(30, 15, [])).toBe(true)
    expect(canRecord(30, 12, [])).toBe(false)
    expect(canRecord(30, 15, [{ zone: 'far' }])).toBe(false)
    expect(canRecord(6, 15, [])).toBe(false)
  })

  it('记录数据：u=15 → v=30，标签为倒立放大实像', () => {
    const r = recordRow(1, 15)
    expect(r.u).toBe(15)
    expect(r.v).toBe(30)
    expect(r.zone).toBe('near')
    expect(r.label).toContain('放大')
    expect(r.m).toBeCloseTo(2, 6)
  })

  it('吸附：u ∈ [6,45] 0.5 档；光屏 ∈ [2,47]', () => {
    expect(snapU(15.2)).toBe(15)
    expect(snapU(0)).toBe(6)
    expect(snapU(99)).toBe(45)
    expect(snapVS(30.3)).toBe(30.5)
    expect(snapVS(0)).toBe(2)
    expect(snapVS(99)).toBe(47)
  })

  it('结论包含五个区域的关键词', () => {
    expect(CONVEX_CONCLUSION).toContain('缩小')
    expect(CONVEX_CONCLUSION).toContain('等大')
    expect(CONVEX_CONCLUSION).toContain('放大')
    expect(CONVEX_CONCLUSION).toContain('不成像')
    expect(CONVEX_CONCLUSION).toContain('虚像')
  })
})