/**
 * faraday — 法拉第电磁感应定律
 *
 * 物理口径（与课堂实验、参考抖音定量探究一致）：
 *  磁通量 Φ = B·A（线圈平面与磁场垂直时）；
 *  穿过闭合线圈的磁通量发生变化，才产生感应电动势；
 *  感应电动势大小 ε = N · ΔΦ/Δt = N · A · ΔB/Δt（SI 单位）。
 *
 * 控制变量结论：
 *  · 速度（ΔB/Δt）与面积 A 固定 → ε ∝ N；
 *  · 匝数 N 与面积 A 固定 → ε ∝ ΔB/Δt（即磁铁运动快慢）；
 *  · ε 与磁通量 Φ 本身大小无关，只看变化率；Φ 不变（ΔΦ/Δt=0）→ ε=0。
 *  负号表示方向（楞次定律），本模块只算大小与变化率口径。
 *
 * 单位约定：A 用 m²，B 用 T，ΔB/Δt 用 T/s，ε 用 V；输入面积给 cm² 时先换算。
 */

/** cm² → m² */
export function areaToM2(areaCm2) {
  return Math.max(0, areaCm2) * 1e-4
}

/**
 * 计算感应电动势
 * @param {object} p
 * @param {number} p.N  线圈匝数（正整数）
 * @param {number} p.A  线圈面积，cm²
 * @param {number} p.dBdt  磁场变化率 ΔB/Δt，T/s（≥0；0 表示磁铁静止/磁场不变）
 * @returns {{N, A, A_m2, phi, dPhiDt, emf, emfMv}}
 *   phi = B·A 的基准量（这里以 dBdt 对应的变化磁通度量）；
 *   dPhiDt = A·ΔB/Δt（Wb/s）；emf = N·dPhiDt（V）。
 */
export function emfSolve({ N, A, dBdt }) {
  const n = Math.max(0, Math.round(N))
  const A_m2 = areaToM2(A)
  const rate = Math.max(0, dBdt)
  const dPhiDt = A_m2 * rate          // ΔΦ/Δt = A·ΔB/Δt  [Wb/s]
  const emf = n * dPhiDt              // ε = N·ΔΦ/Δt  [V]
  return {
    N: n,
    A,
    A_m2,
    phi: A_m2,                        // 单位面积磁通基准（B 归一）
    dPhiDt,
    emf,
    emfMv: emf * 1000,
  }
}

/**
 * 一组控制变量对照数据：固定其余量，扫一个变量
 * @param {'N'|'rate'} sweep 扫哪个量
 * @param {object} base { A, dBdt, N } 未被扫到的基准量
 * @param {number[]} values 扫描取值（N 为匝数，rate 为 T/s）
 */
export function sweepSeries(sweep, base, values) {
  return values.map((v) => {
    const p = sweep === 'N'
      ? { N: v, A: base.A, dBdt: base.dBdt }
      : { N: base.N, A: base.A, dBdt: v }
    return { value: v, ...emfSolve(p) }
  })
}

/**
 * 互感式瞬时感应模型：原边电流变化 → 副边线圈感应（小线圈套大线圈）。
 *
 * 装置口径：小线圈 A 与大线圈 B 同轴，A 接电源—开关—滑线变阻器回路，
 * B 外接灵敏电流计。滑片移动改变 A 中电流 I，A 产生的磁场随之变化，
 * 穿过 B 的磁通量变化，B 中产生感应电动势。
 *
 * 物理口径：
 *  · B 内磁感应强度由 A 的电流产生：B ∝ k·I（k 为耦合标定，T/A）；
 *  · 电流恒定（ΔI/Δt = 0）→ 磁通量不变 → ε = 0，与 I 本身大小无关；
 *  · ε = N·A·ΔB/Δt = N·A·k·ΔI/Δt；电流增大/减小 → ε 反向（楞次定律）。
 *
 * @param {object} p
 * @param {number} p.N  副边线圈（B）匝数
 * @param {number} p.A  副边线圈面积，cm²
 * @param {number} p.dIdt 原边电流变化率 ΔI/Δt，A/s（正=增大，负=减小）
 * @param {number} [p.k] 电流→磁感应强度标定系数，T/A
 * @returns {{N, A, dIdt, dBdt, dPhiDt, emf, emfMv, sign}}
 */
export function emfFromCurrent({ N, A, dIdt = 0, k = 0.06 }) {
  const n = Math.max(0, Math.round(N))
  const A_m2 = areaToM2(A)
  const dBdt = k * dIdt                 // ΔB/Δt = k·ΔI/Δt  (T/s)
  const dPhiDt = A_m2 * Math.abs(dBdt)  // |ΔΦ/Δt|
  const emf = n * dPhiDt
  const sign = Math.sign(dIdt)
  return {
    N: n,
    A,
    dIdt,
    dBdt,
    dPhiDt: sign * dPhiDt,
    emf: sign * emf,
    emfMv: sign * emf * 1000,
    sign,
  }
}

/**
 * 导轨—金属棒切割磁感线模型（动生电动势）。
 *
 * 装置口径：磁场垂直纸面向里（B），两根平行裸导轨间距 L，
 * 左端接灵敏电流计 G（回路电阻 R），金属棒横跨导轨、可沿导轨滑动。
 *
 * 物理口径：
 *  · 棒静止（v=0）→ 不切割 → ε=0，即使回路闭合、磁场再强也没有电流；
 *  · ε = B·L·v；v 越大（同样时间内扫过面积越快）→ ε 越大；
 *  · 回路电流 I = ε/R；面积 A = L·x 随时间线性增大 → ΔΦ/Δt = B·L·v。
 *
 * @param {object} p
 * @param {number} p.B 磁感应强度，T（>0）
 * @param {number} p.L 导轨间距（有效长度），m
 * @param {number} p.v 棒沿导轨方向的速度，m/s（正=向外扩张，负=向内收缩）
 * @param {number} [p.R] 回路总电阻，Ω
 * @returns {{B, L, v, emf, emfAbs, current, currentAbs, dPhiDt, sign}}
 */
export function emfFromRod({ B, L, v = 0, R = 1 }) {
  const b = Math.max(0, B)
  const len = Math.max(0, L)
  const e = b * len * v                    // ε = BLv  [V]
  const r = Math.max(1e-6, R)
  return {
    B: b,
    L: len,
    v,
    emf: e,
    emfAbs: Math.abs(e),
    current: e / r,
    currentAbs: Math.abs(e) / r,
    dPhiDt: e,                             // ΔΦ/Δt = B·L·v  [Wb/s]
    sign: Math.sign(v),
  }
}

/**
 * 磁铁—线圈瞬时感应模型（对齐 PhET Pickup Coil）。
 *
 * 坐标系：depth 为磁铁进入线圈的相对深度，0 = 线圈口外，
 * 正值表示插入线圈越深；速度 v 为沿深度方向的瞬时速度（正=靠近插入，负=远离拔出）。
 *
 * 物理口径：
 *  · 感应电动势只由磁通量变化率决定，与磁铁停在哪（静态 depth）无关；
 *  · 瞬时 ΔB/Δt ∝ 磁铁速度 v × 所处位置的磁场梯度 g(depth)；
 *  · 静止（v≈0）→ ΔB/Δt=0 → ε=0，无论磁铁插得多深；
 *  · 靠近（v>0）ε 为正，远离（v<0）ε 为负，负号表方向（楞次定律）。
 *
 * @param {object} p
 * @param {number} p.N  匝数
 * @param {number} p.A  线圈面积 cm²
 * @param {number} p.Bmag 磁铁磁场强度（0~1 归一）
 * @param {number} p.depth 磁铁相对线圈深度（0=口外，>0=插入）
 * @param {number} p.v 磁铁瞬时速度（归一单位/s，正靠近/负远离）
 * @param {number} [p.k] 速度→磁场变化率标定系数
 * @returns {{N, A, depth, v, dBdt, dPhiDt, emf, emfMv, sign}}
 */
export function emfFromMotion({ N, A, Bmag = 1, depth = 0, v = 0, k = 2.0 }) {
  const n = Math.max(0, Math.round(N))
  const A_m2 = areaToM2(A)
  const b = Math.max(0, Math.min(1, Bmag))
  // 位置磁场梯度：线圈口附近梯度最大，深入线圈后趋缓；两端夹 0.15~1
  const d = Math.max(0, depth)
  const gradient = 0.15 + 0.85 * Math.exp(-Math.max(0, d - 0.15) * 2.2)
  // 瞬时磁场变化率：dB/dt = 强度 × 位置梯度 × 速度（T/s）
  const dBdt = Math.abs(b * gradient * v * k)
  const signedV = Math.sign(v)
  const dPhiDt = A_m2 * dBdt
  const emf = n * dPhiDt
  return {
    N: n, A,
    depth: d, v,
    dBdt: signedV * dBdt,
    dPhiDt: signedV * dPhiDt,
    emf: signedV * emf,
    emfMv: signedV * emf * 1000,
    sign: signedV,
  }
}
