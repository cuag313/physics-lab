import { describe, expect, it } from 'vitest'
import { CFG } from '../engine/electricLab'
import { MOTOR_TRIM, loopR, steady, scanPoints, dirSign, swingAt, noCommAt, torque } from './electricMotorModel'

const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol

describe('电动机稳态模型（有换向器）', () => {
  it('回路总电阻 Rt = R_W + Rr + R_A + r（全部取自 CFG）', () => {
    expect(near(loopR(0), CFG.MOTOR_R + CFG.AMM_R + CFG.VS.r)).toBe(true)
    expect(near(loopR(5), CFG.MOTOR_R + 5 + CFG.AMM_R + CFG.VS.r)).toBe(true)
  })

  it('稳态同时满足三式：e = K·ω，I = (E − e)/Rt，K·I = T0 + B·ω', () => {
    for (const Rr of scanPoints()) {
      const s = steady(Rr)
      expect(s.stall).toBe(false)
      expect(near(s.e, MOTOR_TRIM.K * s.w)).toBe(true)
      expect(near(s.I, (CFG.VS.V - s.e) / s.Rt)).toBe(true)
      expect(near(MOTOR_TRIM.K * s.I, MOTOR_TRIM.T0 + MOTOR_TRIM.B * s.w, 1e-9)).toBe(true)
      expect(near(s.n, s.w / (2 * Math.PI))).toBe(true)
    }
  })

  it('本课 4 个工作点（Rr = 10 / 5 / 2 / 0 Ω）：电流与转速都落在量程与演示区间内', () => {
    expect(scanPoints()).toEqual([10, 5, 2, 0])
    const pts = scanPoints().map((Rr) => steady(Rr))
    pts.forEach((s) => {
      expect(s.I).toBeGreaterThan(0.15)
      expect(s.I).toBeLessThan(CFG.AMM_FS) // 不超 0.6 A 量程
      expect(s.n).toBeGreaterThan(0.2)
      expect(s.n).toBeLessThan(2.2)
    })
    // 阻值越小 → 电流越大 → 转速越快（严格单调）
    for (let i = 1; i < pts.length; i++) {
      expect(pts[i].Rr).toBeLessThan(pts[i - 1].Rr)
      expect(pts[i].I).toBeGreaterThan(pts[i - 1].I)
      expect(pts[i].n).toBeGreaterThan(pts[i - 1].n)
    }
    expect(near(pts[0].I, 0.19805, 1e-4)).toBe(true)
    expect(near(pts[0].n, 0.27248, 1e-4)).toBe(true)
    expect(near(pts[1].n, 0.82161, 1e-4)).toBe(true)
    expect(near(pts[2].n, 1.35932, 1e-4)).toBe(true)
    expect(near(pts[3].I, 0.38392, 1e-4)).toBe(true)
    expect(near(pts[3].n, 1.88608, 1e-4)).toBe(true)
  })

  it('滑变阻值太大 → 静摩擦兜住转不起来（stall），电流为堵转电流 E/Rt', () => {
    const s = steady(200)
    expect(s.stall).toBe(true)
    expect(s.w).toBe(0)
    expect(s.n).toBe(0)
    expect(near(s.I, CFG.VS.V / loopR(200))).toBe(true)
  })

  it('转向：只反接电源或只对调磁极 → 反转；两样同时改 → 回到原方向', () => {
    expect(dirSign(false, false)).toBe(1)
    expect(dirSign(true, false)).toBe(-1)
    expect(dirSign(false, true)).toBe(-1)
    expect(dirSign(true, true)).toBe(1)
  })
})

describe('拆掉换向器：阻尼摆动 θ(t) = (π/2)(1 − e^(−t/τ)·cos(ωd·t))', () => {
  it('t = 0 时转角 0、在平衡位置来回摆过（θ 会超过 90°）、最终停在 90°', () => {
    const a0 = swingAt(0)
    expect(near(a0.th, 0)).toBe(true)
    expect(near(a0.om, 0)).toBe(true) // 合闸瞬间线圈是静止的
    const thMax = Math.max(...Array.from({ length: 400 }, (_, i) => swingAt(i * 0.02).th))
    expect(thMax).toBeGreaterThan(Math.PI / 2 + 0.25) // 摆过平衡位置
    const end = swingAt(100)
    expect(near(end.th, Math.PI / 2, 1e-6)).toBe(true)
    expect(Math.abs(end.om)).toBeLessThan(1e-3)
    expect(end.done).toBe(true)
  })

  it('摆动是衰减的：前 1.5 s 的极大值出现在 90° 两侧，且「能量」逐次变小', () => {
    const ths = Array.from({ length: 600 }, (_, i) => swingAt(i * 0.01).th)
    expect(ths[0]).toBeLessThan(Math.PI / 2)
    // 采样序列里既有 < 90° 也有 > 90°，最后收敛到 90°
    expect(Math.min(...ths.slice(0, 300))).toBeLessThan(Math.PI / 2 - 0.1)
    expect(Math.max(...ths.slice(0, 300))).toBeGreaterThan(Math.PI / 2 + 0.2)
    expect(Math.abs(ths[599] - Math.PI / 2)).toBeLessThan(0.01)
  })

  it('停住后：θ = 90°、ω = 0、e = 0、I = E/Rt（电流方向不变，不换向）', () => {
    const Rr = 10
    const a = noCommAt(100, Rr)
    expect(near(a.th, Math.PI / 2, 1e-6)).toBe(true)
    expect(Math.abs(a.e)).toBeLessThan(1e-3)
    expect(near(a.I, CFG.VS.V / loopR(Rr), 1e-3)).toBe(true)
    // 合闸瞬间（t = 0）：e = 0，I = E/Rt
    expect(near(noCommAt(0, Rr).I, CFG.VS.V / loopR(Rr))).toBe(true)
  })

  it('转矩：有换向器永远 ≥ 0；无换向器过 90° 后变负（所以摆回去）', () => {
    const K = MOTOR_TRIM.K
    const I = 0.2
    for (let deg = 0; deg <= 360; deg += 15) {
      expect(torque(K, I, (deg * Math.PI) / 180, true)).toBeGreaterThanOrEqual(-1e-12)
    }
    expect(torque(K, I, 0, false)).toBeGreaterThan(0)
    expect(torque(K, I, Math.PI / 2, false)).toBeLessThan(1e-12)
    expect(torque(K, I, (120 * Math.PI) / 180, false)).toBeLessThan(0)
    expect(torque(K, I, Math.PI / 2, true)).toBeLessThan(1e-12)
  })
})