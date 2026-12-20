/**
 * frictionModel.js — 「探究滑动摩擦力大小与哪些因素有关」物理模型（Tab1 实验演示 / Tab2 自己动手 共用）
 *
 * 口径（人教版八年级下册 第八章 第 3 节《摩擦力》，初中取 g = 10 N/kg）：
 *   · 木块重 2.0 N（200 g）；每个砝码重 1.0 N（100 g），最多加 2 个 → 压力 N = 2.0 / 3.0 / 4.0 N。
 *   · 条形盒弹簧测力计：量程 5 N，分度 0.2 N；用前须调零（模型里初始指针偏 0.2 N 当作「未调零」）。
 *   · 滑动摩擦力 f = μN，μ：木板 0.40、棉布 0.60、毛巾 0.80
 *     → 读数：木板 0.8 / 1.2 / 1.6 N；棉布 1.2 / 1.8 / 2.4 N；毛巾 1.6 / 2.4 / 3.2 N
 *     全部落在 0.2 N 分度上、全部 ≤ 5 N，且 f 与 N 成正比、随粗糙程度单调增大。
 *   · 只有沿水平方向「匀速直线」拉动时，二力平衡 → 测力计示数 = 滑动摩擦力；
 *     加速猛拉时示数（f + 0.6 N）大于滑动摩擦力，不能当作摩擦力读数。
 *   · 滑动摩擦力与接触面积（横放 / 侧放）、拉动速度（匀速范围内）无关。
 */

export const G = 10 // N/kg（初中教学口径）
export const BLOCK = {
  massKg: 0.2,
  weightN: 2.0,
  lengthCm: 10,
  heightCm: 4,
  depthCm: 6,
}
export const WEIGHT_N = 1.0 // 单个砝码（钩码）重 1.0 N = 100 g
export const WEIGHT_MAX = 2
export const SPRING = {
  rangeN: 5,
  divisionN: 0.2,
  zeroErrN: 0.2, // 未调零时指针相对 0 刻度的偏移（示数偏大 0.2 N）
}
export const ACCEL_EXTRA_N = 0.6 // 加速猛拉时示数比滑动摩擦力多出的部分（ma，示意）
export const PULL_SPEED_CM_S = 12.5 // 匀速拉动示意速度（与摩擦力大小无关）

/** 三种接触面（μ 为滑动摩擦因数，初中只作定量依据，不要求记忆） */
export const SURFACES = [
  { id: 'wood', name: '木板', mu: 0.4, roughness: 1, note: '较光滑' },
  { id: 'cotton', name: '棉布', mu: 0.6, roughness: 2, note: '较粗糙' },
  { id: 'towel', name: '毛巾', mu: 0.8, roughness: 3, note: '更粗糙' },
]
export const SURFACE_IDS = SURFACES.map((s) => s.id)

/** 四舍五入到分度值 div 的整数倍（消除 0.30000000000000004 之类浮点尾数） */
export function roundToDiv(value, div = SPRING.divisionN) {
  if (!Number.isFinite(value) || !(div > 0)) return null
  const n = Math.round(Number((value / div).toFixed(6)))
  return Number((n * div).toFixed(4))
}

/** 按 id 取接触面；未知返回 null */
export function surfaceOf(id) {
  return SURFACES.find((s) => s.id === id) || null
}

/** 压力（木块对接触面的压力，水平放置时等于木块与砝码总重）N */
export function normalForceN(weightCount) {
  const w = clampWeights(weightCount)
  if (w === null) return null
  return Number((BLOCK.weightN + w * WEIGHT_N).toFixed(4))
}

/** 把砝码个数规整为 0..WEIGHT_MAX 的整数；非法返回 null */
export function clampWeights(weightCount) {
  if (!Number.isInteger(weightCount)) return null
  if (weightCount < 0 || weightCount > WEIGHT_MAX) return null
  return weightCount
}

/** 滑动摩擦力 f = μN（N）；参数非法返回 null */
export function frictionN(surfaceId, weightCount) {
  const s = surfaceOf(surfaceId)
  const n = normalForceN(weightCount)
  if (!s || n === null) return null
  return roundToDiv(s.mu * n)
}

/** 组合是否在测力计量程内（示数不超过 5 N） */
export function fitsScale(f) {
  return Number.isFinite(f) && f >= 0 && f <= SPRING.rangeN
}

/**
 * 测力计示数（已按 0.2 N 分度取整）。
 * @param {object} o
 * @param {string} o.surfaceId 接触面
 * @param {number} o.weightCount 砝码个数
 * @param {'idle'|'steady'|'accel'} [o.mode] idle 未拉（0）；steady 匀速直线（= 滑动摩擦力）；accel 加速猛拉（> 摩擦力）
 * @param {boolean} [o.zeroed] 是否已调零（false 时指针偏大 zeroErrN）
 * @param {number} [o.areaScale] 接触面积比例（1 横放，0.5 侧放）——只用于提醒「与面积无关」，不影响结果
 */
export function meterReadingN({ surfaceId, weightCount, mode = 'idle', zeroed = true, areaScale = 1 } = {}) {
  const f = frictionN(surfaceId, weightCount)
  if (f === null) return null
  if (!(areaScale > 0)) return null
  let base = 0
  if (mode === 'steady') base = f
  else if (mode === 'accel') base = f + ACCEL_EXTRA_N
  else base = 0
  const offset = zeroed ? 0 : SPRING.zeroErrN
  const reading = roundToDiv(base + offset)
  return Math.min(SPRING.rangeN, Math.max(0, reading))
}

/** 匀速直线拉动时，测力计示数才等于滑动摩擦力（二力平衡） */
export function isBalancedReading({ mode, zeroed }) {
  return mode === 'steady' && zeroed === true
}

/** 本次拉动测得的滑动摩擦力：只有匀速 + 已调零才有效；否则 null */
export function measuredFrictionN({ surfaceId, weightCount, mode = 'idle', zeroed = true } = {}) {
  if (!isBalancedReading({ mode, zeroed })) return null
  const reading = meterReadingN({ surfaceId, weightCount, mode, zeroed })
  if (reading === null || !fitsScale(reading)) return null
  return reading
}

/** 读数指针在刻度上的位置比例（0 → 0 N，1 → 5 N），用于画布绘制 */
export function readingFraction(readingN) {
  if (!Number.isFinite(readingN)) return 0
  return Math.max(0, Math.min(1, readingN / SPRING.rangeN))
}

/**
 * 判断「接触面积是否影响滑动摩擦力」——模型结论恒为「无关」。
 */
export function frictionWithArea(surfaceId, weightCount, areaScale = 1) {
  if (!(areaScale > 0)) return null
  return frictionN(surfaceId, weightCount)
}

/** 不同匀速拉动速度下的滑动摩擦力：只要求 speedCmS > 0，结果与速度无关 */
export function frictionAtSpeed(surfaceId, weightCount, speedCmS = PULL_SPEED_CM_S) {
  if (!(speedCmS > 0)) return null
  return frictionN(surfaceId, weightCount)
}

/** 记录键：同一组（接触面 + 砝码数）只能记一次 */
export function recordKey(surfaceId, weightCount) {
  return `${surfaceId}:${weightCount}`
}

/** 生成一条记录（非法参数返回 null） */
export function makeRecord(surfaceId, weightCount) {
  const s = surfaceOf(surfaceId)
  const n = normalForceN(weightCount)
  const f = frictionN(surfaceId, weightCount)
  if (!s || n === null || f === null) return null
  return { surfaceId, surfaceName: s.name, weightCount, pressureN: n, frictionN: f }
}

/**
 * 根据记录表推断结论。
 * @param {Array<{surfaceId:string, weightCount:number, pressureN:number, frictionN:number}>} records
 * @returns {{pressure: null|{surfaces:string[], rows:any[], text:string},
 *            roughness: null|{weights:number, rows:any[], text:string},
 *            done: boolean, hint: string, summary: string}}
 */
export function concludeFromRecords(records = []) {
  const valid = (records || []).filter(
    (r) => r && surfaceOf(r.surfaceId) && Number.isFinite(r.frictionN) && Number.isFinite(r.pressureN)
  )

  // ① 压力：同一接触面、不同压力（至少 2 组），且 f 随 N 单调增大
  let pressure = null
  for (const s of SURFACES) {
    const rows = valid
      .filter((r) => r.surfaceId === s.id)
      .slice()
      .sort((a, b) => a.pressureN - b.pressureN)
    const distinct = []
    for (const r of rows) {
      if (!distinct.length || distinct[distinct.length - 1].pressureN !== r.pressureN) distinct.push(r)
    }
    if (distinct.length >= 2) {
      let mono = true
      for (let i = 1; i < distinct.length; i++) {
        if (!(distinct[i].frictionN > distinct[i - 1].frictionN)) mono = false
      }
      if (mono) {
        pressure = {
          surfaceId: s.id,
          surfaceName: s.name,
          rows: distinct,
          text: `接触面粗糙程度一定（${s.name}）时，压力越大，滑动摩擦力越大。`,
        }
        break
      }
    }
  }

  // ② 粗糙程度：同一压力（砝码数相同）、不同接触面（至少 2 种），且 f 随粗糙程度单调增大
  let roughness = null
  const weightVals = [...new Set(valid.map((r) => r.weightCount))].sort((a, b) => a - b)
  for (const w of weightVals) {
    const seenSurf = new Set()
    const rows = []
    for (const r of valid) {
      if (r.weightCount === w && !seenSurf.has(r.surfaceId)) {
        seenSurf.add(r.surfaceId)
        rows.push(r)
      }
    }
    const byRough = rows
      .map((r) => ({ r, s: surfaceOf(r.surfaceId) }))
      .sort((a, b) => a.s.roughness - b.s.roughness)
    if (byRough.length >= 2) {
      let mono = true
      for (let i = 1; i < byRough.length; i++) {
        if (!(byRough[i].r.frictionN > byRough[i - 1].r.frictionN)) mono = false
        if (byRough[i].s.id === byRough[i - 1].s.id) mono = false
      }
      if (mono) {
        const n = normalForceN(w)
        roughness = {
          weightCount: w,
          pressureN: n,
          rows: byRough.map((x) => x.r),
          text: `压力一定（${n.toFixed(1)} N）时，接触面越粗糙，滑动摩擦力越大。`,
        }
        break
      }
    }
  }

  const done = !!pressure && !!roughness
  let hint
  if (done) hint = ''
  else if (!pressure && !roughness) hint = '先在木板上测 2 组不同砝码数（探究压力），再用同一砝码数换棉布或毛巾（探究粗糙程度）。'
  else if (!pressure) hint = '还缺「压力」的对比：保持同一接触面，加 1 个砝码再匀速测一次。'
  else hint = '还缺「粗糙程度」的对比：保持砝码数不变，换棉布或毛巾再匀速测一次。'

  return {
    pressure,
    roughness,
    done,
    hint,
    summary: done
      ? '滑动摩擦力的大小与压力大小和接触面的粗糙程度有关：压力越大、接触面越粗糙，滑动摩擦力越大。'
      : '',
  }
}