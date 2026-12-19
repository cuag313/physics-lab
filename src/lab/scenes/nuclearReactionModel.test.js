import { describe, it, expect } from 'vitest'
import {
  U_MEV,
  MEV_TO_J,
  KG_PER_U,
  FISSION,
  FUSION,
  FISSION_ANALYSIS,
  FUSION_ANALYSIS,
  FISSION_E_MEV,
  BE_DATA,
  BE_PEAK,
  beOf,
  kEff,
  regimeOf,
  expectedFissions,
  simulateChain,
  mulberry32,
  CRITICAL_MASS_KG,
  MASS_OPTIONS,
  MAX_GEN,
  SOURCE_S,
  NEUTRONS_PER_FISSION,
  ROD_ABSORPTION,
  massFactor,
} from './nuclearReactionModel'

describe('核反应方程守恒与质量亏损', () => {
  it('裂变方程：质量数守恒 235+1 = 141+92+3 = 236', () => {
    expect(FISSION_ANALYSIS.aLeft).toBe(236)
    expect(FISSION_ANALYSIS.aRight).toBe(236)
    expect(FISSION_ANALYSIS.aOk).toBe(true)
  })
  it('裂变方程：电荷数守恒 92 = 56+36 = 92', () => {
    expect(FISSION_ANALYSIS.zLeft).toBe(92)
    expect(FISSION_ANALYSIS.zRight).toBe(92)
    expect(FISSION_ANALYSIS.zOk).toBe(true)
  })
  it('裂变质量亏损 Δm ≈ 0.18603 u（>0，反应放能）', () => {
    expect(FISSION_ANALYSIS.dmU).toBeGreaterThan(0.185)
    expect(FISSION_ANALYSIS.dmU).toBeLessThan(0.187)
    expect(FISSION_ANALYSIS.mReact).toBeCloseTo(236.052595, 5)
    expect(FISSION_ANALYSIS.mProd).toBeCloseTo(235.866565, 5)
  })
  it('裂变释放能量 ΔE = Δm·c² ≈ 173.3 MeV（本裂变道）', () => {
    expect(FISSION_ANALYSIS.eMeV).toBeCloseTo(0.18603 * U_MEV, 3)
    expect(FISSION_ANALYSIS.eMeV).toBeGreaterThan(173)
    expect(FISSION_ANALYSIS.eMeV).toBeLessThan(174)
    expect(FISSION_E_MEV).toBe(FISSION_ANALYSIS.eMeV)
  })
  it('聚变方程：质量数与电荷数守恒 2+3 = 4+1；1+1 = 2', () => {
    expect(FUSION_ANALYSIS.aLeft).toBe(5)
    expect(FUSION_ANALYSIS.aRight).toBe(5)
    expect(FUSION_ANALYSIS.aOk).toBe(true)
    expect(FUSION_ANALYSIS.zLeft).toBe(2)
    expect(FUSION_ANALYSIS.zRight).toBe(2)
    expect(FUSION_ANALYSIS.zOk).toBe(true)
  })
  it('聚变质量亏损 Δm ≈ 0.01888 u，释放 ΔE ≈ 17.59 MeV', () => {
    expect(FUSION_ANALYSIS.dmU).toBeGreaterThan(0.0185)
    expect(FUSION_ANALYSIS.dmU).toBeLessThan(0.0192)
    expect(FUSION_ANALYSIS.eMeV).toBeGreaterThan(17.4)
    expect(FUSION_ANALYSIS.eMeV).toBeLessThan(17.8)
  })
  it('能量换算：1 MeV = 1.602×10⁻¹³ J，eJ = eMeV × MEV_TO_J', () => {
    expect(MEV_TO_J).toBeCloseTo(1.602176634e-13, 22)
    expect(FISSION_ANALYSIS.eJ).toBeCloseTo(FISSION_ANALYSIS.eMeV * MEV_TO_J, 25)
    expect(FISION_J()).toBeLessThan(1e-10) // 单次裂变能量极微小（~2.8×10⁻¹¹ J）
    function FISION_J() {
      return FISSION_ANALYSIS.eJ
    }
  })
  it('1 u 质量对应约 931.5 MeV/c²（换算自洽）', () => {
    // 1 u × c² = KG_PER_U × (3e8)² J → MeV
    const e = (KG_PER_U * 299792458 * 299792458) / MEV_TO_J
    expect(e).toBeCloseTo(931.494, 2)
    expect(U_MEV).toBeCloseTo(931.494, 3)
  })
})

describe('每千克燃料释放能量对比', () => {
  it('1 kg ²³⁵U 完全裂变（本道 173.3 MeV/次）约 7.1×10¹³ J', () => {
    expect(FISSION_ANALYSIS.ePerKgJ / 1e13).toBeCloseTo(7.08, 1)
    expect(FISSION_ANALYSIS.reactionsPerKg).toBeCloseTo(1 / (236.052595 * KG_PER_U), 0)
  })
  it('1 kg 氘氚混合燃料完全聚变约 3.37×10¹⁴ J，比裂变高约 4.8 倍', () => {
    expect(FUSION_ANALYSIS.ePerKgJ / 1e14).toBeCloseTo(3.37, 1)
    expect(FUSION_ANALYSIS.ePerKgJ / FISSION_ANALYSIS.ePerKgJ).toBeGreaterThan(4.2)
    expect(FUSION_ANALYSIS.ePerKgJ / FISSION_ANALYSIS.ePerKgJ).toBeLessThan(5.2)
  })
  it('裂变的“标准煤当量”约 240 万千克煤 / kg 铀（远大于化学燃料）', () => {
    expect(FISSION_ANALYSIS.coalKgEq / 1e6).toBeGreaterThan(2)
    expect(FISSION_ANALYSIS.coalKgEq / 1e6).toBeLessThan(3)
  })
  it('聚变每核子释放能量大于裂变（17.59/5 ≈ 3.52 MeV > 173.3/236 ≈ 0.73 MeV）', () => {
    expect(FUSION_ANALYSIS.eMeV / 5).toBeGreaterThan(3.4)
    expect(FISSION_ANALYSIS.eMeV / 236).toBeLessThan(0.8)
  })
})

describe('比结合能数据', () => {
  it('比结合能峰值在铁-镍附近（⁶²Ni 8.795、⁵⁶Fe 8.79），全局无更高点', () => {
    expect(BE_PEAK.sym).toBe('⁶²Ni')
    expect(BE_PEAK.be).toBeCloseTo(8.795, 3)
    expect(beOf('⁵⁶Fe')).toBeCloseTo(8.79, 3)
    for (const d of BE_DATA) expect(d.be).toBeLessThanOrEqual(BE_PEAK.be)
  })
  it('轻核比结合能小：²H 1.11 < ⁴He 7.07 < ⁵⁶Fe 8.79', () => {
    expect(beOf('²H')).toBeCloseTo(1.112, 3)
    expect(beOf('⁴He')).toBeCloseTo(7.074, 3)
    expect(beOf('²H')).toBeLessThan(beOf('⁴He'))
    expect(beOf('⁴He')).toBeLessThan(beOf('⁵⁶Fe'))
  })
  it('⁴He 是轻核区的显著尖峰（比 ³H 与 ⁶Li 都高）', () => {
    expect(beOf('⁴He')).toBeGreaterThan(beOf('³H'))
    expect(beOf('⁴He')).toBeGreaterThan(beOf('⁶Li'))
  })
  it('裂变产物 ¹⁴¹Ba、⁹²Kr 的比结合能都大于 ²³⁵U → 裂变向更稳定方向进行', () => {
    expect(beOf('²³⁵U')).toBeCloseTo(7.591, 3)
    expect(beOf('¹⁴¹Ba')).toBeGreaterThan(beOf('²³⁵U') + 0.5)
    expect(beOf('⁹²Kr')).toBeGreaterThan(beOf('²³⁵U') + 0.7)
  })
  it('重核区比结合能随质量数增大而缓慢减小：²⁰⁸Pb > ²³⁵U > ²³⁸U', () => {
    expect(beOf('²⁰⁸Pb')).toBeGreaterThan(beOf('²³⁵U'))
    expect(beOf('²³⁵U')).toBeGreaterThan(beOf('²³⁸U'))
  })
  it('数据按质量数递增排列且无重复', () => {
    for (let i = 1; i < BE_DATA.length; i++) {
      expect(BE_DATA[i].a).toBeGreaterThan(BE_DATA[i - 1].a)
      expect(BE_DATA[i].be).toBeGreaterThan(0)
      expect(BE_DATA[i].be).toBeLessThan(9)
    }
  })
})

describe('有效增殖系数 k_eff 与控制棒', () => {
  it('裸球临界质量 52 kg：m = m_c、无控制棒时 k = 1（临界）', () => {
    expect(CRITICAL_MASS_KG).toBe(52)
    expect(kEff(52, 0)).toBeCloseTo(1, 12)
    expect(regimeOf(kEff(52, 0)).key).toBe('crit')
  })
  it('m = 26 kg（0.5 m_c）→ k = 0.5 次临界；m = 78 kg（1.5 m_c）→ k = 1.5 超临界', () => {
    expect(kEff(26, 0)).toBeCloseTo(0.5, 12)
    expect(kEff(78, 0)).toBeCloseTo(1.5, 12)
    expect(regimeOf(kEff(26, 0)).key).toBe('sub')
    expect(regimeOf(kEff(78, 0)).key).toBe('super')
    expect(MASS_OPTIONS).toEqual([26, 52, 78])
    expect(massFactor(26)).toBeCloseTo(0.5, 12)
    expect(massFactor(78)).toBeCloseTo(1.5, 12)
  })
  it('插入控制棒吸收中子 → k 线性减小；插到底吸收 90%', () => {
    expect(ROD_ABSORPTION).toBe(0.9)
    expect(kEff(52, 0.5)).toBeCloseTo(0.55, 12)
    expect(kEff(52, 1)).toBeCloseTo(0.1, 12)
    expect(kEff(78, 1)).toBeCloseTo(0.15, 12)
    expect(kEff(78, 0.4)).toBeCloseTo(1.5 * (1 - 0.9 * 0.4), 12) // = 0.96 次临界
    expect(regimeOf(kEff(78, 0.4)).key).toBe('sub')
    expect(kEff(78, 0.3)).toBeGreaterThan(1) // 1.5×0.73 = 1.095 仍超临界
  })
  it('k 随铀块质量增大而增大、随控制棒插入深度增大而减小（单调）', () => {
    let prev = -1
    for (const m of [10, 26, 40, 52, 65, 78, 100]) {
      const k = kEff(m, 0)
      expect(k).toBeGreaterThan(prev)
      prev = k
    }
    let prevR = 9
    for (const r of [0, 0.1, 0.25, 0.5, 0.75, 1]) {
      const k = kEff(78, r)
      expect(k).toBeLessThan(prevR)
      prevR = k
    }
  })
  it('控制棒参数与质量越界时被限制在合理范围', () => {
    expect(kEff(52, -1)).toBeCloseTo(1, 12)
    expect(kEff(52, 5)).toBeCloseTo(0.1, 12)
    expect(kEff(-10, 0)).toBe(0)
  })
  it('regimeOf 三档判定与文案', () => {
    expect(regimeOf(0.5)).toMatchObject({ key: 'sub', short: '次临界' })
    expect(regimeOf(1)).toMatchObject({ key: 'crit', short: '临界' })
    expect(regimeOf(1.5)).toMatchObject({ key: 'super', short: '超临界' })
    expect(regimeOf(0.9999).key).toBe('sub')
    expect(regimeOf(1.0001).key).toBe('super')
  })
})

describe('链式反应代数演化（理论期望）', () => {
  it('k = 0.5 次临界：E[F(g)] 收敛到稳态 2k/(1−k) = 2 次/代', () => {
    expect(expectedFissions(0.5, 0)).toBeCloseTo(1, 6) // E[F0] = S·p = 6×0.5/3 = 1
    expect(expectedFissions(0.5, 1)).toBeCloseTo(1.5, 6)
    expect(expectedFissions(0.5, 4)).toBeCloseTo(1.9375, 6)
    expect(expectedFissions(0.5, 12)).toBeCloseTo(1.99976, 4)
    expect(expectedFissions(0.5, 12)).toBeLessThan(2)
  })
  it('k = 1 临界：每代增加 S·k/3 = 2 次 → E[F(g)] = 2(g+1)（线性）', () => {
    for (const g of [0, 1, 5, 12]) expect(expectedFissions(1, g)).toBeCloseTo(2 * (g + 1), 9)
    expect(expectedFissions(1, 12) - expectedFissions(1, 11)).toBeCloseTo(2, 9)
  })
  it('k = 1.5 超临界：E[F(g)] 按 k^g 指数增长，第 12 代 > 1000 次', () => {
    const f0 = expectedFissions(1.5, 0)
    const f6 = expectedFissions(1.5, 6)
    const f12 = expectedFissions(1.5, 12)
    expect(f0).toBeCloseTo(3, 6)
    expect(f6 / f0).toBeGreaterThan(30)
    expect(f12 / f6).toBeGreaterThan(10) // 6 代 ≈ 1.5^6 = 11.4 倍
    expect(f12 / f6).toBeLessThan(13)
    expect(f12).toBeGreaterThan(1000)
    // 相邻两代之比趋近 k = 1.5
    expect(expectedFissions(1.5, 12) / expectedFissions(1.5, 11)).toBeCloseTo(1.5, 1)
  })
  it('通用递推 E[F(g+1)] = k·E[F(g)] + 2k 对任意 k 成立', () => {
    for (const k of [0.15, 0.5, 0.73, 1, 1.095, 1.5]) {
      for (const g of [0, 3, 8]) {
        expect(expectedFissions(k, g + 1)).toBeCloseTo(k * expectedFissions(k, g) + 2 * k, 6)
      }
    }
  })
})

describe('链式反应随机模拟 simulateChain', () => {
  const mk = (mass, rod, seed, extra = {}) => simulateChain({ massKg: mass, rod, seed, ...extra })
  it('同参数同种子结果完全可复现；不同种子结果不同', () => {
    const a = mk(78, 0, 7)
    const b = mk(78, 0, 7)
    const c = mk(78, 0, 8)
    expect(JSON.stringify(a)).toBe(JSON.stringify(b))
    expect(JSON.stringify(a.gens)).not.toBe(JSON.stringify(c.gens))
  })
  it('返回 0..MAX_GEN 共 13 代，代次连续，累计量逐代单调不减', () => {
    const r = mk(52, 0, 7)
    expect(MAX_GEN).toBe(12)
    expect(r.gens).toHaveLength(MAX_GEN + 1)
    r.gens.forEach((x, i) => {
      expect(x.g).toBe(i)
      expect(x.fissions).toBeGreaterThanOrEqual(0)
      expect(x.emitted).toBe(x.fissions * NEUTRONS_PER_FISSION)
      if (i > 0) {
        expect(x.cumFissions).toBeGreaterThanOrEqual(r.gens[i - 1].cumFissions)
        expect(x.cumEnergyMeV).toBeGreaterThanOrEqual(r.gens[i - 1].cumEnergyMeV)
      }
    })
    expect(r.totalFissions).toBe(r.gens.reduce((s, x) => s + x.fissions, 0))
    expect(r.totalEnergyMeV).toBeCloseTo(r.totalFissions * FISSION_E_MEV, 6)
    expect(r.totalEnergyJ).toBeCloseTo(r.totalEnergyMeV * MEV_TO_J, 20)
  })
  it('次临界（26 kg，k=0.5）：13 代总裂变数很少（< 60），且末代远小于超临界', () => {
    for (const seed of [1, 7, 42]) {
      const r = mk(26, 0, seed)
      expect(r.k).toBeCloseTo(0.5, 12)
      expect(r.regime.key).toBe('sub')
      expect(r.totalFissions).toBeLessThan(60)
      expect(r.totalFissions).toBeGreaterThan(5) // 中子源持续注入，仍有零星裂变
      expect(r.peak).toBeLessThanOrEqual(6)
    }
  })
  it('临界（52 kg，k=1）：链式反应自持 13 代不熄灭（每代都有裂变，总数 80~400）', () => {
    for (const seed of [1, 7, 42]) {
      const r = mk(52, 0, seed)
      expect(r.regime.key).toBe('crit')
      expect(r.totalFissions).toBeGreaterThan(80)
      expect(r.totalFissions).toBeLessThan(400)
      // 自持：没有“连续 3 代及以上为 0”的熄灭段
      let maxZeroRun = 0
      let run = 0
      for (const x of r.gens) {
        run = x.fissions === 0 ? run + 1 : 0
        maxZeroRun = Math.max(maxZeroRun, run)
      }
      expect(maxZeroRun).toBeLessThan(3)
    }
  })
  it('超临界（78 kg，k=1.5）：末代裂变数较第 0 代增长 50 倍以上，总数 > 1000', () => {
    const r = mk(78, 0, 7)
    expect(r.regime.key).toBe('super')
    expect(r.gens[12].fissions).toBeGreaterThan(r.gens[0].fissions * 50)
    expect(r.totalFissions).toBeGreaterThan(1000)
    expect(r.gens[12].cumEnergyMeV).toBeGreaterThan(2e5)
  })
  it('插入控制棒可使超临界铀块回到次临界（78 kg + 棒到底 → 约 10 次裂变以内）', () => {
    const r = mk(78, 1, 7)
    expect(r.k).toBeCloseTo(0.15, 12)
    expect(r.regime.key).toBe('sub')
    expect(r.totalFissions).toBeLessThan(15)
  })
  it('控制棒使 78 kg 的 0.4 深度恰好压到次临界（k=0.96），total 远小于无棒情形', () => {
    const off = mk(78, 0, 7)
    const half = mk(78, 0.4, 7)
    expect(half.regime.key).toBe('sub')
    expect(half.totalFissions).toBeLessThan(off.totalFissions / 10)
  })
  it('峰值字段 peak 等于各代裂变数最大值', () => {
    const r = mk(78, 0, 3)
    expect(r.peak).toBe(Math.max(...r.gens.map(x => x.fissions)))
  })
  it('mulberry32 确定性伪随机：同种子序列相同、输出在 [0,1) 内', () => {
    const a = mulberry32(123)
    const b = mulberry32(123)
    const c = mulberry32(124)
    const xs = Array.from({ length: 20 }, () => a())
    const ys = Array.from({ length: 20 }, () => b())
    const zs = Array.from({ length: 20 }, () => c())
    expect(xs).toEqual(ys)
    expect(xs).not.toEqual(zs)
    for (const v of xs) {
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(1)
    }
  })
  it('默认 source 为 6 个中子/代，单次裂变放出 3 个中子', () => {
    expect(SOURCE_S).toBe(6)
    expect(NEUTRONS_PER_FISSION).toBe(3)
  })
})