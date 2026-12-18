import { describe, it, expect } from 'vitest'
import {
  BASE_FREQ, PERIOD_S, CYCLES_PER_WINDOW, SCOPE_MS_PER_DIV, SCOPE_WINDOW_S,
  TIMBRES, TIMBRE_IDS, PEAK_GRID, HARMONIC_COLUMNS, EQ_RMS,
  timbreOf, harmonicsOf, spectrumColumns, waveValue, rmsOf, playGainOf, balancedRmsOf, cyclesInWindow,
} from './soundTimbreModel'

describe('soundTimbreModel 基本口径', () => {
  it('基频 440 Hz，周期约 2.27 ms，20 ms 内 8.8 个波，时基 2 ms/格', () => {
    expect(BASE_FREQ).toBe(440)
    expect(PERIOD_S).toBeCloseTo(0.002273, 6)
    expect(CYCLES_PER_WINDOW).toBe(8.8)
    expect(cyclesInWindow()).toBe(8.8)
    expect(SCOPE_WINDOW_S).toBe(0.02)
    expect(SCOPE_MS_PER_DIV).toBe(2)
    expect(PEAK_GRID).toBe(4)
  })

  it('四种音色齐全，频率相同（音调相同），都有名称/来源/谐波说明', () => {
    expect(TIMBRES.map(t => t.id)).toEqual(TIMBRE_IDS)
    expect(TIMBRES.length).toBe(4)
    for (const t of TIMBRES) {
      expect(t.wave.length).toBeGreaterThan(0)
      expect(t.source.length).toBeGreaterThan(0)
      expect(t.harmonics.length).toBeGreaterThan(0)
      expect(t.timbreWord.length).toBeGreaterThan(0)
    }
    expect(timbreOf('nope').id).toBe('sine')
  })

  it('谐波表：正弦只有基频；方波/三角只含奇次；锯齿含全部；频率都是 440 的整数倍', () => {
    expect(harmonicsOf('sine').map(h => h.n)).toEqual([1])
    expect(harmonicsOf('square').map(h => h.n)).toEqual([1, 3, 5, 7, 9])
    expect(harmonicsOf('triangle').map(h => h.n)).toEqual([1, 3, 5, 7])
    expect(harmonicsOf('sawtooth').map(h => h.n)).toEqual([1, 2, 3, 4, 5, 6])
    for (const id of TIMBRE_IDS) {
      const hs = harmonicsOf(id)
      expect(hs[0]).toEqual({ n: 1, freq: 440, amp: 1 }) // 基音都是 440 Hz、幅度 1
      for (const h of hs) expect(h.freq).toBe(h.n * BASE_FREQ)
    }
    /* 方波 1/n，三角 1/n²，锯齿 1/n */
    expect(harmonicsOf('square')[1].amp).toBeCloseTo(1 / 3, 6)
    expect(harmonicsOf('triangle')[1].amp).toBeCloseTo(1 / 9, 6)
    expect(harmonicsOf('sawtooth')[1].amp).toBeCloseTo(1 / 2, 6)
  })

  it('频谱列 1f~6f：正弦 1 条、方波/三角只有奇次列、锯齿 6 条递减', () => {
    expect(spectrumColumns('sine')).toHaveLength(HARMONIC_COLUMNS)
    expect(spectrumColumns('sine')).toEqual([1, 0, 0, 0, 0, 0])
    expect(spectrumColumns('square')).toEqual([1, 0, 1 / 3, 0, 1 / 5, 0])
    expect(spectrumColumns('triangle')).toEqual([1, 0, 1 / 9, 0, 1 / 25, 0])
    expect(spectrumColumns('sawtooth')).toEqual([1, 1 / 2, 1 / 3, 1 / 4, 1 / 5, 1 / 6])
  })

  it('波形取值在 [-1, 1]，特征点正确（峰值、过零、跳变）', () => {
    for (const id of TIMBRE_IDS) {
      for (let k = 0; k <= 40; k++) {
        const v = waveValue(id, k / 40)
        expect(v).toBeGreaterThanOrEqual(-1.0000001)
        expect(v).toBeLessThanOrEqual(1.0000001)
      }
    }
    expect(waveValue('sine', 0.25)).toBeCloseTo(1, 6)
    expect(waveValue('sine', 0.75)).toBeCloseTo(-1, 6)
    expect(waveValue('sine', 0.5)).toBeCloseTo(0, 6)
    expect(waveValue('square', 0.1)).toBe(1)
    expect(waveValue('square', 0.6)).toBe(-1)
    expect(waveValue('triangle', 0)).toBe(0)
    expect(waveValue('triangle', 0.25)).toBe(1)
    expect(waveValue('triangle', 0.5)).toBe(0)
    expect(waveValue('triangle', 0.75)).toBe(-1)
    expect(waveValue('sawtooth', 0.5)).toBe(0)
    expect(waveValue('sawtooth', 0.999)).toBeCloseTo(1, 2)
    /* 周期 1：waveValue(x+1) === waveValue(x)（负相位同样成立） */
    for (const id of TIMBRE_IDS) {
      expect(waveValue(id, 0.3 + 1)).toBeCloseTo(waveValue(id, 0.3), 9)
      expect(waveValue(id, -0.7)).toBeCloseTo(waveValue(id, 0.3), 9)
    }
  })

  it('四种波形峰值归一后：正弦 RMS 0.707、方波 1、三角/锯齿 0.577', () => {
    expect(rmsOf('sine')).toBeCloseTo(0.7071, 3)
    expect(rmsOf('square')).toBe(1)
    expect(rmsOf('triangle')).toBeCloseTo(0.5774, 3)
    expect(rmsOf('sawtooth')).toBeCloseTo(0.5774, 3)
    /* 数值采样验证三角/锯齿 RMS ≈ 1/√3 */
    const N = 4000
    for (const id of ['sine', 'square', 'triangle', 'sawtooth']) {
      let s = 0
      for (let i = 0; i < N; i++) {
        const v = waveValue(id, (i + 0.5) / N)
        s += v * v
      }
      expect(Math.sqrt(s / N)).toBeCloseTo(rmsOf(id), 2)
    }
  })

  it('等响度均衡：发声增益让四种音色的有效值相等（≈EQ_RMS），且峰值不超 1', () => {
    for (const id of TIMBRE_IDS) {
      const g = playGainOf(id)
      expect(g).toBeGreaterThan(0)
      expect(g).toBeLessThanOrEqual(1)
      expect(balancedRmsOf(id)).toBeCloseTo(EQ_RMS, 2)
      expect(g).toBeLessThanOrEqual(1) // 峰值归一为 1，增益 ≤ 1 就不会削波
    }
    /* 方波要压低（峰值高、能量大），三角/锯齿要抬高（峰值虽 1 但能量低） */
    expect(playGainOf('square')).toBeLessThan(playGainOf('sine'))
    expect(playGainOf('triangle')).toBeGreaterThan(playGainOf('sine'))
    expect(playGainOf('sawtooth')).toBeGreaterThan(playGainOf('sine'))
  })
})