import { describe, expect, it } from 'vitest'
import { THERMAL_LESSONS, THERMAL_HANDS_ON } from './thermalLessons'
import { EXPERIMENT_CATALOG } from './catalog'

const THERMAL_KEYS = [
  'thermometer', 'meltingCurve', 'boilingWater', 'specificHeat',
  'brownianMotion', 'diffusion', 'evaporation', 'phaseChange',
  'oilFilmMethod', 'gasLaws', 'thermodynamicsFirst', 'carnotEngine',
]

describe('热学教学说明与目录', () => {
  it('每个热学实验都有目的、原理、器材、注意事项四段', () => {
    for (const key of THERMAL_KEYS) {
      const item = THERMAL_LESSONS[key]
      expect(item, key).toBeTruthy()
      for (const field of ['purpose', 'principle', 'apparatus', 'notes']) {
        expect(item[field], `${key}.${field}`).toBeTruthy()
        expect(item[field].length, `${key}.${field}`).toBeGreaterThan(10)
      }
    }
  })

  it('有自己动手实验的都有搭建任务与建议器材', () => {
    for (const key of ['meltingCurve', 'boilingWater', 'specificHeat', 'diffusion', 'evaporation', 'phaseChange', 'oilFilmMethod', 'gasLaws', 'thermodynamicsFirst', 'carnotEngine']) {
      expect(THERMAL_HANDS_ON[key], key).toBeTruthy()
      expect(THERMAL_HANDS_ON[key].task).toBeTruthy()
      expect(THERMAL_HANDS_ON[key].apparatus).toBeTruthy()
    }
  })

  it('热学目录包含新课标要求的温度计测量实验', () => {
    const thermal = EXPERIMENT_CATALOG.filter(x => x.category === 'thermal')
    expect(thermal).toHaveLength(12)
    expect(thermal.some(x => x.key === 'thermometer')).toBe(true)
  })

  it('比热容、布朗运动、扩散按九年级归类', () => {
    for (const key of ['specificHeat', 'brownianMotion', 'diffusion']) {
      const item = EXPERIMENT_CATALOG.find(x => x.key === key)
      expect(item.subCategory, key).toBe('九年级基础')
      expect(item.grade, key).toBe('九年级')
    }
  })
})
