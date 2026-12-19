import { describe, it, expect } from 'vitest'
import {
  E_CHARGE, G, ETA, RHO_OIL, RHO_AIR, RHO_EFF, D_PLATE, U_MAX, U_STEP,
  L_FALL, OIL_DROPS,
  radiusForBalance, oilMass, electricField, electricForce, gravityForce,
  stokesCoeff, fallVelocity, balanceVoltage, netForce, terminalVelocity,
  imbalanceRatio, isBalanced, chargeFromBalance, radiusFromFall, fallTime,
  analyzeFall, fitElement,
} from './millikanModel'

describe('密立根油滴实验物理模型', () => {
  it('常数自洽：有效密度 = 油密度 − 空气密度，极板间距 5.00 mm', () => {
    expect(RHO_EFF).toBeCloseTo(RHO_OIL - RHO_AIR, 12)
    expect(RHO_EFF).toBe(898.8)
    expect(D_PLATE).toBeCloseTo(5.0e-3, 12)
    expect(ETA).toBeCloseTo(1.83e-5, 12)
    expect(G).toBeCloseTo(9.8, 12)
    expect(E_CHARGE).toBeCloseTo(1.602176634e-19, 30)
    expect(L_FALL).toBeCloseTo(1.0e-3, 12)
  })

  it('radiusForBalance：由“单位电荷平衡电压 U₁”反推半径，可还原 U₁', () => {
    for (const u1 of [90, 150, 240, 360, 450, 480, 540, 600]) {
      const r = radiusForBalance(u1)
      expect(r).toBeGreaterThan(0.4e-6)
      expect(r).toBeLessThan(0.9e-6)
      expect(balanceVoltage(r, 1)).toBeCloseTo(u1, 6)
    }
    expect(radiusForBalance(0)).toBe(0)
    expect(radiusForBalance(-5)).toBe(0)
    expect(radiusForBalance(NaN)).toBe(0)
  })

  it('平衡电压与电荷数成反比：U_bal(n) = U₁/n', () => {
    const r = radiusForBalance(450)
    expect(balanceVoltage(r, 1)).toBeCloseTo(450, 6)
    expect(balanceVoltage(r, 2)).toBeCloseTo(225, 6)
    expect(balanceVoltage(r, 3)).toBeCloseTo(150, 6)
    expect(balanceVoltage(r, 4)).toBeCloseTo(112.5, 6)
    expect(balanceVoltage(r, 5)).toBeCloseTo(90, 6)
    // 反向：同一半径下电量越大，所需平衡电压越低
    expect(balanceVoltage(r, 2)).toBeLessThan(balanceVoltage(r, 1))
  })

  it('油滴质量、重力与斯托克斯系数（r ≈ 0.747 μm 的油滴 A）', () => {
    const r = radiusForBalance(480)
    expect(r * 1e6).toBeCloseTo(0.7470, 3) // μm
    expect(oilMass(r) * 1e15).toBeCloseTo(1.569, 2) // 10⁻¹⁵ kg
    expect(gravityForce(r) * 1e14).toBeCloseTo(1.538, 2) // 10⁻¹⁴ N
    expect(stokesCoeff(r) * 1e10).toBeCloseTo(2.577, 2) // 10⁻¹⁰ kg/s
    expect(gravityForce(r)).toBeCloseTo(oilMass(r) * G, 20)
    // 体积公式自检：(4/3)πr³ρ_eff
    expect(oilMass(r)).toBeCloseTo((4 / 3) * Math.PI * r ** 3 * RHO_EFF, 30)
  })

  it('无电场收尾速度：v_f = 2ρ_eff g r²/(9η)，与 mg/(6πηr) 一致', () => {
    for (const u1 of [360, 450, 480, 540, 600]) {
      const r = radiusForBalance(u1)
      const vf = fallVelocity(r)
      expect(vf).toBeCloseTo((2 * RHO_EFF * G * r * r) / (9 * ETA), 12)
      expect(vf).toBeCloseTo(gravityForce(r) / stokesCoeff(r), 12)
      expect(vf).toBeGreaterThan(40e-6)
      expect(vf).toBeLessThan(80e-6)
    }
    const rA = radiusForBalance(480)
    expect(fallVelocity(rA) * 1e6).toBeCloseTo(59.69, 1) // μm/s
    expect(fallTime(rA)).toBeCloseTo(16.75, 1) // s（1.00 mm）
    expect(fallTime(rA)).toBeCloseTo(L_FALL / fallVelocity(rA), 12)
    expect(radiusFromFall(0)).toBe(0)
  })

  it('由 v_f 反求半径：radiusFromFall(fallVelocity(r)) = r', () => {
    for (const d of OIL_DROPS) {
      const rBack = radiusFromFall(d.vf)
      expect(rBack).toBeCloseTo(d.r, 15)
      expect((rBack - d.r) / d.r).toBeCloseTo(0, 10)
    }
  })

  it('匀强电场与电场力：E = U/d，F = qE = qU/d', () => {
    expect(electricField(240)).toBeCloseTo(48000, 6) // V/m
    expect(electricField(0)).toBe(0)
    expect(electricForce(E_CHARGE, 240)).toBeCloseTo(E_CHARGE * 48000, 25)
    expect(electricForce(3.2e-19, 0)).toBe(0)
  })

  it('平衡条件：U = U_bal 时合力为零，qE = mg，q = mgd/U = n·e', () => {
    for (const d of OIL_DROPS) {
      const fNet = netForce(d.r, d.n, d.uBal)
      expect(Math.abs(fNet)).toBeLessThan(1e-22)
      expect(electricForce(d.n * E_CHARGE, d.uBal)).toBeCloseTo(d.gravity, 20)
      expect(terminalVelocity(d.r, d.n, d.uBal)).toBeCloseTo(0, 12)
      expect(chargeFromBalance(d.r, d.uBal)).toBeCloseTo(d.n * E_CHARGE, 28)
      expect(chargeFromBalance(d.r, d.uBal) / E_CHARGE).toBeCloseTo(d.n, 6)
    }
  })

  it('电压偏高油滴上升、偏低油滴下落；U=0 时终端速度 = −v_f', () => {
    const d = OIL_DROPS[0] // 油滴 A：U_bal = 240 V
    expect(netForce(d.r, d.n, d.uBal + 10)).toBeGreaterThan(0)
    expect(netForce(d.r, d.n, d.uBal - 10)).toBeLessThan(0)
    expect(terminalVelocity(d.r, d.n, d.uBal + 10)).toBeGreaterThan(0) // 向上
    expect(terminalVelocity(d.r, d.n, d.uBal - 10)).toBeLessThan(0) // 向下
    expect(netForce(d.r, d.n, 0)).toBeCloseTo(-d.gravity, 18)
    expect(terminalVelocity(d.r, d.n, 0)).toBeCloseTo(-fallVelocity(d.r), 12)
    expect(chargeFromBalance(d.r, 0)).toBe(0)
    expect(chargeFromBalance(d.r, -100)).toBe(0)
    // 电压越高（同一下降方向）下落越慢：U 从 0 增到 0.9 U_bal，|v| 单调减小
    expect(Math.abs(terminalVelocity(d.r, d.n, 100))).toBeLessThan(Math.abs(terminalVelocity(d.r, d.n, 0)))
    expect(Math.abs(terminalVelocity(d.r, d.n, 216))).toBeLessThan(Math.abs(terminalVelocity(d.r, d.n, 100)))
  })

  it('isBalanced 与 imbalanceRatio：±1.0 V 容差，2 V 即判失衡', () => {
    const d = OIL_DROPS[2] // 油滴 C：U_bal = 150 V
    expect(isBalanced(d.r, d.n, d.uBal)).toBe(true)
    expect(isBalanced(d.r, d.n, d.uBal + 0.5)).toBe(true)
    expect(isBalanced(d.r, d.n, d.uBal + 1.0)).toBe(true)
    expect(isBalanced(d.r, d.n, d.uBal - 1.0)).toBe(true)
    expect(isBalanced(d.r, d.n, d.uBal + 1.5)).toBe(false)
    expect(isBalanced(d.r, d.n, d.uBal - 2.0)).toBe(false)
    expect(isBalanced(d.r, d.n, 0)).toBe(false)
    expect(imbalanceRatio(d.r, d.n, d.uBal)).toBe(0)
    expect(imbalanceRatio(d.r, d.n, d.uBal + 15)).toBeCloseTo(0.1, 12)
    expect(imbalanceRatio(d.r, d.n, d.uBal - 75)).toBeCloseTo(0.5, 12)
  })

  it('容差内（U 偏离 ±1 V）仍能测出正确整数 n，单次 e 相对误差 < 1.2%', () => {
    for (const d of OIL_DROPS) {
      for (const du of [-1.0, -0.5, 0, 0.5, 1.0]) {
        const res = analyzeFall({ r: d.r, n: d.n, uBalance: d.uBal + du })
        expect(res.nNearest).toBe(d.n)
        // U_bal = 90 V 的油滴 D 在 −1 V 时相对误差最大：90/89 − 1 ≈ 1.12%
        expect(Math.abs(res.relError)).toBeLessThan(0.012)
        expect(res.ratio).toBeGreaterThan(0.89 * d.n) // 偏离 e 的整数倍不到 11%
        expect(res.ratio).toBeLessThan(1.11 * d.n)
        // 由 v_f 反推的 r、m 与真值一致
        expect(res.rMeasured).toBeCloseTo(d.r, 15)
        expect(res.massMeasured).toBeCloseTo(d.m, 28)
        expect(res.vf).toBeCloseTo(d.vf, 15)
        expect(res.tFall).toBeCloseTo(d.tFall, 10)
      }
      // 若给实测时间（与理论值一致），结果不变
      const exact = analyzeFall({ r: d.r, n: d.n, uBalance: d.uBal, tFall: d.tFall })
      expect(exact.ratio).toBeCloseTo(d.n, 6)
      expect(exact.elementMeasured).toBeCloseTo(E_CHARGE, 28)
      expect(Math.abs(exact.relError)).toBeLessThan(1e-6)
      expect(exact.uTheory).toBeCloseTo(d.uBal, 6)
    }
  })

  it('四舍五入取整规则：q/e ∈ [1.5,2.5) → 2，[4.5,5.5) → 5', () => {
    const mk = (mult) => {
      // 构造一颗 r=radiusForBalance(450)、n=1 的油滴，通过改变平衡电压让 q/e = mult
      const r = radiusForBalance(450)
      return analyzeFall({ r, n: 1, uBalance: 450 / mult })
    }
    expect(mk(1.5).nNearest).toBe(2)
    expect(mk(2.49).nNearest).toBe(2)
    expect(mk(2.51).nNearest).toBe(3)
    expect(mk(4.6).nNearest).toBe(5)
    expect(mk(1.2).nNearest).toBe(1)
  })

  it('OIL_DROPS：6 颗油滴 A–F，参数在实验台量程内且平衡电压为 0.5 V 的整数倍', () => {
    expect(OIL_DROPS.length).toBe(6)
    expect(OIL_DROPS.map(d => d.key).join('')).toBe('ABCDEF')
    expect(OIL_DROPS.reduce((a, d) => a + d.n, 0)).toBe(17)
    for (const d of OIL_DROPS) {
      expect(d.r).toBeGreaterThan(0.6e-6)
      expect(d.r).toBeLessThan(0.9e-6)
      expect(d.uBal).toBeGreaterThan(0)
      expect(d.uBal).toBeLessThanOrEqual(U_MAX)
      expect(Math.round(d.uBal / U_STEP) * U_STEP).toBeCloseTo(d.uBal, 6)
      expect(d.n).toBeGreaterThanOrEqual(1)
      expect(d.n).toBeLessThanOrEqual(5)
      expect(d.charge).toBeCloseTo(d.n * E_CHARGE, 30)
      expect(d.tFall).toBeGreaterThan(14)
      expect(d.tFall).toBeLessThan(21)
      expect(Math.abs(d.xMm)).toBeLessThan(0.7)
      expect(d.yMm).toBe(-0.80) // 喷入后都停在刻度线 A 处
      expect(d.yMm + 1.0).toBeCloseTo(0.20, 10) // 下落 1.00 mm 后正好到刻度线 B
      expect(d.yMm + 1.0).toBeLessThan(0.75)
      expect(d.uBal * d.n).toBeCloseTo(d.u1, 6)
    }
    // 具体读数：A: 240 V / 2e；B: 180 V / 3e；C: 150 V / 4e；D: 90 V / 5e；E: 360 V / 1e；F: 200 V / 2e
    expect(OIL_DROPS.map(d => Math.round(d.uBal))).toEqual([240, 180, 150, 90, 360, 200])
    expect(OIL_DROPS.map(d => d.n)).toEqual([2, 3, 4, 5, 1, 2])
    expect(OIL_DROPS[0].tFall).toBeCloseTo(16.75, 1)
    expect(OIL_DROPS[1].tFall).toBeCloseTo(15.49, 1)
    expect(OIL_DROPS[2].tFall).toBeCloseTo(14.44, 1)
    expect(OIL_DROPS[3].tFall).toBeCloseTo(17.49, 1)
    expect(OIL_DROPS[4].tFall).toBeCloseTo(20.30, 1)
    expect(OIL_DROPS[5].tFall).toBeCloseTo(18.92, 1)
  })

  it('fitElement：6 颗油滴逐颗求 e_i = q_i/n_i 再平均 → 1.602×10⁻¹⁹ C', () => {
    const recs = OIL_DROPS.map(d => analyzeFall({ r: d.r, n: d.n, uBalance: d.uBal }))
    const fit = fitElement(recs.map(r => ({ charge: r.charge, n: r.nNearest, key: r.nTrue })))
    expect(fit.n).toBe(6)
    expect(fit.mean).toBeCloseTo(E_CHARGE, 28)
    expect(fit.mean * 1e19).toBeCloseTo(1.6022, 3)
    expect(Math.abs(fit.relErr)).toBeLessThan(1e-6)
    expect(fit.items.length).toBe(6)
    for (const it of fit.items) {
      expect(it.e / E_CHARGE).toBeCloseTo(1, 6)
    }
    // 带 ±1 V 误差的实测记录平均后仍在 1% 以内
    const noisy = OIL_DROPS.map((d, i) => {
      const r = analyzeFall({ r: d.r, n: d.n, uBalance: d.uBal + (i % 2 ? 1 : -1) })
      return { charge: r.charge, n: r.nNearest }
    })
    const fit2 = fitElement(noisy)
    expect(Math.abs(fit2.relErr)).toBeLessThan(0.006)
    // 空记录与非法记录被过滤
    const empty = fitElement([])
    expect(empty.n).toBe(0)
    expect(empty.mean).toBe(0)
    expect(fitElement([{ charge: 0, n: 2 }, { charge: 3e-19, n: 0 }, null]).n).toBe(0)
  })
})