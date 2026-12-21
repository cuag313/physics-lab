/**
 * projectileModel.js — 斜抛运动仿真实验（力学 · 高中力学 · 必修二）口径唯一来源
 *
 * 坐标：x 水平向右（发射点 O 为原点），y 竖直向上（地面 y = 0）；发射点与落地点等高（h = 0）。
 * 常量：g = 9.8 m/s²；空气密度 ρ = 1.225 kg/m³；6 种弹丸的质量 / 直径 / 阻力系数沿用 PhET 取值。
 *
 * 理想斜抛（不计空气阻力）：
 *   x = v₀cosθ·t，y = v₀sinθ·t − ½gt²
 *   T = 2v₀sinθ / g，R = v₀² sin2θ / g，H = v₀² sin²θ / (2g)，t_apex = v₀sinθ / g
 *   ⇒ 等高时：同一 v₀ 下 θ 与 90° − θ 射程相等；θ = 45° 射程最大；同一 θ 下 R ∝ v₀²。
 * 空气阻力（可选）：F_d = ½ρCdA·v²，方向与速度相反（a = −g ŷ − (k/m)·v·v⃗），
 *   k/m = ½ρCd(πd²/4)/m；RK4 数值积分，dt = 0.002 s，落地时刻线性插值。
 */
export const G = 9.8
export const RHO_AIR = 1.225
export const PX_PER_M = 7 // 设计坐标：7 px / m（projectileRig.js 与 Tab2 共用）
export const DEG = Math.PI / 180
export const DT = 0.002
export const V0_MIN = 5
export const V0_MAX = 30
export const V0_STEP = 1
export const ANGLE_MIN = 5
export const ANGLE_MAX = 85
export const ANGLE_STEP = 1
export const DEFAULTS = { v0: 20, angle: 45, air: false, projId: 'cannonball' }
export const ANGLE_PRESETS = [30, 45, 60]
export const V0_PRESETS = [10, 15, 20, 30]
export const DOT_INTERVAL = 0.2 // 等时间点间隔 s（Tab1/Tab2 同一口径）
export const DROP_TOL_PCT = 1.0 // R/v₀² 恒定性容差 %
export const MIN_ANGLE_RECORDS = 3
export const MIN_V0_RECORDS = 3
export const TRAIL_COLORS = ['#1E88E5', '#8E24AA', '#2E7D32', '#00838F', '#6D4C41']

/** 6 种弹丸（质量 kg / 直径 m / 阻力系数，PhET 取值）；color/edge 为画法配色 */
export const PROJ_ORDER = ['cannonball', 'baseball', 'golfball', 'basketball', 'bowling', 'football']
export const PROJECTILES = {
  cannonball: { id: 'cannonball', name: '炮弹', mass: 17.6, diameter: 0.18, Cd: 0.47, color: '#4E5964', edge: '#20272E', pattern: 'steel' },
  baseball: { id: 'baseball', name: '棒球', mass: 0.145, diameter: 0.074, Cd: 0.35, color: '#FFFFFF', edge: '#B71C1C', pattern: 'baseball' },
  golfball: { id: 'golfball', name: '高尔夫球', mass: 0.046, diameter: 0.043, Cd: 0.25, color: '#FFFFFF', edge: '#90A4AE', pattern: 'golf' },
  basketball: { id: 'basketball', name: '篮球', mass: 0.625, diameter: 0.24, Cd: 0.47, color: '#EF6C00', edge: '#5D2E00', pattern: 'basketball' },
  bowling: { id: 'bowling', name: '保龄球', mass: 6.35, diameter: 0.218, Cd: 0.47, color: '#23272B', edge: '#000000', pattern: 'bowling' },
  football: { id: 'football', name: '橄榄球', mass: 0.41, diameter: 0.17, Cd: 0.05, color: '#8D4B22', edge: '#4E2A12', pattern: 'football' },
}

export function projOf(id) {
  return PROJECTILES[id] || PROJECTILES.cannonball
}

/** k/m（1/m）：½ρCd(πd²/4)/m — 空气阻力的「单位质量阻力系数」，越大受阻力影响越明显 */
export function dragK(id) {
  const p = projOf(id)
  const A = Math.PI * (p.diameter / 2) ** 2
  return (0.5 * RHO_AIR * p.Cd * A) / p.mass
}

export function clampAngle(deg) {
  return Math.min(ANGLE_MAX, Math.max(ANGLE_MIN, deg))
}
export function clampV0(v0) {
  return Math.min(V0_MAX, Math.max(V0_MIN, v0))
}

/** 理想斜抛的四个特征量（h = 0、不计阻力） */
export function idealInfo(v0, deg) {
  const th = deg * DEG
  const vx0 = v0 * Math.cos(th)
  const vy0 = v0 * Math.sin(th)
  return {
    vx0,
    vy0,
    tApex: vy0 / G,
    T: (2 * vy0) / G,
    R: (v0 * v0 * Math.sin(2 * th)) / G,
    H: (vy0 * vy0) / (2 * G),
  }
}

/** 理想斜抛在 t 时刻的状态（解析解）；t 超出飞行时间时按落地状态返回 */
export function idealState(v0, deg, t) {
  const { T } = idealInfo(v0, deg)
  const tt = Math.min(Math.max(0, t), T)
  const th = deg * DEG
  const vx = v0 * Math.cos(th)
  const vy = v0 * Math.sin(th) - G * tt
  return { t: tt, x: vx * tt, y: Math.max(0, v0 * Math.sin(th) * tt - 0.5 * G * tt * tt), vx, vy, v: Math.hypot(vx, vy) }
}

function rk4State(v0, deg, projId) {
  const k = dragK(projId)
  const th = deg * DEG
  let t = 0
  let x = 0
  let y = 0
  let vx = v0 * Math.cos(th)
  let vy = v0 * Math.sin(th)
  const acc = (ax0, ay0) => {
    const v = Math.hypot(ax0, ay0)
    return [-k * v * ax0, -G - k * v * ay0]
  }
  const samples = [{ t: 0, x: 0, y: 0, vx, vy }]
  let H = 0
  let tApex = 0
  let xApex = 0
  for (let i = 0; i < 60000; i += 1) {
    const [a1x, a1y] = acc(vx, vy)
    const [a2x, a2y] = acc(vx + (a1x * DT) / 2, vy + (a1y * DT) / 2)
    const [a3x, a3y] = acc(vx + (a2x * DT) / 2, vy + (a2y * DT) / 2)
    const [a4x, a4y] = acc(vx + a3x * DT, vy + a3y * DT)
    const nvx = vx + (DT / 6) * (a1x + 2 * a2x + 2 * a3x + a4x)
    const nvy = vy + (DT / 6) * (a1y + 2 * a2y + 2 * a3y + a4y)
    const nx = x + (DT * (vx + nvx)) / 2
    const ny = y + (DT * (vy + nvy)) / 2
    if (y > H) {
      H = y
      tApex = t
      xApex = x
    }
    if (ny <= 0 && t > 0.05) {
      const f = y / (y - ny) // 0..1 落地时刻在两采样点之间的比例
      const tl = t + f * DT
      const xl = x + f * (nx - x)
      const vxl = vx + f * (nvx - vx)
      const vyl = vy + f * (nvy - vy)
      samples.push({ t: tl, x: Math.max(0, xl), y: 0, vx: vxl, vy: vyl })
      return {
        k, samples, H, tApex: tApex + f * DT, xApex,
        T: tl, R: xl, vLand: Math.hypot(vxl, vyl), landDeg: Math.atan2(-vyl, vxl) / DEG,
      }
    }
    t += DT
    x = nx
    y = ny
    vx = nvx
    vy = nvy
    samples.push({ t, x, y, vx, vy })
  }
  // 理论不会到这里（vy 初速为正、g > 0 必然落地）；保险返回最后状态
  return { k, samples, H, tApex, xApex, T: t, R: x, vLand: Math.hypot(vx, vy), landDeg: Math.atan2(-vy, vx) / DEG }
}

/**
 * 生成一条完整弹道（理想解析采样或含阻力 RK4 采样，统一按 dt = 0.002 s，末点 = 落地点）。
 * @returns {{v0,deg,air,projId,T,R,H,tApex,xApex,vLand,landDeg,samples:Array,k:number,ideal:boolean}}
 */
export function makeTrajectory({ v0, deg, air = false, projId = 'cannonball' }) {
  const a = clampAngle(deg)
  const v = clampV0(v0)
  if (!air) {
    const info = idealInfo(v, a)
    const n = Math.max(1, Math.ceil(info.T / DT))
    const samples = []
    const th = a * DEG
    const vx = v * Math.cos(th)
    const vy0 = v * Math.sin(th)
    for (let i = 0; i <= n; i += 1) {
      const t = (info.T * i) / n
      samples.push({ t, x: vx * t, y: Math.max(0, vy0 * t - 0.5 * G * t * t), vx, vy: vy0 - G * t })
    }
    samples[n] = { t: info.T, x: info.R, y: 0, vx, vy: -vy0 }
    return {
      v0: v, deg: a, air: false, projId, T: info.T, R: info.R, H: info.H,
      tApex: info.tApex, xApex: info.R / 2, vLand: v, landDeg: a, samples, k: 0, ideal: true,
    }
  }
  const r = rk4State(v, a, projId)
  return {
    v0: v, deg: a, air: true, projId, T: r.T, R: r.R, H: r.H,
    tApex: r.tApex, xApex: r.xApex, vLand: r.vLand, landDeg: r.landDeg, samples: r.samples, k: r.k, ideal: false,
  }
}

/** 弹道上 t 时刻的状态（在采样点间线性插值；t ≥ T 返回落地点） */
export function stateAt(traj, t) {
  const S = traj.samples
  const n = S.length
  if (t <= 0) {
    const s = S[0]
    return { t: 0, x: s.x, y: s.y, vx: s.vx, vy: s.vy, v: Math.hypot(s.vx, s.vy) }
  }
  if (t >= traj.T) {
    const s = S[n - 1]
    return { t: traj.T, x: s.x, y: 0, vx: s.vx, vy: s.vy, v: Math.hypot(s.vx, s.vy) }
  }
  let lo = 0
  let hi = n - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (S[mid].t <= t) lo = mid
    else hi = mid
  }
  const a = S[lo]
  const b = S[hi]
  const f = (t - a.t) / Math.max(1e-12, b.t - a.t)
  const vx = a.vx + f * (b.vx - a.vx)
  const vy = a.vy + f * (b.vy - a.vy)
  return { t, x: a.x + f * (b.x - a.x), y: Math.max(0, a.y + f * (b.y - a.y)), vx, vy, v: Math.hypot(vx, vy) }
}

/** 等时间点时刻表：0, 0.2, 0.4 … ≤ T，且总把落地点 T 补进去 */
export function equalTimeDots(T, step = DOT_INTERVAL) {
  const out = []
  for (let k = 0; k * step <= T + 1e-9; k += 1) out.push(Math.min(T, k * step))
  if (out.length === 0 || Math.abs(out[out.length - 1] - T) > 1e-6) out.push(T)
  return out
}

/* ================================================================== */
/* Tab2 记录、规律闸门与结论                                             */
/* ================================================================== */

/** 记录去重键：不计阻力时射程与弹丸种类无关（质量、形状不影响），含阻力时按弹丸区分 */
export function shotKey(shot) {
  return shot.air ? `${shot.theta}|${shot.v0}|1|${shot.projId}` : `${shot.theta}|${shot.v0}|0`
}

export function shotFromTraj(tr) {
  return {
    theta: tr.deg, v0: tr.v0, air: !!tr.air, projId: tr.air ? tr.projId : 'any',
    R: tr.R, H: tr.H, T: tr.T, vLand: tr.vLand, landDeg: tr.landDeg,
  }
}

/** 追加记录（同键不重复计数） */
export function addRecord(records, shot) {
  const key = shotKey(shot)
  const exists = records.some((r) => shotKey(r) === key)
  if (exists) return { added: false, records, key }
  return { added: true, records: [...records, { ...shot, key }], key }
}

/**
 * 规律 ①（角度）：不计阻力的记录里，存在同一个 v₀ 满足：
 *   ≥3 个不同角度、含 45°、45° 的射程严格最大、含一对互余角（θ₁ + θ₂ = 90°）且两者射程相等。
 */
export function checkAngleLaw(records) {
  const dry = records.filter((r) => !r.air)
  const byV = new Map()
  dry.forEach((r) => {
    const k = r.v0
    if (!byV.has(k)) byV.set(k, [])
    byV.get(k).push(r)
  })
  const groups = [...byV.entries()].map(([v0, rows]) => {
    const angs = rows.map((r) => r.theta).sort((a, b) => a - b)
    const r45 = rows.find((r) => r.theta === 45) || null
    const others = rows.filter((r) => r.theta !== 45)
    const has45 = !!r45
    const max45 = has45 && others.every((r) => r45.R > r.R + 1e-9)
    let comp = null
    for (let i = 0; i < rows.length && !comp; i += 1) {
      for (let j = i + 1; j < rows.length; j += 1) {
        if (rows[i].theta !== rows[j].theta && rows[i].theta + rows[j].theta === 90) {
          comp = [rows[i], rows[j]]
          break
        }
      }
    }
    const compEq = comp ? Math.abs(comp[0].R - comp[1].R) <= 0.02 : false
    const complete = has45 && max45 && !!comp && compEq
    return { v0, rows, angs, has45, max45, comp, compEq, complete }
  })
  const pick = groups.find((g) => g.complete) || groups.slice().sort((a, b) => b.rows.length - a.rows.length || (b.has45 ? 1 : 0) - (a.has45 ? 1 : 0))[0] || null
  if (!pick) {
    return { pass: false, v0: null, groups, rows: [], hint: '同一 v₀ 下测 3 个角度（如 30°、45°、60°）' }
  }
  let hint = ''
  if (!pick.complete) {
    if (!pick.has45) hint = `v₀ = ${pick.v0} m/s：还差 θ = 45°`
    else if (!pick.comp) hint = `v₀ = ${pick.v0} m/s：还差一对互余角（如 30° 与 60°）`
    else if (!pick.compEq) hint = `v₀ = ${pick.v0} m/s：互余角两组射程应相等`
    else if (!pick.max45) hint = `v₀ = ${pick.v0} m/s：45° 应该射程最大`
    else hint = `v₀ = ${pick.v0} m/s：同一 v₀ 至少 3 个不同角度`
  }
  return { pass: pick.complete, v0: pick.v0, groups, rows: pick.rows, has45: pick.has45, max45: pick.max45, comp: pick.comp, hint }
}

/**
 * 规律 ②（初速度）：不计阻力的记录里，存在同一个 θ 有 ≥3 个不同 v₀，
 * 且 R/v₀² 的相对波动 ≤ DROP_TOL_PCT %（R ∝ v₀²）。
 */
export function checkSpeedLaw(records) {
  const dry = records.filter((r) => !r.air)
  const byA = new Map()
  dry.forEach((r) => {
    const k = r.theta
    if (!byA.has(k)) byA.set(k, [])
    if (!byA.get(k).some((x) => x.v0 === r.v0)) byA.get(k).push(r)
  })
  const groups = [...byA.entries()].map(([theta, rows]) => {
    const sorted = rows.slice().sort((a, b) => a.v0 - b.v0)
    const ratios = sorted.map((r) => r.R / (r.v0 * r.v0))
    const mean = ratios.reduce((s, x) => s + x, 0) / Math.max(1, ratios.length)
    const maxDev = ratios.length ? Math.max(...ratios.map((x) => Math.abs(x - mean) / mean)) * 100 : 0
    return { theta, rows: sorted, ratios, mean, maxDev, distinct: new Set(sorted.map((r) => r.v0)).size, pass: sorted.length >= MIN_V0_RECORDS && maxDev <= DROP_TOL_PCT }
  })
  const pick = groups.find((g) => g.pass) || groups.slice().sort((a, b) => b.distinct - a.distinct)[0] || null
  if (!pick) return { pass: false, theta: null, groups, rows: [], hint: '固定角度 θ（建议 45°），改 v₀ 测 3 组：10、15、20 m/s' }
  return {
    pass: pick.pass, theta: pick.theta, groups, rows: pick.rows, ratios: pick.ratios, mean: pick.mean, maxDev: pick.maxDev, distinct: pick.distinct,
    hint: pick.pass ? '' : `θ = ${pick.theta}°：已有 ${pick.distinct}/${MIN_V0_RECORDS} 个不同 v₀，再测 ${MIN_V0_RECORDS - pick.distinct} 组（同一角度）`,
  }
}

/** 结论闸门：两条规律都通过才 done */
export function concludeProjectile(records) {
  const angle = checkAngleLaw(records)
  const speed = checkSpeedLaw(records)
  const count = (angle.pass ? 1 : 0) + (speed.pass ? 1 : 0)
  const done = count === 2
  const lines = []
  if (done) {
    const a = angle.rows.slice().sort((x, y) => x.theta - y.theta)
    const r45 = a.find((r) => r.theta === 45)
    const comp = angle.comp
    lines.push('斜抛运动 = 水平方向匀速直线运动 + 竖直方向匀变速直线运动（加速度恒为 g，竖直向下）')
    lines.push(`v₀ 一定（${angle.v0} m/s）：θ = 45° 射程最大（${r45.R.toFixed(1)} m）；互余角 ${comp[0].theta}° 与 ${comp[1].theta}° 射程相等（都是 ${comp[0].R.toFixed(1)} m）—— R = v₀²·sin2θ / g`)
    lines.push(`θ 一定（${speed.theta}°）：R 与 v₀² 成正比（v₀ = ${speed.rows.map((r) => r.v0).join(' / ')} m/s，R/v₀² = ${speed.mean.toFixed(3)} 恒定）`)
    lines.push('空气阻力：轨迹前后不对称（下落段更陡）、射程与最大高度都减小，轻而大的物体（如篮球）比炮弹明显得多')
  }
  const hints = []
  if (!angle.pass) hints.push(`① 角度规律：${angle.hint}`)
  if (!speed.pass) hints.push(`② 速度规律：${speed.hint}`)
  return {
    done, count, angle, speed, lines,
    hint: done ? '两条规律都验证通过 ✓' : `还没验证完 —— ${hints.join('；')}（含空气阻力的数据只作对比，不计入）`,
  }
}

export function fmtM(x, d = 1) { return `${x.toFixed(d)} m` }