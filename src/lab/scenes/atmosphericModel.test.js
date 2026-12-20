import { describe, it, expect } from 'vitest'
import {
  STD_ATM_PA, HG_PA_PER_MM, AIR_LEAK_PA, TUBE_LENGTH_MM,
  clampExtKpa, clampTiltDeg, clampTubeMm, clampAltM, clampRCm, clampPInKpa, clampPullKN,
  mercuryHeightMm, pressureFromHgMm, torricelli,
  altitudePressurePa, altitudeHgMm, altitudeInfo,
  magAreaM2, magAreaCm2, magForceN, magdeburg,
  makeTorrRecord, findTorrRecord, concludeTorr,
  makeAltRecord, findAltRecord, concludeAlt,
  makeMagRecord, findMagRecord, concludeMag,
  formatKpa, formatKpaVal, formatHgMm, formatForce, formatTon, formatAreaCm2, formatAlt,
} from './atmosphericModel'

describe('托里拆利模型', () => {
  it('标准大气压对应约 760 mm 水银柱（ρ=13600, g=9.8）', () => {
    expect(HG_PA_PER_MM).toBeCloseTo(133.28, 6)
    expect(mercuryHeightMm(STD_ATM_PA)).toBeCloseTo(760.24, 1)
    // 760 mm → 101292.8 Pa，与标准大气压相差 < 0.05%
    expect(Math.abs(pressureFromHgMm(760) - STD_ATM_PA) / STD_ATM_PA).toBeLessThan(5e-4)
  })

  it('默认参数：h = 760.2 mm，竖直无倾斜 L = h，管长足够', () => {
    const m = torricelli({})
    expect(m.extKpa).toBeCloseTo(101.325, 6)
    expect(m.hMm).toBeCloseTo(760.24, 1)
    expect(m.slantMm).toBeCloseTo(m.hMm, 6)
    expect(m.gasPa).toBe(0)
    expect(m.enough).toBe(true)
  })

  it('管径粗细不影响水银柱高度', () => {
    const hs = [8, 16, 24].map((tubeMm) => torricelli({ tubeMm }).hMm)
    expect(hs[0]).toBeCloseTo(hs[1], 9)
    expect(hs[2]).toBeCloseTo(hs[1], 9)
  })

  it('倾斜：竖直高度不变，斜长 L = h/cosθ', () => {
    const a = torricelli({ tiltDeg: 0 })
    const b = torricelli({ tiltDeg: 30 })
    expect(b.hMm).toBeCloseTo(a.hMm, 9)
    expect(b.slantMm).toBeCloseTo(a.hMm / Math.cos(Math.PI / 6), 6)
    expect(b.slantMm).toBeGreaterThan(a.slantMm + 80)
  })

  it('最极端（105 kPa、35°、管长 1000 mm）仍留有真空，不溢出管顶', () => {
    const m = torricelli({ extKpa: 105, tiltDeg: 35 })
    expect(m.hMm).toBeCloseTo(787.8, 1)
    expect(m.slantMm).toBeLessThan(TUBE_LENGTH_MM - 20)
    expect(m.enough).toBe(true)
  })

  it('外界气压越高，水银柱越高（80 → 105 kPa）', () => {
    const lo = torricelli({ extKpa: 80 })
    const hi = torricelli({ extKpa: 105 })
    expect(lo.hMm).toBeCloseTo(600.24, 1)
    expect(hi.hMm).toBeCloseTo(787.8, 1)
  })

  it('混入空气：p外 = p气 + ρgh → h 变小，对应 (p外 − 20 kPa)/(ρg)', () => {
    const m = torricelli({ leak: true })
    expect(m.gasPa).toBe(AIR_LEAK_PA)
    expect(m.hMm).toBeCloseTo(mercuryHeightMm(STD_ATM_PA - AIR_LEAK_PA), 6)
    expect(m.hMm).toBeCloseTo(610.2, 1)
    expect(m.hMm).toBeLessThan(torricelli({ leak: false }).hMm - 100)
  })

  it('夹取：外界气压 80–105 kPa、倾角 0–35°（5° 步进）、管径 8–24 mm', () => {
    expect(clampExtKpa(10)).toBe(80)
    expect(clampExtKpa(999)).toBe(105)
    expect(clampExtKpa('x')).toBeCloseTo(101.325, 6)
    expect(clampTiltDeg(37)).toBe(35)
    expect(clampTiltDeg(12)).toBe(10)
    expect(clampTiltDeg(-3)).toBe(0)
    expect(clampTubeMm(7)).toBe(8)
    expect(clampTubeMm(50)).toBe(24)
    expect(clampTubeMm(15)).toBe(16)
  })

  it('记录去重与三类结论：管径 / 倾斜 / 混入空气', () => {
    let recs = []
    const add = (o) => {
      const r = makeTorrRecord(o)
      if (!findTorrRecord(recs, o)) recs = [...recs, r]
    }
    // 只有管径对比
    add({ tubeMm: 8 }); add({ tubeMm: 24 })
    let c = concludeTorr(recs)
    expect(c.thickOk).toBe(true)
    expect(c.tiltOk).toBe(false)
    expect(c.done).toBe(false)
    expect(c.hint).toContain('倾斜')
    // 加倾斜（与已有记录同管径 Ø8 mm）
    add({ tubeMm: 8, tiltDeg: 30 })
    c = concludeTorr(recs)
    expect(c.tiltOk).toBe(true)
    expect(c.leakOk).toBe(false)
    expect(c.hint).toContain('混入空气')
    // 加混空气（同管径 Ø8 mm、同倾角 0°）
    add({ tubeMm: 8, leak: true })
    c = concludeTorr(recs)
    expect(c.leakOk).toBe(true)
    expect(c.done).toBe(true)
    expect(recs.length).toBe(4)
  })

  it('倾斜对比要求 L 随 θ 变大；只有 0°、5° 两档时依然成立', () => {
    const recs = [makeTorrRecord({ tiltDeg: 0 }), makeTorrRecord({ tiltDeg: 5 })]
    expect(concludeTorr(recs).tiltOk).toBe(true)
    expect(concludeTorr(recs).thickOk).toBe(false)
  })
})

describe('海拔与气压（ISA）', () => {
  it('海平面 101325 Pa / 760.2 mmHg；随海拔严格递减', () => {
    expect(altitudePressurePa(0)).toBeCloseTo(101325, 6)
    expect(altitudeHgMm(0)).toBeCloseTo(760.24, 1)
    let prev = Infinity
    for (let h = 0; h <= 9000; h += 300) {
      const p = altitudePressurePa(h)
      expect(p).toBeLessThan(prev)
      prev = p
    }
  })

  it('关键海拔与手册值一致（3000 m、6000 m、8848 m、9000 m）', () => {
    expect(altitudePressurePa(3000) / 1000).toBeCloseTo(70.11, 1)
    expect(altitudePressurePa(6000) / 1000).toBeCloseTo(47.18, 1)
    expect(altitudePressurePa(8848) / 1000).toBeCloseTo(31.44, 1)
    expect(altitudePressurePa(9000) / 1000).toBeCloseTo(30.74, 1)
    expect(altitudeHgMm(9000)).toBeCloseTo(230.66, 1)
  })

  it('近地面约每升高 12 m 降 1 mmHg（局部近似）', () => {
    const d = altitudeHgMm(0) - altitudeHgMm(12)
    expect(d).toBeGreaterThan(0.7)
    expect(d).toBeLessThan(1.6)
    // 但 3000→3012 m 的降幅已明显小于海平面附近
    const dHigh = altitudeHgMm(3000) - altitudeHgMm(3012)
    expect(dHigh).toBeLessThan(d)
  })

  it('夹取与 altitudeInfo：0–9000 m、100 m 步进', () => {
    expect(clampAltM(-50)).toBe(0)
    expect(clampAltM(12000)).toBe(9000)
    expect(clampAltM(1864)).toBe(1864)
    const info = altitudeInfo(3650)
    expect(info.altM).toBe(3650) // 快捷点保留真实海拔
    expect(info.kpa).toBeCloseTo(64.5, 1)
  })

  it('结论：≥3 个不同海拔且气压严格递减才完成', () => {
    let recs = [makeAltRecord(0), makeAltRecord(3000)]
    expect(concludeAlt(recs).done).toBe(false)
    expect(concludeAlt(recs).hint).toContain('3 个')
    recs = [...recs, makeAltRecord(8848)]
    const c = concludeAlt(recs)
    expect(c.done).toBe(true)
    expect(c.altOk).toBe(true)
    // 重复记录去重
    expect(findAltRecord(recs, 3000)).toBeTruthy()
    expect(makeAltRecord(0).key).toBe('0')
  })
})

describe('马德堡半球模型', () => {
  it('R=20 cm：S = πR² ≈ 1256.64 cm²，标准大气压 + 真空 F ≈ 12.73 kN', () => {
    expect(magAreaCm2(20)).toBeCloseTo(1256.637, 2)
    const m = magdeburg({ rCm: 20, pInKpa: 0 })
    expect(m.deltaPa).toBeCloseTo(101325, 6)
    expect(m.forceN).toBeCloseTo(12732.8, 0)
    expect(m.forceKn).toBeCloseTo(12.73, 2)
    expect(m.tons).toBeCloseTo(1.27, 2)
  })

  it('R 翻倍 → 面积 ×4、拉力 ×4（10 / 20 / 30 cm）', () => {
    const f10 = magForceN(10, 0)
    const f20 = magForceN(20, 0)
    const f30 = magForceN(30, 0)
    expect(f10).toBeCloseTo(3183.2, 0)
    expect(f20 / f10).toBeCloseTo(4, 6)
    expect(f30 / f10).toBeCloseTo(9, 6)
    expect(f30 / f20).toBeCloseTo(2.25, 6)
  })

  it('球内留 50 kPa 空气：Δp 减半 → F 减半；球内 = 大气压 → F = 0', () => {
    const f0 = magForceN(20, 0)
    const f50 = magForceN(20, 50)
    expect(f50).toBeCloseTo(6449.6, 0)
    expect(f50).toBeCloseTo(f0 * (101.325 - 50) / 101.325, 4)
    expect(magForceN(20, 100)).toBeCloseTo(166.5, 0) /* Δp=1.325 kPa × 0.12566 m² */
  })

  it('拉力滑杆 0–30 kN 覆盖全部读数（最大 28.65 kN）且最小读数不是 0 而是正值', () => {
    expect(magForceN(30, 0)).toBeCloseTo(28649.1, 0)
    expect(magForceN(30, 0) / 1000).toBeLessThan(30)
    expect(magForceN(10, 100)).toBeCloseTo(41.6, 0)
    expect(magForceN(10, 0)).toBeCloseTo(3183.2, 0)
  })

  it('面积换算：1 cm² = 1e-4 m²', () => {
    expect(magAreaM2(10)).toBeCloseTo(Math.PI * 0.01, 9)
    expect(magAreaM2(10)).toBeCloseTo(0.0314159, 6)
  })

  it('夹取：半径 10–30 cm、球内气压 0–100 kPa（5 kPa 步进）、拉力 0–30 kN', () => {
    expect(clampRCm(5)).toBe(10)
    expect(clampRCm(99)).toBe(30)
    expect(clampPInKpa(103)).toBe(100)
    expect(clampPInKpa(-4)).toBe(0)
    expect(clampPInKpa(52)).toBe(50)
    expect(clampPullKN(50)).toBe(30)
    expect(clampPullKN(-1)).toBe(0)
    expect(clampPullKN(12.3)).toBe(12.5)
  })

  it('记录去重与结论：真空对比 + 半径对比', () => {
    let recs = []
    const add = (rCm, pInKpa) => {
      if (!findMagRecord(recs, rCm, pInKpa)) recs = [...recs, makeMagRecord(rCm, pInKpa)]
    }
    // 同一半径：0 与 50 kPa
    add(20, 0); add(20, 50)
    let c = concludeMag(recs)
    expect(c.vacOk).toBe(true)
    expect(c.sizeOk).toBe(false)
    expect(c.done).toBe(false)
    expect(c.hint).toContain('半径')
    // 换半径（同 pIn=0）
    add(10, 0); add(30, 0)
    c = concludeMag(recs)
    expect(c.sizeOk).toBe(true)
    expect(c.done).toBe(true)
    expect(c.vacOk).toBe(true)
  })
})

describe('格式化', () => {
  it('kPa / mmHg / N / kN / t / 面积 / 海拔', () => {
    expect(formatKpa(101325)).toBe('101.3 kPa')
    expect(formatKpaVal(70.108)).toBe('70.1 kPa')
    expect(formatHgMm(760.24)).toBe('760 mmHg')
    expect(formatForce(180)).toBe('180 N')
    expect(formatForce(12732.8)).toBe('12.73 kN')
    expect(formatTon(12732.8)).toBe('1.27 t')
    expect(formatAreaCm2(1256.637)).toBe('1256.64 cm²')
    expect(formatAlt(8848)).toBe('8848 m')
    expect(formatKpa(null)).toBe('—')
  })
})