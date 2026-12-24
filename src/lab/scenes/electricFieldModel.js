/**
 * electricFieldModel.js — 「电场线与电场强度」物理口径唯一来源
 *
 * 人教版必修三 第九章 第 3 节《电场 电场强度》。本文件只放纯函数，界面与画法不得另写数值。
 *
 * 口径（勿回退）：
 *   · 静电力常量 k = 9.0×10⁹ N·m²/C²
 *   · 画布坐标用 cm、电荷量用 nC ⇒ 场强模块系数 K_CM = k × 1e-9 / (1e-2)² = 9.0×10⁴
 *     E(V/m) = K_CM · Q(nC) / r(cm)²   —— 例：Q = 20 nC、r = 10 cm ⇒ E = 1.8×10⁴ V/m
 *   · 场源口径：Q_POINT = 20 nC（单个点电荷）；偶极子两球各 ±20 nC、球心距 20 cm
 *   · 平行板：U = 300 V、d = 3 cm ⇒ E = U/d = 1.0×10⁴ V/m（匀强场）
 *   · E 与试探电荷无关：E = F/q，换 q 只改 F、不改 E
 */

export const K_E = 9e9          // N·m²/C²
export const K_CM = 9e4         // V/m per (nC / cm²)
export const Q_POINT = 20       // nC 单个点电荷场源
export const Q_DIPOLE = 20      // nC 偶极子每个电荷
export const DIPOLE_D = 20      // cm 偶极子球心距
export const R_SCAN = [5, 10, 20, 40]   // cm 点电荷场强取点（等比 2 倍，便于看 1/r²）
export const R_MID = 10         // cm 偶极子「中点」到每个电荷的距离（d = 20 cm）
export const PLATE_U = 300      // V 平行板电压
export const PLATE_D = [3, 2, 1.5, 6]   // cm 板距档位（首档为基准 d = 3 cm）
export const Q_TEST = 2         // nC 试探电荷（只用于 F = qE，不影响 E）

const EPS = 1e-9
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

/** 点电荷场强 E = kQ/r²（V/m），r 单位 cm，Q 单位 nC */
export function pointE(Q, rCm) {
  const r = Math.max(0.35, Math.abs(rCm))
  return (K_CM * Math.abs(Q)) / (r * r)
}

/**
 * 多点电荷矢量叠加：charges = [{ id, x, y, Q }]（x/y 为 cm、Q 为 nC，负号表示负电荷）
 * 返回 { ex, ey, E }，ex/ey 单位 V/m
 */
export function fieldAt(charges, xCm, yCm) {
  let ex = 0
  let ey = 0
  for (const c of charges) {
    const dx = xCm - c.x
    const dy = yCm - c.y
    const r = Math.max(0.35, Math.hypot(dx, dy))
    const mag = (K_CM * c.Q) / (r * r)
    ex += (mag * dx) / r
    ey += (mag * dy) / r
  }
  return { ex, ey, E: Math.hypot(ex, ey) }
}

/** 单位场方向（dir = 1 沿场、−1 逆场），供电场线追踪用 */
function unitAt(charges, x, y, dir) {
  const f = fieldAt(charges, x, y)
  if (f.E < EPS) return null
  return [(f.ex / f.E) * dir, (f.ey / f.E) * dir]
}

/**
 * 追踪一条电场线（RK4，步长 cm）
 * box = { x0, y0, x1, y1 }（cm）；返回 { pts: [[x,y],…], endAt: 电荷 id | null }
 */
export function traceLine(charges, sx, sy, dir, box, { step = 0.16, maxSteps = 2600 } = {}) {
  const hit = (x, y) => charges.find((c) => Math.hypot(x - c.x, y - c.y) < (c.r || 0.6))
  const start = hit(sx, sy)
  const pts = [[sx, sy]]
  let x = sx
  let y = sy
  for (let i = 0; i < maxSteps; i += 1) {
    const k1 = unitAt(charges, x, y, dir)
    if (!k1) break
    const k2 = unitAt(charges, x + (k1[0] * step) / 2, y + (k1[1] * step) / 2, dir)
    if (!k2) break
    const k3 = unitAt(charges, x + (k2[0] * step) / 2, y + (k2[1] * step) / 2, dir)
    if (!k3) break
    const k4 = unitAt(charges, x + k3[0] * step, y + k3[1] * step, dir)
    if (!k4) break
    const nx = x + (step / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0])
    const ny = y + (step / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1])
    if (nx < box.x0 || nx > box.x1 || ny < box.y0 || ny > box.y1) {
      pts.push([nx, ny])
      return { pts, endAt: null }
    }
    x = nx
    y = ny
    pts.push([x, y])
    const c = hit(x, y)
    if (c && c.id !== (start && start.id)) return { pts, endAt: c.id }
  }
  return { pts, endAt: null }
}

/** 从一个电荷表面均匀撒线（条数 ∝ |Q|，取偶数，教材“场线密度表示强弱”的量化版） */
export function seedLines(charges, box, { perLine = 5, min = 6, max = 30 } = {}) {
  const lines = []
  const pos = charges.filter((c) => c.Q > 0)
  const neg = charges.filter((c) => c.Q < 0)
  const dir = pos.length ? 1 : -1
  const src = pos.length ? pos : neg
  for (const c of src) {
    const n = clamp(Math.round(Math.abs(c.Q) / perLine) * 2, min, max)
    const r0 = (c.r || 0.55) + 0.32
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2 + 0.12
      const tr = traceLine(charges, c.x + Math.cos(a) * r0, c.y + Math.sin(a) * r0, dir, box)
      if (tr.pts.length > 3) lines.push({ ...tr, from: c.id, dir })
    }
  }
  return lines
}

/** 单个点电荷的场线（Tab1 用，屏幕外框即 box） */
export function seedSingle(Q, cx, cy, r, box) {
  return seedLines([{ id: 'src', x: cx, y: cy, Q, r }], box)
}

/** 平行板匀强场 E = U/d（V/m），d 单位 cm */
export function plateE(U, dCm) {
  return (U / Math.max(0.5, dCm)) * 100
}

/** 等量异号电荷连线中点场强（两者同向相加，V/m） */
export function dipoleMidE(Q = Q_DIPOLE, dCm = DIPOLE_D) {
  return 2 * pointE(Q, dCm / 2)
}

/** 等量同号电荷连线中点场强（对称抵消，恒为 0） */
export function sameMidE() {
  return 0
}

/** 试探电荷受力大小 F = |q|E（μN），q 单位 nC、E 单位 V/m */
export function forceOn(qNc, E) {
  return (Math.abs(qNc) * 1e-9 * E) * 1e6
}

/** 场强文本：1.8×10⁴ V/m 这种写法，超过 1e4 或小于 10 一律科学计数 */
export function fmtE(v) {
  if (!isFinite(v)) return '—'
  if (v === 0) return '0'
  const e = Math.floor(Math.log10(Math.abs(v)))
  if (e >= 2 && e <= 3) return `${Math.round(v)}`
  const m = v / 10 ** e
  const sup = String(e).split('').map((ch) => ({ '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' }[ch] || ch)).join('')
  return `${m.toFixed(2)}×10${sup}`
}

/** 场线密度口径：条数 n = |Q|/5（最少 6 条、最多 30 条，取偶数） */
export function lineCount(Q, { perLine = 5, min = 6, max = 30 } = {}) {
  return clamp(Math.round(Math.abs(Q) / perLine) * 2, min, max)
}

/** 头发屑 / 场线小段的目标朝向（弧度），满足“沿场线排列” */
export function hairAngle(ex, ey) {
  if (Math.hypot(ex, ey) < EPS) return null
  return Math.atan2(ey, ex)
}

/** 电荷圆半径（cm），随电量缓慢变大，避免小电量看不见 */
export function chargeRcm(Q) {
  return 0.46 + 0.005 * Math.abs(Q)
}