/**
 * circularMotionModel.js — 圆周运动与向心力（向量关系 + 向心力演示器 · 控制变量法）物理口径唯一来源
 *
 * 主线（人教版必修二 第六章 2《向心力》图 6.2-4 向心力演示器）：
 *  左（长槽）球 A 由手柄直接驱动，角速度恒 ω_A = OMEGA_HANDLE = 6 rad/s；
 *  右（短槽）球 B 与左塔轮用皮带相连：皮带线速度相等 → ω_B = ω_A × (R_左 / R_右)。
 *  三档皮带（左塔轮半径 : 右塔轮半径）：
 *    'left2'  2 : 1（左大右小）→ ω_B = 12 rad/s
 *    'same'   1 : 1（同径）    → ω_B = 6  rad/s
 *    'right2' 1 : 2（左小右大）→ ω_B = 3  rad/s
 *  半径：短槽固定 r_B = R_SHORT = 0.06 m；长槽三孔 r_A ∈ {0.06, 0.12, 0.18} m。
 *  质量：钢球 0.050 kg / 铝球 0.025 kg（同径，质量比 2 : 1）。
 *  向心力 F = m ω² r = m v² / r；线速度 v = ω r；向心加速度 a = ω² r。
 *  标尺读数（红白等分格）：模型标定 1 格 = CELL_UNIT_N = 0.027 N（F₀ = 0.05×6²×0.06 = 0.108 N = 4 格）。
 *  全部组合：A 球 ≤ 12 格、B 球 ≤ 16 格 → 标尺量程 MAX_CELLS = 16 格覆盖所有读数。
 *
 *  三组控制变量（记录闸门，Tab2）：
 *    ω 组：mA = mB 且 r_A = 0.06（= r_B），三档皮带各 ≥ 1 组         → 格数比（B）1 : 4 : 16  （F ∝ ω²）
 *    r 组：同径 1:1 且 mA = mB，r_A ∈ {0.06, 0.12, 0.18} 各 ≥ 1 组   → 格数比（A）1 : 2 : 3    （F ∝ r）
 *    m 组：同径 1:1 且 r_A = 0.06，mA ≠ mB，(钢,铝) 与 (铝,钢) 各 ≥ 1 组 → 格数比 2 : 1       （F ∝ m）
 *    三组全达标 → F ∝ m、F ∝ r、F ∝ ω² → F = mω²r = mv²/r。
 *
 * 第 ① 步（演示：剪断细绳沿切线飞出）：光滑水平桌面细绳拴 0.05 kg 小球，r = 0.12 m、ω = 6 rad/s
 *   → v = ωr = 0.72 m/s，F = mω²r = 0.216 N，a = ω²r = 4.32 m/s²；t = 1.4 s（转到最右端、v 竖直向上）剪断细绳，
 *   向心力消失 → 小球沿切线方向做匀速直线运动（T = 0.9 s）。
 */

export const BALL_MASS = { steel: 0.05, alu: 0.025 } // kg（同径钢球 / 铝球，2 : 1）
export const BALL_KEYS = ['steel', 'alu']
export const BALL_NAME = { steel: '钢球 50 g', alu: '铝球 25 g' }
export const BALL_SHORT = { steel: '钢', alu: '铝' }

export const OMEGA_HANDLE = 6 // rad/s 左（长槽）角速度 ω_A = 手柄转速（≈0.95 r/s）
export const R_SHORT = 0.06 // m 短槽固定半径 r_B
export const R_LONG_LEVELS = [0.06, 0.12, 0.18] // m 长槽三孔 1× / 2× / 3×
export const R_DEFAULT = 0.06

export const TOWER_GEARS = [
  { id: 'left2', label: '左 2 : 右 1（左大右小）', short: '2 : 1', omegaB: 12, ratioTxt: '左塔轮半径 : 右塔轮半径 = 2 : 1 → ω_B = 2ω_A = 12 rad/s' },
  { id: 'same', label: '左 1 : 右 1（同径）', short: '1 : 1', omegaB: 6, ratioTxt: '同径塔轮 1 : 1 → ω_B = ω_A = 6 rad/s' },
  { id: 'right2', label: '左 1 : 右 2（左小右大）', short: '1 : 2', omegaB: 3, ratioTxt: '左塔轮半径 : 右塔轮半径 = 1 : 2 → ω_B = ω_A/2 = 3 rad/s' },
]
export const GEAR_IDS = TOWER_GEARS.map((g) => g.id)
export const GEAR_DEFAULT = 'same'

export const CELL_UNIT_N = 0.027 // N/格（模型标定：1 格 = 0.027 N，非仪器实测）
export const MAX_CELLS = 16 // 标尺量程 0–16 格

export const T_SPINUP = 0.6 // s 起转（平滑升速）
export const T_HOLD = 1.0 // s 稳定读数
export const T_DEMO = T_SPINUP + T_HOLD // 1.6 s

const clamp = (x, a, b) => Math.min(b, Math.max(a, x))

/* ================================================================== */
/* 基础公式（唯一入口）                                                 */
/* ================================================================== */
/** 向心力 F = m ω² r（N） */
export function centripetal({ m, r, omega }) { return m * omega * omega * r }
/** 线速度 v = ω r（m/s） */
export function linearSpeed(r, omega) { return r * omega }
/** 向心加速度 a = ω² r（m/s²） */
export function centripetalAccel(r, omega) { return omega * omega * r }
/** 标尺格数 = F / CELL_UNIT_N（格） */
export function cellsOf(F) { return F / CELL_UNIT_N }
/** 格数显示：整格 → 整数；半格 → 一位小数 */
export function fmtCells(c) {
  if (Math.abs(c - Math.round(c)) < 1e-6) return String(Math.round(c))
  return (Math.round(c * 10) / 10).toFixed(1)
}

/** 皮带档位信息：ω_A 恒 OMEGA_HANDLE，ω_B 由塔轮半径比决定 */
export function gearInfo(gearId) {
  const g = TOWER_GEARS.find((x) => x.id === gearId) || TOWER_GEARS[1]
  return { id: g.id, label: g.label, short: g.short, omegaA: OMEGA_HANDLE, omegaB: g.omegaB, ratioTxt: g.ratioTxt }
}

/* ================================================================== */
/* 向心力演示器 · 一次运行                                              */
/* ================================================================== */
export function simulateDemo({ gear = GEAR_DEFAULT, mAKey = 'steel', mBKey = 'steel', rA = R_DEFAULT } = {}) {
  const g = gearInfo(gear)
  const kA = BALL_MASS[mAKey] ? mAKey : 'steel'
  const kB = BALL_MASS[mBKey] ? mBKey : 'steel'
  const mA = BALL_MASS[kA]
  const mB = BALL_MASS[kB]
  const rAc = clamp(Number(rA) || R_DEFAULT, R_LONG_LEVELS[0], R_LONG_LEVELS[R_LONG_LEVELS.length - 1])
  const omegaA = g.omegaA
  const omegaB = g.omegaB
  const FA = centripetal({ m: mA, r: rAc, omega: omegaA })
  const FB = centripetal({ m: mB, r: R_SHORT, omega: omegaB })
  return {
    mode: 'demo', gear: g.id, gearShort: g.short, gearLabel: g.label,
    mAKey: kA, mBKey: kB, mA, mB, rA: rAc, rB: R_SHORT,
    omegaA, omegaB,
    vA: linearSpeed(rAc, omegaA), vB: linearSpeed(R_SHORT, omegaB),
    aA: centripetalAccel(rAc, omegaA), aB: centripetalAccel(R_SHORT, omegaB),
    FA, FB, cellsA: cellsOf(FA), cellsB: cellsOf(FB),
    tSpinup: T_SPINUP, tFinish: T_DEMO,
  }
}

/**
 * 任意时刻状态：起转 0.6 s 内 e = u²(3−2u) 平滑升速（F ∝ e²），角度用解析积分保证连续。
 * 返回 omegaA/omegaB、angA/angB（累计转角 rad）、FA/FB（N）、cellsA/cellsB（格）。
 */
export function stateAtDemo(run, tRaw) {
  const t = clamp(tRaw, 0, run.tFinish)
  let e
  let ph // ∫₀ᵗ e dt′（s）
  if (t < run.tSpinup) {
    const u = t / run.tSpinup
    e = u * u * (3 - 2 * u)
    ph = run.tSpinup * (u * u * u - (u * u * u * u) / 2)
  } else {
    e = 1
    ph = t - run.tSpinup / 2
  }
  const omegaA = run.omegaA * e
  const omegaB = run.omegaB * e
  const FA = centripetal({ m: run.mA, r: run.rA, omega: omegaA })
  const FB = centripetal({ m: run.mB, r: run.rB, omega: omegaB })
  const phase = t < run.tSpinup ? 'spinup' : t < run.tFinish ? 'steady' : 'done'
  return {
    t, phase, e,
    omegaA, omegaB, angA: run.omegaA * ph, angB: run.omegaB * ph,
    vA: run.rA * omegaA, vB: run.rB * omegaB,
    aA: run.rA * omegaA * omegaA, aB: run.rB * omegaB * omegaB,
    FA, FB, cellsA: cellsOf(FA), cellsB: cellsOf(FB),
  }
}

/* ================================================================== */
/* 第 ① 步：细绳拴小球 → 剪断沿切线飞出                                  */
/* ================================================================== */
export const CUT_M = 0.05 // kg
export const CUT_R = 0.12 // m
export const CUT_OMEGA = 6 // rad/s
export const CUT_T_CUT = 1.4 // s 剪断时刻（转到最右端，v 竖直向上）
export const CUT_T_FLY = 0.9 // s 飞出演示时长
export const CUT_T_TOTAL = CUT_T_CUT + CUT_T_FLY // 2.3 s
export const CUT_V = CUT_R * CUT_OMEGA // 0.72 m/s
export const CUT_F = CUT_M * CUT_OMEGA * CUT_OMEGA * CUT_R // 0.216 N
export const CUT_A = CUT_OMEGA * CUT_OMEGA * CUT_R // 4.32 m/s²

export function simulateCut({ m = CUT_M, r = CUT_R, omega = CUT_OMEGA } = {}) {
  return {
    mode: 'cut', m, r, omega,
    v: linearSpeed(r, omega), a: centripetalAccel(r, omega), F: centripetal({ m, r, omega }),
    tCut: CUT_T_CUT, tFly: CUT_T_FLY, tFinish: CUT_T_TOTAL,
  }
}

/**
 * 平面坐标：圆心 (0,0)，x 向右、y 向上（数学坐标，画布再翻转 y）。
 * t < tCut：θ = ω(t − tCut)（t = tCut 时 θ = 0 → 位于 (r, 0)，速度 (0, +v) 竖直向上）。
 * t ≥ tCut：向心力消失 → 沿切线匀速直线：x = r，y = v (t − tCut)。
 */
export function stateAtCut(run, tRaw) {
  const t = clamp(tRaw, 0, run.tFinish)
  const { r, omega, v } = run
  if (t < run.tCut) {
    const th = omega * (t - run.tCut)
    const x = r * Math.cos(th)
    const y = r * Math.sin(th)
    return {
      phase: 'spin', x, y, theta: th, vx: -v * Math.sin(th), vy: v * Math.cos(th),
      v, F: run.F, omega, tension: true, flyDist: 0,
    }
  }
  const tau = t - run.tCut
  return {
    phase: t >= run.tFinish ? 'done' : 'fly', x: r, y: v * tau, theta: 0, vx: 0, vy: v,
    v, F: 0, omega: 0, tension: false, flyDist: v * tau,
  }
}

/* ================================================================== */
/* 记录 / 统计 / 结论闸门（Tab2）                                        */
/* ================================================================== */
export function demoRecordKey(r) {
  return `${r.gear}|${r.mAKey}|${r.mBKey}|${Number(r.rA).toFixed(2)}`
}

/** 记录对象：渲染用到的每个字段都存全（key / 参数 / 派生量 / 格数） */
export function makeDemoRecord(run) {
  return {
    key: demoRecordKey(run),
    gear: run.gear, gearShort: run.gearShort, gearLabel: run.gearLabel,
    mAKey: run.mAKey, mBKey: run.mBKey, mA: run.mA, mB: run.mB,
    rA: run.rA, rB: run.rB,
    omegaA: run.omegaA, omegaB: run.omegaB,
    vA: run.vA, vB: run.vB, aA: run.aA, aB: run.aB,
    FA: run.FA, FB: run.FB, cellsA: run.cellsA, cellsB: run.cellsB,
  }
}

/** 追加一组记录：同参数（key 相同）不重复记录 */
export function addDemoRecord(records, run) {
  const rec = makeDemoRecord(run)
  if (records.some((x) => x.key === rec.key)) {
    return { ok: false, records, rec, reason: '这组参数已经记过了（同参数只记一次），换一个条件再测。' }
  }
  return { ok: true, records: [...records, rec], rec, reason: '' }
}

const near = (a, b) => Math.abs(a - b) < 1e-9

/**
 * 三组统计：
 *  ω 组（omegaSets / gearCount）：mA = mB 且 r_A = r_B = 0.06 的记录，皮带档位去重
 *  r 组（radiusSets / radiusCount）：同径 1:1 且 mA = mB 的记录，r_A 去重
 *  m 组（massSets / massCount）：同径 1:1 且 r_A = 0.06 且 mA ≠ mB 的记录，(mA,mB) 去重
 */
export function circularStats(records) {
  const list = Array.isArray(records) ? records : []
  const gearSet = new Set()
  const rSet = new Set()
  const massSet = new Set()
  let equalChecks = 0
  let equalOk = 0
  list.forEach((r) => {
    if (near(r.mA, r.mB) && near(r.rA, R_SHORT)) gearSet.add(r.gear)
    if (r.gear === 'same' && near(r.mA, r.mB)) rSet.add(Number(r.rA).toFixed(2))
    if (r.gear === 'same' && near(r.rA, R_SHORT) && !near(r.mA, r.mB)) massSet.add(`${r.mAKey}|${r.mBKey}`)
  })
  return {
    total: list.length,
    gearCount: gearSet.size,
    radiusCount: rSet.size,
    massCount: massSet.size,
    omegaDone: gearSet.size >= 3,
    radiusDone: rSet.size >= 3,
    massDone: massSet.size >= 2,
    done: gearSet.size >= 3 && rSet.size >= 3 && massSet.size >= 2,
    equalChecks, equalOk,
  }
}

/** 结论闸门：三组全达标才 done；否则提示还缺哪组 */
export function concludeCircular(records) {
  const st = circularStats(records)
  if (st.done) {
    return {
      ...st,
      msg: `达标：F ∝ ω²（1 : 4 : 16 格）· F ∝ r（1 : 2 : 3 格）· F ∝ m（2 : 1 格）→ F = mω²r = mv²/r（共 ${st.total} 组记录）`,
    }
  }
  const miss = []
  if (!st.omegaDone) miss.push(`ω 组 ${st.gearCount}/3 档（同质量钢球、r_A = 0.06 m 下换三档皮带）`)
  if (!st.radiusDone) miss.push(`r 组 ${st.radiusCount}/3 孔（同径 1:1、同质量下换长槽三孔）`)
  if (!st.massDone) miss.push(`m 组 ${st.massCount}/2 组（同径 1:1、r_A = 0.06 m 下钢–铝与铝–钢互换）`)
  return { ...st, msg: `还不能下结论：还差 ${miss.join('；')}。` }
}

/** 化简比（格数 A : B；按半格整数化，避免 0.5 格时出现小数） */
export function cellsRatio(a, b) {
  const ia = Math.round(a * 2)
  const ib = Math.round(b * 2)
  if (ia <= 0 || ib <= 0) return '—'
  const gcd = (x, y) => (y === 0 ? x : gcd(y, x % y))
  const g = gcd(ia, ib)
  return `${ia / g} : ${ib / g}`
}