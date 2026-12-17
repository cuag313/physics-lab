import { describe, it, expect } from 'vitest'
import {
  N_GLASS, SLAB_D, snapI, refractAt, slabPath, entryPins, snapPin, exitPinPoint,
  nextAngle, canRecord, recordRow, isDone, GLASS_CONCLUSION,
} from './glassRefractionModel'

describe('glassRefractionModel — 测定玻璃折射率（插针法，n = 1.50，d = 4 cm）', () => {
  it('snapI：5° 档吸附，范围 15°~75°', () => {
    expect(snapI(33)).toBe(35)
    expect(snapI(32)).toBe(30)
    expect(snapI(5)).toBe(15)
    expect(snapI(88)).toBe(75)
  })

  it('refractAt：i = 45° → r = 28.13°，sin i / sin r = 1.50', () => {
    const o = refractAt(45)
    expect(o.r).toBeCloseTo(28.126, 2)
    expect(o.ratio).toBeCloseTo(1.5, 6)
    expect(o.shift).toBeCloseTo((SLAB_D * Math.sin(((45 - o.r) * Math.PI) / 180)) / Math.cos((o.r * Math.PI) / 180), 6)
  })

  it('三组常用角：30→19.5、45→28.1、60→35.3（保留 1 位小数）', () => {
    expect(recordRow(1, 30)).toEqual({ no: 1, i: 30, r: 19.5, ratio: 1.5 })
    expect(recordRow(2, 45)).toEqual({ no: 2, i: 45, r: 28.1, ratio: 1.5 })
    expect(recordRow(3, 60)).toEqual({ no: 3, i: 60, r: 35.3, ratio: 1.5 })
  })

  it('玻璃内折射角始终小于入射角，且 i 增大 r 也增大；15°~75° 比值恒为 n', () => {
    let prev = -1
    for (let i = 15; i <= 75; i += 5) {
      const o = refractAt(i)
      expect(o.r).toBeLessThan(i)
      expect(o.r).toBeGreaterThan(prev)
      expect(o.ratio).toBeCloseTo(N_GLASS, 6)
      expect(o.shift).toBeGreaterThan(0)
      prev = o.r
    }
  })

  it('slabPath：下表面出射点 O′ =(d·tan r, d)，出射方向与入射光平行（同斜率）', () => {
    const s = slabPath(45)
    expect(s.O2.y).toBe(SLAB_D)
    expect(s.O2.x).toBeCloseTo(SLAB_D * Math.tan((s.r * Math.PI) / 180), 6)
    const cross = s.dirIn.x * s.dirOut.y - s.dirIn.y * s.dirOut.x
    expect(cross).toBe(0)
    expect(s.dirOut.x).toBeGreaterThan(0)
    expect(s.dirOut.y).toBeGreaterThan(0)
  })

  it('entryPins：P1、P2 都在入射光线上（与 dirIn 共线），距 O 分别 6.8 / 3.8 cm', () => {
    for (const a of [30, 45, 60]) {
      const s = slabPath(a)
      const { P1, P2 } = entryPins(a)
      expect(Math.hypot(P1.x, P1.y)).toBeCloseTo(6.8, 6)
      expect(Math.hypot(P2.x, P2.y)).toBeCloseTo(3.8, 6)
      expect(P1.x * s.dirIn.y - P1.y * s.dirIn.x).toBeCloseTo(0, 6)
      expect(P2.x * s.dirIn.y - P2.y * s.dirIn.x).toBeCloseTo(0, 6)
    }
  })

  it('snapPin：P3 落在出射光线上才吸附，偏出 > 0.55 cm 不吸附', () => {
    const tgt = exitPinPoint(45, 2.2)
    const ok = snapPin(tgt, 'P3', 45)
    expect(ok.on).toBe(true)
    expect(ok.t).toBeCloseTo(2.2, 6)
    expect(ok.point.x).toBeCloseTo(tgt.x, 6)
    const off = snapPin({ x: tgt.x + 0.9, y: tgt.y }, 'P3', 45)
    expect(off.on).toBe(false)
  })

  it('snapPin：P4 必须在 P3 外侧 0.8 cm 以上；P3 太靠近玻璃不吸附', () => {
    const tgt3 = exitPinPoint(45, 2.2)
    const r3 = snapPin(tgt3, 'P3', 45)
    const near = exitPinPoint(45, 2.6)
    expect(snapPin(near, 'P4', 45, r3.t).on).toBe(false)
    const far = exitPinPoint(45, 5.2)
    const r4 = snapPin(far, 'P4', 45, r3.t)
    expect(r4.on).toBe(true)
    expect(r4.t).toBeCloseTo(5.2, 6)
    const inside = exitPinPoint(45, 0.5)
    expect(snapPin(inside, 'P3', 45).on).toBe(false)
  })

  it('canRecord：必须移去玻璃砖、两针插准、入射角不重复、未满 3 组', () => {
    expect(canRecord(30, [], false, true)).toBe(false)
    expect(canRecord(30, [], true, false)).toBe(false)
    expect(canRecord(30, [], true, true)).toBe(true)
    const rows = [recordRow(1, 30)]
    expect(canRecord(30, rows, true, true)).toBe(false)
    expect(canRecord(45, rows, true, true)).toBe(true)
    const full = [recordRow(1, 30), recordRow(2, 45), recordRow(3, 60)]
    expect(canRecord(65, full, true, true)).toBe(false)
    expect(isDone(full)).toBe(true)
    expect(isDone(rows)).toBe(false)
  })

  it('nextAngle：按 30 → 45 → 60 依次给下一组；结论包含关键词', () => {
    expect(nextAngle([])).toBe(30)
    expect(nextAngle([recordRow(1, 30)])).toBe(45)
    expect(nextAngle([recordRow(1, 30), recordRow(2, 45)])).toBe(60)
    expect(GLASS_CONCLUSION).toContain('sin i / sin r')
    expect(GLASS_CONCLUSION).toContain('平行')
  })
})