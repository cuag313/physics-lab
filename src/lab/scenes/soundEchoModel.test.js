import { describe, it, expect } from 'vitest'
import {
  V_AIR, V_SEA, ECHO_MIN_DT, ECHO_MIN_DIST,
  echoTime, echoDistance, canDistinguishEcho, echoKind,
  sonarDepth, ultrasonicMeasure, cmToM, fmtMs, MEASURE_RANGE,
} from './soundEchoModel'

describe('soundEchoModel — 回声与声测距', () => {
  it('空气中声速 340 m/s，17 m 是空气中能听到回声的最短距离', () => {
    expect(V_AIR).toBe(340)
    expect(ECHO_MIN_DT).toBe(0.1)
    expect(ECHO_MIN_DIST).toBeCloseTo(17, 10)
  })

  it('回声时间是往返时间 t = 2s/v', () => {
    expect(echoTime(17)).toBeCloseTo(0.1, 10)
    expect(echoTime(34)).toBeCloseTo(0.2, 10)
    expect(echoTime(68)).toBeCloseTo(0.4, 10)
    expect(echoTime(136)).toBeCloseTo(0.8, 10)
  })

  it('回声测距 s = vt/2：0.8 s 对应 136 m', () => {
    expect(echoDistance(0.8)).toBeCloseTo(136, 10)
    expect(echoDistance(0.1)).toBeCloseTo(17, 10)
    expect(echoDistance(1.2)).toBeCloseTo(204, 10)
  })

  it('17 m 是分界：10 m 分不清（混在一起），17 m 恰好能分辨，34 m 能分辨', () => {
    expect(canDistinguishEcho(16.9)).toBe(false)
    expect(canDistinguishEcho(17)).toBe(true)
    expect(canDistinguishEcho(34)).toBe(true)
    expect(echoKind(10)).toBe('mixed')
    expect(echoKind(17)).toBe('echo')
    expect(echoKind(34)).toBe('echo')
  })

  it('距离不足 17 m 时回声时间小于 0.1 s：例如 10 m → 约 0.059 s', () => {
    expect(echoTime(10)).toBeCloseTo(0.05882, 4)
    expect(echoTime(10) < ECHO_MIN_DT).toBe(true)
  })

  it('声呐测海深：v 海水 = 1500 m/s，t = 4.0 s → h = 3000 m', () => {
    expect(V_SEA).toBe(1500)
    expect(sonarDepth(4.0)).toBeCloseTo(3000, 10)
    expect(sonarDepth(2.0)).toBeCloseTo(1500, 10)
    expect(sonarDepth(0.6)).toBeCloseTo(450, 10)
  })

  it('不同介质声速不同：同一时间 0.2 s，空气中 34 m，海水中 150 m', () => {
    expect(echoDistance(0.2, V_AIR)).toBeCloseTo(34, 10)
    expect(echoDistance(0.2, V_SEA)).toBeCloseTo(150, 10)
  })

  it('超声模块桌面实验：0.30 m → 往返 0.60 m，Echo 脉宽 Δt ≈ 1.76 ms', () => {
    const m = ultrasonicMeasure(0.30)
    expect(m.roundTrip).toBeCloseTo(0.60, 10)
    expect(m.dt).toBeCloseTo(0.6 / 340, 12)
    expect(m.dtMs).toBeCloseTo(1.7647, 3)
    expect(fmtMs(m.dtMs)).toBe('1.76 ms')
  })

  it('桌面实验刻度尺范围内 Δt 在 0.59~2.94 ms', () => {
    const lo = ultrasonicMeasure(cmToM(MEASURE_RANGE.min)).dtMs
    const hi = ultrasonicMeasure(cmToM(MEASURE_RANGE.max)).dtMs
    expect(lo).toBeCloseTo(0.5882, 3)
    expect(hi).toBeCloseTo(2.9412, 3)
    expect(lo).toBeLessThan(hi)
  })

  it('用模块测得的 Δt 反推距离与刻度尺读数一致（Δd ≤ 1 mm 舍入误差）', () => {
    for (const cm of [10, 17, 25, 33, 40, 50]) {
      const d = cmToM(cm)
      const { dt } = ultrasonicMeasure(d)
      expect(echoDistance(dt)).toBeCloseTo(d, 10)
    }
  })

  it('cmToM 换算', () => {
    expect(cmToM(30)).toBeCloseTo(0.3, 12)
    expect(cmToM(50)).toBeCloseTo(0.5, 12)
  })
})