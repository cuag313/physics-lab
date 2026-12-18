import { describe, it, expect } from 'vitest'
import {
  WAVE_TYPES, WAVE_MAP, waveSample, harmonics, periodMs, wavelengthM, inHearingRange,
  pitchWord, beatFreq, beatSample, beatEnvelope, SPEED_AIR, HEAR_MIN, HEAR_MAX,
} from './soundWaveModel'

const near = (a, b, eps = 1e-6) => expect(Math.abs(a - b)).toBeLessThan(eps)

describe('soundWaveModel 声波可视化与发声口径', () => {
  it('波形类型齐全且每种有名称、颜色、谐波说明', () => {
    expect(WAVE_TYPES.map(w => w.key)).toEqual(['sine', 'square', 'triangle', 'sawtooth'])
    for (const w of WAVE_TYPES) {
      expect(WAVE_MAP[w.key].name.length).toBeGreaterThan(0)
      expect(w.color).toMatch(/^#/)
      expect(w.harm.length).toBeGreaterThan(0)
    }
  })

  it('waveSample 归一化到 [-1,1] 且关键相位值正确', () => {
    for (const t of WAVE_TYPES) {
      for (let i = 0; i < 400; i++) {
        const p = (i / 400) * Math.PI * 4 - Math.PI * 2
        const v = waveSample(t.key, p)
        expect(v).toBeGreaterThanOrEqual(-1 - 1e-9)
        expect(v).toBeLessThanOrEqual(1 + 1e-9)
      }
    }
    near(waveSample('sine', Math.PI / 2), 1)
    expect(waveSample('square', Math.PI / 2)).toBe(1)
    expect(waveSample('square', -Math.PI / 2)).toBe(-1)
    near(waveSample('triangle', Math.PI / 2), 1)
    near(waveSample('triangle', -Math.PI / 2), -1)
    near(waveSample('triangle', Math.PI), 0)
    /* 锯齿波：0 相位从 -1 起步，半周期处 ≈ 0，接近整周期 → 1 */
    near(waveSample('sawtooth', 0), -1)
    near(waveSample('sawtooth', Math.PI), 0)
    near(waveSample('sawtooth', Math.PI * 2 - 1e-9), 1, 1e-5)
  })

  it('谐波结构：正弦只有基频；方波/三角波只有奇次；锯齿波全部谐波；三角衰减快于方波', () => {
    expect(harmonics('sine', 7).map(h => h.amp)).toEqual([1, 0, 0, 0, 0, 0, 0])
    const sq = harmonics('square', 7)
    expect(sq[0].amp).toBe(1)
    expect(sq[1].amp).toBe(0)
    near(sq[2].amp, 1 / 3)
    near(sq[4].amp, 1 / 5)
    const saw = harmonics('sawtooth', 7)
    near(saw[1].amp, 1 / 2)
    near(saw[2].amp, 1 / 3)
    near(saw[6].amp, 1 / 7)
    const tri = harmonics('triangle', 7)
    near(tri[2].amp, 1 / 9)
    expect(tri[2].amp).toBeLessThan(sq[2].amp)
    expect(tri[1].amp).toBe(0)
  })

  it('周期 T = 1/f（440 Hz → 2.27 ms；261.63 Hz → 3.82 ms；523.25 Hz → 1.91 ms）', () => {
    near(periodMs(440), 2.2727, 1e-3)
    near(periodMs(261.63), 3.8221, 1e-3)
    near(periodMs(523.25), 1.9111, 1e-3)
    /* 频率加倍 → 周期减半 → 相同时间内波更密 */
    near(periodMs(523.25) * 2, periodMs(261.63), 0.01)
  })

  it('波长 λ = v/f，常温空气 v=340 m/s（440 Hz → 0.77 m；261.63 Hz → 1.30 m；523.25 Hz → 0.65 m）', () => {
    expect(SPEED_AIR).toBe(340)
    near(wavelengthM(440), 0.7727, 1e-3)
    near(wavelengthM(261.63), 1.2995, 1e-3)
    near(wavelengthM(523.25), 0.6498, 1e-3)
    near(wavelengthM(440, 1500), 1500 / 440)
  })

  it('人耳听觉范围 20 Hz ~ 20 000 Hz（含边界），次声波/超声波听不到', () => {
    expect(HEAR_MIN).toBe(20)
    expect(HEAR_MAX).toBe(20000)
    expect(inHearingRange(20)).toBe(true)
    expect(inHearingRange(20000)).toBe(true)
    expect(inHearingRange(440)).toBe(true)
    expect(inHearingRange(19.9)).toBe(false)
    expect(inHearingRange(20001)).toBe(false)
  })

  it('定性音调词随频率升高不回头（110 低 / 261.6 中 / 440 中 / 523.3 高 / 880 高）', () => {
    expect(pitchWord(120)).toBe('低')
    expect(pitchWord(261.63)).toBe('中')
    expect(pitchWord(440)).toBe('中')
    expect(pitchWord(523.25)).toBe('高')
    expect(pitchWord(880)).toBe('高')
  })

  it('拍频：|f₁−f₂|，两列 440 与 444 Hz 叠加出现 4 Hz 强弱交替', () => {
    expect(beatFreq(440, 444)).toBe(4)
    expect(beatFreq(444, 440)).toBe(4)
    expect(beatFreq(440, 440)).toBe(0)
    /* 包络在 t=0 最强、t=1/(2Δf) 为零、t=1/Δf 最强 */
    near(beatEnvelope(4, 0), 1)
    near(beatEnvelope(4, 1 / 8), 0)
    near(beatEnvelope(4, 1 / 4), 1)
    /* 叠加信号振幅不超过 1，且 t=0 两者同相 → 0 */
    near(beatSample(440, 4, 0), 0)
    for (let i = 0; i < 200; i++) {
      expect(Math.abs(beatSample(440, 4, i / 700))).toBeLessThanOrEqual(1 + 1e-9)
    }
  })
})