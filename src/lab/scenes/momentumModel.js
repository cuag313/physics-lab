/**
 * momentumModel.js — 探究动量守恒定律（气垫导轨 + 两只光电门 + 数字计时器）物理模型
 *
 * 口径（人教选择性必修一 §1.4 实验 / 气垫导轨一维碰撞）：
 *   - 气垫导轨已调平，气源打开后滑块近似无摩擦滑动；残余阻力与挡光片空气阻力合并为
 *     每只滑块恒定的 F_RES = 0.0008 N（方向与运动方向相反），碰撞瞬间外力冲量可忽略。
 *   - 滑块 A（m₁）在左、滑块 B（m₂）静止在中间；轻推 A 向右，A 过光电门 1 时速度 v₁ = 0.500 m/s。
 *   - 挡光片宽度 d = 1.00 cm；计时器记挡光时间 Δt（0.1 ms 取整），v = d / Δt。
 *   - 弹性碰撞（缓冲弹簧片）：v₁′ = (m₁−m₂)/(m₁+m₂)·v_c，v₂′ = 2m₁/(m₁+m₂)·v_c；
 *     完全非弹性碰撞（尼龙搭扣粘合）：v₁′ = v₂′ = m₁/(m₁+m₂)·v_c。
 *   - 碰后：B 过光电门 2；A 视质量关系 反弹向左过门 1（速度取负）/ 停住（v₁′ = 0）/ 继续向右过门 2。
 *     非弹性时两滑块粘成整体，B 的挡光片过一次门 2，总质量 m₁ + m₂。
 *   - 碰后过门后由手轻挡减速停下（A_CATCH = 0.70 m/s²），避免撞到导轨端再挡光，也保证先过门的滑块停得足够远、不被后过门的滑块追上。
 *   - 验证：|误差| = |p′ − p| / p ≤ 5% 记合格；至少 3 组不同「质量组合 + 碰撞类型」合格才可下结论。
 * 所有数字只在本文件产生，界面（Tab1 / Tab2）只调用这里的函数。
 */
export const FLAG_W = 0.0100 // m 挡光片宽度 d = 1.00 cm
export const F_RES = 0.0008 // N 每只滑块受到的恒定阻力
export const V_GATE1 = 0.500 // m/s 滑块 A 过光电门 1 时的速度
export const TRACK_LEN = 1.20 // m 气垫导轨有效长 120 cm
export const GLIDER_LEN = 0.12 // m 滑块长 12 cm
export const X1_START = 0.10 // m 滑块 A 中心初始位置
export const X2_START = 0.52 // m 滑块 B 中心初始位置（静止）
export const X_GATE1 = 0.22 // m 光电门 1（在 A 碰撞前经过的路上）
export const X_GATE2 = 0.70 // m 光电门 2（碰撞点右侧，碰后读数）
export const X_CONTACT = X2_START - GLIDER_LEN // 0.40 m 碰撞瞬间 A 的中心位置
export const A_CATCH = 0.70 // m/s² 过门后用手轻挡减速的加速度（让前面先过门的滑块停在后面滑块够不到的地方）
export const TOL_PCT = 5 // 误差允许上限（%）
export const MIN_TRIALS = 3 // 至少 3 组不同组合

export const PAIRS = [
  { id: '300-100', m1G: 300, m2G: 100 },
  { id: '300-200', m1G: 300, m2G: 200 },
  { id: '300-300', m1G: 300, m2G: 300 },
  { id: '200-300', m1G: 200, m2G: 300 },
]
export const TYPES = [
  { id: 'elastic', name: '弹性碰撞', sub: '缓冲弹簧片' },
  { id: 'inelastic', name: '完全非弹性', sub: '尼龙搭扣粘合' },
]
export const DEFAULT_PAIR = '300-200'
export const DEFAULT_TYPE = 'elastic'

/** 由速度 v（m/s）得计时器读数 Δt（ms，0.1 ms 取整） */
export function roundDtMs(v) {
  if (!(v > 1e-9)) return null
  return Math.round((FLAG_W / Math.abs(v)) * 1e4) / 10
}

/** 由计时器读数 Δt（ms）反算速度 v = d / Δt（m/s，带符号传入 dir） */
export function velFromDt(dtMs, dir = 1) {
  if (!(dtMs > 1e-9)) return 0
  return (dir * FLAG_W) / (dtMs / 1000)
}

export function pairById(id) {
  return PAIRS.find((p) => p.id === id) || null
}

function buildElasticSide({ tCol, xAtCol, v0, a, targetX }) {
  // 碰后单只滑块：从 xAtCol 以 v0 出发（阻力减速 a），向 targetX 运动；过目标后由手接住
  const segs = []
  const dir = Math.sign(v0)
  const dist = Math.abs(targetX - xAtCol)
  const reach = v0 * v0 - 2 * a * dist
  if (Math.abs(v0) < 1e-9 || reach <= 1e-12) {
    // 碰后静止，或到不了目标门：减速到停
    if (Math.abs(v0) < 1e-9) {
      segs.push({ t0: tCol, t1: Infinity, x0: xAtCol, v0: 0, a: 0 })
      return { segs, hitT: null, vGate: 0, dtMs: null, vPost: 0, reached: false }
    }
    const tStop = Math.abs(v0) / a
    const xStop = xAtCol + v0 * tStop + 0.5 * (-dir * a) * tStop * tStop
    segs.push({ t0: tCol, t1: tCol + tStop, x0: xAtCol, v0, a: -dir * a })
    segs.push({ t0: tCol + tStop, t1: Infinity, x0: xStop, v0: 0, a: 0 })
    return { segs, hitT: null, vGate: 0, dtMs: null, vPost: 0, reached: false }
  }
  const vGate = Math.sqrt(reach)
  const tHit = tCol + (Math.abs(v0) - vGate) / a
  const dtMs = roundDtMs(vGate)
  const vPost = velFromDt(dtMs, dir)
  segs.push({ t0: tCol, t1: tHit, x0: xAtCol, v0, a: -dir * a })
  // 接住：沿原方向匀减速到停
  const tC = vGate / A_CATCH
  const xC = targetX + dir * (vGate * tC - 0.5 * A_CATCH * tC * tC)
  segs.push({ t0: tHit, t1: tHit + tC, x0: targetX, v0: dir * vGate, a: -dir * A_CATCH })
  segs.push({ t0: tHit + tC, t1: Infinity, x0: xC, v0: 0, a: 0 })
  return { segs, hitT: tHit, vGate, dtMs, vPost, reached: true }
}

/**
 * 一次完整碰撞实验：轻推 A → A 过门 1 → 碰撞 → 碰后各过门读数
 * @returns 模型结果对象；参数非法返回 null
 */
export function simulateRun({ m1G = 300, m2G = 200, type = DEFAULT_TYPE, fricN = F_RES } = {}) {
  if (!(m1G > 0) || !(m2G > 0)) return null
  if (type !== 'elastic' && type !== 'inelastic') return null
  if (!(fricN >= 0)) return null
  const m1 = m1G / 1000
  const m2 = m2G / 1000
  // 极限检验 fricN = 0 时用一个极小值代替，避免除零（误差 < 1e-8%）
  const fric = fricN > 0 ? fricN : 1e-12
  const a1 = fric / m1
  const a2 = fric / m2

  /* ---------- 碰前：A 从 X1_START 出发，过门 1 时速度恰为 V_GATE1 ---------- */
  const dt1Ms = roundDtMs(V_GATE1) // 20.0 ms
  const v1Pre = velFromDt(dt1Ms, 1) // 0.500 m/s
  const v0 = Math.sqrt(V_GATE1 * V_GATE1 + 2 * a1 * (X_GATE1 - X1_START))
  const tGate1 = (v0 - V_GATE1) / a1
  const dist1 = X_CONTACT - X_GATE1
  const vc = Math.sqrt(Math.max(0, V_GATE1 * V_GATE1 - 2 * a1 * dist1))
  const tCol = tGate1 + (V_GATE1 - vc) / a1

  /* ---------- 碰撞瞬间（外力冲量可忽略 → 动量守恒） ---------- */
  const elastic = type === 'elastic'
  const v1p = elastic ? ((m1 - m2) / (m1 + m2)) * vc : (m1 / (m1 + m2)) * vc
  const v2p = elastic ? ((2 * m1) / (m1 + m2)) * vc : (m1 / (m1 + m2)) * vc

  const events = [
    { t: tGate1, kind: 'gate', gate: 1, glider: 1, phase: 'pre', dtMs: dt1Ms, v: v1Pre },
    { t: tCol, kind: 'collision' },
  ]

  let segs1 = []
  let segs2 = []
  let dtPost1Ms = null
  let dtPost2Ms = null
  let v1Post = 0
  let v2Post = 0
  let gatePost1 = 0 // A 碰后过哪只门：1 = 反弹过门1，2 = 继续向右过门2，0 = 停住不过门
  let gatePost2 = 2

  if (elastic) {
    segs2 = [
      { t0: 0, t1: tCol, x0: X2_START, v0: 0, a: 0 },
    ]
    const r2 = buildElasticSide({ tCol, xAtCol: X2_START, v0: v2p, a: a2, targetX: X_GATE2 })
    segs2.push(...r2.segs)
    dtPost2Ms = r2.dtMs
    v2Post = r2.vPost
    if (r2.reached) events.push({ t: r2.hitT, kind: 'gate', gate: 2, glider: 2, phase: 'post', dtMs: r2.dtMs, v: r2.vPost })

    // 滑块 A 碰后
    const r1 = buildElasticSide({
      tCol, xAtCol: X_CONTACT, v0: v1p, a: a1,
      targetX: v1p < 0 ? X_GATE1 : X_GATE2,
    })
    segs1 = [{ t0: 0, t1: tCol, x0: X1_START, v0, a: -a1 }, ...r1.segs]
    if (v1p < -1e-9 && r1.reached) {
      gatePost1 = 1
      dtPost1Ms = r1.dtMs
      v1Post = r1.vPost // 负值（反弹向左）
      events.push({ t: r1.hitT, kind: 'gate', gate: 1, glider: 1, phase: 'post', dtMs: r1.dtMs, v: r1.vPost })
    } else if (v1p > 1e-9 && r1.reached) {
      gatePost1 = 2
      dtPost1Ms = r1.dtMs
      v1Post = r1.vPost
      events.push({ t: r1.hitT, kind: 'gate', gate: 2, glider: 1, phase: 'post', dtMs: r1.dtMs, v: r1.vPost })
    } else {
      gatePost1 = 0
      dtPost1Ms = null
      v1Post = 0
    }
  } else {
    // 完全非弹性：碰后粘成整体，以 v1p = v2p 向右运动；两只滑块都受阻力 → a12 = 2 f / (m1+m2)
    const V = v1p
    const a12 = (2 * fric) / (m1 + m2)
    const dx2 = X_GATE2 - X2_START
    const vg = Math.sqrt(Math.max(0, V * V - 2 * a12 * dx2))
    const tHit = tCol + (V - vg) / a12
    const dtMs = roundDtMs(vg)
    const vPost = velFromDt(dtMs, 1)
    segs2 = [
      { t0: 0, t1: tCol, x0: X2_START, v0: 0, a: 0 },
      { t0: tCol, t1: tHit, x0: X2_START, v0: V, a: -a12 },
    ]
    const tC = vg / A_CATCH
    const xC = X_GATE2 + (vg * tC - 0.5 * A_CATCH * tC * tC)
    segs2.push({ t0: tHit, t1: tHit + tC, x0: X_GATE2, v0: vg, a: -A_CATCH })
    segs2.push({ t0: tHit + tC, t1: Infinity, x0: xC, v0: 0, a: 0 })
    segs1 = [{ t0: 0, t1: tCol, x0: X1_START, v0, a: -a1 }]
    dtPost2Ms = dtMs
    dtPost1Ms = null
    v2Post = vPost
    v1Post = vPost
    gatePost1 = 2
    events.push({ t: tHit, kind: 'gate', gate: 2, glider: 0, phase: 'post', dtMs, v: vPost })
  }

  events.sort((a, b) => a.t - b.t)
  const lastGateT = events.reduce((mx, e) => (e.kind === 'gate' ? Math.max(mx, e.t) : mx), 0)
  const tEnd = lastGateT + 0.60

  /* ---------- 动量与动能 ---------- */
  const pBefore = m1 * v1Pre
  const p1After = m1 * v1Post
  const p2After = m2 * v2Post
  const pAfter = p1After + p2After
  const errPct = ((pAfter - pBefore) / pBefore) * 100
  const pass = Math.abs(errPct) <= TOL_PCT
  const ekBefore = 0.5 * m1 * v1Pre * v1Pre
  const ekAfter = 0.5 * m1 * v1Post * v1Post + 0.5 * m2 * v2Post * v2Post
  const ekLossPct = ((ekBefore - ekAfter) / ekBefore) * 100

  return {
    m1G, m2G, m1, m2, type, elastic, stuck: !elastic,
    d: FLAG_W, fricN,
    v0, vc, v1p, v2p,
    dt1Ms, v1Pre,
    dtPost1Ms, dtPost2Ms, v1Post, v2Post, gatePost1, gatePost2,
    pBefore, p1After, p2After, pAfter, errPct, pass,
    ekBefore, ekAfter, ekLossPct,
    tGate1, tCol, tEnd,
    events, segs1, segs2,
  }
}

function segState(segs, t) {
  if (!segs.length) return { x: 0, v: 0 }
  for (let i = 0; i < segs.length; i += 1) {
    const s = segs[i]
    if (t >= s.t0 - 1e-9 && t <= s.t1 + 1e-9) {
      const dt = Math.max(0, Math.min(t - s.t0, s.t1 - s.t0))
      let v = s.v0 + s.a * dt
      if (s.a !== 0 && ((s.v0 > 0 && v < 0) || (s.v0 < 0 && v > 0))) v = 0
      return { x: s.x0 + s.v0 * dt + 0.5 * s.a * dt * dt, v }
    }
  }
  const last = segs[segs.length - 1]
  const dt = Math.max(0, last.t1 === Infinity ? t - last.t0 : last.t1 - last.t0)
  return { x: last.x0 + last.v0 * dt + 0.5 * last.a * dt * dt, v: 0 }
}

/** t 时刻（s）两滑块的状态：{ x1, v1, x2, v2 }（x 为中心位置 m，v 带符号，向右为正） */
export function stateAt(run, t) {
  if (!run) return { x1: X1_START, v1: 0, x2: X2_START, v2: 0 }
  const tc = Math.max(0, Math.min(t, run.tEnd))
  if (run.stuck) {
    const s2 = segState(run.segs2, tc)
    if (tc < run.tCol) {
      const s1 = segState(run.segs1, tc)
      return { x1: s1.x, v1: s1.v, x2: s2.x, v2: s2.v }
    }
    return { x1: s2.x - GLIDER_LEN, v1: s2.v, x2: s2.x, v2: s2.v }
  }
  const s1 = segState(run.segs1, tc)
  const s2 = segState(run.segs2, tc)
  return { x1: s1.x, v1: s1.v, x2: s2.x, v2: s2.v }
}

/** 已完成的挡光事件：t 时刻计时器应显示的读数（按门分组，最新在后） */
export function pulsesUntil(run, t) {
  if (!run) return { g1: [], g2: [] }
  const g1 = []
  const g2 = []
  run.events.forEach((e) => {
    if (e.kind !== 'gate' || t < e.t - 1e-9) return
    const rec = { dtMs: e.dtMs, v: e.v, glider: e.glider, phase: e.phase }
    if (e.gate === 1) g1.push(rec)
    else g2.push(rec)
  })
  return { g1, g2 }
}

export function trialKey(rec) {
  return `${rec.pairId}|${rec.type}`
}

/** 加入一条记录（同一质量组合 + 同一碰撞类型不重复计数） */
export function addTrial(records, rec) {
  const key = trialKey(rec)
  if (records.some((r) => r.key === key)) return { records, added: false, key }
  return { records: [...records, { ...rec, key }], added: true, key }
}

/** 结论闸门：≥ 3 组不同组合的合格记录 → done */
export function concludeMomentum(records) {
  const passN = records.filter((r) => r.pass).length
  const failN = records.length - passN
  const done = passN >= MIN_TRIALS
  let msg
  if (done) msg = `在误差允许范围内，碰撞前后系统总动量相等 → 动量守恒 ✓`
  else if (failN > 0 && passN === 0) msg = `已有 ${failN} 组误差超过 ${TOL_PCT}%：检查导轨是否调平、气源是否打开后再测`
  else if (failN > 0) msg = `合格 ${passN}/${MIN_TRIALS} 组，另有 ${failN} 组超差：换一组质量或碰撞类型再测`
  else msg = `还需 ${MIN_TRIALS - passN} 组不同「质量组合 × 碰撞类型」的合格记录`
  return { done, passN, failN, need: Math.max(0, MIN_TRIALS - passN), msg }
}