import { describe, it, expect } from 'vitest'
import {
  RHO_AIR, RHO_WATER, G_ACC, STD_ATM_PA,
  PIPE_D1_MM, PIPE_D2_OPTIONS, PIPE_D2_DEFAULT, PIPE_V1_MIN, PIPE_V1_MAX, PIPE_V1_DEFAULT, PIPE_HEAD_M,
  PIPE_AREA1_M2, clampPipeV1, clampPipeD2, pipeArea2M2, pipeAreaRatio, pipeState,
  WING_AREA_M2, WING_WEIGHT_N, WING_V_MAX, WING_ALPHAS, wingTypeOf, clampWingV, clampWingAlpha,
  liftCoeff, wingState,
  PAPER_AREA_M2, PAPER_GAP0_CM, PAPER_V_MAX, PAPER_V_DEFAULT, clampPaperV, paperState,
  formatSpeed, formatRatioNum, formatHeadCm, formatPa, formatQ, formatAreaCm2, formatCl, formatForceN, formatMmWater, formatKpa1,
  makePipeRecord, findPipeRecord, concludePipe,
  makeWingRecord, findWingRecord, concludeWing,
  makePaperRecord, findPaperRecord, concludePaper,
} from './bernoulliModel'

describe('通用常数', () => {
  it('空气 1.225 kg/m³、水 1000 kg/m³、g = 10 N/kg、标准大气压 101325 Pa', () => {
    expect(RHO_AIR).toBe(1.225)
    expect(RHO_WATER).toBe(1000)
    expect(G_ACC).toBe(10)
    expect(STD_ATM_PA).toBe(101325)
  })
})

describe('A 变截面管道（水流）', () => {
  it('粗段 Ø40 mm：A₁ = π·(0.02)² ≈ 12.566 cm²', () => {
    expect(PIPE_D1_MM).toBe(40)
    expect(PIPE_AREA1_M2).toBeCloseTo(Math.PI * 0.02 * 0.02, 12)
    expect(PIPE_AREA1_M2 * 1e4).toBeCloseTo(12.566, 3)
    expect(PIPE_D2_OPTIONS).toEqual([30, 20, 16])
    expect(PIPE_D2_DEFAULT).toBe(20)
  })

  it('默认 v₁ = 0.40 m/s、细管 Ø20 mm：k = 4、v₂ = 1.60 m/s、h₁ = 54.2 cm、h₂ = 42.2 cm、Δh = 12.0 cm', () => {
    const s = pipeState()
    expect(s.v1).toBe(0.4)
    expect(s.d2Mm).toBe(20)
    expect(s.k).toBeCloseTo(4, 10)
    expect(s.v2).toBeCloseTo(1.6, 10)
    expect(s.v2).toBe(1.6)
    expect(s.a1Cm2).toBeCloseTo(12.566, 3)
    expect(s.a2Cm2).toBeCloseTo(3.142, 3)
    expect(s.h1Cm).toBeCloseTo(55 - 0.16 / 20 * 100, 9) // 54.2
    expect(s.h1Cm).toBeCloseTo(54.2, 9)
    expect(s.h2Cm).toBeCloseTo(42.2, 9)
    expect(s.deltaHCm).toBeCloseTo(12.0, 9)
    expect(s.p1Pa).toBeCloseTo(5420, 6)
    expect(s.p2Pa).toBeCloseTo(4220, 6)
    expect(s.deltaPPa).toBeCloseTo(1200, 6)
    expect(s.qLps).toBeCloseTo(0.5027, 3)
  })

  it('连续性 A₁v₁ = A₂v₂ 与能量式 p + ½ρv² = ρgH 自洽', () => {
    for (const v1 of [0.2, 0.3, 0.4, 0.5]) {
      for (const d2 of PIPE_D2_OPTIONS) {
        const s = pipeState({ v1, d2Mm: d2 })
        expect(s.a1Cm2 * s.v1).toBeCloseTo(s.a2Cm2 * s.v2, 9) // cm²·m/s 同比例
        expect(s.headEqOk).toBe(true)
        expect(s.p1Pa + 0.5 * RHO_WATER * s.v1 * s.v1).toBeCloseTo(RHO_WATER * G_ACC * PIPE_HEAD_M, 6)
        expect(s.p2Pa + 0.5 * RHO_WATER * s.v2 * s.v2).toBeCloseTo(RHO_WATER * G_ACC * PIPE_HEAD_M, 6)
        expect(s.deltaPPa).toBeCloseTo(0.5 * RHO_WATER * (s.v2 * s.v2 - s.v1 * s.v1), 6)
        expect(s.p1Pa).toBeCloseTo(RHO_WATER * G_ACC * s.h1Cm / 100, 6)
        expect(s.p2Pa).toBeCloseTo(RHO_WATER * G_ACC * s.h2Cm / 100, 6)
      }
    }
  })

  it('细处流速大、压强小：全部档位 h₂ < h₁、Δh > 0 且细管液柱不会被吸空（h₂ > 0）', () => {
    let minH2 = Infinity
    let minScale = ''
    for (const v1 of [0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5]) {
      for (const d2 of PIPE_D2_OPTIONS) {
        const s = pipeState({ v1, d2Mm: d2 })
        expect(s.v2).toBeGreaterThan(s.v1)
        expect(s.h2Cm).toBeGreaterThan(0)
        expect(s.positiveHead).toBe(true)
        expect(s.h2Cm).toBeLessThan(s.h1Cm)
        expect(s.deltaHCm).toBeGreaterThan(0)
        expect(s.h1Cm).toBeLessThan(55)
        if (s.h2Cm < minH2) { minH2 = s.h2Cm; minScale = `${v1}|${d2}` }
      }
    }
    // 最小 h₂ 出现在 v₁ = 0.50 m/s、细管 Ø16 mm（k = 6.25 → v₂ = 3.125 m/s）
    expect(minScale).toBe('0.5|16')
    expect(minH2).toBeCloseTo(55 - 3.125 * 3.125 / 20 * 100, 6) // 6.171875 cm
    expect(minH2).toBeGreaterThan(6)
    expect(minH2).toBeLessThan(6.2)
  })

  it('控制变量：固定细管，v₁ 越大 Δh 越大；固定 v₁ = 0.40，细管越细（k 越大）h₂ 越低', () => {
    const ds = [0.2, 0.3, 0.4, 0.5].map((v1) => pipeState({ v1, d2Mm: 20 }))
    for (let i = 1; i < ds.length; i++) expect(ds[i].deltaHCm).toBeGreaterThan(ds[i - 1].deltaHCm)
    // v₁ = 0.40：Ø30 → k = 16/9 = 1.778; Ø20 → 4; Ø16 → 6.25
    const r30 = pipeState({ v1: 0.4, d2Mm: 30 })
    const r20 = pipeState({ v1: 0.4, d2Mm: 20 })
    const r16 = pipeState({ v1: 0.4, d2Mm: 16 })
    expect(r30.k).toBeCloseTo(16 / 9, 10)
    expect(r30.v2).toBeCloseTo(0.4 * 16 / 9, 10)
    expect(r30.h2Cm).toBeCloseTo(55 - (0.4 * 16 / 9) ** 2 / 20 * 100, 9) // 52.472 cm
    expect(r30.h2Cm).toBeCloseTo(52.472, 3)
    expect(r20.h2Cm).toBeCloseTo(42.2, 9)
    expect(r16.k).toBeCloseTo(6.25, 10)
    expect(r16.h2Cm).toBeCloseTo(23.75, 9)
    expect(r30.h2Cm).toBeGreaterThan(r20.h2Cm)
    expect(r20.h2Cm).toBeGreaterThan(r16.h2Cm)
    expect(r30.deltaHCm).toBeLessThan(r20.deltaHCm)
    expect(r20.deltaHCm).toBeLessThan(r16.deltaHCm)
  })

  it('输入夹取：v₁ 0.20–0.50（步进 0.05）、细管只取 30/20/16 mm；非法值回默认', () => {
    expect(PIPE_V1_MIN).toBe(0.2)
    expect(PIPE_V1_MAX).toBe(0.5)
    expect(PIPE_V1_DEFAULT).toBe(0.4)
    expect(PIPE_HEAD_M).toBe(0.55)
    expect(clampPipeV1(0.33)).toBe(0.35)
    expect(clampPipeV1(0.1)).toBe(0.2)
    expect(clampPipeV1(9)).toBe(0.5)
    expect(clampPipeV1('abc')).toBe(0.4)
    expect(clampPipeV1(NaN)).toBe(0.4)
    expect(clampPipeD2(22)).toBe(20)
    expect(clampPipeD2(31)).toBe(30)
    expect(clampPipeD2(10)).toBe(16)
    expect(clampPipeD2(undefined)).toBe(20)
    expect(pipeAreaRatio(30)).toBeCloseTo(16 / 9, 10)
    expect(pipeArea2M2(20)).toBeCloseTo(Math.PI * 0.01 * 0.01, 12)
  })

  it('记录去重与结论判定（同一细管 2 档 v₁ + 同一 v₁ 换 2 种细管）', () => {
    const r1 = makePipeRecord({ v1: 0.2, d2Mm: 20 })
    const r2 = makePipeRecord({ v1: 0.4, d2Mm: 20 })
    expect(findPipeRecord([r1, r2], 0.2, 20)).toBe(r1)
    expect(findPipeRecord([r1, r2], 0.3, 20)).toBeNull()
    expect(r1.key).toBe('0.2|20')

    let c = concludePipe([])
    expect(c.done).toBe(false)
    expect(c.hint).toContain('同一细管')

    c = concludePipe([r1, r2])
    expect(c.thinOk).toBe(true)
    expect(c.areaOk).toBe(false)
    expect(c.done).toBe(false)
    expect(c.hint).toContain('换细管')

    // 只有同一 v₁ 的 2 种细管、缺少同一细管的 2 档流速 → 不能得「同一细管」结论
    let c2 = concludePipe([makePipeRecord({ v1: 0.4, d2Mm: 30 }), makePipeRecord({ v1: 0.4, d2Mm: 16 })])
    expect(c2.areaOk).toBe(true)
    expect(c2.thinOk).toBe(false)
    expect(c2.done).toBe(false)

    c = concludePipe([r1, r2, makePipeRecord({ v1: 0.4, d2Mm: 30 }), makePipeRecord({ v1: 0.4, d2Mm: 16 })])
    expect(c.thinOk).toBe(true)
    expect(c.areaOk).toBe(true)
    expect(c.done).toBe(true)
    expect(c.hint).toBe('')
    expect(c.summary).toContain('A₁v₁ = A₂v₂')
  })
})

describe('B 机翼升力（风洞 + 托盘秤 · 理想薄翼模型）', () => {
  it('机翼 S = 0.025 m²（250 cm²）、重力 G = 2.5 N', () => {
    expect(WING_AREA_M2).toBeCloseTo(0.025, 12)
    expect(WING_WEIGHT_N).toBeCloseTo(2.5, 12)
    expect(WING_ALPHAS).toEqual([0, 4, 8])
  })

  it('升力系数 C_L = 2π·sin(α + α₀)：上凸下平 α₀ = 2°、对称翼 α₀ = 0°', () => {
    expect(wingTypeOf('cambered').alpha0Deg).toBe(2)
    expect(wingTypeOf('sym').alpha0Deg).toBe(0)
    expect(wingTypeOf('nope').id).toBe('cambered')
    expect(liftCoeff('cambered', 0)).toBeCloseTo(2 * Math.PI * Math.sin(2 * Math.PI / 180), 12)
    expect(liftCoeff('cambered', 0)).toBeCloseTo(0.2193, 4)
    expect(liftCoeff('cambered', 4)).toBeCloseTo(2 * Math.PI * Math.sin(6 * Math.PI / 180), 12)
    expect(liftCoeff('cambered', 4)).toBeCloseTo(0.656772, 6)
    expect(liftCoeff('cambered', 8)).toBeCloseTo(2 * Math.PI * Math.sin(10 * Math.PI / 180), 12)
    expect(liftCoeff('cambered', 8)).toBeCloseTo(1.091064, 6)
    expect(liftCoeff('sym', 0)).toBe(0)
    expect(liftCoeff('sym', 4)).toBeCloseTo(2 * Math.PI * Math.sin(4 * Math.PI / 180), 12)
    expect(liftCoeff('sym', 8)).toBeCloseTo(0.874450, 6)
    expect(liftCoeff('cambered', 4)).toBeGreaterThan(liftCoeff('sym', 4))
    expect(liftCoeff('cambered', 0)).toBeGreaterThan(0) // 上凸下平 0° 迎角也有升力
  })

  it('默认（v = 8 m/s、迎角 4°、上凸下平）：q = 39.2 Pa、Δp = 25.74 Pa、F = 0.64 N、示数 1.86 N', () => {
    const s = wingState()
    expect(s.v).toBe(8)
    expect(s.alphaDeg).toBe(4)
    expect(s.typeId).toBe('cambered')
    expect(s.qPa).toBeCloseTo(0.5 * 1.225 * 64, 12) // 39.2
    expect(s.qPa).toBeCloseTo(39.2, 10)
    expect(s.cl).toBeCloseTo(0.656772, 6)
    expect(s.deltaPPa).toBeCloseTo(39.2 * s.cl, 10)
    expect(s.deltaPPa).toBeCloseTo(25.7455, 3)
    expect(s.liftN).toBeCloseTo(s.deltaPPa * 0.025, 10)
    expect(s.liftN).toBeCloseTo(0.64364, 5)
    expect(s.scaleN).toBeCloseTo(2.5 - s.liftN, 12)
    expect(s.scaleN).toBeCloseTo(1.85636, 5)
    expect(s.weightN).toBe(2.5)
    expect(s.lifted).toBe(false)
    expect(s.deltaHMm).toBeCloseTo(s.deltaPPa / 10000 * 1000, 10)
    expect(s.deltaHMm).toBeCloseTo(2.5745, 3)
  })

  it('三档风速 v∞ = 4 / 8 / 12 m/s（迎角 4°）：F = 0.16 / 0.64 / 1.45 N，示数 2.34 / 1.86 / 1.05 N，F ∝ v²', () => {
    const f4 = wingState({ v: 4, alphaDeg: 4, typeId: 'cambered' })
    const f8 = wingState({ v: 8, alphaDeg: 4, typeId: 'cambered' })
    const f12 = wingState({ v: 12, alphaDeg: 4, typeId: 'cambered' })
    expect(f4.liftN).toBeCloseTo(0.16091, 5)
    expect(f8.liftN).toBeCloseTo(0.64364, 5)
    expect(f12.liftN).toBeCloseTo(1.44818, 5)
    expect(f8.liftN / f4.liftN).toBeCloseTo(4, 10)
    expect(f12.liftN / f4.liftN).toBeCloseTo(9, 10)
    expect(f4.scaleN).toBeCloseTo(2.33909, 5)
    expect(f8.scaleN).toBeCloseTo(1.85636, 5)
    expect(f12.scaleN).toBeCloseTo(1.05182, 5)
    expect(f4.scaleN + f4.liftN).toBeCloseTo(2.5, 12)
    expect(f12.scaleN + f12.liftN).toBeCloseTo(2.5, 12)
  })

  it('全参数范围：示数 N = G − F ≥ 0（不会吹离托盘），最大升力在 v = 12、迎角 8°、上凸下平', () => {
    let maxLift = 0
    let minScale = Infinity
    for (let v = 0; v <= WING_V_MAX; v += 1) {
      for (const a of WING_ALPHAS) {
        for (const t of ['cambered', 'sym']) {
          const s = wingState({ v, alphaDeg: a, typeId: t })
          expect(s.lifted).toBe(false)
          expect(s.scaleN).toBeGreaterThanOrEqual(0)
          expect(s.scaleN + s.liftN).toBeCloseTo(2.5, 10)
          if (s.liftN > maxLift) maxLift = s.liftN
          if (s.scaleN < minScale) minScale = s.scaleN
        }
      }
    }
    expect(maxLift).toBeCloseTo(0.5 * 1.225 * 144 * liftCoeff('cambered', 8) * 0.025, 10)
    expect(maxLift).toBeCloseTo(2.40580, 5)
    expect(maxLift).toBeLessThan(2.5)
    expect(minScale).toBeCloseTo(2.5 - maxLift, 10)
    expect(minScale).toBeGreaterThan(0.09)
    expect(minScale).toBeCloseTo(0.0942, 4)
  })

  it('静止（v = 0）无升力、示数 = 重力；对称翼 0° 迎角任何风速升力都为 0', () => {
    const s0 = wingState({ v: 0, alphaDeg: 4, typeId: 'cambered' })
    expect(s0.qPa).toBe(0)
    expect(s0.liftN).toBe(0)
    expect(s0.scaleN).toBe(2.5)
    const sym0 = wingState({ v: 12, alphaDeg: 0, typeId: 'sym' })
    expect(sym0.cl).toBe(0)
    expect(sym0.liftN).toBe(0)
    expect(sym0.scaleN).toBe(2.5)
    const cam0 = wingState({ v: 12, alphaDeg: 0, typeId: 'cambered' })
    expect(cam0.liftN).toBeGreaterThan(0)
    expect(cam0.scaleN).toBeLessThan(2.5)
  })

  it('迎角越大升力越大（同风速 8 m/s）：上凸下平 0° < 4° < 8°；对称翼 0° = 0 < 4° < 8°', () => {
    const c = [0, 4, 8].map((a) => wingState({ v: 8, alphaDeg: a, typeId: 'cambered' }).liftN)
    expect(c[0]).toBeLessThan(c[1])
    expect(c[1]).toBeLessThan(c[2])
    expect(c[0]).toBeCloseTo(0.21489, 5)
    expect(c[1]).toBeCloseTo(0.64364, 5)
    expect(c[2]).toBeCloseTo(1.06924, 5)
    const s = [0, 4, 8].map((a) => wingState({ v: 8, alphaDeg: a, typeId: 'sym' }).liftN)
    expect(s[0]).toBe(0)
    expect(s[1]).toBeGreaterThan(0)
    expect(s[2]).toBeGreaterThan(s[1])
    // 同风速同迎角：上凸下平的升力大于对称翼
    for (const a of [0, 4, 8]) {
      expect(wingState({ v: 8, alphaDeg: a, typeId: 'cambered' }).liftN).toBeGreaterThan(wingState({ v: 8, alphaDeg: a, typeId: 'sym' }).liftN)
    }
  })

  it('输入夹取：风速 0–12（整数 m/s）、迎角只取 0/4/8°', () => {
    expect(clampWingV(7.6)).toBe(8)
    expect(clampWingV(-3)).toBe(0)
    expect(clampWingV(99)).toBe(12)
    expect(clampWingV('x')).toBe(8)
    expect(clampWingAlpha(3)).toBe(4)
    expect(clampWingAlpha(7)).toBe(8)
    expect(clampWingAlpha(100)).toBe(8)
    expect(clampWingAlpha(-1)).toBe(0)
    expect(clampWingAlpha(undefined)).toBe(4)
  })

  it('记录去重与结论判定（风速 / 迎角 / 翼型 三类）', () => {
    const r4 = makeWingRecord({ v: 4, alphaDeg: 4, typeId: 'cambered' })
    const r8 = makeWingRecord({ v: 8, alphaDeg: 4, typeId: 'cambered' })
    const r12 = makeWingRecord({ v: 12, alphaDeg: 4, typeId: 'cambered' })
    expect(r4.key).toBe('4|4|cambered')
    expect(findWingRecord([r4, r8], 8, 4, 'cambered')).toBe(r8)
    expect(findWingRecord([r4, r8], 8, 4, 'sym')).toBeNull()

    let c = concludeWing([])
    expect(c.done).toBe(false)
    expect(c.hint).toContain('风速')

    c = concludeWing([r4, r8, r12])
    expect(c.speedOk).toBe(true)
    expect(c.alphaOk).toBe(false)
    expect(c.shapeOk).toBe(false)
    expect(c.done).toBe(false)
    expect(c.hint).toContain('迎角')

    // 同风速 8 m/s 记录迎角 0°、8°（4° 已有）
    const a0 = makeWingRecord({ v: 8, alphaDeg: 0, typeId: 'cambered' })
    const a8 = makeWingRecord({ v: 8, alphaDeg: 8, typeId: 'cambered' })
    c = concludeWing([r4, r8, r12, a0, a8])
    expect(c.alphaOk).toBe(true)
    expect(c.shapeOk).toBe(false)
    expect(c.done).toBe(false)
    expect(c.hint).toContain('翼型')

    const sym8 = makeWingRecord({ v: 8, alphaDeg: 4, typeId: 'sym' })
    c = concludeWing([r4, r8, r12, a0, a8, sym8])
    expect(c.speedOk).toBe(true)
    expect(c.alphaOk).toBe(true)
    expect(c.shapeOk).toBe(true)
    expect(c.done).toBe(true)
    expect(c.hint).toBe('')
    expect(c.summary).toContain('F = Δp·S = ½ρv∞²·S·C_L')

    // 只有迎角对比（同一风速 8 m/s 的三档迎角），不能得「风速」结论
    c = concludeWing([a0, r8, a8])
    expect(c.alphaOk).toBe(true)
    expect(c.speedOk).toBe(false)
    expect(c.done).toBe(false)
  })
})

describe('C 吹纸实验（气体射流）', () => {
  it('两张纸 10 cm × 20 cm：单面 S = 0.02 m²、自然间距 4 cm', () => {
    expect(PAPER_AREA_M2).toBeCloseTo(0.02, 12)
    expect(PAPER_GAP0_CM).toBe(4)
    expect(PAPER_V_MAX).toBe(16)
    expect(PAPER_V_DEFAULT).toBe(10)
  })

  it('默认 v = 10 m/s：Δp = ½ρv² = 61.25 Pa，纸间 p内 = 101.26 kPa，F = 1.225 N，Δh = 6.1 mm', () => {
    const s = paperState()
    expect(s.v).toBe(10)
    expect(s.deltaPPa).toBeCloseTo(0.5 * 1.225 * 100, 12)
    expect(s.deltaPPa).toBeCloseTo(61.25, 10)
    expect(s.pOutPa).toBe(101325)
    expect(s.pInPa).toBeCloseTo(101263.75, 9)
    expect(s.forceN).toBeCloseTo(61.25 * 0.02, 12)
    expect(s.forceN).toBeCloseTo(1.225, 10)
    expect(s.deltaHMm).toBeCloseTo(6.125, 9)
    expect(s.closeFrac).toBeCloseTo(61.25 / 156.8, 10)
    expect(s.closeFrac).toBeCloseTo(0.3906, 4)
    expect(s.pInPa).toBeLessThan(s.pOutPa) // 纸间压强小、外侧压强大
  })

  it('边界：v = 0 → 无压强差、纸间 = 大气压；v = 16 → Δp = 156.8 Pa（Δp ∝ v²）', () => {
    const z = paperState({ v: 0 })
    expect(z.deltaPPa).toBe(0)
    expect(z.forceN).toBe(0)
    expect(z.pInPa).toBe(101325)
    expect(z.closeFrac).toBe(0)
    const m = paperState({ v: 16 })
    expect(m.deltaPPa).toBeCloseTo(156.8, 9)
    expect(m.forceN).toBeCloseTo(3.136, 9)
    expect(m.deltaHMm).toBeCloseTo(15.68, 9)
    expect(m.closeFrac).toBe(1)
    expect(m.deltaPPa / 61.25).toBeCloseTo((16 / 10) ** 2, 10)
    // v 越界夹取
    expect(paperState({ v: -5 }).v).toBe(0)
    expect(paperState({ v: 99 }).v).toBe(16)
    expect(clampPaperV(7.4)).toBe(7)
    expect(clampPaperV('x')).toBe(10)
    // 单调：v 越大 Δp 越大
    let prev = -1
    for (let v = 0; v <= 16; v += 1) {
      const cur = paperState({ v }).deltaPPa
      expect(cur).toBeGreaterThan(prev)
      prev = cur
    }
  })

  it('记录与结论：≥3 组不同风速且 Δp/v² 恒定才算完成', () => {
    const p6 = makePaperRecord({ v: 6 })
    const p10 = makePaperRecord({ v: 10 })
    const p14 = makePaperRecord({ v: 14 })
    const p0 = makePaperRecord({ v: 0 })
    expect(p10.key).toBe('10')
    expect(findPaperRecord([p6, p10, p14], 14)).toBe(p14)
    expect(findPaperRecord([p6, p10], 14)).toBeNull()

    let c = concludePaper([])
    expect(c.done).toBe(false)
    expect(c.hint).toContain('3 组')

    c = concludePaper([p6, p10])
    expect(c.done).toBe(false)
    expect(c.hint).toContain('2/3')

    c = concludePaper([p6, p10, p14])
    expect(c.done).toBe(true)
    expect(c.hint).toBe('')
    expect(c.summary).toContain('压向中间')

    // v = 0 的静止对照不计入有效组；p6/p10/p14 仍可完成
    c = concludePaper([p0, p6, p10, p14])
    expect(c.done).toBe(true)
    // 只有 v = 0 + 两组正风速 → 不足 3 组
    c = concludePaper([p0, p6, p10])
    expect(c.done).toBe(false)
  })
})

describe('格式化', () => {
  it('流速 / 比值 / 液柱 / 压强 / 流量 / 升力 / 水柱 / kPa', () => {
    expect(formatSpeed(1.6)).toBe('1.60 m/s')
    expect(formatSpeed(0.4)).toBe('0.40 m/s')
    expect(formatSpeed(NaN)).toBe('—')
    expect(formatRatioNum(4)).toBe('4')
    expect(formatRatioNum(16 / 9)).toBe('1.78')
    expect(formatRatioNum(6.25)).toBe('6.25')
    expect(formatHeadCm(42.2)).toBe('42.2 cm')
    expect(formatPa(1200)).toBe('1200 Pa')
    expect(formatPa(25.738)).toBe('26 Pa')
    expect(formatQ(0.5026548)).toBe('0.50 L/s')
    expect(formatAreaCm2(12.56637)).toBe('12.57 cm²')
    expect(formatCl(0.65659)).toBe('0.657')
    expect(formatForceN(0.64346)).toBe('0.64 N')
    expect(formatForceN(1.4478)).toBe('1.45 N')
    expect(formatMmWater(6.125)).toBe('6.1 mm')
    expect(formatKpa1(101263.75)).toBe('101.26 kPa')
    expect(formatForceN(null)).toBe('—')
  })
})