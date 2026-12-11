/**
 * circuitSchematic.js — 手画原理图 → 实物电路 的纯数据转换
 *
 * 编辑器里只有「符号 + 接线」；这里负责：
 *   1. 给每个符号分配实物器材类型与接线柱映射；
 *   2. 把原理图坐标等比映射到 1800×1100 实验台，并做矩形碰撞分离；
 *   3. 输出可直接喂给场景的 { comps:[{type,x,y,props}], wires:[{a,ta,b,tb}] }。
 *
 * 所有函数不依赖 React / DOM，方便单测。
 */
import { TYPES } from './electricSvgInstruments.js'

export const EDITOR_W = 1120
export const EDITOR_H = 660

const n = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d)

/* 每种原理图符号 → 实物器材。
   left/right 是左右两个柱在实物上的端子 id；range 用来选量程柱。 */
export const SCHEMA_SPEC = {
  battery: {
    type: 'battery', label: '电池盒', left: 'n', right: 'p',
    props: (c) => ({ voltage: n(c.voltage, 3), r: 0.1 }),
  },
  bulb: {
    type: 'bulb', label: '小灯泡', left: 'a', right: 'b',
    props: () => ({ r: 5, ratedP: 1.8, ratedU: 3 }),
  },
  switch: {
    type: 'switch', label: '开关', left: 'a', right: 'b',
    props: (c) => ({ closed: c.closed !== false }),
  },
  switch2: {
    type: 'switch2', label: '单刀双掷开关', left: 'com', right: 'a',
    ports: { com: 'com', a: 'a', b: 'b' },
    props: () => ({ pos: 0 }),
  },
  resistor: {
    type: 'resistor5', label: '定值电阻', left: 'a', right: 'b',
    typeOf: (c) => (n(c.ohm, 5) === 10 ? 'resistor10' : n(c.ohm, 5) === 15 ? 'resistor15' : 'resistor5'),
    props: () => ({}),
  },
  rheostat: {
    type: 'rheostat', label: '滑动变阻器', left: 'bl', right: 'tl',
    props: (c) => ({ rmax: n(c.rmax, 20), f: 0.5 }),
  },
  ammeter: {
    type: 'ammeterA', label: '电流表',
    left: (c) => (String(c.range) === '0.6' ? 'mid' : 'full'),
    right: 'neg',
    props: () => ({}),
  },
  voltmeter: {
    type: 'voltmeter', label: '电压表',
    left: (c) => (String(c.range) === '15' ? 'full' : 'mid'),
    right: 'neg',
    props: () => ({}),
  },
  motor: { type: 'motor', label: '小电动机', left: 'a', right: 'b', props: () => ({}) },
  diode: { type: 'diode', label: '二极管', left: 'a', right: 'k', props: () => ({}) },
  fuse: { type: 'fuse', label: '保险丝', left: 'a', right: 'b', props: () => ({}) },
  resBox: { type: 'resBox', label: '电阻箱', left: 'a', right: 'b', props: () => ({ dials: [0, 0, 0, 0] }) },
  galvanometer: { type: 'galvanometer', label: '灵敏电流计', left: 'neg', right: 'pos', props: () => ({}) },
}

export const SCHEMA_PALETTE = [
  ['battery', 'bulb', 'switch', 'switch2'],
  ['resistor', 'rheostat', 'ammeter', 'voltmeter'],
  ['motor', 'diode', 'fuse', 'resBox', 'galvanometer'],
]

/* 实物接线柱 id 映射 */
export function termOf(c, port) {
  const spec = SCHEMA_SPEC[c.kind]
  if (!spec) return null
  if (spec.ports && spec.ports[port]) return spec.ports[port]
  if (port === 'l') return typeof spec.left === 'function' ? spec.left(c) : spec.left
  if (port === 'r') return typeof spec.right === 'function' ? spec.right(c) : spec.right
  if (spec.ports) return spec.ports[port] || null
  // 三柱开关的 a/b
  if (port === 'a' || port === 'b') return port
  return null
}

function physicalType(c) {
  const spec = SCHEMA_SPEC[c.kind]
  if (!spec) return null
  return spec.typeOf ? spec.typeOf(c) : spec.type
}

/* 矩形碰撞分离（保持相对布局，不旋转器材） */
export function separateComps(list, { pad = 30, bounds = { x0: 20, y0: 20, x1: 1780, y1: 1080 } } = {}) {
  for (let it = 0; it < 140; it++) {
    let moved = false
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j]
        const ax2 = a.x + a.w, ay2 = a.y + a.h
        const bx2 = b.x + b.w, by2 = b.y + b.h
        const ox = Math.min(ax2, bx2) + pad - Math.max(a.x, b.x)
        const oy = Math.min(ay2, by2) + pad - Math.max(a.y, b.y)
        if (ox <= 0 || oy <= 0) continue
        if (ox < oy) {
          const s = (ox / 2) * (a.x < b.x ? -1 : 1)
          a.x += s; b.x -= s
        } else {
          const s = (oy / 2) * (a.y < b.y ? -1 : 1)
          a.y += s; b.y -= s
        }
        moved = true
      }
    }
    for (const c of list) {
      c.x = Math.max(bounds.x0, Math.min(bounds.x1 - c.w, c.x))
      c.y = Math.max(bounds.y0, Math.min(bounds.y1 - c.h, c.y))
    }
    if (!moved) break
  }
  return list
}

/**
 * 原理图 → 实物电路。
 * @param {Array} comps [{id,kind,x,y,voltage,ohm,range,rmax}]
 * @param {Array} wires [{a:{c,p}, b:{c,p}}] 或 [{a:'id:port', b:'id:port'}]
 * @returns {{comps:Array,wires:Array,missing:string[]}}
 */
export function schematicToCircuit(comps, wires, opt = {}) {
  const scale = opt.scale ?? 1.15
  const ox = opt.ox ?? 130
  const oy = opt.oy ?? 90
  const byId = new Map(comps.map((c) => [String(c.id), c]))
  const missing = []

  const list = comps.map((c) => {
    const type = physicalType(c)
    const t = TYPES[type]
    if (!t) { missing.push(`${c.kind}#${c.id}`); return null }
    const spec = SCHEMA_SPEC[c.kind]
    return {
      type,
      x: Math.round(ox + c.x * scale - t.w / 2),
      y: Math.round(oy + c.y * scale - t.h / 2),
      w: t.w,
      h: t.h,
      closed: false,
      showRead: false,
      f: 0.4,
      rmax: 20,
      ...(spec.props ? spec.props(c) : {}),
      _src: String(c.id),
    }
  }).filter(Boolean)

  separateComps(list)

  const idMap = new Map()
  list.forEach((p, i) => {
    p.id = i + 1
    idMap.set(p._src, p.id)
  })

  const outWires = []
  const seen = new Set()
  for (const w of wires) {
    const aId = typeof w.a === 'string' ? w.a.split(':')[0] : String(w.a.c)
    const aPort = typeof w.a === 'string' ? w.a.split(':')[1] : w.a.p
    const bId = typeof w.b === 'string' ? w.b.split(':')[0] : String(w.b.c)
    const bPort = typeof w.b === 'string' ? w.b.split(':')[1] : w.b.p
    const ca = byId.get(aId), cb = byId.get(bId)
    if (!ca || !cb) continue
    const ta = termOf(ca, aPort), tb = termOf(cb, bPort)
    if (!ta || !tb) continue
    const pa = idMap.get(aId), pb = idMap.get(bId)
    if (pa == null || pb == null) continue
    if (pa === pb) continue
    const key = [pa, ta, pb, tb].sort().join('|')
    if (seen.has(key)) continue
    seen.add(key)
    outWires.push({ a: pa, ta, b: pb, tb })
  }

  return {
    comps: list.map(({ _src, _w, h: _h, ...rest }) => rest),
    wires: outWires,
    missing,
  }
}

/* 编辑器示例：练习使用电流表（S2 并在灯两端，闭合可演示局部短路） */
export function sampleAmmeterPractice() {
  return {
    comps: [
      { id: 1, kind: 'battery', x: 250, y: 520, voltage: 3, label: 'E1' },
      { id: 2, kind: 'switch', x: 690, y: 520, closed: true, label: 'S1' },
      { id: 3, kind: 'ammeter', x: 930, y: 250, range: '3', label: 'A1' },
      { id: 4, kind: 'bulb', x: 460, y: 250, label: 'L1' },
      { id: 5, kind: 'switch', x: 430, y: 90, closed: false, label: 'S2' },
    ],
    wires: [
      { a: { c: 1, p: 'r' }, b: { c: 2, p: 'l' } },
      { a: { c: 2, p: 'r' }, b: { c: 3, p: 'l' } },
      { a: { c: 3, p: 'r' }, b: { c: 4, p: 'r' } },
      { a: { c: 4, p: 'l' }, b: { c: 1, p: 'l' } },
      { a: { c: 5, p: 'l' }, b: { c: 4, p: 'l' } },
      { a: { c: 5, p: 'r' }, b: { c: 4, p: 'r' } },
    ],
  }
}
