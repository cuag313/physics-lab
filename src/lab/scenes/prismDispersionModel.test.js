import { describe, it, expect } from 'vitest'
import {
  N0, B_DISP, SIDE_L, VIS_GAIN, WL, nOf, prismVerts, prismVertsRot, rayHitSegment, refractDir,
  drawDir, SCENE, INCIDENT_DIR, traceScene, spectrumScene, spectrumOffsets,
  LAB, LAB_SRC_DIR, labTrace, labSpectrum, canRecordPrism, recordPrismRow, prismDone,
  PRISM_CONCLUSION, DISPERSION_CONCLUSION,
} from './prismDispersionModel'

describe('prismDispersionModel — 三棱镜色散', () => {
  it('色散公式 n(λ) = N0 + B/λ²：红最小、紫最大（n红 < n绿 < n紫）', () => {
    expect(nOf(700)).toBeCloseTo(N0 + B_DISP / 0.49, 6)
    expect(nOf(700)).toBeCloseTo(1.5102, 3)
    expect(nOf(540)).toBeCloseTo(1.5171, 3)
    expect(nOf(400)).toBeCloseTo(1.5313, 3)
    expect(nOf(700)).toBeLessThan(nOf(540))
    expect(nOf(540)).toBeLessThan(nOf(400))
    expect(WL).toHaveLength(7)
    expect(WL[0].name).toBe('红')
    expect(WL[6].name).toBe('紫')
  })

  it('等边三棱镜顶点：边长 = SIDE_L，重心在原点，顶角 60°', () => {
    const { A, B, C } = prismVerts(SIDE_L)
    expect(Math.hypot(B.x - A.x, B.y - A.y)).toBeCloseTo(SIDE_L, 6)
    expect(Math.hypot(C.x - A.x, C.y - A.y)).toBeCloseTo(SIDE_L, 6)
    expect(Math.hypot(C.x - B.x, C.y - B.y)).toBeCloseTo(SIDE_L, 6)
    expect((A.x + B.x + C.x) / 3).toBeCloseTo(0, 6)
    expect((A.y + B.y + C.y) / 3).toBeCloseTo(0, 6)
    expect(A.y).toBeLessThan(0)
    /* 旋转一周回到原位（rot = 360） */
    const R = prismVertsRot(SIDE_L, 360)
    expect(R.A.x).toBeCloseTo(A.x, 4)
    expect(R.B.y).toBeCloseTo(B.y, 4)
  })

  it('rayHitSegment / refractDir：相交与全反射判据', () => {
    const h = rayHitSegment({ x: -10, y: 0 }, { x: 1, y: 0 }, { x: 0, y: -5 }, { x: 0, y: 5 })
    expect(h).not.toBeNull()
    expect(h.t).toBeCloseTo(10, 6)
    expect(h.point).toEqual({ x: 0, y: 0 })
    expect(rayHitSegment({ x: -10, y: 10 }, { x: 1, y: 0 }, { x: 0, y: -5 }, { x: 0, y: 5 })).toBeNull()
    /* 垂直入射不偏折 */
    const straight = refractDir({ x: 1, y: 0 }, { x: -1, y: 0 }, 1, 1.5)
    expect(straight.x).toBeCloseTo(1, 6)
    expect(straight.y).toBeCloseTo(0, 6)
    /* 玻璃 → 空气 入射角 60°（> C ≈ 41.8°）全反射 */
    const dIn = { x: 0.5, y: -0.8660254 }
    expect(refractDir(dIn, { x: 0.8660254, y: 0.5 }, 1.5, 1)).toBeNull()
  })

  it('traceRay（Tab1 几何）：入射角 i₁ = 50°，绿光偏向角 δ ≈ 38.7°，红光 < 绿光 < 紫光', () => {
    const g = traceScene(540)
    expect(g.i1).toBeCloseTo(50, 1)
    expect(g.r1).toBeCloseTo(30.3, 1)
    expect(g.dev).toBeCloseTo(38.7, 1)
    expect(g.dir).toBeTruthy()
    const red = traceScene(700)
    const violet = traceScene(400)
    expect(red.dev).toBeCloseTo(38.1, 1)
    expect(violet.dev).toBeCloseTo(39.9, 1)
    expect(red.dev).toBeLessThan(g.dev)
    expect(g.dev).toBeLessThan(violet.dev)
    expect(violet.dev - red.dev).toBeCloseTo(1.84, 1)
    /* 出射方向向右（真实出射方向），绿光位于红、紫之间 */
    expect(g.dirReal.x).toBeGreaterThan(0.5)
    expect(red.dev).toBeLessThan(violet.dev)
  })

  it('spectrumScene：光屏上红在最上、紫在最下（screenY 单调递增）', () => {
    const sp = spectrumScene(VIS_GAIN)
    expect(sp).toHaveLength(7)
    for (let i = 1; i < sp.length; i++) {
      expect(sp[i].screenY).toBeGreaterThan(sp[i - 1].screenY)
    }
    expect(sp[0].screenY).toBeCloseTo(39.7, 0)
    expect(sp[6].screenY).toBeCloseTo(80.1, 0)
    /* 屏幕从左到右：x 在 SCENE.screenX 附近；光带落在屏高范围内 */
    expect(sp[0].screenY).toBeGreaterThan(SCENE.screenTop)
    expect(sp[6].screenY).toBeLessThan(SCENE.screenTop + SCENE.screenH)
    /* 放大后的出射方向：紫光偏折最大（相对入射方向张角最大）；相对真实张角放大 (1 + VIS_GAIN) 倍 */
    const ang = a => Math.atan2(a.dir.y, a.dir.x) - Math.atan2(INCIDENT_DIR.y, INCIDENT_DIR.x)
    const spreadDrawn = (ang(sp[6]) - ang(sp[0])) * 180 / Math.PI
    const spreadReal = sp[6].dev - sp[0].dev
    expect(spreadDrawn / spreadReal).toBeCloseTo(1 + VIS_GAIN, 1)
    expect(spectrumOffsets()).toBeDefined()
    /* drawDir 围绕绿光把张角进一步放大：紫光画出方向比真实出射方向更靠下 */
    const dd = drawDir(sp[6].dirReal, sp[6].dev, sp[3].dev)
    expect(Math.atan2(dd.y, dd.x)).toBeGreaterThan(Math.atan2(sp[6].dirReal.y, sp[6].dirReal.x))
  })

  it('Tab2 实验台几何：默认转角下 i₁ = 50°、无全反射、七色光都落在光屏上', () => {
    const sp = labSpectrum(LAB.rotDefault)
    const g = sp[3]
    expect(g.i1).toBeCloseTo(50, 1)
    expect(g.dev).toBeCloseTo(38.7, 1)
    expect(sp.every(c => !c.tir && c.onScreen)).toBe(true)
    /* 光屏上红在上、紫在下，且都在屏高范围内 */
    for (let i = 1; i < sp.length; i++) expect(sp[i].screenY).toBeGreaterThan(sp[i - 1].screenY)
    expect(sp[0].screenY).toBeGreaterThan(LAB.screenTop)
    expect(sp[6].screenY).toBeLessThan(LAB.screenBottom)
    /* 同一入射角下：紫光偏向角 > 红光偏向角 */
    expect(sp[6].dev).toBeGreaterThan(sp[0].dev)
    /* 光源出光方向与入射角基准一致 */
    expect(LAB_SRC_DIR.x).toBeCloseTo(Math.cos(Math.PI / 9), 6)
    expect(LAB_SRC_DIR.y).toBeCloseTo(-Math.sin(Math.PI / 9), 6)
  })

  it('Tab2：转角范围内（−14°~15°）i₁ 随转角增大，始终无全反射、光带完整在屏上', () => {
    let prev = -1
    for (let rot = LAB.rotMin; rot <= LAB.rotMax; rot++) {
      const sp = labSpectrum(rot)
      const g = sp[3]
      expect(g.i1).toBeGreaterThan(prev)
      prev = g.i1
      expect(g.tir).toBe(false)
      expect(sp.every(c => !c.tir && c.onScreen)).toBe(true)
      /* 紫光偏向角始终大于红光 */
      expect(sp[6].dev).toBeGreaterThan(sp[0].dev)
    }
    expect(labTrace(540, LAB.rotMin).i1).toBeGreaterThan(34)
    expect(labTrace(540, LAB.rotMax).i1).toBeLessThan(66)
  })

  it('canRecordPrism：需开灯、转角在范围内、未记过该角度、未满 3 组', () => {
    expect(canRecordPrism(0, [], false)).toBe(false)
    expect(canRecordPrism(0, [], true)).toBe(true)
    expect(canRecordPrism(-20, [], true)).toBe(false)
    expect(canRecordPrism(20, [], true)).toBe(false)
    const r1 = recordPrismRow(1, 0)
    expect(canRecordPrism(0, [r1], true)).toBe(false)
    expect(canRecordPrism(6, [r1], true)).toBe(true)
    const r2 = recordPrismRow(2, 6)
    expect(canRecordPrism(-8, [r1, r2], true)).toBe(true)
    expect(canRecordPrism(-8, [r1, r2], false)).toBe(false)
    const r3 = recordPrismRow(3, -8)
    expect(canRecordPrism(12, [r1, r2, r3], true)).toBe(false)
  })

  it('recordPrismRow / prismDone：三组记录生成完整数值，记满 3 组完成', () => {
    const a = recordPrismRow(1, 0)
    expect(a).toMatchObject({ no: 1, rot: 0, i1: 50, dev: 38.7, devRed: 38.1, devViolet: 39.9 })
    expect(a.spread).toBeCloseTo(1.8, 1)
    const b = recordPrismRow(2, 8)
    expect(b.i1).toBeCloseTo(58, 1)
    expect(b.spread).toBeGreaterThan(1.5)
    expect(prismDone([a, b])).toBe(false)
    expect(prismDone([a, b, recordPrismRow(3, -8)])).toBe(true)
    expect(PRISM_CONCLUSION).toContain('紫光')
    expect(PRISM_CONCLUSION).toContain('红光')
    expect(DISPERSION_CONCLUSION.length).toBeGreaterThan(10)
  })
})