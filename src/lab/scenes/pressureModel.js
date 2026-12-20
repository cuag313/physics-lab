/**
 * pressureModel.js — 「探究压力作用效果的影响因素（压强）」物理口径唯一来源
 *
 * 人教版八年级下册《压强》9.1：小桌 + 海绵 + 钩码
 *   转换法：海绵凹陷程度 → 压力作用效果（同一块海绵）
 *   控制变量法：① 压力一定，改受力面积；② 受力面积一定，改压力
 *   压强定义：p = F / S（F 用 N，S 用 m²，p 用 Pa；1 cm² = 1e-4 m²）
 *
 * 器材口径（g = 10 N/kg）：
 *   小桌：200 g → 2.0 N；桌面 8.0×8.0 cm（厚 0.6 cm）；桌腿 1.0×1.0 cm × 4.0 cm 高，4 条
 *   钩码：50 g → 0.5 N/只，最多 2 只（Ø2.6 cm × 2.6 cm）
 *   受力面积：正放（四腿朝下）= 4 × 1.0² = 4.0 cm²；倒放（桌面朝下）= 8.0² = 64.0 cm²
 *   压力：F = 2.0 / 2.5 / 3.0 N（0 / 1 / 2 只钩码）
 *   压强：正放 5000 / 6250 / 7500 Pa；倒放 312.5 / 390.625 / 468.75 Pa
 *   凹陷深度：弹性限度内 d = k·p（k = 0.040 cm/kPa = 0.0004 cm/Pa），上限 3.00 cm（< 桌腿长 4 cm，桌面不没入海绵）
 *            正放 2.00 / 2.50 / 3.00 cm；倒放 0.125 / 0.15625 / 0.1875 cm（显示 0.13 / 0.16 / 0.19 cm）
 *   （凹陷深度为教学示意口径：真实海绵是大形变非线性材料；d 与 p 单调一致，比较的是「越深越明显」。）
 */

export const G = 10

export const TABLE = {
  massKg: 0.2,
  weightN: 0.2 * 10,
  topCm: 8.0,
  topThickCm: 0.6,
  legCm: 1.0,
  legHCm: 4.0,
  legCount: 4,
  legInsetCm: 0.25,
}

export const HOOK = {
  massKg: 0.05,
  weightN: 0.05 * 10,
  diaCm: 2.6,
  hCm: 2.6,
}

export const WEIGHT_MAX = 2
export const SPONGE = { lCm: 24, wCm: 16, hCm: 6 }

/**
 * 弹性限度内海绵凹陷系数（cm/Pa）：0.040 cm/kPa = 0.0004 cm/Pa
 *   正放（四腿 4.0 cm²）：5.00 / 6.25 / 7.50 kPa → 2.00 / 2.50 / 3.00 cm
 *   倒放（桌面 64.0 cm²）：312.5 / 390.625 / 468.75 Pa → 0.125 / 0.15625 / 0.1875 cm
 *   （显示值：正放 2.00 / 2.50 / 3.00 cm；倒放 0.13 / 0.16 / 0.19 cm）
 */
export const SPONGE_K_CM_PER_PA = 0.0004
/**
 * 最大凹陷深度（cm）= 3.0 = 桌腿长 4.0 cm 的 3/4（且 < 海绵厚 6 cm）：
 * 四腿陷入后仍露出 1 cm，桌面不会没入海绵面以下（否则桌面会顶到未压缩的海绵）。
 * 2026-12-20 第 2 轮由 4.5 修正为 3.0：4.5 > 桌腿长 4 cm，物理上桌面会沉到海绵面以下。
 */
export const INDENT_MAX_CM = 3.0

export const ORIENTS = [
  {
    id: 'legs',
    name: '正放',
    pose: '四腿朝下',
    note: '桌腿压在仅 4.0 cm² 的面积上',
  },
  {
    id: 'top',
    name: '倒放',
    pose: '桌面朝下',
    note: '整块桌面压在海绵上（64.0 cm²）',
  },
]
export const ORIENT_IDS = ['legs', 'top']

/** 正放（四腿朝下）受力面积 cm²：4 条桌腿截面之和 */
export const LEGS_AREA_CM2 = TABLE.legCount * TABLE.legCm * TABLE.legCm
/** 倒放（桌面朝下）受力面积 cm²：桌面面积 */
export const TOP_AREA_CM2 = TABLE.topCm * TABLE.topCm

export function clampWeights(n) {
  const v = Math.round(Number(n))
  if (!Number.isFinite(v)) return 0
  return Math.max(0, Math.min(WEIGHT_MAX, v))
}

export function orientOf(id) {
  return ORIENTS.find((o) => o.id === id) || null
}

/** 接触面积 cm²（正放 4.0 / 倒放 64.0）；非法朝向返回 null */
export function contactAreaCm2(orientId) {
  if (orientId === 'legs') return LEGS_AREA_CM2
  if (orientId === 'top') return TOP_AREA_CM2
  return null
}

/** 接触面积 m² */
export function contactAreaM2(orientId) {
  const cm2 = contactAreaCm2(orientId)
  return cm2 == null ? null : cm2 * 1e-4
}

/** 压力 F = 桌重 + 钩码重（N）：2.0 / 2.5 / 3.0 N，越界夹紧 */
export function forceN(weightCount) {
  return TABLE.weightN + clampWeights(weightCount) * HOOK.weightN
}

/** 压强 p = F / S（Pa）；非法朝向返回 null */
export function pressurePa(orientId, weightCount) {
  const s = contactAreaM2(orientId)
  if (s == null) return null
  return forceN(weightCount) / s
}

/** 海绵凹陷深度（cm）= k·p，上限 INDENT_MAX_CM；非法朝向返回 null */
export function indentCm(orientId, weightCount) {
  const p = pressurePa(orientId, weightCount)
  if (p == null) return null
  return Math.min(INDENT_MAX_CM, SPONGE_K_CM_PER_PA * p)
}

/** 压强格式化：<1000 Pa → 「312.5 Pa」；≥1000 Pa → 「5.00 kPa」 */
export function formatPa(p) {
  if (p == null || !Number.isFinite(p)) return '—'
  return p >= 1000 ? `${(p / 1000).toFixed(2)} kPa` : `${p.toFixed(1)} Pa`
}

/** 面积格式化：「4.0 cm²」/「64.0 cm²」 */
export function formatArea(cm2) {
  if (cm2 == null || !Number.isFinite(cm2)) return '—'
  return `${cm2.toFixed(1)} cm²`
}

/** 压力格式化：「2.0 N」 */
export function formatForce(f) {
  return `${Number(f).toFixed(1)} N`
}

/** 凹陷深度格式化：「3.00 cm」 */
export function formatIndent(d) {
  if (d == null || !Number.isFinite(d)) return '—'
  return `${d.toFixed(2)} cm`
}

/** 记录唯一键：朝向 + 砝码数（同一组合重复记录无效） */
export function recordKey(orientId, weightCount) {
  return `${orientId}:${clampWeights(weightCount)}`
}

/** 生成一条记录（口径全部来自本模型）；非法朝向返回 null */
export function makeRecord(orientId, weightCount) {
  const o = orientOf(orientId)
  const s = contactAreaCm2(orientId)
  if (!o || s == null) return null
  const w = clampWeights(weightCount)
  const f = forceN(w)
  const p = pressurePa(orientId, w)
  const d = indentCm(orientId, w)
  return {
    key: recordKey(orientId, w),
    orientId,
    orientName: o.name,
    orientPose: o.pose,
    weightCount: w,
    forceN: f,
    areaCm2: s,
    pressurePa: p,
    indentCm: d,
  }
}

/** 记录表里某个朝向、某个砝码数的记录（找不到返回 null） */
export function findRecord(records = [], orientId, weightCount) {
  const k = recordKey(orientId, weightCount)
  return records.find((r) => r.key === k) || null
}

/** 同一压力下，正放与倒放是否都在记录表中，且凹陷满足「正放 > 倒放」 */
export function compareArea(records = []) {
  for (let w = 0; w <= WEIGHT_MAX; w++) {
    const a = findRecord(records, 'legs', w)
    const b = findRecord(records, 'top', w)
    if (a && b && a.indentCm > b.indentCm && Math.abs(a.forceN - b.forceN) < 1e-9) {
      return { ok: true, weightCount: w, legs: a, top: b }
    }
  }
  return { ok: false }
}

/** 同一朝向下，至少两个不同压力的记录，且凹陷随压力单调增大 */
export function compareForce(records = []) {
  for (const oid of ORIENT_IDS) {
    const rows = records
      .filter((r) => r.orientId === oid)
      .slice()
      .sort((x, y) => x.forceN - y.forceN)
    const distinct = []
    for (const r of rows) {
      if (!distinct.length || Math.abs(distinct[distinct.length - 1].forceN - r.forceN) > 1e-9) distinct.push(r)
    }
    if (distinct.length < 2) continue
    let inc = true
    for (let i = 1; i < distinct.length; i++) {
      if (!(distinct[i].indentCm > distinct[i - 1].indentCm)) { inc = false; break }
    }
    if (inc) return { ok: true, orientId: oid, rows: distinct }
  }
  return { ok: false }
}

export const CONCL_AREA = '压力一定时，受力面积越小，压力的作用效果越明显。'
export const CONCL_FORCE = '受力面积一定时，压力越大，压力的作用效果越明显。'
export const CONCL_SUMMARY = '压力的作用效果与压力大小、受力面积都有关：压力越大、受力面积越小，压力的作用效果越明显。物理学中用压强 p = F/S 表示压力的作用效果。'

/**
 * 根据记录表自动判定两条结论。
 * @returns {{ areaOk:boolean, forceOk:boolean, done:boolean, areaText:string, forceText:string,
 *             lines:string[], summary:string, hint:string }}
 */
export function concludeFromRecords(records = []) {
  const area = compareArea(records)
  const force = compareForce(records)
  const areaOk = area.ok
  const forceOk = force.ok
  const lines = []
  if (areaOk) lines.push(`① ${CONCL_AREA}`)
  if (forceOk) lines.push(`② ${CONCL_FORCE}`)
  let hint = ''
  if (!areaOk && !forceOk) {
    hint = '还缺两组对比：保持砝码数不变，把小桌正放、倒放各测一次（探究受力面积）；再保持朝向不变，加砝码再测一次（探究压力）。'
  } else if (!areaOk) {
    hint = '还缺「受力面积」的对比：保持砝码数不变，把小桌正放、倒放各放上去测一次。'
  } else if (!forceOk) {
    hint = '还缺「压力」的对比：保持小桌朝向不变，加一只砝码后再放上去测一次。'
  }
  return {
    areaOk,
    forceOk,
    done: areaOk && forceOk,
    areaText: CONCL_AREA,
    forceText: CONCL_FORCE,
    lines,
    summary: CONCL_SUMMARY,
    hint,
  }
}