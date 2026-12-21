/**
 * leverModel.js — 探究杠杆平衡条件 · 口径唯一来源（Tab1 演示 / Tab2 自己动手共用）
 *
 * 初中口径（g = 10 N/kg）：每个钩码 50 g → G = 0.5 N；杠杆尺每格 5 cm，支点两侧各 5 格（全长 50 cm）；
 * 左侧 = 动力 F1 / 动力臂 l1，右侧 = 阻力 F2 / 阻力臂 l2（与 NB「探究杠杆的平衡条件」一致）。
 * 钩码竖直向下拉 → 力臂 = 支点到悬挂点的水平距离 = 格数 × 5 cm。
 * 弹簧测力计斜拉：拉力方向与竖直方向成 α 角 → 力臂 l′ = l·cos α（支点到拉力作用线的垂线段），
 * 保持杠杆水平平衡需 F = F1·l1 / (l·cos α)；量程 0–5 N，算得 F > 5 N 判「超出量程」（拉不住 → 左端下沉）。
 * 单位：力 N；力臂 cm；力×力臂 N·cm（初中阶段不引入 N·m 的力矩写法，只用「F1l1 与 F2l2 比较」）。
 */

export const G_ACC = 10
export const HOOK_G = 50 // 每个钩码质量 g
export const HOOK_N = (HOOK_G / 1000) * G_ACC // 0.5 N
export const GRID_CM = 5 // 每格长度 cm
export const GRID_MAX = 5 // 支点每侧格数
export const HOOK_MAX = 6 // 每侧最多挂钩码个数
export const SCALE_MAX_N = 5 // 弹簧测力计量程 N
export const SCALE_DIV = 0.2 // 分度 N
export const ANGLE_MIN = 0
export const ANGLE_MAX = 60
export const ANGLE_STEP = 15
export const TILT_MAX_DEG = 9 // 不平衡时杠杆最多倾斜角度（视觉）

const EPS = 1e-9

export function clampInt(v, lo, hi) {
  const n = Number.isFinite(Number(v)) ? Math.round(Number(v)) : lo
  return Math.max(lo, Math.min(hi, n))
}
export function clampAngle(deg) {
  const v = Number.isFinite(Number(deg)) ? Number(deg) : 0
  return Math.max(ANGLE_MIN, Math.min(ANGLE_MAX, v))
}
export function gridCm(k) { return clampInt(k, 0, GRID_MAX) * GRID_CM }
export function hooksN(n) { return clampInt(n, 0, HOOK_MAX) * HOOK_N }

/* 由两侧「力×力臂」之差推倾斜：正 = 左端下沉（逆时针），负 = 右端下沉；0 = 水平平衡 */
function tiltFrom(dM, totalM) {
  if (Math.abs(dM) < EPS) return 0
  const scale = 0.06 * totalM + EPS
  const mag = TILT_MAX_DEG * (1 - Math.exp(-Math.abs(dM) / scale))
  return dM > 0 ? Math.round(mag * 100) / 100 : -Math.round(mag * 100) / 100
}

/**
 * 钩码实验状态：两侧各挂 n 个钩码于第 k 格（k = 1..5 距支点格数；n = 0 表示该侧不挂）
 * @returns {{n1:number,k1:number,n2:number,k2:number,F1:number,l1:number,M1:number,F2:number,l2:number,M2:number,dM:number,balanced:boolean,side:'left'|'right'|'level',tiltDeg:number,ratio:number}}
 */
export function leverState({ n1 = 0, k1 = 1, n2 = 0, k2 = 1 } = {}) {
  const N1 = clampInt(n1, 0, HOOK_MAX)
  const K1 = clampInt(k1, 1, GRID_MAX)
  const N2 = clampInt(n2, 0, HOOK_MAX)
  const K2 = clampInt(k2, 1, GRID_MAX)
  const F1 = N1 * HOOK_N
  const l1 = N1 > 0 ? K1 * GRID_CM : 0
  const F2 = N2 * HOOK_N
  const l2 = N2 > 0 ? K2 * GRID_CM : 0
  const M1 = F1 * l1
  const M2 = F2 * l2
  const dM = M1 - M2
  const balanced = N1 > 0 && N2 > 0 && Math.abs(dM) < EPS
  let side = 'level'
  if (dM > EPS) side = 'left'
  else if (dM < -EPS) side = 'right'
  const tiltDeg = tiltFrom(dM, M1 + M2)
  const ratio = M2 > EPS ? M1 / M2 : (M1 > EPS ? Infinity : 1)
  return { n1: N1, k1: K1, n2: N2, k2: K2, F1, l1, M1, F2, l2, M2, dM, balanced, side, tiltDeg, ratio }
}

/**
 * 弹簧测力计在右侧第 k2 格斜向下拉，拉力方向与竖直方向成 angleDeg 角
 * 力臂 l2Eff = l2·cos α；保持水平平衡所需拉力 F2 = F1·l1 / l2Eff
 * @returns {{F1:number,l1:number,M1:number,k2:number,l2:number,angleDeg:number,cosA:number,l2Eff:number,l2LossCm:number,F2:number,inRange:boolean,balanced:boolean,tiltDeg:number,side:string,overN:number}}
 */
export function scaleState({ n1 = 0, k1 = 1, k2 = 1, angleDeg = 0 } = {}) {
  const N1 = clampInt(n1, 0, HOOK_MAX)
  const K1 = clampInt(k1, 1, GRID_MAX)
  const K2 = clampInt(k2, 1, GRID_MAX)
  const ang = clampAngle(angleDeg)
  const rad = (ang * Math.PI) / 180
  const cosA = Math.cos(rad)
  const F1 = N1 * HOOK_N
  const l1 = N1 > 0 ? K1 * GRID_CM : 0
  const M1 = F1 * l1
  const l2 = K2 * GRID_CM
  const l2Eff = l2 * cosA
  const F2 = M1 > EPS ? M1 / Math.max(l2Eff, 1e-9) : 0
  const inRange = N1 > 0 && F2 <= SCALE_MAX_N + 1e-9
  const overN = Math.max(0, F2 - SCALE_MAX_N)
  // 超出量程：实际最多只能拉 5 N → 左侧力矩占优，左端下沉
  const dM = inRange ? 0 : M1 - SCALE_MAX_N * l2Eff
  const tiltDeg = inRange ? 0 : tiltFrom(dM, M1 + SCALE_MAX_N * l2Eff)
  return {
    n1: N1, k1: K1, k2: K2, angleDeg: ang, cosA, F1, l1, M1, l2, l2Eff,
    l2LossCm: l2 - l2Eff, F2, inRange, balanced: inRange, tiltDeg, side: inRange ? 'level' : 'left', overN,
  }
}

/* ---------------- 记录表 ---------------- */
export function trialKey({ mode = 'hook', n1, k1, n2 = 0, k2, angleDeg = 0 }) {
  if (mode === 'scale') {
    const a = clampAngle(angleDeg)
    return `scale|${clampInt(n1, 0, HOOK_MAX)}|${clampInt(k1, 1, GRID_MAX)}|${clampInt(k2, 1, GRID_MAX)}|${a}`
  }
  return `hook|${clampInt(n1, 0, HOOK_MAX)}|${clampInt(k1, 1, GRID_MAX)}|${clampInt(n2, 0, HOOK_MAX)}|${clampInt(k2, 1, GRID_MAX)}`
}

export function makeRecord(cfg = {}) {
  const mode = cfg.mode === 'scale' ? 'scale' : 'hook'
  if (mode === 'scale') {
    const st = scaleState(cfg)
    if (!st.inRange) return null
    return {
      key: trialKey({ ...cfg, mode }), mode, n1: st.n1, k1: st.k1, k2: st.k2, angleDeg: st.angleDeg,
      F1: st.F1, l1: st.l1, M1: st.M1, F2: st.F2, l2: st.l2, l2Eff: st.l2Eff, M2: st.F2 * st.l2Eff,
      ok: true, text: `${st.n1} 个@${st.k1} 格 · 测力计 ${st.k2} 格 ${st.angleDeg}° → F₂ ${st.F2.toFixed(2)} N`,
    }
  }
  const st = leverState(cfg)
  const ok = st.balanced
  return {
    key: trialKey({ ...cfg, mode }), mode, n1: st.n1, k1: st.k1, n2: st.n2, k2: st.k2,
    F1: st.F1, l1: st.l1, M1: st.M1, F2: st.F2, l2: st.l2, M2: st.M2,
    ok, text: `F₁ ${st.F1.toFixed(1)} N×${st.l1} cm = ${st.F2.toFixed(1)} N×${st.l2} cm`,
  }
}

export function findRecord(records, key) {
  return (records || []).find((r) => r.key === key && r.ok) || null
}

/**
 * 结论闸门：有效（平衡）记录 ≥3 组，且「力与力臂的组合」≥2 种（防止只做一组或四个量全相同）
 */
export function concludeLever(records = []) {
  const valid = (records || []).filter((r) => r && r.ok)
  const sigs = new Set(valid.map((r) => `${r.F1}|${r.l1}|${r.F2}|${r.l2.toFixed(2)}`))
  const variety = sigs.size
  const n = valid.length
  const done = n >= 3 && variety >= 2
  let hint = ''
  if (n < 3) hint = `还差 ${3 - n} 组平衡数据`
  else if (variety < 2) hint = '条件太单一：至少换一次钩码个数或悬挂位置'
  const okText = done ? `已记录 ${n} 组平衡数据：动力×动力臂 = 阻力×阻力臂（F₁l₁ = F₂l₂）` : ''
  const lines = done
    ? [
      '① 杠杆平衡条件：动力×动力臂 = 阻力×阻力臂，即 F₁l₁ = F₂l₂。',
      '② 力臂是支点到力的作用线的距离（垂线段）；斜拉时 l′ = l·cos α，力臂变短、示数变大。',
      '③ 多次改变力和力臂：避免偶然性，使结论具有普遍性。',
    ]
    : []
  return { done, valid: n, total: (records || []).length, variety, hint, okText, lines }
}

export function formatN(v, d = 1) { return `${(Number(v) || 0).toFixed(d)} N` }
export function formatL(v) { return `${(Number(v) || 0).toFixed(1)} cm` }
export function formatM(v) { return `${(Number(v) || 0).toFixed(1)} N·cm` }