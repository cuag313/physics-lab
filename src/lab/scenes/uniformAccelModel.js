/**
 * uniformAccelModel.js — 研究匀变速直线运动（高中力学 · 必修一）物理口径唯一来源
 *
 * 实验：打点计时器（50 Hz 交流电，打点周期 T0 = 0.02 s）+ 带滑轮长木板 + 小车 + 纸带 + 钩码。
 * 每 5 个打点取 1 个计数点 → 相邻计数点时间间隔 T = 5 × 0.02 = 0.1 s。
 * 口径：小车（含车上砝码）总质量 M = 1.0 kg，每只钩码 50 g（g 取 10 N/kg → 0.5 N/只），
 *       忽略摩擦、滑轮与纸带阻力：F = n × 0.5 N，a = F / M = 0.5n m/s²。
 *       释放小车时初速度 v0 = 0.20 m/s（纸带上第 1 个计数点 O 为计时起点）。
 * 纸带：7 个计数点 O A B C D E F，6 段位移 s1..s6，d_k = 计数点 k 到 O 的距离。
 */

export const FREQ_HZ = 50
export const T_RAW = 1 / FREQ_HZ // 0.02 s 打点周期
export const COUNT_STEP = 5 // 每 5 个点取 1 个计数点
export const T_COUNT = COUNT_STEP / FREQ_HZ // 0.1 s 计数点周期
export const G_ACC = 10
export const CAR_MASS_KG = 1.0 // 小车 + 车上砝码总质量
export const HOOK_G = 50 // 每只钩码质量 g
export const HOOK_N = (HOOK_G / 1000) * G_ACC // 0.5 N
export const HOOKS_LIST = [1, 2, 3]
export const HOOKS_MIN = 1
export const HOOKS_MAX = 3
export const V0_RELEASE = 0.2 // 释放时初速度 m/s
export const N_POINTS = 7 // 计数点 O..F
export const N_SEG = 6 // s1..s6
const POINT_NAMES = ['O', 'A', 'B', 'C', 'D', 'E', 'F']

export function pointName(k) { return POINT_NAMES[k] || '?' }
export function clampHooks(n) {
  const v = Math.round(Number(n))
  if (!Number.isFinite(v)) return HOOKS_LIST[0]
  return Math.max(HOOKS_MIN, Math.min(HOOKS_MAX, v))
}

/** 单个钩码数下的运动参数 */
export function motionParams(hooks) {
  const h = clampHooks(hooks)
  const F = h * HOOK_N
  const a = F / CAR_MASS_KG
  return { hooks: h, F, a, v0: V0_RELEASE, T: T_COUNT, f: FREQ_HZ, countStep: COUNT_STEP }
}

/** 计数点 k（0..6）的时刻与位置（相对 O 的位移，m） */
export function pointPos({ hooks, k }) {
  const { v0, a } = motionParams(hooks)
  const t = k * T_COUNT
  return v0 * t + 0.5 * a * t * t
}

/** 纸带数据：s[0..5] 六段位移（m），d[0..6] 各计数点到 O 的距离（m，d[0]=0） */
export function tapeData(hooks) {
  const p = motionParams(hooks)
  const d = []
  for (let k = 0; k < N_POINTS; k += 1) d.push(pointPos({ hooks, k }))
  const s = []
  for (let i = 0; i < N_SEG; i += 1) s.push(d[i + 1] - d[i])
  return { ...p, d, s, total: d[N_POINTS - 1] }
}

/** 原始打点（50 Hz）：返回打点时刻 t 与位置 x（m）—— 用于纸带上密集点迹 */
export function rawDots(hooks, tMax) {
  const { v0, a } = motionParams(hooks)
  const out = []
  const n = Math.floor(tMax / T_RAW + 1e-9)
  for (let i = 0; i <= n; i += 1) {
    const t = i * T_RAW
    out.push({ t, x: v0 * t + 0.5 * a * t * t, counting: i % COUNT_STEP === 0 })
  }
  return out
}

/** 某计数点 k（1..5，即 A..E；O=0、F=6 是端点，不能当中间时刻）的瞬时速度：
 *  v_k = (s_k + s_{k+1}) / (2T) = (d_{k+1} − d_{k−1}) / (2T)
 *  2 只钩码：v_A..v_E = 0.30/0.40/0.50/0.60/0.70 m/s；v_D = 0.60 m/s 来自 s4+s5（C→E 的中间时刻）。 */
export function pointVelocity({ hooks, k }) {
  if (k < 1 || k > N_POINTS - 2) return null
  const { d, T } = tapeData(hooks)
  return (d[k + 1] - d[k - 1]) / (2 * T)
}

/** 逐差法：Δs_i = s_{i+1} − s_i（应均为 aT²） */
export function successiveDiffs(hooks) {
  const { s } = tapeData(hooks)
  const out = []
  for (let i = 0; i < N_SEG - 1; i += 1) out.push(s[i + 1] - s[i])
  return out
}

/** 逐差法求加速度：a = [(s4+s5+s6) − (s1+s2+s3)] / (3T)² */
export function accelByDiff(hooks) {
  const { s, T } = tapeData(hooks)
  return ((s[3] + s[4] + s[5]) - (s[0] + s[1] + s[2])) / (3 * T) ** 2
}

/** v-t 图数据：计数点 A..F（k=1..5 可求瞬时速度，加上 O 点 t=0 的 v0 由模型给出） */
export function vtPoints(hooks) {
  const p = motionParams(hooks)
  const out = [{ k: 0, t: 0, v: p.v0, measured: false }]
  for (let k = 1; k <= N_POINTS - 2; k += 1) {
    out.push({ k, t: k * T_COUNT, v: pointVelocity({ hooks, k }), measured: true })
  }
  return out
}

/* ---------------- 格式化 ---------------- */
export function fmtCm(m, digits = 2) { return `${(m * 100).toFixed(digits)} cm` }
export function fmtM(m, digits = 2) { return `${m.toFixed(digits)} m` }
export function fmtV(v, digits = 2) { return `${v.toFixed(digits)} m/s` }
export function fmtCmS(v) { return `${(v * 100).toFixed(1)} cm/s` }
export function fmtA(a, digits = 2) { return `${a.toFixed(digits)} m/s²` }
export function fmtT(t, digits = 3) { return `${t.toFixed(digits)} s` }

/* ---------------- 记录与结论闸门 ---------------- */
export function trialKey({ hooks }) { return String(clampHooks(hooks)) }

export function makeRecord(hooks) {
  const h = clampHooks(hooks)
  const p = motionParams(h)
  const t = tapeData(h)
  const vD = pointVelocity({ hooks: h, k: 4 }) // D 点：C→E 的中间时刻，v_D = (s4+s5)/(2T)
  const aDiff = accelByDiff(h)
  const text = `${h} 只钩码 · F = ${p.F.toFixed(1)} N → a = ${aDiff.toFixed(2)} m/s² · v_D = ${vD.toFixed(2)} m/s`
  return {
    key: trialKey({ hooks: h }), hooks: h, F: p.F, a: aDiff, aModel: p.a, vD,
    s: t.s.slice(), d: t.d.slice(), diffs: successiveDiffs(h), text,
  }
}
export function findRecord(records, cfg) {
  const k = trialKey(cfg)
  return (records || []).find((r) => r.key === k) || null
}

/**
 * 结论闸门（Tab2）：有效记录（已由逐差法算出 a 并记录）≥ 2 组，且钩码数不同（a 不同）→ done。
 * 返回 { valid, hooksSet, hasCompare, done, hint, okText, lines }
 */
export function concludeUniform(records) {
  const recs = (records || []).filter((r) => r && typeof r.a === 'number' && Number.isFinite(r.a))
  const hooksSet = new Set(recs.map((r) => r.hooks))
  const valid = recs.length
  const hasCompare = hooksSet.size >= 2
  const done = valid >= 2 && hasCompare
  let hint = ''
  if (!done) {
    if (valid === 0) hint = '还没有记录：先在纸带上取计数点，用逐差法算出加速度并点「记录这组数据」。'
    else if (!hasCompare) hint = `已有 ${valid} 组记录，但钩码数相同：换用不同个数的钩码重新打一条纸带，算出新的加速度再记录。`
    else hint = `已有 ${valid} 组记录，还差 ${Math.max(0, 2 - valid)} 组。`
  }
  const sorted = recs.slice().sort((x, y) => x.hooks - y.hooks)
  const lines = []
  if (done) {
    const first = sorted[0]
    const last = sorted[sorted.length - 1]
    lines.push(`同一纸带 6 段位移之差 Δs = s₂−s₁ = … = ${fmtCm(last.diffs[0], 2)} 恒定 → 小车做匀加速直线运动`)
    lines.push(`逐差法：a = [(s₄+s₅+s₆) − (s₁+s₂+s₃)] / (3T)² = ${fmtA(last.a)}（T = 0.1 s）`)
    lines.push(`v-t 图像是一条倾斜直线，斜率 = 加速度 a = ${fmtA(last.a)}`)
    lines.push(`钩码 ${first.hooks} 只 → ${last.hooks} 只：a 由 ${fmtA(first.a)} 变为 ${fmtA(last.a)} —— 拉力越大，加速度越大`)
  }
  return { valid, hooksSet, hasCompare, done, hint, okText: '结论：匀变速直线运动规律已亲手验证！', lines }
}