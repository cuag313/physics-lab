/**
 * 热力学第一定律 · 统一物理口径（Tab1 演示 / Tab2 自己动手 / 侧栏 / 数据表 / 单测共用）
 *
 * 参考：人教版选择性必修三 第三章「热力学定律」
 *   · 改变内能的两种方式：做功、热传递（两者在改变内能上是等效的）
 *   · 热力学第一定律：ΔU = Q + W
 *       Q：系统吸热为正、放热为负
 *       W：外界对系统做功为正、系统对外界做功为负
 *       ΔU：内能增加为正、减少为负
 *   · 一定质量的理想气体内能只与温度有关：U = cU·T（本演示取 U = 3/2·nRT，U = 0.30·T J）
 *
 * 装置口径（Tab1 墨线 / Tab2 写实共用同一套数）：
 *   带活塞的气缸，横截面积 S = 40 cm²（内径 Ø ≈ 7.14 cm），刻度 0~800 mL（缸内容量 900 mL）；
 *   封闭一定质量的理想气体（单原子模型，nR = 0.20 J/K）：
 *     初态 T0 = 300 K（27 ℃）、V0 = 600 mL、p0 = 100 kPa（= nRT0/V0）、U0 = 90 J。
 *   四个过程都从同一初态出发，走 6 个停靠位（含初态，k = 0..5），每个停靠位 ΔT = 20 K：
 *     ① 绝热压缩 adiabatic ：Q = 0，ΔU = W；T 300→400 K，V 600→390 mL（T·V^(γ−1) = 恒量，γ = 5/3）
 *     ② 等容加热 isochoric ：W = 0，ΔU = Q；V 600 mL 不变，T 300→400 K
 *     ③ 等压膨胀 isobaric  ：p = 100 kPa 不变，V 600→800 mL，T 300→400 K；W = −pΔV < 0
 *     ④ 等温压缩 isothermal ：T = 300 K 不变，V 600→300 mL，ΔU = 0；W = nRT·ln(V0/V) > 0，Q = −W < 0
 *
 * 量程：温度传感器 −10~200 ℃ 覆盖 27~127 ℃；压强传感器 0~250 kPa 覆盖 100~205 kPa（绝热终点 p = 205 kPa）。
 * 每个停靠位的 Q、W、ΔU 取整到 1 J，且逐行严格满足 ΔU = Q + W。
 */

export const T_KELVIN = 273          // T = t + 273（K），高中口径
export const ROOM_T_C = 27           // 室温 27 ℃ → T = 300 K

export const GAS = {
  nR: 0.20,          // J/K：nR = 0.20 J/K → pV = nRT = 0.20·T（J）
  cU: 0.30,          // J/K：内能 U = 0.30·T（= 3/2·nR，单原子理想气体）
  T0: 300,           // 初温 K
  t0: ROOM_T_C,      // 初温 ℃
  V0: 600,           // 初体积 mL
  p0: 100,           // 初压强 kPa（= nR·T0 / V0(L) = 0.20×300/0.60）
  gamma: 5 / 3,      // 单原子理想气体比热容比
  S: 40,             // 气缸横截面积 cm²（内径 Ø = 2√(S/π) ≈ 7.14 cm）
  dT: 20,            // 每个停靠位温升 K
  stops: 6,          // 停靠位个数（含初态）
  dV_iso: 60,        // 等温压缩每档体积变化 mL
  tSensorMin: -10, tSensorMax: 200,  // 温度传感器量程 ℃
  pSensorMax: 250,   // 压强传感器量程 kPa
}

export const PROCESSES = ['adiabatic', 'isochoric', 'isobaric', 'isothermal']

export const cToK = t => t + T_KELVIN
export const kToC = T => T - T_KELVIN

/** 内能 U(T) = 0.30·T（J） */
export const uOfT = T => GAS.cU * T
export const U0 = uOfT(GAS.T0)                 // 90 J

/** 气体压强 p = nRT/V（T: K，V: mL → kPa） */
export function pOf(T, V) { return GAS.nR * T / (V / 1000) }

/** 绝热过程：由温度求体积 V = V0·(T0/T)^(1/(γ−1))（T·V^(γ−1) = 恒量） */
export function adiabaticV(T) { return GAS.V0 * Math.pow(GAS.T0 / T, 1 / (GAS.gamma - 1)) }

/** 绝热过程：由体积求温度 T = T0·(V0/V)^(γ−1) */
export function adiabaticT(V) { return GAS.T0 * Math.pow(GAS.V0 / V, GAS.gamma - 1) }

/** 等温压缩（V < V0）外界对气体做的功 W = nRT·ln(V0/V)（J，> 0） */
export function isothermalW(V) { return GAS.nR * GAS.T0 * Math.log(GAS.V0 / V) }

/** 6 个停靠位的温度（K）：300 / 320 / 340 / 360 / 380 / 400 */
export const STOP_T = Array.from({ length: GAS.stops }, (_, k) => GAS.T0 + GAS.dT * k)

/**
 * 过程状态（k 可为 0..5 的连续值：Tab1 动画 / Tab2 拖动活塞时按连续 k 现算）
 * 返回：T(K)、t(℃)、V(mL)、p(kPa)、U(J)、dU(J)、W(J)、Q(J) —— 各量均为相对初态的累计值
 */
export function stateAt(proc, k) {
  const kk = Math.max(0, Math.min(GAS.stops - 1, k))
  const T = proc === 'isothermal' ? GAS.T0 : GAS.T0 + GAS.dT * kk
  let V
  if (proc === 'adiabatic') V = adiabaticV(T)
  else if (proc === 'isochoric') V = GAS.V0
  else if (proc === 'isobaric') V = GAS.V0 * T / GAS.T0
  else if (proc === 'isothermal') V = GAS.V0 - GAS.dV_iso * kk
  else throw new Error(`未知过程: ${proc}`)

  const U = uOfT(T)
  const dU = U - U0
  let W
  if (proc === 'adiabatic') W = dU                                  // Q = 0 → ΔU = W
  else if (proc === 'isochoric') W = 0                             // V 不变 → W = 0
  else if (proc === 'isobaric') W = -GAS.nR * (T - GAS.T0)         // −pΔV = −nRΔT
  else W = isothermalW(V)                                          // 等温压缩 W > 0
  const Wc = W || 0                                                // 去掉 −0
  const dUc = dU || 0
  const Qc = (dUc - Wc) || 0
  return { T, t: kToC(T), V, p: pOf(T, V), U, dU: dUc, W: Wc, Q: Qc }
}

/** 6 组标准数据（ΔU、Q、W 取整到 1 J，逐行 ΔU = Q + W） */
function buildRows(proc) {
  return STOP_T.map((_, k) => {
    const st = stateAt(proc, k)
    const Q = Math.round(st.Q) || 0, W = Math.round(st.W) || 0, dU = Math.round(st.dU) || 0
    return {
      no: k + 1, k,
      T: Math.round(st.T), t: Math.round(st.t),
      V: Math.round(st.V), p: Math.round(st.p),
      Q, W, dU, sum: Q + W, ok: Q + W === dU,
    }
  })
}

export const ROWS = Object.fromEntries(PROCESSES.map(p => [p, buildRows(p)]))

export const STOP_V = Object.fromEntries(PROCESSES.map(p => [p, ROWS[p].map(r => r.V)]))

/* ---------- U–T 图像（Tab2 作图：内能与热力学温度成正比） ---------- */
export const CHART_UT = {
  title: 'U–T 图像（一定质量理想气体）',
  xLabel: 'T / K', yLabel: 'U / J',
  xMax: 450, yMax: 150,
  xTicks: [0, 100, 200, 300, 400],
  yTicks: [0, 50, 100, 150],
  curve: T => uOfT(T),
  originExt: true,
  note: 'U = 0.30T（过原点的直线，U ∝ T）',
}

/** 一组数据 → U–T 图上的点 (T, U) */
export function utPoint(row) { return { x: row.T, y: uOfT(row.T) } }