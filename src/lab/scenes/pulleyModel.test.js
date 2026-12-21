import { describe, it, expect } from 'vitest'
import {
  G_ACC, HOOK_N, HOOK_MIN, HOOK_MAX, GM_LIST, N_LIST, ROPE_K, SCALE_MAX_N, LIFT_H_CM,
  clampInt, clampN, clampGm, clampH, hooksN, idealForceN, readingF, pulleyState,
  trialKey, makeRecord, findRecord, concludePulley, fmtN, fmtCm, fmtJ, fmtPct,
} from './pulleyModel.js'

describe('pulleyModel 常量与钳制', () => {
  it('基本常量符合初中口径（g = 10 N/kg，钩码 50 g）', () => {
    expect(G_ACC).toBe(10)
    expect(HOOK_N).toBe(0.5)
    expect(ROPE_K).toBe(0.2)
    expect(GM_LIST).toEqual([0.5, 1.0, 1.5])
    expect(N_LIST).toEqual([2, 3])
    expect(SCALE_MAX_N).toBe(5)
    expect(LIFT_H_CM).toBe(5)
    expect(hooksN(2)).toBe(1.0)
    expect(hooksN(6)).toBe(3.0)
    expect(hooksN(0)).toBe(HOOK_MIN * HOOK_N)
    expect(hooksN(99)).toBe(HOOK_MAX * HOOK_N)
  })
  it('clampInt / clampN / clampGm / clampH', () => {
    expect(clampInt(3.4, 1, 6)).toBe(3)
    expect(clampInt('x', 1, 6)).toBe(1)
    expect(clampInt(-5, 1, 6)).toBe(1)
    expect(clampN(2)).toBe(2)
    expect(clampN(4)).toBe(3)
    expect(clampN('3')).toBe(3)
    expect(clampGm(0.6)).toBe(0.5)
    expect(clampGm(1.2)).toBe(1.0)
    expect(clampGm(1.5)).toBe(1.5)
    expect(clampGm(9)).toBe(1.5)
    expect(clampGm(0)).toBe(0.5)
    expect(clampH(0)).toBe(LIFT_H_CM)
    expect(clampH(50)).toBe(30)
    expect(clampH(10)).toBe(10)
  })
})

describe('pulleyModel 单次测量口径', () => {
  it('默认组：n=3、2 个钩码、G动=0.5 N、h=5 cm', () => {
    const s = pulleyState({ n: 3, gh: 2, gm: 0.5, hCm: 5 })
    expect(s.G).toBe(1.0)
    expect(s.Fideal).toBe(0.5)
    expect(s.F).toBe(0.6)
    expect(s.hM).toBe(0.05)
    expect(s.sCm).toBe(15)
    expect(s.sM).toBe(0.15)
    expect(s.WUseful).toBe(0.05)
    expect(s.WTotal).toBe(0.09)
    expect(s.WExtra).toBe(0.04)
    expect(s.eta).toBeCloseTo(5 / 9, 9)
    expect(s.etaG).toBeCloseTo(s.eta, 9)
    expect(fmtPct(s.eta)).toBe('55.6%')
    expect(s.inRange).toBe(true)
  })
  it('n = 2 与 n = 3：s = nh 不同、F 不同，但同一 G / G动 的 η 相同', () => {
    const a = pulleyState({ n: 3, gh: 2, gm: 0.5, hCm: 5 })
    const b = pulleyState({ n: 2, gh: 2, gm: 0.5, hCm: 5 })
    expect(a.sCm).toBe(15)
    expect(b.sCm).toBe(10)
    expect(a.F).toBe(0.6)
    expect(b.F).toBe(0.9)
    expect(a.WTotal).toBeCloseTo(0.09, 9)
    expect(b.WTotal).toBeCloseTo(0.09, 9)
    expect(b.eta).toBeCloseTo(a.eta, 9)
    // 理想拉力：n=2 为 0.75 N，n=3 为 0.5 N（不是 G/n = 0.5/0.75，而是含 G动）
    expect(idealForceN(1.0, 0.5, 2)).toBeCloseTo(0.75, 9)
    expect(idealForceN(1.0, 0.5, 3)).toBeCloseTo(0.5, 9)
    expect(readingF(1.0, 0.5, 2)).toBe(0.9)
    expect(readingF(1.0, 0.5, 3)).toBe(0.6)
  })
  it('全部参数组合：F 落在 0.1 N 格上、F > F理、F ≤ 5 N、η 严格小于 100%', () => {
    for (const n of N_LIST) {
      for (let gh = HOOK_MIN; gh <= HOOK_MAX; gh += 1) {
        for (const gm of GM_LIST) {
          const s = pulleyState({ n, gh, gm })
          expect(Math.abs(s.F * 10 - Math.round(s.F * 10))).toBeLessThan(1e-9)
          expect(s.F).toBeGreaterThan(s.Fideal)
          expect(s.F).toBeLessThanOrEqual(SCALE_MAX_N)
          expect(s.inRange).toBe(true)
          expect(s.eta).toBeGreaterThan(0)
          expect(s.eta).toBeLessThan(1)
          expect(s.WTotal).toBeGreaterThan(s.WUseful)
          expect(s.WTotal).toBeCloseTo(s.WUseful + s.WExtra, 9)
          expect(s.sCm).toBe(s.n * s.hCm)
          expect(s.eta).toBeCloseTo(s.G / (s.n * s.F), 9)
        }
      }
    }
  })
  it('η = G / [(G + G动)(1 + 20%)]：与动滑轮重、绕法、提升高度无关的口径一致', () => {
    for (const n of N_LIST) {
      for (const gh of [1, 2, 4, 6]) {
        for (const gm of GM_LIST) {
          const s = pulleyState({ n, gh, gm, hCm: 10 })
          expect(s.eta).toBeCloseTo(s.G / ((s.G + gm) * (1 + ROPE_K)), 9)
        }
      }
    }
  })
  it('同一滑轮组：物重越大，η 越高（55.6% → 66.7% → 71.4%）', () => {
    const rows = [2, 4, 6].map((gh) => pulleyState({ n: 3, gh, gm: 0.5 }))
    expect(rows.map((r) => r.G)).toEqual([1.0, 2.0, 3.0])
    expect(rows.map((r) => r.F)).toEqual([0.6, 1.0, 1.4])
    expect(rows.map((r) => fmtPct(r.eta))).toEqual(['55.6%', '66.7%', '71.4%'])
    for (let i = 1; i < rows.length; i += 1) expect(rows[i].eta).toBeGreaterThan(rows[i - 1].eta)
  })
  it('物重相同：动滑轮越重，η 越低（66.7% → 55.6% → 47.6%）', () => {
    const rows = [0.5, 1.0, 1.5].map((gm) => pulleyState({ n: 3, gh: 4, gm }))
    expect(rows.map((r) => r.F)).toEqual([1.0, 1.2, 1.4])
    expect(rows.map((r) => fmtPct(r.eta))).toEqual(['66.7%', '55.6%', '47.6%'])
    for (let i = 1; i < rows.length; i += 1) expect(rows[i].eta).toBeLessThan(rows[i - 1].eta)
  })
  it('提升高度 h 加倍：W有、W总 加倍，η 不变（h 与 s 同时翻倍）', () => {
    const a = pulleyState({ n: 3, gh: 2, gm: 0.5, hCm: 5 })
    const b = pulleyState({ n: 3, gh: 2, gm: 0.5, hCm: 10 })
    expect(b.WUseful).toBeCloseTo(2 * a.WUseful, 9)
    expect(b.WTotal).toBeCloseTo(2 * a.WTotal, 9)
    expect(b.sCm).toBe(30)
    expect(b.eta).toBeCloseTo(a.eta, 9)
    expect(fmtJ(b.WUseful)).toBe('0.10 J')
    expect(fmtJ(b.WTotal)).toBe('0.18 J')
  })
  it('默认参数与非法输入回退', () => {
    const d = pulleyState()
    expect([d.n, d.gh, d.gm, d.hCm]).toEqual([3, 2, 0.5, 5])
    const w = pulleyState({ n: 99, gh: 0, gm: 7, hCm: -3 })
    expect([w.n, w.gh, w.gm, w.hCm]).toEqual([3, 1, 1.5, 5])
  })
})

describe('pulleyModel 记录表与结论闸门', () => {
  it('trialKey 归一化；makeRecord 文本；findRecord 只认有效记录', () => {
    expect(trialKey({ n: '2', gh: 9, gm: 0.6 })).toBe('2|6|0.5')
    const r = makeRecord({ n: 3, gh: 2, gm: 0.5 })
    expect(r.ok).toBe(true)
    expect(r.text).toBe('3 段 · 2 个钩码 G 1.0 N · G动 0.5 N → F 0.6 N')
    expect(findRecord([r], r.key)).toBe(r)
    expect(findRecord([r], '3|4|0.5')).toBe(null)
    expect(findRecord([], r.key)).toBe(null)
    expect(findRecord([{ ...r, ok: false }], r.key)).toBe(null)
  })
  const R = (n, gh, gm) => makeRecord({ n, gh, gm })
  it('空记录 / 不足 3 组 → 未完成，提示还差几组', () => {
    const c0 = concludePulley([])
    expect(c0.done).toBe(false)
    expect(c0.hint).toContain('还差 3 组')
    const c2 = concludePulley([R(3, 2, 0.5), R(3, 4, 0.5)])
    expect(c2.done).toBe(false)
    expect(c2.valid).toBe(2)
    expect(c2.hint).toContain('还差 1 组')
    expect(c2.lines).toEqual([])
  })
  it('3 组只改了物重 → 提示还差动滑轮重的对比', () => {
    const c = concludePulley([R(3, 2, 0.5), R(3, 4, 0.5), R(3, 6, 0.5)])
    expect(c.hasG).toBe(true)
    expect(c.hasGm).toBe(false)
    expect(c.done).toBe(false)
    expect(c.hint).toContain('动滑轮')
  })
  it('3 组只改了动滑轮重 → 提示还差物重的对比', () => {
    const c = concludePulley([R(3, 4, 0.5), R(3, 4, 1.0), R(3, 4, 1.5)])
    expect(c.hasG).toBe(false)
    expect(c.hasGm).toBe(true)
    expect(c.done).toBe(false)
    expect(c.hint).toContain('物重')
  })
  it('换绕法不算比较物重 / 动滑轮重（n 必须相同才构成控制变量组）', () => {
    const c = concludePulley([R(3, 2, 0.5), R(2, 4, 0.5), R(3, 4, 1.0)])
    expect(c.hasG).toBe(false)
    expect(c.hasGm).toBe(false)
    expect(c.done).toBe(false)
  })
  it('3 组同时含物重对比与动滑轮重对比 → 完成，3 条结论', () => {
    const c = concludePulley([R(3, 2, 0.5), R(3, 4, 0.5), R(3, 4, 1.0)])
    expect(c.done).toBe(true)
    expect(c.valid).toBe(3)
    expect(c.hint).toBe('')
    expect(c.okText).toContain('3 组数据')
    expect(c.lines.length).toBe(3)
    expect(c.lines[0]).toContain('物重越大')
    expect(c.lines[1]).toContain('动滑轮越重')
    expect(c.lines[2]).toContain('100%')
  })
  it('无效记录（超量程 / ok:false）不计入有效组数', () => {
    const bad = { ...R(3, 2, 0.5), key: 'x', ok: false }
    const c = concludePulley([bad, R(3, 2, 0.5), R(3, 4, 0.5), R(3, 4, 1.0)])
    expect(c.total).toBe(4)
    expect(c.valid).toBe(3)
    expect(c.done).toBe(true)
  })
})

describe('pulleyModel 格式化', () => {
  it('fmtN / fmtCm / fmtJ / fmtPct', () => {
    expect(fmtN(0.6)).toBe('0.6 N')
    expect(fmtN(2, 2)).toBe('2.00 N')
    expect(fmtCm(15)).toBe('15.0 cm')
    expect(fmtJ(0.05)).toBe('0.05 J')
    expect(fmtJ(0.025)).toBe('0.025 J')
    expect(fmtJ(0.1)).toBe('0.10 J')
    expect(fmtJ(0.075)).toBe('0.075 J')
    expect(fmtJ(0.21)).toBe('0.21 J')
    expect(fmtPct(5 / 9)).toBe('55.6%')
    expect(fmtPct(0)).toBe('0.0%')
  })
})