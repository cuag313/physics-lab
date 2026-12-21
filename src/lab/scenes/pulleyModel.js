/**
 * pulleyModel.js — 测量滑轮组机械效率 · 口径唯一来源（Tab1 演示 / Tab2 自己动手共用）
 *
 * 初中口径（g = 10 N/kg）：每个钩码 50 g → G = 0.5 N（1–6 个）；
 * 一定一动滑轮组，n = 与动滑轮（框架/挂钩）相连、承担动滑轮与重物的绳子段数：
 *   n = 3：固定端系在动滑轮上端挂钩 → 绕过定滑轮 → 绕过动滑轮 → 自由端向上拉（滑轮的常见标准装置）；
 *   n = 2：固定端系在定滑轮框架下钩 → 绕过动滑轮 → 绕过定滑轮 → 自由端向下拉。
 * 不计绳重与摩擦时 F理 = (G + G动) / n；本模型把绳重与摩擦按理想拉力的 20% 等效计入：
 *   F = (G + G动) / n × (1 + ROPE_K)，读数落在 0.1 N 估读格上（弹簧测力计 0–5 N，分度 0.2 N）。
 * 有用功 W有 = Gh；总功 W总 = Fs；s = n·h；额外功 W额 = W总 − W有；η = W有/W总 = Gh/(Fs) = G/(nF) < 100%。
 * 本模型下 η 与提升高度 h、绕法 n 无关（同一 G、G动）：η = G / [(G + G动)(1 + ROPE_K)]。
 * 单位：力 N；高度/距离 cm；功 J；效率 %. 显示时 力 1 位小数、距离 1 位小数、功 2–3 位小数、η 1 位小数。
 */

export const G_ACC = 10
export const HOOK_G = 50 // g
export const HOOK_N = (HOOK_G / 1000) * G_ACC // 0.5 N
export const HOOK_MIN = 1
export const HOOK_MAX = 6
export const GM_LIST = [0.5, 1.0, 1.5] // 可换用的动滑轮重 N
export const N_LIST = [2, 3] // 承重绳段数
export const ROPE_K = 0.2 // 绳重与摩擦等效系数（实际拉力 = 理想拉力 × 1.2）
export const SCALE_MAX_N = 5 // 弹簧测力计量程 N
export const SCALE_DIV = 0.2 // 分度 N
export const LIFT_H_CM = 5 // Tab2 每次匀速提升的高度 cm

const EPS = 1e-9

export function clampInt(v, lo, hi) {
  const x = Number.isFinite(Number(v)) ? Math.round(Number(v)) : lo
  return Math.max(lo, Math.min(hi, x))
}
export function clampN(n) {
  return Number(n) === 2 ? 2 : 3
}
export function clampGm(v) {
  const x = Number(v)
  let best = GM_LIST[0]
  let d = Infinity
  for (const g of GM_LIST) {
    const dd = Math.abs(g - x)
    if (dd < d - EPS) { d = dd; best = g }
  }
  return best
}
export function clampH(hCm) {
  const x = Number(hCm)
  if (!Number.isFinite(x) || x <= 0) return LIFT_H_CM
  return Math.min(30, Math.max(1, x))
}
export function hooksN(n) {
  return clampInt(n, HOOK_MIN, HOOK_MAX) * HOOK_N
}
/** 理想拉力（不计绳重与摩擦） */
export function idealForceN(G, gm, n) {
  const N = clampN(n)
  return (G + gm) / N
}
/** 实际拉力读数（0.1 N 估读格；理想拉力 × 1.2 在本参数集上恰好落在 0.1 N 格上） */
export function readingF(G, gm, n) {
  const ideal = idealForceN(G, gm, n)
  return Math.round(ideal * (1 + ROPE_K) * 100 + EPS) / 100
}

/**
 * 滑轮组一次测量（或 Tab1 扫描的一行）的完整口径
 * @param {{n?:number, gh?:number, gm?:number, hCm?:number}} cfg gh = 钩码个数（1–6）；gm = 动滑轮重（0.5/1.0/1.5 N）；hCm = 钩码上升高度 cm
 */
export function pulleyState({ n = 3, gh = 2, gm = 0.5, hCm = LIFT_H_CM } = {}) {
  const N = clampN(n)
  const GH = clampInt(gh, HOOK_MIN, HOOK_MAX)
  const GM = clampGm(gm)
  const H = clampH(hCm)
  const G = Math.round(GH * HOOK_N * 100) / 100
  const Fideal = Math.round(idealForceN(G, GM, N) * 1000) / 1000
  const F = readingF(G, GM, N)
  const hM = H / 100
  const sCm = N * H
  const sM = sCm / 100
  const WUseful = Math.round(G * hM * 1e6) / 1e6
  const WTotal = Math.round(F * sM * 1e6) / 1e6
  const WExtra = Math.round((WTotal - WUseful) * 1e6) / 1e6
  const eta = WTotal > EPS ? WUseful / WTotal : 0
  const etaG = G > EPS ? G / (N * F) : 0 // 与 eta 等价：η = G/(nF)
  return {
    n: N, gh: GH, gm: GM, G, Fideal, F, hCm: H, sCm, hM, sM,
    WUseful, WTotal, WExtra, eta, etaG, inRange: F <= SCALE_MAX_N + EPS,
    ratio: G > EPS ? F / G : 0,
  }
}

/* ---------------- 记录表 ---------------- */
export function trialKey({ n, gh, gm } = {}) {
  return `${clampN(n)}|${clampInt(gh, HOOK_MIN, HOOK_MAX)}|${clampGm(gm)}`
}

export function makeRecord(cfg = {}) {
  const st = pulleyState(cfg)
  const key = trialKey(st)
  return {
    key, n: st.n, gh: st.gh, gm: st.gm,
    G: st.G, F: st.F, hCm: st.hCm, sCm: st.sCm,
    WUseful: st.WUseful, WTotal: st.WTotal, WExtra: st.WExtra, eta: st.eta,
    ok: st.inRange,
    text: `${st.n} 段 · ${st.gh} 个钩码 G ${st.G.toFixed(1)} N · G动 ${st.gm.toFixed(1)} N → F ${st.F.toFixed(1)} N`,
  }
}

export function findRecord(records, key) {
  return (records || []).find((r) => r && r.key === key && r.ok) || null
}

/**
 * 结论闸门：
 *  - 有效数据 ≥ 3 组；
 *  - 比较物重（控制变量）：存在同绕法 n、同动滑轮重 G动 但钩码个数不同的两组；
 *  - 比较动滑轮重（控制变量）：存在同绕法 n、同钩码个数但 G动 不同的两组。
 */
export function concludePulley(records = []) {
  const valid = (records || []).filter((r) => r && r.ok)
  const k = valid.length
  let hasG = false
  let hasGm = false
  for (let i = 0; i < k; i += 1) {
    for (let j = i + 1; j < k; j += 1) {
      const a = valid[i]
      const b = valid[j]
      if (a.n === b.n && a.gm === b.gm && a.gh !== b.gh) hasG = true
      if (a.n === b.n && a.gh === b.gh && a.gm !== b.gm) hasGm = true
    }
  }
  const done = k >= 3 && hasG && hasGm
  let hint = ''
  if (k < 3) hint = `还差 ${3 - k} 组数据`
  else if (!hasG) hint = '还没比较物重：绕法和动滑轮不变，换一次钩码个数再测'
  else if (!hasGm) hint = '还没比较动滑轮重：钩码个数不变，换用另一个动滑轮再测'
  const okText = done ? `已记录 ${k} 组数据：物重越大 η 越高，动滑轮越重 η 越低` : ''
  const lines = done
    ? [
      '① 同一滑轮组（n、G动 相同）：物重越大，机械效率越高（额外功里克服动滑轮重的那份基本不变）。',
      '② 提升同一重物：动滑轮越重（G动 越大），机械效率越低。',
      '③ η = W有/W总 = Gh/(Fs) = G/(nF) < 100%；本模型换绕法（n = 2 ↔ 3）η 相同，与提升高度 h 无关。',
    ]
    : []
  return { done, valid: k, total: (records || []).length, hasG, hasGm, hint, okText, lines }
}

/* ---------------- 格式化 ---------------- */
export function fmtN(v, d = 1) { return `${(Number(v) || 0).toFixed(d)} N` }
export function fmtCm(v, d = 1) { return `${(Number(v) || 0).toFixed(d)} cm` }
export function fmtJ(v) {
  const r = Math.round((Number(v) || 0) * 1000) / 1000
  const two = Math.abs(r * 100 - Math.round(r * 100)) < 1e-6
  return `${two ? r.toFixed(2) : r.toFixed(3)} J`
}
export function fmtPct(eta) { return `${((Number(eta) || 0) * 100).toFixed(1)}%` }