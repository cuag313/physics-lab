import { describe, it, expect } from 'vitest'
import {
  K_STEPS, M_STEPS, A_STEPS, N_STEPS, DEFAULTS, FIT_K, FIT_A, TIMER_ERR, RUN_SCREEN, GATE,
  omega, period, freq, idealPoint, shmState, energyAt, shmTrial, shmKey,
  trialTimeline, runState, linfit, analyzeRecords, concludeShm, addShmRecord,
} from './shmModel.js'

describe('shmModel 基础公式', () => {
  it('ω = √(k/m)、T = 2π√(m/k)、f = 1/T：默认 k = 20 N/m、m = 0.5 kg', () => {
    expect(omega(20, 0.5)).toBeCloseTo(Math.sqrt(40), 10)
    expect(period(20, 0.5)).toBeCloseTo(2 * Math.PI * Math.sqrt(0.025), 10)
    expect(period(20, 0.5)).toBeCloseTo(0.993459, 5)
    expect(freq(20, 0.5)).toBeCloseTo(1 / period(20, 0.5), 12)
    expect(period(20, 0.5) * freq(20, 0.5)).toBeCloseTo(1, 12)
  })

  it('周期与 √m 成正比、与 √k 成反比', () => {
    expect(period(20, 1.0) / period(20, 0.5)).toBeCloseTo(Math.SQRT2, 10)
    expect(period(20, 0.5) / period(20, 0.2)).toBeCloseTo(Math.sqrt(2.5), 10)
    expect(period(40, 0.5) / period(20, 0.5)).toBeCloseTo(1 / Math.SQRT2, 10)
    expect(period(10, 0.5) / period(20, 0.5)).toBeCloseTo(Math.SQRT2, 10)
    expect(period(40, 0.5)).toBeCloseTo(0.702481, 5)
    expect(period(10, 0.5)).toBeCloseTo(1.404963, 5)
  })

  it('周期与振幅无关（等时性）：A = 0.05 / 0.10 / 0.15 m → T 相同', () => {
    const ts = A_STEPS.map((A) => shmTrial({ ...DEFAULTS, A }))
    expect(ts[0].T).toBe(ts[2].T)
    expect(ts[0].A).toBeCloseTo(0.05, 10)
    expect(ts[1].A).toBeCloseTo(0.1, 10)
    expect(ts[2].A).toBeCloseTo(0.15, 10)
  })

  it('档位与默认参数自洽（默认值在档位中，拟合条件在档位中）', () => {
    expect(K_STEPS).toContain(DEFAULTS.k)
    expect(M_STEPS).toContain(DEFAULTS.m)
    expect(A_STEPS).toContain(DEFAULTS.A)
    expect(N_STEPS).toContain(DEFAULTS.n)
    expect(M_STEPS).toContain(FIT_K ? 0.2 : 0.2)
    expect(M_STEPS.length).toBeGreaterThanOrEqual(GATE.minPoints)
    expect(A_STEPS).toContain(FIT_A)
    expect(FIT_K).toBe(DEFAULTS.k)
  })

  it('idealPoint：T² = (4π²/k)·m，m = 0.2/0.3/0.5/1.0 → T² = 0.3948/0.5922/0.9870/1.9739 s²', () => {
    const pts = M_STEPS.map((m) => idealPoint(m))
    expect(pts[0].T2).toBeCloseTo(0.394784, 5)
    expect(pts[1].T2).toBeCloseTo(0.592176, 5)
    expect(pts[2].T2).toBeCloseTo(0.986960, 5)
    expect(pts[3].T2).toBeCloseTo(1.973921, 5)
    // T²/m 为常数 = 4π²/k
    pts.forEach((p) => expect(p.T2 / p.m).toBeCloseTo((4 * Math.PI * Math.PI) / FIT_K, 10))
  })
})

describe('shmState：x、v、a、F 随时间的变化', () => {
  const tr = shmTrial({ ...DEFAULTS }) // k = 20, m = 0.5, A = 0.1
  const T = tr.T
  const w = omega(20, 0.5)

  it('τ = 0（最大位移 x = +A）：v = 0，a 与 F 最大且指向平衡位置', () => {
    const s = shmState(tr, 0)
    expect(s.x).toBeCloseTo(0.1, 12)
    expect(s.v).toBeCloseTo(0, 12)
    expect(s.a).toBeCloseTo(-4.0, 10) // −(k/m)A = −40×0.1
    expect(s.F).toBeCloseTo(-2.0, 10) // −kA
    expect(s.aMax).toBeCloseTo(4.0, 10)
    expect(s.FMax).toBeCloseTo(2.0, 10)
    expect(s.vMax).toBeCloseTo(0.1 * w, 12)
  })

  it('τ = T/4（平衡位置）：x = 0，|v| 最大 = Aω = 0.632 m/s，a = F = 0', () => {
    const s = shmState(tr, T / 4)
    expect(s.x).toBeCloseTo(0, 10)
    expect(s.a).toBeCloseTo(0, 9)
    expect(s.F).toBeCloseTo(0, 9)
    expect(Math.abs(s.v)).toBeCloseTo(0.1 * w, 9)
    expect(s.v).toBeLessThan(0) // 从 +A 向 −x 运动
    expect(Math.abs(s.v)).toBeCloseTo(0.63246, 4)
  })

  it('τ = T/2：x = −A，v = 0，a = +4.0 m/s²（与 x 反相）', () => {
    const s = shmState(tr, T / 2)
    expect(s.x).toBeCloseTo(-0.1, 10)
    expect(s.v).toBeCloseTo(0, 9)
    expect(s.a).toBeCloseTo(4.0, 8)
    expect(s.F).toBeCloseTo(2.0, 8)
  })

  it('τ = 3T/4：回到平衡位置，v = +Aω；τ = T：回到 x = +A', () => {
    const s3 = shmState(tr, (3 * T) / 4)
    expect(s3.x).toBeCloseTo(0, 10)
    expect(s3.v).toBeCloseTo(0.1 * w, 9)
    const s4 = shmState(tr, T)
    expect(s4.x).toBeCloseTo(0.1, 10)
    expect(s4.v).toBeCloseTo(0, 9)
  })

  it('简谐运动判据：任意 τ 都有 a = −(k/m)x、F = −kx（与位移成正比、方向相反）', () => {
    ;[0.07, 0.21, 0.33, 0.47, 0.61].forEach((tau) => {
      const s = shmState(tr, tau)
      expect(s.a).toBeCloseTo(-(20 / 0.5) * s.x, 10)
      expect(s.F).toBeCloseTo(-20 * s.x, 10)
      expect(s.a * s.x).toBeLessThanOrEqual(1e-12)
    })
  })
})

describe('energyAt：机械能守恒与动能、势能转化', () => {
  const tr = shmTrial({ ...DEFAULTS }) // E = ½kA² = 0.5×20×0.01 = 0.10 J
  const T = tr.T

  it('总能量 E = ½kA² = 0.10 J，任意时刻 Ek + Ep = E', () => {
    expect(tr.E).toBeCloseTo(0.1, 12)
    ;[0, 0.09, 0.17, 0.26, 0.4, 0.55, 0.71, 0.9].forEach((tau) => {
      const e = energyAt(tr, tau)
      expect(e.E).toBeCloseTo(0.1, 12)
      expect(e.Ek + e.Ep).toBeCloseTo(0.1, 10)
      expect(e.Ek).toBeGreaterThanOrEqual(-1e-12)
      expect(e.Ep).toBeGreaterThanOrEqual(-1e-12)
    })
  })

  it('最大位移处：Ek = 0、Ep = E；平衡位置：Ek = E、Ep = 0', () => {
    const e0 = energyAt(tr, 0)
    expect(e0.Ek).toBeCloseTo(0, 12)
    expect(e0.Ep).toBeCloseTo(0.1, 12)
    const eq = energyAt(tr, T / 4)
    expect(eq.Ep).toBeCloseTo(0, 10)
    expect(eq.Ek).toBeCloseTo(0.1, 10)
    expect(eq.Ek).toBeCloseTo(0.5 * 0.5 * (0.1 * omega(20, 0.5)) ** 2, 10)
    const eHalf = energyAt(tr, T / 2)
    expect(eHalf.Ek).toBeCloseTo(0, 9)
    expect(eHalf.Ep).toBeCloseTo(0.1, 10)
  })

  it('E ∝ A²：A = 0.05 / 0.10 / 0.15 m → E = 0.025 / 0.10 / 0.225 J', () => {
    expect(shmTrial({ ...DEFAULTS, A: 0.05 }).E).toBeCloseTo(0.025, 12)
    expect(shmTrial({ ...DEFAULTS, A: 0.15 }).E).toBeCloseTo(0.225, 12)
    expect(shmTrial({ ...DEFAULTS, A: 0.15 }).E / shmTrial({ ...DEFAULTS, A: 0.05 }).E).toBeCloseTo(9, 10)
  })
})

describe('shmTrial：累积法 + 固定按表误差 +0.10 s', () => {
  it('默认一组（k = 20 N/m、m = 0.5 kg、A = 0.10 m、n = 10）', () => {
    const r = shmTrial({ ...DEFAULTS })
    expect(r.T).toBeCloseTo(0.993459, 5)
    expect(r.tExact).toBeCloseTo(10 * r.T, 10)
    expect(r.t).toBeCloseTo(10.03, 10) // round(10T + 0.10, 0.01)
    expect(r.Tmeas).toBeCloseTo(1.003, 10)
    expect(r.Tmeas2).toBeCloseTo(1.006009, 9)
    expect(r.errPct).toBeCloseTo(0.956, 2)
    expect(r.inFit).toBe(true)
    expect(r.key).toBe('20|0.5|0.1|10')
    expect(r.vMax).toBeCloseTo(0.63246, 4)
    expect(r.aMax).toBeCloseTo(4.0, 10)
    expect(r.E).toBeCloseTo(0.1, 12)
  })

  it('四个质量档（k = 20、A = 0.10、n = 10）：t = 6.38 / 7.80 / 10.03 / 14.15 s，T测 = 0.638 / 0.780 / 1.003 / 1.415 s', () => {
    const rs = M_STEPS.map((m) => shmTrial({ k: 20, m, A: 0.1, n: 10 }))
    expect(rs.map((r) => r.t)).toEqual([6.38, 7.8, 10.03, 14.15])
    expect(rs.map((r) => r.Tmeas)).toEqual([0.638, 0.78, 1.003, 1.415])
    expect(rs.map((r) => Number(r.Tmeas2.toFixed(6)))).toEqual([0.407044, 0.6084, 1.006009, 2.002225])
    rs.forEach((r) => expect(r.inFit).toBe(true))
    // 按表误差固定 +0.10 s → 相对误差随 n 增大而减小
    expect(rs[0].errPct).toBeGreaterThan(rs[3].errPct)
  })

  it('次数 n = 5 / 20（m = 0.5）：t = 5.07 / 19.97 s，T测 = 1.014 / 0.9985 s', () => {
    const r5 = shmTrial({ k: 20, m: 0.5, A: 0.1, n: 5 })
    const r20 = shmTrial({ k: 20, m: 0.5, A: 0.1, n: 20 })
    expect(r5.t).toBeCloseTo(5.07, 10)
    expect(r5.Tmeas).toBeCloseTo(1.014, 10)
    expect(r5.errPct).toBeCloseTo(2.07, 1)
    expect(r20.t).toBeCloseTo(19.97, 10)
    expect(r20.Tmeas).toBeCloseTo(0.9985, 10)
    expect(r20.errPct).toBeCloseTo(0.51, 2)
  })

  it('改 k（10 / 40 N/m，m = 0.5）：T = 1.405 / 0.7025 s；改 k 或改 A 的记录不计入拟合', () => {
    const k10 = shmTrial({ k: 10, m: 0.5, A: 0.1, n: 10 })
    const k40 = shmTrial({ k: 40, m: 0.5, A: 0.1, n: 10 })
    expect(k10.T).toBeCloseTo(1.404963, 5)
    expect(k10.t).toBeCloseTo(14.15, 10)
    expect(k40.T).toBeCloseTo(0.702481, 5)
    expect(k40.t).toBeCloseTo(7.12, 10)
    expect(k10.inFit).toBe(false)
    expect(k40.inFit).toBe(false)
    expect(shmTrial({ k: 20, m: 0.5, A: 0.05, n: 10 }).inFit).toBe(false)
    expect(shmTrial({ k: 20, m: 0.5, A: 0.15, n: 10 }).inFit).toBe(false)
  })

  it('shmKey 区分 k、m、A、n 四个参数', () => {
    expect(shmKey(20, 0.5, 0.1, 10)).not.toBe(shmKey(20, 0.5, 0.1, 5))
    expect(shmKey(20, 0.5, 0.1, 10)).not.toBe(shmKey(20, 0.5, 0.15, 10))
  })
})

describe('trialTimeline / runState：释放 → 过平衡位置起表 → 数 n 次 → 停表', () => {
  const tr = shmTrial({ ...DEFAULTS })
  const T = tr.T
  const tl = trialTimeline(tr)

  it('时间轴：tStart = T/4，tStop = T/4 + nT + 0.10，画面 4.8 s 慢放倍率 ≈ 2.14', () => {
    expect(tl.tStart).toBeCloseTo(T / 4, 10)
    expect(tl.tStop).toBeCloseTo(T / 4 + 10 * T + TIMER_ERR, 10)
    expect(tl.tStop).toBeCloseTo(10.283, 3)
    expect(tl.screen).toBe(RUN_SCREEN)
    expect(tl.speed).toBeCloseTo(10.283 / 4.8, 2)
    expect(tl.speed).toBeGreaterThan(1) // 慢放（画面 4.8 s 播真实 10.28 s）
  })

  it('起表前：未计时、计数 0、停表 0.00', () => {
    const s0 = runState(tr, 0)
    expect(s0.started).toBe(false)
    expect(s0.count).toBe(0)
    expect(s0.stopwatch).toBe(0)
    expect(s0.stopped).toBe(false)
    const s1 = runState(tr, T / 4 - 0.02)
    expect(s1.started).toBe(false)
  })

  it('τ = T/4 起表瞬间：已起表、计数 0；τ = T/4 + T 计数 1 ……', () => {
    const s0 = runState(tr, T / 4)
    expect(s0.started).toBe(true)
    expect(s0.count).toBe(0)
    expect(s0.stopwatch).toBeCloseTo(0, 9)
    const s1 = runState(tr, T / 4 + T)
    expect(s1.count).toBe(1)
    const s2 = runState(tr, T / 4 + 5 * T + 1e-6)
    expect(s2.count).toBe(5)
    expect(s2.stopwatch).toBeCloseTo(5 * T, 3)
  })

  it('停表时刻：计数 = n，停表读数 = t（含 +0.10 s 按表误差），之后 stopped', () => {
    const sN = runState(tr, tl.tStop)
    expect(sN.stopped).toBe(true)
    expect(sN.count).toBe(tr.n)
    expect(sN.stopwatch).toBeCloseTo(tr.t, 10)
    const after = runState(tr, tl.tStop + 0.5)
    expect(after.stopped).toBe(true)
    expect(after.count).toBe(tr.n)
    expect(after.stopwatch).toBeCloseTo(tr.t, 10)
  })
})

describe('linfit / analyzeRecords / concludeShm / addShmRecord', () => {
  const fitRecs = M_STEPS.map((m) => shmTrial({ k: 20, m, A: 0.1, n: 10 }))

  it('linfit：精确直线斜率 2、截距 1、r² = 1', () => {
    const f = linfit([0, 1, 2, 3], [1, 3, 5, 7])
    expect(f.slope).toBeCloseTo(2, 10)
    expect(f.intercept).toBeCloseTo(1, 10)
    expect(f.r2).toBeCloseTo(1, 10)
    expect(linfit([1], [2]).slope).toBeNaN()
  })

  it('4 个质量档拟合：斜率 1.993 s²/kg、r² = 0.999999、k拟合 = 19.81 N/m（−0.95%），达标', () => {
    const a = analyzeRecords(fitRecs)
    expect(a.fitCount).toBe(4)
    expect(a.masses).toEqual([0.2, 0.3, 0.5, 1.0])
    expect(a.fit.slope).toBeCloseTo(1.99295, 4)
    expect(a.fit.intercept).toBeCloseTo(0.00945, 4)
    expect(a.fit.r2).toBeCloseTo(0.9999986, 6)
    expect(a.kFit).toBeCloseTo(19.809, 2)
    expect(a.errPct).toBeCloseTo(-0.955, 2)
    expect(a.r2Ok).toBe(true)
    expect(a.kOk).toBe(true)
    expect(a.needM).toBe(0)
    expect(a.ok).toBe(true)
  })

  it('只有 3 个质量档 → 未达标（还差 1 个），结论文案提示缺 1 个', () => {
    const a = analyzeRecords(fitRecs.slice(0, 3))
    expect(a.needM).toBe(1)
    expect(a.ok).toBe(false)
    const c = concludeShm(fitRecs.slice(0, 3))
    expect(c.done).toBe(false)
    expect(c.msg).toContain('还差 1 个不同质量')
  })

  it('对照记录（改 A 或改 k）不计入 T²–m 拟合；4 个拟合 + 1 个对照仍达标且 controlCount = 1', () => {
    const ctrlA = shmTrial({ k: 20, m: 0.5, A: 0.15, n: 10 })
    const ctrlK = shmTrial({ k: 40, m: 0.5, A: 0.1, n: 10 })
    const a = analyzeRecords([...fitRecs, ctrlA, ctrlK])
    expect(a.fitCount).toBe(4)
    expect(a.controlCount).toBe(2)
    expect(a.control.map((r) => r.key)).toContain('20|0.5|0.15|10')
    expect(a.kFit).toBeCloseTo(19.809, 2)
    expect(a.ok).toBe(true)
    const onlyCtrl = analyzeRecords([ctrlA, ctrlK])
    expect(onlyCtrl.fitCount).toBe(0)
    expect(onlyCtrl.masses).toEqual([])
    expect(onlyCtrl.needM).toBe(4)
    expect(onlyCtrl.ok).toBe(false)
  })

  it('空记录：ok = false、kFit = NaN，结论提示先测 4 个不同质量', () => {
    const a = analyzeRecords([])
    expect(a.ok).toBe(false)
    expect(a.kFit).toBeNaN()
    const c = concludeShm([])
    expect(c.done).toBe(false)
    expect(c.msg).toContain('至少测 4 个不同质量')
  })

  it('达标结论文案包含斜率、k = 4π²/斜率、19.81 N/m', () => {
    const c = concludeShm(fitRecs)
    expect(c.done).toBe(true)
    expect(c.msg).toContain('✓ 达标')
    expect(c.msg).toContain('19.81 N/m')
    expect(c.msg).toContain('T ∝ √m')
  })

  it('addShmRecord：同参数拒绝、换参数接受', () => {
    const r = fitRecs[0]
    const a1 = addShmRecord([], r)
    expect(a1.ok).toBe(true)
    expect(a1.records.length).toBe(1)
    const a2 = addShmRecord(a1.records, r)
    expect(a2.ok).toBe(false)
    expect(a2.records.length).toBe(1)
    expect(a2.reason).toContain('已经记录过')
    const r2 = shmTrial({ k: 20, m: 0.5, A: 0.15, n: 10 })
    const a3 = addShmRecord(a1.records, r2)
    expect(a3.ok).toBe(true)
    expect(a3.records.length).toBe(2)
  })
})