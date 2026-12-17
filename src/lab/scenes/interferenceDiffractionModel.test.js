import { describe, it, expect } from 'vitest'
import {
  LAMBDA_RED, LAMBDA_GREEN, LAMBDA_VIOLET, D_DOUBLE, A_SINGLE, L_DEMO, DEMO,
  fringeSpacingMm, doubleIntensity, singleIntensity, centralWidthMm, wlColor,
  LAB, screenXOfL, snapL, snapCursor, labSpacing, brightCenters, nearestBright, isOnBright,
  canRecordInterf, recordInterfRow, interfDone, INTERF_CONCLUSION, INTERF_SHORT,
  singleFirstDarkMm, singleCentralWidthMm, isOnSingleDark, slitWidthFromCentralW,
} from './interferenceDiffractionModel'

describe('interferenceDiffractionModel — 光的干涉与衍射', () => {
  it('双缝条纹间距 Δy = λL/d：650 nm、0.60 m、0.20 mm → 1.95 mm；Δy ∝ λ、L、1/d', () => {
    expect(fringeSpacingMm(LAMBDA_RED, L_DEMO, D_DOUBLE)).toBeCloseTo(1.95, 3)
    expect(fringeSpacingMm(LAMBDA_GREEN, L_DEMO, D_DOUBLE)).toBeCloseTo(1.596, 2)
    expect(fringeSpacingMm(LAMBDA_VIOLET, L_DEMO, D_DOUBLE)).toBeCloseTo(1.215, 2)
    expect(fringeSpacingMm(LAMBDA_RED, 0.8, D_DOUBLE)).toBeCloseTo(2.6, 3)
    expect(fringeSpacingMm(LAMBDA_RED, 0.8, 0.36)).toBeCloseTo(2.6 * 0.2 / 0.36, 3)
    expect(fringeSpacingMm(LAMBDA_RED, L_DEMO, D_DOUBLE)).toBeGreaterThan(fringeSpacingMm(LAMBDA_VIOLET, L_DEMO, D_DOUBLE))
  })

  it('双缝干涉光强 I(y)=cos²(πy/Δy)：亮纹中心为 1、暗纹中心为 0、周期为 Δy', () => {
    const dy = 1.95
    expect(doubleIntensity(0, dy)).toBeCloseTo(1, 9)
    expect(doubleIntensity(dy, dy)).toBeCloseTo(1, 9)
    expect(doubleIntensity(-2 * dy, dy)).toBeCloseTo(1, 9)
    expect(doubleIntensity(dy / 2, dy)).toBeCloseTo(0, 9)
    expect(doubleIntensity(1.5 * dy, dy)).toBeCloseTo(0, 9)
    expect(doubleIntensity(dy / 4, dy)).toBeCloseTo(0.5, 6)
    expect(doubleIntensity(0)).toBe(0)
  })

  it('单缝衍射 I(y)=(sinβ/β)²：中央最亮，中央亮纹宽 2λL/a，第一暗纹在 y=λL/a', () => {
    expect(singleIntensity(0, LAMBDA_RED, L_DEMO, A_SINGLE)).toBe(1)
    const half = (LAMBDA_RED * 1e-9 * L_DEMO) / (A_SINGLE * 1e-3) * 1000 /* 3.9 mm */
    expect(half).toBeCloseTo(3.9, 3)
    expect(centralWidthMm(LAMBDA_RED, L_DEMO, A_SINGLE)).toBeCloseTo(7.8, 3)
    expect(singleIntensity(half, LAMBDA_RED, L_DEMO, A_SINGLE)).toBeCloseTo(0, 3)
    expect(singleIntensity(-half, LAMBDA_RED, L_DEMO, A_SINGLE)).toBeCloseTo(0, 3)
    /* 中央亮纹内（y = 2 mm）仍较亮；第一级亮纹（β≈1.43π）明显暗于中央 */
    expect(singleIntensity(2.0, LAMBDA_RED, L_DEMO, A_SINGLE)).toBeGreaterThan(0.3)
    const side = singleIntensity(1.43 * half, LAMBDA_RED, L_DEMO, A_SINGLE)
    expect(side).toBeGreaterThan(0.01)
    expect(side).toBeLessThan(0.06)
    /* 缝越窄（0.12 → 0.07 mm）中央亮纹越宽 */
    expect(centralWidthMm(LAMBDA_RED, L_DEMO, 0.07)).toBeGreaterThan(centralWidthMm(LAMBDA_RED, L_DEMO, 0.12))
  })

  it('wlColor：红/绿/紫对应展示色，波长越短越偏紫', () => {
    expect(wlColor(650)).toBe('#E53935')
    expect(wlColor(532)).toBe('#2E9E4F')
    expect(wlColor(405)).toBe('#8E24AA')
    expect(wlColor(600)).toBe('#FB8C00')
    expect(wlColor(480)).toBe('#1E88E5')
    expect(DEMO.screenX + DEMO.screenW / 2).toBeLessThan(310)
  })

  it('Tab2 几何：光屏 x = slitX + L·pxPerM，L = 0.40/0.60/0.90 → 80/140/230', () => {
    expect(screenXOfL(0.4)).toBeCloseTo(80, 6)
    expect(screenXOfL(0.6)).toBeCloseTo(140, 6)
    expect(screenXOfL(0.9)).toBeCloseTo(230, 6)
    expect(snapL(0.63)).toBe(0.65)
    expect(snapL(0.2)).toBe(0.4)
    expect(snapL(1.4)).toBe(0.9)
    expect(snapCursor(1.24)).toBeCloseTo(1.2, 9)
    expect(snapCursor(-20)).toBe(LAB.cursorMin)
    expect(snapCursor(20)).toBe(LAB.cursorMax)
    expect(labSpacing(0.6)).toBeCloseTo(1.95, 6)
    expect(labSpacing(0.9)).toBeCloseTo(2.925, 6)
  })

  it('亮纹中心与游标对准：L=0.6 时亮纹在 k·1.95 mm，容差 0.15 mm', () => {
    const b = brightCenters(0.6)
    expect(b.some(c => c.k === 0 && Math.abs(c.y) < 1e-9)).toBe(true)
    expect(b.some(c => c.k === 3 && Math.abs(c.y - 5.85) < 1e-9)).toBe(true)
    const nb = nearestBright(-5.9, 0.6)
    expect(nb.k).toBe(-3)
    expect(nb.err).toBeCloseTo(0.05, 6)
    expect(isOnBright(-5.9, 0.6)).toBe(true)
    expect(isOnBright(-5.6, 0.6)).toBe(false)
    expect(isOnBright(-5.7, 0.6)).toBe(true) /* 误差 0.15 mm 恰在容差内 */
    expect(isOnBright(8.0, 0.6)).toBe(false)
    /* 任一允许 L 档上，最靠近中心的几个亮纹取 0.1 mm 后都能对准（误差 ≤ 0.05 mm） */
    for (let L = LAB.Lmin; L <= LAB.Lmax + 1e-9; L += LAB.Lstep) {
      const dy = labSpacing(L)
      for (const k of [2, 3]) {
        expect(isOnBright(snapCursor(k * dy), L)).toBe(true)
        expect(isOnBright(snapCursor(-k * dy), L)).toBe(true)
      }
    }
  })

  it('canRecordInterf：开激光、两游标都对准亮纹、相隔 ≥3 个间距、该 L 未测过、未满 3 组', () => {
    const L = 0.6
    const dy = labSpacing(L)
    const a = snapCursor(-3 * dy)
    const b = snapCursor(3 * dy)
    expect(canRecordInterf(L, a, b, [], false)).toBe(false)
    expect(canRecordInterf(L, a, b, [], true)).toBe(true)
    /* 未对准 / 太近 */
    expect(canRecordInterf(L, -8.0, 8.0, [], true)).toBe(false)
    expect(canRecordInterf(L, snapCursor(-dy), snapCursor(dy), [], true)).toBe(false)
    /* 重复 L / 满 3 组 */
    const r1 = recordInterfRow(1, L, a, b)
    expect(canRecordInterf(L, a, b, [r1], true)).toBe(false)
    expect(canRecordInterf(0.75, snapCursor(-3 * labSpacing(0.75)), snapCursor(3 * labSpacing(0.75)), [r1], true)).toBe(true)
    const r2 = recordInterfRow(2, 0.75, snapCursor(-3 * labSpacing(0.75)), snapCursor(3 * labSpacing(0.75)))
    const r3 = recordInterfRow(3, 0.9, snapCursor(-2 * labSpacing(0.9)), snapCursor(3 * labSpacing(0.9)))
    expect(canRecordInterf(0.45, snapCursor(-3 * labSpacing(0.45)), snapCursor(3 * labSpacing(0.45)), [r1, r2, r3], true)).toBe(false)
  })

  it('recordInterfRow：三组不同 L 算出 λ 都在 650 nm 附近（误差 ≤ 8 nm），interfDone 记满 3 组', () => {
    const rows = []
    const Ls = [0.45, 0.6, 0.75, 0.9]
    Ls.forEach((L, i) => {
      const dy = labSpacing(L)
      const a = snapCursor(-3 * dy)
      const b = snapCursor(3 * dy)
      const r = recordInterfRow(i + 1, L, a, b)
      expect(r.n).toBe(6)
      expect(r.dy).toBeCloseTo(dy, 1)
      expect(Math.abs(r.lam - LAMBDA_RED)).toBeLessThan(8)
      rows.push(r)
    })
    expect(rows[0].L).toBe(0.45)
    expect(rows[1].n).toBe(6)
    expect(rows[1].dy).toBeCloseTo(1.95, 2)
    expect(rows[1].lam).toBeCloseTo(650, 0)
    expect(interfDone(rows.slice(0, 2))).toBe(false)
    expect(interfDone(rows.slice(0, 3))).toBe(true)
    expect(INTERF_CONCLUSION).toContain('650 nm')
    expect(INTERF_SHORT).toContain('双缝干涉')
  })

  it('Tab2 单缝衍射观察：第一暗纹 |y| = λL/a（L=0.60 m、a=0.10 mm → 3.9 mm），中央亮纹宽 W = 2λL/a = 7.8 mm', () => {
    expect(singleFirstDarkMm(0.6)).toBeCloseTo(3.9, 3)
    expect(singleCentralWidthMm(0.6)).toBeCloseTo(7.8, 3)
    expect(singleFirstDarkMm(0.9)).toBeCloseTo(5.85, 3)
    /* 容差 0.15 mm：±3.9 以内都算对准，3.5 不算 */
    expect(isOnSingleDark(-3.9, 0.6)).toBe(true)
    expect(isOnSingleDark(3.8, 0.6)).toBe(true)
    expect(isOnSingleDark(3.5, 0.6)).toBe(false)
    expect(isOnSingleDark(0, 0.6)).toBe(false)
    /* 由测得中央亮纹宽 W 反推缝宽 a = 2λL/W */
    expect(slitWidthFromCentralW(0.6, 3.9 * 2)).toBeCloseTo(0.1, 3)
    expect(slitWidthFromCentralW(0.6, 7.8)).toBeCloseTo(A_SINGLE, 4)
  })
})