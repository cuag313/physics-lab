import { describe, expect, it } from 'vitest'
import {
  ANGLE_ROWS, DOCK_ANGLES, ANGLE_MIN, ANGLE_MAX, FOLD_HIDE_DEG, FOLD_MAX,
  reflectAngle, clampAngle, outerPoint, incidentDir, reflectVector,
  angleToNormal, foldProject, foldVisibility, isFoldHidden,
  rowHolds, nextDockAngle, foldProgress,
} from './reflectionLawModel'

describe('光的反射定律物理口径', () => {
  it('三组标准数据：30°/45°/60° 均为反射角 = 入射角', () => {
    expect(ANGLE_ROWS).toHaveLength(3)
    expect(ANGLE_ROWS.map(r => r.i)).toEqual([30, 45, 60])
    expect(ANGLE_ROWS.map(r => r.r)).toEqual([30, 45, 60])
    for (const row of ANGLE_ROWS) {
      expect(rowHolds(row)).toBe(true)
      expect(reflectAngle(row.i)).toBe(row.i)
    }
    expect(rowHolds({ i: 30, r: 45 })).toBe(false)
  })

  it('反射向量：反射角等于入射角，且反射光线与入射光线分居法线两侧', () => {
    for (const i of [0, 15, 30, 45, 60, 70]) {
      /* 光从左侧（E 板）射向 O */
      const d = incidentDir(i, -1)
      const r = reflectVector(d)
      const rI = angleToNormal(d)
      const rR = angleToNormal(r)
      expect(rR).toBeCloseTo(rI, 9)
      expect(rR).toBeCloseTo(i, 9)
      /* 入射方向指向右下（x > 0，除非垂直入射），反射方向指向右上（x > 0）：
         入射光线在法线左侧、反射光线在法线右侧 → 两线分居法线两侧 */
      if (i > 0) {
        expect(d.x).toBeGreaterThan(0)
        expect(r.x).toBeGreaterThan(0)
        expect(r.y).toBeLessThan(0)
      } else {
        /* 垂直入射：光原路返回（沿法线向上射出） */
        expect(r.x).toBeCloseTo(0, 9)
        expect(r.y).toBeCloseTo(-1, 9)
      }
    }
  })

  it('光路可逆：把反射方向反过来入射，反射光沿原入射光线反向射出', () => {
    for (const i of DOCK_ANGLES) {
      const d = incidentDir(i, -1)
      const r = reflectVector(d)
      const back = reflectVector({ x: -r.x, y: -r.y })
      expect(back.x).toBeCloseTo(-d.x, 9)
      expect(back.y).toBeCloseTo(-d.y, 9)
    }
  })

  it('外端点：入射端点在 E 板（x < 0），反射端点在 F 板（x > 0），到 O 等距', () => {
    const O = { x: 0, y: 132 }
    for (const i of DOCK_ANGLES) {
      const A = outerPoint(O, i, -1, 204)
      const B = outerPoint(O, i, 1, 204)
      expect(A.x).toBeLessThan(0)
      expect(B.x).toBeGreaterThan(0)
      expect(Math.hypot(A.x - O.x, A.y - O.y)).toBeCloseTo(204, 9)
      expect(Math.hypot(B.x - O.x, B.y - O.y)).toBeCloseTo(204, 9)
      /* 入射角、反射角都是从法线（竖直向上）量起 */
      expect(angleToNormal({ x: A.x - O.x, y: A.y - O.y })).toBeCloseTo(i, 9)
      expect(angleToNormal({ x: B.x - O.x, y: B.y - O.y })).toBeCloseTo(i, 9)
    }
  })

  it('拖动角度吸附到 5° 并限制在 15°~65°', () => {
    expect(clampAngle(32)).toBe(30)
    expect(clampAngle(43)).toBe(45)
    expect(clampAngle(2)).toBe(ANGLE_MIN)
    expect(clampAngle(89)).toBe(ANGLE_MAX)
    expect(clampAngle(58)).toBe(60)
  })

  it('纸板 F 折转投影：0° 与原平面重合，折角越大水平投影越窄、抬得越高；≥22° 看不到反射光线', () => {
    const flat = foldProject(192, -132, 0)
    expect(flat.x).toBeCloseTo(192, 9)
    expect(flat.y).toBeCloseTo(-132, 9)
    let prevW = Infinity
    let prevY = -132
    for (const th of [15, 30, 45, 55, FOLD_MAX]) {
      const p = foldProject(192, -132, th)
      expect(p.x).toBeLessThan(prevW)
      expect(p.y).toBeLessThan(prevY)
      prevW = p.x
      prevY = p.y
    }
    expect(foldVisibility(0)).toBe(1)
    expect(foldVisibility(FOLD_HIDE_DEG)).toBe(0)
    expect(isFoldHidden(10)).toBe(false)
    expect(isFoldHidden(FOLD_HIDE_DEG)).toBe(true)
    expect(isFoldHidden(55)).toBe(true)
  })

  it('下一组建议角度：30 → 45 → 60，测满三组后返回 undefined', () => {
    expect(nextDockAngle([])).toBe(30)
    expect(nextDockAngle([{ i: 30, r: 30 }])).toBe(45)
    expect(nextDockAngle([{ i: 30, r: 30 }, { i: 45, r: 45 }])).toBe(60)
    expect(nextDockAngle([{ i: 25, r: 25 }])).toBe(30)
    expect(nextDockAngle(ANGLE_ROWS)).toBeUndefined()
  })

  it('折转阶段进度：未折 0 → 看到 F 上看不到光 1 → 折回 2', () => {
    expect(foldProgress(false, false)).toBe(0)
    expect(foldProgress(true, false)).toBe(1)
    expect(foldProgress(true, true)).toBe(2)
  })
})