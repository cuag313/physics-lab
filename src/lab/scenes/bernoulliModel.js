/**
 * bernoulliModel.js — 流体压强与流速关系（伯努利原理）物理模型 · 口径唯一来源
 *
 * 初中八年级：在气体和液体中，流速越大的位置，压强越小。
 * 三个子实验台共用本文件的常数、公式与格式化函数（Tab1 演示 / Tab2 实验台同源）：
 *
 *  A 变截面管道（水流 · 理想液体）
 *     连续性：A₁v₁ = A₂v₂                       （不可压缩）
 *     伯努利：p₁ + ½ρv₁² = p₂ + ½ρv₂²           （同一水平管，h₁ = h₂）
 *     总水头：H = h + v²/(2g) 恒定（高位水箱水面高出管中心线 H = 55 cm，不计能量损失）
 *     竖直测压管读数（表压头）：h₁ = H − v₁²/(2g)，h₂ = H − v₂²/(2g)，p = ρgh
 *     粗段内径 D₁ = 40 mm；细段内径 D₂ = 30 / 20 / 16 mm → A₁/A₂ = 1.78 / 4 / 6.25
 *
 *  B 机翼升力（风洞 + 托盘秤 · 理想薄翼模型）
 *     机翼：翼展 25 cm × 弦长 10 cm → S = 0.025 m²；质量 0.25 kg → G = 2.5 N（g = 10 N/kg）
 *     升力系数（失速前薄翼理论）：C_L = 2π·sin(α + α₀)
 *       上凸下平：α₀ = 2°（弯度使零升迎角为 −2°）；对称翼（平板）：α₀ = 0
 *     动压 q = ½ρv∞²；上下压强差 Δp = q·C_L；升力 F = Δp·S；托盘秤示数 N = G − F（≥ 0）
 *
 *  C 吹纸实验（气体 · 射流）
 *     纸间射流静压比外侧静止大气低 Δp = ½ρv²（总压 ≈ 外侧大气压）
 *     两张纸各 10 cm × 20 cm → 单面面积 S = 0.02 m²；单张纸内外压力差 F = Δp·S
 *
 * 气体密度 ρ空气 = 1.225 kg/m³（15 ℃、1 标准大气压）；水 ρ水 = 1000 kg/m³；g = 10 N/kg（初中口径）。
 */

export const RHO_AIR = 1.225 // kg/m³（15 ℃、1 标准大气压）
export const RHO_WATER = 1000 // kg/m³
export const G_ACC = 10 // N/kg（初中口径，全场景统一）
export const STD_ATM_PA = 101325 // Pa

/* ==================== 通用小工具 ==================== */
function roundTo(v, step) {
  return Math.round(v / step) * step
}

/* ==================== A 变截面管道（水流） ==================== */
export const PIPE_D1_MM = 40
export const PIPE_D2_OPTIONS = [30, 20, 16]
export const PIPE_D2_DEFAULT = 20
export const PIPE_V1_MIN = 0.2
export const PIPE_V1_MAX = 0.5
export const PIPE_V1_STEP = 0.05
export const PIPE_V1_DEFAULT = 0.4
export const PIPE_HEAD_M = 0.55 // 总水头 H：高位水箱水面高出管中心线 55 cm
export const PIPE_HEAD_CM = PIPE_HEAD_M * 100

export const PIPE_AREA1_M2 = Math.PI * (PIPE_D1_MM / 2000) ** 2 // 1.256637e-3 m²
export const PIPE_AREA1_CM2 = PIPE_AREA1_M2 * 1e4 // 12.566 cm²

export function clampPipeV1(v) {
  const n = Number(v)
  if (!Number.isFinite(n)) return PIPE_V1_DEFAULT
  return Math.min(PIPE_V1_MAX, Math.max(PIPE_V1_MIN, Math.round(roundTo(n, PIPE_V1_STEP) * 1000) / 1000))
}

export function clampPipeD2(mm) {
  const n = Number(mm)
  if (!Number.isFinite(n)) return PIPE_D2_DEFAULT
  let best = PIPE_D2_OPTIONS[0]
  for (const d of PIPE_D2_OPTIONS) if (Math.abs(d - n) < Math.abs(best - n)) best = d
  return best
}

export function pipeArea2M2(d2Mm = PIPE_D2_DEFAULT) {
  return Math.PI * (clampPipeD2(d2Mm) / 2000) ** 2
}

export function pipeArea2Cm2(d2Mm = PIPE_D2_DEFAULT) {
  return pipeArea2M2(d2Mm) * 1e4
}

/** 面积比 k = A₁/A₂ = (D₁/D₂)² = v₂/v₁ */
export function pipeAreaRatio(d2Mm = PIPE_D2_DEFAULT) {
  const d2 = clampPipeD2(d2Mm)
  return (PIPE_D1_MM / d2) ** 2
}

/**
 * 管道状态（理想液体、水平管、总水头 H 恒定）
 * 返回：v₁/v₂ (m/s)、A₁/A₂ (cm²)、k = A₁/A₂、Q (L/s)、h₁/h₂ (cm)、Δh (cm)、p₁/p₂ (Pa 表压)、Δp (Pa)
 */
export function pipeState({ v1 = PIPE_V1_DEFAULT, d2Mm = PIPE_D2_DEFAULT } = {}) {
  const v1c = clampPipeV1(v1)
  const d2 = clampPipeD2(d2Mm)
  const k = pipeAreaRatio(d2)
  const a1 = PIPE_AREA1_M2
  const a2 = pipeArea2M2(d2)
  const v2 = v1c * k
  const qM3s = a1 * v1c
  const h1M = PIPE_HEAD_M - (v1c * v1c) / (2 * G_ACC)
  const h2M = PIPE_HEAD_M - (v2 * v2) / (2 * G_ACC)
  const h1Cm = h1M * 100
  const h2Cm = h2M * 100
  const deltaHCm = h1Cm - h2Cm
  const p1Pa = RHO_WATER * G_ACC * h1M
  const p2Pa = RHO_WATER * G_ACC * h2M
  const deltaPPa = p1Pa - p2Pa
  return {
    v1: v1c,
    v2,
    d1Mm: PIPE_D1_MM,
    d2Mm: d2,
    k,
    a1Cm2: a1 * 1e4,
    a2Cm2: a2 * 1e4,
    qLps: qM3s * 1000,
    h1Cm,
    h2Cm,
    deltaHCm,
    p1Pa,
    p2Pa,
    deltaPPa,
    dynamic1Pa: 0.5 * RHO_WATER * v1c * v1c,
    dynamic2Pa: 0.5 * RHO_WATER * v2 * v2,
    headEqOk: Math.abs(p1Pa + 0.5 * RHO_WATER * v1c * v1c - RHO_WATER * G_ACC * PIPE_HEAD_M) < 1e-6,
    positiveHead: h2Cm > 0,
  }
}

/* ==================== B 机翼升力（风洞 + 托盘秤） ==================== */
export const WING_SPAN_M = 0.25 // 翼展 25 cm
export const WING_CHORD_M = 0.1 // 弦长 10 cm
export const WING_AREA_M2 = WING_SPAN_M * WING_CHORD_M // 0.025 m²
export const WING_AREA_CM2 = WING_AREA_M2 * 1e4 // 250 cm²
export const WING_MASS_KG = 0.25 // 机翼模型质量 250 g（含骨架与支脚）
export const WING_WEIGHT_N = WING_MASS_KG * G_ACC // 2.5 N
export const WING_V_MIN = 0
export const WING_V_MAX = 12
export const WING_V_STEP = 1
export const WING_V_DEFAULT = 8
export const WING_ALPHAS = [0, 4, 8] // 迎角档位（°），失速前
export const WING_ALPHA_DEFAULT = 4
export const WING_TYPES = [
  { id: 'cambered', name: '上凸下平机翼', short: '上凸下平', alpha0Deg: 2 },
  { id: 'sym', name: '对称翼（平板）', short: '对称翼', alpha0Deg: 0 },
]
export const WING_TYPE_DEFAULT = 'cambered'

export function wingTypeOf(id) {
  return WING_TYPES.find((t) => t.id === id) || WING_TYPES[0]
}

export function clampWingV(v) {
  const n = Number(v)
  if (!Number.isFinite(n)) return WING_V_DEFAULT
  return Math.min(WING_V_MAX, Math.max(WING_V_MIN, Math.round(n / WING_V_STEP) * WING_V_STEP))
}

export function clampWingAlpha(a) {
  const n = Number(a)
  if (!Number.isFinite(n)) return WING_ALPHA_DEFAULT
  let best = WING_ALPHAS[0]
  for (const x of WING_ALPHAS) if (Math.abs(x - n) < Math.abs(best - n)) best = x
  return best
}

/** 理想薄翼模型升力系数：C_L = 2π·sin(α + α₀)（α 化为弧度；α₀ 为弯度对应的零升迎角反向偏移） */
export function liftCoeff(typeId = WING_TYPE_DEFAULT, alphaDeg = WING_ALPHA_DEFAULT) {
  const t = wingTypeOf(typeId)
  const a = clampWingAlpha(alphaDeg)
  return 2 * Math.PI * Math.sin(((a + t.alpha0Deg) * Math.PI) / 180)
}

/** 机翼状态：风速 v、迎角 α、翼型 → 动压 q、压强差 Δp、升力 F、托盘秤示数 N、等效水柱 Δh */
export function wingState({ v = WING_V_DEFAULT, alphaDeg = WING_ALPHA_DEFAULT, typeId = WING_TYPE_DEFAULT } = {}) {
  const vc = clampWingV(v)
  const alpha = clampWingAlpha(alphaDeg)
  const t = wingTypeOf(typeId)
  const cl = liftCoeff(t.id, alpha)
  const qPa = 0.5 * RHO_AIR * vc * vc
  const deltaPPa = qPa * cl
  const liftN = deltaPPa * WING_AREA_M2
  const weightN = WING_WEIGHT_N
  const scaleRawN = weightN - liftN
  const lifted = scaleRawN < -1e-9 // 理想模型：升力 > 重力会离盘（本台参数范围内不会出现）
  const deltaHMm = (deltaPPa / (RHO_WATER * G_ACC)) * 1000
  return {
    v: vc,
    alphaDeg: alpha,
    typeId: t.id,
    typeName: t.name,
    cl,
    qPa,
    deltaPPa,
    liftN,
    weightN,
    scaleN: Math.max(0, scaleRawN),
    lifted,
    deltaHMm,
    areaM2: WING_AREA_M2,
  }
}

/* ==================== C 吹纸实验（气体射流） ==================== */
export const PAPER_W_M = 0.1
export const PAPER_H_M = 0.2
export const PAPER_AREA_M2 = PAPER_W_M * PAPER_H_M // 0.02 m²
export const PAPER_GAP0_CM = 4.0 // 两张纸自然下垂时的间距（上端固定处，cm）
export const PAPER_V_MIN = 0
export const PAPER_V_MAX = 16
export const PAPER_V_STEP = 1
export const PAPER_V_DEFAULT = 10
export const PAPER_DELTA_P_MAX = 0.5 * RHO_AIR * PAPER_V_MAX * PAPER_V_MAX // 156.8 Pa

export function clampPaperV(v) {
  const n = Number(v)
  if (!Number.isFinite(n)) return PAPER_V_DEFAULT
  return Math.min(PAPER_V_MAX, Math.max(PAPER_V_MIN, Math.round(n / PAPER_V_STEP) * PAPER_V_STEP))
}

/**
 * 吹纸状态：纸间风速 v (m/s) → 纸间压强降低 Δp = ½ρv² (Pa)
 * pInPa = p₀ − Δp（纸间静压）；forceN = Δp·S（单张纸内外压力差，S = 0.02 m²）
 * closeFrac 仅用于「靠拢程度」示意（0..1 线性对应 Δp 上限），不代表定量位移。
 */
export function paperState({ v = PAPER_V_DEFAULT } = {}) {
  const vc = clampPaperV(v)
  const deltaPPa = 0.5 * RHO_AIR * vc * vc
  const forceN = deltaPPa * PAPER_AREA_M2
  const deltaHMm = (deltaPPa / (RHO_WATER * G_ACC)) * 1000
  return {
    v: vc,
    deltaPPa,
    pOutPa: STD_ATM_PA,
    pInPa: STD_ATM_PA - deltaPPa,
    forceN,
    deltaHMm,
    closeFrac: Math.min(1, Math.max(0, deltaPPa / PAPER_DELTA_P_MAX)),
  }
}

/* ==================== 格式化 ==================== */
export function formatSpeed(v, digits = 2) {
  if (v == null || !Number.isFinite(v)) return '—'
  return `${v.toFixed(digits)} m/s`
}

export function formatRatioNum(r, digits = 2) {
  if (r == null || !Number.isFinite(r)) return '—'
  const x = Math.round(r * 10 ** digits) / 10 ** digits
  return Number.isInteger(x) ? x.toFixed(0) : x.toFixed(digits)
}

export function formatHeadCm(cm, digits = 1) {
  if (cm == null || !Number.isFinite(cm)) return '—'
  return `${cm.toFixed(digits)} cm`
}

export function formatPa(pa) {
  if (pa == null || !Number.isFinite(pa)) return '—'
  return `${pa.toFixed(0)} Pa`
}

export function formatQ(qLps) {
  if (qLps == null || !Number.isFinite(qLps)) return '—'
  return `${qLps.toFixed(2)} L/s`
}

export function formatAreaCm2(a) {
  if (a == null || !Number.isFinite(a)) return '—'
  return `${a.toFixed(2)} cm²`
}

export function formatCl(cl) {
  if (cl == null || !Number.isFinite(cl)) return '—'
  return cl.toFixed(3)
}

export function formatForceN(f) {
  if (f == null || !Number.isFinite(f)) return '—'
  return `${f.toFixed(2)} N`
}

export function formatMmWater(mm) {
  if (mm == null || !Number.isFinite(mm)) return '—'
  return `${mm.toFixed(1)} mm`
}

export function formatKpa1(pa) {
  if (pa == null || !Number.isFinite(pa)) return '—'
  return `${(pa / 1000).toFixed(2)} kPa`
}

/* ==================== 记录与结论：A 管道 ==================== */
export function pipeKey(v1, d2Mm) {
  return `${clampPipeV1(v1)}|${clampPipeD2(d2Mm)}`
}

export function makePipeRecord(opts = {}) {
  const st = pipeState(opts)
  return {
    key: pipeKey(st.v1, st.d2Mm),
    v1: st.v1,
    d2Mm: st.d2Mm,
    k: st.k,
    v2: st.v2,
    h1Cm: st.h1Cm,
    h2Cm: st.h2Cm,
    deltaHCm: st.deltaHCm,
    p1Pa: st.p1Pa,
    p2Pa: st.p2Pa,
    deltaPPa: st.deltaPPa,
    qLps: st.qLps,
  }
}

export function findPipeRecord(records, v1, d2Mm) {
  const k = pipeKey(v1, d2Mm)
  return (records || []).find((r) => r.key === k) || null
}

export const PIPE_THIN_TEXT = '同一细管、只改流速：v₂/v₁ = A₁/A₂ 不变；流速越大，细处液柱越矮（压强越小）'
export const PIPE_AREA_TEXT = '同一粗段流速：细管越细（A₂ 越小）→ v₂ 越大 → 细处液柱越矮、Δh 越大'
export const PIPE_SUMMARY_TEXT = 'A₁v₁ = A₂v₂：截面小处流速大；p₁ + ½ρv₁² = p₂ + ½ρv₂²：流速大处压强小（h = p/ρg）。'

export function concludePipe(records = []) {
  const list = (Array.isArray(records) ? records : []).map((r) => ({ ...r, ...pipeState({ v1: r.v1, d2Mm: r.d2Mm }) }))
  const eps = 1e-6

  // ① 同一细管（同一 k）、≥2 个不同 v₁：v₂/v₁ = k 恒定、h₂ < h₁、Δh 随 v₁ 严格增大
  let thinOk = false
  const byD2 = new Map()
  for (const r of list) {
    if (!byD2.has(r.d2Mm)) byD2.set(r.d2Mm, [])
    byD2.get(r.d2Mm).push(r)
  }
  for (const arr of byD2.values()) {
    const u = [...new Map(arr.map((r) => [r.v1, r])).values()].sort((a, b) => a.v1 - b.v1)
    if (u.length < 2) continue
    const ratioOk = u.every((r) => Math.abs(r.v2 / r.v1 - r.k) < 1e-6)
    const lower = u.every((r) => r.h2Cm < r.h1Cm - eps)
    const inc = u.every((r, i) => i === 0 || r.deltaHCm > u[i - 1].deltaHCm + eps)
    if (ratioOk && lower && inc) thinOk = true
  }

  // ② 同一 v₁、≥2 种细管：D₂ 越小（k 越大）→ v₂ 越大、h₂ 越低、Δh 越大
  let areaOk = false
  const byV1 = new Map()
  for (const r of list) {
    if (!byV1.has(r.v1)) byV1.set(r.v1, [])
    byV1.get(r.v1).push(r)
  }
  for (const arr of byV1.values()) {
    const u = [...new Map(arr.map((r) => [r.d2Mm, r])).values()].sort((a, b) => b.d2Mm - a.d2Mm) // D₂ 由大到小 → k 由小到大
    if (u.length < 2) continue
    const kInc = u.every((r, i) => i === 0 || r.k > u[i - 1].k + eps)
    const vInc = u.every((r, i) => i === 0 || r.v2 > u[i - 1].v2 + eps)
    const hDec = u.every((r, i) => i === 0 || r.h2Cm < u[i - 1].h2Cm - eps)
    const dhInc = u.every((r, i) => i === 0 || r.deltaHCm > u[i - 1].deltaHCm + eps)
    if (kInc && vInc && hDec && dhInc) areaOk = true
  }

  let hint = ''
  if (!thinOk) hint = '还缺「同一细管、改变流速」的对比：固定细管（如 Ø20 mm），记录 2 组以上不同 v₁'
  else if (!areaOk) hint = '还缺「同一流速、换细管」的对比：保持 v₁ 不变，换 2 种以上细管（Ø30 / Ø20 / Ø16 mm）各记录一组'

  return {
    thinOk,
    areaOk,
    done: thinOk && areaOk,
    thinText: PIPE_THIN_TEXT,
    areaText: PIPE_AREA_TEXT,
    summary: PIPE_SUMMARY_TEXT,
    hint,
  }
}

/* ==================== 记录与结论：B 机翼 ==================== */
export function wingKey(v, alphaDeg, typeId) {
  return `${clampWingV(v)}|${clampWingAlpha(alphaDeg)}|${wingTypeOf(typeId).id}`
}

export function makeWingRecord(opts = {}) {
  const st = wingState(opts)
  return {
    key: wingKey(st.v, st.alphaDeg, st.typeId),
    v: st.v,
    alphaDeg: st.alphaDeg,
    typeId: st.typeId,
    typeName: st.typeName,
    cl: st.cl,
    deltaPPa: st.deltaPPa,
    liftN: st.liftN,
    scaleN: st.scaleN,
    deltaHMm: st.deltaHMm,
  }
}

export function findWingRecord(records, v, alphaDeg, typeId) {
  const k = wingKey(v, alphaDeg, typeId)
  return (records || []).find((r) => r.key === k) || null
}

export const WING_SPEED_TEXT = '同一机翼、同一迎角：风速越大升力越大，且风速 ×2 → 升力 ×4（F ∝ v²）'
export const WING_ALPHA_TEXT = '同一风速：迎角越大（0° → 4° → 8°），升力系数 C_L 越大 → 升力越大'
export const WING_SHAPE_TEXT = '同一风速、同一迎角：上凸下平机翼的升力大于对称翼（0° 迎角时对称翼升力为 0）'
export const WING_SUMMARY_TEXT = 'F = Δp·S = ½ρv∞²·S·C_L：上方流速大、压强小，下方流速小、压强大 → 向上的升力（理想薄翼模型）。'

export function concludeWing(records = []) {
  const list = (Array.isArray(records) ? records : []).map((r) => ({ ...r, ...wingState({ v: r.v, alphaDeg: r.alphaDeg, typeId: r.typeId }) }))
  const eps = 1e-9

  // ① 风速（同一翼型、同一迎角、≥2 个不同风速 > 0）：F 严格增大且 F/v² 恒定
  let speedOk = false
  const byCond = new Map()
  for (const r of list) {
    const g = `${r.typeId}|${r.alphaDeg}`
    if (!byCond.has(g)) byCond.set(g, [])
    byCond.get(g).push(r)
  }
  for (const arr of byCond.values()) {
    const u = [...new Map(arr.map((r) => [r.v, r])).values()].filter((r) => r.v > 0).sort((a, b) => a.v - b.v)
    if (u.length < 2) continue
    const inc = u.every((r, i) => i === 0 || r.liftN > u[i - 1].liftN + eps)
    const k0 = u[0].liftN / (u[0].v * u[0].v)
    const prop = u.every((r) => Math.abs(r.liftN / (r.v * r.v) - k0) < 1e-9)
    if (inc && prop) speedOk = true
  }

  // ② 迎角（同一翼型、同一风速 > 0、≥2 个不同迎角）：α 越大 F 越大
  let alphaOk = false
  const byVA = new Map()
  for (const r of list) {
    if (r.v <= 0) continue
    const g = `${r.typeId}|${r.v}`
    if (!byVA.has(g)) byVA.set(g, [])
    byVA.get(g).push(r)
  }
  for (const arr of byVA.values()) {
    const u = [...new Map(arr.map((r) => [r.alphaDeg, r])).values()].sort((a, b) => a.alphaDeg - b.alphaDeg)
    if (u.length >= 2 && u.every((r, i) => i === 0 || r.liftN > u[i - 1].liftN + eps)) alphaOk = true
  }

  // ③ 翼型（同一风速、同一迎角，上凸下平与对称翼都记录）：上凸下平升力更大
  let shapeOk = false
  const byVA2 = new Map()
  for (const r of list) {
    const g = `${r.v}|${r.alphaDeg}`
    if (!byVA2.has(g)) byVA2.set(g, [])
    byVA2.get(g).push(r)
  }
  for (const arr of byVA2.values()) {
    const cam = arr.find((r) => r.typeId === 'cambered')
    const sym = arr.find((r) => r.typeId === 'sym')
    if (cam && sym && cam.liftN > sym.liftN + eps) shapeOk = true
  }

  let hint = ''
  if (!speedOk) hint = '还缺「风速」的对比：同一机翼、同一迎角，记录 2 组以上不同风速（如 4 / 8 / 12 m/s）'
  else if (!alphaOk) hint = '还缺「迎角」的对比：保持风速、翼型不变，记录 2 种以上迎角（0° / 4° / 8°）'
  else if (!shapeOk) hint = '还缺「翼型」的对比：保持风速、迎角不变，再换「对称翼（平板）」记录一组，与上凸下平比较'

  return {
    speedOk,
    alphaOk,
    shapeOk,
    done: speedOk && alphaOk && shapeOk,
    speedText: WING_SPEED_TEXT,
    alphaText: WING_ALPHA_TEXT,
    shapeText: WING_SHAPE_TEXT,
    summary: WING_SUMMARY_TEXT,
    hint,
  }
}

/* ==================== 记录与结论：C 吹纸 ==================== */
export function paperKey(v) {
  return `${clampPaperV(v)}`
}

export function makePaperRecord(opts = {}) {
  const st = paperState(opts)
  return {
    key: paperKey(st.v),
    v: st.v,
    deltaPPa: st.deltaPPa,
    pInPa: st.pInPa,
    forceN: st.forceN,
    deltaHMm: st.deltaHMm,
  }
}

export function findPaperRecord(records, v) {
  const k = paperKey(v)
  return (records || []).find((r) => r.key === k) || null
}

export const PAPER_SPEED_TEXT = '吹气越快（纸间流速越大），纸间压强比外侧低得越多：Δp = ½ρv²，风速 ×2 → Δp ×4'
export const PAPER_SUMMARY_TEXT = '外侧空气流速小、压强大，把两张纸压向中间；每张纸受到的压力差 F = Δp·S（面积 S = 0.02 m²）。'

export function concludePaper(records = []) {
  const list = (Array.isArray(records) ? records : []).map((r) => ({ ...r, ...paperState({ v: r.v }) }))
  const eps = 1e-9
  const u = [...new Map(list.map((r) => [r.v, r])).values()].sort((a, b) => a.v - b.v)
  const positive = u.filter((r) => r.v > 0)
  const inc = positive.length >= 2 && positive.every((r, i) => i === 0 || r.deltaPPa > positive[i - 1].deltaPPa + eps)
  let squareOk = false
  if (positive.length >= 3) {
    const c0 = positive[0].deltaPPa / (positive[0].v * positive[0].v)
    squareOk = positive.every((r) => Math.abs(r.deltaPPa / (r.v * r.v) - c0) < 1e-9)
  }
  const done = positive.length >= 3 && inc && squareOk
  let hint = ''
  if (positive.length < 3) hint = `还缺数据：至少记录 3 组不同吹气风速（现 ${positive.length}/3），如 6 / 10 / 14 m/s`
  else if (!inc) hint = '记录的风速与压强差没有“越大越快”，请换不同风速重新吹气并记录'
  return {
    speedOk: done,
    done,
    speedText: PAPER_SPEED_TEXT,
    summary: PAPER_SUMMARY_TEXT,
    hint,
  }
}