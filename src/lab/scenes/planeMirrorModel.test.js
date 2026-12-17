import { describe, it, expect } from 'vitest'
import {
  U_MIN, U_MAX, mirrorImageOf, snapU, isCoincident, recordRow, nextDockU, imageProperties,
  PM_CONCLUSION,
} from './planeMirrorModel'

describe('planeMirrorModel 平面镜成像口径', () => {
  it('像与物关于镜面对称：x 取相反数', () => {
    expect(mirrorImageOf(-6)).toBe(6)
    expect(mirrorImageOf(-2.5)).toBe(2.5)
    expect(mirrorImageOf(0)).toBe(-0)
  })

  it('物距吸附到 0.5 cm 并限制在 2~8 cm', () => {
    expect(snapU(6.1)).toBe(6)
    expect(snapU(6.3)).toBe(6.5)
    expect(snapU(0.4)).toBe(U_MIN)
    expect(snapU(20)).toBe(U_MAX)
  })

  it('B 进入容差才算与像重合', () => {
    expect(isCoincident(6, 6)).toBe(true)
    expect(isCoincident(6.2, 6)).toBe(true)
    expect(isCoincident(6.4, 6)).toBe(false)
  })

  it('记录一组数据：v 恒等于 u', () => {
    const r = recordRow(1, 6)
    expect(r).toEqual({ no: 1, u: 6, v: 6, equal: true })
    const r2 = recordRow(2, 4.5)
    expect(r2.v).toBe(r2.u)
  })

  it('下一组建议物距避开已测数据', () => {
    expect(nextDockU([])).toBe(4)
    expect(nextDockU([{ u: 4 }])).toBe(6)
    expect(nextDockU([{ u: 4 }, { u: 6 }, { u: 8 }])).toBeUndefined()
    expect(nextDockU([{ u: 6 }])).toBe(4)
  })

  it('像始终正立、等大、虚像、等距、连线垂直镜面', () => {
    expect(imageProperties()).toEqual({ upright: true, sameSize: true, virtual: true, equalDistance: true, perpendicular: true })
  })

  it('结论包含等大、等距、垂直、虚像', () => {
    expect(PM_CONCLUSION).toContain('大小相等')
    expect(PM_CONCLUSION).toContain('像到平面镜的距离等于物到平面镜的距离')
    expect(PM_CONCLUSION).toContain('垂直')
    expect(PM_CONCLUSION).toContain('虚像')
  })
})