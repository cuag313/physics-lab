import { describe, expect, it } from 'vitest'
import { schematicToCircuit, sampleAmmeterPractice, SCHEMA_SPEC, termOf } from './circuitSchematic.js'
import { solveCircuit } from '../engine/electricLab.js'
import { TYPES } from './electricSvgInstruments.js'

const validTerms = (comps, wires) => {
  for (const w of wires) {
    const a = comps[w.a - 1]
    const b = comps[w.b - 1]
    expect(a, `wire a=${w.a}`).toBeTruthy()
    expect(b, `wire b=${w.b}`).toBeTruthy()
    expect(TYPES[a.type].terminals.some((t) => t.id === w.ta), `${a.type}:${w.ta}`).toBe(true)
    expect(TYPES[b.type].terminals.some((t) => t.id === w.tb), `${b.type}:${w.tb}`).toBe(true)
  }
}

describe('circuitSchematic: 手画原理图 → 实物接线', () => {
  it('练习使用电流表示例：5 件器材、6 根线，接线柱合法', () => {
    const s = sampleAmmeterPractice()
    const out = schematicToCircuit(s.comps, s.wires)
    expect(out.comps).toHaveLength(5)
    expect(out.wires).toHaveLength(6)
    validTerms(out.comps, out.wires)
    expect(out.comps.some((c) => c.type === 'ammeterA')).toBe(true)
    expect(out.comps.filter((c) => c.type === 'switch')).toHaveLength(2)
  })

  it('搭好后电路接通，电流表正偏、灯泡正常发光', () => {
    const s = sampleAmmeterPractice()
    const out = schematicToCircuit(s.comps, s.wires)
    const comps = out.comps.map((c, i) => ({ ...c, id: i + 1, showRead: false }))
    const wires = out.wires.map((w, i) => ({ id: 100 + i, a: `${w.a}:${w.ta}`, b: `${w.b}:${w.tb}` }))
    const solved = solveCircuit(comps, wires)
    const am = comps.find((c) => c.type === 'ammeterA')
    expect(solved[am.id]._I).toBeGreaterThan(0.5)
    expect(solved[am.id]._rev).toBeFalsy()
    const bulb = comps.find((c) => c.type === 'bulb')
    expect(solved[bulb.id]._P).toBeGreaterThan(1.4)
  })

  it('电流表左柱接 0.6A / 右柱接负柱；换量程只改端子映射', () => {
    const a = { kind: 'ammeter', id: 1, range: '0.6' }
    const b = { kind: 'ammeter', id: 2, range: '3' }
    expect(termOf(a, 'l')).toBe('mid')
    expect(termOf(a, 'r')).toBe('neg')
    expect(termOf(b, 'l')).toBe('full')
  })

  it('定值电阻按阻值选外观；电池按设定电压', () => {
    expect(SCHEMA_SPEC.resistor.typeOf({ ohm: 10 })).toBe('resistor10')
    expect(SCHEMA_SPEC.resistor.typeOf({ ohm: 15 })).toBe('resistor15')
    const out = schematicToCircuit(
      [{ id: 1, kind: 'battery', x: 200, y: 300, voltage: 4.5 }, { id: 2, kind: 'bulb', x: 600, y: 300 }],
      [{ a: { c: 1, p: 'r' }, b: { c: 2, p: 'l' } }],
    )
    expect(out.comps[0].voltage).toBe(4.5)
  })

  it('重叠的符号会被分离开，不出现器材叠在一起', () => {
    const out = schematicToCircuit(
      [
        { id: 1, kind: 'battery', x: 300, y: 300 },
        { id: 2, kind: 'bulb', x: 300, y: 300 },
        { id: 3, kind: 'switch', x: 300, y: 300 },
      ],
      [],
    )
    for (let i = 0; i < out.comps.length; i++) {
      for (let j = i + 1; j < out.comps.length; j++) {
        const a = out.comps[i], b = out.comps[j]
        const ox = Math.min(a.x + TYPES[a.type].w, b.x + TYPES[b.type].w) - Math.max(a.x, b.x)
        const oy = Math.min(a.y + TYPES[a.type].h, b.y + TYPES[b.type].h) - Math.max(a.y, b.y)
        expect(ox <= 0 || oy <= 0).toBe(true)
      }
    }
  })
})
