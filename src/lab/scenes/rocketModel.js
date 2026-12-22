/**
 * rocketModel.js — 「运载火箭工作原理」唯一口径来源
 *
 * ① 反冲：静止火箭（剩余 M）喷出质量 m、对地速度 u 的燃气 → v = m·u/M（0 = M·v − m·u）
 * ② 推力：F = q·u（质量流量 q = 燃料/燃烧时间，u = 相对火箭的喷气速度）
 * ③ 齐奥尔科夫斯基公式：Δv = u·ln(m0/m1)；多级累加：Δv = Σ uᵢ·ln(m0ᵢ/m1ᵢ)
 *    第 i 级 m0ᵢ = 所有上面级（燃料+干重）+ 本级（燃料+干重），m1ᵢ = m0ᵢ − 本级燃料，
 *    抛掉本级干重后 m0ᵢ₊₁ = m1ᵢ − 本级干重。
 * ④ 真实 1D 竖直上升：dv/dt = q·u/m − g(h) − ½ρ(h)·C_D·A·v²/m，级燃料耗尽自动抛壳；
 *    校验：末级关机瞬时速度 v_burn = Δv_ideal − 重力损失 − 阻力损失。
 *
 * 三方案（single / two / three）来自旧 RocketScene 的参数表，喷气速度 u 改为全级统一档位（便于控制变量）。
 */

export const G0 = 9.8
export const R_EARTH = 6.371e6
export const GM_EARTH = 3.986e14
export const RHO0 = 1.225
export const H_SCALE = 8500
export const CD = 0.35
export const A_REF = 1.13
export const V_ORBIT = 7900 // 第一宇宙速度 7.9 km/s：理想入轨门槛（参考线）
export const ROCKET_DT = 0.01
export const SAMPLE_DT = 0.25
export const MAX_T = 4000
export const VEX_LEVELS = [2800, 3200, 3500]
export const VEX_DEFAULT = 3200
export const SCHEME_IDS = ['single', 'two', 'three']
export const MAX_RECORDS = 12

/** 三方案的质量参数（kg / s）：燃料、干重、燃烧时间 */
export const SCHEMES = {
  single: {
    id: 'single', name: '单级火箭', short: '单级', stages: 1,
    fuel: [15000], dry: [3000], burn: [80],
    parts: ['engine', 'tank', 'body', 'payload'],
    partNames: { engine: '发动机', tank: '推进剂贮箱', body: '箭体外壳', payload: '卫星载荷' },
    partShort: { engine: '发动机', tank: '贮箱', body: '箭体', payload: '卫星' },
    partTips: {
      engine: '发动机喷管：向下喷出高速燃气，产生向上推力 F = q·u',
      tank: '推进剂贮箱：装 15.0 t 燃料（4/5 以上的总质量）',
      body: '箭体外壳（干重 3.0 t）：烧完后只会变成拖累',
      payload: '卫星载荷：最终要送入 7.9 km/s 环绕轨道',
    },
  },
  two: {
    id: 'two', name: '两级火箭', short: '两级', stages: 2,
    fuel: [12000, 6000], dry: [2500, 1200], burn: [50, 40],
    parts: ['engine', 'tank', 'body', 'payload'],
    partNames: { engine: '一级发动机', tank: '一级贮箱', body: '二级箭体', payload: '卫星载荷' },
    partShort: { engine: '一级发动机', tank: '一级贮箱', body: '二级箭体', payload: '卫星' },
    partTips: {
      engine: '一级发动机：推力最大，克服重力与低空稠密空气',
      tank: '一级贮箱：装 12.0 t 燃料（燃烧 50 s）',
      body: '二级箭体：含二级贮箱 6.0 t 燃料 + 干重 1.2 t',
      payload: '卫星载荷：最终要送入 7.9 km/s 环绕轨道',
    },
  },
  three: {
    id: 'three', name: '三级火箭', short: '三级', stages: 3,
    fuel: [8000, 5000, 3000], dry: [2000, 1500, 800], burn: [35, 30, 25],
    parts: ['engine', 'tank', 'body', 'payload'],
    partNames: { engine: '一级发动机', tank: '一级贮箱', body: '二三级箭体', payload: '卫星载荷' },
    partShort: { engine: '一级发动机', tank: '一级贮箱', body: '二三级箭体', payload: '卫星' },
    partTips: {
      engine: '一级发动机：起飞时推重比最小，最考验推力',
      tank: '一级贮箱：装 8.0 t 燃料（燃烧 35 s）',
      body: '二三级箭体：二级 5.0+1.5 t，三级 3.0+0.8 t',
      payload: '卫星载荷：最终要送入 7.9 km/s 环绕轨道',
    },
  },
}

export const SCHEME_MAP = SCHEMES

/** 大气密度（kg/m³）：等温指数模型，80 km 以上取 0 */
export function airDensity(h) {
  return h > 80000 ? 0 : RHO0 * Math.exp(-Math.max(0, h) / H_SCALE)
}

/** 重力加速度（m/s²）：g(h) = GM/(R+h)² */
export function gravityAt(h) {
  return GM_EARTH / Math.pow(R_EARTH + Math.max(0, h), 2)
}

/** 齐奥尔科夫斯基公式：Δv = u·ln(m0/m1) */
export function rocketDv(u, m0, m1) {
  if (!(m1 > 0) || !(m0 > m1)) return 0
  return u * Math.log(m0 / m1)
}

/** 一次反冲：火箭剩余质量 mRocket（kg）、喷出燃气 mGas（kg）、燃气对地速度 u（m/s）→ v = mGas·u/mRocket */
export function burstSpeed(mRocket, mGas, u) {
  if (!(mRocket > 0)) return 0
  return (mGas * u) / mRocket
}

/** 推力：F = q·u（q kg/s，u m/s） */
export function burstThrust(flow, u) {
  return flow * u
}

/** 某方案在统一喷气速度 u 下的逐级 Δv 计划（唯一来源） */
export function stagePlan(schemeId, u = VEX_DEFAULT) {
  const sc = SCHEMES[schemeId]
  if (!sc) return null
  const n = sc.fuel.length
  let m0 = 0
  for (let i = 0; i < n; i += 1) m0 += sc.fuel[i] + sc.dry[i]
  const stages = []
  let dvTotal = 0
  let acc = 0
  for (let i = 0; i < n; i += 1) {
    const fuel = sc.fuel[i]
    const dry = sc.dry[i]
    const m1 = m0 - fuel
    const ratio = m0 / m1
    const dv = rocketDv(u, m0, m1)
    acc += dv
    stages.push({
      i, fuel, dry, burn: sc.burn[i], flow: fuel / sc.burn[i],
      thrust: (fuel / sc.burn[i]) * u,
      m0, m1, ratio, dv, dvAcc: acc,
    })
    dvTotal += dv
    m0 = m1 - dry
  }
  return {
    scheme: schemeId, u, stages, dvTotal,
    m0Total: stages[0].m0,
    fuelTotal: sc.fuel.reduce((a, b) => a + b, 0),
    dryTotal: sc.dry.reduce((a, b) => a + b, 0),
    orbit: dvTotal >= V_ORBIT,
  }
}

/**
 * 1D 竖直上升数值积分（真实重力 + 空气阻力 + 多级抛壳）
 * 返回：samples[{t,h,v,m,stage,thrust}]（每 sampleDt 取点）、stageEnds[{i,t,h,v}]、
 *       dvIdeal, vBurn, hBurn, tBurn, gravityLoss, dragLoss, vMax, hMax, tPeak, tEnd
 */
export function simulateAscent(schemeId, u = VEX_DEFAULT, opts = {}) {
  const sc = SCHEMES[schemeId]
  if (!sc) return null
  const dt = opts.dt || ROCKET_DT
  const sampleDt = opts.sampleDt || SAMPLE_DT
  const maxT = opts.maxT || MAX_T
  const n = sc.fuel.length
  const plan = stagePlan(schemeId, u)
  const fuel = sc.fuel.slice()
  const dry = sc.dry.slice()
  const flows = sc.fuel.map((f, i) => f / sc.burn[i])
  let cur = 0
  let t = 0
  let h = 0
  let v = 0
  let m = plan.m0Total
  let thrust = 0
  let gravityLoss = 0
  let dragLoss = 0
  let gravityLossBurn = 0
  let dragLossBurn = 0
  let vBurn = 0
  let hBurn = 0
  let tBurn = 0
  let vMax = 0
  let hMax = 0
  let tPeak = 0
  const stageEnds = []
  const samples = [{ t: 0, h: 0, v: 0, m, stage: 0, thrust: 0 }]
  let nextSample = sampleDt
  let steps = 0
  const maxSteps = Math.ceil(maxT / dt)

  while (steps < maxSteps) {
    steps += 1
    const burning = cur < n && fuel[cur] > 1e-9
    if (burning) {
      const q = flows[cur]
      const used = Math.min(q * dt, fuel[cur])
      thrust = q * u
      fuel[cur] -= used
      m -= used
    } else {
      thrust = 0
    }
    const g = gravityAt(h)
    const rho = airDensity(h)
    const drag = 0.5 * rho * CD * A_REF * v * Math.abs(v)
    const acc = (thrust - m * g - drag) / m
    gravityLoss += g * dt
    dragLoss += (drag / m) * dt
    // 半隐式欧拉：先更新速度再更新高度
    v += acc * dt
    h += v * dt
    if (h < 0) { h = 0; v = 0 }
    t += dt
    if (v > vMax) vMax = v
    if (h > hMax) { hMax = h; tPeak = t }

    if (burning && fuel[cur] <= 1e-9) {
      stageEnds.push({ i: cur, t, h, v })
      if (cur < n - 1) {
        // 还有上面级：抛掉本级空壳，下一级接续点火
        m -= dry[cur]
        dry[cur] = 0
        cur += 1
      } else {
        // 末级关机：壳体与卫星留在箭上（不抛），滑行到最高点
        cur = n
        vBurn = v
        hBurn = h
        tBurn = t
        gravityLossBurn = gravityLoss
        dragLossBurn = dragLoss
      }
    }
    if (t >= nextSample) {
      samples.push({ t, h, v, m, stage: Math.min(cur, n), thrust })
      nextSample += sampleDt
    }
    // 全部关机后滑行到最高点（v ≤ 0）即停
    if (cur === n && v <= 0) {
      if (h > hMax) { hMax = h; tPeak = t }
      samples.push({ t, h, v: 0, m, stage: n, thrust: 0 })
      break
    }
  }
  const dvIdeal = plan.dvTotal
  return {
    scheme: schemeId, u, dt,
    samples, stageEnds,
    dvIdeal, vBurn, hBurn, tBurn,
    gravityLoss: gravityLossBurn, dragLoss: dragLossBurn,
    vMax, hMax, tPeak, tEnd: t,
    lossCheck: dvIdeal - (gravityLossBurn + dragLossBurn),
  }
}

/**
 * 理想（无外力）速度累加曲线：v_ideal(t) = Σ 已完成级 Δv + u·ln(m0ᵢ/mᵢ(t))
 * 用于 Tab1 ②④ 与 Tab2 的「理想 vs 实际」对比（t 为模拟时间 s）
 */
export function idealAt(schemeId, u, t) {
  const plan = stagePlan(schemeId, u)
  if (!plan) return 0
  let acc = 0
  let t0 = 0
  for (let i = 0; i < plan.stages.length; i += 1) {
    const st = plan.stages[i]
    const t1 = t0 + st.burn
    if (t <= t1) {
      const dt = Math.max(0, t - t0)
      const m = st.m0 - st.flow * dt
      const part = m > 0 && m < st.m0 ? u * Math.log(st.m0 / m) : 0
      return acc + part
    }
    acc = st.dvAcc
    t0 = t1
  }
  return plan.dvTotal
}

/** 在 simulateAscent 的采样点上线性插值（t 超出范围则取端点） */
export function sampleAt(sim, t) {
  const ss = sim.samples
  if (t <= 0) return ss[0]
  if (t >= ss[ss.length - 1].t) return ss[ss.length - 1]
  let lo = 0
  let hi = ss.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (ss[mid].t <= t) lo = mid
    else hi = mid
  }
  const a = ss[lo]
  const b = ss[hi]
  const f = (t - a.t) / Math.max(1e-6, b.t - a.t)
  return { t, h: a.h + (b.h - a.h) * f, v: a.v + (b.v - a.v) * f, m: a.m + (b.m - a.m) * f, stage: a.stage, thrust: a.thrust }
}

/* ================================================================== */
/* 记录 / 闸门                                                        */
/* ================================================================== */
export function rocketRecordKey(scheme, u) {
  return `${scheme}|${u}`
}

export function makeRocketRecord(scheme, u) {
  const sim = simulateAscent(scheme, u)
  return {
    key: rocketRecordKey(scheme, u),
    scheme, u,
    dvTotal: sim.dvIdeal,
    vBurn: sim.vBurn,
    hMax: sim.hMax,
    gravityLoss: sim.gravityLoss,
    dragLoss: sim.dragLoss,
    orbit: sim.dvIdeal >= V_ORBIT,
  }
}

export function addRocketRecord(records, rec) {
  if (!rec || !rec.key) return { ok: false, records, reason: '无效记录。' }
  if (records.length >= MAX_RECORDS) return { ok: false, records, reason: `记录已满（${MAX_RECORDS} 组），先「↺ 重置本台」再测。` }
  if (records.some((r) => r.key === rec.key)) {
    return { ok: false, records, reason: `这组参数已经记录过了（${SCHEMES[rec.scheme].short} · u = ${(rec.u / 1000).toFixed(1)} km/s），换一档再测。` }
  }
  return { ok: true, records: [...records, rec], reason: '' }
}

export function rocketStats(records) {
  const by = { single: [], two: [], three: [] }
  records.forEach((r) => { if (by[r.scheme]) by[r.scheme].push(r) })
  const okList = records.filter((r) => r.orbit)
  const failList = records.filter((r) => !r.orbit)
  const singleBest = by.single.reduce((a, r) => Math.max(a, r.dvTotal), 0)
  const twoOk = by.two.some((r) => r.orbit)
  const threeOk = by.three.some((r) => r.orbit)
  const hasSingle = by.single.length > 0
  return {
    by, total: records.length,
    singleN: by.single.length, twoN: by.two.length, threeN: by.three.length,
    okCount: okList.length, failCount: failList.length,
    singleBest, twoOk, threeOk, hasSingle,
    singleDone: hasSingle,
    twoDone: twoOk,
    threeDone: threeOk,
    done: hasSingle && twoOk && threeOk && okList.length >= 3 && failList.length >= 1,
  }
}

export function concludeRocket(records) {
  const st = rocketStats(records)
  if (st.done) {
    return {
      done: true,
      msg: `✓ 达标：单级最高只有 ${(st.singleBest / 1000).toFixed(2)} km/s < 7.9 km/s，入不了轨；两级 / 三级达到 7.9 km/s 以上 —— 多级火箭抛掉空壳，同样的推进剂飞得更快。`,
    }
  }
  const miss = []
  if (!st.hasSingle) miss.push('单级火箭至少测 1 组（看看它最高能到多少）')
  if (!st.twoOk) miss.push('两级火箭至少测 1 组 Δv ≥ 7.9 km/s（试试 u = 3.2 / 3.5 km/s）')
  if (!st.threeOk) miss.push('三级火箭至少测 1 组 Δv ≥ 7.9 km/s')
  if (st.okCount < 3) miss.push(`达标（Δv ≥ 7.9 km/s）的记录至少 3 组（现有 ${st.okCount} 组）`)
  if (st.failCount < 1) miss.push('还差至少 1 组未达标对照（Δv < 7.9 km/s）')
  return { done: false, msg: `还不能下结论：还差 ${miss.join('；')}。` }
}