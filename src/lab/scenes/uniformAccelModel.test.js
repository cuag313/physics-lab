import { describe, it, expect } from 'vitest'
import {
  FREQ_HZ, T_RAW, T_COUNT, COUNT_STEP, HOOK_N, motionParams, tapeData, rawDots,
  pointVelocity, successiveDiffs, accelByDiff, vtPoints, makeRecord, findRecord,
  concludeUniform, clampHooks, fmtCm, fmtV, fmtA, pointName,
} from './uniformAccelModel'

describe('uniformAccelModel 研究匀变速直线运动', () => {
  it('打点周期与计数点周期：50 Hz → T0 = 0.02 s，每 5 点取 1 点 → T = 0.1 s', () => {
    expect(FREQ_HZ).toBe(50)
    expect(T_RAW).toBeCloseTo(0.02, 12)
    expect(COUNT_STEP).toBe(5)
    expect(T_COUNT).toBeCloseTo(0.1, 12)
  })

  it('运动参数：a = F / M = 0.5n m/s²（n = 1/2/3）', () => {
    expect(HOOK_N).toBeCloseTo(0.5, 12)
    expect(motionParams(1)).toMatchObject({ hooks: 1, v0: 0.2 })
    expect(motionParams(1).F).toBeCloseTo(0.5, 12)
    expect(motionParams(1).a).toBeCloseTo(0.5, 12)
    expect(motionParams(2).a).toBeCloseTo(1.0, 12)
    expect(motionParams(3).a).toBeCloseTo(1.5, 12)
  })

  it('纸带 6 段位移（2 只钩码：s1..s6 = 2.5/3.5/4.5/5.5/6.5/7.5 cm，总长 30 cm）', () => {
    const t = tapeData(2)
    const cm = t.s.map((x) => Number((x * 100).toFixed(6)))
    expect(cm).toEqual([2.5, 3.5, 4.5, 5.5, 6.5, 7.5])
    expect(t.total).toBeCloseTo(0.30, 10)
    expect(t.d[0]).toBe(0)
    expect(Number((t.d[6] * 100).toFixed(6))).toBe(30)
    expect(pointName(0)).toBe('O')
    expect(pointName(6)).toBe('F')
  })

  it('1 只与 3 只钩码的纸带总长分别为 21 cm、39 cm（均在纸带长度内）', () => {
    expect(Number((tapeData(1).total * 100).toFixed(6))).toBe(21)
    expect(Number((tapeData(3).total * 100).toFixed(6))).toBe(39)
    // 首段与末段
    expect(Number((tapeData(1).s[0] * 100).toFixed(6))).toBe(2.25)
    expect(Number((tapeData(3).s[5] * 100).toFixed(6))).toBe(10.25)
  })

  it('相邻位移差恒定 Δs = aT²（2 只钩码：1.0 cm）', () => {
    const diffs = successiveDiffs(2)
    diffs.forEach((d) => expect(d).toBeCloseTo(0.01, 10))
    successiveDiffs(3).forEach((d) => expect(d).toBeCloseTo(0.015, 10))
  })

  it('逐差法：a = [(s4+s5+s6) − (s1+s2+s3)] / (3T)² 回到模型值', () => {
    expect(accelByDiff(1)).toBeCloseTo(0.5, 10)
    expect(accelByDiff(2)).toBeCloseTo(1.0, 10)
    expect(accelByDiff(3)).toBeCloseTo(1.5, 10)
  })

  it('瞬时速度（对称平均法）：2 只钩码 v_A..v_E = 0.30/0.40/0.50/0.60/0.70 m/s（v_D = 0.60 来自 s4+s5）', () => {
    const vs = [1, 2, 3, 4, 5].map((k) => Number(pointVelocity({ hooks: 2, k }).toFixed(6)))
    expect(vs).toEqual([0.3, 0.4, 0.5, 0.6, 0.7])
    expect(pointName(4)).toBe('D')
    expect(pointVelocity({ hooks: 2, k: 4 })).toBeCloseTo(0.6, 10)
    expect(pointVelocity({ hooks: 2, k: 0 })).toBeNull()
    expect(pointVelocity({ hooks: 2, k: 6 })).toBeNull()
  })

  it('v-t 点满足 v = v0 + a·t（t = 0、0.1…0.5 s），斜率 = a', () => {
    const pts = vtPoints(2)
    expect(pts.length).toBe(6)
    pts.forEach((p) => expect(p.v).toBeCloseTo(0.2 + 1.0 * p.t, 10))
    const slope = (pts[5].v - pts[1].v) / (pts[5].t - pts[1].t)
    expect(slope).toBeCloseTo(1.0, 10)
    expect(pts[0].measured).toBe(false)
    expect(pts[1].measured).toBe(true)
  })

  it('原始打点（50 Hz）每 5 个点有 1 个计数点，且位置与解析式一致', () => {
    const dots = rawDots(2, 0.3)
    expect(dots.length).toBe(16)
    expect(dots.filter((d) => d.counting).length).toBe(4)
    dots.forEach((d) => expect(d.x).toBeCloseTo(0.2 * d.t + 0.5 * d.t * d.t, 10))
  })

  it('记录与结论闸门：去重键为钩码数；需 ≥2 组且钩码数不同才 done', () => {
    expect(clampHooks(0)).toBe(1)
    expect(clampHooks(9)).toBe(3)
    expect(clampHooks('2')).toBe(2)
    const r1 = makeRecord(1)
    expect(r1.key).toBe('1')
    expect(r1.a).toBeCloseTo(0.5, 10)
    expect(r1.vD).toBeCloseTo(0.4, 10)
    expect(r1.text).toContain('1 只钩码')
    expect(r1.text).toContain('v_D = 0.40 m/s')
    expect(r1.text).toContain('0.50 m/s²')
    expect(findRecord([r1], { hooks: 1 })).toBe(r1)
    expect(findRecord([r1], { hooks: 2 })).toBeNull()

    const empty = concludeUniform([])
    expect(empty.done).toBe(false)
    expect(empty.hint).toContain('还没有记录')

    const same = concludeUniform([r1, r1])
    expect(same.done).toBe(false)
    expect(same.hint).toContain('钩码数相同')

    const r2 = makeRecord(2)
    const ok = concludeUniform([r1, r2])
    expect(ok.done).toBe(true)
    expect(ok.lines.length).toBe(4)
    expect(ok.lines[1]).toContain('1.00 m/s²')
    expect(ok.lines[3]).toContain('0.50 m/s²')
    expect(ok.lines[3]).toContain('1.00 m/s²')
  })

  it('格式化：cm / m/s / m/s²', () => {
    expect(fmtCm(0.025)).toBe('2.50 cm')
    expect(fmtCm(0.075)).toBe('7.50 cm')
    expect(fmtV(0.6)).toBe('0.60 m/s')
    expect(fmtA(1)).toBe('1.00 m/s²')
  })
})