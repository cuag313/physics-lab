import { describe, it, expect } from 'vitest'
import { lenzJudge, lenzTable } from './lenzLaw'

describe('lenzLaw：四象限方向判定', () => {
  it('N 极靠近：Φ 增，增反，近端感应 N 极排斥（来拒），右偏', () => {
    const r = lenzJudge({ polarity: 'N', motion: 'approach' })
    expect(r.fluxChange).toBe('增加')
    expect(r.inducedPole).toBe('N')
    expect(r.force).toBe('repel')
    expect(r.forceLabel).toBe('来拒（排斥）')
    expect(r.galv).toBe('right')
    expect(r.inducedCurrent).toBe('CCW')
  })

  it('N 极远离：Φ 减，减同，近端感应 S 极吸引（去留），左偏', () => {
    const r = lenzJudge({ polarity: 'N', motion: 'leave' })
    expect(r.fluxChange).toBe('减少')
    expect(r.inducedPole).toBe('S')
    expect(r.force).toBe('attract')
    expect(r.forceLabel).toBe('去留（吸引）')
    expect(r.galv).toBe('left')
    expect(r.inducedCurrent).toBe('CW')
  })

  it('S 极靠近：与 N 靠近方向全反，近端感应 S 极排斥，左偏', () => {
    const r = lenzJudge({ polarity: 'S', motion: 'approach' })
    expect(r.fluxChange).toBe('增加')
    expect(r.inducedPole).toBe('S')
    expect(r.force).toBe('repel')
    expect(r.galv).toBe('left')
    expect(r.inducedCurrent).toBe('CW')
  })

  it('S 极远离：与 N 远离方向全反，近端感应 N 极吸引，右偏', () => {
    const r = lenzJudge({ polarity: 'S', motion: 'leave' })
    expect(r.fluxChange).toBe('减少')
    expect(r.inducedPole).toBe('N')
    expect(r.force).toBe('attract')
    expect(r.galv).toBe('right')
    expect(r.inducedCurrent).toBe('CCW')
  })

  it('同极性下靠近与远离的电流旋向、感应极性、受力、偏轉全部相反', () => {
    const nIn = lenzJudge({ polarity: 'N', motion: 'approach' })
    const nOut = lenzJudge({ polarity: 'N', motion: 'leave' })
    expect(nOut.inducedCurrent).not.toBe(nIn.inducedCurrent)
    expect(nOut.inducedPole).not.toBe(nIn.inducedPole)
    expect(nOut.force).not.toBe(nIn.force)
    expect(nOut.galv).not.toBe(nIn.galv)
  })

  it('回路断开：有磁通变化但无感应电流/作用力/偏转', () => {
    const r = lenzJudge({ polarity: 'N', motion: 'approach', closed: false })
    expect(r.fluxChange).toBe('增加')
    expect(r.inducedCurrent).toBeNull()
    expect(r.inducedPole).toBeNull()
    expect(r.force).toBeNull()
    expect(r.galv).toBeNull()
    expect(r.currentSymbol).toBe('—')
  })

  it('磁铁静止：Φ 不变，无感应电流', () => {
    const r = lenzJudge({ polarity: 'N', motion: 'hold' })
    expect(r.fluxChange).toBe('不变')
    expect(r.inducedCurrent).toBeNull()
    expect(r.force).toBeNull()
  })

  it('四象限表共 4 行，方向两两不重复', () => {
    const rows = lenzTable()
    expect(rows).toHaveLength(4)
    const keys = rows.map(r => `${r.pol}${r.motion}${r.inducedCurrent}${r.galv}`)
    expect(new Set(keys).size).toBe(4)
  })
})
