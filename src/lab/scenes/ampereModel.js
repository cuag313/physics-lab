/* ampereModel — 「探究安培力影响因素」的物理口径唯一来源
 *
 * 实验做法（与抖音同款、教材一致）：单匝导线插在支架上，穿过 U 形磁铁缝隙；
 * 通电后导线受竖直向上的安培力 F，磁铁受向下的反作用力 F′，压在 0.01 g 电子天平上，
 * 所以「天平读数 m 代表安培力」：F = m·g。
 *
 * 物理口径（改这里必须同时改文案与单测）：
 *   B = 1.0 T（U 形磁铁缝隙内的磁感应强度）
 *   g = 9.8 m/s²
 *   单匝导线 l₁ / l₂ / l₃ = 1 / 2 / 3 cm
 *   I = 0.20 … 1.20 A（可调直流电源数显）
 *   α = 0° … 90°（导线与磁场方向的夹角，见俯视图）
 *   F = B·I·l·sinα，m = F/g × 1000（g）
 *   未置零时天平显示「磁铁 + 支架自重 12.34 g + m」
 *
 * 例：I = 1.00 A、l = 3 cm、α = 90° → F = 3.00×10⁻² N → m = 3.06 g
 */

export const CFG = {
  B: 1.0,            // T
  G: 9.8,            // m/s²
  BASE_MASS: 12.34,  // g，磁铁 + 支架自重（未置零时的底数）
  I_MIN: 0.2,
  I_MAX: 1.2,
  A_MIN: 0,
  A_MAX: 90,
}

/** 三根单匝导线（同一套支架，只换导体长度） */
export const WIRES = [
  { id: 'l1', cm: 1, label: 'l₁ = 1 cm' },
  { id: 'l2', cm: 2, label: 'l₂ = 2 cm' },
  { id: 'l3', cm: 3, label: 'l₃ = 3 cm' },
]

export const wireOf = (idx) => WIRES[Math.max(0, Math.min(WIRES.length - 1, idx))]

/** 三个控制变量探究：横轴怎么取、图题怎么写 */
export const MODES = {
  I: { t: 'F–I', label: '电流 I', xLabel: 'I / A', unit: 'A', dec: 2, xMax: 1.2, xTicks: 6, x: (p) => p.I },
  L: { t: 'F–l', label: '长度 l', xLabel: 'l / cm', unit: 'cm', dec: 0, xMax: 3, xTicks: 3, x: (p) => p.Lcm },
  A: { t: 'F–sinα', label: '夹角 α', xLabel: 'sin α', unit: '', dec: 1, xMax: 1, xTicks: 5, x: (p) => Math.sin((p.theta * Math.PI) / 180) },
}

/** 安培力（N）：α 是导线与磁场 B 的夹角，有效长度 l·sinα */
export function forceOf({ I, Lcm, theta, closed = true }) {
  if (!closed) return 0
  const L = Math.max(0, Lcm) / 100
  const a = (Math.max(0, Math.min(180, theta)) * Math.PI) / 180
  return CFG.B * Math.max(0, I) * L * Math.sin(a)
}

/** 力 → 天平该显示的质量（g） */
export const massG = (F) => (F / CFG.G) * 1000

/**
 * 一帧读数。
 * @param {{I:number, Lcm:number, theta:number, closed:boolean, tare:boolean}} st
 * @returns {{F:number, m:number, reading:number, closed:boolean, tared:boolean}}
 */
export function readAt(st) {
  const closed = !!st.closed
  const tared = !!st.tare
  const F = forceOf({ I: st.I, Lcm: st.Lcm, theta: st.theta, closed })
  const m = massG(F)
  const reading = tared ? m : CFG.BASE_MASS + m
  return { F, m, reading, closed, tared }
}

/** 三个探究各自要做的档位（Tab1 演示与 Tab2 任务共用，避免两处写死） */
export const DEMO_I = [0.2, 0.4, 0.6, 0.8, 1.0, 1.2]
export const DEMO_A = [0, 30, 60, 90]
export const DEMO_L = [0, 1, 2]   // WIRES 下标

/** 最小二乘 y = a + b·x */
export function fitLine(pts) {
  if (!pts || pts.length < 2) return null
  const n = pts.length
  let sx = 0
  let sy = 0
  let sxx = 0
  let sxy = 0
  for (const p of pts) {
    sx += p.x
    sy += p.y
    sxx += p.x * p.x
    sxy += p.x * p.y
  }
  const den = n * sxx - sx * sx
  if (Math.abs(den) < 1e-9) return null
  const b = (n * sxy - sx * sy) / den
  const a = (sy - b * sx) / n
  return { a, b, r: Math.abs(b) }
}

/** 某探究已记的点（x 用该探究的横轴） */
export function pointsOf(records, mode) {
  const M = MODES[mode]
  return (records || []).filter((p) => p.mode === mode).map((p) => ({ x: M.x(p), y: p.m, p }))
}

/** 三组关键对照：α 从 0° 到 90°，m 从 0 到最大值（Tab1 第②③步与文案共用） */
export const ALPHA_TABLE = DEMO_A.map((a) => ({
  theta: a,
  m: massG(forceOf({ I: 1.0, Lcm: 3, theta: a })),
}))