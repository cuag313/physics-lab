import { describe, expect, it } from 'vitest'
import { SYM_PORTS, bestPorts, diagramFromCircuit } from './CircuitDiagram.jsx'

const comps = [
  { id: 1, type: 'battery', x: 40, y: 200, closed: false },
  { id: 2, type: 'smallCoil', x: 260, y: 120, closed: false },
  { id: 3, type: 'largeCoil', x: 440, y: 120, closed: false },
  { id: 4, type: 'solenoid', x: 640, y: 120, closed: false },
  { id: 5, type: 'electricBell', x: 860, y: 120, closed: false },
]

const wires = [
  { id: 1, a: '1:p', b: '2:a' },
  { id: 2, a: '2:b', b: '3:a' },
  { id: 3, a: '3:b', b: '4:a' },
  { id: 4, a: '4:b', b: '5:a' },
  { id: 5, a: '5:b', b: '1:n' },
]

describe('原理图对新增电磁器材的画法', () => {
  it('线圈 / 螺线管 / 电铃都有标准符号和左右接线柱', () => {
    expect(SYM_PORTS.coil).toHaveLength(2)
    expect(SYM_PORTS.bell).toHaveLength(2)
    const d = diagramFromCircuit(comps, wires)
    expect(d.comps.map((c) => c.kind)).toEqual(['battery', 'coil', 'coil', 'coil', 'bell'])
    expect(d.wires).toHaveLength(5)
  })

  it('两根线不能抢同一对柱（电池 + 一只线圈的闭环）', () => {
    const a = { kind: 'battery', x: 0, y: 0, rot: 0 }
    const b = { kind: 'coil', x: 200, y: 0, rot: 0 }
    const used = new Set()
    const p1 = bestPorts(a, b, 60, used)
    const p2 = bestPorts(a, b, 60, used)
    expect(`${p1.pa.x},${p1.pb.x}`).not.toBe(`${p2.pa.x},${p2.pb.x}`)
  })
})
