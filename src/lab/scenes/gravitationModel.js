/**
 * gravitationModel.js — 「万有引力定律」物理模型（口径唯一来源）
 *   人教 2019 必修第二册 7.2《万有引力定律》
 *
 * 一、定律：F = G·m₁·m₂ / r²（r：质点间距；均匀球体取两球心距）
 *   G = 6.674×10⁻¹¹ N·m²/kg²（CODATA 2018：6.67430×10⁻¹¹；教材常取 6.67×10⁻¹¹）
 * 二、卡文迪什扭秤（教学型，1:1 实物参数）：
 *   横杆 L = 200 mm，两端铅球 m = 20 g（Ø15 mm），铅大球 M ∈ {3, 6, 9} kg（ρ = 11 340 kg/m³），
 *   大球与小球表面间隙 0.5 mm → 球心距 r = r_M + r_m + gap；
 *   悬丝扭摆周期 T = 600 s 标定 κ = 4π²I/T²；
 *   平衡：κθ = F·L（两小球各受 F、力臂 L/2）→ θ = G·M·m·L / (κ·r²)；
 *   光杠杆：s = 2·D·tanθ（D = 1.50 m）→ G测 = κθr² / (L·M·m)。
 *   说明：θ 很小（≈ 0.5°），按教材简化模型忽略小球转动带来的距离变化（θ 由平衡式直接解出）。
 * 三、称量地球与月–地检验：
 *   M = gR²/G（g = 9.80 m/s²，R = 6 371 km → 5.96×10²⁴ kg）；
 *   a观 = 4π²r/T² 与 a理 = g(R/r)² 比较：近地卫星 9.80 / 9.80、同步卫星 0.2242 / 0.2237、
 *   月球 2.724×10⁻³ / 2.692×10⁻³（差 1.2%）。
 */

export const G = 6.674e-11 // N·m²/kg²（CODATA 2018 6.67430×10⁻¹¹）
export const G_TEXT = 6.674e-11 // 展示用
export const RHO_LEAD = 11340 // kg/m³ 铅的密度
export const R_EARTH = 6.371e6 // m 地球半径（教材 6 371 km）
export const M_EARTH_REAL = 5.972e24 // kg 地球真实质量（对照）
export const G_SURFACE = 9.80 // m/s² 地面重力加速度（教材值）
export const MOON_R = 3.844e8 // m 地月距离
export const MOON_T_DAY = 27.32 // 天 月球公转周期
export const MOON_T = MOON_T_DAY * 86400 // s

export const TWO_PI = Math.PI * 2

/* ================================================================== */
/* 一、万有引力公式                                                    */
/* ================================================================== */
/** F = G·m₁·m₂ / r²（N）。r 下限保护 1e-6 m，避免除零。 */
export function gravForce(m1, m2, r) {
  const rr = Math.max(1e-6, r)
  return (G * m1 * m2) / (rr * rr)
}

/** 铅球半径（m）：r = (3m / 4πρ)^(1/3) */
export function sphereRadius(mass, rho = RHO_LEAD) {
  return Math.cbrt((3 * mass) / (4 * Math.PI * rho))
}

/* ================================================================== */
/* 二、Tab1 ①②③ 演示参数                                              */
/* ================================================================== */
export const DEMO_M = 100 // kg（①② 两球各 100 kg）
export const R_STEPS = [1.0, 2.0, 3.0] // m（② 距离扫描）
export const MASS_PAIRS = [
  [50, 100],
  [100, 100],
  [100, 200],
] // kg（③ 质量乘积扫描：5 000 / 10 000 / 20 000 kg²）

/* ================================================================== */
/* 三、Tab2 方案 ①：两球引力（对标 PhET Gravity Force Lab）            */
/* ================================================================== */
export const FORCE_M_LEVELS = [100, 200, 400] // kg
export const FORCE_R_LEVELS = [1, 2, 3, 4] // m
export const FORCE_DEFAULT = { m1: 100, m2: 400, r: 4 } // PhET 默认：0.167 μN
export const FORCE_REF = gravForce(400, 400, 1) // 实验台最大力 10.68 μN（箭头统一标度基准）

export function forceRecordKey(m1, m2, r) {
  return `force|m1=${m1}|m2=${m2}|r=${r}`
}
export function makeForceRecord(m1, m2, r) {
  const F = gravForce(m1, m2, r)
  return {
    scheme: 'force',
    key: forceRecordKey(m1, m2, r),
    m1, m2, r,
    F,
    FuN: F * 1e6,
    mprod: m1 * m2,
  }
}

/* ================================================================== */
/* 四、卡文迪什扭秤（1:1 教学型，人教 2019 必修二 图 7.2-3）            */
/* ================================================================== */
export const TORSION = {
  arm: 0.20, // m 横杆全长 L（两小球球心距）= 200 mm
  mSmall: 0.020, // kg 小球质量（铅球 Ø15.0 mm）
  rSmall: 0.0075, // m 小球半径
  gap: 0.0005, // m 大球与小球表面间隙 0.5 mm
  mBigLevels: [3, 6, 9], // kg 大球档位
  rodM: 0.010, // kg 横杆 10 g
  rodL: 0.20, // m
  vrodM: 0.004, // kg T 形架竖杆 4 g
  vrodL: 0.12, // m 竖杆（轴到平面镜）
  T: 600, // s 扭摆周期（标定 κ = 4π²I/T²）
  D: 1.50, // m 平面镜到刻度尺
  scaleHalf: 45, // mm 刻度尺半宽（±45 mm，0 居中）
}

export const TORSION_ANIM = { approach: 0.8, settle: 1.4, dur: 3.2 } // s：大球移近 → 阻尼扭转 → 稳定

/** 大球半径（m） */
export function torsionBigRadius(M) {
  return sphereRadius(M)
}
/** 大球与小球球心距 r（m） */
export function torsionSep(M) {
  return torsionBigRadius(M) + TORSION.rSmall + TORSION.gap
}
/** T 形架转动惯量 I（kg·m²）：两小球（含自转）+ 横杆 + 竖杆 */
export function torsionI() {
  const { arm, mSmall, rSmall, rodM, rodL, vrodM, vrodL } = TORSION
  return 2 * mSmall * (arm / 2) ** 2 + 2 * (2 / 5) * mSmall * rSmall * rSmall + (1 / 12) * rodM * rodL * rodL + (1 / 12) * vrodM * vrodL * vrodL
}
/** 悬丝扭转系数 κ（N·m/rad）= 4π²I / T² */
export function torsionKappa() {
  return (4 * Math.PI * Math.PI * torsionI()) / (TORSION.T * TORSION.T)
}

/**
 * 扭秤平衡态（side = 'A' | 'B'：大球放在使 T 形架逆时针 / 顺时针转的一侧，即半周法）
 * 返回：r 球心距(m)、F 引力(N)、theta 扭角(rad，带符号)、thetaDeg、s 光点位移(mm，带符号)、Gmeas 测得 G
 */
export function torsionState(M, side = 'A') {
  const { arm, mSmall, D } = TORSION
  const r = torsionSep(M)
  const F = gravForce(M, mSmall, r)
  const tau = F * arm
  const thetaMag = tau / torsionKappa()
  const sign = side === 'B' ? -1 : 1
  const theta = thetaMag * sign
  const s = 2 * D * Math.tan(theta) * 1000 // mm
  const Gmeas = (torsionKappa() * thetaMag * r * r) / (arm * M * mSmall)
  return {
    M, side, r,
    F,
    FnN: F * 1e9,
    tau,
    theta,
    thetaMag,
    thetaDeg: (theta * 180) / Math.PI,
    thetaDegMag: (thetaMag * 180) / Math.PI,
    s,
    Gmeas,
  }
}

/**
 * 演示动画：扭角相对进展 0→1（t 为演示开始后的秒数）
 *   0 ~ approach：大球移近（扭角仍 0）
 *   approach ~ approach+settle：欠阻尼摆动收敛到 1（画面示意）
 *   ≥ approach+settle：1
 */
export function torsionThetaRel(t) {
  const { approach, settle } = TORSION_ANIM
  if (t <= approach) return 0
  const u = Math.min(1, (t - approach) / settle)
  if (u >= 1) return 1
  const raw = 1 - Math.exp(-6.5 * u) * Math.cos(TWO_PI * 1.75 * u)
  return Math.max(0, raw)
}

/** 大球移近进展 0→1（0 ~ approach 秒） */
export function torsionApproachRel(t) {
  const u = Math.min(1, Math.max(0, t / TORSION_ANIM.approach))
  return u * u * (3 - 2 * u)
}

export function torsionRecordKey(M, side) {
  return `torsion|M=${M}|side=${side}`
}
export function makeTorsionRecord(M, side) {
  const st = torsionState(M, side)
  return {
    scheme: 'torsion',
    key: torsionRecordKey(M, side),
    M, side,
    r: st.r,
    F: st.F,
    FnN: st.FnN,
    theta: st.theta,
    thetaDeg: st.thetaDeg,
    thetaDegMag: st.thetaDegMag,
    s: st.s,
    Gmeas: st.Gmeas,
  }
}

/* ================================================================== */
/* 五、称量地球 + 月–地检验（Tab2 方案 ③）                              */
/* ================================================================== */
/** 称量地球：M = gR²/G（kg） */
export function earthMass(g = G_SURFACE, R = R_EARTH) {
  return (g * R * R) / G
}

/** 三档天体的观测参数 */
const ORBIT_DEFS = [
  { id: 'near', name: '近地卫星', short: '近地', r: R_EARTH, T: TWO_PI * Math.sqrt(R_EARTH / G_SURFACE), orbitPx: 34, color: '#1E88E5' },
  { id: 'geo', name: '同步卫星', short: '同步', r: 4.2164e7, T: 86164, orbitPx: 72, color: '#00897B' },
  { id: 'moon', name: '月球', short: '月球', r: MOON_R, T: MOON_T, orbitPx: 124, color: '#78909C' },
]

export function fmtPeriod(sec) {
  if (sec < 7200) return `${(sec / 60).toFixed(1)} min`
  if (sec < 172800) return `${(sec / 3600).toFixed(2)} h`
  return `${(sec / 86400).toFixed(2)} 天`
}
export function fmtDistance(km) {
  if (km >= 1e5) return `${(km / 1e4).toFixed(2)}×10⁴ km`
  return `${km.toFixed(0)} km`
}

export const ORBIT_BODIES = ORBIT_DEFS.map((d) => {
  const rOverR = d.r / R_EARTH
  const aObs = (4 * Math.PI * Math.PI * d.r) / (d.T * d.T)
  const aTh = G_SURFACE / (rOverR * rOverR)
  return {
    ...d,
    rOverR,
    aObs,
    aTh,
    ratio: aObs / aTh,
    Ttxt: fmtPeriod(d.T),
    rKm: d.r / 1000,
  }
})

export function orbitState(id) {
  return ORBIT_BODIES.find((b) => b.id === id) || ORBIT_BODIES[0]
}

export function orbitRecordKey(id) {
  return `orbit|body=${id}`
}
export function makeOrbitRecord(id) {
  const b = orbitState(id)
  return {
    scheme: 'orbit',
    key: orbitRecordKey(id),
    body: id,
    name: b.name,
    r: b.r,
    rOverR: b.rOverR,
    T: b.T,
    Ttxt: b.Ttxt,
    aObs: b.aObs,
    aTh: b.aTh,
    ratio: b.ratio,
  }
}

/** 月–地检验（默认月球）汇总 */
export function moonTest() {
  const b = orbitState('moon')
  return {
    aObs: b.aObs,
    aTh: b.aTh,
    ratio: b.ratio,
    diffPct: (b.ratio - 1) * 100,
    rOverR: b.rOverR,
    gOverA: G_SURFACE / b.aObs,
    rOverRSq: b.rOverR * b.rOverR,
  }
}

/* ================================================================== */
/* 六、Tab2 记录 / 统计 / 结论闸门                                      */
/* ================================================================== */
export function recText(r) {
  if (r.scheme === 'force') {
    return `① 两球 m₁=${r.m1} kg、m₂=${r.m2} kg、r=${r.r.toFixed(1)} m → F=${r.FuN.toFixed(3)} μN（m₁m₂=${r.mprod}）`
  }
  if (r.scheme === 'torsion') {
    return `② 扭秤 M=${r.M} kg · ${r.side === 'A' ? '正放 A' : '半周 B'} → θ=${r.thetaDeg.toFixed(3)}°、s=${r.s.toFixed(1)} mm、G=${(r.Gmeas * 1e11).toFixed(3)}×10⁻¹¹`
  }
  return `③ ${r.name} r=${(r.r / 1e6).toFixed(2)}×10⁶ m → a观=${r.aObs.toExponential(3)}、a观/a理=${r.ratio.toFixed(3)}`
}

export function addGravityRecord(records, rec) {
  if (records.some((r) => r.key === rec.key)) {
    return { ok: false, reason: `这组参数已经记录过了（${recText(rec)}）—— 换一个参数再测，才能对比出规律。`, records }
  }
  return { ok: true, rec, records: [...records, rec] }
}

export function gravityStats(records) {
  const fr = records.filter((r) => r.scheme === 'force')
  const tr = records.filter((r) => r.scheme === 'torsion')
  const mr = records.filter((r) => r.scheme === 'orbit')

  // ① 质量组：同一 r 下不同 m₁m₂ 的个数；距离组：同一 (m₁,m₂) 下不同 r 的个数
  const byR = new Map()
  fr.forEach((r) => {
    if (!byR.has(r.r)) byR.set(r.r, new Set())
    byR.get(r.r).add(r.mprod)
  })
  const byM = new Map()
  fr.forEach((r) => {
    const k = `${r.m1}x${r.m2}`
    if (!byM.has(k)) byM.set(k, new Set())
    byM.get(k).add(r.r)
  })
  const massGroup = Math.max(0, ...Array.from(byR.values()).map((s) => s.size))
  const distGroup = Math.max(0, ...Array.from(byM.values()).map((s) => s.size))
  const forceMassOk = massGroup >= 2
  const forceDistOk = distGroup >= 2
  const forceOk = forceMassOk && forceDistOk

  // ② 扭秤：大球档位去重 ≥ 2 且 A/B 半周法都测过
  const torsM = Array.from(new Set(tr.map((r) => r.M)))
  const torsSide = Array.from(new Set(tr.map((r) => r.side)))
  const torsionOk = torsM.length >= 2 && torsSide.length >= 2

  // ③ 月–地检验：三档都测
  const orbitIds = Array.from(new Set(mr.map((r) => r.body)))
  const orbitOk = orbitIds.length >= 3

  const total = records.length
  return {
    total,
    forceCount: fr.length,
    massGroup,
    distGroup,
    forceMassOk,
    forceDistOk,
    forceOk,
    torsM,
    torsSide,
    torsionOk,
    orbitIds,
    orbitOk,
    done: forceOk && torsionOk && orbitOk,
    slots: {
      force: { n: Math.min(massGroup, 2) + Math.min(distGroup, 2), need: 4, ok: forceOk },
      torsion: { n: (torsM.length >= 2 ? 1 : 0) + (torsSide.length >= 2 ? 1 : 0), need: 2, ok: torsionOk },
      orbit: { n: Math.min(orbitIds.length, 3), need: 3, ok: orbitOk },
    },
  }
}

export function concludeGravityLab(records) {
  const st = gravityStats(records)
  if (st.done) {
    return {
      done: true,
      stat: st,
      msg: `✓ 达标：① 两球引力（质量组 ${st.massGroup} 档 × 距离组 ${st.distGroup} 档）② 扭秤测 G（大球 ${st.torsM.join('/')} kg × 半周法 A/B）③ 月–地检验（${st.orbitIds.length}/3 档）—— F = G·m₁m₂/r² 与平方反比得到验证，共 ${st.total} 组记录`,
    }
  }
  const need = []
  if (!st.forceOk) {
    const parts = []
    if (!st.forceMassOk) parts.push(`固定 r 改质量乘积还差 ${2 - st.massGroup} 档`)
    if (!st.forceDistOk) parts.push(`固定质量改 r 还差 ${2 - st.distGroup} 档`)
    need.push(`① 两球引力：${parts.join('、')}`)
  }
  if (!st.torsionOk) {
    const parts = []
    if (st.torsM.length < 2) parts.push(`大球档位还差 ${2 - st.torsM.length} 档`)
    if (st.torsSide.length < 2) parts.push('半周法 A/B 还差 1 种方位')
    need.push(`② 扭秤测 G：${parts.join('、')}`)
  }
  if (!st.orbitOk) need.push(`③ 月–地检验：还差 ${3 - st.orbitIds.length} 档天体`)
  return { done: false, stat: st, msg: `还不能下结论：${need.join('；')}。当前共 ${st.total} 组记录` }
}