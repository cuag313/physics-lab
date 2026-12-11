/**
 * CircuitDiagram.jsx — 标准电路原理图（教材符号 + 正交走线）
 *
 * 数据来源：
 *   1. NB 原图：nbCircuits.json 的 diagram（只取元件位置/种类和连接关系，走线由本文件重排）；
 *   2. 当前电路：diagramFromCircuit 现场生成（按实物位置归一 + 去重叠 + 正交走线）。
 *
 * 关键约定：
 *   - 所有符号画在局部坐标 [-1,1]，按 u 缩放；接线柱在符号边缘，导线端点严格落在柱上，不再出现“线头悬空”。
 *   - 走线统一横平竖直、圆角转折；同一接线柱上 ≥3 根线时补实心节点。
 *   - 图幅按“最小元件间距”自动放大，密排电路也不会把符号挤在一起。
 */
import { TYPES } from './electricSvgInstruments.js'

/* ── 单个标准符号 ── */
export function Glyph({ kind, closed = false, pos = 0 }) {
  const S = { fill: 'none', stroke: '#1f2937', strokeWidth: 0.055, strokeLinecap: 'round', strokeLinejoin: 'round' }
  const txt = (t, dy = 0) => (
    <text x="0" y={dy} fontSize="0.52" fontWeight="700" textAnchor="middle" dominantBaseline="central"
      fill="#1f2937" fontFamily="system-ui,-apple-system,'Segoe UI',sans-serif">{t}</text>
  )
  switch (kind) {
    case 'battery':
      return (
        <g>
          <path d="M-1 0H-0.18M0.18 0H1" {...S} />
          <path d="M-0.18 -0.24V0.24" {...S} strokeWidth="0.13" />
          <path d="M0.18 -0.46V0.46" {...S} strokeWidth="0.06" />
          <text x="0.44" y="-0.34" fontSize="0.3" textAnchor="middle" fill="#1f2937">+</text>
          <text x="-0.44" y="-0.34" fontSize="0.3" textAnchor="middle" fill="#1f2937">−</text>
        </g>
      )
    case 'bulb':
      return (
        <g>
          <circle r="0.36" fill="#fff" {...S} />
          <path d="M-0.255 -0.255L0.255 0.255M-0.255 0.255L0.255 -0.255" {...S} />
          <path d="M-1 0H-0.36M0.36 0H1" {...S} />
        </g>
      )
    case 'switch':
      return (
        <g>
          <path d="M-1 0H-0.4M0.4 0H1" {...S} />
          <circle cx="-0.4" cy="0" r="0.06" fill="#1f2937" stroke="none" />
          <circle cx="0.4" cy="0" r="0.06" fill="#1f2937" stroke="none" />
          <path d={closed ? 'M-0.4 0H0.4' : 'M-0.4 0L0.32 -0.36'} {...S} strokeWidth="0.07" />
        </g>
      )
    case 'switch2':
      return (
        <g>
          <path d="M-1 0H-0.62M0.34 -0.4H1M0.34 0.4H1" {...S} />
          <circle cx="-0.62" cy="0" r="0.06" fill="#1f2937" stroke="none" />
          <circle cx="0.34" cy="-0.4" r="0.06" fill="#1f2937" stroke="none" />
          <circle cx="0.34" cy="0.4" r="0.06" fill="#1f2937" stroke="none" />
          <path d={pos === 1 ? 'M-0.62 0L0.28 0.36' : 'M-0.62 0L0.28 -0.36'} {...S} strokeWidth="0.07" />
        </g>
      )
    case 'resistor':
      return (
        <g>
          <path d="M-1 0H-0.5M0.5 0H1" {...S} />
          <rect x="-0.5" y="-0.21" width="1" height="0.42" fill="#fff" {...S} />
        </g>
      )
    case 'coil':
      return (
        <g>
          <path d="M-1 0H-0.56M0.56 0H1" {...S} />
          <path d="M-0.56 0q0.14 -0.34 0.28 0t0.28 0t0.28 0t0.28 0" {...S} strokeWidth="0.07" />
        </g>
      )
    case 'bell':
      return (
        <g>
          <path d="M-1 0H-0.46M0.46 0H1" {...S} />
          <path d="M-0.46 0a0.46 0.46 0 0 1 0.92 0" fill="#fff" {...S} />
          <path d="M-0.46 0H0.46" {...S} />
          <circle cy="-0.14" r="0.08" fill="#1f2937" stroke="none" />
          <path d="M0.02 -0.12L0.18 0.28" {...S} strokeWidth="0.06" />
        </g>
      )
    case 'rheostat':
      return (
        <g>
          <path d="M-1 0H-0.5M0.5 0H1" {...S} />
          <rect x="-0.5" y="-0.21" width="1" height="0.42" fill="#fff" {...S} />
          <path d="M-0.62 -0.62L0.52 0.46" {...S} strokeWidth="0.055" />
          <path d="M0.36 0.46L0.52 0.46L0.49 0.3" {...S} strokeWidth="0.055" />
          <path d="M-0.62 -0.62V-0.95" {...S} strokeWidth="0.055" />
        </g>
      )
    case 'ammeter':
    case 'voltmeter':
    case 'motor':
    case 'galvanometer':
      return (
        <g>
          <circle r="0.48" fill="#fff" {...S} />
          <path d="M-1 0H-0.48M0.48 0H1" {...S} />
          {txt(kind === 'ammeter' ? 'A' : kind === 'voltmeter' ? 'V' : kind === 'motor' ? 'M' : 'G')}
        </g>
      )
    case 'diode':
      return (
        <g>
          <path d="M-1 0H-0.26M0.28 0H1" {...S} />
          <path d="M-0.26 -0.34L0.28 0L-0.26 0.34Z" fill="#fff" {...S} />
          <path d="M0.28 -0.34V0.34" {...S} strokeWidth="0.09" />
        </g>
      )
    case 'fuse':
      return (
        <g>
          <path d="M-1 0H-0.54M0.54 0H1" {...S} />
          <rect x="-0.54" y="-0.2" width="1.08" height="0.4" fill="#fff" {...S} />
          <path d="M-0.54 0Q-0.32 -0.24 -0.1 0T0.34 0T0.54 0" {...S} strokeWidth="0.05" />
        </g>
      )
    case 'resBox':
      return (
        <g>
          <path d="M-1 0H-0.62M0.62 0H1" {...S} />
          <rect x="-0.62" y="-0.4" width="1.24" height="0.8" fill="#fff" {...S} />
          {txt('R', -0.06)}
        </g>
      )
    case 'junction':
      return <circle r="0.1" fill="#1f2937" stroke="none" />
    default:
      return (
        <g>
          <rect x="-0.5" y="-0.3" width="1" height="0.6" fill="#fff" {...S} />
          <path d="M-1 0H-0.5M0.5 0H1" {...S} />
        </g>
      )
  }
}

/* ── 符号接线柱（局部坐标 + 朝外方向），编辑器与原理图共用 ── */
export const SYM_PORTS = {
  battery: [['l', -1, 0, -1, 0], ['r', 1, 0, 1, 0]],
  bulb: [['l', -1, 0, -1, 0], ['r', 1, 0, 1, 0]],
  switch: [['l', -1, 0, -1, 0], ['r', 1, 0, 1, 0]],
  switch2: [['com', -1, 0, -1, 0], ['a', 0.34, -0.4, 1, 0], ['b', 0.34, 0.4, 1, 0]],
  resistor: [['l', -1, 0, -1, 0], ['r', 1, 0, 1, 0]],
  coil: [['l', -1, 0, -1, 0], ['r', 1, 0, 1, 0]],
  bell: [['l', -1, 0, -1, 0], ['r', 1, 0, 1, 0]],
  rheostat: [['l', -1, 0, -1, 0], ['r', 1, 0, 1, 0]],
  ammeter: [['l', -1, 0, -1, 0], ['r', 1, 0, 1, 0]],
  voltmeter: [['l', -1, 0, -1, 0], ['r', 1, 0, 1, 0]],
  motor: [['l', -1, 0, -1, 0], ['r', 1, 0, 1, 0]],
  diode: [['l', -1, 0, -1, 0], ['r', 1, 0, 1, 0]],
  fuse: [['l', -1, 0, -1, 0], ['r', 1, 0, 1, 0]],
  resBox: [['l', -1, 0, -1, 0], ['r', 1, 0, 1, 0]],
  galvanometer: [['l', -1, 0, -1, 0], ['r', 1, 0, 1, 0]],
  junction: [],
}

export const KIND_ALIAS = {
  rheostat4: 'rheostat',
  accumulator: 'battery',
  bulb6: 'bulb',
}

/* 业务端子 → 符号接线柱（a/b、p/n、量程柱 等） */
export const PORT_ALIAS = {
  battery: { p: 'r', n: 'l', pos: 'r', neg: 'l' },
  bulb: { a: 'l', b: 'r' },
  switch: { a: 'l', b: 'r' },
  resistor: { a: 'l', b: 'r' },
  rheostat: { a: 'l', b: 'r' },
  motor: { a: 'l', b: 'r' },
  diode: { a: 'l', k: 'r' },
  fuse: { a: 'l', b: 'r' },
  resBox: { a: 'l', b: 'r' },
  ammeter: { full: 'l', mid: 'l', neg: 'r', pos: 'r' },
  voltmeter: { full: 'l', mid: 'l', neg: 'r', pos: 'r' },
  galvanometer: { full: 'l', mid: 'l', neg: 'r', pos: 'r' },
}

/* ── 圆角正交折线 ── */
export function pathFromPoints(pts, r = 12) {
  if (!pts || pts.length < 2) return ''
  const P = []
  for (const p of pts) {
    const last = P[P.length - 1]
    if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 0.5) P.push({ x: p.x, y: p.y })
  }
  if (P.length < 2) return ''
  let d = `M${round(P[0].x)} ${round(P[0].y)}`
  for (let i = 1; i < P.length - 1; i++) {
    const a = P[i - 1], b = P[i], c = P[i + 1]
    const v1 = { x: b.x - a.x, y: b.y - a.y }
    const v2 = { x: c.x - b.x, y: c.y - b.y }
    const l1 = Math.hypot(v1.x, v1.y)
    const l2 = Math.hypot(v2.x, v2.y)
    if (l1 < 0.5 || l2 < 0.5) continue
    const cross = v1.x * v2.y - v1.y * v2.x
    if (Math.abs(cross) < 1e-6) { d += `L${round(b.x)} ${round(b.y)}`; continue }
    const rr = Math.min(r, l1 / 2, l2 / 2)
    const p1 = { x: b.x - (v1.x / l1) * rr, y: b.y - (v1.y / l1) * rr }
    const p2 = { x: b.x + (v2.x / l2) * rr, y: b.y + (v2.y / l2) * rr }
    d += `L${round(p1.x)} ${round(p1.y)}Q${round(b.x)} ${round(b.y)} ${round(p2.x)} ${round(p2.y)}`
  }
  const e = P[P.length - 1]
  d += `L${round(e.x)} ${round(e.y)}`
  return d
}

const round = (n) => Math.round(n * 10) / 10

/* ── 在某元件上取一个接线柱（含旋转） ── */
export function portPoint(c, portId, u = 60) {
  const kind = KIND_ALIAS[c.kind] || c.kind
  const defs = SYM_PORTS[kind] || []
  const id = (PORT_ALIAS[kind] || {})[portId] || portId
  const p = defs.find((d) => d[0] === id) || defs[0]
  if (!p) return { x: c.x, y: c.y, dx: 0, dy: 0 }
  const ang = ((Number(c.rot) || 0) * Math.PI) / 2
  const cos = Math.cos(ang), sin = Math.sin(ang)
  const px = p[1] * u, py = p[2] * u
  const dx0 = p[3], dy0 = p[4]
  return {
    x: c.x + px * cos - py * sin,
    y: c.y + px * sin + py * cos,
    dx: dx0 * cos - dy0 * sin,
    dy: dx0 * sin + dy0 * cos,
  }
}

/* 自动挑最近的一对柱；usedPairs 用来避免两根线抢同一对柱（两元件串联时会只画出一根线） */
export function bestPorts(a, b, u, usedPairs) {
  const ka = KIND_ALIAS[a.kind] || a.kind
  const kb = KIND_ALIAS[b.kind] || b.kind
  const da = SYM_PORTS[ka] || []
  const db = SYM_PORTS[kb] || []
  if (!da.length && !db.length) return { pa: { x: a.x, y: a.y, dx: 0, dy: 0 }, pb: { x: b.x, y: b.y, dx: 0, dy: 0 } }
  if (!da.length) return { pa: { x: a.x, y: a.y, dx: 0, dy: 0 }, pb: portPoint(b, db[0][0], u) }
  if (!db.length) return { pa: portPoint(a, da[0][0], u), pb: { x: b.x, y: b.y, dx: 0, dy: 0 } }
  const pairKey = (A, B) => `${a.x},${a.y}:${Math.round(A.x)},${Math.round(A.y)}|${b.x},${b.y}:${Math.round(B.x)},${Math.round(B.y)}`
  let best = null
  for (const p of da) for (const q of db) {
    const A = portPoint(a, p[0], u), B = portPoint(b, q[0], u)
    const key = pairKey(A, B)
    if (usedPairs && usedPairs.has(key)) continue
    const d = Math.hypot(A.x - B.x, A.y - B.y)
    if (!best || d < best.d) best = { d, A, B, key }
  }
  if (!best) {
    // 所有柱对都被占用（例如多个节点接在同一对柱上）：退回最近的一对，保证仍能画出
    for (const p of da) for (const q of db) {
      const A = portPoint(a, p[0], u), B = portPoint(b, q[0], u)
      const d = Math.hypot(A.x - B.x, A.y - B.y)
      if (!best || d < best.d) best = { d, A, B, key: pairKey(A, B) }
    }
  }
  if (usedPairs && best) usedPairs.add(best.key)
  return { pa: best.A, pb: best.B }
}

/* ── 正交布线 ── */
export function routePts(pa, pb, stub = 26, _box = null) {  const s1 = { x: pa.x + pa.dx * stub, y: pa.y + pa.dy * stub }
  const s2 = { x: pb.x + pb.dx * stub, y: pb.y + pb.dy * stub }
  // 目标在柱子的“背后”（例如从灯泡右柱往回接到左边电池）：
  // 直接走中线会穿过器材本体，改走图幅外侧的绕行车道。
  // 只有当目标基本在同一水平/垂直线上、且位于柱子的“背后”时才需要绕行；
  // 目标在另一行/列时按普通 L 形走线即可，否则会绕出多余的方框。
  const dx = pb.x - pa.x
  const dy = pb.y - pa.y
  const horiz = Math.abs(pa.dx) > Math.abs(pa.dy)
  const behind = horiz
    ? dx * pa.dx < 0 && Math.abs(dy) < stub * 1.5
    : Math.abs(pa.dy) > 0 && dy * pa.dy < 0 && Math.abs(dx) < stub * 1.5
  if (behind) {
    // 从元件背后折回：从柱脚先出线，再抬到两柱上方的局部车道，
    // 横向跨过去后从目标柱的外侧落回，避免从符号身上穿过去。
    const laneY = Math.min(pa.y, pb.y) - stub * 2.2
    const endX = pb.x + (pb.dx !== 0 ? pb.dx * stub : 0)
    return [pa, s1, { x: s1.x, y: laneY }, { x: endX, y: laneY }, { x: endX, y: pb.y }, pb]
  }
  const mid = []
  const h1 = Math.abs(pa.dx) > Math.abs(pa.dy)
  const h2 = Math.abs(pb.dx) > Math.abs(pb.dy)
  if (h1 && h2) {
    if (Math.abs(s1.y - s2.y) < 0.6) {
      // 同一水平线：直连
    } else if (dx * pa.dx < 0) {
      // 目标在柱子背后且不在同一行：先沿柱子法线方向走开，再横过去，
      // 避免从器材本体上穿过去。
      mid.push({ x: s1.x, y: s2.y })
    } else {
      const xm = (s1.x + s2.x) / 2
      mid.push({ x: xm, y: s1.y }, { x: xm, y: s2.y })
    }
  } else if (!h1 && !h2) {
    const ym = (s1.y + s2.y) / 2
    mid.push({ x: s1.x, y: ym }, { x: s2.x, y: ym })
  } else if (h1) {
    mid.push({ x: s2.x, y: s1.y })
  } else {
    mid.push({ x: s1.x, y: s2.y })
  }
  return [pa, s1, ...mid, s2, pb]
}

/* 两个元件之间有两根线时，正走/反走会完全重合；把后一根抬到外侧车道，闭合回路才看得见 */
function detourPts(pa, pb, u, box) {
  const stub = u * 0.45
  if (Math.abs(pa.y - pb.y) < 0.6) {
    const laneY = (box?.y0 ?? Math.min(pa.y, pb.y)) - u * 0.8
    const ax = pa.x + (pa.dx !== 0 ? pa.dx * stub : 0)
    const bx = pb.x + (pb.dx !== 0 ? pb.dx * stub : 0)
    return [pa, { x: ax, y: pa.y }, { x: ax, y: laneY }, { x: bx, y: laneY }, { x: bx, y: pb.y }, pb]
  }
  if (Math.abs(pa.x - pb.x) < 0.6) {
    const laneX = (box?.x0 ?? Math.min(pa.x, pb.x)) - u * 0.8
    const ay = pa.y + (pa.dy !== 0 ? pa.dy * stub : 0)
    const by = pb.y + (pb.dy !== 0 ? pb.dy * stub : 0)
    return [pa, { x: pa.x, y: ay }, { x: laneX, y: ay }, { x: laneX, y: by }, { x: pb.x, y: by }, pb]
  }
  return routePts(pa, pb, stub, box)
}

/* ── 位置规范化：按行列聚类到标准网格，保证符号大小一致、走线横平竖直 ── */
function clusterIndex(values, tol) {
  const uniq = [...new Set(values.map((v) => Math.round(v * 10) / 10))].sort((a, b) => a - b)
  const map = new Map()
  const centers = []
  let idx = 0
  for (let i = 0; i < uniq.length; i++) {
    if (i > 0 && uniq[i] - uniq[i - 1] > tol) idx++
    map.set(uniq[i], idx)
    centers[idx] = uniq[i]
  }
  return { map, count: idx + 1, centers }
}

function nearestIdx(v, centers) {
  let best = 0
  for (let i = 0; i < centers.length; i++) if (Math.abs(v - centers[i]) < Math.abs(v - centers[best])) best = i
  return best
}

export function layoutComps(src, u) {
  const comps = src.map((c) => ({ ...c, kind: KIND_ALIAS[c.kind] || c.kind }))
  const real = comps.filter((c) => c.kind !== 'junction')
  if (!real.length) return comps

  const xs = real.map((c) => c.x)
  const ys = real.map((c) => c.y)
  const gaps = (arr) => {
    const s = [...new Set(arr)].sort((a, b) => a - b)
    const g = []
    for (let i = 1; i < s.length; i++) if (s[i] - s[i - 1] > 1) g.push(s[i] - s[i - 1])
    g.sort((a, b) => a - b)
    return g.length ? g[Math.floor(g.length / 2)] : 0
  }
  const tolX = Math.max(30, gaps(xs) * 0.45)
  const tolY = Math.max(30, gaps(ys) * 0.45)
  const cx = clusterIndex(xs, tolX)
  const cy = clusterIndex(ys, tolY)

  // 间距：4 列以内宽松，多列时收紧；符号半宽 u，留出足够空隙
  const SX = cx.count > 6 ? u * 3.4 : u * 4.1
  const SY = cy.count > 5 ? u * 3.0 : u * 3.5
  const ox = -((cx.count - 1) * SX) / 2
  const oy = -((cy.count - 1) * SY) / 2

  for (const c of comps) {
    if (c.kind === 'junction') {
      // 节点按原始坐标找最近的列/行
      c.x = ox + nearestIdx(c.x, cx.centers) * SX
      c.y = oy + nearestIdx(c.y, cy.centers) * SY
      continue
    }
    const keyX = Math.round(c.x * 10) / 10
    const keyY = Math.round(c.y * 10) / 10
    c.x = ox + (cx.map.get(keyX) || 0) * SX
    c.y = oy + (cy.map.get(keyY) || 0) * SY
  }
  return comps
}

function autoLabels(comps) {
  const base = {
    battery: 'E', switch: 'S', switch2: 'S', bulb: 'L', ammeter: 'A', voltmeter: 'V',
    resistor: 'R', rheostat: 'R', motor: 'M', diode: 'VD', fuse: 'FU', resBox: 'R', galvanometer: 'G',
  }
  const n = {}
  for (const c of comps) {
    if (c.label) continue
    const b = base[c.kind] || ''
    if (!b) continue
    n[b] = (n[b] || 0) + 1
    c.label = `${b}${n[b]}`
  }
}

/* ── 主组件 ── */
/* 由原始走线端点反推接线柱：NB 数据只给了坐标，没给柱名 */
function nearestPort(c, pt) {
  const kind = KIND_ALIAS[c.kind] || c.kind
  const defs = SYM_PORTS[kind] || []
  if (!defs.length || !pt) return undefined
  const ang = ((Number(c.rot) || 0) * Math.PI) / 2
  const cos = Math.cos(ang), sin = Math.sin(ang)
  const vx = pt[0] - c.x, vy = pt[1] - c.y
  if (Math.hypot(vx, vy) < 1) return undefined
  let best = defs[0][0], bestScore = -Infinity
  for (const d of defs) {
    const ox = d[1] * cos - d[2] * sin
    const oy = d[1] * sin + d[2] * cos
    const len = Math.hypot(ox, oy) || 1
    const score = (vx * ox + vy * oy) / len
    if (score > bestScore) { bestScore = score; best = d[0] }
  }
  return best
}

/* 把「节点」元件折进相邻器材：节点只是分支点，单独当成元件会让走线绕出方框 */
function flattenJunctions(comps, wires) {
  const jset = new Set()
  comps.forEach((c, i) => { if ((KIND_ALIAS[c.kind] || c.kind) === 'junction') jset.add(i) })
  if (!jset.size) return { comps, wires }

  // 节点之间可能串联，先做并查集
  const parent = new Map([...jset].map((i) => [i, i]))
  const find = (x) => {
    let r = x
    while (parent.get(r) !== r) r = parent.get(r)
    while (parent.get(x) !== r) { const n = parent.get(x); parent.set(x, r); x = n }
    return r
  }
  const uni = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) parent.set(ra, rb) }
  for (const w of wires) {
    const a = comps[w.a], b = comps[w.b]
    if (!a || !b) continue
    if (jset.has(w.a) && jset.has(w.b)) uni(w.a, w.b)
  }

  const groups = new Map()
  for (const i of jset) {
    const r = find(i)
    if (!groups.has(r)) groups.set(r, [])
    groups.get(r).push(i)
  }
  const boundary = new Map([...groups.keys()].map((r) => [r, []]))
  const kept = []
  for (const w of wires) {
    const aJ = jset.has(w.a), bJ = jset.has(w.b)
    if (!aJ && !bJ) { kept.push(w); continue }
    if (aJ && bJ) continue
    const g = find(aJ ? w.a : w.b)
    const other = aJ ? w.b : w.a
    const term = aJ ? w.pb : w.pa
    boundary.get(g).push({ idx: other, term })
  }

  // 每个节点组接成星形：第一个端点当中心，其余端点各接一根
  const out = []
  for (const list of boundary.values()) {
    if (list.length < 2) continue
    const hub = list[0]
    for (let i = 1; i < list.length; i++) {
      const q = list[i]
      if (q.idx === hub.idx) continue
      out.push({ a: hub.idx, b: q.idx, pa: hub.term, pb: q.term })
    }
  }

  // 删掉节点元件并重排索引
  const map = new Map()
  const next = []
  comps.forEach((c, i) => { if (!jset.has(i)) { map.set(i, next.length); next.push(c) } })
  const remap = (o) => ({ ...o, a: map.get(o.a), b: map.get(o.b) })
  const final = [...kept, ...out].map(remap).filter((w) => w.a != null && w.b != null)
  return { comps: next, wires: final }
}

/* 两端元件若两根线都落在同一个柱上，等于把元件短接；
   把其中一根（优先没有原始柱信息、且距离较远的那根）挪到另一柱。 */
function balancePorts(comps, wires) {
  const inc = new Map()
  const add = (ci, wi, side) => {
    if (!inc.has(ci)) inc.set(ci, [])
    inc.get(ci).push({ wi, side })
  }
  wires.forEach((w, i) => { add(w.a, i, 'pa'); add(w.b, i, 'pb') })
  for (const [ci, list] of inc) {
    const c = comps[ci]
    const kind = KIND_ALIAS[c.kind] || c.kind
    const defs = SYM_PORTS[kind] || []
    if (defs.length !== 2 || list.length < 2) continue
    const rows = list.map((x) => {
      const w = wires[x.wi]
      const raw = x.side === 'pa' ? w.pa : w.pb
      return { ...x, raw, pid: raw ? ((PORT_ALIAS[kind] || {})[raw] || raw) : null }
    })
    const used = new Set(rows.filter((x) => x.pid).map((x) => x.pid))
    if (used.size > 1) continue
    const alt = defs.find((d) => !used.has(d[0]))
    if (!alt) continue
    const score = (x) => {
      const w = wires[x.wi]
      const other = x.side === 'pa' ? comps[w.b] : comps[w.a]
      return other ? Math.hypot(other.x - c.x, other.y - c.y) : 0
    }
    // 优先挪“还没有柱信息”的那根；否则挪最远的那根
    const unassigned = rows.filter((x) => !x.pid)
    const pick = (unassigned.length ? unassigned : rows).sort((x, y) => score(y) - score(x))[0]
    const w = wires[pick.wi]
    if (pick.side === 'pa') w.pa = alt[0]
    else w.pb = alt[0]
  }
}

/* 灯泡/开关/电阻两端子可互换：就近选柱，避免从器材身上横穿过去 */

/* 拓扑分层布局：电源放最左，按接线距离分列，并联支路在同一列上下排开。
   这比照搬 NB 原始坐标更像教材图，也避免串联表/开关被摆到同一侧。 */
function layoutTopo(src, wires, u) {
  const comps = src.map((c) => ({ ...c, kind: KIND_ALIAS[c.kind] || c.kind }))
  const n = comps.length
  if (!n) return comps
  const adj = Array.from({ length: n }, () => [])
  for (const w of wires) {
    if (w.a == null || w.b == null) continue
    if (!adj[w.a] || !adj[w.b]) continue
    adj[w.a].push(w.b)
    adj[w.b].push(w.a)
  }
  const sourceKinds = new Set(['battery', 'accumulator', 'mains', 'acSource', 'handGenerator', 'handGeneratorDC'])
  let source = comps.findIndex((c) => sourceKinds.has(c.kind))
  if (source < 0) source = 0

  // 纯串联环（每个器材恰好两根线）：沿回路摆成矩形——
  // 电源左下、其余器材沿上边、最后一个右下，最像教材图。
  if (n >= 3 && adj.every((a) => a.length === 2)) {
    const order = [source]
    let prev = -1, cur = source
    while (order.length < n) {
      const nx = adj[cur].find((x) => x !== prev && !order.includes(x))
      if (nx == null) break
      order.push(nx)
      prev = cur
      cur = nx
    }
    if (order.length === n) {
      const SX = u * 4.2, SY = u * 3.3
      const W = Math.max(SX, SX * (n - 2))
      order.forEach((ci, k) => {
        if (n === 3) {
          const x = k === 0 ? -W / 2 : k === 1 ? -W / 2 : W / 2
          comps[ci].x = x
          comps[ci].y = k === 0 ? SY / 2 : -SY / 2
        } else if (k === 0) { comps[ci].x = -W / 2; comps[ci].y = SY / 2 }
        else if (k === n - 1) { comps[ci].x = W / 2; comps[ci].y = SY / 2 }
        else {
          const m = n - 2
          const x = m === 1 ? 0 : -W / 2 + ((k - 1) * W) / (m - 1)
          comps[ci].x = x
          comps[ci].y = -SY / 2
        }
        comps[ci].rot = 0
      })
      const sourceComp = comps[source]
      for (const c of comps) {
        if (!['ammeter', 'voltmeter', 'galvanometer'].includes(c.kind)) continue
        const p = portPoint({ ...c, rot: 0 }, 'neg', u)
        c.rot = (sourceComp.x - c.x) * p.dx + (sourceComp.y - c.y) * p.dy < 0 ? 2 : 0
      }
      return comps
    }
  }

  const dist = Array(n).fill(Infinity)
  dist[source] = 0
  const queue = [source]
  for (let h = 0; h < queue.length; h++) {
    const cur = queue[h]
    for (const nx of adj[cur]) {
      if (dist[nx] === Infinity) { dist[nx] = dist[cur] + 1; queue.push(nx) }
    }
  }
  let maxD = 0
  for (let i = 0; i < n; i++) if (Number.isFinite(dist[i])) maxD = Math.max(maxD, dist[i])
  let extra = maxD + 1
  for (let i = 0; i < n; i++) if (!Number.isFinite(dist[i])) dist[i] = extra++

  const cols = new Map()
  for (let i = 0; i < n; i++) {
    if (!cols.has(dist[i])) cols.set(dist[i], [])
    cols.get(dist[i]).push(i)
  }
  const SX = u * 4.2
  const SY = u * 3.3
  const maxCol = Math.max(...cols.keys())
  for (const [d, ids] of cols) {
    // 主路器材排一行；电压表这类“并联在旁边”的表放到下方，避免和主路挤在一起
    const mains = ids.filter((i) => comps[i].kind !== 'voltmeter')
    const shunts = ids.filter((i) => comps[i].kind === 'voltmeter')
    mains.sort((a, b) => comps[a].y - comps[b].y)
    const m = (mains.length - 1) / 2
    mains.forEach((i, k) => {
      comps[i].x = (d - maxCol / 2) * SX
      comps[i].y = (k - m) * SY
    })
    shunts.forEach((i, k) => {
      comps[i].x = (d - maxCol / 2) * SX
      comps[i].y = (mains.length ? (mains.length - 1 - m) * SY : 0) + SY * (k + 1.2)
    })
  }
  // 电表负柱朝向电源，量程柱朝负载
  const sourceComp2 = comps[source]
  for (const c of comps) {
    if (!['ammeter', 'voltmeter', 'galvanometer'].includes(c.kind)) continue
    const p = portPoint({ ...c, rot: 0 }, 'neg', u)
    c.rot = (sourceComp2.x - c.x) * p.dx + (sourceComp2.y - c.y) * p.dy < 0 ? 2 : 0
  }
  return comps
}

export default function CircuitDiagram({ data, width = 320, height = 180, title = '', className = '' }) {
  if (!data || !data.comps || !data.comps.length) {
    return (
      <div className={`csx-diagram-empty ${className}`} style={{ width, height }}>
        <span>暂无电路图</span>
      </div>
    )
  }
  const srcComps = data.comps
  // NB 原理图只存了走线坐标，先从端点方向还原每根线接的是哪个柱，
  // 否则开关两端容易被接到同一个柱上（看起来像开关被短接）。
  const srcWires = (data.wires || []).map((w) => {
    if (w.pa || w.pb) return w
    const pts = w.pts
    if (!pts || pts.length < 2) return w
    const a = srcComps[w.a], b = srcComps[w.b]
    if (!a || !b) return w
    let p0 = pts[0], p1 = pts[pts.length - 1]
    const d = (p, c) => Math.hypot(p[0] - c.x, p[1] - c.y)
    // NB 的 vertices 方向不一定与 a/b 一致，先按“离哪个元件更近”对齐
    if (d(p0, a) + d(p1, b) > d(p1, a) + d(p0, b)) [p0, p1] = [p1, p0]
    return { ...w, pa: nearestPort(a, p0), pb: nearestPort(b, p1) }
  })
  const flat = flattenJunctions(srcComps, srcWires)
  balancePorts(flat.comps, flat.wires)
  const u = 60
  const comps = data.topo ? layoutTopo(flat.comps, flat.wires, u) : layoutComps(flat.comps, u)
  autoLabels(comps)
  const wires = flat.wires

  const routed = []
  const pinCount = new Map()
  const usedPortPairs = new Set()
  let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity
  for (const c of comps) {
    bx0 = Math.min(bx0, c.x - u); by0 = Math.min(by0, c.y - u)
    bx1 = Math.max(bx1, c.x + u); by1 = Math.max(by1, c.y + u)
  }
  const routeBox = Number.isFinite(bx0) ? { x0: bx0, y0: by0, x1: bx1, y1: by1 } : null
  for (const w of wires) {
    const a = comps[w.a], b = comps[w.b]
    if (!a || !b) continue
    let pa, pb
    if (data.clean) {
      const pick = bestPorts(a, b, u, usedPortPairs)
      pa = pick.pa; pb = pick.pb
    } else if (w.pa && w.pb) {
      pa = portPoint(a, w.pa, u)
      pb = portPoint(b, w.pb, u)
    } else {
      const pick = bestPorts(a, b, u, usedPortPairs)
      pa = pick.pa; pb = pick.pb
    }
    let pts = routePts(pa, pb, u * 0.45, routeBox)
    const dup = routed.some((r) => (r.a === w.a && r.b === w.b) || (r.a === w.b && r.b === w.a))
    if (dup) pts = detourPts(pa, pb, u, routeBox)
    routed.push({ a: w.a, b: w.b, pts })
    const ka = `${w.a}:${Math.round(pa.x)},${Math.round(pa.y)}`
    const kb = `${w.b}:${Math.round(pb.x)},${Math.round(pb.y)}`
    pinCount.set(ka, (pinCount.get(ka) || 0) + 1)
    pinCount.set(kb, (pinCount.get(kb) || 0) + 1)
  }

  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const c of comps) { x0 = Math.min(x0, c.x); y0 = Math.min(y0, c.y); x1 = Math.max(x1, c.x); y1 = Math.max(y1, c.y) }
  for (const w of routed) for (const p of w.pts) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y) }
  const pad = u * 1.9
  const vb = [x0 - pad, y0 - pad, x1 - x0 + pad * 2, y1 - y0 + pad * 2]
  const stroke = 3.2

  return (
    <svg className={`csx-diagram ${className}`} width={width} height={height}
      viewBox={vb.join(' ')} preserveAspectRatio="xMidYMid meet" role="img"
      aria-label={title || '电路图'}>
      <rect x={vb[0]} y={vb[1]} width={vb[2]} height={vb[3]} fill="#fff" />
      <g stroke="#0f172a" strokeWidth={stroke} fill="none" strokeLinecap="round" strokeLinejoin="round">
        {routed.map((w, i) => <path key={i} d={pathFromPoints(w.pts, u * 0.24)} />)}
      </g>
      {routed.map((w, i) => {
        const a = comps[w.a], b = comps[w.b]
        return (
          <g key={'d' + i}>
            {a && a.kind === 'junction' ? <circle cx={a.x} cy={a.y} r={u * 0.1} fill="#1f2937" /> : null}
            {b && b.kind === 'junction' ? <circle cx={b.x} cy={b.y} r={u * 0.1} fill="#1f2937" /> : null}
          </g>
        )
      })}
      {[...pinCount.entries()].filter(([, n]) => n >= 3).map(([k]) => {
        const [, xy] = k.split(':')
        const [x, y] = xy.split(',').map(Number)
        return <circle key={'j' + k} cx={x} cy={y} r={u * 0.085} fill="#1f2937" />
      })}
      {comps.map((c, i) => (
        <g key={i} transform={`translate(${c.x} ${c.y}) rotate(${(Number(c.rot) || 0) * 90}) scale(${u})`}>
          <Glyph kind={c.kind} closed={!!c.closed} pos={c.pos} />
          {c.label ? (
            <text x="0" y="-0.82" fontSize="0.34" fontWeight="600" textAnchor="middle" fill="#475569"
              fontFamily="system-ui,-apple-system,'Segoe UI',sans-serif">{c.label}</text>
          ) : null}
        </g>
      ))}
    </svg>
  )
}

/* ── 当前电路 → 原理图 ── */
const KIND_OF = {
  battery: 'battery', accumulator: 'battery', bulb: 'bulb', bulb6: 'bulb',
  switch: 'switch', switch2: 'switch2', resistor5: 'resistor', resistor10: 'resistor', resistor15: 'resistor',
  rheostat: 'rheostat', ammeter: 'ammeter', ammeterA: 'ammeter', voltmeter: 'voltmeter',
  motor: 'motor', motorNB: 'motor', diode: 'diode', fuse: 'fuse', resBox: 'resBox', galvanometer: 'galvanometer',
  smallCoil: 'coil', largeCoil: 'coil', solenoid: 'coil', electricBell: 'bell',
}

export function diagramFromCircuit(comps, wires) {
  const list = []
  const idx = {}
  // 未接线的器材不画进原理图，避免「悬空器材被画成串联」的假拓扑
  const wired = new Set()
  for (const w of wires) {
    wired.add(String(w.a.split(':')[0]))
    wired.add(String(w.b.split(':')[0]))
  }
  for (const c of comps) {
    const t = TYPES[c.type]
    if (!t) continue
    if (!wired.has(String(c.id))) continue
    idx[c.id] = list.length
    list.push({
      kind: KIND_OF[c.type] || c.type,
      x: c.x + t.w / 2,
      y: c.y + t.h / 2,
      rot: 0,
      label: '',
      closed: !!c.closed,
    })
  }
  const ws = []
  for (const w of wires) {
    const cidA = w.a.split(':')[0]
    const cidB = w.b.split(':')[0]
    const ta = w.a.split(':')[1]
    const tb = w.b.split(':')[1]
    const ca = comps.find((c) => String(c.id) === cidA)
    const cb = comps.find((c) => String(c.id) === cidB)
    if (!ca || !cb) continue
    const ai = idx[ca.id]
    const bi = idx[cb.id]
    if (ai == null || bi == null) continue
    ws.push({ a: ai, b: bi, pa: ta, pb: tb, pts: [] })
  }
  if (!list.length) return null
  // 电表默认横放；如果负柱那根线接向左侧，就把表转 180°，
  // 让“负柱朝外、量程柱朝电路”，避免线从表身上绕一圈。
  const METERS = new Set(['ammeter', 'voltmeter', 'galvanometer'])
  for (let i = 0; i < list.length; i++) {
    const c = list[i]
    if (!METERS.has(c.kind)) continue
    const near = ws.find((w) => (w.a === i && ['neg', 'mid', 'full'].includes(w.pa)) || (w.b === i && ['neg', 'mid', 'full'].includes(w.pb)))
    if (!near) continue
    const isA = near.a === i
    const term = isA ? near.pa : near.pb
    const other = list[isA ? near.b : near.a]
    if (!other) continue
    const p = portPoint({ ...c, rot: 0 }, term)
    if ((other.x - c.x) * p.dx + (other.y - c.y) * p.dy < 0) c.rot = 2
  }
  return { viewBox: [0, 0, 1000, 620], comps: list, wires: ws, topo: true, clean: true }
}
