/**
 * soundEchoModel.js — 「回声与声测距」物理口径（纯函数，单位：m、s、m/s）
 *
 * 统一口径（人教版八年级上册 第二章 声的利用）：
 *   - 回声：声音在传播过程中遇到障碍物被反射回来，再次被听到的声音。
 *   - 15 ℃ 空气中声速 v = 340 m/s；海水中声速约 1500 m/s。
 *   - 人耳能分清原声与回声的条件：回声比原声晚 0.1 s 以上。
 *     在空气中对应最短距离 s = v t / 2 = 340 × 0.1 / 2 = 17 m。
 *   - 距离不足 17 m 时，回声与原声混在一起，使原声加强（听不出两次）。
 *   - 回声测距：s = v t / 2，t 是声音从发出到听到回声（往返）的时间。
 */

export const V_AIR = 340 // m/s，15 ℃ 空气中声速
export const V_SEA = 1500 // m/s，海水中声速（约值）
export const V_IRON = 5200 // m/s，钢铁中声速（约值）

/** 人耳能区分原声与回声的最短时间间隔（s） */
export const ECHO_MIN_DT = 0.1

/** 回声返回时间（往返）：t = 2s / v */
export function echoTime(d, v = V_AIR) {
  return (2 * d) / v
}

/** 回声测距：s = v t / 2 */
export function echoDistance(t, v = V_AIR) {
  return (v * t) / 2
}

/** 空气中能听到回声的最短距离：17 m */
export const ECHO_MIN_DIST = echoDistance(ECHO_MIN_DT, V_AIR)

/** 距离 d（m）处能否把回声与原声分辨开（Δt ≥ 0.1 s） */
export function canDistinguishEcho(d, v = V_AIR) {
  return echoTime(d, v) >= ECHO_MIN_DT - 1e-9
}

/** 'echo'：能分辨（≥17 m）；'mixed'：混在一起，原声加强（<17 m） */
export function echoKind(d, v = V_AIR) {
  return canDistinguishEcho(d, v) ? 'echo' : 'mixed'
}

/** 声呐测海底深度：h = v_海水 · t / 2 */
export function sonarDepth(t, v = V_SEA) {
  return echoDistance(t, v)
}

/** 超声波测距模块（桌面实验）：给定距离 d（m），返回往返路程与 Echo 脉宽 */
export function ultrasonicMeasure(dMeters, v = V_AIR) {
  const dt = echoTime(dMeters, v)
  return { roundTrip: 2 * dMeters, dt, dtMs: dt * 1000 }
}

/** 桌面刻度尺范围（cm）—— 1:1 场景里 1 cm = 10 px，全程真实比例 */
export const MEASURE_RANGE = { min: 10, max: 50 }

export const cmToM = cm => cm / 100

/** 把毫秒格式化为 "1.76 ms"（两位小数） */
export const fmtMs = ms => `${ms.toFixed(2)} ms`