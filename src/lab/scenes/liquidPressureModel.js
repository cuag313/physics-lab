/**
 * liquidPressureModel.js — 「探究液体内部压强（U形管压强计）」物理口径唯一来源
 *
 * 人教版八年级下册《液体压强》9.2：微小压强计（U形管压强计）探究液体内部压强
 *   转换法：U形管两侧液面高度差 Δh → 橡皮膜受到的压强大小（Δh 越大，压强越大）
 *   控制变量法：① 同种液体只改深度 ② 同液体同深度只改方向 ③ 同深度只改液体密度
 *   液体压强：p = ρgh（h 为橡皮膜中心到液面的竖直深度，g 取 10 N/kg）
 *   U形管：内装染红的水（ρ = 1.0×10³ kg/m³），一端经软管与探头相连（密闭气体）、一端开口通大气
 *          忽略管内空气压缩与橡皮膜弹力（理想模型）：p = ρ水·g·Δh → Δh = p / (ρ水·g) = (ρ液/ρ水)·h
 *
 * 器材口径（g = 10 N/kg）：
 *   烧杯：500 mL（Ø8.5 cm × 高 11.0 cm），液深 8.5 cm（约 480 mL，低于 500 mL 刻度线）
 *   金属盒探头：Ø3.4 cm × 厚 1.0 cm，端面蒙橡皮膜；橡皮膜中心深度 h ∈ [0, 6.0] cm
 *     （h = 6.0 cm 时：竖直朝向盒底距杯底 2.5 cm；水平朝向圆盒下缘 h + 1.7 = 7.7 cm，距杯底 0.8 cm，都不触底）
 *   液体：水 1.0×10³、盐水 1.1×10³、酒精 0.8×10³ kg/m³
 *   p = ρgh（h 用 m）：水 200 Pa/cm，盐水 220 Pa/cm，酒精 160 Pa/cm
 *     h = 2.0 / 4.0 / 6.0 cm：水 200 / 400 / 600 Pa；盐水 220 / 440 / 660 Pa；酒精 160 / 320 / 480 Pa
 *   Δh（cm）= (ρ液/ρ水)·h：水 = h；盐水 = 1.1h；酒精 = 0.8h
 *     h = 4.0 cm：酒精 3.2 cm、水 4.0 cm、盐水 4.4 cm；最大 Δh = 盐水 6.0 cm → 6.6 cm（刻度板 ±15 cm 内）
 *   同一深度、同种液体，改变橡皮膜朝向（朝下/朝上/朝左/朝右）：p 与 Δh 都不变
 */

export const G = 10
export const RHO_MANOMETER = 1000 // U形管内染红的水（kg/m³）
export const LIQUID_LEVEL_CM = 8.5 // 烧杯内液深（cm）
export const DEPTH_MIN_CM = 0
export const DEPTH_MAX_CM = 6.0 // 橡皮膜中心最深 6.0 cm（水平朝向圆盒下缘 7.7 cm，距杯底 0.8 cm，不触底）
export const DEPTH_STEP_CM = 0.5

/** 三种液体：id、名称、密度 kg/m³ */
export const LIQUIDS = [
  { id: 'water', name: '水', rho: 1000 },
  { id: 'saltwater', name: '盐水', rho: 1100 },
  { id: 'alcohol', name: '酒精', rho: 800 },
]
export const LIQUID_IDS = LIQUIDS.map((l) => l.id)
export function liquidOf(id) {
  return LIQUIDS.find((l) => l.id === id) || null
}

/** 橡皮膜朝向：down 朝下（默认）、up 朝上、left 朝左、right 朝右 */
export const DIRS = [
  { id: 'down', name: '朝下', hint: '橡皮膜水平向下（探头正放）' },
  { id: 'up', name: '朝上', hint: '橡皮膜水平向上（探头倒放）' },
  { id: 'left', name: '朝左', hint: '橡皮膜竖直朝左' },
  { id: 'right', name: '朝右', hint: '橡皮膜竖直朝右' },
]
export const DIR_IDS = DIRS.map((d) => d.id)
export function dirOf(id) {
  return DIRS.find((d) => d.id === id) || null
}

/** 深度夹紧到 [0, DEPTH_MAX_CM]；非数字按 0；保留到 0.1 cm */
export function clampDepth(cm) {
  const v = Number(cm)
  if (!Number.isFinite(v)) return DEPTH_MIN_CM
  return Math.round(Math.min(DEPTH_MAX_CM, Math.max(DEPTH_MIN_CM, v)) * 10) / 10
}

/** 液体压强 p = ρgh（Pa），h 的单位 cm；非法液体/非数字返回 null */
export function pressurePa(liquidId, depthCm) {
  const l = liquidOf(liquidId)
  if (!l || !Number.isFinite(Number(depthCm))) return null
  const hCm = clampDepth(depthCm)
  return l.rho * G * (hCm / 100)
}

/** U形管两侧液面高度差 Δh（cm）= p / (ρ水·g) = (ρ液/ρ水)·h；非法返回 null */
export function manometerDiffCm(liquidId, depthCm) {
  const p = pressurePa(liquidId, depthCm)
  if (p == null) return null
  return (p / (RHO_MANOMETER * G)) * 100
}

/**
 * U形管两侧液面相对初始相平位置（刻度板 0 刻度）的偏移（cm）：
 *   左管经软管连探头（密闭端）：受压下降 dropCm = Δh/2
 *   右管开口通大气：上升 riseCm = Δh/2
 */
export function manometerDevCm(liquidId, depthCm) {
  const diff = manometerDiffCm(liquidId, depthCm)
  if (diff == null) return null
  return { diffCm: diff, dropCm: diff / 2, riseCm: diff / 2 }
}

/** 压强格式化：整数 Pa 不带小数，非整数保留 1 位；null → '—' */
export function formatPa(pa) {
  if (pa == null || !Number.isFinite(pa)) return '—'
  const r = Math.round(pa * 10) / 10
  return Number.isInteger(r) ? `${r} Pa` : `${r.toFixed(1)} Pa`
}

/** 长度格式化（cm）：默认 1 位小数；null → '—' */
export function formatCm(cm, digits = 1) {
  if (cm == null || !Number.isFinite(cm)) return '—'
  return `${Number(cm).toFixed(digits)} cm`
}

/** 密度格式化：1.0×10³ kg/m³ */
export function formatRho(rhoKgM3) {
  if (rhoKgM3 == null || !Number.isFinite(rhoKgM3)) return '—'
  const k = rhoKgM3 / 1000
  return `${k.toFixed(1)}×10³ kg/m³`
}

/** 记录去重键：液体 + 深度（0.1 cm）+ 朝向 */
export function recordKey(liquidId, depthCm, dirId) {
  return `${liquidId}:${clampDepth(depthCm).toFixed(1)}:${dirId}`
}

/**
 * 生成一条实验记录；液体/朝向非法或探头未浸入（h ≤ 0）返回 null
 */
export function makeRecord(liquidId, depthCm, dirId) {
  const l = liquidOf(liquidId)
  const d = dirOf(dirId)
  if (!l || !d) return null
  const h = clampDepth(depthCm)
  if (h <= 0) return null
  const p = pressurePa(l.id, h)
  const diff = manometerDiffCm(l.id, h)
  return {
    key: recordKey(l.id, h, d.id),
    liquidId: l.id,
    liquidName: l.name,
    rhoKgM3: l.rho,
    depthCm: h,
    dirId: d.id,
    dirName: d.name,
    pressurePa: p,
    diffCm: diff,
  }
}

export function findRecord(records, liquidId, depthCm, dirId) {
  const k = recordKey(liquidId, depthCm, dirId)
  return records.find((r) => r.key === k) || null
}

export const DEPTH_TEXT = '同种液体中，深度越大，压强越大'
export const DIR_TEXT = '同一深度，液体向各个方向的压强相等'
export const DENSITY_TEXT = '同一深度，液体密度越大，压强越大'
export const SUMMARY_TEXT = '液体内部压强 p = ρgh：与深度、液体密度有关，与方向无关'

/**
 * 按记录自动判定三类结论：
 *   深度：同种液体 + 同一朝向，≥2 个不同深度，Δh 随深度严格增大
 *   方向：同一液体 + 同一深度，≥2 个不同朝向，Δh 都相等（模型下必相等）
 *   密度：同一深度 + 同一朝向，≥2 种不同液体，Δh 随密度严格增大
 */
export function concludeFromRecords(records = []) {
  const list = Array.isArray(records) ? records : []
  const eps = 1e-9

  // —— 深度 ——
  let depthOk = false
  const byDepthKey = new Map()
  for (const r of list) {
    const k = `${r.liquidId}|${r.dirId}`
    if (!byDepthKey.has(k)) byDepthKey.set(k, [])
    byDepthKey.get(k).push(r)
  }
  for (const arr of byDepthKey.values()) {
    const uniq = Array.from(new Map(arr.map((r) => [r.depthCm, r])).values())
      .sort((a, b) => a.depthCm - b.depthCm)
    if (uniq.length >= 2 && uniq.every((r, i) => i === 0 || r.diffCm > uniq[i - 1].diffCm + eps)) {
      depthOk = true
      break
    }
  }

  // —— 方向 ——
  let dirOk = false
  const byDirKey = new Map()
  for (const r of list) {
    const k = `${r.liquidId}|${r.depthCm}`
    if (!byDirKey.has(k)) byDirKey.set(k, [])
    byDirKey.get(k).push(r)
  }
  for (const arr of byDirKey.values()) {
    const dirs = new Set(arr.map((r) => r.dirId))
    if (dirs.size >= 2) {
      const d0 = arr[0].diffCm
      if (arr.every((r) => Math.abs(r.diffCm - d0) < 1e-6)) {
        dirOk = true
        break
      }
    }
  }

  // —— 密度 ——
  let densityOk = false
  const byDensityKey = new Map()
  for (const r of list) {
    const k = `${r.depthCm}|${r.dirId}`
    if (!byDensityKey.has(k)) byDensityKey.set(k, [])
    byDensityKey.get(k).push(r)
  }
  for (const arr of byDensityKey.values()) {
    const uniq = Array.from(new Map(arr.map((r) => [r.liquidId, r])).values())
      .sort((a, b) => a.rhoKgM3 - b.rhoKgM3)
    if (uniq.length >= 2 && uniq.every((r, i) => i === 0 || r.diffCm > uniq[i - 1].diffCm + eps)) {
      densityOk = true
      break
    }
  }

  let hint = ''
  if (!depthOk) hint = '还缺「深度」的对比：把探头换成同一种液体、同一朝向，在 2 个以上不同深度各测一次'
  else if (!dirOk) hint = '还缺「方向」的对比：把探头浸到同一深度，同一液体里换 2 个以上朝向各测一次'
  else if (!densityOk) hint = '还缺「液体密度」的对比：在同一深度、同一朝向，换 2 种以上液体各测一次'

  return {
    depthOk,
    dirOk,
    densityOk,
    done: depthOk && dirOk && densityOk,
    depthText: DEPTH_TEXT,
    dirText: DIR_TEXT,
    densityText: DENSITY_TEXT,
    summary: SUMMARY_TEXT,
    hint,
  }
}