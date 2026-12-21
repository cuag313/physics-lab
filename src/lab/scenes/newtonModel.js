/**
 * newtonModel.js — 验证牛顿第二定律（探究加速度与力、质量的关系）物理口径唯一来源
 *
 * 装置与教材（人教 2019 必修一 第四章第 2 节《实验：探究加速度与力、质量的关系》）一致：
 *   长木板一端伸出桌面装定滑轮，另一端（不带滑轮）用垫块垫高；打点计时器固定在木板高的一端；
 *   小车前端细绳跨过定滑轮挂槽码盘 + 槽码，小车后端连纸带穿过打点计时器。
 *
 * 物理口径（已平衡摩擦力：tanθ = μ）：
 *   对「小车 + 槽码（含盘）」整体：M g = (m + M) a  →  a = M g / (m + M)   （与 m 无关地独立成立）
 *   绳的拉力（真实合外力）：T = m M g / (m + M)  <  M g
 *   实验用槽码重力 F = M g 近似代替绳拉力：当 M ≪ m（本台 M/m ≤ 0.05，T 与 F 偏差 ≤ 4.8%）时 T ≈ F。
 *   未平衡 / 平衡不足 / 平衡过度（垫块高 h，sinθ = h/L，L = 1.00 m，μ = 0.050）：
 *     小车在斜面上不受绳拉时的加速度 a₀ = g(sinθ − μcosθ)；tanθ < μ → a₀ < 0（减速下滑）；
 *     tanθ = μ → a₀ = 0（匀速，点距均匀）；tanθ > μ → a₀ > 0（加速下滑）。
 *   挂槽码后：a = (M g + m a₀) / (m + M) = [F + m a₀] / (m + M)
 *     · 平衡不足 a₀ < 0 → a = [F − m|a₀|]/(m+M)：a–F 图线不过原点，交 F 轴正半轴 F₀ = m|a₀|
 *     · 平衡过度 a₀ > 0 → a–F 图线不过原点，交 a 轴正半轴 a₀'
 *
 * 加速度测量（打点计时器 50 Hz，每 5 个点取 1 个计数点 → T = 0.1 s，取 6 段 s₁…s₆，逐差法）：
 *   a = [(s₄+s₅+s₆) − (s₁+s₂+s₃)] / (9T²)     （纸带读数精确到 0.1 mm）
 *
 * 控制变量：
 *   系列 F：m 一定（600 g），M = 10、15、20、25、30 g → F = 0.098…0.294 N；拟合 a–F 过原点直线，斜率应为 1/m。
 *   系列 M：F 一定（M = 10 g → F = 0.098 N），m = 250、300、400、500、600 g；拟合 a–1/m 过原点直线，斜率应为 F。
 */
export const G = 9.8
export const MU = 0.05
export const BOARD_LEN = 1.0 // m
export const PADS = [0, 3, 5, 7] // 垫块高（cm）
export const PAD_OK_CM = 5 // tanθ = μ 所需垫块高 ≈ 4.994 cm，取 5.0 cm
export const BAL_TOL = 0.02 // |tanθ − μ| / μ ≤ 2% 视为已平衡
export const T_COUNT = 0.1 // s
export const N_INT = 6
export const N_POINTS = 7
export const POINT_NAMES = ['A', 'B', 'C', 'D', 'E', 'F', 'G']
export const T_RUN = N_INT * T_COUNT // 0.6 s
export const TOL_PCT = 5 // 斜率与理论值允许偏差 %
export const MIN_TRIALS = 5
export const PUSH_V0 = 0.45 // m/s 平衡摩擦力时轻推小车的初速度
export const TAPE_QUANT = 1e-4 // m 纸带读数精度 0.1 mm
export const CAR_BASE_G = 200 // g 小车本身质量
export const SLOT_G = 5 // g 每个槽码质量
export const PAN_G = 10 // g 槽码盘质量

export const SERIES = {
  F: {
    id: 'F',
    name: 'm 一定，改变 F',
    title: 'a–F 图像（m 一定）',
    xLabel: 'F/N',
    short: 'm 一定',
  },
  M: {
    id: 'M',
    name: 'F 一定，改变 m',
    title: 'a–1/m 图像（F 一定）',
    xLabel: 'm⁻¹/kg⁻¹',
    short: 'F 一定',
  },
}
export const SERIES_IDS = ['F', 'M']

/** 两组控制变量的方案（条件）表 */
export const CONDITIONS = {
  F: [0, 1, 2, 3, 4].map((i) => ({
    id: `F${i}`,
    series: 'F',
    slot: i,
    panG: PAN_G,
    MhangG: PAN_G + i * SLOT_G, // 10,15,20,25,30 g
    mG: 600,
    short: `${PAN_G + i * SLOT_G} g`,
  })),
  M: [250, 300, 400, 500, 600].map((mG, i) => ({
    id: `M${i}`,
    series: 'M',
    slot: 0,
    panG: PAN_G,
    MhangG: PAN_G,
    mG,
    short: `${mG} g`,
  })),
}

export function conditionFor(series, condId) {
  const list = CONDITIONS[series] || []
  return list.find((c) => c.id === condId) || list[0] || null
}
export function condIndex(series, condId) {
  return (CONDITIONS[series] || []).findIndex((c) => c.id === condId)
}
export function destructureMassG(cond) {
  // 小车上放的砝码（50 g 一只）：小车本身 200 g
  return Math.max(0, cond.mG - CAR_BASE_G)
}
export function slotCount(cond) {
  return cond.slot
}

/** 木板倾角（垫块高 padCm 厘米，木板长 1.00 m，支点在滑轮端）：sinθ = h/L */
export function boardIncline(padCm) {
  const pad = Math.max(0, Number(padCm) || 0) / 100
  const sin = Math.min(1, pad / BOARD_LEN)
  const theta = Math.asin(sin)
  const cos = Math.cos(theta)
  return { padCm: pad * 100, theta, thetaDeg: (theta * 180) / Math.PI, sin, cos, tan: sin / cos }
}

/** 平衡摩擦力判定：不挂槽码时小车沿斜面的加速度 a₀ = g(sinθ − μcosθ) */
export function balanceOf(padCm) {
  const inc = boardIncline(padCm)
  const a0 = G * (inc.sin - MU * inc.cos)
  const relPct = (Math.abs(inc.tan - MU) / MU) * 100
  const status = relPct <= BAL_TOL * 100 ? 'ok' : inc.tan < MU ? 'under' : 'over'
  return { ...inc, mu: MU, a0, relPct, status }
}

/** 轻推小车（不挂槽码盘）：t 秒时的位移/速度（a₀<0 时减速到停后保持静止） */
export function pushMotion(padCm, t) {
  const b = balanceOf(padCm)
  const a = b.a0
  let tt = Math.max(0, t)
  if (a < -1e-9) {
    const ts = -PUSH_V0 / a
    if (tt > ts) tt = ts
  }
  const x = PUSH_V0 * tt + 0.5 * a * tt * tt
  const v = PUSH_V0 + a * tt
  return { a, x: Math.max(0, x), v: Math.max(0, v), t: tt }
}

/** 打点周期 0.02 s 的原始点迹（位移序列，单位 m）：x(t) = v₀t + ½at² */
export function rawPoints({ n, v0 = 0, a = 0, dt = 0.02, x0 = 0 }) {
  const out = []
  for (let i = 0; i < n; i += 1) {
    const t = i * dt
    out.push({ t, x: x0 + v0 * t + 0.5 * a * t * t })
  }
  return out
}

/** 一次正式实验（挂槽码，已平衡摩擦力 padCm = 5） */
export function trialPhysics({ mKg, mHangKg, padCm = PAD_OK_CM }) {
  const inc = boardIncline(padCm)
  const b = balanceOf(padCm)
  // 判定为已平衡（|tanθ − μ|/μ ≤ 2%）即认为实验者已把木板调到恰好平衡：a₀ = 0
  const a0 = b.status === 'ok' ? 0 : b.a0
  const F = mHangKg * G
  const a = (F + mKg * a0) / (mKg + mHangKg)
  const T = mHangKg * (G - a)
  return { ...inc, a0, F, a, T, mKg, mHangKg }
}

/** 由条件表生成一次测量的全部数据（纸带 6 段按 0.1 mm 取整 → 逐差法求 a） */
export function makeTrial(series, condId, padCm = PAD_OK_CM) {
  const cond = conditionFor(series, condId)
  if (!cond) return null
  const mKg = cond.mG / 1000
  const mHangKg = cond.MhangG / 1000
  const ph = trialPhysics({ mKg, mHangKg, padCm })
  const segExact = []
  for (let i = 1; i <= N_INT; i += 1) segExact.push(0.5 * ph.a * T_COUNT * T_COUNT * (2 * i - 1))
  const seg = segExact.map((s) => Math.round(s / TAPE_QUANT) * TAPE_QUANT)
  const front = seg[0] + seg[1] + seg[2]
  const back = seg[3] + seg[4] + seg[5]
  const aTape = (back - front) / (9 * T_COUNT * T_COUNT)
  return {
    series, condId, id: condId,
    mG: cond.mG, MhangG: cond.MhangG, slot: cond.slot, panG: cond.panG,
    mKg, mHangKg,
    F: ph.F, a: ph.a, T: ph.T, a0: ph.a0, theta: ph.theta, thetaDeg: ph.thetaDeg, tan: ph.tan,
    seg, segExact, front, back, aTape,
    ma: mKg * aTape,
  }
}

/** 过原点最小二乘拟合 y = k x（返回 k、R²、各点残差） */
export function fitOrigin(points) {
  if (!points || !points.length) return null
  let sxx = 0
  let sxy = 0
  let syy = 0
  let sy = 0
  const n = points.length
  points.forEach((p) => {
    sxx += p.x * p.x
    sxy += p.x * p.y
    syy += p.y * p.y
    sy += p.y
  })
  if (sxx <= 0) return null
  const k = sxy / sxx
  const mean = sy / n
  let sse = 0
  let sst = 0
  const res = points.map((p) => {
    const pred = k * p.x
    const e = p.y - pred
    sse += e * e
    sst += (p.y - mean) * (p.y - mean)
    return { ...p, pred, err: e }
  })
  const r2 = sst > 1e-15 ? 1 - sse / sst : 1
  return { k, r2, n, res, sxx, sxy, syy }
}

/** 当前系列的描点（系列 F：x = F；系列 M：x = 1/m） */
export function seriesPoints(series, records) {
  return (records || []).map((r) => ({
    id: r.condId,
    x: series === 'F' ? r.F : 1 / r.mKg,
    y: r.aTape,
    rec: r,
  }))
}

/** 分析一个系列：需 5 组数据；返回拟合斜率 k、R²、与理论值偏差 */
export function analyzeSeries(series, records) {
  const recs = records || []
  const ready = recs.length >= MIN_TRIALS
  if (!ready) return { series, ready: false, n: recs.length, fit: null, target: null, relPct: null, pass: false }
  const pts = seriesPoints(series, recs)
  const fit = fitOrigin(pts)
  const target = series === 'F'
    ? 1 / (CONDITIONS.F[0].mG / 1000) // 1/m = 2.000 (m/s²)/N
    : (CONDITIONS.M[0].MhangG / 1000) * G // F = Mg = 0.098 N
  const relPct = (Math.abs(fit.k - target) / target) * 100
  return { series, ready: true, n: recs.length, fit, target, relPct, pass: relPct <= TOL_PCT }
}

/** 记录一条试验（同一条件只记一次） */
export function addTrial(records, trial) {
  const list = records || []
  if (list.some((r) => r.condId === trial.condId)) return { records: list, added: false }
  return { records: [...list, trial], added: true }
}

/** 结论闸门：两个系列都完成描点作图且斜率都通过（相对偏差 ≤ 5%）才可下结论 */
export function concludeNewton(plots) {
  const pf = plots && plots.F
  const pm = plots && plots.M
  const okF = !!(pf && pf.ready && pf.pass)
  const okM = !!(pm && pm.ready && pm.pass)
  const count = (okF ? 1 : 0) + (okM ? 1 : 0)
  const done = okF && okM
  const missing = []
  if (!okF) missing.push('m 一定：a–F 图像')
  if (!okM) missing.push('F 一定：a–1/m 图像')
  return {
    count,
    done,
    okF,
    okM,
    hint: done
      ? '两组控制变量都通过了：a ∝ F（m 一定）、a ∝ 1/m（F 一定）→ a ∝ F/m，即 F = ma。'
      : `还差：${missing.join('、')}（每个系列 5 组数据 → 描点作图 → 拟合过原点直线）。`,
    lines: [
      'm 一定：a–F 图线是过原点的直线 → a ∝ F',
      'F 一定：a–1/m 图线是过原点的直线 → a ∝ 1/m',
      '综合：a ∝ F/m，写成等式 F = ma（牛顿第二定律）',
    ],
  }
}

/* ---------------- 格式化 ---------------- */
export const fmtF = (v) => `${v.toFixed(3)} N`
export const fmtA = (v) => `${v.toFixed(3)} m/s²`
export const fmtCmSeg = (v) => (v * 100).toFixed(2) // cm 两位小数（0.1 mm）
export const fmtPct = (v) => `${v.toFixed(1)}%`
export const fmtTheta = (deg) => `${deg.toFixed(2)}°`