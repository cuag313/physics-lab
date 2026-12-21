import { describe, it, expect } from 'vitest'
import {
  G, MU, PAD_OK_CM, PADS, TOL_PCT, T_COUNT, MIN_TRIALS, PAN_G, SLOT_G,
  CONDITIONS, boardIncline, balanceOf, pushMotion, trialPhysics, makeTrial,
  rawPoints, fitOrigin, seriesPoints, analyzeSeries, addTrial, concludeNewton, conditionFor,
} from './newtonModel'

const near = (a, b, eps = 1e-6) => expect(Math.abs(a - b)).toBeLessThan(eps)
const trialsF = () => CONDITIONS.F.map((c) => makeTrial('F', c.id))
const trialsM = () => CONDITIONS.M.map((c) => makeTrial('M', c.id))

describe('newtonModel', () => {
  it('平衡摩擦力：tanθ = μ = 0.050 ↔ 垫块 5.0 cm；0/3 cm 不足，7 cm 过度', () => {
    const ok = balanceOf(PAD_OK_CM)
    expect(ok.status).toBe('ok')
    near(ok.tan, MU, 2e-3)
    expect(Math.abs(ok.a0)).toBeLessThan(0.002)
    const under0 = balanceOf(0)
    expect(under0.status).toBe('under')
    near(under0.a0, -MU * G, 1e-9)
    const under3 = balanceOf(3)
    expect(under3.status).toBe('under')
    expect(under3.a0).toBeLessThan(-0.1)
    const over7 = balanceOf(7)
    expect(over7.status).toBe('over')
    expect(over7.a0).toBeGreaterThan(0.15)
    expect(PADS).toEqual([0, 3, 5, 7])
  })

  it('轻推小车（不挂槽码）：垫 0 cm 点距减小；垫 5 cm 点距均匀；垫 7 cm 点距增大', () => {
    const gaps = (pad) => {
      const xs = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6].map((t) => pushMotion(pad, t).x)
      return xs.slice(1).map((x, i) => x - xs[i])
    }
    const g0 = gaps(0)
    for (let i = 1; i < g0.length; i += 1) expect(g0[i]).toBeLessThan(g0[i - 1])
    const g5 = gaps(5)
    g5.forEach((g) => near(g, g5[0], 2e-4))
    const g7 = gaps(7)
    for (let i = 1; i < g7.length; i += 1) expect(g7[i]).toBeGreaterThan(g7[i - 1])
    // 推到停：a₀ < 0 时小车最终停下
    const stop = pushMotion(0, 3)
    near(stop.v, 0, 1e-9)
  })

  it('已平衡：a = Mg/(m+M) 与 m 无关（对 m 的两种取法结果一致）；T = mMg/(m+M) < Mg', () => {
    for (const mKg of [0.25, 0.3, 0.4, 0.5, 0.6]) {
      const p = trialPhysics({ mKg, mHangKg: 0.01, padCm: 5 })
      const a = (0.01 * G) / (mKg + 0.01)
      near(p.a, a, 1e-9)
      near(p.T, (mKg * 0.01 * G) / (mKg + 0.01), 1e-9)
      expect(p.T).toBeLessThan(p.F)
      // 绳拉力与槽码重力 F = Mg 的偏差 ≤ 5%（M/m ≤ 4%）
      expect(Math.abs(p.T - p.F) / p.F).toBeLessThan(0.05)
    }
    // 平衡摩擦力与小车质量无关：pad 5 对任何 m 都有 a₀ = 0（已判定平衡）
    for (const mKg of [0.25, 0.6]) near(trialPhysics({ mKg, mHangKg: 0, padCm: 5 }).a0, 0, 1e-12)
  })

  it('未平衡（垫 3 cm）：a–F 直线交 F 轴正半轴 F₀ = m|a₀|；平衡过度（垫 7 cm）：交 a 轴正半轴', () => {
    const mKg = 0.4
    const M = 0.02
    const under = trialPhysics({ mKg, mHangKg: M, padCm: 3 })
    const F0 = mKg * Math.abs(under.a0)
    // a = (F − F₀)/(m + M)
    near(under.a, (under.F - F0) / (mKg + M), 1e-9)
    expect(F0).toBeGreaterThan(0)
    // 挂太轻的槽码拉不动（a ≤ 0）：m = 600 g、垫 3 cm 时 F₀ = 0.117 N > 0.098 N（10 g 槽码）
    const tiny = trialPhysics({ mKg: 0.6, mHangKg: 0.01, padCm: 3 })
    expect(tiny.a).toBeLessThan(0)
    const over = trialPhysics({ mKg, mHangKg: M, padCm: 7 })
    expect(over.a0).toBeGreaterThan(0)
    // F → 0 时 a 的截距 = m·a₀'/(m+M) > 0
    const aAtZeroF = (mKg * over.a0) / (mKg + M)
    expect(aAtZeroF).toBeGreaterThan(0)
    near(over.a, aAtZeroF + over.F / (mKg + M), 1e-9)
  })

  it('纸带 6 段 + 逐差法：段长近似等差（公差 = aT²），a_纸带 ≈ a_理论（≤ 1%）', () => {
    const t = makeTrial('F', 'F0')
    expect(t.seg).toHaveLength(6)
    const d = t.seg[1] - t.seg[0]
    near(d, t.a * T_COUNT * T_COUNT, 2e-4)
    near(t.aTape, (t.back - t.front) / (9 * T_COUNT * T_COUNT), 1e-12)
    near(t.aTape, t.a, t.a * 0.01)
    near(t.front, t.seg[0] + t.seg[1] + t.seg[2], 1e-12)
    near(t.back, t.seg[3] + t.seg[4] + t.seg[5], 1e-12)
    const t4 = makeTrial('F', 'F4')
    expect(t4.F).toBeGreaterThan(t.F)
    expect(t4.aTape).toBeGreaterThan(t.aTape)
    // 原始点迹 x(t) = ½at²：0.6 s 末位移与 ½at² 一致
    const pts = rawPoints({ n: 31, a: t.a })
    near(pts[30].x, 0.5 * t.a * 0.6 * 0.6, 1e-12)
  })

  it('系列 F（m = 600 g 一定）：10→30 g 槽码，a–F 过原点直线斜率 ≈ 1/m，偏差 3.96% ≤ 5%', () => {
    expect(CONDITIONS.F.map((c) => c.MhangG)).toEqual([10, 15, 20, 25, 30])
    expect(PAN_G).toBe(10)
    expect(SLOT_G).toBe(5)
    const recs = trialsF()
    expect(recs.every((r) => r.mG === 600)).toBe(true)
    const pts = seriesPoints('F', recs)
    pts.forEach((p) => near(p.x, p.rec.F, 1e-12))
    const an = analyzeSeries('F', recs)
    expect(an.ready).toBe(true)
    expect(an.pass).toBe(true)
    near(an.target, 1 / 0.6, 1e-12)
    near(an.fit.k, 1.6007, 2e-3)
    expect(an.relPct).toBeLessThan(TOL_PCT)
    near(an.relPct, 3.96, 0.15)
    expect(an.fit.r2).toBeGreaterThan(0.999)
    // a/F 比值：最大相对偏差 ≤ 5%
    const ratios = recs.map((r) => r.aTape / r.F)
    const mean = ratios.reduce((s, x) => s + x, 0) / ratios.length
    ratios.forEach((x) => expect(Math.abs(x - mean) / mean).toBeLessThan(0.05))
  })

  it('系列 M（F = 10 g 槽码 = 0.098 N 一定）：m 250→600 g，a–1/m 过原点直线斜率 ≈ F，偏差 3.18% ≤ 5%', () => {
    const recs = trialsM()
    expect(recs.map((r) => r.mG)).toEqual([250, 300, 400, 500, 600])
    expect(recs.every((r) => r.MhangG === 10)).toBe(true)
    const pts = seriesPoints('M', recs)
    pts.forEach((p) => near(p.x, 1 / (p.rec.mG / 1000), 1e-12))
    const an = analyzeSeries('M', recs)
    expect(an.ready).toBe(true)
    expect(an.pass).toBe(true)
    near(an.target, 0.098, 1e-12)
    near(an.fit.k, 0.09488, 2e-4)
    expect(an.relPct).toBeLessThan(TOL_PCT)
    near(an.relPct, 3.18, 0.15)
    expect(an.fit.r2).toBeGreaterThan(0.999)
    // a·m 近似等于 F = 0.098 N（误差 ≤ 5%）
    recs.forEach((r) => expect(Math.abs(r.ma - r.F) / r.F).toBeLessThan(0.05))
  })

  it('记录去重 + 结论闸门：两个系列都完成作图且通过才可下结论', () => {
    const r1 = makeTrial('F', 'F0')
    const a = addTrial([], r1)
    expect(a.added).toBe(true)
    const b = addTrial(a.records, r1)
    expect(b.added).toBe(false)
    expect(b.records).toHaveLength(1)
    expect(addTrial(a.records, makeTrial('F', 'F1')).records).toHaveLength(2)

    const recsF = trialsF()
    const recsM = trialsM()
    // 只有 4 组：未就绪
    expect(analyzeSeries('F', recsF.slice(0, 4)).ready).toBe(false)
    expect(MIN_TRIALS).toBe(5)

    const pF = analyzeSeries('F', recsF)
    expect(concludeNewton({ F: pF, M: null }).done).toBe(false)
    expect(concludeNewton({ F: pF, M: null }).count).toBe(1)
    expect(concludeNewton({ F: pF, M: null }).hint).toContain('a–1/m')
    const pM = analyzeSeries('M', recsM)
    const done = concludeNewton({ F: pF, M: pM })
    expect(done.done).toBe(true)
    expect(done.count).toBe(2)
    expect(done.lines.join('')).toContain('F = ma')
    expect(conditionFor('F', 'F2').MhangG).toBe(20)
    expect(conditionFor('M', 'M4').mG).toBe(600)
  })

  it('fitOrigin：过原点拟合 y = kx，R² = 1（精确直线）', () => {
    const f = fitOrigin([{ x: 1, y: 2 }, { x: 2, y: 4 }, { x: 3, y: 6 }])
    near(f.k, 2, 1e-12)
    near(f.r2, 1, 1e-12)
    near(boardIncline(5).tan, 0.05 / Math.sqrt(1 - 0.05 * 0.05), 1e-9)
  })
})