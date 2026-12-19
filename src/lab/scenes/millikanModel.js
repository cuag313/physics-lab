/**
 * millikanModel.js — 「密立根油滴实验」物理模型（纯函数，可单测）
 *
 * 静态（平衡）法测油滴电荷：
 *   ① 调节平行极板间的电压 U，使选中的带电油滴静止（平衡）：
 *        mg = qE = q·U/d        →        q = m·g·d / U
 *      其中 m 为油滴的“有效质量”（已扣除空气浮力）：m = (ρ油 − ρ空)·(4/3)πr³
 *   ② 断开电场（U = 0），油滴受重力与空气黏滞阻力平衡，匀速下落：
 *        m·g = 6π·η·r·v_f   →   v_f = 2(ρ油 − ρ空)·g·r² / (9η)
 *      测出下落距离 l 与时间 t（v_f = l/t）即可反求半径：
 *        r = √( 9η·v_f / (2(ρ油 − ρ空)·g) )，   m = (4/3)πr³(ρ油 − ρ空)
 *   ③ 代入平衡式得 q = m·g·d / U；测多颗油滴发现 q 总是 e = 1.602×10⁻¹⁹ C 的整数倍：
 *        q = n·e（n = 1, 2, 3 …），e_i = q_i / n_i，多次平均 → 元电荷 e。
 *
 * 实验参数（教学示意，取自常见密立根油滴仪）：
 *   d = 5.00 mm（极板间距），η = 1.83×10⁻⁵ Pa·s（20 ℃ 空气黏度），
 *   ρ油 = 900 kg/m³，ρ空 = 1.20 kg/m³，g = 9.80 m/s²，U 可调 0–600 V（步进 0.5 V），
 *   计时下落距离 l = 1.00 mm。
 * 说明：本模型未计入极微小油滴（r ~ 1 μm）的坎宁安滑移修正，属理想化教学模型；
 *       油滴弛豫时间 m/(6πηr) ~ 10⁻⁶ s，远小于测量时间，故认为油滴瞬时达到匀速。
 */
export const E_CHARGE = 1.602176634e-19 // C，元电荷（现代精确值）
export const G = 9.80 // m/s²，重力加速度（教学取值）
export const ETA = 1.83e-5 // Pa·s，20 ℃ 空气黏度
export const RHO_OIL = 900 // kg/m³，油密度（钟表油类）
export const RHO_AIR = 1.20 // kg/m³，空气密度
export const RHO_EFF = RHO_OIL - RHO_AIR // kg/m³，有效密度（扣浮力）
export const D_PLATE = 5.00e-3 // m，极板间距 d
export const U_MIN = 0 // V
export const U_MAX = 600 // V
export const U_STEP = 0.5 // V，电压滑块步进
export const U_DEFAULT = 0 // V，装好器材后初始电压
export const U_BALANCE_TOL = 1.0 // V，|U − U_平衡| ≤ 1.0 V 判为“平衡”
export const L_FALL = 1.00e-3 // m，断电测速的计时下落距离 l（视场刻度 A → B）
export const TIME_SCALE = 8 // 实验台示意加速倍数：1 s 实时 = 8 s 实验计时

/** 使半径为 r、带电 e 的油滴平衡所需的“单位电荷平衡电压” U₁（n=1 时的 U_bal）反推半径 */
export function radiusForBalance(u1Volts) {
  const u = Number(u1Volts)
  if (!(u > 0)) return 0
  return Math.cbrt((3 * u * E_CHARGE) / (4 * Math.PI * RHO_EFF * G * D_PLATE))
}

/** 油滴有效质量 m = (ρ油 − ρ空)·(4/3)πr³（kg） */
export function oilMass(r) {
  return (4 / 3) * Math.PI * r * r * r * RHO_EFF
}

/** 极板间匀强电场 E = U/d（V/m） */
export function electricField(u) {
  return u / D_PLATE
}

/** 电场力大小 F = qE = qU/d（N） */
export function electricForce(q, u) {
  return (q * u) / D_PLATE
}

/** 重力（有效重力）大小 m·g（N） */
export function gravityForce(r) {
  return oilMass(r) * G
}

/** 斯托克斯黏滞阻力系数 6πηr（kg/s） */
export function stokesCoeff(r) {
  return 6 * Math.PI * ETA * r
}

/** 无电场（U = 0）时油滴匀速下落的收尾速度 v_f = mg/(6πηr) = 2(ρ油−ρ空)g r²/(9η)（m/s，正值） */
export function fallVelocity(r) {
  return gravityForce(r) / stokesCoeff(r)
}

/** 半径 r、带电量 n·e 的油滴平衡时所需电压 U_bal = m·g·d/(n·e)（V） */
export function balanceVoltage(r, n) {
  return (oilMass(r) * G * D_PLATE) / (n * E_CHARGE)
}

/** 油滴受到的合力（向上为正）：F合 = qU/d − mg（N） */
export function netForce(r, n, u) {
  return (n * E_CHARGE * u) / D_PLATE - oilMass(r) * G
}

/** 油滴在电压 U 下的收尾速度（向上为正，m/s）：F合/(6πηr)；U=0 时为 −v_f */
export function terminalVelocity(r, n, u) {
  return netForce(r, n, u) / stokesCoeff(r)
}

/** 电压偏离平衡电压的相对量 |U − U_bal| / U_bal */
export function imbalanceRatio(r, n, u) {
  const ub = balanceVoltage(r, n)
  return ub > 0 ? Math.abs(u - ub) / ub : 1
}

/** 是否达到平衡（|U − U_bal| ≤ tolVolts 伏） */
export function isBalanced(r, n, u, tolVolts = U_BALANCE_TOL) {
  return Math.abs(u - balanceVoltage(r, n)) <= tolVolts
}

/** 由平衡电压求油滴电荷 q = m·g·d/U（C）；U ≤ 0 返回 0 */
export function chargeFromBalance(r, u) {
  if (!(u > 0)) return 0
  return (oilMass(r) * G * D_PLATE) / u
}

/** 由匀速下落速度反求半径 r = √(9η·v_f / (2(ρ油−ρ空)g))（m） */
export function radiusFromFall(vf) {
  if (!(vf > 0)) return 0
  return Math.sqrt((9 * ETA * vf) / (2 * RHO_EFF * G))
}

/** 断电后匀速下落距离 l 所需时间 t = l/v_f（s） */
export function fallTime(r, l = L_FALL) {
  return l / fallVelocity(r)
}

/**
 * 一次完整测量（平衡 + 断电测下落）的数据处理：
 * 输入 { r, n?, uBalance, l?, tFall? }：
 *   - tFall 不给时按理论收尾速度算（tFall = l/v_f）
 *   - uBalance 为用户实际调到的平衡电压（可能因 0.5 V 步进而略偏离理论值）
 * 返回：v_f、由 v_f 反求的半径/质量、q = mgd/U、q/e、最接近的整数 n、单次元电荷 e_i = q/n、相对误差
 */
export function analyzeFall({ r, n = 0, uBalance, l = L_FALL, tFall }) {
  const t = tFall === undefined ? fallTime(r, l) : tFall
  const vf = l / t
  const rMeasured = radiusFromFall(vf)
  const massMeasured = oilMass(rMeasured)
  const charge = chargeFromBalance(rMeasured, uBalance)
  const ratio = charge / E_CHARGE
  const nNearest = ratio > 0 ? Math.max(1, Math.round(ratio)) : 0
  const elementMeasured = nNearest > 0 ? charge / nNearest : 0
  const relError = (elementMeasured - E_CHARGE) / E_CHARGE
  const uTheory = balanceVoltage(r, n || nNearest)
  return {
    l,
    tFall: t,
    vf,
    rMeasured,
    massMeasured,
    uBalance,
    uTheory,
    charge,
    ratio,
    nNearest,
    elementMeasured,
    relError,
    nTrue: n,
  }
}

/**
 * 多颗油滴求平均元电荷：records = [{ charge, n }]，返回 { n, mean, relErr, items }
 * 每颗油滴 e_i = q_i / n_i，再取算术平均。
 */
export function fitElement(records) {
  const items = records
    .filter(x => x && x.charge > 0 && x.n >= 1)
    .map(x => ({ ...x, e: x.charge / x.n }))
  const n = items.length
  const mean = n ? items.reduce((a, b) => a + b.e, 0) / n : 0
  const relErr = (mean - E_CHARGE) / E_CHARGE
  return { n, mean, relErr, items }
}

/**
 * 实验台上可喷出的 6 颗油滴（理想化参数：半径由“单位电荷平衡电压 U₁”反推，带电量 n·e）：
 *   key、n（电荷数）、u1（n=1 时的平衡电压）、xMm/yMm（显微镜视场内的初始位置，单位 mm，原点在视场中心、y 向下）
 * 派生：r、m、v_f、t_fall(1.00 mm)、uBal = U₁/n（均为 0.5 V 的整数倍，滑块可以精确调到位）。
 */
const DROP_SPECS = [
  { key: 'A', u1: 480, n: 2, xMm: -0.46, yMm: -0.80 },
  { key: 'B', u1: 540, n: 3, xMm: 0.36, yMm: -0.80 },
  { key: 'C', u1: 600, n: 4, xMm: -0.12, yMm: -0.80 },
  { key: 'D', u1: 450, n: 5, xMm: 0.52, yMm: -0.80 },
  { key: 'E', u1: 360, n: 1, xMm: -0.58, yMm: -0.80 },
  { key: 'F', u1: 400, n: 2, xMm: 0.14, yMm: -0.80 },
]
/** 显微镜视场内的公共参数：初始/计时线 A 在 y = −0.80 mm，刻度线 B 在 y = +0.20 mm（A→B = 1.00 mm） */
export const START_Y_MM = -0.80
export const END_Y_MM = START_Y_MM + (L_FALL * 1e3) // +0.20 mm
export const VIEW_TOP_MM = -1.05 // 视场上边界（贴近上极板）
export const VIEW_BOTTOM_MM = 1.02 // 视场下边界（贴近下极板）
export const OIL_DROPS = DROP_SPECS.map(d => {
  const r = radiusForBalance(d.u1)
  const vf = fallVelocity(r)
  const m = oilMass(r)
  return {
    ...d,
    label: `油滴 ${d.key}`,
    r,
    m,
    vf,
    tFall: L_FALL / vf,
    uBal: balanceVoltage(r, d.n),
    charge: d.n * E_CHARGE,
    gravity: m * G,
  }
})