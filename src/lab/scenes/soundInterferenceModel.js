/**
 * soundInterferenceModel.js — 「声波干涉」物理口径模型（Tab1/Tab2 共用）
 *
 * 统一口径：v = 340 m/s（约 15 ℃ 空气）。
 *
 * 1) 两列同频、同相（或相位差恒定）的声波在某点 P 叠加：
 *      波程差 Δr = r₁ − r₂（P 到两波源 S₁、S₂ 的距离之差）
 *      相位差 Δφ = 2πΔr/λ（度：360°·Δr/λ，显示取 mod 360°）
 *      单列波振幅为 A₀ 时，合振幅 A = 2A₀|cos(Δφ/2)| = 2A₀|cos(πΔr/λ)| ∈ [0, 2A₀]
 *      Δr = nλ（n = 0,1,2…）→ 相长干涉，A = 2A₀（加强）
 *      Δr = (n+½)λ           → 相消干涉，A = 0（减弱，等幅完全抵消）
 *    判定口径：Δr/λ 与整数（或半整数）相差 ≤ TOL = 0.03 判为“加强/减弱”，否则为“中间”
 *    （0.03λ 对应 Δφ ≈ 10.8°，此时合振幅已 ≥ 99.1% 最大 / ≤ 8.2% 最大）。
 *    中间区再以单列波振幅 A₀ 为基准细分：A > A₀ 为“部分相长”，A < A₀ 为“部分相消”。
 *
 * 2) 两个同相点波源（S₁ 在 +d/2、S₂ 在 −d/2，沿 y 轴分开）在平面内的干涉图样：
 *      Δr = nλ 的点集组成加强线，Δr = (n+½)λ 的点集组成减弱线，均为以 S₁、S₂ 为焦点的
 *      双曲线（n = 0 退化为中垂线 x = 0）。fringeLines() 给出右半平面（x ≥ 0）各支曲线。
 *
 * 3) 探测麦克风沿竖直测量线 x = const（y ≥ 0）上升时，Δr(y) 单调增大（0 → < d），
 *      依次跨过 Δr = k·λ/2（k = 0,1,2…）：k 偶 → 加强（n = k/2），k 奇 → 减弱（n = (k−1)/2）。
 *      scanCrossings() 用二分法求出每个交叉点高度 y。
 *
 * 4) 拍现象：两列频率相近 f₁、f₂ 的声波叠加，合振幅随时间周期性变化，
 *      拍频 f_拍 = |f₁ − f₂|，拍周期 T = 1/|f₁ − f₂|（f₁ = f₂ 时 T → ∞，即无拍）。
 */

export const V_SOUND = 340 // m/s（约 15 ℃ 空气）

/* Tab2 声波干涉实验台参数 */
export const F_MIN = 300 // Hz
export const F_MAX = 1000 // Hz
export const F_STEP = 1
export const F_DEFAULT = 680 // Hz → λ = 340/680 = 0.500 m
export const D_MIN = 0.30 // m（扬声器间距）
export const D_MAX = 1.20 // m
export const D_STEP = 0.01
export const D_DEFAULT = 0.50 // m
export const MIC_X_MIN = 0.40 // m（麦克风到扬声器阵面的水平距离）
export const MIC_X_MAX = 3.00 // m
export const MIC_X_STEP = 0.02
export const MIC_X_DEFAULT = 1.00 // m
export const MIC_Y_MIN = -0.80 // m（向上为正）
export const MIC_Y_MAX = 0.80 // m
export const MIC_Y_STEP = 0.01
export const MIC_Y_DEFAULT = 0.30 // m
export const SCAN_DURATION = 8.0 // s（自动扫描：y 由 −MIC_Y_MAX 扫到 +MIC_Y_MAX）
export const TOL = 0.03 // Δr/λ 判定容差

/** 波长 λ = v/f（m） */
export function lambdaOf(f) {
  return V_SOUND / f
}

/**
 * 麦克风 P(x, y) 到两波源的波程差。
 * 波源 S₁（上）在 (0, +d/2)，S₂（下）在 (0, −d/2)，单位 m。
 * 返回 { r1, r2, dr }，dr = |r₁ − r₂|（m）
 */
export function pathDiff(d, x, y) {
  const r1 = Math.hypot(x, y - d / 2)
  const r2 = Math.hypot(x, y + d / 2)
  return { r1, r2, dr: Math.abs(r1 - r2) }
}

/** 归一化合振幅 |cos(πΔr/λ)| ∈ [0, 1]（1 对应 A = 2A₀ 最强，0 对应 A = 0） */
export function normAmp(dr, lam) {
  return Math.abs(Math.cos((Math.PI * dr) / lam))
}

/** 合振幅 A / A₀ ∈ [0, 2]（A₀ 为单列波振幅，最大 2A₀） */
export function ampFactor(dr, lam) {
  return 2 * normAmp(dr, lam)
}

/** 相位差（度）：(Δr/λ)·360° 取 mod 360°（Δr = λ 时为 0°，同相） */
export function phaseDeg(dr, lam) {
  const deg = ((dr / lam) * 360) % 360
  return deg < 0 ? deg + 360 : deg
}

/** Δr/λ 的简洁写法：0 / λ / 2λ；λ/2 / 3λ/2 / 5λ/2 */
export function ratioTxtOf(dr, lam) {
  const q = dr / lam
  const k = Math.round(q * 2)
  if (Math.abs(q * 2 - k) > 0.05) return `${q.toFixed(2)}λ`
  if (k === 0) return '0'
  if (k === 2) return 'λ'
  if (k % 2 === 0) return `${k / 2}λ`
  if (k === 1) return 'λ/2'
  return `${k}λ/2`
}

/**
 * 判定某波程差处是加强、减弱还是中间。
 * 返回 { type: 'constructive'|'destructive'|'partial', short: '加强'|'减弱'|'中间',
 *        label, n, ratioLabel, q }
 */
export function classifyDr(dr, lam, tol = TOL) {
  const q = dr / lam
  const nInt = Math.round(q)
  const nHalf = Math.max(0, Math.round(q - 0.5))
  const dInt = Math.abs(q - nInt)
  const dHalf = Math.abs(q - (nHalf + 0.5))
  if (dInt <= tol) {
    const ratioLabel = nInt === 0 ? '0' : nInt === 1 ? 'λ' : `${nInt}λ`
    return { type: 'constructive', short: '加强', label: '加强（相长干涉）', n: nInt, ratioLabel, q }
  }
  if (dHalf <= tol) {
    const ratioLabel = nHalf === 0 ? 'λ/2' : `${2 * nHalf + 1}λ/2`
    return { type: 'destructive', short: '减弱', label: '减弱（相消干涉）', n: nHalf, ratioLabel, q }
  }
  /* 中间区以单列波振幅 A₀ 为基准：A > A₀ 偏相长（部分相长），A < A₀ 偏相消（部分相消） */
  const label = ampFactor(dr, lam) > 1 ? '中间（部分相长）' : '中间（部分相消）'
  return { type: 'partial', short: '中间', label, n: null, ratioLabel: `${q.toFixed(2)}λ`, q }
}

/**
 * 双波源干涉图样：右半平面（x ≥ 0）各加强线 / 减弱线的上支曲线。
 * 波源在 (0, +d/2)、(0, −d/2)（焦点）；Δr = target = (k/2)·λ。
 * 返回 [{ constructive, order（单位 λ，0 / 0.5 / 1 / 1.5 …）, target(m), pts: [[x, y], …] }]，
 * pts 为上支（y > 0）从 x = 0 向外的点列（|y| ≤ halfY，x ≤ xMax）；绘图时把 y 取负即得下支。
 * 中垂线（order 0，Δr = 0）是 y = 0 的水平直线，pts 为 x 从 0 到 xMax、y = 0 的点列。
 */
export function fringeLines(d, lam, xMax, halfY) {
  const lines = []
  const c = d / 2
  for (let k = 0; ; k++) {
    const m = k / 2
    const target = m * lam
    if (k > 0 && target >= d - 1e-9) break
    const constructive = k % 2 === 0
    if (k === 0) {
      /* Δr = 0：两波源连线的中垂线 —— 两源沿 y 轴分开，中垂线是 y = 0 的水平直线 */
      const pts = []
      for (let i = 0; i <= 20; i++) pts.push([(xMax * i) / 20, 0])
      lines.push({ constructive: true, order: 0, target: 0, pts })
      continue
    }
    const a = target / 2
    if (a >= c - 1e-9) continue
    const b = Math.sqrt(c * c - a * a)
    /* x(y) = b·√((y/a)² − 1) ≤ xMax 的 y 上限 */
    const yMaxX = a * Math.sqrt(1 + (xMax / b) ** 2)
    const yLim = Math.min(halfY, yMaxX)
    if (yLim <= a + 1e-9) continue
    const pts = []
    const N = 40
    for (let i = 0; i <= N; i++) {
      const y = a + ((yLim - a) * i) / N
      const x = b * Math.sqrt(Math.max(0, (y / a) ** 2 - 1))
      pts.push([Math.min(x, xMax), y])
    }
    lines.push({ constructive, order: m, target, pts })
  }
  return lines
}

/**
 * 竖直测量线 x = const 上，麦克风从 y = 0 向上移动到 yMax 依次跨过的 Δr = (k/2)λ 点。
 * 返回 [{ k, target, ratio (单位 λ), y, constructive, n, dr, ratioLabel }]，按 y 升序。
 */
export function scanCrossings(d, lam, x, yMax) {
  const drAt = y => pathDiff(d, x, y).dr
  const drMax = drAt(yMax)
  const out = []
  for (let k = 0; ; k++) {
    const m = k / 2
    const target = m * lam
    if (k > 0 && target >= d - 1e-9) break
    if (k > 0 && target > drMax + 1e-9) break
    let y
    if (k === 0) {
      y = 0
    } else if (Math.abs(target - drMax) <= 1e-9) {
      y = yMax
    } else {
      let lo = 0
      let hi = yMax
      for (let i = 0; i < 80; i++) {
        const mid = (lo + hi) / 2
        if (drAt(mid) < target) lo = mid
        else hi = mid
      }
      y = (lo + hi) / 2
    }
    const constructive = k % 2 === 0
    const n = Math.floor(k / 2)
    out.push({
      k,
      target,
      ratio: m,
      y,
      constructive,
      n,
      dr: target,
      ratioLabel: constructive
        ? (n === 0 ? '0' : n === 1 ? 'λ' : `${n}λ`)
        : (n === 0 ? 'λ/2' : `${2 * n + 1}λ/2`),
    })
  }
  return out
}

/** 拍频 f_拍 = |f₁ − f₂|（Hz） */
export function beatFreq(f1, f2) {
  return Math.abs(f1 - f2)
}

/** 拍周期 T = 1/|f₁ − f₂|（s）；f₁ = f₂ 时为 Infinity（无拍） */
export function beatPeriod(f1, f2) {
  const df = Math.abs(f1 - f2)
  return df === 0 ? Infinity : 1 / df
}