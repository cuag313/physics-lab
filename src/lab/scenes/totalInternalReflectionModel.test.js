import { describe, it, expect } from 'vitest'
import {
  N_GLASS, N_WATER, N_DIAMOND, criticalAngle, snapI, refractOut, canRecord, recordRow,
  isDone, KIND_SHORT, TIR_CONCLUSION, RECORD_KINDS, isAtCritical, fmtIDeg, CRIT_TOL,
} from './totalInternalReflectionModel'

describe('totalInternalReflectionModel — 光的全反射 / 临界角', () => {
  it('临界角 sin C = 1/n：玻璃 1.50 → 41.81°，水 1.33 → 48.75°，金刚石 2.42 → 24.41°', () => {
    expect(criticalAngle(N_GLASS)).toBeCloseTo(41.81, 1)
    expect(criticalAngle(N_WATER)).toBeCloseTo(48.75, 1)
    expect(criticalAngle(N_DIAMOND)).toBeCloseTo(24.41, 1)
    expect(criticalAngle(2)).toBeCloseTo(30, 6)
  })

  it('snapI：1° 整数档，范围 0°~85°；距临界角 ≤ 0.5° 时磁吸到 C 本身', () => {
    const C = criticalAngle(N_GLASS)
    expect(snapI(42)).toBe(C) /* 42 距 C≈41.81 仅 0.19° → 吸附到精确临界角 */
    expect(snapI(41.6)).toBe(C)
    expect(snapI(43)).toBe(43) /* 距 C 1.19° → 不吸附 */
    expect(snapI(40.4)).toBe(40)
    expect(snapI(-3)).toBe(0)
    expect(snapI(99)).toBe(85)
  })

  it('恰在临界角（i = C = 41.81°）：r = 90° 折射光沿界面掠过，grazing = true，不属全反射，kind = critical', () => {
    const C = criticalAngle(N_GLASS)
    const o = refractOut(C, N_GLASS)
    expect(o.tir).toBe(false)
    expect(o.grazing).toBe(true)
    expect(o.r).toBe(90)
    expect(o.kind).toBe('critical')
    /* Tab1 把角度四舍五入到两位小数（41.81°）仍应判定为恰在临界角 */
    expect(isAtCritical(41.81, N_GLASS)).toBe(true)
    expect(refractOut(41.81, N_GLASS)).toMatchObject({ tir: false, grazing: true, r: 90, kind: 'critical' })
    expect(fmtIDeg(C, N_GLASS)).toBe('41.8')
    expect(fmtIDeg(41, N_GLASS)).toBe('41')
    /* 略小于 C 舍入误差以外（41.8°，差 0.010° > 容差）：折射角已接近 90° 但尚未临界 */
    expect(isAtCritical(41.8, N_GLASS)).toBe(false)
    expect(CRIT_TOL).toBeLessThan(0.01)
  })

  it('i = 30° < C：既有折射又有反射，r = 48.6° > i，kind = refract', () => {
    const o = refractOut(30, N_GLASS)
    expect(o.tir).toBe(false)
    expect(o.r).toBeCloseTo(48.59, 1)
    expect(o.r).toBeGreaterThan(30)
    expect(o.kind).toBe('refract')
    expect(o.C).toBeCloseTo(41.81, 1)
  })

  it('i = 40° 接近临界：r = 74.6° 靠近界面，仍为 refract', () => {
    const o = refractOut(40, N_GLASS)
    expect(o.tir).toBe(false)
    expect(o.r).toBeCloseTo(74.62, 1)
    expect(o.kind).toBe('refract')
  })

  it('i = 41° 仍小于 C（41.81°）：有折射，r = 79.77°', () => {
    const o = refractOut(41, N_GLASS)
    expect(o.tir).toBe(false)
    expect(o.r).toBeCloseTo(79.77, 1)
    expect(o.kind).toBe('refract')
  })

  it('i = 42° 已超过 C（41.81°）：折射光消失（tir，r 为 null），kind = tir', () => {
    const o = refractOut(42, N_GLASS)
    expect(o.tir).toBe(true)
    expect(o.r).toBeNull()
    expect(o.grazing).toBe(false)
    expect(o.kind).toBe('tir')
  })

  it('i = 60° > C：全反射，kind = tir；水 n = 1.33（C ≈ 48.8°）：48° 仍折射，49° 已全反射', () => {
    expect(refractOut(60, N_GLASS)).toMatchObject({ tir: true, r: null, kind: 'tir' })
    expect(refractOut(48, N_WATER)).toMatchObject({ tir: false, kind: 'refract' })
    expect(refractOut(49, N_WATER)).toMatchObject({ tir: true, r: null, kind: 'tir' })
    expect(refractOut(criticalAngle(N_WATER), N_WATER)).toMatchObject({ tir: false, grazing: true, r: 90, kind: 'critical' })
  })

  it('临界角恰在整数档（n = 2，C = 30°）：r = 90° 沿界面掠过，grazing = true', () => {
    const o = refractOut(30, 2)
    expect(o.tir).toBe(false)
    expect(o.grazing).toBe(true)
    expect(o.r).toBeCloseTo(90, 5)
    expect(o.kind).toBe('critical')
  })

  it('canRecord：需开激光、i ≥ 5°、同类现象未记过、未满 3 组', () => {
    const C = criticalAngle(N_GLASS)
    expect(canRecord(30, [], false)).toBe(false)
    expect(canRecord(0, [], true)).toBe(false)
    expect(canRecord(30, [], true)).toBe(true)
    const r1 = recordRow(1, 30)
    expect(canRecord(20, [r1], true)).toBe(false)
    expect(canRecord(C, [r1], true)).toBe(true)
    const r2 = recordRow(2, C)
    expect(canRecord(60, [r1, r2], true)).toBe(true)
    expect(canRecord(60, [r1, r2], false)).toBe(false)
    const r3 = recordRow(3, 60)
    expect(canRecord(60, [r1, r2, r3], true)).toBe(false)
  })

  it('recordRow：折射行给 r 一位小数，临界行 i = 41.8°、r = 90、rText → 90°，全反射行 r 为 null；三类齐全才 isDone', () => {
    const C = criticalAngle(N_GLASS)
    const a = recordRow(1, 30)
    expect(a).toMatchObject({ no: 1, i: 30, kind: 'refract', r: 48.6, C: 41.8, phenomenon: KIND_SHORT.refract })
    const b = recordRow(2, C)
    expect(b).toMatchObject({ no: 2, i: 41.8, kind: 'critical', r: 90, rText: '→ 90°', phenomenon: '临界角' })
    const c = recordRow(3, 60)
    expect(c).toMatchObject({ no: 3, i: 60, kind: 'tir', r: null, rText: '—', phenomenon: KIND_SHORT.tir })
    expect(isDone([a, b])).toBe(false)
    expect(isDone([a, b, c])).toBe(true)
    expect(RECORD_KINDS).toEqual(['refract', 'critical', 'tir'])
    expect(TIR_CONCLUSION).toContain('sin C = 1/n')
  })
})