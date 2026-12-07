import { describe, expect, it } from 'vitest'
import { diagramFromCircuit, portPoint } from './CircuitDiagram.jsx'

describe('CircuitDiagram: 原理图端子与极性', () => {
  it('当前电路转原理图时保留每根线的接线柱', () => {
    const comps = [
      { id: 1, type: 'battery', x: 100, y: 100, props: { voltage: 3 } },
      { id: 2, type: 'switch', x: 500, y: 100, props: {} },
    ]
    const out = diagramFromCircuit(comps, [{ a: '1:p', b: '2:a' }])
    expect(out.wires).toHaveLength(1)
    expect(out.wires[0]).toMatchObject({ pa: 'p', pb: 'a' })
  })

  it('双量程电流表：量程柱在左、负柱在右', () => {
    const meter = { kind: 'ammeter', x: 0, y: 0, rot: 0 }
    expect(portPoint(meter, 'full').x).toBeLessThan(0)
    expect(portPoint(meter, 'mid').x).toBeLessThan(0)
    expect(portPoint(meter, 'neg').x).toBeGreaterThan(0)
  })
})
