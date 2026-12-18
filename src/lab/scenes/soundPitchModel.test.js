import { describe, it, expect } from 'vitest'
import {
  AUDIBLE_MIN, AUDIBLE_MAX, periodOf, freqOf, wavelengthOf,
  classifyFreq, isAudible, pitchWord, RULER, RULER_RANGE,
  rulerFreq, rulerFreqInt, fmtCm, fmtPeriodMs,
} from './soundPitchModel'

describe('soundPitchModel — 音调与频率口径', () => {
  it('周期与频率互为倒数：f = 1/T', () => {
    expect(periodOf(250)).toBeCloseTo(0.004, 9)
    expect(freqOf(0.004)).toBeCloseTo(250, 9)
    expect(periodOf(500)).toBeCloseTo(0.002, 9)
    expect(freqOf(periodOf(440))).toBeCloseTo(440, 9)
  })

  it('波长 λ = v/f（15 ℃ 空气 340 m/s）', () => {
    expect(wavelengthOf(340)).toBeCloseTo(1, 9)
    expect(wavelengthOf(170)).toBeCloseTo(2, 9)
  })

  it('听觉范围分类：20 Hz 与 20000 Hz 属于可听声', () => {
    expect(classifyFreq(19.9)).toBe('infrasonic')
    expect(classifyFreq(20)).toBe('audible')
    expect(classifyFreq(1000)).toBe('audible')
    expect(classifyFreq(20000)).toBe('audible')
    expect(classifyFreq(20001)).toBe('ultrasonic')
    expect(isAudible(20)).toBe(true)
    expect(isAudible(19)).toBe(false)
    expect(isAudible(30000)).toBe(false)
    expect(AUDIBLE_MIN).toBe(20)
    expect(AUDIBLE_MAX).toBe(20000)
  })

  it('音调描述与频率高低一致', () => {
    expect(pitchWord(10)).toContain('次声波')
    expect(pitchWord(30000)).toContain('超声波')
    expect(pitchWord(65)).toBe('低沉')
    expect(pitchWord(408)).toBe('较高')
    expect(pitchWord(880)).toBe('高')
  })

  it('钢尺实物参数：30 cm × 2.5 cm，厚 0.8 mm，不锈钢', () => {
    expect(RULER.lengthCm).toBe(30)
    expect(RULER.widthCm).toBe(2.5)
    expect(RULER.thickMm).toBe(0.8)
    expect(RULER.eGPa).toBe(200)
  })

  it('钢尺伸出 10 cm → 65 Hz，4 cm → 408 Hz，5 cm → 261 Hz', () => {
    expect(rulerFreqInt(10)).toBe(65)
    expect(rulerFreqInt(4)).toBe(408)
    expect(rulerFreqInt(5)).toBe(261)
    expect(rulerFreqInt(3)).toBe(725)
    expect(rulerFreqInt(8)).toBe(102)
    expect(rulerFreqInt(15)).toBe(29)
  })

  it('悬臂梁 f ∝ 1/L²：伸出长度加倍，频率变为 1/4', () => {
    expect(rulerFreq(8) / rulerFreq(16)).toBeCloseTo(4, 6)
    expect(rulerFreq(5) / rulerFreq(10)).toBeCloseTo(4, 6)
    expect(rulerFreq(5)).toBeCloseTo(260.92, 1)
  })

  it('伸出越短频率越高（3~15 cm 单调递减）', () => {
    let prev = rulerFreq(RULER_RANGE.minCm)
    for (let L = RULER_RANGE.minCm + RULER_RANGE.stepCm; L <= RULER_RANGE.maxCm + 1e-9; L += RULER_RANGE.stepCm) {
      const cur = rulerFreq(L)
      expect(cur).toBeLessThan(prev)
      prev = cur
    }
  })

  it('3~15 cm 全程都在可听声范围 20~20000 Hz 内', () => {
    for (let L = RULER_RANGE.minCm; L <= RULER_RANGE.maxCm + 1e-9; L += RULER_RANGE.stepCm) {
      expect(isAudible(rulerFreq(L))).toBe(true)
    }
    expect(rulerFreq(RULER_RANGE.defaultCm)).toBeGreaterThan(60)
  })

  it('格式化显示', () => {
    expect(fmtCm(8)).toBe('8.0 cm')
    expect(fmtCm(12.5)).toBe('12.5 cm')
    expect(fmtPeriodMs(250)).toBe('4.0 ms')
    expect(fmtPeriodMs(rulerFreqInt(8))).toBe(`${(1000 / 102).toFixed(1)} ms`)
  })
})