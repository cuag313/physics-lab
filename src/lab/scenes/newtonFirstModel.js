/**
 * newtonFirstModel.js — 牛顿第一定律（伽利略理想斜面实验）口径唯一来源
 *
 * 物理模型（课本口径 + 可手算复核）：
 *  - 左斜面固定 30°（理想斜面装置的一侧），右侧斜面倾角 θ₂ 可调 0°（放平）… 45°；
 *  - 同一等效摩擦系数 μ 作用于左斜面、右斜面与水平面（μ = 0 为理想光滑，μ ≤ 0.25 < tan30° 保证能下滑）；
 *  - 下滑：L₁ = h / sin30°，a下 = g(sin30° − μcos30°)，v底 = √(2gh(1 − μ·cot30°))，t下 = √(2L₁ / a下)；
 *  - 右斜面（θ₂ > 0）：a上 = g(sinθ₂ + μcosθ₂)，s上 = v底² / (2a上)，到达高度 h′ = s上·sinθ₂，t上 = v底 / a上；
 *      μ = 0 时 h′ = h（与 θ₂ 无关），s上 = h / sinθ₂（倾角越小路程越长）；
 *      μ > 0 时 h′ = h(1 − μcot30°) / (1 + μcotθ₂) < h；
 *  - 放平（θ₂ = 0，水平面）：μ > 0 → a = μg，滑行距离 x = v底² / (2μg) = h(1 − μcot30°) / μ，停下用时 t停 = v底 / (μg)；
 *      μ = 0 → 匀速直线运动（v = v底 不变），永不停止（travel = Infinity），动画只画标尺 0–TRACK_LEN 一段；
 *  - 行坐标（世界坐标，单位 m）：底端对接点为原点，向右为 +x、向上为 +y；
 *      左斜面 d（距底端沿斜面长度）：x = −d·cos30°，y = d·sin30°；
 *      右斜面 s：x = s·cosθ₂，y = s·sinθ₂；水平面：x = x，y = 0。
 *
 * 所有常量、公式进本文件，界面只调用 simulate / stateAt / addRecord / concludeNewton。
 */
export const G = 9.8
export const THETA_L_DEG = 30

/** 参数量程与档位（滑块按档位索引取值，保证每个取值都落在画布标尺内） */
export const H_LEVELS = [0.15, 0.20, 0.25, 0.30]
export const THETA_R_LEVELS = [0, 10, 15, 20, 30, 45]
export const MU_LEVELS = [0, 0.10, 0.15, 0.20, 0.25]
export const H_MIN = 0.15
export const H_MAX = 0.30
export const H_STEP = 0.05
export const THETA_R_MIN = 0
export const THETA_R_MAX = 45
export const THETA_R_STEP = 5
export const MU_MIN = 0
export const MU_MAX = 0.25
export const H_DEFAULT = 0.30
export const THETA_R_DEFAULT = 30
export const MU_DEFAULT = 0
export const DEFAULT_PARAMS = { h: H_DEFAULT, thetaR: THETA_R_DEFAULT, mu: MU_DEFAULT }

/** 水平标尺可画长度（m）：μ=0.10、h=0.30 时滑行 2.480 m，恰好落在 2.6 m 标尺内；μ=0 时只是示意“实际无限长” */
export const TRACK_LEN = 2.6
/** 样板球实物直径（mm，Ф20 塑料球 / 钢珠），画面按示意半径绘制 */
export const BALL_D_MM = 20

/** 结论闸门：等高组（μ=0、右斜面）至少 2 个不同倾角；推理组（θ₂=0 放平）至少 3 个不同 μ 且含 μ=0 */
export const MIN_EQ_ANGLES = 2
export const MIN_FLAT_MUS = 3

export const PRESETS = [
  { id: 'ideal30', name: '理想斜面 30°', sub: 'μ = 0，h = 0.30 m，θ₂ = 30°：回到同一高度', h: 0.30, thetaR: 30, mu: 0 },
  { id: 'ideal15', name: '缓坡 15°', sub: 'μ = 0，θ₂ = 15°：仍回到同一高度，路程更长', h: 0.30, thetaR: 15, mu: 0 },
  { id: 'flatIdeal', name: '理想水平', sub: 'μ = 0，右斜面放平：匀速直线运动', h: 0.30, thetaR: 0, mu: 0 },
  { id: 'flat10', name: '较光滑 0.10', sub: 'μ = 0.10，放平：滑 2.48 m 停下', h: 0.30, thetaR: 0, mu: 0.10 },
  { id: 'rough', name: '粗糙 0.20', sub: 'μ = 0.20，放平：滑 0.98 m 停下', h: 0.30, thetaR: 0, mu: 0.20 },
]

const rad = (d) => (d * Math.PI) / 180
export const cotDeg = (deg) => 1 / Math.tan(rad(deg))

function nearest(list, v) {
  let best = list[0]
  let bd = Infinity
  for (const x of list) {
    const d = Math.abs(x - v)
    if (d < bd) { bd = d; best = x }
  }
  return best
}
export const snapH = (v) => nearest(H_LEVELS, v)
export const snapThetaR = (v) => nearest(THETA_R_LEVELS, v)
export const snapMu = (v) => nearest(MU_LEVELS, v)

/** 左斜面长度（沿斜面，m）：h / sin30° = 2h */
export function leftRampLen(h) {
  return h / Math.sin(rad(THETA_L_DEG))
}

/**
 * 右斜面轨道长度（m，示意画法用）：保证在任何倾角下都能到达等高线以上一点（h/sinθ × 1.08 + 0.04）。
 * θ₂ = 0 时轨道放平为水平长轨（长度 TRACK_LEN）。
 */
export function rightRailLen(h, thetaR) {
  if (thetaR <= 0) return TRACK_LEN
  return Math.min(TRACK_LEN, (h / Math.sin(rad(thetaR))) * 1.08 + 0.04)
}

/**
 * 一次完整运动的口径（纯函数）。
 * @param {{h?:number, thetaR?:number, mu?:number}} params
 */
export function simulate(params = {}) {
  const h = snapH(params.h ?? H_DEFAULT)
  const thetaR = snapThetaR(params.thetaR ?? THETA_R_DEFAULT)
  const mu = snapMu(params.mu ?? MU_DEFAULT)
  const thL = rad(THETA_L_DEG)
  const kL = Math.sin(thL) - mu * Math.cos(thL)
  const L1 = h / Math.sin(thL)
  const aDown = G * kL
  const tDown = Math.sqrt((2 * L1) / aDown)
  const vBottom = aDown * tDown
  const base = { h, thetaR, mu, thetaL: THETA_L_DEG, L1, aDown, tDown, vBottom }

  if (thetaR > 0) {
    const thR = rad(thetaR)
    const aUp = G * (Math.sin(thR) + mu * Math.cos(thR))
    const sUp = (vBottom * vBottom) / (2 * aUp)
    const hReach = sUp * Math.sin(thR)
    const tUp = vBottom / aUp
    return {
      ...base, mode: 'ramp', aUp, sUp, hReach, tUp,
      tFinish: tDown + tUp, heightRatio: hReach / h,
      travel: sUp, xStop: null, forever: false,
      beyond: sUp * Math.cos(thR) > TRACK_LEN + 1e-9,
    }
  }

  // 放平 → 水平面
  if (mu > 0) {
    const aFlat = mu * G
    const xStop = (vBottom * vBottom) / (2 * aFlat)
    const tStop = vBottom / aFlat
    return {
      ...base, mode: 'flat', aUp: aFlat, sUp: xStop, hReach: 0, tUp: tStop,
      tFinish: tDown + tStop, heightRatio: 0,
      travel: xStop, xStop, forever: false,
      beyond: xStop > TRACK_LEN + 1e-9,
    }
  }

  // μ = 0 的水平面：匀速直线运动，永不停止；动画取 0→TRACK_LEN 一段循环/定格
  const tLoop = tDown + TRACK_LEN / vBottom
  return {
    ...base, mode: 'flat', aUp: 0, sUp: Infinity, hReach: 0, tUp: Infinity,
    tFinish: tLoop, heightRatio: 0,
    travel: Infinity, xStop: Infinity, forever: true, beyond: false,
  }
}

/**
 * 任意时刻的小球接触点状态（世界坐标，m；v 沿轨道切向、前进为正）。
 * phase: 'down' | 'up' | 'top' | 'flat' | 'stopped' | 'cruise'
 */
export function stateAt(run, tRaw) {
  const t = Math.max(0, Number.isFinite(tRaw) ? tRaw : 0)
  const { L1, aDown, tDown, vBottom, mode } = run
  const thL = rad(THETA_L_DEG)

  const EPS = 1e-9
  if (t < tDown - EPS) {
    const tc = Math.max(0, t)
    const d = Math.max(0, L1 - 0.5 * aDown * tc * tc)
    return { phase: 'down', x: -d * Math.cos(thL), y: d * Math.sin(thL), along: L1 - d, v: aDown * tc }
  }

  const tp = Math.max(0, t - tDown)
  if (mode === 'ramp') {
    const thR = rad(run.thetaR)
    if (tp < run.tUp - EPS) {
      const s = vBottom * tp - 0.5 * run.aUp * tp * tp
      return { phase: 'up', x: s * Math.cos(thR), y: s * Math.sin(thR), along: s, s, v: vBottom - run.aUp * tp }
    }
    return { phase: 'top', x: run.sUp * Math.cos(thR), y: run.hReach, along: run.sUp, s: run.sUp, v: 0 }
  }

  if (run.forever) {
    // μ = 0 水平：匀速，画到标尺末端（实际无限长，永不停止）
    const x = Math.min(TRACK_LEN, vBottom * tp)
    return { phase: 'cruise', x, y: 0, along: x, v: vBottom, done: x >= TRACK_LEN - 1e-9 }
  }
  if (tp < run.tUp - EPS) {
    const x = vBottom * tp - 0.5 * run.aUp * tp * tp
    return { phase: 'flat', x, y: 0, along: x, v: vBottom - run.aUp * tp }
  }
  return { phase: 'stopped', x: run.xStop, y: 0, along: run.xStop, v: 0 }
}

/* ---------------- 记录表与结论闸门 ---------------- */
export function recordKey(r) {
  return `${r.h.toFixed(2)}|${r.thetaR.toFixed(0)}|${r.mu.toFixed(2)}`
}

export function addRecord(records, run) {
  if (!run) return { ok: false, reason: '还没有运行结果：先释放小球。', records }
  const key = recordKey(run)
  if (records.some((r) => r.key === key)) {
    return { ok: false, reason: '这组参数（h、θ₂、μ）已经记录过了，换一组再测。', records }
  }
  const rec = {
    key,
    h: run.h, thetaR: run.thetaR, mu: run.mu, mode: run.mode,
    vBottom: run.vBottom, hReach: run.hReach, heightRatio: run.heightRatio,
    travel: run.travel, xStop: run.xStop, forever: run.forever, tFinish: run.tFinish,
  }
  return { ok: true, records: [...records, rec], rec }
}

export function groupStats(records) {
  const eq = records.filter((r) => r.mode === 'ramp' && r.mu === 0)
  const angles = [...new Set(eq.map((r) => r.thetaR))].sort((a, b) => a - b)
  const equalOk = eq.length > 0 && eq.every((r) => Math.abs(r.heightRatio - 1) < 0.005)

  const fl = records.filter((r) => r.mode === 'flat')
  const mus = [...new Set(fl.map((r) => r.mu))].sort((a, b) => b - a)
  const xs = mus.map((m) => {
    const r = fl.find((q) => q.mu === m)
    return r.forever ? Infinity : r.travel
  })
  let monotonic = xs.length >= 2
  for (let i = 1; i < xs.length; i += 1) {
    if (!(xs[i] > xs[i - 1] + 1e-6)) monotonic = false
  }
  const hasZero = mus.includes(0)
  return { eqCount: eq.length, angles, equalOk, flatCount: fl.length, mus, xs, monotonic, hasZero }
}

export function concludeNewton(records) {
  const g = groupStats(records)
  const eqDone = g.angles.length >= MIN_EQ_ANGLES && g.equalOk
  const flatDone = g.mus.length >= MIN_FLAT_MUS && g.hasZero && g.monotonic
  const done = eqDone && flatDone
  const parts = []
  if (!eqDone) {
    const tail = g.eqCount > 0 && !g.equalOk ? '；但有不等于 h 的记录' : ''
    parts.push(`等高组还差：μ = 0（右斜面）测 ${MIN_EQ_ANGLES} 个不同倾角 θ₂ 并都回到同一高度（已测 ${g.angles.length} 个${tail}）`)
  }
  if (!flatDone) {
    const miss = []
    if (g.mus.length < MIN_FLAT_MUS) miss.push(`水平组（放平）至少 ${MIN_FLAT_MUS} 个不同 μ（已测 ${g.mus.length} 个）`)
    if (!g.hasZero) miss.push('还缺 μ = 0（匀速不停）')
    if (g.mus.length >= 2 && !g.monotonic) miss.push('滑行距离没有随 μ 减小而严格增大（注意用同一释放高度 h）')
    parts.push(`推理组还差：${miss.join('；')}`)
  }
  const msg = done
    ? `达标：等高组 ${g.angles.length} 个倾角（${g.angles.map((a) => `${a}°`).join(' / ')}）都回到同一高度；推理组 ${g.mus.length} 个 μ（${g.mus.map((m) => m.toFixed(2)).join(' / ')}）滑行距离随 μ 减小而增大，μ = 0 匀速不停`
    : parts.join('；')
  return { ...g, done, msg, eqDone, flatDone }
}