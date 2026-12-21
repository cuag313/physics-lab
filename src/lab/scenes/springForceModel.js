/**
 * springForceModel.js — 探究弹力和弹簧伸长关系（力学第 14 项 · 高中力学 · 必修一）
 * 口径唯一来源（Tab1 四步演示与 Tab2 写实实验台共用）。
 *
 * 模型口径（与 docs/references/springForce/tab2.md 一致）：
 *   · 弹簧竖直悬挂（消除自重影响），不挂钩码时指针读数 = 原长 l₀ = 7.00 cm
 *   · 每只钩码 50 g，g = 10 N/kg → 0.5 N/只；最多 5 只（弹性限度内）
 *   · 劲度系数 k = 25 N/m = 0.25 N/cm → 每多挂 1 只钩码伸长 2.00 cm
 *   · n 只钩码：F = 0.50 n N，x = l − l₀ = 2.00 n cm，l = 7.00 + 2.00 n cm（9.00…17.00 cm）
 *   · F-x 图像：过原点的倾斜直线，斜率 = k = 25.0 N/m（若横轴用 cm，斜率 0.25 N/cm）
 */
export const G_ACC = 10
export const HOOK_G = 50
export const HOOK_N = 0.5
export const MAX_HOOKS = 5
export const HOOKS_LIST = [1, 2, 3, 4, 5]
export const L0_CM = 7.0
export const SPRING_K = 25 // N/m
export const CM_PER_HOOK = (HOOK_N / SPRING_K) * 100 // 2.00 cm / 只
export const PPC = 16 // px / cm（刻度尺）
export const RULER_CM = 20 // 刻度尺量程 0..20 cm，0 在上
export const MIN_RECORDS = 4 // 至少 4 组不同钩码数的数据才能作图、下结论
export const SPRING_ELASTIC_LIMIT_CM = 12 // 弹性限度：伸长量 ≤ 12 cm（对应 6 只钩码，本台只提供 5 只）

/** n 只钩码时指针读数 l（cm） */
export function readingCm(n) {
  const k = clampHooks(n)
  return L0_CM + CM_PER_HOOK * k
}

/** n 只钩码时的伸长量 x = l − l₀（cm） */
export function stretchCm(n) {
  return CM_PER_HOOK * clampHooks(n)
}

/** n 只钩码时的弹力 F（N） */
export function forceN(n) {
  return HOOK_N * clampHooks(n)
}

export function clampHooks(n) {
  const v = Math.round(Number(n) || 0)
  return Math.max(0, Math.min(MAX_HOOKS, v))
}

/** 一行数据（记录表 / 读数卡 / 作图共用） */
export function rowFor(n) {
  const k = clampHooks(n)
  return { n: k, F: forceN(k), l: readingCm(k), x: stretchCm(k) }
}

/**
 * 由记录求劲度系数：F(N) 对 x(m) 过原点最小二乘 k = Σ(F·x) / Σ(x²)
 * 理想数据（无误差）时精确返回 25.0 N/m；若横轴用 cm 则 kCm = k / 100（N/cm）
 */
export function fitK(records = []) {
  const rows = uniqueRows(records)
  if (!rows.length) return { k: null, kCm: null, r2: null, n: 0 }
  let sxx = 0
  let sxy = 0
  rows.forEach((r) => {
    const xm = r.x / 100
    sxx += xm * xm
    sxy += xm * r.F
  })
  const k = sxy / sxx
  // R²（过原点模型）
  let ssRes = 0
  let ssTot = 0
  const meanF = rows.reduce((s, r) => s + r.F, 0) / rows.length
  rows.forEach((r) => {
    const xm = r.x / 100
    ssRes += (r.F - k * xm) ** 2
    ssTot += (r.F - meanF) ** 2
  })
  const r2 = ssTot > 0 ? 1 - ssRes / ssTot : 1
  return { k, kCm: k / 100, r2, n: rows.length }
}

/** 记录去重（按钩码数 n）：返回按 n 升序排列的 { n, F, l, x } */
export function uniqueRows(records = []) {
  const seen = new Set()
  const out = []
  records.forEach((r) => {
    const n = clampHooks(typeof r === 'number' ? r : r && r.n)
    if (n <= 0 || seen.has(n)) return
    seen.add(n)
    out.push(rowFor(n))
  })
  return out.sort((a, b) => a.n - b.n)
}

export function hasRecord(records = [], n) {
  const k = clampHooks(n)
  return records.some((r) => (typeof r === 'number' ? r : r && r.n) === k)
}

/** 结论闸门：≥4 组不同钩码数且已作图（graphed）才完成 */
export function concludeSpring(records = [], graphed = false) {
  const rows = uniqueRows(records)
  const valid = rows.length
  const fit = fitK(rows)
  const enough = valid >= MIN_RECORDS
  const done = enough && graphed
  const kTxt = fit.k != null ? `${fit.k.toFixed(1)} N/m` : '—'
  const lines = [
    `在弹性限度内，弹簧的弹力 F 与伸长量 x 成正比：F = kx`,
    `F-x 图像是一条过原点的倾斜直线，斜率 = 劲度系数 k = ${kTxt}（= 0.25 N/cm）`,
    `每多挂 1 只 0.5 N 的钩码，伸长量增加 2.00 cm：ΔF = k·Δx`,
  ]
  let hint
  if (!enough) hint = `已有 ${valid} 组数据：至少测 ${MIN_RECORDS} 组不同钩码数的数据，才能比较 F 与 x 的比例关系。`
  else if (!graphed) hint = `已记录 ${valid} 组数据：点「📈 作 F-x 图像」，看这些点在不在一条过原点的直线上。`
  else hint = ''
  return {
    valid,
    enough,
    graphed: !!graphed,
    done,
    fit,
    lines,
    hint,
    okText: done ? '结论：在弹性限度内，弹簧的弹力与伸长量成正比（F = kx）' : '',
  }
}

export function fmtL(l) { return `${l.toFixed(2)} cm` }
export function fmtX(x) { return `${x.toFixed(2)} cm` }
export function fmtF(F) { return `${F.toFixed(1)} N` }
export function fmtK(k) { return `${k.toFixed(1)} N/m` }