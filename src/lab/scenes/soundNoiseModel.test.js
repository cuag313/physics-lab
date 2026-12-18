import { describe, it, expect } from 'vitest'
import {
  NOISE_SOURCES, SOURCE_MAP, MEASURES, MEASURE_MAP,
  receiverDb, breakdown, reducedDb, levelInfo, DB_STRIP,
  dbToIntensity, intensityToDb, combineDb, dbToLevel,
  regularWave, irregularWave, waveSample, periodicityError,
  MELODY, MELODY_TOTAL, melodyFreq, clamp,
} from './soundNoiseModel'

describe('soundNoiseModel · 声源与分贝计算', () => {
  it('三种声源的未防治读数符合预设（交通 70、电钻 80、广场音响 65 dB）', () => {
    expect(NOISE_SOURCES.map(s => [s.key, s.baseDb])).toEqual([['traffic', 70], ['drill', 80], ['music', 65]])
    expect(SOURCE_MAP.music.kind).toBe('music')
    expect(SOURCE_MAP.traffic.kind).toBe('noise')
  })

  it('不采取措施时读数 = baseDb；每条措施分别减去 10 / 12 / 20 dB', () => {
    expect(receiverDb('traffic', {})).toBe(70)
    expect(receiverDb('traffic', { source: true })).toBe(60)
    expect(receiverDb('traffic', { path: true })).toBe(58)
    expect(receiverDb('traffic', { ear: true })).toBe(50)
    expect(MEASURES.map(m => m.cut)).toEqual([10, 12, 20])
  })

  it('三条途径同时使用：70 − 10 − 12 − 20 = 28 dB；电钻 80 → 38 dB；音响 65 → 23 dB', () => {
    expect(receiverDb('traffic', { source: true, path: true, ear: true })).toBe(28)
    expect(receiverDb('drill', { source: true, path: true, ear: true })).toBe(38)
    expect(receiverDb('music', { source: true, path: true, ear: true })).toBe(23)
    expect(reducedDb('drill', { source: true, path: true, ear: true })).toBe(42)
  })

  it('breakdown 的分解各项相加与总读数一致', () => {
    const b = breakdown('traffic', { source: true, path: true, ear: true })
    expect(b).toEqual({ baseDb: 70, cuts: [10, 12, 20], db: 28 })
    for (const s of NOISE_SOURCES) {
      for (let mask = 0; mask < 8; mask++) {
        const active = { source: !!(mask & 1), path: !!(mask & 2), ear: !!(mask & 4) }
        const bb = breakdown(s.key, active)
        expect(bb.baseDb - bb.cuts.reduce((a, c) => a + c, 0)).toBe(receiverDb(s.key, active))
      }
    }
  })
})

describe('soundNoiseModel · 声级等级与教材口径', () => {
  it('0 dB 是听觉下限、不是没有声音；30~40 dB 理想安静', () => {
    expect(levelInfo(0).word).toBe('听觉下限')
    expect(levelInfo(0).tip).toContain('不是没有声音')
    expect(levelInfo(35).word).toBe('理想安静')
    expect(levelInfo(40).word).toBe('理想安静')
  })

  it('50 dB / 70 dB / 90 dB 三条保护界限落在正确等级', () => {
    expect(levelInfo(50).word).toBe('安静')
    expect(levelInfo(50).tip).toContain('休息和睡眠')
    expect(levelInfo(70).word).toBe('较吵')
    expect(levelInfo(70).tip).toContain('工作和学习')
    expect(levelInfo(90).word).toBe('很吵')
    expect(levelInfo(90).tip).toContain('保护听力')
    expect(levelInfo(95).word).toBe('损伤听力')
    expect(levelInfo(95).tip).toContain('严重影响听力')
  })

  it('色带从 0 到 120 dB 连续无缝，且 30/40/50/70/90 是分界点', () => {
    expect(DB_STRIP[0].from).toBe(0)
    expect(DB_STRIP[DB_STRIP.length - 1].to).toBe(120)
    for (let i = 1; i < DB_STRIP.length; i++) expect(DB_STRIP[i].from).toBe(DB_STRIP[i - 1].to)
    expect(DB_STRIP.map(z => z.from)).toEqual([0, 30, 40, 50, 70, 90])
  })

  it('分贝是对数单位：+10 dB 强度 ×10；两个 60 dB 声源叠加 ≈ 63 dB；声级→增益单调', () => {
    expect(dbToIntensity(60) / dbToIntensity(50)).toBeCloseTo(10, 10)
    expect(intensityToDb(dbToIntensity(72))).toBeCloseTo(72, 10)
    expect(combineDb(60, 60)).toBeCloseTo(63.01, 1)
    expect(combineDb(70)).toBe(70)
    expect(dbToLevel(80)).toBeGreaterThan(dbToLevel(60))
    expect(dbToLevel(60)).toBeGreaterThan(dbToLevel(40))
    expect(dbToLevel(45)).toBeGreaterThan(dbToLevel(33))
    expect(dbToLevel(28)).toBe(0.018)
    expect(dbToLevel(200)).toBe(1)
    expect(dbToLevel(-50)).toBeGreaterThanOrEqual(0.018)
  })
})

describe('soundNoiseModel · 波形与旋律', () => {
  it('乐音波形有固定周期（周期性误差 ≈ 0），噪声波形找不到固定周期（误差显著）', () => {
    const toneErr = periodicityError(t => regularWave(t, 440), 440)
    const noiseErr = periodicityError(irregularWave, 440)
    expect(toneErr).toBeLessThan(1e-9)
    expect(noiseErr).toBeGreaterThan(0.3)
    expect(waveSample('tone', 0.01, 440)).toBeCloseTo(regularWave(0.01, 440), 12)
    expect(waveSample('noise', 0.01)).toBeCloseTo(irregularWave(0.01), 12)
  })

  it('旋律“小星星”总时长与首音符（do 523.25 Hz）正确，按时间循环', () => {
    expect(MELODY_TOTAL).toBeCloseTo(6.4, 6)
    expect(melodyFreq(0)).toBe(523.25)
    expect(melodyFreq(0.41)).toBe(523.25)
    expect(melodyFreq(0.81)).toBe(783.99)
    expect(melodyFreq(MELODY_TOTAL + 0.05)).toBe(melodyFreq(0.05))
    expect(melodyFreq(-0.1)).toBe(melodyFreq(MELODY_TOTAL - 0.1))
  })

  it('clamp 与 MEASURE_MAP 键齐全', () => {
    expect(clamp(5, 0, 3)).toBe(3)
    expect(clamp(-1, 0, 3)).toBe(0)
    expect(Object.keys(MEASURE_MAP)).toEqual(['source', 'path', 'ear'])
    expect(MEASURE_MAP.source.how).toBe('防止噪声产生')
    expect(MEASURE_MAP.path.how).toBe('阻断噪声传播')
    expect(MEASURE_MAP.ear.how).toBe('防止噪声进入人耳')
  })
})