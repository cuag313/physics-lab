/**
 * pascalModel.js — 帕斯卡原理（液压机）物理模型 · 口径唯一来源
 *
 * 初中八年级：加在密闭液体上的压强，能够大小不变地向各个方向传递（帕斯卡原理）。
 * 理想模型：液压油不可压缩、不计活塞自重 / 摩擦 / 油液重力，系统静止平衡时
 *   p₁ = F₁/S₁ = p₂ = F₂/S₂           → F₂/F₁ = S₂/S₁
 *   体积守恒：S₁·Δh₁ = S₂·Δh₂          → Δh₂ = Δh₁·S₁/S₂
 *   功：F₁·Δh₁ = F₂·Δh₂（省力不省功）
 *
 * 液压机教学模型口径：
 *   小活塞直径 D₁ = 3.0 cm（S₁ = π·1.5² ≈ 7.07 cm²）
 *   大活塞直径 D₂ = 6.0 / 9.0 / 12.0 cm → S₂ ≈ 28.27 / 63.62 / 113.10 cm²
 *   面积比 S₂/S₁ = 4 / 9 / 16（直径比 2 / 3 / 4 的平方）
 *   施加力 F₁ = 5–40 N（步进 5 N）；小活塞每次按下行程 Δh₁ = 4.0 cm
 */

export const SMALL_D_CM = 3.0
export const SMALL_AREA_CM2 = Math.PI * (SMALL_D_CM / 2) ** 2 // 7.068583 cm²
export const STROKE_CM = 4.0 // 小活塞每次下压行程（cm）
export const F1_MIN = 5
export const F1_MAX = 40
export const F1_STEP = 5
export const F1_DEFAULT = 20

export const BIG_CYLS = [
  { id: 'd6', dCm: 6.0, areaCm2: Math.PI * 3.0 ** 2, ratio: 4, name: '大活塞 Ø6 cm', short: 'Ø6' },
  { id: 'd9', dCm: 9.0, areaCm2: Math.PI * 4.5 ** 2, ratio: 9, name: '大活塞 Ø9 cm', short: 'Ø9' },
  { id: 'd12', dCm: 12.0, areaCm2: Math.PI * 6.0 ** 2, ratio: 16, name: '大活塞 Ø12 cm', short: 'Ø12' },
]
export const BIG_IDS = BIG_CYLS.map((b) => b.id)
export const BIG_DEFAULT = 'd9'

export function bigOf(id) {
  return BIG_CYLS.find((b) => b.id === id) || BIG_CYLS[1]
}

export function clampF1(v) {
  const n = Number(v)
  if (!Number.isFinite(n)) return F1_DEFAULT
  const stepped = Math.round(n / F1_STEP) * F1_STEP
  return Math.min(F1_MAX, Math.max(F1_MIN, stepped))
}

/** 面积比 S₂/S₁（= (D₂/D₁)²） */
export function ratioOf(dId) {
  const d = bigOf(dId).dCm
  return (d / SMALL_D_CM) ** 2
}

/** 压强 p = F₁/S₁（Pa），S₁ 由 cm² 换成 m²（1 cm² = 1e-4 m²） */
export function pressurePa(f1) {
  const f = clampF1(f1)
  return f / (SMALL_AREA_CM2 * 1e-4)
}

/** 大活塞受到的压力 F₂ = p·S₂ = F₁·(S₂/S₁)（N） */
export function outputForceN(f1, dId) {
  return clampF1(f1) * ratioOf(dId)
}

/** 每次按压大活塞升高的距离（cm / mm） */
export function strokeUpCm(dId) {
  return STROKE_CM / ratioOf(dId)
}
export function strokeUpMm(dId) {
  return strokeUpCm(dId) * 10
}

/** 功：W₁ = F₁·Δh₁（J），W₂ = F₂·Δh₂（J），理想模型下相等 */
export function workInJ(f1) {
  return clampF1(f1) * (STROKE_CM / 100)
}
export function workOutJ(f1, dId) {
  return outputForceN(f1, dId) * (strokeUpCm(dId) / 100)
}

/* ---------------- 格式化 ---------------- */
export function formatPressure(p) {
  if (p == null || !Number.isFinite(p)) return '—'
  if (Math.abs(p) < 1000) return `${p.toFixed(1)} Pa`
  return `${(p / 1000).toFixed(2)} kPa`
}
export function formatN(f) {
  if (f == null || !Number.isFinite(f)) return '—'
  const r = Math.round(f * 100) / 100
  return `${Number.isInteger(r) ? r.toFixed(0) : r.toFixed(1)} N`
}
export function formatCm(cm, digits = 1) {
  if (cm == null || !Number.isFinite(cm)) return '—'
  return `${cm.toFixed(digits)} cm`
}
export function formatMm(mm) {
  if (mm == null || !Number.isFinite(mm)) return '—'
  return `${mm.toFixed(1)} mm`
}
export function formatArea(cm2) {
  if (cm2 == null || !Number.isFinite(cm2)) return '—'
  return `${cm2.toFixed(2)} cm²`
}
export function formatRatio(r) {
  if (r == null || !Number.isFinite(r)) return '—'
  return `${Number.isInteger(r) ? r.toFixed(0) : r.toFixed(2)}`
}
export function formatJ(j) {
  if (j == null || !Number.isFinite(j)) return '—'
  return `${j.toFixed(2)} J`
}

/* ---------------- 记录 ---------------- */
export function recordKey(dId, f1) {
  return `${bigOf(dId).id}|${clampF1(f1)}`
}

export function makeRecord(dId, f1) {
  const b = bigOf(dId)
  const f = clampF1(f1)
  return {
    key: recordKey(b.id, f),
    dId: b.id,
    bigName: b.name,
    bigShort: b.short,
    dCm: b.dCm,
    f1: f,
    area1: SMALL_AREA_CM2,
    area2: b.areaCm2,
    ratio: b.ratio,
    pressurePa: pressurePa(f),
    f2: outputForceN(f, b.id),
    dh1Cm: STROKE_CM,
    dh2Cm: strokeUpCm(b.id),
    dh2Mm: strokeUpMm(b.id),
    w1: workInJ(f),
    w2: workOutJ(f, b.id),
  }
}

export function findRecord(records, dId, f1) {
  const k = recordKey(dId, f1)
  return (records || []).find((r) => r.key === k) || null
}

/* ---------------- 结论判定 ---------------- */
export const FORCE_TEXT = '密闭液体传递压强：同一装置 F₂/F₁ = S₂/S₁ 恒定，F₁ 越大 F₂ 越大'
export const AREA_TEXT = '面积比 S₂/S₁ 越大，放大倍数 F₂/F₁ 越大（直径 ×2 → 面积 ×4）'
export const DIST_TEXT = 'F₁Δh₁ = F₂Δh₂：省力但费距离，省力不省功'
export const SUMMARY_TEXT = '帕斯卡原理：加在密闭液体上的压强大小不变地向各个方向传递，p₁ = p₂，F₁/S₁ = F₂/S₂。'

export function concludeFromRecords(records = []) {
  const list = Array.isArray(records) ? records : []
  const eps = 1e-6

  // —— 压力放大：同一大活塞、≥2 个不同 F₁，F₂/F₁ = S₂/S₁ 恒定且 F₂ 随 F₁ 严格增大 ——
  let forceOk = false
  let distOk = false
  const byBig = new Map()
  for (const r of list) {
    if (!byBig.has(r.dId)) byBig.set(r.dId, [])
    byBig.get(r.dId).push(r)
  }
  const uniqF = (arr) => Array.from(new Map(arr.map((r) => [r.f1, r])).values()).sort((a, b) => a.f1 - b.f1)
  for (const arr of byBig.values()) {
    const u = uniqF(arr)
    if (u.length < 2) continue
    const ratioOk = u.every((r) => Math.abs(r.f2 / r.f1 - r.ratio) < 1e-6)
    const incOk = u.every((r, i) => i === 0 || r.f2 > u[i - 1].f2 + eps)
    if (ratioOk && incOk) forceOk = true
    const workOk = u.every((r) => Math.abs(r.w1 - r.w2) < 1e-6)
    const strokeSame = u.every((r) => Math.abs(r.dh2Cm - u[0].dh2Cm) < 1e-9)
    if (workOk && strokeSame) distOk = true
  }

  // —— 面积比：同一 F₁、≥2 种大活塞，放大倍数 = S₂/S₁ 随面积比严格增大 ——
  let areaOk = false
  const byForce = new Map()
  for (const r of list) {
    if (!byForce.has(r.f1)) byForce.set(r.f1, [])
    byForce.get(r.f1).push(r)
  }
  for (const arr of byForce.values()) {
    const u = Array.from(new Map(arr.map((r) => [r.dId, r])).values()).sort((a, b) => a.ratio - b.ratio)
    if (u.length >= 2 && u.every((r) => Math.abs(r.f2 / r.f1 - r.ratio) < 1e-6)) {
      areaOk = true
      break
    }
  }

  let hint = ''
  if (!forceOk) hint = '还缺「压力放大」的对比：同一大活塞，用 2 个以上不同 F₁（如 10 N、20 N）各压一次并记录'
  else if (!areaOk) hint = '还缺「面积比」的对比：保持 F₁ 不变，换 2 种以上大活塞（Ø6 / Ø9 / Ø12 cm）各压一次并记录'
  else if (!distOk) hint = '还缺「省力不省功」的对比：同一大活塞用 2 个以上不同 F₁ 记录，比较 F₁Δh₁ 与 F₂Δh₂'

  return {
    forceOk,
    areaOk,
    distOk,
    done: forceOk && areaOk && distOk,
    forceText: FORCE_TEXT,
    areaText: AREA_TEXT,
    distText: DIST_TEXT,
    summary: SUMMARY_TEXT,
    hint,
  }
}