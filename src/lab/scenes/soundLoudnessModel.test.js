import { describe, it, expect } from 'vitest'
import {
  FORK_FREQ, STRENGTH_MIN, STRENGTH_MAX, AMP_STEP_MM, AMP_REF_MM, DB_REF, THREAD_CM,
  ampOf, gridsOf, ballOf, loudnessDb, dbFromAmp, levelOf, strengthWord, loudWord,
  swingAngleRad, pendulumPeriod, DISTANCES, dbAtDistance, relAmpAt, DB_SCALE, DB_HEARING_SAFE,
} from './soundLoudnessModel'

describe('soundLoudnessModel — 响度与振幅物理口径', () => {
  it('固定音叉频率 440 Hz（只改振幅不改音调）', () => {
    expect(FORK_FREQ).toBe(440)
  })

  it('振幅随力度档位线性增大：1~5 档 0.15~0.75 mm，示波器峰高 1~5 格', () => {
    expect(ampOf(1)).toBeCloseTo(AMP_STEP_MM, 5)
    expect(ampOf(5)).toBeCloseTo(AMP_REF_MM, 5)
    expect([1, 2, 3, 4, 5].map(ampOf)).toEqual([0.15, 0.3, 0.45, 0.6, 0.75])
    expect([1, 2, 3, 4, 5].map(gridsOf)).toEqual([1, 2, 3, 4, 5])
    // 每格 0.15 mm
    for (const k of [1, 2, 3, 4, 5]) expect(ampOf(k)).toBeCloseTo(gridsOf(k) * AMP_STEP_MM, 5)
  })

  it('量程钳位：越界力度夹到 1~5 档', () => {
    expect(ampOf(0)).toBe(ampOf(STRENGTH_MIN))
    expect(ampOf(99)).toBe(ampOf(STRENGTH_MAX))
  })

  it('乒乓球弹开距离 1~5 cm，与档位成正比（转换法）', () => {
    expect([1, 2, 3, 4, 5].map(ballOf)).toEqual([1, 2, 3, 4, 5])
  })

  it('响度级 dB：61/67/71/73/75 dB，随振幅单调增大', () => {
    const dbs = [1, 2, 3, 4, 5].map(loudnessDb)
    expect(dbs).toEqual([61, 67, 71, 73, 75])
    for (let i = 1; i < dbs.length; i++) expect(dbs[i]).toBeGreaterThan(dbs[i - 1])
    expect(loudnessDb(5)).toBe(DB_REF)
  })

  it('振幅 ×10 → 响度级 +20 dB（对数关系自检）', () => {
    expect(dbFromAmp(0.075) ).toBeCloseTo(55, 5)
    expect(dbFromAmp(0.75)).toBeCloseTo(75, 5)
    expect(dbFromAmp(7.5) - dbFromAmp(0.75)).toBeCloseTo(20, 5)
    expect(dbFromAmp(0.3) - dbFromAmp(0.15)).toBeCloseTo(6.02, 1)
  })

  it('播放电平随档位线性增大（1 档最小、5 档最大）', () => {
    expect(levelOf(1)).toBe(0.2)
    expect(levelOf(5)).toBe(1)
    expect(levelOf(3)).toBeGreaterThan(levelOf(2))
  })

  it('文字描述：力度档位与响度等级一一对应', () => {
    expect([1, 2, 3, 4, 5].map(strengthWord)).toEqual(['很轻', '较轻', '中等', '较重', '很重'])
    expect(loudWord(61)).toBe('很小')
    expect(loudWord(75)).toBe('很大')
  })

  it('乒乓球摆角：sinθ = s/L，细线 cm 与直径 40 mm；最大摆角 < 30°', () => {
    const th5 = swingAngleRad(5)
    expect(Math.sin(th5)).toBeCloseTo(5 / THREAD_CM, 5)
    expect((th5 * 180) / Math.PI).toBeCloseTo(24.6, 1)
    expect(swingAngleRad(5)).toBeGreaterThan(swingAngleRad(1))
    expect(pendulumPeriod()).toBeCloseTo(0.695, 2)
  })

  it('距离影晌响度：1/2/4 m → 80/74/68 dB，振幅 1、1/2、1/4（距离加倍约 −6 dB）', () => {
    expect(DISTANCES).toEqual([1, 2, 4])
    expect(DISTANCES.map(dbAtDistance)).toEqual([80, 74, 68])
    expect(DISTANCES.map(relAmpAt)).toEqual([1, 0.5, 0.25])
  })

  it('分贝刻度覆盖 0~120 dB 关键点，90 dB 为听力保护阈值', () => {
    expect(DB_SCALE.map(d => d.db)).toEqual([0, 30, 60, 90, 120])
    expect(DB_HEARING_SAFE).toBe(90)
    expect(DB_SCALE.find(d => d.db === 0).desc).toContain('不是没有声音')
  })
})