import { describe, it, expect } from 'vitest'
import {
  DF, v0Of, hitLimit, deflect, screenYmm, screenYmmTheory, sensitivity,
  scanFreq, scanPeriod, scopeSpot, scopeWave, signalCurves, fmtV, fmtSpeed, fmtMm,
} from './electricFieldDeflectionModel.js'

describe('带电粒子在电场中的偏转 · 物理口径', () => {
  it('加速：v₀ = √(2eUₐ/m)，1000 V → 1.87×10⁷ m/s', () => {
    expect(v0Of(1000) / 1e7).toBeCloseTo(1.874, 2)
    expect(v0Of(400) / 1e7).toBeCloseTo(1.186, 2)
    // v₀ ∝ √Uₐ
    expect(v0Of(1600) / v0Of(400)).toBeCloseTo(2, 6)
  })

  it('板内类平抛：Uₐ = 1000 V、U_d = 30 V → y₁ = 1.50 mm、tanθ = 0.075、θ = 4.29°', () => {
    const r = deflect(1000, 30)
    expect(r.y1mm).toBeCloseTo(1.5, 3)
    expect(r.tanAbs).toBeCloseTo(0.075, 4)
    expect(r.thetaDeg).toBeCloseTo(4.289, 2)
    expect(r.hit).toBe(false)
  })

  it('屏上偏转：Y = 9.00 mm，与理论式 U_d·L(L+2L′)/(4dUₐ) 一致', () => {
    const r = deflect(1000, 30)
    expect(r.Ymm).toBeCloseTo(9.0, 3)
    expect(r.Ymm).toBeCloseTo(screenYmmTheory(1000, 30), 9)
    expect(screenYmm(1000, 30)).toBeCloseTo(9.0, 3)
  })

  it('Y ∝ U_d（线性）；Y ∝ 1/Uₐ（反比）', () => {
    expect(screenYmm(1000, 60) / screenYmm(1000, 30)).toBeCloseTo(2, 6)
    expect(screenYmm(2000, 30) / screenYmm(1000, 30)).toBeCloseTo(0.5, 6)
    // 灵敏度 mm/V
    expect(sensitivity(1000)).toBeCloseTo(0.3, 6)
    expect(screenYmm(1000, 1)).toBeCloseTo(sensitivity(1000), 9)
  })

  it('打板临界 U_d = 0.08·Uₐ：400 V 时 32 V 就打板；1000 V 时 40 V 仍安全', () => {
    expect(hitLimit(1000)).toBeCloseTo(80, 6)
    expect(hitLimit(400)).toBeCloseTo(32, 6)
    expect(deflect(400, 34).hit).toBe(true)
    expect(deflect(400, 31).hit).toBe(false)
    expect(deflect(1000, 40).hit).toBe(false)
    // 打板时屏上没有亮点：Y 就停在板内位移
    const r = deflect(400, 40)
    expect(r.Ymm).toBeCloseTo(r.y1mm, 9)
  })

  it('屏上不超出 Ø60 的屏面：U_d = 40 V、Uₐ = 400 V 时 Y = 30 mm 正好到边', () => {
    expect(screenYmm(1200, 40)).toBeCloseTo(10, 3)
    expect(DF.R_SCREEN * 1e3).toBeCloseTo(30, 9)
  })

  it('示波器：一屏 n 个周期 ⇔ 扫描频率 = 50/n Hz', () => {
    expect(scanFreq(1)).toBeCloseTo(50, 9)
    expect(scanFreq(2)).toBeCloseTo(25, 9)
    expect(scanFreq(3)).toBeCloseTo(50 / 3, 9)
    expect(scanPeriod(2)).toBeCloseTo(0.04, 9)
  })

  it('光点轨迹：x 由 −1 线性扫到 +1，y = sin(2πnu)，n 个周期', () => {
    const a = scopeSpot(2, 0)
    expect(a.x).toBeCloseTo(-1, 9)
    expect(a.y).toBeCloseTo(0, 9)
    const mid = scopeSpot(2, 0.5)
    expect(mid.x).toBeCloseTo(0, 9)
    expect(mid.y).toBeCloseTo(0, 9)
    const q = scopeSpot(2, 0.125)          // 第 1 个周期的 1/4 处
    expect(q.y).toBeCloseTo(1, 9)
    // 一屏两个完整正弦：波形过零点 5 个（含两端）
    const pts = scopeWave(2, 200)
    const zeros = pts.filter((p) => Math.abs(p.y) < 1e-9).length
    expect(zeros).toBe(5)                  // u = 0, 0.25, 0.5, 0.75, 1
    expect(pts[0].x).toBeCloseTo(-1, 9)
    /* 末点必须是 +1：旧写法最后一点折回 −1，屏上会多出一条贯穿全宽的横线（§10 第 58 条） */
    expect(pts[pts.length - 1].x).toBeCloseTo(1, 9)
    expect(pts[pts.length - 1].y).toBeCloseTo(0, 9)
    /* x 必须单调递增，任何回折都会画成一条假横线 */
    for (let i = 1; i < pts.length; i += 1) expect(pts[i].x).toBeGreaterThan(pts[i - 1].x)
    expect(scopeSpot(2, 0.999).x).toBeCloseTo(0.998, 6)
  })

  it('U–t 曲线：U_Y 正弦峰值 30 V、U_X 锯齿每周期归零', () => {
    const { y, x, tMax } = signalCurves(2)
    expect(tMax).toBe(2)
    expect(Math.max(...y.map((p) => p.u))).toBeCloseTo(DF.UM, 0)
    expect(x[0].u).toBeCloseTo(-DF.UM, 6)
    const seg = x.find((p) => Math.abs(p.t - 1.0) < 0.01)
    expect(seg.u).toBeLessThan(-DF.UM + 1)   // 第二个周期的锯齿从 −30 V 重新起扫
    const mid = x.find((p) => Math.abs(p.t - 1.5) < 0.01)
    expect(mid.u).toBeCloseTo(0, 0)          // 半程 = 0 V
  })

  it('格式化', () => {
    expect(fmtV(1000)).toBe('1 kV')
    expect(fmtV(1200)).toBe('1.20 kV')
    expect(fmtV(30)).toBe('30 V')
    expect(fmtV(3.5)).toBe('3.5 V')
    expect(fmtSpeed(1.874e7)).toBe('1.87×10⁷ m/s')
    expect(fmtMm(-9)).toBe('−9.00 mm')
  })
})