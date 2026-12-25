/**
 * meterConversionModel — 高中「电表改装与校准」的唯一物理口径
 *
 * 这一项的旧实现把电流写成 `0.15 + (Ifs − 0.15)·ratio` 的线性插值，
 * 等于假设「3 V 电源 + 20 Ω 滑变，滑片拧到 0 Ω 恰好满偏」——这个假设物理上不存在：
 * 0.6 A 档满偏要 3/0.6 = 5 Ω 总阻，滑片拧到 0 Ω 时总阻只剩 0.27 Ω，电流约 11 A，表早烧了。
 * 所以本文件一律**真解算**：I = E /（r + R滑 + R标准表 + R改装表），U 走分压器。
 *
 * 表头口径（J0407 / J0408 教学表量级）：
 *   Ig = 1.0 mA、Rg = 100 Ω ⇒ Ug = Ig·Rg = 0.100 V
 *   改装电流表：Rs = Rg/(n−1)，n = Ifs/Ig ⇒ 改装后内阻 RA = Rs∥Rg = Rg/n
 *   改装电压表：Rf = U/Ig − Rg      ⇒ 改装后内阻 RV = Rg + Rf = U/Ig
 *
 * 校准台（与实验室真实做法一致）：
 *   电流表台：电池组 3 V → 开关 → 滑变（限流，一上一下）→ 改装表 → 标准表 → 回电池
 *   电压表台：学生电源 6 V → 开关 → 滑变（分压，三端）→ 红/黑两条公共轨 → 两只电压表并联
 *   为什么电压表台用 6 V：3 V 档要校到满偏 3 V，电源必须高于 3 V；本台 6 V 可调到 0~3 V。
 *   15 V 档本台校不了（需 15 V 电源），只在文案里给算式 Rf = 15/1 mA − 100 Ω = 14.9 kΩ。
 */

export const IG = 1.0e-3          // 表头满偏电流 1.0 mA
export const RG = 100             // 表头内阻 100 Ω
export const UG = IG * RG         // 表头满偏电压 0.100 V

export const E_AMP = 3.0          // 电流表台：电池组 3 V
export const E_VOLT = 6.0         // 电压表台：学生电源 6 V
export const R_IN = 0.1           // 电源内阻
export const RHEO_MAX = 20        // 本台滑动变阻器 20 Ω 2 A
export const R_STD = 0.05         // 标准表内阻（比被检表小一档，视为真值）

/** 可校量程：只给本台真能校到的档位 */
export const A_SET = [0.6, 3]     // 电流表 0.6 A / 3 A
export const V_SET = [1, 3]       // 电压表 1 V / 3 V（15 V 档需 15 V 电源，本台不提供）

/** 分流电阻（改装电流表） */
export const RsFor = (Ifs) => RG / (Ifs / IG - 1)
/** 分压电阻（改装电压表） */
export const RfFor = (Ufs) => Ufs / IG - RG
/** 改装后电流表内阻 = Rs∥Rg = Rg/n */
export const RconvAmp = (Ifs) => 1 / (1 / RsFor(Ifs) + 1 / RG)
/** 改装后电压表内阻 = Rg + Rf = U/Ig */
export const RconvVolt = (Ufs) => RG + RfFor(Ufs)

/**
 * 电流表校准回路（限流串联）。
 * @param {object} o
 * @param {number} o.Ifs   改装表量程 A
 * @param {number} o.rr    滑变接入电阻 Ω（0 ~ RHEO_MAX）
 * @param {number} o.epsPct 分流电阻相对偏差 %（Rs 实际 = Rs·(1+ε)）
 * @param {boolean} o.closed 开关是否闭合
 */
export function ampCircuit({ Ifs, rr, epsPct = 0, closed = true }) {
  const Rs = RsFor(Ifs)
  const RsAct = Rs * (1 + epsPct / 100)
  const Rconv = 1 / (1 / RsAct + 1 / RG)       // 改装表内阻（按实际 Rs 算）
  const Rtot = R_IN + rr + R_STD + Rconv
  const I = closed ? E_AMP / Rtot : 0           // 标准表读数 = 回路电流
  const Ig = I * (RsAct / (RsAct + RG))         // 流过表头的那一份
  const frac = Ig / IG                          // 指针位置（1 = 满偏）
  const read = frac * Ifs                       // 改装表读数
  const errPct = I > 1e-9 ? ((read - I) / I) * 100 : 0
  return {
    mode: 'amp', Ifs, rr, epsPct, closed,
    Rs, RsAct, Rconv, Rtot, I, Ig, frac, read, errPct,
    over: frac > 1.05,                            // 超量程（指针打表）
  }
}

/** 分压器：滑片以下（接入段）电阻为 Rp 时，负载 RV 上的电压 */
function dividerU(E, Rp, Rload) {
  const par = (Rp * Rload) / (Rp + Rload)
  return (E * par) / (R_IN + (RHEO_MAX - Rp) + par)
}

/** 反解：要让负载上得到 target 电压，滑片接入段应是多大（二分法，单调增） */
export function rpForVolt(target, Rload, E = E_VOLT) {
  if (target <= 0) return 0
  let lo = 0
  let hi = RHEO_MAX
  if (dividerU(E, hi, Rload) < target) return hi
  for (let i = 0; i < 60; i += 1) {
    const mid = (lo + hi) / 2
    if (dividerU(E, mid, Rload) < target) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

/**
 * 电压表校准回路（滑变接成分压器，改装表 ∥ 标准表 并在滑片与负极之间）。
 * @param {object} o
 * @param {number} o.Ufs   改装表量程 V
 * @param {number} o.rr    滑片接入段电阻 Ω（0 ~ RHEO_MAX）
 * @param {number} o.epsPct 分压电阻相对偏差 %
 * @param {boolean} o.closed
 */
export function voltCircuit({ Ufs, rr, epsPct = 0, closed = true }) {
  const Rf = RfFor(Ufs)
  const RfAct = Rf * (1 + epsPct / 100)
  const RVconv = RG + RfAct                     // 改装表内阻（按实际 Rf）
  const RVstd = RconvVolt(Ufs) * 1.02           // 标准表内阻略高（更理想）
  const Rload = (RVconv * RVstd) / (RVconv + RVstd)
  const U = closed ? dividerU(E_VOLT, rr, Rload) : 0   // 两只表两端的真实电压
  const Ig = U / RVconv
  const frac = Ig / IG
  const read = frac * Ufs
  const errPct = U > 1e-9 ? ((read - U) / U) * 100 : 0
  return {
    mode: 'volt', Ufs, rr, epsPct, closed,
    Rf, RfAct, Rconv: RVconv, Rload, U, Ig, frac, read, errPct,
    over: frac > 1.05,
  }
}

/** 按模式取回路状态 */
export function circuit(mode, o) {
  return mode === 'amp' ? ampCircuit(o) : voltCircuit(o)
}

/** 电流表台：滑变全程电流区间（用来告诉学生「本档能校到哪、什么时候会打表」） */
export function ampRange(Ifs) {
  const Rconv = RconvAmp(Ifs)
  const Imax = E_AMP / (R_IN + R_STD + Rconv)     // 滑片在 0 Ω
  const Imin = E_AMP / (R_IN + R_STD + Rconv + RHEO_MAX)
  return { Imax, Imin, overAtZero: Imax > Ifs * 1.05 }
}

/** 电流表台校准点：量程的 25% / 50% / 75% / 100%（都在 20 Ω 滑变可调范围内） */
export function ampPoints(Ifs) {
  const Rconv = RconvAmp(Ifs)
  return [0.25, 0.5, 0.75, 1].map((k) => {
    const I = Ifs * k
    const rr = Math.max(0, Math.min(RHEO_MAX, E_AMP / I - R_IN - R_STD - Rconv))
    return { I, rr }
  })
}

/** 电压表台校准点：量程的 20% / 40% / 60% / 80% / 100%（分压器反解滑片位置） */
export function voltPoints(Ufs) {
  const Rconv = RconvVolt(Ufs)
  const RVstd = Rconv * 1.02
  const Rload = (Rconv * RVstd) / (Rconv + RVstd)
  return [0.2, 0.4, 0.6, 0.8, 1].map((k) => {
    const U = Ufs * k
    return { U, rr: rpForVolt(U, Rload) }
  })
}

/** 由滑片「按整条轨的比例」换算接入段电阻（画面拖拽口径） */
export const rrOfRatio = (ratio) => Math.max(0, Math.min(1, ratio)) * RHEO_MAX

/** 偏差判定：|δ| ≤ 2.5% 合格 */
export const PASS_PCT = 2.5
export const isPass = (errPct) => Math.abs(errPct) <= PASS_PCT