import { describe, it, expect } from 'vitest'
import {
  H_PLANCK, C_LIGHT, K_BOLTZ,
  WIEN_B, SIGMA_SB, T_MIN, T_MAX, T_DEFAULT, T_STEP, T_PRESETS, RECORD_TS, SWEEP_DUR,
  LAM_MAX, VIS_MIN, VIS_MAX, planck, wienPeakNm, wienProduct, planckRel, planckPeak,
  totalExitance, relativePower, rayleighJeans, rayleighJeansRel, wienDistribution,
  wienDistributionRel, blackbodyRGB, spectralRGB, rgbStr, colorLabel, supStr, fmtPower,
} from './blackbodyModel'

const argmax = (T, a = 30, b = 3000, step = 0.5) => {
  let bestL = a
  let bestV = -1
  for (let l = a; l <= b; l += step) {
    const v = planck(l, T)
    if (v > bestV) { bestV = v; bestL = l }
  }
  return bestL
}

describe('维恩位移定律 λ_m·T = 2.898×10⁶ nm·K', () => {
  it('典型温度（课本口径）', () => {
    expect(wienPeakNm(5800)).toBeCloseTo(499.66, 1) // 太阳表面 ≈ 500 nm
    expect(wienPeakNm(3000)).toBeCloseTo(966, 0)
    expect(wienPeakNm(2000)).toBeCloseTo(1449, 0)
    expect(wienPeakNm(1000)).toBeCloseTo(2898, 0)
    expect(wienPeakNm(8000)).toBeCloseTo(362.25, 1)
    expect(wienPeakNm(6000)).toBeCloseTo(483, 0)
  })

  it('λ_m·T 为常数 2.898（×10⁶ nm·K）', () => {
    for (const T of T_PRESETS) expect(wienProduct(T)).toBeCloseTo(2.898, 9)
    expect(WIEN_B).toBeCloseTo(2.898e-3, 12)
  })

  it('温度越高峰值波长越短（单调递减）', () => {
    let prev = Infinity
    for (let T = T_MIN; T <= T_MAX; T += 500) {
      const lam = wienPeakNm(T)
      expect(lam).toBeLessThan(prev)
      prev = lam
    }
    expect(wienPeakNm(4000)).toBeLessThan(wienPeakNm(2000))
    expect(wienPeakNm(4000)).toBeCloseTo(wienPeakNm(2000) / 2, 6) // 温度翻倍 → 波长减半
  })

  it('越界温度有保护', () => {
    expect(Number.isNaN(wienPeakNm(0))).toBe(true)
    expect(Number.isNaN(wienPeakNm(-100))).toBe(true)
    expect(Number.isNaN(wienProduct(0))).toBe(true)
  })
})

describe('普朗克公式 M_λ(λ,T)', () => {
  it('典型值：5800 K、λ = 500 nm 约 8.46×10¹³ W/m³', () => {
    const v = planck(500, 5800)
    expect(v / 1e13).toBeGreaterThan(8.0)
    expect(v / 1e13).toBeLessThan(9.0)
  })

  it('峰值位置与维恩位移定律一致（误差 < 1 nm）', () => {
    for (const T of [3000, 4000, 5800, 8000]) {
      const lam = argmax(T)
      expect(Math.abs(lam - wienPeakNm(T))).toBeLessThan(1)
    }
  })

  it('峰值归一谱：峰值处为 1，其余都小于 1', () => {
    for (const T of [2000, 5800, 8000]) {
      expect(planckRel(wienPeakNm(T), T)).toBeCloseTo(1, 9)
      for (const lam of [200, 380, 600, 800, 1200, 2000, 2900]) {
        if (Math.abs(lam - wienPeakNm(T)) < 2) continue
        expect(planckRel(lam, T)).toBeLessThan(1)
        expect(planckRel(lam, T)).toBeGreaterThan(0)
      }
    }
    // 5800 K：λ 加倍的相对强度 = (1/2)⁵·(e^{x_m}−1)/(e^{2x_m}−1) ≈ 0.404
    expect(planckRel(1000, 5800)).toBeCloseTo(0.404, 2)
    // 短波侧（300 nm）比峰值低但比长波侧对称位置低得慢：曲线不对称、短波侧更陡
    expect(planckRel(300, 5800)).toBeGreaterThan(planckRel(2340, 5800))
  })

  it('同一波长处温度越高辐出度越大（整条曲线随 T 抬高）', () => {
    for (const lam of [400, 600, 1000, 2000]) {
      expect(planck(lam, 3000)).toBeLessThan(planck(lam, 4000))
      expect(planck(lam, 4000)).toBeLessThan(planck(lam, 6000))
      expect(planck(lam, 6000)).toBeLessThan(planck(lam, 8000))
    }
  })

  it('越界输入返回 0，极大 x 不溢出', () => {
    expect(planck(0, 5800)).toBe(0)
    expect(planck(500, 0)).toBe(0)
    expect(planck(-10, 5800)).toBe(0)
    expect(planck(20, 1000)).toBe(0) // x = hc/(λkT) > 700 → 0
    expect(Number.isFinite(planck(20, 8000))).toBe(true)
    expect(planckPeak(5800)).toBeGreaterThan(0)
    expect(planckRel(500, 0)).toBe(0)
  })
})

describe('斯特藩–玻尔兹曼定律 M = σT⁴', () => {
  it('5800 K 总辐出度 ≈ 6.42×10⁷ W/m²', () => {
    expect(totalExitance(5800) / 1e7).toBeCloseTo(6.416, 2)
    expect(totalExitance(3000) / 1e6).toBeCloseTo(4.593, 2)
    expect(SIGMA_SB).toBeCloseTo(5.67e-8, 11)
    expect(totalExitance(0)).toBe(0)
  })

  it('相对总辐射功率 (T/5800)⁴', () => {
    expect(relativePower(5800)).toBe(1)
    expect(relativePower(2000)).toBeCloseTo(0.01414, 4)
    expect(relativePower(4000)).toBeCloseTo(0.2262, 3)
    expect(relativePower(6000)).toBeCloseTo(1.145, 2)
    expect(relativePower(8000)).toBeCloseTo(3.6195, 3)
    expect(relativePower(1000)).toBeCloseTo(8.84e-4, 5)
  })

  it('温度翻倍 → 总辐射功率变为 16 倍；再翻倍再 ×16（共 256 倍）', () => {
    expect(relativePower(4000) / relativePower(2000)).toBeCloseTo(16, 6)
    expect(relativePower(8000) / relativePower(4000)).toBeCloseTo(16, 6)
    expect(relativePower(8000) / relativePower(2000)).toBeCloseTo(256, 4)
    expect(totalExitance(8000) / totalExitance(2000)).toBeCloseTo(256, 4)
  })
})

describe('经典公式的困境（紫外灾难）', () => {
  it('瑞利–金斯：长波与普朗克一致（1 mm−? 0.1 mm 处误差 < 2%）', () => {
    const T = 5000
    const ratio = rayleighJeansRel(100000, T) / planckRel(100000, T)
    expect(ratio).toBeGreaterThan(0.98)
    expect(ratio).toBeLessThan(1.03)
  })

  it('瑞利–金斯：短波端远大于普朗克，且 λ→0 发散（λ 变 1/5 → 变为 625 倍）', () => {
    const T = 5800
    expect(rayleighJeansRel(500, T) / planckRel(500, T)).toBeGreaterThan(20)
    expect(rayleighJeans(100, 5000) / rayleighJeans(500, 5000)).toBeCloseTo(625, 6)
    expect(rayleighJeans(50, 5000)).toBeGreaterThan(rayleighJeans(100, 5000))
    expect(rayleighJeans(0, 5000)).toBe(0)
    expect(rayleighJeans(500, 0)).toBe(0)
  })

  it('维恩公式：短波端与普朗克一致，长波端偏低（长波仅约 x 倍）', () => {
    const T = 5000
    const shortRatio = wienDistributionRel(200, 5800) / planckRel(200, 5800)
    expect(shortRatio).toBeCloseTo(1, 3)
    const x = (H_PLANCK * C_LIGHT) / (1e-5 * K_BOLTZ * T)
    const longRatio = wienDistributionRel(10000, T) / planckRel(10000, T)
    expect(longRatio).toBeCloseTo(1 - Math.exp(-x), 2) // ≈ 0.25
    expect(longRatio).toBeLessThan(0.3)
    expect(wienDistribution(0, 5000)).toBe(0)
    expect(wienDistribution(500, 0)).toBe(0)
  })
})

describe('黑体颜色与可见光颜色', () => {
  it('1000 K 暗红：红高、蓝为 0', () => {
    const [r, g, b] = blackbodyRGB(1000)
    expect(r).toBe(255)
    expect(b).toBe(0)
    expect(g).toBeGreaterThan(40)
    expect(g).toBeLessThan(130)
  })

  it('3000 K 橙黄：红 255、绿约 177、蓝约 110', () => {
    const [r, g, b] = blackbodyRGB(3000)
    expect(r).toBe(255)
    expect(g).toBeGreaterThan(150)
    expect(g).toBeLessThan(200)
    expect(b).toBeGreaterThan(80)
    expect(b).toBeLessThan(140)
  })

  it('5800 K 暖白（三通道都高），8000 K 蓝白（蓝 > 红）', () => {
    const sun = blackbodyRGB(5800)
    expect(sun[0]).toBe(255)
    expect(sun[1]).toBeGreaterThan(220)
    expect(sun[2]).toBeGreaterThan(210)
    const hot = blackbodyRGB(8000)
    expect(hot[2]).toBe(255)
    expect(hot[2]).toBeGreaterThan(hot[0])
    // 越热越偏蓝：b − r 单调增
    expect(blackbodyRGB(3000)[2] - blackbodyRGB(3000)[0]).toBeLessThan(blackbodyRGB(5800)[2] - blackbodyRGB(5800)[0])
    expect(blackbodyRGB(5800)[2] - blackbodyRGB(5800)[0]).toBeLessThan(hot[2] - hot[0])
  })

  it('温度越界被夹紧跟 1000 K / 12000 K 一致；rgbStr 输出合法', () => {
    expect(blackbodyRGB(500)).toEqual(blackbodyRGB(1000))
    expect(blackbodyRGB(20000)).toEqual(blackbodyRGB(12000))
    expect(rgbStr([255, 0, 0])).toBe('rgb(255,0,0)')
    expect(rgbStr([0, 0, 0], 1)).toBe('rgb(255,255,255)')
    expect(rgbStr([255, 0, 0], 0.5)).toBe('rgb(255,128,128)')
  })

  it('可见光单色光颜色：450 nm 偏蓝、530 nm 偏绿、650 nm 纯红，不可见为黑', () => {
    const b450 = spectralRGB(450)
    expect(b450[2]).toBe(255)
    expect(b450[0]).toBe(0)
    const g530 = spectralRGB(530)
    expect(g530[1]).toBe(255)
    expect(g530[0]).toBeGreaterThan(0)
    expect(g530[2]).toBe(0)
    expect(spectralRGB(650)).toEqual([255, 0, 0])
    expect(spectralRGB(300)).toEqual([0, 0, 0])
    expect(spectralRGB(800)).toEqual([0, 0, 0])
    expect(spectralRGB(VIS_MIN - 1)).toEqual([0, 0, 0])
    expect(spectralRGB(VIS_MAX + 1)).toEqual([0, 0, 0])
    // 两端亮度衰减：390 nm 的蓝 < 255
    expect(spectralRGB(390)[2]).toBeLessThan(255)
    expect(spectralRGB(390)[2]).toBeGreaterThan(60)
  })

  it('颜色文字描述与预设温度对应', () => {
    expect(colorLabel(1000)).toBe('暗红')
    expect(colorLabel(3000)).toBe('橙黄')
    expect(colorLabel(5800)).toBe('白（太阳色）')
    expect(colorLabel(8000)).toBe('蓝白')
    expect(colorLabel(0)).toBe('—')
  })
})

describe('界面常量与格式化', () => {
  it('预设温度、记录点、演示时长与滑条一致', () => {
    expect(T_MIN).toBe(1000)
    expect(T_MAX).toBe(8000)
    expect(T_DEFAULT).toBe(5800)
    expect(T_STEP).toBe(100)
    expect(T_PRESETS).toEqual([1000, 3000, 5800, 8000])
    expect(T_PRESETS).toContain(T_DEFAULT)
    for (const t of T_PRESETS) expect(t % T_STEP).toBe(0)
    expect(RECORD_TS).toEqual([2000, 4000, 6000, 8000])
    // 升温按 1000→8000 K 线性：约 666.7 K/s，1000 K 用 1.5 s；四个记录点等间隔 3 s，最后一个正好在结束时
    const rate = (T_MAX - T_MIN) / SWEEP_DUR
    expect(rate).toBeCloseTo(666.667, 2)
    const hit = RECORD_TS.map(t => (t - T_MIN) / rate)
    expect(hit[0]).toBeCloseTo(1.5, 6)
    expect(hit[1] - hit[0]).toBeCloseTo(3, 6)
    expect(hit[2] - hit[1]).toBeCloseTo(3, 6)
    expect(hit[3]).toBeCloseTo(SWEEP_DUR, 6)
    expect(LAM_MAX).toBe(3000)
    expect(VIS_MIN).toBe(380)
    expect(VIS_MAX).toBe(780)
  })

  it('相对功率与上标的显示', () => {
    expect(fmtPower(relativePower(8000))).toBe('3.62')
    expect(fmtPower(relativePower(4000))).toBe('0.226')
    expect(fmtPower(relativePower(2000))).toBe('0.014')
    expect(fmtPower(relativePower(1000))).toBe('8.8×10⁻⁴')
    expect(fmtPower(256)).toBe('256')
    expect(fmtPower(16)).toBe('16.0')
    expect(fmtPower(0)).toBe('0')
    expect(supStr(6)).toBe('⁶')
    expect(supStr(-4)).toBe('⁻⁴')
    expect(supStr(8)).toBe('⁸')
  })
})