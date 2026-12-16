import { describe, expect, it } from 'vitest'
import {
  TRAY_W, TRAY_H, DROP_VOL_ML, V_PURE_ML, V_PURE_M3,
  filmPolygon, polygonArea, countFilmCells, diameterFromArea, FILM_RESULT,
} from './oilFilmModel'

describe('油膜法物理模型', () => {
  it('一滴溶液：0.01 mL 溶液含纯油酸 1×10⁻⁵ mL = 1×10⁻¹¹ m³', () => {
    expect(DROP_VOL_ML).toBeCloseTo(0.01)
    expect(V_PURE_ML).toBeCloseTo(1e-5)
    expect(V_PURE_M3).toBeCloseTo(1e-11)
  })

  it('油膜轮廓落在 24.5 cm × 20 cm 浅盘水面里', () => {
    const poly = filmPolygon(1)
    for (const [x, y] of poly) {
      expect(Math.abs(x)).toBeLessThan(TRAY_W / 2)
      expect(Math.abs(y)).toBeLessThan(TRAY_H / 2)
    }
  })

  it('数格子格数与轮廓面积接近（超过半格算 1 格）', () => {
    const poly = filmPolygon(1)
    const A = polygonArea(poly)
    const { count } = countFilmCells(poly)
    expect(count).toBeGreaterThan(100)
    expect(Math.abs(count - A)).toBeLessThan(A * 0.06)
    expect(count).toBe(FILM_RESULT.count)
  })

  it('d = V/S 落在 10⁻¹⁰ m 数量级', () => {
    const d = diameterFromArea(FILM_RESULT.S_cm2)
    expect(d).toBeGreaterThan(1e-10)
    expect(d).toBeLessThan(1e-9)
    expect(FILM_RESULT.d_m).toBeCloseTo(d)
  })
})