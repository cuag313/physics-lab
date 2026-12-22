import { describe, it, expect } from 'vitest'
import {
  G, TUBE_H, TUBE_LEN, TUBE_DIAM, TUBE_SLOW, TUBE_HOLD, AIR_FEATHER_A, TUBE_MODES, TUBE_MODE_IDS,
  tubeFall, stateAtTube, fmtDelta,
  INCLINE_L, INCLINE_ANGLES, TAB1_ANGLES, MARK_DT, BALL_D,
  inclineAccel, inclineRun, stateAtIncline, markS, intervalDisp, inclinePoints,
  FREE_T, freeFallAt, G_CITIES,
  tubeRecordKey, makeTubeRecord, inclineRecordKey, makeInclineRecord,
  addGalileoRecord, galileoStats, concludeGalileo,
} from './galileoModel.js'

describe('牛顿管（J2153：Ø48 × 950 mm，h = 0.90 m）', () => {
  it('实物尺寸常量：管长 0.95 m、外径 0.048 m、有效高度 0.90 m', () => {
    expect(TUBE_LEN).toBeCloseTo(0.95, 12)
    expect(TUBE_DIAM).toBeCloseTo(0.048, 12)
    expect(TUBE_H).toBeCloseTo(0.90, 12)
    expect(TUBE_LEN - TUBE_H).toBeCloseTo(0.05, 12) // 两端帽各占 25 mm
    expect(TUBE_SLOW).toBe(0.4)
    expect(TUBE_HOLD).toBe(0.5)
  })

  it('抽成真空：金属片与羽毛同时落地，t = √(2h/g) = 0.4286 s，Δt = 0', () => {
    const f = tubeFall('vacuum')
    expect(f.vacuum).toBe(true)
    expect(f.aMetal).toBeCloseTo(G, 12)
    expect(f.aFeather).toBeCloseTo(G, 12)
    expect(f.tMetal).toBeCloseTo(Math.sqrt(1.8 / 9.8), 12)
    expect(f.tMetal).toBeCloseTo(0.42857, 4)
    expect(f.tFeather).toBeCloseTo(f.tMetal, 12)
    expect(f.dt).toBeCloseTo(0, 12)
    expect(fmtDelta(f.dt)).toBe('0.000')
    expect(f.pKpa).toBeLessThan(1)
  })

  it('有空气：金属片仍 0.4286 s 到底，羽毛（示意 a = 2.2 m/s²）0.9045 s 到底，Δt = 0.476 s', () => {
    const f = tubeFall('air')
    expect(f.vacuum).toBe(false)
    expect(f.aFeather).toBe(AIR_FEATHER_A)
    expect(f.tMetal).toBeCloseTo(0.42857, 4)
    expect(f.tFeather).toBeCloseTo(Math.sqrt(1.8 / 2.2), 12)
    expect(f.tFeather).toBeCloseTo(0.90453, 4)
    expect(f.dt).toBeCloseTo(0.476, 3)
    expect(fmtDelta(f.dt)).toBe('0.476')
    expect(f.pKpa).toBeGreaterThan(100)
    expect(f.tFeather).toBeGreaterThan(f.tMetal)
  })

  it('stateAtTube：真空两物体全程同位移；有空气时 t = 0.3 s 处羽毛明显落后', () => {
    const vac = tubeFall('vacuum')
    for (const tD of [0, 0.2, 0.5, 0.9, 1.2]) {
      const s = stateAtTube(vac, tD)
      expect(s.sM).toBeCloseTo(s.sF, 12)
      expect(s.vM).toBeCloseTo(s.vF, 12)
    }
    const air = tubeFall('air')
    const mid = stateAtTube(air, 0.3 / TUBE_SLOW)   // 真实 t = 0.3 s
    expect(mid.t).toBeCloseTo(0.3, 9)
    expect(mid.sM).toBeCloseTo(0.5 * G * 0.09, 9)
    expect(mid.sF).toBeCloseTo(0.5 * AIR_FEATHER_A * 0.09, 9)
    expect(mid.sM).toBeGreaterThan(mid.sF)
    expect(mid.landedM).toBe(false)
    expect(mid.landedF).toBe(false)
  })

  it('落到底后位移钉在 h，不越过管底；有空气时金属片先落地、羽毛后落地', () => {
    const air = tubeFall('air')
    const atMetal = stateAtTube(air, air.tMetal / TUBE_SLOW)
    expect(atMetal.landedM).toBe(true)
    expect(atMetal.sM).toBeCloseTo(TUBE_H, 12)
    expect(atMetal.landedF).toBe(false)
    expect(atMetal.done).toBe(false)
    const atEnd = stateAtTube(air, air.tFeather / TUBE_SLOW + 0.5)
    expect(atEnd.sF).toBeCloseTo(TUBE_H, 12)
    expect(atEnd.vF).toBeCloseTo(AIR_FEATHER_A * air.tFeather, 9)
    expect(atEnd.done).toBe(true)
    // 真空：同时落地
    const vac = tubeFall('vacuum')
    const vEnd = stateAtTube(vac, vac.tMetal / TUBE_SLOW)
    expect(vEnd.landedM && vEnd.landedF).toBe(true)
    expect(vEnd.vM).toBeCloseTo(Math.sqrt(2 * G * TUBE_H), 9)
  })

  it('慢镜口径：真空画面时长 = 吸住预备 0.5 s + 0.4286 / 0.4 = 1.571 s；有空气 2.761 s', () => {
    const vac = tubeFall('vacuum')
    const air = tubeFall('air')
    expect(vac.clipDur).toBeCloseTo(TUBE_HOLD + 0.42857 / 0.4, 3)
    expect(vac.clipDur).toBeCloseTo(1.571, 3)
    expect(air.clipDur).toBeCloseTo(TUBE_HOLD + 0.90453 / 0.4, 3)
    expect(vac.hold).toBe(TUBE_HOLD)
    expect(air.clipDur).toBeGreaterThan(vac.clipDur)
  })

  it('两档气压读数都在压力表可读范围（0–101 kPa）', () => {
    expect(TUBE_MODE_IDS).toEqual(['air', 'vacuum'])
    expect(TUBE_MODES.map((m) => m.id)).toEqual(TUBE_MODE_IDS)
    expect(tubeFall('air').pKpa).toBe(101.3)
    expect(tubeFall('vacuum').pKpa).toBeCloseTo(0.1, 9)
  })

  it('记忆点：ρ 无关——两个物体的 a 与质量无关（真空 aMetal = aFeather = g）', () => {
    // 模型里没有质量参数：tubeFall 只收 mode
    expect(tubeFall.length).toBe(1)
    const f = tubeFall('vacuum')
    expect(f.aMetal).toBe(f.aFeather)
  })
})

describe('伽利略斜面（L = 1.20 m，Δt = 0.10 s）', () => {
  it('a = g sinθ：10° / 20° / 30° / 45° 手算核对', () => {
    expect(inclineAccel(10)).toBeCloseTo(9.8 * 0.173648, 5)
    expect(inclineAccel(20)).toBeCloseTo(9.8 * 0.342020, 5)
    expect(inclineAccel(30)).toBeCloseTo(4.9, 9)
    expect(inclineAccel(45)).toBeCloseTo(9.8 * Math.SQRT1_2, 9)
    expect(INCLINE_ANGLES).toEqual([10, 20, 30, 45])
    expect(TAB1_ANGLES).toEqual([10, 20, 30])
  })

  it('20°：a = 3.352 m/s²、λ = s/t² = 1.676 m/s²、t总 = 0.846 s、末速度 2.836 m/s', () => {
    const r = inclineRun(20)
    expect(r.a).toBeCloseTo(3.3518, 4)
    expect(r.lambda).toBeCloseTo(1.6759, 4)
    expect(r.tTotal).toBeCloseTo(Math.sqrt(2.4 / r.a), 12)
    expect(r.tTotal).toBeCloseTo(0.8462, 4)
    expect(r.vEnd).toBeCloseTo(Math.sqrt(2 * r.a * INCLINE_L), 9)
    expect(r.vEnd).toBeCloseTo(2.8362, 4)
    expect(r.L).toBe(INCLINE_L)
  })

  it('四档倾角的总时间与 λ（读数卡口径）', () => {
    const exp = { 10: [1.1874, 0.8509], 20: [0.8462, 1.676], 30: [0.6999, 2.45], 45: [0.5886, 3.4648] }
    for (const th of INCLINE_ANGLES) {
      const r = inclineRun(th)
      expect(r.tTotal).toBeCloseTo(exp[th][0], 3)
      expect(r.lambda).toBeCloseTo(exp[th][1], 3)
      expect(r.lambda * 2).toBeCloseTo(r.a, 12)
      expect(r.lambda).toBeCloseTo(0.5 * G * Math.sin(th * Math.PI / 180), 12)
    }
  })

  it('v² = 2aL：滑到同一底端时 v 与倾角无关？不——vEnd = √(2gL sinθ) 随 θ 增大', () => {
    const v10 = inclineRun(10).vEnd
    const v20 = inclineRun(20).vEnd
    const v30 = inclineRun(30).vEnd
    expect(v10).toBeLessThan(v20)
    expect(v20).toBeLessThan(v30)
    for (const th of INCLINE_ANGLES) {
      const r = inclineRun(th)
      expect(r.vEnd * r.vEnd).toBeCloseTo(2 * r.a * r.L, 9)
    }
  })

  it('等时标记：s_k = ½a(kΔt)²，累计位移比 1 : 4 : 9 : 16，相邻间隔比 1 : 3 : 5 : 7', () => {
    const r = inclineRun(20)
    const s1 = markS(r, 1)
    expect(s1).toBeCloseTo(0.5 * r.a * MARK_DT * MARK_DT, 12)
    expect(s1).toBeCloseTo(0.01676, 5)
    for (let k = 1; k <= 6; k++) {
      expect(markS(r, k) / s1).toBeCloseTo(k * k, 9)
    }
    for (let k = 1; k <= 6; k++) {
      expect(intervalDisp(r, k) / s1).toBeCloseTo(2 * k - 1, 9)
    }
    // 20° 时前 4 段相邻位移（cm）：1.68 / 5.03 / 8.38 / 11.73
    expect(intervalDisp(r, 1) * 100).toBeCloseTo(1.676, 2)
    expect(intervalDisp(r, 2) * 100).toBeCloseTo(5.028, 2)
    expect(intervalDisp(r, 3) * 100).toBeCloseTo(8.380, 2)
    expect(intervalDisp(r, 4) * 100).toBeCloseTo(11.732, 2)
    // 同倾角、不同位置释放：s/t² 恒等于 λ
    for (let k = 1; k <= r.n; k++) {
      const t = k * MARK_DT
      expect(markS(r, k) / (t * t)).toBeCloseTo(r.lambda, 12)
    }
  })

  it('每档倾角都有 ≥ 4 个等时标记；20° 有 8 个（0.1–0.8 s），30° 有 6 个（0.7 s 在板内）', () => {
    for (const th of INCLINE_ANGLES) {
      const r = inclineRun(th)
      expect(r.n).toBeGreaterThanOrEqual(4)
      expect(r.marks.length).toBe(r.n + 1)
      expect(r.marks[0]).toMatchObject({ k: 0, t: 0, s: 0 })
      expect(r.marks[r.marks.length - 1].s).toBeLessThan(r.L)
      for (const m of r.marks) expect(m.v).toBeCloseTo(r.a * m.t, 12)
    }
    expect(inclineRun(20).n).toBe(8)
    expect(inclineRun(30).n).toBe(6)
    expect(inclineRun(10).n).toBe(11)
    expect(inclineRun(45).n).toBe(5)
  })

  it('stateAtIncline：t 越界钳制，s 钉在 L，done 只在到谷时为真', () => {
    const r = inclineRun(20)
    const half = stateAtIncline(r, r.tTotal / 2)
    expect(half.s).toBeCloseTo(0.5 * r.a * (r.tTotal / 2) ** 2, 12)
    expect(half.s).toBeCloseTo(INCLINE_L / 4, 12)   // s ∝ t²：一半时间走 1/4 路程
    expect(half.v).toBeCloseTo(r.a * r.tTotal / 2, 12)
    expect(half.done).toBe(false)
    const end = stateAtIncline(r, r.tTotal + 3)
    expect(end.t).toBe(r.tTotal)
    expect(end.s).toBe(INCLINE_L)
    expect(end.v).toBeCloseTo(r.vEnd, 12)
    expect(end.done).toBe(true)
    expect(stateAtIncline(r, -1).s).toBe(0)
  })

  it('步骤③三点共线过原点：λ / sinθ = g/2 = 4.9（三倾角比值相同）', () => {
    const pts = inclinePoints()
    expect(pts.length).toBe(3)
    for (const p of pts) {
      expect(p.lambda / p.sin).toBeCloseTo(G / 2, 9)
      expect(p.a / p.sin).toBeCloseTo(G, 9)
    }
    expect(pts[0]).toMatchObject({ theta: 10 })
    expect(pts[0].lambda).toBeCloseTo(0.8509, 3)
    expect(pts[1].lambda).toBeCloseTo(1.676, 3)
    expect(pts[2].lambda).toBeCloseTo(2.45, 3)
  })

  it('青铜球 Ø40 mm 常量（5.2 px 半径 @ 260 px/m）', () => {
    expect(BALL_D).toBeCloseTo(0.04, 12)
  })
})

describe('步骤④ 外推到 90°：自由落体', () => {
  it('t = 0.2 / 0.4 / 0.6 s：s = 0.196 / 0.784 / 1.764 m，v = 1.96 / 3.92 / 5.88 m/s，s/t² = 4.9', () => {
    expect(FREE_T).toEqual([0.2, 0.4, 0.6])
    const s = FREE_T.map((t) => freeFallAt(t).s)
    const v = FREE_T.map((t) => freeFallAt(t).v)
    expect(s[0]).toBeCloseTo(0.196, 9)
    expect(s[1]).toBeCloseTo(0.784, 9)
    expect(s[2]).toBeCloseTo(1.764, 9)
    expect(v[0]).toBeCloseTo(1.96, 9)
    expect(v[1]).toBeCloseTo(3.92, 9)
    expect(v[2]).toBeCloseTo(5.88, 9)
    // 累计位移比 1 : 4 : 9
    expect(s[1] / s[0]).toBeCloseTo(4, 9)
    expect(s[2] / s[0]).toBeCloseTo(9, 9)
    // v–t 图斜率 = g
    expect(v[2] / 0.6).toBeCloseTo(G, 9)
    expect(freeFallAt(1).s).toBeCloseTo(4.9, 12)
  })

  it('g 随地点略变：赤道 9.780、北京 9.801（均与计算取 9.8 相差 < 0.25%）', () => {
    expect(G_CITIES.find((c) => c.id === 'equator').g).toBe(9.780)
    expect(G_CITIES.find((c) => c.id === 'beijing').g).toBe(9.801)
    for (const c of G_CITIES) expect(Math.abs(c.g - G) / G).toBeLessThan(0.0025)
  })
})

describe('记录表 / 闸门 / 结论', () => {
  const airRec = makeTubeRecord(tubeFall('air'))
  const vacRec = makeTubeRecord(tubeFall('vacuum'))
  const inc = (th) => makeInclineRecord(inclineRun(th))

  it('记录 key 口径：tube|air、tube|vacuum、incline|θ', () => {
    expect(tubeRecordKey('air')).toBe('tube|air')
    expect(tubeRecordKey('vacuum')).toBe('tube|vacuum')
    expect(airRec.key).toBe('tube|air')
    expect(vacRec.key).toBe('tube|vacuum')
    expect(airRec.label).toBe('牛顿管·有空气')
    expect(vacRec.label).toBe('牛顿管·真空')
    expect(inc(20).key).toBe('incline|20')
    expect(inc(20).label).toBe('斜面 θ = 20°')
    expect(airRec.dt).toBeCloseTo(0.476, 3)
    expect(vacRec.dt).toBeCloseTo(0, 9)
    expect(inc(30).lambda).toBeCloseTo(2.45, 6)
  })

  it('addGalileoRecord：同 key 拒绝并给原因，新 key 追加且不改原数组', () => {
    const r0 = []
    const a = addGalileoRecord(r0, airRec)
    expect(a.ok).toBe(true)
    expect(r0.length).toBe(0)
    expect(a.records.length).toBe(1)
    const b = addGalileoRecord(a.records, makeTubeRecord(tubeFall('air')))
    expect(b.ok).toBe(false)
    expect(b.reason).toMatch(/已经记录过/)
    expect(b.records.length).toBe(1)
    expect(addGalileoRecord(a.records, null).ok).toBe(false)
  })

  it('闸门：只记 1 组不达标；牛顿管两组齐全但斜面 < 3 个倾角仍不达标；同倾角重复记录不计新倾角', () => {
    let recs = []
    recs = addGalileoRecord(recs, airRec).records
    expect(galileoStats(recs).done).toBe(false)
    expect(galileoStats(recs).tubeDone).toBe(false)
    recs = addGalileoRecord(recs, vacRec).records
    let st = galileoStats(recs)
    expect(st.tubeDone).toBe(true)
    expect(st.done).toBe(false)
    recs = addGalileoRecord(recs, inc(10)).records
    recs = addGalileoRecord(recs, inc(20)).records
    st = galileoStats(recs)
    expect(st.inclineCount).toBe(2)
    expect(st.inclineDone).toBe(false)
    expect(concludeGalileo(recs).msg).toMatch(/还不能下结论/)
    expect(concludeGalileo(recs).msg).toMatch(/3 个不同倾角/)
    const dup = addGalileoRecord(recs, inc(20))
    expect(dup.ok).toBe(false)
    expect(dup.records.length).toBe(4)
    recs = addGalileoRecord(recs, inc(30)).records
    st = galileoStats(recs)
    expect(st.angles).toEqual([10, 20, 30])
    expect(st.inclineDone).toBe(true)
    expect(st.done).toBe(true)
  })

  it('达标结论：含 Δt、s/t² 各倾角数值、s ∝ t²、a = g sinθ、a = g = 9.8 m/s²', () => {
    let recs = []
    for (const r of [airRec, vacRec, inc(10), inc(20), inc(30)]) recs = addGalileoRecord(recs, r).records
    const c = concludeGalileo(recs)
    expect(c.done).toBe(true)
    expect(c.missing).toEqual([])
    expect(c.msg).toMatch(/0\.476/)
    expect(c.msg).toMatch(/0\.000/)
    expect(c.msg).toMatch(/10° 时 s\/t² = 0\.851/)
    expect(c.msg).toMatch(/20° 时 s\/t² = 1\.676/)
    expect(c.msg).toMatch(/30° 时 s\/t² = 2\.450/)
    expect(c.msg).toMatch(/s ∝ t²/)
    expect(c.msg).toMatch(/a = g sinθ/)
    expect(c.msg).toMatch(/9\.8 m\/s²/)
    expect(c.total).toBe(5)
  })

  it('只差牛顿管真空时，缺项提示只点名缺的那组', () => {
    let recs = []
    for (const r of [airRec, inc(10), inc(20), inc(30)]) recs = addGalileoRecord(recs, r).records
    const c = concludeGalileo(recs)
    expect(c.done).toBe(false)
    expect(c.missing).toEqual(['牛顿管·抽成真空 1 组'])
  })
})