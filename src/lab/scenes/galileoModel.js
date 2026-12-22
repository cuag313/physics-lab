// 伽利略自由落体实验 · 物理模型（纯函数，Tab1 / Tab2 / 单测共用）
// 口径：g = 9.8 m/s²；牛顿管 J2153 规格（玻璃管 Ø48 × 950 mm，有效下落高度 h = 0.90 m）；
// 斜面：带槽木板 L = 1.20 m（缩尺示意），等时标记间隔 Δt = 0.10 s。

export const G = 9.8
export const DEG = Math.PI / 180

// ───────────────────────── 方案 A：牛顿管 ─────────────────────────
export const TUBE_LEN = 0.95          // 玻璃管长（m，J2153 实物 950 mm）
export const TUBE_H = 0.90            // 有效下落高度（管内顶 → 管内底，m）
export const TUBE_DIAM = 0.048        // 玻璃管外径（m，实物 48 mm）
export const TUBE_SLOW = 0.4          // 慢镜系数：画面时间 = 真实时间 / 0.4（即慢放 ×2.5，画面角标「慢镜 ×0.4」）
export const TUBE_HOLD = 0.5          // 释放前预备（顶端磁吸吸住两物体）的画面时长（s）
export const AIR_FEATHER_A = 2.2      // 有空气时羽毛的示意加速度（m/s²；空气阻力大 → 明显落后）

export const TUBE_MODES = [
  { id: 'air', label: '有空气（101 kPa）', short: '有空气', pKpa: 101.3 },
  { id: 'vacuum', label: '抽成真空（≈0 kPa）', short: '抽成真空', pKpa: 0.1 },
]
export const TUBE_MODE_IDS = ['air', 'vacuum']

// 一次「牛顿管演示」的完整参数（与时间无关）
export function tubeFall(mode) {
  const vacuum = mode === 'vacuum'
  const aMetal = G
  const aFeather = vacuum ? G : AIR_FEATHER_A
  const tMetal = Math.sqrt((2 * TUBE_H) / aMetal)
  const tFeather = Math.sqrt((2 * TUBE_H) / aFeather)
  return {
    mode, vacuum, h: TUBE_H,
    aMetal, aFeather, tMetal, tFeather, dt: tFeather - tMetal,
    tFinish: tFeather, slow: TUBE_SLOW, hold: TUBE_HOLD,
    pKpa: vacuum ? 0.1 : 101.3,
    // 画面（慢镜）里从吸住预备到结束的时长
    clipDur: TUBE_HOLD + tFeather / TUBE_SLOW,
  }
}

// 释放后经过画面时间 tD（秒，已除慢镜系数）时的状态
export function stateAtTube(fall, tD) {
  const t = Math.max(0, tD) * fall.slow
  const sM = Math.min(fall.h, 0.5 * fall.aMetal * t * t)
  const sF = Math.min(fall.h, 0.5 * fall.aFeather * t * t)
  const tm = Math.min(t, fall.tMetal)
  const tf = Math.min(t, fall.tFeather)
  return {
    t, sM, sF,
    vM: fall.aMetal * tm,
    vF: fall.aFeather * tf,
    landedM: sM >= fall.h - 1e-9,
    landedF: sF >= fall.h - 1e-9,
    done: t >= fall.tFeather - 1e-9,
  }
}

export function fmtDelta(dt) {
  return Math.abs(dt) < 5e-4 ? '0.000' : dt.toFixed(3)
}

// ───────────────────────── 方案 B：伽利略斜面 ─────────────────────────
export const INCLINE_L = 1.20                 // 带槽木板长（m，缩尺示意）
export const INCLINE_ANGLES = [10, 20, 30, 45] // Tab2 可调倾角（°）
export const TAB1_ANGLES = [10, 20, 30]        // Tab1 步骤③三连发
export const INCLINE_DEFAULT = 20
export const MARK_DT = 0.10                    // 节拍器等时标记间隔（s）
export const BALL_D = 0.040                    // 青铜球直径（m，教学斜面常用 Ø30–50 mm）
export const GATE_MIN_ANGLES = 3               // 斜面闸门：≥ 3 个不同倾角

export function inclineAccel(thetaDeg) {
  return G * Math.sin(thetaDeg * DEG)
}

// 一次斜面滚动的完整参数
export function inclineRun(thetaDeg) {
  const theta = Number(thetaDeg)
  const sinT = Math.sin(theta * DEG)
  const a = G * sinT
  const L = INCLINE_L
  const tTotal = Math.sqrt((2 * L) / a)
  const lambda = 0.5 * a               // s/t²（m/s²），即「恒量」
  const vEnd = a * tTotal              // = √(2aL)
  const n = Math.floor(tTotal / MARK_DT + 1e-9)
  const marks = []
  for (let k = 0; k <= n; k++) {
    const t = k * MARK_DT
    marks.push({ k, t, s: 0.5 * a * t * t, v: a * t })
  }
  return { theta, sinT, a, L, tTotal, lambda, vEnd, markDt: MARK_DT, marks, n }
}

// 释放后经过真实时间 t（s）时的状态
export function stateAtIncline(run, t) {
  const tc = Math.min(Math.max(0, t), run.tTotal)
  return {
    t: tc,
    s: Math.min(run.L, 0.5 * run.a * tc * tc),
    v: run.a * tc,
    done: t >= run.tTotal - 1e-9,
  }
}

// 第 k 个等时标记的位置（m）
export function markS(run, k) {
  return 0.5 * run.a * (k * MARK_DT) * (k * MARK_DT)
}

// 相邻等时间隔内的位移（m）：第 k 段（k = 1,2,…）= s1·(2k−1)，即 1:3:5:7…
export function intervalDisp(run, k) {
  return markS(run, k) - markS(run, k - 1)
}

// Tab1 步骤③用：三倾角 λ = s/t² 与 sinθ（过原点直线，斜率 g/2）
export function inclinePoints(angles = TAB1_ANGLES) {
  return angles.map((th) => {
    const run = inclineRun(th)
    return { theta: th, sin: run.sinT, lambda: run.lambda, a: run.a, t: run.tTotal }
  })
}

// 步骤④：外推到 90° 自由落体
export const FREE_T = [0.2, 0.4, 0.6]
export function freeFallAt(t) {
  return { t, s: 0.5 * G * t * t, v: G * t }
}
export const G_CITIES = [
  { id: 'equator', name: '赤道海平面', g: 9.780 },
  { id: 'beijing', name: '北京', g: 9.801 },
]

// ───────────────────────── 记录 / 闸门 / 结论 ─────────────────────────
export function tubeRecordKey(mode) {
  return `tube|${mode}`
}
export function makeTubeRecord(fall) {
  return {
    key: tubeRecordKey(fall.mode),
    label: `牛顿管·${fall.vacuum ? '真空' : '有空气'}`,
    scheme: 'tube',
    mode: fall.mode,
    vacuum: fall.vacuum,
    aMetal: fall.aMetal,
    aFeather: fall.aFeather,
    tMetal: fall.tMetal,
    tFeather: fall.tFeather,
    dt: fall.dt,
    pKpa: fall.pKpa,
  }
}
export function inclineRecordKey(theta) {
  return `incline|${theta}`
}
export function makeInclineRecord(run) {
  return {
    key: inclineRecordKey(run.theta),
    label: `斜面 θ = ${run.theta}°`,
    scheme: 'incline',
    theta: run.theta,
    sinT: run.sinT,
    a: run.a,
    tTotal: run.tTotal,
    lambda: run.lambda,
    vEnd: run.vEnd,
    L: run.L,
  }
}

// 追加一条记录：同 key 拒绝
export function addGalileoRecord(records, rec) {
  if (!rec || !rec.key) return { ok: false, records, rec: null, reason: '没有可记录的数据' }
  if (records.some((r) => r.key === rec.key)) {
    return { ok: false, records, rec: null, reason: `${rec.label || rec.key} 已经记录过了` }
  }
  return { ok: true, records: [...records, rec], rec, reason: '' }
}

export function galileoStats(records) {
  const list = Array.isArray(records) ? records : []
  const tubeAir = list.find((r) => r.scheme === 'tube' && r.mode === 'air') || null
  const tubeVacuum = list.find((r) => r.scheme === 'tube' && r.mode === 'vacuum') || null
  const angles = [...new Set(list.filter((r) => r.scheme === 'incline').map((r) => r.theta))].sort((a, b) => a - b)
  const tubeDone = !!tubeAir && !!tubeVacuum
  const inclineDone = angles.length >= GATE_MIN_ANGLES
  return {
    total: list.length,
    tubeAir, tubeVacuum, tubeDone,
    angles, inclineCount: angles.length, inclineDone,
    done: tubeDone && inclineDone,
  }
}

export function concludeGalileo(records) {
  const st = galileoStats(records)
  const missing = []
  if (!st.tubeAir) missing.push('牛顿管·有空气 1 组')
  if (!st.tubeVacuum) missing.push('牛顿管·抽成真空 1 组')
  if (!st.inclineDone) missing.push(`斜面 ≥ ${GATE_MIN_ANGLES} 个不同倾角（已有 ${st.inclineCount} 个）`)
  let msg
  if (st.done) {
    const lam = st.angles.map((th) => {
      const run = inclineRun(th)
      return `${th}° 时 s/t² = ${run.lambda.toFixed(3)}`
    })
    msg = `达标：有空气羽毛落后 Δt = ${st.tubeAir.dt.toFixed(3)} s，抽成真空后同时落地 Δt = ${fmtDelta(st.tubeVacuum.dt)} s；斜面 ${lam.join('、')}（同一倾角 s/t² 不变 → s ∝ t²；λ 随 sinθ 成正比 → a = g sinθ）→ 自由落体是初速度为 0 的匀加速直线运动，a = g = 9.8 m/s²（共 ${st.total} 组记录）`
  } else {
    msg = `还不能下结论：还差 ${missing.join('、')}`
  }
  return { ...st, missing, msg }
}