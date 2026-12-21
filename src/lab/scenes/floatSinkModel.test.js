import { describe, it, expect } from 'vitest'
import {
  G_ACC, OBJECTS, OBJECT_ORDER, LIQUIDS, LIQUID_ORDER, BRINE_MIN, BRINE_MAX, BRINE_STEP, BRINE_DEFAULT,
  clampBrine, liquidRho, liquidName, objectState, buoyAtFrac, trialKey, makeRecord, findRecord,
  concludeFloatSink, formatN, formatRho, formatPct,
} from './floatSinkModel'

describe('floatSinkModel 常数与器材', () => {
  it('g = 10 N/kg，六种物块、三种液体', () => {
    expect(G_ACC).toBe(10)
    expect(OBJECT_ORDER).toEqual(['wood', 'wax', 'ball', 'egg', 'iron', 'boat'])
    expect(LIQUID_ORDER).toEqual(['water', 'alcohol', 'brine'])
    expect(OBJECTS.wood.rho).toBe(600)
    expect(OBJECTS.egg.rho).toBe(1050)
    expect(OBJECTS.iron.rho).toBe(7900)
    expect(OBJECTS.boat.rho).toBe(500)
    expect(LIQUIDS.water.rho).toBe(1000)
    expect(LIQUIDS.alcohol.rho).toBe(800)
  })

  it('盐水密度夹紧到 1000–1200，步长 10；默认 1100', () => {
    expect(clampBrine(1050)).toBe(1050)
    expect(clampBrine(9999)).toBe(BRINE_MAX)
    expect(clampBrine(100)).toBe(BRINE_MIN)
    expect(clampBrine(1054)).toBe(1050)
    expect(clampBrine(undefined)).toBe(BRINE_DEFAULT)
    expect(BRINE_STEP).toBe(50)
    expect(liquidRho('brine', 1050)).toBe(1050)
    expect(liquidRho('water', 999)).toBe(1000)
    expect(liquidRho('alcohol')).toBe(800)
    expect(liquidRho('unknown')).toBe(null)
    expect(liquidName('brine', 1050)).toBe('盐水 1.05')
    expect(liquidName('water')).toBe('水')
  })
})

describe('floatSinkModel 典型状态（手算核对）', () => {
  it('木块 100 cm³ (ρ=600) 入水：漂浮，浸入 60%，F浮 = G = 0.60 N', () => {
    const s = objectState('wood', 1000)
    expect(s.phase).toBe('float')
    expect(s.G_N).toBeCloseTo(0.6, 10)
    expect(s.fBuoyN).toBeCloseTo(0.6, 10)
    expect(s.submergedFrac).toBeCloseTo(0.6, 10)
    expect(s.displacedCm3).toBeCloseTo(60, 10)
    expect(s.exposedCm3).toBeCloseTo(40, 10)
    expect(s.supportN).toBe(0)
    expect(s.phaseText).toBe('漂浮')
    expect(s.motionText).toBe('上浮 → 漂浮')
  })

  it('木块入酒精 (ρ=800)：仍漂浮，浸入 75%', () => {
    const s = objectState('wood', 800)
    expect(s.phase).toBe('float')
    expect(s.submergedFrac).toBeCloseTo(0.75, 10)
    expect(s.fBuoyN).toBeCloseTo(0.6, 10)
  })

  it('蜡块 80 cm³ (ρ=900) 入水：漂浮 90%，F浮 = G = 0.72 N', () => {
    const s = objectState('wax', 1000)
    expect(s.G_N).toBeCloseTo(0.72, 10)
    expect(s.phase).toBe('float')
    expect(s.submergedFrac).toBeCloseTo(0.9, 10)
    expect(s.displacedCm3).toBeCloseTo(72, 10)
    expect(s.exposedCm3).toBeCloseTo(8, 10)
  })

  it('蜡块入酒精 (ρ=800)：下沉，F浮 = 0.64 N，支持力 N = 0.08 N', () => {
    const s = objectState('wax', 800)
    expect(s.phase).toBe('sink')
    expect(s.G_N).toBeCloseTo(0.72, 10)
    expect(s.fBuoyN).toBeCloseTo(0.64, 10)
    expect(s.fBuoyMaxN).toBeCloseTo(0.64, 10)
    expect(s.supportN).toBeCloseTo(0.08, 10)
    expect(s.submergedFrac).toBe(1)
    expect(s.phaseText).toBe('下沉（沉底）')
  })

  it('悬浮球 50 cm³ 入水：悬浮，F浮 = G = 0.50 N，浸入 100%', () => {
    const s = objectState('ball', 1000)
    expect(s.phase).toBe('suspend')
    expect(s.G_N).toBeCloseTo(0.5, 10)
    expect(s.fBuoyN).toBeCloseTo(0.5, 10)
    expect(s.submergedFrac).toBe(1)
    expect(s.supportN).toBe(0)
    expect(s.phaseText).toBe('悬浮')
  })

  it('鸡蛋 40 cm³ (ρ=1050) 入清水：下沉，F浮 = 0.40 N，N = 0.02 N', () => {
    const s = objectState('egg', 1000)
    expect(s.phase).toBe('sink')
    expect(s.G_N).toBeCloseTo(0.42, 10)
    expect(s.fBuoyN).toBeCloseTo(0.4, 10)
    expect(s.supportN).toBeCloseTo(0.02, 10)
  })

  it('鸡蛋入盐水（步长 0.05）：1.00 下沉 / 1.05 悬浮 / 1.10 漂浮 / 1.20 漂浮且更露出', () => {
    expect(objectState('egg', 1000).phase).toBe('sink')
    expect(objectState('egg', 1000).supportN).toBeCloseTo(0.02, 10)
    expect(objectState('egg', 1050).phase).toBe('suspend')
    expect(objectState('egg', 1050).fBuoyN).toBeCloseTo(0.42, 10)
    const f1100 = objectState('egg', 1100)
    expect(f1100.phase).toBe('float')
    expect(f1100.submergedFrac).toBeCloseTo(1050 / 1100, 10)
    expect(f1100.fBuoyN).toBeCloseTo(0.42, 10)
    expect(f1100.exposedCm3).toBeGreaterThan(0)
    const f1200 = objectState('egg', 1200)
    expect(f1200.phase).toBe('float')
    expect(f1200.submergedFrac).toBeLessThan(f1100.submergedFrac)
  })

  it('实心铁块 10 cm³ 入水：沉底，G = 0.79 N，F浮 = 0.10 N，N = 0.69 N', () => {
    const s = objectState('iron', 1000)
    expect(s.phase).toBe('sink')
    expect(s.G_N).toBeCloseTo(0.79, 10)
    expect(s.fBuoyN).toBeCloseTo(0.1, 10)
    expect(s.supportN).toBeCloseTo(0.69, 10)
    expect(s.fBuoyN + s.supportN).toBeCloseTo(s.G_N, 10)
  })

  it('空心铁船 200 cm³（平均密度 500）：水中漂浮 50%，酒精中漂浮 62.5%', () => {
    const w = objectState('boat', 1000)
    expect(w.G_N).toBeCloseTo(1.0, 10)
    expect(w.phase).toBe('float')
    expect(w.submergedFrac).toBeCloseTo(0.5, 10)
    expect(w.displacedCm3).toBeCloseTo(100, 10)
    expect(w.fBuoyN).toBeCloseTo(w.G_N, 10)
    expect(objectState('boat', 800).submergedFrac).toBeCloseTo(0.625, 10)
    expect(objectState('boat', 800).fBuoyN).toBeCloseTo(1.0, 10)
  })

  it('所有 6 物块 × 水/酒精/盐水(1.0–1.2) 状态都满足力学自洽', () => {
    for (const oid of OBJECT_ORDER) {
      for (const [lid, rho] of [['water', 1000], ['alcohol', 800], ['brine', 1000], ['brine', 1100], ['brine', 1200]]) {
        const s = objectState(oid, rho)
        expect(s, `${oid}@${lid}`).not.toBeNull()
        if (s.phase === 'sink') {
          expect(s.fBuoyN).toBeLessThan(s.G_N)
          expect(s.fBuoyN + s.supportN).toBeCloseTo(s.G_N, 9)
          expect(s.submergedFrac).toBe(1)
        } else {
          expect(s.fBuoyN).toBeCloseTo(s.G_N, 9)
          expect(s.supportN).toBe(0)
          expect(s.submergedFrac).toBeLessThanOrEqual(1 + 1e-12)
        }
        expect(s.displacedCm3).toBeLessThanOrEqual(s.volumeCm3 + 1e-9)
      }
    }
  })
})

describe('floatSinkModel 越界与过程量', () => {
  it('未知物块 / 非正密度返回 null', () => {
    expect(objectState('unknown', 1000)).toBe(null)
    expect(objectState('wood', 0)).toBe(null)
    expect(objectState('wood', -5)).toBe(null)
    expect(objectState('wood', NaN)).toBe(null)
    expect(buoyAtFrac('unknown', 1000, 0.5)).toBe(null)
    expect(buoyAtFrac('wood', 0, 0.5)).toBe(null)
  })

  it('buoyAtFrac：木块入水 浸入 100% 时 F浮 1.00 > G 0.60（上浮）；60% 平衡；30% 合力向下', () => {
    const full = buoyAtFrac('wood', 1000, 1)
    expect(full.fBuoyN).toBeCloseTo(1.0, 10)
    expect(full.G_N).toBeCloseTo(0.6, 10)
    expect(full.netN).toBeCloseTo(0.4, 10)
    expect(full.motion).toBe('up')
    expect(full.displacedCm3).toBeCloseTo(100, 10)
    const eq = buoyAtFrac('wood', 1000, 0.6)
    expect(eq.netN).toBeCloseTo(0, 10)
    expect(eq.motion).toBe('eq')
    const low = buoyAtFrac('wood', 1000, 0.3)
    expect(low.fBuoyN).toBeCloseTo(0.3, 10)
    expect(low.netN).toBeCloseTo(-0.3, 10)
    expect(low.motion).toBe('down')
  })

  it('buoyAtFrac：浸入比夹紧到 0–1，非法值按 0', () => {
    expect(buoyAtFrac('wood', 1000, 1.8).frac).toBe(1)
    expect(buoyAtFrac('wood', 1000, -0.4).frac).toBe(0)
    expect(buoyAtFrac('wood', 1000, 0).fBuoyN).toBe(0)
  })
})

describe('floatSinkModel 记录与结论闸门', () => {
  it('trialKey 区分盐水密度；同条件记录去重查找', () => {
    expect(trialKey('egg', 'brine', 1050)).toBe('egg|brine|1050')
    expect(trialKey('egg', 'brine', 1050)).not.toBe(trialKey('egg', 'brine', 1100))
    expect(trialKey('egg', 'water', 999)).toBe('egg|water|1000')
    const r = makeRecord({ objId: 'egg', liqId: 'brine', rhoLiq: 1050 })
    expect(r.key).toBe('egg|brine|1050')
    expect(r.phase).toBe('suspend')
    expect(r.liqName).toBe('盐水 1.05')
    expect(r.phaseText).toBe('悬浮')
    const list = [r]
    expect(findRecord(list, 'egg|brine|1050')).toBe(r)
    expect(findRecord(list, 'egg|brine|1100')).toBe(null)
    expect(findRecord(null, 'x')).toBe(null)
  })

  it('结论闸门：三类状态缺一不可；齐了三类 done = true 且 hint 为空字符串', () => {
    const mk = (objId, liqId, rhoLiq) => makeRecord({ objId, liqId, rhoLiq })
    const recWood = mk('wood', 'water', 1000) // float
    const recBall = mk('ball', 'water', 1000) // suspend
    const recIron = mk('iron', 'water', 1000) // sink

    const c0 = concludeFloatSink([])
    expect(c0.done).toBe(false)
    expect(c0.hint).toContain('漂浮')
    expect(c0.hint).toContain('悬浮')
    expect(c0.hint).toContain('下沉')

    const c1 = concludeFloatSink([recWood])
    expect(c1.done).toBe(false)
    expect(c1.floatN).toBe(1)
    expect(c1.hint).toBe('还差：悬浮、下沉')

    const c2 = concludeFloatSink([recWood, recWood])
    expect(c2.total).toBe(2)
    expect(c2.done).toBe(false)

    const c3 = concludeFloatSink([recWood, recBall, recIron])
    expect(c3.done).toBe(true)
    expect(c3.hint).toBe('')
    expect(c3.floatN).toBe(1)
    expect(c3.suspendN).toBe(1)
    expect(c3.sinkN).toBe(1)
    expect(c3.lines.length).toBe(3)
    expect(c3.lines[0]).toContain('ρ物')
    expect(c3.okText).toContain('3 组')

    // 鸡蛋在三种盐水中：1.00 下沉 / 1.05 悬浮 / 1.10 漂浮 → 同一物块也能集齐三类
    const c4 = concludeFloatSink([
      mk('egg', 'brine', 1000), mk('egg', 'brine', 1050), mk('egg', 'brine', 1100),
    ])
    expect(c4.done).toBe(true)
  })

  it('makeRecord 非法输入返回 null', () => {
    expect(makeRecord({ objId: 'nope', liqId: 'water' })).toBe(null)
    expect(makeRecord({ objId: 'wood', liqId: 'nope' })).toBe(null)
  })
})

describe('floatSinkModel 格式化', () => {
  it('formatN / formatRho / formatPct', () => {
    expect(formatN(0.6)).toBe('0.60 N')
    expect(formatN(0.576)).toBe('0.58 N')
    expect(formatN(undefined)).toBe('0.00 N')
    expect(formatRho(1050)).toBe('1.05 g/cm³')
    expect(formatRho(1000)).toBe('1.00 g/cm³')
    expect(formatPct(0.6)).toBe('60%')
    expect(formatPct(1050 / 1100)).toBe('95%')
  })
})