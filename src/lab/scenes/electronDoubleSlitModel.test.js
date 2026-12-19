import { describe, it, expect } from 'vitest'
import {
  H_PLANCK, M_ELECTRON, E_CHARGE, U_MIN, U_MAX, U_DEFAULT, U_STEP, D_OPTIONS, D_DEFAULT, L_DEFAULT,
  SLIT_WIDTH_UM, VIEW_HALF_UM, N_TARGET, RUN_DUR, SLOW_T, SLOW_RATE,
  clampU, electronSpeed, electronMomentum, deBrogliePm, fringeSpacingUm, sinc,
  interferenceIntensity, incoherentIntensity, intensityAt, mulberry32, cloudSeed,
  makeElectronCloud, electronsAt, emitProgress, estimateFringeSpacingUm, fringeVisibility,
} from './electronDoubleSlitModel'

describe('常量与德布罗意波长 λ = h/√(2mₑeU)', () => {
  it('典型值（课本口径）：100 V → 123 pm；1000 V → 38.8 pm；5000 V → 17.35 pm；10000 V → 12.27 pm', () => {
    expect(deBrogliePm(100)).toBeCloseTo(122.65, 1)
    expect(deBrogliePm(1000)).toBeCloseTo(38.79, 2)
    expect(deBrogliePm(5000)).toBeCloseTo(17.345, 2)
    expect(deBrogliePm(10000)).toBeCloseTo(12.27, 1)
  })

  it('由定义直接手算复核 5000 V', () => {
    const p = Math.sqrt(2 * M_ELECTRON * E_CHARGE * 5000)
    expect(electronMomentum(5000)).toBeCloseTo(p, 35)
    expect(deBrogliePm(5000)).toBeCloseTo((H_PLANCK / p) * 1e12, 9)
  })

  it('λ ∝ 1/√U：电压变为 4 倍，波长减半', () => {
    expect(deBrogliePm(4000) / deBrogliePm(1000)).toBeCloseTo(0.5, 9)
    expect(deBrogliePm(10000) / deBrogliePm(2500)).toBeCloseTo(0.5, 9)
    let prev = Infinity
    for (let U = U_MIN; U <= U_MAX; U += 500) {
      const l = deBrogliePm(U)
      expect(l).toBeLessThan(prev)
      prev = l
    }
  })

  it('电子速度：1000 V → 1.88×10⁷ m/s；10000 V → 5.93×10⁷ m/s（非相对论口径）', () => {
    expect(electronSpeed(1000)).toBeCloseTo(1.8755e7, -3)
    expect(electronSpeed(10000)).toBeCloseTo(5.9308e7, -4)
    expect(electronSpeed(1000)).toBeCloseTo(Math.sqrt(2 * E_CHARGE * 1000 / M_ELECTRON), 3)
  })

  it('边界保护：U ≤ 0 时各量返回 0，不产生 NaN', () => {
    expect(deBrogliePm(0)).toBe(0)
    expect(deBrogliePm(-5)).toBe(0)
    expect(electronSpeed(0)).toBe(0)
    expect(electronMomentum(-1)).toBe(0)
    expect(fringeSpacingUm(0, 1)).toBe(0)
    expect(fringeSpacingUm(5000, 0)).toBe(0)
    expect(fringeSpacingUm(5000, 1, 0)).toBe(0)
  })

  it('默认参数与界面一致', () => {
    expect(U_DEFAULT).toBe(5000)
    expect(U_MIN).toBe(1000)
    expect(U_MAX).toBe(10000)
    expect(U_STEP).toBe(500)
    expect(D_OPTIONS).toEqual([0.5, 1.0, 2.0])
    expect(D_DEFAULT).toBe(1.0)
    expect(L_DEFAULT).toBe(1.0)
    expect(SLIT_WIDTH_UM).toBe(0.2)
    expect(VIEW_HALF_UM).toBe(100)
    expect(N_TARGET).toBe(3000)
    expect(RUN_DUR).toBe(12)
    expect(clampU(450)).toBe(1000)
    expect(clampU(12000)).toBe(10000)
    expect(clampU(5200)).toBe(5000)
  })
})

describe('条纹间距 Δy = λL/d', () => {
  it('d = 1.0 μm、L = 1.0 m 时 Δy(μm) 与 λ(pm) 数值相同（默认 17.35）', () => {
    for (const U of [1000, 2000, 5000, 8000, 10000]) {
      expect(fringeSpacingUm(U, 1.0, 1.0)).toBeCloseTo(deBrogliePm(U), 6)
    }
    expect(fringeSpacingUm(5000)).toBeCloseTo(17.345, 2)
  })

  it('比例关系：Δy ∝ λL/d', () => {
    const base = fringeSpacingUm(5000, 1.0, 1.0)
    expect(fringeSpacingUm(5000, 2.0, 1.0)).toBeCloseTo(base / 2, 9)
    expect(fringeSpacingUm(5000, 0.5, 1.0)).toBeCloseTo(base * 2, 9)
    expect(fringeSpacingUm(5000, 1.0, 2.0)).toBeCloseTo(base * 2, 9)
    expect(fringeSpacingUm(5000 / 4, 1.0, 1.0)).toBeCloseTo(base * 2, 9) // U 变 1/4（1250 V）→ Δy 变 2 倍
  })

  it('全量程表：U=1000/5000/10000、d=0.5/1/2 的 Δy', () => {
    expect(fringeSpacingUm(1000, 1.0)).toBeCloseTo(38.786, 2)
    expect(fringeSpacingUm(10000, 1.0)).toBeCloseTo(12.265, 2)
    expect(fringeSpacingUm(5000, 0.5)).toBeCloseTo(34.691, 2)
    expect(fringeSpacingUm(5000, 2.0)).toBeCloseTo(8.673, 2)
    expect(fringeSpacingUm(1000, 0.5)).toBeCloseTo(77.571, 2)
    expect(fringeSpacingUm(10000, 2.0)).toBeCloseTo(6.133, 2)
  })

  it('U 从 1000 升到 10000 V：Δy 缩小为 1/√10 ≈ 0.316 倍（条纹变密）', () => {
    expect(fringeSpacingUm(10000, 1.0) / fringeSpacingUm(1000, 1.0)).toBeCloseTo(Math.sqrt(0.1), 9)
  })
})

describe('双缝干涉概率密度 I(y) = cos²(πdy/λL)·sinc²(πay/λL)', () => {
  it('sinc(0)=1；sinc(π)=0 附近：缝宽 a 决定第 1 个包络零点 y = λL/a = 86.75 μm', () => {
    expect(sinc(0)).toBe(1)
    expect(sinc(1e-12)).toBeCloseTo(1, 9)
    const zero = (H_PLANCK / electronMomentum(5000) * 1.0) / (0.2e-6) * 1e6 // μm
    expect(zero).toBeCloseTo(86.75, 1)
    expect(interferenceIntensity(zero, 5000, 1.0)).toBeLessThan(0.01)
  })

  it('中央 y=0 为最大值 1；关于 y=0 对称', () => {
    expect(interferenceIntensity(0, 5000)).toBeCloseTo(1, 9)
    for (const y of [3.2, 8.7, 21.5, 64.0]) {
      expect(interferenceIntensity(y, 5000)).toBeCloseTo(interferenceIntensity(-y, 5000), 12)
    }
  })

  it('暗纹位置 y = ±(k+½)Δy 处严格为 0；亮纹位置 y = kΔy（k=0,±1）为局部极大', () => {
    const dy = fringeSpacingUm(5000, 1.0)
    expect(dy).toBeCloseTo(17.345, 2)
    expect(interferenceIntensity(dy / 2, 5000)).toBeLessThan(1e-9)
    expect(interferenceIntensity(-dy / 2, 5000)).toBeLessThan(1e-9)
    expect(interferenceIntensity(1.5 * dy, 5000)).toBeLessThan(1e-9)
    // 1 级亮纹比两侧邻近位置都亮
    expect(interferenceIntensity(dy, 5000)).toBeGreaterThan(0.85)
    expect(interferenceIntensity(dy, 5000)).toBeGreaterThan(interferenceIntensity(dy * 0.85, 5000))
    expect(interferenceIntensity(dy, 5000)).toBeGreaterThan(interferenceIntensity(dy * 1.15, 5000))
  })

  it('包络压低外侧亮纹：1 级亮纹 < 中央亮纹（a = 0.2 μm 时约 0.875 倍）', () => {
    const dy = fringeSpacingUm(5000, 1.0)
    const i1 = interferenceIntensity(dy, 5000)
    expect(i1).toBeLessThan(1)
    expect(i1).toBeGreaterThan(0.8)
    expect(interferenceIntensity(2 * dy, 5000)).toBeLessThan(i1)
  })

  it('电压越高、缝距越大，强度曲线振荡越密（零点间隔 = Δy）', () => {
    const check = (U, d) => {
      const dy = fringeSpacingUm(U, d)
      expect(interferenceIntensity(dy / 2, U, d)).toBeLessThan(1e-9)
      expect(interferenceIntensity(dy, U, d)).toBeGreaterThan(0.5)
    }
    check(10000, 2.0)
    check(1000, 0.5)
    check(10000, 0.5)
    check(1000, 2.0)
  })
})

describe('观测路径（which-path）：干涉条纹消失', () => {
  it('非相干叠加 I_wp(y) = ½[sinc²₁ + sinc²₂]：在干涉极小位置不再为 0，中央附近平滑（只剩单缝包络）', () => {
    const dy = fringeSpacingUm(5000, 1.0)
    expect(incoherentIntensity(0, 5000)).toBeCloseTo(1, 3)
    expect(incoherentIntensity(dy / 2, 5000)).toBeGreaterThan(0.9)
    expect(incoherentIntensity(-dy / 2, 5000)).toBeGreaterThan(0.9)
    expect(incoherentIntensity(dy / 2, 5000) - interferenceIntensity(dy / 2, 5000)).toBeGreaterThan(0.9) // 干涉暗纹 ≈0，路径探测后 ≈1
    expect(incoherentIntensity(dy / 2, 5000)).toBeGreaterThan(0.9)
    expect(incoherentIntensity(dy, 5000)).toBeGreaterThan(0.85) // 包络 sinc²(π·0.2) = 0.875
    // 干涉图样在 dy/2 处为 0，而路径探测后几乎不变 → 条纹消失
    expect(interferenceIntensity(dy / 2, 5000)).toBeLessThan(1e-9)
  })

  it('单个条纹周期内的对比度：干涉图样高对比（≈1），路径探测后只剩包络缓变（< 0.1）', () => {
    const dy = fringeSpacingUm(5000, 1.0)
    const sample = (fn, y0, y1) => {
      const vals = []
      for (let y = y0; y <= y1 + 1e-9; y += dy / 200) vals.push(fn(y))
      const mx = Math.max(...vals)
      const mn = Math.min(...vals)
      return (mx - mn) / (mx + mn)
    }
    const visInt0 = sample(y => interferenceIntensity(y, 5000), 0, dy) // 中央～1 级亮纹
    const visInt1 = sample(y => interferenceIntensity(y, 5000), dy, 2 * dy)
    const visInc0 = sample(y => incoherentIntensity(y, 5000), 0, dy)
    const visInc1 = sample(y => incoherentIntensity(y, 5000), dy, 2 * dy)
    expect(visInt0).toBeGreaterThan(0.85)
    expect(visInt1).toBeGreaterThan(0.85)
    expect(visInc0).toBeLessThan(0.1) // 中央区：只剩 <10% 的缓变
    expect(visInc1).toBeLessThan(0.25) // 外侧区间：单缝包络（a=0.2 μm → 零点 86.75 μm）缓慢下降
    expect(visInt0 / visInc0).toBeGreaterThan(5)
    expect(visInt1 / visInc1).toBeGreaterThan(3)
  })

  it('intensityAt 按 whichPath 切换', () => {
    const dy = fringeSpacingUm(5000, 1.0)
    expect(intensityAt(dy / 2, 5000, 1.0, false)).toBeLessThan(1e-9)
    expect(intensityAt(dy / 2, 5000, 1.0, true)).toBeGreaterThan(0.9)
    expect(intensityAt(0, 5000, 1.0, true)).toBeCloseTo(1, 3)
  })
})

describe('电子点云（拒绝采样）与统计', () => {
  it('确定性：同参数同种子 → 完全相同的点云；不同 U 不同', () => {
    const a = makeElectronCloud({ U: 5000, dUm: 1.0, n: 200 })
    const b = makeElectronCloud({ U: 5000, dUm: 1.0, n: 200 })
    expect(Array.from(a)).toEqual(Array.from(b))
    const c = makeElectronCloud({ U: 10000, dUm: 1.0, n: 200 })
    expect(a[0]).not.toBeCloseTo(c[0], 6)
    expect(cloudSeed(5000, 1, false)).not.toBe(cloudSeed(5000, 1, true))
    const rng = mulberry32(123)
    const vals = [rng(), rng(), rng()]
    expect(vals.every(v => v >= 0 && v < 1)).toBe(true)
    const rng2 = mulberry32(123)
    expect([rng2(), rng2(), rng2()]).toEqual(vals)
    expect(mulberry32(123)()).toBe(vals[0])
    expect(mulberry32(124)()).not.toBe(vals[0])
  })

  it('点数与范围：N = 3000 全部落在 ±100 μm 视野内，均值 ≈ 0（左右对称）', () => {
    const ys = makeElectronCloud({ U: 5000, dUm: 1.0 })
    expect(ys.length).toBe(N_TARGET)
    let sum = 0
    for (const y of ys) {
      expect(Math.abs(y)).toBeLessThanOrEqual(VIEW_HALF_UM)
      sum += y
    }
    expect(Math.abs(sum / ys.length)).toBeLessThan(2.5)
  })

  it('3000 个电子：明纹区落点数远多于暗纹区（相差 5 倍以上）—— 统计上形成干涉条纹', () => {
    const ys = makeElectronCloud({ U: 5000, dUm: 1.0 })
    const dy = fringeSpacingUm(5000, 1.0)
    let bright = 0
    let dark = 0
    for (const y of ys) {
      for (const c of [0, dy, -dy]) {
        if (Math.abs(y - c) < dy * 0.15) bright++
        if (Math.abs(y - c - dy / 2) < dy * 0.15) dark++
      }
    }
    expect(bright).toBeGreaterThan(0)
    expect(dark).toBeGreaterThan(0)
    expect(bright / dark).toBeGreaterThan(5)
    expect(fringeVisibility(ys, { spanUm: 30, bins: 30 })).toBeGreaterThan(0.75)
  })

  it('路径探测（whichPath=true）的点云：明暗区落点数接近（无条纹，只剩单缝包络）', () => {
    const ys = makeElectronCloud({ U: 5000, dUm: 1.0, whichPath: true })
    expect(ys.length).toBe(N_TARGET)
    const dy = fringeSpacingUm(5000, 1.0)
    let bright = 0
    let dark = 0
    for (const y of ys) {
      if (Math.abs(y) < dy * 0.15) bright++
      if (Math.abs(y - dy / 2) < dy * 0.15) dark++
    }
    const ratio = bright / dark
    expect(ratio).toBeGreaterThan(0.75)
    expect(ratio).toBeLessThan(1.33)
    // 与干涉点云对比：可见度明显更低
    const vi = fringeVisibility(makeElectronCloud({ U: 5000, dUm: 1.0 }), { spanUm: 20, bins: 20 })
    const vw = fringeVisibility(ys, { spanUm: 20, bins: 20 })
    expect(vi).toBeGreaterThan(0.8)
    expect(vw).toBeLessThan(0.3)
    expect(vi - vw).toBeGreaterThan(0.5)
  })

  it('全量程抽样安全：最大 Δy（U=1000,d=0.5）与最小 Δy（U=10000,d=2）都能生成完整点云', () => {
    const a = makeElectronCloud({ U: 1000, dUm: 0.5, n: 500 })
    const b = makeElectronCloud({ U: 10000, dUm: 2.0, n: 500 })
    expect(a.length).toBe(500)
    expect(b.length).toBe(500)
  })
})

describe('周期拟合法估计条纹间距 estimateFringeSpacingUm', () => {
  it('默认 5000 V、d=1.0 μm：3000 个电子估计值 ≈ 17.35 μm（误差 < 4%）', () => {
    const ys = makeElectronCloud({ U: 5000, dUm: 1.0 })
    const est = estimateFringeSpacingUm(ys)
    expect(est).not.toBeNull()
    expect(Math.abs(est - 17.345) / 17.345).toBeLessThan(0.04)
  })

  it('其余参数组（5000/2、10000/1、1000/1、10000/2、1000/0.5）估计值均在 5% 内', () => {
    for (const [U, d] of [[5000, 2.0], [10000, 1.0], [1000, 1.0], [10000, 2.0], [1000, 0.5]]) {
      const ys = makeElectronCloud({ U, dUm: d })
      const est = estimateFringeSpacingUm(ys)
      const th = fringeSpacingUm(U, d)
      expect(Math.abs(est - th) / th).toBeLessThan(0.05)
    }
  })

  it('点数太少（< 50）返回 null', () => {
    expect(estimateFringeSpacingUm(new Float64Array(49))).toBeNull()
    expect(estimateFringeSpacingUm(null)).toBeNull()
    expect(estimateFringeSpacingUm(new Float64Array(50))).not.toBeNull()
  })

  it('条纹越密估计值越小：U 变大或 d 变大 → 估计 Δy 变小', () => {
    const e1 = estimateFringeSpacingUm(makeElectronCloud({ U: 1000, dUm: 1.0 }))
    const e2 = estimateFringeSpacingUm(makeElectronCloud({ U: 10000, dUm: 1.0 }))
    const e3 = estimateFringeSpacingUm(makeElectronCloud({ U: 5000, dUm: 2.0 }))
    const e0 = estimateFringeSpacingUm(makeElectronCloud({ U: 5000, dUm: 1.0 }))
    expect(e2).toBeLessThan(e0)
    expect(e3).toBeLessThan(e0)
    expect(e0).toBeLessThan(e1)
  })
})

describe('累积发射时间表 electronsAt（慢动示意）', () => {
  it('起点 0、终点 N：t=0 → 0；t=2 s → 8 个（前 2 s 每秒 4 个）；t ≥ dur → 3000', () => {
    expect(electronsAt(0)).toBe(0)
    expect(electronsAt(-1)).toBe(0)
    expect(electronsAt(0.5)).toBe(2)
    expect(electronsAt(1.0)).toBe(4)
    expect(electronsAt(SLOW_T)).toBe(SLOW_RATE * SLOW_T)
    expect(electronsAt(RUN_DUR)).toBe(N_TARGET)
    expect(electronsAt(RUN_DUR + 5)).toBe(N_TARGET)
    expect(N_TARGET).toBe(3000)
  })

  it('全程单调不减，且前慢后快（加速累积）', () => {
    let prev = 0
    for (let t = 0; t <= RUN_DUR + 1; t += 0.1) {
      const n = electronsAt(t)
      expect(n).toBeGreaterThanOrEqual(prev)
      expect(n).toBeLessThanOrEqual(N_TARGET)
      expect(Number.isInteger(n)).toBe(true)
      prev = n
    }
    // 前 2 s 只有 8 个；6～8 s 这 2 s 内增加很多（加速）
    const early = electronsAt(2) - electronsAt(0)
    const mid = electronsAt(8) - electronsAt(6)
    expect(early).toBe(8)
    expect(mid).toBeGreaterThan(500)
    expect(electronsAt(8)).toBeLessThan(N_TARGET)
  })

  it('可指定时长（Tab1 步骤②用 9.6 s）：终点仍到 3000，慢速起点不变', () => {
    expect(electronsAt(9.6, 9.6)).toBe(N_TARGET)
    expect(electronsAt(2, 9.6)).toBe(8)
    expect(electronsAt(9.5, 9.6)).toBeLessThan(N_TARGET)
    expect(emitProgress(9.6, 9.6)).toBe(1)
    expect(emitProgress(0, 9.6)).toBe(0)
  })
})