import { describe, it, expect } from 'vitest'
import {
  BALL_MASS, BALL_KEYS, OMEGA_HANDLE, R_SHORT, R_LONG_LEVELS, TOWER_GEARS, GEAR_IDS,
  CELL_UNIT_N, MAX_CELLS, T_SPINUP, T_HOLD, T_DEMO,
  centripetal, linearSpeed, centripetalAccel, cellsOf, fmtCells, gearInfo,
  simulateDemo, stateAtDemo, simulateCut, stateAtCut, CUT_V, CUT_F, CUT_A, CUT_T_CUT, CUT_T_TOTAL,
  demoRecordKey, makeDemoRecord, addDemoRecord, circularStats, concludeCircular, cellsRatio,
} from './circularMotionModel.js'

const near = (a, b, eps = 1e-9) => expect(Math.abs(a - b)).toBeLessThan(eps)

describe('基础公式 F = mω²r、v = ωr、a = ω²r', () => {
  it('默认口径手算：m = 0.05 kg、r = 0.06 m、ω = 6 rad/s → F = 0.108 N、v = 0.36 m/s、a = 2.16 m/s²', () => {
    expect(centripetal({ m: 0.05, r: 0.06, omega: 6 })).toBeCloseTo(0.108, 9)
    expect(linearSpeed(0.06, 6)).toBeCloseTo(0.36, 9)
    expect(centripetalAccel(0.06, 6)).toBeCloseTo(2.16, 9)
    // F = mv²/r 与 mω²r 一致
    near((0.05 * 0.36 * 0.36) / 0.06, 0.108)
  })

  it('标定：1 格 = 0.027 N，默认 0.108 N = 4 格（整格）', () => {
    expect(CELL_UNIT_N).toBe(0.027)
    near(cellsOf(0.108), 4)
    expect(fmtCells(4)).toBe('4')
    expect(fmtCells(0.5)).toBe('0.5')
    expect(fmtCells(1.5)).toBe('1.5')
  })

  it('三档皮带：左塔轮（手柄）恒 6 rad/s，ω_B = 12 / 6 / 3 rad/s', () => {
    expect(OMEGA_HANDLE).toBe(6)
    expect(GEAR_IDS).toEqual(['left2', 'same', 'right2'])
    expect(gearInfo('left2').omegaB).toBe(12)
    expect(gearInfo('same').omegaB).toBe(6)
    expect(gearInfo('right2').omegaB).toBe(3)
    for (const g of TOWER_GEARS) expect(gearInfo(g.id).omegaA).toBe(OMEGA_HANDLE)
    expect(R_SHORT).toBe(0.06)
    expect(R_LONG_LEVELS).toEqual([0.06, 0.12, 0.18])
  })

  it('全组合读数都在标尺量程 0–16 格内：A ≤ 12 格、B ≤ 16 格', () => {
    let maxA = 0
    let maxB = 0
    for (const gear of GEAR_IDS) {
      for (const mAKey of BALL_KEYS) {
        for (const mBKey of BALL_KEYS) {
          for (const rA of R_LONG_LEVELS) {
            const r = simulateDemo({ gear, mAKey, mBKey, rA })
            expect(r.cellsA).toBeGreaterThan(0)
            expect(r.cellsB).toBeGreaterThan(0)
            expect(r.cellsA).toBeLessThanOrEqual(MAX_CELLS + 1e-9)
            expect(r.cellsB).toBeLessThanOrEqual(MAX_CELLS + 1e-9)
            maxA = Math.max(maxA, r.cellsA)
            maxB = Math.max(maxB, r.cellsB)
          }
        }
      }
    }
    near(maxA, 12)
    near(maxB, 16)
  })
})

describe('ω 组（只改角速度）：同质量、同半径 r = 0.06 m', () => {
  it('三档皮带：B 球格数 16 / 4 / 1（1 : 4 : 16），左球恒 4 格', () => {
    const slow = simulateDemo({ gear: 'right2' }) // ω_B = 3
    const mid = simulateDemo({ gear: 'same' }) // ω_B = 6
    const fast = simulateDemo({ gear: 'left2' }) // ω_B = 12
    near(slow.cellsB, 1)
    near(mid.cellsB, 4)
    near(fast.cellsB, 16)
    near(slow.cellsA, 4)
    near(mid.cellsA, 4)
    near(fast.cellsA, 4)
    // F ∝ ω²
    near(fast.FB / mid.FB, 4)
    near(slow.FB / mid.FB, 0.25)
    near(fast.FB, 0.432)
    near(slow.FB, 0.027)
    expect(cellsRatio(fast.cellsA, fast.cellsB)).toBe('1 : 4')
    expect(cellsRatio(mid.cellsA, mid.cellsB)).toBe('1 : 1')
  })
})

describe('r 组（只改半径）：同径 1:1、同质量', () => {
  it('长槽三孔 0.06 / 0.12 / 0.18 m → A 球 4 / 8 / 12 格（1 : 2 : 3），B 球恒 4 格', () => {
    const cs = R_LONG_LEVELS.map((rA) => simulateDemo({ gear: 'same', rA }))
    near(cs[0].cellsA, 4)
    near(cs[1].cellsA, 8)
    near(cs[2].cellsA, 12)
    for (const c of cs) near(c.cellsB, 4)
    // F ∝ r
    near(cs[2].FA / cs[0].FA, 3)
    near(linearSpeed(0.18, 6), 1.08)
  })
})

describe('m 组（只改质量）：同径 1:1、r = 0.06 m', () => {
  it('钢–钢 4:4、钢–铝 4:2、铝–钢 2:4 → F ∝ m（2 : 1）', () => {
    const ss = simulateDemo({ gear: 'same', mAKey: 'steel', mBKey: 'steel' })
    const sa = simulateDemo({ gear: 'same', mAKey: 'steel', mBKey: 'alu' })
    const as = simulateDemo({ gear: 'same', mAKey: 'alu', mBKey: 'steel' })
    near(ss.cellsA, 4); near(ss.cellsB, 4)
    near(sa.cellsA, 4); near(sa.cellsB, 2)
    near(as.cellsA, 2); near(as.cellsB, 4)
    expect(BALL_MASS.steel / BALL_MASS.alu).toBe(2)
    expect(cellsRatio(sa.cellsA, sa.cellsB)).toBe('2 : 1')
    expect(cellsRatio(as.cellsA, as.cellsB)).toBe('1 : 2')
  })

  it('半个格的情况（铝球 + 3 rad/s）：B 球 0.5 格，显示为 0.5', () => {
    const r = simulateDemo({ gear: 'right2', mAKey: 'steel', mBKey: 'alu' })
    near(r.cellsB, 0.5)
    expect(fmtCells(r.cellsB)).toBe('0.5')
  })
})

describe('stateAtDemo — 起转平滑、角度连续、读数与稳态一致', () => {
  const run = simulateDemo({ gear: 'same', rA: 0.12 })

  it('t = 0 静止；t ≥ T_SPINUP 后 ω、F 为稳态值；t = tFinish 时读数为整格', () => {
    const s0 = stateAtDemo(run, 0)
    near(s0.omegaA, 0); near(s0.FA, 0); near(s0.FB, 0); expect(s0.phase).toBe('spinup')
    const sMid = stateAtDemo(run, T_SPINUP)
    near(sMid.omegaA, run.omegaA); near(sMid.omegaB, run.omegaB)
    near(sMid.FA, run.FA); near(sMid.FB, run.FB)
    near(sMid.cellsA, 8); near(sMid.cellsB, 4)
    expect(sMid.phase).toBe('steady')
    const sEnd = stateAtDemo(run, T_DEMO)
    expect(sEnd.phase).toBe('done')
    near(sEnd.cellsA, 8); near(sEnd.cellsB, 4)
    // 时长常量
    expect(T_SPINUP + T_HOLD).toBe(T_DEMO)
  })

  it('升速过程中 0 < ω < 满速、F 随 ω² 单调上升；角度连续', () => {
    let prevW = -1
    let prevF = -1
    let prevA = -1
    for (let t = 0; t <= T_SPINUP + 0.2; t += 0.05) {
      const s = stateAtDemo(run, t)
      expect(s.omegaA).toBeGreaterThanOrEqual(prevW - 1e-12)
      expect(s.FA).toBeGreaterThanOrEqual(prevF - 1e-12)
      expect(s.angA).toBeGreaterThanOrEqual(prevA - 1e-12)
      prevW = s.omegaA; prevF = s.FA; prevA = s.angA
      if (t < T_SPINUP - 1e-9) {
        expect(s.omegaA).toBeLessThan(run.omegaA)
        near(s.FA, run.mA * s.omegaA * s.omegaA * run.rA)
      }
    }
    // 转角连续：t = T_SPINUP ± 1e-6 两侧接近
    const a = stateAtDemo(run, T_SPINUP - 1e-6).angA
    const b = stateAtDemo(run, T_SPINUP + 1e-6).angA
    near(a, b, 1e-4)
    near(stateAtDemo(run, T_SPINUP).angA, run.omegaA * T_SPINUP / 2)
  })

  it('越界夹紧：t < 0 与 t > tFinish 不抛错', () => {
    const s1 = stateAtDemo(run, -5)
    near(s1.omegaA, 0)
    const s2 = stateAtDemo(run, 99)
    near(s2.cellsA, 8)
  })
})

describe('第 ① 步：剪断细绳沿切线飞出', () => {
  it('手算：r = 0.12 m、ω = 6 rad/s、m = 0.05 kg → v = 0.72 m/s、F = 0.216 N、a = 4.32 m/s²', () => {
    const run = simulateCut()
    near(run.v, 0.72); near(run.F, 0.216); near(run.a, 4.32)
    expect(CUT_V).toBeCloseTo(0.72, 9)
    expect(CUT_F).toBeCloseTo(0.216, 9)
    expect(CUT_A).toBeCloseTo(4.32, 9)
  })

  it('剪断前：在圆上（r 恒定）、向心力指向圆心、v ⊥ F', () => {
    const run = simulateCut()
    for (const t of [0, 0.35, 0.8, 1.2, CUT_T_CUT - 1e-6]) {
      const s = stateAtCut(run, t)
      expect(s.phase).toBe('spin')
      near(Math.hypot(s.x, s.y), 0.12)
      near(s.v, 0.72)
      // 位置矢量 · 速度矢量 = 0（速度沿切线）
      near(s.x * s.vx + s.y * s.vy, 0, 1e-9)
      // 向心力大小 F = m v² / r
      near(s.F, 0.05 * 0.72 * 0.72 / 0.12)
    }
  })

  it('剪断瞬间在最右端 (0.12, 0)，速度竖直向上；剪后沿切线匀速直线（x 不变、F = 0）', () => {
    const run = simulateCut()
    const at = stateAtCut(run, CUT_T_CUT)
    near(at.x, 0.12); near(at.y, 0, 1e-9); near(at.vx, 0, 1e-6); near(at.vy, 0.72)
    expect(at.phase).toBe('fly')
    expect(at.F).toBe(0)
    for (const tau of [0.1, 0.4, 0.75]) {
      const s = stateAtCut(run, CUT_T_CUT + tau)
      near(s.x, 0.12) // 切线竖直 → x 不变
      near(s.y, 0.72 * tau)
      near(Math.hypot(s.vx, s.vy), 0.72) // 速率不变
      expect(s.F).toBe(0)
      near(s.flyDist, 0.72 * tau)
    }
    expect(stateAtCut(run, CUT_T_TOTAL).phase).toBe('done')
    near(stateAtCut(run, CUT_T_TOTAL).y, 0.72 * 0.9)
  })
})

describe('记录 / 统计 / 结论闸门', () => {
  it('同参数 key 相同、重复记录被拒；不同条件可记录', () => {
    const a = simulateDemo({ gear: 'same', mAKey: 'steel', mBKey: 'steel', rA: 0.06 })
    const b = simulateDemo({ gear: 'same', mAKey: 'steel', mBKey: 'steel', rA: 0.06 })
    expect(demoRecordKey(a)).toBe(demoRecordKey(b))
    expect(makeDemoRecord(a)).toMatchObject({ gear: 'same', mAKey: 'steel', mBKey: 'steel', rA: 0.06 })
    const r1 = addDemoRecord([], a)
    expect(r1.ok).toBe(true)
    expect(r1.records).toHaveLength(1)
    const r2 = addDemoRecord(r1.records, b)
    expect(r2.ok).toBe(false)
    expect(r2.records).toHaveLength(1)
    const c = simulateDemo({ gear: 'left2', mAKey: 'steel', mBKey: 'steel', rA: 0.06 })
    const r3 = addDemoRecord(r1.records, c)
    expect(r3.ok).toBe(true)
    expect(r3.records).toHaveLength(2)
  })

  it('记录对象存全渲染字段（cellsA/cellsB/gear/… 一个不少）', () => {
    const rec = makeDemoRecord(simulateDemo({ gear: 'right2', mAKey: 'alu', mBKey: 'steel', rA: 0.12 }))
    for (const k of ['key', 'gear', 'gearShort', 'gearLabel', 'mAKey', 'mBKey', 'mA', 'mB', 'rA', 'rB',
      'omegaA', 'omegaB', 'vA', 'vB', 'FA', 'FB', 'cellsA', 'cellsB']) {
      expect(rec[k]).not.toBeUndefined()
    }
    near(rec.cellsA, 4) // 0.025 × 36 × 0.12 = 0.108 N = 4 格
  })

  it('闸门：只测 ω 组 3 档不够；补齐 r 组 3 孔仍不够；再补 m 组 2 次才达标', () => {
    const runs = []
    const push = (opt) => { const res = addDemoRecord(runs, simulateDemo(opt)); expect(res.ok).toBe(true); runs.push(res.rec) }
    // ω 组三档（钢–钢、rA = 0.06）
    for (const gear of ['left2', 'same', 'right2']) push({ gear, mAKey: 'steel', mBKey: 'steel', rA: 0.06 })
    let st = circularStats(runs)
    expect(st.gearCount).toBe(3)
    expect(st.radiusCount).toBe(1) // 仅 rA = 0.06
    expect(st.massCount).toBe(0)
    expect(st.done).toBe(false)
    let c = concludeCircular(runs)
    expect(c.done).toBe(false)
    expect(c.msg).toContain('还不能下结论')
    expect(c.msg).toContain('r 组 1/3 孔')
    expect(c.msg).toContain('m 组 0/2 组')

    // r 组：同径 1:1 同质量，rA = 0.12 / 0.18（0.06 已记过）
    push({ gear: 'same', mAKey: 'steel', mBKey: 'steel', rA: 0.12 })
    push({ gear: 'same', mAKey: 'steel', mBKey: 'steel', rA: 0.18 })
    st = circularStats(runs)
    expect(st.radiusCount).toBe(3)
    expect(st.massCount).toBe(0)
    expect(st.done).toBe(false)

    // m 组：(钢,铝) 与 (铝,钢)，同径 1:1、rA = 0.06
    push({ gear: 'same', mAKey: 'steel', mBKey: 'alu', rA: 0.06 })
    expect(concludeCircular(runs).done).toBe(false)
    expect(concludeCircular(runs).msg).toContain('m 组 1/2 组')
    push({ gear: 'same', mAKey: 'alu', mBKey: 'steel', rA: 0.06 })
    c = concludeCircular(runs)
    expect(c.done).toBe(true)
    expect(c.msg.startsWith('达标：')).toBe(true)
    expect(c.msg).toContain('F = mω²r = mv²/r')
    expect(c.total).toBe(7)
  })

  it('不成组的记录不计入（例：不同质量下换档位不算 ω 组；不同质量下换孔不算 r 组）', () => {
    const recs = []
    const add = (opt) => recs.push(makeDemoRecord(simulateDemo(opt)))
    add({ gear: 'left2', mAKey: 'steel', mBKey: 'alu', rA: 0.06 }) // 质量不同 → 不算 ω 组
    add({ gear: 'same', mAKey: 'steel', mBKey: 'alu', rA: 0.12 }) // 质量不同 → 不算 r 组
    const st = circularStats(recs)
    expect(st.gearCount).toBe(0)
    expect(st.radiusCount).toBe(0)
    expect(st.total).toBe(2)
  })

  it('cellsRatio 化简比（含半格）', () => {
    expect(cellsRatio(4, 4)).toBe('1 : 1')
    expect(cellsRatio(4, 16)).toBe('1 : 4')
    expect(cellsRatio(4, 2)).toBe('2 : 1')
    expect(cellsRatio(4, 8)).toBe('1 : 2')
    expect(cellsRatio(0.5, 4)).toBe('1 : 8')
    expect(cellsRatio(0, 4)).toBe('—')
  })
})