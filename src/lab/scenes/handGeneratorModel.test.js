import { describe, expect, it } from 'vitest'
import { CFG } from '../engine/electricLab'
import {
  HG, LED_BOARD_R, LOADS, SPEEDS, coilRev, emfPeak, coilPhase, emfAt, acFreq, reversalsPerSec,
  loopR, currentOf, bulbPoint, bulbBrightness, galvNeedle, galvAverage, ledCurrent, ledDuty,
} from './handGeneratorModel'

const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol
const PI = Math.PI

describe('手摇发电机：常量与转速-电动势口径', () => {
  it('常量全部取自 CFG，不自造数值', () => {
    expect(HG.R_GEN).toBe(CFG.HANDGEN_R)
    expect(HG.V_PER_RS).toBe(CFG.HANDGEN_V_PER_RS)
    expect(HG.R_BULB).toBe(CFG.BULB6_R)
    expect(HG.P_BULB).toBe(CFG.BULB6_RATED)
    expect(HG.R_GALV).toBe(CFG.GALV_R)
    expect(HG.GALV_FS).toBe(CFG.GALV_FS)
    expect(HG.VF).toBe(CFG.DIODE_VF)
  })

  it('峰值电动势与转速成正比：6 r/s ↔ 6 V，2/4/6 r/s → 2/4/6 V', () => {
    expect(near(emfPeak(6), 6)).toBe(true)
    expect(SPEEDS.map((n) => emfPeak(n))).toEqual([2, 4, 6])
    expect(emfPeak(0)).toBe(0)
    // 负转速（反向摇）不产生反向的「峰值」，峰值恒为正
    expect(emfPeak(-3)).toBe(0)
  })

  it('皮带增速：线圈转速是飞轮的 2 倍，电流频率 f = 2n，每秒反向 4n 次', () => {
    expect(coilRev(6)).toBe(12)
    expect(acFreq(6)).toBe(12)
    expect(reversalsPerSec(6)).toBe(24)
    expect(acFreq(3)).toBe(6)
    expect(reversalsPerSec(3)).toBe(12)
  })
})

describe('交流款：e = Em·sin(2θ)', () => {
  it('飞轮转角 θ = 0 时线圈法线沿磁场 → 电动势为 0', () => {
    expect(near(emfAt('ac', 6, 0), 0)).toBe(true)
  })

  it('θ = 45°（线圈平面平行于磁感线）时电动势达到峰值 6 V', () => {
    expect(near(emfAt('ac', 6, PI / 4), 6)).toBe(true)
    expect(near(emfAt('ac', 6, (3 * PI) / 4), -6)).toBe(true)
  })

  it('半个周期后电动势反号（每半圈电流反向一次）', () => {
    const a = emfAt('ac', 4, PI / 8)
    const b = emfAt('ac', 4, PI / 8 + PI / 2)
    expect(a > 0).toBe(true)
    expect(b < 0).toBe(true)
    expect(near(Math.abs(a), Math.abs(b))).toBe(true)
  })

  it('线圈相位 α = 2θ（飞轮转一圈，电动势走两个周期）', () => {
    expect(near(coilPhase(PI / 2), PI)).toBe(true)
    expect(near(emfAt('ac', 6, PI / 2), 0)).toBe(true)      // 转半圈 → 回到 0
    expect(near(emfAt('ac', 6, PI / 4 + PI), 6)).toBe(true) // 转半圈多一点 → 又到峰值
  })

  it('停转时 e 恒为 0（n = 0）', () => {
    for (const th of [0, 0.3, PI / 4, 2.1]) expect(emfAt('ac', 0, th)).toBe(0)
  })
})

describe('直流款（换向器整流）：e = Em·|sin(2θ)|', () => {
  it('方向恒定：任何转角都不为负，峰值仍是 Em', () => {
    for (let k = 0; k < 36; k++) {
      const e = emfAt('dc', 6, k * (PI / 12))
      expect(e).toBeGreaterThanOrEqual(-1e-12)
      expect(e).toBeLessThanOrEqual(6 + 1e-9)
    }
    expect(near(emfAt('dc', 6, PI / 4), 6)).toBe(true)
    expect(near(emfAt('dc', 6, (3 * PI) / 4), 6)).toBe(true)
  })

  it('每一个周期内仍有两次 e = 0（脉动直流，不是恒定直流）', () => {
    expect(near(emfAt('dc', 6, 0), 0)).toBe(true)
    expect(near(emfAt('dc', 6, PI / 2), 0)).toBe(true)
  })

  it('整流不产生能量：平均功率与交流相同（单只 LED 的占空比由 50% 变 100%）', () => {
    expect(ledDuty('ac')).toBe(0.5)
    expect(ledDuty('dc')).toBe(1)
    // 同一峰值下，整流前后平均功率不变（对 i² 取平均与符号无关）
    const Em = 6, R = loopR('bulb'), Ipk = Em / R
    const pavgAc = (Ipk * Ipk) / 2 * HG.R_BULB
    expect(near(bulbPoint(6).Pavg, pavgAc)).toBe(true)
  })
})

describe('回路：只接小灯泡 2 / 4 / 6 r/s', () => {
  it('总电阻 = 灯丝 48 Ω + 内阻 0.1 Ω', () => {
    expect(near(loopR('bulb'), 48.1)).toBe(true)
    expect(near(loopR('galv'), 50.1)).toBe(true)
    expect(near(loopR('led'), 220.1)).toBe(true)
    expect(loopR('open')).toBe(Infinity)
    expect(currentOf(6, 'open')).toBe(0)   // 开路 → 电流 0，不出现 Infinity
  })

  it('三个工作点的峰值电流、峰值功率、平均功率都对得上手算', () => {
    const p2 = bulbPoint(2), p4 = bulbPoint(4), p6 = bulbPoint(6)
    expect(near(p2.Ipk, 2 / 48.1, 1e-9)).toBe(true)
    expect(near(p6.Ipk, 6 / 48.1, 1e-9)).toBe(true)
    expect(near(p6.Ppk, 0.74694, 1e-4)).toBe(true)   // ≈ 额定 0.75 W（瞬时峰值）
    expect(near(p6.Pavg, 0.37347, 1e-4)).toBe(true)  // 平均只有一半 ⇒ 半亮
    expect(near(p6.ratio, 0.49796, 1e-4)).toBe(true)
    expect(near(p2.Pavg, 0.041497, 1e-5)).toBe(true)
    expect(near(p4.Pavg, 0.16599, 1e-4)).toBe(true)
  })

  it('转速越大 → 电流、功率、亮度都单调变大（E ∝ n ⇒ P ∝ n²）', () => {
    const pts = SPEEDS.map((n) => bulbPoint(n))
    for (let i = 1; i < pts.length; i++) {
      expect(pts[i].Ipk).toBeGreaterThan(pts[i - 1].Ipk)
      expect(pts[i].Pavg).toBeGreaterThan(pts[i - 1].Pavg)
      // P ∝ n²：4 r/s 的平均功率是 2 r/s 的 4 倍
      expect(near(pts[1].Pavg / pts[0].Pavg, 4, 1e-9)).toBe(true)
    }
    expect(bulbBrightness(pts[2].Pavg)).toBeLessThan(0.6)  // 6 r/s 也只有半亮，不是满亮
    expect(bulbBrightness(pts[0].Pavg)).toBeLessThan(0.08) // 2 r/s 几乎不亮
  })
})

describe('灵敏电流计（中央零点，满偏 150 mA）', () => {
  it('n = 3 r/s 单接电流计：峰值约 60 mA，约 40% 偏转', () => {
    const Ipk = currentOf(emfPeak(3), 'galv')
    expect(near(Ipk, 0.059880, 1e-5)).toBe(true)
    expect(near(galvNeedle(Ipk), 0.39920, 1e-4)).toBe(true)
  })

  it('交流一个周期平均电流为 0（指针以 0 为中心左右摆）；脉动直流单向偏', () => {
    expect(galvAverage('ac', 3)).toBe(0)
    const dc = galvAverage('dc', 3)
    expect(dc).toBeGreaterThan(0)
    expect(near(dc, (2 / PI) * (3 / 50.1), 1e-9)).toBe(true)
    expect(near(galvNeedle(dc), (2 / PI) * 0.39920, 1e-4)).toBe(true)
  })

  it('指针偏转被限幅在 ±1（不打表出框）', () => {
    expect(galvNeedle(9)).toBe(1)
    expect(galvNeedle(-9)).toBe(-1)
  })
})

describe('两只反接的 LED（板载 220 Ω 限流）', () => {
  it('低于正向压降 2 V 不导通；6 V 峰值时 18 mA', () => {
    expect(ledCurrent(0)).toBe(0)
    expect(ledCurrent(1.9)).toBe(0)
    expect(near(ledCurrent(6), 4 / LED_BOARD_R, 1e-12)).toBe(true)
    expect(near(ledCurrent(6) * 1000, 18.18, 0.01)).toBe(true)
    // 反接同样导通（|e| 取绝对值）—— 这正是两只管子交替亮的原因
    expect(near(ledCurrent(-6), ledCurrent(6))).toBe(true)
  })

  it('n = 6 r/s、直流款：单只 LED 的导通占空比 100%，平均电流是交流时的 2 倍', () => {
    const iPeak = ledCurrent(emfPeak(6))
    const avgAc = iPeak * ledDuty('ac')
    const avgDc = iPeak * ledDuty('dc')
    expect(near(avgDc / avgAc, 2)).toBe(true)
  })
})

describe('参数表完整性（Tab1 与 Tab2 共用）', () => {
  it('LOADS 覆盖本课四种状态，且电阻口径与 CFG 一致', () => {
    expect(Object.keys(LOADS)).toEqual(['open', 'galv', 'bulb', 'led'])
    expect(LOADS.bulb.R).toBe(CFG.BULB6_R)
    expect(LOADS.galv.R).toBe(CFG.GALV_R)
    expect(LOADS.led.R).toBe(LED_BOARD_R)
  })
})