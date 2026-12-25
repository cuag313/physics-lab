/**
 * electricFieldDeflectionModel.js — 「带电粒子在电场中的偏转」唯一物理口径（电学第 19 项）
 *
 * 教具口径（示波管实验器，1:1）：
 *   · 加速电压 Uₐ = 300~1200 V（默认 1000 V）；偏转板 L = 40 mm、板距 d = 8 mm；
 *     板右端到荧光屏 L′ = 100 mm；圆形荧光屏 Ø 60 mm（半径 30 mm，网格 5 mm）。
 *   · 电子从阴极射出、经加速极加速：½mv₀² = eUₐ ⇒ v₀ = √(2eUₐ/m)。
 *   · 板内类平抛：a = eU_d/(m·d)、t₁ = L/v₀、y₁ = ½at₁² = U_d·L²/(4d·Uₐ)。
 *   · 出板后无场：沿出射方向匀速直线，屏上偏转
 *       Y = y₁ + L′·tanθ = U_d·L·(L + 2L′)/(4·d·Uₐ) —— 与 q、m 无关，只由电压比与几何决定。
 *   · 打板临界：y₁ ≥ d/2 ⇔ |U_d| ≥ 2·d²·Uₐ/L² = 0.08·Uₐ（本教具 Uₐ = 400 V 时只有 32 V）。
 *
 * 极性口径（唯一）：电子带负电，**被正极板吸引**。本课取 U_d > 0 ⇒ **下板为正** ⇒ 电子向下偏，
 *   屏幕上 Y 向下为正；上板为正（U_d < 0）则向上偏。画极性符号时上板标 '−'、下板标 '+'，别标反。
 *
 * 示波器口径（Tab1 第④步）：Y 板加正弦 U_Y = Um·sin(2πf·t)、X 板加锯齿 U_X，
 *   屏上光点 (X, Y) ∝ (U_X, U_Y)，锯齿周期 = n·信号周期 ⇒ 屏上出现 n 个完整正弦。
 *
 * 全部用 SI 单位计算，界面再换成 mm / kV / ns 显示；数值一律从这里派生，场景不写死字面量。
 */

export const E_CHARGE = 1.602176634e-19
export const M_ELECTRON = 9.1093837015e-31

/** 教具几何与档位（唯一来源） */
export const DF = {
  L: 0.040,          // 偏转板长 40 mm
  D: 0.008,          // 板间距 8 mm
  S: 0.100,          // 板右端 → 荧光屏 100 mm
  R_SCREEN: 0.030,   // 荧光屏半径 30 mm（Ø60）
  UA_LIST: [400, 600, 800, 1000, 1200],
  UA_DEFAULT: 1000,
  UD_DEFAULT: 30,
  UD_MAX: 40,
  F_SIGNAL: 50,      // 机内正弦 50 Hz
  UM: 30,            // 正弦峰值 30 V（屏上满幅 9 mm，Uₐ = 1000 V 时）
}

/** 加速后的入射速度 v₀（m/s） */
export function v0Of(Ua) {
  return Math.sqrt((2 * E_CHARGE * Math.max(0, Ua)) / M_ELECTRON)
}

/** 打板临界偏转电压（V）：y₁ = d/2 ⇔ U_d = 2·d²·Uₐ/L² */
export function hitLimit(Ua) {
  return (2 * DF.D * DF.D * Math.max(0, Ua)) / (DF.L * DF.L)
}

/**
 * 偏转解（Ua[V] 加速电压，Ud[V] 偏转电压；Ud > 0 记为上板为正 → 电子向下偏，屏幕坐标 y 向下为正）
 * 返回全部中间量（SI + mm），场景与单测共用。
 */
export function deflect(Ua, Ud) {
  const v0 = v0Of(Ua)
  const E = Ud / DF.D                                  // V/m，正 = 指向下板
  const a = (E_CHARGE * E) / M_ELECTRON                // m/s²，电子受力与 E 反向（上板为正时向下）
  const t1 = v0 > 0 ? DF.L / v0 : 0
  const y1 = 0.5 * a * t1 * t1                         // 出板处横向位移（m，向下为正）
  const vy = a * t1
  const tan = v0 > 0 ? vy / v0 : 0
  const theta = Math.atan(Math.abs(tan))
  const half = DF.D / 2
  const hit = Math.abs(y1) >= half                      // 打到极板：屏上没有亮点
  const t2 = hit || v0 <= 0 ? 0 : DF.S / v0
  const Y = hit ? y1 : y1 + vy * t2                    // 屏上偏转（m）
  return {
    Ua, Ud, v0, E, a, t1, y1, vy, tan, theta, Y, hit,
    vExit: Math.hypot(v0, vy),
    y1mm: y1 * 1e3, Ymm: Y * 1e3,
    tanAbs: Math.abs(tan), thetaDeg: (theta * 180) / Math.PI,
    limitUd: hitLimit(Ua),
  }
}

/** 屏上偏转（mm），只给数值时用 */
export function screenYmm(Ua, Ud) {
  return deflect(Ua, Ud).Ymm
}

/** 屏上偏转的理论式 Y = U_d·L(L+2L′)/(4·d·Uₐ)（mm），与 deflect 互校 */
export function screenYmmTheory(Ua, Ud) {
  return (Ud * DF.L * (DF.L + 2 * DF.S)) / (4 * DF.D * Math.max(Ua, 1e-9)) * 1e3
}

/** 屏上 mm 灵敏度（mm/V）：ΔY/ΔU_d = L(L+2L′)/(4·d·Uₐ) */
export function sensitivity(Ua) {
  return ((DF.L * (DF.L + 2 * DF.S)) / (4 * DF.D * Math.max(Ua, 1e-9))) * 1e3
}

/* ==================== 示波器：锯齿扫描 ==================== */
/** n 个周期/屏 时锯齿扫描频率（Hz） */
export function scanFreq(n) {
  return DF.F_SIGNAL / Math.max(1, n)
}

/** 锯齿扫描周期（s） */
export function scanPeriod(n) {
  return 1 / scanFreq(n)
}

/**
 * 光点在屏上的归一化位置（u ∈ [0,1) 为一次扫描内的相位）
 *   x = 2u − 1（锯齿从 −1 扫到 +1，再回扫）
 *   y = sin(2π·n·u)（n 个周期）
 */
export function scopeSpot(n, u) {
  const uu = ((u % 1) + 1) % 1
  return { x: 2 * uu - 1, y: Math.sin(2 * Math.PI * n * uu) }
}

/** 屏上波形采样（x ∈ [−1,1]，y ∈ [−1,1]），锯齿扫描 */
export function scopeWave(n, samples = 160) {
  const pts = []
  for (let i = 0; i <= samples; i += 1) {
    const u = i / samples
    /* x 直接由 u 求：不能用 scopeSpot 的 uu = u % 1，否则 u = 1 会折回 x = −1，
       画出来的波形在屏上多一条贯穿全宽的横线（2026-12-25 实测踩到） */
    pts.push({ x: 2 * u - 1, y: Math.sin(2 * Math.PI * n * u) })
  }
  return pts
}

/** 信号与扫描的电压轨迹（U_Y 正弦、U_X 锯齿），供 U–t 小图用，t 以信号周期为单位 */
export function signalCurves(n, um = DF.UM, samples = 160) {
  const y = []
  const x = []
  for (let i = 0; i <= samples; i += 1) {
    const t = (i / samples) * n               // 以信号周期为单位：一屏 n 个周期
    y.push({ t, u: um * Math.sin(2 * Math.PI * t) })
    x.push({ t, u: -um + (2 * um * ((t % 1) + 1e-9)) })   // 每周期锯齿（0 → 满幅）
  }
  return { y, x, tMax: n }
}

/* ==================== 格式化 ==================== */
export function fmtV(v) {
  if (!Number.isFinite(v)) return '—'
  if (Math.abs(v) >= 1000) return `${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 2)} kV`
  if (Math.abs(v) >= 10) return `${v.toFixed(0)} V`
  return `${v.toFixed(1)} V`
}

export function fmtSpeed(v) {
  if (!Number.isFinite(v) || v <= 0) return '—'
  const e = Math.floor(Math.log10(v))
  const m = v / 10 ** e
  const sup = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '-': '⁻' }
  return `${m.toFixed(2)}×10${String(e).split('').map((c) => sup[c] || c).join('')} m/s`
}

export const fmtMm = (v, d = 2) => `${v >= 0 ? '' : '−'}${Math.abs(v).toFixed(d)} mm`