/**
 * collisionModel.js — 碰撞实验室（一维碰撞 · 恢复系数 e）物理模型唯一口径来源
 *
 * 对标 PhET Collision Lab「Explore 1D + Inelastic(Stick)」：
 *   光滑水平轨道（0–10 m、无摩擦、无转动）上两小球 A、B 沿同一直线运动，
 *   初位置 x₁ = 2.5 m、x₂ = 6.5 m；初速度 v₁、v₂（向右为正）；质量 m₁、m₂；
 *   恢复系数 e（0–1，= PhET 的 Elasticity 百分比 / 100）。
 * 一维碰撞公式（接近时 v₁ > v₂）：
 *   v₁′ = [(m₁ − e·m₂)·v₁ + (1 + e)·m₂·v₂] / (m₁ + m₂)
 *   v₂′ = [(m₂ − e·m₁)·v₂ + (1 + e)·m₁·v₁] / (m₁ + m₂)
 *   → 动量恒守恒：m₁v₁ + m₂v₂ = m₁v₁′ + m₂v₂′（与 e 无关）
 *   → 分离速度 / 接近速度 = (v₂′ − v₁′) / (v₁ − v₂) = e
 *   → 动能损失 ΔEk = ½·μ·(1 − e²)·(v₁ − v₂)²，μ = m₁m₂/(m₁ + m₂)
 *     e = 1 弹性（动能守恒）；0 < e < 1 部分弹性（动能减少）；e = 0 完全非弹性（粘合，同速）。
 *
 * 画布比例：C_PPC = 60 px/m（基准）；球半径随质量：r(m) = 0.18 + 0.16·∛m（m）→ r(1 kg) = 0.34 m。
 */
export const TRACK_LEN = 10
export const X1_START = 2.5
export const X2_START = 6.5
export const C_PPC = 60 // px / m（基准设计坐标）
export const M_MIN = 0.5
export const M_MAX = 5.0
export const M_STEP = 0.1
export const V_MIN = -4.0
export const V_MAX = 4.0
export const V_STEP = 0.2
export const E_STEP = 0.05 // 恢复系数步进 5%（PhET Elasticity 滑块）
export const POST_MAX = 2.4 // 碰后最多再演示 2.4 s（真实时间 1×）
export const TOL_PCT = 0.01 // 理想模型动量误差容限（%）：机器精度级别
export const MIN_TYPES = 3
export const DEFAULT_PARAMS = { m1: 1.0, m2: 1.0, v1: 2.0, v2: -1.0, e: 1.0 }

/** 三类碰撞（结论闸门：每类至少 1 组合格记录） */
export const TYPES = [
  { id: 'elastic', name: '弹性碰撞', short: '弹性', sub: 'e = 100% · 动能守恒' },
  { id: 'partial', name: '非弹性碰撞', short: '部分弹性', sub: '0 < e < 100% · 动能减少' },
  { id: 'inelastic', name: '完全非弹性', short: '完全非弹性', sub: 'e = 0 · 同速前进，损失最大' },
]

/** 预设（对标 PhET 课堂常用四组） */
export const PRESETS = [
  { id: 'equal-elastic', name: '等质量弹性', sub: '1 kg 迎面对撞 1 kg，e = 100%', m1: 1.0, m2: 1.0, v1: 2.0, v2: -1.0, e: 1.0 },
  { id: 'heavy-light', name: '重撞轻', sub: '3 kg 撞静止 1 kg，e = 100%', m1: 3.0, m2: 1.0, v1: 2.0, v2: 0.0, e: 1.0 },
  { id: 'light-heavy', name: '轻撞重', sub: '1 kg 撞静止 3 kg，e = 100%（A 反弹）', m1: 1.0, m2: 3.0, v1: 2.0, v2: 0.0, e: 1.0 },
  { id: 'perfect-inelastic', name: '完全非弹性', sub: '1 kg 撞静止 1 kg，e = 0（粘合同速）', m1: 1.0, m2: 1.0, v1: 2.0, v2: 0.0, e: 0.0 },
]

export function ballRadius(m) {
  return 0.18 + 0.16 * Math.cbrt(Math.max(0.05, m))
}

export function typeOfE(e) {
  if (e >= 0.999) return TYPES[0]
  if (e <= 0.001) return TYPES[2]
  return TYPES[1]
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

/** 碰撞前后全部物理量（纯函数，无时间） */
export function collide({ m1, m2, v1, v2, e }) {
  const ee = clamp(e, 0, 1)
  const M = m1 + m2
  const approaching = v1 > v2
  const pBefore = m1 * v1 + m2 * v2
  const ekBefore = 0.5 * m1 * v1 * v1 + 0.5 * m2 * v2 * v2
  let v1p = v1
  let v2p = v2
  if (approaching) {
    v1p = ((m1 - ee * m2) * v1 + (1 + ee) * m2 * v2) / M
    v2p = ((m2 - ee * m1) * v2 + (1 + ee) * m1 * v1) / M
  }
  const pAfter = m1 * v1p + m2 * v2p
  const ekAfter = 0.5 * m1 * v1p * v1p + 0.5 * m2 * v2p * v2p
  const pErrPct = approaching ? Math.abs(pAfter - pBefore) / Math.max(Math.abs(pBefore), 1e-9) * 100 : 0
  const ekLossPct = approaching && ekBefore > 1e-12 ? Math.max(0, (ekBefore - ekAfter) / ekBefore * 100) : 0
  const eCheck = approaching ? (v2p - v1p) / (v1 - v2) : ee
  const stuck = approaching && ee <= 1e-9
  const mu = (m1 * m2) / M
  return {
    m1, m2, v1, v2, e: ee, approaching,
    v1p, v2p, pBefore, pAfter, pErrPct, pOk: approaching && pErrPct < TOL_PCT,
    ekBefore, ekAfter, ekLossPct, eCheck: Math.abs(eCheck) < 1e-12 ? 0 : eCheck,
    mu, stuck, vCommon: stuck ? pBefore / M : null,
    type: typeOfE(ee).id, typeName: typeOfE(ee).name,
  }
}

/** 到轨道端（球面碰壁）的时间；不动返回 Infinity */
function timeToWall(x, r, v) {
  if (v > 1e-12) return Math.max(0, (TRACK_LEN - r - x) / v)
  if (v < -1e-12) return Math.max(0, (x - r) / -v)
  return Infinity
}

/**
 * 生成一次碰撞的完整时间线（纯数据，rAF 内只读）：
 *   { ...collide(), r1, r2, touch, x1_0, x2_0, tCol, xCol, postEnd, tEnd, collided, reason }
 * tCol = null 表示两球不会相遇（v₁ ≤ v₂）。
 */
export function simulate({ m1, m2, v1, v2, e, x1 = X1_START, x2 = X2_START }) {
  const info = collide({ m1, m2, v1, v2, e })
  const r1 = ballRadius(m1)
  const r2 = ballRadius(m2)
  const touch = r1 + r2
  let tCol = null
  let xCol = null
  let postEnd = 0
  let tEnd
  let reason = ''
  if (info.approaching) {
    const gap = Math.max(0, (x2 - x1) - touch)
    tCol = gap / (v1 - v2)
    xCol = x1 + v1 * tCol
    const x2Col = x2 + v2 * tCol
    const w1 = timeToWall(xCol, r1, info.v1p)
    const w2 = timeToWall(x2Col, r2, info.v2p)
    postEnd = Math.min(w1, w2, POST_MAX)
    if (!Number.isFinite(postEnd) || postEnd <= 0) postEnd = POST_MAX
    tEnd = tCol + postEnd
  } else {
    const w1 = timeToWall(x1, r1, v1)
    const w2 = timeToWall(x2, r2, v2)
    const m = Math.min(w1, w2)
    tEnd = Number.isFinite(m) && m > 0 ? Math.min(m, POST_MAX) : 1.2
    postEnd = tEnd
    reason = 'no-approach'
  }
  return {
    ...info, r1, r2, touch, x1_0: x1, x2_0: x2,
    tCol, xCol, postEnd, tEnd, collided: info.approaching, reason,
  }
}

/** t 时刻两球状态（t 自动夹到 [0, tEnd]） */
export function stateAt(run, t) {
  const tc = Math.max(0, Math.min(t, run.tEnd))
  if (!run.collided || tc <= run.tCol) {
    return {
      x1: run.x1_0 + run.v1 * tc, x2: run.x2_0 + run.v2 * tc,
      v1: run.v1, v2: run.v2, collided: false, stuck: false, t: tc,
    }
  }
  const dt = tc - run.tCol
  return {
    x1: run.xCol + run.v1p * dt,
    x2: run.xCol + run.touch + run.v2p * dt,
    v1: run.v1p, v2: run.v2p, collided: true, stuck: run.stuck, t: tc,
  }
}

/** 质心位置 x_cm = (m₁x₁ + m₂x₂)/(m₁ + m₂)（与是否碰撞无关，始终匀速） */
export function centerOfMass(run, s) {
  return (run.m1 * s.x1 + run.m2 * s.x2) / (run.m1 + run.m2)
}

/** 记录去重键：质量(0.1 kg) | 速度(0.1 m/s) | e(%) */
export function recordKey(info) {
  return `${info.m1.toFixed(1)}|${info.m2.toFixed(1)}|${info.v1.toFixed(1)}|${info.v2.toFixed(1)}|${(info.e * 100).toFixed(0)}`
}

/** 加入记录表：同一组参数不重复计数；未碰撞不允许记录 */
export function addRecord(records, info) {
  if (!info.approaching) {
    return { ok: false, records, reason: '两球没有发生碰撞（v₁ ≤ v₂），无法记录：让两球相向运动或让后面的球更快。' }
  }
  const key = recordKey(info)
  if (records.some((r) => r.key === key)) {
    return { ok: false, records, reason: '这组参数已经记录过了，不重复计数：换一个质量、速度或恢复系数再测。' }
  }
  const rec = {
    key, m1: info.m1, m2: info.m2, v1: info.v1, v2: info.v2, e: info.e,
    v1p: info.v1p, v2p: info.v2p,
    pBefore: info.pBefore, pAfter: info.pAfter, pErrPct: info.pErrPct,
    ekBefore: info.ekBefore, ekAfter: info.ekAfter, ekLossPct: info.ekLossPct,
    type: info.type,
  }
  return { ok: true, records: [...records, rec], rec, reason: '' }
}

/** 结论闸门：弹性 / 部分弹性 / 完全非弹性 三类各至少 1 组合格记录 */
export function concludeCollision(records) {
  const have = { elastic: 0, partial: 0, inelastic: 0 }
  records.forEach((r) => { if (r.type in have) have[r.type] += 1 })
  const done = TYPES.every((t) => have[t.id] >= 1)
  const missing = TYPES.filter((t) => have[t.id] < 1).map((t) => t.name)
  const passN = records.filter((r) => r.pErrPct < TOL_PCT).length
  let msg
  if (done) msg = '✓ 三类碰撞都测过了：动量总是守恒；只有 e = 1（弹性）动能守恒，e = 0 动能损失最大'
  else if (records.length === 0) msg = '还没有记录：先跑一次碰撞并点「📌 记录」'
  else msg = `还缺：${missing.join('、')}（${TYPES.filter((t) => have[t.id] < 1).map((t) => t.sub).join('；')}）`
  return { done, have, missing, passN, msg }
}

export { clamp }