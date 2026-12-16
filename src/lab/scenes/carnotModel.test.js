import { describe, expect, it } from 'vitest'
import {
  CARNOT, STAGES, stateAt, cycleConsts, cycleSummary, buildRows,
  uOfV, pvCurve, uOfT, pOf, kToC, fmtV, fmtSign,
} from './carnotModel'

describe('卡诺循环物理口径', () => {
  it('三个高温热源的循环常数：Q₁ = 20/25/30 J，Q₂ = 15 J，W净 = 5/10/15 J，η = 25%/40%/50%', () => {
    const expectQ1 = { 400: 20, 500: 25, 600: 30 }
    const expectW = { 400: 5, 500: 10, 600: 15 }
    const expectEta = { 400: 0.25, 500: 0.4, 600: 0.5 }
    for (const T1 of CARNOT.T1_LIST) {
      const c = cycleConsts(T1)
      expect(c.T2).toBe(300)
      expect(c.Q1).toBeCloseTo(expectQ1[T1], 9)
      expect(c.Q2).toBeCloseTo(15, 9)
      expect(c.Wnet).toBeCloseTo(expectW[T1], 9)
      expect(c.eta).toBeCloseTo(expectEta[T1], 9)
      expect(c.etaCarnot).toBeCloseTo(expectEta[T1], 12)
      expect(c.eta).toBeCloseTo(c.etaCarnot, 9)
    }
  })

  it('四个角点状态：T/V/p 满足 pV = nRT，体积顺序 V₁ < V₂ < V₄ < V₃', () => {
    const c = cycleConsts(400)
    expect(c.V1).toBeCloseTo(200, 6)
    expect(c.V2).toBeCloseTo(256.8, 1)
    expect(c.V4).toBeCloseTo(307.9, 1)
    expect(c.V3).toBeCloseTo(395.4, 1)
    expect(c.states.map(s => s.T)).toEqual([400, 400, 300, 300])
    expect(c.states.map(s => s.p)).toEqual([
      pOf(400, c.V1), pOf(400, c.V2), pOf(300, c.V3), pOf(300, c.V4),
    ])
    expect(c.states[0].p).toBeCloseTo(400, 6)
    expect(c.states[1].p).toBeCloseTo(311.5, 1)
    expect(c.states[2].p).toBeCloseTo(151.75, 1)
    expect(c.states[3].p).toBeCloseTo(194.9, 1)
    for (const T1 of CARNOT.T1_LIST) {
      const cc = cycleConsts(T1)
      expect(cc.V1).toBeLessThan(cc.V2)
      expect(cc.V2).toBeLessThan(cc.V4)
      expect(cc.V4).toBeLessThan(cc.V3)
      for (const s of cc.states) expect(s.p * (s.V / 1000)).toBeCloseTo(CARNOT.nR * s.T, 9)
    }
  })

  it('循环闭合：每个过程的终点 = 下一个过程的起点，④ 终点回到 ① 起点', () => {
    for (const T1 of CARNOT.T1_LIST) {
      for (let s = 0; s < 4; s++) {
        const end = stateAt(T1, s, 1)
        const next = stateAt(T1, (s + 1) % 4, 0)
        expect(end.T).toBeCloseTo(next.T, 9)
        expect(end.V).toBeCloseTo(next.V, 9)
        expect(end.p).toBeCloseTo(next.p, 9)
      }
      const a = stateAt(T1, 0, 0)
      const c = cycleConsts(T1)
      expect(a.V).toBeCloseTo(c.V1, 9)
      expect(a.p).toBeCloseTo(c.states[0].p, 9)
    }
  })

  it('逐行 ΔU = Q + W，且等温 ΔU = 0、绝热 Q = 0', () => {
    for (const T1 of CARNOT.T1_LIST) {
      const rows = buildRows(T1)
      rows.forEach((stageRows, s) => {
        expect(stageRows).toHaveLength(6)
        stageRows.forEach(r => {
          expect(r.ok, `T1=${T1} s=${s} k=${r.k}`).toBe(true)
          expect(r.sum).toBe(r.dU)
          if (s === 0 || s === 2) {
            expect(r.dU).toBe(0)
            expect(r.Q + r.W).toBe(0)
          } else {
            expect(r.Q).toBe(0)
            expect(r.W).toBe(r.dU)
          }
        })
      })
      /* 连续进度上同样严格成立 */
      for (let s = 0; s < 4; s++) {
        for (const u of [0.13, 0.37, 0.62, 0.88]) {
          const st = stateAt(T1, s, u)
          expect(st.ok).toBe(true)
          expect(st.Q + st.W).toBeCloseTo(st.dU, 9)
        }
      }
    }
  })

  it('停靠位都是整数好读数（t / Q / W / ΔU）', () => {
    const r400 = buildRows(400)
    expect(r400[0].map(r => r.Q)).toEqual([0, 4, 8, 12, 16, 20])
    expect(r400[0].map(r => r.W)).toEqual([0, -4, -8, -12, -16, -20])
    expect(r400[0].map(r => r.t)).toEqual([127, 127, 127, 127, 127, 127])
    expect(r400[1].map(r => r.t)).toEqual([127, 107, 87, 67, 47, 27])
    expect(r400[1].map(r => r.dU)).toEqual([0, -6, -12, -18, -24, -30])
    expect(r400[2].map(r => r.Q)).toEqual([0, -3, -6, -9, -12, -15])
    expect(r400[2].map(r => r.W)).toEqual([0, 3, 6, 9, 12, 15])
    expect(r400[2].map(r => r.t)).toEqual([27, 27, 27, 27, 27, 27])
    expect(r400[3].map(r => r.t)).toEqual([27, 47, 67, 87, 107, 127])
    expect(r400[3].map(r => r.dU)).toEqual([0, 6, 12, 18, 24, 30])
    expect(r400[3].map(r => r.V)).toEqual([307.9, 279.5, 255.2, 234.2, 216, 200])

    const r500 = buildRows(500)
    expect(r500[0].map(r => r.Q)).toEqual([0, 5, 10, 15, 20, 25])
    expect(r500[1].map(r => r.dU)).toEqual([0, -12, -24, -36, -48, -60])
    expect(r500[3].map(r => r.dU)).toEqual([0, 12, 24, 36, 48, 60])

    const r600 = buildRows(600)
    expect(r600[0].map(r => r.Q)).toEqual([0, 6, 12, 18, 24, 30])
    expect(r600[1].map(r => r.dU)).toEqual([0, -18, -36, -54, -72, -90])
    expect(r600[3].map(r => r.dU)).toEqual([0, 18, 36, 54, 72, 90])
    expect(r600[2].map(r => r.Q)).toEqual([0, -3, -6, -9, -12, -15])
  })

  it('过程特征：等温 pV = nRT；绝热 T·V^(γ−1) = 常数、p 变化更陡', () => {
    for (const T1 of CARNOT.T1_LIST) {
      for (const u of [0.2, 0.5, 0.8]) {
        const s0 = stateAt(T1, 0, u)
        expect(s0.p * (s0.V / 1000)).toBeCloseTo(CARNOT.nR * T1, 9)
        const s2 = stateAt(T1, 2, u)
        expect(s2.p * (s2.V / 1000)).toBeCloseTo(CARNOT.nR * 300, 9)
        const a1 = stateAt(T1, 1, 0.25)
        const a2 = stateAt(T1, 1, 0.75)
        expect(a1.T * Math.pow(a1.V, CARNOT.gamma - 1)).toBeCloseTo(a2.T * Math.pow(a2.V, CARNOT.gamma - 1), 6)
        const a3 = stateAt(T1, 3, 0.25)
        const a4 = stateAt(T1, 3, 0.75)
        expect(a3.T * Math.pow(a3.V, CARNOT.gamma - 1)).toBeCloseTo(a4.T * Math.pow(a4.V, CARNOT.gamma - 1), 6)
      }
    }
  })

  it('uOfV 是 stateAt 的反函数（拖活塞回读进度）', () => {
    for (const T1 of CARNOT.T1_LIST) {
      for (let s = 0; s < 4; s++) {
        for (const u of [0, 0.2, 0.4, 0.6, 0.8, 1]) {
          const V = stateAt(T1, s, u).V
          expect(uOfV(T1, s, V), `T1=${T1} s=${s} u=${u}`).toBeCloseTo(u, 9)
        }
      }
    }
  })

  it('循环汇总：ΔU总 = 0，W总（外界）= −W净，Q总 = W净，η实测 = η卡诺', () => {
    const expectW = { 400: 5, 500: 10, 600: 15 }
    for (const T1 of CARNOT.T1_LIST) {
      const sum = cycleSummary(T1)
      expect(sum.ok).toBe(true)
      expect(sum.Q1).toBe({ 400: 20, 500: 25, 600: 30 }[T1])
      expect(sum.Q2).toBe(15)
      expect(sum.Wnet).toBe(expectW[T1])
      expect(sum.WOn).toBe(-expectW[T1])
      expect(sum.Qtot).toBe(expectW[T1])
      expect(sum.dUtot).toBe(0)
      expect(sum.etaM).toBeCloseTo(sum.etaCarnot, 9)
      expect(sum.stages.map(s => s.Q)).toEqual([sum.Q1, 0, -15, 0])
      expect(sum.stages.map(s => s.W)).toEqual([-sum.Q1, -0.3 * (T1 - 300), 15, 0.3 * (T1 - 300)])
      expect(sum.stages.every(s => s.ok)).toBe(true)
    }
  })

  it('内能与量程：U = 0.30T，全部读数落在传感器 / 刻度量程内', () => {
    expect(uOfT(300)).toBeCloseTo(90, 9)
    expect(uOfT(400)).toBeCloseTo(120, 9)
    expect(uOfT(600)).toBeCloseTo(180, 9)
    expect(kToC(400)).toBe(127)
    expect(kToC(300)).toBe(27)
    let pMax = 0
    let vMax = 0
    let tMin = Infinity
    let tMax = -Infinity
    for (const T1 of CARNOT.T1_LIST) {
      for (let s = 0; s < 4; s++) {
        for (let k = 0; k < 30; k++) {
          const st = stateAt(T1, s, k / 29)
          pMax = Math.max(pMax, st.p)
          vMax = Math.max(vMax, st.V)
          tMin = Math.min(tMin, st.t)
          tMax = Math.max(tMax, st.t)
        }
      }
    }
    expect(tMin).toBeCloseTo(27, 6)
    expect(tMax).toBeCloseTo(327, 6)
    expect(tMin).toBeGreaterThan(CARNOT.tSensorMin)
    expect(tMax).toBeLessThan(CARNOT.tSensorMax)
    expect(pMax).toBeCloseTo(600, 4)
    expect(pMax).toBeLessThanOrEqual(CARNOT.pSensorMax)
    expect(vMax).toBeCloseTo(726.4, 1)
    expect(vMax).toBeLessThan(CARNOT.Vmax)
  })

  it('pvCurve 端点与状态一致、STAGES 四过程齐全、显示格式', () => {
    expect(STAGES.map(s => s.name)).toEqual(['等温膨胀', '绝热膨胀', '等温压缩', '绝热压缩'])
    for (const T1 of CARNOT.T1_LIST) {
      for (let s = 0; s < 4; s++) {
        const pts = pvCurve(T1, s, 0, 1, 12)
        expect(pts).toHaveLength(13)
        expect(pts[0].V).toBeCloseTo(stateAt(T1, s, 0).V, 9)
        expect(pts[12].V).toBeCloseTo(stateAt(T1, s, 1).V, 9)
        expect(pts[12].p).toBeCloseTo(stateAt(T1, s, 1).p, 9)
        expect(pts.every(x => Number.isFinite(x.V) && Number.isFinite(x.p) && x.p > 0)).toBe(true)
      }
    }
    expect(fmtV(200)).toBe('200')
    expect(fmtV(256.8)).toBe('256.8')
    expect(fmtSign(20)).toBe('+20')
    expect(fmtSign(-15)).toBe('−15')
    expect(fmtSign(0)).toBe('0')
    expect(fmtSign(-0)).toBe('0')
  })
})