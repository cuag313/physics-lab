/**
 * cosmicVelocityModel.js — 「三大宇宙速度与同步卫星」物理口径唯一来源（Tab1 / Tab2 文案与读数同源）
 *
 * 教材：人教 2019 必修第二册 7.4《宇宙航行》
 *   v₁ = √(GM/R) = √(gR) = 7.910 km/s（教材 7.9；最小发射速度 / 最大环绕速度）
 *   v₂ = √2·v₁ = 11.187 km/s（教材 11.2）
 *   v₃ = √(v₂² + ((√2−1)·v公)²) = 16.652 km/s（教材 16.7）
 *   同步卫星：T = 地球自转周期（恒星日 86164 s）→ r = ∛(GM·T²/4π²) = 4.2164×10⁷ m（6.62 R），
 *            h = r − R = 3.5793×10⁷ m，v = √(GM/r) = 3075 m/s
 *
 * 轨道（从 r = R 沿切向发射，发射点即近地点；相对误差 < 0.5% 判为教材取整边界）：
 *   v < v₁      → 落回地面（椭圆近地点在地面以下）
 *   v = v₁      → 圆轨道 r = R，T = 84.5 min
 *   v₁<v<v₂     → 椭圆：e = v²/v₁² − 1，r_a = R·v²/(2v₁² − v²)，T = 2π√(a³/GM)
 *   v = v₂      → 抛物线，v∞ = 0
 *   v > v₂      → 双曲线：e = v²/v₁² − 1，a = GM/(v² − v₂²)，v∞ = √(v² − v₂²)
 *
 * 真实开普勒运动：椭圆（偏近点角 E）、抛物线（Barker 方程 D = tan(ν/2)）、双曲线（双曲开普勒 H）。
 * 坐标：轨道平面数学坐标（y 向上），近地点在 +x 轴，沿逆时针运动；屏幕绘制时自行翻转 y。
 */

export const G = 6.674e-11
export const GM_E = 3.986004e14 // m³/s² 地球引力参数
export const R_E = 6.371e6 // m
export const T_SIDEREAL = 86164 // s 恒星日 23 h 56 min 04 s
export const T_DAY = 86400
export const GM_SUN = 1.3271244e20
export const AU = 1.495978707e11
export const V_EARTH_ORBIT = 29780 // m/s 地球公转平均速度 29.78 km/s

export const V1 = Math.sqrt(GM_E / R_E) // 7910.4 m/s
export const V2 = Math.sqrt(2 * GM_E / R_E) // 11187.0 m/s
export const V3 = Math.sqrt(V2 * V2 + ((Math.SQRT2 - 1) * V_EARTH_ORBIT) ** 2) // 16652.3 m/s
export const V_ESC_SUN = Math.SQRT2 * V_EARTH_ORBIT // 42115.2 m/s 日心逃逸（在地球轨道处）
export const V3_INF_NEED = (Math.SQRT2 - 1) * V_EARTH_ORBIT // 12336 m/s 逃出太阳系所需地球系 v∞

export const REL_TOL = 0.005

export const ORBIT_V_LEVELS = [4.0, 7.9, 9.0, 11.2, 13.0] // km/s
export const SYNC_T_LEVELS = [12, 24, 48] // h
export const V3_V_LEVELS = [11.2, 14.0, 16.7, 18.0] // km/s
export const V3_DIRS = [
  { id: 'pro', name: '顺行', short: '顺地球公转' },
  { id: 'retro', name: '逆行', short: '逆地球公转' },
]

export const ORBIT_KIND_NAME = {
  fall: '落回地面',
  circle: '圆轨道',
  ellipse: '椭圆轨道',
  parabola: '抛物线（刚好挣脱）',
  hyperbola: '双曲线（逃逸）',
}

const TAU = Math.PI * 2

/* ================================================================== */
/* ① 发射速度 → 轨道                                                  */
/* ================================================================== */
export function orbitFromSpeed(vKm) {
  const v = vKm * 1000
  const q = (v * v) / (V1 * V1) // v²/v₁²
  const base = { v, vKm, launchR: R_E, vInfKm: 0 }

  // 圆轨道（贴地）
  if (Math.abs(v - V1) / V1 < REL_TOL) {
    const T = TAU * Math.sqrt(R_E ** 3 / GM_E)
    return { ...base, kind: 'circle', kindName: ORBIT_KIND_NAME.circle, e: 0, a: R_E, rp: R_E, ra: R_E, T, vInf: 0, raKm: R_E / 1000, altKm: 0 }
  }
  // 抛物线（刚好挣脱）
  if (Math.abs(v - V2) / V2 < REL_TOL) {
    const Tnull = null
    return { ...base, kind: 'parabola', kindName: ORBIT_KIND_NAME.parabola, e: 1, a: Infinity, rp: R_E, ra: Infinity, T: Tnull, vInf: 0, raKm: Infinity, altKm: Infinity }
  }
  // 落回地面
  if (v < V1) {
    const e = 1 - q
    const a = R_E / (2 - q)
    return { ...base, kind: 'fall', kindName: ORBIT_KIND_NAME.fall, e, a, rp: a * (1 - e), ra: R_E, T: null, vInf: 0, raKm: R_E / 1000, altKm: 0 }
  }
  // 椭圆
  if (v < V2) {
    const e = q - 1
    const ra = (R_E * q) / (2 - q)
    const a = (R_E + ra) / 2
    const T = TAU * Math.sqrt(a ** 3 / GM_E)
    return { ...base, kind: 'ellipse', kindName: ORBIT_KIND_NAME.ellipse, e, a, rp: R_E, ra, T, vInf: 0, raKm: ra / 1000, altKm: (ra - R_E) / 1000 }
  }
  // 双曲线
  const e = q - 1
  const a = GM_E / (v * v - 2 * GM_E / R_E)
  const vInf = Math.sqrt(Math.max(0, v * v - V2 * V2))
  return { ...base, kind: 'hyperbola', kindName: ORBIT_KIND_NAME.hyperbola, e, a, rp: R_E, ra: Infinity, T: null, vInf, vInfKm: vInf / 1000, raKm: Infinity, altKm: Infinity }
}

/* ---------------- 真实开普勒运动 ---------------- */

function solveKeplerE(M, e) {
  let E = M
  for (let i = 0; i < 40; i += 1) {
    const f = E - e * Math.sin(E) - M
    const fp = 1 - e * Math.cos(E)
    const d = f / fp
    E -= d
    if (Math.abs(d) < 1e-12) break
  }
  return E
}

/** 位置（米，数学坐标 y 向上，近地点 +x）；t 为秒（从近地点起算，t < 0 表示还未到近地点） */
export function orbitPosAt(orbit, t) {
  const { kind, a, e } = orbit
  if (kind === 'circle') {
    const w = Math.sqrt(GM_E / R_E ** 3)
    return { x: R_E * Math.cos(w * t), y: R_E * Math.sin(w * t) }
  }
  if (kind === 'ellipse' || kind === 'fall') {
    const n = Math.sqrt(GM_E / a ** 3)
    const M = n * t
    const E = solveKeplerE(M, e)
    const x = a * (Math.cos(E) - e)
    const y = a * Math.sqrt(1 - e * e) * Math.sin(E)
    return { x, y }
  }
  if (kind === 'parabola') {
    const p = 2 * R_E
    const k = 0.5 * Math.sqrt(p ** 3 / GM_E)
    // 解 D + D³/3 = t / k（单调递增，牛顿迭代）
    const target = t / k
    let D = Math.cbrt(3 * target)
    for (let i = 0; i < 40; i += 1) {
      const f = D + (D ** 3) / 3 - target
      const fp = 1 + D * D
      const d = f / fp
      D -= d
      if (Math.abs(d) < 1e-12) break
    }
    const r = R_E * (1 + D * D)
    const nu = 2 * Math.atan(D)
    return { x: r * Math.cos(nu), y: r * Math.sin(nu) }
  }
  // 双曲线
  const n = Math.sqrt(GM_E / a ** 3)
  const M = n * t
  let H = Math.asinh(M / e)
  for (let i = 0; i < 40; i += 1) {
    const f = e * Math.sinh(H) - H - M
    const fp = e * Math.cosh(H) - 1
    const d = f / fp
    H -= d
    if (Math.abs(d) < 1e-12) break
  }
  return { x: a * (e - Math.cosh(H)), y: a * Math.sqrt(e * e - 1) * Math.sinh(H) }
}

/** 轨道到指定地心距 rTarget 所需的时刻（秒）；椭圆返回整周期，圆返回周期 */
export function orbitTimeAtRadius(orbit, rTarget) {
  const { kind, a, e } = orbit
  if (kind === 'circle') return TAU / Math.sqrt(GM_E / R_E ** 3)
  if (kind === 'ellipse') return TAU * Math.sqrt(a ** 3 / GM_E)
  if (kind === 'parabola') {
    const D = Math.sqrt(Math.max(0, rTarget / R_E - 1))
    return 0.5 * Math.sqrt((2 * R_E) ** 3 / GM_E) * (D + D ** 3 / 3)
  }
  if (kind === 'hyperbola') {
    const ch = (rTarget / a + 1) / e
    const H = Math.acosh(Math.max(1, ch))
    return Math.sqrt(a ** 3 / GM_E) * (e * Math.sinh(H) - H)
  }
  return null
}

/** 画轨道曲线用的归一化点列（单位 R_E，数学坐标 y 向上） */
export function orbitCurve(orbit, { rMaxR = 9 } = {}) {
  const pts = []
  const { kind, a, e } = orbit
  if (kind === 'circle' || kind === 'ellipse' || kind === 'fall') {
    const n = kind === 'circle' ? 72 : 96
    const r = kind === 'circle' ? R_E : a
    const ee = kind === 'circle' ? 0 : e
    for (let i = 0; i <= n; i += 1) {
      const E = (TAU * i) / n
      const x = r * (Math.cos(E) - ee)
      const y = r * Math.sqrt(Math.max(0, 1 - ee * ee)) * Math.sin(E)
      pts.push({ x: x / R_E, y: y / R_E })
    }
    return pts
  }
  if (kind === 'parabola') {
    const Dm = Math.sqrt(Math.max(0, rMaxR - 1))
    const n = 60
    for (let i = 0; i <= n; i += 1) {
      const D = -Dm + (2 * Dm * i) / n
      const r = 1 + D * D
      const nu = 2 * Math.atan(D)
      pts.push({ x: r * Math.cos(nu), y: r * Math.sin(nu) })
    }
    return pts
  }
  if (kind === 'hyperbola') {
    const Hm = Math.acosh(Math.max(1, (rMaxR * R_E / a + 1) / e))
    const n = 70
    for (let i = 0; i <= n; i += 1) {
      const H = -Hm + (2 * Hm * i) / n
      pts.push({ x: (a * (e - Math.cosh(H))) / R_E, y: (a * Math.sqrt(e * e - 1) * Math.sinh(H)) / R_E })
    }
    return pts
  }
  return pts
}

/**
 * 「落回地面」的示意轨迹：v < v₁ 的物体从地面切向抛出会立刻钻进地面（r < R），
 * 牛顿大炮图把它画成从高处炮台抛出 → 从高度 h0·R（示意放大，默认 0.16 R）切向抛出，
 * 落回地面（r = R）为止的一段椭圆弧。发射点在 +x 轴（屏幕自行摆放），沿顺时针向地面落下。
 * 返回归一化坐标（1 单位 = R_E，数学坐标 y 向上）与起点 / 终点偏近点角 E0、E1。
 * E 从 π（远地点 = 发射点）开始增大，r = a(1 − e cos E) 减小，到 r = R_E 为止。
 */
export function fallArc(vKm, h0 = 0.16) {
  const v = vKm * 1000
  const r0 = R_E * (1 + h0)
  const q0 = (v * v * r0) / GM_E // v²/(GM/r0)
  const e = 1 - q0
  const a = r0 / (2 - q0)
  const E0 = Math.PI
  const cosE = Math.max(-1, Math.min(1, (1 - R_E / a) / e))
  const E1 = TAU - Math.acos(cosE)
  const pts = []
  const n = 28
  for (let i = 0; i <= n; i += 1) {
    const E = E0 + ((E1 - E0) * i) / n
    pts.push({ x: (a * (e - Math.cos(E))) / R_E, y: (a * Math.sqrt(Math.max(0, 1 - e * e)) * Math.sin(E)) / R_E })
  }
  return { pts, E0, E1, e, a, h0, r0: r0 / R_E, sweepDeg: ((E1 - E0) * 180) / Math.PI }
}

/** 落回示意弧上 u∈[0,1] 处的归一化位置 */
export function fallArcPos(arc, u) {
  const E = arc.E0 + (arc.E1 - arc.E0) * u
  return {
    x: (arc.a * (arc.e - Math.cos(E))) / R_E,
    y: (arc.a * Math.sqrt(Math.max(0, 1 - arc.e * arc.e)) * Math.sin(E)) / R_E,
  }
}

/* ================================================================== */
/* ② 同步卫星                                                         */
/* ================================================================== */
export function syncOrbit(THours) {
  const isSync = Math.abs(THours - 24) < 1e-9
  const T = isSync ? T_SIDEREAL : THours * 3600
  const r = Math.cbrt((GM_E * T * T) / (4 * Math.PI * Math.PI))
  const h = r - R_E
  const v = Math.sqrt(GM_E / r)
  return {
    THours, T, isSync, r, h, v, rOverR: r / R_E,
    hKm: h / 1000, rKm: r / 1000, vKm: v / 1000,
    name: isSync ? '同步卫星（T = 恒星日 23 h 56 min）' : `周期 ${THours} h 的卫星`,
  }
}

/* ================================================================== */
/* ③ 第三宇宙速度                                                     */
/* ================================================================== */
export function v3State(vKm, dir = 'pro') {
  const v = vKm * 1000
  const boundary = Math.abs(v - V2) / V2 < REL_TOL
  const vInf = v <= V2 || boundary ? 0 : Math.sqrt(v * v - V2 * V2)
  const vH = dir === 'pro' ? V_EARTH_ORBIT + vInf : Math.max(0, V_EARTH_ORBIT - vInf)
  const escape = vH >= V_ESC_SUN - 1e-6
  return {
    v, vKm, dir, vInf, vInfKm: vInf / 1000, vH, vHKm: vH / 1000,
    escape, ratio: vH / V_ESC_SUN,
    beyondEarth: v > V2 && !boundary,
    isV3Level: dir === 'pro' && escape,
  }
}

/* ================================================================== */
/* Tab2 记录与闸门                                                    */
/* ================================================================== */
export const MAX_RECORDS = 12

export function cosmicRecordKey(r) {
  if (r.scheme === 'orbit') return `orbit|${r.v}`
  if (r.scheme === 'sync') return `sync|${r.T}`
  return `v3|${r.v}|${r.dir}`
}

export function addCosmicRecord(records, rec) {
  if (records.length >= MAX_RECORDS) return { ok: false, reason: `记录表已满（最多 ${MAX_RECORDS} 组）`, records }
  const key = cosmicRecordKey(rec)
  if (records.some((x) => x.key === key)) return { ok: false, reason: '这组参数已经记录过了（同参数只记 1 次）', records }
  return { ok: true, records: [...records, { ...rec, key }] }
}

export function cosmicStats(records) {
  const orbit = records.filter((r) => r.scheme === 'orbit')
  const sync = records.filter((r) => r.scheme === 'sync')
  const v3 = records.filter((r) => r.scheme === 'v3')
  const orbitKinds = new Set(orbit.map((r) => r.kind))
  const orbitV = new Set(orbit.map((r) => r.v))
  const syncT = new Set(sync.map((r) => r.T))
  const v3Keys = new Set(v3.map((r) => `${r.v}|${r.dir}`))
  const hasCircle = orbitKinds.has('circle')
  const hasEllipse = orbitKinds.has('ellipse')
  const hasEscape = orbitKinds.has('parabola') || orbitKinds.has('hyperbola')
  const hasSync24 = syncT.has(24)
  const hasV3Pro = v3.some((r) => r.isV3Level)
  const hasV3Bound = v3.some((r) => !r.escape)
  const orbitDone = orbitV.size >= 3 && hasCircle && hasEllipse && hasEscape
  const syncDone = syncT.size >= 3 && hasSync24
  const v3Done = v3Keys.size >= 2 && hasV3Pro && hasV3Bound
  return {
    orbitN: orbitV.size, syncN: syncT.size, v3N: v3Keys.size,
    orbitKinds, hasCircle, hasEllipse, hasEscape, hasSync24, hasV3Pro, hasV3Bound,
    orbitDone, syncDone, v3Done, done: orbitDone && syncDone && v3Done,
    total: records.length,
  }
}

export function concludeCosmic(records) {
  const st = cosmicStats(records)
  const gaps = []
  if (!st.orbitDone) {
    const miss = []
    if (st.orbitN < 3) miss.push(`再补 ${3 - st.orbitN} 档发射速度`)
    if (!st.hasCircle) miss.push('圆轨道（7.9 km/s）')
    if (!st.hasEllipse) miss.push('椭圆轨道（9.0 km/s）')
    if (!st.hasEscape) miss.push('逃逸（11.2 / 13.0 km/s）')
    gaps.push(`① 环绕发射 还差：${miss.join('、')}`)
  }
  if (!st.syncDone) {
    const miss = []
    if (st.syncN < 3) miss.push(`再补 ${3 - st.syncN} 个周期档位`)
    if (!st.hasSync24) miss.push('24 h 同步卫星')
    gaps.push(`② 同步卫星 还差：${miss.join('、')}`)
  }
  if (!st.v3Done) {
    const miss = []
    if (st.v3N < 2) miss.push(`再补 ${2 - st.v3N} 组（v、方向）`)
    if (!st.hasV3Pro) miss.push('顺行 16.7 km/s 逃出太阳系')
    if (!st.hasV3Bound) miss.push('一组「未逃出」对照')
    gaps.push(`③ 第三宇宙速度 还差：${miss.join('、')}`)
  }
  if (gaps.length) return { done: false, msg: `还不能下结论：${gaps.join('；')}`, stats: st }
  return {
    done: true,
    msg: `✓ 达标：① 环绕发射 圆 / 椭圆 / 逃逸已测全 ② 同步卫星 12 / 24 / 48 h 已测 ③ 第三宇宙速度 顺行 16.7 逃出 + 未逃出对照 —— v₁ = ${(V1 / 1000).toFixed(1)}、v₂ = ${(V2 / 1000).toFixed(1)}、v₃ = ${(V3 / 1000).toFixed(1)} km/s，同步卫星 r = ${(syncOrbit(24).r / 1e7).toFixed(2)}×10⁷ m（h = ${(syncOrbit(24).hKm / 1e4).toFixed(1)}×10⁴ km），共 ${records.length} 组记录`,
    stats: st,
  }
}