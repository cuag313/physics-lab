/**
 * hookeLawModel.js — 探究胡克定律（力学第 15 项 · 高中力学 · 增强版）
 * 口径唯一来源（Tab1 四步演示与 Tab2 写实实验台共用）。
 *
 * 与基础版 springForce 共用同一套 NB 同款竖直器材与单只钩码口径：
 *   · 弹簧竖直悬挂（消除自重影响），不挂钩码时指针读数 = 原长 l₀ = 7.00 cm
 *   · 每只钩码 50 g，g = 10 N/kg → 0.5 N/只；最多 5 只（弹性限度 x ≤ 12 cm）
 *   · 每根弹簧劲度系数两档：k = 25 N/m（软）/ 50 N/m（硬）
 *   · 模式：单弹簧（k_eff = k）｜双弹簧并联（两根相同弹簧同伸长，k_eff = k₁ + k₂ = 2k）
 *   · n 只钩码：F = 0.50n N，x = F / k_eff，l = l₀ + x
 *       单·25 → 2.00 cm/只（x 最大 10.00 cm）；并·25 → 1.00 cm/只；
 *       单·50 → 1.00 cm/只；并·50 → 0.50 cm/只
 *   · 增强项：最小二乘拟合（带截距）斜率 k̂、截距、R²；CSV 导出
 */
import { HOOK_N, L0_CM, MIN_RECORDS, clampHooks } from './springForceModel'

export const K_OPTIONS = [25, 50] // 每根弹簧的劲度系数档位（N/m）
export const K_MIN = 25
export const K_MAX = 50
export const SPRING_ELASTIC_LIMIT_CM = 12 // 弹性限度：伸长量 ≤ 12 cm（本台 4 种组合最大 10.00 cm）
export const MODES = {
  single: { id: 'single', label: '单弹簧', short: '单', springs: 1 },
  parallel: { id: 'parallel', label: '双弹簧并联', short: '并', springs: 2 },
}
export const MODE_LIST = ['single', 'parallel']

export function normMode(mode) { return mode === 'parallel' ? 'parallel' : 'single' }
export function normK(k) { return K_OPTIONS.includes(Number(k)) ? Number(k) : K_OPTIONS[0] }
export function springsOf(mode) { return MODES[normMode(mode)].springs }
export function modeLabel(mode) { return MODES[normMode(mode)].label }
export function kEff(k, mode) { return normK(k) * springsOf(mode) }

/** 当前组合的简称：单·25 / 并·25 / 单·50 / 并·50 */
export function trialShort(k, mode) { return `${MODES[normMode(mode)].short}·${normK(k)}` }
export function trialLabel(k, mode) { return `${modeLabel(mode)} k=${normK(k)} N/m` }
export function trialKey(k, mode) { return `${normMode(mode)}:${normK(k)}` }

/** 每多挂 1 只 0.5 N 钩码，弹簧伸长多少 cm */
export function stretchPerHookCm(k, mode) { return (HOOK_N / kEff(k, mode)) * 100 }
/** n 只钩码时的伸长量 x = F / k_eff（cm） */
export function stretchCmFor(k, mode, n) { return stretchPerHookCm(k, mode) * clampHooks(n) }
/** n 只钩码时的指针读数 l = l₀ + x（cm） */
export function readingCmFor(k, mode, n) { return L0_CM + stretchCmFor(k, mode, n) }
/** n 只钩码时的弹力（= 钩码总重力，静止二力平衡）F = 0.50n N */
export function forceFor(n) { return HOOK_N * clampHooks(n) }

/** 一行数据（记录表 / 读数卡 / 作图共用） */
export function rowFor(k, mode, n) {
  const m = clampHooks(n)
  const x = stretchCmFor(k, mode, m)
  const kk = kEff(k, mode)
  return {
    n: m, F: forceFor(m), l: L0_CM + x, x, xm: x / 100,
    k: kk, kPer: normK(k), mode: normMode(mode),
  }
}

/** 记录去重键：模式 + 每根劲度系数 + 钩码数 */
export function recKey(r) { return `${normMode(r.mode)}:${normK(r.k)}:${clampHooks(r.n)}` }
export function hasRec(records = [], k, mode, n) {
  const key = recKey({ k, mode, n })
  return records.some((r) => recKey(r) === key)
}

/** 取某一组合 (k, mode) 下的记录，按钩码数去重升序 → [{n,F,l,x,xm,k,kPer,mode}] */
export function rowsFor(records = [], k, mode) {
  const key = trialKey(k, mode)
  const seen = new Set()
  const out = []
  records.forEach((r) => {
    if (!r || trialKey(r.k, r.mode) !== key) return
    const n = clampHooks(r.n)
    if (n <= 0 || seen.has(n)) return
    seen.add(n)
    out.push(rowFor(k, mode, n))
  })
  return out.sort((a, b) => a.n - b.n)
}

/**
 * 带截距的最小二乘拟合：F(N) = slope · x(m) + intercept
 * 理想数据（无误差）时 slope = k_eff、intercept = 0、R² = 1
 */
export function fitLine(rows = []) {
  const pts = rows.filter((r) => r && r.x > 0)
  const n = pts.length
  if (n < 2) return { n, slope: null, intercept: null, r2: null }
  let sx = 0; let sy = 0; let sxx = 0; let sxy = 0
  pts.forEach((r) => {
    const x = r.x / 100
    sx += x; sy += r.F; sxx += x * x; sxy += x * r.F
  })
  const den = n * sxx - sx * sx
  if (Math.abs(den) < 1e-12) return { n, slope: null, intercept: null, r2: null }
  const slope = (n * sxy - sx * sy) / den
  let intercept = (sy - slope * sx) / n
  if (Math.abs(intercept) < 1e-9) intercept = 0 // 消除浮点 −0.000
  const meanF = sy / n
  let ssRes = 0
  let ssTot = 0
  pts.forEach((r) => {
    const x = r.x / 100
    ssRes += (r.F - (slope * x + intercept)) ** 2
    ssTot += (r.F - meanF) ** 2
  })
  const r2 = ssTot > 1e-12 ? 1 - ssRes / ssTot : 1
  return { n, slope, intercept, r2 }
}

/** 结论闸门：本组合 (k, mode) ≥4 组不同钩码数且已作图（graphed）才完成 */
export function concludeHooke(records = [], k, mode, graphed = false) {
  const kk = normK(k)
  const m = normMode(mode)
  const rows = rowsFor(records, kk, m)
  const fit = fitLine(rows)
  const valid = rows.length
  const enough = valid >= MIN_RECORDS
  const done = enough && !!graphed && fit.slope != null
  const ke = kEff(kk, m)
  const per = stretchPerHookCm(kk, m)
  const kCm = (ke / 100).toFixed(2)
  const sl = fit.slope != null ? fit.slope.toFixed(1) : '—'
  const ic = fit.intercept != null ? fit.intercept : null
  const r2 = fit.r2 != null ? fit.r2.toFixed(4) : '—'
  const lines = [
    '在弹性限度内，弹簧的弹力 F 与伸长量 x 成正比：F = kx',
    m === 'parallel'
      ? `两根相同弹簧并联（每根 k = ${kk} N/m）：同一伸长量下 F = (k₁ + k₂)x → k_eff = k₁ + k₂ = ${ke} N/m`
      : `F-x 图像是一条过原点的倾斜直线，斜率 = 劲度系数 k = ${ke} N/m（= ${kCm} N/cm）`,
    `每多挂 1 只 0.5 N 的钩码，伸长量增加 ${per.toFixed(2)} cm：n 只 → x = ${per.toFixed(2)}n cm、F = 0.50n N`,
    `最小二乘拟合：F = ${sl}·x ${ic != null && ic < 0 ? '−' : '+'} ${ic != null ? Math.abs(ic).toFixed(3) : '—'}（x 用 m），R² = ${r2}`,
  ]
  let hint
  if (!enough) hint = `本组（${trialLabel(kk, m)}）已有 ${valid} 组数据：至少测 ${MIN_RECORDS} 组不同钩码数的数据，才能比较 F 与 x 的比例关系。`
  else if (!graphed) hint = `本组已记录 ${valid} 组数据：点「📈 作 F-x 图像」，看点是否落在一条过原点的直线上、斜率是多少。`
  else hint = ''
  const okText = done
    ? (m === 'parallel'
      ? `结论：弹性限度内 F = kx；并联 k_eff = k₁ + k₂ = ${ke} N/m`
      : `结论：在弹性限度内，弹簧的弹力与伸长量成正比（F = kx，k = ${ke} N/m）`)
    : ''
  return { valid, enough, graphed: !!graphed, done, fit, lines, hint, okText, ke, per }
}

/** CSV（全部记录，含模式 / 每根 k / 等效 k / n / F / l / x(m) / x(cm) / F/x） */
export function csvFor(records = []) {
  let csv = '序号,模式,每根弹簧k(N/m),等效劲度系数k_eff(N/m),钩码数n,弹力F(N),指针读数l(cm),伸长量x(cm),伸长量x(m),F/x(N/m)\n'
  records.forEach((r, i) => {
    const row = rowFor(r.k, r.mode, r.n)
    csv += `${i + 1},${modeLabel(r.mode)},${row.kPer},${row.k},${row.n},${row.F.toFixed(2)},${row.l.toFixed(2)},${row.x.toFixed(2)},${row.xm.toFixed(4)},${(row.F / row.xm).toFixed(1)}\n`
  })
  return csv
}