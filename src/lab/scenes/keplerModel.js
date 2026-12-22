/* keplerModel.js — 开普勒三大定律 · 口径唯一来源（Tab1 / Tab2 / 单测共用）
 *
 * 单位约定：长度 AU（天文单位 = 1.495978707e11 m），时间「年」（365.25 天）。
 * 取 GM☉ = 4π² AU³/年²（由 AU 与年的定义，GM☉/(4π²) = k☉ = 1.000 AU³/年²），
 * 于是 a = 1 AU 的圆轨道 T = 1 年，v = 2π AU/年；1 AU/年 = 4.74047 km/s。
 *
 * 物理口径（人教 2019 必修二 7.1《行星的运动》）：
 *  ① 轨道定律：行星轨道是椭圆，太阳在一个焦点上 → r₁ + r₂ = 2a；r近 = a(1−e)，r远 = a(1+e)
 *  ② 面积定律：同一行星与太阳连线在相等时间内扫过相等面积 → dA/dt = πab/T = ½·r·v·sinθ 恒定；
 *     近日点与远日点（v ⊥ r）：v_p·r_p = v_a·r_a；v_p = (2πa/T)√((1+e)/(1−e))
 *  ③ 周期定律：a³/T² = k，k 只与中心天体有关（绕太阳 k☉ = 1.000，绕地球 k地 = 3.03×10⁻⁶）
 *
 * 演示轨道取 a = 1.00 AU、e = 0.60（教学放大：真实行星最大仅水星 0.206，金星 0.007 最接近圆）。
 * 六大行星 a、e、T 取 NASA Planetary Fact Sheet 实测值（T 由天 ÷ 365.25 得年）。
 */

export const AU_KM = 1.495978707e8
export const YR_DAYS = 365.25
export const DAY_S = 86400
export const TWO_PI = Math.PI * 2
export const AUYR_KMS = AU_KM / (YR_DAYS * DAY_S) // 1 AU/年 = 4.74047 km/s

export const DEMO_A = 1.0
export const DEMO_E = 0.6
export const DEMO_N = 8
export const REAL_MAX_E = 0.2056 // 水星（真实行星最大偏心率）
export const REAL_MIN_E = 0.0068 // 金星（最接近圆）
export const K_SUN = 1.0 // AU³/年²（GM☉/4π² ≈ 1.000）

/* 画面时长（秒，播放器倍速 = 1×） */
export const RUN_FIRST = 5.0 // Tab2 ① 1 圈
export const RUN_SECOND = 6.0 // Tab2 ② 1 圈（8 扇区 × 0.75 s）
export const RUN_THIRD = 3.2 // Tab2 ③ 每颗行星单独演示 1 圈
export const RUN_MOON = 4.0 // Tab1 ④ 月球 1 圈

/* Tab2 选项与结论闸门 */
export const E1_LEVELS = [0, 0.3, 0.6, 0.85]
export const E2_LEVELS = [0.3, 0.6, 0.85]
export const GATE_FIRST_E = 2
export const GATE_SECOND_E = 2
export const GATE_THIRD_PLANETS = 3

/* 六大行星（NASA Planetary Fact Sheet）：a/AU、e、T/天 */
export const PLANETS = [
  { id: 'mercury', name: '水星', short: '水', a: 0.3871, e: 0.2056, tDays: 87.969, color: '#9AA7B2', lite: '#C5D0DA' },
  { id: 'venus', name: '金星', short: '金', a: 0.7233, e: 0.0068, tDays: 224.701, color: '#E0B45E', lite: '#F2D9A4' },
  { id: 'earth', name: '地球', short: '地', a: 1.0, e: 0.0167, tDays: 365.256, color: '#3F8FD4', lite: '#7FB8E8' },
  { id: 'mars', name: '火星', short: '火', a: 1.5237, e: 0.0935, tDays: 686.98, color: '#C75B3F', lite: '#E59079' },
  { id: 'jupiter', name: '木星', short: '木', a: 5.2029, e: 0.0489, tDays: 4332.589, color: '#BC9868', lite: '#DCC29C' },
  { id: 'saturn', name: '土星', short: '土', a: 9.5367, e: 0.0565, tDays: 10759.22, color: '#C9B274', lite: '#E6D6A6' },
].map((p) => ({ ...p, T: p.tDays / YR_DAYS }))

export const PLANET_BY_ID = Object.fromEntries(PLANETS.map((p) => [p.id, p]))
export const INNER_IDS = ['mercury', 'venus', 'earth', 'mars']
export const OUTER_IDS = ['jupiter', 'saturn']

/* 地月系（月球 = 地球的卫星）：a = 3.844×10⁵ km，T = 27.32166 天 */
export const MOON = (() => {
  const aKm = 384400
  const tDays = 27.32166
  const a = aKm / AU_KM
  const T = tDays / YR_DAYS
  const a3 = a ** 3
  const t2 = T ** 2
  const k = a3 / t2
  return { name: '月球', aKm, tDays, a, T, a3, t2, k, ratio: K_SUN / k }
})()

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))

/* ---------------- 椭圆几何 ---------------- */
export function ellipseGeom(a, e) {
  const ec = clamp(Number(e) || 0, 0, 0.95)
  const b = a * Math.sqrt(1 - ec * ec)
  return { a, e: ec, b, c: a * ec, rPeri: a * (1 - ec), rAph: a * (1 + ec) }
}

/* 开普勒方程 M = E − e·sinE（E 与 M 同量纲，单调；牛顿迭代） */
export function solveKeplerE(M, e) {
  if (e <= 1e-12) return M
  let E = M + e * Math.sin(M)
  for (let i = 0; i < 24; i += 1) {
    const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E))
    E -= d
    if (Math.abs(d) < 1e-13) break
  }
  return E
}

/* 太阳在原点，+x 指向近日点，+y 取数学向上；返回 AU */
export function orbitPos(a, e, M) {
  const E = solveKeplerE(M, e)
  const b = a * Math.sqrt(1 - e * e)
  const x = a * (Math.cos(E) - e)
  const y = b * Math.sin(E)
  const r = a * (1 - e * Math.cos(E))
  return { E, x, y, r, nu: Math.atan2(y, x) }
}

/* 能量方程 v = √(GM(2/r − 1/a))，GM = 4π²（AU³/年²）→ AU/年 */
export function orbitSpeed(a, e, M) {
  const { r } = orbitPos(a, e, M)
  return TWO_PI * Math.sqrt(Math.max(0, 2 / r - 1 / a))
}

export function periSpeed(a, e) {
  return TWO_PI * Math.sqrt((1 + e) / (a * (1 - e))) // AU/年
}
export function aphSpeed(a, e) {
  return TWO_PI * Math.sqrt((1 - e) / (a * (1 + e))) // AU/年
}
export function kmS(auYr) {
  return auYr * AUYR_KMS
}

/* 面积速度 dA/dt = πab/T（AU²/年）；a=1 时 = π√(1−e²) */
export function areaRate(a, e) {
  return (Math.PI * a * Math.sqrt(1 - e * e)) / Math.sqrt(a)
}
export function sectorArea(a, e, dM) {
  return 0.5 * a * a * Math.sqrt(1 - e * e) * dM
}

/* 多边形面积（鞋带公式），pts = [{x,y}]，AU² */
export function polyArea(pts) {
  let s = 0
  for (let i = 0; i < pts.length; i += 1) {
    const p = pts[i]
    const q = pts[(i + 1) % pts.length]
    s += p.x * q.y - q.x * p.y
  }
  return Math.abs(s) / 2
}

/* 实测：把 [0,2π) 等时分成 n 份，每份扇形用 steps 段折线 + 太阳顶点围成多边形求面积 */
export function measureSectors(a, e, n = DEMO_N, steps = 48) {
  const out = []
  for (let k = 0; k < n; k += 1) {
    const M0 = (k * TWO_PI) / n
    const M1 = ((k + 1) * TWO_PI) / n
    const pts = [{ x: 0, y: 0 }]
    for (let i = 0; i <= steps; i += 1) {
      const p = orbitPos(a, e, M0 + ((M1 - M0) * i) / steps)
      pts.push({ x: p.x, y: p.y })
    }
    out.push(polyArea(pts))
  }
  return out
}

/* ---------------- 方案 ① 轨道定律 ---------------- */
export function simFirst(e = DEMO_E) {
  const g = ellipseGeom(DEMO_A, e)
  return { scheme: 'first', a: g.a, e: g.e, b: g.b, c: g.c, rPeri: g.rPeri, rAph: g.rAph, T: Math.pow(g.a, 1.5), dur: RUN_FIRST }
}

export function stateFirst(sim, t) {
  const u = clamp(t / sim.dur, 0, 1)
  const M = TWO_PI * u
  const p = orbitPos(sim.a, sim.e, M)
  const r2 = Math.hypot(p.x + 2 * sim.c, p.y) // orbitPos 焦点在原点 → 椭圆中心 (−c, 0)、第二焦点 F₂ 在 (−2c, 0)
  return { u, M, x: p.x, y: p.y, r1: p.r, r2, sum: p.r + r2, v: kmS(orbitSpeed(sim.a, sim.e, M)), done: u >= 1 }
}

/* ---------------- 方案 ② 面积定律 ---------------- */
export function simSecond(e = DEMO_E, n = DEMO_N) {
  const g = ellipseGeom(DEMO_A, e)
  const areas = measureSectors(g.a, g.e, n)
  return {
    scheme: 'second', a: g.a, e: g.e, b: g.b, c: g.c, rPeri: g.rPeri, rAph: g.rAph, n, T: Math.pow(g.a, 1.5),
    dur: RUN_SECOND, areas, dAExact: areaRate(g.a, g.e) * (Math.pow(g.a, 1.5) / n),
    dAdt: areaRate(g.a, g.e), vPeri: periSpeed(g.a, g.e), vAph: aphSpeed(g.a, g.e),
  }
}

export function stateSecond(sim, t) {
  const u = clamp(t / sim.dur, 0, 1)
  const M = TWO_PI * u
  const p = orbitPos(sim.a, sim.e, M)
  const done = u >= 1 ? sim.n : Math.min(sim.n, Math.floor((u + 1e-9) * sim.n))
  const arr = sim.areas.slice(0, done)
  const mean = arr.length ? arr.reduce((s, v) => s + v, 0) / arr.length : 0
  const spread = arr.length > 1 ? (Math.max(...arr) - Math.min(...arr)) / mean : 0
  const dt = sim.T / sim.n
  return {
    u, M, x: p.x, y: p.y, done, mean, spread, areasDone: arr,
    area: arr.length ? arr[arr.length - 1] : 0,
    dAdt: arr.length ? arr[arr.length - 1] / dt : 0,
    v: kmS(orbitSpeed(sim.a, sim.e, M)), doneAll: u >= 1,
  }
}

/* ---------------- 方案 ③ 周期定律 ---------------- */
export function planetK(pl) {
  const a3 = pl.a ** 3
  const t2 = pl.T ** 2
  const k = a3 / t2 // 开普勒第三定律写法：a³/T² = k（绕太阳 ≈ 1.000 AU³/年²）
  return { a3, t2, k, devPct: (k - 1) * 100 }
}

export function simThird(pid = 'mercury') {
  const pl = PLANET_BY_ID[pid] || PLANETS[0]
  const g = ellipseGeom(pl.a, pl.e)
  const { a3, t2, k } = planetK(pl)
  return { scheme: 'third', planet: pl, pid: pl.id, a: pl.a, e: g.e, b: g.b, c: g.c, rPeri: g.rPeri, rAph: g.rAph, T: pl.T, a3, t2, k, dur: RUN_THIRD }
}

export function stateThird(sim, t) {
  const u = clamp(t / sim.dur, 0, 1)
  const M = TWO_PI * u
  const p = orbitPos(sim.a, sim.e, M)
  return { u, M, x: p.x, y: p.y, tYears: sim.T * u, done: u >= 1, kNow: u >= 1 ? sim.k : null, v: kmS(orbitSpeed(sim.a, sim.e, M)) }
}

/* ---------------- 记录与结论闸门 ---------------- */
export function firstKey(e) {
  return `first|e=${Number(e).toFixed(2)}`
}
export function secondKey(e) {
  return `second|e=${Number(e).toFixed(2)}`
}
export function thirdKey(pid) {
  return `third|${pid}`
}

export function makeFirstRecord(sim) {
  const sum = sim.rPeri + sim.rAph
  return {
    scheme: 'first', key: firstKey(sim.e), e: sim.e, a: sim.a, b: sim.b, c: sim.c,
    rPeri: sim.rPeri, rAph: sim.rAph, sum, ok: Math.abs(sum - 2 * sim.a) < 1e-9,
  }
}

export function makeSecondRecord(sim) {
  const areas = sim.areas
  const mean = areas.reduce((s, v) => s + v, 0) / areas.length
  const spread = (Math.max(...areas) - Math.min(...areas)) / mean
  return {
    scheme: 'second', key: secondKey(sim.e), e: sim.e, n: sim.n, areas, mean, spread,
    dAdt: mean / (sim.T / sim.n), vPeri: sim.vPeri, vAph: sim.vAph, vr: (mean / (sim.T / sim.n)) * 2, ok: spread <= 0.005,
  }
}

export function makeThirdRecord(pid) {
  const pl = PLANET_BY_ID[pid] || PLANETS[0]
  const { a3, t2, k } = planetK(pl)
  return { scheme: 'third', key: thirdKey(pl.id), pid: pl.id, name: pl.name, a: pl.a, T: pl.T, e: pl.e, a3, t2, k, ok: Math.abs(k - 1) <= 0.005 }
}

export function addKeplerRecord(records, rec) {
  const rs = records || []
  if (!rec || !rec.key) return { ok: false, records: rs, reason: '无效记录' }
  if (rs.some((r) => r.key === rec.key)) return { ok: false, records: rs, reason: '这组已经记录过了，换一个参数再试' }
  if (rec.ok === false) return { ok: false, records: rs, reason: '数据偏差过大，检查测量' }
  if (rs.length >= 9) return { ok: false, records: rs, reason: '记录表已满（最多 9 组）' }
  return { ok: true, records: [...rs, rec], rec, reason: '' }
}

export function keplerStats(records) {
  const rs = records || []
  const f = rs.filter((r) => r.scheme === 'first')
  const s = rs.filter((r) => r.scheme === 'second')
  const t = rs.filter((r) => r.scheme === 'third')
  const firstE = [...new Set(f.map((r) => r.e))]
  const secondE = [...new Set(s.map((r) => r.e))]
  const thirdIds = [...new Set(t.map((r) => r.pid))]
  const firstOk = firstE.length >= GATE_FIRST_E && f.every((r) => r.ok)
  const secondOk = secondE.length >= GATE_SECOND_E && s.every((r) => r.ok)
  const thirdOk = thirdIds.length >= GATE_THIRD_PLANETS && t.every((r) => r.ok)
  return {
    total: rs.length, firstE, secondE, thirdIds, firstRecs: f, secondRecs: s, thirdRecs: t,
    firstOk, secondOk, thirdOk, done: firstOk && secondOk && thirdOk,
    firstNeed: Math.max(0, GATE_FIRST_E - firstE.length),
    secondNeed: Math.max(0, GATE_SECOND_E - secondE.length),
    thirdNeed: Math.max(0, GATE_THIRD_PLANETS - thirdIds.length),
  }
}

export function concludeKepler(records) {
  const st = keplerStats(records)
  if (!st.done) {
    const miss = []
    if (st.firstNeed > 0) miss.push(`① 轨道定律 还差 ${st.firstNeed} 个不同 e（已有 ${st.firstE.length} 个，换 e 再记录）`)
    else if (!st.firstOk) miss.push('① 轨道定律 有记录不满足 r₁+r₂ = 2a')
    if (st.secondNeed > 0) miss.push(`② 面积定律 还差 ${st.secondNeed} 个不同 e（已有 ${st.secondE.length} 个）`)
    else if (!st.secondOk) miss.push('② 面积定律 扇区面积极差超过 0.5%')
    if (st.thirdNeed > 0) miss.push(`③ 周期定律 还差 ${st.thirdNeed} 颗不同行星（已有 ${st.thirdIds.length} 颗）`)
    else if (!st.thirdOk) miss.push('③ 周期定律 a³/T² 偏离 1 超过 0.5%')
    return { ...st, msg: `还不能下结论：${miss.join('；')}` }
  }
  const maxSpread = Math.max(...st.secondRecs.map((r) => r.spread))
  const ks = st.thirdRecs.map((r) => r.k)
  const kMin = Math.min(...ks)
  const kMax = Math.max(...ks)
  const kTxt = kMin.toFixed(3) === kMax.toFixed(3) ? kMin.toFixed(3) : `${kMin.toFixed(3)}–${kMax.toFixed(3)}`
  const names = st.thirdRecs.map((r) => r.name).join('、')
  const spreadTxt = maxSpread < 0.0001 ? '< 0.01%' : `${(maxSpread * 100).toFixed(2)}%`
  const msg = `✓ 达标：① 轨道定律 ${st.firstE.length} 组（e = ${st.firstE.map((v) => v.toFixed(2)).join(' / ')}，r₁+r₂ 恒 = 2.000 AU）；② 面积定律 ${st.secondE.length} 组（8 个扇区面积相等，极差 ${spreadTxt}）；③ 周期定律 ${st.thirdRecs.length} 颗（${names}，a³/T² = ${kTxt}）→ 开普勒三大定律（共 ${st.total} 组记录）`
  return { ...st, msg }
}