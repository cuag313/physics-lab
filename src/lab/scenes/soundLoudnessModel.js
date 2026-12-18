/**
 * soundLoudnessModel.js — 「响度与振幅」物理口径（纯函数，单位：dB、mm、cm、m）
 *
 * 统一口径（人教版八年级上册 第二章 第2节 声音的特性）：
 *   - 响度：声音的强弱（大小）。同一发声体、同一距离：振幅越大，响度越大；振幅越小，响度越小。
 *   - 振幅 A：物体振动偏离平衡位置的最大距离（本演示用 mm 表示）。示波器波形上 = 平衡位置到波峰的高度。
 *   - 音调由频率决定：固定音叉 440 Hz（标准音 A4），只改变敲击力度（振幅），波形疏密不变、只有波峰高低变化。
 *   - 响度还与距离有关：点声源距离每增大到 2 倍，振幅（声压）减半，响度级约减小 6 dB（80 → 74 → 68 dB）。
 *   - 响度级单位：分贝（dB）。0 dB 是人耳刚能听到的最微弱声音；60 dB 正常谈话；90 dB 工厂车间；
 *     120 dB 痛阈。长时间处于 90 dB 以上会损伤听力。
 *   - 转换法：音叉振幅很小（< 1 mm）不易看清，用悬挂的乒乓球被弹开的距离来显示振幅大小。
 *   - 响度级与振幅：振幅 ×10 → 响度级 +20 dB（L = 20·lg(A/A₀)）。
 *
 * 音叉实验自检（1 cm = 8 px，Tab2）：
 *   敲击力度 1~5 档 → 振幅 A = 0.15 / 0.30 / 0.45 / 0.60 / 0.75 mm（示波器峰高 1~5 格，每格 0.15 mm）
 *   乒乓球（Ø40 mm）弹开 s = 1~5 cm（细线长 12 cm，最大摆角 arcsin(5/12) ≈ 24.6°）
 *   响度级 = 75 + 20·lg(A / 0.75) dB → 61 / 67 / 71 / 73 / 75 dB（单调递增，与振幅成对数关系）
 *   音叉频率固定 440 Hz（3 cm 处到话筒 1 m? 画布为写实示意图，频率 440 Hz 全程不变）。
 */

export const FORK_FREQ = 440 // Hz，标准音 A4
export const SCOPE_WINDOW_S = 0.02 // 示波器满屏 20 ms
export const SCOPE_GRID_S = 0.01 // 每格时间刻度 10 ms? → 2 ms/格见下方
export const SCOPE_DIV_X = 10 // 横向 10 格
export const SCOPE_DIV_Y = 5 // 纵向 ±5 格（峰高最大 5 格）

export const STRENGTH_MIN = 1
export const STRENGTH_MAX = 5
export const STRENGTH_DEFAULT = 3

export const AMP_STEP_MM = 0.15 // 每档振幅 0.15 mm
export const AMP_REF_MM = 0.75 // 5 档时的振幅
export const DB_REF = 75 // 5 档时的近似响度级（dB）
export const BALL_STEP_CM = 1.0 // 每档乒乓球弹开距离 1 cm

export const THREAD_CM = 12 // 悬挂乒乓球细线长 12 cm
export const BALL_DIAM_MM = 40 // 标准乒乓球直径 40 mm

const clampK = k => Math.max(STRENGTH_MIN, Math.min(STRENGTH_MAX, Math.round(k)))

/** 敲击力度档位 → 音叉振幅 A（mm） */
export function ampOf(strength) {
  return +(clampK(strength) * AMP_STEP_MM).toFixed(2)
}

/** 敲击力度档位 → 示波器峰高（格，每格 0.15 mm） */
export function gridsOf(strength) {
  return clampK(strength)
}

/** 敲击力度档位 → 乒乓球弹开距离 s（cm） */
export function ballOf(strength) {
  return +(clampK(strength) * BALL_STEP_CM).toFixed(1)
}

/** 响度级 L = 75 + 20·lg(A / 0.75)（dB，取整） */
export function loudnessDb(strength) {
  const a = ampOf(strength)
  return Math.round(DB_REF + 20 * Math.log10(a / AMP_REF_MM))
}

/** 响度级（dB）随振幅的斜率自检：振幅 ×10 → +20 dB */
export function dbFromAmp(aMm, refMm = AMP_REF_MM, refDb = DB_REF) {
  return refDb + 20 * Math.log10(aMm / refMm)
}

/** 播放电平（0~1）：与振幅成正比（仅用于演示，非真实声压级） */
export function levelOf(strength) {
  return +(clampK(strength) / STRENGTH_MAX).toFixed(2)
}

/** 力度档位文字 */
export function strengthWord(strength) {
  return ['很轻', '较轻', '中等', '较重', '很重'][clampK(strength) - 1]
}

/** 响度描述 */
export function loudWord(db) {
  if (db < 62) return '很小'
  if (db < 68) return '较小'
  if (db < 72) return '中等'
  if (db < 74) return '较大'
  return '很大'
}

/** 乒乓球最大摆角（rad）：sinθ = s / L */
export function swingAngleRad(strength) {
  const s = ballOf(strength)
  const L = THREAD_CM
  return Math.asin(Math.min(0.95, s / L))
}

/** 单摆周期 T = 2π√(L/g)（s） */
export function pendulumPeriod(threadCm = THREAD_CM) {
  const L = threadCm / 100
  return 2 * Math.PI * Math.sqrt(L / 9.8)
}

/** 距离与响度（点声源自由声场，1 m 处 80 dB）：距离加倍 → 约 −6 dB */
export const DISTANCES = [1, 2, 4] // m
export const DB_AT_1M = 80
export function dbAtDistance(r) {
  return Math.round(DB_AT_1M - 20 * Math.log10(r))
}
/** 距离 r 处相对振幅（1 m 处为 1） */
export function relAmpAt(r) {
  return 1 / r
}

/** 分贝刻度示范点（人教版八年级常见值，均为大约值） */
export const DB_SCALE = [
  { db: 0, name: '听觉下限', desc: '人耳刚能听到的最微弱声音（不是没有声音）' },
  { db: 30, name: '轻声细语', desc: '图书馆、安静的房间' },
  { db: 60, name: '正常谈话', desc: '两人面对面交谈' },
  { db: 90, name: '工厂车间', desc: '长时间处于 90 dB 以上会损伤听力' },
  { db: 120, name: '痛阈', desc: '耳朵感到疼痛（如爆竹、喷气发动机附近）' },
]

export const DB_MIN = 0
export const DB_MAX = 130
export const DB_HEARING_SAFE = 90 // 长时间超过此值有害听力