/**
 * coulombLawModel — 库仑定律探究（悬线偏角法）· 电学第 14 项 · 高中电磁学第 1 项
 *
 * 物理口径（唯一数值来源，场景与文档都必须引用这里，不要再散写常量）：
 *   库仑常数  k = 9.0 × 10⁹ N·m²/C²
 *   小球质量  m = 0.5 g（轻质导电小球，验电器同款量级）⇒ mg = 4.9 × 10⁻³ N
 *   电量      Q（A 球，固定）20~100 nC / q（B 球，悬挂）1~10 nC
 *   距离      r（两球球心距）5~30 cm
 *   受力      F = kQq / r²（点电荷，真空/空气近似）
 *   偏角      tanθ = F / mg ⇒ θ = arctan(F / mg)
 *
 * 为什么必须“放大偏角”：
 *   真实量级下 F 只有 10⁻⁴ N，θ 只有零点几度到几度 —— 肉眼看不见。
 *   本页把图示偏角按 GAIN = 4 线性放大（θ_draw = 4θ，最多画到 40°），
 *   面板里的 θ、F 一律是**真实值**；小角度下 tanθ ≈ θ，所以放大后的图示偏角
 *   仍然与 F 成正比 —— 这正是“用偏角比较力的大小”的合法性来源。
 *   一旦把 θ（真实角）当成“正比于 F 的读数”直接写进结论就错了：tanθ 才正比于 F。
 */

export const K = 9.0e9          // N·m²/C²
export const G = 9.8            // m/s²
export const M = 5e-4           // kg，0.5 g 轻质小球
export const MG = M * G         // 4.9e-3 N
export const GAIN = 4           // 图示偏角放大倍数
export const THETA_DRAW_MAX = 40 // 图示偏角上限（度）：悬线再偏就撞横杆夹扣/跑出画框

/** A 球电量档（nC）—— 固定球，用电荷分布均匀的较大球体 */
export const Q_A = [20, 40, 60, 80, 100]
/** B 球电量档（nC）—— 悬挂的轻质小球，点电荷 */
export const Q_B = [2, 4, 6, 8]
/** 球心距档（cm） */
export const R_CM = [5, 10, 15, 20, 25, 30]

/** 库仑力（N）：q 用 nC、r 用 cm，内部换算成 SI */
export function force(qA_nC, qB_nC, r_cm) {
  const qa = qA_nC * 1e-9
  const qb = qB_nC * 1e-9
  const r = r_cm / 100
  return (K * qa * qb) / (r * r)
}

/** 真实偏角（度）：tanθ = F / mg */
export function thetaDeg(qA_nC, qB_nC, r_cm) {
  return (Math.atan(force(qA_nC, qB_nC, r_cm) / MG) * 180) / Math.PI
}

/** 图示偏角（度）：线性放大，封顶 THETA_DRAW_MAX */
export function thetaDrawDeg(qA_nC, qB_nC, r_cm) {
  return Math.min(THETA_DRAW_MAX, GAIN * thetaDeg(qA_nC, qB_nC, r_cm))
}

/** 力的展示单位：μN（本页所有可行参数都落在 10~500 μN） */
export const uN = (f) => Math.round(f * 1e6)

/** ② 探究电荷量：r = 10 cm、Q = 60 nC 固定，只改 q */
export const Q_POINTS = Q_B.map((q) => ({
  q,
  Q: 60,
  rCm: 10,
  F: force(60, q, 10),
  theta: thetaDeg(60, q, 10),
}))

/** ③ 探究距离：Q = 60 nC、q = 6 nC 固定，只改 r */
export const R_POINTS = [30, 20, 15, 10].map((r) => ({
  rCm: r,
  Q: 60,
  q: 6,
  F: force(60, 6, r),
  theta: thetaDeg(60, 6, r),
}))

/** 同种电荷相斥（偏开）、异种相吸（靠近）—— B 球电性由 sB 决定，A 球固定为正 */
export function repels(qB_nC) {
  return qB_nC > 0
}

/** 判定：同种相斥 ⇒ 偏角张开；异种相吸 ⇒ B 被拉向 A */
export function verdict(qB_nC) {
  return repels(qB_nC) ? '同种电荷相斥' : '异种电荷相吸'
}

/** 距离减半时库仑力放大到几倍（教学口径：r 减半 ⇒ F 变 4 倍） */
export function ratioOf(qA_nC, qB_nC, r1, r2) {
  return force(qA_nC, qB_nC, r2) / force(qA_nC, qB_nC, r1)
}

/** 有效数字格式（面板用） */
export const f2 = (v) => v.toFixed(2)
export const f3 = (v) => v.toFixed(3)

/** 带符号的库仑力：q < 0（异种电荷）时返回负值，方向由调用方按“相吸”处理 */
export function signedForce(qA_nC, qB_nC, r_cm) {
  return (qB_nC < 0 ? -1 : 1) * force(qA_nC, Math.abs(qB_nC), r_cm)
}

/** 两条路线互验：公式值 vs 偏角反算值 mg·tanθ 的相对误差（%） */
export function routeErr(qA_nC, qB_nC, r_cm) {
  const f = force(qA_nC, Math.abs(qB_nC), r_cm)
  const back = MG * Math.tan((thetaDeg(qA_nC, Math.abs(qB_nC), r_cm) * Math.PI) / 180)
  return Math.abs((back - f) / f) * 100
}