/**
 * floatSinkModel.js — 物体的浮沉条件（口径唯一来源）
 *
 * 力学第 10 项 · 初中力学（八年级下 · 鲁科版八下第八章 / 人教版八下第十章）
 * 约定：g = 10 N/kg；物体密度、液体密度单位 kg/m³；体积 cm³。
 * 适用对象：实心均匀物体（空心铁船用「平均密度 = 总质量 ÷ 外形体积」参与比较）。
 *
 * 判据（物体浸没在液体中时比较 ρ物 与 ρ液）：
 *   ρ物 < ρ液 → 上浮，最终漂浮：F浮 = G物，V排 = V物·ρ物/ρ液（浸入比 = ρ物/ρ液，露出 1 − ρ物/ρ液）
 *   ρ物 = ρ液 → 悬浮：F浮 = G物，V排 = V物（浸入比 = 1，可在液内任意位置静止）
 *   ρ物 > ρ液 → 下沉，最终沉底：F浮 = ρ液·g·V物 < G物，支持力 N = G物 − F浮
 * 力的关系：漂浮、悬浮 → F浮 = G物；下沉/沉底 → F浮 < G物（沉底时 F浮 + N = G物）。
 */
export const G_ACC = 10

export const OBJECTS = {
  wood: { id: 'wood', name: '木块', rho: 600, volumeCm3: 100, kind: 'block', note: '实心木块 ρ = 0.6 g/cm³' },
  wax: { id: 'wax', name: '蜡块', rho: 900, volumeCm3: 80, kind: 'block', note: '实心蜡块 ρ = 0.9 g/cm³' },
  ball: { id: 'ball', name: '悬浮球', rho: 1000, volumeCm3: 50, kind: 'ball', note: 'ρ = 1.0 g/cm³，与纯水同密度' },
  egg: { id: 'egg', name: '鸡蛋', rho: 1050, volumeCm3: 40, kind: 'egg', note: 'ρ ≈ 1.05 g/cm³：清水中下沉，浓盐水中漂浮' },
  iron: { id: 'iron', name: '铁块', rho: 7900, volumeCm3: 10, kind: 'block', note: '实心铁块 ρ = 7.9 g/cm³' },
  boat: { id: 'boat', name: '铁皮船', rho: 500, volumeCm3: 200, kind: 'boat', note: '空心铁船，用平均密度 0.5 g/cm³ 计算' },
}
export const OBJECT_ORDER = ['wood', 'wax', 'ball', 'egg', 'iron', 'boat']

export const LIQUIDS = {
  water: { id: 'water', name: '水', rho: 1000, fixed: true },
  alcohol: { id: 'alcohol', name: '酒精', rho: 800, fixed: true },
  brine: { id: 'brine', name: '盐水', rho: 1100, fixed: false },
}
export const LIQUID_ORDER = ['water', 'alcohol', 'brine']
export const BRINE_MIN = 1000
export const BRINE_MAX = 1200
export const BRINE_STEP = 50
export const BRINE_DEFAULT = 1100

export function clampBrine(rho) {
  const v = Number.isFinite(rho) ? rho : BRINE_DEFAULT
  return Math.max(BRINE_MIN, Math.min(BRINE_MAX, Math.round(v / BRINE_STEP) * BRINE_STEP))
}

/** 取液体的实际密度（kg/m³）；盐水按 brineRho 夹紧到 1000–1200，步长 10 */
export function liquidRho(liqId, brineRho) {
  if (liqId === 'brine') return clampBrine(brineRho ?? BRINE_DEFAULT)
  const l = LIQUIDS[liqId]
  return l ? l.rho : null
}

export function liquidName(liqId, rhoLiq) {
  if (liqId === 'brine') return `盐水 ${(rhoLiq / 1000).toFixed(2)}`
  const l = LIQUIDS[liqId]
  return l ? l.name : ''
}

/** 物体在密度为 rhoLiq 的液体中的平衡状态（终态）。非法输入返回 null。 */
export function objectState(objId, rhoLiq) {
  const o = OBJECTS[objId]
  const rhoL = Number(rhoLiq)
  if (!o || !Number.isFinite(rhoL) || rhoL <= 0) return null
  const V = o.volumeCm3
  const G = (o.rho * V * G_ACC) / 1e6
  const fMax = (rhoL * V * G_ACC) / 1e6
  const cmp = o.rho - rhoL
  const phase = Math.abs(cmp) < 1e-9 ? 'suspend' : cmp < 0 ? 'float' : 'sink'
  const submergedFrac = phase === 'float' ? o.rho / rhoL : 1
  const displacedCm3 = V * submergedFrac
  const fBuoyN = phase === 'sink' ? fMax : G
  const supportN = phase === 'sink' ? Math.max(0, G - fMax) : 0
  return {
    objId: o.id, objName: o.name, rhoObj: o.rho, rhoLiq: rhoL, volumeCm3: V,
    G_N: G, fBuoyMaxN: fMax, fBuoyN, supportN, phase, submergedFrac,
    displacedCm3, exposedCm3: V - displacedCm3,
    rhoRel: phase === 'float' ? 'lt' : phase === 'suspend' ? 'eq' : 'gt',
    motionText: phase === 'float' ? '上浮 → 漂浮' : phase === 'suspend' ? '悬浮' : '下沉 → 沉底',
    phaseText: phase === 'float' ? '漂浮' : phase === 'suspend' ? '悬浮' : '下沉（沉底）',
  }
}

/** 物体以浸入比 frac（0–1）浸在密度 rhoLiq 的液体中时的瞬时受力（过程分析用，如木块上浮露出液面） */
export function buoyAtFrac(objId, rhoLiq, frac) {
  const o = OBJECTS[objId]
  const rhoL = Number(rhoLiq)
  if (!o || !Number.isFinite(rhoL) || rhoL <= 0) return null
  const f = Math.max(0, Math.min(1, Number(frac) || 0))
  const G = (o.rho * o.volumeCm3 * G_ACC) / 1e6
  const F = (rhoL * o.volumeCm3 * f * G_ACC) / 1e6
  return { frac: f, G_N: G, fBuoyN: F, netN: F - G, displacedCm3: o.volumeCm3 * f,
    motion: F - G > 1e-9 ? 'up' : F - G < -1e-9 ? 'down' : 'eq' }
}

/** 一组「物块 + 液体」的唯一键（盐水按实际密度区分） */
export function trialKey(objId, liqId, rhoLiq) {
  const r = liquidRho(liqId, rhoLiq)
  return `${objId}|${liqId}|${r}`
}

export function makeRecord({ objId, liqId, rhoLiq }) {
  const rho = liquidRho(liqId, rhoLiq)
  if (rho == null) return null
  const st = objectState(objId, rho)
  if (!st) return null
  return {
    key: trialKey(objId, liqId, rho),
    objId, liqId, rhoLiq: rho, objName: st.objName, liqName: liquidName(liqId, rho),
    phase: st.phase, phaseText: st.phaseText, G_N: st.G_N, fBuoyN: st.fBuoyN,
    supportN: st.supportN, rhoObj: st.rhoObj, submergedFrac: st.submergedFrac,
  }
}

export function findRecord(records, key) {
  return (records || []).find((r) => r.key === key) || null
}

/** Tab2 结论闸门：漂浮、悬浮、下沉三类状态各至少记录 1 组才可得出结论 */
export function concludeFloatSink(records) {
  const rs = Array.isArray(records) ? records : []
  const floatN = rs.filter((r) => r.phase === 'float').length
  const suspendN = rs.filter((r) => r.phase === 'suspend').length
  const sinkN = rs.filter((r) => r.phase === 'sink').length
  const missing = []
  if (!floatN) missing.push('漂浮')
  if (!suspendN) missing.push('悬浮')
  if (!sinkN) missing.push('下沉')
  const done = missing.length === 0
  return {
    done, total: rs.length, floatN, suspendN, sinkN,
    okText: done ? `已记录 ${rs.length} 组：漂浮 ${floatN} 组 · 悬浮 ${suspendN} 组 · 下沉 ${sinkN} 组` : '',
    hint: done ? '' : `还差：${missing.join('、')}`,
    lines: done ? [
      '① 密度判据：ρ物 < ρ液 → 上浮、最终漂浮；ρ物 = ρ液 → 悬浮；ρ物 > ρ液 → 下沉、最终沉底。',
      '② 受力判据：漂浮、悬浮时 F浮 = G物；下沉时 F浮 < G物（沉底后 F浮 + N = G物）。',
      '③ 漂浮时 V排 < V物；悬浮、沉底时 V排 = V物；空心物体用平均密度比较。',
    ] : [],
  }
}

export function formatN(v) {
  return `${(Math.round((Number(v) || 0) * 100) / 100).toFixed(2)} N`
}
export function formatRho(rho) {
  return `${(Math.round((Number(rho) || 0) / 10) / 100).toFixed(2)} g/cm³`
}
export function formatPct(frac) {
  return `${Math.round((Number(frac) || 0) * 100)}%`
}