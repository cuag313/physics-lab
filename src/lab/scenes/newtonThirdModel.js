/**
 * newtonThirdModel.js — 牛顿第三定律（作用力与反作用力）物理口径唯一来源
 *
 * 三种实验方案（统一“一对相互作用力等大、反向、共线、同时”）：
 *  ① spring  弹簧测力计对拉：两个 0–5 N、分度值 0.2 N 的弹簧测力计挂钩勾在一起水平对拉（或 A 端固定只拉 B）。
 *            两表示数恒相等（读数按 0.2 N 分度取整）：F_A = F_B = F。
 *  ② carts   小车碰撞：光滑长轨上 A 车以 v0 撞静止的 B 车（缓冲弹簧片，接触时间 T_CONTACT 内
 *            相互作用力为半正弦脉冲 F(t) = F_peak·sin(πt/Δt)）。A、B 受到的撞击力时刻等大反向：
 *            F_BA(t) = −F_AB(t) = +F(t)（+x 为 A→B 方向，A 受 −F，B 受 +F）。碰后弹性碰撞：
 *            v_A' = (m_A−m_B)v0/(m_A+m_B)，v_B' = 2m_A·v0/(m_A+m_B)；冲量 J = m_A(v0−v_A') = F_peak·2Δt/π。
 *  ③ magnet  磁铁互吸/互斥（非接触）：两车各放一条形磁铁，磁极面间距 d，磁力 F(d) = k/d²；
 *            异名磁极相对（attract）相向加速、d 减小到接触（MAG_GAP_MIN）停止；
 *            同名磁极相对（repel）相背加速、d 增大到 MAG_REPEL_MAX 停止。
 *            两车受力时刻等大反向；质心不动：m_A·Δx_A + m_B·Δx_B = 0 → 位移比 s_A : s_B = m_B : m_A。
 *
 * 记录闸门（Tab2）：三种方案各至少 1 组记录，且每组都满足“等大反向”（|F_A + F_B| ≈ 0）。
 */
export const G = 9.8

/* ---- 方案① 弹簧测力计对拉 ---- */
export const DYN_RANGE = 5 // N
export const DYN_DIV = 0.2 // N（每 1 N 分 5 小格）
export const PULL_MIN = 0.4
export const PULL_MAX = 4.0
export const PULL_STEP = 0.2
export const PULL_DEFAULT = 1.6
export const PULL_LEVELS = [0.8, 1.6, 2.4, 3.2] // Tab1 ② 四连发
export const SPRING_T_PULL = 0.55 // s 均匀加力到 F
export const SPRING_T_HOLD = 0.45 // s 稳定读数
export const SPRING_T_TOTAL = SPRING_T_PULL + SPRING_T_HOLD

/* ---- 方案② 小车碰撞 ---- */
export const CART_BODY = 0.075 // m 车体长 75 mm（实物 100×80×40 mm，含缓冲弹簧片共 100 mm）
export const BUMPER_L = 0.025 // m 缓冲弹簧片自然长度 25 mm（最大压缩约 20 mm，不压穿）
export const CART_L = CART_BODY + BUMPER_L // m 接触判定距离 100 mm
export const TRACK_LEN = 1.2 // m 光滑长轨
export const X_A0 = 0.16 // m A 车中心初始位置（左）
export const X_B0 = 0.62 // m B 车中心初始位置（右）
export const CART_M_LEVELS = [0.2, 0.4] // kg
export const V_LEVELS = [0.4, 0.6, 0.8] // m/s
export const CART_M_DEFAULT = 0.2
export const V_DEFAULT = 0.6
export const T_CONTACT = 0.08 // s 接触时间（缓冲弹簧片压缩-恢复）
export const POST_T = 0.45 // s 碰后演示

/* ---- 方案③ 磁铁互吸 / 互斥 ---- */
export const MAG_D0_ATTRACT = [0.08, 0.12] // m 异名磁极相对初始磁极面间距
export const MAG_D0_REPEL = 0.04 // m 同名磁极相对初始磁极面间距
export const MAG_D0_DEFAULT = 0.12
export const MAG_HALF = 0.025 // m 条形磁铁半长（磁铁长 50 mm，居中放在 100 mm 小车上）
export const MAG_GAP_MIN = 0.025 // m 吸到接触时的磁极面间距（= 车体刚好相碰：磁极端面比车体端面内收 12.5 mm）
export const MAG_REPEL_MAX = 0.20 // m 排斥分开到此间距停止
export const MAG_K = 0.0006 // N·m²：F = MAG_K / d²
export const MAG_XMID = 0.58 // m 两车系统中点在轨道上的位置
export const MAG_DT = 0.0002 // s 积分步长
export const MAG_SAMPLE_EVERY = 20 // 每 20 步取一个样本（0.004 s）
export const MAG_SLOW = 0.5 // 演示慢动倍率（Tab1/Tab2 共用）：真实 0.5 s 的相吸过程演示用 1 s

const clamp = (x, a, b) => Math.min(b, Math.max(a, x))

/** 按分度值 0.2 N 取整（1 位小数，消除浮点尾巴） */
export function roundDiv(F) {
  const v = Math.round(F / DYN_DIV) * DYN_DIV
  return Number(v.toFixed(1))
}

/* ================================================================== */
/* 方案① 弹簧测力计对拉                                                */
/* ================================================================== */
export function simulateSpring({ F = PULL_DEFAULT, fixedA = false } = {}) {
  const Fc = clamp(roundDiv(F), PULL_MIN, PULL_MAX)
  const reading = roundDiv(Fc)
  return {
    mode: 'spring', F: Fc, reading, fixedA: !!fixedA,
    fA: reading, fB: reading, // 两表示数（N）
    tPull: SPRING_T_PULL, tHold: SPRING_T_HOLD, tFinish: SPRING_T_TOTAL,
  }
}

/** 状态：F 为当前实际拉力（0→F 平滑加载），读数按 0.2 N 分度取整 */
export function stateAtSpring(run, tRaw) {
  const t = clamp(tRaw, 0, run.tFinish)
  const u = clamp(t / run.tPull, 0, 1)
  const e = u * u * (3 - 2 * u)
  const F = run.F * e
  const r = roundDiv(F)
  return { phase: t >= run.tFinish ? 'done' : u < 1 ? 'pull' : 'hold', F, fA: r, fB: r, u }
}

/* ================================================================== */
/* 方案② 小车碰撞（弹性，缓冲弹簧片）                                    */
/* ================================================================== */
export function simulateCarts({ mA = CART_M_DEFAULT, mB = CART_M_DEFAULT, v0 = V_DEFAULT } = {}) {
  const gap0 = X_B0 - X_A0 - CART_L
  const tCol = gap0 / v0
  const vA1 = ((mA - mB) * v0) / (mA + mB)
  const vB1 = (2 * mA * v0) / (mA + mB)
  const J = mA * (v0 - vA1) // N·s
  const Fpeak = (Math.PI * J) / (2 * T_CONTACT)
  const tFinish = tCol + T_CONTACT + POST_T
  return {
    mode: 'carts', mA, mB, v0, gap0, tCol, tContact: T_CONTACT, tFinish,
    vA0: v0, vB0: 0, vA1, vB1, J, Fpeak,
    dpA: mA * (vA1 - v0), dpB: mB * vB1,
    p0: mA * v0, p1: mA * vA1 + mB * vB1,
  }
}

/** 任意时刻：xA/xB 为车中心（m），vA/vB（m/s），F 为相互作用力大小（N），fA/fB 为带符号的力（+x 向右） */
export function stateAtCarts(run, tRaw) {
  const t = clamp(tRaw, 0, run.tFinish)
  const { tCol, tContact: dt, Fpeak, mA, mB, v0 } = run
  const A = (Fpeak * dt) / Math.PI
  if (t < tCol) {
    return { phase: 'before', xA: X_A0 + v0 * t, xB: X_B0, vA: v0, vB: 0, F: 0, fA: 0, fB: 0 }
  }
  if (t < tCol + dt) {
    const tc = t - tCol
    const g = 1 - Math.cos((Math.PI * tc) / dt)
    const h = tc - (dt / Math.PI) * Math.sin((Math.PI * tc) / dt)
    const F = Fpeak * Math.sin((Math.PI * tc) / dt)
    return {
      phase: 'contact',
      xA: X_A0 + v0 * t - (A / mA) * h,
      xB: X_B0 + (A / mB) * h,
      vA: v0 - (A / mA) * g,
      vB: (A / mB) * g,
      F, fA: -F, fB: F,
    }
  }
  const te = t - tCol - dt
  const xAe = X_A0 + v0 * (tCol + dt) - (A / mA) * dt
  const xBe = X_B0 + (A / mB) * dt
  return {
    phase: t >= run.tFinish - 1e-12 ? 'done' : 'after',
    xA: xAe + run.vA1 * te, xB: xBe + run.vB1 * te,
    vA: run.vA1, vB: run.vB1, F: 0, fA: 0, fB: 0,
  }
}

/* ================================================================== */
/* 方案③ 磁铁互吸 / 互斥（非接触，数值积分 + 采样）                       */
/* ================================================================== */
export function simulateMagnets({ mA = CART_M_DEFAULT, mB = CART_M_DEFAULT, d0 = MAG_D0_DEFAULT, polarity = 'attract' } = {}) {
  const pol = polarity === 'repel' ? 'repel' : 'attract'
  const D0 = pol === 'attract' ? clamp(d0, 0.06, 0.16) : MAG_D0_REPEL
  const mu = (mA * mB) / (mA + mB)
  const dt = MAG_DT
  let d = D0
  let v = 0 // dd/dt（吸引为负、排斥为正）
  let t = 0
  const ts = [0]; const ds = [D0]; const Fs = [MAG_K / (D0 * D0)]; const vs = [0]
  const TMAX = 8
  let step = 0
  const accel = (dd) => {
    const f = MAG_K / (dd * dd)
    return (pol === 'attract' ? -f : f) / mu
  }
  while (t < TMAX) {
    // velocity Verlet
    const a = accel(d)
    d += v * dt + 0.5 * a * dt * dt
    const vHalf = v + 0.5 * a * dt
    // 边界（吸到接触 / 斥到设定间距）视为撞击挡块，立即停止
    if (pol === 'attract' && d <= MAG_GAP_MIN) { d = MAG_GAP_MIN; t += dt; break }
    if (pol === 'repel' && d >= MAG_REPEL_MAX) { d = MAG_REPEL_MAX; t += dt; break }
    const a2 = accel(d)
    v = vHalf + 0.5 * a2 * dt
    t += dt
    step += 1
    if (step % MAG_SAMPLE_EVERY === 0) {
      ts.push(t); ds.push(d); Fs.push(MAG_K / (d * d)); vs.push(v)
    }
  }
  // 末点（若最后一个采样未到结束时刻，补一个精确末点）
  if (ts[ts.length - 1] < t - 1e-9) {
    ts.push(t); ds.push(d); Fs.push(MAG_K / (d * d)); vs.push(v)
  }
  const M = mA + mB
  const xMid = MAG_XMID
  // 磁极面（A 磁铁右端面 / B 磁铁左端面）间距 = d ⇒ 两车中心距 = 2·MAG_HALF + d
  const xA = ds.map((dd) => xMid - (2 * MAG_HALF + dd) / 2)
  const xB = ds.map((dd) => xMid + (2 * MAG_HALF + dd) / 2)
  const vAs = vs.map((vv) => -(mB / M) * vv)
  const vBs = vs.map((vv) => (mA / M) * vv)
  const ddTotal = Math.abs(ds[ds.length - 1] - D0)
  const sA = (mB / M) * ddTotal
  const sB = (mA / M) * ddTotal
  const F0 = Fs[0]
  const Fpeak = Math.max(...Fs)
  const tFinish = ts[ts.length - 1]
  return {
    mode: 'magnet', mA, mB, d0: D0, polarity: pol,
    t: ts, d: ds, F: Fs, xA, xB, vA: vAs, vB: vBs,
    tFinish, F0, Fpeak, sA, sB, ddTotal,
    gapMin: MAG_GAP_MIN, repelMax: MAG_REPEL_MAX, k: MAG_K,
    vA_end: vAs[vAs.length - 1], vB_end: vBs[vBs.length - 1],
  }
}

/** 磁铁方案任意时刻（线性插值） */
export function stateAtMagnets(run, tRaw) {
  const t = clamp(tRaw, 0, run.tFinish)
  const ts = run.t
  const n = ts.length
  if (t <= ts[0]) return sampleAt(run, 0)
  if (t >= ts[n - 1]) {
    const endPhase = run.polarity === 'attract' ? 'contact' : 'repelEnd'
    return { ...sampleAt(run, n - 1), phase: endPhase }
  }
  const dtS = ts[1] - ts[0]
  const fi = t / dtS
  const i = Math.min(n - 2, Math.floor(fi))
  const u = fi - i
  const a = sampleAt(run, i)
  const b = sampleAt(run, i + 1)
  const lerp = (p, q) => p + (q - p) * u
  let phase = 'run'
  if (run.polarity === 'attract' && t >= run.tFinish - dtS) phase = 'contact'
  if (run.polarity === 'repel' && t >= run.tFinish - dtS) phase = 'repelEnd'
  const Fm = lerp(a.F, b.F)
  const att = run.polarity === 'attract'
  return {
    phase,
    xA: lerp(a.xA, b.xA), xB: lerp(a.xB, b.xB), vA: lerp(a.vA, b.vA), vB: lerp(a.vB, b.vB),
    d: lerp(a.d, b.d), F: Fm, fA: att ? Fm : -Fm, fB: att ? -Fm : Fm,
  }
}

function sampleAt(run, i) {
  const F = run.F[i]
  return {
    phase: 'run', xA: run.xA[i], xB: run.xB[i], vA: run.vA[i], vB: run.vB[i], d: run.d[i],
    F, // 吸引力：A 受向右 +F，B 受向左 −F；排斥力：A 受向左 −F，B 受向右 +F
    fA: run.polarity === 'attract' ? F : -F,
    fB: run.polarity === 'attract' ? -F : F,
  }
}

/* ================================================================== */
/* 记录表与结论闸门                                                    */
/* ================================================================== */
export function thirdRecordKey(r) {
  if (r.mode === 'spring') return `spring|${r.F.toFixed(1)}|${r.fixedA ? 1 : 0}`
  if (r.mode === 'carts') return `carts|${r.mA.toFixed(1)}|${r.mB.toFixed(1)}|${r.v0.toFixed(1)}`
  return `magnet|${r.polarity}|${r.mA.toFixed(1)}|${r.mB.toFixed(1)}|${r.d0.toFixed(2)}`
}

export function addThirdRecord(records, run) {
  if (!run) return { ok: false, reason: '还没有运行结果：先运行一次。', records }
  const key = thirdRecordKey(run)
  if (records.some((r) => r.key === key)) {
    return { ok: false, reason: '这组参数已经记录过了，换一组参数再测。', records }
  }
  let rec
  if (run.mode === 'spring') {
    rec = { key, mode: 'spring', F: run.F, fixedA: run.fixedA, fA: run.fA, fB: run.fB, equalOk: Math.abs(run.fA - run.fB) < 1e-9 }
  } else if (run.mode === 'carts') {
    rec = {
      key, mode: 'carts', mA: run.mA, mB: run.mB, v0: run.v0, vA1: run.vA1, vB1: run.vB1,
      Fpeak: run.Fpeak, J: run.J, tCol: run.tCol, tFinish: run.tFinish,
      fA: -run.Fpeak, fB: run.Fpeak, equalOk: run.Fpeak > 0 && Math.abs(run.dpA + run.dpB) < 1e-9,
    }
  } else {
    rec = {
      key, mode: 'magnet', polarity: run.polarity, mA: run.mA, mB: run.mB, d0: run.d0,
      F0: run.F0, Fpeak: run.Fpeak, sA: run.sA, sB: run.sB, tFinish: run.tFinish,
      fA: run.polarity === 'attract' ? run.Fpeak : -run.Fpeak, fB: run.polarity === 'attract' ? -run.Fpeak : run.Fpeak,
      equalOk: Math.abs(run.sA * run.mA - run.sB * run.mB) < 1e-6,
    }
  }
  return { ok: true, records: [...records, rec], rec }
}

export function thirdStats(records) {
  const sp = records.filter((r) => r.mode === 'spring')
  const ca = records.filter((r) => r.mode === 'carts')
  const mg = records.filter((r) => r.mode === 'magnet')
  const equalOk = records.length > 0 && records.every((r) => r.equalOk)
  return { spring: sp.length, carts: ca.length, magnet: mg.length, total: records.length, equalOk }
}

export function concludeThird(records) {
  const g = thirdStats(records)
  const miss = []
  if (g.spring < 1) miss.push('弹簧测力计对拉（方案①）至少测 1 组')
  if (g.carts < 1) miss.push('小车碰撞（方案②）至少测 1 组')
  if (g.magnet < 1) miss.push('磁铁互吸/互斥（方案③）至少测 1 组')
  if (records.length > 0 && !g.equalOk) miss.push('有记录不满足「等大反向」')
  const done = miss.length === 0
  const msg = done
    ? `达标：三种方案都验证了相互作用力等大、反向、共线、同时（弹簧对拉 ${g.spring} 组、小车碰撞 ${g.carts} 组、磁铁 ${g.magnet} 组）`
    : miss.join('；')
  return { ...g, done, msg }
}