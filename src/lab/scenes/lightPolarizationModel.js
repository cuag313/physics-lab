/**
 * lightPolarizationModel — 光的偏振（人教版选择性必修一 第四章）
 *
 * 物理口径：
 *   - 自然光：光振动沿垂直于传播方向的各个方向均匀分布。通过偏振片（起偏器）后，只剩沿透振方向的振动 → 线偏振光，
 *     强度减半：I₁ = I₀ / 2（与起偏器绕光轴怎样旋转无关）。
 *   - 再通过检偏器（透振方向与起偏器成 θ 角）：只有沿检偏器透振方向的分量能通过，
 *     振幅 ∝ cosθ，光强 I = I₁ cos²θ（马吕斯定律）；θ = 0° 最亮（I = I₁），θ = 90° 消光（I = 0）。
 *   - 偏振是横波特有的现象：绳波（上下振动的横波）能通过竖直狭缝，狭缝转成水平时被挡住 → 光是一种横波。
 *   - Tab2 自己动手：白光光源 → 起偏器 P（透振方向竖直）→ 检偏器 A（可绕光轴旋转，刻度盘 0°~90°，5° 一档）
 *     → 光强计（相对光强读数，以过 P 后的 I₁ 记为 100%）；在 3 个不同夹角 θ 各记录一组 (θ, cos²θ, I/I₁)，验证 I = I₁cos²θ。
 */

/** 自然光通过单个偏振片（起偏器）后的强度占比：I₁ = I₀ / 2 */
export const NATURAL_AFTER_POLARIZER = 0.5

/** 马吕斯定律：I / I₁ = cos²θ（thetaDeg 为两偏振片透振方向夹角，度） */
export function malusI(thetaDeg) {
  const c = Math.cos((thetaDeg * Math.PI) / 180)
  return c * c
}

/** 透振方向单位向量（θ 从竖直向上起顺时针旋转；θ=0 → (0,−1)，θ=90° → (1,0)） */
export function transmitDir(thetaDeg) {
  const r = (thetaDeg * Math.PI) / 180
  return { x: Math.sin(r), y: -Math.cos(r) }
}

/** 检偏器转角吸附：0°~90°，每档 5° */
export const THETA_MIN = 0
export const THETA_MAX = 90
export const THETA_STEP = 5

export function snapTheta(deg) {
  const v = Math.round(deg / THETA_STEP) * THETA_STEP
  return Math.max(THETA_MIN, Math.min(THETA_MAX, v))
}

/** 光强计读数（相对 I₁ 的百分数，保留 1 位小数） */
export function meterPct(thetaDeg) {
  return Math.round(malusI(thetaDeg) * 100 * 10) / 10
}

/* ---------- Tab1 演示（620×380，原点在画布中心） ---------- */
export const T1 = {
  cy: -14,
  srcX: -262, /* 白光光源灯泡中心 */
  polX: -112, /* 起偏器圆盘中心 */
  anaX: 78, /* 检偏器圆盘中心 */
  meterX: 212, /* 光强计受光面中心 */
  discR: 50,
  meterR: 30,
  /* 第④步 绳波过狭缝 */
  wy: -6,
  waveAmp: 32,
  waveLen: 76,
  slitX: 0,
  slitR: 62,
  waveL: -258, waveR: 258,
}

/* ---------- Tab2 自己动手实验台（720×480，1 cm ≈ 20 px，原点在画布中心） ---------- */
export const LAB = {
  axisY: 6,
  lamp: { tipX: -136, len: 138, w: 20, knobX: -236, knobY: 6, knobR: 15 },
  polX: -62, /* 起偏器 P 圆盘中心 */
  anaX: 82, /* 检偏器 A 圆盘中心 */
  discR: 52,
  ringR: 58, /* 外框（含金属圈）半径，也是拖动命中半径 */
  meter: { probeX: 196, left: 202, top: -38, w: 96, h: 88, right: 298 },
  railTop: 112, railBottom: 142,
  thetaDefault: 35,
  cursorMin: -12, cursorMax: 12,
  MAX_ROWS: 3,
}

/** Tab2：某角度是否与已记录的角度重复（每档 5°，容差 2.5°） */
export function thetaRecorded(thetaDeg, rows = []) {
  return rows.some(r => Math.abs(r.theta - thetaDeg) < 2.5)
}

/** Tab2：能否记录——开灯、θ 在范围内、该 θ 未记过、未满 3 组 */
export function canRecordPol(thetaDeg, rows = [], lightOn = false) {
  if (!lightOn) return false
  if (rows.length >= LAB.MAX_ROWS) return false
  if (thetaDeg < THETA_MIN - 1e-9 || thetaDeg > THETA_MAX + 1e-9) return false
  if (thetaRecorded(thetaDeg, rows)) return false
  return true
}

/** Tab2：生成一组测量记录：θ(°)、cos²θ、I/I₁(%) = 100·cos²θ */
export function recordPolRow(no, thetaDeg) {
  const c2 = malusI(thetaDeg)
  return {
    no,
    theta: thetaDeg,
    cos2: Math.round(c2 * 1000) / 1000,
    I: Math.round(c2 * 100 * 10) / 10,
  }
}

export function polDone(rows = []) {
  return rows.length >= LAB.MAX_ROWS
}

export const POL_CONCLUSION =
  '自然光通过起偏器后成为线偏振光（光强减半，记为 I₁）；再通过检偏器时，透射光强 I = I₁cos²θ（马吕斯定律）：' +
  'θ = 0°（两透振方向平行）最亮，θ = 90°（垂直）完全消光。只有横波才有偏振现象 —— 光是一种横波。'

export const POL_SHORT = '马吕斯定律 I = I₁cos²θ：θ=0° 最亮、θ=90° 消光 → 光是横波'