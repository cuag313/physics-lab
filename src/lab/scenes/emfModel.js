/**
 * emfModel.js — 测量电源电动势和内阻（高中 · 选修 3-1）物理口径唯一来源
 *
 * 口径（本项，勿回退）：
 *   · 电源：两节旧干电池串联，ε = 2.90 V、r = 1.00 Ω（新电池 r 太小、U-I 线太平，读不出斜率）
 *   · 电流表 0.6 A 档、内阻 R_A = 0.10 Ω；电压表 3 V 档、内阻 R_V = 3 kΩ（真实教学表，不是理想表）
 *   · 滑动变阻器 20 Ω 2 A，**限流一上一下**（A 下左 + D 上右）；外阻 5 ~ 20 Ω 连续可调
 *
 * 两种接法（教材甲、乙），误差方向必须与本文件一致：
 *   · 甲（本课默认）：电压表**直接并在电源两端**，电流表串在电池与外电路之间。
 *       A 读的是流过外阻的电流（少算了电压表那一路），V 读的是真实路端电压。
 *       严格解：U = ε / (1 + r/(R+R_A) + r/R_V)
 *       拟合结果：E测 = ε/(1+r/R_V) < ε，r测 = r/(1+r/R_V) < r —— 都偏小，但 R_V 大，偏得极少（约 0.03%）
 *   · 乙：电压表**并在外电路两端**（滑变 + 电流表），电流表在干路。
 *       严格解：U外 = ε / (1 + (r+R_A)(1/R + 1/R_V))，I读 = U外(1/R + 1/R_V)
 *       拟合结果：E测 = ε（准），r测 = r + R_A = 1.10 Ω（偏大 0.10 Ω，10%）——比甲差得多
 *   · 断开时（开关断开、无电流）：甲因为 V 直接跨电源，读数就是 ε（略小 0.03%）；
 *     乙的 V 跨在外电路上，读数 0 —— 所以乙接法测不出开路电动势，只能靠图像外推。
 *
 * 数值一律由本文件导出，场景 / rig / 文档不得另写常量。
 */

export const CELL = { E: 2.9, r: 1.0 }
export const RA = 0.1
export const RV = 3000
export const A_FS = 0.6
export const V_FS = 3
export const RHEO = { max: 20, min: 5 }

/** 外阻档位（合闸前滑片放最左 = 20 Ω，逐步右移到 5 Ω） */
export const R_STEPS = [20, 17, 14, 11, 8, 5]

/** 纯电阻回路的真值（不含电表内阻，课堂手算用） */
export function truthAt(R) {
  const I = CELL.E / (R + CELL.r)
  return { R, I, U: CELL.E - I * CELL.r }
}

/**
 * 表读数（含电表内阻的严格解）
 * mode: 'jia'（甲，V 跨电源）| 'yi'（乙，V 跨外电路）
 * closed === false 时：甲 V 读数 ≈ ε，乙 V 读数为 0
 */
export function readAt(mode, R, closed = true) {
  const Rr = Math.max(0.5, R)
  if (!closed) {
    return mode === 'jia'
      ? { R: Rr, I: 0, U: (CELL.E * RV) / (RV + CELL.r), closed: false }
      : { R: Rr, I: 0, U: 0, closed: false }
  }
  if (mode === 'yi') {
    const k = 1 / Rr + 1 / RV
    const U = CELL.E / (1 + (CELL.r + RA) * k)
    const I = U * k
    return { R: Rr, I, U, closed: true }
  }
  const U = CELL.E / (1 + CELL.r / (Rr + RA) + CELL.r / RV)
  const I = U / (Rr + RA)
  return { R: Rr, I, U, closed: true }
}

/** 滑片比（0 = 最左 = 外阻最大 20 Ω，1 = 最右 = 5 Ω）→ 外阻 */
export function ratioToR(ratio) {
  const t = Math.max(0, Math.min(1, ratio))
  return RHEO.max - (RHEO.max - RHEO.min) * t
}

/** 外阻 → 滑片比（反解，用于自动演示与 QA 定位） */
export function rToRatio(R) {
  return Math.max(0, Math.min(1, (RHEO.max - R) / (RHEO.max - RHEO.min)))
}

/** 最小二乘拟合 U = a + b·I（b < 0），返回 { a, b, r: |b| } */
export function fitLine(points) {
  const n = points.length
  if (n < 2) return null
  let sx = 0
  let sy = 0
  let sxx = 0
  let sxy = 0
  for (const p of points) {
    sx += p.I
    sy += p.U
    sxx += p.I * p.I
    sxy += p.I * p.U
  }
  const den = n * sxx - sx * sx
  if (Math.abs(den) < 1e-12) return null
  const b = (n * sxy - sx * sy) / den
  const a = (sy - b * sx) / n
  return { a, b, r: Math.abs(b) }
}

/** 甲接法的系统误差理论值（拟合会收敛到这里） */
export const FIT_JIA = { E: CELL.E / (1 + CELL.r / RV), r: CELL.r / (1 + CELL.r / RV) }
/** 乙接法的系统误差理论值 */
export const FIT_YI = { E: CELL.E, r: CELL.r + RA }
/** 电流跨度（6 个档位里最大电流 − 最小电流），教学要求 ≥ 0.15 A */
export const SPREAD = readAt('jia', R_STEPS[5]).I - readAt('jia', R_STEPS[0]).I
/** 短路电流（只作横轴刻度参考，本实验严禁做） */
export const I_SHORT = CELL.E / CELL.r

/** 6 个档位的甲接法读数（Tab1 第③步的数据表与 Tab2「一键取 6 组」共用） */
export const JIA_POINTS = R_STEPS.map((R) => readAt('jia', R))
export const YI_POINTS = R_STEPS.map((R) => readAt('yi', R))

/** 甲接法 6 点的拟合结果（E、r 都略偏小） */
export const FIT_JIA_6 = fitLine(JIA_POINTS)
/** 乙接法 6 点的拟合结果（E 准、r 偏大 0.10 Ω） */
export const FIT_YI_6 = fitLine(YI_POINTS)