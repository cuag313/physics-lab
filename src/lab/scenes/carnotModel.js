/**
 * 卡诺循环统一物理口径（Tab1 / Tab2 / 侧栏 / 数据表 / 单测共用）
 *
 * 工作物质与「热力学第一定律」同一份理想气体：nR = 0.20 J/K、cU = 0.30 J/K（γ = 5/3）、U = 0.30·T J。
 * 高温热源 T₁ = 400 / 500 / 600 K（127 / 227 / 327 ℃），低温热源 T₂ = 300 K（27 ℃）。
 *
 * 一个循环四个过程（p–V 图上顺时针 1 → 2 → 3 → 4 → 1）：
 *   ① 等温膨胀 isoExp：与 T₁ 接触，T = T₁ 不变，V：V₁ → V₂ = r·V₁，吸热 Q₁ = nRT₁·ln r，全部对外做功
 *   ② 绝热膨胀 adiExp：包绝热层 Q = 0，V：V₂ → V₃ = k·V₂，T：T₁ → T₂，气体对外做功靠内能减少（ΔU = W < 0）
 *   ③ 等温压缩 isoComp：与 T₂ 接触，T = T₂ 不变，V：V₃ → V₄ = V₃ / r，外界做功，向低温热源放热 Q₂ = nRT₂·ln r
 *   ④ 绝热压缩 adiComp：包绝热层 Q = 0，V：V₄ → V₁，T：T₂ → T₁，外界做功全部变成内能，回到初态
 * 其中 r = V₂/V₁ = V₄/V₃ = e^0.25 ≈ 1.2840，k = V₃/V₂ = V₄/V₁ = (T₁/T₂)^(1/(γ−1)) = (T₁/T₂)^1.5。
 *
 * 取 r = e^0.25 的好处：Q₁ = nRT₁·ln r = 0.05·T₁ → 20 / 25 / 30 J；Q₂ = nRT₂·ln r = 15 J；
 * 净功 W净 = Q₁ − Q₂ = 5 / 10 / 15 J；效率 η = W净/Q₁ = 1 − T₂/T₁ = 25% / 40% / 50%，全是整数好读数。
 *
 * 符号约定（与热力学第一定律场景一致）：ΔU = Q + W，吸热 Q > 0、放热 Q < 0；
 * W 为外界对气体做的功，压缩为正、膨胀（气体对外做功）为负。
 */

export const CARNOT = {
  nR: 0.20,            // J/K（nR）
  cU: 0.30,            // J/K（n·Cv = nR·3/2，单原子理想气体）
  gamma: 5 / 3,        // γ = Cp/Cv
  T2: 300,             // 低温热源 K（27 ℃）
  T1_LIST: [400, 500, 600], // 高温热源 K（127 / 227 / 327 ℃）
  T1_DEFAULT: 400,
  r: Math.exp(0.25),   // 等温过程体积比 V₂/V₁ = V₄/V₃ ≈ 1.2840
  VA: 200,             // 状态 1 体积 mL
  stops: 6,            // 每个过程 6 个停靠位（k = 0..5，含起点）
  tSensorMin: -10,     // ℃
  tSensorMax: 400,     // ℃（读数最高 327 ℃）
  pSensorMax: 700,     // kPa（读数最高 600 kPa）
  Vmax: 800,           // mL（刻度 0~800，最大读数 V₃ = 726.4 mL）
  pMax: 700,           // kPa（p–V 坐标上限，Tab2）
}

/** 四过程元数据（顺序即循环顺序） */
export const STAGES = [
  { key: 'isoExp', label: '① 等温膨胀', short: '① 等温膨胀', name: '等温膨胀', color: '#D32F2F', dir: 'out' },
  { key: 'adiExp', label: '② 绝热膨胀', short: '② 绝热膨胀', name: '绝热膨胀', color: '#EF6C00', dir: 'out' },
  { key: 'isoComp', label: '③ 等温压缩', short: '③ 等温压缩', name: '等温压缩', color: '#1565C0', dir: 'in' },
  { key: 'adiComp', label: '④ 绝热压缩', short: '④ 绝热压缩', name: '绝热压缩', color: '#2E7D32', dir: 'in' },
]

export const clamp01 = v => Math.max(0, Math.min(1, v))

/** 摄氏 → 热力学温度（与前一场景一致用 273） */
export const cToK = t => t + 273
/** 热力学温度 → 摄氏 */
export const kToC = T => T - 273
/** 内能 U = n·Cv·T = 0.30·T J */
export const uOfT = T => CARNOT.cU * T
/** 理想气体压强：p(kPa) = nRT / V(m³) = nR·T / (V_mL/1000) */
export const pOf = (T, V) => CARNOT.nR * T / (V / 1000)

const round1 = v => Math.round(v * 10) / 10

/**
 * 给定高温热源 T₁ 的循环常数与四个角点状态。
 * 状态 1：(T₁, V₁)  状态 2：(T₁, V₂)  状态 3：(T₂, V₃)  状态 4：(T₂, V₄)
 */
export function cycleConsts(T1 = CARNOT.T1_DEFAULT) {
  const { nR, T2, r, VA, gamma } = CARNOT
  const k = Math.pow(T1 / T2, 1 / (gamma - 1)) // (T₁/T₂)^1.5
  const V1 = VA
  const V2 = VA * r
  const V4 = VA * k
  const V3 = V2 * k
  const Q1 = nR * T1 * Math.log(r) // = 0.05·T₁
  const Q2 = nR * T2 * Math.log(r) // = 15 J
  const Wnet = Q1 - Q2
  const eta = Wnet / Q1
  const etaCarnot = 1 - T2 / T1
  const states = [
    { no: 1, T: T1, V: V1, p: pOf(T1, V1) },
    { no: 2, T: T1, V: V2, p: pOf(T1, V2) },
    { no: 3, T: T2, V: V3, p: pOf(T2, V3) },
    { no: 4, T: T2, V: V4, p: pOf(T2, V4) },
  ]
  return { T1, T2, k, r, V1, V2, V3, V4, Q1, Q2, Wnet, eta, etaCarnot, states }
}

/**
 * 过程 s（0..3）在进度 u ∈ [0, 1] 时的状态。
 * 返回 { T, t, V, p, Q, W, dU, U, ok }：Q、W、dU 为相对本过程起点的累计量（W 为外界对气体做功，压缩为正）。
 */
export function stateAt(T1, s, u) {
  const c = cycleConsts(T1)
  const { gamma, cU } = CARNOT
  const uu = clamp01(u)
  let T
  let V
  let Q = 0
  let W = 0
  let dU = 0
  if (s === 0) {
    /* ① 等温膨胀：T = T₁，吸热全部对外做功（W = −Q） */
    T = T1
    V = c.V1 * Math.pow(c.r, uu)
    Q = c.Q1 * uu
    W = -Q
  } else if (s === 1) {
    /* ② 绝热膨胀：Q = 0，T 由 T₁ 匀速降到 T₂，V = V₂ (T₁/T)^1.5 */
    T = T1 - (T1 - c.T2) * uu
    V = c.V2 * Math.pow(T1 / T, 1 / (gamma - 1))
    dU = cU * (T - T1)
    W = dU
  } else if (s === 2) {
    /* ③ 等温压缩：T = T₂，外界做功全部以热量放出（Q = −|W|） */
    T = c.T2
    V = c.V3 * Math.pow(c.r, -uu)
    Q = -c.Q2 * uu
    W = -Q
  } else {
    /* ④ 绝热压缩：Q = 0，T 由 T₂ 匀速升回 T₁，V = V₄ (T₂/T)^1.5 */
    T = c.T2 + (T1 - c.T2) * uu
    V = c.V4 * Math.pow(c.T2 / T, 1 / (gamma - 1))
    dU = cU * (T - c.T2)
    W = dU
  }
  const p = pOf(T, V)
  const U = uOfT(T)
  return {
    T, t: kToC(T), V, p,
    Q: Q || 0, W: W || 0, dU: dU || 0, U,
    ok: Math.abs((Q + W) - dU) < 1e-9,
  }
}

/** 反函数：过程 s 中体积 V 对应的进度 u ∈ [0, 1]（拖活塞用） */
export function uOfV(T1, s, V) {
  const c = cycleConsts(T1)
  const v = Math.max(1e-6, V)
  const g = CARNOT.gamma
  if (s === 0) return clamp01(Math.log(v / c.V1) / Math.log(c.r))
  if (s === 1) {
    const T = T1 * Math.pow(c.V2 / v, g - 1)
    return clamp01((T1 - T) / (T1 - c.T2))
  }
  if (s === 2) return clamp01(Math.log(c.V3 / v) / Math.log(c.r))
  const T = c.T2 * Math.pow(c.V4 / v, g - 1)
  return clamp01((T - c.T2) / (T1 - c.T2))
}

/**
 * 每过程 6 个停靠位的数据表（取整到 1 J；V 保留 1 位小数，t / p 取整）。
 * 行：{ k, u, T, t, V, Vraw, p, Q, W, dU, sum, ok }
 */
export function buildRows(T1 = CARNOT.T1_DEFAULT) {
  const n = CARNOT.stops
  return STAGES.map((_, s) => {
    const rows = []
    for (let k = 0; k < n; k++) {
      const st = stateAt(T1, s, k / (n - 1))
      const Q = Math.round(st.Q) || 0
      const W = Math.round(st.W) || 0
      const dU = Math.round(st.dU) || 0
      rows.push({
        k,
        u: k / (n - 1),
        T: st.T,
        t: Math.round(st.t),
        V: round1(st.V),
        Vraw: st.V,
        p: Math.round(st.p),
        Q,
        W,
        dU,
        sum: Q + W,
        ok: Q + W === dU,
      })
    }
    return rows
  })
}

/**
 * 一个完整循环的能量汇总（由 buildRows 的终值行直接相加，不另起一套数）。
 * Q1：循环从高温热源吸收的热量；Q2：向低温热源放出的热量（正数）；
 * WOn：外界对气体做的总功（= −Wnet）；Wnet：热机对外做的净功；etaM = Wnet/Q1；etaCarnot = 1 − T₂/T₁。
 */
export function cycleSummary(T1 = CARNOT.T1_DEFAULT) {
  const c = cycleConsts(T1)
  const rows = buildRows(T1)
  const last = rows.map(r => r[r.length - 1])
  const Q1 = last[0].Q
  const Q2 = -last[2].Q
  const Qtot = last.reduce((a, r) => a + r.Q, 0)
  const WOn = last.reduce((a, r) => a + r.W, 0)
  const dUtot = last.reduce((a, r) => a + r.dU, 0)
  const Wnet = -WOn
  const etaM = Wnet / Q1
  const etaCarnot = 1 - c.T2 / T1
  return {
    T1,
    T2: c.T2,
    Q1,
    Q2,
    Qtot,
    WOn,
    Wnet,
    dUtot,
    etaM,
    etaCarnot,
    ok: Math.abs(Qtot - Wnet) < 1e-9 && dUtot === 0 && Math.abs(etaM - etaCarnot) < 1e-9,
    stages: last.map((r, i) => ({
      stage: i,
      Q: r.Q,
      W: r.W,
      dU: r.dU,
      ok: r.ok,
    })),
  }
}

/** 过程 s 在进度 u0→u1 的 p–V 采样点（画曲线用） */
export function pvCurve(T1, s, u0 = 0, u1 = 1, n = 24) {
  const pts = []
  for (let i = 0; i <= n; i++) {
    const u = u0 + (u1 - u0) * (i / n)
    const st = stateAt(T1, s, u)
    pts.push({ V: st.V, p: st.p, u })
  }
  return pts
}

/** 数字显示：整数就不带小数，否则保留 1 位小数（体积 mL） */
export function fmtV(v) {
  return Math.abs(v - Math.round(v)) < 0.05 ? String(Math.round(v)) : v.toFixed(1)
}

/** 压强显示：整数就不带小数，否则保留 1 位（151.75 → 151.8） */
export function fmtP(p) {
  return Math.abs(p - Math.round(p)) < 0.05 ? String(Math.round(p)) : p.toFixed(1)
}

/** 带符号整数：+20 / −15 / 0（显示用减号 −） */
export function fmtSign(v) {
  const r = Math.round(v)
  return r > 0 ? `+${r}` : r < 0 ? `−${Math.abs(r)}` : '0'
}